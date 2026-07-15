# Migration Guide: Next.js Monolith → TurboRepo + Bun/Elysia Backend

This is the playbook for splitting a Next.js SaaS monolith (App Router + Better Auth
+ Drizzle + Stripe + Trig.dev) into a **TurboRepo monorepo** with a dedicated Bun/Elysia
backend and a frontend-only Next.js app.

It is written from the real migration of `create-my-next-idea` (19 tasks). Every gotcha
below is grounded in a file that ships in this repo — follow the file references to see
the exact code. Read the **Gotchas & decisions** section before you start; most of the
migration's cost lives there, not in the mechanical moves.

---

## 1. Target architecture

```
repo-root/
├── apps/
│   ├── backend/        @repo/backend — Bun + Elysia. Owns ALL of:
│   │   │                 • the API surface (/api/*)
│   │   │                 • Better Auth (auth handler + session)
│   │   │                 • billing (Stripe checkout/portal/webhook)
│   │   │                 • Trigger.dev task DEFINITIONS + dispatch
│   │   ├── env.ts             Zod-validated backend env
│   │   ├── trigger.config.ts  dirs: ['./src/trigger']
│   │   └── src/
│   │       ├── index.ts       Elysia app: .use(cors) → .use(errorHandler) → modules
│   │       ├── lib/           errors, error-handler, guards, encryption, trigger dispatch
│   │       ├── modules/       one folder per domain (4-layer, see §4)
│   │       └── trigger/       Trigger.dev task definitions
│   └── web-app/        @repo/web-app — Next.js, FRONTEND ONLY. No DB, no server SDKs.
│       │                 Consumes the backend via Eden Treaty over api.<domain>.
│       ├── lib/api.ts         treaty<App>(...) typed client
│       ├── lib/auth-guards.ts RSC guards → fetch backend /api/session
│       └── proxy.ts           optimistic auth redirect (backend get-session)
├── packages/           @repo/* — SHARED PRIMITIVES ONLY (app-agnostic):
│   ├── db/                Drizzle client + schemas + migrations
│   ├── contracts/         Zod schemas, plan config, CASL abilities (pure, no I/O)
│   ├── ui/                React components / hooks / providers
│   ├── email/             Resend + React Email templates
│   ├── logger/            structured logger
│   └── config/            static app config (reads process.env, never an app's @/env)
├── Dockerfile.vercel   backend container image (Vercel Container Images)
├── docker-compose.yml  local: postgres:17 + api service
└── turbo.json          pipeline (build/test:unit/test:integration/lint)
```

**Runtime split.** The backend is the single source of truth for data and auth. The
web-app has no database access — every read/write goes over HTTP to the backend, and the
session cookie is shared across the `web` and `api` subdomains. This is what lets the
web-app deploy as a static/edge Next app while the backend runs as a long-lived Bun
container.

**Type flow.** The backend exports `type App = typeof app` (`apps/backend/src/index.ts`).
The web-app imports it as a **type-only devDependency** and builds the Eden Treaty client
from it (`apps/web-app/lib/api.ts`), so the API is typed end-to-end with zero backend
runtime pulled into the browser bundle.

---

## 2. Prerequisites & required env

- **Bun** (pinned via root `package.json` `packageManager: "bun@1.3.x"`).
- **Docker** for integration tests (`postgres:17`) and local compose.
- A TurboRepo root with `workspaces: ["apps/*", "packages/*"]`.

### Complete backend env (`apps/backend/env.ts`)

The backend validates its env with Zod at boot (`envSchema.parse(process.env)`). Missing a
required key crashes the process immediately. **Required:**

