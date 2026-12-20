# Tiến độ PetStay

## Mốc triển khai

| Mốc | Kết quả |
|---|---|
| 1 | Đọc AGENTS, PROMPT, docs 01–07, SQL, skill petstay-ui và mẫu HTML. Tạo npm workspaces, migration, cấu hình Windows và luồng đăng ký, phiên đăng nhập, hồ sơ bé, tài khoản nhân viên. |
| 2 | Hoàn tất báo giá, gửi yêu cầu, duyệt/gán phòng, cọc mô phỏng, hủy và quét hạn. Hai kết nối SQLite gửi yêu cầu duyệt vào cùng phòng: một thành công, một nhận 409. |
| 3 | Hoàn tất nhận bé, nhiệm vụ, phân công, nhật ký riêng theo chủ, dịch vụ, sự cố và gia hạn. Ca đổi người xác nhận nhân viên cũ mất quyền thao tác. |
| 4 | Hoàn tất chốt hóa đơn nguyên tử, biên nhận, vệ sinh, bảo trì và báo cáo. Kiểm tra lỗi tiêm vào giữa transaction và số dư mẫu 565.000 ₫. |
| 5 | Seed bảy tài khoản thuộc năm vai trò và sáu đơn theo ngày, gồm hai kỳ IN_HOUSE. Chế độ demo dùng DB riêng, giờ nghiệp vụ 14:30 và nhãn trên UI. |
| 6 | Hoàn thành giao diện tiếng Việt và tiếng Anh, chạy bộ nghiệm thu, chụp ảnh và viết hướng dẫn PowerShell, reset demo, sao lưu và bảng UC. |

## Kết quả xác minh trên Windows

- Cài sạch từ lockfile bằng `npm ci` thành công. Đã chạy frontend, API và Vite proxy trên loopback. Bản build đang phục vụ trên cổng 3001; trang chủ và API danh mục đều trả 200.
- Lint, kiểm tra TypeScript và build thành công. Dùng `node:sqlite` để sử dụng SQLite tích hợp trên Node 24+ và tránh thêm module SQLite native riêng. Môi trường chạy kiểm thử dùng Node 26.8.2.
- Vitest/Supertest **41/41 đạt**. Bao phủ QA 01–35 và 38–40, hai fixture cho ngưỡng hoàn cọc, thêm ca backup/restore và một bài đo tải. Ca 29 cố tình phát lỗi giữa transaction. Đã kiểm không tạo thêm giao dịch hoặc hóa đơn, giữ nguyên phòng và trạng thái kỳ ở.
- Playwright Chromium **4/4 đạt**. Bao phủ QA 36 và 37 cùng luồng đặt–duyệt–cọc, nhật ký, trả bé và biên nhận, báo cáo, audit, từ chối truy cập, đăng ký và thêm hồ sơ. Đã kiểm kích thước 360, 768 và 1366 px, focus bàn phím, CSS zoom 200%, tên dài, quy đổi ngày và giá 30 đêm 4.500.000 ₫. Các cặp chữ/nền chính được đo có tỷ lệ từ 5,68:1 đến 13,57:1.
- P95 tìm phòng **19,41 ms** và báo cáo 30 ngày **33,05 ms**. Mỗi phép đo dùng 50 lượt sau làm nóng, 20 phòng, 1.000 đơn, 5 phiên song song. Máy Windows 10.0.22000, Intel Core i7-1165G7, 8 luồng, 16 GiB RAM. Số đo từ HTTP tích hợp trên máy cục bộ.
- Đã nâng cấp DB demo có dữ liệu bằng migration 002, sao lưu bằng SQLite Backup API và đọc từ file riêng. Đối chiếu khớp **6 đơn**, **540.000 ₫ tổng hóa đơn** và **945.000 ₫ thực thu ròng** ở snapshot demo ban đầu. Ca trả Hạt Dẻ chạy trên DB Playwright độc lập.
- Đã xem ảnh [đặt phòng 1366 px](test-results/petstay-home-booking-layou-953f9-uage-at-360-768-and-1366-px/booking-1366.png) và [đặt phòng 360 px](test-results/petstay-home-booking-layou-953f9-uage-at-360-768-and-1366-px/booking-360.png). Playwright cũng lưu [ảnh quầy lễ tân](test-results/petstay-customer-submits-r-e3e0c-roves-and-customer-deposits/reception-desktop.png) và [ảnh biên nhận](test-results/petstay-care-publishes-pla-170e6-ager-and-admin-open-reports/receipt-desktop.png).

## Phạm vi còn lại

Chưa kiểm trên Firefox, Safari hoặc máy in vật lý. Script Python `db/check.py` được giữ nguyên. Máy kiểm thử thiếu Python và các ràng buộc lịch đã được kiểm tra với SQLite qua bộ Vitest. Công cụ shell trực tiếp gặp lỗi Windows CET trong phiên này, các lệnh npm chạy qua cmd.exe do Node gọi. Mẫu `design/PetStay_UI.html` được giữ nguyên.

