Last run: 2026-12-30
Last synced: 2026-12-30

<!-- Mode: Backend (Integration) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-01.md, commit fe308564: QT-48, QT-48a, QT-48b, Bảng 3.3a, Bảng 3.4 -->

Mọi case chạy bằng `finny_be/test/admin-command-jobs.e2e-spec.ts` với cơ sở dữ liệu thật. Mỗi lần dừng đều kiểm: người dùng, vai trò, phiên, nhật ký, tin và số văn bản không đổi.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H01 | 3a đến 3f, bước 6 | Hai mươi lần chạy của QC, đúng thứ tự, dữ liệu dựng như QC mô tả | Đúng từng câu; lần 14 dùng lại số của lần 2; lần 16 khóa quản trị viên cũ; lần 17 không khóa người vắng mặt; QT48B vẫn ngừng hoạt động | PASS |
| H02 | Bước 4, cấp lại mật khẩu | Quản trị viên duy nhất đang có phiên mở | Phiên kết thúc, mật khẩu cũ không dùng được, mật khẩu trong email dùng được; Tổng giám đốc nhận tin; nhật ký mang người chạy và văn bản | PASS |
| H03 | Bước 4, thêm tài khoản | Email chưa có tài khoản, có họ tên | Thêm tài khoản, gán Quản trị, pháp nhân mặc định, đăng nhập được bằng mật khẩu tạm | PASS |
| H04 | Bước 4, gỡ vai trò | Người được giao giữ Kế toán, Quản lý ở Mindra và Thủ quỹ ở E; gỡ Thủ quỹ, Kế toán | Chỉ còn Quản trị ở E và Quản lý ở Mindra (được kiêm nhiệm); phiên kết thúc; mỗi pháp nhân, mỗi chiều một dòng nhật ký | PASS |
| H05 | Bước 4, quản trị viên cũ | Người đã nghỉ việc còn mở ở pháp nhân trong văn bản và ở pháp nhân khác | Chỉ người ở pháp nhân trong văn bản bị khóa, phiên kết thúc, nhận email | PASS |
| H06 | QT-48 d | Gán Tổng giám đốc cho người đang giữ Kế toán trưởng ở đó, có và không ghi vai trò cần gỡ | Không ghi thì dừng 3e; có ghi thì gán được | PASS |
| E01 | Đồng thời | Hai văn bản cùng gán Tổng giám đốc cho một người, chạy cùng lúc, bốn lượt | Đúng một lệnh thành công, lệnh kia báo đã giữ vai trò | PASS |
| E02 | Đồng thời | Hai văn bản cùng giao quyền cho một người chưa có tài khoản, bốn lượt | Một tài khoản, một email mật khẩu tạm | PASS |
| E03 | Lỗi giữa chừng | Lần ghi nhật ký báo lỗi | Không đổi gì, quản trị viên cũ chưa bị khóa | PASS |
| E04 | Email lỗi | Máy chủ thư từ chối mật khẩu tạm | Việc đã xong, câu báo chưa gửi được, mã thoát 2 | PASS |
| E05 | QT-11 c | Gỡ vai trò Quản trị cuối cùng ở pháp nhân đang hoạt động, rồi ở pháp nhân ngừng hoạt động | Lần đầu dừng, lần sau chạy được | PASS |
| E06 | QT-27 | Gán Tổng giám đốc ở Mindra cho Kế toán của pháp nhân khác | Chạy được, vai trò Kế toán giữ nguyên | PASS |
| R01 | 3a, 3b | Người chưa có tài khoản: thiếu họ tên; họ tên trùng người chạy lệnh | Dừng với câu 3a, câu 3b | PASS |
| R02 | 3d, 3f | Cấp lại mật khẩu cho người không giữ Quản trị, không có tài khoản, còn quản trị viên khác, Đã khóa | Mỗi lần dừng với đúng câu | PASS |
| R03 | 3e | Người được giao giữ Người lập phiếu ở pháp nhân không được kiêm nhiệm | Dừng với câu 3e | PASS |
| R04 | 3f | Vai trò cần gỡ không có; đã giữ vai trò Quản trị | Dừng với đúng câu | PASS |
