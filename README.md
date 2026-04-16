# ESU Asset Booking System

Internal booking and CMDB for Esport United gear (Lian Li Dan4 gaming rigs,
PS5s, Xbox consoles, monitors, network gear, cameras, etc.). Users book
assets for events; admins approve, ship, receive, and track them.

Built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**,
**Prisma v7**, **PostgreSQL**, and **Auth.js v5**. Runs entirely in Docker.

---

## Features at a glance

- **CMDB** (`/admin/assets`) — full inventory with serials, location, hardware specs, edit/history views
- **Booking wizard** (`/dashboard/book-event`) — users pick N of each category for an event; system auto-assigns assets
- **Per-category quotas** — admin sets how many of each category a user can book (-1 = unlimited, 0 = disabled)
- **Configurable options** (`/admin/options`) — admins define per-category booking fields (e.g. "Include monitor", "Number of controllers")
- **Approval workflow** — admin approves pending bookings; wizard-eligibility controls disable specific units or categories
- **Packing / Unpacking** (`/admin/packing`, `/admin/unpacking`) — ergonomic pick list grouped by location + category with per-unit tick-off, discrepancy flagging, progress bars
- **Shipment & receipt sign-off** — both admin (shipped) and user (received) attest to the actual unit, mismatches flagged
- **Calendar** (`/admin/calendar`) — monthly view grouped by event
- **History** — per-asset (who had it last) and per-user (all bookings over time) timelines

---

## Local development

Prerequisites: **Docker Desktop** (or Docker Engine + Compose plugin).

```bash
# first time
make dev
# that's it. App runs at http://localhost:3000

# any time you change prisma/schema.prisma
make dev-migrate

# re-seed with example data
make dev-seed

# tail logs
make dev-logs

# shell into the container
make dev-shell

# stop
make dev-stop
```

The dev stack uses **webpack** (not Turbopack) because Turbopack in Next 16
has intermittent cache-corruption bugs that manifest as 500 errors.
Source is bind-mounted for hot reload; `node_modules` and `.next` live in
named Docker volumes, so host Spotlight/Dropbox/iCloud can't corrupt them.

### Seed accounts

```
admin@esportunited.com        / Password1234   (ADMIN)
superadmin@esportunited.com   / Password1234   (ADMIN)
alice@esportunited.com        / Password1234   (USER)
bob@esportunited.com          / Password1234   (USER)
charlie@esportunited.com      / Password1234   (USER)
```

### Re-generating assets from the xlsx

If the source spreadsheet changes:

```bash
python3 scripts/generate-assets.py '/path/to/ESU Computer Information.xlsx' > prisma/asset-data.ts
make dev-seed
```

---

## Production deployment

### Architecture

```
Internet ──[443/80]── Caddy ──(internal)── app (Next.js) ──(internal)── db (Postgres)
                        │
                  Let's Encrypt
```

Caddy terminates TLS and auto-provisions/renews Let's Encrypt certificates.
The app and db containers are not exposed to the host at all — only Caddy is.

### Requirements on the target server

- Debian 12+ or Ubuntu 22.04+ (the bootstrap script installs Docker automatically)
- A **public domain name** pointing its A record to the server's IP (required for Let's Encrypt)
- Ports **80** and **443** reachable from the internet (the ACME HTTP-01 challenge uses :80)

### First-time setup on a new server

```bash
# 1. clone on the server
git clone <your-repo-url> /opt/esu
cd /opt/esu

# 2. bootstrap — installs Docker, creates .env.production with a strong secret, opens firewall
sudo bash scripts/bootstrap-server.sh

# 3. open the created .env.production and fill in:
#      POSTGRES_PASSWORD   (make it strong)
#      NEXTAUTH_URL        https://booking.your-domain.com
#      APP_DOMAIN          booking.your-domain.com
#      LETSENCRYPT_EMAIL   you@your-domain.com

# 4. re-run bootstrap to actually build + start
sudo bash scripts/bootstrap-server.sh

# 5. (once) seed the initial users, quota config, and asset list
make prod-seed
```

