```yaml
user_story:
  id: US-05-doi-mat-khau-va-ho-so-cua-toi
  group: fin-01
  title: "Đổi mật khẩu và trang Hồ sơ của tôi: xem hồ sơ, sửa số điện thoại và pháp nhân mặc định, kết thúc phiên của mình"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-02-doi-mat-khau-va-xem-ho-so-cua-minh.md
    sequence: "docs/product/release-0/fin-01/sequences.md#3-đổi-mật-khẩu, #11-hồ-sơ-của-tôi"
    rules: "FIN-01 QT-03, QT-04 c, QT-05 e f, QT-07 c, QT-08 a c, QT-33, QT-46.5; Bảng 3.3d (dòng Đổi mật khẩu), Bảng 3.6, Bảng 4.4 trong rules.md và file use case. TASK-1369: QT-08 b và Bảng 4.4 dòng 4 theo repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 22596f2 (2026-12-25); bước 2, bước 3 và H3b đã chép vào file use case"
    figma: "382:732; TASK-1349: 739:82245 (modal Đổi mật khẩu, trong khung 739:81982), 736:345715 (đổi mật khẩu lần đầu; tablet 736:345774, mobile 736:345827)"
    latest_spec: "TASK-1348: repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md commit 22596f2: mục 4.2 luồng đổi mật khẩu bước 2, ngoại lệ 2a đến 2e, Bảng 4.2b; mục 6 dòng 8 và dòng 22 f (bản chép ở use_case còn là v2.39: đã có dòng 8, chưa có thứ tự kiểm ở bước 2 và vế ô chỉ có khoảng trắng). TASK-1349: cùng commit 22596f2: mục 4.2 luồng đổi mật khẩu bước 1 đến 4, ngoại lệ 1a, 2a đến 2e; mục 6 dòng 8, dòng 19 (c đến g), dòng 22 f; MSG-CHUNG-37; mục 4.1 luồng đăng xuất và bước 6a"
  tasky: TASK-1134, TASK-1144, TASK-1348, TASK-1349, TASK-1369
  in_scope: "Biểu đồ 3 (mọi nhánh, gồm 1a, 2a đến 2e) và biểu đồ 11 trừ khối 'Tài khoản nối với hồ sơ nhân viên': xem hồ sơ, sửa số điện thoại và pháp nhân mặc định (H3a), kết thúc phiên khác của mình. Cả backend và frontend; thay trang đổi mật khẩu tạm của US-02. Bổ sung theo đặc tả v2.39 (TASK-1144): Phần đổi mật khẩu, Hồ sơ của tôi của TASK-1144: nút Đăng xuất trên màn hình đổi mật khẩu lần đầu (4.2, 1a); hộp hỏi lại mật khẩu có nút Hủy giữ dữ liệu (2f); câu khi chưa có hồ sơ nhân viên (H1c). Bug TASK-1348: câu báo dưới từng ô của biểu mẫu đổi mật khẩu sau một lần bấm Lưu (2e cùng 2b đến 2d, mục 6 dòng 8); chỉ sửa frontend. Bug TASK-1349: đổi mật khẩu của người dùng thường thành modal mở từ Hồ sơ của tôi; màn hình đổi mật khẩu lần đầu của người dùng mật khẩu tạm ra ngoài khung app, có nút Đăng xuất (1a); bố cục, chữ và trạng thái theo Figma và đặc tả 22596f2; chỉ sửa frontend. Sửa bug TASK-1369 (đặc tả ngày 2026-12-25, 4.2 bước 2): ô Pháp nhân mặc định ở Hồ sơ của tôi luôn có lựa chọn trống ở đầu danh sách, để trống rồi lưu được; chỉ sửa frontend, máy chủ đã nhận giá trị trống."
  out_of_scope: "Danh sách mật khẩu phổ biến của QT-03 b: không làm, theo quyết định của chủ dự án ngày 2026-12-09 (lệch đặc tả, cần báo BA). Số CCCD, mã số thuế, số BHXH, tài khoản nhận lương dạng che và các dòng trạng thái đề nghị H1a, H1b (US-09, khi có dữ liệu và đề nghị đổi tài khoản lương). Dòng 'Người giữ quỹ của' (FIN-02). Nhánh 2f hộp hỏi lại mật khẩu (đã làm ở US-03; US-05 chỉ kiểm thêm nút Hủy theo v2.39). Cấp lại mật khẩu tạm và đổi email (US-06). Xem và kết thúc phiên của người khác (US-08). Chế độ chỉ xem của trang Hồ sơ của tôi cho người đã nghỉ việc mà tài khoản còn mở (QT-43.4 e, đặc tả ngày 2026-12-25, TASK-1313): làm ở US-02, case H51, E66, E67, R41, R45, R46 của TC-02; với người này việc sửa hồ sơ, đổi mật khẩu và kết thúc phiên khác bị máy chủ từ chối, còn các criterion của story này áp dụng cho người chưa nghỉ việc. TASK-1369: (1) ô Pháp nhân mặc định ở biểu mẫu Sửa người dùng làm cùng nhánh này, ghi ở US-06 (case H27 của TC-06); (2) câu báo H3b đã sửa ở PR #179 (tham chiếu TASK-1356)."
  depends_on: [US-02-dang-nhap-va-dang-xuat, US-03-kiem-quyen-va-chuyen-phap-nhan, US-04-cai-dat-ban-dau-va-thong-bao]
  acceptance_criteria:
    - "Đổi mật khẩu thành công thì mật khẩu mới dùng được, trạng thái phải đổi mật khẩu được bỏ, có dòng nhật ký không chứa mật khẩu, chủ tài khoản nhận email bảo mật, mọi phiên kết thúc kể cả phiên đang dùng, và màn hình về trang đăng nhập với câu báo đăng nhập lại (Chính, QT-07 c, QT-46.5)"
    - "Mật khẩu hiện tại sai thì không lưu, hiện câu báo 2a và được đếm chung với đăng nhập sai theo IP của phiên; lần thứ năm khóa tạm, và trong lúc khóa tạm màn hình này không kiểm mật khẩu (2a, QT-05 e f)"
    - "Mật khẩu mới bị từ chối với đúng câu báo của từng trường hợp: ngoài 8 đến 128 ký tự hoặc thiếu chữ, thiếu số; hai lần nhập khác nhau; trùng mật khẩu hiện tại; bỏ trống ô (2b đến 2e, QT-03 a c)"
    - "Người đang dùng mật khẩu tạm mở màn hình khác thì được đưa về trang đổi mật khẩu với câu báo 1a; đổi xong thì dùng Finny bình thường sau khi đăng nhập lại (1a, QT-04 c)"
    - "Trang Hồ sơ của tôi không cần ô quyền nào và hiện: email, họ tên, số điện thoại, pháp nhân mặc định, lần đăng nhập thành công trước lần đang dùng (hoặc 'Chưa có'), phòng ban, chức danh và 'Trưởng phòng của' ở từng pháp nhân có hồ sơ, vai trò tại từng pháp nhân kèm ghi chú của vai trò Xem báo cáo, và các phiên đang mở (biểu đồ 11, QT-33)"
    - "Sửa số điện thoại và pháp nhân mặc định được lưu kèm dòng nhật ký; số điện thoại sai nhận câu báo H3a; pháp nhân mặc định chỉ nhận pháp nhân đang hoạt động mà mình có vai trò, kể cả khi gọi thẳng máy chủ (H3a, QT-08 a c)"
    - "Kết thúc một phiên khác của mình sau khi xác nhận: phiên đó bị từ chối từ yêu cầu kế tiếp, có dòng nhật ký, phiên đang dùng không đổi; không kết thúc được phiên của người khác bằng đường này (biểu đồ 11)"
    - "v2.39 4.2 2f: hộp hỏi lại mật khẩu có nút Xác nhận và Hủy; Hủy thì không lưu và dữ liệu trên biểu mẫu giữ nguyên (2f, QT-03b)"
    - "v2.39 4.2 H1c: người chưa có hồ sơ nhân viên thấy câu H1c ở bảng Hồ sơ nhân viên của Hồ sơ của tôi (H1c)"
    - "TASK-1348: một lần bấm Lưu ở biểu mẫu đổi mật khẩu hiện cùng lúc mọi ô sai, mỗi ô một câu ngay dưới ô đó: ô nào trống cũng có câu 2e mang tên ô theo Bảng 4.2b (kể cả khi hai hoặc ba ô cùng trống); ô đã nhập vẫn được kiểm khi ô khác trống (2b; 2d khi ô hiện tại và ô mới đều đã nhập; 2c khi hai ô mật khẩu mới đều đã nhập); ô chỉ có khoảng trắng không phải ô trống; còn ô sai thì không gửi lên máy chủ, số lần sai không tăng (2e, 2b đến 2d, mục 6 dòng 8 và dòng 22 f)"
    - "TASK-1349: nút Đổi mật khẩu ở Hồ sơ của tôi mở modal theo Figma ngay trên trang, không chuyển trang: tiêu đề, dòng mô tả, ba ô bắt buộc có nút Hiện mật khẩu, nút Hủy và Lưu; câu báo của từng ô và của máy chủ (2a, khóa tạm, lỗi khác) hiện trong modal, modal giữ mở cùng dữ liệu đã nhập; đổi thành công thì như criterion đầu (luồng đổi mật khẩu bước 1 đến 4, 2a đến 2e, mục 6 dòng 19 c e, dòng 22 f)"
    - "TASK-1349: đóng modal bằng Hủy hoặc Esc: chưa nhập gì thì đóng ngay; đã nhập thì hỏi trước, Ở lại giữ nguyên dữ liệu, Vẫn rời đi đóng và bỏ dữ liệu; nút Back của trình duyệt khi đã nhập cũng hỏi như vậy, F5 dùng hộp cảnh báo của trình duyệt (mục 6 dòng 19 f g, MSG-CHUNG-37)"
    - "TASK-1349: người đang dùng mật khẩu tạm thấy màn hình đổi mật khẩu lần đầu theo Figma, ngoài khung app (không menu, không thanh đầu), ở cỡ desktop, tablet và mobile: email, câu 1a, ba ô, gợi ý dưới ô Mật khẩu mới, nút Lưu và nút Đăng xuất (1a, 4.1 bước 5a)"
    - "TASK-1349: Đăng xuất ở màn hình đổi mật khẩu lần đầu kết thúc phiên đang dùng và về màn hình đăng nhập; mật khẩu tạm giữ nguyên, lần đăng nhập sau vẫn bị buộc đổi; đang nhập dở thì hỏi trước như luồng đăng xuất (1a, 4.1 luồng đăng xuất bước 2 và 3)"
    - "TASK-1349: mở thẳng địa chỉ /change-password: người dùng mật khẩu tạm thấy màn hình đổi mật khẩu lần đầu; người dùng khác về Hồ sơ của tôi với modal mở sẵn; người đã nghỉ việc ở mọi pháp nhân về Hồ sơ của tôi, không có nút Đổi mật khẩu và không có modal (1a, QT-43.4 e)"
    - "TASK-1369: ô Pháp nhân mặc định luôn có một lựa chọn trống ở đầu danh sách, kể cả khi đang có giá trị; sau đó chỉ có các pháp nhân đang hoạt động mà mình có vai trò; chọn được bằng chuột và bàn phím. Để trống rồi lưu thì hợp lệ, chỉ hiện câu lưu thành công, và lần đăng nhập sau vào pháp nhân đang hoạt động đầu tiên theo mã mà mình có vai trò, không hiện câu nào (bước 2, QT-08 b, Bảng 4.4 dòng 4)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có route đổi mật khẩu, hồ sơ của mình, danh sách phiên và kết thúc phiên; trang đổi mật khẩu ở frontend mới là trang tạm"
      - "Chính sách mật khẩu đang là 8 đến 72 ký tự; đặc tả là 8 đến 128"
      - "Lần đăng nhập thành công trước lần đang dùng chưa được trả về (lượt đăng nhập đã được ghi từ US-02)"
      - "Frontend chưa xử lý mã lỗi phải đổi mật khẩu; menu tài khoản chưa có mục Hồ sơ của tôi"
      - "Chưa có mẫu email bảo mật 'mật khẩu đã đổi'"
      - "v2.39: chưa có câu H1c"
      - "TASK-1348: biểu mẫu đổi mật khẩu chỉ hiện câu 2e dưới ô trống đầu tiên (các ô trống khác chỉ tô đỏ) và bỏ qua 2b, 2c, 2d khi còn ô trống (sai sót khi code, bài học L-008)"
      - "TASK-1349: đổi mật khẩu đang là trang riêng /change-password trong khung app, nút gửi ghi Đổi mật khẩu, có đường Quay lại Hồ sơ của tôi; chưa có modal, nút Hủy và câu hỏi khi rời biểu mẫu đã nhập"
      - "TASK-1349: người dùng mật khẩu tạm thấy trang đó trong khung app (có menu và thanh đầu), trên trang chưa có nút Đăng xuất"
      - "TASK-1349: câu 2a của máy chủ hiện ở khung báo đầu biểu mẫu, Figma đặt dưới ô Mật khẩu hiện tại"
      - "TASK-1369: ô Pháp nhân mặc định ở Hồ sơ của tôi chỉ có lựa chọn trống khi ô đang trống; đang có giá trị thì không bỏ chọn được. Nguyên nhân: tài liệu thay đổi, bản đặc tả v2.39 lúc code chưa nói tới lựa chọn trống"
    last_verified: 2026-12-26
```

