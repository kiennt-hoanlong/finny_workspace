Last run: 2026-12-26 (chạy R06, R11 đến R16 và E07 của TASK-1348; các case khác giữ kết quả ngày 2026-12-10)
Last synced: 2026-12-26

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-02-doi-mat-khau-va-xem-ho-so-cua-minh.md, docs/product/release-0/fin-01/sequences.md#3-đổi-mật-khẩu, #11-hồ-sơ-của-tôi -->

Cách chạy: H01 đến H09 và R01 đến R07 trên trình duyệt (Chrome, bản dev); E01 đến E06 và R08 đến R10 bằng lời gọi HTTP thật tới máy chủ với Postgres và Redis thật (`finny_be/test/profile.e2e-spec.ts`). R11 đến R16 và E07 (TASK-1348) trên trình duyệt, kèm test frontend `finny_fe/src/features/auth/components/change-password-form.test.tsx`.

Dữ liệu chung: dữ liệu của script cài đặt (hai pháp nhân, tám tài khoản). Người dùng A là Trưởng bộ phận QC, đã có mật khẩu riêng, có vai trò ở Mindra.

Coverage của phần bổ sung TASK-1348 (R06 sửa lời, R11 đến R16, E07), viết 2026-12-26 theo đặc tả finny-tai-lieu-ba 22596f2: 4.2 ngoại lệ 2a đến 2e, Bảng 4.2b, mục 6 dòng 8 và dòng 22 f. "Hợp lệ" là mật khẩu đạt luật 2b và khác mật khẩu hiện tại; "câu 2e của ô" là câu 2e mang tên ô đó theo Bảng 4.2b, nằm ngay dưới ô. R06 giữ ID, lời cũ (PASS ngày 2026-12-10): "Bỏ trống một trong ba ô mật khẩu; ô trống tô đỏ, hiện câu báo 2e với tên ô đó; số lần sai không tăng". Các case cũ của file chưa có bảng coverage.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Bảng quyết định | Số ô trống cùng lúc: một (từng ô trong ba ô), hai, ba | 5/5 cột | R06, R11, R12. Hai ô trống chỉ lấy cặp của bug: câu của mỗi ô chỉ phụ thuộc ô đó nên hai cặp kia gộp vào R12 |
| Bảng quyết định | Ô đã nhập vẫn được kiểm khi ô khác trống: 2b; 2c; 2d; ô Nhập lại đã nhập mà ô Mật khẩu mới trống thì không so | 4/4 cột | R13, R14, R06 |
| Phân vùng | Ô chỉ có khoảng trắng không phải ô trống (dòng 22 f): ô hiện tại theo 2a, ô mới theo 2b, ô nhập lại theo 2c | 3/3 | R15, R16 |
| Nhánh | Mục 6 dòng 8, vế "khi sửa, chỉ ô vừa đổi giá trị được kiểm lại" | 1/1 | E07 |
| Không có | Vòng đời, mốc thời gian, trạng thái dùng chung, phụ thuộc bên ngoài, danh sách, phân quyền, biên mới | — | Bug chỉ đổi phần kiểm ở biểu mẫu; biên độ dài và đường gửi lên máy chủ đã có ở E01 đến E04, R01 đến R05 |
| Ngoài phạm vi | Câu mật khẩu phổ biến của 2b; câu báo khi dán quá dài; giao diện biểu mẫu | — | `out_of_scope` của story; giao diện: TASK-1349 |
| Câu hỏi mở | Ô Mật khẩu mới trống, ô Nhập lại đã nhập: có hiện 2c không | — | Story, câu hỏi 2; R06 viết theo cách đã chốt (không hiện) |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | Chính | A có hai phiên đang mở; ở phiên 1 nhập đúng mật khẩu hiện tại và một mật khẩu mới hợp lệ, bấm Lưu | Mật khẩu mới đăng nhập được, mật khẩu cũ thì không; cả hai phiên bị từ chối với lý do đổi mật khẩu; có dòng nhật ký không chứa mật khẩu; A nhận email "Finny: mật khẩu đã đổi" đúng mẫu; màn hình về trang đăng nhập với câu báo ở bước 4 | PASS |
| H02 | 1a | B đăng nhập bằng mật khẩu tạm rồi mở trang Sản phẩm thêm mới và trang Hồ sơ của tôi | Cả hai lần đều bị đưa về trang đổi mật khẩu kèm câu báo 1a | PASS |
| H03 | QT-04 c | B đang dùng mật khẩu tạm, đổi mật khẩu rồi đăng nhập lại | Trạng thái phải đổi mật khẩu được bỏ; B mở được các màn hình khác | PASS |
| H04 | Biểu đồ 11 | A mở Hồ sơ của tôi từ menu tài khoản | Hiện email, họ tên, số điện thoại, pháp nhân mặc định, phòng ban và chức danh ở Mindra kèm "Trưởng phòng của: Bộ phận QC", vai trò tại từng pháp nhân, các phiên đang mở có đánh dấu phiên đang dùng | PASS |
| H05 | Biểu đồ 11 | A đã đăng nhập thành công một lần trước lần này; C đăng nhập lần đầu | Hồ sơ của A hiện đúng thời điểm lần đăng nhập trước; hồ sơ của C hiện "Chưa có" | PASS |
| H06 | Biểu đồ 11 | Người giữ vai trò Xem báo cáo mở hồ sơ | Dòng vai trò đó có ghi chú "Xem báo cáo: toàn bộ pháp nhân" | PASS |
| H07 | Bước 3 | A sửa số điện thoại thành `0912 345 678` và chọn pháp nhân mặc định, bấm Lưu | Được lưu; hiện "Đã lưu thông tin của bạn"; có dòng nhật ký ghi giá trị trước và sau | PASS |
| H08 | Bước 4 | A có hai phiên; ở phiên 1 bấm Kết thúc ở phiên 2 rồi xác nhận | Câu hỏi nêu thiết bị và IP của phiên 2; phiên 2 bị từ chối từ yêu cầu kế tiếp với lý do tự kết thúc; phiên 1 vẫn dùng được; có dòng nhật ký; hiện câu báo ở bước 4 | PASS |
| H09 | QT-33 | Người không có ô quyền nào mở Hồ sơ của tôi và đổi mật khẩu | Cả hai đều làm được | PASS |
| E01 | QT-03 a | Mật khẩu mới dài đúng 8 ký tự và đúng 128 ký tự, có chữ và số | Cả hai được chấp nhận | PASS |
| E02 | QT-07 c | Hai yêu cầu đổi mật khẩu của A gửi cùng lúc với hai mật khẩu mới khác nhau | Chỉ một yêu cầu thành công; mật khẩu sau cùng là của yêu cầu đó | PASS |
| E03 | QT-07 c | A đổi mật khẩu đúng lúc một lần đăng nhập bằng mật khẩu cũ đang được kiểm | Sau khi cả hai xong không còn phiên nào đang mở | PASS |
| E04 | QT-05 d | A nhập sai mật khẩu hiện tại bốn lần rồi nhập đúng | Lần thứ năm đổi được mật khẩu; không bị khóa tạm | PASS |
| E05 | Bước 2 | Pháp nhân mặc định của A đang trỏ tới pháp nhân A không còn vai trò | Ô Pháp nhân mặc định hiện trống; lưu số điện thoại vẫn được | PASS |
| E06 | H3a | Số điện thoại dài đúng 30 ký tự gồm chữ số và dấu cách; số điện thoại để trống | Cả hai được lưu | PASS |
| R01 | 2a | A nhập sai mật khẩu hiện tại | Câu báo 2a; mật khẩu không đổi; số lần sai của cặp email và IP tăng 1; các phiên giữ nguyên | PASS |
| R02 | 2a | A nhập sai mật khẩu hiện tại lần thứ năm liên tiếp; sau đó nhập đúng | Lần thứ năm hiện câu khóa tạm có giờ hết khóa; lần sau bị từ chối mà không kiểm mật khẩu; phiên đang dùng vẫn mở | PASS |
| R03 | 2b | Mật khẩu mới 7 ký tự; 129 ký tự; chỉ có chữ; chỉ có số | Mỗi trường hợp hiện câu đầu của 2b; mật khẩu không đổi | PASS |
| R04 | 2c | Hai lần nhập mật khẩu mới khác nhau | Câu báo 2c; không gửi lên máy chủ | PASS |
| R05 | 2d | Mật khẩu mới trùng mật khẩu hiện tại | Câu báo 2d; mật khẩu không đổi; không bị đếm là lần sai | PASS |
| R06 | 2e | TASK-1348, sửa lời 2026-12-26. Lần lượt bỏ trống đúng một ô: Mật khẩu hiện tại; Mật khẩu mới; Nhập lại mật khẩu mới. Hai ô còn lại nhập hợp lệ. Bấm Lưu | Mỗi lần chỉ ô trống tô đỏ và có câu 2e của ô đó (ô thứ ba: tên ô là "Nhập lại mật khẩu mới"); hai ô kia không có câu, kể cả ô Nhập lại khi ô Mật khẩu mới trống (không hiện 2c); không gửi lên máy chủ; số lần sai không tăng | PASS |
| R07 | H3a | Số điện thoại có chữ cái hoặc dấu `+`; số điện thoại 31 ký tự | Câu báo H3a; không lưu | PASS |
| R08 | QT-08 c | A gọi thẳng máy chủ để đặt pháp nhân mặc định là pháp nhân mình không có vai trò, và là pháp nhân đang ngừng hoạt động | Cả hai bị từ chối; không lưu | PASS |
| R09 | Bước 4 | A gọi thẳng máy chủ để kết thúc phiên của người khác, và một mã phiên không tồn tại | Cả hai nhận cùng một câu từ chối; phiên của người khác vẫn mở | PASS |
| H10 | Bước 4 | A mở một phiên từ trình duyệt điện thoại rồi xem danh sách phiên trên máy tính | Phiên đó hiện là Điện thoại kèm tên trình duyệt, không phải Máy tính | PASS |
| R10 | Bước 4 | A gọi thẳng máy chủ để kết thúc chính phiên đang dùng qua đường này | Bị từ chối: phiên đang dùng kết thúc bằng Đăng xuất | PASS |
| H11 | 2f | v2.39. Hộp hỏi lại mật khẩu trước một việc nhạy cảm, bấm Hủy | Hộp đóng, việc không lưu, dữ liệu đã nhập trên biểu mẫu phía sau giữ nguyên | PASS |
| H12 | H1c | v2.39. Người dùng chưa có hồ sơ nhân viên ở pháp nhân nào mở Hồ sơ của tôi | Bảng Hồ sơ nhân viên hiện câu H1c | PASS |
| R11 | 2e, mục 6 dòng 8 | TASK-1348, đúng tình huống của bug. Nhập đúng Mật khẩu hiện tại, bỏ trống Mật khẩu mới và Nhập lại mật khẩu mới, bấm Lưu | Hai ô trống đều tô đỏ, mỗi ô có câu 2e của chính nó; ô Mật khẩu hiện tại không có câu; không gửi lên máy chủ | PASS |
| R12 | 2e, mục 6 dòng 8 | TASK-1348. Mở biểu mẫu, không gõ gì, bấm Lưu | Ba ô tô đỏ, ba câu 2e, mỗi câu mang tên ô của nó và nằm dưới ô đó; không gửi lên máy chủ; số lần sai không tăng | PASS |
| R13 | 2e cùng 2b, 2c | TASK-1348. Bỏ trống Mật khẩu hiện tại; Mật khẩu mới 7 ký tự; Nhập lại khác Mật khẩu mới; bấm Lưu | Cùng lúc ba câu: câu 2e của ô Mật khẩu hiện tại, câu đầu của 2b dưới ô Mật khẩu mới, câu 2c dưới ô Nhập lại; không gửi lên máy chủ | PASS |
| R14 | 2e cùng 2d | TASK-1348. Mật khẩu hiện tại và Mật khẩu mới cùng một giá trị đạt luật 2b; bỏ trống Nhập lại; bấm Lưu | Câu 2d dưới ô Mật khẩu mới; ô Nhập lại có câu 2e của nó, không phải 2c; ô Mật khẩu hiện tại không có câu; không gửi lên máy chủ | PASS |
| R15 | Mục 6 dòng 22 f | TASK-1348. Bỏ trống Mật khẩu hiện tại; Mật khẩu mới là 8 dấu cách; Nhập lại là 3 dấu cách; bấm Lưu | Hai ô chỉ có dấu cách không bị coi là trống: ô Mật khẩu mới hiện câu đầu của 2b, ô Nhập lại hiện câu 2c; chỉ ô Mật khẩu hiện tại có câu 2e; không gửi lên máy chủ | PASS |
| R16 | Mục 6 dòng 22 f, 2a | TASK-1348. Mật khẩu hiện tại chỉ có dấu cách; hai ô mật khẩu mới hợp lệ và giống nhau; bấm Lưu | Không ô nào có câu 2e; yêu cầu được gửi và hiện câu 2a; mật khẩu không đổi; số lần sai tăng 1 | PASS |
| E07 | Mục 6 dòng 8 | TASK-1348. Ngay sau R12 (ba ô đang có câu 2e), gõ vào ô Mật khẩu hiện tại, chưa bấm Lưu | Câu và viền đỏ của ô Mật khẩu hiện tại mất; hai ô kia giữ nguyên câu 2e của mình | PASS |

## Ảnh chụp

- artifacts/R06-buoc-1-trong-o-hien-tai.png, artifacts/R06-buoc-2-trong-o-moi.png, artifacts/R06-buoc-3-trong-o-nhap-lai.png: lần lượt trống một ô, chỉ ô đó có câu.
- artifacts/R11-buoc-1-hai-o-trong.png: hai ô trống, mỗi ô một câu.
- artifacts/R12-buoc-1-ba-o-trong.png: ba ô trống, ba câu.
- artifacts/R13-buoc-1-ba-cau-cung-luc.png: câu 2e, 2b, 2c hiện cùng lúc.
- artifacts/R14-buoc-1-trung-va-trong.png: câu 2d dưới ô mới, câu 2e dưới ô nhập lại.
- artifacts/R15-buoc-1-o-chi-co-dau-cach.png: ô chỉ có dấu cách không bị coi là trống.
- artifacts/R16-buoc-1-mat-khau-hien-tai-khong-dung.png: ô hiện tại chỉ có dấu cách, máy chủ trả câu 2a.
- artifacts/E07-buoc-1-sua-o-hien-tai.png: gõ vào một ô thì chỉ câu của ô đó mất.
