Last run: 2026-12-31
Last synced: 2026-12-30

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/04-xuat-nhat-ky.md@9fdb4da (FIN-21-UC-04, biểu đồ luồng của BA); 00-tong-quan.md@9fdb4da, Yêu cầu chung; quy-tac.md@9fdb4da, mục Quyền xem và xuất nhật ký, Việc nào được ghi nhật ký, Nội dung của một dòng nhật ký; 01-ghi-nhat-ky.md@9fdb4da, bảng Dữ liệu của một dòng nhật ký; r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da; r0-fin-01.md@9fdb4da, mục 7.1 -->

Tài khoản theo mục 5 của [test-plan.md](../test-plan.md): Kế toán trưởng (Xem và Xuất dữ liệu, Hoàn Long và Mindra), Kế toán (chỉ Xem), Tổng giám đốc Hoàn Long (chỉ Xem), người thiếu Xem, Quản lý (không ô nào), Quản trị viên. Thêm một người có Xem và Xuất dữ liệu trên FIN-21 chỉ tại Hoàn Long (tạo trước `/release`).
Giả định: màn Nhật ký, route danh sách với mười ô lọc, phần che số và phần xét quyền xem giá trị trước, sau đã có từ US-02 (chưa có code ngày 30/12/2026). Route của story này là dự kiến, ghi ở [plan.md](plan.md).
Khung Figma (tệp `7PUbmoUj7hNky7AcbRKt8d`, trang FIN-21 v0.3.0, mục 4.4): hộp hỏi `1665:70492`, đã xuất `1667:216983`, không có dòng để xuất `1667:211533`, xuất không thành công `1665:70562`, không có nút `1665:70637`.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Nút "Xuất Excel" trên màn Nhật ký; bốn route dự kiến: đếm, tạo lượt xuất, hỏi trạng thái và hủy, tải tệp; phần dọn tệp tạm trong việc 02:00 | 6/6 | H01, H03, H28, E28, E39 |
| Trường nhập | Bộ lọc gửi kèm lệnh đếm và lệnh tạo (mười ô của US-02), mốc số thứ tự, khóa chống gửi lặp. Vùng sai của từng ô lọc đã kiểm ở US-02; ở đây một case cho mỗi route dùng lại phép kiểm đó | 3/3 | H21, R16, R28 |
| Quy tắc nhiều điều kiện (bảng quyết định) | Số dòng khớp: 0, từ 1 đến 1.000.000, trên 1.000.000 | 3/3 cột | R01, H01, R02 |
| Quy tắc nhiều điều kiện (bảng quyết định) | Nút hiện: Xem × Xuất dữ liệu × pháp nhân đang làm việc | 4/4 cột sau khi gộp | H31, R19, R22, E33 |
| Quy tắc nhiều điều kiện (bảng quyết định) | Hai cột giá trị của một dòng trong tệp: quyền Xem ở phân hệ của dòng × pháp nhân của dòng (riêng, Dùng chung) × FIN-01 hay FIN-01-HR | 5/5 cột | H16, H20, E19, E20, E21 |
| Thực thể có vòng đời | Lượt xuất: chờ, đang tạo, sẵn sàng, đã giao, hỏng, đã hủy, hết hạn × thao tác hỏi, hủy, tải | 5/5 chuyển, 4/4 ô cấm | H28, E28, E31, E39, R15, R26, R34 |
| Mốc thời gian | Giờ Việt Nam ở cột Thời điểm, thời điểm xuất và biên ngày của bộ lọc; tệp tạm giữ 24 giờ | 4/4 | H25, E12, E39 |
| Trạng thái dùng chung | Khóa chống gửi lặp của lệnh tạo; lượt đang chạy (mỗi lần một lượt); dòng Xuất ghi đúng một lần khi giao tệp | 3/3 | E24, E25, E26 |
| Phụ thuộc bên ngoài | Kho lưu tệp (lỗi, hết thời gian chờ); database lúc ghi dòng Xuất; máy chủ frontend (giới hạn 15 giây) | 4/4 | R06, R08, R09, H29 |
| Danh sách | Tệp gồm mọi trang; biên số dòng 0, 1, 1.000.000, 1.000.001; biên lô đọc nội bộ (đúng một lô, một lô cộng một) | 7/7 | H13, R01, E01, E02, R02, E22, E23 |
| Phân quyền và phạm vi dữ liệu | Ma trận 4 thao tác × 7 loại người gọi: 12/12 cột sau khi gộp | 12/12 | H31, R19 đến R24, R26, R31 |
| Phân quyền, tầng API | Gọi thẳng từng route bằng từng loại người gọi; ca riêng của Finny | Đủ, trừ một ô ở Câu hỏi mở | R20 đến R24, R28 đến R32 |
| Phân quyền, tầng giao diện | Nút ẩn, nút hiện, quyền đổi giữa chừng | Đủ | H31, R19, R25, R33, R37, E33 |
| Phân quyền, tầng dữ liệu | Lượt của người khác; dòng của pháp nhân không được thấy; lọc theo pháp nhân không có quyền | Đủ | R26, R27, E32 |
| Phân quyền, `@ConfirmPassword()` | Không có: đặc tả không yêu cầu hỏi lại mật khẩu khi xuất nhật ký | — | — |
| Nhánh của biểu đồ | 5 nút rẽ của biểu đồ UC-04: có dòng khớp, hơn 1.000.000, bấm Xuất, tạo tệp được, ghi dòng Xuất | 5/5 | R01, R02, H02, R06, H03, H26 |
| Câu chữ và chi tiết của yêu cầu | Bảng "Đối chiếu từng câu của đặc tả" bên dưới: 62 dòng | 59/62, 3 dòng ở Câu hỏi mở | Xem bảng |
| Điều hướng | Màn Nhật ký × mở thẳng, tải lại, Back, Forward sau khi xuất. Story không có lần tự chuyển trang nào: xuất xong ở lại trang | 4/4 | H03, E36, E37, E38 |
| Bàn phím và tiêu điểm | Hộp hỏi: Enter, Enter hai lần, Esc, Tab, tiêu điểm khi mở và khi đóng | 5/5 | H06, H07, H08, E03 |
| Trạng thái đổi khi trang đang mở | Phiên kết thúc, vai trò đổi, ô quyền bị tắt, chuyển pháp nhân ở tab khác, dòng nhật ký mới × bấm Xuất, đang chờ, tải tệp | 7/7 ô có nghĩa | R32, R33, R34, R35, R37, E16, E34 |
| Tương tác với phần khác | Bảng ảnh hưởng ở [plan.md](plan.md): màn Nhật ký của US-02, US-04, Kho tệp của US-09, báo cáo ngoại lệ của US-14, nút bận của năm story khác, việc 02:00, máy chủ frontend, kho lưu, xuất tệp của FIN-13, FIN-02, FIN-03, ma trận quyền và chuỗi nhật ký của FIN-01 | 14/14 dòng có case mới; 10 dòng case cũ chạy lại | H36 đến H39, E45 đến E54; bảng "Case cũ chạy lại" ở cuối file |
| Thành phần của màn hình | Nút "Xuất Excel"; hộp hỏi (câu, nút "Không", nút "Xuất"); câu báo ở góc màn hình. Năm lớp | 5/5 lớp | H04, H05, H01, H06 đến H09 |
| Trạng thái của giao diện | Lần đếm: đang chờ, lỗi kèm "Tải lại", có số, 0 dòng; lệnh xuất: đang gửi, lỗi | 6/6 | H11, R03, R04, R05, R01, H03, R06 |
| Dữ liệu đang nhập dở | Không có: hộp hỏi không có ô nhập, nên không áp `useFormLeave`, `LeaveGuard`, MSG-CHUNG-37 | — | — |
| Hiển thị và định dạng | Số dòng có dấu chấm phân cách nghìn; ngày giờ; số bị che; ô không có giá trị; ô rất dài; chữ giống công thức; ký tự đặc biệt | 7/7 | H05, H25, H18, E15, E07, E13, E14 |
| Nhật ký và dấu vết | Bảng thao tác × kết quả: xuất thành công (một dòng Xuất), bị từ chối (một dòng Bị từ chối), lỗi giữa chừng (không dòng), bấm "Không" (không dòng), chỉ mở màn (không dòng) | 5/5 | H26, H27, R21, R06, H02, R25 |
| Kích thước màn hình | Màn Nhật ký với nút và hộp hỏi ở 375, 768, 1440 | 3/3 | H32, H33, H34 |
| Ngôn ngữ | Nút, hộp hỏi, bốn câu báo ở tiếng Việt và tiếng Anh; nội dung tệp: xem Quyết định kỹ thuật 5 của plan | 2/2 | H12, H35 |
| Thư và thông báo gửi đi | Không có: UC-04 không gửi thư hay tin; tin Lark của FIN-21 ngoài phạm vi | — | — |
| Việc chạy theo giờ | Phần dọn tệp xuất tạm thêm vào việc 02:00 đang có: đúng mốc và lệch một bước, không có gì để dọn, chạy hai lần liền, hỏng giữa chừng rồi chạy lại. Chạy đúng giờ và chạy bù là của bộ chạy việc đang có, không đổi | 4/4 | E39, E40, E41 |
| Dữ liệu cũ và nâng cấp | Một migration thêm bảng lượt xuất; không đổi bảng đang có | 1/1 | E42 |
| Nhiều tab, nhiều thiết bị | Hai tab cùng xuất; chuyển pháp nhân ở tab khác; người khác đăng nhập cùng trình duyệt; bấm "Không" rồi kết quả tới muộn | 4/4 | E25, R37, E35, E30 |
| Bảo mật ở đầu vào | Mã lượt xuất của người khác; trường thừa trong body; đổi phương thức; chữ giống công thức và mã HTML trong giá trị; câu báo không lộ chi tiết | 5/5 | R26, R28, R29, E13, E14, R36 |
| Tải lớn và tốc độ | 1.000.000 dòng thật trên database thử; lần đếm trên bảng lớn; tệp tạo lâu hơn giới hạn 15 giây của máy chủ frontend | 3/3 | E43, E44, H29, H30 |
| Khả năng tiếp cận | Hộp hỏi và nút đang xử lý, kiểm bằng cây truy cập | 1/1 | H10 |
| Trình duyệt và thiết bị | Chrome | 1/1 | H03, E18 |
| Mạng chậm, mất mạng | Lần đếm chậm; mất mạng lúc gửi lệnh tạo, lúc hỏi trạng thái, lúc tải tệp; hết thời gian chờ rồi bấm lại; trả lời muộn | 6/6 | H11, R11, R12, R13, R14, E30 |
| Ngoài phạm vi | Xuất danh sách ở màn Kho tệp | — | US-09 |
| Ngoài phạm vi | Màn Nhật ký, mười ô lọc, sắp xếp, chỉ mục database, che số khi đọc, xét quyền xem giá trị trước, sau, câu E1 đến E5 của UC-02 | — | US-02 (và US-01 cho phần đọc số ở dạng che) |
| Ngoài phạm vi | Dòng "số lần xuất dữ liệu" của báo cáo ngoại lệ đọc dòng Xuất | — | US-14 |
| Ngoài phạm vi | Trình duyệt Edge, Safari | — | Chủ dự án chỉ cam kết Chrome |
| Câu hỏi mở | Q1: tệp có cột riêng cho Pháp nhân liên quan (2a) và Người chạy lệnh, văn bản (3a) không, và thứ tự cột | — | Chờ duyệt để hỏi BA; H14 viết theo đề xuất |
| Câu hỏi mở | Q2: thứ tự dòng trong tệp khi màn đang sắp theo một cột khác | — | Chờ duyệt để hỏi BA; chưa có case |
| Câu hỏi mở | Q3: tên tệp tải về | — | Chờ duyệt để hỏi BA; H28 chỉ kiểm tệp có tên và đuôi `.xlsx` |
| Câu hỏi mở | Q4: pháp nhân đang làm việc ngừng hoạt động thì có xuất nhật ký được không | — | Chờ duyệt để hỏi BA; chưa có case |

