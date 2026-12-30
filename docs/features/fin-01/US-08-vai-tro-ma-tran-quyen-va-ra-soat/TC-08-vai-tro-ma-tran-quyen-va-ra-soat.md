Last run: 2026-12-30 (hai người sửa cùng lúc, TASK-1556, TASK-1568: E140 đến E146). Trước đó: 2026-12-30 (gán Thủ quỹ cho Kế toán, TASK-1534: H72). Trước đó: 2026-12-30 (ghi chú "Vai trò chưa có màn hình", TASK-1525: H71, E129; đặc tả `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`, đối chiếu theo trích dẫn của session điều phối, QT-46.6 d). Trước đó: 2026-12-30 (tài khoản đã khóa rời danh sách cần chú ý, TASK-1520: H20, H63). Trước đó: 2026-12-30 (ma trận quyền, TASK-1511 đến TASK-1518: H11, H66 đến H70, E120 đến E128, R14, R15, H53; đặc tả `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`, mục 4.11). Trước đó: 2026-12-30 (Rà soát quyền và Phiên đăng nhập, TASK-1519 đến TASK-1523: H62 đến H65, E115 đến E119, R55 đến R57; đặc tả `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`, mục 4.12, QT-02 c, Bảng 3.8). Trước đó: 2026-12-30 (gán, gỡ vai trò, TASK-1499 đến TASK-1510: H55 đến H61, E108 đến E114, R49 đến R54; đặc tả `finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`, mục 4.9). Trước đó: 2026-12-29 (E106, E107 của TASK-1459); 2026-12-29 (rà soát đủ trường hợp 29/12/2026: E103, E104, E105, chạy bằng test frontend; giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend và trên Chrome, theo cột Kết quả). Trước đó: 2026-12-28 (rà soát 28/12/2026: ô ngày không hợp lệ, case mới E95). Trước đó: 2026-12-28 (E83, E90, E91; E92 đến E94 của TASK-1360); 2026-12-25 (H40 đến H45, E51 đến E68, R25 đến R32 của TASK-1318; H46 đến H52, E69 đến E89, R33 đến R46 của TASK-1358; H37 đến H39, E43 đến E50, R22 đến R24 của TASK-1311 chạy 2026-12-24; H31 đến H36, E29 đến E42, R21 của TASK-1236 chạy 2026-12-23; các case khác chạy 2026-12-10)
Last synced: 2026-12-29. Trước đó: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-09, uc-4-10, uc-4-11, uc-4-12; sequences.md#7-gán-và-gỡ-vai-trò, #8-lưu-ma-trận-quyền, #18-vai-trò-xem-báo-cáo, #19-rà-soát-quyền-phiên-và-lượt-đăng-nhập -->
<!-- Nguồn TASK-1358: uc-4-11 bước 7, luồng sửa vai trò, S1a, S1b, Z1a, Bảng 4.11e; rules.md QT-24, QT-32, QT-34 e, Bảng 3.6, 3.8; sequences.md biểu đồ 22, 23; finny-tai-lieu-ba @5f69317 docs/r0-fin-01.md mục 6 dòng 7, 8, 12, 17, 19, 22 và docs/r0-fin-21/03-lich-su-thay-doi.md -->

Dữ liệu: lệnh cài đặt ban đầu (QT-47), Hoàn Long (HL) và Mindra (MDR) đều có đánh dấu Được kiêm nhiệm trừ khi case ghi khác. "QTV" là quản trị viên nạp sẵn (Quản trị tại HL và MDR). Case ghi "gọi API" kiểm ở máy chủ, không qua màn hình. Case đồng thời (E01 đến E06) viết thành test e2e, chủ dự án chạy.

Coverage của phần bổ sung TASK-1311 (H37 đến H39, E43 đến E50, R22 đến R24), theo đặc tả finny-tai-lieu-ba 5faf683, 4.12 luồng xem phiên bước 2. Mỗi case ghi "Kiểm:" bằng test e2e của backend, test frontend hay trên app thật. Các case cũ của file chưa có bảng coverage.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | API danh sách lượt đăng nhập; tab Lượt đăng nhập | 2/2 | H37 |
| Bảng quyết định | Ai thấy lượt: loại lượt (tài khoản không vai trò; có vai trò trong phạm vi; có vai trò chỉ ngoài phạm vi; email không có tài khoản) × người xem có quyền Xem FIN-01 tại HL hay không. Trạng thái tài khoản và kết quả của lượt không đổi phạm vi | 5/5 cột | H37, H38, H39 (không vai trò, tại HL); R22 (không vai trò, không tại HL); E43 (trong phạm vi, Đã khóa); R23, R24 (chỉ ngoài phạm vi); H27, E24, E32, E39 (email không có tài khoản, cũ) |
| Trạng thái × thao tác | Việc giữ vai trò của tài khoản: có vai trò, không vai trò; thao tác gỡ vai trò cuối, gán vai trò đầu | 2/2 chuyển; không có ô cấm | E44, E45 |
| Danh sách | Tổng số và trang 50 dòng; thứ tự mới nhất ở trên; danh sách trống | Biên 50, 51; đủ | E46, E48, R22 |
| Phân vùng | Bộ lọc đã có (email, khoảng ngày, cách đăng nhập, kết quả) đi cùng phạm vi mới; vùng sai của bộ lọc không đổi | 1/1 | E47 (vùng sai: R21 cũ) |
| Chữ hiện ra | Lý do sai mật khẩu theo QT-06 a, bản VI và EN; các lý do khác không đổi | 2/2 | E49 |
| Nhánh của biểu đồ | Biểu đồ 19 không có nhánh alt, opt cho lượt đăng nhập | — | — |
| Không có | Trường nhập mới, mốc thời gian mới, trạng thái dùng chung (chỉ đọc), phụ thuộc bên ngoài | — | — |
| Ngoài phạm vi | Việc đếm lần sai và ghi lượt (TASK-1270, TASK-1272, TASK-1284); tab Phiên đăng nhập; khung thông tin của tab; hạn lưu 2 năm (US-09) | — | Story, câu hỏi 6 |
| Câu hỏi mở | Không còn: BA đã trả lời issue #104, #105, #106 ở finny-tai-lieu-ba | — | Story, câu hỏi 6 đến 8 |

Coverage của phần bổ sung TASK-1318 (H40 đến H45, E51 đến E68, R25 đến R32), viết 2026-12-25 theo đặc tả finny-tai-lieu-ba 5f69317, 4.12 luồng xem phiên bước 1 và Bảng 3.8, Figma 736:309331. Mỗi case ghi "Kiểm:" bằng test e2e của backend, test frontend hay trên app thật. "API danh sách người để chọn" là `GET /access-review/sessions/filters` (mới); "API danh sách phiên" là `GET /access-review/sessions`.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | API danh sách phiên có tham số `userId`; API danh sách người để chọn; ô Người dùng của tab; URL mở thẳng có `userId` | 4/4 | H42, H43, H40, E60 |
| Phân vùng | `userId` gọi thẳng API: người trong phạm vi; UUID của người ngoài phạm vi; UUID không có thật; không phải UUID; rỗng; hai giá trị | 6/6 | H42, R26, R28 |
| Phân vùng | `userId` trên URL của tab: có trong danh sách người để chọn; UUID lạ; không phải UUID | 3/3 | E60, R25 |
| Phân vùng | Chữ gõ vào ô Người dùng: chưa gõ; phần họ tên khác dấu, khác chữ hoa chữ thường; phần email; không khớp ai; chỉ khoảng trắng | 5/5 | H45, H41, E57, E58 |
| Bảng quyết định | Câu khi danh sách trống: có chọn người hay không × trạng thái là Đang mở (mặc định) hay khác | 3/3 cột | E54 (có chọn người), E55 (không chọn người, trạng thái khác), E56 (chưa lọc) |
| Bảng quyết định | Ai chọn và lọc được ai: người xem (QTV tại HL và MDR; chỉ có quyền Xem tại MDR; không có ô Xem; chưa đăng nhập) × người được lọc (trong phạm vi; chính mình; chỉ giữ vai trò ngoài phạm vi; không giữ vai trò nào; không có thật) | 8/8 cột | H43, H41 (trong phạm vi), H44 (chính mình), E63 (chỉ Xem tại MDR), R26 (ngoài phạm vi, không có thật), R27 (không vai trò), R29 (không có ô Xem), R30 (chưa đăng nhập) |
| Bảng quyết định | Lọc người đi cùng lọc trạng thái; quyền kết thúc từng dòng không đổi khi lọc | 2/2 | H42, E53, E63 |
| Trạng thái × thao tác | Người được lọc: trong phạm vi, ngoài phạm vi; thao tác gỡ vai trò cuối, gán vai trò đầu. Phiên: kết thúc một phiên khi đang lọc | 2/2 chuyển, 1 thao tác; không có ô cấm mới (ô cấm của phiên: E25, E27, R20 cũ) | E64, E65, E62 |
| Biên | Trang 50 dòng sau khi lọc: 50, 51; người không có phiên nào khớp (0 dòng); đổi lựa chọn khi đang ở trang 2 | đủ | E51, E54, E52 |
| Biên | Danh sách người để chọn: hơn 50 người; hai người trùng họ tên; họ tên dài | 3/3 | E59, E66, E67 |
| Giao diện | Cửa sổ 1440, 768, 390; bản EN | 4/4 | H40, E67, E68 |
| Phụ thuộc | Lời gọi danh sách người để chọn lỗi: URL không có `userId`; URL có `userId` | 2/2 | R31, R32 |
| Nhánh của biểu đồ | Biểu đồ 19 không có nhánh alt, opt cho tab Phiên đăng nhập | — | — |
| Không có | Mốc thời gian mới; trạng thái dùng chung và đồng thời (chỉ đọc, không ghi); phụ thuộc ngoài database ở backend | — | — |
| Ngoài phạm vi | Chọn nhiều người một lúc; lọc theo người ở tab Lượt đăng nhập (đã có ô email); phiên của tài khoản không còn vai trò nào (4.12 bước 1, không hiện ở tab); UUID viết hoa gọi thẳng API (frontend chỉ gửi id lấy từ danh sách); sắp xếp theo cột của QT-29 f; hạn lưu phiên 1 năm (US-09); khung điện thoại của Figma (chưa mở được) | — | Story, câu hỏi 9 |
| Câu hỏi mở | Không còn: BA đã trả lời issue #111, #112 ở finny-tai-lieu-ba | — | Story, câu hỏi 10, 11 |

Coverage của phần bổ sung TASK-1358 (H46 đến H52, E69 đến E89, R33 đến R46): nút "Sửa" và hộp sửa tên, mô tả vai trò; nút và hộp "Lịch sử thay đổi" của vai trò. "QTV2" là quản trị viên thứ hai tại HL; "XB" là người chỉ có quyền Xem FIN-01 (Giám đốc Mindra). Phần bảng lịch sử dùng chung với US-06 (cột, câu trống do lọc, 20 và 21 mốc, khoảng ngày ngược, ngày không có thật, lỗi tải) kiểm ở TC-06, ở đây chỉ kiểm phần riêng của vai trò.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Nút "Sửa" và hộp sửa (mới); `PATCH /roles/:role` (đã có, sửa thêm); nút "Lịch sử thay đổi" và hộp (mới); `GET /roles/:role/history` (mới) | 4/4 | H46, H49, E69 |
| Phân vùng | Tên vai trò: hợp lệ; trống; chỉ khoảng trắng; khoảng trắng hai đầu; trùng vai trò khác khác hoa thường; trùng tên mục menu; chỉ đổi hoa thường của chính nó; tên gốc trùng mục menu | 8/8 | H46, R33, E70, R34, R35, E85 |
| Phân vùng | Mô tả: có chữ; để trống; không đổi | 3/3 | H46, E72, H47 |
| Biên | Tên 100 và 101 ký tự; mô tả 500 và 501 ký tự; dán quá dài trên màn hình | 5/5 | E71, R41, E73 |
| Bảng quyết định | Lưu vai trò: tên đổi hay không × mô tả đổi hay không, ra nhật ký và tin gì: đổi tên (có tin kèm tên gốc); chỉ đổi mô tả (không tin); không đổi gì (không nhật ký, không tin) | 3/3 cột | H46, H47, E69 |
| Bảng quyết định | Ai có nút Sửa và gọi được PATCH: quản trị viên tại HL hay không × pháp nhân đang làm việc hoạt động hay ngừng | 3/3 cột | H46, R39, R40 |
| Trạng thái dùng chung | Tên vai trò duy nhất (chỉ mục duy nhất); hai người sửa cùng một vai trò; bấm Lưu hai lần; hai yêu cầu giống nhau cùng lúc; sửa tên khi ma trận có ô chưa lưu; bản màn hình cũ | 6/6, có case đồng thời | E74, E75, E78, E86, E76, E89 |
| Phụ thuộc lỗi | Lỗi giữa chừng lúc ghi (Z1a); mất kết nối lúc lưu; gửi tin đổi tên lỗi | 3/3 | R37, R38, R45 |
| Biểu mẫu | Rời hộp đã nhập, chưa nhập: Hủy, Esc, Back (mục 6 dòng 19 g) | 3/3 | E77, E87 |
| Danh sách: cột | Hộp lịch sử: Thời điểm; Người thao tác; Việc (đổi tên, đổi mô tả, ô quyền nêu hành động và phân hệ); Trước; Sau (Tắt, Bật với ô quyền) | 5/5 | H49, E80 |
| Danh sách: lọc | Từ ngày; Đến ngày | 2/2 | H51 |
| Danh sách: sắp xếp | Thời điểm, mới nhất ở trên (cố định) | 1/1 | H49 |
| Danh sách: biên | Chưa có thay đổi nào; một lần lưu nhiều ô; 41 mốc với "Xem thêm" | 3/3 | E79, E80, E88 |
| Bảng quyết định | Dòng nhật ký nào ra hàng: sửa tên, mô tả; ô đã bật, tắt; không ra hàng: ô nạp sẵn lúc cài đặt, Bị từ chối, dòng sửa không đổi gì, dòng của vai trò khác | 6/6 | H49, E79, E81, E82 |
| Phân quyền | Lịch sử: có ô Xem FIN-01 hay không; xét lại ở mỗi yêu cầu (L-001); mã vai trò lạ | 3/3 | H49, R42, R43 |
| Phân vùng | Tham số của API lịch sử: from, to, limit, page sai | mọi vùng sai | R44 |
| Làm mới (L-004) | Tên mới ở mọi nơi và sau Back; hộp lịch sử có dòng mới sau khi lưu; phiên bị kết thúc | 3/3 | H48, H52, R46 |
| Giữ trạng thái | Đóng hộp lịch sử: vai trò đang chọn và ô chưa lưu giữ nguyên | 1/1 | H50 |
| Chữ hiện ra | Bản VI và EN; cửa sổ 768, 390; tên và mô tả vai trò còn gốc, đã đổi | 2/2, 2/2, 2/2 | E83, E84, E90, E91 |
| Nhánh của biểu đồ | Biểu đồ 23: S1a; S1b trùng vai trò; S1b trùng mục menu; Z1a; hợp lệ có đổi tên; hợp lệ không đổi tên. Biểu đồ 22, phần vai trò: mở hộp, Đóng | 8/8 | R33, R34, R35, R37, H46, H47, H49, H50 |
| Không có | Thực thể có vòng đời (vai trò không thêm, xóa, tắt: R19 cũ), mốc thời gian mới | — | — |
| Ngoài phạm vi | Bảng lịch sử dùng chung: kiểm ở TC-06 (E17, E20, E26, E27, R24, R33, R36). Các chỗ khác của UC 4.11 lệch đặc tả 25/12/2026. Dòng thời gian của FIN-21 UC-03 | — | Story, out_of_scope |
| Câu hỏi mở | Không còn. Ô nạp sẵn và chữ cột Việc (câu 9), hai người sửa cùng lúc (câu 10), danh sách mục menu và tên gốc (câu 11): chủ dự án chốt 2026-12-25, theo đề xuất | — | E79, E75, R36, E85; story câu 12 đến 14 |
| Rà soát 28/12/2026 | Ô lọc Từ ngày gõ ngày không có thật ở lượt đăng nhập, lịch sử hồ sơ nhân viên, đối soát số dư; phần chung ở FIN-02 US-02 | 3/3 | E95 |
| Trạng thái (TASK-1430) | Phiên Đang mở của người đã nghỉ mọi nơi, còn làm một nơi, chưa có hồ sơ, làm việc lại; phiên Hết hạn, Đã kết thúc của người đã nghỉ | 6/6 | E96, E97 |
| Bảng quyết định (TASK-1459) | Khoảng ngày của lượt đăng nhập: ngược, nhập ô nào trước; ngược từ địa chỉ trang; một ô sai ngày khi đang lọc, ô kia đúng | 4/4 | E106, E107 |

Coverage của phần Rà soát quyền và Phiên đăng nhập, TASK-1519 đến TASK-1523:

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phân vùng | Chữ tìm: họ tên có dấu, không dấu; email; khoảng trắng; không khớp; quá dài | 6/6 | H62, E117, R57 |
| Bảng quyết định | Ghi chú của tài khoản: đã khóa hay chưa × có hồ sơ hay không | 4/4 | H20, H23, H63 |
| Danh sách trống | Đang tìm; đang lọc; chỉ dòng cần chú ý; chưa tìm, chưa lọc; tab Phiên đang lọc | 5/5 | E117, E54, E55 |
| Điều hướng, bàn phím | Tải lại, Back, Esc | 3/3 | E115, H65 |
| Bản in | Nhiều trang, đủ cột, theo bộ lọc, trống, cửa sổ hẹp, in lại | 6/6 | H64, E118 |
| Trạng thái đổi khi hộp đang mở | Phiên đã kết thúc; lệnh đang gửi; lỗi rồi thử lại | 3/3 | R55, R56, E119 |
| Phân quyền | Bản in và chữ tìm chỉ trong pháp nhân người xem có quyền Xem | 2/2 | R57 |
| Không có | Thư, job, migration, tệp tải lên | — | — |

Coverage của phần giữ dữ liệu đang nhập 29/12/2026 (C4 đọc lại lỗi, C5 Hủy và Esc, C6 rời trang, lệnh lưu trả lời muộn):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phụ thuộc lỗi | Đọc lại hỏng khi màn đã có dữ liệu; lần đọc đầu hỏng | 2/2 | R47, R48 |
| Rời biểu mẫu | Hủy, Esc, Back, Forward, menu, liên kết; đã nhập và chưa nhập; lưu xong rồi chuyển trang | 2/2 | H53, H54, E102 |
| Đồng thời | Câu trả lời của lệnh lưu về sau khi hộp hoặc trang đã rời | 2/2 | E98, E99, E100, E101 |

