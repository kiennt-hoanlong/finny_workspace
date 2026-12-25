Last run: 2026-12-26
Last synced: 2026-12-25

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
| Ngoài phạm vi | #9 opt nhắc lại 08:00 (QT-44.7); #10 opt còn tạm ứng (QT-23.3), opt đang là trưởng phòng (tin Lark); X1a | — | `out_of_scope` của story |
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

## Case

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H01 | Chính 1, Bảng 3.8 | NS mở Quản trị › Nhân viên khi đang làm việc ở MDR | Thanh tab có mục Nhân viên; danh sách hồ sơ MDR với cột mã, họ tên, phòng ban, chức danh, quản lý trực tiếp, tài khoản người dùng, ngày nghỉ việc, trạng thái; không có hồ sơ HL | PASS |
| H02 | Chính 1, QT-21a | NS mở NV012 | Số CCCD, mã số thuế, BHXH, số tài khoản nhận lương chỉ hiện 4 số cuối; mỗi ô có nút Hiện | PASS |
| H03 | QT-21a d, f | NS bấm Hiện ở ô CCCD của NV012; rồi KTT tại MDR bấm Hiện ở ô số tài khoản | Mỗi lần hiện đủ số đó; mỗi lần một dòng nhật ký truy cập, dòng nhật ký vẫn che số | PASS |
| H04 | Chính 2, 5 | NS thêm hồ sơ NV020 ở MDR, không nối tài khoản, không nhập tài khoản nhận lương | Lưu; câu báo Bảng 3.6; hồ sơ Đang làm việc trong danh sách; một dòng nhật ký FIN-01-HR | PASS |
| H05 | Chính 3, QT-21l, QT-19 | NS thêm hồ sơ ở MDR, chọn tài khoản một người dùng chưa có hồ sơ ở MDR | Họ và tên lấy từ tài khoản, ô chỉ xem; phòng ban của người dùng tại MDR là phòng ban của hồ sơ | PASS |
| H06 | Chính 4, QT-44.2 | NS thêm hồ sơ kèm ngân hàng, số tài khoản, tên chủ tài khoản và tệp PDF | Hỏi lại mật khẩu; hồ sơ lưu với ba ô tài khoản nhận lương trống; có một đề nghị Nhập Chờ duyệt, vai trò duyệt Kế toán trưởng | BYPASS |
| H07 | Sửa 1, QT-22 | Gọi API: NS sửa chức danh của NV012 | Lưu ngay, mã nhân viên không đổi được; một dòng nhật ký với giá trị trước và sau | PASS |
| H08 | QT-21 c, d | Gọi API: NS sửa chức danh của một hồ sơ nạp sẵn còn trống CCCD, lần đầu không gửi CCCD, lần sau gửi CCCD hợp lệ | Lần đầu báo 5a ở ô CCCD, không lưu; lần sau lưu | PASS |
| H09 | Kiểm 1, 2 | NS thêm hồ sơ mã NV012 ở HL, nối qc@mindra.vn | Lưu được: mã và tài khoản nối chỉ duy nhất trong từng pháp nhân | PASS |
| H10 | Gửi 1, 2 | NS mở NV012 (không có đề nghị chờ), bấm Đề nghị đổi, chọn Techcombank, số 1903456789012, tên chủ, lý do, tệp PDF, nhập lại mật khẩu, Gửi đề nghị | Đề nghị Đổi Chờ duyệt, chụp tài khoản đang dùng, vai trò duyệt Kế toán trưởng; câu báo Bảng 3.6; hồ sơ hiện dòng "Chờ duyệt" và nút Rút đề nghị; một dòng nhật ký | BYPASS |
| H11 | Gửi 1, QT-44.2 c | Gọi API: NS gửi đề nghị Nhập cho hồ sơ chưa có tài khoản nhận lương | Đề nghị Nhập Chờ duyệt, ba thông tin cũ trống | PASS |
| H12 | Kiểm 20, QT-44.2 h | Gọi API: NS gửi đề nghị Bỏ cho NV012 chỉ kèm lý do và tệp; KTT duyệt | Ba ô tài khoản nhận lương của NV012 trống; qc@mindra.vn nhận email bảo mật báo đã bỏ, số chỉ 4 số cuối | PASS |
| H13 | Bảng 3.2, QT-44.4, kiểm 14 | NS gửi đề nghị cho hồ sơ của KTT ở HL; rồi cho hồ sơ ở MDR chưa nối tài khoản, cùng CCCD với hồ sơ của KTT | Cả hai đề nghị chốt vai trò duyệt Tổng giám đốc của pháp nhân hồ sơ; KTT không mở được hộp duyệt | PASS |
| H14 | Đ2d, kiểm 15, QT-44.5 d | Tài khoản KTT đang khóa; NS gửi đề nghị cho NV003 (hồ sơ của chính NS); sau đó mở khóa KTT | Gửi được, câu báo Đ2d, vai trò duyệt Tổng giám đốc; sau khi mở khóa KTT vẫn không duyệt được, TGĐ HL duyệt được | PASS |
| H15 | Kiểm 12 | NS gửi đề nghị đổi cho một hồ sơ Đã nghỉ việc | Gửi được như hồ sơ Đang làm việc | PASS |
| H16 | Gửi 3, QT-44.6 | NS (người gửi ở H10) bấm Rút đề nghị, xác nhận | Đề nghị Đã rút, có thời điểm rút; một dòng nhật ký; nút Đề nghị đổi hiện lại | BYPASS |
| H17 | Gửi 5, QT-44.2 g | NS và KTT mở mục Đề nghị đổi tài khoản nhận lương của NV012; bấm Mở ở một dòng | Bảng có mọi đề nghị ở mọi trạng thái, lọc được theo trạng thái; giấy tờ mở được; mỗi lần mở một dòng nhật ký | BYPASS |
| H18 | Duyệt 1, 2, QT-44.7b b | KTT mở trang Đề nghị chờ tôi duyệt bằng đường dẫn, bấm dòng NV012 | Trang chỉ có đề nghị chờ KTT; hộp duyệt hiện tài khoản đang dùng dạng che, tài khoản mới đủ số, giấy tờ, người gửi, thời điểm, lý do; một dòng nhật ký lần mở | PASS |
| H19 | Kiểm 19, QT-44.7a a | Trong hộp duyệt, KTT bấm Mở ở dòng Giấy tờ ngân hàng | Tệp mở được trong hộp; một dòng nhật ký mở giấy tờ | BYPASS |
| H20 | Duyệt 3, 4 | KTT bấm Duyệt, nhập đúng mật khẩu | Hồ sơ nhận tài khoản mới và thời điểm đổi; đề nghị Đã duyệt có người và thời điểm quyết định; hai dòng nhật ký cùng mã truy vết (đề nghị, hồ sơ, số che) | PASS |
| H21 | QT-44.8 a, b | Như H20, qc@mindra.vn đã dùng hai địa chỉ email trong 90 ngày | Mỗi địa chỉ một email bảo mật, số tài khoản chỉ 4 số cuối | PASS |
| H22 | QT-44.8 c | Gọi API: duyệt đề nghị của hồ sơ chưa nối tài khoản: lần 1 hồ sơ từng nối một người dùng trong 90 ngày; lần 2 chưa từng nối | Lần 1 email tới người dùng đó; lần 2 không gửi email | PASS |
| H23 | Duyệt 3, 4 | KTT bấm Từ chối, nhập lý do | Đề nghị Bị từ chối kèm lý do; hồ sơ giữ tài khoản đang dùng; một dòng nhật ký trên đề nghị | PASS |
| H24 | Nghỉ 1, 3, QT-43 | NS bấm Ghi nhận nghỉ việc ở NV012, ngày 20/01/2027 khi hôm nay là 18/01/2027 (hồ sơ không còn tạm ứng) | Lưu ngày nghỉ, hồ sơ vẫn Đang làm việc; một dòng nhật ký; qc@mindra.vn nhận email bảo mật | PASS |
| H25 | Nghỉ 3 | Gọi API: ghi ngày nghỉ việc là hôm nay, lần đầu không xác nhận, lần sau xác nhận | Lần đầu trả mã cần xác nhận kèm ngày chuyển (ngày mai) và cờ có tài khoản nối, không lưu; lần sau lưu, hồ sơ vẫn Đang làm việc | PASS |
| H26 | Nghỉ 3, QT-23.1a | Gọi API: NS ghi nghỉ việc cho hồ sơ của người giữ vai trò Gửi ngay; rồi cho NV003 (hồ sơ của chính NS) | Mỗi lần TGĐ của pháp nhân nhận ngay thông báo kiểm soát | PASS |
| H27 | Nghỉ 4, QT-43.5 | Gọi API: NS sửa ngày nghỉ của NV012 thành 25/01/2027; rồi hủy nghỉ việc | Mỗi lần lưu, một dòng nhật ký và một email bảo mật; sau khi hủy hồ sơ không còn ngày nghỉ | PASS |
| H28 | Làm lại 1, 2 | Gọi API: NS ghi ngày làm việc lại trong tương lai cho hồ sơ Đã nghỉ việc | Lưu; hồ sơ vẫn Đã nghỉ việc; một dòng nhật ký | PASS |
| H29 | Làm lại 2, 4 | NS bấm Làm việc lại ở hồ sơ Đã nghỉ việc, ngày là hôm nay | Hồ sơ về Đang làm việc ngay; ngày vào làm thành ngày làm việc lại; ngày nghỉ và dấu đã xét bị xóa; tài khoản vẫn Đã khóa | PASS |
| H30 | Làm lại 1, kiểm 21, QT-23.4a | NS mở hộp Làm việc lại, chọn ô Ghi nhầm ngày nghỉ việc, lưu | Hồ sơ về Đang làm việc ngay, giữ ngày vào làm cũ, xóa ngày nghỉ; nhật ký ghi lần này để vào báo cáo cuối tháng | PASS |
| H31 | Làm lại 3 | Gọi API: sửa ngày làm việc lại sang ngày khác trong tương lai; rồi hủy làm việc lại | Mỗi lần một dòng nhật ký; sau khi hủy hồ sơ giữ Đã nghỉ việc, không còn ngày làm việc lại | PASS |
| H32 | Xóa 1 | Gọi API: NS xóa hồ sơ NV020 (không vướng gì), lần đầu không xác nhận, lần sau xác nhận | Lần đầu trả mã cần xác nhận; lần sau xóa, một dòng nhật ký | PASS |
| H33 | QT-34 e | NS mở tab Lịch sử thay đổi của NV012 sau H20 | Các dòng nhật ký của hồ sơ, gồm mốc đổi tài khoản nhận lương, mọi số đều che | PASS |
| H34 | QT-21 j, QT-44.2 e | Trưởng bộ phận QC mở Hồ sơ của tôi khi đề nghị của H10 còn chờ | Khối Tài khoản nhận lương và Dữ liệu cá nhân hiện số che, không có nút Hiện; câu "Muốn đổi tài khoản nhận lương..."; dòng đề nghị chờ duyệt của chính mình | PASS |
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
| H48 | Cuối tháng, QT-46.2, QT-46.3 | Tháng 01/2027 có các việc ở Bảng 3.3b (H10, H17, H19, H30, nối tài khoản); chạy việc báo cáo ngày 01/02/2027 | Mỗi pháp nhân một email gửi Tổng giám đốc, gồm mọi việc của tháng kể cả việc đã báo ngay, số tài khoản chỉ 4 số cuối | PASS |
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
| E01 | Đ2e, QT-44.6 | Gọi API: hai request gửi đề nghị cho cùng NV012 cùng lúc | Đúng một đề nghị Chờ duyệt; request kia nhận câu Đ2e | PASS |
| E02 | D3b, kiểm 16 | Gọi API: KTT duyệt cùng một đề nghị từ hai phiên cùng lúc; lần khác duyệt và người gửi rút cùng lúc | Đúng một quyết định thắng; request kia nhận câu D3b, không đổi gì | PASS |
| E03 | 5b, 5d | Gọi API: hai request thêm hồ sơ cùng mã, rồi cùng số CCCD, ở MDR cùng lúc | Mỗi lần chỉ một hồ sơ được lưu; request kia nhận câu 5b hoặc 5d | PASS |
| E04 | 5c, QT-21 h | Gọi API: hai request nối cùng một tài khoản với hai hồ sơ ở MDR cùng lúc | Một lưu được, request kia nhận câu 5c | PASS |
| E05 | QT-43.6a | Chạy việc 00:00 hai lần cùng ngày, và hai tiến trình cùng lúc | Mỗi hồ sơ, mỗi người chỉ xử lý một lần; không gửi email, thông báo hai lần | PASS |
| E06 | QT-43.6a | Việc 00:00 hỏng khi đang xét một người (giả lập lỗi); chạy lại | Phần của người đó không đổi gì; lần chạy sau làm trọn; lần hỏng có trong nhật ký để vào báo cáo của HL | PASS |
| E07 | QT-43.6 | Việc 00:00 không chạy ngày 21/01 (máy tắt); chạy ngày 22/01 | Hồ sơ nghỉ 20/01 vẫn được chuyển và xét khóa ở lần 22/01 | PASS |
| E08 | N1c | Gọi API: ghi ngày nghỉ cách hôm nay 91 ngày, lần đầu không xác nhận, lần sau xác nhận; rồi ngày cách đúng 90 ngày | Lần đầu trả mã cảnh báo N1c, không lưu; lần sau lưu; 90 ngày lưu không cảnh báo | PASS |
| E09 | 5j, Đ2f, QT-44.7b | Gọi API: gửi đề nghị với số tài khoản đang là tài khoản nhận lương của hồ sơ khác khác CCCD (ở HL); lần sau xác nhận; rồi với hồ sơ cùng CCCD | Lần đầu trả mã cảnh báo Đ2f, không gửi; xác nhận thì gửi và vào báo cáo cuối tháng; hồ sơ cùng CCCD không cảnh báo | PASS |
| E10 | Đ2g | Gọi API: số tài khoản trùng số mới của đề nghị Chờ duyệt ở hồ sơ khác khác CCCD | Trả mã cảnh báo Đ2g; xác nhận thì gửi | PASS |
| E11 | Duyệt 2, 4, QT-44.7b a | Đề nghị của E09 được KTT mở rồi duyệt | Hộp duyệt có dòng "Lưu ý..."; duyệt xong TGĐ của pháp nhân nhận ngay thông báo kiểm soát | PASS |
| E12 | Đ2b, QT-44.1 d | Gửi đề nghị với số "0011-0098-76543" | Lưu số 0011009876543 | PASS |
| E13 | Đ2c, QT-44.2 d | Gửi đề nghị với cả ba thông tin giống tài khoản đang dùng; rồi chỉ khác tên chủ tài khoản | Lần đầu câu Đ2c, không gửi; lần sau gửi được | PASS |
| E14 | 5k | Gọi API: ngày vào làm năm 1999; ngày nghỉ năm sau của năm sau; ngày năm 2000 và năm sau | Hai lần đầu câu 5k, không lưu; hai lần sau lưu | PASS |
| E15 | QT-22 | Gọi API: hồ sơ có quản lý trực tiếp đã nghỉ việc; NS chỉ sửa chức danh | Lưu được vì chỉ kiểm ô vừa đổi | PASS |
| E16 | QT-21 e, QT-21b f | Gọi API: ghi nghỉ việc và làm việc lại cho hồ sơ nạp sẵn chưa có CCCD; rồi làm việc lại cho hồ sơ đã xóa trắng mà không gửi CCCD | Hai việc đầu lưu được; hồ sơ đã xóa trắng báo 5a ở ô CCCD, không lưu | PASS |
| E17 | QT-43.7 b | Sau H24, QTV gán thêm vai trò ở MDR cho Trưởng bộ phận QC; sau khi hủy nghỉ việc gán lại | Lần đầu bị từ chối; lần sau gán được | PASS |
| E18 | N1b, N4a, L1b, L3a, Đ1a | Mở hồ sơ ở từng trạng thái: có ngày nghỉ chưa tới; Đã nghỉ việc; có ngày làm việc lại; đã làm việc lại; có đề nghị chờ | API trả đúng các thao tác được làm ở mỗi trạng thái theo từng nhánh; màn hình ẩn nút Ghi nhận nghỉ việc khi có ngày nghỉ, nút Đề nghị đổi khi có đề nghị chờ | PASS |
| E19 | Đ2h | Gửi đề nghị với tệp ảnh đúng 20 MB | Gửi được | PASS |
| E20 | L3a, QT-43.6a | Sau H29 (NV012 đã làm việc lại), NS ghi nghỉ việc lại ngày 10/03/2027; chạy việc 00:00 ngày 11/03/2027 | Ghi được; hồ sơ chuyển Đã nghỉ việc lần nữa và được xét khóa, không bị bỏ qua vì dấu đã xét của lần trước | PASS |
| E21 | QT-43.5, QT-43.6a | Gọi API: NS hủy nghỉ việc của NV012 đúng lúc việc 00:00 ngày 21/01/2027 đang chạy | Một bên thắng: hoặc hủy được và hồ sơ giữ Đang làm việc, hoặc hồ sơ Đã nghỉ việc và lần hủy bị từ chối; không có hồ sơ Đã nghỉ việc mà mất ngày nghỉ | PASS |
| E22 | X1c, X1d | Gọi API: xóa NV020 cùng lúc với gửi đề nghị nhập cho NV020; lần khác cùng lúc với chọn NV020 làm quản lý trực tiếp của hồ sơ khác | Hoặc xóa được và request kia bị từ chối, hoặc request kia lưu và xóa bị chặn (X1c, X1d); không có đề nghị hay quản lý trỏ tới hồ sơ đã xóa | PASS |
| E23 | Bảng 4.8, 4.8b | Gọi API: thêm hồ sơ với mã 30 ký tự, họ tên 200 ký tự, chức danh 100 ký tự; gửi đề nghị với tên chủ tài khoản 255 ký tự, lý do 500 ký tự | Lưu, gửi được; đọc lại đủ ký tự | PASS |
| E24 | QT-44.1, 5g | Thêm hồ sơ kèm số tài khoản 6 chữ số và mã số thuế 10 chữ số; gửi đề nghị với số 20 chữ số; sửa mã số thuế thành 12 chữ số | Lưu, gửi được | PASS |
| E25 | N1a, L1a | Gọi API: ghi ngày nghỉ bằng ngày vào làm; với hồ sơ Đã nghỉ việc, ngày làm việc lại bằng ngày nghỉ cộng một ngày và là hôm nay | Lưu được; hồ sơ thứ hai về Đang làm việc ngay | PASS |
| E26 | N1c | Gọi API: ghi ngày nghỉ cách hôm nay về trước 91 ngày; rồi về trước đúng 90 ngày | 91 ngày trả mã cảnh báo N1c, không lưu; 90 ngày không có cảnh báo N1c, chỉ hỏi xác nhận như ngày đã qua | PASS |
| E27 | Nghỉ 3, QT-43 | Gọi API lúc 06:30 giờ Việt Nam (23:30 UTC hôm trước): ghi ngày nghỉ của NV012 là hôm nay theo giờ Việt Nam | Trả mã cần xác nhận với ngày chuyển là ngày mai theo giờ Việt Nam; việc 00:00 giờ Việt Nam đêm đó chuyển hồ sơ | PASS |
| E28 | 02:00, QT-49a | Lượt đăng nhập ghi đúng 2 năm trước và 2 năm cộng một ngày; phiên kết thúc đúng 1 năm trước và 1 năm cộng một ngày; chạy 02:00 | Chỉ dòng cộng một ngày bị xóa; dòng đúng mốc giữ | PASS |
| E29 | QT-46.6 | Hai tài khoản đang hoạt động đăng nhập lần cuối cách ngày lập báo cáo đúng 90 ngày và 91 ngày; chạy việc báo cáo | Chỉ tài khoản 91 ngày vào báo cáo | PASS |
| E30 | Bảng 4.8, Bảng 3.8 | NS thêm hồ sơ họ tên "Nguyễn Thị Ánh Tuyết"; tìm danh sách bằng "anh tuyet", rồi "ÁNH" | Lưu; hiện đúng dấu ở danh sách, hồ sơ, nhật ký; cả hai lần tìm đều ra hồ sơ | PASS |
| E31 | Bảng 3.8 | NS mở Nhân viên ở pháp nhân chưa có hồ sơ nào; rồi ở MDR tìm một chuỗi không khớp hồ sơ nào | Một dòng "Không có dòng nào khớp điều kiện tìm, lọc" | PASS |
| E32 | QT-44.8, FIN-04 QT-28.1 | Máy chủ email không trả lời khi KTT duyệt đề nghị của NV012 | Duyệt vẫn lưu; email bảo mật nằm trong hàng chờ ở trạng thái lỗi và được gửi lại tối đa ba lần; KTT không phải bấm lại | PASS |
| E33 | QT-46.3 | Hồ sơ chưa nối ở MDR có họ tên `<b>Thu</b>`; gửi đề nghị cho hồ sơ này, chọn "Vẫn gửi" ở cảnh báo Đ2f; chạy báo cáo cuối tháng | Email báo cáo hiện nguyên văn `<b>Thu</b>`, không thành chữ đậm | PASS |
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
| R16 | 2b, QT-44.6 | Gọi API: người không giữ vai trò Nhân sự gửi đề nghị; một người giữ Nhân sự khác (không phải người gửi) rút đề nghị | Cả hai bị từ chối; người khác chỉ thấy dòng "Chờ duyệt", không có nút Rút | PASS |
| R17 | D1a | NS (người gửi) và Trưởng bộ phận QC (chủ hồ sơ) mở hộp duyệt đề nghị của NV012 bằng đường dẫn | Không mở hộp, câu báo không có quyền ở mục 6 dòng 11; một dòng nhật ký Bị từ chối | PASS |
| R18 | D3a | KTT bấm Từ chối không nhập lý do | Câu D3a, không lưu | PASS |
| R19 | D3c, QT-16.2 | MDR đang ngừng hoạt động; KTT duyệt đề nghị của NV012; NS rút đề nghị | Câu D3c cho cả hai, không đổi gì | PASS |
| R20 | D3d | KTT bấm Duyệt, nhập sai mật khẩu | Không duyệt; xử lý như 4.2 bước 2f, lần sai được đếm | PASS |
| R21 | D3e | Gọi API: dựng dữ liệu đề nghị A Chờ duyệt mà tài khoản đang dùng của hồ sơ đã khác bản chụp lúc gửi; KTT duyệt A | Câu D3e, không duyệt | PASS |
| R22 | QT-44.2 g | Gọi API: người giữ vai trò Kế toán tại MDR (không phải bốn người) mở giấy tờ của đề nghị NV012 | Bị từ chối, một dòng nhật ký Bị từ chối | PASS |
| R23 | Đ3a | Gọi API: NS rút đề nghị vừa được duyệt | Câu Đ3a, không đổi gì | PASS |
| R24 | N1a | Ghi ngày nghỉ trước ngày vào làm | Câu N1a, không lưu | PASS |
| R25 | L1a | Gọi API: ngày làm việc lại bằng ngày nghỉ việc; khi sửa ngày làm việc lại cũng vậy | Câu L1a, không lưu | PASS |
| R26 | X1b đến X1e | Gọi API: xóa hồ sơ vừa có tài khoản nhận lương, đề nghị, là quản lý trực tiếp và trưởng phòng | Hiện mọi câu vướng, mỗi câu một dòng theo thứ tự X1b đến X1e, không xóa | PASS |
| R27 | X1b | NS bấm Xóa ở NV012 (có tài khoản nhận lương) | Màn hình báo xóa bị chặn với câu X1b, không xóa | PASS |
| R28 | QT-21a g | Gọi API: QTV gọi xem đủ số CCCD của NV012 | Bị từ chối; dòng nhật ký Bị từ chối | PASS |
| R29 | Ma trận hồ sơ | Gọi API trên hồ sơ Đang làm việc chưa có ngày nghỉ: sửa ngày nghỉ, hủy nghỉ việc, làm việc lại, sửa ngày nghỉ ghi nhầm, sửa ngày làm việc lại, hủy làm việc lại | Mỗi lần bị từ chối; hồ sơ không đổi, không gửi email | PASS |
| R30 | N1b | Gọi API trên hồ sơ có ngày nghỉ chưa tới (sau H24): ghi nhận nghỉ việc lần nữa, làm việc lại, sửa ngày nghỉ ghi nhầm, sửa ngày làm việc lại, hủy làm việc lại | Mỗi lần bị từ chối; hồ sơ không đổi, không gửi email | PASS |
| R31 | N4a | Gọi API trên hồ sơ Đã nghỉ việc chưa có ngày làm việc lại: ghi nhận nghỉ việc, sửa ngày nghỉ, hủy nghỉ việc, sửa ngày làm việc lại, hủy làm việc lại | Mỗi lần bị từ chối; hồ sơ không đổi, không gửi email | PASS |
| R32 | L1b | Gọi API trên hồ sơ có ngày làm việc lại (sau H28): ghi nhận nghỉ việc, sửa ngày nghỉ, hủy nghỉ việc, làm việc lại, sửa ngày nghỉ ghi nhầm | Mỗi lần bị từ chối; hồ sơ không đổi | PASS |
| R33 | D3b, Đ3a | Gọi API lần lượt (không đồng thời) trên đề nghị Đã duyệt, Bị từ chối, Đã rút: duyệt, từ chối, rút | Duyệt, từ chối nhận câu D3b; rút nhận câu Đ3a; đề nghị và hồ sơ không đổi, không gửi email | PASS |
| R34 | QT-21, QT-21a | NS đang làm việc ở HL gọi API xem, sửa, ghi nghỉ việc và xem đủ số CCCD của NV012 (hồ sơ MDR) bằng id | Bị từ chối, không lộ dữ liệu của MDR; một dòng nhật ký Bị từ chối | PASS |
| R35 | Đ2h | Nơi lưu tệp lỗi hoặc hết thời gian chờ khi NS gửi đề nghị cho NV012 | Báo lỗi chung; không có đề nghị Chờ duyệt nào; gửi lại sau đó được | PASS |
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
| R48 | QT-43.8 a, 5i | TASK-1359. NS sửa hồ sơ L, chọn một tài khoản đang hoạt động, bấm Lưu; lần khác gọi thẳng API | Cả hai lần nhận câu 5i lý do 2 của bản BA ở ô Tài khoản người dùng; hồ sơ vẫn chưa nối tài khoản | PASS |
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
| H61 | QT-34 e, issue #129 | TASK-1358. NV012 có 45 mốc lịch sử; NS mở tab Lịch sử thay đổi, bấm "Xem thêm" tới hết. Kiểm: e2e, test frontend, app thật | Thẻ "Lịch sử thay đổi" như khung 739:103059, dòng "45 mốc, mới nhất ở trên"; hiện 20, rồi 40, rồi 45 mốc, mốc cũ nối xuống dưới; nút ở ngay dưới dòng cuối và ẩn khi đủ 45; số CCCD, mã số thuế, BHXH, tài khoản nhận lương đều che | PASS |
| H62 | L-004, QT-34 e | TASK-1358. NS để mở tab Lịch sử thay đổi của NV012, bấm Ghi nhận nghỉ việc, lưu; chuyển qua lại hai tab. Kiểm: test frontend, app thật | Lịch sử có dòng "Ngày nghỉ việc" ở trên cùng, không phải tải lại trang; mỗi lúc chỉ một tab hiện nội dung | PASS |
| E61 | Biên, issue #129 | TASK-1358. Hồ sơ có đúng 20 mốc; rồi thêm một mốc (21). Kiểm: test frontend | 20 mốc: không có nút "Xem thêm"; 21 mốc: hiện 20 mốc mới nhất, bấm một lần thêm 1 mốc cũ nhất rồi nút ẩn | PASS |
| E62 | Issue #129 | TASK-1358. 45 mốc, đã bấm "Xem thêm" (đang hiện 40); nhập Từ ngày rồi Enter. Kiểm: test frontend | Danh sách về 20 mốc mới nhất trong khoảng ngày; còn mốc cũ hơn thì có lại nút | PASS |
| E63 | Đồng thời, FIN-21 UC-03 A1 | TASK-1358. 45 mốc, NS đang ở 20 mốc đầu; người khác sửa hồ sơ; NS bấm "Xem thêm" hai lần, rồi mở lại tab. Kiểm: e2e | Hai lần thêm ra 20 và 5 mốc, không mốc nào lặp hay sót, tổng vẫn 45; mở lại thì mốc mới ở trên cùng | PASS |
| E64 | Bảng 3.8 | TASK-1358. Hồ sơ không có mốc nào; rồi nhập một khoảng ngày không có thay đổi. Kiểm: test frontend | Lần đầu "Chưa có thay đổi nào"; lần sau "Không có thay đổi nào trong khoảng ngày đã chọn"; không có bảng, không có nút "Xem thêm" | PASS |
| R59 | Bảng 3.8, MSG-CHUNG-16 | TASK-1358. Ở lịch sử của hồ sơ: nhập Từ ngày sau Đến ngày; rồi nhập ngày không có thật (31/31/2027). Kiểm: test frontend, app thật | Câu "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại"; câu "Từ ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy"; danh sách giữ nguyên, không gọi API | PASS |
| R60 | MSG-CHUNG-35 | TASK-1358. API lịch sử của hồ sơ trả lỗi khi mở; rồi trả lỗi ở lần bấm "Xem thêm"; bấm Tải lại. Kiểm: test frontend | Lỗi hiện tại chỗ của lịch sử kèm nút Tải lại, phần còn lại của trang vẫn dùng được; lỗi ở "Xem thêm" thì 20 mốc đã hiện còn nguyên; bấm Tải lại thì đọc tiếp được | PASS |

