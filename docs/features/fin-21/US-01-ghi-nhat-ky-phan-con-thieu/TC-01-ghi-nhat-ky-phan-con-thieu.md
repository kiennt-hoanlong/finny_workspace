Last run: 2026-12-31
Last synced: 2026-12-30

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/01-ghi-nhat-ky.md@9fdb4da (FIN-21-UC-01 bước 1 đến 7, A1 đến A10, E1, bảng Dữ liệu của một dòng nhật ký, biểu đồ luồng); finny-tai-lieu-ba/docs/r0-fin-21/quy-tac.md@9fdb4da (Việc nào được ghi nhật ký; Danh sách thao tác được ghi nhật ký; Nội dung của một dòng nhật ký; Nhật ký chỉ ghi thêm và thời hạn lưu, dòng Không sửa, không xóa; Quyền xem và xuất nhật ký, dòng Số bị che; Nhật ký của bút toán, kỳ kế toán và chính sách); finny-tai-lieu-ba/docs/r0-fin-21/00-tong-quan.md@9fdb4da (Yêu cầu chung) -->

Story không có route và màn hình mới. Đầu ô Điều kiện ghi tầng kiểm: [e2e] là test trên Postgres và Redis thật, đọc bảng `audit_logs`; [unit] là test hàm thuần ở backend; [FE] là test màn hình ở `finny_fe`; [tay] là kiểm trên Chrome. Tài khoản theo mục 5 của [test-plan.md](../test-plan.md); kế hoạch làm ở [plan.md](plan.md).
Nền hồi quy: TC-01 của FIN-01 (`docs/features/fin-01/US-01-nhat-ky-truy-cap/`) và DEC-002. "Hàm đọc" là hàm đọc giá trị trước, sau dùng chung mà story thêm (plan.md, việc 7).

Số case: 86. HAPPY 36, EDGE 30, ERROR 20. Theo nhóm: Chức năng 50, UI 9, Quyền 14, Responsive 1, Liên story 12. Lần chạy 31/12/2026: PASS 75, PENDING 11, FAIL 0. Đặc tả đã đọc lại ở bản `764e741` (v2.51) ngày 31/12/2026; chỗ đổi ở plan.md, mục 12.

## Coverage

Đủ 31 nhóm ở bước 1 của skill test-design; nhóm trống ghi "không có" kèm lý do.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Liệt kê | Điểm vào: `POST /auth/logout` (đổi); nơi ghi của Đăng nhập, In, Xuất của ba danh sách, Xóa theo hạn lưu của nhật ký (đổi giá trị ghi); hàm đọc (mới). Không có màn hình, route, việc chạy theo lịch mới | 7/7 | H01, H03, H07, H08, H09, H25, R01 |
| Phân vùng | Trường nhập: không có. Đăng xuất không nhận dữ liệu; trường thừa trong body bị bỏ qua | 1/1 | R05 |
| Bảng quyết định | Quy tắc nhiều điều kiện: loại đối tượng và pháp nhân của dòng theo thao tác (bảng dòng 2, 6): Đăng nhập, Đăng xuất, Khóa tạm, Xuất, In, Xóa theo hạn lưu, Bị từ chối có bản ghi, Bị từ chối không gắn bản ghi | 8/8 cột; cột Khôi phục sao lưu ngoài phạm vi | H01, H03, H05, H07, H08, H09, H10, H11 |
| Bảng quyết định | Giá trị trước và giá trị sau theo thao tác: 20 dòng của Danh sách thao tác | 20/20 | H18 |
| Bảng quyết định | Thao tác có tên riêng không ghi bằng Sửa: sửa bút toán đã ghi sổ, đổi chính sách, xác nhận chênh lệch, tính lại số dư, mở lại kỳ, ghi sổ, hủy | 7/7 | H13, H14, H15, H16, H17 |
| Trạng thái × thao tác | Thực thể có vòng đời: phiên đăng nhập (còn hoạt động, đã kết thúc) × bấm Đăng xuất, kết thúc vì lý do khác | 2/2 chuyển, 2/2 ô cấm | H01, E06, E07, R03 |
| Biên | Mốc thời gian: không có. Dòng lưu thời điểm tuyệt đối; hiện theo giờ Việt Nam thuộc US-02, mốc 01/01 của xóa theo hạn lưu thuộc US-13 | — | — |
| Biên | Độ dài lưu: thao tác 50, loại đối tượng 63, phân hệ 20, mã truy vết 64; số ngắn từ 4 ký tự trở xuống; xuất 0 dòng | 6/6 | E10, E14, E17, E19 |
| Đồng thời | Trạng thái dùng chung: dòng đếm `audit_log_head`; phiên bị kết thúc hai lần | 2/2 | E06, E09 |
| Lỗi phụ thuộc | Phụ thuộc bên ngoài: không có dịch vụ ngoài trên đường ghi. Ghi dòng nhật ký hỏng và giải mã hỏng được xét như lỗi phụ thuộc | 2/2 | R01, R10, R11 |
| Biên | Danh sách: không có. Story không thêm danh sách; màn Nhật ký thuộc US-02 | — | — |
| Bảng quyết định | Phân quyền và phạm vi dữ liệu: Đăng xuất × chưa đăng nhập, đã đăng nhập, phiên đã kết thúc, người bị khóa hoặc nghỉ việc; sửa, xóa dòng nhật ký × Quản trị, Kế toán trưởng, Tổng giám đốc | 7/7 cột | H01, R03, R04, R20 |
| Phân quyền | Tầng API | 4/4 | R03, R05, R06, R20 |
| Phân quyền | Tầng giao diện: story không thêm nút hay mục menu; chỉ kiểm đi theo menu không sinh dòng Bị từ chối | 1/1 | H12 |
| Phân quyền | Tầng dữ liệu: số bị che với cả người có quyền thấy đủ; phiên của người khác; dòng của người không làm việc ở pháp nhân nào | 4/4 | H27, H28, E15, R05 |
| Phân quyền | Ca riêng của Finny: pháp nhân Ngừng hoạt động, `x-company-id` lệch, người đã nghỉ việc hoặc bị khóa, vai trò đổi giữa phiên, kiêm nhiệm. Thiếu ô View và `@ConfirmPassword()` không áp dụng: Đăng xuất không cần ô quyền, không hỏi mật khẩu | 5/5 | E02, E03, E04, E05, R04 |
| Nhánh | Nhánh của biểu đồ luồng của BA: kiểm tra nghiệp vụ không đạt và là lần Bị từ chối; không đạt và không ghi dòng; đạt và ghi được; đạt và không ghi được | 4/4 | H01, H10, H11, R01, R07, R11 |
| Đối chiếu từng câu | Câu chữ và chi tiết của yêu cầu: 121 dòng ở mục Đối chiếu từng câu của đặc tả | 121/121 dòng có case, quyết định đã duyệt hoặc story nhận | Xem mục đó |
| Ma trận trang × cách tới | Điều hướng: sau Đăng xuất về trang Đăng nhập; Back sau Đăng xuất; Đăng xuất gặp E1 thì ở lại màn đang mở | 3/3 | H02, E01, R02 |
| Bàn phím | Bàn phím và tiêu điểm: không có. Story không thêm biểu mẫu, hộp thoại, nút | — | — |
| Bảng thay đổi × thao tác kế tiếp | Trạng thái đổi khi trang đang mở: phiên kết thúc ở tab khác rồi Lưu; vai trò đổi rồi Đăng xuất; pháp nhân đổi ở tab khác rồi Đăng xuất; pháp nhân Ngừng hoạt động rồi Đăng xuất | 4/4 | E02, E03, E04, E11 |
| Bảng ảnh hưởng | Tương tác với phần khác: bảng ở plan.md, mục Bảng ảnh hưởng; dòng cũ và dòng mới cùng chuỗi; Lịch sử thay đổi đang có; case liên story đề xuất ở plan.md | 6/6 dòng của bảng có case hoặc test e2e chạy lại | H07, H08, H09, H28, E16, E18 |
| Năm lớp | Thành phần của màn hình: không có. Story không có màn hình, hộp thoại hay khung Figma | — | — |
| Ma trận vùng × trạng thái | Trạng thái của giao diện: không có vùng tải dữ liệu mới. Lệnh ghi bị lỗi E1 ở bốn biểu mẫu đang có và ở nút Đăng xuất | 5/5 | R02, R13, R14, R15, R16 |
| Bảng cách rời × trạng thái | Dữ liệu đang nhập dở: lưu bị máy chủ từ chối bằng E1 thì dữ liệu đã nhập còn nguyên; Đăng xuất khi biểu mẫu chưa lưu giữ hành vi đang có | 2/2 | H02, R14, R15, R16 |
| Hiển thị | Hiển thị và định dạng: số bị che (số thường, 4 ký tự trở xuống, null, mảng, lồng bên trong, dạng rõ của dòng cũ, bản mã hỏng). Ngày giờ, tên thiết bị thuộc US-02 | 7/7 | H25, E18, E19, R10 |
| Bảng thao tác × kết quả | Nhật ký và dấu vết: Đăng xuất × thành công (1 dòng), bị từ chối (0 dòng), lỗi giữa chừng (0 dòng, phiên còn); Xuất, In × thành công; đi theo menu không sinh dòng | 6/6 | H01, H07, H08, H12, R01, R03 |
| Kích thước | Kích thước màn hình: không có màn hình mới hay bố cục bị sửa. Giữ một case cho câu E1 ở 375, 768, 1440 | 1 màn × 3 cỡ | E22 |
| Ngôn ngữ | Ngôn ngữ: story không thêm khóa locale; câu E1 đã có ở tiếng Việt và tiếng Anh | 2/2 | E22, R15, R17 |
| Thư | Thư và thông báo gửi đi: không có. Story không gửi email hay tin; tin Lark của FIN-21 thuộc US-16. Lệnh bị hủy vì E1 không để lại tin trong hàng chờ | 1/1 | R11 |
| Việc chạy theo giờ | Việc chạy theo giờ: không có việc mới. Chỉ đổi loại đối tượng của dòng do việc 02:00 ghi; chạy đúng giờ, chạy bù, chạy hai lần thuộc US-13 | 1/1 | H09 |
| Dữ liệu cũ | Dữ liệu cũ và nâng cấp: không có migration. Dòng Đăng nhập, In, Xuất, nguồn tiền của bản trước; bản backend trước ghi xen với bản mới | 3/3 | E16, E18 |
| Bảng hai bên | Nhiều tab, nhiều thiết bị: Đăng xuất ở hai tab; đăng xuất tab này rồi Lưu ở tab kia; phiên bị kết thúc từ thiết bị khác | 3/3 | E06, E07, E11 |
| Bảo mật | Bảo mật ở đầu vào: mã phiên và mã người dùng của người khác trong body; tiêu đề trình duyệt rất dài hoặc trống; gọi thẳng sửa, xóa dòng nhật ký | 3/3 | E13, R05, R19 |
| Tải lớn | Tải lớn và tốc độ: 20 lần Đăng xuất cùng lúc với một lệnh ghi sổ, không lần nào quá thời gian chờ của request. Story không thêm truy vấn đọc; chỉ mục của màn Nhật ký thuộc US-02 | 1/1 | E09 |
| Tiếp cận | Khả năng tiếp cận: không có. Story không thêm biểu mẫu hay hộp thoại | — | — |
| Trình duyệt | Trình duyệt và thiết bị: Chrome | 1/1 | H02, E22 |
| Mạng | Mạng chậm, mất mạng: mất kết nối lúc Đăng xuất rồi bấm lại; bấm hai lần không ghi đôi | 2/2 | E06, E12 |
| Hồi quy | Case của TC-01 FIN-01 và test e2e đang có phải chạy lại (test-plan.md, mục 6) | — | H04, H05, H10, H12, H19, H20, H22, H24, H28, E15, R06, R09, R12, R13, R18 |
| Ngoài phạm vi | Kiểm chuỗi hằng đêm, A11, việc xóa theo hạn lưu, Khôi phục sao lưu và trường 3a của nó | — | US-13 |
| Ngoài phạm vi | Dòng nhật ký của việc trên tệp (A6) | — | US-06 đến US-10 |
| Ngoài phạm vi | Thao tác In của báo cáo ngoại lệ; dòng Đăng xuất không vào báo cáo ngoại lệ | — | US-15, US-14 |
| Ngoài phạm vi | Màn Nhật ký, tên hiển thị, giờ Việt Nam, "Chrome trên Windows", "Hệ thống", "Dùng chung"; tệp xuất; Lịch sử thay đổi của loại bản ghi mới | — | US-02, US-03, US-04, US-05 |
| Ngoài phạm vi | Chi tiết hai dòng của yêu cầu xác nhận (A8) | — | US-11 |
| Ngoài phạm vi | Lần tự đăng nhập khi mở Finny trong Lark | — | FIN-04 (TASK-1404) |
| Ngoài phạm vi | Tải tệp Excel gốc của lượt nhập đối tác (STT 15) | — | FIN-03, chưa có story nhận; đã báo session điều phối |
| Ngoài phạm vi | Trình duyệt Edge, Safari | — | Chủ dự án chỉ cam kết Chrome |
| Đã chốt | BA trả lời issue #133, đặc tả v2.51: thêm Duyệt, Ghi đảo, Lệch sổ, Việc chạy hỏng vào Danh sách thao tác | — | H36; H35 chờ duyệt sửa code |
| Đã chốt | Chủ dự án duyệt ngày 30/12/2026, không hỏi BA: dòng Đăng xuất để trống Phân hệ; dòng Khóa tạm giữ gắn tài khoản bị khóa; tám quyết định kỹ thuật ở plan.md | — | H01, H05, H26, R02 |

