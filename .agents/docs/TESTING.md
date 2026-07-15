# Testing

Always add automated tests when adding a feature, service, hook, route, or component. Choose the type by what you are testing.

## Framework & layout

- **[Vitest](https://vitest.dev)** everywhere, orchestrated by Turbo (`bun test:unit`, `bun test:integration`).
- Tests live in colocated `__tests__/` directories; files are named `*.test.ts(x)`. Integration files are `*.integration.test.ts`.
- Fixtures/test data go in `__tests__/fixtures/`.
- Mock modules with `vi.mock()`. Mock `@/env` (or provide env) in tests that import modules which validate env at import time.
- Use `@testing-library/react` + `@testing-library/user-event` for component/interaction tests.

**Environments (from the real vitest configs):**

| Suite | Config | Environment |
|---|---|---|
| Backend unit | `apps/backend/vitest.config.mts` | `node` (env placeholders supplied inline so importing the Elysia app doesn't crash) |
| Web-app unit (+ `@repo/ui`) | `apps/web-app/vitest.config.mts` | DOM (`happy-dom`), `setupFiles: ['./vitest.setup.ts']` |
| Integration | `apps/*/vitest.integration.config.ts` | real Postgres 17 via Docker |

## Unit vs integration

- **Unit** — UI components, hooks, pure logic, and services **with mocked dependencies**. Fast, no Docker.
- **Integration** (`*.integration.test.ts`) — database services and API/route flows against a **real** database. **Mandatory** for anything that touches Postgres. The harness (`scripts/run-integration-tests.sh` for web-app; `apps/backend/scripts/run-integration-tests.sh` for backend) spins up a throwaway `postgres:17` container (distinct ports so both suites can run without colliding), runs `bun db:push`, executes the suite, and tears the container down on exit. Requires Docker running.

## Test quality standards (critical)

A suite that only covers the happy path is incomplete.

- **Cover error and edge cases**, not just success.
- **API / route tests must assert the validation-error response BODY shape**, not just the status code. On a 400, `body.error` must be an **array of Zod issue objects** (each carrying `message` and `path`) — this matches the global error handler mapping `ZodError → 400 { error: error.issues }` (`apps/backend/src/lib/error-handler.ts`). Test each required field individually for rejection: missing field, wrong type, empty string.
- **Schema validation:** verify invalid input types are rejected (a string where a number is expected, a pathname where a URL was expected, etc.).
- **Integration tests for DB services are mandatory** and must cover: creation, update, deletion, uniqueness constraints, and invalid-input handling. Do not rely solely on unit tests with mocked deps for DB-touching services.
- **Data-transforming services:** when a service transforms data (e.g. full URL → pathname), assert the output **matches the expected format** — not merely that it "returns something".

## No regressions (non-negotiable)

Every task ends with the full unit suite green. Zero failing tests, zero newly-skipped tests.

- If a test breaks after your change, fix the test or the code — never leave it red.
- If a test is already red when you arrive, still fix it.
- Never `.skip` / `.only` a failing test to ship, and never delete a test just because it fails — update it to match current behavior, or restore the behavior it protected.
- Environment-setup failures (missing env, missing DOM polyfills) get fixed at the root (the vitest config `env` block or `vitest.setup.ts`), not per-test.
- "The build compiles" and "the production build passes" are not substitutes for a green test run.

## Running

```bash
bun test:unit          # all unit tests, with coverage (turbo, all workspaces)
bun test:integration   # all integration tests — REQUIRES Docker
bun test               # both
bun lint               # Biome check across apps + packages
```

Single file:

```bash
bun vitest run apps/backend/src/modules/users/__tests__/user-service.test.ts
```

After creating/modifying files, run the **full** unit suite and the linter — not just the tests for what you changed. If Biome reports formatting/import-order issues in new files, auto-fix with `bun lint:fix` (or `npx biome check --write <paths>`), then re-run `bun test:unit`.
