Last run: 2026-12-30 (hai người sửa cùng lúc, TASK-1556: E170 đến E175). Trước đó: 2026-12-30 (email ghi nhận nghỉ việc và khóa do nghỉ việc, TASK-1551: H167). Trước đó: 2026-12-30 (ô Tài khoản người dùng, TASK-1531: H166). Trước đó: 2026-12-30 (lưu ý đổi email của người gửi, TASK-1532: H163, E165, E166). Trước đó: 2026-12-30 (nút của câu hỏi xác nhận nghỉ việc, TASK-1533: H164, H165, E164). Trước đó: 2026-12-29 (H145: chữ mặc định của ô Phòng ban); 2026-12-29 (H146 đến H149, E147 đến E151 của TASK-1480, 1481 và phần không có task); 2026-12-29 (H126, E126, E128 của TASK-1288 ô 28; R126, R127, E127 của TASK-1482); 2026-12-29 (H140 đến H144, E140 đến E146, R140 của TASK-1472, 1473, 1474, 1478, 1479); 2026-12-29 (H124, E125, sửa R48 của TASK-1471); 2026-12-29 (R124 của TASK-1469); 2026-12-29 (H122, H123, H125, E123, E124, R122, R123, chạy lại H77 của TASK-1470, TASK-1477); 2026-12-29 (H101 đến H109, E100 đến E112, R100 đến R109 của TASK-1460 đến TASK-1467); 2026-12-29 (H89, H90, E87, R88 của TASK-1458; E88 của TASK-1459); 2026-12-29 (rà soát đủ trường hợp 29/12/2026: E81, E82, E83, E84, E85, E86, R85, chạy bằng test frontend; giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend và trên Chrome, theo cột Kết quả). Trước đó: 2026-12-28 (rà soát 28/12/2026: ô ngày không hợp lệ, case mới R80, R81; hai người sửa cùng lúc, case mới E78). Trước đó: 2026-12-26
Last synced: 2026-12-29. Trước đó: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-08, system-jobs; sequences.md#9-đề-nghị-và-duyệt-đổi-tài-khoản-nhận-lương, #10-nghỉ-việc, #16-thêm-và-sửa-hồ-sơ-nhân-viên, #17-làm-việc-lại-và-xóa-hồ-sơ, #21-xóa-dữ-liệu-hết-hạn-và-báo-cáo-cuối-tháng -->
<!-- Nguồn của phần bổ sung TASK-1359 (2026-12-25): repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5f69317: QT-43.8, QT-21 b, mục 4.8 luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny, ngoại lệ 5a, 5k, 5l, câu 5i lý do 2, bảng Kiểm thêm khi nghiệm thu dòng 22, 43, 44, 47, Bảng 3.3b, 3.6, 3.8, 4.8, mục 4.12 bước 3; đã chép vào docs/product/release-0/fin-01 (uc-4-08, rules.md, sequences.md#16-thêm-và-sửa-hồ-sơ-nhân-viên), trừ câu 5i lý do 2 -->

Dữ liệu: lệnh cài đặt ban đầu (QT-47), Hoàn Long (HL) và Mindra (MDR). "NS" là Trưởng bộ phận nhân sự (vai trò Nhân sự tại HL và MDR, hồ sơ NV003 ở HL), "KTT" là Kế toán trưởng, "TGĐ HL", "GĐ MDR", "QTV" là quản trị viên nạp sẵn, "NV012" là hồ sơ Trưởng bộ phận QC ở MDR nối qc@mindra.vn. Case ghi "gọi API" kiểm ở máy chủ vì Figma chưa có khung (câu hỏi 2, 3, 4 của story). Case việc chạy theo giờ gọi thẳng việc với ngày giả lập. Case đồng thời (E01 đến E06, E21, E22) viết thành test e2e, chủ dự án chạy.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình Nhân viên, Hồ sơ của tôi, trang Đề nghị chờ tôi duyệt, API, việc 00:00, việc 02:00, báo cáo đầu tháng | 7/7 | H01, H34, H18, H07, H35, H44, H48 |
| Phân vùng | Trường của Bảng 4.8, 4.8b: thiếu, sai định dạng, trùng, trùng khác hoa thường, khoảng trắng đầu cuối, dấu cách và gạch trong số, quá dài, có dấu tiếng Việt | Đủ | R04–R10, R13, R36, R37, E12, E30, E34 |
| Biên | Độ dài: mã 30, họ tên 200, chức danh 100, tên chủ tài khoản 255, lý do 500 | 10/10 | E23, R36 |
| Biên | Số tài khoản 6–20, mã số thuế 10 hoặc 12, CCCD 12, BHXH 10 | Hai phía mỗi mốc | E24, R08, R10 |
| Biên | Tệp giấy tờ 20 MB | 2/2 | E19, R14 |
| Biên | Ngày: năm 2000 và năm sau của năm sau; nghỉ không trước vào làm; làm việc lại sau ngày nghỉ | Hai phía mỗi mốc | E14, E25, R24, R25 |
| Biên | Cảnh báo N1c hơn 90 ngày, về sau và về trước | 4/4 | E08, E26 |
| Biên | Hạn lưu 2 năm, 1 năm (QT-49a), 10 năm (QT-49) | Hai phía cho 2 năm, 1 năm; 10 năm một phía | E28, H44–H47 |
| Biên | Quá 90 ngày không đăng nhập (QT-46.6) | 2/2 | E29, H49 |
| Bảng quyết định | Vai trò duyệt (Bảng 3.2, QT-44.4, QT-44.5): hồ sơ thường, của KTT, cùng CCCD với KTT, không có người duyệt hợp lệ | 4/4 cột | H10, H13, H14 |
| Bảng quyết định | Quyền: Nhân sự, KTT, Kế toán có ô Sửa, QTV, không có quyền Xem, Nhân sự ở pháp nhân khác | 6/6 cột | H03, R01, R02, R03, R16, R17, R22, R28, R34 |
| Bảng quyết định | Việc 00:00 xét khóa: còn hồ sơ khác, pháp nhân ngừng hoạt động, làm việc lại cùng ngày, QTV cuối, TGĐ cuối, nhiều hồ sơ cùng ngày | 6/6 cột | H35–H42 |
| Trạng thái × thao tác | Hồ sơ: 4 trạng thái (Đang làm việc, có ngày nghỉ, Đã nghỉ việc, có ngày làm việc lại) × 7 thao tác ngày | 10/10 chuyển, 21/21 ô cấm | H24–H31, H35, H39, E20, R29–R32 |
| Trạng thái × thao tác | Đề nghị: 4 trạng thái × duyệt, từ chối, rút | 3/3 chuyển, 9/9 ô cấm | H16, H20, H23, R23, R33 |
| Thời gian | Hôm nay, đã qua, tương lai; 06:30 giờ Việt Nam; việc bị lỡ một ngày | Đủ | H24, H25, H28, H29, E07, E27 |
| Đồng thời | Gửi đề nghị, duyệt và rút, mã và CCCD trùng, nối tài khoản, việc 00:00, hủy nghỉ việc cùng việc 00:00, xóa cùng ghi tham chiếu | 7/7 | E01–E06, E21, E22 |
| Phụ thuộc ngoài | Email (hàng chờ gửi lại FIN-04 QT-28.1), nơi lưu tệp | 2/2 | E32, R35 |
| Danh sách | Bảng 3.8: tìm theo mã, họ tên không dấu; lọc phòng ban, trạng thái và ba bộ lọc; sắp theo mã; rỗng; trang 50 dòng | Đủ; biên 50, 51 | H50, E30, E31, E35 |
| Nhánh biểu đồ | #9, #10, #16, #17, #21 trong phạm vi | Đủ | Cột Nhánh |
| Error guessing | Thẻ HTML trong dữ liệu đưa vào email | 1/1 | E33 |
| Ngoài phạm vi | #9 opt nhắc lại 08:00 (QT-44.7); #10 opt còn tạm ứng (QT-23.3), opt đang là trưởng phòng (tin Lark) | — | `out_of_scope` của story |
| Câu hỏi mở | Không còn (câu 7, 9 đã chốt 2026-12-11; câu 8 có ở Bảng 3.8) | — | — |

Coverage của phần bổ sung TASK-1359 (H52 đến H60, E36 đến E60, R38 đến R58): luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny (QT-43.8). "Hồ sơ loại này" là hồ sơ thêm theo luồng đó. "Hồ sơ L" là hồ sơ NV0019 ở MDR thêm theo luồng đó: có họ tên, phòng ban đang dùng, ngày nghỉ việc 30/11/2026, không có số CCCD, không nối tài khoản. "Ba chỗ thiếu CCCD" là bộ lọc "Thiếu số CCCD" của danh sách Nhân viên, dòng "Hồ sơ thiếu số CCCD" của Rà soát quyền và dòng cần chú ý của báo cáo ngoại lệ hằng tháng. Case việc 00:00, việc 02:00 và báo cáo gọi thẳng việc với ngày giả lập như các case cũ.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Hộp Thêm nhân viên có ô đánh dấu; API thêm hồ sơ loại này; biểu mẫu Sửa và API sửa; danh sách Nhân viên; Rà soát quyền; báo cáo đầu tháng; việc 00:00; việc 02:00; ô tìm nhân viên của bút toán | 9/9 | H52, H53; R42; H56, R48; H57; H58; H58; H55; E45; H60 |
| Phân vùng | Mã nhân viên: hợp lệ, thiếu, trùng khác hoa thường, khoảng trắng đầu cuối, ký tự ngoài danh sách (gõ, dán, gõ trước khi chọn ô, gửi thẳng) | 5/5 | H53, R42, R43, E48, E56 đến E58 và R55 |
| Phân vùng | Họ và tên: hợp lệ, thiếu, chỉ khoảng trắng | 3/3 | H53, R41, R42 |
| Phân vùng | Phòng ban: đang dùng, thiếu, Ngừng dùng, của pháp nhân khác | 4/4 | H53, R42, R46 |
| Phân vùng | Ngày nghỉ việc: hợp lệ, thiếu, sai dạng ngày, ngày không có thật | 4/4 | H53, R42, R51 |
| Phân vùng | Số CCCD, mã số thuế, số sổ BHXH: không điền, điền đủ, chỉ điền một số, sai định dạng, trùng | 5/5 | H53, H54, E38, R45, R44 |
| Phân vùng | Quản lý trực tiếp: trống, Đang làm việc, Đã nghỉ việc, của pháp nhân khác | 4/4 | H53, H54, R46 |
| Phân vùng | Ngày vào làm: trống, hợp lệ, năm không hợp lý, sau ngày nghỉ việc | 4/4 | H53, H54, R40, R57 |
| Phân vùng | Ô không thuộc biểu mẫu mà yêu cầu gửi thẳng vẫn kèm: tài khoản người dùng, tài khoản nhận lương | 2/2 | R47 |
| Biên | Ngày nghỉ việc quanh 01/01/2027: 31/12/2026, 01/01/2027; năm quá xa về sau | 3/3 | H54, R38, R39 |
| Biên | Năm 2000 của ngày nghỉ việc và ngày vào làm: 31/12/1999, 01/01/2000 | 2/2 | R40, E36 |
| Biên | Độ dài mã 30, họ tên 200, chức danh 100: đúng biên và vượt một | 6/6 | E49, R52 |
| Biên | Hạn xóa trắng tính từ ngày nghỉ việc đã nhập: đã hết hạn, chưa tới hạn | 2/2 | E45 |
| Bảng quyết định | Miễn số CCCD khi sửa: hồ sơ loại này còn Đã nghỉ việc; có ngày làm việc lại chưa tới; đã về Đang làm việc; đã về rồi nghỉ lại; hồ sơ thường nghỉ trước 01/01/2027 | 5/5 cột | H56, H59, E41, E44, E47 |
| Bảng quyết định | Hiện ở ba chỗ thiếu CCCD, cùng năm cột trên. Ở cột bốn và năm chỉ kiểm bộ lọc và báo cáo tháng: Rà soát quyền vẫn chỉ lấy hồ sơ Đang làm việc như trước | 5/5 cột | H57 và H58, H59, H59 và E41, E44, E47 |
| Bảng quyết định | Nối tài khoản người dùng: hồ sơ loại này còn Đã nghỉ việc; đã về Đang làm việc | 2/2 cột | R48, E50 |
| Bảng quyết định | Quyền thêm hồ sơ loại này: Nhân sự có ô Thêm; KTT; kế toán có ô Thêm; QTV; không có quyền Xem; pháp nhân ngừng hoạt động | 6/6 cột | H53, R49, R50 |
| Trạng thái × thao tác | Hồ sơ loại này ở Đã nghỉ việc và ở Đã nghỉ việc có ngày làm việc lại × sửa, làm việc lại hôm nay, tới ngày làm việc lại, hủy làm việc lại, Sửa ngày nghỉ ghi nhầm, xóa, việc 00:00 của QT-43, nối tài khoản, ghi, sửa, hủy ngày nghỉ việc | 6/6 chuyển, 6/6 ô cấm, 1/1 ô không đổi | H56, E41, H59, E43, E42, E51; R48, R53; H55 |
| Trạng thái × thao tác | Hồ sơ loại này sau khi về Đang làm việc: ghi nhận nghỉ việc lần nữa và việc 00:00 | 1/1 chuyển | E44 |
| Thời gian | Việc 00:00 ngày kế tiếp, chạy lại, chạy cho ngày sau; trước và đúng ngày làm việc lại | Đủ | H55, H59 |
| Đồng thời | Trùng mã giữa thêm hồ sơ thường và thêm hồ sơ loại này; thêm hồ sơ loại này trong lúc việc 00:00 chạy | 2/2 | E39, E40 |
| Phụ thuộc bên ngoài | Không có: luồng không gửi email, không lưu tệp. Kiểm hàng chờ thông báo không thêm tin | — | H53, H55 |
| Danh sách | Lọc Trạng thái, "Có ngày nghỉ việc", "Chưa nối tài khoản", "Thiếu số CCCD"; tìm theo mã, họ tên | 6/6 | E46, H57 |
| Phân quyền | Xem bảng quyết định quyền ở trên; hồ sơ của pháp nhân khác không đổi so với R34 | — | R49, R50 |
| Nhánh của biểu đồ | #16 phần QT-43.8: 5l; 5a, 5b, 5k; 5d, 5g; 5f; hợp lệ; opt sửa khi còn Đã nghỉ việc; opt về Đang làm việc | 7/7 | R38; R41, R43, R40; R44, R45; R46; H53; H56; H59 |
| Kiểm thêm khi nghiệm thu | Dòng 22, 43 đến 47 của mục 4.8 | 6/6 | H53 và H55; H59; H53; R45; R44; R55 |
| Error guessing | Hai ô sai cùng lúc có 5l; chọn tài khoản rồi mới chọn ô; Back và Forward; giao diện tiếng Anh; hồ sơ do bản backend trước ghi | 5/5 | R54, E52, E54, E53, E55 |
| Câu báo dùng chung đổi theo bản BA | 5a, 5b và câu sau khi thêm ở hồ sơ thường; câu 5a ở hộp Làm việc lại tách riêng câu L1c | 2/2 | E60, R56 |
| Không đổi | Thêm, sửa hồ sơ thường; nghỉ việc, làm việc lại; việc 00:00, 02:00; báo cáo tháng; bộ lọc danh sách | — | Chạy lại ở `/release`: H04 (câu Bảng 3.6 của thêm hồ sơ đổi thành câu thêm), H07, H08, H24 đến H31, H35 đến H39, H47 đến H50, R12, R29 đến R32, E20, E35 |
| Ngoài phạm vi | Kiểm thêm dòng 25 và chữ xám dưới mục Tài khoản nhận lương (TASK-1353); tệp lương, tệp bút toán, số dư tạm ứng của FIN-13; quy tắc ký tự của ô mã ở hồ sơ thường (TASK-1288 ô 31); QT-43.7 g cho hồ sơ thường; tin Lark | — | `out_of_scope` của story |
| Câu hỏi mở | Câu 10: ngày vào làm sau ngày nghỉ việc ở luồng này. Câu 11: miễn số CCCD sau khi nghỉ lại | — | Câu 10 chưa có case; E44 viết theo best guess của câu 11 |
| Rà soát 28/12/2026 | Ô ngày gõ ngày không có thật ở hồ sơ nhân viên, nghỉ việc, làm việc lại; phần chung ở FIN-02 US-02 | 2/2 | R80, R81 |
| Đồng thời | Hai người cùng sửa một hồ sơ nhân viên | 1/1 biểu mẫu | E78 |
| Đồng thời | Hồ sơ vừa bị người khác xóa: Sửa, ghi nhận và hủy nghỉ việc, làm việc lại và hủy, Xóa; của pháp nhân khác hoặc chưa từng có | 8/8 | R82, R83 |
| Bảng quyết định (TASK-1458) | Số điện thoại: hồ sơ nối tài khoản có số, nối tài khoản không có số, chưa nối × trang chi tiết, biểu mẫu Sửa; đổi ô Tài khoản người dùng trong biểu mẫu; biểu mẫu Thêm không có ô; máy chủ nhận số gửi kèm | 6/6 | H89, H90, E87, R88 |

Coverage của phần giữ dữ liệu đang nhập 29/12/2026 (C4 đọc lại lỗi, C5 Hủy và Esc, C6 rời trang, lệnh lưu trả lời muộn):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phụ thuộc lỗi | Đọc lại hỏng khi màn đã có dữ liệu; lần đọc đầu hỏng | 3/3 | R84, R86, R87 |
| Rời biểu mẫu | Hủy, Esc, Back, Forward, menu, liên kết; đã nhập và chưa nhập; lưu xong rồi chuyển trang | 3/3 | H88, H86, H87 |
| Đồng thời | Câu trả lời của lệnh lưu về sau khi hộp hoặc trang đã rời | 2/2 | E79, E80 |
| Bảng quyết định (TASK-1459) | Khoảng ngày ngược của lịch sử hồ sơ sau khi đã lọc một ô; phần chung ở US-06 R29, E89, E90 | 1/1 | E88 |

## Case

Coverage của phần rà soát đủ trường hợp 29/12/2026: E81, E82, E83, E84, E85, E86, R85 (rời trang và trả lời muộn, đọc lỗi, chọn phương án). Case đi qua nhiều story ở `docs/features/fin-01/TC-lien-story.md`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H01 | Chính 1, Bảng 3.8 | NS mở Quản trị › Nhân viên khi đang làm việc ở MDR | Thanh tab có mục Nhân viên; danh sách hồ sơ MDR với cột mã, họ tên, phòng ban, chức danh, quản lý trực tiếp, tài khoản người dùng, ngày nghỉ việc, trạng thái; không có hồ sơ HL | PASS |
| H02 | Chính 1, QT-21a | NS mở NV012 | Số CCCD, mã số thuế, BHXH, số tài khoản nhận lương chỉ hiện 4 số cuối; mỗi ô có nút Hiện | PASS |
| H03 | QT-21a d, f | NS bấm Hiện ở ô CCCD của NV012; rồi KTT tại MDR bấm Hiện ở ô số tài khoản | Mỗi lần hiện đủ số đó; mỗi lần một dòng nhật ký truy cập, dòng nhật ký vẫn che số | PASS |
| H04 | Chính 2, 5 | NS thêm hồ sơ NV020 ở MDR, không nối tài khoản, không nhập tài khoản nhận lương | Lưu; câu báo Bảng 3.6; hồ sơ Đang làm việc trong danh sách; một dòng nhật ký FIN-01-HR | PASS |
| H05 | Chính 3, QT-21l, QT-19 | NS thêm hồ sơ ở MDR, chọn tài khoản một người dùng chưa có hồ sơ ở MDR | Họ và tên lấy từ tài khoản, ô chỉ xem; phòng ban của người dùng tại MDR là phòng ban của hồ sơ | PASS |
| H06 | Chính 4, QT-44.2 | NS thêm hồ sơ kèm ngân hàng, số tài khoản, tên chủ tài khoản và tệp PDF | Hỏi lại mật khẩu; hồ sơ lưu với ba ô tài khoản nhận lương trống; có một đề nghị Nhập Chờ duyệt, vai trò duyệt Kế toán trưởng | BYPASS |
| H07 | Sửa 1, QT-22 | Gọi API: NS sửa chức danh của NV012 | Lưu ngay, mã nhân viên giữ nguyên khi không sửa ô mã (sửa mã: H103); một dòng nhật ký với giá trị trước và sau | PASS |
| H08 | QT-21 c, d | Gọi API: NS sửa chức danh của một hồ sơ nạp sẵn còn trống CCCD, lần đầu không gửi CCCD, lần sau gửi CCCD hợp lệ | Lần đầu báo 5a ở ô CCCD, không lưu; lần sau lưu | PASS |
| H09 | Kiểm 1, 2 | NS thêm hồ sơ mã NV012 ở HL, nối qc@mindra.vn | Lưu được: mã và tài khoản nối chỉ duy nhất trong từng pháp nhân | PASS |
| H10 | Gửi 1, 2 | NS mở NV012 (không có đề nghị chờ), bấm Đề nghị đổi, chọn Techcombank, số 1903456789012, tên chủ, lý do, tệp PDF, nhập lại mật khẩu, Gửi đề nghị | Đề nghị Đổi Chờ duyệt, chụp tài khoản đang dùng, vai trò duyệt Kế toán trưởng; câu báo Bảng 3.6; hồ sơ hiện dòng "Chờ duyệt" và nút Rút đề nghị; một dòng nhật ký | BYPASS |
| H11 | Gửi 1, QT-44.2 c | Gọi API: NS gửi đề nghị Nhập cho hồ sơ chưa có tài khoản nhận lương | Đề nghị Nhập Chờ duyệt, ba thông tin cũ trống | BYPASS |
| H12 | Kiểm 20, QT-44.2 h | Gọi API: NS gửi đề nghị Bỏ cho NV012 chỉ kèm lý do và tệp; KTT duyệt | Ba ô tài khoản nhận lương của NV012 trống; qc@mindra.vn nhận email bảo mật báo đã bỏ, số chỉ 4 số cuối | BYPASS |
| H13 | Bảng 3.2, QT-44.4, kiểm 14 | NS gửi đề nghị cho hồ sơ của KTT ở HL; rồi cho hồ sơ ở MDR chưa nối tài khoản, cùng CCCD với hồ sơ của KTT | Cả hai đề nghị chốt vai trò duyệt Tổng giám đốc của pháp nhân hồ sơ; KTT không mở được hộp duyệt | BYPASS |
| H14 | Đ2d, kiểm 15, QT-44.5 d | Tài khoản KTT đang khóa; NS gửi đề nghị cho NV003 (hồ sơ của chính NS); sau đó mở khóa KTT | Gửi được, câu báo Đ2d, vai trò duyệt Tổng giám đốc; sau khi mở khóa KTT vẫn không duyệt được, TGĐ HL duyệt được | BYPASS |
| H15 | Kiểm 12 | NS gửi đề nghị đổi cho một hồ sơ Đã nghỉ việc | Gửi được như hồ sơ Đang làm việc | BYPASS |
| H16 | Gửi 3, QT-44.6 | NS (người gửi ở H10) bấm Rút đề nghị, xác nhận | Đề nghị Đã rút, có thời điểm rút; một dòng nhật ký; nút Đề nghị đổi hiện lại | BYPASS |
| H17 | Gửi 5, QT-44.2 g | NS và KTT mở mục Đề nghị đổi tài khoản nhận lương của NV012; bấm Mở ở một dòng | Bảng có mọi đề nghị ở mọi trạng thái, lọc được theo trạng thái; giấy tờ mở được; mỗi lần mở một dòng nhật ký | BYPASS |
| H18 | Duyệt 1, 2, QT-44.7b b | KTT mở trang Đề nghị chờ tôi duyệt bằng đường dẫn, bấm dòng NV012 | Trang chỉ có đề nghị chờ KTT; hộp duyệt hiện tài khoản đang dùng dạng che, tài khoản mới đủ số, giấy tờ, người gửi, thời điểm, lý do; một dòng nhật ký lần mở | BYPASS |
| H19 | Kiểm 19, QT-44.7a a | Trong hộp duyệt, KTT bấm Mở ở dòng Giấy tờ ngân hàng | Tệp mở được trong hộp; một dòng nhật ký mở giấy tờ | BYPASS |
| H20 | Duyệt 3, 4 | KTT bấm Duyệt, nhập đúng mật khẩu | Hồ sơ nhận tài khoản mới và thời điểm đổi; đề nghị Đã duyệt có người và thời điểm quyết định; hai dòng nhật ký cùng mã truy vết (đề nghị, hồ sơ, số che) | BYPASS |
| H21 | QT-44.8 a, b | Như H20, qc@mindra.vn đã dùng hai địa chỉ email trong 90 ngày | Mỗi địa chỉ một email bảo mật, số tài khoản chỉ 4 số cuối | BYPASS |
| H22 | QT-44.8 c | Gọi API: duyệt đề nghị của hồ sơ chưa nối tài khoản: lần 1 hồ sơ từng nối một người dùng trong 90 ngày; lần 2 chưa từng nối | Lần 1 email tới người dùng đó; lần 2 không gửi email | BYPASS |
| H23 | Duyệt 3, 4 | KTT bấm Từ chối, nhập lý do | Đề nghị Bị từ chối kèm lý do; hồ sơ giữ tài khoản đang dùng; một dòng nhật ký trên đề nghị | BYPASS |
| H24 | Nghỉ 1, 3, QT-43 | NS bấm Ghi nhận nghỉ việc ở NV012, ngày 20/01/2027 khi hôm nay là 18/01/2027 (hồ sơ không còn tạm ứng) | Lưu ngày nghỉ, hồ sơ vẫn Đang làm việc; một dòng nhật ký; qc@mindra.vn nhận email bảo mật | PASS |
| H25 | Nghỉ 3 | Gọi API: ghi ngày nghỉ việc là hôm nay, lần đầu không xác nhận, lần sau xác nhận | Lần đầu trả mã cần xác nhận kèm ngày chuyển (ngày mai) và cờ có tài khoản nối, không lưu; lần sau lưu, hồ sơ vẫn Đang làm việc | PASS |
| H26 | Nghỉ 3, QT-23.1a | Gọi API: NS ghi nghỉ việc cho hồ sơ của người giữ vai trò Gửi ngay; rồi cho NV003 (hồ sơ của chính NS) | Mỗi lần TGĐ của pháp nhân nhận ngay thông báo kiểm soát | PASS |
| H27 | Nghỉ 4, QT-43.5 | Gọi API: NS sửa ngày nghỉ của NV012 thành 25/01/2027; rồi hủy nghỉ việc | Mỗi lần lưu, một dòng nhật ký và một email bảo mật; sau khi hủy hồ sơ không còn ngày nghỉ | PASS |
| H28 | Làm lại 1, 2 | Gọi API: NS ghi ngày làm việc lại trong tương lai cho hồ sơ Đã nghỉ việc | Lưu; hồ sơ vẫn Đã nghỉ việc; một dòng nhật ký | PASS |
| H29 | Làm lại 2, 4 | NS bấm Làm việc lại ở hồ sơ Đã nghỉ việc, ngày là hôm nay | Hồ sơ về Đang làm việc ngay; ngày vào làm thành ngày làm việc lại; ngày nghỉ và dấu đã xét bị xóa; tài khoản vẫn Đã khóa | PASS |
| H30 | Làm lại 1, kiểm 21, QT-23.4a | NS mở hộp Làm việc lại, chọn ô Ghi nhầm ngày nghỉ việc, lưu | Hồ sơ về Đang làm việc ngay, giữ ngày vào làm cũ, xóa ngày nghỉ; nhật ký ghi lần này để vào báo cáo cuối tháng | PASS |
| H31 | Làm lại 3 | Gọi API: sửa ngày làm việc lại sang ngày khác trong tương lai; rồi hủy làm việc lại | Mỗi lần một dòng nhật ký; sau khi hủy hồ sơ giữ Đã nghỉ việc, không còn ngày làm việc lại | PASS |
| H32 | Xóa 1 | Gọi API: NS xóa hồ sơ NV020 (không vướng gì), lần đầu không xác nhận, lần sau xác nhận | Lần đầu trả mã cần xác nhận; lần sau xóa, một dòng nhật ký | PASS |
| H33 | QT-34 e | NS mở tab Lịch sử thay đổi của NV012 sau H20 | Các dòng nhật ký của hồ sơ, gồm mốc đổi tài khoản nhận lương, mọi số đều che | BYPASS |
| H34 | QT-21 j, QT-44.2 e | Trưởng bộ phận QC mở Hồ sơ của tôi khi đề nghị của H10 còn chờ | Khối Tài khoản nhận lương và Dữ liệu cá nhân hiện số che, không có nút Hiện; câu "Muốn đổi tài khoản nhận lương..."; dòng đề nghị chờ duyệt của chính mình | BYPASS |
| H35 | 00:00 hai, ba, QT-43.2 | NV012 có ngày nghỉ 20/01/2027, chỉ có hồ sơ ở MDR; chạy việc 00:00 ngày 21/01/2027 | Hồ sơ Đã nghỉ việc; tài khoản Đã khóa; mọi phiên kết thúc; email bảo mật; nhật ký người làm là Hệ thống | PASS |
| H36 | Kiểm 6, QT-43.2a | KTT có thêm hồ sơ Đang làm việc ở MDR; hồ sơ ở HL hết ngày nghỉ | Tài khoản giữ mở; vai trò Kế toán ở HL bị gỡ; vai trò Kế toán trưởng giữ nguyên vì đang đứng tên; TGĐ HL nhận thông báo kiểm soát | PASS |
| H37 | Kiểm 5, QT-43.6 | Trưởng bộ phận kinh doanh có hồ sơ ở HL và MDR, cùng ngày nghỉ 20/01/2027; chạy 00:00 ngày 21/01 | Cả hai hồ sơ chuyển trước rồi mới xét khóa: tài khoản khóa ngay trong lần chạy đó | PASS |
| H38 | Kiểm 10, QT-43.6 | NV012 nghỉ 20/01/2027; hồ sơ cùng người ở HL có ngày làm việc lại 21/01/2027; chạy 00:00 ngày 21/01 | Làm việc lại chạy trước; tài khoản không bị khóa | PASS |
| H39 | 00:00 một, QT-23.4 | Hồ sơ Đã nghỉ việc có ngày làm việc lại là hôm nay; chạy 00:00 | Hồ sơ Đang làm việc, ngày vào làm thành ngày làm việc lại, xóa ngày nghỉ, ngày làm việc lại và dấu đã xét; không tự mở khóa | PASS |
| H40 | Kiểm 17, QT-43.2c | QTV là quản trị viên duy nhất của HL và MDR, hết ngày nghỉ | Tài khoản tự khóa; TGĐ HL và GĐ MDR mỗi người đúng một thông báo kiểm soát liệt kê các pháp nhân mất quản trị viên; QTV không nhận tin về mình | PASS |
| H41 | Kiểm 8, QT-46.7 | GĐ MDR là Tổng giám đốc duy nhất của MDR, hết ngày nghỉ | Tài khoản tự khóa, không bị chặn; TGĐ HL nhận thông báo kiểm soát; GĐ MDR không nhận tin | PASS |
| H42 | Kiểm 7, 9, QT-16.3 | Lần 1: KTT còn hồ sơ Đang làm việc ở pháp nhân X đang ngừng hoạt động. Lần 2: một người chỉ có hồ sơ ở X, hết ngày nghỉ | Lần 1 tài khoản không khóa; lần 2 hồ sơ vẫn chuyển Đã nghỉ việc và tài khoản vẫn khóa | PASS |
| H43 | QT-43.4, QT-10 | Người đã nghỉ việc nhưng tài khoản còn mở (một hồ sơ vướng chặn gỡ) đăng nhập | Chỉ vào được Hồ sơ của tôi | PASS |
| H44 | 02:00, QT-49a | Có lượt đăng nhập ghi quá 2 năm, phiên kết thúc quá 1 năm và dòng đếm đăng nhập sai đã cũ; chạy 02:00 | Các dòng đó bị xóa, dòng còn hạn giữ; mỗi bảng một dòng nhật ký nêu bảng, số dòng, khoảng thời gian | PASS |
| H45 | 02:00, QT-49, QT-49b | Nhật ký có dòng ghi 15/03/2027 và dòng mới hơn; chạy 02:00 ngày 01/01/2038 | Xóa các dòng cũ nhất liền một mạch tới dòng đầu chưa hết hạn; lưu số thứ tự và mã kiểm tra của dòng cuối bị xóa; chuỗi còn lại kiểm tra vẫn đúng | PASS |
| H46 | 02:00, QT-49 c | Đề nghị quyết định 15/03/2027 và đề nghị Chờ duyệt cũ; chạy 02:00 ngày 01/01/2038 | Đề nghị đã quyết định bị xóa kèm giấy tờ; đề nghị Chờ duyệt giữ | PASS |
| H47 | 02:00, QT-21b | Hồ sơ nghỉ 20/01/2027; chạy 02:00 ngày 01/01/2038 | CCCD, mã số thuế, BHXH, tài khoản nhận lương bị xóa trắng; giữ mã và họ tên; số trong đề nghị cũ chỉ còn 4 số cuối; giấy tờ bị xóa; một dòng nhật ký | PASS |
| H48 | Cuối tháng, QT-46.2, QT-46.3 | Tháng 01/2027 có các việc ở Bảng 3.3b (H10, H17, H19, H30, nối tài khoản); chạy việc báo cáo ngày 01/02/2027 | Mỗi pháp nhân một email gửi Tổng giám đốc, gồm mọi việc của tháng kể cả việc đã báo ngay, số tài khoản chỉ 4 số cuối | BYPASS |
| H49 | QT-46.6 | Một tài khoản đang hoạt động không đăng nhập 95 ngày, một tài khoản chưa từng đăng nhập tạo 100 ngày trước, một tài khoản Đã khóa | Hai tài khoản đầu vào báo cáo kèm số ngày, ở mọi pháp nhân họ giữ vai trò (không vai trò thì HL); tài khoản Đã khóa không có | PASS |
| H50 | Bảng 3.8 | NS ở MDR tìm theo một phần mã, lọc theo phòng ban, theo trạng thái, rồi từng bộ lọc "Có ngày nghỉ việc", "Chưa nối tài khoản", "Thiếu số CCCD" | Mỗi lần chỉ ra hồ sơ khớp, xếp theo mã nhân viên | PASS |
| H51 | Xóa 1, X1 | NS mở một hồ sơ không vướng gì, bấm Xóa, xác nhận ở hộp hỏi | Hộp chỉ hiện câu hỏi X1, không kèm câu lỗi; xác nhận thì về danh sách với câu Bảng 3.6, hồ sơ không còn | PASS |
| H52 | Luồng QT-43.8 bước 1 | TASK-1359. NS ở MDR bấm Thêm nhân viên, chọn ô "Đã nghỉ trước 01/01/2027", gõ vài ô, rồi bỏ chọn | Khi chọn: ô Tài khoản người dùng ẩn, có ô Ngày nghỉ việc; các ô mã nhân viên, họ và tên, phòng ban, chức danh, quản lý trực tiếp, mã số thuế, số CCCD, số sổ BHXH, ngày vào làm vẫn hiện. Khi bỏ chọn: ô Tài khoản người dùng hiện lại, ô Ngày nghỉ việc mất, chữ đã gõ ở các ô chung còn nguyên | PASS |
| H53 | Luồng QT-43.8 bước 2, kiểm thêm 22, 44 | TASK-1359. NS chọn ô, nhập mã NV0019, họ tên, phòng ban, ngày nghỉ việc 30/11/2026, không nhập số CCCD, mã số thuế, số sổ BHXH, bấm Lưu | Lưu được, không có hộp hỏi nào; câu thêm hồ sơ của Bảng 3.6 kèm NV0019; danh sách có NV0019 trạng thái Đã nghỉ việc, ngày nghỉ việc 30/11/2026, cột tài khoản người dùng trống; trang hồ sơ có nút Làm việc lại và Sửa ngày nghỉ ghi nhầm, không có nút Ghi nhận nghỉ việc; Lịch sử thay đổi có một dòng Thêm hồ sơ; một dòng nhật ký FIN-01-HR; hàng chờ thông báo không thêm tin nào | PASS |
| H54 | Luồng QT-43.8 bước 2, 5l | TASK-1359. NS thêm hồ sơ loại này với đủ ô: chức danh, quản lý trực tiếp NV001, số CCCD, mã số thuế, số sổ BHXH hợp lệ chưa có ở MDR, ngày vào làm 01/03/2020, ngày nghỉ việc 31/12/2026 | Lưu ở Đã nghỉ việc; trang hồ sơ hiện ngày vào làm, quản lý trực tiếp và ba số ở dạng che | PASS |
| H55 | QT-43.8 a, QT-43.6 | TASK-1359. Có hồ sơ L và hồ sơ thường X đang nối một tài khoản, ngày nghỉ việc của X là hôm qua; chạy việc 00:00, chạy lại lần nữa, rồi chạy cho ngày kế tiếp | Hồ sơ L không đổi gì (trạng thái, các ngày, thời điểm sửa gần nhất); không có dòng nhật ký nào của hệ thống về L; hàng chờ không có tin nào về L. X chuyển Đã nghỉ việc và tài khoản của X bị khóa như H35 | PASS |
| H56 | Sửa 1, QT-43.8 d | TASK-1359. NS mở hồ sơ L, bấm Sửa, đổi chức danh, để trống số CCCD, bấm Lưu | Lưu được với câu sửa hồ sơ của Bảng 3.6; không có câu đòi số CCCD | PASS |
| H57 | Bảng 3.8, QT-43.8 d | TASK-1359. MDR có hồ sơ L và một hồ sơ thường Đang làm việc chưa có số CCCD; NS bật bộ lọc "Thiếu số CCCD", rồi tắt | Khi bật: có hồ sơ thường, không có L. Khi tắt: có cả hai | PASS |
| H58 | 4.12 bước 3, Bảng 3.3b | TASK-1359. Cùng dữ liệu H57; QTV mở Rà soát quyền, bật "Chỉ hiện dòng cần chú ý"; chạy báo cáo ngoại lệ hằng tháng cho MDR | Cả hai nơi có dòng "Hồ sơ thiếu số CCCD" của hồ sơ thường, không có dòng nào của L | PASS |
| H59 | QT-43.8 g, kiểm thêm 43 | TASK-1359. Hồ sơ L có ngày làm việc lại 01/03/2027. Trước ngày đó NS sửa L, không nhập số CCCD. Chạy việc 00:00 ngày 01/03/2027. NS sửa L không nhập số CCCD, rồi sửa lại và nhập số CCCD hợp lệ | Trước ngày đó: lưu được, L vẫn Đã nghỉ việc và không ở ba chỗ thiếu CCCD. Sau lần chạy: L Đang làm việc, ngày vào làm 01/03/2027, hiện ở cả ba chỗ thiếu CCCD. Lần sửa không nhập số: câu 5a ở ô Số CCCD, không lưu. Lần có nhập: lưu, L không còn ở ba chỗ đó | PASS |
| H60 | QT-43.8 c, QT-43.1 b | TASK-1359. Gọi API tìm nhân viên của bút toán ở MDR ba lần: "NV0019"; ba ký tự của họ tên L; "NV00" | Hai lần đầu có L kèm dấu đã nghỉ việc; lần thứ ba không có L | PASS |
| E01 | Đ2e, QT-44.6 | Gọi API: hai request gửi đề nghị cho cùng NV012 cùng lúc | Đúng một đề nghị Chờ duyệt; request kia nhận câu Đ2e | BYPASS |
| E02 | D3b, kiểm 16 | Gọi API: KTT duyệt cùng một đề nghị từ hai phiên cùng lúc; lần khác duyệt và người gửi rút cùng lúc | Đúng một quyết định thắng; request kia nhận câu D3b, không đổi gì | BYPASS |
| E03 | 5b, 5d | Gọi API: hai request thêm hồ sơ cùng mã, rồi cùng số CCCD, ở MDR cùng lúc | Mỗi lần chỉ một hồ sơ được lưu; request kia nhận câu 5b hoặc 5d | PASS |
| E04 | 5c, QT-21 h | Gọi API: hai request nối cùng một tài khoản với hai hồ sơ ở MDR cùng lúc | Một lưu được, request kia nhận câu 5c | PASS |
| E05 | QT-43.6a | Chạy việc 00:00 hai lần cùng ngày, và hai tiến trình cùng lúc | Mỗi hồ sơ, mỗi người chỉ xử lý một lần; không gửi email, thông báo hai lần | PASS |
| E06 | QT-43.6a | Việc 00:00 hỏng khi đang xét một người (giả lập lỗi); chạy lại | Phần của người đó không đổi gì; lần chạy sau làm trọn; lần hỏng có trong nhật ký để vào báo cáo của HL | PASS |
| E07 | QT-43.6 | Việc 00:00 không chạy ngày 21/01 (máy tắt); chạy ngày 22/01 | Hồ sơ nghỉ 20/01 vẫn được chuyển và xét khóa ở lần 22/01 | PASS |
| E08 | N1c | Gọi API: ghi ngày nghỉ cách hôm nay 91 ngày, lần đầu không xác nhận, lần sau xác nhận; rồi ngày cách đúng 90 ngày | Lần đầu trả mã cảnh báo N1c, không lưu; lần sau lưu; 90 ngày lưu không cảnh báo | PASS |
| E09 | 5j, Đ2f, QT-44.7b | Gọi API: gửi đề nghị với số tài khoản đang là tài khoản nhận lương của hồ sơ khác khác CCCD (ở HL); lần sau xác nhận; rồi với hồ sơ cùng CCCD | Lần đầu trả mã cảnh báo Đ2f, không gửi; xác nhận thì gửi và vào báo cáo cuối tháng; hồ sơ cùng CCCD không cảnh báo | BYPASS |
| E10 | Đ2g | Gọi API: số tài khoản trùng số mới của đề nghị Chờ duyệt ở hồ sơ khác khác CCCD | Trả mã cảnh báo Đ2g; xác nhận thì gửi | BYPASS |
| E11 | Duyệt 2, 4, QT-44.7b a | Đề nghị của E09 được KTT mở rồi duyệt | Hộp duyệt có dòng "Lưu ý..."; duyệt xong TGĐ của pháp nhân nhận ngay thông báo kiểm soát | BYPASS |
| E12 | Đ2b, QT-44.1 d | Gửi đề nghị với số "0011-0098-76543" | Lưu số 0011009876543 | BYPASS |
| E13 | Đ2c, QT-44.2 d | Gửi đề nghị với cả ba thông tin giống tài khoản đang dùng; rồi chỉ khác tên chủ tài khoản | Lần đầu câu Đ2c, không gửi; lần sau gửi được | BYPASS |
| E14 | 5k | Gọi API: ngày vào làm năm 1999; ngày nghỉ năm sau của năm sau; ngày năm 2000 và năm sau | Hai lần đầu câu 5k, không lưu; hai lần sau lưu | PASS |
| E15 | QT-22 | Gọi API: hồ sơ có quản lý trực tiếp đã nghỉ việc; NS chỉ sửa chức danh | Lưu được vì chỉ kiểm ô vừa đổi | PASS |
| E16 | QT-21 e, QT-21b f | Gọi API: ghi nghỉ việc và làm việc lại cho hồ sơ nạp sẵn chưa có CCCD; rồi làm việc lại cho hồ sơ đã xóa trắng mà không gửi CCCD | Hai việc đầu lưu được; hồ sơ đã xóa trắng báo 5a ở ô CCCD, không lưu | PASS |
| E17 | QT-43.7 b | Sau H24, QTV gán thêm vai trò ở MDR cho Trưởng bộ phận QC; sau khi hủy nghỉ việc gán lại | Lần đầu bị từ chối; lần sau gán được | PASS |
| E18 | N1b, N4a, L1b, L3a, Đ1a | Mở hồ sơ ở từng trạng thái: có ngày nghỉ chưa tới; Đã nghỉ việc; có ngày làm việc lại; đã làm việc lại; có đề nghị chờ | API trả đúng các thao tác được làm ở mỗi trạng thái theo từng nhánh; màn hình ẩn nút Ghi nhận nghỉ việc khi có ngày nghỉ, nút Đề nghị đổi khi có đề nghị chờ | PASS |
| E19 | Đ2h | Gửi đề nghị với tệp ảnh đúng 20 MB | Gửi được | PASS |
| E20 | L3a, QT-43.6a | Sau H29 (NV012 đã làm việc lại), NS ghi nghỉ việc lại ngày 10/03/2027; chạy việc 00:00 ngày 11/03/2027 | Ghi được; hồ sơ chuyển Đã nghỉ việc lần nữa và được xét khóa, không bị bỏ qua vì dấu đã xét của lần trước | PASS |
| E21 | QT-43.5, QT-43.6a | Gọi API: NS hủy nghỉ việc của NV012 đúng lúc việc 00:00 ngày 21/01/2027 đang chạy | Một bên thắng: hoặc hủy được và hồ sơ giữ Đang làm việc, hoặc hồ sơ Đã nghỉ việc và lần hủy bị từ chối; không có hồ sơ Đã nghỉ việc mà mất ngày nghỉ | PASS |
| E22 | X1c, X1d | Gọi API: xóa NV020 cùng lúc với gửi đề nghị nhập cho NV020; lần khác cùng lúc với chọn NV020 làm quản lý trực tiếp của hồ sơ khác | Hoặc xóa được và request kia bị từ chối, hoặc request kia lưu và xóa bị chặn (X1c, X1d); không có đề nghị hay quản lý trỏ tới hồ sơ đã xóa | BYPASS |
| E23 | Bảng 4.8, 4.8b | Gọi API: thêm hồ sơ với mã 30 ký tự, họ tên 200 ký tự, chức danh 100 ký tự; gửi đề nghị với tên chủ tài khoản 255 ký tự, lý do 500 ký tự | Lưu, gửi được; đọc lại đủ ký tự | PASS |
| E24 | QT-44.1, 5g | Thêm hồ sơ kèm số tài khoản 6 chữ số và mã số thuế 10 chữ số; gửi đề nghị với số 20 chữ số; sửa mã số thuế thành 12 chữ số | Lưu, gửi được | BYPASS |
| E25 | N1a, L1a | Gọi API: ghi ngày nghỉ bằng ngày vào làm; với hồ sơ Đã nghỉ việc, ngày làm việc lại bằng ngày nghỉ cộng một ngày và là hôm nay | Lưu được; hồ sơ thứ hai về Đang làm việc ngay | PASS |
| E26 | N1c | Gọi API: ghi ngày nghỉ cách hôm nay về trước 91 ngày; rồi về trước đúng 90 ngày | 91 ngày trả mã cảnh báo N1c, không lưu; 90 ngày không có cảnh báo N1c, chỉ hỏi xác nhận như ngày đã qua | PASS |
| E27 | Nghỉ 3, QT-43 | Gọi API lúc 06:30 giờ Việt Nam (23:30 UTC hôm trước): ghi ngày nghỉ của NV012 là hôm nay theo giờ Việt Nam | Trả mã cần xác nhận với ngày chuyển là ngày mai theo giờ Việt Nam; việc 00:00 giờ Việt Nam đêm đó chuyển hồ sơ | PASS |
| E28 | 02:00, QT-49a | Lượt đăng nhập ghi đúng 2 năm trước và 2 năm cộng một ngày; phiên kết thúc đúng 1 năm trước và 1 năm cộng một ngày; chạy 02:00 | Chỉ dòng cộng một ngày bị xóa; dòng đúng mốc giữ | PASS |
| E29 | QT-46.6 | Hai tài khoản đang hoạt động đăng nhập lần cuối cách ngày lập báo cáo đúng 90 ngày và 91 ngày; chạy việc báo cáo | Chỉ tài khoản 91 ngày vào báo cáo | PASS |
| E30 | Bảng 4.8, Bảng 3.8 | NS thêm hồ sơ họ tên "Nguyễn Thị Ánh Tuyết"; tìm danh sách bằng "anh tuyet", rồi "ÁNH" | Lưu; hiện đúng dấu ở danh sách, hồ sơ, nhật ký; cả hai lần tìm đều ra hồ sơ | PASS |
| E31 | Bảng 3.8 | NS mở Nhân viên ở pháp nhân chưa có hồ sơ nào; rồi ở MDR tìm một chuỗi không khớp hồ sơ nào | Pháp nhân chưa có hồ sơ: "Chưa có dữ liệu"; tìm không khớp: "Không tìm thấy kết quả phù hợp" (TASK-1570) | PASS |
| E32 | QT-44.8, FIN-04 QT-28.1 | Máy chủ email không trả lời khi KTT duyệt đề nghị của NV012 | Duyệt vẫn lưu; email bảo mật nằm trong hàng chờ ở trạng thái lỗi và được gửi lại tối đa ba lần; KTT không phải bấm lại | BYPASS |
| E33 | QT-46.3 | Hồ sơ chưa nối ở MDR có họ tên `<b>Thu</b>`; gửi đề nghị cho hồ sơ này, chọn "Vẫn gửi" ở cảnh báo Đ2f; chạy báo cáo cuối tháng | Email báo cáo hiện nguyên văn `<b>Thu</b>`, không thành chữ đậm | BYPASS |
| E34 | 5b, 5d, QT-44.1 d | Gọi API: thêm hồ sơ mã " NV021 ", họ tên " Lê Văn Bình ", CCCD "0011 9002-3456" | Lưu mã "NV021", họ tên không có khoảng trắng đầu cuối, CCCD 001190023456 | PASS |
| E35 | Bảng 3.8 | MDR có đúng 50 hồ sơ; rồi thêm một hồ sơ (51) | 50 hồ sơ: một trang; 51 hồ sơ: trang 1 có 50 dòng, trang 2 có 1 dòng, xếp theo mã | PASS |
| E36 | 5k | TASK-1359. Thêm hồ sơ loại này với ngày nghỉ việc 01/01/2000 | Lưu ở Đã nghỉ việc | PASS |
| E37 | Luồng QT-43.8 bước 2, N1c | TASK-1359. Thêm hồ sơ loại này với ngày nghỉ việc 30/11/2016, cách hôm nay hơn 90 ngày | Lưu ngay; không có cảnh báo N1c, không có câu hỏi "sẽ chuyển Đã nghỉ việc lúc 00:00" | PASS |
| E38 | 5d, 5g | TASK-1359. Thêm hồ sơ loại này, chỉ điền mã số thuế hợp lệ, để trống số CCCD và số sổ BHXH | Lưu; hồ sơ có mã số thuế ở dạng che, số CCCD và số sổ BHXH trống | PASS |
| E39 | 5b, đồng thời | TASK-1359. Test e2e: hai yêu cầu gửi cùng lúc với cùng mã NV0030 ở MDR, một thêm hồ sơ thường, một thêm hồ sơ loại này | Đúng một hồ sơ NV0030 được lưu; yêu cầu kia nhận câu 5b | PASS |
| E40 | QT-43.8 a, đồng thời | TASK-1359. Test e2e: gửi yêu cầu thêm hồ sơ loại này trong lúc việc 00:00 đang chạy, lặp nhiều lần | Mọi hồ sơ lưu ở Đã nghỉ việc và không bị việc 00:00 đổi; không có tin nào; không lần nào báo lỗi | PASS |
| E41 | QT-43.8 g, QT-23.4 d | TASK-1359. NS bấm Làm việc lại trên hồ sơ L, nhập ngày hôm nay, xác nhận | Hộp không đòi số CCCD; L về Đang làm việc ngay, ngày vào làm là hôm nay; L hiện ở ba chỗ thiếu CCCD; lần sửa kế tiếp không nhập số CCCD nhận câu 5a | PASS |
| E42 | QT-43.8 g, QT-23.4a | TASK-1359. NS bấm Sửa ngày nghỉ ghi nhầm trên hồ sơ L, chọn Đưa về | L về Đang làm việc ngay, ngày nghỉ việc bị xóa, ngày vào làm giữ như lúc thêm (đang trống thì vẫn trống); L hiện ở ba chỗ thiếu CCCD; lần sửa kế tiếp không nhập số CCCD nhận câu 5a | PASS |
| E43 | QT-23.4 c, QT-43.8 d | TASK-1359. Hồ sơ L có ngày làm việc lại chưa tới; NS bấm Hủy làm việc lại, rồi sửa L không nhập số CCCD; chạy việc 00:00 | L giữ Đã nghỉ việc; lần sửa lưu được; L không hiện ở ba chỗ thiếu CCCD; việc 00:00 không đổi L | PASS |
| E44 | QT-43.8 g, câu hỏi 11 | TASK-1359. Sau E42 (L Đang làm việc, chưa có số CCCD): NS ghi nhận nghỉ việc 30/11/2026 và chọn tiếp tục ở các câu hỏi; chạy việc 00:00; NS sửa L không nhập số CCCD | Ghi nhận không đòi số CCCD; việc 00:00 chuyển L sang Đã nghỉ việc như hồ sơ thường, có dòng nhật ký của hệ thống; L vẫn hiện ở bộ lọc "Thiếu số CCCD" và ở báo cáo tháng; lần sửa nhận câu 5a | PASS |
| E45 | QT-43.8 d, QT-21b | TASK-1359. Hai hồ sơ loại này đều có số CCCD: A có ngày nghỉ việc 30/11 của năm chạy trừ 11, B có ngày nghỉ việc 30/11/2026; chạy việc 02:00 | A bị xóa trắng số CCCD, mã số thuế, số sổ BHXH, giữ mã và họ tên, có dòng nhật ký xóa theo hạn; B còn nguyên | PASS |
| E46 | Bảng 3.8 | TASK-1359. Ở danh sách Nhân viên của MDR, mỗi lần một cách: lọc Trạng thái Đã nghỉ việc; bật "Có ngày nghỉ việc"; bật "Chưa nối tài khoản"; tìm "nv0019"; tìm một phần họ tên của L viết không dấu | Cả năm lần đều có hồ sơ L | PASS |
| E47 | QT-21 b, QT-43.8 d | TASK-1359. Hồ sơ thường Y chưa có số CCCD, thêm theo luồng thêm mới, ghi nhận nghỉ việc 30/11/2026, việc 00:00 đã chuyển Y sang Đã nghỉ việc; NS bật bộ lọc "Thiếu số CCCD", chạy báo cáo tháng, rồi sửa Y không nhập số CCCD | Y hiện ở bộ lọc và ở báo cáo tháng; lần sửa nhận câu 5a: hồ sơ thường có ngày nghỉ việc trước 01/01/2027 không được miễn | PASS |
| E48 | Câu hỏi 7 của story | TASK-1359. Gọi API thêm hồ sơ loại này với mã " NV0031 " và họ tên có khoảng trắng ở đầu và cuối | Lưu với mã "NV0031" và họ tên đã cắt khoảng trắng | PASS |
| E49 | Bảng 4.8 | TASK-1359. Gọi API thêm hồ sơ loại này với mã 30 ký tự, họ tên 200 ký tự, chức danh 100 ký tự | Lưu được | PASS |
| E50 | QT-43.8 a, QT-21 g | TASK-1359. Sau E41 (L đã về Đang làm việc): NS sửa L, chọn một tài khoản đang hoạt động chưa có hồ sơ ở MDR, nhập số CCCD, bấm Lưu | Lưu; hồ sơ nối với tài khoản đó, họ tên lấy theo tài khoản | PASS |
| E51 | Xóa 1, QT-23.2 | TASK-1359. NS mở một hồ sơ loại này vừa thêm nhầm, bấm Xóa, xác nhận; rồi thêm lại hồ sơ loại này với cùng mã | Xóa được với câu Bảng 3.6; lần thêm lại lưu được | PASS |
| E52 | Luồng QT-43.8 bước 1 | TASK-1359. Ở hộp Thêm nhân viên, NS chọn một tài khoản người dùng (họ tên tự điền, ô chỉ xem), rồi mới chọn ô "Đã nghỉ trước 01/01/2027", nhập các ô bắt buộc, bấm Lưu | Sau khi chọn ô: ô Tài khoản người dùng ẩn, ô Họ và tên gõ được; hồ sơ lưu không nối tài khoản nào | PASS |
| E53 | Luồng QT-43.8 bước 1, 2, 5l | TASK-1359. Giao diện tiếng Anh: mở hộp Thêm nhân viên, chọn ô, thử ngày nghỉ việc 01/01/2027, rồi lưu với 30/11/2026 | Nhãn ô đánh dấu, nhãn ô Ngày nghỉ việc, câu 5l và câu thêm hồ sơ hiện bằng tiếng Anh, cùng nghĩa với bản tiếng Việt | PASS |
| E54 | Luồng QT-43.8 bước 2 | TASK-1359. Ngay sau khi thêm hồ sơ L, bấm Back rồi Forward của trình duyệt, rồi tải lại danh sách | Không có hồ sơ thứ hai; danh sách và trang hồ sơ hiện L ở Đã nghỉ việc theo dữ liệu máy chủ | PASS |
| E55 | Migration | TASK-1359. Test e2e trên cơ sở dữ liệu đã chạy migration: xem tám hồ sơ nạp sẵn; chèn một hồ sơ bằng câu lệnh không nêu cột mới, như bản backend trước ghi | Hồ sơ nạp sẵn và hồ sơ vừa chèn không mang dấu của hồ sơ loại này: chưa có số CCCD thì vẫn hiện ở bộ lọc "Thiếu số CCCD" và vẫn bị đòi số khi sửa | PASS |
| E56 | 5b, mục 6 dòng 22 c | TASK-1359. Ở hộp Thêm nhân viên đã chọn ô "Đã nghỉ trước 01/01/2027", NS gõ từng ký tự "NV 0đ0/20-a_b.c" vào ô Mã nhân viên; rồi bỏ chọn ô và gõ thêm "/" | Khi ô được chọn: ô mã không nhận dấu cách, chữ có dấu và "/", còn lại "NV0020-a_b.c". Khi bỏ chọn (hồ sơ thường): ô nhận "/" như trước | PASS |
| E57 | 5b, mục 6 dòng 22 c | TASK-1359. NS gõ mã "NV 0020" ở biểu mẫu thêm hồ sơ thường, rồi mới chọn ô "Đã nghỉ trước 01/01/2027", nhập đủ các ô bắt buộc khác, bấm Lưu | Chọn ô không tự sửa mã đã gõ, chưa báo lỗi; bấm Lưu thì ô Mã nhân viên đánh dấu đỏ với câu ký tự của 5b, không lưu | PASS |
| E58 | 5b, mục 6 dòng 22 c | TASK-1359. MDR có hồ sơ mã NV1A9; gọi API thêm hồ sơ loại này với mã "NV1_9" | Lưu được: dấu _ là một ký tự của mã, không khớp với chữ khác | PASS |
| E59 | 5a, 5d, 5g | TASK-1359. Gọi API thêm hồ sơ loại này, thân yêu cầu không có khóa số CCCD, mã số thuế, số sổ BHXH; lần khác thân yêu cầu không có khóa mã, họ tên, phòng ban, ngày nghỉ việc | Lần đầu lưu được, ba số trống. Lần sau bốn câu 5a cùng lúc, không lưu | PASS |
| E60 | 5a, 5b, Bảng 3.6 | TASK-1359. NS thêm hồ sơ thường: để trống các ô bắt buộc rồi bấm Lưu; nhập mã NV012 đã có ở MDR rồi bấm Lưu; nhập mã NV020 hợp lệ rồi bấm Lưu | Lần một: "Chưa nhập Họ và tên. Hãy nhập Họ và tên" và câu cùng mẫu ở ba ô kia. Lần hai: "Mã nhân viên NV012 đã có ở Mindra. Hãy nhập mã nhân viên khác". Lần ba: "Đã thêm hồ sơ nhân viên NV020"; sửa hồ sơ thì vẫn "Đã lưu hồ sơ nhân viên NV020" | PASS |
| R01 | 2a, QT-31.6 | QTV mở NV012; gọi API thêm, sửa, ghi nghỉ việc bằng phiên QTV | Màn hình chỉ xem, chữ xám "Chỉ người giữ vai trò Nhân sự..."; không có nút Hiện; API trả 403 và một dòng nhật ký Bị từ chối | PASS |
| R02 | Kiểm 4, QT-23.1 | QTV bật ô Sửa FIN-01-HR cho vai trò Kế toán ở HL; KTT mở NV003 và gọi API sửa | Vẫn chỉ xem; API trả 403 | PASS |
| R03 | 2c | Người không có quyền Xem FIN-01-HR ở MDR mở trang và gọi API danh sách | Không có mục Nhân viên; API trả 403 | PASS |
| R04 | 5a | Thêm hồ sơ để trống mã, họ tên, phòng ban, CCCD | Báo bốn ô cùng một lần, đánh dấu đỏ, câu 5a, không lưu | PASS |
| R05 | 5b | Thêm hồ sơ mã NV012 ở MDR | Câu 5b, không lưu | PASS |
| R06 | 5c | Thêm hồ sơ ở MDR nối qc@mindra.vn | Câu 5c nêu NV012, không lưu | PASS |
| R07 | 5d | Thêm hồ sơ ở MDR với CCCD, rồi mã số thuế, rồi BHXH của NV012 | Câu 5d theo ô trùng, nêu NV012, không lưu; ô trống không tính trùng | PASS |
| R08 | 5e, Đ2b | Số tài khoản 5 chữ số, 21 chữ số, có chữ cái | Câu 5e, không lưu, không gửi | PASS |
| R09 | 5f | Gọi API: quản lý trực tiếp là chính hồ sơ; là hồ sơ Đã nghỉ việc; là hồ sơ ở HL; phòng ban Ngừng dùng | Câu theo nguyên nhân ở 5f, không lưu; màn hình không có các lựa chọn đó | PASS |
| R10 | 5g | CCCD 11 chữ số, BHXH 9 chữ số, mã số thuế 11 chữ số | Câu 5g theo ô, không lưu | PASS |
| R11 | 5h | Gọi API: nối hồ sơ với tài khoản Đã khóa | Câu 5h, không lưu; danh sách chọn không có tài khoản đó | PASS |
| R12 | 5i, QT-43.7 | Gọi API: bỏ hoặc đổi tài khoản nối khi hồ sơ có ngày nghỉ; khi Đã nghỉ việc mà tài khoản còn mở; khi Đã nghỉ việc và có tài khoản nhận lương; khi có đề nghị chờ; khi tài khoản nối giữ Kế toán trưởng | Câu 5i với lý do tương ứng, không lưu | PASS |
| R13 | Đ2a | Gửi đề nghị đổi thiếu số tài khoản; gửi đề nghị bỏ thiếu lý do | Câu Đ2a, đánh dấu đỏ, không gửi | BYPASS |
| R14 | Đ2h | Gửi đề nghị không kèm tệp; tệp .docx; tệp 21 MB | Câu Đ2h tương ứng, không gửi | BYPASS |
| R15 | QT-03b | Gửi đề nghị với mật khẩu sai | Không lưu; lần sai được đếm như đăng nhập sai | PASS |
| R16 | 2b, QT-44.6 | Gọi API: người không giữ vai trò Nhân sự gửi đề nghị; một người giữ Nhân sự khác (không phải người gửi) rút đề nghị | Cả hai bị từ chối; người khác chỉ thấy dòng "Chờ duyệt", không có nút Rút | BYPASS |
| R17 | D1a | NS (người gửi) và Trưởng bộ phận QC (chủ hồ sơ) mở hộp duyệt đề nghị của NV012 bằng đường dẫn | Không mở hộp, câu báo không có quyền ở mục 6 dòng 11; một dòng nhật ký Bị từ chối | BYPASS |
| R18 | D3a | KTT bấm Từ chối không nhập lý do | Câu D3a, không lưu | BYPASS |
| R19 | D3c, QT-16.2 | MDR đang ngừng hoạt động; KTT duyệt đề nghị của NV012; NS rút đề nghị | Câu D3c cho cả hai, không đổi gì | BYPASS |
| R20 | D3d | KTT bấm Duyệt, nhập sai mật khẩu | Không duyệt; xử lý như 4.2 bước 2f, lần sai được đếm | BYPASS |
| R21 | D3e | Gọi API: dựng dữ liệu đề nghị A Chờ duyệt mà tài khoản đang dùng của hồ sơ đã khác bản chụp lúc gửi; KTT duyệt A | Câu D3e, không duyệt | BYPASS |
| R22 | QT-44.2 g | Gọi API: người giữ vai trò Kế toán tại MDR (không phải bốn người) mở giấy tờ của đề nghị NV012 | Bị từ chối, một dòng nhật ký Bị từ chối | PASS |
| R23 | Đ3a | Gọi API: NS rút đề nghị vừa được duyệt | Câu Đ3a, không đổi gì | BYPASS |
| R24 | N1a | Ghi ngày nghỉ trước ngày vào làm | Câu N1a, không lưu | PASS |
| R25 | L1a | Gọi API: ngày làm việc lại bằng ngày nghỉ việc; khi sửa ngày làm việc lại cũng vậy | Câu L1a, không lưu | PASS |
| R26 | X1b đến X1e | Gọi API: xóa hồ sơ vừa có tài khoản nhận lương, đề nghị, là quản lý trực tiếp và trưởng phòng | Hiện mọi câu vướng, mỗi câu một dòng theo thứ tự X1b đến X1e, không xóa; từ TASK-1288 ô 28 có thêm câu X1f vì trưởng phòng luôn nối tài khoản (R127) | PASS |
| R27 | X1b | NS bấm Xóa ở NV012 (có tài khoản nhận lương) | Màn hình báo xóa bị chặn với câu X1b, không xóa | PASS |
| R28 | QT-21a g | Gọi API: QTV gọi xem đủ số CCCD của NV012 | Bị từ chối; dòng nhật ký Bị từ chối | PASS |
| R29 | Ma trận hồ sơ | Gọi API trên hồ sơ Đang làm việc chưa có ngày nghỉ: sửa ngày nghỉ, hủy nghỉ việc, làm việc lại, sửa ngày nghỉ ghi nhầm, sửa ngày làm việc lại, hủy làm việc lại | Mỗi lần bị từ chối; hồ sơ không đổi, không gửi email | PASS |
| R30 | N1b | Gọi API trên hồ sơ có ngày nghỉ chưa tới (sau H24): ghi nhận nghỉ việc lần nữa, làm việc lại, sửa ngày nghỉ ghi nhầm, sửa ngày làm việc lại, hủy làm việc lại | Mỗi lần bị từ chối; hồ sơ không đổi, không gửi email | PASS |
| R31 | N4a | Gọi API trên hồ sơ Đã nghỉ việc chưa có ngày làm việc lại: ghi nhận nghỉ việc, sửa ngày nghỉ, hủy nghỉ việc, sửa ngày làm việc lại, hủy làm việc lại | Mỗi lần bị từ chối; hồ sơ không đổi, không gửi email | PASS |
| R32 | L1b | Gọi API trên hồ sơ có ngày làm việc lại (sau H28): ghi nhận nghỉ việc, sửa ngày nghỉ, hủy nghỉ việc, làm việc lại, sửa ngày nghỉ ghi nhầm | Mỗi lần bị từ chối; hồ sơ không đổi | PASS |
| R33 | D3b, Đ3a | Gọi API lần lượt (không đồng thời) trên đề nghị Đã duyệt, Bị từ chối, Đã rút: duyệt, từ chối, rút | Duyệt, từ chối nhận câu D3b; rút nhận câu Đ3a; đề nghị và hồ sơ không đổi, không gửi email | PASS |
| R34 | QT-21, QT-21a | NS đang làm việc ở HL gọi API xem, sửa, ghi nghỉ việc và xem đủ số CCCD của NV012 (hồ sơ MDR) bằng id | Bị từ chối, không lộ dữ liệu của MDR; một dòng nhật ký Bị từ chối | PASS |
| R35 | Đ2h | Nơi lưu tệp lỗi hoặc hết thời gian chờ khi NS gửi đề nghị cho NV012 | Báo lỗi chung; không có đề nghị Chờ duyệt nào; gửi lại sau đó được | BYPASS |
| R36 | Bảng 4.8, 4.8b | Gọi API: mã 31 ký tự; họ tên 201; chức danh 101; tên chủ tài khoản 256; lý do 501 (mỗi lần một trường) | Mỗi lần bị từ chối theo ô, không lưu, không gửi | PASS |
| R37 | 5b, 5d | Thêm hồ sơ ở MDR mã "nv012"; lần khác với CCCD của NV012 viết có dấu gạch và dấu cách | Lần đầu câu 5b, lần sau câu 5d nêu NV012; không lưu | PASS |
| R38 | 5l | TASK-1359. NS thêm hồ sơ loại này với ngày nghỉ việc 01/01/2027, các ô khác hợp lệ | Câu 5l dưới ô Ngày nghỉ việc; không lưu | PASS |
| R39 | 5l, 5k | TASK-1359. Gọi API thêm hồ sơ loại này với ngày nghỉ việc 15/06 của năm sau năm sau | Đúng một câu ở ô Ngày nghỉ việc, là câu 5l; không lưu | PASS |
| R40 | 5k | TASK-1359. Thêm hồ sơ loại này, mỗi lần một ô sai: ngày nghỉ việc 31/12/1999; ngày vào làm 31/12/1999 | Mỗi lần câu 5k nêu đúng tên ô sai, dưới ô đó; không lưu | PASS |
| R41 | 5a, NFR 8 | TASK-1359. NS chọn ô "Đã nghỉ trước 01/01/2027" rồi bấm Lưu khi chưa nhập gì | Bốn ô mã nhân viên, họ và tên, phòng ban, ngày nghỉ việc cùng bị đánh dấu đỏ, mỗi ô một câu 5a; ô Số CCCD không có câu; không lưu | PASS |
| R42 | 5a | TASK-1359. Gọi API thêm hồ sơ loại này, mỗi lần thiếu một ô: mã; họ tên chỉ có khoảng trắng; phòng ban; ngày nghỉ việc | Mỗi lần một câu 5a ở đúng ô; không lưu | PASS |
| R43 | 5b | TASK-1359. Thêm hồ sơ loại này ở MDR với mã "nv012" | Câu 5b; không lưu | PASS |
| R44 | 5d | TASK-1359. Thêm hồ sơ loại này, mỗi lần một số trùng với hồ sơ NV012: số CCCD; mã số thuế; số sổ BHXH | Mỗi lần câu 5d của ô đó, nêu NV012; không lưu | PASS |
| R45 | 5g | TASK-1359. Thêm hồ sơ loại này, mỗi lần một số sai định dạng: số CCCD 11 chữ số; mã số thuế 11 chữ số; số sổ BHXH 9 chữ số | Mỗi lần câu 5g của ô đó; không lưu | PASS |
| R46 | 5f | TASK-1359. Gọi API thêm hồ sơ loại này, mỗi lần một ô: phòng ban Ngừng dùng; phòng ban của HL; quản lý trực tiếp Đã nghỉ việc; quản lý trực tiếp của HL | Mỗi lần câu 5f theo nguyên nhân; không lưu | PASS |
| R47 | Luồng QT-43.8 bước 1, QT-43.8 a | TASK-1359. Gọi API thêm hồ sơ loại này kèm id một tài khoản đang hoạt động; lần khác kèm ba thông tin tài khoản nhận lương | Cả hai lần bị từ chối; không có hồ sơ, không có đề nghị nào được tạo | PASS |
| R48 | QT-43.8 a, 5i | TASK-1359, sửa theo TASK-1471. NS sửa hồ sơ L; lần khác gọi thẳng API để nối tài khoản | Biểu mẫu không có ô Tài khoản người dùng (H124); gọi thẳng API nhận mã của câu 5i lý do 2; hồ sơ vẫn chưa nối tài khoản | PASS |
| R49 | 2a, QT-23.1, QT-31.6 | TASK-1359. Gọi API thêm hồ sơ loại này ở MDR, mỗi lần một người: KTT; kế toán được bật ô Thêm ở hàng FIN-01-HR; QTV; người không có quyền Xem ở hàng FIN-01-HR | Mỗi lần bị từ chối vì không có quyền, có dòng nhật ký Bị từ chối; không lưu | PASS |
| R50 | QT-16.2 | TASK-1359. MDR đang ngừng hoạt động; NS mở danh sách Nhân viên, rồi gọi API thêm hồ sơ loại này | Không có nút Thêm nhân viên; API từ chối; không lưu | PASS |
| R51 | Bảng 4.8 | TASK-1359. Gọi API thêm hồ sơ loại này với ngày nghỉ việc viết "30/11/2026"; lần khác với ngày không có thật 31/11/2026 | Cả hai lần bị từ chối vì dữ liệu sai dạng; không lưu | PASS |
| R52 | Bảng 4.8 | TASK-1359. Gọi API thêm hồ sơ loại này, mỗi lần một ô quá dài: mã 31 ký tự; họ tên 201 ký tự; chức danh 101 ký tự | Mỗi lần bị từ chối theo ô; không lưu | PASS |
| R53 | N4a, L1b | TASK-1359. Trên hồ sơ L, gọi API từng việc: ghi nhận nghỉ việc; sửa ngày nghỉ việc; hủy nghỉ việc; sửa ngày làm việc lại; hủy làm việc lại | Mỗi lần bị từ chối vì trạng thái của hồ sơ không cho, như R29 đến R32; L không đổi | PASS |
| R54 | 5b, 5l, NFR 8 | TASK-1359. Thêm hồ sơ loại này với mã "NV012" đã có ở MDR và ngày nghỉ việc 01/01/2027 | Hai câu 5b và 5l hiện cùng lúc, mỗi câu dưới ô của mình; không lưu | PASS |
| R55 | 5b, mục 6 dòng 22 c, kiểm thêm 47 | TASK-1359. NS chọn ô "Đã nghỉ trước 01/01/2027", dán "NV 0020" vào ô Mã nhân viên, bấm Lưu; lần khác gọi thẳng API với mã "NV 0020", "NVĐ20" | Ô giữ chuỗi đã dán, đánh dấu đỏ khi bấm Lưu, hiện "Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại"; API từ chối cùng quy tắc; không lưu | PASS |
| R56 | L1c, QT-21b f | TASK-1359. Hồ sơ Đã nghỉ việc đã bị xóa trắng dữ liệu cá nhân; NS bấm Làm việc lại, để trống ngày và số CCCD, bấm Lưu | Ô Số CCCD hiện "Hồ sơ đã bị xóa trắng số CCCD. Hãy nhập lại số CCCD trước khi cho làm việc lại"; ô Ngày làm việc lại hiện câu 5a; không lưu | PASS |
| R57 | N1a, issue #127 | TASK-1359. NS thêm hồ sơ loại này với ngày vào làm 01/12/2026 và ngày nghỉ việc 30/11/2026, bấm Lưu; rồi sửa ngày vào làm thành 30/11/2026, bấm Lưu | Lần đầu: câu N1a dưới ô Ngày nghỉ việc, không lưu. Lần sau: lưu được | PASS |
| R58 | 5l, N1a, issue #127 | TASK-1359. Thêm hồ sơ loại này với ngày vào làm 05/02/2027 và ngày nghỉ việc 15/01/2027 | Chỉ câu 5l ở ô Ngày nghỉ việc, không có câu N1a; không lưu | PASS |
| H84 | QT-34 e, issue #129 | TASK-1358. NV012 có 45 mốc lịch sử; NS mở tab Lịch sử thay đổi, bấm "Xem thêm" tới hết. Kiểm: e2e, test frontend, app thật | Thẻ "Lịch sử thay đổi" như khung 739:103059, dòng "45 mốc, mới nhất ở trên"; hiện 20, rồi 40, rồi 45 mốc, mốc cũ nối xuống dưới; nút ở ngay dưới dòng cuối và ẩn khi đủ 45; số CCCD, mã số thuế, BHXH, tài khoản nhận lương đều che | PASS |
| H85 | L-004, QT-34 e | TASK-1358. NS để mở tab Lịch sử thay đổi của NV012, bấm Ghi nhận nghỉ việc, lưu; chuyển qua lại hai tab. Kiểm: test frontend, app thật | Lịch sử có dòng "Ngày nghỉ việc" ở trên cùng, không phải tải lại trang; mỗi lúc chỉ một tab hiện nội dung | PASS |
| H86 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Thêm, Sửa nhân viên: nhập rồi Hủy, Esc, Back; Lưu. Kiểm: test frontend, app thật (`fin02-forms.test.tsx`, `fin02-leave.test.tsx`) | Hỏi; lưu xong mở hồ sơ, không hỏi | PASS, `artifacts/H86-buoc-1-back-hoi.png`, `artifacts/H86-buoc-2-luu-xong.png` |
| H87 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Ghi nhận nghỉ việc, Làm việc lại: đổi ngày rồi Hủy, Esc. Kiểm: test frontend (`fin02-forms.test.tsx`, `fin01-leave.test.tsx`) | Hỏi; "Sửa lại" không hỏi | PASS |
| H88 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Đề nghị tài khoản lương: gõ số; làm lại chỉ với tệp; Hủy, Esc, Back. Kiểm: test frontend, app thật (`fin01-late-saves.test.tsx`, `fin02-forms.test.tsx`) | Hỏi cả hai lần; gửi xong không hỏi | PASS, `artifacts/H88-buoc-1-back-hoi.png`, `artifacts/H88-buoc-2-gui-xong.png` |
| H89 | Bảng 3.0, Bảng 4.8 dòng 7a | TASK-1458. NS mở trang chi tiết của: NV004 ở HL nối tài khoản có số 0912 345 678; một hồ sơ nối tài khoản không có số; RUNTEST2 chưa nối tài khoản. Kiểm: unit test, e2e, test frontend, app thật | Thẻ Thông tin nhân viên có dòng Số điện thoại ở cả ba: "0912 345 678"; để trống; để trống | PASS |
| H90 | Bảng 3.0, Bảng 4.8 dòng 7a | TASK-1458. NS bấm Sửa ở NV004, gõ vào ô Số điện thoại rồi bấm Lưu; mở Sửa của hồ sơ chưa nối; mở Thêm nhân viên. Kiểm: test frontend, app thật (ô chỉ xem) | Ô Số điện thoại hiện số của tài khoản đang nối, chỉ xem, gõ không vào; yêu cầu lưu không kèm số điện thoại; hồ sơ chưa nối thì ô trống; biểu mẫu Thêm không có ô này | PASS |
| E74 | Biên, issue #129 | TASK-1358. Hồ sơ có đúng 20 mốc; rồi thêm một mốc (21). Kiểm: test frontend | 20 mốc: không có nút "Xem thêm"; 21 mốc: hiện 20 mốc mới nhất, bấm một lần thêm 1 mốc cũ nhất rồi nút ẩn | PASS |
| E75 | Issue #129 | TASK-1358. 45 mốc, đã bấm "Xem thêm" (đang hiện 40); nhập Từ ngày rồi Enter. Kiểm: test frontend | Danh sách về 20 mốc mới nhất trong khoảng ngày; còn mốc cũ hơn thì có lại nút | PASS |
| E76 | Đồng thời, FIN-21 UC-03 A1 | TASK-1358. 45 mốc, NS đang ở 20 mốc đầu; người khác sửa hồ sơ; NS bấm "Xem thêm" hai lần, rồi mở lại tab. Kiểm: e2e | Hai lần thêm ra 20 và 5 mốc, không mốc nào lặp hay sót, tổng vẫn 45; mở lại thì mốc mới ở trên cùng | PASS |
| E77 | Bảng 3.8 | TASK-1358. Hồ sơ không có mốc nào; rồi nhập một khoảng ngày không có thay đổi. Kiểm: test frontend | Lần đầu "Chưa có thay đổi nào"; lần sau "Không có thay đổi nào trong khoảng ngày đã chọn"; không có bảng, không có nút "Xem thêm" | PASS |
| E78 | Đồng thời, mất dữ liệu | Hai người cùng sửa một hồ sơ nhân viên: A mở "Sửa hồ sơ <mã>" và gõ vào ô Chức danh, B lưu một thay đổi khác, màn của A đọc lại dữ liệu khi biểu mẫu còn mở, A bấm Lưu. Kiểm: test frontend, e2e | Yêu cầu của A mang phiên bản lúc A mở biểu mẫu, không mang phiên bản vừa đọc lại, nên máy chủ từ chối và thay đổi của B không bị ghi đè | PASS |
| E79 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Gửi đề nghị chậm, đóng, mở hộp khác, câu trả lời về. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp sau còn; trang báo đã gửi | PASS |
| E80 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Hủy nghỉ việc, Hủy ngày làm việc lại chậm, đóng, mở Sửa và gõ. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp Sửa còn nguyên | PASS |
| E81 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Hai hồ sơ đã xem: mở Ghi nhận nghỉ việc, Sửa, hoặc bấm Hiện ở hồ sơ này rồi Back về hồ sơ kia. Kiểm: test frontend (`employee-pages.test.tsx`), app thật. Chặn hồi quy, không phải sửa lỗi | Không hộp nào, không số nào của hồ sơ trước; không lệnh ghi | PASS, `artifacts/E81-buoc-1-ve-ho-so-kia.png` |
| E82 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Thêm nhân viên, Lưu chậm: như TC-06 E62. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Như TC-06 E62 | PASS |
| E83 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Gửi đề nghị tài khoản lương, bước kiểm chậm; Hủy; bước kiểm xong khi đang hỏi. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Chỉ một hộp trả lời được; "Ở lại" giữ chữ và tệp; "Vẫn rời đi" không gửi gì | PASS |
| E84 | Mục 6 dòng 19 f, MSG-CHUNG-41 (finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0); rà soát đủ trường hợp 29/12/2026 | Đang hiện cảnh báo ngày nghỉ xa, hoặc số tài khoản trùng: Esc, rồi Esc lần nữa. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Lần đầu như "Sửa lại", không hỏi; lần sau hỏi MSG-CHUNG-37 | PASS |
| E85 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Bấm Xóa, bước kiểm chậm; mở Sửa và gõ; câu hỏi xóa về. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Câu hỏi không đè lên biểu mẫu; chữ còn; không xóa | PASS |
| E86 | Mục 6 dòng 17; rà soát đủ trường hợp 29/12/2026 | Đề nghị tài khoản lương: "Gửi đề nghị", rồi "Vẫn gửi" ở cảnh báo, máy chủ chậm. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Nút vừa bấm khóa, giữ nguyên chữ và có dấu chờ bên cạnh | PASS, `artifacts/E86-buoc-1-dau-cho-khi-gui.png` |
| E88 | Bảng 3.8, FIN-21 UC-03 bước 2 | TASK-1459. Lịch sử của RUNTEST2 có 5 mốc; nhập Đến ngày 23/12/2026 rồi Từ ngày 28/12/2026. Kiểm: test frontend, app thật | Sau ô thứ nhất không còn mốc nào; sau ô thứ hai hiện câu khoảng ngày ngược và đủ 5 mốc | PASS |
| E87 | Bảng 4.8 dòng 7a | TASK-1458. Trong biểu mẫu Sửa của NV004, đổi ô Tài khoản người dùng sang "Không nối tài khoản", rồi chọn lại tài khoản cũ. Kiểm: test frontend, app thật (bước đầu) | Ô Số điện thoại trống khi tài khoản đang chọn không phải tài khoản đang nối; chọn lại thì hiện lại số | PASS |
| R78 | Bảng 3.8, MSG-CHUNG-16 | TASK-1358. Ở lịch sử của hồ sơ: nhập Từ ngày sau Đến ngày; rồi nhập ngày không có thật (31/31/2027). Kiểm: test frontend, app thật | Câu "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại"; câu "Từ ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy"; khoảng ngược thì bỏ lọc theo ngày, hiện đủ mọi mốc (TASK-1459); ngày sai thì danh sách giữ nguyên, không gọi API | PASS |
| R79 | MSG-CHUNG-35 | TASK-1358. API lịch sử của hồ sơ trả lỗi khi mở; rồi trả lỗi ở lần bấm "Xem thêm"; bấm Tải lại. Kiểm: test frontend | Lỗi hiện tại chỗ của lịch sử kèm nút Tải lại, phần còn lại của trang vẫn dùng được; lỗi ở "Xem thêm" thì 20 mốc đã hiện còn nguyên; bấm Tải lại thì đọc tiếp được | PASS |
| R80 | MSG-CHUNG-16 (rà soát 28/12/2026) | FIN-01 Sửa hồ sơ nhân viên có Ngày vào làm 05/01/2027: gõ 31/06/2027, Lưu | Bị từ chối, tên ô Ngày vào làm; mở lại vẫn 05/01/2027 | PASS |
| R81 | MSG-CHUNG-16 (rà soát 28/12/2026) | FIN-01 Ghi nhận nghỉ việc; Làm việc lại; Thêm hồ sơ nghỉ trước 2027: gõ ô ngày 31/06/2027, Lưu | Cả ba bị từ chối với tên ô Ngày nghỉ việc, Ngày làm việc lại, Ngày nghỉ việc; không phải câu chưa nhập hay câu chung | PASS |
| R82 | MSG-CHUNG-10, mục 6 dòng 7 | Người khác xóa hồ sơ NV020 sau khi mình mở trang; mình bấm Lưu ở "Sửa", ghi nhận và hủy nghỉ việc, làm việc lại và hủy làm việc lại, Xóa. Làm lại khi hồ sơ bị xóa giữa lúc kiểm và lúc ghi; khi người xóa không còn vai trò tại pháp nhân (phần này chỉ kiểm ở test frontend). Kiểm: e2e (`employees.e2e-spec.ts`), test frontend (`employee-pages.test.tsx`) | Không lưu gì; "Hồ sơ nhân viên NV020 đã được <họ tên>, <vai trò>, xóa lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang", không có vai trò thì bỏ phần vai trò; hộp Sửa giữ nguyên chữ đã gõ; Xóa thì câu hiện ngay trên trang | PASS |
| R83 | MSG-CHUNG-10, phân quyền | Xóa hồ sơ của pháp nhân khác, đang có rồi đã xóa; xóa mã định danh chưa từng có. Kiểm: e2e (`employees.e2e-spec.ts`) | Không tìm thấy; không lộ là hồ sơ từng tồn tại | PASS |
| R84 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Lịch sử nhân viên đọc lại lỗi. Kiểm: test frontend (`fin02-reads.test.tsx`) | Như TC-06 R53 | PASS |
| R85 | Mục 6 dòng 17; rà soát đủ trường hợp 29/12/2026 | Danh sách đề nghị lương của hồ sơ đọc lỗi 500, mất mạng, trình duyệt ngoại tuyến. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Nói không đọc được kèm "Tải lại", không nói "Hồ sơ chưa có đề nghị nào" | PASS |
| R86 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Danh sách và trang nhân viên đọc lại lỗi khi hộp đang nhập; 404. Kiểm: test frontend, app thật (`fin02-reads.test.tsx`) | Còn cả hộp; 404 thì không tìm thấy trang | PASS; ca 404 kiểm bằng test frontend, `artifacts/R86-buoc-2-mat-mang.png` |
| R87 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Danh sách chọn của form nhân viên lỗi lần đầu; đọc lại lỗi, 403. Kiểm: test frontend (`fin02-openers.test.tsx`, `fin02-reads.test.tsx`) | Như TC-07 R44 | PASS |
| R88 | Bảng 3.0 | TASK-1458. Gửi thẳng yêu cầu sửa hồ sơ kèm trường `phone`. Kiểm: e2e (`employees.e2e-spec.ts`) | Bị từ chối (400), hồ sơ không đổi | PASS |

## Ảnh chụp của phần TASK-1458, chạy 2026-12-29

- artifacts/H89-buoc-1-so-cua-tai-khoan.png, artifacts/H89-buoc-2-chua-noi-de-trong.png, artifacts/H89-kich-thuoc-390.png: H89, hồ sơ đã nối, hồ sơ chưa nối, và khung điện thoại.
- artifacts/H90-buoc-1-chi-xem.png: H90, ô chỉ xem trong biểu mẫu Sửa.
- artifacts/E87-buoc-1-chon-khong-noi.png: E87, ô trống khi chọn "Không nối tài khoản".

## Ảnh chụp của phần TASK-1459, chạy 2026-12-29

- artifacts/E88-buoc-1-loc-mot-dau.png, artifacts/E88-buoc-2-khoang-nguoc-hien-du.png: E88, lọc theo một ô không còn mốc nào, rồi khoảng ngược thì hiện đủ 5 mốc.

## Ảnh chụp của phần MSG-CHUNG-10, chạy 2026-12-29

- artifacts/R82-buoc-1-luu-ho-so-da-bi-xoa.png: R82, bấm Lưu khi người khác vừa xóa hồ sơ; chức danh đang gõ còn nguyên.
- artifacts/R82-buoc-2-bam-xoa.png: R82, bấm Xóa, câu báo hiện ngay trên trang.

## Ảnh chụp của phần TASK-1358, chạy 2026-12-25

- artifacts/H84-buoc-1-20-moc.png, artifacts/H84-buoc-2-het-moc.png: H84, 20 mốc kèm nút Xem thêm, rồi đủ 45 mốc và nút ẩn.
- artifacts/H85-buoc-1-dong-nghi-viec.png: H85, dòng Ngày nghỉ việc đứng đầu, ngày viết dạng dd/mm/yyyy.
- artifacts/R78-buoc-1-khoang-nguoc.png: R78, câu báo khoảng ngày ngược.

## Ghi chú kết quả

Lần chạy 2026-12-25 (TASK-1358): 8 PASS, 0 FAIL. H84, H85, R78 làm trên app thật; ở H84 đã thử số CCCD và mã số thuế cá nhân, số sổ BHXH và tài khoản nhận lương lấy từ test. E74 đến E77 và R79 lấy từ test e2e và test frontend; các nhánh của bảng dùng chung có test ở `features/record-history`. Khi chạy H85 thấy ngày hiện dạng 2026-12-31, có từ trước, đã sửa thành 31/12/2026.


- H06: Phần màn hình (ô tài khoản nhận lương và tệp trong hộp Thêm) chờ TASK-1148 theo quyết định của chủ dự án. Phần máy chủ kiểm qua API: thiếu mật khẩu bị từ chối, hồ sơ lưu với ba ô trống, đề nghị Nhập Chờ duyệt, vai trò duyệt Kế toán trưởng: đạt
- H10: Hộp gửi đề nghị chờ TASK-1148. Phần máy chủ qua API và phần trang hồ sơ (dòng Chờ duyệt, nút Rút đề nghị): đạt
- H16: Rút đề nghị trên màn hình: Đã rút, có thời điểm rút, một dòng nhật ký: đạt. Nút Đề nghị đổi chờ TASK-1148. Ghi thêm: rút xong không có câu báo (khóa `done.withdrawn` không được dùng)
- H17: Mục đề nghị có mọi trạng thái và lọc theo trạng thái: đạt. Nút Mở giấy tờ chờ TASK-1148
- H19: Nút Mở giấy tờ trong hộp duyệt chờ TASK-1148. Route mở giấy tờ ở máy chủ đã kiểm ở R22
- R13: Hộp gửi đề nghị chờ TASK-1148. Máy chủ trả FIELD_REQUIRED ở số tài khoản (đề nghị đổi) và ở lý do (đề nghị bỏ), không gửi: đạt
- R14: Hộp gửi đề nghị chờ TASK-1148. Máy chủ: thiếu tệp BANK_DOCUMENT_REQUIRED; tệp .docx và tệp 21 MB nhận BANK_DOCUMENT_INVALID ở ô file: đạt

Từ TASK-1353 (2026-12-25) các case dưới đây không còn áp dụng: nhân viên tự gửi đề nghị ở Hồ sơ của tôi, Trưởng bộ phận nhân sự xác nhận, biểu mẫu Thêm không còn ô tài khoản nhận lương. Kết quả PASS của ngày 2026-12-11 đổi thành BYPASS; case thay thế nằm ở phần bổ sung.

- H06: TASK-1353: biểu mẫu Thêm không còn ô tài khoản nhận lương; thay bằng H69, R67
- H10: TASK-1353: Nhân sự không còn gửi đề nghị; thay bằng H52
- H16: TASK-1353: nút Rút đề nghị chỉ còn ở Hồ sơ của tôi; thay bằng H55
- H17: TASK-1353: Kế toán trưởng không còn mở được giấy tờ; thay bằng H56, H66, R62
- H19: TASK-1353: thay bằng H64
- R13: TASK-1353: thay bằng R42, R44
- R14: TASK-1353: thay bằng R47 đến R49
- H11: TASK-1353: gửi qua route của Nhân sự, đã bỏ; thay bằng H53
- H12: TASK-1353: Nhân sự gửi, Kế toán trưởng duyệt; thay bằng H54
- H13: TASK-1353: Bảng 3.2 cũ (hồ sơ của Kế toán trưởng); thay bằng H60, H61, H63
- H14: TASK-1353: Đ2d cũ; thay bằng E41, E43
- H15: TASK-1353: Nhân sự không còn gửi cho hồ sơ Đã nghỉ việc; thay bằng H68, E59
- H18: TASK-1353: Kế toán trưởng không còn là người xác nhận; thay bằng H64
- H20: TASK-1353: thay bằng H64
- H21: TASK-1353: dựa vào H20; thay bằng H80
- H22: TASK-1353: hồ sơ chưa nối tài khoản không còn có đề nghị (QT-44.2 i, QT-44.7b d)
- H23: TASK-1353: thay bằng H65
- H33: TASK-1353: dựa vào H20; thay bằng H81
- H34: TASK-1353: câu "Muốn đổi tài khoản nhận lương..." đã bỏ; thay bằng H52 đến H58
- H48: TASK-1353: dựa vào H10, H17, H19; thay bằng H78
- E01: TASK-1353: route cũ; thay bằng E36
- E02: TASK-1353: thay bằng E37
- E09: TASK-1353: người gửi và tiêu chí trùng đã đổi (cùng nối một tài khoản thay cho cùng CCCD); thay bằng E51, E52, E54
- E10: TASK-1353: thay bằng E54
- E11: TASK-1353: thay bằng E51 và H64 (dòng Lưu ý và thông báo kiểm soát kiểm ở test e2e của bước 9 trong plan)
- E12: TASK-1353: thay bằng E47
- E13: TASK-1353: thay bằng R46, E50
- E22: TASK-1353: nửa đầu (gửi đề nghị cho hồ sơ chưa nối) không còn; nửa sau thay bằng E62
- E24: TASK-1353: thêm hồ sơ không còn nhận số tài khoản; thay bằng E47 (mã số thuế 10 và 12 chữ số đã có ở R10)
- E32: TASK-1353: thay bằng E58
- E33: TASK-1353: hồ sơ chưa nối không còn gửi được; thay bằng E63
- R16: TASK-1353: route cũ; thay bằng R38, R39
- R17: TASK-1353: thay bằng R55
- R18: TASK-1353: thay bằng R56
- R19: TASK-1353: thay bằng E61, R41
- R20: TASK-1353: thay bằng R59
- R21: TASK-1353: thay bằng R60
- R23: TASK-1353: thay bằng R53
- R35: TASK-1353: thay bằng R51
- Rà soát 28/12/2026, ô ngày không hợp lệ (phần chung ở FIN-02 US-02) (R80, R81):
  - R80 chạy trên Chrome, đọc database thấy ngày cũ còn nguyên: artifacts/R80-buoc-2-ho-so-nhan-vien.png. R81 chỉ có test tự động. "Bị từ chối" nghĩa là: không lưu gì, ngày đã lưu trước đó còn nguyên khi mở lại, ô vẫn hiện đúng chữ đã gõ, ô có viền đỏ, dưới ô có câu MSG-CHUNG-16 với tên ô của case.
  - Khi có ô ngày sai, trình duyệt báo kèm các lỗi nó tự kiểm được; lỗi chỉ máy chủ biết (trùng mã, trùng CCCD, tài khoản bị khóa) hiện ở lần Lưu sau. Phần này chưa đúng FIN-01 mục 6 dòng 8, đang chờ chủ dự án.

## Lần chạy 2026-12-25 (TASK-1359)

Chạy H04 và 55 case của TASK-1359. Các case khác không bị ảnh hưởng, giữ kết quả của lần chạy 2026-12-11. Case có ảnh chạy trên trình duyệt ở http://localhost:3000; case không có ảnh chạy bằng test e2e của backend trên Postgres và Redis thật (`prior-leavers`, `scheduled-jobs`, `access-review`, `accounting-lookups`), riêng R39, R58 gọi thẳng API. H58 (báo cáo tháng), H59 (việc 00:00) và phần gọi API của các case có ảnh cũng kiểm bằng e2e.

Ngày 2026-12-26 chạy lại H54 và E50, chụp lại ảnh, sau khi sửa dấu `*` của số bị che hiện lệch cao thấp. Đã đo độ lệch của dấu `*` trên trình duyệt ở mọi màn trong bảng dưới: trước khi sửa lệch 1 đến 2 px ở hộp duyệt đề nghị, đối tác cá nhân và Hồ sơ của tôi (Nguồn tiền đã có bản sửa riêng nên không lệch); sau khi sửa là 0 px ở cả sáu màn.

## Ảnh chụp

| Case | Ảnh |
| --- | --- |
| H04 | artifacts/H04-buoc-1-them-ho-so-thuong.png |
| H52 | artifacts/H52-buoc-1-chon-o-da-nghi.png, artifacts/H52-buoc-2-bo-chon.png |
| H53 | artifacts/H53-buoc-1-da-them.png |
| H54 | artifacts/H54-buoc-1-du-o.png |
| H56 | artifacts/H56-buoc-1-luu-khong-cccd.png |
| H57 | artifacts/H57-buoc-1-bat-bo-loc.png, artifacts/H57-buoc-2-tat-bo-loc.png |
| H58 | artifacts/H58-buoc-1-ra-soat-quyen.png |
| H59 | artifacts/H59-buoc-1-truoc-ngay-lam-lai.png |
| E41 | artifacts/E41-buoc-1-lam-viec-lai.png, artifacts/E41-buoc-2-doi-cccd.png |
| E42 | artifacts/E42-buoc-1-hop.png, artifacts/E42-buoc-2-ve-dang-lam-viec.png |
| E46 | artifacts/E46-buoc-1-loc-da-nghi.png, artifacts/E46-buoc-2-tim-khong-dau.png |
| E50 | artifacts/E50-buoc-1-noi-duoc.png |
| E51 | artifacts/E51-buoc-1-da-xoa.png, artifacts/E51-buoc-2-them-lai.png |
| E52 | artifacts/E52-buoc-1-bo-tai-khoan.png, artifacts/E52-buoc-2-khong-noi.png |
| E53 | artifacts/E53-buoc-1-cau-5l-tieng-anh.png, artifacts/E53-buoc-2-da-them-tieng-anh.png |
| E54 | artifacts/E54-buoc-1-forward.png, artifacts/E54-buoc-2-danh-sach.png |
| E56 | artifacts/E56-buoc-1-loc-ky-tu.png |
| E57 | artifacts/E57-buoc-1-cau-bao-ky-tu.png |
| E60 | artifacts/E60-buoc-1-thieu-o.png, artifacts/E60-buoc-2-trung-ma.png, artifacts/E60-buoc-3-sua.png |
| R38 | artifacts/R38-buoc-1-cau-bao-5l.png |
| R40 | artifacts/R40-buoc-1-nam-ngay-nghi.png, artifacts/R40-buoc-2-nam-ngay-vao-lam.png |
| R41 | artifacts/R41-buoc-1-bon-o-bat-buoc.png |
| R43 | artifacts/R43-buoc-1-trung-ma.png |
| R48 | artifacts/H124-buoc-1-khong-co-o-tai-khoan.png |
| R54 | artifacts/R54-buoc-1-hai-cau-bao.png |
| R55 | artifacts/R55-buoc-1-dan-ma-sai.png |
| R56 | artifacts/R56-buoc-1-doi-cccd.png |
| R57 | artifacts/R57-buoc-1-nghi-truoc-vao-lam.png |
| Cửa sổ rộng 375 px | artifacts/kich-thuoc-375-hop-them.png |

Ảnh số bị che, sau khi sửa ở style chung của mindra-ui:

| Màn hình | Ảnh |
| --- | --- |
| Hồ sơ nhân viên: dữ liệu cá nhân, tài khoản nhận lương, bảng đề nghị | artifacts/so-che-ho-so-nhan-vien.png |
| Lịch sử thay đổi của hồ sơ | artifacts/so-che-lich-su-thay-doi.png |
| Bảng so sánh trong hộp duyệt đề nghị | artifacts/so-che-so-sanh-de-nghi.png |
| Hồ sơ của tôi | artifacts/so-che-ho-so-cua-toi.png |
| Số tài khoản tiền gửi ở Nguồn tiền | artifacts/so-che-tai-khoan-tien-gui.png |
| Đối tác cá nhân | artifacts/so-che-doi-tac-ca-nhan.png |

## Case bổ sung của TASK-1353 (change request, 2026-12-25)

Mã case ở mục này (H52 đến H83, E36 đến E73, R38 đến R76) đánh riêng cho TASK-1353 và trùng số với một số case của TASK-1359 ở bảng trên (hai task làm song song). Khi nhắc tới case của mục này hãy ghi kèm "TASK-1353", ví dụ "TASK-1353 H52"; ảnh trong `artifacts/` có tên bắt đầu bằng mã case của mục này đều thuộc TASK-1353, trừ các ảnh liệt kê ở mục "Ảnh chụp" của TASK-1359.

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-08 (luồng gửi, luồng xác nhận, 2a, 2b, 5i, Đ1a đến Đ3a, D1a đến D3g, dòng nghiệm thu 12, 14, 15, 16, 19, 20, 25, 29 đến 32), uc-4-02 (Mô tả ngắn, bước 1, H1a, H1b), uc-4-07 (bước 3, 4, 3f); rules.md QT-17 h, QT-43.7 c, QT-44.2 đến QT-44.9, QT-47.2, Bảng 3.2, 3.3a, 3.3b, 3.6, 3.7c, 3.8; sequences.md#9, #11, #15, #16 -->

Dữ liệu: như phần trên, sau migration của TASK-1353 và sau khi chạy bước `hr-department-flag` của lệnh `seed-update` (hoặc trên database cài mới): Bộ phận Nhân sự của HL mang dấu, trưởng phòng là NS; MDR chưa có phòng mang dấu. "QC" là Trưởng bộ phận QC (hồ sơ NV012 ở MDR nối qc@mindra.vn, đã có tài khoản nhận lương Vietcombank). Từ TASK-1353 trạng thái gọi là Chờ xác nhận, Đã xác nhận, Từ chối; case cũ còn ghi tên cũ.
Route mới: `POST /me/payroll-documents`, `POST /me/payroll-requests/checks` (kiểm trước khi hỏi mật khẩu), `POST /me/payroll-requests`, `GET /me/payroll-requests`, `POST /me/payroll-requests/:id/withdraw`, `GET /me/approver-status`. Case ghi "gọi API" kiểm ở máy chủ; case đồng thời (E36 đến E39) và case migration (H74) viết thành test e2e. Sau mỗi thao tác đổi trạng thái trên màn hình (gửi, rút, xác nhận, từ chối, đặt dấu), `/release` bấm Back rồi Forward như E55.

### Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Hồ sơ của tôi (khối tài khoản nhận lương, hộp gửi, hộp rút, mục đề nghị), màn hình Nhân viên, Đề nghị chờ tôi duyệt và hộp xác nhận, menu tài khoản, màn hình Phòng ban, sáu route `/me`, migration, lệnh cài đặt ban đầu | 9/9 | H52, H55, H56, H67, H64, H75, H70, R38, H74, H73 |
| Phân vùng | Trường của hộp gửi (Bảng 4.8b): thiếu từng trường, số chỉ có dấu gạch, sai định dạng, giống hệt tài khoản đang dùng, chỉ khác tên chủ, có dấu cách và gạch | 8/8 | R42 đến R46, E47, E50 |
| Phân vùng | Tệp giấy tờ (Đ2h): thiếu, sai đuôi, đổi đuôi, quá cỡ, của người khác, đã gắn, lưu lỗi, mất kết nối | 8/8 | R47 đến R52 |
| Biên | Số tài khoản 6 và 20 chữ số; tên chủ 255; lý do 500; lý do từ chối 1.000; tệp 20 MB | Hai phía mỗi mốc | E47, R45, E48, R36 (cũ), R57, E49, R48 |
| Bảng quyết định | Chốt người xác nhận (Bảng 3.2, QT-44.5 d, h): hồ sơ thường; hồ sơ của Trưởng bộ phận nhân sự; pháp nhân chưa có phòng mang dấu; Trưởng bộ phận nhân sự công ty mẹ là chủ hồ sơ; Trưởng bộ phận nhân sự không hợp lệ; Tổng giám đốc của pháp nhân không hợp lệ; hết người | 7/7 cột | H60, H61, H62, H63, E41, E43, E42 |
| Bảng quyết định | Người xác nhận hợp lệ lúc quyết định (QT-17 d, QT-44.5 b c, QT-44.9 b c): giữ vai trò đã chốt và hợp lệ; là người gửi hoặc chủ hồ sơ; bị khóa; hồ sơ Đã nghỉ việc; không còn là trưởng phòng mang dấu; người mới giữ vai trò đã chốt; không còn ai giữ vai trò đã chốt; vai trò chốt theo quy tắc cũ | 8/8 cột | H64, R55, E40, E44, R61, H79, E40, E45 |
| Bảng quyết định | Khối tài khoản nhận lương ở Hồ sơ của tôi (H1a, H1b): có hay chưa có tài khoản × không có đề nghị, đang chờ (nhập, đổi, bỏ), gần nhất bị từ chối, gần nhất đã rút × pháp nhân hoạt động hay ngừng | 9/9 cột | H52 đến H55, H57, H58, E46, E53 |
| Bảng quyết định | Mở giấy tờ (QT-44.2 g): người gửi, người xác nhận, Nhân sự tại pháp nhân của hồ sơ, Kế toán trưởng, người khác | 5/5 cột | H56, H64, H66, R62 |
| Bảng quyết định | Mục menu (4.2): Kế toán trưởng, Tổng giám đốc, Trưởng bộ phận nhân sự, người khác | 4/4 cột | H75, H76 |
| Bảng quyết định | Câu cảnh báo số trùng (Đ2f, Đ2g): có và không có quyền Xem ở pháp nhân của hồ sơ trùng; hai hồ sơ cùng nối một tài khoản | 4/4 cột | E50, E51, E52, E54 |
| Trạng thái × thao tác | Đề nghị: 4 trạng thái × xác nhận, từ chối, rút, với người gửi và người xác nhận mới | 3/3 chuyển; 9/9 ô cấm | H55, H64, H65, R53, R58, R33 (cũ) |
| Trạng thái × thao tác | Dấu Bộ phận Nhân sự: chưa có, có ở phòng này, có ở phòng khác × đặt, bỏ | 2/2 chuyển; 1/1 ô cấm | H70, H71, R63 |
| Mốc thời gian | Ngày gửi trong câu H1a, H1b theo giờ Việt Nam quanh nửa đêm | 2/2 | E56 |
| Đồng thời | Một đề nghị chờ mỗi hồ sơ; xác nhận và rút; hai phòng cùng nhận dấu; gửi đề nghị lúc trưởng phòng mang dấu bị bỏ | 4/4 | E36, E37, E38, E39 |
| Phụ thuộc ngoài | Nơi lưu tệp; email bảo mật khi xác nhận | 2/2 | R51, E58 |
| Danh sách | Mục đề nghị của hồ sơ ở Hồ sơ của tôi: rỗng, nhiều trạng thái, lọc theo trạng thái, sắp theo ngày gửi | 4/4 | E57, H56 |
| Phân quyền | Hồ sơ của mình và của người khác; Nhân sự; pháp nhân đang làm việc khác pháp nhân của hồ sơ; pháp nhân ngừng hoạt động; đang dùng mật khẩu tạm; người đã nghỉ còn tài khoản mở; người không có hồ sơ | 7/7 cột | H52, R38, R39, H59, R41, R64, E59, R65 |
| Nhánh biểu đồ | #9, #11, #15, #16 trong phạm vi | Đủ | Cột Nhánh |
| Ngoài phạm vi | #9 opt nhắc 08:00 và Tổng giám đốc từ lần nhắc đầu (QT-44.7, QT-44.5 g); tin Lark; ba dòng Lưu ý mới; nhãn Thiếu tệp; số tài khoản 34 ký tự; quét mã độc | — | `out_of_scope` của story |
| Câu hỏi mở | Chủ hồ sơ đã nghỉ việc mà tài khoản còn mở (câu 10): chủ dự án đã chốt, E59 kiểm cả gửi và xác nhận; hồ sơ cùng CCCD chưa nối (câu 11): chủ dự án đã chốt, R40; dấu trên phòng Ngừng dùng (câu 12): BA đã trả lời ở issue #125, E44 và R77 | — | Chờ BA |

### Case

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H52 | Gửi 1, 2; H1b; Bảng 3.6 | QC đang làm việc ở MDR, hồ sơ NV012 không có đề nghị chờ; mở Hồ sơ của tôi, bấm Đề nghị đổi, chọn Techcombank, số 1903456789012, tên chủ, lý do, tệp PDF; bấm Gửi đề nghị; nhập lại mật khẩu | Một đề nghị Đổi Chờ xác nhận, chụp tài khoản đang dùng; câu Đã gửi của Bảng 3.6 nêu "Trưởng bộ phận nhân sự của Hoàn Long"; khối hiện câu H1b nêu "đổi" và ngày gửi kèm nút Rút đề nghị, không còn nút đề nghị; tài khoản đang dùng không đổi; một dòng nhật ký FIN-01-HR | PASS | artifacts/H52-buoc-3-da-gui-de-nghi-doi.png |
| H53 | Gửi 1; H1a; QT-44.2 c | Nhân viên có hồ sơ ở HL chưa có tài khoản nhận lương; mở Hồ sơ của tôi | Câu H1a và chỉ nút Đề nghị nhập. Gửi xong: đề nghị Nhập, ba thông tin cũ trống; câu chờ và câu Đã gửi nêu "nhập"; người xác nhận là Trưởng bộ phận nhân sự | PASS | artifacts/H53-buoc-1-chua-co-tai-khoan-chi-nut-nhap.png, artifacts/H53-buoc-2-qc-da-gui-de-nghi-nhap.png, artifacts/H53-buoc-3-da-gui-nguoi-xac-nhan-truong-bo-phan-nhan-su.png |
| H54 | QT-44.2 h, kiểm 20 | QC bấm Đề nghị bỏ; hộp chỉ có ô Lý do và tệp; gửi; NS xác nhận | Câu chờ nêu "bỏ"; xác nhận xong ba ô tài khoản nhận lương của NV012 trống; qc@mindra.vn nhận email bảo mật báo đã bỏ | PASS | artifacts/H54-buoc-1-hop-de-nghi-bo.png, artifacts/H54-buoc-2-da-gui-de-nghi-bo.png |
| H55 | Gửi 3, QT-44.6 | QC có đề nghị Đổi đang chờ; bấm Rút đề nghị; ở hộp hỏi bấm Không; bấm lại rồi bấm Rút đề nghị | Hộp hỏi nêu mã NV012 và chữ "đổi". Bấm Không: không đổi gì. Rút: đề nghị Đã rút có thời điểm rút; câu Đã rút của Bảng 3.6; nút Đề nghị đổi và Đề nghị bỏ hiện lại; một dòng nhật ký | PASS | artifacts/H55-buoc-1-hop-hoi-rut.png, artifacts/H55-buoc-2-da-rut-nut-hien-lai.png |
| H56 | Gửi 5, Bảng 3.8 | QC có bốn đề nghị ở bốn trạng thái; xem mục Đề nghị đổi tài khoản nhận lương ở Hồ sơ của tôi; lọc Trạng thái "Từ chối"; bấm Mở ở một dòng | Mỗi dòng có ngày gửi, người gửi, loại, số tài khoản mới dạng che, trạng thái, người quyết định, ngày quyết định, lý do từ chối, giấy tờ kèm nút Mở; mới nhất ở trên; lọc chỉ còn dòng Từ chối; tệp mở trong Finny, một dòng nhật ký mở giấy tờ | PASS | artifacts/H56-buoc-1-bang-de-nghi-bon-trang-thai.png, artifacts/H56-buoc-2-loc-tu-choi.png |
| H57 | H1b từ chối | Đề nghị gần nhất của NV012 (đã có tài khoản) bị từ chối với lý do "Sai tên chủ tài khoản"; QC mở Hồ sơ của tôi | Dưới tài khoản đang dùng hiện câu từ chối nêu ngày gửi và lý do; có nút Đề nghị đổi và Đề nghị bỏ, không có Đề nghị nhập | PASS | artifacts/H57-buoc-1-cau-tu-choi-va-nut.png |
| H58 | H1a, H1b, QT-16.2 a | MDR đang ngừng hoạt động; QC (còn vai trò ở HL) mở Hồ sơ của tôi | Khối của MDR vẫn hiện tài khoản dạng che; không có nút đề nghị nào; câu ngừng hoạt động nêu tên Mindra | PASS | artifacts/H58-buoc-1-phap-nhan-ngung-hoat-dong-khong-co-nut.png, artifacts/H58-buoc-2-chua-co-tai-khoan-phap-nhan-ngung-hoat-dong.png |
| H59 | 4.2 điều kiện trước, QT-44.7 f | Người có hồ sơ nối ở cả HL và MDR, đang làm việc ở HL; gửi đề nghị nhập ở khối MDR | Gửi được, không phải chuyển pháp nhân; đề nghị thuộc hồ sơ MDR, người xác nhận tính theo MDR; khối HL không đổi | PASS | artifacts/H59-buoc-1-gui-o-khoi-mdr-khi-dang-lam-viec-o-hl.png |
| H60 | Bảng 3.2 trường hợp 1, kiểm 32 | KTT gửi đề nghị đổi cho hồ sơ NV002 của mình ở HL | Vai trò xác nhận là Trưởng bộ phận nhân sự của HL; câu Đã gửi không có "của Hoàn Long"; NS thấy dòng này ở Đề nghị chờ tôi duyệt; KTT chỉ thấy câu chờ và nút Rút đề nghị, danh sách chờ duyệt của KTT không có dòng này | PASS | artifacts/H60-buoc-1-ktt-gui-nguoi-xac-nhan-truong-bo-phan-nhan-su.png, artifacts/H60-buoc-2-danh-sach-cua-ktt-khong-co-dong-nay.png |
| H61 | Bảng 3.2 trường hợp 2 | NS gửi đề nghị đổi cho hồ sơ NV003 của mình | Vai trò xác nhận là Tổng giám đốc của HL; câu Đã gửi nêu "Tổng giám đốc"; TGĐ HL thấy dòng này, NS không thấy | PASS | artifacts/H61-buoc-1-nguoi-xac-nhan-tong-giam-doc.png, artifacts/H61-buoc-2-ns-khong-thay-dong-cua-minh.png, artifacts/H61-buoc-3-tgd-thay-dong.png |
| H62 | QT-44.5 d, i; Đ2d; kiểm 30 | GĐ MDR gửi đề nghị cho hồ sơ NV001 của mình ở MDR | Vai trò xác nhận là Trưởng bộ phận nhân sự của HL; câu Đã gửi nêu "của Hoàn Long"; NS xác nhận được | PASS | artifacts/H62-buoc-1-giam-doc-mdr-gui-truong-bo-phan-nhan-su-cua-hoan-long.png |
| H63 | QT-44.5 ví dụ 3, kiểm 14 | NS có thêm hồ sơ ở MDR nối tài khoản của mình; gửi đề nghị nhập cho hồ sơ đó | Vai trò xác nhận là Tổng giám đốc của MDR; câu Đã gửi nêu "Tổng giám đốc"; GĐ MDR xác nhận được | PASS | artifacts/H63-buoc-1-ns-gui-cho-ho-so-o-mdr-tong-giam-doc.png, artifacts/H63-buoc-2-giam-doc-mdr-xac-nhan.png |
| H64 | Xác nhận 1 đến 4; QT-44.7 f; kiểm 19 | Sau H52; NS đang làm việc ở HL mở Đề nghị chờ tôi duyệt, bấm dòng NV012, bấm Mở ở giấy tờ, bấm Xác nhận, nhập đúng mật khẩu | Hộp có tiêu đề và nút "Xác nhận", tài khoản đang dùng dạng che, tài khoản mới đủ số; tệp mở trong hộp. Xác nhận xong: hồ sơ nhận tài khoản mới và thời điểm đổi; đề nghị Đã xác nhận có người và thời điểm quyết định; câu của Bảng 3.6; dòng rời danh sách, số ở menu giảm; hai dòng nhật ký cùng mã truy vết; qc@mindra.vn nhận email bảo mật theo câu mới của Bảng 3.3d | PASS | artifacts/H64-buoc-1-hop-xac-nhan.png, artifacts/H64-buoc-2-giay-to-mo-o-tab-moi.png, artifacts/H64-buoc-2-giay-to-mo-trong-finny.png, artifacts/H64-buoc-3-da-xac-nhan-dong-roi-danh-sach.png |
| H65 | Xác nhận 3, 4 | NS gõ lý do "Sai tên chủ tài khoản" rồi bấm Từ chối | Dưới ô Lý do có chữ xám báo lý do sẽ hiện cho nhân viên; đề nghị Từ chối kèm lý do; hồ sơ giữ tài khoản đang dùng; một dòng nhật ký; QC thấy câu của H57 | PASS | artifacts/H65-buoc-1-hop-xac-nhan-de-nghi-doi.png, artifacts/H65-buoc-2-da-tu-choi.png |
| H66 | QT-44.2 g, Bảng 3.8 | Người giữ vai trò Nhân sự tại MDR mở mục Đề nghị đổi tài khoản nhận lương của NV012 ở màn hình Nhân viên, bấm Mở | Bảng có đủ cột như H56, trạng thái theo tên mới; tệp mở được; một dòng nhật ký | PASS | artifacts/H66-buoc-1-bang-de-nghi-o-nhan-vien.png |
| H67 | 2a, 2b, Đ1a | NS mở NV012 ở màn hình Nhân viên khi đề nghị của H52 còn chờ | Không có nút Đề nghị nhập, đổi, bỏ, không có nút Rút đề nghị; hiện dòng "Chờ xác nhận" nêu loại "đổi" | PASS | artifacts/H67-buoc-1-nhan-vien-chi-xem-cho-xac-nhan.png |
| H68 | 2b, kiểm 12, 14, 25 | NS mở lần lượt: hồ sơ Đang làm việc chưa nối tài khoản; hồ sơ Đã nghỉ việc chưa nối; hồ sơ Đã nghỉ việc mà tài khoản nối đã khóa | Dưới mục Tài khoản nhận lương hiện chữ xám tương ứng của 2b, nêu mã hồ sơ; không có nút đề nghị | PASS | artifacts/H68-buoc-1-dang-lam-viec-chua-noi.png, artifacts/H68-buoc-2-da-nghi-chua-noi.png, artifacts/H68-buoc-3-da-nghi-tai-khoan-da-khoa.png |
| H69 | Thêm 4, 5; #16 | NS bấm Thêm nhân viên, nhập hồ sơ có nối tài khoản, lưu | Biểu mẫu không có ô Ngân hàng, Số tài khoản, Tên chủ tài khoản, Giấy tờ; không hỏi mật khẩu; hồ sơ lưu với ba ô trống; không có đề nghị nào | PASS | artifacts/H69-buoc-1-bieu-mau-them-nhan-vien-khong-co-o-tai-khoan-nhan-luong.png, artifacts/H69-buoc-2-da-luu-khong-hoi-mat-khau.png |
| H70 | 4.7 bước 2, 3; Bảng 4.7 dòng 6; Bảng 3.3a | Người giữ vai trò Nhân sự ở MDR thêm phòng ban, chọn trưởng phòng, đánh dấu "Là Bộ phận Nhân sự", lưu | Lưu được; mở Sửa thấy ô đang đánh dấu; GĐ MDR nhận thông báo kiểm soát câu đặt dấu, nêu trưởng phòng hiện tại; dòng nhật ký có giá trị dấu | PASS | artifacts/H70-buoc-1-them-phong-danh-dau-la-bo-phan-nhan-su.png, artifacts/H70-buoc-2-mo-sua-o-dang-danh-dau.png |
| H71 | 4.7 bước 4 | Sau H70; sửa phòng đó, bỏ dấu, lưu; rồi đặt dấu cho một phòng chưa có trưởng phòng | Lần đầu: GĐ MDR nhận câu bỏ dấu. Lần sau: câu đặt dấu ghi "phòng chưa có trưởng phòng" | PASS | artifacts/H71-buoc-1-dat-dau-cho-phong-chua-co-truong-phong.png |
| H72 | QT-17 h, QT-44.5 a | MDR có phòng mang dấu với trưởng phòng hợp lệ X; QC gửi đề nghị đổi | Vai trò xác nhận là Trưởng bộ phận nhân sự của MDR; câu Đã gửi không có "của Hoàn Long"; X xác nhận được, NS không thấy dòng này | PASS | artifacts/H72-buoc-1-nguoi-xac-nhan-truong-bo-phan-nhan-su-cua-mdr.png, artifacts/H72-buoc-2-ns-khong-thay.png, artifacts/H72-buoc-3-truong-phong-mang-dau-cua-mdr-xac-nhan.png |
| H73 | QT-47.2 a | Chạy lệnh cài đặt ban đầu trên database trống | Bộ phận Nhân sự của HL mang dấu; không phòng nào của MDR mang dấu | PASS |  |
| H74 | Migration | Database ở bản ngay trước, có Bộ phận Nhân sự của HL, một đề nghị chờ vai trò Tổng giám đốc và một đề nghị chờ vai trò Kế toán trưởng; chạy migration; rồi chèn một đề nghị như bản backend trước vẫn chèn | Migration không đặt dấu cho phòng nào (quyết định 3 của chủ dự án, 2026-12-25: dấu của HL do bước seed-update đặt, xem H83); đề nghị thứ nhất có vai trò xác nhận Tổng giám đốc, đề nghị thứ hai để trống; cột vai trò duyệt cũ còn nguyên giá trị; lần chèn kiểu cũ thành công | PASS |  |
| H75 | 4.2 Mô tả ngắn | KTT, TGĐ HL và NS lần lượt mở menu tài khoản | Cả ba thấy mục Đề nghị chờ tôi duyệt, kèm số khi có đề nghị chờ | PASS | artifacts/H75-buoc-1-menu-truong-bo-phan-nhan-su.png, artifacts/H75-buoc-2-menu-tong-giam-doc.png, artifacts/H75-buoc-3-menu-ke-toan-truong.png |
| H76 | 4.2 Mô tả ngắn | QC, không giữ vai trò Kế toán trưởng, Tổng giám đốc và không là trưởng phòng mang dấu, mở menu tài khoản | Không có mục Đề nghị chờ tôi duyệt; các mục khác như cũ | PASS | artifacts/H76-buoc-1-menu-qc-khong-co-muc.png |
| H77 | 5i lý do (8), QT-43.7 c | Người giữ vai trò Nhân sự khác bỏ nối, rồi đổi tài khoản nối của hồ sơ NV003 (đang nối với tài khoản của NS, trưởng phòng mang dấu, NS còn một hồ sơ Đang làm việc khác ở MDR); sau đó đổi tài khoản nối của hồ sơ NV002 của KTT; bước 4 (TASK-1470): NS chỉ có hồ sơ NV003 | Hai lần đầu: câu 5i với lý do Trưởng bộ phận nhân sự, không lưu. Hồ sơ của KTT bị chặn bằng lý do (7), vì là hồ sơ Đang làm việc cuối cùng của người giữ Kế toán, Kế toán trưởng (TASK-1470). Bước 4: lý do (7) đứng trước lý do (8) nên câu nêu vai trò Nhân sự | PASS | artifacts/H77-buoc-1-bo-noi-ho-so-truong-bo-phan-nhan-su.png, artifacts/H77-buoc-2-doi-noi-ho-so-truong-bo-phan-nhan-su.png, artifacts/H77-buoc-3-ho-so-ke-toan-truong.png, artifacts/H77-buoc-4-con-mot-ho-so-thi-ly-do-7.png |
| H78 | Bảng 3.3b, QT-17 h | Trong tháng có: gửi, xác nhận, mở giấy tờ của một đề nghị; đặt dấu, bỏ dấu và đổi tên một phòng ban; chạy việc báo cáo đầu tháng sau | Email báo cáo của pháp nhân có dòng cho từng việc, chữ "xác nhận" thay "duyệt", số tài khoản chỉ 4 số cuối | PASS |  |
| H79 | QT-44.9 a, b | Đề nghị của KTT chốt Trưởng bộ phận nhân sự của HL; người giữ vai trò Nhân sự khác đổi trưởng phòng của phòng mang dấu sang Y (hợp lệ) | Đề nghị vẫn Chờ xác nhận; Y thấy và xác nhận được; NS mở thì nhận câu D1a | PASS | artifacts/H79-buoc-1-truong-phong-moi-xac-nhan-duoc.png |
| H80 | QT-44.8 a, b; kiểm 3 | qc@mindra.vn đã dùng hai địa chỉ email trong 90 ngày; NS xác nhận đề nghị của NV012 | Mỗi địa chỉ một email bảo mật, số tài khoản chỉ 4 số cuối | PASS |  |
| H81 | QT-34 e | NS mở tab Lịch sử thay đổi của NV012 sau H64 | Có mốc đổi tài khoản nhận lương, người thao tác là NS, mọi số đều che | PASS | artifacts/H81-buoc-1-lich-su-thay-doi.png |
| E36 | Đ2e, QT-44.6 a | Gọi API: QC gửi hai đề nghị cho NV012 cùng lúc | Đúng một đề nghị Chờ xác nhận; request kia nhận câu Đ2e | PASS |  |
| E37 | D3b, Đ3a | Gọi API: NS xác nhận cùng lúc QC rút; lần khác NS xác nhận cùng một đề nghị từ hai phiên | Mỗi lần đúng một thao tác thắng; request kia nhận câu D3b hoặc Đ3a; hồ sơ chỉ đổi khi xác nhận thắng | PASS |  |
| E38 | 3f, QT-17 h | Gọi API: hai request cùng lúc đặt dấu cho hai phòng khác nhau của MDR | Đúng một phòng mang dấu; request kia nhận câu 3f; đúng một thông báo kiểm soát | PASS |  |
| E39 | QT-44.5 e | Gọi API: KTT gửi đề nghị cùng lúc với request bỏ trưởng phòng của phòng mang dấu ở HL | Cả hai request xong, không lỗi máy chủ; đề nghị Chờ xác nhận và có ít nhất một người xác nhận hợp lệ: TGĐ HL nếu chốt sau khi bỏ, hoặc người thay theo QT-44.9 c nếu chốt trước | PASS |  |
| E40 | QT-44.9 a, c; Bảng 3.7c | Đề nghị của KTT chốt Trưởng bộ phận nhân sự của HL; quản trị viên khóa tài khoản NS; sau đó mở khóa | Lúc NS bị khóa: đề nghị vẫn chờ, TGĐ HL thấy ở Đề nghị chờ tôi duyệt và mở được hộp. Sau khi mở khóa: NS lại xác nhận được, TGĐ HL không còn thấy dòng này | PASS |  |
| E41 | QT-44.5 e, kiểm 15 | Tài khoản NS đang khóa lúc KTT gửi đề nghị cho NV002; sau đó mở khóa NS | Câu Đã gửi nêu "Tổng giám đốc"; sau khi mở khóa NS mở đề nghị thì nhận câu D1a; TGĐ HL xác nhận được | PASS |  |
| E42 | QT-44.5 h, kiểm 31 | MDR ngừng hoạt động, tài khoản NS đang khóa; TGĐ HL gửi đề nghị cho hồ sơ NV001 của mình; sau đó mở khóa NS | Gửi được; câu Đã gửi là câu chưa có người xác nhận hợp lệ; không ai mở được hộp, kể cả TGĐ HL; sau khi mở khóa NS xác nhận được | PASS |  |
| E43 | QT-44.5 d bậc Tổng giám đốc | Tài khoản NS đang khóa; QC gửi đề nghị cho NV012 ở MDR; lần khác cả NS và GĐ MDR đều bị khóa | Lần đầu chốt Tổng giám đốc của MDR. Lần sau chốt Tổng giám đốc của HL. Cả hai lần câu Đã gửi nêu "Tổng giám đốc" | PASS |  |
| E44 | QT-17 d, câu hỏi 12 | Trưởng phòng mang dấu của HL: hồ sơ đã chuyển Đã nghỉ việc mà tài khoản còn mở; lần khác phòng mang dấu đang Ngừng dùng; KTT gửi đề nghị | Cả hai lần không tính là Trưởng bộ phận nhân sự hợp lệ: chốt Tổng giám đốc của HL | PASS |  |
| E45 | QT-44.9 c, đề nghị theo quy tắc cũ | Đề nghị đang chờ gửi trước TASK-1353: người gửi là NS, vai trò duyệt Kế toán trưởng, hồ sơ NV012 | Hồ sơ và danh sách hiện "Chờ xác nhận"; KTT mở thì nhận câu D1a; NS là người gửi nên không xác nhận được; người thay theo QT-44.5 d là GĐ MDR xác nhận được | PASS | artifacts/E45-buoc-1-nguoi-thay-xac-nhan-de-nghi-kieu-cu.png |
| E46 | H1a từ chối | Hồ sơ chưa có tài khoản nhận lương, đề nghị nhập gần nhất bị từ chối | Câu từ chối nêu ngày gửi và lý do, kèm nút Đề nghị nhập | PASS | artifacts/E46-buoc-1-chua-co-tai-khoan-bi-tu-choi.png |
| E47 | Đ2b, QT-44.1 d | QC gửi với số "0011-0098-76543"; lần khác số 6 chữ số; lần khác số 20 chữ số | Lưu 0011009876543; hai lần sau gửi được | PASS | artifacts/E47-buoc-1-so-co-gach-luu-chuan.png, artifacts/E47-buoc-2-so-6-chu-so.png, artifacts/E47-buoc-3-so-20-chu-so.png |
| E48 | Bảng 4.8b | Gọi API: gửi với tên chủ tài khoản 255 ký tự và lý do 500 ký tự; NS từ chối với lý do 1.000 ký tự | Gửi và từ chối được; đọc lại đủ ký tự | PASS |  |
| E49 | Đ2h | QC gửi với tệp PNG đúng 20 MB | Gửi được | PASS | artifacts/E49-buoc-1-tep-png-20mb-gui-duoc.png |
| E50 | Đ2c, QT-44.2 d | QC gửi đề nghị đổi chỉ khác tên chủ tài khoản | Gửi được | PASS | artifacts/E50-buoc-1-chi-khac-ten-chu.png |
| E51 | Đ2f, QT-44.7b a | QC, không có quyền Xem ở hàng FIN-01-HR tại HL, gửi số đang là tài khoản nhận lương của NV004 ở HL; bấm Sửa lại; gửi lại rồi bấm Vẫn gửi | Cảnh báo ghi "của một hồ sơ khác", câu trả về của máy chủ không chứa mã NV004; Sửa lại về hộp, dữ liệu còn nguyên; Vẫn gửi rồi mới hỏi mật khẩu, một lần; đề nghị được gửi | PASS | artifacts/E51-buoc-1-canh-bao-so-trung.png, artifacts/E51-buoc-2-sua-lai-ve-hop-du-lieu-con.png, artifacts/E51-buoc-3-van-gui-da-gui.png |
| E52 | Đ2f có quyền Xem | NS gửi cho hồ sơ NV003 số đang là tài khoản nhận lương của NV012 ở MDR | Cảnh báo nêu "NV012 tại Mindra" | PASS | artifacts/E52-buoc-1-canh-bao-neu-ma-ho-so.png |
| E53 | H1b sau khi đóng | Đề nghị gần nhất của NV012 là Đã rút; trước đó có một đề nghị Từ chối | Không hiện câu từ chối; có nút Đề nghị đổi và Đề nghị bỏ | PASS | artifacts/E53-buoc-1-da-rut-khong-hien-cau-tu-choi.png |
| E54 | Đ2g; QT-44.7b a | QC gửi số trùng số mới của một đề nghị Chờ xác nhận ở hồ sơ khác; lần khác người có hai hồ sơ cùng nối một tài khoản gửi cho hồ sơ thứ hai số đang dùng ở hồ sơ thứ nhất | Lần đầu cảnh báo Đ2g, Vẫn gửi thì gửi. Lần sau không có cảnh báo | PASS | artifacts/E54-buoc-1-canh-bao-trung-de-nghi-dang-cho.png, artifacts/E54-buoc-2-canh-bao-d2g-de-nghi-dang-cho.png |
| E55 | Bài học L-004 | QC gửi đề nghị, bấm Back rồi Forward; rút đề nghị, bấm Back rồi Forward | Mỗi lần trang hiện trạng thái mới đọc từ máy chủ: không hiện lại nút hay câu của trạng thái cũ | PASS | artifacts/E55-buoc-1-sau-gui-back-forward.png, artifacts/E55-buoc-2-sau-rut-back-forward.png |
| E56 | H1a, H1b ngày gửi | Đề nghị gửi lúc 23:30 ngày 02/01/2027 và 00:30 ngày 03/01/2027 giờ Việt Nam | Câu chờ ghi 02/01/2027 và 03/01/2027 | PASS | artifacts/E56-buoc-1-gui-2330-ngay-0201.png, artifacts/E56-buoc-2-gui-0030-ngay-0301.png |
| E57 | Bảng 3.8 | Hồ sơ nối tài khoản chưa có đề nghị nào; mở Hồ sơ của tôi | Mục Đề nghị đổi tài khoản nhận lương hiện câu trống của Bảng 3.8 | PASS | artifacts/E57-buoc-1-muc-de-nghi-rong.png |
| E58 | QT-44.8, FIN-04 QT-28.1 | Máy chủ email không trả lời khi NS xác nhận đề nghị của NV012 | Xác nhận vẫn lưu; email bảo mật nằm trong hàng chờ và được gửi lại tối đa ba lần; NS không phải bấm lại | PASS |  |
| E59 | Bảng 3.7b, câu hỏi 10 | Người có hồ sơ Đã nghỉ việc mà tài khoản còn mở, đăng nhập không có pháp nhân làm việc; gửi đề nghị đổi ở Hồ sơ của tôi | Gửi được như hồ sơ Đang làm việc. Việc xác nhận đề nghị này chờ trả lời câu hỏi 10 | PASS | artifacts/E59-buoc-1-nguoi-da-nghi-co-nut-de-nghi-nhap.png, artifacts/E59-buoc-2-da-gui-duoc.png |
| E60 | D3g, QT-44.9 f | QC gửi đề nghị; quản trị viên khóa tài khoản QC; NS mở hộp xác nhận; gọi API xác nhận; rồi từ chối | Hộp không có nút Xác nhận, hiện câu D3g; API xác nhận bị từ chối với câu D3g, hồ sơ không đổi; từ chối được | PASS | artifacts/E60-buoc-1-chu-ho-so-bi-khoa-khong-co-nut-xac-nhan.png |
| E61 | D3c, QT-16.2 b | MDR ngừng hoạt động khi NV012 còn đề nghị chờ; QC bấm Rút đề nghị; NS bấm Xác nhận, rồi Từ chối | Nút Rút đề nghị và hộp xác nhận vẫn hiện; cả ba lần nhận câu MSG-CHUNG-08 nêu tên Mindra, không hỏi mật khẩu, không đổi gì | PASS | artifacts/E61-buoc-1-rut-khi-phap-nhan-ngung.png, artifacts/E61-buoc-2-xac-nhan-khi-phap-nhan-ngung.png, artifacts/E61-buoc-3-tu-choi-khi-phap-nhan-ngung.png |
| E62 | X1d | Gọi API: xóa NV020 cùng lúc với chọn NV020 làm quản lý trực tiếp của hồ sơ khác | Hoặc xóa được và request kia bị từ chối, hoặc request kia lưu và xóa bị chặn; không có quản lý trỏ tới hồ sơ đã xóa | PASS |  |
| E63 | QT-46.3 | Hồ sơ nối tài khoản ở MDR có họ tên `<b>Thu</b>`; người đó gửi đề nghị, chọn Vẫn gửi ở cảnh báo Đ2f; chạy báo cáo đầu tháng sau | Email báo cáo hiện nguyên văn `<b>Thu</b>`, không thành chữ đậm | PASS |  |
| R38 | QT-44.2 a, i | Gọi API: QC gửi đề nghị với id hồ sơ NV002 của MDR; đọc danh sách đề nghị của hồ sơ đó; mở giấy tờ và rút đề nghị của người khác | Mọi lần bị từ chối như hồ sơ không có, không lộ dữ liệu; không có đề nghị mới; mỗi lần một dòng nhật ký Bị từ chối | PASS |  |
| R39 | QT-44.2 a | Gọi API: NS, giữ vai trò Nhân sự tại MDR, gửi đề nghị cho NV012 qua route `/me`; gọi route gửi và rút cũ của màn hình Nhân viên | Route `/me` từ chối vì không phải hồ sơ của NS; hai route cũ không còn | PASS |  |
| R40 | QT-44.2 a, câu hỏi 11 | Gọi API: người dùng gửi đề nghị cho hồ sơ ở pháp nhân khác cùng số CCCD nhưng chưa nối tài khoản | Bị từ chối, không có đề nghị mới; Hồ sơ của tôi không có khối của hồ sơ đó | PASS |  |
| R41 | QT-16.2 a | Gọi API: QC gửi đề nghị khi MDR ngừng hoạt động | Bị từ chối với câu MSG-CHUNG-08, không lưu | PASS |  |
| R42 | Đ2a | QC gửi đề nghị đổi, bỏ trống Số tài khoản | Ô đánh dấu đỏ, câu Đ2a nêu "Số tài khoản", không gửi, không hỏi mật khẩu | PASS | artifacts/R42-buoc-1-thieu-so-tai-khoan.png |
| R43 | Đ2a | QC gửi với Số tài khoản chỉ gồm dấu gạch và dấu cách | Câu Đ2a, không phải câu Đ2b | PASS | artifacts/R43-buoc-1-so-chi-co-gach.png |
| R44 | Đ2a, MSG-CHUNG-14 | QC gửi đề nghị đổi bỏ trống Lý do; lần khác gửi đề nghị bỏ với Lý do chỉ có khoảng trắng | Dưới ô Lý do hiện câu chưa nhập Lý do, không gửi | PASS | artifacts/R44-buoc-1-thieu-ly-do.png, artifacts/R44-buoc-2-de-nghi-bo-ly-do-khoang-trang.png |
| R45 | Đ2b | QC gửi với số 5 chữ số; 21 chữ số; số có chữ | Mỗi lần câu Đ2b theo quy tắc 6 đến 20 chữ số đang dùng, không gửi | PASS | artifacts/R45-buoc-1-so-5-chu-so.png, artifacts/R45-buoc-2-so-21-chu-so.png, artifacts/R45-buoc-3-so-co-chu.png |
| R46 | Đ2c | QC gửi đề nghị đổi với cả ba thông tin giống tài khoản đang dùng | Câu Đ2c, không gửi | PASS | artifacts/R46-buoc-1-giong-tai-khoan-dang-dung.png |
| R47 | Đ2h | QC bấm Gửi đề nghị khi chưa chọn tệp | Câu buộc đính kèm giấy tờ, không gửi (nhãn Thiếu tệp ngoài phạm vi) | PASS | artifacts/R47-buoc-1-chua-chon-tep.png |
| R48 | Đ2h, MSG-CHUNG-29 | QC chọn tệp PDF 21 MB | Câu nêu đúng tên tệp và 20 MB; không lưu tệp; hộp và dữ liệu đã nhập giữ nguyên | PASS | artifacts/R48-buoc-1-tep-21mb.png |
| R49 | Đ2h | QC chọn tệp .docx | Câu tệp giấy tờ ngân hàng không hợp lệ, không gửi | PASS | artifacts/R49-buoc-1-tep-docx.png |
| R50 | Đ2h, kiểm 29, MSG-CHUNG-27 | QC chọn tệp đuôi .pdf nhưng nội dung không phải PDF | Câu MSG-CHUNG-27; không lưu tệp, không gửi | PASS | artifacts/R50-buoc-1-tep-gia-pdf.png |
| R51 | Đ2h, MSG-CHUNG-35 | Nơi lưu tệp lỗi khi QC tải giấy tờ; lần khác kết nối bị ngắt giữa chừng | Lần đầu câu tải tệp không thành công. Lần sau câu mất kết nối kèm nút Tải lại. Cả hai lần không có đề nghị, dữ liệu đã nhập giữ nguyên, tệp không tự gửi lại | PASS | artifacts/R51-buoc-1-noi-luu-tep-loi.png, artifacts/R51-buoc-2-mat-ket-noi-co-nut-tai-lai.png |
| R52 | Đ2h | Gọi API: QC gửi đề nghị với id tệp do người khác tải lên; lần khác với id tệp đã gắn vào một đề nghị | Bị từ chối theo ô giấy tờ, không gửi | PASS |  |
| R53 | Đ3a | QC bấm Rút đề nghị khi NS vừa xác nhận ở phiên khác | Câu Đ3a, không đổi gì | PASS | artifacts/R53-buoc-1-rut-khi-da-xac-nhan.png |
| R54 | QT-03b, 4.2 bước 2f | QC nhập sai mật khẩu ở hộp hỏi lại khi gửi; lần khác bấm Đóng | Không gửi; lần sai được đếm như đăng nhập sai; Đóng thì về hộp gửi, dữ liệu còn nguyên | PASS | artifacts/R54-buoc-1-sai-mat-khau.png, artifacts/R54-buoc-2-dong-ve-hop-gui-du-lieu-con.png |
| R55 | D1a | QC (người gửi và chủ hồ sơ), KTT, và người giữ vai trò Nhân sự tại MDR không phải trưởng phòng mang dấu lần lượt mở đường dẫn hộp xác nhận đề nghị của NV012 | Không mở hộp; câu MSG-CHUNG-01; mỗi lần một dòng nhật ký Bị từ chối | PASS |  |
| R56 | D3a | NS bấm Từ chối khi ô Lý do trống; lần khác chỉ có khoảng trắng | Câu D3a, không lưu | PASS | artifacts/R56-buoc-1-tu-choi-thieu-ly-do.png |
| R57 | Bảng 4.8b | Gọi API: NS từ chối với lý do 1.001 ký tự | Bị từ chối theo ô lý do, đề nghị vẫn Chờ xác nhận | PASS |  |
| R58 | D3b, kiểm 16 | TGĐ HL mở cùng một đề nghị trên hai thiết bị, xác nhận ở thiết bị thứ nhất, bấm Xác nhận ở thiết bị thứ hai | Câu D3b, không hỏi mật khẩu, không đổi gì, không gửi thêm email | PASS | artifacts/R58-buoc-1-xac-nhan-lan-hai-d3b.png |
| R59 | D3d | NS bấm Xác nhận, nhập sai mật khẩu | Không xác nhận; xử lý như 4.2 bước 2f, lần sai được đếm | PASS | artifacts/R59-buoc-1-xac-nhan-sai-mat-khau.png |
| R60 | D3e | Gọi API: dựng đề nghị Chờ xác nhận mà tài khoản đang dùng của hồ sơ đã khác bản chụp lúc gửi; NS xác nhận | Câu D3e, không xác nhận | PASS |  |
| R61 | D3f, QT-44.9 c | NS mở hộp xác nhận; ở phiên khác NS bị thay khỏi ô Trưởng phòng của phòng mang dấu; NS bấm Xác nhận, rồi Từ chối có lý do | Cả hai lần câu D3f, không hỏi mật khẩu, không đổi gì | PASS | artifacts/R61-buoc-1-xac-nhan-khi-khong-con-la-truong-phong.png, artifacts/R61-buoc-2-tu-choi-khi-khong-con-la-truong-phong.png |
| R62 | QT-44.2 g | Gọi API: KTT tại MDR và người giữ vai trò Kế toán tại MDR mở giấy tờ của đề nghị NV012 | Cả hai bị từ chối, mỗi lần một dòng nhật ký Bị từ chối | PASS |  |
| R63 | 3f | HL đã có Bộ phận Nhân sự mang dấu; đánh dấu cho Bộ phận Kinh doanh, lưu | Câu 3f nêu Hoàn Long và mã phòng đang mang dấu; không lưu; không có thông báo kiểm soát | PASS | artifacts/R63-buoc-1-cau-3f-da-co-phong-mang-dau.png |
| R64 | QT-04 c | Gọi API: người đang phải đổi mật khẩu tạm gửi đề nghị, tải giấy tờ, rút đề nghị | Cả ba bị chặn như các route khác, không lưu | PASS |  |
| R65 | QT-44.2 a | Gọi API: người dùng không có hồ sơ nhân viên nào tải giấy tờ và gửi đề nghị | Bị từ chối, không lưu tệp | PASS |  |
| R66 | 4.2 Mô tả ngắn | QC mở thẳng đường dẫn của danh sách Đề nghị chờ tôi duyệt | Danh sách hiện câu trống của Bảng 3.8, không thấy đề nghị của ai | PASS | artifacts/R66-buoc-1-qc-mo-thang-danh-sach.png |
| R67 | Thêm 4 | Gọi API: thêm hồ sơ kèm trường tài khoản nhận lương như bản trước | Yêu cầu bị từ chối vì trường không được nhận; không có hồ sơ, không có đề nghị | PASS |  |
| R68 | 4.7 6b, QT-31.6 | Gọi API: người chỉ có quyền Xem và quản trị viên sửa phòng ban để đặt dấu | Bị từ chối như các lần ghi phòng ban khác, dấu không đổi | PASS |  |
| R69 | TASK-1317; 4.2 Mô tả ngắn | Trưởng phòng của phòng mang dấu chưa giữ vai trò ở pháp nhân nào; có một đề nghị chốt vai trò Trưởng bộ phận nhân sự của pháp nhân đó; người này mở menu tài khoản | Không có mục Đề nghị chờ tôi duyệt, không có số đếm cạnh tên | PASS | artifacts/R69-buoc-1-truong-phong-chua-vai-tro-khong-co-muc.png |
| R70 | TASK-1317; D1a | Người ở R69 mở thẳng đường dẫn của danh sách Đề nghị chờ tôi duyệt và của hộp xác nhận | Không thấy đề nghị nào, không mở được hộp xác nhận; đề nghị vẫn Chờ xác nhận | PASS | artifacts/R70-buoc-1-mo-thang-danh-sach.png |
| R71 | TASK-1317; D3f | Gọi API: người ở R69 xác nhận, rồi từ chối đề nghị đó; Tổng giám đốc của pháp nhân và Trưởng bộ phận nhân sự của công ty mẹ mở đề nghị | Hai lần quyết định bị từ chối, không đổi gì; hai người kia không mở được vì đề nghị không chuyển sang người thay (QT-44.5 g chưa làm) | PASS |  |
| H82 | TASK-1317 | Sau R71, quản trị viên gán cho người đó một vai trò bất kỳ; người đó mở menu tài khoản, mở đề nghị, xác nhận | Thấy mục và số đếm; mở được hộp; xác nhận được như H64 | PASS | artifacts/H82-buoc-1-co-vai-tro-thay-muc-va-so.png, artifacts/H82-buoc-2-xac-nhan-duoc.png |
| E67 | Câu hỏi 10; QT-43.4 e | Người đã nghỉ việc ở mọi pháp nhân, tài khoản còn mở, mở Hồ sơ của tôi | Thấy tài khoản nhận lương đã che và câu trạng thái; chưa có nút đề nghị và mục đề nghị (chờ chủ dự án duyệt danh sách route mở cho người đã nghỉ); gọi thẳng các route `/me/payroll-*` bị từ chối như R48 của TC-02 | BYPASS |  |
| E68 | Gửi 2, Đ2h | QC gửi, máy chủ báo Đ2c; QC sửa tên chủ tài khoản rồi gửi lại với cùng tệp | Tệp chỉ được tải lên một lần; đề nghị gửi được | PASS | artifacts/E68-buoc-2-gui-lai-cung-tep.png |
| E69 | Đ1a, đề nghị theo quy tắc cũ | NS mở hồ sơ có đề nghị chờ gửi trước TASK-1353 (chưa có vai trò xác nhận) ở màn hình Nhân viên | Dòng "Chờ xác nhận" nêu loại, người gửi, thời điểm gửi; không nêu người xác nhận | PASS | artifacts/E69-buoc-1-de-nghi-kieu-cu-khong-neu-nguoi-xac-nhan.png |
| E70 | Đ2h | QC chọn một tệp bị máy chủ từ chối (R50), rồi chọn tệp khác | Câu báo của tệp cũ mất ngay khi chọn tệp mới; gửi lại thì tệp mới được tải lên | PASS | artifacts/E70-buoc-2-chon-tep-khac-cau-bao-mat.png |
| E71 | 4.2 bước 1, dòng nghiệm thu 2 | QC mở Hồ sơ của tôi, xem phần Dữ liệu cá nhân | Có chữ xám "Muốn sửa, hãy báo bộ phận Nhân sự"; không còn câu "hãy đưa giấy tờ ngân hàng cho bộ phận Nhân sự" | PASS | artifacts/E71-buoc-1-chu-xam-du-lieu-ca-nhan.png |
| H83 | QT-47.2 a, quyết định 3 | Database đã cài, HL có đúng một phòng Đang dùng tên "Bộ phận Nhân sự", chưa phòng nào mang dấu; chạy `seed-update` không tham số, rồi chạy với `--apply --run-by`; chạy lần nữa | Lần xem trước báo "Sẽ đổi" và không ghi gì; lần ghi đặt dấu cho đúng phòng đó, có một dòng nhật ký, không gửi thông báo kiểm soát; lần sau báo "Đã đúng". HL có hai phòng cùng tên, hoặc đã có phòng mang dấu: không đổi gì | PASS |  |
| R72 | Gửi 1, H1a, H1b | Gọi API: gửi đề nghị Đổi hoặc Bỏ cho hồ sơ chưa có tài khoản nhận lương; gửi đề nghị Nhập cho hồ sơ đã có | Cả ba bị từ chối theo ô loại đề nghị, không có đề nghị mới | PASS |  |
| R73 | Bảng 4.8b dòng 3 | Gọi API: kiểm trước và gửi đề nghị với mã ngân hàng không có trong danh mục | Cả hai lần bị từ chối theo ô Ngân hàng, không có lỗi máy chủ, không có đề nghị mới | PASS |  |
| R74 | D1a, D3f | Gọi API: người không phải người xác nhận bấm kiểm, xác nhận, từ chối một đề nghị đang chờ, rồi làm lại sau khi đề nghị đã được xác nhận | Sáu lần cùng nhận câu D3f, mỗi lần một dòng nhật ký Bị từ chối; không biết được đề nghị còn chờ hay đã đóng | PASS |  |
| E72 | D3f, QT-44.9 c | Gọi API: Trưởng bộ phận nhân sự xác nhận đúng lúc bị thay khỏi ô Trưởng phòng của phòng mang dấu | Không có lỗi máy chủ: hoặc xác nhận xong, hoặc câu D3f và đề nghị vẫn Chờ xác nhận | PASS |  |
| E73 | Gửi 2, Đ2h; TASK-1317 | Nhân viên có hồ sơ nối tài khoản nhưng chưa giữ vai trò ở pháp nhân nào (không có pháp nhân đang làm việc) gửi đề nghị nhập kèm tệp PDF | Tệp tải lên được, đề nghị gửi được; câu Đã gửi nêu người xác nhận | PASS | artifacts/E73-buoc-1-nguoi-chua-co-vai-tro-gui-duoc.png |
| R75 | QT-43.4 e, QT-44.2 g | Gọi API: người đã nghỉ việc ở mọi pháp nhân, còn giữ vai trò Nhân sự và là trưởng phòng mang dấu trên giấy, mở giấy tờ của đề nghị đang chờ mình xác nhận; rồi mở giấy tờ của đề nghị do chính mình gửi | Lần đầu bị từ chối, không có dòng nhật ký mở giấy tờ; lần sau mở được | PASS | |
| R76 | QT-43.4 e, QT-44.7b a | Gọi API: người đã nghỉ việc ở mọi pháp nhân, còn vai trò Nhân sự trên giấy, từng gửi đề nghị cho hồ sơ của người khác theo luồng cũ; mở giấy tờ, rút đề nghị đó, đọc danh sách và kiểm trước cho hồ sơ kia, bằng phiên mở trước và sau khi nghỉ; rồi gửi cho hồ sơ mình số tài khoản đang là của hồ sơ khác | Bốn lần đầu bị từ chối ở cả hai phiên, đề nghị vẫn Chờ xác nhận, không có dòng nhật ký mở giấy tờ; cảnh báo số trùng ghi "của một hồ sơ khác", không nêu mã hồ sơ | PASS | |
| R77 | QT-17 h, 3f, issue #125 | HL: phòng NS mang dấu đang Ngừng dùng, không còn trưởng phòng. Đặt dấu cho phòng KD; rồi sửa phòng NS để bỏ dấu; rồi đặt dấu cho KD | Lần đầu câu 3f nêu Hoàn Long và NS, không có thông báo kiểm soát; bỏ dấu ở phòng Ngừng dùng lưu được; đặt dấu cho KD lưu được; Tổng giám đốc nhận hai thông báo kiểm soát, mỗi lần đổi dấu một tin. Bấm Ngừng dùng không gửi tin nào về dấu | PASS | |

### Ghi chú kết quả của TASK-1353 (chạy 2026-12-25 và 2026-12-26)

Chạy trên hệ thống thật ở `http://localhost:3000/vi` (trình duyệt qua `pw`) và gọi API tới máy chủ đang chạy; database cài bằng lệnh cài đặt ban đầu. Ảnh ở thư mục `artifacts/`.

- E67: BYPASS. Viết cho lúc chưa mở route cho người đã nghỉ việc. Chủ dự án duyệt mở bảy route ngày 2026-12-26, hành vi nay theo E59.
- E59: người đã nghỉ việc ở mọi pháp nhân, tài khoản còn mở, gửi, mở giấy tờ, rút được đề nghị của hồ sơ mình; Trưởng bộ phận nhân sự xác nhận được (quyết định Q1 của chủ dự án). Các trang khác vẫn đưa về Hồ sơ của tôi.
- E44: BA trả lời issue #125 ở finny-tai-lieu-ba ngày 2026-12-25, đúng cách đã làm: phòng mang dấu đang Ngừng dùng không tính là Bộ phận Nhân sự hợp lệ, chốt Tổng giám đốc; dấu không tự bỏ.
- E43 lần hai và E42: Giám đốc Mindra là người giữ vai trò cuối nên màn hình không cho khóa; trạng thái khóa và ngừng hoạt động được đặt thẳng trong database thử.
- H58, E61, R41: pháp nhân ngừng hoạt động được đặt thẳng trong database thử. H58 cũng là case của TASK-1363 (thiếu câu báo khi pháp nhân ngừng hoạt động): ảnh bước 2 là đúng tình huống QC nêu, hồ sơ chưa có tài khoản nhận lương.
- H68, E44, E59: trạng thái Đã nghỉ việc được đặt thẳng trong database thử (việc chạy lúc nửa đêm đã có case riêng ở phần trên).
- E45, E69: đề nghị theo quy tắc cũ được chèn thẳng vào database thử, như bản backend trước ghi.
- E56: thời điểm gửi được đặt thẳng trong database thử ở 23:30 ngày 02/01/2027 và 00:30 ngày 03/01/2027 giờ Việt Nam.
- H78, E63: gọi việc báo cáo đầu tháng với ngày 01/01/2027 trên database thử; lần mở giấy tờ nằm trong dòng "xem đủ số N lần" của từng người.
- E58: dừng máy chủ email thử lúc xác nhận; thông báo ở trạng thái lỗi sau lần gửi đầu, năm phút sau gửi lại thành công.
- R51: lần đầu dừng nơi lưu tệp thử; lần sau ngắt kết nối của trình duyệt tới route tải tệp.
- R38: mở giấy tờ của đề nghị người khác trả lời "không có quyền" như R55 và R62 (ba lần còn lại trả lời như hồ sơ không có); mọi lần đều có dòng nhật ký Bị từ chối.
- R60: bước kiểm trước mật khẩu chưa báo D3e; câu D3e hiện sau khi nhập mật khẩu, hồ sơ không đổi.
- H74, E36 đến E39, E62, E72, R75, R76, R77: có test e2e; R77 cũng đã gọi API trên máy chủ đang chạy (R75, R76 thêm sau lượt review độc lập các bản sửa cuối); E36 đến E39, E62, E72 cũng đã gọi song song trên máy chủ đang chạy.
- Lỗi tìm thấy khi chạy và đã sửa trong cùng nhánh: máy chủ frontend chặn route tải giấy tờ ngân hàng (H52 không gửi được); người chưa có pháp nhân đang làm việc không tải được giấy tờ (E73); người đã nghỉ còn vai trò trên giấy mở được giấy tờ của đề nghị không phải của mình sau khi mở route (R75); dòng mô tả của biểu mẫu Thêm nhân viên còn nhắc số tài khoản.
- Lỗi có sẵn ngoài phạm vi lúc chạy: tiêu đề cột "history.change" ở tab Lịch sử thay đổi của hồ sơ nhân viên (H81 vẫn đạt về nội dung); PR #174 đã sửa trước khi merge.

### Ghi chú của `/work` (TASK-1353, 2026-12-25)

Hướng dẫn kiểm cho QC: người xác nhận phải giữ ít nhất một vai trò ở một pháp nhân (quyết định của chủ dự án ở TASK-1317). Khi đổi trưởng phòng của phòng mang dấu sang người khác để kiểm, hãy gán cho người đó một vai trò trước; nếu không người đó không thấy mục "Đề nghị chờ tôi duyệt" và đề nghị cứ chờ (R69 đến R71, H82).

Đã có test tự động (kết quả ở báo cáo của `/work`; cột Kết quả do `/release` ghi sau khi chạy trên hệ thống thật):

- Test e2e backend (Postgres, Redis, kho tệp giả lập): H52 đến H64, H66, H69 đến H77, H79; E36 đến E45, E47 đến E49, E51 đến E54, E57, E59 (vế còn hồ sơ Đang làm việc ở pháp nhân khác), E60, E61; R38 đến R41, R45, R48 đến R50, R52 đến R55, R57, R58, R61 đến R65, R67, R68, R71 đến R74; E72; H78 (dòng phòng ban của báo cáo), H83 và phần API của H82.
- Test frontend (Vitest, MSW): H52 đến H58, H64 đến H69, H75, H76; E43, E46, E51, E52, E54, E56, E57, E60, E61, E68; R42 đến R45, R47 đến R51, R53, R54, R56, R58 đến R61, R63, R66.
- Chỉ kiểm được trên trình duyệt ở `/release`: E49 (tệp 20 MB thật), E55 (Back, Forward), H56 và H66 phần tệp mở trong Finny, H78 (email báo cáo), H80, H81, E69 đến E71, R69, R70, và mọi case trên đây chạy lại trên hệ thống thật.
- Lúc `/work` chưa kiểm được: E59 vế đã nghỉ ở mọi pháp nhân và E67 (khi đó chờ mở `ResignedGuard`; đã mở ngày 2026-12-26, xem ghi chú kết quả ở trên); E44 vế phòng Ngừng dùng chờ issue #125 ở finny-tai-lieu-ba.

## Case bổ sung của TASK-1460 đến TASK-1467 (bug, 2026-12-29)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e: mục 4.8 (luồng chính, luồng sửa bước 1, ngoại lệ 2d, 5b, 5c, 5f, 5g, 5m), Bảng 4.8, Bảng 3.3b, QT-21 a h k l, QT-21a, mục 6 dòng 8 và 22 c, MSG-CHUNG-19, 20, 24. Số case bắt đầu từ 100 để không trùng các phiên sửa cùng tệp.

### Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Bấm Thêm nhân viên: không có phòng ban đang dùng, vừa có lại, không đọc được danh sách | 3/3 | R100, E110, R109 |
| Phân vùng | Ô Tài khoản người dùng: chưa nối, nối ở pháp nhân này, chỉ nối ở pháp nhân khác, của chính hồ sơ | 4/4 | H101, E100 |
| Phân vùng | Ô Quản lý trực tiếp: người khác, chính hồ sơ (gửi thẳng máy chủ: R09) | 2/2 | H102 |
| Phân vùng | Mã mới: hợp lệ, trống, ký tự lạ, đã có (khác hoa thường), chỉ khác hoa thường với chính nó, đã có ở pháp nhân khác, không gửi | 7/7 | H103, R101, R102, R103, E101, E102 |
| Đồng thời | Hai hồ sơ cùng nhận một mã; hai người sửa một hồ sơ (E78 cũ) | 1/1 | E103 |
| Trạng thái × thao tác | Ô số đã có: che, hiện đủ, nhập lại × Hiện, Ẩn, Nhập lại, Lưu, Hủy, mở lại | Đủ | H105, H107, H108, H109, E104, E109 |
| Phân quyền | Có quyền và không có quyền bấm Hiện | 2/2 | H107, R105 |
| Biên | Độ dài dán: mã 30/31, họ tên 200/201, chức danh 100/101 | 4/4 | E106 |
| Biên | Ngày vào làm so với ngày nghỉ việc: sau một ngày, bằng; hồ sơ thường và hồ sơ nghỉ trước 2027 | 4/4 | R107, E107, R108, E108 |
| Nhật ký và dấu vết | Sửa mã: một dòng nhật ký, lịch sử, dòng báo cáo tháng; mỗi lần Hiện một dòng (H03) | 4/4 | H103, H110, H107 |
| Tương tác với phần khác | Bút toán và sổ chi tiết của FIN-13 hiện mã mới | 2/2 | H104 |
| Phụ thuộc lỗi | Bấm Hiện mà máy chủ lỗi | 1/1 | R106 |
| Bàn phím và tiêu điểm | Bấm Nhập lại thì tiêu điểm vào ô; gõ chữ giữa ô số thì con trỏ đứng yên; Enter, Esc không đổi | 2/2 | H108, R104 |
| Kích thước màn hình, ngôn ngữ | 390 và 1440 px; tiếng Anh | 3/3 | E111, E112 |
| Dữ liệu cũ | Biểu mẫu của bản trước không gửi mã; hồ sơ có mã sai ký tự từ trước vẫn lưu được khi không sửa mã (QT-22) | 2/2 | E101, E113 |
| Dữ liệu đang nhập dở | Đang Nhập lại hoặc đang Hiện rồi Hủy, mở lại (có hỏi trước khi rời) | 1/1 | E114 |
| Mạng chậm, mất mạng | Bấm Thêm khi danh sách đọc chậm, bỏ giữa chừng; câu trả lời của Hiện về sau khi lưu; mất mạng khi Lưu không đổi | 3/3 | E115, E109, R109 |
| Điều hướng | Trang tự chuyển, mở thẳng, Back không đổi (H53, E54 của TASK-1359); đổi hồ sơ hay rời trang thì số đang hiện bị che | 1/1 | E81 |
| Nhiều tab, nhiều thiết bị | Hai người sửa một hồ sơ: không đổi; hai người lấy một mã | 2/2 | E78, E103 |
| Bảo mật ở đầu vào | Gửi thẳng mã sai ký tự, mã trùng, ngày sai; hồ sơ của pháp nhân khác không đổi (R34) | 3/3 | R101, R102, R107 |
| Khả năng tiếp cận | Nhãn của ô trong hộp trỏ đúng ô trong hộp, không trỏ ô cùng tên ở trang phía sau | 1/1 | E109 |
| Không có | Thư, việc theo giờ, migration, tệp, tải lớn: diff không chạm tới. Trình duyệt: dự án chỉ cam kết Chrome | — | — |
| Ngoài phạm vi | Quy tắc ký tự của ô mã khi thêm hồ sơ thường (TASK-1288); màn của FIN-13; dòng "Đổi số CCCD, mã số thuế cá nhân, số sổ BHXH" của Bảng 3.3b, báo cáo tháng đang ghi "sửa hồ sơ nhân viên": có từ trước, chưa đạt đặc tả, chưa có task, đã báo điều phối | — | — |

### Đối chiếu từng câu của đặc tả

| Câu của đặc tả | Case |
| --- | --- |
| 2d: hiện "Mindra chưa có phòng ban nào đang dùng. Hãy thêm phòng ban ở màn hình Phòng ban trước", không mở biểu mẫu | R100 |
| Bảng 4.8 dòng 5: "Danh sách trống thì hiện..." cùng câu 2d | R100 |
| Bảng 4.8 dòng 5: khi sửa, chữ xám "Đổi phòng ban có hiệu lực từ lúc lưu. Hãy lưu đúng ngày nhân viên chuyển" | H106 |
| QT-21 h: một tài khoản nối nhiều nhất một hồ sơ ở mỗi pháp nhân | H101 |
| 5f: quản lý trực tiếp là chính nhân viên thì không có trong danh sách chọn | H102 |
| QT-21 a: sửa được mã khi mã mới chưa có trong pháp nhân | H103, R101, E102 |
| QT-21 a: chứng từ cũ hiện theo mã mới | H104 |
| QT-21 a, Bảng 3.3b: lần sửa mã vào báo cáo ngoại lệ hằng tháng | H110 |
| 5b: gõ ký tự ngoài danh sách thì ô không nhận; dán thì ô đỏ, không lưu | H103, R102 |
| QT-21a i: ba ô hiện bản che và không sửa tại chỗ; bấm "Nhập lại" thì ô trống | H105, H108 |
| QT-21a i: "Nhập lại" mà để trống khi lưu thì giữ số cũ | E104 |
| QT-21a i: bấm "Hủy" ở biểu mẫu sửa thì mọi ô về lại bản che | E114 |
| QT-21a h: ô "Nhập lại" hiện đủ số khi đang gõ, không có nút "Ẩn", lưu xong về bản che | H108, E109 |
| QT-21a j: số hiện đủ chỉ ở ô đó, tới khi bấm "Ẩn" hoặc rời trang; mở lại thì luôn che | H107, H109; rời trang, mở lại: E81, E114 |
| Mục 6 dòng 8, 22 d: dán dài quá thì cắt bớt và hiện MSG-CHUNG-20 dưới ô | E106 |
| Mục 6 dòng 22 c: ô số chỉ nhận chữ số | R104 |
| 5m: "Ngày vào làm sau ngày nghỉ việc 20/01/2027. Hãy nhập lại ngày vào làm", không lưu; hai ngày bằng nhau thì lưu được | R107, E107, R108, E108 |

### Case

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H101 | QT-21 h, 5c | TASK-1461. NS ở MDR bấm Thêm nhân viên, mở ô Tài khoản người dùng. Kiểm: e2e, app thật | Không có tài khoản đã nối hồ sơ ở MDR (qc@mindra.vn); có tài khoản chỉ nối hồ sơ ở HL | PASS |
| H102 | 5f, QT-22 | TASK-1462. NS mở Sửa của NV015, mở ô Quản lý trực tiếp. Kiểm: test frontend, app thật | Không có NV015; có các hồ sơ Đang làm việc khác | PASS |
| H103 | QT-21 a | TASK-1463. NS mở Sửa của NV015, gõ mã "NV 9đ9", bấm Lưu; mở thẻ Lịch sử thay đổi. Kiểm: e2e, test frontend, app thật | Ô nhận "NV99"; "Đã lưu hồ sơ nhân viên NV99"; một dòng nhật ký; lịch sử có dòng Mã nhân viên từ NV015 thành NV99 | PASS |
| H104 | QT-21 a | TASK-1463. Bút toán đã ghi sổ có nhân viên; sửa mã của người đó thành NV99; đọc lại bút toán và sổ chi tiết. Kiểm: e2e (`employee-names.e2e-spec.ts`) | Cả hai hiện mã NV99, họ tên lúc ghi giữ nguyên | PASS |
| H105 | QT-21a i | TASK-1464. NS mở Sửa của hồ sơ có đủ ba số. Kiểm: test frontend, app thật | Ba ô hiện bản che, đủ 4 số cuối, chỉ đọc, có Hiện và Nhập lại, không có Ẩn; không có yêu cầu xem số đủ nào gửi đi | PASS |
| H106 | Bảng 4.8 dòng 5 | TASK-1465. NS mở Sửa. Kiểm: test frontend, app thật | Chữ xám dưới ô Phòng ban hiện suốt lúc sửa | PASS |
| H107 | QT-21a d j | TASK-1464. Trong Sửa, bấm Hiện ở Mã số thuế cá nhân, rồi Ẩn. Kiểm: test frontend, app thật | Hiện đủ ở riêng ô đó, nút thành Ẩn; bấm Ẩn thì che lại; mỗi lần Hiện một dòng nhật ký | PASS |
| H108 | QT-21a h i | TASK-1464. Trong Sửa, bấm Nhập lại ở Số CCCD, gõ số mới, Lưu, mở lại Sửa. Kiểm: test frontend, app thật | Ô trống và có tiêu điểm, số đang gõ hiện đủ, không có nút nào; lưu số mới; mở lại thì che, 4 số cuối là của số mới | PASS |
| H109 | QT-21a j | TASK-1464. Ở trang chi tiết bấm Hiện ở Số CCCD và Số tài khoản, rồi Ẩn từng ô. Kiểm: test frontend, app thật (Số CCCD) | Ẩn ô nào che ô đó | PASS |
| H110 | Bảng 3.3b | TASK-1463. Dòng báo cáo tháng của lần sửa mã. Kiểm: unit test (`report-change.rules.spec.ts`) | "sửa mã nhân viên" | PASS |
| E100 | QT-21 l | TASK-1461. Sửa hồ sơ đã nối; chọn tài khoản khác rồi chọn lại tài khoản cũ. Kiểm: test frontend | Tài khoản đang nối vẫn có trong danh sách; họ tên theo tài khoản đang chọn | PASS |
| E101 | QT-21 a | TASK-1463. Yêu cầu sửa không có mã, như biểu mẫu của bản trước; biểu mẫu mới chỉ gửi mã khi mã đổi. Kiểm: e2e, test frontend | Lưu được, mã giữ nguyên | PASS |
| E102 | QT-21 a | TASK-1463. Đổi NV020 thành nv020; đổi sang mã đang dùng ở HL. Kiểm: e2e | Cả hai lưu được | PASS |
| E103 | QT-21 a | TASK-1463. Hai hồ sơ cùng lúc nhận mã NV99. Kiểm: e2e | Một lưu được, một bị báo trùng mã | PASS |
| E104 | QT-21a i | TASK-1464. Bấm Nhập lại, để trống, Lưu. Kiểm: test frontend | Dưới ô có "Để trống thì giữ số đang lưu"; số cũ giữ nguyên | PASS |
| E105 | Bảng 4.8 | TASK-1464. Sửa hồ sơ chưa có mã số thuế. Kiểm: test frontend | Ô trống nhập thẳng được, không có nút | PASS |
| E106 | Mục 6 dòng 8, MSG-CHUNG-20 | TASK-1466. Dán 31, 201, 101 ký tự vào Mã nhân viên, Họ và tên, Chức danh; dán đúng 100 vào Chức danh. Kiểm: test frontend, app thật | Ô giữ 30, 200, 100 ký tự đầu, dưới ô có câu "... phần thừa đã bị cắt. Hãy kiểm tra lại"; dán đúng 100 thì không có câu | PASS |
| E107 | 5m | TASK-1467. Hồ sơ thường có ngày nghỉ 20/01/2027, đổi ngày vào làm thành 20/01/2027. Kiểm: e2e, app thật | Lưu được | PASS |
| E108 | 5m | TASK-1467. Hồ sơ nghỉ trước 2027, đổi ngày vào làm bằng ngày nghỉ. Kiểm: e2e | Lưu được | PASS |
| E109 | QT-21a h | TASK-1464. Trang chi tiết đang hiện đủ Số CCCD, bấm Sửa, lưu số mới; làm lại khi câu trả lời của Hiện về sau khi lưu. Kiểm: test frontend | Trang chi tiết về bản che của số mới, không còn số cũ | PASS |
| E110 | 2d | TASK-1460. Sau R100, phòng ban được dùng lại ở nơi khác, bấm Thêm nhân viên lần nữa mà không tải lại trang. Kiểm: test frontend, app thật | Câu báo mất, biểu mẫu mở | PASS |
| E111 | Kích thước | TASK-1464. Mở Sửa ở 390 px. Kiểm: app thật | Hộp không tràn ngang, thấy đủ 4 số cuối | PASS |
| E112 | Ngôn ngữ | Mở Sửa ở giao diện tiếng Anh. Kiểm: app thật, test frontend | Nhãn, nút và chữ xám bằng tiếng Anh | PASS |
| E113 | QT-22 | TASK-1463. Hồ sơ có mã "NV 20/A" từ trước, sửa chức danh, giữ mã. Kiểm: e2e | Lưu được, mã giữ nguyên | PASS |
| E114 | QT-21a i j | TASK-1464. Trong Sửa, Nhập lại một ô, Hiện một ô, bấm Hủy, mở lại Sửa. Kiểm: test frontend | Mọi ô về bản che | PASS |
| E115 | Mục 6 dòng 17 | TASK-1460. Bấm Thêm nhân viên khi máy chủ trả lời chậm; bấm Hủy lúc đang chờ. Kiểm: test frontend | Hộp có dấu chờ hiện ngay; Hủy rồi thì không có gì mở ra | PASS |
| R100 | 2d, Bảng 4.8 dòng 5 | TASK-1460. Mọi phòng ban của MDR ngừng dùng, NS bấm Thêm nhân viên. Phòng ban cuối ngừng khi biểu mẫu đang đọc lại danh sách. Kiểm: test frontend, app thật (vế đầu) | Câu 2d, không mở biểu mẫu; vế sau: cùng câu dưới ô Phòng ban | PASS |
| R101 | 5b, MSG-CHUNG-24 | TASK-1463. Sửa mã thành mã đã có, khác hoa thường. Kiểm: e2e, test frontend, app thật | "Mã nhân viên nv012 đã có ở Mindra. Hãy nhập mã nhân viên khác", không lưu | PASS |
| R102 | 5b, MSG-CHUNG-19 | TASK-1463. Dán "NV 12" vào ô mã, Lưu. Kiểm: e2e, app thật | "Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại", không lưu | PASS |
| R103 | 5a | TASK-1463. Xóa trắng mã, Lưu. Kiểm: e2e | Báo thiếu Mã nhân viên, không lưu | PASS |
| R104 | Mục 6 dòng 22 c | TASK-1466. Gõ và dán chữ, dấu cách, gạch vào ba ô số; dán 12 chữ số có dấu cách giữa từng số; gõ chữ vào giữa ô. Kiểm: test frontend, app thật | Chỉ còn chữ số, không mất chữ số nào; con trỏ không nhảy | PASS |
| R105 | QT-21a d | TASK-1464. Người mở Sửa không có quyền xem số đủ. Kiểm: test frontend | Không có nút Hiện, vẫn có Nhập lại | PASS |
| R106 | Phụ thuộc lỗi | TASK-1464. Bấm Hiện, máy chủ trả lỗi. Kiểm: test frontend | Báo lỗi dưới ô, ô vẫn che | PASS |
| R107 | 5m | TASK-1467. Hồ sơ thường có ngày nghỉ 20/01/2027, đổi ngày vào làm thành 21/01/2027. Kiểm: unit test, e2e, app thật | "Ngày vào làm sau ngày nghỉ việc 20/01/2027. Hãy nhập lại ngày vào làm", không lưu, không còn lỗi 500 | PASS |
| R108 | 5m | TASK-1467. NVRQ2 nghỉ 30/11/2026, đổi ngày vào làm thành 01/12/2026. Kiểm: e2e, app thật | "Ngày vào làm sau ngày nghỉ việc 30/11/2026. Hãy nhập lại ngày vào làm", không lưu | PASS |
| R109 | 2d, mục 6 dòng 17 | TASK-1460. Bấm Thêm nhân viên khi không đọc được danh sách phòng ban. Kiểm: test frontend | Hộp Thêm nhân viên mở, không nói là chưa có phòng ban | PASS |

### Ảnh chụp, chạy 2026-12-29

- H101: artifacts/H101-buoc-1-tai-khoan-chua-noi.png. H102: artifacts/H102-buoc-1-khong-co-chinh-ho-so.png.
- H103: artifacts/H103-buoc-1-da-luu-ma-moi.png, artifacts/H103-buoc-2-lich-su-doi-ma.png.
- H105, H106: artifacts/H105-buoc-1-ba-so-dang-che.png. H107: artifacts/H107-buoc-1-hien-du.png.
- H108: artifacts/H108-buoc-1-nhap-lai.png, artifacts/H108-buoc-2-mo-lai-van-che.png.
- H109: artifacts/H109-buoc-1-trang-chi-tiet-co-nut-an.png, artifacts/H109-buoc-2-da-che-lai.png.
- E106: artifacts/E106-buoc-1-dan-qua-dai.png. E107: artifacts/E107-buoc-1-bang-ngay-nghi-luu-duoc.png. E110: artifacts/E110-buoc-1-co-phong-ban-thi-mo.png. E111: artifacts/E111-buoc-1-dien-thoai.png. E112: artifacts/E112-buoc-1-tieng-anh.png.
- R100: artifacts/R100-buoc-1-chua-co-phong-ban.png. R101: artifacts/R101-buoc-1-ma-da-co.png. R102: artifacts/R102-buoc-1-ma-sai-ky-tu.png. R104: artifacts/R104-buoc-1-o-so-chi-nhan-chu-so.png. R107: artifacts/R107-buoc-1-ho-so-co-ngay-nghi.png. R108: artifacts/R108-buoc-1-ho-so-nghi-truoc-2027.png.

## Case của TASK-1470: lý do và thứ tự của câu 5i (QT-43.7)

Nguồn: finny-tai-lieu-ba, docs/r0-fin-01.md, commit d195d9e ngày 28/12/2026.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Bốn vai trò cần hồ sơ, một vai trò không cần, nhiều vai trò; bỏ nối và đổi | 6/6 | H122, H123 |
| Bảng quyết định | Tám lý do của 5i, từng lý do và thứ tự (1) đến (8); nối lần đầu, bỏ nối, đổi | 8/8 | H77, H122, H125, R122, R123, unit test `checkLinkChange` |
| Phạm vi | Vai trò và hồ sơ tính ở mọi pháp nhân, chỉ hồ sơ Đang làm việc | 3/3 | E123 |
| Đồng thời | Bỏ nối hai hồ sơ cuối ở hai pháp nhân cùng lúc | 1/1 | E124 |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H122 | 5i lý do 7, QT-43.7 h | NVBKT là hồ sơ Đang làm việc duy nhất của Test Kế toán, giữ vai trò Kế toán. NS bỏ nối, rồi đổi sang tài khoản khác, bấm Lưu; gán thêm vai trò Nhân sự rồi lưu lại. Kiểm: e2e (cả bốn vai trò), test frontend, app thật | Câu "Không đổi được tài khoản đăng nhập của hồ sơ này vì đây là hồ sơ Đang làm việc cuối cùng của tài khoản đang giữ vai trò Kế toán. Hãy giữ nguyên tài khoản đăng nhập"; hai vai trò thì ghi "Kế toán, Nhân sự"; hồ sơ vẫn nối tài khoản cũ | PASS | artifacts/H122-buoc-1-khong-bo-noi-duoc.png, artifacts/H122-buoc-2-khong-doi-duoc.png, artifacts/H122-buoc-3-nhieu-vai-tro.png, artifacts/H122-kich-thuoc-390.png |
| H123 | QT-43.7 h | Gỡ các vai trò đó rồi bỏ nối; người chỉ giữ Người lập phiếu cũng bỏ nối được. Kiểm: e2e, app thật | Lưu được, hồ sơ không còn nối tài khoản | PASS | artifacts/H123-buoc-1-go-vai-tro-roi-bo-noi.png |
| E123 | QT-43.7 h, QT-45.1 e | Vai trò ở HL, hồ sơ Đang làm việc ở MDR, hồ sơ ở HL Đã nghỉ việc; sau đó hồ sơ ở HL về Đang làm việc. Kiểm: e2e | Lần đầu bị chặn bằng lý do 7; lần sau bỏ nối hồ sơ MDR được, hồ sơ HL thành hồ sơ cuối nên bị chặn | PASS | |
| E124 | QT-43.7 h, QT-11a | Hai hồ sơ Đang làm việc ở hai pháp nhân, hai người bỏ nối cùng lúc. Kiểm: e2e | Một lần lưu được, một lần bị chặn; còn một hồ sơ nối tài khoản | PASS | |
| R122 | 5i lý do 1, 2; QT-43.7 a, g; Bảng 3.7b | Hồ sơ chưa nối tài khoản: gửi thẳng yêu cầu nối khi hồ sơ có ngày nghỉ việc; khi hồ sơ Đã nghỉ việc (hồ sơ thường). Kiểm: e2e | Lý do 1; lý do 2; hồ sơ vẫn chưa nối | PASS | |
| R123 | 5i lý do 3, 4, 5; kiểm thêm dòng 48 | Hồ sơ Đã nghỉ việc, tài khoản còn mở, có tài khoản nhận lương, có đề nghị đã rút: bỏ nối; khóa tài khoản rồi thử lại; bỏ tài khoản nhận lương rồi thử lại. Kiểm: e2e, test frontend (câu lý do 5) | Lần lượt chỉ một câu: lý do 3, lý do 4, lý do 5 | PASS | |
| H125 | 5i lý do 7 trước lý do 8 | TASK-1477. Trưởng phòng của phòng mang dấu Bộ phận Nhân sự giữ vai trò Nhân sự, chỉ có một hồ sơ Đang làm việc, không có ngày nghỉ việc, không có đề nghị chờ. NS bỏ nối tài khoản của hồ sơ đó, bấm Lưu. Kiểm: unit test, e2e (H77 trong `payroll-confirmers.e2e-spec.ts`), app thật | Chỉ hiện câu lý do 7, nêu vai trò Nhân sự, không hiện câu lý do 8; hồ sơ vẫn nối tài khoản | PASS | artifacts/H77-buoc-4-con-mot-ho-so-thi-ly-do-7.png |

Phần còn thiếu lúc đó (xóa hồ sơ đang nối tài khoản, X1f) đã làm ở TASK-1288 ô 28, case H126.

Điểm mở: bảng kiểm khi nghiệm thu dòng 33 của đặc tả mong câu lý do (8) cho hồ sơ NV003, trong khi theo thứ tự ở 5i thì lý do (7) đứng trước; làm theo 5i, đã báo session điều phối.

## Case của TASK-1469: ngày trong câu báo (5i)

Nguồn: finny-tai-lieu-ba, docs/r0-fin-01.md, commit d195d9e ngày 28/12/2026. Đã rà mọi câu báo có ngày của màn Nhân viên: câu 5i, L1a, N1c, bước 3 của ghi nhận nghỉ việc, câu hỏi hủy và câu báo đã lưu; chỉ câu 5i do máy chủ trả hiện sai dạng. Câu 5m thêm ở TASK-1467 dùng chung chỗ định dạng này.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| R124 | 5i lý do 1 | Hồ sơ R66KTT đang nối tài khoản, có ngày nghỉ việc 05/01/2027. NS bấm Sửa, chọn tài khoản khác, bấm Lưu. Kiểm: test frontend, app thật | Câu 5i ghi "đã có ngày nghỉ việc 05/01/2027", dạng dd/mm/yyyy như trang chi tiết; hồ sơ vẫn nối tài khoản cũ | PASS | artifacts/R124-buoc-1-ngay-dd-mm-yyyy.png |

## Case của TASK-1471: ô Tài khoản người dùng của hồ sơ Đã nghỉ việc (QT-43.7 g)

Nguồn: finny-tai-lieu-ba, docs/r0-fin-01.md, commit d195d9e ngày 28/12/2026. Đặc tả chỉ nói chặn khi lưu, không nói ẩn hay khóa ô; làm theo kết quả mong đợi của QC (không hiện ô), đã báo session điều phối.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H124 | QT-43.7 g | Hồ sơ NVQ333 Đã nghỉ việc, chưa nối tài khoản. NS bấm Sửa; sửa Chức danh rồi bấm Lưu. Kiểm: test frontend, app thật | Biểu mẫu không có ô Tài khoản người dùng; lưu được, hồ sơ vẫn chưa nối tài khoản | PASS | artifacts/H124-buoc-1-khong-co-o-tai-khoan.png, artifacts/H124-buoc-2-luu-duoc.png |
| E125 | Bảng 3.7b | Mở Sửa của hồ sơ Đang làm việc chưa nối; hồ sơ có ngày nghỉ việc chưa nối; hồ sơ Đã nghỉ việc đang nối. Kiểm: test frontend, app thật (hồ sơ thứ nhất) | Cả ba vẫn có ô Tài khoản người dùng | PASS | artifacts/E125-buoc-1-dang-lam-viec-van-co-o.png |

## Case bổ sung của TASK-1472, 1473, 1474, 1478, 1479 (bug, 2026-12-29)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4dae: mục 4.8 (luồng ghi nhận nghỉ việc bước 1 đến 4, luồng làm việc lại bước 1 đến 3, ngoại lệ 5k, N1a, N1c, L1a), QT-10, QT-11, QT-23.4, QT-23.4a a, QT-43.2c, QT-43.5, mục 6 dòng 19 d f. Số case bắt đầu từ 140 để không trùng các phiên sửa cùng tệp.

Chờ BA xác nhận:

- Nút của hộp nhắc ở bước 2 khi chỉ có nhắc: làm theo cặp "Vẫn ghi nhận" và "Không" mà bước 2 ghi cho cảnh báo tạm ứng. MSG-CHUNG-41 ghi "Vẫn <việc>" và "Sửa lại".
- Người cuối cùng giữ Quản trị hoặc Tổng giám đốc còn hồ sơ Đang làm việc ở pháp nhân khác: vẫn cảnh báo theo đúng chữ của bước 2, dù QT-43.2a giữ lại vai trò đó.
- Người cuối cùng giữ vai trò mà tài khoản đã bị khóa từ trước: vẫn cảnh báo, dù lúc đó pháp nhân đã không còn ai đang hoạt động giữ vai trò.
- Hai người cùng giữ Tổng giám đốc (hoặc Quản trị) cùng nghỉ một ngày: mỗi người vẫn đang hoạt động tới 00:00 nên cả hai lần ghi đều không cảnh báo. Làm theo định nghĩa đang hoạt động của QT-10.
- Câu nhắc chọn trưởng phòng mới không còn hiện sau khi lưu: đặc tả đặt nó trước khi lưu, Bảng 3.6 không có.

### Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Cảnh báo bước 2: trưởng phòng, quản trị viên cuối, Tổng giám đốc cuối, hai cảnh báo cùng lúc, không vướng, chưa nối tài khoản | 6/6 | H140, H141, H142, E143, E144 |
| Phân vùng | Người khác giữ cùng vai trò: không có, bị khóa, đã nghỉ việc, ở pháp nhân khác, đang hoạt động | 5/5 | E142 |
| Thứ tự | 5k, N1a, N1c, bước 2, bước 3 | 5/5 | H142, R140 |
| Trạng thái × thao tác | Ghi nhận và sửa ngày nghỉ việc; làm việc lại và sửa ngày làm việc lại | 4/4 | H142, E140, H143, E145 |
| Thời gian | Ngày làm việc lại: hôm nay, đã qua, tương lai | 3/3 | H143, E141, E145 |
| Bàn phím | Esc ở hộp nhắc | 1/1 | H142 |
| Dữ liệu đang nhập dở | Đổi ngày khi cảnh báo của ngày cũ đang hiện | 1/1 | E146 |
| Điểm vào | Hộp Làm việc lại mở từ hai nút | 2/2 | H144 |

### Case

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H140 | Nghỉ 2, QT-43.2c | TASK-1472. NS ở MDR ghi nhận nghỉ việc 30/12/2026 cho NV001, nối tài khoản duy nhất giữ Tổng giám đốc của Mindra; Lưu, rồi "Vẫn ghi nhận". Kiểm: unit test, e2e (`employee-warnings.e2e-spec.ts`), app thật | Trước khi lưu hiện "Mindra sẽ không còn Tổng giám đốc đang hoạt động. Hãy báo quản trị viên", chưa lưu gì; "Vẫn ghi nhận" thì lưu | PASS |
| H141 | Nghỉ 2, QT-43.2c | TASK-1473. Như H140 với NV004, quản trị viên duy nhất của Mindra và là trưởng phòng Bộ phận Phát triển. Kiểm: unit test, e2e, test frontend (mỗi câu một dòng), app thật | Một hộp hai câu, mỗi câu một dòng: nhắc chọn trưởng phòng mới; "Mindra sẽ không còn quản trị viên đang hoạt động. Hãy báo Tổng giám đốc". Vẫn lưu được | PASS |
| H142 | Nghỉ 2, 3, N1c | TASK-1474. Ghi ngày 15/09/2026 cho NV012, trưởng phòng Bộ phận QC: Lưu, "Vẫn lưu", "Vẫn ghi nhận", "Vẫn lưu". Lần khác: ở hộp nhắc bấm "Không" hoặc Esc. Kiểm: unit test, e2e, test frontend (`employee-pages.test.tsx`), app thật | Lần lượt: cảnh báo hơn 90 ngày; "Người này đang là trưởng phòng Bộ phận QC. Hãy chọn trưởng phòng mới"; câu hỏi xác nhận 00:00; rồi mới lưu. "Không" và Esc về ô ngày, ngày còn nguyên, không báo lỗi, không lưu | PASS |
| H143 | Làm lại 2 | TASK-1478. NS cho NV002 nghỉ việc 22/12/2026 làm việc lại từ hôm nay: Lưu, "Không", Lưu, "Làm việc lại". Kiểm: unit test, e2e, test frontend, app thật | Hỏi "Cho NV002 làm việc lại từ hôm nay? Hồ sơ chuyển Đang làm việc ngay"; "Không" thì hồ sơ không đổi, hộp còn ngày đã nhập; "Làm việc lại" thì hồ sơ Đang làm việc, ngày vào làm là hôm nay, tài khoản vẫn Đã khóa | PASS |
| H144 | Làm lại 1 | TASK-1479. Mở hộp từ "Sửa ngày nghỉ ghi nhầm"; mở từ "Làm việc lại". Kiểm: test frontend, app thật (nút thứ nhất) | Tiêu đề "Sửa ngày nghỉ ghi nhầm", ô Ghi nhầm ngày nghỉ việc đã chọn; mở từ "Làm việc lại" thì giữ tiêu đề cũ, ô chưa chọn | PASS |
| E140 | Nghỉ 4, QT-43.5 | TASK-1474. Sửa ngày nghỉ việc đã ghi của một trưởng phòng. Kiểm: e2e | Hỏi lại cảnh báo bước 2 như lần ghi đầu | PASS |
| E141 | Làm lại 2 | TASK-1478. Ngày làm việc lại đã qua, sau ngày nghỉ việc. Kiểm: unit test, e2e | Cùng câu hỏi như H143; đồng ý thì ngày vào làm là ngày đã nhập | PASS |
| E142 | QT-10 b, QT-11 | TASK-1472. Mindra có thêm một Tổng giám đốc: bị khóa; đã nghỉ việc; đang hoạt động. Kiểm: e2e | Hai lần đầu vẫn cảnh báo, lần cuối không; Tổng giám đốc của Hoàn Long không tính | PASS |
| E143 | Nghỉ 2 | TASK-1474. Người không là trưởng phòng, không giữ Quản trị hay Tổng giám đốc, ngày mai nghỉ. Kiểm: e2e | Lưu ngay, không hỏi | PASS |
| E144 | Nghỉ 2 | TASK-1474. Hồ sơ chưa nối tài khoản, ngày mai nghỉ. Kiểm: e2e | Lưu ngay, không hỏi | PASS |
| E145 | Làm lại 2, 3 | TASK-1478. Ngày làm việc lại là ngày mai, rồi sửa thành hôm nay. Kiểm: e2e | Lần đầu lưu không hỏi; lần sửa hỏi như H143, chưa đồng ý thì giữ ngày cũ | PASS |
| E146 | Nghỉ 3, N1c | TASK-1474. Đang ở hộp nhắc bước 2 của ngày 15/09/2026, gõ đè 15/09/2025 rồi bấm "Vẫn ghi nhận". Kiểm: test frontend | Hỏi lại từ đầu cho ngày mới, bắt đầu bằng cảnh báo hơn 90 ngày; chưa lưu | PASS |
| R140 | 5k, N1a, nghỉ 3 | TASK-1474. Trưởng phòng, ngày nghỉ việc năm 1999; rồi ngày trước ngày vào làm. Kiểm: unit test, e2e | Bị từ chối, lỗi gắn với ô ngày; không trả về cảnh báo hay câu hỏi nào | PASS |

### Ảnh chụp, chạy 2026-12-29

- H140: artifacts/H140-buoc-1-canh-bao-tong-giam-doc-cuoi.png, artifacts/H140-buoc-2-da-luu.png. H141: artifacts/H141-buoc-1-hai-cau-nhac.png, artifacts/H141-buoc-2-da-luu.png.
- H142: artifacts/H142-buoc-1-canh-bao-90-ngay.png, artifacts/H142-buoc-2-nhac-truong-phong.png, artifacts/H142-buoc-3-cau-hoi-xac-nhan.png, artifacts/H142-buoc-4-da-luu.png, artifacts/H142-buoc-5-khong-ve-o-ngay.png.
- H143: artifacts/H143-buoc-1-cau-hoi-lam-viec-lai.png, artifacts/H143-buoc-2-khong-giu-hop.png, artifacts/H143-buoc-3-da-lam-viec-lai.png. H144: artifacts/H144-buoc-1-tieu-de-hop.png.

## Case của TASK-1288 ô 28: xóa hồ sơ đang nối tài khoản (X1f, QT-23.2 e)

Nguồn: anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit d195d9e ngày 28/12/2026 (nguyên văn do session điều phối gửi).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Đang nối, đã bỏ nối; trước và sau câu hỏi X1 | 4/4 | H126 |
| Đồng thời | Nối tài khoản lúc đang xóa; nối khi hộp hỏi đang mở | 2/2 | E126, E128 |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H126 | X1f | Hồ sơ NVX1F đang nối tài khoản, không vướng gì khác. NS bấm Xóa; gửi thẳng yêu cầu xóa đã xác nhận. Lần khác: hồ sơ không nối tài khoản, bấm Xóa rồi xác nhận. Kiểm: unit test, e2e (`employee-deletion.e2e-spec.ts`), app thật | "Hồ sơ này đang nối với tài khoản người dùng. Hãy bỏ nối tài khoản trước khi xóa", không có hộp hỏi, không xóa; hồ sơ không nối thì xóa được | PASS | artifacts/H126-buoc-1-dang-noi-tai-khoan.png, artifacts/H126-buoc-2-khong-noi-thi-xoa-duoc.png, artifacts/H126-kich-thuoc-390.png |
| E126 | X1f, QT-11a | Một người nối tài khoản, một người xóa hồ sơ đó cùng lúc. Kiểm: e2e | Nối được; lần xóa bị chặn bằng câu X1f, hồ sơ còn | PASS | |
| E128 | X1f | Hộp hỏi xóa đang mở thì hồ sơ được nối tài khoản; NS bấm Xóa trong hộp. Kiểm: test frontend, app thật (nối bằng cách ghi thẳng vào cơ sở dữ liệu thử) | Hộp đóng, trang hiện câu X1f và đọc lại hồ sơ, không xóa | PASS | artifacts/E128-buoc-1-hop-hoi.png, artifacts/E128-buoc-2-noi-khi-hop-dang-mo.png |

## Case của TASK-1552, TASK-1570 (bug, 2026-12-30)

Đặc tả: `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H168 | Bảng 3.8 | TASK-1570. NS mở Nhân viên ở pháp nhân chưa có hồ sơ nào, bấm nút trong khung trống. Kiểm: test frontend (`employee-pages.test.tsx`), app thật | "Chưa có dữ liệu" kèm nút Thêm nhân viên, bấm thì mở hộp Thêm | PASS | artifacts/H168-buoc-1-chua-co-du-lieu.png |
| E167 | Bảng 3.8 | TASK-1570. Cùng pháp nhân, tìm hoặc lọc. Kiểm: test frontend, app thật | "Không tìm thấy kết quả phù hợp" | PASS | artifacts/E167-buoc-1-tim-khong-thay.png |
| R161 | Mục 6 dòng 11, QT-21 | TASK-1552. Người chỉ giữ Kế toán tại Hoàn Long mở thẳng hồ sơ NV004 của Mindra. Kiểm: unit test, e2e (`employees.e2e-spec.ts`), test frontend, app thật | Về Trang chủ kèm MSG-CHUNG-01; không lộ dữ liệu hồ sơ; một dòng Bị từ chối. Người có vai trò ở Mindra thì "Không tìm thấy trang" như trước (R34) | PASS | artifacts/R161-buoc-1-ho-so-phap-nhan-khong-co-vai-tro.png |
| R162 | Mục 6 dòng 11 | TASK-1552. Mở mã hồ sơ không tồn tại. Kiểm: e2e, test frontend, app thật | "Không tìm thấy trang" như trước | PASS | artifacts/R162-buoc-1-ma-khong-ton-tai.png |
| R163 | Bảng 3.8 | TASK-1570. Người chỉ có ô Xem mở danh sách trống. Kiểm: test frontend, app thật | "Chưa có dữ liệu", không có nút; còn dòng "Chỉ người giữ vai trò Nhân sự thêm, sửa được" | PASS |  |

## Case của TASK-1482: xóa hồ sơ đã có bút toán, số dư (X1a, QT-23.2 a)

Nguồn: như phần trên. Bút toán tính cả bản nháp và bút toán đã hủy, vì cơ sở dữ liệu không cho xóa hồ sơ còn được nhắc tới.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phân vùng | Dòng bút toán, bút toán của tệp lương, số dư, dòng chênh lệch của lần đối chiếu số dư | 4/4 | R126 |
| Bảng quyết định | Nhiều lý do cùng lúc, thứ tự X1a đến X1f | 6/6 | R127, unit test `checkDeletion` |
| Đồng thời | Lập bút toán, nạp tệp lương xong trước khi lần xóa kết thúc | 2/2 | E127 |
| Đồng thời | Xóa xong trước khi bút toán đang lập được lưu: bút toán không lưu, dữ liệu đúng, nhưng câu trả lời là lỗi 500 của module kế toán | 0/1 | Có từ trước, ngoài phạm vi |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| R126 | X1a | Hồ sơ có một dòng bút toán; có bút toán của tệp lương; có số dư; có dòng chênh lệch số dư. NS bấm Xóa; gửi thẳng yêu cầu xóa đã xác nhận. Kiểm: e2e, app thật (bút toán đã ghi sổ) | "Nhân viên đã có bút toán, phiếu, chứng từ hoặc số dư nên không xóa được. Hãy ghi nhận nghỉ việc", không xóa, không còn lỗi 500 | PASS | artifacts/R126-buoc-1-da-co-but-toan.png |
| R127 | X1a đến X1f | Hồ sơ vướng nhiều điều. Kiểm: unit test (đủ sáu), e2e (trừ X1c), test frontend (X1a, X1f), app thật (X1a, X1d, X1e, X1f) | Mỗi câu một dòng, đúng thứ tự X1a đến X1f, không xóa | PASS | artifacts/R127-buoc-1-moi-ly-do-mot-dong.png |
| E127 | X1a | Một người lập bút toán (hoặc nạp tệp lương) có nhân viên, một người xóa hồ sơ đó cùng lúc. Kiểm: e2e | Bút toán lưu được; lần xóa bị chặn bằng câu X1a, hồ sơ còn | PASS | |

Điểm mở, chờ BA: bút toán đã ghi sổ từng có nhân viên này, sau đó sửa thẳng sang người khác, thì chỉ còn trong lịch sử sửa; hồ sơ như vậy hiện vẫn xóa được.

## Case của chữ mặc định ở ô Phòng ban (yêu cầu người dùng, không có task, 2026-12-29)

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H145 | 4.8 bước 3, 5a | Mở Thêm nhân viên, xem ô Phòng ban và danh sách; ở Sửa hồ sơ chọn "Chọn phòng ban" rồi Lưu. Kiểm: test frontend (`blank-choices.test.tsx`), app thật | Ô và dòng đầu danh sách ghi "Chọn phòng ban"; Lưu khi chưa chọn thì vẫn hiện câu 5a của ô Phòng ban, không lưu | PASS | artifacts/H145-buoc-1-them-nhan-vien-chua-chon-phong-ban.png, artifacts/H145-buoc-2-mo-danh-sach-phong-ban.png, artifacts/H145-buoc-3-sua-ho-so-bo-chon-cau-bao-5a.png |

## Case bổ sung của hai hộp Ghi nhận nghỉ việc và Làm việc lại (TASK-1480, 1481 và phần không có task, 2026-12-29)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4dae: mục 4.8 (luồng ghi nhận nghỉ việc bước 2, luồng làm việc lại bước 1), QT-23.3, QT-23.4a d e, QT-46.7, Bảng 3.3c, Bảng 3.6. Không có migration.

Cách làm:

- Số dư tạm ứng: tổng Nợ trừ tổng Có của hồ sơ trên tài khoản 141 và tài khoản con, mọi kỳ, đọc từ bảng số dư theo đối tượng của FIN-13, chỉ gồm bút toán đã ghi sổ. Lớn hơn 0 thì cảnh báo.
- Tin ghi vào bảng thông báo chờ gửi trong cùng giao dịch, gửi bằng email như các dòng khác của Bảng 3.3c cho tới khi nối Lark (TASK-1149). Sửa ngày nghỉ việc sang ngày khác khi còn tạm ứng thì ghi tin mới với ngày mới.
- Hồ sơ chưa nối tài khoản mà "Đưa về" thì không ghi tin cho quản trị viên, vì không có tài khoản để mở khóa. Đặc tả không nêu trường hợp này.
- Câu "Tài khoản đăng nhập ... đang khóa" trong hộp Làm việc lại không có trong đặc tả; giữ lại vì giúp Nhân sự biết cần nhờ mở khóa, nhưng chỉ hiện khi tài khoản đang khóa.
- "đã báo quản trị viên" chỉ hiện khi tin gửi được cho người giữ vai trò Quản trị. Không có ai mà Tổng giám đốc nhận thay thì câu dừng ở "Tài khoản vẫn khóa".

Chưa làm, ngoài phạm vi: tin tạm ứng ở việc 00:00 (QT-23.3 d); tin cho quản trị viên khi làm việc lại theo ngày (Bảng 3.3c, câu thứ nhất của dòng làm việc lại).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phân vùng | Số dư 141: còn, đã hết, ở tài khoản con, ở tài khoản khác, của người khác | 5/5 | H149, E147 |
| Phân vùng | Người nhận tin tạm ứng: có Kế toán hoặc Kế toán trưởng; không có ai | 2/2 | H149, E148 |
| Bảng quyết định | Câu sau khi lưu: khóa và đã báo quản trị viên, khóa và chưa báo, không khóa | 3/3 | H147, E149 |
| Phân vùng | Dòng tài khoản đang khóa trong hộp: khóa, không khóa | 2/2 | H148 |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H149 | QT-23.3 a b c, nghỉ 2 | NV012 còn dư Nợ 141 và là trưởng phòng Bộ phận QC. NS ghi nhận nghỉ việc, bấm Lưu, rồi "Vẫn ghi nhận". Kiểm: unit test, e2e (`employee-warnings.e2e-spec.ts`), test frontend, app thật | Câu tạm ứng đứng đầu, không nêu số tiền, rồi tới câu trưởng phòng; chưa đồng ý thì chưa ghi tin; lưu xong có một tin cho Kế toán trưởng, đúng câu của Bảng 3.3c | PASS | artifacts/H149-buoc-1-canh-bao-tam-ung.png, artifacts/H149-buoc-2-da-luu.png |
| H146 | QT-23.4a e, kiểm 41 | TASK-1480. Hồ sơ Đã nghỉ việc: "Sửa ngày nghỉ ghi nhầm", Lưu, "Không"; Lưu, "Đưa về". Kiểm: unit test, e2e, test frontend, app thật | Hỏi "Đưa hồ sơ NV002 về Đang làm việc? Ngày nghỉ việc 24/12/2026 sẽ bị xóa"; "Không" thì không đổi gì; "Đưa về" thì Đang làm việc, giữ ngày vào làm cũ, xóa ngày nghỉ việc | PASS | artifacts/H146-buoc-1-cau-hoi-dua-ve.png |
| H147 | Bảng 3.6, QT-23.4a d | TASK-1481. Sau "Đưa về", tài khoản đang khóa, Mindra có quản trị viên. Kiểm: e2e, test frontend (cả tài khoản không khóa), app thật | "Đã đưa NV002 về Đang làm việc. Nếu người này vẫn nghỉ, hãy ghi nhận lại ngày nghỉ đúng. Tài khoản vẫn khóa, đã báo quản trị viên"; có một tin cho quản trị viên; tài khoản không khóa thì không có câu cuối | PASS | artifacts/H147-buoc-1-cau-sau-khi-luu.png |
| H148 | Không có trong đặc tả | Mở hộp Làm việc lại của hồ sơ có tài khoản đang khóa; rồi của hồ sơ có tài khoản không khóa. Kiểm: unit test, test frontend, app thật | Lần đầu có dòng "Tài khoản đăng nhập ... đang khóa"; lần sau không có | PASS | artifacts/H148-buoc-1-tai-khoan-dang-khoa.png, artifacts/H148-buoc-2-tai-khoan-khong-khoa.png |
| E147 | QT-23.3 a | Dư 141 bằng 0; còn dư ở 1388; người khác còn dư ở 1412. Kiểm: e2e | Không có câu tạm ứng, không ghi tin | PASS | |
| E148 | QT-23.3 c, QT-46.7 b | Hồ sơ chưa nối tài khoản, còn tạm ứng; Mindra không có Kế toán, Kế toán trưởng. Kiểm: e2e | Vẫn lưu được; Tổng giám đốc của Mindra nhận tin thay | PASS | |
| E149 | QT-46.7 a b, Bảng 3.6 | TASK-1481. "Đưa về" hồ sơ của chính quản trị viên duy nhất của Mindra. Kiểm: e2e, test frontend (câu hiện ra) | Tổng giám đốc nhận tin thay; câu sau khi lưu không nói đã báo quản trị viên | PASS | |
| E150 | QT-23.3 c, QT-46.7 a | NV012 còn tạm ứng và giữ vai trò Kế toán; ghi ngày nghỉ việc rồi sửa sang ngày khác. Kiểm: e2e | Mỗi lần một tin với ngày vừa ghi, chỉ gửi Kế toán trưởng, không gửi NV012 | PASS | |
| E151 | QT-23.4a d | TASK-1481. "Đưa về" hồ sơ chưa nối tài khoản. Kiểm: e2e | Hồ sơ về Đang làm việc, không ghi tin | PASS | |

## Case của TASK-1483 đến TASK-1492: đề nghị tài khoản nhận lương (bug, 2026-12-29)

Nguồn: finny-tai-lieu-ba, docs/r0-fin-01.md, commit 9fdb4da ngày 29/12/2026: 4.8 (Đ2a, Đ2b, Đ2h, Bảng 4.8b), QT-21a a, QT-44.1, QT-44.2 f, QT-44.7a a, Bảng 3.3b, Bảng 3.8, MSG-CHUNG-20, 27, 29, 35.

Các case dưới thay phần đã đổi của R08, E12, R45 (số tài khoản 6 đến 20 chữ số) và R47 (buộc đính kèm giấy tờ).

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| R130 | Đ2b, QT-44.1 a | TASK-1483. Gửi với số 35 ký tự; MINHÂN6868; 1234#5678. Kiểm: unit test, test frontend, e2e, app thật | Mỗi lần câu "Số tài khoản chỉ gồm chữ không dấu và chữ số, tối đa 34 ký tự. Hãy nhập lại", không gửi | PASS | artifacts/R130-buoc-1-35-ky-tu.png, artifacts/R130-buoc-2-chu-co-dau.png, artifacts/R130-buoc-3-ky-tu-dac-biet.png |
| E130 | QT-44.1 a, d | TASK-1483. Gửi với số 34 ký tự; số 1 ký tự; số 34 ký tự có dấu cách, dấu gạch. Kiểm: unit test, test frontend, e2e, app thật (34 ký tự) | Được nhận, sang bước hỏi mật khẩu | PASS | artifacts/E130-buoc-1-nhap-34-ky-tu.png, artifacts/E130-buoc-2-duoc-nhan-hoi-mat-khau.png |
| E131 | QT-44.1 d, QT-21a a, QT-44.7b a | TASK-1483. Gửi với số minhan6868; hồ sơ khác đang dùng MINHAN6868. Kiểm: unit test, e2e, app thật (ảnh ở H133 và H132) | Lưu và hiện trong hộp xác nhận là MINHAN6868, ở danh sách là ******6868; có cảnh báo trùng. Số từ 4 ký tự trở xuống che hết bằng dấu sao | PASS |  |
| H130 | Đ2h, QT-44.2 f | TASK-1485. Gửi đề nghị nhập, không đính kèm giấy tờ. Kiểm: test frontend, e2e, app thật | Gửi được, hỏi mật khẩu, đề nghị Chờ xác nhận; báo cáo ngoại lệ hằng tháng ghi "thiếu giấy tờ ngân hàng" (unit test). Chưa có phần tin Lark kèm nhãn "Thiếu tệp" của kiểm thêm dòng 34: Finny chưa gửi tin Lark cho đề nghị này, làm cùng FIN-04 | PASS | artifacts/H130-buoc-1-khong-dinh-kem-tep.png, artifacts/H130-buoc-2-hoi-mat-khau.png, artifacts/H130-buoc-3-da-gui-nhan-thieu-tep.png |
| H131 | Đ2h, QT-44.2 h | TASK-1487. Gửi đề nghị bỏ, không đính kèm giấy tờ, rồi xác nhận. Kiểm: test frontend, e2e, app thật (gửi) | Gửi được; người xác nhận vẫn xác nhận được | PASS | artifacts/H131-buoc-1-gui-de-nghi-bo-khong-tep.png |
| H132 | Bảng 3.8, QT-44.2 f | TASK-1489. Hồ sơ có một đề nghị có tệp, một đề nghị thiếu tệp; NS mở hồ sơ, chủ hồ sơ mở Hồ sơ của tôi; chọn lọc Thiếu tệp. Kiểm: test frontend, e2e, app thật | Dòng thiếu tệp có nhãn "Thiếu tệp", không có nút Mở; lọc chỉ còn dòng đó | PASS | artifacts/H132-buoc-1-danh-sach-cua-ho-so.png, artifacts/H132-buoc-2-loc-thieu-tep.png |
| E135 | docs/operations.md | TASK-1489. Máy chủ bản trước trả đề nghị không có thông tin thiếu tệp. Kiểm: test frontend | Danh sách và hộp xác nhận vẫn đọc được, không hiện nhãn | PASS |  |
| E132 | Bảng 3.8 | TASK-1489. Lọc Thiếu tệp cùng trạng thái Từ chối, không có dòng khớp; hồ sơ đã xóa trắng dữ liệu cá nhân (QT-21b d). Kiểm: test frontend, e2e, app thật (phần đầu) | Câu "Không tìm thấy kết quả phù hợp"; hồ sơ đã xóa trắng không mang nhãn vì giấy tờ đã xóa theo hạn lưu | PASS | artifacts/E132-buoc-1-khong-co-dong-khop.png |
| H133 | QT-44.7a a | TASK-1489. Người xác nhận mở đề nghị thiếu tệp. Kiểm: test frontend, e2e, app thật | Hộp xác nhận có nhãn "Thiếu tệp", không có nút Mở, vẫn có nút Xác nhận | PASS | artifacts/H133-buoc-1-hop-xac-nhan-thieu-tep-so-chu-hoa.png |
| H134 | Bảng 3.8 | TASK-1489. Đề nghị chờ tôi duyệt có một dòng thiếu tệp, một dòng có tệp; chọn lọc Thiếu tệp. Kiểm: test frontend, e2e, app thật | Nhãn hiện ở đúng dòng; lọc chỉ còn dòng đó, tổng số đề nghị không đổi | PASS | artifacts/H134-buoc-1-danh-sach-cho-duyet-co-nhan.png, artifacts/H134-buoc-2-hai-dong-mot-nhan.png, artifacts/H134-buoc-3-loc-thieu-tep.png, artifacts/H134-kich-thuoc-390.png |
| H135 | Bảng 4.8b dòng 2, QT-21a b | TASK-1486. Hồ sơ có tài khoản nhận lương, bấm Đề nghị bỏ. Kiểm: test frontend, app thật | Phía trên biểu mẫu có ngân hàng, số đã che, tên chủ tài khoản, chỉ xem; ô nhập chỉ có Lý do và Chọn tệp | PASS | artifacts/H135-buoc-1-de-nghi-bo-co-tai-khoan-dang-dung.png, artifacts/H135-kich-thuoc-390.png |
| E133 | MSG-CHUNG-20 | TASK-1488. Dán 256 ký tự vào Tên chủ tài khoản; dán đúng 255. Kiểm: test frontend, app thật (256) | Giữ 255 ký tự, dưới ô hiện câu MSG-CHUNG-20; đúng 255 thì không có câu | PASS | artifacts/E133-buoc-1-dan-ten-qua-dai.png |
| H136 | QT-44.1 a | TASK-1491. Mở ô Ngân hàng. Kiểm: test frontend, app thật | Không có dòng "Ngân hàng nước ngoài" | PASS | artifacts/H136-buoc-1-khong-co-ngan-hang-nuoc-ngoai.png |
| R131 | QT-44.1 a | TASK-1491. Gọi API gửi đề nghị với ngân hàng nước ngoài. Kiểm: e2e | Bị từ chối ở ô Ngân hàng với mã `BANK_NOT_IN_CATALOGUE`, không có đề nghị | PASS |  |
| R132 | Đ2h, MSG-CHUNG-27 | TASK-1492. Đính kèm PDF đặt mật khẩu mở, bấm Gửi đề nghị. Kiểm: unit test, e2e, app thật | Câu "Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác", không hỏi mật khẩu, không lưu tệp | PASS | artifacts/R132-buoc-1-pdf-dat-mat-khau-mo.png |
| R133 | Đ2h, MSG-CHUNG-27 | TASK-1492. PDF hoặc ảnh bị cắt cụt. Kiểm: unit test, e2e | Như R132 | PASS |  |
| E134 | Đ2h | TASK-1492. PDF chỉ đặt mật khẩu sửa, mở xem không cần mật khẩu. Kiểm: unit test, e2e | Được nhận | PASS |  |
| R134 | Đ2h, MSG-CHUNG-29 | TASK-1484. Chọn tep.docx, rồi pdf-21MB.pdf. Kiểm: test frontend, app thật | Câu tệp giấy tờ ngân hàng không hợp lệ; câu "Tệp pdf-21MB.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác". Đã đúng đặc tả, không sửa code; QC mong câu khác nên đưa vào danh sách hỏi BA | PASS | artifacts/R134-buoc-1-tep-docx.png, artifacts/R134-buoc-2-tep-21-mb.png |
| R135 | Đ2h, MSG-CHUNG-35 | TASK-1490. Ngắt mạng lúc tải giấy tờ (chặn lời gọi tải tệp trên trình duyệt), bấm Tải lại. Kiểm: test frontend, app thật | Câu "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" kèm nút Tải lại, dữ liệu đã nhập giữ nguyên. Đã đúng đặc tả, không sửa code; QC mong câu MSG-CHUNG-34 nên đưa vào danh sách hỏi BA | PASS | artifacts/R135-buoc-1-mat-mang-luc-tai-tep.png, artifacts/R135-buoc-2-sau-khi-bam-tai-lai.png |

## Case của TASK-1493, TASK-1495 đến TASK-1498: đề nghị tài khoản nhận lương (bug, 2026-12-30)

Nguồn: finny-tai-lieu-ba, docs/r0-fin-01.md, commit 9fdb4da ngày 29/12/2026: 4.8 (luồng xác nhận bước 2, D3c), QT-16.2 b, QT-44.7a a, QT-44.7b f, QT-44.8, Bảng 3.8, MSG-CHUNG-08. TASK-1494 nằm ở TC-14 (E34).

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H160 | Bảng 3.8 | TASK-1493. Hồ sơ chưa có đề nghị; NS mở trang hồ sơ, chủ hồ sơ mở Hồ sơ của tôi. Kiểm: test frontend, app thật | Mục Đề nghị đổi tài khoản nhận lương hiện "Hồ sơ chưa có đề nghị nào" ở cả hai trang | PASS | artifacts/H160-buoc-1-trang-ho-so.png, artifacts/H160-buoc-2-ho-so-cua-toi.png |
| H161 | QT-44.7a a | TASK-1496. Tên chủ tài khoản mới là NGUYEN VAN KHAC, khác họ tên trên hồ sơ; mở hộp xác nhận. Kiểm: test frontend, app thật | Hiện "Lưu ý: tên chủ tài khoản khác họ tên nhân viên trên hồ sơ", vẫn có nút Xác nhận | PASS | artifacts/H161-buoc-1-luu-y-ten-chu-tai-khoan.png |
| E160 | QT-44.7a a | TASK-1496. Tên chỉ khác dấu, chữ hoa, khoảng trắng thừa; đề nghị bỏ. Kiểm: test frontend | Không có dòng lưu ý về tên | PASS |  |
| H162 | QT-44.7b f | TASK-1498. Hồ sơ đổi tài khoản nối hai lần trong 90 ngày; mở hộp xác nhận. Kiểm: e2e (hai lần đổi), test frontend, app thật (một lần đổi) | Đúng một dòng "Lưu ý: hồ sơ này vừa đổi tài khoản người dùng nối lúc hh:mm dd/mm/yyyy", giờ của lần gần nhất | PASS | artifacts/H162-buoc-1-luu-y-doi-tai-khoan-noi.png |
| E161 | QT-44.7b f | TASK-1498. Chưa đổi lần nào; đổi quá 90 ngày; bỏ nối rồi nối người khác. Kiểm: unit test, e2e | Hai trường hợp đầu không có dòng; trường hợp sau ghi giờ bỏ nối | PASS |  |
| E163 | docs/operations.md | TASK-1498. Máy chủ bản trước trả hộp xác nhận không có thời điểm đổi nối. Kiểm: test frontend | Hộp vẫn đọc được, không có dòng lưu ý | PASS |  |
| R160 | D3c, QT-16.2 b, MSG-CHUNG-08 | TASK-1495. Pháp nhân ngừng hoạt động khi đề nghị đang chờ; người xác nhận bấm Xác nhận, chủ hồ sơ bấm Rút đề nghị. Kiểm: app thật | Hai lần đều hiện "Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại", đề nghị vẫn Chờ xác nhận. Đã đúng đặc tả, không sửa code; QC mong câu khác nên đưa vào danh sách hỏi BA | PASS | artifacts/R160-buoc-1-xac-nhan.png, artifacts/R160-buoc-2-rut-de-nghi.png |
| E162 | QT-44.8 c (Sau Release 4) | TASK-1497. Hồ sơ đổi nối từ A sang B, B gửi đề nghị và được xác nhận. Kiểm: app thật (Mailpit) | Theo QT-44.8 c, A cũng nhận email. Hiện chỉ B nhận. Đặc tả ghi "Sau Release 4" và phần này chưa code nên chưa làm | BYPASS | artifacts/E162-buoc-1-mot-email.png |

## Case của TASK-1531 đến TASK-1533, TASK-1551 (bug, 2026-12-30)

Nguồn: `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`, đối chiếu theo trích dẫn của session điều phối.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H164 | Nghỉ 3, mục 6 dòng 19 d | TASK-1533. Ghi nhận nghỉ việc với ngày hiện tại, rồi với ngày cách đúng 90 ngày; bấm "Không". Kiểm: app thật (hai ngày này), test frontend (`employee-pages.test.tsx`: nút của câu hỏi, "Không" về ô ngày) | Câu hỏi "Hồ sơ ... sẽ chuyển Đã nghỉ việc lúc 00:00 ngày ..." có nút "Không" và "Vẫn lưu"; "Không" về ô ngày, ngày còn nguyên, không lưu | PASS | artifacts/H164-buoc-1-ngay-hien-tai.png, artifacts/H164-buoc-2-dung-90-ngay.png |
| E164 | N1c, mục 6 dòng 19 d | TASK-1533. Ngày cách hơn 90 ngày. Kiểm: test frontend (`employee-pages.test.tsx`), app thật | Cảnh báo N1c vẫn có "Sửa lại" và "Vẫn lưu"; hộp nhắc ở bước 2 vẫn có "Không" và "Vẫn ghi nhận" | PASS | artifacts/E164-buoc-1-hon-90-ngay.png |
| H165 | Mục 6 dòng 19 d | TASK-1533. Gỡ vai trò Quản lý; kết thúc phiên của người khác. Kiểm: test frontend (`session-list.test.tsx`), app thật. Chỉ đổi nhãn nút kết thúc phiên từ "Kết thúc phiên" thành "Kết thúc"; phần còn lại đã đúng từ trước (kết thúc phiên: TASK-1523) | Gỡ vai trò: "Không" và "Gỡ". Kết thúc phiên: hỏi trước, báo người đó phải đăng nhập lại, "Không" và "Kết thúc". Phiên đang dùng của chính mình vẫn theo K1c | PASS | artifacts/H165-buoc-1-go-vai-tro.png, artifacts/H165-buoc-2-ket-thuc-phien.png |
| H163 | QT-44.7b e | TASK-1532. Quản trị viên đổi email tài khoản người gửi, rồi nhân viên gửi đề nghị; người xác nhận mở hộp. Kiểm: e2e (`payroll-requests.e2e-spec.ts`), test frontend (`payroll-confirmation.test.tsx`), app thật | Một dòng "Lưu ý: tài khoản của nhân viên vừa được quản trị viên đổi email lúc hh:mm dd/mm/yyyy", giờ của lần gần nhất trong 90 ngày trước lúc gửi; vẫn có nút Xác nhận | PASS | artifacts/H163-buoc-1-doi-email-truoc-luc-gui.png |
| E165 | QT-44.7b e | TASK-1532. Đổi email sau lúc gửi; đổi quá 90 ngày trước lúc gửi; người gửi tự đổi; đổi cách nay 100 ngày với đề nghị gửi cách nay 20 ngày. Kiểm: e2e, app thật (trường hợp đầu) | Ba trường hợp đầu không có dòng; trường hợp cuối có dòng | PASS | artifacts/E165-buoc-1-doi-email-sau-luc-gui.png |
| E166 | docs/operations.md | TASK-1532. Máy chủ bản trước trả hộp xác nhận không có thời điểm đổi email. Kiểm: test frontend (`payroll-schemas.test.ts`) | Hộp vẫn đọc được, không có dòng lưu ý | PASS |  |
| H166 | QT-21, 5c | TASK-1531. Hồ sơ HY tại Hoàn Long chưa nối tài khoản; bấm Sửa, mở ô Tài khoản người dùng. Kiểm: app thật. Đã đúng từ TASK-1461, không sửa code | Không có tài khoản đã nối hồ sơ khác tại Hoàn Long, kể cả hồ sơ Đã nghỉ việc hoặc đã có ngày nghỉ việc; có tài khoản chỉ nối hồ sơ ở Mindra | PASS | artifacts/H166-buoc-1-o-tai-khoan-nguoi-dung.png |
| H167 | Bảng 3.3d | TASK-1551. Ghi nhận nghỉ việc ngày 20/01/2027; lần khác việc 00:00 khóa tài khoản của người có ngày làm việc cuối cùng 29/12/2026. Kiểm: unit test (`employee-notice-templates.spec.ts`), app thật (Mailpit) | Hai email đúng câu của Bảng 3.3d, ghi "pháp nhân" và kết thúc bằng "Nếu không đúng, hãy báo ngay bộ phận Nhân sự"; email khóa tay và khóa khẩn vẫn là "Nếu bạn không biết lý do, hãy liên hệ quản trị viên" (`notification-templates.spec.ts`) | PASS | artifacts/H167-buoc-1-email-ghi-nhan.png, artifacts/H167-buoc-2-email-khoa.png |

## Case của TASK-1556: hai người sửa cùng lúc (bug, 2026-12-30)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b, mục 6 dòng 7 và 12, mục 7.2 điểm 3. Kiểm bằng e2e (`fin01-record-versions.e2e-spec.ts`, `fin01-hr-versions.e2e-spec.ts`), test frontend và app thật với hai trình duyệt hoặc hai thẻ.

| ID | Nguồn | Các bước | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| E170 | TC-1503, MSG-CHUNG-02 | Hai người Nhân sự cùng mở "Sửa hồ sơ" C29A; người 1 lưu, người 2 lưu chức danh khác | "Hồ sơ nhân viên C29A đã được <họ tên>, Nhân sự, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E170-nguoi-khac-doi.png` |
| E171 | TC-575, MSG-CHUNG-02 | Hai người cùng mở "Ghi nhận nghỉ việc" của C29R với hai ngày khác nhau; người 1 lưu trước | "Hồ sơ nhân viên C29R đã được <họ tên>, Nhân sự, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất"; giữ ngày của người 1 | PASS, `artifacts/E171-ghi-nghi-viec.png` |
| E172 | TC-1506, MSG-CHUNG-03 | Một người mở hai thẻ "Sửa hồ sơ"; lưu hai chức danh khác nhau | "Bạn vừa đổi hồ sơ nhân viên <mã> ở thẻ trình duyệt khác lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E172-chinh-minh-doi.png` |
| E173 | Mục 6 dòng 7 | Hai thẻ của một người lưu cùng nội dung | Thẻ 2 hiện lại câu thành công; một dòng nhật ký | PASS, `artifacts/E173-luu-lai.png` |
| E174 | Mục 6 dòng 7, 12 | Ghi, sửa, hủy ngày nghỉ và ngày làm việc lại, đánh dấu ghi nhầm: gửi hai lần cùng người; người khác gửi sau. Kiểm: e2e | Cùng người: thành công, ghi một lần. Người khác làm cùng việc: MSG-CHUNG-04 | PASS |
| E175 | Hệ thống tự đổi | Hồ sơ mở từ trước, việc 00:00 chuyển thành Đã nghỉ việc, hoặc việc 02:00 xóa số định danh; bấm Lưu. Kiểm: e2e, test frontend | "Hồ sơ nhân viên <mã> đã được Hệ thống đổi lúc …", không có vai trò | PASS |
