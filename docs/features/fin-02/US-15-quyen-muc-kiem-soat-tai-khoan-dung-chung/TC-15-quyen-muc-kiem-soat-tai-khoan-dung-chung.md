# TC-15: quyền đổi mức kiểm soát lập tay của tài khoản dùng chung

Last run: 2026-12-28 (37 case PASS, 1 BYPASS; 7 case trình duyệt chạy trên Chrome)
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-02-them-sua-va-ngung-dung-tai-khoan.md (luồng thêm, luồng sửa 3b, 3c), sequences.md#12, #13, rules.md QT-63 c và f, QT-81, QT-84 -->

Người: KTT2 giữ Kế toán trưởng ở Hoàn Long và Mindra. MD giữ Kế toán trưởng chỉ ở Mindra. HLKT giữ Kế toán trưởng ở Hoàn Long và Kế toán ở Mindra. KT giữ Kế toán ở cả hai. Ma trận: Kế toán trưởng có đủ ô FIN-02; Kế toán có Xem, Tạo, Sửa, không có Đổi chính sách.
Tài khoản: 6417 dùng chung, Tự do; 64171 riêng của Mindra dưới 6417, Tự do; 64172 riêng của Hoàn Long dưới 6417, Tự do.
"Từ chối 3c nêu X" nghĩa là: 403, mã `ACCOUNT_POLICY_CHANGE_DENIED`, `mentions` là tên pháp nhân X; không có dòng tài khoản mới hay mức mới, tài khoản con không bị nâng, nhật ký không thêm dòng Thêm, Sửa, Đổi chính sách và thêm đúng một dòng Bị từ chối, hàng chờ thông báo không thêm tin.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | `POST /accounts`, `PATCH /accounts/:id`, `GET /accounts/:id/control-raise`, phiên (`GET /auth/me`, đăng nhập, chuyển pháp nhân), hộp Thêm, hộp Sửa | 6/6 | R01, R02, R09, E03, H06, H07 |
| Bảng quyết định | Tài khoản dùng chung: có hay không ở Hoàn Long × có hay không ở pháp nhân đang làm việc × đứng ở Hoàn Long hay Mindra (đứng ở Hoàn Long thì hai điều kiện là một) | 6/6 cột | H01, H02, H03, H09, H10, R01, R02, R04, R05 (R03 bỏ) |
| Bảng quyết định | Tài khoản riêng: chỉ theo quyền ở pháp nhân đang làm việc, có hay không ở Hoàn Long không đổi kết quả | 4/4 cột | H04, R06, R07, R19 |
| Bảng quyết định | Thêm × sửa cho mỗi cột bị từ chối và được phép | 2/2 | R01 và R02, R04, H01 và H02, H04, H09 và H10 |
| Phân vùng | Mức gửi lên: khác mức gốc; bằng mức gốc; không gửi; lỏng hơn cấp trên | 4/4 | R01, H05, E01, R10 |
| Thứ tự kiểm | 3b trước 3c; 3c trước mật khẩu (không hỏi, không đếm) | 2/2 | R10, R08 |
| Tác dụng phụ khi từ chối | Không lưu ô nào, không nhật ký thay đổi, không thông báo, không nâng tài khoản con | 4/4 | R01, R02, R11 |
| Tác dụng phụ khi được phép | Nhật ký Đổi chính sách, thông báo cho Tổng giám đốc hai pháp nhân, tên vai trò lấy ở nơi đã cho quyền | 3/3 | H02, H10 |
| Nhật ký Bị từ chối | Thêm, sửa, xem trước × dùng chung, riêng: mỗi lần một dòng; giao dịch chạy lại vẫn một dòng; 3b và mật khẩu sai không có dòng | 8/8 | R12, R13, R14, R09, R19, R16, R15 |
| Điều kiện giữ nguyên | Người chỉ có quyền ở Hoàn Long: thiếu Tạo, Sửa ở pháp nhân đang làm việc; pháp nhân ngừng hoạt động; người giữ thêm vai trò Quản trị | 3/3 | R17, R18, R20 |
| Trạng thái của biểu mẫu | Phạm vi Riêng sang Dùng chung và ngược lại; mức đã chọn trước khi đổi phạm vi | 3/3 | H06, E01, E02, E07 |
| Phiên | Trường mới có ở mọi nơi trả phiên; đổi theo khi chuyển pháp nhân; máy chủ cũ không gửi; phiên cũ còn ghi có quyền | 4/4 | E03, E06, E04, E05 |
| Nhánh biểu đồ | #12: dữ liệu hợp lệ; #13: 3b, 3c, hợp lệ, hỏi mật khẩu | 5/5 | H01, R10, R02, H02, R08 |
| Ngoài phạm vi | Đồng thời: story không thêm quy tắc nào dựa vào database; quyền được đọc một lần mỗi yêu cầu như guard, mức được đọc lại trong giao dịch (US-01 E21 giữ) | — | Không có quy tắc mới |
| Ngoài phạm vi | Hai lỗi hoãn ở phần bỏ Khóa ghi sổ. N3: bỏ Khóa ghi sổ với quy chế không hợp lệ chỉ hiện lỗi chung thay vì câu của ô Quy chế; ô này chỉ liệt kê quy chế của pháp nhân đang làm việc nên đứng ở Mindra không bỏ khóa được tài khoản dùng chung (cần quy chế của Hoàn Long). N4: bỏ khóa tài khoản dùng chung mà thiếu quyền Sửa ở Hoàn Long thì hiện sai câu và không ghi nhật ký Bị từ chối (`decideLock` trong `account-writes.service.ts`) | — | Nơi nhận: bản rà soát FIN-02 28/12/2026, mục ngoài Release 0, N3 và N4, do session điều phối giữ (chủ dự án quyết các gói FIN-02 không tạo task Tasky) |
| Ngoài phạm vi | Thời hạn, lọc, danh sách, phụ thuộc bên ngoài: không có trong phạm vi | — | `out_of_scope` của story |
| Câu hỏi mở | Câu dưới ô chỉ xem có nêu Hoàn Long không | — | Câu 3 của story |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | QT-63 f, #12 hợp lệ | API: KTT2 đứng ở Mindra thêm 64179 dùng chung dưới 6417, mức Nhạy cảm | 201; 64179 dùng chung, Nhạy cảm; một dòng nhật ký Thêm | PASS | |
| H02 | QT-63 f, QT-81 f, QT-84 a | Trình duyệt: KTT2 đứng ở Mindra mở Sửa 6417, chọn Nhạy cảm, xác nhận hộp nâng tài khoản con, nhập đúng mật khẩu | Lưu; 6417, 64171, 64172 thành Nhạy cảm; nhật ký Đổi chính sách có mức trước, sau; Tổng giám đốc hai pháp nhân nhận tin, tin ghi vai trò Kế toán trưởng | PASS | artifacts/H02-buoc-2-hop-nang-tai-khoan-con.png, artifacts/H02-buoc-4-da-luu.png |
| H03 | QT-63 f | API: HLKT đứng ở Hoàn Long thêm 64178 dùng chung mức Nhạy cảm, rồi đổi 6417 sang Nhạy cảm kèm mật khẩu | 201 và 200; cả hai lưu đúng mức | PASS | |
| H04 | QT-63 f câu đầu | API: MD đứng ở Mindra thêm 641711 riêng dưới 64171 mức Nhạy cảm, rồi đổi 64171 sang Nhạy cảm kèm mật khẩu | 201 và 200; nhật ký và thông báo như trước khi sửa lỗi | PASS | |
| H05 | 3c, QT-81 c | API: MD đứng ở Mindra thêm 64179 dùng chung gửi mức Tự do (bằng 6417); rồi sửa tên 6417 gửi kèm mức Tự do | 201 và 200; không hỏi mật khẩu, không gửi thông báo | PASS | |
| H06 | 3c, Bảng 4.2 dòng 1, 21 | Trình duyệt: MD đứng ở Mindra mở Thêm tài khoản con dưới 6417; đổi Phạm vi sang Dùng chung; đổi lại Riêng | Riêng: ô mức chọn được. Dùng chung: ô chỉ xem, hiện Tự do, có câu dưới ô. Về Riêng: chọn được lại | PASS | artifacts/H06-buoc-2-dung-chung-chi-xem.png |
| H07 | 3c | Trình duyệt: MD mở Sửa 6417, rồi mở Sửa 64171 | 6417: ô mức chỉ xem. 64171: ô chọn được | PASS | artifacts/H07-buoc-1-sua-6417-chi-xem.png, artifacts/H07-buoc-2-sua-64171-chon-duoc.png |
| H08 | QT-63 f | Trình duyệt: KTT2 đứng ở Mindra mở Thêm dưới 6417, chọn Dùng chung, mức Nhạy cảm, số hiệu 64179, Lưu | Ô chọn được ở cả hai phạm vi; lưu được, cây hiện 64179 Nhạy cảm | PASS | artifacts/H08-buoc-1-chon-nhay-cam-khi-o-mindra.png, artifacts/H08-buoc-2-da-luu.png |
| E01 | 3c, QT-81 c | Trình duyệt: MD ở hộp Thêm dưới 6417 chọn Chặn khi còn Riêng, đổi sang Dùng chung, nhập số hiệu, tên, Lưu | Ô về Tự do và chỉ xem ngay khi đổi phạm vi; lưu được; lệnh gửi đi không có mức; 64179 ở mức Tự do | PASS |  |
| E02 | Bảng 4.2 dòng 21 | Trình duyệt: tiếp E01 trước khi Lưu, đổi lại Riêng | Ô chọn được, giá trị là Tự do (mức cấp trên), không tự trở lại Chặn | PASS |  |
| E03 | Phiên | API: MD, HLKT, KTT2 đăng nhập vào Mindra, gọi `GET /auth/me`; HLKT chuyển sang Hoàn Long | Câu trả lời đăng nhập, `/auth/me` và chuyển pháp nhân đều có `rootPermissions`: MD không có ô Đổi chính sách FIN-02, HLKT và KTT2 có; `permissions` của HLKT ở Mindra không có ô đó, ở Hoàn Long có | PASS | |
| E04 | Phiên | Test frontend: máy chủ trả phiên không có `rootPermissions`, người có Đổi chính sách ở pháp nhân đang làm việc mở Sửa tài khoản dùng chung | Ô chỉ xem; tài khoản riêng vẫn chọn được | PASS | |
| E05 | 3c, L-001 | Test frontend: phiên còn ghi có quyền ở cả hai nơi, máy chủ trả từ chối 3c nêu Hoàn Long khi Lưu mức mới của tài khoản dùng chung | Biểu mẫu hiện nguyên câu 3c với tên Hoàn Long, hộp hỏi mật khẩu không mở, hộp Sửa còn mở với dữ liệu đang nhập | PASS | |
| E06 | Phiên, QT-63 f | Trình duyệt: HLKT đứng ở Hoàn Long mở Sửa 6417; chuyển sang Mindra, mở Sửa 6417 và Sửa 64171 | Ở Hoàn Long: chọn được. Ở Mindra: ô của 6417 chọn được, ô của 64171 chỉ xem | PASS | artifacts/E06-buoc-3-o-mindra-64171-chi-xem.png |
| R01 | QT-63 f, 3c | API: MD đứng ở Mindra thêm 64179 dùng chung dưới 6417, mức Nhạy cảm | Từ chối 3c nêu Hoàn Long; không có 64179 | PASS | |
| R02 | QT-63 f, 3c | API: MD đứng ở Mindra đổi 6417 sang Nhạy cảm, kèm đúng mật khẩu | Từ chối 3c nêu Hoàn Long; 6417, 64171, 64172 vẫn Tự do | PASS | |
| R03 | Câu 1 | Bỏ ngày 28/12/2026: phương án A cho phép trường hợp này, thay bằng H09, H10, H11 | — | BYPASS | |
| R04 | QT-63 f, 3c | API: KT đứng ở Mindra thêm 64179 dùng chung mức Nhạy cảm; rồi đổi 6417 sang Nhạy cảm | Cả hai: từ chối 3c nêu Hoàn Long | PASS | |
| R05 | 3c | API: KT đứng ở Hoàn Long đổi 6417 sang Chặn | Từ chối 3c nêu Hoàn Long (như US-01 R16) | PASS | |
| R06 | QT-63 f câu đầu | API: HLKT đứng ở Mindra thêm 641711 riêng mức Nhạy cảm; rồi đổi 64171 sang Nhạy cảm | Cả hai: từ chối 3c nêu Mindra, như trước khi sửa lỗi | PASS | |
| R07 | QT-63 f câu đầu | API: KT đứng ở Mindra đổi 64171 sang Nhạy cảm | Từ chối 3c nêu Mindra | PASS | |
| R08 | Mục 2.3 dòng 13 | API: MD đổi 6417 sang Nhạy cảm không kèm mật khẩu; lần nữa kèm mật khẩu sai | Cả hai lần câu 3c nêu Hoàn Long, không phải câu đòi mật khẩu; số lần nhập sai vẫn 0 | PASS | |
| R09 | QT-81 c, 3c | API: MD gọi `control-raise` mức Chặn cho 6417; rồi cho 64171 | 6417: từ chối 3c nêu Hoàn Long, không trả số hiệu nào, một dòng nhật ký Bị từ chối. 64171: 200 như trước | PASS | |
| R10 | 3b | Dựng 6417 Nhạy cảm, 64170 dùng chung dưới 6417 Nhạy cảm. API: MD đổi 64170 về Tự do | Câu 3b, không phải 3c; không lưu | PASS | |
| R11 | 3c, mục 6 dòng 10 | API: MD sửa 6417 gửi tên mới cùng mức Nhạy cảm | Từ chối 3c nêu Hoàn Long; tên 6417 không đổi | PASS | |
| H09 | QT-63 f, câu 1 | API: HLKT đứng ở Mindra thêm 64179 dùng chung dưới 6417, mức Nhạy cảm | 201; 64179 Nhạy cảm; không có dòng Bị từ chối | PASS | |
| H10 | QT-63 f, QT-84 a, câu 1 | API: HLKT đứng ở Mindra đổi 6417 sang Nhạy cảm, kèm đúng mật khẩu | 200; 6417, 64171, 64172 thành Nhạy cảm; ba dòng Đổi chính sách; tin ghi vai trò Kế toán trưởng (ở Hoàn Long), không phải Kế toán (ở Mindra) | PASS | |
| H11 | QT-81 c, câu 1 | API: HLKT đứng ở Mindra gọi `control-raise` mức Chặn cho 6417 | 200; trả 64171, 64172 | PASS | |
| E07 | 3c, Bảng 4.2 dòng 1, 21 | Test frontend: người chỉ có quyền ở Hoàn Long, đứng ở Mindra, mở Thêm dưới 6417; đổi Phạm vi sang Dùng chung, chọn Chặn, đổi lại Riêng | Riêng: chỉ xem. Dùng chung: chọn được. Về Riêng: chỉ xem, mức cấp trên | PASS | |
| R12 | Mục 2.3 dòng 14 | API: như R01 | Đúng một dòng Bị từ chối: người gọi, Mindra, FIN-02, đường dẫn `/api/v1/accounts`, ô `FIN-02` Đổi chính sách, lý do thiếu quyền; còn lại dù giao dịch bị hủy | PASS | |
| R13 | Mục 2.3 dòng 14 | API: như R02 | Đúng một dòng Bị từ chối, đường dẫn của 6417 | PASS | |
| R14 | Mục 2.3 dòng 14 | API: như R06 (thêm rồi sửa tài khoản riêng) | Mỗi lệnh đúng một dòng Bị từ chối | PASS | |
| R15 | 3b, mục 2.3 dòng 13 | API: như R10. Test đơn vị: thêm trường hợp mật khẩu sai | Không có dòng Bị từ chối | PASS | |
| R16 | Mục 2.3 dòng 14, đồng thời | Test đơn vị: mức bị người khác đổi giữa chừng, giao dịch sửa chạy hai lần rồi bị từ chối 3c | Một dòng Bị từ chối, ghi sau khi giao dịch kết thúc | PASS | |
| R17 | QT-63, câu 1 | API: người có Kế toán trưởng ở Hoàn Long, ở Mindra chỉ có Xem, đứng ở Mindra thêm, sửa, xem trước tài khoản dùng chung | Cả ba: 403 `PERMISSION_DENIED` như trước; không lưu | PASS | |
| R18 | FIN-01 QT-16.2, câu 1 | API: Mindra ngừng hoạt động; HLKT đứng ở Mindra thêm, sửa tài khoản dùng chung | Cả hai: `COMPANY_INACTIVE` như trước; không lưu | PASS | |
| R19 | QT-63 f câu đầu, mục 2.3 dòng 14 | API: HLKT rồi KT đứng ở Mindra gọi `control-raise` mức Chặn cho 64171 | Cả hai: từ chối 3c nêu Mindra; mỗi lần một dòng Bị từ chối | PASS | |
| R20 | UC 4.1 4b, mục 2.3 dòng 14 | API: người giữ Quản trị và Kế toán trưởng ở Hoàn Long, đứng ở Hoàn Long, gọi `control-raise`, thêm và sửa mức của tài khoản dùng chung | Cả ba: 403 `PERMISSION_DENIED`; không lưu; mỗi lần đúng một dòng Bị từ chối, lý do khóa cứng | PASS | |

## Ghi chú lần chạy trình duyệt 2026-12-28

- Chạy trên Chrome với máy chủ, Postgres và Redis thật. MD và HLKT đăng nhập ở hai profile riêng.
- H02 và H08 lưu bằng HLKT (chỉ có Đổi chính sách ở Hoàn Long), chặt hơn KTT2 nêu trong bảng: ô Riêng chỉ xem, ô Dùng chung chọn được và lưu được. KTT2 mở lại hộp Thêm: cả hai phạm vi đều chọn được.
- H02: dữ liệu dựng khác bảng (64172 là tài khoản dùng chung). Đọc database: 6417 và ba tài khoản con thành Nhạy cảm, mỗi tài khoản một dòng Đổi chính sách; ba thông báo ghi vai trò Kế toán trưởng.
- E01: lệnh gửi đi không có mức; tài khoản mới ở mức Tự do.
- E02: đọc giá trị ô trên trang, không chụp ảnh riêng.
