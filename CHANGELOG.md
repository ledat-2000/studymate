# Nhật ký thay đổi (CHANGELOG)

## [0.1.0] - 2026-12-08 (Giai đoạn 1 – Nền tảng)
### Đã triển khai
- **Hạ tầng & Cơ sở dữ liệu:**
  - Khởi tạo monorepo npm workspaces (`client/` + `server/`), lệnh chạy gộp `npm run dev`, `docker-compose.yml` (PostgreSQL 16) và `.env.example`.
  - Thiết kế `server/prisma/schema.prisma` với đầy đủ 12 bảng dữ liệu, enum và chỉ mục tối ưu truy vấn; tạo migration khởi tạo.
- **Xác thực & Tài khoản:**
  - Đăng ký (kiểm tra Zod đầy đủ theo quy chuẩn, bcrypt cost 12, đồng ý Quy tắc cộng đồng), tự động đăng nhập sau đăng ký.
  - Đăng nhập bằng email hoặc tên tài khoản, tùy chọn ghi nhớ đăng nhập (cookie `httpOnly` 30 ngày / 1 ngày), giới hạn tần suất 10 lần / 15 phút / IP.
  - Quên mật khẩu & Đặt lại mật khẩu (token băm SHA-256, hiệu lực 30 phút, dùng 1 lần; gửi SMTP hoặc in liên kết ra console khi chưa cấu hình SMTP).
  - Đổi mật khẩu (yêu cầu mật khẩu hiện tại), trang Quy tắc cộng đồng.
- **Danh mục môn học:**
  - Seed 26 môn học (17 Đại cương đại học, 6 Phổ thông lớp 12, 3 Ngoại ngữ) và tài khoản ADMIN từ biến môi trường.
  - Trang Danh mục môn học phân nhóm rõ ràng, tìm kiếm không phân biệt dấu và hoa thường, chọn/bỏ chọn môn, ẩn các môn chưa đủ câu hỏi đã duyệt.
- **Hệ thống kiểm tra đầu vào & Xếp loại:**
  - Rút ngẫu nhiên câu hỏi `PUBLISHED` theo từng mức độ, xáo trộn câu hỏi và lựa chọn.
  - Hỗ trợ 4 loại câu hỏi: `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `TRUE_FALSE`, `NUMERIC` (kèm sai số cho phép) và hiển thị công thức toán KaTeX.
  - Đồng hồ đếm ngược đồng bộ giờ server, thanh tiến độ, nhảy câu nhanh, đánh dấu xem lại, tự động lưu đáp án mỗi lần chọn (F5 không mất bài), hộp xác nhận nộp bài, tự nộp khi hết giờ.
  - Chống gian lận: tuyệt đối không trả đáp án đúng xuống trình duyệt trước khi nộp; từ chối cập nhật sau hạn quá 30 giây và chấm theo đáp án đã lưu; chặn làm lại trong thời gian chờ 30 phút.
  - Tính điểm thang 100 theo trọng số mức độ (1/2/3/4), xếp loại trình độ, thống kê theo mức và xem lại bài làm kèm lời giải.
- **Quản trị môn học & Ngân hàng câu hỏi (`/admin`):**
  - Thêm/sửa/bật/tắt môn học và cấu hình số câu, thời gian làm bài, thời gian chờ.
  - Thêm/sửa/nhân bản/duyệt/ẩn/xóa câu hỏi kèm khung xem trước công thức LaTeX trực tiếp.
  - Tải file Excel mẫu, nhập câu hỏi hàng loạt từ Excel (báo chi tiết từng dòng lỗi nếu dữ liệu không hợp lệ) và xuất Excel.
- **Dữ liệu mẫu:**
  - Biên soạn đầy đủ 26 bộ câu hỏi JSON (32 câu/môn, 8 câu/mức độ) phục vụ seed.
