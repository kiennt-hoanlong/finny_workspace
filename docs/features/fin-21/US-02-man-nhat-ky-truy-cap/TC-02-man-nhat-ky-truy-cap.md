Last run: PENDING
Last synced: 2026-12-30

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/02-tra-cuu-nhat-ky.md@9fdb4da (FIN-21-UC-02); 01-ghi-nhat-ky.md@9fdb4da, bảng Dữ liệu của một dòng nhật ký; quy-tac.md@9fdb4da; 00-tong-quan.md@9fdb4da, Yêu cầu chung; docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da; docs/r0-fin-01.md@9fdb4da, mục 7.1. BA không vẽ biểu đồ tuần tự cho UC-02: cột Nhánh ghi mã bước, mã A, mã E của use case hoặc mã quy tắc. -->

Tài khoản theo mục 5 của [test-plan.md](../test-plan.md): KTT (Kế toán trưởng ở Hoàn Long và Mindra), Kế toán HL (chỉ Xem), TGĐ HL, Giám đốc MD, Quản lý HL (không ô nào), quản trị viên, người có ô Xuất dữ liệu mà thiếu ô Xem (tạo trước `/release`). HL là Hoàn Long, MD là Mindra.
Dấu ở đầu ô thao tác cho biết tầng kiểm: [e2e] test e2e backend, [FE] test frontend, [Chrome] kiểm trên trình duyệt ở `/release`. Test e2e tự dựng dòng nhật ký và dùng giờ giả 12/01/2027 giờ Việt Nam.
Khung Figma: tệp `7PUbmoUj7hNky7AcbRKt8d`, trang "R0 · FIN-21 v0.3.0" (1665:68141), mục 4.2 (1665:68811) và khung 1665:68151. Theo khung 1667:211141, chi tiết dòng và bảng so sánh nằm ngay dưới danh sách trên cùng trang. Trang này ghi "đã chuyển sang file Finny R0 23/12": `/work` tra lại mã khung ở tệp mới trước khi so.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn Nhật ký (mục menu, địa chỉ mở thẳng, địa chỉ kèm seq); ba route đọc: `GET /audit-logs`, `GET /audit-logs/:seq`, `GET /audit-logs/filter-options` | 3/3 lối vào màn, 3/3 route | H01, H75, E38, H02, H40, H63 |
| Trường nhập: phân vùng | Mười ô lọc; tham số sort, direction, page, limit | 10/10 ô có vùng hợp lệ; vùng sai: trống, sai định dạng, sai kiểu, hoa thường, có dấu, ký tự đại diện, giá trị ngoài danh sách | H18 đến H31, E13, E14, E19, E17, E24, R23, R05 |
| Biên | Khoảng ngày theo giờ Việt Nam (đầu ngày, cuối ngày); Mã truy vết 64 và 65; Bản ghi 100 và 101; Số thứ tự 0, 1 chữ số thừa, 18 và 19 chữ số; trang 50, 51; limit 100, 101 | 12/12 biên | E02, E03, E12, R20, E18, R21, R14, E23, R22, H09, E05, E06 |
| Bảng quyết định | Ô Số thứ tự có số hay không × ô ngày hợp lệ, trống, sai, ngược | 6/6 cột | H30, E21, E22, E25, R06, R08 |
| Bảng quyết định | Xem giá trị trước, sau: có Xem ở phân hệ của dòng hay không × dòng của pháp nhân hay Dùng chung × FIN-01-HR | 6/6 cột; cột Phân hệ trống theo lựa chọn A của issue #135 | H39, R26, R27, R28, R29, R30 |
| Bảng quyết định | Nút "Mở bản ghi": có quyền, thiếu quyền, bản ghi đã xóa, dòng không gắn bản ghi | 4/4 cột; loại đối tượng không có trang riêng là câu hỏi mở | H56, R25, E39, E40 |
| Thực thể có vòng đời | Không có: dòng nhật ký không có trạng thái và không sửa được; story chỉ đọc. Ô cấm duy nhất là sửa, xóa dòng | 1/1 ô cấm | R33, H51 |
| Mốc thời gian | "Hôm nay" và 7 ngày theo giờ Việt Nam; nửa đêm Việt Nam so với UTC; Thời điểm chính xác đến giây | 4/4 | H01, E04, E02, E03, H03 |
| Trạng thái dùng chung, đồng thời | Không có lệnh ghi. Hai lần đọc chồng nhau và dòng mới ghi trong lúc xem | 3/3 | E27, E37, E08, E01 |
| Phụ thuộc bên ngoài | Không có: màn chỉ đọc database của Finny, không gọi email, kho tệp hay API khác | — | — |
| Danh sách | Phân trang 50; rỗng; đúng 50; 51; trang cuối cộng một; thứ tự luôn theo thời gian, mới nhất trước; lọc không ra | 5/5 biên trang, 1/1 thứ tự | H09, E05, R13, H90, R59, H91. Bỏ (BYPASS, không sắp theo cột): H10, H11, H12, H13, H14, H15, H16, H17, E01, R05 |
| Phân quyền: ma trận | 3 route × 9 loại người gọi: chưa đăng nhập, đủ quyền, chỉ Xem, có Xuất thiếu Xem, không ô nào, Quản trị, pháp nhân khác, đã nghỉ việc, mật khẩu tạm | 9/9 cột sau khi gộp | R40, H63, R38, R41, R42, R43, R50, R51 |
| Phân quyền: tầng API | Gọi thẳng từng route; thiếu ô thì 403, không có dữ liệu, đúng một dòng Bị từ chối | 3/3 route | R41, R42, R37, H65 |
| Phân quyền: tầng giao diện | Mục menu ẩn, hiện; chữ xám của quản trị viên; mở thẳng đường dẫn; nút "Mở bản ghi" mờ | 5/5 | H60, H61, H62, R34, R35, R36, R25 |
| Phân quyền: tầng dữ liệu | Dòng của pháp nhân khác ở danh sách, bộ lọc Pháp nhân, Số thứ tự, chi tiết, tiêu đề request | 6/6 | R43, R44, R45, R46, R47, R48, H19, R57. Bỏ (BYPASS): R49 |
| Phân quyền: ca riêng của Finny | Thiếu ô Xem (có ô Xuất); pháp nhân ngừng hoạt động; người đã nghỉ việc; vai trò đổi giữa phiên; ô quyền bị tắt khi đang xem. `x-company-id` lệch (409) và `@ConfirmPassword()` không áp dụng: story không có route ghi; có case tiêu đề giả không mở rộng phạm vi | 5/5 | R38, H64, R50, R52, R53, R48 |
| Nhánh của biểu đồ | BA không vẽ biểu đồ. Bước 1 đến 5, A1 đến A4, E1 đến E5 của use case | 14/14; bước 6 chỉ nút "Mở bản ghi" | H01, H03, H37, H34, H39, R43, H46, R25, E39, R34, R06, R08, R13, R26 |
| Câu chữ và chi tiết của yêu cầu | Bảng "Đối chiếu từng câu của đặc tả" ở dưới | Mọi dòng trong phạm vi có case | Xem bảng |
| Điều hướng | Bấm menu, mở thẳng, tab mới, tải lại, Back và Forward sau "Mở bản ghi", địa chỉ kèm seq, Back sau khi bị từ chối | 7/7 | H01, H75, H76, H77, E38, R39 |
| Bàn phím và tiêu điểm | Enter và rời ô ở ô gõ; Enter không gửi hai lần; Tab theo thứ tự ô; Enter chọn dòng để xem chi tiết; đổi dòng đang chọn. Không có hộp thoại nên không có case Esc | 5/5 | H35, E28, H74, H59, H58 |
| Trạng thái đổi khi trang đang mở | Phiên hết hạn; vai trò đổi; ô quyền bị tắt; chuyển pháp nhân ở tab khác; người khác đăng nhập; dòng mới được ghi. Hồ sơ chuyển Đã nghỉ việc: như vai trò đổi. Người khác sửa cùng bản ghi: không áp dụng, dòng nhật ký không sửa được | 6/6 | R54, R52, R53, E41, R55, E08 |
| Tương tác với phần khác | Bảng ảnh hưởng ở `plan.md`: menu Quản trị, `findScreenModule`, dòng do phân hệ khác ghi, hàm che số, hộp từ chối của US-16; tám case đi xuyên hai story ở mục Liên story | 8/8 dòng liên story | H61, E08, E29, R37, H84, H85, H86, H87, H88, H89, E48, R58 |
| Thành phần của màn hình | Màn Nhật ký (lớp 0 đến 4), gồm vùng chi tiết và bảng so sánh dưới danh sách | 2/2 màn | H66, H67, H68, H69, E42, H17, H33, E44, E45 |
| Trạng thái của giao diện | Danh sách, ô chọn tự đọc (Pháp nhân, Người thao tác, Loại đối tượng), khung chi tiết × đang tải, có dữ liệu, trống, lỗi | 3/3 vùng | H70, R01, R02, R03, R24, R31, R13, R04 |
| Dữ liệu đang nhập dở | Không có biểu mẫu lưu dữ liệu: ô lọc không phải dữ liệu chưa lưu, nên không hỏi MSG-CHUNG-37 và không dùng `useFormLeave`. Tải lại trang đưa bộ lọc về mặc định | 1/1 | H76 |
| Hiển thị và định dạng | Thời điểm đến giây; ô trống; Dùng chung; Hệ thống; số bị che; chữ dài; ngày, số, có hoặc không trong bảng so sánh; tên tham chiếu | 9/9 | H03, H05, H06, H07, H52, E30, E09, E33, E34, E35, E36 |
| Nhật ký và dấu vết | Xem, lọc, mở chi tiết không ghi dòng nào; bị chặn ghi đúng một dòng Bị từ chối; không route nào sửa, xóa dòng | 3/3 | H65, R37, R41, R33 |
| Kích thước màn hình | Màn Nhật ký và khung chi tiết ở 375, 768, 1440 | 6/6 | H78, H79, H80, H81, H82, H83 |
| Ngôn ngữ | Tiếng Việt và tiếng Anh: chữ cố định, tên thao tác, loại đối tượng, nguồn, tên trường | 2/2 | H71, H72, H04, H44 |
| Thư và thông báo gửi đi | Không có: story không gửi email, không gửi thông báo. Tin Lark của FIN-21 ngoài phạm vi (US-16-tin-lark-cua-fin-21) | — | — |
| Việc chạy theo giờ | Không có: story không thêm job. Dòng do job ghi chỉ được hiện ra | — | H43 |
| Dữ liệu cũ và nâng cấp | Dòng ghi trước story (số cá nhân lưu mã hóa, chưa có nhãn bản ghi); migration thêm chỉ mục và cột nhãn, bản backend trước vẫn ghi được | 3/3 | E29, E47, E16, E08 |
| Nhiều tab, nhiều thiết bị | Chuyển pháp nhân, đăng xuất, người khác đăng nhập ở tab khác | 3/3 | E41, R56, R55 |
| Bảo mật ở đầu vào | Số thứ tự và pháp nhân của phạm vi khác; tiêu đề giả; ký tự đại diện; mã HTML trong giá trị; response không có mã kiểm tra, bản mã, số đầy đủ | 8/8 | R45, R46, R47, R32, R48, E19, E10, E33, H40, H52 |
| Tải lớn và tốc độ | 1.000.000 dòng, mười ô lọc | 1/1 | E07 |
| Khả năng tiếp cận | Màn và khung chi tiết qua cây truy cập | 2/2 | H73, E32 |
| Trình duyệt và thiết bị | Chrome. Edge, Safari: ngoài phạm vi | 1/1 | Mọi case [Chrome] |
| Mạng chậm, mất mạng | Tải lần đầu lỗi, đọc lại lỗi, trả lời chậm, trả lời tới sai thứ tự; không có lệnh ghi | 5/5 | R01, R02, R04, E27, E37 |
| Ngoài phạm vi | Nút "Xem lịch sử bản ghi" và khung lịch sử bên phải (bước 6, vế A4 "Nút Xem lịch sử bản ghi vẫn bấm được") | — | US-04-lich-su-thay-doi-dung-chung |
| Ngoài phạm vi | Nút "Xuất Excel" (bước 6) | — | US-03-xuat-nhat-ky |
| Ngoài phạm vi | Bốn mục còn lại của menu Quản trị | — | US-09, US-11, US-15, US-12 |
| Ngoài phạm vi | Nơi ghi dòng nhật ký, thao tác Đăng xuất, giá trị lưu ở dạng che | — | US-01-ghi-nhat-ky-phan-con-thieu |
| Ngoài phạm vi | Trình duyệt Edge, Safari; email; tin Lark | — | Chủ dự án chốt 30/12/2026; US-16-tin-lark-cua-fin-21 |
| Câu hỏi mở | 1. Issue #134: câu E1 hiện tại chỗ hay sau khi về Trang chủ như FIN-01 dòng 11 | — | Chờ trả lời; R34, R35, E43 giữ cách của US-16 |
| Câu hỏi mở | 2. Issue #135: dòng có cột Phân hệ trống thì ai xem được giá trị sau | — | Chờ trả lời; R30 làm theo lựa chọn A |
| Câu hỏi mở | 3. Issue #136: "Mở bản ghi" với loại đối tượng không có trang chi tiết riêng, và với bản ghi của pháp nhân khác pháp nhân đang làm việc | — | Chờ trả lời; chưa có case |
| Câu hỏi mở | 5. Issue #137: cột Bản ghi bị tác động giữ tên lúc ghi (chủ dự án chốt) hay hiện tên hiện tại như câu chữ đặc tả | — | Chờ trả lời; E46 |
| Câu hỏi mở | 4. Issue #133: ô Thao tác có gồm các thao tác đã có trong code mà Danh sách thao tác không nêu | — | Chờ trả lời; H26 kiểm phần danh sách của đặc tả |
| Câu hỏi mở | Issue #131: tên tiếng Việt của loại đối tượng và của trường | — | Trong lúc chờ lấy nhãn trên màn hình của phân hệ gốc; H45, H72 |

