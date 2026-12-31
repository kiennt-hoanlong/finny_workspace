Last run: PENDING
Last synced: 2026-12-30

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da (FIN-21-UC-03); 02-tra-cuu-nhat-ky.md@9fdb4da, bước 6, A4; quy-tac.md@9fdb4da, mục Lịch sử thay đổi của bản ghi, Quyền xem và xuất nhật ký, Nội dung của một dòng nhật ký, Nhật ký của việc trên tệp; 00-tong-quan.md@9fdb4da, Yêu cầu chung; docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da; docs/r0-fin-01.md@9fdb4da, mục 7.1 (MSG-CHUNG-16, 35, 56). Biểu đồ tuần tự: BA không vẽ, xem plan.md -->

Tài khoản: KTT (Kế toán trưởng, Xem FIN-21 ở HL và MDR, không có Xem FIN-01), KT (Kế toán, chỉ Xem FIN-21 ở HL), QT (quản trị viên, Xem FIN-01, FIN-21 khóa cứng tắt), NS (Nhân sự, Xem FIN-01-HR, không ô nào của FIN-21), QL (Quản lý, không ô nào của FIN-21), TX (vai trò thử: bật Xuất dữ liệu FIN-21, tắt Xem). HL là Hoàn Long, MDR là Mindra.
Route: sáu route chi tiết đang có `GET /users|companies|departments|employees|accounts/:id/history`, `GET /roles/:role/history`; route mới `GET /audit-record-history?objectType=&objectId=` (đặt ngoài `/audit-logs` vì `/audit-logs/:seq` của US-02 sẽ nhận nhầm). "Dựng thẳng" nghĩa là test e2e ghi dòng bằng `AuditLogService.record`.
Mốc tính theo quyết định D1 của plan.md: một dòng nhật ký làm đổi dữ liệu là một mốc. Case phụ thuộc câu hỏi BA ghi "(đề xuất, chờ BA)".

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | 6 route chi tiết đang có; 1 route mới mở từ màn Nhật ký; nút "Xem lịch sử bản ghi"; 5 màn đang dùng `RecordHistoryPanel` và danh sách lịch sử của tài khoản kế toán | 7/7 route, 7/7 nơi hiện | H01, H12, H14, E37, bộ hồi quy |
| Phân vùng, biên | Trường nhập: Từ ngày, Đến ngày (trống, một ô, hai ô, ngược, sai định dạng, ngày không có thật); tham số `objectType`, `objectId`, `from`, `to`, `page`, `limit`, `upTo` | 6/6 vùng của ô ngày (4 vùng do hồi quy giữ), 7/7 tham số | R02, R03, R04, R15; hồi quy TC-06 H39, R29, E89, E90 |
| Bảng quyết định | Mốc có giá trị hay không: Xem ở phân hệ của mốc × pháp nhân của mốc (của pháp nhân, Dùng chung) × lối mở (trang chi tiết, Nhật ký) | 6/6 cột sau khi gộp | H07, R06, R07, R08, E14, E17 |
| Bảng quyết định | Dòng có ra mốc không: 19 thao tác × thuộc bản ghi, bản ghi con, Liên kết tệp | 4 thao tác ra mốc của sáu loại (Thêm, Sửa, Xóa, Khóa khẩn), 5 thao tác bị loại, 3 nhóm dòng; 9 thao tác còn lại thuộc US-05 | H01, H02, H03, E01, E02 |
| Trạng thái × thao tác | Bản ghi: còn, đã xóa × mở từ trang chi tiết, mở từ Nhật ký | 3/3 ô có nghĩa (đã xóa × trang chi tiết: không còn trang, thuộc US-02 A4) | H01, H12, H15, E18 |
| Biên thời gian | Lọc theo ngày giờ Việt Nam: 23:59 ngày D và 00:00 ngày D+1 | 2/2, do hồi quy giữ | TC-06 E30 |
| Đồng thời | Mốc mới ghi giữa hai lần "Xem thêm" (`upTo`) | 1/1 | E08; hồi quy TC-06 E40, TC-07 E27, TC-09 E76 |
| Phụ thuộc bên ngoài | Không có: story chỉ đọc database, không gọi email, kho tệp hay API khác | — | — |
| Danh sách | 20 mốc, "Xem thêm", đúng 20, 21, 45; lọc không ra; chưa có mốc; sắp xếp cố định mới nhất ở trên (đặc tả không cho sắp cột) | 5/5 biên | H06, E06, E07, R01; hồi quy TC-06 E34, E39 |
| Phân quyền: ma trận | Route mới: 1 thao tác × 8 loại người gọi (chưa đăng nhập, đủ quyền, chỉ Xem, thiếu Xem, không ô nào, quản trị viên, pháp nhân khác, đã nghỉ việc); 6 route chi tiết × 4 loại | 8/8 cột của route mới; 6 route chi tiết do hồi quy giữ, thêm 2 cột mới | H10, H11, R09 đến R17, E15, E16 |
| Phân quyền: tầng API | Gọi thẳng route mới và route tài khoản | 7 case e2e | H11, R09, R10, R11, R12, R13, R16 |
| Phân quyền: tầng giao diện | Nút "Xem lịch sử bản ghi"; thẻ và nút Lịch sử thay đổi ở sáu màn | 2 case mới; sáu màn do hồi quy giữ | H12, R18; hồi quy TC-06 R23, TC-08 R42 |
| Phân quyền: tầng dữ liệu | Đổi `objectId`, `objectType`; mốc của pháp nhân không có Xem FIN-21 | 3 case e2e | E15, R14, R15 |
| Phân quyền: ca riêng của Finny | Thiếu ô Xem (R11); pháp nhân ngừng hoạt động (E16); đã nghỉ việc (R16); vai trò đổi giữa phiên (R17). `x-company-id` lệch và `@ConfirmPassword()`: không có, vì story không có route ghi; chuyển pháp nhân ở tab khác kiểm ở E17 | 4/4 ca áp dụng | E16, E17, R11, R16, R17 |
| Nhánh của biểu đồ | Biểu đồ ở plan.md: Chính, A1, A2, A3, E1, E2, E3, nhánh Quyền, nhánh Lỗi tải | 9/9 | H01, H06, H05, H15, R01, hồi quy TC-06 E34, R06, R11, R19 |
| Đối chiếu từng câu | 62 dòng ở mục dưới | 53 có case, 9 ngoài phạm vi kèm nơi nhận | Xem bảng đối chiếu |
| Điều hướng | Khung ở màn Nhật ký: tải lại, Back, Forward, mở thẳng; năm màn cũ | 4/4 cách tới của khung; năm màn cũ do hồi quy giữ | E22; hồi quy TC-06 H40, TC-07 H35, TC-08 H52, TC-09 H85 |
| Bàn phím và tiêu điểm | Mốc mở được (Enter, Space, Tab); khung bên phải (Esc, tiêu điểm khi mở và đóng); ô ngày (Enter, rời ô) | 3/3 | E11, E20, H13; hồi quy TC-06 E90 |
| Trạng thái đổi khi trang đang mở | Phiên hết, mất quyền, đổi pháp nhân ở tab khác, bản ghi bị người khác sửa × "Xem thêm", đổi dòng, không làm gì | 4/4 hàng | R20, R17, E17, E08 |
| Tương tác với phần khác | Bảng ảnh hưởng ở plan.md: 6 màn đang dùng, lịch sử riêng của bút toán và kỳ, tab Lượt đăng nhập, FIN-03, phần ghi nhật ký, 2 story FIN-21 | 11/11 dòng có case liên story hoặc mã case cũ chạy lại | Nhóm Liên story: H17, H18, H19, E37 đến E42, R21; bộ hồi quy |
| Thành phần của màn hình | Khung lịch sử ở màn Nhật ký (năm lớp); vùng bảng so sánh trong mốc ở năm màn cũ | Lớp 0 đến 4 của khung; lớp 0, 3, 4 của vùng mới | H16, E19, H12, H13, H07, E10 |
| Trạng thái của giao diện | Khung: đang tải, có dữ liệu, trống (E1, E2), lỗi tải, "Xem thêm" lỗi, đang tải thêm | 6/6 | E23, H12, R01, R19; hồi quy TC-06 E34 |
| Dữ liệu đang nhập dở | Không có: hai ô ngày là ô lọc, không phải biểu mẫu; không có lệnh ghi nên không dùng `useFormLeave`, `LeaveGuard` | — | — |
| Hiển thị và định dạng | Ngày giờ, giá trị trống, giá trị dài, Bật và Tắt, tỷ lệ, số che, tên hiển thị kèm tên gốc | 7/7 loại giá trị | H04, E04, H09, E13; hồi quy TC-06 E37 |
| Nhật ký và dấu vết | Đọc lịch sử: không ghi dòng nào; bị từ chối: đúng một dòng Bị từ chối | 2/2 | E25, R11 |
| Kích thước màn hình | Khung ở màn Nhật ký; thẻ lịch sử trong trang; hộp lịch sử: mỗi nơi 375, 768, 1440 | 9/9 | E28 đến E36 |
| Ngôn ngữ | Tiếng Việt và tiếng Anh: câu mới, nhãn mốc, tên trường, bảng so sánh | 2/2 | E27; hồi quy TC-06 E35, TC-08 E83 |
| Thư và thông báo gửi đi | Không có: xem lịch sử không gửi thư hay tin | — | — |
| Việc chạy theo giờ | Không có job mới; mốc do job 00:00 ghi hiện "Hệ thống" | 1/1 | H05 |
| Dữ liệu cũ và nâng cấp | Không có migration; dòng ghi trước story (kể cả dòng không có `module`) vẫn ra mốc | 1/1 | E05 |
| Nhiều tab, nhiều thiết bị | Đăng xuất ở tab khác; chuyển pháp nhân ở tab khác | 2/2 | E24, E17 |
| Bảo mật ở đầu vào | `objectId`, `objectType` của phạm vi khác; chuỗi lạ; đổi phương thức HTTP; giá trị có mã HTML | 4/4 | R14, R15, E13 |
| Tải lớn và tốc độ | Bản ghi có 2.000 dòng nhật ký | 1/1 | E26 |
| Khả năng tiếp cận | Khung bên phải và mốc mở được: tên, vai trò, tiêu điểm | 1/1 | E12 |
| Trình duyệt và thiết bị | Chrome | 1/1 | H12 chạy trên Chrome |
| Mạng chậm, mất mạng | Đọc chậm, đổi bản ghi nhanh, mất mạng lúc mở và lúc "Xem thêm". Không có lệnh ghi | 3/3 | E23, R19 |
| Ngoài phạm vi | Lịch sử của đối tác, bút toán, kỳ kế toán, nguồn tiền, năm tài chính; mốc "Sửa · Tài khoản nhận lương" kiểm lại theo đặc tả mới; màn chi tiết tài khoản dùng khung chung; dòng lương của bút toán | — | US-05 |
| Ngoài phạm vi | Nơi ghi dòng Liên kết tệp và mốc "Gắn tệp", "Sửa tệp", "Gỡ tệp" trên dữ liệu thật của bút toán, đối tác | — | US-06, US-08 |
| Ngoài phạm vi | Màn Nhật ký, chi tiết dòng, nút "Mở bản ghi" (A3, A4), câu "Bản ghi đã bị xóa nên không mở được…", mục menu, câu E1 của UC-02 | — | US-02 |
| Ngoài phạm vi | "Hệ thống (đồng bộ Lark)": việc chạy nền của kết nối | — | FIN-04 chưa có trong code (TASK-1404); US-16 |
| Ngoài phạm vi | Trình duyệt Edge, Safari | — | Chủ dự án chỉ cam kết Chrome |
| Câu hỏi mở | Q1 đến Q4 ở plan.md, mục Câu hỏi cho BA (đã gửi session điều phối, chưa có số issue). Issue #131: tên tiếng Việt của trường, trong lúc chờ lấy nhãn trên màn hình của phân hệ gốc. Issue #137: phần Lịch sử thay đổi có giữ tên bản ghi lúc ghi như cột Bản ghi bị tác động của màn Nhật ký không; trong lúc chờ hiện tên hiện tại theo dòng 62 của bảng đối chiếu | — | Chờ trả lời; không chặn `/work` |

