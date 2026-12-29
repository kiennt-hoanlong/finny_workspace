Last run: 2026-12-29 (rà soát đủ trường hợp 29/12/2026: E19, E20, chạy bằng test frontend; giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend và trên Chrome, theo cột Kết quả). Trước đó: 2026-12-26 (chạy 31 case của TASK-1349: H01 đến H03, H09, H13 đến H18, E07 đến E12, R01 đến R06, R11 đến R19; chạy H19 đến H21, E13 đến E15 của TASK-1369 ngày 2026-12-27; các case khác giữ kết quả ngày 2026-12-10)
Last synced: 2026-12-29. Trước đó: 2026-12-26

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-02-doi-mat-khau-va-xem-ho-so-cua-minh.md, docs/product/release-0/fin-01/sequences.md#3-đổi-mật-khẩu, #11-hồ-sơ-của-tôi -->
<!-- Nguồn của phần bổ sung TASK-1369 (ngày 2026-12-26): repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 22596f2: mục 4.2 bước 2, bước 3 và H3b (đã chép vào file use case); QT-08 b; Bảng 4.4 dòng 4; Bảng 3.6 dòng Lưu "Hồ sơ của tôi" -->

Cách chạy: H01 đến H09 và R01 đến R07 trên trình duyệt (Chrome, bản dev); E01 đến E06 và R08 đến R10 bằng lời gọi HTTP thật tới máy chủ với Postgres và Redis thật (`finny_be/test/profile.e2e-spec.ts`). R11 đến R16 và E07 (TASK-1348) trên trình duyệt, kèm test frontend `finny_fe/src/features/auth/components/change-password-form.test.tsx`. H13 đến H18, E08 đến E12, R17 đến R19 (TASK-1349) trên trình duyệt ở cỡ 1440, 768 và 375, kèm test frontend của modal, của màn hình đổi mật khẩu lần đầu và `finny_fe/src/router.test.tsx`.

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