## Ảnh chụp của phần TASK-1358, chạy 2026-12-25

- artifacts/H61-buoc-1-20-moc.png, artifacts/H61-buoc-2-het-moc.png: H61, 20 mốc kèm nút Xem thêm, rồi đủ 45 mốc và nút ẩn.
- artifacts/H62-buoc-1-dong-nghi-viec.png: H62, dòng Ngày nghỉ việc đứng đầu, ngày viết dạng dd/mm/yyyy.
- artifacts/R59-buoc-1-khoang-nguoc.png: R59, câu báo khoảng ngày ngược.

## Ghi chú kết quả

Lần chạy 2026-12-25 (TASK-1358): 8 PASS, 0 FAIL. H61, H62, R59 làm trên app thật; ở H61 đã thử số CCCD và mã số thuế cá nhân, số sổ BHXH và tài khoản nhận lương lấy từ test. E61 đến E64 và R60 lấy từ test e2e và test frontend; các nhánh của bảng dùng chung có test ở `features/record-history`. Khi chạy H62 thấy ngày hiện dạng 2026-12-31, có từ trước, đã sửa thành 31/12/2026.


- H06: Phần màn hình (ô tài khoản nhận lương và tệp trong hộp Thêm) chờ TASK-1148 theo quyết định của chủ dự án. Phần máy chủ kiểm qua API: thiếu mật khẩu bị từ chối, hồ sơ lưu với ba ô trống, đề nghị Nhập Chờ duyệt, vai trò duyệt Kế toán trưởng: đạt
- H10: Hộp gửi đề nghị chờ TASK-1148. Phần máy chủ qua API và phần trang hồ sơ (dòng Chờ duyệt, nút Rút đề nghị): đạt
- H16: Rút đề nghị trên màn hình: Đã rút, có thời điểm rút, một dòng nhật ký: đạt. Nút Đề nghị đổi chờ TASK-1148. Ghi thêm: rút xong không có câu báo (khóa `done.withdrawn` không được dùng)
- H17: Mục đề nghị có mọi trạng thái và lọc theo trạng thái: đạt. Nút Mở giấy tờ chờ TASK-1148
- H19: Nút Mở giấy tờ trong hộp duyệt chờ TASK-1148. Route mở giấy tờ ở máy chủ đã kiểm ở R22
- R13: Hộp gửi đề nghị chờ TASK-1148. Máy chủ trả FIELD_REQUIRED ở số tài khoản (đề nghị đổi) và ở lý do (đề nghị bỏ), không gửi: đạt
- R14: Hộp gửi đề nghị chờ TASK-1148. Máy chủ: thiếu tệp BANK_DOCUMENT_REQUIRED; tệp .docx và tệp 21 MB nhận BANK_DOCUMENT_INVALID ở ô file: đạt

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
| R48 | artifacts/R48-buoc-1-chan-noi-tai-khoan.png |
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
