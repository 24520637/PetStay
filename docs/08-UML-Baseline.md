# Phạm vi PetStay dùng cho UML và báo cáo

## Tác nhân

| Tác nhân | Quyền cần thể hiện trong UML |
|---|---|
| Guest | Xem danh mục công khai, đăng ký tài khoản khách và đăng nhập. |
| Customer | Quản lý hồ sơ bé của mình, tìm phòng, gửi và hủy yêu cầu, cọc mô phỏng, xem nhật ký và hóa đơn của mình, yêu cầu và rút dịch vụ theo trạng thái. |
| Receptionist | Duyệt hoặc từ chối yêu cầu, gán phòng, hủy đơn đã xác nhận khi cơ sở không thể tiếp nhận, nhận và trả bé, gia hạn, thu tiền mô phỏng, xác nhận vệ sinh và xem sự cố. |
| Care Staff | Xem việc được giao, ghi nhật ký chăm sóc, hoàn thành dịch vụ được giao và báo sự cố. |
| Manager | Giao hoặc đổi người chăm sóc, xử lý dịch vụ và sự cố, quản lý khu, loại phòng, phòng, dịch vụ và báo cáo. |
| Administrator | Tạo tài khoản nhân viên, khóa hoặc mở tài khoản, xem nhật ký thao tác. |

Guest là tác nhân công khai, không phải giá trị trong cột `users.role`. Khi cần thể hiện hết hạn giữ phòng và no-show, dùng trigger thời gian trong State Diagram. Tác vụ quét là thành phần bên trong PetStay.

## Chốt 14 nhóm Use Case

| ID | Use Case | Tác nhân khởi tạo | Boundary / Control / Entity gợi ý |
|---|---|---|---|
| UC01 | Đăng ký, đăng nhập và đăng xuất | Guest, người đã đăng nhập | AuthForm / Identity / User, Session |
| UC02 | Quản lý hồ sơ thú cưng | Customer | PetEditor / Pets / Pet, Booking |
| UC03 | Tìm phòng và gửi yêu cầu | Customer | RoomSearch / Booking / Pet, RoomType, Room, Booking |
| UC04 | Duyệt và gán phòng hoặc từ chối | Receptionist | ReviewForm / Booking / Booking, Room |
| UC05 | Đặt cọc mô phỏng | Customer | DepositPanel / Booking và Billing / Booking, Payment |
| UC06 | Hủy đơn hoặc xử lý quá hạn | Customer, Receptionist theo nhánh cơ sở hủy | CancelDialog / Booking và Billing / Booking, Payment |
| UC07 | Nhận thú cưng | Receptionist | IntakeForm / Stay / Booking, Room, Stay, Task |
| UC08 | Phân công, chăm sóc và xem nhật ký | Manager phân công, Care Staff ghi, Customer xem lời nhắn | Schedule, CareForm, Journal / Care / Task, CareLog, Stay |
| UC09 | Yêu cầu, điều phối và hoàn thành dịch vụ | Customer gửi hoặc rút, Manager xử lý, Care Staff thực hiện | ServiceMenu, ServiceQueue / Extras / Service, Request, Stay |
| UC10 | Báo, xem và đóng sự cố | Care Staff báo, Receptionist xem và liên hệ, Manager đóng | IncidentForm, IncidentQueue / Care / Incident, Stay |
| UC11 | Gia hạn lưu trú | Receptionist | ExtensionDialog / Stay / Booking, Room, Task |
| UC12 | Thanh toán, trả bé, in hóa đơn và vệ sinh | Receptionist xử lý, Customer xem hóa đơn | CheckoutSheet, Invoice, RoomBoard / Stay và Billing / Stay, Invoice, InvoiceLine, Payment, Room |
| UC13 | Quản lý danh mục và xem báo cáo | Manager | Catalog, ReportView / Inventory và Reports / Zone, RoomType, Room, Service, Payment, Invoice |
| UC14 | Quản lý tài khoản và audit | Administrator | StaffEditor, AuditView / Identity và Audit / User, Session, Audit |