| Var | Notes |
|---|---|
| `DATABASE_URL` | Postgres connection URL |
| `AUTH_PROVIDER_SECRET` | Better Auth signing secret |
| `AUTH_PROVIDER_URL` | backend public URL (`https://api.<domain>`) |
| `AUTH_PROVIDER_ALLOWED_ORIGINS` | comma-separated trusted origins |
| `PAYMENT_PROVIDER_SECRET_KEY` | Stripe server key |
| `PAYMENT_PROVIDER_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `EMAIL_PROVIDER_API_KEY` | Resend API key |
| `EMAIL_PROVIDER_FROM_EMAIL` | verified sender |
| `JOBS_QUEUE_PROVIDER_SECRET_KEY` | Trigger.dev secret |
| `ENCRYPTION_SECRET` | **64 hex chars = 32-byte AES-256-GCM key.** Easy to miss — it is required, `min(32)`, and AES-256 needs exactly 32 bytes. |
| `INTERNAL_API_KEY` | guards the internal onboard route |
| `WEBSITE_URL` | web-app public URL (Stripe return URLs, CORS origin) |

**Optional:** `PAYMENT_PROVIDER_PRICE_STARTER`, `PAYMENT_PROVIDER_PRICE_PRO`, `COOKIE_DOMAIN` (enables
cross-subdomain cookies — see gotcha G3), `PORT` (defaults to **80** for Vercel Container
Images).

> Gotcha: the backend needs `WEBSITE_URL`, not `NEXT_PUBLIC_WEBSITE_URL`. Rename the var
> when you port Stripe URLs and Trigger email links out of Next.

---

## 3. Migration playbook (ordered)

The order is load-bearing. Each phase keeps the whole test suite **green** — that is only
possible because you **copy, not move** (gotcha G11) until the dedicated cutover phase.

### Phase A — Extract shared packages (`@repo/*`)

Pull framework-agnostic code into `packages/*` first, so both apps can depend on it.

1. `db` — Drizzle client, `schemas/`, `schema-map.ts`, `migrations/`.
2. `contracts` — Zod request/response schemas, `plans` config, CASL `authorization`
   (`defineAbilitiesFor`, `UserRole`). These must be **pure** — no HTTP/DB/env.
3. `email`, `logger`, `ui`, `config`.

Rules:
- A shared package **must not import an app's env module** (gotcha G14). `@repo/config`
  reads `process.env.NEXT_PUBLIC_WEBSITE_URL` directly with a localhost fallback
  (`packages/config/src/index.ts`).
- Every package that runs `vitest` must **declare** `vitest` in its own `devDependencies`
  (gotcha G13) — do not rely on root hoisting.

**Verify A:** `bun install` clean; `bun turbo test:unit` green; `bun lint` clean.

### Phase B — Move the Next app to `apps/web-app`

Relocate the whole Next app under `apps/web-app`. Repoint `@/*` and add a temporary
`@legacy/*` alias so the still-monolithic `app/api/**` keeps importing the code you have
not cut over yet.

**Verify B:** `bun turbo build --filter=@repo/web-app` green; unit tests + integration
harness pass from the new location.

### Phase C — Scaffold the Elysia backend

Create `apps/backend` on Bun + Elysia:
- `env.ts` (Zod, §2).
- `src/lib/errors.ts` — the single source of domain errors: `NotFoundError`,
  `ConflictError`, `UnauthorizedError`, `ForbiddenError`, `LimitReachedError`
  (`{ code, key, planId, limit, used }`).
- `src/lib/error-handler.ts` — a global `.onError({ as: 'global' })` plugin (gotcha G10).
- `src/index.ts` — `export const app`; `export type App = typeof app`; bind the port only
  under `import.meta.main` so importing `App` in tests never opens a socket.

**Verify C:** `/health` returns 200; unmatched route → 404 via the handler.

### Phase D — Port Better Auth

Copy the auth config into `apps/backend/src/modules/auth/`:
- Mount with `.all('/api/auth/*', ...)`, **never** `.mount()` (gotcha G1).
- Pin `cookiePrefix` to the pre-migration name (gotcha G2).
- Configure `crossSubDomainCookies` + `defaultCookieAttributes` (gotcha G3).
- Drop `nextCookies()` (gotcha G5).
- Restore `databaseHooks` using the Better Auth `(data, context)` signature (gotcha G4).
- Add `src/lib/guards.ts` — `requireSession` / `requireAbility` returning the **raw**
  session.

**Verify D:** `GET /api/auth/get-session` → 200 `null` when unauth; signup creates a
session cookie (gotcha G6).

### Phase E — Port each domain module (4-layer)

One module per domain: `users`, `organizations`, `metadata`/`account`, `admin`, `billing`.
Follow the 4-layer template in §4. Port routes **1:1** from `app/api/<domain>/**` — same
paths, same HTTP verbs, same status codes and bodies.

Add the **session enrichment** module last (gotcha G7): `GET /api/session` sits OUTSIDE the
`/api/auth/*` catch-all, does the DB reads + stale-session heal, and returns
`{ ...session, user: { initials }, organization, role }` — `role`, never a CASL `ability`
(not JSON-serializable).

Billing is the fiddliest (gotcha G8): raw webhook body + async Stripe verification.

**Verify E (per module):** unit tests for the service; integration tests hitting a real
`postgres:17` for the repository + route; the validation-error body is the full Zod issues
array.

### Phase F — Move Trigger.dev into the backend

Copy task definitions into `apps/backend/src/trigger/` and add
`apps/backend/trigger.config.ts` with `dirs: ['./src/trigger']`. The backend dispatches by
**string id** (gotcha G9), so route/service code never imports a task definition.

**Verify F:** `bunx trigger deploy --dry-run` builds successfully.

### Phase G — Wire the web-app to the backend (the central task)

- `lib/api.ts`: `treaty<App>(NEXT_PUBLIC_API_URL, { fetch: { credentials: 'include' } })`.
  Add `@repo/backend` as a **type-only** devDependency and `@elysiajs/eden` as a dep.
- `lib/auth-guards.ts`: RSC `getSession` fetches `/api/session` (forwarding the cookie),
  revives JSON dates → `Date`, and re-derives `ability = defineAbilitiesFor(role)` locally.
- `proxy.ts`: optimistic redirect uses backend `/api/auth/get-session`; fail-open.
- Convert every `_hooks/use-*.ts` React Query hook to `api.*` Eden calls — preserve every
  query key, invalidation, exported name, and toast.
- Remove any `next.config` `ignoreBuildErrors` / `ignoreDuringBuilds` crutch and fix the
  real type errors it was hiding (gotcha G15).

**Verify G:** web-app `tsc --noEmit` clean (no ignore flags); build green; hook tests pass.

### Phase H — Cutover: delete legacy

Only now delete `app/api/**`, the old `packages/factory`, `packages/plugins`, and the root
`trigger.config.ts`. Before deleting, prove the web-app no longer reaches them:
- `grep -rn '@legacy' apps packages` → empty.
- Grep inline `fetch('/api/...')` outside `app/api` → empty. The web-app had **both** hook
  fetches AND component-inline fetches; miss one and you delete a still-live route
  (gotcha G12).

**Verify H:** full suite green; drop the `@legacy` alias from tsconfig + vitest configs.

### Phase I — Prune the root & dockerize

- Prune root `package.json` to `@repo/*` workspace refs + shared devtools (turbo, biome,
  typescript). Each workspace must **declare every dependency it imports** at the pinned
  version — root hoisting silently satisfied undeclared deps (gotcha G13).
- Add `Dockerfile.vercel` (gotcha G16) + `.dockerignore` + `docker-compose.yml`.

**Verify I:** `rm -rf node_modules apps/*/node_modules packages/*/node_modules && bun install`
clean; `bun turbo build` green; full suite green.

---

## 4. Copy-paste templates

### 4-layer module

Each module folder holds: `routes.ts` → `<name>-service.ts` → `<name>-repository.ts` →
`factory.ts` → `index.ts`. Data flow is strictly one-directional.

**Routes (thin).** Validate with `schema.parse(body)` so a failure throws a `ZodError` the
global handler turns into the full issues array. No business logic here.
`apps/backend/src/modules/users/routes.ts`:

```ts
export const usersRoutes = new Elysia()
  .get('/api/users', ({ query }) =>
    getUserService().listUsers({ page: Number(query.page ?? 1), /* ... */ })
  )
  .post(
    '/api/users',
    async ({ body, set }) => {
      const parsed = createUserBodySchema.parse(body); // ZodError → 400 issues[]
      const user = await getUserService().createUser(parsed);
      set.status = 201;
      return user;
    },
    { parse: 'json' }
  );
