Last run: 2026-12-28 (sửa năm trống còn dòng lệch: case mới E39 đến E41, R59; chạy lại R42). Trước đó: 2026-12-28 (rà soát 28/12/2026: ô ngày không hợp lệ, case mới H32 đến H34, E29 đến E38, R46 đến R58). Trước đó: 2026-12-28 (giữ dữ liệu đang nhập 28/12/2026: case mới E27, E28). Trước đó: 2026-12-28 (rà soát FIN-02: case mới H24, R34, H19, H20, H21, H22, H23, E18, E19, E20, E21, E22, E23, R35, R36, R37, R38, R39, R40, R41, R42, H25, H26, H27, H28, H29, H30, H31, E24, E25, E26, R43, R44, R45). Trước đó: 2026-12-23 (TASK-1247: case mới H18; chạy lại H11). Trước đó: 2026-12-17
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, đồng thời và dữ liệu dựng qua database) -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-02.md mục 4.3 (bản 17/12/2026); docs/product/release-0/fin-02/sequences.md#5, #6; issue #8 đến #12 ở finny-tai-lieu-ba -->
<!-- TASK-1247 (23/12/2026): thêm H18; chữ đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản fb1f16c. Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247 -->
<!-- Giữ dữ liệu đang nhập (28/12/2026): thêm E27, E28. Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 2.3 dòng 7, 8; docs/r0-fin-01.md bản 22596f2 mục 6 dòng 17, 19 c, 19 d, 19 f, 19 g; MSG-CHUNG-35, MSG-CHUNG-37; FIN-01 UC 4.1 bước 3 và 6a, UC 4.3 2a -->
<!-- Rà soát 28/12/2026 (ô ngày không hợp lệ): thêm H32 đến H34, E29 đến E38, R46 đến R58. Nguồn: finny-tai-lieu-ba bản 22596f2, docs/r0-fin-01.md mục 7 MSG-CHUNG-16 và mục 6 dòng 8; UC 4.3 Bảng 4.3 -->

Dữ liệu dựng sẵn: hai công ty Hoàn Long (HL) và Mindra (MD), chưa có năm tài chính nào; Kế toán trưởng (KTT) ở cả hai, có đủ Xem, Tạo, Sửa, Xóa ở FIN-02; Kế toán (KT) ở HL có Xem, Tạo, Sửa, không giữ vai trò Kế toán trưởng; Quản lý (QL) ở HL chỉ Xem; Tổng giám đốc (TGĐ) ở HL; Quản trị (QTV).
"Dựng qua DB" là chèn thẳng dòng vào database vì chức năng tạo dữ liệu đó thuộc story sau (khóa kỳ, lựa chọn chính sách). Mỗi case bắt đầu từ trạng thái ghi trong cột điều kiện; ngày "hôm nay" tính theo giờ Việt Nam.

Lần chạy 2026-12-17: stack riêng dựng từ worktree (backend cổng 4021, frontend cổng 3021, database tạm `finny_release_us02`, dữ liệu cài đặt mẫu). KTT là ketoantruong@hoanlong.vn; KT là một tài khoản Kế toán thêm ở HL; QL là Trưởng bộ phận kinh doanh; "chỉ Xem và Sửa", "chỉ Xem và Tạo" là hai tài khoản Thủ quỹ và Xem báo cáo với ma trận FIN-02 chỉnh tương ứng; người không có quyền Xem FIN-02 là Trưởng bộ phận nhân sự làm việc ở MDR (vai trò Nhân sự được thêm ô Xem của FIN-03 cho E14).
H04: năm Đã khóa dựng bằng cách đặt trạng thái năm 2025 thành Đã khóa trong database rồi trả lại. E07: chạy trên một tiến trình backend thứ hai có đồng hồ đặt 17:30 UTC ngày 17/12 (00:30 ngày 18/12 giờ Việt Nam): ngày 18/12 lưu được, ngày 19/12 bị từ chối; tiến trình đồng hồ thật từ chối ngày 18/12. R32: thư mục kho tệp đặt chỉ đọc trong lúc chạy case. Case ghi Integration chạy bằng lệnh HTTP qua server của frontend, không có ảnh.

Sau lượt chạy, sửa ba lỗi giao diện thấy trong lúc chạy (không thuộc case nào) rồi kiểm lại trên trình duyệt: câu lỗi của backend mất khi ô liên quan đổi giá trị; ô chọn tệp khi trống hiện nút "Chọn tệp" thay cho ô gốc của trình duyệt; dòng mô tả hộp thoại không đếm kỳ khi năm hoặc ngày đang báo lỗi. Ảnh H02 bước 1 (chụp ở Mindra, công ty chưa có năm), H03 bước 1, R07 và R16 là ảnh chụp lại sau khi sửa; các ảnh hộp thoại khác chụp trước khi sửa nên ô tệp trống còn hiện ô gốc của trình duyệt.

Dữ liệu của H32 đến H34, E29 đến E38, R46 đến R58 (rà soát 28/12/2026): Kế toán trưởng ở Hoàn Long. Năm 2025 có Ngày thông báo 15/07/2025, Ngày phát hành 20/03/2026 kèm tệp báo cáo. Dự án DA-01 có Ngày bắt đầu 04/01/2027, Ngày kết thúc 30/06/2027.
"Bị từ chối" nghĩa là: không lưu gì, ngày đã lưu trước đó còn nguyên khi mở lại, ô vẫn hiện đúng chữ đã gõ, ô có viền đỏ, dưới ô có câu MSG-CHUNG-16 với tên ô của case. Case nào khác thì ghi rõ.

