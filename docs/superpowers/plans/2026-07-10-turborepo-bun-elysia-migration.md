# TurboRepo + Bun/Elysia Backend Migration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the Next.js monolith into a TurboRepo monorepo: `apps/backend` (Bun + Elysia, all APIs/auth/Stripe/Trigger.dev, routes → service classes → repository classes) and `apps/web-app` (Next.js frontend only), with shared `packages/*`.

**Architecture:** Backend serves `api.<domain>` with cross-subdomain cookies + CORS credentials. Web-app consumes it via Eden Treaty typed client wrapped in React Query. Domain modules live in `apps/backend/src/modules/<domain>/` (routes.ts / service / repository / factory). Packages hold primitives only: db, contracts, ui, email, logger, config.

**Tech Stack:** Bun workspaces + Turborepo, Elysia (+ @elysiajs/cors, @elysiajs/eden), Better Auth 1.6.x, Drizzle + postgres, Zod 4 (Standard Schema validation in Elysia), Next.js 16, React Query, Trigger.dev 4, Stripe, Resend, Biome, Vitest.

**Spec:** `docs/superpowers/specs/2026-07-10-turborepo-bun-elysia-migration-design.md`

## Global Constraints

- All work happens in a fresh git worktree on branch `feat/turborepo-bun-elysia` (create via superpowers:using-git-worktrees at execution start).
- Package scope: `@repo/*`. Apps: `@repo/backend`, `@repo/web-app`. Packages: `@repo/db`, `@repo/contracts`, `@repo/ui`, `@repo/email`, `@repo/logger`, `@repo/config`.
- Ports: web-app `7879`, backend `2610`. Container listens on `PORT` (default 80).
- Validation errors always return the FULL Zod issues array: `{ error: parsed.error.issues }`, status 400. Never `issues[0].message`, never `flatten()`.
- Error mapping: ZodError→400 issues array; unauthenticated→401 `{ error: 'unauthorized' }`; CASL forbidden→403 `{ error: 'forbidden' }`; `LimitReachedError`→402 `{ code, key, planId, limit, used }`; `NotFoundError`→404; `ConflictError`→409; unknown→500 `{ error: 'internal_error' }` (logged).
- Services: classes, business rules only, NO HTTP/Elysia imports. Repositories: classes, ALL Drizzle queries, NO business rules. Routes: validation + service call only. Factories wire singletons; nothing `new`s a service outside its module factory.
- Biome (single quotes, 2-space, no trailing commas, semicolons) stays at repo root and governs all workspaces.
- Existing test bodies are PORTED, not deleted. Done bar: `bun turbo test lint build` fully green, zero skipped tests.
- Elysia APIs MUST be verified against installed docs before first use (`bun add elysia` then read `node_modules/elysia/README.md` + https://elysiajs.com/essential/validation.html#standard-schema). Better Auth cross-subdomain config verified against `node_modules/better-auth` docs. Do not trust memory.
- i18n keys/dictionaries untouched (frontend concern; dictionary parity rule still applies to any copy changes).
- Commit after every task minimum; prefer commit per green test cycle. Conventional commits.

---

### Task 1: Turborepo + bun workspaces root scaffold

**Files:**
- Modify: `package.json` (root — becomes workspace root)
- Create: `turbo.json`
- Create: `apps/.gitkeep`, note: packages/ already exists
- Modify: `.gitignore` (add `.turbo`)

**Interfaces:**
- Produces: workspace root with `workspaces: ["apps/*", "packages/*"]`; turbo tasks `dev`, `build`, `test`, `test:unit`, `test:integration`, `lint`.

- [ ] **Step 1: Rewrite root package.json**

Keep `name: "create-my-next-idea"`, `private: true`. Remove ALL dependencies/devDependencies except: `turbo`, `@biomejs/biome`, `typescript` (deps move to their workspace in later tasks; until Task 7 the root keeps the full current dependency set — so in THIS step only ADD, don't remove):

```json
{
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "test": "turbo test",
    "test:unit": "turbo test:unit",
    "test:integration": "turbo test:integration",
    "lint": "biome check ."
  }
}
```

Add `"turbo": "^2"` to devDependencies. Keep every existing dependency for now (they migrate out in Tasks 2–7; Task 17 prunes the root).

- [ ] **Step 2: Create turbo.json**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": { "cache": false, "persistent": true },
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "test": { "dependsOn": ["test:unit", "test:integration"] },
    "test:unit": { "outputs": ["coverage/**"] },
    "test:integration": { "cache": false },
    "lint": {}
  }
}
```

- [ ] **Step 3: Install + verify**

Run: `bun install && bunx turbo --version`
Expected: turbo 2.x prints. `bun run lint` still passes (biome).

- [ ] **Step 4: Commit** — `chore: scaffold turborepo + bun workspaces root`

---

### Task 2: Extract `@repo/logger` and `@repo/config`

**Files:**
- Create: `packages/logger/package.json`, move `packages/plugins/logger/*` → `packages/logger/src/`
- Create: `packages/config/package.json`, move `packages/plugins/config.ts` → `packages/config/src/index.ts`, move `cmni-config.ts` → `packages/config/src/cmni-config.ts`
- Move tests: `packages/plugins/logger/__tests__` → `packages/logger/src/__tests__`; config tests from `packages/plugins/__tests__` (config-related) → `packages/config/src/__tests__`

**Interfaces:**
- Produces: `import { createLoggerClient } from '@repo/logger'`; `import { cmniConfig, getCMSBasePath, getAuthenticatedPaths } from '@repo/config'`.

- [ ] **Step 1: Create package.json for each** (template — same shape for every package in Tasks 2–6):

```json
{
  "name": "@repo/logger",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": { "test:unit": "vitest run" }
}
```

Each package gets its own minimal `vitest.config.mts` (node environment) and `tsconfig.json` extending a root `tsconfig.base.json` (create it: strict, moduleResolution bundler, jsx preserve).

- [ ] **Step 2: git mv the sources, add `src/index.ts` barrel re-exporting the public API**

- [ ] **Step 3: Update all imports repo-wide** — `@/packages/plugins/logger/logger` → `@repo/logger`; `@/packages/plugins/config` → `@repo/config`; `@/cmni-config` → `@repo/config`. Use grep to find every site; zero references to old paths remain.

- [ ] **Step 4: Run tests** — `bun vitest run packages/logger packages/config` and the full existing suite `bun run test:unit` (root vitest still owns app tests at this point). Expected: green.

- [ ] **Step 5: Commit** — `refactor: extract @repo/logger and @repo/config packages`

---

### Task 3: Extract `@repo/db` (Drizzle)

**Files:**
- Create: `packages/db/package.json` (deps: `drizzle-orm`, `postgres`; devDeps: `drizzle-kit`, `dotenv`)
- Move: `packages/plugins/database/primary/*` → `packages/db/src/` (client.ts, migrate.ts, schema-map.ts, schemas/, migrations/, seeds/)
- Move: `drizzle.config.ts` → `packages/db/drizzle.config.ts` (fix paths: schema `./src/schema-map.ts`, out `./src/migrations`)
- Create: `packages/db/src/index.ts` exporting `db` client, all schemas, `schemaMap`

**Interfaces:**
- Produces: `import { db } from '@repo/db'`; `import { users, organizations, sessions, accounts, verifications, members, invitations, metadata, signupIntents, stripeEvents, subscriptions } from '@repo/db/schemas'` (add `"./schemas": "./src/schemas/index.ts"` to exports).
- db scripts move here: `db:generate`, `db:push`, `db:migrate`, `db:studio` (root scripts delegate: `"db:generate": "bun --cwd packages/db db:generate"`).

- [ ] **Step 1: git mv + package.json + exports**
- [ ] **Step 2: Update env access** — client.ts currently imports `@/env`; change to read `process.env.DATABASE_URL` directly with a clear throw if missing (packages must not depend on app env modules).
- [ ] **Step 3: Update all imports repo-wide** (`@/packages/plugins/database/primary/...` → `@repo/db`/`@repo/db/schemas`). grep to zero.
- [ ] **Step 4: Verify** — `bun run test:unit` green; `bun --cwd packages/db db:generate` runs (no schema changes → "No schema changes").
- [ ] **Step 5: Commit** — `refactor: extract @repo/db package`

---

### Task 4: Extract `@repo/contracts` (shared Zod + CASL)

**Files:**
- Create: `packages/contracts/package.json` (deps: `zod`, `@casl/ability`)
- Move: `packages/factory/organizations/validators.ts` → `packages/contracts/src/organizations.ts`
- Move: `packages/factory/users/validators.ts` → `packages/contracts/src/users.ts`
- Move: `packages/factory/metadata/validators.ts` → `packages/contracts/src/metadata.ts`
- Move: `packages/factory/admin/validators.ts` → `packages/contracts/src/admin.ts`
- Move: `packages/factory/setup/validators.ts` → `packages/contracts/src/setup.ts`
- Move: `packages/factory/metadata/models/*.ts` → `packages/contracts/src/models/`
- Move: `packages/plugins/authorization/{abilities,roles,subjects,index}.ts` → `packages/contracts/src/authorization/`
- Move: `packages/factory/plans/plans-config.ts` + `plans/utils.ts` types → `packages/contracts/src/plans.ts` (PLANS map is shared: pricing page reads it, backend enforces limits)
- Create: `packages/contracts/src/index.ts` barrel

**Interfaces:**
- Produces: `import { defineAbilitiesFor } from '@repo/contracts/authorization'`; validators via `@repo/contracts` named exports; `PLANS`, `PLAN_IDS` from `@repo/contracts/plans`.
- NOTE: `AbilityProvider` / `useAbility` React pieces stay with web-app (they're React), only `defineAbilitiesFor(role)` + subjects/roles move here.

- [ ] **Step 1: git mv + package.json + barrel + exports map** (`"."`, `"./authorization"`, `"./plans"`)
- [ ] **Step 2: Update all imports repo-wide.** grep to zero old paths.
- [ ] **Step 3: Run full unit suite + lint.** Expected green.
- [ ] **Step 4: Commit** — `refactor: extract @repo/contracts package`

---

### Task 5: Extract `@repo/email`

**Files:**
- Create: `packages/email/package.json` (deps: `resend`, `@react-email/components`, `react`; devDeps: `react-email`)
- Move: `packages/plugins/email/*` → `packages/email/src/` (client.ts, send-email.ts, templates/)

**Interfaces:**
- Produces: `import { sendEmail } from '@repo/email'`; templates importable as `@repo/email/templates/...` (exports wildcard `"./templates/*": "./src/templates/*"`).
- `email` dev script moves: `"email": "email dev --dir src/templates --port 7777"`.

- [ ] **Step 1: git mv + package.json + env decoupling** (RESEND_API_KEY/RESEND_FROM_EMAIL read from process.env with throw-if-missing, not `@/env`)
- [ ] **Step 2: Update imports repo-wide; run suite + lint; commit** — `refactor: extract @repo/email package`

---

### Task 6: Extract `@repo/ui`

**Files:**
- Create: `packages/ui/package.json` (deps: all `@radix-ui/*`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `cmdk`, `sonner`, `react-hook-form` peer bits — exactly the imports the ui sources use; devDeps: react types)
- Keep in place: `packages/ui/**` already exists — just add package.json + exports:

```json
"exports": {
  "./core-components/*": "./core-components/*.tsx",
  "./app-components/*": "./app-components/*.tsx",
  "./hooks/*": "./hooks/*.ts",
  "./providers/*": "./providers/*.tsx",
  "./utils": "./utils.ts"
}
```

**Interfaces:**
- Produces: `@/packages/ui/core-components/button` → `@repo/ui/core-components/button` (mechanical rewrite everywhere).

- [ ] **Step 1: package.json + exports; move ui tests config into package or leave to web-app vitest (choose: web-app runs component tests — ui package has no test runner; tests live next to components and are picked up by web-app vitest include pattern `../../packages/ui/**/__tests__/**`)**
- [ ] **Step 2: Rewrite imports repo-wide (`@/packages/ui/` → `@repo/ui/`); grep to zero; suite + lint green; commit** — `refactor: extract @repo/ui package`

---

### Task 7: Move Next.js app to `apps/web-app`

**Files:**
- Create: `apps/web-app/package.json` — name `@repo/web-app`; scripts: `dev` (next dev --port 7879), `build`, `start`, `test:unit` (vitest run --coverage), `test:integration` (bash scripts/run-integration-tests.sh — web variant if any; otherwise omit); deps: everything frontend from current root package.json (next, react, react-query, tailwind, motion, nuqs, react-hook-form, zod, `@repo/ui`, `@repo/contracts`, `@repo/config`, `@repo/logger`, better-auth (client), stripe react libs, i18n libs, cms libs...)
- git mv: `app/` → `apps/web-app/app/`, `public/` → `apps/web-app/public/`, `next.config.ts`, `postcss.config.mjs`, `components.json`, `proxy.ts`, `next-env.d.ts`, `vitest.config.mts`, `vitest.setup.ts`, `vitest.server-only.stub.ts`, `env.ts` → `apps/web-app/env.ts`
- Move: `packages/plugins/cms/` → `apps/web-app/lib/cms/`; `packages/plugins/i18n/` → `apps/web-app/lib/i18n/`; `packages/plugins/core-components/` → `apps/web-app/lib/core-components/`
- Move (temporarily, until Tasks 9–16 relocate them): `packages/plugins/auth`, `packages/plugins/stripe`, `packages/factory/*` remain at root `packages/` importable — web-app tsconfig path alias `@/*` → `apps/web-app/*` PLUS keep a `@legacy/*` → `<repoRoot>/packages/*` alias so the app compiles during the transition. Delete `@legacy` in Task 17.
- Create: `apps/web-app/tsconfig.json` (extends root base; paths `@/*: ["./*"]`, `@legacy/*: ["../../packages/*"]`)

**Interfaces:**
- Produces: `bun turbo dev --filter=@repo/web-app` boots Next on 7879; `bun turbo test:unit --filter=@repo/web-app` runs the ported jsdom suite.

- [ ] **Step 1: git mv everything listed**
- [ ] **Step 2: Rewrite imports** — `@/app/...` stays `@/app/...` (alias root moved); `@/packages/plugins/{auth,stripe}` and `@/packages/factory/*` → `@legacy/...`; `@/env` → `@/env` (still local file). API route files under `apps/web-app/app/api` keep compiling — they are deleted in Task 16, not now.
- [ ] **Step 3: vitest config include paths fixed; run app build + unit suite** — `bun turbo build --filter=@repo/web-app` and `test:unit`. Expected: green.
- [ ] **Step 4: Commit** — `refactor: move Next.js app to apps/web-app`

---

### Task 8: Scaffold `apps/backend` (Elysia)

**Files:**
- Create: `apps/backend/package.json`:

```json
{
  "name": "@repo/backend",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "scripts": {
    "dev": "bun --watch src/index.ts",
    "build": "bun build src/index.ts --target bun --outdir dist",
    "test:unit": "vitest run --coverage",
    "test:integration": "bash scripts/run-integration-tests.sh",
    "trigger:dev": "trigger dev",
    "trigger:deploy": "trigger deploy"
  },
  "dependencies": {
    "elysia": "latest", "@elysiajs/cors": "latest",
    "better-auth": "1.6.5", "stripe": "^22.1.1", "resend": "^6.9.4",
    "@trigger.dev/sdk": "4.4.3", "zod": "^4.3.6",
    "@repo/db": "workspace:*", "@repo/contracts": "workspace:*",
    "@repo/email": "workspace:*", "@repo/logger": "workspace:*",
    "@repo/config": "workspace:*"
  }
}
```

(pin `elysia`/`@elysiajs/cors` to the actual latest at install time; VERIFY Standard Schema (Zod) validation support in the installed version's docs before writing routes)

- Create: `apps/backend/env.ts` — Zod-validated (same pattern as current root env.ts) with keys from spec: DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, BETTER_AUTH_ALLOWED_ORIGINS, STRIPE_*, RESEND_*, TRIGGER_SECRET_KEY, ENCRYPTION_SECRET, INTERNAL_API_KEY, WEBSITE_URL, COOKIE_DOMAIN (optional, prod only), PORT (coerce number, default 80... dev script sets PORT=2610 via `.env.local`).
- Create: `apps/backend/src/lib/errors.ts`:

```ts
export class NotFoundError extends Error {}
export class ConflictError extends Error {}
export class UnauthorizedError extends Error {}
export class ForbiddenError extends Error {}
// LimitReachedError MOVES here from packages/factory (limits) with its
// { code, key, planId, limit, used } payload — preserve field names exactly.
```

- Create: `apps/backend/src/lib/error-handler.ts` — Elysia `onError` mapping per Global Constraints table (ZodError check via `error instanceof ZodError` or Elysia's validation error wrapper — verify how Elysia surfaces Standard Schema failures and unwrap to `issues`).
- Create: `apps/backend/src/index.ts`:

```ts
import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { env } from '../env';
import { errorHandler } from './lib/error-handler';

const app = new Elysia()
  .use(cors({ origin: env.WEBSITE_URL, credentials: true }))
  .use(errorHandler)
  .get('/health', () => ({ status: 'ok' }))
  .listen({ port: env.PORT, hostname: '0.0.0.0' });

export type App = typeof app;
console.log(`backend on :${env.PORT}`);
```

(modules are `.use()`d here as later tasks add them)
- Create: `apps/backend/vitest.config.mts` (node env), `apps/backend/vitest.integration.config.ts` + `scripts/run-integration-tests.sh` (copy root script, adjust paths; Docker postgres:17 lifecycle preserved)
- Create: `apps/backend/tsconfig.json`

**Interfaces:**
- Produces: `export type App` for Eden. `GET /health` → `{ status: 'ok' }`. Error classes + handler used by every module task.

- [ ] **Step 1: Write failing test** — `apps/backend/src/__tests__/health.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { app } from '../index';

it('GET /health returns ok', async () => {
  const res = await app.handle(new Request('http://localhost/health'));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: 'ok' });
});
```

(export `app` const from index.ts; guard `.listen` behind `if (import.meta.main)` so tests don't bind a port — verify `import.meta.main` works under vitest, else use `process.env.NODE_ENV !== 'test'`)

- [ ] **Step 2: Run — fails (no module). Implement scaffold. Run — passes.**
- [ ] **Step 3: Error handler unit tests** — throw each error class from a test route; assert exact status + body shape per Global Constraints table (including 400 body `{ error: [...issues] }` from an invalid Zod body).
- [ ] **Step 4: Lint + commit** — `feat(backend): scaffold Elysia app with error mapping`

---

### Task 9: Better Auth on Elysia + guards

**Files:**
- Move: `packages/plugins/auth/auth.ts` → `apps/backend/src/modules/auth/auth.ts` — config changes: `baseURL: env.BETTER_AUTH_URL`; add

```ts
advanced: {
  crossSubDomainCookies: { enabled: !!env.COOKIE_DOMAIN, domain: env.COOKIE_DOMAIN },
  defaultCookieAttributes: env.COOKIE_DOMAIN
    ? { sameSite: 'none', secure: true, partitioned: false }
    : undefined
},
trustedOrigins: env.BETTER_AUTH_ALLOWED_ORIGINS.split(',')
```

(VERIFY exact option names in `node_modules/better-auth` docs/types — do not guess)
- Move: `packages/factory/auth/signup-intent-service.ts` → `apps/backend/src/modules/auth/signup-intent-service.ts` (class-wrap in Task 10 pattern if it touches DB — it does: give it `SignupIntentRepository`)
- Port route: `apps/web-app/app/api/auth/signup/route.ts` → `apps/backend/src/modules/auth/routes.ts`
- Create: `apps/backend/src/modules/auth/index.ts`:

```ts
import { Elysia } from 'elysia';
import { auth } from './auth';

export const authModule = new Elysia()
  .mount('/api/auth', auth.handler)   // verify .mount vs .all('/api/auth/*') against Elysia docs + Better Auth Elysia integration guide
  .use(signupRoutes);
```

- Create: `apps/backend/src/lib/guards.ts`:

```ts
import { auth } from '../modules/auth/auth';
import { defineAbilitiesFor } from '@repo/contracts/authorization';
import { ForbiddenError, UnauthorizedError } from './errors';

export async function requireSession(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session) throw new UnauthorizedError();
  return session;
}

export async function requireAbility(headers: Headers, action: string, subject: string) {
  const session = await requireSession(headers);
  const ability = defineAbilitiesFor(session.user.role);
  if (!ability.can(action, subject)) throw new ForbiddenError();
  return session;
}
```

Routes consume via `({ request }) => requireSession(request.headers)`.

**Interfaces:**
- Produces: `authModule` mounted in index.ts; `requireSession(headers)` / `requireAbility(headers, action, subject)` for every protected route in Tasks 10–14; Better Auth endpoints live under `/api/auth/*`.

- [ ] **Step 1: Failing integration test** — sign-up via `app.handle` POST `/api/auth/sign-up/email`, then session fetch with returned cookie; port assertions from `packages/plugins/auth/__tests__` + `apps/web-app/app/api/auth` tests.
- [ ] **Step 2: Implement mount + guards; tests green.**
- [ ] **Step 3: Guard unit tests** — 401 without cookie, 403 for role `user` on admin-only ability.
- [ ] **Step 4: Lint + commit** — `feat(backend): mount Better Auth with cross-subdomain cookies + guards`

---

### Task 10: Users module (reference implementation — copy this pattern for Tasks 11–14)

**Files:**
- Create: `apps/backend/src/modules/users/user-repository.ts` — class `UserRepository { constructor(private db: Db) }`; move every Drizzle query from `packages/factory/users/services/user-service.ts` + `user-organization-service.ts` into methods (`findById`, `findByEmail`, `list(params): Promise<{rows, total}>`, `insert`, `update`, `delete`, `listOrganizations(userId)`, `syncOrganizations(userId, orgIds)` ...exact set = the queries that exist in those two files; preserve semantics verbatim).
- Create: `apps/backend/src/modules/users/user-service.ts` — class `UserService { constructor(private repo: UserRepository) }`; move business rules (unique-email validation, pagination shaping to `PaginatedResult<T>`, diff-based org sync) from the factory services into methods with the SAME names/signatures the factory functions had (`listUsers`, `getUser`, `createUser`, `updateUser`, `deleteUser`, `listUserOrganizations`, `syncUserOrganizations`, `setActive`, `setActiveOrganization`, `resendVerification`).
- Create: `apps/backend/src/modules/users/factory.ts`:

```ts
import { db } from '@repo/db';
import { UserRepository } from './user-repository';
import { UserService } from './user-service';

let instance: UserService | undefined;
export function getUserService() {
  return (instance ??= new UserService(new UserRepository(db)));
}
```

- Create: `apps/backend/src/modules/users/routes.ts` — Elysia instance covering the 6 user routes currently at `apps/web-app/app/api/users/**/route.ts` (`GET/POST /api/users`, `GET/PATCH/DELETE /api/users/:id`, `GET/PUT /api/users/:id/organizations`, `POST /api/users/:id/resend-verification`, `PATCH /api/users/:id/active-organization`, `PATCH /api/users/:id/active` — read each route file for the exact methods/params and reproduce 1:1). Zod schemas from `@repo/contracts`. Guards per current route behavior (check each Next route for its session/ability checks and mirror them).
- Tests: port `apps/web-app/app/api/users/**/__tests__/*` → `apps/backend/src/modules/users/__tests__/routes.test.ts` (via `app.handle(new Request(...))`, same assertions incl. Zod-issues body shape) + port `packages/factory/users/services/__tests__/*.integration.test.ts` → repository/service integration tests.

**Interfaces:**
- Consumes: `requireSession`/`requireAbility` (Task 9), errors (Task 8), `@repo/db`, `@repo/contracts`.
- Produces: `usersModule` (Elysia instance) `.use()`d in index.ts; `getUserService()` for admin/billing modules.

- [ ] **Step 1: Port service+repo integration tests (failing — modules don't exist)**
- [ ] **Step 2: Implement repository, then service; integration tests green**
- [ ] **Step 3: Port route tests (failing); implement routes.ts; green**
- [ ] **Step 4: Wire `usersModule` into index.ts; lint; commit** — `feat(backend): users module (routes/service/repository)`

---

### Task 11: Organizations module

Same 4-layer pattern as Task 10. Sources:
- Services→ `packages/factory/organizations/services/organization-service.ts`, `auto-tenant-service.ts`; limits from `packages/factory` limits service (`assertWithinLimit`) — `LimitReachedError` now imported from `apps/backend/src/lib/errors.ts`; metadata org-model logic from `packages/factory/metadata/services/metadata-service.ts` (org part) + encryption from `packages/factory/encryption.ts` (move to `apps/backend/src/lib/encryption.ts`, AES-256-GCM `ev:` prefix semantics preserved).
- Routes → the 6 files under `apps/web-app/app/api/organizations/**/route.ts` (incl. `[id]/limits`, `[id]/public-key`, `[id]/users`, `[id]/metadata`). Integrations-vs-credentials rule preserved: GET `/api/organizations/:id` cherry-picks public keys into `integrations`, never returns raw credentials.
- Tests: port `packages/factory/organizations/services/__tests__/*` + any org route tests.

Classes: `OrganizationRepository`, `OrganizationService` (with `AutoTenantService` folded as methods or sibling class — mirror existing file split), `getOrganizationService()`.

- [ ] Steps: same TDD cycle as Task 10 (port tests → repo → service → routes → wire → lint → commit `feat(backend): organizations module`).

---

### Task 12: Account, Admin, Global-metadata modules

- `account`: route `apps/web-app/app/api/account/metadata/route.ts`; service = user-metadata logic from `packages/factory/metadata/services/user-metadata-service.ts` → `AccountService` + `MetadataRepository` (shared with Task 11's metadata storage — put `MetadataRepository` in `apps/backend/src/modules/metadata/` used by both).
- `admin`: routes `admin/setup` + `admin/onboard`; service sources `packages/factory/setup/services/setup-service.ts` (`isSetupRequired` exposed as `GET /api/admin/setup` — proxy.ts consumes it in Task 15) + onboard logic from the onboard route file.
- `global-metadata`: route `app/api/global-metadata/route.ts` + `packages/factory/metadata` global model.
- Port all matching tests.

- [ ] Steps: TDD cycle per module; wire; lint; commit `feat(backend): account, admin, global-metadata modules`.

---

### Task 13: Billing module (Stripe)

**Files:**
- Move: `packages/plugins/stripe/*` → `apps/backend/src/modules/billing/stripe/` (client, checkout, portal, subscription, customer, webhook signature verify)
- Move: `packages/factory/billing/services/*` (billing-email-dispatcher, billing-recipient-service, billing-state-service), `packages/factory/subscriptions/services/subscription-service.ts` (incl. `syncSubscriptionToOrg`), `packages/factory/plans/{stripe-prices,stripe-price-fetcher,geo-currency-server,geo-currency}.ts` → `apps/backend/src/modules/billing/` as `BillingService`/`SubscriptionService` classes + `SubscriptionRepository`/`StripeEventRepository`.
- Routes → the 6 files under `apps/web-app/app/api/stripe/**/route.ts`. Webhook: Elysia route reading RAW body (verify Elysia raw-body access — `request.text()` before validation; no body schema on this route), signature verify, insert `stripe_event` PK row (idempotency), dispatch `stripe-process-event` Trigger task, return 200 fast. Cancel/resume call Stripe then `syncSubscriptionToOrg(sub)` inline BEFORE responding (cache-invalidation rule).
- `requireBillingActive` from `packages/plugins/auth/auth-guard.ts`: billing-state half moves into `BillingService.getBillingState(orgId)` exposed as `GET /api/organizations/:id/billing-state`; web-app-side gate re-implemented in Task 15.
- Port tests: all 5 `apps/web-app/app/api/stripe/**/__tests__` files.

- [ ] Steps: TDD cycle (webhook tests first — they encode idempotency + signature failure cases); wire; lint; commit `feat(backend): billing module with Stripe webhook`.

---

### Task 14: Trigger.dev move

**Files:**
- Move: `trigger.config.ts` → `apps/backend/trigger.config.ts` (update `dirs` to `./src/trigger`)
- Move: `packages/trigger/*` → `apps/backend/src/trigger/` (stripe-send-billing-email.ts, trial-reminders.ts, utils.ts + tests)
- Tasks import services via module factories (`getBillingService()` etc.), templates via `@repo/email`.

- [ ] Steps: port tests → fix imports → `bunx trigger dev --dry-run` or type-check to validate config loads → lint → commit `feat(backend): move Trigger.dev tasks into backend`.

---

### Task 15: Web-app — Eden client, auth client, RSC guards, proxy

**Files:**
- Create: `apps/web-app/lib/api.ts`:

```ts
import { treaty } from '@elysiajs/eden';
import type { App } from '@repo/backend';

export const api = treaty<App>(process.env.NEXT_PUBLIC_API_URL!, {
  fetch: { credentials: 'include' }
});
```

(add `@elysiajs/eden` dep + `@repo/backend` as devDependency for types only; VERIFY treaty options shape in installed @elysiajs/eden docs)
- Modify: `packages/plugins/auth/auth-client.ts` → move to `apps/web-app/lib/auth-client.ts`, `baseURL: process.env.NEXT_PUBLIC_API_URL`.
- Create: `apps/web-app/lib/auth-guards.ts` — replaces `@legacy` auth-guard/auth-service:

```ts
import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { defineAbilitiesFor } from '@repo/contracts/authorization';

export const getSession = cache(async () => {
  const h = await headers();
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/get-session`, {
    headers: { cookie: h.get('cookie') ?? '' },
    cache: 'no-store'
  });
  if (!res.ok) return null;
  const session = await res.json();
  if (!session) return null;
  return enrich(session); // port computed fields (user.initials, ability binding) from packages/plugins/auth/auth-service.ts
});

export async function requireSession(redirectPath = '/auth/login') { /* redirect if null — port current behavior incl. ?r= origin param */ }
export async function requireAbility(action: string, subject: string, redirectPath?: string) { /* port from packages/plugins/auth/auth-guard.ts, ability from @repo/contracts */ }
export async function requireBillingActive(pathname: string) { /* fetch GET /api/organizations/:id/billing-state; port redirect rules */ }
```

- Modify: `apps/web-app/proxy.ts` — replace `auth.api.getSession` with the same forwarded-cookie fetch; replace `isSetupRequired()` import with `GET ${API_URL}/api/admin/setup`; keep locale handling.
- Rewrite hooks: every `_hooks/use-*.ts` that fetches `/api/...` switches to `api.*` Eden calls (13 hook files listed by inventory; mechanical: same query keys, same invalidation, same exported names).
- Update `env.ts` (web-app): now only `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WEBSITE_URL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` + any NEXT_PUBLIC still referenced. Server-only keys removed.

- [ ] **Step 1: Port/adapt hook unit tests to Eden mock (failing), rewrite hooks, green**
- [ ] **Step 2: Guards unit tests (mock fetch): session null → redirect; role user + admin subject → redirect; green**
- [ ] **Step 3: `bun turbo build --filter=@repo/web-app` passes**
- [ ] **Step 4: Lint + commit** — `feat(web-app): consume backend via Eden Treaty; RSC guards call backend`

---

### Task 16: Delete `apps/web-app/app/api` + legacy packages

**Files:**
- Delete: `apps/web-app/app/api/**` (all 24 routes + their `__tests__` — every test must already have a ported equivalent in backend; VERIFY by diffing test names before deleting)
- Delete: `packages/factory/**`, `packages/plugins/**` (everything left: auth, stripe, authorization re-exports, database stub, etc.)
- Remove `@legacy/*` alias from web-app tsconfig.

- [ ] **Step 1: Test-name diff** — `grep -rh "it(\|test(\|describe(" apps/web-app/app/api | sort` vs backend equivalents; every case accounted for.
- [ ] **Step 2: Delete; grep zero references to deleted paths; full `bun turbo test lint build` green.**
- [ ] **Step 3: Commit** — `refactor: remove Next API routes and legacy packages`

---

### Task 17: Root cleanup + dependency pruning

- Root package.json: dependencies section now ONLY turbo/biome/typescript (+ shared devtooling). Each workspace owns its deps. `bun install` from clean `node_modules` (delete + reinstall) must succeed.
- Move root `vitest.*` leftovers, `scripts/`, `coverage/` config into their owning apps. `.vercelignore` reviewed.
- `bun turbo test lint build` green from scratch.

- [ ] Commit — `chore: prune root dependencies to workspace owners`

---

### Task 18: Dockerfile.vercel + compose

**Files:**
- Create: `Dockerfile.vercel` (repo root — Vercel Container Images auto-detects; pattern from `~/workspace/codegus/vercel-docker-test/Dockerfile.vercel`):

```dockerfile
FROM oven/bun:1-alpine
WORKDIR /app
COPY package.json bun.lock turbo.json ./
COPY apps/backend/package.json apps/backend/
COPY packages/db/package.json packages/db/
COPY packages/contracts/package.json packages/contracts/
COPY packages/email/package.json packages/email/
COPY packages/logger/package.json packages/logger/
COPY packages/config/package.json packages/config/
RUN bun install --frozen-lockfile
COPY apps/backend apps/backend
COPY packages packages
EXPOSE 80
CMD ["bun", "run", "apps/backend/src/index.ts"]
```

- Create: `.dockerignore` — `node_modules`, `**/node_modules`, `.next`, `coverage`, `.database`, `.turbo`, `apps/web-app`, `docs`
- Modify: `docker-compose.yml` — keep `pg_main`; add:

```yaml
  api:
    build:
      context: .
      dockerfile: Dockerfile.vercel
    command: bun --watch apps/backend/src/index.ts
    ports:
      - "2610:80"
    environment:
      - DATABASE_URL=postgres://postgres:postgres@pg_main:5432/create_my_next_idea
    env_file:
      - apps/backend/.env.local
    volumes:
      - .:/app
      - /app/node_modules
    depends_on:
      - pg_main
