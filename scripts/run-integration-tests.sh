#!/bin/bash
set -e

# Resolve the repo root from this script's own location so the harness works
# regardless of the caller's cwd. Turbo invokes it via @repo/web-app's
# `test:integration` script with cwd=apps/web-app, but the helpers below
# (test-db-wait.sh, `bun db:push`, the integration vitest config) are all
# anchored at the repo root, so we cd there first.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

PKG_NAME=$(node -p "require('./package.json').name")
CONTAINER_NAME="${PKG_NAME}-test-db"
DATABASE_URL="postgresql://testuser:testpass@localhost:5555/testdb"

cleanup() {
  echo "Cleaning up test database container..."
  docker stop "$CONTAINER_NAME" 2>/dev/null
  docker rm "$CONTAINER_NAME" 2>/dev/null
  echo "Done."
}

# Always clean up on exit, whether tests pass or fail
trap cleanup EXIT

# Remove any leftover container from a previous run
docker stop "$CONTAINER_NAME" 2>/dev/null || true
docker rm "$CONTAINER_NAME" 2>/dev/null || true

# Start PostgreSQL container
docker run --name "$CONTAINER_NAME" \
  -e POSTGRES_USER=testuser \
  -e POSTGRES_PASSWORD=testpass \
  -e POSTGRES_DB=testdb \
  -p 5555:5432 \
  -d postgres:17

# Wait for PostgreSQL to be ready
bash "$SCRIPT_DIR/test-db-wait.sh"

# Push schema to test database
DATABASE_URL="$DATABASE_URL" bun db:push

# Run integration tests
DATABASE_URL="$DATABASE_URL" \
  BETTER_AUTH_SECRET=test-secret-that-is-at-least-32-chars-long \
  BETTER_AUTH_URL=http://localhost:3000 \
  BETTER_AUTH_ALLOWED_ORIGINS=http://localhost:3000 \
  NEXT_PUBLIC_WEBSITE_URL=http://localhost:3000 \
  ENCRYPTION_SECRET=test-encryption-secret-min-32-chars-long \
  vitest run --config apps/web-app/vitest.integration.config.ts
