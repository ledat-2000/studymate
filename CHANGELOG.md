# Nhật ký thay đổi (CHANGELOG)

## [0.2.0] - 2026-12-08 (Giai đoạn 2 – Ghép bạn học)
### Đã triển khai
- **Socket.IO & Trạng thái người dùng:**
  - Tích hợp Socket.IO xác thực bằng JWT trong cookie `httpOnly` ngay khi kết nối (`server/src/socket/index.ts`).
  - Xây dựng máy trạng thái in-memory (`OFFLINE`, `IDLE`, `SEARCHING`, `MATCHED`, `IN_ROOM`) hỗ trợ mở nhiều tab đồng thời, giữ chỗ hàng đợi **15 giây** khi đóng toàn bộ tab và tự giải phóng nếu quá hạn (`presence.service.ts`).
- **Thuật toán ghép bạn học tự động (`matching.service.ts`):**
  - Hàng đợi phân tách theo `(subjectId, mode)` bảo vệ bằng khóa tuần tự (`mutex`) chống ghép trùng khi nhiều người bấm tìm cùng lúc.
  - Thực thi đầy đủ quy tắc ghép: chênh lệch điểm ≤ 10 điểm (thang 100), chọn ngẫu nhiên trong tập phù hợp, không ghép người đang ở phòng khác, không ghép 2 người đã chặn nhau, và tách riêng nhóm **Học sinh THPT** (chỉ ghép với nhau).
  - Hỗ trợ **Học 1-1** và **Học nhóm (2–3 người)** với vòng quét định kỳ mỗi **5 giây** tự động ghép phòng 2 người nếu đã chờ ≥ `GROUP_WAIT_SECONDS` (mặc định 60 giây).
- **Giao diện Tìm bạn học & Phòng học cơ bản:**
  - Trang **Tìm bạn học** (`/find-mate`): hiển thị môn đã chọn & điểm kiểm tra tự động, môn chưa kiểm tra hiển thị mờ kèm nút làm bài, bộ lọc 1-1/Nhóm, bộ đếm thời gian chờ và số người đang tìm thật.
  - Thanh trạng thái tìm kiếm toàn cục ở đầu trang (`SearchStatusBanner`) khi người dùng chuyển sang trang khác trong lúc chờ.
  - Màn hình ghép thành công (`MatchFoundOverlay`): âm thanh thông báo nhẹ, nhấp nháy tiêu đề tab *"Đã tìm thấy bạn học!"*, danh sách thành viên (ẩn email), đếm ngược 5 giây tự động vào phòng và nút *"Vào phòng ngay"*.
  - Nền tảng phòng học (`/rooms/:roomId`) với kiểm tra quyền truy cập thành viên, hiển thị trạng thái trực tuyến/mất kết nối/đã rời, rời phòng và kết thúc buổi học.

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
