#!/usr/bin/env bash
# CI-like: spin up Postgres in Docker, migrate from scratch, run integration tests.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

CONTAINER_NAME="${CONTAINER_NAME:-daily-league-migrate-pg}"
PG_PORT="${PG_PORT:-55432}"
PG_USER="${PG_USER:-daily_league}"
PG_PASSWORD="${PG_PASSWORD:-local-dev-only}"
PG_DB="${PG_DB:-daily_league_migrate}"
IMAGE="${IMAGE:-postgres:16-alpine}"

cleanup() {
  docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

cleanup
docker run -d \
  --name "$CONTAINER_NAME" \
  -e POSTGRES_USER="$PG_USER" \
  -e POSTGRES_PASSWORD="$PG_PASSWORD" \
  -e POSTGRES_DB="$PG_DB" \
  -p "$PG_PORT:5432" \
  "$IMAGE" >/dev/null

echo "Waiting for Postgres on :$PG_PORT ..."
ready=0
for _ in $(seq 1 60); do
  if ! docker inspect -f '{{.State.Running}}' "$CONTAINER_NAME" 2>/dev/null | grep -q true; then
    echo "Postgres container is not running" >&2
    docker logs "$CONTAINER_NAME" >&2 || true
    exit 1
  fi
  if docker exec "$CONTAINER_NAME" pg_isready -U "$PG_USER" -d "$PG_DB" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [[ "$ready" -ne 1 ]]; then
  echo "Postgres did not become ready in time" >&2
  docker logs "$CONTAINER_NAME" >&2 || true
  exit 1
fi

export DATABASE_URL="postgresql://${PG_USER}:${PG_PASSWORD}@127.0.0.1:${PG_PORT}/${PG_DB}"
export TEST_DATABASE_URL="$DATABASE_URL"

echo "Running db:migrate..."
npm run db:migrate

echo "Running migration integration tests..."
npx vitest run src/lib/db/migration-journal.test.ts src/lib/migrations.integration.test.ts

echo "Running league-play integration tests against migrated DB..."
npx vitest run src/lib/league-play.integration.test.ts

echo "Running rescore integration tests against migrated DB..."
npx vitest run src/lib/games/rescore.integration.test.ts

echo "Running ingest integration tests against migrated DB..."
npx vitest run src/lib/ingest/ingest.integration.test.ts

echo "Running api token / extension ingest integration tests..."
npx vitest run src/lib/api-tokens/tokens.integration.test.ts

echo "All migration integration checks passed."
