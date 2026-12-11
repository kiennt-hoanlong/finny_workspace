Last run: 2026-12-11
Last synced: 2026-12-11

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-08, system-jobs; sequences.md#9-đề-nghị-và-duyệt-đổi-tài-khoản-nhận-lương, #10-nghỉ-việc, #16-thêm-và-sửa-hồ-sơ-nhân-viên, #17-làm-việc-lại-và-xóa-hồ-sơ, #21-xóa-dữ-liệu-hết-hạn-và-báo-cáo-cuối-tháng -->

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

## Ghi chú kết quả

- H06: Phần màn hình (ô tài khoản nhận lương và tệp trong hộp Thêm) chờ TASK-1148 theo quyết định của chủ dự án. Phần máy chủ kiểm qua API: thiếu mật khẩu bị từ chối, hồ sơ lưu với ba ô trống, đề nghị Nhập Chờ duyệt, vai trò duyệt Kế toán trưởng: đạt
- H10: Hộp gửi đề nghị chờ TASK-1148. Phần máy chủ qua API và phần trang hồ sơ (dòng Chờ duyệt, nút Rút đề nghị): đạt
- H16: Rút đề nghị trên màn hình: Đã rút, có thời điểm rút, một dòng nhật ký: đạt. Nút Đề nghị đổi chờ TASK-1148. Ghi thêm: rút xong không có câu báo (khóa `done.withdrawn` không được dùng)
- H17: Mục đề nghị có mọi trạng thái và lọc theo trạng thái: đạt. Nút Mở giấy tờ chờ TASK-1148
- H19: Nút Mở giấy tờ trong hộp duyệt chờ TASK-1148. Route mở giấy tờ ở máy chủ đã kiểm ở R22
- R13: Hộp gửi đề nghị chờ TASK-1148. Máy chủ trả FIELD_REQUIRED ở số tài khoản (đề nghị đổi) và ở lý do (đề nghị bỏ), không gửi: đạt
- R14: Hộp gửi đề nghị chờ TASK-1148. Máy chủ: thiếu tệp BANK_DOCUMENT_REQUIRED; tệp .docx và tệp 21 MB nhận BANK_DOCUMENT_INVALID ở ô file: đạt
