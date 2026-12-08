#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname "$0")/../.." && pwd)
project="yourmate-integration-$$"
compose() {
  docker compose -p "$project" -f "$root/compose.test.yml" "$@"
}
cleanup() {
  compose down --remove-orphans
}
trap cleanup EXIT

compose up -d --wait
cd "$root/Backend"
export TEST_DATABASE_URL='postgresql://test_runner:test_only_password@127.0.0.1:55432/yourMate_test'
export TEST_REDIS_URL='redis://127.0.0.1:56379/15'
export DATABASE_URL="$TEST_DATABASE_URL"
# Local Docker has no pooling; point directUrl at the same instance.
export DATABASE_URL_UNPOOLED="$TEST_DATABASE_URL"
bunx prisma migrate deploy
bunx vitest run tests/integration --no-file-parallelism
