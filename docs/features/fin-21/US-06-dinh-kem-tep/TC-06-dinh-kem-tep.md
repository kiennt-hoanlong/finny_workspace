Last run: PENDING
Last synced: 2026-12-30

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/05-dinh-kem-tep.md@9fdb4da (FIN-21-UC-05, biểu đồ luồng); quy-tac.md@9fdb4da, các mục Tệp đính kèm và kho tệp, Tệp trùng nội dung, Gắn, sửa, gỡ tệp, Nhãn Thiếu tệp, Hạn lưu trữ của tệp, Nhật ký của việc trên tệp, Quyền gắn, gỡ tệp và quyền ở Kho tệp; 00-tong-quan.md@9fdb4da, Yêu cầu chung; docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da; docs/r0-fin-01.md@9fdb4da, mục 7.1 -->

Tài khoản theo mục 5 của [test-plan.md](../test-plan.md): Kế toán trưởng (đủ quyền, Hoàn Long và Mindra), Kế toán (chỉ Xem), Quản lý, Quản trị viên, Giám đốc Mindra.
Dữ liệu: một bút toán Nháp, một Đã ghi sổ ở kỳ chưa khóa, một ở kỳ đã khóa, một Đã hủy, một Đã đảo; đối tác Đang dùng, Ngừng dùng, Đã gộp; loại chứng từ lưu 5 năm, 10 năm và Vĩnh viễn; năm tài chính 2027 kết thúc 31/12/2027.
Đã đối chiếu lại với bản `764e741` (FIN-21 v2.51, 31/12/2026; ba tệp trong phạm vi giống hệt ở `main` `7957848`): chỗ đổi ghi ở mục "Đối chiếu lại với bản 764e741" cuối file.
Chưa có khung Figma cho hộp "Thêm tệp" và hộp báo trùng: ở 1440 so với đặc tả và thẻ "Tệp đính kèm" đang có của trang bút toán (Figma 736:291821).

## Coverage

| Kỹ thuật | Đối tượng (nhóm ở bước 1 của test-design) | Đã phủ | Case |
| --- | --- | --- | --- |
| Liệt kê | 1. Điểm vào: nút "Thêm tệp" ở trang bút toán và trang đối tác; nút "Sửa" ở dòng tệp; bốn route ghi mới, một route đọc mới, route sửa thông tin tệp đang có (bảng ở plan.md) | 3/3 điểm vào giao diện, 6/6 route | H01–H03, H19, R53–R70 |
| Phân vùng, biên | 2. Trường nhập: Tệp, Loại hồ sơ, Ghi chú, Lý do, Tên tệp (tự hiện) | Tệp: 20 MB đúng, +1 byte, nhiều tệp; Loại hồ sơ: 13 giá trị, ngoài danh sách, loại hệ thống; Ghi chú: 1.000, 1.001 dán, 1.001 gửi thẳng; Lý do: 500, 501, trống, khoảng trắng; Tên: 255, 300 có đuôi, 300 không đuôi, unicode | H04–H07, E05–E13, R08–R19 |
| Bảng quyết định | 3. Quy tắc nhiều điều kiện: ai thấy nút "Thêm tệp" (bảng dưới); thứ tự xét E1, E3, E10 rồi lỗi ở ô rồi hộp báo trùng; câu kết quả N và M | 14/15 cột của bảng nút (cột D6 là câu hỏi mở); 5/5 tổ hợp thứ tự; 3/3 dạng câu kết quả | H01–H03, E01, E02, R01–R07, R16, R31, R38–R40, H13, E14 |
| Trạng thái × thao tác | 4. Thực thể có vòng đời: bút toán (Nháp, Đã ghi sổ, Đã đảo, Đã hủy) × kỳ (mở, khóa); đối tác (Đang dùng, Ngừng dùng, Đã gộp); liên kết tệp (đang gắn, đã gỡ); thao tác: thêm tệp, sửa thông tin tệp | Thêm tệp: 5/5 ô cho phép, 3/3 ô cấm, mỗi ô cấm kiểm lúc mở trang và lúc bấm "Tải lên"; sửa thông tin tệp: 3/3 ô cho phép, 3/3 ô cấm lúc bấm "Lưu" | H01–H03, H19–H22, E01, E02, E17, R01–R03, R35–R37, R43–R45 |
| Biên thời gian | 5. Mốc thời gian: hạn lưu trữ theo ngày kết thúc năm tài chính cộng số năm lưu; ngày hạch toán đổi qua năm; năm tài chính lệch năm dương lịch; 29/02 | 5 năm, 10 năm, 0 năm; đổi tới và lui; 2 biên ngày | H23–H25, E39–E49 |
| Đồng thời | 6. Trạng thái dùng chung: một tệp một liên kết đang gắn với một bản ghi; phiên bản của bút toán và của liên kết; kỳ khóa lúc đang gắn; đối tác gộp lúc đang gắn; hạn lưu trữ của tệp gắn hai nơi cùng lúc | 6/6 quy tắc có case chạy cùng lúc (test e2e) | R28, E32, E33, E34, R47, E50 |
| Lỗi phụ thuộc | 7. Phụ thuộc bên ngoài: kho lưu tệp (GCS) trên đường ghi | Lỗi, hết thời gian chờ, lưu được mà database hỏng | R20, R21, R22 |
| Biên danh sách | 8. Danh sách: danh sách tệp của bản ghi | Không có ở story này: cột, số tệp, nhãn, mục "Tệp đã gỡ" thuộc US-07 (UC-06 bước 1). Story này chỉ kiểm tệp vừa gắn hiện ra và trạng thái trống, lỗi tải của phần mới ở trang đối tác | H09, H12, E58, E59 |
| Bảng quyết định | 9. Phân quyền và phạm vi dữ liệu: 6 thao tác × 9 loại người gọi | 21/21 cột sau khi gộp; tầng API: R53–R63, R68; tầng giao diện: R04–R07, R69, H30; tầng dữ liệu: R30, R64–R67, E57; ca riêng của Finny: thiếu ô Xem R56, `x-company-id` lệch R60, pháp nhân ngừng hoạt động R61, đã nghỉ việc R62, đổi vai trò giữa phiên R63. `@ConfirmPassword()`: không có, không route nào của story đòi nhập lại mật khẩu | như cột Đã phủ |
| Nhánh biểu đồ | 10. Nhánh của biểu đồ luồng UC-05: 14 điểm rẽ | 14/14 | H08, R32, R34, R35–R37, R15, R12, R29, H14–H17, R27, H18, R20, H09 |
| Đối chiếu từng câu | 11. Câu chữ và chi tiết của yêu cầu | 131 dòng ở mục "Đối chiếu từng câu của đặc tả": 127 có case, 4 ngoài phạm vi kèm story nhận; trong 127 dòng có 7 dòng còn một vế là câu hỏi mở (Q1 đến Q7) và 2 dòng còn một vế ngoài phạm vi | xem mục đó |
| Ma trận trang × cách tới | 12. Điều hướng: trang chi tiết bút toán, trang chi tiết đối tác; không có lần tự chuyển trang nào (gắn xong ở lại trang) | Mở thẳng, tải lại, Back sau khi gắn, rời trang khi hộp có tệp (menu, Back, Forward, F5) | E67, E68, E69 |
| Bàn phím | 13. Bàn phím và tiêu điểm: hộp "Thêm tệp", hộp báo trùng, dòng sửa tại chỗ | Mỗi nơi: Enter, Esc, Tab và tiêu điểm | E61–E66, E20 |
| Thay đổi × thao tác kế tiếp | 14. Trạng thái đổi khi trang đang mở: phiên hết, mất quyền, đổi vai trò, đổi pháp nhân ở tab khác, pháp nhân ngừng hoạt động, hồ sơ Đã nghỉ việc, kỳ khóa, bút toán hủy, đối tác gộp, người khác sửa hoặc gỡ tệp | 10/10 thay đổi × thao tác "Tải lên" hoặc "Lưu" | E74, R69, R63, R34, R46, R32, R62, R35–R37, R43–R45, R41, R47, R49, E38, E75 |
| Bảng ảnh hưởng | 15. Tương tác với phần khác | 12 dòng ở plan.md, mục Bảng ảnh hưởng | H40, H41, E86–E89, R71, R72 |
| Năm lớp | 16. Thành phần của màn hình: phần "Tệp đính kèm" ở trang bút toán và trang đối tác, hộp "Thêm tệp", hộp báo trùng, dòng sửa tại chỗ | Lớp 0 đến 4 của từng nơi | H31–H33, H35, H04–H08, H14, H19 |
| Vùng × trạng thái | 17. Trạng thái của giao diện: phần "Tệp đính kèm" của đối tác (tự tải), hộp "Thêm tệp" (đang gửi), dòng sửa (đang gửi) | Trống, đang tải, lỗi tải, đọc lại lỗi khi đang nhập, đang gửi | E58, E59, E60, E15, E71 |
| Cách rời × trạng thái | 18. Dữ liệu đang nhập dở: hộp "Thêm tệp", dòng sửa tại chỗ | Hủy, Esc, X, bấm ngoài, đổi menu, Back, Forward, F5, bị máy chủ từ chối × chưa chọn, đã chọn | E03, E04, H08, E63, E64, E67, E35, E36, R12, E70 |
| Giá trị × màn | 19. Hiển thị và định dạng: tên tệp dài, ghi chú dài, dung lượng KB và MB, ngày tải trong câu báo trùng, hạn "Vĩnh viễn" | 5/5 loại giá trị | E13, E72, E73, H14, H24 |
| Thao tác × kết quả | 20. Nhật ký và dấu vết: gắn tệp mới, dùng tệp đã có, đổi thành dùng chung, sửa thông tin tệp × thành công, bị chặn, thiếu quyền, không làm gì | 4 thao tác × 3 kết quả, cộng case không làm gì | H27–H29, H15, H18, H20, E55, E56, R51, R52 |
| Cỡ màn hình | 21. Kích thước màn hình: 4 nơi × 375, 768, 1440 | 12/12 | H36–H39, E78–E85 |
| Ngôn ngữ | 22. Ngôn ngữ: tiếng Việt và tiếng Anh | 2/2 | H35, H34 |
| Sự kiện × người nhận | 23. Thư và thông báo gửi đi | Không có: đặc tả ghi "Không gửi tin" khi gắn tệp vào chứng từ đã ghi sổ; H11 kiểm không có tin nào vào hàng đợi. Tin Lark của FIN-21 thuộc US-16 | H11 |
| Việc theo giờ | 24. Việc chạy theo giờ | Không có việc mới. Việc 02:00 dọn tệp chưa gắn bị chạm vì có quan hệ mới tới `stored_files`: kiểm ở hồi quy | E86 |
| Dữ liệu cũ | 25. Dữ liệu cũ và nâng cấp: cột hạn lưu trữ, cột loại hồ sơ rộng 60, ghi chú rộng 1.000, bảng liên kết của đối tác, bước điền hạn | 4/4 quy tắc mới có case với bản ghi cũ; 1 case bản backend trước còn chạy | H26, E52, E53, E54 |
| Bên này × bên kia | 26. Nhiều tab, nhiều thiết bị | Đổi pháp nhân ở tab khác, đăng xuất hoặc người khác đăng nhập cùng trình duyệt | R34, R46, E77 |
| Bảo mật đầu vào | 27. Bảo mật ở đầu vào: id bút toán, id đối tác, id liên kết, id tệp dùng lại, tên tệp, ghi chú, lý do, thừa trường, tệp quá cỡ | 9/9 | R64, R65, R30, R19, E73, R66, R17, R25, R67 |
| Tải lớn | 28. Tải lớn và tốc độ: lượt 20 tệp, mỗi tệp tới 20 MB; tính lại hạn cho mọi tệp của một loại chứng từ | 2/2, ngưỡng ghi trong case; thêm giới hạn nội bộ 20 lần tải mỗi phút | E19, E46, R26 |
| Cây truy cập | 29. Khả năng tiếp cận: hộp "Thêm tệp", hộp báo trùng, dòng sửa | 1 case gộp ba nơi | E76 |
| Trình duyệt | 30. Trình duyệt và thiết bị | Chrome: mọi case trình duyệt chạy trên Chrome | H09, H12 |
| Mạng | 31. Mạng chậm, mất mạng: lệnh "Tải lên", lệnh "Lưu" thông tin tệp, lần tải phần tệp của đối tác | Mất mạng lúc gửi, trả lời muộn, tải chậm | R23, R24, R50, E16, E59 |
| Bảng ảnh hưởng | Liên story (chủ dự án dặn 31/12/2026): ảnh hưởng lên FIN-01, FIN-02, FIN-03, FIN-13 và US-02, US-04, US-05, US-07 đến US-10, US-14 của FIN-21 | 14 case mới ở mục "Liên story"; case cũ chạy lại chỉ dẫn mã, không chép | H42–H49, E90–E95 |
| Đối chiếu từng câu | Chỗ đổi giữa `9fdb4da` và `764e741` trong phạm vi, và trả lời của BA ở issue #130, #132, #136, #137 | 6 case mới; H45 thành BYPASS | H50, H51, E96–E99 |
| Kinh nghiệm | Nội dung trùng nhiều tệp đã có: hộp nêu tệp nào | 1 case | E31 |
| Ngoài phạm vi | Danh sách tệp đủ cột, số tệp ở tiêu đề, mở, tải về, nhãn "Đang gắn với N bản ghi", chữ xám đầu danh sách khi kỳ đã khóa hoặc bút toán Đã hủy, nút "Gắn bản sao", nhãn "Không đọc được" (UC-06) | — | US-07 |
| Ngoài phạm vi | Gỡ tệp, mục "Tệp đã gỡ", dòng nhật ký Xóa và Sửa của việc gỡ (UC-07) | — | US-08 |
| Ngoài phạm vi | Hạn lưu trữ của tệp do bản ghi dùng trực tiếp (QT-22 g), cột Hạn lưu trữ ở Kho tệp, thời điểm đưa vào lưu trữ | — | US-09 |
| Ngoài phạm vi | Dòng "gắn thêm tệp vào chứng từ đã ghi sổ" ở mục Sổ của báo cáo ngoại lệ hằng tháng | — | US-14 (anh Trung Kiên) |
| Ngoài phạm vi | Nhãn "Gắn tệp", "Sửa tệp" trong Lịch sử thay đổi của bản ghi; tên hiển thị "Tệp đính kèm", "Liên kết tệp" ở màn Nhật ký | — | US-04, US-05; US-01, US-02 |
| Ngoài phạm vi | Bộ lọc Thiếu tệp ở Sổ Nhật ký chung, việc gắn nhãn khi ghi sổ | — | FIN-13 (đã có); story này chỉ kiểm nhãn mất khi gắn tệp, H41 |
| Ngoài phạm vi | Edge, Safari, điện thoại tối ưu | — | Chỉ cam kết Chrome |
| Câu hỏi mở | Q1: phạm vi so tệp trùng có gồm tệp do bản ghi dùng trực tiếp (tệp Excel nhập bù, tệp nhập đối tác, giấy tờ ngân hàng) không | — | Chờ BA; trong lúc chờ chỉ so với tệp gắn được vào chứng từ, đối tác (R30) |
| Câu hỏi mở | Q2: hạn lưu trữ của tệp gắn bút toán nháp chưa có loại chứng từ | — | Chờ BA; không có case |
| Câu hỏi mở | Q3: bút toán đã ghi sổ cần cả ô Sửa lẫn ô "Sửa, hủy bút toán đã ghi sổ", hay chỉ ô sau (cột D6 của bảng nút) | — | Chờ BA; giữ hành vi đang có |
| Câu hỏi mở | Q4: số M của câu "{M} tệp không tải được" có đếm tệp lỗi E7, tệp "Bỏ qua tệp này", tệp E5 không | — | Chờ BA; R20 viết theo đề xuất (đếm E7) |
| Câu hỏi mở | Q5: mất kết nối giữa lượt nhiều tệp thì tệp chưa gửi còn trong hộp hay mất | — | Chờ BA; R23 chỉ kiểm phần đặc tả đã ghi |
| Câu hỏi mở | Q6: tệp 0 byte hiện câu nào | — | Chờ BA; không có case |
| Câu hỏi mở | Q7: lượt có tệp quá 20 MB thì các tệp còn lại có được so trùng ngay không (câu "Hộp báo trùng tệp chỉ hiện khi không còn lỗi ở ô nào" so với biểu đồ) | — | Chờ BA; R31 chỉ kiểm vế Lý do |

