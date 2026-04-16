#!/usr/bin/env bash
# One-shot bootstrap for a fresh Linux server (Debian/Ubuntu).
#
# Usage:
#   sudo bash scripts/bootstrap-server.sh
#
# What it does:
#   - installs Docker engine + compose plugin (if missing)
#   - ensures .env.production exists, generating NEXTAUTH_SECRET if empty
#   - opens firewall ports 80/443 (ufw only)
#   - builds and starts the production stack via `make prod-up`
#
# Idempotent: safe to re-run.

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Run as root (or with sudo)." >&2
  exit 1
fi

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

log() { printf "\033[1;36m[bootstrap]\033[0m %s\n" "$*"; }

# ─── 1. Docker ──────────────────────────────────────────
if ! command -v docker >/dev/null 2>&1; then
  log "Installing Docker..."
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc 2>/dev/null || \
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} ${VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
else
  log "Docker already installed."
fi

# ─── 2. .env.production ─────────────────────────────────
if [[ ! -f .env.production ]]; then
  log "Creating .env.production from template..."
  cp .env.production.example .env.production
  chmod 600 .env.production
  SECRET="$(openssl rand -base64 32)"
  # Insert the generated secret in place of the empty NEXTAUTH_SECRET= line.
  sed -i "s|^NEXTAUTH_SECRET=.*|NEXTAUTH_SECRET=$SECRET|" .env.production
  echo
  echo "  .env.production was created with a generated NEXTAUTH_SECRET."
  echo "  Now open it and set:"
  echo "    POSTGRES_PASSWORD   strong random password"
  echo "    NEXTAUTH_URL        https://your.domain"
  echo "    APP_DOMAIN          your.domain"
  echo "    LETSENCRYPT_EMAIL   your@email"
  echo
  echo "  Then re-run this script, or: make prod-up"
  exit 0
fi

# ─── 3. Firewall (UFW if present) ───────────────────────
if command -v ufw >/dev/null 2>&1; then
  log "Opening HTTP/HTTPS in ufw..."
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
fi

# ─── 4. Pre-flight checks for Let's Encrypt ─────────────
log "Running pre-flight checks (DNS, public IP, port conflicts)..."
if ! bash "$PROJECT_DIR/scripts/preflight.sh"; then
  echo
  echo "Fix the pre-flight issues above, then re-run this script."
  exit 2
fi

# ─── 5. Start stack ─────────────────────────────────────
log "Building and starting the stack..."
make prod-up

# ─── 6. Verify Let's Encrypt issued a certificate ───────
log "Waiting for Caddy to issue a Let's Encrypt certificate..."
APP_DOMAIN="$(grep -E '^APP_DOMAIN=' .env.production | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
CERT_OK=0
for i in $(seq 1 30); do
  # Real cert subject contains the domain; self-signed Caddy fallback does not.
  if curl -fsSI --max-time 5 "https://${APP_DOMAIN}/login" >/dev/null 2>&1; then
    CERT_OK=1
    break
  fi
  sleep 2
done

if [[ $CERT_OK -eq 1 ]]; then
  CERT_INFO=$(echo | openssl s_client -connect "${APP_DOMAIN}:443" -servername "${APP_DOMAIN}" 2>/dev/null \
    | openssl x509 -noout -issuer -subject 2>/dev/null || true)
  if echo "$CERT_INFO" | grep -qi "Let's Encrypt"; then
    log "Let's Encrypt certificate active for ${APP_DOMAIN}."
  else
    log "HTTPS is responding but the issuer isn't Let's Encrypt yet. Check 'make prod-logs'."
  fi
else
  echo
  echo "Caddy did not serve HTTPS within 60 s. Common causes:"
  echo "  • Port 80/443 blocked by a cloud firewall (check your provider's panel)"
  echo "  • DNS not yet propagated (give it a few minutes and retry)"
  echo "  • LETSENCRYPT_EMAIL rejected by Let's Encrypt"
  echo
  echo "Run 'make prod-logs' and look for ACME errors."
fi

log "Bootstrap complete. Watch logs with: make prod-logs"
