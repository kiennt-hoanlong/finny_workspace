Last run: PENDING
Last synced: 2026-12-31

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da (FIN-21-UC-03); quy-tac.md@9fdb4da, mục Quyền xem và xuất nhật ký, Lịch sử thay đổi của bản ghi, Nhật ký của bút toán, kỳ kế toán và chính sách, Nội dung của một dòng nhật ký; 00-tong-quan.md@9fdb4da, Yêu cầu chung; docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da; docs/r0-fin-01.md@9fdb4da, mục 7.1 (MSG-CHUNG-16, 35, 56). Trả lời của BA ở issue #130 (30 và 31/12/2026), #131, #133, #137 (30/12/2026). Đặc tả phân hệ gốc, bản 7957848: docs/r0-fin-02/01-xem-tim-tai-khoan.md bước 5, 03-mo-nam-tai-chinh.md bước 1 và 3f, 04-khoa-mo-ky.md, 16-nguon-tien.md bước 1; docs/r0-fin-03.md mục 4.3. Biểu đồ tuần tự: BA không vẽ, dùng biểu đồ ở plan.md của US-04 -->

Tài khoản: KTT (Kế toán trưởng ở HL và MDR, đủ ô FIN-02, FIN-03, FIN-13, Xem FIN-21), KT (Kế toán ở HL), TBP (Trưởng bộ phận kinh doanh, chỉ Xem FIN-03 ở HL và MDR), GĐM (Giám đốc Mindra, chỉ giữ vai trò ở MDR), NS (Nhân sự, Xem FIN-01-HR, không ô nào của FIN-02, FIN-03, FIN-21), QT (quản trị viên), TV (vai trò thử: bật Xem FIN-02, FIN-03, FIN-13, tắt mọi ô FIN-21), TN (vai trò thử: bật Xem FIN-21, tắt Xem FIN-13 và FIN-03). HL là Hoàn Long, MDR là Mindra.
Route: mới `GET /partners/:id/history`, `GET /cash-sources/:id/history`, `GET /fiscal-years/:id/history`; đang có `GET /accounts/:id/history`, route `:id/history` của bút toán và của kỳ; route của US-04 `GET /audit-logs/record-history`. "Dựng thẳng" nghĩa là test e2e ghi dòng bằng `AuditLogService.record`.
Phạm vi theo trả lời issue #130: làm mới ở đối tác, tài khoản kế toán, nguồn tiền, năm tài chính; bút toán và kỳ kế toán dùng phần lịch sử đang có, xem đủ mốc từ màn Nhật ký. Case ghi "(đề xuất, chờ BA)" phụ thuộc câu hỏi ở plan.md.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | 3 route mới, 1 route tài khoản đang có; 4 nơi hiện (thẻ ở trang chi tiết đối tác, phần lịch sử ở khung chi tiết tài khoản, hộp xem một nguồn tiền, phần dưới danh sách kỳ của năm); lối từ màn Nhật ký cho bút toán, kỳ kế toán, tham số kiểm soát; thẻ lịch sử của hồ sơ nhân viên (đang có) | 4/4 route, 4/4 nơi hiện, 3/3 loại mở từ Nhật ký | H01, H11, H13, H17, H21, H25, H26 |
| Phân vùng, biên | Trường nhập: Từ ngày, Đến ngày ở bốn nơi mới (sáu vùng đã kiểm ở US-04, ở đây kiểm lại một lần mỗi nơi qua test bảng); tham số `from`, `to`, `page`, `limit`, `upTo` của ba route mới; `:id` | 4/4 nơi, 6/6 tham số | E06, E15, R05, R04 |
| Bảng quyết định | Số có che không: loại đối tác lúc ghi (Cá nhân, Tổ chức) × trường (số giấy tờ, số giấy tờ khác, mã số thuế, số tài khoản) × người xem (Xem, Sửa); số tài khoản nguồn tiền × người xem | 4/4 cột sau khi gộp | H07, E02, E03, H15 |
| Bảng quyết định | Mốc có giá trị không: Xem FIN-03 tại pháp nhân của dòng thiết lập × lối mở (trang chi tiết, Nhật ký) | 3/3 cột | H03, H09, E35 |
| Bảng quyết định | Dòng nào ra mốc ở đối tác: 8 loại đối tượng của FIN-03 × thao tác | 4 loại ra mốc (đối tác, tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác), 4 loại không (yêu cầu đổi mã, đề xuất gộp, nhóm, lượt nhập), 3 thao tác bị loại (Hiện, Bị từ chối, Xuất) | H01 đến H06, E01 |
| Trạng thái × thao tác | Kỳ khóa sẵn (E36); đối tác: Đang dùng, Ngừng dùng, Đã gộp, đã xóa × mở lịch sử; nguồn tiền: Chờ xác nhận, Đang dùng, Ngừng dùng, đã xóa; năm: Đang mở, Đã khóa, đã xóa; bút toán: Nháp, Đã ghi sổ, Đã hủy, đã xóa (từ Nhật ký) | 15/15 ô có nghĩa | E04, E13, E20, E26, H19, E30, H22, H24, E33 |
| Biên thời gian | Lọc ngày theo giờ Việt Nam: do US-04 và hồi quy TC-06 E30 giữ; ba route mới dùng cùng `composeHistoryRange`, kiểm một lần ở E06 | 1/1 | E06 |
| Đồng thời | Mốc mới ghi giữa hai lần "Xem thêm" ở route mới có bản ghi con (`upTo`). Story không có lệnh ghi nên không có quy tắc nào dựa vào khóa hay unique | 1/1 | E11 |
| Phụ thuộc bên ngoài | Không có: story chỉ đọc database | — | — |
| Danh sách | 20 mốc và "Xem thêm" khi mốc gồm cả bản ghi con; lọc không ra; chưa có mốc; xếp cố định mới nhất ở trên | 4/4 biên | E05, E06, E07, E15 |
| Phân quyền: ma trận | 4 route chi tiết × 8 loại người gọi (chưa đăng nhập, đủ quyền, chỉ Xem, có ô thao tác thiếu Xem, không ô nào, quản trị viên và kiêm nhiệm, pháp nhân khác, đã nghỉ việc) | 8/8 cột; cột lặp giữa các route kiểm bằng test bảng | H12, H16, H20, R01, R02, R03, R13 đến R17, R21, R22 |
| Phân quyền: tầng API | Gọi thẳng ba route mới và route tài khoản | 9 case e2e | R01, R02, R03, R12, R13, R15, R17, R21, R22 |
| Phân quyền: tầng giao diện | Thẻ và phần lịch sử theo ô Xem; mở thẳng đường dẫn khi thiếu quyền; dòng nguồn tiền bấm được với người chỉ có Xem | 4 case | H12, H16, R06, R20 |
| Phân quyền: tầng dữ liệu | Đổi `:id` sang bản ghi của pháp nhân khác; mốc thiết lập của pháp nhân không có Xem; bút toán của pháp nhân khác từ Nhật ký | 5 case e2e | R04, R14, R16, H09, R19 |
| Phân quyền: ca riêng của Finny | Có ô thao tác thiếu ô Xem (R15); pháp nhân ngừng hoạt động (R07, E20, E32); đã nghỉ việc (R21); vai trò đổi giữa phiên (R22); chuyển pháp nhân ở tab khác (E27). `x-company-id` lệch và `@ConfirmPassword()`: không có, vì story không có route ghi | 5/5 ca áp dụng | R15, R07, E20, E32, R21, R22, E27 |
| Nhánh của biểu đồ | Biểu đồ ở plan.md của US-04: Chính, A1, A2, A3, E1, E2, E3, nhánh Quyền, nhánh Lỗi tải, đi lại trên loại bản ghi mới | 9/9 | H01, E05, E08, E13, E06, E07, H09, R01, R08 |
| Đối chiếu từng câu | 81 dòng ở mục dưới | 79 có case; 2 ngoài phạm vi kèm nơi nhận (dòng 1 được bảng của issue #130 thay, dòng 16 thuộc US-02) | Xem bảng đối chiếu |
| Điều hướng | Mở thẳng, tải lại, Back ở trang chi tiết đối tác và trang kỳ của năm; hộp xem nguồn tiền không nằm trên địa chỉ; đối tác đã xóa mở bằng đường dẫn cũ | 4/4 | E46, E13, E30 |
| Bàn phím và tiêu điểm | Dòng nguồn tiền (Tab, Enter), hộp xem (Esc, tiêu điểm khi mở và đóng); mốc và ô ngày ở bốn nơi | 2/2 | E21, E40 |
| Trạng thái đổi khi trang đang mở | Phiên hết, mất Xem, chuyển pháp nhân ở tab khác, bản ghi bị người khác sửa hoặc xóa, chính mình vừa lưu × "Xem thêm", mở hộp, không làm gì | 5/5 hàng | R09, R06, E27, E11, E18, E26, E47 |
| Tương tác với phần khác | Bảng ảnh hưởng ở plan.md: trang chi tiết đối tác, khung chi tiết tài khoản, màn Nguồn tiền, trang kỳ của năm, lịch sử sửa bút toán, hộp Lịch sử của kỳ, hồ sơ nhân viên, phần ghi nhật ký, US-01, US-02, US-04, US-06, US-08, US-11 | 14/14 dòng có case liên story hoặc mã case cũ chạy lại | Nhóm Liên story: H10, H34 đến H38, E61 đến E66, R23 |
| Thành phần của màn hình | Bốn nơi hiện, mỗi nơi lớp 0 đến 4; hộp xem nguồn tiền đủ năm lớp và bốn cách đóng; phóng to thu nhỏ | 4/4 nơi | H30 đến H33, H13, E21, E39 đến E43, E45 |
| Trạng thái của giao diện | Bốn nơi × đang tải, có dữ liệu, trống (E2), lọc không ra (E1), lỗi tải, "Xem thêm" lỗi; hộp xem nguồn tiền: ba trạng thái của lần đọc | 6/6 trạng thái, test bảng đi hết bốn nơi | E39, R08, R11, R18, E25 |
| Dữ liệu đang nhập dở | Không có: hai ô ngày là ô lọc, hộp xem nguồn tiền không có ô nhập, story không có lệnh ghi nên không dùng `useFormLeave`, `LeaveGuard` | — | — |
| Hiển thị và định dạng | Số che, Có và Không, số tiền hạn mức, số ngày, ngày, giá trị trống, tên dài, tên bản ghi con | 8/8 loại giá trị | H07, H15, E42, E24, E10, H02, H04 |
| Nhật ký và dấu vết | Đọc lịch sử không ghi dòng nào; bị từ chối ghi đúng một dòng Bị từ chối; bấm "Hiện" không ra mốc | 3/3 | E61, R01, E01, E23 |
| Kích thước màn hình | Bốn nơi × 375, 768, 1440 | 12/12 | E49 đến E60 |
| Ngôn ngữ | Tiếng Việt và tiếng Anh ở bốn nơi: tiêu đề, nhãn mốc, tên bản ghi con, tên trường, câu E1, E2, MSG-CHUNG-56 | 2/2 | E44 |
| Thư và thông báo gửi đi | Không có: xem lịch sử không gửi thư hay tin; email của đề nghị đổi tài khoản nhận lương giữ chạy, không kiểm | — | — |
| Việc chạy theo giờ | Không có job mới; mốc do hệ thống tự chạy hiện "Hệ thống" đã kiểm ở US-04 H05 | — | US-04 H05 |
| Dữ liệu cũ và nâng cấp | Không có migration. Dòng ghi trước story: dòng tài khoản ngân hàng, tên gọi khác, thiết lập chỉ có `partnerId` trong giá trị; dòng số cá nhân lưu mã hóa đủ số (trước US-01); dòng `JOURNAL_ENTRY_ATTACHMENT` | 3/3 | H02, E03, E34 |
| Nhiều tab, nhiều thiết bị | Chuyển pháp nhân ở tab khác rồi mở hộp nguồn tiền; đăng xuất ở tab khác | 2/2 | E27, R09 |
| Bảo mật ở đầu vào | `:id` của phạm vi khác, chuỗi lạ; tham số thừa; đổi phương thức HTTP; ghi chú có mã HTML | 4/4 | R04, R05, R10, E10 |
| Tải lớn và tốc độ | Đối tác có 2.000 dòng nhật ký gồm bản ghi con | 1/1 | E12 |
| Khả năng tiếp cận | Bốn nơi và hộp xem nguồn tiền: tên, vai trò, tiêu điểm | 1/1 | E41 |
| Trình duyệt và thiết bị | Chrome | 1/1 | H01 chạy trên Chrome |
| Mạng chậm, mất mạng | Đọc chậm rồi đổi bản ghi; mất mạng lúc mở và lúc "Xem thêm". Không có lệnh ghi | 3/3 | E17, E48, R08 |
| Ngoài phạm vi | Phần "Lịch sử thay đổi" mới trong trang chi tiết bút toán và ở kỳ kế toán | — | Không làm theo trả lời issue #130; dùng "Lịch sử sửa" và nút "Lịch sử" đang có |
| Ngoài phạm vi | Phần "Lịch sử thay đổi" ở loại tiền, hạng mục chi phí, dự án, loại chứng từ, quy tắc đánh số, nghiệp vụ mẫu, tài khoản ngầm định, chỉ tiêu báo cáo, tham số kiểm soát | — | Không có theo trả lời issue #130; xem từ màn Nhật ký (US-02, US-04) |
| Ngoài phạm vi | Nơi ghi dòng Liên kết tệp; tệp đính kèm ở trang chi tiết đối tác | — | US-06, US-08 |
| Ngoài phạm vi | Khung chung, hợp đồng mốc, bảng so sánh, E1, E2, câu ngày ngược, MSG-CHUNG-16, khung ở màn Nhật ký, câu A3 | — | US-04 |
| Ngoài phạm vi | Dòng chữ xám dưới bộ lọc ở màn Nhật ký (issue #130, bổ sung 1); tên bản ghi lúc ghi ở cột Bản ghi bị tác động | — | US-02 |
| Ngoài phạm vi | Lưu số ở dạng che lúc ghi dòng; ghi thao tác Sửa bút toán đã ghi sổ, Đổi chính sách không bằng Sửa | — | US-01 |
| Ngoài phạm vi | Tin Lark; trình duyệt Edge, Safari | — | US-16; chủ dự án chỉ cam kết Chrome |
| Câu hỏi mở | Q1 đến Q4 ở plan.md, mục Câu hỏi cho BA (đã gửi session điều phối, chưa có số issue). Bản ghi nạp sẵn không có mốc Thêm: theo Q4 của US-04 | — | Chờ trả lời; case liên quan ghi "(đề xuất, chờ BA)" |

## Đối chiếu từng câu của đặc tả

Nguồn viết tắt: UC-03 là `finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da`; QT là `quy-tac.md@9fdb4da`; #130, #131, #133, #137 là trả lời của BA ở issue cùng số của `finny-tai-lieu-ba`; F02-01, F02-03, F02-04, F02-16 là `docs/r0-fin-02/01-xem-tim-tai-khoan.md`, `03-mo-nam-tai-chinh.md`, `04-khoa-mo-ky.md`, `16-nguon-tien.md@7957848`; F03 là `docs/r0-fin-03.md@7957848`, mục 4.3. Câu thuộc phần dùng chung đã đối chiếu ở file TC của US-04 thì không lặp lại.

| # | Nguồn | Câu nguyên văn | Case |
| --- | --- | --- | --- |
| 1 | UC-03, đoạn đầu | "Bản ghi có thể là **chứng từ**, **đối tác**, tài khoản kế toán, **kỳ kế toán**…" | Thay bằng bảng của #130 (dòng 2 đến 9) |
| 2 | #130, bảng trả lời | "FIN-01: người dùng, vai trò và ma trận quyền, pháp nhân, phòng ban, hồ sơ nhân viên: Đã có, giữ nguyên" | Ngoài phạm vi: US-04; H29, H38 |
| 3 | #130 | "FIN-02: tài khoản kế toán: Máy chủ đã có, thêm phần hiện trong trang chi tiết tài khoản" | H11 |
| 4 | #130 | "FIN-02: năm tài chính, nguồn tiền: Thêm mới. Nguồn tiền không có trang chi tiết: đặt phần này ở màn mở một nguồn tiền" | H13, H17 |
| 5 | #130 | "FIN-03: đối tác: Thêm mới trong trang chi tiết đối tác" | H01, H30 |
| 6 | #130 | "FIN-13: bút toán: Dùng **lịch sử sửa** đã có ở trang chi tiết bút toán, không làm thêm" | H21 |
| 7 | #130 | "FIN-02: kỳ kế toán: Dùng nút "Lịch sử" đã có ở danh sách kỳ, không làm thêm" | E28, H37 |
| 8 | #130 | "Các loại khác không có phần này, gồm loại tiền, hạng mục chi phí, dự án, loại chứng từ, quy tắc đánh số, nghiệp vụ mẫu, tài khoản ngầm định, chỉ tiêu báo cáo, tham số kiểm soát." | E62 |
| 9 | #130 | "Người có quyền "Xem" trên FIN-21 xem lịch sử của các loại này ở màn "Nhật ký": bấm một dòng, rồi bấm "Xem lịch sử bản ghi"." | H26 |
| 10 | #130, ví dụ | "Kế toán trưởng mở trang chi tiết đối tác DT00125: thấy phần "Lịch sử thay đổi", mốc dưới cùng là Thêm." | H01 |
| 11 | #130, ví dụ | "Người có quyền "Xem" trên FIN-02 nhưng không có quyền "Xem" trên FIN-21 mở chi tiết tài khoản 1111: vẫn thấy phần "Lịch sử thay đổi"." | H12 |
| 12 | #130, ảnh hưởng QC | "Thử bằng tài khoản không có quyền "Xem" trên FIN-21: vẫn thấy lịch sử ở bốn loại thêm mới." | H12, H16, H20, R20 |
| 13 | #130, bổ sung 2 | "Người không có quyền "Xem" trên FIN-21 chỉ thấy "Lịch sử sửa" của bút toán." | H21 |
| 14 | #130, bổ sung 2 | "Họ thấy phần "Lịch sử sửa", không thấy các mốc lập, ghi sổ, gắn tệp." | H21; chỗ lệch với code đang có ghi ở plan.md, Q4 |
| 15 | #130, bổ sung 2 | "Người có quyền "Xem" trên FIN-21 xem đủ mốc ở màn "Nhật ký": bấm một dòng của bút toán, rồi bấm "Xem lịch sử bản ghi"." | H22 |
| 16 | #130, bổ sung 1 | "Muốn xem mọi thay đổi của một đối tác hay tài khoản kế toán, có thể mở bản ghi đó, phần Lịch sử thay đổi" | Ngoài phạm vi: US-02 (dòng chữ xám của màn Nhật ký) |
| 17 | UC-03, Tác nhân | "Người có **quyền** "Xem" **bản ghi**." | H01, H11, H13, H17 |
| 18 | UC-03, Điều kiện trước | "Người dùng đã đăng nhập, có quyền "Xem" bản ghi ở **phân hệ** của bản ghi, tại pháp nhân của bản ghi." | R02, R13, R14, R17 |
| 19 | UC-03, Điều kiện trước | "Bản ghi **dùng chung** thì xét quyền tại pháp nhân đang làm việc." | R01, R03 |
| 20 | UC-03, Khi không thành công | "Không có quyền "Xem" bản ghi: phần "Lịch sử thay đổi" không hiện." | R01, R06, R13, R17, R20 |
| 21 | QT, Lịch sử thay đổi của bản ghi | "Người mở từ trang chi tiết không cần quyền "Xem" trên FIN-21." | H12, H16, H20, R20 |
| 22 | QT, Lịch sử thay đổi của bản ghi | "Quản trị viên đồng thời giữ vai trò Quản lý hoặc Người lập phiếu (kiêm nhiệm) xem thêm được lịch sử của bản ghi mà vai trò kiêm đó có quyền "Xem"." | R03 |
| 23 | QT, Lịch sử thay đổi của bản ghi | "Ví dụ: đối tác." | R03 |
| 24 | QT, Lịch sử thay đổi của bản ghi | "Phần FIN-01 khóa cứng cho quản trị viên thì không xem được." | R03, R12 |
| 25 | UC-03, bước 1 | "dòng của các bản ghi con, tức phần thuộc bản ghi đó và hiện ngay trong trang chi tiết." | H02, H03, H04 |
| 26 | UC-03, bước 1 | "các dòng Liên kết tệp của bản ghi đó, hiện với nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp"" | H10 (chờ US-06, US-08) |
| 27 | UC-03, bước 1 | "Bản ghi con của đối tác là tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác." | H02, H03, H04 |
| 28 | UC-03, bước 1 | "Bản ghi con của bút toán là các dòng Nợ Có." | H23 (đề xuất, chờ BA Q3) |
| 29 | UC-03, bước 1 | "Mỗi mốc của bản ghi con ghi tên bản ghi con." | H02, H03, H04 |
| 30 | UC-03, bước 1 | "Ví dụ: "Tài khoản ngân hàng 0011004567890"." | H02; đối tác Cá nhân: số ở dạng che, H07 |
| 31 | UC-03, bước 1 | "Mốc Thêm, Xóa của tên gọi khác ghi tên bản ghi con là "Tên gọi khác"." | H04 |
| 32 | UC-03, bước 1 | "Dòng Hiện, Bị từ chối, Xuất, Đăng nhập, Khóa tạm không hiện ở đây." | E01, E23 |
| 33 | UC-03, bước 1 | "Với **bút toán**, dòng thời gian gồm đủ từng lần **ghi sổ**, sửa bút toán đã ghi sổ, hủy" | H22 |
| 34 | UC-03, bước 3 | "Giá trị đã che theo FIN-03 vẫn che ở phần tóm tắt các trường đã đổi (bước 2) và ở bảng so sánh." | H07 |
| 35 | UC-03, bước 3 | "Lịch sử thay đổi không có nút "Hiện"." | H07, H15 |
| 36 | UC-03, bước 3 | "Muốn xem số đủ thì người có quyền "Sửa" đối tác bấm "Hiện" ở trang chi tiết đối tác, theo FIN-03" | H07 |
| 37 | UC-03, bước 4 | "Mốc dưới cùng là thao tác Thêm, cho biết ai thêm bản ghi và lúc nào" | H01, H14, H18; bản ghi nạp sẵn: E07, E16 |
| 38 | UC-03, A3 | "Bản ghi đã bị xóa" … "Không còn trang chi tiết, chỉ mở được lịch sử từ nhật ký truy cập." | E13, E30, E33 |
| 39 | UC-03, Theo tình huống | "Lịch sử thay đổi của hồ sơ nhân viên có mốc "Sửa · Tài khoản nhận lương"." | H29 |
| 40 | UC-03, Theo tình huống | "Người thao tác là người xác nhận." | H29 |
| 41 | UC-03, Theo tình huống | "Số tài khoản hiện dạng che" | H29 |
| 42 | UC-03, Theo tình huống | "Mốc Thêm, mốc Xóa ghi tên bản ghi con "Tên gọi khác" kèm tên gọi đó." | H04 |
| 43 | UC-03, Theo tình huống | "Ví dụ: mốc Xóa kèm tên "Cty Thiết bị An Phú"" | H04 |
| 44 | UC-03, E3 | "Các mốc vẫn hiện" … "Điều này đúng cả khi mở từ trang chi tiết lẫn từ nhật ký truy cập." | H09, E35 |
| 45 | UC-03, E3 | "Phần giá trị trước, giá trị sau hiện "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp"" | H09, E35 |
| 46 | QT, Số bị che | "Số của đối tác loại Cá nhân: số giấy tờ (kể cả số giấy tờ khác), mã số thuế, số tài khoản ngân hàng, theo FIN-03." | H07, E02 |
| 47 | QT, Số bị che | "Số tài khoản của nguồn tiền ngân hàng, theo FIN-02." | H15 |
| 48 | QT, Số bị che | "Hệ thống che cả khi người đổi có quyền thấy đủ số." | H07, H15 |
| 49 | QT, Số bị che | "Ví dụ: số tài khoản nguồn tiền đổi từ 0011009876543 sang 0011001234567, nhật ký ghi "*********6543" và "*********4567"." | H15 |
| 50 | QT, Dòng lương của bút toán | "Dòng lương của bút toán được che như ở FIN-13, cả trong giá trị trước, giá trị sau của nhật ký, phần Lịch sử thay đổi và tệp xuất." | H25 |
| 51 | QT, Dòng lương của bút toán | "Ví dụ: người giữ vai trò Xem báo cáo thấy dòng lương của bút toán gộp thành mỗi tài khoản một dòng tổng, ghi "Nhân viên (đã ẩn)"." | H25 |
| 52 | QT, Hủy bút toán | "Giá trị trước là trạng thái lúc hủy." … "Giá trị sau là Đã hủy, kèm lý do (bắt buộc)." | H24 |
| 53 | QT, Hủy bút toán | "Nhờ vậy lịch sử thay đổi của bút toán cho thấy đủ từng lần ghi sổ, sửa bút toán đã ghi sổ, hủy." | H22 |
| 54 | QT, Sửa bút toán đã ghi sổ | "bản trước (giá trị trước của dòng): bản chụp cả bút toán và các dòng trước khi sửa. Kèm mã kiểm tra bút toán, tổng phát sinh, người ghi sổ và thời điểm ghi sổ của lần ghi sổ trước." | H23 |
| 55 | QT, Sửa bút toán đã ghi sổ | "bản sau (giá trị sau của dòng): bản chụp cả bút toán sau khi sửa, kèm lý do sửa (bắt buộc)." | H23 |
| 56 | QT, Mở lại kỳ | "Thao tác Mở lại chỉ dùng cho **mở lại kỳ** ở FIN-02, loại đối tượng là **Kỳ kế toán**." | H26 |
| 57 | QT, Đổi chính sách | "Mức kiểm soát lập tay chọn lúc thêm tài khoản nằm trong dòng Thêm của tài khoản, không sinh dòng Đổi chính sách." | E14 |
| 58 | QT, Không ghi bằng thao tác Sửa | "Ba việc ở dòng "Sửa bút toán đã ghi sổ", "Đổi chính sách", "Xác nhận chênh lệch" không ghi bằng thao tác Sửa." | H23, H26; nơi ghi: US-01; Xác nhận chênh lệch: ngoài phạm vi, xem từ màn Nhật ký (US-02) |
| 59 | QT, Pháp nhân của dòng | "Riêng khi sửa dòng thiết lập theo pháp nhân trên đối tác (theo FIN-03), đó là dữ liệu của một pháp nhân, nên dòng nhật ký ghi pháp nhân đó." | H03, H09 |
| 60 | #133 | "Ghi đảo: Ghi đảo một bút toán (FIN-13)" | H27 |
| 61 | #131 | "Tên trường: Nhãn của ô đó trên màn của phân hệ gốc. Một trường có nhãn khác nhau ở nhiều màn thì lấy theo trang chi tiết, không có trang chi tiết thì theo biểu mẫu thêm, sửa" | E43 |
| 62 | #131 | "Giá trị trước, giá trị sau hiện như trên màn gốc. Ví dụ ô Có/Không hiện "Có", "Không", không hiện giá trị kỹ thuật." | E42 |
| 63 | #131 | "Sửa số ngày được nợ của đối tác DT00125: bảng so sánh hiện "Số ngày được nợ mặc định: 30 thành 45", đúng tên ô ở FIN-03 (Release 0)." | E43 |
| 64 | #137 | "Lịch sử thay đổi (FIN-21-UC-03): Tiêu đề hiện tên hiện tại của bản ghi. Tên nằm trong từng mốc, gồm tên bản ghi con, giữ đúng lúc ghi" | E09, H28 |
| 65 | F02-01, bước 5 | "Mục lịch sử hiện với tất cả những người có quyền "Xem" tài khoản ở FIN-02, không cần quyền ở FIN-21." | H12 |
| 66 | F02-03, bước 1 | "Dưới danh sách kỳ có phần "Lịch sử thay đổi" của năm" … "Phần này hiện với tất cả những người có quyền "Xem" trên FIN-02, không cần quyền ở FIN-21." | H17, H20 |
| 67 | F02-03, bước 1 | "Nút "Lịch sử" ở từng kỳ là việc khác, chỉ hiện các lần khóa, mở lại của kỳ đó" | E28 |
| 68 | F02-03, 3f | "Tệp được gắn, nhãn "Thiếu tệp" mất, thay đổi hiện trong Lịch sử thay đổi của năm" | H18 |
| 69 | F02-16, bước 1 | "Bấm vào một dòng nguồn tiền, ngoài các nút và liên kết của dòng, thì hệ thống mở nguồn tiền đó ở dạng chỉ xem, đủ các trường của bảng Thông tin lưu." | H13, E19 |
| 70 | F02-16, bước 1 | "Số tài khoản che như ở danh sách." | H16 |
| 71 | F02-16, bước 1 | "Trong lịch sử, số tài khoản che với tất cả người xem và không có nút "Hiện"." | H15 |
| 72 | F02-16, bước 1 | "Nguồn tiền Ngừng dùng, pháp nhân đang ngừng hoạt động thì vẫn mở xem được" | E20 |
| 73 | F03, bước 3 | "Dòng của thiết lập theo pháp nhân thuộc pháp nhân mà người xem không có quyền Xem trên FIN-03 vẫn hiện mốc" | H09 |
| 74 | F03, bước 3 | "Phần này gồm thay đổi của đối tác (gồm cả mốc Sửa khi mã mới có hiệu lực), **tài khoản ngân hàng**, **thiết lập theo pháp nhân**, **tên gọi khác** (thêm, xóa), mã cũ (xóa, bước 7) và tệp đính kèm (Gắn tệp, Sửa tệp, Gỡ tệp)." | H01 đến H06, H10 |
| 75 | F03, bước 3 | "Lần gửi, duyệt, từ chối, rút đề nghị đổi mã không có dòng riêng ở đây, chỉ xem ở phần Yêu cầu đổi mã; riêng mã mới có hiệu lực là một mốc Sửa." | H06, E01 |
| 76 | F03, bước 7 | "lần xóa hiện ở Lịch sử thay đổi (bước 3), là một mốc Sửa của đối tác, cột trường đã đổi ghi "Mã cũ: bỏ DT00131"" | H05 |
| 77 | F03, kiểm thêm 1 | "Có mốc Sửa với trường đã đổi "Số ngày được nợ phải trả tại Mindra: 30 thành 45"." | H03 |
| 78 | F03, kiểm thêm 2 | "Có một mốc Sửa với trường đã đổi "Mã: DT00125 thành DT00125A"." | H06 |
| 79 | F03, kiểm thêm 3 | "Số tài khoản hiện dạng che ở cột trường đã đổi và bảng so sánh, với cả hai người." … "Trưởng bộ phận kinh doanh không có nút "Hiện" ở đó." | H07 |
| 80 | F03, kiểm thêm 6 | "Giám đốc Mindra vẫn thấy mốc, còn phần giá trị trước, giá trị sau hiện "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp"" | H09 |
| 81 | F03, ngoại lệ 1e | "Mở trang chi tiết của một đối tác đã xóa, ví dụ bằng đường dẫn cũ: hiện "Không tìm thấy đối tác DT00019. Hãy quay về danh sách rồi chọn lại"" | E13 |

## Test cases

### Đối tác: thẻ Lịch sử thay đổi ở trang chi tiết

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | Chính, bước 1, 2, 4 | Đối tác DT00125 được thêm rồi sửa tên và sửa địa chỉ ở hai lần lưu; KTT gọi `GET /partners/:id/history` và mở trang chi tiết. Kiểm: e2e, test frontend, app thật | Thẻ "Lịch sử thay đổi" có ba mốc, mới nhất ở trên; mỗi lần lưu một mốc có thời điểm, người thao tác, thao tác, tóm tắt "tên trường: giá trị trước thành giá trị sau"; mốc dưới cùng là Thêm kèm người thêm và thời điểm | PENDING | |
| H02 | bước 1, bản ghi con | KTT thêm một tài khoản ngân hàng cho DT00125 (Tổ chức), sửa chi nhánh, đặt mặc định, ngừng dùng, rồi xóa; mở thẻ lịch sử. Kiểm: e2e (dòng chỉ có `partnerId` trong giá trị), app thật | Mỗi việc một mốc trên cùng dòng thời gian với mốc của đối tác, đúng thứ tự; mỗi mốc ghi tên bản ghi con "Tài khoản ngân hàng" kèm số tài khoản | PENDING | |
| H03 | bước 1; F03 kiểm thêm 1 | KTT đổi số ngày được nợ phải trả của DT00125 tại MDR từ 30 thành 45; mở thẻ lịch sử khi đang làm việc ở HL. Kiểm: e2e, app thật | Có mốc Sửa với trường đã đổi "Số ngày được nợ phải trả tại Mindra: 30 thành 45"; KTT thấy đủ giá trị vì có Xem FIN-03 ở MDR | PENDING | |
| H04 | Theo tình huống, tên gọi khác | KTT làm "Cty Thiết bị An Phú" thành tên gọi khác của DT00125 bằng "Dùng đối tác này", rồi xóa tên gọi khác đó. Kiểm: e2e, app thật | Có mốc Thêm và mốc Xóa, cả hai ghi tên bản ghi con "Tên gọi khác" kèm tên "Cty Thiết bị An Phú" | PENDING | |
| H05 | F03 bước 7 | DT00131 là mã cũ lưu từ dòng nhập Excel của DT00125; KTT xóa mã cũ đó. Kiểm: e2e, app thật | Có một mốc Sửa của đối tác, trường đã đổi ghi "Mã cũ: bỏ DT00131" | PENDING | |
| H06 | F03 kiểm thêm 2 | Yêu cầu đổi mã DT00125 thành DT00125A được gửi và người duyệt cuối duyệt xong; mở thẻ lịch sử của DT00125A. Kiểm: e2e | Có đúng một mốc Sửa với trường đã đổi "Mã: DT00125 thành DT00125A"; lần gửi, lần duyệt không có mốc riêng | PENDING | |
| H07 | bước 3; QT Số bị che; F03 kiểm thêm 3 | Đối tác Cá nhân NCC-05 đã đổi số tài khoản ngân hàng, số giấy tờ, số giấy tờ khác, mã số thuế; TBP (chỉ Xem) và KTT (có Sửa) lần lượt mở thẻ lịch sử và bảng so sánh. Kiểm: e2e (trả lời không chứa số đủ), app thật | Cả hai thấy bốn số ở dạng che, chỉ còn 4 chữ số cuối, ở tóm tắt, ở tên bản ghi con và ở bảng so sánh; thẻ không có nút "Hiện"; nút "Hiện" ở phần thông tin của trang vẫn có với KTT và vẫn ghi một dòng Hiện; TBP không có nút đó | PENDING | |
| H08 | bước 3 | KTT bấm vào mốc sửa ba trường của DT00125 | Bảng so sánh mở ngay dưới mốc, đủ ba trường với giá trị trước và giá trị sau; bấm lần nữa thì đóng (cùng cách với US-04 E10) | PENDING | |
| H09 | E3; F03 kiểm thêm 6 | KTT vừa sửa số ngày được nợ phải trả tại HL của DT00125 từ 45 thành 60; GĐM (không có Xem FIN-03 ở HL) mở thẻ lịch sử của DT00125 ở MDR và bấm mốc đó. Kiểm: e2e (trả lời không chứa giá trị), app thật | GĐM thấy mốc với thời điểm, người thao tác, thao tác; phần giá trị trước, giá trị sau hiện MSG-CHUNG-56; mốc không mở được bảng so sánh; KTT thấy đủ giá trị | PENDING | |
| E01 | bước 1, dòng bị loại | Trên DT00125: bấm "Hiện" một số; một người thiếu quyền gọi lệnh sửa (bị từ chối); xuất danh bạ; gửi, từ chối, rút một yêu cầu đổi mã; gửi một đề xuất gộp; đổi tên một nhóm đối tác. Kiểm: e2e | Không việc nào sinh mốc; số mốc ở dòng đếm không đổi | PENDING | |
| E02 | QT Số bị che, đối tác Tổ chức | Đối tác Tổ chức đổi mã số thuế và số tài khoản ngân hàng; TBP mở thẻ lịch sử. Kiểm: e2e | Hai số hiện đủ, không che: việc che chỉ áp cho đối tác loại Cá nhân | PENDING | |
| E03 | QT Số bị che, đổi loại; dữ liệu cũ | NCC-05 đổi số tài khoản khi còn là Cá nhân (một dòng ghi trước US-01, số lưu mã hóa; một dòng ghi sau, số lưu che), rồi được đổi loại thành Tổ chức và đổi số tài khoản lần nữa. Kiểm: e2e | Hai mốc lúc còn Cá nhân vẫn hiện số che; mốc sau khi là Tổ chức hiện đủ số; không mốc nào lỗi đọc | PENDING | |
| E04 | Trạng thái Đã gộp | DT00126 được gộp vào DT00125; mở thẻ lịch sử của từng đối tác. Kiểm: e2e, app thật | DT00126: trang còn mở được, thẻ có mốc Sửa đổi trạng thái thành Đã gộp; DT00125: có mốc Thêm ghi "Tên gọi khác" kèm tên của DT00126 | PENDING | |
| E05 | A1 | DT00125 có 21 mốc, trong đó 9 mốc của bản ghi con; rồi một đối tác có đúng 20 mốc. Kiểm: e2e, test frontend | 21 mốc: hiện 20 mốc mới nhất và nút "Xem thêm", bấm thì nối mốc thứ 21, nút ẩn; đúng 20 mốc: không có nút; mốc của bản ghi con được đếm như mốc của đối tác | PENDING | |
| E06 | bước 2; E1 | Ở thẻ của DT00125: nhập Từ ngày là ngày có mốc tài khoản ngân hàng lúc 23:59 và mốc của đối tác lúc 00:00 hôm sau; rồi nhập khoảng ngày không có mốc. Kiểm: e2e, test frontend | Lọc một phía theo giờ Việt Nam, mốc của bản ghi con và của đối tác lọc cùng nhau; khoảng không có mốc hiện "Không tìm thấy kết quả phù hợp" | PENDING | |
| E07 | bước 4, bản ghi nạp sẵn (đề xuất, chờ BA: Q4 của US-04) | Mở thẻ lịch sử của Khách lẻ (nạp sẵn, chưa ai sửa) | Thẻ hiện "Chưa có thay đổi nào"; không có mốc Thêm, như vai trò nạp sẵn ở TC-08 E79 | PENDING | |
| E08 | A2 | Đối tác do một lượt nhập Excel thêm; mở thẻ lịch sử. Kiểm: e2e | Mốc Thêm ghi người thao tác là người tải tệp của lượt nhập; không mốc nào để trống người thao tác | PENDING | |
| E09 | #137 | DT00125 đổi tên từ "Công ty Minh An" thành "Công ty Minh An Phát"; một tài khoản ngân hàng của nó được đổi số sau khi đã có mốc sửa chi nhánh. Kiểm: e2e, app thật | Tiêu đề trang ghi tên hiện tại; mốc đổi tên ghi tên cũ thành tên mới; mốc sửa chi nhánh trước đó vẫn ghi số tài khoản lúc ghi | PENDING | |
| E10 | Bảo mật ở đầu vào; hiển thị | Đối tác có ghi chú chứa `<script>` và thẻ HTML, tên dài 255 ký tự; sửa ghi chú; mở thẻ và bảng so sánh | Chữ hiện nguyên văn, không chạy thành mã; tên dài xuống dòng trong ô, không tràn khỏi thẻ | PENDING | |
| E11 | Đồng thời, `upTo` | DT00125 có 25 mốc; KTT mở thẻ (20 mốc đầu); người khác thêm một tài khoản ngân hàng; KTT bấm "Xem thêm". Kiểm: e2e | Năm mốc cũ hơn nối xuống dưới, không mốc nào lặp, không mốc nào mất; mốc mới chỉ hiện sau khi mở lại thẻ | PENDING | |
| E12 | Tải lớn | Dựng thẳng một đối tác có 2.000 dòng nhật ký, một nửa là dòng của bản ghi con; gọi trang đầu và trang cuối. Kiểm: e2e | Mỗi lời gọi trả về dưới 1 giây trên máy chạy test; không đạt thì báo lại theo quyết định K2 của plan.md | PENDING | |
| E13 | A3; F03 ngoại lệ 1e | KTT xóa một đối tác chưa dùng có một tài khoản ngân hàng Cá nhân; mở trang chi tiết bằng đường dẫn cũ; gọi thẳng `GET /partners/:id/history`; rồi mở lịch sử của đối tác đó từ màn Nhật ký. Kiểm: e2e, app thật (phần màn Nhật ký chờ US-02, US-04) | Trang hiện câu 1e, không có thẻ lịch sử; route trả 404; khung ở màn Nhật ký hiện câu A3, mốc trên cùng là Xóa kèm toàn bộ giá trị trước khi xóa, số tài khoản ở dạng che | PENDING | |

### Tài khoản kế toán: phần Lịch sử thay đổi ở khung chi tiết

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H11 | #130; F02-01 bước 5 | KTT thêm tài khoản 64173, sửa tên, bật theo dõi đối tượng ở hai lần lưu; bấm 64173 ở Hệ thống tài khoản. Kiểm: e2e route đang có, test frontend, app thật | Khung chi tiết có phần "Lịch sử thay đổi" dùng khung chung: hai ô Từ ngày, Đến ngày để trống, ba mốc mới nhất ở trên, mốc dưới cùng là Thêm kèm người làm và thời điểm (giữ kết quả của TC-01 H23) | PENDING | |
| H12 | Quyền; #130 ví dụ; F02-01 bước 5 | TV (Xem FIN-02, không có Xem FIN-21) mở chi tiết tài khoản 1111. Kiểm: e2e, app thật | TV vẫn thấy phần "Lịch sử thay đổi" và các mốc có giá trị | PENDING | |
| E14 | QT Đổi chính sách | KTT thêm một tài khoản và chọn mức kiểm soát lập tay ngay lúc thêm; mở lịch sử. Kiểm: e2e | Mức kiểm soát nằm trong bảng so sánh của mốc Thêm; không có mốc Đổi chính sách | PENDING | |
| E15 | A1; bước 2 | Tài khoản có 21 mốc: bấm "Xem thêm"; nhập Từ ngày sau Đến ngày; gõ ngày 31/02/2027. Kiểm: test frontend | 20 mốc và nút "Xem thêm", bấm thì nối mốc thứ 21; ngày ngược: không lọc, hiện câu chuẩn của FIN-01; ngày không có thật: MSG-CHUNG-16, giữ danh sách cũ (các hành vi này lần đầu có ở khung chi tiết tài khoản) | PENDING | |
| E16 | bước 4, bản ghi nạp sẵn (đề xuất, chờ BA: Q4 của US-04) | Mở chi tiết một tài khoản nạp sẵn chưa ai sửa | Phần lịch sử hiện "Chưa có thay đổi nào" (giữ câu `detail.historyEmpty` đang có nếu trùng chữ) | PENDING | |
| E17 | Mạng chậm | Bấm tài khoản A, lần đọc lịch sử chậm; bấm ngay tài khoản B. Kiểm: test frontend | Khung của B không lúc nào hiện mốc của A; khi trả lời của A về sau thì bị bỏ | PENDING | |
| E18 | Trạng thái đổi khi trang đang mở | Đang mở chi tiết tài khoản thì người khác xóa tài khoản đó; phần lịch sử đọc lại (404). Kiểm: test frontend | Phần lịch sử ẩn, không hiện câu lỗi đọc; khung chi tiết xử lý như trước story | PENDING | |
| R11 | Trạng thái của giao diện, đọc lại lỗi | Phần lịch sử đang có mốc; lần đọc lại trả 500, rồi 403. Kiểm: test frontend | Các mốc đang có giữ nguyên, câu báo lỗi và nút "Tải lại" hiện bên dưới; cây tài khoản, khung chi tiết và biểu mẫu đang mở không đổi (giữ kết quả của TC-01 E32) | PENDING | |
| R12 | Quyền, API | QT gọi `GET /accounts/:id/history`; người có Sửa FIN-02 mà thiếu Xem gọi cùng route. Kiểm: e2e | Cả hai bị từ chối đúng mã như các route FIN-02 khác, không trả mốc nào, mỗi lần đúng một dòng Bị từ chối | PENDING | |

### Nguồn tiền: màn mở một nguồn tiền và phần Lịch sử thay đổi

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H13 | F02-16 bước 1 | KTT bấm vào một dòng nguồn tiền ngân hàng, ngoài các nút và liên kết của dòng. Kiểm: test frontend, app thật | Mở nguồn tiền đó ở dạng chỉ xem, đủ các trường của bảng Thông tin lưu, không ô nào sửa được, không có nút "Lưu"; bên dưới là phần "Lịch sử thay đổi"; hộp có nút "Đóng" | PENDING | |
| H14 | Chính, bước 1, 2, 4 | Nguồn tiền được thêm, đổi tên, đổi người giữ quỹ, ngừng dùng ở bốn lần; gọi `GET /cash-sources/:id/history`. Kiểm: e2e, app thật | Bốn mốc mới nhất ở trên, mỗi mốc có tóm tắt trường đã đổi; mốc dưới cùng là Thêm | PENDING | |
| H15 | QT Số bị che; F02-16 bước 1 | Số tài khoản của nguồn tiền đổi từ 0011009876543 sang 0011001234567; KTT (thấy đủ số ở danh sách) và KT mở phần lịch sử. Kiểm: e2e (trả lời không chứa số đủ), app thật | Mốc ghi "*********6543" và "*********4567" với cả hai người, ở tóm tắt và bảng so sánh; phần lịch sử không có nút "Hiện" | PENDING | |
| H16 | Quyền; F02-16 bước 1; #130 | TV (chỉ Xem FIN-02, không có Xem FIN-21) bấm một dòng nguồn tiền ngân hàng. Kiểm: e2e, app thật | Hộp mở được; số tài khoản ở phần trường che như ở danh sách; phần lịch sử hiện đủ mốc | PENDING | |
| E19 | F02-16 bước 1, ngoài nút và liên kết | Trên một dòng: bấm "Sửa", "Đổi người giữ quỹ", liên kết "Xem sổ", nút "Hiện" của số tài khoản; bấm tiêu đề cột để sắp xếp. Kiểm: test frontend | Mỗi nút và liên kết làm đúng việc cũ của nó; hộp xem không mở | PENDING | |
| E20 | F02-16 bước 1 | Lọc ra một nguồn tiền Ngừng dùng rồi bấm dòng; chọn pháp nhân đang ngừng hoạt động rồi bấm một dòng. Kiểm: e2e, app thật | Cả hai trường hợp vẫn mở xem được và thấy phần lịch sử | PENDING | |
| E21 | Bàn phím và tiêu điểm | Tab tới một dòng nguồn tiền, bấm Enter; trong hộp bấm Tab hết vòng; bấm Esc; mở lại rồi đóng bằng nút X, nút "Đóng", bấm ra ngoài. Kiểm: test frontend, app thật | Enter mở hộp, tiêu điểm vào hộp và không lọt ra sau; Esc và ba cách còn lại đều đóng; tiêu điểm trả về dòng vừa bấm; mở lại thì hai ô ngày về trống | PENDING | |
| E22 | Thay đổi chờ Tổng giám đốc xác nhận (đề xuất, chờ BA: Q2) | KTT gửi đề nghị đổi số tài khoản của một nguồn tiền; mở phần lịch sử; Tổng giám đốc xác nhận; mở lại. Kiểm: e2e | Lúc còn chờ: chưa có mốc; sau khi xác nhận: có một mốc Sửa mang giá trị trước và sau; lần gửi và lần xác nhận không có mốc riêng | PENDING | |
| E23 | bước 1, dòng bị loại | KT bấm "Hiện" số tài khoản ở danh sách rồi mở phần lịch sử. Kiểm: e2e | Lần bấm "Hiện" không sinh mốc | PENDING | |
| E24 | Hiển thị, giá trị trống | Nguồn tiền tiền mặt (không có ngân hàng, số tài khoản) được đổi tên; mở bảng so sánh của mốc Thêm | Trường không có giá trị hiện theo cách của khung chung (US-04 E04), không hiện chữ kỹ thuật | PENDING | |
| E25 | Trạng thái của giao diện, lần đọc của hộp | Bấm một dòng khi lần đọc nguồn tiền chậm; rồi khi lần đọc trả 500. Kiểm: test frontend | Đang chờ: dấu chờ, hộp chưa hiện trường rỗng; lỗi: MSG-CHUNG-35 kèm nút "Tải lại", bấm thì đọc lại đúng nguồn tiền đó | PENDING | |
| E26 | Trạng thái đổi khi trang đang mở | Hộp xem đang mở thì người khác xóa nguồn tiền (Ngừng dùng, chưa dùng); bấm "Xem thêm" hoặc mở lại hộp. Kiểm: test frontend | Không hiện mốc cũ như còn hiệu lực; hộp báo bằng câu không tìm thấy đang dùng ở màn Nguồn tiền; danh sách tải lại không còn dòng đó | PENDING | |
| E27 | Nhiều tab | Tab A ở HL đang mở màn Nguồn tiền; tab B chuyển sang MDR; ở tab A bấm một dòng nguồn tiền của HL. Kiểm: app thật | Tab A xử lý như các màn FIN-02 khác khi pháp nhân đang làm việc đã đổi; không hiện mốc của nguồn tiền HL dưới tên MDR | PENDING | |
| R13 | Quyền, API | NS (không ô nào của FIN-02) và người chưa đăng nhập gọi `GET /cash-sources/:id/history`. Kiểm: e2e | NS: 403, không mốc nào, đúng một dòng Bị từ chối; chưa đăng nhập: 401, không dòng nhật ký | PENDING | |
| R14 | Quyền, dữ liệu | KT đang làm việc ở HL gọi route với mã nguồn tiền của MDR. Kiểm: e2e | 404 như nguồn tiền không có; không mốc nào | PENDING | |
| R15 | Quyền, thiếu ô Xem | Người có ô Sửa FIN-02 mà không có ô Xem gọi ba route `history` của FIN-02. Kiểm: e2e | Cả ba trả 403, mỗi lần một dòng Bị từ chối | PENDING | |

### Năm tài chính: phần Lịch sử thay đổi dưới danh sách kỳ

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H17 | F02-03 bước 1 | KTT bấm vào dòng năm 2027 ở danh sách năm (ngoài hai nút thao tác). Kiểm: test frontend, app thật | Mở danh sách kỳ của năm; dưới danh sách kỳ có phần "Lịch sử thay đổi" của năm | PENDING | |
| H18 | Chính; F02-03 3f | Năm 2027 được mở, sửa chế độ kế toán của version MISA, rồi gắn tệp báo cáo lần đầu khi đang có nhãn "Thiếu tệp"; gọi `GET /fiscal-years/:id/history`. Kiểm: e2e, app thật | Ba mốc mới nhất ở trên; lần gắn tệp báo cáo có mốc riêng; mốc dưới cùng là Thêm kèm người mở năm | PENDING | |
| H19 | Trạng thái của năm | KTT khóa kỳ cuối của năm 2026 (năm thành Đã khóa), rồi mở lại kỳ đó. Kiểm: e2e | Lịch sử của năm có hai mốc Sửa đổi trạng thái của năm, người thao tác là người khóa và người mở lại | PENDING | |
| H20 | Quyền; F02-03 bước 1; #130 | TV (Xem FIN-02, không có Xem FIN-21) mở trang kỳ của năm 2027. Kiểm: e2e, app thật | TV thấy phần "Lịch sử thay đổi" của năm | PENDING | |
| E28 | F02-03 bước 1, nút "Lịch sử" của kỳ (phần mốc của kỳ: đề xuất, chờ BA: Q1) | Kỳ 01/2027 được khóa rồi mở lại; mở hộp "Lịch sử" của kỳ; xem phần lịch sử của năm. Kiểm: e2e, app thật | Hộp "Lịch sử" của kỳ như trước story: các lần khóa, mở lại của kỳ đó; phần lịch sử của năm không có mốc Khóa kỳ, Mở lại của từng kỳ | PENDING | |
| E29 | Thay đổi chờ Tổng giám đốc xác nhận (đề xuất, chờ BA: Q2) | KTT đổi ngày phát hành của năm (luồng 3c, chờ xác nhận); mở phần lịch sử; Tổng giám đốc xác nhận. Kiểm: e2e | Lúc còn chờ: chưa có mốc; sau khi xác nhận: một mốc Sửa | PENDING | |
| E30 | A3 | KTT xóa một năm còn trống; mở trang kỳ của năm bằng đường dẫn cũ; gọi thẳng route. Kiểm: e2e, app thật | Trang hiện trạng thái không tìm thấy như trước story, không có phần lịch sử; route trả 404; lịch sử của năm chỉ mở được từ màn Nhật ký, có câu A3 | PENDING | |
| E31 | Hai vùng độc lập | Ở trang kỳ: đổi ô lọc trạng thái kỳ; rồi nhập Từ ngày ở phần lịch sử. Kiểm: test frontend | Lọc kỳ không làm đổi phần lịch sử; lọc ngày của lịch sử không làm đổi danh sách kỳ và không đọc lại danh sách kỳ | PENDING | |
| E32 | Pháp nhân ngừng hoạt động | MDR đang ngừng hoạt động; KTT chọn MDR, mở trang kỳ của một năm. Kiểm: e2e, app thật | Vẫn xem được danh sách kỳ và phần lịch sử của năm; không có nút ghi | PENDING | |
| R17 | Quyền, API và dữ liệu | NS gọi `GET /fiscal-years/:id/history`; KT ở HL gọi với mã năm của MDR. Kiểm: e2e | NS: 403 và một dòng Bị từ chối; năm của MDR: 404, không mốc nào | PENDING | |
| R18 | Trạng thái của giao diện, lỗi tải | Lần đọc lịch sử của năm trả 500 trong khi danh sách kỳ đọc được. Kiểm: test frontend | Phần lịch sử hiện MSG-CHUNG-35 và nút "Tải lại"; danh sách kỳ và các nút của kỳ vẫn dùng được | PENDING | |

### Bút toán, kỳ kế toán và tham số: lịch sử đang có và lối từ màn Nhật ký

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H21 | #130, bổ sung 2 | TV (Xem FIN-13, không có Xem FIN-21) mở BT-2027-00012 đã sửa sau ghi sổ. Kiểm: `journal-entry-reads` e2e, app thật | Trang chi tiết có phần "Lịch sử sửa" như trước story, không có phần "Lịch sử thay đổi" mới; TV không có lối nào tới khung lịch sử của màn Nhật ký | PENDING | |
| H22 | bước 1; QT Hủy bút toán | Một bút toán được lập nháp, ghi sổ, sửa sau ghi sổ, ghi sổ lại, rồi hủy; KTT ở màn Nhật ký bấm một dòng của bút toán rồi "Xem lịch sử bản ghi". Kiểm: e2e route của US-04, app thật | Dòng thời gian gồm đủ từng lần Ghi sổ, Sửa bút toán đã ghi sổ, Hủy, mới nhất ở trên; mốc dưới cùng là Thêm | PENDING | |
| H23 | QT Sửa bút toán đã ghi sổ; bước 1 dòng Nợ Có (tên bản ghi con: đề xuất, chờ BA: Q3) | BT-2027-00012 ghi 12.500.000 đồng, sửa thành 12.050.000 đồng với lý do "Nhập nhầm số tiền"; KTT mở bảng so sánh của mốc đó. Kiểm: e2e | Thao tác của mốc là "Sửa bút toán đã ghi sổ", không phải "Sửa"; bản trước ghi 12.500.000 kèm mã kiểm tra bút toán, tổng phát sinh, người ghi sổ và thời điểm ghi sổ; bản sau ghi 12.050.000 kèm lý do; các dòng Nợ Có hiện trong bảng so sánh theo số thứ tự dòng | PENDING | |
| H24 | QT Hủy bút toán | KTT hủy một bút toán đã ghi sổ với lý do; mở mốc Hủy từ màn Nhật ký. Kiểm: e2e | Giá trị trước là trạng thái lúc hủy; giá trị sau là Đã hủy kèm lý do; các mốc trước đó giữ nguyên | PENDING | |
| H25 | QT Dòng lương của bút toán | Bút toán lương có ba dòng nhân viên trên hai tài khoản; người có Xem FIN-21 và Xem FIN-13 nhưng không được thấy dòng lương theo FIN-13 mở lịch sử của bút toán từ màn Nhật ký; rồi KTT mở. Kiểm: e2e (trả lời không chứa tên và số của từng nhân viên) | Người thứ nhất thấy dòng lương gộp thành mỗi tài khoản một dòng tổng, ghi "Nhân viên (đã ẩn)", ở cả bản trước và bản sau; KTT thấy từng dòng | PENDING | |
| H26 | QT Mở lại kỳ, Đổi chính sách, Không ghi bằng thao tác Sửa; #130 | KTT khóa rồi mở lại kỳ 01/2027; đổi tham số kiểm soát Hạn khóa kỳ; ở màn Nhật ký mở lịch sử của kỳ và của tham số. Kiểm: e2e | Lịch sử của kỳ có mốc "Khóa kỳ" và "Mở lại"; lịch sử của tham số có mốc "Đổi chính sách" kèm giá trị trước và sau; không mốc nào trong ba việc này hiện thao tác "Sửa" | PENDING | |
| H27 | #133, Ghi đảo | KTT ghi đảo một bút toán; mở lịch sử của bút toán gốc từ màn Nhật ký. Kiểm: e2e | Có mốc "Ghi đảo" trên bút toán gốc | PENDING | |
| H28 | #137, ví dụ bút toán | Một bút toán được lập nháp với số chứng từ PKT-2027-00012 rồi ghi sổ thành BT-2027-00012; KTT bấm dòng Ghi sổ ở màn Nhật ký rồi "Xem lịch sử bản ghi". Kiểm: e2e | Khung gom đủ mốc của bút toán, cả mốc lúc còn nháp: lịch sử gom theo bản ghi, không theo chữ hiện trên dòng; tiêu đề khung ghi số bút toán hiện tại | PENDING | |
| E33 | A3, bút toán nháp bị xóa | Một bút toán nháp bị xóa; KTT mở lịch sử của nó từ màn Nhật ký. Kiểm: e2e | Khung hiện câu A3; mốc trên cùng là Xóa kèm toàn bộ giá trị trước khi xóa; tên hiện số chứng từ lúc ghi | PENDING | |
| E34 | Dữ liệu cũ, dòng `JOURNAL_ENTRY_ATTACHMENT` | Bút toán có dòng gắn và gỡ tệp ghi trước US-06 (loại đối tượng cũ); KTT mở lịch sử từ màn Nhật ký. Kiểm: e2e với dòng dựng thẳng | Hai dòng hiện thành mốc "Gắn tệp" và "Gỡ tệp" của bút toán, đúng thứ tự thời gian; không dòng nào bị bỏ sót hay hiện tên kỹ thuật | PENDING | |
| E35 | E3, bút toán | TN (Xem FIN-21, không có Xem FIN-13) mở lịch sử của một bút toán từ màn Nhật ký. Kiểm: e2e | Các mốc vẫn hiện; phần giá trị là MSG-CHUNG-56; dòng lương không lộ qua tóm tắt | PENDING | |
| E36 | E2, kỳ khóa sẵn | Kỳ khóa sẵn trước kỳ đầu tiên dùng Finny (không có người khóa, không có lịch sử khóa); KTT gọi route của US-04 với mã kỳ đó. Kiểm: e2e | Trả lời không có mốc Khóa kỳ nào; khung hiện "Chưa có thay đổi nào" | PENDING | |
| R19 | Quyền, dữ liệu | KT (chỉ Xem FIN-21 ở HL) gọi `GET /audit-logs/record-history` với mã một bút toán, một nguồn tiền, một năm tài chính của MDR. Kiểm: e2e | Mỗi lời gọi trả 200 không mốc nào, như bản ghi không có (quyết định D8 của US-04) | PENDING | |

### Hồ sơ nhân viên: mốc Tài khoản nhận lương

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H29 | Theo tình huống, tài khoản nhận lương | Nhân viên tự gửi đề nghị đổi tài khoản nhận lương; NS xác nhận ở FIN-01; NS mở thẻ Lịch sử thay đổi của hồ sơ. Kiểm: `payroll-requests` e2e, app thật | Có mốc "Sửa · Tài khoản nhận lương"; người thao tác là NS, không phải nhân viên; số tài khoản trước và sau ở dạng che | PENDING | |
| E37 | Tài khoản nhận lương, không xác nhận | Một đề nghị bị từ chối, một đề nghị được nhân viên rút. Kiểm: e2e | Hồ sơ không có mốc nào của hai đề nghị đó | PENDING | |
| E38 | Tài khoản nhận lương, đề nghị gỡ tài khoản | Đề nghị gỡ tài khoản nhận lương được xác nhận. Kiểm: e2e | Có mốc "Sửa · Tài khoản nhận lương"; giá trị trước là số che, giá trị sau để trống theo cách của khung chung | PENDING | |

### Giao diện, bàn phím, ngôn ngữ

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H30 | UI, lớp 0, 1: trang chi tiết đối tác | KTT mở trang chi tiết DT00125 có đủ các phần | Thẻ "Lịch sử thay đổi" đứng sau Thông tin chung, Tài khoản ngân hàng và trước phần Yêu cầu đổi mã, đúng thứ tự của F03 bước 1; thẻ có tiêu đề, hai ô ngày, bảng năm cột của khung chung (Thời điểm, Người thao tác, Việc, Trước, Sau) | PENDING | |
| H31 | UI, lớp 2: giá trị mặc định | Mở lần lượt bốn nơi hiện. Kiểm: test bảng ở frontend | Ở cả bốn nơi: hai ô ngày để trống, hiện tối đa 20 mốc mới nhất, không mốc nào mở sẵn bảng so sánh, nút "Xem thêm" chỉ có khi còn mốc | PENDING | |
| H32 | UI, lớp 0 đến 3: hộp xem nguồn tiền | KTT mở hộp xem của một nguồn tiền ngân hàng và một nguồn tiền tiền mặt | Tiêu đề hộp ghi mã và tên nguồn tiền; các trường xếp theo thứ tự của biểu mẫu Sửa, nhãn trùng nhãn biểu mẫu; trường không áp dụng cho loại nguồn thì không hiện; phần "Lịch sử thay đổi" nằm dưới các trường; chỉ có nút "Đóng" | PENDING | |
| H33 | UI, lớp 0, 1: trang kỳ của năm và khung chi tiết tài khoản | Mở trang kỳ của năm 2027; mở chi tiết tài khoản 6417 | Trang kỳ: phần "Lịch sử thay đổi" nằm dưới danh sách kỳ, có tiêu đề riêng; khung tài khoản: phần lịch sử nằm ở vị trí của danh sách lịch sử cũ, các phần khác của khung không đổi | PENDING | |
| E39 | UI, trạng thái của giao diện | Với từng nơi trong bốn nơi: lần đọc đang chờ; bản ghi không có mốc; lọc khoảng ngày không có mốc; "Xem thêm" lỗi. Kiểm: test bảng ở frontend | Đang chờ: dấu chờ; không có mốc: "Chưa có thay đổi nào"; lọc không ra: "Không tìm thấy kết quả phù hợp"; "Xem thêm" lỗi: các mốc đang có giữ nguyên, câu báo lỗi và nút thử lại ở dưới | PENDING | |
| E40 | UI, bàn phím | Ở từng nơi: Tab qua Từ ngày, Đến ngày, từng mốc, "Xem thêm"; Enter và Space trên một mốc; gõ ngày rồi Enter. Kiểm: test frontend, app thật | Thứ tự Tab theo thứ tự nhìn thấy; Enter, Space mở và đóng bảng so sánh; ô ngày cập nhật khi Enter hoặc rời ô | PENDING | |
| E41 | UI, khả năng tiếp cận | Đọc cây truy cập của bốn nơi và của hộp xem nguồn tiền. Kiểm: test frontend | Mỗi phần lịch sử có tên vùng; ô ngày có nhãn; mốc mở được có vai trò nút và trạng thái mở, đóng; hộp có vai trò hộp thoại và tên; dòng nguồn tiền bấm được có tên đọc được | PENDING | |
| E42 | UI, hiển thị giá trị; #131 | Đối tác đổi ô Nước ngoài, hạn mức công nợ 1.500.000.000, số ngày được nợ; năm đổi ngày phát hành; nguồn tiền đổi loại tiền. Kiểm: test frontend | Ô Có/Không hiện "Có", "Không"; tiền dùng dấu chấm phân cách nghìn; ngày dạng dd/mm/yyyy; giá trị tham chiếu (tài khoản kế toán, người giữ quỹ, ngân hàng, pháp nhân nội bộ) hiện mã và tên, không hiện mã định danh | PENDING | |
| E43 | UI, tên trường; #131 | Với từng trường nhật ký ghi của đối tác, tài khoản ngân hàng, thiết lập theo pháp nhân, nguồn tiền, năm tài chính: sửa trường đó rồi xem tóm tắt. Kiểm: test bảng ở backend và frontend, mỗi trường một dòng | Tên trường trùng nhãn của ô đó ở trang chi tiết (không có thì ở biểu mẫu thêm, sửa) của phân hệ gốc; ví dụ "Số ngày được nợ mặc định: 30 thành 45"; trường không có trên màn nào dùng tên trong danh sách gửi BA duyệt; không trường nào hiện tên kỹ thuật | PENDING | |
| E44 | UI, ngôn ngữ | Chuyển sang tiếng Anh, mở bốn nơi, mở một bảng so sánh, một mốc E3, một lần lọc không ra. Kiểm: `pnpm i18n:check`, app thật | Tiêu đề, nhãn mốc, "Tên gọi khác", "Tài khoản ngân hàng", tên trường, giá trị Có/Không, câu E1, E2, MSG-CHUNG-56 đều bằng tiếng Anh; không còn chữ chưa dịch; câu dài không vỡ bố cục | PENDING | |
| E45 | UI, phóng to thu nhỏ | Ở trang chi tiết đối tác và hộp xem nguồn tiền: đặt trình duyệt 75% rồi 150%. Kiểm: app thật | Phần lịch sử không vỡ: không đè chữ, không cắt nút, hộp vẫn cuộn được tới nút "Đóng" | PENDING | |
| E46 | UI, điều hướng | Mở thẳng địa chỉ trang chi tiết đối tác và trang kỳ của năm; tải lại; sang trang khác rồi Back; mở hộp xem nguồn tiền rồi tải lại trang. Kiểm: app thật | Phần lịch sử được đọc lại ở mỗi lần tới, không dùng mốc cũ trong bộ nhớ; tải lại trang Nguồn tiền thì hộp xem đóng | PENDING | |
| E47 | UI, chính mình vừa lưu | Ở trang chi tiết đối tác: thêm một tài khoản ngân hàng bằng hộp ngay trên trang. Ở khung tài khoản: sửa tên tài khoản. Ở trang kỳ: khóa kỳ cuối của năm. Kiểm: test frontend, app thật | Sau mỗi lần lưu thành công, phần lịch sử trên cùng trang có mốc mới ở trên cùng mà không cần tải lại trang | PENDING | |
| E48 | UI, mạng chậm | Mở trang chi tiết đối tác A, lần đọc lịch sử chậm; chuyển ngay sang đối tác B. Kiểm: test frontend | Thẻ của B không hiện mốc của A; trong lúc chờ hiện dấu chờ | PENDING | |

### Phân quyền của các route và thẻ mới

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| R01 | Quyền, API | NS (không ô nào của FIN-03) gọi `GET /partners/:id/history`. Kiểm: e2e | 403, không trả mốc nào, đúng một dòng Bị từ chối | PENDING | |
| R02 | Quyền, API | Người chưa đăng nhập gọi ba route mới. Kiểm: e2e | 401 ở cả ba, không dòng nhật ký nào | PENDING | |
| R03 | Quyền, quản trị viên và kiêm nhiệm | QT gọi `GET /partners/:id/history`; QT kiêm Quản lý ở MDR, đang làm việc ở MDR, gọi cùng route. Kiểm: e2e | QT không kiêm nhiệm: bị từ chối như route chi tiết đối tác; QT kiêm Quản lý: thấy các mốc theo ô Xem FIN-03 của vai trò Quản lý | PENDING | |
| R04 | Quyền, dữ liệu; bảo mật ở đầu vào | KTT gọi `GET /partners/:id/history` với mã không có, mã sai dạng, mã của một nguồn tiền. Kiểm: e2e | 404 hoặc 400 theo cách của route chi tiết đối tác; không mốc nào; câu báo không lộ tên bảng | PENDING | |
| R05 | Bảo mật ở đầu vào, tham số | Gọi ba route mới với `from` sai dạng, `page=0`, `limit=1000`, `upTo` là chữ, thêm tham số `objectType`. Kiểm: e2e | Tham số sai bị từ chối 400 như sáu route của US-04; tham số thừa không làm đổi bản ghi được đọc | PENDING | |
| R06 | Quyền, mất quyền giữa chừng | TBP đang mở thẻ lịch sử của đối tác thì bị tắt ô Xem FIN-03; bấm "Xem thêm". Kiểm: test frontend, app thật | Lời gọi kế tiếp bị từ chối; mốc cũ không còn hiện; trang xử lý như các màn FIN-03 khác khi mất quyền | PENDING | |
| R07 | Quyền, pháp nhân ngừng hoạt động | Pháp nhân đang làm việc đang ngừng hoạt động; KTT gọi `GET /partners/:id` và `GET /partners/:id/history`. Kiểm: e2e | Hai route cho cùng một kết quả (cùng mở được, hoặc cùng bị từ chối cùng mã) | PENDING | |
| R08 | Lỗi tải | Lần đọc lịch sử của đối tác mất mạng lúc mở; rồi mất mạng lúc "Xem thêm". Kiểm: test frontend | Lúc mở: MSG-CHUNG-35 và nút "Tải lại" trong thẻ, các thẻ khác của trang vẫn hiện; lúc "Xem thêm": các mốc đang có giữ nguyên, câu báo ở dưới | PENDING | |
| R09 | Phiên hết | Phiên bị kết thúc khi đang mở thẻ lịch sử của đối tác và hộp xem nguồn tiền; bấm "Xem thêm". Kiểm: test frontend | Về màn đăng nhập kèm câu báo của FIN-01; không nơi nào còn hiện mốc cũ | PENDING | |
| R10 | Bảo mật ở đầu vào, phương thức | Gửi POST, PUT, DELETE tới ba đường dẫn `history` mới. Kiểm: e2e | Không route nào nhận; không dòng nhật ký nào bị sửa hay xóa | PENDING | |
| R16 | Quyền, dữ liệu | KT (Xem FIN-02 chỉ ở HL) gọi `GET /accounts/:id/history` và `GET /fiscal-years/:id/history` với mã của MDR, rồi đổi `:id` trên địa chỉ trang kỳ sang năm của MDR. Kiểm: e2e, app thật | Hai route trả 404 như bản ghi không có; trang kỳ hiện trạng thái không tìm thấy, không có phần lịch sử | PENDING | |
| R20 | Quyền, giao diện | TV (không ô nào của FIN-21) và NS (không ô Xem FIN-03, FIN-02) lần lượt mở bằng đường dẫn trực tiếp: trang chi tiết đối tác, trang kỳ của năm, màn Nguồn tiền, Hệ thống tài khoản. Kiểm: test frontend, app thật | TV thấy phần lịch sử ở cả bốn nơi; NS không vào được trang nào, bị xử lý như trước story (về Trang chủ kèm câu báo), mỗi lần đúng một dòng Bị từ chối | PENDING | |
| R21 | Quyền, đã nghỉ việc | Người đã nghỉ việc mà tài khoản còn mở gọi bốn route `history`. Kiểm: e2e | Cả bốn bị từ chối `RESIGNED_PROFILE_ONLY` | PENDING | |
| R22 | Quyền, vai trò đổi giữa phiên | KT đang mở phần lịch sử của năm thì bị đổi vai trò; bấm "Xem thêm". Kiểm: e2e | Phiên kết thúc, lời gọi kế tiếp bị từ chối, về màn đăng nhập | PENDING | |

### Bề rộng cửa sổ

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| E49 | Responsive, 375 | Trang chi tiết đối tác, thẻ lịch sử có mốc đang mở bảng so sánh | Không vỡ: trang không cuộn ngang, bảng cuộn trong khung của thẻ, ô ngày và "Xem thêm" bấm được | PENDING | |
| E50 | Responsive, 768 | Như E49 | Không vỡ | PENDING | |
| E51 | Responsive, 1440 | Như E49 | Khớp khung chung của Figma 823:12096 và bố cục trang 383:23724; phần chưa có khung so theo câu chữ đặc tả | PENDING | |
| E52 | Responsive, 375 | Khung chi tiết tài khoản, phần lịch sử có 21 mốc | Không vỡ: khung chi tiết cuộn được tới "Xem thêm" | PENDING | |
| E53 | Responsive, 768 | Như E52 | Không vỡ | PENDING | |
| E54 | Responsive, 1440 | Như E52 | Phần lịch sử nằm gọn trong khung chi tiết, cây tài khoản bên cạnh không bị đẩy | PENDING | |
| E55 | Responsive, 375 | Hộp xem nguồn tiền ngân hàng, có mốc đang mở bảng so sánh | Hộp nằm gọn trong cửa sổ, cuộn được tới nút "Đóng" | PENDING | |
| E56 | Responsive, 768 | Như E55 | Không vỡ | PENDING | |
| E57 | Responsive, 1440 | Như E55 | Hộp không tràn, bảng so sánh không cắt chữ | PENDING | |
| E58 | Responsive, 375 | Trang kỳ của năm, phần lịch sử dưới 12 kỳ | Không vỡ: bảng kỳ và bảng mốc cuộn ngang trong khung riêng | PENDING | |
| E59 | Responsive, 768 | Như E58 | Không vỡ | PENDING | |
| E60 | Responsive, 1440 | Như E58 | Phần lịch sử thẳng lề với danh sách kỳ (bố cục trang 752:24732) | PENDING | |

### Liên story: ảnh hưởng lên story và phân hệ khác

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H10 | Liên story, FIN-21 US-06, US-08, US-04 | Ở DT00125: gắn một tệp, sửa loại hồ sơ của tệp, gỡ tệp; mở thẻ lịch sử. Chờ US-06, US-08. Kiểm: e2e, app thật | Có ba mốc "Gắn tệp", "Sửa tệp", "Gỡ tệp" đúng thứ tự, đọc được bằng khóa của quyết định D4 ở US-04 (đề xuất X-c của US-04) | PENDING | |
| H34 | Liên story, FIN-03 US-01, US-02, US-06 | Trên trang chi tiết đối tác sau story: bấm "Hiện", thêm và sửa tài khoản ngân hàng, bấm "Đổi mã", "Đề xuất gộp". Kiểm: `partner-detail.test.tsx`, `partner-detail-code-change.test.tsx`, `partner-detail-merge-suggest.test.tsx`, `partner-detail-merged.test.tsx`, app thật | Mọi thẻ và nút cũ chạy như trước; thẻ lịch sử lỗi không làm mất thẻ nào khác | PENDING | |
| H35 | Liên story, FIN-02 US-01 | Chạy lại TC-01 H04, H23, E32, H81 ở Hệ thống tài khoản. Kiểm: `accounts-versions.test.tsx`, `accounts-page.test.tsx`, `accounts.e2e-spec.ts`, app thật | Bốn case cũ giữ kết quả; chỗ khác duy nhất là danh sách lịch sử nay có ô ngày, "Xem thêm" và bảng so sánh | PENDING | |
| H36 | Liên story, FIN-02 US-03 | Ở màn Nguồn tiền sau story: sắp xếp theo cột, lọc, đổi trang, "Sửa", "Đổi người giữ quỹ", "Hiện", "Xem sổ", thêm nguồn tiền. Kiểm: `cash-sources-page.test.tsx`, `cash-sources.e2e-spec.ts`, app thật | Mọi việc cũ chạy như trước; số tài khoản ở danh sách che và hiện theo quyền như TC-03 (ảnh `vai-tro-chi-xem-nguon-tien.png`) | PENDING | |
| H37 | Liên story, FIN-02 US-02, US-05 | Ở trang kỳ sau story: khóa kỳ, mở lại kỳ, mở hộp "Lịch sử" của kỳ, bấm "Kiểm tra sổ"; chạy lại TC-05 H16, R27. Kiểm: `period-history.test.tsx`, `period-lock.test.tsx`, `period-reopen.test.tsx`, `period-locks.e2e-spec.ts`, app thật | Mọi việc cũ chạy như trước; route `:id/history` của kỳ không đổi trả lời | PENDING | |
| H38 | Liên story, FIN-01 US-09 | Chạy lại TC-09 H33, H81, H84 ở thẻ lịch sử của hồ sơ nhân viên sau khi thêm ba loại bản ghi vào service chung. Kiểm: `employees` e2e, `payroll-requests.e2e-spec.ts`, `history-pages.test.tsx` | Ba case cũ giữ kết quả; mốc của hồ sơ không lẫn mốc của loại bản ghi khác | PENDING | |
| E61 | Liên story, FIN-01 US-01; FIN-03 US-07 | Chạy phép kiểm chuỗi mã kiểm tra; mở lịch sử ở bốn nơi mới; chạy lại phép kiểm; chạy `partner-audit.e2e-spec.ts`, `partner-masking.e2e-spec.ts`. Kiểm: e2e | Chuỗi vẫn khớp, số dòng không đổi: đọc lịch sử không ghi và không sửa dòng nào; hai bộ test của FIN-03 không đổi kết quả | PENDING | |
| E62 | Liên story, FIN-02 các danh mục khác | Mở trang hoặc hộp chi tiết của loại tiền, hạng mục chi phí, dự án, loại chứng từ, quy tắc đánh số, nghiệp vụ mẫu, tài khoản ngầm định, chỉ tiêu báo cáo, tham số kiểm soát. Kiểm: test frontend đang có của các màn đó | Không màn nào có phần "Lịch sử thay đổi"; các màn chạy như trước story | PENDING | |
| E63 | Liên story, FIN-13 | Mở một bút toán đã sửa sau ghi sổ, xem "Lịch sử sửa" và "Xem bản chụp". Kiểm: `journal-entry-reads.e2e-spec.ts`, `journal-entry-corrections.test.tsx`, `journal-entry-page.test.tsx`; chạy lại US-04 E38 | Phần "Lịch sử sửa" như trước story, gồm cả các mốc code đang hiện (lập, lưu nháp, ghi sổ, sửa, hủy, ghi đảo); route không đổi trả lời | PENDING | |
| E64 | Liên story, FIN-21 US-04 | Chạy lại ở bốn nơi mới các case của US-04: H04, H06, E06, E07, E10, E11, R01 (test bảng `history-pages.test.tsx` thêm bốn nơi). Kiểm: test frontend | Bốn nơi mới cho cùng hành vi với năm màn FIN-01: gom mốc theo lần lưu, 20 mốc, câu E1, bảng so sánh tại chỗ | PENDING | |
| E65 | Liên story, FIN-21 US-02, US-04 | KTT ở màn Nhật ký bấm dòng sửa DT00125, "Xem lịch sử bản ghi"; rồi mở trang chi tiết DT00125. Kiểm: e2e so hai route, app thật | Hai nơi cùng số mốc, cùng thứ tự, cùng giá trị, gồm cả mốc của ba loại bản ghi con; bấm một dòng của tài khoản ngân hàng ở màn Nhật ký thì mở lịch sử của đối tác cha | PENDING | |
| E66 | Liên story, FIN-21 US-01 | Sau khi US-01 lưu số ở dạng che: sửa số tài khoản của một đối tác Cá nhân và của một nguồn tiền; xem ở chi tiết dòng nhật ký và ở phần lịch sử. Kiểm: e2e | Hai nơi cùng một dạng che; dòng ghi trước US-01 và dòng ghi sau đều đọc được bằng `maskAuditValues`, `maskStoredNumber` | PENDING | |
| R23 | Liên story, FIN-01 US-03, US-13, US-16 | Chạy `router.session.test.tsx`; người thiếu ô Xem mở thẳng bốn trang có phần lịch sử mới; phiên hết rồi điều hướng tới bốn trang. Kiểm: test frontend, e2e | Bốn trang vẫn nằm dưới `SessionGate`; cách xử lý thiếu quyền của US-16 không đổi; không trang nào hiện mốc cũ sau khi phiên hết | PENDING | |

## Case chờ story khác

Các case dưới đây chỉ chạy được khi story ở cột giữa đã có code. Khi nhận tin story đó xong, chạy các case này và ghi kết quả ở bảng case phía trên.

| Case | Chờ story | Cần gì ở story đó |
| --- | --- | --- |
| Mọi case trên bốn nơi mới và ba route mới (H01 đến H20, E01 đến E32, E39 đến E60, R01 đến R18, R20 đến R22, E64) | FIN-21 US-04 | Hợp đồng mốc gom theo lần lưu, khung chung có bảng so sánh, câu E1, cách xét quyền từng mốc (E3) |
| H07, H15, E03, E13 (phần số che), E66 | FIN-21 US-01 | Số cá nhân lưu ở dạng che và hai hàm đọc `maskAuditValues`, `maskStoredNumber` |
| H22 đến H28, E33 đến E36, R19, E65, E13 và E30 (phần khung ở màn Nhật ký) | FIN-21 US-02 và US-04 | Màn Nhật ký, nút "Xem lịch sử bản ghi", route `GET /audit-logs/record-history` |
| H10 | FIN-21 US-06 và US-08 | Nơi ghi dòng Liên kết tệp của đối tác, theo khóa của D4 |
| E34 | FIN-21 US-06 | Thống nhất cách đọc dòng `JOURNAL_ENTRY_ATTACHMENT` cũ cùng dòng Liên kết tệp mới |
| E43 (phần tên trường của loại mở từ màn Nhật ký) | FIN-21 US-02 | Bảng nhãn trường dùng chung (D12 của US-04) |
| E22, E29 | Trả lời Q2 | Mốc của thay đổi chờ Tổng giám đốc xác nhận |
| E28 (phần mốc của kỳ) | Trả lời Q1 | Lịch sử của năm có gồm mốc của kỳ không |
| H23 (phần tên bản ghi con) | Trả lời Q3 | Cách ghi tên dòng Nợ Có |

Story khác đang chờ story này: US-04 (đề xuất X-c là H10, X-d là H09 của file này), US-06 (H45), US-11 (H24). Khi code của story này được push sau `/work` và khi vào `develop`, báo các session đó và session điều phối.

## Hồi quy

Case cũ chạy lại ở `/release`, kết quả ghi ở báo cáo của story này; file TC của các story trước không bị sửa.

| File TC (không sửa) | Case chạy lại |
| --- | --- |
| `fin-02/US-01-he-thong-tai-khoan/TC-01-he-thong-tai-khoan.md` | H04, H23, E32, H81 |
| `fin-02/US-03-loai-tien-va-nguon-tien/TC-03-loai-tien-va-nguon-tien.md` | Các case che và "Hiện" số tài khoản nguồn tiền; mã chọn ở `/work` sau khi đọc lại file |
| `fin-02/US-05-khoa-va-mo-lai-ky/TC-05-khoa-va-mo-lai-ky.md` | H16, E20, R27 |
| `fin-03/US-01-danh-ba-doi-tac/TC-01-danh-ba-doi-tac.md` | H12, E04 |
| `fin-01/US-09-ho-so-nhan-vien-va-nghi-viec/TC-09-ho-so-nhan-vien-va-nghi-viec.md` | H33, H81, H84 |
| `fin-21/US-04-lich-su-thay-doi-dung-chung/TC-04-lich-su-thay-doi-dung-chung.md` | H04, H06, E06, E07, E10, E11, E37, E38, E40, R01, R09 |
| Test tự động | `accounts.e2e-spec.ts`, `accounts-versions.e2e-spec.ts`, `cash-sources.e2e-spec.ts`, `fiscal-years.e2e-spec.ts`, `partners.e2e-spec.ts`, `partner-audit.e2e-spec.ts`, `partner-masking.e2e-spec.ts`, `partner-permissions.e2e-spec.ts`, `payroll-requests.e2e-spec.ts`, `journal-entry-reads.e2e-spec.ts`, `period-locks.e2e-spec.ts`; `history-pages.test.tsx`, `record-history-panel.test.tsx`, `accounts-versions.test.tsx`, `cash-sources-page.test.tsx`, `fiscal-year-periods-page.test.tsx`, `period-history.test.tsx`, `partner-detail.test.tsx`, `router.session.test.tsx` |
