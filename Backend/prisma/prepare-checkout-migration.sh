set -eu

cd "$(dirname "$0")"
mkdir -p migrations

if grep -l 'yourMate_checkout_invariants_v1' migrations/*/migration.sql 2>/dev/null; then
  printf '%s\n' 'Checkout migration already exists; no files changed.'
  exit 0
fi

# An existing history must contain the initial schema. On a fresh repository,
# generate or restore the initial Prisma migration before running this script.
initial_found=false
for file in migrations/*/migration.sql; do
  if [ -f "$file" ] && grep -q 'CREATE TABLE .*"inventory_levels"' "$file"; then
    initial_found=true
    break
  fi
done
if [ "$initial_found" != true ]; then
  printf '%s\n' 'No initial migration defining inventory_levels was found.' >&2
  exit 1
fi

name="$(date -u '+%Y%m%d%H%M%S')_checkout_invariants"
directory="migrations/$name"
# Prisma applies migrations in name order. Do not insert this migration before
# any existing migration, even if the machine clock is behind.
for file in migrations/*/migration.sql; do
  [ -f "$file" ] || continue
  existing="$(basename "$(dirname "$file")")"
  if [ "$(printf '%s\n%s\n' "$existing" "$name" | LC_ALL=C sort | tail -n 1)" != "$name" ]; then
    printf 'Migration %s must sort after %s; check the machine clock.\n' "$name" "$existing" >&2
    exit 1
  fi
done
mkdir "$directory"

cat > "$directory/migration.sql" <<'SQL'
-- yourMate_checkout_invariants_v1
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = '"inventory_levels"'::regclass
      AND conname = 'inventory_levels_nonnegative_and_bounded'
  ) THEN
    ALTER TABLE "inventory_levels"
      ADD CONSTRAINT "inventory_levels_nonnegative_and_bounded"
      CHECK ("on_hand" >= 0 AND "reserved" >= 0 AND "reserved" <= "on_hand");
  END IF;
END
$$;

CREATE SEQUENCE IF NOT EXISTS "yourMate_order_number_seq"
  AS bigint START WITH 100245 INCREMENT BY 1;

COMMIT;
SQL

printf 'Created %s/migration.sql\n' "$directory"