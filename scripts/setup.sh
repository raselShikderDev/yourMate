#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"

if ! command -v bun >/dev/null 2>&1; then
  printf 'Bun is required but was not found on PATH.\n' >&2
  exit 1
fi

if [ ! -f "$repo_root/Backend/.env" ]; then
  printf 'Missing Backend/.env. Copy Backend/.env.example and configure it first.\n' >&2
  exit 1
fi

cd "$repo_root"
bun install

cd Backend
bun run prisma:generate
bun run lint

printf 'Dependency installation, Prisma generation, and backend type-check completed.\n'
printf 'Migrations and tests have NOT been run by this script.\n'