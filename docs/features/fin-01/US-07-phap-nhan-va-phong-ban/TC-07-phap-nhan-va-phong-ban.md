Last run: 2026-12-30 (hai người sửa cùng lúc, TASK-1556: E130 đến E133). Trước đó: 2026-12-29 (H122: chữ mặc định của ô chọn; chụp lại ảnh H120, H121); 2026-12-29 (H120, H121, E120 đến E122, R120, R121 của TASK-1468); 2026-12-29 (rà soát đủ trường hợp 29/12/2026: E37, E38, E83, R46, R47, chạy bằng test frontend; giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend và trên Chrome, theo cột Kết quả). Trước đó: 2026-12-28 (rà soát 28/12/2026: ô ngày không hợp lệ, case mới E31; hai người sửa cùng lúc, case mới E32, E33). Trước đó: 2026-12-25 (H33 đến H35, E25 đến E28, R40, R41 của TASK-1358). Các case khác chạy 2026-12-10, trừ H36, H37, E29, E30 của PR #196 chạy 2026-12-28
Last synced: 2026-12-29. Trước đó: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-06-khai-bao-phap-nhan.md, uc-4-07-khai-bao-phong-ban.md, sequences.md biểu đồ 13, 14, 15 -->

Dữ liệu chung: dữ liệu của script cài đặt (Hoàn Long = HL, Mindra = MDR, tám tài khoản và hồ sơ). QT là quản trị viên của cả hai pháp nhân, đang làm việc ở Mindra. NS là trưởng bộ phận nhân sự (vai trò Nhân sự ở cả hai). TGĐ là Tổng giám đốc Hoàn Long, GĐ là Giám đốc Mindra, KTT là Kế toán trưởng của cả hai, QC là Trưởng bộ phận QC.
"Pháp nhân X" là pháp nhân do case tự thêm, công ty mẹ Hoàn Long. Câu báo ghi bằng mã nhánh của use case. Case đồng thời (E01 đến E10) viết thành test e2e, chủ dự án chạy. Quyết định 2026-12-10: phần không có design không dựng trên màn hình; case ghi "gọi API" hoặc "mã lỗi của ..." được kiểm ở máy chủ, mã B1 đến B10 là điểm bị chặn ở câu hỏi 1 của story. 94 PASS, 10 BYPASS.

Coverage của phần rà soát 28/12/2026:

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Rà soát 28/12/2026 | Ô lọc Đến ngày của lịch sử thay đổi gõ ngày không có thật; phần chung ở FIN-02 US-02 | 2/2 màn | E31 |
| Đồng thời | Hai người cùng sửa một pháp nhân, một phòng ban | 2/2 biểu mẫu | E32, E33 |
| Đồng thời | Phòng ban vừa bị người khác xóa: mở hộp Sửa, Lưu, hỏi Ngừng dùng, Ngừng dùng, Dùng lại, Xóa; của pháp nhân khác hoặc chưa từng có; người chỉ có quyền Xem | 8/8 | R72, R73 |
| Phân vùng | Trưởng phòng chưa giữ vai trò Quản lý (3e): thêm, sửa, giữ nguyên, đổi sang người có vai trò, bỏ; quản trị viên: có, không có, chính là trưởng phòng | 8/8 | H25, H74, E84 |

Coverage của 19 bug QC ngày 29/12/2026 (TASK-1436 đến TASK-1454: H41 đến H43, H60 đến H69, E40 đến E46, E60 đến E82, R50 đến R54, R60 đến R71). Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0, UC 4.6, UC 4.7, Bảng 3.8.

Đối chiếu từng câu, phần Pháp nhân (UC 4.6):

| Vị trí | Câu, vế | Case |
| --- | --- | --- |
| 4b | gõ thì ô không nhận ký tự ngoài danh sách | R51 |
| 4b | dán thì ô đánh dấu đỏ, "Mã pháp nhân chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại", không lưu | R51 |
| QT-12 a | "So trùng không phân biệt chữ hoa, chữ thường: đã có HL thì không thêm được hl" | R52, E41, E42 |
| 4b | "Mã pháp nhân MDR đã có. Hãy nhập mã pháp nhân khác" | R04, R52 |
| 4c | "Tỷ lệ sai, kể cả nhập quá hai chữ số thập phân: hiện "Tỷ lệ sở hữu không hợp lệ. Hãy nhập số lớn hơn 50 và không quá 100, tối đa hai chữ số thập phân. Chỉ nhập khi đã chọn công ty mẹ"" | R08 |
| 4c | "Tỷ lệ từ 50 trở xuống: hiện "Tỷ lệ sở hữu chưa đủ để là công ty mẹ. Hãy nhập trên 50"" | R50, E40 |
| 4c | chỉ nhận chữ số và một dấu phẩy khi gõ; dán có dấu chấm hoặc chữ thì như tỷ lệ sai | R08 |
| Mục 6 dòng 8 | chỉ ô vừa đổi giá trị được kiểm lại | E40, E43 |
| S1d | chỉ liệt kê người đang hoạt động và đang giữ vai trò Kế toán trưởng tại pháp nhân này | H43 |
| S1d | Danh sách trống thì hiện "Chưa ai giữ vai trò Kế toán trưởng tại Mindra. ..." | H43 |
| S1d | Người đang đứng tên mà bị khóa tài khoản vẫn hiện ở ô cho tới khi được thay | E15 |
| S1b | Gửi thẳng người chưa giữ vai trò | R10 |
| Bảng 4.6 dòng 5 | Địa chỉ tối đa 500 ký tự | E43, E44, R53 |
| MSG-CHUNG-20 | "<Tên ô> tối đa <N> ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" | E44 |
| Ngừng hoạt động, bước 1 | câu hỏi, hai nút "Ngừng hoạt động" và "Không" | H15 |
| Ngừng hoạt động, bước 1 | kỳ đã kết thúc trước ngày ngừng hoạt động mà chưa khóa | H41 |
| Hoạt động lại, bước 3 | câu hỏi, hai nút "Hoạt động lại" và "Không" | H19 |
| QT-16.2 a, QT-32 b | Trang chi tiết pháp nhân ngừng hoạt động chỉ còn nút "Hoạt động lại"; quản trị viên tại Hoàn Long làm việc ở pháp nhân nào cũng được | H42 |
| 2a | Người không giữ vai trò Quản trị tại Hoàn Long không thấy nút | R54 |
| S1f | Tệp lớn hơn 20 MB; mất kết nối khi tải tệp (TASK-1436, TASK-1443) | Đã đúng, không sửa: test có sẵn trong `company-evidence.test.tsx` |

Coverage 30 nhóm, phần Pháp nhân:

| Nhóm | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| 1. Điểm vào | `POST`, `PATCH /companies`; form-options; deactivation-preview; reactivate; hai biểu mẫu, hai hộp hỏi | đủ | H15, H19, H43, H41, R51 |
| 2. Trường nhập | Mã (dấu cách, có dấu, ký tự lạ, trùng khác hoa thường); tỷ lệ (chữ, dấu chấm, âm, ba số thập phân, 0, 50, 50,01, 100, 100,01); địa chỉ 500, 501 | mọi vùng | R08, R50 đến R53, E43, E44, E11 |
| 3. Quy tắc nhiều điều kiện | Tỷ lệ: đúng dạng × có công ty mẹ × trên 50 | 4/4 cột có nghĩa | R08, R50, E40 |
| 4. Vòng đời | Ngừng hoạt động × (hoạt động lại, thêm, sửa, ngừng), từ trong và ngoài pháp nhân | đủ ô | H19, H42, R13, R54, H18 |
| 5. Mốc thời gian | Kỳ kết thúc trước hôm nay theo giờ Việt Nam; kỳ chưa kết thúc | 2/2 | H41 |
| 6. Trạng thái dùng chung | Hai mã khác hoa thường gửi cùng lúc | 1/1 | E41 |
| 7. Phụ thuộc bên ngoài | Không có thay đổi | — | — |
| 8. Danh sách | Người chọn làm Kế toán trưởng: trống, một người, người đang đứng tên | 3/3 | H43, E15, E16 |
| 9. Phân quyền | Quản trị tại Hoàn Long, chỉ quản trị ở pháp nhân ngừng hoạt động | 2/2 | H42, R54 |
| 10. Nhánh của biểu đồ | Không thêm nhánh | — | — |
| 11. Câu chữ | Bảng trên | đủ | — |
| 12. Điều hướng | Không đổi | — | H04 (có sẵn) |
| 13. Bàn phím và tiêu điểm | Hai hộp hỏi: Enter, Esc, tiêu điểm mở ở "Không". Rời biểu mẫu thuộc nhánh fix/fin-01-giu-du-lieu-dang-nhap | 6/6 | E46 |
| 14. Đổi khi trang đang mở | Người giữ vai trò bị khóa giữa hai lần mở biểu mẫu; pháp nhân đang làm việc hoạt động lại thì phiên đọc lại | 2/2 | H43, H42 |
| 15. Tương tác với phần khác | Bảng ảnh hưởng ở `plan.md` | — | — |
| 16. Trạng thái của giao diện | Ô Kế toán trưởng khi không có ai | 1/1 | H43 |
| 17. Dữ liệu đang nhập dở | Ngoài phạm vi: nhánh fix/fin-01-giu-du-lieu-dang-nhap | — | — |
| 18. Hiển thị và định dạng | Câu dài dưới ô; nhiều kỳ; tên khi không có tên viết tắt | 3/3 | E44, H41, H43 |
| 19. Nhật ký | Bị từ chối vì quyền: có dòng; các lần từ chối của biểu mẫu: không đổi | — | R54, R23 |
| 20. Kích thước màn hình | 1440, 768, 375 | 3/3 | Ứng dụng thật |
| 21. Ngôn ngữ | Mọi câu mới có bản tiếng Anh | — | `i18n:check` |
| 22. Thư và thông báo | Không đổi | — | H17 (có sẵn) |
| 23. Việc chạy theo giờ | Không có | — | — |
| 24. Dữ liệu cũ và nâng cấp | Tỷ lệ 50, địa chỉ 501, mã trùng khác hoa thường đã lưu; giao diện mới với máy chủ cũ | 4/4 | E40, E42, E43; test "a backend that does not answer the periods yet" |
| 25. Nhiều tab | Hai người cùng thêm | 1/1 | E41 |
| 26. Bảo mật ở đầu vào | Gửi thẳng, bỏ qua ô nhập; `_` không là ký tự đại diện | đủ | R51 đến R54 |
| 27. Tải lớn | Không có: vài chục pháp nhân | — | — |
| 28. Khả năng tiếp cận | Câu của ô Kế toán trưởng gắn với ô; lỗi gắn với ô | 2/2 | H43, R51 |
| 29. Trình duyệt | Chrome; trình duyệt khác ngoài phạm vi | 1/1 | Ứng dụng thật |
| 30. Mạng chậm, mất mạng | Không đổi | — | — |

Đối chiếu từng câu, phần Phòng ban (UC 4.7):

| Vị trí | Câu, vế | Case |
| --- | --- | --- |
| Bảng 3.8 | Tìm theo mã, tên | H68 |
| Bảng 3.8 | dòng khớp hiện kèm các phòng ban cha để thấy vị trí trên cây | H68, E67 |
| Bảng 3.8 | Lọc theo trạng thái, mặc định Tất cả | H67 |
| Bảng 3.8 | dòng Ngừng dùng có nhãn | H67, H69 |
| Bảng 3.8 | Lọc theo trạng thái cũng hiện kèm các phòng ban cha | H69 |
| Bảng 3.8 | phòng ban cha không khớp lọc hiện chữ mờ | H69 |
| Bảng 3.8 | không có nhãn trạng thái khớp lọc | H69 (cách hiểu: xem "Điểm mở") |
| Bảng 3.8 | Ví dụ: lọc Ngừng dùng ra phòng con Ngừng dùng kèm phòng cha Đang dùng chữ mờ | H69 |
| 4.7, cây trống | "Chưa có dữ liệu" (TASK-1570) | H66 |
| 4.7, cây trống | kèm nút "Thêm phòng ban" nếu người xem có ô Tạo ở hàng FIN-01-HR | H66, R67 |
| Bước 5 | kiểm tra 5a, 5c ngay khi bấm, trước khi hỏi xác nhận | R64, H61 |
| Bước 5 | hỏi "Ngừng dùng phòng ban Bộ phận QC? Phòng ban này sẽ không chọn được trên hồ sơ, chứng từ mới" | H61 |
| Bước 5 | hai nút "Ngừng dùng" và "Không" | H61, H62 |
| Bước 5 | "Dùng lại" không hỏi | H63 |
| Bước 5 | Kiểm lại lúc ghi | E63 |
| 5c | còn nhân viên Đang làm việc, câu có tên phòng và số người, không đổi | R60 |
| 5c | còn trưởng phòng, không đổi | R61 |
| 5c | Vướng cả hai: cả hai câu, mỗi câu một dòng, câu nhân viên trước | R62 |
| QT-20 e | Hồ sơ Đã nghỉ việc ghi phòng ban đó không cản | H60, R60 |
| Bước 4 | Phòng Ngừng dùng: chỉ mở ô Là Bộ phận Nhân sự, các ô khác chỉ xem | H64, R66 |
| 3a | "Chưa nhập Tên phòng ban. Hãy nhập Tên phòng ban"; tương tự Mã phòng ban | R68, R69 |
| 3b, MSG-CHUNG-24 | "Mã phòng ban QC đã có ở Mindra. Hãy nhập mã phòng ban khác" | R70, R25 |
| Mã phòng ban | gõ ký tự ngoài danh sách thì ô không nhận | E73 |
| Mã phòng ban | dán thì đánh dấu đỏ, "Mã phòng ban chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại", không lưu, chặn cả backend | R71 |
| Mã phòng ban | phòng ban cũ có mã ngoài danh sách vẫn sửa được | E74 |
| Bảng 4.7 | dán quá dài thì cắt và báo, Mã 30, Tên 200 | E71, E72 |

