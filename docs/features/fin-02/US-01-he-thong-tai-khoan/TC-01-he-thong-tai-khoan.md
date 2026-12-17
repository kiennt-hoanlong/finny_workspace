Last run: 2026-12-17
Last synced: 2026-12-17

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, đồng thời và nạp sẵn) -->
<!-- Nguồn: docs/product/release-0/fin-02/uc-4-01-xem-va-tim-he-thong-tai-khoan.md, uc-4-02-them-sua-va-ngung-dung-tai-khoan.md, sequences.md#11, #12, #13 -->

Dữ liệu dựng sẵn: hai công ty Hoàn Long (HL) và Mindra (MD); Kế toán trưởng (KTT) ở cả hai; Kế toán (KT) ở HL; Quản lý (QL, chỉ Xem) ở HL; Tổng giám đốc (TGĐ) ở HL; Quản trị (QTV) ở cả hai. Hệ thống tài khoản đã nạp sẵn.
Case đánh dấu "chờ tệp" cần tệp tài khoản mới của BA (195 tài khoản, câu hỏi Q1 ở trang câu hỏi gửi BA); chạy khi chưa có tệp 195 tài khoản thì các case đó BYPASS.
Lần chạy 2026-12-17: cài đặt mới trên stack test (dữ liệu cài đặt mẫu), chưa có dữ liệu nạp sẵn nên cây dựng qua API: 112, 1121 (Nhạy cảm), 131, 136 (khóa ghi sổ), 138, 1388, 411, 4111, 641, 6417, 642, 6427. KT là người giữ vai trò Kế toán; "chỉ Sửa" và "chỉ Tạo" là hai người giữ vai trò Thủ quỹ và Xem báo cáo, ma trận FIN-02 chỉnh thành Xem + Sửa và Xem + Tạo; QL là Trưởng bộ phận kinh doanh; người không có quyền Xem chỉ giữ vai trò Nhân sự. E06 dùng cặp 6427 và 64271, H08 dùng 13881, E08 dùng 64174, vì các tài khoản trong case đã đổi ở case trước. Sau khi sửa lỗi, R09b, H06, H11, H12, H13 được chạy lại cùng ngày; R09b dùng 13882 (chỉ Hoàn Long có riêng) vì E03 đã thêm 13881 riêng cho Mindra. H14 đến H17 và E11 chạy sau khi có migration nạp sẵn, trên stack test dựng lại từ đầu (áp mọi migration rồi chạy cài đặt): E11 chạy lại toàn bộ SQL của migration lần hai bằng psql, vẫn 195 tài khoản, không trùng số hiệu. Sau khi đổi cách ghi nhật ký xuất (nhật ký chỉ ghi khi trình duyệt báo đã lập tệp xong), H05, E07, R13, R14 chạy lại: trên trình duyệt thật không dựng được lỗi lập tệp, nên R13 kiểm hai nửa: gọi API lấy dòng xuất không thêm dòng nhật ký nào, và test giao diện cho lập tệp lỗi thì hiện câu 6b và không gọi `/accounts/export/done`.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Nhánh biểu đồ | #11 xem và xuất: 4b, 3a, có khớp, chi tiết, 6a, 6b, xuất xong | 7/7 | R01, E04, H03, H04, E07, R13, H05 |
| Nhánh biểu đồ | #12 thêm: 4a, 4b, 4b1, 4c, 4f, 4g, hợp lệ | 7/7 (4d, 4e ngoài phạm vi) | R05–R11, H06, H07 |
| Nhánh biểu đồ | #13 sửa: 3b, 3c, hợp lệ, bật chiều theo dõi, đổi mức kiểm soát | 5/5 (3a ngoài phạm vi) | R15, R16, H08, H09, H10 |
| Nhánh biểu đồ | #13 ngừng dùng, dùng lại, xóa: 1b, được phép, 2a, được phép, xóa chưa dùng, cấp trên được hạch toán lại | 6/6 (1a, 1c ngoài phạm vi) | R17, H11, R18, H12, H13, H13 |
| Phân vùng | Số hiệu: hợp lệ, rỗng, có chữ, 21 ký tự, không bắt đầu bằng số hiệu cấp trên | 5/5 | H06, R05, R06, E01, R10 |
| Biên | Số hiệu 20 và 21 ký tự; tên 255 và 256 ký tự | 4/4 | E01, E02 |
| Bảng quyết định | Số hiệu trùng: dùng chung với dùng chung, riêng với riêng cùng công ty, riêng trùng dùng chung, dùng chung mới trùng riêng công ty khác, riêng trùng riêng công ty khác | 5/5 cột | R07, R08, R09, R09b, E03 |
| Bảng quyết định | Được hạch toán theo công ty: con dùng chung, con riêng của công ty đang xem, con riêng của công ty khác, con Ngừng dùng, 4111, không có con | 6/6 cột | H02, E05, E06 |
| Bảng quyết định | Phân quyền: không Xem, QTV, chỉ Xem, chỉ Tạo, chỉ Sửa, có Xóa, có Đổi chính sách, có Xuất dữ liệu, công ty ngừng hoạt động | 9/9 cột | R01, R02, R03, R04, H08, R14, H10, H05, R12 |
| Trạng thái × thao tác | Tài khoản Đang dùng, Ngừng dùng × thêm con, ngừng dùng, dùng lại, xóa | 5/5 chuyển hợp lệ, 3/3 ô cấm | H06, H11, H12, H13, E08; R19, R20, R21 |
| Đồng thời | Hai người thêm cùng số hiệu; thêm dùng chung trùng riêng cùng lúc thêm riêng | 2/2 | E09, E10 |
| Phụ thuộc | Lập tệp Excel lỗi; gửi thông báo kiểm soát | 2/2 | R13, H10 |
| Danh sách | Rỗng (3a), tìm có dấu, giữ cấp trên, lọc từng loại | 4/4 | E04, H03, H03, H04 |
| Nạp sẵn | Đủ tài khoản, nạp lại không trùng, mức kiểm soát nạp sẵn, nhánh 641, 642, nhánh 511, 521 | 5/5 | H14, E11, H15, H16, H17 |
| Ngoài phạm vi | 4d, 1a, 3a xóa vì đã có bút toán, khóa ô khi sửa tài khoản có bút toán, Xem sổ | — | Chờ FIN-13 (mục Việc để lại) |
| Ngoài phạm vi | 4e cảnh báo thiếu quy chế, sửa 3a bỏ Khóa ghi sổ | — | Story 4 (TASK-1220) |
| Ngoài phạm vi | 1c và phần danh mục khác của xóa 3a | — | Mỗi story danh mục sau |
| Ngoài phạm vi | Cột Tài khoản MISA, 2a của UC 4.1, quy tắc chuyển trong chi tiết | — | Story 11 (TASK-1227) |
| Ngoài phạm vi | Kiểm thêm 4.2 #5 đến #8 (chọn tài khoản trên bút toán) | — | FIN-13 |
| Câu hỏi mở | Tệp tài khoản đủ cột, cách ghi giá trị, số tài khoản | — | BA trả lời 17/12/2026 (Q1 đến Q3): 195 tài khoản, chờ tệp được đính |
| Bảng quyết định | Đổi mức cấp trên: chặt hơn với con lỏng hơn, chặt hơn với con chặt bằng hoặc hơn, lỏng hơn (issue #5) | 3/3 cột | H18, H18, E12 |
| Biên | Dán vượt giới hạn: số hiệu 20, tên 255, tên tiếng Anh 255 (issue #7) | 3/3 | E13, E14 |
| Ngoài phạm vi | Người khác vừa sửa tài khoản theo cách khác: câu FIN-01 mục 6 dòng 7 (issue #7 câu 6, câu thứ hai) | — | Việc để lại (user chốt 17/12/2026) |

## Case

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính | KTT ở HL mở Danh mục › Hệ thống tài khoản | Cây dùng chung và riêng của HL, xếp theo số hiệu, chỉ Đang dùng; mỗi dòng có đủ cột của bước 2 (trừ cột MISA), tài khoản riêng có nhãn Riêng, 136 có biểu tượng khóa | PASS | artifacts/H01-buoc-1-cay-tai-khoan-hl.png |
| H02 | QT-07 | HL có tài khoản riêng 13881 dưới 1388; KTT xem ở HL rồi đổi sang MD (4a) | Ở HL 1388 không được hạch toán, 13881 được hạch toán; ở MD cây không có 13881 và 1388 được hạch toán | PASS | artifacts/H02-buoc-1-hl-13881-duoc-hach-toan.png, artifacts/H02-buoc-2-mdr-khong-co-13881.png |
| H03 | Bước 3 | Gõ "chi phi dich vu" rồi gõ "64" | Tìm không phân biệt dấu, hoa thường; dòng 6417, 6427 hiện cùng cấp trên 641, 642 | PASS | artifacts/H03-buoc-1-tim-khong-dau.png, artifacts/H03-buoc-2-tim-64.png |
| H04 | Bước 4, 5 | Lần lượt lọc theo loại Chi phí, trạng thái Ngừng dùng, không được hạch toán, khóa ghi sổ, chỉ tài khoản riêng; bấm 6417 | Mỗi bộ lọc chỉ còn dòng đúng điều kiện; bảng chi tiết mở bên phải có thông tin Bảng 4.2 và lịch sử thay đổi | PASS | artifacts/H04-buoc-1-loc-loai-chi-phi.png, artifacts/H04-buoc-2-loc-khoa-ghi-so.png, artifacts/H04-buoc-3-chi-tai-khoan-rieng.png, artifacts/H04-buoc-4-chi-tiet-6417.png, artifacts/H04-buoc-5-loc-ngung-dung.png |
| H05 | Bước 6 | KT (có Xuất dữ liệu) lọc loại Chi phí rồi bấm Xuất ra Excel | Tệp có đúng các dòng và cột đang hiện, đầu tệp ghi công ty, ngày giờ, người xuất; câu báo xuất xong; nhật ký có một dòng Xuất dữ liệu | PASS | artifacts/H05-buoc-1-xuat-xong.png |
| H06 | Thêm, chính | KTT ở HL chọn 6417, bấm Thêm tài khoản con | Biểu mẫu điền sẵn cấp trên 6417, cấp 3, loại, tính chất số dư, chiều theo dõi (bật, khóa), mức kiểm soát, phạm vi Riêng của HL; nhập 64171 rồi Lưu thì 64171 Đang dùng, được chọn sẵn, nhật ký có dòng Thêm | PASS | artifacts/H06-buoc-1-bieu-mau-dien-san.png, artifacts/H06-buoc-2-luu-xong-chon-san.png |
| H07 | QT-07 | KTT thêm tài khoản con dùng chung 64271 dưới 6427 | 6427 không còn được hạch toán ở cả HL và MD | PASS | artifacts/H07-buoc-1-hl-6427-khong-hach-toan.png, artifacts/H07-buoc-2-mdr-6427-khong-hach-toan.png |
| H08 | Sửa, chính | KT (chỉ Sửa) sửa tên, tên tiếng Anh, bật Khoản mục tiền tệ có gốc ngoại tệ, đặt Khóa ghi sổ của 64171 | Lưu được, câu báo đã lưu; nhật ký ghi giá trị trước và sau; KT không thấy nút Ngừng dùng, Xóa (kiểm thêm 4.2 #1) | PASS | artifacts/H08-buoc-1-chi-co-nut-sua.png, artifacts/H08-buoc-2-da-luu.png |
| H09 | QT-08 | KTT bật chiều theo dõi Dự án ở 6417 (có con 64171) | 64171 cũng bật chiều Dự án; ở 64171 ô Dự án bật sẵn, không tắt được | PASS | artifacts/H09-buoc-1-64171-du-an-bat-san-khoa.png |
| H10 | QT-81, QT-84 | KTT (có Đổi chính sách) đổi mức kiểm soát 64171 từ Tự do sang Nhạy cảm | Lưu được; TGĐ HL nhận thông báo kiểm soát (Lark, email) kèm mức trước và sau; nhật ký có dòng Đổi chính sách | PASS | artifacts/H10-buoc-1-luu-nhay-cam.png |
| H11 | Ngừng dùng | Người có quyền Xóa bấm Ngừng dùng ở 64171 (không còn con), xác nhận | Hộp xác nhận chung hiện trước; 64171 sang Ngừng dùng, câu báo đã ngừng dùng, nhật ký có dòng | PASS | artifacts/H11-buoc-1-hop-xac-nhan-chung.png, artifacts/H11-buoc-2-da-ngung-dung.png |
| H12 | Dùng lại | Người có quyền Xóa bấm Dùng lại ở 64171 Ngừng dùng (6417 Đang dùng) | 64171 về Đang dùng, câu báo đã dùng lại; nút Dùng lại nằm cạnh Ngừng dùng | PASS | artifacts/H12-buoc-1-nut-dung-lai-canh-ngung-dung.png, artifacts/H12-buoc-2-sau-khi-dung-lai.png |
| H13 | Xóa | Người có quyền Xóa bấm Xóa ở 64171 (con duy nhất, chưa dùng), xác nhận | 64171 bị xóa, chọn sẵn 6417; 6417 được hạch toán lại ở HL; nhật ký có dòng Xóa | PASS | artifacts/H13-buoc-1-sau-khi-xoa-64171.png |
| H14 | Nạp sẵn | Cài đặt mới | Cây có đủ tài khoản của tệp nạp sẵn, đúng cấp trên, loại, khóa ghi sổ (136, 336, 4132 và con) | PASS | artifacts/H14-buoc-1-cay-nap-san-195.png, artifacts/man-hinh-cay-nap-san-toan-trang.png |
| H15 | Kiểm thêm 4.2 #2 | Cài đặt mới, mở 1121, 131, 3341, 811, 6427 | 1121, 131, 3341, 811 ở Nhạy cảm; 6427 ở Tự do | PASS | artifacts/H15-buoc-1-1121-nhay-cam.png, artifacts/H15-buoc-2-6427-tu-do.png |
| H16 | Kiểm thêm 4.1 #3 | Mở nhánh 641, 642 | Có 6417, 6427 Chi phí dịch vụ mua ngoài; 641 không có 6416 | PASS | artifacts/H16-buoc-1-nhanh-641-642.png |
| H17 | Kiểm thêm 4.1 #4 | Mở nhánh 511, 521 (chờ tệp) | 5111, 5113 dưới 511; 5211, 5212, 5213 dưới 521; 511, 521 không được hạch toán | PASS | artifacts/H17-buoc-1-nhanh-511-521.png |
| E01 | QT-05 | Thêm con có số hiệu 20 chữ số, rồi 21 chữ số | 20 chữ số lưu được; 21 chữ số không lưu | PASS | artifacts/E01-buoc-1-21-chu-so.png, artifacts/E01-buoc-2-20-chu-so-ten-255-luu-duoc.png |
| E02 | Bảng 4.2 | Nhập tên 255 ký tự, rồi 256 ký tự | 255 lưu được; 256 không lưu | PASS | artifacts/E02-buoc-1-ten-256-ky-tu.png, artifacts/E01-buoc-2-20-chu-so-ten-255-luu-duoc.png |
| E03 | QT-05 b | HL đã có riêng 13881; KTT ở MD thêm riêng 13881 dưới 1388 | Lưu được: hai công ty dùng chung một số hiệu riêng | PASS | artifacts/E03-buoc-2-mdr-co-13881-rieng.png |
| E04 | 3a | Gõ "khongtontai" | Câu báo 3a, không có dòng nào | PASS | artifacts/E04-buoc-1-khong-tim-thay.png |
| E05 | QT-07, 2b | 4111 có con 41111, 41112 (5a) | 4111 vẫn có đánh dấu Được hạch toán | PASS | artifacts/E05-buoc-1-4111-van-duoc-hach-toan.png |
| E06 | QT-07 | 6417 chỉ còn con 64171 Ngừng dùng | 6417 vẫn không được hạch toán | PASS | artifacts/E06-buoc-1-6427-con-ngung-dung-van-khong-hach-toan.png, artifacts/H04-buoc-5-loc-ngung-dung.png |
| E07 | 6a | Lọc không còn dòng rồi bấm Xuất ra Excel | Không có tệp, câu báo 6a, không có dòng nhật ký Xuất dữ liệu | PASS | artifacts/E07-buoc-1-cau-bao-6a.png |
| E08 | Xóa | Xóa 64171 đang Ngừng dùng, chưa dùng | Xóa được | PASS | artifacts/E08-buoc-1-xac-nhan-xoa-64174-ngung-dung.png, artifacts/E08-buoc-2-da-xoa.png |
| E09 | Đồng thời | Hai KTT cùng lúc thêm con 64172 dưới 6417 cho HL | Đúng một lệnh lưu được; lệnh kia nhận câu báo 4b; chỉ một dòng trong database (test e2e) | PASS | |
| E10 | Đồng thời | Cùng lúc: KTT ở HL thêm riêng 13882, KTT khác thêm dùng chung 13882 | Chỉ một lệnh lưu được; không có cặp riêng và dùng chung trùng số hiệu (test e2e) | PASS | |
| E11 | Nạp sẵn | Chạy nạp sẵn lần thứ hai | Không có dòng trùng, số tài khoản không đổi | PASS | |
| R01 | 4b | Người không có quyền Xem FIN-02 ở HL mở thẳng đường dẫn | Menu không có nhóm Danh mục; câu từ chối của 4b; nhật ký có dòng Bị từ chối | PASS | artifacts/R01-buoc-1-menu-khong-co-danh-muc.png, artifacts/R01-buoc-2-mo-thang-duong-dan.png |
| R02 | 4b, kiểm thêm 4.1 #1 | QTV (Quản trị ở cả hai, Quản lý ở MD) mở thẳng đường dẫn ở MD | Câu riêng cho vai trò Quản trị, không mở được | PASS | artifacts/R02-buoc-1-quan-tri-o-mindra.png |
| R03 | Phân quyền | QL (chỉ Xem) mở cây và chi tiết | Không thấy nút Thêm, Sửa, Ngừng dùng, Dùng lại, Xóa, Xuất ra Excel | PASS | artifacts/R03-buoc-1-chi-xem-khong-co-nut.png |
| R04 | QT-63 b | Người chỉ có quyền Tạo gửi thẳng lệnh sửa tài khoản | Từ chối, không lưu | PASS | |
| R05 | 4a | Lưu biểu mẫu thêm khi để trống tên | Câu báo 4a, ô tên tô đỏ, không lưu | PASS | artifacts/R05-buoc-1-thieu-ten.png |
| R06 | QT-05 | Nhập số hiệu "6417A" | Không lưu, báo số hiệu chỉ gồm chữ số | PASS | artifacts/R06-buoc-1-so-hieu-co-chu.png |
| R07 | 4b | Thêm dùng chung có số hiệu 6427 (đã có dùng chung) | Câu báo 4b, không lưu | PASS | artifacts/R07-buoc-1-trung-dung-chung.png |
| R08 | 4b | HL đã có riêng 64171; thêm riêng 64171 cho HL | Câu báo 4b, không lưu | PASS | artifacts/R08-buoc-1-trung-rieng-cung-cong-ty.png |
| R09 | 4b, QT-05 b | Thêm riêng cho HL có số hiệu 1388 (đã là dùng chung) | Câu báo 4b, không lưu | PASS | artifacts/R09-buoc-1-rieng-trung-dung-chung.png |
| R09b | 4b1 | HL có riêng 13881; KTT thêm dùng chung 13881 | Câu báo 4b1 nêu Hoàn Long, không lưu | PASS | artifacts/R09b-buoc-1-dung-chung-trung-rieng-hl.png |
| R10 | 4f | Thêm con dưới 6417 có số hiệu 64281 | Câu báo 4f nêu 6417, không lưu | PASS | artifacts/R10-buoc-1-khong-bat-dau-6417.png |
| R11 | 4c, 4g | Gửi thẳng lệnh thêm riêng không có cấp trên; rồi thêm dùng chung có cấp trên là riêng 13881 | Lần đầu câu báo 4c; lần sau câu báo 4g; cả hai không lưu | PASS | |
| R12 | Kiểm thêm 4.1 #2 | MD ngừng hoạt động; KTT chọn MD, mở cây; rồi gửi thẳng lệnh thêm | Xem được, nhãn Đang ngừng hoạt động, không có nút Thêm, Sửa, Xóa, Xuất; lệnh gửi thẳng nhận câu báo chỉ xem | PASS | artifacts/R12-buoc-1-mdr-ngung-hoat-dong-chi-xem.png |
| R13 | 6b | Lập tệp Excel lỗi giữa chừng | Không tải tệp, câu báo 6b, không có dòng nhật ký Xuất dữ liệu | PASS | |
| R14 | Phân quyền | Người không có quyền Xuất dữ liệu gửi thẳng lệnh xuất | Từ chối, không có tệp | PASS | |
| R15 | 3b | 64171 dưới 6417 Nhạy cảm; KTT đặt 64171 Tự do | Câu báo 3b, không lưu; đặt Chặn thì lưu được (kiểm thêm 4.2 #4) | PASS | artifacts/R15-buoc-1-cau-bao-3b.png, artifacts/R15-buoc-2-dat-chan-luu-duoc.png |
| R16 | 3c | KT (không có Đổi chính sách) mở sửa 64171; rồi gửi thẳng lệnh đổi mức kiểm soát | Ô mức kiểm soát chỉ xem; lệnh gửi thẳng nhận câu báo 3c, không lưu, không gửi thông báo | PASS | artifacts/R16-buoc-1-muc-kiem-soat-chi-xem.png |
| R17 | 1b | Bấm Ngừng dùng ở 6417 còn con 64171 Đang dùng | Câu báo 1b, trạng thái không đổi | PASS | artifacts/R17-buoc-1-hop-xac-nhan.png, artifacts/R17-buoc-2-cau-bao-1b.png |
| R18 | 2a | 6417 và 64171 đều Ngừng dùng; bấm Dùng lại ở 64171 | Câu báo 2a nêu 6417, trạng thái không đổi | PASS | artifacts/R18-buoc-1-cau-bao-2a.png |
| R19 | Ô cấm | Gửi thẳng lệnh thêm con dưới 6417 đang Ngừng dùng | Từ chối, không lưu; trên màn hình 6417 không có nút Thêm tài khoản con | PASS | artifacts/R19-buoc-1-6417-ngung-dung-khong-co-nut-them.png |
| R20 | Ô cấm | Gửi thẳng lệnh Ngừng dùng ở tài khoản đã Ngừng dùng | Từ chối, không ghi nhật ký | PASS | |
| R21 | Ô cấm | Gửi thẳng lệnh Dùng lại ở tài khoản Đang dùng | Từ chối, không ghi nhật ký | PASS | |
| H18 | Issue #5, QT-81 c | 6417 Tự do có con 64171 Tự do (có cháu 641711 Tự do) và 64172 Chặn; KTT đổi 6417 sang Nhạy cảm | Hộp xác nhận "Đổi 6417 sang Nhạy cảm sẽ nâng 2 tài khoản con (64171, 641711) lên Nhạy cảm. Tiếp tục?"; Không thì không lưu; Nâng và lưu thì 64171, 641711 lên Nhạy cảm, 64172 giữ Chặn; một thông báo kiểm soát kèm "2 tài khoản con nâng theo: 64171, 641711"; lịch sử 64171 có dòng "Mức kiểm soát lập tay: Tự do → Nhạy cảm (nâng theo 6417)" | PENDING | |
| H19 | Issue #6 | KTT đổi mức kiểm soát 64171 | Thông báo mở đầu "{họ tên} (Kế toán trưởng) vừa đổi…" | PENDING | |
| H20 | Issue #14 | 1388 dùng chung Nhạy cảm có 13881 riêng Hoàn Long, 13882 riêng Mindra; người chỉ có quyền Xem ở Hoàn Long (có Đổi chính sách) đổi 1388 sang Chặn | Hộp xác nhận "Đổi 1388 sang Chặn sẽ nâng 2 tài khoản con (13881 và 1 tài khoản của công ty khác) lên Chặn. Tiếp tục?", nút "Nâng và lưu", "Không"; lưu xong 13881, 13882 đều Chặn; TGĐ Hoàn Long nhận tin "…kèm 2 tài khoản con nâng theo: 13881 và 1 tài khoản của công ty khác…", TGĐ Mindra nhận "…13882 và 1 tài khoản của công ty khác…"; người có quyền Xem ở cả hai công ty thấy "(13881, 13882)" | PENDING | |
| E12 | Issue #5 | 6417 Nhạy cảm có con 64171 Chặn; KTT đổi 6417 sang Tự do | Không có hộp xác nhận; 64171 giữ Chặn; thông báo không nêu tài khoản con | PENDING | |
| E13 | Issue #7 câu 3 | Dán 300 ký tự vào ô Tên tài khoản, rồi ô Tên tiếng Anh | Ô giữ 255 ký tự đầu; dưới ô "Tên tài khoản tối đa 255 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" (ô Tên tiếng Anh: "Tên tiếng Anh tối đa…"); gõ tiếp không thêm được ký tự | PENDING | |
| E14 | Issue #7 câu 2 | Dán 30 chữ số vào ô Số hiệu tài khoản (đang là 6417) | Ô giữ 20 ký tự; dưới ô "Số hiệu tài khoản tối đa 20 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" | PENDING | |
| R22 | Issue #7 câu 1 | Gõ chữ A vào ô Số hiệu tài khoản; rồi dán "6417A" | Gõ: ô không nhận chữ; dán: hiện "Số hiệu tài khoản chỉ gồm chữ số. Hãy nhập lại", không lưu | PENDING | |
| R23 | Issue #7 câu 5 | Gửi thẳng lệnh thêm con dưới 6417 đang Ngừng dùng | Câu "Tài khoản cấp trên 6417 đang Ngừng dùng. Hãy dùng lại tài khoản cấp trên trước" | PENDING | |
| R24 | Issue #7 câu 6 | Hai tab cùng bấm Ngừng dùng ở 64171 | Tab sau nhận "Việc này vừa được người khác làm. Hãy tải lại trang", không lưu gì | PENDING | |

## Ảnh chụp

- artifacts/man-hinh-mac-dinh-cay-tai-khoan.png: trang Hệ thống tài khoản ở trạng thái mặc định (Kế toán trưởng, Hoàn Long, cây dữ liệu test).
- artifacts/E04-buoc-1-khong-tim-thay.png: trạng thái rỗng, câu báo 3a.
- artifacts/R01-buoc-2-mo-thang-duong-dan.png: trạng thái lỗi, câu từ chối 4b.
- artifacts/R03-buoc-1-chi-xem-khong-co-nut.png: vai trò chỉ Xem (Quản lý), không có nút thao tác.
- artifacts/H04-buoc-4-chi-tiet-6417.png: vai trò đủ quyền (Kế toán trưởng), có Thêm tài khoản con, Sửa, Ngừng dùng, Xóa.
- artifacts/man-hinh-cay-nap-san-toan-trang.png: toàn trang cây sau khi nạp sẵn 195 tài khoản (cài đặt mới, Kế toán trưởng, Hoàn Long).
- artifacts/hoi-quy-doi-tac-xuat-excel.png: hồi quy FIN-03, Đối tác xuất Excel sau khi chuyển workbook sang lib.
