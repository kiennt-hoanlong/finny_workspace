Last run: 2026-12-27 (H27; H28, E10 đến E12, R18 chạy ngày 2026-12-26; các case của TASK-1360 chạy ngày 2026-12-25; các case cũ giữ kết quả ngày 2026-12-10)
Last synced: 2026-12-27

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md, uc-4-05-khoa-va-mo-khoa-nguoi-dung.md, sequences.md biểu đồ 5, 6, 12 -->

Dữ liệu chung: dữ liệu của script cài đặt (Hoàn Long, Mindra, tám tài khoản). QT là quản trị viên của cả hai pháp nhân, đang làm việc ở Mindra. QC là Trưởng bộ phận QC (Quản lý, Người lập phiếu ở Mindra, trưởng phòng Bộ phận QC). NS là trưởng bộ phận nhân sự (vai trò Nhân sự ở cả hai pháp nhân). TGĐ là Tổng giám đốc Hoàn Long, GĐ là Giám đốc Mindra.

Coverage của phần bổ sung TASK-1360 (H27 đến H30, E10 đến E19, R18 đến R21), theo bản BA ngày 2026-12-25 (finny-tai-lieu-ba `docs/r0-fin-01.md`, commit `5f69317`): QT-10a e, Bảng 3.7, UC 4.5 M1b và kiểm thêm 5. Trong các case này: QT2 và QT3 là hai quản trị viên khác của Mindra, có ô Xóa của FIN-01; "bị khóa khẩn" là GĐ đã bấm Khóa khẩn và nhập lại mật khẩu. Cuối ô thao tác ghi "Kiểm:" bằng test e2e của backend, test frontend hay trên app thật. Các case cũ của file chưa có bảng coverage.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | API chi tiết người dùng; API mở khóa; API khóa khẩn và khóa tay; việc 00:00 tự khóa; migration; trang chi tiết | 6/6 | H27, R18, H28, E15, E13 |
| Bảng quyết định | Trang chi tiết của tài khoản Đã khóa: người xem có quyền mở khóa hay không × lần khóa là khóa khẩn hay không → nút Mở khóa, chữ xám | 4/4 cột | H28 (và H13 cũ), H27, E10, R14 cũ |
| Bảng quyết định | API mở khóa: Đã khóa × bị khóa khẩn × chủ tài khoản đã nghỉ việc | 5/5 cột | R11 cũ (không khóa; đã nghỉ việc), H28, R18, R19 |
| Trạng thái × thao tác | Tài khoản bị khóa khẩn × mười thao tác: mở khóa, cấp lại mật khẩu tạm, khóa tay, khóa khẩn, gỡ khóa tạm, lệnh cài đặt gửi lại mật khẩu tạm (sáu ô cấm); đổi email, gỡ vai trò, tự khóa khi nghỉ việc, làm việc lại (bốn ô cho phép, giữ dấu khóa khẩn) | 4/4 cho phép, 6/6 ô cấm | E19; R18, R20 |
| Trạng thái × thao tác | Dấu khóa khẩn: đặt khi khóa khẩn; không đặt khi khóa tay và khi tự khóa; chuỗi mở khóa rồi khóa khẩn | 3/3 chuyển, 1 chuỗi | H27, H28, E15, E11 |
| Đồng thời | Mở khóa và khóa khẩn tới cùng lúc trên một tài khoản | 1/1 | E12 |
| Dữ liệu cũ | Migration với năm lịch sử khóa; câu lệnh của bản backend trước chạy trên cơ sở dữ liệu mới; dấu sót lại sau khi quay lui | 5/5 lịch sử, 3/3 | E13, E14, E15, E16 |
| Phân quyền | Người gọi API mở khóa tài khoản bị khóa khẩn: có ô Xóa; không có ô Xóa; chính người bị khóa bằng phiên cũ | 3/3 | R18, R21 |
| Chữ hiện ra | Chữ xám M1b bản tiếng Việt, tiếng Anh; ba cỡ màn hình (máy tính, máy tính bảng, điện thoại) | 2/2, 3/3 | H27, H29, E17 |
| Chuyển trang (bài học L-004) | Back sau thao tác khóa khẩn; Back về trang còn trong bộ nhớ đệm; trang mở sẵn từ trước lúc khóa khẩn | 3/3 | H30, E18, E11 |
| Nhánh của biểu đồ | Biểu đồ 6, khối Mở khóa: nhánh mới "tài khoản bị khóa khẩn (M1b)" | 1/1 | H27 |
| Không có | Trường nhập mới; mốc thời gian mới; thay đổi ở danh sách Người dùng; phụ thuộc bên ngoài mới trên đường ghi (lời từ chối không gửi thư) | — | — |
| Ngoài phạm vi | Lệnh quản trị mở khóa theo văn bản (US-15); Tổng giám đốc không có ô Xem FIN-01 mở danh sách Người dùng; các khác biệt khác của bản BA ngày 2026-12-25 | — | Story |
| Câu hỏi mở | Không có: hai điểm đặc tả không nói thẳng đã chốt ở mục 4 và 5 của story | — | Story |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | 4.4 Chính | QT mở menu Người dùng ở Mindra | Danh sách xếp theo họ tên A đến Z, 50 dòng một trang, có các cột của Bảng 3.8; QC hiện phòng ban Bộ phận QC, vai trò Quản lý và Người lập phiếu, trạng thái Đang hoạt động | PASS |
| H02 | Bảng 3.8 | QT gõ `thanh` vào ô tìm (hai người có tên "Thành" và "Thanh"); rồi tìm theo một phần email; rồi lọc theo phòng ban, vai trò, trạng thái | Tìm ra cả hai người, không phân biệt dấu và chữ hoa; email khớp một phần; mỗi bộ lọc thu hẹp đúng; không khớp thì hiện dòng "Không có dòng nào khớp điều kiện tìm, lọc" | PASS |
| H03 | Bảng 3.8 | Có người chỉ có vai trò ở Hoàn Long, có tài khoản chưa có vai trò nào; QT xem danh sách ở Mindra rồi chuyển sang Hoàn Long | Ở Mindra không thấy người chỉ có vai trò ở Hoàn Long, có thấy tài khoản chưa có vai trò; người có vai trò ở cả hai nơi hiện ở cả hai với cùng email (kiểm thêm 1) | PASS |
| H04 | Thêm, Chính | QT bấm Thêm người dùng, nhập email, họ tên, số điện thoại, bấm Lưu | Tài khoản Đang hoạt động, phải đổi mật khẩu, không có pháp nhân mặc định; người mới nhận email mật khẩu tạm hạn 24 giờ; TGĐ nhận thông báo "tạo tài khoản"; có dòng nhật ký không chứa mật khẩu; màn hình hiện câu báo bước 5 với đúng email và giờ hết hạn; biểu mẫu không có ô phòng ban, ô công ty | PASS |
| H05 | Biểu đồ 5 | Người mới ở H04 đăng nhập bằng mật khẩu tạm trong email | Đăng nhập được và bị đưa về trang đổi mật khẩu | PASS |
| H06 | Sửa | QT mở chi tiết QC, bấm Sửa, đổi họ tên, số điện thoại, pháp nhân mặc định, bấm Lưu | Lưu được, câu báo "Sửa người dùng" của Bảng 3.6, có dòng nhật ký trước và sau; phiên của QC không bị kết thúc | PASS |
| H07 | Sửa, đổi email | QC có hai phiên đang mở và đang khóa tạm ở một IP; QT đổi email của QC, nhập lại mật khẩu của mình | Email mới đăng nhập được, email cũ thì không; hai phiên của QC kết thúc; khóa tạm và số lần sai của cả email cũ và mới bị xóa; cả hai địa chỉ nhận email "email đăng nhập đã đổi"; có dòng lịch sử email và dòng nhật ký; câu báo "có đổi email" của Bảng 3.6 | PASS |
| H08 | QT-04 e | Người mới còn mật khẩu tạm chưa hết hạn; QT đổi email của người đó | Mật khẩu tạm cũ không dùng được; địa chỉ mới nhận mật khẩu tạm mới hạn 24 giờ | PASS |
| H09 | Bảng 3.3a | QT đổi email của NS (Nhân sự ở cả hai pháp nhân) | TGĐ và GĐ mỗi người nhận đúng một thông báo kiểm soát "đổi email"; NS không nhận thông báo kiểm soát | PASS |
| H10 | Cấp lại | QC có một phiên đang mở và đang khóa tạm; QT bấm Cấp mật khẩu tạm, xác nhận, nhập lại mật khẩu | QC nhận mật khẩu tạm mới, mật khẩu cũ không dùng được, phải đổi mật khẩu; phiên của QC kết thúc; khóa tạm được gỡ; có dòng nhật ký; hiện câu báo bước 3 của luồng cấp lại | PASS |
| H11 | Bảng 3.3a | QT cấp lại mật khẩu tạm cho NS; rồi cho TGĐ | Lần đầu TGĐ và GĐ mỗi người một tin; lần sau chỉ GĐ nhận (việc về Tổng giám đốc thì Tổng giám đốc kia nhận) | PASS |
| H12 | Khóa, Chính | QC có hai phiên đang mở và đang khóa tạm; QT bấm Khóa tài khoản rồi bấm Khóa | Hộp xác nhận nêu 2 phiên sẽ kết thúc; sau khi khóa: trạng thái Đã khóa, hai phiên bị từ chối, QC đăng nhập bằng mật khẩu đúng bị báo tài khoản đã khóa, khóa tạm bị xóa, QC nhận email "tài khoản đã khóa", có dòng nhật ký, câu báo bước 5 nêu 2 phiên | PASS |
| H13 | Khóa, bước 6 | Sau H12, QT mở lại trang chi tiết QC | Vẫn hiện vai trò của QC và dòng phòng ban; có nút Mở khóa, không có nút Khóa tài khoản, Cấp mật khẩu tạm (1c, C1a) | PASS |
| H14 | 5a | QC là trưởng phòng Bộ phận QC của Mindra; QT khóa QC | Vẫn khóa; câu báo có thêm dòng "đang là trưởng phòng" kèm liên kết tới phòng ban | PASS |
| H15 | 5a, kiểm thêm 2 | Kế toán trưởng đang đứng tên kế toán trưởng của cả hai pháp nhân; QT khóa | Vẫn khóa; câu báo nêu cả hai pháp nhân kèm hai liên kết; TGĐ nhận thông báo kiểm soát "khóa tài khoản" | PASS |
| H16 | Mở khóa | QT mở khóa QC đã bị khóa, xác nhận và nhập lại mật khẩu | Về Đang hoạt động; QC nhận mật khẩu tạm mới, mật khẩu trước khi khóa không dùng được; vai trò của QC còn nguyên; có dòng nhật ký; câu báo "Mở khóa" của Bảng 3.6 | PASS |
| H17 | Gỡ khóa tạm | QC đang khóa tạm ở hai IP; QT bấm Gỡ khóa tạm | Danh sách và trang chi tiết đang hiện Tạm khóa chuyển về Đang hoạt động; QC đăng nhập được ngay từ cả hai IP bằng mật khẩu đang có; có dòng nhật ký; câu báo của Bảng 3.6 | PASS |
| H18 | Khóa khẩn | GĐ (không có ô quyền Xóa) mở Người dùng, vào trang của QT, bấm Khóa khẩn, nhập lại mật khẩu | Hộp xác nhận nêu số phiên và, vì QT là quản trị viên duy nhất, vế "sau khi khóa cần ký văn bản"; QT bị khóa và mọi phiên kết thúc; QT nhận email "bị Tổng giám đốc khóa khẩn"; TGĐ và GĐ của mọi pháp nhân nhận thông báo có câu "không còn quản trị viên đang hoạt động"; nhật ký ghi hành động khóa khẩn; câu báo của Bảng 3.6 | PASS |
| H19 | QT-10a f | TGĐ chỉ giữ vai trò Tổng giám đốc ở Hoàn Long, đang làm việc ở Hoàn Long | Danh sách có thêm quản trị viên chỉ giữ vai trò Quản trị ở Mindra; trang chi tiết mở được ở dạng chỉ xem, chỉ có nút Khóa khẩn | PASS |
| H20 | Kiểm thêm 3 của 4.5 | Công ty X đang ngừng hoạt động; một người chỉ có vai trò ở X; QT (quản trị viên ở X) đang làm việc ở X khóa rồi mở khóa người đó | Cả hai việc làm được | PASS |
| H21 | 4.12 lối vào chung | Người có quyền Xem FIN-01 bấm "Hệ thống" trên menu; người không có quyền Xem ở phân hệ nào của trang bấm "Hệ thống" | Trang "Hệ thống tổng quan" hiện ô Người dùng dẫn tới danh sách; mỗi ô chỉ hiện khi có quyền Xem ở phân hệ đó; trang không có dữ liệu riêng. Từ TASK-1383 (fin-01 US-16): người không có quyền Xem ở phân hệ nào của trang thì về Trang chủ kèm hộp không có quyền. | PASS |
| E01 | QT-11a | Mindra có đúng hai quản trị viên A và B; hai yêu cầu khóa A và khóa B gửi cùng lúc | Đúng một yêu cầu thành công; Mindra còn một quản trị viên đang hoạt động | PASS |
| E02 | QT-01 | Hai yêu cầu tạo tài khoản cùng một email gửi cùng lúc | Đúng một tài khoản được tạo, đúng một email mật khẩu tạm được gửi | PASS |
| E03 | Kiểm thêm 4 của 4.4 | Hai quản trị viên cùng mở trang sửa QC; người thứ nhất lưu trước, người thứ hai bấm Lưu | Người thứ hai nhận "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang"; không lưu gì của người thứ hai | PASS |
| E04 | QT-01 | Tạo tài khoản với email viết hoa và có dấu cách hai đầu, trùng một email đã có sau khi chuẩn hóa | Bị từ chối như 3c | PASS |
| E05 | Bảng 4.4 | Tạo tài khoản với email dài đúng 254 ký tự, họ tên đúng 200 ký tự, số điện thoại đúng 30 ký tự | Tạo được | PASS |
| E06 | Bảng 3.7 | QT đổi email của một tài khoản Đã khóa, sau đó mở khóa | Đổi được, không gửi mật khẩu tạm lúc đổi; mở khóa thì mật khẩu tạm tới địa chỉ mới | PASS |
| E07 | FIN-04 QT-41 | Máy chủ thư từ chối email mật khẩu tạm khi tạo tài khoản | Tài khoản vẫn được tạo; hệ thống không tự gửi lại; dòng thông báo ghi Gửi lỗi kèm lý do và nội dung lưu chỉ là "Đã gửi mật khẩu tạm"; màn hình báo email chưa gửi được; quản trị viên bấm Cấp mật khẩu tạm thì người dùng nhận một mật khẩu tạm mới và có một dòng thông báo mới | BYPASS |
| E08 | QT-11 c | Quản trị viên cuối cùng của công ty X đang ngừng hoạt động (còn là quản trị viên ở công ty khác cùng người khác) bị khóa | Khóa được: pháp nhân ngừng hoạt động không bị kiểm người cuối cùng | PASS |
| R01 | 3a | Bỏ trống email và họ tên rồi Lưu | Hai ô tô đỏ, hiện câu báo 3a với tên trường thiếu; không tạo | PASS |
| R02 | 3b, 3d | Email sai định dạng; email 255 ký tự; số điện thoại có chữ; số điện thoại 31 ký tự; nhập sai cả email lẫn số điện thoại | Câu báo 3b, 3d; khi sai cả hai thì cả hai câu hiện cùng một lần; không tạo | PASS |
| R03 | 3c | Email trùng tài khoản Đang hoạt động; trùng tài khoản Đã khóa | Câu báo 3c kèm liên kết mở tài khoản đó; không tạo, không gửi email | PASS |
| R04 | 3e | QT mở sửa Kế toán trưởng, Kế toán, TGĐ; rồi gọi thẳng máy chủ để đổi email của họ | Ô Email chỉ xem kèm câu báo 3e; máy chủ từ chối; email không đổi | PASS |
| R05 | QT-03b | Đổi email của người khác, cấp lại mật khẩu tạm, mở khóa, khóa khẩn mà không gửi hoặc gửi sai mật khẩu xác nhận | Cả bốn bị từ chối, không có gì thay đổi; lần sai được đếm như đăng nhập sai | PASS |
| R06 | C1a, C1c | Gọi thẳng máy chủ để cấp lại mật khẩu tạm cho tài khoản Đã khóa và cho chính mình | Cả hai bị từ chối; trên màn hình không có nút | PASS |
| R07 | 1a | QT mở trang của chính mình; gọi thẳng máy chủ để tự khóa | Không có nút Khóa tài khoản; máy chủ từ chối | PASS |
| R08 | 2a | QC là quản trị viên đang hoạt động duy nhất của Mindra; QT (chỉ là quản trị viên ở Hoàn Long, có quyền ở Mindra) bấm Khóa tài khoản | Câu báo 2a nêu tên pháp nhân; không khóa, phiên của QC giữ nguyên | PASS |
| R09 | 2b | Khóa người giữ vai trò Tổng giám đốc đang hoạt động duy nhất của Mindra | Câu báo 2b; không khóa | PASS |
| R10 | 1b, QT-09 | Mở trang chi tiết; gọi `DELETE /users/:id` | Không có nút xóa, có dòng chữ xám của 1b; máy chủ không có đường xóa | PASS |
| R11 | M1a | Chủ tài khoản Đã khóa có mọi hồ sơ nhân viên Đã nghỉ việc; QT mở khóa | Câu báo M1a; tài khoản vẫn Đã khóa, không gửi mật khẩu tạm | PASS |
| R12 | M1b | QT bị khóa khẩn; một quản trị viên khác mở khóa; QT (bằng phiên cũ, nếu còn) tự mở khóa mình | Quản trị viên khác mở được; phiên của QT đã kết thúc nên không tự mở được | BYPASS |
| R13 | K1a | Người không giữ vai trò Tổng giám đốc gọi khóa khẩn; TGĐ gọi khóa khẩn một người không giữ vai trò Quản trị; TGĐ đã nghỉ việc gọi khóa khẩn | Cả ba bị từ chối; trên màn hình không có nút Khóa khẩn | PASS |
| R14 | QT-31.3, kiểm thêm 2 | TGĐ chỉ có quyền Xem trên FIN-01 mở danh sách và trang chi tiết QC; gọi thẳng máy chủ thêm, sửa, cấp lại, khóa, mở khóa, gỡ khóa tạm | Chỉ xem được, không có nút nào; mọi lời gọi bị từ chối và có dòng nhật ký Bị từ chối | PASS |
| R15 | QT-33 | Người không có quyền Xem trên FIN-01 mở menu Người dùng và gọi danh sách | Menu không có mục Người dùng; máy chủ từ chối | PASS |
| R16 | QT-08 | Sửa pháp nhân mặc định của QC thành pháp nhân QC không có vai trò | Bị từ chối, không lưu | PASS |
| R17 | QT-46.7 | QT cấp lại mật khẩu tạm cho GĐ khi TGĐ đã bị khóa | Thông báo kiểm soát không gửi cho người bị tác động và không gửi cho người không còn đang hoạt động | PASS |
| H22 | 4.4 cấp lại | v2.39. Bấm Cấp mật khẩu tạm ở trang chi tiết của Trưởng bộ phận QC | Hộp hỏi đúng câu v2.39, nêu họ tên và email của người đó | PASS |
| H23 | 4.5 M1 | v2.39. Bấm Mở khóa trên tài khoản Đã khóa | Hộp hỏi đúng câu v2.39, nêu họ tên và email | PASS |
| H24 | 4.5 G1 | v2.39. Bấm Gỡ khóa tạm trên tài khoản Tạm khóa | Gỡ ngay, không có hộp hỏi | PASS |
| H25 | 4.5 K2 | v2.39. Khóa khẩn từ trang chi tiết | Trang chi tiết giữ nguyên, nhãn Đã khóa, nút Khóa khẩn không còn | PASS |
| H26 | Bảng 4.4 dòng 4 | v2.39. Mở hộp Thêm người dùng và trang chi tiết của người chưa có pháp nhân mặc định | Ô Pháp nhân mặc định trống, chữ gợi ý nói hệ thống tự điền ở lần gán vai trò đầu tiên | PASS |
| E09 | QT-05 b | v2.39. LOGIN_MAX_ATTEMPTS là 3, tài khoản bị khóa tạm, mở trang chi tiết | Câu khóa tạm nêu "3 lần", lấy từ số lần sai của cặp đó | PASS |
| H27 | Bảng 4.4 dòng 4 | TASK-1369. QC đang có pháp nhân mặc định là Mindra; QT mở Sửa người dùng của QC, mở ô Pháp nhân mặc định, chọn lựa chọn trống rồi bấm Lưu. Kiểm: test frontend, test e2e, app thật | Lựa chọn trống, chữ "Chọn pháp nhân", đứng đầu danh sách, sau đó là các pháp nhân đang hoạt động QC có vai trò; được lưu, pháp nhân mặc định của QC thành trống; có dòng nhật ký ghi trước là Mindra, sau là trống | PASS |
| H28 | QT-08 c | TASK-1369. Người chưa giữ vai trò nào, chưa có pháp nhân mặc định; QT gán vai trò Người lập phiếu tại Hoàn Long, sau đó người đó mở Hồ sơ của tôi. Kiểm: test e2e, app thật | Pháp nhân mặc định thành Hoàn Long ở trang chi tiết và ở Hồ sơ của tôi; có dòng nhật ký Sửa người dùng ghi trước là trống, sau là Hoàn Long | PASS |
| E10 | QT-08 c | TASK-1369. Người từng có pháp nhân mặc định Hoàn Long, bị gỡ hết vai trò, nay được gán ở Mindra. Kiểm: test e2e | Pháp nhân mặc định thành Mindra, nhật ký ghi trước và sau | PASS |
| E11 | QT-08 c, Bảng 4.4 dòng 4 | TASK-1369. Người đang giữ vai trò và để trống pháp nhân mặc định được gán thêm vai trò ở pháp nhân khác. Kiểm: test e2e | Ô vẫn trống, không có dòng nhật ký | PASS |
| E12 | QT-08 c | TASK-1369. Hai lần gán đầu tiên ở hai pháp nhân gửi cùng lúc. Kiểm: test e2e | Cả hai vai trò được gán; pháp nhân mặc định chỉ được điền một lần, một dòng nhật ký | PASS |
| R18 | QT-08 c | TASK-1369. Lần gán đầu tiên bị từ chối (vai trò Tổng giám đốc). Kiểm: test e2e | Pháp nhân mặc định không đổi | PASS |
| H27 | TASK-1360. M1b, kiểm thêm 5 | Mindra có hai quản trị viên QT và QT2; GĐ khóa khẩn QT; QT2 mở trang chi tiết của QT. Kiểm: e2e, frontend, app thật | Nhãn Đã khóa; không có nút Mở khóa, Khóa tài khoản, Cấp mật khẩu tạm; ở chỗ của nút Mở khóa hiện chữ xám đúng từng chữ câu M1b; nút Sửa vẫn như mọi tài khoản Đã khóa | PASS |
| H28 | TASK-1360. Bảng 3.7 | QT2 khóa bằng tay quản trị viên QT3, mở trang chi tiết của QT3, bấm Mở khóa và nhập lại mật khẩu. Kiểm: e2e, frontend, app thật | Trang có nút Mở khóa, không có chữ xám M1b; mở được như H16: QT3 về Đang hoạt động và nhận đúng một email mật khẩu tạm | PASS |
| H29 | TASK-1360. M1b, tiếng Anh | Như H27, giao diện tiếng Anh. Kiểm: frontend, `i18n:check`, app thật | Chữ xám hiện bằng bản tiếng Anh của câu M1b; hai tệp locale có cùng khóa | PASS |
| H30 | TASK-1360. L-004, K2 | GĐ khóa khẩn QT từ trang chi tiết, bấm sang danh sách Người dùng, rồi bấm Back của trình duyệt. Kiểm: frontend, app thật | Trang chi tiết hiện lại theo dữ liệu mới của máy chủ: nhãn Đã khóa, không có nút Khóa khẩn; không hiện lại các nút của lúc trước khi khóa | PASS |
| E10 | TASK-1360. M1b, người xem không có quyền mở khóa | QT bị khóa khẩn; lần lượt mở trang chi tiết của QT: GĐ vừa khóa khẩn (không có ô Xóa); TGĐ chỉ có quyền Xem FIN-01; người có ô Xóa nhưng QT nằm ngoài phạm vi quản trị của pháp nhân đang làm việc. Kiểm: e2e, unit của `computeUserActions`, app thật | Cả ba thấy nhãn Đã khóa, không có nút Mở khóa và không có chữ xám M1b | PASS |
| E11 | TASK-1360. Trang mở từ trước lúc khóa khẩn | QT3 đang bị khóa bằng tay; QT2 mở trang chi tiết của QT3 (có nút Mở khóa) và để nguyên; ở phiên khác QT mở khóa QT3 rồi GĐ khóa khẩn QT3; QT2 bấm Mở khóa trên trang cũ và nhập đúng mật khẩu. Kiểm: frontend, app thật | Máy chủ từ chối bằng mã lỗi của khóa khẩn; hộp hỏi mật khẩu đóng; hiện câu "tài khoản đã thay đổi" đang có của trang; trang tải lại, nút Mở khóa mất, chữ xám M1b hiện; QT3 vẫn Đã khóa; không có email mật khẩu tạm nào ngoài email của lần mở khóa hợp lệ trước đó | PASS |
| E12 | TASK-1360. QT-10a e, đồng thời | Quản trị viên QT3 đang bị khóa bằng tay; gửi cùng lúc hai lệnh mở khóa (của QT và QT2) và một lệnh khóa khẩn (của GĐ); lặp nhiều vòng trên tài khoản mới. Kiểm: e2e | Mỗi vòng: nhiều nhất một lệnh mở khóa thành công và số email mật khẩu tạm đúng bằng số đó; nếu lệnh khóa khẩn thành công thì tài khoản kết thúc ở Đã khóa, bị khóa khẩn, và lệnh mở khóa gửi tiếp sau bị từ chối; không vòng nào khóa khẩn thành công mà tài khoản kết thúc ở Đang hoạt động | PASS |
| E13 | TASK-1360. Dữ liệu cũ | Cơ sở dữ liệu ở bản ngay trước migration có năm tài khoản: A bị khóa khẩn, vẫn Đã khóa; B bị khóa khẩn rồi được quản trị viên khác mở; C bị khóa khẩn, được mở, rồi bị khóa bằng tay; D chỉ bị khóa bằng tay; E tự khóa khi nghỉ việc. Chạy migration. Kiểm: e2e trên cơ sở dữ liệu riêng | Chỉ A mang dấu khóa khẩn; thời điểm sửa gần nhất (`updatedAt`) của cả năm không đổi; bảng nhật ký không thêm, không đổi dòng nào; sau đó mở khóa A bị từ chối như R18, mở khóa C và D được | PASS |
| E14 | TASK-1360. Bản backend trước chạy tiếp | Sau migration, chạy các câu lệnh ghi bảng người dùng theo đúng dạng của bản backend trước (không nhắc tới cột mới): thêm tài khoản, khóa bằng tay, mở khóa. Kiểm: e2e trên cơ sở dữ liệu riêng | Cả ba chạy được; tài khoản mới và tài khoản vừa khóa không mang dấu khóa khẩn | PASS |
| E15 | TASK-1360. Dấu sót lại | Tài khoản Đang hoạt động còn mang dấu khóa khẩn (bản backend trước đã mở khóa trong lúc quay lui); QT2 khóa bằng tay rồi mở khóa. Lặp lại với tài khoản thứ hai: hết ngày nghỉ việc hệ thống tự khóa, Nhân sự ghi nhận làm việc lại, QT2 mở khóa. Kiểm: e2e | Trang chi tiết của tài khoản Đang hoạt động không có chữ xám; lần khóa mới ghi lại dấu là không khóa khẩn; cả hai tài khoản có nút Mở khóa và mở được | PASS |
| E16 | TASK-1360. Sau khi quay lui | Có tài khoản bị bản backend trước khóa khẩn (không có dấu) và tài khoản bị khóa bằng tay còn dấu sót; chạy câu lệnh tính lại dấu khóa khẩn ghi ở `docs/operations.md`. Kiểm: e2e | Tài khoản thứ nhất mang dấu và không mở được trên màn hình; tài khoản thứ hai mất dấu và mở được; chạy lần hai không đổi gì thêm | PASS |
| E17 | TASK-1360. M1b, màn hình hẹp | Như H27, ở chiều rộng máy tính bảng và điện thoại. Kiểm: frontend, app thật | Chữ xám hiện ngay trên trang, không nằm trong menu "…"; menu "…" không có mục Mở khóa; chữ tự xuống dòng, không tràn khỏi khung | PASS |
| E18 | TASK-1360. L-004, trang còn trong bộ nhớ đệm | QT2 mở trang chi tiết của QT3 đang bị khóa bằng tay (có nút Mở khóa) rồi sang danh sách; trong vòng một phút QT mở khóa QT3 và GĐ khóa khẩn QT3; QT2 bấm Back. Kiểm: frontend, app thật | Trang chi tiết đọc lại từ máy chủ khi hiện lại: không có nút Mở khóa, có chữ xám M1b | PASS |
| E19 | TASK-1360. Bảng 3.7, các việc vẫn làm được | QT bị khóa khẩn; lần lượt: QT2 đổi email của QT; QT2 gỡ vai trò Quản trị của QT; Nhân sự ghi ngày nghỉ việc của QT và việc 00:00 chạy; Nhân sự ghi nhận làm việc lại. Kiểm: e2e | Bốn việc đều làm được như với mọi tài khoản Đã khóa; sau mỗi việc QT vẫn Đã khóa và vẫn bị khóa khẩn (QT2 vẫn thấy chữ xám, gọi mở khóa vẫn bị từ chối như R18); không có mật khẩu tạm nào được gửi; việc 00:00 không gửi email khóa lần hai | PASS |
| R18 | TASK-1360. QT-10a e, kiểm thêm 5 | QT bị khóa khẩn; QT2 gọi thẳng `POST /users/:id/unlock` với mật khẩu xác nhận đúng. Kiểm: e2e | Từ chối 409 với mã lỗi mới của khóa khẩn; QT vẫn Đã khóa, vẫn bị khóa khẩn, thời điểm khóa, người khóa và mật khẩu không đổi; khóa tạm và số lần sai của QT không bị xóa; không có email mật khẩu tạm, không có thông báo kiểm soát, bảng tin gửi đi không thêm dòng; nhật ký không thêm dòng nào, kể cả dòng Bị từ chối; QT đăng nhập vẫn bị báo tài khoản đã khóa | PASS |
| R19 | TASK-1360. M1a cùng M1b | QT bị khóa khẩn và mọi hồ sơ nhân viên của QT đều Đã nghỉ việc; QT2 mở trang chi tiết rồi gọi thẳng API mở khóa. Kiểm: e2e, frontend | Trang không có nút Mở khóa, hiện chữ xám M1b, không mở được hộp có câu M1a; API từ chối bằng mã lỗi của khóa khẩn; không có gì thay đổi | PASS |
| R20 | TASK-1360. Bảng 3.7, ô cấm | QT bị khóa khẩn; gọi thẳng API cấp lại mật khẩu tạm, khóa bằng tay, khóa khẩn lần nữa, gỡ khóa tạm; chạy lệnh cài đặt gửi lại mật khẩu tạm cho QT. Kiểm: e2e | Cả năm bị từ chối như với mọi tài khoản Đã khóa; QT vẫn Đã khóa và vẫn bị khóa khẩn; không gửi mật khẩu tạm hay tin nào | PASS |
| R21 | TASK-1360. QT-31.3, phiên cũ | QT bị khóa khẩn; TGĐ chỉ có quyền Xem gọi API mở khóa QT; QT dùng phiên mở từ trước khi bị khóa gọi API mở khóa chính mình. Kiểm: e2e | TGĐ bị từ chối vì thiếu quyền, có dòng nhật ký Bị từ chối; phiên của QT đã kết thúc nên bị từ chối 401; QT vẫn Đã khóa | PASS |