Visit `https://booking.your-domain.com` — Caddy will provision the certificate on first request.

### Routine updates

```bash
# on the server, pull latest code and redeploy
cd /opt/esu
bash scripts/deploy.sh
# or equivalently
make prod-update
```

`deploy.sh` is idempotent: pulls code, rebuilds, applies any new Prisma
schema changes via `prisma db push`, restarts containers, and waits for
the app healthcheck.

### Operational commands

```bash
make prod-logs         # tail all prod logs
make prod-restart      # restart the app container only
make prod-stop         # stop the whole stack
```

### Backup

The entire database lives in the `pgdata` Docker volume. A simple dump:

```bash
docker compose -f docker-compose.prod.yml exec db \
  pg_dump -U postgres esu_booking | gzip > esu_backup_$(date +%F).sql.gz
```

Restore:

```bash
gunzip -c esu_backup_YYYY-MM-DD.sql.gz | \
  docker compose -f docker-compose.prod.yml exec -T db psql -U postgres esu_booking
```

### Environment reference

| Variable | Example | Notes |
| --- | --- | --- |
| `POSTGRES_USER` | `postgres` | Default is fine |
| `POSTGRES_PASSWORD` | `xyz...` | Required, no default |
| `POSTGRES_DB` | `esu_booking` | Default is fine |
| `NEXTAUTH_SECRET` | `openssl rand -base64 32` | Required, rotate = invalidates sessions |
| `NEXTAUTH_URL` | `https://booking.example.com` | Must match what users type |
| `APP_DOMAIN` | `booking.example.com` | Used by Caddy for TLS |
| `LETSENCRYPT_EMAIL` | `admin@example.com` | LE cert registration email |

---

## Project structure

```
prisma/
  schema.prisma        Prisma schema (canonical data model)
  seed.ts              Dev + prod seed script
  asset-data.ts        Generated from xlsx by scripts/generate-assets.py

src/
  app/
    (auth)/login            Login form (server-rendered, native POST)
    (dashboard)/            User portal — browse, book, confirm receipt
    (admin)/                Admin portal — CMDB, bookings, packing, options, users
    api/auth/[...nextauth]  Auth.js handler
    api/register            Admin-only new-user endpoint
  lib/
    auth.ts                 Auth.js v5 config (credentials + JWT)
    prisma.ts               Prisma client singleton
    actions/                "use server" action modules
    types.ts                Shared types
  middleware.ts             Route gating (dashboard + admin)

docker-compose.yml        dev stack (webpack hot reload, exposes 3000/5432)
docker-compose.prod.yml   prod stack (Caddy + app + db, exposes 80/443)
Dockerfile.dev            dev image
Dockerfile                prod image (multi-stage, standalone Next output)
Caddyfile                 reverse proxy + Let's Encrypt config
Makefile                  common commands — `make help`
scripts/
  bootstrap-server.sh     one-shot setup for fresh server
  deploy.sh               idempotent update + restart
  generate-assets.py      xlsx → prisma/asset-data.ts generator
```

---

## Troubleshooting

**500s right after a schema change in dev:** run `make dev-migrate` — it
applies the schema, regenerates the Prisma client, and restarts the app
so the new client loads into memory.

**Caddy can't get a certificate:** run `make prod-preflight` — it
validates DNS, checks the server's public IP matches the A record,
verifies ports 80/443 aren't held by another process, and sanity-checks
your `.env.production` values. The bootstrap script runs this
automatically before starting the stack, so any issue surfaces up
front. If it passes but a cert still isn't issued, watch
`make prod-logs` for Caddy's ACME messages — the remaining common
cause is a cloud-provider firewall blocking 80/443.

**Login returns to the login page silently:** your browser probably has a
stale `authjs.session-token` cookie from before a `NEXTAUTH_SECRET`
rotation. Clear cookies for the domain and retry, or use incognito.

**Forgot admin password:** shell into the app container and use bcrypt
to set a new hash, or re-run `make prod-seed` (wipes booking data!).