## Đối chiếu từng câu của đặc tả

Nguồn viết tắt: `04` là `finny-tai-lieu-ba/docs/r0-fin-21/04-xuat-nhat-ky.md@9fdb4da`; `QT` là `quy-tac.md@9fdb4da`; `00` là `00-tong-quan.md@9fdb4da`; `01` là `01-ghi-nhat-ky.md@9fdb4da`; `QƯ` là `r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da`.

| # | Nguồn | Câu nguyên văn | Case |
| --- | --- | --- | --- |
| 1 | 04, đầu tệp | Người có quyền "Xuất dữ liệu" trên FIN-21 xuất các **dòng nhật ký** đang lọc ra tệp Excel. | H03, E05 |
| 2 | 04, Kích hoạt | Người dùng đang ở màn hình **Nhật ký truy cập** (Tra cứu nhật ký truy cập), có quyền "Xem" và quyền "Xuất dữ liệu" trên FIN-21, bấm "Xuất Excel" | H01, H31, R22 |
| 3 | 04, Điều kiện trước | Như Tra cứu nhật ký truy cập, thêm quyền "Xuất dữ liệu" trên FIN-21 | R21; Câu hỏi mở Q4 |
| 4 | 04, Kết quả | Một tệp Excel chứa tất cả dòng nhật ký khớp điều kiện lọc, tối đa 1.000.000 dòng. | H13, E02, E22 |
| 5 | 04, Kết quả | Nhật ký có thêm một dòng Xuất | H26, H27 |
| 6 | 04, Khi không thành công | Không có dòng khớp, có hơn 1.000.000 dòng khớp hoặc lỗi tạo tệp: không có tệp, không ghi dòng Xuất | R01, R02, R06 |
| 7 | 04, bước 1 | Người dùng lọc nhật ký theo bảng Điều kiện lọc nhật ký (Tra cứu nhật ký truy cập), bấm "Xuất Excel" | H21 |
| 8 | 04, bước 2 | Hệ thống hiện hộp thoại "Số dòng sẽ xuất: 8. Xuất các dòng nhật ký đang lọc ra tệp Excel?" với nút "Không" và nút "Xuất". | H01 |
| 9 | 04, bước 2 | Có hơn 1.000.000 dòng khớp thì không hiện hộp này, theo E3 | R02 |
| 10 | 04, bước 3 | Người dùng bấm "Xuất". | H03 |
| 11 | 04, bước 3 | Bấm "Không" thì hộp thoại đóng, không tạo tệp | H02, E06 |
| 12 | 04, bước 4 | Hệ thống tạo tệp Excel gồm tất cả dòng khớp điều kiện lọc, không chỉ trang đang xem. | H13 |
| 13 | 04, bước 4 | Các cột theo bảng Dữ liệu của một dòng nhật ký (Ghi nhật ký truy cập tự động), cùng tên cột như trên màn hình. | H14; Câu hỏi mở Q1 |
| 14 | 04, bước 4 | Tệp có cột số thứ tự. | H14 |
| 15 | 04, bước 4 | Tệp không có cột mã kiểm tra dòng. | H14 |
| 16 | 04, bước 4 | **Giá trị trước** và **giá trị sau** ghi dạng "tên trường: giá trị", mỗi trường một dòng trong ô. | H16, H17 |
| 17 | 04, bước 4 | Một ô Excel chứa tối đa 32.767 ký tự. | E08 |
| 18 | 04, bước 4 | Nội dung dài hơn thì cắt ở dòng chi tiết cuối cùng còn vừa và ghi thêm "… còn {N} dòng, xem trên Finny". | E07, E09, E10, E11 |
| 19 | 04, bước 4 | Ví dụ: dòng Sửa bút toán đã ghi sổ của bút toán 400 dòng, ô chỉ vừa 320 dòng thì kết thúc bằng "… còn 80 dòng, xem trên Finny". | E07 |
| 20 | 04, bước 4 | Các số ở mục Quyền xem và xuất nhật ký, dòng "Số bị che", gồm số của đối tác loại Cá nhân, ghi dạng che, chỉ 4 chữ số cuối | H18 |
| 21 | 04, bước 5 | Trình duyệt tải tệp về. | H03, H28 |
| 22 | 04, bước 5 | Hệ thống hiện "Đã xuất {N} dòng nhật ký ra tệp Excel". | H03 |
| 23 | 04, bước 5 | Ví dụ: "Đã xuất 8 dòng nhật ký ra tệp Excel". | H03 |
| 24 | 04, bước 5 | {N} là số dòng nhật ký trong tệp. | E01, E16 |
| 25 | 04, bước 5 | Đầu tệp ghi điều kiện lọc, | H15, H23 |
| 26 | 04, bước 5 | người xuất, | H15 |
| 27 | 04, bước 5 | thời điểm xuất, | H15, H25 |
| 28 | 04, bước 5 | số dòng, | H15 |
| 29 | 04, bước 5 | số thứ tự nhỏ nhất và lớn nhất. | H15, E01 |
| 30 | 04, bước 5 | Hệ thống ghi một dòng nhật ký Xuất, giá trị sau có điều kiện lọc và số dòng đã xuất (mục Việc nào được ghi nhật ký, dòng "Xuất dữ liệu ra tệp") | H26 |
| 31 | 04, biểu đồ | Có dòng khớp điều kiện lọc? Không: Hệ thống báo không có dòng nhật ký để xuất, không tạo tệp | R01 |
| 32 | 04, biểu đồ | Có hơn 1.000.000 dòng khớp? Có: Hệ thống báo hãy thu hẹp bộ lọc, không tạo tệp | R02 |
| 33 | 04, biểu đồ | Người dùng bấm Xuất? Không: Hộp thoại đóng, không tạo tệp | H02 |
| 34 | 04, biểu đồ | Tạo tệp được? Không: Hệ thống báo xuất không thành công, hãy thử lại | R06 |
| 35 | 04, biểu đồ | Trình duyệt tải tệp về, hệ thống báo số dòng đã xuất; Hệ thống ghi một dòng nhật ký Xuất | H03, H26 |
| 36 | 04, A1 | Người dùng không có quyền "Xuất dữ liệu" trên FIN-21. Ví dụ: Tổng giám đốc Hoàn Long. Nút "Xuất Excel" không hiện | R19 |
| 37 | 04, A2 | Dòng có cột **Phân hệ** là phân hệ mà người xuất không có quyền "Xem": Dòng vẫn có trong tệp. | H20 |
| 38 | 04, A2 | Hai cột giá trị trước và giá trị sau để trống (mục Quyền xem và xuất nhật ký, dòng "Tệp xuất") | H20 |
| 39 | 04, E1 | Hiện "Không có dòng nhật ký nào để xuất. Hãy đổi điều kiện lọc", không tạo tệp, không ghi dòng Xuất | R01, R17 |
| 40 | 04, E2 | Hiện "Xuất nhật ký không thành công. Hãy thử lại" | R06, R08, R09, R10 |
| 41 | 04, E3 | Hiện "Có hơn 1.000.000 dòng. Hãy thu hẹp bộ lọc rồi xuất lại", không tạo tệp, không ghi dòng Xuất | R02, R18 |
| 42 | QT, Quyền xem và xuất nhật ký, dòng Quyền xem nhật ký | Xuất nhật ký cần thêm quyền "Xuất dữ liệu" trên FIN-21. | R21, R22, R23 |
| 43 | QT, cùng mục, dòng Dòng nhật ký người xem được thấy | Người dùng chỉ thấy dòng nhật ký của các pháp nhân mà mình có quyền "Xem" trên FIN-21, và các dòng Dùng chung. | E32 |
| 44 | QT, cùng mục, dòng Lọc theo Pháp nhân liên quan | Lọc theo một pháp nhân thì ra cả các dòng có pháp nhân đó trong Pháp nhân liên quan, với người có quyền "Xem" trên FIN-21 tại pháp nhân đó. | H22 |
| 45 | QT, cùng mục, dòng Tệp xuất | Tệp xuất gồm đúng các dòng khớp điều kiện lọc mà người xuất được phép thấy theo dòng "Quyền xem nhật ký". | E32, R27 |
| 46 | QT, cùng mục, dòng Tệp xuất | Giá trị trước và giá trị sau chỉ được xuất với các dòng người xuất mở được theo dòng "Xem giá trị trước, giá trị sau". | H20 |
| 47 | QT, cùng mục, dòng Xem giá trị trước, giá trị sau | Quyền Xem xét tại pháp nhân của dòng. | E19 |
| 48 | QT, cùng mục, dòng Xem giá trị trước, giá trị sau | Dòng Dùng chung xét tại pháp nhân đang làm việc. | E20 |
| 49 | QT, cùng mục, dòng Xem giá trị trước, giá trị sau | Dòng của phòng ban, hồ sơ nhân viên, đề nghị đổi tài khoản nhận lương (do nhân viên tự gửi) ghi cột Phân hệ là FIN-01-HR. Quyền xem giá trị trước, giá trị sau của các dòng này xét theo quyền "Xem" ở phân hệ FIN-01-HR trong ma trận quyền. | E21 |
| 50 | QT, cùng mục, dòng Số bị che | Số của nhân viên: số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương. | H18 |
| 51 | QT, cùng mục, dòng Số bị che | Số của đối tác loại Cá nhân: số giấy tờ (kể cả số giấy tờ khác), mã số thuế, số tài khoản ngân hàng, theo FIN-03. | H18 |
| 52 | QT, cùng mục, dòng Số bị che | Số tài khoản của nguồn tiền ngân hàng, theo FIN-02. | H18 |
| 53 | QT, cùng mục, dòng Số bị che | Việc che áp dụng cả trên màn hình, ở phần Lịch sử thay đổi và trong tệp xuất. | H18 |
| 54 | QT, cùng mục, dòng Dòng lương của bút toán | Dòng lương của bút toán được che như ở FIN-13, cả trong giá trị trước, giá trị sau của nhật ký, phần Lịch sử thay đổi và tệp xuất. | H19 |
| 55 | QT, Việc nào được ghi nhật ký, dòng Xuất dữ liệu ra tệp | Thao tác Xuất: mỗi lần xuất dữ liệu ra tệp sinh một dòng nhật ký Xuất, ghi điều kiện lọc và số dòng đã xuất | H26, H27, E26 |
| 56 | QT, Nội dung của một dòng nhật ký, dòng Loại đối tượng của dòng không gắn bản ghi | Xuất, In: "Màn hình" kèm tên màn hình hoặc tên báo cáo được xuất, in. | H26 |
| 57 | QT, cùng mục, dòng Giá trị trước và giá trị sau | Xuất: không có giá trị trước. Giá trị sau ghi điều kiện lọc và số dòng đã xuất. | H26 |
| 58 | QT, cùng mục, dòng Lưu cùng thao tác | Thao tác không thành công thì không có dòng nhật ký. Không ghi được dòng nhật ký thì thao tác cũng không được thực hiện. | R06, R09 |
| 59 | 00, Yêu cầu chung dòng 10 | Áp cho các nút sau: Tải lên, Xuất, Xuất Excel, Gắn bản sao, Đưa vào lưu trữ, Hủy tệp, Xác nhận đã xem. Sau khi bấm, nút mờ và đổi chữ thành "Đang xử lý…" cho tới khi có kết quả, nên bấm hai lần không làm hai lần. | H03, H11, E03, E04 |
| 60 | 00, Yêu cầu chung dòng 1; 01, bảng Dữ liệu của một dòng nhật ký, dòng 1 | Thời gian theo giờ Việt Nam (UTC+7). Ngày giờ dd/mm/yyyy hh:mm:ss, giờ Việt Nam | H25, E12 |
| 61 | QƯ, mục 1, dòng Sau khi bấm nút, hộp xác nhận, nút Đóng và Hủy | a) thành công thì đóng hộp, ở lại trang đang xem, tải lại dữ liệu, câu báo hiện ở góc màn hình 5 giây; c) Lỗi thì giữ hộp mở cùng dữ liệu đã nhập; d) Hộp xác nhận nêu việc và hậu quả, có nút đồng ý ghi đúng việc và nút "Không"; f) bấm Esc thì như bấm nút đóng của hộp đang mở: hộp xác nhận như "Không" | H03, R06, H01, H07 |
| 62 | QƯ, mục 1, dòng Xuất Excel; dòng Ngày, giờ, số, tiền; dòng Chờ máy chủ, mất kết nối | Xuất Excel đúng các cột và bộ lọc đang xem; trường nhạy cảm che như trên màn hình. Số dùng dấu chấm phân cách nghìn và dấu phẩy thập phân. Khi tải màn hình, danh sách hoặc tệp lên bị lỗi mạng thì hiện MSG-CHUNG-35 kèm nút "Tải lại". | H21, H18, H05, R03; Câu hỏi mở Q2 (phần "đang xem" không nói thứ tự sắp xếp) |

