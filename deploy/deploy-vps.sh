#!/usr/bin/env bash
# Trien khai Web App Quan ly Nhan su & Tinh luong Boi Store len VPS.
# Chay bang root:  bash /opt/boi-store/deploy/deploy-vps.sh
# Hoac tu may local: ssh ubm-vps "bash /opt/boi-store/deploy/deploy-vps.sh"
#
# Script se:
#   1. Dong bo ma nguon tu nhanh vps tren GitHub
#   2. Tao user he thong `boistore` + thu muc du lieu that /var/lib/boi-store
#   3. npm ci && npm run build
#   4. Cai systemd service boi-store.service (127.0.0.1:3001)
#   5. Cai Nginx reverse proxy + xin chung chi Let's Encrypt neu chua co
#   6. Cai auto-deploy: timer kiem tra nhanh vps moi 1 phut
#   7. Kiem tra /api/health qua HTTP noi bo & HTTPS cong khai, ghi moc commit da deploy
#
# Khong dung den cac ung dung khac tren VPS (vi du BOI SAFFRON Order Hub o /opt/boi-saffron).

set -euo pipefail

DOMAIN="${DOMAIN:-boi-store.duckdns.org}"
APP_DIR="${APP_DIR:-/opt/boi-store}"
DATA_DIR="${DATA_DIR:-/var/lib/boi-store}"
PORT="${PORT:-3001}"
SERVICE_NAME="boi-store"
AUTODEPLOY_SERVICE="boi-store-autodeploy"
AUTODEPLOY_BIN="/usr/local/bin/boi-store-autodeploy"
STATE_DIR="${STATE_DIR:-/var/lib/boi-store-autodeploy}"
APP_USER="boistore"
BRANCH="${BRANCH:-vps}"
REPO_URL="${REPO_URL:-https://github.com/Thien-VNPT-CGO/BOI-STORE.git}"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-motlabvn@gmail.com}"
WEBROOT="/var/www/certbot"

if [ "$(id -u)" -ne 0 ]; then
  echo "Vui long chay script bang root (sudo bash deploy/deploy-vps.sh)." >&2
  exit 1
fi

# Khi chay tu trong repo, copy script ra /tmp roi re-exec de `git reset --hard`
# khong the ghi de file script dang chay giua chung.
SELF="${BASH_SOURCE[0]}"
if [ "${BOI_STORE_DEPLOY_REEXEC:-0}" != "1" ] && [[ "$SELF" == "$APP_DIR"* ]]; then
  TMP_SCRIPT="/tmp/boi-store-deploy-$$.sh"
  cp "$SELF" "$TMP_SCRIPT"
  chmod 700 "$TMP_SCRIPT"
  export BOI_STORE_DEPLOY_REEXEC=1
  exec bash "$TMP_SCRIPT" "$@"
fi
if [ "${BOI_STORE_DEPLOY_REEXEC:-0}" = "1" ]; then
  trap 'rm -f "$SELF"' EXIT
fi

# Khoa muc bo qua lan chay trung (vi du timer auto-deploy va lenh tay cung luc)
install -d -m 700 "$STATE_DIR"
exec 9>"$STATE_DIR/deploy.lock"
if ! flock -n 9; then
  echo "Mot tien trinh deploy khac dang chay, bo qua lan nay." >&2
  exit 0
fi

NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
  echo "Khong tim thay node. Hay cai Node.js >= 20 truoc." >&2
  exit 1
fi

echo "==> [1/7] Dong bo ma nguon nhanh '$BRANCH' tu GitHub..."
if [ ! -d "$APP_DIR/.git" ]; then
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"
git fetch origin "$BRANCH"
git checkout -B "$BRANCH" "origin/$BRANCH"
git reset --hard "origin/$BRANCH"
git clean -fd

echo "==> [2/7] Tao user he thong '$APP_USER' & thu muc du lieu '$DATA_DIR'..."
if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$DATA_DIR" --shell /usr/sbin/nologin "$APP_USER"
fi
install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$DATA_DIR"

echo "==> [3/7] Cai dependencies & build frontend..."
npm ci --no-audit --no-fund
npm run build

