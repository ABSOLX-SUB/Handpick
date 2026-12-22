#!/usr/bin/env bash
# Moves the live site to youhandpick.com (job seekers) and talent.youhandpick.com (recruiters).
# Run on the server: bash /opt/handpick-talent/ops/switch-domains.sh
# Safe to run again. If a step fails, the previous settings are restored.
set -euo pipefail
cd "$(dirname "$0")/.."
JOBS=youhandpick.com
TALENT=talent.youhandpick.com
IP=13.140.131.250
SITE=/etc/nginx/conf.d/handpick-talent.conf
LIVE=/etc/letsencrypt/live/$JOBS/fullchain.pem

for host in "$JOBS" "www.$JOBS" "$TALENT"; do
  found=$(getent ahostsv4 "$host" | awk '{print $1}' | sort -u | tr '\n' ' ' || true)
  if [ "$found" != "$IP " ]; then
    echo "$host must point to $IP. It points to: ${found:-nothing yet}. Nothing was changed."
    exit 1
  fi
done

SAVED=$(mktemp -d)
cp -p .env "$SAVED/env"
cp -p "$SITE" "$SAVED/site"
undo() {
  trap - ERR
  echo "A step failed. Restoring the previous settings."
  cp -p "$SAVED/env" .env
  cp -p "$SAVED/site" "$SITE"
  nginx -t && systemctl reload nginx
  docker compose up -d --no-build --wait || true
  rm -rf "$SAVED"
  exit 1
}
trap undo ERR

if [ ! -f "$LIVE" ]; then
  # Answer the certificate check over plain HTTP first.
  cat >> "$SITE" <<NGINX

server {
  listen 80;
  listen [::]:80;
  server_name $JOBS www.$JOBS;
  location ^~ /.well-known/acme-challenge/ { root /var/www/handpick-acme; }
  location / { return 404; }
}
NGINX
  nginx -t
  systemctl reload nginx
  sleep 1
  certbot certonly --non-interactive --webroot -w /var/www/handpick-acme \
    --cert-name "$JOBS" -d "$JOBS" -d "www.$JOBS" \
    --deploy-hook "nginx -t && systemctl reload nginx"
fi

docker compose exec -T app npm run backup
sed -i -E '/^(DOMAIN|TALENT_DOMAIN)=/d' .env
printf '\nDOMAIN=%s\nTALENT_DOMAIN=%s\n' "$JOBS" "$TALENT" >> .env
docker compose up -d --no-build --wait
cp ops/nginx-handpick.conf "$SITE"
nginx -t
systemctl reload nginx
sleep 2
curl -fsS "https://$JOBS/" | grep -q "data-talent=\"https://$TALENT/\""
curl -fsS "https://$TALENT/" | grep -q "Handpick Talent"
trap - ERR
rm -rf "$SAVED"
echo "Done. Job seekers: https://$JOBS  Recruiters: https://$TALENT"
