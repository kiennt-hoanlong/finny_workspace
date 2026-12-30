# TC-01: Ghi nhật ký, phần còn thiếu so với đặc tả mới

Last run: chưa chạy
Last synced: 2026-12-30

Story: [US-01-ghi-nhat-ky-phan-con-thieu](US-01-ghi-nhat-ky-phan-con-thieu.md) (FIN-21-UC-01, TASK-1535). Kế hoạch: [plan.md](plan.md).
Nguồn: `finny-tai-lieu-ba/docs/r0-fin-21/01-ghi-nhat-ky.md@9fdb4da`; `finny-tai-lieu-ba/docs/r0-fin-21/quy-tac.md@9fdb4da`, mục Việc nào được ghi nhật ký, Danh sách thao tác được ghi nhật ký, Nội dung của một dòng nhật ký, Nhật ký chỉ ghi thêm và thời hạn lưu (dòng Không sửa, không xóa), Quyền xem và xuất nhật ký (dòng Số bị che), Nhật ký của bút toán, kỳ kế toán và chính sách; `finny-tai-lieu-ba/docs/r0-fin-21/00-tong-quan.md@9fdb4da`, mục Yêu cầu chung; `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`, bảng câu báo chung.

Story không có route và màn hình mới. Tầng kiểm: "e2e" là test trên Postgres và Redis thật (`docker-compose.test.yml`), đọc bảng `audit_logs`; "unit" là test hàm thuần ở backend; "FE" là test màn hình ở `finny_fe`; "tay" là kiểm trên Chrome ở môi trường dev. Tiếng Việt và tiếng Anh; chỉ cam kết Chrome.

Nền hồi quy: `docs/features/fin-01/US-01-nhat-ky-truy-cap/TC-01-nhat-ky-truy-cap.md` (ghi "TC-01 FIN-01") và `docs/decisions/DEC-002-audit-log-counter-row-and-pii-encryption.md`.

## Coverage

Session viết file này không đọc được `finny-claude-kit` (lệnh gắn repo bị từ chối quyền), nên chưa có danh sách 31 nhóm ở bước 1 của skill test-design. Bảng dưới liệt kê các nhóm đã xét theo yêu cầu của session điều phối và `test-plan.md`; khi có kit phải đối chiếu lại tên và số nhóm, thêm dòng cho nhóm còn sót.

| # | Nhóm | Case | Ghi chú |
| ---: | --- | --- | --- |
| 1 | Luồng chính (bước 1 đến 7) | H01, H02, H05, H06, H16 | |
| 2 | Luồng thay thế A1 đến A10 | H08 đến H14, H16 đến H19, H23, R06 | A6 (việc trên tệp): ngoài phạm vi |
| 3 | Từng dòng của Danh sách thao tác | H01 đến H15, H24 | Thao tác chưa có code: xem dòng Ngoài phạm vi |
| 4 | Từng trường của bảng Dữ liệu của một dòng nhật ký | H01, H07, H08, H09, H17 đến H20, E12 | Trường chỉ hiển thị (giờ Việt Nam, "Chrome trên Windows"): US-02 |
| 5 | Câu báo lỗi (E1) | R01, R02, R08, U01 đến U06 | |
| 6 | Quy tắc Luôn đúng và Theo tình huống | R03, R04, P10, H10, R09 | |
| 7 | Giá trị biên và độ dài | E05, E10, E12 | |
| 8 | Dữ liệu trống, thiếu, null | E05, E08, E10 | |
| 9 | Dữ liệu cũ trước bản này | E03, E04 | Dòng nhật ký không sửa được nên phải đọc được cả hai dạng |
| 10 | Đồng thời, bấm hai lần | E01, E09 | |
| 11 | Giao dịch và hủy cả thao tác | H01, R01, R02, R05, R06 | |
| 12 | Dữ liệu nhạy cảm: mật khẩu, mã phiên, thông tin xác thực | E06 | |
| 13 | Dữ liệu cá nhân: số bị che | H21, H22, E04, E05, E07, R07, P04, P05 | |
| 14 | Quyền, tầng API | P01, P02, P10 | |
| 15 | Quyền, tầng giao diện | P03 | Story không thêm nút hay mục menu |
| 16 | Quyền, tầng dữ liệu | P04, P05, P11 | |
| 17 | Ca riêng của Finny: pháp nhân Ngừng hoạt động | P06 | |
| 18 | Ca riêng của Finny: `x-company-id` lệch | P07 | |
| 19 | Ca riêng của Finny: người đã nghỉ việc, bị khóa | P08 | |
| 20 | Ca riêng của Finny: vai trò đổi giữa phiên | P09 | |
| 21 | Ca riêng của Finny: kiêm nhiệm, quản trị viên | P10, P12 | |
| 22 | Việc hệ thống tự chạy, nguồn của dòng | H07, H17, H18, H20 | Story không thêm việc chạy theo lịch |
| 23 | Thời gian, giờ Việt Nam | không có | Dòng lưu thời điểm tuyệt đối; hiện theo giờ Việt Nam và mốc ngày thuộc US-02, US-13 |
| 24 | UI: bố cục, trạng thái, câu chữ | U01 đến U07 | Không có màn hình mới: chỉ kiểm câu E1 hiện ở biểu mẫu đang có và nút Đăng xuất đang có |
| 25 | UI: đang tải, mất kết nối, danh sách trống | không có | Story không có lần đọc hay danh sách mới |
| 26 | UI: biểu mẫu, ô nhập, giới hạn ký tự | không có | Story không có ô nhập |
| 27 | Bàn phím, thứ tự Tab | không có | Story không thêm ô hay nút |
| 28 | Responsive 375, 768, 1440 | RS01 | Không có màn hình mới: chỉ kiểm câu E1 đọc được ở ba bề rộng trên một biểu mẫu đang có |
| 29 | Ngôn ngữ tiếng Việt, tiếng Anh | U05, RS01 | Story không thêm khóa locale; câu E1 đã có ở hai ngôn ngữ |
| 30 | Trình duyệt | U01 đến U07, RS01 | Chỉ Chrome |
| 31 | Tải lớn, hiệu năng | E09 | Story không thêm truy vấn đọc; chỉ mục cho màn Nhật ký thuộc US-02 |
| 32 | Hồi quy phần đã có | H03, H04, H08, H16, H17, H20, H24, R03, R05, R08, U01, U07, P02, P03, P05, P11 | Lấy từ TC-01 FIN-01 và test e2e đang có |
| 33 | Email, tin Lark | không có | Story không gửi tin; tin Lark của FIN-21 thuộc US-16 |