echo "==> [4/7] Cai dat systemd service '$SERVICE_NAME.service'..."
sed -e "s#__APP_DIR__#$APP_DIR#g" \
    -e "s#__DATA_DIR__#$DATA_DIR#g" \
    -e "s#__PORT__#$PORT#g" \
    -e "s#__APP_USER__#$APP_USER#g" \
    -e "s#__NODE_BIN__#$NODE_BIN#g" \
    "$APP_DIR/deploy/boi-store.service.tpl" > "/etc/systemd/system/${SERVICE_NAME}.service"
systemctl daemon-reload
systemctl enable "$SERVICE_NAME" >/dev/null 2>&1 || true
systemctl restart "$SERVICE_NAME"

echo "==> [5/7] Cau hinh Nginx + HTTPS cho $DOMAIN..."
install -d -m 755 "$WEBROOT"
if [ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]; then
  echo "    Chua co chung chi SSL, tao cau hinh HTTP tam de xac thuc Let's Encrypt..."
  sed -e "s#__DOMAIN__#$DOMAIN#g" -e "s#__PORT__#$PORT#g" \
      "$APP_DIR/deploy/nginx-http.conf.tpl" > "/etc/nginx/sites-available/$SERVICE_NAME"
  ln -sfn "/etc/nginx/sites-available/$SERVICE_NAME" "/etc/nginx/sites-enabled/$SERVICE_NAME"
  nginx -t
  systemctl reload nginx
  certbot certonly --webroot -w "$WEBROOT" -d "$DOMAIN" \
    --non-interactive --agree-tos -m "$CERTBOT_EMAIL" --no-eff-email
fi
sed -e "s#__DOMAIN__#$DOMAIN#g" -e "s#__PORT__#$PORT#g" \
    "$APP_DIR/deploy/nginx-ssl.conf.tpl" > "/etc/nginx/sites-available/$SERVICE_NAME"
ln -sfn "/etc/nginx/sites-available/$SERVICE_NAME" "/etc/nginx/sites-enabled/$SERVICE_NAME"
nginx -t
systemctl reload nginx

echo "==> [6/7] Cai auto-deploy (theo doi nhanh '$BRANCH' moi 1 phut)..."
install -m 700 -o root -g root "$APP_DIR/deploy/auto-deploy-vps.sh" "$AUTODEPLOY_BIN"
install -m 644 "$APP_DIR/deploy/boi-store-autodeploy.service" "/etc/systemd/system/${AUTODEPLOY_SERVICE}.service"
install -m 644 "$APP_DIR/deploy/boi-store-autodeploy.timer" "/etc/systemd/system/${AUTODEPLOY_SERVICE}.timer"
systemctl daemon-reload
systemctl enable "${AUTODEPLOY_SERVICE}.timer" >/dev/null 2>&1 || true

echo "==> [7/7] Kiem tra suc khoe dich vu & ghi moc commit da deploy..."
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
echo -n "    Noi bo : "; curl -fsS "http://127.0.0.1:$PORT/api/health"; echo
echo -n "    HTTPS  : "; curl -fsS --retry 5 --retry-delay 2 --retry-all-errors "https://$DOMAIN/api/health"; echo

# Ghi commit vua deploy thanh cong de auto-deploy khong deploy lai
git -C "$APP_DIR" rev-parse HEAD > "$STATE_DIR/deployed-sha"
chmod 600 "$STATE_DIR/deployed-sha"
# Bat/tai kich hoat timer SAU khi da ghi moc commit
systemctl restart "${AUTODEPLOY_SERVICE}.timer"

echo
echo "HOAN TAT: https://$DOMAIN"
echo "Auto-deploy: da bat (moi 1 phut kiem tra nhanh $BRANCH tren GitHub)"

# In mat khau Admin tam thoi o lan dau (chi khi DB con initialGeneratedPassword)
if [ -f "$DATA_DIR/db.json" ]; then
  ADMIN_PWD="$(node -e "try{const d=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(d.admin&&d.admin.initialGeneratedPassword?d.admin.initialGeneratedPassword:'')}catch(e){}" "$DATA_DIR/db.json")"
  if [ -n "$ADMIN_PWD" ]; then
    echo "Dang nhap Admin: username=admin | mat khau tam thoi: $ADMIN_PWD"
    echo "(Hay doi mat khau ngay sau khi dang nhap lan dau.)"
  fi
fi
