# Architecture

This describes the **current** migrated architecture. Every claim below is grounded in a file you can open.

## Monorepo layout

Two apps and six shared packages, wired by TurboRepo (`turbo.json`) with Bun workspaces (root `package.json` → `workspaces: ["apps/*", "packages/*"]`).

```
apps/
  backend/   @repo/backend  — Bun + Elysia. Owns the API surface, Better Auth,
                              billing (Stripe), and Trigger.dev task definitions.
  web-app/   @repo/web-app  — Next.js 16, frontend only. No DB, no server SDKs.
                              Consumes the backend via a typed Eden Treaty client.
packages/
  db/        @repo/db        — Drizzle client + schemas + migrations
  contracts/ @repo/contracts — pure Zod schemas, plan config, CASL abilities (no I/O)
  ui/        @repo/ui        — React components, hooks, providers
  email/     @repo/email     — Resend + React Email templates
  logger/    @repo/logger    — structured logger (createLoggerClient)
  config/    @repo/config    — static app config; reads process.env directly
```

**Type flow.** `apps/backend/src/index.ts` composes the Elysia app and exports `export type App = typeof app`. The web-app imports it as a **type-only** devDependency (`@repo/backend` in `apps/web-app/package.json` devDependencies) and builds its client from that type in `apps/web-app/lib/api.ts`. `import type` is erased at build, so no backend runtime (Better Auth, Drizzle, Stripe) reaches the browser bundle.

## Backend: the 4-layer module

The backend lives entirely in `apps/backend/src`. Each domain is a folder under `src/modules/<domain>/` following a strict, one-directional 4-layer pattern:

```
routes.ts            → service (business rules) → repository (all Drizzle) → factory (singleton)
(thin, HTTP only)      (library-agnostic)          (only layer touching DB)   (lazy-init wiring)
index.ts             — Elysia module barrel: new Elysia({ name }).use(routes)
```

1. **Routes** (`routes.ts`) — thin Elysia handlers. Validate input with a `@repo/contracts` Zod schema via `schema.parse(body)` (a failure throws `ZodError`, which the global handler turns into the full issues array), then delegate to the service. No business logic. Example: `apps/backend/src/modules/users/routes.ts`.
2. **Service** (`<name>-service.ts`) — all business rules. No HTTP / Elysia / auth concerns. Throws domain errors (`ConflictError`, `NotFoundError`, …). Example: `apps/backend/src/modules/users/user-service.ts`.
3. **Repository** (`<name>-repository.ts`) — the only layer that touches the database (Drizzle queries against the `@repo/db` client).
4. **Factory** (`factory.ts`) — a lazy singleton that wires the service to its repository and the shared `db`:

   ```ts
   // apps/backend/src/modules/users/factory.ts
   let instance: UserService | undefined;
   export function getUserService(): UserService {
     return (instance ??= new UserService(new UserRepository(db)));
   }
   ```

Colocated `__tests__/` folders hold the unit + integration tests for each module.

### Module list

Wired in order in `apps/backend/src/index.ts`:

| Module | Folder | Owns |
|---|---|---|
| `authModule` | `modules/auth` | Better Auth handler (`.all('/api/auth/*')`) + custom `/api/auth/signup` route + signup-intent service. |
| `sessionModule` | `modules/session` | `GET /api/session` — the enriched session read (initials, resolved billing org, role). Sits OUTSIDE the auth catch-all. |
| `usersModule` | `modules/users` | User CRUD, organization membership sync, resend-verification. |
| `organizationsModule` | `modules/organizations` | Organization CRUD/listing, auto-tenant creation, slug naming. |
| `metadataModule` | `modules/metadata` | Account + global metadata reads/writes, languages. |
| `adminModule` | `modules/admin` | Setup state (`GET /api/admin/setup`) + first-run setup. |
| `billingModule` | `modules/billing` | Stripe checkout/portal/subscription/cancel/resume, the raw-body webhook, billing-state + overview reads, plan pricing. |

Plus a top-level `GET /health`.

### Shared backend lib (`apps/backend/src/lib`)

- `errors.ts` — the domain error classes: `NotFoundError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`, `LimitReachedError` (carries `{ code, key, planId, limit, used }`).
- `error-handler.ts` — the global error-mapping plugin (see below).
- `guards.ts` — `requireSession(headers)` and `requireAbility(headers, action, subject)`. These return the **raw** Better Auth session and throw `UnauthorizedError` / `ForbiddenError`. `requireAbility` derives the role (defaulting to `user`) and checks CASL via `defineAbilitiesFor(role)` from `@repo/contracts/authorization`.
- `encryption.ts` — AES-256-GCM helpers (uses `ENCRYPTION_SECRET`).
- `trigger.ts` — `triggerTask(taskId, payload)`: fire-and-forget Trigger.dev dispatch **by string id** (`tasks.trigger` from `@trigger.dev/sdk`), so routes/services never import a task definition.