Chỗ UC-04 ghi khác Quy ước giao diện chung: cột của tệp theo bảng Dữ liệu của một dòng nhật ký, không theo bảy cột của danh sách (dòng 13). Làm theo UC-04.

### Nút "Xuất Excel" và hộp hỏi số dòng

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | Chính | Kế toán trưởng tại Hoàn Long, bộ lọc mặc định, 8 dòng khớp; bấm "Xuất Excel" | Hộp thoại ghi câu của bước 2 với số 8, có nút "Không" và nút "Xuất"; chưa có lượt xuất, chưa có tệp, nhật ký chưa thêm dòng nào | PASS | artifacts/H01-buoc-2-hop-hoi-so-dong.png |
| H02 | 3 | Hộp của H01 đang mở; bấm "Không" | Hộp đóng; không có lượt xuất, không có tệp, không có dòng Xuất; bộ lọc, trang đang xem và danh sách giữ nguyên | PASS | |
| H03 | Chính | Hộp của H01 đang mở; bấm "Xuất" | Nút "Xuất" mờ, chữ "Đang xử lý…" cho tới khi có kết quả; Chrome tải về một tệp `.xlsx`; hộp đóng; góc màn hình hiện câu của bước 5 với N = 8 trong 5 giây; vẫn ở màn Nhật ký, bộ lọc giữ nguyên | PASS | artifacts/H03-buoc-3-nut-dang-xu-ly.png, artifacts/H03-buoc-5-da-xuat-tep.png |
| H04 | UI | Lớp 0 và 1, Kế toán trưởng, 1440 | Nút "Xuất Excel" ở đúng vị trí của màn gốc trong khung `1665:70492`; hộp hỏi đúng khung: một câu, hai nút, thứ tự nút như khung | PENDING | |
| H05 | UI | Lớp 2 và 3, hộp vừa mở với 12.345 dòng khớp | Số dòng viết "12.345"; nút "Xuất" màu chính, không đỏ, đang bật; nút "Không" đang bật; hộp không có ô nhập, không có nút X ngoài hai nút nếu khung không vẽ | PASS | artifacts/H05-buoc-1-so-dong-co-dau-cham.png |
| H06 | UI | Hộp đang mở; bấm Enter một lần | Như bấm "Xuất": đúng một lượt xuất được gửi | FAIL | |
| H07 | UI | Hộp đang mở, chưa bấm gì; bấm Esc | Như bấm "Không" (kết quả của H02) | PASS | |
| H08 | UI | Mở hộp, bấm Tab và Shift+Tab nhiều lần, rồi đóng hộp | Khi mở, tiêu điểm nằm trong hộp; Tab chỉ đi giữa hai nút, không lọt ra màn phía sau; khi đóng, tiêu điểm về nút "Xuất Excel" | PASS | artifacts/H08-buoc-1-tieu-diem-trong-hop.png |
| H09 | UI | Đóng hộp bằng "Không" sau một lần lỗi E2, thêm một dòng nhật ký khớp bộ lọc, bấm "Xuất Excel" lại | Hộp mở với số dòng mới; không còn câu lỗi của lần trước; nút "Xuất" đang bật | PASS | |
| H10 | UI | Cây truy cập của Chrome khi hộp mở và khi đang xử lý | Hộp có vai trò hộp thoại và có tên; hai nút có tên; lúc đang xử lý nút "Xuất" được báo là đang bận và không bấm được | PASS | |
| H11 | UI | Máy chủ trả lời lần đếm sau 3 giây; bấm "Xuất Excel" | Trong lúc chờ, nút "Xuất Excel" mờ và ghi "Đang xử lý…"; không hiện hộp rỗng; có số rồi mới mở hộp | PASS | artifacts/H11-buoc-1-nut-dang-dem.png |
| H12 | UI | Giao diện tiếng Anh; đi lại H01, H03, R01, R02, R06 | Nút, câu của hộp, hai nút, câu báo bước 5, câu E1, E2, E3 và chữ "Đang xử lý…" đều bằng tiếng Anh; không còn chữ tiếng Việt hay khóa chưa dịch | PASS | artifacts/H12-buoc-1-hop-hoi-tieng-anh.png, artifacts/H12-buoc-2-cau-bao-tieng-anh.png |
| E01 | 2 | Đúng 1 dòng khớp; xuất | Hộp ghi số 1; tệp có 1 dòng nhật ký; đầu tệp ghi số dòng 1, số thứ tự nhỏ nhất bằng số thứ tự lớn nhất; câu bước 5 với N = 1 | PASS | |
| E02 | E3 | Lần đếm trả 1.000.000 (số đếm giả ở test); bấm "Xuất Excel" rồi "Xuất" | Hộp ghi "1.000.000"; lệnh tạo lượt xuất được nhận, không bị từ chối vì quá ngưỡng | PASS | |
| E03 | 00 dòng 10 | Hộp đang mở; bấm đúp "Xuất", và ở lần chạy khác bấm Enter hai lần liền | Chỉ một lệnh tạo được gửi; một tệp; một dòng Xuất | PASS | |
| E04 | UI | Bấm đúp "Xuất Excel" | Chỉ một lần đếm được gửi; chỉ một hộp mở | PASS | |
| E05 | 1 | Danh sách đang hiện "Kết quả của lần lọc trước" vì ô Từ ngày vừa gõ sai (UC-02 E3); bấm "Xuất Excel" | Hộp nêu số dòng của bộ lọc đang áp cho danh sách (lần lọc trước); tệp gồm đúng các dòng đó; đầu tệp ghi điều kiện của lần lọc trước | PENDING | |
| E06 | 3 | Lượt xuất đang chạy, nút "Xuất" đang ghi "Đang xử lý…"; bấm "Không", và ở lần chạy khác bấm Esc | Hộp đóng; lượt bị hủy; không có tệp tải về; không có dòng Xuất; không có câu báo | BYPASS | |
| R01 | E1 | Bộ lọc không khớp dòng nào; bấm "Xuất Excel" | Không hiện hộp hỏi; hiện câu E1 như khung `1667:211533`; không có lượt xuất, không có tệp, không có dòng Xuất | PASS | artifacts/R01-buoc-1-cau-khong-co-dong.png |
| R02 | E3 | Lần đếm trả 1.000.001 (số đếm giả ở test); bấm "Xuất Excel" | Không hiện hộp hỏi; hiện câu E3; không có lượt xuất, không có tệp, không có dòng Xuất | PASS | artifacts/R02-buoc-1-cau-qua-mot-trieu-dong.png |
| R03 | UI | Mất mạng; bấm "Xuất Excel" | Không mở hộp hỏi; hiện MSG-CHUNG-35 kèm nút "Tải lại"; danh sách phía sau còn nguyên; có mạng lại, bấm "Tải lại" thì đếm lại và mở hộp | PASS | artifacts/R03-buoc-1-mat-mang-khi-dem.png |
| R04 | UI | Lần đếm quá thời gian chờ của máy chủ frontend (504) | Như R03; lần đếm không tự gửi lại | PASS | |
| R05 | UI | Lần đếm trả lỗi 500 | Hiện câu lỗi đọc dùng chung kèm nút "Tải lại", không hiện câu E2, không lộ chi tiết kỹ thuật; không mở hộp hỏi | FAIL | artifacts/R05-buoc-1-loi-doc-khi-dem.png |