| Mục | Nội dung |
| --- | --- |
| Ngoài phạm vi | Kiểm chuỗi hằng đêm, A11, xóa theo hạn lưu, Khôi phục sao lưu và trường 3a của nó: US-13. Dòng nhật ký của việc trên tệp (A6): US-06 đến US-10. Thao tác In của báo cáo ngoại lệ: US-15. Màn Nhật ký, tên hiển thị, giờ Việt Nam, "Chrome trên Windows": US-02. Xuất nhật ký: US-03. Chi tiết hai dòng của yêu cầu xác nhận (A8): US-11. Lần tự đăng nhập trong Lark: FIN-04 (TASK-1404). Tải tệp Excel gốc của lượt nhập đối tác: FIN-03, chưa có story nhận. Dòng lương của bút toán: US-02 đến US-05 |
| Câu hỏi mở | Ba câu gửi session điều phối để hỏi BA: tên hiển thị của năm thao tác có trong code mà Danh sách không nêu, và bước duyệt yêu cầu đổi mã ghi Duyệt hay Sửa; dòng Đăng xuất có ghi Phân hệ không; dòng Khóa tạm có gắn tài khoản bị khóa không. Tám quyết định kỹ thuật ở `plan.md`, mục 4, trong đó sáu dòng cần duyệt |

Số case: 65. Chức năng 45 (HAPPY 24, EDGE 12, ERROR 9); UI 7 (HAPPY 1, ERROR 6); Quyền 12 (HAPPY 3, EDGE 5, ERROR 4); Responsive 1 (EDGE 1). Tổng HAPPY 28, EDGE 18, ERROR 19.

## Chức năng

