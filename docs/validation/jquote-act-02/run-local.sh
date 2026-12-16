#!/usr/bin/env bash
# Standalone rehearsal. Requires PostgreSQL 17 (including pgcrypto), PostgREST
# and the repository's existing npm install. Does not use remote DB credentials.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
temp=$(mktemp -d)
pg_bin=${PG_BIN:-$(pg_config --bindir)}
pg_share=${PG_SHARE:-}
postgrest=${POSTGREST_BIN:-postgrest}
export PGHOST=127.0.0.1 PGHOSTADDR=127.0.0.1 PGPORT=${ACT02_PG_PORT:-54328}
export PGUSER=jobin_fixture PGDATABASE=jobin_act02 PSQL="$pg_bin/psql"
export PGRST_SERVER_PORT=${ACT02_REST_PORT:-54329}
export PGRST_LOCAL_URL="http://127.0.0.1:$PGRST_SERVER_PORT"
export PGRST_JWT_SECRET="synthetic-jobin-act02-$(node -p 'require("crypto").randomBytes(32).toString("hex")')"
unset PGSERVICE PGSERVICEFILE PGPASSWORD PGOPTIONS
cleanup(){
 if [[ -n "${pid:-}" ]]; then kill "$pid" 2>/dev/null || true; fi
 if [[ -s "$temp/db/postmaster.pid" ]]; then "$pg_bin/pg_ctl" -D "$temp/db" -m immediate stop >/dev/null 2>&1 || true; fi
 rm -rf "$temp"
}
trap cleanup EXIT
if [[ -n "$pg_share" ]]; then extra=(-L "$pg_share"); else extra=(); fi
"$pg_bin/initdb" -D "$temp/db" "${extra[@]}" -U "$PGUSER" -A trust --no-locale -E UTF8 >"$temp/init.log"
"$pg_bin/pg_ctl" -D "$temp/db" -o "-h 127.0.0.1 -p $PGPORT -c unix_socket_directories=''" -l "$temp/pg.log" -w start
"$pg_bin/createdb" "$PGDATABASE"
"$PSQL" -q -v ON_ERROR_STOP=1 -f tests/database-bootstrap.sql
for file in supabase/migrations/*.sql; do "$PSQL" -q -v ON_ERROR_STOP=1 -f "$file"; done
sed -n '/^create table auth.sessions/p;/^create function auth.jwt/p;/^insert into auth.users/,/^create function pg_temp.f06(/{/^create function/d;p;}' tests/jquote-f06-local.test.sql > "$temp/setup.sql"
"$PSQL" -q -v ON_ERROR_STOP=1 -f "$temp/setup.sql"
# The CI database bootstrap uses an individual JWT setting; real PostgREST sets
# the JSON claims. Make the fixture resolve both, like hosted Auth does.
"$PSQL" -q -v ON_ERROR_STOP=1 <<'SQL'
create or replace function auth.uid() returns uuid language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
 nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
$$;
SQL
files=()
for part in drafts library service-cases versions rpc-candidate f06-local-capabilities rollout-control; do
 files+=(-f "supabase/security-review/jquote-$part.sql")
done
sha256sum -c docs/validation/jquote-act-02/SHA256-SQL-BASE.txt
"$PSQL" -q -v ON_ERROR_STOP=1 --single-transaction "${files[@]}" -f supabase/security-review/jquote-fix-01.sql
export PGRST_DB_URI="postgresql://$PGUSER@$PGHOST:$PGPORT/$PGDATABASE"
export PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_SERVER_HOST=127.0.0.1
"$postgrest" >"$temp/pgrst.log" 2>&1 &
pid=$!
for i in {1..50}; do curl -fsS "$PGRST_LOCAL_URL/" >/dev/null 2>&1 && break; sleep .2; done
if ! kill -0 "$pid" || ! curl -fsS "$PGRST_LOCAL_URL/" >/dev/null; then cat "$temp/pgrst.log"; exit 1; fi
node --experimental-strip-types docs/validation/jquote-act-02/postgrest.mjs
if [[ $# -gt 0 ]]; then "$@"; fi