### Nội dung của tệp

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H13 | 4 | 120 dòng khớp (ba trang), đang xem trang 2; xuất | Tệp có đúng 120 dòng nhật ký, gồm cả dòng của trang 1 và trang 3 | PASS | |
| H14 | 4 | Xuất 8 dòng; đọc hàng tiêu đề cột | Các cột theo bảng Dữ liệu của một dòng nhật ký, tên trùng tên trên màn hình: Thời điểm, Số thứ tự, Pháp nhân, Pháp nhân liên quan, Người thao tác, Người chạy lệnh, văn bản, Thao tác, Phân hệ, Loại đối tượng, Bản ghi bị tác động, Giá trị trước, Giá trị sau, Địa chỉ IP, Trình duyệt, thiết bị, Mã truy vết, Nguồn; không có cột mã kiểm tra dòng | BYPASS | |
| H15 | 5 | Lọc Phân hệ FIN-13 và khoảng 06/01/2027 đến 12/01/2027; xuất 8 dòng | Phía trên bảng, tệp ghi điều kiện lọc (từng ô đang có giá trị, kèm giá trị), người xuất (họ tên), thời điểm xuất, số dòng 8, số thứ tự nhỏ nhất và số thứ tự lớn nhất của các dòng trong tệp | PASS | |
| H16 | 4 | Một dòng Sửa đối tác đổi ba trường, người xuất có Xem ở FIN-03 | Ô Giá trị trước và ô Giá trị sau mỗi ô ba dòng dạng "tên trường: giá trị", tên trường bằng tiếng Việt như bảng so sánh của màn hình | FAIL | |
| H17 | 4 | Một dòng Thêm, một dòng Xóa, một dòng Đăng nhập | Dòng Thêm: ô Giá trị trước trống; dòng Xóa: ô Giá trị sau trống; dòng Đăng nhập: cả hai ô và ô Bản ghi bị tác động trống | PASS | |
| H18 | QT-11 | Các dòng sửa: số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương của nhân viên; số giấy tờ, số giấy tờ khác, mã số thuế, số tài khoản ngân hàng của đối tác Cá nhân; số tài khoản của nguồn tiền ngân hàng | Trong tệp mỗi số chỉ còn 4 chữ số cuối, phần trước là dấu sao, giống hệt chi tiết dòng trên màn hình; không ô nào chứa số đủ | PENDING | |
| H19 | QT-11 | Dòng ghi sổ một bút toán có dòng lương; người xuất không được thấy dòng lương theo FIN-13 | Trong hai ô giá trị, dòng lương gộp thành mỗi tài khoản một dòng tổng ghi "Nhân viên (đã ẩn)", như màn hình | FAIL | |
| H20 | A2 | Kế toán trưởng (không có Xem ở FIN-01) xuất, trong các dòng khớp có dòng quản trị viên gán vai trò | Dòng đó có trong tệp và được đếm vào N; hai ô Giá trị trước, Giá trị sau trống; các ô còn lại đủ | PASS | |
| H21 | 1 | Lần lượt đặt từng ô trong mười ô lọc của bảng Điều kiện lọc nhật ký, mỗi lần một ô; xuất (test e2e dạng bảng) | Với mỗi ô, các số thứ tự trong tệp trùng đúng các số thứ tự mà route danh sách trả về cho cùng bộ lọc, gộp mọi trang | PENDING | |
| H22 | QT-10 | Lọc Pháp nhân là Mindra, có dòng khóa tài khoản mang Mindra trong Pháp nhân liên quan; người xuất có Xem tại Mindra | Dòng đó có trong tệp; cột Pháp nhân của nó ghi "Dùng chung" | PENDING | |
| H23 | 1 | Ô Số thứ tự có 10245, các ô khác vẫn có giá trị; xuất | Hộp ghi số 1; tệp có đúng dòng 10245; đầu tệp chỉ ghi điều kiện Số thứ tự | PASS | |
| H24 | 4 | Các dòng: Dùng chung, hệ thống tự chạy, việc chạy nền của kết nối, lệnh quản trị dựng sẵn, vai trò đã đổi tên hiển thị, bản ghi đã xóa | Từng ô trong tệp ghi đúng chữ mà chi tiết dòng trên màn hình hiện cho cùng dòng: "Dùng chung", "Hệ thống", "Hệ thống (tên việc)", họ tên người chạy kèm số văn bản, tên hiển thị kèm tên gốc trong ngoặc | PENDING | |
| H25 | 00 dòng 1 | Dòng xảy ra lúc 01:05:12 UTC ngày 06/01/2027; xuất lúc 17:30 UTC | Cột Thời điểm ghi 06/01/2027 08:05:12; thời điểm xuất ở đầu tệp theo giờ Việt Nam (ngày hôm sau, 00:30) | PASS | |
| E07 | 4 | Dòng Sửa bút toán đã ghi sổ có 400 dòng chi tiết, ô chỉ vừa 320 dòng | Ô kết thúc bằng câu ghi thêm của bước 4 với N = 80; cả ô, gồm câu ghi thêm, không quá 32.767 ký tự; 320 dòng đầu nguyên vẹn | PASS | |
| E08 | 4 | Nội dung một ô giá trị dài đúng 32.767 ký tự | Ô ghi đủ nội dung, không cắt, không có câu ghi thêm | PASS | |
| E09 | 4 | Nội dung một ô giá trị dài 32.768 ký tự, nhiều dòng | Ô bị cắt ở cuối một dòng, có câu ghi thêm với N bằng số dòng không còn trong ô; cả ô không quá 32.767 ký tự | PASS | |
| E10 | 4 | Dòng đầu tiên của ô đã dài hơn 32.767 ký tự | Ô chỉ còn câu ghi thêm với N bằng tổng số dòng của nội dung; tệp vẫn mở được | PASS | |
| E11 | 4 | Cả Giá trị trước và Giá trị sau của một dòng đều quá dài, số dòng vừa khác nhau | Mỗi ô cắt riêng và ghi N riêng của mình | PASS | |
| E12 | 00 dòng 1 | Từ ngày và Đến ngày đều là 06/01/2027; có dòng lúc 05/01 23:59:59, 06/01 00:00:00, 06/01 23:59:59, 07/01 00:00:00 giờ Việt Nam | Tệp chỉ có hai dòng của ngày 06/01, giống danh sách trên màn hình | PENDING | |
| E13 | 4 | Giá trị của một trường bắt đầu bằng `=`, `+`, `-` hoặc `@` (ví dụ tên đối tác `=HYPERLINK(...)`) | Ô là chữ; mở bằng Excel không có công thức nào chạy, chữ hiện đủ | PASS | |
| E14 | 4 | Giá trị có mã HTML, emoji, dấu xuống dòng và ký tự điều khiển | Chữ hiện nguyên văn; ký tự không hợp lệ với tệp Excel bị bỏ; tệp mở được, không báo hỏng | PASS | |
| E15 | 4 | Dòng không có địa chỉ IP, không có mã truy vết; dòng có chuỗi Trình duyệt, thiết bị dài 2.000 ký tự | Ô không có giá trị để trống; chuỗi dài ghi đủ, không cắt | PASS | |
| E16 | 5 | Hộp đang mở ghi 8 dòng; một người khác làm một thao tác sinh dòng khớp bộ lọc; bấm "Xuất" | Tệp có đúng 8 dòng đã nêu ở hộp; dòng mới không có trong tệp; câu bước 5 với N = 8 | PASS | |
| E17 | 5 | Xuất hai lần liền với bộ lọc Thao tác là Xuất | Tệp lần đầu không có dòng Xuất của chính lần đó; tệp lần hai có dòng Xuất của lần đầu | PASS | |
| E18 | 4 | Mở tệp của H16 và E07 bằng Excel trên máy thật | Tệp mở không cảnh báo; mỗi trường nằm trên một dòng trong ô; cột Thời điểm không bị Excel đổi định dạng | PENDING | |
| E19 | QT-11 | Người xuất có Xem ở FIN-13 tại Hoàn Long, không có tại Mindra, có Xem FIN-21 ở cả hai; tệp có dòng FIN-13 của cả hai pháp nhân | Dòng của Hoàn Long có giá trị; dòng của Mindra để trống hai ô giá trị | PENDING | |
| E20 | QT-11 | Dòng Dùng chung của FIN-03; người xuất có Xem ở FIN-03 tại Hoàn Long, không có tại Mindra; xuất khi đang làm việc ở Hoàn Long, rồi ở Mindra | Xuất ở Hoàn Long: có giá trị; xuất ở Mindra: hai ô giá trị trống | PENDING | |
| E21 | QT-11 | Người xuất có Xem ở FIN-01-HR, không có Xem ở FIN-01; tệp có dòng hồ sơ nhân viên và dòng gán vai trò | Dòng hồ sơ nhân viên có giá trị; dòng gán vai trò để trống hai ô giá trị | PENDING | |

