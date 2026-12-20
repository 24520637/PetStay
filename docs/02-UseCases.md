# 02 · Đặc tả quy trình

Mỗi UC bắt đầu sau xác thực và kiểm quyền trừ đăng ký, đăng nhập và xem thông tin công khai. Lỗi ghi phải hoàn tác toàn bộ. Không chuyển trạng thái bằng cách sửa ô trạng thái tự do.

## UC01 · Tạo tài khoản và đăng nhập

1. Khách nhập tên, điện thoại, email và mật khẩu. Chuẩn hóa email chữ thường, bỏ trắng đầu cuối. Kiểm tra email chưa dùng, mật khẩu 10–128 ký tự.
2. Máy chủ băm mật khẩu, tạo CUSTOMER. Đăng nhập cấp phiên mới và mở đúng trang theo vai trò.
3. Sai thông tin hoặc bị khóa trả cùng thông báo chung. Đăng xuất hủy phiên. Tài khoản nhân viên do ADMIN tạo.

## UC02 · Quản lý bé

1. Khách mở Bé của mình, nhập tên, chó/mèo, cân nặng kg (tối đa 3 số lẻ), khẩu phần, lưu ý và số liên hệ khi cần.
2. Đổi kg thành gram, kiểm tra dương. Lưu theo chủ hiện tại. Danh sách hiện tên, loài, cân nặng và nút đặt.
3. Nếu có đơn đang mở, hiển thị mã đơn chặn sửa. Ẩn mềm bé ngừng sử dụng, giữ thông tin trong đơn cũ.

## UC03 · Tra cứu và gửi yêu cầu

1. Chủ chọn bé, ngày đến/đi. Server kiểm BR01–02, dọn giữ chỗ hết hạn, nhóm phòng hợp lệ theo loại và đếm số còn trống.
2. Trả giá một đêm, số đêm, tổng dự kiến và cọc. Khi hết phòng cho đổi ngày, giữ lại bé. Không hiển thị số phòng cụ thể cho khách lựa chọn.
3. Khách chọn loại, xem lại thông tin, đồng ý chính sách và gửi. Server tính lại. Giá thay đổi trả PRICE_CHANGED kèm báo giá mới để xác nhận lại.
4. Ghi PENDING cùng mã đơn, thông tin bé và giá. Khách thấy “Chờ lễ tân duyệt · Chưa giữ phòng”. Chặn yêu cầu y hệt đang chờ của cùng bé.

## UC04 · Duyệt hoặc từ chối

1. Lễ tân mở danh sách PENDING theo thời điểm gửi, xem hướng dẫn và phòng còn phù hợp.
2. Chọn phòng cụ thể và duyệt. Trong một transaction kiểm phiên bản đơn, trạng thái, hạn, loại và lịch của cả phòng lẫn bé. Thành công ghi HELD và đồng hồ đếm ngược.
3. Tranh chấp trả 409, giữ PENDING và nạp lại phòng còn trống. Nếu không thể phục vụ, lễ tân nhập lý do từ chối, chuyển REJECTED. Khách thấy lý do trong chi tiết.

## UC05 · Đặt cọc

1. Chủ mở đơn HELD, xem số cọc và hạn. Chọn mô phỏng thành công hoặc thất bại.
2. Server kiểm hạn trước khi ghi. Thành công ghi DEPOSIT và CONFIRMED cùng lúc. Thất bại không ghi tiền, được thử lại trong hạn.
3. Hết hạn chuyển EXPIRED và nhả lịch. Gửi lặp cùng khóa trả kết quả cũ. Chạy tác vụ quét mỗi phút và kiểm tra lại khi đọc lịch, duyệt, cọc.

## UC06 · Hủy và vắng mặt

1. Chủ xem trước số hoàn dự kiến, nhập lý do và xác nhận. Cho hủy PENDING, HELD, CONFIRMED trước khi nhận. Nếu số hoàn thay đổi phải xác nhận lại.
2. Server tính theo BR04, ghi REFUND nếu có, chuyển CANCELLED và nhả phòng. Khoản cọc giữ lại hiển thị riêng trong báo cáo.
3. Lễ tân chỉ dùng nhánh cơ sở hủy có lý do khi CONFIRMED và chưa nhận. Tác vụ thời gian xử lý NO_SHOW trước khi cho hủy quá hạn.

## UC07 · Nhận bé

1. Lễ tân tra mã CONFIRMED, đối chiếu chủ, bé, hướng dẫn và liên hệ. Ghi nhận tình trạng quan sát, vật dụng, xác nhận đủ điều kiện tiếp nhận.
2. Kiểm ngày giờ và READY. Nếu phòng bẩn chờ dọn. Nếu phòng còn bé khác báo quản lý, không ghi đè. Khi không thể tiếp nhận dùng UC06 nhánh cơ sở.
3. Ghi thời điểm, người nhận, chuyển IN_HOUSE và OCCUPIED, sinh nhiệm vụ theo BR09. Việc đến hạn trước lúc nhận được đánh dấu cần làm ngay. Quản lý thấy danh sách chưa giao.

## UC08 · Phân công và chăm sóc

