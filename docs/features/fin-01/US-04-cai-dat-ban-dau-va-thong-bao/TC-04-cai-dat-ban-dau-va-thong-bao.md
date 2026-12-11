Last run: 2026-12-10
Last synced: 2026-12-10

<!-- Mode: Backend (Integration) -->
<!-- Nguồn: docs/product/release-0/fin-01/sequences.md#20-cài-đặt-ban-đầu-và-lệnh-khôi-phục, docs/product/release-0/fin-01/rules.md (QT-46, QT-47, Bảng 3.3a, 3.3d, 3.5) -->

Dữ liệu chung: database trống (chỉ có chín vai trò và danh mục ô quyền), tệp dữ liệu mẫu theo Bảng 3.5. Email không ra ngoài: test thu lại mọi email ứng dụng gửi.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | QT-47.1 | Chạy script cài đặt với tệp mẫu | Có Hoàn Long (không có công ty mẹ) và Mindra (công ty mẹ Hoàn Long, tỷ lệ 92,00); cả hai Được kiêm nhiệm; người đại diện và Kế toán trưởng đúng người | PASS |
| H02 | QT-47.2 | Như H01 | Tám phòng ban đúng tên, mã lấy từ tệp; trưởng phòng đúng người, Ban Tổng giám đốc và Ban Giám đốc không có trưởng phòng | PASS |
| H03 | QT-47.3 | Như H01 | Tám tài khoản và tám hồ sơ nhân viên nối với nhau, mỗi hồ sơ ở đúng phòng ban, ngày vào làm theo tệp, số CCCD để trống | PASS |
| H04 | QT-47.4 | Như H01 | Vai trò của từng người ở từng pháp nhân đúng danh sách QT-47.4 a; không ai giữ Thủ quỹ | PASS |
| H05 | Bảng 4.11c | Như H01 | Ma trận quyền của chín vai trò đúng từng ô của Bảng 4.11c cho bảy hàng Release 0 | PASS |
| H06 | QT-47.6 b | Như H01 | Mỗi bản ghi nạp sẵn có đúng một dòng nhật ký Thêm, nguồn Cài đặt, không có người thao tác; chuỗi mã kiểm tra của nhật ký tính lại vẫn khớp | PASS |
| H07 | QT-47.3 f | Như H01 | Tám email "Finny: mật khẩu tạm" tới đúng tám địa chỉ, nội dung theo mẫu Bảng 3.3d, hạn 24 giờ sau lúc cài đặt | PASS |
| H08 | QT-04 c | Đăng nhập bằng mật khẩu tạm trong email của Quản trị viên | Đăng nhập được, bị buộc đổi mật khẩu; phiên mở ở pháp nhân có vai trò | PASS |
| H09 | QT-47.4 | Sau cài đặt, đặt mật khẩu riêng cho Quản trị viên rồi đăng nhập và xem danh sách người dùng; làm tương tự với Trưởng bộ phận QC | Quản trị viên xem được; Trưởng bộ phận QC bị từ chối | PASS |
| H10 | QT-47.3 g h | Quản trị viên chưa từng đăng nhập; chạy bước gửi lại cho email đó, kèm họ tên người chạy | Mật khẩu tạm mới tới email, mật khẩu cũ hết dùng; có dòng nhật ký ghi họ tên người chạy; Tổng giám đốc nhận email "Finny: thông báo kiểm soát" | PASS |
| H11 | QT-46.5 | Một tài khoản bị khóa tạm sau năm lần đăng nhập sai | Chủ tài khoản nhận email "Finny: tài khoản bị khóa tạm" có giờ bắt đầu, giờ kết thúc và địa chỉ IP theo mẫu Bảng 3.3d; tin chuyển sang đã gửi | PASS |
| E01 | QT-47.6 a | Chạy script cài đặt lần thứ hai | Không thêm, không sửa bản ghi nào; không thêm dòng nhật ký; không gửi email nào | PASS |
| E02 | QT-47.6 a | Hai lần chạy script cài đặt cùng lúc trên database trống | Chỉ có một bộ dữ liệu và tám email | PASS |
| E03 | QT-46.1 | Máy chủ thư lỗi hoặc trả lời chậm đúng lúc một lần đăng nhập sai gây khóa tạm | Câu trả lời của lần đăng nhập không đổi và không chậm theo; lần khóa và dòng nhật ký vẫn được lưu | PASS |
| E04 | FIN-04 QT-28.1 | Lần gửi đầu của một tin khóa tạm bị lỗi; 5 phút sau máy chủ thư hoạt động lại | Tin không được gửi lại trước 5 phút; sau đó được gửi và tới nơi một lần; số lần thử và lỗi cuối được ghi lại | PASS |
| E05 | FIN-04 QT-28.1 | Một tin lỗi ở cả ba lần gửi lại; trong hàng chờ còn tin khác | Tin đó giữ trạng thái Gửi lỗi và không được gửi nữa; các tin khác vẫn được gửi | PASS |
| E06 | QT-46.7 | Thông báo kiểm soát về chính một Tổng giám đốc; pháp nhân không có Tổng giám đốc đang hoạt động | Người được nói tới không nhận tin; người nhận thay đúng thứ tự QT-46.7 b; không còn ai thì không gửi | PASS |
| E07 | FIN-04 QT-41 | Xem database ngay sau cài đặt | Mật khẩu tạm không có ở đâu trong database, kể cả dạng mã hóa; hàng chờ chỉ ghi "Đã gửi mật khẩu tạm" | PASS |
| E08 | FIN-04 QT-41 | Máy chủ thư lỗi đúng lúc gửi email mật khẩu tạm của một tài khoản | Dòng của email đó ghi Gửi lỗi kèm lý do và không tự gửi lại; bảy tài khoản còn lại vẫn nhận email; dữ liệu cài đặt vẫn được lưu | PASS |
| E09 | FIN-04 QT-41 | Máy chủ thư lỗi đúng lúc chạy bước gửi lại cho quản trị viên | Script báo rõ email không gửi được và thoát với mã lỗi; dòng của email đó ghi Gửi lỗi | PASS |
| E10 | QT-47.3 i | Quản trị viên đăng nhập bằng mật khẩu tạm cũ đúng lúc script gửi lại chạy cho tài khoản đó, lặp nhiều lần | Không bao giờ cả hai cùng thành công; lần gửi lại bị từ chối thì không có dòng nhật ký và không có thông báo kiểm soát nào | PASS |
| E11 | QT-47.3 h | Hai lần gửi lại chạy cùng lúc cho một quản trị viên | Mỗi dòng nhật ký ghi đúng hạn của mật khẩu tạm ngay trước nó | PASS |
| E12 | QT-46.1 | Một tin không có người nhận, hoặc nội dung lưu bị hỏng | Tin được đánh dấu Gửi lỗi kèm lý do và không được hẹn gửi lại | PASS |
| R01 | QT-47.3 e | Tệp dữ liệu thiếu một người, trùng email, hoặc email sai dạng | Script dừng, nêu dòng sai; không có bản ghi nào được lưu | PASS |
| R02 | QT-47.6 b | Script hỏng giữa chừng (database đã có một email trùng với tệp) | Không bản ghi nạp sẵn nào và không dòng nhật ký nào được lưu | PASS |
| R03 | QT-47.3 i | Chạy bước gửi lại cho quản trị viên đã từng đăng nhập | Script dừng; mật khẩu của người đó không đổi | PASS |
| R04 | QT-47.3 g | Chạy bước gửi lại cho email không tồn tại, và cho người không giữ vai trò Quản trị | Script dừng; không đổi gì | PASS |
| R05 | QT-47.3 h | Chạy bước gửi lại mà không nhập họ tên người chạy | Script dừng; không đổi gì | PASS |
| H12 | QT-46.7 b | v2.39. Ba pháp nhân: Hoàn Long (Tổng giám đốc A), AAA (Tổng giám đốc B), ZZZ (Tổng giám đốc C); Mindra không có Tổng giám đốc. A giữ thêm vai trò Kế toán ở Mindra; quản trị viên cấp lại mật khẩu tạm cho A | Thông báo kiểm soát chỉ tới B (pháp nhân khác có mã nhỏ nhất), không tới C, không tới A | PASS |
| H13 | QT-46.7 b | v2.39. Như H12 nhưng AAA không có Tổng giám đốc đang hoạt động (B bị khóa) | Thông báo chỉ tới C | PASS |
| H14 | QT-47.2 a | v2.39. Chạy script cài đặt với tệp mẫu | Phòng của Kế toán trưởng ở Hoàn Long tên "Bộ phận Kế toán", trưởng phòng là Kế toán trưởng; không còn phòng "Bộ phận Kế toán trưởng" | PASS |
| H15 | QT-47.3 h | v2.39. Quản trị viên chưa từng đăng nhập, cặp email và IP1 đang khóa tạm, cặp email và IP2 có 3 lần sai; chạy bước gửi lại | Mọi khóa tạm và số lần sai của email đó bị xóa; quản trị viên đăng nhập được ngay từ IP1 bằng mật khẩu tạm mới | PASS |
| H16 | Bảng 3.3a | v2.39. Ba pháp nhân như H12 (AAA, Hoàn Long, ZZZ, tạo ngược thứ tự mã); quản trị viên làm việc ở Hoàn Long gỡ khóa tạm của Tổng giám đốc Hoàn Long | Thông báo kiểm soát chỉ tới Tổng giám đốc của AAA; Giám đốc Mindra và Tổng giám đốc ZZZ không nhận | PASS |
| E13 | QT-46.7 c | v2.39. Chỉ có một Tổng giám đốc đang hoạt động trong cả nhóm và chính người đó là đối tượng của tin | Không có thông báo nào vào hàng chờ; thao tác vẫn lưu và có dòng nhật ký | PASS |
| E14 | QT-47.3 h | v2.39. Bước gửi lại cho quản trị viên không có khóa tạm nào | Chạy được như H07 cũ; không lỗi vì không có gì để gỡ | PASS |

Cách chạy ngày 2026-12-09: mọi case chạy trên Postgres thật trong `finny_be/test/setup.e2e-spec.ts` (E06 và E12 là test của quy tắc chọn người nhận và của phần gửi tin). Ngoài ra script đã build (`node dist/setup.js`) được chạy tay trên một database trống với một máy chủ thư giả nhận thư thật qua SMTP: cài đặt (H01 đến H07), chạy lần hai (E01), đăng nhập qua HTTP bằng mật khẩu lấy từ thư (H08), năm lần đăng nhập sai để nhận thư khóa tạm (H11), gửi lại thành công (H10), gửi lại khi máy chủ thư tắt (E09, script thoát mã 2), và ba ca từ chối R03 đến R05 (script thoát mã 1).
