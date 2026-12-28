# MASTER PROMPT — WEB APP QUẢN LÝ NHÂN SỰ & TÍNH LƯƠNG CA LÀM VIỆC (BỐI STORE / MOTLAB VIETNAM)

> **Hướng dẫn sử dụng Master Prompt này:** Bạn có thể sao chép toàn bộ nội dung bên dưới để tái sử dụng, mở rộng tính năng hoặc bàn giao cho đội ngũ phát triển / AI coding assistant bất kỳ lúc nào.

---

## 1. VAI TRÒ & MỤC TIÊU DỰ ÁN

Bạn là **Kiến trúc sư Phần mềm & Chuyên gia Thiết kế UI/UX Mobile-First**. Hãy xây dựng một **Web App Quản lý Nhân sự & Tính lương Nhân viên làm ca** hoàn chỉnh, hiện đại, chuẩn trải nghiệm ứng dụng di động (Mobile-First PWA) dành cho thương hiệu **Bối Store** thuộc **CÔNG TY TNHH MOTLAB VIETNAM**.

Ứng dụng phải tương thích hoàn hảo với mọi dòng điện thoại (iOS/Android, hỗ trợ safe-area, thao tác một tay, thanh điều hướng đáy, bàn phím số PIN riêng cho mobile) đồng thời hiển thị sắc nét trên máy tính bảng và desktop cho quản trị viên.

---

## 2. THÔNG TIN DOANH NGHIỆP & NHẬN DIỆN THƯƠNG HIỆU

- **Tên công ty:** CÔNG TY TNHH MOTLAB VIETNAM
- **Địa chỉ:** 10 Đặng Thai Mai, Phường Cầu Kiệu, TP Hồ Chí Minh, Việt Nam
- **Người đại diện:** NGUYỄN THẾ HÙNG
- **Chức vụ:** Giám Đốc
- **Số điện thoại:** 0903934946
- **Email:** motlabvn@gmail.com
- **Thương hiệu & Logo:** Logo tròn **Bối STORE** (tông màu Đỏ Đô `#C4161C` kết hợp nền Kem Ấm `#FFFDF5` và điểm nhấn chữ than `#18181B`).

---

## 3. QUY TẮC NGHIỆP VỤ CHẤM CÔNG, TĂNG CA & TÍNH LƯƠNG

### 3.1. Ca làm việc tiêu chuẩn
- **Thời lượng 1 ca:** `6 tiếng` (`6 giờ`).
- **Đơn giá giờ chính:** `30.000 VNĐ / giờ`.
- **Lương 1 ca tiêu chuẩn:** `180.000 VNĐ / ca` (`6 giờ × 30.000 VNĐ`).
- **Cơ chế Check-in / Auto Check-out:**
  - Nhân viên bấm nút **Điểm danh (Check-in)** khi bắt đầu ca.
  - Hệ thống ghi nhận `checkInAt` và tự động thiết lập `expectedCheckOutAt = checkInAt + 6 tiếng`.
  - Hiển thị đồng hồ đếm ngược trực tiếp trong suốt ca làm việc.
  - Đủ 6 tiếng, hệ thống **tự động kết thúc ca (Auto Check-out)** và cộng chính xác `6 giờ công chính` vào bảng công tháng.

### 3.2. Tăng ca (Overtime)
- **Đơn giá tăng ca sau ca chính:** `35.000 VNĐ / giờ`.
- **Tạo phiếu tăng ca:** Nhân viên chọn số giờ tăng ca cố định từ danh sách `1, 2, 3, 4, 5, 6, 7, 8 tiếng`, nhập ghi chú (nếu có) và gửi lên Admin.
- **Tự động duyệt sau 60 giây:**
  - Ngay khi gửi phiếu, trạng thái là `Chờ duyệt (Tự động duyệt sau XXs)` với đồng hồ đếm ngược 60 giây chạy theo thời gian thực dựa trên mốc `autoApproveAt = createdAt + 60s`.
  - Hết 60 giây, hệ thống **tự động chuyển trạng thái thành Đã duyệt** và cộng ngay giờ tăng ca vào công tạm tính (hoạt động ổn định ngay cả khi đóng/tải lại trang).
  - Admin có thể duyệt sớm hoặc từ chối trước khi hết 60 giây.

