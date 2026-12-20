# 05 · Sơ đồ phân tích

Mở bằng trình đọc Markdown hỗ trợ Mermaid. Các sơ đồ là nguồn văn bản. Khi vẽ lại bằng StarUML, dùng association giữa actor và use case, lifeline Boundary, Control và Entity cho sequence. Database thuộc tầng lưu trữ. Actor nằm ngoài biên hệ thống.

## Bản đồ use case theo vai trò

```mermaid
flowchart LR
 G0[Khách vãng lai] --- L([01 Danh mục, đăng ký và đăng nhập])
 C[Chủ thú cưng] --- P([02–03 Hồ sơ và đặt phòng])
 C --- D0([05 Đặt cọc])
 C --- D([06 Khách hủy])
 C --- E([08–09 Nhật ký và dịch vụ])
 R[Lễ tân] --- D1([06 Cơ sở hủy])
 R --- A([04 Duyệt đơn])
 R --- B([07,11,12 Nhận, gia hạn, trả])
 R --- I([10 Sự cố])
 T[Chăm sóc] --- E
 T --- I
 M[Quản lý] --- I
 M --- E
 M --- F([13 Danh mục và báo cáo])
 X[Quản trị] --- G([14 Tài khoản và audit])
```

## Activity · Từ gửi yêu cầu đến trả phòng

```mermaid
flowchart TD
 A[Khách chọn bé và ngày] --> B{Còn loại phù hợp?}
 B -->|Không| A
 B -->|Có| C[Gửi yêu cầu]
 C --> D{Lễ tân duyệt?}
 D -->|Không| E[Ghi lý do và kết thúc]
 D -->|Có| F{Giữ được phòng?}
 F -->|Xung đột| D
 F -->|Có| G{Cọc trong hạn?}
 G -->|Không| H[Hết hạn và nhả lịch]
 G -->|Có| I[Lễ tân nhận bé]
 I --> J[Quản lý giao việc]
 J --> K[Chăm sóc và cập nhật nhật ký]
 K --> L{Đủ điều kiện trả?}
 L -->|Chưa| K
 L -->|Đủ| N[Thu tiền và bàn giao]
 N --> O[Vệ sinh và mở phòng]
```

## State · Booking

```mermaid
stateDiagram-v2
 [*] --> PENDING
 PENDING --> HELD : duyệt
 PENDING --> REJECTED : từ chối
 PENDING --> EXPIRED : quá giờ
 PENDING --> CANCELLED
 HELD --> CANCELLED
 HELD --> EXPIRED
 HELD --> CONFIRMED : cọc
 CONFIRMED --> NO_SHOW
 CONFIRMED --> CANCELLED
 CONFIRMED --> IN_HOUSE
 IN_HOUSE --> IN_HOUSE : gia hạn
 IN_HOUSE --> CHECKED_OUT
 CHECKED_OUT --> [*]
 REJECTED --> [*]
 EXPIRED --> [*]
 NO_SHOW --> [*]
 CANCELLED --> [*]
```

## State · Phòng

```mermaid
stateDiagram-v2
 [*] --> READY
 READY --> OCCUPIED : nhận bé
 OCCUPIED --> CLEANING : trả bé
 CLEANING --> READY : dọn xong
 READY --> MAINTENANCE
 MAINTENANCE --> READY
```

## State · Dịch vụ

```mermaid
stateDiagram-v2
 [*] --> REQUESTED
 REQUESTED --> ASSIGNED
 REQUESTED --> REJECTED
 REQUESTED --> CANCELLED
 ASSIGNED --> CANCELLED
 ASSIGNED --> ASSIGNED : đổi người
 ASSIGNED --> DONE
```

## State · Nhiệm vụ chăm sóc

```mermaid
stateDiagram-v2
 [*] --> OPEN
 OPEN --> OPEN : giao hoặc đổi người
 OPEN --> DONE : hoàn tất và ghi nhật ký
 OPEN --> CANCELLED : trả sớm, việc chưa đến hạn
 DONE --> [*]
 CANCELLED --> [*]
```