### Tạo tệp, tải về và dòng nhật ký Xuất

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H26 | QT-41 | Sau H03, đọc dòng nhật ký mới nhất | Một dòng: thao tác Xuất, phân hệ FIN-21, loại đối tượng "Màn hình" kèm tên màn Nhật ký truy cập, pháp nhân đang làm việc, người thao tác là người xuất, nguồn Người dùng thao tác, không có giá trị trước, giá trị sau có điều kiện lọc và số dòng 8 | PASS | artifacts/H26-buoc-1-cac-dong-xuat-tren-man.png |
| H27 | QT-41 | Xuất hai lần liền cùng bộ lọc | Nhật ký thêm đúng hai dòng Xuất, mỗi lần một dòng, mã truy vết khác nhau | PASS | |
| H28 | 5 | Gọi lần lượt route tạo, route hỏi trạng thái, route tải tệp (e2e) | Tạo trả 202 kèm mã lượt; trạng thái đi từ chờ sang đang tạo sang sẵn sàng kèm số dòng; tải trả 200, loại nội dung của tệp Excel, có tên tệp đuôi `.xlsx` | PASS | |
| H29 | Chính | Qua máy chủ frontend, backend giả trả tiêu đề ngay nhưng trả thân của tệp trong thời gian gấp đôi `BACKEND_TIMEOUT_MS` (test ở `server/app.test.ts`) | Trình duyệt nhận đủ tệp, không bị cắt; cùng route đó nếu tiêu đề không tới trong `BACKEND_TIMEOUT_MS` thì vẫn nhận 504 | PASS | |
| H30 | Chính | Việc tạo tệp kéo dài 40 giây (làm chậm ở test) | Nút vẫn ghi "Đang xử lý…"; mỗi lần hỏi trạng thái trả lời trong giới hạn 15 giây; xong thì tệp tải về và có câu bước 5 | PENDING | |
| E22 | E3 | Ngưỡng số dòng đặt bằng 5 ở test e2e; đúng 5 dòng khớp; xuất | Tệp có 5 dòng; một dòng Xuất ghi số dòng 5 | PASS | |
| E23 | 4 | Cỡ lô đọc đặt bằng 3 ở test e2e; lần một 3 dòng khớp, lần hai 4 dòng khớp | Tệp có đủ 3 và đủ 4 dòng, không trùng, không sót, đúng thứ tự | PASS | |
| E24 | 00 dòng 10 | Hai lệnh tạo cùng khóa chống gửi lặp gửi cùng lúc (e2e) | Chỉ một lượt xuất được tạo; cả hai lệnh nhận cùng mã lượt | PASS | |
| E25 | 5 | Kế toán trưởng xuất ở hai tab cùng lúc, hai bộ lọc khác nhau | Hai lượt chạy lần lượt; mỗi tab nhận đúng tệp của bộ lọc của mình; hai dòng Xuất | PENDING | |
| E26 | QT-41 | Hai lệnh tải tệp của cùng một lượt gửi cùng lúc (e2e) | Nhật ký có đúng một dòng Xuất cho lượt đó | PASS | |
| E27 | 5 | Lần tải tệp đầu bị đứt giữa chừng; bấm "Xuất" lại khi hộp còn mở | Tệp tải về đủ; không tạo lượt mới; không có dòng Xuất thứ hai | PASS | |
| E28 | 3 | Đang xử lý thì bấm một mục menu khác | Trang chuyển ngay; lượt bị hủy; không có tệp tải về, không có câu báo ở trang mới, không có dòng Xuất | BYPASS | |
| E29 | 3 | Đang xử lý thì tải lại trang (F5) | Màn Nhật ký mở lại không có hộp hỏi; không có tệp tải về; không có dòng Xuất | PASS | |
| E30 | 3 | Bấm "Không" đúng lúc máy chủ vừa báo tệp sẵn sàng (trả lời tới sau khi hộp đã đóng) | Không có tệp tải về, không có câu bước 5, không có dòng Xuất; hộp khác đang mở, nếu có, không bị đóng | BYPASS | |
| E31 | E2 | Backend khởi động lại khi lượt đang tạo dở | Lượt chuyển sang hỏng; màn hình hiện câu E2; không có dòng Xuất; phần tệp ghi dở ở kho lưu bị xóa | PASS | |
| R06 | E2 | Kho lưu trả lỗi khi ghi tệp | Hộp vẫn mở; hiện câu E2 như khung `1665:70562`; nút "Xuất" bật lại; không có tệp tải về; không có dòng Xuất | PASS | artifacts/R06-buoc-1-cau-xuat-khong-thanh-cong.png |
| R07 | E2 | Sau R06, kho lưu chạy lại; bấm "Xuất" | Lượt mới thành công; câu E2 không còn; một tệp; một dòng Xuất | PASS | |
| R08 | E2 | Kho lưu không trả lời trong thời gian chờ khi ghi tệp | Như R06; lệnh ghi vào kho lưu không tự gửi lại | PENDING | |
| R09 | QT-03 | Database từ chối ghi dòng Xuất lúc giao tệp (lỗi dựng ở test) | Tệp không được giao; hiện câu E2; nhật ký không có dòng Xuất | PASS | |
| R10 | E2 | Số dòng đọc được khi tạo tệp khác số dòng đã ghi ở đầu tệp (xóa bớt dòng giữa chừng ở test) | Lượt hỏng; hiện câu E2; không có tệp, không có dòng Xuất | PENDING | |
| R11 | 00 dòng 7 | Mất mạng đúng lúc bấm "Xuất" | Hộp vẫn mở; hiện câu mất kết nối của thao tác không lưu dữ liệu, không phải MSG-CHUNG-34; nút "Xuất" bật lại; lệnh không tự gửi lại | PASS | artifacts/R11-buoc-1-mat-mang-khi-bam-xuat.png |
| R12 | 00 dòng 7 | Mất mạng trong lúc đang hỏi trạng thái, rồi có mạng lại; bấm "Xuất" | Khi mất mạng: câu mất kết nối, nút "Xuất" bật lại; bấm lại thì tiếp tục đúng lượt cũ, không tạo lượt thứ hai; một dòng Xuất | PASS | |
| R13 | 00 dòng 10 | Lệnh tạo quá thời gian chờ (504) dù backend đã tạo lượt; bấm "Xuất" lại | Cùng khóa chống gửi lặp nên nhận lại lượt cũ; một tệp; một dòng Xuất | PASS | |
| R14 | 00 dòng 7 | Mất mạng trong lúc tải tệp | Hộp vẫn mở; câu mất kết nối; không có câu bước 5; có mạng lại, bấm "Xuất" thì theo E27 | PASS | |
| R15 | E2 | Gọi thẳng route tải tệp khi lượt chưa sẵn sàng; khi lượt đã hỏng; khi lượt đã hủy; khi lượt đã bị dọn | Chưa sẵn sàng: 409 với mã lỗi riêng; ba trường hợp còn lại: 404; không có dòng Xuất | PASS | |
| R16 | 1 | Gọi thẳng route đếm và route tạo với bộ lọc sai: từ ngày sau đến ngày; ngày 31/02/2027; số thứ tự 0; mã truy vết 65 ký tự | Bị từ chối với đúng mã lỗi mà route danh sách của US-02 trả cho cùng bộ lọc; không có lượt xuất | PASS | |
| R17 | E1 | Gọi thẳng route tạo khi không có dòng khớp | 422 với mã lỗi riêng của E1; không có lượt xuất; không có dòng Xuất | PASS | |
| R18 | E3 | Ngưỡng số dòng đặt bằng 5 ở test e2e; 6 dòng khớp; gọi route tạo | 422 với mã lỗi riêng của E3; không có lượt xuất; không có dòng Xuất | PASS | |

