Last run: 2026-12-23
Last synced: 2026-12-23

<!-- Mode: Mixed (Browser cho màn hình; Integration cho dữ liệu nạp sẵn, lệnh gửi thẳng, đồng thời và phần ghi sổ của FIN-13) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md 4.5, 4.19, 4.11 bước 1 và Bảng 4.11a dòng 7, QT-01, QT-02, QT-04, QT-24 đến QT-26, QT-63, QT-85, QT-90 đến QT-93, mục 2.3 (bản fb1f16c, 23/12/2026; câu trả lời issue #63, #69 đến #74; chủ dự án chốt 23/12/2026 về hai người sửa cùng một dòng); docs/tep-nap-san; sequences.md#14, #15 -->

Dữ liệu dựng sẵn: Hoàn Long (HL), Mindra (MD) đang hoạt động, Công ty Y (CY) ngừng hoạt động. Kế toán trưởng (KTT: Xem, Tạo, Sửa, Xóa FIN-02 ở HL, MD, CY; lập và ghi sổ bút toán FIN-13 ở HL); Kế toán (KT: Xem, Sửa ở HL); Người thêm (NT: Xem, Tạo ở HL); Quản lý (QL: chỉ Xem ở HL); Nhân viên (NV0: không có ô Xem FIN-02); Quản trị (QT: vai trò Quản trị).
Dữ liệu nạp sẵn: 195 tài khoản, 56 nghiệp vụ mẫu, 174 chỉ tiêu, 155 dòng gắn, 84 dòng nối. Tài khoản 64171 là tài khoản riêng của HL (dưới 6417); 1368 dùng chung đã Ngừng dùng. Nghiệp vụ mẫu tự thêm: NV060 (Nợ 331 / Có 1121), NV061 (Nợ 6427 / Có 1121 và Nợ 6421 / Có 1121), NV062 (Ngừng dùng, Nợ 331 / Có 1121), NV063 (Nợ 121 / Có 1121); NV008 nạp sẵn không có dòng tiền, NV012 nạp sẵn có Nợ 331 / Có 112.
G1 là dòng gắn tự thêm ở B01 chỉ tiêu 134 (131, Tổng dư Nợ chi tiết theo đối tác, Cộng, Ngắn hạn). N1 là dòng nối tự thêm Tiền ra, 331, NV060, chỉ tiêu 21. Case ghi "API" kiểm bằng lệnh gửi thẳng, "DB" kiểm trên database test. Câu báo ghi bằng mã nhánh của 4.5, 4.19, mã quy tắc hoặc mã MSG-CHUNG; mã #63, #69 đến #74 là issue ở finny-tai-lieu-ba mà case làm theo câu trả lời của BA (23/12/2026); #69 gồm cả dòng 13 đến 23.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Trang Danh mục, đường dẫn ở mẫu B03, mở thẳng URL, lệnh gửi thẳng | 4/4 | H04, H23, R28, R24 |
| Nhánh biểu đồ | #14 xem chỉ tiêu: B03 có dòng nạp sẵn, dòng tổng, chỉ tiêu khác; tìm, lọc | 4/4 | H08, H11, H07, H10, H12, H13 |
| Nhánh biểu đồ | #14 thêm, sửa, xóa dòng gắn: 6a, 5c, 5a, 5b, 5d, hợp lệ; lệnh gửi thẳng bị từ chối | 7/7 | R22, R01, R12, R04, R10, H14, H16, H18, R19, R20, R21 |
| Nhánh biểu đồ | #15 mở màn: Quản trị (1a), có quyền Xem; lọc, tìm | 3/3 | R29, H21, H22 |
| Nhánh biểu đồ | #15 thử tra: 3a, 3b, đủ hai ô (khớp, Chưa phân loại) | 3/3 | R32, R33, H24, E24 |
| Nhánh biểu đồ | #15 thêm, sửa dòng nối: 5a, 5b, 5c, 5d, 5e, hợp lệ; sửa cùng lúc | 7/7 | R35, R37, R39, R42, R58, R45, H27, H29, E39, E34 |
| Nhánh biểu đồ | #15 xóa dòng nối: nạp sẵn (7a), tự thêm | 2/2 | R51, H31 |
| Nhánh biểu đồ | #15 gắn chỉ tiêu khi ghi sổ: có nghiệp vụ mẫu, không nghiệp vụ mẫu, không khớp; dòng đã ghi sổ giữ chỉ tiêu cũ | 4/4 | E44, H32, E45, E24 |
| Phân vùng | Dòng gắn, ô Tài khoản: dùng chung Đang dùng, rỗng, riêng, Ngừng dùng, không tồn tại | 5/5 | H14, E52, R02, R14, R15, R57 |
| Phân vùng | Dòng gắn, ô Cách lấy số: 17 cách chọn được, rỗng, Theo chỉ tiêu lưu chuyển tiền, giá trị lạ | 4/4 | E08, R01, R18, R17 |
| Phân vùng | Dòng gắn, ô Tài khoản đối ứng: trống, có ở B02 với cách phát sinh, có với cách khác, có ở B01, tài khoản riêng | 5/5 | H14, H15, R10, R11, R14, E11 |
| Phân vùng | Dòng gắn, ô Dấu và Kỳ hạn: có, thiếu, giá trị lạ; nhiều ô bắt buộc cùng trống | 4/4 | H14, R03, R17, R56 |
| Phân vùng | Dòng nối, ô Chiều, Tài khoản đối ứng, Chỉ tiêu: có, rỗng từng ô, rỗng nhiều ô | 5/5 | H27, R45, R46, R47 |
| Phân vùng | Dòng nối, ô Tài khoản đối ứng: dùng chung Đang dùng cấp trên và cấp chi tiết, riêng, Ngừng dùng, không tồn tại | 5/5 | E30, R37, R38 |
| Phân vùng | Dòng nối, ô Nghiệp vụ mẫu: trống, Đang dùng có dòng tiền khớp, không có dòng tiền, sai chiều, tài khoản con, Ngừng dùng, không tồn tại | 7/7 | E28, H27, R42, R43, E33, R44 |
| Phân vùng | Dòng nối, ô Chỉ tiêu: chỉ tiêu chi tiết, 61, Không tính, dòng tổng, 60, mẫu khác, không tồn tại | 7/7 | H27, E30, E29, R39, R40, R41 |
| Phân vùng | Thử tra: đủ ô, thiếu Chiều, thiếu Tài khoản đối ứng, có và không có nghiệp vụ mẫu, đầu vào lạ | 5/5 | H24, R32, R33, H25, R34, E27 |
| Biên | Bảng nối: 32 dòng (một trang), 52 dòng (50 và 2), 84 dòng (50 và 34); lọc không ra dòng nào; còn một dòng rồi xóa | 5/5 | E23, E43 |
| Biên | Cấp tài khoản khi tra: đúng tài khoản, con một cấp, con hai cấp có dòng ở cả hai cấp trên, tài khoản riêng, không có dòng nào | 5/5 | H24, H26, E25, E45, E24 |
| Biên | Số dòng gắn của chỉ tiêu: 0, 1, nhiều; cột đếm sau thêm và xóa | 4/4 | H10, H08, H05, H14, H18 |
| Bảng quyết định | Nút Thêm dòng: chỉ tiêu chi tiết B01, B02; dòng tổng; B03 có dòng nạp sẵn; B03 chỉ tiêu 60 × có, không có quyền Tạo | 5/5 cột | H10, H11, H08, H09, H20 |
| Bảng quyết định | QT-26 (#73): 131 và 6 số hiệu còn lại, 333, tài khoản con, tài khoản thường × cách chi tiết, từng tài khoản chi tiết, dư thường, dư đầu kỳ, số dư thuần | 9/9 cột | E08, E09, E10, R04, R05, R06, R07, R08, R09 |
| Bảng quyết định | Kỳ hạn (#73, #69 dòng 11): tài khoản ngoài danh sách, trong danh sách, 1281, con của 341, con của 1281 × Không tách, Ngắn hạn hoặc Dài hạn, Tương đương tiền | 7/7 cột | E12, E55, R16 |
| Bảng quyết định | QT-25 trùng dòng gắn: cùng bốn ô khác dấu; khác kỳ hạn; khác đối ứng; sửa không đổi; sửa thành trùng | 5/5 cột | R12, E13, E14, E15, R13 |
| Bảng quyết định | QT-90 c trùng dòng nối: cùng ba ô không nghiệp vụ mẫu; cùng ba ô có nghiệp vụ mẫu; khác chiều; khác nghiệp vụ mẫu; sửa không đổi; sửa thành trùng | 6/6 cột | R35, R36, E31, E38, R49 |
| Bảng quyết định | QT-90 d thứ tự tra: dòng có nghiệp vụ mẫu, dòng không nghiệp vụ mẫu, nghiệp vụ mẫu khác, tài khoản sâu nhất, Không tính, không khớp | 6/6 cột | H25, H28, E26, H26, E25, E24 |
| Bảng quyết định | Chỉ tiêu lưu chuyển tiền của nghiệp vụ mẫu: không có dòng tiền, một chỉ tiêu, nhiều chỉ tiêu, Không tính, Chưa phân loại, có dòng nối riêng, nghiệp vụ Ngừng dùng, sau khi đổi dòng nạp sẵn, giá trị gửi kèm lệnh sửa | 9/9 cột | H33, E56, H34, E46, E47, H35, E49, E50, R54, E48 |
| Trạng thái × thao tác | Dòng gắn nạp sẵn B01, B02; nạp sẵn B03; tự thêm × Sửa, Xóa | 3/3 chuyển, 3/3 ô cấm | H17, H16, H18, R22, R21 |
| Trạng thái × thao tác | Tài khoản Đang dùng, Ngừng dùng × thêm dòng với tài khoản đó, đổi dòng sang tài khoản đó, sửa dòng đã gắn (dòng gắn và dòng nối), ngừng dùng, xóa tài khoản | 5/5 chuyển, 3/3 ô cấm | H14, E53, E54, E51, R15, R57, R38, R55 |
| Trạng thái × thao tác | Dòng nối nạp sẵn, tự thêm × đổi chỉ tiêu, đổi ô khác, Xóa | 4/4 chuyển, 2/2 ô cấm | H29, H30, E37, H31, R48, R51, R50 |
| Trạng thái × thao tác | Chỉ tiêu báo cáo: thêm, sửa, xóa chỉ tiêu | 0 chuyển, 3/3 ô cấm | R23 |
| Phân quyền | KTT, KT, NT, QL, NV0, QT × nút và lệnh của hai màn; pháp nhân ngừng hoạt động; đổi pháp nhân giữa chừng; dùng chung giữa hai pháp nhân | 10/10 cột | H14, R25, R26, H20, H24, R27, R28, R29, E22, R30, E21, H19, H27 |
| Đồng thời | Hai lệnh thêm cùng dòng gắn; hai lệnh thêm cùng dòng nối; hai người sửa một dòng nối (lần lượt, hai thẻ, cùng lúc); sửa dòng vừa bị xóa; xóa hai lần; hai người sửa một dòng gắn (lần lượt, hai thẻ, cùng lúc), xóa dòng gắn hoặc dòng nối vừa bị đổi; thiếu mốc thời điểm mở | 14/14 | E16, E32, E39, E40, E42, E41, E18, R52, E17, E57, R53 |
| Phụ thuộc lỗi | Mất kết nối lúc lưu (không có phụ thuộc ngoài nào khác trên đường ghi); lệnh xem trước chỉ tiêu của nghiệp vụ mẫu lỗi | 2/2 | R31, R59 |
| Mốc thời gian | Đổi bảng nối chỉ áp cho dòng tiền ghi sổ sau lúc đổi | 2/2 | H32, E44 |
| Danh sách | Cây chỉ tiêu: ba mẫu, tìm, ba bộ lọc, trạng thái trống; bảng nối: hai bộ lọc, tìm, sắp cột, phân trang | 11/11 | H05, H06, H08, H12, H13, E05, E06, E07, H22, E23 |
| Dữ liệu nạp sẵn | Ba tệp: nạp đủ, chạy lại, database đã có dữ liệu người dùng, ràng buộc tài khoản trống, dòng nạp sẵn hợp lệ theo quy tắc | 7/7 | H01, H02, H03, E01, E02, E03, E04 |
| Quy ước 2.3 | Hủy, Esc, hộp xác nhận, chọn dòng sau khi thêm và xóa, đổi pháp nhân giữa chừng | 5/5 | E19, E35, E20, H27, H31, E21 |
| Ngoài phạm vi | Tính số báo cáo (kiểm thêm 2 của 4.5 phần số liệu), cảnh báo kỳ hạn | — | Release 0 chưa có phân hệ báo cáo tài chính |
| Ngoài phạm vi | Nhánh #15 "phân hệ lập chứng từ đã quy định chỉ tiêu" (QT-90 d bậc 1) | — | Chưa phân hệ nào ở Release 0 quy định chỉ tiêu |
| Ngoài phạm vi | Sửa chỉ tiêu trên bút toán, cảnh báo Chưa phân loại khi khóa kỳ (QT-79, QT-92 b đến d) | — | Thuộc FIN-13 và UC 4.4 |
| Đã trả lời | Issue #69 dòng 1 đến 12: chữ câu báo; dòng 11 (kỳ hạn) và 12 (chỉ tiêu 60) khác đề xuất | — | E28, E29, H30, E36, E37, R36, H18, R21, R48, R16, R40 |
| Đã trả lời | Issue #70: 5d xét cùng chiều và tài khoản con | — | E33, R43 |
| Đã trả lời | Issue #71: cột và ô ở 4.11; nghiệp vụ không có dòng tiền thì không có ô | — | E46, E47, E48, E56 |
| Đã trả lời | Issue #72: dòng gắn, dòng nối không chặn ngừng dùng tài khoản | — | E51, R55, E53, E54 |
| Đã trả lời | Issue #73: QT-26 đúng 7 số hiệu, 333 thêm hai cách; kỳ hạn cho 11 tài khoản và tài khoản con, Tương đương tiền cho 1281 và con | — | E04, E08, E09, E10, E12, E55, R08, R16 |
| Đã trả lời | Issue #74: làm theo đặc tả; cột Người sửa gần nhất hiện họ tên và thời điểm | — | H21, H27 |
| Đã trả lời | Issue #69 dòng 13 đến 20: câu khi thiếu Tài khoản, Cách lấy số, Dấu, Kỳ hạn và khi nhiều ô trống; tài khoản riêng, tài khoản Ngừng dùng ở dòng gắn; đối ứng ở B01; cách Theo chỉ tiêu lưu chuyển tiền gửi thẳng | — | R02, R01, R03, R56, R14, R15, R57, E52, E53, R11, R18 |
| Đã trả lời | Issue #69 dòng 21 đến 23: tài khoản đối ứng, nghiệp vụ mẫu Ngừng dùng ở dòng nối | — | R38, R44, E54 |
| Câu hỏi mở | Không có | — | — |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | QT-24 a, b, d, e | DB: database đã có 195 tài khoản và 56 nghiệp vụ mẫu nạp sẵn; chạy các migration của story | report_lines có 174 dòng (B01 126, B02 21, B03 27), khớp từng dòng với tệp nap-san-mau-bao-cao.csv; 39 dòng tổng đều có công thức, 16 chỉ tiêu Ghi âm; ở B01 các chỉ tiêu 100, 200, 280, 300, 400, 440 không có cấp trên, 110 dưới 100, 111 dưới 110; B02, B03 không dòng nào có cấp trên | PASS | |
| H02 | QT-24 c, QT-91 b, #63, #77 | DB: như dòng trên | report_line_accounts có 155 dòng đều bật cờ nạp sẵn (B01 111, B02 23, B03 21), khớp từng dòng với tệp nap-san-dong-gan-chi-tieu.csv; 3382, 3383, 3384, 3386 có dòng ở chỉ tiêu 135 của B01 (Tổng dư Nợ từng tài khoản chi tiết) và ở chỉ tiêu 320 (Tổng dư Có từng tài khoản chi tiết); 21 dòng B03 không có tài khoản và mang cách lấy số Theo chỉ tiêu lưu chuyển tiền; 28 chỉ tiêu của QT-24 c và chỉ tiêu 60 của B03 không có dòng nào | PASS | |
| H03 | QT-90 e, Bảng 4.19b | DB: như dòng trên | cash_flow_mappings có 84 dòng đều bật cờ nạp sẵn, khớp từng dòng với Bảng 4.19b (32 Tiền vào, 52 Tiền ra); 6 dòng Không tính; dòng Tiền vào, 515 thứ hai trỏ NV051 và chỉ tiêu 26; chưa dòng nào có người sửa | PASS | |
| H04 | 2.3 dòng 16 | KTT ở HL mở trang Danh mục | Có mục "Chỉ tiêu báo cáo" và "Nối lưu chuyển tiền"; bấm mở đúng màn, đường dẫn "Danh mục › Chỉ tiêu báo cáo" và "Danh mục › Nối lưu chuyển tiền" | PASS | artifacts/H04-buoc-1-trang-danh-muc.png, artifacts/H04-buoc-2-duong-dan.png |
| H05 | 4.5 bước 1, 2, kiểm thêm 4 | KTT mở Chỉ tiêu báo cáo, chọn mẫu B01 | Cây 126 chỉ tiêu theo thứ tự hiển thị, cột mã số, tên, dòng tổng, công thức, ghi âm, số dòng tài khoản đã gắn; 110 và 120 nằm dưới 100, 111 và 112 nằm dưới 110; chỉ tiêu 111 ghi 3 dòng; không có nút thêm, sửa, xóa chỉ tiêu | PASS | artifacts/H05-buoc-1-cay-b01.png |
| H06 | 4.5 kiểm thêm 3, 4, QT-24 d | KTT chọn mẫu B02, rồi xem chỉ tiêu 122 ở B01 | B02 là danh sách phẳng 21 chỉ tiêu, không chỉ tiêu nào nằm dưới chỉ tiêu khác; chỉ tiêu 10 là dòng tổng với công thức 01 - 02; chỉ tiêu 122 của B01 có đánh dấu Ghi âm | PASS | artifacts/H06-buoc-1-b02-phang.png |
| H07 | 4.5 bước 3, kiểm thêm 3 | KTT bấm chỉ tiêu 01 của B02 | Hai dòng gắn nạp sẵn: 511, Phát sinh Có không kể kết chuyển, Cộng; 511, Phát sinh Nợ không kể kết chuyển, Trừ; cả hai Kỳ hạn Không tách; cột số dòng ghi 2; có nút Thêm dòng và Sửa | PASS | artifacts/H07-buoc-1-dong-gan-511.png |
| H08 | 4.5 quy tắc hiển thị, kiểm thêm 2, QT-91 b, e | KTT chọn mẫu B03, bấm chỉ tiêu 01 rồi 02 | Danh sách phẳng 27 chỉ tiêu; phía trên bảng có đường dẫn "Bảng nối chỉ tiêu lưu chuyển tiền"; mỗi chỉ tiêu có đúng một dòng: Tài khoản "111; 112; 113", Theo chỉ tiêu lưu chuyển tiền trên dòng tiền, Dấu Cộng, Kỳ hạn Không tách; không có nút Sửa, Xóa, Thêm dòng; cột số dòng ghi 1 | PASS | artifacts/H08-buoc-1-b03-chi-tieu-02.png |
| H09 | QT-91 c, #63 | KTT bấm chỉ tiêu 60 của B03 | Không có dòng gắn, không có nút Thêm dòng; hiện đúng câu của QT-91 c; cột số dòng ghi 0 | PASS | artifacts/H09-buoc-1-chi-tieu-60.png |
| H10 | 4.5 bước 3 | KTT bấm chỉ tiêu 134 của B01 (chưa có dòng gắn) | Hiện đúng câu của bước 3 gồm cả "Bấm Thêm dòng để gắn"; có nút Thêm dòng | PASS | artifacts/H10-buoc-1-chua-co-dong-gan.png |
| H11 | QT-24 d | KTT bấm chỉ tiêu 110 của B01 (dòng tổng) | Công thức 111 + 112 chỉ xem; không có nút Thêm dòng, không có câu "Bấm Thêm dòng để gắn" | PASS | artifacts/H11-buoc-1-dong-tong.png |
| H12 | 4.5 bước 2 | KTT ở B01 tìm "134", rồi tìm "phai thu" (không dấu) | Lần đầu ra chỉ tiêu 134 kèm các chỉ tiêu cấp trên của nó; lần sau ra mọi chỉ tiêu có tên chứa "phải thu" kèm cấp trên, không phân biệt dấu và hoa thường | PASS | artifacts/H12-buoc-1-tim-134.png, artifacts/H12-buoc-2-tim-khong-dau.png |
| H13 | 4.5 bước 2 | KTT ở B01 lần lượt bật lọc chưa có dòng gắn, dòng tổng, ghi âm; rồi bỏ lọc | Chưa có dòng gắn: đúng 25 chỉ tiêu B01 của QT-24 c (kèm cấp trên để giữ cây); dòng tổng: 28 chỉ tiêu; ghi âm: 16 chỉ tiêu; mặc định và sau khi bỏ lọc hiện đủ 126 | PASS | artifacts/H13-buoc-1-loc-chua-co-dong-gan.png, artifacts/H13-buoc-2-loc-ghi-am.png |
| H14 | 4.5 bước 4, 5 | KTT ở chỉ tiêu 134 của B01 bấm Thêm dòng; chọn 131, Tổng dư Nợ chi tiết theo đối tác, Cộng, Ngắn hạn; Lưu | Ô Chỉ tiêu chỉ xem, ghi mẫu, mã số và tên; lưu được; hiện đúng câu Đã thêm của bước 5; hộp thoại đóng, màn hình ở lại danh sách dòng gắn của 134, cột số dòng từ 0 lên 1; nhật ký có dòng thêm kèm giá trị | PASS | artifacts/H14-buoc-1-bieu-mau.png, artifacts/H14-buoc-2-da-them.png |
| H15 | Bảng 4.5 dòng 4 | KTT ở chỉ tiêu 21 của B02 bấm Thêm dòng; chọn 711, Phát sinh Có, Tài khoản đối ứng 911, Cộng; Lưu | Ô Tài khoản đối ứng hiện khi chọn cách phát sinh; lưu được, dòng hiện đối ứng 911; câu Đã thêm nêu 711, chỉ tiêu 21, B02 | PASS | artifacts/H15-buoc-1-doi-ung.png, artifacts/H15-buoc-2-da-them.png |
| H16 | 4.5 bước 6 | KTT bấm Sửa ở dòng G1, đổi Dấu sang Trừ, Lưu | Hiện đúng câu Đã lưu của bước 6; dòng hiện Trừ; nhật ký có giá trị trước Cộng và sau Trừ | PASS | artifacts/H16-buoc-1-da-luu.png |
| H17 | QT-24 c | KTT bấm Sửa ở dòng nạp sẵn 511, Phát sinh Có không kể kết chuyển của B02 chỉ tiêu 01; đổi sang Phát sinh Có; Lưu | Lưu được, câu Đã lưu; dòng vẫn là dòng nạp sẵn (xóa vẫn bị chặn như 6a) | PASS | artifacts/H17-buoc-1-da-luu.png |
| H18 | 4.5 bước 6, #69 | KTT bấm Xóa ở dòng G1, đồng ý ở hộp hỏi | Hộp ghi đúng câu hỏi của bước 6, nút "Xóa" tô đỏ và nút "Không"; xong hiện đúng câu Đã xóa; dòng mất khỏi database; cột số dòng giảm 1; nhật ký ghi lệnh xóa kèm giá trị trước | PASS | artifacts/H18-buoc-1-hop-hoi.png, artifacts/H18-buoc-2-da-xoa.png |
| H19 | QT-01 a, QT-24 c | KTT ở MD thêm một dòng gắn vào chỉ tiêu 151 của B01; chuyển sang HL mở chỉ tiêu 151 | Ở HL thấy đúng dòng vừa thêm | PASS | artifacts/H19-buoc-1-o-hoan-long.png |
| H20 | 4.5 kiểm thêm 1 | QL mở chỉ tiêu 134 của B01 (đang có G1) | Xem được dòng gắn; không có nút Thêm dòng, Sửa, Xóa | PASS | artifacts/H20-buoc-1-chi-xem.png |
| H21 | 4.19 bước 1 | KTT mở Danh mục › Nối lưu chuyển tiền | Bảng sắp theo chiều rồi theo chỉ tiêu; cột chiều, tài khoản đối ứng, nghiệp vụ mẫu, chỉ tiêu, nhãn Nạp sẵn hoặc Tự thêm, người sửa gần nhất và thời điểm sửa; dòng nạp sẵn chưa ai sửa để trống cột người sửa; có nút Thử tra, Thêm dòng, Sửa trên mỗi dòng; dòng nạp sẵn không có nút Xóa | PASS | artifacts/H21-buoc-1-bang-noi.png |
| H22 | 4.19 bước 2 | KTT lần lượt lọc Chiều Tiền vào; lọc Chỉ tiêu 02; lọc Chỉ tiêu Không tính; tìm "642" | Tiền vào: 32 dòng; chỉ tiêu 02: 13 dòng; Không tính: 6 dòng; tìm "642": ba dòng 642, 6421, 6425 | PASS | artifacts/H22-buoc-1-loc-tien-vao.png, artifacts/H22-buoc-2-tim-642.png |
| H23 | 4.19 điều kiện kích hoạt | KTT ở mẫu B03 bấm đường dẫn "Bảng nối chỉ tiêu lưu chuyển tiền" | Mở màn Nối lưu chuyển tiền | PASS | artifacts/H23-buoc-1-duong-dan-b03.png |
| H24 | 4.19 bước 3, kiểm thêm 1 | QL mở bảng nối, bấm Thử tra, chọn Tiền ra, 331, bấm Xem chỉ tiêu | Kết quả 02 kèm dòng nối đã khớp (Tiền ra, 331, Nạp sẵn); QL không có nút Thêm dòng, Sửa, Xóa | PASS | artifacts/H24-buoc-1-thu-tra-331.png |
| H25 | 4.19 kiểm thêm 3, QT-90 d | Thử tra Tiền vào, 515, NV051; rồi Tiền vào, 515, không có nghiệp vụ mẫu | Lần đầu ra 26, dòng khớp có NV051; lần sau ra 27 | PASS | artifacts/H25-buoc-1-nv051.png, artifacts/H25-buoc-2-khong-nghiep-vu.png |
| H26 | 4.19 kiểm thêm 4, QT-90 d | Thử tra Tiền ra, 6421; rồi Tiền ra, 6427 | 6421 ra 03 theo dòng 6421; 6427 ra 02 theo dòng 642 | PASS | artifacts/H26-buoc-1-6421.png, artifacts/H26-buoc-2-6427.png |
| H27 | 4.19 bước 4, 5, kiểm thêm 5 | KTT ở MD bấm Thêm dòng; chọn Tiền ra, 331, NV060, chỉ tiêu 21; Lưu; rồi chuyển sang HL | Lưu với nhãn Tự thêm; hiện đúng câu Đã thêm của bước 5; hộp thoại đóng, dòng mới được chọn sẵn; cột người sửa gần nhất ghi họ tên KTT và thời điểm theo dạng "{họ tên} · dd/MM/yyyy HH:mm" (#74); nhật ký có dòng thêm; ở HL cũng thấy dòng này | PASS | artifacts/H27-buoc-1-bieu-mau.png, artifacts/H27-buoc-2-da-them.png, artifacts/H27-buoc-3-o-hoan-long.png |
| H28 | 4.19 kiểm thêm 6 | Đã có N1; thử tra Tiền ra, 331, NV060; rồi Tiền ra, 331, không có nghiệp vụ mẫu | Lần đầu ra 21 theo dòng có NV060; lần sau ra 02 | PASS | artifacts/H28-buoc-1-nv060.png, artifacts/H28-buoc-2-khong-nghiep-vu.png |
| H29 | 4.19 bước 6 | KTT bấm Sửa ở dòng nạp sẵn Tiền ra, 331; đổi chỉ tiêu sang 07; Lưu | Chỉ ô Chỉ tiêu sửa được, ba ô kia chỉ xem; hiện đúng câu Đã đổi của bước 6; dòng vẫn nhãn Nạp sẵn; người sửa gần nhất là KTT; nhật ký có giá trị trước 02 và sau 07 | PASS | artifacts/H29-buoc-1-khoa-ba-o.png, artifacts/H29-buoc-2-da-doi.png |
| H30 | 4.19 bước 6, #69 | KTT bấm Sửa ở N1; mọi ô đều mở; đổi chỉ tiêu sang 07; Lưu | Lưu được; câu Đã đổi nêu Tiền ra, 331, NV060 và chỉ tiêu 07 (#69 dòng 3) | PASS | artifacts/H30-buoc-1-bieu-mau.png, artifacts/H30-buoc-2-da-doi.png |
| H31 | 4.19 bước 7, QT-93 b, d | KTT bấm Xóa ở N1, bấm Xóa dòng ở hộp hỏi | Hộp ghi đúng câu hỏi của bước 7, nút "Xóa dòng" tô đỏ và nút "Không"; xong hiện đúng câu Đã xóa; dòng mất khỏi database; dòng liền trên được chọn sẵn; nhật ký ghi lệnh xóa kèm giá trị trước | PASS | artifacts/H31-buoc-1-hop-hoi.png, artifacts/H31-buoc-2-da-xoa.png |
| H32 | 4.19 kiểm thêm 2, QT-90 f, g | KTT ghi sổ bút toán Nợ 331 / Có 1121 20.000.000 đ ở HL; đổi dòng Tiền ra, 331 sang 07; ghi sổ một bút toán trả nợ khác | Dòng tiền của bút toán đầu mang 02 và giữ 02 sau khi đổi bảng; dòng tiền của bút toán sau mang 07; nhật ký có dòng đổi bảng nối | PASS | |
| H33 | 4.11 bước 1, #55 | KTT mở Danh mục › Nghiệp vụ mẫu | Có cột Chỉ tiêu lưu chuyển tiền: NV005 hiện 03, NV051 hiện 26 (mã và tên chỉ tiêu); NV001 (không có dòng ghi vào tài khoản tiền) để trống | PASS | artifacts/H33-buoc-1-cot-chi-tieu.png |
| H34 | Bảng 4.11a dòng 7 | KTT bấm mã NV051 mở chi tiết, rồi bấm Sửa | Chi tiết và biểu mẫu đều có ô Chỉ tiêu lưu chuyển tiền chỉ xem, hiện một dòng 26 kèm tên chỉ tiêu (hai dòng tiền của NV051 cùng ra 26) | PASS | artifacts/H34-buoc-1-chi-tiet.png, artifacts/H34-buoc-2-bieu-mau.png |
| H35 | Bảng 4.11a dòng 7, QT-90 d | Chưa có N1: xem NV060; KTT thêm N1 (Tiền ra, 331, NV060, 21); xem lại NV060; xóa N1; xem lại | Lần lượt hiện 02, rồi 21, rồi lại 02 | PASS | artifacts/H35-buoc-1-02.png, artifacts/H35-buoc-2-21.png, artifacts/H35-buoc-3-02.png |
| E01 | QT-24, QT-90 e | DB: sau khi nạp, đổi chỉ tiêu của một dòng nối và cách lấy số của một dòng gắn nạp sẵn; chạy lại SQL của các migration nạp sẵn | Không thêm dòng nào (vẫn 174, 155, 84); hai dòng đã sửa giữ giá trị người dùng đã đổi | PASS | |
| E02 | QT-24 c, QT-90 e | DB: trước khi chạy migration của story, xóa tài khoản dùng chung 419 (chưa dùng) | Migration chạy xong không lỗi; dòng nối và dòng gắn trỏ tới 419 bị bỏ qua (còn 83 dòng nối, 154 dòng gắn), mọi dòng khác được nạp đủ; migration in WARNING liệt kê từng dòng bị bỏ qua kèm số hiệu 419 để người triển khai biết | PASS | |
| E03 | chốt 23/12/2026 | DB: ghi thẳng một dòng gắn không có tài khoản với cách lấy số Dư Nợ; ghi thẳng một dòng có tài khoản với cách Theo chỉ tiêu lưu chuyển tiền | Database từ chối cả hai dòng | PASS | |
| E04 | QT-25, QT-26, 5d, #73 | DB: đưa từng dòng trong 134 dòng nạp sẵn của B01, B02 qua đúng các kiểm của lệnh thêm dòng gắn | Cả 134 dòng đều hợp lệ theo quy tắc đang dùng (QT-26 và kỳ hạn theo trả lời #73) | PASS | |
| E05 | 4.5 bước 2, QT-93 j | KTT ở B01 tìm "111"; tìm "TIỀN" (chữ hoa); tìm "zzz" | "111" ra chỉ tiêu 111 kèm 110 và 100; "TIỀN" ra như "tiền"; "zzz" không ra chỉ tiêu nào, hiện câu không tìm thấy của QT-93 j | PASS | artifacts/E05-buoc-1-tim-111.png, artifacts/E05-buoc-2-khong-tim-thay.png |
| E06 | 4.5 bước 2, QT-91 c | KTT bật lọc chưa có dòng gắn ở B02, rồi ở B03 | B02 ra ba chỉ tiêu 21, 70, 71; B03 không ra chỉ tiêu nào (chỉ tiêu 60 không ra), hiện trạng thái trống | PASS | artifacts/E06-buoc-1-b02.png, artifacts/E06-buoc-2-b03-trong.png |
| E07 | 4.5 bước 2, 5 | KTT thêm G1 vào chỉ tiêu 134 rồi bật lọc chưa có dòng gắn ở B01 | Không còn chỉ tiêu 134 trong kết quả (còn 24 chỉ tiêu) | PASS | artifacts/E07-buoc-1-khong-con-134.png |
| E08 | QT-26 b, c, #73 | KTT mở Thêm dòng ở B01, lần lượt chọn tài khoản 131, 111, 333, 3387 và xem ô Cách lấy số | 131: đúng 10 cách của QT-26 b; 111: 17 cách, không có Theo chỉ tiêu lưu chuyển tiền; 333: 10 cách của QT-26 b và hai cách từng tài khoản chi tiết; 3387: 17 cách như tài khoản thường | PASS | artifacts/E08-buoc-1-131.png, artifacts/E08-buoc-2-333.png |
| E09 | QT-26, #73 | KTT thêm dòng 333, Tổng dư Nợ từng tài khoản chi tiết vào chỉ tiêu 153 của B01; thêm dòng 3387, Dư Có vào chỉ tiêu 336 | Cả hai dòng lưu được | PASS | artifacts/E09-buoc-1-333.png, artifacts/E09-buoc-2-3387.png |
| E10 | QT-24 c, #73 | KTT mở Sửa dòng nạp sẵn của B01 chỉ tiêu 163 (333, Tổng dư Nợ từng tài khoản chi tiết), không đổi gì, Lưu; làm lại với chỉ tiêu 319 (3387, Dư Có) | Ô Cách lấy số hiện đúng giá trị đang lưu; cả hai lần lưu được | PASS | artifacts/E10-buoc-1-163.png, artifacts/E10-buoc-2-319.png |
| E11 | 4.5 quy tắc hiển thị, Bảng 4.5 dòng 4 | KTT mở Thêm dòng ở B01 chọn Phát sinh Nợ; ở B02 chọn Dư Nợ; ở B02 chọn Phát sinh Có, chọn đối ứng 911 rồi đổi sang Dư Có và Lưu | B01: không có ô Tài khoản đối ứng; B02 với Dư Nợ: không có ô; lần cuối ô biến mất khi đổi cách lấy số, dòng lưu không có tài khoản đối ứng | PASS | artifacts/E11-buoc-1-b01-khong-co-o.png, artifacts/E11-buoc-2-da-luu.png |
| E12 | Bảng 4.5 dòng 6, #73 | KTT mở Thêm dòng, lần lượt chọn tài khoản 111, 131, 1281, 3411 và xem ô Kỳ hạn | 111: chỉ có Không tách; 131: Ngắn hạn, Dài hạn, Không tách; 1281: thêm Tương đương tiền; 3411 (con của 341): như 131 | PASS | artifacts/E12-buoc-1-1281.png |
| E13 | QT-25 | KTT ở chỉ tiêu 131 của B01 (đã có dòng nạp sẵn 131, Tổng dư Nợ chi tiết theo đối tác, Ngắn hạn) thêm dòng giống hệt nhưng Kỳ hạn Dài hạn | Lưu được: khác kỳ hạn thì không trùng | PASS | artifacts/E13-buoc-1-khac-ky-han.png |
| E14 | QT-25 | KTT ở chỉ tiêu 24 của B02 (đã có dòng nạp sẵn 635, Phát sinh Nợ không kể kết chuyển, đối ứng 335) thêm dòng giống hệt nhưng đối ứng 911 | Lưu được: khác tài khoản đối ứng thì không trùng | PASS | artifacts/E14-buoc-1-khac-doi-ung.png |
| E15 | QT-25 | KTT mở Sửa G1, không đổi gì, Lưu | Lưu được, không báo trùng với chính nó | PASS | artifacts/E15-buoc-1-luu-khong-doi.png |
| E16 | QT-25, 5a | API: hai lệnh thêm cùng một dòng (cùng chỉ tiêu, tài khoản, cách lấy số, đối ứng, kỳ hạn) gửi cùng lúc | Đúng một lệnh lưu, lệnh kia nhận câu 5a; database có đúng một dòng | PASS | |
| E17 | 2.3 dòng 6, chốt 23/12/2026 | KT và KTT cùng mở Sửa G1; KT lưu Dấu Trừ, rồi KTT lưu Kỳ hạn Dài hạn; làm lại với KTT mở hai thẻ trình duyệt, lưu ở thẻ một rồi thẻ hai; API: hai lệnh sửa G1 cùng mốc thời điểm mở gửi cùng lúc | Lệnh sau không lưu, không ghi đè: dòng giữ giá trị của lệnh trước (Trừ, Ngắn hạn); màn hình hiện câu MSG-CHUNG-02 nêu dòng gắn, người đổi và thời điểm, hoặc MSG-CHUNG-03 khi chính mình đổi ở thẻ khác; hai lệnh cùng lúc thì đúng một lệnh lưu | PASS | artifacts/E17-buoc-1-bi-chan.png, artifacts/E17-buoc-2-hai-the.png |
| E18 | 4.5 bước 6, 2.3 dòng 6, chốt 23/12/2026 | KT đang mở Sửa G1 thì KTT xóa G1; KT bấm Lưu; làm lại: KTT mở hộp xóa G1, KT đổi G1, KTT bấm Xóa | Không lưu, không tạo lại dòng, hiện câu MSG-CHUNG-10 nêu người xóa và thời điểm; lần sau không xóa, hiện câu MSG-CHUNG-02 | PASS | artifacts/E18-buoc-1-dong-da-xoa.png, artifacts/E18-buoc-2-khong-xoa.png |
| E19 | QT-93 i, 2.3 dòng 8 | Ở hộp Thêm dòng của cả hai màn: chưa nhập gì bấm Esc; đã chọn một ô rồi bấm Hủy, chọn Ở lại; bấm Hủy lần nữa, chọn Vẫn rời đi | Chưa nhập: đóng ngay; đã nhập: hỏi đúng câu MSG-CHUNG-37; Ở lại giữ dữ liệu đã nhập; Vẫn rời đi đóng hộp, không lưu gì | PASS | artifacts/E19-buoc-1-hoi-dong-gan.png, artifacts/E19-buoc-2-hoi-dong-noi.png |
| E20 | QT-93 d, 2.3 dòng 8 | Ở hộp xóa dòng gắn và hộp xóa dòng nối: bấm Không; bấm Esc; nhấn Enter | Không và Esc đóng hộp, không xóa; Enter không xóa | PASS | artifacts/E20-buoc-1-hop-xoa-dong-gan.png, artifacts/E20-buoc-2-hop-xoa-dong-noi.png |
| E21 | 2.3 dòng 9 | KTT mở Thêm dòng nối ở HL, sang thẻ khác chuyển pháp nhân sang MD, quay lại bấm Lưu | Không lưu, hiện câu của 2.3 dòng 9 | PASS | artifacts/E21-buoc-1-da-chuyen-phap-nhan.png |
| E22 | FIN-01 QT-16.2 | KTT chuyển sang CY (ngừng hoạt động), mở hai màn, thử tra Tiền ra, 331 | Xem được cây, dòng gắn, bảng nối; thử tra ra 02; không có nút Thêm dòng, Sửa, Xóa ở cả hai màn | PASS | artifacts/E22-buoc-1-chi-tieu.png, artifacts/E22-buoc-2-bang-noi.png |
| E23 | 2.3 dòng 7 | KTT mở bảng nối không lọc; lọc Tiền ra; lọc Tiền vào; bấm tiêu đề cột Tài khoản đối ứng hai lần | Không lọc: 84 dòng, trang 1 có 50, trang 2 có 34; Tiền ra: 52 dòng, trang 2 có 2; Tiền vào: 32 dòng, một trang; bấm tiêu đề cột thì sắp tăng rồi giảm theo số hiệu | PASS | artifacts/E23-buoc-1-trang-2.png |
| E24 | QT-90 d, QT-92 a | Thử tra Tiền ra, 121; rồi Tiền vào, 111 | 121: Chưa phân loại, không có dòng khớp; 111: Không tính, dòng khớp Tiền vào, 111 | PASS | artifacts/E24-buoc-1-chua-phan-loai.png, artifacts/E24-buoc-2-khong-tinh.png |
| E25 | QT-90 a, d | Thử tra Tiền vào, 33311; rồi Tiền ra, 3388 | 33311 ra 01 theo dòng 3331 (dòng sâu hơn dòng 333 ra 06); 3388 ra 07 theo dòng 338 | PASS | artifacts/E25-buoc-1-33311.png, artifacts/E25-buoc-2-3388.png |
| E26 | QT-90 d | Đã có N1; thử tra Tiền ra, 331, NV012 | Ra 02 theo dòng không có nghiệp vụ mẫu (N1 chỉ áp cho NV060) | PASS | artifacts/E26-buoc-1-nv012.png |
| E27 | 4.19 bước 3 | Thử tra ba lần liên tiếp với đầu vào khác nhau | Số dòng nối, người sửa gần nhất và nhật ký không đổi | PASS | |
| E28 | 4.19 bước 5, #69 | KTT thêm dòng Tiền ra, 121, không có nghiệp vụ mẫu, chỉ tiêu 23; rồi thử tra Tiền ra, 121 | Lưu được; câu Đã thêm không có phần nghiệp vụ mẫu (#69 dòng 1); hộp xóa của dòng này cũng không nêu nghiệp vụ mẫu (#69 dòng 7); thử tra ra 23 | PASS | artifacts/E28-buoc-1-da-them.png, artifacts/E28-buoc-2-hop-xoa.png |
| E29 | QT-90 b, #69 | KTT thêm dòng Tiền vào, 121, chỉ tiêu Không tính | Lưu được; cột Chỉ tiêu ghi Không tính; câu Đã thêm theo #69 dòng 2 | PASS | artifacts/E29-buoc-1-khong-tinh.png |
| E30 | 4.19 quy tắc hiển thị, QT-04, QT-90 b | KTT mở Thêm dòng nối, xem ba ô chọn | Tài khoản đối ứng: có cả 642 lẫn 6421, không có 64171 (riêng) và 1368 (Ngừng dùng); Nghiệp vụ mẫu: có NV051, NV060, NV061, NV063, không có NV008 (không có dòng tiền) và NV062 (Ngừng dùng); Chỉ tiêu: đúng 22 lựa chọn (20 chỉ tiêu chi tiết, 61, Không tính), không có 20, 30, 40, 50, 60, 70 | PASS | artifacts/E30-buoc-1-o-chi-tieu.png |
| E31 | QT-90 c | Đã có N1 và dòng Tiền ra, 121; KTT thêm Tiền vào, 121, chỉ tiêu 24; thêm Tiền ra, 331, NV012, chỉ tiêu 21 | Cả hai lưu được: khác chiều, hoặc khác nghiệp vụ mẫu, thì không trùng | PASS | artifacts/E31-buoc-1-khac-chieu.png, artifacts/E31-buoc-2-khac-nghiep-vu.png |
| E32 | QT-90 c, 5a | API: hai lệnh thêm cùng dòng Tiền ra, 157, không có nghiệp vụ mẫu gửi cùng lúc | Đúng một lệnh lưu, lệnh kia nhận câu 5a; database có đúng một dòng | PASS | |
| E33 | 5d, #70 | KTT thêm dòng Tiền vào, 228, NV051, chỉ tiêu 26 | Lưu được: NV051 có dòng tiền vào đối ứng 2281 là tài khoản con của 228 | PASS | artifacts/E33-buoc-1-tai-khoan-cap-tren.png |
| E34 | 4.19 sơ đồ Kiểm tra và lưu | API: thêm dòng với tài khoản riêng 64171 và chỉ tiêu dòng tổng 20 | Không lưu, trả câu 5b (kiểm tài khoản riêng trước chỉ tiêu dòng tổng) | PASS | |
| E35 | 4.19 kiểm thêm 6 | KTT mở Thêm dòng nối, chọn đủ bốn ô, bấm Hủy rồi Vẫn rời đi | Không lưu gì, bảng vẫn như trước | PASS | artifacts/E35-buoc-1-khong-luu.png |
| E36 | 4.19 bước 6, #69 | KTT sửa dòng nạp sẵn Tiền vào, 711 sang Không tính | Lưu được; cột Chỉ tiêu ghi Không tính; câu Đã đổi theo #69 dòng 4 | PASS | artifacts/E36-buoc-1-khong-tinh.png |
| E37 | 4.19 bước 6, #69 | KTT sửa N1: đổi nghiệp vụ mẫu sang NV012, giữ chỉ tiêu 21 | Lưu được; câu Đã đổi ghi theo giá trị mới của dòng (#69 dòng 5) | PASS | artifacts/E37-buoc-1-doi-nghiep-vu.png |
| E38 | QT-90 c | KTT mở Sửa N1, không đổi gì, Lưu | Lưu được, không báo trùng với chính nó | PASS | artifacts/E38-buoc-1-khong-doi.png |
| E39 | 2.3 dòng 6 | KT và KTT cùng mở Sửa dòng Tiền ra, 331; KTT lưu 07; rồi KT lưu 03 | Lệnh của KT không lưu, hiện câu MSG-CHUNG-02 nêu dòng nối, người đổi và thời điểm; dòng vẫn 07 | PASS | artifacts/E39-buoc-1-ke-toan-bi-chan.png |
| E40 | 2.3 dòng 6 | KTT mở Sửa dòng Tiền ra, 331 ở hai thẻ trình duyệt; lưu ở thẻ một rồi lưu ở thẻ hai | Thẻ hai không lưu, hiện câu MSG-CHUNG-03 | PASS | artifacts/E40-buoc-1-the-hai.png |
| E41 | 2.3 dòng 6 | KT đang mở Sửa N1 thì KTT xóa N1; KT bấm Lưu | Không lưu, hiện câu MSG-CHUNG-10; dòng không được tạo lại | PASS | artifacts/E41-buoc-1-dong-da-xoa.png |
| E42 | 2.3 dòng 6 | API: hai lệnh sửa cùng một dòng nối, cùng mốc thời điểm mở, gửi cùng lúc | Đúng một lệnh lưu, lệnh kia bị từ chối như sửa cùng lúc | PASS | |
| E43 | QT-93 b | Đã có dòng tự thêm Tiền ra, 121; KTT tìm "121" (chỉ còn dòng này), xóa dòng | Xóa xong danh sách trống, hiện câu không có dòng nối phù hợp, không dòng nào được chọn | PASS | artifacts/E43-buoc-1-xoa-xong-trong.png |
| E44 | QT-90 d, f, 4.19 bước 7 | Đã có N1; KTT ghi sổ bút toán theo NV060 (Nợ 331 / Có 1121); xóa N1; ghi sổ một bút toán nữa theo NV060 | Dòng tiền của bút toán đầu mang 21 và giữ 21; dòng tiền của bút toán sau mang 02 theo dòng chung hơn | PASS | |
| E45 | QT-90 a, d | KTT ghi sổ bút toán Nợ 64171 / Có 1121 ở HL | Dòng tiền mang 02 theo dòng nạp sẵn 641; cùng đầu vào Tiền ra, 6417 ở thử tra cũng ra 02 | PASS | |
| E46 | Bảng 4.11a dòng 7, #71 | KTT xem NV061 (Nợ 6427 / Có 1121 và Nợ 6421 / Có 1121) ở danh sách và chi tiết | Cột và ô hiện hai dòng 02 và 03, mỗi chỉ tiêu một dòng kèm tên | PASS | artifacts/E46-buoc-1-danh-sach.png, artifacts/E46-buoc-2-chi-tiet.png |
| E47 | Bảng 4.11a dòng 7, #71 | KTT xem NV047 (chuyển tiền giữa hai tài khoản tiền) và NV063 (Nợ 121 / Có 1121) | NV047 hiện Không tính; NV063 hiện Chưa phân loại | PASS | artifacts/E47-buoc-1-khong-tinh.png, artifacts/E47-buoc-2-chua-phan-loai.png |
| E48 | Bảng 4.11a dòng 7, #71 | KTT mở Thêm nghiệp vụ mẫu, nhập dòng Nợ 6427 / Có 1121; đổi Nợ thành 6421; xóa dòng đó | Ô chỉ xem hiện 02, rồi 03 ngay khi đổi tài khoản; xóa dòng tiền thì ô không còn hiện; ô không gõ được | PASS | artifacts/E48-buoc-1-02.png, artifacts/E48-buoc-2-03.png |
| E49 | Bảng 4.11a dòng 7 | KTT lọc Trạng thái Ngừng dùng ở Nghiệp vụ mẫu, xem NV062 | NV062 vẫn hiện chỉ tiêu 02 | PASS | artifacts/E49-buoc-1-ngung-dung.png |
| E50 | Bảng 4.11a dòng 7, QT-90 d | KTT đổi dòng nạp sẵn Tiền ra, 331 sang 07 rồi mở Nghiệp vụ mẫu | NV012 (Nợ 331 / Có 112) hiện 07 thay cho 02 | PASS | artifacts/E50-buoc-1-nv012-07.png |
| E51 | 4.2 nhánh 1c, #72 | KTT ở Hệ thống tài khoản ngừng dùng tài khoản 419 (chưa có bút toán; đang có một dòng nối và một dòng gắn nạp sẵn) | Ngừng dùng được, không bị hai danh mục này chặn; dòng nối và dòng gắn của 419 còn nguyên; ô chọn tài khoản ở hai biểu mẫu không còn 419 | PASS | artifacts/E51-buoc-1-da-ngung-dung.png |
| E52 | 4.5 quy tắc hiển thị, QT-04, #69 dòng 18 | KTT mở Thêm dòng gắn ở một chỉ tiêu của B01, xem ô Tài khoản | Có tài khoản dùng chung Đang dùng ở mọi cấp (131, 1281, 3411); không có 64171 (riêng) và 1368 (Ngừng dùng) | PASS | artifacts/E52-buoc-1-o-tai-khoan.png |
| E53 | #69 dòng 18, #72 | KTT ngừng dùng tài khoản 419; mở Sửa dòng nạp sẵn của B01 chỉ tiêu 415 (419, Dư Nợ), đổi Dấu, Lưu | Ô Tài khoản vẫn hiện 419; lưu được, câu Đã lưu: dòng đã gắn từ trước không bị chặn vì tài khoản Ngừng dùng | PASS | artifacts/E53-buoc-1-bieu-mau.png, artifacts/E53-buoc-2-da-luu.png |
| E54 | 4.19 bước 6, #72, #69 dòng 23 | Tài khoản 419 đã Ngừng dùng; KTT sửa dòng nạp sẵn Tiền ra, 419 sang chỉ tiêu 36 | Lưu được, câu Đã đổi; dòng giữ tài khoản 419 | PASS | artifacts/E54-buoc-1-da-doi.png |
| E55 | Bảng 4.5 dòng 6, #73 | DB dựng tài khoản dùng chung 12811 dưới 1281; API: thêm dòng 12811, Dư Nợ, Tương đương tiền; thêm dòng 3411, Dư Có, Dài hạn | Cả hai lưu được: tài khoản con theo tài khoản cấp trên, Tương đương tiền dùng được cho con của 1281 | PASS | |
| E56 | Bảng 4.11a dòng 7, #71 | KTT mở chi tiết NV001 rồi bấm Sửa; trên biểu mẫu thêm dòng Nợ 6427 / Có 1121 | Chi tiết và biểu mẫu của NV001 không có ô Chỉ tiêu lưu chuyển tiền; thêm dòng tiền thì ô hiện ra với 02 | PASS | artifacts/E56-buoc-1-khong-co-o.png, artifacts/E56-buoc-2-hien-02.png |
| E57 | 2.3 dòng 6, chốt 23/12/2026 | KTT mở hộp xóa N1; KT đổi chỉ tiêu của N1 sang 07; KTT bấm Xóa dòng | Không xóa, hiện câu MSG-CHUNG-02 nêu dòng nối, người đổi và thời điểm; N1 còn với chỉ tiêu 07 | PASS | artifacts/E57-buoc-1-khong-xoa.png |
| R01 | 5c, #69 dòng 14 | KTT thêm dòng gắn, chọn tài khoản 111, bỏ trống Cách lấy số, Lưu | Không lưu, ô Cách lấy số đỏ, hiện câu 5c theo chữ "Chưa chọn Cách lấy số…" của #69 dòng 14; dữ liệu đã nhập còn trên biểu mẫu | PASS | artifacts/R01-buoc-1-thieu-cach-lay-so.png |
| R02 | 5c, #69 dòng 13 | KTT thêm dòng gắn, bỏ trống Tài khoản, Lưu | Không lưu, ô Tài khoản đỏ, hiện câu "Chưa chọn Tài khoản…" của #69 dòng 13 | PASS | artifacts/R02-buoc-1-thieu-tai-khoan.png |
| R03 | Bảng 4.5 dòng 5, 6, #69 dòng 15 | API: thêm dòng gắn thiếu Dấu; thêm dòng gắn thiếu Kỳ hạn | Không lưu cả hai; trả câu "Chưa chọn Dấu…" và câu "Chưa chọn Kỳ hạn…" của #69 dòng 15 | PASS | |
| R04 | 5b, QT-26 c | API: thêm dòng 131, Dư Nợ vào chỉ tiêu 134 của B01 | Không lưu, đúng câu 5b nêu tài khoản 131 | PASS | |
| R05 | 5b, QT-26 c | API: thêm dòng 131, Số dư thuần | Không lưu, câu 5b | PASS | |
| R06 | 5b, QT-26 c | API: thêm dòng 331, Dư Có đầu kỳ | Không lưu, câu 5b nêu 331 | PASS | |
| R07 | 5b, QT-26 c | API: thêm dòng 131, Tổng dư Nợ từng tài khoản chi tiết | Không lưu, câu 5b | PASS | |
| R08 | 5b, #73 | API: thêm dòng 333, Dư Có | Không lưu, câu 5b nêu 333 (333 chỉ được thêm hai cách từng tài khoản chi tiết) | PASS | |
| R09 | 5b | API: sửa G1 sang Dư Nợ | Không lưu, câu 5b; G1 giữ giá trị cũ | PASS | |
| R10 | 5d | API: thêm dòng 711, Dư Có, đối ứng 911 vào chỉ tiêu 21 của B02 | Không lưu, đúng câu 5d | PASS | |
| R11 | Bảng 4.5 dòng 4, #69 dòng 19 | API: thêm dòng 131, Phát sinh Nợ, đối ứng 911 vào một chỉ tiêu của B01 | Không lưu, trả câu tài khoản đối ứng chỉ dùng cho B02, B03 (#69 dòng 19) | PASS | |
| R12 | 5a, QT-25 | KTT ở chỉ tiêu 131 của B01 thêm dòng 131, Tổng dư Nợ chi tiết theo đối tác, Ngắn hạn, Dấu Trừ | Không lưu, đúng câu 5a (khác dấu vẫn là trùng) | PASS | artifacts/R12-buoc-1-cau-5a.png |
| R13 | 5a, QT-25 | Chỉ tiêu 134 có G1 và dòng tự thêm thứ hai (131, Tổng dư Có chi tiết theo đối tác, Ngắn hạn); KTT sửa dòng thứ hai thành Tổng dư Nợ chi tiết theo đối tác | Không lưu, câu 5a; dòng thứ hai giữ giá trị cũ | PASS | artifacts/R13-buoc-1-cau-5a.png |
| R14 | QT-04, #69 dòng 17 | API: thêm dòng gắn với tài khoản riêng 64171; thêm dòng ở B02 với tài khoản đối ứng 64171 | Không lưu cả hai; trả câu tài khoản riêng nêu 64171 và Hoàn Long (#69 dòng 17) | PASS | |
| R15 | QT-02 b, #69 dòng 18 | API: thêm dòng gắn với tài khoản 1368 (Ngừng dùng); với tài khoản không tồn tại | Không lưu cả hai; lệnh đầu trả câu tài khoản đã ngừng dùng nêu 1368 (#69 dòng 18); lệnh sau bị từ chối | PASS | |
| R16 | Bảng 4.5 dòng 6, #69 dòng 11, #73 | API: thêm dòng 111, Dư Nợ, Kỳ hạn Ngắn hạn; thêm dòng 131, Tổng dư Nợ chi tiết theo đối tác, Kỳ hạn Tương đương tiền | Không lưu cả hai; lệnh đầu trả câu tài khoản không tách kỳ hạn nêu 111, lệnh sau trả câu chỉ tài khoản 1281 chọn được Tương đương tiền (#69 dòng 11) | PASS | |
| R17 | Bảng 4.5 | API: cách lấy số "KHAC"; dấu "X"; kỳ hạn "X" | Từ chối từng lệnh, không lưu | PASS | |
| R18 | Bảng 4.5 dòng 3, QT-91 b, #69 dòng 20 | API: thêm dòng 111 với cách Theo chỉ tiêu lưu chuyển tiền trên dòng tiền vào một chỉ tiêu của B01; làm lại với một chỉ tiêu của B02 | Không lưu cả hai, trả câu cách lấy số này chỉ dùng cho B03 (#69 dòng 20) | PASS | |
| R19 | QT-24 a, QT-93 h | API: thêm dòng gắn vào chỉ tiêu 110 của B01 (dòng tổng) | Không lưu, câu QT-93 h | PASS | |
| R20 | QT-24 a, #63 | API: thêm dòng gắn vào chỉ tiêu 02 của B03; vào chỉ tiêu 60 của B03 | Không lưu cả hai, câu QT-93 h | PASS | |
| R21 | QT-91 e, #69 | API: sửa dòng nạp sẵn của chỉ tiêu 02 của B03; xóa dòng đó | Không sửa, không xóa, câu QT-93 h (#69 dòng 9) | PASS | |
| R22 | 6a, QT-24 c | KTT bấm Xóa ở dòng nạp sẵn 511 của B02 chỉ tiêu 01; API: xóa dòng đó | Không xóa ở cả hai đường, đúng câu 6a; dòng còn nguyên | PASS | artifacts/R22-buoc-1-cau-6a.png |
| R23 | QT-24 a | API: gửi lệnh thêm, sửa, xóa một chỉ tiêu | Không có lệnh nào được nhận; vẫn 174 chỉ tiêu, không đổi thuộc tính nào | PASS | |
| R24 | 4.5 bước 4, 6 | API: thêm dòng vào chỉ tiêu không tồn tại; sửa dòng gắn không tồn tại | Từ chối cả hai, không lưu | PASS | |
| R25 | QT-63 a, 2.3 dòng 14 | KT (Xem, Sửa) mở hai màn; API: thêm dòng gắn, xóa dòng gắn, thêm dòng nối, xóa dòng nối | Có nút Sửa, không có Thêm dòng và Xóa; bốn lệnh bị từ chối với câu không có quyền, không đổi gì | PASS | artifacts/R25-buoc-1-dong-gan.png, artifacts/R25-buoc-2-bang-noi.png |
| R26 | QT-63 b | NT (Xem, Tạo) mở hai màn, thêm một dòng gắn và một dòng nối; API: sửa, xóa hai dòng vừa thêm | Thêm được; không có nút Sửa, Xóa; bốn lệnh sửa, xóa bị từ chối | PASS | artifacts/R26-buoc-1-dong-gan.png, artifacts/R26-buoc-2-bang-noi.png |
| R27 | QT-63 a | API: QL (chỉ Xem) gửi mọi lệnh ghi của hai màn | Mọi lệnh bị từ chối, không đổi gì; lệnh thử tra vẫn chạy | PASS | |
| R28 | 2.3 dòng 16, 4.1 ngoại lệ 4b | NV0 mở trang Danh mục; mở thẳng URL hai màn; API: đọc chỉ tiêu, đọc bảng nối, thử tra | Không có hai mục; màn hình hiện câu MSG-CHUNG-01; ba lệnh đọc bị từ chối. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R28-buoc-1-danh-muc.png, artifacts/R28-buoc-2-khong-quyen.png |
| R29 | 4.19 ngoại lệ 1a, 4.1 ngoại lệ 4b | QT (vai trò Quản trị) mở thẳng URL màn Nối lưu chuyển tiền và màn Chỉ tiêu báo cáo | Không hiện bảng; hiện câu riêng cho vai trò Quản trị của 4.1 ngoại lệ 4b. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R29-buoc-1-quan-tri.png |
| R30 | FIN-01 QT-16 | API: KTT ở CY gửi lệnh thêm dòng gắn và thêm dòng nối | Từ chối cả hai, không lưu | PASS | |
| R31 | 2.3 dòng 7 | KTT nhập đủ biểu mẫu Thêm dòng nối, ngắt mạng, bấm Lưu | Hiện câu MSG-CHUNG-34; biểu mẫu giữ dữ liệu; nối mạng lại bấm Lưu thì lưu được một dòng | PASS | artifacts/R31-buoc-1-mat-mang.png, artifacts/R31-buoc-2-luu-lai.png |
| R32 | 3a, kiểm thêm 7 | KTT mở Thử tra, chưa chọn gì, bấm Xem chỉ tiêu | Không tra; ô Chiều đỏ; chỉ hiện câu 3a, không hiện câu 3b | PASS | artifacts/R32-buoc-1-thieu-chieu.png |
| R33 | 3b, kiểm thêm 7 | KTT chọn Tiền ra, để trống Tài khoản đối ứng, bấm Xem chỉ tiêu | Không tra; ô Tài khoản đối ứng đỏ; hiện câu 3b | PASS | artifacts/R33-buoc-1-thieu-tai-khoan.png |
| R34 | 4.19 bước 3 | API: thử tra với tài khoản không tồn tại; với chiều "X" | Từ chối cả hai | PASS | |
| R35 | 5a, QT-90 c | KTT thêm dòng Tiền ra, 331, không có nghiệp vụ mẫu, chỉ tiêu 07 | Không lưu, đúng câu 5a | PASS | artifacts/R35-buoc-1-cau-5a.png |
| R36 | 5a, #69 | KTT thêm dòng Tiền vào, 515, NV051, chỉ tiêu 27 | Không lưu, câu 5a nêu nghiệp vụ mẫu NV051 (#69 dòng 6) | PASS | artifacts/R36-buoc-1-cau-5a.png |
| R37 | 5b, QT-04 | API: thêm dòng nối với tài khoản đối ứng 64171 | Không lưu, đúng câu 5b nêu 64171 và Hoàn Long | PASS | |
| R38 | QT-02 b, #69 dòng 21 | API: thêm dòng nối với tài khoản 1368 (Ngừng dùng); với tài khoản không tồn tại | Không lưu cả hai; lệnh đầu trả câu tài khoản đã ngừng dùng nêu 1368 (#69 dòng 21); lệnh sau bị từ chối | PASS | |
| R39 | 5c, QT-90 b | API: thêm dòng nối với chỉ tiêu 20 | Không lưu, đúng câu 5c | PASS | |
| R40 | QT-90 b, #69 dòng 12 | API: thêm dòng nối với chỉ tiêu 60 | Không lưu, câu riêng "Chỉ tiêu 60 không nhận dòng nối…" của #69 dòng 12, không dùng câu 5c | PASS | |
| R41 | QT-90 b | API: thêm dòng nối với chỉ tiêu 111 của B01; với chỉ tiêu không tồn tại | Từ chối cả hai, không lưu | PASS | |
| R42 | 5d | API: thêm dòng Tiền ra, 331, NV008 | Không lưu, đúng câu 5d nêu NV008 và 331 | PASS | |
| R43 | 5d, #70 | KTT thêm dòng Tiền ra, 515, NV051, chỉ tiêu 07 | Không lưu, câu 5d: NV051 chỉ có dòng tiền vào đối ứng 515 | PASS | artifacts/R43-buoc-1-cau-5d.png |
| R44 | QT-02 b, #69 dòng 22 | API: thêm dòng nối với NV062 (Ngừng dùng); với nghiệp vụ mẫu không tồn tại | Không lưu cả hai; lệnh đầu trả câu nghiệp vụ mẫu đã ngừng dùng nêu NV062 (#69 dòng 22); lệnh sau bị từ chối | PASS | |
| R45 | 5e | KTT thêm dòng nối, chỉ chọn Tài khoản đối ứng 121, Lưu | Không lưu; ô Chiều và ô Chỉ tiêu cùng đỏ; chỉ hiện câu của ô Chiều | PASS | artifacts/R45-buoc-1-thieu-o.png |
| R46 | 5e | KTT thêm dòng nối, chọn Tiền ra và chỉ tiêu 07, bỏ trống Tài khoản đối ứng, Lưu | Không lưu; ô Tài khoản đối ứng đỏ; hiện câu của ô Tài khoản đối ứng | PASS | artifacts/R46-buoc-1-thieu-o.png |
| R47 | 5e | KTT thêm dòng nối, chọn Tiền ra và 121, bỏ trống Chỉ tiêu, Lưu | Không lưu; ô Chỉ tiêu đỏ; hiện câu của ô Chỉ tiêu theo bản fb1f16c | PASS | artifacts/R47-buoc-1-thieu-o.png |
| R48 | QT-90 e, QT-93 h, #69 | API: sửa dòng nạp sẵn Tiền ra, 331 đổi chiều; đổi tài khoản đối ứng; đổi nghiệp vụ mẫu | Không lưu cả ba, câu QT-93 h (#69 dòng 10); dòng giữ nguyên | PASS | |
| R49 | 5a | Đã có dòng tự thêm Tiền ra, 121; KTT sửa dòng đó thành Tiền ra, 331, không có nghiệp vụ mẫu | Không lưu, câu 5a; dòng giữ giá trị cũ | PASS | artifacts/R49-buoc-1-cau-5a.png |
| R50 | 5c | API: sửa dòng nạp sẵn Tiền ra, 331 sang chỉ tiêu 30 | Không lưu, câu 5c; dòng giữ 02 | PASS | |
| R51 | 7a, QT-90 e | API: xóa dòng nạp sẵn Tiền ra, 331 | Không xóa, đúng câu 7a; dòng còn nguyên | PASS | |
| R52 | QT-93 e, 2.3 dòng 6 | API: gửi lệnh xóa N1 hai lần liên tiếp | Lần đầu xóa; lần hai không lỗi hệ thống, trả câu MSG-CHUNG-10 | PASS | |
| R53 | 2.3 dòng 6 | API: sửa một dòng nối không gửi mốc thời điểm mở; gửi mốc sai định dạng | Từ chối cả hai, không lưu | PASS | |
| R54 | Bảng 4.11a dòng 7 | API: sửa NV060 gửi kèm một giá trị chỉ tiêu lưu chuyển tiền 21 | Giá trị gửi kèm không được lưu; NV060 vẫn hiện chỉ tiêu tra từ bảng nối | PASS | |
| R55 | 4.2 Xóa 3a, #72 | KTT ở Hệ thống tài khoản xóa tài khoản 419 (chưa có bút toán, đang có dòng nối và dòng gắn) | Không xóa, câu 3a | PASS | artifacts/R55-buoc-1-cau-3a.png |
| R56 | 5c, #69 dòng 16 | KTT thêm dòng gắn, bỏ trống cả Tài khoản và Cách lấy số, Lưu | Không lưu; hai ô cùng đỏ; chỉ hiện câu của ô Tài khoản, theo thứ tự Tài khoản, Cách lấy số, Dấu, Kỳ hạn (#69 dòng 16) | PASS | artifacts/R56-buoc-1-hai-o-do.png |
| R57 | #69 dòng 18 | API: sửa G1 đổi tài khoản sang 1368 (Ngừng dùng) | Không lưu, trả câu tài khoản đã ngừng dùng nêu 1368; G1 giữ tài khoản 131 | PASS | |
| R58 | 5d, 4.19 bước 6 | NV051 đã bỏ dòng Nợ 112 / Có 515; KTT sửa dòng nối nạp sẵn Tiền vào, 515, NV051 sang chỉ tiêu 27 (chiều, tài khoản, nghiệp vụ mẫu khóa) | Không lưu, kiểm như bước 5; ô Nghiệp vụ mẫu đỏ, hiện đúng câu 5d nêu NV051 và 515; dòng giữ chỉ tiêu cũ | PASS | artifacts/R58-buoc-1-cau-5d.png |
| R59 | Bảng 4.11a dòng 7 | KTT mở Sửa một nghiệp vụ mẫu có dòng tiền khi lệnh xem trước chỉ tiêu bị lỗi | Ô Chỉ tiêu lưu chuyển tiền vẫn còn và báo lỗi đọc, không hiện chỉ tiêu cũ; các ô khác vẫn sửa được | PASS | artifacts/R59-buoc-1-loi-doc.png |

## Ảnh chụp

- `artifacts/vai-tro-chi-tieu-chi-xem.png`: Trưởng bộ phận kinh doanh (chỉ quyền Xem) mở chỉ tiêu 134 của B01, không có nút Thêm dòng, Sửa, Xóa. So với `artifacts/H14-buoc-2-da-them.png` của Kế toán trưởng.
- `artifacts/vai-tro-bang-noi-chi-xem.png`: cùng người đó mở bảng nối, chỉ có nút Thử tra. So với `artifacts/H21-buoc-1-bang-noi.png` của Kế toán trưởng.
- Màn mặc định: `artifacts/H05-buoc-1-cay-b01.png`, `artifacts/H21-buoc-1-bang-noi.png`; trạng thái trống: `artifacts/E05-buoc-2-khong-tim-thay.png`, `artifacts/E43-buoc-1-xoa-xong-trong.png`; trạng thái lỗi: `artifacts/R31-buoc-1-mat-mang.png`, `artifacts/R59-buoc-1-loi-doc.png`.

## Ghi chú kết quả

- BA đổi tệp dòng gắn nạp sẵn từ 151 sang 155 dòng ngày 23/12/2026 (issue #77): chỉ tiêu 135 của B01 có thêm 4 dòng. Ảnh chụp ở lần chạy đầu có thể còn số dòng cũ của chỉ tiêu 135.
- Chạy ngày 23/12/2026 trên backend và frontend thật (Postgres, Redis, trình duyệt Chrome có giao diện, cửa sổ 1440 x 900), database nạp bằng migration. Case ghi "API", "DB" không có ảnh.
- E17, E18, E39, E41, E57: người thứ hai thao tác bằng lệnh gửi thẳng trong lúc người thứ nhất đang mở hộp trên trình duyệt. E40 dùng hai thẻ trình duyệt thật.
- E04: tài khoản 1368 ở trạng thái Đang dùng như lúc mới nạp (dữ liệu dựng của các case khác cho nó Ngừng dùng).
- E39, E41, E18: vai trò của người đổi chỉ hiện khi người đó giữ đúng một vai trò ở pháp nhân. Đây là quy tắc chung có sẵn (`change-actor.ts`), vì nhật ký không lưu vai trò lúc lưu.
- R59: màn hình gửi lại lệnh xem trước vài lần rồi mới báo lỗi, trong khoảng 7 giây đó ô còn hiện chỉ tiêu cũ.
- Chạy lại chiều 23/12/2026 sau khi BA đổi tệp dòng gắn thành 155 dòng (issue #77) và rebase lên develop có US-09: 57 case DB và API, cùng 17 case trình duyệt chính (H04 đến H08, H10, H13, H14, H16, H21, H22, H25, H26, H34, E46, E48, E53), đều PASS. Các case còn lại giữ kết quả lần chạy trước vì phần chúng kiểm không đổi.
