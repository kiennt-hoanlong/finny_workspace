Last run: 2026-12-28 (H12, H13, E10 đến E12; các case khác chạy ngày 2026-12-10)
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-03-chuyen-phap-nhan-lam-viec.md, docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập, #4-chuyển-pháp-nhân-làm-việc -->

Dữ liệu chung: hai pháp nhân đang hoạt động Hoàn Long và Mindra. Người dùng A giữ vai trò ở cả hai. Ma trận quyền do từng case tự dựng (chưa có ma trận nạp sẵn). Route dùng để thử quyền là quản trị người dùng (`/users`, hàng FIN-01).

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | Biểu đồ 2 | Vai trò của A ở Hoàn Long có ô Xem của FIN-01; A xem danh sách người dùng | Được phép | PASS |
| H02 | QT-26 a | A giữ hai vai trò ở Hoàn Long, một vai trò có ô Xem, vai trò kia có ô Tạo của FIN-01 | A xem được và tạo được người dùng | PASS |
| H03 | QT-33 d | A đang đăng nhập và chưa có ô Tạo; quản trị bật ô Tạo cho vai trò của A | Yêu cầu tạo kế tiếp của A được phép, không cần đăng nhập lại | PASS |
| H04 | Chính | A bấm tên pháp nhân trên thanh trên cùng, chọn Mindra | Phiên ghi Mindra; thanh trên cùng hiện Mindra; menu và quyền theo vai trò của A ở Mindra | PASS |
| H05 | QT-26 | Ở Hoàn Long vai trò của A có ô Xem FIN-03, ở Mindra thì không; A chuyển sang Mindra rồi về Hoàn Long | Ở Mindra menu không có mục của FIN-03; về Hoàn Long mục này có lại | PASS |
| H06 | 1a | B chỉ có vai trò ở một pháp nhân | Tên pháp nhân trên thanh trên cùng là chữ, không bấm được | PASS |
| H07 | 3c | A chọn một pháp nhân đang ngừng hoạt động mà mình còn vai trò | Chuyển được; thanh trên cùng có nhãn Đang ngừng hoạt động; hiện câu báo 3c; các nút ghi bị ẩn | PASS |
| H08 | Chính | A mở danh sách pháp nhân chọn được | Gồm mọi pháp nhân A có vai trò, pháp nhân ngừng hoạt động có nhãn, pháp nhân đang làm việc được đánh dấu; không có pháp nhân A không giữ vai trò | PASS |
| H09 | QT-03b | A gọi một việc được đánh dấu nhạy cảm, nhập đúng mật khẩu trong hộp hỏi lại | Việc được lưu | PASS |
| H10 | QT-29 | Khởi động ứng dụng trên database chưa có ô quyền nào; khởi động lần nữa | Bảng ô quyền có đúng các ô của Bảng 4.11d cho bảy hàng Release 0; lần sau không đổi gì | PASS |
| E01 | QT-33 d | A đang đăng nhập và có ô Xem; quản trị tắt ô đó | Yêu cầu xem kế tiếp của A bị từ chối | PASS |
| E02 | 3b | A mở biểu mẫu ở Hoàn Long, chuyển sang Mindra ở tab khác, rồi bấm Lưu ở tab cũ | Không lưu gì; hiện câu báo 3b. Từ TASK-1379: câu báo theo H12. | PASS |
| E03 | 2a | A đang nhập dở một biểu mẫu rồi chọn pháp nhân khác | Hỏi câu 2a; chọn Ở lại thì không chuyển và dữ liệu còn nguyên; đồng ý thì chuyển | PASS |
| E04 | QT-26 a | Vai trò của A ở Hoàn Long có ô Xem FIN-01, vai trò ở Mindra thì không; A đang làm việc ở Mindra | Yêu cầu xem người dùng bị từ chối, dù ở Hoàn Long A có quyền | PASS |
| E05 | 6b | Vai trò của A tại pháp nhân đang làm việc không có ô quyền nào | Trang chủ hiện câu báo 6b với tên pháp nhân | PASS |
| E06 | QT-03b | Cặp email của A và IP đang khóa tạm; A gọi việc nhạy cảm kèm mật khẩu đúng | Không kiểm mật khẩu, không lưu; hiện câu báo khóa tạm | PASS |
| E07 | QT-29 | Database đang có một ô quyền mà bản đang chạy không biết (của bản mới hơn), kèm dòng ma trận dùng ô đó; khởi động lại | Ô đó và dòng ma trận còn nguyên; thứ tự các ô của bản đang chạy được sắp lại | PASS |
| E08 | Biểu đồ 2 | Người đang dùng mật khẩu tạm, không có ô quyền, gọi một việc cần ô quyền | Nhận yêu cầu đổi mật khẩu trước; không có dòng nhật ký Bị từ chối | PASS |
| E09 | QT-03b | Mật khẩu của A có ký tự tiếng Việt; A xác nhận một việc nhạy cảm bằng mật khẩu đó | Việc được lưu | PASS |
| R01 | Biểu đồ 2 | A không có ô Xem FIN-01, gọi thẳng máy chủ để xem người dùng | Bị từ chối; có một dòng nhật ký Bị từ chối ghi người làm, pháp nhân đang làm việc, đường dẫn, việc bị từ chối và lý do thiếu quyền | PASS |
| R02 | QT-30 a | Vai trò của A có ô Tạo FIN-01 nhưng không có ô Xem; A tạo người dùng | Bị từ chối | PASS |
| R03 | 3a | Vai trò của A ở Mindra vừa bị gỡ; A chọn Mindra | Không chuyển, phiên giữ Hoàn Long; hiện câu báo 3a; danh sách không còn Mindra | PASS |
| R04 | QT-08 a | A gọi thẳng máy chủ để chuyển sang pháp nhân mình không có vai trò, và sang một mã không tồn tại | Cả hai bị từ chối cùng một cách; phiên không đổi | PASS |
| R05 | QT-16.2 a | A đang ở pháp nhân ngừng hoạt động, gọi thẳng máy chủ một yêu cầu ghi dù có ô quyền | Bị từ chối, không lưu gì | PASS |
| R06 | QT-03b | A gọi việc nhạy cảm với mật khẩu sai; lặp tới lần thứ năm | Mỗi lần không lưu và hiện câu báo 2f của UC 4.2; lần thứ năm khóa tạm cặp email và IP như đăng nhập sai | PASS |
| R07 | QT-03b | A gọi thẳng máy chủ việc nhạy cảm, không kèm mật khẩu | Bị từ chối, không lưu | PASS |
| R08 | 5b | Người có phiên không có pháp nhân đang làm việc gọi một việc cần ô quyền | Bị từ chối | PASS |
| R09 | QT-31 | Tài khoản mang quyền ADMIN cũ nhưng không có ô quyền nào gọi quản trị người dùng | Bị từ chối: quyền cũ không còn tác dụng trên các route này | PASS |
| H11 | 2a | v2.39. Đang nhập dở biểu mẫu, chọn pháp nhân khác | Hộp hỏi có hai nút Ở lại và Vẫn chuyển; Vẫn chuyển thì bỏ dữ liệu và chuyển | PASS |
| H12 | 3b | TASK-1379. A mở biểu mẫu ở Mindra và nhập dữ liệu; ở tab khác chuyển sang Hoàn Long; bấm Lưu ở tab cũ | Không lưu gì; hiện "Pháp nhân đang làm việc đã đổi sang Hoàn Long ở tab khác. Hãy chọn lại Mindra trên thanh trên cùng rồi bấm Lưu lại"; dữ liệu đã nhập còn nguyên; tab cũ vẫn ghi Mindra | PASS |
| H13 | 3b, 2a | TASK-1379. Sau H12, biểu mẫu nằm trên trang: chọn lại Mindra trên thanh trên cùng rồi bấm Lưu | Phiên về Mindra; không hỏi, không rời trang, dữ liệu còn nguyên; lưu được | PASS |
| E10 | 3b | TASK-1379. Sau H13, chọn Mindra lần nữa | Không gửi yêu cầu nào | PASS |
| E11 | 2a | TASK-1379. Sau H12, chọn Hoàn Long thay vì Mindra | Vẫn hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn chuyển pháp nhân?" | PASS |
| E12 | 3b | TASK-1379. Như H12 nhưng không đọc được pháp nhân mới của phiên | Không lưu gì; hiện câu chung "Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang" | PASS |

Cách chạy ngày 2026-12-09: các case H04, H06, H07, H08, E03, E05, R03 chạy trên Chrome thật qua `pw`, với backend và frontend trên database riêng `finny_release`; ảnh chụp ở `artifacts/`. Mọi case phía máy chủ chạy qua HTTP trên Postgres thật trong `finny_be/test/access.e2e-spec.ts`. Các case chưa có màn hình thật để bấm (H05 menu theo quyền, H09, E06, R06, R07 hộp hỏi lại mật khẩu, E02 câu báo 3b) kiểm bằng test của frontend cùng test e2e của máy chủ, vì các màn hình FIN-01 dùng chúng thuộc story sau.

Cách chạy ngày 2026-12-28 (TASK-1379): H12 và H13 chạy trên Chrome với máy chủ và Postgres thật, trên hộp Sửa người dùng (phải đóng hộp mới chọn lại được) và trang Thêm đối tác; ảnh ở `artifacts/H12-*`, `artifacts/H13-*`. E10 đến E12 chạy bằng test của frontend (`company-switcher.test.tsx`).
