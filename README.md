# PetStay

Website quản lý khách sạn chó mèo cho một cơ sở. Giao diện có tiếng Việt và tiếng Anh, với năm vai trò dùng tài khoản riêng. API Express và SQLite lưu hồ sơ, kỳ ở, chăm sóc, giao dịch mô phỏng và biên nhận. Dùng nút EN hoặc VI trên thanh điều hướng để đổi ngôn ngữ.


## Bàn giao bằng Docker

Giải nén ZIP hoặc clone repo. Cần Docker Desktop hoặc Docker Engine có Compose. Từ PowerShell tại thư mục gốc, chọn mật khẩu riêng cho tài khoản demo và chạy:

```powershell
$env:DEMO_MODE = '1'
$env:DEMO_PASSWORD = Read-Host 'Nhập mật khẩu demo từ 10 đến 128 ký tự'
docker compose build
docker compose run --rm petstay npm run db:seed
docker compose up -d
```

Mở [PetStay trong Docker](http://127.0.0.1:3003). Compose chỉ công bố cổng trên máy cục bộ và lưu SQLite vào volume `petstay-data`. Dùng biến `PETSTAY_PORT` để chọn cổng khác. Có thể lưu các biến này trong `.env` của bản chạy để dùng lại. Dùng `docker compose down` để dừng và giữ dữ liệu. Nếu cần làm mới demo sang ngày khác, dừng dịch vụ rồi chạy:

```powershell
docker compose down
$env:DEMO_PASSWORD = Read-Host 'Nhập mật khẩu demo từ 10 đến 128 ký tự'
docker compose run --rm petstay npm run db:reset-demo -- --confirm-demo-reset
docker compose up -d
```

ZIP gồm mã nguồn, lockfile, tài liệu, migration, seed, kiểm thử và cấu hình Docker. Dùng lệnh Windows bên dưới nếu muốn chạy trực tiếp bằng Node.js.

## Chạy trên Windows PowerShell

Cần Node.js 24 LTS trở lên và npm. Tại thư mục gốc của bản clone, chạy các lệnh sau. Bước nhập mật khẩu dùng để băm và tạo tài khoản demo trong SQLite.

```powershell
npm.cmd ci
Copy-Item .env.example .env
$env:DEMO_MODE = '1'
$env:DEMO_PASSWORD = Read-Host 'Nhập mật khẩu demo từ 10 đến 128 ký tự'
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Mở [PetStay ở chế độ phát triển](http://127.0.0.1:5173). Hai tiến trình dùng cùng API qua Vite proxy. Để chạy bản build cùng nguồn với API, dừng chế độ phát triển và chạy `npm.cmd run build` rồi `npm.cmd start`. Mở [PetStay từ Express](http://127.0.0.1:3001). Cả hai chỉ lắng nghe tại loopback.

`DEMO_MODE=1` chọn `DEMO_DB_PATH` và cố định giờ nghiệp vụ ở 14:30 giờ Việt Nam, theo ngày khởi động. Phiên đăng nhập hết hạn sau tám giờ thực. Chạy `$env:DEMO_MODE='0'` để dùng `DB_PATH` và đồng hồ thực. Sau đó chạy migration để khởi tạo file chính. Có thể lưu cấu hình demo trong `.env` để giữ lựa chọn cho lần khởi động tiếp theo. Danh mục và tài khoản seed được giữ nguyên khi seed lại trong ngày. Mật khẩu đã seed chỉ thay đổi khi tạo DB mới hoặc tạo tài khoản mới.

## Quy mô phòng mẫu

Danh mục seed có 20 phòng cho một cơ sở, chia thành 6 khu. Khu Mây (M01–M04) và Khu Vườn (M05–M08) có phòng loại Ổ Mây cho chó đến 10 kg. Khu Nắng (N01–N03) và Khu Hiên (N04–N06) có phòng loại Nhà Nắng cho chó đến 30 kg. Khu Trăng (G01–G03) và Khu Sao (G04–G06) có phòng loại Gác Mèo cho mèo đến 12 kg. Mỗi phòng tiếp nhận một bé. Số phòng khách thấy còn trống phụ thuộc vào bé, ngày ở, lịch đang chiếm chỗ và tình trạng vận hành của phòng. Quản lý quản lý khu và xếp phòng vào khu phù hợp với loài từ Danh mục. Lễ tân lọc Bảng phòng theo khu, loại phòng và trạng thái.

## Tài khoản và kịch bản demo

| Vai trò | Email |
|---|---|
| Khách hàng | `customer@petstay.test` |
| Khách hàng thứ hai | `customer2@petstay.test` |
| Lễ tân | `reception@petstay.test` |
| Chăm sóc | `care@petstay.test` |
| Chăm sóc thứ hai | `care2@petstay.test` |
| Quản lý | `manager@petstay.test` |
| Quản trị | `admin@petstay.test` |

Mật khẩu chung của các tài khoản seed là giá trị `DEMO_PASSWORD` ở lần tạo. Khi trình diễn nhiều vai trò cùng lúc, dùng các hồ sơ trình duyệt tách biệt để mỗi vai trò có phiên riêng.

Mở [/login](http://127.0.0.1:3001/login) và nhập email cùng mật khẩu. Website đọc vai trò từ tài khoản và mở Chuyến đi, Quầy lễ tân, Ca của tôi, Điều phối hoặc Tài khoản. Khách mới đăng ký từ trang đăng nhập. Quản trị viên tạo tài khoản dành cho nhân viên ở mục Tài khoản. Nếu khách mở trang đặt phòng khi chưa có phiên, website đưa khách qua đăng nhập rồi mở lại trang đặt phòng. Khi đăng xuất hoặc bị khóa tài khoản, phiên cũ mất hiệu lực.

1. Đăng nhập khách hàng, chọn Bơ và Ổ Mây từ ngày mai trong ba đêm. Gửi yêu cầu, sau đó xem trạng thái **Chờ duyệt · Chưa giữ phòng**.
2. Đăng nhập lễ tân, duyệt đơn mới và chọn M01 nếu còn trống. Mở lại đơn bằng tài khoản khách và đặt cọc mô phỏng. Tiền phòng 450.000 ₫, cọc 135.000 ₫.
3. Để tiếp tục trong ngày demo, lễ tân dùng đơn **Bông / M03** ở tab Đến hôm nay. Nhận bé, rồi dùng tài khoản quản lý để giao nhiệm vụ cho CARE. Dùng tài khoản CARE để gửi nhật ký hoặc hoàn tất dịch vụ. Khách kiểm tra lời nhắn từ trang nhật ký.
4. Dùng đơn **Hạt Dẻ / M05** trong tab Sắp trả. Đơn mẫu đã có đủ các việc đến hạn và hai dịch vụ hoàn tất. Ba đêm 450.000 ₫, tắm 100.000 ₫, tỉa 150.000 ₫. Thu **565.000 ₫** sau khi trừ cọc 135.000 ₫, mở biên nhận và xác nhận dọn phòng ở Bảng phòng.
5. Quản lý xem Thực thu và Doanh số. Quản trị viên dùng Lịch sử thao tác để xem các hành động vừa phát sinh.

## Khôi phục và reset demo

Dừng máy chủ trước khi reset. Lệnh sau yêu cầu cờ demo và chỉ thao tác trên đường dẫn `DEMO_DB_PATH`. Dùng khi muốn tạo lại kịch bản hoặc chuyển sang ngày demo mới. Lệnh kiểm tra mật khẩu, tạo và xác minh DB mẫu mới trước khi thay file demo.

```powershell
$env:DEMO_MODE = '1'
$env:DEMO_PASSWORD = Read-Host 'Nhập mật khẩu demo từ 10 đến 128 ký tự'
npm.cmd run db:reset-demo -- --confirm-demo-reset
```

Để sao lưu và thử đọc bản khôi phục riêng trong SQLite, chọn file mới. Lệnh kiểm tra so số đơn, tổng hóa đơn và tổng đã thu ròng với snapshot hiện tại.

```powershell
npm.cmd run db:backup -- .data/demo-backup.sqlite
npm.cmd run db:restore-check -- .data/demo-backup.sqlite
```

Để chạy ứng dụng trên bản khôi phục, dừng máy chủ và đặt `DEMO_DB_PATH` hoặc `DB_PATH` đến file sao lưu tùy chế độ. Chạy lại `npm.cmd start`. Giữ file sao lưu ban đầu nếu cần đối chiếu.

## Kiểm thử

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd run build
```

Playwright dùng DB tạm, cổng 3002 và build frontend trước khi chạy. Ảnh được ghi trong `test-results`. Ca tải dùng 20 phòng, 1.000 đơn và năm phiên song song. Mỗi phép đo lấy 50 lượt sau khi làm nóng. Kết quả thực tế nằm trong `PROGRESS.md`.

## Liên kết use case, route và kiểm thử

API có tiền tố `/api/v1`. Số QA đối chiếu với [07-QA.md](docs/07-QA.md).

| UC | Route UI | API chính | QA |
|---|---|---|---|
| 01 | `/login`, `/register` | `/auth/csrf`, `/auth/register`, `/auth/login`, `/auth/me`, `/auth/logout` | 01–02 |
| 02 | `/me/pets`, `/me/pets/new`, `/me/pets/:id/edit` | `/pets`, `/pets/:id` | 03–04 |
| 03 | `/book` | `/catalog`, `/availability`, `POST /bookings` | 05–08, 36 |
| 04 | `/desk`, `/desk/:id` | `/bookings/:id/rooms`, `/approve`, `/reject` | 09–11 |
| 05 | `/me/bookings/:id` | `/bookings/:id/deposit` | 12–14, 38 |
| 06 | `/me/bookings/:id`, `/desk/:id` | `/bookings/:id/cancellation`, `/cancel` | 15–17 |
| 07 | `/desk/:id/intake` | `/bookings/:id/check-in` | 18–19, 39 |
| 08 | `/manage/schedule`, `/care`, `/me/bookings/:id/journal` | `/tasks`, `/tasks/:id/assign`, `/complete`, `/bookings/:id/journal` | 20–21, 37 |
| 09 | `/me/bookings/:id/journal`, `/manage/schedule?tab=extras`, `/care` | `/bookings/:id/requests`, `/requests` và các lệnh dịch vụ | 22–23 |
| 10 | `/care`, `/operations/incidents` | `/bookings/:id/incidents`, `/incidents`, `/incidents/:id/resolve` | 24 |
| 11 | `/desk/:id/checkout` | `/bookings/:id/extension`, `/extend` | 25–26 |
| 12 | `/desk/:id/checkout`, `/invoices/:id`, `/desk/rooms` | `/bookings/:id/bill`, `/check-out`, `/invoice`, `/rooms/:id/cleaned` | 27–31 |
| 13 | `/manage/catalog`, `/manage/reports` | `/rooms`, `/room-types`, `/services`, `/maintenance`, `/reports` | 32–33, 40 |
| 14 | `/admin/users`, `/admin/audit` | `/users`, `/users/:id`, `/audit` | 34–35 |

## Tài liệu nguồn

Dùng [sổ tay PetStay](PetStay_Handbook.html) để đọc bản phân tích và [mẫu giao diện](design/PetStay_UI.html) để đối chiếu thiết kế. `AGENTS.md`, `PROMPT.md`, `docs/` và `db/` mô tả yêu cầu và lịch sử lược đồ. `python db/check.py` chạy riêng các constraint SQL gốc trên DB bộ nhớ.

Bản đối chiếu Actor, Use Case và Business Rules trước khi vẽ UML nằm trong [docs/08-UML-Baseline.md](docs/08-UML-Baseline.md).
