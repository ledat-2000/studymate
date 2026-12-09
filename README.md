# StudyMate – Learn Together, Grow Together

Nền tảng kết nối bạn học cùng môn, cùng trình độ thông qua bài kiểm tra đánh giá đầu vào và phòng học trực tuyến có bảng trắng tương tác.

---

## Mục lục
1. [Yêu cầu hệ thống & Cài đặt Node.js 20 LTS](#1-cài-đặt-nodejs-20-lts)
2. [Chuẩn bị cơ sở dữ liệu PostgreSQL 16](#2-chuẩn-bị-cơ-sở-dữ-liệu-postgresql-16)
3. [Cấu hình biến môi trường (.env)](#3-cấu-hình-biến-môi-trường-env)
4. [Tải mã nguồn, cài đặt thư viện, tạo bảng và chạy ứng dụng](#4-tải-mã-nguồn-cài-đặt-thư-viện-tạo-bảng-và-chạy-ứng-dụng)
5. [Truy cập website và tài khoản quản trị](#5-truy-cập-website-và-tài-khoản-quản-trị)
6. [Thử nghiệm nhiều tài khoản (Demo Seed)](#6-thử-nghiệm-nhiều-tài-khoản-demo-seed)
7. [Cấu hình gửi Email bằng Gmail (Mật khẩu ứng dụng)](#7-cấu-hình-gửi-email-bằng-gmail-mật-khẩu-ứng-dụng)
8. [Cách thêm câu hỏi mới vào ngân hàng đề](#8-cách-thêm-câu-hỏi-mới-vào-ngân-hàng-đề)
9. [Lỗi thường gặp và cách khắc phục](#9-lỗi-thường-gặp-và-cách-khắc-phục)
10. [Đưa StudyMate lên mạng 1-click trên Render (chạy ổn định 30 ngày cho chấm bài)](#10-đưa-studymate-lên-mạng-1-click-trên-render-chạy-ổn-định-30-ngày-cho-chấm-bài)

---

## 1. Cài đặt Node.js 20 LTS

### Trên Windows
1. Truy cập trang chủ chính thức: [https://nodejs.org](https://nodejs.org)
2. Chọn nút tải phiên bản **20 LTS** (hoặc 22 LTS) dành cho Windows (`.msi`).
3. Mở file vừa tải và bấm **Next** liên tục cho đến khi cài xong.
4. Mở **Command Prompt** (nhấn phím `Windows`, gõ `cmd` rồi nhấn `Enter`) và gõ:
   ```bat
   node -v
   npm -v
   ```
   Nếu thấy hiện `v20.x.x` (hoặc `v22.x.x`) và `10.x.x` là đã cài thành công.

### Ghi chú cho macOS
- Bạn có thể tải file cài đặt `.pkg` từ [https://nodejs.org](https://nodejs.org) hoặc cài qua Homebrew (`brew install node@20`). Kiểm tra bằng `node -v` trong **Terminal**.

---

## 2. Chuẩn bị cơ sở dữ liệu PostgreSQL 16

Bạn chỉ cần chọn **1 trong 2 cách** dưới đây:

### Cách 1 (Dễ nhất, không cần cài Docker): Dùng PostgreSQL miễn phí trên Neon
1. Truy cập [https://neon.tech](https://neon.tech) và đăng ký tài khoản miễn phí (có thể dùng Google hoặc GitHub).
2. Bấm **Create Project**, đặt tên dự án (ví dụ `studymate`), chọn **Postgres version: 16**, chọn khu vực gần nhất (ví dụ **Singapore** `ap-southeast-1`) rồi bấm **Create**.
3. Tại màn hình chính của dự án (**Dashboard**), tìm mục **Connection string** (hoặc nút **Connect**).
4. Sao chép chuỗi kết nối có dạng:
   ```text
   postgresql://neondb_owner:matkhau@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
5. Dán chuỗi này vào biến `DATABASE_URL` trong file `.env` ở bước 3.

> *(Bạn cũng có thể dùng Supabase tương tự: tạo project miễn phí → **Project Settings** → **Database** → copy **Connection string (URI)**.)*

### Cách 2: Chạy PostgreSQL 16 trên máy bằng Docker Desktop
1. Cài đặt **Docker Desktop** từ [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/) và mở ứng dụng Docker Desktop lên (đợi biểu tượng cá voi ở thanh hệ thống báo **Running**).
2. Mở cửa sổ dòng lệnh tại thư mục `studymate/` và chạy:
   ```bash
   docker compose up -d
   ```
3. Kiểm tra trạng thái container:
   ```bash
   docker compose ps
   ```
   Khi thấy `studymate-postgres` ở trạng thái `healthy` là cơ sở dữ liệu đã sẵn sàng. Khi dùng Cách 2, bạn giữ nguyên giá trị `DATABASE_URL` mặc định trong `.env.example`.

---

## 3. Cấu hình biến môi trường (`.env`)

Sao chép file `.env.example` thành `.env` tại thư mục gốc `studymate/`:

- **Windows (Command Prompt):**
  ```bat
  copy .env.example .env
  ```
- **macOS / Linux / Git Bash:**
  ```bash
  cp .env.example .env
  ```

Mở file `.env` bằng Notepad (hoặc VS Code) và kiểm tra các biến sau:

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL 16 (lấy từ Neon ở Cách 1 hoặc giữ nguyên nếu dùng Docker ở Cách 2). |
| `JWT_SECRET` | Chuỗi bí mật ký mã đăng nhập JWT (tối thiểu 16 ký tự; nên đặt chuỗi ngẫu nhiên dài khi chạy thực tế). |
| `CLIENT_URL` | Địa chỉ giao diện web (mặc định `http://localhost:5173`). |
| `SERVER_PORT` | Cổng chạy máy chủ backend (mặc định `4000`). |
| `ADMIN_EMAIL` | Email của tài khoản Quản trị viên (ADMIN) tạo tự động khi seed. |
| `ADMIN_PASSWORD` | Mật khẩu của tài khoản Quản trị viên. |
| `SMTP_HOST` | Máy chủ gửi mail SMTP (ví dụ `smtp.gmail.com`). Để trống nếu chỉ thử nghiệm cục bộ. |
| `SMTP_PORT` | Cổng SMTP (thường là `587` cho TLS hoặc `465` cho SSL). |
| `SMTP_USER` | Tài khoản email dùng để gửi mail. |
| `SMTP_PASS` | Mật khẩu ứng dụng email. |
| `MAIL_FROM` | Tên và địa chỉ người gửi hiển thị trong email. |
| `GROUP_WAIT_SECONDS` | Số giây tối thiểu chờ ghép nhóm 3 người trước khi ghép phòng 2 người (mặc định `60`). |

> **Lưu ý quan trọng về Quên mật khẩu khi chưa cấu hình SMTP:**  
> Nếu bạn để trống `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, chức năng "Quên mật khẩu" vẫn hoạt động bình thường cho mục đích thử nghiệm: **liên kết đặt lại mật khẩu sẽ được in trực tiếp ra cửa sổ dòng lệnh (terminal/console) đang chạy server**.

---

## 4. Tải mã nguồn, cài đặt thư viện, tạo bảng và chạy ứng dụng

Nếu bạn mới tải dự án từ GitHub, mở cửa sổ dòng lệnh và chạy:

```bash
git clone https://github.com/ledat-2000/studymate.git
cd studymate
```

*(Sau đó thực hiện bước 3 để tạo file `.env` từ `.env.example`.)*

Tại thư mục `studymate/`, chạy lần lượt 4 lệnh sau:

```bash
npm install
npm run db:migrate
npm run seed
npm run dev
```

Giải thích:
- `npm install`: Cài toàn bộ thư viện cho cả `client` và `server`.
- `npm run db:migrate`: Tạo các bảng dữ liệu trong PostgreSQL theo `schema.prisma`.
- `npm run seed`: Tạo tài khoản ADMIN, 26 môn học ban đầu và nạp ngân hàng câu hỏi mẫu từ `server/prisma/seed/questions/`.
- `npm run dev`: Khởi chạy đồng thời Backend (`http://localhost:4000`) và Frontend (`http://localhost:5173`).

---

## 5. Truy cập website và tài khoản quản trị

1. Mở trình duyệt và truy cập: **[http://localhost:5173](http://localhost:5173)**
2. Bạn có thể tự đăng ký tài khoản người dùng mới tại trang `/register`, chọn môn, làm bài kiểm tra, tìm bạn học tại `/find-mate`, học trực tuyến và quản lý lịch sử/ảnh đại diện tại `/profile`.
3. Để vào khu vực Quản trị (`/admin`), đăng nhập bằng tài khoản ADMIN đã cấu hình trong `.env` (mặc định `admin@studymate.vn` / `Admin@StudyMate2026`) để xem số liệu thật (**Tổng quan**), quản lý **Môn học**, **Ngân hàng câu hỏi**, **Người dùng** (khóa/mở khóa) và xử lý **Báo cáo vi phạm**.

---

## 6. Thử nghiệm nhiều tài khoản (Demo Seed)

Để kiểm thử với nhiều tài khoản có sẵn điểm Giải tích 1 (`60, 70, 75, 78, 82, 88`), bạn có thể chạy:

```bash
npm run seed:demo
```

Lệnh này tạo 6 tài khoản thử nghiệm `demo1` … `demo6` (email `demo1@studymate.test` … `demo6@studymate.test`, mật khẩu chung `Demo@1234`, tên có tiền tố `[Thử nghiệm]`) kèm sẵn kết quả Giải tích 1 (`60, 70, 75, 78, 82, 88`).  
Để thử nghiệm ghép bạn học theo thời gian thực:
1. Mở nhiều trình duyệt hoặc cửa sổ khác nhau (ví dụ: **Chrome**, **Edge**, và **Cửa sổ ẩn danh**).
2. Đăng nhập mỗi cửa sổ bằng một tài khoản (`demo2`, `demo3`, `demo4`, `demo5`…).
3. Vào trang **Tìm bạn học** (`/find-mate`), chọn môn **Giải tích 1**, chọn **Học 1-1** hoặc **Học nhóm (2–3 người)** rồi bấm **Bắt đầu tìm kiếm**.
4. Hệ thống sẽ ghép những người có chênh lệch điểm ≤ 10 điểm và đưa vào phòng học sau 5 giây.
5. Trong phòng học (`/rooms/:roomId`), các tài khoản có thể vẽ đồng thời trên bảng trắng Excalidraw, bấm **Chèn công thức** (nhấp đúp vào công thức đã chèn để sửa lại), tải ảnh lên bảng (`Chèn ảnh`), trò chuyện realtime kèm công thức `$...$`, hoặc bấm **Kết thúc buổi học** để chuyển sang trang **Tổng kết** và **Xem lại buổi học** (`/history/:roomId`) ở chế độ chỉ đọc.

Khi muốn xóa sạch toàn bộ tài khoản thử nghiệm này:
```bash
npm run seed:demo:clear
```

> **Cảnh báo:** Không chạy `npm run seed:demo` trên môi trường vận hành thật.

---

## 7. Cấu hình gửi Email bằng Gmail (Mật khẩu ứng dụng)

Nếu muốn hệ thống gửi email thật khi người dùng quên mật khẩu:
1. Bật **Xác minh 2 bước (2-Step Verification)** cho tài khoản Google tại [myaccount.google.com/security](https://myaccount.google.com/security).
2. Vào mục **Mật khẩu ứng dụng (App passwords)** (tìm trong thanh tìm kiếm tài khoản Google), tạo một mật khẩu ứng dụng mới cho ứng dụng "StudyMate" và sao chép chuỗi 16 ký tự.
3. Điền vào `.env`:
   ```env
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT=587
   SMTP_USER="email_cua_ban@gmail.com"
   SMTP_PASS="16_ky_tu_mat_khau_ung_dung"
   MAIL_FROM="StudyMate <email_cua_ban@gmail.com>"
   ```
4. Khởi động lại `npm run dev`.

---

## 8. Cách thêm câu hỏi mới vào ngân hàng đề

### Cách A: Thêm trực tiếp trên trang Quản trị (`/admin`)
1. Đăng nhập bằng tài khoản ADMIN và vào mục **Quản trị**.
2. Chọn tab **Ngân hàng câu hỏi** → bấm **Thêm câu hỏi**.
3. Nhập nội dung (hỗ trợ Markdown và LaTeX `$...$`), xem trước công thức trực tiếp ở khung bên phải, chọn mức độ và trạng thái (`Đã duyệt` để dùng ngay trong đề kiểm tra).

### Cách B: Nhập hàng loạt từ file Excel (`.xlsx`)
1. Tại tab **Ngân hàng câu hỏi**, bấm **Tải mẫu Excel** để tải file `studymate_mau_cau_hoi.xlsx` (gồm sheet `CauHoi` và sheet `HuongDan`).
2. Điền các câu hỏi theo đúng cột (`ma_mon`, `muc_do`, `loai_cau_hoi`, `noi_dung`, `lua_chon_a`…`d`, `dap_an_dung`, `sai_so`, `loi_giai`, `chu_de`, `trang_thai`, `nguon`).
3. Bấm **Nhập từ Excel** và tải file lên. Nếu có dòng nào sai định dạng, hệ thống sẽ báo chính xác số dòng và lỗi cụ thể để bạn sửa lại.

### Cách C: Nạp từ file JSON (dành cho bộ dữ liệu seed)
1. Thêm câu hỏi vào file `server/prisma/seed/questions/<MÃ_MÔN>.json` (ví dụ `GT1.json`).
2. Chạy lại `npm run seed` (hệ thống tự bỏ qua các câu đã tồn tại và chỉ thêm câu mới).

---

## 9. Lỗi thường gặp và cách khắc phục

- **Lỗi `Can't reach database server at localhost:5432` hoặc lỗi kết nối `DATABASE_URL`:**
  - Nếu dùng Docker: kiểm tra Docker Desktop đã mở chưa và chạy lại `docker compose up -d`.
  - Nếu dùng Neon/Supabase: kiểm tra lại chuỗi `DATABASE_URL` trong `.env` xem đã đúng mật khẩu và có `?sslmode=require` chưa.
- **Lỗi `relation "..." does not exist` hoặc `P2021`:**
  - Bạn quên chạy tạo bảng. Hãy chạy `npm run db:migrate` rồi chạy `npm run seed`.
- **Lỗi `EADDRINUSE: address already in use :::4000` hoặc cổng `5173` bị chiếm:**
  - Có một tiến trình Node khác đang chạy cổng 4000 hoặc 5173. Tắt tiến trình cũ hoặc đổi `SERVER_PORT` trong `.env`.
- **Môn học mới thêm không hiển thị với người dùng thường:**
  - Theo quy định, môn học chỉ hiện với người dùng thường khi đang bật (`isActive = true`) và có đủ số câu ở trạng thái **Đã duyệt (`PUBLISHED`)** ở cả 4 mức độ (mặc định tối thiểu 5 câu/mức).
- **Quên mật khẩu trên máy cá nhân không thấy email về:**
  - Kiểm tra xem bạn đã cấu hình `SMTP_*` trong `.env` chưa. Nếu chưa cấu hình, hãy xem link đặt lại mật khẩu được in trực tiếp trong cửa sổ chạy lệnh `npm run dev` (dòng `API`).
- **Tài khoản báo bị khóa khi đăng nhập hoặc đang tìm bạn thì bị thoát:**
  - Quản trị viên có thể khóa tài khoản vi phạm tại `/admin` (tab **Người dùng** hoặc **Báo cáo vi phạm**). Hệ thống sẽ đẩy tài khoản khỏi hàng đợi và từ chối đăng nhập cho đến khi được mở khóa lại.
- **Không tải được ảnh đại diện hoặc ảnh chèn lên bảng trắng:**
  - Hệ thống chỉ chấp nhận tệp JPG, PNG, WEBP với dung lượng tối đa **2MB** cho ảnh đại diện và **5MB** cho ảnh trên bảng trắng (lưu trong `server/uploads/`).

---

## 10. Đưa StudyMate lên mạng 1-click trên Render (chạy ổn định 30 ngày cho chấm bài)

Dự án đã gộp sẵn cả Web Service lẫn PostgreSQL 16 vào cùng file [render.yaml](render.yaml) (không cần đăng ký database ngoài):

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ledat-2000/studymate)

1. Bấm thẳng đường dẫn **Deploy to Render** ở trên (hoặc mở `https://render.com/deploy?repo=https://github.com/ledat-2000/studymate`), đăng nhập bằng tài khoản GitHub.
2. Đặt **`ADMIN_PASSWORD`** (mật khẩu quản trị viên tối thiểu 8 ký tự; email admin mặc định là `admin@studymate.vn`) rồi bấm **Apply**.
3. Chờ 3–5 phút để Render tự tạo PostgreSQL Free (dùng miễn phí **30 ngày**), build mã nguồn, tạo bảng DB, nạp 26 môn học + bộ câu hỏi và mở đường link **`https://studymate-hust.onrender.com`**.

> **Mẹo chống ngủ cho gói Free (tùy chọn):** Render Free tự ngủ sau 15 phút vắng người (lượt mở lại đầu tiên chờ ~50 giây). Nếu muốn giảng viên mở vào nhanh ngay tức thì, bạn chỉ cần dán link `https://studymate-hust.onrender.com/api/health` vào dịch vụ ping miễn phí như [cron-job.org](https://cron-job.org) (chu kỳ 10 phút/lần).
>
> **Lưu ý dự phòng:** Nếu màn hình Blueprint hỏi xác minh thẻ ngân hàng trên tài khoản mới, bạn chỉ cần tạo thủ công ngay trên Dashboard Render (không bao giờ đòi thẻ): vào **New + → PostgreSQL (Free, Singapore)** → rồi vào **New + → Web Service** chọn kho `ledat-2000/studymate`, đặt Name `studymate-hust`, Build Command `npm install --include=dev && npm run build`, Start Command `npm run db:migrate:deploy && npm run seed && npm start`, rồi dán **Internal Database URL** vào biến `DATABASE_URL` cùng `JWT_SECRET` và `ADMIN_PASSWORD`. Nếu muốn chạy quá 30 ngày sau khi nộp bài, chỉ cần thay `DATABASE_URL` bằng chuỗi PostgreSQL miễn phí của [Neon](https://neon.tech) (tắt Connection pooling).
