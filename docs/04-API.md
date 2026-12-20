# 04 · Hợp đồng REST /api/v1

JSON camelCase. ID là số nguyên dương, code là mã hiển thị duy nhất. C = khách đúng chủ, R = lễ tân, T = chăm sóc được giao, M = quản lý, A = quản trị, * = công khai. Các dòng ghi mặc định POST. Dấu ? sau tên trường là tùy chọn. Các đường dẫn /b viết tắt thực tế là /bookings, ví dụ /b/:id/approve triển khai thành /bookings/:id/approve. :id của tasks, requests, incidents là ID của chính tài nguyên đó.

| UC | Method và đường dẫn | Quyền | Dữ liệu gửi hoặc lọc → kết quả |
|---|---|---|---|
|01|GET /auth/csrf|*|→ csrfToken và cookie khởi đầu|
|01|/auth/register|*|name,email,phone,password → user|
|01|/auth/login|*|email,password → user,csrfToken và cookie mới|
|01|GET /auth/me, POST /auth/logout|đã đăng nhập|→ user hoặc 204|
|02|GET /pets, POST /pets, PATCH /pets/:id|C|name,species,grams,feeding,notes?,emergencyPhone,active? → Pet|
|03|GET /catalog|*|→ roomTypes,services đang bán|
|03|GET /availability|C|petId,arrival,departure → Quote[]|
|03|/bookings|C|petId,typeId,arrival,departure,expectedRate,acceptedPolicy=true → Booking|
|04|GET /bookings, GET /b/:id|C,R,M|status?,code?,date? → danh sách hoặc BookingDetail|
|04|GET /b/:id/rooms|R|→ phòng hợp lệ id,code,status|
|04|/b/:id/approve, /b/:id/reject|R|roomId hoặc reason → Booking|
|05|/b/:id/deposit|C|outcome SUCCESS hoặc FAIL → Booking và payment|
|06|GET /b/:id/cancellation|C,R|→ refund,retained,reasonCode|
|06|/b/:id/cancel|C,R|reason,expectedRefund → Booking,refund|
|07|/b/:id/check-in|R|intake,belongings,verified=true → Stay,taskCount|
|08|GET /tasks|T,M|date?,status?,assigneeId? → Task[] kèm roomCode,petName,feeding,notes,version|
|08|/tasks/:id/assign|M|assigneeId → Task|
|08|/tasks/:id/complete|T|result,publicNote → CareLog|
|08|GET /b/:id/journal|C,R,M|→ danh sách sự kiện theo quyền|
|09|/b/:id/requests|C|serviceId,expectedPrice → Request|
|09|GET /requests|M,T|status?,date? → Request[] kèm version của đơn|
|09|/requests/:id/assign|M|assigneeId → Request|
|09|/requests/:id/reject, /requests/:id/cancel|M hoặc C theo UC09|reason → Request|
|09|/requests/:id/complete|T|note → Request|
|10|/b/:id/incidents|T|detail,severity → Incident|
|10|GET /incidents|M,R|open?,severity? → Incident[]|
|10|/incidents/:id/resolve|M|resolution,publicNote → Incident|
|11|GET /b/:id/extension|R|departure → extraNights,extraCost,available|
|11|/b/:id/extend|R|departure,expectedExtraCost → Booking|
|12|GET /b/:id/bill|R,C|→ Bill và blockers (khách chỉ thấy thông báo chung)|
|12|/b/:id/check-out|R|expectedBalance,returnNote,verified=true,outcome → Invoice|
|12|GET /b/:id/invoice|R,C,M|→ Invoice kèm lines và receipts|
|12|/rooms/:id/cleaned|R|→ Room|
|13|GET /rooms, /room-types, /services|R,M|active?,status? → danh mục nội bộ|
|13|POST hoặc PATCH /rooms, /room-types, /services|M|PATCH thêm /:id. Room(code,typeId,active), RoomType(name,species,maxGrams,rate,active), Service(name,price,active)|
|13|/rooms/:id/maintenance|M|enabled,reason → Room|
|13|GET /reports|M|from,to → cashNet,invoiced,retainedDeposits,occupied,totalRooms,overdueTasks,openIncidents|
|14|GET /users|A,M|role?,active? → M chỉ thấy id,name của CARE đang hoạt động|
|14|/users, PATCH /users/:id|A|name,email,phone,password,role khi tạo. PATCH chỉ active|
|14|GET /audit|A|from?,to?,action?,entityId? → Audit[]|