## Đối chiếu từng câu của đặc tả

Nguồn viết tắt: UC-03 là `finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da`; UC-02 là `02-tra-cuu-nhat-ky.md@9fdb4da`; QT là `quy-tac.md@9fdb4da`.

| # | Nguồn | Câu nguyên văn | Case |
| --- | --- | --- | --- |
| 1 | UC-03, Tác nhân | "Người có **quyền** "Xem" **bản ghi**." | H10; hồi quy TC-06 H33, TC-07 H33, H34, TC-08 H49, TC-09 H84 |
| 2 | UC-03, Tác nhân | "Quản trị viên xem được lịch sử bản ghi của FIN-01, như người dùng, vai trò, ma trận quyền, pháp nhân" | H10 |
| 3 | UC-03, Tác nhân | "Người có quyền "Xem" trên FIN-21" | H11 |
| 4 | UC-03, Kích hoạt | "Người dùng mở phần "Lịch sử thay đổi" ở trang chi tiết của một bản ghi mình có quyền "Xem"." | H01 |
| 5 | UC-03, Kích hoạt | "Hoặc người dùng bấm "Xem lịch sử bản ghi" từ một **dòng nhật ký**" | H12 |
| 6 | UC-03, Điều kiện trước | "Người dùng đã đăng nhập, có quyền "Xem" bản ghi ở **phân hệ** của bản ghi, tại pháp nhân của bản ghi." | R10; hồi quy TC-06 R23, R25, TC-07 R32 |
| 7 | UC-03, Điều kiện trước | "Bản ghi **dùng chung** thì xét quyền tại pháp nhân đang làm việc." | E14 |
| 8 | UC-03, Điều kiện trước | "Người có quyền "Xem" trên FIN-21 còn mở được lịch sử từ nhật ký truy cập" | H11, H12 |
| 9 | UC-03, Điều kiện trước | "Khi đó người này thấy các mốc, còn giá trị trước, giá trị sau theo E3" | R06 |
| 10 | UC-03, Kết quả | "Dòng thời gian các **thao tác** trên bản ghi, mới nhất xếp đầu" | H01 |
| 11 | UC-03, Khi không thành công | "Không có quyền "Xem" bản ghi: phần "Lịch sử thay đổi" không hiện." | R09; hồi quy TC-06 R23, TC-08 R42 |
| 12 | UC-03, Khi không thành công | "Riêng người có quyền "Xem" trên FIN-21 vẫn mở được lịch sử từ nhật ký truy cập" | R06 |
| 13 | UC-03, bước 1 | "dòng của chính bản ghi đang xem." | H01 |
| 14 | UC-03, bước 1 | "dòng của các bản ghi con, tức phần thuộc bản ghi đó và hiện ngay trong trang chi tiết." | H02 |
| 15 | UC-03, bước 1 | "các dòng Liên kết tệp của bản ghi đó, hiện với nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp"" | H03; dữ liệu thật: US-06, US-08 |
| 16 | UC-03, bước 1 | "Bản ghi con của đối tác là tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác." | Ngoài phạm vi: US-05 |
| 17 | UC-03, bước 1 | "Bản ghi con của bút toán là các dòng Nợ Có." | Ngoài phạm vi: US-05 |
| 18 | UC-03, bước 1 | "Bản ghi con của người dùng là các lần gán, gỡ vai trò, chỉ ở pháp nhân mà người xem có quyền "Xem" trên FIN-01." | H02; hồi quy TC-06 E27; mở từ Nhật ký: R06, E15 (chủ dự án chốt 31/12/2026 theo D8; BA xác nhận ở Q2) |
| 19 | UC-03, bước 1 | "Mỗi mốc của bản ghi con ghi tên bản ghi con." | H02 |
| 20 | UC-03, bước 1 | "Ví dụ: "Tài khoản ngân hàng 0011004567890"." | Ngoài phạm vi: US-05 |
| 21 | UC-03, bước 1 | "Mốc Thêm, Xóa của tên gọi khác ghi tên bản ghi con là "Tên gọi khác"." | Ngoài phạm vi: US-05 |
| 22 | UC-03, bước 1 | "Lịch sử thay đổi chỉ gồm thao tác làm đổi dữ liệu (STT 1 đến 6, 8 đến 11, 17, 18, 23 của mục Danh sách thao tác được ghi nhật ký)." | E02 (STT 1, 2, 3, 18); STT 4, 6, 8 đến 11, 17, 23: US-05 |
| 23 | UC-03, bước 1 | "Dòng Hiện, Bị từ chối, Xuất, Đăng nhập, Khóa tạm không hiện ở đây." | E01; hồi quy TC-06 E26 |
| 24 | UC-03, bước 1 | "Người có quyền "Xem" trên FIN-21 xem các dòng đó ở nhật ký truy cập" | Ngoài phạm vi: US-02 |
| 25 | UC-03, bước 1 | "Với **bút toán**, dòng thời gian gồm đủ từng lần **ghi sổ**, sửa bút toán đã ghi sổ, hủy" | Ngoài phạm vi: US-05 |
| 26 | UC-03, bước 2 | "Hệ thống hiện dòng thời gian, mới nhất xếp đầu." | H01 |
| 27 | UC-03, bước 2 | "Mỗi mốc trên dòng thời gian hiện: thời điểm, người thao tác, thao tác, tóm tắt các trường đã đổi dạng "tên trường: giá trị trước thành giá trị sau"." | H04 (cách trình bày: D1, Q1) |
| 28 | UC-03, bước 2 | "Phần này có hai ô Từ ngày, Đến ngày, đều không bắt buộc và mặc định để trống." | E19; hồi quy TC-06 H39 |
| 29 | UC-03, bước 2 | "Để trống cả hai ô thì hiện tất cả mốc." | E19; hồi quy TC-06 H39 |
| 30 | UC-03, bước 2 | "Chỉ nhập một ô thì lọc một phía." | Hồi quy TC-06 H39 |
| 31 | UC-03, bước 2 | "Từ ngày sau Đến ngày thì không lọc và hiện "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại" (câu chuẩn của FIN-01)." | R02; hồi quy TC-06 R29, E89 |
| 32 | UC-03, bước 2 | "Ngày sai định dạng hoặc không có thật: hiện MSG-CHUNG-16, không lọc, giữ danh sách cũ." | R03; hồi quy TC-06 E90, TC-07 R40, TC-09 R78 |
| 33 | UC-03, bước 2 | "Ô ngày gõ tay cập nhật khi người dùng bấm Enter hoặc rời ô" | R03; hồi quy TC-06 E90 |
| 34 | UC-03, bước 3 | "Người dùng bấm vào một mốc để xem đầy đủ bảng so sánh **giá trị trước** và **giá trị sau**." | H07, H08 |
| 35 | UC-03, bước 3 | "Giá trị đã che theo FIN-03 vẫn che ở phần tóm tắt các trường đã đổi (bước 2) và ở bảng so sánh." | H09 (số của nhân viên); số của đối tác: US-05 |
| 36 | UC-03, bước 3 | "Lịch sử thay đổi không có nút "Hiện"." | H09 |
| 37 | UC-03, bước 3 | "Muốn xem số đủ thì người có quyền "Sửa" đối tác bấm "Hiện" ở trang chi tiết đối tác" | Ngoài phạm vi: FIN-03 đã có, US-05 kiểm lại |
| 38 | UC-03, bước 4 | "Mốc dưới cùng là thao tác Thêm, cho biết ai thêm bản ghi và lúc nào" | H01; vai trò nạp sẵn không có mốc Thêm: giữ hành vi của TC-08 E79 (Q4) |
| 39 | UC-03, A1 | "Hệ thống hiện 20 mốc mới nhất và nút "Xem thêm"." | H06, E06 |
| 40 | UC-03, A1 | "Mỗi lần bấm "Xem thêm" hiện thêm 20 mốc cũ hơn, nối xuống dưới các mốc đang hiện." | H06 |
| 41 | UC-03, A1 | "Hết mốc thì nút ẩn." | H06, E06 |
| 42 | UC-03, A1 | "Đổi khoảng ngày thì hiện lại 20 mốc đầu" | E07 |
| 43 | UC-03, A2 | "Người thao tác hiện là "Hệ thống"" | H05 |
| 44 | UC-03, A3 | "Không còn trang chi tiết, chỉ mở được lịch sử từ nhật ký truy cập." | H15 |
| 45 | UC-03, A3 | "Lịch sử hiện câu "Bản ghi đã bị xóa nên không còn trang chi tiết. Lịch sử chỉ mở được từ nhật ký truy cập"." | H15, E18 |
| 46 | UC-03, A3 | "Mốc trên cùng là thao tác Xóa kèm toàn bộ giá trị trước khi xóa" | H15 |
| 47 | UC-03, Quy tắc luôn đúng | "**Địa chỉ IP**, trình duyệt và thiết bị, **mã truy vết** không hiện ở dòng thời gian, với bất kỳ ai." | R05 |
| 48 | UC-03, Theo tình huống | "Lịch sử thay đổi của hồ sơ nhân viên có mốc "Sửa · Tài khoản nhận lương". Người thao tác là người xác nhận. Số tài khoản hiện dạng che" | Ngoài phạm vi: US-05; hành vi đang có giữ bằng hồi quy TC-09 H81 |
| 49 | UC-03, Theo tình huống | "Mốc Thêm, mốc Xóa ghi tên bản ghi con "Tên gọi khác" kèm tên gọi đó." | Ngoài phạm vi: US-05 |
| 50 | UC-03, E1 | "Có lọc khoảng ngày mà không có mốc nào: Hiện "Không tìm thấy kết quả phù hợp"" | R01 |
| 51 | UC-03, E2 | "Chưa lọc khoảng ngày và bản ghi chưa có thay đổi nào: Hiện "Chưa có thay đổi nào"" | Hồi quy TC-06 E34, TC-08 E79, TC-09 E77; R14 |
| 52 | UC-03, E3 | "Các mốc vẫn hiện" | R06 |
| 53 | UC-03, E3 | "Điều này đúng cả khi mở từ trang chi tiết lẫn từ nhật ký truy cập." | R06, R08 |
| 54 | UC-03, E3 | "Phần giá trị trước, giá trị sau hiện "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp"" | R06, R07, R08 |
| 55 | UC-02, bước 6 | "Từ chi tiết, người dùng bấm "Xem lịch sử bản ghi" để xem tất cả dòng nhật ký của cùng bản ghi" | H12, H14 |
| 56 | UC-02, bước 6 | "Lịch sử mở thành khung bên phải, ngay trên màn "Nhật ký truy cập", có nút "Đóng"." | H12, H13, H16 |
| 57 | UC-02, A4 | "Nút "Xem lịch sử bản ghi" vẫn bấm được" | H15 |
| 58 | QT, Lịch sử thay đổi của bản ghi | "Người mở từ trang chi tiết không cần quyền "Xem" trên FIN-21." | H10 |
| 59 | QT, Lịch sử thay đổi của bản ghi | "Có quyền "Xem" ở hàng FIN-01-HR thì quản trị viên xem thêm lịch sử của phòng ban, hồ sơ nhân viên, với số đã che." | H10, H09 |
| 60 | QT, Lịch sử thay đổi của bản ghi | "Phần FIN-01 khóa cứng cho quản trị viên thì không xem được." | R09, R13 |
| 61 | QT, Xem giá trị trước, giá trị sau | "Quyền Xem xét tại pháp nhân của dòng. Dòng Dùng chung xét tại pháp nhân đang làm việc." | R07, E14 |
| 62 | QT, Nội dung của một dòng nhật ký | "Cột Bản ghi bị tác động và phần Lịch sử thay đổi hiện tên hiển thị hiện tại. Tên hiển thị khác tên gốc thì ghi kèm tên gốc trong ngoặc" | Hồi quy TC-06 E37, E29, TC-08 E91 |

