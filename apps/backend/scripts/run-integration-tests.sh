#!/bin/bash
set -e

# Resolve the repo root from this script's own location so the harness works
# regardless of the caller's cwd. Turbo invokes it via @repo/backend's
# `test:integration` script with cwd=apps/backend, but `bun db:push` is anchored
# at the repo root, so we cd there first.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
cd "$REPO_ROOT"

CONTAINER_NAME="repo-backend-test-db"
DB_PORT=5556
DATABASE_URL="postgresql://testuser:testpass@localhost:${DB_PORT}/testdb"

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

# Start PostgreSQL container (distinct port from the web-app harness so both
# suites can run without colliding)
docker run --name "$CONTAINER_NAME" \
  -e POSTGRES_USER=testuser \
  -e POSTGRES_PASSWORD=testpass \
  -e POSTGRES_DB=testdb \
  -p "${DB_PORT}:5432" \
  -d postgres:17

# Wait for PostgreSQL to be ready (inlined so the harness stays self-contained
# and bound to this suite's port). Run pg_isready INSIDE the container via
# `docker exec` so the host does not need the postgres client tools installed.
MAX_RETRIES=30
for i in $(seq 1 $MAX_RETRIES); do
  if docker exec "$CONTAINER_NAME" pg_isready -U testuser >/dev/null 2>&1; then
    echo "PostgreSQL is ready"
    break
  fi
  echo "Waiting for PostgreSQL... ($i/$MAX_RETRIES)"
  sleep 1
  if [ "$i" -eq "$MAX_RETRIES" ]; then
    echo "PostgreSQL did not become ready in time"
    exit 1
  fi
done

# Push schema to test database
DATABASE_URL="$DATABASE_URL" bun db:push

# Run integration tests
DATABASE_URL="$DATABASE_URL" \
  BETTER_AUTH_SECRET=test-secret-that-is-at-least-32-chars-long \
  BETTER_AUTH_URL=http://localhost:2610 \
  BETTER_AUTH_ALLOWED_ORIGINS=http://localhost:2609 \
  STRIPE_SECRET_KEY=sk_test_placeholder \
  STRIPE_WEBHOOK_SECRET=whsec_test_placeholder \
  STRIPE_PRICE_STARTER=price_solo \
  STRIPE_PRICE_PRO=price_scale \
  RESEND_API_KEY=re_test_placeholder \
  RESEND_FROM_EMAIL=test@example.com \
  TRIGGER_SECRET_KEY=tr_test_placeholder \
  ENCRYPTION_SECRET=test-encryption-secret-min-32-chars-long \
  INTERNAL_API_KEY=internal-test-key \
  WEBSITE_URL=http://localhost:2609 \
  vitest run --passWithNoTests --config apps/backend/vitest.integration.config.ts
