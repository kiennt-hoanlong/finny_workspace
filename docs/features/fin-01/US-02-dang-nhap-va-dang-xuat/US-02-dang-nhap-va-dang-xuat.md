```yaml
user_story:
  id: US-02-dang-nhap-va-dang-xuat
  group: fin-01
  title: "Đăng nhập và đăng xuất: phiên 12 giờ hoặc 30 phút, lượt đăng nhập, khóa tạm theo email và IP"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md
    sequence: "docs/product/release-0/fin-01/sequences.md#1-đăng-nhập"
    rules: "FIN-01 QT-01, QT-03 f, QT-05 a đến d và g, QT-06, QT-07 a b f, QT-08 a b, QT-10 b, QT-43.4; FIN-21 Bảng 4.2 dòng 12 và 19"
    figma: "382:706"
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md mục 4.1, bản ngày 2026-12-22 (bản chép ở use_case còn là v2.39)"
  tasky: TASK-1131, TASK-1141, TASK-1235, TASK-1237, TASK-1238
  in_scope: "Luồng chính, luồng đăng xuất và các nhánh 2a, 2b, 3a đến 3e, 5a (phần chặn), 5b đến 5d, 6a của UC 4.1, cả backend và màn hình đăng nhập. Gỡ luồng tự đăng ký bằng OTP và route xóa người dùng. Mã truy vết của mỗi request do server sinh. Bổ sung theo đặc tả v2.39 (TASK-1141, TASK-1142): Phần đăng nhập, đăng xuất của TASK-1141: vào pháp nhân ngừng hoạt động để xem khi không còn pháp nhân đang hoạt động (5b, QT-08 b); câu 5a, 5b, 5c mới; nút Đăng nhập mờ khi email đang khóa tạm (3c); câu khóa tạm lấy số lần theo cấu hình; ô Email giữ địa chỉ khi phiên hết hạn (6a); hỏi trước khi đăng xuất khi còn biểu mẫu chưa lưu; nút Hiện mật khẩu, Ẩn mật khẩu. Sửa chữ màn hình đăng nhập theo đặc tả ngày 2026-12-22 (TASK-1235 mục 2 và 3, TASK-1238), chỉ frontend, cả tiếng Việt và tiếng Anh: câu 3b không còn nhắc việc gửi email; dòng 2a thêm câu cho quản trị viên duy nhất; ô Email và ô Mật khẩu có chữ gợi ý. Đã chốt ngày 2026-12-23: dòng 2a theo đúng chữ đặc tả, không có dấu chấm cuối câu; Expected của TASK-1235 có dấu chấm, mô tả PR phải nêu điểm khác này."
  out_of_scope: "Màn hình đổi mật khẩu và trang Hồ sơ của tôi (US-05; story này chỉ chặn và chuyển hướng tới đó). Gửi email khóa tạm (US-04; story này chỉ xếp tin vào hàng chờ). 6b, kiểm quyền từng màn hình và chuyển pháp nhân trong phiên (US-03). Cấp mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm và QT-05 h (US-06). QT-05 e f ở đổi mật khẩu và hỏi lại mật khẩu (US-05, US-03). Xem và kết thúc phiên của người khác (US-08). Xóa lượt đăng nhập hết hạn lưu (US-09). Bỏ cột `users.role`, `emailVerifiedAt` (US-03 và release sau). Nhánh 3f, QT-05b (email khi một email bị sai 20 lần trong 1 giờ, thuộc TASK-1142): không làm. Chủ dự án quyết định ngày 2026-12-10: email khóa tạm khi sai 5 lần ở màn hình đăng nhập (QT-05 b) là đủ cảnh báo; lệch đặc tả, cần báo BA. Cách đăng nhập của mỗi lượt (QT-06 e, TASK-1142): làm cùng đăng nhập qua Lark ở FIN-04, vì hiện chỉ có đăng nhập bằng mật khẩu (chủ dự án quyết định ngày 2026-12-10); TASK-1142 đánh dấu bị chặn. Đổi \"pháp nhân\" thành \"công ty\" ở câu 5b (TASK-1237) và ở hai dòng giới thiệu bên trái màn hình đăng nhập (TASK-1235 mục 1): không làm, đã chốt ngày 2026-12-23. Lý do: BA thống nhất dùng \"pháp nhân\" trên toàn FIN-01 từ ngày 2026-12-22 (https://github.com/anhdt-mindra/finny-tai-lieu-ba/issues/47#issuecomment-7935477395), đặc tả ngày 2026-12-22 ghi câu 5b với \"pháp nhân\" đúng như code đang có; hai bug tạo ngày 2026-12-21, trước khi đổi. Mô tả PR phải nêu lý do này. Các điểm đặc tả ngày 2026-12-22 đổi so với bản chép v2.39 mà không thuộc ba task trên: không làm ở story này, chưa đối chiếu hết với code (2b bỏ trống cả hai ô; 3d câu khóa do nghỉ việc; 3f ngưỡng 5 lần và chờ thêm 5 giây; 5b câu không có quyền khi mở thẳng màn hình khác; 5c và dòng nhắc cạnh ô Email đổi \"công ty\" thành \"pháp nhân\", code còn ghi \"công ty\"; 6a câu phiên kết thúc vì đổi vai trò và nút Back; 4.2 bước 2a, 2f: lần sai thứ 5 ở màn hình đổi mật khẩu và hộp hỏi lại mật khẩu hiện câu 3b, code đang hiện câu 3c)."
  depends_on: [US-01-nhat-ky-truy-cap]
  acceptance_criteria:
    - "Đăng nhập đúng email và mật khẩu (email không phân biệt hoa thường) tạo phiên với pháp nhân đang làm việc, ghi lượt thành công và một dòng nhật ký Đăng nhập, rồi mở trang sau đăng nhập hiện có; trang chủ theo pháp nhân chưa có (Chính, QT-01, QT-06)"
    - "Mọi lần đăng nhập không thành nhận đúng câu báo của nhánh, có lượt thất bại kèm lý do và không có phiên; email không có tài khoản và mật khẩu sai không phân biệt được qua câu báo, mã lỗi hay thời gian trả lời (2b, 3a, 3d, 3e)"
    - "Sai 5 lần liên tiếp từ một IP thì cặp email và IP bị khóa tạm 15 phút, kể cả email không có tài khoản và khi các lần sai gửi cùng lúc; bộ đếm đã tới ngưỡng mà chưa có khóa thì lần thử kế tiếp tự khóa; trong lúc khóa mật khẩu đúng cũng bị từ chối; phiên đang mở và IP khác không bị ảnh hưởng; có dòng nhật ký Khóa tạm và một tin báo chủ tài khoản trong hàng chờ, nhiều nhất một tin mỗi giờ (3b, 3c, QT-05 a đến d, g)"
    - "Phiên hết hạn sau 12 giờ hoặc 30 phút không thao tác; phiên hết hạn hoặc bị kết thúc thì thao tác kế tiếp trong ứng dụng đưa người dùng về màn hình đăng nhập với câu báo 6a; tải lại cả trang thì về màn hình đăng nhập không kèm câu báo (6a, QT-07 a)"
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
    last_verified: 2026-12-23
```

## Open questions for PO

1. **(non-blocking) "30 phút không thao tác" tính theo yêu cầu nào?**
   Why it matters: nếu màn hình tự tải lại dữ liệu ở nền thì phiên không bao giờ hết hạn vì không thao tác.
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

Last synced: 2026-12-23
