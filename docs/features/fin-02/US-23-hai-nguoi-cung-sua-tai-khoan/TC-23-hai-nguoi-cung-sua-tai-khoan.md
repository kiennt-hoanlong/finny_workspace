# TC-23: so phiên bản khi sửa tài khoản

Last run: 2026-12-28 (test tự động ở `/work`; H19 đến H23 trên trình duyệt)
Last synced: 2026-12-28

<!-- Mode: Mixed (Integration cho e2e backend và test frontend; Browser với hai phiên thật) -->
<!-- Nguồn: FIN-02 mục 2.3 dòng 6, dòng 13 bản BA 22596f2, MSG-CHUNG-02, 03, 10; uc-4-02 luồng sửa; sequences.md#13 -->

Dữ liệu chung: Hoàn Long (HL), Mindra (MD). KTT1, KTT2: hai Kế toán trưởng ở HL (có Sửa và Đổi chính sách). KTM1, KTM2: hai Kế toán trưởng chỉ ở MD. S: tài khoản dùng chung cấp 2 (ví dụ 6417), mức Tự do; C1: con dùng chung của S; C2: con riêng của MD dưới S; R: tài khoản riêng của MD.
"Phiên bản" là `updatedAt` mà lần đọc trả về, gửi lại ở `expectedUpdatedAt`. "Bị từ chối 02": 409, mã `ACCOUNT_CHANGED`, `mentions` là số hiệu, họ tên, vai trò, giờ của dòng nhật ký mới nhất (Sửa, Thêm hoặc Đổi chính sách) của tài khoản; dòng trong database, số dòng nhật ký, số thông báo không đổi. "Bị từ chối 03": như vậy với mã `ACCOUNT_CHANGED_BY_YOU`, `mentions` là số hiệu và giờ. "Bị từ chối 10": 409, mã `ACCOUNT_REMOVED`, `mentions` là số hiệu, người xóa, vai trò, giờ.
Case Trình duyệt chạy bằng hai phiên thật: hai profile riêng qua `.claude/bin/pw`, mỗi phiên một người.

