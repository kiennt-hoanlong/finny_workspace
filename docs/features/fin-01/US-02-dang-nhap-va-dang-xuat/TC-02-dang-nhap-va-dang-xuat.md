Last run: 2026-12-24
Last synced: 2026-12-24

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md, docs/product/release-0/fin-01/sequences.md#1-đăng-nhập -->
<!-- Nguồn của phần bổ sung ngày 2026-12-23: repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md mục 4.1 (2a, 3b, 3c, 5b) và 4.2 (2a, 2f), bản ngày 2026-12-22; nguyên văn câu 3b, 2a mới ở acceptance_criteria của story -->
<!-- Nguồn của phần bổ sung ngày 2026-12-24 (bug TASK-1284): repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5faf683: QT-05, QT-05a, QT-05b, Bảng 3.3d (dòng Khóa tạm, dòng 5 lần nhập sai trong 1 giờ), mục 4.1 bước 3a đến 3f và bảng kiểm thêm dòng 3, mục 6 dòng 6; trả lời của BA ngày 2026-12-24 ở issue #99 đến #103 của repo đó, gồm các mục "QC kiểm" -->

Dữ liệu chung: tài khoản A `qc@mindra.vn` đang hoạt động, có vai trò ở Mindra (pháp nhân mặc định, đang hoạt động). Hai địa chỉ IP1 và IP2. Mốc thời gian (12 giờ, 30 phút, 15 phút) dựng bằng cách đặt lại cột thời gian trong DB test, không chờ thật.

Coverage của phần bổ sung theo đặc tả ngày 2026-12-22 (H23 đến H28, E20 đến E25, R16 đến R23; TASK-1235, TASK-1237, TASK-1238):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập; màn hình Đổi mật khẩu; hộp Xác nhận bằng mật khẩu; trang sau đăng nhập của người không có vai trò | 4/4 | H23 đến H28, E24, E25, R21, R22 |
| Phân vùng | Chữ gợi ý của ô Email và ô Mật khẩu: ô trống, có chữ, ô Email điền sẵn (6a), ô Mật khẩu ở chế độ hiện chữ, ô trống sau câu báo 2b | 5/5 | H25, E20, E22, E21, R23 |
| Phân vùng | Ngôn ngữ vi, en cho câu 3b, dòng 2a, chữ gợi ý | 6/6 | R16, R18, H23, H24, H25, H26 |
| Bảng quyết định | Câu khi khóa tạm ở màn hình đăng nhập: lần gây khóa với email có tài khoản, email không có tài khoản, email báo bị hạn mức một giờ chặn; lần thử khi đang khóa | 4/4 cột | R16, R17, E23, R20 |
| Bảng quyết định | Số lần trong câu 3b theo cấu hình (5, 3) | 2/2 | R16, E18 (cũ, chạy lại) |
| Trạng thái × thao tác | Khóa tạm của cặp email và IP: vừa khóa, đang khóa, nhìn từ ba màn hình; vòng đời không đổi | 4/4 | R16, R20, R21, R22 (chuyển trạng thái: H13, R06 cũ) |
| Phụ thuộc bên ngoài | Email báo khóa tạm: vẫn gửi cho chủ tài khoản; email không có tài khoản thì không gửi | 2/2 | R19, R17 |
| Trạng thái dùng chung | Bộ đếm lần sai, hạn mức một email mỗi giờ: không đổi | — | E04, E06 (cũ, chạy lại), E23 |
| Nhánh của biểu đồ | 2a, 3b, 3c, 5b | 4/4 | H23, R16, R20, H27 |
| Không có | Trường nhập mới, mốc thời gian mới, danh sách, phân quyền | — | Thay đổi chỉ là chữ trên màn hình |
| Ngoài phạm vi | Đổi "pháp nhân" thành "công ty"; 2b bỏ trống cả hai ô, 3d nghỉ việc, 3f, 6a đổi vai trò, 4.2 bước 2a và 2f hiện câu 3b; lỗi khi gửi email | — | Xem `out_of_scope` của story; gửi email thuộc US-04, US-11 |
| Câu hỏi mở | Câu 6 và 7 của story, không chặn | — | Làm ở TASK-1246 |

