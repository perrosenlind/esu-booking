#!/usr/bin/env bash
# Pre-flight checks that must pass before Let's Encrypt can issue a
# certificate. Run automatically by bootstrap-server.sh, and can be
# invoked directly to debug a broken deployment:
#
#   bash scripts/preflight.sh
#
# Checks:
#   1. .env.production exists
#   2. APP_DOMAIN and LETSENCRYPT_EMAIL look valid
#   3. APP_DOMAIN resolves via DNS
#   4. That DNS answer matches this server's public IP
#   5. Nothing else is bound to ports 80 or 443 on the host
#
# Exits non-zero if anything critical fails.

set -uo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_DIR"

# Colours and helpers
ok()   { printf "  \033[1;32m✓\033[0m %s\n" "$*"; }
warn() { printf "  \033[1;33m!\033[0m %s\n" "$*"; }
fail() { printf "  \033[1;31m✗\033[0m %s\n" "$*"; FAILED=1; }
note() { printf "    \033[2m%s\033[0m\n" "$*"; }

FAILED=0

echo
echo "Pre-flight checks for Let's Encrypt + production deploy"
echo "─────────────────────────────────────────────────────────"

# ─── 1. .env.production ──────────────────────────────────
if [[ ! -f .env.production ]]; then
  fail ".env.production not found. Run scripts/bootstrap-server.sh first."
  exit 1
fi
ok ".env.production exists"

# Load required vars without leaking secrets into the env of child procs.
APP_DOMAIN="$(grep -E '^APP_DOMAIN=' .env.production | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
LETSENCRYPT_EMAIL="$(grep -E '^LETSENCRYPT_EMAIL=' .env.production | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
NEXTAUTH_URL="$(grep -E '^NEXTAUTH_URL=' .env.production | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
NEXTAUTH_SECRET="$(grep -E '^NEXTAUTH_SECRET=' .env.production | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
POSTGRES_PASSWORD="$(grep -E '^POSTGRES_PASSWORD=' .env.production | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"

# ─── 2. Values look real ─────────────────────────────────
if [[ -z "$APP_DOMAIN" || "$APP_DOMAIN" == "booking.example.com" ]]; then
  fail "APP_DOMAIN is not set or still the example value"
  note "Edit .env.production and set APP_DOMAIN to your real domain."
elif [[ "$APP_DOMAIN" =~ ^[a-zA-Z0-9.-]+$ ]]; then
  ok "APP_DOMAIN is set: $APP_DOMAIN"
else
  fail "APP_DOMAIN contains invalid characters: $APP_DOMAIN"
fi

if [[ -z "$LETSENCRYPT_EMAIL" || "$LETSENCRYPT_EMAIL" == "admin@example.com" ]]; then
  fail "LETSENCRYPT_EMAIL is not set or still the example value"
  note "Let's Encrypt rejects obvious fake addresses during rate-limit review."
elif [[ "$LETSENCRYPT_EMAIL" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]]; then
  ok "LETSENCRYPT_EMAIL looks valid: $LETSENCRYPT_EMAIL"
else
  fail "LETSENCRYPT_EMAIL is not a valid address: $LETSENCRYPT_EMAIL"
fi

if [[ -n "$NEXTAUTH_URL" && -n "$APP_DOMAIN" && "$NEXTAUTH_URL" != *"$APP_DOMAIN"* ]]; then
  warn "NEXTAUTH_URL ($NEXTAUTH_URL) doesn't reference APP_DOMAIN ($APP_DOMAIN)"
  note "Users whose browser redirects don't match NEXTAUTH_URL will fail login."
fi

