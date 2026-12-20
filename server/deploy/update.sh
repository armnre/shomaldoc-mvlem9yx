#!/usr/bin/env bash
# One-step update of the running server: pull, install, migrate the database, build the web app, restart, health check.
# Usage (as root):  bash /opt/shomaldoc/server/deploy/update.sh
set -euo pipefail
APP=/opt/shomaldoc
cd "$APP"
sudo -u shomaldoc git fetch origin main
sudo -u shomaldoc git merge --ff-only origin/main
cd "$APP/server"
sudo -u shomaldoc HOME="$APP" npm ci --ignore-scripts --no-audit --no-fund
sudo -u shomaldoc HOME="$APP" bash -c 'set -a; . ./.env; set +a; npm run migrate && npm run build:web'
systemctl restart shomaldoc.service
for i in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:3080/healthz; then echo; echo "✓ به‌روزرسانی کامل شد."; exit 0; fi
  sleep 2
done
echo "✗ سرویس بالا نیامد. لاگ: journalctl -u shomaldoc.service -n 80 --no-pager"; exit 1
