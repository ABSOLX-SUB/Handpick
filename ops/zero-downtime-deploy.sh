#!/usr/bin/env bash
# Zero-downtime Blue/Green production deployment for Handpick & Handpick Talent.
# Isolated strictly to Handpick containers (handpick-talent-blue / handpick-talent-green),
# volume (handpick-talent_handpick-data), and nginx vhost (/etc/nginx/conf.d/handpick-*.conf).
# Never touches any other project, container, volume, database, or nginx site.
#
# Usage:
#   bash ops/zero-downtime-deploy.sh [TARGET_SHA_OR_REF]
# Optional env:
#   APP_DIR=/opt/handpick-talent
#   RUN_JOB_SYNC=false
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
TARGET_REF="${1:-${DEPLOY_SHA:-origin/main}}"
RUN_JOB_SYNC="${RUN_JOB_SYNC:-false}"
BLUE_NAME="handpick-talent-blue"
GREEN_NAME="handpick-talent-green"
LEGACY_NAME="handpick-talent-app-1"
BLUE_PORT="4180"
GREEN_PORT="4181"
DATA_VOLUME="${DATA_VOLUME:-handpick-talent_handpick-data}"
NGINX_SITE="/etc/nginx/conf.d/handpick-talent.conf"
NGINX_UPSTREAM="/etc/nginx/conf.d/handpick-upstream.conf"
LOCK_FILE="/var/lock/handpick-deploy.lock"

exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  echo "ERROR: Another Handpick deployment is already in progress." >&2
  exit 1
fi

cd "$APP_DIR"

if [ ! -f .env ]; then
  echo "ERROR: $APP_DIR/.env is missing." >&2
  exit 1
fi
if ! grep -Eq '^DEMO=false$' .env; then
  echo "ERROR: DEMO=false must be explicitly set in $APP_DIR/.env." >&2
  exit 1
fi

# Read non-secret routing keys from .env safely without executing arbitrary code.
read_env_key() {
  local key="$1"
  grep -E "^${key}=" .env | tail -n 1 | cut -d= -f2- | tr -d '\r' || true
}

DOMAIN="$(read_env_key DOMAIN)"
TALENT_DOMAIN="$(read_env_key TALENT_DOMAIN)"
IMPORT_JOBS_VAL="$(read_env_key IMPORT_JOBS)"
AUTO_BACKUP_VAL="$(read_env_key AUTO_BACKUP)"
IMPORT_JOBS_VAL="${IMPORT_JOBS_VAL:-true}"
AUTO_BACKUP_VAL="${AUTO_BACKUP_VAL:-true}"

if [ -z "$DOMAIN" ]; then
  echo "ERROR: DOMAIN must be set in $APP_DIR/.env." >&2
  exit 1
fi

if [ ! -f "$NGINX_SITE" ]; then
  echo "ERROR: Expected nginx site $NGINX_SITE not found." >&2
  exit 1
fi

# Detect currently live Handpick container and slot.
ACTIVE_CONTAINER=""
ACTIVE_PORT=""
if docker ps --format '{{.Names}}' | grep -qx "$GREEN_NAME"; then
  ACTIVE_CONTAINER="$GREEN_NAME"
  ACTIVE_PORT="$GREEN_PORT"
elif docker ps --format '{{.Names}}' | grep -qx "$BLUE_NAME"; then
  ACTIVE_CONTAINER="$BLUE_NAME"
  ACTIVE_PORT="$BLUE_PORT"
elif docker ps --format '{{.Names}}' | grep -qx "$LEGACY_NAME"; then
  ACTIVE_CONTAINER="$LEGACY_NAME"
  ACTIVE_PORT="$BLUE_PORT"
fi

if [ "$ACTIVE_PORT" = "$BLUE_PORT" ]; then
  NEXT_SLOT="green"
  NEXT_CONTAINER="$GREEN_NAME"
  NEXT_PORT="$GREEN_PORT"
else
  NEXT_SLOT="blue"
  NEXT_CONTAINER="$BLUE_NAME"
  NEXT_PORT="$BLUE_PORT"