Dữ liệu của H19 đến H24, E18 đến E23, E39 đến E41, R34 đến R42, R59 (rà soát 28/12/2026): KTT là Kế toán trưởng ở Hoàn Long. "Năm trống" là năm chưa có bút toán, lựa chọn chính sách và kỳ từng khóa.
"Câu 4a" là mã `FISCAL_YEAR_HAS_DATA` (409), "câu QT-93 h" là mã `FISCAL_YEAR_FIELD_LOCKED` (409); cả hai không lưu gì. "Xem trước" là `GET /accounting-periods/:id/lock-preview`, tức mở hộp Khóa kỳ.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Nhánh biểu đồ | #5 mở năm: chưa có năm (3a), đã có năm, 5a, 5b (hai câu), 5f, 5e, 5c, 5d (ba câu chặn), 5g, hộp hỏi 5d và 5e1, sinh kỳ, năm đầu khóa sẵn | 14/14 (mang số dư QT-18 b ngoài phạm vi) | H02, H03, R01–R10, H06, H14, E10 |
| Nhánh biểu đồ | #6 sửa: chưa khóa ô, 1a, 1b, đã khóa ô; ngày phát hành: 3a, tệp quá 20 MB, lần đầu có tệp, lần đầu thiếu tệp; xóa: 4a, 4b, xóa được | 11/11 (3b phần sửa, 3c ngoài phạm vi) | H07, H08, R14, R15, H15, R16–R18, H09, H10, R21–R23, H11, H12 |
| Phân vùng | Năm: hợp lệ, rỗng, không đủ 4 chữ số, không khớp ngày kết thúc; ngày bắt đầu, ngày kết thúc: rỗng, kết thúc không sau bắt đầu | 6/6 | H02, R11, R12, R04, R13 |
| Biên | Năm đầu: 89 và 90 ngày; đúng 15 tháng và quá 15 tháng; đúng 12 tháng | 5/5 | R08, E01, H06, R07, E02 |
| Biên | Tệp 20 MB và 20 MB + 1 byte (bản chụp thông báo, tệp báo cáo); số văn bản 50 và 51 ký tự | 5/5 | E06, R10, R18, E11 |
| Biên | Ngày phát hành: bằng ngày kết thúc năm, ngày kết thúc + 1, hôm nay, ngày mai; nửa đêm giờ Việt Nam | 5/5 | R16, E05, R17, E07 |
| Bảng quyết định | Ô Kỳ đầu tiên: năm đầu hay không × Kế toán trưởng hay không × có kỳ từng khóa hay không | 4/4 cột | H02, H13, H03, H15 |
| Bảng quyết định | Phân quyền: không Xem, QTV, chỉ Xem, chỉ Tạo, chỉ Sửa, có Xóa, không phải Kế toán trưởng đổi kỳ đầu tiên, công ty ngừng hoạt động, năm của công ty khác | 9/9 cột | R26, R27, R24, R25, R25, H11, R29, R28, R31 |
| Trạng thái × thao tác | Năm: trống, có lựa chọn chính sách, có lịch sử khóa kỳ, nằm giữa × sửa ngày, xóa; ngày phát hành: trống, đã điền × điền, xóa trắng, đổi | 6/6 chuyển hợp lệ, 6/6 ô cấm | H07, H08, H09, H10, H11, H12; R19, R20, R21, R22, R23, R30 |
| Đồng thời | Hai người mở cùng một năm; xóa năm cuối cùng lúc mở năm kế tiếp; hai người sửa một năm; bấm Lưu hai lần | 4/4 | E03, E04, E13, E12 |
| Phụ thuộc | Kho tệp lỗi khi lưu; thông báo kiểm soát gửi qua hàng chờ | 2/2 | R32, H09 |
| Danh sách | Rỗng, một năm, nhiều năm xếp mới nhất trên, lọc từng trạng thái, lọc không ra dòng; trang Lối vào theo quyền; cột Ghi chú của kỳ | 7/7 | H01, H02, H04, E17, E14, E16 |
| Ngoài phạm vi | 3b phần sửa, 3c, Rút đề nghị | — | Story 3 (TASK-1219) |
| Ngoài phạm vi | 3d nhắc mỗi tuần; bộ lọc trạng thái của danh sách kỳ và câu "Không tìm thấy kỳ phù hợp. Hãy đổi bộ lọc" (issue #16) | — | Story 5 (TASK-1221) |
| Bảng quyết định | Dòng mô tả hộp thoại Sửa (issue #16): kỳ từng khóa × năm đầu hay không, không khóa ô | 3/3 cột làm được (ba cột cần bút toán ngoài phạm vi) | E15 |
| Trạng thái × thao tác | Xóa năm đầu khi còn năm sau (issue #15) | 1/1 | H17 |
| Ngoài phạm vi | Khóa ô và chặn xóa vì đã có bút toán, chứng từ; khóa ô kỳ đầu tiên sau lần ghi sổ đầu; mang số dư sang năm sau | — | Chờ FIN-13 (mục Việc để lại) |
| Trạng thái × thao tác | Năm đang Thiếu tệp × gắn tệp lần đầu, gắn tệp kèm đổi ngày (issue #13, BA trả lời 17/12/2026) | 1/1 chuyển hợp lệ, 1/1 ô cấm | H16; R33 |
| Câu chữ (TASK-1247) | Chữ đổi theo đặc tả fb1f16c: hộp xác nhận xóa năm | 1/1 câu | H18 |
| Rà soát 28/12/2026 | Năm trống đã mở hộp Khóa kỳ hoặc còn dòng lệch, năm đã có bút toán; câu báo xong, nút Rút đề nghị, câu hộp Mở năm; hộp Xóa và phím Enter | 38/38 | H24, R34, H19, H20, H21, H22, H23, E18, E19, E20, E21, E22, E23, R35, R36, R37, R38, R39, R40, R41, R42, E39, E40, E41, R59, H25, H26, H27, H28, H29, H30, H31, E24, E25, E26, R43, R44, R45 |
| Bảng quyết định | Khung báo đọc lại lỗi khi hai lần đọc của trang các kỳ cùng lỗi: cùng 500; một mất kết nối, một 500 (giữ dữ liệu đang nhập 28/12/2026) | 2/2 cột | E27, E28 |
| Điểm vào | 19 ô nhập ở 10 biểu mẫu, 14 ô lọc ở 7 màn (nơi dùng DateInput khai ở `finny_fe/scripts/date-box-usage.test.ts`) (rà soát 28/12/2026) | 19/19 ô nhập, 14/14 ô lọc | R46, R47, R48, R49, R50, R51, R52, R53, R54, R55, R56, E38; FIN-01 US-07 E31; FIN-01 US-08 E95; FIN-01 US-09 R80, R81; US-04 R80; US-07 R51, R52, R53, R54; US-08 R60; FIN-03 US-01 E13, E14 |
| Phân vùng | Giá trị ô ngày: trống; ngày thật; gõ dở; đủ 8 số nhưng không có thật; dán chuỗi khác dạng (rà soát 28/12/2026) | 5/5 | H32, H33, E30, R46; US-07 E29 |
| Biên | Ngày 0, 1, cuối tháng, cuối tháng + 1; tháng 0, 1, 12, 13; 29/02 năm nhuận và năm thường; năm 0000 (rà soát 28/12/2026) | 11/11 | R51; US-07 H26, R54 |
| Bảng quyết định | Ô bắt buộc hay không × trống, sai, đúng (rà soát 28/12/2026) | 6/6 | H32, H33, R46, R48, R50; US-07 H26 |
| Bảng quyết định | Hai ô ngày: cả hai sai; một trống bắt buộc và một sai; cả hai đúng nhưng ngược thứ tự (rà soát 28/12/2026) | 3/3 | R50; US-07 R53, E28 |
| Trạng thái | Câu báo: chưa có, hiện sau Lưu, mất khi sửa đúng, mất khi xóa trắng, mất khi chọn lịch (rà soát 28/12/2026) | 5/5 | E29, R46, E31; US-07 E27, H27 |
| Mốc thời gian | Năm nhuận (rà soát 28/12/2026) | 2/2 | US-07 H26, R54 |
| Trạng thái dùng chung | Không có: không thêm quy tắc nào dựa vào database (rà soát 28/12/2026) | — | — |
| Phụ thuộc bên ngoài | Lời gọi theo ngày lúc đang gõ: xem trước, số chứng từ, tỷ giá, lịch sử, danh sách lọc (rà soát 28/12/2026) | 5/5 | E34, E35, E38; FIN-01 US-07 E31; FIN-03 US-01 E13 |
| Danh sách | Lọc theo ngày: ngày sai không lọc, địa chỉ trang không mang ngày sai (rà soát 28/12/2026) | 4/4 | E38; FIN-01 US-07 E31; FIN-01 US-08 E95; FIN-03 US-01 E13 |
| Phân quyền | Không đổi (rà soát 28/12/2026) | — | — |
| Máy chủ | Route ghi có ngày: chuỗi dd/mm/yyyy, ngày không có thật dạng yyyy-mm-dd, rỗng ở ô bắt buộc (rà soát 28/12/2026) | 3/3 | R57, R58 |
| Ngoài phạm vi | Nhập từ Excel (không có cột ngày), ô Tháng lương của bảng lương (rà soát 28/12/2026) | — | Không dùng Date Input |

## Case

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | issue #12 | KTT ở HL bấm Danh mục trên menu, rồi bấm Năm và kỳ | Trang Lối vào có ba mục Hệ thống tài khoản, Năm và kỳ, Danh bạ đối tác theo nhóm; trang Năm và kỳ hiện trạng thái trống "Chưa có năm tài chính" và nút Mở năm tài chính | PASS | artifacts/H01-buoc-1-loi-vao-danh-muc.png, artifacts/H01-buoc-2-danh-sach-nam-trong.png |
| H02 | 3a, Chính | HL chưa có năm; KTT bấm Mở năm tài chính, đổi Năm thành 2025, chọn Kỳ đầu tiên 07/2025, bấm Lưu | Biểu mẫu lúc mở điền năm hiện tại, 01/01, 31/12, kỳ 01, hai ô chế độ kế toán Thông tư 99 chỉ xem; đổi Năm thì hai ngày thành 01/01/2025 và 31/12/2025; lưu xong có năm 2025 Đang mở, 12 kỳ, kỳ 1 đến 6 Đã khóa không có người khóa, kỳ 7 đến 12 Đang mở; kỳ đầu tiên của công ty là 01/07/2025; câu báo bước 7 ghi 12 kỳ; màn hình mở danh sách kỳ; nhật ký có dòng Thêm | PASS | artifacts/H02-buoc-1-bieu-mau-nam-dau-tien.png, artifacts/H02-buoc-2-chon-ky-07-2025.png, artifacts/H02-buoc-3-da-mo-nam-danh-sach-ky.png |
| H03 | Chính | HL có năm 2025; KTT bấm Mở năm tài chính, bấm Lưu | Biểu mẫu điền 2026, 01/01/2026, 31/12/2026, không có ô Kỳ đầu tiên; lưu xong năm 2026 có 12 kỳ đều Đang mở, kỳ 1 từ 01/01 đến 31/01, kỳ 12 từ 01/12 đến 31/12 | PASS | artifacts/H03-buoc-1-bieu-mau-nam-ke-tiep.png, artifacts/H03-buoc-2-12-ky-dang-mo.png |
| H04 | Bước 1, QT-23 | HL có 2025, 2026 và năm 2024 Đã khóa dựng qua DB; QL mở Năm và kỳ, lần lượt lọc Đang mở, Đã khóa, Tất cả, rồi bấm dòng 2026 | Mặc định Tất cả, năm mới nhất ở trên; mỗi dòng đủ bảy cột, cột số kỳ đã khóa ghi 6/12 cho 2025 và 0/12 cho 2026; mỗi bộ lọc chỉ còn dòng đúng trạng thái; bấm dòng thì mở danh sách 12 kỳ của 2026 với đường dẫn Danh mục › Năm và kỳ › 2026 | PASS | artifacts/H04-buoc-1-danh-sach-nam-moi-nhat-o-tren.png, artifacts/H04-buoc-2-bam-dong-mo-danh-sach-ky.png, artifacts/H04-buoc-3-loc-da-khoa.png |
| H05 | Bảng 4.3 trường 7 đến 9 | KTT mở năm 2026, nhập số văn bản 12/TB-HL, ngày thông báo, gắn bản chụp PDF 1 MB, bấm Lưu; rồi bấm Sửa năm 2026 | Lưu được; biểu mẫu sửa hiện lại số văn bản, ngày thông báo và tên tệp, tệp tải về được | PASS | artifacts/H05-buoc-1-nhap-thong-bao-co-quan-thue.png, artifacts/H05-buoc-2-sua-thay-lai-thong-bao-va-tep.png |
| H06 | 5d | MD chưa có năm; KTT nhập 01/01/2027 đến 31/03/2028, Năm 2028, bấm Lưu, bấm Mở năm ở hộp hỏi | Hộp hỏi hiện đúng câu 5d với nút Mở năm và Không; lưu xong năm 2028 có 15 kỳ đánh số 1 đến 15 | PASS | artifacts/H06-buoc-1-hop-hoi-nam-dau-khac-12-thang.png, artifacts/H06-buoc-2-nam-2028-co-15-ky.png |
| H07 | Sửa 1, QT-14.1 c | HL chỉ có năm 2025 với kỳ đầu tiên 07/2025; KTT bấm Sửa, đổi Kỳ đầu tiên thành 04/2025 và số văn bản, bấm Lưu | Câu báo "Đã lưu năm tài chính 2025"; kỳ 1 đến 3 Đã khóa sẵn, kỳ 4 đến 12 Đang mở; kỳ đầu tiên của công ty là 01/04/2025; nhật ký ghi giá trị trước và sau | PASS | artifacts/H07-buoc-1-da-luu-nam-2025.png |
| H08 | Sửa 1 | MD chỉ có năm 2027 (01/01 đến 31/12); KTT bấm Sửa, đổi Năm thành 2028, bấm Lưu | Hai ngày điền lại 01/01/2028 và 31/12/2028; lưu xong các kỳ sinh lại theo năm 2028, không còn kỳ của 2027; ô Kỳ đầu tiên về kỳ 01/2028 | PASS | artifacts/H08-buoc-1-doi-nam-hai-ngay-dien-lai.png, artifacts/H08-buoc-2-da-luu-nam-2028.png |
| H09 | Sửa 3, QT-84 | HL có năm 2025 chưa điền ngày phát hành; KT bấm Sửa, điền 20/03/2026, gắn tệp báo cáo PDF, bấm Lưu; rồi mở lại Sửa | Câu báo "Đã lưu năm tài chính 2025"; hàng chờ có một thông báo kiểm soát dòng 26 gửi TGĐ của HL; nhật ký có dòng Sửa; dòng năm không có nhãn Thiếu tệp; mở lại thì ô ngày phát hành và ô tệp báo cáo chỉ xem | PASS | artifacts/H09-buoc-1-dien-ngay-va-gan-tep.png, artifacts/H09-buoc-2-da-luu-khong-co-nhan-thieu-tep.png, artifacts/H09-buoc-3-mo-lai-hai-o-chi-xem.png |
| H10 | 3e | HL có năm 2025 chưa điền ngày phát hành; KT điền 20/03/2026, không gắn tệp, bấm Lưu | Vẫn lưu; hiện lời nhắc 3e; dòng năm 2025 có nhãn Thiếu tệp cạnh trạng thái; TGĐ có thông báo kiểm soát | PASS | artifacts/H10-buoc-1-luu-thieu-tep.png |
| H11 | Sửa 4, QT-93 b | HL có 2025, 2026 đều trống; KTT bấm Xóa ở dòng 2026, bấm Xóa ở hộp xác nhận | Hộp xác nhận ghi đúng câu của bước 4, nút Xóa tô đỏ; xóa xong hiện "Đã xóa năm tài chính 2026", năm và 12 kỳ không còn, dòng 2025 được chọn; nhật ký có dòng Xóa | PASS | artifacts/H11-buoc-1-hop-xac-nhan-xoa.png, artifacts/H11-buoc-2-da-xoa-chon-dong-ke-tiep.png |
| H12 | QT-16, database đợt 2 | HL chỉ có năm 2025 trống với kỳ đầu tiên 07/2025; KTT xóa năm 2025 | Xóa được; danh sách về trạng thái trống; kỳ đầu tiên của công ty bị bỏ; mở năm lại thì ô Kỳ đầu tiên về mặc định kỳ 1 | PASS | artifacts/H12-buoc-1-xoa-nam-duy-nhat-ve-trang-thai-trong.png, artifacts/H12-buoc-2-mo-lai-ky-dau-tien-ve-ky-1.png |
| H13 | 3a, QT-14.1 a | HL chưa có năm; KT bấm Mở năm tài chính, bấm Lưu | Ô Kỳ đầu tiên chỉ xem, có ghi chú "Chỉ Kế toán trưởng chọn được kỳ đầu tiên"; lưu được, mọi kỳ Đang mở, kỳ đầu tiên của công ty là kỳ 1 | PASS | artifacts/H13-buoc-1-ky-dau-tien-chi-xem.png, artifacts/H13-buoc-2-luu-xong-danh-sach-ky.png |
| H14 | 5e1, QT-13 d | MD chưa có năm; KTT nhập 15/11/2027 đến 31/12/2028, Năm 2028, bấm Lưu, bấm Mở năm | Có hộp hỏi 5d; lưu xong kỳ 1 từ 15/11/2027 đến 30/11/2027, các kỳ sau trọn tháng, tổng 14 kỳ | PASS | artifacts/H14-buoc-1-ky-dau-tu-15-11-den-30-11.png |
| H15 | Sửa 2, QT-15 c, QT-14.1 e | HL có năm 2025, kỳ 7 có một dòng lịch sử khóa kỳ dựng qua DB; KTT bấm Sửa, đổi số văn bản, bấm Lưu | Ô Năm, hai ô ngày và ô Kỳ đầu tiên chỉ xem; lưu được số văn bản mới | PASS | artifacts/H15-buoc-1-o-bi-khoa-co-dong-mo-ta.png, artifacts/H15-buoc-2-van-luu-duoc-thong-bao.png |
| E01 | 5d, biên | MD chưa có năm; KTT nhập 03/10/2027 đến 31/12/2027 (90 ngày), bấm Lưu, bấm Mở năm | Có hộp hỏi; lưu được, 3 kỳ, kỳ 1 từ 03/10 đến 31/10 | PASS | artifacts/E01-buoc-1-nam-dau-90-ngay-luu-duoc.png |
| E02 | 5d | MD chưa có năm; KTT nhập 01/04/2027 đến 31/03/2028, Năm 2028, bấm Lưu | Lưu ngay, không có hộp hỏi; 12 kỳ | PASS | artifacts/E02-buoc-1-12-thang-dau-quy-khong-hoi.png |
| E03 | 5a, đồng thời | HL có năm 2025; hai lệnh mở năm 2026 gửi cùng lúc (e2e) | Đúng một lệnh thành công; lệnh kia nhận lỗi 5a; database có một năm 2026 và 12 kỳ | PASS |  |
| E04 | QT-13 b, đồng thời | HL có 2025, 2026 trống; lệnh xóa năm 2026 và lệnh mở năm 2027 gửi cùng lúc (e2e) | Các năm còn lại luôn nối liền: hoặc 2026 bị xóa và mở 2027 nhận lỗi 5b, hoặc 2027 được mở và xóa 2026 nhận lỗi 4b | PASS |  |
| E05 | 3a, biên | HL có năm 2025; KT điền ngày phát hành 01/01/2026, bấm Lưu | Lưu được | PASS | artifacts/E05-buoc-1-ngay-ket-thuc-cong-1-luu-duoc.png |
| E06 | 5g, biên | KTT mở năm, gắn bản chụp thông báo đúng 20 MB, bấm Lưu | Lưu được | PASS | artifacts/E06-buoc-1-ban-chup-dung-20mb-luu-duoc.png |
| E07 | 3a, múi giờ | Giờ máy chủ là 17:30 UTC ngày 16/12 (00:30 ngày 17/12 giờ Việt Nam); lệnh điền ngày phát hành 17/12/2026 cho năm 2025 (Integration) | Lưu được, vì 17/12 là hôm nay theo giờ Việt Nam | PASS |  |
| E08 | Bảng 4.3 trường 11 | HL chưa có năm; KTT mở biểu mẫu, chọn Kỳ đầu tiên 07, rồi đổi Năm sang 2025 | Ô Kỳ đầu tiên về kỳ 01/2025, danh sách chọn là 12 kỳ của 2025 | PASS | artifacts/E08-buoc-1-doi-nam-ky-ve-01.png |
| E09 | issue #8 | KTT mở biểu mẫu mở năm, bấm Hủy khi chưa nhập gì; mở lại, đổi Năm rồi bấm Hủy, bấm Ở lại; bấm Hủy lần nữa, bấm Vẫn rời đi | Lần đầu đóng ngay; lần hai hiện câu hỏi dữ liệu chưa lưu, Ở lại thì biểu mẫu giữ nguyên; Vẫn rời đi thì đóng, không có năm mới | PASS | artifacts/E09-buoc-1-hoi-du-lieu-chua-luu.png |
| E10 | 5d, QT-93 d | Như H06 nhưng bấm Không ở hộp hỏi | Về biểu mẫu, dữ liệu đã nhập giữ nguyên, không có năm mới | PASS | artifacts/E10-buoc-1-bam-khong-ve-bieu-mau.png |
| E11 | issue #10 câu 4 | KTT nhập số văn bản đúng 50 ký tự rồi lưu; lần khác dán chuỗi 51 ký tự vào ô | 50 ký tự lưu được; dán 51 thì ô còn 50 ký tự và hiện câu báo cắt phần thừa dưới ô | PASS | artifacts/E11-buoc-1-dan-51-ky-tu.png, artifacts/E11-buoc-2-luu-50-ky-tu.png |
| E12 | QT-93 e | KTT bấm Lưu hai lần liền nhau ở biểu mẫu mở năm 2026 | Nút mờ sau lần bấm đầu; chỉ có một năm 2026 | PASS | artifacts/E12-buoc-1-bam-luu-hai-lan-mot-nam.png |
| E13 | issue #10 câu 5 | Hai người cùng mở biểu mẫu sửa năm 2026; người thứ nhất lưu, rồi người thứ hai lưu; lần khác người thứ nhất xóa năm, rồi người thứ hai lưu | Người thứ hai không lưu được, nhận câu chung nêu tên người đổi và giờ đổi; trường hợp xóa thì nhận câu năm đã bị xóa | PASS | artifacts/E13-buoc-1-nam-vua-bi-nguoi-khac-doi.png, artifacts/E13-buoc-2-nam-vua-bi-nguoi-khac-xoa.png |
| E14 | issue #12 | Người chỉ có quyền Xem ở FIN-03, không có ở FIN-02, bấm Danh mục | Trang Lối vào chỉ có nhóm Đối tác với Danh bạ đối tác; không có mục Hệ thống tài khoản và Năm và kỳ | PASS | artifacts/E14-buoc-1-loi-vao-chi-co-doi-tac.png |
| R01 | 5a | HL có năm 2026; KTT mở năm, đổi Năm thành 2026 và hai ngày của 2026, bấm Lưu | Câu báo 5a đỏ dưới ô Năm; không có năm mới, không có dòng nhật ký Thêm | PASS | artifacts/R01-buoc-1-nam-da-co.png |
| R02 | 5b | HL có năm 2026 kết thúc 31/12/2026; KTT mở năm 2027 với ngày bắt đầu 02/01/2027 | Câu báo 5b nêu ngày 01/01/2027; không lưu | PASS | artifacts/R02-buoc-1-ngay-bat-dau-khong-lien-sau.png |
| R03 | 5b, QT-13 e | HL có năm từ 2025; KTT mở năm 2024 (01/01/2024 đến 31/12/2024) | Câu báo mở lùi của 5b; không lưu | PASS | artifacts/R03-buoc-1-mo-lui-truoc-nam-dau.png |
| R04 | 5f | HL có năm 2026; KTT mở năm với Năm 2027, ngày 01/01/2027 đến 31/12/2028 | Câu báo 5f; không lưu | PASS | artifacts/R04-buoc-1-nam-khong-khop-ngay-ket-thuc.png |
| R05 | 5e | MD có năm trước kết thúc 15/05/2027 dựng qua DB; lệnh mở năm 16/05/2027 đến 15/05/2028 (Integration) | Lỗi 5e; không lưu | PASS |  |
| R06 | 5c | HL có năm 2026; KTT mở năm 2027 từ 01/01/2027 đến 30/11/2027 | Câu báo 5c nêu ngày 31/12/2027; không lưu | PASS | artifacts/R06-buoc-1-khong-dai-12-thang.png |
| R07 | 5d | MD chưa có năm; KTT nhập 01/01/2027 đến 30/06/2028, Năm 2028 | Câu báo quá 15 tháng của 5d; không có hộp hỏi, không lưu | PASS | artifacts/R07-buoc-1-nam-dau-qua-15-thang.png |
| R08 | 5d, biên | MD chưa có năm; KTT nhập 04/10/2027 đến 31/12/2027 (89 ngày) | Câu báo ngắn hơn 90 ngày của 5d; không lưu | PASS | artifacts/R08-buoc-1-nam-dau-89-ngay.png |
| R09 | 5d | MD chưa có năm; KTT nhập 01/01/2027 đến 30/11/2027 | Câu báo phải kết thúc ngày cuối quý của 5d; không lưu | PASS | artifacts/R09-buoc-1-khong-ket-thuc-cuoi-quy.png |
| R10 | 5g | KTT mở năm, gắn bản chụp thông báo 20 MB + 1 byte, bấm Lưu | Câu báo 5g; không có năm mới, không có tệp trong kho | PASS | artifacts/R10-buoc-1-ban-chup-qua-20mb.png |
| R11 | issue #10 câu 1 | KTT xóa trắng ô Năm rồi bấm Lưu; lần khác xóa trắng Ngày kết thúc | Ô thiếu đánh dấu đỏ, câu "Chưa nhập" đúng tên ô; không lưu | PASS | artifacts/R11-buoc-1-thieu-nam.png, artifacts/R11-buoc-2-thieu-ngay-ket-thuc.png |
| R12 | issue #10 câu 2 | KTT nhập Năm là 202, bấm Lưu | Câu báo Năm phải gồm 4 chữ số; không lưu | PASS | artifacts/R12-buoc-1-nam-ba-chu-so.png |
| R13 | issue #10 câu 3 | HL có năm 2026; KTT mở năm 2026 với ngày kết thúc 31/12/2025, trước ngày bắt đầu | Câu báo ngày kết thúc phải sau ngày bắt đầu, không phải câu 5a; không lưu | PASS | artifacts/R13-buoc-1-ngay-ket-thuc-truoc-ngay-bat-dau.png |
| R14 | 1a | HL có 2025, 2026; KTT sửa năm 2025, đổi ngày kết thúc thành 30/09/2025 và Năm giữ 2025 | Câu báo 1a; năm và các kỳ giữ nguyên | PASS | artifacts/R14-buoc-1-khong-noi-lien-nam-sau.png |
| R15 | 1b | HL có 2025, 2026; KTT sửa năm 2026, đổi ngày bắt đầu thành 01/04/2026 | Câu báo 1b; năm và các kỳ giữ nguyên | PASS | artifacts/R15-buoc-1-khong-noi-lien-nam-truoc.png |
| R16 | 3a, biên | HL có năm 2025; KT điền ngày phát hành 31/12/2025 | Câu báo 3a đỏ dưới ô; không lưu, không có thông báo kiểm soát | PASS | artifacts/R16-buoc-1-ngay-bang-ngay-ket-thuc.png, artifacts/R16-buoc-2-sua-ngay-cau-loi-mat.png |
| R17 | 3a, biên | HL có năm 2025; KT điền ngày phát hành là ngày mai | Câu báo 3a; không lưu | PASS | artifacts/R17-buoc-1-ngay-mai.png |
| R18 | 3e | KT điền ngày phát hành hợp lệ, gắn tệp báo cáo 20 MB + 1 byte | Câu báo tệp quá 20 MB của 3e; ngày phát hành không được lưu | PASS | artifacts/R18-buoc-1-tep-bao-cao-qua-20mb.png |
| R19 | 3b | Năm 2025 đã có ngày phát hành; lệnh gửi thẳng xóa trắng ngày phát hành (Integration) | Bị từ chối với câu báo 3b; ngày giữ nguyên | PASS |  |
| R20 | 3c, ngoài phạm vi tới story 3 | Năm 2025 đã có ngày phát hành; lệnh gửi thẳng đổi sang ngày khác (Integration) | Bị từ chối với câu QT-93 h; ngày giữ nguyên, không có đề nghị nào | PASS |  |
| R21 | 4a | HL có năm 2026 ở cuối, có một lựa chọn chính sách dựng qua DB; KTT bấm Xóa, xác nhận | Câu báo 4a; năm còn nguyên | PASS | artifacts/R21-buoc-1-nam-co-lua-chon-chinh-sach.png |
| R22 | 4a | HL có năm 2026 ở cuối, một kỳ có dòng lịch sử khóa kỳ dựng qua DB; lệnh xóa (Integration) | Lỗi 4a; năm còn nguyên | PASS | artifacts/R22-buoc-1-nam-co-lich-su-khoa-ky.png |
| R23 | 4b | HL có 2025, 2026, 2027 đều trống; KTT bấm Xóa ở 2026, xác nhận | Câu báo 4b; năm còn nguyên | PASS | artifacts/R23-buoc-1-nam-nam-giua.png |
| R24 | QT-63 | QL (chỉ Xem) mở Năm và kỳ; rồi gửi thẳng lệnh mở năm | Không có nút Mở năm tài chính, Sửa, Xóa; lệnh bị từ chối 403, nhật ký có dòng Bị từ chối | PASS | artifacts/vai-tro-chi-xem-danh-sach-nam.png |
| R25 | QT-63 b | Người chỉ có Xem và Tạo gửi lệnh sửa năm; người chỉ có Xem và Sửa gửi lệnh mở năm và lệnh xóa năm (Integration) | Cả ba lệnh bị từ chối 403; trên màn hình mỗi người chỉ thấy nút của quyền mình có | PASS | artifacts/vai-tro-xem-va-sua-chi-co-nut-sua.png, artifacts/vai-tro-xem-va-tao-chi-co-nut-mo-nam.png |
| R26 | 4.1 ngoại lệ 4b | Người không có quyền Xem FIN-02 mở thẳng đường dẫn Năm và kỳ | Hiện câu thiếu quyền của Danh mục; nhật ký có dòng Bị từ chối. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R26-buoc-1-khong-co-quyen-xem.png |
| R27 | 4.1 ngoại lệ 4b | QTV mở thẳng đường dẫn Năm và kỳ | Bị từ chối với câu riêng cho Quản trị. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R27-buoc-1-quan-tri-bi-tu-choi.png |
| R28 | FIN-01 QT-16 | MD đang ngừng hoạt động và có năm 2027; KTT mở Năm và kỳ ở MD; rồi gửi thẳng lệnh sửa | Xem được danh sách và kỳ; không có nút ghi; lệnh ghi bị từ chối | PASS | artifacts/R28-buoc-1-cong-ty-ngung-hoat-dong-chi-xem.png |
| R29 | QT-14.1 a | HL chưa có năm; KT gửi thẳng lệnh mở năm 2025 với kỳ đầu tiên 07/2025 (Integration) | Bị từ chối; không có năm mới | PASS |  |
| R30 | QT-93 h | Năm 2025 có kỳ từng khóa (dựng qua DB); lệnh gửi thẳng đổi ngày kết thúc, lần khác đổi kỳ đầu tiên (Integration) | Cả hai bị từ chối với câu QT-93 h; năm và các kỳ giữ nguyên | PASS |  |
| R31 | Phạm vi dữ liệu | KTT đang làm việc ở HL gửi lệnh sửa và lệnh xóa với mã năm của MD (Integration) | Không tìm thấy (404); năm của MD giữ nguyên | PASS |  |
| R32 | Phụ thuộc | Kho tệp không ghi được; KTT mở năm có gắn bản chụp thông báo | Báo lỗi chung, không có năm mới và không có kỳ nào | PASS | artifacts/R32-buoc-1-kho-tep-loi.png |
| H16 | issue #13, QT-87 a | Năm 2025 đã điền ngày phát hành 20/03/2026, chưa có tệp, đang có nhãn Thiếu tệp; KT bấm Sửa, gắn tệp báo cáo, không đổi ngày, bấm Lưu | Ô ngày phát hành chỉ xem, ô tệp báo cáo còn gắn được; lưu xong hiện "Đã lưu năm tài chính 2025", nhãn Thiếu tệp mất, nhật ký có dòng Sửa, không có thêm thông báo kiểm soát; mở lại Sửa thì ô tệp báo cáo chỉ xem | PASS | artifacts/H16-buoc-1-ngay-chi-xem-tep-con-gan-duoc.png, artifacts/H16-buoc-2-nhan-thieu-tep-mat.png, artifacts/H16-buoc-3-mo-lai-hai-o-chi-xem.png |
| R33 | issue #13, 3c | Năm 2025 đang Thiếu tệp; lệnh gửi thẳng vừa gắn tệp báo cáo vừa đổi ngày phát hành (Integration) | Bị từ chối với câu QT-93 h; ngày giữ nguyên, tệp không được gắn, nhãn Thiếu tệp còn | PASS |  |
| H17 | issue #15, QT-14.1 | HL có năm 2025 (kỳ đầu tiên 07/2025) và 2026, đều trống; KTT xóa năm 2025; rồi sửa năm 2026, chọn Kỳ đầu tiên 07/2026 | Xóa được; kỳ đầu tiên của công ty thành 01/2026, 12 kỳ của 2026 đều Đang mở, không kỳ nào khóa sẵn; biểu mẫu sửa 2026 có ô Kỳ đầu tiên; chọn 07/2026 thì kỳ 1 đến 6 thành Đã khóa sẵn | PASS | artifacts/H17-buoc-1-xoa-nam-dau-con-nam-sau.png, artifacts/H17-buoc-2-chon-lai-ky-dau-tien.png, artifacts/H17-buoc-3-ky-1-den-6-khoa-san.png |
| E15 | issue #16 chỗ 2 | Năm 2025 là năm đầu, có kỳ từng khóa (dựng qua DB), KTT mở Sửa; năm 2026 không phải năm đầu, có kỳ từng khóa, KTT mở Sửa; năm không bị khóa ô, KT (không phải Kế toán trưởng) mở Sửa | Lần lượt: dòng mô tả câu 3 của issue #16 (có "kỳ đầu tiên dùng Finny"); dòng mô tả câu 4; không có dòng mô tả dù ô Kỳ đầu tiên chỉ xem | PASS | artifacts/E15-buoc-1-nam-dau-co-ky-tung-khoa.png, artifacts/E15-buoc-2-nam-sau-co-ky-tung-khoa.png, artifacts/E15-buoc-3-khong-khoa-o-khong-co-dong-mo-ta.png |
| E16 | issue #16 chỗ 3 | HL có năm 2025 với kỳ đầu tiên 07/2025; QL mở danh sách kỳ của 2025 | Kỳ 1 đến 6 có Ghi chú "Trước kỳ đầu tiên dùng Finny", cột Người khóa và Thời điểm khóa trống; kỳ 7 đến 12 Ghi chú trống | PASS | artifacts/E16-buoc-1-ghi-chu-ky-khoa-san.png |
| E17 | issue #16 chỗ 1 | HL có năm 2025, 2026 đều Đang mở; QL lọc Đã khóa | Đầu bảng và ô lọc còn nguyên; thân bảng hiện "Không tìm thấy năm tài chính phù hợp. Hãy đổi bộ lọc", không có nút | PASS | artifacts/E17-buoc-1-loc-khong-ra-nam.png |
| E27 | C4 (giữ dữ liệu đang nhập 28/12/2026) | Áp cho mọi màn FIN-02 đọc dữ liệu từ máy chủ (US-01 đến US-04, US-06 đến US-11). (test) Trang các kỳ của một năm: lần đọc lại năm và lần đọc lại danh sách kỳ cùng trả 500 | Một khung báo duy nhất; bấm "Thử lại" đọc lại cả hai | PASS |  |
| E28 | C4 (giữ dữ liệu đang nhập 28/12/2026) | Áp cho mọi màn FIN-02 đọc dữ liệu từ máy chủ (US-01 đến US-04, US-06 đến US-11). (test) Một lần đọc lại mất kết nối, một lần đọc lại khác trả 500 trên cùng trang | Khung báo hiện câu lỗi chung kèm "Thử lại", không hiện MSG-CHUNG-35 | PASS |  |
| H18 | Sửa 4, QT-93 d (TASK-1247) | HL có 2025, 2026 đều trống; KTT bấm Xóa ở dòng 2026, rồi bấm Không | Hộp xác nhận ghi "Xóa năm tài chính 2026? Việc này không hoàn tác được", nút Xóa tô đỏ và Không; bấm Không thì năm 2026 còn | PASS | artifacts/H18-buoc-1-hop-xac-nhan-xoa-nam.png |
| H24 | QT-93 d (rà soát 28/12/2026) | FiscalYearConfirmDialog (Xóa năm tài chính): con trỏ ở nút Không, bấm Enter; mở lại, bấm nút Xóa | Enter: hộp đóng, `onConfirm` không chạy. Bấm nút: `onConfirm` chạy một lần | PASS |  |
| R34 | mục 2.3 dòng 8 (rà soát 28/12/2026) | Biểu mẫu Sửa năm tài chính: bấm Enter ở ô một dòng. Hộp Gửi Tổng giám đốc xác nhận (không có ô một dòng): Enter ở ô Lý do, rồi Enter ở nút Gửi | Như trước khi sửa: lưu; ô Lý do xuống dòng, nút Gửi thì gửi | PASS |  |
| H19 | 4.3 luồng sửa 4 (rà soát 28/12/2026) | Năm 2026 trống; KTT xem trước kỳ 1; xóa năm | 204; năm và 12 kỳ mất; lượt Khóa kỳ của năm bị xóa, không còn trong `GET` lịch sử đối soát, mở chi tiết trả 404 | PASS | artifacts/H19-buoc-1-xoa-duoc-nam-da-xem-truoc-khoa-ky.png |
| H20 | 4.3 luồng sửa 1 (rà soát 28/12/2026) | Như H19 nhưng đổi ngày sang năm dương lịch 2027 | 200; kỳ sinh lại theo ngày mới; lượt còn, `periodId` rỗng, có trong `GET` lịch sử đối soát và mở được chi tiết | PASS |  |
| H21 | 4.3 luồng sửa 1 (rà soát 28/12/2026) | Năm đầu tiên trống; xem trước kỳ 1; đổi kỳ đầu tiên sang 07/2026 | 200; kỳ 1 đến 6 Đã khóa sẵn; `firstPeriodStart` của công ty đổi; lượt còn, `periodId` rỗng | PASS |  |
| H22 | QT-15 c (rà soát 28/12/2026) | Năm có một bút toán nháp; đọc danh sách và chi tiết năm | `areDatesLocked` và `isFirstPeriodLocked` là `true`; năm trống cạnh đó là `false` | PASS |  |
| H23 | issue #16 (rà soát 28/12/2026) | Mở hộp Sửa: (1) có bút toán, ô kỳ đầu tiên bị khóa; (2) có bút toán, không có ô kỳ đầu tiên hoặc ô chưa bị khóa; (3) chỉ có kỳ từng khóa, năm đầu tiên; (4) như 3, năm khác; (6) không ô nào khóa; và năm có cả bút toán lẫn kỳ từng khóa | Đúng từng chữ câu của issue #16 cho từng dòng; có cả hai thì ra câu bút toán; dòng 6 không hiện câu nào | PASS |  |
| E18 | QT-55 d (rà soát 28/12/2026) | Năm trống; KTT gửi lệnh khóa kỳ 2 khi kỳ 1 còn mở (bị từ chối, đã sinh lượt); xóa năm; làm lại với đổi ngày | 204 và 200; không kỳ nào có lịch sử khóa; xóa năm thì lượt bị xóa, đổi ngày thì lượt còn, `periodId` rỗng | PASS |  |
| E19 | QT-58 (rà soát 28/12/2026) | Năm 2026 và 2027 trống, mỗi năm xem trước hai kỳ; công ty có một lượt Hằng đêm; xóa năm 2027 | Chỉ hai lượt của năm 2027 bị xóa; lượt của năm 2026 còn và giữ `periodId`; lượt Hằng đêm không đổi | PASS |  |
| E20 | QT-16 a, QT-15 c (rà soát 28/12/2026) | Năm có kỳ 1 đã khóa (có lượt Khóa kỳ) và đã xem trước kỳ 2; xóa năm; rồi đổi ngày | Câu 4a; câu QT-93 h; mọi lượt giữ nguyên `periodId` | PASS | artifacts/E20-buoc-1-nam-co-ky-tung-khoa-khong-xoa.png |
| E21 | QT-16 (rà soát 28/12/2026) | Năm trống; gửi cùng lúc 5 lần xem trước kỳ 1 và một lệnh xóa năm | Lệnh xóa trả 204 hoặc 409, không 500; xem trước trả 200 hoặc 404, không 500; không trả câu 4a vì năm trống; năm đã xóa thì không còn lượt nào của nó | PASS |  |
| E22 | QT-58 (rà soát 28/12/2026) | Năm 2026 và 2027 trống; ba lượt xem trước ở năm 2027: một lượt tìm ra dòng lệch ở kỳ của năm 2026, một lượt đã đóng dòng lệch của một lượt Hằng đêm cũ, một lượt không có dòng nào; xóa năm 2027 | 204; hai lượt đầu còn, `periodId` rỗng; lượt thứ ba bị xóa; hai dòng lệch không đổi | PASS |  |
| E23 | QT-58 (rà soát 28/12/2026) | Năm trống; xem trước kỳ 1; đổi ngày sang năm 2027; rồi xóa năm | 204; lượt đã thả khi sửa còn nguyên, `periodId` rỗng | PASS |  |
| R35 | 4.3 4a (rà soát 28/12/2026) | Năm có một bút toán nháp, chưa có kỳ từng khóa; xóa năm | Câu 4a nêu năm; năm, kỳ, bút toán còn nguyên | PASS |  |
| R36 | QT-93 h (rà soát 28/12/2026) | Như R35; đổi năm; đổi ngày; đổi kỳ đầu tiên (ba lệnh) | Câu QT-93 h cả ba lần; không kỳ nào đổi | PASS |  |
| R37 | QT-16 a (rà soát 28/12/2026) | Như R35, R36 với bút toán đã ghi sổ, rồi với bút toán đã hủy | Như R35, R36 | PASS |  |
| R38 | QT-15 c (rà soát 28/12/2026) | Bút toán của năm 2027 có dòng `journal_entry_revisions` trỏ tới kỳ 3 của năm 2026 (test chèn thẳng: luồng Sửa thẳng hiện không cho đổi sang năm khác); đã xem trước kỳ 3; xóa và đổi ngày năm 2026 | Câu 4a; câu QT-93 h; lượt giữ nguyên `periodId` | PASS |  |
| R39 | lưới cuối (rà soát 28/12/2026) | Năm trống; test chèn thẳng một dòng `account_balances` cho kỳ 1; xóa năm; đổi ngày | Câu 4a; câu QT-93 h; không 500; năm và kỳ còn nguyên | PASS |  |
| R40 | lưới cuối (rà soát 28/12/2026) | Năm trống; gửi lệnh sửa với `taxNoticeFileId` không có trong kho tệp | Như trước khi sửa, không bị đổi thành câu QT-93 h | PASS |  |
| R41 | 4.3 luồng sửa 4 (rà soát 28/12/2026) | Năm 2025 lệch số dư; năm 2026 chưa có bút toán, đã xem trước kỳ 1 nên có dòng lệch mang sang, mỗi dòng gắn một tệp; xóa năm 2026 | 204; dòng lệch ở kỳ của năm 2026 mất cùng ghi chú và phần gắn tệp; dòng lệch của năm 2025, tệp gắn với nó và tệp gốc trong kho còn nguyên | PASS |  |
| R42 | 4.3 luồng sửa 1 (rà soát 28/12/2026) | Năm đầu tiên chưa có bút toán, còn dòng lệch của lần đối soát cũ, mỗi dòng gắn một tệp; đổi ngày; đổi kỳ đầu tiên | 200, sửa được; dòng lệch ở kỳ của năm mất cùng ghi chú và phần gắn tệp, tệp gốc còn; lượt đối soát còn, `periodId` rỗng; nhật ký ghi số dòng lệch đã xóa | PASS |  |
| H25 | QT-93 c (rà soát 28/12/2026) | Mở năm 2026 | Câu "Đã mở năm..." ở góc, hết 5 giây thì mất | PASS | artifacts/H25-buoc-1-mo-nam-cau-bao-o-goc.png |
| H26 | QT-93 c (rà soát 28/12/2026) | Sửa năm, lưu | "Đã lưu năm tài chính 2025" ở góc | PASS | artifacts/H26-buoc-1-luu-nam-cau-bao-o-goc.png |
| H27 | QT-93 c (rà soát 28/12/2026) | Gửi Tổng giám đốc ngày phát hành | Câu "Đã gửi..." ở góc | PASS |  |
| H28 | QT-93 c (rà soát 28/12/2026) | Xóa năm | "Đã xóa năm tài chính 2025" ở góc | PASS |  |
| H29 | QT-63 a (rà soát 28/12/2026) | Người đề nghị chỉ có quyền Xem mở danh sách năm | Cột Thao tác còn, có đúng một nút "Rút đề nghị" | PASS | artifacts/H29-buoc-1-khong-quyen-sua-van-rut-duoc.png |
| H30 | QT-63 a, QT-93 c (rà soát 28/12/2026) | Người ở H29 rút đề nghị | Gửi một lệnh rút; câu "Đã rút đề nghị..." ở góc | PASS | artifacts/H30-buoc-1-da-rut-de-nghi.png |
| H31 | 4.3 bước 6, QT-14.1 (rà soát 28/12/2026) | Năm đầu tiên, chọn kỳ 07/2026, rồi chọn lại 01/2026 | Câu nói các kỳ trước 07/2026 Đã khóa; rồi về câu cũ | PASS | artifacts/H31-buoc-1-cau-mo-nam-co-ky-khoa-san.png |
| H32 | Bảng 4.3 dòng 8 (rà soát 28/12/2026) | Sửa năm 2025: xóa trắng Ngày thông báo, Lưu | Lưu được; mở lại ô trống; không có câu báo | PASS |  |
| H33 | Bảng 4.3 dòng 8 (rà soát 28/12/2026) | Sửa năm 2025: gõ đè Ngày thông báo thành 16/07/2025, Lưu | Lưu được; mở lại hiện 16/07/2025 | PASS |  |
| H34 | FIN-13 Bảng 4.2a dòng 3 (rà soát 28/12/2026) | Sửa một bút toán nháp: đổi Ngày chứng từ sang ngày thật khác, Lưu nháp | Lưu được; trang bút toán hiện ngày mới | PASS |  |
| E24 | QT-93 c (rà soát 28/12/2026) | Sau H25: Back, rồi Forward; đọc lại trạng thái của địa chỉ như khi tải lại trang | Câu mở năm không hiện lại, không nằm trong trạng thái của địa chỉ | PASS |  |
| E25 | QT-93 c (rà soát 28/12/2026) | Mở năm dưới React StrictMode | Toast hiện đúng một lần | PASS |  |
| E26 | 4.3 bước 6, QT-14.1 (rà soát 28/12/2026) | Chọn kỳ 07/2026 rồi đổi Năm sang 2025 | Kỳ đầu tiên về kỳ 1, câu về câu cũ của năm 2025 | PASS |  |
| E29 | mục 6 dòng 8 (rà soát 28/12/2026) | Sửa năm 2025: gõ "31/0" vào Ngày thông báo, chưa rời ô; rồi rời ô, chưa bấm Lưu | Đang gõ: không viền đỏ, không câu. Rời ô: viền đỏ, chưa có câu (như hiện nay) | PASS |  |
| E30 | MSG-CHUNG-16 (rà soát 28/12/2026) | Tiếp E29: bấm Lưu khi ô còn "31/0" | Bị từ chối, tên ô Ngày thông báo; ô vẫn hiện 31/0 | PASS |  |
| E31 | mục 6 dòng 8 (rà soát 28/12/2026) | Sau R46: xóa trắng Ngày thông báo, Lưu | Câu mất khi ô trống; lưu được, ngày bị xóa | PASS |  |
| E32 | locale (rà soát 28/12/2026) | Đổi sang tiếng Anh, lặp R46 | Câu tiếng Anh của MSG-CHUNG-16 với tên ô tiếng Anh; không có chữ tiếng Việt | PASS | artifacts/E32-buoc-2-tieng-anh.png |
| E33 | Bảng 4.3 dòng 12 (rà soát 28/12/2026) | Sửa năm 2025: gõ Ngày phát hành 31/06/2026, rời ô, Lưu | Tệp báo cáo vẫn còn trong ô tệp sau khi rời ô; bị từ chối, tên ô Ngày phát hành báo cáo tài chính năm | PASS |  |
| E34 | Bảng 4.3 dòng 3, 11 (rà soát 28/12/2026) | Mở năm đầu tiên: gõ Ngày bắt đầu 31/06/2027, chưa bấm Lưu | Không hiện số kỳ, gợi ý 12 tháng; ô Kỳ đầu tiên không nhận giá trị lạ; không có lời gọi máy chủ nào | PASS |  |
| E35 | FIN-13 UC 4.2 (rà soát 28/12/2026) | Lập bút toán có dòng ngoại tệ theo tỷ giá ghi sổ và một dòng 131 có đối tác: gõ Ngày hạch toán và Ngày chứng từ thành 31/06/2027, chưa lưu | Không có lời gọi xem trước, số chứng từ dự kiến, tỷ giá ghi sổ nào mang ngày sai; không hiện gợi ý kỳ; Hạn thanh toán không tự điền; không có thông báo lỗi | PASS |  |
| E36 | Bảng 4.3 dòng 2 (rà soát 28/12/2026) | Sửa năm: gõ Ngày bắt đầu 31/06/2027, rồi đổi ô Năm | Hai ô ngày điền lại theo năm mới, chữ sai và viền đỏ mất | PASS |  |
| E37 | L-010 (rà soát 28/12/2026) | Sửa DA-01 và Sửa năm: ô ngày sai sau khi bấm Lưu | Cả hai màn cùng viền đỏ của Date Input; không ô nào có câu mà thiếu viền đỏ | PASS |  |
| E38 | MSG-CHUNG-16, ô lọc (rà soát 28/12/2026) | Sổ cái tài khoản: đang xem 01/01 đến 31/01/2027, gõ Từ ngày 31/06/2027, rời ô | Sổ đang hiện giữ nguyên, địa chỉ trang không đổi, không gọi máy chủ; câu MSG-CHUNG-16 dưới ô Từ ngày, không phải "Hãy chọn ngày" | PASS |  |
| E39 | 4.3 luồng sửa 1 (rà soát 28/12/2026) | Năm 2025 (năm đầu) và 2026 trống, đều có dòng lệch, mỗi dòng gắn một tệp; đổi kỳ đầu tiên của năm 2025 | 200; chỉ dòng lệch của năm 2025 mất; dòng lệch của năm 2026 và tệp gắn với chúng còn nguyên | PASS |  |
| E40 | 4.3 luồng sửa 1 (rà soát 28/12/2026) | Năm trống còn dòng lệch; chỉ sửa Số thông báo | 200; kỳ, lượt đối soát, dòng lệch không đổi | PASS |  |
| E41 | 4.3 luồng sửa 1 (rà soát 28/12/2026) | Đang đổi ngày năm trống thì có người mở hộp Khóa kỳ, sinh thêm lượt hoặc dòng lệch | Làm lại và sửa được, không báo câu QT-93 h | PASS |  |
| R43 | QT-93 c (rà soát 28/12/2026) | Mở năm, sửa năm: có ngày phát hành, thiếu tệp (3e) | Câu nhắc 3e là khung trong trang, câu xong ở góc | PASS |  |
| R44 | QT-63 a (rà soát 28/12/2026) | Người khác, chỉ có quyền Xem | Không có nút nào | PASS |  |
| R45 | QT-63 a (rà soát 28/12/2026) | Người đề nghị ở công ty ngừng hoạt động | Không có nút nào | PASS |  |
| R46 | MSG-CHUNG-16 (rà soát 28/12/2026) | Sửa năm 2025: gõ Ngày thông báo 31/06/2026, Lưu | Bị từ chối, tên ô Ngày thông báo; mở lại vẫn 15/07/2025 | PASS | artifacts/R46-buoc-2-sua-nam-hai-o-sai.png |
| R47 | MSG-CHUNG-16 (rà soát 28/12/2026) | Sửa năm 2025: gõ Ngày phát hành 31/06/2026, Lưu | Bị từ chối, tên ô Ngày phát hành báo cáo tài chính năm; mở lại vẫn 20/03/2026 | PASS | artifacts/R46-buoc-2-sua-nam-hai-o-sai.png |
| R48 | MSG-CHUNG-16 (rà soát 28/12/2026) | Mở năm: gõ Ngày bắt đầu 31/06/2027, Lưu | Bị từ chối, tên ô Ngày bắt đầu; không phải câu "Chưa nhập Ngày bắt đầu" | PASS |  |
| R49 | MSG-CHUNG-16 (rà soát 28/12/2026) | Mở năm: gõ Ngày kết thúc 31/06/2028, Lưu | Bị từ chối, tên ô Ngày kết thúc; không có câu so hai ngày | PASS |  |
| R50 | mục 6 dòng 8 (rà soát 28/12/2026) | Mở năm: xóa trắng Ngày bắt đầu, gõ Ngày thông báo 31/06/2027, Lưu | Ngày bắt đầu: câu chưa nhập; Ngày thông báo: MSG-CHUNG-16; không lưu | PASS |  |
| R51 | MSG-CHUNG-16 (rà soát 28/12/2026) | Test của hàm kiểm: 00/01/2027, 32/01/2027, 31/04/2027, 15/00/2027, 15/13/2027, 01/01/0000 | Đều không phải ngày thật; 01/01/2027, 31/01/2027, 31/12/2027 là ngày thật | PASS |  |
| R52 | MSG-CHUNG-16 (rà soát 28/12/2026) | FIN-13 lập bút toán: gõ Ngày hạch toán 31/06/2027, Lưu nháp | Bị từ chối, tên ô Ngày hạch toán; không phải câu "Chưa nhập ngày hạch toán" | PASS | artifacts/R52-buoc-2-but-toan.png |
| R53 | MSG-CHUNG-16 (rà soát 28/12/2026) | FIN-13 sửa bút toán nháp có Ngày chứng từ: gõ 31/06/2027, Lưu nháp | Bị từ chối, tên ô Ngày chứng từ; mở lại ngày cũ còn | PASS |  |
| R54 | MSG-CHUNG-16, ô trong bảng (rà soát 28/12/2026) | FIN-13 bút toán: gõ Hạn thanh toán 31/06/2027 ở dòng 2 (ô trong bảng), lần khác ở khung chi tiết dòng, Lưu nháp | Không lưu; dòng 2 tô đỏ, dưới bảng có "Dòng 2:" kèm MSG-CHUNG-16 tên ô Hạn thanh toán; ô vẫn hiện 31/06/2027 | PASS |  |
| R55 | MSG-CHUNG-16 (rà soát 28/12/2026) | FIN-13 Đảo bút toán: gõ Ngày hạch toán 31/06/2027, bấm Ghi sổ bút toán đảo | Bị từ chối, tên ô Ngày hạch toán; không có bút toán đảo; không phải câu "Bạn chưa chọn ngày hạch toán" | PASS |  |
| R56 | MSG-CHUNG-16 (rà soát 28/12/2026) | FIN-13 sửa nháp của bút toán đảo: gõ Ngày hạch toán 31/06/2027, Lưu | Bị từ chối, tên ô Ngày hạch toán | PASS |  |
| R57 | Máy chủ (rà soát 28/12/2026) | API: gửi "31/06/2027", rồi "2027-06-31", vào từng ô ngày của các route ghi: năm tài chính, dự án, quy tắc đánh số, quy chế, hồ sơ nhân viên, nghỉ việc, làm việc lại, bút toán, đảo bút toán | Mỗi lần 400, không lưu, dữ liệu cũ còn nguyên | PASS |  |
| R58 | Máy chủ (rà soát 28/12/2026) | API: gửi null hoặc chuỗi rỗng vào ô ngày bắt buộc: Ngày bắt đầu, Ngày kết thúc khi mở năm; Hiệu lực từ ngày; Ngày ban hành, Áp dụng từ; Ngày hạch toán; Ngày nghỉ việc | Mỗi lần 400, không lưu | PASS |  |
| R59 | QT-15 c (rà soát 28/12/2026) | Năm trống còn dòng lệch và còn số dư lưu ở kỳ của nó; đổi ngày | Câu QT-93 h; năm, kỳ, lượt, dòng lệch còn nguyên | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-danh-sach-nam-mot-nam.png: Trang Năm và kỳ ở trạng thái mặc định, có một năm.
- artifacts/man-hinh-hop-thoai-sua-nam.png: Hộp thoại Sửa năm khi chưa ô nào bị khóa.
- artifacts/man-hinh-hop-xac-nhan-xoa.png: Hộp xác nhận xóa năm, nút Xóa tô đỏ.
- artifacts/vai-tro-chi-xem-danh-sach-nam.png: Người chỉ có quyền Xem: không có nút Mở năm tài chính, Sửa, Xóa.
- artifacts/vai-tro-xem-va-sua-chi-co-nut-sua.png: Người có Xem và Sửa: chỉ có nút Sửa.
- artifacts/vai-tro-xem-va-tao-chi-co-nut-mo-nam.png: Người có Xem và Tạo: chỉ có nút Mở năm tài chính.
- artifacts/H01-buoc-2-danh-sach-nam-trong.png: Trang Năm và kỳ ở trạng thái rỗng.
- artifacts/R32-buoc-1-kho-tep-loi.png: Hộp thoại ở trạng thái lỗi chung.
- artifacts/man-hinh-o-tep-sau-khi-chon.png: Ô Bản chụp thông báo sau khi chọn tệp, có tên tệp và nút Gỡ.
- artifacts/hoi-quy-he-thong-tai-khoan-tu-loi-vao.png: Hồi quy: Hệ thống tài khoản mở từ trang Lối vào.
- artifacts/hoi-quy-danh-ba-doi-tac-tu-loi-vao.png: Hồi quy: Danh bạ đối tác mở từ trang Lối vào.

## Ghi chú kết quả

- H11: chạy lại ngày 23/12/2026 với HL có 2025, 2026, 2027, xóa năm 2027 còn trống; dòng 2026 kế tiếp được chọn.
- Rà soát 28/12/2026: case có ảnh (H19, H25, H26, H29, H30, H31, E20) bấm trên app thật (Chromium, backend và database thật); H19 lúc bấm chưa có phần xóa dòng lệch của R41. Các case còn lại chỉ kiểm bằng test: H20 đến H22, E18 đến E23, E39, E40, R35 đến R42, R59 bằng e2e backend, E41 bằng test đơn vị backend, phần còn lại bằng test frontend.
- R42 đạt từ ngày 28/12/2026: chủ dự án quyết sửa ngày, kỳ đầu tiên của năm trống cũng xóa dòng lệch ở kỳ của năm đó, như khi xóa năm (R41).
- Case giữ dữ liệu đang nhập 28/12/2026 (E27, E28): chạy 28/12/2026 trên nhánh sửa lỗi, backend và frontend cục bộ, Chrome thật mở bằng `pw`; case "(test)" chạy bằng `pnpm test:ci`, 4881 test qua. Dữ liệu: pháp nhân Hoàn Long (HL) và Mindra (MD) với dữ liệu nạp sẵn của develop, năm 2027 đã mở; Kế toán trưởng (KTT) có đủ quyền FIN-02, Tổng giám đốc (TGĐ) của HL.
- Cách ghi của các case này: C4 là lỗi đọc lại không được thay màn hình đang có dữ liệu; C5 là Hủy, Esc hỏi lại khi biểu mẫu đã nhập; C6 là rời biểu mẫu đã nhập bằng menu, đường dẫn, Back, Forward thì hỏi; dòng 7, 8 là mục 2.3 của FIN-02; dòng 17, 19 là mục 6 của FIN-01. "(trình duyệt)" bắt buộc chạy trên Chrome thật bằng `pw` ở `/release` và có ảnh; "(test)" chạy bằng test của frontend, không có ảnh. "Đọc lại lỗi" là chặn yêu cầu GET của danh sách đang mở (trả 500, hoặc ngắt mạng) rồi chuyển sang cửa sổ khác quá 60 giây và quay lại. "Đã nhập" là đã đổi ít nhất một ô so với lúc mở.
- Tệp test của các case này, trong `finny_fe/src`: `fin02-reads.test.tsx` (E27, E28); `lib/kept-read.test.ts` (E27, E28).
- Rà soát 28/12/2026, ô ngày không hợp lệ (H32 đến H34, E29 đến E38, R46 đến R58):
  - Chạy trên Chrome với máy chủ và Postgres thật ngày 28/12/2026: E32 (Sửa năm, tiếng Anh); R46 và R47 cùng một lần Lưu, hai câu đúng tên ô, đọc database thấy hai ngày cũ và `updatedAt` không đổi; R52 (bút toán, cả Ngày hạch toán và Ngày chứng từ). Các case khác chỉ có test tự động.
  - US-02 giữ phần dùng chung của Date Input (E37, R51), phần máy chủ của mọi route ghi (R57, R58) và các case ở màn FIN-13 (H34, E35, E38, R52 đến R56), vì FIN-13 chưa có story trong repo. Các màn khác: FIN-03 US-01 E13, E14 ở danh bạ đối tác; FIN-01 US-07 E31 ở lịch sử pháp nhân, phòng ban; FIN-01 US-08 E95 ở rà soát phiên; FIN-01 US-09 R80, R81 ở hồ sơ nhân viên; US-08 R60 ở đánh số; US-04 R80 ở quy chế; US-07 H25, H26, H27, E27, E28, E29, R51, R52, R53, R54 ở dự án.
  - Đặc tả chưa nói, đang làm: ô lọc gõ sai hiện câu MSG-CHUNG-16 dưới ô khi rời ô và không lọc theo ngày đó (FIN-03 US-01 E13, FIN-01 US-07 E31, US-02 E38, FIN-01 US-08 E95, FIN-03 US-01 E14); Hạn thanh toán gõ sai trong bảng dòng bút toán thì câu nằm dưới bảng, mở đầu bằng "Dòng 2:" (R54); giữa lúc rời ô và lúc bấm Lưu, ô có viền đỏ mà chưa có câu (E29).