### Trigger.dev tasks

Task **definitions** live in `apps/backend/src/trigger/` and are discovered via `apps/backend/trigger.config.ts` (`dirs: ['./src/trigger']`). Current tasks:

- `stripe-send-billing-email` (`stripe-send-billing-email.ts`) — locale-aware billing email dispatch.
- `trial-reminders` (`trial-reminders.ts`) — a `schedules.task` (daily cron) that sweeps trialing orgs.

Dispatch is decoupled from definition: code calls `triggerTask('trial-reminders', …)` by id.

### Global error handler → JSON contract

`apps/backend/src/lib/error-handler.ts` is registered once in `index.ts` as a **global** lifecycle plugin (`.onError({ as: 'global' })`), so it also catches errors thrown by routes on the parent instance. It maps:

| Thrown / code | HTTP | Body |
|---|---|---|
| `UnauthorizedError` | 401 | `{ error: 'unauthorized' }` |
| `ForbiddenError` | 403 | `{ error: 'forbidden' }` |
| `LimitReachedError` | 402 | `{ code, key, planId, limit, used }` (verbatim, for the upsell prompt) |
| `NotFoundError` | 404 | `{ error: 'not_found' }` |
| `ConflictError` | 409 | `{ error: 'conflict' }` |
| `ZodError` (manual `schema.parse`) | 400 | `{ error: error.issues }` — the **full** array (each issue has `message` + `path`) |
| `code === 'VALIDATION'` / Elysia `ValidationError` | 400 | `{ error: (error).all }` |
| `code === 'NOT_FOUND'` (unmatched route) | 404 | `{ error: 'not_found' }` |
| anything else | 500 | `{ error: 'internal_error' }` (logged) |

## App composition

`apps/backend/src/index.ts` — CORS + error handler first, then modules, then `/health`:

```ts
export const app = new Elysia()
  .use(cors({ origin: env.WEBSITE_URL, credentials: true }))
  .use(errorHandler)
  .use(authModule)      // .all('/api/auth/*')
  .use(sessionModule)   // GET /api/session — OUTSIDE the auth catch-all
  .use(usersModule)
  .use(organizationsModule)
  .use(metadataModule)
  .use(adminModule)
  .use(billingModule)
  .get('/health', () => ({ status: 'ok' }));

export type App = typeof app;

if ((import.meta as { main?: boolean }).main) {
  app.listen({ port: env.PORT, hostname: '0.0.0.0' });
}
```

The port binds **only** under `import.meta.main` (Bun), so importing `App` in web-app tests never opens a socket. The backend binds `0.0.0.0:${PORT}` (default 80).

## Auth / session / cookie topology

Better Auth config: `apps/backend/src/modules/auth/auth.ts`. Mounted in `apps/backend/src/modules/auth/index.ts`.

- **Mounted with `.all('/api/auth/*', ({ request }) => auth.handler(request))`, never `.mount()`.** `.mount()` strips the path prefix, so Better Auth (`basePath: '/api/auth'`) would fail to match its own routes. The custom static `/api/auth/signup` route is matched before the wildcard.
- **Cookie prefix is pinned** to the literal `'create-my-next-idea'` (`COOKIE_PREFIX` in `auth.ts`) — NOT derived from `package.json` (which is now `@repo/backend`). Changing it invalidates every existing session cookie.
- **Cross-subdomain cookies** are enabled only when `COOKIE_DOMAIN` is set: `crossSubDomainCookies.enabled = !!env.COOKIE_DOMAIN`, and `defaultCookieAttributes` becomes `SameSite=None; Secure` in that case. Local dev (no `COOKIE_DOMAIN`) keeps Better Auth's same-origin secure defaults.
- **CORS uses credentials + an explicit origin** (`env.WEBSITE_URL`, never `*`), pairing with the client's `credentials: 'include'` so the cookie round-trips.
- `nextCookies()` is **not** used — on Elysia `auth.handler` already returns a real `Response` with `Set-Cookie`. The custom signup route forwards Better Auth's `Set-Cookie` itself so signup auto-logs-in.

### Enriched session (`GET /api/session`)

