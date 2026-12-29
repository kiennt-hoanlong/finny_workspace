Last run: 2026-12-29 (chữ mặc định của ô chọn: case mới H24); 2026-12-28 (sửa lỗi rà soát 28/12/2026: case mới H23, E47). Trước đó: 2026-12-23
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình; Integration cho lệnh gửi thẳng, nạp sẵn, case đồng thời và hai service của FIN-13) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 4.6 (bản d246e9e); docs/r0-fin-13.md mục 4.17 bước 3, ngoại lệ 2e, 2s; docs/product/release-0/fin-02/sequences.md#26-bảng-tra-tài-khoản-misa-cũ; issue #64 đến #68 (BA trả lời 23/12/2026) -->

Dữ liệu dựng sẵn: Kế toán trưởng `ketoantruong@hoanlong.vn` tại Hoàn Long (HL) và Mindra (MDR); bảng tra vừa nạp sẵn (118 dòng, 90 có tài khoản Finny, 28 trống); HL có tài khoản riêng 64171 dưới 6417; hệ thống tài khoản nạp sẵn 195 tài khoản.
Vai trò thử quyền ở HL: Chỉ Xem; Xem + Sửa; Xem + Xuất dữ liệu (ô FIN-02); Tạo ở FIN-13 mà không có Sửa ở FIN-02. Một người có Sửa ở HL, chỉ Xem ở MDR.
Case ghi "e2e" hoặc "test tự động" chạy bằng test của repo, không chụp ảnh. Service của FIN-13 chưa có route: gọi thẳng service trong test e2e trên Postgres thật.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Trang bảng tra qua mục ở Lối vào Danh mục; hộp Sửa; nút Xuất ra Excel; migration nạp sẵn; service tra; service lưu lựa chọn; ngừng dùng và xóa tài khoản (UC 4.2); lệnh gửi thẳng thêm, sửa, ngừng dùng, xóa tài khoản MISA cũ | 8/8 | H01, H06, H12, H14, H17, H18, H16, R29 đến R32 |
| Phân vùng | Ô Tài khoản Finny khi Sửa: hợp lệ; 4111; để trống ở dòng trống; xóa trống ở dòng đã có; không tồn tại; Ngừng dùng; Khóa ghi sổ; riêng của pháp nhân đang làm việc; riêng của pháp nhân khác; có tài khoản con dùng chung; có tài khoản con riêng ở pháp nhân đang làm việc; có tài khoản con riêng ở pháp nhân khác; giữ nguyên tài khoản đang có; để trống khi gửi thẳng; bị Ngừng dùng sau lúc mở hộp | 15/15 | H06, H10, R01, R02, R05, R06, R07, R08, R09, R04, R10, E12, E13, R03, R11 |
| Phân vùng | Danh sách chọn của ô Tài khoản Finny: có tài khoản dùng chung chi tiết nhất và 4111; không có cấp trên, tài khoản riêng, Khóa ghi sổ, Ngừng dùng; khác nhau theo pháp nhân | 3/3 | H07, E11 |
| Phân vùng | Từ khóa: rỗng; mã MISA cũ; tên MISA cũ không dấu; mã Finny; tên Finny; hoa thường và khoảng trắng thừa; không khớp; ký tự % và _ | 8/8 | H01, H04, H03, H04, H03, E05, R27, R28 |
| Phân vùng | Lệnh sửa gửi thẳng: id sai dạng; id không có; thiếu hoặc sai mốc đã đọc; có trường lạ | 4/4 | R33, R34 |
| Biên | Phân trang 50 dòng: 118 dòng thành 50, 50, 18; trang 0 và trang 4; đúng 50 và 51 dòng khớp | 5/5 | E01, E02, E03 |
| Biên | Số dòng chưa có tài khoản Finny: 28, 27, 1, 0 | 4/4 | H01, H06, E19, E44 |
| Bảng quyết định | Màn hình sau khi lưu (issue #67): lọc Tất cả; lọc Đã sửa; lọc Chưa có tài khoản Finny với dòng liền dưới, chỉ còn dòng liền trên, hết dòng; còn khớp từ khóa; hết khớp từ khóa; dòng vừa đổi sang trang khác; dòng liền dưới nằm ở trang sau; trang cuối vừa hết dòng | 10/10 cột | H06, E15, E14, E43, E44, E16, E17, E18, E45, E46 |
| Bảng quyết định | Vế gợi ý của câu 3a: có tài khoản con dùng được; không có | 2/2 cột | R04, R06 |
| Bảng quyết định | Thứ tự kiểm khi Lưu: quyền, ô trống, tài khoản, dòng tra đã bị đổi; hai lỗi cùng lúc | 5/5 | R16, R01, R04, R13, R12 |
| Bảng quyết định | Dòng tra bị đổi sau lúc đọc: bởi người khác; bởi chính mình ở thẻ khác; bởi người lưu từ FIN-13 | 3/3 cột | R13, R14, R15 |
| Trạng thái × thao tác | Dòng tra: Chưa có tài khoản, Nạp sẵn có tài khoản, Đã sửa × Sửa ở màn hình, Lưu từ FIN-13 | 6/6 chuyển, 6/6 ô cấm | H06, H08, H09, H18, E36, H19; R01, R02, R29, R30, R31, R32 |
| Mốc thời gian | Thời điểm sửa và ngày giờ xuất theo giờ Việt Nam khi giờ UTC còn ở ngày hôm trước | 1/1 | E22 |
| Đồng thời | Hai người sửa một dòng; một người gửi hai lệnh; sửa dòng tra sang tài khoản đang bị xóa; FIN-13 lưu cùng lúc màn hình lưu | 4/4 | E23, E24, E25, E26 |
| Phụ thuộc bên ngoài | Lập tệp Excel ở trình duyệt lỗi; mất kết nối lúc tải danh sách; mất kết nối lúc lưu | 3/3 | R26, R49, R50 |
| Danh sách | Thứ tự mặc định; sắp theo cột; lọc ba giá trị; lọc không ra dòng; từ khóa cùng bộ lọc; một dòng khớp; trang cuối cộng 1 | 7/7 | H01, E04, H05, H11, R28, E06, H03, E02 |
| Phạm vi dữ liệu | Bảng dùng chung cả nhóm: xem ở HL và ở MDR; sửa ở MDR thì HL thấy | 2/2 | H02, E12 |
| Phân quyền | Chỉ Xem; Xem + Sửa; Xem + Xuất dữ liệu; không có Xem; Quản trị viên; có Sửa ở pháp nhân khác; Tạo FIN-13 không Sửa FIN-02 (route và service); pháp nhân ngừng hoạt động (xem và ghi); pháp nhân gửi kèm khác pháp nhân của phiên; chưa đăng nhập; xuất khi không có quyền | 12/12 cột | E07, E08, H12, R19, R20, E09, R18, R17, H18, E10, R21, R22, R23, R24 |
| Bảng quyết định | Nạp sẵn theo QT-30 c: trùng số hiệu; chỉ một tài khoản ứng; nhiều tài khoản ứng; không có tài khoản ứng; tài khoản không ứng (2295); 4111; đích đang Khóa ghi sổ; trùng số hiệu nhưng là MISA cũ 6422 (issue #66); SQL sinh từ tệp trùng migration đã lưu | 9/9 | H14, E33, H15 |
| Phân vùng | Nạp sẵn nối theo số hiệu, tên tài khoản Finny lấy từ hệ thống tài khoản | 1/1 | E31 |
| Ngoài phạm vi | Nạp sẵn lên database đang dùng: tài khoản đích đã bị xóa, Ngừng dùng, có tài khoản con; mã đã có sẵn; chạy lại (E27 đến E30, E32, BYPASS) | — | User chốt 23/12/2026: không cần luật phòng hờ khi nạp sẵn |
| Bảng quyết định | Service tra: mã ngoài 118; dòng chưa có tài khoản; dùng được; Ngừng dùng; Khóa ghi sổ; có tài khoản con dùng chung; có tài khoản con riêng ở pháp nhân đang nhập; có tài khoản con riêng ở pháp nhân khác; 4111; hai lý do cùng lúc; nhiều mã một lượt | 11/11 cột | R36, R37, H17, R38, R39, R40, E34, E35, R41, E38 |
| Bảng quyết định | Service lưu: lưu được; ghi đè; tài khoản riêng; mã ngoài 118; Ngừng dùng; Khóa ghi sổ; không chi tiết nhất tại pháp nhân đang nhập; không tồn tại hoặc riêng của pháp nhân khác; tài khoản riêng cùng mã ngoài 118; có tài khoản con riêng ở pháp nhân khác; giao dịch của bên gọi lỗi | 11/11 cột | H18, H19, R42, R43, R44, R45, R46, R47, R48, E37, E39 |
| Bảng quyết định | UC 4.2 với tài khoản ở dòng tra: ngừng dùng; xóa khi đang ở dòng tra; xóa sau khi dòng tra đổi sang tài khoản khác | 3/3 cột | H16, R35, E40 |
| Biên | Xuất Excel: mọi trang của bộ lọc; theo từ khóa và bộ lọc; bộ lọc rỗng; lập tệp lỗi; ô chữ bắt đầu bằng = | 5/5 | H12, H13, R25, R26, E41 |
| Giao diện | Trang so với Figma 750:24989 và 753:29713; hộp Sửa so với 753:29991, 753:30282 (chữ theo issue #68); hộp Ở lại, Vẫn rời đi; dòng có tài khoản đã Ngừng dùng | 6/6 | H21, H22, H20, E20, E21, E42 |
| Nhánh của biểu đồ | Biểu đồ 26: không có dòng khớp, có dòng khớp; 3c, 3b, 3a, đã bị đổi, hợp lệ; gọi thẳng việc bị cấm; xuất rỗng, lỗi, xong; tra được, không tra được; lưu: tài khoản riêng, ngoài 118, lưu được; sau khi lưu: đang lọc Chưa có tài khoản Finny, đang lọc Tất cả hoặc Đã sửa | 18/18 nhánh | R27, H03, R16, R01, R04, R13, H06, R29, R25, R26, H12, H17, R37, R42, R43, H18, E14, E15 |
| Ngoài phạm vi | Màn hình kiểm của FIN-13 4.17: ô Lưu vào bảng tra, câu 2e, 2s trên giao diện, điền sẵn ở lần nhập sau, chuẩn hóa mã đọc từ tệp (kiểm thêm 4 đến 8, 13, 15 phần màn hình) | — | UC 4.17 chưa có trên develop; chỉ kiểm phần service |
| Ngoài phạm vi | Kiểm thêm 14: xuất Sổ Nhật ký chung sang MISA giữ số hiệu, không dùng bảng tra | — | Code của FIN-13, user chốt không sửa ở story này |
| Ngoài phạm vi | Báo cáo ngoại lệ không có dòng sửa bảng tra (QT-30 e, kiểm thêm 3, 8) | — | Báo cáo của FIN-21 chưa có; chỉ kiểm người sửa, thời điểm sửa và nhật ký |
| Ngoài phạm vi | Bảng tra không có dòng nào; MSG-CHUNG-10 (bản ghi bị xóa) | — | Bảng luôn nạp sẵn 118 dòng và không có chức năng xóa dòng (QT-27 b) |
| Ngoài phạm vi | Bố trí tablet, điện thoại | — | Theo `out_of_scope` của story |
| Câu hỏi mở | không có | — | Issue #64 đến #68 BA đã trả lời 23/12/2026; case đã theo câu trả lời: #64 ở E11, E12, E37, R10; #65 ở R04, R06, R08; #66 ở H14; #67 ở E14, E17, E43 đến E46; #68 ở H01, H21, H22, E19, R13, R14 |
| Rà soát 28/12/2026 | Dữ liệu cũ sau thao tác: tên tài khoản ở bảng tra sau khi đổi tên; dòng vừa lưu giữ được chọn | 2/2 | H23, E47 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính, bước 1, 2.3 dòng 16, issue #68 | Kế toán trưởng ở HL bấm Danh mục, bấm mục Bảng tra tài khoản MISA cũ | Mục nằm trong nhóm Tài khoản; trang hiện dòng đếm "28 dòng chưa có tài khoản Finny", sáu cột của Bảng 4.6, 50 dòng trên tổng 118; 28 dòng có nhãn Chưa có tài khoản Finny ở trên cùng theo mã tăng dần, các dòng sau theo mã tăng dần; cột người sửa, thời điểm sửa trống ở mọi dòng | PASS | artifacts/H01-buoc-1-danh-sach-vua-nap-san.png |
| H02 | QT-30 h, QT-01 a | Đổi pháp nhân đang làm việc sang MDR, mở lại trang | Cùng 118 dòng, cùng tài khoản Finny từng dòng, cùng số đếm 28 | PASS | artifacts/H02-buoc-1-xem-o-mindra.png |
| H03 | Bước 2 | Gõ "bao hiem that" ở ô tìm | Chỉ còn dòng 3385 (khớp tên tài khoản MISA cũ và tên tài khoản Finny, không phân biệt dấu) | PASS | artifacts/H03-buoc-1-tim-khong-dau.png |
| H04 | Bước 2 | Gõ "3386" ở ô tìm | Hiện dòng 3386 (khớp mã MISA cũ) và dòng 3385 (khớp mã tài khoản Finny 3386) | PASS | artifacts/H04-buoc-1-tim-theo-ma.png |
| H05 | Bước 2 | Chọn lọc Chưa có tài khoản Finny | 28 dòng trong một trang, dòng nào cũng có nhãn; có 334, 229, 5118, 6422 | PASS | artifacts/H05-buoc-1-loc-chua-co-tai-khoan.png |
| H06 | Bước 3, 4, kiểm thêm 3 | Người có quyền Sửa, đang lọc Tất cả, bấm Sửa ở dòng 5118, chọn 5111, bấm Lưu | Hộp đóng; góc màn hình hiện "Đã đổi dòng tra tài khoản MISA cũ 5118 sang tài khoản Finny 5111"; dòng 5118 hiện 5111, tên của 5111, họ tên người sửa, thời điểm sửa dạng ngày/tháng/năm giờ:phút; dòng được chọn sẵn; dòng đếm còn 27; bộ lọc giữ Tất cả; nhật ký có dòng Sửa ghi tài khoản trước và sau | PASS | artifacts/H06-buoc-1-da-doi-5118.png |
| H07 | Bước 3, QT-30 a, QT-04, QT-07, QT-64 | Ở HL mở hộp Sửa của một dòng, mở ô thả xuống | Có 1121, 5111, 4111; không có 112 (cấp trên), 64171 (riêng), 1361 (Khóa ghi sổ), tài khoản Ngừng dùng | PASS | artifacts/H07-buoc-1-danh-sach-chon.png |
| H08 | Bước 4 | Sửa dòng 3385 (nạp sẵn 3386) sang 3388 | Lưu được; câu báo nêu 3385 và 3388; dòng có người sửa, thời điểm sửa | PASS | artifacts/H08-buoc-1-3385-sang-3388.png |
| H09 | QT-30 e | Người thứ hai có quyền Sửa sửa lại dòng 5118 từ 5111 sang 5113 | Lưu được; người sửa và thời điểm sửa là của lần sau cùng | PASS | artifacts/H09-buoc-1-nguoi-thu-hai-sua-lai.png |
| H10 | QT-64 | Sửa dòng 411 (đang trống) sang 4111 | Lưu được dù 4111 có tài khoản con 41111, 41112 | PASS | artifacts/H10-buoc-1-411-sang-4111.png |
| H11 | Bước 2 | Sau H06, chọn lọc Đã sửa | Chỉ hiện các dòng đã có người sửa, có dòng 5118; không có dòng nạp sẵn chưa ai sửa | PASS | artifacts/H11-buoc-1-loc-da-sua.png |
| H12 | Bước 5, Bảng 3.2 dòng 2 | Người có Xem + Xuất dữ liệu, lọc Tất cả, đang ở trang 2, bấm Xuất ra Excel | Tải tệp có đủ 118 dòng của cả ba trang, sáu cột; đầu tệp ghi pháp nhân, ngày giờ xuất, người xuất; hiện "Đã xuất 118 dòng tra ra Excel"; nhật ký có dòng Xuất ghi điều kiện lọc và số dòng 118 | PASS | artifacts/H12-buoc-1-da-xuat-118-dong.png |
| H13 | Bước 5 | Lọc Chưa có tài khoản Finny, gõ "33", bấm Xuất ra Excel | Tệp chỉ gồm các dòng đang hiện; câu báo nêu đúng số dòng đó; dòng trống ghi "Chưa có tài khoản Finny" ở cột tài khoản Finny | PASS | artifacts/H13-buoc-1-xuat-theo-bo-loc.png |
| H14 | QT-27 a, b, QT-30 b, c, d, kiểm thêm 1, 2, 16, issue #66 | e2e: database có 195 tài khoản nạp sẵn, chạy SQL của migration nạp bảng tra | 118 dòng, mã và tên đúng `nap-san-tai-khoan-misa.csv`; 90 dòng có tài khoản Finny, 28 trống; 3385 ra 3386, 1122 ra 1122, 4111 ra 4111, 13881 ra 113, 154 ra 154; 6422 trống dù có tài khoản Finny 6422; 334, 229, 5118, 511, 6421, 821 trống; người sửa và thời điểm sửa trống ở mọi dòng | PASS | |
| H15 | QT-30 b | Test tự động: chạy bộ sinh trên hai tệp trong `prisma/seed-data` | SQL sinh ra trùng từng chữ với `migration.sql` đã lưu; tệp tài khoản 17 cột vẫn sinh đúng migration tài khoản `20261217090000` | PASS | |
| H16 | QT-30 f, QT-02, kiểm thêm 13 | Sau H06, người có quyền Xóa ngừng dùng tài khoản 5111 (số dư 0) | Ngừng dùng được; bảng tra vẫn hiện dòng 5118 với 5111 | PASS | artifacts/H16-buoc-1-dong-tra-van-giu-5111.png |
| H17 | Tra, QT-30 f, kiểm thêm 4 | e2e: sau khi dòng 5118 có 5111, gọi service tra mã 5118 tại HL | Trả tài khoản 5111 kèm id và tên | PASS | |
| H18 | Lưu, QT-30 g, QT-63 a, kiểm thêm 5, 8 | e2e: người có Tạo ở FIN-13, không có Sửa ở FIN-02, gọi service lưu 334 với 3341 tại HL | Lưu được; dòng 334 là 3341, người sửa là người lưu, có thời điểm lưu; nhật ký có dòng Sửa; danh sách của bảng tra trả dòng 334 với người lưu và khớp lọc Đã sửa; service tra 334 sau đó trả 3341 | PASS | |
| H19 | QT-30 g, kiểm thêm 6 | e2e: sau H18, người khác gọi service lưu 334 với 3348 | Dòng 334 là 3348; người sửa và thời điểm sửa là của lần lưu sau | PASS | |
| H20 | QT-93 i | Mở hộp Sửa, chưa chọn gì, bấm Hủy; mở lại, bấm Esc | Hộp đóng ngay cả hai lần, không hỏi; dòng tra không đổi | PASS | artifacts/H20-buoc-2-dong-ngay-khong-hoi.png |
| H21 | Figma 750:24989, 753:29713, issue #68 | Mở trang bảng tra ở màn hình 1440 | Đường dẫn Danh mục › Bảng tra tài khoản MISA cũ; dòng đếm nằm trong khung màu cảnh báo trên bảng; ô tìm ghi "Tìm theo mã hoặc tên tài khoản", ô lọc "Hiện: Tất cả" bên trái, Xuất ra Excel bên phải; Sửa là chữ liên kết ở cuối dòng; nhãn Chưa có tài khoản Finny màu cảnh báo | PASS | artifacts/H21-buoc-1-bo-cuc-trang-1440.png |
| H22 | Figma 753:29991, issue #68 | Bấm Sửa ở dòng 5118 | Hộp rộng 680px, tiêu đề "Sửa dòng tra tài khoản MISA cũ 5118"; một ô Tài khoản Finny có dấu bắt buộc, dòng chú "Chỉ liệt kê tài khoản dùng chung chi tiết nhất đang dùng"; nút Hủy, Lưu | PASS | artifacts/H22-buoc-1-hop-sua.png |
| H23 | FIN-01 mục 6 dòng 19 a (T14 ý 1) (sửa lỗi rà soát 28/12/2026) | ĐK: tài khoản dùng chung 64271 có trong bảng tra MISA cũ (cột Tài khoản Finny). KTT. Bước: 1. Mở Bảng tra tài khoản MISA cũ, tìm dòng có 64271: thấy tên cũ. 2. Trong 60 giây, mở Hệ thống tài khoản, Sửa 64271, đổi tên, Lưu. 3. Mở lại Bảng tra tài khoản MISA cũ. Cách kiểm: Trình duyệt + Test (`pages/refresh-after-write.test.tsx`) | Bước 3: dòng đó hiện tên mới của 64271 | PASS | artifacts/H23-buoc-3.png, artifacts/truoc-H23.png |
| H24 | Bước 3; Ô chọn luôn có chữ (yêu cầu người dùng 29/12/2026) | Bấm Sửa ở một dòng chưa có tài khoản Finny, mở danh sách. Cách kiểm: Trình duyệt + Test (`misa-accounts-page.test.tsx`) | Ô chưa chọn hiện chữ gợi ý "Chọn tài khoản Finny" | PASS | artifacts/H24-buoc-1-sua-dong-tra-chua-chon.png, artifacts/H24-buoc-2-mo-danh-sach-tai-khoan.png |
| E01 | 2.3 dòng 7 | Lọc Tất cả, bấm sang trang 2 rồi trang 3 | Trang 2 có 50 dòng, trang 3 có 18 dòng và là trang cuối | PASS | artifacts/E01-buoc-2-trang-3-co-18-dong.png |
| E02 | 2.3 dòng 7 | Sửa địa chỉ trang thành trang 4, rồi trang 0 | Màn hình về trang cuối, rồi về trang 1; không lỗi | PASS | artifacts/E02-buoc-1-trang-4-ve-trang-cuoi.png |
| E03 | 2.3 dòng 7 | Test tự động: danh sách khớp đúng 50 dòng, rồi 51 dòng | 50 dòng nằm trong một trang; 51 dòng thành hai trang, trang 2 có 1 dòng | PASS | |
| E04 | 2.3 dòng 7 | Bấm tiêu đề cột Tài khoản Finny, bấm lần nữa | Lần đầu sắp tăng dần theo cột, lần hai giảm dần; về trang 1 | PASS | artifacts/E04-buoc-1-sap-tang-dan.png, artifacts/E04-buoc-2-sap-giam-dan.png |
| E05 | Bước 2 | Gõ "  BẢO hiểm THẤT " | Kết quả như H03 | PASS | artifacts/E05-buoc-1-hoa-thuong-khoang-trang.png |
| E06 | Bước 2 | Lọc Chưa có tài khoản Finny, gõ "334" | Chỉ còn dòng 334 | PASS | artifacts/E06-buoc-1-loc-va-tim.png |
| E07 | 3c, kiểm thêm 9 | Người chỉ có Xem mở trang | Thấy đủ 118 dòng và dòng đếm; không có chữ Sửa ở dòng nào, không có nút Xuất ra Excel | PASS | artifacts/E07-buoc-1-chi-co-quyen-xem.png |
| E08 | QT-63 a, e | Người có Xem + Sửa, không có Xuất dữ liệu, mở trang | Có Sửa ở mỗi dòng, không có nút Xuất ra Excel | PASS | artifacts/E08-buoc-1-xem-va-sua-khong-xuat.png |
| E09 | QT-63 f | Người có Sửa ở HL, chỉ Xem ở MDR, đang làm việc ở MDR | Không có Sửa ở dòng nào | PASS | artifacts/E09-buoc-1-chi-xem-o-mindra.png |
| E10 | FIN-01 QT-16.2 | Pháp nhân đang làm việc đang ngừng hoạt động, Kế toán trưởng mở trang | Xem được 118 dòng; không có Sửa, không có nút Xuất ra Excel | PASS | artifacts/E10-buoc-1-phap-nhan-ngung-hoat-dong.png |
| E11 | Issue #64, QT-07 b | Mở ô thả xuống của hộp Sửa ở HL (có 64171 dưới 6417), rồi ở MDR | Ở HL không có 6417; ở MDR có 6417 | PASS | artifacts/E11-buoc-1-hoan-long-khong-co-6417.png, artifacts/E11-buoc-2-mindra-co-6417.png |
| E12 | Issue #64, QT-30 h | Ở MDR sửa dòng 6421 sang 6417 | Lưu được; ở HL bảng tra hiện dòng 6421 với 6417 | PASS | artifacts/E12-buoc-1-luu-o-mindra.png, artifacts/E12-buoc-2-hoan-long-thay-6417.png |
| E13 | Bước 4 | Bấm Sửa ở dòng 1122 (nạp sẵn 1122), không đổi lựa chọn, bấm Lưu | Lưu như một lần sửa: dòng có người sửa, thời điểm sửa và khớp lọc Đã sửa; dòng đếm không đổi | PASS | artifacts/E13-buoc-1-luu-khong-doi.png |
| E14 | Bước 4, issue #67 | Đang lọc Chưa có tài khoản Finny, sửa dòng 229 sang 2291 | Giữ lọc Chưa có tài khoản Finny; câu báo đã đổi vẫn hiện; dòng 229 rời danh sách; dòng liền dưới 241 được chọn sẵn; dòng đếm giảm 1 | PASS | artifacts/E14-buoc-1-chon-san-dong-241.png |
| E15 | QT-93 a | Đang lọc Đã sửa, sửa lại một dòng | Giữ lọc Đã sửa; dòng được chọn sẵn | PASS | artifacts/E15-buoc-1-giu-loc-da-sua.png |
| E16 | QT-93 a | Đang tìm "5118", sửa dòng 5118 | Giữ từ khóa; dòng 5118 còn hiện và được chọn sẵn | PASS | artifacts/E16-buoc-1-giu-tu-khoa.png |
| E17 | Bước 4, issue #67 | Lọc Tất cả, đang tìm "3386" (hiện dòng 3385 và 3386), sửa dòng 3385 từ 3386 sang 3388 | Giữ từ khóa; câu báo vẫn hiện; dòng 3385 không còn khớp nên rời danh sách; dòng liền dưới 3386 được chọn sẵn | PASS | artifacts/E17-buoc-1-het-khop-tu-khoa.png |
| E18 | QT-93 a | Lọc Tất cả, trang 1, sửa dòng 821 (đang trống) sang 82111 | Dòng rời nhóm trên cùng, về chỗ theo mã; màn hình mở trang chứa dòng 821 và chọn sẵn dòng đó | PASS | artifacts/E18-buoc-1-mo-trang-chua-dong-821.png |
| E19 | Bước 1, issue #68 | Test tự động: còn 2 dòng trống, sửa một dòng; sửa nốt dòng cuối | Dòng đếm ghi "1 dòng chưa có tài khoản Finny"; khi không còn dòng trống thì ghi "Mọi dòng đã có tài khoản Finny" | PASS | |
| E20 | QT-93 i, MSG-CHUNG-37 | Trong hộp Sửa đã chọn 5111, bấm Hủy, bấm Ở lại | Hiện "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?"; sau Ở lại hộp Sửa còn nguyên lựa chọn 5111 | PASS | artifacts/E20-buoc-1-hoi-roi-di.png, artifacts/E20-buoc-2-o-lai-con-lua-chon.png |
| E21 | QT-93 i | Trong hộp Sửa đã chọn 5111, bấm Esc, bấm Vẫn rời đi | Hộp đóng; dòng tra không đổi, không có câu báo đã đổi | PASS | artifacts/E21-buoc-1-van-roi-di.png |
| E22 | 2.3 dòng 1 | Test tự động: lưu lúc 23:30 UTC ngày 31/12/2026, rồi xuất | Cột thời điểm sửa hiện 01/01/2027 06:30; ngày giờ xuất ở đầu tệp cũng theo giờ Việt Nam | PASS | |
| E23 | 2.3 dòng 6 | e2e: hai người có quyền Sửa cùng đọc dòng 5118 rồi gửi hai lệnh sửa cùng lúc, mỗi người một tài khoản | Đúng một lệnh được lưu; lệnh kia bị từ chối, nêu người vừa đổi; dòng giữ tài khoản của người được lưu; nhật ký có đúng một dòng Sửa | PASS | |
| E24 | 2.3 dòng 6, QT-93 e | e2e: một người gửi hai lệnh sửa giống nhau cùng lúc cho dòng 5118 | Một lệnh được lưu, lệnh kia bị từ chối bằng câu của chính người đó; dòng chỉ ghi một lần, nhật ký có một dòng Sửa | PASS | |
| E25 | 3a, UC 4.2 3a | e2e: sửa dòng tra sang tài khoản X cùng lúc người khác xóa X | Không lệnh nào trả lỗi hệ thống. Hoặc X bị giữ lại với câu không xóa được và dòng tra là X; hoặc X đã xóa và lệnh sửa bị từ chối câu 3a, dòng tra giữ nguyên | PASS | |
| E26 | QT-30 g, 2.3 dòng 6 | e2e: service lưu của FIN-13 ghi dòng 334 cùng lúc người có quyền Sửa lưu dòng 334 đã đọc trước đó | Dòng 334 giữ tài khoản và người sửa của cùng một lần ghi; lệnh ở màn hình đến sau thì bị từ chối, nêu người lưu từ FIN-13 | PASS | |
| E27 | QT-27 a | e2e: sửa 5118 sang 5111 và 3385 sang 3388, rồi chạy lại SQL nạp bảng tra | Vẫn 118 dòng; 5118 giữ 5111, 3385 giữ 3388, người sửa và thời điểm sửa giữ nguyên | BYPASS | |
| E28 | QT-30 a, d | e2e: xóa tài khoản 3386 khỏi hệ thống tài khoản rồi mới chạy SQL nạp bảng tra | Migration chạy xong; dòng 3385 nạp trống; các dòng khác nạp như thường | BYPASS | |
| E29 | QT-30 a | e2e: ngừng dùng tài khoản 1122 rồi mới chạy SQL nạp bảng tra | Dòng 1122 nạp trống | BYPASS | |
| E30 | QT-30 a, QT-64 | e2e: mở tài khoản con dùng chung dưới 5111 rồi mới chạy SQL nạp bảng tra | Dòng 5111 nạp trống; dòng 4111 vẫn nạp 4111 dù 4111 có tài khoản con | BYPASS | |
| E31 | Bảng 4.6 dòng 4 | e2e: đổi tên tài khoản 3386 rồi mới chạy SQL nạp bảng tra | Dòng 3385 nạp 3386 và danh sách trả tên mới của 3386 | PASS | |
| E32 | QT-27 a | e2e: bảng đã có sẵn một dòng mã 1111 với tên khác, rồi chạy SQL nạp bảng tra | Vẫn một dòng 1111, tên theo tệp nạp sẵn, tài khoản Finny 1111; tổng 118 dòng | BYPASS | |
| E33 | QT-30 c, f, issue #66 | e2e: bảng vừa nạp, gọi service tra mã 1361 tại HL | Dòng 1361 nạp sẵn 1361 (thuộc 90 dòng); service trả lý do tài khoản đang Khóa ghi sổ | PASS | |
| E34 | Tra, QT-07 b | e2e: MDR có tài khoản con riêng dưới 6417, dòng 6421 đang là 6417; tra 6421 tại HL, rồi tại MDR | Tại HL trả 6417; tại MDR trả lý do không còn là tài khoản chi tiết nhất | PASS | |
| E35 | Tra, QT-64 | e2e: tra mã 4111 tại HL | Trả tài khoản 4111 | PASS | |
| E36 | Lưu, kiểm thêm 13 | e2e: dòng 5111 nạp sẵn 5111 chưa ai sửa, 5111 đã Ngừng dùng; gọi service lưu 5111 với 5113 | Lưu được; dòng 5111 là 5113, có người lưu và thời điểm lưu | PASS | |
| E37 | Lưu, issue #64 | e2e: MDR có tài khoản con riêng dưới 6417; gọi service lưu 6421 với 6417 tại HL | Lưu được | PASS | |
| E38 | Tra | e2e: tra một lượt ba mã 5118, 334, 9999, trong đó 334 lặp hai lần | Mỗi mã một kết quả đúng với dòng của nó; mã lặp không làm sai kết quả | PASS | |
| E39 | Lưu, 2.3 dòng 10 | e2e: gọi service lưu 334 với 3341 trong một giao dịch, rồi cho giao dịch đó lỗi | Dòng 334 không đổi; nhật ký không có dòng Sửa | PASS | |
| E40 | UC 4.2 bước 3, QT-02 a | e2e: dòng 5118 đổi từ tài khoản X (không dùng ở đâu khác) sang 5113, rồi xóa X | Xóa được X | PASS | |
| E41 | QT-89 p | Đổi tên một tài khoản dùng chung đang ở dòng tra thành "=SUM(A1)", xuất ra Excel | Ô tên tài khoản Finny của dòng đó có dấu nháy đơn ở đầu, Excel không tính thành công thức | PASS | artifacts/E41-buoc-1-xuat-ten-bat-dau-bang.png |
| E42 | Bước 3, QT-02 b | Sau H16, bấm Sửa ở dòng 5118 (5111 đã Ngừng dùng) | Ô hiện 5111 đang lưu của dòng; danh sách chọn không có 5111; chọn 5113 rồi Lưu thì lưu được | PASS | artifacts/E42-buoc-1-o-hien-tai-khoan-da-ngung.png, artifacts/E42-buoc-2-doi-sang-5113.png |
| E43 | Bước 4, issue #67 | Đang lọc Chưa có tài khoản Finny, sửa dòng cuối danh sách 821 sang 82111 | Giữ bộ lọc; dòng 821 rời danh sách; không còn dòng liền dưới nên dòng liền trên 6422 được chọn sẵn | PASS | artifacts/E43-buoc-1-chon-dong-lien-tren.png |
| E44 | Bước 4, issue #67, #68 | Test tự động: đang lọc Chưa có tài khoản Finny, bảng chỉ còn một dòng trống, sửa dòng đó | Giữ bộ lọc; danh sách trống, hiện câu trạng thái trống của bước 2, không chọn dòng nào; câu báo đã đổi vẫn hiện; dòng đếm ghi "Mọi dòng đã có tài khoản Finny" | PASS | |
| E45 | Bước 4, issue #67, 2.3 dòng 7 | Test tự động: danh sách đang lọc có 60 dòng, sửa dòng thứ 50 (cuối trang 1) làm dòng đó rời danh sách | Dòng liền dưới, trước đó là dòng đầu trang 2, lên cuối trang 1 và được chọn sẵn; màn hình ở trang 1 | PASS | |
| E46 | Bước 4, issue #67, 2.3 dòng 7 | Test tự động: danh sách đang lọc có 51 dòng, đang ở trang 2, sửa dòng duy nhất của trang đó làm dòng rời danh sách | Màn hình về trang 1, dòng liền trên (dòng thứ 50) được chọn sẵn; không còn trang 2 | PASS | |
| E47 | QT-93 a (sửa lỗi rà soát 28/12/2026) | ĐK: ở Bảng tra tài khoản MISA cũ. Bước: sửa Tài khoản Finny của một dòng, Lưu. Cách kiểm: Test (`pages/misa-accounts-page.test.tsx`) | Dòng vừa lưu hiện giá trị mới ngay, được chọn, như hiện nay | PASS |  |
| R01 | 3b | Bấm Sửa ở dòng 5118 đang trống, không chọn gì, bấm Lưu | Không lưu; ô viền đỏ, dưới ô hiện câu 3b nêu 5118; hộp còn mở | PASS | artifacts/R01-buoc-1-chua-chon-tai-khoan.png |
| R02 | 3b, kiểm thêm 11 | Bấm Sửa ở dòng 5118 đang có 5111, xóa trống ô, bấm Lưu | Không lưu; câu 3b; dòng giữ 5111, người sửa cũ | PASS | artifacts/R02-buoc-1-xoa-trong-o.png |
| R03 | 3b | Gửi thẳng lệnh sửa dòng 5118 không có tài khoản Finny | Bị từ chối (400), lỗi gắn vào ô tài khoản Finny; dòng không đổi | PASS | |
| R04 | 3a, kiểm thêm 10, issue #65 | Gửi thẳng lệnh sửa dòng 1122 sang 112 | Bị từ chối; câu 3a nêu 112 và gợi ý "như 1121"; dòng 1122 giữ nguyên | PASS | |
| R05 | 3a | Mở hộp Sửa, chọn một tài khoản; người khác xóa tài khoản đó; bấm Lưu | Không lưu; câu 3a nêu số hiệu vừa chọn, không có vế gợi ý; dòng giữ nguyên | PASS | artifacts/R05-buoc-1-tai-khoan-vua-bi-xoa.png |
| R06 | 3a, issue #65 | Gửi thẳng lệnh sửa sang một tài khoản đã Ngừng dùng, không có tài khoản con | Bị từ chối; câu 3a không có vế ", như …" | PASS | |
| R07 | 3a | Gửi thẳng lệnh sửa sang 1361 (Khóa ghi sổ) | Bị từ chối câu 3a; dòng giữ nguyên | PASS | |
| R08 | 3a, QT-04, issue #65 | Ở HL gửi thẳng lệnh sửa sang 64171 (riêng của HL) | Bị từ chối; câu 3a nêu 64171, không có vế gợi ý; dòng giữ nguyên | PASS | |
| R09 | 3a, QT-04 | Ở HL gửi thẳng lệnh sửa sang tài khoản riêng của MDR | Bị từ chối câu 3a; câu trả về không nêu số hiệu hay tên tài khoản của MDR; dòng giữ nguyên | PASS | |
| R10 | 3a, issue #64 | Ở HL gửi thẳng lệnh sửa sang 6417 (HL có 64171 dưới 6417) | Bị từ chối câu 3a, không có vế gợi ý vì dưới 6417 không có tài khoản dùng chung nào | PASS | |
| R11 | 3a | Mở hộp Sửa, chọn 5113; người khác ngừng dùng 5113; bấm Lưu | Không lưu; câu 3a nêu 5113 hiện dưới ô, hộp còn mở; dòng giữ nguyên | PASS | artifacts/R11-buoc-1-tai-khoan-vua-ngung-dung.png |
| R12 | Biểu đồ 26, thứ tự kiểm | Dòng 5118 đã bị người khác đổi sau lúc đọc; gửi lệnh sửa sang 112 kèm mốc cũ | Bị từ chối bằng câu 3a (tài khoản được kiểm trước) | PASS | |
| R13 | 2.3 dòng 6, MSG-CHUNG-02, issue #68 | A mở hộp Sửa dòng 5118; B lưu 5118 sang 5111; A chọn 5113, bấm Lưu | Không lưu; hiện "Dòng tra tài khoản MISA cũ 5118 đã được {họ tên B}, {vai trò}, đổi lúc …. Hãy tải lại trang để xem bản mới nhất"; dòng giữ 5111 của B | PASS | artifacts/R13-buoc-1-nguoi-khac-vua-doi.png |
| R14 | 2.3 dòng 6, MSG-CHUNG-03 | Một người mở hộp Sửa dòng 5118 ở hai thẻ, lưu ở thẻ 1 rồi bấm Lưu ở thẻ 2 | Thẻ 2 không lưu; hiện câu "Bạn vừa đổi dòng tra tài khoản MISA cũ 5118 ở thẻ trình duyệt khác lúc …" | PASS | artifacts/R14-buoc-1-vua-doi-o-the-khac.png |
| R15 | 2.3 dòng 6, QT-30 g | e2e: A đọc dòng 334; service của FIN-13 lưu 334 với 3341 bởi C; A gửi lệnh sửa 334 | Bị từ chối, nêu C là người vừa đổi; dòng giữ 3341 | PASS | |
| R16 | 3c, 2.3 dòng 14 | Người chỉ có Xem gửi thẳng lệnh sửa dòng 5118 | Bị từ chối (403), câu không có quyền; dòng không đổi; nhật ký có dòng Bị từ chối | PASS | |
| R17 | QT-63 a | Người có Tạo ở FIN-13, không có Sửa ở FIN-02, gửi thẳng lệnh sửa của màn bảng tra | Bị từ chối (403); dòng không đổi | PASS | |
| R18 | QT-63 f | Người có Sửa ở HL, chỉ Xem ở MDR, đang làm việc ở MDR, gửi thẳng lệnh sửa | Bị từ chối (403); dòng không đổi | PASS | |
| R19 | 2.3 dòng 16, UC 4.1 4b | Người không có Xem ở FIN-02 mở Danh mục, rồi mở thẳng địa chỉ trang bảng tra | Trang Danh mục không có mục này; mở thẳng thì hiện màn không có quyền, lệnh đọc danh sách bị từ chối (403). Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R19-buoc-1-danh-muc-khong-co-muc.png, artifacts/R19-buoc-2-khong-co-quyen.png |
| R20 | UC 4.1 4b | Người giữ vai trò Quản trị viên gọi lệnh đọc danh sách | Bị từ chối (403) | PASS | |
| R21 | FIN-01 QT-16.2 | Pháp nhân đang làm việc ngừng hoạt động; Kế toán trưởng gửi thẳng lệnh sửa, rồi lệnh xuất | Cả hai bị từ chối bằng câu pháp nhân đang ngừng hoạt động; dòng không đổi, không có dòng nhật ký Xuất | PASS | |
| R22 | 2.3 dòng 9 | Gửi lệnh sửa kèm pháp nhân khác pháp nhân đang làm việc của phiên | Bị từ chối (409), câu đã chuyển sang pháp nhân khác; dòng không đổi | PASS | |
| R23 | FIN-01 | Gọi lệnh đọc danh sách khi chưa đăng nhập | Bị từ chối (401) | PASS | |
| R24 | QT-63 e, 2.3 dòng 14 | Người có Xem + Sửa, không có Xuất dữ liệu, gửi thẳng hai lệnh của việc xuất | Cả hai bị từ chối (403); nhật ký không có dòng Xuất | PASS | |
| R25 | Xuất, kiểm thêm 12 | Bảng vừa nạp, lọc Đã sửa, bấm Xuất ra Excel | Không tạo tệp; hiện "Không có dòng tra nào để xuất. Hãy đổi bộ lọc"; nhật ký không có dòng Xuất | PASS | artifacts/R25-buoc-1-khong-co-dong-de-xuat.png |
| R26 | Xuất, UC 4.1 6b | Lập tệp ở trình duyệt bị lỗi giữa chừng (giả lập) | Không tải tệp; hiện "Xuất tệp không thành công. Hãy thử lại"; nhật ký không có dòng Xuất | PASS | artifacts/R26-buoc-1-lap-tep-loi.png |
| R27 | Bước 2, QT-93 j | Gõ "zzz" ở ô tìm | Bảng trống, hiện "Không tìm thấy tài khoản phù hợp. Hãy đổi từ khóa hoặc bộ lọc"; dòng đếm vẫn 28 | PASS | artifacts/R27-buoc-1-khong-tim-thay.png |
| R28 | Bước 2 | Bảng vừa nạp, chọn lọc Đã sửa; bỏ lọc, gõ "%_" | Cả hai lần hiện câu trạng thái trống như R27, không lỗi | PASS | artifacts/R28-buoc-2-tim-ky-tu-dac-biet.png |
| R29 | QT-27 b, QT-93 h, kiểm thêm 17 | Kế toán trưởng gửi thẳng lệnh thêm một tài khoản MISA cũ | Bị từ chối, câu "Mục này đã bị khóa hoặc nạp sẵn nên không đổi được. Hãy giữ nguyên"; vẫn 118 dòng | PASS | |
| R30 | QT-27 b, QT-93 h | Kế toán trưởng gửi thẳng lệnh sửa dòng 5118 có kèm mã mới, rồi kèm tên mới; gửi lại lệnh chỉ có mã, tên hoặc trạng thái, không kèm hai trường của màn hình | Bị từ chối bằng câu như R29; mã, tên và tài khoản Finny của dòng không đổi | PASS | |
| R31 | QT-27 b, QT-93 h | Kế toán trưởng gửi thẳng lệnh ngừng dùng tài khoản MISA cũ 5118 | Bị từ chối bằng câu như R29; dòng còn trong danh sách | PASS | |
| R32 | QT-27 b, QT-93 h | Kế toán trưởng gửi thẳng lệnh xóa tài khoản MISA cũ 5118 | Bị từ chối bằng câu như R29; vẫn 118 dòng | PASS | |
| R33 | Lệnh gửi thẳng | Gửi lệnh sửa với id không phải UUID; rồi với UUID không có trong bảng | Lần đầu bị từ chối (400), lần sau không tìm thấy (404); không dòng nào đổi | PASS | |
| R34 | Lệnh gửi thẳng | Gửi lệnh sửa thiếu mốc đã đọc; mốc sai định dạng; thêm một trường lạ | Cả ba bị từ chối (400); dòng không đổi | PASS | |
| R35 | UC 4.2 3a, QT-02 a, MSG-CHUNG-55 | Người có quyền Xóa xóa tài khoản 3386 đang nằm ở dòng tra 3385 | Không xóa; hiện "Tài khoản đã được dùng nên không xóa được. Hãy ngừng dùng tài khoản này"; tài khoản và dòng tra còn nguyên | PASS | artifacts/R35-buoc-1-khong-xoa-duoc-3386.png |
| R36 | Tra, FIN-13 2e | e2e: tra mã 9999 không có trong 118 tài khoản | Không trả tài khoản; lý do mã không có trong danh mục | PASS | |
| R37 | Tra, kiểm thêm 5 | e2e: tra mã 334 (dòng nạp sẵn trống) | Không trả tài khoản; lý do dòng tra chưa có tài khoản Finny | PASS | |
| R38 | Tra, kiểm thêm 13 | e2e: dòng 5118 là 5111, 5111 đã Ngừng dùng; tra 5118 | Không trả tài khoản; lý do tài khoản đã Ngừng dùng | PASS | |
| R39 | Tra, QT-30 f | e2e: dòng 5118 là 5111, 5111 bị đánh dấu Khóa ghi sổ; tra 5118 | Không trả tài khoản; lý do Khóa ghi sổ | PASS | |
| R40 | Tra, QT-07 | e2e: dòng 5118 là 5111, mở tài khoản con dùng chung dưới 5111; tra 5118 | Không trả tài khoản; lý do không còn là tài khoản chi tiết nhất | PASS | |
| R41 | Tra, QT-30 f | e2e: tài khoản của dòng tra vừa Ngừng dùng vừa Khóa ghi sổ; tra hai lần | Mỗi lần trả đúng một lý do, hai lần cùng một lý do | PASS | |
| R42 | Lưu, 3d, FIN-13 2s, kiểm thêm 15 | e2e: gọi service lưu 6421 với 64171 (riêng của HL) tại HL | Không lưu; lý do tài khoản riêng kèm tên pháp nhân Hoàn Long; dòng 6421 không đổi; nhật ký không có dòng Sửa | PASS | |
| R43 | Lưu, QT-27, FIN-13 2e | e2e: gọi service lưu mã 9999 với 5111 | Không lưu; lý do không có dòng tra; bảng vẫn 118 dòng | PASS | |
| R44 | Lưu, FIN-13 QT-14b | e2e: gọi service lưu 334 với một tài khoản đã Ngừng dùng | Không lưu; lý do tài khoản không dùng được; dòng 334 không đổi | PASS | |
| R45 | Lưu, FIN-13 QT-14b | e2e: gọi service lưu 334 với 1361 (Khóa ghi sổ) | Không lưu; lý do tài khoản không dùng được | PASS | |
| R46 | Lưu, FIN-13 QT-14b | e2e: gọi service lưu 334 với 112 (cấp trên) | Không lưu; lý do tài khoản không dùng được | PASS | |
| R47 | Lưu | e2e: tại HL gọi service lưu 334 với id không có, rồi với tài khoản riêng của MDR | Cả hai không lưu; lý do tài khoản không dùng được; không trả tên pháp nhân MDR | PASS | |
| R48 | Lưu, sơ đồ Lưu lựa chọn | e2e: gọi service lưu mã 9999 với 64171 tại HL | Không lưu; lý do là tài khoản riêng (xét trước mã ngoài danh mục) | PASS | |
| R49 | 2.3 dòng 7, MSG-CHUNG-35 | Ngắt mạng rồi mở trang bảng tra | Hiện câu không kết nối được kèm nút Tải lại; bấm Tải lại khi có mạng thì hiện danh sách | PASS | artifacts/R49-buoc-1-mat-mang-luc-mo.png, artifacts/R49-buoc-2-tai-lai-xong.png |
| R50 | 2.3 dòng 7, MSG-CHUNG-34 | Trong hộp Sửa đã chọn 5111, ngắt mạng, bấm Lưu | Hiện câu dữ liệu chưa được lưu; hộp còn mở với lựa chọn 5111; Finny không tự gửi lại | PASS | artifacts/R50-buoc-1-mat-mang-luc-luu.png |

## Ảnh chụp

- artifacts/truoc-loi-vao-danh-muc.png: trang Lối vào Danh mục trước khi làm story.
- artifacts/man-hinh-danh-sach-toan-trang.png: màn hình mới ở trạng thái mặc định, bảng vừa nạp sẵn. Trạng thái rỗng ở ảnh R27, trạng thái lỗi ở ảnh R49.
- artifacts/vai-tro-chi-xem.png: cùng màn hình với người chỉ có quyền Xem, không có Sửa và Xuất ra Excel. Vai trò đủ quyền ở ảnh H01.
- artifacts/kich-thuoc-1280x800.png: màn hình ở cửa sổ 1280x800, không có thanh cuộn ngang.

## Ghi chú kết quả

- Biểu mẫu báo đủ lỗi 28/12/2026, không có case riêng ở đây, các dòng của màn này nằm trong test bảng: danh sách tài khoản Finny trong hộp Sửa kiểm ở US-07 H29; ô tìm dán dài ở US-06 H36; lưu muộn ở US-03 H125, US-03 E138.
- Sửa lỗi rà soát 28/12/2026 (T14; H23, E47): H23: tài khoản 1121 thay cho 64271; bản chưa sửa vẫn hiện tên cũ. Trên trình duyệt: Chromium với backend và Postgres thật, không tải lại trang giữa các bước. "Trong 60 giây": màn đích vừa được xem chưa tới 60 giây (ô chọn của bút toán: 5 phút), là điều kiện để lỗi lộ ra. Ảnh `truoc-*` là bản chưa sửa.
- Case không có ảnh chạy bằng lệnh gửi thẳng tới backend thật hoặc bằng test tự động.
- H06, E14: chạy nối tiếp trên cùng một database sau các case sửa khác, nên dòng đếm không bắt đầu từ 28; đã kiểm mỗi lần sửa làm dòng đếm giảm đúng 1.
- H21, H22: đã so với Figma 750:24989 và 753:29991. Chữ theo issue #68; không làm dòng liệt kê từng dòng trống trong khung đếm, mũi tên quay lại cạnh tiêu đề và dòng phụ của hộp Sửa.

- E27: User chốt 23/12/2026: không cần luật phòng hờ khi nạp sẵn.
- E28: User chốt 23/12/2026: không cần luật phòng hờ khi nạp sẵn.
- E29: User chốt 23/12/2026: không cần luật phòng hờ khi nạp sẵn.
- E30: User chốt 23/12/2026: không cần luật phòng hờ khi nạp sẵn.
- E32: User chốt 23/12/2026: không cần luật phòng hờ khi nạp sẵn.