Coverage 30 nhóm, phần Phòng ban:

| Nhóm | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| 1. Điểm vào | Trang Phòng ban; POST, PATCH phòng ban; deactivate; deactivate/checks (mới); reactivate | 5/5 | H61, H63, H64, R64, R71 |
| 2. Trường nhập | Mã: hợp lệ, trống, dấu cách, ký tự lạ gõ, ký tự lạ dán, trùng; Tên: trống, dấu cách | 8/8 vùng | R68 đến R71, E73 |
| 2b. Biên độ dài | Mã 30, 31; Tên 200, 201 | 4/4 | E71, E72, E20 |
| 3. Quy tắc nhiều điều kiện | 5c: nhân viên × trưởng phòng | 4/4 cột | H60, R60, R61, R62 |
| 3b. Quy tắc nhiều điều kiện | Tìm × lọc trạng thái | 4/4 cột | H67, H68, H69, E65 |
| 4. Vòng đời | Đang dùng, Ngừng dùng × ngừng dùng, dùng lại, sửa ô thường, sửa dấu | 8/8 ô | H61, H63, H64, H65, H71 của bộ dấu Nhân sự, R64, R66, H26 |
| 5. Mốc thời gian | Không có: phần này không có hạn hay ngày | | |
| 6. Trạng thái dùng chung | Ngừng dùng × thêm, chuyển nhân viên, đặt trưởng phòng, mỗi cặp hai thứ tự | 6/6 | E60, E61, E62 |
| 7. Phụ thuộc bên ngoài | Không có: đường ghi chỉ dùng cơ sở dữ liệu | | |
| 8. Danh sách | Trống, không khớp, một dòng khớp, tất cả; không phân trang | 4/4 | H66, E66, H68, H67 |
| 9. Phân quyền và phạm vi | Đường kiểm tra mới: đủ quyền, chỉ Xem, pháp nhân khác | 3/3 | H61, R65 |
| 10. Nhánh của biểu đồ | Bước 5: 5a, 5c, đạt rồi đồng ý, đạt rồi không | 4/4 | R64, H61, H62 |
| 11. Câu chữ | Bảng đối chiếu ở trên | đủ | |
| 12. Điều hướng | Mở thẳng địa chỉ có tìm và lọc; tải lại; Back về trang đang lọc | 3/3 | E65; tải lại và Back xem trên ứng dụng thật |
| 13. Bàn phím và tiêu điểm | Hộp hỏi Ngừng dùng: Esc, Enter, tiêu điểm mở ở "Không" và về lại nút Ngừng dùng khi đóng | 4/4 | E75, E77, E78 |
| 14. Đổi khi trang đang mở | Thêm nhân viên, ngừng dùng bởi người khác trước khi xác nhận; đổi dòng chọn khi đang chờ; dòng rời bộ lọc khi biểu mẫu đang mở | 4/4 | E63, R64, E79, E64, E80 |
| 15. Tương tác với phần khác | Bảng ảnh hưởng bên dưới | | R63, H64 |
| 16. Trạng thái của giao diện | Trống, không khớp, đang gửi | 3/3 | H66, E66, E64. Lỗi tải cây: không đổi, có sẵn |
| 17. Dữ liệu đang nhập dở | Ngoài phạm vi | | Nhánh fix/fin-01-giu-du-lieu-dang-nhap |
| 18. Hiển thị và định dạng | Dòng mờ, nhãn trạng thái, ô chỉ xem | 3/3 | H69, H64 |
| 19. Nhật ký | Kiểm tra trước, bị từ chối vì 5c: không có dòng; ngừng dùng: một dòng | 3/3 | H61, R60, H26 |
| 20. Kích thước màn hình | 1440, 768 (nút nằm trong menu "…"), 375 | 3/3 | Ứng dụng thật, `artifacts/H69-kich-thuoc-375.png`, `artifacts/H61-kich-thuoc-768.png` |
| 21. Ngôn ngữ | Các câu mới ở tiếng Anh | hộp hỏi, 5c một người, cây trống, 3a, ký tự mã | H61, R60, H66, R68, R71 |
| 22. Thư và thông báo | Không có thay đổi: ngừng dùng không gửi thư | | |
| 23. Việc chạy theo giờ | Không sửa; việc 00:00 cho làm việc lại vào phòng ban Ngừng dùng | | xem "Điểm mở" |
| 24. Dữ liệu cũ | Mã ngoài danh sách; phòng ban Ngừng dùng có cha Ngừng dùng | 2/2 | E74, H64. Phòng ban Ngừng dùng từ trước còn trưởng phòng: không có migration, xem "Điểm mở" |
| 25. Nhiều tab, thiết bị | Hai người cùng làm trên một phòng ban | 2/2 | E60 đến E63, R64 |
| 26. Bảo mật đầu vào | Mã phòng ban của pháp nhân khác; gọi thẳng máy chủ bỏ qua ô khóa | 2/2 | R65, R66, R71 |
| 27. Tải lớn | Không có case: cây trả cả một lần như trước, tìm ở trình duyệt; đặc tả không nêu cỡ | | |
| 28. Khả năng tiếp cận | Ô tìm, ô lọc có nhãn; dòng mờ vẫn ghi trạng thái bằng chữ; lỗi gắn với ô | 3/3 | H67, H69, R71 |
| 29. Trình duyệt | Chrome; trình duyệt khác ngoài phạm vi | 1/1 | Ứng dụng thật |
| 30. Mạng chậm, mất mạng | Trả lời chậm, mất mạng ở bước kiểm tra; mất mạng, lỗi máy chủ lúc lưu | 4/4 | E64, E76, E81, E82 |

Điểm mở, đặc tả không nói rõ: (1) phòng ban cha hiện mờ đang ghi trạng thái bằng chữ thường, không có nhãn; (2) phòng ban vướng cả 5a và 5c thì chỉ báo 5a; (3) hồ sơ thuộc phòng ban Ngừng dùng vẫn làm việc lại được; (4) phòng ban đã Ngừng dùng từ trước mà còn trưởng phòng thì phải Dùng lại mới bỏ được trưởng phòng; (5) mã phòng ban so trùng phân biệt hoa thường.

Coverage của phần giữ dữ liệu đang nhập 29/12/2026 (C4 đọc lại lỗi, C5 Hủy và Esc, C6 rời trang, lệnh lưu trả lời muộn):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phụ thuộc lỗi | Đọc lại hỏng khi màn đã có dữ liệu; lần đọc đầu hỏng | 3/3 | R45, R43, R44 |
| Rời biểu mẫu | Hủy, Esc, Back, Forward, menu, liên kết; đã nhập và chưa nhập; lưu xong rồi chuyển trang | 2/2 | H40, E34 |
| Đồng thời | Câu trả lời của lệnh lưu về sau khi hộp hoặc trang đã rời | 2/2 | E35, E36 |

