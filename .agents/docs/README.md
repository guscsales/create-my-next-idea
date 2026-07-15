# `.agents/docs/` — Reference for AI assistants and humans

This folder is a curated, **current** description of the architecture, patterns, and conventions used in this repository. It exists so an AI coding tool (or a new human contributor) can get productive without reverse-engineering the whole codebase, and without following stale references from before the Next.js monolith → TurboRepo + Bun/Elysia migration.

> **Ground rule for anyone (human or AI) writing code here: always describe and match the CURRENT code. Verify a claim against the actual files before asserting it.** The pre-migration monolith paths (`app/api`, `packages/factory`, `packages/plugins`) are **deleted** — never reintroduce them.

## Index

| File | What it covers |
|---|---|
| [`RULES.md`](RULES.md) | The binding project rules (symlinked to root `CLAUDE.md` + `AGENTS.md`). Start here. |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Monorepo layout, backend 4-layer pattern, module list, global error mapping, web-app consumption via Eden, auth/session/cookie topology, `@repo/*` responsibilities, request-flow diagrams. |
| [`PATTERNS.md`](PATTERNS.md) | Copy-follow patterns: the 4-layer module, adding a backend module, Eden calls from hooks, React Query hook naming, cache invalidation, the form pattern, validators + i18n keys, date-fns, private `_fn` prefix. |
| [`UI.md`](UI.md) | UI conventions: `@repo/ui` core-components vs app-components, `buttonVariants()` over `asChild`, mobile-first, Framer Motion rules, staggered lists, alignment/visual polish, date formatting. |
| [`TESTING.md`](TESTING.md) | The testing contract: unit vs integration, mandatory error/edge cases, response-body assertions, integration tests for DB services, no-regressions rule, how to run. |

## Where the source of truth lives

- **Migration story, env reference, gotchas:** [`../../docs/MIGRATION-GUIDE.md`](../../docs/MIGRATION-GUIDE.md).
- **Runtime entrypoint / module wiring:** `apps/backend/src/index.ts`.
- **API contract types:** exported as `App` from the backend, consumed in `apps/web-app/lib/api.ts`.
- **Shared Zod schemas / plans / CASL abilities:** `@repo/contracts` (`packages/contracts`).