### Bảng quyết định: ai thấy nút "Thêm tệp"

Nguồn: UC-05 dòng Kích hoạt, Điều kiện trước, A1, bảng Theo tình huống dòng 1; quy-tac.md mục Gắn, sửa, gỡ tệp và mục Quyền gắn, gỡ tệp và quyền ở Kho tệp. "Sửa hủy" là ô "Sửa, hủy bút toán đã ghi sổ" của FIN-13. Cột nào không ghi pháp nhân thì pháp nhân đang làm việc đang hoạt động.

| Cột | Bản ghi và trạng thái | Ô quyền của người xem | Nút "Thêm tệp" | Ô Lý do | Gửi thẳng route gắn tệp | Case |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | Bút toán Nháp | FIN-13 Xem, Sửa | Hiện | Không có | Được | H01, H09 |
| D2 | Bút toán Nháp | FIN-13 Xem, không Sửa | Không hiện | — | 403, một dòng Bị từ chối | R05, R54 |
| D3 | Bút toán Đã ghi sổ, kỳ chưa khóa | FIN-13 Xem, Sửa, Sửa hủy | Hiện | Bắt buộc | Được, kèm lý do | H02, H11 |
| D4 | Bút toán Đã đảo, kỳ chưa khóa | FIN-13 Xem, Sửa, Sửa hủy | Hiện (hành vi đang có; đặc tả gọi chung là chứng từ đã ghi sổ) | Bắt buộc | Được, kèm lý do | E02 |
| D5 | Bút toán Đã ghi sổ, kỳ chưa khóa | FIN-13 Xem, Sửa, không Sửa hủy | Không hiện (A1) | — | 403, một dòng Bị từ chối | R04, R55 |
| D6 | Bút toán Đã ghi sổ, kỳ chưa khóa | FIN-13 Xem, Sửa hủy, không Sửa | Câu hỏi mở Q3 (code đang có: hiện) | — | Câu hỏi mở Q3 | — |
| D7 | Bút toán Đã ghi sổ, kỳ đã khóa | Bất kỳ | Không hiện (A1) | — | Câu E10 kỳ đã khóa | R01, R35 |
| D8 | Bút toán Đã hủy | Bất kỳ | Không hiện (A1) | — | Câu E10 bút toán đã hủy | R02, R36 |
| D9 | Bút toán bất kỳ | Có ô Sửa nhưng thiếu ô Xem của FIN-13 | Không mở được trang | — | 403, một dòng Bị từ chối | R56 |
| D10 | Bút toán của pháp nhân khác pháp nhân đang làm việc | Bất kỳ | Không mở được trang | — | 404, không ghi gì | R64 |
| D11 | Đối tác Đang dùng hoặc Ngừng dùng | FIN-03 Xem, Sửa tại pháp nhân đang làm việc | Hiện | Không có | Được | H03, E01, H12 |
| D12 | Đối tác chưa gộp | FIN-03 Xem, không Sửa tại pháp nhân đang làm việc (kể cả khi có Sửa ở pháp nhân khác) | Không hiện | — | 403, một dòng Bị từ chối | R06, R58, E57 |
| D13 | Đối tác Đã gộp | Bất kỳ | Không hiện (A1), dòng tệp không có nút "Sửa" | — | Câu E10 đối tác Đã gộp | R03, R37 |
| D14 | Bút toán hoặc đối tác, pháp nhân đang làm việc ngừng hoạt động | Bất kỳ | Không hiện | — | Câu E1 | R07, R32, R61 |
| D15 | Bất kỳ | Vai trò Quản trị (khóa cứng tắt), hoặc không ô nào của phân hệ | Không mở được trang | — | 403, một dòng Bị từ chối | R57, R59 |

## Đối chiếu từng câu của đặc tả

Nguồn viết tắt: UC = `finny-tai-lieu-ba/docs/r0-fin-21/05-dinh-kem-tep.md@9fdb4da`; QT = `finny-tai-lieu-ba/docs/r0-fin-21/quy-tac.md@9fdb4da`; TQ = `finny-tai-lieu-ba/docs/r0-fin-21/00-tong-quan.md@9fdb4da`, mục Yêu cầu chung; QUGD = `finny-tai-lieu-ba/docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da`; MSG = `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`, mục 7.1.

