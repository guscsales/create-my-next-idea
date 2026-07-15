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

No `.env` files are committed — everything under `.env*` is gitignored, so create them by hand. Every variable is **documented, with a comment, in the `env.ts` that validates it** — that is the single source of truth, and this README intentionally lists none:

- **`apps/backend/env.ts`** — all backend variables (auth / payment / email / jobs providers, database, encryption, internal key, cookies, port). Validated at boot; the process crashes if a required one is missing. Bun auto-loads `apps/backend/.env`.
- **`apps/web-app/env.ts`** — the frontend's public (`NEXT_PUBLIC_*`) values only; it holds no server secrets. Next auto-loads `apps/web-app/.env.local`.
- **repo-root `.env.local`** — read by the Drizzle tooling (`bun db:*`) for `DATABASE_URL`.

Open each `env.ts`, copy the keys it declares into the matching `.env` file, and fill in your values. Local dev topology: backend on `:2609`, web-app on `:7879`.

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
