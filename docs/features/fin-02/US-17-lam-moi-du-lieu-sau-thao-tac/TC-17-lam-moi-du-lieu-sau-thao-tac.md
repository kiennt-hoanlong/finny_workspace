Last run: 2026-12-28, 34 PASS
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/examples-and-nfr.md mục 6 dòng 19 a, c; docs/product/release-0/fin-02/rules.md QT-93 a, QT-02 a b, QT-73 a, QT-83 b c; uc-4-10 luồng ngừng dùng bước 1; uc-4-08 luồng sửa bước 1; FIN-01 UC 4.3 3b. Bản chép trong repo (FIN-02 v1.68), chưa so với finny-tai-lieu-ba -->

Dữ liệu chung: database nạp sẵn, pháp nhân đang làm việc là Hoàn Long. KTT là Kế toán trưởng có đủ quyền FIN-02 và FIN-13; TGĐ là Tổng giám đốc Hoàn Long; KTV là kế toán viên có quyền lập bút toán. Mỗi case chạy trong MỘT thẻ trình duyệt, không tải lại trang giữa các bước. "Trong 60 giây" nghĩa là bước sau làm khi màn hình đích vừa được xem chưa tới 60 giây (ô chọn của bút toán: chưa tới 5 phút); đây là điều kiện để lỗi lộ ra trên develop.
"ĐK" là điều kiện đầu, "Bước" là thao tác. Case ghi (tự động) chỉ chạy bằng test của frontend (vitest, MSW), không có ảnh. Case còn lại chạy trên Chrome thật với backend, Postgres, Redis thật, và một phần có thêm bản tự động; case nào nằm ở file test nào ghi ở cuối trang.
Case phụ thuộc câu hỏi của story: H14, H15 (câu 2); E17, E18 (câu 3).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Bốn phát hiện của bản rà soát: V12, V15, V18, T14 (ba ý) | 6/6 | H01, H02, H03, H06, H07, H08, H14 |
| Bảng quyết định | Lệnh ghi (17 dòng của bảng phụ thuộc ở plan) × màn hình khác hiện dữ liệu lấy từ nó | 12/17 dòng có màn hình dùng ở Release 0, mỗi dòng ít nhất một cặp; đủ 17 dòng ở R04 | H01 đến H09, H11, H13, R04 |
| Phân vùng | Query: đang hiện, không hiện, cố ý đứng yên (10 loại), vừa bị xóa | 4/4 | E01 đến E06, E13 |
| Phân vùng | Mutation: ghi thành công, ghi bị từ chối. Mutation không ghi (kiểm, xuất) không gọi hàm nên không có case | 2/2 | H01 đến H13, E16, R05 |
| Đồng thời | Hai lệnh ghi liên tiếp; lần đọc đang chạy (bốn ca); đọc trùng của chính màn hình | 3/3 | E07, E08, E12 |
| Phụ thuộc lỗi | Đọc lại lỗi 500 ở màn đang xem, ở màn khác | 2/2 | R01, R02 |
| Bảng quyết định | V18: trạng thái của mục (Đang dùng, Ngừng dùng, Chưa kích hoạt) × nơi sửa (cây, trang chi tiết) × thao tác (sửa, thêm hồ sơ) | 5/12 ô, các ô còn lại cùng nhánh code | H14, H15, E17, E18 |
| Hành vi giữ lại | Rút đề nghị ở màn của phân hệ; bảng tra MISA giữ dòng vừa lưu; xóa dự án không đọc lại dự án đã xóa; phiên của thẻ | 4/4 | E01, E13, E14, E15 |
| Phân quyền | Không đổi ô quyền nào | — | — |
| Danh sách, trường nhập | Không có danh sách hay ô nhập mới | — | — |
| Ngoài phạm vi | Thay đổi của người khác ở trình duyệt khác; lệnh ghi bị từ chối vì người khác vừa đổi; dời bộ lọc Tính chất, ô tìm; màn lỗi thay cả trang (C4) | — | xem `out_of_scope` và câu 1, 3 |
| Câu hỏi mở | Mốc cũ cho thay đổi của người khác; mục Ngừng dùng có sửa được không; QT-93 a khi dòng không khớp bộ lọc | — | Câu 1 đến 3 của story; H14, H15, E17, E18 theo Best guess |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | F1-6 dòng 19 a; QT-83 b (V12) | ĐK: lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đang Bật; KTT đã gửi đề nghị đổi Hạn khóa kỳ từ 20 sang 15. TGĐ đăng nhập. Bước: 1. Mở Chính sách kế toán, thẻ Tham số: dòng Hạn khóa kỳ ghi 20 và "Chờ xác nhận". 2. Trong 60 giây, mở Xác nhận của Tổng giám đốc, bấm Xác nhận đề nghị đó, nhập mật khẩu. 3. Mở lại thẻ Tham số | Bước 3: dòng Hạn khóa kỳ ghi 15, không còn "Chờ xác nhận", ngay khi màn hình hiện; không phải chờ hay tải lại | PASS | |
| H02 | dòng 19 a; QT-83 c (V12) | ĐK: KTT đã gửi đề nghị mở lại kỳ 12/2027 (năm đã phát hành báo cáo). KTT đăng nhập. Bước: 1. Mở Năm và kỳ, năm 2027: kỳ 12 có nhãn chờ xác nhận và nút Rút đề nghị. 2. Trong 60 giây, mở Xác nhận của Tổng giám đốc, bấm Rút yêu cầu, đồng ý. 3. Mở lại Năm và kỳ, năm 2027. Lặp lại với TGĐ bấm Từ chối | Bước 3: kỳ 12/2027 không còn nhãn chờ, có lại nút Mở lại kỳ; kỳ vẫn Đã khóa | PASS | |
| H03 | UC 4.10 luồng ngừng dùng bước 1; QT-02 b (V15) | ĐK: loại chứng từ PC đang Đang dùng. KTT đăng nhập. Bước: 1. Mở Bút toán › Lập bút toán, mở ô Loại chứng từ: có PC. 2. Trong 5 phút, mở Danh mục › Loại chứng từ, Ngừng dùng PC, đồng ý. 3. Mở lại Lập bút toán, mở ô Loại chứng từ. 4. Dùng lại PC rồi mở lại ô đó. 5. Thêm loại chứng từ mới "PX1" rồi mở lại ô đó | Bước 3: không còn PC. Bước 4: có lại PC. Bước 5: có PX1 | PASS | |
| H04 | QT-83 a, b; QT-02 b (V12, V15) | ĐK: KTT đã gửi đề nghị ngừng dùng nguồn tiền VCB-HL. TGĐ đăng nhập (TGĐ có quyền lập bút toán trong dữ liệu thử). Bước: 1. Mở Lập bút toán, ô Nguồn tiền: có VCB-HL. 2. Trong 5 phút, mở Xác nhận của Tổng giám đốc, Xác nhận đề nghị. 3. Mở lại Lập bút toán, ô Nguồn tiền | Bước 3: không còn VCB-HL | PASS | |
| H05 | QT-02 b | ĐK: loại tiền EUR Đang dùng, chưa có nguồn tiền dùng. KTT. Bước: 1. Mở Lập bút toán, ô Loại tiền: có EUR. 2. Trong 5 phút, mở Danh mục › Loại tiền, Ngừng dùng EUR. 3. Mở lại Lập bút toán, ô Loại tiền | Bước 3: không còn EUR | PASS | |
| H06 | dòng 19 a (T14 ý 1) | ĐK: tài khoản dùng chung 64271 có trong bảng tra MISA cũ (cột Tài khoản Finny). KTT. Bước: 1. Mở Bảng tra tài khoản MISA cũ, tìm dòng có 64271: thấy tên cũ. 2. Trong 60 giây, mở Hệ thống tài khoản, Sửa 64271, đổi tên, Lưu. 3. Mở lại Bảng tra tài khoản MISA cũ | Bước 3: dòng đó hiện tên mới của 64271 | PASS | |
| H07 | dòng 19 a (T14 ý 2) | ĐK: dự án DA-01 có hạng mục con dùng loại chi phí là hạng mục VP-THUE. KTT. Bước: 1. Mở chi tiết dự án DA-01: cột Loại chi phí ghi tên cũ của VP-THUE. 2. Trong 60 giây, mở Hạng mục chi phí, Sửa VP-THUE, đổi tên, Lưu. 3. Mở lại chi tiết dự án DA-01 và danh sách Dự án | Bước 3: Loại chi phí hiện tên mới ở cả hai màn | PASS | |
| H08 | QT-73 a (T14 ý 3) | ĐK: loại chứng từ PT có quy tắc đánh số đã Thiết lập, chưa cấp số nào. KTT. Bước: 1. Mở Đánh số chứng từ: dòng PT có nút Thiết lập. 2. Trong 60 giây, lập một bút toán loại PT và Ghi sổ. 3. Mở lại Đánh số chứng từ | Bước 3: dòng PT có nút Đổi từ ngày, không còn Thiết lập; cột số đã cấp gần nhất có số của bút toán vừa ghi | PASS | |
| H09 | QT-02 a | ĐK: hạng mục chi phí HM-MOI Đang dùng, chưa dùng ở đâu (có nút Xóa). KTT. Bước: 1. Mở Hạng mục chi phí: nút của dòng HM-MOI có chữ Xóa. 2. Trong 60 giây, lập bút toán có một dòng dùng HM-MOI, Ghi sổ. 3. Mở lại Hạng mục chi phí | Bước 3: nút của dòng HM-MOI không còn chữ Xóa | PASS | |
| H10 | dòng 19 a (tự động) | ĐK: màn của mình đọc lại xong ngay; một query khác đang hiện không bao giờ trả lời. Bước: gọi hàm với `own` là key của màn mình | Hàm trả về khi `own` đọc xong, không chờ query kia (hộp đóng và câu báo hiện ngay sau hàm) | PASS | |
| H11 | dòng 19 a | ĐK: loại chứng từ PC có dòng ở Tài khoản ngầm định và ở Nghiệp vụ mẫu. KTT. Bước: 1. Mở Tài khoản ngầm định và Nghiệp vụ mẫu: thấy tên cũ của PC. 2. Trong 60 giây, Sửa tên PC ở Loại chứng từ, Lưu. 3. Mở lại hai màn đó | Bước 3: cả hai hiện tên mới của PC | PASS | |
| H13 | dòng 19 a | ĐK: kỳ 07/2025 Đang mở, có một bút toán Đã ghi sổ ngày 15/07/2025, không còn bút toán Nháp. KTT. Bước: 1. Mở bút toán đó: có nút Đính kèm tệp. 2. Trong 60 giây, mở Năm và kỳ, Khóa kỳ 07/2025. 3. Mở lại bút toán và trang Tổng hợp của bút toán | Bước 3: màn bút toán và Tổng hợp theo trạng thái Đã khóa của kỳ (như khi tải lại trang) | PASS | |
| H14 | QT-93 a (V18) | ĐK: hạng mục VP-CU đang Ngừng dùng. KTT. Bước: 1. Mở Hạng mục chi phí, lọc Trạng thái Ngừng dùng, mở trang chi tiết VP-CU. 2. Bấm Sửa, đổi tên, Lưu | Về cây hạng mục; bộ lọc Trạng thái là Ngừng dùng; dòng VP-CU hiện với tên mới và đang được chọn; câu "Đã lưu hạng mục VP-CU" ở góc màn hình | PASS | |
| H15 | QT-93 a (V18) | ĐK: như H14. Bước: ở trang chi tiết VP-CU bấm Thêm hồ sơ, nhập tên hồ sơ, Lưu | Như H14: về cây, bộ lọc Ngừng dùng, dòng VP-CU được chọn, số hồ sơ tăng 1 | PASS | |
| E01 | FIN-01 UC 4.3 3b (tự động) | ĐK: phiên đang có người dùng. Bước: gọi hàm | Phiên không bị đọc lại, không bị đánh dấu cũ | PASS | |
| E02 | FIN-01 QT nhật ký (tự động) | ĐK: lời kiểm quyền mở màn hình đã trả lời. Bước: gọi hàm | Không có lời kiểm quyền thứ hai | PASS | |
| E03 | FIN-13, UC 4.3 (tự động) | ĐK: bản sao bút toán đang điền vào biểu mẫu; giá trị mặc định của biểu mẫu năm đang mở. Bước: gọi hàm | Hai query này không bị đọc lại | PASS | |
| E04 | FIN-01 UC 4.1 6a (tự động) | ĐK: lời kiểm phiên của trang và lời kiểm phiên ngầm đã trả lời. Bước: gọi hàm | Không có lời gọi kiểm phiên thêm | PASS | |
| E05 | quy ước (tự động) | Quét `features/*/queries.ts` | Mỗi query khai `staleTime: Infinity` đều khai `meta: KEPT_AFTER_WRITE`; thiếu một cái thì test đỏ | PASS | |
| E06 | dòng 19 a (tự động) | ĐK: bộ nhớ đệm có ba query: A đang hiện, B không hiện, C của chính màn hình. Bước: gọi hàm với `own` là C | C và A được đọc lại, mỗi cái một lần; B không được đọc nhưng bị đánh dấu cũ; lần mở B sau đó gửi một lời gọi | PASS | |
| E07 | (tự động) | ĐK: như E06. Bước: gọi hàm | C chỉ có đúng một lời gọi GET (không bị hủy rồi gửi lại) | PASS | |
| E08 | (tự động) | ĐK: một query đang đọc dở từ trước lệnh ghi: (a) đã có dữ liệu, (b) lần đọc đầu tiên, (c) màn của nó đã đóng, (d) do một hàm gọi. Bước: gọi hàm | (a) đọc lại ngay; (b) đọc lại khi lần đầu trả lời, không hiện lỗi; (c) câu trả lời về vẫn bị coi là cũ; (d) hàm gọi vẫn nhận câu trả lời, không báo lỗi | PASS | |
| E11 | (tự động) | Gọi hàm không có `own` (như lưu tài khoản có hỏi mật khẩu) | Trả về ngay; mọi query vẫn bị đánh dấu cũ | PASS | |
| E12 | (tự động) | Hai lệnh ghi thành công cách nhau 50 ms | Sau lệnh thứ hai, query đang hiện mang dữ liệu đọc sau lệnh thứ hai | PASS | |
| E13 | QT-93 b (tự động) | ĐK: đang ở trang chi tiết một dự án chưa dùng. Bước: Xóa dự án | Không có lời gọi GET nào tới dự án vừa xóa (không có 404); về danh sách như hiện nay | PASS | |
| E14 | QT-93 a (tự động) | ĐK: ở Bảng tra tài khoản MISA cũ. Bước: sửa Tài khoản Finny của một dòng, Lưu | Dòng vừa lưu hiện giá trị mới ngay, được chọn, như hiện nay | PASS | |
| E15 | QT-83 c (tự động) | ĐK: nguồn tiền có đề nghị đang chờ. Bước: Rút đề nghị ở màn Nguồn tiền | Như hiện nay: câu "Đã rút đề nghị" kèm mã, nguồn chờ tạo rời danh sách, có một dòng được chọn | PASS | |
| E16 | F1-6 dòng 19 c (tự động) | ĐK: máy chủ trả JOURNAL_ENTRY_STALE cho một lệnh ghi trên bút toán. Bước: gửi lệnh | Chỉ các query của bút toán bị đánh dấu cũ | PASS | |
| E17 | QT-93 a, câu 3 | ĐK: hạng mục VP-THUE Đang dùng. Bước: ở trang chi tiết bấm Sửa, đổi tên, Lưu | Về cây với bộ lọc Trạng thái "Tất cả", dòng VP-THUE được chọn (như hiện nay) | PASS | |
| E18 | QT-93 a, câu 3 | ĐK: trên cây đang lọc Ngừng dùng và có chữ ở ô tìm khớp VP-CU. Bước: Dùng lại VP-CU từ menu của dòng | Như hiện nay: bộ lọc Trạng thái dời sang Đang dùng, ô tìm giữ, dòng VP-CU được chọn | PASS | |
| R01 | dòng 19 a, c (tự động) | ĐK: lần đọc lại `own` lỗi. Bước: gọi hàm | Hàm trả về bình thường, không ném lỗi | PASS | |
| R02 | dòng 19 a (tự động) | ĐK: lần đọc lại của một query khác đang hiện lỗi. Bước: gọi hàm | Hàm trả về bình thường, không ném lỗi | PASS | |
| R04 | bài học L-004 (tự động) | Với mỗi hàm ghi dùng chung của FIN-02, đề nghị và FIN-13, một lệnh đại diện (bảng trong test): đặt một query lạ vào bộ nhớ đệm, chạy lệnh ghi thành công | Query lạ bị đánh dấu cũ ở mọi dòng của bảng | PASS | |
| R05 | dòng 19 c (tự động) | Một lệnh ghi bị trả 409 | Không query nào của feature khác bị đánh dấu cũ | PASS | |

