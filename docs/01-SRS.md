# 01 · PetStay làm gì?

PetStay là website quản lý khách sạn chó mèo tại một cơ sở. Khách chọn chỗ ở, gửi hướng dẫn chăm sóc và xem nhật ký từ xa. Lễ tân quản lý cam kết giữ phòng và bàn giao. Nhân viên chăm sóc ghi nhận công việc tại phòng. Quản lý điều phối người, phòng và dịch vụ. Quản trị viên kiểm soát quyền truy cập.

## Bài toán và mục tiêu

Giả định khảo sát cho đồ án, cần xác nhận nếu áp dụng thực tế. Khi lịch đặt nằm trong bảng tính, hướng dẫn ăn nằm trong tin nhắn và tiền cọc ghi ở sổ riêng, lễ tân khó biết phòng nào thực sự trống. Ca sau dễ bỏ sót việc và khách khó kiểm tra hóa đơn. Website liên kết tất cả thông tin qua mã đơn PS-xxxxxx. Mỗi vai trò nhìn thấy công việc tiếp theo và người chịu trách nhiệm.

| Vấn đề | Hệ thống xử lý | Tiêu chí nghiệm thu |
|---|---|---|
| Hai lễ tân cùng duyệt | Khóa ghi và kiểm tra lại lịch | Chỉ một đơn giữ được cùng phòng cùng đêm |
| Quên việc khi đổi ca | Nhiệm vụ theo ngày, người, giờ | Mỗi việc hoàn tất có một nhật ký |
| Khách lo khi xa bé | Dòng thời gian riêng | Chủ thấy cập nhật sau khi tải lại, chủ khác không xem được |
| Thu nhầm tiền | Chốt giá và đối soát giao dịch | Tái lập đúng từng dòng hóa đơn dù bảng giá đổi |
| Phòng chưa dọn | Chặn nhận bé tiếp theo | Chỉ mở sau xác nhận vệ sinh |

## Phạm vi và quyền

Một tài khoản một vai trò. Khách vãng lai chỉ xem giới thiệu, điều kiện, giá, đăng ký và đăng nhập. Mọi quyền ngoài bảng mặc định bị từ chối. Nhân viên dùng tài khoản riêng.

| Vai trò | Được làm | Giới hạn |
|---|---|---|
| CUSTOMER | Hồ sơ bé, tìm phòng, đặt, hủy, cọc demo, dịch vụ, nhật ký, hóa đơn | Chỉ dữ liệu của mình, không tự chọn giá hay nhân viên |
| RECEPTION | Xem hàng đợi, duyệt và gán phòng, từ chối, hoàn cọc demo, nhận/trả, gia hạn, thu tiền, ghi nhận dọn phòng | Không sửa giá, không sửa nhật ký |
| CARE | Xem bé và hướng dẫn của nhiệm vụ được giao, ghi nhật ký, báo sự cố, hoàn tất dịch vụ được giao | Không xem tài chính, số điện thoại chủ hay phòng khác |
| MANAGER | Phòng, loại phòng, bảng giá, phân công, xử lý yêu cầu dịch vụ, sự cố và báo cáo | Không cấp quyền hoặc thay lễ tân thu tiền |
| ADMIN | Tạo nhân viên, khóa/mở tài khoản, xem lịch sử thao tác | Không đọc nhật ký riêng hay sửa tiền |

Phạm vi bắt buộc gồm UC01–UC14. Ngoài phạm vi gồm cổng tiền thật, kê đơn, giao nhận tận nhà, nhiều chi nhánh, đặt nhiều bé chung phòng, chat trực tuyến và khuyến mãi. Ảnh nhật ký là phần mở rộng. Bản đầu dùng avatar minh họa và ghi chú chữ.

## Quy tắc đề xuất cho bản demo

