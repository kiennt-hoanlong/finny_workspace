Last run: 2026-12-31
Last synced: 2026-12-31

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md, docs/product/release-0/fin-01/sequences.md#1-đăng-nhập -->
<!-- Nguồn của phần bổ sung ngày 2026-12-23: repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md mục 4.1 (2a, 3b, 3c, 5b) và 4.2 (2a, 2f), bản ngày 2026-12-22; nguyên văn câu 3b, 2a mới ở acceptance_criteria của story -->
<!-- Nguồn của phần bổ sung ngày 2026-12-24 (bug TASK-1284): repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5faf683: QT-05, QT-05a, QT-05b, Bảng 3.3d (dòng Khóa tạm, dòng 5 lần nhập sai trong 1 giờ), mục 4.1 bước 3a đến 3f và bảng kiểm thêm dòng 3, mục 6 dòng 6; trả lời của BA ngày 2026-12-24 ở issue #99 đến #103 của repo đó, gồm các mục "QC kiểm" -->
<!-- Nguồn của phần bổ sung ngày 2026-12-25 (TASK-1313): repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5f69317: QT-43.4 e, mục 4.1 bước 3 và 5c, Bảng 3.7d (dòng hồ sơ cuối cùng sang Đã nghỉ việc), mục 4.2, QT-04 c, QT-34 h, mục 6 dòng 11; nguyên văn câu 5c ở acceptance_criteria của story; issue #110, #120, #121 của repo đó đã trả lời ngày 2026-12-25 -->
<!-- Nguồn của phần bổ sung TASK-1317 (ngày 2026-12-25): repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5f69317: mục 4.1 bước 5b (vế người không có vai trò), 5a, 5c; mục 6 dòng 11; mục 7.1 dòng MSG-CHUNG-01 (cột Hiện ở đâu); QT-08; QT-33; QT-34 h; QT-46.3 b; mục 4.2; mục 4.9 bước G3a; trả lời của BA ở issue #120, #121 dùng làm căn cứ tương tự -->
<!-- Nguồn của phần bổ sung TASK-1373 (ngày 2026-12-28): bình luận cập nhật của BA ngày 2026-12-25 trên issue #99 và #101 của repo anhdt-mindra/finny-tai-lieu-ba ("bỏ luật chờ 5 giây (QT-05b)"), thay mọi trả lời trước về QT-05b ở issue #99 đến #103; docs/r0-fin-01.md v3.34 (commit fe308564) đã bỏ QT-05b, mục 4.1 ca kiểm 3 là ví dụ của bug TASK-1574. QT-05, QT-05a và dòng Khóa tạm của Bảng 3.3d giữ nguyên -->

Dữ liệu chung: tài khoản A `qc@mindra.vn` đang hoạt động, có vai trò ở Mindra (pháp nhân mặc định, đang hoạt động). Hai địa chỉ IP1 và IP2. Mốc thời gian (12 giờ, 31 phút, 15 phút) dựng bằng cách đặt lại cột thời gian trong DB test, không chờ thật.

Coverage của phần bổ sung theo đặc tả ngày 2026-12-22 (H23 đến H28, E20 đến E25, R16 đến R23; TASK-1235, TASK-1237, TASK-1238):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập; màn hình Đổi mật khẩu; hộp Xác nhận bằng mật khẩu; trang sau đăng nhập của người không có vai trò | 4/4 | H23 đến H28, E24, E25, R21, R22 |
| Phân vùng | Chữ gợi ý của ô Email và ô Mật khẩu: ô trống, có chữ, ô Email điền sẵn (6a), ô Mật khẩu ở chế độ hiện chữ, ô trống sau câu báo 2b | 5/5 | H25, E20, E22, E21, R23 |
| Phân vùng | Ngôn ngữ vi, en cho câu 3b, dòng 2a, chữ gợi ý | 6/6 | R16, R18, H23, H24, H25, H26 |
| Bảng quyết định | Câu khi khóa tạm ở màn hình đăng nhập: lần gây khóa với email có tài khoản, email không có tài khoản, email báo bị hạn mức một giờ chặn; lần thử khi đang khóa | 4/4 cột | R16, R17, E23, R20 |
| Bảng quyết định | Số lần trong câu 3b theo cấu hình (5, 3) | 2/2 | R16, E18 (cũ, chạy lại) |
| Trạng thái × thao tác | Khóa tạm của cặp email và IP: vừa khóa, đang khóa, nhìn từ ba màn hình; vòng đời không đổi | 4/4 | R16, R20, R21, R22 (chuyển trạng thái: H13, R06 cũ) |
| Phụ thuộc bên ngoài | Email báo khóa tạm: vẫn gửi cho chủ tài khoản; email không có tài khoản thì không gửi | 2/2 | R19, R17 |
| Trạng thái dùng chung | Bộ đếm lần sai, hạn mức một email mỗi giờ: không đổi | — | E04, E06 (cũ, chạy lại), E23 |
| Nhánh của biểu đồ | 2a, 3b, 3c, 5b | 4/4 | H23, R16, R20, H27 |
| Không có | Trường nhập mới, mốc thời gian mới, danh sách, phân quyền | — | Thay đổi chỉ là chữ trên màn hình |
| Ngoài phạm vi | Đổi "pháp nhân" thành "công ty"; 2b bỏ trống cả hai ô, 3d nghỉ việc, 3f, 6a đổi vai trò, 4.2 bước 2a và 2f hiện câu 3b; lỗi khi gửi email | — | Xem `out_of_scope` của story; gửi email thuộc US-04, US-11 |
| Câu hỏi mở | Câu 6 và 7 của story, không chặn | — | Làm ở TASK-1246 |