Câu của QT "Quản trị viên đồng thời giữ vai trò Quản lý hoặc Người lập phiếu (kiêm nhiệm) xem thêm được lịch sử của bản ghi mà vai trò kiêm đó có quyền "Xem". Ví dụ: đối tác." và dòng "Dòng lương của bút toán": ngoài phạm vi, US-05 (đối tác, bút toán chưa có phần Lịch sử thay đổi ở story này).

## Test cases

### Dòng thời gian: các nhóm dòng và thao tác được hiện

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | Chính, bước 1, 2, 4 | Với từng loại trong sáu loại (người dùng, vai trò, pháp nhân, phòng ban, hồ sơ nhân viên, tài khoản kế toán): bản ghi đã được thêm, sửa hai lần; người có quyền Xem gọi route chi tiết; mở phần Lịch sử thay đổi trên app. Kiểm: e2e sáu route, test frontend, app thật | Mốc mới nhất ở trên; mỗi lần sửa một mốc; mốc dưới cùng là Thêm kèm người thêm và thời điểm (vai trò nạp sẵn: không có mốc Thêm, như TC-08 E79); số mốc ghi ở dòng đếm bằng số dòng nhật ký làm đổi dữ liệu | PENDING | |
| H02 | bước 1, bản ghi con | Người dùng được gán hai vai trò tại MDR rồi gỡ một; pháp nhân được tải một tệp căn cứ; vai trò được lưu ma trận đổi ba ô; QT mở lịch sử của từng bản ghi. Kiểm: e2e, test frontend | Mốc của bản ghi con nằm chung dòng thời gian với mốc của bản ghi, đúng thứ tự thời gian, và ghi tên bản ghi con: vai trò kèm tên pháp nhân; tên tệp căn cứ; hành động và phân hệ của ô quyền | PENDING | |
| H03 | bước 1, QT-35 | Một phòng ban có ba dòng Liên kết tệp dựng thẳng (Thêm, Sửa, Xóa) theo khóa của D4; NS mở lịch sử phòng ban. Kiểm: e2e, test frontend | Ba mốc mang nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp", xếp theo thời điểm cùng các mốc của phòng ban; dòng Liên kết tệp của bản ghi khác không có mặt | PENDING | |
| E01 | bước 1 | Một hồ sơ nhân viên có thêm năm dòng dựng thẳng gắn đúng hồ sơ đó: Hiện, Bị từ chối, Xuất, Đăng nhập, Khóa tạm; NS mở lịch sử. Kiểm: e2e | Không dòng nào trong năm dòng ra mốc; tổng số mốc không đổi so với trước khi dựng | PENDING | |
| E02 | bước 1, STT 1, 2, 3, 18 | Một tài khoản quản trị bị Tổng giám đốc khóa khẩn; một tài khoản kế toán chưa dùng bị xóa rồi mở lịch sử qua route mới. Kiểm: e2e | Dòng Khóa khẩn và dòng Xóa đều ra mốc; thao tác không thuộc danh sách của bước 1 và không thuộc danh sách giữ lại ở D5 thì không ra mốc | PENDING | |

