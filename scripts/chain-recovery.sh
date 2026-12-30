#!/usr/bin/env bash
# CI only. Never accept an arbitrary database or a supplied archive.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${PG_CONTAINER:-} =~ ^[a-f0-9]{12,64}$ ]]
[[ $DATABASE_URL == postgresql://postgres:container-fixture@127.0.0.1:15432/mehrchain ]]
pg() { docker exec -i "$PG_CONTAINER" "$@"; }
query() { pg psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d "$1" -c "$2"; }
summary() {
  query "$1" 'SELECT
    (SELECT count(*) FROM users),
    (SELECT count(*) FROM commitments),
    (SELECT count(*) FROM commitment_logs),
    (SELECT count(*) FROM chain_hearts),
    (SELECT count(*) FROM chain_hearts h
      JOIN commitment_logs l ON h."completionId" = l.id
      JOIN commitments c ON c.id = l."commitmentId" AND c.id = h."recipientCommitmentId"
      JOIN users u ON u.id = c."userId"
      WHERE c."currentDay" = 1 AND c."currentStreak" = 1 AND u.username = $$walker_test$$),
    (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL)'
}
expected=$(summary mehrchain)
[[ $expected =~ ^3\|2\|1\|1\|1\|[1-9][0-9]*$ ]]
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
snapshot=$SECONDS
pg pg_dump -U postgres -Fc mehrchain > "$archive"
for pass in 1 2; do
  target="chain_restore_$pass"
  start=$SECONDS
  pg createdb -U postgres "$target"
  pg pg_restore -U postgres --exit-on-error -d "$target" < "$archive"
  [[ $(summary "$target") == "$expected" ]]
  docker run -d --name recovery-api --network host -e PORT=3003 \
    -e DATABASE_URL="${DATABASE_URL%/*}/$target" -e JWT_SECRET="$(openssl rand -hex 32)" \
    mehrchain-backend:smoke
  api=http://127.0.0.1:3003/api
  curl -fsS --retry 20 --retry-connrefused --retry-delay 1 --max-time 5 "$api/version" |
    jq -e --arg sha "$GITHUB_SHA" '.revision == $sha'
  token=$(curl -fsS --max-time 10 -H 'Content-Type: application/json' \
    -d '{"email":"fixture@example.invalid","password":"fixture-password"}' \
    "$api/auth/login" | jq -er '.accessToken')
  curl -fsS --max-time 10 -H "Authorization: Bearer $token" "$api/auth/me" |
    jq -e '.email == "fixture@example.invalid"'
  elapsed=$((SECONDS-start))
  docker rm -f recovery-api
  pg dropdb -U postgres "$target"
  echo "Recovery $pass: age=$((start-snapshot))s elapsed=${elapsed}s counts=$expected cleaned"
done