### Phân quyền

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H31 | Quyền | Kế toán trưởng (Xem và Xuất dữ liệu trên FIN-21) mở màn Nhật ký | Nút "Xuất Excel" hiện và bấm được | PASS | |
| E32 | Quyền | Người có Xem và Xuất dữ liệu trên FIN-21 chỉ tại Hoàn Long, ô Pháp nhân để Tất cả; xuất | Tệp không có dòng nào của Mindra; có các dòng Dùng chung; N khớp số dòng danh sách hiện cho người đó | PASS | |
| E33 | Quyền | Người của E32 cũng giữ vai trò chỉ có Xem trên FIN-21 tại Mindra; chuyển pháp nhân đang làm việc sang Mindra | Nút "Xuất Excel" không hiện ở Mindra; chuyển về Hoàn Long thì hiện lại | PENDING | |
| E34 | Quyền | Mã truy cập hết hạn giữa lúc đang hỏi trạng thái, phiên còn hiệu lực | Trình duyệt làm mới phiên một lần rồi hỏi tiếp; tệp tải về; một dòng Xuất | PENDING | |
| E35 | Quyền | Trong lúc lượt của Kế toán trưởng đang chạy, một người khác đăng nhập ở tab khác của cùng trình duyệt | Tab cũ không lưu tệp, không hiện câu bước 5; không có dòng Xuất dưới tên người mới | PENDING | |
| R19 | A1 | Kế toán (chỉ Xem) và Tổng giám đốc Hoàn Long mở màn Nhật ký | Nút "Xuất Excel" không hiện, như khung `1665:70637`; phần còn lại của màn như cũ | PASS | |
| R20 | Quyền | Chưa đăng nhập; gọi thẳng bốn route | 401 ở cả bốn; không có lượt xuất; không có dòng nhật ký | PASS | |
| R21 | Quyền | Kế toán (chỉ Xem); gọi thẳng route đếm và route tạo | 403 ở cả hai; không có lượt xuất; nhật ký thêm đúng hai dòng Bị từ chối, mỗi lần gọi một dòng | PASS | |
| R22 | Quyền | Người có ô Xuất dữ liệu nhưng thiếu ô Xem của FIN-21; gọi thẳng route đếm và route tạo | 403 ở cả hai; không có lượt xuất; mỗi lần gọi một dòng Bị từ chối | PENDING | |
| R23 | Quyền | Quản lý (không ô nào của FIN-21); gọi thẳng route tạo | 403; không có lượt xuất; một dòng Bị từ chối | PASS | |
| R24 | Quyền | Quản trị viên (ô của FIN-21 khóa cứng tắt); gọi thẳng route tạo | 403; không có lượt xuất; một dòng Bị từ chối | PASS | |
| R25 | Quyền | Kế toán (chỉ Xem) đi từ menu tới màn Nhật ký, lọc, mở một dòng, rồi rời màn | Không có dòng Bị từ chối nào được ghi; không có lần gọi nào tới các route xuất | PASS | |
| R26 | Quyền | Một người khác cũng đủ quyền gọi route hỏi trạng thái, hủy, tải tệp với mã lượt của Kế toán trưởng | 404 ở cả ba, như mã không tồn tại; lượt của Kế toán trưởng không đổi; không có dòng Xuất | PASS | |
| R27 | Quyền | Người của E32 gọi thẳng route đếm và route tạo với ô Pháp nhân là Mindra | Đếm trả 0; tạo bị từ chối với mã lỗi của E1; câu trả lời không cho biết Mindra có bao nhiêu dòng | PASS | |
| R28 | Quyền | Gọi route tạo với body thêm trường người xuất, pháp nhân, ngưỡng số dòng | 400; không có lượt xuất; không trường thừa nào có tác dụng | PASS | |
| R29 | Quyền | Đổi phương thức trên các đường dẫn xuất (GET vào route tạo, POST vào route tải tệp, PUT, DELETE vào route trạng thái của lượt người khác) | 404 hoặc 405; không có gì được ghi | FAIL | |
| R30 | Quyền | Gọi route đếm và route tạo với `x-company-id` khác pháp nhân đang làm việc của phiên | 409 `WORKING_COMPANY_CHANGED`; không có lượt xuất | PASS | |
| R31 | Quyền | Người đã nghỉ việc mà tài khoản còn mở; gọi route tạo | Bị từ chối với `RESIGNED_PROFILE_ONLY`; không có lượt xuất | PENDING | |
| R32 | Quyền | Hộp hỏi đang mở; quản trị viên gỡ vai trò Kế toán trưởng của người đó; bấm "Xuất" | Phiên kết thúc, về màn đăng nhập kèm câu của cơ chế chung; không có lượt xuất; không có dòng Xuất | PENDING | |
| R33 | Quyền | Hộp hỏi đang mở; ô Xuất dữ liệu của FIN-21 bị tắt cho vai trò của người đó; bấm "Xuất" | Bị từ chối; hiện MSG-CHUNG-01 theo cơ chế chung của FIN-01; một dòng Bị từ chối; mở lại màn Nhật ký thì nút không còn | PENDING | |
| R34 | Quyền | Ô Xuất dữ liệu bị tắt sau khi lượt đã sẵn sàng, trước khi tải tệp | Lệnh tải bị từ chối 403; không có tệp; không có dòng Xuất; một dòng Bị từ chối | PENDING | |
| R35 | Quyền | Phiên bị kết thúc từ nơi khác trong lúc đang xử lý | Về màn đăng nhập; tệp không được giao; không có dòng Xuất | PENDING | |
| R36 | Quyền | Đọc body của các câu trả lời 403, 404, 409, 422 và của route trạng thái | Không có tên bảng, câu truy vấn, khóa của tệp ở kho lưu hay đường dẫn tệp; route trạng thái chỉ trả mã lượt, trạng thái, số dòng | PASS | |
| R37 | Quyền | Hộp hỏi đang mở ở tab 1; ở tab 2 chuyển pháp nhân đang làm việc sang Mindra; về tab 1 bấm "Xuất" | Không có lượt xuất dưới pháp nhân cũ hay mới; màn hình xử lý theo cơ chế chung khi pháp nhân đang làm việc đã đổi; không có dòng Xuất | PENDING | |

### Điều hướng, dọn tệp tạm, nâng cấp và tải lớn

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| E36 | 5 | Xuất xong, bấm Back rồi Forward | Back về trang trước màn Nhật ký; Forward mở lại màn Nhật ký; không có tệp nào tải thêm, không có dòng Xuất thứ hai, không hiện lại câu bước 5 | PASS | |
| E37 | 5 | Xuất xong, tải lại trang | Màn Nhật ký mở lại với cùng bộ lọc; không có tệp tải thêm; không có dòng Xuất thứ hai | PASS | |
| E38 | 1 | Mở thẳng địa chỉ màn Nhật ký đã mang bộ lọc (Phân hệ FIN-13) ở một tab mới; xuất | Hộp và tệp theo đúng bộ lọc trên địa chỉ | PASS | |
| E39 | 00 dòng 5 | Giờ giả: một lượt tạo cách đây 23 giờ 59 phút, một lượt cách đây 24 giờ 1 phút; chạy việc 02:00 | Lượt quá 24 giờ mất cả tệp ở kho lưu lẫn bản ghi lượt; lượt kia còn nguyên; không có dòng nhật ký nào được ghi | PASS | |
| E40 | 00 dòng 5 | Không có lượt nào để dọn; chạy việc 02:00 hai lần liền | Cả hai lần chạy xong, không lỗi, không đổi gì | PASS | |
| E41 | 00 dòng 5 | Kho lưu trả lỗi khi xóa tệp của lượt thứ hai trong ba lượt quá hạn; chạy lại việc | Lần đầu: lượt thứ hai còn bản ghi để lần sau xóa tiếp, hai lượt kia đã dọn; lần chạy lại: lượt thứ hai được dọn | PASS | |
| E42 | 4 | Chạy migration của story trên database đang có dữ liệu nhật ký; chạy bản backend ngay trước | Migration chạy xong; bản backend trước vẫn ghi và đọc nhật ký bình thường; không cột hay bảng đang có nào bị đổi | PASS | |
| E43 | E3 | Database thử có 1.000.000 dòng khớp (dựng bằng lệnh, chạy tay ngoài CI); xuất | Tệp có 1.000.000 dòng, mở được bằng Excel; tạo xong trong 10 phút; bộ nhớ của backend tăng không quá 300 MB; trong lúc tạo, màn Nhật ký của người khác vẫn trả lời dưới 2 giây | PENDING | |
| E44 | 2 | Bảng nhật ký có 2.000.000 dòng, bộ lọc mặc định và bộ lọc khớp hơn 1.000.000 dòng; bấm "Xuất Excel" | Lần đếm trả lời dưới 3 giây ở cả hai bộ lọc; kế hoạch truy vấn dùng chỉ mục của US-02 | PENDING | |

### Bề rộng cửa sổ và ngôn ngữ

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H32 | Responsive | 1440; hộp hỏi, rồi câu báo sau khi xuất | Khớp khung `1665:70492` và `1667:216983` | PENDING | |
| H33 | Responsive | 768; đi H01 đến H03 | Không vỡ: trang không cuộn ngang, nút "Xuất Excel" thấy và bấm được, hộp nằm gọn trong cửa sổ, hai nút không đè nhau, câu báo không che nút | PASS | artifacts/H33-kich-thuoc-768-cau-bao.png, artifacts/H33-kich-thuoc-768-hop-hoi.png, artifacts/H33-kich-thuoc-768-man-nhat-ky.png |
| H34 | Responsive | 375; đi H01 đến H03 | Không vỡ như H33; câu của hộp xuống dòng không bị cắt; hai nút bấm được | PASS | artifacts/H34-kich-thuoc-375-cau-bao.png, artifacts/H34-kich-thuoc-375-hop-hoi.png, artifacts/H34-kich-thuoc-375-man-nhat-ky.png |
| H35 | Responsive | 375, tiếng Anh; hộp hỏi với 1.000.000 dòng, rồi câu E3 | Câu dài nhất không tràn, không bị cắt; hai nút vẫn thấy đủ chữ | PASS | artifacts/H35-kich-thuoc-375-cau-qua-nguong-tieng-anh.png, artifacts/H35-kich-thuoc-375-hop-hoi-tieng-anh.png |

### Liên story: ảnh hưởng lên story và phân hệ khác