Coverage của phần rà soát đủ trường hợp 29/12/2026: E37, E38, E83, R46, R47 (rời trang và trả lời muộn, đọc lỗi, chọn phương án). Case đi qua nhiều story ở `docs/features/fin-01/TC-lien-story.md`.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | 4.6 bước 1 | QT mở trang Hệ thống, bấm ô Pháp nhân | Danh sách có các cột của khung 736:265657 (mã, tên, mã số thuế, công ty mẹ, Tỷ lệ sở hữu, Được kiêm nhiệm, trạng thái), xếp theo mã; MDR hiện 92,00 ở cột Tỷ lệ sở hữu, HL để trống; HL và MDR hiện "Có" ở cột Được kiêm nhiệm; bấm tên thì mở trang chi tiết; tiêu đề thẻ kèm dòng đếm "N pháp nhân" chưa dựng (B10, chờ quyết) | PASS |
| H02 | Bảng 3.8 | Có pháp nhân X đang ngừng hoạt động; gọi API danh sách với tham số trạng thái Đang hoạt động, rồi Ngừng hoạt động (màn hình chưa có ô lọc: chờ design) | Mỗi lần chỉ trả về đúng các pháp nhân ở trạng thái đó | PASS |
| H03 | Bảng 3.8, QT-32 | QT (đang làm việc ở Mindra) mở chi tiết MDR | Hiện thông tin chung và mục Tệp căn cứ như Figma; có nút Sửa và Ngừng hoạt động dù đang làm việc ở Mindra (nút Tải tệp căn cứ chờ chủ dự án quyết, B3); API chi tiết trả cờ "được ghi" đúng với QT | PASS |
| H04 | 13 Chính | QT bấm Thêm pháp nhân, nhập mã, tên, tên viết tắt, mã số thuế, công ty mẹ HL, tỷ lệ 92,00, không đánh dấu, bấm Lưu | Hộp thoại có đúng các trường Figma vẽ, Đồng tiền hạch toán VND không sửa được; pháp nhân Đang hoạt động và có trong danh sách; QT có vai trò Quản trị ở đó; phiên của QT không bị kết thúc; có dòng nhật ký của pháp nhân và của lần gán vai trò (câu báo bước 5: B2) | PASS |
| H05 | 13, QT-46 | Ngay sau H04 | TGĐ và GĐ mỗi người nhận một thông báo kiểm soát "gán vai trò Quản trị" nêu QT và pháp nhân mới; QT không nhận | PASS |
| H06 | 13 bước 6, QT-38 | Mở chi tiết pháp nhân vừa thêm ở H04 | Dòng nhắc bước 6 trên trang chi tiết: chờ design, không dựng | BYPASS |
| H07 | QT-07 e, QT-45.3 b | Sau H04, QT không đăng nhập lại, chuyển pháp nhân làm việc sang pháp nhân mới | Chuyển được và thấy màn hình quản trị ở đó | PASS |
| H08 | 13 opt, QT-36c | QT thêm pháp nhân có đánh dấu Được kiêm nhiệm kèm một tệp PDF 1 MB (gọi API; trên màn hình ô tệp đã chọn vướng B8) | Pháp nhân được tạo có đánh dấu; mục Tệp căn cứ có một dòng "Đang dùng" với tên tệp, ngày tải, người tải; TGĐ nhận thông báo "đánh dấu Được kiêm nhiệm" (pháp nhân mới chưa có Tổng giám đốc) cùng thông báo gán vai trò | BYPASS |
| H09 | 14 Sửa | QT mở hộp Sửa của MDR, đổi tên, tên viết tắt, địa chỉ, tỷ lệ sở hữu, Lưu | Mã pháp nhân chỉ xem; lưu được, trang chi tiết hiện giá trị mới; dòng nhật ký có giá trị trước và sau; không có thông báo kiểm soát (câu báo của Bảng 3.6: B2) | PASS |
| H10 | 14 opt, QT-38 g | KTT đang giữ vai trò Kế toán trưởng ở MDR; QT đổi cả Kế toán trưởng và Người đại diện theo pháp luật của MDR trong một lần Lưu | Lưu được; GĐ nhận đúng một thông báo nêu cả hai thay đổi; người vừa được đặt không nhận tin về chính mình | PASS |
| H11 | 14 opt rà lại, QT-36c | MDR có đánh dấu và một tệp; QT tải một tệp mới bằng API (hộp Tải tệp căn cứ: B3) | Trang chi tiết hiện tệp mới ở dòng đầu với "Đang dùng", tệp cũ vẫn còn, không có nút gỡ ở dòng nào; có dòng nhật ký | BYPASS |
| H12 | Luồng sửa bước 4 | TGĐ (chỉ có quyền Xem FIN-01) gọi API tải xuống từng tệp căn cứ của MDR (menu của nút "Mở": B4) | Nhận đúng nội dung và loại tệp, cả tệp cũ | BYPASS |
| H13 | S1f, khung 736:265657 | Pháp nhân X chưa đánh dấu, chưa có tệp; QT tải một tệp bằng API, rồi mở hộp Sửa trên màn hình, đánh dấu Được kiêm nhiệm, Lưu | API nhận tệp dù chưa đánh dấu; sau khi có tệp thì hộp Sửa hiện khối tệp đang dùng như Figma và đánh dấu lưu được; TGĐ nhận thông báo "đánh dấu Được kiêm nhiệm" | BYPASS |
| H14 | S1c | Pháp nhân X có đánh dấu, không ai giữ cặp vai trò được kiêm nhiệm ở đó; QT bỏ đánh dấu, Lưu | Lưu được; các tệp căn cứ cũ vẫn hiện | PASS |
| H15 | 14 Ngừng | Pháp nhân X có ba phiên đang làm việc ở đó; QT (đang làm việc ở Mindra) bấm Ngừng hoạt động rồi xác nhận | Hộp hỏi "Ngừng hoạt động pháp nhân X? 3 phiên đang làm việc ở X sẽ kết thúc. X sẽ chỉ xem được, trừ các việc về tài khoản người dùng" với hai nút "Ngừng hoạt động" và "Không" (TASK-1446); sau đó: API trả trạng thái Ngừng hoạt động, có dòng nhật ký, trang chi tiết không còn nút Sửa, Tải tệp căn cứ, Ngừng hoạt động (nhãn trạng thái: B6; câu báo: B2) | PASS |
| H16 | 14 Ngừng, QT-07 d | Ngay sau H15, một người đang làm việc ở X bấm một thao tác; một người đang làm việc ở Mindra bấm một thao tác | Người ở X về màn hình đăng nhập, phiên ghi lý do pháp nhân ngừng hoạt động; phiên ở Mindra không bị ảnh hưởng | PASS |
| H17 | Bảng 3.3a, FIN-04 B5-37 | X có người giữ vai trò Kế toán trưởng; QT ngừng hoạt động X | TGĐ, GĐ và người giữ vai trò Kế toán trưởng của X mỗi người nhận một tin; QT không nhận | PASS |
| H18 | QT-16.2 | Sau H15, người còn vai trò ở X đăng nhập lại, chọn X làm pháp nhân làm việc, mở Pháp nhân và Phòng ban | Chọn được, có nhãn Đang ngừng hoạt động; xem được danh sách, chi tiết, cây phòng ban; không có nút ghi nào, trừ "Hoạt động lại" của X với người giữ vai trò Quản trị tại Hoàn Long (H42) | PASS |
| H19 | 14 Hoạt động lại | X đang ngừng, công ty mẹ đang hoạt động, X còn quản trị viên đang hoạt động; QT bấm Hoạt động lại rồi xác nhận | Hộp hỏi "Cho pháp nhân <mã> hoạt động lại? Mọi việc ghi dữ liệu của <mã> được mở lại và đề nghị đang chờ được nhắc tiếp" với hai nút "Hoạt động lại" và "Không" (TASK-1447); X về Đang hoạt động; có dòng nhật ký; TGĐ, GĐ và Kế toán trưởng của X nhận tin; trang chi tiết có lại nút Sửa, Ngừng hoạt động | PASS |
| H20 | 15 bước 1 | NS làm việc ở Mindra, mở ô Phòng ban | Cây phòng ban của Mindra với các cột Figma vẽ, xếp theo mã trong từng cấp, số nhân viên chỉ đếm hồ sơ Đang làm việc; có đủ nút Lịch sử thay đổi, Sửa, Ngừng dùng, Xóa, Thêm phòng ban; tiêu đề thẻ và dòng đếm chưa dựng (B10) | PASS |
| H21 | 15 Thêm | NS thêm phòng ban mã mới, tên, phòng ban cha Bộ phận QC, không chọn trưởng phòng | Ô Pháp nhân tự điền Mindra, chỉ xem; lưu được dưới đúng phòng ban cha, trạng thái Đang dùng, hiện trên cây; có dòng nhật ký; không có thông báo kiểm soát (câu báo của Bảng 3.6: B2) | PASS |
| H22 | 15 opt trưởng phòng | NS thêm phòng ban, chọn trưởng phòng là người đang giữ vai trò Quản lý ở Mindra | Lưu được; GĐ nhận thông báo "đặt trưởng phòng"; người được đặt không nhận | PASS |
| H23 | 15 Sửa, bước 4 | NS sửa tên và phòng ban cha của một phòng ban, giữ nguyên trưởng phòng | Mã phòng ban chỉ xem; lưu được; có dòng nhật ký trước và sau; không có thông báo kiểm soát | PASS |
| H24 | QT-17 e | NS đổi trưởng phòng của Bộ phận QC sang người khác; rồi bỏ trống ô Trưởng phòng | Lần đầu GĐ nhận tin "đổi"; lần sau GĐ nhận tin "bỏ trưởng phòng"; mỗi lần Lưu một tin | PASS |
| H25 | 3e, QT-26.1c | NS mở hộp Sửa, chọn trưởng phòng là người chưa giữ vai trò Quản lý ở Mindra, Lưu | Lưu ý 3e hiện trong hộp thoại ngay khi chọn, như Figma; vẫn lưu được. Trong hộp chưa nói "Hệ thống đã báo quản trị viên", câu đó hiện sau khi lưu (H74) | PASS |
| H26 | 15 bước 5, QT-20 d | NS chọn một phòng ban lá, bấm Ngừng dùng; mở hộp Thêm xem ô Phòng ban cha; rồi gọi API dùng lại (nút Dùng lại: chờ design) | Cây hiện Ngừng dùng rồi Đang dùng; khi đang Ngừng dùng thì không có trong danh sách chọn phòng ban cha; mỗi lần có dòng nhật ký (câu báo: B2) | PASS |
| H27 | 15 bước 6 | NS chọn một phòng ban chưa có hồ sơ và chưa có phòng ban con, bấm Xóa, xác nhận | Hộp hỏi như Figma; xóa xong mất khỏi cây; có dòng nhật ký (câu báo: B2) | PASS |
| H28 | 15 bước 7, QT-34 e | KTT (chỉ có ô Xem ở hàng FIN-01-HR) chọn Bộ phận QC, bấm Lịch sử thay đổi | Hộp thoại như Figma: thời điểm, người thao tác, việc, trước, sau, mới nhất ở trên, có lần đổi trưởng phòng; API nhận thêm khoảng ngày (ô lọc: chờ design) | PASS |
| H29 | Bảng 3.8, QT-34 e | TGĐ gọi API lịch sử thay đổi của MDR sau H09, H10, H11 (nội dung tab: B5) | Có dòng cho từng lần sửa, đổi kế toán trưởng, tải tệp, mới nhất ở trên, có giá trị trước và sau; lọc được theo khoảng ngày | PASS |
| H30 | Kiểm thêm 1 của 4.7 | Mindra đã có phòng ban mã QC; NS chuyển sang Hoàn Long, thêm phòng ban mã QC | Lưu được | PASS |
| H31 | 4.12 lối vào chung, câu hỏi 4 | QT, NS và KTT lần lượt mở trang Hệ thống và thanh tab Quản trị | QT thấy ô và tab Người dùng, Pháp nhân, Phòng ban; NS chỉ thấy Phòng ban; KTT thấy Phòng ban; không có tab của màn hình chưa có | PASS |
| H32 | 4.5 bước 5a, việc US-06 để lại | QT khóa QC (trưởng phòng Bộ phận QC) và KTT (đứng tên kế toán trưởng) như US-06 H14, H15; bấm các liên kết trong câu báo | Liên kết pháp nhân mở trang chi tiết pháp nhân đó; liên kết phòng ban mở trang Phòng ban với đúng dòng được chọn | PASS |
| H36 | FIN-01 4.7 bước 3 (sửa lỗi lẻ, PR #196, chạy 28/12/2026) | Cây phòng ban: KTT có con KT1, thu gọn KTT, chọn một dòng khác, Thêm phòng ban KT2 với Phòng ban cha KTT. Cách kiểm: Trình duyệt + Test (`department-page.test.tsx`) | Câu "Đã lưu phòng ban KT2"; KTT và mọi cấp trên của nó mở ra, dòng KT2 hiện trên cây nhưng không được chọn; dòng đang chọn giữ nguyên | PASS · artifacts/H36-buoc-1-them-phong-ban.png |
| H37 | FIN-01 4.7 bước 4 (sửa lỗi lẻ, PR #196, chạy 28/12/2026) | Thu gọn KTT, chọn một phòng ban ở nhánh khác, Sửa, đổi Phòng ban cha thành KTT, lưu. Cách kiểm: Trình duyệt + Test (`department-page.test.tsx`) | KTT mở ra, phòng ban vừa sửa hiện dưới KTT và vẫn được chọn | PASS |
| H40 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Thêm, Sửa pháp nhân; Thêm, Sửa phòng ban: nhập rồi Hủy, Esc, Back; Lưu thêm pháp nhân. Kiểm: test frontend, app thật (`fin02-forms.test.tsx`, `fin02-leave.test.tsx`) | Hỏi; thêm xong mở trang pháp nhân, không hỏi | PASS, `artifacts/H40pn-buoc-1-back-hoi.png`, `artifacts/H40pb-buoc-1-back-hoi.png`, `artifacts/H40-buoc-2-them-xong.png` |
| E01 | QT-12 a | Hai yêu cầu thêm pháp nhân cùng mã gửi cùng lúc | Đúng một pháp nhân được tạo, đúng một lần gán vai trò; yêu cầu kia nhận mã lỗi của 4b | PASS |
| E02 | QT-12 b | Hai yêu cầu thêm hai pháp nhân khác mã, cùng mã số thuế, gửi cùng lúc | Đúng một yêu cầu thành công | PASS |
| E03 | QT-15 c | A và B cùng có công ty mẹ HL; hai yêu cầu cùng lúc: đặt công ty mẹ của A là B, đặt công ty mẹ của B là A | Nhiều nhất một yêu cầu thành công; không có vòng | PASS |
| E04 | QT-15 d, N1c | P là công ty mẹ của C đang ngừng; cùng lúc: ngừng hoạt động P và cho C hoạt động lại | Không bao giờ có C đang hoạt động dưới P đang ngừng | PASS |
| E05 | QT-11, N3b | X đang ngừng, còn đúng một quản trị viên đang hoạt động; cùng lúc: cho X hoạt động lại và khóa tài khoản người đó | Không bao giờ có X đang hoạt động mà không còn quản trị viên đang hoạt động | PASS |
| E06 | QT-16.1 | Hai yêu cầu ngừng hoạt động cùng một pháp nhân gửi cùng lúc | Đúng một lần đổi trạng thái, một dòng nhật ký, một lượt thông báo | PASS |
| E07 | QT-17 b | Hai yêu cầu thêm phòng ban cùng mã ở cùng pháp nhân gửi cùng lúc | Đúng một phòng ban được tạo; yêu cầu kia nhận mã lỗi của 3b | PASS |
| E08 | QT-17 c | Hai phòng ban A, B cùng cấp; cùng lúc: đặt cha của A là B, đặt cha của B là A | Nhiều nhất một yêu cầu thành công; cây không có vòng | PASS |
| E09 | QT-20 a, b | Cùng lúc: xóa phòng ban P và thêm phòng ban con dưới P; rồi cùng lúc: ngừng dùng P và dùng lại phòng ban con của P | Không có phòng ban con trỏ tới phòng ban đã xóa; không có phòng ban con đang dùng dưới cha đang ngừng dùng | PASS |
| E10 | QT-36c g | Hai tệp căn cứ của cùng pháp nhân tải lên cùng lúc | Cả hai được giữ; đúng một dòng "Đang dùng" | BYPASS |
| E11 | Bảng 4.6 | Thêm pháp nhân với mã 20 ký tự, tên 255 ký tự, tên viết tắt 100 ký tự, mã số thuế dạng 13 chữ số có gạch ngang, tỷ lệ 100,00; rồi sửa tỷ lệ thành 50,01 | Lưu được cả hai lần; tỷ lệ hiện đúng hai chữ số thập phân | PASS |
| E12 | QT-12 b | Thêm hai pháp nhân đều để trống mã số thuế | Cả hai lưu được | PASS |
| E13 | QT-36c b | Tải bằng API tệp PDF đúng 20 MB; tải một tệp ảnh | Cả hai lưu được | BYPASS |
| E14 | S1f | HL nạp sẵn có đánh dấu nhưng chưa có tệp; QT sửa tên viết tắt của HL, không đụng ô đánh dấu | Lưu được, không đòi tệp | PASS |
| E15 | S1d, QT-38 d | Người đang đứng tên kế toán trưởng của MDR bị khóa tài khoản; QT mở hộp Sửa, đổi địa chỉ, giữ nguyên kế toán trưởng | Người bị khóa vẫn hiện ở ô; lưu được; các người bị khóa khác không có trong danh sách chọn | PASS |
| E16 | FIN-01 B6-1 | Một người dùng đang bị khóa tạm; mở ô Kế toán trưởng, Người đại diện theo pháp luật, Trưởng phòng | Người đó vẫn có trong danh sách chọn nếu đạt các điều kiện khác | PASS |
| E17 | QT-16.2 a | Một người có hai phiên, một ở X, một ở Mindra; QT ngừng hoạt động X | Chỉ phiên đang làm việc ở X kết thúc | PASS |
| E18 | QT-11 c, kiểm thêm 1 của 4.6 | X đang ngừng hoạt động, người duy nhất giữ vai trò Tổng giám đốc ở X đang hoạt động; QT khóa tài khoản người đó | Khóa được | PASS |
| E19 | FIN-04 QT-35 b | Đặt kế toán trưởng cho pháp nhân chưa có Tổng giám đốc; lặp lại khi TGĐ đã bị khóa | Lần đầu TGĐ nhận; lần sau GĐ nhận | PASS |
| E20 | Bảng 4.7 | Thêm phòng ban mã 30 ký tự, tên 200 ký tự có dấu tiếng Việt | Lưu được, hiện đúng | PASS |
| E21 | QT-17 f | Trưởng phòng hiện tại của một phòng ban đã bị khóa tài khoản; NS sửa tên phòng ban, giữ nguyên trưởng phòng | Lưu được; không có thông báo kiểm soát | PASS |
| E22 | QT-17 g | NS đang là trưởng phòng của một phòng ban; NS sửa tên phòng ban đó, giữ nguyên trưởng phòng | Lưu được | PASS |
| E23 | Kiểm thêm 2 của 4.7 | KTT chỉ có hồ sơ nhân viên ở Hoàn Long; NS mở ô Trưởng phòng của Bộ phận QC ở Mindra | KTT không có trong danh sách chọn | PASS |
| E24 | 15 bước 1 | NS làm việc ở pháp nhân X chưa có phòng ban nào | Bảng không có dòng nào, có nút Thêm phòng ban; ô Trưởng phòng của hộp Thêm không có ai để chọn | PASS |
| E29 | FIN-01 4.7 bước 1 (sửa lỗi lẻ, PR #196, chạy 28/12/2026) | Sau H36, bấm mũi tên thu gọn lại KTT. Cách kiểm: Trình duyệt + Test (`department-page.test.tsx`) | KTT đóng, KT2 khuất, không tự mở lại | PASS |
| E30 | FIN-01 4.7 bước 6 (sửa lỗi lẻ, PR #196, chạy 28/12/2026) | Sau H36 (KTT tự mở), chọn KT2 rồi Xóa. Cách kiểm: Trình duyệt + Test (`department-page.test.tsx`) | KT2 mất khỏi cây, KTT vẫn mở, KT1 vẫn hiện | PASS |
| R01 | 2a, QT-32 | Người chỉ giữ vai trò Quản trị ở Mindra, và TGĐ, mở danh sách, chi tiết; gọi thẳng máy chủ thêm, sửa, tải tệp, ngừng, hoạt động lại | Không có nút Thêm pháp nhân, Sửa, Tải tệp căn cứ, Ngừng hoạt động (nút Hoạt động lại: chờ design); mọi lời gọi, kể cả hoạt động lại, bị từ chối và có dòng nhật ký Bị từ chối | PASS |
| R02 | QT-33 | Người không có quyền Xem FIN-01 mở Pháp nhân, gọi danh sách, gọi tải một tệp căn cứ; người không có ô Xem FIN-01-HR mở Phòng ban | Không có ô và tab tương ứng; máy chủ từ chối cả ba | PASS |
| R03 | 4a | Thêm pháp nhân, để trống mã và tên | Hai ô tô đỏ, dưới mỗi ô một câu "Chưa nhập Mã pháp nhân. Hãy nhập Mã pháp nhân", "Chưa nhập Tên. Hãy nhập Tên" (MSG-CHUNG-14; TASK-1417); không tạo | PASS |
| R04 | 4b mã | Thêm pháp nhân với mã MDR | Câu báo 4b về mã dưới ô Mã pháp nhân; không tạo. Câu báo: "Mã pháp nhân MDR đã có. Hãy nhập mã pháp nhân khác" (TASK-1434; kiểm lại 29/12/2026: test frontend, e2e) | PASS |
| R05 | 4b mã số thuế | Thêm pháp nhân, và sửa pháp nhân X, với mã số thuế của MDR | Máy chủ từ chối với mã lỗi của 4b về mã số thuế, kèm pháp nhân đang giữ số đó; không lưu (câu báo trên màn hình: B1) | PASS |
| R06 | 4c công ty mẹ | Gửi yêu cầu thêm pháp nhân không có công ty mẹ; với công ty mẹ đang ngừng hoạt động | Máy chủ từ chối với mã lỗi của 4c "chưa chọn công ty mẹ"; không tạo (câu báo trên màn hình: B1) | PASS |
| R07 | 4c vòng | C có công ty mẹ P; gửi yêu cầu sửa P với công ty mẹ là C; rồi là chính P | Máy chủ từ chối với mã lỗi của 4c "vòng lặp" cả hai lần; không lưu (B1) | PASS |
| R08 | 4c tỷ lệ, QT-15 e, f | Gửi tỷ lệ 100,01; 92,005; 49,999; chữ; dán "92.5" vào ô; gửi tỷ lệ cho Hoàn Long | Máy chủ từ chối với mã lỗi của 4c về tỷ lệ ở mọi trường hợp; không làm tròn; không lưu (B1) | PASS |
| R09 | 4d | Ở hộp Thêm nhập mã số thuế 9 chữ số; 13 chữ số không có gạch ngang; có chữ | Câu báo 4d dưới ô Mã số thuế, vị trí như Figma; không lưu. Câu báo: "Mã số thuế không đúng định dạng. Hãy nhập 10 chữ số, hoặc 13 chữ số dạng 0123456789-001" (TASK-1435; kiểm lại 29/12/2026: test frontend, e2e) | PASS |
| R10 | S1b | QT chọn kế toán trưởng của MDR là người chưa giữ vai trò Kế toán trưởng ở MDR | Câu báo S1b nêu tên người đó dưới ô Kế toán trưởng; không lưu | PASS |
| R11 | S1c | MDR có QT giữ Quản trị cùng Quản lý, và một người giữ Kế toán cùng Thủ quỹ; QT bỏ đánh dấu Được kiêm nhiệm của MDR | Máy chủ từ chối với mã lỗi của S1c kèm danh sách đủ mọi người đang giữ cặp vai trò; không lưu; có dòng nhật ký Bị từ chối (B1) | PASS |
| R12 | S1d | Gửi thẳng yêu cầu chọn kế toán trưởng, rồi người đại diện theo pháp luật, là một người đã bị khóa | Máy chủ từ chối với mã lỗi của S1d kèm tên người đó; không lưu | PASS |
| R13 | S1e, QT-16.2 | X đang ngừng hoạt động; mở chi tiết X; gửi thẳng yêu cầu sửa X và tải tệp cho X | Không có nút Sửa, Tải tệp căn cứ, Ngừng hoạt động; hai yêu cầu bị từ chối | PASS |
| R14 | S1f hộp Thêm | Ở hộp Thêm đánh dấu mà không chọn tệp; gửi bằng API tệp .docx; tệp PDF 21 MB | Trên màn hình: câu báo S1f dưới ô Tệp căn cứ như Figma; qua API: mã lỗi của S1f; không tạo pháp nhân, không lưu tệp | PASS |
| R15 | S1f hộp Tải tệp | Tải bằng API tệp .xlsx; tệp ảnh 21 MB; tệp có đuôi .pdf nhưng nội dung không phải PDF | Mã lỗi của S1f; không có dòng tệp mới | BYPASS |
| R16 | S1f, khung 736:265657 | Pháp nhân X chưa có tệp căn cứ nào; QT mở hộp Sửa, đánh dấu Được kiêm nhiệm, Lưu | Máy chủ từ chối với mã lỗi của S1f; không lưu, không có thông báo kiểm soát (câu báo ở hộp Sửa: B1) | PASS |
| R17 | QT-12 a, QT-14, QT-13 | Gửi thẳng yêu cầu sửa đổi mã pháp nhân; đổi đồng tiền sang USD; đổi chế độ kế toán; thêm pháp nhân với đồng tiền USD | Mã, đồng tiền, chế độ không đổi; pháp nhân mới luôn là VND và Thông tư 99 | PASS |
| R18 | QT-36c g, N1d | Tìm nút gỡ tệp, nút xóa pháp nhân; gọi `DELETE` tới tệp căn cứ và tới pháp nhân | Không có nút; máy chủ không có đường xóa | PASS |
| R19 | N1a | QT chuyển sang làm việc ở X rồi bấm Ngừng hoạt động X | Máy chủ từ chối với mã lỗi của N1a; X vẫn Đang hoạt động, không phiên nào bị kết thúc (B1) | PASS |
| R20 | N1b | Mở chi tiết Hoàn Long; gửi thẳng yêu cầu ngừng hoạt động Hoàn Long | Không có nút Ngừng hoạt động; yêu cầu bị từ chối; yêu cầu đặt công ty mẹ cho Hoàn Long bị từ chối (hộp Sửa của Hoàn Long: B7) | PASS |
| R21 | N1c | P là công ty mẹ của C đang hoạt động; QT ngừng hoạt động P | Máy chủ từ chối với mã lỗi của N1c kèm tên C; P vẫn Đang hoạt động (B1) | PASS |
| R22 | N3a | P và C (con của P) đều đang ngừng; QT gọi API cho C hoạt động lại | Mã lỗi của N3a kèm mã P; C vẫn ngừng | PASS |
| R23 | N3b | X đang ngừng, mọi người giữ vai trò Quản trị ở X đều đã bị khóa; một quản trị viên tại Hoàn Long không có vai trò ở X gọi API hoạt động lại | Mã lỗi của N3b; X vẫn ngừng; có dòng nhật ký Bị từ chối | PASS |
| R24 | 3a | Gửi yêu cầu thêm phòng ban thiếu cả mã và tên | Máy chủ trả mã lỗi của 3a cho cả hai trường trong một lần; không tạo (B1) | PASS |
| R25 | 3b | Thêm phòng ban ở Mindra với mã QC | Câu báo 3b dưới ô Mã phòng ban, vị trí như Figma; không tạo. Câu báo: "Mã phòng ban QC đã có ở Mindra. Hãy nhập mã phòng ban khác" (TASK-1434; kiểm lại 29/12/2026: test frontend, e2e) | PASS |
| R26 | 3c | Gửi thẳng phòng ban cha đang Ngừng dùng; sửa phòng ban, chọn cha là chính nó, rồi là phòng ban con của nó; gửi cha thuộc pháp nhân khác | Máy chủ từ chối với mã lỗi của 3c ở mọi trường hợp; không lưu (B1) | PASS |
| R27 | 3d hồ sơ | Gửi thẳng trưởng phòng là người không có hồ sơ Đang làm việc ở Mindra; là người có hồ sơ chưa nối tài khoản | Hai mã lỗi của 3d theo đúng nguyên nhân; không lưu; trên màn hình hai người này không có trong danh sách chọn | PASS |
| R28 | 3d tài khoản, QT-17 g | Gửi thẳng trưởng phòng là người đã bị khóa; NS gửi yêu cầu chọn chính mình làm trưởng phòng | Mã lỗi của 3d "đã bị khóa" và của 3d "không tự đặt mình"; không lưu (B1) | PASS |
| R29 | 5a | NS ngừng dùng phòng ban còn phòng ban con đang dùng | Máy chủ từ chối với mã lỗi của 5a; trạng thái không đổi (B1) | PASS |
| R30 | 5b | Phòng ban cha PT đang Ngừng dùng; NS gọi API dùng lại phòng ban con của PT | Mã lỗi của 5b kèm mã cha; trạng thái không đổi | PASS |
| R31 | 6a | NS xóa phòng ban có hồ sơ Đang làm việc; có hồ sơ Đã nghỉ việc; có phòng ban con | Máy chủ từ chối với mã lỗi của 6a ở cả ba; phòng ban còn nguyên (B1) | PASS |
| R32 | 6b, QT-33 | KTT (chỉ có ô Xem FIN-01-HR) mở Phòng ban; gọi thẳng thêm, sửa, ngừng dùng, dùng lại, xóa | Chỉ có nút Lịch sử thay đổi (chữ xám 6b: chờ design); mọi lời gọi bị từ chối và có dòng nhật ký Bị từ chối | PASS |
| R33 | QT-31.6 | Vai trò Quản lý được bật ô Sửa ở hàng FIN-01-HR (dữ liệu dựng cho test); QT giữ Quản trị và Quản lý ở Mindra gọi sửa Bộ phận QC | Bị từ chối; có dòng nhật ký Bị từ chối; QT không có nút ghi trên trang Phòng ban | PASS |
| R34 | QT-17 a, b | Gửi thẳng yêu cầu sửa phòng ban đổi mã; đổi pháp nhân; thêm phòng ban với pháp nhân khác pháp nhân đang làm việc | Mã và pháp nhân không đổi; phòng ban mới luôn thuộc pháp nhân đang làm việc | PASS |
| R35 | QT-16.2 | NS chọn pháp nhân X đang ngừng hoạt động làm pháp nhân làm việc; gọi thẳng thêm, sửa, xóa phòng ban | Trang chỉ xem; mọi lời gọi bị từ chối | PASS |
| R36 | FIN-04 QT-28.1 | Máy chủ thư từ chối thông báo kiểm soát khi QT ngừng hoạt động X | X vẫn ngừng hoạt động; dòng thông báo ghi Gửi lỗi kèm lý do; hệ thống tự gửi lại tối đa 3 lần, cách nhau 5 phút (QT-41 chỉ áp dụng cho thư mật khẩu tạm) | BYPASS |
| R37 | Lỗi hệ thống | Nơi lưu tệp không ghi được khi tải tệp căn cứ; khi thêm pháp nhân có đánh dấu | Không có dòng tệp; pháp nhân không được tạo, không có vai trò nào được gán; phản hồi là lỗi chung, không lộ chi tiết | BYPASS |
| R38 | Tác nhân 4.6, QT-40 b | Tắt ô Tạo ở hàng FIN-01 của vai trò Quản trị; QT mở danh sách pháp nhân, gọi API thêm pháp nhân | Không có nút Thêm pháp nhân; máy chủ từ chối (thiếu quyền), có dòng nhật ký Bị từ chối ghi ô FIN-01 Tạo; không có pháp nhân mới; nút Sửa, Ngừng hoạt động vẫn còn | PASS |
| R39 | Tác nhân 4.6, QT-40 b | Tắt ô Xóa ở hàng FIN-01 của vai trò Quản trị; QT mở MDR và một pháp nhân đang ngừng, gọi API ngừng hoạt động MDR, hoạt động lại pháp nhân đang ngừng | Không có nút Ngừng hoạt động, Hoạt động lại (Sửa vẫn còn); hai lời gọi bị từ chối, mỗi lời gọi có dòng nhật ký Bị từ chối ghi ô FIN-01 Xóa; trạng thái không đổi | PASS |
| H33 | 4.6 bước 9, issue #129 | TASK-1358. MDR có 45 mốc lịch sử; TGĐ (chỉ có quyền Xem FIN-01) mở tab Lịch sử thay đổi của MDR, bấm "Xem thêm" tới hết. Kiểm: e2e, test frontend, app thật | Thẻ "Lịch sử thay đổi · MDR" như khung 823:12096, dòng "Mới nhất ở trên · 45 mốc trong khoảng ngày đã chọn"; hiện 20, rồi 40, rồi 45 mốc, mốc cũ nối xuống dưới; nút ở ngay dưới dòng cuối và ẩn khi đủ 45; không mốc nào lặp hay sót | PASS |
| H34 | 4.7 bước 7, issue #129 | TASK-1358. Bộ phận QC có 45 mốc; KTT (chỉ có ô Xem FIN-01-HR) chọn dòng QC, bấm Lịch sử thay đổi, bấm "Xem thêm" tới hết, bấm Đóng. Kiểm: e2e, test frontend, app thật | Hộp "Lịch sử thay đổi · QC Bộ phận QC" như khung 824:15244; hiện 20, 40, 45 mốc rồi nút ẩn; dòng Thêm phòng ban có "thuộc <phòng ban cha>"; đóng hộp thì dòng QC vẫn đang chọn | PASS |
| H35 | L-004, QT-34 e | TASK-1358. QT để mở tab Lịch sử thay đổi của một pháp nhân, bấm Ngừng hoạt động rồi xác nhận; NS mở lịch sử Bộ phận QC, đóng, bấm Ngừng dùng, mở lại lịch sử. Kiểm: test frontend, app thật | Lịch sử pháp nhân có dòng "Ngừng hoạt động" ở trên cùng, không phải tải lại trang; lịch sử phòng ban mở lại có dòng "Ngừng dùng" ở trên cùng | PASS |
| E25 | Biên, issue #129 | TASK-1358. Pháp nhân và phòng ban có đúng 20 mốc; rồi thêm một mốc (21). Kiểm: test frontend | 20 mốc: không có nút "Xem thêm"; 21 mốc: hiện 20 mốc mới nhất, bấm một lần thêm 1 mốc cũ nhất rồi nút ẩn | PASS |
| E26 | Issue #129 | TASK-1358. 45 mốc, đã bấm "Xem thêm" (đang hiện 40); nhập Từ ngày rồi Enter. Làm ở cả pháp nhân và phòng ban. Kiểm: test frontend | Danh sách về 20 mốc mới nhất trong khoảng ngày; còn mốc cũ hơn thì có lại nút | PASS |
| E27 | Đồng thời, FIN-21 UC-03 A1 | TASK-1358. 45 mốc, người xem đang ở 20 mốc đầu; người khác sửa tên pháp nhân (phòng ban); người xem bấm "Xem thêm" hai lần, rồi mở lại lịch sử. Kiểm: e2e | Hai lần thêm ra 20 và 5 mốc, không mốc nào lặp hay sót, tổng vẫn 45; mở lại thì mốc mới ở trên cùng | PASS |
| E28 | Bảng 3.8 | TASK-1358. Lịch sử không có mốc nào; rồi nhập một khoảng ngày không có thay đổi. Làm ở cả pháp nhân và phòng ban. Kiểm: test frontend | Lần đầu "Chưa có thay đổi nào"; lần sau "Không có thay đổi nào trong khoảng ngày đã chọn"; không có bảng, không có nút "Xem thêm" | PASS |
| E31 | MSG-CHUNG-16, ô lọc (rà soát 28/12/2026) | Lịch sử thay đổi của pháp nhân và của phòng ban (DateRange): gõ Đến ngày 31/06/2027, rời ô | Không gọi máy chủ theo từng phím; bảng giữ kết quả không lọc đầu đó; câu dưới ô Đến ngày | PASS |
| E32 | Đồng thời, mất dữ liệu | Hai người cùng sửa một pháp nhân: A mở "Sửa pháp nhân" và gõ vào ô Địa chỉ, B lưu một thay đổi khác, màn của A đọc lại dữ liệu khi biểu mẫu còn mở, A bấm Lưu. Kiểm: test frontend, e2e | Yêu cầu của A mang phiên bản lúc A mở biểu mẫu, không mang phiên bản vừa đọc lại, nên máy chủ từ chối và thay đổi của B không bị ghi đè | PASS |
| E33 | Đồng thời, mất dữ liệu | Hai người cùng sửa một phòng ban: A mở "Sửa phòng ban" và gõ vào ô Tên phòng ban, B lưu một thay đổi khác, màn của A đọc lại dữ liệu khi biểu mẫu còn mở, A bấm Lưu. Kiểm: test frontend, e2e | Yêu cầu của A mang phiên bản lúc A mở biểu mẫu, không mang phiên bản vừa đọc lại, nên máy chủ từ chối và thay đổi của B không bị ghi đè | PASS |
| E34 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Tải tệp căn cứ: chọn tệp rồi Hủy; không chọn rồi Hủy. Kiểm: test frontend (`fin02-forms.test.tsx`) | Hỏi; đóng ngay | PASS |
| E35 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Hoạt động lại chậm, đóng, mở hộp khác có nhập, câu trả lời về. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp sau còn nguyên | PASS |
| E36 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Xóa phòng ban chậm, đóng, mở Sửa dòng khác, câu trả lời về (được; bị từ chối). Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp Sửa và dòng đang chọn còn; có thông báo | PASS |
| E37 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Thêm pháp nhân, Lưu chậm: như TC-06 E62. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Như TC-06 E62 | PASS |
| E38 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Sửa phòng ban khi địa chỉ đang chọn dòng: Forward; hai Back thật nhanh; "Ở lại". Kiểm: test frontend (`fin02-forms.test.tsx`), app thật | Hỏi một lần; địa chỉ còn dòng chọn; hộp và chữ còn | PASS, `artifacts/E38-buoc-1-hai-back.png` |
| R40 | Bảng 3.8, MSG-CHUNG-16 | TASK-1358. Ở lịch sử của pháp nhân và của phòng ban: nhập Từ ngày sau Đến ngày; rồi nhập ngày không có thật (31/31/2027). Kiểm: test frontend, app thật | Câu "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại"; câu "Từ ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy"; khoảng ngược thì bỏ lọc theo ngày, hiện đủ mọi mốc (TASK-1459); ngày sai thì danh sách giữ nguyên, không gọi API | PASS |
| R41 | MSG-CHUNG-35 | TASK-1358. API lịch sử của pháp nhân và của phòng ban trả lỗi khi mở; rồi trả lỗi ở lần bấm "Xem thêm"; bấm Tải lại. Kiểm: test frontend | Lỗi hiện tại chỗ của lịch sử kèm nút Tải lại, phần còn lại của trang vẫn dùng được; lỗi ở "Xem thêm" thì 20 mốc đã hiện còn nguyên; bấm Tải lại thì đọc tiếp được | PASS |
| H38 | TASK-1432. Bảng 3.8, dòng Pháp nhân (đặc tả v0.5.0) | Danh sách Pháp nhân: gõ vào ô tìm một phần của mã, tên, mã số thuế; gõ không dấu, khác chữ hoa thường, có dấu cách hai đầu; tìm cùng lúc với lọc Trạng thái, lọc Thiếu tệp. Kiểm: e2e, test frontend | Hiện đúng các pháp nhân khớp một trong ba trường và khớp bộ lọc; số lượng đếm theo kết quả; xóa ô tìm thì hiện lại đủ | PASS |
| H39 | TASK-1432. Bảng 3.8 | Gõ chữ không khớp pháp nhân nào; gõ `%`, `_`. Kiểm: e2e, test frontend | Thay bảng bằng câu "Không tìm thấy kết quả phù hợp" (TASK-1570), như danh sách Người dùng và Nhân viên; `%`, `_` được hiểu là chữ thường | PASS |
| R42 | TASK-1432 | Tìm 255 ký tự; gọi API với 256 ký tự; mở địa chỉ có `q` dài 300 ký tự. Kiểm: e2e, test frontend | 255: chạy. 256: 400. Địa chỉ quá dài: màn hình cắt còn 255 rồi tìm, không báo lỗi | PASS |
| H41 | TASK-1446. Ngừng hoạt động, bước 1 | X có bốn kỳ: ba kỳ đã kết thúc (một kỳ đã khóa), một kỳ chưa kết thúc; mở hộp Ngừng hoạt động. Kiểm: e2e (danh sách kỳ), test frontend (câu) | Hộp nêu thêm "<tên> còn 2 kỳ kế toán chưa khóa (<tháng>/<năm>, <tháng>/<năm>). Hãy hỏi kế toán trưởng trước khi ngừng hoạt động"; kỳ đã khóa và kỳ chưa kết thúc không có. Không còn kỳ nào thì không có câu này | PASS |
| H42 | TASK-1445. QT-16.2 a, QT-32 b | Người giữ vai trò Quản trị tại Hoàn Long đang làm việc ở chính X đang ngừng hoạt động; mở chi tiết X, bấm Hoạt động lại. Kiểm: e2e, test frontend | Trang chi tiết X chỉ có nút Hoạt động lại; bấm thì X hoạt động lại, phiên được đọc lại nên ghi được ngay ở X | PASS |
| H43 | TASK-1439. S1d | X chưa có ai giữ vai trò Kế toán trưởng: mở hộp Sửa của X. Gán vai trò đó tại X cho một người, vai trò Kế toán cho người khác; mở lại. Khóa tài khoản người thứ nhất; mở lại. Kiểm: e2e, test frontend | Lần đầu ô khóa lại, dưới ô có câu "Chưa ai giữ vai trò Kế toán trưởng tại <tên>. Hãy gán vai trò ở trang chi tiết người dùng trước"; lần hai chỉ có người thứ nhất; lần ba trống. Ô của MDR vẫn chỉ có Kế toán trưởng của MDR | PASS |
| E40 | TASK-1437, TASK-1438. 4c; mục 6 dòng 8 | X đã lưu với tỷ lệ 50,00 từ trước; sửa địa chỉ; rồi sửa tỷ lệ thành 49 (gọi API: 40). Kiểm: e2e, test frontend | Lần đầu lưu được, tỷ lệ giữ 50,00; lần sau bị từ chối với câu của R50 | PASS |
| E41 | TASK-1444. QT-12 a | Hai yêu cầu thêm pháp nhân mã "Twin" và "TWIN" gửi cùng lúc. Kiểm: e2e | Chỉ một pháp nhân được tạo; yêu cầu kia nhận câu mã đã có | PASS |
| E42 | TASK-1444, dữ liệu cũ | Đã có sẵn hai pháp nhân mã "TW" và "tw"; sửa từng pháp nhân; thêm pháp nhân mã "Tw". Kiểm: e2e | Hai lần sửa lưu được; lần thêm bị từ chối. Không có migration nên dữ liệu trùng không làm hỏng lần deploy | PASS |
| E43 | TASK-1440. Bảng 4.6 dòng 5; mục 6 dòng 8 | Địa chỉ 500 ký tự; pháp nhân đã lưu địa chỉ 501 ký tự từ trước, đổi tên. Kiểm: e2e | Cả hai lưu được | PASS |
| E44 | TASK-1440, TASK-1441. MSG-CHUNG-20 | Dán quá một ký tự vào Mã pháp nhân (20), Tên (255), Tên viết tắt (100), Địa chỉ (500), rồi gõ thêm. Kiểm: test frontend | Ô giữ đúng số ký tự tối đa; dưới ô có câu "<Tên ô> tối đa <N> ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại"; ký tự gõ thêm không vào | PASS |
| E45 | Mục 6 dòng 8. TASK-1437, TASK-1442 | Thêm pháp nhân: dán mã "HL 01", bỏ trống Tên và Công ty mẹ, mã số thuế "123", tỷ lệ 50, Lưu. Sửa pháp nhân: xóa Tên, mã số thuế "123", tỷ lệ 49, Lưu. Sửa ô khác của pháp nhân có mã số thuế cũ sai dạng. Kiểm: test frontend | Mỗi ô sai một câu, hiện cùng một lần Lưu, không gửi; lần cuối lưu được | PASS |
| E46 | TASK-1445 đến TASK-1447 | Mở hộp Ngừng hoạt động, hộp Hoạt động lại; bấm Enter; mở lại, bấm Esc. Kiểm: test frontend | Tiêu điểm mở ở "Không"; cả hai phím đều đóng hộp, không gửi lệnh | PASS |
| R50 | TASK-1437, TASK-1438. 4c | Thêm pháp nhân với tỷ lệ 0; 0,01; 50; rồi 50,01. Kiểm: e2e, test frontend | Ba lần đầu: "Tỷ lệ sở hữu chưa đủ để là công ty mẹ. Hãy nhập trên 50", không lưu; 50,01 lưu được | PASS |
| R51 | TASK-1442. 4b | Gõ "HL 0Đ1,-_." vào Mã pháp nhân; dán "HL 01", "HĐ01", "HL,01" rồi Lưu; gửi thẳng các mã đó và mã "H-L_0.1". Kiểm: e2e, test frontend | Gõ: ô chỉ nhận "HL01-_."; dán: ô đánh dấu đỏ, câu "Mã pháp nhân chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại", không lưu; máy chủ từ chối ba mã, nhận mã cuối | PASS |
| R52 | TASK-1444. QT-12 a, 4b | Thêm pháp nhân mã "mdr", rồi mã "M_R". Kiểm: e2e | Lần đầu: "Mã pháp nhân MDR đã có. Hãy nhập mã pháp nhân khác", không lưu; lần sau lưu được | PASS |
| R53 | TASK-1440 | Gửi thẳng địa chỉ 501 ký tự khi thêm và khi sửa. Kiểm: e2e | Bị từ chối, không lưu | PASS |
| R54 | TASK-1445. 2a, QT-16.2 | Người chỉ giữ vai trò Quản trị ở X đang ngừng hoạt động, làm việc ở X: mở chi tiết X, gửi thẳng yêu cầu hoạt động lại. Người giữ vai trò Quản trị tại Hoàn Long làm việc ở X: thêm, sửa, ngừng hoạt động pháp nhân khác. Kiểm: e2e | Không có nút nào, yêu cầu bị từ chối; các việc ghi khác bị từ chối vì pháp nhân đang làm việc ngừng hoạt động | PASS |
| H60 | 4.7 bước 5, QT-20 e | TASK-1451. Phòng ban có một hồ sơ Đã nghỉ việc và một trưởng phòng; NS bỏ trưởng phòng rồi ngừng dùng. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Ngừng dùng được; hồ sơ Đã nghỉ việc không cản | PASS |
| H61 | 4.7 bước 5 | TASK-1450. NS chọn QC, bấm Ngừng dùng, rồi bấm Ngừng dùng trong hộp hỏi. Kiểm: e2e, test frontend (`departments-page.test.tsx`) | Lần bấm đầu chỉ kiểm tra: không đổi trạng thái, không có dòng nhật ký. Hộp hỏi: "Ngừng dùng phòng ban Bộ phận QC? Phòng ban này sẽ không chọn được trên hồ sơ, chứng từ mới", hai nút Không và Ngừng dùng. Xác nhận xong hiện "Đã ngừng dùng phòng ban QC" | PASS |
| H62 | 4.7 bước 5 | TASK-1450. Trong hộp hỏi bấm Không. Kiểm: test frontend (`departments-page.test.tsx`) | Hộp đóng, không có yêu cầu ngừng dùng nào được gửi | PASS |
| H63 | 4.7 bước 5 | TASK-1450. Chọn phòng ban Ngừng dùng, bấm Dùng lại. Kiểm: test frontend (`departments-page.test.tsx`) | Không có hộp hỏi; dùng lại ngay, hiện "Đã dùng lại phòng ban KD" | PASS |
| H64 | 4.7 bước 4 | TASK-1452. Sửa phòng ban Ngừng dùng có phòng ban cha cũng Ngừng dùng; đánh dấu Là Bộ phận Nhân sự, Lưu. Kiểm: e2e (`department-inactive-edit.e2e-spec.ts`), test frontend (`departments-page.test.tsx`) | Pháp nhân, Mã, Tên, Phòng ban cha, Trưởng phòng chỉ xem và hiện đủ giá trị; lưu được dấu, các ô khác giữ nguyên | PASS |
| H65 | 4.7 bước 4 | TASK-1452. Sửa phòng ban Đang dùng. Kiểm: test frontend (`departments-page.test.tsx`) | Tên, Phòng ban cha, Trưởng phòng sửa được; Mã chỉ xem | PASS |
| H66 | 4.7 bước 1, cây trống | TASK-1449. NS mở Phòng ban ở pháp nhân chưa có phòng ban nào; làm lại với địa chỉ có sẵn tìm và lọc. Kiểm: test frontend (`departments-page.test.tsx`) | "Chưa có dữ liệu" (TASK-1570) kèm nút Thêm phòng ban, bấm nút thì mở hộp Thêm; không có ô tìm, ô lọc, bảng | PASS |
| H67 | Bảng 3.8 | TASK-1448. Mở Phòng ban, chưa tìm và chưa lọc. Kiểm: test frontend (`departments-page.test.tsx`) | Đủ cả cây, ô Trạng thái là Tất cả (các lựa chọn: Tất cả, Đang dùng, Ngừng dùng); dòng Ngừng dùng có nhãn | PASS |
| H68 | Bảng 3.8 | TASK-1448. Gõ một phần mã hoặc tên, không dấu, khác hoa thường, có dấu cách hai đầu. Kiểm: test frontend (`departments-page.test.tsx`), `tree-view.test.ts` | Dòng khớp hiện kèm mọi phòng ban cha; phòng ban con của dòng khớp không tự hiện; từ tìm nằm trên địa chỉ; số đếm chỉ tính dòng khớp | PASS |
| H69 | Bảng 3.8 | TASK-1448. Lọc Ngừng dùng khi phòng con Ngừng dùng nằm dưới phòng cha Đang dùng. Kiểm: test frontend (`departments-page.test.tsx`), `tree-view.test.ts` | Ra phòng con có nhãn Ngừng dùng kèm phòng cha chữ mờ, trạng thái của phòng cha là chữ thường, không có nhãn; chọn lại Tất cả thì đủ cây | PASS |
| E60 | 5c, đồng thời | TASK-1451. Ngừng dùng phòng ban cùng lúc với thêm nhân viên vào phòng đó, hai thứ tự. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Đúng một thao tác được lưu; không có hồ sơ Đang làm việc trong phòng ban Ngừng dùng | PASS |
| E61 | 5c, đồng thời | TASK-1451. Ngừng dùng cùng lúc với chuyển nhân viên từ phòng khác vào, hai thứ tự. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Như E60 | PASS |
| E62 | 5c, đồng thời | TASK-1451. Ngừng dùng cùng lúc với đặt trưởng phòng, hai thứ tự. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Đúng một thao tác được lưu; phòng ban Ngừng dùng không có trưởng phòng | PASS |
| E63 | 4.7 bước 5 | TASK-1450. Kiểm tra lúc bấm đạt; trước khi xác nhận có người thêm nhân viên vào phòng. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Máy chủ kiểm lại lúc ghi và từ chối; phòng ban vẫn Đang dùng | PASS |
| E64 | 4.7 bước 5 | TASK-1450. Bấm Ngừng dùng ở QC, máy chủ trả lời chậm, chọn sang BGD. Kiểm: test frontend (`departments-page.test.tsx`) | Trong lúc chờ nút bị khóa; hộp hỏi vẫn nêu QC và chỉ ngừng dùng QC | PASS |
| E65 | Bảng 3.8 | TASK-1448. Mở thẳng địa chỉ có từ tìm và trạng thái. Kiểm: test frontend (`departments-page.test.tsx`) | Cây và hai ô đúng theo địa chỉ | PASS |
| E66 | Bảng 3.8 | TASK-1448. Tìm và lọc không khớp dòng nào. Kiểm: test frontend (`departments-page.test.tsx`) | "Không tìm thấy kết quả phù hợp" (TASK-1570); hai ô còn nguyên | PASS |
| E67 | Bảng 3.8 | TASK-1448. Thu gọn BGD rồi tìm một phòng ban nằm dưới. Kiểm: test frontend (`departments-page.test.tsx`), `use-tree-folds.test.ts` | Nhánh tự mở để thấy dòng khớp; vẫn thu gọn lại bằng tay được | PASS |
| E68 | Bảng 3.8, bước 4 đến 7 | TASK-1448. Đang chọn QC, lọc làm QC khuất, rồi bỏ lọc. Kiểm: test frontend (`departments-page.test.tsx`) | Khi QC khuất, các nút của dòng không hiện; bỏ lọc thì QC được chọn lại | PASS |
| E69 | Bảng 3.8, bước 5 | TASK-1448. Đang lọc Đang dùng, ngừng dùng QC. Kiểm: test frontend (`departments-page.test.tsx`) | Vẫn hiện "Đã ngừng dùng phòng ban QC"; QC rời danh sách | PASS |
| E70 | Bảng 3.8, bước 4 | TASK-1448. Đang tìm theo tên, sửa phòng ban làm tên không còn khớp. Kiểm: test frontend (`departments-page.test.tsx`) | Vẫn hiện câu đã lưu, hộp đóng; hiện câu không có dòng khớp | PASS |
| E71 | Bảng 4.7 | Dán 31 ký tự vào Mã phòng ban; 201 ký tự vào Tên phòng ban. Kiểm: test frontend (`departments-page.test.tsx`) | Cắt còn 30, 200; dưới ô: "Mã phòng ban tối đa 30 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại", "Tên phòng ban tối đa 200 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" | PASS |
| E72 | Bảng 4.7 | Dán đúng 30 và đúng 200 ký tự. Kiểm: test frontend (`departments-page.test.tsx`) | Giữ nguyên, không có câu báo cắt | PASS |
| E73 | Mã phòng ban | Gõ chữ có dấu, dấu cách, `#`, `/` xen giữa chữ hợp lệ. Kiểm: test frontend (`departments-page.test.tsx`) | Ô không nhận các ký tự đó; mã còn lại lưu được | PASS |
| E74 | Mã phòng ban, dữ liệu cũ | Phòng ban cũ mã "KẾ TOÁN"; sửa tên, Lưu. Kiểm: e2e (`departments.e2e-spec.ts`), test frontend (`departments-page.test.tsx`) | Lưu được, mã không đổi | PASS |
| E75 | TASK-1450 | Mở hộp hỏi Ngừng dùng rồi bấm Esc. Kiểm: test frontend, ứng dụng thật | Hộp đóng, phòng ban không đổi | PASS |
| E76 | TASK-1450 | Bấm Ngừng dùng lúc mất mạng. Kiểm: test frontend | Không hiện hộp hỏi; báo không kết nối được tới máy chủ | PASS |
| E77 | TASK-1450 | Mở hộp hỏi Ngừng dùng rồi bấm Enter. Kiểm: test frontend | Tiêu điểm mở ở "Không" nên Enter chỉ đóng hộp; nút "Ngừng dùng" dùng màu chính, không đỏ | PASS |
| E78 | TASK-1450 | Bấm Ngừng dùng, đóng hộp hỏi. Kiểm: test frontend, ứng dụng thật | Tiêu điểm về lại nút Ngừng dùng; bấm hai lần khi đang kiểm tra chỉ gửi một yêu cầu (E64) | PASS |
| E79 | TASK-1450 | Người khác vừa ngừng dùng phòng ban; bấm Ngừng dùng, hoặc bấm xác nhận. Kiểm: test frontend | Báo MSG-CHUNG-04; cây đọc lại, nút thành Dùng lại | PASS |
| E80 | TASK-1448 | Lọc Đang dùng, mở Sửa và gõ; phòng ban đó rời bộ lọc trong lúc ấy. Kiểm: test frontend | Biểu mẫu còn mở, chữ đang gõ còn nguyên | PASS |
| E81 | Mục 6 dòng 17 | Đang sửa phòng ban, đã gõ tên mới; bấm Lưu lúc mất mạng, lúc máy chủ lỗi 500, lúc phòng ban không còn. Kiểm: test frontend | Biểu mẫu còn mở kèm câu lỗi, chữ đang gõ và cây phía sau còn nguyên | PASS |
| E82 | TASK-1450 | Bấm Ngừng dùng lúc mất mạng, cây cũng không đọc được. Kiểm: test frontend | Báo không kết nối được; cây đang hiện còn nguyên | PASS |
| E83 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Bấm Ngừng dùng, bước kiểm chậm; mở Sửa và gõ; bước kiểm xong. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Hộp hỏi Ngừng dùng không đè lên biểu mẫu; chữ còn | PASS, `artifacts/E83-buoc-1-khong-de-len-bieu-mau.png` |
| R60 | 5c, QT-20 e | TASK-1451. Phòng ban còn 3 hồ sơ Đang làm việc, 1 hồ sơ Đã nghỉ việc; phòng khác có 1 nhân viên. Kiểm: e2e (`department-stop.e2e-spec.ts`), `staff-refusal.test.ts` | "Phòng ban Bộ phận QC còn 3 nhân viên đang làm việc. Hãy vào màn hình Nhân viên, chuyển họ sang phòng ban khác trước khi ngừng dùng"; không đổi, không có dòng nhật ký | PASS |
| R61 | 5c, QT-20 e | TASK-1451. Phòng ban chỉ còn trưởng phòng. Kiểm: e2e (`department-stop.e2e-spec.ts`), `staff-refusal.test.ts` | "Phòng ban Bộ phận QC còn trưởng phòng. Hãy bỏ trưởng phòng trước khi ngừng dùng"; không đổi | PASS |
| R62 | 5c | TASK-1451. Còn cả nhân viên và trưởng phòng. Kiểm: e2e, test frontend (`departments-page.test.tsx`) | Hai câu của R60 và R61, mỗi câu một dòng, câu nhân viên trước | PASS |
| R63 | 5c, chiều ngược | Thêm nhân viên mới vào phòng ban Ngừng dùng. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Bị từ chối ở ô Phòng ban | PASS |
| R64 | 5a, 5c | TASK-1450. Bấm Ngừng dùng khi còn phòng ban con đang dùng; khi còn nhân viên; khi người khác vừa ngừng dùng. Kiểm: e2e, test frontend (`departments-page.test.tsx`) | Câu báo hiện ngay, không có hộp hỏi, không gửi yêu cầu ngừng dùng | PASS |
| R65 | 6b, phạm vi | TASK-1450. Người chỉ có ô Xem FIN-01-HR, và người của pháp nhân khác, gọi thẳng đường kiểm tra. Kiểm: e2e (`department-stop.e2e-spec.ts`) | Thiếu quyền: từ chối. Phòng ban của pháp nhân khác: không tìm thấy | PASS |
| R66 | 4.7 bước 4 | TASK-1452. Gửi thẳng yêu cầu đổi tên, phòng ban cha, trưởng phòng của phòng ban Ngừng dùng, kèm dấu Bộ phận Nhân sự. Kiểm: e2e (`department-inactive-edit.e2e-spec.ts`) | Từ chối ở cả ba ô; không lưu gì, kể cả dấu | PASS |
| R67 | 4.7 cây trống | TASK-1449. Người không có ô Tạo ở hàng FIN-01-HR mở cây trống. Kiểm: test frontend (`departments-page.test.tsx`) | Chỉ có câu "Chưa có dữ liệu" (TASK-1570), không có nút | PASS |
| R68 | 3a | TASK-1453. Để trống cả hai ô, Lưu. Kiểm: test frontend (`departments-page.test.tsx`) | "Chưa nhập Mã phòng ban. Hãy nhập Mã phòng ban" và "Chưa nhập Tên phòng ban. Hãy nhập Tên phòng ban", mỗi câu dưới ô của nó; không gửi | PASS |
| R69 | 3a | TASK-1453. Chỉ một ô trống hoặc chỉ có dấu cách. Kiểm: test frontend (`departments-page.test.tsx`) | Một câu dưới đúng ô đó | PASS |
| R70 | 3b, MSG-CHUNG-24 | TASK-1454. Thêm phòng ban mã QC đã có. Kiểm: e2e (R25), test frontend (`departments-page.test.tsx`) | "Mã phòng ban QC đã có ở Mindra. Hãy nhập mã phòng ban khác" | PASS |
| R71 | Mã phòng ban | Dán "KẾ TOÁN" vào Mã phòng ban, Lưu; gửi thẳng mã đó tới máy chủ. Kiểm: e2e (`departments.e2e-spec.ts`), test frontend (`departments-page.test.tsx`) | Ô đánh dấu đỏ, "Mã phòng ban chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại"; không lưu, máy chủ cũng từ chối | PASS |
| R72 | MSG-CHUNG-10, mục 6 dòng 7 | Người khác xóa phòng ban KT9 sau khi mình mở màn hình; mình bấm "Sửa" (lần đầu, và lần sau khi hộp đã từng mở), bấm Lưu ở hộp "Sửa" đã mở, Ngừng dùng (lúc hỏi và lúc xác nhận), Dùng lại, Xóa. Làm lại khi người xóa không còn vai trò tại pháp nhân (phần này chỉ kiểm ở test frontend). Kiểm: e2e (`departments.e2e-spec.ts`), test frontend (`departments-page.test.tsx`) | Không lưu gì; "Phòng ban KT9 đã được <họ tên>, <vai trò>, xóa lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang", không có vai trò thì bỏ phần vai trò; hộp Sửa giữ nguyên chữ đã gõ | PASS |
| R73 | MSG-CHUNG-10, phân quyền | Gửi thẳng yêu cầu trên phòng ban đã xóa của pháp nhân khác, và trên mã định danh chưa từng có; người chỉ có quyền Xem đọc phòng ban đã xóa. Kiểm: e2e (`departments.e2e-spec.ts`) | Không tìm thấy; không lộ là phòng ban từng tồn tại | PASS |
| H74 | 4.7 3e, Bảng 3.3c, QT-26.1c | TASK-1455. Thêm phòng ban, rồi sửa phòng ban, chọn trưởng phòng chưa giữ vai trò Quản lý ở Mindra, Lưu. Sau đó lưu lại chỉ đổi tên; đổi sang người giữ vai trò Quản lý; bỏ trưởng phòng. Kiểm: e2e (`departments.e2e-spec.ts`), test mẫu tin, test frontend (`departments-page.test.tsx`) | Hai lần đầu: câu "Đã lưu phòng ban …" kèm "Người này chưa giữ vai trò Quản lý ở pháp nhân này nên phiếu của phòng ban sẽ do Tổng giám đốc duyệt. Hệ thống đã báo quản trị viên"; người giữ vai trò Quản trị của Mindra nhận đúng câu Bảng 3.3c, qua email cho tới khi nối Lark. Ba lần sau: chỉ "Đã lưu phòng ban …", không tin nào | PASS |
| E84 | 4.7 3e, Bảng 3.3c | TASK-1455. Mindra không có quản trị viên đang hoạt động; đặt trưởng phòng chưa giữ vai trò Quản lý. Làm lại khi quản trị viên duy nhất chính là trưởng phòng đó. Kiểm: e2e (`departments.e2e-spec.ts`) | Lần đầu: vẫn lưu, không tin nào, màn hình không nói đã báo quản trị viên. Lần hai: người đó nhận tin, vì Bảng 3.3c không nêu ngoại lệ | PASS |
| R43 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Danh sách pháp nhân; cây phòng ban khi hộp Thêm đang nhập: đọc lại lỗi. Kiểm: test frontend, app thật (`fin02-reads.test.tsx`) | Còn cả hộp và chữ | PASS, `artifacts/R43-buoc-2-mat-mang.png` |
| R44 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Danh sách chọn của Sửa pháp nhân, Thêm và Sửa phòng ban: lần đầu lỗi; đọc lại lỗi, 403. Kiểm: test frontend (`fin02-openers.test.tsx`, `fin02-reads.test.tsx`) | Lần đầu: lỗi trong hộp, "Tải lại" được; sau đó: form giữ chữ | PASS |
| R45 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Lịch sử pháp nhân, phòng ban đọc lại lỗi. Kiểm: test frontend (`fin02-reads.test.tsx`) | Như TC-06 R53 | PASS |
| R46 | Mục 6 dòng 7; rà soát đủ trường hợp 29/12/2026 | Đang sửa phòng ban, người khác xóa phòng ban đó, cây đọc lại; bấm Lưu. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Hộp và chữ còn; Lưu bị từ chối với MSG-CHUNG-10, nêu người xóa và giờ xóa | PASS, `artifacts/R46-buoc-1-ai-da-xoa.png` |
| R47 | Mục 6 dòng 17; rà soát đủ trường hợp 29/12/2026 | Thêm pháp nhân khi danh sách chọn đọc lỗi; hộp Ngừng hoạt động khi số phiên đọc lỗi; bấm "Tải lại". Kiểm: test frontend (`fin02-openers.test.tsx`, `fin01-coverage.test.tsx`) | Lỗi hiện trong hộp kèm "Tải lại"; đọc được thì làm tiếp được | PASS, `artifacts/R47-buoc-1-ngung-hoat-dong-doc-loi.png` |

## Ảnh chụp

TASK-1455 và MSG-CHUNG-10, chạy trên ứng dụng thật (Chrome) ngày 2026-12-29, dữ liệu thử:

- artifacts/H74-buoc-1-chon-truong-phong.png: H74, H25, lưu ý trong hộp Sửa khi chọn trưởng phòng chưa giữ vai trò Quản lý.
- artifacts/H74-buoc-2-da-bao-quan-tri-vien.png: H74, sau khi lưu hiện câu có "Hệ thống đã báo quản trị viên"; tin đã gửi tới quản trị viên của Mindra.
- artifacts/R72-buoc-1-luu-phong-ban-da-bi-xoa.png: R72, bấm Lưu khi người khác vừa xóa phòng ban; tên đang gõ còn nguyên.
- artifacts/R72-buoc-2-bam-sua.png: R72, bấm Sửa lần nữa, câu báo hiện ngay.
- artifacts/R72-buoc-3-bam-xoa.png: R72, bấm Xóa; dòng đã xóa không còn trong cây.

TASK-1358, chạy 2026-12-25:

- artifacts/H33-buoc-1-20-moc.png, artifacts/H33-buoc-2-het-moc.png: H33, pháp nhân, 20 mốc kèm nút Xem thêm, rồi đủ 45 mốc và nút ẩn.
- artifacts/H34-buoc-1-20-moc.png, artifacts/H34-buoc-2-het-moc.png: H34, hộp lịch sử của phòng ban.
- artifacts/H35-buoc-1-phap-nhan-ngung.png, artifacts/H35-buoc-2-phong-ban-ngung-dung.png: H35, dòng mới đứng đầu, không tải lại trang.
- artifacts/R40-buoc-1-khoang-nguoc.png, artifacts/R40-phong-ban-buoc-1-khoang-nguoc.png: R40, câu báo khoảng ngày ngược ở hai màn.

## Ghi chú kết quả

TASK-1436 đến TASK-1454, chạy 2026-12-29: mọi case mới PASS. Kiểm bằng unit test, e2e với cơ sở dữ liệu thật, test frontend; các màn chính đã xem trên ứng dụng thật. TASK-1436 và TASK-1443: ứng dụng đã đúng đặc tả, không sửa. TASK-1453 và TASK-1454: đã được PR #223 và #240 sửa, chỉ thêm test. Ảnh: `artifacts/H43-buoc-1-chua-ai-giu-vai-tro.png`, `artifacts/H41-buoc-1-con-ky-chua-khoa.png`, `artifacts/H42-buoc-1-chi-con-nut-hoat-dong-lai.png`, `artifacts/E44-buoc-1-dan-qua-dai.png`, `artifacts/H61-buoc-1-hop-hoi.png`, `artifacts/H64-buoc-1-phong-ngung-dung.png`, `artifacts/H69-buoc-1-loc-ngung-dung.png`, `artifacts/H69-kich-thuoc-375.png`, `artifacts/R62-buoc-1-con-nguoi-va-truong-phong.png`.

Phần Phòng ban, TASK-1448 đến TASK-1454, chạy 2026-12-29: các case mã từ H60, E60, R60, đều PASS bằng e2e với cơ sở dữ liệu thật và test frontend; các luồng chính đã xem trên ứng dụng thật. R68 đến R70 (TASK-1453, TASK-1454) đã đúng từ trước khi sửa, chỉ thêm test.

TASK-1432, chạy 2026-12-29: H38, H39, R42, 3 PASS. Kiểm bằng e2e với cơ sở dữ liệu thật và test frontend; H38, H39 đã xem trên ứng dụng thật ở cửa sổ rộng 1280 và 390. Ảnh: `artifacts/H38-buoc-1-tim-theo-ten.png`, `artifacts/H39-buoc-1-khong-khop.png`, `artifacts/H39-kich-thuoc-dien-thoai.png`. Câu khi không khớp dùng câu chung hiện có; TASK-1361 sẽ đổi câu này ở mọi danh sách.

Lần chạy 2026-12-25 (TASK-1358): 9 PASS, 0 FAIL. H33, H34, H35, R40 làm trên app thật; H33 dùng tài khoản quản trị viên, H34 dùng tài khoản Nhân sự và 46 mốc, H35 dùng một phòng ban thử. Người chỉ có quyền Xem, E25 đến E28 và R41 lấy từ test e2e và test frontend; các nhánh của bảng dùng chung (21 mốc, lỗi ở lần bấm Xem thêm) có test ở `features/record-history`.


- H36, H37, E29, E30 (PR #196; cây phòng ban, cùng lỗi với cây tài khoản của FIN-02): chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Trưởng bộ phận nhân sự của Hoàn Long.
- H06: chờ design. Dòng nhắc "chưa có kế toán trưởng" (4.6 bước 6) chỉ là một phần tử màn hình chưa được vẽ; không có gì để chạy.

Lần chạy 2026-12-10 (database `finny_release`, dữ liệu `us07.*@mindra.vn`; HL, MDR được nạp mã số thuế, MDR tỷ lệ 92,00, cả hai có đánh dấu Được kiêm nhiệm). Trình duyệt 1728×931: H01, H03, H04, H07, H09, H10, H14 đến H16 (phần màn hình), H18 đến H28, H30 đến H32, E11, E14 đến E16, E20 đến E24, R01 đến R04, R09, R10, R13, R14, R16, R18 đến R21, R25, R27, R32, R33, R35, R38, R39. Còn lại, và phần máy chủ của các case trên, gọi HTTP thật. Ảnh ở `artifacts/`.

- H08, H11, H12, H13, E10, E13, R15, R37: BYPASS, chờ quyết nơi lưu tệp. Chưa có route tải tệp lên, tải xuống (`POST /companies/:id/evidences` trả 404). Thêm pháp nhân có đánh dấu bị từ chối S1f đúng như chủ dự án quyết. Phần hộp Sửa của H13 đã kiểm với tệp nạp thẳng vào database: khối "Tệp căn cứ đang dùng · PDF, 322 KB · tệp mới tải ở trang chi tiết pháp nhân" hiện như Figma, đánh dấu lưu được, TGĐ nhận "đánh dấu Được kiêm nhiệm".
- R36: BYPASS. SMTP sink của môi trường nhận mọi thư, không làm máy chủ thư từ chối được nếu không dừng hoặc khởi động lại môi trường. Code (`notifications.service.ts`) tự gửi lại tối đa 3 lần khi máy chủ thư lỗi, trong khi case mong "không tự gửi lại". Lần chạy sau cần xem lại điểm này.
- H01, H20: chưa có tiêu đề thẻ kèm dòng đếm, vì B10 chưa quyết. Pháp nhân đang ngừng có ô Trạng thái trống ở danh sách và không có nhãn ở tiêu đề chi tiết (B6).
- H03, H15, H18, R13, R18, R20: theo quyết định, nút Tải tệp căn cứ, nút Mở và tab Lịch sử thay đổi không hiện (B3, B4, B5).
- H04, H09, H21 đến H27, H30: lưu xong thì hộp thoại đóng, không có câu báo thành công (B2).
- H14: hai dòng tệp cũ được nạp thẳng vào database (chưa có đường tải lên). Bỏ đánh dấu xong thì cả hai vẫn hiện.
- H19, H26: Hoạt động lại và Dùng lại chỉ gọi được qua API (chờ design). Màn hình hiện lại nút sau khi gọi.
- H29: có dòng sửa và dòng đổi kế toán trưởng, người đại diện. Không có dòng tải tệp vì H11 là BYPASS. Tab nội dung chưa dựng (B5).
- R01, R02, R13, R14: phần tải tệp lên, tải xuống, tệp .docx và tệp 21 MB chưa chạy được (route chưa có, chờ quyết nơi lưu tệp). Các lời gọi còn lại bị từ chối như mong đợi.
- R05 đến R08, R11, R16, R19, R21: máy chủ trả đúng mã lỗi. Trên màn hình (R16, R19, R21) hộp thoại đứng yên, không có câu báo nào (B1).
- E14: hộp Sửa của Hoàn Long để ô Công ty mẹ trống, không khóa (B7), nhưng vẫn lưu được tên viết tắt.
- E05, E09: chạy 3 vòng đồng thời. Không vòng nào vi phạm. Ở E05 việc hoạt động lại luôn thắng; ở vòng xóa của E09 việc thêm phòng ban con luôn thắng.
- Câu tự đặt, chờ duyệt: tin "… vừa hoạt động lại pháp nhân Mindra Trung lúc …"; tin gộp hai thay đổi "… đổi kế toán trưởng của Mindra từ trống sang Kế toán trưởng Dung, đổi người đại diện theo pháp luật của Mindra từ trống sang Trưởng bộ phận QC Lan …"; nhãn lịch sử phòng ban "Đổi phòng ban cha", "Ngừng dùng", "Dùng lại"; câu 4a cho mã "Chưa nhập Mã pháp nhân. Hãy nhập đủ các trường bắt buộc" (theo mẫu câu của Tên).
- Rà soát 28/12/2026, ô ngày không hợp lệ (phần chung ở FIN-02 US-02) (E31):
  - Chỉ có test tự động. Ba bảng lịch sử thay đổi dùng ô ngày của `record-history` (#177): khi một ô sai thì đầu kia cũng chưa lọc và danh sách giữ nguyên.

## Case của TASK-1468: người đã có ngày nghỉ việc (QT-43.7 b)

Nguồn: finny-tai-lieu-ba, docs/r0-fin-01.md, commit d195d9e ngày 28/12/2026. "RunM" là RunM Kiểm thử 9, giữ vai trò Kế toán trưởng ở MDR, hồ sơ R66KTT có ngày nghỉ việc 05/01/2027.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Ô Trưởng phòng (Thêm, Sửa), Kế toán trưởng, Người đại diện theo pháp luật × chưa có ngày nghỉ, có ngày nghỉ ở pháp nhân này, có ngày nghỉ ở pháp nhân khác | đủ | H120, H121, E122 |
| Chuyển trạng thái | Ghi ngày nghỉ, hủy ngày nghỉ | 2/2 | H121, E120 |
| Người đang đứng tên | Vẫn hiện và vẫn lưu được ô khác tới khi được thay | 3/3 | H120, E121 |
| Gửi thẳng, đổi khi biểu mẫu đang mở | Ba ô, máy chủ chặn trong giao dịch lúc lưu | 3/3 | R120, R121 |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H120 | QT-43.7 b, 4.7 bước 2, 4 | NS mở Sửa phòng ban PT rồi mở Thêm phòng ban ở MDR, mở ô Trưởng phòng. Kiểm: e2e, app thật | Cả hai danh sách không có RunM. Phòng ban đang do người có ngày nghỉ làm trưởng phòng vẫn hiện người đó và vẫn lưu được ô khác | PASS | artifacts/H120-buoc-1-sua-phong-ban-khong-co-nguoi-nghi.png, artifacts/H120-buoc-2-them-phong-ban-khong-co-nguoi-nghi.png |
| H121 | QT-43.7 b, S1d | QTV mở Sửa pháp nhân MDR, mở ô Kế toán trưởng rồi ô Người đại diện theo pháp luật; hủy ngày nghỉ rồi mở lại (e2e). Kiểm: e2e, app thật | Hai danh sách không có RunM; hủy ngày nghỉ thì có lại | PASS | artifacts/H121-buoc-1-ke-toan-truong-khong-co-nguoi-nghi.png, artifacts/H121-buoc-2-nguoi-dai-dien-khong-co-nguoi-nghi.png |
| E120 | QT-43.7 b | Ghi rồi hủy ngày nghỉ việc của một người, mở lại ô Trưởng phòng và chọn người đó. Kiểm: e2e | Có trong danh sách, lưu được | PASS | |
| E121 | QT-43.7 b, S1d | Kế toán trưởng kiêm người đại diện đang đứng tên của HL có ngày nghỉ việc; mở Sửa, đổi địa chỉ, lưu. Kiểm: e2e | Người đó vẫn hiện ở hai ô, lưu được | PASS | |
| E122 | QT-43.7 b | Người có ngày nghỉ việc ở MDR, giữ vai trò Kế toán trưởng ở HL; mở Sửa HL. Kiểm: e2e | Vẫn có ở hai danh sách của HL: chỉ xét hồ sơ ở đúng pháp nhân đang sửa, như 4.9 bước 3i | PASS | |
| R120 | QT-43.7 b, 3d | Chọn trưởng phòng, người khác ghi ngày nghỉ việc của người đó, rồi bấm Lưu. Kiểm: e2e (Thêm và Sửa), test frontend, app thật | Dưới ô: "Test Kế toán đã có ngày nghỉ việc 20/01/2027 tại Mindra. Hãy chọn người khác"; không lưu | PASS | artifacts/R120-buoc-1-cau-bao-truong-phong.png |
| R121 | QT-43.7 b, S1d | Như R120 ở ô Kế toán trưởng và ô Người đại diện theo pháp luật. Kiểm: e2e, test frontend, app thật (ô Người đại diện) | Cùng câu dưới từng ô; không lưu | PASS | artifacts/R121-buoc-1-cau-bao-nguoi-dai-dien.png |

Điểm mở: đặc tả không có câu báo cho yêu cầu gửi thẳng và không nói rõ có xét hồ sơ ở pháp nhân khác không; câu ở R120 và phạm vi ở E122 là đề xuất, đã gửi session điều phối.

## Case của chữ mặc định ở ô chọn (yêu cầu người dùng, không có task, 2026-12-29)

Lựa chọn trống của ô chọn hiện "Chọn <tên ô>" thay cho dòng trắng, như ô Trưởng phòng. Giá trị của lựa chọn này vẫn là rỗng. Đặc tả `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da` không có câu riêng cho chữ này.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H122 | 4.6 bước 3, S1d; 4.7 bước 2 | Mở Thêm, Sửa pháp nhân và Thêm, Sửa phòng ban, xem ô chưa chọn và danh sách; ở Sửa pháp nhân chọn dòng đầu để bỏ chọn; lưu pháp nhân không có người đại diện rồi mở chi tiết, lịch sử. Kiểm: test frontend (`blank-choices.test.tsx`), `company-pages.test.tsx`, `company-form.test.tsx`; app thật | Ô và dòng đầu danh sách ghi "Chọn công ty mẹ", "Chọn người đại diện theo pháp luật", "Chọn kế toán trưởng", "Chọn phòng ban cha"; không ai giữ vai trò Kế toán trưởng thì câu nhắc của S1d vẫn hiện; bỏ chọn thì gửi `null`; chi tiết và lịch sử không có chữ "Chọn ..." | PASS | artifacts/H122-buoc-1-them-phap-nhan-chua-chon.png, artifacts/H122-buoc-2-them-phap-nhan-mo-cong-ty-me.png, artifacts/H122-buoc-3-them-phap-nhan-mo-nguoi-dai-dien.png, artifacts/H122-buoc-4-sua-phap-nhan-mo-cong-ty-me.png, artifacts/H122-buoc-5-sua-phap-nhan-bo-chon.png, artifacts/H122-buoc-6-ke-toan-truong-danh-sach-rong.png, artifacts/H122-buoc-7-them-phong-ban-chua-chon.png, artifacts/H122-buoc-8-them-phong-ban-mo-phong-ban-cha.png, artifacts/H122-buoc-9-chi-tiet-khong-luu-chu-mac-dinh.png, artifacts/H122-buoc-10-lich-su-khong-luu-chu-mac-dinh.png |

## Case của TASK-1556: hai người sửa cùng lúc (bug, 2026-12-30)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b, mục 6 dòng 7 và 12, mục 7.2 điểm 3. Kiểm bằng e2e (`fin01-record-versions.e2e-spec.ts`, `fin01-hr-versions.e2e-spec.ts`), test frontend và app thật với hai trình duyệt hoặc hai thẻ.

| ID | Nguồn | Các bước | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| E130 | TC-1501, MSG-CHUNG-02 | Hai quản trị viên cùng mở "Sửa pháp nhân" RUNB29; người 1 lưu, người 2 lưu địa chỉ khác | "Pháp nhân RUNB29 đã được <họ tên>, Quản trị, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E130-phap-nhan.png` |
| E131 | TC-1502, MSG-CHUNG-02 | Hai người Nhân sự cùng mở "Sửa phòng ban" R1003; người 1 lưu, người 2 lưu tên khác | "Phòng ban R1003 đã được <họ tên>, Nhân sự, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E131-phong-ban.png` |
| E132 | MSG-CHUNG-04 | Hai người cùng mở hộp Ngừng hoạt động một pháp nhân, hộp Ngừng dùng một phòng ban; người 1 xác nhận trước | Người 2 thấy "Việc này vừa được người khác làm. Hãy tải lại trang" | PASS, `artifacts/E132-phap-nhan.png`, `artifacts/E132-phong-ban.png` |
| E133 | Mục 6 dòng 7 | Hai thẻ của một người lưu cùng tên phòng ban; pháp nhân kiểm bằng e2e | Thẻ 2 hiện lại câu thành công; một dòng nhật ký | PASS, `artifacts/E133-luu-lai.png` |

## Case của TASK-1570: câu khi danh sách trống (bug, 2026-12-30)

Đặc tả: `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H123 | Bảng 3.8 | TASK-1570. Danh sách pháp nhân trống, chưa tìm, chưa lọc. Kiểm: test frontend (`company-pages.test.tsx`) | "Chưa có dữ liệu", có nút Thêm pháp nhân khi được thêm | PASS |  |

Chạy lại trên app thật: H39 (`artifacts/H39-buoc-1-tim-khong-thay.png`), H66 (`artifacts/H66-buoc-2-chua-co-du-lieu-nhan-su.png`), E66 (`artifacts/E66-buoc-1-tim-khong-thay.png`), R67 (`artifacts/R67-buoc-1-chi-xem-khong-co-nut.png`).