```

**Service (business rules, library-agnostic).** No HTTP/Elysia/auth. Throws domain errors.
`apps/backend/src/modules/users/user-service.ts`:

```ts
export class UserService {
  constructor(private readonly repo: UserRepository) {}
  async createUser(params: CreateUserParams) {
    if (await this.repo.emailExists(params.email)) throw new ConflictError();
    return this.repo.insert(params);
  }
}
```

**Repository (all Drizzle).** The only layer that touches the DB.

**Factory (lazy singleton).**
`apps/backend/src/modules/users/factory.ts`:

```ts
let instance: UserService | undefined;
export function getUserService(): UserService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton
  return (instance ??= new UserService(new UserRepository(db)));
}
```

**Module barrel.**
```ts
export const usersModule = new Elysia({ name: 'users-module' }).use(usersRoutes);
```

### Global error handler

`apps/backend/src/lib/error-handler.ts` — registered once as a global lifecycle plugin,
so it catches errors thrown by routes on the parent instance:

```ts
export const errorHandler = new Elysia({ name: 'error-handler' }).onError(
  { as: 'global' },
  ({ code, error, set }) => {
    if (error instanceof UnauthorizedError)  { set.status = 401; return { error: 'unauthorized' }; }
    if (error instanceof ForbiddenError)     { set.status = 403; return { error: 'forbidden' }; }
    if (error instanceof LimitReachedError)  { set.status = 402; return { code: error.code, key: error.key, planId: error.planId, limit: error.limit, used: error.used }; }
    if (error instanceof NotFoundError)      { set.status = 404; return { error: 'not_found' }; }
    if (error instanceof ConflictError)      { set.status = 409; return { error: 'conflict' }; }
    if (error instanceof ZodError)           { set.status = 400; return { error: error.issues }; } // FULL array
    if (code === 'VALIDATION')               { set.status = 400; return { error: (error as ValidationError).all }; }
    if (code === 'NOT_FOUND')                { set.status = 404; return { error: 'not_found' }; }
    set.status = 500; return { error: 'internal_error' };
  }
);
```

### App composition

`apps/backend/src/index.ts` — CORS + error handler first, then modules:

```ts
export const app = new Elysia()
  .use(cors({ origin: env.WEBSITE_URL, credentials: true }))
  .use(errorHandler)
  .use(authModule)     // .all('/api/auth/*')
  .use(sessionModule)  // GET /api/session — OUTSIDE the auth catch-all
  .use(usersModule)
  /* ...other modules... */
  .get('/health', () => ({ status: 'ok' }));

