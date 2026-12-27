Last run: 2026-12-26
Last synced: 2026-12-26

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba 5f69317 docs/r0-fin-01.md mục 4.1 (6a, bảng kiểm dòng 1 và 2), QT-07, 4.3 (2a, 2b, 3a, 3b), 4.9 G1a, 4.12, mục 6 dòng 6, 9, 17, 19 g; docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập -->

A là Trưởng bộ phận QC (qc@mindra.vn), QTV là quản trị viên, B là một người dùng khác; dữ liệu nạp sẵn. "Câu chung" và "câu đổi vai trò" là hai câu của 6a. "Về đăng nhập" nghĩa là màn hình đăng nhập hiện ra, ô Mật khẩu trống, màn hình đích không hiện.
Mốc thời gian (31 phút, 11 giờ, 12 giờ, 16 phút) dựng bằng cách dời `lastActivityAt`, `expiresAt`, `createdAt` của dòng phiên hoặc xóa cookie `access_token`, như `moveSession` của `finny_be/test/login.e2e-spec.ts`.
Case ghi (API) chạy bằng test e2e của backend hoặc test của server frontend; case còn lại chạy trên Chrome thật qua `pw`, riêng E08 và R14 chỉ chạy bằng test tự động.
N là người vừa được ghi nghỉ việc ở mọi pháp nhân, còn giữ phiên mở từ trước (dựng như `finny_be/test/support/resigned.ts`). Case phụ thuộc quyết định của story: H15, E20, E21 (C); H11, E13 (D); E18 (E); E30 (B, chỉ khi chọn thêm mức theo phiên); H16, R16 (G, phần tách được); E44, E45, R17 (H).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Cách điều hướng: sang trang khác, bấm lại mục đang mở, Trang chủ, trang Danh mục, địa chỉ chưa có trang, Back, Forward, chuyển hướng, đổi bộ lọc hoặc tab, trang lấy lại từ bộ nhớ, tải lại, mở thẳng | 12/12 | H01 đến H06, H15, H19, E04 đến E06, E09 đến E11, E14 |
| Điểm vào | Route: mọi route sau đăng nhập; GET /auth/session; POST /auth/refresh; cổng chuyển tiếp của server frontend | 4/4 | H13, H14, H17, R05, R06, R11 |
| Phân vùng | Token gửi kèm: còn hạn, hết hạn, sai chữ ký, không có, phiên không tồn tại | 5/5 | H13, E03, R07 đến R10 |
| Bảng quyết định | Câu báo: 11 cách phiên chấm dứt (hết 12 giờ, 9 lý do kết thúc khác, đổi vai trò) × token còn hạn hay đã hết | 11/11 dòng, cả hai cột | H01, H07 đến H09, H14, E02, E17 đến E19, E24, E62 |
| Bảng quyết định | Màn hình đăng nhập: thẻ còn nhớ người dùng, vừa đăng xuất, đã tải lại, khách × có bấm Back hay không | 6/6 cột | H01, H11, H15, E12, E14, E16 |
| Trạng thái × thao tác | Phiên: Đang mở, Hết hạn, Đã kết thúc × kiểm phiên, đổi token | 2/2 chuyển, 4/4 ô cấm (không gia hạn, không sống lại) | H13, E01, E24, E32 |
| Biên | Không thao tác 31 phút và 11 giờ vẫn còn phiên; 12 giờ: 12 giờ 1 phút; token truy cập 15 phút: 16 phút | 4/4 | H21, E61, E02, E03 |
| Biên | Giới hạn kiểm phiên: 60 và 61 lần mỗi phiên; 600 và 601 lần mỗi IP; chờ 3 giây | 5/5 | E30, E31, R04 |
| Đồng thời | Kiểm phiên cùng lúc với kết thúc phiên; hai thẻ cùng đổi token; hai thẻ cùng gặp phiên kết thúc vì đổi vai trò; nhiều 401 cùng lúc; điều hướng liên tiếp; StrictMode | 6/6 | E07, E08, E32, E33, E62, R13 |
| Phụ thuộc lỗi | Backend: mất mạng, 429, 5xx, quá giờ, trả sai dạng, bản trước chưa có route; bộ đếm Redis lỗi; lúc đổi token | 8/8 | E36, R01 đến R05, R14, R15 |
| Bảng quyết định | Trang lấy lại từ bộ nhớ: phiên còn hay đã hết × kiểm được, mất mạng, máy chủ lỗi | 5/6 cột (phiên còn và máy chủ lỗi gộp vào R17) | E10, E11, E44, E45, R17 |
| Phân quyền | Mật khẩu tạm, người thêm pháp nhân, phiên không có pháp nhân, khách | 4/4 | E23, E35, E64, E43, E14 |
| Bảng quyết định | Người đã nghỉ việc: phiên cũ chưa có cờ hay đã ở Hồ sơ × trang đích không cần ô quyền hay cần ô quyền × phiên còn hay đã kết thúc | 5/5 cột có nghĩa | H18, E39 đến E42 |
| Hành vi giữ lại | Thông báo nổi còn khi đổi trang (TASK-1313) | 1/1 | E38 |
| Bảng quyết định | Biểu mẫu chưa lưu × Ở lại hay rời đi × phiên còn hay đã kết thúc; thẻ khác đã chuyển pháp nhân | 4/4 cột | E26 đến E29 |
| Nhánh biểu đồ | Biểu đồ 2: nhánh 6a, nhánh mật khẩu tạm, nhánh phiên còn hiệu lực | 3/3 | H01, E35, H12 |
| Danh sách, trường nhập | Không có danh sách hay ô nhập mới | — | — |
| Ngoài phạm vi | Về Trang chủ kèm MSG-CHUNG-01 khi Back sau chuyển pháp nhân (4.3 2b); làm mới ô quyền khi ma trận đổi (QT-33 d); MSG-CHUNG-37 ở mọi biểu mẫu (19 g); giới hạn 120 và 600 toàn hệ thống kèm MSG-CHUNG-32 | — | TASK-1317 và story sau, xem `out_of_scope` |
| Câu hỏi mở | Email sau Back khi đã đăng xuất; email khi tải lại; ba ô của câu đổi vai trò; mục menu chưa có màn hình | — | Câu 1 đến 4 của story; H11, E13, H15, E18 đến E20, H16 đang theo Best guess |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | 6a, 4.12 | A đang ở Trang chủ; QTV bấm Kết thúc phiên của A ở màn Phiên đăng nhập; A bấm "Tổng quan" ở menu bên (TASK-1339) | Ngay lần bấm đó về đăng nhập với câu chung; ô Email là qc@mindra.vn; đường dẫn không chứa email | PASS | [H01-buoc-1-quan-tri-ket-thuc-phien](artifacts/H01-buoc-1-quan-tri-ket-thuc-phien.png), [H01-buoc-2-cau-chung-lan-bam-dau](artifacts/H01-buoc-2-cau-chung-lan-bam-dau.png) |
| H02 | 6a | Như H01, nhưng A đang ở trang Danh mục và bấm "Tổng quan" trong vòng 60 giây sau lần xem Trang chủ trước | Về đăng nhập với câu chung; các ô lối vào của Trang chủ không hiện | PASS | [H02-buoc-1-ve-dang-nhap](artifacts/H02-buoc-1-ve-dang-nhap.png) |
| H03 | 6a | Như H01, nhưng A mở một địa chỉ chưa có trang bằng đường dẫn trong ứng dụng | Về đăng nhập với câu chung; không hiện "Không tìm thấy trang" | PASS | [H03-buoc-1-ve-dang-nhap](artifacts/H03-buoc-1-ve-dang-nhap.png) |
| H04 | QT-07 a, bảng kiểm dòng 1 | Phiên của A đã 31 phút không thao tác; A bấm "Tổng quan" (TASK-1335) | Về đăng nhập với câu chung; ô Email giữ | BYPASS | |
| H05 | 6a | A đã xem Trang chủ rồi trang Người dùng; phiên bị QTV kết thúc; A bấm Back | Về đăng nhập với câu chung; Trang chủ không hiện | PASS | [H05-buoc-1-back](artifacts/H05-buoc-1-back.png) |
| H06 | 6a | A xem hai trang, bấm Back; phiên bị kết thúc; A bấm Forward | Về đăng nhập với câu chung | PASS | [H06-buoc-1-forward](artifacts/H06-buoc-1-forward.png) |
| H07 | 6a, QT-07 c | QTV gán thêm một vai trò cho A; trong 15 phút A bấm một mục menu (TASK-1338) | Về đăng nhập với câu đổi vai trò; ô Email là qc@mindra.vn | PASS | [H07-buoc-1-cau-doi-vai-tro](artifacts/H07-buoc-1-cau-doi-vai-tro.png) |
| H08 | 6a | Như H07, nhưng A bấm khi token truy cập đã hết hạn (16 phút) | Về đăng nhập với câu đổi vai trò; ô Email giữ | PASS | [H08-buoc-1-token-het-han](artifacts/H08-buoc-1-token-het-han.png) |
| H09 | 6a, QT-07 c | QTV gỡ một vai trò của A; A bấm một mục menu | Về đăng nhập với câu đổi vai trò | PASS | [H09-buoc-1-go-vai-tro](artifacts/H09-buoc-1-go-vai-tro.png) |
| H10 | 6a | Sau H07, A đăng nhập lại | Vào Trang chủ; ô lối vào theo vai trò mới hiện ngay; bấm Back không ra câu 6a nữa | PASS | [H10-buoc-1-trang-chu-vai-tro-moi](artifacts/H10-buoc-1-trang-chu-vai-tro-moi.png) |
| H11 | 6a, đăng xuất | A xem hai trang, đăng xuất, rồi bấm Back | Màn hình đăng nhập kèm câu chung; trang đã xem không hiện; ô Email là qc@mindra.vn (theo quyết định D) | PASS | [H11-buoc-2-back-sau-dang-xuat](artifacts/H11-buoc-2-back-sau-dang-xuat.png) |
| H12 | Chính | Phiên còn hiệu lực; A đi qua 4 trang, Back, Forward | Mọi trang mở; mỗi lần đổi trang có đúng một lời kiểm phiên trả 204; "Lần thao tác gần nhất" của phiên ở màn Phiên đăng nhập dời theo | PASS | [H12-buoc-1-sau-6-lan-doi-trang](artifacts/H12-buoc-1-sau-6-lan-doi-trang.png) |
| H13 | Chính (API) | GET /auth/session bằng token của phiên còn hiệu lực | 204, không có body; lần thao tác gần nhất dời theo; hạn của phiên là 12 giờ kể từ khi đăng nhập | PASS |  |
| H14 | 6a (API) | Phiên kết thúc do gán vai trò, rồi phiên khác do gỡ vai trò: GET /auth/session bằng token còn hạn, rồi POST /auth/refresh | Cả hai đường trả 401 với mã đổi vai trò; body không có email hay người làm | PASS |  |
| H15 | 6a, tải lại | Phiên của A bị QTV kết thúc; A bấm F5 | Về đăng nhập với câu chung; ô Email trống (theo quyết định C) | PASS | [H15-buoc-1-tai-lai](artifacts/H15-buoc-1-tai-lai.png) |
| H16 | FIN-02 2.3 | Người không có ô quyền nào đăng nhập | Menu bên chỉ còn Tổng quan; không mục nào dẫn tới "Không tìm thấy trang" (chỉ khi chọn ẩn ngay ở quyết định G) | BYPASS | |
| H17 | 6a, mọi route | Test đi hết bảng route của ứng dụng: phiên đã kết thúc, điều hướng tới từng route sau đăng nhập | Route nào cũng về đăng nhập với câu chung; route không nằm dưới cổng kiểm phiên làm test đỏ | PASS |  |
| H18 | 5c | N đang ở trang Người dùng; bấm "Tổng quan" | Về Hồ sơ của tôi với câu 5c, không về đăng nhập; Trang chủ không hiện; không có lời báo mở màn hình và không thêm dòng nhật ký (Trang chủ không cần ô quyền) | PASS | [H18-buoc-1-ve-ho-so](artifacts/H18-buoc-1-ve-ho-so.png) |
| H19 | 6a | Như H01, nhưng A bấm "Danh mục" (trang không gọi API) | Về đăng nhập với câu chung; trang Danh mục không hiện | PASS | [H19-buoc-1-ve-dang-nhap](artifacts/H19-buoc-1-ve-dang-nhap.png) |
| H20 | 6a, đăng xuất | A mở Hồ sơ của tôi, bấm Đăng xuất ở menu tài khoản, rồi bấm Back (TASK-1341) | Ngay sau khi đăng xuất: không có câu 6a. Sau khi bấm Back: màn hình đăng nhập kèm câu chung, ô Email là qc@mindra.vn; Hồ sơ không hiện lại | PASS | [H20-buoc-1-ho-so-cua-toi](artifacts/H20-buoc-1-ho-so-cua-toi.png), [H20-buoc-2-back-ve-dang-nhap](artifacts/H20-buoc-2-back-ve-dang-nhap.png) |
| H21 | QT-07 a, issue #126 | A đăng nhập, không thao tác 31 phút, rồi bấm "Tổng quan" và "Danh mục" (TASK-1378) | Vẫn làm việc bình thường, không về đăng nhập; hạn của phiên là 12 giờ kể từ khi đăng nhập | PASS | [H21-buoc-1-khong-thao-tac-31-phut](artifacts/H21-buoc-1-khong-thao-tac-31-phut.png) |
| H22 | QT-07 a, 4.12 | Quản trị viên mở màn hình Phiên đăng nhập (TASK-1378) | Dòng mô tả ghi "Phiên hết hạn sau 12 giờ kể từ khi đăng nhập. Dữ liệu phiên lưu 1 năm.", không còn nhắc 30 phút | PASS | [H22-buoc-1-man-phien-dang-nhap](artifacts/H22-buoc-1-man-phien-dang-nhap.png) |
| E01 | QT-07 a | Phiên của A đã 29 phút không thao tác; A bấm một mục menu | Trang mở; hạn của phiên dời thêm 30 phút | BYPASS | |
| E02 | bảng kiểm dòng 2 | Phiên của A tạo 12 giờ 1 phút trước, vừa thao tác 1 phút trước; A bấm một mục menu | Về đăng nhập với câu chung | PASS | [E02-buoc-1-qua-12-gio](artifacts/E02-buoc-1-qua-12-gio.png) |
| E03 | QT-07 a | Phiên còn hiệu lực, token truy cập đã hết hạn (16 phút); A bấm một mục menu | Trang mở sau một lần đổi token ngầm; không về đăng nhập | PASS | [E03-buoc-1-doi-token-ngam](artifacts/E03-buoc-1-doi-token-ngam.png) |
| E04 | 6a | Phiên còn hiệu lực; A ở Trang chủ bấm lại "Tổng quan" | Trang không nháy, không bị che; đúng một lời kiểm phiên | PASS | [E04-buoc-1-bam-lai](artifacts/E04-buoc-1-bam-lai.png) |
| E05 | 6a | Phiên còn hiệu lực; ở danh sách Người dùng A gõ ô tìm, đổi trang, đổi bộ lọc liên tục trong 5 giây | Trang không bị che; ô đang gõ giữ con trỏ và chữ; không quá một lời kiểm phiên | PASS | [E05-buoc-1-go-o-tim](artifacts/E05-buoc-1-go-o-tim.png) |
| E06 | 6a | Phiên đã bị kết thúc; A đổi bộ lọc hoặc tab trong trang đang mở | Về đăng nhập với câu chung | PASS | [E06-buoc-1-doi-bo-loc](artifacts/E06-buoc-1-doi-bo-loc.png) |
| E07 | 6a | Phiên còn hiệu lực; A bấm Back 5 lần trong 1 giây | Trang cuối hiện đúng; không quá 5 lời kiểm phiên, lời của trang đã rời bị hủy | PASS | [E07-buoc-1-back-5-lan](artifacts/E07-buoc-1-back-5-lan.png) |
| E08 | 6a | Bản chạy có StrictMode; A đổi trang một lần (test tự động) | Đúng một lời kiểm phiên | PASS |  |
| E09 | 4.2 1a | Người đang dùng mật khẩu tạm mở Trang chủ, bị chuyển về trang đổi mật khẩu | Tới trang đổi mật khẩu; không quá hai lời kiểm phiên, không lặp | PASS | [E09-buoc-1-doi-mat-khau](artifacts/E09-buoc-1-doi-mat-khau.png) |
| E10 | 6a, Back | A ở danh sách Người dùng, mở một trang ngoài Finny; phiên bị kết thúc; A bấm Back và trình duyệt lấy trang lại từ bộ nhớ | Danh sách không hiện; về đăng nhập với câu chung | PASS | [E10-buoc-1-lay-lai-tu-bo-nho](artifacts/E10-buoc-1-lay-lai-tu-bo-nho.png) |
| E11 | 19 g | Phiên còn hiệu lực; A đang nhập dở một biểu mẫu, mở trang ngoài Finny rồi bấm Back | Biểu mẫu hiện lại, chữ đã nhập còn nguyên | PASS | [E11-buoc-1-bieu-mau-con-nguyen](artifacts/E11-buoc-1-bieu-mau-con-nguyen.png) |
| E12 | đăng xuất | A đăng xuất, không bấm gì thêm | Màn hình đăng nhập không có câu 6a, ô Email trống (như US-08 E26) | PASS |  |
| E13 | 6a | A đăng xuất; B đăng nhập ở cùng thẻ rồi đăng xuất; bấm Back | Câu chung; ô Email là email của B, không phải của A | PASS | [E13-buoc-1-back-email-cua-B](artifacts/E13-buoc-1-back-email-cua-B.png) |
| E14 | 6a | Trình duyệt chưa từng đăng nhập mở thẳng /system/users | Màn hình đăng nhập không có câu 6a, ô Email trống | PASS | [E14-buoc-1-khach](artifacts/E14-buoc-1-khach.png) |
| E15 | 6a | A mở hai thẻ; đăng xuất ở thẻ 2; ở thẻ 1 bấm một mục menu | Thẻ 1 về đăng nhập với câu chung; ô Email giữ | PASS | [E15-buoc-1-the-1](artifacts/E15-buoc-1-the-1.png) |
| E16 | 6a | Sau H01, A bấm Back | Vẫn là màn hình đăng nhập với câu chung; không trang nào của phiên cũ hiện lại | PASS | [E16-buoc-1-back-sau-khi-bi-ket-thuc](artifacts/E16-buoc-1-back-sau-khi-bi-ket-thuc.png) |
| E17 | 4.9 G1a | A (quản trị viên) tự gỡ một vai trò của mình, xác nhận, rồi bấm một mục menu | Về đăng nhập với câu đổi vai trò | PASS | [E17-buoc-1-tu-go-vai-tro](artifacts/E17-buoc-1-tu-go-vai-tro.png) |
| E18 | QT-07 a c | Phiên của A đã quá 12 giờ, sau đó QTV mới gán vai trò cho A; A bấm một mục menu | Về đăng nhập với câu chung (theo câu 3 b) | PASS | [E18-buoc-1-het-12-gio-truoc](artifacts/E18-buoc-1-het-12-gio-truoc.png) |
| E19 | QT-07 c (API) | Phiên bị kết thúc vì vai trò bị gỡ tự động khi nghỉ việc (việc chạy 00:00) | GET /auth/session và POST /auth/refresh trả 401 với mã đổi vai trò (theo câu 3 a) | PASS |  |
| E20 | 6a, tải lại | QTV gán vai trò cho A; A bấm F5 | Về đăng nhập với câu đổi vai trò; ô Email trống | PASS | [E20-buoc-1-tai-lai](artifacts/E20-buoc-1-tai-lai.png) |
| E21 | 6a, tải lại | Trình duyệt không còn cookie phiên (đã quá 12 giờ) mở lại ứng dụng | Màn hình đăng nhập không có câu 6a | PASS | [E21-buoc-1-khong-con-cookie](artifacts/E21-buoc-1-khong-con-cookie.png) |
| E22 | QT-07 c | A có hai phiên trên hai trình duyệt; QTV gán vai trò cho A | Ở lần điều hướng kế tiếp, cả hai trình duyệt về đăng nhập với câu đổi vai trò | PASS | [E22-buoc-1-trinh-duyet-2](artifacts/E22-buoc-1-trinh-duyet-2.png) |
| E23 | QT-07 e | QTV thêm một pháp nhân mới (được gán Quản trị ở đó) rồi bấm một mục menu | Không về đăng nhập; trang mở | PASS | [E23-buoc-1](artifacts/E23-buoc-1.png) |
| E24 | 6a (API) | Với từng cách chấm dứt khác: đăng xuất, tự kết thúc, quản trị viên kết thúc, đổi mật khẩu, cấp lại mật khẩu, khóa, đổi email, ngừng hoạt động pháp nhân, dùng lại token, hết 12 giờ: GET /auth/session bằng token còn hạn, rồi POST /auth/refresh | Cả hai đường trả 401 với mã như hiện nay; không có mã đổi vai trò, không có lý do, email hay người kết thúc trong body; dòng phiên không đổi | PASS |  |
| E25 | QT-07 a (API) | Phiên còn hiệu lực gọi GET /auth/session lúc đã 29 phút không thao tác, rồi gọi lại sau 29 phút nữa | Cả hai lần 204: kiểm phiên được tính là thao tác | BYPASS | |
| E26 | 4.3 3b | Thẻ 1 ở Hoàn Long; thẻ 2 chuyển sang Mindra; ở thẻ 1 A bấm sang trang khác, mở một biểu mẫu rồi lưu | Thanh trên của thẻ 1 vẫn ghi Hoàn Long sau khi đổi trang; lệnh lưu bị chặn bằng câu 3b, dữ liệu đã nhập còn | PASS | [E26-buoc-1-luu-bi-chan](artifacts/E26-buoc-1-luu-bi-chan.png) |
| E27 | 19 g | Ở màn Vai trò và quyền A đổi một ô chưa lưu, bấm một mục menu, chọn "Ở lại" | Hộp hỏi hiện trước; không có lời kiểm phiên nào; ô đã đổi còn nguyên | PASS | [E27-buoc-1](artifacts/E27-buoc-1.png) |
| E28 | 19 g | Như E27, nhưng A chọn rời đi; phiên còn hiệu lực | Trang mới mở sau đúng một lời kiểm phiên | PASS | [E28-buoc-1](artifacts/E28-buoc-1.png) |
| E29 | 19 g, 6a | Như E28, nhưng phiên đã bị kết thúc | Về đăng nhập với câu chung | PASS | [E29-buoc-1](artifacts/E29-buoc-1.png) |
| E30 | mục 6 dòng 6 (API) | Chỉ khi quyết định B chọn thêm mức theo phiên: một phiên gọi GET /auth/session 60 lần trong một phút, rồi lần thứ 61; một phiên khác cùng địa chỉ IP gọi một lần | 60 lần đầu 204; lần 61 trả 429; phiên vẫn mở; phiên kia nhận 204 | BYPASS | |
| E31 | mục 6 dòng 6, 9 (API) | 30 phiên cùng một địa chỉ IP, mỗi phiên gọi 20 lần trong một phút, rồi thêm một lần | 600 lần đầu 204; lần 601 trả 429; không phiên nào bị kết thúc | PASS |  |
| E32 | QT-07 b (API) | 20 lời GET /auth/session gửi cùng lúc với lệnh kết thúc phiên đó | Mỗi lời nhận 204 hoặc 401; lời gửi sau khi lệnh kết thúc xong đều 401; `expiresAt` của dòng phiên không vượt `endedAt` | PASS |  |
| E33 | QT-07 | Hai thẻ của A cùng đổi trang lúc token truy cập vừa hết hạn | Cả hai thẻ mở được trang; phiên không bị kết thúc với lý do dùng lại token | PASS | [E33-buoc-1-the-2](artifacts/E33-buoc-1-the-2.png) |
| E34 | 6a | Giao diện tiếng Anh, làm như H07 | Câu đổi vai trò hiện bằng tiếng Anh; câu chung tiếng Anh không đổi | PASS | [E34-buoc-1-tieng-anh](artifacts/E34-buoc-1-tieng-anh.png) |
| E35 | 4.2 1a (API) | Phiên đang dùng mật khẩu tạm gọi GET /auth/session | 204 | PASS |  |
| E36 | 6a | Giao diện mới chạy với backend bản trước, chưa có GET /auth/session (trả 404) | Mọi trang mở như trước; không về đăng nhập | PASS | [E36-buoc-1-trang-van-mo](artifacts/E36-buoc-1-trang-van-mo.png) |
| E37 | 6a | Màn hình đăng nhập với câu đổi vai trò ở chiều rộng 390 và 768 | Câu không tràn khung, không che ô nhập | PASS | [E37-buoc-1-rong-390](artifacts/E37-buoc-1-rong-390.png), [E37-buoc-1-rong-768](artifacts/E37-buoc-1-rong-768.png) |
| E38 | TASK-1313 | Phiên còn hiệu lực; một thông báo nổi ở góc màn hình đang hiện; A bấm sang trang khác | Thông báo vẫn hiện trong lúc chờ kiểm phiên và sau khi trang mới mở | PASS |  |
| E39 | 5c, QT-34 h | N đang ở Trang chủ; bấm mục dẫn tới trang Người dùng (cần ô quyền) | Về Hồ sơ của tôi với câu 5c; danh sách người dùng không được gọi; nhật ký có đúng một dòng Bị từ chối cho lần mở này | PASS | [E39-buoc-1-ve-ho-so](artifacts/E39-buoc-1-ve-ho-so.png) |
| E40 | 5c | N đã ở Hồ sơ của tôi: bấm "Hồ sơ của tôi" ở menu tài khoản, Back, Forward, gõ địa chỉ Trang chủ, tổng cộng 5 lần | Luôn dừng ở Hồ sơ của tôi, câu 5c hiện một lần; trang không nháy liên tục, không lặp lời gọi; lời kiểm phiên không sinh dòng nhật ký nào | PASS | [E40-buoc-1-luon-o-ho-so](artifacts/E40-buoc-1-luon-o-ho-so.png) |
| E41 | 5c, 6a | N đang ở Hồ sơ của tôi; QTV kết thúc phiên của N; N bấm Back | Về đăng nhập với câu chung, không ở lại Hồ sơ | PASS | [E41-buoc-1-ve-dang-nhap](artifacts/E41-buoc-1-ve-dang-nhap.png) |
| E42 | 5c (API) | Phiên còn hiệu lực của N gọi GET /auth/session; QTV kết thúc phiên đó; gọi lại | Lần đầu 403 với mã chỉ xem Hồ sơ của tôi, không có dòng nhật ký; lần sau 401, không phải 403 | PASS |  |
| E43 | QT-08 (API) | Phiên không có pháp nhân đang làm việc (người chưa có vai trò) gọi GET /auth/session | 204 | PASS |  |
| E44 | 6a, Back | A ở danh sách Người dùng, mở một trang ngoài Finny; đăng xuất ở thẻ khác; ngắt mạng; bấm Back; rồi nối mạng và bấm "Tải lại" | Lúc mất mạng: danh sách không hiện, có câu MSG-CHUNG-35 và nút "Tải lại". Sau khi bấm: về đăng nhập với câu chung (theo quyết định H) | PASS | [E44-buoc-1-mat-mang](artifacts/E44-buoc-1-mat-mang.png), [E44-buoc-2-ve-dang-nhap](artifacts/E44-buoc-2-ve-dang-nhap.png) |
| E45 | 19 g | Phiên còn hiệu lực; A đang nhập dở một biểu mẫu, mở trang ngoài Finny; ngắt mạng; bấm Back; rồi nối mạng và bấm "Tải lại" | Lúc mất mạng: biểu mẫu không hiện, có câu MSG-CHUNG-35. Sau khi bấm: biểu mẫu hiện lại, chữ đã nhập còn nguyên (theo quyết định H) | PASS | [E49-buoc-1-mat-mang-chuot](artifacts/E49-buoc-1-mat-mang-chuot.png), [E49-buoc-1-mat-mang-phim](artifacts/E49-buoc-1-mat-mang-phim.png), [E49-buoc-2-hop-thoai-hien-lai](artifacts/E49-buoc-2-hop-thoai-hien-lai.png) |
| E46 | 6a, 4.2 | QTV gán vai trò cho A lúc A đang mở hộp Đổi mật khẩu ở Hồ sơ của tôi; A nhập đủ ba ô rồi bấm Lưu | Mật khẩu không đổi; về đăng nhập với câu đổi vai trò; ô Email là qc@mindra.vn | PASS | [E46-buoc-1](artifacts/E46-buoc-1.png) |
| E47 | 6a | Token truy cập đã hết hạn, phiên đã bị kết thúc; A bấm một mục menu; lời đổi token trả lời sau hơn 3 giây (test tự động) | Sau 3 giây trang đích mở; khi có trả lời 401 thì vẫn về đăng nhập với câu chung | PASS |  |
| E48 | 6a, Back | A bấm một mục menu rồi rời khỏi Finny khi trang đích còn chờ kiểm phiên; mất mạng; trình duyệt lấy trang lại từ bộ nhớ (test tự động) | Trang đích không được dựng, không gọi lời đọc nào; có câu MSG-CHUNG-35 và nút "Tải lại" | PASS |  |
| E49 | 19 g | Phiên còn hiệu lực; A đang nhập dở trong hộp thoại Thêm người dùng, mở trang ngoài Finny; ngắt mạng; bấm Back; bấm Escape hai lần; nối mạng rồi bấm "Tải lại" bằng chuột, lần sau bằng Tab và Enter | Lúc mất mạng: hộp thoại không hiện, nút "Tải lại" bấm được bằng cả hai cách, Escape không đóng hộp thoại. Sau khi bấm: hộp thoại hiện lại, chữ đã nhập còn nguyên, con trỏ ở ô đang nhập; Escape lúc này đóng hộp thoại như thường | PASS | [E49-buoc-1-mat-mang-chuot](artifacts/E49-buoc-1-mat-mang-chuot.png), [E49-buoc-1-mat-mang-phim](artifacts/E49-buoc-1-mat-mang-phim.png), [E49-buoc-2-hop-thoai-hien-lai](artifacts/E49-buoc-2-hop-thoai-hien-lai.png) |
| E50 | 6a, 4.2 | A xem một trang rồi đổi mật khẩu thành công; sau đó bấm Back | Ngay sau khi đổi: màn hình đăng nhập với câu "Đã đổi mật khẩu…", không có câu 6a. Sau khi bấm Back: câu chung, ô Email là qc@mindra.vn | PASS | [E50-buoc-1-da-doi](artifacts/E50-buoc-1-da-doi.png), [E50-buoc-2-back](artifacts/E50-buoc-2-back.png) |
| E58 | 19 g | Trang có hộp thoại đang mở được lấy lại từ bộ nhớ lúc máy chủ lỗi; một hộp thoại khác tự mở trong lúc trang còn ẩn (test tự động); bấm "Thử lại" | Lúc ẩn: nút "Thử lại" vẫn bấm được. Sau khi hiện lại: hộp thoại mở sau nằm trên, hộp thoại đầu còn chữ đã nhập | PASS |  |
| E59 | 19 g | Hai hộp thoại chồng nhau, trang được lấy lại từ bộ nhớ, phiên còn hiệu lực; chưa bấm gì trên trang, nhấn Escape hai lần | Mỗi lần Escape chỉ đóng một hộp thoại, từ trên xuống; con trỏ về đúng nút đã mở hộp thoại vừa đóng | PASS |  |
| E60 | QT-07 c, 4.2 | A đăng nhập ở hai thiết bị; đổi mật khẩu ở thiết bị 1; ở thiết bị 2, đang ở Trang chủ, bấm "Tổng quan" (TASK-1347). Gọi thêm API bằng token của phiên thiết bị 2 | Ngay lần bấm đó thiết bị 2 về đăng nhập với câu chung, ô Email giữ. GET /auth/session và POST /auth/refresh của phiên đó trả 401 | PASS | [E60-buoc-1-thiet-bi-khac](artifacts/E60-buoc-1-thiet-bi-khac.png) |
| E61 | QT-07 a, issue #126 | A đăng nhập, không thao tác 11 giờ, token truy cập đã hết hạn; A bấm một mục menu (TASK-1378). Gọi thêm GET /auth/session bằng API | Trang mở sau một lần đổi token ngầm; không về đăng nhập; API trả 204 | PASS | [E61-buoc-1-khong-thao-tac-11-gio](artifacts/E61-buoc-1-khong-thao-tac-11-gio.png) |
| E62 | 6a, QT-07 c | A mở hai thẻ; QTV gán vai trò cho A; A bấm một mục menu ở thẻ 1, rồi ở thẻ 2 (TASK-1338). Làm lại khi token truy cập đã hết hạn | Cả hai thẻ về đăng nhập với câu đổi vai trò; ô Email là qc@mindra.vn | PASS | [E62-buoc-1-the-1](artifacts/E62-buoc-1-the-1.png), [E62-buoc-2-the-2](artifacts/E62-buoc-2-the-2.png) |
| E63 | 6a | Sau E62, A đăng nhập lại ở thẻ 1 rồi điều hướng; sau đó đăng xuất và mở một thẻ mới | Đăng nhập và điều hướng như thường; sau khi đăng xuất không còn cookie phiên nào, thẻ mới không có câu 6a | PASS | [E63-buoc-1-dang-nhap-lai](artifacts/E63-buoc-1-dang-nhap-lai.png), [E63-buoc-2-the-moi](artifacts/E63-buoc-2-the-moi.png) |
| E64 | 4.2 1a, 6a | Người dùng mật khẩu tạm ở màn hình đổi mật khẩu lần đầu (TASK-1349, nằm ngoài khung ứng dụng): (1) vai trò đổi, nhập đủ ba ô rồi bấm Lưu, sau đó mở màn hình đó ở thẻ mới; (2) sang trang ngoài Finny, phiên bị kết thúc, bấm Back | (1) Cả hai thẻ về đăng nhập với câu đổi vai trò; (2) về đăng nhập với câu chung, màn hình đổi mật khẩu không hiện lại | PASS | [E64-buoc-1-mat-khau-tam](artifacts/E64-buoc-1-mat-khau-tam.png), [E64-buoc-2-back](artifacts/E64-buoc-2-back.png) |
| R01 | mục 6 dòng 17 | Phiên còn hiệu lực; ngắt mạng; A bấm một mục menu; nối mạng lại rồi bấm tiếp | Không về đăng nhập; trang đích hiện, phần cần tải báo mất kết nối như hiện nay; có mạng lại thì dùng tiếp, không phải đăng nhập | PASS | [R01-buoc-1-mat-mang](artifacts/R01-buoc-1-mat-mang.png) |
| R02 | mục 6 dòng 6 | GET /auth/session trả 429; A bấm một mục menu | Trang đích mở; không về đăng nhập; không có câu báo mới | PASS | [R02-buoc-1-trang-van-mo](artifacts/R02-buoc-1-trang-van-mo.png) |
| R03 | mục 6 dòng 14 | GET /auth/session trả 500, 502 hoặc 504 | Trang đích mở; không về đăng nhập | PASS | [R03-buoc-1-trang-van-mo](artifacts/R03-buoc-1-trang-van-mo.png) |
| R04 | mục 6 dòng 9 | GET /auth/session không trả lời | Trang đích hiện sau không quá 3 giây; không về đăng nhập | PASS | [R04-buoc-1-trang-van-mo](artifacts/R04-buoc-1-trang-van-mo.png) |
| R05 | QT-07 (API) | Token truy cập đã hết hạn; lúc đổi token backend trả 503, trả 429, hoặc không trả lời | Server của frontend không xóa cookie và trả đúng loại lỗi đó, không trả 401; giao diện không về đăng nhập; lần đổi token sau thành công | PASS | [R05-buoc-1-doi-token-loi](artifacts/R05-buoc-1-doi-token-loi.png) |
| R06 | 6a (API) | Lúc đổi token backend trả 401 | Server của frontend xóa cookie và trả 401 kèm mã của backend; mã đổi vai trò thì giữ cookie refresh (E62) | PASS |  |
| R07 | 6a (API) | GET /auth/session và POST /auth/refresh bằng token sai chữ ký, mang mã của một phiên đã kết thúc vì đổi vai trò | 401 với mã như hiện nay; không có mã đổi vai trò | PASS |  |
| R08 | 6a (API) | GET /auth/session không gửi token | 401 | PASS |  |
| R09 | 6a (API) | Phiên kết thúc vì đổi vai trò; GET /auth/session bằng token truy cập ký đúng nhưng đã hết hạn | 401 không có mã đổi vai trò (lý do chỉ có ở bước đổi token) | PASS |  |
| R10 | 6a (API) | GET /auth/session bằng token ký đúng mang mã của một phiên không tồn tại | 401 không có mã đổi vai trò | PASS |  |
| R11 | cổng chuyển tiếp (API) | POST tới /api/backend/auth/session | 404; không có yêu cầu nào tới backend | PASS |  |
| R12 | 6a | Mở /login?reason=abc | Màn hình đăng nhập không có câu báo nào | PASS | [R12-buoc-1](artifacts/R12-buoc-1.png) |
| R13 | 6a | Phiên đã bị kết thúc; A mở một trang gọi ba API cùng lúc | Một lần về đăng nhập, một câu chung, không nháy lại | PASS | [R13-buoc-1](artifacts/R13-buoc-1.png) |
| R14 | 6a | GET /auth/session trả 200 kèm body không đúng hợp đồng (test tự động) | Trang đích mở; không về đăng nhập | PASS |  |
| R15 | mục 6 dòng 14 (API) | Bộ đếm giới hạn (Redis) báo lỗi khi gọi GET /auth/session | Trả lỗi 5xx, không trả 401; phiên không bị kết thúc; giao diện xử lý như R03 | PASS |  |
| R16 | FIN-02 2.3 | Test: mọi mục của menu bên, trang Hệ thống, trang Danh mục và ô ở Trang chủ khớp một route thật | Thêm một mục không có route làm test đỏ (chỉ khi chọn ẩn ngay ở quyết định G) | BYPASS | |
| R17 | mục 6 dòng 14 | Trang được trình duyệt lấy lại từ bộ nhớ; GET /auth/session trả 500, trả 429, hoặc không trả lời 3 giây | Trang cũ không hiện; có câu lỗi chung và nút "Thử lại"; không về đăng nhập, cookie phiên còn (theo quyết định H) | PASS | [R17-buoc-1-loi-429](artifacts/R17-buoc-1-loi-429.png), [R17-buoc-1-loi-500](artifacts/R17-buoc-1-loi-500.png), [R17-buoc-1-loi-khong-tra-loi](artifacts/R17-buoc-1-loi-khong-tra-loi.png) |