## Ghi chú cách chạy

- Đã chạy trên Chromium với backend và Postgres thật ngày 28/12/2026: H01 (Hạn khóa kỳ), H03 bước 1 đến 3 (loại HDM), H05 (loại tiền USD), H06 (tài khoản 1121), H14, E17, E18 (hạng mục LUONG). Dữ liệu thử dùng các mã này thay cho mã ghi trong case. H01, H03, H06, H14 chạy cả trên bản chưa sửa và thấy đúng lỗi. Ảnh ở `artifacts/` (`truoc-*` là bản chưa sửa); H03 không có ảnh.
- Chỉ chạy bằng test tự động, không có ảnh: H10, E01 đến E08, E11 đến E16, R01, R02, R04, R05.
- H07 (chi tiết dự án, chưa có danh sách), H08, H15 PASS bằng test trang, chưa chạy trên Chrome thật. H03 bước 4, 5 chưa chạy.
- H02, H04, H09, H11, H13 cũng chạy trên Chromium với backend và Postgres thật ngày 28/12/2026, không tải lại trang giữa các bước, mỗi lượt dưới 10 giây. Cả năm chạy thêm trên bản chưa sửa (`truoc-*`) và thấy đúng lỗi: bước 3 vẫn hiện dữ liệu cũ. Điều kiện đầu chuẩn bị qua API của sản phẩm.
  - H02: dùng kỳ 12/2025, không dùng 12/2027, vì ngày phát hành báo cáo phải sau khi năm kết thúc và không sau hôm nay. Năm 2025 đã khóa đủ kỳ, ngày phát hành 31/03/2026. Chạy cả hai lượt: KTT Rút yêu cầu, TGĐ Từ chối (ảnh có đuôi `-tu-choi`).
  - H04: vai trò Tổng giám đốc mặc định không có quyền Tạo của FIN-13, và không được giữ cùng vai trò kế toán. Quản trị bật ô quyền này ở ma trận quyền trước khi chạy, chạy xong đã tắt lại. Nguồn tiền VCB-HL gắn tài khoản 1121.
  - H09: dùng HM-MOI2 (bản chưa sửa: HM-MOI3), Nợ 811, Có 242, ngày 28/12/2026. "Xóa" mất ở chữ trên nút của dòng ("Sửa · Ngừng dùng"). Menu mở từ nút đó vẫn có Xóa, kể cả khi tải lại trang: code để menu giữ đủ thao tác, story này không đổi. Bấm Xóa thì máy chủ từ chối vì hạng mục đã dùng.
  - H11: tên cũ là "Phiếu chi"; đổi thành "Phiếu chi tên A" trên bản chưa sửa, "Phiếu chi tên B" trên bản đã sửa. Loại PC, một dòng Tài khoản ngầm định (Chi phí, Nợ 6427) và nghiệp vụ mẫu NV900. Ảnh của Nghiệp vụ mẫu có đuôi `-nghiep-vu-mau`.
  - H13: điều kiện đã sửa ngày 28/12/2026. Bản trước ghi bút toán Nháp, nhưng kỳ còn bút toán Nháp thì không khóa được (ảnh `H13-con-nhap-khong-khoa-duoc.png`). Chạy với bút toán BT-2025-00001: sau khi khóa kỳ, trang Tổng hợp ghi "Kỳ 07/2025 đã khóa", màn bút toán mất nút Đính kèm tệp, giống khi tải lại trang.