- BR01. Giờ Việt Nam Asia/Ho_Chi_Minh. Nhận 14h–trước 20h ngày đến, trả trước hoặc đúng 11h ngày đi. Từ 1 đến 30 đêm. Cho đặt hôm nay trước 14h. Mọi thời hạn dựa trên đồng hồ server. Dùng ngày địa phương cho lịch, thời điểm UTC cho sự kiện.
- BR02. Phòng phù hợp khi đúng loài và cân nặng không vượt ngưỡng. Một phòng một bé. Hai lịch giao nhau khi startA < endB và startB < endA. Ngày đi không chiếm đêm. Chỉ HELD, CONFIRMED và IN_HOUSE chiếm lịch. PENDING chưa giữ chỗ. Kiểm tra cả trùng bé và trùng phòng.
- BR03. Duyệt tạo giữ chỗ đến thời điểm sớm hơn giữa 30 phút sau duyệt và 20h ngày đến. Hết hạn khi now >= deadline. Cọc bằng 30% tiền phòng ban đầu, làm tròn lên đến đồng. Cọc thành công mới xác nhận. Không thu lại khi gia hạn.
- BR04. Khách hủy trước nhận phòng. Hoàn toàn bộ cọc nếu còn ít nhất 24 giờ tới 14h ngày đến, nếu muộn hơn thì giữ cọc. Cơ sở từ chối nhận vì không thể bố trí an toàn thì hoàn đủ. Hoàn là giao dịch riêng trong cùng giao dịch dữ liệu với hủy. Từ 20h chưa nhận thì NO_SHOW và giữ cọc. Đơn chờ chưa duyệt quá giờ chuyển EXPIRED.
- BR05. Giá phòng chốt lúc gửi đơn. Mỗi yêu cầu dịch vụ ứng với một lần, chốt giá lúc yêu cầu, chỉ tính khi DONE. Trả sớm vẫn tính số đêm đã cam kết. Trả sau 11h ngày đi hiển thị cảnh báo, không tự thu phụ phí. Quá ngày phải báo quản lý và chặn nhận trùng thực tế. Không tự gia hạn.
- BR06. Giá phòng × số đêm đã cam kết + tổng dịch vụ DONE = tổng hóa đơn. Đã thu ròng = cọc + thu cuối − hoàn. Còn phải thu = tổng hóa đơn − đã thu ròng. Tiền là số nguyên VND. Không cho thu vượt, thu âm hoặc tự chỉnh hóa đơn đã chốt.
- BR07. Phòng có trạng thái vận hành READY, OCCUPIED, CLEANING, MAINTENANCE. Lịch tương lai độc lập với trạng thái hiện tại. Loại phòng bảo trì khỏi tìm kiếm. Phòng đang ở được đặt cho sau ngày đi. Chỉ READY mới nhận khách. Phòng đang vệ sinh không hiện cho hôm nay. Không mở bảo trì khi còn cam kết hiện tại hoặc tương lai.
- BR08. Tên, loài, cân nặng, hướng dẫn ăn, liên hệ khẩn cấp bắt buộc. Khóa sửa/ẩn hồ sơ khi còn đơn PENDING hoặc chiếm lịch. Lưu bản sao thông tin lúc đặt. Không xóa lịch sử. Không cho đổi loài, giới hạn cân nặng hay loại của phòng khi có đơn liên quan đang mở.
- BR09. Mỗi đêm tạo hai nhiệm vụ vào 16h ngày bắt đầu đêm (ăn) và 08h sáng hôm sau (kiểm tra). Đây là lịch minh họa. Quản lý giao từng việc hoặc theo lô. Trước trả bé phải hoàn tất việc đến hạn, đóng sự cố, xử lý hết dịch vụ. Khi trả sớm tự hủy việc chưa đến hạn, ghi lý do.
- BR10. Mọi cập nhật nhạy cảm ghi người thực hiện, thời điểm, đối tượng, hành động và lý do nếu từ chối/hủy. Không ghi mật khẩu, mã phiên hay nội dung riêng tư vào log.

## Chất lượng và ranh giới triển khai

Mục tiêu kiểm thử cục bộ với 20 phòng, 1.000 đơn và 5 phiên đồng thời. P95 tìm phòng dưới 1 giây, báo cáo 30 ngày dưới 2 giây sau làm nóng, đo 50 lượt và ghi cấu hình máy. Hỗ trợ màn hình 360–1440px, bàn phím, phóng to 200%, thông báo lỗi bằng chữ. Sau khởi động lại vẫn còn dữ liệu. Sao lưu SQLite bằng backup API, thử khôi phục sang file mới và so số đơn, tổng tiền. Dùng dữ liệu giả cho demo. Trước vận hành thật cần thẩm định riêng chính sách lưu dữ liệu, nghiệp vụ, thanh toán và bảo mật.