| # | Nguồn | Câu nguyên văn | Case |
| --- | --- | --- | --- |
| 1 | UC, Kích hoạt | Người dùng mở phần "Tệp đính kèm" ở trang chi tiết của một **chứng từ còn sửa được** hoặc của một đối tác chưa gộp. | H01, H03, E01 |
| 2 | UC, Kích hoạt | Người dùng có quyền "Sửa" ở **phân hệ** của **bản ghi** đó: FIN-13 với **bút toán**, FIN-03 với đối tác | H01, H03, R05, R06 |
| 3 | UC, Điều kiện trước | Pháp nhân của chứng từ đang hoạt động. | R07, R32 |
| 4 | UC, Điều kiện trước | Chứng từ đã ghi sổ thì cần thêm quyền "Sửa, hủy bút toán đã ghi sổ" | H02, R04, R55; vế "thêm": câu hỏi mở Q3 |
| 5 | UC, Kết quả | Tệp được lưu trong kho tệp, gắn với bản ghi, có **hạn lưu trữ** | H09, H23 |
| 6 | UC, Khi không thành công | Không lưu được tệp: không có tệp mới, không có liên kết, không có **dòng nhật ký** | R20, R51 |
| 7 | UC, bước 1 | Người dùng bấm "Thêm tệp", chọn một hoặc nhiều tệp từ máy | H04 |
| 8 | UC, bước 2 | Với mỗi tệp, người dùng chọn **loại hồ sơ** và nhập ghi chú nếu cần | H05, H09 |
| 9 | UC, bước 2 | Mỗi tệp có nút "Bỏ" để bỏ riêng tệp đó khỏi lượt. | H07 |
| 10 | UC, bước 2 | Bấm "Bỏ" thì hộp vẫn mở. | H07 |
| 11 | UC, bước 2 | Bỏ hết tệp thì như chưa chọn tệp (bước 3). | E03 |
| 12 | UC, bước 2 | Chứng từ đã ghi sổ thì người dùng nhập thêm ô Lý do, bắt buộc | H02, R12 |
| 13 | UC, bước 3 | Nút "Tải lên" chỉ bật khi đã chọn ít nhất một tệp. | E04, H04 |
| 14 | UC, bước 3 | Người dùng bấm "Tải lên", hoặc bấm "Hủy" để không tải. | H09, E04 |
| 15 | UC, bước 3 | Đã chọn tệp thì hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?" | H08 |
| 16 | UC, bước 4 | Hệ thống tính **mã kiểm tra tệp** của tệp và so với các tệp đã có | H09, H14 |
| 17 | UC, bước 5 | Hệ thống lưu nội dung tệp vào kho tệp, ghi thông tin tệp. | H09 |
| 18 | UC, bước 5 | Pháp nhân của tệp lấy theo pháp nhân của chứng từ. | H09 |
| 19 | UC, bước 5 | Tệp gắn đối tác thì không ghi pháp nhân | H12 |
| 20 | UC, bước 6 | Hệ thống **gắn tệp** với bản ghi, kèm loại hồ sơ và ghi chú | H09 |
| 21 | UC, bước 7 | Hệ thống tính hạn lưu trữ của tệp | H23, H24, H25 |
| 22 | UC, bước 8 | Hệ thống ghi nhật ký (...) và thêm tệp vào danh sách tệp của bản ghi. | H27, H09 |
| 23 | UC, bước 8 | Tất cả tệp tải được thì hệ thống hiện câu "Đã đính kèm {N} tệp", N là số tệp đã đính kèm. Ví dụ: "Đã đính kèm 1 tệp". | H09, H10 |
| 24 | UC, bước 8 | Lượt có tệp không tải được (quá 20 MB, trùng trong lượt) thì hiện câu "Đã đính kèm {N} tệp. {M} tệp không tải được", M là số tệp không tải được. Ví dụ: "Đã đính kèm 2 tệp. 1 tệp không tải được". | H13, R29; tệp nào được đếm vào M: câu hỏi mở Q4 |
| 25 | UC, bước 8 | Không tệp nào đính kèm được (N bằng 0) thì không hiện câu này, chỉ hiện câu lỗi của từng tệp | E14 |
| 26 | UC, biểu đồ | Hệ thống hỏi MSG-CHUNG-37, Vẫn rời đi thì đóng hộp, không tải tệp nào | H08 |
| 27 | UC, biểu đồ | Hệ thống báo tệp quá lớn, không tải tệp đó, các tệp khác cùng lượt đi tiếp | R15, H13 |
| 28 | UC, biểu đồ | Hệ thống báo chưa nhập Lý do, không tải, không gắn | R12 |
| 29 | UC, biểu đồ | Hệ thống chỉ giữ tệp đứng trước, báo E6 | R29 |
| 30 | UC, biểu đồ | Tệp không lưu, không gắn, không ghi nhật ký, các tệp khác cùng lượt đi tiếp | H17 |
| 31 | UC, biểu đồ | Hệ thống báo tệp đã được đính kèm, không gắn lần hai | R27 |
| 32 | UC, biểu đồ | Tệp chuyển thành tệp dùng chung | H18 |
| 33 | UC, biểu đồ | Hệ thống báo tải tệp không thành công, không gắn | R20 |
| 34 | UC, A1 | Chứng từ không còn sửa được, tức chứng từ ở kỳ đã khóa hoặc bút toán Đã hủy; hoặc bản ghi là đối tác Đã gộp: Nút "Thêm tệp" không hiện | R01, R02, R03 |
| 35 | UC, A1 | Riêng chứng từ có tệp "Không đọc được" thì vẫn gắn thêm được bản sao và biên bản bằng nút "Gắn bản sao" | Ngoài phạm vi, US-07 |
| 36 | UC, A1 | Người dùng không có quyền "Sửa, hủy bút toán đã ghi sổ" thì nút không hiện với bút toán đã ghi sổ. | R04 |
| 37 | UC, A1 | Kỳ đã khóa thì đầu danh sách tệp hiện dòng chữ xám theo Xem và tải tệp đính kèm, bước 1 | Ngoài phạm vi, US-07 |
| 38 | UC, A2 | Với từng tệp trùng, hệ thống hiện hộp thoại báo trùng. Ví dụ: "Tệp có nội dung giống tệp HD-0001234.pdf đã tải lên ngày 06/01/2027". | H14, E21 |
| 39 | UC, A2 | Hộp thoại có dòng "Đang gắn với:" kèm số chứng từ hoặc tên đối tác của các bản ghi đang gắn tệp đó mà người dùng có quyền "Xem". Ví dụ: "Đang gắn với: BT-2027-00012". (Bản `764e741` đổi ví dụ thành "Đang gắn với: PKT-2027-00012".) | H14, E27, E29 |
| 40 | UC, A2 | Người dùng không có quyền "Xem" bản ghi nào trong số đó thì không hiện dòng này. | E28 |
| 41 | UC, A2 | Người dùng chọn một trong ba nút | H15, H16, H17 |
| 42 | UC, A2 | Phím Esc như "Bỏ qua tệp này" | E20 |
| 43 | UC, A2 | "Dùng tệp đã có": bỏ qua bước 5, gắn tệp đã có vào bản ghi. | H15 |
| 44 | UC, A2 | Tệp đã có đang thuộc một pháp nhân, và bản ghi cần gắn là đối tác, thì tệp chuyển thành tệp dùng chung | H18 |
| 45 | UC, A2 | "Vẫn tải lên": tiếp tục bước 5. | H16 |
| 46 | UC, A2 | "Bỏ qua tệp này": tệp không được lưu, không được gắn, không sinh dòng nhật ký. Các tệp khác cùng lượt vẫn tải tiếp. | H17 |
| 47 | UC, A3 | Người dùng bấm "Sửa" ở dòng tệp. Ô Loại hồ sơ và ô Ghi chú của dòng thành ô nhập, có nút "Lưu" và "Hủy". | H19 |
| 48 | UC, A3 | Lưu xong hiện "Đã lưu thông tin tệp". | H20 |
| 49 | UC, A3 | Bấm "Hủy" thì giữ nguyên. | E35 |
| 50 | UC, A3 | Đã sửa mà bấm "Hủy" thì hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?" | E36 |
| 51 | UC, A3 | Chỉ làm được khi chứng từ còn sửa được | R01, R02, R43, R44 |
| 52 | UC, A3 | Đối tác Đã gộp thì dòng tệp không có nút "Sửa". | R03 |
| 53 | UC, A3 | Lúc bấm "Lưu", chứng từ không còn sửa được (kỳ vừa khóa, bút toán vừa Đã hủy) hoặc đối tác vừa Đã gộp thì không lưu, hiện E9. | R43, R44, R45 |
| 54 | UC, A3 | Pháp nhân đã đổi ở tab khác thì không lưu, hiện E3. | R46 |
| 55 | UC, A3 | Tệp do hệ thống gán loại hồ sơ ("Bản sao thay tệp hỏng", "Biên bản tệp hư hỏng") không có nút "Sửa" | R42 |
| 56 | UC, bảng trường 1 | Tệp bất kỳ, chọn được nhiều tệp một lần | H04, H10; tệp 0 byte: câu hỏi mở Q6 |
| 57 | UC, bảng trường 2 | Danh sách nạp sẵn ở Release 0, không ai sửa: Hóa đơn. Hợp đồng. Phụ lục hợp đồng. Biên bản. Sao kê ngân hàng. Ủy nhiệm chi. Vé, biên lai. Bảng kê. Bảng lương tổng hợp. Công văn. Giấy phép kinh doanh. Giấy tờ cá nhân. Khác. | H05, R18 |
| 58 | UC, bảng trường 2 | Hai loại "Bản sao thay tệp hỏng", "Biên bản tệp hư hỏng" chỉ hệ thống gán | H05, R18 |
| 59 | UC, bảng trường 2 | Chọn từ danh sách, tối đa 60 ký tự khi lưu; Bắt buộc: Không | H09, E37, E53 |
| 60 | UC, bảng trường 3 | Chọn loại hồ sơ "Bảng lương tổng hợp" thì ô này hiện chữ xám: "Chỉ gắn bảng lương tổng hợp, không gắn bảng có lương từng người" | H06 |
| 61 | UC, bảng trường 3 | Chữ nhiều dòng, tối đa 1.000 ký tự. | E05 |
| 62 | UC, bảng trường 3 | Dán quá dài thì cắt bớt và hiện MSG-CHUNG-20: "<Tên ô> tối đa <N> ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" | R08, R48 |
| 63 | UC, bảng trường 3 | Yêu cầu gửi thẳng quá dài thì hiện MSG-CHUNG-21: "<Tên ô> tối đa <N> ký tự. Hãy rút gọn" | R09 |
| 64 | UC, bảng trường 4 | Tên quá 255 ký tự thì hệ thống cắt phần tên trước đuôi, giữ nguyên đuôi, để cả tên dài đúng 255 ký tự. Ví dụ: tên 300 ký tự đuôi .pdf thành tên 255 ký tự vẫn kết thúc bằng .pdf. | E09, E10, E12 |
| 65 | UC, bảng trường 5 | Hệ thống tự nhận. Chữ, tối đa 100 ký tự. Ví dụ: PDF | E13 |
| 66 | UC, bảng trường 6 | Số byte khi lưu. Hiện KB hoặc MB, dấu phẩy thập phân. Ví dụ: 245 KB | E13 |
| 67 | UC, bảng trường 7 | Hệ thống tự tính khi tải lên, không hiện trên màn hình, không sửa được (...). Chuỗi đúng 64 ký tự | H09, R25 |
| 68 | UC, bảng trường 8 | Theo chứng từ. Trống là **Dùng chung** (...). Ví dụ: tệp gắn đối tác. | H09, H12 |
| 69 | UC, bảng trường 9 | Tệp **lưu trữ vĩnh viễn** hiện "Vĩnh viễn". | H24, H25 |
| 70 | UC, bảng trường 9 | Ngoại lệ: tệp của nguồn tiền, báo cáo tài chính năm đã nộp còn đang dùng thì để trống vì chưa tính hạn, chưa phải lưu trữ vĩnh viễn. | E54; phần tính hạn: ngoài phạm vi, US-09 |
| 71 | UC, bảng trường 10 | Hệ thống tự ghi. Người dùng, ngày giờ dd/mm/yyyy hh:mm | H09 |
| 72 | UC, bảng trường 11 | Chỉ có khi gắn vào chứng từ đã ghi sổ (...). Ghi vào dòng nhật ký. | H01, H02, H28 |
| 73 | UC, bảng trường 11 | Chữ nhiều dòng, tối đa 500 ký tự. Dán quá dài thì cắt bớt và hiện MSG-CHUNG-20. Yêu cầu gửi thẳng quá dài thì hiện MSG-CHUNG-21 | E06, R10, R11 |
| 74 | UC, bảng trường | Người dùng chỉ nhập các trường 1 đến 3 và trường 11. Các trường còn lại do hệ thống ghi. | R66 |
| 75 | UC, Quy tắc, Luôn đúng | Yêu cầu sửa nội dung, vị trí lưu hay mã kiểm tra của tệp gửi thẳng tới máy chủ, không qua nút trên màn hình, thì hệ thống từ chối, tệp giữ nguyên | R25 |
| 76 | UC, Theo tình huống 1 | Người dùng không có quyền "Sửa" ở phân hệ của bản ghi. Ví dụ: vai trò Người lập phiếu không có quyền "Sửa" trên FIN-03 mở một đối tác: Không có nút "Thêm tệp" | R06 |
| 77 | UC, Theo tình huống 2 | Bút toán vẫn Đã ghi sổ, mã kiểm tra bút toán không đổi. | H11 |
| 78 | UC, Theo tình huống 2 | Nhật ký có 2 dòng Thêm (tệp, liên kết tệp), dòng liên kết ghi lý do. | H28 |
| 79 | UC, Theo tình huống 2 | Không gửi tin. | H11 |
| 80 | UC, Theo tình huống 2 | Việc này có ở mục Sổ của báo cáo ngoại lệ hằng tháng | Ngoài phạm vi, US-14 |
| 81 | UC, Theo tình huống 3 | Tải một tệp vào chứng từ, trong khi tệp giống hệt chỉ đang gắn với chứng từ của pháp nhân khác: Không có cảnh báo tệp trùng | E23 |
| 82 | UC, E1 | Hệ thống không tải, không gắn, không đổi gì, hiện "Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" | R32, R33 |
| 83 | UC, E2 | Ví dụ: "Tệp HopDong-ThueVP-scan.pdf lớn hơn 20 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác". Hệ thống không tải tệp đó lên. Các tệp khác cùng lượt vẫn tải tiếp | R15, H13, R17 |
| 84 | UC, E3 | Hệ thống không tải, không gắn. Câu báo nêu pháp nhân đang chọn ở tab kia và pháp nhân cần chọn lại. Ví dụ: "Pháp nhân đang làm việc đã đổi sang Hoàn Long ở tab khác. Hãy chọn lại Mindra trên thanh trên cùng rồi thực hiện lại" | R34 |
| 85 | UC, E4 | Hiện "Chưa nhập Lý do. Hãy nhập Lý do" (...). Hệ thống không tải, không gắn | R12, R13, R14 |
| 86 | UC, E5 | Hiện "Tệp này đã được đính kèm. Hãy chọn tệp khác", không gắn lần thứ hai. | R27, R28 |
| 87 | UC, E5 | Tệp chỉ còn liên kết đã gỡ với bản ghi này thì gắn lại được, liên kết cũ giữ ở mục "Tệp đã gỡ" | E17 |
| 88 | UC, E6 | Hệ thống chỉ tải lên tệp đứng trước và hiện câu báo (...). Ví dụ: "Tệp IMG_0012.jpg và tệp IMG_0015.jpg có nội dung giống nhau. Hệ thống chỉ tải lên tệp IMG_0012.jpg" | R29, E30 |
| 89 | UC, E7 | Hiện "Tải tệp không thành công. Hãy thử lại" (...), không ghi thông tin tệp, không gắn | R20, R21, R22 |
| 90 | UC, E9 | Kỳ vừa khóa thì hiện "Kỳ 01/2027 đã khóa nên không sửa được thông tin tệp. Hãy nhờ Kế toán trưởng mở lại kỳ rồi sửa" | R43 |
| 91 | UC, E9 | Bút toán vừa Đã hủy thì hiện "Bút toán BT-2027-00012 đã hủy nên không sửa được thông tin tệp. Hãy lập lại bút toán đúng nếu cần sửa". | R44 |
| 92 | UC, E9 | Đối tác vừa Đã gộp thì hiện "Đối tác DT00131 đang ở trạng thái Đã gộp nên không sửa được thông tin tệp. Hãy làm việc này ở đối tác giữ lại DT00125" | R45 |
| 93 | UC, E10 | Kỳ vừa khóa thì hiện "Kỳ 01/2027 đã khóa nên không thêm tệp được. Hãy nhờ Kế toán trưởng mở lại kỳ rồi thêm tệp" | R35 |
| 94 | UC, E10 | Bút toán vừa Đã hủy thì hiện "Bút toán đã hủy nên không đổi được tệp đính kèm. Hãy lập lại bút toán đúng nếu cần đổi tệp". | R36 |
| 95 | UC, E10 | Đối tác vừa Đã gộp thì hiện "Đối tác DT00131 đang ở trạng thái Đã gộp nên không thêm tệp được. Hãy làm việc này ở đối tác giữ lại DT00125" | R37 |
| 96 | UC, cuối bảng lỗi | Nhiều điều kiện cùng sai: E1, E3, E10 chặn cả việc nên chỉ hiện một câu, xét theo thứ tự đó. | R38, R39, R40 |
| 97 | UC, cuối bảng lỗi | Lỗi ở từng ô (E2 ở ô tải tệp, E4 ở ô Lý do) hiện cùng lúc, mỗi ô một câu | R16 |
| 98 | UC, cuối bảng lỗi | Hộp báo trùng tệp (A2) chỉ hiện khi không còn lỗi ở ô nào. | R31; vế tệp quá 20 MB: câu hỏi mở Q7 |
| 99 | QT, Nhật ký của việc trên tệp | Tải tệp lên: Thêm, loại đối tượng Tệp đính kèm. | H27 |
| 100 | QT, Nhật ký của việc trên tệp | Gắn tệp: Thêm, loại đối tượng Liên kết tệp. Gắn vào chứng từ đã ghi sổ thì giá trị sau có thêm lý do gắn | H27, H28 |
| 101 | QT, Nhật ký của việc trên tệp | Sửa loại hồ sơ hoặc ghi chú: Sửa, loại đối tượng Liên kết tệp. | H20 |
| 102 | QT, Nhật ký của việc trên tệp | Xóa bản ghi chưa từng có số mà đang gắn tệp: mỗi liên kết bị xóa theo. (...) Mỗi liên kết có một dòng Xóa trên Liên kết tệp, cùng mã truy vết với dòng Xóa bản ghi. | R71 |
| 103 | QT, Nhật ký của việc trên tệp | Lịch sử thay đổi của một bản ghi hiện cả các dòng Liên kết tệp của bản ghi đó, với nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp". | Ngoài phạm vi, US-04, US-05 |
| 104 | QT, Tên, chỗ lưu và nội dung tệp | Mỗi **tệp đính kèm** bắt buộc có tên tệp và ứng với đúng một vị trí lưu trong **kho tệp**. Hai tệp đính kèm không dùng chung một vị trí lưu. | E18, H16 |
| 105 | QT, Tên, chỗ lưu và nội dung tệp | Nội dung tệp không bao giờ bị ghi đè. Sau khi tải lên, vị trí lưu, mã kiểm tra và dung lượng không sửa được. | R25, H20 |
| 106 | QT, Pháp nhân của tệp | Tệp dùng chung được dùng lại cho một chứng từ (...) thì vẫn là tệp dùng chung. | E22 |
| 107 | QT, Pháp nhân của tệp | Tệp của một pháp nhân được dùng lại cho một đối tác thì chuyển thành tệp dùng chung. Hệ thống ghi một dòng Sửa trên Tệp đính kèm, Pháp nhân đổi từ pháp nhân cũ thành Dùng chung. | H18 |
| 108 | QT, So mã kiểm tra tệp | Khi tải tệp lên chứng từ, hệ thống so mã kiểm tra tệp với hai nhóm tệp: tệp đã có của cùng pháp nhân, và tệp dùng chung. | H14, E23, E24; nhóm tệp được so: câu hỏi mở Q1 |
| 109 | QT, So mã kiểm tra tệp | Khi tải tệp lên đối tác, hệ thống so với tệp của tất cả pháp nhân người dùng giữ vai trò, và tệp dùng chung. | E25, E26 |
| 110 | QT, Tệp trùng thì cảnh báo | Trùng thì hệ thống cảnh báo, không chặn. | H16 |
| 111 | QT, Trùng trong cùng một lượt tải lên | Các tệp trong cùng một lượt tải lên cũng được so với nhau. Hai tệp giống hệt thì hệ thống chỉ lưu và gắn tệp đứng trước. | R29, E30 |
| 112 | QT, Phạm vi cảnh báo trùng | Cảnh báo trùng (...) chỉ dùng khi gắn tệp vào chứng từ, đối tác. Tệp của lượt nhập luôn lưu thành tệp mới | E88 |
| 113 | QT, Gắn nhiều với nhiều | Một **bản ghi được gắn tệp** gắn được nhiều tệp, và một tệp gắn được với nhiều bản ghi. | H10, H15 |
| 114 | QT, Gắn nhiều với nhiều | Tệp chỉ còn liên kết đã gỡ thì gắn lại được. Hệ thống tạo liên kết mới, liên kết đã gỡ giữ nguyên ở mục "Tệp đã gỡ". | E17 |
| 115 | QT, Gắn nhiều với nhiều | Mỗi lần gắn có thể ghi **loại hồ sơ** và ghi chú. Loại hồ sơ và ghi chú đều không bắt buộc. | H10, E37 |
| 116 | QT, Chứng từ đã ghi sổ ở kỳ chưa khóa | Lý do bắt buộc cho mỗi lần gắn thêm và mỗi lần gỡ. | R12, R14; vế gỡ: ngoài phạm vi, US-08 |
| 117 | QT, Kỳ đã khóa và bút toán Đã hủy | Chứng từ ở kỳ đã khóa thì không gắn thêm và không gỡ tệp. (...) Bút toán Đã hủy thì không gắn thêm, không gỡ tệp. | R01, R02, R35, R36 |
| 118 | QT, Đối tác | Với đối tác: gắn, sửa, gỡ tệp làm được bất kỳ lúc nào. Đối tác Đã gộp thì chỉ xem và tải, không gắn, sửa, gỡ. | H12, E01, R03, R37 |
| 119 | QT, Gỡ tệp | Gắn, gỡ, hủy liên kết tệp không đổi mã kiểm tra của bút toán và không mở sự cố. | H11 |
| 120 | QT, Nhãn Thiếu tệp | **Loại chứng từ** có bật "Cần đính kèm" mà chứng từ không có tệp đính kèm nào đang gắn thì hiện nhãn "Thiếu tệp". | H41 |
| 121 | QT, Quyền theo từng việc | **Đính kèm tệp**, sửa loại hồ sơ và ghi chú, gỡ tệp: cần quyền "Sửa" ở phân hệ của bản ghi được gắn tệp. Cụ thể là quyền "Sửa" trên FIN-13 với bút toán nháp, quyền "Sửa" trên FIN-03 với đối tác. | H01, H03, R54, R58 |
| 122 | QT, Quyền theo từng việc | Bút toán, chứng từ đã ghi sổ ở kỳ chưa khóa: gắn thêm, gỡ tệp cần quyền "Sửa, hủy bút toán đã ghi sổ" ở FIN-13, kèm lý do | H02, R55 |
| 123 | QT, Cách tính hạn | Tệp gắn với chứng từ: hạn lưu trữ = ngày kết thúc **năm tài chính** của chứng từ + **số năm lưu** của loại chứng từ. | H23, E39, E48, E49; chứng từ chưa có loại: câu hỏi mở Q2 |
| 124 | QT, Cách tính hạn | Số năm lưu bằng 0 thì hạn để trống, tức **lưu trữ vĩnh viễn**. Cột Hạn lưu trữ hiện "Vĩnh viễn". | H24 |
| 125 | QT, Cách tính hạn | Hạn tính lại khi ngày hạch toán, loại chứng từ hoặc số năm lưu đổi. | E42, E45, E46 |
| 126 | QT, Cách tính hạn | Ví dụ: ngày hạch toán đổi từ 20/12/2026 sang 05/01/2027 thì hạn tính theo năm tài chính 2027, nhưng không ngắn hơn hạn đang có | E42 |
| 127 | QT, Cách tính hạn | Tệp gắn với đối tác: hạn để trống, lưu trữ vĩnh viễn. | H25 |
| 128 | QT, Cách tính hạn | Tệp gắn với nhiều bản ghi: chỉ cần một bản ghi cho hạn để trống thì hạn của tệp để trống. Nếu không, hệ thống lấy ngày xa nhất | E40, E41, E50 |
| 129 | QT, Tệp đã gỡ khỏi tất cả bản ghi | Liên kết bị xóa vì bản ghi bị xóa (...) cũng tính là đã gỡ. | E51 |
| 130 | QT, Hạn không ngắn lại | Mỗi lần tính lại mà hạn mới sớm hơn hạn đang có thì hệ thống giữ hạn đang có. (...) Hạn đang để trống (lưu trữ vĩnh viễn) thì giữ để trống. | E43, E44, E47 |
| 131 | TQ, dòng 4, 7, 8, 9, 10, 11 | 4: tối đa 20 MB một tệp. 7: Tải tệp lên hiện thanh tiến độ của từng tệp. Riêng tệp đang tải lên dở thì không lưu, hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" kèm nút "Tải lại". 8: hộp báo trùng tệp là hộp chọn phương án: có ba nút, không có nút "Không". 9: Người làm sau thấy "Việc này vừa được người khác làm. Hãy tải lại trang", dữ liệu không đổi, không ghi dòng nhật ký lần hai. 10: nút mờ và đổi chữ thành "Đang xử lý…". 11: Ghi chú tệp 1.000 ký tự, các ô còn lại 500 ký tự | E07, R15; E16, R23 (tệp chưa gửi: câu hỏi mở Q5); H14, E20; E34, R41, R47; E15; E05, E06 |