## Đối chiếu từng câu của đặc tả

Mỗi câu, mỗi vế trong phạm vi một dòng. Câu thuộc story khác ghi story nhận ở cột Case. Câu chép nguyên văn từ bản `9fdb4da`, bỏ dấu in đậm, liên kết và phần dẫn chiếu trong ngoặc tới mục khác; dấu nháy kép bên trong câu ghi bằng nháy đơn.

| # | Nguồn | Câu nguyên văn | Case |
| ---: | --- | --- | --- |
| 1 | 01-ghi-nhat-ky.md, đoạn mở đầu | "Mỗi khi có thao tác trong mục Danh sách thao tác được ghi nhật ký ở bất kỳ phân hệ nào, hệ thống tự ghi một dòng nhật ký, không ai sửa, xóa được." | H01, H03, H04, H05, H07, H08, H09, H10, H11, H13, H14, H15, H16, H17, R18, R19 |
| 2 | 01, đoạn mở đầu | "Thao tác gồm thay đổi dữ liệu, đăng nhập, xuất dữ liệu." | H03, H07, H21 |
| 3 | 01, đoạn mở đầu | "Dòng nhật ký kèm giá trị trước và giá trị sau, và được nối vào khóa chống sửa nhật ký." | H18, E16 |
| 4 | 01, bảng tóm tắt, Kết quả | "Mỗi bản ghi bị tác động có thêm một dòng nhật ký không sửa, không xóa được, nằm trong khóa chống sửa nhật ký" | H19, R18 |
| 5 | 01, bảng tóm tắt, Khi không thành công | "Không ghi được dòng nhật ký: thao tác bị hủy, dữ liệu không đổi (E1)" | R01, R11 |
| 6 | 01, Điều kiện trước | "Pháp nhân Ngừng hoạt động thì tất cả thao tác ghi bị chặn trước khi tới đây, trừ bốn loại việc theo FIN-01." | E02; bốn loại việc của FIN-21: US-13, US-14, US-15 |
| 7 | 01, bước 3 | "Hệ thống xác định thao tác (theo mục Danh sách thao tác được ghi nhật ký), phân hệ, loại đối tượng và bản ghi bị tác động" | H01, H07, H08, H11 |
| 8 | 01, bước 4 | "Hệ thống chụp giá trị trước và giá trị sau của bản ghi theo mục Nội dung của một dòng nhật ký, dòng 'Giá trị trước và giá trị sau', bỏ đi mật khẩu, mã phiên và thông tin xác thực (dòng 'Không ghi mật khẩu')" | H18, E20 |
| 9 | 01, bước 5 | "Hệ thống ghi kèm pháp nhân, người thao tác, thời điểm xảy ra, địa chỉ IP, trình duyệt và thiết bị, mã truy vết" | H01, E10 |
| 10 | 01, bước 6 | "Hệ thống cấp số thứ tự kế tiếp và tính mã kiểm tra dòng nối với dòng liền trước" | H01, E09, E16 |
| 11 | 01, bước 6 | "Hệ thống lưu thay đổi dữ liệu và dòng nhật ký trong cùng một lần lưu" | H01, R01, R11 |
| 12 | 01, bước 7 | "Dòng nhật ký hiện ngay ở nhật ký truy cập và ở lịch sử thay đổi của bản ghi" | US-02, US-04; H28 cho lịch sử đang có |
| 13 | 01, A1 | "Phân hệ từ chối thao tác theo thông báo lỗi của nó, không có dòng nhật ký nào được ghi" | R07 |
| 14 | 01, A1 | "Lần này dữ liệu không đổi nhưng nhật ký có một dòng Bị từ chối." | H10, H11, R06 |
| 15 | 01, A1 | "Ví dụ: quản trị viên tự gán vai trò Kế toán cho mình, bị khóa cứng chặn, nhật ký có một dòng Bị từ chối" | H11 |
| 16 | 01, A2 | "Mỗi bản ghi một dòng nhật ký. Các dòng cùng mã truy vết" | H19 |
| 17 | 01, A3 | "Hệ thống ghi dòng tương ứng trên chính bút toán đó. Đó là dòng Ghi sổ hoặc dòng Hủy. Các dòng cũ giữ nguyên" | H17 |
| 18 | 01, A4 | "Hệ thống ghi thao tác Mở lại, loại đối tượng là Kỳ kế toán" | H16 |
| 19 | 01, A5 | "Hệ thống ghi dòng mang đúng tên thao tác đó, không ghi bằng thao tác Sửa" | H13, H14, H15 |
| 20 | 01, A5 | "Sửa bút toán đã ghi sổ: dòng nhật ký nằm trên bút toán, kèm lý do sửa." | H13 |
| 21 | 01, A5 | "Đổi chính sách: dòng nhật ký nằm trên lựa chọn bị đổi." | H14 |
| 22 | 01, A5 | "Xác nhận chênh lệch: dòng nhật ký nằm trên dòng chênh lệch." | H15 |
| 23 | 01, A5 | "Tính lại số dư từ sổ: dòng Xác nhận chênh lệch nằm trên lượt đối soát loại Tính lại." | H15 |
| 24 | 01, A5 | "Sửa bút toán đã ghi sổ, đổi chính sách và xác nhận chênh lệch đều có đủ giá trị trước và giá trị sau." | H13, H14, H15, H18 |
| 25 | 01, A6 | "Thao tác và loại đối tượng theo mục Nhật ký của việc trên tệp, dòng 'Thao tác và loại đối tượng'" | US-06 đến US-10 |
| 26 | 01, A7 | "Hệ thống ghi dòng Xuất, giá trị sau gồm điều kiện lọc và số dòng đã xuất" | H07, E14 |
| 27 | 01, A8 | "Lúc người đề nghị lưu, hệ thống ghi dòng Thêm trên yêu cầu xác nhận." | H23 |
| 28 | 01, A8 | "Bản ghi đích, tức bản ghi sẽ bị đổi nếu Tổng giám đốc xác nhận, chưa đổi." | H23 |
| 29 | 01, A8 | "Lúc Tổng giám đốc xác nhận, hệ thống ghi hai dòng cùng mã truy vết" | H23; chi tiết: US-11 |
| 30 | 01, A9 | "Dòng nhật ký không có người thao tác, địa chỉ IP, trình duyệt và thiết bị." | H20 |
| 31 | 01, A9 | "Màn hình hiện người thao tác là 'Hệ thống'" | US-02 |
| 32 | 01, A10 | "Dòng nhật ký không ghi pháp nhân, màn hình hiện 'Dùng chung'" | H21; phần màn hình: US-02 |
| 33 | 01, A11 và Luồng kiểm tra hằng đêm | Cả hai bảng | US-13 |
| 34 | 01, bảng dữ liệu, dòng 1 | "Ngày giờ xảy ra thao tác, chính xác đến giây." | H01; định dạng giờ Việt Nam: US-02 |
| 35 | 01, dòng 1a | "Hệ thống tự cấp, tăng liên tục, không bỏ số" | H01, E09 |
| 36 | 01, dòng 1b | "Chuỗi 64 ký tự" | E16 (hồi quy H07 của TC-01 FIN-01) |
| 37 | 01, dòng 2 | "Pháp nhân của dữ liệu bị tác động. Trống là Dùng chung" | H21 |
| 38 | 01, dòng 2 | "Dòng Bị từ chối: pháp nhân của bản ghi bị chặn." | H11 |
| 39 | 01, dòng 2 | "Dòng Bị từ chối không gắn bản ghi thì là pháp nhân đang làm việc." | H10 |
| 40 | 01, dòng 2a | "Chỉ có ở dòng việc trên tài khoản người dùng." | H01, E05, E15 |
| 41 | 01, dòng 3 | "Người dùng đã thực hiện. Trống là Hệ thống" | H01, H20 |
| 42 | 01, dòng 3a | "Chỉ có ở dòng do lệnh quản trị dựng sẵn của FIN-01 ghi ra, và dòng của thao tác Khôi phục sao lưu" | H22; Khôi phục sao lưu: US-13 |
| 43 | 01, dòng 4 | "Chọn từ danh sách đó, tối đa 50 ký tự khi lưu" | E17, R09 |
| 44 | 01, dòng 5 | "Mã phân hệ, tối đa 20 ký tự" | E17 |
| 45 | 01, dòng 6 | "Dòng Bị từ chối: loại của bản ghi bị chặn, hoặc 'Màn hình' kèm tên màn hình." | H10, H11 |
| 46 | 01, dòng 6 | "Dòng Đăng nhập, Đăng xuất, Khóa tạm: 'Tài khoản người dùng'." | H01, H03, H05 |
| 47 | 01, dòng 6 | "Dòng Xuất, In: 'Màn hình' kèm tên màn hình hoặc tên báo cáo được xuất, in." | H07, H08 |
| 48 | 01, dòng 6 | "Dòng Xóa theo hạn lưu: loại dữ liệu bị xóa." | H09 |
| 49 | 01, dòng 6 | "Dòng Khôi phục sao lưu: 'Bản sao lưu'." | US-13 |
| 50 | 01, dòng 6 | "Tên loại dữ liệu, tối đa 63 ký tự khi lưu" | E17 |
| 51 | 01, dòng 7 | "Trống với Đăng nhập." | H03; Đăng xuất: H01 |
| 52 | 01, dòng 8, 9 | "Dữ liệu của bản ghi ngay trước thao tác"; "Dữ liệu của bản ghi ngay sau thao tác" | H13, H14, H18 |
| 53 | 01, dòng 10, 11 | "Địa chỉ mạng của máy thực hiện thao tác."; "Trình duyệt và thiết bị người dùng đang dùng." | H01, H20 |
| 54 | 01, dòng 12 | "Mã chung của các dòng sinh ra từ cùng một lần thao tác"; "Chuỗi tối đa 64 ký tự" | H19, E10 |
| 55 | 01, dòng 13 | "Dòng sinh ra từ đâu: Người dùng thao tác, Cài đặt (bản ghi nạp sẵn, theo FIN-01), Việc chạy theo lịch, Lệnh quản trị dựng sẵn, Khôi phục sao lưu." | H01, H20, H22; Khôi phục sao lưu: US-13 |
| 56 | 01, dòng 13 | "Dòng hệ thống ghi ra từ một lần thao tác của người dùng thì ghi Người dùng thao tác." | H06 |
| 57 | 01, Quy tắc, Luôn đúng | "Yêu cầu sửa hoặc xóa một dòng nhật ký gửi thẳng tới máy chủ, không qua nút trên màn hình, thì hệ thống từ chối, dòng nhật ký giữ nguyên" | R18, R19, R20 |
| 58 | 01, Theo tình huống | "Nhật ký thêm đúng 1 dòng Sửa bút toán đã ghi sổ." | H13 |
| 59 | 01, Theo tình huống | "Không có dòng Ghi sổ mới, không có bút toán đảo." | H13 |
| 60 | 01, Theo tình huống | "Bút toán vẫn Đã ghi sổ." | H13 |
| 61 | 01, Theo tình huống | "FIN-21 không hiện câu báo riêng, không gửi tin." | H13 |
| 62 | 01, Theo tình huống | "Thiếu lý do thì không lưu, FIN-13 hiện 'Chưa nhập Lý do. Hãy nhập Lý do'" | R08 |
| 63 | 01, E1 | "Hệ thống hủy toàn bộ thao tác, dữ liệu không đổi, hiện 'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại'" | E22, R01, R02, R11, R13, R14, R15, R16, R17 |
| 64 | quy-tac.md, Việc nào được ghi nhật ký, Thao tác được ghi | "Mục đó gồm các thao tác làm thay đổi dữ liệu, mỗi lần đăng nhập thành công, mỗi lần đăng xuất, mỗi lần xuất dữ liệu ra tệp, mỗi lần in." | H01, H03, H07, H08 |
| 65 | quy-tac.md, Thao tác được ghi | "Thay đổi trên cấu hình cũng là thao tác làm thay đổi dữ liệu nên được ghi." | H14 |
| 66 | quy-tac.md, Thao tác được ghi | "Thao tác chỉ xem thì không sinh dòng nhật ký, trừ bốn thao tác Hiện, Bị từ chối, Đăng xuất và In." | H01, H08, H10, H12, H24; tải tệp đính kèm đang ghi Xuất: US-07 |
| 67 | quy-tac.md, Xuất dữ liệu ra tệp | "mỗi lần xuất dữ liệu ra tệp sinh một dòng nhật ký Xuất, ghi điều kiện lọc và số dòng đã xuất" | H07, E14 |
| 68 | quy-tac.md, Danh sách, STT 1, 2, 3 | "Thêm một bản ghi."; "Đổi thông tin một bản ghi."; "Xóa một bản ghi còn được phép xóa." | H18, H21 (hồi quy H04 của TC-01 FIN-01) |
| 69 | quy-tac.md, STT 4, 6 | "Ghi sổ một chứng từ."; "Hủy một chứng từ." | H17 |
| 70 | quy-tac.md, STT 8, 9 | "Khóa một kỳ kế toán."; "Mở lại một kỳ kế toán đã khóa (FIN-02, loại đối tượng là Kỳ kế toán)." | H16 |
| 71 | quy-tac.md, STT 10 | "Đổi giá trị một tham số kiểm soát hoặc một lựa chọn của Tổng giám đốc, theo FIN-02." | H14 |
| 72 | quy-tac.md, STT 11 | "Xác nhận đã xử lý một dòng chênh lệch của đối soát số dư, kèm ghi chú xử lý, theo FIN-13." | H15 |
| 73 | quy-tac.md, STT 12 | "Người dùng đăng nhập thành công, kể cả lần đăng nhập bằng mật khẩu tạm." | H03, H04 |
| 74 | quy-tac.md, STT 12 | "Lần tự đăng nhập khi mở Finny trong Lark cũng ghi, theo FIN-04, FIN-01." | FIN-04 (TASK-1404) |
| 75 | quy-tac.md, STT 12 | "Lần đăng nhập bằng mật khẩu tạm và lần đăng nhập lại sau khi đổi mật khẩu là hai dòng." | H04 |
| 76 | quy-tac.md, STT 12 | "Đổi mật khẩu ghi một dòng Sửa trên Tài khoản người dùng, giá trị không chứa mật khẩu" | H04 |
| 77 | quy-tac.md, STT 13 | "Xuất dữ liệu ra tệp." (Giá trị trước: "Trống"; Giá trị sau: "Điều kiện lọc, số dòng đã xuất") | H07, H18 |
| 78 | quy-tac.md, STT 14 | "Bảng bị xóa, số dòng đã xóa, khoảng thời gian của các dòng đó. Với nhật ký truy cập thêm số thứ tự và mã kiểm tra của dòng cuối cùng bị xóa" | H09; phần còn lại: US-13 |
| 79 | quy-tac.md, STT 15 | "người có quyền bấm 'Hiện' số đầy đủ của dữ liệu cá nhân trên hồ sơ nhân viên." | H24 |
| 80 | quy-tac.md, STT 15 | "tải tệp Excel gốc của lượt nhập đối tác." | FIN-03, chưa có code |
| 81 | quy-tac.md, STT 16 | "Thiếu quyền gồm cả mở thẳng đường dẫn màn hình, bản ghi, tệp." (Giá trị sau: "Đường dẫn, việc bị từ chối, lý do") | H10, R06; tệp: US-07 |
| 82 | quy-tac.md, STT 17 | "Đội phát triển khôi phục từ bản sao lưu" | US-13 |
| 83 | quy-tac.md, STT 18 | "Người giữ vai trò Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào khóa khẩn tài khoản của một quản trị viên, theo FIN-01." | Hồi quy test e2e của FIN-01 US-06 |
| 84 | quy-tac.md, STT 19 | "Mỗi lần khóa một dòng, người làm là Hệ thống" (Giá trị sau: "Email, địa chỉ IP, thời điểm hết khóa") | H05, H06 |
| 85 | quy-tac.md, STT 23 | "Lý do bắt buộc." | H13, R08 |
| 86 | quy-tac.md, STT 24 | "Người dùng bấm 'Đăng xuất' ở FIN-01." | H01, E07 |
| 87 | quy-tac.md, STT 24 | "Dòng Dùng chung, không có bản ghi bị tác động, không vào báo cáo ngoại lệ hằng tháng." | H01; báo cáo ngoại lệ: US-14 |
| 88 | quy-tac.md, STT 25 | "In hoặc tải bản để in một chứng từ, sổ, báo cáo." (Giá trị sau: "Tên bản in, điều kiện lọc") | H08; báo cáo ngoại lệ: US-15 |
| 89 | quy-tac.md, sau bảng | "Việc chưa có thao tác riêng trong danh sách thì ghi bằng thao tác Thêm, Sửa hoặc Xóa trên bản ghi bị đổi." | H23; yêu cầu đổi mã giữ ghi Duyệt: plan.md, quyết định 5 |
| 90 | quy-tac.md, sau bảng | "Sửa bút toán đã ghi sổ, đổi chính sách và xác nhận chênh lệch đã có thao tác riêng ở dòng 23, 10, 11, nên không ghi bằng Sửa" | H13, H14, H15 |
| 91 | quy-tac.md, Nội dung của một dòng, Mỗi bản ghi một dòng | "Một lần thao tác tác động nhiều bản ghi thì sinh nhiều dòng. Các dòng này mang cùng một mã truy vết." | H19 |
| 92 | quy-tac.md, Lưu cùng thao tác | "Thao tác không thành công thì không có dòng nhật ký." | R07, R08 |
| 93 | quy-tac.md, Lưu cùng thao tác | "Không ghi được dòng nhật ký thì thao tác cũng không được thực hiện." | R01, R11 |
| 94 | quy-tac.md, Thông tin của dòng | "Bắt buộc: số thứ tự, thời điểm xảy ra, thao tác, loại đối tượng bị tác động, mã kiểm tra dòng, nguồn" | H01, R09 |
| 95 | quy-tac.md, Thông tin của dòng | "phân hệ và bản ghi bị tác động: trống khi đăng nhập." | H03 |
| 96 | quy-tac.md, Loại đối tượng của dòng không gắn bản ghi | "Đăng nhập, Đăng xuất, Khóa tạm: 'Tài khoản người dùng'. Xuất, In: 'Màn hình' kèm tên màn hình hoặc tên báo cáo được xuất, in. Xóa theo hạn lưu: loại dữ liệu bị xóa." | H01, H03, H05, H07, H08, H09 |
| 97 | quy-tac.md, Giá trị trước và giá trị sau | "Thêm: chỉ có giá trị sau."; "Xóa: chỉ có giá trị trước." | H18 |
| 98 | quy-tac.md, Giá trị trước và giá trị sau | "Đăng nhập: không có giá trị trước, giá trị sau, không có bản ghi bị tác động." | H03, H18 |
| 99 | quy-tac.md, Giá trị trước và giá trị sau | "Tên trong giá trị trước, giá trị sau giữ đúng tên lúc ghi." | US-02, US-04 (hiển thị); hồi quy lịch sử vai trò |
| 100 | quy-tac.md, Pháp nhân của dòng | "Riêng khi sửa dòng thiết lập theo pháp nhân trên đối tác (theo FIN-03), đó là dữ liệu của một pháp nhân, nên dòng nhật ký ghi pháp nhân đó." | H21 |
| 101 | quy-tac.md, Người thao tác | "Thao tác do hệ thống tự chạy không có người thao tác, màn hình hiện 'Hệ thống'." | H20; màn hình: US-02 |
| 102 | quy-tac.md, Người chạy lệnh dựng sẵn hoặc khôi phục sao lưu | "Dòng do lệnh quản trị dựng sẵn ở FIN-01 hoặc Khôi phục sao lưu ghi thêm họ tên người chạy, số và ngày văn bản" | H22 |
| 103 | quy-tac.md, Bản ghi bị tác động | "Loại đối tượng bị tác động phải là một loại dữ liệu có thật trong Finny." | E17, R09 |
| 104 | quy-tac.md, Bản ghi bị tác động | "Khi ghi, hệ thống kiểm tra bản ghi bị tác động có tồn tại." | Không có case: không thêm bước kiểm tra, plan.md, quyết định 6 (chủ dự án duyệt 30/12/2026) |
| 105 | quy-tac.md, Bản ghi bị tác động | "Dòng Đăng nhập và dòng Bị từ chối không cần bản ghi bị tác động." | H03, H10 |
| 106 | quy-tac.md, Bản ghi bị tác động | "Khi một bản ghi bị xóa, các dòng nhật ký của nó vẫn giữ nguyên. Dòng nhật ký Xóa giữ toàn bộ giá trị trước khi xóa." | Hồi quy H08 của TC-01 FIN-01 |
| 107 | quy-tac.md, Không ghi mật khẩu | "Giá trị trước và giá trị sau không bao giờ chứa mật khẩu, mã phiên đăng nhập hay thông tin xác thực của kết nối." | H04, E20 |
| 108 | quy-tac.md, Không sửa, không xóa | "Quy tắc này áp dụng cho tất cả những người, kể cả người giữ vai trò Quản trị, Kế toán trưởng hay Tổng giám đốc." | R20 |
| 109 | quy-tac.md, Số bị che | "Người có quyền vẫn thấy các số sau ở dạng che, chỉ hiện 4 chữ số cuối." | H25, H27 |
| 110 | quy-tac.md, Số bị che | "Số của nhân viên: số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương." | H25 |
| 111 | quy-tac.md, Số bị che | "Số của đối tác loại Cá nhân: số giấy tờ (kể cả số giấy tờ khác), mã số thuế, số tài khoản ngân hàng, theo FIN-03." | H25, E19, E21 |
| 112 | quy-tac.md, Số bị che | "Số tài khoản của nguồn tiền ngân hàng, theo FIN-02." | H25, H26, E18 |
| 113 | quy-tac.md, Số bị che | "Việc che áp dụng cả trên màn hình, ở phần Lịch sử thay đổi và trong tệp xuất." | H28; màn Nhật ký: US-02; tệp xuất: US-03 |
| 114 | quy-tac.md, Số bị che | "Khi ghi dòng, hệ thống lưu các số này ở dạng che (chỉ 4 chữ số cuối) trong giá trị trước và giá trị sau, như FIN-01, FIN-02 và FIN-03." | H26: lưu mã hóa thay cho lưu dạng che, plan.md, quyết định 1 (chủ dự án duyệt 30/12/2026) |
| 115 | quy-tac.md, Số bị che | "Hệ thống che cả khi người đổi có quyền thấy đủ số." | H27 |
| 116 | quy-tac.md, Số bị che | "Ví dụ: số tài khoản nguồn tiền đổi từ 0011009876543 sang 0011001234567, nhật ký ghi '*********6543' và '*********4567'." | H25, H26 |
| 117 | quy-tac.md, Số bị che | "Nhật ký không có nút 'Hiện' với bất kỳ ai." | H27; màn hình: US-02 |
| 118 | quy-tac.md, Nhật ký của bút toán, Hủy bút toán | "Giá trị trước là trạng thái lúc hủy. Giá trị sau là Đã hủy, kèm lý do (bắt buộc)." | H17 |
| 119 | quy-tac.md, Nhật ký của bút toán, Đổi chính sách | "Mức kiểm soát lập tay chọn lúc thêm tài khoản nằm trong dòng Thêm của tài khoản, không sinh dòng Đổi chính sách." | Hồi quy test e2e của FIN-02 US-01 |
| 120 | quy-tac.md, Nhật ký của bút toán, Xác nhận chênh lệch | "Giá trị trước là Chưa xử lý. Giá trị sau là Đã xử lý, kèm ghi chú xử lý." | H15 |
| 121 | 00-tong-quan.md, Yêu cầu chung, dòng 6 | "Dòng nhật ký được ghi trong cùng giao dịch với thao tác" | H01, R01, R11 |