export type App = typeof app;

if ((import.meta as { main?: boolean }).main) {
  app.listen({ port: env.PORT, hostname: '0.0.0.0' });
}
```

### Eden Treaty client (web-app)

`apps/web-app/lib/api.ts`:

```ts
import { treaty } from '@elysiajs/eden';
import type { App } from '@repo/backend'; // type-only — erased at build

export const api = treaty<App>(process.env.NEXT_PUBLIC_API_URL!, {
  fetch: { credentials: 'include' } // send the cross-subdomain session cookie
});
```

---

## 5. Gotchas & decisions

Each has been verified against the file cited. These are the traps that cost real time.

### G1 — Mount Better Auth with `.all`, not `.mount`
`apps/backend/src/modules/auth/index.ts`

```ts
.all('/api/auth/*', ({ request }) => auth.handler(request));
```

Elysia's `.mount(path, handler)` **strips the mount prefix** before invoking the handler
(verified in `elysia@1.4.29`: the mounted request URL is `path.slice(prefixLength)`). Better
Auth's `basePath` is `/api/auth`, so it would receive `/sign-up/email` and fail to match
its own routes. `.all('/api/auth/*')` forwards the request **unchanged**. The custom
`/api/auth/signup` route is a more specific static path, so Elysia matches it before the
wildcard.

### G2 — Pin `cookiePrefix` to the pre-migration package name
`apps/backend/src/modules/auth/auth.ts` — `const COOKIE_PREFIX = 'create-my-next-idea'`

Do NOT derive it from `package.json` (that is now `@repo/backend` / `@repo/web-app`, and
`@`/`/` are not valid cookie-name chars). Changing this value silently invalidates every
existing production session cookie.

### G3 — Cross-subdomain cookies only when `COOKIE_DOMAIN` is set
`apps/backend/src/modules/auth/auth.ts`

```ts
const crossSubDomainCookies = { enabled: !!env.COOKIE_DOMAIN, domain: env.COOKIE_DOMAIN };
const defaultCookieAttributes = env.COOKIE_DOMAIN
  ? ({ sameSite: 'none', secure: true, partitioned: false } as const)
  : undefined; // leave Better Auth's secure same-site defaults for local same-origin