Coverage của phần rà soát đủ trường hợp 29/12/2026: E103, E104, E105 (rời trang và trả lời muộn, đọc lỗi, chọn phương án). Case đi qua nhiều story ở `docs/features/fin-01/TC-lien-story.md`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H01 | Chính 1 | QTV mở trang chi tiết Trưởng bộ phận QC | Mỗi pháp nhân QTV có quyền Xem FIN-01 một khối: vai trò, người gán, ngày gán; khối của pháp nhân không có quyền Xem không hiện | PASS |
| H02 | Chính 2, 3a | QTV bấm Gán vai trò ở MDR | Hộp chọn chín vai trò, vai trò đã gán hiện mờ "Đã gán", Tổng giám đốc hiện mờ, có chữ gợi ý "Vai trò không tự hết hạn..." | PASS |
| H03 | Chính 4 | QTV gán Quản lý (không thuộc Gửi ngay) cho Trưởng bộ phận QC tại MDR | Không hỏi mật khẩu; lưu ngay; câu báo bước 4; dòng mới trong khối MDR; mọi phiên của người được gán kết thúc; một dòng nhật ký; Tổng giám đốc không nhận tin | PASS |
| H04 | Chính 4, QT-03b, QT-46.1 | QTV gán cùng lúc Xem báo cáo và Nhân sự cho Trưởng bộ phận QC tại MDR | Hỏi lại mật khẩu; lưu cả hai trong một lần; một dòng nhật ký, một tin liệt kê hai vai trò tới Tổng giám đốc MDR; không gửi tin cho người được gán | PASS |
| H05 | 4.10 | Sau H04, xem khối MDR của Trưởng bộ phận QC | Dòng Xem báo cáo có ghi chú "Xem báo cáo: toàn bộ pháp nhân" | PASS |
| H06 | Chính, QT-07 | Người được gán ở H03 thao tác tiếp ở trình duyệt đang mở | Về màn hình đăng nhập với câu báo 6a; đăng nhập lại thì có quyền của vai trò mới | PASS |
| H07 | Gỡ 1 đến 3 | QTV bấm Gỡ vai trò Quản lý của Trưởng bộ phận QC (không là trưởng phòng) tại MDR, xác nhận | Hộp xác nhận của luồng gỡ; gỡ xong dòng biến mất; mọi phiên của người đó kết thúc; một dòng nhật ký; không hỏi mật khẩu | PASS |
| H08 | Gỡ 1, QT-03b | QTV gỡ vai trò Xem báo cáo của Trưởng bộ phận QC tại MDR | Hỏi lại mật khẩu trong hộp gỡ; gỡ xong Tổng giám đốc MDR nhận tin ngay | PASS |
| H09 | G1a | QTV tự gỡ vai trò Quản lý của mình tại MDR | Trang của chính mình có nút Gỡ; gỡ được; nhật ký ghi lần tự gỡ; phiên của QTV kết thúc | PASS |
| H10 | 4.11 bước 1, 2 | Người có quyền Xem FIN-01 mở Vai trò và quyền | Chín vai trò kèm mô tả và số người đang giữ tại pháp nhân đang làm việc (không đếm tài khoản Đã khóa); chọn một vai trò thì hiện ma trận, hàng theo phân hệ, ô không có trên hàng hiện xám (Bảng 4.11d) | PASS |
| H11 | 4.11 bước 3, 4b đến 4g | Rê chuột lên ô thường và ô khóa cứng | Ô thường hiện nghĩa của ô ở hàng đó; ô khóa cứng có ổ khóa, không bấm được, hiện câu 4b, 4c, 4d, 4e, 4g tương ứng | PASS |
| H12 | 4.11 bước 1 | Bấm số người đang giữ của vai trò Kế toán trưởng | Mở Rà soát quyền đã lọc sẵn vai trò Kế toán trưởng và pháp nhân đang làm việc | PASS |
| H13 | 4.11 bước 4 đến 6 | QTV tại HL chọn Kế toán, bật Tạo, Sửa ở hàng FIN-04, tắt Xem ở hàng FIN-21, Lưu | Ô đổi được tô nền, đếm "3 ô chưa lưu"; tóm tắt bật 2, tắt 1, 1 người bị ảnh hưởng; nhập lại mật khẩu; câu báo bật 2, tắt 1; nhật ký có từng ô; không ai nhận tin ngay | PASS |
| H14 | QT-30 | QTV bật Sửa ở hàng FIN-04 của Quản lý khi ô Xem đang tắt | Ô Xem cùng hàng tự bật | PASS |
| H15 | QT-40 d | QTV bật một ô ở hàng FIN-02 của vai trò Xem báo cáo, lưu | Tổng giám đốc của mọi pháp nhân nhận thông báo kiểm soát liệt kê ô vừa bật | PASS |
| H16 | QT-33 | Sau H13, người giữ Kế toán thao tác tiếp mà không đăng nhập lại | Được phép hoặc bị từ chối theo ma trận mới ngay ở thao tác đó | PASS |
| H17 | Sửa vai trò | QTV tại HL đổi tên Thủ quỹ thành "Thủ quỹ tiền mặt", mô tả mới (gọi API) | Lưu; tên mới hiện ở mọi nơi; một dòng nhật ký; Tổng giám đốc mọi pháp nhân nhận tin kèm tên gốc | PASS |
| H18 | 4.12 bước 1 | Người có quyền Xem FIN-01 mở Rà soát quyền | Mỗi dòng một lần gán: người dùng, trạng thái tài khoản, pháp nhân, vai trò, người gán, ngày gán; chỉ pháp nhân người xem có quyền Xem; 50 dòng một trang | PASS |
| H19 | 4.12 bước 2 | Lọc HL, rồi vai trò Kế toán trưởng, rồi trạng thái Đã khóa | Mỗi lần lọc chỉ còn dòng khớp; dữ liệu nạp sẵn: lọc Kế toán trưởng còn 2 dòng (HL, MDR), thêm Đã khóa thì không còn dòng | PASS |
| H20 | 4.12 bước 3 | Khóa một tài khoản còn vai trò; xem bảng, rồi bật "Chỉ hiện dòng cần chú ý" | Trong bảng đầy đủ, dòng của tài khoản đó có ghi chú "Tài khoản Đã khóa còn giữ vai trò". Bật ô thì dòng đó và các dòng không cần chú ý bị ẩn; tiêu đề đếm số dòng. Đổi ở TASK-1520 theo quyết định của chủ dự án, trước đó dòng còn hiện | PASS |
| H21 | 4.12 bước 3 | Người giữ Kế toán trưởng và Thủ quỹ tại HL | Mọi dòng gán của người đó có ghi chú "Được kiêm nhiệm" | PASS |
| H22 | 4.12 bước 3 | Pháp nhân có đánh dấu Được kiêm nhiệm, chưa có tệp căn cứ | Một dòng riêng cho pháp nhân đó, ghi chú "Được kiêm nhiệm chưa rà lại", cột Vai trò và Người gán trống | PASS |
| H23 | 4.12 bước 3, QT-02 | Tài khoản có vai trò, không nối hồ sơ nhân viên nào | Mọi dòng gán của tài khoản có ghi chú "Tài khoản không gắn hồ sơ nhân viên" | PASS |
| H24 | 4.12 bước 4 | Bấm một dòng ở Rà soát quyền | Mở trang chi tiết người dùng của dòng đó | PASS |
| H25 | 4.12 bước 5 | Bấm In khi đang lọc MDR | Bản in đúng bộ lọc, đầu trang ghi ngày giờ in và người in; một dòng nhật ký lần in | PASS |
| H26 | 4.12 phiên 1 | Mở tab Phiên đăng nhập | Cột theo Bảng 3.8, mặc định lọc Đang mở, mới nhất ở trên; phiên chưa có pháp nhân hiện "Chưa chọn"; chỉ phiên của người có vai trò ở pháp nhân người xem có quyền Xem | PASS |
| H27 | 4.12 phiên 2 | QTV (Quản trị tại HL) mở tab Lượt đăng nhập, lọc theo một email không có tài khoản đã thử 3 lần | Thấy đủ 3 lượt thất bại kèm thời điểm, lý do, IP; mới nhất ở trên; không có nút sửa, xóa; lọc theo khoảng ngày, email, kết quả | PASS |
| H28 | Kết thúc phiên | QTV bấm Kết thúc ở một phiên Đang mở của Trưởng bộ phận QC, xác nhận | Phiên chuyển Đã kết thúc; câu báo Bảng 3.6; một dòng nhật ký; thao tác kế tiếp của phiên đó về đăng nhập với câu 6a | PASS |
| H29 | K1d | QTV bấm "Kết thúc tất cả phiên" ở trang chi tiết Trưởng bộ phận QC (2 phiên mở) | Hỏi theo K1d nêu đúng số phiên, hai nút "Kết thúc tất cả phiên" và "Không"; đồng ý thì cả hai phiên kết thúc; câu báo Bảng 3.6 | PASS (ảnh chụp 29/12/2026 với Trưởng bộ phận nhân sự, 9 phiên mở), `artifacts/H29-buoc-1-ket-thuc-tat-ca-phien.png`, `artifacts/H29-buoc-2-da-ket-thuc.png` |
| H30 | Kết thúc phiên, Bảng 3.3a | QTV kết thúc một phiên của Tổng giám đốc MDR | Tổng giám đốc khác trong nhóm nhận ngay thông báo kiểm soát; Tổng giám đốc bị kết thúc phiên không nhận tin này | PASS |
| H31 | Bảng 3.8 | QTV mở Hệ thống, Phiên đăng nhập, tab Lượt đăng nhập, cửa sổ 1440 | Bảng có bảy cột theo thứ tự: Thời điểm, Email đã nhập, Người dùng, Cách đăng nhập, Kết quả, Lý do thất bại, Địa chỉ IP; mọi dòng hiện "Tài khoản Finny"; cột không có nút hay liên kết; thanh lọc có năm ô: email, từ ngày, đến ngày, cách đăng nhập, kết quả, ô Cách đăng nhập ở "Tất cả" | PASS |
| H32 | 4.1 bước 4 | Một người dùng đăng nhập thành công ở màn hình đăng nhập; QTV mở lại tab | Lượt mới nhất của email đó: Thành công, cách đăng nhập "Tài khoản Finny"; dòng `login_attempts` có `method = PASSWORD` | PASS |
| H33 | Bảng 3.8 | Gọi API danh sách lượt khi đã có lượt thành công và lượt thất bại | Mỗi dòng có trường `method` là PASSWORD; các trường khác và `meta` như trước | PASS |
| H34 | 4.12 phiên 2 | QTV đang ở trang 2 của tab Lượt đăng nhập, mở ô "Cách đăng nhập" rồi chọn "Tài khoản Finny" | Ô có ba lựa chọn "Cách đăng nhập: Tất cả", "Cách đăng nhập: Tài khoản Finny", "Cách đăng nhập: Qua Lark", đứng trước ô Kết quả; danh sách về trang 1, chỉ còn lượt Tài khoản Finny; URL và yêu cầu gửi đi có `method=PASSWORD` | PASS |
| H35 | 4.12 phiên 2 | Có một lượt LARK chèn sẵn như E33; QTV chọn "Cách đăng nhập: Qua Lark", rồi chọn lại "Tất cả" | Chọn Qua Lark: chỉ còn dòng đó; chọn Tất cả: danh sách đầy lại, URL không còn `method` | PASS |
| H36 | Bảng 3.8 | Người trong phạm vi có lượt PASSWORD và một lượt LARK; gọi API danh sách lượt không tham số, rồi `method=PASSWORD`, rồi `method=LARK` | Không tham số trả cả hai loại; mỗi giá trị chỉ trả lượt đúng cách đó; `meta.total` bằng số lượt khớp | PASS |
| H37 | 4.12 phiên 2, 4.1 3d | Tài khoản Đã khóa (khóa tay), không giữ vai trò ở pháp nhân nào, nhập sai mật khẩu 5 lần ở màn hình đăng nhập; QTV mở tab Lượt đăng nhập, lọc theo email đó. Kiểm: e2e và app thật | Thấy đủ 5 lượt Thất bại, cách "Tài khoản Finny", cột Người dùng hiện họ tên của tài khoản; lý do là lý do sai mật khẩu của 4.1 bước 3a (`WRONG_PASSWORD`), không phải "Tài khoản đã khóa"; `meta.total` là 5 | PASS |
| H38 | 4.12 phiên 2 | Tài khoản Đang hoạt động, không giữ vai trò ở pháp nhân nào, nhập sai mật khẩu 5 lần; QTV lọc theo email đó. Kiểm: e2e và app thật | Thấy đủ 5 lượt Thất bại kèm thời điểm, lý do, địa chỉ IP; `meta.total` là 5 | PASS |
| H39 | 4.12 phiên 2, 4.1 5b | Tài khoản Đang hoạt động không giữ vai trò nào đăng nhập đúng mật khẩu (vào Hồ sơ của tôi); QTV lọc theo email đó. Kiểm: e2e và app thật | Thấy một lượt Thành công, cột Lý do thất bại trống, cột Người dùng hiện họ tên của tài khoản; Giám đốc Mindra không thấy lượt này | PASS |
| H40 | Bảng 3.8 | QTV mở Hệ thống, Phiên đăng nhập, tab Phiên đăng nhập, cửa sổ 1440. Kiểm: test frontend và app thật | Thanh lọc có hai ô cùng độ rộng trên một hàng: "Người dùng: Tất cả" đứng trước "Trạng thái: Đang mở" (Figma 736:309331); danh sách như H26; yêu cầu danh sách phiên có `state=OPEN`, không có `userId` | PASS |
| H41 | 4.12 phiên 1 | Trưởng bộ phận QC và ít nhất một người khác đang có phiên Đang mở; QTV bấm ô Người dùng, gõ một phần họ tên của Trưởng bộ phận QC, không dấu, chữ thường, rồi chọn dòng đó. Kiểm: test frontend và app thật | Danh sách gợi ý có tiêu đề cột Họ và tên, Email, chỉ còn người khớp, mỗi dòng đủ họ tên và email; chọn xong ô hiện "Người dùng: " kèm họ tên, danh sách chỉ còn phiên của người đó, ô Trạng thái vẫn Đang mở; URL và yêu cầu gửi đi có `userId` của người đó; trong lúc gõ không có yêu cầu nào gửi đi | PASS |
| H42 | Bảng 3.8 | Người trong phạm vi có 2 phiên Đang mở và 1 phiên Đã kết thúc, người khác cũng có phiên; QTV gọi API danh sách phiên với `userId` của người đó: không `state`, rồi `state=OPEN`, rồi `state=ENDED`. Kiểm: e2e | Lần lượt 3, 2, 1 dòng, đều của người đó, mới nhất ở trên, `meta.total` bằng số dòng; `canEnd`, `isCurrent` của từng dòng như khi không lọc | PASS |
| H43 | Bảng 3.8 | Dữ liệu nạp sẵn, thêm một tài khoản Đã khóa còn giữ vai trò ở MDR và một người có vai trò ở MDR chưa đăng nhập lần nào; QTV gọi API danh sách người để chọn. Kiểm: e2e | Đúng những người giữ vai trò ở HL hoặc MDR, mỗi người một dòng dù giữ nhiều vai trò hay ở cả hai pháp nhân; mỗi dòng chỉ có id, họ tên, email; có cả chính QTV, tài khoản Đã khóa và người chưa có phiên; xếp theo họ tên, A đến Z | PASS |
| H44 | Bảng 3.8 | QTV chọn chính mình ở ô Người dùng. Kiểm: test frontend và app thật | Chính QTV có trong danh sách gợi ý; danh sách còn các phiên Đang mở của QTV, phiên đang dùng có chữ "(bạn)" | PASS |
| H45 | 4.12 phiên 1 | Đang lọc theo một người; QTV mở ô Người dùng, chưa gõ gì, chọn "Tất cả" ở đầu danh sách gợi ý. Kiểm: test frontend và app thật | Ô về "Người dùng: Tất cả"; danh sách đầy lại như H40; URL và yêu cầu gửi đi không còn `userId` | PASS |
| E01 | QT-11a, kiểm thêm 1 của 4.9 | MDR có hai quản trị viên A, B. Cùng lúc QTV khóa B, còn B gỡ vai trò Quản trị của A (gọi API, e2e) | Chỉ việc ghi trước thành công; việc sau bị chặn theo QT-11, không đổi gì | PASS |
| E02 | 3a, QT-25 | Hai QTV cùng gán Kế toán cho một người tại MDR cùng lúc (e2e) | Một lần lưu thành công; lần sau nhận câu báo 3a, không có dòng gán trùng | PASS |
| E03 | QT-11a, QT-27 | Cùng lúc gán Thủ quỹ và Kế toán cho một người tại pháp nhân X không đánh dấu, mỗi yêu cầu một vai trò (e2e) | Chỉ một vai trò được gán; yêu cầu sau bị chặn với câu 3c | PASS |
| E04 | QT-11a d | Cùng lúc khóa tài khoản và gán vai trò cho tài khoản đó (e2e) | Nếu khóa ghi trước thì lần gán bị từ chối vì tài khoản không còn đang hoạt động; không có dòng gán cho tài khoản Đã khóa | PASS |
| E05 | 4.11, lưu đồng thời | Hai QTV tại HL cùng mở ma trận của Kế toán, cả hai sửa rồi lưu (e2e) | Lần lưu sau bị từ chối với câu dữ liệu đã đổi; ô của lần lưu trước giữ nguyên | PASS |
| E06 | G1b, QT-11a | MDR có một quản trị viên đang hoạt động; cùng lúc gửi hai yêu cầu gỡ Quản trị của hai người giữ vai trò Quản trị (một Đang hoạt động, một Đã khóa) (e2e) | Gỡ của tài khoản Đã khóa được; gỡ làm mất quản trị viên đang hoạt động cuối cùng bị chặn với câu G1b | PASS |
| E07 | QT-27a b, kiểm thêm 2 của 4.9 | Kế toán trưởng giữ Kế toán tại X; X và Y không đánh dấu; gán Thủ quỹ tại Y | Gán được | PASS |
| E08 | QT-27a | Gán Kế toán cho người đang giữ Kế toán trưởng tại cùng pháp nhân | Gán được, không hỏi Được kiêm nhiệm | PASS |
| E09 | 3d | Pháp nhân có đánh dấu; gán Thủ quỹ cho người giữ Kế toán trưởng | Hỏi lại theo câu 3d nêu vai trò đang giữ; Hủy thì không đổi gì; Vẫn gán thì lưu và Tổng giám đốc nhận tin | PASS |
| E10 | 3g | Pháp nhân có đánh dấu; gán Quản lý cho người đang giữ Quản trị | Hỏi lại theo câu 3g; Vẫn gán thì lưu | PASS |
| E11 | 3f | Mở trang của người dùng Đã khóa | Không có nút Gán vai trò, vẫn có nút Gỡ; gỡ được | PASS |
| E12 | 3f, QT-16 | Pháp nhân X ngừng hoạt động; mở khối X trên trang người dùng | Không có nút Gán vai trò và Gỡ; gọi API gán hoặc gỡ ở X bị từ chối | PASS |
| E13 | G3a | Gỡ vai trò cuối cùng của Trưởng bộ phận QC tại MDR, nơi người đó đang làm việc | Gỡ được; đăng nhập lại thì hệ thống chọn pháp nhân theo QT-08, không còn pháp nhân nào thì mở Hồ sơ của tôi | PASS |
| E14 | G2d | Gỡ Quản lý của người đang là trưởng phòng Bộ phận QC tại MDR | Hỏi theo câu G2d; Vẫn gỡ thì gỡ; Hủy thì không đổi gì | PASS |
| E15 | 3a | Lưu hộp Gán vai trò mà không chọn vai trò nào | Nút Lưu không gửi được hoặc hiện lỗi; không có dòng gán mới | PASS |
| E16 | 4.11 kiểm thêm 3 | QTV tại HL bật Mở lại ở hàng FIN-13 cho Kế toán, lưu | Lưu được (không phải khóa cứng) | PASS |
| E17 | 4.11 kiểm thêm 4 | Đổi một ô của Kế toán với dữ liệu nạp sẵn | Tóm tắt ghi 1 người bị ảnh hưởng dù người đó giữ Kế toán ở hai pháp nhân | PASS |
| E18 | 4.11 kiểm thêm 6, QT-40 e | QTV đang giữ Quản lý tại MDR; bật một ô ở hàng FIN-01-HR cho Quản lý, hoặc tắt Xem ở hàng FIN-02 của Quản lý | Lưu được | PASS |
| E19 | 5a | Đổi ô rồi bấm sang tab Rà soát quyền mà chưa lưu | Hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?"; "Ở lại" giữ ô đã đổi; "Vẫn rời đi" bỏ thay đổi | PASS |
| E20 | 1a, QT-32 | Trưởng bộ phận kinh doanh giữ Quản trị chỉ tại MDR, mở Vai trò và quyền | Chỉ xem: không có nút Lưu, Sửa, ô không bấm được; gọi API lưu bị từ chối và ghi Bị từ chối | PASS |
| E21 | S1b | Đổi tên vai trò trùng tên vai trò khác khác hoa thường, hoặc trùng tên mục menu "Nhân viên" (gọi API) | Từ chối với câu S1b tương ứng, không lưu | PASS |
| E22 | 3a | Rà soát quyền khi không có dòng cần chú ý và đang bật "Chỉ hiện dòng cần chú ý" | Hiện câu 3a của 4.12 | PASS |
| E23 | 4.12 kiểm thêm 3 | Giám đốc Mindra chỉ có quyền Xem FIN-01 tại MDR mở Rà soát quyền và Phiên đăng nhập | Chỉ thấy lần gán tại MDR và phiên của người có vai trò ở MDR; không có nút Kết thúc (K1b) | PASS |
| E24 | QT-06, kiểm thêm 4 của 4.12 | Giám đốc Mindra mở Lượt đăng nhập, lọc email không có tài khoản ở H27 | Không thấy lượt nào | PASS |
| E25 | K1a | Xem phiên Hết hạn và Đã kết thúc | Không có nút Kết thúc | PASS |
| E26 | K1c | QTV bấm Kết thúc ở chính phiên đang dùng | Hỏi câu K1c, hai nút "Kết thúc phiên" và "Không"; đồng ý thì xử lý như đăng xuất | PASS |
| E27 | QT-16.2 | Pháp nhân đang làm việc ngừng hoạt động, mở Phiên đăng nhập | Xem được, không có nút Kết thúc; gọi API kết thúc bị từ chối | PASS |
| E28 | QT-06 | Lượt đăng nhập với chuỗi không phải email | Cột email hiện "không hợp lệ" | PASS |
| E29 | QT-06 e | Tạo lượt thất bại với từng lý do của QT-06 a: sai mật khẩu, email không có tài khoản, email không hợp lệ, đang khóa tạm, tài khoản đã khóa, mật khẩu tạm hết hạn | Cả sáu lượt có `method = PASSWORD` | PASS |
| E30 | operations mục 5 | Chèn một dòng vào `login_attempts` bằng SQL không nêu cột `method`, như bản backend ngay trước ghi | Lệnh chèn thành công; dòng có `method = PASSWORD`; API trả dòng đó với `method` là PASSWORD | PASS |
| E31 | QT-06 e | Database test lùi về trước migration này, có sẵn hai lượt đăng nhập; chạy `prisma migrate deploy` | Migration chạy xong không lỗi; cả hai dòng cũ có `method = PASSWORD`, các cột khác giữ nguyên | PASS |
| E32 | QT-06 c | Email không có tài khoản đã thử 3 lần; Giám đốc Mindra rồi QTV gọi API lọc theo email đó | Giám đốc Mindra: 0 lượt; QTV: 3 lượt, mỗi lượt có `method` là PASSWORD | PASS |
| E33 | QT-06 a | Một lượt của người trong phạm vi được chèn thẳng với `method = LARK`; QTV gọi API rồi mở tab | API trả dòng đó với `method` là LARK; trên bảng dòng đó hiện "Qua Lark", các dòng khác vẫn "Tài khoản Finny" | PASS |
| E34 | Bảng 3.8 | Cửa sổ 768: QTV mở tab | Bảng có cột Cách đăng nhập giữa Email đã nhập và Kết quả (Người dùng và Địa chỉ IP ẩn như trước); bảng không tràn ngang, chữ không đè nhau | PASS |
| E35 | Bảng 3.8 | Cửa sổ 390: QTV mở tab | Danh sách thẻ như trước khi có cột, không thêm dòng hay chữ nào về cách đăng nhập | PASS |
| E36 | Bảng 3.8 | Có dòng LARK như E33; chuyển giao diện sang EN, mở tab, cửa sổ 1440 | Tiêu đề cột "Login method"; giá trị "Finny account" và "Via Lark" | PASS |
| E37 | Bảng 3.8 | Chưa có lượt Qua Lark nào; QTV chọn "Cách đăng nhập: Qua Lark" | Danh sách trống, hiện câu danh sách trống của tab | PASS |
| E38 | 4.12 phiên 2 | Một email có lượt thành công và thất bại ở hai ngày khác nhau; lọc Tài khoản Finny, kết quả Thất bại, email đó, khoảng ngày chỉ chứa một ngày | Chỉ còn lượt thất bại của email đó trong ngày đã chọn; `meta.total` đúng số đó | PASS |
| E39 | QT-06 c | Email không có tài khoản đã thử 3 lần; Giám đốc Mindra rồi QTV gọi API với `method=PASSWORD` và email đó | Giám đốc Mindra: 0 lượt; QTV: 3 lượt | PASS |
| E40 | Bảng 3.8 | Mở thẳng URL của tab có `method=LARK` rồi tải lại trang; sau đó sửa tay URL thành `method=abc` | `LARK`: cả hai lần ô lọc hiện "Cách đăng nhập: Qua Lark", yêu cầu có `method=LARK`. `abc`: ô lọc ở "Tất cả", yêu cầu không gửi `method`, danh sách hiện đủ, không báo lỗi | PASS |
| E41 | Bảng 3.8 | Cửa sổ 768, rồi 390: QTV mở tab và chọn "Cách đăng nhập: Tài khoản Finny" | Ở cả hai cỡ: thanh lọc có ô Cách đăng nhập, các ô không đè nhau và không tràn ngang, danh sách lọc theo lựa chọn; ở 390 thẻ vẫn không hiện cách đăng nhập (như E35) | PASS |
| E42 | Bảng 3.8 | Chuyển giao diện sang EN, mở ô lọc | Ba lựa chọn "Login method: All", "Login method: Finny account", "Login method: Via Lark" | PASS |
| E43 | 4.12 phiên 2 | Tài khoản Đã khóa còn giữ vai trò ở MDR, không giữ ở HL, nhập sai mật khẩu 5 lần; QTV rồi Giám đốc Mindra lọc theo email đó. Kiểm: e2e và app thật | Cả hai thấy đủ 5 lượt, như trước bản sửa: tài khoản còn vai trò thì theo phạm vi của tab phiên | PASS |
| E44 | 4.12 phiên 2, 4.9 gỡ | Người chỉ giữ một vai trò, ở MDR, đã có 2 lượt; Giám đốc Mindra lọc theo email đó, rồi QTV gỡ vai trò ấy, Giám đốc Mindra và QTV lọc lại, rồi người đó nhập sai thêm một lần. Kiểm: e2e | Trước khi gỡ Giám đốc Mindra thấy 2 lượt; sau khi gỡ Giám đốc Mindra không thấy lượt nào, QTV vẫn thấy đủ 2 lượt; lượt thử sau khi gỡ cũng chỉ QTV thấy (3 lượt) | PASS |
| E45 | 4.12 phiên 2, 4.9 gán | Tài khoản không giữ vai trò nào đã có 2 lượt; QTV gán cho tài khoản một vai trò ở MDR; Giám đốc Mindra rồi QTV lọc theo email đó. Kiểm: e2e | Cả hai thấy đủ 2 lượt cũ: phạm vi tính theo vai trò lúc xem, không theo lúc thử đăng nhập | PASS |
| E46 | Bảng 3.8 | Tài khoản không giữ vai trò nào có 51 lượt chèn thẳng vào database; QTV gọi API lọc theo email đó, trang 1 rồi trang 2. Kiểm: e2e | `meta.total` là 51 ở cả hai trang; trang 1 có 50 dòng, trang 2 có 1 dòng, không dòng nào lặp | PASS |
| E47 | 4.12 phiên 2 | Tài khoản không giữ vai trò nào có lượt thất bại và thành công ở hai ngày khác nhau, thêm một lượt Qua Lark chèn thẳng; QTV lọc email đó, Tài khoản Finny, Thất bại, khoảng ngày chỉ chứa một ngày. Kiểm: e2e | Chỉ còn lượt thất bại bằng Tài khoản Finny trong ngày đã chọn; `meta.total` đúng số đó | PASS |
| E48 | Bảng 3.8 | Bốn lượt chèn thẳng, thời điểm giảm dần lần lượt của: tài khoản không vai trò, người có vai trò ở MDR, tài khoản không vai trò, email không có tài khoản; QTV gọi API lọc khoảng ngày chỉ chứa bốn lượt đó. Kiểm: e2e | Bốn dòng đúng thứ tự thời điểm giảm dần ấy, xen nhau theo thời điểm chứ không gom theo loại lượt | PASS |
| E49 | QT-06 a, Bảng 3.8 | QTV mở tab Lượt đăng nhập có lượt sai mật khẩu (`WRONG_PASSWORD`), rồi chuyển giao diện sang EN. Kiểm: test frontend và app thật | Cột Lý do thất bại ghi "Sai email hoặc mật khẩu"; bản EN ghi "Wrong email or password" | PASS |
| E50 | 4.12 phiên 2, issue #104 | Tài khoản chỉ giữ vai trò ở một pháp nhân đang ngừng hoạt động, có 2 lượt thất bại; người giữ Quản trị ở pháp nhân đó rồi QTV (không giữ vai trò nào ở đó) lọc theo email đó. Kiểm: e2e | Người xem ở pháp nhân đó thấy đủ 2 lượt; QTV không thấy lượt nào: lượt theo phạm vi của pháp nhân, không chuyển về Hoàn Long | PASS |
| E51 | Bảng 3.8 | Một người trong phạm vi có 51 phiên chèn thẳng vào database, người khác cũng có phiên; QTV gọi API danh sách phiên với `userId` của người đó, không `state`, trang 1 rồi trang 2. Kiểm: e2e | `meta.total` là 51 ở cả hai trang; trang 1 có 50 dòng, trang 2 có 1 dòng, không dòng nào lặp, tất cả của người đó: lọc trước khi chia trang | PASS |
| E52 | Bảng 3.8 | Tab đang ở trang 2 (URL có `page=2`); QTV chọn một người ở ô Người dùng. Kiểm: test frontend | URL không còn `page`; yêu cầu gửi đi có `userId` và `page=1` | PASS |
| E53 | 4.12 phiên 1 | Đang lọc theo một người có phiên Đang mở và phiên Đã kết thúc; QTV đổi ô Trạng thái sang Đã kết thúc, rồi Tất cả. Kiểm: test frontend và app thật | Cả hai lần ô Người dùng giữ người đã chọn; yêu cầu có `userId` kèm `state=ENDED`, rồi có `userId` và không có `state`; danh sách chỉ gồm phiên của người đó, đúng trạng thái | PASS |
| E54 | Bảng 3.8 | QTV chọn một người trong phạm vi không có phiên Đang mở nào, ô Trạng thái để mặc định. Kiểm: test frontend và app thật | Danh sách trống, hiện câu trống khi đang lọc của Bảng 3.8 ("Không tìm thấy kết quả phù hợp", TASK-1521), không phải "Không có phiên nào đang mở" | PASS |
| E55 | Bảng 3.8 | Ô Người dùng để Tất cả; QTV chọn Trạng thái Hết hạn khi không có phiên hết hạn nào. Kiểm: test frontend và app thật | Danh sách trống, hiện câu trống khi đang lọc của Bảng 3.8 | PASS |
| E56 | Bảng 3.8 | Chưa lọc (Người dùng Tất cả, Trạng thái Đang mở) mà API trả danh sách trống. Kiểm: test frontend (trên app thật không dựng được: phiên của người xem luôn có trong danh sách) | Vẫn hiện "Không có phiên nào đang mở" như trước | PASS |
| E57 | Bảng 3.8 | QTV gõ vào ô Người dùng một phần họ tên có dấu, viết hoa; xóa đi rồi gõ một phần email của cùng người đó. Kiểm: test frontend | Cả hai lần danh sách gợi ý có người đó: tìm họ tên không phân biệt dấu và chữ hoa, chữ thường; tìm được theo email | PASS |
| E58 | Bảng 3.8 | QTV gõ vào ô Người dùng một chuỗi không khớp họ tên hay email nào, rồi bấm ra ngoài; sau đó mở lại ô và gõ chỉ khoảng trắng. Kiểm: test frontend | Chuỗi không khớp: danh sách gợi ý trống với câu ở câu hỏi 11 của story, không có dòng "Tất cả"; bấm ra ngoài thì ô về lựa chọn trước đó, danh sách phiên và URL không đổi. Chỉ khoảng trắng: danh sách gợi ý hiện đủ mọi người | PASS |
| E59 | Bảng 3.8 | 60 người giữ vai trò ở MDR (tạo trong test); QTV gọi API danh sách người để chọn; trên màn hình gõ họ tên của người xếp cuối. Kiểm: e2e (API) và test frontend (ô chọn với 60 người) | API trả đủ mọi người trong một lần, không chia trang 50 dòng; ô chọn tìm ra và chọn được người xếp cuối | PASS |
| E60 | Bảng 3.8 | Mở thẳng URL của tab có `userId` của một người trong phạm vi, rồi tải lại trang. Kiểm: test frontend và app thật | Cả hai lần ô hiện "Người dùng: " kèm họ tên người đó, danh sách chỉ có phiên của người đó; không có yêu cầu danh sách phiên nào thiếu `userId` gửi đi trước (danh sách chưa lọc không nháy lên) | PASS |
| E61 | Bảng 3.8 | Đang lọc theo một người; QTV sang tab Lượt đăng nhập rồi quay lại tab Phiên đăng nhập. Kiểm: test frontend | Yêu cầu danh sách lượt không có `userId`, tab Lượt đăng nhập hiện như khi chưa chọn người; quay lại thì ô Người dùng và danh sách vẫn theo người đã chọn | PASS |
| E62 | Kết thúc phiên | QTV lọc theo Trưởng bộ phận QC đang có 2 phiên Đang mở, bấm Kết thúc ở một phiên, xác nhận. Kiểm: app thật | Câu báo Bảng 3.6; dòng đó rời danh sách, còn 1 phiên của Trưởng bộ phận QC; ô Người dùng vẫn giữ người đã chọn | PASS |
| E63 | K1b, kiểm thêm 3 của 4.12 | Có một người chỉ giữ vai trò ở HL và một người giữ vai trò ở cả HL và MDR, cả hai có phiên Đang mở; Giám đốc Mindra gọi API danh sách người để chọn, rồi lọc theo người ở cả hai pháp nhân. Kiểm: e2e và app thật | Danh sách người chỉ gồm người giữ vai trò ở MDR, không có người chỉ ở HL; lọc thì thấy phiên của người đó như khi không lọc, mọi dòng `canEnd` là false, màn hình không có nút Kết thúc | PASS |
| E64 | 4.12 phiên 1, 4.9 gỡ | Người chỉ giữ một vai trò, ở MDR, đã có phiên; QTV gọi API danh sách phiên lọc theo người đó, gỡ vai trò ấy, rồi gọi lại API đó (không `state`) và API danh sách người để chọn. Kiểm: e2e | Trước khi gỡ thấy phiên của người đó; sau khi gỡ danh sách phiên trống, `meta.total` là 0, và người đó không còn trong danh sách người: phạm vi tính lúc xem | PASS |
| E65 | 4.12 phiên 1, 4.9 gán | Tài khoản chưa giữ vai trò nào đã đăng nhập (có phiên); QTV gọi API danh sách phiên lọc theo tài khoản đó, gán cho tài khoản một vai trò ở MDR, rồi gọi lại API đó (không `state`) và API danh sách người để chọn. Kiểm: e2e | Trước khi gán danh sách trống; sau khi gán thấy các phiên của tài khoản đó, kể cả phiên có từ trước khi gán, và tài khoản có trong danh sách người | PASS |
| E66 | Bảng 3.8 | Hai người trong phạm vi cùng họ tên, khác email, mỗi người một phiên Đang mở; QTV gõ họ tên đó vào ô Người dùng, chọn dòng thứ hai. Kiểm: e2e (API trả hai dòng) và test frontend | API và danh sách gợi ý có hai dòng cùng họ tên, khác id và email; chọn xong yêu cầu mang `userId` của đúng người thứ hai, danh sách chỉ còn phiên của người đó; rê chuột vào ô thấy họ tên kèm email của người đã chọn | PASS |
| E67 | Bảng 3.8 | Cửa sổ 768, rồi 390; có một người họ tên dài hơn 40 ký tự; QTV mở ô Người dùng, chọn người đó. Kiểm: app thật | Ở cả hai cỡ: hai ô lọc không đè nhau, không tràn ngang; danh sách gợi ý nằm trong cửa sổ, họ tên và email không đè nhau; chọn xong họ tên dài bị cắt gọn trong ô, không đẩy ô Trạng thái; ở 390 mỗi ô một hàng, đủ chiều rộng | PASS |
| E68 | Bảng 3.8 | Chuyển giao diện sang EN, mở tab, mở ô lọc người, chọn một người không có phiên Đang mở. Kiểm: test frontend và app thật | Ô ghi "User: All" khi chưa chọn; tiêu đề cột của danh sách gợi ý "Full name", "Email"; câu danh sách trống "No matching results" | PASS |
| R01 | 3b, QT-27 c | Pháp nhân có đánh dấu; gán Kế toán cho người giữ Tổng giám đốc tại MDR (gọi API) | Vai trò hiện mờ trên màn hình; API từ chối với câu 3b căn cứ "kiểm soát nội bộ của Finny" | PASS |
| R02 | 3c | Pháp nhân X không đánh dấu; gán Thủ quỹ cho người giữ Kế toán tại X | Từ chối với câu 3c, không lưu vai trò nào | PASS |
| R03 | 3b, QT-45.1, kiểm thêm 3 của 4.9 | Gán Quản trị tại HL cho Kế toán trưởng (chỉ giữ Kế toán trưởng tại MDR) | Từ chối với câu 3b của QT-45.1, không lưu | PASS |
| R04 | 3g | Pháp nhân X không đánh dấu; gán Người lập phiếu cho người giữ Quản trị tại X | Từ chối với câu 3g nhánh không đánh dấu | PASS |
| R05 | 3e, QT-45.3 | QTV mở trang của chính mình; gọi API tự gán | Không có nút Gán vai trò, chỗ nút hiện chữ xám 3e; API từ chối với câu 3e | PASS |
| R06 | 3h | Gọi API gán Tổng giám đốc | Từ chối với câu 3h | PASS |
| R07 | 3i, QT-43.7 | Người có hồ sơ nhân viên ở MDR đã có ngày nghỉ việc; gán vai trò tại MDR | Khung báo lỗi trong hộp gán với câu 3i, "Chưa lưu vai trò nào" | PASS |
| R08 | Chính 3, QT-46.1 d | Gán cùng lúc Quản lý (đạt) và Thủ quỹ (vi phạm 3c) | Không vai trò nào được gán | PASS |
| R09 | G1b | Gỡ Quản trị của quản trị viên đang hoạt động cuối cùng của MDR | Từ chối với câu G1b | PASS |
| R10 | G2a, QT-38 | Gỡ Kế toán trưởng của người đang đứng tên kế toán trưởng MDR | Từ chối với câu G2a | PASS |
| R11 | G2c | Gỡ Tổng giám đốc của người giữ vai trò Tổng giám đốc đang hoạt động cuối cùng tại MDR | Từ chối với câu G2c | PASS |
| R12 | QT-03b | Gán Kế toán (Gửi ngay) với mật khẩu nhập lại sai | Từ chối, không gán; lần sai được đếm như đăng nhập sai | PASS |
| R13 | QT-33 | Người chỉ có quyền Xem FIN-01 gọi API gán, gỡ vai trò | Từ chối 403, nhật ký có dòng Bị từ chối | PASS |
| R14 | 4a, QT-30 | Tắt ô Xem ở hàng còn hành động khác đang bật | Câu 4a, ô Xem giữ nguyên | PASS (TASK-1515), `artifacts/R14-buoc-1-tat-xem.png` |
| R15 | 4f, QT-40 e | QTV giữ Quản lý tại MDR, bật ô ở hàng FIN-02 hoặc ô Tạo ở hàng FIN-03 cho Quản lý | Câu 4f, ô giữ nguyên; gọi API cũng bị từ chối | PASS (TASK-1518), `artifacts/R15-buoc-1-vai-tro-minh-giu.png` |
| R16 | QT-31, kiểm thêm 2 của 4.11 | Gọi API bật Ghi sổ ở hàng FIN-13 cho Tổng giám đốc, hoặc tắt Xem FIN-01 của Quản trị | Từ chối, không lưu; nhật ký có dòng Bị từ chối | PASS |
| R17 | QT-03b | Lưu ma trận với mật khẩu nhập lại sai | Từ chối, ma trận giữ nguyên | PASS |
| R18 | S1a | Đổi tên vai trò thành chuỗi trống hoặc chỉ khoảng trắng (gọi API) | Từ chối với câu S1a | PASS |
| R19 | QT-24 | Gọi API thêm hoặc xóa vai trò | Không có route; màn hình không có nút thêm, xóa, tắt vai trò | PASS |
| R20 | K1b, QT-33 | Người chỉ có quyền Xem FIN-01 gọi API kết thúc phiên của người khác | Từ chối 403, phiên vẫn mở | PASS |
| R21 | Bảng 3.8 | Gọi API danh sách lượt lần lượt với `method=SSO`, `method=password` (chữ thường), `method=` (rỗng) | Cả ba lần: 400, mã `VALIDATION_FAILED`, không trả dòng nào | PASS |
| R22 | QT-06 c, 4.12 phiên 2 | Hai tài khoản không giữ vai trò nào, một Đã khóa và một Đang hoạt động, mỗi tài khoản có lượt thất bại; Giám đốc Mindra (chỉ có quyền Xem FIN-01 tại MDR) mở tab, chưa lọc rồi lọc theo từng email. Kiểm: e2e và app thật | Không dòng nào của hai tài khoản đó; lọc theo email thì danh sách trống với câu danh sách trống của tab, `meta.total` là 0 | PASS |
| R23 | 4.12 phiên 1, 2 | Tài khoản chỉ giữ vai trò ở một pháp nhân đang hoạt động mà QTV không giữ vai trò nào (không có quyền Xem FIN-01 ở đó), có 3 lượt thất bại; QTV lọc theo email đó. Kiểm: e2e | Không thấy lượt nào, `meta.total` là 0: bản sửa không làm lộ lượt của người ngoài phạm vi | PASS |
| R24 | 4.12 phiên 2, 4.1 5b | Như R23 nhưng pháp nhân đó đang ngừng hoạt động. Kiểm: e2e | Không thấy lượt nào, `meta.total` là 0: còn vai trò ở pháp nhân ngừng hoạt động thì chưa phải "không còn vai trò ở pháp nhân nào" | PASS |
| R25 | Bảng 3.8 | Mở thẳng URL của tab với `userId=abc`, rồi với `userId` là một UUID không có trong danh sách người để chọn. Kiểm: test frontend và app thật | Cả hai lần: ô ở "Người dùng: Tất cả", yêu cầu danh sách phiên không gửi `userId`, danh sách hiện đủ như chưa lọc, không báo lỗi | PASS |
| R26 | QT-33, 4.12 phiên 1 | Người A chỉ giữ vai trò ở HL đang có phiên Đang mở; Giám đốc Mindra gọi API danh sách phiên (không `state`) với `userId` của A, rồi với một UUID không thuộc tài khoản nào, rồi với `userId` của một người trong phạm vi chưa có phiên nào; QTV gọi với `userId` của A. Kiểm: e2e | Giám đốc Mindra: cả ba lần 200, không dòng nào, `meta` giống hệt nhau (`total` là 0), không có gì cho biết A có tài khoản hay có phiên; QTV thấy phiên của A | PASS |
| R27 | 4.12 phiên 1 | Tài khoản không giữ vai trò ở pháp nhân nào đang có phiên Đang mở; QTV gọi API danh sách người để chọn, rồi API danh sách phiên với `userId` của tài khoản đó. Kiểm: e2e | Tài khoản không có trong danh sách người; danh sách phiên trống, `meta.total` là 0: bộ lọc không làm hiện phiên nằm ngoài phạm vi của tab | PASS |
| R28 | Bảng 3.8 | QTV gọi API danh sách phiên lần lượt với `userId=abc`, `userId=` (rỗng), và hai tham số `userId` cùng lúc. Kiểm: e2e | Cả ba lần: 400, mã `VALIDATION_FAILED`, không trả dòng nào | PASS |
| R29 | QT-33 | Người không có ô Xem FIN-01 tại pháp nhân đang làm việc gọi API danh sách người để chọn, rồi API danh sách phiên với `userId` của chính mình. Kiểm: e2e | Cả hai lần 403, không trả họ tên, email hay phiên nào | PASS |
| R30 | QT-33 | Gọi API danh sách người để chọn không kèm phiên đăng nhập. Kiểm: e2e | 401, không trả dữ liệu | PASS |
| R31 | Bảng 3.8 | API danh sách người để chọn trả lỗi 500; QTV mở tab (URL không có `userId`), rồi mở ô Người dùng. Kiểm: test frontend | Danh sách phiên vẫn hiện đủ như chưa lọc; ô Người dùng mở ra hiện câu lỗi chung của `common:error.*`, không có lựa chọn người nào | PASS |
| R32 | Bảng 3.8 | API danh sách người để chọn trả lỗi 500; QTV mở thẳng URL của tab có `userId` của một người trong phạm vi; sau đó API chạy lại, QTV bấm Thử lại. Kiểm: test frontend | Lúc lỗi: tab hiện trạng thái lỗi chung có nút Thử lại, không gửi yêu cầu danh sách phiên nào; sau khi Thử lại: ô hiện người đó, danh sách chỉ có phiên của người đó | PASS |
| H46 | Sửa vai trò, Bảng 3.6 | TASK-1358. QTV tại HL mở Vai trò và quyền, bấm "Sửa" ở vai trò Thủ quỹ, đổi tên thành "Thủ quỹ tiền mặt" và đổi mô tả, bấm Lưu. Kiểm: test frontend, e2e, app thật | Hộp mở với tên và mô tả đang có, có nút Hủy và Lưu; lưu xong hộp đóng, ở lại màn hình, hiện câu "Sửa vai trò" của Bảng 3.6 với tên mới; danh sách vai trò và tiêu đề ma trận hiện tên, mô tả mới; một dòng nhật ký; Tổng giám đốc mọi pháp nhân nhận tin kèm tên gốc | PASS |
| H47 | Sửa vai trò, QT-24 d | TASK-1358. QTV tại HL chỉ đổi mô tả của vai trò Quản lý, giữ tên. Kiểm: e2e, test frontend | Lưu được, hiện câu của Bảng 3.6; một dòng nhật ký; không ai nhận tin | PASS |
| H48 | QT-24 d, L-004 | TASK-1358. Sau H46, mở khối vai trò ở trang một người dùng, hộp Gán vai trò, ô lọc vai trò của danh sách Người dùng, Rà soát quyền; rồi bấm Back về Vai trò và quyền. Kiểm: app thật, test frontend | Mọi nơi hiện "Thủ quỹ tiền mặt"; sau Back không nơi nào còn tên cũ | PASS |
| H49 | 4.11 bước 7, Bảng 3.8 | TASK-1358. Vai trò Kế toán đã được sửa tên, sửa mô tả và lưu ma trận (bật Tạo, Sửa ở hàng FIN-04, tắt Xem ở hàng FIN-21); XB chọn Kế toán, bấm "Lịch sử thay đổi". Kiểm: e2e, test frontend, app thật | XB không có nút Sửa nhưng có nút "Lịch sử thay đổi" ở chỗ của vai trò đang xem; hộp nêu tên vai trò, bảng năm cột Thời điểm, Người thao tác, Việc, Trước, Sau, mới nhất ở trên: một dòng đổi tên, một dòng đổi mô tả có giá trị trước và sau, ba dòng ô quyền nêu hành động và phân hệ với Trước, Sau là Tắt, Bật; có nút Đóng | PASS |
| H50 | 4.11 bước 7, Đóng | TASK-1358. QTV tại HL chọn vai trò Quản lý, bật hai ô chưa lưu, bấm "Lịch sử thay đổi", rồi bấm Đóng; mở lại rồi bấm Esc. Kiểm: test frontend, app thật | Mở hộp không bị hỏi rời trang; đóng xong vẫn ở vai trò Quản lý, hai ô đã đổi còn tô nền, nhãn "2 ô chưa lưu" còn, nút Lưu còn bấm được | PASS |
| H51 | Bảng 3.8, lọc khoảng ngày | TASK-1358. Trong hộp lịch sử của Kế toán, chọn Từ ngày và Đến ngày bao một phần các lần thay đổi; rồi chỉ một ô. Kiểm: e2e, test frontend | Chỉ còn dòng trong khoảng, tính cả hai ngày đầu mút; một ô thì lọc một phía; số mốc đổi theo | PASS |
| H52 | L-004 | TASK-1358. QTV tại HL xem hộp lịch sử của Kế toán, đóng, lưu ma trận (bật một ô), sửa mô tả, mở lại hộp. Kiểm: test frontend | Hai dòng mới đứng đầu, không cần tải lại trang | PASS |
| H53 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Ma trận có ô chưa lưu: menu; Back khi đang hỏi đổi vai trò. Kiểm: test frontend, app thật (`fin01-leave.test.tsx`) | Hỏi MSG-CHUNG-37 (5a, finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, UC 4.11 5a), không nêu số ô; luôn chỉ một hộp | PASS, `artifacts/H53-buoc-1-menu-hoi.png`, `artifacts/H53-buoc-2-back-luc-dang-hoi.png`, `artifacts/H53-buoc-3-hoi-khi-roi.png` (TASK-1517) |
| H54 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Gán vai trò: chọn một vai trò; Hủy, Esc, Back. Kiểm: test frontend, app thật (`fin02-forms.test.tsx`) | Hỏi MSG-CHUNG-37; Ở lại thì lựa chọn còn; chưa chọn gì thì đóng ngay | PASS, `artifacts/H54-buoc-1-back-hoi.png` |
| H55 | Chính 4 (gán) | TASK-1499. Gán cùng lúc Người lập phiếu rồi Quản lý (chọn theo thứ tự này) cho Trưởng bộ phận QC tại MDR. Kiểm: test frontend (`company-roles-section.test.tsx`), app thật | "Đã gán vai trò Quản lý, Người lập phiếu cho Trưởng bộ phận QC tại Mindra. Người này đã bị đăng xuất khỏi mọi thiết bị", không có chữ nào khác | PASS, `artifacts/H55-buoc-1-cau-bao.png` |
| H56 | Chính 4 (gán), QT-03b, 4.2 2f | TASK-1501. Chọn Kế toán trưởng, Lưu; Đóng; Lưu lại, nhập sai mật khẩu, rồi nhập đúng. Kiểm: test frontend (`company-roles-section.test.tsx`), app thật | Chọn vai trò thì chưa hỏi mật khẩu; Lưu thì mở hộp riêng có Xác nhận và Đóng; Đóng thì không lưu, lựa chọn còn; nhập sai thì câu 2f ở hộp mật khẩu; nhập đúng thì gán | PASS, `artifacts/H56-buoc-1-hop-mat-khau.png`, `artifacts/H56-buoc-2-dong-con-lua-chon.png` |
| H57 | 3d, chính 4 (gán) | TASK-1502. Pháp nhân có đánh dấu; chọn Thủ quỹ cho người giữ Kế toán trưởng: Không; chọn lại: Vẫn gán, Lưu, nhập mật khẩu. Kiểm: test frontend (`company-roles-section.test.tsx`), app thật | Câu 3d hiện ngay khi chọn, chưa gửi gì; Không thì vai trò không được chọn; Vẫn gán thì chỉ giữ lựa chọn; Lưu mới hỏi mật khẩu rồi gán | PASS, `artifacts/H57-buoc-1-cau-hoi.png`, `artifacts/H57-buoc-2-hop-mat-khau.png` |
| H58 | 3g, pháp nhân có đánh dấu | TASK-1504. Chọn Quản lý, rồi Người lập phiếu, cho một quản trị viên khác (Quản trị ở pháp nhân này hoặc pháp nhân khác). Kiểm: unit test, test frontend (`company-roles-section.test.tsx`), app thật | Câu 3g hiện ngay khi chọn, nêu đúng vai trò vừa chọn; Vẫn gán chỉ giữ lựa chọn; Lưu không hỏi mật khẩu | PASS, `artifacts/H58-buoc-1-hoi-quan-ly.png`, `artifacts/H58-buoc-2-hoi-nguoi-lap-phieu.png` |
| H59 | 3e | TASK-1503. Quản trị viên mở trang của chính mình. Kiểm: test frontend (`company-roles-section.test.tsx`), app thật | Không có nút Gán vai trò; chỗ nút có đủ hai câu chữ xám của 3e | PASS, `artifacts/H59-buoc-1-trang-cua-minh.png` |
| H60 | G1a | TASK-1507. Quản trị viên tự gỡ Quản lý (không là trưởng phòng). Kiểm: test frontend (`company-roles-section.test.tsx`), app thật | Câu hỏi kết thúc bằng "Bạn sẽ bị đăng xuất khỏi mọi thiết bị. Tiếp tục?", nút Đồng ý; gỡ xong về màn hình đăng nhập kèm câu 6a | PASS, `artifacts/H60-buoc-1-tu-go.png`, `artifacts/H60-buoc-2-dang-nhap-lai.png` |
| H61 | G2d | TASK-1510. Gỡ Quản lý của trưởng phòng Bộ phận QC: Không; gỡ lại: Vẫn gỡ. Kiểm: e2e (`roles.e2e-spec.ts`), test frontend (`company-roles-section.test.tsx`), app thật | Chỉ một hộp, câu G2d nêu các phòng ban, nút Vẫn gỡ và Không; Vẫn gỡ thì gỡ | PASS, `artifacts/H61-buoc-1-hoi-truong-phong.png`, `artifacts/H61-buoc-2-da-go.png` |
| H62 | 4.12 bước 2, Bảng 3.8 | TASK-1519. Quản trị viên gõ một phần họ tên không dấu, khác hoa thường; một phần email; một tên không có. Kiểm: unit test, e2e (`access-review.e2e-spec.ts`), test frontend (`access-review-list.test.tsx`), app thật | Chỉ còn dòng của người khớp, kể cả dòng "Hồ sơ thiếu số CCCD" của người đó khi tìm theo tên (dòng này không mang email); không khớp ai thì "Không tìm thấy kết quả phù hợp", không có bảng | PASS, `artifacts/H62-buoc-1-tim-ho-ten.png`, `artifacts/H62-buoc-2-tim-email.png`, `artifacts/H62-buoc-3-khong-thay.png` |
| H63 | QT-02 c, QT-10, 4.12 bước 3 | TASK-1520. X1 đang hoạt động, X2 Đã khóa, cả hai giữ Xem báo cáo, không nối hồ sơ; lọc Xem báo cáo, bật "Chỉ hiện dòng cần chú ý"; khóa X1 ở trang người dùng rồi mở lại. Kiểm: unit test, e2e (`access-review.e2e-spec.ts`), app thật | X1 đang hoạt động thì hiện với ghi chú "Tài khoản không gắn hồ sơ nhân viên"; X2, và X1 sau khi khóa, không còn trong danh sách cần chú ý. Bỏ chọn ô thì cả hai hiện lại, ghi chú "Tài khoản Đã khóa còn giữ vai trò" | PASS, `artifacts/H63-buoc-1-truoc-khi-khoa.png`, `artifacts/H63-buoc-2-sau-khi-khoa.png`, `artifacts/H63-buoc-3-bang-day-du.png` |
| H64 | 4.12 bước 5, QT-29 f | TASK-1522. Bảng có hơn 90 dòng (hai trang màn hình); bấm In, lưu thành PDF. Kiểm: e2e (`access-review.e2e-spec.ts`), test frontend (`access-review-list.test.tsx`), app thật | Bản in 4 trang A4 ngang: đầu bản in có giờ, ngày in và người in, rồi đủ mọi dòng và bảy cột, tiêu đề cột lặp ở mỗi trang; không có menu, ô lọc, nút | PASS, `artifacts/H64-buoc-1-trang-dau.png`, `artifacts/H64-buoc-2-trang-cuoi.png` |
| H65 | Kết thúc phiên 1, 2 | TASK-1523. Bấm "Kết thúc phiên này" ở phiên của Trưởng bộ phận QC; Esc; bấm lại rồi đồng ý. Kiểm: test frontend (`session-list.test.tsx`), app thật | Hỏi "Kết thúc phiên của Trưởng bộ phận QC trên Máy tính, IP 127.0.0.1? Người này sẽ phải đăng nhập lại"; Esc hoặc "Không" thì phiên còn; đồng ý thì câu Bảng 3.6, dòng rời danh sách, người đó về màn đăng nhập với câu 6a | PASS, `artifacts/H65-buoc-1-cau-hoi.png`, `artifacts/H65-buoc-2-da-ket-thuc.png` |
| H66 | 4.11 bước 2, QT-29 d | TASK-1511. Chọn vai trò Kế toán, xem các hàng. Kiểm: test frontend (`roles-page.test.tsx`), app thật | Bảy hàng, mỗi hàng có mã và tên phân hệ; FIN-01 có hai hàng FIN-01 và FIN-01-HR; không có FIN-07 | PASS, `artifacts/H66-buoc-1-ma-phan-he-va-12-cot.png` |
| H67 | 4.11 bước 2, QT-29 b, c | TASK-1512. Chọn vai trò Kế toán, xem các cột. Kiểm: test frontend (`roles-page.test.tsx`), app thật | Đủ mười hai cột; cột Duyệt không có ô ở hàng nào | PASS, `artifacts/H67-buoc-1-cot-duyet.png` |
| H68 | 4.11 bước 3, Bảng 3.1, 4.11b | TASK-1513. Rê chuột lên ô Xem ở hàng FIN-03, lên góc ô ở cột cuối. Kiểm: test frontend (`roles-page.test.tsx`), app thật | Hiện nghĩa của ô ở hàng đó; rê chỗ nào trong ô cũng hiện; câu không tràn khỏi cửa sổ; mọi ô có câu, đủ hai ngôn ngữ | PASS, `artifacts/H68-buoc-1-giai-thich-o-xem.png`, `artifacts/H68-buoc-2-sat-mep-cua-so.png` |
| H69 | 4b đến 4e, 4g, Bảng 3.1a | TASK-1514. Chọn Quản trị, Tổng giám đốc, Quản lý, Nhân sự; rê chuột và bấm ô khóa cứng. Kiểm: test frontend (`roles-page.test.tsx`), app thật | Ô kèm chữ "luôn bật" hoặc "luôn tắt", rê chuột hiện đúng câu 4b, 4c, 4d, 4e, 4g; bấm không đổi | PASS, `artifacts/H69-buoc-1-quan-tri.png`, `artifacts/H69-buoc-2-tong-giam-doc.png`, `artifacts/H69-buoc-3-quan-ly.png`, `artifacts/H69-buoc-4-nhan-su.png` |
| H70 | QT-33 d | TASK-1516. Người giữ Quản lý đang mở app; QTV tắt Xem ở hàng FIN-03 của Quản lý; người đó bấm Tổng quan rồi Danh mục. Kiểm: e2e (`session-check.e2e-spec.ts`), test frontend (`router.session.test.tsx`), app thật | Mục Danh bạ đối tác không còn; vẫn đăng nhập; bật lại thì mục hiện lại ở lần bấm sau | PASS, `artifacts/H70-buoc-1-truoc-khi-tat.png`, `artifacts/H70-buoc-2-da-luu.png`, `artifacts/H70-buoc-3-muc-da-mat.png` |
| H71 | QT-46.6 d, 4.12 bước 3 | TASK-1525. Tài khoản đang hoạt động chỉ giữ Thủ quỹ tại RUNB73, đăng nhập gần nhất cách 91 ngày; bật "Chỉ hiện dòng cần chú ý". Kiểm: unit test, e2e (`access-review.e2e-spec.ts`), test frontend (`access-review-list.test.tsx`), app thật | Dòng ghi "Không đăng nhập 90 ngày · Vai trò chưa có màn hình" | PASS, `artifacts/H71-buoc-1-vai-tro-chua-co-man-hinh.png` |
| H72 | 4.9, 3c | TASK-1534. Tài khoản giữ Kế toán, có hồ sơ đang làm việc tại Công ty ABC không có dấu Được kiêm nhiệm; bấm Gán vai trò, chọn Thủ quỹ. Kiểm: app thật. Đã đúng từ TASK-1500, không sửa code | Hiện ngay "Không gán được vì một người không được vừa là Kế toán vừa là Thủ quỹ (Luật Kế toán). Hãy chọn vai trò khác"; nút Lưu mờ, không hỏi mật khẩu, không gán. Ở pháp nhân có dấu Được kiêm nhiệm: hỏi "Vẫn gán?" ngay khi chọn | PASS, `artifacts/H72-buoc-1-ke-toan-chon-thu-quy.png`, `artifacts/H72-buoc-2-phap-nhan-kiem-nhiem.png` |
| E69 | Mục 6 dòng 7 | TASK-1358. Mở hộp Sửa rồi bấm Lưu khi chưa đổi gì; gọi PATCH với tên và mô tả y như đang có. Kiểm: e2e, test frontend | Hiện câu thành công, hộp đóng; không có dòng nhật ký mới, không tin, thời điểm sửa của vai trò không đổi; hộp lịch sử không thêm dòng | PASS |
| E70 | S1a, S1b, mục 6 dòng 22 a | TASK-1358. Gõ "  Thủ quỹ tiền mặt  " (có khoảng trắng hai đầu); rồi đổi tên vai trò Kế toán thành "KẾ TOÁN". Kiểm: e2e | Tên lưu không còn khoảng trắng hai đầu; đổi hoa thường của chính vai trò đó lưu được, coi là đổi tên nên có tin | PASS |
| E71 | Bảng 4.11e, biên | TASK-1358. Tên đúng 100 ký tự, mô tả đúng 500 ký tự. Kiểm: e2e, test frontend | Lưu được, hiện đủ không bị cắt | PASS |
| E72 | Bảng 4.11e, mô tả không bắt buộc | TASK-1358. Xóa trống ô Mô tả của một vai trò đang có mô tả, Lưu. Kiểm: e2e, test frontend | Lưu được; danh sách vai trò không còn dòng mô tả của vai trò đó; hộp lịch sử có dòng đổi mô tả với ô Sau trống | PASS |
| E73 | Mục 6 dòng 22 d, MSG-CHUNG-20 | TASK-1358. Dán 150 ký tự vào ô Tên vai trò, 600 ký tự vào ô Mô tả. Kiểm: test frontend | Ô chỉ giữ 100 và 500 ký tự, dưới mỗi ô hiện câu MSG-CHUNG-20 với tên ô và số ký tự | PASS |
| E74 | S1b, đồng thời | TASK-1358. Hai yêu cầu đổi tên hai vai trò khác nhau sang cùng một tên mới, gửi cùng lúc. Kiểm: e2e | Đúng một yêu cầu thành công; yêu cầu kia bị từ chối với mã trùng tên vai trò kèm tên vai trò vừa lấy tên đó; không có hai vai trò cùng tên | PASS |
| E75 | Mục 6 dòng 7, câu hỏi 13 | TASK-1358. QTV và QTV2 cùng mở hộp Sửa của vai trò Quản lý; QTV lưu mô tả mới; QTV2 đổi tên rồi bấm Lưu; QTV tự làm lại hai bước đó ở hai thẻ trình duyệt. Kiểm: e2e, test frontend | QTV2 không lưu được, nhận câu MSG-CHUNG-02 nêu vai trò, người đã đổi và lúc đổi; mô tả của QTV còn nguyên, tên không đổi, hộp vẫn mở; cùng một người ở hai thẻ thì nhận MSG-CHUNG-03 | PASS |
| E76 | Mục 6 dòng 7 | TASK-1358. QTV tại HL bật hai ô của vai trò Quản lý chưa lưu, sửa tên vai trò đó và lưu, rồi bấm Lưu ma trận. Kiểm: test frontend, e2e | Tên lưu được; hai ô còn tô nền; lưu ma trận thành công, không bị báo dữ liệu đã đổi | PASS |
| E77 | Mục 6 dòng 19 g, MSG-CHUNG-37 | TASK-1358. Trong hộp Sửa: gõ tên mới rồi bấm Hủy, chọn "Ở lại"; bấm Esc, chọn "Vẫn rời đi"; mở lại hộp, không gõ gì, bấm Hủy. Kiểm: test frontend | Đã nhập thì hỏi câu MSG-CHUNG-37 với hai nút; "Ở lại" giữ nguyên chữ đã gõ; "Vẫn rời đi" đóng hộp, không lưu; chưa nhập thì đóng ngay, không hỏi | PASS |
| E78 | Mục 6 dòng 12, 17 | TASK-1358. Bấm Lưu hai lần liền trong hộp Sửa. Kiểm: test frontend | Nút Lưu khóa và hiện dấu chờ khi đang gửi; chỉ một yêu cầu tới máy chủ, một dòng nhật ký, một tin | PASS |
| E79 | 4.11 bước 7, Bảng 3.8, câu hỏi 12 | TASK-1358. Ngay sau lệnh cài đặt, mở "Lịch sử thay đổi" của vai trò Nhân sự (chưa ai sửa). Kiểm: e2e, test frontend | Hộp hiện "Chưa có thay đổi nào"; các ô nạp sẵn không ra dòng | PASS |
| E80 | 4.11 bước 6, 7 | TASK-1358. QTV tại HL lưu ma trận của Kế toán một lần bật 3 ô, tắt 3 ô; mở hộp lịch sử. Kiểm: e2e | Sáu dòng cùng thời điểm, cùng người thao tác, mỗi ô một dòng; số mốc tăng 6 | PASS |
| E81 | FIN-21 UC-03 bước 1 | TASK-1358. Vai trò Tổng giám đốc có một yêu cầu gửi thẳng bật ô Ghi sổ bị từ chối (có dòng Bị từ chối), và một dòng Sửa vai trò cũ có trước và sau giống hệt nhau. Kiểm: e2e, unit | Cả hai không ra dòng nào, không tính vào số mốc | PASS |
| E82 | 4.11 bước 7 | TASK-1358. Kế toán và Kế toán trưởng đều có lần sửa tên và lần lưu ma trận; mở hộp lịch sử của Kế toán. Kiểm: e2e | Chỉ có dòng của vai trò Kế toán | PASS |
| E83 | Chữ hiện ra | TASK-1358. Đổi sang tiếng Anh: mở hộp Sửa, gây lỗi S1a, S1b, lưu thành công, mở hộp lịch sử. Kiểm: test frontend, `i18n:check` | Nhãn, nút, các câu báo và chữ của cột Việc đều có bản tiếng Anh, không lộ khóa i18n | PASS |
| E84 | Màn hình hẹp | TASK-1358. Mở hộp Sửa và hộp lịch sử ở cửa sổ 768 và 390. Kiểm: app thật | Hai hộp vừa màn hình; bảng lịch sử cuộn ngang trong hộp; nút Sửa và Lịch sử thay đổi không đè lên tên vai trò | PASS |
| E85 | S1b, mục 6 dòng 8, câu hỏi 14 | TASK-1358. Đổi tên vai trò Kế toán thành "Kế toán viên" rồi đổi lại thành "Kế toán"; chỉ sửa mô tả của vai trò Quản trị. Kiểm: e2e, unit | Đặt lại tên gốc được; chỉ sửa mô tả thì tên không bị kiểm lại, lưu được | PASS |
| E86 | Mục 6 dòng 12, đồng thời | TASK-1358. Hai yêu cầu PATCH giống hệt nhau (đổi tên và mô tả vai trò Thủ quỹ) gửi cùng lúc, làm năm lần. Kiểm: e2e | Cả hai trả 204; mỗi lần đúng một dòng nhật ký của vai trò, mỗi Tổng giám đốc một tin | PASS |
| E87 | Mục 6 dòng 19 g, MSG-CHUNG-37 | TASK-1358. Trong hộp Sửa gõ tên mới rồi bấm Back; "Ở lại"; bấm Back lần nữa, "Vẫn rời đi". Làm lại khi ma trận cũng có ô chưa lưu; làm lại khi hộp mở mà chưa gõ gì. Kiểm: test frontend, app thật | Back hỏi MSG-CHUNG-37, "Ở lại" giữ chữ đã gõ, "Vẫn rời đi" về trang trước; ma trận có ô chưa lưu thì cũng hỏi MSG-CHUNG-37, một lần, và chữ trong hộp vẫn còn khi ở lại; chưa gõ gì thì rời ngay | PASS, `artifacts/E87-buoc-1-back-hoi.png` |
| E88 | FIN-21 UC-03 A1, US-06 câu 7 | TASK-1358. Vai trò có 41 mốc (sửa mô tả nhiều lần, lưu ma trận); mở hộp lịch sử, bấm "Xem thêm" hai lần; đóng rồi mở lại. Kiểm: e2e, test frontend, app thật | Hiện 20, 40, 41 mốc, nút ẩn sau lần hai, không mốc nào lặp hay sót, tổng 41; mở lại thì về 20 mốc đầu; một lần lưu nhiều ô nằm vắt qua mốc thứ 20 vẫn đủ ô | PASS |
| E89 | Mục 6 dòng 7, bản cũ | TASK-1358. Trang mở từ trước khi deploy gửi PATCH không kèm tên, mô tả đã đọc, sau khi người khác vừa sửa vai trò. Kiểm: e2e | Lưu được như trước TASK-1358 (plan, mục "Khi làm") | PASS |
| E90 | Chữ hiện ra, QT-24 | Yêu cầu của chủ dự án ngày 2026-12-28 (PR #192). Vai trò còn giữ tên gốc và mô tả gốc; xem bằng tiếng Anh: Vai trò và quyền (danh sách, đầu ma trận, hộp Sửa, hộp lịch sử), Người dùng (danh sách, ô lọc, khối vai trò, hộp Gán, hộp Gỡ, lịch sử), Rà soát quyền (bảng, ô lọc, thẻ ở cửa sổ 390), Hồ sơ của tôi. Kiểm: test frontend; app thật (ảnh `E90-*`; màn Vai trò và quyền, hộp Sửa, hộp lịch sử ở `E83-*`, `E91-*`; lịch sử người dùng ở `E35` của US-06). Lựa chọn của ô lọc ở Rà soát quyền, thẻ của danh sách người dùng ở cửa sổ 390, câu hỏi kiêm nhiệm, câu báo sau khi gán và gỡ, hộp lưu và hộp rời ma trận chỉ kiểm bằng test frontend | Chín tên và chín mô tả hiện bằng tiếng Anh; giao diện tiếng Việt không đổi. Ô nhập trong hộp Sửa vẫn là tên và mô tả đang lưu | PASS |
| E91 | QT-24 c, d | Yêu cầu của chủ dự án ngày 2026-12-28 (PR #192). Kế toán đã đổi tên thành "Kế toán viên", mô tả cũng đã sửa; xem bằng tiếng Anh. Kiểm: test frontend; app thật cho phần tên ở màn Vai trò và quyền | Tên và mô tả hiện đúng như Quản trị đã gõ. Lịch sử của người dùng ghi "Kế toán viên (Accountant)". Lịch sử của vai trò giữ nguyên chữ trước và sau khi đổi | PASS |
| E92 | 4.12 bước 2; mục 6 dòng 14, 17 (MSG-CHUNG-33, MSG-CHUNG-35); L-014, L-029 | TASK-1360. QTV mở Rà soát quyền, lần đọc tùy chọn bộ lọc (`GET /access-review/filters`) lần lượt: chậm; trả 500; mất kết nối; mở trang lúc ngoại tuyến rồi có mạng lại; đọc lại bị lỗi khi đã có tùy chọn; trả 403. Sau mỗi lỗi bấm nút đọc lại. Lặp lại với địa chỉ đang có `companyId`. Kiểm: test frontend, app thật | Như US-06 E47, cho hai ô Pháp nhân, Vai trò: có câu báo và nút "Thử lại" hoặc "Tải lại", câu giữ nguyên trong lúc đọc lại; ô không hiện "Tất cả" khi địa chỉ đang lọc và bỏ lọc được; danh sách, ô trạng thái tài khoản và "Chỉ hiện dòng cần chú ý" vẫn dùng được; danh sách cũng mất kết nối thì chỉ một câu; 403 không thêm câu nào | PASS |
| E93 | Mục 6 dòng 14, 17 (MSG-CHUNG-33, MSG-CHUNG-35) | TASK-1360. QTV mở Rà soát quyền, rồi mở tab Phiên đăng nhập, ở mỗi nơi: danh sách mất kết nối đúng lúc lần đọc tùy chọn bộ lọc trả 500. Kiểm: test frontend, app thật | Hai câu, mỗi câu đúng lý do của phần mình: thanh lọc hiện câu lỗi máy chủ kèm "Thử lại"; danh sách hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" kèm "Tải lại", không hiện câu lỗi chung | PASS |
| E94 | 4.12 luồng xem phiên 1; mục 6 dòng 14, 17; L-012, L-014, L-029 | TASK-1360. QTV mở tab Phiên đăng nhập, lần đọc danh sách người để chọn (`GET /access-review/sessions/filters`) lần lượt: trả 500; mất kết nối; mất kết nối cùng danh sách phiên; mở trang lúc ngoại tuyến; đọc lại bị lỗi khi đã chọn một người; trả 500 khi URL có `userId`. Sau mỗi lỗi bấm nút đọc lại. Kiểm: test frontend, app thật | Câu báo và nút "Thử lại" hoặc "Tải lại" hiện ngay trên danh sách, không cần mở ô Người dùng; danh sách phiên vẫn hiện. Đọc được thì câu báo mất. Danh sách cũng mất kết nối: chỉ một câu, một nút, bấm thì đọc lại cả hai. Đã chọn một người: giữ người đó và vẫn báo. URL có `userId` mà chưa đọc được: chỉ một khung lỗi của danh sách như R32 | PASS |
| E95 | MSG-CHUNG-16, ô lọc (rà soát 28/12/2026) | Rà soát phiên, thẻ lượt đăng nhập; lịch sử hồ sơ nhân viên; đối soát số dư: gõ Từ ngày 31/06/2027, rời ô | Như FIN-03 US-01 E13 ở cả ba màn: không lọc, địa chỉ trang không mang ngày sai, câu dưới ô | PASS |
| E96 | TASK-1430. 4.1 bước 5c, 4.12 phiên 1 | Người còn vai trò, có phiên mở từ trước, nghỉ việc ở mọi pháp nhân mà tài khoản còn mở; sau đó làm việc lại. Kiểm: unit test, e2e | Phiên vẫn hiện; cột Pháp nhân đang làm việc là "Chưa chọn", như phiên mở sau khi nghỉ; làm việc lại thì hiện lại pháp nhân của phiên. Người còn làm ở một pháp nhân khác, hoặc chưa có hồ sơ nào, thì hiện pháp nhân như thường | PASS |
| E97 | TASK-1430. 4.12 phiên 1 | Phiên Đã kết thúc hoặc Hết hạn của người ở E96. Kiểm: unit test, e2e | Giữ pháp nhân lúc phiên còn mở, vì là lịch sử | PASS |
| E98 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Gán vai trò ở pháp nhân A chậm, Vẫn rời đi, mở Gán vai trò ở pháp nhân B, A trả lời. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp B còn lựa chọn; trang báo đã gán ở A | PASS |
| E99 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Gỡ vai trò chậm, đóng, mở hộp Gán vai trò, câu trả lời về. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp Gán vai trò còn nguyên; trang báo đã gỡ | PASS |
| E100 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Lưu ma trận chậm, đóng hộp mật khẩu, bật thêm ô, câu trả lời về; Lưu lần nữa. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Ô bật thêm còn "chưa lưu"; lần sau lưu được, không báo xung đột | PASS |
| E101 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Sửa vai trò chậm, Vẫn rời đi, mở lại và gõ, hoặc mở lịch sử. Kiểm: test frontend (`fin02-late-saves.test.tsx`, `fin01-late-saves.test.tsx`) | Hộp mở sau còn nguyên; trang báo đã lưu | PASS |
| E102 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Ma trận có ô chưa lưu, bấm "Hủy"; Ở lại; Hủy, Vẫn rời đi. Kiểm: test frontend (`fin01-leave.test.tsx`) | Hỏi MSG-CHUNG-37; Ở lại giữ ô; sau đó bỏ hết ô, vẫn ở trang | PASS |
| E103 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Ma trận: Lưu, bước tóm tắt chậm; "Hủy", "Vẫn rời đi"; tóm tắt về. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Không mở hộp mật khẩu, không ô nào chưa lưu, không lưu gì | PASS |
| E104 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Gán vai trò, câu hỏi kiêm nhiệm về khi đang hỏi rời đi; "Ở lại". Kiểm: test frontend (`fin01-coverage.test.tsx`) | Chỉ một hộp hỏi tại một thời điểm; trả lời xong mới hỏi kiêm nhiệm | PASS |
| E105 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Lưu ma trận chậm, đóng hộp mật khẩu, bấm "Hủy" hoặc vai trò khác, lệnh lưu xong. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Hộp hỏi tự đóng, vẫn ở vai trò đang xem | PASS |
| E106 | Bảng 3.8 khoảng ngày ngược | TASK-1459. Tab Lượt đăng nhập đang lọc theo email và cách đăng nhập; nhập Đến ngày 23/12/2026 rồi Từ ngày 28/12/2026, và theo thứ tự ngược lại; tải lại trang. Kiểm: test frontend, app thật | Hiện "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại"; bỏ lọc theo ngày, danh sách như khi chưa nhập ngày, bộ lọc khác giữ nguyên; tải lại vẫn vậy | PASS |
| E107 | MSG-CHUNG-16 | TASK-1459. Tab Lượt đăng nhập đang lọc theo Từ ngày; bôi đen ô đó và gõ 31/06/2027, rời ô; nhập Đến ngày hợp lệ; sửa Từ ngày cho đúng. Kiểm: test frontend, app thật (đến bước rời ô) | Câu dưới ô, danh sách giữ kết quả đang có, không gọi API, kể cả khi nhập Đến ngày; ô Từ ngày đúng lại thì lọc theo cả hai | PASS |
| E108 | 3d, 3g, dữ liệu đổi khi hộp đang mở | TASK-1502, TASK-1504. Máy chủ hỏi lại cặp kiêm nhiệm mà trang chưa biết. Kiểm: test frontend (`company-roles-section.test.tsx`) | Hộp mật khẩu đóng, câu hỏi hiện; Vẫn gán chỉ giữ lựa chọn, Lưu lại thì hỏi mật khẩu và gửi kèm xác nhận | PASS |
| E109 | 3b, 3d | TASK-1502. Chọn Quản trị, Kế toán (câu 3b), Thủ quỹ, rồi bỏ Quản trị và Lưu; chọn Kế toán, Thủ quỹ (Vẫn gán), đổi Kế toán thành Kế toán trưởng. Kiểm: test frontend (`company-roles-section.test.tsx`) | Cặp còn lại chưa được hỏi thì hỏi trước khi hỏi mật khẩu; cặp mới thì hỏi lại | PASS |
| E110 | G2d, dữ liệu đổi khi hộp đang mở | TASK-1510. Người bị gỡ Quản lý vừa được đặt làm trưởng phòng sau khi trang đã tải. Kiểm: test frontend (`company-roles-section.test.tsx`) | Hộp gỡ chuyển sang câu G2d, không hiện câu lỗi; Vẫn gỡ thì gỡ | PASS |
| E111 | QT-45.1 e | TASK-1506. Người có hồ sơ Đang làm việc ở HL, chưa có hồ sơ ở MDR; gán Nhân sự ở MDR. Kiểm: e2e (`roles.e2e-spec.ts`) | Không bị chặn: hồ sơ ở pháp nhân nào trong nhóm cũng được | PASS |
| E112 | 3d, 3g | TASK-1502, TASK-1504. Đã Vẫn gán một cặp, rồi chọn cặp khác trong lúc đang có câu từ chối 3b, bỏ vai trò bị từ chối và Lưu; Vẫn gán câu hỏi của máy chủ rồi chọn thêm vai trò. Kiểm: test frontend (`company-roles-section.test.tsx`) | Câu trả lời của cặp cũ không dùng cho cặp mới: hỏi lại trước khi hỏi mật khẩu; sau câu hỏi của máy chủ, đổi lựa chọn thì yêu cầu không kèm xác nhận | PASS |
| E113 | Chính 4 (gán) | TASK-1501. Lệnh gán đang gửi. Kiểm: test frontend (`company-roles-section.test.tsx`) | Các ô vai trò không bấm được tới khi có trả lời | PASS |
| E114 | QT-11a, QT-45.1 e, QT-43.7 h | TASK-1506. Cùng lúc gán Kế toán và bỏ nối hồ sơ Đang làm việc cuối cùng của tài khoản. Kiểm: e2e (`employee-link.e2e-spec.ts`) | Chỉ một việc được ghi; không bao giờ có người giữ Kế toán mà không nối hồ sơ | PASS |
| E115 | 4.12 bước 2 | TASK-1519. Đang tìm thì tải lại trang; mở một dòng rồi Back; đang ở trang 2 thì gõ; đang lọc vai trò thì gõ; xóa chữ. Kiểm: test frontend (`access-review-list.test.tsx`), app thật | Ô tìm và danh sách giữ nguyên sau tải lại và Back (hai vế này chỉ kiểm trên app thật); gõ thì về trang 1, bộ lọc khác giữ; xóa chữ thì đủ dòng | PASS |
| E116 | Màn hình hẹp | TASK-1519. Mở Rà soát quyền ở cửa sổ 768 và 390. Kiểm: app thật | Ô tìm đứng đầu thanh lọc, không đè lên ô khác | PASS, `artifacts/E116-kich-thuoc-768.png`, `artifacts/E116-kich-thuoc-390.png` |
| E117 | Bảng 3.8, 3a | TASK-1519. Không còn dòng nào khi: đang tìm; chỉ đang lọc; chưa tìm, chưa lọc; bật "Chỉ hiện dòng cần chú ý" (một mình; kèm chữ tìm). Kiểm: test frontend (`access-review-list.test.tsx`) | Lần lượt "Không tìm thấy kết quả phù hợp"; câu đó; "Chưa có dữ liệu"; câu 3a; "Không tìm thấy kết quả phù hợp" | PASS |
| E118 | 4.12 bước 5 | TASK-1522. In khi đang tìm và lọc; khi bộ lọc không còn dòng nào; ở cửa sổ 390 với giao diện tối của hệ điều hành; in hai lần liền. Kiểm: e2e (`access-review.e2e-spec.ts`), test frontend (`access-review-list.test.tsx`), app thật | Chỉ các dòng của bộ lọc; bản in trống có câu của danh sách trống; vẫn đủ bảy cột, chữ đen; mỗi lần bấm một bản in, một dòng nhật ký | PASS |
| E119 | Kết thúc phiên 1 | TASK-1523. Phiên không có địa chỉ IP; bấm Kết thúc ở thẻ điện thoại; bấm Esc khi lệnh đang gửi; danh sách đọc lại rất chậm sau khi kết thúc. Kiểm: test frontend (`session-list.test.tsx`) | Câu hỏi bỏ phần IP; thẻ cũng hỏi; hộp còn mở, chỉ một lệnh được gửi; hộp đóng và câu báo hiện ngay, không chờ danh sách | PASS |
| E120 | 4.11 bước 3 | TASK-1513. Rê chuột lên ô xám. Kiểm: test frontend (`roles-page.test.tsx`) | "Phân hệ không có hành động này" | PASS |
| E121 | 4.11 bước 3, bàn phím | TASK-1513. Đưa con trỏ bàn phím tới một ô. Kiểm: test frontend (`roles-page.test.tsx`) | Câu giải thích hiện như khi rê chuột | PASS |
| E122 | 4f, QT-40 e | TASK-1518. Vai trò mình giữ: tắt Xem ở hàng FIN-02, chưa lưu, rồi bật lại. Kiểm: test frontend (`roles-page.test.tsx`) | Bật lại được, vì không thêm quyền nào so với bản đang lưu | PASS |
| E123 | 4f, bản cũ | TASK-1518. Máy chủ bản trước không báo người gọi có giữ vai trò. Kiểm: test frontend (`roles-page.test.tsx`) | Trang vẫn mở; ô bật được, máy chủ từ chối ở bước tóm tắt | PASS |
| E124 | 4a, 4f, kiểm thêm 2, lưu đồng thời | TASK-1515, TASK-1518. Máy chủ từ chối bước tóm tắt hoặc lần lưu vì từng lý do. Kiểm: test frontend (`roles-page.test.tsx`) | Mỗi lý do có câu: 4a, 4f, MSG-CHUNG-01, dữ liệu đã đổi; các ô đã đổi còn nguyên | PASS |
| E125 | QT-33 d, mục 6 dòng 11 | TASK-1516. Mở thẳng trang vừa mất quyền Xem. Kiểm: test frontend (`router.session.test.tsx`) | Về Trang chủ kèm MSG-CHUNG-01; không đọc dữ liệu của trang; báo máy chủ đúng một lần | PASS |
| E126 | 4.3 3b | TASK-1516. Thẻ khác đã chuyển phiên sang pháp nhân khác. Kiểm: test frontend (`router.session.test.tsx`) | Menu của thẻ này giữ nguyên | PASS |
| E127 | QT-33 d, bản cũ | TASK-1516. Máy chủ bản trước chưa có `GET /auth/access`. Kiểm: test frontend (`router.session.test.tsx`) | Menu giữ nguyên, trang mở bình thường | PASS |
| E128 | QT-33 d, mục 6 dòng 19 g | TASK-1516. Hộp Thêm người dùng đang nhập, bộ lọc trên địa chỉ đổi, quyền vừa bị tắt; làm lại khi rời sang trang web khác rồi bấm Back (trang lấy lại từ bộ nhớ của trình duyệt). Kiểm: test frontend (`router.session.test.tsx`, `session-gate.test.tsx`) | Hộp và chữ đã nhập còn nguyên; quyền mới áp ở trang mở sau | PASS |
| E129 | QT-46.6 d | TASK-1525. Lần lượt: Thủ quỹ mới đăng nhập; Thủ quỹ cách 91 ngày nhưng Đã khóa; Thủ quỹ cách 91 ngày còn giữ Quản lý ở pháp nhân người xem không có quyền; Quản lý cách 95 ngày. Kiểm: unit test, e2e (`access-review.e2e-spec.ts`), app thật (trường hợp cuối, ảnh ở H71) | Không trường hợp nào có ghi chú "Vai trò chưa có màn hình"; tài khoản Đã khóa vẫn không ở danh sách cần chú ý (TASK-1520) | PASS |
| R33 | S1a, MSG-CHUNG-14 | TASK-1358. Trong hộp Sửa, xóa trống ô Tên vai trò rồi bấm Lưu; gõ toàn khoảng trắng rồi bấm Lưu. Kiểm: test frontend | Câu S1a hiện dưới ô, ô tô đỏ, hộp vẫn mở; không lưu, không có dòng nhật ký | PASS |
| R34 | S1b, trùng vai trò | TASK-1358. Đổi tên vai trò Thủ quỹ thành "kế toán" (khác hoa thường với vai trò Kế toán). Kiểm: test frontend, e2e | Câu S1b thứ nhất nêu tên hiển thị của vai trò đang dùng tên đó, hiện dưới ô; không lưu, không tin, không dòng nhật ký; hộp giữ chữ đã gõ | PASS |
| R35 | S1b, trùng mục menu | TASK-1358. Đổi tên một vai trò thành "nhân viên". Kiểm: test frontend, e2e | Câu S1b thứ hai nêu tên màn hình "Nhân viên"; không lưu | PASS |
| R36 | S1b, câu hỏi 14 | TASK-1358. Gọi PATCH lần lượt với tên của từng mục đang hiện trên app: menu bên trái, thanh tab Quản trị, trang Danh mục, menu tài khoản. Kiểm: unit so danh sách ở máy chủ với chữ tiếng Việt của app, e2e một tên mỗi nhóm | Mọi tên bị từ chối với mã trùng tên mục menu, trừ tên gốc của chính vai trò đang sửa; danh sách ở máy chủ không thừa tên app không có | PASS |
| R37 | Z1a, MSG-CHUNG-36 | TASK-1358. Máy chủ lỗi giữa chừng khi lưu vai trò (trả 500). Kiểm: test frontend, unit | Hiện câu Z1a; hộp vẫn mở với chữ đã gõ; tên, mô tả không đổi, không dòng nhật ký, không tin | PASS |
| R38 | Mục 6 dòng 17, MSG-CHUNG-34 | TASK-1358. Mất kết nối đúng lúc bấm Lưu ở hộp Sửa. Kiểm: test frontend | Hiện câu MSG-CHUNG-34, hộp giữ chữ đã gõ; màn hình không tự gửi lại | PASS |
| R39 | 1a, QT-32 | TASK-1358. Trưởng bộ phận kinh doanh (Quản trị chỉ tại MDR) và XB mở Vai trò và quyền; gọi thẳng PATCH. Kiểm: test frontend, e2e | Không có nút "Sửa", có nút "Lịch sử thay đổi"; PATCH bị từ chối 403, không lưu, có dòng Bị từ chối | PASS |
| R40 | 4.11 điều kiện trước, QT-16.2 | TASK-1358. QTV tại HL đang làm việc ở một pháp nhân đang ngừng hoạt động, mở Vai trò và quyền; gọi thẳng PATCH. Kiểm: e2e, test frontend | Không có nút "Sửa"; PATCH bị từ chối, không lưu; nút "Lịch sử thay đổi" vẫn mở được hộp | PASS |
| R41 | Bảng 4.11e, mục 6 dòng 22 d | TASK-1358. Gọi PATCH với tên 101 ký tự; với mô tả 501 ký tự. Kiểm: e2e | Mỗi lần 400, không lưu | PASS |
| R42 | QT-33, MSG-CHUNG-01 | TASK-1358. Người không có quyền Xem FIN-01 gọi `GET /roles/ACCOUNTANT/history`; người có quyền gọi `/roles/KHONG_CO/history`. Kiểm: e2e | 403 kèm một dòng Bị từ chối; mã vai trò lạ thì 400; không trả dòng nào | PASS |
| R43 | QT-33 d, L-001 | TASK-1358. Một người giữ vai trò Kế toán (đang có ô Xem FIN-01) mở hộp lịch sử; quản trị viên tại HL tắt ô đó; người kia đổi khoảng ngày bằng phiên đang mở, rồi gọi API bằng phiên mới. Kiểm: e2e | Cả hai yêu cầu bị từ chối 403, không cần đăng nhập lại | PASS |
| R44 | Phân vùng tham số | TASK-1358. Gọi API lịch sử của vai trò với `from=05/01/2027`; `limit=51`; `page=0`, mỗi lần sai một tham số. Kiểm: e2e | Mỗi lần 400, không trả dữ liệu | PASS |
| R45 | QT-46, FIN-04 QT-41 | TASK-1358. Máy chủ thư từ chối tin báo đổi tên vai trò. Kiểm: e2e hoặc unit với máy chủ thư giả | Tên vẫn lưu, màn hình vẫn hiện câu thành công; dòng thông báo ghi Gửi lỗi; hệ thống không tự gửi lại và không ghi lại tên | PASS |
| R46 | 4.1 bước 6a, L-004 | TASK-1358. Phiên của QTV bị kết thúc ở máy chủ khi hộp Sửa đang mở; bấm Lưu. Làm lại với nút "Lịch sử thay đổi". Kiểm: test frontend, app thật | Về màn hình đăng nhập với câu 6a; tên vai trò không đổi; Back không hiện lại hộp hay dữ liệu cũ | PASS |
| R47 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Rà soát quyền, Lượt đăng nhập, Phiên đọc lại lỗi, kể cả khi đang hỏi kết thúc phiên của mình. Kiểm: test frontend (`fin02-reads.test.tsx`) | Bảng và câu hỏi còn | PASS |
| R48 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Hộp lịch sử vai trò đọc lại lỗi. Kiểm: test frontend (`fin02-reads.test.tsx`) | Dòng còn, câu lỗi trong hộp | PASS |
| R49 | 3c, kiểm thêm 7 của 4.9 | TASK-1500. Pháp nhân không đánh dấu; chọn Quản lý, Thủ quỹ cho người giữ Kế toán; bỏ chọn Thủ quỹ. Kiểm: unit test, test frontend (`company-roles-section.test.tsx`), app thật | Câu 3c hiện ngay khi chọn, nút Lưu mờ, không hỏi mật khẩu, không gửi yêu cầu; bỏ chọn thì câu mất | PASS, `artifacts/R49-buoc-1-ke-toan-voi-thu-quy.png` |
| R50 | 3g, pháp nhân không đánh dấu | TASK-1505. Chọn Quản lý cho một quản trị viên khác. Kiểm: unit test, test frontend (`company-roles-section.test.tsx`), app thật | Câu 3g của pháp nhân chưa đánh dấu hiện ngay, nút Lưu mờ, không gán | PASS, `artifacts/R50-buoc-1-chua-danh-dau.png` |
| R51 | 3j, QT-45.1 e | TASK-1506. Tài khoản chưa nối hồ sơ Đang làm việc nào; mở hộp gán; gọi API gán Xem báo cáo cùng Nhân sự. Kiểm: unit test, e2e (`roles.e2e-spec.ts`), test frontend, app thật | Kế toán, Kế toán trưởng, Thủ quỹ, Nhân sự mờ kèm "Chưa nối hồ sơ nhân viên"; API từ chối `ROLE_NEEDS_EMPLOYEE_RECORD` trước khi hỏi mật khẩu, không gán vai trò nào | PASS, `artifacts/R51-buoc-1-bon-vai-tro-mo.png` |
| R52 | G1b | TASK-1508. Quản trị viên duy nhất của MDR tự gỡ Quản trị, nhập đúng mật khẩu. Kiểm: test frontend (`company-roles-section.test.tsx`), app thật | Câu G1b hiện trong hộp gỡ, vai trò còn nguyên | PASS, `artifacts/R52-buoc-1-quan-tri-vien-cuoi.png` |
| R53 | G2a, G2c | TASK-1509. Gỡ Kế toán trưởng của người đang đứng tên; gỡ Tổng giám đốc cuối cùng. Kiểm: test frontend cả hai, app thật G2a | Câu G2a, G2c hiện trong hộp gỡ, vai trò còn nguyên | PASS, `artifacts/R53-buoc-1-dang-dung-ten.png` |
| R54 | 3a, 3b, 3c, 3e, 3f, 3h, 3j, Z1a | TASK-1500, TASK-1505, TASK-1508. Máy chủ từ chối lần gán hoặc gỡ vì từng lý do. Kiểm: test frontend (`company-roles-section.test.tsx`) | Mỗi lý do đúng câu của đặc tả; hộp còn mở, lựa chọn còn | PASS |
| R55 | Z1a, MSG-CHUNG-36 | TASK-1523. Máy chủ lỗi giữa chừng khi kết thúc phiên; bấm lại; hoặc bấm "Không" rồi hỏi lại; phiên đang dùng cũng gặp lỗi đó. Kiểm: test frontend (`session-list.test.tsx`), app thật | Hộp còn mở với "Kết thúc phiên không thành công, dữ liệu chưa thay đổi. Hãy thử lại"; bấm lại được; câu lỗi cũ không còn khi hỏi lại; phiên đang dùng lỗi thì không đăng xuất | PASS, `artifacts/R55-buoc-1-loi-giua-chung.png` |
| R56 | K1a | TASK-1523. Phiên đã kết thúc trong lúc hộp đang mở. Kiểm: test frontend (`session-list.test.tsx`) | Hộp đóng, trang báo "Phiên này đã kết thúc từ trước", danh sách đọc lại | PASS |
| R57 | QT-33, 4.12 bước 5 | TASK-1519, TASK-1522. Người không có ô Xem FIN-01 gọi API bản in; Giám đốc Mindra in; tìm người ngoài phạm vi; chữ tìm dài hơn 254 ký tự; đọc dữ liệu in lỗi hoặc ghi nhật ký in lỗi. Kiểm: e2e (`access-review.e2e-spec.ts`), test frontend (`access-review-list.test.tsx`) | 403; chỉ dòng của Mindra; không có dòng nào; 400, trên màn hình thì cắt và báo dưới ô; báo lỗi, không mở hộp in | PASS |

## Ghi chú của phần TASK-1358

- Đã chạy 2026-12-25: 42 PASS (HAPPY 7, EDGE 21, ERROR 14). Không case cũ nào bị đánh BYPASS: H17, E21, R18 (sửa vai trò qua API) vẫn đúng với đặc tả 25/12/2026.
- E75, E79, E85, R36 theo câu 12 đến 14 của story: chủ dự án chốt 2026-12-25, theo đề xuất.
- R46: test frontend phủ phần dùng cơ chế phiên đã có (PATCH hoặc API lịch sử trả 401 thì về màn hình đăng nhập với câu 6a, kể cả khi hộp hay ma trận có dữ liệu chưa lưu; Back không hiện lại hộp). Back, Forward tới trang không gọi API và trang lấy lại từ bfcache còn chờ cơ chế dùng chung của L-004.
- R37, R45 có test e2e ở máy chủ. R45 thử lần từ chối hẳn (dịch vụ thư nói gửi lại cũng không được): dòng thông báo Gửi lỗi, một lần gửi. Lỗi tạm thời thì hệ thống tự gửi lại tối đa 3 lần (FIN-04 QT-28.1); FIN-04 QT-41 chỉ nói về thư mật khẩu tạm.
- E76: ma trận lưu theo bản đọc lúc bật ô đầu tiên, nên người khác lưu ma trận trong lúc đó thì lần lưu sau bị báo dữ liệu đã đổi, kể cả khi sửa tên làm màn hình đọc lại.
- R18 cũ ghi lỗi tên trống trả mã kiểm dữ liệu chung: giữ nguyên ở máy chủ; câu S1a trên màn hình do biểu mẫu hiện (R33).

## Ảnh chụp

Chỉ có cho các case của TASK-1236, TASK-1311 và TASK-1358:

- artifacts/man-hinh-truoc-luot-dang-nhap.png: ảnh của người báo lỗi, bảng chưa có cột Cách đăng nhập.
- artifacts/H31-buoc-3-bay-cot-moi-dong-tai-khoan-finny.png: H31 và H32, bảng bảy cột ở cửa sổ 1440.
- artifacts/E33-buoc-2-dong-qua-lark.png: E33, một dòng Qua Lark cạnh các dòng Tài khoản Finny.
- artifacts/E34-buoc-1-cua-so-768.png: E34, bảng vừa khung 639 px, chữ dài xuống dòng.
- artifacts/E35-buoc-1-cua-so-390.png: E35, thẻ điện thoại giữ nguyên.
- artifacts/E36-buoc-2-tieng-anh.png: E36, bản tiếng Anh.
- artifacts/H34-buoc-1-ba-lua-chon.png, artifacts/H34-buoc-2-ve-trang-1.png: H34, ba lựa chọn của ô lọc, rồi danh sách về trang 1.
- artifacts/H35-buoc-1-chi-con-qua-lark.png: H35, chỉ còn dòng Qua Lark.
- artifacts/E37-buoc-1-danh-sach-trong.png: E37, chưa có lượt Qua Lark nào.
- artifacts/E38-buoc-1-loc-ket-hop.png: E38, lọc cùng lúc bốn điều kiện.
- artifacts/E40-buoc-2-tai-lai-van-giu.png: E40, tải lại trang vẫn giữ bộ lọc.
- artifacts/E41-buoc-1-cua-so-768.png, artifacts/E41-buoc-2-cua-so-390.png: E41, ô lọc ở tablet và điện thoại.
- artifacts/E42-buoc-1-tieng-anh.png: E42, ba lựa chọn bản tiếng Anh.
- artifacts/H37-buoc-2-tai-khoan-khoa-khong-vai-tro.png: H37 và E49, đủ 5 lượt của tài khoản Đã khóa không vai trò, lý do "Sai email hoặc mật khẩu".
- artifacts/H38-buoc-2-tai-khoan-dang-hoat-dong.png: H38 và H39, 5 lượt thất bại và một lượt Thành công của tài khoản Đang hoạt động không vai trò.
- artifacts/E43-buoc-1-quan-tri-vien.png, artifacts/E43-buoc-2-giam-doc-mindra.png: E43, quản trị viên và Giám đốc Mindra cùng thấy 5 lượt.
- artifacts/E49-buoc-2-tieng-anh.png: E49, bản tiếng Anh ghi "Wrong email or password".
- artifacts/R22-buoc-1-chua-loc.png, artifacts/R22-buoc-2-loc-tai-khoan-khoa.png, artifacts/R22-buoc-3-loc-tai-khoan-dang-hoat-dong.png: R22, Giám đốc Mindra không thấy lượt nào của hai tài khoản không vai trò.

Của TASK-1318:

- artifacts/H40-buoc-1-hai-o-loc.png: H40, hai ô lọc cùng độ rộng, Người dùng đứng trước Trạng thái.
- artifacts/H41-buoc-1-go-khong-dau.png, artifacts/H41-buoc-2-chi-con-phien-cua-nguoi-chon.png: H41, gõ không dấu, rồi danh sách chỉ còn phiên của người đã chọn.
- artifacts/H44-buoc-1-chinh-minh.png: H44, quản trị viên lọc theo chính mình.
- artifacts/H45-buoc-1-dong-tat-ca.png, artifacts/H45-buoc-2-ve-tat-ca.png: H45, mở lại ô khi đang lọc, rồi chọn "Tất cả".
- artifacts/E53-buoc-1-da-ket-thuc.png, artifacts/E53-buoc-2-tat-ca-trang-thai.png: E53, đổi Trạng thái vẫn giữ người đã chọn.
- artifacts/E54-buoc-1-cau-trong-khi-loc.png, artifacts/E55-buoc-1-cau-trong-het-han.png: E54 và E55, câu danh sách trống khi đang lọc.
- artifacts/E57-buoc-2-tim-theo-email.png, artifacts/E58-buoc-1-khong-khop-ai.png: E57 và E58, tìm theo email và câu khi không khớp ai.
- artifacts/E60-buoc-2-tai-lai-van-giu.png: E60, tải lại trang vẫn giữ người đã chọn.
- artifacts/E62-buoc-1-menu-ket-thuc.png, artifacts/E62-buoc-2-con-mot-phien.png: E62, kết thúc một phiên khi đang lọc.
- artifacts/E63-buoc-1-chi-nguoi-o-mindra.png, artifacts/E63-buoc-2-khong-co-nut-ket-thuc.png: E63, Giám đốc Mindra chỉ chọn được người có vai trò ở Mindra và không có nút Kết thúc.
- artifacts/E67-buoc-1-mo-o-768.png, artifacts/E67-buoc-2-ten-dai-768.png, artifacts/E67-buoc-1-mo-o-390.png, artifacts/E67-buoc-2-ten-dai-390.png: E67, họ tên dài ở tablet và điện thoại.
- artifacts/E68-buoc-1-tieng-anh.png, artifacts/E68-buoc-2-cau-trong.png: E68, bản tiếng Anh.
- artifacts/R25-buoc-2-uuid-la.png: R25, `userId` lạ trên URL thì danh sách như chưa lọc.

TASK-1358, chạy 2026-12-25:

- artifacts/man-hinh-vai-tro-va-quyen.png, artifacts/vai-tro-chi-xem.png: màn hình với quản trị viên tại Hoàn Long (có Sửa và Lịch sử thay đổi) và với người chỉ xem (R39).
- artifacts/H46-buoc-1-hop-sua.png, artifacts/H46-buoc-2-da-luu.png: H46, hộp sửa và câu báo sau khi lưu.
- artifacts/H48-buoc-2-ra-soat-quyen.png: H48, tên mới ở ô lọc của Rà soát quyền.
- artifacts/H49-buoc-1-lich-su-ke-toan.png: H49, E80, lịch sử của Kế toán với người chỉ xem.
- artifacts/H50-buoc-1-hop-lich-su.png, artifacts/H50-buoc-2-giu-o-da-doi.png: H50, đóng hộp vẫn giữ hai ô chưa lưu.
- artifacts/H51-buoc-1-loc-ngay.png, artifacts/H52-buoc-1-dong-moi.png: H51, lọc ngày; H52, dòng mới đứng đầu.
- artifacts/E73-buoc-1-cat-chu.png: E73, câu báo phần thừa đã bị cắt.
- artifacts/E75-buoc-2-du-lieu-da-doi.png: E75, người lưu sau bị chặn.
- artifacts/E77-buoc-1-hoi-roi-hop.png, artifacts/E87-buoc-1-hoi-khi-back.png: E77, E87, câu hỏi khi rời.
- artifacts/E79-buoc-1-chua-co-thay-doi.png: E79, vai trò chưa sửa.
- artifacts/E83-buoc-1-loi-tieng-anh.png, artifacts/E83-buoc-2-lich-su-tieng-anh.png: E83, bản tiếng Anh.
- artifacts/E90-buoc-1-danh-sach-nguoi-dung.png, artifacts/E90-buoc-2-hop-gan.png, artifacts/E90-buoc-3-hop-go.png, artifacts/E90-buoc-4-ra-soat-quyen.png, artifacts/E90-buoc-5-ho-so.png, artifacts/E90-buoc-6-cua-so-390.png: E90, tên vai trò bằng tiếng Anh. Chữ tiếng Việt còn lại là tên người dùng, bộ phận, pháp nhân.
- artifacts/E91-buoc-1-da-doi-ten.png: E91, vai trò Kế toán đã đổi tên.
- artifacts/E84-kich-thuoc-768-trang.png, artifacts/E84-kich-thuoc-768-sua.png, artifacts/E84-kich-thuoc-768-lich-su.png, artifacts/E84-kich-thuoc-390-trang.png, artifacts/E84-kich-thuoc-390-sua.png, artifacts/E84-kich-thuoc-390-lich-su.png: E84, trang và hai hộp ở hai kích thước.
- artifacts/R33-buoc-1-bo-trong-ten.png, artifacts/R34-buoc-1-trung-vai-tro.png, artifacts/R35-buoc-1-trung-muc-menu.png: S1a, S1b.
- artifacts/R37-buoc-1-loi-giua-chung.png, artifacts/R38-buoc-1-mat-ket-noi.png: R37, R38.
- artifacts/R40-buoc-1-phap-nhan-ngung-hoat-dong.png: R40, không có nút Sửa, vẫn mở được lịch sử.
- artifacts/R46-buoc-1-phien-da-ket-thuc.png: R46, về màn hình đăng nhập với câu 6a.
- artifacts/E106-buoc-2-khoang-nguoc.png, artifacts/E106-kich-thuoc-390.png: E106, câu báo dưới thanh lọc, hiện đủ ba lượt của email đang lọc.
- artifacts/E107-buoc-1-ngay-sai-giu-danh-sach.png: E107, câu dưới ô, danh sách giữ nguyên.

## Ghi chú kết quả

TASK-1519 đến TASK-1523, chạy 2026-12-30: H62 đến H65, E115 đến E119, R55 đến R57, 12 PASS, trên app thật với dữ liệu của lệnh cài đặt cộng 62 tài khoản không nối hồ sơ, và bằng unit test, test frontend, e2e với cơ sở dữ liệu thật. PDF xuất bằng Chromium; chưa thử in trên Safari và Firefox. Chạy lại và vẫn PASS: H18 đến H25, H26, H28, E22, E23, E25, E26, E54, E55, E68, R47, E92 đến E94, E96, E97, E106, E107.

- H25 và E62: hai chỗ ghi thiếu ở lần chạy cũ bên dưới (bản in không có đầu bản in; kết thúc phiên không hỏi) đã hết từ TASK-1522, TASK-1523.
- H20, H63: chủ dự án chốt ngày 2026-12-30 làm theo QC, tài khoản đã khóa rời danh sách cần chú ý, khác 4.12 bước 3 (`finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da`). Ghi chú "Tài khoản Đã khóa còn giữ vai trò" chỉ còn ở bảng đầy đủ; báo cáo ngoại lệ hằng tháng chưa có loại dòng này (có từ trước, Bảng 3.3b). Người đã nghỉ việc còn vai trò vẫn ở danh sách cần chú ý, dù tài khoản đã khóa (QT-43.4).

TASK-1430, chạy 2026-12-29: E96, E97, 2 PASS, bằng unit test và e2e với cơ sở dữ liệu thật. Phiên của tài khoản không giữ vai trò ở pháp nhân nào không hiện ở tab Phiên đăng nhập là đúng, theo trả lời của BA ở issue #105 của finny-tai-lieu-ba.

Lần chạy 2026-12-25 (TASK-1358), trên app thật với dữ liệu của lệnh cài đặt, trình duyệt và API: 42 PASS, 0 FAIL. H17, E21, R18 (sửa vai trò qua API) chạy lại cùng H46, R33 đến R36, vẫn PASS.

- E78, R45, vế máy chủ của R37, vế dòng Sửa cũ không đổi gì của E81: kết quả lấy từ test e2e và test frontend, chưa làm tay trên app.
- E88: app thật chạy với 25 mốc và một lần ghi chen giữa hai trang; 41 mốc và lần lưu vắt qua hai trang lấy từ test e2e.
- R39: app thật thử với Giám đốc Mindra (chỉ xem); người giữ Quản trị chỉ tại Mindra lấy từ test e2e.
- E76: người khác lưu ma trận xen giữa thì lần lưu sau bị máy chủ từ chối, hộp chưa có câu báo (chờ design, có từ trước TASK-1358). Từ TASK-1518: hộp báo dữ liệu đã được người khác thay đổi.


Lần chạy 2026-12-10 trên database riêng `finny_release_us08` (Postgres của bộ test, cổng 55432), backend :4200, frontend :3200, máy nhận thư riêng. Dữ liệu: lệnh cài đặt ban đầu với tệp mẫu, cộng dữ liệu riêng của lần chạy: tài khoản `us08.a` đến `us08.d`, `us08.f@mindra.vn` (Người thử A, B, C, D, F, không gắn hồ sơ nhân viên) và hai pháp nhân con của Hoàn Long không đánh dấu Được kiêm nhiệm, U8X (Công ty thử X) và U8Y (Công ty thử Y). Trình duyệt 1728×931. Trên màn hình: H01 đến H09, H10 đến H16, H18 đến H30, E09, E11, E12, E13 (phần đăng nhập), E15, E18 đến E20, E22 đến E28, R05, R07, R14, R15, R19. Các case "gọi API" và phần máy chủ của các case trên gọi HTTP thật tới :4200. 69 PASS, 3 FAIL, 6 BYPASS.

Chạy lại H10, H24, E13 ngày 2026-12-10 sau khi sửa, trên database riêng `finny_verify_us08` (cùng cách dựng dữ liệu: lệnh cài đặt ban đầu với tệp mẫu, chưa có dữ liệu riêng), backend :4200, frontend :3200, trình duyệt 1728×931: cả ba PASS, story còn 78/78 PASS (tính cả 6 BYPASS).

- H10: chín vai trò có mô tả theo cột "Dành cho" của Bảng 4.11 dưới tên ở danh sách bên trái; tiêu đề ma trận hiện "Người đứng đầu bộ phận kế toán · 1 người đang giữ", không còn dấu chấm đứng đầu.
- H24: quản trị viên làm việc ở Hoàn Long bấm ô Pháp nhân "Mindra" (không phải tên) ở dòng Quản lý của Trưởng bộ phận QC (chỉ có vai trò ở Mindra): mở trang chi tiết, nhóm thao tác trên tài khoản trống (không Sửa, Cấp mật khẩu tạm, Khóa tài khoản, Kết thúc tất cả phiên). Bấm ô Vai trò ở dòng Hoàn Long của Trưởng bộ phận kinh doanh: mở trang có đủ Sửa, Cấp mật khẩu tạm, Khóa tài khoản. Bấm dòng về pháp nhân ("Được kiêm nhiệm chưa rà lại" của Hoàn Long và Mindra) thì không mở gì.
- E13: quản trị viên ở Mindra gỡ Người lập phiếu trên màn hình, gỡ Quản lý bằng API kèm xác nhận trưởng phòng (hộp G2d chưa có, xem E10, E14); Trưởng bộ phận QC không còn vai trò ở pháp nhân nào, đăng nhập thì mở `/profile` "Hồ sơ của tôi" kèm câu 5b "Tài khoản chưa có vai trò ở pháp nhân nào đang hoạt động. Hãy liên hệ quản trị viên". Phần chọn pháp nhân theo QT-08 đã PASS ở lần chạy đầu.
- Test e2e `test/access-review.e2e-spec.ts` (có case mới "keeps the page of someone holding roles only where the viewer has no View cell out of reach", từ TASK-1552 mong 403 thay cho 404): 10/10 pass, chạy hai lần.

Phần chưa làm theo quyết định của story (plan, mục "Chờ design"), không tính vào kết quả:

- R01, R02, R03, R04, R06, R08, R09, R10, R11, E21: máy chủ từ chối đúng mã (`ROLE_PAIR_FORBIDDEN` kèm hai vai trò, `ADMINISTRATOR_EXTRA_ROLE_FORBIDDEN`, `ADMINISTRATOR_EXTRA_ROLE_NEEDS_DUAL_ROLES`, `CEO_ROLE_NOT_ASSIGNABLE`, `LAST_HOLDER`, `ROLE_HOLDER_IS_CHIEF_ACCOUNTANT`, `ROLE_NAME_TAKEN`, `ROLE_NAME_IS_MENU_NAME`), không lưu gì; câu báo tiếng Việt của các nhánh này không có ở máy chủ lẫn file locale, nên không đối chiếu từng chữ được. R01: căn cứ "kiểm soát nội bộ của Finny" chỉ suy ra được từ cặp vai trò trả về. R09 và R11 cùng mã `LAST_HOLDER`, không kèm tên.
- R18: chuỗi trống hoặc chỉ khoảng trắng bị từ chối bằng lỗi kiểm tra dữ liệu chung (`VALIDATION_FAILED`, "name should not be empty"), không có mã riêng cho S1a.
- E10, E14: hộp hỏi lại 3g, G2d không có trên màn hình; chạy bằng API: lần gửi đầu nhận `DUAL_ROLE_CONFIRMATION_REQUIRED` / `DEPARTMENT_HEAD_CONFIRMATION_REQUIRED` (kèm "Bộ phận QC"), không đổi gì; gửi lại kèm cờ xác nhận thì lưu.
- R14, R15: trên màn hình ô Xem giữ nguyên khi bấm (R14); ô của R15 vẫn bật được trên màn hình, bấm Lưu thì máy chủ trả 409 ở bước tóm tắt và màn hình không hiện gì, ma trận không đổi. Không có câu 4a, 4f. Từ TASK-1515, TASK-1518: có đủ hai câu, ô của R15 không bật được trên màn hình.
- H11: chỉ ô khóa cứng có câu khi rê chuột (đúng 4b, 4c, 4d, 4e cả hai câu, 4g); ô thường chưa có nghĩa của ô. Từ TASK-1513, TASK-1514: ô nào cũng có nghĩa, ô khóa cứng có thêm chữ "luôn bật" hoặc "luôn tắt".
- H25: nút In ghi một dòng nhật ký `EXPORT` kèm bộ lọc Mindra rồi gọi hộp in của trình duyệt (lần chạy thay `window.print` để không mở hộp in thật); bản in không có đầu trang ngày giờ in, người in.
- H17, E21, R18: không có hộp sửa vai trò, chạy bằng API.

Cách chạy khác với chữ của case:

- H03 đến H08: dữ liệu nạp sẵn, Trưởng bộ phận QC đã giữ Quản lý ở Mindra và là trưởng phòng Bộ phận QC, nên chạy với Người thử A (chỉ giữ Người lập phiếu ở Mindra). H05 xem trên khối Mindra của A. H06: trình duyệt dùng một profile, nên A đăng nhập trên trình duyệt rồi quản trị viên gán thêm Người lập phiếu ở Hoàn Long bằng API; thao tác kế tiếp của A về màn hình đăng nhập với câu 6a, đăng nhập lại thì có thêm Hoàn Long. H03 kiểm phiên API của A bị kết thúc (401) ngay sau lần gán trên màn hình.
- H09: dữ liệu nạp sẵn, quản trị viên là trưởng phòng Bộ phận Phát triển, nên lần tự gỡ Quản lý đầu tiên trên màn hình nhận 409 (G2d) và hộp gỡ không báo gì. Trưởng bộ phận nhân sự bỏ trưởng phòng của Bộ phận Phát triển (sửa phòng ban bằng API) rồi chạy lại: gỡ được, quản trị viên bị đăng xuất. Sau đó Người thử D (quản trị viên thứ hai của Mindra) gán lại Quản lý cho quản trị viên để chạy R15, E18.
- H13, E17: dữ liệu của lần chạy có hai người đang hoạt động giữ Kế toán (Kế toán trưởng ở Hoàn Long và Mindra, Người thử C ở Mindra) và Người thử B Đã khóa giữ Kế toán ở X; tóm tắt ghi 2 người: Kế toán trưởng đếm một lần, B không được đếm.
- H16: Người thử A được gán thêm Kế toán ở Hoàn Long trước khi lưu H13; cùng phiên đó, ngay sau khi lưu, quyền của A có FIN-04 Tạo, Sửa và không còn FIN-21 Xem, không cần đăng nhập lại.
- H19: lọc Kế toán trưởng còn 3 dòng (2 dòng nạp sẵn cộng Người thử C ở Mindra); lọc Hoàn Long có 10 dòng gán (9 nạp sẵn cộng A).
- H20: khóa Người thử B bằng API (khóa của US-06).
- H21: chạy trên Người thử C (Kế toán trưởng, Kế toán, Thủ quỹ ở Mindra), không phải Hoàn Long.
- H26: phiên "Chưa chọn" của Người thử F, người chỉ có vai trò ở Công ty thử Y đang ngừng hoạt động.
- R03: Người thử C chỉ giữ Kế toán trưởng, Kế toán ở Mindra; gán Quản trị ở Hoàn Long bị từ chối.
- R04: Người thử D giữ Quản trị ở X (không đánh dấu); gán Người lập phiếu ở X bị từ chối `ADMINISTRATOR_EXTRA_ROLE_NEEDS_DUAL_ROLES`.
- R07: ngày nghỉ việc 20/01/2027 được đặt thẳng vào hồ sơ nhân viên của Trưởng bộ phận chiến lược ở Mindra (chưa có màn hình hồ sơ nhân viên), xong case thì xóa lại.
- R12: lần nhập sai làm tăng bộ đếm đăng nhập sai của cặp email quản trị viên và IP lên 1.
- R15, E18: dùng quản trị viên đang giữ Quản lý ở Mindra (sau khi được gán lại). R15 thử cả ô Tạo ở hàng FIN-02 và FIN-03.
- E07: Người thử B giữ Kế toán ở X; gán Thủ quỹ ở Y được.
- E08: Người thử C giữ Kế toán trưởng ở Mindra; gán Kế toán được, không hỏi.
- E11, E12: Người thử B Đã khóa; Công ty thử Y ngừng hoạt động.
- E20: Trưởng bộ phận kinh doanh được gán Quản trị ở Mindra (có hỏi lại 3g vì đang giữ Quản lý, Người lập phiếu).
- E25: phiên Hết hạn có được bằng cách lùi `expiresAt` của một phiên đang mở trong database.
- E27: quản trị viên chuyển sang làm việc ở Công ty thử Y đang ngừng hoạt động.

Điểm lạ gặp trên đường, không làm FAIL case nào:

- Gỡ vai trò cuối cùng của một người ở pháp nhân đang làm việc (E11, Người thử B ở Mindra): gỡ xong trang chi tiết đổi thành "Không tìm thấy trang", câu "Đã gỡ vai trò..." không kịp hiện. Cùng nguyên nhân với H24: trang chi tiết người dùng chỉ mở được khi người đó có vai trò ở pháp nhân đang làm việc. Lần chạy lại không kiểm lại điểm này.
- E09: Người thử C giữ cả Kế toán trưởng và Kế toán nên câu hỏi 3d thành "giữ cả hai việc Kế toán trưởng, Kế toán và Thủ quỹ" (ba vai trò sau chữ "cả hai việc").
- E26: kết thúc phiên đang dùng đưa về màn hình đăng nhập kèm câu 6a "Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại"; đăng xuất thường (UC 4.1) không có câu này. Phiên khác của quản trị viên vẫn mở.
- E23: người chỉ có quyền Xem không có nút Kết thúc ở cả dòng phiên của chính mình.
- E24: bảng lượt đăng nhập trống hiện "Không có lượt đăng nhập nào trong khoảng ngày đã chọn" dù chưa chọn ngày.
- Cột "Hết hạn chậm nhất" ở tab Phiên đăng nhập chỉ có giờ (04:29), không có ngày, dù mốc này rơi vào hôm sau.
- Gán Quản trị ở pháp nhân không đánh dấu cho người đang giữ Quản lý, Người lập phiếu ở pháp nhân có đánh dấu vẫn hỏi lại 3g (QT-45.1 tính trên mọi pháp nhân).
- H33, E29 đến E32 và phần API của E33 kiểm bằng test e2e của backend. Dòng `method = LARK` ở E33, E36 được chèn thẳng vào database của môi trường kiểm, vì chưa nơi nào ghi giá trị này.
- H36, E39, R21 kiểm bằng test e2e của backend; E38 kiểm cả bằng e2e và trên trình duyệt. H34 cần trang 2 nên chèn thêm 45 lượt thử vào database local rồi xóa đi.
- H37, H38, E43: khóa bằng API khóa tài khoản và nhập sai qua API đăng nhập, rồi xem kết quả trên trình duyệt. H39 đăng nhập trên màn hình đăng nhập. E44 đến E48, E50, R23, R24 kiểm bằng test e2e của backend.
- TASK-1318, chạy 2026-12-25: trên app thật (backend :4000, frontend :3000, dữ liệu cài đặt ban đầu với tệp mẫu, cộng một người họ tên dài và sáu phiên chèn thẳng vào database) với quản trị viên và Giám đốc Mindra: H40, H41, H44, H45, E53 đến E55, E57, E58, E60, E62, E63, E67, E68, R25. Các case ghi "Kiểm: e2e" chạy bằng `test/access-review.e2e-spec.ts` (34/34 pass), các case ghi "test frontend" chạy trong `test:ci`.
- E62: app chưa có hộp xác nhận khi kết thúc phiên của người khác (plan, mục "Chờ design"), nên bấm "Kết thúc phiên này" là kết thúc ngay; phần còn lại của case đúng như mong đợi.
- E60: trong lúc danh sách người đang tải, ô hiện "Người dùng: Tất cả" một khoảnh khắc rồi mới hiện họ tên; danh sách phiên chưa lọc không hiện ra.

E92 (chạy 2026-12-28 trên ứng dụng thật, lỗi được giả lập ở trình duyệt): `artifacts/E92-buoc-1-bo-loc-loi-may-chu.png`, `artifacts/E92-buoc-2-bo-loc-mat-ket-noi.png`. Trường hợp cả trang ngoại tuyến cũng đã xem trên ứng dụng thật: chỉ một câu, một nút. Các nhánh trả chậm, địa chỉ có `companyId`, đọc lại bị lỗi và 403 chạy bằng test frontend.

E93, E94 (chạy 2026-12-28 trên ứng dụng thật, lỗi được giả lập ở trình duyệt): `artifacts/E93-buoc-1-danh-sach-mat-ket-noi.png` (Rà soát quyền), `artifacts/E94-buoc-1-loi-may-chu.png`, `artifacts/E94-buoc-2-mat-ket-noi.png`. E93 ở tab Phiên đăng nhập và nhánh mất kết nối cùng danh sách phiên của E94 cũng đã xem trên ứng dụng thật, không chụp ảnh. Của E94, các nhánh ngoại tuyến, đọc lại bị lỗi và URL có `userId` chạy bằng test frontend.

- Rà soát 28/12/2026, ô ngày không hợp lệ (phần chung ở FIN-02 US-02) (E95):
  - Chạy trên Chrome ở thẻ lượt đăng nhập: artifacts/E95-buoc-2-luot-dang-nhap.png. Lịch sử hồ sơ nhân viên và đối soát số dư (FIN-13) chỉ có test tự động.

## Case của TASK-1556, TASK-1568: hai người sửa cùng lúc (bug, 2026-12-30)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b, mục 6 dòng 7 và 12, mục 7.2 điểm 3. Kiểm bằng e2e (`fin01-record-versions.e2e-spec.ts`, `fin01-hr-versions.e2e-spec.ts`), test frontend và app thật với hai trình duyệt hoặc hai thẻ.

| ID | Nguồn | Các bước | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| E140 | TC-1504, MSG-CHUNG-02 | TASK-1556. Hai quản trị viên cùng đổi ma trận quyền của Kế toán; người 1 lưu, người 2 bấm Lưu | "Ma trận quyền của vai trò Kế toán đã được <họ tên>, Quản trị, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất", báo trước khi hỏi mật khẩu | PASS, `artifacts/E140-ma-tran.png` |
| E141 | MSG-CHUNG-02 | TASK-1568. Hai quản trị viên cùng mở hộp Gán vai trò tại Mindra; người 1 gán Quản lý, người 2 gán Người lập phiếu | Không gán; "Vai trò của RunC Kiểm thử 1505 tại Mindra đã được RunC Kiểm thử 608-6, Quản trị, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E141-gan-tu-bieu-mau-cu.png` |
| E142 | Thứ tự kiểm | TASK-1568. Như E141, người 1 còn khóa tài khoản trước khi người 2 lưu | Câu của tài khoản bị khóa, không phải MSG-CHUNG-02 | PASS, `artifacts/E142-tai-khoan-bi-khoa.png` |
| E143 | Thứ tự kiểm, 3c | TASK-1568. Pháp nhân không được kiêm nhiệm; người 1 gán Thủ quỹ, người 2 gán Kế toán | Câu của cặp vai trò bị cấm, không phải MSG-CHUNG-02 | PASS, `artifacts/E143-cap-vai-tro-cam.png` |
| E144 | MSG-CHUNG-03 | Hai thẻ của một người; thẻ 1 gán Quản lý, thẻ 2 gán Người lập phiếu | "Bạn vừa đổi vai trò của <họ tên> tại Mindra ở thẻ trình duyệt khác lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E144-chinh-minh-doi.png` |
| E145 | Mục 6 dòng 7, 12 | Gán cùng một vai trò từ hai biểu mẫu: hai thẻ của một người; hai người khác nhau | Cùng người: câu thành công như lần đầu, một dòng nhật ký. Người khác: MSG-CHUNG-04 | PASS, `artifacts/E145-cung-nguoi.png`, `artifacts/E145-nguoi-khac.png` |
| E146 | docs/operations.md mục 5 | Trang mở từ trước khi deploy gửi yêu cầu gán, gỡ không có `expectedRoles`. Kiểm: e2e | Vẫn lưu được như bản trước | PASS |

## Case của TASK-1553, TASK-1565: hai người cùng gán (bug, 2026-12-30)

Đặc tả: `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| E130 | 3f | TASK-1553. Trình duyệt 1 mở Gán vai trò, chọn Kế toán; trình duyệt 2 khóa tài khoản; trình duyệt 1 Lưu, nhập mật khẩu. Kiểm: test frontend (`company-roles-section.test.tsx`, R54), app thật | "Tài khoản này đã bị khóa nên không gán được vai trò. Hãy mở khóa trước"; không gán. Đã đúng từ TASK-1500 (PR #261), không sửa code | PASS | artifacts/E130-buoc-1-tai-khoan-vua-bi-khoa.png |
| E131 | 3c | TASK-1565. Pháp nhân không có dấu Được kiêm nhiệm; trình duyệt 1 chọn Thủ quỹ; trình duyệt 2 gán Kế toán; trình duyệt 1 Lưu. Kiểm: test frontend (R54), app thật | "Không gán được vì một người không được vừa là Kế toán vừa là Thủ quỹ (Luật Kế toán). Hãy chọn vai trò khác"; không gán. Đã đúng từ TASK-1500 (PR #261), không sửa code | PASS | artifacts/E131-buoc-1-cap-vai-tro-bi-cam.png |