## Quy ước payload

- GET không nhận body. Query danh sách hỗ trợ page mặc định 1, limit 20 tối đa 100, sắp xếp ổn định theo id khi trùng thời gian. Tổng quan trả {data,serverNow,meta:{page,limit,total}}. serverNow và các thời điểm truyền ISO UTC có Z. Các API chi tiết bỏ meta.
- POST/PATCH có X-CSRF-Token. Lệnh nghiệp vụ đã đăng nhập dùng Idempotency-Key UUID mới cho mỗi ý định. Ghi thay đổi đơn đã có và các đối tượng con phải kèm expectedVersion của đơn. Batch phân công chạy tuần tự từng task, cập nhật version sau mỗi lần.
- POST tạo mới 201, thao tác 200. 400 sai cú pháp, 401 hết phiên, 403 sai vai trò, 404 không tìm thấy, 409 STALE_VERSION/SCHEDULE_CONFLICT/PRICE_CHANGED/HOLD_EXPIRED/INVALID_STATE/CHECKOUT_BLOCKED, 422 INVALID_INPUT/PAYMENT_FAILED, 429 thử quá nhiều, 503 DB_BUSY. Lỗi có error.code, message, fields và requestId. Không trả stack.
- Booking gồm id,code,petId,petName,typeId,roomCode?,arrival,departure,rate,nights,depositDue,status,holdUntil?,version,reason?. BookingDetail thêm thông tin bé theo quyền, services, receipts, nextActions. Không gửi hash mật khẩu hoặc thông tin nội bộ ra DTO khách. Task và Request cho T có bookingId, chỉ dẫn bé và phiên bản, ẩn giá. Bill gồm lines, total, credit, balance, blockers. Invoice thêm id, issuedAt và mã đơn. Sau thanh toán balance trên Invoice là số đã thu tại quầy, số nợ sau thu bằng 0.

## Ví dụ UC03

```json
{"petId":1,"typeId":1,"arrival":"2027-01-10","departure":"2027-01-13","expectedRate":150000,"acceptedPolicy":true}
```

```json
{"data":{"id":42,"code":"PS-000042","petId":1,"petName":"Bơ","typeId":1,"arrival":"2027-01-10","departure":"2027-01-13","rate":150000,"nights":3,"depositDue":135000,"status":"PENDING","version":1},"serverNow":"2027-01-08T03:00:00Z"}
```

Một Quote tương ứng có typeId=1, name=Ổ Mây, availableCount=2, nights=3, rate=150000, total=450000, depositDue=135000. Các con số chỉ minh họa cho ngày giả lập.

```json
{"error":{"code":"SCHEDULE_CONFLICT","message":"Phòng M01 vừa được giữ. Hãy chọn phòng khác.","fields":{"roomId":"Không còn trống"}},"requestId":"demo-42"}
```

## Trường bổ sung trong bản local

Phản hồi thành công có cờ demo để hiển thị nhãn đồng hồ cố định. Chi tiết lễ tân có thông tin chủ và bàn giao. Báo cáo có daily để xem số liệu hai chỉ số theo từng ngày và overstays để quản lý theo dõi các bé quá ngày trả. Route giao diện /invoices/:id dùng ID đơn để truy xuất /bookings/:id/invoice.

Mỗi loại phòng công khai có roomCount, đếm phòng đang mở bán và ngoài bảo trì. Dùng /availability để tra số phòng trống cho một bé và khoảng ngày cụ thể.

GET /zones dành cho lễ tân và quản lý. Quản lý có thêm POST /zones và PATCH /zones/:id với code, name và species. Room nhận zoneId tùy chọn và trả zoneId, zoneName. Khu phải cùng loài với loại phòng. Phòng đang có cam kết được khóa chuyển khu. Catalog công khai liệt kê các khu có phòng đang mở bán, kèm loài và số phòng.

GET /bookings hỗ trợ view gồm upcoming, current, history, pending, arriving và departing. Bộ lọc áp dụng trước phân trang. arriving dùng ngày nghiệp vụ tại máy chủ. departing gồm các kỳ đang ở có ngày trả đến hết ngày mai. Báo cáo đếm occupied trong tập phòng đang mở bán và cung cấp occupiedInactive cho phòng ngừng bán còn bé.
