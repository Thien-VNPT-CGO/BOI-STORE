#!/usr/bin/env bash
# Tu dong deploy Boi Store HR khi nhanh vps tren GitHub co commit moi.
# Duoc goi boi systemd timer boi-store-autodeploy.timer (moi 1 phut).
# Script duoc cai ra /usr/local/bin/boi-store-autodeploy (ngoai repo)
# de khong bi ghi de khi deploy-vps.sh chay `git reset --hard`.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/boi-store}"
BRANCH="${BRANCH:-vps}"
STATE_FILE="${STATE_FILE:-/var/lib/boi-store-autodeploy/deployed-sha}"

cd "$APP_DIR"

# Lay commit moi nhat tren nhanh vps (repo public, khong can credential)
REMOTE_SHA="$(git ls-remote origin "refs/heads/$BRANCH" | awk 'NR==1{print $1}')"
if [ -z "$REMOTE_SHA" ]; then
  echo "[auto-deploy] Khong lay duoc commit moi nhat cua nhanh $BRANCH, se thu lai sau."
  exit 0
fi

DEPLOYED_SHA="$(cat "$STATE_FILE" 2>/dev/null || true)"
LOCAL_SHA="$(git rev-parse HEAD 2>/dev/null || true)"

if [ "$REMOTE_SHA" = "$DEPLOYED_SHA" ] && [ "$LOCAL_SHA" = "$REMOTE_SHA" ]; then
  exit 0
fi

echo "[auto-deploy] $(date -Is) Phat hien commit moi ${REMOTE_SHA:0:7} (da deploy: ${DEPLOYED_SHA:0:7}, HEAD: ${LOCAL_SHA:0:7}) -> bat dau deploy..."
exec bash "$APP_DIR/deploy/deploy-vps.sh"