| ID | Loại | Nguồn | Điều kiện và thao tác | Kết quả mong đợi | Tầng | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| H01 | HAPPY | STT 24; bảng dòng 2, 6, 7 | Người dùng U đang đăng nhập, bấm "Đăng xuất" | Phiên kết thúc. Thêm đúng 1 dòng: thao tác Đăng xuất, loại đối tượng Tài khoản người dùng, pháp nhân trống, bản ghi trống, phân hệ trống, giá trị trước và sau trống, pháp nhân liên quan trống, người thao tác U, có IP, thiết bị, mã truy vết, nguồn Người dùng thao tác; số thứ tự liền sau dòng trước | e2e | |
| H02 | HAPPY | STT 12; bảng dòng 6 | U đăng nhập bằng email và mật khẩu đúng | Thêm đúng 1 dòng Đăng nhập, loại đối tượng Tài khoản người dùng (không còn Phiên đăng nhập); pháp nhân, phân hệ, bản ghi, giá trị trước và sau đều trống | e2e | |
| H03 | HAPPY | STT 12 | U đăng nhập bằng mật khẩu tạm, đổi mật khẩu, đăng nhập lại | 2 dòng Đăng nhập và 1 dòng Sửa trên Tài khoản người dùng; giá trị của dòng Sửa không có mật khẩu | e2e (hồi quy) | |
| H04 | HAPPY | STT 19; bảng dòng 6 | Nhập sai mật khẩu 5 lần liên tiếp cho một email từ một IP | 1 dòng Khóa tạm, loại đối tượng Tài khoản người dùng, pháp nhân trống, người thao tác trống, giá trị trước trống, giá trị sau có email, địa chỉ IP, thời điểm hết khóa | e2e (hồi quy) | |
| H05 | HAPPY | STT 13; A7; bảng dòng 6; QT-41 | Lần lượt bấm Xuất ở danh mục tài khoản, bảng tra tài khoản MISA cũ, danh bạ đối tác, sổ chi tiết tài khoản, mỗi nơi có đặt điều kiện lọc | Mỗi lần 1 dòng Xuất: loại đối tượng Màn hình, giá trị sau có tên màn hình, điều kiện lọc đã đặt và số dòng đã xuất; giá trị trước trống; bản ghi trống | e2e | |
| H06 | HAPPY | STT 25; bảng dòng 6 | Ở Rà soát quyền, đặt bộ lọc rồi bấm "In" | 1 dòng In (không phải Xuất): loại đối tượng Màn hình, giá trị sau có tên bản in và điều kiện lọc; giá trị trước trống | e2e | |
| H07 | HAPPY | STT 14; bảng dòng 6 | Việc xóa theo hạn lưu chạy khi có dòng nhật ký, lần đăng nhập và phiên đã hết hạn lưu | Dòng của nhật ký: Xóa theo hạn lưu, loại đối tượng Nhật ký truy cập; giá trị sau có bảng bị xóa, số dòng, khoảng thời gian, số thứ tự và mã kiểm tra của dòng cuối bị xóa. Dòng của lần đăng nhập và của phiên mang loại đối tượng của chính dữ liệu đó. Cả ba: người thao tác trống, nguồn Việc chạy theo lịch | e2e | |
| H08 | HAPPY | STT 16; bảng dòng 2, 6 | Người thiếu quyền Xem mở thẳng đường dẫn một màn hình | 1 dòng Bị từ chối: loại đối tượng Màn hình, pháp nhân là pháp nhân đang làm việc, giá trị sau có đường dẫn, việc bị từ chối, lý do; dữ liệu không đổi | e2e (hồi quy H09 của TC-01 FIN-01) | |
| H09 | HAPPY | A1; bảng dòng 2, 6 | Quản trị viên tự gán vai trò Kế toán cho mình ở Mindra trong lúc đang làm việc ở Hoàn Long | Bị khóa cứng chặn. 1 dòng Bị từ chối: loại đối tượng là loại của bản ghi bị chặn, pháp nhân là Mindra; không có dòng Thêm | e2e | |
| H10 | HAPPY | A5; STT 23; Quy tắc theo tình huống | Người có quyền sửa thẳng số tiền một bút toán đã ghi sổ ở kỳ chưa khóa, có nhập lý do | Thêm đúng 1 dòng Sửa bút toán đã ghi sổ trên bút toán: giá trị trước là bản chụp trước khi sửa, giá trị sau là bản chụp sau khi sửa kèm lý do. Không có dòng Ghi sổ mới, không có dòng Sửa, không có bút toán đảo. Bút toán vẫn Đã ghi sổ | e2e | |
| H11 | HAPPY | A5; STT 10 | (a) Đổi tham số kiểm soát Hạn khóa kỳ. (b) Đổi một lựa chọn chính sách của năm tài chính | Mỗi lần 1 dòng Đổi chính sách trên lựa chọn bị đổi, có giá trị trước và giá trị sau; không có dòng Sửa | e2e | |
| H12 | HAPPY | A5; STT 11 | (a) Xác nhận đã xử lý một dòng chênh lệch kèm ghi chú. (b) Bấm Tính lại số dư từ sổ | (a) 1 dòng Xác nhận chênh lệch trên dòng chênh lệch, trước Chưa xử lý, sau Đã xử lý kèm ghi chú. (b) 1 dòng Xác nhận chênh lệch trên lượt đối soát loại Tính lại. Không có dòng Sửa | e2e | |
| H13 | HAPPY | A4; STT 8, 9 | Khóa một kỳ rồi mở lại kỳ đó | 1 dòng Khóa kỳ và 1 dòng Mở lại, loại đối tượng Kỳ kế toán, đều có giá trị trước và sau | e2e | |
| H14 | HAPPY | A3; STT 4, 6 | Ghi sổ một bút toán rồi hủy bút toán đó, có lý do | 1 dòng Ghi sổ và 1 dòng Hủy trên chính bút toán; dòng Hủy có trạng thái lúc hủy ở giá trị trước, Đã hủy kèm lý do ở giá trị sau; dòng Thêm và dòng Ghi sổ trước đó giữ nguyên | e2e | |
| H15 | HAPPY | Danh sách thao tác, cột Giá trị trước, Giá trị sau; QT-05 | Gọi hàm định hình giá trị cho từng thao tác trong 20 dòng của Danh sách, nơi gọi đưa cả giá trị trước và sau | Thêm, Đăng nhập, Xuất, Xóa theo hạn lưu, Hiện, Bị từ chối, Khôi phục sao lưu, Khóa tạm, Đăng xuất, In: giá trị trước trống. Xóa, Đăng nhập, Đăng xuất: giá trị sau trống. Các thao tác còn lại giữ cả hai | unit | |
| H16 | HAPPY | A2; QT-02 | Gộp hai đối tác | Mỗi bản ghi bị tác động một dòng; các dòng cùng mã truy vết, số thứ tự liền nhau | e2e (hồi quy) | |
| H17 | HAPPY | A9; bảng dòng 3, 10, 11, 13 | Đối soát số dư hằng đêm tự chạy và ghi nhật ký | Dòng không có người thao tác, địa chỉ IP, trình duyệt và thiết bị; nguồn Việc chạy theo lịch | e2e (hồi quy) | |
| H18 | HAPPY | Bảng dòng 13 | Dòng Khóa tạm ở H04, do hệ thống ghi trong lần thao tác của người dùng | Người thao tác trống; nguồn Người dùng thao tác; có IP của người gõ | e2e | |
| H19 | HAPPY | A10; QT-07 | (a) Sửa tên một đối tác. (b) Sửa dòng thiết lập theo pháp nhân Hoàn Long của đối tác đó | (a) Dòng Sửa có pháp nhân trống. (b) Dòng Sửa có pháp nhân Hoàn Long | e2e | |
| H20 | HAPPY | Bảng dòng 3a, 13; QT-08 b | Chạy lệnh quản trị dựng sẵn mở khóa theo văn bản, có họ tên người chạy, số và ngày văn bản | Dòng có người thao tác trống, trường người chạy lệnh ghi họ tên, số và ngày văn bản; nguồn Lệnh quản trị dựng sẵn | e2e (hồi quy) | |
| H21 | HAPPY | Bước 4; dòng Số bị che | Đọc qua hàm đọc dùng chung ba dòng: sửa số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương của một hồ sơ nhân viên; sửa số giấy tờ, số giấy tờ khác, mã số thuế, số tài khoản ngân hàng của một đối tác Cá nhân; đổi số tài khoản của một nguồn tiền ngân hàng | Mọi số ở giá trị trước và giá trị sau chỉ còn 4 chữ số cuối; các trường khác giữ nguyên | unit, e2e | |
| H22 | HAPPY | Dòng Số bị che; DEC-002 | Đổi số tài khoản một nguồn tiền từ 0011009876543 sang 0011001234567, rồi đọc thẳng bảng `audit_logs` | Dòng Sửa mới không chứa hai số trên ở dạng đọc được; giải mã bằng khóa của hệ thống ra đúng hai số | e2e | |
| H23 | HAPPY | A8 | Kế toán gửi một thay đổi phải chờ Tổng giám đốc xác nhận; Tổng giám đốc xác nhận | Lúc gửi: 1 dòng Thêm trên yêu cầu xác nhận, bản ghi đích chưa đổi và chưa có dòng. Lúc xác nhận: 2 dòng cùng mã truy vết, dòng Sửa trên yêu cầu và dòng của thay đổi trên bản ghi đích | e2e (hồi quy FIN-02) | |
| H24 | HAPPY | STT 15 | Người có quyền bấm "Hiện" số CCCD trên hồ sơ nhân viên | 1 dòng Hiện, giá trị trước trống, giá trị sau có tên trường đã hiện, không có số | e2e (hồi quy) | |
| E01 | EDGE | STT 24; Yêu cầu chung dòng 9 | Cùng một phiên mở ở hai tab; bấm "Đăng xuất" ở cả hai gần như cùng lúc | Đúng 1 dòng Đăng xuất. Lần thứ hai không ghi dòng nào và không báo lỗi lạ | e2e | |
| E02 | EDGE | STT 24 ("Người dùng bấm 'Đăng xuất'") | Phiên kết thúc vì lý do khác: hết hạn, đổi mật khẩu, bị kết thúc từ Hồ sơ của tôi ở thiết bị khác, mã làm mới bị dùng lại | Không có dòng Đăng xuất nào; các dòng đang có của từng việc giữ như cũ | e2e | |
| E03 | EDGE | QT-06; plan.md quyết định 2 | Database có dòng Đăng nhập loại đối tượng Phiên đăng nhập và dòng in ghi bằng Xuất của bản trước; ghi thêm dòng của bản này rồi tính lại chuỗi mã kiểm tra từ dòng đầu | Chuỗi khớp qua ranh giới hai bản; dòng cũ không đổi | e2e | |
| E04 | EDGE | Dòng Số bị che | Dòng Sửa nguồn tiền của bản trước có số tài khoản dạng rõ; đọc qua hàm đọc dùng chung | Chỉ còn 4 chữ số cuối; không báo lỗi giải mã | unit | |
| E05 | EDGE | Dòng Số bị che | Giá trị là: số dài đúng 4 ký tự; số ngắn hơn 4 ký tự; null; mảng số giấy tờ khác có 2 phần tử; số nằm lồng trong nội dung của một yêu cầu xác nhận | Số dài 4 ký tự trở xuống hiện theo quy tắc che đang dùng ở FIN-01, không lộ thêm ký tự nào so với màn hình gốc; null giữ null; từng phần tử của mảng được che; số lồng bên trong được che | unit | |
| E06 | EDGE | Bước 4; QT-34 | Giá trị trước, sau có mật khẩu, mã phiên, mã làm mới, và thông tin xác thực của kết nối (khóa bí mật, khóa API), ở cấp ngoài và lồng bên trong | Dòng lưu không còn trường nào trong số đó; trường khác giữ nguyên | unit, e2e (hồi quy E03 của TC-01 FIN-01, thêm thông tin xác thực) | |
| E07 | EDGE | Dòng Số bị che ("Số của đối tác loại Cá nhân") | Sửa mã số thuế của một đối tác Tổ chức và của một đối tác Cá nhân, đọc qua hàm đọc | Tổ chức: mã số thuế hiện đủ. Cá nhân: chỉ còn 4 chữ số cuối | e2e | |
| E08 | EDGE | STT 24 | Người dùng chưa có pháp nhân đang làm việc (chỉ vào được Hồ sơ của tôi) bấm "Đăng xuất" | 1 dòng Đăng xuất, pháp nhân trống | e2e | |
| E09 | EDGE | Bước 6; Yêu cầu chung dòng 6 | 20 phiên của 20 người bấm "Đăng xuất" cùng lúc, trong khi một lệnh ghi sổ đang chạy | Đủ 20 dòng Đăng xuất và các dòng của lệnh ghi sổ; số thứ tự liền nhau, không trùng, không bỏ số; chuỗi mã kiểm tra khớp; không lần đăng xuất nào quá thời gian chờ của request | e2e | |
| E10 | EDGE | STT 13 | Xuất danh mục tài khoản khi điều kiện lọc không ra dòng nào | Vẫn có 1 dòng Xuất, số dòng đã xuất là 0 | e2e | |
| E11 | EDGE | Bảng dòng 12 | Một request ghi dòng Đăng xuất | Mã truy vết của dòng là mã của request, dài không quá 64 ký tự | e2e | |
| E12 | EDGE | Bảng dòng 4, 5, 6 | Duyệt mọi giá trị của danh sách thao tác, loại đối tượng, phân hệ, tên màn hình trong `@finny/shared` | Thao tác không quá 50 ký tự, loại đối tượng không quá 63, phân hệ không quá 20; không giá trị nào trùng nhau | unit | |
| R01 | ERROR | E1; QT-03 | Bấm "Đăng xuất"; lần ghi dòng nhật ký bị làm hỏng (test chặn câu lệnh ghi) | Trả 500 mã `AUDIT_LOG_WRITE_FAILED`; phiên chưa kết thúc, còn dùng được; không có dòng Đăng xuất | e2e | |
| R02 | ERROR | E1; QT-03 | Lần ghi dòng nhật ký bị làm hỏng khi: sửa một tài khoản kế toán (FIN-02); sửa một đối tác (FIN-03); lưu một bút toán nháp (FIN-13) | Cả ba: trả 500 mã `AUDIT_LOG_WRITE_FAILED`; bản ghi trong database không đổi; không có dòng nhật ký mới; không có tin nào vào hàng chờ gửi | e2e | |
| R03 | ERROR | Quy tắc Luôn đúng; QT-06 | Gửi thẳng lệnh UPDATE, DELETE, TRUNCATE vào `audit_logs` | Database từ chối cả ba; dòng giữ nguyên | e2e (hồi quy R02, R03, R06 của TC-01 FIN-01) | |
| R04 | ERROR | Quy tắc Luôn đúng; QT-06 | Người đã đăng nhập gửi thẳng PUT, PATCH, DELETE tới đường dẫn của một dòng nhật ký | Máy chủ từ chối (không có route nào nhận); dòng giữ nguyên; số dòng nhật ký không giảm | e2e | |
| R05 | ERROR | Bảng dòng 4, 6; QT-09 | Trong một lần lưu: ghi dữ liệu rồi ghi nhật ký với thao tác hoặc loại đối tượng ngoài danh sách | Hàm ghi báo lỗi; cả lần lưu bị hủy | e2e (hồi quy R01, R04 của TC-01 FIN-01) | |
| R06 | ERROR | A1; QT-03 | Lưu một đối tác thiếu ô bắt buộc | Phân hệ từ chối bằng câu báo của nó; không có dòng nhật ký nào, kể cả Bị từ chối | e2e | |
| R07 | ERROR | Dòng Số bị che | Giá trị mã hóa của một số cá nhân bị hỏng (sửa một ký tự ở database thử); đọc qua hàm đọc | Hàm không trả số sai và không trả bản mã; trường đó hiện là không đọc được, các trường khác vẫn đọc ra | unit | |
| R08 | ERROR | E1 | Lỗi 500 không do nhật ký khi lưu | Trả mã `INTERNAL_ERROR`; màn hình hiện câu lỗi chung, không hiện câu E1 | e2e, FE (hồi quy R07 của TC-01 FIN-01) | |
| R09 | ERROR | Quy tắc theo tình huống | Sửa thẳng bút toán đã ghi sổ, để trống Lý do | Không lưu; hiện "Chưa nhập Lý do. Hãy nhập Lý do"; không có dòng nhật ký | e2e | |