fi

echo "================================================================"
echo "Handpick Zero-Downtime Blue/Green Deploy"
echo "  Active container : ${ACTIVE_CONTAINER:-none} (port ${ACTIVE_PORT:-none})"
echo "  Target slot      : $NEXT_SLOT ($NEXT_CONTAINER on 127.0.0.1:$NEXT_PORT)"
echo "  Domains          : https://$DOMAIN ${TALENT_DOMAIN:+& https://$TALENT_DOMAIN}"
echo "================================================================"

# Ensure target port is free before doing anything disruptive.
if ss -tln | grep -Eq "127\.0\.0\.1:${NEXT_PORT}\b|:${NEXT_PORT}\b"; then
  echo "ERROR: Standby port $NEXT_PORT is already in use. Aborting safely." >&2
  exit 1
fi

PREV_SHA="$(git rev-parse HEAD)"
echo "1/7 Running pre-deploy verified SQLite backup..."
if [ -n "$ACTIVE_CONTAINER" ]; then
  docker exec "$ACTIVE_CONTAINER" npm run backup
else
  echo "    No running Handpick container found; skipping pre-deploy backup."
fi

echo "2/7 Fetching origin/main and checking out target commit ($TARGET_REF)..."
git fetch --prune origin main
TARGET_SHA="$(git rev-parse "$TARGET_REF")"
echo "    Previous SHA: $PREV_SHA"
echo "    Target SHA  : $TARGET_SHA"
SHORT_SHA="$(git rev-parse --short=12 "$TARGET_SHA")"
NEW_IMAGE="handpick-talent:sha-${SHORT_SHA}"

git checkout -B main "$TARGET_SHA"

rollback_before_cutover() {
  echo "ROLLBACK: Cleaning up standby container $NEXT_CONTAINER and restoring git to $PREV_SHA..." >&2
  docker logs --tail=80 "$NEXT_CONTAINER" 2>&1 || true
  docker rm -f "$NEXT_CONTAINER" >/dev/null 2>&1 || true
  git checkout -B main "$PREV_SHA" >/dev/null 2>&1 || true
}

echo "3/7 Building immutable release image $NEW_IMAGE (live traffic uninterrupted)..."
if ! docker build -t "$NEW_IMAGE" .; then
  echo "ERROR: Docker build failed. Live container untouched." >&2
  git checkout -B main "$PREV_SHA" >/dev/null 2>&1 || true
  exit 1
fi

echo "4/7 Starting hardened standby container $NEXT_CONTAINER on 127.0.0.1:$NEXT_PORT..."
docker rm -f "$NEXT_CONTAINER" >/dev/null 2>&1 || true
docker run -d \
  --name "$NEXT_CONTAINER" \
  --restart unless-stopped \
  --init \
  --shm-size 512m \
  --memory 3g \
  --pids-limit 512 \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --stop-timeout 30 \
  --log-driver json-file \
  --log-opt max-size=10m \
  --log-opt max-file=5 \
  --label "com.handpick.app=handpick-talent" \
  --label "com.handpick.slot=${NEXT_SLOT}" \
  --label "com.handpick.sha=${TARGET_SHA}" \
  -p "127.0.0.1:${NEXT_PORT}:4080" \
  -v "${DATA_VOLUME}:/app/data" \
  --env-file "$APP_DIR/.env" \
  -e DEMO=false \
  -e "BASE_URL=https://${DOMAIN}" \
  -e "TALENT_URL=${TALENT_DOMAIN:+https://${TALENT_DOMAIN}}" \
  -e HOST=0.0.0.0 \
  -e PORT=4080 \
  -e TRUST_PROXY=1 \
  -e "IMPORT_JOBS=${IMPORT_JOBS_VAL}" \
  -e "AUTO_BACKUP=${AUTO_BACKUP_VAL}" \
  -e CV_PYTHON=/app/.venv/bin/python \
  -e CHROME_PATH=/usr/bin/chromium \
  "$NEW_IMAGE" >/dev/null

