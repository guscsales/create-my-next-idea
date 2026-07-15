# Create My Next Idea

A production-grade SaaS boilerplate: **Next.js 16 + Elysia (Bun) + Better Auth + Stripe + Drizzle**, split into a frontend/backend TurboRepo monorepo.

The backend (`apps/backend`) is a Bun + Elysia service that owns the entire API surface, authentication, billing, and background jobs. The frontend (`apps/web-app`) is a frontend-only Next.js app that consumes the backend over HTTP through a fully typed [Eden Treaty](https://elysiajs.com/eden/overview.html) client — no database access, no server SDKs. Shared, app-agnostic primitives live in `@repo/*` packages.

> This repo was migrated from a Next.js monolith. If you are looking for the migration story, decisions, and gotchas, read [`docs/MIGRATION-GUIDE.md`](docs/MIGRATION-GUIDE.md).

---

## Architecture at a glance

```
create-my-next-idea/
├── apps/
│   ├── backend/      @repo/backend  — Bun + Elysia. ALL of: /api/*, Better Auth,
│   │                                  billing (Stripe), Trigger.dev tasks.
│   └── web-app/      @repo/web-app  — Next.js 16, frontend only. Consumes the
│                                      backend via a typed Eden Treaty client.
├── packages/
│   ├── db/           @repo/db        — Drizzle client + schemas + migrations
│   ├── contracts/    @repo/contracts — Zod schemas, plan config, CASL abilities (pure)
│   ├── ui/           @repo/ui        — React components / hooks / providers
│   ├── email/        @repo/email     — Resend + React Email templates
│   ├── logger/       @repo/logger    — structured logger
│   └── config/       @repo/config    — static app config (reads process.env)
├── Dockerfile.vercel  — backend container image (Vercel Container Images)
├── docker-compose.yml — local: postgres:17 (pg_main) + api service
└── turbo.json         — pipeline (dev / build / test:unit / test:integration / lint)
```

**How the split works.** The backend exports `type App = typeof app` from `apps/backend/src/index.ts`. The web-app imports it as a **type-only** dependency and builds the Eden Treaty client from it (`apps/web-app/lib/api.ts`), so the whole API is typed end-to-end with zero backend runtime pulled into the browser bundle. The session cookie is shared across the `web` and `api` origins.

---

## Prerequisites

- **[Bun](https://bun.sh)** — the package manager and backend runtime. Pinned via the root `package.json` (`packageManager: "bun@1.3.11"`).
- **[Docker](https://www.docker.com)** — for the local Postgres database and integration tests (`postgres:17`).

```bash
bun install
```

---

## Environment setup

No `.env` files are committed — everything under `.env*` is gitignored. Create the files below by hand. Bun auto-loads `apps/backend/.env`, and Next auto-loads `apps/web-app/.env.local`. The DB tooling (`bun db:*`) reads `DATABASE_URL` from a **repo-root `.env.local`**.

The full backend variable reference (with notes on each) is in [`docs/MIGRATION-GUIDE.md` §2](docs/MIGRATION-GUIDE.md#2-prerequisites--required-env). A minimal, copy-pasteable local setup:

**`apps/backend/.env`** — the backend validates these with Zod at boot and crashes if any required one is missing.

```bash
# --- Local dev topology (backend :2609, web-app :7879) ---
PORT=2609
DATABASE_URL=postgres://postgres:postgres@localhost:5432/create_my_next_idea
BETTER_AUTH_SECRET=dev-secret-change-me-at-least-32-characters
BETTER_AUTH_URL=http://localhost:2609
BETTER_AUTH_ALLOWED_ORIGINS=http://localhost:7879,http://localhost:2609
WEBSITE_URL=http://localhost:7879

# --- AES-256-GCM key: exactly 64 hex chars (32 bytes). Generate: openssl rand -hex 32 ---
ENCRYPTION_SECRET=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
INTERNAL_API_KEY=dev-internal-api-key

# --- Third-party (dummy placeholders boot fine; real keys needed to exercise flows) ---
STRIPE_SECRET_KEY=sk_test_placeholder
STRIPE_WEBHOOK_SECRET=whsec_test_placeholder
RESEND_API_KEY=re_test_placeholder
RESEND_FROM_EMAIL=dev@example.com
TRIGGER_SECRET_KEY=tr_test_placeholder

# --- Optional ---
# STRIPE_PRICE_STARTER=price_...
# STRIPE_PRICE_PRO=price_...
# COOKIE_DOMAIN=.example.com   # enables cross-subdomain cookies (prod only)
```

**`apps/web-app/.env.local`** — what the frontend actually needs:

```bash
NEXT_PUBLIC_API_URL=http://localhost:2609
NEXT_PUBLIC_WEBSITE_URL=http://localhost:7879
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_placeholder
```

> `apps/web-app/env.ts` still declares several server-only vars (a known deferred cleanup from the migration). The frontend only relies on the `NEXT_PUBLIC_*` set above.

**`.env.local`** (repo root) — read by the Drizzle tooling (`bun db:push`, `db:migrate`, `db:studio`, `db:generate`):

```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/create_my_next_idea
```

---

## Local development

Start the database, push the schema, then run both apps with one command:

```bash
docker compose up -d pg_main   # Postgres 17 on :5432 (db: create_my_next_idea)
bun db:push                    # sync the Drizzle schema into the DB
bun dev                        # turbo runs backend + web-app together
```

- **Backend** → `http://localhost:2609` (`PORT=2609`; `bun --watch src/index.ts`, hot reload).
- **Web-app** → `http://localhost:7879` (`next dev --port 7879`).

The backend must reach Postgres and have its schema pushed before auth/data flows work. Verify the backend is up with `curl http://localhost:2609/health` → `{"status":"ok"}`.

---

## Database

Postgres runs in Docker via `docker-compose.yml` (service `pg_main`, image `postgres:17`, port `5432`, database `create_my_next_idea`). Schema and migrations live in `@repo/db` (`packages/db/src/schemas/**`, migrations in `packages/db/src/migrations`). All DB scripts delegate to that package:

| Script | What it does |
|---|---|
| `bun db:push` | Push the schema straight to the DB (fast; local/auto only, not for real schema history) |
| `bun db:generate` | Generate a Drizzle migration from schema changes |
| `bun db:migrate` | Apply generated migrations |
| `bun db:studio` | Open Drizzle Studio |

---

## Running with Docker

**Full local stack** (Postgres + backend API together, with hot reload):

```bash
docker compose up --build
```

This brings up `pg_main` (`postgres:17`) and the `api` service (built from `Dockerfile.vercel`, run with `bun --watch`, source live-mounted). The API is published on `http://localhost:2610` (container port 80).

**Production / Vercel image.** `Dockerfile.vercel` is a Vercel Container Images target (auto-detected by filename). It runs on `oven/bun:1-alpine`, installs the whole workspace with a frozen lockfile, and starts the backend with `bun run apps/backend/src/index.ts` — no build step. The backend binds `0.0.0.0:${PORT}` with `PORT` defaulting to **80** (Vercel Container Images serve on 80). Build it directly with:

```bash
docker build -f Dockerfile.vercel -t cmni-api .
```

---

## Testing

Tests run through [Vitest](https://vitest.dev), orchestrated by Turbo across all workspaces.

```bash
bun test:unit          # unit tests (backend: node env; web-app + @repo/ui: DOM env)
bun test:integration   # integration tests — REQUIRES Docker (spins up postgres:17)
bun test               # both
```

Run a single file:

```bash
bun vitest run apps/backend/src/modules/users/__tests__/user-service.test.ts
```

Integration suites (`*.integration.test.ts`) each launch their own throwaway `postgres:17` container, push the schema, and tear it down on exit. See [`.agents/docs/TESTING.md`](.agents/docs/TESTING.md) for the full testing contract (error-case coverage, response-body assertions, no-regressions rule).

---

## Scripts reference

Run from the repo root (Turbo fans them out to the workspaces):

| Script | Description |
|---|---|
| `bun dev` | Run backend + web-app in dev (turbo, persistent) |
| `bun build` | Production build of all workspaces |
| `bun start` | Start all workspaces in production mode |
| `bun lint` | Biome check across `apps` + `packages` |
| `bun lint:fix` | Biome check with `--write` (auto-fix) |
| `bun test` | `test:unit` + `test:integration` |
| `bun test:unit` | Unit tests (with coverage) |
| `bun test:integration` | Integration tests (Docker required) |
| `bun db:push` | Push Drizzle schema to the DB |
| `bun db:generate` | Generate a migration |
| `bun db:migrate` | Apply migrations |
| `bun db:studio` | Open Drizzle Studio |
| `bun email` | Preview React Email templates (`packages/email`, port 7777) |

---

## Project structure

```
apps/
  backend/
    env.ts               Zod-validated backend env (parses at boot)
    trigger.config.ts    Trigger.dev config (dirs: ['./src/trigger'])
    src/
      index.ts           Elysia app: cors → errorHandler → modules → /health
      lib/               errors, error-handler, guards, encryption, trigger dispatch
      modules/           one folder per domain (routes → service → repository → factory)
      trigger/           Trigger.dev task definitions
  web-app/
    lib/api.ts           Eden Treaty client (typed against @repo/backend App)
    lib/auth-guards.ts   RSC session guards (fetch backend /api/session)
    lib/server-api.ts    server-side backend fetch helpers (cookie forwarding)
    proxy.ts             optimistic auth redirect + x-pathname header
    app/                 App Router (admin, auth, design-system)
packages/
  db · contracts · ui · email · logger · config
```

---

## Further docs

- [`docs/MIGRATION-GUIDE.md`](docs/MIGRATION-GUIDE.md) — full migration playbook, env reference, gotchas, Docker notes.
- [`.agents/docs/`](.agents/docs/) — curated reference for AI coding tools and human onboarding:
  - [`.agents/docs/ARCHITECTURE.md`](.agents/docs/ARCHITECTURE.md) — monorepo layout, backend 4-layer pattern, request flow, auth/session topology.
  - [`.agents/docs/PATTERNS.md`](.agents/docs/PATTERNS.md) — copy-follow patterns (new module, Eden hook, React Query naming, cache invalidation, forms, i18n).
  - [`.agents/docs/UI.md`](.agents/docs/UI.md) — UI conventions (`@repo/ui`, mobile-first, motion, alignment).
  - [`.agents/docs/TESTING.md`](.agents/docs/TESTING.md) — the testing contract.
