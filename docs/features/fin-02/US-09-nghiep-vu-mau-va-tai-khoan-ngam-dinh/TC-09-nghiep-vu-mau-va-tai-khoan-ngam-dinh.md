Last run: PENDING
Last synced: 2026-12-22

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, đồng thời và phần gợi ý định khoản của FIN-13) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md 4.11, 4.12, QT-02, QT-04, QT-48 đến QT-50, QT-63, QT-85, QT-93, mục 2.3, 4.2 nhánh 1c và Xóa 3a (bản fe3109e, 22/12/2026; issue #59); sequences.md#21 -->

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

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | 4.11 bước 1 | KTT ở HL mở Danh mục › Nghiệp vụ mẫu | Danh sách sắp theo mã, lọc Trạng thái mặc định Đang dùng nên không có NV062; cột mã, tên, loại chứng từ, hạng mục chi phí, số dòng, nhãn Nạp sẵn hoặc Tự thêm, trạng thái; có nút Thêm nghiệp vụ mẫu, Sửa, Ngừng dùng, Xóa | PENDING | |
| H02 | 2.3 dòng 16 | KTT mở trang Danh mục | Có mục "Nghiệp vụ mẫu" và "Tài khoản ngầm định", bấm mở đúng màn hình, đường dẫn "Danh mục › …" | PENDING | |
| H03 | 4.11 bước 1 | KTT bấm mã NV002 | Mở chi tiết: phần chung Bảng 4.11a dòng 1 đến 6, ba dòng định khoản sắp theo số thứ tự, nút Sửa, Ngừng dùng, Xóa | PENDING | |
| H04 | 4.11 bước 2 đến 4 | KTT bấm Thêm nghiệp vụ mẫu; mã điền sẵn NV063; nhập tên, loại chứng từ PC, hạng mục VP-THUE, diễn giải, từ khóa; Thêm dòng hai lần (số 1, 2 tự đánh), chọn Nợ, Có, cách tính Tiền hàng và Tiền thuế GTGT; Lưu | Lưu Đang dùng, nhãn Tự thêm; câu "Đã thêm nghiệp vụ mẫu NV063"; biểu mẫu đóng, dòng NV063 được chọn sẵn; ô tài khoản chỉ liệt kê tài khoản dùng chung Đang dùng; có dòng nhật ký thêm mới | PENDING | |
| H05 | 4.11 bước 5 | KTT sửa nghiệp vụ nạp sẵn NV001: đổi tên, đổi tài khoản Có, thêm dòng 2; Lưu | Câu "Đã lưu nghiệp vụ mẫu NV001"; dữ liệu mới hiện ở chi tiết, vẫn nhãn Nạp sẵn và Đang dùng; nhật ký có giá trị trước và sau | PENDING | |
| H06 | Ngừng dùng bước 1 | KTT bấm Ngừng dùng ở NV060, bấm Ngừng dùng ở hộp | Hộp ghi đúng câu của bước 1, hai nút Ngừng dùng và Không; xong hiện "Đã ngừng dùng nghiệp vụ mẫu NV060"; ô lọc Trạng thái chuyển sang Ngừng dùng, dòng NV060 hiện và được chọn sẵn | PENDING | |
| H07 | Ngừng dùng bước 1 | KTT lọc Ngừng dùng, bấm Dùng lại ở NV062 | Không có hộp hỏi; NV062 về Đang dùng; câu "Đã dùng lại nghiệp vụ mẫu NV062"; ô lọc chuyển sang Đang dùng, dòng được chọn sẵn | PENDING | |
| H08 | QT-02 b, FIN-13 | KT lập bút toán ở HL với diễn giải "thuê kho tháng 1" trước và sau khi KTT ngừng dùng NV060, rồi sau khi dùng lại | Trước: gợi ý có NV060; sau khi ngừng dùng: không còn NV060; sau khi dùng lại: có lại | PENDING | |
| H09 | Xóa bước 2 | KTT lọc Tự thêm, bấm Xóa ở NV060 (chưa dùng), bấm Xóa ở hộp | Hộp ghi đúng câu của bước 2, nút Xóa tô đỏ và Không; xong hiện "Đã xóa nghiệp vụ mẫu NV060"; dòng và các dòng định khoản của nó mất khỏi database; dòng liền trên được chọn; nhật ký ghi lệnh xóa | PENDING | |
| H10 | 4.11 bước 1 | KTT lần lượt lọc Loại chứng từ PKT, Hạng mục VP-THUE, Tự thêm, rồi kết hợp Tự thêm với Trạng thái Tất cả | Mỗi lần chỉ hiện dòng khớp; kết hợp ra NV060, NV061, NV062; các ô lọc khác mặc định Tất cả | PENDING | |
| H11 | 4.11 bước 1 | KTT tìm lần lượt "nv002", "tinh luong" (không dấu), "thuê kho" (từ khóa), "3383" (tài khoản Có), "6427" (tài khoản Nợ) | Mỗi lần ra đúng các nghiệp vụ có mã, tên, từ khóa, tài khoản Nợ hoặc Có khớp, không phân biệt dấu và hoa thường | PENDING | |
| H12 | 4.12 bước 1 | KTT ở HL mở Danh mục › Tài khoản ngầm định | D2 (riêng HL) ở trên, rồi D1; không có D3 (Ngừng dùng), D4, D5 (pháp nhân khác); cột phạm vi, loại chứng từ, loại nghiệp vụ, vai trò dòng, bên, tài khoản, trạng thái; nút Thêm, Sửa, Ngừng dùng | PENDING | |
| H13 | 4.12 bước 2, 3 | KTT bấm Thêm, giữ Phạm vi Dùng chung cả nhóm, chọn PT, Thu tiền khách hàng, Phải thu, Có, 131; Lưu | Lưu Đang dùng; câu "Đã thêm tài khoản ngầm định Phiếu thu, Phải thu, Có 131"; hộp đóng, dòng mới được chọn sẵn; ô tài khoản chỉ liệt kê tài khoản dùng chung; nhật ký có dòng thêm | PENDING | |
| H14 | 4.12 bước 2 | KTT ở HL bấm Thêm, chọn Phạm vi Riêng | Ô Pháp nhân hiện ra, cố định Hoàn Long, không đổi được; ô tài khoản có thêm 64279 của HL, không có 11219 của MD; lưu với 64279 được; dòng nằm trong nhóm riêng HL | PENDING | |
| H15 | 4.12 bước 6 | KTT bấm Sửa ở D1, mọi ô đều mở; đổi tài khoản sang 1112; Lưu | Câu "Đã lưu tài khoản ngầm định Phiếu chi, Tiền"; dòng hiện 1112; nhật ký có giá trị trước 1111 và sau 1112 | PENDING | |
| H16 | 4.12 bước 5 | KTT bấm Ngừng dùng ở D1, bấm Ngừng dùng ở hộp | Hộp ghi đúng câu của bước 5; xong hiện "Đã ngừng dùng tài khoản ngầm định Phiếu chi, Tiền"; ô lọc chuyển sang Ngừng dùng, dòng có nhãn Ngừng dùng và nút Dùng lại; nhật ký ghi lệnh | PENDING | |
| H17 | 4.12 bước 5 | KTT lọc Ngừng dùng, bấm Dùng lại ở D3 | Không hỏi; D3 về Đang dùng; câu "Đã dùng lại tài khoản ngầm định Phiếu thu, Tiền"; nhật ký ghi lệnh | PENDING | |
| H18 | 4.12 bước 6 | KTT sửa D3 đang Ngừng dùng: đổi Bên sang Có; Lưu | Lưu được, câu Đã lưu, D3 vẫn Ngừng dùng | PENDING | |
| H19 | 4.2 nhánh 1c | KTT ở Hệ thống tài khoản bấm Ngừng dùng tài khoản 6427 (NV060 và nghiệp vụ nạp sẵn Đang dùng đang gắn) | Không đổi trạng thái; câu báo 1c nêu nghiệp vụ mẫu, kèm danh sách mã các nghiệp vụ | PENDING | |
| H20 | 4.2 nhánh 1c | KTT bấm Ngừng dùng tài khoản 1111 (D1 Đang dùng đang gắn) | Không đổi trạng thái; câu báo 1c nêu tài khoản ngầm định "Phiếu chi, Tiền" | PENDING | |
| H21 | Issue #56 | KTT sửa NV002 (ba dòng), xóa dòng 2 trên biểu mẫu, Lưu | Không hỏi xác nhận khi xóa dòng; lưu còn dòng 1 và 3, số thứ tự giữ nguyên | PENDING | |
| H22 | QT-93 g | KTT lọc Ngừng dùng, sửa tên NV062, Lưu | Lưu được, câu Đã lưu, NV062 vẫn Ngừng dùng | PENDING | |
| H23 | QT-48 b | Chạy migration nạp sẵn trên database trống, rồi chạy lại seed | 56 nghiệp vụ, 87 dòng định khoản, cờ nạp sẵn bật, Đang dùng; nghiệp vụ ghi Phiếu kế toán trỏ tới PKT; chạy lại không thêm dòng, không ghi đè nghiệp vụ người dùng đã sửa | PENDING | |
| E01 | Bảng 4.11a | Thêm nghiệp vụ với mã đúng 30 ký tự và tên đúng 255 ký tự | Lưu được | PENDING | |
| E02 | Bảng 4.11a dòng 1 | Mở Thêm khi mã lớn nhất là NV099, rồi NV999, rồi khi có thêm mã "TEST-1" | Mã điền sẵn NV100, NV1000; mã không theo dạng NVxxx không ảnh hưởng số kế tiếp | PENDING | |
| E03 | Issue #59 | KTT sửa NV061 (đã có bút toán): đổi mã thành "NV-THUE_1.A", Lưu | Lưu được, bút toán cũ hiện mã mới; mã gồm chữ không dấu, số và - _ . được nhận | BYPASS | |
| E04 | Bảng 4.11b dòng 4 | Thêm nghiệp vụ, để trống Cách tính số tiền ở một dòng; để trống loại chứng từ, hạng mục, diễn giải, từ khóa | Lưu được; chi tiết hiện Tự nhập ở dòng đó; các ô trống hiện trống | PENDING | |
| E05 | QT-49 c | Thêm nghiệp vụ, sửa số thứ tự thành 1 và 5; mở lại, bấm Thêm dòng | Lưu được, chi tiết sắp 1 rồi 5; dòng mới tự đánh số 6 | PENDING | |
| E06 | Issue #58 | NV062 Ngừng dùng; KTT ngừng dùng tài khoản 64271X; rồi bấm Dùng lại ở NV062 | Ngừng dùng tài khoản được (mục gắn đã Ngừng dùng); NV062 dùng lại được; gợi ý định khoản FIN-13 không đưa NV062 vì có tài khoản Ngừng dùng | PENDING | |
| E07 | QT-48 a, đồng thời | API: hai lệnh thêm cùng mã NV070 gửi cùng lúc | Đúng một lệnh lưu; lệnh kia nhận câu 4a; database có một dòng NV070 | PENDING | |
| E08 | 2.3 dòng 6 | KTT và KT cùng mở sửa NV060; KT lưu trước; KTT bấm Lưu | Lệnh của KTT không lưu gì, hiện câu MSG-CHUNG-02 nêu nghiệp vụ mẫu NV060; dữ liệu của KT giữ nguyên | PENDING | |
| E09 | QT-02, đồng thời | API: xóa NV060 cùng lúc FIN-13 ghi bút toán dùng NV060 | Hoặc xóa xong và bút toán bị từ chối vì nghiệp vụ không còn, hoặc bút toán lưu và xóa nhận câu 2b; không có bút toán trỏ tới nghiệp vụ đã mất | PENDING | |
| E10 | QT-93 e | API: hai lệnh Ngừng dùng NV060 gửi cùng lúc; rồi gửi thêm một lệnh nữa | Trạng thái Ngừng dùng; nhật ký chỉ một dòng ngừng dùng; lệnh thừa không đổi gì và không báo lỗi hệ thống | PENDING | |
| E11 | QT-93 i, 2.3 dòng 8 | Mở Thêm nghiệp vụ mẫu, bấm Esc khi chưa nhập; mở lại, nhập tên rồi bấm Hủy, chọn Ở lại; bấm Hủy, chọn Vẫn rời đi | Chưa nhập: đóng ngay; đã nhập: hỏi MSG-CHUNG-37; Ở lại giữ dữ liệu; Vẫn rời đi đóng, không lưu. Làm lại ở hộp Thêm tài khoản ngầm định cho cùng kết quả | PENDING | |
| E12 | 2.3 dòng 7 | Danh sách nghiệp vụ mẫu lọc Tất cả với 59 dòng | Trang 1 có 50 dòng, trang 2 có 9 dòng; lọc còn đúng 50 dòng thì chỉ một trang | PENDING | |
| E13 | 2.3 dòng 7 | Bấm tiêu đề cột Tên nghiệp vụ, rồi cột Trạng thái | Danh sách sắp theo cột vừa bấm, bấm lần nữa đảo chiều | PENDING | |
| E14 | QT-93 a | KTT lọc Trạng thái Tất cả, ngừng dùng NV061 | Ô lọc giữ Tất cả vì dòng vẫn khớp; dòng NV061 được chọn sẵn, nhãn Ngừng dùng | PENDING | |
| E15 | QT-02 b | NV061 đang ghi loại chứng từ PT và hạng mục VP-THUE; ngừng dùng PT và VP-THUE; mở danh sách và chi tiết NV061 | Vẫn hiện tên Phiếu thu và VP-THUE; ô chọn ở biểu mẫu Thêm không liệt kê hai mục đó | PENDING | |
| E16 | QT-50 a, đồng thời | API: hai lệnh thêm dòng chung "PT, trống, Phải thu" gửi cùng lúc | Đúng một lệnh lưu; lệnh kia nhận câu 3a; database có một dòng | PENDING | |
| E17 | QT-50 a, issue #57 | KTT thêm dòng chung để trống loại chứng từ và loại nghiệp vụ, vai trò Thuế giá trị gia tăng đầu vào, Nợ 1331; rồi thêm lần nữa y hệt | Lần đầu lưu, câu "Đã thêm tài khoản ngầm định Mọi loại chứng từ, Thuế giá trị gia tăng đầu vào, Nợ 1331", danh sách hiện Mọi loại; lần hai câu 3a (hai ô trống tính là trùng) | PENDING | |
| E18 | QT-50 a | KTT ở HL thêm dòng riêng HL "PC, trống, Tiền" (D1 chung cùng tổ hợp); rồi dòng chung "PC, Trả nhà cung cấp, Tiền" | Cả hai lưu được vì khác phạm vi, khác loại nghiệp vụ | PENDING | |
| E19 | QT-04 | KTT ở HL thêm dòng riêng với tài khoản dùng chung 1121 | Lưu được | PENDING | |
| E20 | QT-50 a | KTT thêm dòng chung "PT, trống, Tiền" khi D3 cùng tổ hợp đang Ngừng dùng | Không lưu, câu 3a | PENDING | |
| E21 | 4.12 bước 6 | KTT sửa D1, không đổi tổ hợp, chỉ đổi Bên; Lưu | Lưu được, không báo trùng với chính nó | PENDING | |
| E22 | Giới hạn nội bộ | Thêm nghiệp vụ với từ khóa, diễn giải, diễn giải dòng đúng 1.000 ký tự và đúng 100 dòng định khoản | Lưu được | PENDING | |
| E23 | 4.2 nhánh 1c | KTT ngừng dùng một tài khoản chỉ gắn ở D3 (Ngừng dùng) và ở NV062 (Ngừng dùng) | Ngừng dùng được | PENDING | |
| E24 | 4.2 nhánh 1c | KTT (không có quyền ở CX) ngừng dùng tài khoản 331 đang gắn ở D5 riêng CX | Không đổi trạng thái; câu báo và danh sách chỉ ghi số lượng "1 tài khoản ngầm định", không nêu tên dòng và pháp nhân | PENDING | |
| E25 | 4.2 nhánh 1c, đồng thời | API: ngừng dùng tài khoản 6428 (chưa gắn ở đâu) cùng lúc thêm nghiệp vụ mẫu có dòng Nợ 6428 | Không có kết quả "tài khoản Ngừng dùng mà nghiệp vụ Đang dùng vừa thêm trỏ tới": một trong hai lệnh bị từ chối | PENDING | |
| E26 | 4.12 bước 1 | KTT lần lượt lọc Phạm vi Riêng, Loại chứng từ PC, Vai trò dòng Tiền, Trạng thái Tất cả | Mỗi lần chỉ hiện dòng khớp; Trạng thái Tất cả có D3 với nhãn Ngừng dùng và nút Sửa, Dùng lại | PENDING | |
| E27 | 4.12 bước 1 | KTT ở HL có ba dòng riêng và bốn dòng chung khác loại chứng từ, vai trò dòng | Nhóm riêng trước nhóm chung; trong nhóm sắp theo loại chứng từ rồi vai trò dòng, dòng có loại chứng từ trước dòng để trống | PENDING | |
| E28 | FIN-01 QT-16.2 | KTT chuyển sang CY (ngừng hoạt động), mở hai màn hình | Xem được danh sách và chi tiết; không có nút Thêm, Sửa, Ngừng dùng, Dùng lại, Xóa | PENDING | |
| E29 | 2.3 dòng 9 | KTT mở biểu mẫu Thêm tài khoản ngầm định ở HL, sang thẻ khác chuyển pháp nhân sang MD, quay lại bấm Lưu | Không lưu, câu "Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu" | PENDING | |
| E30 | 2.3 dòng 8 | Ở hộp Ngừng dùng và hộp Xóa: bấm Không, bấm Esc, nhấn Enter | Không và Esc đóng hộp, không đổi gì; Enter không làm việc đó | PENDING | |
| R01 | 4d | Thêm nghiệp vụ, bỏ trống Tên nghiệp vụ, có một dòng đủ tài khoản | Không lưu, câu 4d, biểu mẫu giữ dữ liệu | PENDING | |
| R02 | 4d | Tên chỉ gồm khoảng trắng | Không lưu, câu 4d | PENDING | |
| R03 | Bảng 4.11a dòng 2 | Tên 256 ký tự (API) | Không lưu; ô trên màn hình không nhận ký tự thứ 256 | PENDING | |
| R04 | 4e | Sửa số thứ tự để hai dòng cùng số 2 | Không lưu, câu 4e nêu "dòng 2" | PENDING | |
| R05 | 4a | Thêm nghiệp vụ với mã NV001 | Không lưu, câu 4a | PENDING | |
| R06 | 4a | Thêm với mã "nv001" (khác hoa thường); sửa NV060 đổi mã thành NV061 | Không lưu, câu 4a ở cả hai | PENDING | |
| R07 | 4b | Thêm nghiệp vụ không có dòng nào | Không lưu, câu 4b | PENDING | |
| R08 | 4c | Dòng 2 có tài khoản Có, thiếu tài khoản Nợ | Không lưu, câu 4c | PENDING | |
| R09 | 4c | Dòng có tài khoản Nợ, thiếu tài khoản Có | Không lưu, câu 4c | PENDING | |
| R10 | 2.3, MSG-CHUNG-14 | Xóa trắng ô Mã nghiệp vụ rồi Lưu | Không lưu, câu "Chưa nhập Mã nghiệp vụ. Hãy nhập Mã nghiệp vụ" | PENDING | |
| R11 | Bảng 4.11a dòng 1 | Mã 31 ký tự (API) | Không lưu; ô trên màn hình không nhận ký tự thứ 31 | PENDING | |
| R12 | 2.3 dòng 15 | Gõ "NV 06!" vào ô Mã; dán "NV 06!"; API gửi mã có dấu và khoảng trắng | Gõ: ô không nhận ký tự ngoài danh sách; dán: ô đỏ, không lưu, câu MSG-CHUNG-19 với tên ô Mã nghiệp vụ; API: từ chối | PENDING | |
| R13 | QT-04 | API: thêm nghiệp vụ có dòng Nợ là tài khoản riêng 64279 của HL | Từ chối, không lưu | PENDING | |
| R14 | QT-04, QT-02 b | API: thêm nghiệp vụ có dòng trỏ tới tài khoản dùng chung đang Ngừng dùng | Từ chối, không lưu | PENDING | |
| R15 | QT-02 b | API: thêm nghiệp vụ với loại chứng từ TU (Ngừng dùng); với hạng mục VP-CU (Ngừng dùng); với hạng mục Chưa kích hoạt | Từ chối cả ba, không lưu | PENDING | |
| R16 | Input | API: id tài khoản, loại chứng từ, hạng mục không tồn tại hoặc không phải UUID | Từ chối 400, không lưu, không lộ lỗi database | PENDING | |
| R17 | Bảng 4.11b dòng 1 | API: số thứ tự dòng 0, -1, 1,5, "a" | Từ chối, không lưu | PENDING | |
| R18 | Bảng 4.11b dòng 4 | API: cách tính số tiền "KHAC" | Từ chối, không lưu | PENDING | |
| R19 | Xóa 2a | KTT bấm Xóa ở NV014 (nạp sẵn); API gửi lệnh xóa NV014 | Không xóa, câu 2a ở cả hai đường | PENDING | |
| R20 | Xóa 2b | KTT bấm Xóa ở NV061 (HL đã có bút toán dùng, kể cả bút toán nháp) | Không xóa, câu 2b | PENDING | |
| R21 | Xóa 2b, QT-02 a | API: xóa nghiệp vụ tự thêm đang có một dòng nối lưu chuyển tiền trỏ tới | Không xóa, câu 2b | PENDING | |
| R22 | QT-63 a | KT (Xem, Sửa) mở Nghiệp vụ mẫu; API gửi lệnh thêm, ngừng dùng, dùng lại, xóa | Có nút Sửa, không có Thêm, Ngừng dùng, Dùng lại, Xóa; bốn lệnh bị từ chối với câu không có quyền, không đổi gì, có dòng nhật ký từ chối | PENDING | |
| R23 | QT-63 b | NT (Xem, Tạo) thêm nghiệp vụ; API gửi lệnh sửa nghiệp vụ vừa thêm | Thêm được; không có nút Sửa; lệnh sửa bị từ chối | PENDING | |
| R24 | QT-63 a | QL (chỉ Xem) mở hai màn hình; API gửi mọi lệnh ghi | Chỉ xem; mọi lệnh ghi bị từ chối | PENDING | |
| R25 | 2.3 dòng 16 | NV0 mở trang Danh mục; mở thẳng URL hai màn hình; API đọc danh sách | Không có hai mục; màn hình báo không có quyền; API từ chối | PENDING | |
| R26 | FIN-01 QT-16 | API: KTT ở CY gửi lệnh thêm nghiệp vụ mẫu, thêm tài khoản ngầm định | Từ chối vì pháp nhân ngừng hoạt động, không lưu | PENDING | |
| R27 | 2.3 dòng 6 | KT mở sửa NV060; KTT xóa NV060; KT bấm Lưu | Không lưu, câu MSG-CHUNG-10 | PENDING | |
| R28 | QT-93 e | API: Dùng lại nghiệp vụ đang Đang dùng; Ngừng dùng dòng tài khoản ngầm định đã Ngừng dùng | Không đổi gì, không ghi thêm nhật ký | PENDING | |
| R29 | Giới hạn nội bộ | API: từ khóa 1.001 ký tự; 101 dòng định khoản | Từ chối, không lưu | PENDING | |
| R30 | 3b | Thêm tài khoản ngầm định, bỏ trống Vai trò dòng | Không lưu, câu "Chưa chọn Vai trò dòng. Hãy chọn Vai trò dòng" (MSG-CHUNG-15) | PENDING | |
| R31 | 3b | Bỏ trống Bên | Không lưu, câu MSG-CHUNG-15 với tên ô Bên | PENDING | |
| R32 | 3b | Bỏ trống Tài khoản | Không lưu, câu "Chưa nhập Tài khoản. Hãy nhập Tài khoản" | PENDING | |
| R33 | 3a | KTT thêm dòng chung "PC, trống, Tiền" khi D1 đã có; KTT sửa dòng khác thành tổ hợp của D1 | Không lưu ở cả hai, câu 3a | PENDING | |
| R34 | QT-04 | API: thêm dòng chung với tài khoản riêng 64279 | Từ chối, không lưu | PENDING | |
| R35 | QT-04 | API: KTT ở HL thêm dòng riêng với tài khoản riêng 11219 của MD | Từ chối, không lưu | PENDING | |
| R36 | QT-02 b | API: thêm dòng với tài khoản Ngừng dùng; với loại chứng từ TU Ngừng dùng | Từ chối, không lưu | PENDING | |
| R37 | QT-04 | KTT sửa dòng riêng HL đang dùng 64279: đổi Phạm vi sang Dùng chung cả nhóm, giữ tài khoản | Ô tài khoản bị xóa trắng trên màn hình; API giữ 64279 thì bị từ chối | PENDING | |
| R38 | Input | API: vai trò dòng, loại nghiệp vụ, bên ngoài danh sách; thừa trường lạ | Từ chối 400, không lưu | PENDING | |
| R39 | Bảng 4.12 dòng 1 | API: KTT ở HL thêm dòng riêng kèm mã pháp nhân MD trong thân lệnh | Từ chối vì thừa trường; pháp nhân của dòng riêng luôn là pháp nhân đang làm việc | PENDING | |
| R40 | QT-01 | API: KTT ở HL gửi lệnh sửa, ngừng dùng D4 (riêng MD); đọc danh sách ở HL | Không tìm thấy, không đổi gì; danh sách ở HL không có D4 | PENDING | |
| R41 | 4.12 tác nhân | API: gửi lệnh xóa một dòng tài khoản ngầm định | Không có lệnh này (404 hoặc 405), dòng còn nguyên; màn hình không có nút Xóa | PENDING | |
| R42 | 2.3 dòng 6 | API: sửa, ngừng dùng dòng tài khoản ngầm định có id không tồn tại | Không tìm thấy, không đổi gì | PENDING | |
| R43 | QT-63 a | KT (Xem, Sửa) ở Tài khoản ngầm định; API thêm, ngừng dùng, dùng lại | Có Sửa, không có Thêm, Ngừng dùng, Dùng lại; ba lệnh bị từ chối, có nhật ký từ chối | PENDING | |
| R44 | 4.2 Xóa 3a | KTT xóa một tài khoản tự mở đang gắn ở NV062 (Ngừng dùng) | Không xóa, câu 3a của 4.2 | PENDING | |
| R45 | 4.2 Xóa 3a | KTT xóa một tài khoản tự mở đang gắn ở D3 (Ngừng dùng) | Không xóa, câu 3a của 4.2 | PENDING | |
| R46 | 2.3 dòng 7 | Ngắt mạng rồi bấm Lưu ở biểu mẫu Thêm nghiệp vụ mẫu | Câu MSG-CHUNG-34, dữ liệu đã nhập giữ trên biểu mẫu, không tự gửi lại | PENDING | |
| R47 | Thứ tự kiểm | Thêm nghiệp vụ vừa thiếu tên vừa trùng mã NV001 vừa không có dòng | Chỉ hiện câu 4d (kiểm theo thứ tự 4d, 4e, 4a, 4b, 4c) | PENDING | |
| H24 | Bảng 4.11a dòng 1 | KTT mở Sửa NV001 (nạp sẵn), rồi NV061 (tự thêm, đã có bút toán) | Ô Mã chỉ xem ở cả hai; ô Tên và các dòng định khoản vẫn sửa được; Lưu được với mã cũ | PENDING | |
| E31 | Bảng 4.11a dòng 1 | KTT mở Sửa NV060 (tự thêm, chưa dùng), đổi mã thành "NV-THUE_1.A"; Lưu | Lưu được, câu "Đã lưu nghiệp vụ mẫu NV-THUE_1.A"; mã gồm chữ không dấu, số và - _ . được nhận | PENDING | |
| R48 | QT-93 h | API: sửa NV001 đổi mã thành NV001A; sửa NV061 đổi mã thành NV061A | Từ chối cả hai, câu QT-93 h, không lưu | PENDING | |

## Ghi chú kết quả

- E03: BA trả lời issue #59 (22/12/2026): mã nghiệp vụ đã được dùng bị khóa, nên đổi mã của NV061 không còn là kết quả đúng. Thay bằng H24, E31, R48.
