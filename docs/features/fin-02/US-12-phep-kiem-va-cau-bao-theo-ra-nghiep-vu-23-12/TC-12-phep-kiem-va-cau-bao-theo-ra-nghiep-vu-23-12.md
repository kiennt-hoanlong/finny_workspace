Last run: PENDING
Last synced: 2026-12-24

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba issue #79 và docs/r0-fin-02.md bản 4ff10ef (mục 4.1, 4.2, 4.3, 4.4, 4.7, 4.8, 4.11, 4.15, 4.16, 4.17, 2.3 dòng 17); việc 25, 32, 33 (thêm 24/12/2026) theo Bảng 4.15 trường 4 và Bảng 4.16 trường 5 của bản 16346ba; trả lời của BA ngày 24/12/2026 ở issue #82, #84, #87, #88; docs/product/release-0/fin-02/sequences.md#12-thêm-tài-khoản-con, #2-khóa-kỳ, #3-mở-lại-kỳ, #5-mở-năm-tài-chính, #8-sửa-đổi-người-giữ-quỹ-ngừng-dùng-nguồn-tiền, #13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản -->

Dữ liệu chung: hai pháp nhân Hoàn Long (HL) và Mindra (MD), hệ thống tài khoản và 56 nghiệp vụ mẫu nạp sẵn của develop; năm 2027 đã mở ở cả hai pháp nhân; Kế toán trưởng (KTT) có đủ quyền FIN-02 và FIN-13, Tổng giám đốc (TGĐ) của từng pháp nhân. Case ghi "(e2e)" chạy bằng test e2e của backend, không có ảnh. "Gửi thẳng" là gọi API không qua màn hình.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Thêm tài khoản con: cấp trên có nguồn tiền (Đang dùng, chờ xác nhận, Ngừng dùng, không) × có bút toán (ghi sổ, Nháp, Đã hủy, không) × phạm vi con (chung, riêng) × đã xác nhận | 11/11 cột | H01 đến H06, E01 đến E05, E07 đến E12, R01, R02 |
| Đồng thời | Thêm tài khoản con cùng lúc ghi sổ vào cấp trên; cùng lúc thêm nguồn tiền gắn cấp trên | 2/2 | E06, E13 |
| Bảng quyết định | Ngừng dùng nguồn tiền: loại tiền (VND, ngoại tệ) × số dư tiền Việt (0, khác 0) × nguyên tệ (0, khác 0); lúc đề nghị và lúc xác nhận | 6/6 cột | H07, H08, E14 đến E17, R03, R04 |
| Đồng thời | Xác nhận ngừng dùng nguồn tiền cùng lúc ghi sổ vào nguồn tiền | 1/1 | E18 |
| Phân vùng | Ô Tài khoản kế toán của nguồn tiền: trống, ngoài nhóm 111, 112 | 2/2 | R05, R06 |
| Bảng quyết định | Ô Ngân hàng của nguồn tiền, dòng "Ngân hàng nước ngoài" (thêm 24/12/2026, issue #79 việc 32): thêm mới loại Ngân hàng, Ví điện tử; nguồn cũ đang mang dòng này (Đang dùng, Ngừng dùng, Chờ xác nhận); gửi thẳng theo ba loại nguồn | 8/8 cột | H34, E97, E98, R58 |
| Bảng quyết định | Ngừng dùng tài khoản, nhánh 1a: số dư tổng, theo đối tượng, nguyên tệ × pháp nhân đang làm việc, pháp nhân khác × quyền Xem ở pháp nhân đó × quyền Xem FIN-13 | 9/9 cột | H09 đến H11, E19 đến E25, R07 |
| Bảng quyết định | Ngừng dùng tài khoản khi đối tượng công nợ đã gộp (thêm 24/12/2026, review đợt 3): gộp xong hết số dư, còn số dư × tiền Việt, nguyên tệ | 3/3 cột | E100, E101, R60 |
| Biên | Số lẻ nguyên tệ cộng chính xác tới phần trăm | 2/2 | E102 |
| Đồng thời | Ngừng dùng tài khoản cùng lúc ghi sổ vào tài khoản | 1/1 | E26 |
| Phụ thuộc | Chờ khóa dòng quá hạn khi một bút toán đang ghi | 1/1 | R08 |
| Bảng quyết định | Dòng cảnh báo khóa kỳ: kỳ cuối năm × loại tài khoản × số dư khác 0 × ghi thẳng ở cấp trên | 6/6 cột | H12, H13, E27 đến E32 |
| Bảng quyết định | Người nhận tin mở lại kỳ: vai trò của người mở × số người giữ vai KTT × đứng tên khác người giữ vai × mở ngay hay qua xác nhận | 6/6 cột | H14, H15, E33 đến E36 |
| Biên | Độ dài năm đầu: 89, 90 ngày; dưới 15 tháng một ngày, tròn 15 tháng, trên 15 tháng | 5/5 | H16, E37, E41, R09, R10 |
| Bảng quyết định | Ngày gợi ý của 5d: không cuối quý (quý sau hợp lệ, quý sau tròn 15 tháng), ngắn hơn 90 ngày | 3/3 cột | E38 đến E40 |
| Bảng quyết định | Thứ tự kiểm theo ô: Năm (5h, 5i, 5a, 5f), Ngày bắt đầu (5h, 5b, 5e), Ngày kết thúc (5h, 5j, 5c, 5d); một ô nhiều lỗi, nhiều ô cùng lỗi | 5/5 cột | E42 đến E44, R11, R12 |
| Biên | Chữ chế độ kế toán: bắt đầu 31/12/2025, 01/01/2026 | 2/2 | H17, E46 |
| Phân vùng | Đổi ô Năm: năm đầu tiên, năm sau năm đầu | 2/2 | H18, E45 |
| Trạng thái × thao tác | Năm có đề nghị sửa ngày phát hành đang chờ × (Sửa, Xóa, Rút đề nghị, sau khi rút, sau khi TGĐ quyết) | 5/5 ô | H29, E65, R33, R34 |
| Biên và phân vùng | Mã nghiệp vụ mẫu: NV103, NV104; trong dải chưa có, trong dải đã có, chữ thường, dạng khác NV; thêm, sửa mã, sửa ô khác | 8/8 | H19, H20, E47 đến E51, R13 đến R16 |
| Bảng quyết định | Lời nhắc đánh số: có bút toán nhập bù × còn loại dùng gợi ý chưa khóa × quyền Sửa | 5/5 cột | H21, E52 đến E55 |
| Bảng quyết định | Ô Khách hàng của dự án: có bút toán (ghi sổ, Nháp, Đã hủy, không) × bỏ trống, đổi khách, giữ khách đã Ngừng dùng | 6/6 cột | H22, E56 đến E59, R17, R18 |
| Bảng quyết định | Dự án có khách hàng Đã gộp (thêm 24/12/2026, issue #79 việc 25, 33): gộp một lần, hai lần; đối tác giữ lại Đang dùng, Ngừng dùng, không còn tư cách Khách hàng; gửi đối tác giữ lại, gửi đối tác cũ, đổi khách khác, bỏ trống; dự án Đã đóng; chọn đối tác đã gộp cho dự án khác | 10/10 cột | H33, E93 đến E96, R57 |
| Đồng thời | Bỏ trống Khách hàng cùng lúc một dòng bút toán gắn dự án đang được lưu | 1/1 | E58 |
| Biên | Ngày kết thúc dự án: trước, bằng ngày bắt đầu | 2/2 | H23, R19 |
| Bảng quyết định | Hạng mục chi phí Đang dùng: được trừ × mất căn cứ, mất điều kiện hoặc lý do, mất hồ sơ; hạng mục LUONG | 5/5 cột | H24, E60, R20 đến R22 |
| Phân vùng | Câu 5e và câu Xóa 2b của hạng mục chi phí | 2/2 | R23, R24, R61 |
| Phân vùng | Script cập nhật PCT (trước là migration, đổi 24/12/2026 theo quyết định dữ liệu nạp sẵn làm bằng script): còn giá trị nạp sẵn, đã là Có, không có PCT, chạy lại; chạy thử không ghi; cột khác đã bị người dùng sửa; ghi nhật ký | 7/7 | H25, E61, E62, E90 đến E92 |
| Phụ thuộc | Lệnh cập nhật: gọi sai tham số, bước lỗi giữa chừng | 2/2 | R53 |
| Phân vùng | Tệp tải lên: bốn đuôi hợp lệ, đuôi chữ hoa; sai đuôi, không đuôi, đổi đuôi, nội dung loại khác được phép, tệp rỗng, webp và heic; bốn ô; màn hình và gửi thẳng | 10/10 vùng | H26, E63, E64, R25 đến R30 |
| Phụ thuộc | Tệp quá 20 MB; kho tệp lỗi (hai câu đã có) | 2/2 | R31, R32 |
| Danh sách | Cây tài khoản: lọc giữ cấp trên, lọc kèm tìm, lọc không ra dòng nào, ô tìm chỉ có khoảng trắng | 4/4 | H27, E66 đến E68 |
| Phân vùng | Ô Bắt buộc nguồn tiền: tài khoản trong, ngoài nhóm 111, 112; thêm và sửa | 3/3 | H28, E69 |
| Nhánh của biểu đồ | #12 Thêm tài khoản con: 4d, 4d1, 4e sau 4d; #13 nhánh 1a; #2 Khóa bước 4c; #3 Mở lại bước 5, 6; #5 Mở năm 5a đến 5j; #8 Ngừng dùng 3a, Xác nhận 2c | Đủ các nhánh trong phạm vi | Các case trên |
| Trạng thái × thao tác | Lựa chọn chính sách (thêm 24/12/2026, issue #88): năm chưa áp dụng, đã áp dụng chưa có bút toán ghi sổ, đã áp dụng có bút toán ghi sổ × Sửa ở hộp, Áp dụng cho năm, sửa gửi thẳng, áp dụng lần hai | 12/12 ô | H30, H31, E70, E73, E82, R41, R42 |
| Bảng quyết định | Kiểm lúc Áp dụng: 5a, 5c, 5d, 5e, 5f, 5g × sửa trên màn hình, gửi thẳng, giá trị mang từ năm trước; nhiều vi phạm một lần; dòng cố định, khóa lạ, quy chế của pháp nhân khác, quy chế bị xóa giữa chừng | 10/10 cột | H32, E78, E80, E81, R35 đến R40, R43, R45 |
| Biên | Ngưỡng tài sản cố định 0, 1, số lẻ, 13 và 14 chữ số; số tháng 0, 1, 36, 37, số lẻ | 10/10 | E79, R38, R39, R59 |
| Phụ thuộc | Mất mạng khi đọc lại lựa chọn đang sửa dở | 1/1 | E99 |
| Phân vùng | Điều kiện khóa 5b: bút toán Đã ghi sổ, Nháp, Đã hủy; năm khác; pháp nhân khác | 5/5 | H30, E71, E72 |
| Trạng thái | Giá trị đã sửa chưa áp dụng: giữ trên màn hình, tải lại trang, sửa về giá trị đề xuất, rời qua menu, đổi năm, đổi thẻ | 6/6 | E74 đến E77 |
| Đồng thời | Sửa lựa chọn cùng lúc bút toán ghi sổ đầu tiên của năm (chờ khóa kỳ; chạy song song); hai lệnh Áp dụng khác giá trị | 3/3 | E83 đến E85 |
| Phụ thuộc | Chờ khóa kỳ quá hạn; lỗi giữa chừng khi áp dụng | 2/2 | R46, R47 |
| Quyền | Có Sửa nhưng thiếu Đổi chính sách ở năm chưa áp dụng | 1/1 | R44 |
| Tương thích | Lệnh Áp dụng không kèm dữ liệu, như frontend bản trước | 1/1 | E82 |
| Thứ tự câu | Xác nhận ngừng dùng nguồn tiền: người đề nghị bị khóa và nguồn tiền còn số dư (issue #82) | 1/1 | E86 |
| Phân vùng | Tệp không đọc được (thêm 24/12/2026, issue #87): PDF, JPG, PNG bị cắt cụt hoặc hỏng; tệp lành dễ bị từ chối nhầm (dữ liệu thừa ở cuối, tệp nhỏ nhất, PDF có mật khẩu); màn hình và gửi thẳng | 9/9 vùng | E87 đến E89, R48 đến R52 |
| Giới hạn đã biết | PDF hỏng từ trang hai trở đi; JPG hỏng dữ liệu ảnh nhưng còn đủ các dấu | — | Không có case: chỉ mở trang đầu của PDF, không giải mã ảnh, xem plan nhóm 14 |
| Ngoài phạm vi | Số của tài khoản cấp trên trên sổ, xuất MISA, quy tắc ngoại tệ của dòng tiền, tin Lark lỗi, liên kết Xem sổ của nguồn tiền, quét mã độc (chủ dự án chốt không làm ngày 24/12/2026, issue #87) | — | Theo `out_of_scope` của story |
| Câu hỏi mở (issue #91) | Dải mã xét dạng nào (NV60, nv060)? | — | Giả định: đúng dạng NV cộng ba chữ số, không phân biệt hoa thường; R15 |
| Câu hỏi mở (issue #91) | "Dự án đã có bút toán" có tính bút toán Đã hủy không? | — | Giả định: như QT-09 a; E56 |
| Câu hỏi mở (issue #91) | Nhánh 1a khi nhiều pháp nhân cùng còn số dư; liên kết Xem sổ cho pháp nhân khác | — | Giả định: pháp nhân đang làm việc trước, liên kết chỉ cho pháp nhân đang làm việc; E20 |
| Câu hỏi mở (issue #91) | Gửi thẳng ô Bắt buộc nguồn tiền cho tài khoản ngoài nhóm 111, 112 | — | Giả định: backend giữ hành vi cũ, không có case |
| Đã trả lời (issue #84, 24/12/2026) | Nghiệp vụ mẫu tự thêm đã mang mã trong dải | — | BA giữ nguyên như đề xuất: khớp E47, R13, R14; R16 giữ (đổi mã sang mã trong dải vẫn bị chặn) |
| Câu hỏi mở (chưa tạo issue) | Việc 14: giá trị khác luật mang từ năm trước, không sửa, có gửi thông báo kiểm soát khi áp dụng không | — | Giả định: không gửi thêm; E81 |
| Câu hỏi mở (chưa tạo issue) | Việc 14: năm đã khóa thì nút Sửa còn hay ẩn | — | Giả định theo ví dụ của BA: còn nút, bấm thì hiện câu 5b; H30, E70 |
| Câu hỏi mở (chưa tạo issue) | Việc 14: đổi năm, đổi thẻ có tính là rời màn hình không | — | Giả định: có hỏi; E77 |
| Đã trả lời (issue #94) | Tệp PDF đặt mật khẩu mở có tính là không đọc được không | — | Có, không nhận (R54); PDF chỉ chặn sửa, chặn in thì nhận (E89) |
| Câu hỏi mở (chưa tạo issue) | Câu 2c đứng trước hay sau câu người đề nghị không còn quyền | — | Giả định: sau, theo thứ tự app đang chạy; không có case riêng |
| Giả định | Nguồn tiền bị chi quá: câu 3a ghi số âm hay số dương | — | Ghi số âm, vì dấu trừ cho biết quỹ đang âm; đặc tả chỉ có ví dụ số dương. Câu 1a của tài khoản không ghi dấu, câu theo đối tượng và nguyên tệ ghi dư Nợ hay dư Có; E103 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | 4.2 4d | 6427 có một bút toán đã ghi sổ 4.000.000 đ ở HL. KTT ở HL thêm tài khoản con dùng chung 64271, bấm Lưu, rồi bấm Thêm ở hộp hỏi | Hộp hỏi hiện câu 4d nêu 6427 và 64271, hai nút Thêm, Không. Bấm Thêm: lưu, hiện câu Đã thêm tài khoản 64271, dòng mới được chọn, nhật ký có dòng thêm tài khoản | PENDING | |
| H02 | QT-07 a | Sau H01, lập bút toán mới ở HL, tìm 6427 rồi 64271 | 6427 không chọn được; 64271 chọn được; bút toán cũ vẫn ghi ở 6427 | PENDING | |
| H03 | 4.2 bước 5 | 6428 chưa có bút toán nào. Thêm tài khoản con 64281, bấm Lưu | Không có hộp hỏi 4d; lưu ngay, hiện câu Đã thêm | PENDING | |
| H04 | 4.2 4d, 4e | 6427 có bút toán; HL chưa có quy chế chủ đề Tài khoản. Thêm 64272, bấm Lưu, bấm Thêm, rồi bấm Vẫn lưu | Hộp 4d hiện trước, sau đó hộp 4e; lưu xong nhật ký ghi lưu khi thiếu quy chế | PENDING | |
| H05 | 4.2 4d1 | 1121 đang gắn nguồn tiền VCB-HL Đang dùng của HL. KTT thêm 11211 dưới 1121, bấm Lưu | Không lưu, hiện câu 4d1 nêu VCB-HL; không có hộp hỏi 4d | PENDING | |
| H06 | 4.2 4d1 | VCB-HL chưa có bút toán. Xóa VCB-HL, thêm 11211 dưới 1121, rồi thêm lại nguồn tiền gắn 11211 | Thêm 11211 lưu được; nguồn tiền mới gắn 11211 gửi xác nhận được | PENDING | |
| H07 | 4.16 Ngừng dùng 3a | Nguồn tiền TCB-USD: số dư tiền Việt 0 đ, nguyên tệ 150,00 USD. Bấm Ngừng dùng | Không mở hộp gửi, hiện câu còn số dư nguyên tệ 150,00 USD; không có đề nghị nào được tạo | PENDING | |
| H08 | 4.16 Ngừng dùng, Xác nhận | Nguồn tiền VCB2-HL hết cả hai số dư. Gửi đề nghị ngừng dùng; TGĐ xác nhận | Đề nghị gửi được; sau khi xác nhận nguồn tiền Ngừng dùng | PENDING | |
| H09 | 4.2 1a | 1122 ở HL: số dư tổng 0 đ, USD dư Nợ 1.000. Bấm Ngừng dùng ở 1122 | Không đổi trạng thái, hiện câu còn số dư nguyên tệ có phần trong ngoặc, kèm liên kết Xem sổ | PENDING | |
| H10 | 4.2 1a | 6427 còn số dư 12.500.000 đ tại HL. Bấm Ngừng dùng, rồi bấm liên kết Xem sổ | Hiện câu còn số dư 12.500.000 đ tại Hoàn Long; liên kết mở sổ cái của 6427 | PENDING | |
| H11 | 4.2 bước 1 | Tài khoản riêng 64171 hết số dư ở mọi đối tượng, không danh mục nào gắn. Bấm Ngừng dùng, xác nhận | Hộp xác nhận như cũ; tài khoản thành Ngừng dùng, hiện câu Đã ngừng dùng | PENDING | |
| H12 | 4.4 Khóa 4c | Kỳ 12/2027 của HL là kỳ cuối năm, sáu điều kiện đạt, 5111 còn dư Có 5.000.000 đ. Bấm Khóa kỳ, rồi Khóa kỳ trong hộp | Hộp có dòng cảnh báo vàng của 5111, nằm dưới dòng của bước 4b; nút Khóa kỳ bấm được; kỳ khóa | PENDING | |
| H13 | 4.4 Khóa 4c | Kỳ 12/2027: 6427 còn dư Nợ 4.000.000 đ ghi thẳng; tài khoản con 64271 chưa có bút toán. Bấm Khóa kỳ | Có dòng cảnh báo của 6427; không có dòng của 64271 | PENDING | |
| H14 | Bảng 3.1 dòng 3, 19 | Giám đốc MD mở lại kỳ 09/2027 của MD (năm chưa phát hành). MD có một người giữ vai KTT | Tin kiểm soát gửi TGĐ HL và người giữ vai KTT của MD; người giữ vai KTT nhận thêm tin nhắc khóa lại; người mở không nhận | PENDING | |
| H15 | QT-84 f | HL có hai người giữ vai KTT là A và B. A mở lại kỳ 09/2027 | Tin kiểm soát gửi TGĐ HL và B; tin nhắc khóa lại chỉ gửi B; A không nhận tin nào | PENDING | |
| H16 | 4.3 5d | Pháp nhân chưa có năm. Mở năm 2027 từ 01/01/2027 đến 31/03/2027 (90 ngày), bấm Lưu, bấm Mở năm | Hộp hỏi năm đầu khác 12 tháng; lưu được, sinh 3 kỳ | PENDING | |
| H17 | QT-15 a | Pháp nhân chưa có năm. Mở biểu mẫu, nhập Năm 2025 (01/01/2025 đến 31/12/2025) | Ô chế độ kế toán của version gốc hiện chữ số liệu nhập bù, quy đổi từ Thông tư 133; lưu xong cột chế độ kế toán của năm 2025 hiện cùng chữ | PENDING | |
| H18 | Bảng 4.3 trường 2 | HL đã có năm 2027. Mở năm, biểu mẫu điền sẵn 2028; đổi ô Năm thành 2029, bấm Lưu | Ngày bắt đầu vẫn 01/01/2028, ngày kết thúc 31/12/2028; lưu bị chặn bằng câu 5f | PENDING | |
| H19 | 4.11 bước 2 | Danh mục chỉ có 56 nghiệp vụ nạp sẵn. Bấm Thêm nghiệp vụ mẫu, nhập đủ, bấm Lưu | Ô mã điền sẵn NV104; lưu được, hiện câu Đã thêm | PENDING | |
| H20 | 4.11 bước 2 | Đã có NV104, NV105 tự thêm. Bấm Thêm nghiệp vụ mẫu | Ô mã điền sẵn NV106 | PENDING | |
| H21 | 4.17 1a | HL có bút toán nhập bù năm 2025 đã có số, chưa lập chứng từ nào trên Finny; 5 loại chứng từ đang dùng gợi ý, quy tắc chưa khóa. Mở màn Đánh số chứng từ | Hiện lời nhắc Còn 5 loại chứng từ; bấm Thiết lập cho một loại lưu được, lời nhắc còn 4 | PENDING | |
| H22 | Bảng 4.15 trường 4 | Dự án DA-2027-01 có khách hàng An Phát và có bút toán. Sửa, đổi sang khách hàng khác, bấm Lưu | Lưu được, hiện câu Đã lưu | PENDING | |
| H23 | 4.15 3b | Thêm dự án có ngày bắt đầu và ngày kết thúc cùng là 15/03/2027 | Lưu được | PENDING | |
| H24 | 4.8 Sửa 1a | Hạng mục không được trừ Đang dùng, có căn cứ pháp lý và lý do, không có hồ sơ bắt buộc. Sửa tên, bấm Lưu | Lưu được: không xét hồ sơ | PENDING | |
| H25 | QT-45 c | Sau khi chạy script cập nhật dữ liệu nạp sẵn với `--apply`; HL chưa có quy chế chủ đề Chứng từ. Mở Sửa loại chứng từ PCT, bấm Lưu | Ô Mẫu tự thiết kế là Có; lưu không có cảnh báo thiếu quy chế | PENDING | |
| H26 | 2.3 dòng 17 | Ở từng ô trong bốn ô tệp (bản chụp thông báo, báo cáo tài chính đã nộp, văn bản đã ký, xác nhận mở tài khoản) chọn lần lượt một tệp PDF, JPG, JPEG, PNG đúng nội dung | Ô nhận tệp, hiện tên tệp; lưu bản ghi thì tệp gắn vào | PENDING | |
| H27 | 4.1 bước 4 | Cây tài khoản có 64171 riêng của HL. Chọn bộ lọc Chỉ tài khoản riêng | 64171 hiện cùng 6417 và 641 phía trên; hai dòng cấp trên hiện bình thường, không xám | PENDING | |
| H28 | Bảng 4.2 trường 17 | Mở biểu mẫu thêm tài khoản con dưới 1121; rồi dưới 6427; rồi Sửa 331 | Dưới 1121 có ô Bắt buộc nguồn tiền (bật sẵn, khóa); dưới 6427 và ở 331 không có ô này | PENDING | |
| H29 | QT-93 f | Năm 2027 của HL có đề nghị sửa ngày phát hành đang chờ TGĐ. Người đề nghị mở danh sách năm, di chuột vào Sửa, Xóa | Hai nút mờ, không ẩn, hiện chữ Đang chờ Tổng giám đốc xác nhận; có nút Rút đề nghị | PENDING | |
| H30 | 4.7 Lựa chọn bước 3, 5b (issue #88) | HL có bút toán nhập bù đã ghi sổ ngày 03/01/2027, năm 2027 chưa áp dụng. KTT bấm Sửa ở Ngưỡng ghi nhận tài sản cố định, đổi 30.000.000 đ thành 20.000.000 đ, chọn quy chế 01/2027/QC-HL, nhập lý do, bấm Lưu ở hộp; bấm Áp dụng cho năm; rồi bấm Sửa ở một lựa chọn | Sau Lưu ở hộp: hộp đóng, bảng hiện 20.000.000 đ, năm vẫn ghi chưa áp dụng. Sau Áp dụng: hiện "Đã áp dụng lựa chọn chính sách năm 2027 cho Hoàn Long", Ngưỡng 20.000.000 đ, mười lựa chọn còn lại theo giá trị đề xuất. Bấm Sửa: không mở hộp, hiện "Năm 2027 đã có bút toán ghi sổ nên lựa chọn chính sách của năm không đổi được. Hãy khai báo giá trị mới cho năm 2028" | PENDING | |
| H31 | 4.7 Lựa chọn bước 3, 4 (issue #88) | Năm 2028 của HL đã mở, chưa áp dụng, chưa có bút toán ghi sổ. Không sửa gì, bấm Áp dụng cho năm; rồi bấm Sửa ở Số tháng phân bổ công cụ dụng cụ tối đa, đổi 36 thành 24 kèm quy chế và lý do, bấm Lưu | Áp dụng: lưu 11 giá trị đề xuất, hiện câu Đã áp dụng cho năm 2028. Sửa sau đó: lưu ngay như trước, bảng hiện 24 tháng | PENDING | |
| H32 | 4.7 Lựa chọn bước 5 (issue #88) | Năm chưa áp dụng. Sửa Ngưỡng thành 20.000.000 đ và Số tháng thành 24, mỗi giá trị đủ quy chế và lý do. Bấm Áp dụng cho năm | Nhật ký có dòng Đổi chính sách cho từng giá trị đã sửa, ghi giá trị trước (đề xuất) và sau; TGĐ và người nhận tin kiểm soát nhận một thông báo cho mỗi lựa chọn khác luật, cùng chữ với thông báo khi sửa năm đã áp dụng | PENDING | |
| H33 | Bảng 4.15 trường 4 (issue #79 việc 25, 33) | Dự án DA-2027-01 có khách hàng An Phát. Ở danh bạ đối tác gộp An Phát vào Sao Mai. Mở danh sách dự án, lọc Khách hàng, mở biểu mẫu Sửa | Danh sách, bộ lọc và ô Khách hàng của biểu mẫu đều hiện Sao Mai, không còn An Phát | PENDING | |
| H34 | Bảng 4.16 trường 5 (issue #79 việc 32) | Thêm nguồn tiền loại Ngân hàng, mở ô Ngân hàng, gõ "nước ngoài"; xóa chữ, chọn Vietcombank. Đổi loại sang Ví điện tử | Danh sách không có dòng "Ngân hàng nước ngoài"; chọn được Vietcombank. Ví điện tử: ô Nhà cung cấp ví không gợi ý dòng này, gõ tên vẫn được | PENDING | |
| E01 | 4.2 4d | Như H01, bấm Không ở hộp hỏi | Hộp đóng, biểu mẫu còn mở với dữ liệu đã nhập; không có tài khoản 64271 | PENDING | |
| E02 | QT-09 a | Cấp trên chỉ có một bút toán Nháp. Thêm tài khoản con dùng chung | Vẫn hiện hộp hỏi 4d | PENDING | |
| E03 | QT-09 a | Cấp trên chỉ có bút toán Đã hủy. Thêm tài khoản con | Không hỏi 4d, lưu ngay | PENDING | |
| E04 | 4.2 4d | 1388 dùng chung chỉ có bút toán ở HL. Ở MD thêm tài khoản con riêng của MD dưới 1388; rồi thêm tài khoản con dùng chung | Con riêng của MD: không hỏi. Con dùng chung: hỏi 4d | PENDING | |
| E05 | QT-07 b | 1388 có bút toán ở HL. Ở HL thêm con riêng 13881, bấm Thêm. Rồi ở MD lập bút toán vào 1388 | Có hỏi 4d; sau khi thêm, HL không chọn được 1388, MD vẫn chọn được | PENDING | |
| E06 | 4.2 4d (e2e) | P chưa có bút toán. Chạy cùng lúc nhiều lần: một lệnh thêm tài khoản con dùng chung dưới P không kèm xác nhận, và một lệnh ghi sổ bút toán vào P | Mỗi lần chỉ có một trong hai: bút toán bị từ chối vì P đã có tài khoản con, hoặc lệnh thêm trả mã cần xác nhận. Không lần nào tài khoản con được lưu không hỏi mà P đã có bút toán | PENDING | |
| E07 | 4.2 4d | Gửi thẳng lệnh thêm tài khoản con kèm cờ xác nhận khi cấp trên không có bút toán | Lưu bình thường | PENDING | |
| E08 | 4.2 4d1 | 1121 vừa gắn nguồn tiền Đang dùng vừa có bút toán. Thêm 11211 | Hiện câu 4d1; không hiện hộp hỏi 4d | PENDING | |
| E09 | 4.2 4d1 | 1121 chỉ gắn nguồn tiền đang chờ TGĐ xác nhận thêm. Lần khác: chỉ gắn nguồn tiền Ngừng dùng có đề nghị Dùng lại đang chờ. Thêm 11211 | Cả hai lần đều bị chặn bằng câu 4d1 | PENDING | |
| E10 | 4.2 4d1 | 1121 chỉ gắn một nguồn tiền Ngừng dùng, không có đề nghị nào chờ. Thêm 11211 | Không bị chặn bởi 4d1 | PENDING | |
| E11 | 4.2 4d1 | 1121 gắn hai nguồn tiền Đang dùng của MD. Người thêm ở HL không có quyền Xem ở MD; thêm tài khoản con dùng chung | Câu 4d1 dạng ghi số lượng "2 nguồn tiền", không có mã nguồn tiền | PENDING | |
| E12 | 4.2 4d1 | 1121 chỉ gắn nguồn tiền của MD. Ở HL thêm tài khoản con riêng của HL dưới 1121 | Không bị chặn bởi 4d1 | PENDING | |
| E13 | 4.2 4d1 (e2e) | 1121 chưa gắn nguồn tiền. Chạy cùng lúc: thêm tài khoản con dưới 1121 và thêm nguồn tiền gắn 1121 | Chỉ một lệnh thành công; không có trạng thái 1121 vừa có tài khoản con vừa gắn nguồn tiền mới | PENDING | |
| E14 | 4.16 Ngừng dùng 3a | TCB-USD hết nguyên tệ, còn 12.000 đ tiền Việt. Bấm Ngừng dùng | Hiện câu còn số dư với số tiền Việt 12.000 đ | PENDING | |
| E15 | 4.16 Ngừng dùng 3a | Nguồn tiền VND còn 12.500.000 đ. Bấm Ngừng dùng | Hiện câu còn số dư 12.500.000 đ; không tạo đề nghị | PENDING | |
| E16 | 4.16 Ngừng dùng 3a | TCB-USD còn 150,00 USD và 3.800.000 đ. Bấm Ngừng dùng | Hiện câu còn số dư với số tiền Việt | PENDING | |
| E17 | 4.16 Xác nhận 2c | Đề nghị ngừng dùng TCB-USD gửi lúc hết số dư. Trước khi TGĐ xác nhận, có bút toán làm nguồn tiền còn 150,00 USD, tiền Việt 0 đ. TGĐ bấm Xác nhận | Không xác nhận được, hiện câu 2c; đề nghị vẫn Chờ xác nhận, nguồn tiền vẫn Đang dùng | PENDING | |
| E18 | 4.16 Xác nhận 2c (e2e) | Nguồn tiền hết số dư, có đề nghị ngừng dùng đang chờ. Chạy cùng lúc nhiều lần: TGĐ xác nhận và một lệnh ghi sổ bút toán có dòng gắn nguồn tiền | Mỗi lần chỉ có một trong hai: xác nhận bị từ chối bằng mã của 2c, hoặc bút toán bị từ chối vì nguồn tiền đã Ngừng dùng. Không lần nào nguồn tiền Ngừng dùng mà còn số dư | PENDING | |
| E19 | 4.2 1a | 131 ở HL: An Phát dư Nợ 5.000.000 đ, một khách khác dư Có 5.000.000 đ, số dư tổng 0. Bấm Ngừng dùng | Hiện câu còn số dư theo đối tượng công nợ, nêu An Phát dư Nợ 5.000.000 đ | PENDING | |
| E20 | 4.2 1a | 1388 dùng chung hết số dư ở HL, còn số dư ở MD. KTT ở HL có quyền Xem ở MD, bấm Ngừng dùng | Hiện câu còn số dư tại Mindra; không có liên kết Xem sổ (giả định) | PENDING | |
| E21 | 4.2 1a | Như E20, người bấm không có quyền Xem ở MD | Câu chỉ nêu còn số dư ở một pháp nhân khác; không tên pháp nhân, không số tiền, không liên kết | PENDING | |
| E22 | 4.2 1a | Người có quyền Xóa ở FIN-02 nhưng không có quyền Xem FIN-13 bấm Ngừng dùng ở tài khoản còn số dư; lần khác ở tài khoản còn nguyên tệ | Câu không có số tiền, không liên kết; câu nguyên tệ không có phần trong ngoặc. Nội dung trả về từ máy chủ cũng không chứa số tiền | PENDING | |
| E23 | 4.2 1a | 1122 số dư tổng 0, còn cả EUR và USD. Bấm Ngừng dùng | Câu nêu EUR (mã đứng đầu theo chữ cái) | PENDING | |
| E24 | Sơ đồ #13 | Tài khoản còn số dư và còn tài khoản con Đang dùng. Bấm Ngừng dùng | Hiện câu 1a, không hiện câu 1b | PENDING | |
| E25 | QT-10 | Tài khoản chỉ có một bút toán Nháp, chưa có bút toán ghi sổ. Bấm Ngừng dùng | Không bị chặn bởi 1a | PENDING | |
| E26 | 4.2 1a (e2e) | Tài khoản hết số dư. Chạy cùng lúc nhiều lần: lệnh ngừng dùng và lệnh ghi sổ một bút toán vào tài khoản | Mỗi lần chỉ có một trong hai: ngừng dùng bị từ chối bằng mã còn số dư, hoặc bút toán bị từ chối vì tài khoản đã Ngừng dùng. Không lần nào tài khoản Ngừng dùng mà còn số dư | PENDING | |
| E27 | 4.4 Khóa 4c | Kỳ 11/2027, 5111 còn dư Có 5.000.000 đ. Bấm Khóa kỳ | Hộp không có dòng cảnh báo tài khoản còn số dư | PENDING | |
| E28 | 4.4 Khóa 4c | Kỳ 12/2027: 5111, 6427 và 911 cùng còn số dư | Ba dòng cảnh báo, mỗi tài khoản một dòng, theo số hiệu | PENDING | |
| E29 | 4.4 Khóa 4c | Pháp nhân có năm tài chính kết thúc 30/06/2028; 5111 còn số dư. Mở hộp khóa kỳ 06/2028, rồi kỳ 12/2027 | Kỳ 06/2028 có dòng cảnh báo; kỳ 12/2027 không có | PENDING | |
| E30 | 4.4 Khóa 4c | Kỳ 12/2027: 1121 (tài sản) còn số dư; 5113 có phát sinh Nợ và Có bằng nhau | Không có dòng cho 1121 và 5113 | PENDING | |
| E31 | 4.4 Khóa 4c | Kỳ 12/2027: 5111 dư Nợ 2.000.000 đ (ngược bên) | Có dòng cảnh báo, số dư hiện 2.000.000 đ | PENDING | |
| E32 | 4.4 Khóa 4c | 5111 chỉ có bút toán Nháp ngày 31/12/2027 (điều kiện b chưa đạt) | Không có dòng cảnh báo của 5111; dòng điều kiện bút toán Nháp chưa đạt như cũ | PENDING | |
| E33 | QT-84 f | HL chỉ có một người giữ vai KTT và chính người đó mở lại kỳ | Tin kiểm soát chỉ gửi TGĐ; không có tin nhắc khóa lại | PENDING | |
| E34 | QT-84 f | Ô KTT đứng tên của HL là X, X không giữ vai KTT; Y giữ vai KTT. Giám đốc mở lại kỳ | Y nhận tin kiểm soát và tin nhắc khóa lại; X không nhận | PENDING | |
| E35 | QT-84 f | HL có hai người giữ vai KTT, một người đang bị khóa tài khoản. TGĐ mở lại kỳ | Chỉ người còn hoạt động nhận tin | PENDING | |
| E36 | 4.4 Mở lại 4a | KTT A gửi đề nghị mở lại kỳ của năm đã phát hành; TGĐ xác nhận. HL có A và B giữ vai KTT | Tin nhắc khóa lại gửi B, không gửi A | PENDING | |
| E37 | QT-13 d | Năm đầu từ 15/10/2026 đến 31/12/2027 (ngắn hơn 15 tháng, cuối quý). Lưu, bấm Mở năm | Lưu được sau hộp hỏi | PENDING | |
| E38 | 4.3 5d | Năm đầu từ 01/01/2027, ngày kết thúc 20/05/2027 | Không lưu, câu phải kết thúc ngày cuối quý gợi ý 30/06/2027 | PENDING | |
| E39 | 4.3 5d | Năm đầu từ 01/01/2027, ngày kết thúc 15/02/2028 | Không lưu, câu cuối quý gợi ý 31/12/2027 (quý sau làm năm tròn 15 tháng) | PENDING | |
| E40 | 4.3 5d | Năm đầu từ 15/11/2027 đến 31/12/2027 | Không lưu, câu năm đầu ngắn hơn 90 ngày gợi ý 31/12/2028 | PENDING | |
| E41 | QT-13 d | Năm đầu từ 02/01/2027 đến 31/03/2027 (89 ngày) | Không lưu, câu ngắn hơn 90 ngày gợi ý 31/03/2028 | PENDING | |
| E42 | 4.3 bước 5 | HL đã có năm 2027. Mở năm 2028 với ngày bắt đầu 15/02/2028 (không liền năm trước, không đầu quý) | Ô Ngày bắt đầu chỉ hiện câu 5b | PENDING | |
| E43 | 4.3 bước 5 | HL đã có năm 2027. Mở năm với Năm 2030, ngày bắt đầu 01/04/2028, ngày kết thúc 31/03/2029 | Ô Năm hiện câu 5f và ô Ngày bắt đầu hiện câu 5b cùng lúc, mỗi ô một câu | PENDING | |
| E44 | 4.3 bước 5 | Năm đầu: ngày kết thúc trước ngày bắt đầu và không phải cuối quý | Ô Ngày kết thúc chỉ hiện câu 5j | PENDING | |
| E45 | Bảng 4.3 trường 2 | Pháp nhân chưa có năm, biểu mẫu điền 2027. Đổi ô Năm thành 2026 | Hai ngày thành 01/01/2026 và 31/12/2026 | PENDING | |
| E46 | QT-15 a | Năm đầu bắt đầu 31/12/2025; lần khác bắt đầu 01/01/2026 | 31/12/2025: chữ số liệu nhập bù. 01/01/2026: chữ Thông tư 99 | PENDING | |
| E47 | QT-48 a | Có sẵn nghiệp vụ tự thêm mang mã NV060 (tạo trước khi có dải). Sửa tên nghiệp vụ đó, bấm Lưu; rồi bấm Thêm nghiệp vụ mẫu | Lưu được; mã điền sẵn cho nghiệp vụ mới là NV104 | PENDING | |
| E48 | QT-48 a | Thêm nghiệp vụ mẫu với mã BH-01 | Lưu được | PENDING | |
| E49 | QT-48 a | Thêm nghiệp vụ mẫu, sửa mã điền sẵn thành NV104 khi chưa có NV104 | Lưu được | PENDING | |
| E50 | QT-48 b | Sửa nghiệp vụ nạp sẵn NV005 (đổi từ khóa), bấm Lưu | Lưu được, không dính câu 4a1 | PENDING | |
| E51 | 4.11 4a (e2e) | Hai lệnh thêm cùng lúc với cùng mã NV104 | Một lệnh lưu, lệnh kia nhận mã lỗi trùng mã | PENDING | |
| E52 | 4.17 1a | Mọi loại chứng từ đã có quy tắc riêng hoặc gợi ý đã khóa | Không có lời nhắc | PENDING | |
| E53 | 4.17 1a | Pháp nhân chưa có bút toán nào, 6 loại đang dùng gợi ý | Lời nhắc Còn 6 loại chứng từ | PENDING | |
| E54 | QT-73 h | Pháp nhân đã ghi sổ chứng từ đầu tiên của Phiếu chi trên Finny (gợi ý của Phiếu chi đã khóa), 5 loại còn lại chưa | Lời nhắc Còn 5 loại chứng từ | PENDING | |
| E55 | 4.17 1a | Như H21, người xem không có quyền Sửa | Hiện câu nhờ người có quyền Sửa thiết lập | PENDING | |
| E56 | Bảng 4.15 trường 4 | Dự án có khách hàng, chỉ có bút toán Đã hủy. Bỏ trống Khách hàng, bấm Lưu. Lần khác: chỉ có bút toán Nháp | Đã hủy: lưu được. Nháp: bị chặn (giả định như QT-09 a) | PENDING | |
| E57 | Bảng 4.15 trường 4 | Dự án có bút toán, khách hàng đã chọn nay Ngừng dùng. Lần khác: nay không còn tư cách Khách hàng (việc 33). Sửa tên dự án, bấm Lưu | Ô Khách hàng vẫn hiện khách cũ; lưu được | PENDING | |
| E58 | Bảng 4.15 trường 4 (e2e) | Dự án có khách hàng, chưa có bút toán. Một giao dịch đang chèn dòng bút toán gắn dự án và chưa kết thúc; gửi lệnh sửa bỏ trống Khách hàng | Lệnh sửa chờ giao dịch kia; giao dịch kia hoàn tất thì lệnh sửa bị từ chối bằng mã đã có bút toán; giao dịch kia hủy thì lệnh sửa lưu được | PENDING | |
| E59 | Bảng 4.15 trường 4 | Dự án nội bộ (không khách hàng) đã có bút toán. Sửa tên, bấm Lưu | Lưu được | PENDING | |
| E60 | QT-41 d | Hạng mục LUONG thiếu căn cứ pháp lý. Sửa tên, bấm Lưu | Lưu được | PENDING | |
| E61 | QT-76 e (e2e) | Database có PCT với ô Mẫu tự thiết kế đã là Có; chạy script với `--apply`. Lần khác chạy script với `--apply` hai lần trên database nạp sẵn | Không đổi gì thêm; sau lần đầu PCT là Có, lần hai không đổi dòng nào và in PCT đã đúng | PENDING | |
| E62 | QT-76 e (e2e) | Database không có loại chứng từ mã PCT; chạy script với `--apply` | Script chạy xong, in không tìm thấy PCT, không tạo loại chứng từ nào | PENDING | |
| E63 | 2.3 dòng 17 | Chọn tệp HOP-DONG.PDF và anh.JPG (đuôi chữ hoa) đúng nội dung | Nhận tệp | PENDING | |
| E64 | 2.3 dòng 17 | Chọn tệp nội dung PDF nhưng mang đuôi .png | Không nhận, hiện câu tệp không hợp lệ (MSG-CHUNG-27) | PENDING | |
| E65 | QT-93 f | Như H29: người khác có quyền Sửa xem dòng năm đó; rồi người đề nghị rút đề nghị; lần khác TGĐ từ chối | Người khác không thấy Rút đề nghị, hai nút vẫn mờ. Sau khi rút hoặc sau khi TGĐ quyết: Sửa, Xóa bấm được lại | PENDING | |
| E66 | 4.1 bước 4 | Lọc Chỉ tài khoản riêng, đồng thời gõ từ khóa 6417 | Hiện 64171 cùng 6417, 641; tài khoản riêng khác không khớp từ khóa không hiện | PENDING | |
| E67 | QT-93 j | Lọc Chỉ tài khoản riêng ở pháp nhân chưa có tài khoản riêng | Hiện câu không tìm thấy, không có dòng cấp trên nào | PENDING | |
| E68 | QT-93 j | Ô tìm của cây tài khoản chỉ có ba khoảng trắng, đang lọc Loại Chi phí | Hiện lại toàn bộ tài khoản khớp bộ lọc, không báo lỗi | PENDING | |
| E69 | Bảng 4.2 trường 17 | Sửa tài khoản 1121 | Có ô Bắt buộc nguồn tiền | PENDING | |
| E70 | 4.7 5b | Năm 2027 của HL đã áp dụng và có bút toán ghi sổ. KTT mở Lựa chọn chính sách năm 2027, bấm Sửa lần lượt ở vài lựa chọn | Mọi lựa chọn không phải dòng cố định vẫn có nút Sửa; bấm nút nào cũng không mở hộp, hiện câu 5b. Dòng 1 và dòng 10 không có nút Sửa như cũ | PENDING | |
| E71 | QT-36 a | Năm 2027 đã áp dụng, chỉ có bút toán Nháp; lần khác chỉ có bút toán Đã hủy. Bấm Sửa một lựa chọn, đổi giá trị hợp lệ, Lưu | Cả hai lần: hộp mở, lưu được, không có câu 5b | PENDING | |
| E72 | QT-36 a | Năm 2027 của HL đã áp dụng và có bút toán ghi sổ. Năm 2028 của HL đã áp dụng, chưa có bút toán. Năm 2027 của MD đã áp dụng, chưa có bút toán. Bấm Sửa ở từng nơi | Năm 2027 của HL: câu 5b. Năm 2028 của HL và năm 2027 của MD: sửa và lưu được | PENDING | |
| E73 | 4.7 5b | Năm 2027 đã áp dụng, chưa có bút toán ghi sổ. KTT mở hộp Sửa một lựa chọn và để đó; một bút toán của năm 2027 được ghi sổ; KTT bấm Lưu ở hộp | Không lưu, hiện câu 5b; đóng hộp thì bảng tải lại và mọi nút Sửa đều dẫn tới câu 5b | PENDING | |
| E74 | Issue #88 mục 1 | Năm chưa áp dụng. Sửa Ngưỡng thành 20.000.000 đ, Lưu ở hộp; tải lại trang và đồng ý rời | Bảng về 30.000.000 đ, năm vẫn chưa áp dụng; không có lựa chọn nào của năm được lưu, nhật ký không có dòng nào | PENDING | |
| E75 | Issue #88 mục 1 | Năm chưa áp dụng. Sửa Ngưỡng thành 20.000.000 đ rồi sửa lại về 30.000.000 đ như đề xuất; bấm sang mục khác của menu; lần khác bấm Áp dụng cho năm | Rời màn hình không bị hỏi. Áp dụng: lưu 11 giá trị đề xuất, không có dòng nhật ký hay thông báo nào về Ngưỡng | PENDING | |
| E76 | MSG-CHUNG-37 (issue #88) | Năm chưa áp dụng. Lần một chưa sửa gì, lần hai đã sửa một giá trị và Lưu ở hộp. Bấm sang mục khác của menu | Lần một: rời ngay, không hỏi. Lần hai: hiện "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?" với Ở lại, Vẫn rời đi; Ở lại giữ giá trị đã sửa trên bảng; Vẫn rời đi thì rời, quay lại thấy giá trị đề xuất | PENDING | |
| E77 | MSG-CHUNG-37 (giả định) | Năm 2027 chưa áp dụng, đã sửa một giá trị. Đổi sang năm 2028 ở ô chọn năm; lần khác bấm sang thẻ Quy chế | Cả hai lần đều hỏi như E76; Ở lại thì vẫn ở năm 2027 với giá trị đã sửa | PENDING | |
| E78 | 4.7 5d | Năm chưa áp dụng. Sửa Ngưỡng thành 20.000.000 đ, chọn quy chế 02/2027/QC-HL chưa có tệp bản đã ký, nhập lý do, Lưu ở hộp, bấm Áp dụng cho năm | Vẫn lưu, hiện câu Đã áp dụng; lựa chọn hiện nhãn Thiếu tệp và lời nhắc nên đính kèm tệp | PENDING | |
| E79 | 4.7 5f, 5g (biên) | Năm chưa áp dụng. Sửa Ngưỡng thành 1 đ; Số tháng thành 1, lần khác 36 (đúng luật); đủ quy chế, lý do cho giá trị khác luật. Bấm Áp dụng cho năm | Lưu được cả ba giá trị | PENDING | |
| E80 | 4.7 bước 3, QT-36 f | Năm 2027 đã áp dụng Ngưỡng 20.000.000 đ kèm quy chế, lý do. Năm 2028 chưa áp dụng đang đề xuất 20.000.000 đ. Sửa về 30.000.000 đ, bỏ quy chế và lý do, Lưu ở hộp, bấm Áp dụng cho năm | Lưu 30.000.000 đ không cần quy chế; nhật ký ghi trước 20.000.000 đ, sau 30.000.000 đ; không có thông báo khác luật cho Ngưỡng | PENDING | |
| E81 | 4.7 bước 3 (giả định) | Như E80 nhưng không sửa gì ở năm 2028, bấm Áp dụng cho năm | Lưu 20.000.000 đ kèm quy chế, lý do mang từ năm 2027; nhật ký ghi một dòng áp dụng; không gửi thêm thông báo kiểm soát | PENDING | |
| E82 | Tương thích (e2e) | Năm chưa áp dụng. Gửi thẳng lệnh Áp dụng không có dữ liệu; lần khác (năm khác) với danh sách giá trị rỗng | Cả hai: lưu 11 giá trị đề xuất, trả kết quả và mã lỗi như bản trước | PENDING | |
| E83 | QT-36 a (e2e) | Năm 2027 đã áp dụng, chưa có bút toán ghi sổ. Một giao dịch ghi sổ bút toán đầu tiên của năm đang giữ kỳ 01/2027 và chưa kết thúc; gửi lệnh sửa một lựa chọn | Lệnh sửa chờ giao dịch kia. Giao dịch kia hoàn tất: lệnh sửa bị từ chối bằng mã năm đã khóa, giá trị và nhật ký không đổi. Giao dịch kia hủy: lệnh sửa lưu được | PENDING | |
| E84 | QT-36 a (e2e) | Năm đã áp dụng, chưa có bút toán ghi sổ. Chạy cùng lúc nhiều lần (mỗi lần một năm mới): lệnh sửa một lựa chọn và lệnh ghi sổ bút toán đầu tiên của năm | Mỗi lần cả hai lệnh đều kết thúc, bút toán luôn ghi sổ được; lệnh sửa hoặc lưu được, hoặc bị từ chối bằng mã năm đã khóa, không có lỗi nào khác; sau đó mọi lệnh sửa của năm bị từ chối | PENDING | |
| E85 | 4.7 bước 3 (e2e) | Năm chưa áp dụng. Chạy cùng lúc hai lệnh Áp dụng, một lệnh với Ngưỡng 20.000.000 đ, một lệnh với 25.000.000 đ, cùng đủ quy chế, lý do | Một lệnh lưu, lệnh kia nhận mã năm đã áp dụng; năm có đúng 11 lựa chọn, Ngưỡng là của lệnh lưu được; nhật ký và thông báo chỉ của lệnh đó | PENDING | |
| E86 | 4.16 Xác nhận 6a, 2c (issue #82) | Đề nghị ngừng dùng nguồn tiền TCB-USD đang chờ. Trước khi TGĐ xác nhận: tài khoản của người đề nghị bị khóa, và một bút toán làm nguồn tiền còn 150,00 USD. TGĐ bấm Xác nhận | Chỉ hiện một câu: câu tài khoản của người đề nghị đang bị khóa; không hiện câu 2c. Đề nghị vẫn Chờ xác nhận. Mở khóa người đề nghị rồi xác nhận lại: hiện câu 2c | PENDING | |
| E87 | 2.3 dòng 17 | Ở một ô tệp chọn lần lượt: PDF đã lưu nhiều lần (có nhiều dấu kết thúc), PDF có dòng trống sau dấu kết thúc, ảnh JPG từ điện thoại có dữ liệu thêm sau phần ảnh, ảnh PNG có byte thừa sau khối cuối | Cả bốn tệp được nhận | PENDING | |
| E88 | 2.3 dòng 17 | Chọn tệp PDF một trang trắng nhỏ nhất, ảnh PNG 1×1, ảnh JPG 1×1 | Cả ba tệp được nhận | PENDING | |
| E89 | 2.3 dòng 17 (issue #94) | Chọn tệp PDF chỉ đặt mật khẩu chặn sửa, chặn in; mở xem không cần mật khẩu | Tệp được nhận | PENDING | |
| E90 | Script nạp sẵn (e2e) | Database nạp sẵn, PCT còn là Không. Chạy script không có `--apply` | In ra bước `pct-custom-form` sẽ đổi PCT từ Không thành Có; database không đổi gì: PCT vẫn là Không, nhật ký không có dòng mới | PENDING | |
| E91 | Script nạp sẵn (e2e) | Người dùng đã đổi tên của PCT, ô Mẫu tự thiết kế còn là Không; lần khác người dùng đã tự bật ô này thành Có. Chạy script với `--apply` | Lần một: ô Mẫu tự thiết kế thành Có, tên người dùng đã sửa còn nguyên. Lần hai: dòng giữ nguyên, script in PCT đã là Có và không ghi gì | PENDING | |
| E92 | Script nạp sẵn (e2e) | Database nạp sẵn. Chạy script với `--apply` và `--run-by "Nguyễn Văn A"` | In kết quả từng bước; nhật ký có một dòng sửa loại chứng từ PCT, giá trị trước Không, sau Có, ghi người chạy lệnh | PENDING | |
| E93 | Bảng 4.15 trường 4 (e2e) | Khách hàng An Phát của dự án được gộp vào Sao Mai, sau đó Sao Mai được gộp vào Lan Chi | Danh sách và trang dự án hiện Lan Chi, đối tác giữ lại cuối cùng; dữ liệu dự án không bị ghi đè | PENDING | |
| E94 | Bảng 4.15 trường 4 (e2e) | Dự án có bút toán, khách hàng An Phát đã gộp vào Sao Mai; Sao Mai Đang dùng, Ngừng dùng, hoặc không còn tư cách Khách hàng. Sửa tên dự án, bấm Lưu; lần khác lưu từ biểu mẫu mở trước lúc gộp (còn gửi An Phát) | Cả hai lần lưu được, ô Khách hàng hiện Sao Mai; nhật ký chỉ ghi đổi tên, không ghi đổi khách hàng | PENDING | |
| E95 | Bảng 4.15 trường 4 (e2e) | Dự án Đã đóng có khách hàng đã gộp. Sửa tên, bấm Lưu | Lưu được, không báo dự án đã đóng nên không đổi khách hàng | PENDING | |
| E96 | Bảng 4.15 trường 4 (e2e) | Dự án có bút toán, khách hàng đã gộp. Lần một bỏ trống Khách hàng; lần hai đổi sang Lan Chi | Lần một bị chặn đúng câu của R17. Lần hai lưu được, nhật ký ghi khách hàng trước và sau | PENDING | |
| E97 | Bảng 4.16 trường 5 (e2e) | Nguồn tiền cũ đang mang "Ngân hàng nước ngoài": một nguồn Đang dùng, một nguồn Ngừng dùng. Mở biểu mẫu Sửa, đổi tên, bấm Lưu; rồi ngừng dùng, dùng lại | Ô Ngân hàng chỉ xem, vẫn hiện "Ngân hàng nước ngoài"; lưu được, ngân hàng và nhật ký không đổi ở ô này; ngừng dùng, dùng lại như thường | PENDING | |
| E98 | Bảng 4.16 trường 5 (e2e) | Đề nghị thêm nguồn tiền gửi trước khi lên bản mới, mang "Ngân hàng nước ngoài", đang Chờ xác nhận. TGĐ bấm Xác nhận; lần khác bấm Từ chối | Xác nhận được, nguồn tiền sang Đang dùng; từ chối được như thường | PENDING | |
| E99 | 4.7 bước 3 | Năm chưa áp dụng, đã sửa Ngưỡng trên màn hình. Mất mạng đúng lúc màn hình đọc lại dữ liệu | Bảng lựa chọn còn nguyên giá trị đã sửa; câu mất kết nối chỉ hiện ở phần không đọc lại được | PENDING | |
| E100 | 4.2 1a (e2e; FIN-03 QT-13.4 c, FIN-13 QT-37) | 331 ở HL: Minh An dư Nợ 5.000.000 đ, Sông Hồng dư Có 5.000.000 đ, số dư tổng 0. Bấm Ngừng dùng; gộp Minh An vào Sông Hồng; bấm Ngừng dùng lần nữa | Trước khi gộp: bị chặn, câu số dư theo đối tượng. Sau khi gộp: hai bên tính là một đối tượng, hết số dư, ngừng dùng được | PENDING | |
| E101 | 4.2 1a (e2e; FIN-13 QT-37) | Như E100 nhưng tiền Việt của mỗi bên bằng 0, Minh An dư Nợ 100 USD, Sông Hồng dư Có 100 USD | Trước khi gộp: bị chặn, câu số dư nguyên tệ. Sau khi gộp: ngừng dùng được | PENDING | |
| E102 | 4.2 1a, 4.16 3a (biên) | Nguồn tiền USD thu 0,10 và 0,20, chi 0,30. Lần khác: ba đối tượng của một tài khoản dư 0,10; 0,20 và -0,30 USD | Nguồn tiền hết số dư, ngừng dùng được. Tài khoản còn số dư theo từng đối tượng, câu nêu 0,30 USD, không nêu 0,00 USD | PENDING | |
| E103 | 4.16 3a (giả định) | Nguồn tiền VND bị chi quá, số dư trên sổ -12.500.000 đ. Bấm Ngừng dùng | Không mở hộp gửi, câu 3a ghi "còn số dư -12.500.000 đ" | PENDING | |
| R01 | 4.2 4d | Gửi thẳng lệnh thêm tài khoản con dưới tài khoản đã có bút toán, không kèm cờ xác nhận | Từ chối 409 với mã cần xác nhận, kèm số hiệu cấp trên và tài khoản con; không có tài khoản nào được tạo, không có dòng nhật ký | PENDING | |
| R02 | 4.2 4d1 | Gửi thẳng lệnh thêm tài khoản con dưới 1121 đang gắn nguồn tiền, kèm cờ xác nhận 4d | Vẫn từ chối bằng mã của 4d1; không tạo tài khoản | PENDING | |
| R03 | 4.16 Ngừng dùng 3a | Gửi thẳng đề nghị ngừng dùng nguồn tiền còn số dư | Từ chối 409 với mã còn số dư; không có đề nghị, không có tin gửi TGĐ | PENDING | |
| R04 | 4.16 Xác nhận 2c | Như E17 nhưng nguồn tiền còn 12.500.000 đ tiền Việt | Không xác nhận, câu 2c | PENDING | |
| R05 | 4.16 3b | Thêm nguồn tiền, chọn tài khoản 131, bấm Lưu | Không lưu, câu 3b theo chữ mới (tài khoản chi tiết thuộc nhóm 111 hoặc 112, như 1121) | PENDING | |
| R06 | 4.16 3j | Thêm nguồn tiền, không chọn tài khoản, bấm Lưu | Không lưu, câu 3j theo chữ mới | PENDING | |
| R07 | 4.2 1a | Gửi thẳng lệnh ngừng dùng tài khoản còn số dư | Từ chối 409 với mã còn số dư; trạng thái không đổi, không có dòng nhật ký | PENDING | |
| R08 | Khóa dòng (e2e) | Một giao dịch giữ dòng tài khoản quá thời gian chờ khóa; gửi lệnh ngừng dùng tài khoản đó | Lệnh trả lỗi sổ đang bận, không đổi gì; gửi lại sau khi giao dịch kia kết thúc thì chạy bình thường | PENDING | |
| R09 | 4.3 5d | Năm đầu từ 01/01/2027 đến 31/03/2028 (tròn 15 tháng). Bấm Lưu; lần khác gửi thẳng | Không lưu, câu năm đầu phải ngắn hơn 15 tháng, không gợi ý ngày; gửi thẳng bị từ chối cùng mã | PENDING | |
| R10 | 4.3 5d | Năm đầu từ 01/01/2027 đến 30/06/2028 | Không lưu, cùng câu của R09 | PENDING | |
| R11 | 4.3 5h | Để trống Năm và Ngày kết thúc, bấm Lưu | Hai ô đỏ, mỗi ô một câu 5h; không lưu | PENDING | |
| R12 | 4.3 5i | Dán "20a7" vào ô Năm | Câu 5i ở ô Năm; không hiện 5a, 5f | PENDING | |
| R13 | 4.11 4a1 | Thêm nghiệp vụ mẫu, sửa mã thành NV060 (chưa có), bấm Lưu; lần khác gửi thẳng | Không lưu, câu 4a1 nêu NV060; gửi thẳng bị từ chối cùng mã | PENDING | |
| R14 | 4.11 4a | Thêm nghiệp vụ mẫu với mã NV005 (nạp sẵn đã có) | Không lưu, câu 4a theo chữ mới; không hiện 4a1 | PENDING | |
| R15 | QT-48 a | Thêm nghiệp vụ mẫu với mã NV103; lần khác nv060 | Cả hai bị chặn bằng câu 4a1 | PENDING | |
| R16 | 4.11 4a1 | Sửa nghiệp vụ tự thêm NV104 chưa được dùng, đổi mã thành NV070 | Không lưu, câu 4a1 | PENDING | |
| R17 | Bảng 4.15 trường 4 | DA-2027-01 có khách hàng và có bút toán đã ghi sổ. Sửa, xóa trống ô Khách hàng, bấm Lưu | Không lưu, hiện câu không bỏ trống Khách hàng được | PENDING | |
| R18 | Bảng 4.15 trường 4 | Gửi thẳng lệnh sửa dự án của R17 với khách hàng trống | Từ chối 409 với mã mới; dự án không đổi | PENDING | |
| R19 | 4.15 3b | Ngày kết thúc 14/03/2027, ngày bắt đầu 15/03/2027 | Không lưu, câu 3b theo chữ mới | PENDING | |
| R20 | 4.8 Sửa 1a | Hạng mục không được trừ Đang dùng: xóa trống căn cứ pháp lý, bấm Lưu | Không lưu, câu riêng của hạng mục không được trừ (hai mục) | PENDING | |
| R21 | 4.8 Sửa 1a | Hạng mục không được trừ Đang dùng: xóa trống lý do không được trừ | Không lưu, cùng câu của R20 | PENDING | |
| R22 | 4.8 Sửa 1a | Hạng mục được trừ Đang dùng: bỏ hết hồ sơ bắt buộc | Không lưu, câu ba mục như cũ | PENDING | |
| R23 | 4.8 5e | Hạng mục tính chất Bán hàng, chọn tài khoản gợi ý 154 | Không lưu, câu 5e theo chữ mới (Hãy chọn tài khoản khác) | PENDING | |
| R24 | 4.8 Xóa 2b | Nhóm VP còn 3 hạng mục cấp 2. Bấm Xóa | Không xóa, câu 2b theo chữ mới | PENDING | |
| R25 | 2.3 dòng 17 | Ở từng ô trong bốn ô tệp chọn bang-ke.docx | Không nhận, câu tệp không đúng loại nêu tên tệp (MSG-CHUNG-28); không có lệnh tải lên nào | PENDING | |
| R26 | 2.3 dòng 17 | Chọn tệp văn bản thường đổi đuôi thành .pdf | Không nhận, câu tệp không hợp lệ (MSG-CHUNG-27) | PENDING | |
| R27 | 2.3 dòng 17 | Chọn tệp .png rỗng 0 byte | Không nhận, câu MSG-CHUNG-27 | PENDING | |
| R28 | 2.3 dòng 17 | Chọn tệp không có đuôi | Không nhận, câu MSG-CHUNG-28 | PENDING | |
| R29 | 2.3 dòng 17 | Gửi thẳng tệp .docx tới từng route tải tệp trong ba route của năm tài chính, quy chế, nguồn tiền | Từ chối với mã tệp không đúng loại; không có dòng tệp lưu, kho tệp không nhận gì | PENDING | |
| R30 | 2.3 dòng 17 | Gửi thẳng tệp ảnh webp mang đuôi .webp; lần khác tệp heic đổi đuôi thành .jpg | webp: mã tệp không đúng loại. heic đổi đuôi: mã tệp không hợp lệ | PENDING | |
| R31 | 4.3 5g | Chọn tệp PDF lớn hơn 20 MB ở một ô tệp | Câu tệp lớn hơn 20 MB như cũ | PENDING | |
| R32 | 4.3 5l | Kho tệp lỗi khi tải một tệp hợp lệ | Câu tải tệp không thành công như cũ; biểu mẫu giữ dữ liệu | PENDING | |
| R33 | QT-93 f | Năm 2027 có đề nghị sửa ngày phát hành đang chờ. Gửi thẳng lệnh sửa số văn bản thông báo của năm đó | Từ chối bằng mã mục đang chờ xác nhận; năm không đổi | PENDING | |
| R34 | QT-93 f | Năm có đề nghị đang chờ, chưa có dữ liệu. Gửi thẳng lệnh xóa năm | Từ chối bằng mã mục đang chờ xác nhận; năm còn nguyên | PENDING | |
| R35 | 4.7 5a | Năm chưa áp dụng. Sửa Ngưỡng thành 20.000.000 đ, không chọn quy chế, bấm Lưu ở hộp. Lần khác gửi thẳng lệnh Áp dụng kèm giá trị đó | Hộp không đóng, hiện câu 5a ở ô quy chế, bảng giữ 30.000.000 đ. Gửi thẳng: từ chối, nêu lựa chọn Ngưỡng và ô quy chế; năm vẫn chưa áp dụng, không lựa chọn nào được lưu | PENDING | |
| R36 | 4.7 5e | Như R35 nhưng có quy chế, để trống lý do | Hộp hiện "Chưa nhập Lý do. Hãy nhập Lý do". Gửi thẳng: từ chối với mã thiếu lý do của lựa chọn đó; không lưu gì | PENDING | |
| R37 | 4.7 5c | Năm chưa áp dụng. Sửa một lựa chọn, xóa trống căn cứ pháp lý, bấm Lưu ở hộp. Lần khác gửi thẳng lệnh Áp dụng | Hộp hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản". Gửi thẳng: từ chối với mã thiếu căn cứ; không lưu gì | PENDING | |
| R38 | 4.7 5f (biên) | Năm chưa áp dụng. Sửa Ngưỡng lần lượt thành 0, -1, 20.000.000,5, chữ abc. Lần khác gửi thẳng lệnh Áp dụng với từng giá trị | Mỗi lần hiện "Ngưỡng ghi nhận tài sản cố định phải lớn hơn 0. Hãy nhập lại". Gửi thẳng: từ chối, không lưu gì | PENDING | |
| R39 | 4.7 5g (biên) | Năm chưa áp dụng. Sửa Số tháng lần lượt thành 0, 37, 12,5. Lần khác gửi thẳng | Mỗi lần hiện "Số tháng phân bổ công cụ dụng cụ tối đa phải từ 1 đến 36. Hãy nhập lại". Gửi thẳng: từ chối, không lưu gì | PENDING | |
| R40 | 4.7 bước 3 (issue #88 mục 2) | Gửi thẳng lệnh Áp dụng với Ngưỡng 20.000.000 đ thiếu quy chế, Số tháng 37 và một lựa chọn khác hợp lệ | Từ chối một lần, trả vi phạm của cả hai lựa chọn, mỗi vi phạm nêu lựa chọn và ô; không lựa chọn nào được lưu, năm vẫn chưa áp dụng, nhật ký và thông báo không có gì | PENDING | |
| R41 | 4.7 5b | Năm 2027 đã áp dụng và có bút toán ghi sổ. Gửi thẳng lệnh sửa một lựa chọn với giá trị hợp lệ | Từ chối bằng mã năm đã khóa, kèm năm 2027 và năm 2028; giá trị và nhật ký không đổi; không có thông báo | PENDING | |
| R42 | 4.7 5b, bước 3 | Năm 2027 đã áp dụng (lần một chưa có, lần hai đã có bút toán ghi sổ). Gửi thẳng lệnh Áp dụng lần nữa kèm giá trị mới | Cả hai lần từ chối bằng mã năm đã áp dụng; các giá trị đã lưu còn nguyên | PENDING | |
| R43 | 4.7 bước 3, Bảng 4.7b | Năm chưa áp dụng. Gửi thẳng lệnh Áp dụng: lần một đổi giá trị của dòng 1 (cố định); lần hai kèm một khóa lựa chọn không có; lần ba một lựa chọn xuất hiện hai lần; lần bốn quy chế của MD cho năm của HL | Lần một: mã lựa chọn không đổi được. Lần hai, ba: mã dữ liệu không hợp lệ. Lần bốn: mã thiếu quy chế của lựa chọn đó. Không lần nào lưu gì | PENDING | |
| R44 | 4.7 4a | Người có quyền Sửa nhưng không có Đổi chính sách mở năm chưa áp dụng; rồi gửi thẳng lệnh Áp dụng kèm giá trị | Không có nút Sửa, không có nút Áp dụng cho năm. Gửi thẳng: từ chối 403, nhật ký ghi lần bị từ chối; không lưu gì | PENDING | |
| R45 | 4.7 5a | Năm chưa áp dụng. Sửa Ngưỡng kèm quy chế 03/2027/QC-HL, Lưu ở hộp. Người khác xóa quy chế đó. Bấm Áp dụng cho năm | Không lưu, dòng Ngưỡng hiện câu 5a; các giá trị đã sửa còn trên bảng, năm vẫn chưa áp dụng | PENDING | |
| R46 | Khóa kỳ (e2e) | Năm đã áp dụng. Một giao dịch giữ một kỳ của năm quá thời gian chờ khóa; gửi lệnh sửa một lựa chọn | Lệnh trả lỗi sổ đang bận, không đổi gì; gửi lại sau khi giao dịch kia kết thúc thì chạy bình thường | PENDING | |
| R47 | MSG-CHUNG-36 | Năm chưa áp dụng, đã sửa hai giá trị. Việc ghi bị lỗi giữa chừng khi áp dụng (giả lập lỗi ở bước ghi nhật ký) | Không lựa chọn nào được lưu, năm vẫn chưa áp dụng; màn hình hiện câu lỗi chung nói dữ liệu chưa thay đổi và giữ các giá trị đã sửa | PENDING | |
| R48 | 2.3 dòng 17 (issue #87) | Ở từng ô trong bốn ô tệp chọn hop-dong.pdf bị cắt mất phần cuối (tải dở, không còn dấu kết thúc tệp) | Không nhận, hiện "Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác" (MSG-CHUNG-27); bản ghi không gắn tệp nào | PENDING | |
| R49 | 2.3 dòng 17 (issue #87) | Chọn tệp .pdf chỉ còn dòng đầu %PDF-1.7; lần khác tệp .pdf có đủ đầu và dấu kết thúc nhưng vị trí bảng tham chiếu ghi ở cuối tệp lớn hơn cỡ tệp | Cả hai không nhận, câu MSG-CHUNG-27 | PENDING | |
| R50 | 2.3 dòng 17 (issue #87) | Chọn ảnh .jpg bị cắt cụt (mất dấu kết thúc ảnh); lần khác tệp .jpg chỉ có phần đầu, không có khung ảnh | Cả hai không nhận, câu MSG-CHUNG-27 | PENDING | |
| R51 | 2.3 dòng 17 (issue #87) | Chọn ảnh .png bị cắt cụt (thiếu khối kết thúc); lần khác ảnh .png bị đổi vài byte ở giữa (sai mã kiểm của khối) | Cả hai không nhận, câu MSG-CHUNG-27 | PENDING | |
| R52 | 2.3 dòng 17 (issue #87) | Gửi thẳng từng tệp hỏng của R48 đến R51 tới ba route tải tệp của năm tài chính, quy chế, nguồn tiền | Từ chối với mã tệp không hợp lệ; không có dòng tệp lưu, kho tệp không nhận gì | PENDING | |
| R53 | Script nạp sẵn (e2e) | Chạy script với `--apply` mà thiếu `--run-by`; lần khác giả lập bước lỗi giữa chừng sau khi đã ghi một phần | Lần một: dừng, in cách dùng, không ghi gì. Lần hai: bước đó hoàn lại hết, database và nhật ký không đổi, mã thoát khác 0 | PENDING | |
| R54 | 2.3 dòng 17 (issue #94) | Chọn tệp PDF đặt mật khẩu mở ở từng ô trong bốn ô tệp; lần khác gửi thẳng tới ba route tải tệp | Không nhận, câu MSG-CHUNG-27; gửi thẳng bị từ chối với mã tệp không hợp lệ, kho tệp không nhận gì | PENDING | |
| R55 | Script nạp sẵn (e2e) | Người dùng đã bật rồi tắt lại ô Mẫu tự thiết kế của PCT. Chạy script với `--apply` | Dòng giữ nguyên là Không, script in dòng người dùng đã sửa | PENDING | |
| R56 | 4.3 5d (issue #97) | Năm đầu từ 01/01/2027 đến 28/02/2027 | Không lưu, câu ngắn hơn 90 ngày gợi ý 31/12/2027 (gợi ý theo quy tắc làm năm tròn 15 tháng) | PENDING | |
| R57 | Bảng 4.15 trường 4 (e2e) | An Phát đã gộp vào Sao Mai. Gửi thẳng lệnh sửa một dự án khác, chọn An Phát làm khách hàng | Từ chối bằng mã khách hàng không chọn được; dự án không đổi | PENDING | |
| R58 | Bảng 4.16 trường 5 (e2e) | Gửi thẳng lệnh kiểm và lệnh thêm nguồn tiền mang mã của dòng "Ngân hàng nước ngoài", lần lượt loại Ngân hàng, Ví điện tử, Tiền mặt | Từ chối cả hai lệnh ở mọi loại, lỗi nằm ở ô Ngân hàng; không có nguồn tiền, đề nghị, nhật ký hay thông báo nào được tạo | PENDING | |
| R59 | Bảng 4.7b dòng 4 (biên) | Sửa Ngưỡng thành 9.999.999.999.999, rồi 10.000.000.000.000. Lần khác gửi thẳng lệnh Áp dụng và lệnh sửa một lựa chọn với số có 14 chữ số, 400 chữ số | 13 chữ số thì nhận. Từ 14 chữ số: không lưu, hiện "Ngưỡng ghi nhận tài sản cố định tối đa 13 ký tự. Hãy rút gọn"; gửi thẳng bị từ chối bằng mã giá trị quá dài, giá trị đã lưu không đổi | PENDING | |
| R60 | 4.2 1a (e2e; FIN-13 QT-37) | 331: Minh An dư Nợ 8.000.000 đ, Sông Hồng dư Có 5.000.000 đ, một đối tác khác dư Có 3.000.000 đ. Gộp Minh An vào Sông Hồng, bấm Ngừng dùng | Vẫn bị chặn, câu nêu đối tác giữ lại: Sông Hồng dư Nợ 3.000.000 đ, không nêu Minh An | PENDING | |
| R61 | 4.8 Xóa 2b (issue #98) | Nhóm VP còn 3 hạng mục, có hạng mục Đang dùng và Ngừng dùng. Bấm Xóa ở nhóm VP; lần khác ngừng dùng hết hạng mục rồi bấm Ngừng dùng nhóm | Không xóa, hiện "Nhóm VP còn 3 hạng mục nên không xóa được. Hãy xóa các hạng mục trong nhóm trước, hoặc ngừng dùng nhóm này"; ngừng dùng nhóm thì được | PENDING | |
