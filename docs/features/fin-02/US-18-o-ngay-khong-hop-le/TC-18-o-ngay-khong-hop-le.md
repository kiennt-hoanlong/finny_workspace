# TC-18: ô ngày không hợp lệ

Last run: 2026-12-28, 44/44 PASS (frontend vitest, máy chủ e2e; 14 case chạy thêm hoặc chỉ chạy trên Chrome)
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba 22596f2, docs/r0-fin-01.md mục 7 MSG-CHUNG-16 và mục 6 dòng 8; FIN-02 UC 4.3 Bảng 4.3, UC 4.15 Bảng 4.15; bảng nơi dùng ở plan.md -->

"Bị từ chối" nghĩa là: không lưu gì, ngày đã lưu trước đó còn nguyên khi mở lại, ô vẫn hiện đúng chữ đã gõ, ô có viền đỏ, dưới ô có câu MSG-CHUNG-16 với tên ô của case. Case nào khác thì ghi rõ.

Dữ liệu chung: Kế toán trưởng ở Hoàn Long. Năm 2025 có Ngày thông báo 15/07/2025, Ngày phát hành 20/03/2026 kèm tệp báo cáo. Dự án DA-01 có Ngày bắt đầu 04/01/2027, Ngày kết thúc 30/06/2027.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | 19 ô nhập ở 10 biểu mẫu, 14 ô lọc ở 7 màn (bảng ở plan.md) | 19/19 ô nhập, 14/14 ô lọc | R01 đến R19, E13 đến E17; test frontend từng nơi theo cột Test của plan.md |
| Phân vùng | Giá trị ô ngày: trống; ngày thật; gõ dở; đủ 8 số nhưng không có thật; dán chuỗi khác dạng | 5/5 | H01, H03, E02, R01, E11 |
| Biên | Ngày 0, 1, cuối tháng, cuối tháng + 1; tháng 0, 1, 12, 13; 29/02 năm nhuận và năm thường; năm 0000 | 11/11 | H04, R09, R10 |
| Bảng quyết định | Ô bắt buộc hay không × trống, sai, đúng | 6/6 | H01, H03, R01, R03, R08, H04 |
| Bảng quyết định | Hai ô ngày: cả hai sai; một trống bắt buộc và một sai; cả hai đúng nhưng ngược thứ tự | 3/3 | R07, R08, E10 |
| Trạng thái | Câu báo: chưa có, hiện sau Lưu, mất khi sửa đúng, mất khi xóa trắng, mất khi chọn lịch | 5/5 | E01, R01, E03, E04, H05 |
| Mốc thời gian | Năm nhuận | 2/2 | H04, R09 |
| Trạng thái dùng chung | Không có: không thêm quy tắc nào dựa vào database | — | — |
| Phụ thuộc bên ngoài | Lời gọi theo ngày lúc đang gõ: xem trước, số chứng từ, tỷ giá, lịch sử, danh sách lọc | 5/5 | E07, E08, E13, E14, E15 |
| Danh sách | Lọc theo ngày: ngày sai không lọc, địa chỉ trang không mang ngày sai | 4/4 | E13, E14, E15, E16 |
| Phân quyền | Không đổi | — | — |
| Máy chủ | Route ghi có ngày: chuỗi dd/mm/yyyy, ngày không có thật dạng yyyy-mm-dd, rỗng ở ô bắt buộc | 3/3 | R20, R21 |
| Ngoài phạm vi | Nhập từ Excel (không có cột ngày), ô Tháng lương, hộp Khóa kỳ, Hủy, Esc, Back, tải lại | — | Theo out_of_scope của story |
| Câu hỏi mở | Câu dưới ô lọc (E13 đến E17); nơi đặt câu của Hạn thanh toán (R17); viền đỏ trước khi bấm Lưu (E01) | — | Câu 1, 2, 3 của story; case viết theo best guess |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | Bảng 4.3 dòng 8 | Sửa năm 2025: xóa trắng Ngày thông báo, Lưu | Lưu được; mở lại ô trống; không có câu báo | PASS | |
| H02 | Bảng 4.15 dòng 6, 7 | Sửa DA-01: xóa trắng Ngày bắt đầu và Ngày kết thúc, Lưu | Lưu được; danh sách và trang dự án không còn hai ngày | PASS | |
| H03 | Bảng 4.3 dòng 8 | Sửa năm 2025: gõ đè Ngày thông báo thành 16/07/2025, Lưu | Lưu được; mở lại hiện 16/07/2025 | PASS | |
| H04 | MSG-CHUNG-16 | Thêm dự án với Ngày bắt đầu 29/02/2028 | Lưu được; dự án hiện 29/02/2028 | PASS | |
| H05 | MSG-CHUNG-16 | Sửa DA-01: gõ Ngày kết thúc 31/06/2027, Lưu, rồi mở lịch chọn 29/06/2027, Lưu | Lần đầu bị từ chối; lịch mở ở tháng hiện tại; chọn ngày xong ô hiện 29/06/2027, câu và viền đỏ mất; lần hai lưu được | PASS | artifacts/H05-buoc-3-chon-lai-tu-lich.png |
| H06 | FIN-13 Bảng 4.2a dòng 3 | Sửa một bút toán nháp: đổi Ngày chứng từ sang ngày thật khác, Lưu nháp | Lưu được; trang bút toán hiện ngày mới | PASS | |
| E01 | mục 6 dòng 8 | Sửa năm 2025: gõ "31/0" vào Ngày thông báo, chưa rời ô; rồi rời ô, chưa bấm Lưu | Đang gõ: không viền đỏ, không câu. Rời ô: viền đỏ, chưa có câu (như hiện nay) | PASS | |
| E02 | MSG-CHUNG-16 | Tiếp E01: bấm Lưu khi ô còn "31/0" | Bị từ chối, tên ô Ngày thông báo; ô vẫn hiện 31/0 | PASS | |
| E03 | mục 6 dòng 8 | Sau R07 (hai câu đang hiện): sửa Ngày bắt đầu thành 30/06/2027, chưa bấm Lưu | Câu và viền đỏ của Ngày bắt đầu mất ngay; câu của Ngày kết thúc còn | PASS | |
| E04 | mục 6 dòng 8 | Sau R01: xóa trắng Ngày thông báo, Lưu | Câu mất khi ô trống; lưu được, ngày bị xóa | PASS | |
| E05 | locale | Đổi sang tiếng Anh, lặp R01 | Câu tiếng Anh của MSG-CHUNG-16 với tên ô tiếng Anh; không có chữ tiếng Việt | PASS | artifacts/E05-buoc-2-tieng-anh.png |
| E06 | Bảng 4.3 dòng 12 | Sửa năm 2025: gõ Ngày phát hành 31/06/2026, rời ô, Lưu | Tệp báo cáo vẫn còn trong ô tệp sau khi rời ô; bị từ chối, tên ô Ngày phát hành báo cáo tài chính năm | PASS | |
| E07 | Bảng 4.3 dòng 3, 11 | Mở năm đầu tiên: gõ Ngày bắt đầu 31/06/2027, chưa bấm Lưu | Không hiện số kỳ, gợi ý 12 tháng; ô Kỳ đầu tiên không nhận giá trị lạ; không có lời gọi máy chủ nào | PASS | |
| E08 | FIN-13 UC 4.2 | Lập bút toán có dòng ngoại tệ theo tỷ giá ghi sổ và một dòng 131 có đối tác: gõ Ngày hạch toán và Ngày chứng từ thành 31/06/2027, chưa lưu | Không có lời gọi xem trước, số chứng từ dự kiến, tỷ giá ghi sổ nào mang ngày sai; không hiện gợi ý kỳ; Hạn thanh toán không tự điền; không có thông báo lỗi | PASS | |
| E09 | Bảng 4.3 dòng 2 | Sửa năm: gõ Ngày bắt đầu 31/06/2027, rồi đổi ô Năm | Hai ô ngày điền lại theo năm mới, chữ sai và viền đỏ mất | PASS | |
| E10 | L-008 | Sửa DA-01: Ngày bắt đầu 30/06/2027, Ngày kết thúc 01/01/2027, Lưu | Chỉ có câu ngày kết thúc trước ngày bắt đầu như hiện nay, không có MSG-CHUNG-16 | PASS | |
| E11 | MSG-CHUNG-16 | Sửa DA-01: dán "2027-06-30" vào Ngày bắt đầu, Lưu | Ô hiện 20/27/0630; bị từ chối, tên ô Ngày bắt đầu | PASS | |
| E12 | L-010 | Sửa DA-01 và Sửa năm: ô ngày sai sau khi bấm Lưu | Cả hai màn cùng viền đỏ của Date Input; không ô nào có câu mà thiếu viền đỏ | PASS | |
| E13 | Câu hỏi 1 | FIN-03 danh sách đối tác, bộ lọc Ngày tạo: gõ Từ ngày 31/06/2027, rời ô; rồi sửa thành 30/06/2027 | Lúc sai: danh sách không lọc theo Từ ngày, địa chỉ trang không có createdFrom, không có lời gọi mang ngày sai, viền đỏ và câu dưới ô. Sửa xong: lọc từ 30/06/2027, câu mất | PASS | artifacts/E13-buoc-2-bo-loc-doi-tac.png, artifacts/E13-buoc-3-mo-lai-hop-loc.png |
| E14 | Câu hỏi 1 | Lịch sử thay đổi của pháp nhân và của phòng ban (DateRange): gõ Đến ngày 31/06/2027, rời ô | Không gọi máy chủ theo từng phím; bảng giữ kết quả không lọc đầu đó; câu dưới ô Đến ngày | PASS | |
| E15 | Câu hỏi 1 | Sổ cái tài khoản: đang xem 01/01 đến 31/01/2027, gõ Từ ngày 31/06/2027, rời ô | Sổ đang hiện giữ nguyên, địa chỉ trang không đổi, không gọi máy chủ; câu MSG-CHUNG-16 dưới ô Từ ngày, không phải "Hãy chọn ngày" | PASS | |
| E16 | Câu hỏi 1 | Rà soát phiên, thẻ lượt đăng nhập; lịch sử hồ sơ nhân viên; đối soát số dư: gõ Từ ngày 31/06/2027, rời ô | Như E13 ở cả ba màn: không lọc, địa chỉ trang không mang ngày sai, câu dưới ô | PASS | artifacts/E16-buoc-2-luot-dang-nhap.png |
| E17 | Câu hỏi 1 | Ở E13: ô lọc còn chữ sai, bấm nút Back rồi Forward của trình duyệt | Ô lọc theo địa chỉ trang; không còn chữ sai treo lại | PASS | artifacts/E17-buoc-3-sau-back-forward.png |
| R01 | MSG-CHUNG-16 | Sửa năm 2025: gõ Ngày thông báo 31/06/2026, Lưu | Bị từ chối, tên ô Ngày thông báo; mở lại vẫn 15/07/2025 | PASS | artifacts/R01-buoc-2-sua-nam-hai-o-sai.png |
| R02 | MSG-CHUNG-16 | Sửa năm 2025: gõ Ngày phát hành 31/06/2026, Lưu | Bị từ chối, tên ô Ngày phát hành báo cáo tài chính năm; mở lại vẫn 20/03/2026 | PASS | artifacts/R01-buoc-2-sua-nam-hai-o-sai.png |
| R03 | MSG-CHUNG-16 | Mở năm: gõ Ngày bắt đầu 31/06/2027, Lưu | Bị từ chối, tên ô Ngày bắt đầu; không phải câu "Chưa nhập Ngày bắt đầu" | PASS | |
| R04 | MSG-CHUNG-16 | Mở năm: gõ Ngày kết thúc 31/06/2028, Lưu | Bị từ chối, tên ô Ngày kết thúc; không có câu so hai ngày | PASS | |
| R05 | MSG-CHUNG-16 | Thêm dự án: gõ Ngày bắt đầu 31/06/2027, Lưu | Bị từ chối, tên ô Ngày bắt đầu; không có dự án mới | PASS | artifacts/R05-buoc-2-them-du-an.png |
| R06 | MSG-CHUNG-16 | Sửa DA-01: gõ Ngày kết thúc 31/06/2027, Lưu | Bị từ chối, tên ô Ngày kết thúc; mở lại vẫn 30/06/2027 | PASS | |
| R07 | mục 6 dòng 8 | Sửa DA-01: Ngày bắt đầu 31/06/2027 và Ngày kết thúc 31/04/2027, Lưu | Hai câu MSG-CHUNG-16, mỗi ô một câu đúng tên; không có câu so hai ngày | PASS | artifacts/R07-buoc-2-sua-du-an-hai-o-sai.png |
| R08 | mục 6 dòng 8 | Mở năm: xóa trắng Ngày bắt đầu, gõ Ngày thông báo 31/06/2027, Lưu | Ngày bắt đầu: câu chưa nhập; Ngày thông báo: MSG-CHUNG-16; không lưu | PASS | |
| R09 | MSG-CHUNG-16 | Sửa DA-01: gõ Ngày bắt đầu 29/02/2027, Lưu | Bị từ chối, tên ô Ngày bắt đầu | PASS | |
| R10 | MSG-CHUNG-16 | Test của hàm kiểm: 00/01/2027, 32/01/2027, 31/04/2027, 15/00/2027, 15/13/2027, 01/01/0000 | Đều không phải ngày thật; 01/01/2027, 31/01/2027, 31/12/2027 là ngày thật | PASS | |
| R11 | MSG-CHUNG-16 | Quy tắc đánh số: gõ Hiệu lực từ ngày 31/06/2027, Lưu; lặp ở Đổi từ ngày | Bị từ chối, tên ô Hiệu lực từ ngày, lần sau Ngày hiệu lực mới; không phải câu bắt buộc | PASS | |
| R12 | MSG-CHUNG-16 | Quy chế kế toán: gõ Ngày ban hành 31/06/2027, lần khác Áp dụng từ 31/06/2027, Lưu | Bị từ chối, đúng tên ô; không phải câu "Chưa nhập" | PASS | |
| R13 | MSG-CHUNG-16 | FIN-01 Sửa hồ sơ nhân viên có Ngày vào làm 05/01/2027: gõ 31/06/2027, Lưu | Bị từ chối, tên ô Ngày vào làm; mở lại vẫn 05/01/2027 | PASS | artifacts/R13-buoc-2-ho-so-nhan-vien.png |
| R14 | MSG-CHUNG-16 | FIN-01 Ghi nhận nghỉ việc; Làm việc lại; Thêm hồ sơ nghỉ trước 2027: gõ ô ngày 31/06/2027, Lưu | Cả ba bị từ chối với tên ô Ngày nghỉ việc, Ngày làm việc lại, Ngày nghỉ việc; không phải câu chưa nhập hay câu chung | PASS | |
| R15 | MSG-CHUNG-16 | FIN-13 lập bút toán: gõ Ngày hạch toán 31/06/2027, Lưu nháp | Bị từ chối, tên ô Ngày hạch toán; không phải câu "Chưa nhập ngày hạch toán" | PASS | artifacts/R15-buoc-2-but-toan.png |
| R16 | MSG-CHUNG-16 | FIN-13 sửa bút toán nháp có Ngày chứng từ: gõ 31/06/2027, Lưu nháp | Bị từ chối, tên ô Ngày chứng từ; mở lại ngày cũ còn | PASS | |
| R17 | Câu hỏi 2 | FIN-13 bút toán: gõ Hạn thanh toán 31/06/2027 ở dòng 2 (ô trong bảng), lần khác ở khung chi tiết dòng, Lưu nháp | Không lưu; dòng 2 tô đỏ, dưới bảng có "Dòng 2:" kèm MSG-CHUNG-16 tên ô Hạn thanh toán; ô vẫn hiện 31/06/2027 | PASS | |
| R18 | MSG-CHUNG-16 | FIN-13 Đảo bút toán: gõ Ngày hạch toán 31/06/2027, bấm Ghi sổ bút toán đảo | Bị từ chối, tên ô Ngày hạch toán; không có bút toán đảo; không phải câu "Bạn chưa chọn ngày hạch toán" | PASS | |
| R19 | MSG-CHUNG-16 | FIN-13 sửa nháp của bút toán đảo: gõ Ngày hạch toán 31/06/2027, Lưu | Bị từ chối, tên ô Ngày hạch toán | PASS | |
| R20 | Máy chủ | API: gửi "31/06/2027", rồi "2027-06-31", vào từng ô ngày của các route ghi: năm tài chính, dự án, quy tắc đánh số, quy chế, hồ sơ nhân viên, nghỉ việc, làm việc lại, bút toán, đảo bút toán | Mỗi lần 400, không lưu, dữ liệu cũ còn nguyên | PASS | |
| R21 | Máy chủ | API: gửi null hoặc chuỗi rỗng vào ô ngày bắt buộc: Ngày bắt đầu, Ngày kết thúc khi mở năm; Hiệu lực từ ngày; Ngày ban hành, Áp dụng từ; Ngày hạch toán; Ngày nghỉ việc | Mỗi lần 400, không lưu | PASS | |