## Test case

### Đăng xuất

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | STT 24; bảng dòng 2, 6, 7 | [e2e] Người dùng U đang đăng nhập, bấm "Đăng xuất" | Phiên kết thúc. Thêm đúng 1 dòng: thao tác Đăng xuất, loại đối tượng Tài khoản người dùng, pháp nhân trống, bản ghi trống, phân hệ trống, giá trị trước và sau trống, pháp nhân liên quan trống, người thao tác U, có IP, thiết bị, mã truy vết, nguồn Người dùng thao tác; số thứ tự liền sau dòng trước | PASS |  |
| H02 | UI | [FE, tay] Bấm "Đăng xuất" khi không có biểu mẫu chưa lưu; rồi khi có biểu mẫu đã nhập mà chưa lưu (hồi quy TC-02 FIN-01) | Lần một: về trang Đăng nhập như hiện nay. Lần hai: hỏi trước khi rời như hiện nay; chọn rời thì đăng xuất và có 1 dòng Đăng xuất, chọn ở lại thì không có dòng nào | PASS | artifacts/H02-buoc-2-hoi-truoc-khi-dang-xuat.png |
| E01 | UI | [tay] Đăng xuất thành công từ Hồ sơ của tôi rồi bấm Back của trình duyệt (hồi quy TASK-1341) | Hiện thông báo phiên đăng nhập đã kết thúc như hiện nay, không hiện lại dữ liệu của phiên cũ; không có thêm dòng Đăng xuất | PASS | artifacts/E01-buoc-2-back-sau-dang-xuat.png |
| E02 | Quyền | [e2e] Pháp nhân đang làm việc của U vừa Ngừng hoạt động; U bấm "Đăng xuất" | Đăng xuất được; 1 dòng Đăng xuất, pháp nhân trống | PASS |  |
| E03 | Quyền | [e2e] U đổi pháp nhân đang làm việc ở tab khác rồi bấm "Đăng xuất" ở tab cũ (`x-company-id` lệch) | Đăng xuất được, không bị chặn bằng câu đổi pháp nhân; 1 dòng Đăng xuất | PASS |  |
| E04 | Quyền | [e2e] Vai trò của U đổi giữa phiên mà phiên còn hoạt động; U bấm "Đăng xuất" | 1 dòng Đăng xuất, người thao tác U | PASS |  |
| E05 | Quyền | [e2e] Quản trị viên giữ thêm vai trò Quản lý ở Mindra bấm "Đăng xuất" | 1 dòng Đăng xuất, pháp nhân trống, pháp nhân liên quan trống | PASS |  |
| E06 | STT 24; Yêu cầu chung dòng 9 | [e2e] Cùng một phiên mở ở hai tab; bấm "Đăng xuất" ở cả hai gần như cùng lúc | Đúng 1 dòng Đăng xuất. Lần thứ hai không ghi dòng nào và không báo lỗi lạ | PASS |  |
| E07 | STT 24 ("Người dùng bấm 'Đăng xuất'") | [e2e] Phiên kết thúc vì lý do khác: hết hạn, đổi mật khẩu, bị kết thúc từ Hồ sơ của tôi ở thiết bị khác, mã làm mới bị dùng lại | Không có dòng Đăng xuất nào; các dòng đang có của từng việc giữ như cũ | PASS |  |
| E08 | STT 24 | [e2e] Người dùng chưa có pháp nhân đang làm việc (chỉ vào được Hồ sơ của tôi) bấm "Đăng xuất" | 1 dòng Đăng xuất, pháp nhân trống | PASS |  |
| E09 | Bước 6; Yêu cầu chung dòng 6 | [e2e] 20 phiên của 20 người bấm "Đăng xuất" cùng lúc, trong khi một lệnh ghi sổ đang chạy | Đủ 20 dòng Đăng xuất và các dòng của lệnh ghi sổ; số thứ tự liền nhau, không trùng, không bỏ số; chuỗi mã kiểm tra khớp; không lần đăng xuất nào quá thời gian chờ của request | PASS |  |
| E10 | Bảng dòng 12 | [e2e] Một request ghi dòng Đăng xuất | Mã truy vết của dòng là mã của request, dài không quá 64 ký tự | PASS |  |
| E11 | Quyền | [e2e, tay] Cùng một người mở hai tab; đăng xuất ở tab A; ở tab B bấm Lưu một biểu mẫu đang mở | Lệnh lưu bị từ chối vì phiên đã kết thúc, dữ liệu không đổi, tab B về trang Đăng nhập; chỉ có 1 dòng Đăng xuất, không có dòng Sửa | PASS | artifacts/E11-buoc-3-luu-o-tab-kia-sau-dang-xuat.png |
| E12 | UI | [FE, tay] Mất kết nối đúng lúc bấm "Đăng xuất"; có kết nối lại thì bấm lần nữa | Lần mất kết nối giữ hành vi đang có của FIN-01 và không có dòng nào; lần bấm lại ghi không quá 1 dòng Đăng xuất cho phiên đó | PASS | artifacts/E12-buoc-2-mat-ket-noi-luc-dang-xuat.png |
| E13 | Bảng dòng 11 | [e2e] Gọi đăng xuất với tiêu đề trình duyệt dài 2.000 ký tự; rồi với một phiên khác không gửi tiêu đề trình duyệt | Cả hai lần đều ghi 1 dòng Đăng xuất; lần đầu lưu đủ chuỗi, lần sau trường trình duyệt, thiết bị trống | PASS |  |
| R01 | E1; QT-03 | [e2e] Bấm "Đăng xuất"; lần ghi dòng nhật ký bị làm hỏng (test chặn câu lệnh ghi) | Trả 500 mã `AUDIT_LOG_WRITE_FAILED`; phiên chưa kết thúc, còn dùng được; không có dòng Đăng xuất | PASS |  |
| R02 | UI | [FE, tay] Bấm "Đăng xuất", máy chủ trả mã `AUDIT_LOG_WRITE_FAILED` | Người dùng vẫn ở màn đang mở, vẫn đăng nhập, thấy câu E1; bấm "Đăng xuất" lần nữa được. | PASS | artifacts/R02-buoc-2-dang-xuat-gap-E1.png |
| R03 | Quyền | [e2e] Gọi `POST /auth/logout` không kèm phiên, hoặc kèm phiên đã kết thúc | 401; không có dòng Đăng xuất, không có dòng Bị từ chối | PASS |  |
| R04 | Quyền | [e2e] U bị khóa hoặc đã nghỉ việc nên các phiên đã bị kết thúc; tab cũ bấm "Đăng xuất" | Về trang Đăng nhập; không có dòng Đăng xuất; dòng của việc khóa giữ như cũ | PASS |  |
| R05 | Quyền | [e2e] Người dùng U gọi đăng xuất, tự thêm vào body mã phiên và mã người dùng của người V đang đăng nhập | Chỉ phiên của U kết thúc; phiên của V còn hoạt động; dòng Đăng xuất có người thao tác U; không có dòng nào mang tên V | PASS |  |