```

Pair with CORS `credentials: true` + an **explicit** origin (`env.WEBSITE_URL`), never `*`
(`apps/backend/src/index.ts`).

### G4 — `databaseHooks` use the Better Auth hook context, not `next/headers`
`apps/backend/src/modules/auth/auth.ts`

The auto-org-creation (`user.create.after`) and `activeOrganizationId` backfill
(`session.create.before`) hooks read `accept-language` from the Better Auth endpoint
context (`context.headers`, coerced to a `Headers`) instead of Next's `headers()`. The
context can be null/undefined depending on where the hook fires — guard it. The
`session.create.after` **locale-cookie** hook was **deferred to the web-app**: it depended
on web-app-only i18n helpers that import the web-app's `package.json`, so the backend must
not couple to it.

### G5 — Drop `nextCookies()`
`apps/backend/src/modules/auth/auth.ts`

`nextCookies()` exists only to bridge Better Auth's server API into Next's `cookies()` store
(it dynamically imports `next/headers.js`). On Elysia, `auth.handler` already returns a real
`Response` with `Set-Cookie`, so the plugin is a no-op — and importing `next/headers` in the
backend would break.

### G6 — Signup auto-login: forward Better Auth's `Set-Cookie`
`apps/backend/src/modules/auth/routes.ts`

Without `nextCookies()`, the custom signup route must forward the session cookie itself:

```ts
const { headers } = await auth.api.signUpEmail({
  body: { email, name, password, callbackURL: callbackURL ?? '/admin' },
  headers: request.headers,
  returnHeaders: true
});
const setCookies = headers.getSetCookie?.() ?? [];
if (setCookies.length > 0) set.headers['set-cookie'] = setCookies;
```

Elysia's `HTTPHeaders['set-cookie']` accepts `string | string[]`. Skip this and signup
succeeds but the user is not logged in. (Live E2E confirmed: signup → 200 + a
`create-my-next-idea.session_token` cookie that resolves an enriched session.)

### G7 — Session enrichment lives OUTSIDE the auth catch-all; `role` not `ability`
`apps/backend/src/modules/session/{routes,index}.ts` + `apps/web-app/lib/auth-guards.ts`

`GET /api/session` is registered as its **own module** (`.use(sessionModule)`) so it is not
shadowed by the `/api/auth/*` wildcard. It does the DB reads, the stale-session heal
`UPDATE`, and returns `{ ...session, user: { initials }, organization, role }`. It returns
`role`, not a CASL `ability` — **ability objects are not JSON-serializable**. The web-app
re-derives it locally with `defineAbilitiesFor(role)`.

> Elysia serializes a bare `return null` to an **empty body** (which makes `res.json()`
> throw). The no-session branch returns a hand-built `application/json` response carrying
> the literal `null` so the web-app can treat it like `/api/auth/get-session`.

### G8 — Stripe webhook: raw body + async verification
`apps/backend/src/modules/billing/routes.ts` + `.../stripe/webhook.ts`

- Elysia parses the body by default, which breaks signature verification. Use
  `{ parse: 'none' }` on the route and `await request.text()` for the exact bytes:
  ```ts
  .post('/api/stripe/webhook', async ({ request, set }) => {
    const rawBody = await request.text();
    const signature = request.headers.get('stripe-signature');
    /* verifyAndParse({ rawBody, signature }) */
  }, { parse: 'none' })
  ```
- Under Bun, the Stripe SDK selects the WebCrypto (`SubtleCryptoProvider`) backend, which
  **only supports async** HMAC. The synchronous `constructEvent` throws
  `CryptoProviderOnlySupportsAsyncError`. Use `stripe.webhooks.constructEventAsync` — it
  also works under Node (vitest), so tests exercise the production path.

### G9 — Trigger.dev: dispatch by string id
`apps/backend/src/lib/trigger.ts` + `apps/backend/trigger.config.ts`

`tasks.trigger('task-id', payload)` resolves the task at runtime, so routes/services
dispatch **without importing** the task definitions. Definitions live in
`apps/backend/src/trigger/` and are discovered via `trigger.config.ts` `dirs:
['./src/trigger']`. Import `tasks` from the SDK root (`@trigger.dev/sdk`) — in v4 the root
re-exports what the deprecated `/v3` subpath did.

### G10 — 4-layer + global error mapping
See §4. Routes are thin; services hold rules and throw domain errors; repositories own all
Drizzle; factories are lazy singletons (`instance ??= new S(new R(db))`). The global handler
maps `ZodError` → 400 (**full** issues array), `Unauthorized` → 401, `Forbidden` → 403,
`LimitReached` → 402, `NotFound` → 404, `Conflict` → 409.

### G11 — COPY, don't move, until the cutover
Keep legacy code in place (mark it with `// LEGACY:` headers) through every porting phase,
and delete it only in the dedicated cutover phase. This is what keeps the suite green the
whole way — the legacy routes and the new backend both work until you flip the web-app over.