## Class · Mô hình miền rút gọn

```mermaid
classDiagram
 User "1" --> "0..*" Pet : owns
 Pet "1" --> "0..*" Booking
 RoomType "1" --> "*" Room
 Zone "0..1" --> "0..*" Room : located in
 RoomType "1" --> "*" Booking
 Booking "*" --> "0..1" Room
 Booking "1" *-- "0..1" Stay
 Stay "1" *-- "*" Task
 Task "*" --> "0..1" User : assigned
 Task "1" *-- "0..1" CareLog
 Stay "1" --> "*" Incident
 Stay "1" --> "*" Request
 Service "1" --> "*" Request
 Booking "1" --> "*" Payment
 Stay "1" --> "0..1" Invoice
 Invoice "1" *-- "1..*" InvoiceLine
 class Booking {
   +String code
   +Date arrival
   +Date departure
   +String status
   +approve(roomId)
   +cancel(reason)
   +extend(departure)
 }
 class Task {
   +DateTime dueAt
   +assign(userId)
   +complete(result)
 }
 class Invoice {
   +int total
   +int credit
   +calculateBalance()
 }
```

## ERD · Quan hệ lưu trữ chính

```mermaid
erDiagram
 users ||--o{ sessions : authenticates
 users ||--o{ pets : owns
 users ||--o{ bookings : submits
 pets ||--o{ bookings : subject
 room_types ||--o{ rooms : groups
 zones o|--o{ rooms : contains
 room_types ||--o{ bookings : priced
 rooms o|--o{ bookings : allocates
 bookings ||--o| stays : admits
 stays ||--o{ tasks : schedules
 tasks ||--o| care_logs : produces
 stays ||--o{ incidents : records
 stays ||--o{ requests : adds
 services ||--o{ requests : offers
 bookings ||--o{ payments : collects
 stays ||--o| invoices : closes
 invoices ||--|{ invoice_lines : contains
 requests o|--o| invoice_lines : billed
 users o|--o{ audit : acts
 users ||--o{ replay : retries
```

## Sequence · Duyệt phòng

```mermaid
sequenceDiagram
 actor R as Lễ tân
 participant V as ReviewDrawer
 participant B as BookingService
 participant D as Repository
 R->>V: Chọn M01
 V->>B: approve(id,roomId,version)
 B->>D: Khóa ghi và đọc lịch
 alt Giao lịch hoặc sai phiên bản
 D-->>B: Xung đột
 B-->>V: 409 và nạp lại
 else Hợp lệ
 B->>D: HELD, hạn, audit và commit
 B-->>V: 200 và hạn cọc
 end
```

## Sequence · Hoàn tất chăm sóc

```mermaid
sequenceDiagram
 actor T as Nhân viên
 participant V as ShiftBoard
 participant S as CareService
 participant D as Repository
 T->>V: Nhập kết quả
 V->>S: complete(taskId,result,publicNote)
 S->>D: Kiểm ca, đơn, trạng thái
 alt Đúng người và OPEN
 S->>D: Tạo log và chuyển DONE
 S-->>V: Đã cập nhật nhật ký
 else Đã đổi ca
 S-->>V: Từ chối và làm mới
 end
```

## Sequence · Trả phòng

```mermaid
sequenceDiagram
 actor R as Lễ tân
 participant W as CheckoutSheet
 participant S as StayService
 participant B as BillingService
 participant D as Repository
 R->>W: Xác nhận bàn giao
 W->>S: checkOut(version,expectedBalance)
 S->>D: Khóa và kiểm việc còn mở
 S->>B: Tính lại từng dòng
 B-->>S: Tổng và số dư
 alt Còn việc hoặc lệch tiền
 S-->>W: 409 và chi tiết cần xử lý
 else Đã thu thành công
 S->>D: Hóa đơn, tiền, trả bé, CLEANING
 D-->>S: Commit
 S-->>W: Biên nhận
 end
```