## Ghi chú kết quả

Lần chạy 2026-12-25 cho TASK-1360: 18 case mới, 18 PASS, 0 FAIL. Ứng dụng thật chạy bằng Chrome tại `http://localhost:3000`, dữ liệu của lệnh cài đặt mẫu; Trưởng bộ phận chiến lược và Trưởng bộ phận QC được thêm vai trò Quản trị ở Mindra.

- Chạy trên ứng dụng thật: H27 đến H30, E10, E11, E17, E18, R18.
- Chỉ chạy bằng test e2e với cơ sở dữ liệu thật, đúng như cột "Kiểm": E12 đến E16, E19, R19 đến R21.
- E10: trên ứng dụng thật đã xem bằng Giám đốc Mindra và Tổng giám đốc Hoàn Long. Trường hợp thứ ba (có ô Xóa nhưng tài khoản ngoài phạm vi quản trị) chỉ kiểm bằng e2e và unit test.
- E11: ảnh `E11-buoc-1` chụp trước khi hộp hỏi mật khẩu đổi chữ (TASK-1376, ngày 2026-12-26). Hộp nay có nhãn "Mật khẩu hiện tại" và nút "Xác nhận"; kết quả của case không đổi, test frontend đã theo chữ mới.
- E14: bản backend trước được mô phỏng bằng câu lệnh SQL cùng dạng, không chạy bản build cũ.