Tên test tự động mang mã case. Chạy trên Chrome với máy chủ và Postgres thật ngày 28/12/2026:

- E05 (Sửa năm, tiếng Anh), E17 (Back và Forward ở bộ lọc Ngày tạo của đối tác).
- R01 và R02 cùng một lần Lưu: hai câu đúng tên ô; đọc database thấy hai ngày cũ và `updatedAt` không đổi.
- R05, R07, E03, H04, H02 (chỉ Ngày kết thúc) ở dự án.
- H05: ngày chọn từ lịch là 28/12/2026, trước Ngày bắt đầu của dữ liệu dựng, nên câu MSG-CHUNG-16 mất và hiện câu so hai ngày; phần lưu được kiểm bằng test tự động.
- R13 (hồ sơ nhân viên): đọc database thấy ngày cũ còn nguyên. R15 (bút toán, cả Ngày hạch toán và Ngày chứng từ).
- E13: đủ các bước, thêm bước bấm ra ngoài hộp lọc rồi mở lại: câu và viền đỏ còn. E16: chạy ở thẻ lượt đăng nhập; hai màn còn lại chỉ có test tự động.
- Các case khác chỉ có test tự động.
- Sau khi rebase lên develop c7f6414a, ba bảng lịch sử thay đổi (E14, phần nhân viên của E16) dùng ô ngày của `record-history` (#177): khi một ô sai thì đầu kia cũng chưa lọc và danh sách giữ nguyên. Test đã đổi theo và đạt.