### G12 — Cutover completeness: grep to zero
Before deleting `app/api/**`, drive **both** `@legacy` imports and inline `fetch('/api/...')`
calls to zero. The web-app had inline fetches in components (not just in `_hooks/`), and a
single missed one means deleting a route that is still live.

### G13 — Nested-worktree hoisting trap: declare every dependency
Pruning the root `package.json` exposed imports that were silently resolving to the **parent
repo's** `node_modules` (this migration ran in a git worktree). A clean install surfaced
hundreds of type errors from duplicate `drizzle-orm` / `@types/react` instances. Fix:
**every workspace declares every dependency it imports** at the pinned version
(`apps/backend/package.json` declares `drizzle-orm`, `date-fns`, `dotenv`, etc.). Verify with
a clean `rm -rf **/node_modules && bun install`.

### G14 — Shared packages must not import an app's env
`packages/config/src/index.ts` reads `process.env.NEXT_PUBLIC_WEBSITE_URL` with a localhost
fallback, not `@/env` (which points at the web-app). A shared package that reaches into one
app's env module cannot be consumed by the other app or by tooling.

> The backend imports the env-free `@repo/config/cmni-config` subpath directly
> (`apps/backend/src/modules/auth/routes.ts`) to avoid evaluating any web-app-coupled const
> in the barrel at boot.

### G15 — No `ignoreBuildErrors` crutch
Removing `next.config` `typescript.ignoreBuildErrors` surfaced real type errors the flag had
been hiding (e.g. `authClient.forgetPassword` → `requestPasswordReset`; a signup resolver
union that dropped the password field; a non-void `signOut` handler). Fix them for real —
do not re-add the flag. The web-app now type-checks clean.

### G16 — drizzle-kit schema glob, not the aggregated map
`packages/db/drizzle.config.ts` uses `schema: './src/schemas/**'`, NOT the aggregated
`schema-map.ts`. drizzle-kit's static scanner cannot see tables that are only reachable
through an object aggregation (`export const schema = { users, ... }`); it needs the raw
per-table files. (The Drizzle *client* still uses `schema-map.ts` — that is runtime, not the
static scan.)

### G17 — Docker: copy all workspace manifests before install
`Dockerfile.vercel` copies **every** workspace `package.json` before
`bun install --frozen-lockfile` — a partial manifest set fails a frozen install because the
whole graph is resolved against `bun.lock`. The backend binds `0.0.0.0:${PORT}` with `PORT`
defaulting to **80** (Vercel Container Images serve on 80). Bun runs the `.ts` entrypoint
directly — no build step. See the Docker section below.