## Test cases

### Nút "Thêm tệp" ở trang bút toán và trang đối tác

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Kích hoạt | Kế toán trưởng (FIN-13 Xem, Sửa) mở trang chi tiết một bút toán Nháp của Hoàn Long, bấm "Thêm tệp" | Phần "Tệp đính kèm" có nút "Thêm tệp"; hộp "Thêm tệp" mở, không có ô Lý do | PENDING | |
| H02 | QT-18 b | Kế toán trưởng có ô "Sửa, hủy bút toán đã ghi sổ" mở bút toán Đã ghi sổ ở kỳ chưa khóa, bấm "Thêm tệp" | Nút hiện; hộp có ô Lý do mang dấu bắt buộc | PENDING | |
| H03 | Kích hoạt | Người có FIN-03 Xem, Sửa mở trang chi tiết đối tác Đang dùng, bấm "Thêm tệp" | Trang có phần "Tệp đính kèm" với nút "Thêm tệp"; hộp mở, không có ô Lý do | PENDING | |
| E01 | QT-18 e | Như H03, đối tác Ngừng dùng (chưa gộp) | Nút "Thêm tệp" hiện, gắn được | PENDING | |
| E02 | QT-18 b | Như H02, bút toán Đã đảo ở kỳ chưa khóa | Nút hiện, hộp có ô Lý do bắt buộc (cột D4) | PENDING | |
| R01 | A1 | Kế toán trưởng đủ quyền mở bút toán Đã ghi sổ ở kỳ đã khóa | Không có nút "Thêm tệp"; dòng tệp không có nút "Sửa" | PENDING | |
| R02 | A1 | Kế toán trưởng mở bút toán Đã hủy | Không có nút "Thêm tệp"; dòng tệp không có nút "Sửa" | PENDING | |
| R03 | A1 | Người có FIN-03 Sửa mở đối tác Đã gộp đang có tệp | Không có nút "Thêm tệp"; dòng tệp không có nút "Sửa" | PENDING | |
| R04 | A1 | Người có FIN-13 Xem, Sửa nhưng không có ô "Sửa, hủy bút toán đã ghi sổ" mở bút toán Đã ghi sổ ở kỳ chưa khóa | Không có nút "Thêm tệp" | PENDING | |
| R05 | Quyền | Kế toán chỉ có FIN-13 Xem mở bút toán Nháp | Không có nút "Thêm tệp", không có nút "Sửa" ở dòng tệp | PENDING | |
| R06 | Quyền | Người có FIN-03 Xem, không có Sửa (vai trò Người lập phiếu) mở đối tác Đang dùng | Phần "Tệp đính kèm" hiện, không có nút "Thêm tệp", không có nút "Sửa" | PENDING | |
| R07 | Quyền | Mindra đang ngừng hoạt động; Kế toán trưởng làm việc tại Mindra mở bút toán Nháp của Mindra, rồi mở một đối tác | Cả hai trang không có nút "Thêm tệp" và nút "Sửa" ở dòng tệp | PENDING | |

### Hộp "Thêm tệp": chọn tệp, loại hồ sơ, ghi chú, lý do

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H04 | 1 | Ở hộp "Thêm tệp", chọn một lần ba tệp: .pdf, .xlsx, .jpg | Ba dòng tệp theo thứ tự chọn, mỗi dòng có tên tệp, ô Loại hồ sơ trống, ô Ghi chú trống, nút "Bỏ"; nút "Tải lên" bật | PENDING | |
| H05 | 2 | Mở ô Loại hồ sơ của một tệp | Đúng 13 giá trị theo thứ tự của bảng trường 2; không có "Bản sao thay tệp hỏng", "Biên bản tệp hư hỏng" | PENDING | |
| H06 | 2 | Chọn loại hồ sơ "Bảng lương tổng hợp", rồi đổi sang "Hóa đơn" | Ô Ghi chú của tệp đó hiện chữ xám của bảng trường 3; đổi loại thì chữ xám mất | PENDING | |
| H07 | 2 | Đã chọn ba tệp, đã nhập loại hồ sơ và ghi chú cho cả ba; bấm "Bỏ" ở tệp thứ hai | Hộp vẫn mở, còn hai tệp, loại hồ sơ và ghi chú của hai tệp kia giữ nguyên | PENDING | |
| H08 | 3 | Đã chọn một tệp, bấm "Hủy"; lần một chọn "Ở lại", lần hai chọn "Vẫn rời đi" | Hỏi câu MSG-CHUNG-37 với hai nút; "Ở lại": hộp còn nguyên tệp; "Vẫn rời đi": hộp đóng, không tệp nào được lưu, không có dòng nhật ký | PENDING | |
| E03 | 2 | Chọn hai tệp rồi bấm "Bỏ" ở cả hai, bấm "Hủy" | Nút "Tải lên" mờ; "Hủy" đóng hộp ngay, không hỏi | PENDING | |
| E04 | 3 | Mở hộp, chưa chọn tệp nào, bấm "Hủy" | Nút "Tải lên" mờ; hộp đóng ngay, không hỏi | PENDING | |
| E05 | Bảng trường 3 | Gõ ghi chú đúng 1.000 ký tự gồm hai dòng, tải lên | Lưu đủ 1.000 ký tự, giữ chỗ xuống dòng | PENDING | |
| E06 | Bảng trường 11 | Bút toán đã ghi sổ: gõ Lý do đúng 500 ký tự, tải lên | Gắn được, lý do lưu đủ 500 ký tự | PENDING | |
| E07 | E2 | Chọn tệp đúng 20 MB (20.971.520 byte), tải lên | Tải và gắn được | PENDING | |
| E08 | Bảng trường 1 | Chọn tệp A, bấm "Bỏ", chọn lại đúng tệp A | Tệp A có lại trong danh sách, ô loại hồ sơ và ghi chú trống | PENDING | |
| E09 | Bảng trường 4 | Tải tệp có tên 300 ký tự, đuôi .pdf | Tên lưu dài đúng 255 ký tự và kết thúc bằng .pdf | PENDING | |
| E10 | Bảng trường 4 | Tải tệp có tên đúng 255 ký tự | Tên lưu nguyên vẹn | PENDING | |
| E11 | Bảng trường 4 | Tải tệp tên "Hợp đồng thuê VP – tháng 1 😀.pdf" | Tên lưu và hiện lại đúng từng ký tự | PENDING | |
| E12 | Bảng trường 4 | Tải tệp có tên 300 ký tự, không có đuôi | Tên lưu dài đúng 255 ký tự | PENDING | |
| E13 | Bảng trường 5, 6 | Chọn tệp PDF 250.880 byte và tệp ảnh 1.572.864 byte | Dòng tệp hiện "245 KB" và "1,5 MB"; sau khi tải, loại tệp lưu là PDF, dung lượng lưu bằng số byte | PENDING | |
| R08 | Bảng trường 3 | Dán 1.001 ký tự vào ô Ghi chú | Ô còn 1.000 ký tự; dưới ô hiện câu MSG-CHUNG-20 với tên ô Ghi chú và số 1.000 | PENDING | |
| R09 | Bảng trường 3 | Gửi thẳng route gắn tệp với ghi chú 1.001 ký tự | 400 với mã lỗi riêng của ghi chú quá dài, câu MSG-CHUNG-21; không có tệp, liên kết, dòng nhật ký | PENDING | |
| R10 | Bảng trường 11 | Dán 501 ký tự vào ô Lý do | Ô còn 500 ký tự; dưới ô hiện câu MSG-CHUNG-20 với tên ô Lý do và số 500 | PENDING | |
| R11 | Bảng trường 11 | Gửi thẳng route gắn tệp vào bút toán đã ghi sổ với lý do 501 ký tự | 400 với mã lỗi riêng của lý do quá dài, câu MSG-CHUNG-21; không ghi gì | PENDING | |
| R12 | E4 | Bút toán đã ghi sổ: chọn một tệp, để trống Lý do, bấm "Tải lên" | Câu E4 dưới ô Lý do; không tệp nào được gửi, hộp giữ tệp và dữ liệu đã nhập | PENDING | |
| R13 | E4 | Như R12, Lý do chỉ gồm khoảng trắng | Như R12 | PENDING | |
| R14 | E4 | Gửi thẳng route gắn tệp vào bút toán đã ghi sổ, không có lý do | Bị từ chối với mã `ATTACHMENT_REASON_REQUIRED`; không có tệp, liên kết, dòng nhật ký | PENDING | |
| R15 | E2 | Chọn tệp 20 MB cộng 1 byte cùng một tệp hợp lệ, bấm "Tải lên" | Câu E2 nêu tên tệp, dưới ô tải tệp; tệp đó không được gửi; tệp hợp lệ được gắn | PENDING | |
| R16 | Thứ tự xét | Bút toán đã ghi sổ: một tệp quá 20 MB, Lý do trống, bấm "Tải lên" | Câu E2 và câu E4 hiện cùng lúc, mỗi ô một câu; không tệp nào được gửi | PENDING | |
| R17 | E2 | Gửi thẳng route gắn tệp một tệp lớn hơn 20 MB | 413 `UPLOAD_FILE_TOO_LARGE`; không ghi gì | PENDING | |
| R18 | Bảng trường 2 | Gửi thẳng route gắn tệp với loại hồ sơ ngoài danh sách; lần hai với "Bản sao thay tệp hỏng" | Cả hai lần 400; không ghi gì | PENDING | |
| R19 | UI | Tải tệp tên `<img src=x onerror=alert(1)>.pdf` và tệp tên `..%2F..%2Fa.pdf` | Tên hiện nguyên văn ở hộp, danh sách, câu báo, không chạy thành mã; vị trí lưu trong kho không lấy từ tên tệp | PENDING | |

