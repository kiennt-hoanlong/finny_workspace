# TC-16: thiếu quyền thì về Trang chủ

Last run: 2026-12-28 (40 case PASS)
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba 22596f2 (25/12/2026), các mục ở sources của story -->

"Bị đưa về" nghĩa là: về Trang chủ, có hộp với câu MSG-CHUNG-01 "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" và nút Đóng, trang kia không hiện và không đọc dữ liệu, nhật ký thêm đúng một dòng Bị từ chối. Case nào khác thì ghi rõ.

Dữ liệu chung: ma trận quyền nạp sẵn trừ khi case nói khác. KT: Kế toán ở Hoàn Long. NS: Nhân sự ở Hoàn Long và Thủ quỹ ở Mindra. QL: Quản lý ở Hoàn Long. TQ: Thủ quỹ ở Hoàn Long. QTV: Quản trị ở Hoàn Long.

| Kỹ thuật | Đối tượng | Case |
| --- | --- | --- |
| Điểm vào | Gõ địa chỉ, liên kết, Back và Forward, tải lại, trang đích sau đăng nhập | H01, E01, H02, E02, E04 |
| Bảng quyết định | Thiếu Xem; có Xem thiếu ô khác; cần một trong nhiều ô; không cần ô; máy chủ quyết định | H01, H04, H06, E14, R03, E08 |
| Bảng quyết định | Ai mở: có vai trò thiếu ô; không có ô nào; Quản trị; không vai trò; đã nghỉ việc; pháp nhân ngừng hoạt động | H01, E05, E13, R01, R02, R04 |
| Trạng thái | Quyền mất khi trang đang mở; phiên cũ còn ghi có quyền | E09, E10, E16 đến E20 |
| Số dòng nhật ký | 0, 1, không thành 2 | R03, H03, E06, E16 |
| Phụ thuộc bên ngoài | Câu trả lời chậm, lỗi; lời báo bị quá giới hạn | E07, E11, E03 |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | mục 6 dòng 11 | PR 1. KT gõ thẳng /system/users | Bị đưa về; dòng nhật ký ghi /system/users, ô Xem FIN-01; bấm Đóng thì ở lại Trang chủ | PASS | artifacts/H01-buoc-1-ke-toan-ve-trang-chu.png |
| H02 | 4.3 bước 2b | PR 1. NS mở Nhân viên ở Hoàn Long, chuyển sang Mindra, bấm Back | Lúc chuyển: về Trang chủ, không có hộp, không thêm dòng. Sau Back: vẫn ở Mindra, bị đưa về | PASS | artifacts/H02-buoc-1-nhan-vien-o-hoan-long.png, artifacts/H02-buoc-2-chuyen-sang-mindra.png, artifacts/H02-buoc-3-back-ve-trang-chu.png |
| H03 | QT-34 h | TQ mở lần lượt mọi địa chỉ cần ô quyền: PR 1 là 11 địa chỉ /system, PR 2 đủ 53 | Địa chỉ nào cũng bị đưa về, mỗi lần đúng một dòng. Trang mới chưa khai ô thì test đỏ | PASS |  |
| H04 | FIN-03 QT-19 | PR 2. QL gõ thẳng Thêm, Sửa, Nhập đối tác từ Excel | Bị đưa về cả ba lần; dòng nhật ký ghi ô Tạo, Sửa, Tạo | PASS | artifacts/H04-buoc-1-quan-ly-them-doi-tac.png |
| H05 | FIN-13 4.7 1a | PR 2. QL gõ thẳng /ledger/journal | Bị đưa về; hộp ghi "Bạn không có quyền xem sổ kế toán tại Hoàn Long. Hãy liên hệ quản trị viên" | PASS | artifacts/H05-buoc-1-quan-ly-mo-so-nhat-ky.png |
| H06 | FIN-13 2.1 | PR 2. QL gõ thẳng địa chỉ thêm, sửa nháp, sửa đã ghi sổ và đảo một bút toán | Bị đưa về cả bốn lần; hộp dùng câu chung MSG-CHUNG-01 | PASS |  |
| E01 | mục 6 dòng 11 | PR 1. Sau H01 bấm Back, rồi Forward | Không gặp lại /system/users, hộp không hiện lại, không thêm dòng | PASS |  |
| E02 | MSG-CHUNG-01 | PR 1. Hộp đang mở thì tải lại trang | Ở Trang chủ, không còn hộp, không thêm dòng | PASS |  |
| E03 | QT-34 h | PR 1. Lời báo bị trả 429 hoặc mất mạng | Vẫn về Trang chủ có hộp; không hiện lỗi khác; không tự gửi lại | PASS |  |
| E04 | UC 4.1 | PR 1. Khách gõ /system/users rồi đăng nhập bằng một người giữ Kế toán ở cả hai pháp nhân, pháp nhân mặc định đang ngừng hoạt động | Bị đưa về; Trang chủ vẫn có câu báo của lần đăng nhập về pháp nhân mặc định | PASS |  |
| E05 | 6b | PR 1. TQ gõ thẳng /system/users | Bị đưa về; Trang chủ hiện câu 6b phía sau hộp; không chuyển trang lần nữa | PASS |  |
| E06 | QT-34 h | PR 1. TQ gõ thẳng Pháp nhân, Nhân viên, Vai trò và quyền | Bị đưa về; mỗi trang đúng một dòng; không có lời gọi /companies/actions, /employees/actions, /roles | PASS |  |
| E07 | FIN-21 4.9 bước 4 | PR 1. Người không có ô nào của Hệ thống nhưng có đề nghị gửi Tổng giám đốc mở /system, câu trả lời về chậm | Chờ, rồi mở Xác nhận của Tổng giám đốc; không ghé Trang chủ, không có hộp, không có dòng | PASS |  |
| E08 | QT-10a f | PR 1. Người giữ Tổng giám đốc ở Hoàn Long và Thủ quỹ ở Mindra, đang làm việc ở Mindra, mở chi tiết một quản trị viên, rồi chi tiết một người thường | Lần đầu mở được và có nút Khóa khẩn; lần sau bị đưa về, đúng một dòng do máy chủ ghi | PASS | artifacts/E08-buoc-1-tong-giam-doc-mo-quan-tri-vien.png |
| E09 | QT-26 | PR 1. Đang ở trang Nhân viên, phiên được cập nhật và mất ô Xem | Về Trang chủ có hộp; trình duyệt không gửi lời báo | PASS |  |
| E10 | QT-26 | PR 1. Như E09, đang mở biểu mẫu chưa lưu | Như E09; dữ liệu đang nhập mất, không có gì được lưu | PASS |  |
| E11 | FIN-21 4.9 | PR 1. Như E07 nhưng câu trả lời là lỗi | Bị đưa về; không treo ở trang trống | PASS |  |
| E12 | FIN-02 4b, FIN-13 2.1 | PR 2. QTV gõ thẳng /catalogs/accounts, /ledger và /ledger/entries/new | Bị đưa về; hộp dùng câu riêng dành cho vai trò Quản trị | PASS | artifacts/E12-buoc-1-quan-tri-mo-he-thong-tai-khoan.png |
| E13 | FIN-03 4.2 1a | PR 2. QTV có thêm vai trò Quản lý gõ thẳng Thêm đối tác | Bị đưa về; hộp ghi "Người giữ vai trò Quản trị không thêm, sửa, xóa đối tác được. Hãy nhờ kế toán" | PASS |  |
| E14 | issue #12 | PR 2. NS mở /catalogs; rồi người chỉ có Xem FIN-03 mở /catalogs | NS bị đưa về; người kia mở được và chỉ thấy nhóm Đối tác | PASS |  |
| E15 | FIN-02 4.10 | PR 2. QL gõ thẳng /catalogs/voucher-types/new | Bị đưa về; dòng nhật ký ghi ô Tạo FIN-02 | PASS |  |
| E16 | FIN-03 4b | PR 3. Hai thẻ cùng mở danh bạ; thẻ B chuyển sang pháp nhân không có quyền; ở thẻ A bấm trang kế tiếp | Thẻ A về Trang chủ có hộp; mỗi lần đọc bị từ chối một dòng, trình duyệt không báo thêm | PASS | artifacts/E16-buoc-1-the-cu-ve-trang-chu.png |
| E17 | QT-33 d | PR 3. Đang ở danh sách tài khoản, bị tắt ô Xem trong ma trận, rồi đổi bộ lọc | Như E16 | PASS | artifacts/E17-buoc-1-mat-o-xem-ve-trang-chu.png |
| E18 | 4.3 bước 3b | PR 3. Đang mở trang có biểu mẫu (sửa đối tác, thêm bút toán, sửa bút toán đã ghi sổ), biểu mẫu chưa lưu, hoặc một hộp; thẻ khác chuyển pháp nhân, rồi một lần đọc bị từ chối | Ở lại trang, không có hộp báo; chọn lại pháp nhân rồi lưu được như US-03 H13 | PASS | artifacts/E18-buoc-1-giu-du-lieu-dang-nhap.png |
| E19 | QT-10a f | PR 3. Một lần đọc của trang bị từ chối nhưng người dùng vẫn còn ô của trang | Ở lại trang, phần bị từ chối báo tại chỗ; đọc lại quyền đúng một lần | PASS |  |
| E20 | — | PR 3. Như E17 nhưng lần đọc lại quyền bị lỗi | Ở lại địa chỉ đó với câu báo từ chối, quyền trên trình duyệt giữ nguyên; đang nhập dở thì giữ dữ liệu đang nhập | PASS |  |
| E21 | 4.3 bước 3, QT-34 h | Người giữ Kế toán ở Hoàn Long và Nhân sự ở Mindra đang ở Trang chủ, chuyển sang Mindra rồi chuyển về | Trang chủ theo vai trò ở nơi mới; không gửi yêu cầu đọc số liệu kế toán ở Mindra; không thêm dòng Bị từ chối | PASS |  |
| E22 | QT-10a f, QT-34 h | Như lần đầu của E08 | Có nút Khóa khẩn; không có phần Vai trò theo pháp nhân và không đọc phần đó; không thêm dòng Bị từ chối | PASS |  |
| E23 | 4.3 bước 3b, QT-34 h | Kế toán trưởng ở Trang chủ, thẻ khác đã chuyển pháp nhân và ô Xem FIN-13 vừa bị gỡ; chọn lại pháp nhân của thẻ | Phiên quay về, Trang chủ theo quyền mới; không đọc số liệu kế toán, không thêm dòng Bị từ chối | PASS |  |
| E24 | 4.3 bước 3b | Sau E16, đóng hộp rồi chọn lại pháp nhân của thẻ trên thanh trên cùng, mở lại danh bạ | Phiên quay về; danh bạ mở được, không có hộp, không thêm dòng | PASS |  |
| E25 | 4.3 bước 3b | Như E16 nhưng câu trả lời về quyền tới sau khi phiên đã quay về | Bỏ câu trả lời đó, ở lại trang | PASS |  |
| E26 | QT-31.5 | Người giữ Quản trị ở Mindra và Quản lý ở Hoàn Long gõ thẳng /catalogs/accounts, /ledger/journal khi làm việc ở Hoàn Long | Bị đưa về, hộp dùng câu riêng dành cho vai trò Quản trị; mỗi địa chỉ đúng một dòng | PASS |  |
| E27 | 4.3 bước 2a | Phát hiện thêm. Đang nhập đối tác chưa lưu, chọn pháp nhân khác trên thanh trên cùng | Hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn chuyển pháp nhân?"; chưa chuyển | PASS |  |
| E28 | QT-34 h | Trang Nhập đối tác đang tự đọc lại trong lúc nhập tệp; thẻ khác chuyển sang pháp nhân không cho xem | Lần đọc bị từ chối đầu tiên là lần cuối: dừng tự đọc lại, một dòng | PASS |  |
| E29 | QT-34 h | Đang xem Lịch sử thay đổi của một tài khoản, thẻ khác chuyển sang pháp nhân không cho xem, bấm Xem thêm | Thay cho danh sách là câu báo từ chối và nút Tải lại; không im lặng | PASS |  |
| R01 | 5b, TASK-1317 | PR 1. Người không có vai trò gõ thẳng /system/users | Vẫn về Hồ sơ của tôi có hộp, một dòng | PASS |  |
| R02 | 5c, TASK-1313 | PR 1. Người đã nghỉ việc gõ thẳng /system/users | Vẫn về Hồ sơ của tôi, không có hộp, một dòng | PASS |  |
| R03 | — | PR 1. TQ mở bảy địa chỉ không cần ô quyền, kể cả /cash và một địa chỉ không có | Như trước khi sửa: không bị đưa về, không có hộp, không gửi lời báo | PASS |  |
| R04 | 3c | PR 1. KT ở pháp nhân ngừng hoạt động mở trang có quyền, rồi trang thiếu quyền | Trang đầu mở được để xem; trang sau bị đưa về | PASS |  |
| R05 | QT-34 h | PR 3. Bấm Lưu trong một trang đang mở được và bị từ chối | Câu báo tại chỗ như trước, không rời trang | PASS |  |

