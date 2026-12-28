# Bối Store — Web App Quản lý Nhân sự & Tính lương

Ứng dụng quản lý nhân sự, chấm công ca 6 giờ, duyệt tăng ca tự động sau 60 giây và tính lương cho **Bối Store / CÔNG TY TNHH MOTLAB VIETNAM**.

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS (Mobile-First PWA)
- **Backend:** Node.js + Express, lưu dữ liệu bền vững trong `db.json`
- **Tài khoản Admin:** `admin` + mật khẩu tự sinh lần đầu (in ra log khi khởi chạy lần đầu)
- **Tài khoản nhân viên:** Số điện thoại + mã PIN 4 số (mặc định `0000`, bắt buộc đổi lần đầu)

## Chạy local

```bash
npm install
npm run dev        # chạy song song API (3001) + Vite (5173)
```

Hoặc build & chạy production:

```bash
npm run build
npm start          # http://localhost:3001
```

Dữ liệu local mặc định nằm tại `server/data/db.json` (đã được `.gitignore`, không đẩy lên GitHub).

## Biến môi trường

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Địa chỉ bind (production đặt `127.0.0.1` sau Nginx) |
| `PORT` | `3001` | Cổng HTTP của server |
| `DATA_DIR` | `server/data` | Thư mục lưu `db.json` |
| `DB_PATH` | `<DATA_DIR>/db.json` | Đường dẫn đầy đủ tới file DB (ưu tiên hơn `DATA_DIR`) |

Xem thêm `.env.example`.

> **Không có dữ liệu mẫu:** DB mới khởi tạo chỉ có tài khoản Admin. Ứng dụng không tạo sẵn nhân viên, ca làm hay phiếu tăng ca demo; mọi dữ liệu đều do Admin tạo và nhân viên thao tác thật.

## Triển khai VPS

Nhánh **`vps`** chứa cấu hình triển khai production:

- Tên miền: **https://boi-store.duckdns.org**
- Thư mục mã nguồn: `/opt/boi-store`
- Thư mục dữ liệu thật: `/var/lib/boi-store` (không nằm trong mã nguồn, không bị ghi đè khi deploy)
- Service: `boi-store.service` (systemd), cổng nội bộ `127.0.0.1:3001`
- Reverse proxy: Nginx + HTTPS Let's Encrypt
- **Tự động deploy:** chỉ cần `git push origin vps`, VPS kiểm tra nhánh `vps` mỗi phút (`boi-store-autodeploy.timer`) và tự build + khởi động lại trong khoảng 1 phút. Dữ liệu thật không bị ảnh hưởng.

Xem hướng dẫn chi tiết trong `deploy/HUONG_DAN_TRIEN_KHAI_VPS.md` trên nhánh `vps`.

## Cấu trúc thư mục

```
server/
  index.js      # API Express + serve frontend build
  payroll.js    # Quy tắc tính công, tăng ca, thưởng 180h/220h
  store.js      # Lưu trữ db.json, hash PIN/mật khẩu, auto reconcile
  data/         # db.json runtime (không commit)
src/
  pages/        # LoginPage, EmployeeApp, AdminApp
  components/   # PIN pad, chữ ký điện tử, phiếu lương, onboarding...
  lib/api.ts    # Gọi API + format tiền/ngày giờ
public/         # logo, manifest PWA
deploy/         # (nhánh vps) systemd, nginx, script deploy
```