Thêm ngày 31/12/2026 theo lời dặn của chủ dự án: case liên story ghi ngay trong file TC của story. Case mới ở bảng đầu; case cũ của story khác chỉ dẫn mã ở bảng thứ hai, không chép và không sửa file gốc.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H36 | Liên story | US-02, US-01: sau H03, tải lại màn Nhật ký và mở dòng mới nhất | Danh sách có một dòng Xuất mới; cột Phân hệ hiện tên phân hệ của FIN-21, không hiện mã; cột Loại đối tượng ghi "Màn hình" kèm tên màn Nhật ký truy cập; chi tiết không có giá trị trước, giá trị sau ghi điều kiện lọc và số dòng bằng tên trường tiếng Việt | BYPASS | artifacts/H36-buoc-1-dong-xuat-moi-tren-man.png |
| H37 | Liên story | US-02: xuất 8 dòng có đủ loại, so tệp với màn hình | Cột Phân hệ của tệp ghi tên phân hệ đúng như màn hình (bộ tên `module.*`); tiêu đề cột và đầu tệp ghi "Pháp nhân", không ghi "Công ty" | PASS | |
| H38 | Liên story | US-14: trong tháng có hai lượt xuất nhật ký đã giao tệp, một lượt bị hủy, một lượt hỏng; lập báo cáo ngoại lệ của tháng | Báo cáo đếm đúng hai lần xuất của màn Nhật ký; lượt hủy và lượt hỏng không được đếm | BYPASS | |
| H39 | Liên story | US-06, US-07, US-09, US-10, US-15: bấm lần lượt các nút Tải lên, Gắn bản sao, Xuất (Kho tệp), Đưa vào lưu trữ, Hủy tệp, Xác nhận đã xem | Mỗi nút dùng cùng nút bận của story này: mờ, chữ "Đang xử lý…" cho tới khi có kết quả; bấm hai lần chỉ làm một lần | BYPASS | |
| E45 | Liên story | US-02, issue #135 (chờ BA): tệp có dòng để trống cột Phân hệ (dòng Đăng nhập, dòng Bị từ chối không gắn bản ghi); người xuất chỉ có Xem trên FIN-21 | Hai ô giá trị của các dòng đó được ghi như màn hình hiện cho cùng người; nếu BA trả lời khác thì theo trả lời | PASS | |
| E46 | Liên story | US-02, issue #137 (chờ BA): bản ghi của một dòng đã đổi tên sau khi dòng được ghi; xuất | Cột Bản ghi bị tác động của tệp ghi đúng chữ mà danh sách trên màn hình hiện cho dòng đó (tên lúc ghi, lấy từ cột `objectLabel`) | PASS | |
| E47 | Liên story | US-09: sau ba lượt xuất nhật ký, mở màn Kho tệp ở cùng pháp nhân | Kho tệp không liệt kê tệp xuất tạm nào; số tệp và kết quả lọc của Kho tệp không đổi | BYPASS | |
| E48 | Liên story | FIN-01 (việc 02:00), US-13: có dữ liệu quá hạn lưu, tệp chưa gắn quá 24 giờ và lượt xuất quá 24 giờ; kho lưu trả lỗi khi xóa tệp của lượt xuất; chạy việc | Xóa theo hạn lưu và dọn tệp chưa gắn vẫn chạy đủ, ghi đúng các dòng nhật ký như trước; lỗi ở bước dọn lượt xuất không chặn hai bước kia | PENDING | |
| E49 | Liên story | FIN-01, FIN-02, FIN-03, FIN-13 qua máy chủ frontend: backend giả không trả lời một route đọc, một route ghi và route mở tệp đính kèm của bút toán | Cả ba vẫn nhận 504 sau `BACKEND_TIMEOUT_MS`; chỉ route tải tệp của lượt xuất nhật ký được trả thân lâu hơn | PASS | |
| E50 | Liên story | FIN-13, FIN-02, FIN-03: xuất sổ cái, xuất danh mục tài khoản, xuất danh bạ đối tác, tải tệp đã xuất sang MISA | Bốn việc vẫn tải được tệp như trước; mỗi lần xuất vẫn ghi đúng một dòng Xuất của phân hệ đó | PENDING | |
| E51 | Liên story | FIN-13, FIN-02: tải một tệp lên bút toán nháp rồi mở lại; tải tệp căn cứ của năm tài chính rồi mở lại | Tải lên và mở tệp như trước khi kho lưu có thêm cách ghi, đọc theo luồng; mã kiểm tra tệp không đổi | PENDING | |
| E52 | Liên story | FIN-01 US-08: ở màn Vai trò tắt ô Xuất dữ liệu của FIN-21 cho Kế toán trưởng, rồi bật lại; thử bật ô đó cho Quản trị | Tắt: nút "Xuất Excel" mất ở lần mở màn kế tiếp, gọi thẳng nhận 403; bật: nút hiện lại; ô của Quản trị vẫn khóa cứng, không bật được | PENDING | |
| E53 | Liên story | FIN-01 US-01, US-13: chạy 20 lượt xuất, trong đó có các cặp giao tệp cùng lúc, xen với thao tác ghi của phân hệ khác; rồi kiểm chuỗi nhật ký | Số thứ tự liền nhau không bỏ số; phép kiểm chuỗi mã kiểm tra không báo dòng lệch | PENDING | |
| E54 | Liên story | US-04: khung lịch sử bản ghi đang mở bên phải màn Nhật ký; bấm "Xuất Excel", rồi "Không" | Hộp hỏi nằm trên khung lịch sử; Esc chỉ đóng hộp hỏi; đóng hộp xong khung lịch sử còn nguyên nội dung | BYPASS | |

Case cũ chạy lại ở `/release` của story này (dẫn mã, không sửa file gốc):

| Story hoặc bộ test | Dùng chung gì với story này | Case chạy lại |
| --- | --- | --- |
| FIN-01 US-01 Nhật ký truy cập (phần ghi) | `AuditLogService.record`, chuỗi mã kiểm tra | TC-01: H01, H03, E01, R02 |
| FIN-01 US-03 Kiểm quyền và chuyển pháp nhân | Đọc ô quyền, `x-company-id`, dòng Bị từ chối | TC-03: luồng chính, một case thiếu ô Xem, một case `x-company-id` lệch (mã chốt ở `/plan` của US-02) |
| FIN-01 US-08 Vai trò, ma trận quyền | Hàng FIN-21 của ma trận | TC-08: các case của ô khóa cứng FIN-21 (TASK-1513, TASK-1514) |
| FIN-01 US-13 Kiểm lại phiên khi điều hướng | `SessionGate` | `src/router.session.test.tsx`; TC-13: luồng chính |
| FIN-01 US-16 Thiếu quyền thì về Trang chủ | Cách xử lý 403 của lệnh gửi | TC-16: H01, H03, E01, E05 |
| FIN-01 US-17 Hai người dùng chung trình duyệt | `holdSessionUser` | Luồng chính của TC-17 |
| FIN-03 US-07 Phân quyền, nhật ký và che số | Số che 4 chữ số cuối trong nhật ký | TC-07: H04, H05, H06 |
| Máy chủ frontend | `requestBackend`, danh sách route | `finny_fe/server/app.test.ts`, `auth-refresh.test.ts` |
| FIN-13 sổ và tệp đính kèm (chưa có file TC) | `apiNamedFileClient`, `saveBlob`, `FileStore` | Bộ test e2e và test frontend của xuất sổ và của tệp đính kèm bút toán |
| FIN-21 US-02 Màn Nhật ký | Điều kiện lọc, phạm vi pháp nhân, che số | Các case lọc và case A1, E5 của TC-02 khi file đó có |

### Bổ sung theo quyết định của chủ dự án ngày 31/12/2026

Chủ dự án chốt: tên tệp bằng tiếng Anh theo mẫu đã đề xuất (thay Câu hỏi mở Q3); pháp nhân đang làm việc ngừng hoạt động vẫn xuất được (thay Câu hỏi mở Q4). Hai dòng Q3, Q4 ở bảng Coverage không còn mở.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H40 | 5 | Lọc từ 06/01/2027 đến 12/01/2027; xuất, ở giao diện tiếng Việt rồi tiếng Anh | Tệp tải về tên `Audit log 06-01-2027 to 12-01-2027.xlsx` ở cả hai ngôn ngữ | PASS | |
| E55 | 5 | Ô Số thứ tự có 10245; xuất | Tệp tải về tên `Audit log no. 10245.xlsx` | PASS | |
| E56 | Quyền | Kế toán trưởng đang làm việc ở Mindra, Mindra ngừng hoạt động; mở màn Nhật ký, xuất 8 dòng | Nút "Xuất Excel" hiện; tệp tải về; một dòng Xuất ghi pháp nhân Mindra; không hiện MSG-CHUNG-08 | PASS | |

## Case chờ story khác

Mọi case của file này cần màn Nhật ký và route danh sách của US-02 (TASK-1536); các case đọc số ở dạng che (H18, H19) cần thêm US-01 (TASK-1535). Bảng dưới là các case chờ thêm một story khác. Khi story được chờ báo đã có code thì chạy case và ghi kết quả ở bảng case.

| Case | Chờ story | Cần gì ở story đó |
| --- | --- | --- |
| H36, H37, E45, E46 | US-02, US-01 | Màn Nhật ký hiện dòng Xuất, tên phân hệ, cột `objectLabel`; trả lời issue #135, #137 |
| E54 | US-04 | Khung lịch sử bản ghi bên phải màn Nhật ký |
| H39 | US-06, US-07, US-09, US-10, US-15 | Các nút Tải lên, Gắn bản sao, Xuất ở Kho tệp, Đưa vào lưu trữ, Hủy tệp, Xác nhận đã xem |
| E47 | US-09 | Màn Kho tệp |
| E53 | US-13 | Việc kiểm chuỗi nhật ký hằng đêm (phần hàm `findBrokenAuditLine` đã có, chạy được trước) |
| H38 | US-14 | Việc lập báo cáo ngoại lệ |

### Bổ sung theo quyết định của chủ dự án ngày 31/12/2026, lần hai

Chủ dự án chốt: tệp có 14 cột như màn hình, không có cột riêng cho Pháp nhân liên quan và Người chạy lệnh (thay Câu hỏi mở Q1); dòng trong tệp xếp theo thời gian, mới nhất ở trên (thay Câu hỏi mở Q2); đã bấm "Xuất" thì lượt xuất không dừng, "Không" và Esc chỉ đóng hộp; nội dung tệp chỉ có tiếng Việt. Bốn case cũ không còn đúng chuyển BYPASS, xem Ghi chú kết quả.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H41 | 4 | Xuất 8 dòng; đọc hàng tiêu đề cột | Đúng 14 cột, tên trùng tên trên màn hình: Thời điểm, Số thứ tự, Pháp nhân, Người thao tác, Thao tác, Phân hệ, Loại đối tượng, Bản ghi bị tác động, Giá trị trước, Giá trị sau, Địa chỉ IP, Trình duyệt, thiết bị, Mã truy vết, Nguồn; không có cột mã kiểm tra dòng, không có cột Pháp nhân liên quan, không có cột Người chạy lệnh; dòng của lệnh quản trị ghi họ tên người chạy kèm số văn bản ở cột Người thao tác | PASS | |
| E57 | 3 | Lượt xuất đang chạy, nút "Xuất" ghi "Đang xử lý…"; bấm "Không", và ở lần chạy khác bấm Esc | Chỉ hộp đóng; lượt chạy tiếp; nút "Xuất Excel" trên màn mờ và ghi "Đang xử lý…"; khi xong, tệp tải về, hiện câu bước 5, nhật ký có một dòng Xuất | PASS | artifacts/E57-buoc-2-hop-dong-nut-van-dang-xu-ly.png, artifacts/E57-buoc-3-tep-ve-sau-khi-dong-hop.png |
| E58 | 3 | Lượt xuất đang chạy; bấm một mục menu khác của Finny | Trang chuyển ngay; lượt chạy tiếp; khi xong, tệp tải về và câu bước 5 hiện ở màn đang đứng; một dòng Xuất | PASS | artifacts/E58-buoc-2-cau-bao-o-man-khac.png |
| E59 | E2 | Hộp đã đóng theo E57; việc tạo tệp hỏng | Góc màn hình hiện câu E2; nút "Xuất Excel" bật lại; không có tệp; không có dòng Xuất | PASS | artifacts/E59-buoc-1-cau-loi-o-goc-man-hinh.png |
| E60 | 00 dòng 10 | Một lượt của mình đang chạy, hộp đã đóng; bấm "Xuất Excel" | Nút đang mờ, không bấm được; không có lần đếm, không có lượt thứ hai từ tab này | PASS | |
| E61 | 4 | Màn Nhật ký có 120 dòng khớp; xuất | Các dòng trong tệp xếp theo thời gian, mới nhất ở trên: số thứ tự giảm dần từ dòng đầu tới dòng cuối | PASS | |
| E62 | 4 | Giao diện tiếng Anh; xuất 8 dòng | Tên tệp bằng tiếng Anh; nội dung tệp bằng tiếng Việt: tên cột, đầu tệp, tên thao tác, loại đối tượng, tên trường giống hệt tệp xuất ở giao diện tiếng Việt | PASS | |