## Ghi chú lần chạy 2026-12-26 (PR 1)

- Chạy trên Chrome với máy chủ, Postgres và Redis thật, đếm dòng Bị từ chối trong bảng `audit_logs`: H01, H02, H03 (đủ 11 địa chỉ), E01, E02, E08, và R03 trừ Trang chủ, yêu cầu đổi mã đối tác. Mỗi lần bị đưa về có đúng một dòng.
- Chạy bằng test của frontend: E03, E05, E06, E07, E09, E10, E11, R04 và phần câu báo đăng nhập của E04 (`finny_fe/src/refused-screens.test.tsx`); R01, R02 (`finny_fe/src/router.test.tsx`).
- Có từ trước, đã sửa ngày 2026-12-28 (E22): ở E08, Tổng giám đốc mở được trang quản trị viên nhưng trang tự đọc danh sách vai trò (`GET /users/:id/company-roles`) và bị từ chối, nên nhật ký có một dòng Bị từ chối dù người đó không làm gì sai.
- Sau khi rebase lên `develop` bb48c8c1 (2026-12-27, đã có SessionGate của TASK-1339): `/change-password` nay mở hộp trên Hồ sơ của tôi (TASK-1349) nên bỏ khỏi test của R03; các case còn lại chạy lại bằng test của frontend, không chạy lại trên Chrome.

