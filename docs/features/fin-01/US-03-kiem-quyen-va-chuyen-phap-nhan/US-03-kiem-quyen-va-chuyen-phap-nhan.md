```yaml
user_story:
  id: US-03-kiem-quyen-va-chuyen-phap-nhan
  group: fin-01
  title: "Kiểm quyền theo vai trò tại pháp nhân đang làm việc và chuyển pháp nhân làm việc"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-03-chuyen-phap-nhan-lam-viec.md
    sequence: "docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập, #4-chuyển-pháp-nhân-làm-việc"
    rules: "FIN-01 QT-03b, QT-08, QT-16.2, QT-26 a b, QT-29, QT-30 a, QT-33 d, QT-34 h; UC 4.1 nhánh 6b"
    figma: "382:906"
  tasky: TASK-1132, TASK-1141, TASK-1379
  in_scope: "Biểu đồ 2 từ bước 'Phiên còn hiệu lực' trở đi và toàn bộ biểu đồ 4 (UC 4.3, nhánh 1a, 2a, 3a, 3b, 3c), cả backend và frontend. Danh mục ô quyền dùng chung và đồng bộ vào DB. Các route quản trị người dùng chuyển từ quyền ADMIN cũ sang ô quyền FIN-01. Hộp hỏi lại mật khẩu dùng chung (QT-03b). Nhánh 6b của UC 4.1. Bổ sung theo đặc tả v2.39 (TASK-1141): Phần chuyển pháp nhân của TASK-1141: hộp hỏi khi đang nhập dở có nút Ở lại và Vẫn chuyển (4.3, 2a); chọn được pháp nhân khi chỉ còn vai trò ở pháp nhân ngừng hoạt động (Điều kiện trước của 4.3)."
  out_of_scope: "Ma trận quyền nạp sẵn và tám tài khoản ban đầu (US-04). Màn hình sửa ma trận, gán vai trò (US-08). Khóa cứng của từng việc cụ thể ở Bảng 3.1a (story của việc đó tự kiểm, story này chỉ cấp cách ghi dòng Bị từ chối). Phạm vi phòng ban của vai trò Quản lý (QT-26 d) và hai ngoại lệ của Tổng giám đốc (QT-26 b), thuộc phân hệ có dữ liệu đó. Bốn việc vẫn chạy khi pháp nhân ngừng hoạt động (QT-16.3, US-06 và US-09). Bỏ cột `users.role` (release sau). Module sản phẩm mẫu giữ nguyên cách kiểm cũ."
  depends_on: [US-01-nhat-ky-truy-cap, US-02-dang-nhap-va-dang-xuat]
  acceptance_criteria:
    - "Quyền của một người là tổng ô quyền đang bật của các vai trò người đó giữ tại pháp nhân đang làm việc, tính lại ở mỗi yêu cầu: đổi ma trận có hiệu lực từ thao tác kế tiếp, không cần đăng nhập lại (biểu đồ 2, QT-26 a, QT-33 d)"
    - "Thiếu ô quyền thì yêu cầu bị từ chối dù gọi thẳng máy chủ, có một dòng nhật ký Bị từ chối ghi đường dẫn, việc bị từ chối và lý do; muốn làm việc khác Xem trên một phân hệ thì phải có cả ô Xem (biểu đồ 2, QT-30 a, QT-34 h)"
    - "Màn hình chỉ hiện mục menu và nút của những ô quyền người dùng có (đã có cơ chế và test, các màn hình FIN-01 dùng nó thuộc story sau; menu chỉ cập nhật sau khi tải lại trang, chuyển pháp nhân hoặc đăng nhập lại); vai trò không có ô quyền nào thì trang chủ hiện câu báo 6b (QT-26, UC 4.1 6b)"
    - "Người dùng chuyển được sang pháp nhân khác mà mình có vai trò; phiên ghi pháp nhân mới, menu và quyền đổi theo vai trò ở đó; chỉ có vai trò ở một pháp nhân thì tên pháp nhân là chữ không bấm được (Chính, 1a, QT-08 a)"
    - "Vai trò ở pháp nhân vừa chọn đã bị gỡ thì không chuyển, hiện câu báo 3a và danh sách được cập nhật; đang nhập dở biểu mẫu thì hỏi lại trước khi chuyển (3a, 2a)"
    - "Yêu cầu ghi mang theo pháp nhân lúc mở biểu mẫu; pháp nhân của phiên đã khác thì không lưu gì và hiện câu báo 3b (3b, QT-08 d e)"
    - "Pháp nhân ngừng hoạt động vẫn chọn được để xem: có nhãn Đang ngừng hoạt động và câu báo 3c, các nút ghi bị ẩn, mọi yêu cầu ghi dữ liệu của pháp nhân đó bị máy chủ từ chối (3c, QT-16.2 a)"
    - "Việc được đánh dấu nhạy cảm chỉ được lưu khi người làm nhập đúng mật khẩu đang dùng của mình trong hộp hỏi lại; nhập sai thì không lưu và lần sai được đếm như đăng nhập sai; mật khẩu có ký tự tiếng Việt vẫn xác nhận được (QT-03b)"
    - "Danh mục ô quyền được đồng bộ vào database lúc khởi động, chỉ thêm và sắp lại thứ tự, không xóa ô của bản mới hơn (QT-29)"
    - "v2.39 4.3 2a: hộp hỏi khi chuyển pháp nhân lúc nhập dở có nút Ở lại và Vẫn chuyển; Vẫn chuyển thì bỏ dữ liệu đang nhập và chuyển (2a)"
    - "TASK-1379, 3b: tab khác đã chuyển pháp nhân thì yêu cầu ghi ở tab cũ không lưu gì, câu báo nêu pháp nhân mới và pháp nhân cần chọn lại, dữ liệu đã nhập còn nguyên; chọn lại trên thanh trên cùng thì phiên quay về, không hỏi và giữ biểu mẫu (đặc tả ngày 2026-12-25). Biểu mẫu dạng hộp phải đóng mới chọn lại được"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có danh mục ô quyền; bảng `permissions`, `role_permissions` đã có nhưng chưa nơi nào đọc"
      - "Quyền đang kiểm bằng `users.role` (ADMIN, USER), không theo vai trò tại pháp nhân"
      - "Chưa có route lấy danh sách pháp nhân chọn được và route chuyển pháp nhân; yêu cầu ghi chưa mang pháp nhân"
      - "Chưa nơi nào gọi hàm ghi dòng Bị từ chối của US-01"
      - "Thanh trên cùng chưa hiện pháp nhân đang làm việc; menu chưa theo quyền; chưa có hộp hỏi lại mật khẩu"
      - "Sau story này chưa ai có ô quyền nào cho tới khi US-04 nạp ma trận: test tự dựng ma trận, môi trường dev chưa quản trị người dùng được trong khoảng đó"
      - "v2.39: hộp hỏi chuyển pháp nhân chưa có nút Vẫn chuyển"
    last_verified: 2026-12-10
```