- Test nằm ở (trong `finny_fe/src`): `pages/refresh-after-write.test.tsx`: H01, H03, H06, H07, H08. `pages/expense-item-detail-page.test.tsx`: H14, H15. `lib/refresh-after-write.test.ts`: H10, E06, E07, E08, E11, E12, E13, R01, R02. `refresh-after-write.guard.test.tsx`: E01, E03, E04, E05, E16, R04, R05. `features/access/hooks.test.tsx`: E02. Test có sẵn: E13 ở `pages/project-detail-page.test.tsx` (H07), E14 ở `pages/misa-accounts-page.test.tsx` (H06), E15 ở `pages/cash-sources-page.test.tsx` (H31).
- Đã bỏ: H12 (trùng R04), E19 (mutation không ghi không gọi hàm), E20 (chuyển pháp nhân không đổi ở story này), E09, E10, R03 (không đặt hạn chờ).
- Tài khoản thử: KTT, TGĐ, KTV theo dữ liệu nạp sẵn của môi trường thử; H04 cần TGĐ có quyền lập bút toán. Không có thì chỉ chạy bản tự động của H04: đổi người đăng nhập giữa các bước làm mất bộ nhớ đệm nên không thử được lỗi này.
- Mã PC, PT, EUR, 64271, VP-THUE, VCB-HL, DA-01, HM-MOI, VP-CU là ví dụ; /work chọn mã có thật trong dữ liệu thử và ghi lại ở đây.
- Đếm theo loại: 14 HAPPY, 16 EDGE, 4 ERROR.
