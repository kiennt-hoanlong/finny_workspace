```yaml
user_story:
  id: US-02-dang-nhap-va-dang-xuat
  group: fin-01
  title: "Đăng nhập và đăng xuất: phiên 12 giờ, lượt đăng nhập, khóa tạm theo email và IP"
  status: DRAFT
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md
    sequence: "docs/product/release-0/fin-01/sequences.md#1-đăng-nhập"
    rules: "FIN-01 QT-01, QT-03 f, QT-05 a đến d và g, QT-05 h (phần số lần sai trong 1 giờ), QT-05a, QT-05b, QT-06, QT-07 a b f, QT-08 a b, QT-10 b, QT-43.4, Bảng 3.3d dòng Khóa tạm và dòng 5 lần nhập sai trong 1 giờ, mục 6 dòng 6; FIN-21 Bảng 4.2 dòng 12 và 19. TASK-1317: UC 4.1 bước 5b (vế người không có vai trò), mục 6 dòng 11, MSG-CHUNG-01 (mục 7.1), QT-34 h, QT-46.3 b, UC 4.9 bước G3a. TASK-1373: QT-05b và nhánh 3f đã bỏ ở Release 0; các mã QT-05b, 3f và dòng 5 lần nhập sai trong 1 giờ của Bảng 3.3d ở trên chỉ còn là lịch sử của TASK-1284"
    figma: "382:706"
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md mục 4.1, bản ngày 2026-12-22 (bản chép ở use_case còn là v2.39). Riêng nhánh 3f, QT-05, QT-05a, QT-05b, Bảng 3.3d và dòng 3 của bảng kiểm thêm mục 4.1: bản ngày 2026-12-24, commit 5faf683 (bản chép còn ghi 20 lần và không có chờ thêm, không dùng), cùng trả lời của BA ngày 2026-12-24 ở issue #99 đến #103 của repo đó (đặc tả sẽ sửa QT-05b và Bảng 3.3d theo các trả lời này). TASK-1317: bản ngày 2026-12-25, commit 5f69317: mục 4.1 bước 5b và 5c, QT-08, QT-33, mục 6 dòng 11, mục 7.1 dòng MSG-CHUNG-01, mục 4.2, mục 4.9 bước G3a; trả lời của BA ở issue #120 và #121 dùng làm căn cứ tương tự. TASK-1373: bình luận cập nhật của BA ngày 2026-12-25 trên issue #99 và #101 (\"bỏ luật chờ 5 giây (QT-05b)\"), thay mọi trả lời trước về QT-05b ở issue #99 đến #103; `docs/r0-fin-01.md` commit 22596f2 chưa phản ánh, bình luận là căn cứ, đặc tả cập nhật ở lượt sau"
  tasky: TASK-1131, TASK-1141, TASK-1235, TASK-1237, TASK-1238, TASK-1284, TASK-1313, TASK-1317, TASK-1378, TASK-1373
  in_scope: "Luồng chính, luồng đăng xuất và các nhánh 2a, 2b, 3a đến 3e, 5a (phần chặn), 5b đến 5d, 6a của UC 4.1, cả backend và màn hình đăng nhập. Gỡ luồng tự đăng ký bằng OTP và route xóa người dùng. Mã truy vết của mỗi request do server sinh. Bổ sung theo đặc tả v2.39 (TASK-1141, TASK-1142): Phần đăng nhập, đăng xuất của TASK-1141: vào pháp nhân ngừng hoạt động để xem khi không còn pháp nhân đang hoạt động (5b, QT-08 b); câu 5a, 5b, 5c mới; nút Đăng nhập mờ khi email đang khóa tạm (3c); câu khóa tạm lấy số lần theo cấu hình; ô Email giữ địa chỉ khi phiên hết hạn (6a); hỏi trước khi đăng xuất khi còn biểu mẫu chưa lưu; nút Hiện mật khẩu, Ẩn mật khẩu. Sửa chữ màn hình đăng nhập theo đặc tả ngày 2026-12-22 (TASK-1235 mục 2 và 3, TASK-1238), chỉ frontend, cả tiếng Việt và tiếng Anh: câu 3b không còn nhắc việc gửi email; dòng 2a thêm câu cho quản trị viên duy nhất; ô Email và ô Mật khẩu có chữ gợi ý. Đã chốt ngày 2026-12-23: dòng 2a theo đúng chữ đặc tả, không có dấu chấm cuối câu; Expected của TASK-1235 có dấu chấm, mô tả PR phải nêu điểm khác này. Bug TASK-1284 (đặc tả ngày 2026-12-24), chỉ backend: nhánh 3f và QT-05b ở màn hình đăng nhập. Cộng lần sai của một email từ mọi địa chỉ IP trong 1 giờ; từ lần sai thứ 5 mỗi lần đăng nhập của email đó chờ thêm 5 giây; email bảo mật \"Finny: nhiều lần nhập sai mật khẩu\" với hạn mức một email mỗi giờ dùng chung với email khóa tạm; các việc ở QT-05 h xóa cả số lần sai này. Số lần sai trong 1 giờ lưu ở Redis, không thêm bảng (chủ dự án duyệt ngày 2026-12-24). Màn hình đăng nhập không đổi chữ, chỉ kiểm nút Đăng nhập chờ được 5 giây. Bổ sung TASK-1313 theo đặc tả ngày 2026-12-25 (repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5f69317: QT-43.4 e; mục 4.1 bước 3 và 5c; Bảng 3.7d dòng \"Hồ sơ cuối cùng của chủ phiên sang Đã nghỉ việc\"; mục 4.2; mục 6 dòng 11), cả backend và frontend: người đã nghỉ việc mà tài khoản còn mở chỉ xem Hồ sơ của tôi và đăng xuất, máy chủ xét ở mỗi yêu cầu, với phiên đăng nhập mới lẫn phiên mở từ trước; phiên giữ Đang mở; có hồ sơ làm việc lại thì dùng lại được ngay; câu 5c đúng chữ đặc tả và còn sau khi tải lại trang; Hồ sơ của tôi chỉ xem; khung trang không gọi dữ liệu nền cho người này. Phần chỉ xem của trang Hồ sơ của tôi (UC 4.2, story US-05) và việc người đã nghỉ còn tài khoản mở (US-09) làm chung ở đây, vì cùng một quy tắc và một task; hai story đó chỉ ghi dẫn chiếu. Bổ sung TASK-1317 theo cùng bản đặc tả (commit 5f69317: mục 4.1 bước 5b, mục 6 dòng 11, MSG-CHUNG-01, mục 4.9 bước G3a), chỉ frontend, phạm vi người dùng chốt ngày 2026-12-25: chỉ người không có vai trò ở pháp nhân nào, tức phiên không có pháp nhân đang làm việc và không phải người đã nghỉ việc. Người này chỉ mở được Hồ sơ của tôi và trang Đổi mật khẩu mở từ đó; mọi địa chỉ khác đưa về Hồ sơ của tôi kèm hộp thông báo MSG-CHUNG-01; câu 5b hiện theo phiên; menu trái, menu tài khoản và dữ liệu nền của khung trang thu lại cho người này; gõ thẳng một trang cần ô quyền có đúng một dòng Bị từ chối. Dùng lại cơ chế của TASK-1313 (`RequireAuth`, lời báo mở màn hình), không thêm route, không sửa máy chủ. TASK-1373 (BA cập nhật ngày 2026-12-25 ở issue #99 và #101), chỉ backend: gỡ toàn bộ phần QT-05b mà TASK-1284 đã làm ở PR #161: việc cộng lần sai của một email từ mọi địa chỉ IP trong 1 giờ, bước chờ thêm 5 giây và email \"nhiều lần nhập sai mật khẩu\"; giữ nguyên khóa tạm 15 phút sau 5 lần sai liên tiếp từ một địa chỉ IP (QT-05, QT-05a), email \"Finny: tài khoản bị khóa tạm\" và khóa tạm ở hộp hỏi lại mật khẩu, màn hình Đổi mật khẩu (QT-05 e). Phần mô tả QT-05b của TASK-1284 ở trên không còn áp dụng"
  out_of_scope: "Màn hình đổi mật khẩu và trang Hồ sơ của tôi (US-05; story này chỉ chặn và chuyển hướng tới đó). Gửi email khóa tạm (US-04; story này chỉ xếp tin vào hàng chờ). 6b, kiểm quyền từng màn hình và chuyển pháp nhân trong phiên (US-03). Cấp mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm và QT-05 h (US-06). QT-05 e f ở đổi mật khẩu và hỏi lại mật khẩu (US-05, US-03). Xem và kết thúc phiên của người khác (US-08). Xóa lượt đăng nhập hết hạn lưu (US-09). Bỏ cột `users.role`, `emailVerifiedAt` (US-03 và release sau). Nhánh 3f, QT-05b: quyết định không làm ngày 2026-12-10 của chủ dự án (khi đặc tả còn ghi 20 lần, thuộc TASK-1142) được thay bằng bug TASK-1284 ngày 2026-12-24; phần ở màn hình đăng nhập nay thuộc in_scope. Lần sai ở màn hình Đổi mật khẩu và hộp hỏi lại mật khẩu (QT-05 e) không thuộc QT-05b: không cộng vào 5 lần trong 1 giờ, không chờ thêm, không gửi email \"nhiều lần nhập sai mật khẩu\" (BA chốt ở issue #101); hai chỗ này giữ nguyên code. Cách đăng nhập của mỗi lượt (QT-06 e, TASK-1142): làm cùng đăng nhập qua Lark ở FIN-04, vì hiện chỉ có đăng nhập bằng mật khẩu (chủ dự án quyết định ngày 2026-12-10); TASK-1142 đánh dấu bị chặn. Đổi \"pháp nhân\" thành \"công ty\" ở câu 5b (TASK-1237) và ở hai dòng giới thiệu bên trái màn hình đăng nhập (TASK-1235 mục 1): không làm, đã chốt ngày 2026-12-23. Lý do: BA thống nhất dùng \"pháp nhân\" trên toàn FIN-01 từ ngày 2026-12-22 (https://github.com/anhdt-mindra/finny-tai-lieu-ba/issues/47#issuecomment-7935477395), đặc tả ngày 2026-12-22 ghi câu 5b với \"pháp nhân\" đúng như code đang có; hai bug tạo ngày 2026-12-21, trước khi đổi. Mô tả PR phải nêu lý do này. Các điểm đặc tả ngày 2026-12-22 đổi so với bản chép v2.39 mà không thuộc ba task trên: không làm ở story này, chưa đối chiếu hết với code (2b bỏ trống cả hai ô; 3d câu khóa do nghỉ việc; 5b câu không có quyền khi mở thẳng màn hình khác; 5c và dòng nhắc cạnh ô Email đổi \"công ty\" thành \"pháp nhân\", code còn ghi \"công ty\"; 6a câu phiên kết thúc vì đổi vai trò và nút Back; 4.2 bước 2a, 2f: lần sai thứ 5 ở màn hình đổi mật khẩu và hộp hỏi lại mật khẩu hiện câu 3b, code đang hiện câu 3c). TASK-1313 không làm: người không có vai trò nào mở thẳng màn hình khác (TASK-1317, nay thuộc in_scope); việc đưa người có pháp nhân mà thiếu quyền về Trang chủ kèm MSG-CHUNG-01 ở mọi màn hình (làm sau, xem phần TASK-1317 ở cuối mục này); nội dung Trang chủ; mục Đề nghị chờ tôi duyệt và số đề nghị cạnh tên (TASK-1319; story này chỉ quy định mục đó không hiện và không gọi máy chủ với người đã nghỉ việc); mục Liên kết tài khoản Lark (FIN-04); việc 00:00 khóa tài khoản người đã nghỉ việc (US-09, đã có); cột pháp nhân của phiên người đã nghỉ việc ở màn hình rà soát phiên (4.12) giữ như đang có; hộp MSG-CHUNG-01 khi người đã nghỉ việc mở thẳng màn hình khác (câu hỏi 15). Không có migration, không đổi schema. TASK-1317 không làm: người có pháp nhân đang làm việc mà thiếu quyền, kể cả ở pháp nhân ngừng hoạt động, vẫn thấy câu không có quyền tại chỗ như hiện nay; việc đưa họ về Trang chủ kèm MSG-CHUNG-01 ở mọi màn hình (mục 6 dòng 11 vế đầu, 4.3 bước 2b) làm sau. Nội dung và ô của Trang chủ (US-12). Mục Liên kết tài khoản Lark (FIN-04, chưa có ở bản này). Cơ chế kiểm lại phiên với máy chủ khi đổi trang, bấm Back, Forward, và câu 6a khi bấm Back sau đăng xuất: do session TASK-1335, TASK-1338, TASK-1339 làm; TASK-1317 chỉ dựa vào phiên đang có. Thay đổi ở máy chủ: không có; người không có vai trò vẫn sửa được số điện thoại, đổi mật khẩu, kết thúc phiên khác của mình vì đặc tả không cấm. Câu chữ mới ngoài đặc tả: không có. TASK-1373: trạng thái Tạm khóa ở màn hình Người dùng (mục c của QT-05b ở bản chép v2.5) không thuộc phần bị bỏ và không đổi (US-06); không có migration và không đổi schema; màn hình đăng nhập không đổi; ca kiểm của QC thuộc TASK-1375"
  depends_on: [US-01-nhat-ky-truy-cap]
  acceptance_criteria:
    - "Đăng nhập đúng email và mật khẩu (email không phân biệt hoa thường) tạo phiên với pháp nhân đang làm việc, ghi lượt thành công và một dòng nhật ký Đăng nhập, rồi mở trang sau đăng nhập hiện có; trang chủ theo pháp nhân chưa có (Chính, QT-01, QT-06)"
    - "Mọi lần đăng nhập không thành nhận đúng câu báo của nhánh, có lượt thất bại kèm lý do và không có phiên; email không có tài khoản và mật khẩu sai không phân biệt được qua câu báo, mã lỗi hay thời gian trả lời (2b, 3a, 3d, 3e)"
    - "Sai 5 lần liên tiếp từ một IP thì cặp email và IP bị khóa tạm 15 phút, kể cả email không có tài khoản và khi các lần sai gửi cùng lúc; bộ đếm đã tới ngưỡng mà chưa có khóa thì lần thử kế tiếp tự khóa; trong lúc khóa mật khẩu đúng cũng bị từ chối; phiên đang mở và IP khác không bị ảnh hưởng; có dòng nhật ký Khóa tạm và một tin báo chủ tài khoản trong hàng chờ, nhiều nhất một tin mỗi giờ (3b, 3c, QT-05 a đến d, g)"
    - "Phiên hết hạn sau 12 giờ kể từ khi đăng nhập, không còn mốc 30 phút không thao tác (issue #126, TASK-1378); phiên hết hạn hoặc bị kết thúc thì thao tác kế tiếp trong ứng dụng đưa người dùng về màn hình đăng nhập với câu báo 6a; tải lại cả trang thì về màn hình đăng nhập không kèm câu báo (6a, QT-07 a)"
    - "Đăng xuất kết thúc phiên hiện tại tại chỗ, phiên vẫn còn trong lịch sử kèm lý do, phiên trên thiết bị khác vẫn dùng được; đăng xuất khi token truy cập đã hết hạn vẫn kết thúc phiên ở máy chủ (Đăng xuất, QT-07 b)"
    - "Pháp nhân đang làm việc được chọn theo pháp nhân mặc định hoặc pháp nhân thay thế; người chưa có vai trò hoặc đã nghỉ việc có phiên không có pháp nhân; đang dùng mật khẩu tạm thì chỉ đổi mật khẩu, xem hồ sơ của mình và đăng xuất được, mở lại trang đăng nhập cũng bị đưa về trang đổi mật khẩu (5a đến 5d, QT-08 b, QT-43.4)"
    - "Màn hình đăng nhập luôn có dòng hướng dẫn quên mật khẩu; không còn đường tự đăng ký tài khoản, tự đặt lại mật khẩu, xóa người dùng hay sửa, xóa lượt đăng nhập (2a, QT-06 d, FIN-21 QT-09)"
    - "Mã truy vết trên dòng nhật ký do server sinh, giá trị client gửi trong header không được dùng (FIN-21 QT-02)"
    - "v2.39 5b, QT-08 b: người chỉ còn vai trò ở pháp nhân ngừng hoạt động thì vào pháp nhân ngừng hoạt động đầu tiên theo mã, chỉ xem, thấy câu 4.3 bước 3c; người không có vai trò nào thấy câu 5b mới, chỉ mở được Hồ sơ của tôi (5b, QT-08 b)"
    - "v2.39 5a, 5c: người đã nghỉ việc ở mọi công ty thấy câu 5c; người dùng mật khẩu tạm thấy câu 5a trên màn hình đổi mật khẩu (5a, 5c)"
    - "v2.39 3c: nút Đăng nhập mờ khi ô Email là email đang khóa tạm, đổi email thì bật lại; câu khóa tạm nêu số lần theo cấu hình, không viết cứng (3c, QT-05)"
    - "v2.39 6a: phiên hết hạn thì màn hình đăng nhập giữ email vừa dùng, ô Mật khẩu trống (6a)"
    - "v2.39 Đăng xuất bước 3: còn biểu mẫu chưa lưu thì hỏi trước khi đăng xuất; Ở lại giữ nguyên dữ liệu, Vẫn đăng xuất thì đăng xuất (Đăng xuất, bước 3)"
    - "v2.39 Bảng 4.1 dòng 2: ô Mật khẩu có nút ghi Hiện mật khẩu, Ẩn mật khẩu"
    - "Đặc tả 2026-12-22, 3b: lần sai gây khóa tạm ở màn hình đăng nhập hiện đúng câu \"Bạn đã nhập sai 5 lần. Tài khoản bị khóa tạm đến 09:20. Hãy thử lại sau\" (số lần theo cấu hình, giờ là giờ hết khóa), không còn chữ nào về việc gửi email; câu giống nhau với email có tài khoản và email không có tài khoản (3b, TASK-1238)"
    - "Đặc tả 2026-12-22, 3b: việc xếp email báo chủ tài khoản khi khóa tạm không đổi; câu 3c ở màn hình đăng nhập và câu khóa tạm ở màn hình đổi mật khẩu, hộp xác nhận bằng mật khẩu không đổi (3b, 3c, QT-05 b)"
    - "Đặc tả 2026-12-22, 2a: dưới nút Đăng nhập luôn có dòng \"Quên mật khẩu? Hãy nhờ quản trị viên cấp lại mật khẩu tạm. Nếu bạn là quản trị viên duy nhất, hãy báo Tổng giám đốc Hoàn Long\", không có dấu chấm cuối câu (2a, QT-48, TASK-1235 mục 2)"
    - "TASK-1235 mục 3: ô Email đang trống hiện chữ gợi ý \"Nhập email\", ô Mật khẩu đang trống hiện \"Nhập mật khẩu\"; có chữ trong ô thì chữ gợi ý mất; nhãn ô, câu báo 2b và nút Hiện mật khẩu không đổi; ô mật khẩu ở màn hình đổi mật khẩu và hộp xác nhận bằng mật khẩu không có thêm chữ gợi ý (đặc tả không quy định chữ gợi ý, làm theo bug)"
    - "Giao diện tiếng Anh: câu 3b, dòng 2a và hai chữ gợi ý đổi theo cùng nghĩa với bản tiếng Việt (3b, 2a, TASK-1235, TASK-1238)"
    - "Câu 5b \"Tài khoản chưa có vai trò ở pháp nhân nào. Hãy liên hệ quản trị viên\" và hai dòng giới thiệu bên trái màn hình đăng nhập giữ nguyên chữ \"pháp nhân\" (5b, TASK-1237, TASK-1235 mục 1)"
    - "TASK-1373, bỏ QT-05b: màn hình đăng nhập không còn cộng lần sai của một email từ mọi địa chỉ IP trong 1 giờ và không lần thử nào chờ thêm 5 giây, dù email đó đã bị nhập sai bao nhiêu lần, từ bao nhiêu địa chỉ IP; trong 1 giờ sai 4 lần, đăng nhập đúng, đăng xuất, sai 1 lần thì lần thử tiếp theo được kiểm ngay, không chờ (ví dụ của BA; issue #99, #101)"
    - "TASK-1373: không còn email \"Finny: nhiều lần nhập sai mật khẩu\"; lần sai không gây khóa tạm không xếp tin nào cho chủ tài khoản, kể cả khi email bị sai 20 lần trong 1 giờ từ 5 địa chỉ IP, mỗi địa chỉ 4 lần (issue #99, #101)"
    - "TASK-1373, giữ QT-05 và QT-05a: sai 5 lần liên tiếp từ một địa chỉ IP thì cặp email và địa chỉ IP bị khóa tạm 15 phút, kể cả email không có tài khoản và khi các lần sai gửi cùng lúc; câu 3b, 3c, dòng nhật ký Khóa tạm và lượt đăng nhập như trước; chủ tài khoản nhận email \"Finny: tài khoản bị khóa tạm\", nhiều nhất một email khóa tạm trong 1 giờ, kể cả khi hai cặp bị khóa cùng lúc (3b, 3c, QT-05 a đến d, g, QT-05a)"
    - "TASK-1373, QT-05a: email có tài khoản và email không có tài khoản nhận câu báo, mã lỗi và nội dung trả về giống nhau ở mọi lần thử, gồm lần sai thường, lần gây khóa và lần gặp câu 3c; không loại nào được trả lời chậm hơn loại kia vì một bước chờ (3a, 3b, 3c, QT-05a)"
    - "TASK-1373, giữ QT-05 e: lần sai ở hộp hỏi lại mật khẩu và ở ô Mật khẩu hiện tại của màn hình Đổi mật khẩu vẫn đếm theo cặp, khóa tạm sau 5 lần liên tiếp và gửi email khóa tạm như trước (QT-05 e, mục 4.2 bước 2a 2f)"
    - "TASK-1373, giữ QT-05 h: khóa, mở khóa, khóa khẩn, thêm tài khoản, cấp lại mật khẩu tạm, đổi email và gỡ khóa tạm vẫn xóa số lần sai và khóa tạm của mọi cặp của email; các việc này không còn bước nào ở kho đếm 1 giờ (QT-05 h)"
    - "TASK-1373, lúc chuyển bản: dữ liệu bản trước để lại không làm hỏng gì: số lần sai trong 1 giờ còn trong Redis không được đọc và tự hết hạn trong 1 giờ; tin \"nhiều lần nhập sai mật khẩu\" còn trong hàng chờ không được gửi, không làm lỗi việc gửi tin khác và không tính vào hạn mức của email khóa tạm; backend khởi động được khi môi trường còn đặt ba biến của QT-05b; không có migration nên bản backend trước chạy lại được (docs/operations.md mục 5)"
    - "TASK-1313, 5c: người đã nghỉ việc (có ít nhất một hồ sơ nhân viên nối tài khoản, mọi hồ sơ ấy đều Đã nghỉ việc) mà tài khoản còn mở vẫn đăng nhập được; phiên không có pháp nhân đang làm việc và không có ô quyền nào dù người đó còn vai trò; máy chủ chỉ nhận ba việc của người này: đọc phiên của mình, xem Hồ sơ của tôi, đăng xuất; đổi token làm mới vẫn được (bước 3, 5c, QT-43.4 e)"
    - "TASK-1313: mọi yêu cầu khác của người đã nghỉ việc bị máy chủ từ chối bằng một mã lỗi riêng và không đổi dữ liệu nào, kể cả route thêm sau này: sửa Hồ sơ của tôi, đổi mật khẩu, kết thúc phiên khác, chuyển pháp nhân, danh sách pháp nhân, mọi màn hình nghiệp vụ, và xem, duyệt, từ chối, rút ở cả ba loại đề nghị (yêu cầu gửi Tổng giám đốc, đề nghị tài khoản nhận lương, đổi mã đối tác) cùng các danh sách chờ tôi duyệt (QT-43.4 e, QT-44.7 f, mục 4.2, mục 4.3)"
    - "TASK-1313, Bảng 3.7d: phiên mở từ trước khi hồ sơ cuối cùng sang Đã nghỉ việc giữ Đang mở và bị giới hạn như trên từ yêu cầu kế tiếp, không chờ hết hạn phiên; lời đọc phiên không còn trả pháp nhân và ô quyền của phiên đó (Bảng 3.7d, QT-43.4 e)"
    - "TASK-1313: người chưa có hồ sơ nhân viên nào, người còn một hồ sơ Đang làm việc (kể cả ở pháp nhân ngừng hoạt động, kể cả hồ sơ đã ghi ngày nghỉ việc mà chưa tới 00:00) không bị ảnh hưởng; khi một hồ sơ về Đang làm việc thì yêu cầu kế tiếp được nhận như trước, không ai phải mở lại (QT-43.4 a b c, QT-16.3 e, QT-23.4 d)"
    - "TASK-1313, 5c: trên màn hình, người đã nghỉ việc chỉ ở trang Hồ sơ của tôi: mọi đường dẫn khác, kể cả Trang chủ và trang đổi mật khẩu, đều đưa về đó; menu trái không có phân hệ; menu tài khoản chỉ có Hồ sơ của tôi và Đăng xuất; trang hiện câu \"Bạn đã nghỉ việc ở mọi pháp nhân nên chỉ xem được Hồ sơ của tôi. Nếu bạn đã đi làm lại, hãy báo bộ phận Nhân sự\", còn nguyên sau khi tải lại trang; bản tiếng Anh cùng nghĩa (5c)"
    - "TASK-1313: Hồ sơ của tôi của người đã nghỉ việc chỉ để xem: Số điện thoại và Pháp nhân mặc định không sửa được, không có nút Lưu, Đổi mật khẩu, Kết thúc; các khối thông tin khác hiện như thường (QT-43.4 e, mục 4.2, mục 6 dòng 11)"
    - "TASK-1313, Bảng 3.7d: trình duyệt đang mở bằng phiên cũ mà vừa bị giới hạn thì ở thao tác kế tiếp được đưa về Hồ sơ của tôi kèm câu 5c, không về màn hình đăng nhập và không hiện hộp lỗi; khung trang không gọi, và không gọi lặp lại, dữ liệu nền (đề nghị chờ tôi duyệt, yêu cầu gửi Tổng giám đốc, danh sách pháp nhân) cho người đã nghỉ việc (Bảng 3.7d, 5c)"
    - "TASK-1313, issue #120: mỗi yêu cầu cần ô quyền bị từ chối, và mỗi lần người đã nghỉ việc mở thẳng địa chỉ một trang cần ô quyền, có đúng một dòng Bị từ chối lý do thiếu quyền; dòng này vào báo cáo ngoại lệ tháng của mọi pháp nhân mà người đó còn vai trò, không còn vai trò nào thì vào báo cáo của Hoàn Long (QT-34 h, QT-46.3 b)"
    - "TASK-1313, issue #110: người đã nghỉ việc đang dùng mật khẩu tạm không bị đưa sang màn hình đổi mật khẩu và không đổi được mật khẩu; chỉ xem Hồ sơ của tôi và đăng xuất (QT-04 c, QT-43.4 e)"
    - "TASK-1317, 5b: người không có vai trò ở pháp nhân nào (phiên không có pháp nhân đang làm việc, không phải người đã nghỉ việc) chỉ mở được hai trang: Hồ sơ của tôi và Đổi mật khẩu mở từ đó; menu trái không có phân hệ nào; menu tài khoản chỉ có Hồ sơ của tôi và Đăng xuất, không có mục Đề nghị chờ tôi duyệt và không có số cạnh nút tài khoản; khung trang không gọi dữ liệu nền cho người này (5b, mục 6 dòng 11, UC 4.2)"
    - "TASK-1317, 5b: người đó mở một địa chỉ khác, kể cả Trang chủ, các trang không cần ô quyền (Xác nhận của Tổng giám đốc, Đề nghị chờ tôi duyệt, yêu cầu đổi mã đối tác) và địa chỉ không có, bằng cách gõ địa chỉ, mở liên kết hay bấm Back, Forward, thì được đưa về Hồ sơ của tôi; trang kia không hiện, không đọc dữ liệu, và Back không quay lại trang bị từ chối (5b, mục 6 dòng 11)"
    - "TASK-1317, MSG-CHUNG-01: mỗi lần bị đưa về có đúng một hộp thông báo ghi đúng chữ MSG-CHUNG-01 với nút Đóng; hộp mất khi bấm Đóng, tải lại trang hoặc đăng xuất và không tự hiện lại; đăng nhập (kể cả kèm trang đích), mở Hồ sơ của tôi và mở Đổi mật khẩu không làm hiện hộp; bản tiếng Anh cùng nghĩa (5b, MSG-CHUNG-01, mục 7.1)"
    - "TASK-1317, 5b: câu 5b hiện theo trạng thái của phiên, không chỉ ở lần mở đầu sau đăng nhập: còn sau khi tải lại trang và hiện cùng lúc với hộp MSG-CHUNG-01; chữ không đổi (5b)"
    - "TASK-1317, QT-34 h: mỗi lần người đó mở thẳng địa chỉ một trang cần ô quyền có đúng một dòng Bị từ chối lý do thiếu quyền, không mất và không ghi hai lần; dòng này vào báo cáo ngoại lệ tháng của Hoàn Long; Trang chủ, trang không cần ô quyền và địa chỉ không có thì không ghi (mục 6 dòng 11, QT-34 h, QT-46.3 b)"
    - "TASK-1317, 5a trước 5b: người không có vai trò đang dùng mật khẩu tạm vẫn bị đưa về trang Đổi mật khẩu với câu 5a ở mọi địa chỉ, không có hộp MSG-CHUNG-01 (5a, UC 4.2 bước 1a, QT-04 c)"
    - "TASK-1317, G3a: người vừa bị gỡ vai trò cuối cùng đăng nhập lại thì vào Hồ sơ của tôi với câu 5b, không có hộp; bấm Back về địa chỉ một trang đã xem ở phiên trước thì được xử lý như mở thẳng, dữ liệu cũ không hiện lại (UC 4.9 bước G3a, 5b)"
    - "TASK-1317, không đổi: người có pháp nhân đang làm việc (đủ quyền, thiếu quyền, vai trò chưa có ô quyền, chỉ còn pháp nhân ngừng hoạt động), người đã nghỉ việc (chỉ câu 5c, issue #121) và khách giữ nguyên hành vi; máy chủ không đổi: phiên không có pháp nhân vẫn bị từ chối ở mọi route cần ô quyền và ở việc chuyển pháp nhân, vẫn sửa được số điện thoại, đổi mật khẩu, kết thúc phiên khác của mình (5b vế đầu, 5c, UC 4.2, QT-08 a)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Số lần sai đang đếm theo email trong Redis có hạn giữ; cần đếm theo cặp email và IP, không hết hạn giữa các lần sai"
      - "Chưa ghi bảng `login_attempts`; chưa chuẩn hóa email trước khi so"
      - "Phiên đang hết hạn theo refresh token 7 ngày và bị xóa khi kết thúc; cần mốc 12 giờ, mốc 30 phút không thao tác và kết thúc tại chỗ có lý do"
      - "Đăng nhập chưa kiểm trạng thái Đã khóa, hạn mật khẩu tạm, chưa chọn pháp nhân đang làm việc, chưa chặn phiên đang dùng mật khẩu tạm"
      - "Còn route tự đăng ký (`register`, `register/request-otp`) và `DELETE /users/:id`; mã truy vết đang lấy từ header của client"
      - "Màn hình đăng nhập chưa có dòng quên mật khẩu, câu báo theo từng nhánh và giờ hết khóa"
      - "`.claude/rules/security-backend.md` đang mô tả khóa theo email trong Redis; sửa cho khớp sau khi làm"
      - "v2.39: đăng nhập khi chỉ còn pháp nhân ngừng hoạt động đang trả phiên không có pháp nhân và câu 5b cũ; chưa có câu 5c; câu khóa tạm viết cứng 5 lần"
      - "v2.39: nút Đăng nhập chưa mờ theo email đang khóa tạm; phiên hết hạn chưa giữ email; đăng xuất chưa hỏi khi còn biểu mẫu chưa lưu"
      - "Đặc tả 2026-12-22: câu 3b ở locale `common` (vi, en) còn đoạn gửi email; dòng 2a (vi, en) thiếu câu cho quản trị viên duy nhất"
      - "Đặc tả 2026-12-22: ô Email và ô Mật khẩu ở màn hình đăng nhập chưa có chữ gợi ý, locale chưa có khóa cho hai chữ này"
      - "Đặc tả 2026-12-22: bản chép UC 4.1 trong `docs/product` còn là v2.39, câu 3b và 2a ở đó là câu cũ"
      - "TASK-1284: chưa có chỗ nào cộng lần sai của một email qua nhiều địa chỉ IP; bảng `login_attempts` không dùng cho việc này (email sai dạng ghi chung một chữ, các việc ở QT-05 h không xóa được lượt)"
      - "TASK-1284: Redis mới chỉ dùng cho giới hạn số yêu cầu và kiểm sức khỏe; client dùng chung chưa đặt thời gian chờ cho từng lệnh"
      - "TASK-1284: đăng nhập chưa có bước chờ thêm; chưa có loại thông báo và mẫu email \"nhiều lần nhập sai mật khẩu\"; hạn mức một email mỗi giờ mới xét riêng loại khóa tạm"
      - "TASK-1284: các hàm làm việc của QT-05 h chưa có bước nào ở Redis; bước xóa số đếm phải gọi sau khi transaction đã lưu"
      - "TASK-1284: biểu đồ 1 của `sequences.md` chưa vẽ nhánh 3f; `.claude/rules/security-backend.md` và README của backend chưa nhắc QT-05b"
      - "TASK-1313: máy chủ mới xét trạng thái đã nghỉ việc lúc đăng nhập, khi chọn pháp nhân; chưa xét ở từng yêu cầu, nên phiên mở từ trước và các việc không cần ô quyền chưa được giới hạn theo QT-43.4 e"
      - "TASK-1313: phiên trả về trình duyệt chưa có cờ đã nghỉ việc; chưa có mã lỗi riêng cho lời từ chối này"
      - "TASK-1313: Hồ sơ của tôi còn cho sửa và còn nút Đổi mật khẩu, Kết thúc; menu trái còn hiện phân hệ; Trang chủ còn mở được; câu 5c ở locale `common` (vi) ghi \"công ty\" và chỉ hiện ở lần mở đầu sau đăng nhập"
      - "TASK-1313: khung trang gọi dữ liệu nền cho mọi người đăng nhập mà chưa xét cờ nào của phiên"
      - "TASK-1317 (đo trên Chrome ngày 2026-12-25, trước TASK-1313): người không có vai trò gõ địa chỉ trang Người dùng, danh bạ đối tác thì ở nguyên địa chỉ, thấy câu không có quyền tại chỗ kèm nút Về trang chủ; Trang chủ và Xác nhận của Tổng giám đốc mở được; địa chỉ không có hiện trang không tìm thấy"
      - "TASK-1317: chưa có hộp thông báo MSG-CHUNG-01 hiện sau khi chuyển trang; câu này mới có ở dạng chữ tại chỗ (khóa `forbidden.title`); locale `common` chưa có khóa cho nút Đóng của hộp"
      - "TASK-1317: câu 5b chỉ hiện ở trang mà lần đăng nhập mở ra (đi theo trạng thái điều hướng), không theo phiên"
      - "TASK-1317: menu trái còn hiện Tổng quan và các phân hệ chưa có trang cho người này; menu tài khoản còn mục Đề nghị chờ tôi duyệt; khung trang còn gọi dữ liệu nền"
      - "TASK-1317 (đọc code): các trang quản trị xét quyền bằng `usePermission` (Người dùng, Pháp nhân, Vai trò và quyền...) không gửi lời báo mở màn hình, nên gõ thẳng các trang này hiện không có dòng Bị từ chối; trang có cổng quyền (danh bạ đối tác, danh mục, sổ) thì có một dòng"
      - "TASK-1373: `AuthService.login` còn đọc và ghi kho đếm 1 giờ ở Redis (`LoginFailureWindowService`) và chờ, xếp email qua `LoginAlertService`; bảy chỗ của QT-05 h còn gọi `LoginFailureWindowService.forget`"
      - "TASK-1373: còn loại thông báo `REPEATED_WRONG_PASSWORDS` cùng mẫu email; hạn mức một email mỗi giờ của email khóa tạm đang tính chung với loại này (`WRONG_PASSWORD_NOTICES`)"
      - "TASK-1373: còn ba biến `LOGIN_ALERT_ATTEMPTS`, `LOGIN_ALERT_WINDOW_MINUTES`, `LOGIN_ALERT_DELAY_MS` ở `env.schema.ts`, `.env.example`, `test/support/env.ts`; README backend còn mục QT-05b"
      - "TASK-1373: `finny_be/test/login-alert.e2e-spec.ts` (841 dòng) và các unit test của QT-05b kiểm hành vi đã bỏ"
      - "TASK-1373: `.claude/rules/security-backend.md` còn dòng về kho đếm 1 giờ; tệp này không nằm trong git của repo, chủ dự án cập nhật ở bộ quy tắc chung"
    last_verified: 2026-12-28
```

