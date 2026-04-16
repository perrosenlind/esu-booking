#!/usr/bin/env bash
# Idempotent deploy: pulls latest code, rebuilds the app image,
# applies any Prisma schema changes, and restarts containers
# with zero downtime for the db.
#
# Usage:
#   bash scripts/deploy.sh
#
# Exit codes:
#   0 success, 1 missing env, 2 git pull failed, 3 build failed

set -euo pipefail

cd "$(dirname "$0")/.."

log() { printf "\033[1;36m[deploy]\033[0m %s\n" "$*"; }
err() { printf "\033[1;31m[deploy]\033[0m %s\n" "$*" >&2; }

if [[ ! -f .env.production ]]; then
  err "Missing .env.production. Run scripts/bootstrap-server.sh first."
  exit 1
fi

COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env.production"

log "Pulling latest code..."
git pull --ff-only || { err "git pull failed"; exit 2; }

log "Building new app image..."
$COMPOSE build app || { err "build failed"; exit 3; }

log "Restarting stack..."
$COMPOSE up -d

log "Waiting for app to be healthy..."
for i in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' esu-app-1 2>/dev/null || echo unknown)
  if [[ "$status" == "healthy" ]]; then
    log "App is healthy."
    break
  fi
  sleep 2
done

log "Applying schema changes..."
$COMPOSE exec -T app npx prisma db push --accept-data-loss

log "Deploy complete. Tail logs with: make prod-logs"
