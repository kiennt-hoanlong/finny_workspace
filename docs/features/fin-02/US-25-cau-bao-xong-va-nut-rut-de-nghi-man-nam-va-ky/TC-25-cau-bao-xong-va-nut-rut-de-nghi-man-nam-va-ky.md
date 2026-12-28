# TC-25: câu báo xong, nút Rút đề nghị, câu mở năm

Last run: 2026-12-28 (frontend `test:ci`)
Last synced: 2026-12-28

<!-- Mode: Mixed -->

"Ở góc" nghĩa là câu nằm ngoài vùng nội dung của trang, trong Toast. Mọi case chạy bằng test của frontend với API giả lập, trừ R07 (cả e2e backend và frontend) và R08 (e2e backend). Case có ảnh đã bấm lại trên app thật (backend và database thật); ở H01 chỉ lần khóa đầu là lỗi 500 giả lập.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | V6 | Khóa kỳ 08/2025 lỗi 500; mở lại hộp, khóa được | "Đã khóa kỳ 08/2025 của Hoàn Long" ở góc; khung đỏ mất | PASS | artifacts/H01-buoc-1-khoa-ky-loi.png, artifacts/H01-buoc-2-khoa-duoc-khung-do-mat.png |
| H02 | V11 | Xuất 3 tài khoản ra Excel | "Đã xuất 3 tài khoản ra Excel" ở góc (Bảng 3.2 dòng 2) | PASS | |
| H03 | V11 | Mở năm 2026 | Câu "Đã mở năm..." ở góc, hết 5 giây thì mất | PASS | artifacts/H03-buoc-1-mo-nam-cau-bao-o-goc.png |
| H04 | V11 | Sửa năm, lưu | "Đã lưu năm tài chính 2025" ở góc | PASS | artifacts/H04-buoc-1-luu-nam-cau-bao-o-goc.png |
| H05 | V11 | Gửi Tổng giám đốc ngày phát hành | Câu "Đã gửi..." ở góc | PASS | |
| H06 | V11 | Xóa năm | "Đã xóa năm tài chính 2025" ở góc | PASS | |
| H07 | V11 | Thêm, sửa, ngừng dùng, dùng lại, xóa tài khoản | Câu của Bảng 3.2 dòng 1 ở góc | PASS | |
| H08 | T6 | Người đề nghị chỉ có quyền Xem mở danh sách năm | Cột Thao tác còn, có đúng một nút "Rút đề nghị" | PASS | artifacts/H08-buoc-1-khong-quyen-sua-van-rut-duoc.png |
| H09 | T6, V11 | Người ở H08 rút đề nghị | Gửi một lệnh rút; câu "Đã rút đề nghị..." ở góc | PASS | artifacts/H09-buoc-1-da-rut-de-nghi.png |
| H10 | T10 | Năm đầu tiên, chọn kỳ 07/2026, rồi chọn lại 01/2026 | Câu nói các kỳ trước 07/2026 Đã khóa; rồi về câu cũ | PASS | artifacts/H10-buoc-1-cau-mo-nam-co-ky-khoa-san.png |
| E01 | V6 | Như H01, hộp mở lại nhưng chưa bấm Khóa kỳ | Khung đỏ còn | PASS | |
| E02 | V6 | Kiểm tra sổ báo lệch, kiểm tra lại thì khớp | Khung đỏ mất | PASS | |
| E03 | V11 | Sau H03: Back, rồi Forward; đọc lại trạng thái của địa chỉ như khi tải lại trang | Câu mở năm không hiện lại, không nằm trong trạng thái của địa chỉ | PASS | |
| E04 | V11 | Mở năm dưới React StrictMode | Toast hiện đúng một lần | PASS | |
| E05 | V11 | Dùng lại tài khoản bị lỗi, bấm lại thì được | Câu ở góc; khung đỏ mất | PASS | |
| E06 | V11 | Xuất Excel bị từ chối, rồi ngừng dùng tài khoản được | Khung đỏ của lần xuất không hiện lại | PASS | |
| E07 | T10 | Chọn kỳ 07/2026 rồi đổi Năm sang 2025 | Kỳ đầu tiên về kỳ 1, câu về câu cũ của năm 2025 | PASS | |
| E08 | V6 | Kiểm tra sổ kỳ 07/2025 báo lệch, rồi kiểm kỳ 08/2025 thì khớp | Câu đỏ của kỳ 07/2025 còn | PASS | |
| E09 | V6 | Kỳ 07/2025 và 08/2025 đều báo lệch; kiểm lại kỳ 07/2025 thì khớp | Hai câu đỏ cùng hiện; sau đó chỉ còn câu của kỳ 08/2025 | PASS | |
| R01 | V11 | Mở năm, sửa năm: có ngày phát hành, thiếu tệp (3e) | Câu nhắc 3e là khung trong trang, câu xong ở góc | PASS | |
| R02 | T6 | Người khác, chỉ có quyền Xem | Không có nút nào | PASS | |
| R03 | T6 | Người đề nghị ở công ty ngừng hoạt động | Không có nút nào | PASS | |
| R04 | V11 | Dùng lại tài khoản bị lỗi | Câu lỗi là khung đỏ trong trang | PASS | |
| R05 | V5 | Pháp nhân ngừng hoạt động khi hộp Khóa kỳ đang mở; bấm Khóa kỳ | "Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" (MSG-CHUNG-08) trong hộp | PASS | |
| R06 | V5 | Như R05 với hộp Mở lại kỳ | Như R05 | PASS | |
| R07 | mục 2.3 dòng 9 | Gửi thẳng lệnh Khóa kỳ, rồi Mở lại kỳ, với lý do 1.001 ký tự; gửi lại với 1.000 ký tự | 400 `PERIOD_LOCK_REASON_TOO_LONG` (Mở lại kỳ: trước khi hỏi mật khẩu), không lưu, không tạo lượt đối soát; hộp hiện "Lý do tối đa 1.000 ký tự. Hãy rút gọn"; 1.000 ký tự thì làm được | PASS | |
| R08 | mục 2.3 dòng 9 | Kỳ cần Tổng giám đốc xác nhận mở lại; gửi thẳng lý do 501 ký tự | 400 `APPROVAL_REASON_TOO_LONG` của hộp gửi chung, không tạo đề nghị | PASS | |
