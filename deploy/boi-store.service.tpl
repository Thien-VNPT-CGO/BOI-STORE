# /etc/systemd/system/boi-store.service
# Dich vu Web App Quan ly Nhan su & Tinh luong Boi Store (MOTLAB VIETNAM).
# Duoc sinh tu /opt/boi-store/deploy/boi-store.service.tpl boi deploy-vps.sh
[Unit]
Description=Boi Store HR & Payroll (MOTLAB VIETNAM)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=__APP_USER__
Group=__APP_USER__
WorkingDirectory=__APP_DIR__
Environment=NODE_ENV=production
# Chi bind loopback: Nginx reverse proxy la diem vao duy nhat
Environment=HOST=127.0.0.1
Environment=PORT=__PORT__
Environment=DATA_DIR=__DATA_DIR__
# Production: DB moi chi tao tai khoan Admin, khong tao nhan vien / ca lam mau
Environment=SEED_DEMO=false
ExecStart=__NODE_BIN__ __APP_DIR__/server/index.js
Restart=always
RestartSec=3
LimitNOFILE=65535
StandardOutput=journal
StandardError=journal
SyslogIdentifier=boi-store

[Install]
WantedBy=multi-user.target
