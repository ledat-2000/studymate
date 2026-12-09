# Nhật ký thay đổi (CHANGELOG)

## [1.0.0] - 2026-12-09 (Giai đoạn 4 – Hoàn thiện)
### Đã triển khai
- **Hồ sơ cá nhân & Hồ sơ thu gọn (`/profile`, `/profile/edit`):**
  - Trang **Hồ sơ cá nhân** (`/profile`): hiển thị đầy đủ thông tin tài khoản, ngày tham gia, thống kê thật (**tổng số buổi học**, **tổng thời gian học**, **bài kiểm tra đã hoàn thành**), danh sách môn đã chọn kèm số lần làm & nút làm lại/tìm bạn, bảng **Lịch sử kết quả kiểm tra** (bấm xem lại chi tiết bài làm), bảng **Lịch sử buổi học** (bấm xem lại bảng trắng & chat chỉ đọc tại `/history/:roomId`), và danh sách người dùng đã chặn (cho phép bỏ chặn).
  - Trang **Chỉnh sửa hồ sơ** (`/profile/edit`): chỉnh sửa họ tên, đối tượng, trường học (giữ nguyên Email và Tên tài khoản cố định); tính năng **Đổi ảnh đại diện** (`POST /api/users/me/avatar`) chấp nhận JPG/PNG/WEBP tối đa 2MB, tự động cắt vuông và nén còn **256×256** bằng `sharp`.
  - **Hồ sơ thu gọn** (`GET /api/users/:id/public`, modal trong tab Thành viên phòng học): chỉ hiển thị tên, ảnh đại diện, đối tượng, trường học, môn học và trình độ cho thành viên từng ghép chung phòng (tuyệt đối không lộ email hay lịch sử).
  - Cập nhật **Thanh điều hướng** (`Navbar`) bổ sung lối vào Hồ sơ cá nhân và cập nhật **Trang chủ** bổ sung khu vực **Buổi học gần đây** từ dữ liệu thật (`GET /api/users/me/sessions`).
- **Trang Quản trị đầy đủ (`/admin`):**
  - Tab **Tổng quan** (`GET /api/admin/stats`): hiển thị toàn bộ số liệu thật — tổng người dùng, tài khoản đang trực tuyến, số người đang tìm bạn theo từng môn học, phòng đang hoạt động, bài kiểm tra hôm nay (múi giờ `Asia/Ho_Chi_Minh`) và báo cáo chờ xử lý.
  - Tab **Người dùng** (`GET /api/admin/users`, `PATCH /api/admin/users/:id/lock`): tìm kiếm không dấu, lọc theo trạng thái, xem hồ sơ chi tiết, khóa/mở khóa tài khoản; tài khoản bị khóa bị đẩy ngay khỏi hàng đợi tìm bạn học, ngắt kết nối Socket.IO (`auth:locked`) và không thể đăng nhập.
  - Tab **Báo cáo vi phạm** (`GET /api/admin/reports`, `PATCH /api/admin/reports/:id/resolve`): xem chi tiết báo cáo kèm toàn bộ lịch sử chat của phòng học liên quan, đánh dấu đã xử lý và hỗ trợ khóa nhanh tài khoản vi phạm.
- **Tối ưu Responsive & Tài liệu:**
  - Rà soát và tinh chỉnh responsive trên cả 3 kích thước `375px`, `768px`, `1280px` (bao gồm sửa lỗi tràn ngang `Navbar` khi mở tài khoản Admin ở `768px`), kiểm thử thao tác vẽ cảm ứng (touch) trên màn hình điện thoại và rà sạch toàn bộ nút chức năng.
  - Hoàn thiện hướng dẫn sử dụng chi tiết và mục khắc phục sự cố trong `README.md`.

