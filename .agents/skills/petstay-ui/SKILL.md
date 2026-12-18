---
name: petstay-ui
description: Thiết kế, triển khai và rà soát giao diện PetStay bằng React, từ trang đặt phòng thân thiện với chủ chó mèo đến các màn hình nghiệp vụ theo vai trò.
---

# PetStay UI

Đọc docs/06-UX.md, docs/01-SRS.md và design/PetStay_UI.html từ gốc repo. Dùng hình mẫu về bố cục và màu. Bỏ chuyển vai và dữ liệu giả khi tích hợp. Không sửa BR để khớp prototype.

1. Xác định người dùng, quyết định chính của trang và dữ liệu cần nhìn trước khi hành động. Dùng tiếng Việt tự nhiên. Chỉ một nút ưu tiên cho mỗi nhóm hành động. Luôn nói rõ đang gửi yêu cầu hay đã giữ phòng.
2. Định nghĩa token CSS. Nền #FFFBF3, mặt thẻ #FFFFFF, chữ #302744, chữ phụ #625970, nút #6040BE chữ trắng, lavender #F1EBFF, nắng #FFDF92, mint #BDEBD8, lỗi #9C302C. Chữ đậm trên pastel. Font Nunito hoặc Be Vietnam Pro có dấu tiếng Việt nếu có asset hợp lệ, dự phòng Trebuchet MS và Arial. Body 16/24, chú thích 14/20, tiêu đề khối 24/32, hero 32–54px. Khoảng cách 4,8,12,16,24,32,48. Bo nút 14–16, thẻ 24, hero 36.
3. Khung desktop tối đa 1120px. Trang đặt dùng cột 1.75fr 1fr, gap 24. Dưới 760px xếp một cột, tóm tắt sau chọn phòng. Không che CTA bằng thanh cố định. Bảng dài đổi thành thẻ có nhãn. Khu nhân viên giảm minh họa, giữ mã phòng và hạn giờ nổi bật.
4. Dùng lại cặp chó mèo CSS của mẫu hoặc tạo component tương đương. Chỉ trang chào, đặt và trạng thái trống có mascot. Chuyển động nhẹ 150–200ms khi hover, hỗ trợ prefers-reduced-motion. Không dùng emoji thay nhãn thao tác.
5. Dùng radio thật cho chọn một phòng, label rõ ràng, focus 3px, vùng bấm tối thiểu 44px. Thông báo tổng mới qua aria-live polite. Dialog có tiêu đề, focus và thao tác hủy. Không chỉ dựa vào màu. Kiểm tương phản 4.5:1 với chữ thường. Dùng Intl vi-VN và định dạng ngày địa phương.
6. Thiết kế đủ loading, empty, error, disabled, success, stale và 403. Không hiện thành công trước khi API commit. Không dùng nút giả, toast thay hóa đơn hoặc localStorage làm database.
7. Chạy browser test tại 360, 768, 1366px. Kiểm tên dài, số tiền lớn, bàn phím, zoom 200%, focus, không tràn ngang. Thử hết hạn cọc và 409. Ghi lại màn hình đã kiểm và lỗi còn lại.