### Đăng nhập và khóa tạm

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H03 | STT 12; bảng dòng 6 | [e2e] U đăng nhập bằng email và mật khẩu đúng | Thêm đúng 1 dòng Đăng nhập, loại đối tượng Tài khoản người dùng (không còn Phiên đăng nhập); pháp nhân, phân hệ, bản ghi, giá trị trước và sau đều trống | PASS |  |
| H04 | STT 12 | [e2e] U đăng nhập bằng mật khẩu tạm, đổi mật khẩu, đăng nhập lại (hồi quy) | 2 dòng Đăng nhập và 1 dòng Sửa trên Tài khoản người dùng; giá trị của dòng Sửa không có mật khẩu | PENDING |  |
| H05 | STT 19; bảng dòng 6 | [e2e] Nhập sai mật khẩu 5 lần liên tiếp cho một email từ một IP (hồi quy) | 1 dòng Khóa tạm, loại đối tượng Tài khoản người dùng, pháp nhân trống, người thao tác trống, giá trị trước trống, giá trị sau có email, địa chỉ IP, thời điểm hết khóa | PASS |  |
| H06 | Bảng dòng 13 | [e2e] Dòng Khóa tạm ở H05, do hệ thống ghi trong lần thao tác của người dùng | Người thao tác trống; nguồn Người dùng thao tác; có IP của người gõ | PASS |  |