BYPASS theo quyết định của chủ dự án ngày 2026-12-25:

- E30: quyết định B chỉ giới hạn 600 yêu cầu mỗi phút cho mỗi địa chỉ IP, không có mức theo phiên.
- H04, E01, E25 (ngày 2026-12-26, TASK-1378): BA bỏ mốc 30 phút không thao tác ở issue #126, thay bằng H21, E61.
- H16, R16: quyết định G tách việc ẩn mục menu chưa có màn hình khỏi story này, chờ BA trả lời câu 4. Hiện 10 mục menu bên vẫn dẫn tới "Không tìm thấy trang" khi phiên còn hiệu lực.

Thêm khi `/work` ngày 2026-12-25: E46 đến E48; sau review vòng 1: E49, E50; sau review vòng 2: E58, E59 (không dùng E51 đến E57: phần đó đã tách sang story sau).

## Ghi chú cách chạy (2026-12-26)

- Chạy trên Chrome thật (có giao diện) với bản build production của giao diện, backend, Postgres và Redis thật. Lỗi mạng và lỗi máy chủ dựng bằng cách ngắt mạng của trình duyệt hoặc cho một proxy cục bộ trả 429, 5xx, 404, không trả lời.
- Không có ảnh, chỉ chạy bằng test tự động (unit, server của giao diện hoặc e2e backend): H13, H14, H17, E08, E19, E24, E25, E31, E32, E35, E38, E42, E43, E47, E48, E58, E59, R06, R07, R08, R09, R10, R11, R14, R15.
- A là qc@mindra.vn. Case cần mở trang Người dùng dùng chienluoc@mindra.vn, được gán thêm vai trò Quản trị tại Mindra trong dữ liệu thử; E23, E26 đến E29 dùng quản trị viên.
- H01: quản trị viên bấm Kết thúc trên màn hình Phiên đăng nhập. Ở các case khác, việc kết thúc phiên, gán và gỡ vai trò gọi thẳng API; ghi nhận nghỉ việc và dời mốc thời gian làm trong database.
- E12: chạy trên Chrome cùng lượt với H11, không chụp riêng.
- E44: khi có mạng lại, trang tự đọc dữ liệu, thấy phiên đã hết và về đăng nhập, có thể trước khi kịp bấm "Tải lại". Lúc mất mạng nút vẫn bấm được.
- E40: các lần quay lại chỉ gồm Trang chủ và Hồ sơ của tôi. Quay lại một trang cần ô quyền thì có một dòng Bị từ chối cho lần mở đó, theo TASK-1313, không phải do lời kiểm phiên.
