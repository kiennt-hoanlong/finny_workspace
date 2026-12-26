```yaml
user_story:
  id: US-05-doi-mat-khau-va-ho-so-cua-toi
  group: fin-01
  title: "Đổi mật khẩu và trang Hồ sơ của tôi: xem hồ sơ, sửa số điện thoại và pháp nhân mặc định, kết thúc phiên của mình"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-02-doi-mat-khau-va-xem-ho-so-cua-minh.md
    sequence: "docs/product/release-0/fin-01/sequences.md#3-đổi-mật-khẩu, #11-hồ-sơ-của-tôi"
    rules: "FIN-01 QT-03, QT-04 c, QT-05 e f, QT-07 c, QT-08 a c, QT-33, QT-46.5; Bảng 3.3d (dòng Đổi mật khẩu), Bảng 3.6, Bảng 4.4 trong rules.md và file use case"
    figma: "382:732"
    latest_spec: "TASK-1348: repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md commit 22596f2: mục 4.2 luồng đổi mật khẩu bước 2, ngoại lệ 2a đến 2e, Bảng 4.2b; mục 6 dòng 8 và dòng 22 f (bản chép ở use_case còn là v2.39: đã có dòng 8, chưa có thứ tự kiểm ở bước 2 và vế ô chỉ có khoảng trắng)"
  tasky: TASK-1134, TASK-1144, TASK-1348
  in_scope: "Biểu đồ 3 (mọi nhánh, gồm 1a, 2a đến 2e) và biểu đồ 11 trừ khối 'Tài khoản nối với hồ sơ nhân viên': xem hồ sơ, sửa số điện thoại và pháp nhân mặc định (H3a), kết thúc phiên khác của mình. Cả backend và frontend; thay trang đổi mật khẩu tạm của US-02. Bổ sung theo đặc tả v2.39 (TASK-1144): Phần đổi mật khẩu, Hồ sơ của tôi của TASK-1144: nút Đăng xuất trên màn hình đổi mật khẩu lần đầu (4.2, 1a); hộp hỏi lại mật khẩu có nút Hủy giữ dữ liệu (2f); câu khi chưa có hồ sơ nhân viên (H1c). Bug TASK-1348: câu báo dưới từng ô của biểu mẫu đổi mật khẩu sau một lần bấm Lưu (2e cùng 2b đến 2d, mục 6 dòng 8); chỉ sửa frontend."
  out_of_scope: "Danh sách mật khẩu phổ biến của QT-03 b: không làm, theo quyết định của chủ dự án ngày 2026-12-09 (lệch đặc tả, cần báo BA). Số CCCD, mã số thuế, số BHXH, tài khoản nhận lương dạng che và các dòng trạng thái đề nghị H1a, H1b (US-09, khi có dữ liệu và đề nghị đổi tài khoản lương). Dòng 'Người giữ quỹ của' (FIN-02). Nhánh 2f hộp hỏi lại mật khẩu (đã làm ở US-03; US-05 chỉ kiểm thêm nút Hủy theo v2.39). Cấp lại mật khẩu tạm và đổi email (US-06). Xem và kết thúc phiên của người khác (US-08). Nút Đăng xuất trên màn hình đổi mật khẩu lần đầu (v2.39, 4.2 bước 1a): hoãn vì Figma chưa vẽ (TASK-1144 ghi chỉ làm nếu Figma có), đã báo chủ dự án ngày 2026-12-10. Chế độ chỉ xem của trang Hồ sơ của tôi cho người đã nghỉ việc mà tài khoản còn mở (QT-43.4 e, đặc tả ngày 2026-12-25, TASK-1313): làm ở US-02, case H51, E66, E67, R41, R45, R46 của TC-02; với người này việc sửa hồ sơ, đổi mật khẩu và kết thúc phiên khác bị máy chủ từ chối, còn các criterion của story này áp dụng cho người chưa nghỉ việc. Đổi giao diện biểu mẫu đổi mật khẩu: TASK-1349."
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
    last_verified: 2026-12-26
```

## Open questions for PO

1. **(non-blocking) "Thiết bị" trong câu hỏi kết thúc phiên ("Kết thúc phiên trên Điện thoại, IP ...") suy ra thế nào?**
   Why it matters: phiên chỉ lưu chuỗi trình duyệt gửi lên.
   Best guess: phân loại đơn giản từ chuỗi đó thành Điện thoại, Máy tính bảng hoặc Máy tính, kèm tên trình duyệt.

2. **(non-blocking, TASK-1348, chưa có issue hỏi BA) Ô Mật khẩu mới trống mà ô Nhập lại mật khẩu mới đã nhập (kể cả chỉ có khoảng trắng) thì ô Nhập lại có hiện câu 2c không?**
   Why it matters: 2c và mục 6 dòng 22 f chỉ nói "hai lần nhập khác nhau", không nói trường hợp một trong hai ô chưa nhập; mục 6 dòng 8 đòi mỗi ô sai một câu.
   Best guess: không hiện, theo cách làm đã chốt cho TASK-1348: 2c chỉ xét khi cả hai ô mật khẩu mới đã nhập, ô trống đã có câu 2e của nó (TC R06).

Last synced: 2026-12-26