| Kỹ thuật | Đối tượng | Case |
| --- | --- | --- |
| Phân vùng | Phạm vi tài khoản: dùng chung; riêng của pháp nhân; con riêng dưới cấp trên dùng chung | H01, H08, E07 |
| Phân vùng | Phiên bản gửi đi: đúng; cũ; thiếu; sai dạng; của lúc Thêm | H02, H01, R01, R02, E11 |
| Bảng quyết định | Việc làm đổi phiên bản: sửa ô thường; chỉ đổi mức; nhiều dòng một lần Lưu; con nâng theo cha; con bật chiều theo cha; ngừng dùng, dùng lại; seed-update; lưu không đổi gì (không đổi phiên bản) | H01, H04, H09, H05, H06, H07, E06, H10 |
| Bảng quyết định | Ai lưu trước và vai trò của họ ở pháp nhân người xem: người khác, một vai trò; chính mình; không vai trò ở đó; hai vai trò; không có người | H01, H03, E04, E05, E06 |
| Bảng quyết định | Phiên bản cũ gặp cùng lúc với: 3a; 3b; 3c; mật khẩu sai; không gửi mật khẩu; thiếu quyền Sửa | E10, E08, E09, E01, E02, R03 |
| Chuyển trạng thái | Tài khoản đã bị xóa, với từng lệnh: Sửa; Ngừng dùng; Dùng lại; Xóa; đọc tài khoản con sẽ nâng; Thêm tài khoản con dưới nó; của pháp nhân khác | H11, H12, H24, H25, R05, R04, R08 |
| Đồng thời | Hai lệnh cùng phiên bản gửi cùng lúc: sửa ô thường; đổi mức; nâng cha cùng lúc sửa con; đổi giữa lúc kiểm trước và giao dịch; xóa tài khoản cấp trên cùng lúc thêm tài khoản con | E03, E12, E13, E14, E21 |
| Điểm vào | API; hộp Sửa; hộp Nâng tài khoản con; hộp mật khẩu; hộp xác nhận Ngừng dùng, Xóa; hai phiên trình duyệt; hai thẻ một phiên | H01, H13, H17, H18, H16, H19, H20 |
| Trạng thái màn hình | Danh sách tải lại khi hộp đang mở; danh sách tải lại không còn tài khoản (bị xóa, bị bộ lọc loại, cha của hộp Thêm); lịch sử đọc lại lỗi; bị từ chối rồi bấm Lưu lần nữa; tải lại trang rồi lưu | H15, E16 đến E20, E15, H22 |
| Ngoài phạm vi | Ngừng dùng, Dùng lại, Xóa không gửi phiên bản (story, câu 3); phiên bản của tài khoản cấp trên ở lệnh Thêm; báo trước khi hỏi mật khẩu trên màn hình (câu 5) | — |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | 2.3 dòng 6 | e2e. KTT1 và KTT2 đọc S (v0). KTT1 sửa tên với v0, rồi KTT2 sửa tên tiếng Anh với v0 | KTT1: 200, `updatedAt` khác v0. KTT2: bị từ chối 02 nêu số hiệu S, KTT1, Kế toán trưởng, giờ lưu của KTT1; tên tiếng Anh không đổi; nhật ký chỉ có một dòng Sửa mới | PASS | |
| H02 | 2.3 dòng 6 | e2e. Tiếp H01, KTT2 đọc lại S (v1) rồi lưu với v1; KTT1 lưu tiếp với v1 | KTT2: 200. KTT1: bị từ chối 02 nêu KTT2 | PASS | |
| H03 | MSG-CHUNG-03 | e2e. KTT1 đọc S (v0), lưu, rồi lưu lần nữa vẫn với v0 | Lần hai bị từ chối 03 nêu số hiệu S và giờ của lần lưu đầu | PASS | |
| H04 | 2.3 dòng 6, QT-81 | e2e. KTT2 sửa tên S (dòng Sửa của KTT2), đọc lại (v1). KTT1 chỉ đổi mức của S, mật khẩu đúng. KTT2 lưu với v1 | KTT2 bị từ chối 02 nêu KTT1 và giờ của dòng Đổi chính sách, không phải 03 | PASS | |
| H05 | QT-81 c | e2e. KTT2 đọc C1 (v0). KTT1 đổi mức của S sang mức chặt hơn mức của C1, mật khẩu đúng. KTT2 sửa tên C1 với v0 | `updatedAt` của C1 khác v0 sau lần nâng. KTT2 bị từ chối 02 nêu số hiệu C1, KTT1, giờ nâng; C1 giữ mức đã nâng | PASS | |
| H06 | QT-08 | e2e. KTT2 đọc C1 (v0), C1 chưa bật Theo dõi đối tượng. KTT1 bật chiều đó ở S. KTT2 sửa tên C1 với v0 | KTT2 bị từ chối 02 nêu KTT1; C1 vẫn bật chiều theo dõi | PASS | |
| H07 | 2.3 dòng 6 | e2e. KTT2 đọc tài khoản con không còn số dư (v0). KTT1 Ngừng dùng rồi Dùng lại nó. KTT2 sửa tên với v0 | Sau mỗi lệnh trạng thái `updatedAt` đổi. KTT2 bị từ chối 02 nêu KTT1 và giờ Dùng lại | PASS | |
| H08 | 2.3 dòng 6 | e2e. Đứng ở MD. KTM1 và KTM2 đọc R (v0). KTM1 sửa tên, rồi KTM2 sửa với v0 | KTM2 bị từ chối 02 nêu số hiệu R, KTM1, Kế toán trưởng (vai trò ở MD); dòng nhật ký được đọc có `companyId` là MD | PASS | |
| H09 | QT-62, QT-84 | e2e. KTT2 đọc S (v0). KTT1 một lần Lưu đổi tên và mức (hai dòng: Sửa, Đổi chính sách). KTT2 lưu với v0 | Bị từ chối 02 có đúng một họ tên, một giờ (giờ của lần Lưu đó) | PASS | |
| H10 | 2.3 dòng 6 | e2e. KTT2 đọc S (v0). KTT1 gửi lệnh sửa với đúng các giá trị đang có. KTT2 sửa tên với v0 | KTT1: 200, `updatedAt` vẫn v0, không thêm dòng nhật ký. KTT2: 200 | PASS | |
| H11 | MSG-CHUNG-10 | e2e. KTT2 đọc tài khoản con chưa dùng D. KTT1 xóa D. KTT2 sửa D với phiên bản đã đọc | Bị từ chối 10 nêu số hiệu D, KTT1, Kế toán trưởng, giờ xóa | PASS | |
| H12 | MSG-CHUNG-10 | e2e. Sau khi KTT1 xóa D và một tài khoản riêng của MD (do KTM1 xóa): KTT2 gọi Ngừng dùng, Dùng lại, Xóa, và đọc control-raise của D; KTM2 gọi Ngừng dùng tài khoản riêng đã xóa | Cả năm lệnh bị từ chối 10 nêu đúng số hiệu và người xóa; không lệnh nào thêm dòng nhật ký | PASS | |
| H13 | 2.3 dòng 6 | Test frontend. Mở hộp Sửa của S (danh sách trả `updatedAt` v0), đổi tên, Lưu; máy chủ giả trả 409 `ACCOUNT_CHANGED` kèm họ tên, `CHIEF_ACCOUNTANT`, giờ | Lệnh PATCH có `expectedUpdatedAt` bằng v0. Callout của hộp hiện MSG-CHUNG-02 đủ số hiệu, họ tên, tên vai trò đã dịch, giờ dạng hh:mm dd/mm/yyyy; hộp còn mở, các ô giữ giá trị đã gõ | PASS | |
| H14 | MSG-CHUNG-03 | Test frontend. Như H13, máy chủ giả trả `ACCOUNT_CHANGED_BY_YOU` | Callout hiện MSG-CHUNG-03 với số hiệu và giờ | PASS | |
| H15 | 2.3 dòng 6 | Test frontend. Mở hộp Sửa (v0). Danh sách được tải lại và trả S với `updatedAt` v1 và tên mới. Đổi một ô, Lưu | PATCH gửi `expectedUpdatedAt` v0; phần đổi được tính so với bản lúc mở | PASS | |
| H16 | MSG-CHUNG-10 | Test frontend. Hộp Sửa, hộp xác nhận Ngừng dùng và Xóa; máy chủ giả trả `ACCOUNT_REMOVED` | Mỗi hộp hiện MSG-CHUNG-10 với số hiệu, họ tên, vai trò, giờ | PASS | |
| H17 | Issue #5 | Test frontend. Mở hộp Sửa (v0), chọn mức chặt hơn, Lưu; hộp Nâng tài khoản con hiện; danh sách tải lại (v1); bấm Nâng và lưu, nhập mật khẩu | PATCH kèm mật khẩu gửi `expectedUpdatedAt` v0 | PASS | |
| H18 | Dòng 13 | Test frontend. Tiếp H17, máy chủ giả trả `ACCOUNT_CHANGED` cho lệnh kèm mật khẩu | Hộp mật khẩu đóng, hộp Sửa còn mở và hiện MSG-CHUNG-02; không hiện câu sai mật khẩu | PASS | |
| H19 | 2.3 dòng 6 | Trình duyệt, hai phiên. KTT1 và KTT2 cùng mở hộp Sửa của S. KTT1 đổi tên, Lưu. KTT2 đổi tên tiếng Anh, Lưu | KTT1 thấy "Đã lưu tài khoản". KTT2 thấy MSG-CHUNG-02 đúng nguyên văn với tên KTT1, Kế toán trưởng, giờ; chi tiết của S không có tên tiếng Anh của KTT2 | PASS | artifacts/H19-buoc-3-cau-bao-nguoi-khac-doi.png |
| H20 | MSG-CHUNG-03 | Trình duyệt, một phiên hai thẻ. KTT1 mở hộp Sửa của S ở cả hai thẻ, lưu ở thẻ 1, rồi lưu ở thẻ 2 | Thẻ 2 hiện MSG-CHUNG-03 đúng nguyên văn | PASS | artifacts/H20-buoc-2-chinh-minh-o-the-khac.png |
| H21 | QT-81 c | Trình duyệt, hai phiên. KTT2 mở hộp Sửa của C1. KTT1 nâng mức của S (hộp Nâng tài khoản con nêu C1, nhập mật khẩu). KTT2 bấm Lưu | KTT2 thấy MSG-CHUNG-02 nêu C1 và KTT1; Lịch sử thay đổi của C1 có dòng nâng theo S | PASS | artifacts/H21-buoc-3-tai-khoan-con-bi-nang.png |
| H22 | 2.3 dòng 6 | Trình duyệt. Tiếp H19, KTT2 tải lại trang, mở lại hộp Sửa, đổi tên tiếng Anh, Lưu | Hộp điền tên mới của KTT1; lưu được, cả hai thay đổi đều còn | PASS | artifacts/H22-buoc-2-luu-lai-duoc.png |
| H23 | MSG-CHUNG-10 | Trình duyệt, hai phiên. KTT2 mở hộp Sửa của D. KTT1 xóa D. KTT2 bấm Lưu | KTT2 thấy câu MSG-CHUNG-10 nêu D, KTT1, giờ | PASS | artifacts/H23-buoc-3-tai-khoan-da-bi-xoa.png |
| H24 | MSG-CHUNG-10 | e2e. KTT1 xóa tài khoản dùng chung C1; KTT2 thêm tài khoản con dưới C1, lần đầu và lần gửi lại đã chọn "Thêm" ở 4d. KTM1 xóa tài khoản riêng của MD; KTM2 thêm tài khoản riêng dưới nó | Bị từ chối 10 nêu số hiệu tài khoản cấp trên, người xóa, Kế toán trưởng, giờ xóa; không ghi gì | PASS | |
| H25 | MSG-CHUNG-10 | Test frontend và trình duyệt, hai phiên. KTT1 mở hộp Thêm tài khoản con, gõ số hiệu và tên. KTT2 xóa tài khoản cấp trên. KTT1 bấm Lưu | Hộp hiện MSG-CHUNG-10 nêu tài khoản cấp trên, người xóa, giờ; phần đã gõ còn nguyên | PASS | artifacts/H25-buoc-3-cau-bao-cap-tren-da-bi-xoa.png |
| E01 | Dòng 13 | e2e. KTT2 đọc S (v0), KTT1 lưu. KTT2 gửi lệnh đổi mức với v0 kèm mật khẩu sai, ba lần | Mỗi lần bị từ chối 02, không phải câu sai mật khẩu; bộ đếm mật khẩu sai của KTT2 không tăng, tài khoản không bị khóa, không có dòng nhật ký mật khẩu sai; sau đó KTT2 gửi lệnh khác với mật khẩu đúng vẫn qua | PASS | |
| E02 | Dòng 13 | e2e. Như E01 nhưng không gửi mật khẩu; và lệnh bỏ Khóa ghi sổ có quy chế, không mật khẩu, phiên bản cũ | Cả hai bị từ chối 02, không phải `PASSWORD_CONFIRMATION_REQUIRED` | PASS | |
| E03 | Đồng thời | e2e. KTT1 và KTT2 đọc S (v0), gửi cùng lúc hai lệnh sửa tên khác nhau với v0 (lặp vài lần) | Đúng một lệnh 200, lệnh kia bị từ chối 02 nêu người thắng; tên là của lệnh 200; thêm đúng một dòng nhật ký; không lệnh nào 500 | PASS | |
| E04 | Câu 2 | e2e. KTT1 (không giữ vai trò ở MD) sửa S. KTM1 ở MD lưu S với phiên bản cũ | Bị từ chối 02, họ tên KTT1, ô vai trò trống | PASS | |
| E05 | Câu 2 | e2e. Người giữ hai vai trò ở HL sửa S. KTT2 lưu với phiên bản cũ | Bị từ chối 02, ô vai trò trống | PASS | |
| E06 | Câu 4 | e2e. KTT2 đọc một tài khoản nạp sẵn (v0). Chạy bước thuộc tính tài khoản của `seed-update` có đổi tài khoản đó. KTT2 lưu với v0 | Bị từ chối, mã `ACCOUNT_CHANGED`, họ tên trống, có giờ. Test frontend: `mentions` không có họ tên thì hiện câu chung `common:error.changedSinceRead` | PASS | |
| E07 | QT-81 c | e2e. KTM1 ở MD đọc C2 (v0). KTT1 ở HL nâng mức của S, C2 được nâng theo. KTM1 sửa tên C2 với v0 | Bị từ chối 02 nêu số hiệu C2, KTT1, ô vai trò trống (KTT1 không giữ vai trò ở MD); dòng nhật ký được đọc có `companyId` là MD | PASS | |
| E08 | 3b | e2e. KTT2 đọc C1 (v0, mức Tự do). KTT1 nâng S nên C1 được nâng. KTT2 gửi lệnh đặt C1 về Tự do (lỏng hơn S) với v0, mật khẩu đúng | Bị từ chối 02, không phải câu 3b | PASS | |
| E09 | 3c | e2e. Người có Sửa nhưng không có Đổi chính sách đọc S (v0). KTT1 lưu S. Người đó gửi lệnh đổi mức với v0 | Bị từ chối 02; không có dòng nhật ký Bị từ chối của 3c. Gửi lại với phiên bản mới thì nhận câu 3c và một dòng Bị từ chối như US-15 | PASS | |
| E10 | 3a | e2e. Phiên bản cũ, lệnh bỏ Khóa ghi sổ không có quy chế | Câu 3a ở ô Quy chế như trước (kiểm dạng lệnh trước khi đọc tài khoản) | PASS | |
| E11 | 2.3 dòng 6 | e2e. KTT1 thêm tài khoản con mới (phiên bản v0 của lệnh Thêm trả về). KTT2 sửa nó. KTT1 sửa với v0 | KTT1 bị từ chối 02 nêu KTT2. Ngược lại: chưa ai sửa, KTT2 lưu với v0 thì 200 | PASS | |
| E12 | Đồng thời, dòng 13 | e2e. KTT1 và KTT2 gửi cùng lúc hai lệnh đổi mức của S với v0, mật khẩu đúng | Đúng một lệnh 200; lệnh kia bị từ chối 02; đúng một dòng Đổi chính sách và một lượt thông báo kiểm soát | PASS | |
| E13 | Đồng thời, QT-81 c | e2e. KTT1 nâng mức của S và KTT2 sửa tên C1 (v0) gửi cùng lúc (lặp vài lần) | Không lệnh nào 500. Lệnh của KTT2 hoặc 200 (chạy trước lần nâng) hoặc bị từ chối 02 nêu KTT1; cuối cùng C1 luôn ở mức đã nâng | PASS | |
| E14 | Đồng thời | Test đơn vị của service. Lần kiểm trước mật khẩu thấy phiên bản khớp, lần đọc trong giao dịch thấy phiên bản khác | Lệnh bị từ chối 02 trong giao dịch, không ghi gì; mật khẩu chỉ được xét một lần | PASS | |
| E15 | 2.3 dòng 6 | Test frontend. Sau H13, bấm Lưu lần nữa không tải lại | PATCH vẫn gửi v0 và vẫn hiện MSG-CHUNG-02; hộp không tự lấy phiên bản mới | PASS | |
| E16 | MSG-CHUNG-10 | Test frontend. Mở hộp Sửa, gõ tên tiếng Anh. Người khác xóa tài khoản: danh sách tải lại không còn dòng đó, đọc tài khoản và lịch sử của nó đều 404 như máy chủ thật. Bấm Lưu, rồi Hủy | Hộp còn mở, phần đã gõ còn nguyên; PATCH gửi v0 và hộp hiện MSG-CHUNG-10; đóng hộp thì khung chi tiết đóng theo danh sách mới | PASS | artifacts/E16-buoc-3-hop-con-khi-dong-da-bi-xoa.png |
| E17 | 2.3 dòng 6 | Test frontend. Như E16, nhưng người khác ngừng dùng tài khoản khi bộ lọc là Đang dùng | Như E16, câu báo là MSG-CHUNG-02 | PASS | |
| E18 | 2.3 dòng 6 | Test frontend. Mở hộp Thêm tài khoản con, gõ tên tiếng Anh; tài khoản cha bị xóa (danh sách không còn dòng, đọc nó và lịch sử của nó đều 404); bấm Hủy | Hộp còn mở, phần đã gõ còn nguyên; đóng hộp thì khung chi tiết đóng | PASS | |
| E19 | 2.3 dòng 6 | Test frontend. Hộp Sửa đang mở, lịch sử đã hiện; lần đọc lại lịch sử trả 500 | Trang và hộp Sửa còn nguyên, lịch sử giữ các dòng cũ | PASS | |
| E20 | UC 4.1 bước 5 | Test frontend. Bấm vào một tài khoản đã bị người khác xóa mà danh sách chưa tải lại; lịch sử trả 404 | Khung chi tiết hiện như thường, phần lịch sử trống, không thành trang lỗi | PASS | |
| E21 | Đồng thời | e2e. Xóa tài khoản cấp trên và thêm tài khoản con dưới nó gửi cùng lúc (lặp vài lần, có và không có lựa chọn "Thêm" của 4d) | Không lệnh nào 500. Xóa được thì lệnh Thêm bị từ chối 10; không xóa được thì vì tài khoản đã có con (`ACCOUNT_IN_USE`) và lệnh Thêm được lưu | PASS | |
| R01 | 2.3 dòng 6 | e2e. PATCH không có `expectedUpdatedAt`; test DTO | 400, tài khoản và nhật ký không đổi | PASS | |
| R02 | 2.3 dòng 6 | e2e và test DTO. `expectedUpdatedAt` là chuỗi không phải ngày giờ, số, null | 400 | PASS | |
| R03 | UC 4.1 4b | e2e. Người không có quyền Sửa gửi PATCH với phiên bản cũ | 403 của guard như trước, một dòng Bị từ chối của guard; không lộ ai đã đổi | PASS | |
| R04 | QT-01 | e2e. Người ở MD gửi PATCH, Ngừng dùng, Xóa tới id của tài khoản riêng của HL: đang có, và đã bị xóa | 404 cả hai trường hợp, không phải `ACCOUNT_REMOVED`, không nêu số hiệu hay người xóa | PASS | |
| R05 | MSG-CHUNG-10 | e2e. PATCH, Ngừng dùng tới một id chưa từng có | 404 như trước | PASS | |
| R06 | 2.3 dòng 6 | e2e. `expectedUpdatedAt` là một giờ hợp lệ nhưng không phải phiên bản nào của S (ví dụ giờ tương lai) | Bị từ chối 02 theo dòng nhật ký mới nhất; tài khoản chưa có dòng nhật ký nào thì họ tên trống, giờ là `updatedAt` | PASS | |
| R07 | Hồi quy | Chạy lại `accounts.e2e-spec.ts`, `account-regulations`, `default-accounts`, `misa-accounts`, `misa-account-lookup`, `report-lines`, `partner-entries`, `seed-update-report-lines` (đều gọi PATCH /accounts) và `accounts-page.test.tsx`, `accounts-ledger.test.tsx`, `misa-accounts-page.test.tsx` sau khi thêm phiên bản vào lệnh gửi | Tất cả xanh; không còn lệnh PATCH /accounts nào trong test thiếu phiên bản | PASS | |
| R08 | MSG-CHUNG-10, QT-01 | e2e. Thêm tài khoản con dưới một id chưa từng có; dưới tài khoản riêng của pháp nhân khác, đang có và đã bị xóa | 404 như trước, không nêu người xóa | PASS | |

## Ghi chú lần chạy trình duyệt 2026-12-28

- Chrome với máy chủ và Postgres thật, hai người đăng nhập ở hai profile. Người lưu trước (Lê Thị Hai) chỉ giữ một vai trò ở Hoàn Long nên câu có vai trò.
- H21: cấp trên 6417 được nâng lên Chặn kéo theo bốn tài khoản con; câu báo ở tài khoản con nêu đúng người nâng cấp trên.
- H22: tên của người lưu trước và tên tiếng Anh của người lưu sau đều còn (đọc database).
- E16 chạy thêm trên Chrome: lần đầu hỏng (lịch sử trả 404 làm sập trang), sau khi sửa thì đạt.
- H19, H22 chạy lại trên Chrome sau bản sửa của review vòng 1.
- H25: câu báo nêu tài khoản cấp trên 64172 và người xóa Lê Thị Hai, Kế toán trưởng.
