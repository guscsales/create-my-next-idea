# TurboRepo + Bun/Elysia Backend Migration — Design

**Date:** 2026-07-10
**Status:** Approved by user (sections 1–3)

## Goal

Split the Next.js monolith into a TurboRepo monorepo:

- `apps/backend` — Bun + Elysia. Owns every API route, Better Auth, Stripe, Trigger.dev tasks, email sending, and all business logic.
- `apps/web-app` — Next.js. Frontend only: pages, RSC, React Query, SSG. No `app/api`.
- `packages/*` — cross-cutting primitives shared by both apps.

## Decisions (locked)

| Decision | Choice |
|---|---|
| Topology | Backend on subdomain `api.<domain>`; cross-subdomain cookies + CORS with credentials |
| API client | Eden Treaty (`@elysiajs/eden`) typed from backend, wrapped in React Query hooks |
| Auth in Next | RSC guards stay; they call backend `GET /api/auth/get-session` with forwarded cookies, per-request `cache()` |
| Backend layering | Elysia routes (thin) → Service classes (business rules) → Repository classes (all Drizzle) — factories wire instances |
| Code placement | Approach A: domain modules live in `apps/backend/src/modules`; packages hold primitives only |
| Workflow | All work in a fresh git worktree, single migration branch |

## Monorepo Layout

```
turbo.json                     # turbo tasks: dev, build, test, lint
package.json                   # bun workspaces: ["apps/*", "packages/*"]
biome.json                     # root, shared
apps/
  backend/                     # Bun + Elysia (port 2610)
    src/
      index.ts                 # app assembly: CORS, error mapping, module mount; exports `type App`
      modules/
        auth/                  # Better Auth mount + signup route
        users/                 # routes.ts + user-service.ts + user-repository.ts + factory.ts
        organizations/
        account/
        admin/                 # setup, onboard
        billing/               # stripe checkout/portal/cancel/resume/subscription/webhook
        global-metadata/
      trigger/                 # trigger.dev tasks (import services via factories)
    trigger.config.ts
    env.ts                     # backend-only env
  web-app/                     # Next.js (port 7879): (www) + admin + auth pages; NO app/api
    env.ts                     # NEXT_PUBLIC_* only
packages/
  db/                          # drizzle client, schemas, migrations, drizzle.config
  contracts/                   # shared Zod schemas + API types + CASL ability definitions
  ui/                          # current packages/ui, unchanged
  email/                       # react-email templates (backend + trigger consume)
  logger/                      # logger plugin
  config/                      # cmni-config
```

Dissolutions:

- `packages/factory` and `packages/plugins/{auth,stripe,authorization}` → `apps/backend/src/modules/*`.
- `packages/plugins/{cms,i18n,core-components}` → `apps/web-app` (frontend concerns).
- Authorization (CASL) splits: `defineAbilitiesFor(role)` moves to `packages/contracts` (both sides need `ability.can`); enforcement lives in backend guards and web-app RSC guards.

Package names use the `@repo/*` scope. Root scripts delegate to turbo.

## Backend Architecture

Per module:

- **`routes.ts`** — Elysia instance. Validates input with `contracts` Zod schemas (Elysia ≥1.3 Standard Schema support). Calls service, maps result to response. Zero business logic. Validation failures return the full Zod issues array: `{ error: issues }`, status 400 (current rule preserved).
- **`<domain>-service.ts`** — class holding business rules only. No HTTP or Elysia imports. Constructor receives repositories (and other services). Throws typed domain errors (`LimitReachedError`, `NotFoundError`, `ConflictError`).
- **`<domain>-repository.ts`** — class wrapping all Drizzle queries for its tables. No business rules. Constructor receives the db client from `packages/db`.
- **`factory.ts`** — builds singleton service instances with wired repositories. Trigger tasks and other modules import from factories, never `new` directly.

Cross-cutting (`src/index.ts` + `src/lib`):

- CORS: `origin: WEBSITE_URL`, `credentials: true`.
- Global error handler maps domain errors: `LimitReachedError` → 402 + `{ code, key, planId, limit, used }`, `NotFoundError` → 404, `ConflictError` → 409, ZodError → 400 issues array.
- Request logging via `packages/logger`.
- `export type App = typeof app` for Eden Treaty.

Auth:

- Better Auth mounted via `auth.handler` on `/api/auth/*`.
- Config gains `advanced.crossSubDomainCookies` (`Domain=.<domain>`) and `trustedOrigins: [WEBSITE_URL]`.
- Session guard implemented as Elysia macro/derive: `requireSession`, `requireAbility(action, subject)` — reused by protected routes.

Stripe:

- Webhook route reads the raw body, verifies signature, dispatches to the `stripe-process-event` Trigger.dev task (unchanged flow). Idempotency via `stripe_event` PK insert stays.
- Cancel/resume keep inline `syncSubscriptionToOrg` after the Stripe API call (cache-invalidation rule preserved).

Trigger.dev:

- `trigger.config.ts` moves to `apps/backend`. Tasks live in `src/trigger/`, import services via module factories. Trial-reminders cron unchanged.

## Frontend (web-app)