### Xuất, in và xóa theo hạn lưu

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H07 | STT 13; A7; bảng dòng 6; QT-41 | [e2e] Lần lượt bấm Xuất ở danh mục tài khoản, bảng tra tài khoản MISA cũ, danh bạ đối tác, sổ chi tiết tài khoản, mỗi nơi có đặt điều kiện lọc | Mỗi lần 1 dòng Xuất: loại đối tượng Màn hình, giá trị sau có tên màn hình, điều kiện lọc đã đặt và số dòng đã xuất; giá trị trước trống; bản ghi trống | PASS |  |
| H08 | STT 25; bảng dòng 6 | [e2e] Ở Rà soát quyền, đặt bộ lọc rồi bấm "In" | 1 dòng In (không phải Xuất): loại đối tượng Màn hình, giá trị sau có tên bản in và điều kiện lọc; giá trị trước trống | PASS |  |
| H09 | STT 14; bảng dòng 6 | [e2e] Việc xóa theo hạn lưu chạy khi có dòng nhật ký, lần đăng nhập và phiên đã hết hạn lưu | Dòng của nhật ký: Xóa theo hạn lưu, loại đối tượng Nhật ký truy cập; giá trị sau có bảng bị xóa, số dòng, khoảng thời gian, số thứ tự và mã kiểm tra của dòng cuối bị xóa. Dòng của lần đăng nhập và của phiên mang loại đối tượng của chính dữ liệu đó. Cả ba: người thao tác trống, nguồn Việc chạy theo lịch | PASS |  |
| E14 | STT 13 | [e2e] Xuất danh mục tài khoản khi điều kiện lọc không ra dòng nào | Vẫn có 1 dòng Xuất, số dòng đã xuất là 0 | PASS |  |