## Open questions for PO

1. **(non-blocking) Làm US-04 (nạp ma trận và tài khoản ban đầu) trước hay sau story này?**
   Why it matters: story này bỏ quyền ADMIN cũ trên các route quản trị người dùng; cho tới khi ma trận được nạp thì không tài khoản nào trên dev tạo hay sửa người dùng được.
   Best guess: giữ thứ tự, làm US-04 ngay sau; hai story lên dev cùng một lần merge.

2. **(non-blocking) Module sản phẩm mẫu có theo ma trận quyền không?**
   Why it matters: sản phẩm không có trong danh mục phân hệ của Release 0, nên không có ô quyền nào cho nó.
   Best guess: giữ nguyên cách kiểm ADMIN cũ cho module mẫu này tới khi nó bị gỡ.

3. **(non-blocking) Việc nào được coi là "nhạy cảm" trong story này?**
   Why it matters: QT-03b liệt kê năm nhóm việc, đều thuộc các story sau (đổi email người khác, mở khóa, gán vai trò, lưu ma trận, đổi tài khoản lương).
   Best guess: story này làm phần dùng chung (đánh dấu route, kiểm mật khẩu, hộp hỏi lại ở màn hình) và kiểm bằng test; các story sau gắn vào việc của mình.

Last synced: 2026-12-28