## Ghi chú lần chạy 2026-12-28 (PR 2)

- Chạy trên Chrome với máy chủ, Postgres và Redis thật, đếm dòng Bị từ chối trong `audit_logs`: H03 (đủ 42 địa chỉ Danh mục, Đối tác, Kế toán, mỗi địa chỉ đúng một dòng), H04 (phần Thêm đối tác), H05, H06 (trừ sửa nháp), E12, E13, E14 (phần Nhân sự), E15.
- Các phần còn lại chạy bằng test của frontend (`refused-screens.test.tsx`, `partner-page-access.test.tsx`). Test duyệt địa chỉ lấy thẳng từ `router.tsx`: trang mới chưa khai ô thì đỏ.
- E13: người giữ Quản trị không có ô Xem FIN-03 vẫn đọc câu riêng; dòng nhật ký khi đó ghi ô Xem.

## Ghi chú lần chạy 2026-12-28 (PR 3)

- Chạy trên Chrome với máy chủ, Postgres và Redis thật: E16 (gõ ô tìm thay cho bấm trang kế tiếp; thẻ cũ vẫn ghi Hoàn Long) và E17 (xóa ô quyền thẳng trong cơ sở dữ liệu). Lần đọc của trang để lại đúng một dòng, trình duyệt không gửi lời báo.
- Chạy bằng test của frontend (`refused-screens.test.tsx`): E17 ở 49 địa chỉ có đọc dữ liệu, E16, E18 đến E20, R05.
- Ở E16, Trang chủ của thẻ cũ đọc `/accounting/overview` theo quyền ở Hoàn Long trong khi phiên đã ở Mindra, nên có thêm một dòng Bị từ chối của lần đọc đó.
- Có từ trước, đã sửa sau đó (E21): chuyển pháp nhân khi đang ở Trang chủ, sang nơi không có ô Xem FIN-13, cũng đọc `/accounting/overview` và ghi một dòng Bị từ chối. `develop` c1e7a84e có cùng kết quả.