### Bị từ chối và việc không qua kiểm tra nghiệp vụ

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H10 | STT 16; bảng dòng 2, 6 | [e2e] Người thiếu quyền Xem mở thẳng đường dẫn một màn hình (hồi quy H09 của TC-01 FIN-01) | 1 dòng Bị từ chối: loại đối tượng Màn hình, pháp nhân là pháp nhân đang làm việc, giá trị sau có đường dẫn, việc bị từ chối, lý do; dữ liệu không đổi | PASS |  |
| H11 | A1; bảng dòng 2, 6 | [e2e] Quản trị viên tự gán vai trò Kế toán cho mình ở Mindra trong lúc đang làm việc ở Hoàn Long | Bị khóa cứng chặn. 1 dòng Bị từ chối: loại đối tượng là loại của bản ghi bị chặn, pháp nhân là Mindra; không có dòng Thêm | PASS |  |
| H12 | Quyền | [FE, e2e] Người thiếu quyền chỉ đi theo menu và nút đang hiện (hồi quy) | Không sinh dòng Bị từ chối nào | PASS |  |
| E15 | Quyền | [e2e] Người không làm việc ở pháp nhân nào bị từ chối một việc (hồi quy) | Dòng Bị từ chối có pháp nhân trống và pháp nhân liên quan như hiện nay | PASS |  |
| R06 | Quyền | [e2e] Người thiếu quyền gửi thẳng một lệnh ghi tới route cần quyền (hồi quy TC-03 FIN-01) | 403; đúng 1 dòng Bị từ chối; dữ liệu không đổi | PASS |  |
| R07 | A1; QT-03 | [e2e] Lưu một đối tác thiếu ô bắt buộc | Phân hệ từ chối bằng câu báo của nó; không có dòng nhật ký nào, kể cả Bị từ chối | PASS |  |

### Bút toán, kỳ kế toán, chính sách và chênh lệch

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H13 | A5; STT 23; Quy tắc theo tình huống | [e2e] Người có quyền sửa thẳng số tiền một bút toán đã ghi sổ ở kỳ chưa khóa, có nhập lý do | Thêm đúng 1 dòng Sửa bút toán đã ghi sổ trên bút toán: giá trị trước là bản chụp trước khi sửa, giá trị sau là bản chụp sau khi sửa kèm lý do. Không có dòng Ghi sổ mới, không có dòng Sửa, không có bút toán đảo. Bút toán vẫn Đã ghi sổ | PASS |  |
| H14 | A5; STT 10 | [e2e] (a) Đổi tham số kiểm soát Hạn khóa kỳ. (b) Đổi một lựa chọn chính sách của năm tài chính | Mỗi lần 1 dòng Đổi chính sách trên lựa chọn bị đổi, có giá trị trước và giá trị sau; không có dòng Sửa | PASS |  |
| H15 | A5; STT 11 | [e2e] (a) Xác nhận đã xử lý một dòng chênh lệch kèm ghi chú. (b) Bấm Tính lại số dư từ sổ | (a) 1 dòng Xác nhận chênh lệch trên dòng chênh lệch, trước Chưa xử lý, sau Đã xử lý kèm ghi chú. (b) 1 dòng Xác nhận chênh lệch trên lượt đối soát loại Tính lại. Không có dòng Sửa | PASS |  |
| H16 | A4; STT 8, 9 | [e2e] Khóa một kỳ rồi mở lại kỳ đó | 1 dòng Khóa kỳ và 1 dòng Mở lại, loại đối tượng Kỳ kế toán, đều có giá trị trước và sau | PASS |  |
| H17 | A3; STT 4, 6 | [e2e] Ghi sổ một bút toán rồi hủy bút toán đó, có lý do | 1 dòng Ghi sổ và 1 dòng Hủy trên chính bút toán; dòng Hủy có trạng thái lúc hủy ở giá trị trước, Đã hủy kèm lý do ở giá trị sau; dòng Thêm và dòng Ghi sổ trước đó giữ nguyên | PASS |  |
| R08 | Quy tắc theo tình huống | [e2e] Sửa thẳng bút toán đã ghi sổ, để trống Lý do | Không lưu; hiện câu MSG-CHUNG-14 của ô Lý do; không có dòng nhật ký | PENDING |  |

