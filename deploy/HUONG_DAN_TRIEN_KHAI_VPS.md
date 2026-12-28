# Hướng dẫn triển khai BOI STORE HR lên VPS

## Thông tin triển khai

| Hạng mục | Giá trị |
| --- | --- |
| Tên miền | https://boi-store.duckdns.org |
| IP VPS | 103.167.89.125 |
| Nhánh deploy | `vps` |
| Repo GitHub | https://github.com/Thien-VNPT-CGO/BOI-STORE |
| Thư mục mã nguồn | `/opt/boi-store` |
| Thư mục dữ liệu thật | `/var/lib/boi-store` (`db.json`) |
| Service systemd | `boi-store.service` |
| Cổng Node nội bộ | `127.0.0.1:3001` |
| Reverse proxy + SSL | Nginx + Let's Encrypt (`certbot`) |
| User chạy service | `boistore` (system user, không đăng nhập shell) |
| Dữ liệu khởi tạo | Chỉ có tài khoản Admin — **không có dữ liệu demo/mẫu** |
| Tự động deploy | `boi-store-autodeploy.timer` — kiểm tra nhánh `vps` mỗi 1 phút |

> Ứng dụng **BỐI SAFFRON Order Hub** tại `https://boi-saffron.duckdns.org` (`/opt/boi-saffron`, cổng 3100) **không bị ảnh hưởng** — dùng tên miền và thư mục riêng.

## 1. Cài đặt lần đầu (đã chạy)

Trên VPS (root):

```bash
git clone --branch vps https://github.com/Thien-VNPT-CGO/BOI-STORE.git /opt/boi-store
bash /opt/boi-store/deploy/deploy-vps.sh
```

Script sẽ tự động:

1. `git fetch` + `git reset --hard origin/vps` + `git clean -fd`
2. Tạo user `boistore`, thư mục `/var/lib/boi-store` (quyền `700`)
3. `npm ci` + `npm run build`
4. Sinh `/etc/systemd/system/boi-store.service` từ `deploy/boi-store.service.tpl`
5. Cấu hình Nginx `/etc/nginx/sites-available/boi-store` + xin chứng chỉ Let's Encrypt (webroot `/var/www/certbot`)
6. Cai auto-deploy: `/usr/local/bin/boi-store-autodeploy` + `boi-store-autodeploy.service` + `boi-store-autodeploy.timer`
7. Kiểm tra `http://127.0.0.1:3001/api/health`, `https://boi-store.duckdns.org/api/health` rồi ghi mốc commit đã deploy vào `/var/lib/boi-store-autodeploy/deployed-sha`

## 2. Cập nhật phiên bản mới (TỰ ĐỘNG)

Chỉ cần push code lên nhánh `vps`:

```bash
git checkout vps
git add -A && git commit -m "..." && git push origin vps
```

Trong vòng **khoảng 1 phút**, timer `boi-store-autodeploy.timer` trên VPS sẽ:

- So commit mới nhất trên GitHub (`origin/vps`) với commit đã deploy (`/var/lib/boi-store-autodeploy/deployed-sha`) và `HEAD` hiện tại
- Nếu khác → chạy `deploy/deploy-vps.sh` (fetch, build, restart service, health check, ghi mốc commit mới)

Dữ liệu thật ở `/var/lib/boi-store/db.json` **không bị ghi đè** khi deploy.

Deploy thủ công ngay lập tức (nếu không muốn chờ timer):

```bash
ssh ubm-vps "bash /opt/boi-store/deploy/deploy-vps.sh"
```

Xem hoạt động auto-deploy:

```bash
ssh ubm-vps "systemctl list-timers --all | grep boi-store"
ssh ubm-vps "journalctl -u boi-store-autodeploy -n 50 --no-pager"
cat /var/lib/boi-store-autodeploy/deployed-sha    # commit đã deploy
git -C /opt/boi-store log --oneline -1            # commit hiện tại trên VPS
```

Tạm tắt / bật lại auto-deploy:

```bash
systemctl disable --now boi-store-autodeploy.timer   # tat
systemctl enable --now boi-store-autodeploy.timer    # bat
```

## 3. Tài khoản Admin

- Username: `admin`
- Mật khẩu: tự sinh ngẫu nhiên ở lần khởi chạy đầu tiên trên DB mới, in trong log:
  ```bash
  journalctl -u boi-store -n 100 --no-pager | grep -i "Admin"
  ```
  hoặc đọc từ DB (chỉ còn khi Admin chưa đổi mật khẩu):
  ```bash
  node -e "const d=require('/var/lib/boi-store/db.json'); console.log(d.admin.initialGeneratedPassword || '(da doi mat khau)')"
  ```
- Sau khi đăng nhập, vào **Cài đặt Admin** để đổi mật khẩu. Hệ thống sẽ xóa `initialGeneratedPassword`.
- Nhân viên do Admin tạo mới có PIN mặc định `0000` và bắt buộc đổi PIN lần đầu.

## 4. Vận hành & kiểm tra

```bash
systemctl status boi-store --no-pager        # trạng thái service
journalctl -u boi-store -f                   # xem log realtime
curl -s https://boi-store.duckdns.org/api/health
nginx -t && systemctl reload nginx           # kiểm tra / nạp lại Nginx
certbot renew --dry-run                      # kiểm tra gia hạn SSL tự động
```

## 5. Sao lưu & khôi phục dữ liệu

Toàn bộ dữ liệu thật nằm trong 1 file JSON:

```bash
mkdir -p /root/backups
# Sao lưu
cp /var/lib/boi-store/db.json /root/backups/boi-store-db-$(date +%F-%H%M).json

# Khôi phục
systemctl stop boi-store
cp /root/backups/boi-store-db-YYYY-MM-DD-HHMM.json /var/lib/boi-store/db.json
chown boistore:boistore /var/lib/boi-store/db.json && chmod 600 /var/lib/boi-store/db.json
systemctl start boi-store
```

Nên đặt cron sao lưu hằng ngày, ví dụ:

```bash
mkdir -p /root/backups
(crontab -l 2>/dev/null; echo "15 2 * * * cp /var/lib/boi-store/db.json /root/backups/boi-store-db-\$(date +\%F-\%H\%M).json && find /root/backups -name 'boi-store-db-*.json' -mtime +30 -delete") | crontab -
```

## 6. Thay đổi cấu hình

Các tham số của script deploy (có thể override bằng biến môi trường):

| Biến | Mặc định |
| --- | --- |
| `DOMAIN` | `boi-store.duckdns.org` |
| `APP_DIR` | `/opt/boi-store` |
| `DATA_DIR` | `/var/lib/boi-store` |
| `PORT` | `3001` |
| `BRANCH` | `vps` |
| `CERTBOT_EMAIL` | `motlabvn@gmail.com` |

Cấu hình service thực tế nằm tại `/etc/systemd/system/boi-store.service` (sinh từ `deploy/boi-store.service.tpl`), Nginx tại `/etc/nginx/sites-available/boi-store` (sinh từ `deploy/nginx-ssl.conf.tpl`).