### Tải lên và gắn tệp

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H09 | Chính | Bút toán Nháp của Hoàn Long: chọn HD-0001234.pdf, loại "Hóa đơn", ghi chú "Hóa đơn thuê văn phòng tháng 1", bấm "Tải lên" | Hộp đóng, ở lại trang, góc màn hình hiện câu của bước 8 với N bằng 1 trong 5 giây; tệp có trong danh sách; `stored_files` có tên, loại tệp, số byte, mã kiểm tra 64 ký tự, pháp nhân Hoàn Long, người tải, thời điểm tải; liên kết có loại hồ sơ và ghi chú | PENDING | |
| H10 | Chính | Chọn ba tệp hợp lệ, một tệp không chọn loại hồ sơ và không ghi chú, bấm "Tải lên" | Câu của bước 8 với N bằng 3; ba tệp trong danh sách; mỗi tệp có thanh tiến độ riêng khi đang tải | PENDING | |
| H11 | QT-18 b | Bút toán Đã ghi sổ ở kỳ chưa khóa: chọn PhuLuc-01-ThueVP.pdf, Lý do "Bổ sung phụ lục hợp đồng thuê", bấm "Tải lên" | Gắn được; bút toán vẫn Đã ghi sổ; mã kiểm tra bút toán không đổi; lý do lưu ở liên kết; không có tin nào vào hàng đợi gửi; không mở sự cố | PENDING | |
| H12 | Chính | Đối tác DT00125: chọn tệp, loại "Giấy phép kinh doanh", bấm "Tải lên" | Gắn được; tệp không ghi pháp nhân (Dùng chung); người làm việc tại Mindra mở đối tác thấy tệp | PENDING | |
| H13 | 8 | Lượt ba tệp, một tệp quá 20 MB | Câu của bước 8 dạng có M: N bằng 2, M bằng 1; kèm câu E2 của tệp lỗi | PENDING | |
| E14 | 8 | Lượt chỉ có một tệp quá 20 MB | Không hiện câu "Đã đính kèm"; chỉ có câu E2; hộp vẫn mở | PENDING | |
| E15 | Yêu cầu chung 10 | Bấm "Tải lên" hai lần liền khi máy chủ trả lời chậm | Sau lần bấm đầu nút mờ, chữ thành "Đang xử lý…" tới khi có kết quả; mỗi tệp chỉ được gắn một lần | PENDING | |
| E16 | Yêu cầu chung 7 | Mạng chậm (giới hạn băng thông), tải hai tệp 10 MB | Mỗi tệp có thanh tiến độ riêng tăng dần; tệp xong trước báo xong trước | PENDING | |
| E17 | QT-17 | Bút toán đã có số từng gỡ tệp A (liên kết đã gỡ còn giữ); tải lại tệp A, chọn "Dùng tệp đã có" | Tạo liên kết mới tới tệp A; liên kết đã gỡ giữ nguyên, không bị sửa | PENDING | |
| E18 | QT-14 | Tải hai tệp cùng tên, khác nội dung, vào cùng một bút toán | Hai tệp, hai vị trí lưu khác nhau, cả hai trong danh sách | PENDING | |
| E19 | UI | Lượt 20 tệp, mỗi tệp 20 MB, trên mạng nội bộ | Cả 20 tệp được gắn; mỗi tệp xong trong 120 giây; trong lúc đó người khác vẫn mở và lưu được bút toán khác | PENDING | |
| R20 | E7 | Kho lưu trả lỗi cho tệp thứ hai của lượt hai tệp | Câu E7 cho tệp đó; không có dòng `stored_files`, liên kết, dòng nhật ký của tệp đó; tệp thứ nhất được gắn; câu của bước 8 với N bằng 1, M bằng 1 | PENDING | |
| R21 | E7 | Kho lưu không trả lời trong thời gian chờ | Câu E7; không ghi gì; hệ thống không tự gửi lại | PENDING | |
| R22 | E7 | Kho lưu nhận tệp nhưng giao dịch database hỏng ngay sau đó | Câu E7; nội dung vừa lưu bị xóa khỏi kho; không có dòng nào | PENDING | |
| R23 | Yêu cầu chung 7 | Lượt ba tệp, ngắt mạng khi tệp thứ hai đang tải | Tệp thứ nhất giữ là đã gắn; tệp thứ hai không được lưu; hiện câu MSG-CHUNG-35 kèm nút "Tải lại"; bấm "Tải lại" mở lại ô chọn tệp trống, không tự gửi lại tệp | PENDING | |
| R24 | UI | Bấm "Tải lên" khi máy chủ chậm, bấm "Hủy", "Vẫn rời đi", mở hộp "Thêm tệp" lần nữa và chọn tệp khác; lúc đó lần gửi đầu trả lời | Hộp đang mở không bị đóng, tệp đang chọn còn nguyên; kết quả của lần gửi đầu chỉ hiện thành câu báo | PENDING | |
| R25 | Luôn đúng | Gửi thẳng yêu cầu đổi vị trí lưu, mã kiểm tra, dung lượng hoặc nội dung của một tệp đã có (thêm trường vào route sửa thông tin tệp; gọi PUT, PATCH lên tệp) | Bị từ chối (400 hoặc 404); dòng `stored_files` và nội dung trong kho không đổi | PENDING | |
| R26 | UI | Lượt 21 tệp gửi trong một phút (vượt giới hạn 20 lần tải mỗi phút đang có) | Theo quyết định kỹ thuật 7 ở plan.md: 20 tệp đầu được gắn, tệp thứ 21 hiện câu E7, không ghi gì cho tệp đó | PENDING | |

### Tệp trùng nội dung

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H14 | A2 | Bút toán của Hoàn Long: tải tệp có nội dung giống HD-0001234.pdf đang gắn bút toán BT-2027-00012 của Hoàn Long | Hộp báo trùng: câu mẫu của A2 với tên tệp đã có và ngày tải dạng dd/mm/yyyy; dòng "Đang gắn với:" kèm số chứng từ của bút toán (bản `764e741` nêu ví dụ PKT-2027-00012); ba nút "Dùng tệp đã có", "Vẫn tải lên", "Bỏ qua tệp này"; không có nút "Không" | PENDING | |
| H15 | A2 | Ở hộp H14 chọn "Dùng tệp đã có" | Không có dòng `stored_files` mới, không lưu nội dung mới; liên kết mới tới tệp đã có, mang loại hồ sơ và ghi chú vừa nhập; nhật ký có một dòng Thêm trên Liên kết tệp, không có dòng Thêm trên Tệp đính kèm; câu của bước 8 với N bằng 1 | PENDING | |
| H16 | A2 | Ở hộp H14 chọn "Vẫn tải lên" | Tệp mới có id và vị trí lưu riêng, được gắn; nhật ký có hai dòng Thêm | PENDING | |
| H17 | A2 | Lượt hai tệp, tệp đầu trùng tệp đã có; ở hộp báo trùng chọn "Bỏ qua tệp này" | Tệp đầu không được lưu, không gắn, không có dòng nhật ký; tệp thứ hai được gắn | PENDING | |
| H18 | A2, QT-15 | Đối tác: tải tệp trùng tệp của Hoàn Long đang gắn một bút toán của Hoàn Long; chọn "Dùng tệp đã có" | Tệp thành Dùng chung (pháp nhân để trống), vẫn gắn bút toán cũ; nhật ký có một dòng Sửa trên Tệp đính kèm, Pháp nhân từ Hoàn Long thành Dùng chung, và một dòng Thêm trên Liên kết tệp, cùng mã truy vết | PENDING | |
| E20 | A2 | Ở hộp báo trùng bấm Esc | Như "Bỏ qua tệp này": tệp không lưu, không gắn | PENDING | |
| E21 | A2 | Lượt ba tệp, hai tệp trùng hai tệp đã có; chọn "Dùng tệp đã có" cho tệp thứ nhất, "Vẫn tải lên" cho tệp thứ hai | Hộp báo trùng hiện lần lượt cho từng tệp trùng, nêu đúng tên tệp đang hỏi; kết quả đúng theo từng lựa chọn; câu của bước 8 với N bằng 3 | PENDING | |
| E22 | QT-15 | Bút toán của Hoàn Long: tải tệp trùng một tệp Dùng chung đang gắn đối tác; chọn "Dùng tệp đã có" | Tệp vẫn Dùng chung; không có dòng Sửa trên Tệp đính kèm | PENDING | |
| E23 | QT-16 | Bút toán của Hoàn Long: tải tệp có nội dung giống tệp chỉ gắn chứng từ của Mindra | Không có hộp báo trùng; tệp lưu thành tệp mới của Hoàn Long | PENDING | |
| E24 | QT-16 | Bút toán của Hoàn Long: tải tệp trùng một tệp Dùng chung | Có hộp báo trùng | PENDING | |
| E25 | QT-16 | Đối tác: người giữ vai trò ở Hoàn Long và Mindra, làm việc tại Hoàn Long, tải tệp trùng tệp của Mindra | Có hộp báo trùng | PENDING | |
| E26 | QT-16 | Đối tác: người chỉ giữ vai trò ở Hoàn Long tải tệp trùng tệp chỉ có ở Mindra | Không có hộp báo trùng; tệp lưu thành tệp mới | PENDING | |
| E27 | A2 | Tệp đã có đang gắn hai bút toán, người dùng chỉ có quyền Xem một bút toán | Dòng "Đang gắn với:" chỉ nêu số chứng từ của bút toán người dùng được xem | PENDING | |
| E28 | A2 | Tệp đã có không còn gắn bản ghi nào người dùng được xem | Hộp báo trùng không có dòng "Đang gắn với:" | PENDING | |
| E29 | A2 | Tệp đã có đang gắn đối tác DT00125 | Dòng "Đang gắn với:" hiện tên đối tác | PENDING | |
| E30 | E6 | Lượt có ba tệp giống hệt nhau | Chỉ tệp đứng đầu được tải và gắn; mỗi tệp sau có một câu E6 | PENDING | |
| E31 | A2 | Nội dung trùng hai tệp đã có, tải lên ở hai ngày khác nhau | Hộp nêu tệp tải lên sớm nhất (hành vi đang có) | PENDING | |
| R27 | E5 | Tải tệp trùng tệp đang gắn chính bút toán này; chọn "Dùng tệp đã có" | Câu E5; không có liên kết thứ hai, không có dòng nhật ký | PENDING | |
| R28 | E5 | Hai yêu cầu "Dùng tệp đã có" cùng tệp, cùng đối tác, gửi cùng lúc | Đúng một liên kết và một dòng nhật ký; yêu cầu còn lại nhận câu E5 | PENDING | |
| R29 | E6 | Lượt có IMG_0012.jpg và IMG_0015.jpg giống hệt, IMG_0012.jpg đứng trước | Chỉ IMG_0012.jpg được tải và gắn; câu E6 nêu hai tên; câu của bước 8 với N bằng 1, M bằng 1 | PENDING | |
| R30 | Quyền | Gửi thẳng route dùng tệp đã có với id của: tệp của pháp nhân khác; tệp Excel nhập bù bảng lương; tệp người khác vừa tải cho biểu mẫu chưa lưu | Cả ba lần bị từ chối với mã `ATTACHMENT_FILE_NOT_ALLOWED`; không có liên kết, không có dòng nhật ký ngoài dòng của lời từ chối nếu có | PENDING | |
| R31 | Thứ tự xét | Bút toán đã ghi sổ: tệp trùng tệp đã có, Lý do trống, bấm "Tải lên" | Chỉ có câu E4; hộp báo trùng không hiện cho tới khi đã nhập Lý do và bấm lại | PENDING | |

### Chặn cả việc lúc bấm "Tải lên"

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| E32 | Yêu cầu chung 9 | Bút toán đã ghi sổ: lệnh khóa kỳ và lệnh gắn tệp gửi cùng lúc (test e2e) | Hoặc tệp gắn xong trước rồi kỳ khóa, hoặc kỳ khóa và lệnh gắn nhận câu E10 kỳ đã khóa; không có liên kết nào mang thời điểm gắn sau thời điểm khóa | PENDING | |
| E33 | Yêu cầu chung 9 | Đối tác: lệnh gộp đối tác và lệnh gắn tệp gửi cùng lúc (test e2e) | Hoặc gắn xong trước rồi gộp, hoặc gộp xong và lệnh gắn nhận câu E10 đối tác; không có liên kết nào tạo sau khi đối tác Đã gộp | PENDING | |
| E34 | Yêu cầu chung 9 | Hai người mở cùng một bút toán đã ghi sổ, cùng thêm tệp từ cùng phiên bản của bút toán, gửi cùng lúc (test e2e) | Một người gắn được; người kia nhận câu MSG-CHUNG-04, không có tệp, liên kết, dòng nhật ký của lần hai | PENDING | |
| R32 | E1 | Hộp "Thêm tệp" đang mở ở bút toán của Mindra; Quản trị viên cho Mindra ngừng hoạt động; bấm "Tải lên" | Câu E1 nêu tên Mindra; không tải, không gắn, không có dòng nhật ký của việc gắn | PENDING | |
| R33 | E1 | Pháp nhân đang làm việc ngừng hoạt động; gửi thẳng route sửa thông tin tệp | Câu E1; loại hồ sơ và ghi chú không đổi | PENDING | |
| R34 | E3 | Tab A mở hộp ở bút toán của Mindra; ở tab B đổi pháp nhân đang làm việc sang Hoàn Long; tab A bấm "Tải lên" | Câu E3 nêu Hoàn Long và Mindra; 409 `WORKING_COMPANY_CHANGED`; không ghi gì | PENDING | |
| R35 | E10 | Hộp đang mở ở bút toán đã ghi sổ kỳ 01/2027; người khác khóa kỳ; bấm "Tải lên" | Câu E10 kỳ đã khóa, nêu 01/2027; không ghi gì | PENDING | |
| R36 | E10 | Hộp đang mở; người khác hủy bút toán; bấm "Tải lên" | Câu E10 bút toán đã hủy; không ghi gì | PENDING | |
| R37 | E10 | Hộp đang mở ở đối tác DT00131; người khác gộp DT00131 vào DT00125; bấm "Tải lên" | Câu E10 đối tác, nêu DT00131 và DT00125; không ghi gì | PENDING | |
| R38 | Thứ tự xét | Cùng lúc: pháp nhân ngừng hoạt động, pháp nhân đã đổi ở tab khác, kỳ đã khóa; bấm "Tải lên" | Chỉ một câu, câu E1 | PENDING | |
| R39 | Thứ tự xét | Cùng lúc: pháp nhân đã đổi ở tab khác và kỳ đã khóa; bấm "Tải lên" | Chỉ một câu, câu E3 | PENDING | |
| R40 | Thứ tự xét | Kỳ vừa khóa, Lý do trống, có một tệp quá 20 MB; bấm "Tải lên" | Chỉ một câu, câu E10 kỳ đã khóa | PENDING | |
| R41 | Yêu cầu chung 9 | Hộp đang mở ở bút toán nháp; người khác sửa và lưu bút toán; bấm "Tải lên" | Câu MSG-CHUNG-04; không có tệp, liên kết, dòng nhật ký | PENDING | |