## Đặc tả v2.51 (commit 764e741)

BA trả lời issue #130 đến #138 và đẩy đặc tả v2.51 ngày 31/12/2026. Phần đối chiếu từng câu bên dưới lập theo bản 9fdb4da; các câu đổi ở v2.51 trong phạm vi story có case ở mục cuối file: H92, H93, H94, H95, E49, E50, E51, E52, E53, R60, R61, R62. Case cũ đổi kết quả mong đợi theo v2.51: H26, H37, R30. Bản v2.51 không nói gì về sắp xếp theo cột.

## Đối chiếu từng câu của đặc tả

Nguồn viết tắt: UC-02 là `finny-tai-lieu-ba/docs/r0-fin-21/02-tra-cuu-nhat-ky.md@9fdb4da`; UC-01 là `01-ghi-nhat-ky.md@9fdb4da`; QT là `quy-tac.md@9fdb4da`; TQ là `00-tong-quan.md@9fdb4da`; QUGD là `finny-tai-lieu-ba/docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da`; MSG là `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`, mục 7.1.

| # | Nguồn | Câu nguyên văn | Case |
| --- | --- | --- | --- |
| 1 | UC-02, bảng đầu, Kích hoạt | Người dùng đã đăng nhập, có quyền "Xem" trên FIN-21, chọn menu "Quản trị", mục "Nhật ký" | H01, H60 |
| 2 | UC-02, Điều kiện trước | Pháp nhân ngừng hoạt động thì vẫn xem được, vì màn hình này chỉ để xem, theo FIN-01 | H64 |
| 3 | UC-02, bước 1 | Hệ thống hiện các dòng nhật ký của 7 ngày gần nhất, tính cả hôm nay. | H01, H02 |
| 4 | UC-02, bước 1 | Ô Từ ngày điền sẵn hôm nay trừ 6 ngày, ô Đến ngày điền sẵn hôm nay. | H01, E04 |
| 5 | UC-02, bước 1 | Dòng mới nhất xếp đầu danh sách, 50 dòng mỗi trang | H01, H09, E05 |
| 6 | UC-02, bước 2, cột 1 | Mỗi dòng hiện: thời điểm | H03, H10 |
| 7 | UC-02, bước 2, cột 2 | pháp nhân | H03, H05, H11 |
| 8 | UC-02, bước 2, cột 3 | người thao tác | H03, H06, H12 |
| 9 | UC-02, bước 2, cột 4 | thao tác | H03, H04, H13 |
| 10 | UC-02, bước 2, cột 5 | **phân hệ** | H03, H14, H25; chủ dự án chốt hiện tên phân hệ thay cho mã (D14) |
| 11 | UC-02, bước 2, cột 6 | **loại đối tượng** | H03, H15 |
| 12 | UC-02, bước 2, cột 7 | bản ghi bị tác động. | H03, H07, H16 |
| 13 | UC-02, bước 2 | Cột Thao tác hiện dạng nhãn. | H04 |
| 14 | UC-02, bước 2 | Các thao tác Xóa, Hủy, Mở lại, Bị từ chối, Khóa tạm, Khóa khẩn dùng nhãn màu cảnh báo, để nhìn ra ngay | H04 |
| 15 | UC-02, bước 3 | Người dùng chọn điều kiện lọc theo bảng Điều kiện lọc nhật ký. | H32 |
| 16 | UC-02, bước 3 | Dưới bộ lọc có dòng chữ xám: "Muốn xem mọi thay đổi của một chứng từ hay đối tác, có thể mở bản ghi đó, phần Lịch sử thay đổi" | H37 |
| 17 | UC-02, bước 4 | Danh sách tự cập nhật ngay khi người dùng đổi một ô lọc, không cần bấm nút. | H34, H38 |
| 18 | UC-02, bước 4 | Nút "Xóa lọc" đưa bộ lọc về 7 ngày gần nhất như bước 1. | H33 |
| 19 | UC-02, bước 4 | Ô gõ (Mã truy vết, Bản ghi bị tác động, Số thứ tự, ô ngày gõ tay) cập nhật khi người dùng bấm Enter hoặc rời ô, không cập nhật từng ký tự. | H35, H38, E28 |
| 20 | UC-02, bước 4 | Ô gõ xóa trống rồi rời ô thì bỏ điều kiện đó khỏi bộ lọc. | H36, E25 |
| 21 | UC-02, bước 4 | Riêng ô ngày để trống thì theo E3 | R08, R09 |
| 22 | UC-02, bước 5 | Người dùng bấm vào một dòng. Hệ thống mở chi tiết gồm toàn bộ thông tin ở bảng Dữ liệu của một dòng nhật ký (Ghi nhật ký truy cập tự động) và bảng so sánh. | H39, H40, H59 |
| 23 | UC-02, bước 5 | Bảng so sánh có mỗi trường dữ liệu một dòng, gồm tên trường bằng tiếng Việt, giá trị trước, giá trị sau. | H45, E36, E34 |
| 24 | UC-02, bước 5 | Trường có thay đổi được tô nổi. | H45, E32, E35 |
| 25 | UC-02, bước 5 | Góc khung chi tiết ghi "Không sửa, không xóa được". | H51 |
| 26 | UC-02, bước 5 | Các số sau hiện dạng che, chỉ giữ 4 chữ số cuối | H52, H53, E29 |
| 27 | UC-02, bước 5 | của nhân viên: số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương. | H52 |
| 28 | UC-02, bước 5 | của đối tác loại Cá nhân: số giấy tờ (kể cả số giấy tờ khác), mã số thuế, số tài khoản ngân hàng. | H53 |
| 29 | UC-02, bước 5 | Màn hình này không có nút "Hiện" | H55 |
| 30 | UC-02, bước 6 | Từ chi tiết, người dùng bấm "Xem lịch sử bản ghi" để xem tất cả dòng nhật ký của cùng bản ghi | Ngoài phạm vi: US-04 |
| 31 | UC-02, bước 6 | Lịch sử mở thành khung bên phải, ngay trên màn "Nhật ký truy cập", có nút "Đóng". | Ngoài phạm vi: US-04 |
| 32 | UC-02, bước 6 | Người dùng cũng có thể bấm "Mở bản ghi" để tới trang chi tiết của bản ghi. | H56, H77, E40; câu hỏi 3 |
| 33 | UC-02, bước 6 | Nút "Xuất Excel" trên màn hình này theo Xuất nhật ký | Ngoài phạm vi: US-03 |
| 34 | UC-02, A1 | Dòng của pháp nhân mà người dùng không có quyền "Xem" trên FIN-21: Không hiện trong danh sách | R43, R49 |
| 35 | UC-02, A2 | Dòng Thêm: cột giá trị trước để trống. | H46 |
| 36 | UC-02, A2 | Dòng Xóa: cột giá trị sau để trống. | H47 |
| 37 | UC-02, A2 | Dòng Đăng nhập: không có bảng so sánh | H48 |
| 38 | UC-02, A3 | Nút "Mở bản ghi" hiện mờ, không bấm được. | R25 |
| 39 | UC-02, A3 | Rê chuột vào nút thì hiện "Bạn không có quyền xem bản ghi này. Hãy nhờ người có quyền Xem ở phân hệ đó mở giúp" | R25 |
| 40 | UC-02, A4 | Nút "Mở bản ghi" không hiện. | E39 |
| 41 | UC-02, A4 | Chi tiết hiện "Bản ghi đã bị xóa nên không mở được. Lịch sử của bản ghi vẫn xem được". | E39 |
| 42 | UC-02, A4 | Nút "Xem lịch sử bản ghi" vẫn bấm được | Ngoài phạm vi: US-04 |
| 43 | UC-02, lọc 1 | Từ ngày, đến ngày. Chọn ngày. Bắt buộc: Có. Mặc định Từ ngày: hôm nay trừ 6 ngày. Đến ngày: hôm nay. Khoảng thời gian xảy ra thao tác. Khác quy ước chung: mặc định 7 ngày gần nhất. Ngày dd/mm/yyyy | H18, E02, E03, H68, R18 |
| 44 | UC-02, lọc 2 | Pháp nhân. Chọn một. Mặc định Tất cả. Một pháp nhân người dùng có quyền "Xem" trên FIN-21, hoặc "Dùng chung". | H19, H21, R45 |
| 45 | UC-02, lọc 2 | Lọc theo một pháp nhân thì danh sách gồm cả những dòng có pháp nhân đó trong Pháp nhân liên quan | H20 |
| 46 | UC-02, lọc 3 | Người thao tác. Chọn một. Mặc định Tất cả. Một người dùng, hoặc "Hệ thống". | H22, H23, H24 |
| 47 | UC-02, lọc 3 | Danh sách gồm cả tài khoản đã khóa, có nhãn "Đã khóa". | H22, E26 |
| 48 | UC-02, lọc 4 | Phân hệ. Chọn một. Mặc định Tất cả. Phân hệ của bản ghi bị tác động. Danh sách có riêng FIN-01-HR. | H25 |
| 49 | UC-02, lọc 5 | Thao tác. Chọn một. Mặc định Tất cả. Một giá trị trong mục Danh sách thao tác được ghi nhật ký. | H26; câu hỏi 4 |
| 50 | UC-02, lọc 6 | Loại đối tượng. Chọn một. Mặc định Tất cả. Loại dữ liệu bị tác động. Danh sách lấy từ các loại đã có trong nhật ký. | H27 |
| 51 | UC-02, lọc 7 | Mã truy vết. Nhập chữ. Mặc định Trống. Gõ đúng nguyên mã để xem tất cả dòng của cùng một lần thao tác. | H28 |
| 52 | UC-02, lọc 7 | Gõ một phần mã thì không có dòng nào khớp. | E11 |
| 53 | UC-02, lọc 7 | Chữ và số, tối đa 64 ký tự. | E12 |
| 54 | UC-02, lọc 7 | Dán quá dài thì cắt bớt và hiện MSG-CHUNG-20. | E12 |
| 55 | UC-02, lọc 7 | Yêu cầu gửi thẳng quá dài thì hiện MSG-CHUNG-21 | R20 |
| 56 | UC-02, lọc 8 | Bản ghi bị tác động. Nhập chữ. Mặc định Trống. Gõ một phần mã hoặc số của bản ghi. | H29 |
| 57 | UC-02, lọc 8 | Không phân biệt chữ hoa, chữ thường, có dấu hay không dấu. | E13, E14 |
| 58 | UC-02, lọc 8 | Dấu gạch giữ nguyên, không bỏ qua. | E15 |
| 59 | UC-02, lọc 8 | Bản ghi đã xóa vẫn tìm được. | E16 |
| 60 | UC-02, lọc 8 | Chữ, tối đa 100 ký tự. Dán quá dài thì cắt bớt và hiện MSG-CHUNG-20. | E18 |
| 61 | UC-02, lọc 8 | Yêu cầu gửi thẳng quá dài thì hiện MSG-CHUNG-21. | R21 |
| 62 | UC-02, lọc 8 | Khoảng trắng đầu và cuối tự cắt trước khi tìm. | E17 |
| 63 | UC-02, lọc 8 | Ví dụ: gõ "BT-2027-00012" hoặc "2027-00012" thì ra chứng từ đó. Gõ "BT202700012" thì không ra | H29, E15 |
| 64 | UC-02, lọc 9 | Số thứ tự. Nhập số. Mặc định Trống. Gõ đúng số để mở dòng đó. | H30 |
| 65 | UC-02, lọc 9 | Ô này có số thì hệ thống bỏ qua các ô lọc khác, kể cả hai ô ngày, nên xóa trống ngày lúc đó không báo gì. | E22, E21 |
| 66 | UC-02, lọc 9 | Chỉ để tra, không thêm cột vào danh sách. | H30, H03 |
| 67 | UC-02, lọc 9 | Ô chỉ nhận chữ số. | E24 |
| 68 | UC-02, lọc 9 | Gõ 00012 thì hiểu là số 12. | E20 |
| 69 | UC-02, lọc 9 | Số không khớp dòng nào thì hiện câu ở E4. | R16 |
| 70 | UC-02, lọc 9 | Số khớp một dòng của pháp nhân mà người xem không có quyền "Xem" cũng hiện câu ở E4. | R46 |
| 71 | UC-02, lọc 9 | Dán chuỗi có ký tự khác chữ số, hoặc gõ số 0, kể cả 000, thì hiện "Số thứ tự không hợp lệ. Hãy nhập số, ví dụ 10245" (MSG-CHUNG-17), không lọc. | R15, R14, R22 |
| 72 | UC-02, lọc 9 | Số nguyên dương, tối đa 18 chữ số. Gõ quá thì ô không nhận thêm | E23 |
| 73 | UC-02, lọc 10 | Nguồn. Chọn một. Mặc định Tất cả. Một giá trị ở dòng 13 của bảng Dữ liệu của một dòng nhật ký. | H31 |
| 74 | UC-02, Quy tắc | Màn hình này chỉ để xem. Không có nút sửa, xóa dòng nhật ký với bất kỳ vai trò nào | H51, R33 |
| 75 | UC-02, E1 | Mục "Nhật ký" không hiện trên menu. | R38, H62, H60 |
| 76 | UC-02, E1 | Người không giữ vai trò Quản trị mở bằng đường dẫn trực tiếp thì hiện "Bạn không có quyền xem nhật ký tại Hoàn Long. Hãy liên hệ quản trị viên" (MSG-CHUNG-13). | R34, R36; câu hỏi 1 |
| 77 | UC-02, E1 | Người giữ vai trò Quản trị (quản trị viên) mở bằng đường dẫn trực tiếp thì hiện "Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu" (câu đã dùng ở FIN-02). | R35; câu hỏi 1 |
| 78 | UC-02, E1 | Dưới câu này có liên kết "Về trang Người dùng". | R35; câu hỏi 1 |
| 79 | UC-02, E1 | Mỗi lần bị chặn như vậy, hệ thống ghi một dòng Bị từ chối. | R37, R41, R42 |
| 80 | UC-02, E1 | Với quản trị viên, ở chỗ mục "Nhật ký", menu "Quản trị" hiện chữ xám: "Nhật ký truy cập do Kế toán trưởng, Tổng giám đốc xem. Lịch sử của người dùng, vai trò xem ngay trên trang của bản ghi" | H62 |
| 81 | UC-02, E1 | Quản trị viên xem lịch sử của người dùng, **vai trò** ở màn hình FIN-01 | Đã có ở FIN-01 US-06, US-08; không đổi |
| 82 | UC-02, E2 | Hiện "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại" (câu chuẩn của FIN-01), không lọc, danh sách giữ kết quả lần lọc trước và hiện "Kết quả của lần lọc trước, {từ ngày} – {đến ngày}". | R06, R17, R12 |
| 83 | UC-02, E2 | Lần lọc trước không có khoảng ngày thì chỉ hiện "Kết quả của lần lọc trước" | R07 |
| 84 | UC-02, E3 | Từ ngày hoặc Đến ngày để trống, trừ khi ô Số thứ tự đang có số: Ô đánh dấu đỏ, hiện "Chưa nhập Từ ngày. Hãy nhập Từ ngày" | R08, E21 |
| 85 | UC-02, E3 | (ô kia: "Chưa nhập Đến ngày. Hãy nhập Đến ngày", MSG-CHUNG-14). | R09 |
| 86 | UC-02, E3 | Gõ sai định dạng hoặc ngày không có thật: hiện "Từ ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy" (MSG-CHUNG-16 | R10, R19 |
| 87 | UC-02, E3 | ô kia: "Đến ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy"). | R11 |
| 88 | UC-02, E3 | Cả hai trường hợp không lọc, danh sách giữ kết quả lần lọc trước và hiện "Kết quả của lần lọc trước, {từ ngày} – {đến ngày}". | R08, R09, R10, R11 |
| 89 | UC-02, E4 | Không dòng nào khớp: Hiện "Không tìm thấy kết quả phù hợp" | R13, E11 |
| 90 | UC-02, E5 | Phần giá trị trước, giá trị sau bị ẩn. | R26 |
| 91 | UC-02, E5 | Thay vào đó màn hình hiện "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp" (MSG-CHUNG-56). | R26 |
| 92 | UC-02, E5 | Các thông tin còn lại vẫn hiện | R26 |
| 93 | UC-01, Dữ liệu 1 | Thời điểm. Ngày giờ xảy ra thao tác, chính xác đến giây. Ngày giờ dd/mm/yyyy hh:mm:ss, giờ Việt Nam | H03, H39 |
| 94 | UC-01, Dữ liệu 1a | Số thứ tự. Không là cột của danh sách. Hiện ở chi tiết dòng, trong tệp xuất, và tra được bằng ô lọc Số thứ tự | H39, H03, H30 |
| 95 | UC-01, Dữ liệu 1b | Mã kiểm tra dòng. Không hiện trên màn hình. | H39, H40, H02 |
| 96 | UC-01, Dữ liệu 2 | Pháp nhân. Pháp nhân của dữ liệu bị tác động. Trống là Dùng chung | H39, H05 |
| 97 | UC-01, Dữ liệu 2a | Pháp nhân liên quan. Chỉ có ở dòng việc trên tài khoản người dùng. | H41 |
| 98 | UC-01, Dữ liệu 3 | Người thao tác. Người dùng đã thực hiện. Trống là Hệ thống | H39, H06, H43 |
| 99 | UC-01, Dữ liệu 3a | Người chạy lệnh, văn bản. Họ tên người chạy, số và ngày văn bản. | H42, H06 |
| 100 | UC-01, Dữ liệu 4 | Thao tác. Một giá trị trong mục Danh sách thao tác được ghi nhật ký. | H39, H04 |
| 101 | UC-01, Dữ liệu 5 | Phân hệ. Phân hệ của bản ghi bị tác động. Mã phân hệ, tối đa 20 ký tự | H39, H07, H25; hiện tên phân hệ (D14) |
| 102 | UC-01, Dữ liệu 6 | Loại đối tượng. Loại dữ liệu bị tác động. | H39, H07 |
| 103 | UC-01, Dữ liệu 7 | Bản ghi bị tác động. Bản ghi cụ thể, hiện bằng mã hoặc số của nó. Trống với Đăng nhập. | H07, H39 |
| 104 | UC-01, Dữ liệu 7 | Bản ghi là vai trò thì tên vai trò hiện theo quy tắc ở dòng "Giá trị trước và giá trị sau" | H08, H57 |
| 105 | UC-01, Dữ liệu 8 | Giá trị trước. Dữ liệu của bản ghi ngay trước thao tác. Danh sách tên trường và giá trị | H45, H47 |
| 106 | UC-01, Dữ liệu 9 | Giá trị sau. Dữ liệu của bản ghi ngay sau thao tác. Danh sách tên trường và giá trị | H45, H46 |
| 107 | UC-01, Dữ liệu 10 | Địa chỉ IP. Địa chỉ mạng của máy thực hiện thao tác. | H39, H43 |
| 108 | UC-01, Dữ liệu 11 | Trình duyệt, thiết bị. Trình duyệt và thiết bị người dùng đang dùng. | H39, H43 |
| 109 | UC-01, Dữ liệu 12 | Mã truy vết. Mã chung của các dòng sinh ra từ cùng một lần thao tác | H39, H28 |
| 110 | UC-01, Dữ liệu 13 | Nguồn. Dòng sinh ra từ đâu: Người dùng thao tác, Cài đặt (bản ghi nạp sẵn, theo FIN-01), Việc chạy theo lịch, Lệnh quản trị dựng sẵn, Khôi phục sao lưu. Hiện ở chi tiết dòng và lọc được | H44, H31, H39 |
| 111 | UC-01, dưới bảng Dữ liệu | Cùng một bộ tên cột ở bảng Dữ liệu của một dòng nhật ký dùng cho danh sách, chi tiết dòng, bộ lọc và tệp Excel | H67, H39 |
| 112 | UC-01, bước 7 | Dòng nhật ký hiện ngay ở **nhật ký truy cập** | E08 |
| 113 | UC-01, Quy tắc | Yêu cầu sửa hoặc xóa một dòng nhật ký gửi thẳng tới máy chủ, không qua nút trên màn hình, thì hệ thống từ chối, dòng nhật ký giữ nguyên | R33 |
| 114 | QT, Nội dung của một dòng nhật ký, Giá trị trước và giá trị sau (QT-05) | Xuất: không có giá trị trước. Giá trị sau ghi điều kiện lọc và số dòng đã xuất. | H49 |
| 115 | QT, QT-05 | Tên trong giá trị trước, giá trị sau giữ đúng tên lúc ghi. Cột Bản ghi bị tác động và phần Lịch sử thay đổi hiện tên hiển thị hiện tại. | H57, E46; chủ dự án chốt mỗi dòng giữ tên lúc ghi, riêng vai trò theo ví dụ của đặc tả; câu hỏi 5 |
| 116 | QT, QT-05 | Tên hiển thị khác tên gốc thì ghi kèm tên gốc trong ngoặc, theo FIN-01. Dòng cũ hiện "Nhân viên (Người lập phiếu)". | H08 |
| 117 | QT, Danh sách thao tác, STT 16 | Bị từ chối. Giá trị sau: Đường dẫn, việc bị từ chối, lý do | H50, R37 |
| 118 | QT, Bản ghi bị tác động (QT-09) | Khi một bản ghi bị xóa, các dòng nhật ký của nó vẫn giữ nguyên. Dòng nhật ký Xóa giữ toàn bộ giá trị trước khi xóa. | H47, E16, E39 |
| 119 | QT, Không sửa, không xóa (QT-06) | Quy tắc này áp dụng cho tất cả những người, kể cả người giữ **vai trò** Quản trị, Kế toán trưởng hay Tổng giám đốc. Màn hình không có nút sửa, xóa. | H51, R33 |
| 120 | QT, Quyền xem nhật ký (QT-10 a) | Xem **nhật ký truy cập** cần **quyền** "Xem" trên FIN-21. | H63, R41, R38 |
| 121 | QT, Dòng nhật ký người xem được thấy (QT-10 c) | Người dùng chỉ thấy dòng nhật ký của các pháp nhân mà mình có quyền "Xem" trên FIN-21, và các dòng Dùng chung. | R43 |
| 122 | QT, QT-10 c | Giữ **vai trò** ở một pháp nhân mà vai trò đó không có quyền "Xem" trên FIN-21 thì không thấy dòng của pháp nhân đó. | R44 |
| 123 | QT, QT-10 c | Ví dụ: Tổng giám đốc Hoàn Long không giữ vai trò nào ở Mindra, nên không thấy dòng của Mindra. | R43 |
| 124 | QT, Lọc theo Pháp nhân liên quan (QT-10 d) | Lọc theo một pháp nhân thì ra cả các dòng có pháp nhân đó trong Pháp nhân liên quan, với người có quyền "Xem" trên FIN-21 tại pháp nhân đó. | H20, H19 |
| 125 | QT, Xem giá trị trước, giá trị sau (QT-11 a) | Giá trị trước và giá trị sau của một dòng chỉ mở được với người có quyền "Xem" trên phân hệ ghi ở cột Phân hệ của dòng đó. | R26, H39; câu hỏi 2 |
| 126 | QT, QT-11 a | Quyền Xem xét tại pháp nhân của dòng. | R27 |
| 127 | QT, QT-11 a | Dòng Dùng chung xét tại pháp nhân đang làm việc. | R28, E41 |
| 128 | QT, QT-11 b | Quyền xem giá trị trước, giá trị sau của các dòng này xét theo quyền "Xem" ở phân hệ FIN-01-HR trong ma trận quyền. | R29 |
| 129 | QT, QT-11 a | Người không có quyền đó vẫn thấy thời điểm, người thao tác, thao tác và đối tượng. | R26 |
| 130 | QT, Số bị che (QT-11 c) | Người có quyền vẫn thấy các số sau ở dạng che, chỉ hiện 4 chữ số cuối. | H52, H53, E30 |
| 131 | QT, QT-11 c | Số tài khoản của nguồn tiền ngân hàng, theo FIN-02. | H54 |
| 132 | QT, QT-11 c | Ví dụ: số tài khoản nguồn tiền đổi từ 0011009876543 sang 0011001234567, nhật ký ghi "*********6543" và "*********4567". | H54 |
| 133 | QT, QT-11 d | Nhật ký không có nút "Hiện" với bất kỳ ai. | H55 |
| 134 | QT, Dòng lương của bút toán (QT-11 e) | Dòng lương của bút toán được che như ở FIN-13, cả trong giá trị trước, giá trị sau của nhật ký | E31 |
| 135 | TQ, Yêu cầu chung 1 | Thời gian theo giờ Việt Nam (UTC+7). Quy định này áp dụng cả cho thời điểm của **dòng nhật ký** | H03, E02, E03, E04 |
| 136 | TQ, Yêu cầu chung 6 | Màn hình **nhật ký truy cập** mặc định lọc 7 ngày gần nhất, tính cả hôm nay, và phân trang 50 dòng. | H01, H02 |
| 137 | TQ, Yêu cầu chung 7 | Đang tải và mất kết nối (MSG-CHUNG-34, MSG-CHUNG-35) theo Quy ước giao diện chung. | H70, R01, R02, R31 |
| 138 | QUGD, mục 1, Danh sách: tìm, lọc, sắp xếp | Bấm tiêu đề cột thì sắp tăng, bấm lần nữa thì sắp giảm. | Không làm ở màn này: chủ dự án quyết ngày 31/12/2026 (UC-02 và Figma không nêu sắp theo cột; danh sách chỉ xếp theo thời gian). H90, R59, H91; các case cũ H17, H10 đến H16 đã BYPASS |
| 139 | QUGD, mục 2, Phân trang | Danh sách có phân trang, mặc định 50 dòng mỗi trang. | H09, E06 |
| 140 | QUGD, mục 2, Tìm, lọc không ra | Tìm hoặc lọc danh sách mà không có dòng nào khớp thì hiện "Không tìm thấy kết quả phù hợp", dùng chung cho tất cả phân hệ. | R13 |
| 141 | QUGD, mục 2, Thứ tự Tab | Phím Tab đi từ trái sang phải, từ trên xuống dưới, theo thứ tự trường trong bảng trường của use case. | H74 |
| 142 | QUGD, mục 1, Sau khi bấm nút, ý d và f | Hộp kết quả, hộp xem chi tiết và hộp hỏi lại mật khẩu dùng nút "Đóng". bấm Esc thì như bấm nút đóng của hộp đang mở | Không áp dụng: theo khung Figma 1667:211141 chi tiết là một vùng dưới danh sách, không phải hộp; H58 kiểm việc đổi dòng |
| 143 | QUGD, mục 1, Chờ máy chủ, mất kết nối | Khi tải màn hình, danh sách hoặc tệp lên bị lỗi mạng thì hiện MSG-CHUNG-35 kèm nút "Tải lại". Nút "Tải lại" làm lại đúng việc vừa lỗi | R01, R02 |
| 144 | QUGD, mục 1, Ô nhập, ý c | Chữ hiện nguyên văn, không chạy thành mã, định dạng hay liên kết. | E10, E33 |
| 145 | QUGD, mục 1, Ngày, giờ, số, tiền | Ngày hiện dạng dd/mm/yyyy, giờ dạng hh:mm. Số dùng dấu chấm phân cách nghìn và dấu phẩy thập phân. | E34 |
| 146 | MSG, MSG-CHUNG-17 | "<Tên ô> không hợp lệ. Hãy nhập số, ví dụ <số mẫu>". Dưới ô | R14, R15 |
| 147 | MSG, MSG-CHUNG-20 | "<Tên ô> tối đa <N> ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại". Dưới ô | E12, E18 |
| 148 | MSG, MSG-CHUNG-21 | "<Tên ô> tối đa <N> ký tự. Hãy rút gọn". Hộp thông báo | R20, R21 |
| 149 | MSG, MSG-CHUNG-35 | "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại". Hộp thông báo, kèm nút "Tải lại" | R01, R31 |
| 150 | MSG, MSG-CHUNG-56 | "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp". Tại chỗ, thay cho giá trị bị che | R26, R27 |
| 151 | MSG, MSG-CHUNG-13 | "Bạn không có quyền <việc> tại <pháp nhân>. Hãy liên hệ quản trị viên". Hộp thông báo. | R34, R36; câu hỏi 1 |