## Cập nhật danh mục 20 phòng

Đã nâng bộ seed lên 8 phòng Ổ Mây, 6 phòng Nhà Nắng và 6 phòng Gác Mèo. Seed chạy trên DB demo hiện có. Bài test seed chạy lặp kiểm số phòng, trạng thái bảo trì và trạng thái các đơn cũ. Trang chủ hiện số phòng mở bán và Bảng phòng có bộ lọc theo loại và tình trạng. Báo giá lấy số phòng trống theo lịch và hồ sơ bé.

Vitest 42/42, Playwright 4/4, lint, TypeScript và build đều đạt. Đã kiểm API bản đang chạy trả 20 phòng mở bán. Bắp 18 kg chỉ thấy khu Nhà Nắng, Mít chỉ thấy Gác Mèo, và số phòng Ổ Mây trống của Bơ giảm từ 8 xuống 5 trong khoảng có lịch giữ chỗ.

## Cập nhật 6 khu lưu trú

Migration 003 tạo khu lưu trú và gán 20 phòng mẫu vào 4 khu chó và 2 khu mèo. Số phòng lần lượt là 4, 4, 3, 3, 3, 3. Khu và loại phòng là hai trường độc lập. API kiểm tra loài phù hợp và chặn đổi khu cho phòng đã có cam kết. Lễ tân lọc theo khu và thấy khu trong danh sách duyệt. Quản lý thêm, sửa khu và xếp khu cho phòng. Trang khách liệt kê khu đang mở bán.

Đã cập nhật dữ liệu demo hiện có và xác nhận API trên cổng 3001 trả đủ 6 khu. Build, typecheck, lint, 43 ca Vitest và 4 luồng Playwright đạt.

## Rà soát luồng đăng nhập và vận hành

Đăng nhập thử cả năm tài khoản trên máy chủ cổng 3001. API khu vực tương ứng trả 200, đăng xuất trả 204 và cookie cũ trả 401. Playwright xác nhận điều hướng theo vai trò, quay lại trang đặt phòng sau đăng nhập, giữ email và xóa mật khẩu khi sai, từ chối vai trò chéo, tạo và khóa nhân viên qua UI.

Đã thử trên trình duyệt một kỳ lưu trú qua bốn tài khoản gồm nhận bé, giao việc, nhật ký, báo và đóng sự cố, yêu cầu và hoàn thành dịch vụ, gia hạn, trả bé và dọn phòng. Đã thử mô phỏng cọc và thu tiền thất bại rồi thử lại thành công. Browser dùng SQLite riêng, nên các ca này giữ nguyên đơn demo trên cổng 3001. Kết quả: 43/43 Vitest, 7/7 Playwright Chromium, lint, typecheck và build đạt.

## Bàn giao mã nguồn

Repo GitHub public 24520637/PetStay có main và các nhánh mốc feature/api, feature/web, test/qa, build/docker. ZIP tạo từ main và chỉ chứa tệp đã commit. Từ bản giải nén trên Windows đã chạy npm ci, build, seed DB mới và mở HTTP 200 với 6 khu, 20 phòng. Đã kiểm Docker Compose bằng docker compose config. Docker Engine trên máy kiểm thử chưa kết nối được, nên image chưa được build hoặc chạy tại đây.

## Rà soát trước khi chốt UML và báo cáo

Đã sửa năm điểm từ đánh giá commit 700a65d. Reset kiểm tra mật khẩu và xác minh DB mới trước khi đổi file. Khu lưu trú bỏ nhãn trạng thái không có trong mô hình. Bộ lọc đơn áp dụng trước phân trang, các danh sách nhiệm vụ, dịch vụ và tài khoản có điều hướng trang. Báo cáo dùng cùng tập phòng mở bán cho tử số và mẫu số, tách phòng ngừng bán còn bé. Seed giới hạn thời điểm tạo và thu tiền mẫu trong khoảng thời gian hợp lệ.

Windows: Vitest/Supertest 46/46, Playwright Chromium 7/7, ESLint, TypeScript và build đều đạt. Ca trình duyệt xác nhận đơn chờ duyệt có mặt ngay trang đầu với 105 đơn lịch sử. Ca reset dùng DB riêng và kiểm cả mật khẩu thiếu, file đang mở và thay DB thành công. Ca hóa đơn 565.000 ₫ vẫn đạt. Docker image chưa được kiểm thử lại trong đợt này.

Bản đối chiếu Actor, 14 nhóm Use Case và BR nằm trong docs/08-UML-Baseline.md. Các sơ đồ tham chiếu bổ sung Zone, Actor Guest, quyền cọc và hủy tách biệt, cùng vòng đời Care Task.