### 3.3. Chính sách thưởng chuyên cần theo tổng giờ tháng
- Tổng giờ tính thưởng trong tháng = `Tổng giờ làm chính + Tổng giờ tăng ca đã duyệt`.
- **Mốc 1 — Đủ 180 giờ/tháng** (tương đương 6 tiếng/ngày × 30 ngày): **Thưởng +1.000.000 VNĐ**.
- **Mốc 2 — Từ 220 giờ/tháng trở lên:** **Thưởng +2.000.000 VNĐ**.
- **Công thức tổng lương tháng:**
  $$\text{Tổng lương} = (\text{Giờ chính} \times 30.000) + (\text{Giờ tăng ca} \times 35.000) + \text{Thưởng chuyên cần}$$

---

## 4. PHÂN QUYỀN, TÀI KHOẢN & BẢO MẬT

### 4.1. Tài khoản Quản trị viên (Admin)
- Lần khởi chạy đầu tiên, hệ thống **tự động sinh mật khẩu Admin ngẫu nhiên** (hiển thị để Admin lưu lại), đồng thời cho phép/nhắc nhở Admin **đổi sang mật khẩu mới** ngay sau khi đăng nhập.
- Chỉ Admin mới có quyền tạo mới, chỉnh sửa, khóa/mở khóa tài khoản nhân viên.

### 4.2. Tài khoản Nhân viên (Employee)
- **Đăng nhập:** Bằng `Số điện thoại (SĐT)` + `Mã PIN 4 số`.
- **Mặc định lần đầu:** Khi Admin tạo tài khoản nhân viên, mã PIN mặc định là **`0000`**.
- **Bắt buộc đổi mã PIN lần đầu:** Ngay khi nhân viên đăng nhập bằng mã PIN mặc định `0000`, hệ thống bắt buộc nhân viên đổi sang mã PIN 4 số mới (khác `0000`).
- **Chức năng Reset mã PIN bảo mật:**
  - Tại màn hình đăng nhập, nhân viên có thể chọn **"Quên / Reset mã PIN"** và nhập SĐT.
  - Hệ thống tạo ngẫu nhiên một **mã PIN 4 số mới** và lưu vào hệ thống **nhưng không hiển thị cho nhân viên**.
  - Thông báo nhân viên liên hệ Admin để lấy mã PIN mới.
  - Trên trang Quản trị, Admin nhìn thấy mã PIN ngẫu nhiên vừa được reset (kèm nút sao chép nhanh) để cung cấp lại cho nhân viên.

### 4.3. Hướng dẫn sử dụng bắt buộc lần đầu (Mandatory Onboarding)
- Khi nhân viên đăng nhập lần đầu tiên vào ứng dụng (sau khi đổi PIN), hệ thống hiển thị **Hướng dẫn sử dụng chi tiết từng bước** (4 bước: Điểm danh 6h, Tạo phiếu tăng ca & duyệt 60s, Công tạm tính & mốc thưởng 180h/220h, Bảo mật PIN & ký phiếu lương).
- **Ràng buộc nghiêm ngặt:** Không có nút đóng (`X`), không thể bấm ra ngoài để tắt, không thể dùng phím `ESC` để bỏ qua. Nhân viên **bắt buộc phải xem hết từng bước** và bấm **"Hoàn tất & Bắt đầu sử dụng"** ở bước cuối.

---

## 5. CHỨC NĂNG CHI TIẾT THEO PHÂN HỆ

### 5.1. Giao diện Nhân viên (Mobile App UI)
1. **Trang chủ (Home):**
   - Header hiển thị Logo Bối Store, tên nhân viên, thời gian thực.
   - Khu vực **Điểm danh Check-in** trực quan với vòng tròn tiến độ và đếm ngược tự động kết thúc ca sau 6 tiếng.
   - Thẻ **Công tạm tính tháng hiện tại:** Giờ làm chính, giờ tăng ca đã duyệt, thanh tiến độ thưởng 180h (+1tr) → 220h (+2tr), và tổng thu nhập tạm tính.
