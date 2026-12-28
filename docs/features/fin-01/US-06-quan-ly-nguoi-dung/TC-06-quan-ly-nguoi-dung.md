Last run: 2026-12-27 (H27; H28, E10 đến E12, R18 chạy ngày 2026-12-26; các case cũ giữ kết quả ngày 2026-12-10)
Last synced: 2026-12-26

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md, uc-4-05-khoa-va-mo-khoa-nguoi-dung.md, sequences.md biểu đồ 5, 6, 12 -->

Dữ liệu chung: dữ liệu của script cài đặt (Hoàn Long, Mindra, tám tài khoản). QT là quản trị viên của cả hai pháp nhân, đang làm việc ở Mindra. QC là Trưởng bộ phận QC (Quản lý, Người lập phiếu ở Mindra, trưởng phòng Bộ phận QC). NS là trưởng bộ phận nhân sự (vai trò Nhân sự ở cả hai pháp nhân). TGĐ là Tổng giám đốc Hoàn Long, GĐ là Giám đốc Mindra.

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
| R12 | M1b | QT bị khóa khẩn; một quản trị viên khác mở khóa; QT (bằng phiên cũ, nếu còn) tự mở khóa mình | Quản trị viên khác mở được; phiên của QT đã kết thúc nên không tự mở được | PASS |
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

## Ghi chú kết quả

Lần chạy 2026-12-10 trên cơ sở dữ liệu `finny_release`, dữ liệu riêng của lần chạy (tài khoản `us06.*@mindra.vn`, bốn công ty phụ U6A, U6B, U6X, U6Y). 45 PASS, 0 FAIL, 1 BYPASS.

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
