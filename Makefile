# ESU Asset Booking — common commands.
#
# Dev targets (local Docker with hot reload)
#   make dev             start dev stack (db + app with webpack hot reload)
#   make dev-stop        stop dev stack
#   make dev-restart     restart app (needed after Prisma schema changes)
#   make dev-logs        tail app logs
#   make dev-shell       shell into the app container
#   make dev-seed        re-seed the database
#   make dev-migrate     prisma db push + generate + restart app
#   make dev-reset       wipe db volume and start fresh (data loss!)
#
# Prod targets (deployment on a server)
#   make prod-up         build image + start prod stack (reads .env.production)
#   make prod-stop       stop prod stack
#   make prod-restart    restart app only
#   make prod-logs       tail all prod logs
#   make prod-update     pull latest git, rebuild, migrate, restart
#   make prod-seed       seed production DB (use once, then never again)

COMPOSE_DEV  := docker compose
COMPOSE_PROD := docker compose -f docker-compose.prod.yml --env-file .env.production

.PHONY: help
help:
	@awk '/^# {2,}/ { sub(/^# ?/, "", $$0); print } /^[a-z-]+:/ { print }' $(MAKEFILE_LIST) | head -40

# ─── DEV ─────────────────────────────────────────────────

.PHONY: dev
dev:
	$(COMPOSE_DEV) up -d
	@echo "App: http://localhost:3000"

.PHONY: dev-stop
dev-stop:
	$(COMPOSE_DEV) down

.PHONY: dev-restart
dev-restart:
	$(COMPOSE_DEV) restart app

.PHONY: dev-logs
dev-logs:
	$(COMPOSE_DEV) logs -f app

.PHONY: dev-shell
dev-shell:
	$(COMPOSE_DEV) exec app sh

.PHONY: dev-seed
dev-seed:
	$(COMPOSE_DEV) exec app npx prisma db seed

.PHONY: dev-migrate
dev-migrate:
	$(COMPOSE_DEV) exec app npx prisma db push --accept-data-loss
	$(COMPOSE_DEV) exec app npx prisma generate
	$(COMPOSE_DEV) restart app
	@echo "Prisma schema synced and app restarted."

.PHONY: dev-reset
dev-reset:
	@printf "This will DESTROY the local dev database. Type 'yes' to confirm: "
	@read ans; [ "$$ans" = "yes" ] || (echo "Aborted." && exit 1)
	$(COMPOSE_DEV) down -v
	$(COMPOSE_DEV) up -d
	@sleep 5
	$(COMPOSE_DEV) exec app npx prisma db push --accept-data-loss
	$(COMPOSE_DEV) exec app npx prisma db seed

# ─── PROD ────────────────────────────────────────────────

.PHONY: prod-preflight
prod-preflight:
	bash scripts/preflight.sh

.PHONY: prod-up
prod-up:
	@test -f .env.production || (echo "Missing .env.production — copy .env.production.example and fill it in." && exit 1)
	$(COMPOSE_PROD) up -d --build
	@echo "Stack started. Applying schema..."
	@sleep 5
	$(COMPOSE_PROD) exec app npx prisma db push --accept-data-loss
	@echo "Done. Check logs with: make prod-logs"

.PHONY: prod-stop
prod-stop:
	$(COMPOSE_PROD) down

.PHONY: prod-restart
prod-restart:
	$(COMPOSE_PROD) restart app

.PHONY: prod-logs
prod-logs:
	$(COMPOSE_PROD) logs -f

.PHONY: prod-update
prod-update:
	git pull --ff-only
	$(COMPOSE_PROD) build app
	$(COMPOSE_PROD) up -d
	$(COMPOSE_PROD) exec app npx prisma db push --accept-data-loss
	@echo "Update complete."

.PHONY: prod-seed
prod-seed:
	@printf "This runs the seed script on the PRODUCTION database. Existing bookings, assets and options will be WIPED. Type 'yes' to confirm: "
	@read ans; [ "$$ans" = "yes" ] || (echo "Aborted." && exit 1)
	$(COMPOSE_PROD) exec app npx prisma db seed