| Case | Ảnh |
| --- | --- |
| H27 | `artifacts/H27-buoc-1-chu-xam-khoa-khan.png` |
| H28 | `artifacts/H28-buoc-1-khoa-thuong-co-nut-mo-khoa.png`, `artifacts/H28-buoc-2-da-mo-khoa.png` |
| H29 | `artifacts/H29-buoc-1-tieng-anh.png` |
| H30 | `artifacts/H30-buoc-3-back-sau-khoa-khan.png` |
| E10 | `artifacts/E10-buoc-1-giam-doc-khong-co-chu-xam.png`, `artifacts/E10-buoc-2-tong-giam-doc-chi-xem.png` |
| E11 | `artifacts/E11-buoc-1-trang-cu-con-nut.png`, `artifacts/E11-buoc-2-bi-tu-choi-va-tai-lai.png` |
| E17 | `artifacts/E17-kich-thuoc-may-tinh-bang.png`, `artifacts/E17-kich-thuoc-dien-thoai.png` |
| E18 | `artifacts/E18-buoc-2-back-khong-con-nut-mo-khoa.png` |

Lần chạy 2026-12-10 trên cơ sở dữ liệu `finny_release`, dữ liệu riêng của lần chạy (tài khoản `us06.*@mindra.vn`, bốn công ty phụ U6A, U6B, U6X, U6Y). 45 PASS, 0 FAIL, 1 BYPASS.

