Last run: 2026-12-28 (rà soát FIN-02: case mới H39, H40, H41, E27, E28, R41). Trước đó: 2026-12-24 (TASK-1247 phần 2: case mới H21, H22, H23, H24, H25, H26, H27, H28, H29, H30, E15, E16, E17, E18, E19, E20, E21, R25, R26, R27, R28, R29, R30, R31, R32, R33, R34, R35, R36, R37; chạy lại H01, H04, H05, H10, H11, H12, H13, R07, R08, R09, R12, R15, R16, R17, E09). Trước đó: 2026-12-17
Last synced: 2026-12-24

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, đồng thời và nạp sẵn) -->
<!-- Nguồn: docs/product/release-0/fin-02/uc-4-01-xem-va-tim-he-thong-tai-khoan.md, uc-4-02-them-sua-va-ngung-dung-tai-khoan.md, sequences.md#11, #12, #13 -->
<!-- TASK-1247 phần 2 (24/12/2026): thêm H21 đến H30, E15 đến E21, R25 đến R37; H20 chuyển BYPASS; chữ và luồng đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản 4ff10ef, docs/r0-fin-01.md mục 6, 7. Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247, phần 2 -->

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
| Câu chữ (TASK-1247 phần 2) | Theo đặc tả 4ff10ef: hộp hỏi ngừng dùng, hộp hỏi xóa, nhãn lịch sử Thêm tài khoản, "pháp nhân khác" ở hộp nâng mức và tin dòng 9, nhãn Pháp nhân ở đầu tệp Excel, câu MSG-CHUNG-08, câu trùng số hiệu MSG-CHUNG-24 | 7/7 câu | H21, H22, H23, H27, E16, R25, R27 |
| Bảng quyết định | QT-93 a: ô Trạng thái × việc: Đang dùng × ngừng dùng (chuyển); Ngừng dùng × dùng lại (chuyển); Tất cả × ngừng dùng, dùng lại (giữ); Ngừng dùng × ngừng dùng dòng cấp trên đang hiện (giữ) | 4/4 cột | H24, H25, E15, E17 |
| Phân vùng | Ô Trạng thái của cây (QT-93 j): Đang dùng (mặc định), Ngừng dùng, Tất cả, giá trị lạ qua API, bỏ trống qua API | 5/5 | H01, H04, H26, R26 |
| Bảng quyết định | Hỏi lại mật khẩu khi sửa tài khoản (mục 2.3 dòng 13): đổi mức chặt hơn; nới lỏng; có tài khoản con nâng theo; không đổi mức; gửi lại đúng mức đang lưu; thêm tài khoản con với mức chặt hơn | 6/6 cột | H28, E19, H29, E18, E18, E20 |
| Phân vùng | Mật khẩu ở hộp hỏi lại: đúng, sai, bỏ trống qua API, bấm Đóng | 4/4 | H28, R29, R28, R29 |
| Bảng quyết định | Thứ tự kiểm trước khi ghi: không có quyền Đổi chính sách (3c), lỏng hơn cấp trên (3b), rồi mới tới mật khẩu | 2/2 cột | R30, R31 |
| Đồng thời | Lệnh gửi lại mức đang lưu (không mật khẩu) cùng lúc lệnh đổi mức có mật khẩu | 1/1 | E21 |
| Phụ thuộc | Mất kết nối lúc tải cây (MSG-CHUNG-35); lỗi khác của máy chủ | 2/2 | R32, R33 |
| Hồi quy | Component chung ErrorState ở phân hệ khác, mỗi phân hệ một màn: FIN-01 Người dùng, FIN-03 Đối tác, FIN-13 Sổ nhật ký chung | 3/3 | R34, R35, R36 |
| Bảng quyết định | Lần lưu đổi gì × hỏi mật khẩu (issue #81, BA đã trả lời): chỉ bỏ Khóa ghi sổ; chỉ đổi mức kiểm soát lập tay; cả hai, đúng mật khẩu; cả hai, sai mật khẩu hoặc Đóng | 4/4 cột | US-04 H65, H28, H30, R37 |
| Ngoài phạm vi | Thứ tự 1c và 3b của 4.2 khi tài khoản gắn nguồn tiền; câu hộp mật khẩu và tin khi bỏ Khóa ghi sổ | — | Kiểm ở TC của US-03 (R102, R103, E101) và US-04 (H65) |
| Rà soát 28/12/2026 | Câu báo xong ở góc màn hình, câu lỗi cũ mất; hộp Ngừng dùng và phím Enter | 6/6 | H39, H40, H41, E27, E28, R41 |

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
| R01 | 4b | Người không có quyền Xem FIN-02 ở HL mở thẳng đường dẫn | Menu không có nhóm Danh mục; câu từ chối của 4b; nhật ký có dòng Bị từ chối. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R01-buoc-1-menu-khong-co-danh-muc.png, artifacts/R01-buoc-2-mo-thang-duong-dan.png |
| R02 | 4b, kiểm thêm 4.1 #1 | QTV (Quản trị ở cả hai, Quản lý ở MD) mở thẳng đường dẫn ở MD | Câu riêng cho vai trò Quản trị, không mở được. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R02-buoc-1-quan-tri-o-mindra.png |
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
| H20 | Issue #14 | 1388 dùng chung Nhạy cảm có 13881 riêng Hoàn Long, 13882 riêng Mindra; người chỉ có quyền Xem ở Hoàn Long (có Đổi chính sách) đổi 1388 sang Chặn | Hộp xác nhận "Đổi 1388 sang Chặn sẽ nâng 2 tài khoản con (13881 và 1 tài khoản của công ty khác) lên Chặn. Tiếp tục?", nút "Nâng và lưu", "Không"; lưu xong 13881, 13882 đều Chặn; TGĐ Hoàn Long nhận tin "…kèm 2 tài khoản con nâng theo: 13881 và 1 tài khoản của công ty khác…", TGĐ Mindra nhận "…13882 và 1 tài khoản của công ty khác…"; người có quyền Xem ở cả hai công ty thấy "(13881, 13882)" | BYPASS | |
| E12 | Issue #5 | 6417 Nhạy cảm có con 64171 Chặn; KTT đổi 6417 sang Tự do | Không có hộp xác nhận; 64171 giữ Chặn; thông báo không nêu tài khoản con | PENDING | |
| E13 | Issue #7 câu 3 | Dán 300 ký tự vào ô Tên tài khoản, rồi ô Tên tiếng Anh | Ô giữ 255 ký tự đầu; dưới ô "Tên tài khoản tối đa 255 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" (ô Tên tiếng Anh: "Tên tiếng Anh tối đa…"); gõ tiếp không thêm được ký tự | PENDING | |
| E14 | Issue #7 câu 2 | Dán 30 chữ số vào ô Số hiệu tài khoản (đang là 6417) | Ô giữ 20 ký tự; dưới ô "Số hiệu tài khoản tối đa 20 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" | PENDING | |
| R22 | Issue #7 câu 1 | Gõ chữ A vào ô Số hiệu tài khoản; rồi dán "6417A" | Gõ: ô không nhận chữ; dán: hiện "Số hiệu tài khoản chỉ gồm chữ số. Hãy nhập lại", không lưu | PENDING | |
| R23 | Issue #7 câu 5 | Gửi thẳng lệnh thêm con dưới 6417 đang Ngừng dùng | Câu "Tài khoản cấp trên 6417 đang Ngừng dùng. Hãy dùng lại tài khoản cấp trên trước" | PENDING | |
| R24 | Issue #7 câu 6 | Hai tab cùng bấm Ngừng dùng ở 64171 | Tab sau nhận "Việc này vừa được người khác làm. Hãy tải lại trang", không lưu gì | PENDING | |
| H21 | QT-93 d, Ngừng dùng bước 1 (TASK-1247 phần 2) | Dựng: 64171 riêng của HL, Đang dùng, không có tài khoản con, không gắn danh mục nào. KTT chọn 64171, bấm Ngừng dùng, rồi bấm Không | Hộp hỏi ghi "Ngừng dùng tài khoản 64171? Tài khoản sẽ không chọn được trên chứng từ mới" (câu hỏi ở tiêu đề hộp, vế sau ngay dưới), nút Ngừng dùng và Không; bấm Không thì 64171 vẫn Đang dùng | PASS | artifacts/H21-buoc-1-hop-hoi-ngung-dung.png |
| H22 | QT-93 d, Xóa bước 3 (TASK-1247 phần 2) | Dựng như H21. KTT chọn 64171, bấm Xóa, rồi bấm Không | Hộp hỏi ghi "Xóa tài khoản 64171? Việc này không hoàn tác được", nút Xóa tô đỏ và Không; bấm Không thì 64171 còn trên cây | PASS | artifacts/H22-buoc-1-hop-hoi-xoa.png |
| H23 | Issue #48, "Tạo" thành "Thêm" (TASK-1247 phần 2) | KTT thêm 64173 dưới 6417, rồi mở chi tiết 64173 và xem Lịch sử thay đổi | Dòng đầu tiên của lịch sử ghi "Thêm tài khoản" kèm người làm và thời điểm; không còn chữ "Tạo tài khoản" | PASS | artifacts/H23-buoc-1-lich-su-them-tai-khoan.png |
| H24 | QT-93 a (TASK-1247 phần 2) | Dựng như H21, ô Trạng thái đang "Đang dùng". KTT chọn 64171, bấm Ngừng dùng rồi Ngừng dùng ở hộp hỏi | Ô Trạng thái tự chuyển sang "Ngừng dùng"; cây hiện 64171 và dòng đó được chọn, khung chi tiết còn mở và có nút Dùng lại; góc màn hình hiện "Đã ngừng dùng tài khoản 64171" | PASS | artifacts/H24-buoc-1-o-loc-chuyen-ngung-dung.png |
| H25 | QT-93 a (TASK-1247 phần 2) | Tiếp H24 (ô Trạng thái "Ngừng dùng"). KTT bấm Dùng lại ở 64171 | Ô Trạng thái tự chuyển sang "Đang dùng"; 64171 hiện trên cây và được chọn; góc màn hình hiện "Đã dùng lại tài khoản 64171" | PASS | artifacts/H25-buoc-1-o-loc-chuyen-dang-dung.png |
| H26 | QT-93 j, 4.1 bước 1 (TASK-1247 phần 2) | Dựng: 64171 Ngừng dùng, 64172 Đang dùng. KTT mở Hệ thống tài khoản, mở ô Trạng thái, chọn "Tất cả", rồi tải lại trang | Lúc mở ô chọn sẵn "Đang dùng"; ô có ba lựa chọn Đang dùng, Ngừng dùng, Tất cả; chọn Tất cả thì cây có cả 64171 (cột trạng thái ghi Ngừng dùng) và 64172; tải lại trang ô vẫn là Tất cả | PASS | artifacts/H26-buoc-1-loc-tat-ca.png |
| H27 | Sửa bước 4, QT-81 c, Bảng 3.1 dòng 9 (TASK-1247 phần 2), thay H20 | Dựng: 1388 dùng chung Nhạy cảm có 13881 riêng Hoàn Long, 13882 riêng Mindra. Người chỉ có quyền Xem ở Hoàn Long (có Đổi chính sách) đổi 1388 sang Chặn, bấm Nâng và lưu, nhập đúng mật khẩu | Hộp xác nhận ghi "Đổi 1388 sang Chặn sẽ nâng 2 tài khoản con (13881 và 1 tài khoản của pháp nhân khác) lên Chặn. Tiếp tục?", nút "Nâng và lưu", "Không"; lưu xong 13881, 13882 đều Chặn; TGĐ Hoàn Long nhận tin có "kèm 2 tài khoản con nâng theo: 13881 và 1 tài khoản của pháp nhân khác", TGĐ Mindra nhận "13882 và 1 tài khoản của pháp nhân khác"; người có quyền Xem ở cả hai pháp nhân thấy "(13881, 13882)" | PASS | artifacts/H27-buoc-1-nang-tai-khoan-con.png |
| H28 | Mục 2.3 dòng 13, FIN-01 QT-03b (TASK-1247 phần 2) | Dựng: 64171 Tự do dưới 6417 Tự do. KTT (có Đổi chính sách) mở Sửa 64171, đổi mức sang Nhạy cảm, bấm Lưu, nhập đúng mật khẩu, bấm Xác nhận | Sau khi bấm Lưu, hộp hỏi lại mật khẩu mở và ghi "Đổi mức kiểm soát lập tay cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn"; chỉ sau khi xác nhận mới lưu: 64171 ở Nhạy cảm, câu đã lưu, TGĐ HL nhận tin dòng 9, nhật ký có dòng Đổi chính sách | PASS | artifacts/H28-buoc-1-hop-mat-khau.png, artifacts/H28-buoc-2-da-luu.png |
| H29 | QT-81 c, mục 2.3 dòng 13 (TASK-1247 phần 2) | Dựng: 6417 Tự do có con 64171 Tự do. KTT đổi 6417 sang Chặn, bấm Lưu, bấm Nâng và lưu, nhập đúng mật khẩu | Hộp "Nâng và lưu" hiện trước, hộp mật khẩu hiện sau và chỉ một lần; lưu xong 6417 và 64171 cùng ở Chặn; một tin gộp dòng 9 | PASS | artifacts/H29-buoc-1-nang-va-luu.png, artifacts/H29-buoc-2-da-nang.png |
| H30 | Mục 2.3 dòng 13, issue #81 (TASK-1247 phần 2) | Dựng: 4132 dùng chung, Khóa ghi sổ, Tự do; HL có một quy chế về hệ thống tài khoản. KTT (có Đổi chính sách) mở Sửa 4132, bỏ Khóa ghi sổ, chọn quy chế, đổi mức sang Chặn, bấm Lưu, nhập đúng mật khẩu | Hộp mật khẩu mở đúng một lần, ghi "Bỏ khóa ghi sổ cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn", không có câu của đổi mức; lưu xong 4132 hết khóa và ở Chặn; TGĐ nhận tin dòng 9 và tin dòng 10 | PASS | artifacts/H30-buoc-1-mot-hop-mat-khau.png, artifacts/H30-buoc-2-da-luu.png |
| E15 | QT-93 a, j (TASK-1247 phần 2) | Ô Trạng thái "Tất cả". KTT ngừng dùng 64172, rồi bấm Dùng lại | Cả hai lần ô Trạng thái giữ "Tất cả", 64172 vẫn được chọn, cột trạng thái của dòng đổi theo | PASS | artifacts/E15-buoc-1-giu-tat-ca.png |
| E16 | 4.1 bước 6, QT-93 j (TASK-1247 phần 2) | Dựng: nhánh 641 có một tài khoản Ngừng dùng. KT (có Xuất dữ liệu) chọn ô Trạng thái "Tất cả", loại Chi phí, bấm Xuất ra Excel | Tệp có cả dòng Ngừng dùng, số dòng bằng số trong câu "Đã xuất N tài khoản ra Excel"; ô nhãn ở đầu tệp ghi "Pháp nhân" (không còn "Công ty"), bên cạnh là Hoàn Long | PASS | artifacts/E16-buoc-1-da-xuat.png |
| E17 | QT-93 a (TASK-1247 phần 2) | Dựng: 64171 là con duy nhất của 6417 và đã Ngừng dùng, 6417 Đang dùng. KTT chọn ô Trạng thái "Ngừng dùng", tìm "64171" (tìm kiếm giữ cấp trên nên 6417 hiện), chọn 6417, ngừng dùng | Ô Trạng thái giữ "Ngừng dùng" vì dòng vẫn khớp; 6417 vẫn được chọn, cột trạng thái ghi Ngừng dùng | PASS | artifacts/E17-buoc-1-giu-ngung-dung.png |
| E18 | Mục 2.3 dòng 13 (TASK-1247 phần 2) | KTT sửa tên 64171, giữ nguyên mức kiểm soát, bấm Lưu. API: gửi lệnh sửa 64171 kèm mức bằng đúng mức đang lưu, không kèm mật khẩu | Trên màn hình lưu ngay, không có hộp mật khẩu; lệnh API được lưu, không có tin dòng 9, không có dòng nhật ký đổi mức | PASS |  |
| E19 | Mục 2.3 dòng 13 (TASK-1247 phần 2) | Dựng: 64171 Chặn dưới 6417 Tự do. KTT đổi 64171 về Tự do, bấm Lưu | Hộp mật khẩu vẫn mở với câu của đổi mức kiểm soát lập tay (nới lỏng cũng là đổi mức); đúng mật khẩu thì lưu, TGĐ nhận tin dòng 9 | PASS | artifacts/E19-buoc-1-noi-long-van-hoi.png |
| E20 | Mục 2.3 dòng 13, 4.2 luồng thêm (TASK-1247 phần 2) | KTT (có Đổi chính sách) thêm 64175 dưới 6417 (Tự do), chọn mức Chặn, bấm Lưu | Lưu ngay, không hỏi mật khẩu (đặc tả chỉ hỏi khi đổi mức của tài khoản đã có); 64175 ở Chặn; không có tin dòng 9 | PASS |  |
| E21 | Mục 2.3 dòng 13, đồng thời (e2e) (TASK-1247 phần 2) | Dựng: 64171 ở Nhạy cảm. Gửi cùng lúc: lệnh A sửa tên kèm mức Nhạy cảm, không kèm mật khẩu; lệnh B đổi mức sang Chặn kèm mật khẩu đúng | Không lần đổi mức nào đi qua mà không có mật khẩu: A chạy trước thì cả hai lưu, mức cuối là Chặn; A chạy sau B thì A bị từ chối đòi nhập lại mật khẩu, mức vẫn Chặn | PASS |  |
| R25 | MSG-CHUNG-08, kiểm thêm 4.1 #2 (TASK-1247 phần 2) | KTT mở biểu mẫu Sửa 6427 ở MD; ở phiên khác QTV cho MD ngừng hoạt động; KTT đổi tên rồi bấm Lưu | Không lưu; biểu mẫu hiện "Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" | PASS | artifacts/R25-buoc-1-phap-nhan-ngung.png |
| R26 | QT-93 j (TASK-1247 phần 2) | API: đọc cây với status=ALL, rồi status=XYZ, rồi không gửi status | ALL trả cả tài khoản Đang dùng và Ngừng dùng; XYZ bị từ chối 400; không gửi status thì chỉ có tài khoản Đang dùng (ô chọn tài khoản trên bút toán FIN-13 không đổi) | PASS |  |
| R27 | 4b, MSG-CHUNG-24 (TASK-1247 phần 2) | KTT thêm tài khoản dùng chung số hiệu 6427 (đã có); lần khác ở HL thêm tài khoản riêng 64171 (HL đã có riêng 64171) | Không lưu; dưới ô Số hiệu ghi "Số hiệu tài khoản 6427 đã có. Hãy nhập số hiệu tài khoản khác"; lần hai ghi 64171, không có vế "ở Hoàn Long" | PASS | artifacts/R27-buoc-1-trung-so-hieu.png |
| R28 | Mục 2.3 dòng 13 (TASK-1247 phần 2) | API: KTT gửi lệnh đổi mức 64171 từ Tự do sang Nhạy cảm, không kèm mật khẩu | Bị từ chối với mã đòi nhập lại mật khẩu; mức vẫn Tự do; không có dòng nhật ký đổi, không có tin dòng 9 | PASS |  |
| R29 | Mục 2.3 dòng 13, FIN-01 4.2 2f (TASK-1247 phần 2) | Như H28; ở hộp mật khẩu nhập sai rồi bấm Xác nhận; sau đó bấm Đóng | Lần sai: hộp còn mở, hiện "Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn", mức không đổi, lần sai được tính như một lần đăng nhập sai; bấm Đóng: hộp mật khẩu đóng, biểu mẫu Sửa còn mở với dữ liệu đã nhập, không lưu gì | PASS | artifacts/R29-buoc-1-sai-mat-khau.png |
| R30 | 3c trước mật khẩu (TASK-1247 phần 2) | API: KT (có Sửa, không có Đổi chính sách) gửi lệnh đổi mức 64171, không kèm mật khẩu | Câu 3c (không có quyền đổi chính sách kế toán), không đòi mật khẩu, không tính lần nhập sai; mức không đổi | PASS |  |
| R31 | 3b trước 3c và mật khẩu (TASK-1247 phần 2) | Dựng: 64171 Nhạy cảm dưới 6417 Nhạy cảm. API: KTT gửi lệnh đặt 64171 về Tự do, không kèm mật khẩu; lần khác KT (không có Đổi chính sách) gửi cùng lệnh kèm mật khẩu sai | Cả hai lần câu 3b (tài khoản con không được lỏng hơn cấp trên), không đòi mật khẩu, không tính lần nhập sai; mức không đổi | PASS |  |
| R32 | FIN-01 mục 6 dòng 17, MSG-CHUNG-35 (TASK-1247 phần 2) | KTT đăng nhập xong thì ngắt mạng (DevTools chọn Offline), rồi mở Danh mục › Hệ thống tài khoản; bật mạng lại, bấm Tải lại | Lúc mất mạng: chỗ của cây hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" và nút "Tải lại"; có mạng rồi bấm Tải lại thì cây hiện, không phải tải lại cả trang | PASS | artifacts/R32-buoc-1-mat-ket-noi.png |
| R33 | MSG-CHUNG-35, lỗi khác (TASK-1247 phần 2) | Dựng: máy chủ trả lỗi 500 cho lệnh đọc cây (DevTools ghi đè câu trả lời, hoặc test component). KTT mở Hệ thống tài khoản | Vẫn hiện "Đã có lỗi xảy ra" kèm mã yêu cầu và nút "Thử lại" như trước; không hiện câu mất kết nối | PASS | artifacts/R33-buoc-1-loi-500.png |
| R34 | Hồi quy FIN-01, MSG-CHUNG-35 (TASK-1247 phần 2) | QTV ngắt mạng rồi mở Quản trị › Người dùng; bật mạng lại, bấm Tải lại | Như R32: câu mất kết nối và nút "Tải lại", bấm thì danh sách người dùng hiện. Lỗi khác vẫn "Đã có lỗi xảy ra", "Thử lại" | PASS | artifacts/R34-buoc-1-mat-ket-noi.png |
| R35 | Hồi quy FIN-03, MSG-CHUNG-35 (TASK-1247 phần 2) | KT ngắt mạng rồi mở Danh mục › Đối tác; bật mạng lại, bấm Tải lại | Như R32 với danh sách đối tác | PASS | artifacts/R35-buoc-1-mat-ket-noi.png |
| R36 | Hồi quy FIN-13, MSG-CHUNG-35 (TASK-1247 phần 2) | KT ngắt mạng rồi mở Sổ nhật ký chung; bật mạng lại, bấm Tải lại | Như R32 với Sổ nhật ký chung | PASS | artifacts/R36-buoc-1-mat-ket-noi.png |
| R37 | Mục 2.3 dòng 13, issue #81 (TASK-1247 phần 2) | Như H30, ở hộp mật khẩu nhập sai rồi bấm Xác nhận; sau đó bấm Đóng | Cả hai lần không lưu thay đổi nào: 4132 vẫn Khóa ghi sổ, mức vẫn Tự do, không có tin nào; biểu mẫu Sửa còn mở với giá trị đã nhập | PASS | artifacts/R37-buoc-1-sai-mat-khau.png |
| H39 | QT-93 d (rà soát 28/12/2026) | AccountConfirmDialog (Ngừng dùng tài khoản): con trỏ ở nút Không, bấm Enter; mở lại, bấm nút Ngừng dùng | Enter: hộp đóng, `onConfirm` không chạy. Bấm nút: `onConfirm` chạy một lần | PASS |  |
| H40 | QT-93 c (rà soát 28/12/2026) | Xuất 3 tài khoản ra Excel | "Đã xuất 3 tài khoản ra Excel" ở góc (Bảng 3.2 dòng 2) | PASS |  |
| H41 | QT-93 c (rà soát 28/12/2026) | Thêm, sửa, ngừng dùng, dùng lại, xóa tài khoản | Câu của Bảng 3.2 dòng 1 ở góc | PASS |  |
| E27 | QT-93 c (rà soát 28/12/2026) | Dùng lại tài khoản bị lỗi, bấm lại thì được | Câu ở góc; khung đỏ mất | PASS |  |
| E28 | QT-93 c (rà soát 28/12/2026) | Xuất Excel bị từ chối, rồi ngừng dùng tài khoản được | Khung đỏ của lần xuất không hiện lại | PASS |  |
| R41 | QT-93 c (rà soát 28/12/2026) | Dùng lại tài khoản bị lỗi | Câu lỗi là khung đỏ trong trang | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-mac-dinh-cay-tai-khoan.png: trang Hệ thống tài khoản ở trạng thái mặc định (Kế toán trưởng, Hoàn Long, cây dữ liệu test).
- artifacts/E04-buoc-1-khong-tim-thay.png: trạng thái rỗng, câu báo 3a.
- artifacts/R01-buoc-2-mo-thang-duong-dan.png: trạng thái lỗi, câu từ chối 4b.
- artifacts/R03-buoc-1-chi-xem-khong-co-nut.png: vai trò chỉ Xem (Quản lý), không có nút thao tác.
- artifacts/H04-buoc-4-chi-tiet-6417.png: vai trò đủ quyền (Kế toán trưởng), có Thêm tài khoản con, Sửa, Ngừng dùng, Xóa.
- artifacts/man-hinh-cay-nap-san-toan-trang.png: toàn trang cây sau khi nạp sẵn 195 tài khoản (cài đặt mới, Kế toán trưởng, Hoàn Long).
- artifacts/hoi-quy-doi-tac-xuat-excel.png: hồi quy FIN-03, Đối tác xuất Excel sau khi chuyển workbook sang lib.

## Ghi chú kết quả

- H20: BYPASS. Đặc tả 4ff10ef (4.2 luồng sửa bước 4, Bảng 3.1 dòng 9) ghi "tài khoản của pháp nhân khác" thay cho "công ty khác", và đổi mức kiểm soát lập tay phải nhập lại mật khẩu; thay bằng H27.
- Từ TASK-1247 phần 2, mọi case đổi mức kiểm soát lập tay của tài khoản đã có (H10, H18, H19, E12) có thêm bước nhập lại mật khẩu trước khi lưu (mục 2.3 dòng 13); kết quả mong đợi còn lại không đổi.
- Case cũ chạy lại theo đặc tả 4ff10ef: H01, H04, H05, H10, H11, H12, H13, R07, R08, R09, R12, R15, R16, R17, E09. H11, H12: dòng không còn rời khỏi cây sau khi đổi trạng thái (xem H24, H25).
- R34 đến R36 là hồi quy của component chung ErrorState, ghi ở đây thay vì ở TC của FIN-01, FIN-03, FIN-13: thay đổi xuất phát từ mục 2.3 của FIN-02 và các story kia không có case nào về câu mất kết nối.
- Rà soát 28/12/2026: H39, H40, H41, E27, E28, R41 kiểm bằng test frontend với API giả lập, không chụp ảnh trên app.