## UI

Không có màn hình mới. Các case kiểm câu E1 ở biểu mẫu đang có và nút Đăng xuất đang có.

| ID | Loại | Nguồn | Điều kiện và thao tác | Kết quả mong đợi | Tầng | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| U01 | ERROR | E1 | Hộp Sửa người dùng (FIN-01) nhận mã `AUDIT_LOG_WRITE_FAILED` khi lưu | Hộp vẫn mở, giữ dữ liệu đã nhập, hiện "Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại" | FE (hồi quy H11 của TC-01 FIN-01) | |
| U02 | ERROR | E1 | Biểu mẫu Sửa tài khoản kế toán (FIN-02) nhận mã đó khi lưu | Biểu mẫu vẫn mở, giữ dữ liệu đã nhập, hiện đúng câu E1; bấm Lưu lại được | FE | |
| U03 | ERROR | E1 | Biểu mẫu Sửa đối tác (FIN-03) nhận mã đó khi lưu | Như U02 | FE | |
| U04 | ERROR | E1 | Biểu mẫu bút toán (FIN-13) nhận mã đó khi bấm Lưu nháp và khi bấm Ghi sổ | Như U02; bút toán không đổi trạng thái trên màn hình | FE | |
| U05 | ERROR | E1 | Lặp lại U03 với ngôn ngữ tiếng Anh | Hiện "The audit log could not be written, so the action was not carried out. Please try again" | FE | |
| U06 | ERROR | E1; plan.md quyết định 3 | Bấm "Đăng xuất", máy chủ trả mã `AUDIT_LOG_WRITE_FAILED` | Người dùng vẫn ở màn đang mở, vẫn đăng nhập, thấy câu E1; bấm "Đăng xuất" lần nữa được. Chờ chủ dự án duyệt quyết định 3 | FE, tay | |
| U07 | HAPPY | STT 24 | Bấm "Đăng xuất" khi không có biểu mẫu chưa lưu; rồi khi có biểu mẫu đã nhập mà chưa lưu | Lần một: về trang Đăng nhập như hiện nay. Lần hai: hỏi trước khi rời như hiện nay; chọn rời thì đăng xuất và có 1 dòng Đăng xuất, chọn ở lại thì không có dòng nào | FE (hồi quy TC-02 FIN-01), tay | |

## Quyền

Story không thêm route cần ô quyền: Đăng xuất dành cho mọi người đã đăng nhập. Ba tầng dưới đây kiểm việc ghi và việc che.