echo "5/7 Running pre-cutover health & production contract smoke checks on 127.0.0.1:$NEXT_PORT..."
HEALTHY="false"
for i in $(seq 1 45); do
  if curl -fsS --max-time 2 "http://127.0.0.1:${NEXT_PORT}/healthz" | grep -q '"ok":true'; then
    HEALTHY="true"
    break
  fi
  if ! docker ps --format '{{.Names}}' | grep -qx "$NEXT_CONTAINER"; then
    echo "ERROR: Standby container $NEXT_CONTAINER exited prematurely." >&2
    rollback_before_cutover
    exit 1
  fi
  sleep 2
done

if [ "$HEALTHY" != "true" ]; then
  echo "ERROR: Standby container failed /healthz check within 90s." >&2
  rollback_before_cutover
  exit 1
fi

if ! docker exec "$NEXT_CONTAINER" node --input-type=module -e '
  const me = await fetch("http://127.0.0.1:4080/api/me").then(r => {
    if (!r.ok) throw new Error("GET /api/me returned " + r.status);
    return r.json();
  });
  if (me.demo !== false) throw new Error("Production server reported demo=true");
  if (!Array.isArray(me.plans) || me.plans.length < 3) throw new Error("Recruiter plans missing");
  if (!Array.isArray(me.seekerPlans) || me.seekerPlans.length < 1) throw new Error("Seeker plans missing");
  const demoStatus = await fetch("http://127.0.0.1:4080/api/demo", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": process.env.BASE_URL },
    body: "{}",
  }).then(r => r.status);
  if (demoStatus !== 403) throw new Error("Expected /api/demo 403, got " + demoStatus);
  const adminStatus = await fetch("http://127.0.0.1:4080/api/admin/overview").then(r => r.status);
  if (adminStatus !== 404) throw new Error("Expected /api/admin/overview 404, got " + adminStatus);
  console.log("    Verified standby /api/me:", JSON.stringify({
    demo: me.demo,
    google: me.google,
    billing: me.billing,
    paymentProvider: me.paymentProvider,
    aiReview: me.aiReview,
    pdfPriceUSD: me.pdfPriceUSD,
    plans: me.plans.length,
    seekerPlans: me.seekerPlans.length,
  }));
'; then
  echo "ERROR: Standby contract smoke check failed." >&2
  rollback_before_cutover
  exit 1
fi

HOME_CODE="$(curl -s -o /dev/null -w '%{http_code}' -H "Host: ${DOMAIN}" "http://127.0.0.1:${NEXT_PORT}/")"
if [ "$HOME_CODE" != "200" ]; then
  echo "ERROR: Standby home route returned HTTP $HOME_CODE." >&2
  rollback_before_cutover
  exit 1
fi
if [ -n "$TALENT_DOMAIN" ]; then
  TALENT_CODE="$(curl -s -o /dev/null -w '%{http_code}' -H "Host: ${TALENT_DOMAIN}" "http://127.0.0.1:${NEXT_PORT}/")"
  if [ "$TALENT_CODE" != "200" ]; then
    echo "ERROR: Standby talent route returned HTTP $TALENT_CODE." >&2
    rollback_before_cutover
    exit 1
  fi
fi

echo "6/7 Performing atomic zero-downtime nginx cutover to 127.0.0.1:$NEXT_PORT..."
BACKUP_DIR="$(mktemp -d)"
cp -p "$NGINX_SITE" "$BACKUP_DIR/handpick-talent.conf"
if [ -f "$NGINX_UPSTREAM" ]; then
  cp -p "$NGINX_UPSTREAM" "$BACKUP_DIR/handpick-upstream.conf"
fi

restore_nginx() {
  cp -p "$BACKUP_DIR/handpick-talent.conf" "$NGINX_SITE"
  if [ -f "$BACKUP_DIR/handpick-upstream.conf" ]; then
    cp -p "$BACKUP_DIR/handpick-upstream.conf" "$NGINX_UPSTREAM"
  else
    rm -f "$NGINX_UPSTREAM"
  fi
  nginx -t && systemctl reload nginx || true
  rm -rf "$BACKUP_DIR"
}

