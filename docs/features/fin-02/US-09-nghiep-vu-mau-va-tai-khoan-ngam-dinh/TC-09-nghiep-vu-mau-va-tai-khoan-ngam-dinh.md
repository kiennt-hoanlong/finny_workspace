Last run: 2026-12-28 (báo mọi ô sai cùng lúc: case mới R71, R72; chạy lại E33, R53). Trước đó: 2026-12-28 (biểu mẫu báo đủ lỗi 28/12/2026: case mới H26, H27, E36, E37). Trước đó: 2026-12-28 (giữ dữ liệu đang nhập 28/12/2026: case mới E35). Trước đó: 2026-12-28 (sửa lỗi rà soát 28/12/2026: case mới H25). Trước đó: 2026-12-28 (sửa lỗi lẻ 28/12/2026: case mới R49, R50, E33, E34, R51, R52, R53, R54, R55, R56, R57, R58, R59, R60). Trước đó: 2026-12-23
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, đồng thời và phần gợi ý định khoản của FIN-13) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md 4.11, 4.12, QT-02, QT-04, QT-48 đến QT-50, QT-63, QT-85, QT-93, mục 2.3, 4.2 nhánh 1c và Xóa 3a (bản fe3109e, 22/12/2026; issue #59); sequences.md#21 -->
<!-- Giữ dữ liệu đang nhập (28/12/2026): thêm E35. Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 2.3 dòng 7, 8; docs/r0-fin-01.md bản 22596f2 mục 6 dòng 17, 19 c, 19 d, 19 f, 19 g; MSG-CHUNG-35, MSG-CHUNG-37; FIN-01 UC 4.1 bước 3 và 6a, UC 4.3 2a -->

Dữ liệu dựng sẵn: Hoàn Long (HL), Mindra (MD), Công ty X (CX) đang hoạt động, Công ty Y (CY) ngừng hoạt động. Kế toán trưởng (KTT: Xem, Tạo, Sửa, Xóa FIN-02 ở HL, MD, CY, không có vai trò ở CX); Kế toán (KT: Xem, Sửa ở HL); Người thêm (NT: Xem, Tạo ở HL); Quản lý (QL: chỉ Xem ở HL); Nhân viên (NV0: không có ô Xem FIN-02).
Nghiệp vụ mẫu: 56 nghiệp vụ nạp sẵn NV001 đến NV056; tự thêm NV060 (Đang dùng, chưa dùng, Nợ 6427 / Có 1121, từ khóa "thuê kho"), NV061 (Đang dùng, HL đã có bút toán dùng), NV062 (Ngừng dùng, Nợ 64271X / Có 1121 với 64271X là tài khoản dùng chung). Loại chứng từ PKT, PC, PT Đang dùng, TU Ngừng dùng. Hạng mục VP-THUE Đang dùng, VP-CU Ngừng dùng. Tài khoản riêng 64279 của HL, 11219 của MD.
Tài khoản ngầm định: D1 chung "PC, Tiền, Có 1111"; D2 riêng HL "trống loại chứng từ, Tiền, Có 1121"; D3 chung Ngừng dùng "PT, Tiền, Nợ 1112"; D4 riêng MD "PC, Tiền, Có 11219"; D5 riêng CX "PC, Phải trả, Có 331". Case ghi "API" kiểm bằng lệnh gửi thẳng. Câu báo ghi bằng mã nhánh của 4.11, 4.12, 4.2 hoặc mã MSG-CHUNG.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Nhánh biểu đồ | #21 nghiệp vụ mẫu thêm, sửa: 4d, 4e, 4a, 4b, 4c, hợp lệ | 6/6 | R01, R04, R05, R07, R08, H04, H05 |
| Nhánh biểu đồ | #21 xóa nghiệp vụ mẫu: 2a, 2b, xóa được (hỏi, đồng ý) | 3/3 | R19, R20, H09 |
| Nhánh biểu đồ | #21 tài khoản ngầm định thêm, sửa: 3b, 3a, hợp lệ | 3/3 | R30–R32, R33, H13, H15 |
| Nhánh biểu đồ | Ngừng dùng, dùng lại ở hai danh mục | 4/4 | H06, H07, H16, H17 |
| Phân vùng | Mã nghiệp vụ: hợp lệ, rỗng, trùng, trùng khác hoa thường, ký tự ngoài danh sách, có khoảng trắng | 6/6 | H04, R10, R05, R06, R12 |
| Phân vùng | Tên nghiệp vụ: có, rỗng, chỉ khoảng trắng | 3/3 | H04, R01, R02 |
| Phân vùng | Dòng định khoản: đủ hai tài khoản, thiếu Nợ, thiếu Có, không dòng nào, tài khoản riêng, tài khoản Ngừng dùng, tài khoản không tồn tại | 7/7 | H04, R08, R09, R07, R13, R14, R16 |
| Phân vùng | Số thứ tự dòng: tự đánh, không liên tục, trùng, 0, âm, không phải số | 6/6 | H04, E05, R04, R17 |
| Phân vùng | Cách tính số tiền: 7 giá trị, để trống, giá trị lạ | 3/3 | H04, E04, R18 |
| Phân vùng | Ô chọn loại chứng từ, hạng mục chi phí: Đang dùng, để trống, Ngừng dùng, Chưa kích hoạt | 4/4 | H04, E03, R15 |
| Phân vùng | Tài khoản ngầm định: vai trò dòng, bên, tài khoản có hoặc thiếu; loại chứng từ, loại nghiệp vụ có hoặc trống; giá trị enum lạ | 8/8 | H13, R30, R31, R32, E17, R38 |
| Biên | Mã 30, 31 ký tự; tên 255, 256; từ khóa và diễn giải 1.000, 1.001; số dòng 100, 101 | 8/8 | E01, R11, R03, E22, R29 |
| Biên | Mã kế tiếp: sau NV062, sau NV099, sau NV999, khi có mã không theo dạng NVxxx | 4/4 | H04, E02 |
| Biên | Danh sách 50, 51 dòng; lọc không ra dòng nào; một dòng | 4/4 | E12, E13, H10 |
| Bảng quyết định | Khóa mã khi sửa (issue #59): nạp sẵn, tự thêm đã dùng, tự thêm chưa dùng × giữ mã, đổi mã | 3/3 cột | H24, E31, R48 |
| Bảng quyết định | Xóa nghiệp vụ mẫu: nạp sẵn × tự thêm; có bút toán, có dòng nối, chưa dùng | 4/4 cột | R19, R20, R21, H09 |
| Bảng quyết định | QT-04 tài khoản ngầm định: phạm vi chung, riêng × tài khoản chung, riêng pháp nhân đó, riêng pháp nhân khác | 5/5 cột | H13, H14, E19, R34, R35 |
| Bảng quyết định | QT-50 a trùng: cùng bốn ô; NULL với NULL; khác phạm vi; khác loại nghiệp vụ; trùng dòng Ngừng dùng; sửa không đổi tổ hợp | 6/6 cột | R33, E17, E18, E18, E20, E21 |
| Bảng quyết định | 4.2 nhánh 1c và 3a: mục Đang dùng, Ngừng dùng × ngừng dùng, xóa tài khoản; mục của pháp nhân không có quyền Xem | 5/5 cột | H19, H20, E23, R44, R45, E24 |
| Trạng thái × thao tác | Nghiệp vụ mẫu Đang dùng, Ngừng dùng × Sửa, Ngừng dùng, Dùng lại, Xóa | 6/6 chuyển, 2/2 ô cấm | H05, H22, H06, H07, H09, E10, R28 |
| Trạng thái × thao tác | Tài khoản ngầm định Đang dùng, Ngừng dùng × Sửa, Ngừng dùng, Dùng lại, Xóa | 4/4 chuyển, 3/3 ô cấm | H15, H18, H16, H17, R28, R41 |
| Phân quyền | KTT, KT, NT, QL, NV0 × nút và lệnh của hai màn hình; pháp nhân ngừng hoạt động; dòng riêng của pháp nhân khác; đổi pháp nhân giữa chừng | 9/9 cột | H01, H12, R22–R26, R39, R40, R43, E28, E29 |
| Đồng thời | Hai lệnh thêm cùng mã; hai người sửa một nghiệp vụ; xóa cùng lúc bút toán dùng; hai lệnh ngừng dùng; hai lệnh thêm cùng tổ hợp tài khoản ngầm định; ngừng dùng tài khoản cùng lúc thêm nghiệp vụ dùng nó | 6/6 | E07, E08, E09, E10, E16, E25 |
| Phụ thuộc lỗi | Mất kết nối lúc lưu (không có phụ thuộc ngoài nào khác trên đường ghi) | 1/1 | R46 |
| Mốc thời gian | Không có | — | — |
| Danh sách | Nghiệp vụ mẫu: bốn bộ lọc, tìm bốn loại khóa, sắp theo mã, sắp theo cột; tài khoản ngầm định: bốn bộ lọc, thứ tự riêng rồi chung | 10/10 | H01, H10, H11, E12–E15, H12, E26, E27 |
| Quy ước 2.3 | Hủy, Esc, hộp xác nhận, lọc đổi theo trạng thái, chọn dòng sau khi xóa | 5/5 | E11, E30, H06, E14, H09 |
| Ngoài phạm vi | 4.12 bước 4, nhánh #21 "Phân hệ lập chứng từ hỏi tài khoản điền sẵn" (bốn bậc, 4a) | — | Release 0 chưa có phân hệ gọi, làm cùng phân hệ đó |
| Ngoài phạm vi | Bảng 4.11a dòng 7 Chỉ tiêu lưu chuyển tiền | — | Story 10 (UC 4.19) |
| Câu hỏi mở | Xóa dòng định khoản trên biểu mẫu | — | Issue #56, làm theo đề xuất (H21) |
| Câu hỏi mở | Tên dòng trong câu báo khi để trống loại chứng từ | — | Issue #57, làm theo đề xuất (E17) |
| Câu hỏi mở | Dùng lại mục trỏ tới tài khoản đã Ngừng dùng | — | Issue #58, làm theo đề xuất (E06) |
| Câu hỏi mở | Ô Mã có khóa khi sửa nghiệp vụ đã có | — | Issue #59, làm theo đề xuất (E03) |
| Phụ thuộc | Đọc lại các danh sách để chọn bị lỗi 500 lúc hộp đang mở (giữ dữ liệu đang nhập 28/12/2026) | 5/5 hộp | E35 |
| Rà soát 28/12/2026 | Dữ liệu cũ sau thao tác: tên loại chứng từ ở Tài khoản ngầm định và Nghiệp vụ mẫu sau khi đổi tên | 1/1 | H25 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | 4.11 bước 1 | KTT ở HL mở Danh mục › Nghiệp vụ mẫu | Danh sách sắp theo mã, lọc Trạng thái mặc định Đang dùng nên không có NV062; cột mã, tên, loại chứng từ, hạng mục chi phí, số dòng, nhãn Nạp sẵn hoặc Tự thêm, trạng thái; có nút Thêm nghiệp vụ mẫu, mỗi dòng có Ngừng dùng, Xóa (Sửa nằm ở chi tiết, H03) | PASS | artifacts/H01-buoc-1-danh-sach-nghiep-vu-mau.png |
| H02 | 2.3 dòng 16 | KTT mở trang Danh mục | Có mục "Nghiệp vụ mẫu" và "Tài khoản ngầm định", bấm mở đúng màn hình, đường dẫn "Danh mục › …" | PASS | artifacts/H02-buoc-1-trang-danh-muc.png |
| H03 | 4.11 bước 1 | KTT bấm mã NV002 | Mở chi tiết: phần chung Bảng 4.11a dòng 1 đến 6, ba dòng định khoản sắp theo số thứ tự, nút Sửa, Ngừng dùng, Xóa | PASS | artifacts/H03-buoc-1-chi-tiet-nv002.png |
| H04 | 4.11 bước 2 đến 4 | KTT bấm Thêm nghiệp vụ mẫu; mã điền sẵn NV063; nhập tên, loại chứng từ PC, hạng mục VP-THUE, diễn giải, từ khóa; Thêm dòng hai lần (số 1, 2 tự đánh), chọn Nợ, Có, cách tính Tiền hàng và Tiền thuế GTGT; Lưu | Lưu Đang dùng, nhãn Tự thêm; câu "Đã thêm nghiệp vụ mẫu NV063"; biểu mẫu đóng, dòng NV063 được chọn sẵn; ô tài khoản chỉ liệt kê tài khoản dùng chung Đang dùng; có dòng nhật ký thêm mới | PASS | artifacts/H04-buoc-3-bieu-mau-them.png, artifacts/H04-buoc-4-da-them-nv063.png |
| H05 | 4.11 bước 5 | KTT sửa nghiệp vụ nạp sẵn NV001: đổi tên, đổi tài khoản Có, thêm dòng 2; Lưu | Câu "Đã lưu nghiệp vụ mẫu NV001"; dữ liệu mới hiện ở chi tiết, vẫn nhãn Nạp sẵn và Đang dùng; nhật ký có giá trị trước và sau | PASS | artifacts/H05-buoc-1-da-luu-nv001.png, artifacts/H05-buoc-2-chi-tiet-sau-khi-sua.png |
| H06 | Ngừng dùng bước 1 | KTT bấm Ngừng dùng ở NV060, bấm Ngừng dùng ở hộp | Hộp ghi đúng câu của bước 1, hai nút Ngừng dùng và Không; xong hiện "Đã ngừng dùng nghiệp vụ mẫu NV060"; ô lọc Trạng thái chuyển sang Ngừng dùng, dòng NV060 hiện và được chọn sẵn | PASS | artifacts/H06-buoc-1-hop-ngung-dung.png, artifacts/H06-buoc-2-da-ngung-dung.png |
| H07 | Ngừng dùng bước 1 | KTT lọc Ngừng dùng, bấm Dùng lại ở NV062 | Không có hộp hỏi; NV062 về Đang dùng; câu "Đã dùng lại nghiệp vụ mẫu NV062"; ô lọc chuyển sang Đang dùng, dòng được chọn sẵn | PASS | artifacts/H07-buoc-1-da-dung-lai-nv062.png |
| H08 | QT-02 b, FIN-13 | KT lập bút toán ở HL với diễn giải "thuê kho tháng 1" trước và sau khi KTT ngừng dùng NV060, rồi sau khi dùng lại | Trước: gợi ý có NV060; sau khi ngừng dùng: không còn NV060; sau khi dùng lại: có lại | PASS | artifacts/H08-buoc-1-dang-dung-co-goi-y.png, artifacts/H08-buoc-2-ngung-dung-khong-goi-y.png, artifacts/H08-buoc-3-dung-lai-co-goi-y.png |
| H09 | Xóa bước 2 | KTT lọc Tự thêm, bấm Xóa ở NV060 (chưa dùng), bấm Xóa ở hộp | Hộp ghi đúng câu của bước 2, nút Xóa tô đỏ và Không; xong hiện "Đã xóa nghiệp vụ mẫu NV060"; dòng và các dòng định khoản của nó mất khỏi database; dòng liền trên được chọn; nhật ký ghi lệnh xóa | PASS | artifacts/H09-buoc-1-hop-xoa.png, artifacts/H09-buoc-2-da-xoa.png |
| H10 | 4.11 bước 1 | KTT lần lượt lọc Loại chứng từ PKT, Hạng mục VP-THUE, Tự thêm, rồi kết hợp Tự thêm với Trạng thái Tất cả | Mỗi lần chỉ hiện dòng khớp; kết hợp ra NV060, NV061, NV062; các ô lọc khác mặc định Tất cả | PASS | artifacts/H10-buoc-2-loc-ket-hop.png |
| H11 | 4.11 bước 1 | KTT tìm lần lượt "nv002", "tinh luong" (không dấu), "thuê kho" (từ khóa), "3383" (tài khoản Có), "6427" (tài khoản Nợ) | Mỗi lần ra đúng các nghiệp vụ có mã, tên, từ khóa, tài khoản Nợ hoặc Có khớp, không phân biệt dấu và hoa thường | PASS | artifacts/H11-buoc-2-tim-khong-dau.png |
| H12 | 4.12 bước 1 | KTT ở HL mở Danh mục › Tài khoản ngầm định | D2 (riêng HL) ở trên, rồi D1; không có D3 (Ngừng dùng), D4, D5 (pháp nhân khác); cột phạm vi, loại chứng từ, loại nghiệp vụ, vai trò dòng, bên, tài khoản, trạng thái; nút Thêm, Sửa, Ngừng dùng | PASS | artifacts/H12-buoc-1-danh-sach-tai-khoan-ngam-dinh.png |
| H13 | 4.12 bước 2, 3 | KTT bấm Thêm, giữ Phạm vi Dùng chung cả nhóm, chọn PT, Thu tiền khách hàng, Phải thu, Có, 131; Lưu | Lưu Đang dùng; câu "Đã thêm tài khoản ngầm định Phiếu thu, Phải thu, Có 131"; hộp đóng, dòng mới được chọn sẵn; ô tài khoản chỉ liệt kê tài khoản dùng chung; nhật ký có dòng thêm | PASS | artifacts/H13-buoc-2-bieu-mau-them.png, artifacts/H13-buoc-3-da-them.png |
| H14 | 4.12 bước 2 | KTT ở HL bấm Thêm, chọn Phạm vi Riêng | Ô Pháp nhân hiện ra, cố định Hoàn Long, không đổi được; ô tài khoản có thêm 64279 của HL, không có 11219 của MD; lưu với 64279 được; dòng nằm trong nhóm riêng HL | PASS | artifacts/H14-buoc-2-pham-vi-rieng.png, artifacts/H14-buoc-3-dong-rieng.png |
| H15 | 4.12 bước 6 | KTT bấm Sửa ở D1, mọi ô đều mở; đổi tài khoản sang 1112; Lưu | Câu "Đã lưu tài khoản ngầm định Phiếu chi, Tiền"; dòng hiện 1112; nhật ký có giá trị trước 1111 và sau 1112 | PASS | artifacts/H15-buoc-2-da-luu.png |
| H16 | 4.12 bước 5 | KTT bấm Ngừng dùng ở D1, bấm Ngừng dùng ở hộp | Hộp ghi đúng câu của bước 5; xong hiện "Đã ngừng dùng tài khoản ngầm định Phiếu chi, Tiền"; ô lọc chuyển sang Ngừng dùng, dòng có nhãn Ngừng dùng và nút Dùng lại; nhật ký ghi lệnh | PASS | artifacts/H16-buoc-1-hop-ngung-dung.png, artifacts/H16-buoc-2-da-ngung-dung.png |
| H17 | 4.12 bước 5 | KTT lọc Ngừng dùng, bấm Dùng lại ở D3 | Không hỏi; D3 về Đang dùng; câu "Đã dùng lại tài khoản ngầm định Phiếu thu, Tiền"; nhật ký ghi lệnh | PASS | artifacts/H17-buoc-1-da-dung-lai.png |
| H18 | 4.12 bước 6 | KTT sửa D3 đang Ngừng dùng: đổi Bên sang Có; Lưu | Lưu được, câu Đã lưu, D3 vẫn Ngừng dùng | PASS | artifacts/H18-buoc-1-sua-khi-ngung-dung.png |
| H19 | 4.2 nhánh 1c | KTT ở Hệ thống tài khoản bấm Ngừng dùng tài khoản 6427 (NV060 và nghiệp vụ nạp sẵn Đang dùng đang gắn) | Không đổi trạng thái; câu báo 1c nêu nghiệp vụ mẫu, kèm danh sách mã các nghiệp vụ | PASS | artifacts/H19-buoc-1-chan-ngung-dung-6427.png |
| H20 | 4.2 nhánh 1c | KTT bấm Ngừng dùng tài khoản 1111 (D1 Đang dùng đang gắn) | Không đổi trạng thái; câu báo 1c nêu tài khoản ngầm định "Phiếu chi, Tiền" | PASS | artifacts/H20-buoc-1-chan-ngung-dung-1111.png |
| H21 | Issue #56 | KTT sửa NV002 (ba dòng), xóa dòng 2 trên biểu mẫu, Lưu | Không hỏi xác nhận khi xóa dòng; lưu còn dòng 1 và 3, số thứ tự giữ nguyên | PASS | artifacts/H21-buoc-1-da-xoa-dong-2.png, artifacts/H21-buoc-2-chi-tiet-con-dong-1-va-3.png |
| H22 | QT-93 g | KTT lọc Ngừng dùng, sửa tên NV062, Lưu | Lưu được, câu Đã lưu, NV062 vẫn Ngừng dùng | PASS | artifacts/H22-buoc-1-sua-khi-ngung-dung.png |
| H23 | QT-48 b | Chạy migration nạp sẵn trên database trống, rồi chạy lại seed | 56 nghiệp vụ, 87 dòng định khoản, cờ nạp sẵn bật, Đang dùng; nghiệp vụ ghi Phiếu kế toán trỏ tới PKT; chạy lại không thêm dòng, không ghi đè nghiệp vụ người dùng đã sửa | PASS |  |
| E01 | Bảng 4.11a | Thêm nghiệp vụ với mã đúng 30 ký tự và tên đúng 255 ký tự | Lưu được | PASS | artifacts/E01-buoc-1-ma-30-ten-255.png |
| E02 | Bảng 4.11a dòng 1 | Mở Thêm khi mã lớn nhất là NV099, rồi NV999, rồi khi có thêm mã "TEST-1" | Mã điền sẵn NV100, NV1000; mã không theo dạng NVxxx không ảnh hưởng số kế tiếp | PASS | artifacts/E02-buoc-1-ma-nv100.png, artifacts/E02-buoc-2-ma-nv1000.png |
| E03 | Issue #59 | KTT sửa NV061 (đã có bút toán): đổi mã thành "NV-THUE_1.A", Lưu | Lưu được, bút toán cũ hiện mã mới; mã gồm chữ không dấu, số và - _ . được nhận | BYPASS | |
| E04 | Bảng 4.11b dòng 4 | Thêm nghiệp vụ, để trống Cách tính số tiền ở một dòng; để trống loại chứng từ, hạng mục, diễn giải, từ khóa | Lưu được; chi tiết hiện Tự nhập ở dòng đó; các ô trống hiện trống | PASS | artifacts/E04-buoc-1-chi-tiet-o-trong.png |
| E05 | QT-49 c | Thêm nghiệp vụ, sửa số thứ tự thành 1 và 5; mở lại, bấm Thêm dòng | Lưu được, chi tiết sắp 1 rồi 5; dòng mới tự đánh số 6 | PASS | artifacts/E05-buoc-2-dong-moi-so-6.png |
| E06 | Issue #58 | NV062 Ngừng dùng; KTT ngừng dùng tài khoản 64271X; rồi bấm Dùng lại ở NV062 | Ngừng dùng tài khoản được (mục gắn đã Ngừng dùng); NV062 dùng lại được; gợi ý định khoản FIN-13 không đưa NV062 vì có tài khoản Ngừng dùng | PASS | artifacts/E06-buoc-2-dung-lai-nv062.png |
| E07 | QT-48 a, đồng thời | API: hai lệnh thêm cùng mã NV070 gửi cùng lúc | Đúng một lệnh lưu; lệnh kia nhận câu 4a; database có một dòng NV070 | PASS |  |
| E08 | 2.3 dòng 6 | KTT và KT cùng mở sửa NV060; KT lưu trước; KTT bấm Lưu | Lệnh của KTT không lưu gì, hiện câu MSG-CHUNG-02 nêu nghiệp vụ mẫu NV060; dữ liệu của KT giữ nguyên | PASS | artifacts/E08-buoc-1-nguoi-khac-vua-sua.png |
| E09 | QT-02, đồng thời | API: xóa NV060 cùng lúc FIN-13 ghi bút toán dùng NV060 | Hoặc xóa xong và bút toán bị từ chối vì nghiệp vụ không còn, hoặc bút toán lưu và xóa nhận câu 2b; không có bút toán trỏ tới nghiệp vụ đã mất | PASS |  |
| E10 | QT-93 e | API: hai lệnh Ngừng dùng NV060 gửi cùng lúc; rồi gửi thêm một lệnh nữa | Trạng thái Ngừng dùng; nhật ký chỉ một dòng ngừng dùng; lệnh thừa không đổi gì và không báo lỗi hệ thống | PASS |  |
| E11 | QT-93 i, 2.3 dòng 8 | Mở Thêm nghiệp vụ mẫu, bấm Esc khi chưa nhập; mở lại, nhập tên rồi bấm Hủy, chọn Ở lại; bấm Hủy, chọn Vẫn rời đi | Chưa nhập: đóng ngay; đã nhập: hỏi MSG-CHUNG-37; Ở lại giữ dữ liệu; Vẫn rời đi đóng, không lưu. Làm lại ở hộp Thêm tài khoản ngầm định cho cùng kết quả | PASS | artifacts/E11-buoc-2-hoi-roi-di-da.png, artifacts/E11-buoc-2-hoi-roi-di-se.png |
| E12 | 2.3 dòng 7 | Danh sách nghiệp vụ mẫu lọc Tất cả với 59 dòng | Trang 1 có 50 dòng, trang 2 có 9 dòng; lọc còn đúng 50 dòng thì chỉ một trang | PASS | artifacts/E12-buoc-1-trang-1.png, artifacts/E12-buoc-2-dung-50-dong.png |
| E13 | 2.3 dòng 7 | Bấm tiêu đề cột Tên nghiệp vụ, rồi cột Trạng thái | Danh sách sắp theo cột vừa bấm, bấm lần nữa đảo chiều | PASS | artifacts/E13-buoc-1-sap-theo-ten.png |
| E14 | QT-93 a | KTT lọc Trạng thái Tất cả, ngừng dùng NV061 | Ô lọc giữ Tất cả vì dòng vẫn khớp; dòng NV061 được chọn sẵn, nhãn Ngừng dùng | PASS | artifacts/E14-buoc-1-loc-tat-ca-giu-nguyen.png |
| E15 | QT-02 b | NV061 đang ghi loại chứng từ PT và hạng mục VP-THUE; ngừng dùng PT và VP-THUE; mở danh sách và chi tiết NV061 | Vẫn hiện tên Phiếu thu và VP-THUE; ô chọn ở biểu mẫu Thêm không liệt kê hai mục đó | PASS | artifacts/E15-buoc-1-chi-tiet-giu-ten.png |
| E16 | QT-50 a, đồng thời | API: hai lệnh thêm dòng chung "PT, trống, Phải thu" gửi cùng lúc | Đúng một lệnh lưu; lệnh kia nhận câu 3a; database có một dòng | PASS |  |
| E17 | QT-50 a, issue #57 | KTT thêm dòng chung để trống loại chứng từ và loại nghiệp vụ, vai trò Thuế giá trị gia tăng đầu vào, Nợ 1331; rồi thêm lần nữa y hệt | Lần đầu lưu, câu "Đã thêm tài khoản ngầm định Mọi loại chứng từ, Thuế giá trị gia tăng đầu vào, Nợ 1331", danh sách hiện Mọi loại; lần hai câu 3a (hai ô trống tính là trùng) | PASS | artifacts/E17-buoc-1-da-them.png, artifacts/E17-buoc-2-trung-khi-de-trong.png |
| E18 | QT-50 a | KTT ở HL thêm dòng riêng HL "PC, trống, Tiền" (D1 chung cùng tổ hợp); rồi dòng chung "PC, Trả nhà cung cấp, Tiền" | Cả hai lưu được vì khác phạm vi, khác loại nghiệp vụ | PASS | artifacts/E18-buoc-2-hai-dong-khac-pham-vi.png |
| E19 | QT-04 | KTT ở HL thêm dòng riêng với tài khoản dùng chung 1121 | Lưu được | PASS | artifacts/E19-buoc-1-dong-rieng-tai-khoan-chung.png |
| E20 | QT-50 a | KTT thêm dòng chung "PT, trống, Tiền" khi D3 cùng tổ hợp đang Ngừng dùng | Không lưu, câu 3a | PASS | artifacts/E20-buoc-1-trung-dong-ngung-dung.png |
| E21 | 4.12 bước 6 | KTT sửa D1, không đổi tổ hợp, chỉ đổi Bên; Lưu | Lưu được, không báo trùng với chính nó | PASS | artifacts/E21-buoc-1-khong-bao-trung-voi-chinh-no.png |
| E22 | Giới hạn nội bộ | Thêm nghiệp vụ với từ khóa, diễn giải, diễn giải dòng đúng 1.000 ký tự và đúng 100 dòng định khoản | Lưu được | PASS |  |
| E23 | 4.2 nhánh 1c | KTT ngừng dùng một tài khoản chỉ gắn ở D3 (Ngừng dùng) và ở NV062 (Ngừng dùng) | Ngừng dùng được | PASS | artifacts/E23-buoc-1-ngung-dung-duoc.png |
| E24 | 4.2 nhánh 1c | KTT (không có quyền ở CX) ngừng dùng tài khoản 331 đang gắn ở D5 riêng CX | Không đổi trạng thái; câu báo và danh sách chỉ ghi số lượng "1 tài khoản ngầm định", không nêu tên dòng và pháp nhân | PASS | artifacts/E24-buoc-1-chi-ghi-so-luong.png |
| E25 | 4.2 nhánh 1c, đồng thời | API: ngừng dùng tài khoản 6428 (chưa gắn ở đâu) cùng lúc thêm nghiệp vụ mẫu có dòng Nợ 6428 | Không có kết quả "tài khoản Ngừng dùng mà nghiệp vụ Đang dùng vừa thêm trỏ tới": một trong hai lệnh bị từ chối | PASS |  |
| E26 | 4.12 bước 1 | KTT lần lượt lọc Phạm vi Riêng, Loại chứng từ PC, Vai trò dòng Tiền, Trạng thái Tất cả | Mỗi lần chỉ hiện dòng khớp; Trạng thái Tất cả có D3 với nhãn Ngừng dùng và nút Sửa, Dùng lại | PASS | artifacts/E26-buoc-4-loc-tat-ca.png |
| E27 | 4.12 bước 1 | KTT ở HL có ba dòng riêng và bốn dòng chung khác loại chứng từ, vai trò dòng | Nhóm riêng trước nhóm chung; trong nhóm sắp theo loại chứng từ rồi vai trò dòng, dòng có loại chứng từ trước dòng để trống | PASS | artifacts/E27-buoc-1-thu-tu-nhom.png |
| E28 | FIN-01 QT-16.2 | KTT chuyển sang CY (ngừng hoạt động), mở hai màn hình | Xem được danh sách và chi tiết; không có nút Thêm, Sửa, Ngừng dùng, Dùng lại, Xóa | PASS | artifacts/E28-buoc-1-chi-xem-nghiep-vu-mau.png, artifacts/E28-buoc-1-chi-xem-tai-khoan-ngam-dinh.png |
| E29 | 2.3 dòng 9 | KTT mở biểu mẫu Thêm tài khoản ngầm định ở HL, sang thẻ khác chuyển pháp nhân sang MD, quay lại bấm Lưu | Không lưu, câu "Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu" | PASS | artifacts/E29-buoc-1-da-chuyen-phap-nhan.png, artifacts/E29-buoc-2-nghiep-vu-mau.png |
| E30 | 2.3 dòng 8 | Ở hộp Ngừng dùng và hộp Xóa: bấm Không, bấm Esc, nhấn Enter | Không và Esc đóng hộp, không đổi gì; Enter không làm việc đó | PASS | artifacts/E30-buoc-1-khong-doi-gi.png |
| R01 | 4d | Thêm nghiệp vụ, bỏ trống Tên nghiệp vụ, có một dòng đủ tài khoản | Không lưu, câu 4d, biểu mẫu giữ dữ liệu | PASS | artifacts/R01-buoc-1-thieu-ten.png |
| R02 | 4d | Tên chỉ gồm khoảng trắng | Không lưu, câu 4d | PASS | artifacts/R02-buoc-1-ten-khoang-trang.png |
| R03 | Bảng 4.11a dòng 2 | Tên 256 ký tự (API) | Không lưu; ô trên màn hình không nhận ký tự thứ 256 | PASS | artifacts/R03-buoc-1-ten-khong-nhan-ky-tu-256.png |
| R04 | 4e | Sửa số thứ tự để hai dòng cùng số 2 | Không lưu, câu 4e nêu "dòng 2" | PASS | artifacts/R04-buoc-1-trung-so-dong.png |
| R05 | 4a | Thêm nghiệp vụ với mã NV001 | Không lưu, câu 4a | PASS | artifacts/R05-buoc-1-trung-ma.png |
| R06 | 4a | Thêm với mã "nv001" (khác hoa thường); sửa NV060 đổi mã thành NV061 | Không lưu, câu 4a ở cả hai | PASS | artifacts/R06-buoc-1-trung-ma-khac-hoa-thuong.png, artifacts/R06-buoc-2-sua-trung-ma.png |
| R07 | 4b | Thêm nghiệp vụ không có dòng nào | Không lưu, câu 4b | PASS | artifacts/R07-buoc-1-chua-co-dong.png |
| R08 | 4c | Dòng 2 có tài khoản Có, thiếu tài khoản Nợ | Không lưu, câu 4c | PASS | artifacts/R08-buoc-1-thieu-tai-khoan-no.png |
| R09 | 4c | Dòng có tài khoản Nợ, thiếu tài khoản Có | Không lưu, câu 4c | PASS | artifacts/R09-buoc-1-thieu-tai-khoan-co.png |
| R10 | 2.3, MSG-CHUNG-14 | Xóa trắng ô Mã nghiệp vụ rồi Lưu | Không lưu, câu "Chưa nhập Mã nghiệp vụ. Hãy nhập Mã nghiệp vụ" | PASS | artifacts/R10-buoc-1-thieu-ma.png |
| R11 | Bảng 4.11a dòng 1 | Mã 31 ký tự (API) | Không lưu; ô trên màn hình không nhận ký tự thứ 31 | PASS | artifacts/R11-buoc-1-ma-khong-nhan-ky-tu-31.png |
| R12 | 2.3 dòng 15 | Gõ "NV 06!" vào ô Mã; dán "NV 06!"; API gửi mã có dấu và khoảng trắng | Gõ: ô không nhận ký tự ngoài danh sách; dán: ô đỏ, không lưu, câu MSG-CHUNG-19 với tên ô Mã nghiệp vụ; API: từ chối | PASS | artifacts/R12-buoc-1-go-khong-nhan-ky-tu-la.png, artifacts/R12-buoc-2-dan-ky-tu-la.png |
| R13 | QT-04 | API: thêm nghiệp vụ có dòng Nợ là tài khoản riêng 64279 của HL | Từ chối, không lưu | PASS |  |
| R14 | QT-04, QT-02 b | API: thêm nghiệp vụ có dòng trỏ tới tài khoản dùng chung đang Ngừng dùng | Từ chối, không lưu | PASS |  |
| R15 | QT-02 b | API: thêm nghiệp vụ với loại chứng từ TU (Ngừng dùng); với hạng mục VP-CU (Ngừng dùng); với hạng mục Chưa kích hoạt | Từ chối cả ba, không lưu | PASS |  |
| R16 | Input | API: id tài khoản, loại chứng từ, hạng mục không tồn tại hoặc không phải UUID | Từ chối 400, không lưu, không lộ lỗi database | PASS |  |
| R17 | Bảng 4.11b dòng 1 | API: số thứ tự dòng 0, -1, 1,5, "a" | Từ chối, không lưu | PASS |  |
| R18 | Bảng 4.11b dòng 4 | API: cách tính số tiền "KHAC" | Từ chối, không lưu | PASS |  |
| R19 | Xóa 2a | KTT bấm Xóa ở NV014 (nạp sẵn); API gửi lệnh xóa NV014 | Không xóa, câu 2a ở cả hai đường | PASS | artifacts/R19-buoc-1-nap-san-khong-xoa-duoc.png |
| R20 | Xóa 2b | KTT bấm Xóa ở NV061 (HL đã có bút toán dùng, kể cả bút toán nháp) | Không xóa, câu 2b | PASS | artifacts/R20-buoc-1-da-dung-khong-xoa-duoc.png |
| R21 | Xóa 2b, QT-02 a | API: xóa nghiệp vụ tự thêm đang có một dòng nối lưu chuyển tiền trỏ tới | Không xóa, câu 2b | PASS |  |
| R22 | QT-63 a | KT (Xem, Sửa) mở Nghiệp vụ mẫu; API gửi lệnh thêm, ngừng dùng, dùng lại, xóa | Có nút Sửa, không có Thêm, Ngừng dùng, Dùng lại, Xóa; bốn lệnh bị từ chối với câu không có quyền, không đổi gì, có dòng nhật ký từ chối | PASS | artifacts/R22-buoc-1-vai-tro-ke-toan.png, artifacts/R22-buoc-2-chi-tiet-chi-co-sua.png |
| R23 | QT-63 b | NT (Xem, Tạo) thêm nghiệp vụ; API gửi lệnh sửa nghiệp vụ vừa thêm | Thêm được; không có nút Sửa; lệnh sửa bị từ chối | PASS | artifacts/R23-buoc-1-them-duoc-khong-co-nut-sua.png |
| R24 | QT-63 a | QL (chỉ Xem) mở hai màn hình; API gửi mọi lệnh ghi | Chỉ xem; mọi lệnh ghi bị từ chối | PASS | artifacts/R24-buoc-1-chi-xem-nghiep-vu-mau.png, artifacts/R24-buoc-1-chi-xem-tai-khoan-ngam-dinh.png |
| R25 | 2.3 dòng 16 | NV0 mở trang Danh mục; mở thẳng URL hai màn hình; API đọc danh sách | Không có hai mục; màn hình báo không có quyền; API từ chối. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R25-buoc-1-trang-danh-muc.png, artifacts/R25-buoc-2-khong-co-quyen-nghiep-vu-mau.png, artifacts/R25-buoc-2-khong-co-quyen-tai-khoan-ngam-dinh.png |
| R26 | FIN-01 QT-16 | API: KTT ở CY gửi lệnh thêm nghiệp vụ mẫu, thêm tài khoản ngầm định | Từ chối vì pháp nhân ngừng hoạt động, không lưu | PASS |  |
| R27 | 2.3 dòng 6 | KT mở sửa NV060; KTT xóa NV060; KT bấm Lưu | Không lưu, câu MSG-CHUNG-10 | PASS | artifacts/R27-buoc-1-nghiep-vu-da-bi-xoa.png |
| R28 | QT-93 e | API: Dùng lại nghiệp vụ đang Đang dùng; Ngừng dùng dòng tài khoản ngầm định đã Ngừng dùng | Không đổi gì, không ghi thêm nhật ký | PASS |  |
| R29 | Giới hạn nội bộ | API: từ khóa 1.001 ký tự; 101 dòng định khoản | Từ chối, không lưu | PASS |  |
| R30 | 3b | Thêm tài khoản ngầm định, bỏ trống Vai trò dòng | Không lưu, câu "Chưa chọn Vai trò dòng. Hãy chọn Vai trò dòng" (MSG-CHUNG-15) | PASS | artifacts/R30-buoc-1-thieu-vai-tro-dong.png |
| R31 | 3b | Bỏ trống Bên | Không lưu, câu MSG-CHUNG-15 với tên ô Bên | PASS | artifacts/R31-buoc-1-thieu-ben.png |
| R32 | 3b | Bỏ trống Tài khoản | Không lưu, câu "Chưa nhập Tài khoản. Hãy nhập Tài khoản" | PASS | artifacts/R32-buoc-1-thieu-tai-khoan.png |
| R33 | 3a | KTT thêm dòng chung "PC, trống, Tiền" khi D1 đã có; KTT sửa dòng khác thành tổ hợp của D1 | Không lưu ở cả hai, câu 3a | PASS | artifacts/R33-buoc-1-them-trung.png, artifacts/R33-buoc-2-sua-thanh-trung.png |
| R34 | QT-04 | API: thêm dòng chung với tài khoản riêng 64279 | Từ chối, không lưu | PASS |  |
| R35 | QT-04 | API: KTT ở HL thêm dòng riêng với tài khoản riêng 11219 của MD | Từ chối, không lưu | PASS |  |
| R36 | QT-02 b | API: thêm dòng với tài khoản Ngừng dùng; với loại chứng từ TU Ngừng dùng | Từ chối, không lưu | PASS |  |
| R37 | QT-04 | KTT sửa dòng riêng HL đang dùng 64279: đổi Phạm vi sang Dùng chung cả nhóm, giữ tài khoản | Ô tài khoản bị xóa trắng trên màn hình; API giữ 64279 thì bị từ chối | PASS | artifacts/R37-buoc-1-o-tai-khoan-bi-xoa-trang.png |
| R38 | Input | API: vai trò dòng, loại nghiệp vụ, bên ngoài danh sách; thừa trường lạ | Từ chối 400, không lưu | PASS |  |
| R39 | Bảng 4.12 dòng 1 | API: KTT ở HL thêm dòng riêng kèm mã pháp nhân MD trong thân lệnh | Từ chối vì thừa trường; pháp nhân của dòng riêng luôn là pháp nhân đang làm việc | PASS |  |
| R40 | QT-01 | API: KTT ở HL gửi lệnh sửa, ngừng dùng D4 (riêng MD); đọc danh sách ở HL | Không tìm thấy, không đổi gì; danh sách ở HL không có D4 | PASS |  |
| R41 | 4.12 tác nhân | API: gửi lệnh xóa một dòng tài khoản ngầm định | Không có lệnh này (404 hoặc 405), dòng còn nguyên; màn hình không có nút Xóa | PASS | artifacts/R41-buoc-1-khong-co-nut-xoa.png |
| R42 | 2.3 dòng 6 | API: sửa, ngừng dùng dòng tài khoản ngầm định có id không tồn tại | Không tìm thấy, không đổi gì | PASS |  |
| R43 | QT-63 a | KT (Xem, Sửa) ở Tài khoản ngầm định; API thêm, ngừng dùng, dùng lại | Có Sửa, không có Thêm, Ngừng dùng, Dùng lại; ba lệnh bị từ chối, có nhật ký từ chối | PASS | artifacts/R43-buoc-1-vai-tro-ke-toan.png |
| R44 | 4.2 Xóa 3a | KTT xóa một tài khoản tự mở đang gắn ở NV062 (Ngừng dùng) | Không xóa, câu 3a của 4.2 | PASS | artifacts/R44-buoc-1-khong-xoa-duoc-tai-khoan.png |
| R45 | 4.2 Xóa 3a | KTT xóa một tài khoản tự mở đang gắn ở D3 (Ngừng dùng) | Không xóa, câu 3a của 4.2 | PASS | artifacts/R45-buoc-1-khong-xoa-duoc-tai-khoan.png |
| R46 | 2.3 dòng 7 | Ngắt mạng rồi bấm Lưu ở biểu mẫu Thêm nghiệp vụ mẫu | Câu MSG-CHUNG-34, dữ liệu đã nhập giữ trên biểu mẫu, không tự gửi lại | PASS | artifacts/R46-buoc-1-mat-ket-noi.png |
| R47 | Thứ tự kiểm | Thêm nghiệp vụ vừa thiếu tên vừa trùng mã NV001 vừa không có dòng | Chỉ hiện câu 4d (kiểm theo thứ tự 4d, 4e, 4a, 4b, 4c) | PASS | artifacts/R47-buoc-1-chi-hien-cau-4d.png |
| H24 | Bảng 4.11a dòng 1 | KTT mở Sửa NV001 (nạp sẵn), rồi NV061 (tự thêm, đã có bút toán) | Ô Mã chỉ xem ở cả hai; ô Tên và các dòng định khoản vẫn sửa được; Lưu được với mã cũ | PASS | artifacts/H24-buoc-1-o-ma-chi-xem-nv001.png, artifacts/H24-buoc-1-o-ma-chi-xem-nv061.png |
| H25 | FIN-01 mục 6 dòng 19 a (sửa lỗi rà soát 28/12/2026) | ĐK: loại chứng từ PC có dòng ở Tài khoản ngầm định và ở Nghiệp vụ mẫu. KTT. Bước: 1. Mở Tài khoản ngầm định và Nghiệp vụ mẫu: thấy tên cũ của PC. 2. Trong 60 giây, Sửa tên PC ở Loại chứng từ, Lưu. 3. Mở lại hai màn đó. Cách kiểm: Trình duyệt | Bước 3: cả hai hiện tên mới của PC | PASS | artifacts/H25-buoc-3-nghiep-vu-mau.png, artifacts/H25-buoc-3.png, artifacts/truoc-H25-nghiep-vu-mau.png, artifacts/truoc-H25.png |
| E31 | Bảng 4.11a dòng 1 | KTT mở Sửa NV060 (tự thêm, chưa dùng), đổi mã thành "NV-THUE_1.A"; Lưu | Lưu được, câu "Đã lưu nghiệp vụ mẫu NV-THUE_1.A"; mã gồm chữ không dấu, số và - _ . được nhận | PASS | artifacts/E31-buoc-1-doi-ma.png |
| R48 | QT-93 h | API: sửa NV001 đổi mã thành NV001A; sửa NV061 đổi mã thành NV061A | Từ chối cả hai, câu QT-93 h, không lưu | PASS |  |
| R51 | Bảng 4.11b dòng 1 (sửa lỗi lẻ 28/12/2026) | Thêm nghiệp vụ mẫu, sửa số thứ tự dòng 1 thành 0; lặp lại với -1 và 1,5; Lưu. Cách kiểm: Trình duyệt + Test | Không gửi gì; ô số thứ tự đỏ; dưới bảng hiện câu "Số thứ tự dòng phải là số nguyên từ 1. Hãy nhập lại"; biểu mẫu giữ dữ liệu | PASS (trình duyệt, test) |  |
| R52 | MSG-CHUNG-14 (sửa lỗi lẻ 28/12/2026) | Xóa trắng số thứ tự dòng 1, Lưu. Cách kiểm: Trình duyệt + Test | Không gửi gì; ô đỏ; câu MSG-CHUNG-14 với tên ô Số thứ tự dòng, bằng tiếng Việt | PASS (trình duyệt, test) |  |
| R53 | 4e (sửa lỗi lẻ 28/12/2026) | Nhập Tên, thêm ba dòng đủ tài khoản, dòng 2 và 3 cùng số thứ tự 2, Lưu. Cách kiểm: Trình duyệt + Test | Câu 4e dưới bảng; hai ô số thứ tự 2 đỏ, ô tài khoản không đỏ; đổi một ô thành 3 thì hết đỏ và hết câu 4e | PASS (trình duyệt, test) | artifacts/R53-buoc-1-so-thu-tu-trung.png |
| R54 | 4a, F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | (phát hiện thêm, cùng dạng T18, 28/12/2026) Thêm nghiệp vụ mẫu với mã đã có, Lưu; sửa Tên; rồi sửa Mã. Cách kiểm: Trình duyệt + Test | Sửa Tên: câu 4a còn dưới ô Mã; sửa Mã: hết đỏ, hết câu ngay | PASS (trình duyệt, test) |  |
| R55 | 4d, F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | (phát hiện thêm, cùng dạng T18, 28/12/2026) Để trống Tên, Lưu; rồi nhập Tên. Cách kiểm: Trình duyệt + Test | Câu 4d dưới ô Tên; nhập Tên thì hết đỏ, hết câu ngay | PASS (test) |  |
| R56 | 4b, F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | (phát hiện thêm, cùng dạng T18, 28/12/2026) Nhập Tên, không có dòng nào, Lưu; rồi bấm Thêm dòng. Cách kiểm: Trình duyệt + Test | Câu 4b dưới bảng; thêm dòng thì hết câu, ô tài khoản của dòng mới không đỏ | PASS (test) |  |
| R57 | 4c, F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | (phát hiện thêm, cùng dạng T18, 28/12/2026) Hai dòng chưa chọn tài khoản, Lưu; xóa dòng 1; chọn tài khoản Nợ rồi tài khoản Có của dòng 2; thêm dòng mới. Cách kiểm: Trình duyệt + Test | Chọn Nợ: ô Nợ hết đỏ, ô Có còn đỏ, câu 4c còn; chọn Có: hết câu; dòng mới không đỏ, câu không hiện lại | PASS (test) |  |
| R58 | 4c, F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | (review vòng 1, 28/12/2026) Dòng 1 đủ tài khoản, dòng 2 chưa chọn, Lưu; xóa dòng 2; bấm Thêm dòng. Cách kiểm: Trình duyệt + Test | Xóa dòng 2 thì hết câu 4c; dòng mới cũng mang số 2 nhưng không đỏ, câu không hiện lại | PASS (trình duyệt, test) |  |
| R59 | 4c (sửa lỗi lẻ 28/12/2026) | (review vòng 1, 28/12/2026) Như R58 tới câu 4c; đổi số thứ tự dòng 2 thành 20. Cách kiểm: Test | Câu 4c còn, hai ô tài khoản của dòng đó còn đỏ | PASS (test) |  |
| R60 | 4c (sửa lỗi lẻ 28/12/2026) | (review vòng 1, 28/12/2026) Như R58 tới câu 4c; bấm Thêm dòng. Cách kiểm: Test | Câu 4c còn; chỉ ô của dòng 2 đỏ, dòng mới không đỏ | PASS (test) |  |
| E32 | 2.3 dòng 6, MSG-CHUNG-03 | KTT mở sửa NV060; cùng tài khoản đó sửa và lưu NV060 ở thẻ khác; quay lại thẻ cũ bấm Lưu | Không lưu, câu "Bạn vừa đổi nghiệp vụ mẫu NV060 ở thẻ trình duyệt khác lúc {giờ ngày}. Hãy tải lại trang để xem bản mới nhất"; dữ liệu của thẻ mới giữ nguyên | PASS | artifacts/E32-buoc-1-vua-doi-o-the-khac.png |
| R49 | 2.3 dòng 6, MSG-CHUNG-10 | QL (được cấp thêm ô Xóa) mở danh sách có NV060; KTT xóa NV060; QL bấm Ngừng dùng, Dùng lại, Xóa ở NV060 (Dùng lại khi NV060 đang Ngừng dùng) | Cả ba lệnh bị từ chối (409), câu "Nghiệp vụ mẫu NV060 đã được {họ tên}, Kế toán trưởng, xóa lúc {giờ ngày}. Hãy tải lại trang": trong hộp hỏi với Ngừng dùng và Xóa, ở góc màn hình với Dùng lại; không ghi thêm nhật ký | PASS | artifacts/R49-ngung-dung.png, artifacts/R49-xoa.png, artifacts/R49-dung-lai.png |
| R50 | 2.3 dòng 6 | API: ngừng dùng, dùng lại, xóa nghiệp vụ mẫu có id không tồn tại, nhật ký không có dòng nào | Không tìm thấy (404), không đổi gì | PASS |  |
| R71 | 4b, 4d, MSG-CHUNG-14, FIN-01 mục 6 dòng 8 (báo mọi ô sai cùng lúc, 28/12/2026) | Thêm nghiệp vụ mẫu, xóa trống Mã, trống Tên, không có dòng nào, Lưu; rồi bấm Thêm dòng. Cách kiểm: Trình duyệt + Test (`sample-entries-page.test.tsx`) | Không gửi gì; cùng lúc có câu của Mã, câu 4d dưới Tên, câu 4b dưới bảng; thêm dòng thì hết câu 4b, dòng mới không đỏ | PASS | artifacts/R71-buoc-1-ma-ten-dong.png |
| R72 | 4c, 4d, 4e, Bảng 4.11b dòng 1, FIN-01 mục 6 dòng 8 (báo mọi ô sai cùng lúc, 28/12/2026) | Thêm bốn dòng chưa chọn tài khoản, trống Tên, dòng 1 trống số thứ tự, dòng 3 và 4 cùng số 4, Lưu. Cách kiểm: Trình duyệt + Test (`sample-entries-page.test.tsx`) | Không gửi gì; cùng lúc có câu 4d, câu thiếu số thứ tự, câu 4e nêu "dòng 4", câu 4c; mọi ô sai đỏ | PASS | artifacts/R72-buoc-1-moi-o-sai.png |
| E33 | F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | Thêm nghiệp vụ mẫu có Tên, ba dòng đủ tài khoản: xóa trắng Mã nghiệp vụ, dòng 1 số thứ tự trống, dòng 2 số thứ tự 0, dòng 3 đúng; Lưu; rồi gõ 2 vào ô trống. Cách kiểm: Trình duyệt + Test | Không gửi gì; câu của Mã dưới ô Mã; dưới bảng có đủ hai câu (trống, không phải số nguyên từ 1), mỗi câu một lần; hai ô số thứ tự sai đỏ, ô dòng 3 và các ô tài khoản không đỏ; gõ 2 thì câu "Chưa nhập" mất ngay, câu kia còn | PASS (trình duyệt, test) | artifacts/E33-buoc-1-so-thu-tu-sai.png |
| E34 | 4.11 bước 3 (sửa lỗi lẻ 28/12/2026) | (review vòng 1, 28/12/2026) Thêm dòng khi đang có số thứ tự trống hoặc 1,5. Cách kiểm: Test | Dòng mới có số nguyên: chỉ tính các số nguyên từ 1 | PASS (test) |  |
| E35 | C4, 19 c (giữ dữ liệu đang nhập 28/12/2026) | Áp cho Thêm nghiệp vụ mẫu, Thêm nguồn tiền (US-03), Mở năm (US-02), Gắn tài khoản vào chỉ tiêu và Thêm dòng nối (US-10). (test) Mở Thêm nghiệp vụ mẫu đã gõ Tên; lần đọc lại danh sách tài khoản để chọn trả 500. Làm lại với Thêm nguồn tiền, Mở năm, Gắn tài khoản vào chỉ tiêu, Thêm dòng nối | Hộp còn mở, chữ đã gõ còn, các lựa chọn cũ còn chọn được; không đổi sang hộp báo lỗi | PASS |  |
| H26 | V2, dòng 17 (biểu mẫu báo đủ lỗi 28/12/2026) | Nghiệp vụ mẫu, đọc chậm; KTT bấm "Thêm nghiệp vụ mẫu". Cách kiểm: Trình duyệt + Test (`fin02-openers.test.tsx`) | Hộp hiện ngay với tiêu đề của biểu mẫu, dấu chờ và nút đóng; hết 5 giây thành biểu mẫu Thêm, có mã gợi ý | PASS | artifacts/H26-buoc-1-dau-cho.png, artifacts/H26-buoc-2-bieu-mau.png |
| H27 | V2 (biểu mẫu báo đủ lỗi 28/12/2026) | Với từng hộp của bảng `FIN02_OPENERS`: giữ lần đọc, bấm nút mở; rồi cho đọc xong. Cách kiểm: Test (`fin02-openers.test.tsx`) | Mỗi hộp: có hộp với tiêu đề và dấu chờ trước khi đọc xong; đọc xong là biểu mẫu | PASS |  |
| E36 | V2 (biểu mẫu báo đủ lỗi 28/12/2026) | Thêm nghiệp vụ mẫu: bốn lần đọc, một lần lỗi; bấm "Tải lại". Cách kiểm: Test (`fin02-openers.test.tsx`, `kept-read.test.ts`) | Hộp hiện một câu báo; "Tải lại" chỉ gọi lại lần đọc đã lỗi, ba lần kia không gọi lại | PASS |  |
| E37 | V21 (biểu mẫu báo đủ lỗi 28/12/2026) | Sau khi câu đã cắt hiện ở Diễn giải dòng, gõ hoặc xóa một ký tự. Cách kiểm: Test (`fin02-fields.test.tsx`) | Câu ẩn | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-nghiep-vu-mau-mac-dinh.png: danh sách nghiệp vụ mẫu, trang 2, trạng thái mặc định
- artifacts/man-hinh-nghiep-vu-mau-rong.png: danh sách nghiệp vụ mẫu khi tìm không ra dòng nào
- artifacts/man-hinh-tai-khoan-ngam-dinh-mac-dinh.png: danh sách tài khoản ngầm định, trạng thái mặc định
- artifacts/man-hinh-tai-khoan-ngam-dinh-rong.png: danh sách tài khoản ngầm định khi lọc không ra dòng nào
- Theo vai trò: đủ quyền ở H01, H12; Kế toán ở R22, R43; Người thêm ở R23; Quản lý chỉ xem ở R24; Nhân viên không có quyền ở R25.

## Ghi chú kết quả

- Biểu mẫu báo đủ lỗi 28/12/2026 (đặc tả FIN-02 mục 2.3 dòng 7, 8; FIN-01 mục 6 dòng 8, 17, 19 c, 19 g): case trình duyệt chạy 28/12/2026 trên Chrome với app dựng tại chỗ, Kế toán trưởng của Hoàn Long. Mã lỗi trong báo cáo rà soát 28/12/2026: V2 hộp tự đọc trước khi mở, V9 danh sách chọn đọc lỗi, V20 một lần Lưu hiện mọi ô sai, V21 và T17 ô có độ dài tối đa.
- "Đọc chậm" là giữ yêu cầu GET của hộp 5 giây; "đọc lỗi" là trả lỗi máy chủ cho yêu cầu đó; "mất mạng" là chế độ offline của trình duyệt.
- Bảng của test nằm ở `finny_fe/src/test-utils`: `FIN02_OPENERS` (hộp tự đọc trước khi mở), `FIN02_CHOICES` (danh sách chọn trong biểu mẫu), `FIN02_LIMITED_FIELDS` (ô có độ dài tối đa), `FIN02_DIALOG_SCREENS` (màn giữ hộp thoại).
- H27: Đủ 6 hộp, 7 dòng (gồm Sửa năm).
- Sửa lỗi rà soát 28/12/2026 (V15; H25): Loại PC, một dòng Tài khoản ngầm định (Chi phí, Nợ 6427) và nghiệp vụ mẫu NV900. Tên cũ "Phiếu chi"; đổi thành "Phiếu chi tên A" trên bản chưa sửa, "Phiếu chi tên B" trên bản đã sửa. Trên trình duyệt: Chromium với backend và Postgres thật, không tải lại trang giữa các bước. "Trong 60 giây": màn đích vừa được xem chưa tới 60 giây (ô chọn của bút toán: 5 phút), là điều kiện để lỗi lộ ra. Ảnh `truoc-*` là bản chưa sửa.
- E03: BA trả lời issue #59 (22/12/2026): mã nghiệp vụ đã được dùng bị khóa, nên đổi mã của NV061 không còn là kết quả đúng. Thay bằng H24, E31, R48.
- R46: lần chạy ngày 22/12/2026 FAIL (không có câu báo, có mạng lại thì tự gửi lệnh lưu). Ngày 23/12/2026 PASS sau khi rebase lấy commit 3f07f1d của US-07 (lệnh ghi không chờ mạng) và thêm câu MSG-CHUNG-34 cho hai màn.
- E09, E22, E29, R12: lần chạy đầu ngày 22/12/2026 FAIL, đã sửa và chạy lại PASS cùng ngày.
- Dữ liệu chạy: số hiệu tài khoản chỉ nhận chữ số nên "64271X" dùng 64278 (tài khoản dùng chung, cấp trên 642); 64279 của HL cấp trên 642, 11219 của MD cấp trên 112.
- Case kiểm bằng lệnh gửi thẳng hoặc đồng thời không có ảnh. H23 lấy kết quả từ `sample-entries-seed.e2e-spec.ts` chạy trên Postgres.
- Câu báo ở 4.11, 4.12 và tệp nạp sẵn 56 nghiệp vụ đã đối chiếu với finny-tai-lieu-ba bản fb1f16c (23/12/2026), khớp.
- H23: NV030 dòng 1 sửa từ Có 511 thành Có 5113 ngày 23/12/2026 theo tệp nạp sẵn của BA (bản d246e9e); test seed kiểm thêm hai dòng của NV030, PASS.
- H23, quyết định của user 23/12/2026: 24 nghiệp vụ nạp sẵn trỏ vào tài khoản cha 111, 112, 334 giữ như tệp BA, không đổi sang tài khoản con. Khi dùng gợi ý, người lập chọn tài khoản con; bút toán còn tài khoản cha thì không lưu được, kể cả nháp, câu báo LINE_ACCOUNT_NOT_POSTABLE (FIN-02 QT-07, FIN-13 QT-14b).
- Ngày 23/12/2026 chạy lại toàn bộ case trên app sau khi rebase lên develop 31d776f.
- Ngày 23/12/2026 chạy lại toàn bộ case trên app sau khi rebase lên develop e3353cc1, lô cuối (E01, E31, R05, R10 đến R12) trên adb14324 (PT, PC, HDM, HDB, PCT đã nạp sẵn, ô chọn loại chứng từ có đủ sáu loại): 103 PASS, 0 FAIL. H23 lấy từ test e2e như trên. Ảnh giữ của lần chạy trước.
- E32 thêm ngày 23/12/2026 khi đối chiếu với đặc tả gốc: trước đó app chặn đúng nhưng hiện câu của người khác sửa.
- R49, R50 thêm ngày 28/12/2026 theo V14 của lần rà soát FIN-02 ngày 28/12/2026: trước đó ngừng dùng, dùng lại, xóa nghiệp vụ đã bị người khác xóa chỉ trả 404, không nêu ai xóa. Kết quả lấy từ `sample-entries.e2e-spec.ts` (lệnh gửi thẳng trên Postgres) và `sample-entries-page.test.tsx` (câu hiện trên màn hình). R49 chạy thêm trên Chromium với backend và Postgres thật ngày 28/12/2026, hai người dùng đều giữ vai trò Kế toán trưởng, dùng NV901 đến NV903 tự thêm thay cho NV060; ảnh `artifacts/R49-*`.
- Sửa lỗi lẻ 28/12/2026 (PR #201; đặc tả bản 22596f2): Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. Câu cho số thứ tự dòng 0, âm, lẻ giữ như US-09; ô trống dùng MSG-CHUNG-14 (dev chọn, chưa có trả lời của BA). "Cùng dạng T18": ô bị máy chủ từ chối hết đỏ, hết câu khi đổi giá trị. Các mã V, T trong case là mã của báo cáo rà soát FIN-02 ngày 28/12/2026.
- Case giữ dữ liệu đang nhập 28/12/2026 (E35): chạy 28/12/2026 trên nhánh sửa lỗi, backend và frontend cục bộ, Chrome thật mở bằng `pw`; case "(test)" chạy bằng `pnpm test:ci`, 4881 test qua. Dữ liệu: pháp nhân Hoàn Long (HL) và Mindra (MD) với dữ liệu nạp sẵn của develop, năm 2027 đã mở; Kế toán trưởng (KTT) có đủ quyền FIN-02, Tổng giám đốc (TGĐ) của HL.
- Cách ghi của các case này: C4 là lỗi đọc lại không được thay màn hình đang có dữ liệu; C5 là Hủy, Esc hỏi lại khi biểu mẫu đã nhập; C6 là rời biểu mẫu đã nhập bằng menu, đường dẫn, Back, Forward thì hỏi; dòng 7, 8 là mục 2.3 của FIN-02; dòng 17, 19 là mục 6 của FIN-01. "(trình duyệt)" bắt buộc chạy trên Chrome thật bằng `pw` ở `/release` và có ảnh; "(test)" chạy bằng test của frontend, không có ảnh. "Đọc lại lỗi" là chặn yêu cầu GET của danh sách đang mở (trả 500, hoặc ngắt mạng) rồi chuyển sang cửa sổ khác quá 60 giây và quay lại. "Đã nhập" là đã đổi ít nhất một ô so với lúc mở.
- Tệp test của các case này, trong `finny_fe/src`: `fin02-reads.test.tsx` (E35).
- Báo mọi ô sai cùng lúc, 28/12/2026 (FIN-01 mục 6 dòng 8): chạy trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. Mã trùng (4a) chỉ máy chủ biết nên báo ở lần gửi. Các câu 4b đến 4e nay do biểu mẫu kiểm trước khi gửi, nên ô tài khoản trống đỏ ngay ở lần Lưu đầu; E33, R53 sửa bước chuẩn bị (nhập Tên, chọn đủ tài khoản), chạy lại và thay ảnh. R03, R55 đến R60 chạy lại bằng test. Dòng thêm sau lần Lưu thì chờ lần Lưu kế tiếp mới bị kiểm tài khoản.