### Sửa thông tin tệp (A3)

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H19 | A3 | Bút toán Nháp có một tệp loại "Hóa đơn"; bấm "Sửa" ở dòng tệp | Ô Loại hồ sơ và ô Ghi chú của dòng thành ô nhập mang giá trị đang có; có nút "Lưu" và "Hủy" | PENDING | |
| H20 | A3 | Đổi loại sang "Hợp đồng", đổi ghi chú, bấm "Lưu" | Hiện câu của A3; dòng hiện giá trị mới; nhật ký có đúng một dòng Sửa trên Liên kết tệp với giá trị trước và sau; dòng `stored_files` không đổi | PENDING | |
| H21 | A3 | Đối tác chưa gộp: sửa loại hồ sơ và ghi chú của một tệp, bấm "Lưu" | Như H20; dòng nhật ký thuộc phân hệ FIN-03, pháp nhân Dùng chung | PENDING | |
| H22 | A3 | Bút toán Đã ghi sổ ở kỳ chưa khóa, người có ô "Sửa, hủy bút toán đã ghi sổ": sửa ghi chú, bấm "Lưu" | Lưu được, không hỏi Lý do; mã kiểm tra bút toán không đổi | PENDING | |
| E35 | A3 | Bấm "Sửa", không đổi gì, bấm "Hủy" | Dòng về dạng xem ngay, không hỏi | PENDING | |
| E36 | A3 | Bấm "Sửa", đổi ghi chú, bấm "Hủy"; lần một "Ở lại", lần hai "Vẫn rời đi" | Hỏi câu MSG-CHUNG-37; "Ở lại": ô còn giá trị đang gõ; "Vẫn rời đi": dòng về giá trị cũ, không có dòng nhật ký | PENDING | |
| E37 | A3 | Xóa loại hồ sơ và ghi chú về trống, bấm "Lưu" | Lưu được; dòng hiện hai ô trống | PENDING | |
| E38 | A3 | Đang sửa một dòng tệp; trang đọc lại nền thấy người khác vừa sửa dòng đó; bấm "Lưu" | Lệnh lưu mang phiên bản lúc bấm "Sửa"; máy chủ từ chối, câu MSG-CHUNG-04; giá trị của người kia không bị ghi đè | PENDING | |
| R42 | A3 | Bút toán có tệp mang loại "Bản sao thay tệp hỏng" (dựng thẳng trong database); mở trang, rồi gửi thẳng route sửa thông tin tệp cho tệp đó | Dòng tệp không có nút "Sửa"; lời gọi bị từ chối, không đổi gì | PENDING | |
| R43 | E9 | Đang sửa dòng tệp của bút toán đã ghi sổ kỳ 01/2027; người khác khóa kỳ; bấm "Lưu" | Câu E9 kỳ đã khóa, nêu 01/2027; không lưu, không có dòng nhật ký | PENDING | |
| R44 | E9 | Đang sửa dòng tệp của bút toán BT-2027-00012; người khác hủy bút toán; bấm "Lưu" | Câu E9 bút toán đã hủy, nêu số bút toán; không lưu | PENDING | |
| R45 | E9 | Đang sửa dòng tệp của đối tác DT00131; người khác gộp vào DT00125; bấm "Lưu" | Câu E9 đối tác, nêu DT00131 và DT00125; không lưu | PENDING | |
| R46 | E3 | Đang sửa dòng tệp ở tab A; tab B đổi pháp nhân đang làm việc; tab A bấm "Lưu" | Câu E3; không lưu | PENDING | |
| R47 | Yêu cầu chung 9 | Hai người cùng sửa một dòng tệp từ cùng phiên bản, gửi cùng lúc (test e2e) | Một người lưu được; người kia nhận câu MSG-CHUNG-04; đúng một dòng Sửa trong nhật ký | PENDING | |
| R48 | Bảng trường 3 | Ở ô Ghi chú của dòng đang sửa, dán 1.001 ký tự | Ô còn 1.000 ký tự, dưới ô hiện câu MSG-CHUNG-20 | PENDING | |
| R49 | Yêu cầu chung 9 | Đang sửa dòng tệp; người khác gỡ tệp đó; bấm "Lưu" | Câu MSG-CHUNG-04; không có dòng nhật ký; danh sách đọc lại không còn tệp đó | PENDING | |
| R50 | UI | Đang sửa dòng tệp, ngắt mạng, bấm "Lưu" | Câu MSG-CHUNG-34; ô vẫn giữ giá trị đang gõ; có mạng lại bấm "Lưu" thì lưu được một lần | PENDING | |

### Hạn lưu trữ

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H23 | QT-22 a | Gắn tệp vào bút toán thuộc năm tài chính 2027 (kết thúc 31/12/2027), loại chứng từ lưu 10 năm | Hạn lưu trữ của tệp là 31/12/2037 | PENDING | |
| H24 | QT-22 b | Gắn tệp vào bút toán có loại chứng từ lưu Vĩnh viễn (số năm lưu 0) | Hạn để trống, trạng thái lưu trữ vĩnh viễn; nơi hiện hạn ghi "Vĩnh viễn" | PENDING | |
| H25 | QT-22 c | Gắn tệp vào đối tác | Hạn để trống, lưu trữ vĩnh viễn | PENDING | |
| H26 | Dữ liệu cũ | Database có tệp gắn bút toán từ trước story (chưa có hạn); chạy bước điền hạn hai lần | Lần một: mỗi tệp có hạn đúng công thức của H23, H24, E40; lần hai: không dòng nào đổi | PENDING | |
| E39 | QT-22 a | Như H23, loại chứng từ lưu 5 năm | Hạn 31/12/2032 | PENDING | |
| E40 | QT-22 c | Một tệp gắn hai bút toán: năm 2027 lưu 5 năm và năm 2028 lưu 10 năm | Hạn là ngày xa nhất, 31/12/2038 | PENDING | |
| E41 | QT-22 c | Một tệp gắn một bút toán năm 2027 lưu 10 năm và một đối tác | Hạn để trống, lưu trữ vĩnh viễn | PENDING | |
| E42 | QT-22 a | Bút toán lưu 10 năm có tệp; sửa ngày hạch toán từ 20/12/2026 sang 05/01/2027 | Hạn từ 31/12/2036 thành 31/12/2037 | PENDING | |
| E43 | QT-22 f | Bút toán lưu 10 năm có tệp; sửa ngày hạch toán từ 05/01/2027 về 20/12/2026 | Hạn giữ 31/12/2037 | PENDING | |
| E44 | QT-22 f | Bút toán có tệp; đổi loại chứng từ từ loại lưu 10 năm sang loại lưu 5 năm | Hạn giữ nguyên | PENDING | |
| E45 | QT-22 a | Bút toán có tệp; đổi loại chứng từ từ loại lưu 5 năm sang loại lưu 10 năm | Hạn dài thêm 5 năm | PENDING | |
| E46 | QT-22 a | Ở FIN-02 đổi số năm lưu của một loại chứng từ từ 5 lên 10 năm, loại này có 1.000 bút toán có tệp; rồi đổi về 5 năm | Lần một: hạn của mọi tệp gắn bút toán loại đó dài thêm, lệnh lưu xong trong 5 giây; lần hai: không hạn nào ngắn lại | PENDING | |
| E47 | QT-22 f | Tệp đang lưu trữ vĩnh viễn (gắn bút toán loại Vĩnh viễn); đổi loại chứng từ sang loại lưu 10 năm | Hạn vẫn để trống, lưu trữ vĩnh viễn | PENDING | |
| E48 | QT-22 a | Bút toán thuộc năm tài chính 01/04/2027 đến 31/03/2028, lưu 10 năm | Hạn 31/03/2038 | PENDING | |
| E49 | QT-22 a | Bút toán thuộc năm tài chính kết thúc 29/02/2028, lưu 5 năm | Hạn 28/02/2033 | PENDING | |
| E50 | QT-22 c | Hai yêu cầu "Dùng tệp đã có" gắn cùng một tệp vào hai bút toán có hạn khác nhau, gửi cùng lúc (test e2e) | Hạn của tệp là ngày xa nhất của hai bút toán | PENDING | |
| E51 | QT-22 d | Tệp chỉ gắn một bút toán Nháp, hạn 31/12/2037; xóa bút toán Nháp | Tệp còn trong kho, hạn giữ 31/12/2037 | PENDING | |
| E52 | Dữ liệu cũ | Sau khi chạy migration, bản backend ngay trước gắn một tệp vào bút toán đã ghi sổ qua route đang có | Lời gọi thành công; tệp chưa có hạn; lần chạy kế tiếp của bước điền tính hạn cho tệp đó | PENDING | |
| E53 | Dữ liệu cũ | Liên kết tạo trước story có loại hồ sơ là chữ tự do ngoài 13 giá trị | Dòng tệp hiện nguyên chữ đã lưu; bấm "Sửa", chọn một loại trong danh sách, "Lưu": lưu được | PENDING | |
| E54 | Dữ liệu cũ | Chạy bước điền hạn trên database có tệp của nguồn tiền đang dùng và tệp của năm tài chính | Các tệp đó vẫn ở trạng thái chưa tính hạn, không thành lưu trữ vĩnh viễn | PENDING | |

### Nhật ký

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H27 | QT-35 | Gắn một tệp mới vào bút toán Nháp của Hoàn Long, rồi đọc `audit_logs` | Đúng hai dòng mới: Thêm trên Tệp đính kèm và Thêm trên Liên kết tệp; cùng mã truy vết; phân hệ FIN-13; pháp nhân Hoàn Long; ghi trong cùng giao dịch với việc gắn | PENDING | |
| H28 | QT-35 | Gắn một tệp vào bút toán Đã ghi sổ với lý do | Giá trị sau của dòng Liên kết tệp có lý do gắn; dòng Tệp đính kèm không có lý do | PENDING | |
| H29 | QT-35 | Gắn một tệp mới vào đối tác | Hai dòng Thêm cùng mã truy vết; phân hệ FIN-03; pháp nhân của dòng để trống (Dùng chung) | PENDING | |
| E55 | QT-35 | Lượt ba tệp mới vào bút toán Nháp | Sáu dòng mới; mỗi tệp một cặp dòng cùng mã truy vết | PENDING | |
| E56 | QT-29 | Mở trang chi tiết, mở hộp "Thêm tệp", chọn tệp, bấm "Hủy", "Vẫn rời đi"; bấm "Sửa" rồi "Hủy" | Không có dòng nhật ký nào mới | PENDING | |
| R51 | Khi không thành công | Đếm dòng nhật ký trước và sau từng case R12, R15, R20, R27, R32, R34, R35, R36, R37, R43 | Không có dòng nào mới ở cả mười case | PENDING | |
| R52 | Quyền | Kế toán chỉ có FIN-13 Xem gửi thẳng route gắn tệp vào bút toán Nháp | Đúng một dòng Bị từ chối, nêu đường dẫn và ô quyền thiếu; không có dòng Thêm | PENDING | |