cat > "${NGINX_UPSTREAM}.tmp" <<EOF
# Managed by Handpick zero-downtime deploy (${NEXT_SLOT} -> 127.0.0.1:${NEXT_PORT})
upstream handpick_app {
  server 127.0.0.1:${NEXT_PORT} max_fails=0;
  keepalive 16;
}
EOF
mv "${NGINX_UPSTREAM}.tmp" "$NGINX_UPSTREAM"

# Migrate handpick-talent.conf once from hardcoded :4180 to upstream handpick_app.
if grep -q 'proxy_pass http://127\.0\.0\.1:4180;' "$NGINX_SITE"; then
  sed -i 's|proxy_pass http://127\.0\.0\.1:4180;|proxy_pass http://handpick_app;|g' "$NGINX_SITE"
fi

if ! nginx -t; then
  echo "ERROR: nginx config validation failed — reverting nginx config." >&2
  restore_nginx
  rollback_before_cutover
  exit 1
fi

systemctl reload nginx

# Verify live public HTTPS traffic through nginx on the new slot.
if ! curl -fsS --max-time 5 "https://${DOMAIN}/healthz" | grep -q '"ok":true'; then
  echo "ERROR: Live https://${DOMAIN}/healthz failed after cutover — rolling back immediately!" >&2
  restore_nginx
  rollback_before_cutover
  exit 1
fi
if [ -n "$TALENT_DOMAIN" ]; then
  if ! curl -fsS --max-time 5 "https://${TALENT_DOMAIN}/healthz" | grep -q '"ok":true'; then
    echo "ERROR: Live https://${TALENT_DOMAIN}/healthz failed after cutover — rolling back immediately!" >&2
    restore_nginx
    rollback_before_cutover
    exit 1
  fi
fi

rm -rf "$BACKUP_DIR"

echo "7/7 Gracefully draining old container and finalizing release..."
if [ -n "$ACTIVE_CONTAINER" ] && [ "$ACTIVE_CONTAINER" != "$NEXT_CONTAINER" ]; then
  sleep 3
  docker stop -t 25 "$ACTIVE_CONTAINER" >/dev/null 2>&1 || true
  docker rm "$ACTIVE_CONTAINER" >/dev/null 2>&1 || true
fi

# Tag current & previous images for instant rollback, prune older Handpick images only.
if docker image inspect handpick-talent:current >/dev/null 2>&1; then
  docker tag handpick-talent:current handpick-talent:previous || true
fi
docker tag "$NEW_IMAGE" handpick-talent:current
for img in $(docker images --format '{{.Repository}}:{{.Tag}}' | grep '^handpick-talent:sha-' || true); do
  if [ "$img" != "$NEW_IMAGE" ]; then
    OLD_ID="$(docker image inspect --format '{{.Id}}' "$img" 2>/dev/null || true)"
    PREV_ID="$(docker image inspect --format '{{.Id}}' handpick-talent:previous 2>/dev/null || true)"
    if [ -n "$OLD_ID" ] && [ "$OLD_ID" != "$PREV_ID" ]; then
      docker rmi "$img" >/dev/null 2>&1 || true
    fi
  fi
done

if [ "$RUN_JOB_SYNC" = "true" ]; then
  echo "Running post-deploy scheduled job sync..."
  docker exec "$NEXT_CONTAINER" npm run sync:scheduled || true
fi

echo "================================================================"
echo "Zero-downtime deploy COMPLETE"
echo "  Live slot   : $NEXT_SLOT ($NEXT_CONTAINER on 127.0.0.1:$NEXT_PORT)"
echo "  Live commit : $SHORT_SHA ($TARGET_SHA)"
echo "  Job Seeker  : https://$DOMAIN"
echo "  Talent      : ${TALENT_DOMAIN:+https://$TALENT_DOMAIN}"
echo "================================================================"
