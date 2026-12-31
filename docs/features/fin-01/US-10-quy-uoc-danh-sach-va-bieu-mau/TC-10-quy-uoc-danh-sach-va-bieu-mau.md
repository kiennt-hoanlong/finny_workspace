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

## Case của TASK-1571 (bug, 2026-12-30)

Đặc tả: `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H07 | Mục 6 dòng 8, MSG-CHUNG-20 | TASK-1571. Dán quá giới hạn vào mọi ô chữ có giới hạn ở biểu mẫu của FIN-01; dán chữ nhiều dòng. Kiểm: test frontend (`fin01-fields.test.tsx`, `limited-input.test.tsx`, `login-attempt-list.test.tsx`, `payroll-confirmation.test.tsx`), test quét mã nguồn (`fin02-source.test.ts`), app thật | Ô giữ đúng giới hạn, dưới ô hiện câu MSG-CHUNG-20 nêu tên ô và số ký tự | PASS | artifacts/H07-buoc-1-dan-210-ky-tu.png, artifacts/H07-buoc-2-dan-nhieu-dong.png |
| E04 | Mục 6 dòng 8 | TASK-1571. Kéo thả chữ vào ô, hoặc bàn phím chèn cả cụm chữ quá giới hạn. Kiểm: test frontend, app thật | Cắt và báo như khi dán; gõ từng ký tự thì vẫn không có câu báo | PASS | artifacts/E04-buoc-1-chen-ca-cum-chu.png |

Ngoài H07: số CCCD, mã số thuế, số BHXH, số tài khoản ngân hàng. Đặc tả kiểm dạng số khi Lưu, không đặt số ký tự tối đa cho câu MSG-CHUNG-20; ba ô số cá nhân chỉ giữ 20 chữ số đầu và số quá dài bị từ chối khi Lưu.