### Phân quyền

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H30 | Quyền | Kế toán trưởng đi từ menu tới bút toán Nháp, bấm "Thêm tệp", gắn một tệp, bấm "Sửa", lưu; lặp lại với đối tác | Mọi bước làm được; không có dòng Bị từ chối nào trong nhật ký | PENDING | |
| E57 | Quyền | Người có FIN-03 Sửa ở Mindra, chỉ có FIN-03 Xem ở Hoàn Long: làm việc tại Mindra rồi tại Hoàn Long, mở cùng một đối tác | Tại Mindra: có nút "Thêm tệp", gắn được; tại Hoàn Long: không có nút, gửi thẳng nhận 403 | PENDING | |
| R53 | Quyền | Chưa đăng nhập, gọi từng route của story (bảng route ở plan.md) | 401 ở mọi route; không ghi gì | PENDING | |
| R54 | Quyền | Kế toán chỉ có FIN-13 Xem gọi route gắn tệp, route dùng tệp đã có, route sửa thông tin tệp với bút toán Nháp | 403 `PERMISSION_DENIED` ở cả ba; không ghi gì; mỗi lời gọi một dòng Bị từ chối | PENDING | |
| R55 | Quyền | Người có FIN-13 Xem, Sửa, không có "Sửa, hủy bút toán đã ghi sổ" gọi ba route trên với bút toán Đã ghi sổ ở kỳ chưa khóa | 403 ở cả ba; không ghi gì; mỗi lời gọi một dòng Bị từ chối | PENDING | |
| R56 | Quyền | Người có ô Sửa của FIN-13 nhưng thiếu ô Xem gọi route gắn tệp vào bút toán Nháp | 403; không ghi gì; một dòng Bị từ chối | PENDING | |
| R57 | Quyền | Quản lý (không ô nào của FIN-13, FIN-03) gọi các route của bút toán và của đối tác | 403 ở mọi route; không ghi gì | PENDING | |
| R58 | Quyền | Người có FIN-03 Xem, không có Sửa gọi route gắn tệp, route dùng tệp đã có, route sửa thông tin tệp của đối tác | 403 ở cả ba; không ghi gì; mỗi lời gọi một dòng Bị từ chối | PENDING | |
| R59 | Quyền | Quản trị viên (ô khóa cứng tắt) gọi các route của bút toán | 403; không ghi gì | PENDING | |
| R60 | Quyền | Gọi từng route ghi với `x-company-id` khác pháp nhân đang làm việc của phiên | 409 `WORKING_COMPANY_CHANGED` ở mọi route; không ghi gì | PENDING | |
| R61 | Quyền | Pháp nhân đang làm việc ngừng hoạt động; gọi từng route ghi của bút toán và của đối tác | Bị từ chối với mã của pháp nhân ngừng hoạt động (câu E1) ở mọi route; route đọc danh sách tệp của đối tác vẫn trả 200 | PENDING | |
| R62 | Quyền | Người đã nghỉ việc mà tài khoản còn mở gọi các route của story; lần hai: hồ sơ chuyển Đã nghỉ việc khi hộp đang mở rồi bấm "Tải lên" | `RESIGNED_PROFILE_ONLY`; không ghi gì | PENDING | |
| R63 | Quyền | Hộp "Thêm tệp" đang mở; Quản trị viên gỡ vai trò Kế toán trưởng của người dùng; bấm "Tải lên" | Phiên đã kết thúc: lời gọi bị từ chối, người dùng về màn đăng nhập kèm câu báo của FIN-01; không ghi gì | PENDING | |
| R64 | Quyền | Giám đốc Mindra gọi route gắn tệp và route sửa thông tin tệp với id bút toán của Hoàn Long | 404 như bản ghi không tồn tại; không ghi gì | PENDING | |
| R65 | Quyền | Gọi route sửa thông tin tệp của bút toán A với id liên kết thuộc bút toán B; lần hai: id liên kết của đối tác trên route của bút toán | 404; liên kết kia không đổi | PENDING | |
| R66 | Quyền | Gọi route gắn tệp và route sửa thông tin tệp kèm trường thừa: pháp nhân của tệp, người tải lên, thời điểm gắn, hạn lưu trữ | 400; không ghi gì | PENDING | |
| R67 | Quyền | Người chỉ giữ vai trò ở Hoàn Long tải tệp trùng một tệp Dùng chung đang gắn bút toán của Mindra; đọc body trả lời của máy chủ | Trả lời không có số bút toán, id bút toán hay tên pháp nhân Mindra | PENDING | |
| R68 | Quyền | Gọi GET, PUT, DELETE lên đường dẫn của route gắn tệp và route dùng tệp đã có | 404 hoặc 405; không ghi gì | PENDING | |
| R69 | Quyền | Hộp "Thêm tệp" đang mở; Quản trị viên tắt ô Sửa FIN-13 của vai trò người dùng đang giữ (vai trò không đổi); bấm "Tải lên" | Lời gọi nhận 403; hiện câu MSG-CHUNG-01 theo FIN-01; không ghi tệp; một dòng Bị từ chối | PENDING | |
| R70 | Quyền | Qua máy chủ frontend: gửi multipart tới hai route gắn tệp, có và không có header pháp nhân đang làm việc | Có header: không bị 415, tới được backend; không có header: bị từ chối; có test ở `finny_fe/server/app.test.ts` cho đúng hai đường dẫn | PENDING | |

### Giao diện, bàn phím, điều hướng

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H31 | UI | Mở hộp "Thêm tệp" ở bút toán đã ghi sổ | Đủ thành phần theo thứ tự: tiêu đề, nút chọn tệp, danh sách tệp đã chọn, ô Lý do, nút "Hủy", nút "Tải lên" màu chính | PENDING | |
| H32 | UI | Hộp "Thêm tệp" vừa mở | Chưa có tệp; ô Lý do trống; nút "Tải lên" mờ; nút "Hủy" bật | PENDING | |
| H33 | UI | Mở trang chi tiết đối tác có hai tệp | Phần "Tệp đính kèm" có tiêu đề, hai dòng tệp (tên, loại hồ sơ, ghi chú), nút "Sửa" ở từng dòng, nút "Thêm tệp" | PENDING | |
| H34 | UI | Đổi ngôn ngữ sang tiếng Anh; mở hộp "Thêm tệp", ô Loại hồ sơ, hộp báo trùng, dòng sửa; gây câu E2, E4, E5, E6, E7 | Mọi nhãn, 13 loại hồ sơ, câu báo đều bằng tiếng Anh, không còn khóa ngôn ngữ thô; câu dài nhất không làm vỡ nút và cột | PENDING | |
| H35 | UI | Ngôn ngữ tiếng Việt; mở lần lượt hộp "Thêm tệp", hộp báo trùng, dòng sửa | Nhãn đúng từng chữ: "Thêm tệp", "Bỏ", "Tải lên", "Hủy", "Sửa", "Lưu", "Dùng tệp đã có", "Vẫn tải lên", "Bỏ qua tệp này", "Đang gắn với:" | PENDING | |
| E58 | UI | Mở trang chi tiết đối tác chưa có tệp nào, bằng tài khoản có và không có ô Sửa | Phần "Tệp đính kèm" hiện câu trống đang dùng ở thẻ tệp của trang bút toán; nút "Thêm tệp" chỉ có với người có ô Sửa | PENDING | |
| E59 | UI | Mở trang đối tác khi route danh sách tệp trả lời chậm, rồi trả 500, rồi khi mất mạng | Chậm: phần tệp hiện dấu chờ; lỗi và mất mạng: câu MSG-CHUNG-35 kèm nút "Tải lại" trong phần tệp; các thẻ khác của trang vẫn hiện | PENDING | |
| E60 | UI | Hộp "Thêm tệp" đang có hai tệp đã chọn và ghi chú; đổi cửa sổ rồi quay lại lúc máy chủ trả 500 cho lần đọc lại trang | Hộp còn mở; hai tệp, loại hồ sơ, ghi chú, lý do còn nguyên trong ô | PENDING | |
| E61 | UI | Ở hộp "Thêm tệp" có hai tệp, bấm Tab và Shift+Tab hết một vòng; đóng hộp | Thứ tự: nút chọn tệp, rồi mỗi tệp Loại hồ sơ, Ghi chú, "Bỏ", rồi Lý do, "Hủy", "Tải lên"; tiêu điểm không lọt ra sau hộp; lúc mở tiêu điểm ở nút chọn tệp; đóng hộp tiêu điểm về nút "Thêm tệp" | PENDING | |
| E62 | UI | Ở hộp "Thêm tệp": Enter trong ô Ghi chú; Enter khi tiêu điểm ở nút "Tải lên"; Enter lần nữa khi đang chờ | Trong ô Ghi chú: xuống dòng, không gửi; ở nút: gửi đúng một lượt; khi đang chờ: không gửi lần hai | PENDING | |
| E63 | UI | Ở hộp "Thêm tệp": Esc khi chưa chọn tệp; Esc khi đã chọn tệp; Esc khi hộp hỏi MSG-CHUNG-37 đang mở | Chưa chọn: hộp đóng; đã chọn: hỏi câu MSG-CHUNG-37; ở hộp hỏi: chỉ hộp hỏi đóng, hộp "Thêm tệp" còn nguyên tệp | PENDING | |
| E64 | UI | Hộp "Thêm tệp" đã chọn tệp: bấm nút X; bấm ra ngoài hộp | Cả hai cách đều hỏi câu MSG-CHUNG-37 như nút "Hủy" | PENDING | |
| E65 | UI | Hộp báo trùng vừa mở: bấm Tab hết vòng, Enter ở nút đang có tiêu điểm | Tiêu điểm ở trong hộp, đi qua đúng ba nút, không lọt ra hộp "Thêm tệp" phía sau; Enter kích đúng nút đang có tiêu điểm, một lần | PENDING | |
| E66 | UI | Dòng tệp đang sửa: Tab qua Loại hồ sơ, Ghi chú, "Lưu", "Hủy"; Esc khi chưa đổi; Esc khi đã đổi | Thứ tự Tab đúng; Esc chưa đổi: về dạng xem; Esc đã đổi: hỏi câu MSG-CHUNG-37 | PENDING | |
| E67 | UI | Hộp "Thêm tệp" đã chọn tệp ở trang bút toán: bấm một mục menu, bấm Back, bấm Forward, bấm F5 (trên Chrome thật) | Menu, Back, Forward: hỏi câu MSG-CHUNG-37; "Ở lại" giữ hộp, tệp và địa chỉ trên thanh địa chỉ; F5: hộp cảnh báo của trình duyệt | PENDING | |
| E68 | UI | Gắn tệp xong ở trang bút toán, bấm Back, rồi Forward | Back về trang trước; Forward về trang bút toán với tệp trong danh sách; không có lần gắn thứ hai | PENDING | |
| E69 | UI | Sau khi gắn tệp: tải lại trang; mở thẳng địa chỉ trang chi tiết ở tab mới | Tệp có trong danh sách ở cả hai cách; hộp "Thêm tệp" không tự mở | PENDING | |
| E70 | UI | Gây câu E4 và E2 trong hộp, đóng hộp bằng "Vẫn rời đi", mở lại | Hộp sạch: không tệp, không ghi chú, không lý do, không câu lỗi của lần trước | PENDING | |
| E71 | UI | Sau R16: gõ Lý do; bấm "Bỏ" tệp quá 20 MB | Câu E4 mất ngay khi gõ; câu E2 mất khi tệp bị bỏ; ô hết đỏ | PENDING | |
| E72 | UI | Tệp tên 255 ký tự không có khoảng trắng, ghi chú 1.000 ký tự; xem ở hộp, ở dòng tệp, ở câu báo trùng | Chữ được cắt hoặc xuống dòng trong khung, không tràn, không đẩy nút ra ngoài | PENDING | |
| E73 | UI | Ghi chú và Lý do là `<b>x</b><script>alert(1)</script>`; gắn rồi xem dòng tệp | Chữ hiện nguyên văn, không chạy thành mã hay định dạng | PENDING | |
| E74 | UI | Hộp "Thêm tệp" đang mở; phiên bị kết thúc ở máy chủ; bấm "Tải lên" | Về màn đăng nhập kèm câu báo của FIN-01; không tệp nào được lưu; bấm Back không hiện lại trang bút toán | PENDING | |
| E75 | UI | Trang bút toán đang mở ở người A; người B gắn thêm một tệp; người A gắn một tệp khác (bút toán nháp, sau khi tải lại phiên bản) | Sau khi gắn xong danh sách của người A có cả hai tệp | PENDING | |
| E76 | UI | Đọc cây truy cập của Chrome ở hộp "Thêm tệp", hộp báo trùng, dòng đang sửa | Hộp có tên; mỗi ô có nhãn kèm tên tệp; nút "Bỏ" có tên kèm tên tệp; câu lỗi gắn với ô; thanh tiến độ có vai trò và nhãn; hộp báo trùng có tiêu đề | PENDING | |
| E77 | UI | Tab A mở hộp và chọn tệp; ở tab B đăng xuất rồi người khác đăng nhập; tab A bấm "Tải lên" | Không tệp nào được gửi dưới tên người mới; tab A hiện màn báo người dùng đã đổi | PENDING | |

### Bề rộng cửa sổ

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H36 | Responsive | 1440: hộp "Thêm tệp" có ba tệp, ô Lý do, một câu lỗi | Khớp bố cục đặc tả và hộp thoại chuẩn của mindra-ui; không tràn | PENDING | |
| H37 | Responsive | 1440: hộp báo trùng có dòng "Đang gắn với:" ba bản ghi | Ba nút trên một hàng, chữ không bị cắt | PENDING | |
| H38 | Responsive | 1440: phần "Tệp đính kèm" của trang bút toán, một dòng đang sửa | Khớp thẻ "Tệp đính kèm" của Figma 736:291821; ô sửa và nút "Lưu", "Hủy" nằm trong dòng | PENDING | |
| H39 | Responsive | 1440: phần "Tệp đính kèm" của trang đối tác, một dòng đang sửa | Cùng bố cục với trang bút toán, thẳng hàng với các thẻ khác của trang | PENDING | |
| E78 | Responsive | 768: như H36 | Không vỡ: hộp nằm gọn trong cửa sổ, cuộn tới nút "Tải lên", không cuộn ngang trang | PENDING | |
| E79 | Responsive | 375: như H36 | Không vỡ: mỗi tệp xếp dọc, nút "Bỏ", "Hủy", "Tải lên" bấm được | PENDING | |
| E80 | Responsive | 768: như H37 | Không vỡ: ba nút đủ chữ, bấm được | PENDING | |
| E81 | Responsive | 375: như H37 | Không vỡ: ba nút xếp dọc, đủ chữ, hộp cuộn được | PENDING | |
| E82 | Responsive | 768: như H38 | Không vỡ: dòng tệp không đè nút, không cuộn ngang trang | PENDING | |
| E83 | Responsive | 375: như H38 | Không vỡ: ô sửa xếp dọc, nút "Lưu", "Hủy" bấm được | PENDING | |
| E84 | Responsive | 768: như H39 | Không vỡ | PENDING | |
| E85 | Responsive | 375: như H39 | Không vỡ | PENDING | |

