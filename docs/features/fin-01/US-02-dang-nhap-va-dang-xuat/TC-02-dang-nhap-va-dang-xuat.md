Last run: 2026-12-10
Last synced: 2026-12-10

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md, docs/product/release-0/fin-01/sequences.md#1-đăng-nhập -->

Dữ liệu chung: tài khoản A `qc@mindra.vn` đang hoạt động, có vai trò ở Mindra (pháp nhân mặc định, đang hoạt động). Hai địa chỉ IP1 và IP2. Mốc thời gian (12 giờ, 30 phút, 15 phút) dựng bằng cách đặt lại cột thời gian trong DB test, không chờ thật.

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

Cách chạy ngày 2026-12-09: các case có màn hình (H01, H03 đến H06, H08, H09, E07, E14, E15, R01 đến R08, R10, R11) chạy trên Chrome thật qua `pw`, với backend và frontend chạy trên database riêng `finny_release`; ảnh chụp ở `artifacts/`. Mọi case chạy qua HTTP trên Postgres thật trong `finny_be/test/login.e2e-spec.ts`.

## Ghi chú kết quả

- H09: đặc tả v2.39 đổi nhánh 5b; người chỉ còn vai trò ở pháp nhân ngừng hoạt động nay vào pháp nhân đó để xem. Thay bằng H15 (vào pháp nhân ngừng hoạt động) và H16 (không có vai trò nào).
