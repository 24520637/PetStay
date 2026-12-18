# 03 · Kiến trúc và dữ liệu

## Quyết định kỹ thuật

Dùng modular monolith. Một repo npm workspaces, hai tiến trình khi phát triển. React + TypeScript + Vite, React Router, TanStack Query, React Hook Form và Zod. API Node.js 24 LTS trở lên + Express + TypeScript, SQLite tích hợp qua node:sqlite, SQL tham số hóa. Dùng Vitest, Supertest, Playwright. Chọn bản tương thích khi cài và commit lockfile. Không cần Docker hay tài khoản cloud. Môi trường trình diễn một máy, một tiến trình ghi. Khi cần nhiều máy chủ, thiết kế lại khóa lịch và migration cho PostgreSQL.

```mermaid
flowchart TD
  U[Trình duyệt] --> W[React SPA]
  W -->|JSON cùng nguồn| H[Express và xác thực]
  H --> C[Controller kiểm dữ liệu]
  C --> S[Dịch vụ nghiệp vụ]
  J[Tác vụ mỗi phút] --> S
  S --> R[Repository SQL]
  R --> D[(SQLite)]
```

- apps/web/src gồm app, routes, features, components, theme. Mỗi feature giữ query, mutation, màn hình và test tương ứng. Dev proxy /api sang Express. Production demo phục vụ dist và API cùng nguồn, route SPA fallback sau /api.
- apps/api/src giữ app và xác thực, module Booking và module Operations, lớp truy cập DB, đồng hồ và lệnh CLI. Không tính tiền trong controller. packages/contracts dùng chung schema đầu vào, DTO, mã lỗi. Không gửi hàng dữ liệu thô ra client.
- Module Identity sở hữu users và sessions. Pets sở hữu pets. Inventory quản lý room_types, rooms. Booking quản lý bookings, stays và điều phối transaction nhận/trả. Care quản lý tasks, care_logs, incidents. Extras quản lý services và requests. Billing sở hữu payments, invoices, invoice_lines. Audit ghi audit và replay. Reports chỉ đọc.
- Booking gọi Care để sinh việc, Billing để chốt tiền và Inventory để đổi phòng trong cùng kết nối. Không vòng gọi ngược. Sau mutation làm mới chi tiết, lịch và danh sách liên quan. Poll 30 giây khi mở hàng đợi, tải lại khi tab được kích hoạt. Đồng hồ đếm ngược dùng serverNow.

## Ánh xạ phân tích Boundary – Control – Entity

| UC | Boundary | Control và operation | Entity trọng tâm |
|---|---|---|---|
| 01,14 | LoginForm, StaffTable | AuthService.login, AccountService.disable | User, Session, Audit |
| 02 | PetEditor | PetService.save | Pet |
| 03,04 | RoomSearch, ReviewDrawer | BookingService.quote, submit, approve | Booking, Pet, RoomType, Room |
| 05,06 | DepositPanel, CancelDialog | BillingService.deposit, BookingService.cancel | Payment, Booking |
| 07,11 | IntakeForm, ExtendDialog | StayService.checkIn, extend | Stay, Room, Task |
| 08,10 | ShiftBoard, Journal, IncidentForm | CareService.assign, complete, resolve | Task, CareLog, Incident |
| 09 | ServiceMenu, ServiceQueue | ExtraService.request, dispatch, complete | Service, Request |
| 12 | CheckoutSheet | StayService.checkOut, BillingService.issue | Invoice, InvoiceLine, Payment |
| 13 | InventoryGrid, ReportView | InventoryService.maintain, ReportService.summarize | Room, RoomType, Service, Payment |

## Từ điển dữ liệu và tính nhất quán

db/schema.sql là DDL khởi tạo, chứa tên cột, kiểu, khóa, CHECK, trigger và index. Mỗi kết nối bật foreign_keys, busy_timeout 5000ms và dùng WAL trên ổ cục bộ. Tiền nguyên đồng, gram nguyên, ngày ISO YYYY-MM-DD đã validate bằng ứng dụng, timestamp nguyên giây UTC. Các cờ 0/1. pet_snapshot JSON gồm name, species, grams, feeding, notes, emergencyPhone. details là JSON tối thiểu, actor_id rỗng cho tác vụ hệ thống. replay lưu kết quả tối thiểu theo actor và key. Không lưu cookie vào đây.

- Mọi lệnh ghi bắt đầu BEGIN IMMEDIATE. Kiểm quyền, khóa replay và dấu vân tay method + path + payload chuẩn hóa. Lặp đúng nội dung trả kết quả trước, khác nội dung trả 409. Dọn hạn trong transaction riêng trước lệnh, đọc lại giờ và kiểm trạng thái khi đã lấy khóa. Không gọi mạng khi giữ khóa.
- Đọc bản ghi và so expectedVersion với bookings.version, kiểm BR, ghi dữ liệu con và tăng version một lần cho mỗi mutation ảnh hưởng đơn, kể cả dịch vụ và công việc. Ghi audit và replay thành công rồi COMMIT. Lỗi ROLLBACK. Trigger chặn giao lịch cả INSERT và UPDATE. Khi SQLITE_BUSY trả 503 cho thử lại cùng khóa.
- Phép tính đêm theo lịch, không lấy thời điểm check-in trừ check-out. Lấy riêng tổng dịch vụ và tổng tiền theo booking rồi mới join, tránh nhân đôi số tiền. Giá và nhãn lịch sử lấy từ snapshot. Khi hủy hoặc hết hạn giữ room_id để truy vết, không dùng room_id đơn thuần để đếm phòng.
- Cookie phiên ngẫu nhiên HttpOnly, SameSite=Lax, Secure khi HTTPS, hết sau 8h, chỉ lưu hash token. Xác minh Origin và CSRF token cho ghi từ trình duyệt. Hash mật khẩu bằng thư viện Argon2id. Giới hạn thử login, không đưa bí mật vào repo. Kiểm vai trò và sở hữu trên server cho từng câu truy vấn, trả 404 với bản ghi ngoài phạm vi. Render text thuần. Sao lưu ngoài thư mục public.
- Mọi ràng buộc chưa có trong DDL như chuyển trạng thái, quyền, hạn, tính giá, ngày hợp lệ, việc chưa xong và nội dung snapshot do service kiểm. Không coi DDL là toàn bộ backend.

Migration 002 lưu nhãn loại phòng lúc đặt và cho phép đổi loại của phòng sau khi các đơn liên quan kết thúc. Trigger SQLite tiếp tục ràng buộc loại phòng trong lịch đang chiếm chỗ. Đồng hồ demo chỉ điều khiển nghiệp vụ lưu trú. Hạn phiên dùng giờ thực.

Migration 003 thêm zones và rooms.zone_id. Khu lưu trú thể hiện vị trí thực tế trong cơ sở. Loại phòng giữ loài, cân nặng và giá. Seed gán các phòng mẫu chưa có khu.