## Ghi chú lần chạy 2026-12-28 (hai dòng Bị từ chối thừa)

- E21 và E22 chạy trên Chrome với máy chủ, Postgres và Redis thật, đếm dòng Bị từ chối trong `audit_logs`: 0 dòng ở cả hai. Test giữ: `home-page.test.tsx`, `user-detail.test.tsx`.
- E23 do review độc lập của PR tìm ra; chạy bằng test của frontend (`home-page.test.tsx`), không chạy trên Chrome.

## Ghi chú lần chạy 2026-12-28 (sửa theo review độc lập)

- E18 từng ghi PASS sai: test khi đó không nạp biểu mẫu, nên không thấy trang sửa đối tác và hộp sửa người dùng vẫn mất dữ liệu khi lần đọc lại ở nền bị từ chối. Đã sửa code và viết lại test.
- E18 (sửa đối tác, tới lúc lưu xong), E24, E26 chạy trên Chrome với máy chủ, Postgres và Redis thật. E25, E27, E28, và phần hộp sửa người dùng, bút toán của E18, E29 chạy bằng test của frontend. E26 có thêm test e2e (`screen-access.e2e-spec.ts`).
- E27 là lỗi có từ trước, tìm thấy trong lần review này. E28 là lỗi của chính bản sửa E18, reviewer tìm ra trước khi mở PR.