### Nội dung của một mốc

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H04 | bước 2 | QT sửa cùng lúc họ tên, số điện thoại, pháp nhân mặc định của một người dùng lúc 09:15 ngày 05/01/2027 giờ Việt Nam; mở thẻ lịch sử. Kiểm: e2e, test frontend, app thật | Một mốc (không phải ba): thời điểm "05/01/2027 09:15", người thao tác là QT, thao tác, và ba dòng tóm tắt, mỗi dòng gồm tên trường, giá trị trước, giá trị sau; pháp nhân mặc định hiện bằng tên pháp nhân | PENDING | |
| H05 | A2, QT-08 a | Hồ sơ nhân viên tới ngày nghỉ việc, việc 00:00 chuyển hồ sơ sang Đã nghỉ việc; NS mở lịch sử. Kiểm: e2e | Mốc của việc 00:00 ghi người thao tác "Hệ thống", không có vai trò | PENDING | |
| E03 | QT-08 b | Một dòng do lệnh quản trị dựng sẵn ghi, có họ tên người chạy và số văn bản; mở lịch sử của bản ghi đó. Kiểm: e2e | Người thao tác hiện họ tên người chạy kèm số văn bản, không hiện "Hệ thống" | PENDING | |
| E04 | UI, hiển thị | Pháp nhân đổi: địa chỉ từ trống sang chuỗi 500 ký tự, tỷ lệ sở hữu 92 sang 100, Được kiêm nhiệm bật; mở lịch sử ở 1440. Kiểm: test frontend, app thật | Giá trị trống để trống; chuỗi dài xuống dòng trong ô, không tràn khung; tỷ lệ hiện "92,00" và "100,00"; giá trị bật tắt hiện bằng chữ của ngôn ngữ đang dùng | PENDING | |
| E05 | Dữ liệu cũ | Bản ghi có dòng nhật ký ghi trước story, trong đó một dòng không có `module` (dựng thẳng trong database thử); mở lịch sử từ trang chi tiết và từ route mới. Kiểm: e2e | Dòng cũ ra mốc như dòng mới; phân hệ của dòng thiếu `module` suy từ loại đối tượng theo D6, quyền xem giá trị xét theo phân hệ đó | PENDING | |

### Lọc khoảng ngày, 20 mốc và "Xem thêm"

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H06 | A1 | Hồ sơ nhân viên có 45 lần sửa, mỗi lần đổi hai trường; NS mở thẻ lịch sử, bấm "Xem thêm" hai lần. Kiểm: e2e, test frontend | Lần lượt 20, 40, 45 mốc, mốc cũ hơn nối xuống dưới; sau lần hai nút ẩn; dòng đếm ghi 45 mốc ở mọi bước | PENDING | |
| E06 | A1, biên | Bản ghi có đúng 20 lần sửa, mỗi lần đổi ba trường; rồi thêm một lần sửa. Kiểm: test frontend, e2e | 20 lần: 20 mốc, không có nút "Xem thêm"; 21 lần: 20 mốc mới nhất và nút "Xem thêm", bấm thì thêm 1 mốc rồi nút ẩn | PENDING | |
| E07 | A1 | 45 mốc, đã bấm "Xem thêm" (đang hiện 40), đang mở bảng so sánh của một mốc; nhập Từ ngày rồi Enter. Kiểm: test frontend | Danh sách về 20 mốc đầu của khoảng ngày mới; không mốc nào đang mở | PENDING | |
| E08 | A1, đồng thời | KTT mở khung lịch sử của một người dùng có 21 mốc; QT sửa người dùng đó; KTT bấm "Xem thêm". Kiểm: e2e route mới | Lần thêm ra đúng 1 mốc cũ nhất, không mốc nào lặp, không mốc nào bị bỏ; mở lại khung thì thấy mốc mới ở trên cùng | PENDING | |
| R01 | E1 | Ở thẻ lịch sử của người dùng và ở khung của màn Nhật ký: nhập một khoảng ngày không có mốc nào. Kiểm: test frontend, app thật | Hiện "Không tìm thấy kết quả phù hợp" (thay câu "Không có thay đổi nào trong khoảng ngày đã chọn" đang có); hai ô ngày giữ giá trị; không có nút "Xem thêm" | PENDING | |
| R02 | bước 2 | Ở khung của màn Nhật ký: nhập Đến ngày 23/12/2026 rồi Từ ngày 28/12/2026. Kiểm: test frontend | Hiện câu của bước 2 về ngày bắt đầu; không lọc, hiện mọi mốc; hai ô giữ ngày đã nhập | PENDING | |
| R03 | bước 2, MSG-CHUNG-16 | Ở khung của màn Nhật ký, danh sách đang lọc theo Từ ngày 05/01/2027; sửa ô thành 31/02/2027 rồi rời ô. Kiểm: test frontend | Ô đánh dấu đỏ, hiện MSG-CHUNG-16 với tên ô "Từ ngày"; không gọi máy chủ; danh sách giữ kết quả cũ | PENDING | |
| R04 | Biên tham số | Gọi route mới lần lượt với `from=05/01/2027`, `limit=51`, `page=0`, `upTo=abc`, mỗi lần sai một tham số. Kiểm: e2e | Mỗi lần 400, không trả mốc nào | PENDING | |