`apps/backend/src/modules/session/routes.ts` layers display enrichment on top of the raw Better Auth session: it reads the raw session, then `SessionService.bindSession(session)` resolves `user.initials`, the active organization + billing fields, and `role`. It returns **`role`, never a CASL `ability`** — ability objects are not JSON-serializable. When there is no session it returns a hand-built `application/json` body carrying the literal `null` (a bare `return null` would serialize to an empty body and break `res.json()`).

## Web-app consumption

The web-app is frontend-only; every read/write goes over HTTP to the backend.

- **Typed client** (`apps/web-app/lib/api.ts`): `treaty<App>(process.env.NEXT_PUBLIC_API_URL!, { fetch: { credentials: 'include' } })`. Route paths map to property chains — `api.api.organizations.get(...)` hits `GET /api/organizations`; `api.api.organizations({ id }).put(data)` hits `PUT /api/organizations/:id`.
- **RSC session guards** (`apps/web-app/lib/auth-guards.ts`): `getSession()` (React `cache()`-wrapped) fetches the enriched `GET /api/session`, forwarding the incoming request cookie, revives JSON date strings back to `Date`, and **re-derives the CASL ability locally** with `defineAbilitiesFor(role)`. `requireSession(redirectPath?)`, `requireAbility(action, subject)`, and `requireBillingActive(pathname)` port the legacy redirect rules.
- **Server-to-server fetch helpers** (`apps/web-app/lib/server-api.ts`): `backendFetch` / `backendGetJson` forward the request cookie to the backend from RSCs.
- **Proxy** (`apps/web-app/proxy.ts`): an optimistic auth gate. For paths matching `cmniConfig.authenticatedPaths` it checks `GET /api/auth/get-session` (raw presence check, fail-open) and redirects unauthenticated users to `/auth/login?r=<path>`. It also checks `GET /api/admin/setup` (first-run) and sets an `x-pathname` request header for downstream reads. The page-level `requireSession` remains the authoritative gate.
- **Client auth** (`apps/web-app/lib/auth-client.ts`): Better Auth React client pointed at `NEXT_PUBLIC_API_URL` with `adminClient()` + `magicLinkClient()` plugins.

## `@repo/*` package responsibilities

| Package | Responsibility | Notes |
|---|---|---|
| `@repo/db` | Drizzle client (`db`), `schema`/`schemaMap`, all table schemas, migrations. | Exports `.` and `./schemas`. drizzle-kit config uses `schema: './src/schemas/**'` (a glob — the static scanner can't see the aggregated map). |
| `@repo/contracts` | Pure Zod request/response schemas, `plans` config, and CASL `authorization` (`defineAbilitiesFor`, `UserRole`, `AppAction`, `AppSubject`). | No HTTP / DB / env. Subpath exports: `.`, `./authorization`, `./plans`, `./languages`. Consumed by BOTH apps and the guards. |
| `@repo/ui` | React `core-components` (atomic shadcn), `app-components` (composed), `hooks`, `providers`, `contexts`, `motion-variants`, `utils`, `fonts`. | Subpath exports per directory (e.g. `@repo/ui/core-components/button`). |
| `@repo/email` | Resend `sendEmail` + React Email templates (`auth-templates`, `billing-templates`, `contact-templates`). | Consumed by the backend and the Trigger tasks. |
| `@repo/logger` | `createLoggerClient(namespace)` structured logger. | Used everywhere. |
| `@repo/config` | Static app config + `cmniConfig` (authenticated paths, CMS base path). | Reads `process.env.NEXT_PUBLIC_WEBSITE_URL` directly with a localhost fallback — **never** an app's `@/env`, so it stays app-agnostic. |

## Request-flow diagrams

**Data read/write (React Query hook → backend):**

```
web-app hook (use-<entities>/<entity>)
  → api.api.<resource>...(...)         Eden Treaty (credentials: include, session cookie)
    → Elysia route (schema.parse)      apps/backend/src/modules/<domain>/routes.ts
      → Service (business rules)       throws ConflictError / NotFoundError / LimitReachedError
        → Repository (Drizzle)         apps/backend/src/modules/<domain>/<name>-repository.ts
          → Postgres (@repo/db)
  ← typed { data, error }              domain errors mapped by the global error handler
```

**Enriched session (RSC guard):**

```
RSC page → requireSession()            apps/web-app/lib/auth-guards.ts
  → fetch GET /api/session (cookie forwarded)
    → auth.api.getSession (raw)        Better Auth
    → SessionService.bindSession       initials + billing org + role
  ← JSON { session, user, organization, role }
  → revive Dates + defineAbilitiesFor(role)   (ability rebuilt client-side)
```