Coverage của phần bổ sung TASK-1349 (H13 đến H18, E08 đến E12, R17 đến R19), viết 2026-12-26 theo đặc tả finny-tai-lieu-ba 22596f2 (4.2 luồng đổi mật khẩu và ngoại lệ 1a, 2a đến 2e; mục 6 dòng 8, 19 c đến g, 22 f; MSG-CHUNG-37; 4.1 luồng đăng xuất, bước 6a) và Figma 739:82245, 736:345715, 736:345774, 736:345827. Từ TASK-1349, "biểu mẫu" của A (và của người không dùng mật khẩu tạm) là modal Đổi mật khẩu mở từ Hồ sơ của tôi; của B (mật khẩu tạm) là màn hình đổi mật khẩu lần đầu, ngoài khung app. Vì vậy các case cũ chạy trên biểu mẫu về PENDING: H01 đến H03, H09, R01, R02 sửa lời (lời cũ ở commit 5959df48); R03 đến R06, R11 đến R16, E07 giữ lời, chỉ đổi nơi thao tác. K là người chưa có vai trò ở pháp nhân nào, N là người đã nghỉ việc ở mọi pháp nhân mà tài khoản còn mở (dữ liệu của TC-02).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Nút Đổi mật khẩu ở Hồ sơ của tôi; địa chỉ /change-password; bị đưa về khi dùng mật khẩu tạm; sau đăng nhập bằng mật khẩu tạm | 4/4 | H13, H16, H02, H17 |
| Bảng quyết định | Đóng modal: cách đóng (Hủy, Esc, Back, F5) × chưa nhập hay đã nhập; khi hỏi: Ở lại, Vẫn rời đi | 7/8 ô, 2/2 nút | H14, E08, E10. F5 khi chưa nhập là tải lại trang như thường, không kiểm riêng |
| Bảng quyết định | Mở thẳng /change-password × loại người dùng: thường, chưa có vai trò, mật khẩu tạm, đã nghỉ việc | 4/4 cột | H16, H02, R18 |
| Bảng quyết định | Đăng xuất ở màn hình đổi mật khẩu lần đầu × chưa nhập hay đã nhập | 2/2 cột | H18, E09 |
| Nhánh | Lỗi của máy chủ hiện trong modal, modal giữ mở cùng dữ liệu (dòng 19 c): 2a; khóa tạm; lỗi bất ngờ | 3/3 | R01, R02, R17 |
| Vòng đời | Phiên: kết thúc do đổi mật khẩu, do Đăng xuất, hết hạn khi modal mở; bấm Back sau mỗi lần (L-004) | 3/3 | H15, H18, R19 |
| Phân vùng | Cỡ cửa sổ: desktop, tablet, mobile; ngôn ngữ: tiếng Việt, tiếng Anh | 3/3, 2/2 | H13, H17, E11, E12 |
| Không có | Trường nhập và biên mới, danh sách, trạng thái dùng chung mới | — | Ba ô và luật kiểm không đổi: R03 đến R06, R11 đến R16, E01 đến E04, E07 |
| Ngoài phạm vi | Câu 6a khi bấm Back sau đăng xuất; hạn 24 giờ của mật khẩu tạm sau khi Đăng xuất (3e); người đã nghỉ việc gọi thẳng máy chủ | — | US-13 (TASK-1339, PR #178 chưa merge); TC-02 R10, R11; TC-02 R45 |
| Câu hỏi mở | Trạng thái mặc định của modal | — | Story, câu hỏi 3 |

Coverage của phần bổ sung TASK-1369 (H19 đến H21, E13 đến E15): ô Pháp nhân mặc định có lựa chọn trống ở đầu danh sách. Mỗi case ghi "Kiểm:" bằng test e2e của backend, test frontend hay trên app thật. Các case cũ của file chưa có bảng coverage. Ở các case này A có vai trò ở Hoàn Long (HL), Mindra (MDR) và ở một pháp nhân đang ngừng hoạt động có mã đứng trước HL; pháp nhân mặc định của A là Mindra.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Ô Pháp nhân mặc định của trang Hồ sơ của tôi; lời gọi lưu hồ sơ; lần đăng nhập sau | 3/3 | H19, H20, H21 |
| Phân vùng | Giá trị gửi khi lưu: trống; pháp nhân đang hoạt động mà mình có vai trò; pháp nhân không được chọn | 3/3 | H20, E13 (trống); E14, H07 cũ (hợp lệ); R08 cũ (không được chọn) |
| Bảng quyết định | Dòng nào có trong danh sách: lựa chọn trống (luôn có, đứng đầu) × giá trị đang lưu (hợp lệ; trống; không còn hợp lệ) | 3/3 cột | H19 (hợp lệ), E14 (trống), E05 cũ (không còn hợp lệ) |
| Bảng quyết định | Pháp nhân nào có trong danh sách: đang hoạt động và có vai trò; ngừng hoạt động; không có vai trò | 3/3 cột | H19 |
| Trạng thái × thao tác | Giá trị của ô: có giá trị, trống; thao tác chọn trống, chọn pháp nhân | 2/2 chuyển; không có ô cấm | H20, E14 |
| Danh sách | Số pháp nhân chọn được: không có, có; thứ tự: trống trước, rồi theo mã | 2/2 | E15, H19 |
| Cách thao tác | Chuột; bàn phím | 2/2 | H19, H20 (chuột); E13 (bàn phím) |
| Chữ hiện ra | Sau khi lưu ô trống chỉ có câu lưu thành công của Bảng 3.6; lần đăng nhập sau không có câu nào | 2/2 | H20, H21 |
| Nhánh của biểu đồ | Biểu đồ 11, nhánh Hợp lệ của bước lưu; nhánh H3a không đổi | 1/1 | H20 (H3a: R07 cũ) |
| Không có | Mốc thời gian, phụ thuộc bên ngoài, quy tắc mới dựa vào database (lưu ô trống không kèm điều kiện; lưu một pháp nhân vẫn là một lệnh ghi có điều kiện như cũ, R08) | — | — |
| Ngoài phạm vi | Ô cùng tên ở biểu mẫu Sửa người dùng; câu báo H3b; gọi thẳng máy chủ với chuỗi rỗng thay cho giá trị trống (máy chủ không đổi, màn hình luôn gửi giá trị trống, kiểm ở H20); người đã nghỉ việc (trang chỉ xem, TC-02 H51) | — | Story, `out_of_scope` |
| Chữ hiện ra | Lựa chọn trống hiện chữ xám "Chọn pháp nhân" ở cả danh sách và ô, theo quyết định của chủ dự án ngày 2026-12-27 | 1/1 | H19, H20, E13 đến E15 |

Coverage của phần giữ dữ liệu đang nhập 29/12/2026 (C4 đọc lại lỗi, C5 Hủy và Esc, C6 rời trang, lệnh lưu trả lời muộn):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phụ thuộc lỗi | Đọc lại hỏng khi màn đã có dữ liệu; lần đọc đầu hỏng | 1/1 | R20 |
| Rời biểu mẫu | Hủy, Esc, Back, Forward, menu, liên kết; đã nhập và chưa nhập; lưu xong rồi chuyển trang | 3/3 | H22, E16, E17 |
| Đồng thời | Câu trả lời của lệnh lưu về sau khi hộp hoặc trang đã rời | 1/1 | E18 |

Coverage của phần rà soát đủ trường hợp 29/12/2026: E19, E20 (rời trang và trả lời muộn, đọc lỗi, chọn phương án). Case đi qua nhiều story ở `docs/features/fin-01/TC-lien-story.md`.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | Chính | TASK-1349, sửa lời 2026-12-26. A có hai phiên đang mở; ở phiên 1 mở modal Đổi mật khẩu từ Hồ sơ của tôi, nhập đúng mật khẩu hiện tại và một mật khẩu mới hợp lệ, bấm Lưu | Mật khẩu mới đăng nhập được, mật khẩu cũ thì không; cả hai phiên bị từ chối với lý do đổi mật khẩu; có dòng nhật ký không chứa mật khẩu; A nhận email "Finny: mật khẩu đã đổi" đúng mẫu; màn hình về trang đăng nhập với câu báo ở bước 4 | PASS |
| H02 | 1a | TASK-1349, sửa lời 2026-12-26. B đăng nhập bằng mật khẩu tạm rồi gõ địa chỉ trang Sản phẩm thêm mới, /profile và /change-password | Cả ba lần đều ở màn hình đổi mật khẩu lần đầu kèm câu báo 1a; không lần nào thấy menu, thanh đầu hay modal | PASS |
| H03 | QT-04 c | TASK-1349, sửa lời 2026-12-26. B đang dùng mật khẩu tạm, ở màn hình đổi mật khẩu lần đầu nhập ba ô hợp lệ, bấm Lưu rồi đăng nhập lại | Về trang đăng nhập với câu báo ở bước 4; trạng thái phải đổi mật khẩu được bỏ; B mở được các màn hình khác | PASS |
| H04 | Biểu đồ 11 | A mở Hồ sơ của tôi từ menu tài khoản | Hiện email, họ tên, số điện thoại, pháp nhân mặc định, phòng ban và chức danh ở Mindra kèm "Trưởng phòng của: Bộ phận QC", vai trò tại từng pháp nhân, các phiên đang mở có đánh dấu phiên đang dùng | PASS |
| H05 | Biểu đồ 11 | A đã đăng nhập thành công một lần trước lần này; C đăng nhập lần đầu | Hồ sơ của A hiện đúng thời điểm lần đăng nhập trước; hồ sơ của C hiện "Chưa có" | PASS |
| H06 | Biểu đồ 11 | Người giữ vai trò Xem báo cáo mở hồ sơ | Dòng vai trò đó có ghi chú "Xem báo cáo: toàn bộ pháp nhân" | PASS |
| H07 | Bước 3 | A sửa số điện thoại thành `0912 345 678` và chọn pháp nhân mặc định, bấm Lưu | Được lưu; hiện "Đã lưu thông tin của bạn"; có dòng nhật ký ghi giá trị trước và sau | PASS |
| H08 | Bước 4 | A có hai phiên; ở phiên 1 bấm Kết thúc ở phiên 2 rồi xác nhận | Câu hỏi nêu thiết bị và IP của phiên 2, hai nút "Kết thúc phiên" và "Không"; phiên 2 bị từ chối từ yêu cầu kế tiếp với lý do tự kết thúc; phiên 1 vẫn dùng được; có dòng nhật ký; hiện câu báo ở bước 4 | PASS |
| H09 | QT-33 | TASK-1349, sửa lời 2026-12-26. Người không có ô quyền nào mở Hồ sơ của tôi, mở modal Đổi mật khẩu và đổi mật khẩu | Cả hai đều làm được | PASS |
| E01 | QT-03 a | Mật khẩu mới dài đúng 8 ký tự và đúng 128 ký tự, có chữ và số | Cả hai được chấp nhận | PASS |
| E02 | QT-07 c | Hai yêu cầu đổi mật khẩu của A gửi cùng lúc với hai mật khẩu mới khác nhau | Chỉ một yêu cầu thành công; mật khẩu sau cùng là của yêu cầu đó | PASS |
| E03 | QT-07 c | A đổi mật khẩu đúng lúc một lần đăng nhập bằng mật khẩu cũ đang được kiểm | Sau khi cả hai xong không còn phiên nào đang mở | PASS |
| E04 | QT-05 d | A nhập sai mật khẩu hiện tại bốn lần rồi nhập đúng | Lần thứ năm đổi được mật khẩu; không bị khóa tạm | PASS |
| E05 | Bước 2 | Pháp nhân mặc định của A đang trỏ tới pháp nhân A không còn vai trò | Ô Pháp nhân mặc định hiện trống; lưu số điện thoại vẫn được | PASS |
| E06 | H3a | Số điện thoại dài đúng 30 ký tự gồm chữ số và dấu cách; số điện thoại để trống | Cả hai được lưu | PASS |
| R01 | 2a | TASK-1349, sửa lời 2026-12-26. Trong modal A nhập sai mật khẩu hiện tại, hai ô mật khẩu mới hợp lệ, bấm Lưu; rồi gõ lại ô Mật khẩu hiện tại | Modal giữ mở, ba ô giữ dữ liệu đã nhập; câu báo 2a nằm dưới ô Mật khẩu hiện tại, ô tô đỏ, trang phía sau không có câu; gõ lại thì câu mất; mật khẩu không đổi; số lần sai của cặp email và IP tăng 1; các phiên giữ nguyên | PASS |
| R02 | 2a | TASK-1349, sửa lời 2026-12-26. Trong modal A nhập sai mật khẩu hiện tại lần thứ năm liên tiếp; sau đó nhập đúng | Lần thứ năm hiện câu khóa tạm có giờ hết khóa (câu 3b của 4.1); lần sau hiện câu đang khóa tạm (3c), bị từ chối mà không kiểm mật khẩu; cả hai câu hiện trong modal, modal giữ mở cùng dữ liệu; phiên đang dùng vẫn mở | PASS |
| R03 | 2b | Mật khẩu mới 7 ký tự; chỉ có chữ; chỉ có số; 129 ký tự gửi thẳng tới máy chủ (ô không nhận quá 128 ký tự, mục 6 dòng 8) | Ba trường hợp đầu hiện câu đầu của 2b; máy chủ từ chối 129 ký tự; mật khẩu không đổi | PASS |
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
| H13 | Bước 1, Figma 739:82245 | TASK-1349. A ở Hồ sơ của tôi (cửa sổ 1440) bấm Đổi mật khẩu; bấm Tab qua hết modal | Modal mở trên trang, địa chỉ vẫn là /profile; rộng 480, tiêu đề, dòng mô tả theo Figma, đường kẻ dưới phần đầu, ba ô trống xếp dọc có dấu * và nút Hiện mật khẩu, nút Hủy (viền) và Lưu (chính) canh phải; Tab đi từ ô trên xuống ô dưới rồi tới Hủy, Lưu | PASS |
| H14 | Dòng 19 f g | TASK-1349. Mở modal, không gõ gì; lần lượt đóng bằng Hủy, phím Esc | Cả hai lần modal đóng ngay, không hỏi; vẫn ở Hồ sơ của tôi; không gửi gì lên máy chủ | PASS |
| H15 | Bước 3, 4; dòng 19 e f | TASK-1349. Trong modal A nhập ba ô hợp lệ, bấm Enter ở ô Nhập lại mật khẩu mới; ở trang đăng nhập bấm Back | Đổi được mật khẩu như H01: về trang đăng nhập với câu báo ở bước 4, không có câu báo ở góc màn hình; Back không hiện lại Hồ sơ của tôi hay modal | PASS |
| H16 | Bước 1; 4.1 bước 5b | TASK-1349. A (không dùng mật khẩu tạm) gõ thẳng /change-password; K cũng làm vậy; cả hai bấm Hủy | Cả hai về /profile với modal Đổi mật khẩu mở sẵn, không có trang đổi mật khẩu riêng; K không thấy hộp không có quyền; Hủy thì đóng modal, ở lại Hồ sơ của tôi; tải lại trang thì modal không tự mở | PASS |
| H17 | 1a, 5a, Figma 736:345715 | TASK-1349. B đăng nhập bằng mật khẩu tạm còn hạn (cửa sổ 1440) | Màn hình đổi mật khẩu lần đầu, không có menu và thanh đầu của app: bảng xanh Finny bên trái; bên phải form rộng 400 gồm tiêu đề, email của B, khung cảnh báo câu 1a, ba ô có nút Hiện mật khẩu, gợi ý độ dài dưới ô Mật khẩu mới, nút Lưu rộng hết cỡ, nút Đăng xuất; không có nút Hủy và đường về Hồ sơ của tôi | PASS |
| H18 | 1a; 4.1 luồng đăng xuất bước 2 | TASK-1349. B ở màn hình đổi mật khẩu lần đầu, chưa gõ gì, còn một phiên ở thiết bị khác; bấm Đăng xuất; bấm Back; rồi đăng nhập lại bằng mật khẩu tạm | Không hỏi; phiên đang dùng kết thúc với lý do đăng xuất, phiên kia còn; về trang đăng nhập; Back không hiện lại màn hình đổi mật khẩu; mật khẩu tạm vẫn đăng nhập được và B lại ở màn hình đổi mật khẩu lần đầu | PASS |
| E08 | Dòng 19 f g, MSG-CHUNG-37 | TASK-1349. Mở modal, gõ một ký tự vào một ô; lần lượt bấm Hủy, phím Esc, mỗi lần chọn Ở lại; rồi bấm Hủy, chọn Vẫn rời đi; mở lại modal | Mỗi lần hiện câu MSG-CHUNG-37 với nút Ở lại và Vẫn rời đi; Ở lại giữ modal và ký tự đã gõ; Vẫn rời đi đóng modal; mở lại thì ba ô trống; không gửi gì lên máy chủ | PASS |
| E09 | 4.1 luồng đăng xuất bước 3 | TASK-1349. B gõ vào một ô ở màn hình đổi mật khẩu lần đầu rồi bấm Đăng xuất, chọn Ở lại; bấm lại, chọn Vẫn đăng xuất | Hiện câu hỏi của luồng đăng xuất bước 3; Ở lại giữ phiên và dữ liệu đã gõ; Vẫn đăng xuất kết thúc phiên, về trang đăng nhập; mật khẩu tạm giữ nguyên | PASS |
| E10 | Dòng 19 g | TASK-1349. A từ trang chủ mở Hồ sơ của tôi rồi mở modal. Lần một chưa gõ gì, bấm Back. Lần hai đã gõ: bấm Back, chọn Ở lại; bấm F5, chọn ở lại trang; bấm Back, chọn Vẫn rời đi | Lần một: về trang chủ, không hỏi; mở lại Hồ sơ của tôi thì modal không mở. Lần hai: Back hỏi MSG-CHUNG-37, Ở lại giữ modal và dữ liệu; F5 hiện hộp cảnh báo của trình duyệt; Vẫn rời đi về trang chủ | PASS |
| E11 | Figma 736:345774, 736:345827 | TASK-1349. B ở màn hình đổi mật khẩu lần đầu với cửa sổ rộng 768 rồi 375; A mở modal ở cửa sổ rộng 375 | 768: không có bảng xanh, form trong thẻ ở giữa, trên cùng là tên Finny, như trang đăng nhập. 375: chỉ có form, đủ các phần như 768. Cả hai cỡ: không cuộn ngang, nút Lưu và Đăng xuất rộng hết form. Modal ở 375 nằm gọn trong cửa sổ, bấm được Hủy và Lưu | PASS |
| E12 | Ngôn ngữ | TASK-1349. Chọn tiếng Anh ở trang đăng nhập. A mở modal, bấm Lưu khi ba ô trống, gõ một ô rồi bấm Hủy. B ở màn hình đổi mật khẩu lần đầu gõ một ô rồi bấm Đăng xuất | Tiêu đề, mô tả, nhãn ô, gợi ý, câu báo dưới ô, khung cảnh báo, nút và hai câu hỏi (rời biểu mẫu, đăng xuất) đều là tiếng Anh; không còn chữ tiếng Việt, không hiện tên khóa | PASS |
| R17 | Dòng 14, 19 c | TASK-1349. Trong modal A nhập ba ô hợp lệ, bấm Lưu đúng lúc máy chủ trả lỗi bất ngờ; rồi bấm Lưu lần nữa khi máy chủ chạy lại | Lần một: câu lỗi chung có mã tra cứu hiện trong modal, modal giữ mở cùng dữ liệu, mật khẩu không đổi, yêu cầu không tự gửi lại. Lần hai: đổi được mật khẩu | PASS |
| R18 | QT-43.4 e | TASK-1349. N mở Hồ sơ của tôi rồi gõ thẳng /change-password | Trang không có nút Đổi mật khẩu; địa chỉ đưa về /profile, không có modal, không có màn hình đổi mật khẩu; chỉ có câu 5c | PASS |
| R19 | 6a | TASK-1349. A mở modal, nhập ba ô hợp lệ; phiên của A bị kết thúc từ thiết bị khác; bấm Lưu; ở trang đăng nhập bấm Back | Về trang đăng nhập kèm câu 6a, không có câu "Đã đổi mật khẩu"; mật khẩu không đổi; Back không hiện lại Hồ sơ của tôi hay modal | PASS |
| R20 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Hồ sơ đọc lại lỗi khi đang gõ điện thoại; khi hộp đề nghị lương đang nhập. Kiểm: test frontend, app thật (`fin02-reads.test.tsx`) | Form, hộp và chữ còn; có khung báo | PASS, `artifacts/R20-buoc-1-mat-mang.png`, `artifacts/R20-buoc-2-hop-de-nghi-luong.png` |
| H19 | Bước 2 | TASK-1369. A bấm chuột mở ô Pháp nhân mặc định. Kiểm: test frontend, app thật (danh sách pháp nhân do máy chủ trả đã có test e2e ở H04) | Dòng đầu là lựa chọn trống, chữ "Chọn pháp nhân", tiếp theo là Hoàn Long rồi Mindra theo mã; không có pháp nhân đang ngừng hoạt động và pháp nhân A không có vai trò; Mindra đang được đánh dấu chọn | PASS |
| H20 | Bước 2, bước 3 | TASK-1369. Tiếp H19: A bấm chọn lựa chọn trống rồi bấm Lưu. Kiểm: test frontend, test e2e, app thật | Được lưu, pháp nhân mặc định của A thành trống và ô hiện chữ xám "Chọn pháp nhân"; chỉ hiện câu lưu thành công của Bảng 3.6, không có câu nào khác; nhật ký ghi trước là Mindra, sau là trống; pháp nhân đang làm việc của phiên không đổi | PASS |
| H21 | QT-08 b | TASK-1369. Tiếp H20: A đăng xuất rồi đăng nhập lại. Kiểm: test e2e, app thật | A vào Hoàn Long, là pháp nhân đang hoạt động đầu tiên theo mã mà A có vai trò; không vào pháp nhân đang ngừng hoạt động dù mã đứng trước; không hiện câu nào về pháp nhân mặc định | PASS |
| H22 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Hồ sơ: sửa số điện thoại; menu, Back, F5; rồi Lưu và Back. Kiểm: test frontend, app thật (`fin01-leave.test.tsx`) | Hỏi, F5 hiện hộp của trình duyệt; đã lưu thì rời ngay | PASS, `artifacts/H22-buoc-1-menu-hoi.png` |
| H31 | TASK-1428. Mục 6 dòng 22 f, QT-03b | QT đổi một ô của ma trận quyền, bấm Lưu; ở hộp hỏi lại mật khẩu gõ mật khẩu, bấm Hiện mật khẩu, rồi Ẩn mật khẩu. Lặp lại ở ô mật khẩu của Sửa người dùng khi đổi email. Kiểm: test frontend, app thật (ma trận quyền) | Ô che dạng dấu chấm và có nút Hiện mật khẩu; bấm thì hiện chữ, nút đổi thành Ẩn mật khẩu; bấm lại thì che. Không gửi gì; Enter trong ô vẫn xác nhận. Mọi hộp hỏi lại mật khẩu dùng chung ô này | PASS, `artifacts/H31-buoc-1-hien-mat-khau.png` |
| E13 | Bước 2 | TASK-1369. A chỉ dùng bàn phím: Tab tới ô Pháp nhân mặc định, Enter để mở, Home, Enter để chọn, rồi Tab tới nút Lưu và Enter. Kiểm: test frontend, app thật | Danh sách mở ở dòng Mindra; Home đưa tới lựa chọn trống; chọn xong ô hiện "Chọn pháp nhân", tiêu điểm vẫn ở ô; lưu được giá trị trống và hiện câu lưu thành công | PASS |
| E14 | Bước 2 | TASK-1369. Pháp nhân mặc định của A đang trống (sau H20); A mở ô, chọn Mindra, bấm Lưu, rồi đăng nhập lại. Kiểm: test frontend, app thật | Lúc mở, lựa chọn trống đứng đầu và đang được đánh dấu chọn; lưu được Mindra; lần đăng nhập sau A vào Mindra | PASS |
| E15 | Bước 2 | TASK-1369. Người chưa có vai trò ở pháp nhân nào mở ô Pháp nhân mặc định, sửa số điện thoại rồi bấm Lưu. Kiểm: test frontend | Danh sách chỉ có lựa chọn trống; số điện thoại được lưu, pháp nhân mặc định vẫn trống | PASS |
| E16 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Trang mật khẩu tạm đã gõ: Back, Ở lại; đổi thành công. Kiểm: test frontend, app thật (`fin01-leave.test.tsx`, `fin02-leave.test.tsx`) | Hỏi, chữ còn; đổi xong về đăng nhập, không hỏi | PASS. Trên Chrome, trang trước đó là lần tải trang khác nên Back ra cảnh báo của trình duyệt, không ra MSG-CHUNG-37; chữ còn. Back trong app: test frontend |
| E17 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Hộp Đổi mật khẩu đã gõ, Back giữa hai mục lịch sử cùng là Hồ sơ. Kiểm: test frontend (`fin01-leave.test.tsx`) | Hộp và chữ còn nguyên | PASS |
| E18 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Kết thúc phiên A chậm, đóng câu hỏi, hỏi về phiên B, A trả lời. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Câu hỏi về B còn mở | PASS |
| E19 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Đã gõ số điện thoại, bấm menu, hộp hỏi đang hiện thì hồ sơ đọc lại có pháp nhân mặc định khác; "Ở lại". Kiểm: test frontend (`fin01-coverage.test.tsx`), app thật | Hộp hỏi còn, không tự rời trang; số điện thoại còn | PASS, `artifacts/E19-buoc-1-doc-lai-van-hoi.png` |
| E20 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Hồ sơ đã gõ số điện thoại, mở Đổi mật khẩu chưa gõ, Back về chính Hồ sơ. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Hộp đóng, số điện thoại còn | PASS |

## Ảnh chụp

Tên ảnh bắt đầu bằng ID case, nằm trong `artifacts/`.

- R06, R11 đến R15, E07: câu báo dưới từng ô, chụp lại trong modal.
- H13-buoc-1-modal-mac-dinh.png, H14-buoc-2-da-dong.png, H15-buoc-1-doi-xong.png: mở, đóng modal và đổi thành công.
- H16-buoc-1-chua-co-vai-tro.png, R18-buoc-2-da-nghi-viec.png: gõ thẳng /change-password.
- H17-buoc-1-lan-dau-1440.png, E11-buoc-1-lan-dau-768.png, E11-buoc-1-lan-dau-375.png: màn hình đổi mật khẩu lần đầu ở ba cỡ; E11-buoc-2-modal-375.png: modal ở cỡ nhỏ.
- E08-buoc-1-hoi-truoc-khi-dong.png, E09-buoc-1-hoi-truoc-khi-dang-xuat.png, E10-buoc-2-back-khi-da-nhap.png: các câu hỏi khi đang nhập dở.
- E12-buoc-1-modal-tieng-anh.png, E12-buoc-2-lan-dau-tieng-anh.png: tiếng Anh.
- R01-buoc-1-cau-duoi-o.png, R02-buoc-1-lan-sai-thu-5.png, R02-buoc-2-dang-khoa-tam.png, R16-buoc-1-mat-khau-hien-tai-khong-dung.png, R17-buoc-1-loi-bat-ngo.png, R19-buoc-1-phien-da-ket-thuc.png: lỗi của máy chủ.
Phần bổ sung TASK-1369. Dữ liệu: người dùng A có vai trò ở Hoàn Long, Mindra và một pháp nhân ngừng hoạt động mã AAA.

- H19: `artifacts/H19-buoc-2-lua-chon-trong-dau-danh-sach.png`, lựa chọn trống đứng đầu, rồi Hoàn Long, Mindra; không có pháp nhân AAA.
- H20: `artifacts/H20-buoc-3-luu-de-trong.png`, lưu để trống được, chỉ có câu lưu thành công.
- H21: `artifacts/H21-buoc-1-vao-hoan-long.png`, đăng nhập lại vào Hoàn Long, không có câu nào về pháp nhân mặc định; khung xanh là câu thường trực của Trang chủ theo vai trò Người lập phiếu (US-12).
- E13: `artifacts/E13-buoc-1-home-toi-dong-trong.png`, `artifacts/E13-buoc-2-luu-bang-ban-phim.png`, chọn dòng trống và lưu bằng bàn phím.
- E14: `artifacts/E14-buoc-1-dong-trong-dang-chon.png`, `artifacts/E14-buoc-2-vao-mindra.png`, chọn lại Mindra và đăng nhập vào Mindra.
- E15: `artifacts/E15-buoc-1-chi-co-dong-trong.png`, người chưa có vai trò chỉ thấy lựa chọn trống.

## Ghi chú kết quả

- H01: môi trường kiểm không có máy chủ gửi thư, nên chỉ kiểm được tin "mật khẩu đã đổi" đã vào hàng chờ gửi; nội dung mẫu thư do test tự động của máy chủ kiểm.
- E10: kiểm thêm lịch sử có hai mục Hồ sơ của tôi liền nhau, Back đóng modal cả khi chưa nhập và đã nhập (từ 29/12/2026, đã nhập thì modal ở lại nguyên vẹn, không hỏi: E17). F5 khi đã nhập bị trình duyệt giữ lại, dữ liệu còn nguyên.
- R17: lỗi của máy chủ là giả lập; các case còn lại chạy trên máy chủ và cơ sở dữ liệu thật.
- Kiểm thêm: bấm Esc nhiều lần khi đang gửi không đóng modal.