---

## 6. Docker packaging

`Dockerfile.vercel` (Vercel Container Images, auto-detected by filename):

```dockerfile
FROM oven/bun:1-alpine
WORKDIR /app
# All manifests first (frozen install resolves the whole workspace graph).
COPY package.json bun.lock turbo.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/web-app/package.json apps/web-app/
COPY packages/*/package.json packages/<each>/   # one COPY per package
RUN bun install --frozen-lockfile
COPY apps/backend apps/backend
COPY packages packages
EXPOSE 80
CMD ["bun", "run", "apps/backend/src/index.ts"]
```

`docker-compose.yml` wires a local `postgres:17` (`pg_main`) + the `api` service
(built from `Dockerfile.vercel`, `bun --watch`, source live-mounted, `node_modules`
volume-masked so the host does not shadow installed deps).

**Verification status — VERIFIED.** `docker build -f Dockerfile.vercel -t cmni-api .`
succeeds: `bun install --frozen-lockfile` resolves the full workspace graph (2176 packages
— confirming that copying **all** manifests is required, G17), producing a ~491 MB image
that runs `bun run apps/backend/src/index.ts` with no build step. A single
`docker run --env-file … -p 2610:80` boots ("backend on :80") and answers
`GET /health` → 200 **without a live DB** (env only needs to *parse*; `postgres-js`
connects lazily). `docker compose up --build` brings up `pg_main` (`postgres:17`) + the
`api` service together, with `bun --watch` hot-reload confirmed on a source edit. The
Dockerfile also mirrors the proven sibling pattern at
`~/workspace/codegus/vercel-docker-test`.

> Environment caveat: Docker Desktop's pull proxy can hang at the manifest handshake for
> `oven/bun:1-alpine`. The build above resolved `FROM` from a locally-cached tag as a
> workaround; a normal Vercel/CI build pulls the base from Docker Hub as usual. The
> **committed Dockerfile was not modified** for the workaround.

A **future optimization**: a backend-filtered install (copy only the backend + its
transitive `@repo/*` manifests) would shrink the image; the current image installs the full
workspace for simplicity.

---

## 7. Verification

### Per-phase checklist
| Phase | Command | Green means |
|---|---|---|
| A packages | `bun install` + `bun turbo test:unit` + `bun lint` | packages build & test in isolation |
| B web-app move | `bun turbo build --filter=@repo/web-app` | app builds from new location |
| C scaffold | `bun run apps/backend/src/index.ts` → `/health` | Elysia boots, error handler maps 404 |
| D auth | curl `/api/auth/get-session`, `/api/auth/signup` | 200 null unauth; signup sets cookie |
| E modules | backend `vitest run` + `test:integration` | service unit + repo/route integration pass |
| F trigger | `bunx trigger deploy --dry-run` | task bundle builds |
| G wiring | web-app `tsc --noEmit` + build (no ignore flags) | end-to-end types resolve, build clean |
| H cutover | `grep -rn '@legacy' apps packages` empty | no legacy references remain |
| I prune/docker | clean `bun install` + `bun turbo build` | undeclared-dep trap closed |

### Full green-suite matrix (run at the end)
```bash
# Backend
cd apps/backend && bun vitest run && bunx tsc --noEmit && bun run test:integration
# Web-app (no ignore flags)
bun turbo build --filter=@repo/web-app
cd apps/web-app && bun vitest run && bunx tsc --noEmit
# Repo root
bun run test:unit   # turbo, all workspaces
bun lint
```

### Live E2E (proven for this migration)
A direct `bun run apps/backend/src/index.ts` against a real `postgres:17` verified the full
auth flow end-to-end: `/health` OK; signup → 200 + `create-my-next-idea.session_token`
cookie (auto-login, G6); enriched `GET /api/session` returns `user.initials`, `role`,
`activeOrganizationId` (G7); the `databaseHook` auto-created the org + owner membership
(G4); login; unauth `/api/session` → `null`; invalid signup body → 400 with the full Zod
issues array (G10).