- R12: BYPASS từ 2026-12-25 (TASK-1360). Bản BA ngày 2026-12-25 đổi QT-10a e và M1b: tài khoản bị khóa khẩn không mở được trên màn hình, kể cả bởi quản trị viên khác, nên vế "quản trị viên khác mở được" không còn đúng. Thay bằng H27, R18 (quản trị viên khác không mở được) và R21 (người bị khóa không tự mở được bằng phiên cũ). Test e2e `R12` trong `finny_be/test/user-locks.e2e-spec.ts` đã đổi theo thành R18, R21.
- E07: BYPASS. Máy nhận thư của môi trường kiểm nhận mọi thư, không có cách làm một lần gửi thất bại mà không sửa code hay dừng dịch vụ. Phần "gửi lỗi" (dòng thông báo Gửi lỗi kèm lý do, không tự gửi lại, câu báo chưa gửi được email) chỉ được kiểm bằng unit test và e2e test, chưa kiểm trên hệ thống thật. Phần "Cấp mật khẩu tạm sinh mật khẩu mới và một dòng thông báo mới" đã thấy ở H10.

Phần chưa làm theo quyết định của story, không tính vào kết quả:

- H04: không có nút "Gán vai trò" sau khi tạo; câu báo bước 5 hiện trên trang chi tiết của tài khoản mới, không phải hộp thoại.
- H14, H15: các dòng "đang đứng tên" (5a) chưa có liên kết tới phòng ban, pháp nhân. Câu "Đã báo bộ phận Nhân sự" hiện ra dù chưa có tin nào gửi cho Nhân sự.
- H13: trang chi tiết không có khối hồ sơ nhân viên; dòng đã sửa theo quyết định của chủ dự án ngày 2026-12-10.
- H21: trang Hệ thống tổng quan chỉ có ô Người dùng. Người không có quyền Xem thì menu không có mục "Hệ thống" để bấm; mở thẳng `/system` hiện "Bạn không có quyền xem trang này".
- Thông báo kiểm soát chỉ gửi email.

