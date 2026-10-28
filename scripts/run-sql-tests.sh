#!/usr/bin/env bash
# Runs the SQL contract tests against the local Supabase database (`supabase start` must be running).
# Each test file rolls back after itself and raises on the first failed check.
set -euo pipefail
cd "$(dirname "$0")/.."

DB=supabase_db_hisabai
failed=0
for f in supabase/tests/*.test.sql; do
  # account-deletion switches to supabase_auth_admin, which only a superuser may do.
  user=postgres
  [[ "$f" == *account-deletion* ]] && user=supabase_admin
  if out=$(docker exec -i "$DB" psql -U "$user" -d postgres -v ON_ERROR_STOP=1 -q -P pager=off < "$f" 2>&1); then
    echo "ok    $f ($(grep -c 'PASS' <<<"$out") checks)"
  else
    echo "FAIL  $f"; echo "$out" | tail -15; failed=1
  fi
done
exit $failed
