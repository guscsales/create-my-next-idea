# Project Rules

> Single source of truth for agent + contributor rules in this repo.
> Root `CLAUDE.md` and `AGENTS.md` are symlinks to this file (`.agents/docs/RULES.md`).

**Create My Next Idea** — a SaaS boilerplate migrated from a Next.js monolith to a TurboRepo monorepo: `apps/backend` (Bun + Elysia, owns all API / auth / billing / background jobs) + `apps/web-app` (frontend-only Next.js, consumes the backend through a typed Eden Treaty client) + `@repo/*` packages. To run it, see the root [`README.md`](../../README.md).

## Read these first

Detailed, current reference lives beside this file in `.agents/docs/`:

| Doc | Covers |
|---|---|
| [`README.md`](README.md) | Doc index + ground rule |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Monorepo layout, backend 4-layer pattern, error mapping, Eden consumption, auth/session/cookie topology |
| [`PATTERNS.md`](PATTERNS.md) | New-module recipe, Eden hooks, React Query naming, cache invalidation, forms, validators + i18n keys |
| [`UI.md`](UI.md) | `@repo/ui`, mobile-first, Framer Motion, staggered lists, alignment |
| [`TESTING.md`](TESTING.md) | Testing contract: unit vs integration, error-case coverage, no-regressions |
| [`../../docs/MIGRATION-GUIDE.md`](../../docs/MIGRATION-GUIDE.md) | Migration playbook, full env reference, gotchas |

**Ground rule:** always match the CURRENT code, and verify a claim against the actual files before asserting it. The pre-migration monolith paths (`app/api`, `packages/factory`, `packages/plugins`) are deleted — never reintroduce them.

## Commands

```bash
bun dev              # backend (:2609) + web-app (:7879) via turbo
bun build            # production build
bun test:unit        # unit tests
bun test:integration # integration tests (Docker postgres:17)
bun lint             # Biome
bun db:push          # sync Drizzle schema (local/auto only)
bun db:generate      # generate migration (real schema changes)
```

## Non-negotiables

**Backend boundary.** The web-app has NO database access and NO server SDKs. Every backend concern (DB, auth, Stripe, Trigger.dev, secrets) lives in `apps/backend`. The web-app reaches the backend ONLY through the Eden Treaty client (`apps/web-app/lib/api.ts`) — never import `@repo/db`, Stripe, or Better Auth server code into the web-app. Backend services stay library-agnostic (no HTTP/auth/framework); routes are thin. Details: [`ARCHITECTURE.md`](ARCHITECTURE.md).

**Code style.** Biome — single quotes, 2-space indent, no trailing commas, semicolons always. React Server Components by default; add `'use client'` only when needed. Format dates with `date-fns` (never `toLocaleDateString()`). Prefix private helpers with `_`. UI + pattern specifics: [`UI.md`](UI.md), [`PATTERNS.md`](PATTERNS.md).

**Cache invalidation.** Any mutation that changes displayed data MUST invalidate its cache. React Query: `queryClient.invalidateQueries` in `onSuccess`, co-located in the `use-<entity>` hook. RSC data: `router.refresh()`. "Works after I reload" is a bug. See [`PATTERNS.md`](PATTERNS.md).

**i18n.** Every user-facing string lives in a dictionary — never hardcoded in components, hooks, validators, metadata, or toasts. Keys flat, lowercase, underscore-separated. Validators store dictionary keys in `.message`. See [`PATTERNS.md`](PATTERNS.md).

**API errors.** Validation errors return the full Zod issues array: `{ error: parsed.error.issues }`. Never `.issues[0].message`, never `.flatten()`.

**Testing / no regressions.** Always add tests for new features, services, hooks, or components — cover error and edge cases, not only the happy path. Every task ends with `bun test:unit` green: zero failing, zero skipped. See [`TESTING.md`](TESTING.md).

## Workflow skills

Use the installed **superpowers** skills for structured work:

- `superpowers:brainstorming` — before any creative work
- `superpowers:test-driven-development` — features + bug fixes
- `superpowers:systematic-debugging` — bugs, before proposing fixes
- `superpowers:requesting-code-review` — before merging major work
- `superpowers:verification-before-completion` — before claiming done

Use the **triggerdotdev** skills for Trigger.dev work.

## Commits

Conventional prefixes: `feat` / `fix` / `refactor` / `docs` / `test` / `chore`. Branch off `main` unless told otherwise; commit or push only when asked.