Tên Boundary và Control là cách phân vai trong mô hình phân tích. Khi đối chiếu bản triển khai, dùng bảng route và API trong README. Tách UC05 khỏi UC06 trên sơ đồ tổng quan để thể hiện đúng quyền đặt cọc.

## Quy tắc dùng xuyên suốt các sơ đồ

- **BR01–02.** Dùng giờ Việt Nam. Nhận từ 14:00 đến trước 20:00 ngày đến, trả trước hoặc đúng 11:00 ngày đi. Kỳ ở từ 1 đến 30 đêm. Một phòng một bé, lọc loài và cân nặng. HELD, CONFIRMED và IN_HOUSE chiếm lịch. Hai kỳ cận ngày đi có thể dùng cùng phòng, nhưng lúc nhận phòng phải sẵn sàng thực tế.
- **BR03–04.** Duyệt giữ chỗ đến mốc sớm hơn giữa 30 phút và 20:00 ngày đến. Cọc 30% giá phòng ban đầu, làm tròn lên. Khách hủy hoàn đủ nếu còn ít nhất 24 giờ đến giờ nhận, cơ sở hủy trước nhận hoàn đủ. No-show giữ cọc.
- **BR05–06.** Chốt giá phòng lúc gửi đơn và giá dịch vụ lúc yêu cầu. Hóa đơn tính số đêm cam kết và chỉ cộng dịch vụ DONE. Thu tại quầy bằng tổng hóa đơn trừ tiền đã thu ròng. Dùng VND nguyên.
- **BR07–08.** Booking và Room có vòng đời riêng. Khu lưu trú mô tả vị trí, loại phòng giữ thông số và giá. Phòng bảo trì bị loại khỏi tìm kiếm. Hồ sơ bé đang có đơn mở bị khóa sửa và đơn lưu snapshot.
- **BR09–10.** Mỗi đêm tạo một việc cho ăn và một việc kiểm tra. Trả bé bị chặn nếu việc đến hạn, sự cố hoặc dịch vụ còn mở. Trả sớm hủy tác vụ chưa đến hạn. Ghi audit cho thao tác nhạy cảm và giới hạn nhật ký theo quyền.

## Ma trận kiểm tra trước khi nộp

1. Vẽ Use Case tổng quan với Guest và năm vai trò. Tách các thao tác có quyền khác nhau. Giữ mã UC01–UC14 ở bảng truy vết dù dùng nhiều use case con trong sơ đồ.
2. Chọn luồng có quyết định nghiệp vụ để vẽ Activity và Sequence, ưu tiên báo giá, duyệt cạnh tranh, cọc hoặc hết hạn, nhận, chăm sóc, sự cố, gia hạn và trả bé. Các nhánh lỗi phải khớp điều kiện trong đặc tả.
3. Dùng actor bên ngoài hệ thống và lifeline Boundary, Control, Entity. Tách lưu trữ nếu sơ đồ cần thể hiện transaction. Kiểm tra nhánh hoàn tác trong UC12.
4. Vẽ bốn vòng đời Booking, Room, Request và Task. Task đi từ OPEN sang DONE khi hoàn thành, hoặc sang CANCELLED khi trả sớm và việc chưa đến hạn.
5. Đồng bộ Class Diagram, ERD và mô hình quan hệ. Room có một RoomType và có thể thuộc một Zone. Booking lưu giá và snapshot. Hóa đơn có các dòng cố định. Dùng `db/schema.sql` và migration làm nguồn khóa, kiểu và bội số.
6. Trong Chương 2, ghi phương pháp khảo sát, đối tượng và bằng chứng đã thu thập. Nếu chưa phỏng vấn cơ sở, ghi phần mô hình giả định. Trong Chương 4, ghi commit, môi trường và kết quả mỗi lần kiểm thử riêng.

Nguồn đối chiếu nằm trong [SRS](01-SRS.md), [đặc tả UC](02-UseCases.md), [API](04-API.md), [sơ đồ tham chiếu](05-Diagrams.md) và [QA](07-QA.md).