### Bảng so sánh của một mốc

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H07 | bước 3 | NS mở lịch sử của một hồ sơ nhân viên, bấm vào mốc Sửa đã đổi phòng ban và chức danh; bấm lần nữa. Kiểm: test frontend, app thật | Bảng so sánh mở ngay dưới mốc, mỗi trường dòng nhật ký có ghi là một dòng gồm tên trường, giá trị trước, giá trị sau; hai trường đã đổi được tô nổi; bấm lần nữa thì đóng | PENDING | |
| H08 | bước 3, QT "Giá trị trước và giá trị sau" | Bấm vào mốc Thêm của một phòng ban; bấm vào mốc Xóa của một phòng ban đã xóa (mở từ màn Nhật ký). Kiểm: e2e, test frontend | Mốc Thêm: cột giá trị trước để trống ở mọi dòng; mốc Xóa: cột giá trị sau để trống ở mọi dòng | PENDING | |
| H09 | bước 3, QT-11 c | Hồ sơ nhân viên đổi số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương; NS (có quyền bấm "Hiện" ở hồ sơ) và QT có Xem FIN-01-HR mở lịch sử, mở bảng so sánh; đọc toàn bộ trả lời của API. Kiểm: e2e, test frontend, app thật | Bốn số chỉ hiện 4 chữ số cuối ở tóm tắt và ở bảng so sánh, với cả hai người; không có nút "Hiện"; trả lời của API không chứa số đủ và không chứa chuỗi mã hóa | PENDING | |
| E09 | bước 3 | Người dùng có mốc Đổi mật khẩu, Cấp mật khẩu tạm, Gỡ khóa tạm; QT mở thẻ lịch sử. Kiểm: test frontend | Ba mốc không có giá trị và không mở được bảng so sánh (D3); không phần tử nào của mốc chứa mật khẩu, hạn mật khẩu tạm, địa chỉ IP | PENDING | |
| E10 | UI | Mở bảng so sánh của hai mốc, rồi bấm "Xem thêm". Kiểm: test frontend | Hai bảng vẫn mở sau khi các mốc cũ hơn được nối xuống; vị trí cuộn không nhảy về đầu | PENDING | |
| E11 | UI, bàn phím | Chỉ dùng bàn phím ở thẻ lịch sử của pháp nhân: Tab từ ô Đến ngày tới mốc đầu, Enter, Space, Tab tiếp. Kiểm: test frontend, app thật | Tab đi từ hai ô ngày xuống từng mốc theo thứ tự trên màn hình rồi tới "Xem thêm"; Enter mở, Space đóng; tiêu điểm ở lại mốc vừa bấm | PENDING | |
| E12 | UI, khả năng tiếp cận | Đọc cây truy cập của Chrome ở khung của màn Nhật ký với một mốc đang mở. Kiểm: app thật, test frontend | Khung có vai trò hộp thoại và tên là tiêu đề của khung; mốc mở được là nút có trạng thái mở, đóng; bảng so sánh có tiêu đề cột; câu MSG-CHUNG-16 gắn với ô ngày; không thông tin nào chỉ truyền bằng màu (trường đã đổi có thêm dấu hoặc chữ) | PENDING | |
| E13 | Bảo mật hiển thị | Tên phòng ban đổi thành chuỗi có thẻ `<script>` và `<b>`; mở lịch sử, mở bảng so sánh. Kiểm: test frontend | Chuỗi hiện nguyên văn ở tóm tắt và ở bảng so sánh, không chạy thành mã hay định dạng | PENDING | |
| R05 | Quy tắc luôn đúng | Với sáu route chi tiết và route mới: đọc toàn bộ trả lời của một bản ghi đã qua đủ thao tác; xem màn hình. Kiểm: e2e | Không trường nào chứa địa chỉ IP, trình duyệt và thiết bị, mã truy vết, mã kiểm tra dòng, mật khẩu; màn hình không hiện các thông tin đó với bất kỳ ai | PENDING | |

### Quyền xem giá trị của từng mốc

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| R06 | E3 | KTT (Xem FIN-21, không có Xem FIN-01) mở khung lịch sử của một người dùng từ màn Nhật ký; đọc trả lời của API. Kiểm: e2e, test frontend, app thật | Mọi mốc vẫn hiện thời điểm, người thao tác, thao tác; phần giá trị của mỗi mốc hiện MSG-CHUNG-56 thay cho tóm tắt, mốc không mở được bảng so sánh; trả lời của API không chứa giá trị trước, giá trị sau | PENDING | |
| R07 | E3, QT-11 a, b | Người có Xem FIN-21 ở HL và MDR, Xem FIN-01-HR chỉ ở HL, mở từ màn Nhật ký lịch sử của một hồ sơ ở HL, rồi của một hồ sơ ở MDR. Kiểm: e2e | Hồ sơ ở HL: mốc có giá trị (số vẫn che); hồ sơ ở MDR: mốc hiện, giá trị thay bằng MSG-CHUNG-56 | PENDING | |
| R08 | E3, trang chi tiết | Một pháp nhân có thêm một dòng Liên kết tệp dựng thẳng với phân hệ FIN-13; QT (không có Xem FIN-13) mở thẻ lịch sử ở trang chi tiết pháp nhân. Kiểm: e2e, test frontend | Mốc "Gắn tệp" vẫn hiện, phần giá trị là MSG-CHUNG-56; các mốc của FIN-01 trong cùng danh sách vẫn có giá trị | PENDING | |
| E14 | E3, Dùng chung | Người có Xem FIN-21 ở HL và MDR, Xem FIN-01 chỉ ở HL, mở từ màn Nhật ký lịch sử của một người dùng (dòng Dùng chung) khi đang làm việc ở HL; chuyển sang MDR rồi mở lại. Kiểm: e2e | Đang ở HL: mốc Dùng chung có giá trị; đang ở MDR: cùng các mốc đó hiện MSG-CHUNG-56 | PENDING | |

