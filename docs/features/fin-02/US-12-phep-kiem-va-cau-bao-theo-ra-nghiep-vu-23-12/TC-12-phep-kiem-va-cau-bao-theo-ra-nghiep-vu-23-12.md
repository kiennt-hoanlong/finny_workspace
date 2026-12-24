Last run: PENDING
Last synced: 2026-12-24

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba issue #79 và docs/r0-fin-02.md bản 4ff10ef (mục 4.1, 4.2, 4.3, 4.4, 4.8, 4.11, 4.15, 4.16, 4.17, 2.3 dòng 17); docs/product/release-0/fin-02/sequences.md#12-thêm-tài-khoản-con, #2-khóa-kỳ, #3-mở-lại-kỳ, #5-mở-năm-tài-chính, #8-sửa-đổi-người-giữ-quỹ-ngừng-dùng-nguồn-tiền, #13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản -->

Dữ liệu chung: hai pháp nhân Hoàn Long (HL) và Mindra (MD), hệ thống tài khoản và 56 nghiệp vụ mẫu nạp sẵn của develop; năm 2027 đã mở ở cả hai pháp nhân; Kế toán trưởng (KTT) có đủ quyền FIN-02 và FIN-13, Tổng giám đốc (TGĐ) của từng pháp nhân. Case ghi "(e2e)" chạy bằng test e2e của backend, không có ảnh. "Gửi thẳng" là gọi API không qua màn hình.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Thêm tài khoản con: cấp trên có nguồn tiền (Đang dùng, chờ xác nhận, Ngừng dùng, không) × có bút toán (ghi sổ, Nháp, Đã hủy, không) × phạm vi con (chung, riêng) × đã xác nhận | 11/11 cột | H01 đến H06, E01 đến E05, E07 đến E12, R01, R02 |
| Đồng thời | Thêm tài khoản con cùng lúc ghi sổ vào cấp trên; cùng lúc thêm nguồn tiền gắn cấp trên | 2/2 | E06, E13 |
| Bảng quyết định | Ngừng dùng nguồn tiền: loại tiền (VND, ngoại tệ) × số dư tiền Việt (0, khác 0) × nguyên tệ (0, khác 0); lúc đề nghị và lúc xác nhận | 6/6 cột | H07, H08, E14 đến E17, R03, R04 |
| Đồng thời | Xác nhận ngừng dùng nguồn tiền cùng lúc ghi sổ vào nguồn tiền | 1/1 | E18 |
| Phân vùng | Ô Tài khoản kế toán của nguồn tiền: trống, ngoài nhóm 111, 112 | 2/2 | R05, R06 |
| Bảng quyết định | Ngừng dùng tài khoản, nhánh 1a: số dư tổng, theo đối tượng, nguyên tệ × pháp nhân đang làm việc, pháp nhân khác × quyền Xem ở pháp nhân đó × quyền Xem FIN-13 | 9/9 cột | H09 đến H11, E19 đến E25, R07 |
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
| Đồng thời | Bỏ trống Khách hàng cùng lúc một dòng bút toán gắn dự án đang được lưu | 1/1 | E58 |
| Biên | Ngày kết thúc dự án: trước, bằng ngày bắt đầu | 2/2 | H23, R19 |
| Bảng quyết định | Hạng mục chi phí Đang dùng: được trừ × mất căn cứ, mất điều kiện hoặc lý do, mất hồ sơ; hạng mục LUONG | 5/5 cột | H24, E60, R20 đến R22 |
| Phân vùng | Câu 5e và câu Xóa 2b của hạng mục chi phí | 2/2 | R23, R24 |
| Phân vùng | Migration PCT: còn giá trị nạp sẵn, đã là Có, không có PCT, chạy lại | 4/4 | H25, E61, E62 |
| Phân vùng | Tệp tải lên: bốn đuôi hợp lệ, đuôi chữ hoa; sai đuôi, không đuôi, đổi đuôi, nội dung loại khác được phép, tệp rỗng, webp và heic; bốn ô; màn hình và gửi thẳng | 10/10 vùng | H26, E63, E64, R25 đến R30 |
| Phụ thuộc | Tệp quá 20 MB; kho tệp lỗi (hai câu đã có) | 2/2 | R31, R32 |
| Danh sách | Cây tài khoản: lọc giữ cấp trên, lọc kèm tìm, lọc không ra dòng nào, ô tìm chỉ có khoảng trắng | 4/4 | H27, E66 đến E68 |
| Phân vùng | Ô Bắt buộc nguồn tiền: tài khoản trong, ngoài nhóm 111, 112; thêm và sửa | 3/3 | H28, E69 |
| Nhánh của biểu đồ | #12 Thêm tài khoản con: 4d, 4d1, 4e sau 4d; #13 nhánh 1a; #2 Khóa bước 4c; #3 Mở lại bước 5, 6; #5 Mở năm 5a đến 5j; #8 Ngừng dùng 3a, Xác nhận 2c | Đủ các nhánh trong phạm vi | Các case trên |
| Ngoài phạm vi | Việc 14 (khóa lựa chọn chính sách, 4.7 5b) | — | Chờ issue #88, thêm TC theo append mode |
| Ngoài phạm vi | Số của tài khoản cấp trên trên sổ, xuất MISA, quy tắc ngoại tệ của dòng tiền, tin Lark lỗi, liên kết Xem sổ của nguồn tiền, quét mã độc | — | Theo `out_of_scope` của story |
| Câu hỏi mở (issue #91) | Dải mã xét dạng nào (NV60, nv060)? | — | Giả định: đúng dạng NV cộng ba chữ số, không phân biệt hoa thường; R15 |
| Câu hỏi mở (issue #91) | "Dự án đã có bút toán" có tính bút toán Đã hủy không? | — | Giả định: như QT-09 a; E56 |
| Câu hỏi mở (issue #91) | Nhánh 1a khi nhiều pháp nhân cùng còn số dư; liên kết Xem sổ cho pháp nhân khác | — | Giả định: pháp nhân đang làm việc trước, liên kết chỉ cho pháp nhân đang làm việc; E20 |
| Câu hỏi mở (issue #91) | Gửi thẳng ô Bắt buộc nguồn tiền cho tài khoản ngoài nhóm 111, 112 | — | Giả định: backend giữ hành vi cũ, không có case |
| Câu hỏi mở (issue #91) | Nghiệp vụ mẫu tự thêm đã mang mã trong dải (issue #84) | — | Giả định theo đề xuất; E47 |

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
| H25 | QT-45 c | Sau migration; HL chưa có quy chế chủ đề Chứng từ. Mở Sửa loại chứng từ PCT, bấm Lưu | Ô Mẫu tự thiết kế là Có; lưu không có cảnh báo thiếu quy chế | PENDING | |
| H26 | 2.3 dòng 17 | Ở từng ô trong bốn ô tệp (bản chụp thông báo, báo cáo tài chính đã nộp, văn bản đã ký, xác nhận mở tài khoản) chọn lần lượt một tệp PDF, JPG, JPEG, PNG đúng nội dung | Ô nhận tệp, hiện tên tệp; lưu bản ghi thì tệp gắn vào | PENDING | |
| H27 | 4.1 bước 4 | Cây tài khoản có 64171 riêng của HL. Chọn bộ lọc Chỉ tài khoản riêng | 64171 hiện cùng 6417 và 641 phía trên; hai dòng cấp trên hiện bình thường, không xám | PENDING | |
| H28 | Bảng 4.2 trường 17 | Mở biểu mẫu thêm tài khoản con dưới 1121; rồi dưới 6427; rồi Sửa 331 | Dưới 1121 có ô Bắt buộc nguồn tiền (bật sẵn, khóa); dưới 6427 và ở 331 không có ô này | PENDING | |
| H29 | QT-93 f | Năm 2027 của HL có đề nghị sửa ngày phát hành đang chờ TGĐ. Người đề nghị mở danh sách năm, di chuột vào Sửa, Xóa | Hai nút mờ, không ẩn, hiện chữ Đang chờ Tổng giám đốc xác nhận; có nút Rút đề nghị | PENDING | |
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
| E57 | Bảng 4.15 trường 4 | Dự án có bút toán, khách hàng đã chọn nay Ngừng dùng. Sửa tên dự án, bấm Lưu | Ô Khách hàng vẫn hiện khách cũ; lưu được | PENDING | |
| E58 | Bảng 4.15 trường 4 (e2e) | Dự án có khách hàng, chưa có bút toán. Một giao dịch đang chèn dòng bút toán gắn dự án và chưa kết thúc; gửi lệnh sửa bỏ trống Khách hàng | Lệnh sửa chờ giao dịch kia; giao dịch kia hoàn tất thì lệnh sửa bị từ chối bằng mã đã có bút toán; giao dịch kia hủy thì lệnh sửa lưu được | PENDING | |
| E59 | Bảng 4.15 trường 4 | Dự án nội bộ (không khách hàng) đã có bút toán. Sửa tên, bấm Lưu | Lưu được | PENDING | |
| E60 | QT-41 d | Hạng mục LUONG thiếu căn cứ pháp lý. Sửa tên, bấm Lưu | Lưu được | PENDING | |
| E61 | QT-76 e (e2e) | Database có PCT với ô Mẫu tự thiết kế đã là Có; chạy migration. Lần khác chạy migration hai lần trên database nạp sẵn | Không đổi gì thêm; sau lần đầu PCT là Có, lần hai không đổi dòng nào | PENDING | |
| E62 | QT-76 e (e2e) | Database không có loại chứng từ mã PCT; chạy migration | Migration xong, không tạo loại chứng từ nào | PENDING | |
| E63 | 2.3 dòng 17 | Chọn tệp HOP-DONG.PDF và anh.JPG (đuôi chữ hoa) đúng nội dung | Nhận tệp | PENDING | |
| E64 | 2.3 dòng 17 | Chọn tệp nội dung PDF nhưng mang đuôi .png | Không nhận, hiện câu tệp không hợp lệ (MSG-CHUNG-27) | PENDING | |
| E65 | QT-93 f | Như H29: người khác có quyền Sửa xem dòng năm đó; rồi người đề nghị rút đề nghị; lần khác TGĐ từ chối | Người khác không thấy Rút đề nghị, hai nút vẫn mờ. Sau khi rút hoặc sau khi TGĐ quyết: Sửa, Xóa bấm được lại | PENDING | |
| E66 | 4.1 bước 4 | Lọc Chỉ tài khoản riêng, đồng thời gõ từ khóa 6417 | Hiện 64171 cùng 6417, 641; tài khoản riêng khác không khớp từ khóa không hiện | PENDING | |
| E67 | QT-93 j | Lọc Chỉ tài khoản riêng ở pháp nhân chưa có tài khoản riêng | Hiện câu không tìm thấy, không có dòng cấp trên nào | PENDING | |
| E68 | QT-93 j | Ô tìm của cây tài khoản chỉ có ba khoảng trắng, đang lọc Loại Chi phí | Hiện lại toàn bộ tài khoản khớp bộ lọc, không báo lỗi | PENDING | |
| E69 | Bảng 4.2 trường 17 | Sửa tài khoản 1121 | Có ô Bắt buộc nguồn tiền | PENDING | |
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