---

## Future improvements

The security baseline is solid (see `SECURITY.md` / audit notes) but the
following would raise the floor further. Nothing here blocks production,
but track them as operational debt.

### Infrastructure

- **Automated off-host backups** — today `pg_dump` is manual. Add either
  the `prodrigestivill/postgres-backup-local` service to
  `docker-compose.prod.yml` (rotating local dumps) or a host-side cron
  that `pg_dump`s the db and uploads to S3 / Backblaze / a second VPS.
- **Monitoring & alerting** — no uptime or error-rate monitoring. Hook a
  lightweight probe (UptimeRobot, Healthchecks.io) to the app's
  `/login` endpoint and pipe Caddy/app logs to a log aggregator (Grafana
  Loki, Axiom, or even just `journalctl` → a remote rsyslog).
- **Rotation of `NEXTAUTH_SECRET`** — no process. Decide a cadence
  (e.g. yearly) and document the steps: update `.env.production`, roll
  the container, accept that all existing sessions are invalidated.
- **Disk / volume space checks** — the `pgdata` volume can fill unnoticed.
  Add a cron that alerts when `df` on the Docker data dir crosses a
  threshold.

### Security hardening (low priority)

- **CSP nonces** — the current CSP allows `'unsafe-inline'` for scripts
  because Next.js needs it for its RSC runtime chunks. Switching to
  per-request nonces closes the door on reflected-XSS entirely. Next
  documents the pattern:
  [Content Security Policy](https://nextjs.org/docs/app/building-your-application/configuring/content-security-policy).
- **Rate-limit store → Redis** — the in-process sliding-window limiter
  in `src/lib/rate-limit.ts` works for a single container. If the app
  ever runs behind a load balancer with >1 replica, attackers can
  round-robin past the limiter. Swap it for a Redis-backed
  implementation and deploy Redis as a sidecar.
- **Account lockout observability** — today lockouts are written to the
  audit log but nobody's paged. Consider a webhook (Slack / Discord /
  email) when > N lockouts occur in a rolling window — strong signal of
  a credential-stuffing attempt.
- **Dependency updates** — `npm audit` currently flags 3 moderate issues
  in Prisma's dev-only `@hono/node-server` dependency. These are not in
  the production image, but run `npm audit` quarterly and bump
  `prisma`, `next`, and `next-auth` to latest minor versions.
- **MFA** — credentials-only auth is the weakest link. Auth.js v5
  supports WebAuthn / TOTP via additional providers; adding a second
  factor for admin accounts would be the single biggest defensive
  upgrade.

### UX / reliability

- **Email notifications** — booking approvals, rejections, and lockouts
  are silent. Wire up an SMTP provider (Resend, Postmark, or a
  self-hosted Postfix) and send transactional emails.
- **Scheduled job runner** — the stale-booking completion currently runs
  opportunistically on page reads. A dedicated cron that runs it every
  5 minutes would give more predictable status transitions.
- **Printable picklists** — `/admin/packing` is tuned for on-screen use.
  A "Print" button that opens a paper-friendly, black-and-white view
  helps warehouse workflows.
- **Asset QR codes** — generate a QR per asset linking to its detail
  page. Scanning on receipt/return would avoid typos in the existing
  asset-picker dropdowns.
- **Multi-language** — the UI is English-only; an all-Swedish flag
  would suit the primary user base.

### Code quality

- **Integration tests** — currently 0 automated tests. Add Playwright
  for the golden path (login → book → approve → ship → confirm →
  return) and vitest for the business-logic pure functions in
  `src/lib/actions/*`.
- **CI pipeline** — no GitHub Actions workflow. A minimum-viable one
  runs `tsc --noEmit`, `eslint`, and the test suite on every PR, plus
  a separate workflow that builds and pushes the production image to
  a registry on merge to `main`.
- **Error tracking** — hook up Sentry (or a self-hosted alternative
  like GlitchTip) so runtime errors don't just vanish into container
  logs.