### Quyền mở lịch sử

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H10 | Quyền | NS (không ô nào của FIN-21) mở thẻ lịch sử của một hồ sơ; QT mở lịch sử của người dùng, vai trò, pháp nhân; QT được bật Xem FIN-01-HR mở lịch sử phòng ban và hồ sơ. Kiểm: e2e, app thật | Cả ba người thấy các mốc; đi từ menu tới phần lịch sử không sinh dòng Bị từ chối nào; QT thấy số của hồ sơ ở dạng che | PENDING | |
| H11 | Quyền | KTT (đủ quyền) và KT (chỉ Xem) gọi route mới với một phòng ban của HL. Kiểm: e2e | Cả hai nhận 200 và cùng danh sách mốc; giá trị theo quyền ở FIN-01-HR của từng người | PENDING | |
| H12 | UC-02 bước 6 | KT ở màn Nhật ký mở chi tiết một dòng Sửa của phòng ban, bấm "Xem lịch sử bản ghi". Kiểm: test frontend, app thật trên Chrome | Nút có trong chi tiết của dòng có bản ghi bị tác động; bấm thì khung mở bên phải ngay trên màn Nhật ký, tiêu đề nêu loại và tên bản ghi, có hai ô ngày, các mốc mới nhất ở trên và nút "Đóng"; danh sách và bộ lọc của màn Nhật ký vẫn nguyên phía sau | PENDING | |
| E15 | Quyền, dữ liệu | KT (Xem FIN-21 chỉ ở HL) mở từ màn Nhật ký lịch sử của một người dùng có lần gán vai trò ở HL, lần gán ở MDR và lần sửa họ tên (Dùng chung). Kiểm: e2e (chủ dự án chốt 31/12/2026 theo D8; BA xác nhận ở Q2) | Có mốc gán ở HL và mốc sửa họ tên; mốc gán ở MDR không có trong danh sách và không tính vào số mốc | PENDING | |
| E16 | Quyền | Pháp nhân đang làm việc của KTT ngừng hoạt động; KTT mở khung lịch sử từ màn Nhật ký. Kiểm: e2e | 200, các mốc hiện như khi pháp nhân còn hoạt động | PENDING | |
| E17 | Quyền, nhiều tab | Người của E14 mở khung ở tab 1 khi đang làm việc ở HL; ở tab 2 chuyển sang MDR; về tab 1 bấm "Xem thêm". Kiểm: test frontend, e2e | Các mốc tải thêm xét quyền theo pháp nhân đang làm việc mới: mốc Dùng chung hiện MSG-CHUNG-56; không giá trị nào hiện trái quyền; không có lệnh ghi | PENDING | |
| R09 | Quyền | QT (FIN-02 khóa cứng tắt) gọi `GET /accounts/:id/history`; mở Hệ thống tài khoản bằng đường dẫn. Kiểm: e2e | 403 theo MSG-CHUNG-01, một dòng Bị từ chối; phần lịch sử không hiện | PENDING | |
| R10 | Quyền | Gọi route mới khi chưa đăng nhập. Kiểm: e2e | 401, không trả mốc nào | PENDING | |
| R11 | Quyền, thiếu ô Xem | TX (có Xuất dữ liệu FIN-21, không có Xem) gọi route mới. Kiểm: e2e | 403, không trả mốc nào, nhật ký thêm đúng một dòng Bị từ chối | PENDING | |
| R12 | Quyền | QL (không ô nào của FIN-21) gọi route mới với một phòng ban mà QL xem được ở trang Phòng ban. Kiểm: e2e | 403 và một dòng Bị từ chối, dù QL có quyền Xem bản ghi; lịch sử của bản ghi đó QL vẫn mở được từ trang chi tiết | PENDING | |
| R13 | Quyền, QT-12 | QT gọi route mới với một người dùng. Kiểm: e2e | 403 và một dòng Bị từ chối; QT vẫn xem được lịch sử đó ở trang chi tiết người dùng | PENDING | |
| R14 | Quyền, dữ liệu | KT (Xem FIN-21 chỉ ở HL) gọi route mới với `objectId` của một phòng ban ở MDR; rồi với một mã không có bản ghi nào. Kiểm: e2e | Hai lần cùng một trả lời: 200, không mốc nào, không có câu A3; màn hình hiện "Chưa có thay đổi nào"; không phân biệt được bản ghi ngoài phạm vi với bản ghi không có | PENDING | |
| R15 | Bảo mật đầu vào | Gọi route mới với `objectType=KHONG_CO`; với `objectId` là `%`, `_`, chuỗi có dấu nháy; gọi POST, PUT, DELETE trên cùng đường dẫn. Kiểm: e2e | Loại không có thật: 400; chuỗi lạ: 200 không mốc nào, không lỗi máy chủ; phương thức khác: 404, bảng `audit_logs` không thêm dòng nào ngoài dòng Bị từ chối nếu có | PENDING | |
| R16 | Quyền | Người đã nghỉ việc ở mọi pháp nhân, tài khoản còn mở, gọi route mới. Kiểm: e2e | Từ chối với mã `RESIGNED_PROFILE_ONLY`, không trả mốc nào | PENDING | |
| R17 | Quyền, đổi giữa phiên | KT đang mở khung lịch sử với 21 mốc; QT gỡ vai trò Kế toán của KT; KT bấm "Xem thêm". Kiểm: test frontend, e2e | Lời gọi bị từ chối; các mốc đã tải không còn trên màn hình; phiên kết thúc và KT về màn đăng nhập kèm câu báo của cơ chế chung | PENDING | |
| R18 | Quyền, giao diện | KT mở chi tiết của một dòng Đăng nhập và một dòng Xuất (không có bản ghi bị tác động). Kiểm: test frontend (đề xuất, chờ BA, Q3) | Nút "Xem lịch sử bản ghi" không hiện | PENDING | |