```

- [ ] **Step 1: `docker build -f Dockerfile.vercel -t cmni-api .` succeeds; `docker run --rm -p 2610:80 --env-file apps/backend/.env.local cmni-api` then `curl localhost:2610/health` → `{"status":"ok"}`**
- [ ] **Step 2: `docker compose up --build` — postgres + hot-reload api; edit a route file, confirm restart; `docker compose down`**
- [ ] **Step 3: Commit** — `feat: Dockerfile.vercel (Container Images) + backend compose service`

---

### Task 19: End-to-end verification + MIGRATION-GUIDE.md

- [ ] **Step 1: Full matrix** — clean install, `bun turbo test lint build`; boot both apps (`turbo dev`), manual pass: login → admin dashboard → org CRUD → billing page (Stripe test mode) → logout. Mobile viewport check per CLAUDE.md. Use the `verify` skill.
- [ ] **Step 2: Write `docs/MIGRATION-GUIDE.md`** per spec section "Deliverable: Reusable Migration Guide": inventory checklist; ordered phases mirroring Tasks 1–18 with the exact commands that were actually run; copy-paste templates (repository/service/factory/routes/error-handler/guards — lift the final code from this repo); per-phase verification checklists; troubleshooting log of every real gotcha hit during Tasks 1–18 (record them as you go in a scratch NOTES.md).
- [ ] **Step 3: Commit** — `docs: reusable migration guide` — then finishing-a-development-branch skill.

---

## Self-Review (done at write time)

- Spec coverage: layout→T1–7; backend layers→T8–13; Better Auth/cookies→T9; Eden+React Query→T15; RSC guards+proxy→T15; Trigger→T14; delete app/api→T16; Docker→T18; migration guide→T19; testing bar→every task + T19. ✔
- Placeholder scan: code shown for all NEW files; moved code referenced by exact existing path (it lives in-repo — the mover reads it there). Signatures for cross-task interfaces pinned in Interfaces blocks. ✔
- Type consistency: `getUserService`/`getOrganizationService`/`getBillingService` naming uniform; error classes single source `src/lib/errors.ts`; `App` type exported once. ✔
