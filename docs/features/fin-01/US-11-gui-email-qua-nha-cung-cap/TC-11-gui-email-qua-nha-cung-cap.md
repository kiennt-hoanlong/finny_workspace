Last run: 2026-12-17
Last synced: 2026-12-16

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md, sequences.md#5, #6, #12, #20; rules.md QT-04, QT-10 e, QT-47.3, Bảng 3.3d -->

Case "trên dev": backend chạy `MAIL_PROVIDER=resend` với domain gửi đã xác minh (`finny-dev.hoanlong.tech`); hộp thư nhận là hộp thư thật của người kiểm (địa chỉ dạng `+` về cùng hộp thư). Lần chạy 2026-12-17 dùng backend local trên database trống dựng bằng `setup --data`, vì nhánh chưa deploy lên dev. Case lỗi nhà cung cấp chạy bằng test tích hợp có giả lập API Resend (mã trả về, chậm, đứt mạng).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Thêm người dùng, cấp lại mật khẩu tạm, mở khóa, đổi email khi mật khẩu tạm còn hạn, `setup --data`, `setup --resend`, thông báo đã lưu (email bảo mật, kiểm soát) | 7/7 | H01–H06, H08 |
| Phân vùng | `MAIL_PROVIDER`: không đặt, `smtp`, `resend`, giá trị lạ | 4/4 | E01, H07, H01, R02 |
| Bảng quyết định | Nhà cung cấp × cấu hình bắt buộc: resend có/thiếu `RESEND_API_KEY`; smtp có/không user, pass | 3/3 cột (smtp không user là local như nay) | H01, R01, H07 |
| Phụ thuộc bên ngoài | Resend: 4xx không thử lại, 429, 5xx, quá thời gian chờ, đứt mạng; SMTP: từ chối kết nối | 6/6 | R03, E04, E02, R04, R05, R08 |
| Trạng thái × thao tác | Thông báo đã lưu: chờ gửi → đã gửi; chờ gửi → lỗi thử lại được → thử lại; lỗi không thử lại → dừng | 3/3 chuyển | H06, E02, R03 |
| Đồng thời | Một thông báo gửi hai lần cùng lúc, cùng khóa chống trùng | 2/2 | E03, E05 |
| Mốc thời gian | Thời gian chờ nhà cung cấp 10 giây | 1/1 | R04 |
| Bảo mật nhật ký | Mật khẩu tạm, `RESEND_API_KEY` không vào log | 1/1 | R06 |
| Trường nhập | Không có trường mới trên màn hình | — | — |
| Danh sách, phân quyền | Không đổi so với US-06 | — | — |
| Ngoài phạm vi | Giao diện HTML email, kênh Lark, gửi lại email mật khẩu tạm, webhook trạng thái giao thư | — | Theo out_of_scope của story |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | QT-04 a | Trên dev, quản trị viên thêm người dùng với email là hộp thư thật của người kiểm | Hộp thư nhận email "Finny: mật khẩu tạm" đúng chữ Bảng 3.3d; đăng nhập bằng mật khẩu đó vào màn hình đổi mật khẩu; log Resend có một email gửi tới địa chỉ đó | PASS | artifacts/H01-buoc-1-da-tao-tai-khoan-da-gui-mat-khau.png, artifacts/H01-buoc-2-dang-nhap-vao-doi-mat-khau.png |
| H02 | QT-04 a | Trên dev, quản trị viên cấp lại mật khẩu tạm cho tài khoản ở H01 | Email mật khẩu tạm mới tới hộp thư thật; mật khẩu cũ không đăng nhập được, mật khẩu mới thì được | PASS | artifacts/H02-buoc-1-da-cap-lai-mat-khau-tam.png, artifacts/H02-buoc-3-dang-nhap-mat-khau-moi.png |
| H03 | QT-10 e | Trên dev, khóa rồi mở khóa tài khoản ở H01 | Nhận email "Finny: tài khoản đã khóa" rồi email mật khẩu tạm mới; đăng nhập được bằng mật khẩu mới | PASS | artifacts/H03-buoc-2-mo-khoa-da-gui-mat-khau-tam.png, artifacts/H03-buoc-3-dang-nhap-mat-khau-sau-mo-khoa.png |
| H04 | QT-47.3 f | `setup --data` trên database trống, tệp dữ liệu dùng hộp thư thật của người kiểm, backend dùng `MAIL_PROVIDER=resend` | Mỗi tài khoản trong tệp nhận email mật khẩu tạm; báo cáo của lệnh ghi đã gửi | PASS |  |
| H05 | QT-47.3 g | `setup --resend <email> --run-by "<họ tên>"` cho tài khoản chưa từng đăng nhập ở H04 | Nhận email mật khẩu tạm mới; báo cáo của lệnh ghi đã gửi | PASS | artifacts/H05-buoc-2-dang-nhap-mat-khau-tam-resend.png |
| H06 | Bảng 3.3d | Trên dev, nhập sai mật khẩu 5 lần cho tài khoản ở H01 | Nhận email "Finny: tài khoản bị khóa tạm" qua Resend, nội dung như trước khi đổi; dòng `notification_outbox` là SENT | PASS | artifacts/H06-buoc-1-sai-5-lan-bi-khoa-tam.png |
| H07 | Chính | Local, `MAIL_PROVIDER=smtp` với Mailpit; thêm người dùng | Mailpit nhận email mật khẩu tạm như trước | PASS | artifacts/H07-buoc-1-smtp-mailpit-da-gui.png |
| H08 | QT-04 e | Trên dev, đổi email của tài khoản khi mật khẩu tạm còn hạn sang hộp thư thật thứ hai | Địa chỉ mới nhận mật khẩu tạm mới; cả hai địa chỉ nhận email "Finny: email đăng nhập đã đổi" | PASS | artifacts/H08-buoc-1-doi-email-khi-mat-khau-tam-con-han.png, artifacts/H08-buoc-2-dang-nhap-email-moi.png |
| E01 | Chính | Khởi động backend không đặt `MAIL_PROVIDER` | Dùng SMTP như hiện nay; thêm người dùng thì Mailpit nhận email | PASS | artifacts/E01-buoc-1-mac-dinh-smtp-da-gui.png |
| E02 | Bảng 3.3d | Thông báo đã lưu; Resend trả 500 ở lần đầu, 200 ở lần thử lại | Đúng một email đi; hai lần gọi Resend mang cùng khóa chống trùng `notice/<id>`; dòng outbox SENT, `attempts` = 2 | PASS |  |
| E03 | Bảng 3.3d | Cùng một thông báo được gửi hai lần cùng lúc | Cả hai lần gọi mang cùng khóa chống trùng; Resend chỉ gửi một email | PASS |  |
| E04 | Bảng 3.3d | Thông báo đã lưu; Resend trả 429 | Lỗi được xếp vào loại thử lại được; thông báo được thử lại theo lịch | PASS |  |
| E05 | Bảng 3.3d | Hai lần gửi cùng một thông báo trùng lúc; Resend trả 409 `concurrent_idempotent_requests` cho lần sau | Lỗi 409 này được thử lại; lần thử lại cùng khóa nhận kết quả của lần đầu, dòng outbox về SENT, chỉ một email đi. 409 vì cùng khóa khác nội dung thì không thử lại | PASS |  |
| R01 | Chính | `MAIL_PROVIDER=resend`, không đặt `RESEND_API_KEY` | Backend không khởi động; lỗi nêu tên biến thiếu, không in giá trị env | PASS |  |
| R02 | Chính | `MAIL_PROVIDER=sendgrid` | Backend không khởi động; lỗi nêu các giá trị hợp lệ | PASS |  |
| R03 | QT-04 | Resend từ chối địa chỉ gửi chưa xác minh (403 hoặc 422) khi thêm người dùng | Tài khoản vẫn được tạo; màn hình báo mật khẩu tạm chưa gửi được như hiện nay (`isMailed` false); outbox FAILED; không thử lại | PASS | artifacts/R03-buoc-1-tao-tai-khoan-chua-gui-duoc-mat-khau.png |
| R04 | QT-04 | Resend không trả lời quá 10 giây khi cấp lại mật khẩu tạm | Lời gọi dừng sau khoảng 10 giây; việc cấp lại đã lưu; `isMailed` false; không tự gửi lại | PASS |  |
| R05 | Bảng 3.3d | Đứt mạng tới Resend khi gửi thông báo đã lưu | Outbox FAILED với lý do; thông báo được thử lại theo lịch | PASS |  |
| R06 | FIN-04 QT-41 | Gây lỗi gửi ở R03 và R04, rồi đọc log backend | Log không chứa mật khẩu tạm và `RESEND_API_KEY`; lý do lỗi nằm ở dòng outbox của người nhận | PASS |  |
| R07 | QT-04 | Resend trả 500 khi gửi email mật khẩu tạm | Chỉ một lần gọi Resend; email mật khẩu tạm không được gửi lại tự động | PASS |  |
| R08 | Bảng 3.3d | `MAIL_PROVIDER=smtp`, máy chủ SMTP từ chối kết nối khi gửi thông báo đã lưu | Lỗi xếp vào loại thử lại được như trước; outbox FAILED rồi được thử lại | PASS |  |
