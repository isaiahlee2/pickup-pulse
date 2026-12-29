#!/usr/bin/env bash
# Each test file gets its own throwaway database that mimics Supabase, with every migration applied.
set -e
PSQL="psql -h ${PGHOST:-/tmp} -p ${PGPORT:-5433} -U ${PGUSER:-postgres}"
DIR="$(cd "$(dirname "$0")" && pwd)"
for TEST in backend_tests.sql v21_tests.sql v22_tests.sql v5_tests.sql v6_tests.sql; do
  DB=pp_test_$$_${TEST%%.*}
  $PSQL -q -c "CREATE DATABASE $DB" >/dev/null
  $PSQL -q -d $DB -f "$DIR/supabase_stub.sql" 2>/dev/null
  $PSQL -q -d $DB -v ON_ERROR_STOP=1 -f "$DIR/../migrations/01_schema_v2.sql"
  $PSQL -q -d $DB -v ON_ERROR_STOP=1 -f "$DIR/../migrations/03_v2_1_features.sql"
  $PSQL -q -d $DB -v ON_ERROR_STOP=1 -f "$DIR/../migrations/04_dms.sql"
  if [ "$TEST" = v5_tests.sql ] || [ "$TEST" = v6_tests.sql ]; then
    $PSQL -q -d $DB -v ON_ERROR_STOP=1 -f "$DIR/../migrations/05_courts_two_areas.sql" >/dev/null
    # -1 = all in one go, the way Supabase's SQL editor runs it. Twice, because it must be safe to re-run.
    for _ in 1 2; do $PSQL -q -1 -d $DB -v ON_ERROR_STOP=1 -f "$DIR/../migrations/06_accounts_and_alerts.sql" 2>&1 | grep ERROR || true; done
  fi
  if [ "$TEST" = v6_tests.sql ]; then
    for _ in 1 2; do $PSQL -q -1 -d $DB -v ON_ERROR_STOP=1 -f "$DIR/../migrations/07_profile_photos.sql" 2>&1 | grep ERROR || true; done
  fi
  $PSQL -q -d $DB -f "$DIR/$TEST" 2>&1 | sed -e 's/^psql:[^ ]* NOTICE:  //' -e 's/^NOTICE:  //' | grep -E '^(PASS|FAIL|==)|ERROR' || true
  $PSQL -q -c "DROP DATABASE $DB" >/dev/null
done