## [0.3.0] - 2026-12-09 (Giai đoạn 3 – Phòng học trực tuyến)
### Đã triển khai
- **Bảng trắng tương tác Excalidraw & Đồng bộ thời gian thực:**
  - Tích hợp `@excalidraw/excalidraw` giao diện tiếng Việt (`vi-VN`), đầy đủ công cụ vẽ tự do, tẩy, màu sắc, độ dày nét, đường thẳng, mũi tên, hình học và nhập văn bản.
  - Đồng bộ delta theo `version` phần tử (`board:update`, tần suất ~50ms) kết hợp `reconcileElements` giúp hai hay nhiều người vẽ cùng lúc không mất nét của nhau.
  - Hiển thị con trỏ chuột của các thành viên trong phòng (`board:pointer`) và giữ nguyên lịch sử hoàn tác (`Undo`) cục bộ.
  - Nút **Xóa toàn bộ bảng** có hộp thoại xác nhận, đồng bộ tức thì và tự ghi tin nhắn hệ thống `"X đã xóa toàn bộ bảng"` vào khung chat.
  - Tự động lưu nội dung bảng trắng xuống PostgreSQL định kỳ mỗi **10 giây** (khi có thay đổi) và ngay khi kết thúc buổi học; khôi phục đầy đủ bảng trắng khi tải lại trang (F5).
  - Nút **Tải ảnh bảng trắng (PNG)** qua `exportToBlob`.
- **Chèn công thức Toán MathJax & Chèn ảnh:**
  - Hộp thoại **Chèn công thức** hỗ trợ nhập LaTeX, xem trước SVG trực tiếp bằng `mathjax-full` và bảng ký hiệu nhanh (phân số, căn, mũ, chỉ số dưới, tích phân, tổng Σ, giới hạn, đạo hàm, vectơ, ma trận, hệ phương trình, chữ cái Hy Lạp, ký hiệu hóa học).
  - Lưu mã LaTeX gốc trong `customData` để thành viên **nhấp đúp trực tiếp** vào công thức trên bảng và chỉnh sửa lại.
  - Tải ảnh lên bảng trắng (`POST /api/rooms/:id/files`, hỗ trợ JPG/PNG/WEBP tối đa 5MB, nén tối ưu bằng `sharp`, lưu bảng `BoardFile`) đồng bộ cho mọi thành viên.
- **Khung Trò chuyện (Chat) & Vòng đời phòng học:**
  - Chat realtime (`chat:send`, tải 100 tin nhắn gần nhất), hiển thị `"… đang nhập"`, hỗ trợ công thức KaTeX `$...$` / `$$...$$`, tự động nhận dạng đường link, nút gửi chuẩn cho bộ gõ tiếng Việt IME.
  - Bảo vệ trò chuyện: giới hạn tối đa 1000 ký tự, chống spam tối đa **5 tin / 3 giây**, lọc từ ngữ thô tục (thay bằng `***`) và làm sạch thẻ HTML/script.
  - Vòng đời phòng học tự động: người dùng mất kết nối quá 5 phút bị tính rời phòng; tất cả thành viên rời hoặc không có ai trực tuyến trong 30 phút sẽ tự động kết thúc buổi học; người đã rời không thể vào lại phòng.
- **Trang Tổng kết, Chế độ chỉ đọc & An toàn người dùng:**
  - Trang **Tổng kết buổi học** (`/rooms/:roomId/summary`): hiển thị môn học, thời lượng thực tế, danh sách thành viên, nút tải ảnh bảng trắng PNG, xem lại buổi học và **Báo cáo thành viên** (`POST /api/reports`).
  - Trang **Xem lại buổi học** (`/history/:roomId`) và phòng đã kết thúc chạy ở chế độ chỉ đọc (không cho sửa bảng hay gửi chat mới).
  - Giao diện phòng học thích ứng đầy đủ trên máy tính (cột phải 2 tab *Trò chuyện* / *Thành viên*) và điện thoại (`<dialog>` ngăn kéo trượt kèm chấm báo tin nhắn chưa đọc).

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