2. **Tăng ca (Overtime):**
   - Chọn nhanh số giờ tăng ca `1–8 tiếng`, hiển thị ngay tiền tăng ca ước tính (`× 35.000đ`).
   - Lịch sử phiếu tăng ca kèm bộ đếm ngược tự duyệt 60 giây.
3. **Phiếu lương (Payslip) — Bảo mật 2 lớp:**
   - Nhân viên **chỉ thấy phiếu lương sau khi Admin bấm "Phát phiếu lương"**.
   - Khi bấm mở phiếu lương, **bắt buộc nhập đúng mã PIN 4 số của nhân viên** trên bàn phím số bảo mật.
   - Hiển thị đầy đủ mẫu phiếu lương chính thức của **CÔNG TY TNHH MOTLAB VIETNAM** (Logo công ty, địa chỉ, Giám đốc Nguyễn Thế Hùng, SĐT, Gmail, chi tiết giờ công, tăng ca, thưởng, tổng thực lãnh).
   - **Xác nhận & Ký tên điện tử:** Nhân viên kiểm tra đúng lương, vẽ chữ ký trực tiếp trên màn hình cảm ứng (Canvas) và bấm xác nhận. Sau khi xác nhận, phiếu lương lưu vĩnh viễn **chữ ký nhân viên + dấu xác nhận** và hỗ trợ in/xuất PDF.
4. **Cá nhân (Profile):**
   - Đổi mã PIN 4 số, xem lại hướng dẫn sử dụng, đăng xuất.

### 5.2. Giao diện Quản trị viên (Admin Dashboard)
1. **Tổng quan (Dashboard):** Thống kê nhân sự, số người đang trong ca, phiếu tăng ca chờ duyệt/đã duyệt, tổng quỹ lương tạm tính trong tháng.
2. **Quản lý nhân viên:** Tạo tài khoản nhân viên mới (PIN mặc định `0000`), quản lý trạng thái, xem danh sách nhân viên vừa Reset PIN kèm mã PIN ngẫu nhiên mới để cấp lại.
3. **Chấm công & Phiếu tăng ca:** Theo dõi lịch sử check-in/check-out tự động 6h, theo dõi hàng đợi phiếu tăng ca tự duyệt 60s (có thể duyệt ngay hoặc từ chối).
4. **Kế toán & Tính lương tự động:**
   - Chọn tháng/năm → Tự động tổng hợp bảng công, tăng ca, thưởng 180h/220h và tổng lương từng nhân viên.
   - Xem trước mẫu phiếu lương chuẩn công ty MOTLAB VIETNAM.
   - Bấm **"Phát phiếu lương"** (từng người hoặc hàng loạt) để nhân viên nhìn thấy.
   - Theo dõi trạng thái nhân viên đã ký xác nhận đúng lương và xem chữ ký điện tử đã lưu.
5. **Cài đặt Admin:** Đổi mật khẩu Admin, xem thông tin pháp nhân công ty.

---

## 6. KIẾN TRÚC KỸ THUẬT ĐỀ XUẤT

- **Frontend:** React + TypeScript + Vite + Tailwind CSS, thiết kế Mobile-First (max-width mobile shell trên điện thoại, responsive layout trên desktop), hỗ trợ PWA.
- **Backend API:** Node.js + Express + lưu trữ JSON bền vững (hoặc SQLite/PostgreSQL), tích hợp tiến trình nền tự động check-out sau 6 tiếng và tự động duyệt phiếu tăng ca sau 60 giây.
- **Bảo mật:** Mã hóa/băm mật khẩu & PIN an toàn, phân quyền API theo vai trò (`ADMIN` / `EMPLOYEE`), xác thực PIN riêng khi mở phiếu lương.