## Test cases

### Mở màn và danh sách

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính | [Chrome] KTT ở HL, giờ Việt Nam là 12/01/2027, bấm menu Quản trị, mục Nhật ký | Màn Nhật ký mở; Từ ngày 06/01/2027, Đến ngày 12/01/2027; chỉ có dòng của 7 ngày đó; dòng mới nhất trên cùng; trang đầu 50 dòng | PENDING | |
| H02 | Chính | [e2e] 51 dòng trong 06/01 đến 12/01/2027 và 1 dòng ngày 05/01; KTT gọi GET /audit-logs?from=2027-01-06&to=2027-01-12 | 200; 50 dòng, tổng 51, số thứ tự giảm dần; không có dòng ngày 05/01; response không có mã kiểm tra dòng | PENDING | |
| H03 | Bước 2 | [Chrome] Nhìn hàng tiêu đề và một dòng Sửa đối tác | Bảy cột đúng thứ tự: Thời điểm, Pháp nhân, Người thao tác, Thao tác, Phân hệ, Loại đối tượng, Bản ghi bị tác động; không có cột Số thứ tự; Thời điểm dạng dd/mm/yyyy hh:mm:ss theo giờ Việt Nam | PENDING | |
| H04 | Bước 2 | [FE] Bảng test đi hết mọi giá trị của EAuditAction | Cột Thao tác là nhãn, tên theo ngôn ngữ đang chọn; Xóa, Hủy, Mở lại, Bị từ chối, Khóa tạm, Khóa khẩn dùng kiểu nhãn cảnh báo; các thao tác còn lại dùng kiểu thường | PENDING | |
| H05 | UC-01 A10 | [e2e][FE] Dòng không có pháp nhân | Cột Pháp nhân hiện "Dùng chung" | PENDING | |
| H06 | UC-01 A9 | [e2e][FE] Dòng không có người thao tác; dòng do lệnh quản trị dựng sẵn ghi | Dòng đầu hiện "Hệ thống"; dòng sau hiện họ tên người chạy kèm số văn bản | PENDING | |
| H07 | QT-09 | [e2e] Dòng Sửa đối tác DT00125; dòng Đăng nhập | Dòng đầu: cột Bản ghi bị tác động hiện mã và tên của đối tác; dòng Đăng nhập: ô trống, Phân hệ trống, Loại đối tượng "Tài khoản người dùng" | PENDING | |
| H08 | QT-05 | [e2e] Vai trò Người lập phiếu đã đổi tên hiển thị thành Nhân viên; có dòng cũ trên vai trò đó | Cột Bản ghi bị tác động hiện "Nhân viên (Người lập phiếu)" | PENDING | |
| H09 | Bước 1 | [Chrome] 51 dòng khớp, bấm sang trang 2 | Trang 2 có 1 dòng; tổng số dòng hiện 51 | PENDING | |
| H10 | Sắp xếp | [e2e] sort=occurredAt, direction=asc rồi desc | asc: dòng cũ nhất trước; desc: dòng mới nhất trước; cùng giây thì theo số thứ tự | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H11 | Sắp xếp | [e2e] sort=company, asc rồi desc; có dòng HL, MD, Dùng chung | Thứ tự theo chữ hiện ở cột Pháp nhân (tiếng Việt); cùng giá trị thì dòng mới trước | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H12 | Sắp xếp | [e2e] sort=actor, asc rồi desc; có dòng Hệ thống | Thứ tự theo chữ hiện ở cột Người thao tác; cùng giá trị thì dòng mới trước | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H13 | Sắp xếp | [e2e] sort=action, asc rồi desc | Thứ tự theo tên tiếng Việt của thao tác; cùng giá trị thì dòng mới trước | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H14 | Sắp xếp | [e2e] sort=module, asc rồi desc; có dòng Phân hệ trống | Thứ tự theo tên phân hệ hiện trên màn hình; dòng Phân hệ trống đứng cuối khi tăng, đứng đầu khi giảm | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H15 | Sắp xếp | [e2e] sort=objectType, asc rồi desc | Thứ tự theo tên tiếng Việt của loại đối tượng; cùng giá trị thì dòng mới trước | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H16 | Sắp xếp | [e2e] sort=subject, asc rồi desc; có dòng không gắn bản ghi | Thứ tự theo chữ hiện ở cột Bản ghi bị tác động; ô trống đứng cuối khi tăng, đứng đầu khi giảm | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| H17 | Sắp xếp | [Chrome] Bấm tiêu đề cột Thao tác hai lần khi đang ở trang 2 | Lần một sắp tăng, lần hai sắp giảm; tiêu đề hiện mũi tên đúng chiều (aria-sort); danh sách về trang 1; bộ lọc giữ nguyên | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| E01 | Sắp xếp | [e2e] 120 dòng cùng một thao tác, sort=action, đọc trang 1, 2, 3 | Không dòng nào lặp hoặc thiếu giữa các trang | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| E02 | YC chung 1 | [e2e] Dòng lúc 17:00:00 UTC ngày 05/01/2027 và dòng lúc 16:59:59 UTC cùng ngày; from=2027-01-06 | Dòng đầu có trong kết quả (00:00:00 ngày 06/01 giờ Việt Nam), dòng sau không | PENDING | |
| E03 | YC chung 1 | [e2e] Dòng lúc 16:59:59 UTC ngày 12/01/2027 và dòng lúc 17:00:00 UTC; to=2027-01-12 | Dòng đầu có (23:59:59 ngày 12/01 giờ Việt Nam), dòng sau không | PENDING | |
| E04 | YC chung 1 | [FE] Đồng hồ máy khách 17:30 UTC ngày 11/01/2027 (00:30 ngày 12/01 giờ Việt Nam), mở màn | Đến ngày 12/01/2027, Từ ngày 06/01/2027 | PENDING | |
| E05 | Bước 1 | [e2e] Đúng 50 dòng khớp; đọc page=1 rồi page=2 | Trang 1 có 50 dòng; trang 2 rỗng, tổng 50; màn hình không có nút sang trang 2 | PENDING | |
| E06 | Bước 1 | [e2e] Gửi thẳng limit=101; limit=0 | 400; màn hình luôn gửi limit=50 | PENDING | |
| E07 | Tải lớn | [e2e, chạy riêng] 1.000.000 dòng, 20.000 dòng trong 7 ngày gần nhất; đọc trang đầu, rồi lần lượt mười ô lọc | Trang đầu trả lời dưới 1 giây; mỗi lần lọc dưới 2 giây; kế hoạch truy vấn (EXPLAIN) không quét cả bảng audit_logs | PENDING | |
| E08 | UC-01 bước 7 | [e2e] Sửa một đối tác rồi đọc lại danh sách | Dòng Sửa vừa ghi đứng đầu danh sách | PENDING | |
| E09 | UI | [Chrome] Dòng có bản ghi tên dài 100 ký tự và người thao tác tên dài | Chữ không tràn sang cột khác, không đè, không làm vỡ bảng | PENDING | |
| E10 | Bảo mật | [FE] Tên bản ghi và tên người chứa "<img src=x onerror=alert(1)>" | Chữ hiện nguyên văn, không chạy thành mã | PENDING | |
| R01 | YC chung 7 | [FE] Lần tải danh sách đầu tiên lỗi mạng | Hiện câu MSG-CHUNG-35 kèm nút "Tải lại"; bấm thì tải lại danh sách; bộ lọc vẫn hiện | PENDING | |
| R02 | YC chung 7 | [FE] Đang có danh sách, đổi một ô lọc thì lỗi mạng | Danh sách cũ còn nguyên, có khung báo MSG-CHUNG-35 kèm "Tải lại" (không thay màn hình) | PENDING | |
| R03 | UI | [FE] Máy chủ trả 500 khi tải danh sách | Câu báo chung, không lộ chi tiết kỹ thuật; có nút "Tải lại" | PENDING | |
| R04 | Mạng chậm | [FE] Máy chủ trả lời chậm 3 giây khi đổi ô lọc | Bảng hiện trạng thái chờ; không hiện kết quả cũ như thể là kết quả của bộ lọc mới | PENDING | |
| R05 | Sắp xếp | [e2e] Gửi thẳng sort=hash; direction=up | 400, không đọc dữ liệu | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |

### Mười ô lọc

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H18 | Lọc 1 | [e2e][Chrome] Từ ngày 06/01/2027, Đến ngày 06/01/2027 | Chỉ có dòng xảy ra trong ngày 06/01/2027 giờ Việt Nam | PENDING | |
| H19 | Lọc 2 | [e2e][FE] KTT (có Xem FIN-21 ở HL và MD) mở ô Pháp nhân; TGĐ HL mở ô Pháp nhân | KTT: Tất cả, Hoàn Long, Mindra, Dùng chung; TGĐ HL: Tất cả, Hoàn Long, Dùng chung | PENDING | |
| H20 | Lọc 2, QT-10 d | [e2e] companyId=HL; có dòng của HL, dòng cấp lại mật khẩu (Dùng chung, Pháp nhân liên quan có HL), dòng Dùng chung không liên quan HL | Có hai dòng đầu; không có dòng thứ ba | PENDING | |
| H21 | Lọc 2 | [e2e] Chọn "Dùng chung" | Chỉ có dòng không có pháp nhân | PENDING | |
| H22 | Lọc 3 | [e2e][FE] Mở ô Người thao tác; có một tài khoản đã khóa | Có "Tất cả", "Hệ thống" và từng người dùng; tài khoản đã khóa có nhãn "Đã khóa" | PENDING | |
| H23 | Lọc 3 | [e2e] Chọn một người dùng | Chỉ có dòng do người đó thao tác | PENDING | |
| H24 | Lọc 3 | [e2e] Chọn "Hệ thống" | Chỉ có dòng không có người thao tác | PENDING | |
| H25 | Lọc 4 | [e2e][FE] Mở ô Phân hệ rồi chọn "Bút toán và sổ cái" (FIN-13) | Danh sách hiện tên phân hệ, không hiện mã; "Nhân viên, phòng ban" (FIN-01-HR) là một mục riêng; kết quả chỉ có dòng của FIN-13, cột Phân hệ hiện "Bút toán và sổ cái" | PENDING | |
| H26 | Lọc 5 | [e2e][FE] Mở ô Thao tác rồi chọn Ghi sổ | Danh sách có 24 thao tác của Danh sách thao tác được ghi nhật ký (đặc tả v2.51, issue #133: có Ghi đảo, Duyệt, Lệch sổ, Việc chạy hỏng; không có Bỏ ghi sổ); kết quả chỉ có dòng Ghi sổ | PENDING | |
| H27 | Lọc 6 | [e2e][FE] Nhật ký chỉ có dòng của Đối tác và Bút toán; mở ô Loại đối tượng rồi chọn Bút toán | Danh sách chỉ có Tất cả, Bút toán, Đối tác; kết quả chỉ có dòng Bút toán | PENDING | |
| H28 | Lọc 7 | [e2e] Gộp hai đối tác (nhiều dòng cùng mã truy vết); gõ đúng nguyên mã đó | Ra tất cả dòng của lần gộp, không có dòng khác | PENDING | |
| H29 | Lọc 8 | [e2e] Có chứng từ BT-2027-00012; gõ "BT-2027-00012", rồi gõ "2027-00012" | Cả hai lần đều ra các dòng của chứng từ đó | PENDING | |
| H30 | Lọc 9 | [e2e][Chrome] Gõ 10245 vào ô Số thứ tự rồi Enter | Danh sách có đúng dòng số 10245; không thêm cột Số thứ tự | PENDING | |
| H31 | Lọc 10 | [e2e][FE] Mở ô Nguồn rồi chọn Cài đặt | Danh sách có năm giá trị: Người dùng thao tác, Cài đặt, Việc chạy theo lịch, Lệnh quản trị dựng sẵn, Khôi phục sao lưu; kết quả chỉ có dòng nguồn Cài đặt | PENDING | |
| H32 | Bước 3 | [e2e] Chọn Phân hệ FIN-03, Thao tác Sửa, Người thao tác là một kế toán | Chỉ có dòng khớp cả ba điều kiện và khoảng ngày | PENDING | |
| H33 | Bước 4 | [Chrome] Đã chọn năm ô lọc và đổi ngày, bấm "Xóa lọc" | Mọi ô về mặc định của bước 1 (7 ngày gần nhất, các ô chọn "Tất cả", ô gõ trống); danh sách tải lại | PENDING | |
| H34 | Bước 4 | [FE] Chọn một giá trị ở ô Thao tác | Danh sách cập nhật ngay, đúng một lời gọi, không cần bấm nút | PENDING | |
| H35 | Bước 4 | [FE] Gõ sáu ký tự vào ô Bản ghi bị tác động, rồi bấm Enter; lần khác gõ rồi rời ô | Trong lúc gõ không có lời gọi nào; Enter sinh một lời gọi; rời ô sinh một lời gọi | PENDING | |
| H36 | Bước 4 | [FE] Ô Mã truy vết đang có mã, xóa trống rồi rời ô | Điều kiện đó bị bỏ, danh sách lọc theo các ô còn lại | PENDING | |
| H37 | Bước 3 | [Chrome] Nhìn dưới bộ lọc | Có dòng chữ xám đúng câu của bước 3 theo đặc tả v2.51: "Muốn xem mọi thay đổi của một đối tác hay tài khoản kế toán, có thể mở bản ghi đó, phần Lịch sử thay đổi" | PENDING | |
| H38 | Bước 4 | [Chrome] Chọn Từ ngày bằng lịch; lần khác gõ tay "01/01/2027" rồi Enter | Chọn bằng lịch thì lọc ngay; gõ tay thì lọc khi Enter | PENDING | |
| E11 | Lọc 7 | [e2e] Gõ một phần của mã truy vết | Không có dòng nào, hiện câu E4 | PENDING | |
| E12 | Lọc 7 | [FE] Gõ mã dài đúng 64 ký tự; dán chuỗi 65 ký tự | 64 ký tự được nhận nguyên; chuỗi 65 bị cắt còn 64 và hiện MSG-CHUNG-20 dưới ô | PENDING | |
| E13 | Lọc 8 | [e2e] Gõ "dt00125" khi mã là DT00125 | Ra các dòng của DT00125 | PENDING | |
| E14 | Lọc 8 | [e2e] Gõ "nhan vien" khi bản ghi là vai trò Nhân viên | Ra các dòng của bản ghi đó | PENDING | |
| E15 | Lọc 8 | [e2e] Gõ "BT202700012" | Không ra chứng từ BT-2027-00012, hiện câu E4 | PENDING | |
| E16 | Lọc 8 | [e2e] Bản ghi đã bị xóa; gõ mã của nó | Vẫn ra các dòng của bản ghi đó, kể cả dòng Xóa | PENDING | |
| E17 | Lọc 8 | [e2e][FE] Gõ "  DT00125  "; lần khác gõ toàn khoảng trắng rồi rời ô | Lần đầu tìm theo "DT00125"; lần sau coi như ô trống, điều kiện bị bỏ | PENDING | |
| E18 | Lọc 8 | [FE] Gõ 100 ký tự; dán 101 ký tự | 100 ký tự được nhận; chuỗi 101 bị cắt còn 100 và hiện MSG-CHUNG-20 dưới ô | PENDING | |
| E19 | Lọc 8 | [e2e] Gõ "%" ; gõ "_" | Tìm đúng ký tự đó, không coi là ký tự đại diện: không ra mọi dòng | PENDING | |
| E20 | Lọc 9 | [e2e][FE] Gõ 00012 | Ra dòng số 12 | PENDING | |
| E21 | Lọc 9, E3 | [FE] Ô Số thứ tự đang có 10245, xóa trống Từ ngày rồi rời ô | Không có câu báo, ô ngày không đỏ, danh sách vẫn là dòng 10245 | PENDING | |
| E22 | Lọc 9 | [e2e] Chọn Phân hệ FIN-13 và khoảng ngày không chứa dòng 10245 (dòng của FIN-03), gõ 10245 | Vẫn ra dòng 10245 | PENDING | |
| E23 | Lọc 9 | [FE][e2e] Gõ 18 chữ số 9 rồi gõ thêm một chữ số; gửi số 999999999999999999 | Ô không nhận chữ số thứ 19; máy chủ trả danh sách rỗng, màn hình hiện câu E4, không lỗi 500 | PENDING | |
| E24 | Lọc 9 | [FE] Gõ chữ "a" và dấu "-" vào ô Số thứ tự | Ô không nhận ký tự đó | PENDING | |
| E25 | Lọc 9 | [FE] Ô Số thứ tự có số và Phân hệ đang chọn FIN-13; xóa trống ô Số thứ tự rồi rời ô | Danh sách lọc lại theo khoảng ngày và Phân hệ FIN-13 | PENDING | |
| E26 | Lọc 3 | [e2e] Chọn tài khoản đã khóa ở ô Người thao tác | Ra các dòng người đó đã thao tác trước khi bị khóa | PENDING | |
| E27 | Mạng chậm | [FE] Đổi ô Thao tác hai lần liên tiếp; trả lời của lần đầu tới sau trả lời của lần hai | Danh sách hiện kết quả của lần chọn sau cùng | PENDING | |
| E28 | Bàn phím | [FE] Gõ mã vào ô Mã truy vết, bấm Enter rồi rời ô | Chỉ có một lời gọi cho giá trị đó | PENDING | |
| R06 | E2 | [FE][Chrome] Đang xem kết quả 06/01/2027 đến 12/01/2027; đổi Từ ngày thành 13/01/2027 | Hiện câu E2; không có lời gọi mới; danh sách giữ nguyên; hiện "Kết quả của lần lọc trước, 06/01/2027 – 12/01/2027" | PENDING | |
| R07 | E2 | [FE] Đang xem kết quả lọc theo Số thứ tự; sửa Từ ngày sau Đến ngày rồi xóa trống ô Số thứ tự | Hiện câu E2; danh sách giữ nguyên; chỉ hiện "Kết quả của lần lọc trước" | PENDING | |
| R08 | E3 | [FE] Xóa trống Từ ngày rồi rời ô (ô Số thứ tự trống) | Ô đỏ, hiện "Chưa nhập Từ ngày. Hãy nhập Từ ngày"; không lọc; danh sách giữ nguyên kèm câu "Kết quả của lần lọc trước, {từ ngày} – {đến ngày}" | PENDING | |
| R09 | E3 | [FE] Xóa trống Đến ngày rồi rời ô | Ô đỏ, hiện "Chưa nhập Đến ngày. Hãy nhập Đến ngày"; không lọc; giữ kết quả cũ kèm câu như trên | PENDING | |
| R10 | E3 | [FE] Gõ Từ ngày "31/02/2027" rồi Enter | Ô đỏ, hiện "Từ ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy"; không lọc; giữ kết quả cũ kèm câu như trên | PENDING | |
| R11 | E3 | [FE] Gõ Đến ngày "2027-01-12" rồi rời ô | Ô đỏ, hiện "Đến ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy"; không lọc; giữ kết quả cũ kèm câu như trên | PENDING | |
| R12 | E2, E3 | [FE] Sau câu E2, sửa Từ ngày về 06/01/2027 | Câu báo và dấu đỏ mất ngay; danh sách lọc lại; câu "Kết quả của lần lọc trước" mất | PENDING | |
| R13 | E4 | [Chrome] Chọn tổ hợp lọc không dòng nào khớp | Hiện "Không tìm thấy kết quả phù hợp"; không có nút Thêm | PENDING | |
| R14 | Lọc 9 | [FE] Gõ 0 rồi Enter; lần khác gõ 000 | Hiện câu MSG-CHUNG-17 của ô Số thứ tự; không lọc; danh sách giữ nguyên | PENDING | |
| R15 | Lọc 9 | [FE] Dán "12a45" vào ô Số thứ tự | Hiện câu MSG-CHUNG-17 của ô Số thứ tự; không lọc | PENDING | |
| R16 | Lọc 9, E4 | [e2e][FE] Gõ số thứ tự lớn hơn số của dòng mới nhất | Danh sách rỗng, hiện câu E4 | PENDING | |
| R17 | E2 | [e2e] Gửi thẳng from=2027-01-13&to=2027-01-12 | 400 kèm mã lỗi của khoảng ngày; không đọc dữ liệu | PENDING | |
| R18 | E3 | [e2e] Gửi thẳng không có from hoặc không có to, không có seq | 400 | PENDING | |
| R19 | E3 | [e2e] Gửi thẳng from=2027-02-31; from=abc | 400 | PENDING | |
| R20 | Lọc 7 | [e2e][FE] Gửi thẳng traceId dài 65 ký tự | 400 kèm mã lỗi quá dài và tên ô; màn hình hiện hộp MSG-CHUNG-21 "Mã truy vết tối đa 64 ký tự. Hãy rút gọn" | PENDING | |
| R21 | Lọc 8 | [e2e][FE] Gửi thẳng subject dài 101 ký tự | 400 kèm mã lỗi quá dài và tên ô; màn hình hiện hộp MSG-CHUNG-21 "Bản ghi bị tác động tối đa 100 ký tự. Hãy rút gọn" | PENDING | |
| R22 | Lọc 9 | [e2e] Gửi thẳng seq=0; seq=abc; seq có 19 chữ số | 400 | PENDING | |
| R23 | Lọc 4, 5, 6, 10 | [e2e] Gửi thẳng module=FIN-99; action=HACK; objectType=NOPE; source=X | 400 cho từng trường hợp | PENDING | |
| R24 | YC chung 7 | [FE] Lần đọc danh sách của ô Người thao tác lỗi | Ô hiện câu báo kèm nút đọc lại; các ô lọc khác và danh sách vẫn dùng được | PENDING | |

### Chi tiết một dòng

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H39 | Bước 5 | [Chrome] Bấm vào dòng Sửa đối tác DT00125 | Vùng "Chi tiết dòng nhật ký" hiện dưới danh sách, gồm: Thời điểm, Số thứ tự, Pháp nhân, Người thao tác, Thao tác, Phân hệ, Loại đối tượng, Bản ghi bị tác động, Địa chỉ IP, Trình duyệt và thiết bị, Mã truy vết, Nguồn, và bảng so sánh; không hiện Mã kiểm tra dòng | PENDING | |
| H40 | Bước 5 | [e2e] KTT gọi GET /audit-logs/:seq của một dòng Sửa đối tác | 200; đủ các trường trên; không có trường hash; giá trị trước, sau là danh sách trường đã có tên và giá trị hiển thị | PENDING | |
| H41 | Dữ liệu 2a | [e2e][FE] Mở dòng cấp lại mật khẩu của một người giữ vai trò ở HL và MD; mở dòng Sửa đối tác | Dòng đầu: Pháp nhân "Dùng chung", Pháp nhân liên quan "Hoàn Long, Mindra"; dòng sau không có mục Pháp nhân liên quan | PENDING | |
| H42 | Dữ liệu 3a | [e2e][FE] Mở dòng do lệnh quản trị dựng sẵn ghi | Hiện Người chạy lệnh, văn bản: họ tên người chạy, số và ngày văn bản; Nguồn "Lệnh quản trị dựng sẵn" | PENDING | |
| H43 | UC-01 A9 | [FE] Mở dòng do việc chạy theo lịch ghi | Người thao tác "Hệ thống"; Địa chỉ IP và Trình duyệt, thiết bị để trống; Nguồn "Việc chạy theo lịch" | PENDING | |
| H44 | Dữ liệu 13 | [FE] Bảng test đi hết năm giá trị của EAuditSource | Mỗi giá trị hiện đúng tên của bảng Dữ liệu của một dòng nhật ký, dòng 13 | PENDING | |
| H45 | Bước 5 | [Chrome] Mở dòng Sửa đối tác đổi Số ngày được nợ mặc định từ 30 sang 45 | Bảng so sánh có mỗi trường một dòng: tên trường tiếng Việt, giá trị trước, giá trị sau; dòng Số ngày được nợ mặc định được tô nổi (30, 45) | PENDING | |
| H46 | A2 | [e2e][FE] Mở dòng Thêm | Cột giá trị trước để trống ở mọi dòng của bảng so sánh | PENDING | |
| H47 | A2 | [e2e][FE] Mở dòng Xóa | Cột giá trị sau để trống; cột giá trị trước có đủ giá trị trước khi xóa | PENDING | |
| H48 | A2 | [e2e][FE] Mở dòng Đăng nhập | Không có bảng so sánh; các thông tin khác vẫn hiện | PENDING | |
| H49 | QT-05 | [e2e][FE] Mở dòng Xuất | Cột giá trị trước trống; giá trị sau có điều kiện lọc và số dòng đã xuất | PENDING | |
| H50 | STT 16 | [e2e][FE] Mở dòng Bị từ chối | Giá trị sau có Đường dẫn, việc bị từ chối, lý do (tên tiếng Việt); cột giá trị trước trống | PENDING | |
| H51 | QT-06 | [Chrome] Mở chi tiết bằng tài khoản KTT, rồi TGĐ | Góc khung ghi "Không sửa, không xóa được"; không có nút sửa, xóa dòng nhật ký ở danh sách lẫn chi tiết | PENDING | |
| H52 | QT-11 c | [e2e] Mở dòng Sửa hồ sơ nhân viên đổi số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương | Bốn số, cả trước lẫn sau, chỉ hiện 4 chữ số cuối; response không chứa số đầy đủ và không chứa bản mã | PENDING | |
| H53 | QT-11 c | [e2e] Mở dòng Sửa đối tác loại Cá nhân đổi số giấy tờ, số giấy tờ khác, mã số thuế, số tài khoản ngân hàng | Các số chỉ hiện 4 chữ số cuối; response không chứa số đầy đủ | PENDING | |
| H54 | QT-11 c | [e2e] Mở dòng đổi số tài khoản nguồn tiền từ 0011009876543 sang 0011001234567 | Hiện "*********6543" và "*********4567" | PENDING | |
| H55 | QT-11 d | [Chrome] Mở ba dòng có số bị che bằng KTT và TGĐ | Không có nút "Hiện" ở bất kỳ đâu trên màn | PENDING | |
| H56 | Bước 6 | [Chrome] Mở dòng Sửa đối tác, bấm "Mở bản ghi" | Tới trang chi tiết của đối tác đó | PENDING | |
| H57 | QT-05 | [e2e] Dòng đổi vai trò ghi lúc tên còn là Người lập phiếu; nay tên hiển thị là Nhân viên | Bảng so sánh giữ tên lúc ghi (Người lập phiếu); mục Bản ghi bị tác động hiện "Nhân viên (Người lập phiếu)" | PENDING | |
| H58 | Bàn phím | [FE] Đang xem chi tiết dòng A, bấm dòng B; rồi đổi một ô lọc làm dòng B không còn trong danh sách | Chi tiết đổi sang dòng B, dòng B được tô là đang chọn; sau khi lọc, vùng chi tiết ẩn đi, không còn hiện dòng không có trong danh sách | PENDING | |
| H59 | Bàn phím | [FE] Tab tới một dòng của bảng rồi bấm Enter | Vùng chi tiết của dòng đó hiện dưới danh sách; tiêu điểm vẫn ở dòng vừa chọn | PENDING | |
| E29 | DEC-002 | [e2e] Dòng ghi trước US-01, số CCCD đang lưu ở dạng mã hóa | Vẫn chỉ hiện 4 chữ số cuối; response không chứa bản mã | PENDING | |
| E30 | QT-11 c | [e2e] Số bị che dài 3 ký tự; số bị che trống | Hiện theo hàm che dùng chung (không lộ thêm ký tự); giá trị trống hiện ô trống | PENDING | |
| E31 | QT-11 e | [e2e] Người có Xem FIN-21 và Xem FIN-13 nhưng không được thấy dòng lương mở dòng Sửa bút toán có dòng lương | Dòng lương gộp thành mỗi tài khoản một dòng tổng, ghi "Nhân viên (đã ẩn)", ở cả giá trị trước và sau | PENDING | |
| E32 | Bước 5 | [FE] Dòng Sửa có 10 trường, chỉ 1 trường đổi | Chỉ dòng của trường đổi được tô nổi; chỗ tô nổi có thêm dấu hiệu ngoài màu | PENDING | |
| E33 | UI | [Chrome] Giá trị trước là ghi chú 1.000 ký tự có xuống dòng và mã HTML | Chữ hiện nguyên văn, xuống dòng trong ô, không tràn khung, không chạy thành mã | PENDING | |
| E34 | QUGD mục 1 | [FE] Dòng Sửa có trường ngày, số tiền, tỷ lệ, có hoặc không | Ngày dd/mm/yyyy; số có dấu chấm phân cách nghìn, dấu phẩy thập phân; có hoặc không hiện bằng chữ theo ngôn ngữ | PENDING | |
| E35 | Bước 5 | [FE] Trường có giá trị trước trống, giá trị sau có | Ô giá trị trước để trống, dòng được tô nổi | PENDING | |
| E36 | Bước 5 | [e2e] Dòng Sửa đổi ngân hàng, phòng ban hoặc người phụ trách (giá trị lưu là mã định danh) | Bảng so sánh hiện tên của bản ghi được dẫn tới, không hiện mã định danh nội bộ | PENDING | |
| E37 | Mạng chậm | [FE] Bấm dòng A rồi bấm ngay dòng B; trả lời của A tới sau | Vùng chi tiết hiện dòng B | PENDING | |
| E38 | Điều hướng | [FE] Mở thẳng địa chỉ màn Nhật ký kèm seq=10245 (đường dẫn US-12 sẽ dùng) | Ô Số thứ tự có 10245, danh sách có dòng đó | PENDING | |
| E39 | A4 | [e2e][Chrome] Mở dòng Xóa của một bản ghi đã xóa | Không có nút "Mở bản ghi"; hiện "Bản ghi đã bị xóa nên không mở được. Lịch sử của bản ghi vẫn xem được" | PENDING | |
| E40 | Bước 6 | [FE] Mở dòng Đăng nhập (không có bản ghi bị tác động) | Không có nút "Mở bản ghi", không có câu A4 | PENDING | |
| R25 | A3 | [e2e][Chrome] Kế toán HL (không có Xem FIN-01) mở dòng Sửa người dùng | Nút "Mở bản ghi" mờ, không bấm được; rê chuột hoặc đưa tiêu điểm vào thì hiện câu A3 | PENDING | |
| R26 | E5 | [e2e][Chrome] KTT (không có Xem FIN-01) mở dòng quản trị viên gán vai trò | Không có bảng so sánh; hiện câu MSG-CHUNG-56 tại chỗ; Thời điểm, Người thao tác, Thao tác, Loại đối tượng, Bản ghi vẫn hiện; response không có giá trị trước, sau | PENDING | |
| R27 | QT-11 a | [e2e] Người có Xem FIN-21 ở HL và MD, có Xem FIN-13 ở HL, không có ở MD; đang làm việc ở HL, mở dòng Ghi sổ của MD | Giá trị trước, sau bị ẩn, hiện câu MSG-CHUNG-56 (quyền xét tại pháp nhân của dòng) | PENDING | |
| R28 | QT-11 a | [e2e] Cùng người, dòng Sửa đối tác (Dùng chung): mở khi đang làm việc ở pháp nhân có Xem FIN-03, rồi ở pháp nhân không có | Lần đầu thấy giá trị; lần sau bị ẩn kèm câu MSG-CHUNG-56 (dòng Dùng chung xét tại pháp nhân đang làm việc) | PENDING | |
| R29 | QT-11 b | [e2e] Người có Xem FIN-01, không có Xem FIN-01-HR mở dòng Sửa hồ sơ nhân viên | Giá trị trước, sau bị ẩn kèm câu MSG-CHUNG-56 | PENDING | |
| R30 | Câu hỏi 2 | [e2e] Mở dòng có cột Phân hệ trống và có giá trị sau (Khóa tạm, Xóa theo hạn lưu) | Người có Xem FIN-21 thấy giá trị sau của dòng (BA chọn A ở issue #135, đặc tả v2.51); số phải che vẫn che | PENDING | |
| R31 | YC chung 7 | [FE] Lần đọc chi tiết lỗi mạng | Trong vùng chi tiết hiện câu MSG-CHUNG-35 kèm "Tải lại"; danh sách phía sau còn nguyên | PENDING | |
| R32 | Bảo mật | [e2e] GET /audit-logs/:seq với số không có dòng nào | 404 | PENDING | |
| R33 | QT-06 | [e2e] KTT, TGĐ, quản trị viên gửi PUT, PATCH, DELETE tới /audit-logs/:seq và POST tới /audit-logs | 404 hoặc 405 cho từng lời gọi; dòng nhật ký giữ nguyên; chuỗi mã kiểm tra không đổi | PENDING | |

### Thiếu quyền, mục menu và phạm vi dữ liệu

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H60 | Quyền | [FE][Chrome] Kế toán HL (chỉ có Xem FIN-21) mở menu Quản trị | Thấy mục "Nhật ký" ở thanh Quản trị và ở trang tổng quan Hệ thống; bấm thì mở màn Nhật ký | PENDING | |
| H61 | Quyền | [FE] Vai trò chỉ có ô Xem FIN-21 (không có ô của FIN-01, FIN-01-HR) | Mục menu bên tới Quản trị hiện, vì nay ô đó mở được màn Nhật ký | PENDING | |
| H62 | E1 | [FE][Chrome] Quản trị viên mở menu Quản trị | Không có mục "Nhật ký"; ở chỗ mục đó hiện chữ xám đúng câu của E1 | PENDING | |
| H63 | Quyền | [e2e] Kế toán HL (chỉ Xem), TGĐ HL, KTT lần lượt gọi GET /audit-logs, GET /audit-logs/:seq, GET /audit-logs/filter-options | 200 cho cả ba người, cả ba route | PENDING | |
| H64 | Quyền | [e2e][Chrome] Pháp nhân đang làm việc đã ngừng hoạt động; KTT mở màn Nhật ký, lọc, mở chi tiết | Xem được như thường: 200, không có câu chặn | PENDING | |
| H65 | Quyền | [e2e] Kế toán HL đi từ menu tới màn, lọc ba lần, mở hai chi tiết | Không có dòng Bị từ chối nào được ghi; việc xem không sinh dòng nhật ký | PENDING | |
| E41 | Quyền | [e2e] Người có Xem FIN-03 ở HL, không có ở MD; chuyển pháp nhân đang làm việc sang MD ở một tab, rồi ở tab cũ mở lại dòng Sửa đối tác | Lời gọi ở tab cũ xét theo pháp nhân đang làm việc mới của phiên: giá trị bị ẩn | PENDING | |
| R34 | E1 | [FE][Chrome] Quản lý HL (không ô nào của FIN-21) mở thẳng đường dẫn màn Nhật ký | Không thấy màn Nhật ký, không có lời đọc dữ liệu nào; hiện đúng câu "Bạn không có quyền xem nhật ký tại Hoàn Long. Hãy liên hệ quản trị viên"; nơi hiện câu: giữ cách của FIN-01 US-16 (về Trang chủ, hộp thông báo) cho tới khi có trả lời câu hỏi 1 | PENDING | |
| R35 | E1 | [FE][Chrome] Quản trị viên mở thẳng đường dẫn màn Nhật ký | Hiện đúng câu "Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu"; dưới câu có liên kết "Về trang Người dùng", bấm thì tới trang Người dùng; nơi hiện câu như case trên | PENDING | |
| R36 | E1 | [FE] Quản lý đang làm việc ở Mindra mở thẳng đường dẫn | Câu ghi "tại Mindra" (tên pháp nhân đang làm việc) | PENDING | |
| R37 | E1, STT 16 | [e2e] Quản lý HL mở thẳng đường dẫn một lần; rồi tải lại Trang chủ, đóng hộp, quay lại cửa sổ | Đúng một dòng Bị từ chối: Phân hệ FIN-21, Loại đối tượng Màn hình, pháp nhân đang làm việc, giá trị sau có đường dẫn, việc bị từ chối, lý do; các việc sau không ghi thêm | PENDING | |
| R38 | Quyền | [e2e][FE] Người có ô Xuất dữ liệu FIN-21 mà không có ô Xem | Mục "Nhật ký" không hiện; mở thẳng như Quản lý; GET /audit-logs trả 403 | PENDING | |
| R39 | Quyền | [Chrome] Sau khi bị từ chối, bấm Back | Không quay lại địa chỉ vừa bị từ chối; tải lại trang thì câu báo không hiện lại | PENDING | |
| R40 | Quyền | [e2e] Chưa đăng nhập gọi ba route | 401 cho cả ba; không ghi dòng nào | PENDING | |
| R41 | Quyền | [e2e] Quản lý HL gọi thẳng GET /audit-logs; GET /audit-logs/:seq; GET /audit-logs/filter-options | 403 mỗi lời gọi, không có dữ liệu; mỗi lời gọi ghi đúng một dòng Bị từ chối | PENDING | |
| R42 | Quyền | [e2e] Quản trị viên gọi thẳng GET /audit-logs | 403; một dòng Bị từ chối | PENDING | |
| R43 | A1 | [e2e] TGĐ HL (không giữ vai trò ở MD) đọc danh sách; Giám đốc MD đọc danh sách | TGĐ HL không có dòng của MD; Giám đốc MD không có dòng của HL; cả hai đều có dòng Dùng chung | PENDING | |
| R44 | QT-10 c | [e2e] Người giữ Kế toán ở HL và Xem báo cáo ở MD đọc danh sách | Không có dòng của MD | PENDING | |
| R45 | Quyền | [e2e] TGĐ HL gửi thẳng companyId của MD | Danh sách rỗng; không lộ dòng của MD | PENDING | |
| R46 | Quyền | [e2e][FE] TGĐ HL gõ số thứ tự của một dòng của MD | Danh sách rỗng, hiện câu E4, không khác trường hợp số không khớp dòng nào | PENDING | |
| R47 | Quyền | [e2e] TGĐ HL gọi GET /audit-logs/:seq của dòng MD | 404, giống hệt số không tồn tại | PENDING | |
| R48 | Quyền | [e2e] TGĐ HL gửi GET /audit-logs kèm tiêu đề x-company-id của MD | Phạm vi không đổi: không có dòng của MD | PENDING | |
| R49 | Quyền | [e2e] TGĐ HL sắp theo từng cột và lọc theo từng ô | Tổng số dòng và từng trang không bao giờ tính dòng của MD | BYPASS: chủ dự án quyết ngày 31/12/2026 không sắp theo cột, danh sách chỉ xếp theo thời gian | |
| R50 | Quyền | [e2e] Người đã nghỉ việc mà tài khoản còn mở gọi GET /audit-logs | Bị từ chối với mã RESIGNED_PROFILE_ONLY | PENDING | |
| R51 | Quyền | [e2e] Người đang dùng mật khẩu tạm chưa đổi gọi GET /audit-logs | Bị từ chối theo luật mật khẩu tạm của FIN-01 | PENDING | |
| R52 | Quyền | [e2e][FE] Vai trò của người đang xem bị đổi; người đó đổi ô lọc | Phiên kết thúc, lời gọi bị từ chối; màn hình về trang đăng nhập kèm câu của FIN-01 | PENDING | |
| R53 | Quyền | [FE] Ô Xem FIN-21 của vai trò bị tắt khi người dùng đang ở màn Nhật ký; người đó đổi ô lọc | Máy chủ trả 403; màn hình không còn hiện dữ liệu nhật ký và báo không có quyền theo cách của FIN-01 US-16; trình duyệt không gửi thêm lời báo màn hình (không có dòng Bị từ chối thứ hai) | PENDING | |
| R54 | Quyền | [FE] Phiên hết hạn khi đang xem; người dùng đổi ô lọc hoặc bấm Back | Về trang đăng nhập, không hiện dữ liệu cũ | PENDING | |
| R55 | Quyền | [FE] Người khác đăng nhập ở tab thứ hai của cùng trình duyệt; quay lại tab Nhật ký | Tab cũ không hiện nhật ký dưới tên người mới: theo cơ chế của FIN-01 US-17 | PENDING | |
| R56 | Quyền | [FE] Đăng xuất ở tab khác rồi đổi ô lọc ở tab Nhật ký | Về trang đăng nhập | PENDING | |

### Giao diện, điều hướng, ngôn ngữ

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H66 | UI | [Chrome] 1440, KTT, màn Nhật ký có dữ liệu | Khớp khung Figma 1667:211141: tiêu đề, thanh Quản trị, vùng bộ lọc, bảng bảy cột, phân trang | PENDING | |
| H67 | UI | [Chrome] Nhìn vùng bộ lọc, mở phần bộ lọc khác | Mười ô đúng tên và thứ tự của bảng Điều kiện lọc nhật ký, nút "Xóa lọc", dòng chữ xám; khớp khung 1777:66966 và 1777:69457 | PENDING | |
| H68 | UI | [FE] Màn vừa mở | Hai ô ngày là 7 ngày gần nhất; sáu ô chọn là "Tất cả"; ba ô gõ trống; sắp theo Thời điểm giảm dần; trang 1; khung chi tiết đóng | PENDING | |
| H69 | UI | [Chrome] 1440, mở chi tiết một dòng Sửa | Khớp khung Figma 1665:68151 | PENDING | |
| H70 | UI | [FE] Đang chờ lần tải đầu | Bảng hiện trạng thái chờ; bộ lọc đã hiện | PENDING | |
| H71 | UI | [Chrome] Đổi sang tiếng Anh, mở màn, mở bộ lọc, mở chi tiết một dòng Sửa, gây lỗi E2 | Mọi chữ là tiếng Anh, gồm tên cột, ô lọc, tên thao tác, phân hệ, loại đối tượng, nguồn, tên trường của bảng so sánh, câu báo; không còn chữ tiếng Việt cố định; chữ dài không làm vỡ bố cục | PENDING | |
| H72 | UI | [Kiểm tĩnh] pnpm i18n:check; bảng test đi hết loại đối tượng và thao tác | Mọi khóa mới có ở cả hai ngôn ngữ; mỗi loại đối tượng và mỗi thao tác có tên ở cả hai ngôn ngữ | PENDING | |
| H73 | UI | [Chrome] Đọc cây truy cập của màn và của khung chi tiết | Mỗi ô lọc có nhãn; bảng có tiêu đề cột; tiêu đề cột sắp xếp là nút có tên; vùng chi tiết và bảng so sánh có tiêu đề; dòng đang chọn được báo là đang chọn; câu lỗi gắn với ô; nhãn cảnh báo có chữ, không chỉ có màu | PENDING | |
| H74 | UI | [Chrome] Bấm Tab từ đầu vùng bộ lọc | Tiêu điểm đi theo thứ tự ô 1 đến 10 của bảng Điều kiện lọc nhật ký, rồi "Xóa lọc", rồi bảng | PENDING | |
| H75 | UI | [Chrome] KTT mở thẳng địa chỉ màn Nhật ký; mở ở tab mới | Màn mở như bước 1 | PENDING | |
| H76 | UI | [Chrome] Đã lọc theo Phân hệ rồi tải lại trang | Bộ lọc, cách sắp, trang và dòng đang mở còn nguyên vì nằm trên địa chỉ (quy ước của repo); mở màn từ menu thì về mặc định của bước 1 | PENDING | |
| H77 | UI | [Chrome] Từ chi tiết bấm "Mở bản ghi", rồi bấm Back; rồi Forward | Back về màn Nhật ký, dữ liệu được đọc lại; Forward tới lại trang bản ghi; phiên được kiểm lại ở mỗi lần | PENDING | |
| H78 | Responsive | [Chrome] 1440: danh sách | Khớp Figma; bảng không cuộn ngang | PENDING | |
| H79 | Responsive | [Chrome] 768: danh sách, bộ lọc | Không vỡ: trang không cuộn ngang, bảng cuộn ngang trong khung của nó, mười ô lọc và "Xóa lọc" bấm được | PENDING | |
| H80 | Responsive | [Chrome] 375: danh sách, bộ lọc | Không vỡ như trên; phân trang bấm được | PENDING | |
| H81 | Responsive | [Chrome] 1440: vùng chi tiết và bảng so sánh | Khớp Figma | PENDING | |
| H82 | Responsive | [Chrome] 768: khung chi tiết có bảng so sánh 20 trường | Vùng chi tiết xếp lại theo bề rộng, không cắt chữ; nút "Mở bản ghi" bấm được; bảng so sánh cuộn ngang trong khung của nó | PENDING | |
| H83 | Responsive | [Chrome] 375: khung chi tiết có bảng so sánh 20 trường | Như trên; ba cột của bảng so sánh đọc được, không đè nhau | PENDING | |
| E42 | UI | [Chrome] 1440: khoảng ngày sai; không có dòng khớp; dòng Xóa của bản ghi đã xóa; dòng có số che; giá trị bị ẩn | Khớp lần lượt các khung 1665:68947, 1665:69030, 1665:69077, 1764:447034, 1665:68824 | PENDING | |
| E43 | UI | [Chrome] 1440, quản trị viên mở thẳng đường dẫn | So với khung 1665:69225 sau khi có trả lời câu hỏi 1 | PENDING | |
| E44 | UI | [Chrome] Phóng trình duyệt 75% và 150% | Không vỡ: không cuộn ngang cả trang, không đè, không cắt chữ | PENDING | |
| E45 | UI | [Chrome] Chủ đề tối | Nhãn, chỗ tô nổi và chữ xám đủ tương phản; không còn màu viết tay | PENDING | |

### Bổ sung sau khi chủ dự án duyệt D3, D11 (30/12/2026)

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| E46 | D3, câu hỏi 5 | [e2e] Đối tác DT00125 có một dòng Sửa, rồi đổi tên, rồi có thêm một dòng Sửa | Cột Bản ghi bị tác động: dòng trước lần đổi tên hiện tên cũ, dòng đổi tên và dòng sau hiện tên mới; lọc theo mã DT00125 ra cả ba dòng | PENDING | |
| E47 | D3 | [e2e] Dòng ghi trước story này (chưa có nhãn lưu theo dòng) của một bản ghi còn tồn tại | Cột Bản ghi bị tác động hiện mã và tên hiện tại của bản ghi; ô lọc Bản ghi bị tác động không tìm ra dòng này | PENDING | |
| R57 | D11 | [e2e] Kế toán HL (chỉ có Xem FIN-21 ở HL) đọc danh sách của ô Người thao tác; có một người chỉ giữ vai trò ở MD, một người đã bị gỡ hết vai trò ở HL nhưng từng sửa dữ liệu của HL, một tài khoản HL đã khóa | Danh sách không có người chỉ thuộc MD; có người từng thao tác trên dữ liệu của HL và có tài khoản đã khóa kèm nhãn "Đã khóa"; gửi thẳng actorId của người chỉ thuộc MD thì chỉ ra dòng Dùng chung của người đó | PENDING | |

### Liên story (chủ dự án dặn ghi vào TC của US-02, 31/12/2026)

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H84 | Liên story | [Chrome] Bấm Đăng xuất rồi đăng nhập lại bằng KTT, mở màn Nhật ký (cần US-01) | Có dòng Đăng xuất của lần vừa rồi: Pháp nhân "Dùng chung", Loại đối tượng "Tài khoản người dùng", Bản ghi bị tác động trống, Phân hệ trống | PENDING | |
| H85 | Liên story | [Chrome] Ở trang một đối tác loại Cá nhân bấm "Hiện" số giấy tờ (FIN-03 US-07), rồi mở màn Nhật ký | Có một dòng Hiện trên đối tác đó; giá trị sau là tên trường đã hiện; không chỗ nào trên màn Nhật ký hiện số đầy đủ | PENDING | |
| H86 | Liên story | [Chrome] Kế toán HL mở thẳng địa chỉ trang Vai trò và quyền (thiếu quyền, FIN-01 US-16), rồi KTT mở màn Nhật ký | Có đúng một dòng Bị từ chối của kế toán đó, giá trị sau có đường dẫn vừa mở | PENDING | |
| H87 | Liên story | [Chrome] Lọc Phân hệ ở màn Nhật ký rồi bấm Xuất Excel (cần US-03) | Tệp có đúng các dòng khớp bộ lọc đang xem; dòng trong tệp luôn xếp theo thời gian, mới nhất ở trên, dù màn hình đang sắp theo cột khác (US-03 đã chốt); cột Phân hệ, Bản ghi bị tác động giống trên màn hình | PENDING | |
| H88 | Liên story | [Chrome] Từ chi tiết một dòng bấm "Xem lịch sử bản ghi"; làm lại với dòng Xóa của bản ghi đã xóa (cần US-04) | Khung lịch sử bên phải mở trên màn Nhật ký, liệt kê các dòng của cùng bản ghi; với bản ghi đã xóa nút vẫn bấm được | PENDING | |
| H89 | Liên story | [Chrome] Ở chi tiết một sự cố Lệch chuỗi nhật ký bấm "Mở dòng nhật ký" (cần US-12) | Màn Nhật ký mở, ô Số thứ tự điền sẵn số của dòng, danh sách có đúng dòng đó | PENDING | |
| E48 | Liên story | [Chrome] Quản trị viên đổi tên hiển thị của một vai trò (FIN-01 US-08), rồi KTT mở màn Nhật ký, lọc Loại đối tượng Vai trò | Dòng cũ của vai trò đó hiện "tên hiển thị mới (tên gốc)" ở cột Bản ghi bị tác động; bảng so sánh của dòng cũ giữ tên lúc ghi | PENDING | |
| R58 | Liên story | [Chrome] Kế toán HL đang mở màn Nhật ký; quản trị viên tắt ô Xem FIN-21 của vai trò Kế toán (FIN-01 US-08); kế toán đổi một ô lọc | Lần lọc bị từ chối, kế toán không còn thấy dữ liệu nhật ký; mục Nhật ký mất khỏi menu của kế toán | PENDING | |

### Thứ tự của danh sách (chủ dự án quyết 31/12/2026: không sắp theo cột)

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H90 | Bước 2 | [e2e] Ba dòng trong khoảng ngày: một dòng cũ, hai dòng cùng một thời điểm | Dòng mới nhất ở trên; hai dòng cùng thời điểm thì dòng có số thứ tự lớn hơn ở trên | PENDING | |
| H91 | UI | [FE] Mở màn, xem hàng tiêu đề của bảng | Bảy tiêu đề cột là chữ thường, không bấm được, không có mũi tên; request không mang sort, direction | PENDING | |
| R59 | Bước 2 | [e2e] Gửi thẳng sort=action&direction=asc | 400 VALIDATION_FAILED, không đọc dữ liệu | PENDING | |

### Đặc tả v2.51 (commit 764e741, BA trả lời issue #130 đến #138)

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H92 | Nút "Mở bản ghi" | [Chrome] Mở dòng của một tên gọi khác của đối tác; của một ô ma trận quyền; của một liên kết tệp gắn vào bút toán; bấm "Mở bản ghi" | Lần lượt tới trang chi tiết đối tác, trang vai trò, trang bút toán được gắn tệp | PENDING | |
| H93 | Nút "Mở bản ghi" | [Chrome] KTT đang làm việc ở Hoàn Long, có Xem FIN-13 ở Mindra, mở dòng của một bút toán Mindra rồi bấm "Mở bản ghi" | Finny chuyển pháp nhân đang làm việc sang Mindra rồi mở bút toán đó | PENDING | |
| H94 | QT-09 | [e2e] Bút toán nháp có số chứng từ PKT-2027-00012 được thêm rồi ghi sổ thành BT-2027-00012 | Dòng Thêm hiện PKT-2027-00012; dòng Ghi sổ và các dòng sau hiện BT-2027-00012 | PENDING | |
| H95 | Lọc 5 | [FE] Sau khi có code của US-01: mở ô Thao tác | Có "Đăng xuất"; tổng cộng 24 giá trị | PENDING | |
| E49 | QT-09 | [e2e] Bút toán nháp của lần nhập bù lương tháng 03/2026 chưa có số bút toán lẫn số chứng từ; bút toán nháp của lần nhập tệp so-nhat-ky-chung-07-2025.xlsx | Cột Bản ghi bị tác động hiện "Chưa có số · Lần nhập lương tháng 03/2026" và "Chưa có số · Lần nhập tệp so-nhat-ky-chung-07-2025.xlsx" | PENDING | |
| E50 | Lọc 8 | [e2e] Đối tác DT00125 "Công ty Minh An"; gõ "Minh An" vào ô Bản ghi bị tác động, rồi gõ "DT00125" | Gõ tên: không ra dòng nào (ô này chỉ tìm theo mã hoặc số nằm trên dòng); gõ mã: ra các dòng của đối tác | PENDING | |
| E51 | Lọc 8 | [e2e] Gõ số bút toán BT-2027-00012 của bút toán đã ghi sổ | Ra dòng Ghi sổ và các dòng sau; không ra các dòng lúc bút toán còn nháp (các dòng đó mang số chứng từ) | PENDING | |
| E52 | Bước 5 | [Chrome] Mở dòng Sửa đối tác và dòng Sửa hồ sơ nhân viên | Tên trường ở bảng so sánh là nhãn của ô trên trang chi tiết của phân hệ gốc; giá trị hiện như trên màn gốc; tên loại đối tượng trùng ở cột, ô lọc và bảng so sánh | PENDING | |
| E53 | QT-10 | [e2e] Dòng Khóa tạm và dòng Xóa theo hạn lưu ghi mới (cột Phân hệ trống, US-01) và dòng cũ cùng thao tác (Phân hệ FIN-01, FIN-01-HR); dòng Lệch sổ mới (không có giá trị trước, giá trị sau có lockedLedgerHash) | Dòng mới: ai có Xem FIN-21 và thấy dòng đều xem được giá trị; dòng cũ: theo quyền ở phân hệ ghi trên dòng; dòng Lệch sổ hiện cột trước trống | PENDING | |
| R60 | Nút "Mở bản ghi" | [FE] Mở dòng của một lượt chạy việc theo lịch | Không hiện nút "Mở bản ghi" | PENDING | |
| R61 | Nút "Mở bản ghi" | [Chrome] Người xem không có Xem tại pháp nhân của bản ghi mở dòng của bản ghi đó | Nút mờ; rê chuột vào thì hiện câu của A3 | PENDING | |
| R62 | E1 | [Chrome] Người chưa có pháp nhân đang làm việc mở thẳng đường dẫn màn Nhật ký | Về Hồ sơ của tôi, không về Trang chủ | PENDING | |