## Open questions for PO

1. **(non-blocking) "Thiết bị" trong câu hỏi kết thúc phiên ("Kết thúc phiên trên Điện thoại, IP ...") suy ra thế nào?**
   Why it matters: phiên chỉ lưu chuỗi trình duyệt gửi lên.
   Best guess: phân loại đơn giản từ chuỗi đó thành Điện thoại, Máy tính bảng hoặc Máy tính, kèm tên trình duyệt.

2. **(non-blocking, TASK-1348, chưa có issue hỏi BA) Ô Mật khẩu mới trống mà ô Nhập lại mật khẩu mới đã nhập (kể cả chỉ có khoảng trắng) thì ô Nhập lại có hiện câu 2c không?**
   Why it matters: 2c và mục 6 dòng 22 f chỉ nói "hai lần nhập khác nhau", không nói trường hợp một trong hai ô chưa nhập; mục 6 dòng 8 đòi mỗi ô sai một câu.
   Best guess: không hiện, theo cách làm đã chốt cho TASK-1348: 2c chỉ xét khi cả hai ô mật khẩu mới đã nhập, ô trống đã có câu 2e của nó (TC R06).

3. **(non-blocking, TASK-1349, không hỏi BA: chủ dự án quyết ngày 2026-12-26 làm theo đặc tả) Figma chỉ vẽ modal ở trạng thái báo lỗi, không có trạng thái mặc định.**
   Why it matters: không rõ dòng gợi ý dưới ô Mật khẩu mới có hiện trong modal không.
   Best guess: giữ dòng gợi ý như màn hình đổi mật khẩu lần đầu; bấm ra ngoài modal không đóng, như mọi hộp khác của Finny.
4. **(non-blocking) TASK-1369: "lựa chọn trống" ở đầu danh sách Pháp nhân mặc định là một dòng trắng không có chữ, hay có chữ (ví dụ "Không chọn")?** Chưa tạo issue ở finny-tai-lieu-ba.
   Why it matters: dòng không có chữ thì trình đọc màn hình không đọc được tên của dòng đó; người dùng chỉ nghe "trống" hoặc không nghe gì. Có chữ thì phải thêm câu mới vào bản tiếng Việt và tiếng Anh.
   Best guess: dòng trắng không có chữ, đúng nguyên văn "lựa chọn trống" của bước 2 và Bảng 4.4 dòng 4, giống dòng trống đang hiện khi ô chưa có giá trị.

Last synced: 2026-12-26
