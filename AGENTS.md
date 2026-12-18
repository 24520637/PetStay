# Chỉ dẫn dự án PetStay

Trước khi viết code, đọc docs/01 đến 07, db/schema.sql, db/seed.sql và .agents/skills/petstay-ui/SKILL.md. Mở design/PetStay_UI.html làm mẫu tương tác. Không sửa bản đọc HTML để thay đổi yêu cầu. Nếu mâu thuẫn, ưu tiên quy tắc và quyền trong 01, tiếp đến 02, hợp đồng API và DDL. Ghi thay đổi đồng bộ trong tài liệu nguồn và migration. Không tự đổi chính sách tiền. Giao diện tiếng Việt, tên kỹ thuật tiếng Anh. Giữ nguyên file người dùng.

## Các mốc triển khai

1. Tạo workspaces, script dev, build, lint, typecheck, test, test:e2e, db:migrate và db:seed. Tạo .env.example, bỏ qua .env, file DB và session. Khởi tạo migration dựa trên SQL sẵn có. Seed danh mục idempotent và tài khoản giả cho 5 vai trò, thêm khách thứ hai và CARE thứ hai. Mật khẩu demo lấy từ biến môi trường local. Dùng clock injectable. Hoàn tất UC01,02,14.
2. Làm xuyên suốt UC03–06. Từ UI chọn bé đến DB và duyệt, cọc, hủy. Kiểm thử hai kết nối độc lập tranh cùng phòng, hết hạn và gửi lặp. Không cho UI sửa trạng thái trực tiếp.
3. Hoàn tất UC07–11. Tạo lịch, phân công, nhật ký, dịch vụ, sự cố, gia hạn. Chạy test quyền chéo và riêng tư.
4. Hoàn tất UC12–13. Chốt hóa đơn nguyên tử, in, dọn, bảo trì, báo cáo. Thử rollback. Dùng đơn mẫu có 3 đêm, tắm và tỉa để kiểm số dư 565.000.
5. Seed demo theo ngày chạy gồm PENDING, HELD, CONFIRMED, IN_HOUSE đang chăm, IN_HOUSE sắp trả và CHECKED_OUT. Dùng nhiều phòng và bé riêng, thêm phòng demo nếu cần. Đồng hồ demo cố định 14h30 chỉ khi bật cờ server local, hiển thị nhãn và tách DB demo. Không công khai endpoint đổi giờ. Cung cấp hướng dẫn reset riêng DB demo.
6. Chạy test và build, rà soát 40 ca QA, chụp màn hình local để kiểm tra desktop/mobile. Viết README chạy trên Windows PowerShell từ clone sạch, tài khoản demo, hướng dẫn khôi phục và bảng UC → route → API → test. Ghi lỗi còn lại và kết quả thật vào PROGRESS.md.

Sau từng mốc cập nhật PROGRESS.md và tiếp tục mốc kế tiếp. Khi thiếu package, chọn thư viện tương đương tương thích và ghi quyết định. Không triển khai công khai, không dùng thanh toán thật. Đạt khi đủ 5 vai trò chạy xuyên suốt với DB bền vững, không còn thao tác giả trong màn hình bắt buộc và báo cáo kiểm thử trung thực.