- `app/api/*` deleted.
- Eden Treaty client at `lib/api.ts`, typed via `import type { App } from '@repo/backend'` (type-only dependency). All React Query hooks in `_hooks/` swap `fetch('/api/...')` for Eden calls with `credentials: 'include'`. Hook naming + cache-invalidation conventions unchanged.
- `auth-client.ts` lives in web-app with `baseURL: NEXT_PUBLIC_API_URL`.
- `requireSession` / `requireAbility` / `getSession` become web-app server helpers: forward incoming request cookies to backend `GET /api/auth/get-session`, wrapped in React `cache()` so each request validates once; server-side redirects behave exactly as today. Ability object rebuilt from role via `contracts`.
- `proxy.ts` stays in Next for optimistic redirects + locale handling; the setup-required check calls a backend endpoint instead of importing `setup-service`.
- i18n dictionaries and CMS stay in web-app.

## Environment

Backend (`apps/backend/env.ts`, Zod-validated): `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BETTER_AUTH_ALLOWED_ORIGINS`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `TRIGGER_SECRET_KEY`, `ENCRYPTION_SECRET`, `INTERNAL_API_KEY`, `WEBSITE_URL`, `COOKIE_DOMAIN`.

Web-app (`apps/web-app/env.ts`): `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WEBSITE_URL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.

Dev: both apps on `localhost` (7879 web, 2610 api). Cookies are shared across localhost ports, CORS origin `http://localhost:7879`. Prod: cookie `Domain=.<domain>`.

## Testing

- **Backend unit**: vitest — services with mocked repositories.
- **Backend integration**: Docker postgres (existing scripts) — repositories and route handlers exercised via `app.handle(new Request(...))`. Existing route test bodies ported with the same assertions (validation error body shape = array of Zod issues, uniqueness, invalid input, etc.).
- **Web-app**: existing jsdom vitest suite stays.
- **Done bar**: `turbo test lint build` fully green. No skipped tests, no deleted tests.

## Error Handling Summary

| Error | HTTP | Body |
|---|---|---|
| Zod validation | 400 | `{ error: ZodIssue[] }` |
| Unauthenticated | 401 | `{ error: 'unauthorized' }` |
| Forbidden (CASL) | 403 | `{ error: 'forbidden' }` |
| LimitReachedError | 402 | `{ code, key, planId, limit, used }` |
| NotFoundError | 404 | `{ error: 'not_found' }` |
| ConflictError | 409 | `{ error: <message key> }` |
| Unknown | 500 | `{ error: 'internal_error' }` (logged) |

## Deployment Artifacts (Docker)

Backend deploys to Vercel via **Container Images** (pattern from sibling repo `~/workspace/codegus/vercel-docker-test`):

- **`Dockerfile.vercel` at repo root** — Vercel auto-detects this file and routes all traffic to the container. Based on `oven/bun:1-alpine`. Monorepo-aware: copies root `package.json` + `bun.lock` + workspace `package.json`s, `bun install --frozen-lockfile`, copies `apps/backend` + `packages/*` sources, runs `bun run apps/backend/src/index.ts`. Listens on `PORT` (default `80`, Vercel's container default). The backend Vercel project uses the repo root; the web-app is a separate Vercel project with `rootDirectory: apps/web-app` (Next.js preset).
- **`.dockerignore`** at repo root (node_modules, .next, coverage, .database, apps/web-app).
- **`docker-compose.yml`** (root, extended) — existing `pg_main` (postgres:17) stays; add `api` service: `build: { context: ., dockerfile: Dockerfile.vercel }`, dev command `bun --watch apps/backend/src/index.ts`, source volume mount + anonymous `node_modules` volume (image deps win over host), ports `2610:80`, depends_on `pg_main`.

Dev flow: `docker compose up --build` gives postgres + hot-reload backend; or bare `bun dev` per app via turbo.

## Deliverable: Reusable Migration Guide

Besides the migrated codebase, produce `docs/MIGRATION-GUIDE.md` — a detailed step-by-step playbook for migrating **other** Next.js monolith apps to this same structure. Written last, distilled from what actually happened during this migration (including gotchas hit along the way). Contents:

1. Prerequisites and inventory checklist (routes, auth, webhooks, background jobs, env vars).
2. Ordered phases with exact commands: scaffold turbo + bun workspaces → extract packages (`db`, `contracts`, `ui`, `email`, `logger`, `config`) → scaffold Elysia backend → move Better Auth (cookie/CORS config) → port routes module-by-module (thin route → service class → repository class template) → move Trigger.dev/webhooks → swap frontend hooks to Eden Treaty → rewrite RSC guards → delete `app/api`.
3. Copy-paste templates per layer (route, service, repository, factory, error mapping, module test).
4. Verification checklist per phase (what to run, what green looks like).
5. Troubleshooting section: cookie domain, CORS credentials, Eden type resolution, Elysia+Zod validation, localhost dev quirks.

## Out of Scope

- CI pipelines and actual Vercel project provisioning (Dockerfile.vercel + compose ARE in scope; wiring the Vercel projects/domains is a follow-up).
- New features or API redesigns: routes keep current paths/semantics under `api.<domain>`.
- Magic-link login (config flag exists; only emailAndPassword is wired today and that stays).