### Nội dung chung của một dòng nhật ký

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H18 | Danh sách thao tác, cột Giá trị trước, Giá trị sau; QT-05 | [unit] Gọi hàm định hình giá trị cho từng thao tác trong 20 dòng của Danh sách, nơi gọi đưa cả giá trị trước và sau | Thêm, Đăng nhập, Xuất, Xóa theo hạn lưu, Hiện, Bị từ chối, Khôi phục sao lưu, Khóa tạm, Đăng xuất, In: giá trị trước trống. Xóa, Đăng nhập, Đăng xuất: giá trị sau trống. Các thao tác còn lại giữ cả hai | PASS |  |
| H19 | A2; QT-02 | [e2e] Gộp hai đối tác (hồi quy) | Mỗi bản ghi bị tác động một dòng; các dòng cùng mã truy vết, số thứ tự liền nhau | PASS |  |
| H20 | A9; bảng dòng 3, 10, 11, 13 | [e2e] Đối soát số dư hằng đêm tự chạy và ghi nhật ký (hồi quy) | Dòng không có người thao tác, địa chỉ IP, trình duyệt và thiết bị; nguồn Việc chạy theo lịch | PASS |  |
| H21 | A10; QT-07 | [e2e] (a) Sửa tên một đối tác. (b) Sửa dòng thiết lập theo pháp nhân Hoàn Long của đối tác đó | (a) Dòng Sửa có pháp nhân trống. (b) Dòng Sửa có pháp nhân Hoàn Long | PASS |  |
| H22 | Bảng dòng 3a, 13; QT-08 b | [e2e] Chạy lệnh quản trị dựng sẵn mở khóa theo văn bản, có họ tên người chạy, số và ngày văn bản (hồi quy) | Dòng có người thao tác trống, trường người chạy lệnh ghi họ tên, số và ngày văn bản; nguồn Lệnh quản trị dựng sẵn | PASS |  |
| H23 | A8 | [e2e] Kế toán gửi một thay đổi phải chờ Tổng giám đốc xác nhận; Tổng giám đốc xác nhận (hồi quy FIN-02) | Lúc gửi: 1 dòng Thêm trên yêu cầu xác nhận, bản ghi đích chưa đổi và chưa có dòng. Lúc xác nhận: 2 dòng cùng mã truy vết, dòng Sửa trên yêu cầu và dòng của thay đổi trên bản ghi đích | PASS |  |
| H24 | STT 15 | [e2e] Người có quyền bấm "Hiện" số CCCD trên hồ sơ nhân viên (hồi quy) | 1 dòng Hiện, giá trị trước trống, giá trị sau có tên trường đã hiện, không có số | PASS |  |
| E16 | QT-06 | [e2e] Database có dòng Đăng nhập loại đối tượng Phiên đăng nhập và dòng in ghi bằng Xuất của bản trước; ghi thêm dòng của bản này rồi tính lại chuỗi mã kiểm tra từ dòng đầu | Chuỗi khớp qua ranh giới hai bản; dòng cũ không đổi | PASS |  |
| E17 | Bảng dòng 4, 5, 6 | [unit] Duyệt mọi giá trị của danh sách thao tác, loại đối tượng, phân hệ, tên màn hình trong `@finny/shared` | Thao tác không quá 50 ký tự, loại đối tượng không quá 63, phân hệ không quá 20; không giá trị nào trùng nhau | PASS |  |
| R09 | Bảng dòng 4, 6; QT-09 | [e2e] Trong một lần lưu: ghi dữ liệu rồi ghi nhật ký với thao tác hoặc loại đối tượng ngoài danh sách (hồi quy R01, R04 của TC-01 FIN-01) | Hàm ghi báo lỗi; cả lần lưu bị hủy | PASS |  |

### Số bị che và dữ liệu bí mật

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H25 | Bước 4; dòng Số bị che | [unit, e2e] Đọc qua hàm đọc dùng chung ba dòng: sửa số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương của một hồ sơ nhân viên; sửa số giấy tờ, số giấy tờ khác, mã số thuế, số tài khoản ngân hàng của một đối tác Cá nhân; đổi số tài khoản của một nguồn tiền ngân hàng | Mọi số ở giá trị trước và giá trị sau chỉ còn 4 chữ số cuối; các trường khác giữ nguyên | PASS |  |
| H26 | Dòng Số bị che; DEC-002 | [e2e] Đổi số tài khoản một nguồn tiền từ 0011009876543 sang 0011001234567, rồi đọc thẳng bảng `audit_logs` | Dòng Sửa mới không chứa hai số trên ở dạng đọc được; giải mã bằng khóa của hệ thống ra đúng hai số | PASS |  |
| H27 | Quyền | [unit] Kế toán trưởng có quyền bấm "Hiện" ở hồ sơ nhân viên; đọc dòng Sửa hồ sơ đó qua hàm đọc | Vẫn chỉ 4 chữ số cuối; hàm đọc không có tham số nào cho ra số đủ | PASS |  |
| H28 | Quyền | [e2e, FE] Mở Lịch sử thay đổi của một hồ sơ nhân viên và của một người dùng sau khi đổi nơi đặt đoạn che (hồi quy TASK-1358, TASK-1384) | Các mốc và giá trị che giống trước khi đổi | PASS |  |
| E18 | Dòng Số bị che | [unit] Dòng Sửa nguồn tiền của bản trước có số tài khoản dạng rõ; đọc qua hàm đọc dùng chung | Chỉ còn 4 chữ số cuối; không báo lỗi giải mã | PASS |  |
| E19 | Dòng Số bị che | [unit] Giá trị là: số dài đúng 4 ký tự; số ngắn hơn 4 ký tự; null; mảng số giấy tờ khác có 2 phần tử; số nằm lồng trong nội dung của một yêu cầu xác nhận | Số dài 4 ký tự trở xuống hiện theo quy tắc che đang dùng ở FIN-01, không lộ thêm ký tự nào so với màn hình gốc; null giữ null; từng phần tử của mảng được che; số lồng bên trong được che | PASS |  |
| E20 | Bước 4; QT-34 | [unit, e2e] Giá trị trước, sau có mật khẩu, mã phiên, mã làm mới, và thông tin xác thực của kết nối (khóa bí mật, khóa API), ở cấp ngoài và lồng bên trong (hồi quy E03 của TC-01 FIN-01, thêm thông tin xác thực) | Dòng lưu không còn trường nào trong số đó; trường khác giữ nguyên | PASS |  |
| E21 | Dòng Số bị che ("Số của đối tác loại Cá nhân") | [e2e] Sửa mã số thuế của một đối tác Tổ chức và của một đối tác Cá nhân, đọc qua hàm đọc | Tổ chức: mã số thuế hiện đủ. Cá nhân: chỉ còn 4 chữ số cuối | PASS |  |
| R10 | Dòng Số bị che | [unit] Giá trị mã hóa của một số cá nhân bị hỏng (sửa một ký tự ở database thử); đọc qua hàm đọc | Hàm không trả số sai và không trả bản mã; trường đó hiện là không đọc được, các trường khác vẫn đọc ra | PASS |  |

### Không ghi được dòng nhật ký

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| E22 | Responsive | [tay] Trên Chrome ở 375, 768, 1440, tiếng Việt và tiếng Anh: làm cho lần lưu ở biểu mẫu Sửa đối tác trả mã `AUDIT_LOG_WRITE_FAILED` | Câu E1 hiện đủ, không bị cắt, không tràn khỏi khung; nút Lưu vẫn bấm được. Ảnh chụp ở sáu tổ hợp | PASS | artifacts/E22-buoc-2-cau-E1-vi-1440.png, artifacts/E22-buoc-2-cau-E1-vi-768.png, artifacts/E22-buoc-2-cau-E1-vi-375.png, artifacts/E22-buoc-2-cau-E1-en-1440.png, artifacts/E22-buoc-2-cau-E1-en-768.png, artifacts/E22-buoc-2-cau-E1-en-375.png |
| R11 | E1; QT-03 | [e2e] Lần ghi dòng nhật ký bị làm hỏng khi: sửa một tài khoản kế toán (FIN-02); sửa một đối tác (FIN-03); lưu một bút toán nháp (FIN-13) | Cả ba: trả 500 mã `AUDIT_LOG_WRITE_FAILED`; bản ghi trong database không đổi; không có dòng nhật ký mới; không có tin nào vào hàng chờ gửi | PASS |  |
| R12 | E1 | [e2e, FE] Lỗi 500 không do nhật ký khi lưu (hồi quy R07 của TC-01 FIN-01) | Trả mã `INTERNAL_ERROR`; màn hình hiện câu lỗi chung, không hiện câu E1 | PASS |  |
| R13 | UI | [FE] Hộp Sửa người dùng (FIN-01) nhận mã `AUDIT_LOG_WRITE_FAILED` khi lưu (hồi quy H11 của TC-01 FIN-01) | Hộp vẫn mở, giữ dữ liệu đã nhập, hiện câu báo E1 | PASS |  |
| R14 | UI | [FE] Biểu mẫu Sửa tài khoản kế toán (FIN-02) nhận mã đó khi lưu | Biểu mẫu vẫn mở, giữ dữ liệu đã nhập, hiện đúng câu E1; bấm Lưu lại được | PASS |  |
| R15 | UI | [FE] Biểu mẫu Sửa đối tác (FIN-03) nhận mã đó khi lưu | Như R14 | PASS |  |
| R16 | UI | [FE] Biểu mẫu bút toán (FIN-13) nhận mã đó khi bấm Lưu nháp và khi bấm Ghi sổ | Như R14; bút toán không đổi trạng thái trên màn hình | PASS |  |
| R17 | UI | [FE] Lặp lại R15 với ngôn ngữ tiếng Anh | Hiện câu báo E1 bằng tiếng Anh | PASS |  |

### Không sửa, không xóa dòng nhật ký

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| R18 | Quy tắc Luôn đúng; QT-06 | [e2e] Gửi thẳng lệnh UPDATE, DELETE, TRUNCATE vào `audit_logs` (hồi quy R02, R03, R06 của TC-01 FIN-01) | Database từ chối cả ba; dòng giữ nguyên | PASS |  |
| R19 | Quy tắc Luôn đúng; QT-06 | [e2e] Người đã đăng nhập gửi thẳng PUT, PATCH, DELETE tới đường dẫn của một dòng nhật ký | Máy chủ từ chối (không có route nào nhận); dòng giữ nguyên; số dòng nhật ký không giảm | PASS |  |
| R20 | Quyền | [e2e] Lặp lại R19 với Quản trị viên, Kế toán trưởng, Tổng giám đốc | Cả ba bị từ chối; dòng giữ nguyên | PASS |  |