> Từ ngày 2026-12-25, việc kiểm lại phiên ở mỗi lần chuyển trang, câu 6a khi vai trò đổi, khi bấm Back sau đăng xuất và khi tải lại cả trang theo [US-13](../US-13-kiem-lai-phien-khi-dieu-huong/US-13-kiem-lai-phien-khi-dieu-huong.md); dòng "tải lại cả trang thì về màn hình đăng nhập không kèm câu báo" ở tiêu chí 6a của story này không còn áp dụng.

## Open questions for PO

1. **(non-blocking) "30 phút không thao tác" tính theo yêu cầu nào?**
   Why it matters: nếu màn hình tự tải lại dữ liệu ở nền thì phiên không bao giờ hết hạn vì không thao tác.
   Đã đóng ngày 2026-12-26: BA bỏ mốc 30 phút không thao tác (issue #126), làm ở TASK-1378.
   Best guess: mọi yêu cầu có phiên hợp lệ đều tính là thao tác; hiện chưa có màn hình nào tự tải lại theo chu kỳ, khi có thì các yêu cầu đó không được tính.

2. **(non-blocking) Câu báo 3b nói "hệ thống đã gửi email" trong khi tiến trình gửi thuộc US-05.**
   Why it matters: từ lúc US-02 xong tới lúc US-05 xong, tin chỉ nằm trong hàng chờ, chưa tới hộp thư.
   Best guess: giữ nguyên câu báo theo đặc tả; tin trong hàng chờ được gửi khi US-05 chạy.
   Đã đóng ngày 2026-12-23: đặc tả ngày 2026-12-22 bỏ phần gửi email khỏi câu 3b (TASK-1238).

3. **(non-blocking) Tài khoản đang có trên môi trường dev (tự đăng ký, hoặc mang quyền ADMIN cũ) xử lý thế nào khi bỏ tự đăng ký?**
   Why it matters: sau story này không ai tự tạo được tài khoản; tài khoản ban đầu theo BA-12 chỉ có từ US-04.
   Best guess: giữ nguyên các tài khoản đó tới US-04; quyền ADMIN cũ vẫn dùng cho các route quản trị người dùng tới khi US-03 thay.

4. **(non-blocking) Nhiều người trong văn phòng ra Internet bằng cùng một địa chỉ IP.**
   Why it matters: khóa tạm theo cặp email và IP nên người A nhập sai email của người B năm lần sẽ chặn B đăng nhập từ văn phòng trong 15 phút.
   Best guess: làm đúng QT-05, đây là hành vi đặc tả chấp nhận; phiên đang mở của B không bị ảnh hưởng.

5. **(non-blocking) Figma có vẽ hộp hỏi trước khi đăng xuất và nhãn nút Hiện mật khẩu, Ẩn mật khẩu chưa?**
   Why it matters: Đặc tả v2.39 thêm hai phần này; chưa có design thì phải dựng theo mẫu có sẵn.
   Best guess: dùng lại hộp hỏi khi chuyển pháp nhân và nút mắt hiện có, chỉ đổi nhãn; kiểm Figma ở /plan và báo nếu thiếu.

6. **(non-blocking) Bản chép UC 4.1 trong `docs/product` (v2.39) chép lại theo đặc tả ngày 2026-12-22 ở PR này hay PR riêng?**
   Why it matters: bản chép còn câu 3b và 2a cũ; chép lại cả mục 4.1 thì kéo theo các điểm đặc tả đã đổi mà code chưa làm (liệt kê ở `out_of_scope`), nên tài liệu nguồn trong repo sẽ lệch code cho tới khi có story cho các điểm đó.
   Đã chốt ngày 2026-12-23: không làm ở PR này, thuộc TASK-1246; story này dẫn thẳng tới bản của BA ở `sources.latest_spec`.

7. **(non-blocking) Câu 5c và dòng nhắc cạnh ô Email trong code đang ghi "công ty", đặc tả ngày 2026-12-22 ghi "pháp nhân": sửa lúc nào?**
   Why it matters: sau quyết định giữ "pháp nhân" ở câu 5b và hai dòng giới thiệu, hai chỗ này lệch đặc tả theo chiều ngược lại và QC có thể báo tiếp.
   Đã chốt ngày 2026-12-23: không sửa ở PR này, thuộc TASK-1246. Dòng nhắc cạnh ô Email đặc tả chỉ ghi "Dùng email pháp nhân…", chưa đủ câu, khi làm phải hỏi BA.
   Cập nhật ngày 2026-12-25: câu 5c sửa thành "pháp nhân" ở TASK-1313 (story này); dòng nhắc cạnh ô Email vẫn thuộc TASK-1246.

Câu 8 đến 12 là của bug TASK-1284; BA đã trả lời cả năm ngày 2026-12-24 ở repo `finny-tai-lieu-ba`. Issue còn mở tới khi code và test làm xong theo trả lời.

Cập nhật ngày 2026-12-28 (TASK-1373): bình luận của BA ngày 2026-12-25 trên issue #99 và #101 thay mọi trả lời về QT-05b ở câu 8 đến 12: Release 0 bỏ hẳn QT-05b. Năm câu dưới đây chỉ còn là lịch sử; phần còn hiệu lực là vế giữ QT-05 của câu 10 (hai chỗ của QT-05 e vẫn khóa tạm và gửi email khóa tạm).

8. **(đã trả lời, issue #99) Đăng nhập đúng có xóa số lần sai trong 1 giờ của email không?**
   Trả lời: không. Mỗi lần sai chỉ thôi được tính khi quá 1 giờ; chỉ các việc ở QT-05 h xóa. BA bỏ câu "cần sai trên ít nhất hai địa chỉ IP" của QT-05b a.

9. **(đã trả lời, issue #100) Lần thử lúc cặp đang khóa tạm (3c) có chờ thêm 5 giây không?**
   Trả lời: có chờ, không cộng vào 5 lần trong 1 giờ.

10. **(đã trả lời, issue #101) Lần sai ở Đổi mật khẩu và hộp hỏi lại mật khẩu có thuộc QT-05b không?**
   Trả lời: không cộng, không chờ, không gửi email "nhiều lần nhập sai mật khẩu"; vẫn khóa tạm và gửi email khóa tạm theo QT-05.

11. **(đã trả lời, issue #102) Lần sai vừa khóa tạm vừa đủ 5 lần trong 1 giờ: gửi email nào?**
   Trả lời: email khóa tạm; lần sai thêm trong giờ đó không có email nào nữa.

12. **(đã trả lời, issue #103) Số ghi trong email "nhiều lần nhập sai mật khẩu"; lúc nào xét gửi; tài khoản Đã khóa.**
   Trả lời: số lần và số địa chỉ IP thật tính tới lúc gửi; mỗi lần sai từ lần thứ 5 đều xét gửi, hạn mức quyết định; tài khoản Đã khóa không nhận email này nhưng vẫn chờ thêm, email khóa tạm giữ như cũ.

Câu 13 đến 15 là của TASK-1313. BA đã trả lời cả ba ngày 2026-12-25, đúng như giả định.

13. **(đã trả lời ngày 2026-12-25, issue #110 ở finny-tai-lieu-ba) Người đã nghỉ việc đang dùng mật khẩu tạm có phải đổi mật khẩu không; người đã nghỉ việc có được tự đổi mật khẩu, kết thúc phiên khác của mình không?**
   Why it matters: QT-04 c và QT-43.4 e cùng áp dụng cho một người mà đặc tả chưa nói quy tắc nào đứng trước; câu trả lời quyết định route nào được mở cho người đã nghỉ việc và màn hình nào hiện ra.
   Best guess: không cho cả ba việc; người đó chỉ xem Hồ sơ của tôi và đăng xuất, mật khẩu tạm tự hết hạn sau 24 giờ. `plan.md` ghi chỗ phải đổi nếu BA trả lời khác.
   Trả lời: đúng như trên. Người đã nghỉ việc không bị bắt đổi mật khẩu tạm; nút Đổi mật khẩu và nút Kết thúc phiên khác không hiện. Người chưa nghỉ việc dùng mật khẩu tạm vẫn phải đổi trước (QT-04 c).

14. **(đã trả lời ngày 2026-12-25, issue #120 ở finny-tai-lieu-ba) Yêu cầu của người đã nghỉ việc bị máy chủ từ chối có tính là một lần "Bị từ chối" (QT-34 h) không?**
   Why it matters: QT-34 h không nêu trường hợp nghỉ việc; mục 6 dòng 11 đếm số lần Bị từ chối theo người dùng.
   Best guess: có, khi việc đó cần ô quyền, lý do thiếu quyền, như hiện nay; việc không cần ô quyền thì không ghi.
   Trả lời: đúng như trên, kèm ví dụ: kế toán Mindra đã nghỉ việc gõ thẳng địa chỉ danh sách đối tác thì có một lần Bị từ chối, và lần này vào báo cáo ngoại lệ tháng của Mindra. Vì vậy máy chủ ghi pháp nhân mà người đó còn vai trò (QT-46.3 b), và giao diện báo cho máy chủ khi người đó mở thẳng một trang cần ô quyền.

15. **(đã trả lời ngày 2026-12-25, issue #121 ở finny-tai-lieu-ba) Người đã nghỉ việc mở thẳng màn hình khác: ngoài câu 5c có hiện thêm hộp MSG-CHUNG-01 không?**
   Why it matters: bước 5b ghi rõ có MSG-CHUNG-01 cho người không có vai trò; bước 5c không ghi; mục 6 dòng 11 nói chung cho người chưa có pháp nhân đang làm việc.
   Best guess: chỉ hiện câu 5c, vốn luôn nằm trên trang và đã nêu lý do. Nếu BA muốn có MSG-CHUNG-01 thì làm bằng cơ chế của TASK-1317.
   Trả lời: đúng như trên, không hiện MSG-CHUNG-01.

Câu 16 là của TASK-1317.

16. **(đã chốt ngày 2026-12-25, người dùng quyết định, không hỏi BA) Người không có vai trò ở pháp nhân nào nhưng đang là người xác nhận hoặc người gửi của một đề nghị thì có mở được ba màn hình không cần ô quyền (Đề nghị chờ tôi duyệt, Xác nhận của Tổng giám đốc, trang yêu cầu đổi mã đối tác) không?**
   Why it matters: bước 5b ghi hệ thống chỉ mở Hồ sơ của tôi và mục Liên kết tài khoản Lark. UC 4.2 lại ghi mục Đề nghị chờ tôi duyệt hiện với Trưởng bộ phận nhân sự, là người được chọn theo phòng ban và không cần vai trò nào (QT-44.5 a, QT-17 d); FIN-21 4.9 cho người đã gửi yêu cầu xem và rút yêu cầu của mình. Đặc tả không nói quy tắc nào đứng trước khi một người rơi vào cả hai.
   Người dùng chốt: không có vai trò thì không mở được ba màn hình này, đúng chữ bước 5b; không có ngoại lệ cho Trưởng bộ phận nhân sự. Đề nghị đổi tài khoản nhận lương không bị kẹt vì từ lần nhắc đầu Tổng giám đốc cũng xác nhận được (QT-44.5 g).

Câu 17 là của TASK-1373.

17. **(non-blocking, chưa có issue; bảng câu hỏi đã gửi session điều phối) Mục c của QT-05b ở bản chép v2.5 (tài khoản còn một cặp đang khóa tạm thì hiện Tạm khóa ở màn hình Người dùng) sau khi bỏ QT-05b nằm ở quy tắc nào?**
   Why it matters: bình luận của BA ghi "bỏ hẳn QT-05b" nhưng chỉ kể ba việc bị bỏ (cộng lần sai trong 1 giờ, chờ 5 giây, email); trạng thái Tạm khóa là hệ quả của QT-05 và đang được US-06 dùng.
   Best guess: giữ nguyên trạng thái Tạm khóa; TASK-1373 không chạm tới. `docs/product` giữ chữ mục c kèm ghi chú.

Last synced: 2026-12-28
