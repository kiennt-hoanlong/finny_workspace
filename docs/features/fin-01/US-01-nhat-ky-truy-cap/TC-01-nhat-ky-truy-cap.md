Last run: 2026-12-10
Last synced: 2026-12-10

<!-- Mode: Backend (Integration) -->
<!-- Nguồn: docs/product/release-0/fin-21/uc-4-01-ghi-nhat-ky-truy-cap-tu-dong.md, docs/product/release-0/fin-21/sequences.md#1-ghi-một-dòng-nhật-ký -->

Story chưa có endpoint: mỗi case gọi hàm ghi nhật ký trên Postgres thật (stack `docker-compose.test.yml`) rồi đọc bảng `audit_logs`.
"Lần lưu" là một transaction có ghi một dòng `products` kèm dòng nhật ký. Người thao tác là một user tạo riêng cho case.

| ID  | Nhánh   | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ------- | --------------------- | ---------------- | ------- |
| H01 | Chính   | Người dùng U, pháp nhân C, thao tác Sửa trên một bản ghi, có IP, thiết bị, mã truy vết | Thêm đúng 1 dòng: số thứ tự = dòng trước + 1, thời điểm, thao tác, loại đối tượng, mã kiểm tra 64 ký tự, cùng pháp nhân, người thao tác, phân hệ, bản ghi, IP, thiết bị, mã truy vết, nguồn Người dùng thao tác | PASS |
| H02 | QT-03   | Một lần lưu ghi 1 dòng dữ liệu và 1 dòng nhật ký, hoàn tất | Cả dòng dữ liệu và dòng nhật ký đều có trong DB | PASS |
| H03 | 3a      | Một lần lưu tác động 3 bản ghi | 3 dòng nhật ký, số thứ tự liền nhau, cùng mã truy vết, mỗi dòng một bản ghi | PASS |
| H04 | QT-05   | Ghi lần lượt Thêm, Sửa, Xóa, Đăng nhập, nơi gọi đưa đủ cả giá trị trước và sau | Thêm: trước trống. Xóa: sau trống. Sửa: có cả hai. Đăng nhập: cả hai trống, không có bản ghi, phân hệ và pháp nhân (QT-07) | PASS |
| H05 | 5a      | Ghi với nguồn Việc chạy theo lịch, không có người dùng | Người thao tác, IP, thiết bị đều trống; nguồn đúng giá trị đã đưa | PASS |
| H06 | 5b      | Ghi việc Khóa trên một tài khoản người dùng đang giữ vai trò ở 2 pháp nhân | Pháp nhân trống; pháp nhân liên quan gồm đúng 2 pháp nhân đó | PASS |
| H07 | QT-33 b | Ghi 5 dòng rồi tính lại mã kiểm tra của cả chuỗi từ dòng đầu | Mã tính lại khớp mã đã lưu ở cả 5 dòng; mã mỗi dòng đổi khi đổi mã của dòng trước | PASS |
| H08 | QT-09   | Ghi Thêm rồi Xóa trên một bản ghi, bản ghi bị xóa khỏi DB | Hai dòng nhật ký vẫn còn; dòng Xóa có đủ giá trị trước khi xóa | PASS |
| H09 | 2a      | Ghi dòng Bị từ chối với đường dẫn, việc, lý do; không có bản ghi; không ghi dữ liệu nào | Có 1 dòng Bị từ chối, giá trị sau gồm ba thông tin đó, pháp nhân là công ty đang làm việc; bảng dữ liệu không đổi | PASS |
| E01 | QT-33 a | 20 lần lưu chạy cùng lúc, mỗi lần ghi 1 dòng | Đủ 20 dòng mới; số thứ tự liền nhau, không trùng, không bỏ số; chuỗi mã kiểm tra khớp | PASS |
| E02 | QT-33 a | Lần lưu thứ nhất ghi nhật ký rồi bị hủy; lần lưu thứ hai hoàn tất | Dòng của lần thứ hai mang số liền sau dòng cuối trước đó: không có số bị bỏ | PASS |
| E03 | QT-34   | Giá trị trước, sau có `passwordHash`, `refreshTokenHash`, mật khẩu và token ở cả cấp ngoài lẫn lồng bên trong | Dòng lưu không còn khóa nào trong số đó; các trường khác giữ nguyên | PASS |
| E04 | QT-21a  | Giá trị trước, sau có CCCD 12 số, mã số thuế, số sổ BHXH, số tài khoản, ở cấp ngoài và lồng bên trong | Đọc thẳng DB: không nơi nào trong dòng có các số đó ở dạng đọc được. Giải mã bằng khóa của hệ thống: ra đúng từng số gốc. Các trường khác lưu nguyên | PASS |
| E06 | QT-21a  | Ghi hai dòng có cùng một số CCCD | Hai giá trị lưu trong DB khác nhau (không đoán được hai dòng cùng số); cả hai giải mã ra cùng số gốc | PASS |
| E07 | QT-33 b | Dòng có trường mã hóa; tính lại chuỗi mã kiểm tra mà không dùng khóa mã hóa | Chuỗi vẫn khớp: mã kiểm tra tính trên nội dung đã lưu | PASS |
| E05 | QT-33 b | Sửa thẳng nội dung dòng thứ 3 trong 5 dòng (tắt chặn sửa ở DB thử), rồi tính lại chuỗi | Phép kiểm báo lệch từ đúng dòng thứ 3 | PASS |
| E08 | QT-33 a | Một lần lưu gọi hàm ghi hai lần: 1 dòng rồi 2 dòng | 3 dòng số thứ tự liền nhau; chuỗi mã kiểm tra khớp | PASS |
| R01 | 6a      | Trong một lần lưu: ghi dữ liệu trước, rồi ghi nhật ký với thao tác không hợp lệ | Hàm ghi báo lỗi; cả lần lưu bị hủy; dòng dữ liệu không có trong DB; không có dòng nhật ký mới | PASS |
| R02 | QT-06   | Gửi lệnh UPDATE thẳng vào một dòng `audit_logs` | DB từ chối; dòng giữ nguyên | PASS |
| R03 | QT-06   | Gửi lệnh DELETE thẳng vào một dòng `audit_logs` | DB từ chối; dòng vẫn còn | PASS |
| R05 | QT-21a  | Sửa thẳng một ký tự trong giá trị đã mã hóa (tắt chặn sửa ở DB thử) rồi giải mã | Giải mã báo lỗi, không trả về số sai | PASS |
| R04 | Chính   | Ghi thiếu loại đối tượng, hoặc loại đối tượng ngoài danh sách | Hàm ghi báo lỗi; không có dòng nào được ghi (QT-04, QT-09 a) | PASS |
| R06 | QT-06   | Gửi lệnh TRUNCATE thẳng vào `audit_logs`, và TRUNCATE bảng `users` kèm CASCADE | DB từ chối cả hai; các dòng nhật ký vẫn còn | PASS |
| H10 | 6a | v2.39. Quản trị viên sửa số điện thoại một người dùng; lần ghi dòng nhật ký bị làm hỏng (test chặn câu lệnh ghi nhật ký) | Trả 500 với mã AUDIT_LOG_WRITE_FAILED; số điện thoại trong DB không đổi; không có tin nào vào hàng chờ | PASS |
| H11 | 6a | v2.39. Màn hình nhận lỗi mã AUDIT_LOG_WRITE_FAILED khi lưu hộp Sửa người dùng | Hộp vẫn mở, giữ dữ liệu đã nhập, hiện câu báo 6a nguyên văn | PASS |
| R07 | 6a | v2.39. Lỗi 500 khác không phải do nhật ký | Vẫn trả mã INTERNAL_ERROR và màn hình hiện câu lỗi chung, không hiện câu 6a | PASS |