Coverage của phần bổ sung ngày 2026-12-24 (H29 đến H36, E26 đến E54, R24 đến R31; bug TASK-1284: nhánh 3f, QT-05b, issue #99 đến #103). "Đủ ngưỡng" là email đã có từ 5 lần sai trong 1 giờ qua ở màn hình đăng nhập, cộng từ mọi địa chỉ IP. Số lần sai trong 1 giờ lưu ở Redis; mốc 59 và 61 phút dựng bằng cách ghi thẳng lần sai với thời điểm cũ vào Redis của stack test, mốc của hạn mức email bằng cách đặt lại thời điểm của tin trong DB test. Ở test e2e thời gian chờ thêm đặt ngắn hơn 5 giây qua cấu hình; "chờ thêm" nghĩa là câu trả lời tới không sớm hơn khoảng đó.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập; màn hình Đổi mật khẩu và hộp hỏi lại mật khẩu (không thuộc QT-05b); các việc của QT-05 h qua transaction thường và transaction serializable | 1/1; 2/2; 3/3 | H29 đến H36; E48, E49; E36 (cấp lại mật khẩu tạm), E37 (gỡ khóa tạm), E54 (khóa tài khoản) |
| Phân vùng | Ô Email: có tài khoản, không có tài khoản, sai dạng, tài khoản Đã khóa, Đã khóa do nghỉ việc | 5/5 | H30, H32, E38, E40, E45 |
| Phân vùng | Ô Mật khẩu ở email đã đủ ngưỡng: sai, đúng, trống | 3/3 | H33, H31, R24 |
| Biên | Ngưỡng 5 lần: 4, 5, 6 | 3/3 | E26, H30, H29 |
| Biên | Cửa sổ 1 giờ của lần sai: 59 phút, 61 phút; cả 5 lần đều quá 1 giờ; chỉ lần đầu quá 1 giờ | 4/4 | E28, E27, E29, E46 |
| Biên | Hạn mức một email mỗi giờ: trong giờ, 61 phút | 2/2 | H29, E35 |
| Bảng quyết định | Chờ thêm: lần sai chưa tới ngưỡng; lần sai thứ 5; lần sai sau ngưỡng; nhập đúng khi chưa đủ ngưỡng; nhập đúng khi đã đủ ngưỡng; mật khẩu đúng nhưng tài khoản bị từ chối (3d, 3e chung một cột); lần gặp câu 3c; bỏ trống; vượt giới hạn số yêu cầu; sai ở hộp hỏi lại mật khẩu; sai ở Đổi mật khẩu | 11/11 cột | E26, H30, H33, E39, H31, E40, H36, R24, R26, E48, E49 |
| Bảng quyết định | Email về nhập sai khi một lần sai làm email đủ ngưỡng: không có tài khoản; chưa có email nào trong giờ; đã có email "nhiều lần nhập sai"; đã có email khóa tạm; đã có email "nhiều lần nhập sai" và lần này khóa cặp; lần này vừa khóa cặp vừa đủ ngưỡng; email gần nhất đã quá 1 giờ; tài khoản Đã khóa | 8/8 cột | H32, H30, H29, E34, E33, E32, E35, E40 |
| Bảng quyết định | Số ghi trong email: đúng 5 lần từ 2 địa chỉ IP; 5 lần từ 1 địa chỉ IP; quá 5 lần vì email đi muộn | 3/3 | H34, H35, E35 |
| Trạng thái × thao tác | Số lần sai trong 1 giờ của email (dưới ngưỡng, đủ ngưỡng) × (lần sai ở đăng nhập, lần sai quá 1 giờ, đăng nhập đúng, việc của QT-05 h, lần gặp câu 3c, bỏ trống, lần sai ở QT-05 e, Redis mất dữ liệu) | 2/2 chuyển lên và xuống, 3/3 xóa, 4/4 ô không đổi | H30, E46; E36, E37, E52; E47, E41, R24, E50 |
| Đồng thời | Bộ đếm theo email và hạn mức email khi nhiều lần sai gửi cùng lúc: từ nhiều địa chỉ IP; từ một địa chỉ IP | 2/2 | E31, E42 |
| Phụ thuộc bên ngoài | Máy chủ thư lỗi lúc gửi email "nhiều lần nhập sai" | 1/1 | R25 |
| Phụ thuộc bên ngoài | Redis: lỗi lúc ghi lần sai; lỗi lúc đọc đầu yêu cầu (đăng nhập đúng); không trả lời; lỗi lúc xóa theo QT-05 h; dừng hẳn; mất dữ liệu; khóa tự hết hạn | 7/7 | R27, R28, R29, R30, R31, E52, E53 |
| Thời gian trả lời | Email có tài khoản và không có tài khoản chờ như nhau; màn hình chờ được 5 giây | 2/2 | E30, E43 |
| Nhánh của biểu đồ | 3f; 3f cùng 3a; 3f cùng 3b; 3f cùng 3c; 3f cùng 3d; không khóa cả email | 6/6 | H29, H30, E32, H36, E40, E44 |
| QC kiểm của BA | #99 (3 mục); #100 (1 mục); #101 (3 mục); #102 (1 mục); #103 (3 mục) | 11/11 | H35, E46, E36 và E37; H36 và E41; E48 và E49, E51, E50; E32 và E34; H34 và E35, E35, E40 và E45 |
| Không đổi | Khóa tạm theo cặp, lượt đăng nhập, câu 3a, 3b, 3c; đếm và khóa tạm ở hai chỗ của QT-05 e | — | Case cũ chạy lại, xem bảng dưới; E51 |
| Không có | Danh sách mới, phân quyền mới, trường nhập mới, chữ mới trên màn hình, bảng mới | — | Thay đổi chỉ ở máy chủ |

Coverage của phần bổ sung ngày 2026-12-25 (H41 đến H56, E61 đến E82, R41 đến R55; TASK-1313: người đã nghỉ việc mà tài khoản còn mở). Mã bắt đầu từ H41, E61, R41 vì PR #161 (TASK-1284, đã merge) đã dùng tới H36, E54, R31.

Dữ liệu chung của phần này: N là tài khoản còn mở (không Đã khóa), giữ vai trò Quản trị tại Hoàn Long (pháp nhân mặc định, đang hoạt động), mọi hồ sơ nhân viên nối với N đều Đã nghỉ việc; trạng thái hồ sơ đặt thẳng trong DB test, không chạy bước khóa tài khoản của việc 00:00. Case nào cần vai trò khác (R44, R47 đến R49) thì dùng một người đã nghỉ việc như N nhưng giữ vai trò mà case nêu. "Phiên mới": N đăng nhập sau khi đã nghỉ việc. "Phiên cũ": mở lúc N còn một hồ sơ Đang làm việc, sau đó hồ sơ ấy sang Đã nghỉ việc. "Mã nghỉ việc": máy chủ trả 403 với mã lỗi riêng `RESIGNED_PROFILE_ONLY`, không đổi dữ liệu. "Ba route được phép": GET /auth/me, GET /me/profile, POST /auth/logout. "Lời báo mở màn hình": POST /access/screen-checks, máy chủ nhận để ghi một dòng Bị từ chối, nhưng với người đã nghỉ việc luôn trả 403 (R53).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập; trang Hồ sơ của tôi; khung trang (menu trái, đầu trang, menu tài khoản); địa chỉ gõ thẳng; tải lại trang; mọi route của máy chủ; route công khai | 7/7 | H49, H51, E71, H52, H50, R50, H45 |
| Bảng quyết định | Ai là người đã nghỉ việc (QT-43.4 a b c): chưa có hồ sơ; còn một hồ sơ Đang làm việc; Đang làm việc ở pháp nhân ngừng hoạt động; mọi hồ sơ Đã nghỉ việc; đã ghi ngày nghỉ việc mà chưa tới 00:00; Đã nghỉ việc có ngày làm việc lại chưa tới; hai hồ sơ lần lượt nghỉ | 7/7 cột | H47, H46, H48, H41, E61, E62, E63 |
| Bảng quyết định | Loại phiên (mới, cũ) × loại route (được phép, công khai, có ô quyền, không có ô quyền, cần nhập lại mật khẩu) | 10/10 ô | H42, H44, H43, H45, R42, R44, R41, R45 đến R49, R51, R50 |
| Bảng quyết định | Mật khẩu tạm × đã nghỉ việc: không và không; tạm và không; không và nghỉ; tạm và nghỉ | 4/4 cột | H01 (cũ), H08 (cũ), H41, E66, E67 |
| Trạng thái × thao tác | Người dùng: Đang làm việc sang Đã nghỉ việc (phiên cũ bị giới hạn); Đã nghỉ việc về Đang làm việc (mở lại); Đã nghỉ việc rồi tài khoản bị khóa. Phiên của N: giữ Đang mở; đổi token; đăng xuất; hết hạn | 3/3 chuyển của người dùng, 4/4 thao tác trên phiên; ô cấm: mọi route ngoài ba route được phép | R44, H55, H46, H56, R52, H44, H45, H43, E69, R50 |
| Mốc thời gian | 00:00 sau ngày nghỉ việc; ngày làm việc lại; phiên quá 12 giờ | 3/3 | E61, E62, E109 |
| Trạng thái dùng chung | Yêu cầu chạy cùng lúc với việc chuyển trạng thái hồ sơ; hai phiên của một người; nhiều lời từ chối về trình duyệt cùng lúc; dữ liệu chưa lưu và thông báo còn trên màn hình lúc bị giới hạn | 4/4 | E64, E65, E73, E80, E81 |
| Phân quyền | Người đã nghỉ việc còn vai trò Quản trị và đủ ô quyền; người duyệt, người gửi của ba loại đề nghị; chính dữ liệu của mình (sửa hồ sơ, mật khẩu, phiên khác); lời báo mở màn hình với mọi ô của danh mục quyền | 4/4 | R44, R47 đến R49, R41, R45, R46, R53 |
| Nhật ký và báo cáo (issue #120) | Route có ô quyền; route không có ô quyền; mở thẳng địa chỉ; người còn vai trò và người không còn vai trò nào; ô hoặc địa chỉ sai; gọi quá giới hạn | 6/6 | E68, E78, E82, E76, E77, R54, E79 |
| Nhánh của đặc tả | Mục 4.1 bước 3 (qua bước kiểm tài khoản khóa), 5c; Bảng 3.7d dòng nghỉ việc; QT-43.4 e | 4/4 | H41, H49, H44, R50 |
| Triển khai lệch phiên bản | Giao diện mới với máy chủ bản trước; máy chủ mới với giao diện bản trước | 1/2 | E70; chiều còn lại không kiểm tự động được, xem `plan.md` |
| Không có | Trường nhập mới, danh sách, phụ thuộc bên ngoài (không gửi email, không dùng Redis); cờ đã nghỉ việc đọc trong chính bước kiểm phiên nên database lỗi thì yêu cầu không qua được bước đó | — | — |
| Ngoài phạm vi | Người không có vai trò mở thẳng màn hình khác, MSG-CHUNG-01 và việc về Trang chủ; nội dung Trang chủ; mục Đề nghị chờ tôi duyệt; Liên kết tài khoản Lark | — | TASK-1317, TASK-1319, FIN-04; xem `out_of_scope` của story |
| Câu hỏi đã trả lời ngày 2026-12-25 | Mật khẩu tạm và tự đổi mật khẩu, kết thúc phiên (issue #110); ghi Bị từ chối (issue #120); MSG-CHUNG-01 (issue #121) | 3/3 | Câu 13, 14, 15 của story; E66, E67, R45, R46, E68, E76 đến E78, H52 |

Coverage của phần bổ sung TASK-1317 (H61 đến H68, E91 đến E107, R61 đến R68; người không có vai trò ở pháp nhân nào mở thẳng màn hình khác). Mã bắt đầu từ H61, E91, R61: để trống H57 đến H60, E83 đến E90, R56 đến R60 cho phần việc về phiên và nút Back đang làm ở session khác (TASK-1335, TASK-1338, TASK-1339) nếu phần đó thêm case vào tệp này.

Dữ liệu chung của phần này: K là tài khoản Đang hoạt động, không dùng mật khẩu tạm, không có vai trò ở pháp nhân nào và chưa có hồ sơ nhân viên; phiên của K không có pháp nhân đang làm việc. "Trang được mở": Hồ sơ của tôi (/profile) và Đổi mật khẩu (/change-password). "Trang đóng": mọi địa chỉ khác sau đăng nhập. "Bị đưa về": địa chỉ đổi thành /profile và thay luôn mục lịch sử đang đứng, trang đóng không hiện. "Hộp không có quyền": hộp thông báo ghi đúng câu MSG-CHUNG-01, có một nút Đóng. "Lời báo mở màn hình": POST /access/screen-checks; với K máy chủ trả 403 `PERMISSION_DENIED` và ghi một dòng Bị từ chối lý do thiếu quyền. Số lời báo đếm ở danh sách lời gọi của trình duyệt, số dòng Bị từ chối đếm trong nhật ký.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập, kể cả kèm trang đích; địa chỉ gõ thẳng; liên kết trong ứng dụng; Back và Forward; tải lại trang; khung trang (menu trái, đầu trang, menu tài khoản); máy chủ | 7/7 | H61, E101; H62; H65; E96, E103, E104; H63, E98; H61, E106; R61 đến R63, E107 |
| Phân vùng | Địa chỉ: trang được mở; Trang chủ; trang cần ô quyền không có cổng quyền riêng; trang cần ô quyền có cổng quyền riêng; trang không cần ô quyền; địa chỉ không có và phân hệ chưa có trang; trang được mở viết khác (chữ hoa, dấu / cuối, kèm tham số); trang đóng viết khác | 8/8 | H65; H64; H62; E91; E92; E93; E94; E95, E91 |
| Bảng quyết định | Ai mở địa chỉ một trang đóng: không vai trò; không vai trò đang dùng mật khẩu tạm; đã nghỉ việc; có pháp nhân mà thiếu quyền; chỉ còn pháp nhân ngừng hoạt động; khách | 6/6 cột | H62, E102, R67, R65, R66, R68 |
| Trạng thái × thao tác | Hộp không có quyền (chưa có, đang mở, đã đóng) × (bị đưa về, Đóng, Esc, tải lại, Back và Forward, lấy lại tiêu điểm, mở thẳng lần nữa, đăng nhập, mở trang được mở, đăng xuất, bị giới hạn vì nghỉ việc) | 4/4 chuyển (hiện, Đóng, Esc, mất khi tải lại); 6/6 ô không được tự hiện | H62, H63, E97, E98; E96, E100, E101, H65, E104, E105; mở lần nữa: E99 |
| Trạng thái × thao tác | Người dùng: có vai trò, bị gỡ vai trò cuối cùng, đăng nhập lại không có pháp nhân | 1/1 | H68, E103 |
| Trạng thái dùng chung | Dòng Bị từ chối, đúng một dòng mỗi lần mở: giao diện dựng hai lần, cổng quyền của chính trang, lấy lại tiêu điểm, mạng có lại, mở lại nhiều lần | 5/5 | H62, E91, E100, E100, E99 |
| Phụ thuộc bên ngoài | Máy chủ trả 429, trả 500, không trả lời cho lời báo mở màn hình | 3/3 | R64 |
| Phân quyền | Route cần ô quyền; chuyển pháp nhân; việc của chính mình không cần ô quyền (hồ sơ, mật khẩu, phiên); danh sách không cần ô quyền; báo cáo ngoại lệ tháng nào nhận dòng Bị từ chối | 5/5 | R61, R63, H66, E107, R62 |
| Nhánh của đặc tả | 5b vế người không có vai trò; mục 6 dòng 11 vế chưa có pháp nhân; MSG-CHUNG-01 (hộp thông báo, nút Đóng); 5a đứng trước 5b; G3a; 5c và 5b vế pháp nhân ngừng hoạt động không đổi | 6/6 | H61, H62; H62, R62; H62, H63; E102; H68; R67, R66 |
| Giao diện | Tiếng Anh; cửa sổ rộng 390 và 768 | 2/2 | H67, E106 |
| Mốc thời gian | Không có mốc mới; phiên của K hết hạn như mọi phiên | — | E07, E08 (cũ) |
| Không có | Trường nhập mới, danh sách, migration, route mới, thay đổi ở máy chủ, câu chữ ngoài đặc tả | — | — |
| Ngoài phạm vi | Người có pháp nhân mà thiếu quyền về Trang chủ kèm MSG-CHUNG-01 ở mọi màn hình (mục 6 dòng 11 vế đầu, 4.3 bước 2b); nội dung và ô của Trang chủ; mục Liên kết tài khoản Lark; kiểm lại phiên với máy chủ khi đổi trang, và câu 6a khi bấm Back sau đăng xuất | — | Làm sau; US-12; FIN-04; session TASK-1335, TASK-1338, TASK-1339 (xem `out_of_scope` của story) |
| Người đang chờ xác nhận | Người không có vai trò, dù đang là người xác nhận hoặc người gửi của một đề nghị, không mở được ba trang không cần ô quyền | E92 | Câu 16 của story, đã chốt |

Coverage của phần bổ sung TASK-1373 (H69 đến H72, E111 đến E122, R69 đến R72; BA bỏ QT-05b ở Release 0, bình luận ngày 2026-12-25 trên issue #99 và #101). "Ngay" nghĩa là không có bước chờ nào: ở test e2e câu trả lời tới trong dưới 4 giây (bản trước chờ 5 giây theo mặc định; bộ e2e không còn đặt biến chờ), ở unit test không còn bộ hẹn giờ nào khi `login` trả về. Nhiều địa chỉ IP đặt qua header mà máy chủ test tin cậy. Dữ liệu "bản trước để lại" (tin trong hàng chờ, khóa trong Redis) ghi thẳng vào database và Redis của stack test.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Màn hình đăng nhập (máy chủ, trình duyệt); hộp hỏi lại mật khẩu và Đổi mật khẩu; việc của QT-05 h; lúc backend đọc cấu hình | 2/2; 2/2; 1/7; 1/1 | H69, H72; E115; E116 (sáu việc còn lại: case của US-06 chạy lại, xem bảng dưới); E120 |
| Phân vùng | Ô Email: có tài khoản, không có tài khoản, tài khoản Đã khóa | 3/3 | H69, E112, R72 (sai dạng: R02, E11 cũ) |
| Biên | Ngưỡng khóa tạm của một cặp: 4, 5, 6 lần liên tiếp | 3/3 | H69, H71, E111 |
| Biên | Số lần sai của một email trong 1 giờ không còn ngưỡng: 5 lần (qua một lần đúng), 6 lần, 20 lần | 3/3 | H69, H70, E122 |
| Bảng quyết định | Lần thử × (sai chưa tới 5 liên tiếp, sai lần 5 liên tiếp, đang khóa, đúng, đúng ở tài khoản Đã khóa, vượt giới hạn số yêu cầu): câu báo như trước, không cột nào chờ, chỉ cột lần 5 liên tiếp có email | 6/6 cột | H70, H71, H71, H69, R72, R70 |
| Bảng quyết định | Email khóa tạm khi một cặp bị khóa: chưa có email khóa tạm trong giờ; đã có; chỉ có tin "nhiều lần nhập sai" của bản trước; email không có tài khoản | 4/4 cột | H71, E114, E117, E111 |
| Trạng thái × thao tác | Cặp email và IP (đang đếm, khóa tạm) × (sai, đúng, gỡ khóa tạm): vòng đời không đổi | 3/3 chuyển có đổi quanh QT-05b | H69, H71, E116 (hết 15 phút: H13 cũ) |
| Đồng thời | Bộ đếm của cặp khi mười lần sai gửi cùng lúc; hạn mức email khóa tạm khi hai cặp bị khóa cùng lúc | 2/2 | E113, E114 |
| Phụ thuộc bên ngoài | Máy chủ thư lỗi lúc gửi email khóa tạm; Redis dừng (bước giới hạn số yêu cầu); Redis còn dữ liệu của bản trước | 3/3 | R69, R71, E119 |
| Thời gian trả lời | Email có tài khoản và không có tài khoản: không loại nào có bước chờ | 1/1 | E111 |
| Chuyển bản | Tin loại cũ còn trong hàng chờ (hạn mức, gửi lại); khóa cũ trong Redis; biến môi trường cũ; không migration và bản trước chạy lại | 5/5 | E117, E118, E119, E120, E121 |
| Nhánh của biểu đồ | 3a, 3b, 3c, 3d sau khi bỏ nhánh 3f | 4/4 | H70, H71, H71, R72 |
| QC kiểm của BA | "Thêm một ca theo ví dụ trên"; "Ca khóa tạm 15 phút giữ nguyên" | 2/2 | H69, H72; H71 và case cũ chạy lại |
| Không có | Trường nhập mới, mốc thời gian mới (mốc 1 giờ của QT-05b bị bỏ; mốc 1 giờ của hạn mức email khóa tạm: E06 cũ), danh sách, phân quyền mới, chữ mới trên màn hình, bảng hay cột mới | — | Thay đổi chỉ là gỡ code ở máy chủ |
| Ngoài phạm vi | Trạng thái Tạm khóa ở màn hình Người dùng; màn hình đăng nhập; ca kiểm tay của QC trên môi trường TEST | — | US-06; không đổi; TASK-1375 |
| Câu hỏi mở | Mục c của QT-05b ở bản chép v2.5 nằm ở quy tắc nào sau khi bỏ QT-05b | — | Câu 17 của story, không chặn |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | Chính | A nhập đúng email và mật khẩu trên màn hình đăng nhập | Có phiên mới với pháp nhân đang làm việc là Mindra; thời điểm đăng nhập được ghi; một lượt thành công; một dòng nhật ký Đăng nhập không có pháp nhân; màn hình mở trang Sản phẩm (trang sau đăng nhập hiện có, chưa có trang chủ theo pháp nhân) | PASS |
| H02 | QT-01 | A nhập email `  QC@Mindra.vn ` | Đăng nhập được; lượt đăng nhập ghi `qc@mindra.vn` | PASS |
| H03 | Đăng xuất | A có hai phiên, bấm Đăng xuất ở phiên 1 | Phiên 1 còn dòng trong DB, có thời điểm kết thúc và lý do Đăng xuất; yêu cầu bằng phiên 1 bị từ chối; phiên 2 vẫn dùng được; màn hình về trang đăng nhập | PASS |
| H04 | 2a | Mở màn hình đăng nhập | Dưới nút Đăng nhập có dòng hướng dẫn 2a; không có đường dẫn đăng ký hay đặt lại mật khẩu | PASS |
| H05 | 5d | Pháp nhân mặc định của A ngừng hoạt động, A có vai trò ở Hoàn Long | Phiên vào Hoàn Long; hiện câu báo 5d (ngừng hoạt động) | PASS |
| H06 | 5d | A không còn vai trò ở pháp nhân mặc định, còn vai trò ở Hoàn Long | Phiên vào Hoàn Long; hiện câu báo 5d (không còn vai trò) | PASS |
| H07 | QT-08 b | A chưa khai báo pháp nhân mặc định, có vai trò ở hai pháp nhân đang hoạt động | Phiên vào pháp nhân có mã đứng trước; không hiện câu báo | PASS |
| H08 | 5a | A đang dùng mật khẩu tạm còn hạn, nhập đúng | Có phiên và dòng nhật ký Đăng nhập; yêu cầu tới chức năng khác bị từ chối; xem hồ sơ của mình và đăng xuất được; màn hình chuyển tới trang đổi mật khẩu | PASS |
| H09 | 5b | A không có vai trò ở pháp nhân đang hoạt động nào | Có phiên không có pháp nhân đang làm việc; hiện câu báo 5b | BYPASS |
| H10 | 5c | Mọi hồ sơ nhân viên nối với A đều Đã nghỉ việc, A còn vai trò | Có phiên không có pháp nhân đang làm việc | PASS |
| H11 | QT-43.4 c | A chưa có hồ sơ nhân viên nào, có vai trò ở Mindra | Không tính là đã nghỉ việc: phiên vào Mindra | PASS |
| H12 | QT-07 a | Phiên của A được dùng đều, mỗi lần cách nhau 20 phút, tới 11 giờ 59 phút | Mọi yêu cầu vẫn được chấp nhận | PASS |
| H13 | QT-05 d | Cặp A và IP1 bị khóa tạm, 15 phút sau A nhập đúng | Đăng nhập được; số lần sai của cặp về 0 | PASS |
| H14 | FIN-21 QT-02 | Đăng nhập kèm header `x-request-id: abc` | Mã truy vết trên dòng nhật ký Đăng nhập là mã do server sinh, khác `abc` | PASS |
| E01 | QT-05 c | Bốn lần sai, mỗi lần cách nhau hơn 15 phút, rồi sai lần thứ năm | Lần thứ năm gây khóa tạm | PASS |
| E02 | QT-05 d | Bốn lần sai, một lần đúng, rồi bốn lần sai nữa từ IP1 | Chưa bị khóa tạm | PASS |
| E03 | QT-05 a g | A đang có một phiên mở; năm lần sai từ IP1 | Phiên đang mở vẫn dùng được; A đăng nhập được từ IP2 | PASS |
| E04 | QT-05 a | Mười yêu cầu sai mật khẩu của A từ IP1 gửi cùng lúc | Đúng một dòng nhật ký Khóa tạm; nhiều nhất năm lượt có lý do sai mật khẩu, các lượt còn lại có lý do khóa tạm | PASS |
| E05 | 3b | Năm lần sai với email không có tài khoản | Lần thứ năm nhận câu báo 3b; cặp bị khóa tạm; không có tin nào vào hàng chờ; các lượt không gắn tài khoản | PASS |
| E06 | QT-05 b | A bị khóa tạm từ IP1 rồi từ IP2 trong vòng một giờ | Hai dòng nhật ký Khóa tạm; chỉ một tin báo chủ tài khoản trong hàng chờ | PASS |
| E07 | 6a | Phiên của A không thao tác 31 phút, rồi gửi một yêu cầu | Yêu cầu bị từ chối; thao tác kế tiếp trong ứng dụng đưa màn hình về trang đăng nhập với câu báo 6a (tải lại cả trang thì không hiện câu báo) | BYPASS |
| E08 | 6a | Phiên của A tạo cách đây 12 giờ 1 phút, vừa thao tác một phút trước | Yêu cầu bị từ chối | PASS |
| E09 | QT-07 a | Phiên của A đổi token làm mới nhiều lần | Hạn của phiên không bao giờ vượt quá 12 giờ kể từ lúc đăng nhập | PASS |
| E10 | QT-07 b | Dùng lại một token làm mới đã đổi | Phiên kết thúc tại chỗ với lý do dùng lại token; dòng phiên còn trong DB | PASS |
| E11 | 2b | Email dài 255 ký tự, đúng dạng | Câu báo 3a; lượt ghi email là "không hợp lệ" | PASS |
| E12 | QT-05 d | Bộ đếm của cặp A và IP1 đã ở ngưỡng nhưng chưa có khóa (lần thử thứ năm chết giữa chừng), A nhập đúng mật khẩu | Cặp bị khóa tạm thật, có một dòng nhật ký Khóa tạm; hết 15 phút A đăng nhập được | PASS |
| E13 | QT-07 c | Quản trị viên đổi mật khẩu của A cùng lúc A đăng nhập bằng mật khẩu cũ, lặp nhiều lần | Sau khi cả hai xong, A không còn phiên nào đang mở | PASS |
| E14 | Đăng xuất | A bấm Đăng xuất khi token truy cập đã hết hạn, phiên còn sống | Phiên vẫn được kết thúc ở máy chủ với lý do Đăng xuất | PASS |
| E15 | 5a | Người đang dùng mật khẩu tạm mở lại trang đăng nhập | Được đưa tới trang đổi mật khẩu, không tới trang trong `next` | PASS |
| R01 | 2b | Bỏ trống ô Mật khẩu rồi bấm Đăng nhập; gọi thẳng máy chủ với mật khẩu trống | Ô trống tô đỏ kèm câu báo 2b; máy chủ từ chối; không có lượt đăng nhập; số lần sai không tăng | PASS |
| R02 | 2b | Email `abc` (sai dạng) kèm mật khẩu bất kỳ | Câu báo 3a; lượt có lý do email không hợp lệ, email ghi "không hợp lệ" | PASS |
| R03 | 3a | Email không có tài khoản | Câu báo 3a; lượt thất bại có lý do email không tồn tại; số lần sai của cặp tăng 1; không có phiên | PASS |
| R04 | 3a | A nhập sai mật khẩu | Trạng thái, mã lỗi và nội dung trả về giống hệt R03; lượt có lý do sai mật khẩu | PASS |
| R05 | 3b | A sai lần thứ năm liên tiếp từ IP1 | Câu báo 3b có giờ hết khóa; dòng nhật ký Khóa tạm do Hệ thống ghi, giá trị sau gồm email, IP, thời điểm hết khóa; một tin báo chủ tài khoản trong hàng chờ | PASS |
| R06 | 3c | Cặp A và IP1 đang khóa tạm, A nhập đúng mật khẩu | Câu báo 3c có giờ hết khóa; lượt có lý do khóa tạm; số lần sai không tăng; không có phiên | PASS |
| R07 | 3d | Tài khoản A Đã khóa, nhập đúng mật khẩu | Câu báo 3d; lượt có lý do tài khoản đã khóa; không có phiên | PASS |
| R08 | 3d | Tài khoản Đã khóa của người giữ vai trò Quản trị, nhập đúng | Câu báo 3d dành cho quản trị viên | PASS |
| R09 | 3d | Tài khoản A Đã khóa, nhập sai mật khẩu | Giống hệt R04 | PASS |
| R10 | 3e | Mật khẩu tạm của A đã quá hạn, nhập đúng | Câu báo 3e; lượt có lý do mật khẩu tạm hết hạn; không có phiên | PASS |
| R11 | 3e | Như R10 với người giữ vai trò Quản trị | Câu báo 3e dành cho quản trị viên | PASS |
| R12 | 2a | Gọi `POST /auth/register` và `POST /auth/register/request-otp` | Không còn route (404) | PASS |
| R13 | FIN-21 QT-09 | Gọi `DELETE /users/:id` bằng tài khoản quản trị | Không còn route (404); người dùng còn nguyên | PASS |
| R14 | QT-06 d | Gọi các phương thức sửa, xóa trên đường dẫn lượt đăng nhập | Không có route nào nhận | PASS |
| H15 | 5b | v2.39. A chỉ còn vai trò ở hai pháp nhân đều ngừng hoạt động (mã HL và MDR), đăng nhập đúng | Phiên vào HL (ngừng hoạt động đầu tiên theo mã); trang mở được, nhãn ngừng hoạt động và câu 4.3 bước 3c hiện, nút ghi bị ẩn | PASS |
| H16 | 5b | v2.39. A không có vai trò ở pháp nhân nào, đăng nhập đúng | Phiên không có pháp nhân; chỉ mở Hồ sơ của tôi; hiện câu 5b mới (không còn chữ "đang hoạt động") | PASS |
| H17 | 5c | v2.39. Mọi hồ sơ nhân viên của A Đã nghỉ việc, A còn vai trò, đăng nhập đúng | Chỉ mở Hồ sơ của tôi và hiện câu 5c | PASS |
| H18 | 5a | v2.39. A đang dùng mật khẩu tạm còn hạn, đăng nhập đúng | Màn hình đổi mật khẩu hiện câu 5a | PASS |
| H19 | 6a | v2.39. Phiên của A hết hạn, A bấm một nút ghi trong ứng dụng | Về màn hình đăng nhập với câu 6a; ô Email điền sẵn email của A, ô Mật khẩu trống; email không nằm trên URL | PASS |
| H20 | Đăng xuất | v2.39. A đang nhập dở một biểu mẫu chưa lưu, bấm Đăng xuất rồi chọn Ở lại | Hộp hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?" có nút Ở lại và Vẫn đăng xuất; Ở lại thì phiên còn, dữ liệu trên biểu mẫu giữ nguyên | PASS |
| H21 | Đăng xuất | v2.39. Như H20 nhưng chọn Vẫn đăng xuất | Phiên kết thúc, về màn hình đăng nhập | PASS |
| H22 | Bảng 4.1 | v2.39. Bấm nút cạnh ô Mật khẩu hai lần | Nút ghi Hiện mật khẩu, bấm thì mật khẩu hiện chữ và nút đổi thành Ẩn mật khẩu; bấm lại thì về dấu chấm | PASS |
| E16 | 3c | v2.39. Cặp email A và IP đang khóa tạm, màn hình đang hiện câu 3c | Nút Đăng nhập mờ, không bấm được; sửa ô Email thành email khác thì nút bật lại; sửa về email A thì nút mờ lại | PASS |
| E17 | 3c | v2.39. Như E16, chờ tới giờ hết khóa | Nút Đăng nhập tự bật lại | PASS |
| E18 | 3b | v2.39. LOGIN_MAX_ATTEMPTS đặt là 3, sai 3 lần liên tiếp | Câu 3b nêu "3 lần", không phải 5 | PASS |
| E19 | Đăng xuất | v2.39. Không có biểu mẫu chưa lưu, bấm Đăng xuất | Đăng xuất ngay, không hỏi | PASS |
| R15 | 5b | v2.39. A có vai trò ở một pháp nhân đang hoạt động và một pháp nhân ngừng hoạt động | Phiên vào pháp nhân đang hoạt động như trước, không vào pháp nhân ngừng hoạt động | PASS |
| H23 | 2a | Đặc tả 22/12. Mở màn hình đăng nhập, giao diện tiếng Việt | Dưới nút Đăng nhập có dòng 2a bản 22/12: đủ hai câu, câu sau nói về quản trị viên duy nhất, không có dấu chấm cuối; không có đường dẫn nào | PASS |
| H24 | 2a | Đặc tả 22/12. Như H23, giao diện tiếng Anh | Dòng 2a tiếng Anh có đủ hai ý như bản tiếng Việt, không có dấu chấm cuối | PASS |
| H25 | TASK-1235 mục 3 | Đặc tả 22/12. Mở màn hình đăng nhập tiếng Việt, hai ô còn trống | Ô Email hiện chữ gợi ý "Nhập email", ô Mật khẩu hiện "Nhập mật khẩu"; nhãn ô, dấu bắt buộc và nút Hiện mật khẩu như trước | PASS |
| H26 | TASK-1235 mục 3 | Đặc tả 22/12. Như H25, giao diện tiếng Anh | Hai ô hiện chữ gợi ý tiếng Anh cùng nghĩa: "Enter your email", "Enter your password" | PASS |
| H27 | 5b | Đặc tả 22/12. Người không có vai trò ở pháp nhân nào đăng nhập đúng, giao diện tiếng Việt | Chỉ mở Hồ sơ của tôi; câu 5b vẫn ghi "pháp nhân", không đổi thành "công ty" | PASS |
| H28 | TASK-1235 mục 1 | Đặc tả 22/12. Mở màn hình đăng nhập, giao diện tiếng Việt | Hai dòng giới thiệu bên trái vẫn ghi "pháp nhân" như trước | PASS |
| E20 | TASK-1235 mục 3 | Đặc tả 22/12. Gõ một ký tự vào ô Email và ô Mật khẩu, rồi xóa hết | Có chữ thì chữ gợi ý của ô đó mất; xóa hết thì hiện lại | PASS |
| E21 | Bảng 4.1 | Đặc tả 22/12. Ô Mật khẩu trống, bấm Hiện mật khẩu rồi Ẩn mật khẩu | Chữ gợi ý của ô Mật khẩu vẫn hiện ở cả hai chế độ; nút đổi nhãn như H22 | PASS |
| E22 | 6a | Đặc tả 22/12. Phiên của A hết hạn, A bị đưa về màn hình đăng nhập | Ô Email điền sẵn email của A nên không thấy chữ gợi ý; ô Mật khẩu trống và hiện chữ gợi ý; câu 6a như trước | PASS |
| E23 | 3b, QT-05 b | Đặc tả 22/12. A bị khóa tạm từ IP1, trong cùng một giờ sai đủ số lần từ IP2 | Lần gây khóa ở IP2 nhận câu 3b bản 22/12 y hệt lần ở IP1 (cùng mã lỗi, cùng số lần); hàng chờ vẫn chỉ có một tin báo chủ tài khoản | PASS |
| E24 | TASK-1235 mục 3 | Đặc tả 22/12. Mở màn hình Đổi mật khẩu | Ba ô mật khẩu không có chữ gợi ý, như trước | PASS |
| E25 | TASK-1235 mục 3 | Đặc tả 22/12. Mở hộp Xác nhận bằng mật khẩu, ví dụ khi khóa một người dùng | Ô mật khẩu của hộp không có chữ gợi ý, như trước | PASS |
| R16 | 3b | Đặc tả 22/12. A sai lần thứ 5 liên tiếp từ IP1 trên màn hình đăng nhập tiếng Việt | Hộp báo khóa tạm hiện câu 3b bản 22/12: có số lần sai và giờ hết khóa, không có chữ nào về việc gửi email; nút Đăng nhập mờ | PASS |
| R17 | 3b | Đặc tả 22/12. Email không có tài khoản, sai lần thứ 5 liên tiếp, giao diện tiếng Việt | Tiêu đề, câu báo, mã lỗi và nội dung trả về giống hệt R16, chỉ khác giờ; không có tin nào vào hàng chờ, mailpit không có thư mới | PASS |
| R18 | 3b | Đặc tả 22/12. Như R16, giao diện tiếng Anh | Câu 3b tiếng Anh có số lần sai và giờ hết khóa, không có chữ nào về email | PASS |
| R19 | 3b, QT-05 b | Đặc tả 22/12. Ngay sau R16, mở hộp thư của A trên mailpit | A nhận đúng một email báo khóa tạm, tiêu đề và nội dung như trước khi sửa; có một dòng nhật ký Khóa tạm | PASS |
| R20 | 3c | Đặc tả 22/12. Sau R16, tải lại trang rồi nhập đúng mật khẩu của A | Câu 3c như trước, không đổi chữ; không có phiên; số lần sai không tăng | PASS |
| R21 | 4.2 2a | Đặc tả 22/12. A đang đăng nhập, ở màn hình Đổi mật khẩu nhập sai mật khẩu hiện tại đủ số lần gây khóa | Màn hình hiện câu khóa tạm như trước khi sửa (câu 3c), không hiện câu 3b; phiên của A còn nguyên | PASS |
| R22 | 4.2 2f | Đặc tả 22/12. Cặp email và IP của A đang khóa tạm, A mở hộp Xác nhận bằng mật khẩu, nhập mật khẩu và bấm Xác nhận | Hộp hiện câu khóa tạm như trước khi sửa (câu 3c); việc đang làm không được lưu | PASS |
| R23 | 2b | Đặc tả 22/12. Bấm Đăng nhập khi hai ô còn trống | Ô trống tô đỏ kèm câu báo 2b như trước; chữ gợi ý vẫn hiện trong hai ô; không có lượt đăng nhập | PASS |
| H29 | 3f, mục 4.1 kiểm thêm dòng 3 | TASK-1284. A đã sai 2 lần từ IP1 và 2 lần từ IP2 trong 1 giờ; sai lần 5 từ IP1, rồi sai lần 6 từ IP2 | Lần 5 và lần 6 đều nhận câu 3a sau khi chờ thêm 5 giây; số lần sai của mỗi cặp là 3, không cặp nào khóa tạm, không có dòng nhật ký Khóa tạm; hàng chờ có đúng 1 tin "nhiều lần nhập sai", lần 6 không thêm tin; có 6 lượt thất bại | BYPASS |
| H30 | 3f, kịch bản 1 của bug | TASK-1284. A chưa có lần sai nào trong 1 giờ; sai 4 lần từ IP1, rồi sai lần 5 từ IP2 | Bốn lần đầu nhận câu 3a ngay; lần 5 nhận câu 3a sau khi chờ thêm 5 giây; không cặp nào khóa tạm; A nhận 1 email "Finny: nhiều lần nhập sai mật khẩu" | BYPASS |
| H31 | 3f, kịch bản 1 của bug | TASK-1284. Ngay sau H30, A nhập đúng mật khẩu từ IP2 | Đăng nhập được sau khi chờ thêm 5 giây: có phiên, lượt thành công, dòng nhật ký Đăng nhập; không thêm email | BYPASS |
| H32 | 3f, QT-05a, kịch bản 2 của bug | TASK-1284. Email không có tài khoản, chưa có lần thử nào trong 1 giờ; sai 4 lần từ IP1, rồi lần 5 từ IP2 | Bốn lần đầu nhận câu 3a ngay; lần 5 nhận câu 3a sau khi chờ thêm 5 giây; không cặp nào khóa tạm; hàng chờ không có tin, mailpit không có thư mới; 5 lượt thất bại không gắn tài khoản | BYPASS |
| H33 | 3f, kịch bản 2 của bug | TASK-1284. Ngay sau H32, thử lại từ IP2 với mật khẩu bất kỳ | Câu 3a sau khi chờ thêm 5 giây; vẫn không khóa tạm, không có tin | BYPASS |
| H34 | Bảng 3.3d, #103 | TASK-1284. Mở email A nhận ở H30 trên mailpit | Tiêu đề "Finny: nhiều lần nhập sai mật khẩu"; nội dung đúng từng chữ dòng "5 lần nhập sai trong 1 giờ" của Bảng 3.3d, với "5 lần" và "2 địa chỉ IP"; không có nút Mở trong Finny | BYPASS |
| H35 | 3f, #99 | TASK-1284. Trong 1 giờ, từ cùng IP1: A sai 4 lần, nhập đúng 1 lần, rồi sai thêm 1 lần | Lần nhập đúng vào được ngay, không chờ thêm; lần sai sau cùng nhận câu 3a sau khi chờ thêm 5 giây; số lần sai của cặp là 1, không khóa tạm; A nhận email "nhiều lần nhập sai" ghi "5 lần" và "từ 1 địa chỉ IP" | BYPASS |
| H36 | 3c, 3f, #100 | TASK-1284. A sai 5 lần liên tiếp từ IP1 nên cặp khóa tạm; A thử lại 2 lần từ IP1 lúc đang khóa | Cả hai lần nhận câu 3c sau khi chờ thêm 5 giây; lượt có lý do khóa tạm; không có email mới vì hai lần này | BYPASS |
| E26 | QT-05b a | TASK-1284. A sai 2 lần từ IP1 và 2 lần từ IP2 trong 1 giờ | Cả 4 lần nhận câu 3a ngay, không chờ thêm; hàng chờ không có tin | BYPASS |
| E27 | QT-05b a | TASK-1284. A có 4 lần sai cách đây 61 phút (2 lần mỗi IP), sai thêm 1 lần bây giờ | Câu 3a ngay, không chờ thêm; hàng chờ không có tin | BYPASS |
| E28 | QT-05b a | TASK-1284. A có 4 lần sai cách đây 59 phút (2 lần mỗi IP), sai thêm 1 lần bây giờ | Câu 3a sau khi chờ thêm; hàng chờ có 1 tin "nhiều lần nhập sai" | BYPASS |
| E29 | QT-05b d | TASK-1284. A có 5 lần sai từ 2 địa chỉ IP, tất cả cách đây 61 phút; A nhập đúng mật khẩu | Đăng nhập được ngay, không chờ thêm | BYPASS |
| E30 | QT-05a, QT-05b d | TASK-1284. Hai email, một có tài khoản và một không; mỗi email sai 4 lần từ IP1 rồi lần 5 từ IP2 | Lần 5 của hai email có cùng mã trạng thái, mã lỗi và nội dung trả về; cả hai đều chờ thêm 5 giây | BYPASS |
| E31 | mục 6 dòng 6 | TASK-1284. A đã sai 4 lần trong 1 giờ (2 lần mỗi IP); sáu yêu cầu sai mật khẩu của A từ sáu địa chỉ IP khác gửi cùng lúc | Cả sáu nhận câu 3a sau khi chờ thêm; có đủ 10 lượt thất bại; hàng chờ có đúng 1 tin về nhập sai | BYPASS |
| E32 | 3b, 3f, #102 | TASK-1284. A sai 5 lần liên tiếp từ IP1 trong 1 giờ | Lần 5 nhận câu 3b sau khi chờ thêm 5 giây; cặp bị khóa tạm, có 1 dòng nhật ký Khóa tạm; A nhận đúng 1 email, là email khóa tạm | BYPASS |
| E33 | QT-05 b | TASK-1284. Sau H29 (A đã nhận email "nhiều lần nhập sai"), trong cùng giờ A sai tiếp 2 lần từ IP2 | Lần sau cùng nhận câu 3b; cặp A và IP2 khóa tạm, có dòng nhật ký Khóa tạm; không có email khóa tạm, hàng chờ vẫn chỉ 1 tin | BYPASS |
| E34 | QT-05b b, #102 | TASK-1284. A bị khóa tạm từ IP1 và đã nhận email khóa tạm; trong cùng giờ A sai 1 lần từ IP2 | Câu 3a sau khi chờ thêm; không có email "nhiều lần nhập sai", hàng chờ vẫn chỉ 1 tin | BYPASS |
| E35 | QT-05b b, #103 | TASK-1284. Tin về nhập sai gần nhất của A được xếp cách đây 61 phút; trong 1 giờ qua A có 6 lần sai từ 3 địa chỉ IP (2 lần mỗi IP), chưa lần nào được gửi email vì hạn mức; A sai thêm 1 lần từ một trong ba IP đó | Hàng chờ thêm đúng 1 tin "nhiều lần nhập sai", ghi "7 lần" và "3 địa chỉ IP" | BYPASS |
| E36 | QT-05 h, #99 | TASK-1284. A đã đủ 5 lần sai trong 1 giờ từ 2 địa chỉ IP; quản trị viên cấp lại mật khẩu tạm cho A; A sai thêm 1 lần | Câu 3a ngay, không chờ thêm | BYPASS |
| E37 | QT-05 h, #99 | TASK-1284. A sai 5 lần liên tiếp từ IP1 và bị khóa tạm; quản trị viên bấm Gỡ khóa tạm; A nhập đúng mật khẩu từ IP1 | Đăng nhập được ngay, không chờ thêm | BYPASS |
| E38 | 2b, 3f | TASK-1284. Email sai dạng `abc`: sai 3 lần từ IP1 rồi 2 lần từ IP2 | Lần 5 nhận câu 3a sau khi chờ thêm; không khóa tạm, hàng chờ không có tin; các lượt ghi email là "không hợp lệ" | BYPASS |
| E39 | QT-05b d | TASK-1284. A sai 4 lần trong 1 giờ (2 lần mỗi IP) rồi nhập đúng mật khẩu | Đăng nhập được ngay, không chờ thêm | BYPASS |
| E40 | 3d, 3f, #103 | TASK-1284. Tài khoản A Đã khóa; sau lúc khóa, email của A bị sai 5 lần trong 1 giờ từ 2 địa chỉ IP; rồi nhập đúng mật khẩu | Lần sai thứ 5 nhận câu 3a và lần nhập đúng nhận câu 3d, cả hai sau khi chờ thêm; không có email "nhiều lần nhập sai"; không có phiên | BYPASS |
| E41 | 3c, QT-05 d, #100 | TASK-1284. A có 4 lần sai từ IP1 cách đây hơn 1 giờ, sai lần 5 từ IP1 (cặp khóa tạm), thử thêm 4 lần từ IP1 lúc đang khóa, rồi sai 1 lần từ IP2 | Lần từ IP2 nhận câu 3a ngay, không chờ thêm: lần thử lúc đang khóa tạm không cộng vào 5 lần trong 1 giờ | BYPASS |
| E42 | QT-05 a, QT-05b b | TASK-1284. Mười yêu cầu sai mật khẩu của A từ IP1 gửi cùng lúc | Đúng một dòng nhật ký Khóa tạm như E04; hàng chờ có đúng 1 tin về nhập sai | BYPASS |
| E43 | 3f, mục 6 dòng 17 | TASK-1284. Trên trình duyệt, email A đã đủ 5 lần sai trong 1 giờ; nhập sai mật khẩu rồi bấm Đăng nhập | Nút Đăng nhập mờ và hiện chữ đang gửi trong lúc chờ; khoảng 5 giây sau hiện câu 3a; không hiện câu lỗi kết nối hay hết thời gian chờ; ô Email giữ nguyên | BYPASS |
| E44 | 3f, QT-05b d | TASK-1284. A bị sai 20 lần trong 1 giờ từ 5 địa chỉ IP, mỗi địa chỉ 4 lần; rồi A nhập đúng mật khẩu từ địa chỉ thứ sáu | Không cặp nào khóa tạm, tài khoản vẫn Đang hoạt động; A đăng nhập được sau khi chờ thêm | BYPASS |
| E45 | 3d, 3f, #103 | TASK-1284. Tài khoản A Đã khóa do nghỉ việc; email của A bị sai 6 lần trong 1 giờ từ 2 địa chỉ IP; rồi nhập đúng mật khẩu | Lần sai thứ 5, thứ 6 và lần nhập đúng đều chờ thêm; lần nhập đúng nhận câu 3d của người đã nghỉ việc; không có email "nhiều lần nhập sai" | BYPASS |
| E46 | QT-05b a, #99 | TASK-1284. A có 5 lần sai: lần đầu cách đây 61 phút, bốn lần sau trong 1 giờ qua; A nhập đúng mật khẩu | Đăng nhập được ngay, không chờ thêm | BYPASS |
| E47 | QT-05 d, #99 | TASK-1284. Sau H31 (A vừa đăng nhập đúng khi email đã đủ ngưỡng), A đăng xuất rồi nhập đúng lần nữa trong cùng giờ | Vẫn đăng nhập được sau khi chờ thêm 5 giây; không thêm email | BYPASS |
| E48 | 4.2 2f, #101 | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; A đang đăng nhập, nhập sai mật khẩu ở hộp hỏi lại mật khẩu | Câu 2f hiện ngay, không chờ thêm; không có email "nhiều lần nhập sai" vì lần này | BYPASS |
| E49 | 4.2 2a, #101 | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; A đang đăng nhập, nhập sai ô Mật khẩu hiện tại ở Đổi mật khẩu | Câu 2a hiện ngay, không chờ thêm; không có email "nhiều lần nhập sai" vì lần này | BYPASS |
| E50 | QT-05 e, #101 | TASK-1284. Trong 1 giờ: A sai 4 lần ở màn hình đăng nhập, đăng nhập đúng, sai 1 lần ở hộp hỏi lại mật khẩu, đăng xuất rồi đăng nhập đúng | Không có email "nhiều lần nhập sai"; lần đăng nhập sau cùng vào ngay, không chờ thêm | BYPASS |
| E51 | QT-05 e, #101 | TASK-1284. A đang đăng nhập từ IP1, sai 5 lần liên tiếp ở hộp hỏi lại mật khẩu; rồi email A bị sai 1 lần ở màn hình đăng nhập từ IP2 | Cặp A và IP1 khóa tạm, A nhận email khóa tạm như trước; lần sai từ IP2 nhận câu 3a ngay, không chờ thêm | BYPASS |
| E52 | Redis mất dữ liệu | TASK-1284. A sai 5 lần liên tiếp từ IP1 (cặp khóa tạm, email đủ ngưỡng); xóa dữ liệu của A trong Redis như khi dựng lại container; A thử lại từ IP1, rồi sai 1 lần từ IP2 | Lần từ IP1 vẫn nhận câu 3c với đúng giờ hết khóa, không chờ thêm; lần từ IP2 nhận câu 3a ngay | BYPASS |
| E53 | Redis tự hết hạn | TASK-1284. A sai 1 lần; xem dữ liệu của A trong Redis | Có đúng một khóa cho email của A, hạn sống còn lại lớn hơn 0 và không quá 1 giờ | BYPASS |
| E54 | QT-05 h | TASK-1284. A đã đủ 5 lần sai trong 1 giờ từ 2 địa chỉ IP; quản trị viên khóa tài khoản A; A nhập đúng mật khẩu | Câu 3d ngay, không chờ thêm | BYPASS |
| R24 | 2b | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; gọi thẳng máy chủ với mật khẩu trống | Máy chủ từ chối ngay, không chờ thêm; không có lượt đăng nhập; lần thử sau đó vẫn chờ thêm như trước | BYPASS |
| R25 | 3f, phụ thuộc email | TASK-1284. Máy chủ thư đang từ chối thư gửi A; A sai lần 5 trong 1 giờ (từ 2 địa chỉ IP), rồi sai lần 6 | Cả hai lần vẫn nhận câu 3a sau khi chờ thêm; tin "nhiều lần nhập sai" ở trạng thái gửi lỗi và được gửi lại theo cơ chế sẵn có; lần 6 không tạo tin thứ hai | BYPASS |
| R26 | mục 6 dòng 6 | TASK-1284. Email A đã đủ 5 lần sai trong 1 giờ; một địa chỉ IP gửi quá giới hạn số lần đăng nhập mỗi phút | Yêu cầu vượt giới hạn bị từ chối ngay bằng câu thao tác quá nhanh (MSG-CHUNG-32), không chờ thêm; không có lượt đăng nhập cho yêu cầu đó | BYPASS |
| R27 | Redis lỗi | TASK-1284. Redis báo lỗi ở lệnh ghi lần sai; một email có tài khoản và một email không có tài khoản cùng nhập sai | Cả hai nhận cùng một lỗi hệ thống chung (mã 500, MSG-CHUNG-33), không phải câu 3a; lượt thất bại vẫn được ghi; không có tin trong hàng chờ | BYPASS |
| R28 | Redis lỗi | TASK-1284. Redis báo lỗi ở lệnh đọc đầu yêu cầu; A nhập đúng mật khẩu | Lỗi hệ thống chung; không có phiên, không có lượt đăng nhập, số lần sai của cặp không đổi | BYPASS |
| R29 | Redis không trả lời | TASK-1284. Redis nhận lệnh nhưng không trả lời; A nhập sai mật khẩu | Yêu cầu kết thúc bằng lỗi hệ thống chung khi hết thời gian chờ của lệnh Redis, không treo; lệnh ghi không được gửi lại | BYPASS |
| R30 | QT-05 h, Redis lỗi | TASK-1284. A đã đủ 5 lần sai trong 1 giờ; Redis báo lỗi lúc xóa sau khi quản trị viên cấp lại mật khẩu tạm cho A | Việc cấp lại vẫn thành công và mật khẩu tạm mới dùng được; lỗi được ghi log; lần thử kế tiếp của A vẫn chờ thêm | BYPASS |
| R31 | Redis dừng | TASK-1284. Trên stack dev, A đang bị khóa tạm từ IP1; dừng Redis; đăng nhập bằng email của A và bằng một email không có tài khoản; bật lại Redis rồi thử lại | Lúc dừng: hai email nhận cùng một lỗi hệ thống chung, không có phiên nào được tạo. Bật lại: đăng nhập được như thường; cặp A và IP1 vẫn khóa tạm tới đúng giờ cũ | BYPASS |
| H41 | Bước 3, 5c | TASK-1313. N đăng nhập đúng mật khẩu (phiên mới) | Đăng nhập được: có phiên Đang mở không có pháp nhân; kết quả đăng nhập và lời đọc phiên ghi đã nghỉ việc, không pháp nhân, không ô quyền nào dù N còn vai trò; lượt thành công và dòng nhật ký Đăng nhập như mọi lần đăng nhập | PASS |
| H42 | QT-43.4 e | TASK-1313. Phiên mới của N gọi GET /auth/me và GET /me/profile | Cả hai được nhận; Hồ sơ của tôi trả đủ các khối: tài khoản, hồ sơ nhân viên kèm ngày nghỉ việc, vai trò, dữ liệu cá nhân đã che, phiên đang mở | PASS |
| H43 | Đăng xuất | TASK-1313. N đăng xuất ở phiên mới; rồi ở một phiên cũ | Mỗi phiên sang Đã kết thúc với lý do Đăng xuất; yêu cầu kế tiếp bằng phiên đó bị từ chối như phiên đã kết thúc; phiên còn lại của N không đổi | PASS |
| H44 | Bảng 3.7d | TASK-1313. Phiên cũ của N, sau khi hồ sơ cuối cùng sang Đã nghỉ việc, gọi GET /auth/me và GET /me/profile | Cả hai được nhận; lời đọc phiên ghi đã nghỉ việc, không pháp nhân, không ô quyền; trong DB phiên vẫn Đang mở (chưa có thời điểm kết thúc) và còn giữ pháp nhân đã chọn; không có dòng nhật ký kết thúc phiên | PASS |
| H45 | Bảng 3.7d | TASK-1313. Phiên cũ của N đổi token làm mới sau khi đã nghỉ việc | Nhận cặp token mới; phiên vẫn Đang mở; token mới vẫn chỉ gọi được ba route được phép | PASS |
| H46 | QT-23.4 d | TASK-1313. Một hồ sơ của N về Đang làm việc; phiên cũ gọi GET /users rồi GET /auth/me | Yêu cầu ngay sau đó được nhận như trước khi nghỉ; lời đọc phiên không còn ghi đã nghỉ việc, pháp nhân và ô quyền của phiên trở lại; không phải đăng nhập lại | PASS |
| H47 | QT-43.4 c | TASK-1313. Người có vai trò, chưa có hồ sơ nhân viên nào: đăng nhập, GET /users, PATCH /me/profile, chuyển pháp nhân | Tất cả được nhận như trước; lời đọc phiên không ghi đã nghỉ việc | PASS |
| H48 | QT-43.4 b, QT-16.3 e | TASK-1313. Người có một hồ sơ Đã nghỉ việc ở Hoàn Long và một hồ sơ Đang làm việc ở pháp nhân đang ngừng hoạt động: làm các việc như H47 | Không bị giới hạn: kết quả như H47 | PASS |
| H49 | 5c | TASK-1313. Trình duyệt, tiếng Việt: N đăng nhập | Mở trang Hồ sơ của tôi; trên trang có câu 5c bản 25/12 (ghi "pháp nhân"); menu trái không có phân hệ nào; đầu trang không có ô chọn pháp nhân; menu tài khoản chỉ có Hồ sơ của tôi và Đăng xuất | PASS |
| H50 | 5c | TASK-1313. Sau H49, tải lại cả trang | Vẫn ở Hồ sơ của tôi; câu 5c vẫn hiện | PASS |
| H51 | QT-43.4 e, mục 4.2 | TASK-1313. N xem trang Hồ sơ của tôi khi còn một phiên khác đang mở | Số điện thoại và Pháp nhân mặc định hiện dạng chỉ xem; không có nút Lưu, không có nút Đổi mật khẩu; dòng của phiên khác không có nút Kết thúc; email, họ tên, lần đăng nhập trước, hồ sơ nhân viên, vai trò, dữ liệu cá nhân và nhãn phiên đang dùng hiện như thường | PASS |
| H52 | 5c | TASK-1313. N gõ thẳng địa chỉ Trang chủ, trang Đổi mật khẩu, trang Người dùng và một địa chỉ không có | Cả bốn lần đều về Hồ sơ của tôi với câu 5c; trang kia không hiện và không đọc dữ liệu; chỉ địa chỉ trang Người dùng (trang cần ô quyền) gửi một lời báo mở màn hình, ba địa chỉ còn lại không gửi gì | PASS |
| H53 | Đăng xuất | TASK-1313. N bấm Đăng xuất ở menu tài khoản | Về màn hình đăng nhập, không có hộp hỏi và không có câu 6a | PASS |
| H54 | 5c | TASK-1313. Như H49, giao diện tiếng Anh | Câu 5c tiếng Anh cùng nghĩa với bản tiếng Việt; các phần còn lại như H49 | PASS |
| H55 | Bảng 3.7d | TASK-1313. Trình duyệt đang mở trang Người dùng bằng phiên cũ; hồ sơ cuối cùng của N sang Đã nghỉ việc; N bấm mở một người dùng | Màn hình về Hồ sơ của tôi với câu 5c; không về màn hình đăng nhập, không có câu 6a, không có hộp lỗi; menu trái không còn phân hệ; dữ liệu của người dùng kia không hiện | PASS |
| H56 | QT-23.4 d | TASK-1313. Sau H55, một hồ sơ của N về Đang làm việc; N tải lại trang | Ứng dụng mở lại với pháp nhân và menu như trước khi nghỉ; không còn câu 5c | PASS |
| E61 | QT-43.4 a | TASK-1313. Hồ sơ duy nhất của N còn Đang làm việc, đã ghi ngày nghỉ việc là hôm nay (chưa tới 00:00); gọi GET /users | Chưa bị giới hạn: yêu cầu được nhận | PASS |
| E62 | QT-23.4 b | TASK-1313. Mọi hồ sơ của N Đã nghỉ việc, một hồ sơ đã ghi ngày làm việc lại là ngày mai; gọi GET /users | Vẫn bị giới hạn: mã nghỉ việc | PASS |
| E63 | QT-43.4 a | TASK-1313. N có hai hồ sơ ở hai pháp nhân, một Đã nghỉ việc và một Đang làm việc; gọi GET /users; rồi hồ sơ thứ hai sang Đã nghỉ việc, gọi lại bằng cùng phiên | Lần đầu được nhận; lần sau nhận mã nghỉ việc | PASS |
| E64 | Bảng 3.7d | TASK-1313. Phiên cũ gửi 20 yêu cầu GET /users cùng lúc với việc hồ sơ cuối cùng chuyển Đã nghỉ việc; lặp nhiều lần | Mỗi yêu cầu hoặc được nhận hoặc nhận mã nghỉ việc, không có lỗi hệ thống; mọi yêu cầu gửi sau khi việc chuyển đã lưu đều nhận mã nghỉ việc; phiên vẫn Đang mở | PASS |
| E65 | Bảng 3.7d | TASK-1313. N có hai phiên cũ trên hai thiết bị khi hồ sơ cuối cùng sang Đã nghỉ việc | Cả hai phiên cùng bị giới hạn từ yêu cầu kế tiếp; đăng xuất phiên này không kết thúc phiên kia | PASS |
| E66 | QT-04 c, issue #110 | TASK-1313. N đang dùng mật khẩu tạm còn hạn: đăng nhập rồi gọi GET /me/profile và POST /auth/change-password | Có phiên; Hồ sơ của tôi được nhận, không bị đòi đổi mật khẩu trước; đổi mật khẩu nhận mã nghỉ việc, mật khẩu tạm giữ nguyên | PASS |
| E67 | QT-04 c, issue #110 | TASK-1313. Trình duyệt: N đang dùng mật khẩu tạm còn hạn, đăng nhập; rồi gõ địa chỉ trang Đổi mật khẩu | Mở Hồ sơ của tôi với câu 5c, không mở màn hình đổi mật khẩu và không có câu 5a; gõ địa chỉ trang Đổi mật khẩu cũng về Hồ sơ của tôi | PASS |
| E68 | QT-34 h | TASK-1313. N bị từ chối ở hai route có ô quyền (GET /users; GET /users/:id, nơi service tự xét ô), một route không có ô quyền (PATCH /me/profile) và lời báo mở màn hình (POST /access/screen-checks) | Hai lời gọi /users và lời báo mở màn hình mỗi việc có đúng một dòng Bị từ chối, lý do thiếu quyền, đúng đường dẫn và ô quyền, không ghi pháp nhân đang làm việc, có ghi pháp nhân mà N còn vai trò; PATCH /me/profile không thêm dòng nào. Ba route đầu nhận mã nghỉ việc; lời báo mở màn hình nhận 403 `PERMISSION_DENIED` | PASS |
| E69 | QT-07 a | TASK-1313. Phiên của N không có yêu cầu nào trong 31 phút, rồi gọi GET /me/profile | Bị từ chối vì phiên hết hạn như mọi phiên, không phải mã nghỉ việc | BYPASS |
| E70 | Triển khai | TASK-1313. Giao diện bản mới chạy với máy chủ bản trước: lời đọc phiên không có cờ đã nghỉ việc, kết quả đăng nhập có câu báo 5c | Giao diện coi là chưa có cờ và chạy như bản trước: vào Hồ sơ của tôi, câu 5c hiện một lần sau đăng nhập; không báo lỗi sai hợp đồng | PASS |
| E71 | 5c | TASK-1313. Trình duyệt: N đăng nhập và ở Hồ sơ của tôi; theo dõi các lời gọi máy chủ | Chỉ có lời đọc phiên và lời đọc Hồ sơ của tôi; không có lời gọi nào tới /approvals/access, /payroll-requests/pending-for-me, /partner-code-changes/waiting-for-me, /auth/companies, /access/screen-checks; không có lời gọi nào bị từ chối | PASS |
| E72 | Bảng 3.7d | TASK-1313. Trình duyệt đang mở bằng phiên cũ, menu tài khoản đang ghi "Đề nghị chờ tôi duyệt (2)"; N vừa nghỉ việc; cửa sổ lấy lại tiêu điểm nên khung trang đọc lại dữ liệu nền và bị từ chối | Về Hồ sơ của tôi với câu 5c, không có hộp lỗi; mục và con số đề nghị chờ duyệt không còn hiện; lấy lại tiêu điểm thêm ba lần không phát sinh lời gọi nào nữa tới các địa chỉ ở E71 | PASS |
| E73 | Bảng 3.7d | TASK-1313. Như E72, nhưng ba lời đọc dữ liệu nền bị từ chối cùng lúc | Chỉ một lần chuyển về Hồ sơ của tôi; không lặp chuyển hướng, không gọi lại | PASS |
| E74 | 5c | TASK-1313. N mở liên kết đăng nhập có kèm trang đích là trang Người dùng rồi đăng nhập; sau đó mở lại địa chỉ trang đăng nhập khi đang có phiên | Cả hai lần đều tới Hồ sơ của tôi, không tới trang đích | PASS |
| E75 | 5c | TASK-1313. Sau H52, N bấm Back của trình duyệt | Vẫn ở Hồ sơ của tôi; trang trước đó không hiện lại | PASS |
| E76 | QT-46.3 b, issue #120 | TASK-1313. Kế toán của Mindra đã nghỉ việc, còn vai trò ở Mindra, bị từ chối một lần: gọi GET /partners; làm lại với lời báo mở màn hình Danh bạ đối tác; rồi lập báo cáo ngoại lệ của tháng đó | Lần Bị từ chối có trong báo cáo của Mindra, không có trong báo cáo của Hoàn Long | PASS |
| E77 | QT-46.3 b, issue #120 | TASK-1313. Như E76, nhưng người đó không còn vai trò ở pháp nhân nào | Lần Bị từ chối có trong báo cáo của Hoàn Long, không có trong báo cáo của Mindra | PASS |
| E78 | QT-34 h, issue #120 | TASK-1313. Trình duyệt: N gõ thẳng địa chỉ một trang cần ô quyền (trang Người dùng, trang sửa một đối tác, sổ Nhật ký chung); lấy lại tiêu điểm cửa sổ. Làm thêm: N đang mở một trang thì hồ sơ cuối cùng sang Đã nghỉ việc và trang đó đọc dữ liệu | Mỗi lần gõ thẳng gửi đúng một lời báo mở màn hình, đúng phân hệ, ô Xem và đường dẫn không kèm phần sau dấu hỏi, nên có đúng một dòng Bị từ chối; không gửi lại khi lấy lại tiêu điểm. Trường hợp sau không gửi lời báo, vì máy chủ đã ghi lời đọc bị từ chối | PASS |
| E79 | issue #120 | TASK-1313. Như E78, nhưng máy chủ trả lời quá giới hạn số yêu cầu (429) cho lời báo mở màn hình | Vẫn về Hồ sơ của tôi với câu 5c, không có hộp lỗi, không gửi lại | PASS |
| E80 | 5c, issue #121 | TASK-1313. Trình duyệt mở trang Người dùng bằng phiên cũ, N có vai trò ở hai pháp nhân; hồ sơ cuối cùng sang Đã nghỉ việc; N chọn pháp nhân khác ở đầu trang. Làm thêm: một trang vừa hiện thông báo lỗi ở góc màn hình thì yêu cầu của trang bị từ chối vì nghỉ việc | Về Hồ sơ của tôi, chỉ có câu 5c; không có câu báo của lần chuyển pháp nhân, không còn thông báo ở góc màn hình; không gửi lời báo mở màn hình | PASS |
| E81 | Bảng 3.7d | TASK-1313. Trình duyệt mở trang Vai trò và quyền bằng phiên cũ, đã bật một ô mà chưa lưu; hồ sơ cuối cùng sang Đã nghỉ việc. Lần một bấm Lưu; lần hai bấm sang trang khác để hiện câu hỏi dữ liệu chưa lưu, rồi khung trang đọc dữ liệu nền và bị từ chối | Cả hai lần về Hồ sơ của tôi với câu 5c, không có hộp hỏi nào còn lại, không gửi lời báo mở màn hình; sau đó mở lại địa chỉ trang Vai trò và quyền thì về Hồ sơ của tôi và gửi đúng một lời báo | PASS |
| E82 | issue #120 | TASK-1313. Như E78, gõ địa chỉ có chữ hoa: /System/Users | Như E78: gửi đúng một lời báo, đúng phân hệ | PASS |
| R41 | QT-43.4 e, mục 4.2 | TASK-1313. Phiên mới của N gọi PATCH /me/profile đổi số điện thoại và pháp nhân mặc định | Mã nghỉ việc; số điện thoại và pháp nhân mặc định không đổi; không có dòng nhật ký | PASS |
| R42 | Mục 4.3 | TASK-1313. Phiên mới của N gọi POST /auth/active-company với pháp nhân N còn vai trò; rồi GET /users | Cả hai nhận mã nghỉ việc; phiên vẫn không có pháp nhân | PASS |
| R43 | Mục 4.3 | TASK-1313. N gọi GET /auth/companies | Mã nghỉ việc, không trả danh sách pháp nhân | PASS |
| R44 | Bảng 3.7d | TASK-1313. Sau khi nghỉ việc, phiên cũ của N (đang làm việc ở Hoàn Long, đủ ô quyền FIN-01) gọi GET /users và POST /users; phiên cũ của một kế toán đã nghỉ việc gọi GET /partners | Cả ba nhận mã nghỉ việc; không có người dùng mới | PASS |
| R45 | QT-43.4 e, issue #110 | TASK-1313. N gọi POST /auth/change-password với mật khẩu hiện tại đúng và mật khẩu mới hợp lệ | Mã nghỉ việc; mật khẩu không đổi; các phiên của N không kết thúc; không có email "mật khẩu đã đổi" | PASS |
| R46 | QT-43.4 e, issue #110 | TASK-1313. N có hai phiên; ở phiên này gọi DELETE /me/sessions/:id của phiên kia | Mã nghỉ việc; phiên kia vẫn Đang mở; không có dòng nhật ký | PASS |
| R47 | QT-43.4 e | TASK-1313. Người đã nghỉ việc là Tổng giám đốc của một yêu cầu gửi Tổng giám đốc đang chờ và là người gửi một yêu cầu khác: gọi GET /approvals/access, GET /approvals, GET /approvals/:id, tải tệp đính kèm, approve, reject, withdraw | Mọi lời gọi nhận mã nghỉ việc; hai yêu cầu giữ nguyên trạng thái | PASS |
| R48 | QT-44.7 f | TASK-1313. Người đã nghỉ việc là người xác nhận hợp lệ của một đề nghị tài khoản nhận lương đang chờ và là người gửi một đề nghị khác: gọi pending-for-me, xem đề nghị, mở giấy tờ, approve, reject, withdraw | Mọi lời gọi nhận mã nghỉ việc; hai đề nghị vẫn Chờ xác nhận; không có dòng nhật ký mở hộp thoại hay mở giấy tờ | PASS |
| R49 | FIN-03 4.10 | TASK-1313. Người đã nghỉ việc là người duyệt bước đang chờ của một yêu cầu đổi mã đối tác và là người gửi một yêu cầu khác: gọi waiting-for-me, xem yêu cầu, approve, reject, withdraw | Mọi lời gọi nhận mã nghỉ việc; hai yêu cầu giữ nguyên trạng thái; mã đối tác không đổi | PASS |
| R50 | QT-43.4 e | TASK-1313. Lấy toàn bộ route từ chính ứng dụng đang chạy, gồm cả route chỉ có trong bộ test; gọi từng route bằng phiên mới, rồi bằng phiên cũ của N | Mọi route nhận mã nghỉ việc, trừ đúng ba route được phép, lời báo mở màn hình (luôn từ chối, xem R53) và các route công khai (đăng nhập, đổi token làm mới, kiểm tra sức khỏe); số route đã gọi bằng số route của ứng dụng; số dòng Bị từ chối bằng số route có ô quyền | PASS |
| R51 | QT-03b, QT-05 e | TASK-1313. N gọi một route cần nhập lại mật khẩu, kèm mật khẩu sai, năm lần liên tiếp | Cả năm lần nhận mã nghỉ việc, không phải câu mật khẩu sai; số lần sai của cặp email và IP không tăng, không khóa tạm | PASS |
| R52 | 3d | TASK-1313. Tài khoản của N Đã khóa (việc 00:00 đã khóa); N nhập đúng mật khẩu | Như trước: câu 3d dành cho người đã nghỉ việc, lượt thất bại, không có phiên | PASS |
| R53 | QT-43.4 e, issue #120 | TASK-1313. Người đã nghỉ việc còn vai trò có đủ mọi ô quyền: gửi lời báo mở màn hình với từng ô trong danh mục quyền, bằng phiên cũ rồi phiên mới | Mọi lần nhận 403 `PERMISSION_DENIED`, không lần nào được nhận, không trả dữ liệu; mỗi lần thêm đúng một dòng Bị từ chối lý do thiếu quyền; phiên không đổi. Trước khi nghỉ, cùng người đó được nhận ở mọi ô | PASS |
| R54 | NFR 11 | TASK-1313. Người đã nghỉ việc gửi lời báo mở màn hình với ô mà phân hệ không có, phân hệ lạ, đường dẫn có dấu hỏi, đường dẫn không bắt đầu bằng "/", đường dẫn dài hơn 512 ký tự, thân rỗng | Mọi lần nhận 400; không có dòng nhật ký nào | PASS |
| R55 | NFR 11 | TASK-1313. Một người gửi 31 lời báo mở màn hình trong một phút; ngay sau đó một người khác ở cùng địa chỉ IP gửi một lời báo | Lời báo thứ 31 nhận 429, không thêm dòng nhật ký; người kia được trả lời như thường | BYPASS |
| H61 | 5b | TASK-1317. Trình duyệt, tiếng Việt: K đăng nhập | Mở Hồ sơ của tôi với câu 5b; không có hộp không có quyền; menu trái không có phân hệ nào; đầu trang không có ô chọn pháp nhân; menu tài khoản chỉ có Hồ sơ của tôi và Đăng xuất, nút tài khoản không kèm số; trình duyệt chỉ đọc phiên và Hồ sơ của tôi, không gọi /approvals/access, /payroll-requests/pending-for-me, /partner-code-changes/waiting-for-me, /auth/companies, /access/screen-checks | PASS |
| H62 | 5b, MSG-CHUNG-01 | TASK-1317. K đang ở Hồ sơ của tôi, gõ thẳng địa chỉ trang Người dùng (/system/users) | Bị đưa về Hồ sơ của tôi; hiện một hộp không có quyền; câu 5b vẫn nằm trên trang phía sau hộp; trang Người dùng không hiện và không đọc dữ liệu; gửi đúng một lời báo mở màn hình (FIN-01, ô Xem, đường dẫn /system/users), nhật ký có đúng một dòng Bị từ chối | PASS |
| H63 | MSG-CHUNG-01 | TASK-1317. Sau H62, bấm Đóng; rồi tải lại trang | Hộp mất, trang còn câu 5b; sau khi tải lại vẫn ở Hồ sơ của tôi với câu 5b, hộp không hiện lại, không gửi thêm lời báo | PASS |
| H64 | 5b | TASK-1317. K gõ thẳng địa chỉ Trang chủ (/) | Bị đưa về Hồ sơ của tôi kèm một hộp không có quyền; Trang chủ không hiện, không đọc vai trò hay đề nghị chờ duyệt; không gửi lời báo mở màn hình, không có dòng Bị từ chối (Trang chủ không cần ô quyền) | PASS |
| H65 | UC 4.2 | TASK-1317, sửa lời 2026-12-26 theo TASK-1349. K ở Hồ sơ của tôi bấm Đổi mật khẩu, rồi bấm Hủy; sau đó gõ thẳng /change-password | Modal Đổi mật khẩu mở trên Hồ sơ của tôi ở cả hai cách, không có hộp không có quyền, không gửi lời báo; Hủy thì ở lại Hồ sơ của tôi (chạy lại cùng H16 của TC-05) | PASS |
| H66 | UC 4.2 | TASK-1317. K sửa số điện thoại rồi Lưu; bấm Kết thúc ở một phiên khác của mình; đổi mật khẩu với mật khẩu hiện tại đúng | Cả ba việc làm được như trước khi sửa: số điện thoại được lưu, phiên kia kết thúc, đổi mật khẩu xong thì về màn hình đăng nhập với câu đã đổi mật khẩu | PASS |
| H67 | 5b, MSG-CHUNG-01 | TASK-1317. Như H62, giao diện tiếng Anh | Câu 5b và câu trong hộp không có quyền bằng tiếng Anh, cùng nghĩa với bản tiếng Việt; nút của hộp ghi Close | PASS |
| H68 | G3a | TASK-1317. L chỉ có một vai trò, ở Hoàn Long, và đang đăng nhập; quản trị viên gỡ vai trò đó; L thao tác tiếp rồi đăng nhập lại | Phiên cũ của L đã kết thúc nên L về màn hình đăng nhập; đăng nhập lại thì có phiên không có pháp nhân, mở Hồ sơ của tôi với câu 5b, không có hộp không có quyền, menu trái không có phân hệ nào | PASS |
| E91 | QT-34 h | TASK-1317. K gõ thẳng một trang cần ô quyền có cổng quyền riêng (trang sửa một đối tác), rồi một trang kèm tham số (/ledger/journal?from=2026-12-01) | Mỗi lần bị đưa về kèm một hộp; mỗi lần đúng một lời báo, đúng phân hệ (FIN-03, FIN-13), ô Xem, đường dẫn không kèm phần sau dấu hỏi; cổng quyền của chính trang đó không gửi lời báo thứ hai | PASS |
| E92 | 5b | TASK-1317. K lần lượt gõ thẳng ba trang không cần ô quyền: Xác nhận của Tổng giám đốc, Đề nghị chờ tôi duyệt, một yêu cầu đổi mã đối tác | Cả ba lần bị đưa về kèm một hộp; không trang nào hiện hay đọc dữ liệu; không gửi lời báo mở màn hình | PASS |
| E93 | 5b | TASK-1317. K gõ thẳng một địa chỉ không có (/khong-co-trang), rồi địa chỉ của một phân hệ chưa có trang (/cash) | Cả hai lần bị đưa về kèm một hộp; không hiện trang Không tìm thấy trang; không gửi lời báo | PASS |
| E94 | 5b | TASK-1317. K gõ địa chỉ của trang được mở ở dạng khác: /Profile, /profile/, /profile?x=1, /CHANGE-PASSWORD | Trang mở như thường ở cả bốn lần; không có hộp, không gửi lời báo | PASS |
| E95 | QT-34 h | TASK-1317. K gõ địa chỉ trang đóng có chữ hoa: /System/Users | Như H62: bị đưa về, một hộp, đúng một lời báo cho FIN-01 | PASS |
| E96 | 5b | TASK-1317. Sau H62 và đã bấm Đóng: K bấm Back, rồi Forward của trình duyệt | Cả hai lần vẫn ở Hồ sơ của tôi; trang Người dùng không hiện lại; không có hộp mới; không gửi thêm lời báo | PASS |
| E97 | MSG-CHUNG-01 | TASK-1317. Như H62, hộp đang mở: K bấm phím Esc | Hộp đóng như khi bấm nút Đóng; trang còn câu 5b; hộp không hiện lại | PASS |
| E98 | MSG-CHUNG-01 | TASK-1317. Như H62, hộp đang mở và chưa đóng: K tải lại trang | Sau khi tải lại ở Hồ sơ của tôi với câu 5b, hộp không còn; việc tải lại không gửi thêm lời báo | PASS |
| E99 | MSG-CHUNG-01, QT-34 h | TASK-1317. Sau H63: K gõ thẳng lại đúng địa chỉ trang Người dùng; đóng hộp; rồi gõ thẳng danh bạ đối tác | Mỗi lần mở là một lần bị đưa về: hộp hiện lại ở mỗi lần, mỗi lần thêm đúng một lời báo; kể cả H62 có ba lời báo và ba dòng Bị từ chối | PASS |
| E100 | QT-34 h | TASK-1317. Sau H62: cửa sổ mất rồi lấy lại tiêu điểm ba lần; mạng mất rồi có lại | Không gửi thêm lời báo mở màn hình; hộp đã đóng không hiện lại | PASS |
| E101 | 5b | TASK-1317. K chưa đăng nhập, mở liên kết đăng nhập kèm trang đích là trang Người dùng rồi đăng nhập; sau đó mở lại địa chỉ trang đăng nhập khi đang có phiên | Cả hai lần tới Hồ sơ của tôi với câu 5b, không tới trang đích; không có hộp không có quyền; không gửi lời báo | PASS |
| E102 | 5a, UC 4.2 1a | TASK-1317. Người không có vai trò đang dùng mật khẩu tạm còn hạn: đăng nhập; rồi gõ thẳng /, /system/users, /profile | Luôn ở trang Đổi mật khẩu với câu 5a như trước khi sửa; không có hộp không có quyền; không gửi lời báo. Đổi mật khẩu xong rồi đăng nhập lại thì như H61 | PASS |
| E103 | G3a | TASK-1317. Sau H68, L bấm Back của trình duyệt cho tới địa chỉ một trang đã xem ở phiên trước | Bị đưa về Hồ sơ của tôi kèm một hộp; trang cũ và dữ liệu của phiên trước không hiện lại; trang đó cần ô quyền thì có đúng một lời báo | PASS |
| E104 | Đăng xuất | TASK-1317. K bấm Đăng xuất khi đang ở Hồ sơ của tôi, rồi bấm Back | Về màn hình đăng nhập, không có hộp hỏi; bấm Back không hiện lại Hồ sơ của tôi hay dữ liệu của K, không có hộp không có quyền (câu báo ở màn hình đăng nhập lúc này thuộc phần việc về nút Back của session khác) | PASS |
| E105 | 5c, issue #121 | TASK-1317. K2 không có vai trò, có một hồ sơ nhân viên Đang làm việc; K2 gõ thẳng trang Người dùng nên hộp đang mở; hồ sơ sang Đã nghỉ việc; K2 đóng hộp rồi bấm Lưu số điện thoại | Yêu cầu bị từ chối vì nghỉ việc; trang chỉ còn câu 5c, không còn câu 5b, không có hộp không có quyền; Hồ sơ của tôi thành chỉ xem | PASS |
| E106 | 5b | TASK-1317. Như H61 rồi H62, ở cửa sổ rộng 390 và 768 | Nút menu mở ngăn kéo không có phân hệ nào; hộp không có quyền nằm gọn trong màn hình, đọc được cả câu, nút Đóng bấm được | PASS |
| E107 | QT-33, UC 4.2 | TASK-1317. Gọi máy chủ bằng phiên của K: GET /approvals/access, GET /approvals, GET /payroll-requests/pending-for-me, GET /partner-code-changes/waiting-for-me, GET /auth/companies | Máy chủ trả như trước khi sửa: K không tham gia yêu cầu nào, các danh sách rỗng; không có dữ liệu của người khác; không có dòng Bị từ chối (các việc này không cần ô quyền) | PASS |
| E108 | QT-07 a, issue #126 | TASK-1378. Phiên của A không có yêu cầu nào trong 31 phút, rồi trong 11 giờ; đổi token làm mới và gửi một yêu cầu | Đổi token được, yêu cầu được chấp nhận; hạn của phiên là 12 giờ kể từ lúc đăng nhập | PASS |
| E109 | QT-07 a | TASK-1378. Phiên của N (đã nghỉ việc) tạo cách đây 12 giờ 1 phút, rồi gọi GET /me/profile | Bị từ chối vì phiên hết hạn như mọi phiên, không phải mã nghỉ việc | PASS |
| R61 | QT-08 a, QT-34 h | TASK-1317. Gọi máy chủ bằng phiên của K: GET /users, GET /partners, POST /users | Cả ba nhận 403 `PERMISSION_DENIED`; mỗi lần đúng một dòng Bị từ chối lý do thiếu quyền, không ghi pháp nhân; không trả dữ liệu, không có người dùng mới | PASS |
| R62 | mục 6 dòng 11, QT-46.3 b | TASK-1317. Phiên của K gửi một lời báo mở màn hình cho ô Xem của FIN-01; rồi lập báo cáo ngoại lệ của tháng đó | 403 `PERMISSION_DENIED`; đúng một dòng Bị từ chối, đúng đường dẫn và ô quyền, không ghi pháp nhân; lần Bị từ chối có trong báo cáo của Hoàn Long, không có trong báo cáo của Mindra | PASS |
| R63 | UC 4.3, QT-08 a | TASK-1317. Phiên của K gọi POST /auth/active-company với một pháp nhân đang hoạt động | Bị từ chối bằng 409 như trước khi sửa; phiên vẫn không có pháp nhân đang làm việc | PASS |
| R64 | mục 6 dòng 11 | TASK-1317. Như H62, nhưng máy chủ trả 429 cho lời báo mở màn hình; làm lại với 500; làm lại khi máy chủ không trả lời | Cả ba lần vẫn bị đưa về Hồ sơ của tôi kèm hộp không có quyền; không có hộp lỗi hay câu lỗi nào khác; lời báo không được gửi lại | PASS |
| R65 | mục 6 dòng 11 vế đầu | TASK-1317. Kế toán có vai trò ở Hoàn Long, không có ô Xem FIN-01, gõ thẳng /system/users; người giữ vai trò chưa có ô quyền nào (Thủ quỹ) mở Trang chủ và Hồ sơ của tôi | Từ TASK-1383 (US-16): kế toán được đưa về Trang chủ kèm hộp không có quyền, không về Hồ sơ của tôi; Thủ quỹ mở được Trang chủ với câu 6b; menu trái và menu tài khoản của cả hai không đổi | PASS |
| R66 | 5b vế đầu, QT-08 b | TASK-1317. Người chỉ còn vai trò ở pháp nhân ngừng hoạt động đăng nhập, mở Trang chủ và một trang mình có ô Xem | Như H15: vào pháp nhân đó để xem, có nhãn ngừng hoạt động và câu 4.3 bước 3c; không bị đưa về Hồ sơ của tôi, không có hộp, không có câu 5b | PASS |
| R67 | 5c, issue #121 | TASK-1317. N (đã nghỉ việc, tài khoản còn mở) gõ thẳng /system/users, rồi / | Như H52 và E78: về Hồ sơ của tôi, chỉ có câu 5c; không có hộp không có quyền, không có câu 5b; trang cần ô quyền có đúng một lời báo; /change-password vẫn đóng với N | PASS |
| R68 | Chính | TASK-1317. Khách chưa đăng nhập gõ thẳng /system/users | Về màn hình đăng nhập kèm trang đích như trước khi sửa; không có hộp không có quyền, không gửi lời báo | PASS |
| H69 | QT-05b đã bỏ, ví dụ của BA | TASK-1373, TASK-1574. Trong 1 giờ, từ IP1: A sai 4 lần, đăng nhập đúng, đăng xuất, sai 1 lần; lần thử tiếp theo A nhập đúng | Lần thử tiếp theo được kiểm ngay, không chờ: A vào được, có phiên và lượt thành công; cả 7 lần đều trả lời ngay; không cặp nào khóa tạm; hàng chờ không có tin nào; Redis không có khóa `login-failures:` của email A | PASS |
| H70 | QT-05b đã bỏ, ví dụ của BA | TASK-1373. Như H69, nhưng lần thử tiếp theo A nhập sai | Câu 3a ngay, không chờ; số lần sai của cặp A và IP1 là 2; không khóa tạm; hàng chờ không có tin nào | PASS |
| H71 | 3b, 3c, QT-05 | TASK-1373. A sai 5 lần liên tiếp từ IP1, rồi nhập đúng mật khẩu từ IP1 lúc đang khóa | Lần 5 nhận câu 3b ngay, lần sau nhận câu 3c ngay; cặp khóa tạm 15 phút, có 1 dòng nhật ký Khóa tạm; A nhận đúng 1 email, tiêu đề "Finny: tài khoản bị khóa tạm", nội dung đúng dòng Khóa tạm của Bảng 3.3d; không có email nào khác | PASS |
| H72 | QT-05b đã bỏ, màn hình | TASK-1373. Trên trình duyệt: A sai 4 lần, đăng nhập đúng, đăng xuất, sai 1 lần; rồi nhập sai lần nữa và bấm Đăng nhập | Câu 3a hiện ngay; nút Đăng nhập không mờ trong 5 giây như bản trước; ô Email giữ nguyên | PASS |
| E122 | QT-05b đã bỏ | TASK-1373. A bị nhập sai 20 lần trong 1 giờ từ 5 địa chỉ IP, mỗi địa chỉ 4 lần; rồi A nhập đúng từ địa chỉ thứ sáu | Cả 20 lần nhận câu 3a ngay; không cặp nào khóa tạm, tài khoản vẫn Đang hoạt động; hàng chờ không có tin nào, A không nhận email nào; lần nhập đúng vào ngay; có 20 lượt thất bại và 1 lượt thành công | PASS |
| E111 | QT-05a | TASK-1373. Hai email, một có tài khoản và một không; mỗi email sai 6 lần liên tiếp từ IP1 | Từng lần của hai email có cùng mã trạng thái, mã lỗi và nội dung trả về (bốn lần câu 3a, câu 3b, câu 3c), chỉ giờ hết khóa lệch theo lúc khóa; cả 12 lần trả lời ngay; chỉ email có tài khoản có 1 tin khóa tạm | PASS |
| E112 | QT-05a, QT-05b đã bỏ | TASK-1373. Email không có tài khoản bị nhập sai 20 lần trong 1 giờ từ 5 địa chỉ IP, mỗi địa chỉ 4 lần | Cả 20 lần nhận câu 3a ngay; không cặp nào khóa tạm; hàng chờ không có tin; 20 lượt thất bại không gắn tài khoản | PASS |
| E113 | QT-05 a, đồng thời | TASK-1373. Mười yêu cầu sai mật khẩu của A từ IP1 gửi cùng lúc | Đúng 1 dòng nhật ký Khóa tạm; nhiều nhất 5 lượt có lý do sai mật khẩu, các lượt còn lại có lý do khóa tạm; hàng chờ có đúng 1 tin, loại khóa tạm | PASS |
| E114 | QT-05 b, đồng thời | TASK-1373. A đã sai 4 lần từ IP1 và 4 lần từ IP2; hai yêu cầu sai mật khẩu của A, một từ mỗi địa chỉ, gửi cùng lúc | Cả hai cặp khóa tạm, có 2 dòng nhật ký Khóa tạm; hàng chờ có đúng 1 tin khóa tạm | PASS |
| E115 | QT-05 e | TASK-1373. A đang đăng nhập từ IP1; email A đã bị sai 5 lần ở màn hình đăng nhập trong 1 giờ từ hai địa chỉ khác; A sai 5 lần liên tiếp ở hộp hỏi lại mật khẩu. Làm lại với tài khoản B ở ô Mật khẩu hiện tại của Đổi mật khẩu | Bốn lần đầu nhận câu sai mật khẩu của màn hình đó ngay; lần 5 khóa tạm cặp của người đó với IP1; mỗi người nhận 1 email khóa tạm; có 2 dòng nhật ký Khóa tạm | PASS |
| E116 | QT-05 h | TASK-1373. A sai 5 lần liên tiếp từ IP1 và bị khóa tạm; quản trị viên bấm Gỡ khóa tạm; A nhập đúng mật khẩu từ IP1 | Gỡ khóa tạm thành công; A đăng nhập được ngay; số lần sai của cặp là 0 | PASS |
| E117 | Chuyển bản, QT-05 b | TASK-1373. Hàng chờ có 1 tin loại `REPEATED_WRONG_PASSWORDS` của A do bản trước xếp cách đây 10 phút, chưa gửi; A sai 5 lần liên tiếp từ IP1 | Cặp khóa tạm như thường; A nhận email khóa tạm, vì tin cũ không tính vào hạn mức một email khóa tạm mỗi giờ; tin cũ giữ nguyên, không có email "nhiều lần nhập sai mật khẩu" nào đi | PASS |
| E118 | Chuyển bản, hàng chờ | TASK-1373. Cho máy chủ gửi tin cũ ở E117, chờ quá thời gian hẹn gửi lại | Không có email "nhiều lần nhập sai mật khẩu"; tin cũ sang trạng thái gửi lỗi kèm lý do, vẫn 1 lần thử, không được gửi lại; email khóa tạm vẫn gửi được | PASS |
| E119 | Chuyển bản, Redis | TASK-1373. Redis còn khóa `login-failures:` của email A với 6 lần sai do bản trước ghi, hạn sống còn 40 phút; A nhập sai 1 lần rồi nhập đúng | Câu 3a ngay, rồi vào được ngay; khóa trong Redis không bị sửa: vẫn 6 phần tử, hạn sống còn lại lớn hơn 0 và không quá 40 phút | PASS |
| E120 | Chuyển bản, biến môi trường | TASK-1373. Backend đọc cấu hình còn đặt `LOGIN_ALERT_ATTEMPTS=5`, `LOGIN_ALERT_WINDOW_MINUTES=60`, `LOGIN_ALERT_DELAY_MS=5000`; làm lại với `LOGIN_ALERT_DELAY_MS=0` và với giá trị không phải số | Cả ba lần cấu hình hợp lệ, backend khởi động được; cấu hình đọc ra không có ba biến này | PASS |
| E121 | Chuyển bản, docs/operations.md mục 5 | TASK-1373. So nhánh với `develop`: thư mục `finny_be/prisma`; rồi chạy bản backend của `develop` trên database và Redis mà bản mới vừa dùng, đăng nhập sai 5 lần từ hai địa chỉ rồi đăng nhập đúng | `schema.prisma` và thư mục migration không đổi; bản trước khởi động được, đếm và chờ lại theo QT-05b của nó, đăng nhập được | PASS |
| R69 | 3b, phụ thuộc email | TASK-1373. Máy chủ thư đang từ chối thư gửi A; A sai 5 lần liên tiếp từ IP1 | Lần 5 vẫn nhận câu 3b ngay và cặp bị khóa tạm; tin khóa tạm ở trạng thái gửi lỗi và được gửi lại theo cơ chế sẵn có; không có tin thứ hai | PASS |
| R70 | mục 6 dòng 6 | TASK-1373. Một địa chỉ IP gửi quá giới hạn số lần đăng nhập mỗi phút với email A | Yêu cầu vượt giới hạn bị từ chối ngay bằng câu thao tác quá nhanh (MSG-CHUNG-32); không có lượt đăng nhập cho yêu cầu đó, số lần sai của cặp không tăng | PASS |
| R71 | Redis dừng | TASK-1373. Trên stack dev, A đang bị khóa tạm từ IP1; dừng Redis; đăng nhập bằng email của A và bằng một email không có tài khoản; bật lại Redis rồi thử lại | Lúc dừng: hai email nhận cùng một lỗi hệ thống chung (do bước giới hạn số yêu cầu), không có phiên nào được tạo. Bật lại: đăng nhập được như thường; cặp A và IP1 vẫn khóa tạm tới đúng giờ cũ | PASS |
| R72 | 3d, QT-05b đã bỏ | TASK-1373. Tài khoản A Đã khóa; sau lúc khóa, email của A bị sai 5 lần trong 1 giờ từ 2 địa chỉ IP (3 và 2 lần); rồi nhập đúng mật khẩu | Năm lần sai nhận câu 3a ngay, lần nhập đúng nhận câu 3d ngay; không có phiên; hàng chờ không có tin nào | PASS |

Cách chạy ngày 2026-12-09: các case có màn hình (H01, H03 đến H06, H08, H09, E07, E14, E15, R01 đến R08, R10, R11) chạy trên Chrome thật qua `pw`, với backend và frontend chạy trên database riêng `finny_release`; ảnh chụp ở `artifacts/`. Mọi case chạy qua HTTP trên Postgres thật trong `finny_be/test/login.e2e-spec.ts`.

Phần bổ sung ngày 2026-12-23: các case cũ gọi câu báo bằng mã nhánh (H04 dòng 2a; E05, E18, R05 câu 3b) nên giữ nguyên dòng; từ lần chạy tới, "câu 3b" và "dòng 2a" là câu của bản đặc tả ngày 2026-12-22. R21, R22 giữ hành vi đang có; đặc tả ngày 2026-12-22 muốn lần gây khóa ở hai màn hình đó hiện câu 3b, việc này ngoài phạm vi story.

Cách chạy ngày 2026-12-23: chạy 20 case mới và 14 case cũ bị thay đổi chạm tới; 41 case cũ còn lại giữ kết quả trước, H09 vẫn BYPASS. Chạy trên Chrome thật qua `pw`, backend và frontend chạy trên database riêng `finny_release`, dữ liệu do lệnh cài đặt ban đầu tạo; email kiểm trên mailpit, dòng nhật ký, hàng chờ và bộ đếm kiểm trong database. E06 và E23 chạy qua HTTP với hai địa chỉ IP. Ngoài ra `finny_be/test/login.e2e-spec.ts` qua 36/36.

| Case cũ chạy lại | Lý do |
| --- | --- |
| H04 | Dòng 2a đổi chữ |
| H13, E16, E17, R06 | Khóa tạm ở màn hình đăng nhập: nút mờ, câu 3c, hết khóa |
| H16 | Câu 5b phải giữ nguyên |
| E07, H19 | Màn hình đăng nhập điền sẵn email, ô Mật khẩu nay có chữ gợi ý |
| H22 | Nút Hiện mật khẩu của ô nay có chữ gợi ý |
| E05, E06, E18, R05 | Câu 3b đổi chữ |
| R01 | Câu 2b ở ô nay có chữ gợi ý; phần gọi thẳng máy chủ chạy ở bộ e2e |

Phần bổ sung ngày 2026-12-24 (bug TASK-1284): 45 case mới, đều PASS. Không case cũ nào phải BYPASS: các case cũ về khóa tạm không ghi thời gian trả lời, nên vẫn đúng khi lần sai thứ 5 và lần gặp câu 3c nay chờ thêm 5 giây. Dòng "Ngoài phạm vi" của bảng coverage ngày 2026-12-22 còn ghi 3f; từ ngày 2026-12-24 nhánh 3f thuộc phạm vi, theo bảng coverage thứ hai.

Cách kiểm:

- QC chạy tay trên môi trường TEST, cần hai địa chỉ IP thật và chờ đủ 5 giây: H30, H31 (kịch bản 1 của bug), H32, H33 (kịch bản 2 của bug), H29 (ví dụ dòng 3 của mục 4.1), H34 (hộp thư), H35, H36, E32, E48, E49 (các mục "QC kiểm" làm được bằng tay), E43 (màn hình).
- Test e2e qua HTTP trên Postgres và Redis thật: H29 đến H36, E26 đến E42, E44 đến E54, R24 đến R26. Địa chỉ IP đặt qua header mà máy chủ test tin cậy; mỗi test dùng email riêng và không xóa Redis của stack.
- Unit test với Redis giả báo lỗi hoặc không trả lời: R27 đến R30. Test e2e làm thêm R27, R28, R30 bằng cách cho riêng một lệnh Redis của kho đếm báo lỗi. Không dừng hẳn Redis ở e2e vì dừng Redis của stack test làm mọi yêu cầu lỗi ngay ở bước giới hạn số yêu cầu, trước khi tới đăng nhập.
- Chạy tay trên stack dev: R31.

Cách chạy ngày 2026-12-24:

- App thật (backend bản build, frontend, Postgres, Redis, mailpit của stack dev), thời gian chờ thật 5 giây: H29 đến H36, E26 đến E54, R24, R25, R26, R31. Hai địa chỉ IP là giả lập: gửi header `X-Forwarded-For` tới máy chủ frontend, nơi tin cậy proxy trên cùng máy như khi chạy sau nginx. Chưa thử từ hai mạng thật; QC chạy trên môi trường TEST.
- Mốc 59 và 61 phút (E27, E28, E29, E35, E41, E46) dựng bằng cách ghi thẳng dữ liệu với thời điểm cũ, không chờ thật. Tài khoản test thêm thẳng vào database.
- Trình duyệt (Chrome qua `pw`): E43, và màn hình của H31, H36, E32. Nút hiện "Đang đăng nhập…" và mờ trong khoảng 5,2 giây rồi mới hiện kết quả.
- R25: dừng mailpit nên tin ở trạng thái gửi lỗi; bật lại, tin được gửi sau 5 phút.
- R31: dừng rồi bật lại Redis của stack dev.
- R27, R28, R30 chạy ở e2e với riêng lệnh Redis của kho đếm báo lỗi; R29 chạy ở unit test với Redis không trả lời. Không dựng được các lỗi này trên app thật mà không sửa code.
- Case cũ ở bảng dưới chạy lại bằng bộ e2e của backend; frontend không đổi nên không chụp lại ảnh.

| Case cũ chạy lại ở `/release` của TASK-1284 | Lý do |
| --- | --- |
| H01, H02, H13 | Đăng nhập đúng nay đi qua bước đọc số lần sai và xét chờ thêm |
| E02 | Bốn lần sai, một lần đúng, bốn lần sai nữa từ một địa chỉ IP: vẫn không khóa tạm; theo issue #99 lần sai thứ 5 trở đi nay chờ thêm và có một email "nhiều lần nhập sai" |
| R02, R03, R04, E11 | Lần sai ở 3a nay được cộng theo email |
| R05, R16, R17, R18, R19, E05, E18 | Lần sai thứ 5 liên tiếp nay chờ thêm rồi mới hiện câu 3b; email khóa tạm phải còn nguyên |
| R06, R20, E12, E16, E17 | Lần gặp câu 3c nay chờ thêm |
| E01, E03, E04, E06, E23 | Bộ đếm của cặp, gửi cùng lúc, hạn mức một email mỗi giờ nay tính chung hai loại email |
| R07 đến R11 | Câu 3d, 3e khi mật khẩu đúng; tài khoản Đã khóa không nhận email "nhiều lần nhập sai" |
| R21, R22 | Màn hình Đổi mật khẩu và hộp hỏi lại mật khẩu: giữ nguyên, không chờ thêm |

Phần bổ sung ngày 2026-12-25 (TASK-1313): 53 case mới, chạy ở `/release` ngày 2026-12-25: 52 PASS, R55 BYPASS. Không case cũ nào phải BYPASS. Các case cũ gọi câu báo bằng mã nhánh (H10, H17) giữ nguyên dòng; từ lần chạy tới, "câu 5c" là câu của bản đặc tả ngày 2026-12-25, ghi "pháp nhân". BA đã trả lời câu 13, 14, 15 ngày 2026-12-25 đúng như giả định; E76 đến E79 và R53 đến R55 thêm theo ví dụ của BA ở issue #120; E80 đến E82 thêm sau khi review code.

| Case cũ phải chạy lại | Lý do |
| --- | --- |
| H08, E15, H18 | Guard mật khẩu tạm đổi thứ tự với bước xét nghỉ việc; người không nghỉ việc phải như trước |
| H10, H17 | Người đã nghỉ việc đăng nhập: kết quả có thêm cờ, câu 5c đổi chữ |
| H11, H16, H27 | Người chưa có hồ sơ, người không có vai trò: không bị ảnh hưởng; câu 5b giữ nguyên |
| H03, E14 | Đăng xuất là một trong ba route được phép |
| R07 đến R09 | Đăng nhập khi tài khoản Đã khóa, kể cả câu dành cho người đã nghỉ việc |
| Mở thẳng một trang không có ô quyền khi chưa nghỉ việc (NFR 11) | Lời báo mở màn hình có giới hạn số yêu cầu riêng theo người dùng |
| US-06: R13 | Tổng giám đốc đã nghỉ việc gọi khóa khẩn: vẫn bị từ chối, nay với mã nghỉ việc |
| US-05: H02, H04, H07 đến H09, R08 đến R10 | Hồ sơ của tôi, đổi mật khẩu, kết thúc phiên của người không nghỉ việc phải như trước |
| US-09: H35, H43 | Việc 00:00 khóa tài khoản; người đã nghỉ còn tài khoản mở |

Cách kiểm dự kiến: H41 đến H48, E61 đến E66, E68, E69, R41 đến R46, R50 đến R52 là test e2e trên Postgres và Redis thật ở `finny_be/test/resigned-access.e2e-spec.ts`; R47 đến R49, E76, E77 ở `resigned-approvals.e2e-spec.ts`; R53, R54 ở `screen-access.e2e-spec.ts`; H49 đến H56, E67, E70 đến E75, E78 đến E82 có test của frontend (MSW) ở `/work` và chạy lại trên Chrome thật qua `pw` ở `/release`, kèm ảnh.

Phần bổ sung TASK-1317 (2026-12-25): 33 case mới, chạy ở `/release` ngày 2026-12-25: 33 PASS. Không case cũ nào phải BYPASS. Các case cũ gọi câu báo bằng mã nhánh (H16, H27) giữ nguyên dòng; từ lần chạy tới, câu 5b phải còn sau khi tải lại trang. Ghi chú của H16, H27 ở cuối tệp (gõ thẳng `/` vẫn mở trang chủ trống) là hiện trạng trước TASK-1317; H64 thay cho ghi chú đó.

| Case cũ phải chạy lại ở `/release` của TASK-1317 | Lý do |
| --- | --- |
| H16, H27 | Người không có vai trò đăng nhập: câu 5b nay hiện theo phiên |
| H08, H18, E15 | Mật khẩu tạm vẫn được xét trước nhánh mới |
| H15, R15 | Người chỉ còn pháp nhân ngừng hoạt động không được rơi vào nhánh mới |
| H49 đến H53, E67, E71 đến E75, E78 đến E82 | Người đã nghỉ việc: cùng chỗ sửa ở `RequireAuth`, menu, dữ liệu nền; chỉ câu 5c, không có hộp |
| E70 | Giao diện mới với máy chủ trước TASK-1313: lời đọc phiên không có cờ nghỉ việc nên người đó nay đi theo nhánh 5b sau trang mở đầu; ở trang mở đầu vẫn chỉ có câu 5c |
| H01, H03, E07, H19 | Đăng nhập, đăng xuất, phiên kết thúc của người có pháp nhân: không đổi |
| US-03: các case mở trang không có ô quyền (câu không có quyền tại chỗ) | Người có pháp nhân mà thiếu quyền giữ nguyên hành vi |
| US-05: H02, H04, H07 đến H09 | Hồ sơ của tôi, đổi mật khẩu, kết thúc phiên của người có pháp nhân |
| US-14: H02, E15, R10 | Mục Đề nghị chờ tôi duyệt và số ở nút tài khoản của người có pháp nhân không đổi |

Cách chạy TASK-1317 ngày 2026-12-25, sau khi rebase lên `develop` (5e1de99f):

- Chrome thật qua `pw`, backend bản build, frontend, Postgres và Redis của stack dev, người dùng test thêm thẳng vào database: H61 đến H68, E91 đến E106, R64 đến R68. Back, Forward, tải lại và phím Esc bấm thật.
- Số dòng Bị từ chối đếm trong nhật ký: H62 một dòng; H62 cùng E99 ba dòng; E91 mỗi lần mở một dòng; R67 một dòng; E102 không có dòng nào. Mở lại năm lần thì thêm đúng năm dòng.
- E96 làm thêm một bước: hộp còn mở thì gõ thẳng một trang khác rồi bấm Back; hộp không hiện lại.
- R64: câu trả lời 429, 500 và việc không trả lời được giả lập ở trình duyệt.
- H68: vai trò gỡ bằng lời gọi máy chủ của quản trị viên. E105, R66: đổi trạng thái hồ sơ và pháp nhân thẳng trong database.
- R61 đến R63, E107 chạy ở `finny_be/test/no-role-session.e2e-spec.ts` trên Postgres và Redis thật, không có ảnh.
- Case cũ ở bảng trên: chạy lại bằng `finny_be/test/login.e2e-spec.ts`, `resigned-access.e2e-spec.ts`, `screen-access.e2e-spec.ts`, `access.e2e-spec.ts` và test của frontend (`router.test.tsx`, `features/auth`, `features/access`, `features/pending-approval`), không chạy lại từng case trên Chrome trừ phần trùng với E102, R65 đến R68.

Cách kiểm dự kiến của TASK-1317: H61 đến H65, H67, E91 đến E106, R64 đến R68 có test của frontend (MSW, dựng hai lần như bản chạy thật) ở `/work` và chạy lại trên Chrome thật qua `pw` ở `/release`, kèm ảnh cho từng case có màn hình; Back, Forward, tải lại và phím Esc bấm thật trên trình duyệt. R61 đến R63, E107 và phần máy chủ của H66, H68 là test e2e trên Postgres và Redis thật ở `finny_be/test/no-role-session.e2e-spec.ts` (tệp mới, chỉ là test giữ hành vi: máy chủ không sửa). Số dòng Bị từ chối của H62, E91, E99 đếm trong nhật ký ở `/release`.

Phần bổ sung TASK-1373 và bug TASK-1574 (chạy ngày 2026-12-31): 20 case mới, đều PASS. 45 case của TASK-1284 (H29 đến H36, E26 đến E54, R24 đến R31) chuyển BYPASS, lý do ở mục Ghi chú kết quả. Dòng "Ngoài phạm vi" của bảng coverage ngày 2026-12-22 ghi 3f là đúng trở lại: nhánh này đã bỏ.

Cách kiểm:

- Test e2e qua HTTP trên Postgres và Redis thật (`finny_be/test/login-wrong-passwords.e2e-spec.ts`): H69 đến H71, E111 đến E119, E122, R69, R70, R72. Chạy cùng tệp này trên `develop` 0caaf938 thì 7 trên 15 test đỏ: H69, H70, E122, E114, E115, E117 (cùng E118), E119.
- Unit test: E120 (`env.schema.spec.ts`); thêm ở `auth.service.spec.ts` một ca cho H69 kiểm không còn bộ hẹn giờ nào.
- Trên Chrome thật, backend, frontend và mailpit thật: H69, H71, H72 theo đúng các bước của QC ở TASK-1574. Chạy tay trên stack dev: R71, E121 (backend `develop` chạy trên database và Redis mà bản mới vừa dùng; ở đó bug hiện đúng như QC tả).

| Case cũ chạy lại bằng bộ e2e của backend và test `features/auth` của frontend | Lý do |
| --- | --- |
| H01, H02, H13, E02 | Đăng nhập đúng không còn đi qua bước đọc số lần sai trong 1 giờ và bước xét chờ |
| R02, R03, R04, E11 | Lần sai ở 3a không còn được cộng theo email |
| R05, R06, R16 đến R20, E01, E03, E04, E05, E12, E16, E17, E18 | Lần sai thứ 5 liên tiếp và lần gặp câu 3c không còn chờ; khóa tạm và email khóa tạm phải còn nguyên |
| E06, E23 | Hạn mức một email mỗi giờ nay chỉ tính email khóa tạm; lần khóa sau 61 phút xếp tin khóa tạm |
| R07 đến R11, E13 | Câu 3d, 3e và lần đăng nhập đua với việc cấp lại mật khẩu: `login` được gộp lại như trước PR #161 |
| R21, R22 | Màn hình Đổi mật khẩu và hộp hỏi lại mật khẩu: giữ nguyên |
| Bộ e2e của US-06, US-05, US-04 chạm tới QT-05 h (`user-locks`, `users`, `user-edits`, `profile`, `setup`, `admin-command`) | Chín chỗ của QT-05 h bỏ bước xóa kho đếm 1 giờ; `setUpGroup` của bộ test bỏ bước xóa Redis |

## Ảnh chụp

TASK-1574 (2026-12-31, dữ liệu test):

- `artifacts/H69-truoc-khi-sua-hop-thu.png`: H69 trên `develop` trước khi sửa. Email "nhiều lần nhập sai mật khẩu" của kinhdoanh@hoanlong.vn; email khóa tạm trong ảnh là của lần chạy H71 trước đó.
- `artifacts/H72-buoc-4-sai-mot-lan-sau-khi-dang-xuat.png`: H72, bước 4 của QC. Câu 3a, nút Đăng nhập bấm được ngay.
- `artifacts/H72-buoc-5-sai-them-lan-nua.png`: H72. Sai thêm một lần, vẫn câu 3a.
- `artifacts/H69-buoc-5-dang-nhap-duoc.png`: H69, bước 5 của QC. Đăng nhập được.
- `artifacts/H69-buoc-6-hop-thu.png`: H69, bước 6 của QC. Hộp thư trống.
- `artifacts/H71-buoc-1-lan-5-khoa-tam.png`: H71. Sai 5 lần liên tiếp thì khóa tạm.
- `artifacts/H71-buoc-2-hop-thu.png`, `artifacts/H71-buoc-3-email-khoa-tam.png`: H71. giamdoc@mindra.vn nhận một email khóa tạm; các thư khác trong ảnh là của những lần chạy trước.

TASK-1317 (2026-12-25, dữ liệu test):

- `artifacts/E100-buoc-1-mang-co-lai.png`: E100. Mạng có lại, hộp không hiện lại.
- `artifacts/E101-buoc-1-khong-toi-trang-dich.png`: E101. Đăng nhập với trang đích là trang Người dùng.
- `artifacts/E102-buoc-1-mat-khau-tam.png`: E102. Mật khẩu tạm, ngay sau khi đăng nhập.
- `artifacts/E102-buoc-2-go-thang.png`: E102. Mật khẩu tạm, gõ thẳng Hồ sơ của tôi, chỉ có câu 5a.
- `artifacts/E103-buoc-1-back.png`: E103. Bấm Back sau khi bị gỡ vai trò.
- `artifacts/E104-buoc-2-back.png`: E104. Đăng xuất rồi bấm Back.
- `artifacts/E105-buoc-2-chi-con-cau-5c.png`: E105. Vừa nghỉ việc, chỉ còn câu 5c.
- `artifacts/E106-buoc-1-ho-so-390.png`: E106. Hồ sơ của tôi, cửa sổ rộng 390.
- `artifacts/E106-buoc-1-ho-so-768.png`: E106. Hồ sơ của tôi, cửa sổ rộng 768.
- `artifacts/E106-buoc-2-hop-390.png`: E106. Hộp không có quyền, cửa sổ rộng 390.
- `artifacts/E106-buoc-2-hop-768.png`: E106. Hộp không có quyền, cửa sổ rộng 768.
- `artifacts/E106-buoc-3-ngan-keo-390.png`: E106. Ngăn kéo không có phân hệ, cửa sổ rộng 390.
- `artifacts/E91-buoc-1-trang-sua-doi-tac.png`: E91. Gõ thẳng trang sửa một đối tác.
- `artifacts/E92-buoc-1-de-nghi-cho-toi-duyet.png`: E92. Gõ thẳng Đề nghị chờ tôi duyệt.
- `artifacts/E93-buoc-1-dia-chi-khong-co.png`: E93. Gõ thẳng một địa chỉ không có.
- `artifacts/E94-buoc-2-dau-gach-cuoi.png`: E94. Hồ sơ của tôi mở với dấu gạch cuối.
- `artifacts/E95-buoc-1-chu-hoa.png`: E95. Địa chỉ viết hoa cũng bị đưa về.
- `artifacts/E96-buoc-1-back.png`: E96. Bấm Back, hộp không hiện lại.
- `artifacts/E97-buoc-1-sau-esc.png`: E97. Sau khi bấm Esc.
- `artifacts/E98-buoc-1-tai-lai-khi-hop-con-mo.png`: E98. Tải lại khi hộp còn mở, hộp không còn.
- `artifacts/E99-buoc-2-hop-hien-lai.png`: E99. Mở một trang khác, hộp hiện lại.
- `artifacts/H61-buoc-1-ho-so-cau-5b.png`: H61. Hồ sơ của tôi với câu 5b, menu trái không có phân hệ, menu tài khoản có hai mục.
- `artifacts/H62-buoc-1-hop-khong-co-quyen.png`: H62. Gõ thẳng trang Người dùng: hộp không có quyền trên Hồ sơ của tôi.
- `artifacts/H63-buoc-2-sau-tai-lai.png`: H63. Sau khi tải lại, câu 5b còn, hộp không hiện lại.
- `artifacts/H64-buoc-1-trang-chu.png`: H64. Gõ thẳng Trang chủ.
- `artifacts/H65-buoc-1-doi-mat-khau.png`: H65. Trang Đổi mật khẩu mở được.
- `artifacts/H66-buoc-1-luu-so-dien-thoai.png`: H66. Lưu được số điện thoại.
- `artifacts/H66-buoc-3-doi-mat-khau-xong.png`: H66. Đổi mật khẩu xong về màn hình đăng nhập.
- `artifacts/H67-buoc-1-tieng-anh.png`: H67. Bản tiếng Anh.
- `artifacts/H68-buoc-2-dang-nhap-lai.png`: H68. Bị gỡ vai trò cuối cùng, đăng nhập lại.
- `artifacts/R64-buoc-2-may-chu-loi.png`: R64. Máy chủ trả 500 cho lời báo, chỉ có hộp không có quyền.
- `artifacts/R65-buoc-1-ke-toan-cau-tai-cho.png`: R65. Kế toán thiếu quyền thấy câu tại chỗ.
- `artifacts/R65-buoc-2-thu-quy-trang-chu.png`: R65. Thủ quỹ mở được Trang chủ.
- `artifacts/R66-buoc-1-phap-nhan-ngung.png`: R66. Pháp nhân ngừng hoạt động, vào để xem.
- `artifacts/R67-buoc-1-da-nghi-viec.png`: R67. Người đã nghỉ việc, chỉ có câu 5c.
- `artifacts/R68-buoc-1-khach.png`: R68. Khách về màn hình đăng nhập.

TASK-1313 (2026-12-25, dữ liệu test):

- `artifacts/H49-buoc-1-ho-so-chi-xem.png`: H49. Đăng nhập xong mở Hồ sơ của tôi với câu 5c, menu trái không có phân hệ.
- `artifacts/H49-buoc-2-menu-tai-khoan.png`: H49, H53. Menu tài khoản chỉ có Hồ sơ của tôi và Đăng xuất.
- `artifacts/H50-buoc-1-tai-lai.png`: H50. Câu 5c còn sau khi tải lại trang.
- `artifacts/H51-buoc-1-toan-trang.png`: H51. Cả trang chỉ xem; các phiên khác không có nút Kết thúc.
- `artifacts/H52-buoc-1-ve-ho-so.png`: H52. Gõ thẳng Trang chủ thì về Hồ sơ của tôi.
- `artifacts/H54-buoc-1-tieng-anh.png`: H54. Bản tiếng Anh.
- `artifacts/H55-buoc-1-bi-gioi-han.png`: H55. Phiên cũ bấm mở một người dùng thì về Hồ sơ của tôi.
- `artifacts/H56-buoc-1-lam-viec-lai.png`: H56. Hồ sơ về Đang làm việc, tải lại trang thì sửa được như trước.
- `artifacts/E67-buoc-1-mat-khau-tam.png`: E67. Đang dùng mật khẩu tạm vẫn vào thẳng Hồ sơ của tôi.
- `artifacts/E70-buoc-1-may-chu-ban-truoc.png`: E70. Lời đọc phiên không có cờ, câu 5c vẫn hiện sau đăng nhập.
- `artifacts/E72-buoc-1-dang-ghi-hai-de-nghi.png`: E72. Trước khi nghỉ, menu tài khoản ghi hai đề nghị chờ duyệt.
- `artifacts/E72-buoc-2-bi-gioi-han.png`: E72. Sau khi nghỉ, mục đó không còn.
- `artifacts/E74-buoc-1-ve-ho-so.png`: E74. Đăng nhập với trang đích là trang Người dùng thì về Hồ sơ của tôi.
- `artifacts/E75-buoc-1-bam-back.png`: E75. Bấm Back vẫn ở Hồ sơ của tôi.
- `artifacts/E78-buoc-1-ve-ho-so.png`: E78. Gõ thẳng trang cần ô quyền.
- `artifacts/E79-buoc-1-qua-gioi-han.png`: E79. Máy chủ trả 429 cho lời báo, không có hộp lỗi.
- `artifacts/E80-buoc-1-chi-cau-5c.png`: E80. Chuyển pháp nhân bị từ chối, chỉ có câu 5c.
- `artifacts/E81-buoc-1-o-chua-luu.png`, `artifacts/E81-buoc-2-ve-ho-so.png`: E81. Ma trận quyền có ô chưa lưu, bấm Lưu thì về Hồ sơ của tôi.
- `artifacts/E82-buoc-1-chu-hoa.png`: E82. Địa chỉ viết hoa cũng về Hồ sơ của tôi.

Các lần chạy trước:

- `artifacts/E43-buoc-1-dang-cho.png`: E43. Nút Đăng nhập mờ, hiện "Đang đăng nhập…" trong lúc chờ thêm.
- `artifacts/E43-buoc-2-cau-3a.png`: E43. Sau khoảng 5 giây hiện câu 3a, ô Email giữ nguyên.
- `artifacts/E32-buoc-5-cau-3b.png`: E32. Lần sai thứ 5 hiện câu 3b sau khi chờ thêm.
- `artifacts/H36-buoc-1-cau-3c.png`: H36. Thử lại lúc đang khóa tạm, hiện câu 3c sau khi chờ thêm.
- `artifacts/H31-buoc-1-vao-duoc-sau-khi-cho.png`: H31. Nhập đúng mật khẩu khi email đã đủ ngưỡng, vào được sau khi chờ thêm.
- `artifacts/H34-buoc-1-email.png`: H34. Email "Finny: nhiều lần nhập sai mật khẩu" trên mailpit.
- `artifacts/H23-H25-H28-man-hinh-dang-nhap-vi.png`: H04, H23, H25, H28. Màn hình đăng nhập tiếng Việt, hai ô trống có chữ gợi ý, dòng 2a mới, phần giới thiệu ghi "pháp nhân".
- `artifacts/H24-H26-man-hinh-dang-nhap-en.png`: H24, H26. Cùng màn hình, tiếng Anh.
- `artifacts/H27-buoc-3-cau-5b.png`: H16, H27. Hồ sơ của tôi với câu 5b ghi "pháp nhân".
- `artifacts/E18-buoc-3-ba-lan.png`: E18. Câu 3b nêu "3 lần" khi giới hạn đặt là 3.
- `artifacts/E20-buoc-1-co-chu.png`: E20. Ô có chữ thì không còn chữ gợi ý.
- `artifacts/E21-buoc-1-hien-mat-khau-o-trong.png`: E21. Chữ gợi ý vẫn hiện sau khi bấm Hiện mật khẩu.
- `artifacts/E22-buoc-2-phien-het-han.png`: E07, H19, E22. Câu 6a, ô Email điền sẵn, ô Mật khẩu có chữ gợi ý.
- `artifacts/E24-buoc-1-doi-mat-khau.png`: E24. Ba ô của màn hình Đổi mật khẩu không có chữ gợi ý.
- `artifacts/E25-buoc-1-hop-xac-nhan.png`: E25. Hộp Xác nhận bằng mật khẩu không có chữ gợi ý.
- `artifacts/R01-buoc-1-bo-trong-mat-khau.png`: R01. Câu 2b khi bỏ trống ô Mật khẩu.
- `artifacts/R16-buoc-5-cau-3b-vi.png`: R05, R16. Câu 3b mới, nút Đăng nhập mờ.
- `artifacts/R17-buoc-5-email-khong-co-tai-khoan.png`: E05, R17. Câu 3b giống hệt với email không có tài khoản.
- `artifacts/R18-buoc-5-cau-3b-en.png`: R18. Câu 3b tiếng Anh.
- `artifacts/R20-buoc-2-cau-3c.png`: R06, R20, E16. Câu 3c không đổi.
- `artifacts/R21-buoc-5-doi-mat-khau-khoa-tam.png`: R21. Màn hình Đổi mật khẩu vẫn hiện câu 3c.
- `artifacts/R22-buoc-2-hop-xac-nhan-khoa-tam.png`: R22. Hộp xác nhận vẫn hiện câu 3c.
- `artifacts/R23-buoc-1-hai-o-trong.png`: R23. Câu 2b ở cả hai ô, chữ gợi ý vẫn hiện.

## Ghi chú kết quả

- H29 đến H36, E26 đến E54, R24 đến R31: BYPASS từ ngày 2026-12-31 (TASK-1373, TASK-1574). BA bỏ hẳn QT-05b ở Release 0 (bình luận ngày 2026-12-25 trên issue #99 và #101): không cộng lần sai trong 1 giờ, không chờ thêm 5 giây, không gửi email "nhiều lần nhập sai mật khẩu". Thay bằng H69 đến H72, E111 đến E122, R69 đến R72. Năm case trong số này vẫn còn đúng nhưng viết trên tiền đề "email đã đủ ngưỡng": E51 (thay bằng E115), R24 (R01 cũ), R26 (R70), R31 (R71), E37 (E116).

- E07, E69: BYPASS từ ngày 2026-12-26 (TASK-1378). BA bỏ mốc 30 phút không thao tác ở issue #126; thay bằng E108, E109. Hai case mới chạy bằng test e2e.

- TASK-1313, cách chạy ngày 2026-12-25: H41 đến H48, E61 đến E66, E68, E69, E76, E77, R41 đến R54 chạy bằng test e2e trên Postgres và Redis thật. H49 đến H56, E67, E70 đến E72, E74, E75, E78 đến E82 chạy trên Chrome thật qua `pw`, máy chủ và database thật; trạng thái hồ sơ đổi thẳng trong database. E70 bỏ cờ khỏi lời đáp và E79 giả lời đáp 429 ngay ở trình duyệt. E71 đọc từ danh sách lời gọi ghi lại ở H49 và H50.
- R55: bỏ giới hạn riêng của lời báo mở màn hình, dùng giới hạn chung của dự án như mọi route khác (người dùng quyết định ngày 2026-12-25), nên case không còn áp dụng.
- E73 chỉ chạy bằng test frontend (MSW). Sau khi PR #165 (TASK-1319) merge, khung trang đọc thêm `/partner-code-changes/waiting-for-me`; E71 đến E73 đã phủ cả lời đọc này bằng test frontend.
- H55 lần đầu thiếu dòng Bị từ chối, vì `GET /users/:id` xét ô quyền trong service. Đã sửa, thêm vào E68 và chạy lại đạt.
- H16, H27: đăng nhập xong thì vào đúng Hồ sơ của tôi. Kiểm thêm ngoài các bước của case: người này gõ thẳng địa chỉ `/` thì vẫn mở được trang chủ trống, không có dữ liệu nghiệp vụ. Đặc tả ngày 2026-12-22 muốn đưa về Hồ sơ của tôi kèm câu không có quyền; hành vi này có từ trước, nằm ở `out_of_scope` của story.

- H09: đặc tả v2.39 đổi nhánh 5b; người chỉ còn vai trò ở pháp nhân ngừng hoạt động nay vào pháp nhân đó để xem. Thay bằng H15 (vào pháp nhân ngừng hoạt động) và H16 (không có vai trò nào).
