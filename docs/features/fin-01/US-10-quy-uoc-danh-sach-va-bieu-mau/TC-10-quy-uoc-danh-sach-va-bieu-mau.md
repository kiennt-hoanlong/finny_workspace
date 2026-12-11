Last run: 2026-12-10
Last synced: 2026-12-10

<!-- Mode: UI (Browser) -->
<!-- Nguồn: docs/product/release-0/fin-01/examples-and-nfr.md (mục 6, dòng 8) -->

Các ô có giới hạn: Email 254, Họ và tên 200, Số điện thoại 30, Mật khẩu 128, ô tìm người dùng theo giới hạn của ô.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | NFR 8 | Hộp Thêm người dùng, gõ 201 ký tự vào Họ và tên | Ô chỉ nhận 200 ký tự, không có câu báo | PASS |
| H02 | NFR 8 | Hộp Thêm người dùng, dán 201 ký tự vào Họ và tên | Ô giữ 200 ký tự, dưới ô hiện câu NFR 8 nêu Họ và tên và 200 | PASS |
| H03 | NFR 8 | Hồ sơ của tôi, dán 31 ký tự vào Số điện thoại | Ô giữ 30 ký tự, hiện câu NFR 8 nêu Số điện thoại và 30 | PASS |
| H04 | NFR 8 | Màn hình đăng nhập, dán chuỗi dài hơn 128 ký tự vào Mật khẩu | Ô giữ 128 ký tự, hiện câu NFR 8 nêu Mật khẩu và 128 | PASS |
| H05 | NFR 8 | Màn hình đăng nhập, dán email dài hơn 254 ký tự | Ô giữ 254 ký tự, hiện câu NFR 8 nêu Email và 254 | PASS |
| H06 | NFR 8 | Hộp hỏi lại mật khẩu, Đổi mật khẩu (ba ô), ô tìm người dùng: dán chuỗi dài hơn giới hạn | Mỗi ô giữ đúng giới hạn và hiện câu NFR 8 của ô đó | PASS |
| E01 | NFR 8 | Dán chuỗi vừa đúng giới hạn | Không có câu báo | PASS |
| E02 | NFR 8 | Sau câu báo của H02, gõ thêm hoặc xóa một ký tự | Câu báo biến mất | PASS |
| E03 | NFR 8 | Ô đã có 190 ký tự, bôi đen 5 ký tự rồi dán 20 ký tự | Ô giữ 200 ký tự, hiện câu báo (5 ký tự bị thay được trừ khi tính) | PASS |