### Khung lịch sử ở màn Nhật ký

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H13 | UC-02 bước 6, UI | Khung đang mở; bấm "Đóng". Kiểm: test frontend, app thật | Khung đóng; tiêu điểm về nút "Xem lịch sử bản ghi"; bộ lọc, trang, dòng đang mở chi tiết của màn Nhật ký không đổi; không có lời gọi đọc lại danh sách nhật ký | PENDING | |
| H14 | UC-02 bước 6 | KTT mở chi tiết của một dòng gán vai trò (loại đối tượng là lần gán vai trò của người dùng), bấm "Xem lịch sử bản ghi". Kiểm: test frontend, e2e (đề xuất, chờ BA, Q3) | Khung mở lịch sử của người dùng được gán, tiêu đề nêu người dùng đó; mốc của lần gán có trong danh sách | PENDING | |
| H15 | A3, A4, QT-09 | Một phòng ban, một hồ sơ nhân viên, một tài khoản kế toán đã bị xóa; KTT mở chi tiết dòng Xóa của từng bản ghi ở màn Nhật ký, bấm "Xem lịch sử bản ghi", mở mốc trên cùng. Kiểm: e2e, test frontend, app thật (phòng ban) | Nút vẫn bấm được; khung hiện câu A3 phía trên dòng thời gian; mốc trên cùng là Xóa; bảng so sánh của mốc đó có toàn bộ giá trị trước khi xóa, cột giá trị sau trống; các mốc trước đó còn đủ tới mốc Thêm | PENDING | |
| H16 | UI, lớp 0 | Mở khung ở 1440 với bản ghi có 3 mốc. Kiểm: app thật | Khung nằm bên phải, phủ một phần màn Nhật ký; có đủ tiêu đề, hai ô ngày, dòng đếm, bảng mốc năm cột, nút "Đóng"; bố cục bảng mốc giống thẻ lịch sử của khung Figma 823:12096 | PENDING | |
| E18 | A3 | Bản ghi đã xóa; trong khung nhập khoảng ngày không chứa ngày xóa nhưng có mốc khác. Kiểm: test frontend | Câu A3 vẫn hiện; danh sách chỉ gồm mốc trong khoảng ngày | PENDING | |
| E19 | UI, lớp 2 | Mở khung lần đầu; đóng rồi mở lại sau khi đã lọc ngày và mở một mốc. Kiểm: test frontend | Mỗi lần mở: hai ô ngày trống, 20 mốc mới nhất, không mốc nào đang mở, không còn câu báo của lần trước; dữ liệu được đọc lại | PENDING | |
| E20 | UI, Esc | Khung đang mở, tiêu điểm ở ô Từ ngày; nhấn Esc; nhấn Esc lần nữa. Kiểm: test frontend, app thật | Esc thứ nhất chỉ đóng khung lịch sử; vùng chi tiết dòng và bảng so sánh dưới danh sách (khung Figma 1667:211141 của US-02) vẫn hiện; Esc thứ hai không đóng thêm gì | PENDING | |
| E21 | UI | Khung đang mở cho phòng ban A, đã lọc ngày; mở chi tiết dòng của người dùng B và bấm "Xem lịch sử bản ghi". Kiểm: test frontend | Khung đổi sang lịch sử của B: tiêu đề của B, hai ô ngày trống, mốc của B; không mốc nào của A còn lại | PENDING | |
| E22 | UI, điều hướng | Khung đang mở: tải lại trang; mở lại khung rồi bấm Back, Forward; dán địa chỉ của màn Nhật ký vào tab mới. Kiểm: app thật, test frontend | Tải lại và tab mới: màn Nhật ký hiện, khung đóng (D7); Back rời màn Nhật ký như khi chưa mở khung, Forward quay lại với khung đóng; không màn nào hiện mốc cũ từ bộ nhớ | PENDING | |
| E23 | UI, mạng chậm | Máy chủ trả lời chậm 3 giây: mở khung của bản ghi A, ngay sau đó mở khung của bản ghi B. Kiểm: test frontend | Trong lúc chờ khung hiện dấu chờ; khi có trả lời chỉ hiện mốc của B dưới tiêu đề của B, mốc của A không hiện dưới tiêu đề của B | PENDING | |
| E24 | Nhiều tab | Khung đang mở ở tab 1; đăng xuất ở tab 2; ở tab 1 bấm "Xem thêm". Kiểm: test frontend | Tab 1 về màn đăng nhập theo cơ chế chung; không mốc nào được tải thêm; Back không hiện lại các mốc | PENDING | |
| E25 | Nhật ký | Đếm dòng `audit_logs`; KTT mở khung, lọc ngày, bấm "Xem thêm", mở ba mốc, đóng khung; đếm lại. Kiểm: e2e | Số dòng nhật ký không đổi: xem lịch sử không ghi dòng nào | PENDING | |
| E26 | Tải lớn | Một vai trò có 2.000 dòng nhật ký (đổi ô quyền); gọi route chi tiết và route mới trang đầu, rồi "Xem thêm" 5 lần. Kiểm: e2e | Mỗi lần trả lời dưới 1 giây trên máy thử; đúng 20 mốc mỗi lần; câu truy vấn đọc dòng dùng chỉ mục `(objectType, objectId, seq)` | PENDING | |
| E27 | UI, ngôn ngữ | Đổi sang tiếng Anh; mở khung ở màn Nhật ký và thẻ lịch sử của hồ sơ nhân viên; mở bảng so sánh; tạo E1, E3, A3, khoảng ngày ngược. Kiểm: test frontend, `i18n:check`, app thật | Không còn chữ tiếng Việt: tiêu đề khung, nút, tiêu đề cột, nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp", tên trường, câu E1, MSG-CHUNG-56, câu A3 đều có bản tiếng Anh; câu dài nhất không làm vỡ khung | PENDING | |
| E28 | Responsive | Khung lịch sử ở màn Nhật ký, bề rộng 1440, có mốc đang mở bảng so sánh. Kiểm: app thật | Khớp mô tả ở H16; bảng so sánh nằm gọn trong khung | PENDING | |
| E29 | Responsive | Như E28 ở bề rộng 768. Kiểm: app thật | Không vỡ: trang không cuộn ngang; bảng mốc và bảng so sánh cuộn ngang trong khung của nó; nút "Đóng" thấy và bấm được | PENDING | |
| E30 | Responsive | Như E28 ở bề rộng 375. Kiểm: app thật | Không vỡ: khung chiếm cả bề rộng, cuộn dọc tới mốc cuối và nút "Xem thêm"; hai ô ngày xếp dọc; nút "Đóng" thấy và bấm được | PENDING | |
| E31 | Responsive | Thẻ lịch sử trong trang chi tiết pháp nhân, bề rộng 1440, có mốc đang mở. Kiểm: app thật | Khớp khung Figma 823:12096 ở phần đã vẽ; bảng so sánh nằm trong thẻ | PENDING | |
| E32 | Responsive | Như E31 ở bề rộng 768. Kiểm: app thật | Không vỡ: bảng cuộn ngang trong khung, trang không cuộn ngang | PENDING | |
| E33 | Responsive | Như E31 ở bề rộng 375. Kiểm: app thật | Không vỡ: như E32; hai ô ngày xếp dọc | PENDING | |
| E34 | Responsive | Hộp lịch sử của phòng ban, bề rộng 1440, có mốc đang mở. Kiểm: app thật | Khớp khung Figma 824:15244 ở phần đã vẽ; hộp cuộn được tới nút "Đóng" | PENDING | |
| E35 | Responsive | Như E34 ở bề rộng 768. Kiểm: app thật | Không vỡ: hộp nằm gọn trong cửa sổ, bảng cuộn ngang trong hộp | PENDING | |
| E36 | Responsive | Như E34 ở bề rộng 375. Kiểm: app thật | Không vỡ: như E35; cuộn được tới nút "Đóng" | PENDING | |
| E37 | Liên story, FIN-02 US-01 | Kế toán mở Hệ thống tài khoản, chọn một tài khoản đã sửa hai lần. Kiểm: test frontend (`accounts-versions.test.tsx`, `account-view.test.ts`) | Danh sách lịch sử trong khung chi tiết tài khoản vẫn hiện từng lần sửa với thời điểm, người thao tác và nội dung như trước story; không lỗi đọc dữ liệu do đổi hình dạng trả lời | PENDING | |
| E43 | Quyền, trang chi tiết | Thêm khi `/work` (D13). Tổng giám đốc Hoàn Long (Xem FIN-01 ở HL, không giữ vai trò ở MDR) đang làm việc ở HL, mở thẻ Lịch sử thay đổi ở trang chi tiết pháp nhân Mindra. Kiểm: e2e (`companies.e2e-spec.ts`, ca H29) | Các mốc của Mindra hiện đủ giá trị trước và sau như trước story: trên trang chi tiết, dòng cùng phân hệ với quyền Xem mà route đã xét không bị ẩn giá trị; chỉ dòng của phân hệ khác mới xét riêng (R08) | PENDING | |
| E44 | E3, đặc tả v2.51 | Thêm theo `quy-tac.md@764e741`, mục Quyền xem và xuất nhật ký. Kế toán (Xem FIN-21, không có ô nào khác liên quan) mở từ màn Nhật ký lịch sử của một bản ghi có dòng Khôi phục sao lưu để trống cột Phân hệ. Kiểm: e2e | Mốc đó hiện đủ giá trị trước, giá trị sau: dòng để trống cột Phân hệ thì ai có Xem FIN-21 và thấy dòng đều xem được giá trị; dòng có cột Phân hệ vẫn theo quyền ở phân hệ đó | PENDING | |
| R22 | Quyền, dữ liệu | Thêm sau review vòng 1. Kế toán chỉ có Xem FIN-21 ở HL gọi route mới với mã một tệp căn cứ của Mindra. Kiểm: e2e (cùng ca R14) | Trả lời như bản ghi không có: không mốc nào, không tên, và không chứa mã pháp nhân Mindra | PENDING | |
| R19 | UI, lỗi tải, MSG-CHUNG-35 | Mở khung khi route mới trả 500; khi mất kết nối; khi trình duyệt ngoại tuyến; rồi đọc được 20 mốc và "Xem thêm" bị lỗi; bấm "Tải lại" mỗi lần. Kiểm: test frontend | Lỗi lúc mở: trong khung hiện câu lỗi (mất kết nối: MSG-CHUNG-35) kèm nút "Tải lại", danh sách nhật ký phía sau vẫn nguyên; "Xem thêm" lỗi: 20 mốc đã có còn nguyên, câu lỗi và "Tải lại" nằm dưới; "Tải lại" làm lại đúng lần đọc vừa lỗi | PENDING | |
| R20 | Phiên hết | Khung đang mở; phiên bị kết thúc ở máy chủ; bấm "Xem thêm". Kiểm: test frontend | Về màn đăng nhập kèm câu báo của cơ chế chung; không mốc nào được tải thêm | PENDING | |

### Liên story: ảnh hưởng lên story và phân hệ khác