if [[ -n "$NEXTAUTH_URL" && "$NEXTAUTH_URL" != https://* ]]; then
  fail "NEXTAUTH_URL must start with https:// in production"
  note "Session cookies are marked Secure — over HTTP the browser will drop them."
fi

# ─── Secret quality — reject dev placeholders and obviously weak values ─
if [[ -z "$NEXTAUTH_SECRET" ]]; then
  fail "NEXTAUTH_SECRET is empty"
  note "Generate one with: openssl rand -base64 32"
elif [[ "$NEXTAUTH_SECRET" == *"dev-only"* || \
        "$NEXTAUTH_SECRET" == *"change-me"* || \
        "$NEXTAUTH_SECRET" == *"example"* || \
        "$NEXTAUTH_SECRET" == *"placeholder"* ]]; then
  fail "NEXTAUTH_SECRET is a placeholder value — replace with a real one"
  note "Generate one with: openssl rand -base64 32"
elif [[ ${#NEXTAUTH_SECRET} -lt 32 ]]; then
  fail "NEXTAUTH_SECRET is too short (${#NEXTAUTH_SECRET} chars, need 32+)"
  note "Generate one with: openssl rand -base64 32"
else
  ok "NEXTAUTH_SECRET is set (${#NEXTAUTH_SECRET} chars)"
fi

if [[ -z "$POSTGRES_PASSWORD" ]]; then
  fail "POSTGRES_PASSWORD is empty"
elif [[ "$POSTGRES_PASSWORD" == "postgres" || \
        "$POSTGRES_PASSWORD" == *"change-me"* || \
        "$POSTGRES_PASSWORD" == *"example"* ]]; then
  fail "POSTGRES_PASSWORD is a placeholder or default — replace with a strong value"
  note "Generate one with: openssl rand -base64 24"
elif [[ ${#POSTGRES_PASSWORD} -lt 16 ]]; then
  warn "POSTGRES_PASSWORD is shorter than 16 characters — consider a stronger value"
else
  ok "POSTGRES_PASSWORD is set (${#POSTGRES_PASSWORD} chars)"
fi

# ─── 3. DNS resolves ─────────────────────────────────────
if [[ -n "$APP_DOMAIN" ]]; then
  DNS_IP=""
  if command -v dig >/dev/null 2>&1; then
    DNS_IP="$(dig +short A "$APP_DOMAIN" | head -1)"
  elif command -v host >/dev/null 2>&1; then
    DNS_IP="$(host -t A "$APP_DOMAIN" 2>/dev/null | awk '/has address/ {print $4; exit}')"
  else
    DNS_IP="$(getent hosts "$APP_DOMAIN" | awk '{print $1; exit}')"
  fi

  if [[ -z "$DNS_IP" ]]; then
    fail "$APP_DOMAIN does not resolve to any A record"
    note "Create an A record in your DNS provider pointing at this server."
  else
    ok "$APP_DOMAIN resolves to $DNS_IP"

    # ─── 4. Public IP matches DNS ──────────────────────
    PUBLIC_IP=""
    for provider in \
      "https://api.ipify.org" \
      "https://ifconfig.me" \
      "https://icanhazip.com"
    do
      PUBLIC_IP="$(curl -fsS --max-time 5 "$provider" 2>/dev/null | tr -d '[:space:]' || true)"
      [[ -n "$PUBLIC_IP" ]] && break
    done

    if [[ -z "$PUBLIC_IP" ]]; then
      warn "Could not determine this server's public IP (outbound HTTPS blocked?)"
    elif [[ "$PUBLIC_IP" == "$DNS_IP" ]]; then
      ok "Server's public IP ($PUBLIC_IP) matches DNS"
    else
      fail "DNS mismatch: $APP_DOMAIN → $DNS_IP, but server's public IP is $PUBLIC_IP"
      note "Update the A record (may take up to a few minutes to propagate)."
      note "Or — if this server is behind a reverse proxy / CDN — that proxy's IP"
      note "should appear in DNS, and HTTP-01 needs port 80 forwarded to here."
    fi
  fi
fi

# ─── 5. Ports 80 / 443 free ──────────────────────────────
check_port() {
  local port=$1
  # Skip the check when Caddy is already the one holding the port.
  if command -v ss >/dev/null 2>&1; then
    HOLDER="$(ss -Hlnp "( sport = :$port )" 2>/dev/null | head -1)"
  elif command -v lsof >/dev/null 2>&1; then
    HOLDER="$(lsof -iTCP:$port -sTCP:LISTEN -n -P 2>/dev/null | tail -n +2 | head -1)"
  else
    warn "No ss/lsof — cannot check port $port"
    return
  fi

  if [[ -z "$HOLDER" ]]; then
    ok "Port $port is free"
  elif echo "$HOLDER" | grep -qi "docker\|caddy"; then
    ok "Port $port is held by Docker/Caddy (expected)"
  else
    warn "Port $port is held by another process — Caddy won't be able to bind it"
    note "Offender: $HOLDER"
  fi
}

check_port 80
check_port 443

# ─── Verdict ─────────────────────────────────────────────
echo
if [[ $FAILED -ne 0 ]]; then
  echo "Pre-flight FAILED — fix the items above, then re-run."
  exit 2
fi
echo "Pre-flight passed. Let's Encrypt should succeed."
exit 0