### Ảnh hưởng tới phần khác

Case đi xuyên sang story hoặc phân hệ khác, lấy từ Bảng ảnh hưởng và mục Case liên story đề xuất của plan.md. Case phụ thuộc màn hình của story chưa có code để PENDING và chạy ở `/release` của story đó.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H29 | Liên story | [e2e] FIN-01, báo cáo hằng tháng: Tổng giám đốc Hoàn Long đăng nhập rồi đăng xuất trong tháng; chạy việc lập báo cáo của ngày 01 tháng sau | Báo cáo của mọi pháp nhân không có dòng nào về đăng nhập hay đăng xuất | PASS | |
| H30 | Liên story | [FE] FIN-02 US-05: hộp Khóa kỳ, hộp Mở lại kỳ và Kiểm tra sổ nhận mã `AUDIT_LOG_WRITE_FAILED`; rồi nhận một lỗi 500 khác | Mã đó: hiện câu báo E1. Lỗi 500 khác: giữ câu riêng của Khóa kỳ, Mở lại kỳ như trước | PASS | |
| H31 | Liên story | [FE] FIN-13: ghi sổ, hủy bút toán, sửa bút toán đã ghi sổ và ghi sổ lần nhập lương nhận mã `AUDIT_LOG_WRITE_FAILED`; rồi nhận một lỗi 500 khác | Mã đó: hiện câu báo E1. Lỗi 500 khác: giữ câu riêng của từng việc như trước | PASS | |
| H32 | Liên story | [e2e] FIN-02 US-03, US-11: Kế toán trưởng gửi yêu cầu thêm nguồn tiền ngân hàng có số tài khoản 0071000123456 | Dòng Thêm trên nguồn tiền và dòng Thêm trên yêu cầu xác nhận đều không chứa số đó ở dạng đọc được | PASS | |
| E23 | Liên story | [e2e] US-13: việc xóa theo hạn lưu xóa các dòng nhật ký cũ rồi tính lại chuỗi từ dòng còn lại | Dòng Xóa theo hạn lưu mang loại đối tượng Nhật ký truy cập; chuỗi tính từ mã kiểm tra của dòng cuối bị xóa vẫn khớp | PASS | |
| E24 | Liên story | [tay] US-02: màn Nhật ký có dòng Đăng nhập của bản trước (Phiên đăng nhập) và của bản này | Cả hai hiện "Tài khoản người dùng"; ô lọc Loại đối tượng chọn "Tài khoản người dùng" ra cả hai | PENDING | |
| E25 | Liên story | [tay] US-02, US-03: dòng in rà soát quyền của bản trước (Xuất) và của bản này (In); dòng Xuất của bản trước mang loại bản ghi | Đều hiện "Màn hình" kèm tên màn hình trên màn Nhật ký và trong tệp xuất | PENDING | |
| E26 | Liên story | [tay] US-02, US-03, US-04: dòng Sửa nguồn tiền của bản trước (số dạng rõ) và của bản này (mã hóa) | Chi tiết dòng, Lịch sử thay đổi và tệp xuất chỉ hiện 4 chữ số cuối | PENDING | |
| E27 | Liên story | [tay] US-02: ô lọc Thao tác và dòng Đăng xuất | Ô lọc có Đăng xuất; dòng hiện Pháp nhân "Dùng chung", Bản ghi bị tác động trống | PENDING | |
| E28 | Liên story | [e2e] US-14: lập báo cáo ngoại lệ của tháng có dòng Đăng xuất | Dòng Đăng xuất không vào báo cáo ngoại lệ | PENDING | |
| E29 | Liên story | [e2e] US-07: tải một tệp đính kèm của bút toán | Số dòng nhật ký theo quyết định của US-07 (hiện đang ghi một dòng Xuất, đặc tả mới không nêu) | PENDING | |
| E30 | Liên story | [e2e] FIN-01, FIN-02, FIN-03, FIN-13: chạy lại các test e2e đếm dòng Xuất, In, Đăng nhập của rà soát quyền, danh mục tài khoản, bảng tra MISA, đối tác, sổ | Mọi test qua với loại đối tượng mới; không test nào còn đúng một cách vô nghĩa | PASS | |

### Đặc tả v2.51

Case thêm ngày 31/12/2026 theo `finny-tai-lieu-ba/docs/r0-fin-21/01-ghi-nhat-ky.md@764e741` và `quy-tac.md@764e741` (bảng so sánh ở plan.md, mục 12).

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H33 | Bảng dòng 5 | [e2e] Nhập sai mật khẩu 5 lần liên tiếp cho một email từ một IP | Dòng Khóa tạm để trống Phân hệ | PENDING | |
| H34 | Bảng dòng 5 | [e2e] Việc xóa theo hạn lưu chạy khi có dòng nhật ký, lần đăng nhập, phiên và dữ liệu cá nhân của hồ sơ nhân viên đã hết hạn lưu | Mọi dòng Xóa theo hạn lưu để trống Phân hệ, kể cả dòng trên hồ sơ nhân viên | PENDING | |
| H35 | STT 27 | [e2e] Bấm Kiểm tra sổ ở một kỳ đã khóa mà sổ đã bị đổi | Dòng Lệch sổ có giá trị trước trống, giá trị sau có | PENDING | |
| H36 | STT 7, 26, 28 | [unit] Gọi hàm định hình giá trị cho Duyệt, Ghi đảo, Việc chạy hỏng | Duyệt, Ghi đảo: giữ cả giá trị trước và sau. Việc chạy hỏng: giá trị trước trống | PASS | |

## Ảnh chụp

Ảnh chụp trên Chrome (Chromium 2x), dữ liệu là dữ liệu test của bộ mẫu.

- `artifacts/E01-buoc-2-back-sau-dang-xuat.png`: sau khi đăng xuất rồi bấm Back, trang hiện "Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại" (hành vi của TASK-1341 còn nguyên). Ảnh là trang Đăng nhập vì câu báo chỉ hiện ở đó; ô mật khẩu trống.
- `artifacts/E22-buoc-2-cau-E1-vi-375.png` và năm ảnh cùng nhóm: câu E1 trên biểu mẫu Sửa đối tác ở 1440, 768, 375, tiếng Việt và tiếng Anh; câu nằm gọn trong khung, trang không cuộn ngang.

## Ghi chú kết quả

- H04: PENDING. Chưa chạy đủ chuỗi đăng nhập bằng mật khẩu tạm, đổi mật khẩu, đăng nhập lại để đếm 2 dòng Đăng nhập và 1 dòng Sửa; mới có test từng bước ở FIN-01.
- R08: PENDING. Chưa tìm thấy test khẳng định sửa bút toán đã ghi sổ thiếu Lý do thì không có dòng nhật ký.
- H33, H34, H35: PENDING. Đặc tả v2.51 khác code ở PR #270 (plan.md, mục 12, dòng 2 và 3); chờ chủ dự án duyệt sửa code.
- E24 đến E29: PENDING, chờ story khác có code. E24, E27 chờ US-02. E25 chờ US-02, US-03. E26 chờ US-02 và US-03 (chi tiết dòng, tệp xuất), US-04 cùng US-02 (khung lịch sử mở từ màn Nhật ký); Lịch sử thay đổi ngay ở màn nguồn tiền thuộc US-05. E28 chờ US-14. E29 chờ quyết định của US-07.
- E07: mới kiểm phiên hết hạn; phiên bị kết thúc từ thiết bị khác, do đổi mật khẩu hay do mã làm mới bị dùng lại chưa có test riêng. Chỉ đường Đăng xuất ghi dòng này.
- E12: mất kết nối lúc bấm Đăng xuất thì tab về trang Đăng nhập nhưng phiên trên máy chủ còn; mở lại Finny vẫn đang đăng nhập. Đây là hành vi đang có của FIN-01, story không đổi.
- H26: kiểm lúc gửi thêm nguồn tiền. Đổi số tài khoản của nguồn tiền đã xác nhận là ô bị khóa nên chưa có đường để kiểm; phần đổi số kiểm ở test hàm (E18, E19).
- R11: kiểm với thêm mới tài khoản, đối tác, bút toán nháp; chưa kiểm với sửa.
- R14, R16: kiểm ở hàm lấy câu báo của từng màn (bảng dùng chung cho 15 màn FIN-02, hàm của FIN-13); kiểm trên biểu mẫu thật mới có ở Sửa người dùng (R13) và Sửa đối tác (R15, E22).
- Test e2e chạy trên Postgres 16, Redis và trình giả lập kho tệp dựng tại máy chạy (không có Docker); môi trường của dự án dùng Postgres 17.