Coverage của phần bổ sung ngày 2026-12-24 (H29 đến H36, E26 đến E54, R24 đến R31; bug TASK-1284: nhánh 3f, QT-05b, issue #99 đến #103). "Đủ ngưỡng" là email đã có từ 5 lần sai trong 1 giờ qua ở màn hình đăng nhập, cộng từ mọi địa chỉ IP. Số lần sai trong 1 giờ lưu ở Redis; mốc 59 và 61 phút dựng bằng cách ghi thẳng lần sai với thời điểm cũ vào Redis của stack test, mốc của hạn mức email bằng cách đặt lại thời điểm của tin trong DB test. Ở test e2e thời gian chờ thêm đặt ngắn hơn 5 giây qua cấu hình; "chờ thêm" nghĩa là câu trả lời tới không sớm hơn khoảng đó.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập; màn hình Đổi mật khẩu và hộp hỏi lại mật khẩu (không thuộc QT-05b); các việc của QT-05 h qua transaction thường và transaction serializable | 1/1; 2/2; 3/3 | H29 đến H36; E48, E49; E36 (cấp lại mật khẩu tạm), E37 (gỡ khóa tạm), E54 (khóa tài khoản) |
| Phân vùng | Ô Email: có tài khoản, không có tài khoản, sai dạng, tài khoản Đã khóa, Đã khóa do nghỉ việc | 5/5 | H30, H32, E38, E40, E45 |
| Phân vùng | Ô Mật khẩu ở email đã đủ ngưỡng: sai, đúng, trống | 3/3 | H33, H31, R24 |
| Biên | Ngưỡng 5 lần: 4, 5, 6 | 3/3 | E26, H30, H29 |
| Biên | Cửa sổ 1 giờ của lần sai: 59 phút, 61 phút; cả 5 lần đều quá 1 giờ; chỉ lần đầu quá 1 giờ | 4/4 | E28, E27, E29, E46 |
| Biên | Hạn mức một email mỗi giờ: trong giờ, 61 phút | 2/2 | H29, E35 |
| Bảng quyết định | Chờ thêm: lần sai chưa tới ngưỡng; lần sai thứ 5; lần sai sau ngưỡng; nhập đúng khi chưa đủ ngưỡng; nhập đúng khi đã đủ ngưỡng; mật khẩu đúng nhưng tài khoản bị từ chối (3d, 3e chung một cột); lần gặp câu 3c; bỏ trống; vượt giới hạn số yêu cầu; sai ở hộp hỏi lại mật khẩu; sai ở Đổi mật khẩu | 11/11 cột | E26, H30, H33, E39, H31, E40, H36, R24, R26, E48, E49 |
| Bảng quyết định | Email về nhập sai khi một lần sai làm email đủ ngưỡng: không có tài khoản; chưa có email nào trong giờ; đã có email "nhiều lần nhập sai"; đã có email khóa tạm; đã có email "nhiều lần nhập sai" và lần này khóa cặp; lần này vừa khóa cặp vừa đủ ngưỡng; email gần nhất đã quá 1 giờ; tài khoản Đã khóa | 8/8 cột | H32, H30, H29, E34, E33, E32, E35, E40 |
| Bảng quyết định | Số ghi trong email: đúng 5 lần từ 2 địa chỉ IP; 5 lần từ 1 địa chỉ IP; quá 5 lần vì email đi muộn | 3/3 | H34, H35, E35 |
| Trạng thái × thao tác | Số lần sai trong 1 giờ của email (dưới ngưỡng, đủ ngưỡng) × (lần sai ở đăng nhập, lần sai quá 1 giờ, đăng nhập đúng, việc của QT-05 h, lần gặp câu 3c, bỏ trống, lần sai ở QT-05 e, Redis mất dữ liệu) | 2/2 chuyển lên và xuống, 3/3 xóa, 4/4 ô không đổi | H30, E46; E36, E37, E52; E47, E41, R24, E50 |
| Đồng thời | Bộ đếm theo email và hạn mức email khi nhiều lần sai gửi cùng lúc: từ nhiều địa chỉ IP; từ một địa chỉ IP | 2/2 | E31, E42 |
| Phụ thuộc bên ngoài | Máy chủ thư lỗi lúc gửi email "nhiều lần nhập sai" | 1/1 | R25 |
| Phụ thuộc bên ngoài | Redis: lỗi lúc ghi lần sai; lỗi lúc đọc đầu yêu cầu (đăng nhập đúng); không trả lời; lỗi lúc xóa theo QT-05 h; dừng hẳn; mất dữ liệu; khóa tự hết hạn | 7/7 | R27, R28, R29, R30, R31, E52, E53 |
| Thời gian trả lời | Email có tài khoản và không có tài khoản chờ như nhau; màn hình chờ được 5 giây | 2/2 | E30, E43 |
| Nhánh của biểu đồ | 3f; 3f cùng 3a; 3f cùng 3b; 3f cùng 3c; 3f cùng 3d; không khóa cả email | 6/6 | H29, H30, E32, H36, E40, E44 |
| QC kiểm của BA | #99 (3 mục); #100 (1 mục); #101 (3 mục); #102 (1 mục); #103 (3 mục) | 11/11 | H35, E46, E36 và E37; H36 và E41; E48 và E49, E51, E50; E32 và E34; H34 và E35, E35, E40 và E45 |
| Không đổi | Khóa tạm theo cặp, lượt đăng nhập, câu 3a, 3b, 3c; đếm và khóa tạm ở hai chỗ của QT-05 e | — | Case cũ chạy lại, xem bảng dưới; E51 |
| Không có | Danh sách mới, phân quyền mới, trường nhập mới, chữ mới trên màn hình, bảng mới | — | Thay đổi chỉ ở máy chủ |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | Chính | A nhập đúng email và mật khẩu trên màn hình đăng nhập | Có phiên mới với pháp nhân đang làm việc là Mindra; thời điểm đăng nhập được ghi; một lượt thành công; một dòng nhật ký Đăng nhập không có pháp nhân; màn hình mở trang Sản phẩm (trang sau đăng nhập hiện có, chưa có trang chủ theo pháp nhân) | PASS |
| H02 | QT-01 | A nhập email `  QC@Mindra.vn ` | Đăng nhập được; lượt đăng nhập ghi `qc@mindra.vn` | PASS |
| H03 | Đăng xuất | A có hai phiên, bấm Đăng xuất ở phiên 1 | Phiên 1 còn dòng trong DB, có thời điểm kết thúc và lý do Đăng xuất; yêu cầu bằng phiên 1 bị từ chối; phiên 2 vẫn dùng được; màn hình về trang đăng nhập | PASS |
| H04 | 2a | Mở màn hình đăng nhập | Dưới nút Đăng nhập có dòng hướng dẫn 2a; không có đường dẫn đăng ký hay đặt lại mật khẩu | PASS |
| H05 | 5d | Pháp nhân mặc định của A ngừng hoạt động, A có vai trò ở Hoàn Long | Phiên vào Hoàn Long; hiện câu báo 5d (ngừng hoạt động) | PASS |
| H06 | 5d | A không còn vai trò ở pháp nhân mặc định, còn vai trò ở Hoàn Long | Phiên vào Hoàn Long; hiện câu báo 5d (không còn vai trò) | PASS |
| H07 | QT-08 b | A chưa khai báo pháp nhân mặc định, có vai trò ở hai pháp nhân đang hoạt động | Phiên vào pháp nhân có mã đứng trước; không hiện câu báo | PASS |
| H08 | 5a | A đang dùng mật khẩu tạm còn hạn, nhập đúng | Có phiên và dòng nhật ký Đăng nhập; yêu cầu tới chức năng khác bị từ chối; xem hồ sơ của mình và đăng xuất được; màn hình chuyển tới trang đổi mật khẩu | PASS |
| H09 | 5b | A không có vai trò ở pháp nhân đang hoạt động nào | Có phiên không có pháp nhân đang làm việc; hiện câu báo 5b | BYPASS |
| H10 | 5c | Mọi hồ sơ nhân viên nối với A đều Đã nghỉ việc, A còn vai trò | Có phiên không có pháp nhân đang làm việc | PASS |
| H11 | QT-43.4 c | A chưa có hồ sơ nhân viên nào, có vai trò ở Mindra | Không tính là đã nghỉ việc: phiên vào Mindra | PASS |
| H12 | QT-07 a | Phiên của A được dùng đều, mỗi lần cách nhau 20 phút, tới 11 giờ 59 phút | Mọi yêu cầu vẫn được chấp nhận | PASS |
| H13 | QT-05 d | Cặp A và IP1 bị khóa tạm, 15 phút sau A nhập đúng | Đăng nhập được; số lần sai của cặp về 0 | PASS |
| H14 | FIN-21 QT-02 | Đăng nhập kèm header `x-request-id: abc` | Mã truy vết trên dòng nhật ký Đăng nhập là mã do server sinh, khác `abc` | PASS |
| E01 | QT-05 c | Bốn lần sai, mỗi lần cách nhau hơn 15 phút, rồi sai lần thứ năm | Lần thứ năm gây khóa tạm | PASS |
| E02 | QT-05 d | Bốn lần sai, một lần đúng, rồi bốn lần sai nữa từ IP1 | Chưa bị khóa tạm | PASS |
| E03 | QT-05 a g | A đang có một phiên mở; năm lần sai từ IP1 | Phiên đang mở vẫn dùng được; A đăng nhập được từ IP2 | PASS |
| E04 | QT-05 a | Mười yêu cầu sai mật khẩu của A từ IP1 gửi cùng lúc | Đúng một dòng nhật ký Khóa tạm; nhiều nhất năm lượt có lý do sai mật khẩu, các lượt còn lại có lý do khóa tạm | PASS |
| E05 | 3b | Năm lần sai với email không có tài khoản | Lần thứ năm nhận câu báo 3b; cặp bị khóa tạm; không có tin nào vào hàng chờ; các lượt không gắn tài khoản | PASS |
| E06 | QT-05 b | A bị khóa tạm từ IP1 rồi từ IP2 trong vòng một giờ | Hai dòng nhật ký Khóa tạm; chỉ một tin báo chủ tài khoản trong hàng chờ | PASS |
| E07 | 6a | Phiên của A không thao tác 31 phút, rồi gửi một yêu cầu | Yêu cầu bị từ chối; thao tác kế tiếp trong ứng dụng đưa màn hình về trang đăng nhập với câu báo 6a (tải lại cả trang thì không hiện câu báo) | PASS |
| E08 | 6a | Phiên của A tạo cách đây 12 giờ 1 phút, vừa thao tác một phút trước | Yêu cầu bị từ chối | PASS |
| E09 | QT-07 a | Phiên của A đổi token làm mới nhiều lần | Hạn của phiên không bao giờ vượt quá 12 giờ kể từ lúc đăng nhập | PASS |
| E10 | QT-07 b | Dùng lại một token làm mới đã đổi | Phiên kết thúc tại chỗ với lý do dùng lại token; dòng phiên còn trong DB | PASS |
| E11 | 2b | Email dài 255 ký tự, đúng dạng | Câu báo 3a; lượt ghi email là "không hợp lệ" | PASS |
| E12 | QT-05 d | Bộ đếm của cặp A và IP1 đã ở ngưỡng nhưng chưa có khóa (lần thử thứ năm chết giữa chừng), A nhập đúng mật khẩu | Cặp bị khóa tạm thật, có một dòng nhật ký Khóa tạm; hết 15 phút A đăng nhập được | PASS |
| E13 | QT-07 c | Quản trị viên đổi mật khẩu của A cùng lúc A đăng nhập bằng mật khẩu cũ, lặp nhiều lần | Sau khi cả hai xong, A không còn phiên nào đang mở | PASS |
| E14 | Đăng xuất | A bấm Đăng xuất khi token truy cập đã hết hạn, phiên còn sống | Phiên vẫn được kết thúc ở máy chủ với lý do Đăng xuất | PASS |
| E15 | 5a | Người đang dùng mật khẩu tạm mở lại trang đăng nhập | Được đưa tới trang đổi mật khẩu, không tới trang trong `next` | PASS |
| R01 | 2b | Bỏ trống ô Mật khẩu rồi bấm Đăng nhập; gọi thẳng máy chủ với mật khẩu trống | Ô trống tô đỏ kèm câu báo 2b; máy chủ từ chối; không có lượt đăng nhập; số lần sai không tăng | PASS |
| R02 | 2b | Email `abc` (sai dạng) kèm mật khẩu bất kỳ | Câu báo 3a; lượt có lý do email không hợp lệ, email ghi "không hợp lệ" | PASS |
| R03 | 3a | Email không có tài khoản | Câu báo 3a; lượt thất bại có lý do email không tồn tại; số lần sai của cặp tăng 1; không có phiên | PASS |
| R04 | 3a | A nhập sai mật khẩu | Trạng thái, mã lỗi và nội dung trả về giống hệt R03; lượt có lý do sai mật khẩu | PASS |
| R05 | 3b | A sai lần thứ năm liên tiếp từ IP1 | Câu báo 3b có giờ hết khóa; dòng nhật ký Khóa tạm do Hệ thống ghi, giá trị sau gồm email, IP, thời điểm hết khóa; một tin báo chủ tài khoản trong hàng chờ | PASS |
| R06 | 3c | Cặp A và IP1 đang khóa tạm, A nhập đúng mật khẩu | Câu báo 3c có giờ hết khóa; lượt có lý do khóa tạm; số lần sai không tăng; không có phiên | PASS |
| R07 | 3d | Tài khoản A Đã khóa, nhập đúng mật khẩu | Câu báo 3d; lượt có lý do tài khoản đã khóa; không có phiên | PASS |
| R08 | 3d | Tài khoản Đã khóa của người giữ vai trò Quản trị, nhập đúng | Câu báo 3d dành cho quản trị viên | PASS |
| R09 | 3d | Tài khoản A Đã khóa, nhập sai mật khẩu | Giống hệt R04 | PASS |
| R10 | 3e | Mật khẩu tạm của A đã quá hạn, nhập đúng | Câu báo 3e; lượt có lý do mật khẩu tạm hết hạn; không có phiên | PASS |
| R11 | 3e | Như R10 với người giữ vai trò Quản trị | Câu báo 3e dành cho quản trị viên | PASS |
| R12 | 2a | Gọi `POST /auth/register` và `POST /auth/register/request-otp` | Không còn route (404) | PASS |
| R13 | FIN-21 QT-09 | Gọi `DELETE /users/:id` bằng tài khoản quản trị | Không còn route (404); người dùng còn nguyên | PASS |
| R14 | QT-06 d | Gọi các phương thức sửa, xóa trên đường dẫn lượt đăng nhập | Không có route nào nhận | PASS |
| H15 | 5b | v2.39. A chỉ còn vai trò ở hai pháp nhân đều ngừng hoạt động (mã HL và MDR), đăng nhập đúng | Phiên vào HL (ngừng hoạt động đầu tiên theo mã); trang mở được, nhãn ngừng hoạt động và câu 4.3 bước 3c hiện, nút ghi bị ẩn | PASS |
| H16 | 5b | v2.39. A không có vai trò ở pháp nhân nào, đăng nhập đúng | Phiên không có pháp nhân; chỉ mở Hồ sơ của tôi; hiện câu 5b mới (không còn chữ "đang hoạt động") | PASS |
| H17 | 5c | v2.39. Mọi hồ sơ nhân viên của A Đã nghỉ việc, A còn vai trò, đăng nhập đúng | Chỉ mở Hồ sơ của tôi và hiện câu 5c | PASS |
| H18 | 5a | v2.39. A đang dùng mật khẩu tạm còn hạn, đăng nhập đúng | Màn hình đổi mật khẩu hiện câu 5a | PASS |
| H19 | 6a | v2.39. Phiên của A hết hạn, A bấm một nút ghi trong ứng dụng | Về màn hình đăng nhập với câu 6a; ô Email điền sẵn email của A, ô Mật khẩu trống; email không nằm trên URL | PASS |
| H20 | Đăng xuất | v2.39. A đang nhập dở một biểu mẫu chưa lưu, bấm Đăng xuất rồi chọn Ở lại | Hộp hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?" có nút Ở lại và Vẫn đăng xuất; Ở lại thì phiên còn, dữ liệu trên biểu mẫu giữ nguyên | PASS |
| H21 | Đăng xuất | v2.39. Như H20 nhưng chọn Vẫn đăng xuất | Phiên kết thúc, về màn hình đăng nhập | PASS |
| H22 | Bảng 4.1 | v2.39. Bấm nút cạnh ô Mật khẩu hai lần | Nút ghi Hiện mật khẩu, bấm thì mật khẩu hiện chữ và nút đổi thành Ẩn mật khẩu; bấm lại thì về dấu chấm | PASS |
| E16 | 3c | v2.39. Cặp email A và IP đang khóa tạm, màn hình đang hiện câu 3c | Nút Đăng nhập mờ, không bấm được; sửa ô Email thành email khác thì nút bật lại; sửa về email A thì nút mờ lại | PASS |
| E17 | 3c | v2.39. Như E16, chờ tới giờ hết khóa | Nút Đăng nhập tự bật lại | PASS |
| E18 | 3b | v2.39. LOGIN_MAX_ATTEMPTS đặt là 3, sai 3 lần liên tiếp | Câu 3b nêu "3 lần", không phải 5 | PASS |
| E19 | Đăng xuất | v2.39. Không có biểu mẫu chưa lưu, bấm Đăng xuất | Đăng xuất ngay, không hỏi | PASS |
| R15 | 5b | v2.39. A có vai trò ở một pháp nhân đang hoạt động và một pháp nhân ngừng hoạt động | Phiên vào pháp nhân đang hoạt động như trước, không vào pháp nhân ngừng hoạt động | PASS |
| H23 | 2a | Đặc tả 22/12. Mở màn hình đăng nhập, giao diện tiếng Việt | Dưới nút Đăng nhập có dòng 2a bản 22/12: đủ hai câu, câu sau nói về quản trị viên duy nhất, không có dấu chấm cuối; không có đường dẫn nào | PASS |
| H24 | 2a | Đặc tả 22/12. Như H23, giao diện tiếng Anh | Dòng 2a tiếng Anh có đủ hai ý như bản tiếng Việt, không có dấu chấm cuối | PASS |
| H25 | TASK-1235 mục 3 | Đặc tả 22/12. Mở màn hình đăng nhập tiếng Việt, hai ô còn trống | Ô Email hiện chữ gợi ý "Nhập email", ô Mật khẩu hiện "Nhập mật khẩu"; nhãn ô, dấu bắt buộc và nút Hiện mật khẩu như trước | PASS |
| H26 | TASK-1235 mục 3 | Đặc tả 22/12. Như H25, giao diện tiếng Anh | Hai ô hiện chữ gợi ý tiếng Anh cùng nghĩa: "Enter your email", "Enter your password" | PASS |
| H27 | 5b | Đặc tả 22/12. Người không có vai trò ở pháp nhân nào đăng nhập đúng, giao diện tiếng Việt | Chỉ mở Hồ sơ của tôi; câu 5b vẫn ghi "pháp nhân", không đổi thành "công ty" | PASS |
| H28 | TASK-1235 mục 1 | Đặc tả 22/12. Mở màn hình đăng nhập, giao diện tiếng Việt | Hai dòng giới thiệu bên trái vẫn ghi "pháp nhân" như trước | PASS |
| E20 | TASK-1235 mục 3 | Đặc tả 22/12. Gõ một ký tự vào ô Email và ô Mật khẩu, rồi xóa hết | Có chữ thì chữ gợi ý của ô đó mất; xóa hết thì hiện lại | PASS |
| E21 | Bảng 4.1 | Đặc tả 22/12. Ô Mật khẩu trống, bấm Hiện mật khẩu rồi Ẩn mật khẩu | Chữ gợi ý của ô Mật khẩu vẫn hiện ở cả hai chế độ; nút đổi nhãn như H22 | PASS |
| E22 | 6a | Đặc tả 22/12. Phiên của A hết hạn, A bị đưa về màn hình đăng nhập | Ô Email điền sẵn email của A nên không thấy chữ gợi ý; ô Mật khẩu trống và hiện chữ gợi ý; câu 6a như trước | PASS |
| E23 | 3b, QT-05 b | Đặc tả 22/12. A bị khóa tạm từ IP1, trong cùng một giờ sai đủ số lần từ IP2 | Lần gây khóa ở IP2 nhận câu 3b bản 22/12 y hệt lần ở IP1 (cùng mã lỗi, cùng số lần); hàng chờ vẫn chỉ có một tin báo chủ tài khoản | PASS |
| E24 | TASK-1235 mục 3 | Đặc tả 22/12. Mở màn hình Đổi mật khẩu | Ba ô mật khẩu không có chữ gợi ý, như trước | PASS |
| E25 | TASK-1235 mục 3 | Đặc tả 22/12. Mở hộp Xác nhận bằng mật khẩu, ví dụ khi khóa một người dùng | Ô mật khẩu của hộp không có chữ gợi ý, như trước | PASS |
| R16 | 3b | Đặc tả 22/12. A sai lần thứ 5 liên tiếp từ IP1 trên màn hình đăng nhập tiếng Việt | Hộp báo khóa tạm hiện câu 3b bản 22/12: có số lần sai và giờ hết khóa, không có chữ nào về việc gửi email; nút Đăng nhập mờ | PASS |
| R17 | 3b | Đặc tả 22/12. Email không có tài khoản, sai lần thứ 5 liên tiếp, giao diện tiếng Việt | Tiêu đề, câu báo, mã lỗi và nội dung trả về giống hệt R16, chỉ khác giờ; không có tin nào vào hàng chờ, mailpit không có thư mới | PASS |
| R18 | 3b | Đặc tả 22/12. Như R16, giao diện tiếng Anh | Câu 3b tiếng Anh có số lần sai và giờ hết khóa, không có chữ nào về email | PASS |
| R19 | 3b, QT-05 b | Đặc tả 22/12. Ngay sau R16, mở hộp thư của A trên mailpit | A nhận đúng một email báo khóa tạm, tiêu đề và nội dung như trước khi sửa; có một dòng nhật ký Khóa tạm | PASS |
| R20 | 3c | Đặc tả 22/12. Sau R16, tải lại trang rồi nhập đúng mật khẩu của A | Câu 3c như trước, không đổi chữ; không có phiên; số lần sai không tăng | PASS |
| R21 | 4.2 2a | Đặc tả 22/12. A đang đăng nhập, ở màn hình Đổi mật khẩu nhập sai mật khẩu hiện tại đủ số lần gây khóa | Màn hình hiện câu khóa tạm như trước khi sửa (câu 3c), không hiện câu 3b; phiên của A còn nguyên | PASS |
| R22 | 4.2 2f | Đặc tả 22/12. Cặp email và IP của A đang khóa tạm, A mở hộp Xác nhận bằng mật khẩu, nhập mật khẩu và bấm Xác nhận | Hộp hiện câu khóa tạm như trước khi sửa (câu 3c); việc đang làm không được lưu | PASS |
| R23 | 2b | Đặc tả 22/12. Bấm Đăng nhập khi hai ô còn trống | Ô trống tô đỏ kèm câu báo 2b như trước; chữ gợi ý vẫn hiện trong hai ô; không có lượt đăng nhập | PASS |
| H29 | 3f, mục 4.1 kiểm thêm dòng 3 | TASK-1284. A đã sai 2 lần từ IP1 và 2 lần từ IP2 trong 1 giờ; sai lần 5 từ IP1, rồi sai lần 6 từ IP2 | Lần 5 và lần 6 đều nhận câu 3a sau khi chờ thêm 5 giây; số lần sai của mỗi cặp là 3, không cặp nào khóa tạm, không có dòng nhật ký Khóa tạm; hàng chờ có đúng 1 tin "nhiều lần nhập sai", lần 6 không thêm tin; có 6 lượt thất bại | PASS |
| H30 | 3f, kịch bản 1 của bug | TASK-1284. A chưa có lần sai nào trong 1 giờ; sai 4 lần từ IP1, rồi sai lần 5 từ IP2 | Bốn lần đầu nhận câu 3a ngay; lần 5 nhận câu 3a sau khi chờ thêm 5 giây; không cặp nào khóa tạm; A nhận 1 email "Finny: nhiều lần nhập sai mật khẩu" | PASS |
| H31 | 3f, kịch bản 1 của bug | TASK-1284. Ngay sau H30, A nhập đúng mật khẩu từ IP2 | Đăng nhập được sau khi chờ thêm 5 giây: có phiên, lượt thành công, dòng nhật ký Đăng nhập; không thêm email | PASS |
| H32 | 3f, QT-05a, kịch bản 2 của bug | TASK-1284. Email không có tài khoản, chưa có lần thử nào trong 1 giờ; sai 4 lần từ IP1, rồi lần 5 từ IP2 | Bốn lần đầu nhận câu 3a ngay; lần 5 nhận câu 3a sau khi chờ thêm 5 giây; không cặp nào khóa tạm; hàng chờ không có tin, mailpit không có thư mới; 5 lượt thất bại không gắn tài khoản | PASS |
| H33 | 3f, kịch bản 2 của bug | TASK-1284. Ngay sau H32, thử lại từ IP2 với mật khẩu bất kỳ | Câu 3a sau khi chờ thêm 5 giây; vẫn không khóa tạm, không có tin | PASS |
| H34 | Bảng 3.3d, #103 | TASK-1284. Mở email A nhận ở H30 trên mailpit | Tiêu đề "Finny: nhiều lần nhập sai mật khẩu"; nội dung đúng từng chữ dòng "5 lần nhập sai trong 1 giờ" của Bảng 3.3d, với "5 lần" và "2 địa chỉ IP"; không có nút Mở trong Finny | PASS |
| H35 | 3f, #99 | TASK-1284. Trong 1 giờ, từ cùng IP1: A sai 4 lần, nhập đúng 1 lần, rồi sai thêm 1 lần | Lần nhập đúng vào được ngay, không chờ thêm; lần sai sau cùng nhận câu 3a sau khi chờ thêm 5 giây; số lần sai của cặp là 1, không khóa tạm; A nhận email "nhiều lần nhập sai" ghi "5 lần" và "từ 1 địa chỉ IP" | PASS |
| H36 | 3c, 3f, #100 | TASK-1284. A sai 5 lần liên tiếp từ IP1 nên cặp khóa tạm; A thử lại 2 lần từ IP1 lúc đang khóa | Cả hai lần nhận câu 3c sau khi chờ thêm 5 giây; lượt có lý do khóa tạm; không có email mới vì hai lần này | PASS |
| E26 | QT-05b a | TASK-1284. A sai 2 lần từ IP1 và 2 lần từ IP2 trong 1 giờ | Cả 4 lần nhận câu 3a ngay, không chờ thêm; hàng chờ không có tin | PASS |
| E27 | QT-05b a | TASK-1284. A có 4 lần sai cách đây 61 phút (2 lần mỗi IP), sai thêm 1 lần bây giờ | Câu 3a ngay, không chờ thêm; hàng chờ không có tin | PASS |
| E28 | QT-05b a | TASK-1284. A có 4 lần sai cách đây 59 phút (2 lần mỗi IP), sai thêm 1 lần bây giờ | Câu 3a sau khi chờ thêm; hàng chờ có 1 tin "nhiều lần nhập sai" | PASS |
| E29 | QT-05b d | TASK-1284. A có 5 lần sai từ 2 địa chỉ IP, tất cả cách đây 61 phút; A nhập đúng mật khẩu | Đăng nhập được ngay, không chờ thêm | PASS |
| E30 | QT-05a, QT-05b d | TASK-1284. Hai email, một có tài khoản và một không; mỗi email sai 4 lần từ IP1 rồi lần 5 từ IP2 | Lần 5 của hai email có cùng mã trạng thái, mã lỗi và nội dung trả về; cả hai đều chờ thêm 5 giây | PASS |
| E31 | mục 6 dòng 6 | TASK-1284. A đã sai 4 lần trong 1 giờ (2 lần mỗi IP); sáu yêu cầu sai mật khẩu của A từ sáu địa chỉ IP khác gửi cùng lúc | Cả sáu nhận câu 3a sau khi chờ thêm; có đủ 10 lượt thất bại; hàng chờ có đúng 1 tin về nhập sai | PASS |
| E32 | 3b, 3f, #102 | TASK-1284. A sai 5 lần liên tiếp từ IP1 trong 1 giờ | Lần 5 nhận câu 3b sau khi chờ thêm 5 giây; cặp bị khóa tạm, có 1 dòng nhật ký Khóa tạm; A nhận đúng 1 email, là email khóa tạm | PASS |
| E33 | QT-05 b | TASK-1284. Sau H29 (A đã nhận email "nhiều lần nhập sai"), trong cùng giờ A sai tiếp 2 lần từ IP2 | Lần sau cùng nhận câu 3b; cặp A và IP2 khóa tạm, có dòng nhật ký Khóa tạm; không có email khóa tạm, hàng chờ vẫn chỉ 1 tin | PASS |
| E34 | QT-05b b, #102 | TASK-1284. A bị khóa tạm từ IP1 và đã nhận email khóa tạm; trong cùng giờ A sai 1 lần từ IP2 | Câu 3a sau khi chờ thêm; không có email "nhiều lần nhập sai", hàng chờ vẫn chỉ 1 tin | PASS |
| E35 | QT-05b b, #103 | TASK-1284. Tin về nhập sai gần nhất của A được xếp cách đây 61 phút; trong 1 giờ qua A có 6 lần sai từ 3 địa chỉ IP (2 lần mỗi IP), chưa lần nào được gửi email vì hạn mức; A sai thêm 1 lần từ một trong ba IP đó | Hàng chờ thêm đúng 1 tin "nhiều lần nhập sai", ghi "7 lần" và "3 địa chỉ IP" | PASS |
| E36 | QT-05 h, #99 | TASK-1284. A đã đủ 5 lần sai trong 1 giờ từ 2 địa chỉ IP; quản trị viên cấp lại mật khẩu tạm cho A; A sai thêm 1 lần | Câu 3a ngay, không chờ thêm | PASS |
| E37 | QT-05 h, #99 | TASK-1284. A sai 5 lần liên tiếp từ IP1 và bị khóa tạm; quản trị viên bấm Gỡ khóa tạm; A nhập đúng mật khẩu từ IP1 | Đăng nhập được ngay, không chờ thêm | PASS |
| E38 | 2b, 3f | TASK-1284. Email sai dạng `abc`: sai 3 lần từ IP1 rồi 2 lần từ IP2 | Lần 5 nhận câu 3a sau khi chờ thêm; không khóa tạm, hàng chờ không có tin; các lượt ghi email là "không hợp lệ" | PASS |
| E39 | QT-05b d | TASK-1284. A sai 4 lần trong 1 giờ (2 lần mỗi IP) rồi nhập đúng mật khẩu | Đăng nhập được ngay, không chờ thêm | PASS |
| E40 | 3d, 3f, #103 | TASK-1284. Tài khoản A Đã khóa; sau lúc khóa, email của A bị sai 5 lần trong 1 giờ từ 2 địa chỉ IP; rồi nhập đúng mật khẩu | Lần sai thứ 5 nhận câu 3a và lần nhập đúng nhận câu 3d, cả hai sau khi chờ thêm; không có email "nhiều lần nhập sai"; không có phiên | PASS |
| E41 | 3c, QT-05 d, #100 | TASK-1284. A có 4 lần sai từ IP1 cách đây hơn 1 giờ, sai lần 5 từ IP1 (cặp khóa tạm), thử thêm 4 lần từ IP1 lúc đang khóa, rồi sai 1 lần từ IP2 | Lần từ IP2 nhận câu 3a ngay, không chờ thêm: lần thử lúc đang khóa tạm không cộng vào 5 lần trong 1 giờ | PASS |
| E42 | QT-05 a, QT-05b b | TASK-1284. Mười yêu cầu sai mật khẩu của A từ IP1 gửi cùng lúc | Đúng một dòng nhật ký Khóa tạm như E04; hàng chờ có đúng 1 tin về nhập sai | PASS |
| E43 | 3f, mục 6 dòng 17 | TASK-1284. Trên trình duyệt, email A đã đủ 5 lần sai trong 1 giờ; nhập sai mật khẩu rồi bấm Đăng nhập | Nút Đăng nhập mờ và hiện chữ đang gửi trong lúc chờ; khoảng 5 giây sau hiện câu 3a; không hiện câu lỗi kết nối hay hết thời gian chờ; ô Email giữ nguyên | PASS |
| E44 | 3f, QT-05b d | TASK-1284. A bị sai 20 lần trong 1 giờ từ 5 địa chỉ IP, mỗi địa chỉ 4 lần; rồi A nhập đúng mật khẩu từ địa chỉ thứ sáu | Không cặp nào khóa tạm, tài khoản vẫn Đang hoạt động; A đăng nhập được sau khi chờ thêm | PASS |
| E45 | 3d, 3f, #103 | TASK-1284. Tài khoản A Đã khóa do nghỉ việc; email của A bị sai 6 lần trong 1 giờ từ 2 địa chỉ IP; rồi nhập đúng mật khẩu | Lần sai thứ 5, thứ 6 và lần nhập đúng đều chờ thêm; lần nhập đúng nhận câu 3d của người đã nghỉ việc; không có email "nhiều lần nhập sai" | PASS |
| E46 | QT-05b a, #99 | TASK-1284. A có 5 lần sai: lần đầu cách đây 61 phút, bốn lần sau trong 1 giờ qua; A nhập đúng mật khẩu | Đăng nhập được ngay, không chờ thêm | PASS |
| E47 | QT-05 d, #99 | TASK-1284. Sau H31 (A vừa đăng nhập đúng khi email đã đủ ngưỡng), A đăng xuất rồi nhập đúng lần nữa trong cùng giờ | Vẫn đăng nhập được sau khi chờ thêm 5 giây; không thêm email | PASS |
| E48 | 4.2 2f, #101 | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; A đang đăng nhập, nhập sai mật khẩu ở hộp hỏi lại mật khẩu | Câu 2f hiện ngay, không chờ thêm; không có email "nhiều lần nhập sai" vì lần này | PASS |
| E49 | 4.2 2a, #101 | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; A đang đăng nhập, nhập sai ô Mật khẩu hiện tại ở Đổi mật khẩu | Câu 2a hiện ngay, không chờ thêm; không có email "nhiều lần nhập sai" vì lần này | PASS |
| E50 | QT-05 e, #101 | TASK-1284. Trong 1 giờ: A sai 4 lần ở màn hình đăng nhập, đăng nhập đúng, sai 1 lần ở hộp hỏi lại mật khẩu, đăng xuất rồi đăng nhập đúng | Không có email "nhiều lần nhập sai"; lần đăng nhập sau cùng vào ngay, không chờ thêm | PASS |
| E51 | QT-05 e, #101 | TASK-1284. A đang đăng nhập từ IP1, sai 5 lần liên tiếp ở hộp hỏi lại mật khẩu; rồi email A bị sai 1 lần ở màn hình đăng nhập từ IP2 | Cặp A và IP1 khóa tạm, A nhận email khóa tạm như trước; lần sai từ IP2 nhận câu 3a ngay, không chờ thêm | PASS |
| E52 | Redis mất dữ liệu | TASK-1284. A sai 5 lần liên tiếp từ IP1 (cặp khóa tạm, email đủ ngưỡng); xóa dữ liệu của A trong Redis như khi dựng lại container; A thử lại từ IP1, rồi sai 1 lần từ IP2 | Lần từ IP1 vẫn nhận câu 3c với đúng giờ hết khóa, không chờ thêm; lần từ IP2 nhận câu 3a ngay | PASS |
| E53 | Redis tự hết hạn | TASK-1284. A sai 1 lần; xem dữ liệu của A trong Redis | Có đúng một khóa cho email của A, hạn sống còn lại lớn hơn 0 và không quá 1 giờ | PASS |
| E54 | QT-05 h | TASK-1284. A đã đủ 5 lần sai trong 1 giờ từ 2 địa chỉ IP; quản trị viên khóa tài khoản A; A nhập đúng mật khẩu | Câu 3d ngay, không chờ thêm | PASS |
| R24 | 2b | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; gọi thẳng máy chủ với mật khẩu trống | Máy chủ từ chối ngay, không chờ thêm; không có lượt đăng nhập; lần thử sau đó vẫn chờ thêm như trước | PASS |
| R25 | 3f, phụ thuộc email | TASK-1284. Máy chủ thư đang từ chối thư gửi A; A sai lần 5 trong 1 giờ (từ 2 địa chỉ IP), rồi sai lần 6 | Cả hai lần vẫn nhận câu 3a sau khi chờ thêm; tin "nhiều lần nhập sai" ở trạng thái gửi lỗi và được gửi lại theo cơ chế sẵn có; lần 6 không tạo tin thứ hai | PASS |
| R26 | mục 6 dòng 6 | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; một địa chỉ IP gửi quá giới hạn số lần đăng nhập mỗi phút | Yêu cầu vượt giới hạn bị từ chối ngay bằng câu thao tác quá nhanh (MSG-CHUNG-32), không chờ thêm; không có lượt đăng nhập cho yêu cầu đó | PASS |
| R27 | Redis lỗi | TASK-1284. Redis báo lỗi ở lệnh ghi lần sai; một email có tài khoản và một email không có tài khoản cùng nhập sai | Cả hai nhận cùng một lỗi hệ thống chung (mã 500, MSG-CHUNG-33), không phải câu 3a; lượt thất bại vẫn được ghi; không có tin trong hàng chờ | PASS |
| R28 | Redis lỗi | TASK-1284. Redis báo lỗi ở lệnh đọc đầu yêu cầu; A nhập đúng mật khẩu | Lỗi hệ thống chung; không có phiên, không có lượt đăng nhập, số lần sai của cặp không đổi | PASS |
| R29 | Redis không trả lời | TASK-1284. Redis nhận lệnh nhưng không trả lời; A nhập sai mật khẩu | Yêu cầu kết thúc bằng lỗi hệ thống chung khi hết thời gian chờ của lệnh Redis, không treo; lệnh ghi không được gửi lại | PASS |
| R30 | QT-05 h, Redis lỗi | TASK-1284. A đã đủ 5 lần sai trong 1 giờ; Redis báo lỗi lúc xóa sau khi quản trị viên cấp lại mật khẩu tạm cho A | Việc cấp lại vẫn thành công và mật khẩu tạm mới dùng được; lỗi được ghi log; lần thử kế tiếp của A vẫn chờ thêm | PASS |
| R31 | Redis dừng | TASK-1284. Trên stack dev, A đang bị khóa tạm từ IP1; dừng Redis; đăng nhập bằng email của A và bằng một email không có tài khoản; bật lại Redis rồi thử lại | Lúc dừng: hai email nhận cùng một lỗi hệ thống chung, không có phiên nào được tạo. Bật lại: đăng nhập được như thường; cặp A và IP1 vẫn khóa tạm tới đúng giờ cũ | PASS |

Cách chạy ngày 2026-12-09: các case có màn hình (H01, H03 đến H06, H08, H09, E07, E14, E15, R01 đến R08, R10, R11) chạy trên Chrome thật qua `pw`, với backend và frontend chạy trên database riêng `finny_release`; ảnh chụp ở `artifacts/`. Mọi case chạy qua HTTP trên Postgres thật trong `finny_be/test/login.e2e-spec.ts`.

Phần bổ sung ngày 2026-12-23: các case cũ gọi câu báo bằng mã nhánh (H04 dòng 2a; E05, E18, R05 câu 3b) nên giữ nguyên dòng; từ lần chạy tới, "câu 3b" và "dòng 2a" là câu của bản đặc tả ngày 2026-12-22. R21, R22 giữ hành vi đang có; đặc tả ngày 2026-12-22 muốn lần gây khóa ở hai màn hình đó hiện câu 3b, việc này ngoài phạm vi story.

Cách chạy ngày 2026-12-23: chạy 20 case mới và 14 case cũ bị thay đổi chạm tới; 41 case cũ còn lại giữ kết quả trước, H09 vẫn BYPASS. Chạy trên Chrome thật qua `pw`, backend và frontend chạy trên database riêng `finny_release`, dữ liệu do lệnh cài đặt ban đầu tạo; email kiểm trên mailpit, dòng nhật ký, hàng chờ và bộ đếm kiểm trong database. E06 và E23 chạy qua HTTP với hai địa chỉ IP. Ngoài ra `finny_be/test/login.e2e-spec.ts` qua 36/36.

| Case cũ chạy lại | Lý do |
| --- | --- |
| H04 | Dòng 2a đổi chữ |
| H13, E16, E17, R06 | Khóa tạm ở màn hình đăng nhập: nút mờ, câu 3c, hết khóa |
| H16 | Câu 5b phải giữ nguyên |
| E07, H19 | Màn hình đăng nhập điền sẵn email, ô Mật khẩu nay có chữ gợi ý |
| H22 | Nút Hiện mật khẩu của ô nay có chữ gợi ý |
| E05, E06, E18, R05 | Câu 3b đổi chữ |
| R01 | Câu 2b ở ô nay có chữ gợi ý; phần gọi thẳng máy chủ chạy ở bộ e2e |

Phần bổ sung ngày 2026-12-24 (bug TASK-1284): 45 case mới, đều PASS. Không case cũ nào phải BYPASS: các case cũ về khóa tạm không ghi thời gian trả lời, nên vẫn đúng khi lần sai thứ 5 và lần gặp câu 3c nay chờ thêm 5 giây. Dòng "Ngoài phạm vi" của bảng coverage ngày 2026-12-22 còn ghi 3f; từ ngày 2026-12-24 nhánh 3f thuộc phạm vi, theo bảng coverage thứ hai.

Cách kiểm:

- QC chạy tay trên môi trường TEST, cần hai địa chỉ IP thật và chờ đủ 5 giây: H30, H31 (kịch bản 1 của bug), H32, H33 (kịch bản 2 của bug), H29 (ví dụ dòng 3 của mục 4.1), H34 (hộp thư), H35, H36, E32, E48, E49 (các mục "QC kiểm" làm được bằng tay), E43 (màn hình).
- Test e2e qua HTTP trên Postgres và Redis thật: H29 đến H36, E26 đến E42, E44 đến E54, R24 đến R26. Địa chỉ IP đặt qua header mà máy chủ test tin cậy; mỗi test dùng email riêng và không xóa Redis của stack.
- Unit test với Redis giả báo lỗi hoặc không trả lời: R27 đến R30. Test e2e làm thêm R27, R28, R30 bằng cách cho riêng một lệnh Redis của kho đếm báo lỗi. Không dừng hẳn Redis ở e2e vì dừng Redis của stack test làm mọi yêu cầu lỗi ngay ở bước giới hạn số yêu cầu, trước khi tới đăng nhập.
- Chạy tay trên stack dev: R31.

Cách chạy ngày 2026-12-24:

- App thật (backend bản build, frontend, Postgres, Redis, mailpit của stack dev), thời gian chờ thật 5 giây: H29 đến H36, E26 đến E54, R24, R25, R26, R31. Hai địa chỉ IP là giả lập: gửi header `X-Forwarded-For` tới máy chủ frontend, nơi tin cậy proxy trên cùng máy như khi chạy sau nginx. Chưa thử từ hai mạng thật; QC chạy trên môi trường TEST.
- Mốc 59 và 61 phút (E27, E28, E29, E35, E41, E46) dựng bằng cách ghi thẳng dữ liệu với thời điểm cũ, không chờ thật. Tài khoản test thêm thẳng vào database.
- Trình duyệt (Chrome qua `pw`): E43, và màn hình của H31, H36, E32. Nút hiện "Đang đăng nhập…" và mờ trong khoảng 5,2 giây rồi mới hiện kết quả.
- R25: dừng mailpit nên tin ở trạng thái gửi lỗi; bật lại, tin được gửi sau 5 phút.
- R31: dừng rồi bật lại Redis của stack dev.
- R27, R28, R30 chạy ở e2e với riêng lệnh Redis của kho đếm báo lỗi; R29 chạy ở unit test với Redis không trả lời. Không dựng được các lỗi này trên app thật mà không sửa code.
- Case cũ ở bảng dưới chạy lại bằng bộ e2e của backend; frontend không đổi nên không chụp lại ảnh.

| Case cũ chạy lại ở `/release` của TASK-1284 | Lý do |
| --- | --- |
| H01, H02, H13 | Đăng nhập đúng nay đi qua bước đọc số lần sai và xét chờ thêm |
| E02 | Bốn lần sai, một lần đúng, bốn lần sai nữa từ một địa chỉ IP: vẫn không khóa tạm; theo issue #99 lần sai thứ 5 trở đi nay chờ thêm và có một email "nhiều lần nhập sai" |
| R02, R03, R04, E11 | Lần sai ở 3a nay được cộng theo email |
| R05, R16, R17, R18, R19, E05, E18 | Lần sai thứ 5 liên tiếp nay chờ thêm rồi mới hiện câu 3b; email khóa tạm phải còn nguyên |
| R06, R20, E12, E16, E17 | Lần gặp câu 3c nay chờ thêm |
| E01, E03, E04, E06, E23 | Bộ đếm của cặp, gửi cùng lúc, hạn mức một email mỗi giờ nay tính chung hai loại email |
| R07 đến R11 | Câu 3d, 3e khi mật khẩu đúng; tài khoản Đã khóa không nhận email "nhiều lần nhập sai" |
| R21, R22 | Màn hình Đổi mật khẩu và hộp hỏi lại mật khẩu: giữ nguyên, không chờ thêm |

## Ảnh chụp

- `artifacts/E43-buoc-1-dang-cho.png`: E43. Nút Đăng nhập mờ, hiện "Đang đăng nhập…" trong lúc chờ thêm.
- `artifacts/E43-buoc-2-cau-3a.png`: E43. Sau khoảng 5 giây hiện câu 3a, ô Email giữ nguyên.
- `artifacts/E32-buoc-5-cau-3b.png`: E32. Lần sai thứ 5 hiện câu 3b sau khi chờ thêm.
- `artifacts/H36-buoc-1-cau-3c.png`: H36. Thử lại lúc đang khóa tạm, hiện câu 3c sau khi chờ thêm.
- `artifacts/H31-buoc-1-vao-duoc-sau-khi-cho.png`: H31. Nhập đúng mật khẩu khi email đã đủ ngưỡng, vào được sau khi chờ thêm.
- `artifacts/H34-buoc-1-email.png`: H34. Email "Finny: nhiều lần nhập sai mật khẩu" trên mailpit.
- `artifacts/H23-H25-H28-man-hinh-dang-nhap-vi.png`: H04, H23, H25, H28. Màn hình đăng nhập tiếng Việt, hai ô trống có chữ gợi ý, dòng 2a mới, phần giới thiệu ghi "pháp nhân".
- `artifacts/H24-H26-man-hinh-dang-nhap-en.png`: H24, H26. Cùng màn hình, tiếng Anh.
- `artifacts/H27-buoc-3-cau-5b.png`: H16, H27. Hồ sơ của tôi với câu 5b ghi "pháp nhân".
- `artifacts/E18-buoc-3-ba-lan.png`: E18. Câu 3b nêu "3 lần" khi giới hạn đặt là 3.
- `artifacts/E20-buoc-1-co-chu.png`: E20. Ô có chữ thì không còn chữ gợi ý.
- `artifacts/E21-buoc-1-hien-mat-khau-o-trong.png`: E21. Chữ gợi ý vẫn hiện sau khi bấm Hiện mật khẩu.
- `artifacts/E22-buoc-2-phien-het-han.png`: E07, H19, E22. Câu 6a, ô Email điền sẵn, ô Mật khẩu có chữ gợi ý.
- `artifacts/E24-buoc-1-doi-mat-khau.png`: E24. Ba ô của màn hình Đổi mật khẩu không có chữ gợi ý.
- `artifacts/E25-buoc-1-hop-xac-nhan.png`: E25. Hộp Xác nhận bằng mật khẩu không có chữ gợi ý.
- `artifacts/R01-buoc-1-bo-trong-mat-khau.png`: R01. Câu 2b khi bỏ trống ô Mật khẩu.
- `artifacts/R16-buoc-5-cau-3b-vi.png`: R05, R16. Câu 3b mới, nút Đăng nhập mờ.
- `artifacts/R17-buoc-5-email-khong-co-tai-khoan.png`: E05, R17. Câu 3b giống hệt với email không có tài khoản.
- `artifacts/R18-buoc-5-cau-3b-en.png`: R18. Câu 3b tiếng Anh.
- `artifacts/R20-buoc-2-cau-3c.png`: R06, R20, E16. Câu 3c không đổi.
- `artifacts/R21-buoc-5-doi-mat-khau-khoa-tam.png`: R21. Màn hình Đổi mật khẩu vẫn hiện câu 3c.
- `artifacts/R22-buoc-2-hop-xac-nhan-khoa-tam.png`: R22. Hộp xác nhận vẫn hiện câu 3c.
- `artifacts/R23-buoc-1-hai-o-trong.png`: R23. Câu 2b ở cả hai ô, chữ gợi ý vẫn hiện.

## Ghi chú kết quả

- H16, H27: đăng nhập xong thì vào đúng Hồ sơ của tôi. Kiểm thêm ngoài các bước của case: người này gõ thẳng địa chỉ `/` thì vẫn mở được trang chủ trống, không có dữ liệu nghiệp vụ. Đặc tả ngày 2026-12-22 muốn đưa về Hồ sơ của tôi kèm câu không có quyền; hành vi này có từ trước, nằm ở `out_of_scope` của story.

- H09: đặc tả v2.39 đổi nhánh 5b; người chỉ còn vai trò ở pháp nhân ngừng hoạt động nay vào pháp nhân đó để xem. Thay bằng H15 (vào pháp nhân ngừng hoạt động) và H16 (không có vai trò nào).