Case của nhóm này kiểm phần story sửa có làm hỏng nơi khác không. Case cũ cần chạy lại chỉ dẫn mã ở mục Hồi quy; file TC của story trước không bị sửa.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H17 | Liên story, FIN-01 US-06, US-07, US-08, US-09 | Trên app thật, lần lượt ở năm màn (thẻ lịch sử người dùng, pháp nhân, hồ sơ nhân viên; hộp lịch sử phòng ban, vai trò): mở phần lịch sử của bản ghi có hơn 20 mốc, bấm "Xem thêm", mở một bảng so sánh, rồi quay về thẻ thông tin hoặc bấm "Đóng". Kiểm: app thật, `history-pages.test.tsx` | Cả năm màn hiện mốc gom theo lần thao tác, "Xem thêm" và bảng so sánh chạy; phần còn lại của màn không đổi: thẻ thông tin, nút Sửa, dòng đang chọn trên cây phòng ban và vai trò đang xem giữ nguyên sau khi đóng | PENDING | |
| H18 | Liên story, FIN-21 US-02; FIN-01 US-07 | Kế toán trưởng có Xem FIN-01-HR: ở màn Nhật ký mở dòng sửa một phòng ban, bấm "Xem lịch sử bản ghi", "Đóng", rồi "Mở bản ghi" và mở hộp Lịch sử thay đổi ở cây phòng ban. Kiểm: app thật, e2e so hai route | Hai nơi cùng số mốc, cùng thứ tự, cùng giá trị; sau "Đóng", danh sách, bộ lọc, vùng chi tiết dòng của màn Nhật ký như trước khi mở khung | PENDING | |
| H19 | Liên story, FIN-21 US-01, US-02; FIN-01 US-09 | Một dòng đổi số CCCD của hồ sơ nhân viên: xem ở vùng chi tiết dòng của màn Nhật ký, ở khung lịch sử, ở thẻ lịch sử của hồ sơ. Kiểm: e2e, app thật | Ba nơi cùng một dạng che 4 chữ số cuối; không nơi nào có nút "Hiện"; nút "Hiện" ở hồ sơ nhân viên vẫn chạy và vẫn ghi một dòng Hiện | PENDING | |
| E38 | Liên story, FIN-13; FIN-02 US-05 | Mở một bút toán đã sửa sau ghi sổ và xem lịch sử sửa bút toán; mở lịch sử khóa và mở lại của một kỳ. Kiểm: `journal-entry-reads`, `journal-amend`, `period-locks` e2e, `journal-entry-detail.test.tsx`, app thật | Hai lịch sử riêng này hiện như trước story: route `:id/history` của bút toán và của kỳ không đổi trả lời | PENDING | |
| E39 | Liên story, FIN-01 US-08 | Ở tab Lượt đăng nhập của Rà soát quyền: lọc khoảng ngày đúng, rồi khoảng ngày ngược. Kiểm: test frontend của `access-review`, app thật | Bộ lọc ngày của tab chạy như TC-08 E106: kiểu khoảng ngày dùng chung ở `src/lib` không bị story làm đổi | PENDING | |
| E40 | Liên story, FIN-03 US-01, US-07 | Mở trang chi tiết một đối tác, bấm "Hiện" một số; rồi Kế toán trưởng mở khung lịch sử của đối tác đó từ màn Nhật ký. Kiểm: `partner-audit.e2e-spec.ts`, app thật | Trang đối tác và nút "Hiện" như trước; khung hiện các mốc của chính đối tác, số của đối tác Cá nhân ở dạng che, không lỗi; mốc của bản ghi con của đối tác chưa có cho tới US-05 | PENDING | |
| E41 | Liên story, FIN-01 US-01 | Chạy phép kiểm chuỗi mã kiểm tra của nhật ký; mở lịch sử ở sáu màn và ở khung; chạy lại phép kiểm. Kiểm: `audit-log.e2e-spec.ts` | Chuỗi vẫn khớp; số dòng và mã kiểm tra dòng cuối không đổi: phần đọc lịch sử không ghi và không sửa dòng nhật ký | PENDING | |
| E42 | Liên story, FIN-01 US-13 | Chạy test "every page after login"; phiên bị kết thúc rồi điều hướng tới màn Nhật ký và tới năm màn có lịch sử. Kiểm: `router.session.test.tsx` | Mọi trang có phần lịch sử vẫn nằm dưới `SessionGate`; phiên hết thì về màn đăng nhập kèm câu báo, không trang nào hiện mốc cũ | PENDING | |
| R21 | Liên story, FIN-01 US-03, US-16 | Với từng route trong sáu route chi tiết: người không có ô Xem của phân hệ đó gọi route; mở thẳng đường dẫn của trang. Kiểm: e2e sáu route | Mỗi route vẫn từ chối đúng mã như trước story, không trả mốc nào và ghi đúng một dòng Bị từ chối; cách xử lý mở thẳng đường dẫn của US-16 không đổi | PENDING | |

## Case chờ story khác

Cập nhật 31/12/2026: US-02 đã có màn (nhánh `feature/TASK-1536/fin-21-us-02-man-nhat-ky`, `164ceded`) và code đó đã có trên nhánh của story này, nên các case chờ US-02 trong bảng dưới chạy được ở `/release`. Phần còn chờ: tên trường tiếng Việt ở bảng so sánh của loại bản ghi chưa có bảng trường (bảng nhãn của US-02, issue #131); H19 còn chờ US-01 và US-02 cùng vào một nhánh chạy được trên trình duyệt.

Các case dưới đây chỉ chạy được khi story ghi ở cột giữa đã có code (đã push sau `/work`, hoặc đã vào `develop`). Case không có trong bảng thì không chờ story nào. Khi nhận tin story đó xong, chạy các case này và ghi kết quả ở bảng case phía trên.

| Case | Chờ story | Cần gì ở story đó |
| --- | --- | --- |
| H12, H13, H14, H15, H16, E18, E19, E20, E21, E22, E23, E24, R02, R03, R17, R18, R19, R20 | FIN-21 US-02 | Màn Nhật ký, vùng chi tiết dòng (nơi đặt nút "Xem lịch sử bản ghi"), feature nhật ký ở frontend |
| E28, E29, E30 | FIN-21 US-02 | Màn Nhật ký để chụp khung ở ba bề rộng |
| E12, E17, E27, R01 (phần ở khung của màn Nhật ký) | FIN-21 US-02 | Như trên; phần ở năm màn FIN-01 của E27, R01 không chờ |
| H18, E40, E42 | FIN-21 US-02 | Màn Nhật ký, nút "Mở bản ghi", route của màn nằm dưới `SessionGate` |
| H19 | FIN-21 US-01 và US-02 | Số cá nhân đọc ra ở dạng che ở vùng chi tiết dòng của màn Nhật ký |
| E05 (phần suy phân hệ của dòng cũ) | FIN-21 US-02 | Bảng phân hệ theo loại đối tượng dùng chung (D6); US-04 làm trước thì US-02 dùng lại |

Case e2e của route mới (H11, E08, E14, E15, E16, E25, R04, R06, R07, R10 đến R16) không chờ US-02: route do story này làm; chỉ tên route chốt cùng US-02. H03 và R08 dùng dòng dựng thẳng nên không chờ US-06.

Story khác đang chờ story này: US-05 (phần dùng chung, hợp đồng mốc, cách đăng ký bản ghi con); US-06, US-08 (khóa của dòng Liên kết tệp ở D4); US-02 (nút "Xem lịch sử bản ghi" trong vùng chi tiết dòng). Khi code của story này được push sau `/work` và khi vào `develop`, báo các session đó và session điều phối.

## Hồi quy

Story sửa thành phần dùng chung, nên các case lịch sử đang PASS ở FIN-01 phải chạy lại ở `/release`. Theo lời dặn của chủ dự án ngày 31/12/2026, case mới ghi ở file này, file TC của các story trước không bị sửa. Không case nào mang mã TASK-1384: các case 20 mốc và "Xem thêm" ghi mã TASK-1358 và issue #129.

| File TC (không sửa) | Case chạy lại, kết quả ghi ở báo cáo của story này | Case cũ không chạy lại vì đặc tả mới đổi kết quả mong đợi; thay bằng case của file này |
| --- | --- | --- |
| `fin-01/US-06-quan-ly-nguoi-dung/TC-06-quan-ly-nguoi-dung.md` | H33, H35, H36, H37, H38, H39, H40, H42, H46, H63, E23 đến E30, E32, E34 đến E37, E40, E51, E89, E90, R23 đến R26, R29, R31, R32, R33, R53 | H34: thay bằng H04; E33: thay bằng R01; E39: thay bằng H06, E06 |
| `fin-01/US-07-phap-nhan-va-phong-ban/TC-07-phap-nhan-va-phong-ban.md` | H20, H28, H29, H33, H34, H35, H122, E25, E26, E27, E31, R32, R40, R41, R45 | E28: thay bằng R01 |
| `fin-01/US-08-vai-tro-ma-tran-quyen-va-ra-soat/TC-08-vai-tro-ma-tran-quyen-va-ra-soat.md` | H49 đến H52, E79, E80, E82, E83, E84, E88, E90, E91, E95, E101, R42, R43, R44, R46, R48 | Không có |
| `fin-01/US-09-ho-so-nhan-vien-va-nghi-viec/TC-09-ho-so-nhan-vien-va-nghi-viec.md` | H33, H81, H84, H85, H103, E74, E75, E76, E88, R78, R79, R84 | E77: thay bằng R01 |
| `fin-01/TC-lien-story.md` | X1, X8 | Không có |
| Test tự động | `user-history.e2e-spec.ts`, phần lịch sử của `companies`, `departments`, `employees`, `roles`, `accounts`, `prior-leavers` e2e; `record-history-panel.test.tsx`, `history-pages.test.tsx`, `fin02-reads.test.tsx`, `refused-screens.test.tsx`, `router.session.test.tsx` | Khẳng định "mỗi trường một dòng" và câu E1 cũ trong code test được sửa ở `/work` |