### Hành vi đang có phải giữ

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H40 | QT-18 a | Ở biểu mẫu tạo và sửa bút toán nháp, chọn tệp bằng ô chọn tệp đang có, lưu nháp | Tệp được gắn cùng lần lưu nháp như trước; tệp có hạn lưu trữ sau khi nháp có loại chứng từ | PENDING | |
| H41 | QT-20 | Bút toán đã ghi sổ đang mang nhãn "Thiếu tệp"; gắn một tệp | Nhãn "Thiếu tệp" mất ở trang chi tiết và ở Sổ Nhật ký chung | PENDING | |
| E86 | Yêu cầu chung 5 | Chạy việc 02:00 với: tệp tải cho biểu mẫu chưa lưu quá 24 giờ; tệp đang gắn đối tác; tệp từng gắn đối tác rồi đối tác bị xóa | Chỉ tệp thứ nhất bị dọn; hai tệp kia còn nguyên trong database và trong kho | PENDING | |
| E87 | Yêu cầu chung 9 | Chạy lại bộ test e2e của khóa kỳ và mở lại kỳ (FIN-02 US-05) sau khi đổi bảng liên kết | Mọi test xanh; khóa kỳ vẫn đọc đúng tệp của bút toán trong kỳ | PENDING | |
| E88 | QT-16 | Tải tệp cho năm tài chính, nguồn tiền, yêu cầu xác nhận, dòng chênh lệch đối soát, lượt nhập bảng lương | Mỗi luồng chạy như trước: tệp luôn lưu thành tệp mới, chỉ người tải gắn được, một lần; không có hộp báo trùng ba nút | PENDING | |
| E89 | QT-18 b | Gọi route gắn tệp đang có của bút toán đã ghi sổ (`POST /journal-entries/:id/attachments`) như bản frontend trước | Vẫn trả 200 và gắn tệp như trước; tệp có hạn lưu trữ | PENDING | |
| R71 | QT-35 | Xóa một đối tác chưa dùng đang gắn hai tệp; xóa một bút toán Nháp đang gắn hai tệp | Cả hai lần xóa được, không trả 500; mỗi liên kết một dòng Xóa trên Liên kết tệp, cùng mã truy vết với dòng Xóa bản ghi; tệp còn trong kho | PENDING | |
| R72 | QT-18 a | Bút toán đảo có đúng một tệp căn cứ; sửa thông tin tệp đó, rồi thêm một tệp mới | Sửa và thêm đều được; tệp căn cứ vẫn giữ mục đích căn cứ đảo; quy tắc "giữ ít nhất một tệp căn cứ" của FIN-13 không bị ảnh hưởng | PENDING | |

### Liên story

Case mới của story này, kiểm ảnh hưởng lên story và phân hệ khác. Case có màn của US-02, US-04, US-05, US-07 đến US-10, US-14 chạy khi story đó xong; tới lúc đó để PENDING.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H42 | Liên story | FIN-21 US-07: gắn hai tệp vào bút toán bằng hộp "Thêm tệp", rồi xem danh sách tệp của bút toán | Hai tệp có trong danh sách với loại hồ sơ, ghi chú, dung lượng, người tải, ngày tải, hạn lưu trữ đúng như lúc gắn; tiêu đề phần đếm đúng số tệp | PENDING | |
| H43 | Liên story | FIN-21 US-07, US-08: dùng "Dùng tệp đã có" để một tệp gắn hai bút toán; rồi gỡ tệp khỏi một bút toán | Dòng tệp hiện nhãn số bản ghi là 2; sau khi gỡ, bút toán kia vẫn còn tệp, mở được; hạn lưu trữ của tệp không ngắn lại | PENDING | |
| H44 | Liên story | FIN-21 US-09: gắn một tệp vào bút toán của Hoàn Long và một tệp vào đối tác, rồi mở Kho tệp tại Hoàn Long và tại Mindra | Tệp của bút toán chỉ hiện tại Hoàn Long, pháp nhân Hoàn Long, hạn theo H23; tệp của đối tác hiện ở cả hai nơi là Dùng chung, hạn "Vĩnh viễn" | PENDING | |
| H45 | Liên story | FIN-21 US-02, US-04, US-05: gắn tệp vào bút toán đã ghi sổ kèm lý do, sửa thông tin tệp; mở màn Nhật ký và Lịch sử thay đổi của bút toán | Màn Nhật ký có các dòng với loại đối tượng "Tệp đính kèm", "Liên kết tệp"; Lịch sử thay đổi có mốc "Gắn tệp" kèm lý do và mốc "Sửa tệp" | BYPASS | |
| H46 | Liên story | FIN-21 US-14: gắn tệp vào chứng từ đã ghi sổ trong tháng, rồi lập báo cáo ngoại lệ của tháng đó | Mục Sổ của báo cáo có dòng của việc gắn tệp này | PENDING | |
| H47 | Liên story | FIN-02 US-05: bút toán đã ghi sổ có tệp; khóa kỳ, mở trang bút toán; mở lại kỳ, gắn thêm tệp kèm lý do | Khóa và mở lại kỳ chạy như trước; kỳ khóa thì trang không có nút "Thêm tệp", "Sửa"; mở lại kỳ thì nút có lại và gắn được | PENDING | |
| H48 | Liên story | FIN-03 US-04: DT00131 và DT00125 đều có tệp; xác nhận gộp DT00131 vào DT00125 | Gộp chạy như trước, không lỗi vì liên kết tệp; trang DT00131 còn xem được tệp của mình, không có nút "Thêm tệp", "Sửa"; trang DT00125 gắn thêm được | PENDING | |
| H49 | Liên story | FIN-02 US-08: sửa thời hạn lưu trữ của một loại chứng từ đang có bút toán gắn tệp, Lưu | Lưu loại chứng từ chạy như trước (câu báo, nhật ký, tin cho Tổng giám đốc không đổi); hạn của tệp theo E46 | PENDING | |
| E90 | Liên story | FIN-21 US-10: tệp có hạn đã qua; trước khi hủy, hạn dài thêm vì tệp được dùng lại cho bút toán năm sau | Tệp không còn nằm trong danh sách hủy được | PENDING | |
| E91 | Liên story | FIN-13 sửa bút toán đã ghi sổ: bút toán có tệp gắn bằng hộp mới (loại hồ sơ, ghi chú 1.000 ký tự); bấm "Sửa" bút toán, đổi diễn giải, lưu | Tệp, loại hồ sơ, ghi chú còn nguyên, không bị cắt còn 500; bản ghi lại trước khi sửa vẫn liệt kê tệp | PENDING | |
| E92 | Liên story | FIN-13: hủy một bút toán đã ghi sổ có tệp; lập bút toán đảo của một bút toán có tệp; nhân bản một bút toán có tệp | Ba việc chạy như trước; tệp của bút toán gốc giữ nguyên; bộ lọc Thiếu tệp ở Sổ Nhật ký chung trả đúng | PENDING | |
| E93 | Liên story | FIN-13: xóa một lượt nhập bảng lương có bút toán nháp; xuất Sổ Nhật ký chung sang MISA | Hai việc chạy như trước; tệp của lượt nhập và lượt xuất không xuất hiện trong hộp báo trùng của bút toán | PENDING | |
| E94 | Liên story | FIN-01 US-08: ở ma trận quyền tắt ô Sửa của FIN-03 cho vai trò Kế toán, rồi bật lại | Tắt: người giữ vai trò mở trang đối tác không còn nút "Thêm tệp", gửi thẳng nhận 403; bật: nút có lại; chữ giải thích của ô không đổi | PENDING | |
| E95 | Liên story | FIN-03 US-07, US-01: gắn và sửa tệp ở một đối tác có số giấy tờ bị che; mở trang chi tiết bằng người không được xem số đầy đủ | Số vẫn che 4 chữ số cuối; thẻ "Tệp đính kèm" và dòng nhật ký của liên kết tệp không lộ số; các thẻ khác của trang không đổi | PENDING | |

Case còn PENDING vì chờ story khác (chủ dự án dặn 31/12/2026: story kia xong thì báo để chạy):

| Mã case | Chờ story | Chờ phần nào |
| --- | --- | --- |
| H42 | FIN-21 US-07 | Danh sách tệp đủ cột, số tệp ở tiêu đề phần |
| H43 | FIN-21 US-07, US-08 | Nhãn số bản ghi (US-07); gỡ tệp (US-08) |
| H44 | FIN-21 US-09 | Màn Kho tệp |
| H46 | FIN-21 US-14 | Báo cáo ngoại lệ, mục Sổ |
| E90 | FIN-21 US-10 | Danh sách tệp hủy được |
| H50 | FIN-21 US-01, US-02, US-04 | Màn Nhật ký, nút "Xem lịch sử bản ghi" |
| H51 | FIN-21 US-05 | Thẻ "Lịch sử thay đổi" ở trang chi tiết đối tác |
| E98 | FIN-21 US-08, US-10 | Gỡ tệp khỏi đối tác (US-08); hủy tệp (US-10) |
| E99 | FIN-21 US-02 | Nút "Mở bản ghi" ở màn Nhật ký |
| H24 (vế hiện chữ "Vĩnh viễn") | FIN-21 US-07 | Cột Hạn lưu trữ ở danh sách tệp; vế dữ liệu kiểm được ngay ở story này |

Case cũ phải chạy lại ở `/release` của story này (chỉ dẫn mã, không chép, không sửa file gốc):

| File TC | Mã case | Vì sao |
| --- | --- | --- |
| `docs/features/fin-02/US-05-khoa-va-mo-lai-ky/TC-05-khoa-va-mo-lai-ky.md` | H25, H26, H35, E32, E37, E38, E39, E51, E52, R28, R38 | Khóa kỳ đọc bảng liên kết tệp của bút toán |
| `docs/features/fin-02/US-08-loai-chung-tu-va-danh-so/TC-08-loai-chung-tu-va-danh-so.md` | H54, R05 | Lưu loại chứng từ gọi tính lại hạn |
| `docs/features/fin-03/US-04-gop-doi-tac-trung/TC-04-gop-doi-tac-trung.md` | H01, H02, H07, H11 | Khóa ngoại mới tới đối tác |
| `docs/features/fin-03/US-01-danh-ba-doi-tac/TC-01-danh-ba-doi-tac.md` | H12 | Trang chi tiết đối tác có thẻ mới |
| `docs/features/fin-03/US-07-phan-quyen-nhat-ky-va-che-so/` (file TC của story) | H04, H05, H06, H07, H08, H09, E06, R05 | Nhật ký và che số của đối tác |
| FIN-13 (chưa có file TC) | Bộ test e2e `journal-amend`, `journal-entries`, `journal-audit`, `journal-overlap` và test frontend của tệp bút toán | Bảng liên kết, hành động `ATTACH` |

### Đối chiếu lại với bản 764e741

Chỗ đổi trong phạm vi giữa `9fdb4da` và `764e741`: UC-05 chỉ đổi ví dụ của A2 (số chứng từ thay cho số bút toán); `quy-tac.md` thêm đoạn nơi hiện câu báo ở đầu tệp, thêm câu "tệp dùng chung không hủy được" ở mục Hủy tệp, đổi dòng "Bản ghi bị tác động"; `00-tong-quan.md` đổi thuật ngữ Lịch sử thay đổi (bút toán xem ở "Lịch sử sửa"). Các mục Tệp trùng nội dung, Gắn, sửa, gỡ tệp, Hạn lưu trữ của tệp, Quyền gắn, gỡ tệp không đổi. Bảy câu hỏi Q1 đến Q7 chưa được bản mới trả lời.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H50 | Liên story | FIN-21 US-01, US-02, US-04 (issue #130): gắn tệp vào bút toán đã ghi sổ kèm lý do, sửa thông tin tệp; mở trang chi tiết bút toán, rồi mở màn Nhật ký, bấm một dòng của bút toán, bấm "Xem lịch sử bản ghi" | Trang chi tiết bút toán chỉ có phần "Lịch sử sửa" như trước, không có mốc tệp; ở màn Nhật ký thấy các dòng "Tệp đính kèm", "Liên kết tệp" và mốc "Gắn tệp" kèm lý do, "Sửa tệp" | PENDING | |
| H51 | Liên story | FIN-21 US-05 (issue #130): gắn một tệp vào đối tác DT00125, sửa thông tin tệp; mở thẻ "Lịch sử thay đổi" của trang chi tiết đối tác | Có mốc "Gắn tệp" và mốc "Sửa tệp" của đúng tệp đó, nêu tên tệp | PENDING | |
| E96 | UI | Gây lần lượt câu E1, E3, E10, E9, E7, MSG-CHUNG-04; gây câu E2, E4; gắn tệp xong và lưu thông tin tệp xong | Câu của cả việc (E1, E3, E10, E9, E7, MSG-CHUNG-04) hiện trong hộp thông báo có nút "Đóng"; câu của ô (E2, E4) hiện dưới ô; câu thành công hiện ở góc màn hình | PENDING | |
| E97 | QT-22 c | Tệp đang gắn đối tác (Vĩnh viễn, Dùng chung); dùng lại cho một bút toán năm 2027 lưu 10 năm bằng "Dùng tệp đã có" (issue #132) | Hạn vẫn để trống, lưu trữ vĩnh viễn; tệp vẫn Dùng chung | PENDING | |
| E98 | Liên story | FIN-21 US-08, US-10 (issue #132): tệp gắn đối tác và một bút toán; gỡ tệp khỏi đối tác; rồi ở Kho tệp chọn hủy tệp đó | Sau khi gỡ, hạn vẫn "Vĩnh viễn" và tệp vẫn Dùng chung; hủy bị từ chối bằng câu E5 của UC-08 | PENDING | |
| E99 | Liên story | FIN-21 US-02 (issue #136, #137): ở màn Nhật ký bấm dòng Thêm trên Liên kết tệp của một bút toán, rồi của một đối tác, bấm "Mở bản ghi"; sau đó đổi tên đối tác và xem lại dòng cũ | "Mở bản ghi" mở trang bút toán, trang đối tác được gắn tệp; dòng cũ giữ số chứng từ, tên đối tác và tên tệp lúc ghi | PENDING | |

## Ghi chú kết quả

- H45: BYPASS. BA trả lời issue #130 (31/12/2026): bút toán không có phần "Lịch sử thay đổi" mới, chỉ dùng "Lịch sử sửa" đã có; đủ mốc của bút toán xem ở màn Nhật ký. Thay bằng H50 (bút toán) và H51 (đối tác).