Cách chạy khác với chữ của case:

- H06: QC được thêm vai trò Người lập phiếu ở Hoàn Long để có pháp nhân thứ hai mà đổi pháp nhân mặc định.
- H18: quản trị viên Minh là quản trị viên duy nhất của Hoàn Long (Mindra còn quản trị viên khác), nên hộp xác nhận và thông báo nêu Hoàn Long.
- R12 chạy ngay sau H18 vì cần tài khoản vừa bị khóa khẩn.
- E01 chạy trên công ty phụ U6A có đúng hai quản trị viên (Mindra còn quản trị viên của các story trước); R08 dùng quản trị viên duy nhất của công ty phụ U6B, người này có vai trò ở Mindra.
- R17: Tổng giám đốc Hoàn Long được đặt Đã khóa thẳng trong cơ sở dữ liệu (khóa tay bị 2b chặn), xong case thì đặt lại Đang hoạt động.

Điểm lạ gặp trên đường, không làm FAIL case nào:

- Hộp xác nhận khóa luôn ghi "N phiên đang mở sẽ bị kết thúc và khóa tạm được gỡ", kể cả khi tài khoản có 0 phiên và không bị khóa tạm; wireframe của UC 4.5 chỉ ghi "2 phiên đang mở sẽ bị kết thúc. Chủ tài khoản sẽ nhận email báo việc khóa" (H12, H15, H20, E08).
- Email dài 254 ký tự không xuống dòng ở trang chi tiết và trong câu báo, tràn ra ngoài mép phải (ảnh `artifacts/E05-limits.png`).
- Dòng nhật ký của các việc trên tài khoản (tạo, sửa, khóa, mở khóa, khóa khẩn) có `companyId` trống; chỉ dòng Bị từ chối do thiếu quyền có pháp nhân.
- Dòng nhật ký của cấp lại mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm đều mang hành động `UPDATE`; chỉ khóa khẩn có hành động riêng `EMERGENCY_LOCK`.
- R08, R09 trên màn hình: bấm "Khóa tài khoản" hiện ngay câu 2a, 2b mà không gọi máy chủ, nên không có dòng nhật ký Bị từ chối; gọi thẳng máy chủ thì bị từ chối `LAST_HOLDER`.
- R13: Tổng giám đốc đã nghỉ việc vẫn đăng nhập được (tài khoản chưa bị khóa), phiên không có pháp nhân làm việc; khóa khẩn bị từ chối đúng như mong đợi.

## Ảnh chụp

- H27: `artifacts/H27-buoc-1-lua-chon-trong.png`, lựa chọn trống đứng đầu danh sách; `artifacts/H27-buoc-2-da-luu.png`, lưu để trống được.
- H28: `artifacts/H28-buoc-1-tu-dien-khi-gan-lan-dau.png`, gán xong thì trang chi tiết hiện pháp nhân mặc định Hoàn Long.