| ID | Loại | Tầng quyền | Nguồn | Điều kiện và thao tác | Kết quả mong đợi | Tầng | Kết quả |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | ERROR | API | STT 24 | Gọi `POST /auth/logout` không kèm phiên, hoặc kèm phiên đã kết thúc | 401; không có dòng Đăng xuất, không có dòng Bị từ chối | e2e | |
| P02 | ERROR | API | STT 16 | Người thiếu quyền gửi thẳng một lệnh ghi tới route cần quyền | 403; đúng 1 dòng Bị từ chối; dữ liệu không đổi | e2e (hồi quy TC-03 FIN-01) | |
| P03 | HAPPY | Giao diện | STT 16 | Người thiếu quyền chỉ đi theo menu và nút đang hiện | Không sinh dòng Bị từ chối nào | FE, e2e (hồi quy) | |
| P04 | HAPPY | Dữ liệu | Dòng Số bị che ("Hệ thống che cả khi người đổi có quyền thấy đủ số") | Kế toán trưởng có quyền bấm "Hiện" ở hồ sơ nhân viên; đọc dòng Sửa hồ sơ đó qua hàm đọc | Vẫn chỉ 4 chữ số cuối; hàm đọc không có tham số nào cho ra số đủ | unit | |
| P05 | HAPPY | Dữ liệu | Dòng Số bị che | Mở Lịch sử thay đổi của một hồ sơ nhân viên và của một người dùng sau khi đổi nơi đặt đoạn che | Các mốc và giá trị che giống trước khi đổi | e2e, FE (hồi quy TASK-1358, TASK-1384) | |
| P06 | EDGE | Ca riêng của Finny | Điều kiện trước của UC-01 | Pháp nhân đang làm việc của U vừa Ngừng hoạt động; U bấm "Đăng xuất" | Đăng xuất được; 1 dòng Đăng xuất, pháp nhân trống | e2e | |
| P07 | EDGE | Ca riêng của Finny | STT 24 | U đổi pháp nhân đang làm việc ở tab khác rồi bấm "Đăng xuất" ở tab cũ (`x-company-id` lệch) | Đăng xuất được, không bị chặn bằng câu đổi pháp nhân; 1 dòng Đăng xuất | e2e | |
| P08 | ERROR | Ca riêng của Finny | STT 24 | U bị khóa hoặc đã nghỉ việc nên các phiên đã bị kết thúc; tab cũ bấm "Đăng xuất" | Về trang Đăng nhập; không có dòng Đăng xuất; dòng của việc khóa giữ như cũ | e2e | |
| P09 | EDGE | Ca riêng của Finny | STT 24 | Vai trò của U đổi giữa phiên mà phiên còn hoạt động; U bấm "Đăng xuất" | 1 dòng Đăng xuất, người thao tác U | e2e | |
| P10 | ERROR | API, quản trị viên | QT-06 ("kể cả người giữ vai trò Quản trị, Kế toán trưởng hay Tổng giám đốc") | Lặp lại R04 với Quản trị viên, Kế toán trưởng, Tổng giám đốc | Cả ba bị từ chối; dòng giữ nguyên | e2e | |
| P11 | EDGE | Dữ liệu | Bảng dòng 2, 2a | Người không làm việc ở pháp nhân nào bị từ chối một việc | Dòng Bị từ chối có pháp nhân trống và pháp nhân liên quan như hiện nay | e2e (hồi quy) | |
| P12 | EDGE | Ca riêng của Finny | STT 24 | Quản trị viên giữ thêm vai trò Quản lý ở Mindra bấm "Đăng xuất" | 1 dòng Đăng xuất, pháp nhân trống, pháp nhân liên quan trống | e2e | |

## Responsive

Story không có màn hình mới nên không có bố cục mới để kiểm ở ba bề rộng. Một case giữ cho câu E1.

| ID | Loại | Nguồn | Điều kiện và thao tác | Kết quả mong đợi | Tầng | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| RS01 | EDGE | E1; Yêu cầu chung dòng 2, 3 | Trên Chrome ở 375, 768, 1440, tiếng Việt và tiếng Anh: làm cho lần lưu ở biểu mẫu Sửa đối tác trả mã `AUDIT_LOG_WRITE_FAILED` | Câu E1 hiện đủ, không bị cắt, không tràn khỏi khung; nút Lưu vẫn bấm được. Ảnh chụp ở sáu tổ hợp | tay | |

## Đối chiếu từng câu của đặc tả

Mỗi câu, mỗi vế trong phạm vi một dòng. Câu thuộc story khác ghi story nhận ở cột Case. Câu chép nguyên văn từ bản `9fdb4da`, bỏ dấu in đậm, liên kết và phần dẫn chiếu trong ngoặc tới mục khác; dấu nháy kép bên trong câu ghi bằng nháy đơn.