### Bổ sung theo đặc tả FIN-21 v2.51 (bản `7957848`, 31/12/2026)

So `04-xuat-nhat-ky.md` và ba mục của `quy-tac.md` trong phạm vi giữa bản `9fdb4da` và bản `7957848` (BA trả lời issue #131, #133, #135, #137, #138). Không câu mới nào trái quyết định của chủ dự án về tên tệp, 14 cột, thứ tự dòng và lượt xuất không dừng.

| # | Nguồn (bản `7957848`) | Câu nguyên văn mới | Case |
| --- | --- | --- | --- |
| 63 | 04, bước 4 | Cột Bản ghi bị tác động ghi giống trên màn. | E46, E64 |
| 64 | QT, Quyền xem và xuất nhật ký, dòng Tệp xuất | Dòng để trống cột Phân hệ thì tệp có đủ giá trị trước, giá trị sau. | E45, E63 |
| 65 | QT, cùng mục, dòng Xem giá trị trước, giá trị sau | Dòng để trống cột Phân hệ, như Khóa tạm, Xóa theo hạn lưu, Khôi phục sao lưu: ai có quyền "Xem" trên FIN-21 và thấy dòng đó đều xem được giá trị trước, giá trị sau. Số phải che vẫn che theo dòng "Số bị che". | E63 |
| 66 | QT, Nội dung của một dòng nhật ký, dòng Bản ghi bị tác động | Cột Bản ghi bị tác động giữ mã, số và tên lúc ghi dòng, về sau không đổi, kể cả khi bản ghi bị xóa. Riêng vai trò, cột này và phần Lịch sử thay đổi hiện tên hiển thị hiện tại. | E46, E64 |

E45 và E46 không còn chờ BA: issue #135 và #137 đã có trả lời (chọn A), kết quả mong đợi của hai case giữ nguyên. Issue #138 (chọn A): không thêm ô lọc, không thêm case.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| E63 | QT-11 | Dòng Khóa tạm (cột Phân hệ trống) có email đã gõ; người xuất có Xem và Xuất dữ liệu trên FIN-21, không có Xem ở FIN-01 | Dòng có trong tệp với ô Giá trị sau ghi email đã gõ; cột Phân hệ trống; số phải che, nếu có, vẫn chỉ còn 4 chữ số cuối | PASS | |
| E64 | 4 | Dòng của một vai trò đã đổi tên hiển thị sau khi dòng được ghi; xuất | Cột Bản ghi bị tác động ghi tên hiển thị hiện tại kèm tên gốc trong ngoặc, đúng chữ màn hình hiện cho dòng đó | PENDING | |

## Ghi chú kết quả

- H14: chủ dự án chốt 14 cột ngày 31/12/2026; thay bằng H41.
- E06: chủ dự án chốt "Không" và Esc chỉ đóng hộp, lượt xuất không dừng; thay bằng E57.
- E28: rời màn trong Finny không hủy lượt; thay bằng E58.
- E30: không còn việc hủy lượt khi bấm "Không"; trường hợp kết quả tới sau khi hộp đóng nay là E57.

- Lần chạy 31/12/2026: bản `91cf23d6` của nhánh `feature/TASK-1537/fin-21-us-03-xuat-nhat-ky`, chạy trên máy dựng tạm (backend, máy chủ frontend, Postgres 16, Redis thật; kho lưu là máy chủ giả lập GCS), Chromium không giao diện qua Playwright, tài khoản mẫu của lệnh setup. Bằng chứng theo ba loại: chạy trên trình duyệt (case có ảnh, và H02, H07, H13, H15, H17, H20, H23, H26, H37, H41, E03, E04, E07, E13, E29, E36, E37, E38, E45, E46, E55, E60, E61, E62, E63, R04, R07, R25 đọc từ màn, từ tệp tải về hoặc từ database); gọi thẳng route qua máy chủ frontend (R15, R16, R20, R21, R23, R24, R30); test tự động chạy ở `/work` trên cùng bản code (e2e `audit-export.e2e-spec.ts` 33 test với Postgres và Redis thật: H25, H27, H28, E01, E02, E16, E17, E22, E23, E24, E26, E27, E31, E32, E39, E40, E41, E56, R09, R17, R18, R26, R27, R28, R36; test đơn vị: E08, E09, E10, E11, E14, E15; test của máy chủ frontend: H29, E49; test component: R12, R13, R14). E42: `prisma migrate deploy` và `migrate diff` chạy ở `/work`, migration chỉ thêm bảng.
- Số đếm 12.345, 1.000.000 và 1.000.001 (H05, E02, R02, H35) và lỗi 500, 504 của lần đếm (R05, R04) được sửa ở tầng trình duyệt, đúng như case ghi "số đếm giả ở test".
- H06 FAIL: hộp hỏi mở ra với tiêu điểm ở nút "Không"; bấm Enter thì hộp đóng, không có lệnh tạo lượt xuất nào được gửi, không có tệp. Đưa tiêu điểm sang nút "Xuất" rồi bấm Enter thì xuất đúng một lượt.
- H16 FAIL: ô Giá trị trước và Giá trị sau ghi tên trường kỹ thuật ("name: Minh An", "creditDays: 45"), không phải tên tiếng Việt. Bảng tên trường dùng chung theo trả lời issue #131 do US-02 dựng, chưa có.
- H19 FAIL: tệp chưa gộp dòng lương thành dòng tổng "Nhân viên (đã ẩn)"; phần này chưa làm ở `/work`.
- R05 FAIL: lần đếm trả 500 thì hộp hiện "Xuất nhật ký không thành công. Hãy thử lại" (câu E2) kèm nút "Tải lại" và "Đóng"; case mong câu lỗi đọc dùng chung, không phải câu E2. Không lộ chi tiết kỹ thuật, không mở hộp hỏi.
- R29 FAIL: `GET /audit-logs/exports` trả 400 `BAD_REQUEST` ("numeric string is expected") thay vì 404 hoặc 405; POST vào route tải tệp, PUT và DELETE vào route trạng thái trả 404. Không có gì được ghi.
- H36 BYPASS: chờ US-02. Dòng Xuất mới có trên danh sách, cột Phân hệ ghi "Nhật ký và kiểm toán", nhưng cột Loại đối tượng của màn chỉ ghi "Màn hình" chưa kèm tên màn, và bản màn Nhật ký trên nhánh này chưa có phần chi tiết dòng. Trong tệp xuất, ô này đã ghi "Màn hình: Nhật ký truy cập".
- H38 BYPASS: chờ US-14 (báo cáo ngoại lệ). H39 BYPASS: chờ US-06, US-07, US-09, US-10, US-15. E47 BYPASS: chờ US-09 (màn Kho tệp). E54 BYPASS: chờ US-04 (khung lịch sử bản ghi).
- Case còn PENDING (chưa chạy ở lần này, story chưa DONE): H04, H32 (chưa so ảnh với khung Figma); H18 (mới kiểm số tài khoản của nguồn tiền: tệp ghi "*********6543"; các số còn lại chưa có dữ liệu thử); H21 (mới kiểm ô Số thứ tự, Phân hệ, khoảng ngày, Thao tác, Mã truy vết); H22, H24, E12, E19, E20, E21, E64 (chưa dựng dữ liệu); H30, R08, R10 (chưa làm chậm hoặc làm hỏng đúng chỗ); E05, E25, E33, E34, E35, R22, R31, R32, R33, R34, R35, R37, E52 (chưa chạy); E18 (chưa mở bằng Excel trên máy thật); E43, E44 (chưa dựng 1.000.000 và 2.000.000 dòng; ngưỡng bộ nhớ 300 MB của E43 không còn áp dụng sau khi chủ dự án chốt dùng exceljs ngày 31/12/2026); E48, E50, E51, E53 (bộ e2e hồi quy của phân hệ khác chưa chạy lại ở lần này).
- H08: hộp là `<dialog>` của trình duyệt; Tab đi "Không", "Xuất", khung của trình duyệt rồi quay lại "Không", không vào nút nào của màn phía sau; đóng hộp thì tiêu điểm về nút "Xuất Excel".
- R06, R11, E59: câu báo hiện ở góc màn hình, hộp hỏi vẫn mở (R06, R11) với nút "Xuất" bật lại.

## Ảnh chụp

- `artifacts/man-hinh-nhat-ky-co-nut-xuat-1440.png`: màn Nhật ký truy cập ở 1440, nút "Xuất Excel" ở góc phải dòng tiêu đề.
- `artifacts/vai-tro-du-quyen-man-nhat-ky.png`: Kế toán trưởng (Xem và Xuất dữ liệu), có nút "Xuất Excel".
- `artifacts/vai-tro-chi-xem-man-nhat-ky.png`: Tổng giám đốc Hoàn Long (chỉ Xem), không có nút "Xuất Excel".
- `artifacts/H33-kich-thuoc-768-man-nhat-ky.png`, `artifacts/H34-kich-thuoc-375-man-nhat-ky.png`: màn Nhật ký ở 768 và 375.