1. Quản lý lọc theo ngày, phòng và việc chưa giao. Chọn CARE đang hoạt động, xem số việc cùng giờ, giao hoặc đổi người cho việc OPEN.
2. Nhân viên mở Ca của tôi, đọc hướng dẫn, xác nhận đã làm, nhập kết quả và lời nhắn cho chủ.
3. Server kiểm đúng người và bé còn ở, ghi một nhật ký, chuyển DONE. Chủ xem thời điểm và lời nhắn theo thứ tự mới nhất. Ghi chú nội bộ không trả cho khách.
4. Quá giờ còn OPEN thì tô cảnh báo kèm chữ. Người bị đổi ca không còn quyền ghi. Việc đã DONE không giao lại.

## UC09 · Yêu cầu dịch vụ

1. Khi IN_HOUSE, chủ chọn dịch vụ đang mở, xem giá và xác nhận một lần sử dụng. Tạo REQUESTED. Không cho hai yêu cầu cùng dịch vụ đang chờ hoặc đang giao trên một đơn.
2. Quản lý từ chối kèm lý do hoặc giao CARE và chuyển ASSIGNED. Chủ có thể rút khi còn REQUESTED.
3. CARE được giao ghi kết quả và hoàn tất. DONE xuất hiện một lần trên dự tính hóa đơn. Nếu không làm được, quản lý hủy ASSIGNED kèm lý do. Không thu khoản bị hủy hay từ chối.

## UC10 · Xử lý sự cố

1. CARE được phân công cho bé báo sự cố, ghi thời điểm, điều quan sát và mức NORMAL hoặc URGENT. Việc khẩn hiển thị đầu hàng đợi quản lý và lễ tân.
2. Lễ tân liên hệ chủ ngoài hệ thống. Quản lý ghi kết quả liên hệ, hướng xử lý và nội dung được chia sẻ, sau đó đóng. Khách chỉ xem lời nhắn đã chia sẻ.
3. Còn sự cố mở thì chặn trả bé, chỉ rõ mã sự cố. Nhật ký thường và báo sự cố là hai hành động riêng.

## UC11 · Gia hạn

1. Chủ đề nghị tại quầy. Lễ tân nhập ngày đi mới muộn hơn, khi chưa quá 11h ngày đi cũ. Hệ thống kiểm tối đa 30 đêm tổng và lịch phần tăng thêm.
2. Hiện số đêm thêm × giá gốc. Lễ tân xác nhận khách đồng ý. Kiểm lịch lại trong khóa ghi. Nếu vướng đơn sau, giữ nguyên ngày cũ, không tự đổi phòng.
3. Cập nhật ngày, sinh nhiệm vụ mới cho các đêm tăng, ghi ngày cũ/mới vào audit. Giữ nguyên cọc.

## UC12 · Thanh toán và bàn giao

1. Lễ tân mở dự tính của đơn IN_HOUSE. Liệt kê tiền phòng, từng dịch vụ, cọc, số dư, vật dụng và các việc đang chặn.
2. Đối chiếu người nhận, xác nhận trả vật dụng và số tiền. Nếu có lỗi thu tiền giữ nguyên đơn và phòng. Không tạo khoản thu giả.
3. Server đọc lại số dư, việc còn mở và phiên bản. Nếu khác yêu cầu tải lại. Trong một transaction tạo hóa đơn và dòng giá, ghi BALANCE nếu số dư dương, đánh dấu CHECKED_OUT, ghi người trả, giờ trả, chuyển phòng CLEANING.
4. Lễ tân bàn giao bé, in biên nhận. Khách xem hóa đơn từ lịch sử. Sau khi vệ sinh, lễ tân xác nhận CLEANING → READY. Không cần khách đăng nhập để hoàn tất tại quầy.

## UC13 · Danh mục và báo cáo

1. Quản lý thêm loại phòng, phòng, dịch vụ, cập nhật giá cho đơn mới, ngừng bán hoặc mở lại. Kiểm mã phòng duy nhất và BR07–08. Ngừng bán vẫn phục vụ cam kết cũ.
2. Chọn khoảng ngày [từ, đến) theo giờ Việt Nam. Tổng tiền thực thu = tổng DEPOSIT + BALANCE − REFUND theo ngày giao dịch. Doanh số lưu trú = tổng hóa đơn theo ngày trả. Không cộng hai chỉ số.
3. Trong tập phòng đang mở bán và không bảo trì tại thời điểm xem, hiển thị số phòng có bé / tổng số phòng. Phòng đã ngừng bán còn bé được hiển thị riêng. Mẫu số 0 hiển thị “Chưa có phòng”. Liệt kê số việc quá hạn và sự cố chưa đóng.

## UC14 · Tài khoản và kiểm tra lịch sử

1. ADMIN tạo tài khoản nhân viên theo vai trò cố định, khóa hoặc mở tài khoản. Không tự khóa, không khóa quản trị cuối cùng. Chặn khóa khi còn nhiệm vụ hoặc dịch vụ đang giao, yêu cầu chuyển giao trước.
2. Khi khóa hủy mọi phiên hiện tại. Không đổi quyền qua biểu mẫu hồ sơ khách.
3. ADMIN lọc lịch sử theo hành động, đối tượng và khoảng ngày. Chỉ đọc. Không cho sửa hoặc xóa qua giao diện.