| # | Nguồn | Câu nguyên văn | Case |
| ---: | --- | --- | --- |
| 1 | 01-ghi-nhat-ky.md, đoạn mở đầu | "Mỗi khi có thao tác trong mục Danh sách thao tác được ghi nhật ký ở bất kỳ phân hệ nào, hệ thống tự ghi một dòng nhật ký, không ai sửa, xóa được." | H01 đến H14, R03, R04 |
| 2 | 01, đoạn mở đầu | "Thao tác gồm thay đổi dữ liệu, đăng nhập, xuất dữ liệu." | H02, H05, H19 |
| 3 | 01, đoạn mở đầu | "Dòng nhật ký kèm giá trị trước và giá trị sau, và được nối vào khóa chống sửa nhật ký." | H15, E03 |
| 4 | 01, bảng tóm tắt, Kết quả | "Mỗi bản ghi bị tác động có thêm một dòng nhật ký không sửa, không xóa được, nằm trong khóa chống sửa nhật ký" | H16, R03 |
| 5 | 01, bảng tóm tắt, Khi không thành công | "Không ghi được dòng nhật ký: thao tác bị hủy, dữ liệu không đổi (E1)" | R01, R02 |
| 6 | 01, Điều kiện trước | "Pháp nhân Ngừng hoạt động thì tất cả thao tác ghi bị chặn trước khi tới đây, trừ bốn loại việc theo FIN-01." | P06; bốn loại việc của FIN-21: US-13, US-14, US-15 |
| 7 | 01, bước 3 | "Hệ thống xác định thao tác (theo mục Danh sách thao tác được ghi nhật ký), phân hệ, loại đối tượng và bản ghi bị tác động" | H01, H05, H06, H09 |
| 8 | 01, bước 4 | "Hệ thống chụp giá trị trước và giá trị sau của bản ghi theo mục Nội dung của một dòng nhật ký, dòng 'Giá trị trước và giá trị sau', bỏ đi mật khẩu, mã phiên và thông tin xác thực (dòng 'Không ghi mật khẩu')" | H15, E06 |
| 9 | 01, bước 5 | "Hệ thống ghi kèm pháp nhân, người thao tác, thời điểm xảy ra, địa chỉ IP, trình duyệt và thiết bị, mã truy vết" | H01, E11 |
| 10 | 01, bước 6 | "Hệ thống cấp số thứ tự kế tiếp và tính mã kiểm tra dòng nối với dòng liền trước" | H01, E03, E09 |
| 11 | 01, bước 6 | "Hệ thống lưu thay đổi dữ liệu và dòng nhật ký trong cùng một lần lưu" | H01, R01, R02 |
| 12 | 01, bước 7 | "Dòng nhật ký hiện ngay ở nhật ký truy cập và ở lịch sử thay đổi của bản ghi" | US-02, US-04; P05 cho lịch sử đang có |
| 13 | 01, A1 | "Phân hệ từ chối thao tác theo thông báo lỗi của nó, không có dòng nhật ký nào được ghi" | R06 |
| 14 | 01, A1 | "Lần này dữ liệu không đổi nhưng nhật ký có một dòng Bị từ chối." | H08, H09, P02 |
| 15 | 01, A1 | "Ví dụ: quản trị viên tự gán vai trò Kế toán cho mình, bị khóa cứng chặn, nhật ký có một dòng Bị từ chối" | H09 |
| 16 | 01, A2 | "Mỗi bản ghi một dòng nhật ký. Các dòng cùng mã truy vết" | H16 |
| 17 | 01, A3 | "Hệ thống ghi dòng tương ứng trên chính bút toán đó. Đó là dòng Ghi sổ hoặc dòng Hủy. Các dòng cũ giữ nguyên" | H14 |
| 18 | 01, A4 | "Hệ thống ghi thao tác Mở lại, loại đối tượng là Kỳ kế toán" | H13 |
| 19 | 01, A5 | "Hệ thống ghi dòng mang đúng tên thao tác đó, không ghi bằng thao tác Sửa" | H10, H11, H12 |
| 20 | 01, A5 | "Sửa bút toán đã ghi sổ: dòng nhật ký nằm trên bút toán, kèm lý do sửa." | H10 |
| 21 | 01, A5 | "Đổi chính sách: dòng nhật ký nằm trên lựa chọn bị đổi." | H11 |
| 22 | 01, A5 | "Xác nhận chênh lệch: dòng nhật ký nằm trên dòng chênh lệch." | H12 |
| 23 | 01, A5 | "Tính lại số dư từ sổ: dòng Xác nhận chênh lệch nằm trên lượt đối soát loại Tính lại." | H12 |
| 24 | 01, A5 | "Sửa bút toán đã ghi sổ, đổi chính sách và xác nhận chênh lệch đều có đủ giá trị trước và giá trị sau." | H10, H11, H12, H15 |
| 25 | 01, A6 | "Thao tác và loại đối tượng theo mục Nhật ký của việc trên tệp, dòng 'Thao tác và loại đối tượng'" | US-06 đến US-10 |
| 26 | 01, A7 | "Hệ thống ghi dòng Xuất, giá trị sau gồm điều kiện lọc và số dòng đã xuất" | H05, E10 |
| 27 | 01, A8 | "Lúc người đề nghị lưu, hệ thống ghi dòng Thêm trên yêu cầu xác nhận." | H23 |
| 28 | 01, A8 | "Bản ghi đích, tức bản ghi sẽ bị đổi nếu Tổng giám đốc xác nhận, chưa đổi." | H23 |
| 29 | 01, A8 | "Lúc Tổng giám đốc xác nhận, hệ thống ghi hai dòng cùng mã truy vết" | H23; chi tiết: US-11 |
| 30 | 01, A9 | "Dòng nhật ký không có người thao tác, địa chỉ IP, trình duyệt và thiết bị." | H17 |
| 31 | 01, A9 | "Màn hình hiện người thao tác là 'Hệ thống'" | US-02 |
| 32 | 01, A10 | "Dòng nhật ký không ghi pháp nhân, màn hình hiện 'Dùng chung'" | H19; phần màn hình: US-02 |
| 33 | 01, A11 và Luồng kiểm tra hằng đêm | Cả hai bảng | US-13 |
| 34 | 01, bảng dữ liệu, dòng 1 | "Ngày giờ xảy ra thao tác, chính xác đến giây." | H01; định dạng giờ Việt Nam: US-02 |
| 35 | 01, dòng 1a | "Hệ thống tự cấp, tăng liên tục, không bỏ số" | H01, E09 |
| 36 | 01, dòng 1b | "Chuỗi 64 ký tự" | E03 (hồi quy H07 của TC-01 FIN-01) |
| 37 | 01, dòng 2 | "Pháp nhân của dữ liệu bị tác động. Trống là Dùng chung" | H19 |
| 38 | 01, dòng 2 | "Dòng Bị từ chối: pháp nhân của bản ghi bị chặn." | H09 |
| 39 | 01, dòng 2 | "Dòng Bị từ chối không gắn bản ghi thì là pháp nhân đang làm việc." | H08 |
| 40 | 01, dòng 2a | "Chỉ có ở dòng việc trên tài khoản người dùng." | H01, P11, P12 |
| 41 | 01, dòng 3 | "Người dùng đã thực hiện. Trống là Hệ thống" | H01, H17 |
| 42 | 01, dòng 3a | "Chỉ có ở dòng do lệnh quản trị dựng sẵn của FIN-01 ghi ra, và dòng của thao tác Khôi phục sao lưu" | H20; Khôi phục sao lưu: US-13 |
| 43 | 01, dòng 4 | "Chọn từ danh sách đó, tối đa 50 ký tự khi lưu" | E12, R05 |
| 44 | 01, dòng 5 | "Mã phân hệ, tối đa 20 ký tự" | E12 |
| 45 | 01, dòng 6 | "Dòng Bị từ chối: loại của bản ghi bị chặn, hoặc 'Màn hình' kèm tên màn hình." | H08, H09 |
| 46 | 01, dòng 6 | "Dòng Đăng nhập, Đăng xuất, Khóa tạm: 'Tài khoản người dùng'." | H01, H02, H04 |
| 47 | 01, dòng 6 | "Dòng Xuất, In: 'Màn hình' kèm tên màn hình hoặc tên báo cáo được xuất, in." | H05, H06 |
| 48 | 01, dòng 6 | "Dòng Xóa theo hạn lưu: loại dữ liệu bị xóa." | H07 |
| 49 | 01, dòng 6 | "Dòng Khôi phục sao lưu: 'Bản sao lưu'." | US-13 |
| 50 | 01, dòng 6 | "Tên loại dữ liệu, tối đa 63 ký tự khi lưu" | E12 |
| 51 | 01, dòng 7 | "Trống với Đăng nhập." | H02; Đăng xuất: H01 |
| 52 | 01, dòng 8, 9 | "Dữ liệu của bản ghi ngay trước thao tác"; "Dữ liệu của bản ghi ngay sau thao tác" | H10, H11, H15 |
| 53 | 01, dòng 10, 11 | "Địa chỉ mạng của máy thực hiện thao tác."; "Trình duyệt và thiết bị người dùng đang dùng." | H01, H17 |
| 54 | 01, dòng 12 | "Mã chung của các dòng sinh ra từ cùng một lần thao tác"; "Chuỗi tối đa 64 ký tự" | H16, E11 |
| 55 | 01, dòng 13 | "Dòng sinh ra từ đâu: Người dùng thao tác, Cài đặt (bản ghi nạp sẵn, theo FIN-01), Việc chạy theo lịch, Lệnh quản trị dựng sẵn, Khôi phục sao lưu." | H01, H17, H20; Khôi phục sao lưu: US-13 |
| 56 | 01, dòng 13 | "Dòng hệ thống ghi ra từ một lần thao tác của người dùng thì ghi Người dùng thao tác." | H18 |
| 57 | 01, Quy tắc, Luôn đúng | "Yêu cầu sửa hoặc xóa một dòng nhật ký gửi thẳng tới máy chủ, không qua nút trên màn hình, thì hệ thống từ chối, dòng nhật ký giữ nguyên" | R03, R04, P10 |
| 58 | 01, Theo tình huống | "Nhật ký thêm đúng 1 dòng Sửa bút toán đã ghi sổ." | H10 |
| 59 | 01, Theo tình huống | "Không có dòng Ghi sổ mới, không có bút toán đảo." | H10 |
| 60 | 01, Theo tình huống | "Bút toán vẫn Đã ghi sổ." | H10 |
| 61 | 01, Theo tình huống | "FIN-21 không hiện câu báo riêng, không gửi tin." | H10 |
| 62 | 01, Theo tình huống | "Thiếu lý do thì không lưu, FIN-13 hiện 'Chưa nhập Lý do. Hãy nhập Lý do'" | R09 |
| 63 | 01, E1 | "Hệ thống hủy toàn bộ thao tác, dữ liệu không đổi, hiện 'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại'" | R01, R02, U01 đến U06, RS01 |
| 64 | quy-tac.md, Việc nào được ghi nhật ký, Thao tác được ghi | "Mục đó gồm các thao tác làm thay đổi dữ liệu, mỗi lần đăng nhập thành công, mỗi lần đăng xuất, mỗi lần xuất dữ liệu ra tệp, mỗi lần in." | H01, H02, H05, H06 |
| 65 | quy-tac.md, Thao tác được ghi | "Thay đổi trên cấu hình cũng là thao tác làm thay đổi dữ liệu nên được ghi." | H11 |
| 66 | quy-tac.md, Thao tác được ghi | "Thao tác chỉ xem thì không sinh dòng nhật ký, trừ bốn thao tác Hiện, Bị từ chối, Đăng xuất và In." | H24, H08, H01, H06, P03; tải tệp đính kèm đang ghi Xuất: US-07 |
| 67 | quy-tac.md, Xuất dữ liệu ra tệp | "mỗi lần xuất dữ liệu ra tệp sinh một dòng nhật ký Xuất, ghi điều kiện lọc và số dòng đã xuất" | H05, E10 |
| 68 | quy-tac.md, Danh sách, STT 1, 2, 3 | "Thêm một bản ghi."; "Đổi thông tin một bản ghi."; "Xóa một bản ghi còn được phép xóa." | H15, H19 (hồi quy H04 của TC-01 FIN-01) |
| 69 | quy-tac.md, STT 4, 6 | "Ghi sổ một chứng từ."; "Hủy một chứng từ." | H14 |
| 70 | quy-tac.md, STT 8, 9 | "Khóa một kỳ kế toán."; "Mở lại một kỳ kế toán đã khóa (FIN-02, loại đối tượng là Kỳ kế toán)." | H13 |
| 71 | quy-tac.md, STT 10 | "Đổi giá trị một tham số kiểm soát hoặc một lựa chọn của Tổng giám đốc, theo FIN-02." | H11 |
| 72 | quy-tac.md, STT 11 | "Xác nhận đã xử lý một dòng chênh lệch của đối soát số dư, kèm ghi chú xử lý, theo FIN-13." | H12 |
| 73 | quy-tac.md, STT 12 | "Người dùng đăng nhập thành công, kể cả lần đăng nhập bằng mật khẩu tạm." | H02, H03 |
| 74 | quy-tac.md, STT 12 | "Lần tự đăng nhập khi mở Finny trong Lark cũng ghi, theo FIN-04, FIN-01." | FIN-04 (TASK-1404) |
| 75 | quy-tac.md, STT 12 | "Lần đăng nhập bằng mật khẩu tạm và lần đăng nhập lại sau khi đổi mật khẩu là hai dòng." | H03 |
| 76 | quy-tac.md, STT 12 | "Đổi mật khẩu ghi một dòng Sửa trên Tài khoản người dùng, giá trị không chứa mật khẩu" | H03 |
| 77 | quy-tac.md, STT 13 | "Xuất dữ liệu ra tệp." (Giá trị trước: "Trống"; Giá trị sau: "Điều kiện lọc, số dòng đã xuất") | H05, H15 |
| 78 | quy-tac.md, STT 14 | "Bảng bị xóa, số dòng đã xóa, khoảng thời gian của các dòng đó. Với nhật ký truy cập thêm số thứ tự và mã kiểm tra của dòng cuối cùng bị xóa" | H07; phần còn lại: US-13 |
| 79 | quy-tac.md, STT 15 | "người có quyền bấm 'Hiện' số đầy đủ của dữ liệu cá nhân trên hồ sơ nhân viên." | H24 |
| 80 | quy-tac.md, STT 15 | "tải tệp Excel gốc của lượt nhập đối tác." | FIN-03, chưa có code |
| 81 | quy-tac.md, STT 16 | "Thiếu quyền gồm cả mở thẳng đường dẫn màn hình, bản ghi, tệp." (Giá trị sau: "Đường dẫn, việc bị từ chối, lý do") | H08, P02; tệp: US-07 |
| 82 | quy-tac.md, STT 17 | "Đội phát triển khôi phục từ bản sao lưu" | US-13 |
| 83 | quy-tac.md, STT 18 | "Người giữ vai trò Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào khóa khẩn tài khoản của một quản trị viên, theo FIN-01." | Hồi quy test e2e của FIN-01 US-06 |
| 84 | quy-tac.md, STT 19 | "Mỗi lần khóa một dòng, người làm là Hệ thống" (Giá trị sau: "Email, địa chỉ IP, thời điểm hết khóa") | H04, H18 |
| 85 | quy-tac.md, STT 23 | "Lý do bắt buộc." | H10, R09 |
| 86 | quy-tac.md, STT 24 | "Người dùng bấm 'Đăng xuất' ở FIN-01." | H01, E02 |
| 87 | quy-tac.md, STT 24 | "Dòng Dùng chung, không có bản ghi bị tác động, không vào báo cáo ngoại lệ hằng tháng." | H01; báo cáo ngoại lệ: US-14 |
| 88 | quy-tac.md, STT 25 | "In hoặc tải bản để in một chứng từ, sổ, báo cáo." (Giá trị sau: "Tên bản in, điều kiện lọc") | H06; báo cáo ngoại lệ: US-15 |
| 89 | quy-tac.md, sau bảng | "Việc chưa có thao tác riêng trong danh sách thì ghi bằng thao tác Thêm, Sửa hoặc Xóa trên bản ghi bị đổi." | H23; yêu cầu đổi mã: plan.md quyết định 5 |
| 90 | quy-tac.md, sau bảng | "Sửa bút toán đã ghi sổ, đổi chính sách và xác nhận chênh lệch đã có thao tác riêng ở dòng 23, 10, 11, nên không ghi bằng Sửa" | H10, H11, H12 |
| 91 | quy-tac.md, Nội dung của một dòng, Mỗi bản ghi một dòng | "Một lần thao tác tác động nhiều bản ghi thì sinh nhiều dòng. Các dòng này mang cùng một mã truy vết." | H16 |
| 92 | quy-tac.md, Lưu cùng thao tác | "Thao tác không thành công thì không có dòng nhật ký." | R06, R09 |
| 93 | quy-tac.md, Lưu cùng thao tác | "Không ghi được dòng nhật ký thì thao tác cũng không được thực hiện." | R01, R02 |
| 94 | quy-tac.md, Thông tin của dòng | "Bắt buộc: số thứ tự, thời điểm xảy ra, thao tác, loại đối tượng bị tác động, mã kiểm tra dòng, nguồn" | H01, R05 |
| 95 | quy-tac.md, Thông tin của dòng | "phân hệ và bản ghi bị tác động: trống khi đăng nhập." | H02 |
| 96 | quy-tac.md, Loại đối tượng của dòng không gắn bản ghi | "Đăng nhập, Đăng xuất, Khóa tạm: 'Tài khoản người dùng'. Xuất, In: 'Màn hình' kèm tên màn hình hoặc tên báo cáo được xuất, in. Xóa theo hạn lưu: loại dữ liệu bị xóa." | H01, H02, H04, H05, H06, H07 |
| 97 | quy-tac.md, Giá trị trước và giá trị sau | "Thêm: chỉ có giá trị sau."; "Xóa: chỉ có giá trị trước." | H15 |
| 98 | quy-tac.md, Giá trị trước và giá trị sau | "Đăng nhập: không có giá trị trước, giá trị sau, không có bản ghi bị tác động." | H02, H15 |
| 99 | quy-tac.md, Giá trị trước và giá trị sau | "Tên trong giá trị trước, giá trị sau giữ đúng tên lúc ghi." | US-02, US-04 (hiển thị); hồi quy lịch sử vai trò |
| 100 | quy-tac.md, Pháp nhân của dòng | "Riêng khi sửa dòng thiết lập theo pháp nhân trên đối tác (theo FIN-03), đó là dữ liệu của một pháp nhân, nên dòng nhật ký ghi pháp nhân đó." | H19 |
| 101 | quy-tac.md, Người thao tác | "Thao tác do hệ thống tự chạy không có người thao tác, màn hình hiện 'Hệ thống'." | H17; màn hình: US-02 |
| 102 | quy-tac.md, Người chạy lệnh dựng sẵn hoặc khôi phục sao lưu | "Dòng do lệnh quản trị dựng sẵn ở FIN-01 hoặc Khôi phục sao lưu ghi thêm họ tên người chạy, số và ngày văn bản" | H20 |
| 103 | quy-tac.md, Bản ghi bị tác động | "Loại đối tượng bị tác động phải là một loại dữ liệu có thật trong Finny." | R05, E12 |
| 104 | quy-tac.md, Bản ghi bị tác động | "Khi ghi, hệ thống kiểm tra bản ghi bị tác động có tồn tại." | Không có case: plan.md quyết định 6, chờ duyệt |
| 105 | quy-tac.md, Bản ghi bị tác động | "Dòng Đăng nhập và dòng Bị từ chối không cần bản ghi bị tác động." | H02, H08 |
| 106 | quy-tac.md, Bản ghi bị tác động | "Khi một bản ghi bị xóa, các dòng nhật ký của nó vẫn giữ nguyên. Dòng nhật ký Xóa giữ toàn bộ giá trị trước khi xóa." | Hồi quy H08 của TC-01 FIN-01 |
| 107 | quy-tac.md, Không ghi mật khẩu | "Giá trị trước và giá trị sau không bao giờ chứa mật khẩu, mã phiên đăng nhập hay thông tin xác thực của kết nối." | E06, H03 |
| 108 | quy-tac.md, Không sửa, không xóa | "Quy tắc này áp dụng cho tất cả những người, kể cả người giữ vai trò Quản trị, Kế toán trưởng hay Tổng giám đốc." | P10 |
| 109 | quy-tac.md, Số bị che | "Người có quyền vẫn thấy các số sau ở dạng che, chỉ hiện 4 chữ số cuối." | H21, P04 |
| 110 | quy-tac.md, Số bị che | "Số của nhân viên: số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương." | H21 |
| 111 | quy-tac.md, Số bị che | "Số của đối tác loại Cá nhân: số giấy tờ (kể cả số giấy tờ khác), mã số thuế, số tài khoản ngân hàng, theo FIN-03." | H21, E05, E07 |
| 112 | quy-tac.md, Số bị che | "Số tài khoản của nguồn tiền ngân hàng, theo FIN-02." | H21, H22, E04 |
| 113 | quy-tac.md, Số bị che | "Việc che áp dụng cả trên màn hình, ở phần Lịch sử thay đổi và trong tệp xuất." | P05; màn Nhật ký: US-02; tệp xuất: US-03 |
| 114 | quy-tac.md, Số bị che | "Khi ghi dòng, hệ thống lưu các số này ở dạng che (chỉ 4 chữ số cuối) trong giá trị trước và giá trị sau, như FIN-01, FIN-02 và FIN-03." | H22: lưu mã hóa thay cho lưu dạng che, plan.md quyết định 1, chờ duyệt |
| 115 | quy-tac.md, Số bị che | "Hệ thống che cả khi người đổi có quyền thấy đủ số." | P04 |
| 116 | quy-tac.md, Số bị che | "Ví dụ: số tài khoản nguồn tiền đổi từ 0011009876543 sang 0011001234567, nhật ký ghi '*********6543' và '*********4567'." | H22, H21 |
| 117 | quy-tac.md, Số bị che | "Nhật ký không có nút 'Hiện' với bất kỳ ai." | P04; màn hình: US-02 |
| 118 | quy-tac.md, Nhật ký của bút toán, Hủy bút toán | "Giá trị trước là trạng thái lúc hủy. Giá trị sau là Đã hủy, kèm lý do (bắt buộc)." | H14 |
| 119 | quy-tac.md, Nhật ký của bút toán, Đổi chính sách | "Mức kiểm soát lập tay chọn lúc thêm tài khoản nằm trong dòng Thêm của tài khoản, không sinh dòng Đổi chính sách." | Hồi quy test e2e của FIN-02 US-01 |
| 120 | quy-tac.md, Nhật ký của bút toán, Xác nhận chênh lệch | "Giá trị trước là Chưa xử lý. Giá trị sau là Đã xử lý, kèm ghi chú xử lý." | H12 |
| 121 | 00-tong-quan.md, Yêu cầu chung, dòng 6 | "Dòng nhật ký được ghi trong cùng giao dịch với thao tác" | H01, R01, R02 |
