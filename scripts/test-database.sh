#!/usr/bin/env bash
set -euo pipefail
# Isolated disposable container only. Never reads production connection variables.
name=${PG_TEST_CONTAINER:-pulseguard-migration-test}
if [[ "$name" != pulseguard-*-test* && "$name" != pulseguard-test-db ]];then echo 'Only explicit pulseguard test containers accepted';exit 1;fi
if [[ -n "${PG_TEST_CONTAINER:-}" ]];then
  database=pg_test_$(date +%s)_$$
  docker exec "$name" psql -U postgres -v ON_ERROR_STOP=1 -c "create database $database"
  # A fresh database prevents touching existing schemas or data.
  for role in anon authenticated service_role;do
    docker exec "$name" psql -U postgres -Atc "select 1 from pg_roles where rolname='$role'" | grep -q 1 || docker exec "$name" psql -U postgres -c "create role $role $( [[ $role == service_role ]] && echo bypassrls )"
  done
  docker exec -i "$name" psql -U postgres -d "$database" -v ON_ERROR_STOP=1 <<'SQL'
create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema public,auth to authenticated,anon,service_role;
SQL
  for migration in supabase/migrations/*.sql;do docker exec -i "$name" psql -U postgres -d "$database" -v ON_ERROR_STOP=1 < "$migration";done
  docker exec -i "$name" psql -U postgres -d "$database" -v ON_ERROR_STOP=1 < tests/database_test.sql
  exit
fi
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$name" -e POSTGRES_PASSWORD=isolated-test-only postgres:15.8 >/dev/null
for i in {1..30};do if docker exec "$name" pg_isready -U postgres >/dev/null 2>&1;then break;fi;sleep 1;done
docker exec -i "$name" psql -U postgres -v ON_ERROR_STOP=1 <<'SQL'
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema public,auth to authenticated,anon,service_role;
SQL
for migration in supabase/migrations/*.sql;do docker exec -i "$name" psql -U postgres -v ON_ERROR_STOP=1 < "$migration";done
docker exec -i "$name" psql -U postgres -v ON_ERROR_STOP=1 < tests/database_test.sql
