#!/bin/sh
# Use an isolated Unix socket, never an externally configured service.
set -eu
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGPASSWORD PGSERVICE PGOPTIONS
root=$(mktemp -d /tmp/mystic-stage2.XXXXXXXX)
export PGPASSFILE="$root/unused"
export PGHOST="$root" PGUSER=postgres PGPORT=5432
initdb -U postgres --no-locale -E UTF8 -A trust -D "$root/data" >/dev/null
trap 'pg_ctl -D "$root/data" -m fast stop >/dev/null; python -c "import shutil,sys; shutil.rmtree(sys.argv[1])" "$root"' EXIT
pg_ctl -D "$root/data" -l "$root/log" -o "-h '' -k $root -p 5432" start
psql -X -v ON_ERROR_STOP=1 -q -d postgres -f staging/disposable.sql
if [ "${STAGE4_SHOP_ONLY:-}" = 1 ]; then python -m staging.cookie_check; exit 0; fi
python -m unittest -v staging.test_service staging.pg_checks
python -m staging.browser_check
if [ "${STAGE2_COOKIE_CHECK:-}" = 1 ]; then python -m staging.cookie_check; fi
echo "Checking PostgreSQL restore"
pg_dump -Fc -f "$root/backup" mystic_stage2
createdb restored
pg_restore --exit-on-error -d restored "$root/backup"
for db in mystic_stage2 restored; do
    pg_dump --data-only -d "$db" | sed '/^\\/d' > "$root/$db.rows"
done
cmp "$root/mystic_stage2.rows" "$root/restored.rows"
echo "Restored data matches"
