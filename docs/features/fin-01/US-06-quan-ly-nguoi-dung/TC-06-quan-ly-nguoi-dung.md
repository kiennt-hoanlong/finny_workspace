Last run: 2026-12-30 (hai người sửa cùng lúc, TASK-1556, TASK-1557, TASK-1566: E95 đến E99). Trước đó: 2026-12-29 (R29, E89, E90 của TASK-1459); 2026-12-29 (rà soát đủ trường hợp 29/12/2026: E62, chạy bằng test frontend; giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend; phần Chrome chưa chạy). Trước đó: 2026-12-28 (E35; H41 đến H46, E41 đến E48, R34 đến R40 của TASK-1360); 2026-12-27 (H27; H28, E10 đến E12, R18 chạy ngày 2026-12-26; các case của TASK-1360 và H33 đến H40, E23 đến E40, R23 đến R33 của TASK-1358 chạy ngày 2026-12-25, riêng E28 chạy lại 2026-12-27; các case cũ giữ kết quả ngày 2026-12-10)
Last synced: 2026-12-29. Trước đó: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md, uc-4-05-khoa-va-mo-khoa-nguoi-dung.md, sequences.md biểu đồ 5, 6, 12 -->
<!-- Nguồn TASK-1358: uc-4-05 bước 7, rules.md QT-34 e và Bảng 3.8, sequences.md biểu đồ 22; finny-tai-lieu-ba @5f69317 docs/r0-fin-21/03-lich-su-thay-doi.md (FIN-21 UC-03) -->
<!-- Nguồn TASK-1360, phần sửa sai sót khi code (2026-12-28): rules.md QT-10a a, b, f và Bảng 3.8 dòng "Người dùng (4.4)"; uc-4-05 Điều kiện trước và bước 1 của luồng khóa khẩn; finny-tai-lieu-ba docs/r0-fin-01.md @250bcb0 (hai dòng này không đổi) -->

Dữ liệu chung: dữ liệu của script cài đặt (Hoàn Long, Mindra, tám tài khoản). QT là quản trị viên của cả hai pháp nhân, đang làm việc ở Mindra. QC là Trưởng bộ phận QC (Quản lý, Người lập phiếu ở Mindra, trưởng phòng Bộ phận QC). NS là trưởng bộ phận nhân sự (vai trò Nhân sự ở cả hai pháp nhân). TGĐ là Tổng giám đốc Hoàn Long, GĐ là Giám đốc Mindra.

Coverage của TASK-1419 (H63 đến H65, E51 đến E61, X1): đổi họ tên của tài khoản. Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0, QT-21 l; phần lưu nhật ký: FIN-21, quy-tac.md cùng bản. Bảng ảnh hưởng ở `plan.md`, mục TASK-1419.

Đối chiếu từng câu:

| Câu của đặc tả | Vị trí | Case |
| --- | --- | --- |
| "Hồ sơ đã nối tài khoản thì ô Họ và tên trên hồ sơ chỉ xem" | QT-21 l | TC-09 H05 |
| "luôn lấy từ tài khoản" | QT-21 l | H63, H65, E54, E60 |
| "Hồ sơ chưa nối thì người giữ vai trò Nhân sự sửa" | QT-21 l | Ngoài phạm vi: có từ TASK-1138 (TC-09), không đổi |
| "Chứng từ đã ghi giữ họ tên lúc ghi" | QT-21 l | H64, E51, E52, E53, E56, E59, X1 |
| "đổi họ tên chỉ đổi chỗ hiện tên hiện tại (Bảng 4.4, trường 2)" | QT-21 l | H63, H64 (bút toán nháp), X1 |
| "Hiện trên chứng từ" | Bảng 4.4, dòng 2 | H64 |
| "Hồ sơ nhân viên đã nối tài khoản luôn lấy họ tên này (QT-21l)" | Bảng 4.4, dòng 2 | H63, H65, E54, E60 |
| "Đổi họ tên chỉ đổi chỗ hiện tên hiện tại (danh sách, hồ sơ đã nối, ô chọn người)" | Bảng 4.4, dòng 2 | H63, X1 |
| "Chứng từ đã ghi giữ họ tên lúc ghi" | Bảng 4.4, dòng 2 | H64, E51, E52, E56, X1 |
| "Người giữ vai trò Tổng giám đốc đổi họ tên thì gửi thông báo kiểm soát (Bảng 3.3a)" | Bảng 4.4, dòng 2 | H09 (có sẵn, đã chạy lại) |
| "Chữ, tối đa 200 ký tự" | Bảng 4.4, dòng 2 | E61, E05 |
| "Nhật ký giữ 10 năm" | FIN-21, quy-tac.md | E57. Đặc tả không nói chứng từ hiện tên nào khi dòng đổi tên đã bị xóa |

| Nhóm | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | `PATCH /users/:id`; lệnh cập nhật dữ liệu; migration | 3/3 | H63, H65, E53 |
| Trường nhập | Không có trường mới. Họ tên dài nhất (200 ký tự) đi sang hồ sơ và bút toán | 1/1 | E61; các vùng khác của ô Họ và tên: case cũ của story |
| Quy tắc nhiều điều kiện | Lưu có đổi họ tên hay không × lưu được hay bị từ chối | 3/3 cột có nghĩa | H63, E55 |
| Thực thể có vòng đời | Bút toán: nháp, ghi sổ, sửa (giữ người, đổi người, đổi lại), đảo, hủy (bảng lương); hồ sơ: đang làm, đã nghỉ việc | 5/5, 2/2 | H64, E51, E52, E56; H63 |
| Mốc thời gian | Nhật ký hết hạn lưu | 1/1 | E57 |
| Trạng thái dùng chung | Nối hồ sơ lúc đang đổi tên (hai thứ tự); việc nền lúc đang đổi tên | 3/3 | E54, E58 |
| Phụ thuộc bên ngoài | Không có: chỉ ghi database, trong một giao dịch | — | — |
| Danh sách | Tìm nhân viên theo tên mới. Ô tìm của sổ chi tiết chỉ tìm số bút toán, số chứng từ, diễn giải nên không đổi | 1/1 | X1 |
| Phân quyền và phạm vi dữ liệu | Hồ sơ của mọi pháp nhân đổi theo, hồ sơ của người khác không đổi. Ai được sửa người dùng: không đổi | 2/2 | H63 |
| Nhánh của biểu đồ | Không có: biểu đồ sửa người dùng không thêm nhánh | — | — |
| Câu chữ và chi tiết của yêu cầu | Bảng đối chiếu ở trên | 12/12 | Bảng trên |
| Điều hướng | Không có: lưu xong vẫn ở trang chi tiết, không thêm trang hay lần chuyển nào | — | — |
| Bàn phím và tiêu điểm | Không có: không đổi thành phần nào của hộp Sửa người dùng | — | — |
| Trạng thái đổi khi trang đang mở | Màn khác đã đọc trong cùng ứng dụng thì đọc lại; Nhân sự đang mở biểu mẫu hồ sơ rồi bấm Lưu | 2/2 | H63, E60 |
| Tương tác với phần khác | Hồ sơ nhân viên, phòng ban, tìm nhân viên khi lập bút toán, bút toán, sổ chi tiết | 5/5 | X1 (`../TC-lien-story.md`), bảng ảnh hưởng ở `plan.md` |
| Trạng thái của giao diện | Không có: không thêm vùng tải dữ liệu, nút Lưu không đổi | — | — |
| Dữ liệu đang nhập dở | Không đổi cách hỏi rời đi; chạy lại case cũ vì sửa cùng hook | 7/7 | H51 đến H57 |
| Hiển thị và định dạng | Tên có dấu, dấu nháy, mã HTML giữ nguyên chữ đã gõ. Không thêm ô hay cột | 1/1 | E61 |
| Nhật ký và dấu vết | Thành công: một dòng cho mỗi hồ sơ, đúng pháp nhân; không đổi tên hoặc bị từ chối: không dòng nào của hồ sơ; lệnh cập nhật: dòng ghi người chạy | 4/4 | H63, E55, H65 |
| Kích thước màn hình | Không có: không đổi bố cục | — | — |
| Ngôn ngữ | Không có: không thêm chữ trên màn hình | — | — |
| Thư và thông báo gửi đi | Không có thư mới; thông báo đổi họ tên của Tổng giám đốc (Bảng 3.3a) giữ nguyên | — | H09 |
| Việc chạy theo giờ | Việc 00:00: thứ tự khóa đổi, kết quả không đổi | 1/1 | E58; các case khác của việc này: chạy lại `scheduled-jobs.e2e-spec.ts` |
| Dữ liệu cũ và nâng cấp | Bút toán cũ: chưa sửa, sửa giữ người, sửa đổi người; giá trị sót lại sau khi quay về bản trước; hồ sơ đã lệch tên; chạy lại không đổi gì. Bản backend ngay trước vẫn ghi được: cột mới cho phép trống, bản đó không gửi cột này; phần nó để trống do E53, E59 sửa | 6/6 | E53, E59, H65 |
| Nhiều tab, nhiều thiết bị | Hai quản trị viên cùng sửa; Nhân sự và quản trị viên cùng sửa một người | 2/2 | E55, E60 |
| Bảo mật ở đầu vào | Mã HTML, dấu nháy, ký tự `%`, `_`, `\` trong họ tên; không nhận mã định danh mới | 1/1 | E61 |
| Tải lớn và tốc độ | Câu lệnh điền dữ liệu: 540.000 dòng, 18.000 lần sửa, khoảng 6 giây | 1/1 | Đo tay, ghi ở `docs/operations.md` mục 5 |
| Khả năng tiếp cận | Không có: không thêm hay đổi thành phần giao diện | — | — |
| Trình duyệt và thiết bị | Chrome. Trình duyệt khác: ngoài phạm vi, dự án chỉ cam kết Chrome | — | Chưa chạy trên ứng dụng thật |
| Mạng chậm, mất mạng | Lưu lúc mất mạng, trả lời tới muộn: không đổi, chạy lại case cũ vì sửa cùng hook | 2/2 | R51, H56 |

Coverage của phần bổ sung TASK-1360 (H29 đến H32, E13 đến E22, R19 đến R22), theo bản BA ngày 2026-12-25 (finny-tai-lieu-ba `docs/r0-fin-01.md`, commit `5f69317`): QT-10a e, Bảng 3.7, UC 4.5 M1b và kiểm thêm 5. Trong các case này: QT2 và QT3 là hai quản trị viên khác của Mindra, có ô Xóa của FIN-01; "bị khóa khẩn" là GĐ đã bấm Khóa khẩn và nhập lại mật khẩu. Cuối ô thao tác ghi "Kiểm:" bằng test e2e của backend, test frontend hay trên app thật. Các case cũ của file chưa có bảng coverage.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | API chi tiết người dùng; API mở khóa; API khóa khẩn và khóa tay; việc 00:00 tự khóa; migration; trang chi tiết | 6/6 | H29, R19, H30, E18, E16 |
| Bảng quyết định | Trang chi tiết của tài khoản Đã khóa: người xem có quyền mở khóa hay không × lần khóa là khóa khẩn hay không → nút Mở khóa, chữ xám | 4/4 cột | H30 (và H13 cũ), H29, E13, R14 cũ |
| Bảng quyết định | API mở khóa: Đã khóa × bị khóa khẩn × chủ tài khoản đã nghỉ việc | 5/5 cột | R11 cũ (không khóa; đã nghỉ việc), H30, R19, R20 |
| Trạng thái × thao tác | Tài khoản bị khóa khẩn × mười thao tác: mở khóa, cấp lại mật khẩu tạm, khóa tay, khóa khẩn, gỡ khóa tạm, lệnh cài đặt gửi lại mật khẩu tạm (sáu ô cấm); đổi email, gỡ vai trò, tự khóa khi nghỉ việc, làm việc lại (bốn ô cho phép, giữ dấu khóa khẩn) | 4/4 cho phép, 6/6 ô cấm | E22; R19, R21 |
| Trạng thái × thao tác | Dấu khóa khẩn: đặt khi khóa khẩn; không đặt khi khóa tay và khi tự khóa; chuỗi mở khóa rồi khóa khẩn | 3/3 chuyển, 1 chuỗi | H29, H30, E18, E14 |
| Đồng thời | Mở khóa và khóa khẩn tới cùng lúc trên một tài khoản | 1/1 | E15 |
| Dữ liệu cũ | Migration với năm lịch sử khóa; câu lệnh của bản backend trước chạy trên cơ sở dữ liệu mới; dấu sót lại sau khi quay lui | 5/5 lịch sử, 3/3 | E16, E17, E18, E19 |
| Phân quyền | Người gọi API mở khóa tài khoản bị khóa khẩn: có ô Xóa; không có ô Xóa; chính người bị khóa bằng phiên cũ | 3/3 | R19, R22 |
| Chữ hiện ra | Chữ xám M1b bản tiếng Việt, tiếng Anh; ba cỡ màn hình (máy tính, máy tính bảng, điện thoại) | 2/2, 3/3 | H29, H31, E20 |
| Chuyển trang (bài học L-004) | Back sau thao tác khóa khẩn; Back về trang còn trong bộ nhớ đệm; trang mở sẵn từ trước lúc khóa khẩn | 3/3 | H32, E21, E14 |
| Nhánh của biểu đồ | Biểu đồ 6, khối Mở khóa: nhánh mới "tài khoản bị khóa khẩn (M1b)" | 1/1 | H29 |
| Không có | Trường nhập mới; mốc thời gian mới; thay đổi ở danh sách Người dùng; phụ thuộc bên ngoài mới trên đường ghi (lời từ chối không gửi thư) | — | — |
| Ngoài phạm vi | Lệnh quản trị mở khóa theo văn bản (US-15); Tổng giám đốc không có ô Xem FIN-01 mở danh sách Người dùng; các khác biệt khác của bản BA ngày 2026-12-25 | — | Story |
| Câu hỏi mở | Không có: hai điểm đặc tả không nói thẳng đã chốt ở mục 4 và 5 của story | — | Story |

Coverage của phần bổ sung TASK-1358 (H33 đến H40, E23 đến E40, R23 đến R33): thẻ "Lịch sử thay đổi" của người dùng. Mỗi case ghi "Kiểm:" bằng test e2e của backend, unit test, test frontend hay trên app thật. "XB" là người chỉ có quyền Xem FIN-01 (Giám đốc Mindra, chỉ ở MDR). Các case cũ của file chưa có bảng coverage.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | `GET /users/:id/history`; thẻ "Lịch sử thay đổi" ở trang chi tiết | 2/2 | H33 |
| Danh sách: cột | Thời điểm (giờ Việt Nam) | 1/1 | H33, E30 |
| Danh sách: cột | Người thao tác, việc tự chạy ghi "Hệ thống" | 2/2 | H33, E23, E24 |
| Danh sách: cột | Việc | 13/13 loại ở dòng "Bảng quyết định" dưới | H33 đến H38, E25 |
| Danh sách: cột | Trước | 1/1 | H34, H35, H38 |
| Danh sách: cột | Sau | 1/1 | H34, H35, H38 |
| Danh sách: lọc | Từ ngày | hai phía, một phía, bỏ lọc | H39 |
| Danh sách: lọc | Đến ngày | hai phía, một phía, bỏ lọc | H39 |
| Danh sách: sắp xếp | Thời điểm, mới nhất ở trên (cố định, không bấm tiêu đề cột) | 1/1 | H33 |
| Danh sách: biên | Trống khi chưa lọc; trống do lọc; 20, 21 và 41 mốc; mốc mới ghi giữa hai lần "Xem thêm" | 6/6 | E34, E33, E39, E40 |
| Bảng quyết định | Loại dòng nhật ký ra hàng nào: thêm; sửa họ tên, email, số điện thoại, pháp nhân mặc định; đổi mật khẩu; cấp mật khẩu tạm; gỡ khóa tạm; khóa tay; khóa khẩn; tự khóa khi nghỉ việc; mở khóa; gán; gỡ | 13/13 loại | H33 (thêm), H34, H35, E25, H36, H37, E23, H38 |
| Bảng quyết định | Dòng không ra hàng: Khóa tạm, Bị từ chối, Đăng nhập, kết thúc phiên, lần lưu không đổi trường nào | 5/5 | E26, E32 |
| Bảng quyết định | Hai dạng dòng gán vai trò: ghi một vai trò (cài đặt, tạo pháp nhân), ghi danh sách trước và sau (gán, gỡ, nghỉ việc) | 2/2 | E24, H38, E23 |
| Bảng quyết định | Ai xem được: có ô Xem FIN-01 tại pháp nhân đang làm việc hay không × người dùng trong phạm vi quản lý, có vai trò ở pháp nhân khác người xem có quyền Xem, chỉ mở được theo QT-10a f, ngoài phạm vi | 5/5 cột | H33, E27, E28, R23, R24, R25 |
| Phân quyền | Lần gán, gỡ vai trò theo pháp nhân người xem có quyền Xem; xét lại ở mỗi yêu cầu (L-001) | 2/2 | E27, E28, R26 |
| Phân vùng | Tham số: id (hợp lệ, lạ, sai dạng), from và to (hợp lệ, sai dạng, ngày không có thật), limit (50, 51), page (1, 0) | mọi vùng sai | R27, R28 |
| Mốc thời gian | Nửa đêm giờ Việt Nam so với UTC; Từ ngày bằng Đến ngày; khoảng ngược, nhập ô nào trước cũng vậy; ngày không có thật khi chưa lọc và khi đang lọc | 6/6 | E30, R29, R30, E89, E90 |
| Dữ liệu nhạy cảm | Mật khẩu, mật khẩu tạm và hạn của nó, địa chỉ IP, thiết bị, mã truy vết không có trong trả lời | 1/1 | R31, E25 |
| Tên hiện ra | Vai trò theo tên hiển thị (kèm tên gốc trong ngoặc khi khác), pháp nhân, pháp nhân mặc định: tên lúc xem | 2/2 | E29, E37, H34 |
| Làm mới (L-004) | Sau khi sửa, khóa, gán vai trò; bấm Back; phiên bị kết thúc | 3/3 | H40, R32 |
| Phụ thuộc lỗi | API lịch sử lỗi hoặc mất mạng lúc tải | 1/1 | R33 |
| Chữ hiện ra | Bản VI và EN; cửa sổ 768, 390 | 2/2 | E35, E36 |
| Nhánh của biểu đồ | Biểu đồ 22, phần người dùng: không có quyền Xem; ngoài phạm vi; được xem; lọc khoảng ngược; lọc hợp lệ; không có lần thay đổi nào | 6/6 | R23, R24, R25, H33, R29, H39, E33, E34 |
| Không có | Thực thể có vòng đời mới, trạng thái dùng chung (chỉ đọc, không có case đồng thời), phụ thuộc bên ngoài trên đường ghi | — | — |
| Ngoài phạm vi | Dòng thời gian, bấm mốc xem bảng so sánh (FIN-21 UC-03 bước 2, 3); mở lịch sử từ nhật ký truy cập; bấm tiêu đề cột để sắp xếp (QT-29 f); giữ họ tên lúc ghi; lịch sử của pháp nhân, phòng ban (TC-07), hồ sơ nhân viên (TC-09) | — | Story, out_of_scope |
| Câu hỏi mở | Không còn. Chữ của cột Việc và ba dòng về mật khẩu, khóa tạm (câu 6), cách xem tiếp (câu 7): chủ dự án chốt 2026-12-25, theo đề xuất | — | E25, E39, E40; story câu 6, 7 |

Coverage của phần sửa sai sót khi code trong TASK-1360 (H41 đến H46, E41 đến E48, R34 đến R40), thêm ngày 2026-12-28: Tổng giám đốc đang hoạt động không có ô Xem FIN-01 mở danh sách Người dùng (QT-10a f, Bảng 3.8). Trong các case này: "TGĐ-M" là Tổng giám đốc Hoàn Long được gán thêm Người lập phiếu ở Mindra và đang làm việc ở Mindra, nơi không có ô Xem FIN-01 (như R24); "A1" là quản trị viên chỉ giữ Quản trị ở Hoàn Long; QT giữ Quản trị ở cả hai pháp nhân; "A3" là quản trị viên của Mindra đang Đã khóa; "N" là tài khoản chưa có vai trò; QC là người dùng thường của Mindra. "Danh sách hẹp" là danh sách chỉ gồm tài khoản giữ vai trò Quản trị ở bất kỳ pháp nhân nào. Mỗi case ghi "Kiểm:" bằng test e2e của backend, test frontend hay trên app thật.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | `GET /users`; `GET /users/filters`; `GET /auth/me` (trường mới của phiên); menu Hệ thống; ô Người dùng của trang Hệ thống; tab Người dùng; mở thẳng `/system/users`; liên kết về danh sách ở trang chi tiết | 8/8 | H41, H42, H44, E46 |
| Bảng quyết định | Người gọi danh sách: có ô Xem hay không × là Tổng giám đốc đang hoạt động hay không → danh sách đầy đủ, danh sách hẹp, từ chối | 4/4 cột | H45 (có ô Xem, là hoặc không là Tổng giám đốc: H19, H01 cũ), H41, R34 |
| Trạng thái × thao tác | Tổng giám đốc không có ô Xem × mở danh sách: đang hoạt động, pháp nhân đang làm việc ngừng hoạt động (hai ô cho phép); mất vai trò giữa phiên, đã nghỉ việc ở mọi pháp nhân, tài khoản bị khóa, phiên không có pháp nhân làm việc (bốn ô cấm) | 2/2 cho phép, 4/4 ô cấm | H41, E42; R35, R36, R37 |
| Trạng thái × thao tác | Ô Xem đổi giữa phiên: bật (hẹp sang đầy đủ), tắt (đầy đủ sang hẹp); chuyển pháp nhân làm việc giữa nơi có và nơi không có ô Xem, cả hai chiều | 4/4 chuyển | E41, E45 |
| Danh sách: cột | Họ và tên | 1/1 | H41 |
| Danh sách: cột | Email | 1/1 | H41 |
| Danh sách: cột | Phòng ban tại pháp nhân đang làm việc | có, trống | H41, H44 |
| Danh sách: cột | Vai trò tại pháp nhân đang làm việc | có, trống | H41, H44 |
| Danh sách: cột | Lần đăng nhập gần nhất | 1/1 | H41 |
| Danh sách: cột | Trạng thái | Đang hoạt động, Đã khóa | H41, H42 |
| Danh sách: tìm | Theo họ tên (không dấu, một phần), theo email | 2/2 | H43, R39 |
| Danh sách: lọc | Phòng ban | tùy chọn và kết quả | H44 |
| Danh sách: lọc | Vai trò | tùy chọn và kết quả | H44 |
| Danh sách: lọc | Trạng thái | 1/1 | H43 |
| Danh sách: sắp xếp | Họ và tên, A đến Z | 1/1 | H41 |
| Danh sách: biên | Không dòng nào khớp; 50 và 51 tài khoản quản trị; tổng số bản ghi | 3/3 | H43, E43 |
| Phân quyền và phạm vi dữ liệu | Không thấy: người chưa có vai trò, người dùng khác của pháp nhân đang làm việc, phòng ban và vai trò ngoài các dòng đang hiện; không dò được qua tìm kiếm, tham số lọc, tổng số | 4/4 | H41, H44, R39 |
| Phân quyền | Không mở thêm: các route ghi của `/users`, lịch sử, trang chi tiết của người không là quản trị, các màn hình và API khác của FIN-01 | 4/4 nhóm | R38 (và R24 cũ) |
| Nhật ký | Tổng giám đốc đang hoạt động: không dòng Bị từ chối từ máy chủ lẫn từ cổng của trang; người khác: mỗi yêu cầu đúng dạng một dòng (tham số sai trả 400 trước khi xét quyền, không có dòng); trang chi tiết không gửi lời gọi nào bị từ chối | 3/3 | H41, H46, E41, R34, R35 |
| Chuyển trang (L-004) | Back về danh sách sau Khóa khẩn; chuyển pháp nhân; mất vai trò khi trang đang mở | 3/3 | E44, E45, R35 |
| Phụ thuộc lỗi | API danh sách lỗi 500, mất mạng ở danh sách hẹp; lần đọc tùy chọn bộ lọc chậm, lỗi 500, mất kết nối, ngoại tuyến, 403 (mọi người xem); danh sách và bộ lọc lỗi khác lý do | 3/3 | R40, E47, E48 |
| Lệch bản khi deploy | Màn hình mới với máy chủ bản trước; máy chủ mới với màn hình bản trước | 2/2 | E46 |
| Chữ hiện ra | Không có chữ mới: danh sách hẹp dùng lại tiêu đề, cột, câu trống đang có; nhãn "tại pháp nhân" ẩn | — | H41, H43 |
| Nhánh của biểu đồ | Không có biểu đồ tuần tự cho việc xem danh sách; biểu đồ 6 (khóa khẩn) không đổi | — | H42 |
| Không có | Trường nhập mới; mốc thời gian; trạng thái dùng chung trên đường ghi (chỉ đọc, không có case đồng thời); phụ thuộc bên ngoài mới | — | — |
| Ngoài phạm vi | Ô lối vào ở Trang chủ; thay đổi ở trang chi tiết mở theo QT-10a | — | Story, out_of_scope |
| Câu hỏi mở | Tùy chọn của ô lọc phòng ban, vai trò (câu 8) và phiên không có pháp nhân làm việc (câu 9): đã chọn phương án không nới quyền, đã báo chủ dự án qua session điều phối ngày 2026-12-28 | — | H44, R37; story câu 8, 9 |

Coverage của phần giữ dữ liệu đang nhập 29/12/2026 (C4 đọc lại lỗi, C5 Hủy và Esc, C6 rời trang, lệnh lưu trả lời muộn):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phụ thuộc lỗi | Đọc lại hỏng khi màn đã có dữ liệu; lần đọc đầu hỏng | 2/2 | R52, R53 |
| Đồng thời | Câu trả lời của lệnh lưu về sau khi hộp hoặc trang đã rời | 1/1 | E50 |

Coverage của phần rà soát đủ trường hợp 29/12/2026: E62 (rời trang và trả lời muộn, đọc lỗi, chọn phương án). Case đi qua nhiều story ở `docs/features/fin-01/TC-lien-story.md`.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | ----- | --------------------- | ---------------- | ------- |
| H01 | 4.4 Chính | QT mở menu Người dùng ở Mindra | Danh sách xếp theo họ tên A đến Z, 50 dòng một trang, có các cột của Bảng 3.8; QC hiện phòng ban Bộ phận QC, vai trò Quản lý và Người lập phiếu, trạng thái Đang hoạt động | PASS |
| H02 | Bảng 3.8 | QT gõ `thanh` vào ô tìm (hai người có tên "Thành" và "Thanh"); rồi tìm theo một phần email; rồi lọc theo phòng ban, vai trò, trạng thái | Tìm ra cả hai người, không phân biệt dấu và chữ hoa; email khớp một phần; mỗi bộ lọc thu hẹp đúng; không khớp thì hiện dòng "Không tìm thấy kết quả phù hợp" (TASK-1570) | PASS |
| H03 | Bảng 3.8 | Có người chỉ có vai trò ở Hoàn Long, có tài khoản chưa có vai trò nào; QT xem danh sách ở Mindra rồi chuyển sang Hoàn Long | Ở Mindra không thấy người chỉ có vai trò ở Hoàn Long, có thấy tài khoản chưa có vai trò; người có vai trò ở cả hai nơi hiện ở cả hai với cùng email (kiểm thêm 1) | PASS |
| H04 | Thêm, Chính | QT bấm Thêm người dùng, nhập email, họ tên, số điện thoại, bấm Lưu | Tài khoản Đang hoạt động, phải đổi mật khẩu, không có pháp nhân mặc định; người mới nhận email mật khẩu tạm hạn 24 giờ; TGĐ nhận thông báo "tạo tài khoản"; có dòng nhật ký không chứa mật khẩu; màn hình hiện câu báo bước 5 với đúng email và giờ hết hạn; biểu mẫu không có ô phòng ban, ô công ty | PASS |
| H05 | Biểu đồ 5 | Người mới ở H04 đăng nhập bằng mật khẩu tạm trong email | Đăng nhập được và bị đưa về trang đổi mật khẩu | PASS |
| H06 | Sửa | QT mở chi tiết QC, bấm Sửa, đổi họ tên, số điện thoại, pháp nhân mặc định, bấm Lưu | Lưu được, câu báo "Sửa người dùng" của Bảng 3.6, có dòng nhật ký trước và sau; phiên của QC không bị kết thúc | PASS |
| H07 | Sửa, đổi email | QC có hai phiên đang mở và đang khóa tạm ở một IP; QT đổi email của QC, nhập lại mật khẩu của mình | Email mới đăng nhập được, email cũ thì không; hai phiên của QC kết thúc; khóa tạm và số lần sai của cả email cũ và mới bị xóa; cả hai địa chỉ nhận email "email đăng nhập đã đổi"; có dòng lịch sử email và dòng nhật ký; câu báo "có đổi email" của Bảng 3.6 | PASS |
| H08 | QT-04 e | Người mới còn mật khẩu tạm chưa hết hạn; QT đổi email của người đó | Mật khẩu tạm cũ không dùng được; địa chỉ mới nhận mật khẩu tạm mới hạn 24 giờ | PASS |
| H09 | Bảng 3.3a | QT đổi email của NS (Nhân sự ở cả hai pháp nhân) | TGĐ và GĐ mỗi người nhận đúng một thông báo kiểm soát "đổi email"; NS không nhận thông báo kiểm soát | PASS |
| H10 | Cấp lại | QC có một phiên đang mở và đang khóa tạm; QT bấm Cấp mật khẩu tạm, xác nhận, nhập lại mật khẩu | QC nhận mật khẩu tạm mới, mật khẩu cũ không dùng được, phải đổi mật khẩu; phiên của QC kết thúc; khóa tạm được gỡ; có dòng nhật ký; hiện câu báo bước 3 của luồng cấp lại | PASS |
| H11 | Bảng 3.3a | QT cấp lại mật khẩu tạm cho NS; rồi cho TGĐ | Lần đầu TGĐ và GĐ mỗi người một tin; lần sau chỉ GĐ nhận (việc về Tổng giám đốc thì Tổng giám đốc kia nhận) | PASS |
| H12 | Khóa, Chính | QC có hai phiên đang mở và đang khóa tạm; QT bấm Khóa tài khoản rồi bấm Khóa | Hộp xác nhận nêu 2 phiên sẽ kết thúc; sau khi khóa: trạng thái Đã khóa, hai phiên bị từ chối, QC đăng nhập bằng mật khẩu đúng bị báo tài khoản đã khóa, khóa tạm bị xóa, QC nhận email "tài khoản đã khóa", có dòng nhật ký, câu báo bước 5 nêu 2 phiên | PASS |
| H13 | Khóa, bước 6 | Sau H12, QT mở lại trang chi tiết QC | Vẫn hiện vai trò của QC và dòng phòng ban; có nút Mở khóa, không có nút Khóa tài khoản, Cấp mật khẩu tạm (1c, C1a) | PASS |
| H14 | 5a | QC là trưởng phòng Bộ phận QC của Mindra; QT khóa QC | Vẫn khóa; câu báo có thêm dòng "đang là trưởng phòng" kèm liên kết tới phòng ban | PASS |
| H15 | 5a, kiểm thêm 2 | Kế toán trưởng đang đứng tên kế toán trưởng của cả hai pháp nhân; QT khóa | Vẫn khóa; câu báo nêu cả hai pháp nhân kèm hai liên kết; TGĐ nhận thông báo kiểm soát "khóa tài khoản" | PASS |
| H16 | Mở khóa | QT mở khóa QC đã bị khóa, xác nhận và nhập lại mật khẩu | Về Đang hoạt động; QC nhận mật khẩu tạm mới, mật khẩu trước khi khóa không dùng được; vai trò của QC còn nguyên; có dòng nhật ký; câu báo "Mở khóa" của Bảng 3.6 | PASS |
| H17 | Gỡ khóa tạm | QC đang khóa tạm ở hai IP; QT bấm Gỡ khóa tạm | Danh sách và trang chi tiết đang hiện Tạm khóa chuyển về Đang hoạt động; QC đăng nhập được ngay từ cả hai IP bằng mật khẩu đang có; có dòng nhật ký; câu báo của Bảng 3.6 | PASS |
| H18 | Khóa khẩn | GĐ (không có ô quyền Xóa) mở Người dùng, vào trang của QT, bấm Khóa khẩn, nhập lại mật khẩu | Hộp xác nhận nêu số phiên và, vì QT là quản trị viên duy nhất, vế "sau khi khóa cần ký văn bản"; QT bị khóa và mọi phiên kết thúc; QT nhận email "bị Tổng giám đốc khóa khẩn"; TGĐ và GĐ của mọi pháp nhân nhận thông báo có câu "không còn quản trị viên đang hoạt động"; nhật ký ghi hành động khóa khẩn; câu báo của Bảng 3.6 | PASS |
| H19 | QT-10a f | TGĐ chỉ giữ vai trò Tổng giám đốc ở Hoàn Long, đang làm việc ở Hoàn Long | Danh sách có thêm quản trị viên chỉ giữ vai trò Quản trị ở Mindra; trang chi tiết mở được ở dạng chỉ xem, chỉ có nút Khóa khẩn | PASS |
| H20 | Kiểm thêm 3 của 4.5 | Công ty X đang ngừng hoạt động; một người chỉ có vai trò ở X; QT (quản trị viên ở X) đang làm việc ở X khóa rồi mở khóa người đó | Cả hai việc làm được | PASS |
| H21 | 4.12 lối vào chung | Người có quyền Xem FIN-01 bấm "Hệ thống" trên menu; người không có quyền Xem ở phân hệ nào của trang bấm "Hệ thống" | Trang "Hệ thống tổng quan" hiện ô Người dùng dẫn tới danh sách; mỗi ô chỉ hiện khi có quyền Xem ở phân hệ đó; trang không có dữ liệu riêng. Từ TASK-1383 (fin-01 US-16): người không có quyền Xem ở phân hệ nào của trang thì về Trang chủ kèm hộp không có quyền. | PASS |
| E01 | QT-11a | Mindra có đúng hai quản trị viên A và B; hai yêu cầu khóa A và khóa B gửi cùng lúc | Đúng một yêu cầu thành công; Mindra còn một quản trị viên đang hoạt động | PASS |
| E02 | QT-01 | Hai yêu cầu tạo tài khoản cùng một email gửi cùng lúc | Đúng một tài khoản được tạo, đúng một email mật khẩu tạm được gửi | PASS |
| E03 | Kiểm thêm 4 của 4.4 | Hai quản trị viên cùng mở trang sửa QC; người thứ nhất lưu trước, người thứ hai bấm Lưu | Người thứ hai nhận câu MSG-CHUNG-02 (E95); không lưu gì của người thứ hai | PASS |
| E04 | QT-01 | Tạo tài khoản với email viết hoa và có dấu cách hai đầu, trùng một email đã có sau khi chuẩn hóa | Bị từ chối như 3c | PASS |
| E05 | Bảng 4.4 | Tạo tài khoản với email dài đúng 254 ký tự, họ tên đúng 200 ký tự, số điện thoại đúng 30 ký tự | Tạo được | PASS |
| E06 | Bảng 3.7 | QT đổi email của một tài khoản Đã khóa, sau đó mở khóa | Đổi được, không gửi mật khẩu tạm lúc đổi; mở khóa thì mật khẩu tạm tới địa chỉ mới | PASS |
| E07 | FIN-04 QT-41 | Máy chủ thư từ chối email mật khẩu tạm khi tạo tài khoản | Tài khoản vẫn được tạo; hệ thống không tự gửi lại; dòng thông báo ghi Gửi lỗi kèm lý do và nội dung lưu chỉ là "Đã gửi mật khẩu tạm"; màn hình báo email chưa gửi được; quản trị viên bấm Cấp mật khẩu tạm thì người dùng nhận một mật khẩu tạm mới và có một dòng thông báo mới | BYPASS |
| E08 | QT-11 c | Quản trị viên cuối cùng của công ty X đang ngừng hoạt động (còn là quản trị viên ở công ty khác cùng người khác) bị khóa | Khóa được: pháp nhân ngừng hoạt động không bị kiểm người cuối cùng | PASS |
| R01 | 3a | Bỏ trống email và họ tên rồi Lưu | Hai ô tô đỏ, dưới mỗi ô một câu "Chưa nhập Email. Hãy nhập Email", "Chưa nhập Họ và tên. Hãy nhập Họ và tên" (MSG-CHUNG-14; TASK-1417); không tạo | PASS |
| R02 | 3b, 3d | Email sai định dạng; email 255 ký tự; số điện thoại có chữ; số điện thoại 31 ký tự; nhập sai cả email lẫn số điện thoại | Câu 3b "Email không đúng định dạng. Hãy nhập dạng ketoan@congty.vn" (MSG-CHUNG-18; TASK-1417), câu 3d; khi sai cả hai thì cả hai câu hiện cùng một lần; không tạo | PASS, `artifacts/R02-buoc-1-email-sai-dang.png` |
| R03 | 3c | Email trùng tài khoản Đang hoạt động; trùng tài khoản Đã khóa | Câu báo 3c kèm liên kết mở tài khoản đó; không tạo, không gửi email | PASS |
| R04 | 3e | QT mở sửa Kế toán trưởng, Kế toán, TGĐ; rồi gọi thẳng máy chủ để đổi email của họ | Ô Email chỉ xem kèm câu báo 3e; máy chủ từ chối; email không đổi | PASS |
| R05 | QT-03b | Đổi email của người khác, cấp lại mật khẩu tạm, mở khóa, khóa khẩn mà không gửi hoặc gửi sai mật khẩu xác nhận | Cả bốn bị từ chối, không có gì thay đổi; lần sai được đếm như đăng nhập sai | PASS |
| R06 | C1a, C1c | Gọi thẳng máy chủ để cấp lại mật khẩu tạm cho tài khoản Đã khóa và cho chính mình | Cả hai bị từ chối; trên màn hình không có nút | PASS |
| R07 | 1a | QT mở trang của chính mình; gọi thẳng máy chủ để tự khóa | Không có nút Khóa tài khoản; máy chủ từ chối | PASS |
| R08 | 2a | QC là quản trị viên đang hoạt động duy nhất của Mindra; QT (chỉ là quản trị viên ở Hoàn Long, có quyền ở Mindra) bấm Khóa tài khoản | Câu báo 2a nêu tên pháp nhân; không khóa, phiên của QC giữ nguyên | PASS |
| R09 | 2b | Khóa người giữ vai trò Tổng giám đốc đang hoạt động duy nhất của Mindra | Câu báo 2b; không khóa | PASS |
| R10 | 1b, QT-09 | Mở trang chi tiết; gọi `DELETE /users/:id` | Không có nút xóa, có dòng chữ xám của 1b; máy chủ không có đường xóa | PASS |
| R11 | M1a | Chủ tài khoản Đã khóa có mọi hồ sơ nhân viên Đã nghỉ việc; QT mở khóa | Câu báo M1a; tài khoản vẫn Đã khóa, không gửi mật khẩu tạm | PASS |
| R12 | M1b | QT bị khóa khẩn; một quản trị viên khác mở khóa; QT (bằng phiên cũ, nếu còn) tự mở khóa mình | Quản trị viên khác mở được; phiên của QT đã kết thúc nên không tự mở được | BYPASS |
| R13 | K1a | Người không giữ vai trò Tổng giám đốc gọi khóa khẩn; TGĐ gọi khóa khẩn một người không giữ vai trò Quản trị; TGĐ đã nghỉ việc gọi khóa khẩn | Cả ba bị từ chối; trên màn hình không có nút Khóa khẩn | PASS |
| R14 | QT-31.3, kiểm thêm 2 | TGĐ chỉ có quyền Xem trên FIN-01 mở danh sách và trang chi tiết QC; gọi thẳng máy chủ thêm, sửa, cấp lại, khóa, mở khóa, gỡ khóa tạm | Chỉ xem được, không có nút nào; mọi lời gọi bị từ chối và có dòng nhật ký Bị từ chối | PASS |
| R15 | QT-33 | Người không có quyền Xem trên FIN-01 mở menu Người dùng và gọi danh sách | Menu không có mục Người dùng; máy chủ từ chối | PASS |
| R16 | QT-08 | Sửa pháp nhân mặc định của QC thành pháp nhân QC không có vai trò | Bị từ chối, không lưu | PASS |
| R17 | QT-46.7 | QT cấp lại mật khẩu tạm cho GĐ khi TGĐ đã bị khóa | Thông báo kiểm soát không gửi cho người bị tác động và không gửi cho người không còn đang hoạt động | PASS |
| H22 | 4.4 cấp lại | v2.39. Bấm Cấp mật khẩu tạm ở trang chi tiết của Trưởng bộ phận QC | Hộp hỏi đúng câu v2.39, nêu họ tên và email của người đó | PASS |
| H23 | 4.5 M1 | v2.39. Bấm Mở khóa trên tài khoản Đã khóa | Hộp hỏi đúng câu v2.39, nêu họ tên và email | PASS |
| H24 | 4.5 G1 | v2.39. Bấm Gỡ khóa tạm trên tài khoản Tạm khóa | Gỡ ngay, không có hộp hỏi | PASS |
| H25 | 4.5 K2 | v2.39. Khóa khẩn từ trang chi tiết | Trang chi tiết giữ nguyên, nhãn Đã khóa, nút Khóa khẩn không còn | PASS |
| H26 | Bảng 4.4 dòng 4 | v2.39. Mở hộp Thêm người dùng và trang chi tiết của người chưa có pháp nhân mặc định | Ô Pháp nhân mặc định trống, chữ gợi ý nói hệ thống tự điền ở lần gán vai trò đầu tiên | PASS |
| E09 | QT-05 b | v2.39. LOGIN_MAX_ATTEMPTS là 3, tài khoản bị khóa tạm, mở trang chi tiết | Câu khóa tạm nêu "3 lần", lấy từ số lần sai của cặp đó | PASS |
| H27 | Bảng 4.4 dòng 4 | TASK-1369. QC đang có pháp nhân mặc định là Mindra; QT mở Sửa người dùng của QC, mở ô Pháp nhân mặc định, chọn lựa chọn trống rồi bấm Lưu. Kiểm: test frontend, test e2e, app thật | Lựa chọn trống, chữ "Chọn pháp nhân", đứng đầu danh sách, sau đó là các pháp nhân đang hoạt động QC có vai trò; được lưu, pháp nhân mặc định của QC thành trống; có dòng nhật ký ghi trước là Mindra, sau là trống | PASS |
| H28 | QT-08 c | TASK-1369. Người chưa giữ vai trò nào, chưa có pháp nhân mặc định; QT gán vai trò Người lập phiếu tại Hoàn Long, sau đó người đó mở Hồ sơ của tôi. Kiểm: test e2e, app thật | Pháp nhân mặc định thành Hoàn Long ở trang chi tiết và ở Hồ sơ của tôi; có dòng nhật ký Sửa người dùng ghi trước là trống, sau là Hoàn Long | PASS |
| E10 | QT-08 c | TASK-1369. Người từng có pháp nhân mặc định Hoàn Long, bị gỡ hết vai trò, nay được gán ở Mindra. Kiểm: test e2e | Pháp nhân mặc định thành Mindra, nhật ký ghi trước và sau | PASS |
| E11 | QT-08 c, Bảng 4.4 dòng 4 | TASK-1369. Người đang giữ vai trò và để trống pháp nhân mặc định được gán thêm vai trò ở pháp nhân khác. Kiểm: test e2e | Ô vẫn trống, không có dòng nhật ký | PASS |
| E12 | QT-08 c | TASK-1369. Hai lần gán đầu tiên ở hai pháp nhân gửi cùng lúc. Kiểm: test e2e | Cả hai vai trò được gán; pháp nhân mặc định chỉ được điền một lần, một dòng nhật ký | PASS |
| R18 | QT-08 c | TASK-1369. Lần gán đầu tiên bị từ chối (vai trò Tổng giám đốc). Kiểm: test e2e | Pháp nhân mặc định không đổi | PASS |
| H29 | TASK-1360. M1b, kiểm thêm 5 | Mindra có hai quản trị viên QT và QT2; GĐ khóa khẩn QT; QT2 mở trang chi tiết của QT. Kiểm: e2e, frontend, app thật | Nhãn Đã khóa; không có nút Mở khóa, Khóa tài khoản, Cấp mật khẩu tạm; ở chỗ của nút Mở khóa hiện chữ xám đúng từng chữ câu M1b; nút Sửa vẫn như mọi tài khoản Đã khóa | PASS |
| H30 | TASK-1360. Bảng 3.7 | QT2 khóa bằng tay quản trị viên QT3, mở trang chi tiết của QT3, bấm Mở khóa và nhập lại mật khẩu. Kiểm: e2e, frontend, app thật | Trang có nút Mở khóa, không có chữ xám M1b; mở được như H16: QT3 về Đang hoạt động và nhận đúng một email mật khẩu tạm | PASS |
| H31 | TASK-1360. M1b, tiếng Anh | Như H29, giao diện tiếng Anh. Kiểm: frontend, `i18n:check`, app thật | Chữ xám hiện bằng bản tiếng Anh của câu M1b; hai tệp locale có cùng khóa | PASS |
| H32 | TASK-1360. L-004, K2 | GĐ khóa khẩn QT từ trang chi tiết, bấm sang danh sách Người dùng, rồi bấm Back của trình duyệt. Kiểm: frontend, app thật | Trang chi tiết hiện lại theo dữ liệu mới của máy chủ: nhãn Đã khóa, không có nút Khóa khẩn; không hiện lại các nút của lúc trước khi khóa | PASS |
| E13 | TASK-1360. M1b, người xem không có quyền mở khóa | QT bị khóa khẩn; lần lượt mở trang chi tiết của QT: GĐ vừa khóa khẩn (không có ô Xóa); TGĐ chỉ có quyền Xem FIN-01; người có ô Xóa nhưng QT nằm ngoài phạm vi quản trị của pháp nhân đang làm việc. Kiểm: e2e, unit của `computeUserActions`, app thật | Cả ba thấy nhãn Đã khóa, không có nút Mở khóa và không có chữ xám M1b | PASS |
| E14 | TASK-1360. Trang mở từ trước lúc khóa khẩn | QT3 đang bị khóa bằng tay; QT2 mở trang chi tiết của QT3 (có nút Mở khóa) và để nguyên; ở phiên khác QT mở khóa QT3 rồi GĐ khóa khẩn QT3; QT2 bấm Mở khóa trên trang cũ và nhập đúng mật khẩu. Kiểm: frontend, app thật | Máy chủ từ chối bằng mã lỗi của khóa khẩn; hộp hỏi mật khẩu đóng; hiện câu "tài khoản đã thay đổi" đang có của trang; trang tải lại, nút Mở khóa mất, chữ xám M1b hiện; QT3 vẫn Đã khóa; không có email mật khẩu tạm nào ngoài email của lần mở khóa hợp lệ trước đó | PASS |
| E15 | TASK-1360. QT-10a e, đồng thời | Quản trị viên QT3 đang bị khóa bằng tay; gửi cùng lúc hai lệnh mở khóa (của QT và QT2) và một lệnh khóa khẩn (của GĐ); lặp nhiều vòng trên tài khoản mới. Kiểm: e2e | Mỗi vòng: nhiều nhất một lệnh mở khóa thành công và số email mật khẩu tạm đúng bằng số đó; nếu lệnh khóa khẩn thành công thì tài khoản kết thúc ở Đã khóa, bị khóa khẩn, và lệnh mở khóa gửi tiếp sau bị từ chối; không vòng nào khóa khẩn thành công mà tài khoản kết thúc ở Đang hoạt động | PASS |
| E16 | TASK-1360. Dữ liệu cũ | Cơ sở dữ liệu ở bản ngay trước migration có năm tài khoản: A bị khóa khẩn, vẫn Đã khóa; B bị khóa khẩn rồi được quản trị viên khác mở; C bị khóa khẩn, được mở, rồi bị khóa bằng tay; D chỉ bị khóa bằng tay; E tự khóa khi nghỉ việc. Chạy migration. Kiểm: e2e trên cơ sở dữ liệu riêng | Chỉ A mang dấu khóa khẩn; thời điểm sửa gần nhất (`updatedAt`) của cả năm không đổi; bảng nhật ký không thêm, không đổi dòng nào; sau đó mở khóa A bị từ chối như R19, mở khóa C và D được | PASS |
| E17 | TASK-1360. Bản backend trước chạy tiếp | Sau migration, chạy các câu lệnh ghi bảng người dùng theo đúng dạng của bản backend trước (không nhắc tới cột mới): thêm tài khoản, khóa bằng tay, mở khóa. Kiểm: e2e trên cơ sở dữ liệu riêng | Cả ba chạy được; tài khoản mới và tài khoản vừa khóa không mang dấu khóa khẩn | PASS |
| E18 | TASK-1360. Dấu sót lại | Tài khoản Đang hoạt động còn mang dấu khóa khẩn (bản backend trước đã mở khóa trong lúc quay lui); QT2 khóa bằng tay rồi mở khóa. Lặp lại với tài khoản thứ hai: hết ngày nghỉ việc hệ thống tự khóa, Nhân sự ghi nhận làm việc lại, QT2 mở khóa. Kiểm: e2e | Trang chi tiết của tài khoản Đang hoạt động không có chữ xám; lần khóa mới ghi lại dấu là không khóa khẩn; cả hai tài khoản có nút Mở khóa và mở được | PASS |
| E19 | TASK-1360. Sau khi quay lui | Có tài khoản bị bản backend trước khóa khẩn (không có dấu) và tài khoản bị khóa bằng tay còn dấu sót; chạy câu lệnh tính lại dấu khóa khẩn ghi ở `docs/operations.md`. Kiểm: e2e | Tài khoản thứ nhất mang dấu và không mở được trên màn hình; tài khoản thứ hai mất dấu và mở được; chạy lần hai không đổi gì thêm | PASS |
| E20 | TASK-1360. M1b, màn hình hẹp | Như H29, ở chiều rộng máy tính bảng và điện thoại. Kiểm: frontend, app thật | Chữ xám hiện ngay trên trang, không nằm trong menu "…"; menu "…" không có mục Mở khóa; chữ tự xuống dòng, không tràn khỏi khung | PASS |
| E21 | TASK-1360. L-004, trang còn trong bộ nhớ đệm | QT2 mở trang chi tiết của QT3 đang bị khóa bằng tay (có nút Mở khóa) rồi sang danh sách; trong vòng một phút QT mở khóa QT3 và GĐ khóa khẩn QT3; QT2 bấm Back. Kiểm: frontend, app thật | Trang chi tiết đọc lại từ máy chủ khi hiện lại: không có nút Mở khóa, có chữ xám M1b | PASS |
| E22 | TASK-1360. Bảng 3.7, các việc vẫn làm được | QT bị khóa khẩn; lần lượt: QT2 đổi email của QT; QT2 gỡ vai trò Quản trị của QT; Nhân sự ghi ngày nghỉ việc của QT và việc 00:00 chạy; Nhân sự ghi nhận làm việc lại. Kiểm: e2e | Bốn việc đều làm được như với mọi tài khoản Đã khóa; sau mỗi việc QT vẫn Đã khóa và vẫn bị khóa khẩn (QT2 vẫn thấy chữ xám, gọi mở khóa vẫn bị từ chối như R19); không có mật khẩu tạm nào được gửi; việc 00:00 không gửi email khóa lần hai | PASS |
| R19 | TASK-1360. QT-10a e, kiểm thêm 5 | QT bị khóa khẩn; QT2 gọi thẳng `POST /users/:id/unlock` với mật khẩu xác nhận đúng. Kiểm: e2e | Từ chối 409 với mã lỗi mới của khóa khẩn; QT vẫn Đã khóa, vẫn bị khóa khẩn, thời điểm khóa, người khóa và mật khẩu không đổi; khóa tạm và số lần sai của QT không bị xóa; không có email mật khẩu tạm, không có thông báo kiểm soát, bảng tin gửi đi không thêm dòng; nhật ký không thêm dòng nào, kể cả dòng Bị từ chối; QT đăng nhập vẫn bị báo tài khoản đã khóa | PASS |
| R20 | TASK-1360. M1a cùng M1b | QT bị khóa khẩn và mọi hồ sơ nhân viên của QT đều Đã nghỉ việc; QT2 mở trang chi tiết rồi gọi thẳng API mở khóa. Kiểm: e2e, frontend | Trang không có nút Mở khóa, hiện chữ xám M1b, không mở được hộp có câu M1a; API từ chối bằng mã lỗi của khóa khẩn; không có gì thay đổi | PASS |
| R21 | TASK-1360. Bảng 3.7, ô cấm | QT bị khóa khẩn; gọi thẳng API cấp lại mật khẩu tạm, khóa bằng tay, khóa khẩn lần nữa, gỡ khóa tạm; chạy lệnh cài đặt gửi lại mật khẩu tạm cho QT. Kiểm: e2e | Cả năm bị từ chối như với mọi tài khoản Đã khóa; QT vẫn Đã khóa và vẫn bị khóa khẩn; không gửi mật khẩu tạm hay tin nào | PASS |
| R22 | TASK-1360. QT-31.3, phiên cũ | QT bị khóa khẩn; TGĐ chỉ có quyền Xem gọi API mở khóa QT; QT dùng phiên mở từ trước khi bị khóa gọi API mở khóa chính mình. Kiểm: e2e | TGĐ bị từ chối vì thiếu quyền, có dòng nhật ký Bị từ chối; phiên của QT đã kết thúc nên bị từ chối 401; QT vẫn Đã khóa | PASS |
| H33 | 4.5 bước 7, Bảng 3.8 | TASK-1358. QC đã được thêm, sửa họ tên, khóa, mở khóa; QT mở trang chi tiết QC ở Mindra, bấm thẻ "Lịch sử thay đổi". Kiểm: e2e, test frontend, app thật | Trang có hai thẻ, thẻ thông tin mở sẵn; thẻ lịch sử là bảng năm cột Thời điểm, Người thao tác, Việc, Trước, Sau; mỗi lần thay đổi một dòng, mới nhất ở trên, dòng dưới cùng là "Thêm người dùng" kèm họ tên và email; thời điểm theo giờ Việt Nam; có dòng đếm số mốc | PASS |
| H34 | 4.5 bước 7, lần sửa | TASK-1358. QT sửa cùng lúc họ tên, số điện thoại, pháp nhân mặc định của QC; sau đó QC tự sửa số điện thoại ở Hồ sơ của tôi. Kiểm: e2e | Lần sửa của QT ra ba dòng cùng thời điểm, mỗi trường một dòng, có giá trị trước và sau; pháp nhân mặc định hiện bằng tên pháp nhân; lần tự sửa ra một dòng, người thao tác là QC | PASS |
| H35 | 4.5 bước 7, đổi email | TASK-1358. QC còn mật khẩu tạm chưa dùng; QT đổi email của QC. Kiểm: e2e | Một dòng đổi email, Trước là email cũ, Sau là email mới; không có dòng riêng cho mật khẩu tạm được cấp lại | PASS |
| H36 | 4.5 bước 7, khóa và mở khóa | TASK-1358. QT khóa QC rồi mở khóa. Kiểm: e2e, app thật | Hai dòng "Khóa tài khoản" và "Mở khóa", người thao tác là QT; lần mở khóa chỉ ra một dòng (không thêm dòng cấp mật khẩu tạm) | PASS |
| H37 | 4.5 bước 7, QT-10a | TASK-1358. GĐ khóa khẩn tài khoản của một quản trị viên. Kiểm: e2e | Một dòng "Khóa khẩn", người thao tác là GĐ; chữ khác với dòng khóa tay | PASS |
| H38 | 4.5 bước 7, gán và gỡ | TASK-1358. QT gán cùng lúc Xem báo cáo và Nhân sự cho QC tại MDR, rồi gỡ Nhân sự. Kiểm: e2e, test frontend | Lần gán ra hai dòng "Gán vai trò", ô Sau ghi tên hiển thị của vai trò kèm tên pháp nhân; lần gỡ ra một dòng "Gỡ vai trò", ô Trước ghi vai trò kèm pháp nhân | PASS |
| H39 | Bảng 3.8, lọc khoảng ngày | TASK-1358. QC có thay đổi ở ba ngày khác nhau; chọn Từ ngày và Đến ngày bao ngày giữa; rồi chỉ Từ ngày; rồi chỉ Đến ngày; rồi xóa cả hai. Kiểm: e2e, test frontend | Hai ô đều trống lúc mở; chọn cả hai thì chỉ còn dòng trong khoảng, tính cả hai ngày đầu mút; một ô thì lọc một phía; xóa cả hai thì hiện lại mọi dòng; số mốc đổi theo | PASS |
| H40 | L-004, mục 6 dòng 19 a | TASK-1358. QT xem thẻ lịch sử của QC, sang thẻ thông tin sửa số điện thoại rồi gán một vai trò, quay lại thẻ lịch sử; sang trang Người dùng rồi bấm Back. Kiểm: test frontend, app thật | Thẻ lịch sử có ngay hai dòng mới mà không tải lại trang; sau Back trang chi tiết đọc lại từ máy chủ, không hiện danh sách cũ | PASS |
| E23 | QT-43, FIN-21 UC-03 A2 | TASK-1358. Hồ sơ nhân viên duy nhất của một người tới ngày nghỉ việc; việc 00:00 tự khóa tài khoản và gỡ vai trò tại pháp nhân đó. Kiểm: e2e | Dòng "Khóa tài khoản" và dòng "Gỡ vai trò" của từng vai trò, người thao tác ghi "Hệ thống" | PASS |
| E24 | QT-47, 4.6 bước 5 | TASK-1358. Mở lịch sử của một tài khoản nạp sẵn bằng lệnh cài đặt; mở lịch sử của người vừa thêm một pháp nhân mới. Kiểm: e2e | Tài khoản nạp sẵn có dòng "Thêm người dùng" và mỗi vai trò nạp sẵn một dòng "Gán vai trò", người thao tác "Hệ thống"; người thêm pháp nhân có dòng "Gán vai trò" Quản trị tại pháp nhân mới do chính họ làm | PASS |
| E25 | FIN-21 UC-03 bước 1, câu hỏi 6 | TASK-1358. QC tự đổi mật khẩu; QT cấp mật khẩu tạm cho QC; QC bị khóa tạm rồi QT gỡ khóa tạm. Kiểm: e2e, unit | Ba dòng "Đổi mật khẩu", "Cấp mật khẩu tạm", "Gỡ khóa tạm", đúng người thao tác, ô Trước và Sau trống | PASS |
| E26 | FIN-21 UC-03 bước 1 | TASK-1358. Với QC: nhập sai mật khẩu tới khi bị khóa tạm; đăng nhập thành công; QT kết thúc mọi phiên của QC; một lần khóa QC bị từ chối vì quy tắc người cuối cùng. Kiểm: e2e | Không việc nào trong bốn việc đó ra dòng; số mốc không đổi | PASS |
| E27 | FIN-21 UC-03 bước 1, 4.9 bước 1 | TASK-1358. QC được gán vai trò ở cả MDR và HL và được sửa họ tên; XB mở lịch sử của QC. Kiểm: e2e | XB thấy lần gán ở MDR và lần sửa họ tên; lần gán ở HL không có trong danh sách và không tính vào số mốc; QT (có quyền Xem ở cả hai) thấy đủ | PASS |
| E28 | QT-10a f | TASK-1358. TGĐ chỉ giữ Tổng giám đốc ở HL, đang làm việc ở HL, mở trang của quản trị viên chỉ giữ Quản trị ở MDR và bấm thẻ lịch sử. Kiểm: e2e | Có thẻ; thấy các dòng thêm, sửa, khóa của tài khoản, kể cả lần tự điền pháp nhân mặc định khi gán vai trò đầu tiên (QT-08 c; trang chi tiết cũng hiện ô này); không thấy lần gán vai trò ở MDR | PASS |
| E29 | QT-24 d | TASK-1358. QC có dòng gán Thủ quỹ tại MDR và dòng đổi pháp nhân mặc định sang MDR; sau đó vai trò Thủ quỹ đổi tên hiển thị và MDR đổi tên viết tắt. Kiểm: e2e | Các dòng cũ hiện tên vai trò và tên pháp nhân theo lúc xem | PASS |
| E30 | Bảng 3.8, giờ Việt Nam | TASK-1358. Một lần sửa lúc 23:59 ngày D và một lần lúc 00:00 ngày D+1 theo giờ Việt Nam; lọc Từ ngày và Đến ngày cùng là D. Kiểm: e2e | Chỉ có dòng 23:59 ngày D; cột Thời điểm ghi đúng giờ Việt Nam | PASS |
| E31 | Bảng 3.8 chia trang 50, câu hỏi 7 | TASK-1358. Một người dùng có 50 dòng lịch sử, rồi 51 dòng. Kiểm: e2e, test frontend | 50 dòng: một trang, không có thanh chia trang; 51 dòng: trang đầu 50 dòng, tổng 51, sang được trang 2 có 1 dòng cũ nhất; đổi khoảng ngày thì về trang 1 | BYPASS (chủ dự án chốt 2026-12-25: 20 mốc và nút "Xem thêm" thay cho 50 dòng một trang; kiểm ở E39, E40) |
| E32 | QT-34 e | TASK-1358. QT mở Sửa người dùng của QC rồi bấm Lưu mà không đổi trường nào. Kiểm: unit, e2e | Lịch sử không thêm dòng nào, số mốc không đổi | PASS |
| E33 | FIN-21 UC-03 E1 | TASK-1358. Lọc một khoảng ngày mà QC không có thay đổi nào. Kiểm: test frontend, app thật | Bảng không có dòng, hiện "Không có thay đổi nào trong khoảng ngày đã chọn"; hai ô ngày giữ giá trị | PASS |
| E34 | Bảng 3.8, FIN-21 UC-03 E2 | TASK-1358. Tài khoản không có dòng nhật ký nào (dựng thẳng trong database), chưa lọc. Kiểm: test frontend | Hiện "Chưa có thay đổi nào" | PASS |
| E35 | Chữ hiện ra | TASK-1358. Đổi sang tiếng Anh, mở thẻ lịch sử có đủ các loại dòng. Kiểm: test frontend, `i18n:check` | Tên thẻ, tiêu đề cột, chữ của cột Việc, "Hệ thống", hai câu trống, nhãn hai ô ngày và tên vai trò còn giữ tên gốc đều có bản tiếng Anh, không lộ khóa i18n | PASS |
| E36 | Màn hình hẹp | TASK-1358. Mở thẻ lịch sử ở cửa sổ 768 và 390. Kiểm: app thật | Bảng cuộn ngang trong khung của nó, trang không tràn ngang; hai ô ngày xuống dòng gọn | PASS |
| E37 | FIN-21 quy-tac, "Giá trị trước và giá trị sau"; QT-24 d | TASK-1358. QC được gán Nhân sự tại MDR; vai trò Nhân sự đổi tên hiển thị thành "Hành chính nhân sự"; vai trò Người lập phiếu của QC giữ tên gốc. Kiểm: unit, e2e, test frontend | Dòng gán ghi "Hành chính nhân sự (Nhân sự) tại Mindra"; vai trò giữ tên gốc thì không có phần trong ngoặc; dòng gỡ cũng theo cách này | PASS |
| E38 | QT-43 | TASK-1358. Một người có hồ sơ ở hai pháp nhân, tới ngày nghỉ việc ở một pháp nhân; việc 00:00 không khóa tài khoản, chỉ gỡ vai trò tại pháp nhân đã nghỉ. Kiểm: e2e | Mỗi vai trò bị gỡ một dòng "Gỡ vai trò" kèm pháp nhân, người thao tác ghi "Hệ thống"; không có dòng "Khóa tài khoản" | PASS |
| E39 | FIN-21 UC-03 A1, câu 7 | TASK-1358. Ba người dùng có 20, 21 và 41 mốc; mở thẻ lịch sử, bấm "Xem thêm" tới hết; rồi đổi khoảng ngày. Kiểm: e2e, test frontend | 20 mốc: không có nút; 21 mốc: hiện 20 mốc mới nhất, bấm một lần thêm 1 mốc cũ nhất ở dưới rồi nút ẩn; 41 mốc: 20, 40, 41, nút ẩn sau lần hai; tổng số mốc luôn là 20, 21, 41; đổi khoảng ngày thì về 20 mốc đầu | PASS |
| E40 | FIN-21 UC-03 A1, câu 7 | TASK-1358. QC có 21 mốc, QT mở thẻ lịch sử; người khác sửa QC; QT bấm "Xem thêm"; mở lại thẻ. Làm lại với API trả lỗi ở lần "Xem thêm". Kiểm: e2e, test frontend | "Xem thêm" ra đúng mốc cũ nhất, không mốc nào lặp hay sót, tổng vẫn 21; mở lại thẻ thì có mốc mới, tổng 22; lần "Xem thêm" lỗi thì 20 mốc đã hiện còn nguyên, có câu báo và nút tải lại | PASS |
| R23 | QT-33, MSG-CHUNG-01 | TASK-1358. Người không có quyền Xem FIN-01 tại pháp nhân đang làm việc gọi `GET /users/:id/history`; mở thẳng trang chi tiết. Kiểm: e2e | 403, không trả dòng nào, có một dòng nhật ký Bị từ chối; màn hình không có thẻ lịch sử | PASS |
| R24 | QT-10a, 4.5 bước 7 | TASK-1358. TGĐ HL đang làm việc ở MDR, nơi chỉ giữ Người lập phiếu (không có ô Xem FIN-01), mở trang của một quản trị viên. Kiểm: e2e, test frontend | Trang mở ở dạng chỉ xem, có nút Khóa khẩn, không có thẻ "Lịch sử thay đổi"; gọi thẳng API lịch sử thì 403 | PASS |
| R25 | Bảng 3.8 phạm vi người dùng | TASK-1358. XB gọi lịch sử của một người chỉ có vai trò ở pháp nhân mà XB không có quyền Xem. Kiểm: e2e | 403 như khi mở trang chi tiết của người đó (404 trước TASK-1552); không trả dòng nào | PASS |
| R26 | QT-33 d, L-001 | TASK-1358. Vai trò Kế toán đang có ô Xem FIN-01; một người giữ Kế toán đang mở thẻ lịch sử; quản trị viên tại HL tắt ô đó; người kia đổi khoảng ngày bằng phiên đang mở, rồi gọi API bằng một phiên mới. Kiểm: e2e | Cả hai yêu cầu bị từ chối 403, không cần đăng nhập lại; màn hình báo không có quyền, không còn dòng cũ | PASS |
| R27 | Phân vùng id | TASK-1358. Gọi `GET /users/<uuid không có>/history` và `/users/abc/history`. Kiểm: e2e | 404 và 400 | PASS |
| R28 | Phân vùng tham số | TASK-1358. Gọi API với `from=05/01/2027`; `to=2027-02-30`; `limit=51`; `page=0`, mỗi lần sai một tham số. Kiểm: e2e | Mỗi lần 400, không trả dữ liệu | PASS |
| R29 | Bảng 3.8, FIN-21 UC-03 bước 2, khoảng ngày ngược | TASK-1358, sửa ở TASK-1459. Lịch sử có đủ mốc; nhập Đến ngày 23/12/2026 (danh sách lọc theo một ô, không còn mốc nào), rồi Từ ngày 28/12/2026; sau đó sửa Từ ngày bằng Đến ngày. Kiểm: test frontend, app thật | Hiện "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại"; bỏ lọc theo ngày, hiện đủ mọi mốc, hai ô giữ ngày đã nhập; khoảng đúng lại thì câu báo mất và lọc theo khoảng đó | PASS |
| R30 | FIN-21 UC-03 bước 2, MSG-CHUNG-16 | TASK-1358. Gõ 31/31/2027 vào ô Từ ngày rồi bấm Enter. Kiểm: test frontend | Hiện câu MSG-CHUNG-16 cho ô đó; không lọc, danh sách giữ như trước | PASS |
| R31 | QT-34 f, FIN-21 UC-03 quy tắc luôn đúng | TASK-1358. Một tài khoản đã qua: thêm, cấp mật khẩu tạm, mở khóa, đổi mật khẩu, khóa tạm, gỡ khóa tạm; đọc toàn bộ trả lời của API lịch sử. Kiểm: e2e | Không trường nào chứa mật khẩu, mã băm, hạn mật khẩu tạm, địa chỉ IP, thiết bị, mã truy vết; mỗi dòng chỉ có các trường của dòng lịch sử | PASS |
| R32 | 4.1 bước 6a, L-004 | TASK-1358. Phiên của người xem bị kết thúc ở máy chủ khi đang ở thẻ thông tin; bấm thẻ "Lịch sử thay đổi"; đăng nhập lại rồi bấm Back. Kiểm: test frontend, app thật | Về màn hình đăng nhập với câu 6a; Back không hiện lại dòng lịch sử cũ | PASS |
| R33 | Mục 6 dòng 17, MSG-CHUNG-35 | TASK-1358. API lịch sử trả 500; rồi mất mạng lúc tải. Kiểm: test frontend | Thẻ hiện khung lỗi có nút tải lại, không hiện câu trống; thẻ thông tin vẫn dùng được | PASS |
| H41 | TASK-1360. QT-10a f, Bảng 3.8 | TGĐ-M đăng nhập, bấm "Hệ thống" trên menu, bấm ô Người dùng; rồi mở thẳng `/system/users`. Kiểm: e2e, test frontend, app thật | Menu có mục Hệ thống; trang Hệ thống chỉ có ô Người dùng; thanh tab không có tab nào của FIN-01 ngoài Người dùng. Danh sách có A1, QT, A3 (nhãn Đã khóa), xếp theo họ tên A đến Z, đủ sáu cột của Bảng 3.8 (phòng ban, vai trò là của tài khoản đó tại Mindra, trống nếu không có); không có N, QC, không có chính TGĐ-M; tổng số bản ghi bằng số tài khoản quản trị. Không có nút Thêm người dùng, không có nhãn "tại pháp nhân". Nhật ký không thêm dòng Bị từ chối nào | PASS |
| H42 | TASK-1360. UC 4.5 luồng khóa khẩn bước 1, 2 | Từ danh sách của H41, TGĐ-M bấm dòng A1, bấm Khóa khẩn, nhập lại mật khẩu; rồi bấm liên kết "Người dùng" ở đầu trang chi tiết. Kiểm: test frontend, app thật | Trang chi tiết mở ở dạng chỉ xem, chỉ có nút Khóa khẩn, không có thẻ Lịch sử thay đổi (như R24); khóa xong nhãn Đã khóa; liên kết đưa về danh sách hẹp, A1 vẫn có trong danh sách với nhãn Đã khóa | PASS |
| H43 | TASK-1360. Bảng 3.8, tìm và lọc trạng thái | TGĐ-M gõ một phần họ tên không dấu của A1; rồi một phần email của QT; rồi lọc trạng thái Đã khóa; rồi gõ đúng họ tên của QC. Kiểm: e2e, test frontend | Hai lần tìm đầu ra đúng A1, QT; lọc Đã khóa chỉ còn A3; tìm QC thì hiện "Không tìm thấy kết quả phù hợp" (TASK-1570), tổng số 0 | PASS |
| H44 | TASK-1360. Bảng 3.8, lọc phòng ban và vai trò; story câu 8 | QT là trưởng Bộ phận Phát triển của Mindra và giữ Quản trị, Quản lý, Người lập phiếu ở Mindra (dữ liệu cài đặt), được gán thêm Xem báo cáo ở Mindra; A1 không có gì ở Mindra; Mindra còn các phòng ban khác. TGĐ-M mở hai ô lọc, chọn Bộ phận Phát triển, rồi chọn vai trò Xem báo cáo; gọi thẳng `GET /users/filters`. Kiểm: e2e, test frontend | Ô phòng ban chỉ có "Tất cả" và Bộ phận Phát triển; ô vai trò chỉ có "Tất cả" và các vai trò tài khoản quản trị đang giữ ở Mindra (ở dữ liệu này: Quản trị, Quản lý, Người lập phiếu, Xem báo cáo); hai lựa chọn trên thu danh sách về đúng QT. Trả lời của API không có phòng ban nào khác của Mindra và không có vai trò nào khác | PASS |
| H45 | TASK-1360. Người có ô Xem giữ nguyên | TGĐ Hoàn Long làm việc ở Hoàn Long (có ô Xem); QT làm việc ở Mindra; mỗi người mở danh sách và hai ô lọc. Kiểm: e2e (test H19 thứ nhất, H01 đến H03 giữ nguyên), test frontend | Như H19, H01 đến H03: TGĐ thấy người của Hoàn Long, tài khoản chưa có vai trò và thêm quản trị viên của pháp nhân khác; QT thấy như trước; ô lọc có mọi phòng ban của pháp nhân đang làm việc và chín vai trò; có nhãn "tại pháp nhân"; QT có nút Thêm người dùng | PASS |
| H46 | TASK-1360. QT-10a f, QT-34 h | TGĐ-M mở trang chi tiết của A1. Kiểm: e2e, test frontend, app thật | Trang hiện thẻ Thông tin và chỉ có nút Khóa khẩn; không có khối "Vai trò theo pháp nhân", không có thẻ Lịch sử thay đổi, không có câu báo lỗi; màn hình không gửi yêu cầu nào cần ô Xem FIN-01 và nhật ký không thêm dòng Bị từ chối nào. Gọi thẳng `GET /users/:id/company-roles` vẫn 403 | PASS |
| H61 | TASK-1421. 4.4 thêm, bước 5, 6 (đặc tả v0.5.0) | QT thêm người dùng, bấm Lưu, rồi bấm Gán vai trò ở hộp kết quả. Kiểm: test frontend, app thật | Biểu mẫu đóng, hiện hộp "Đã thêm tài khoản <họ tên>. Mật khẩu tạm đã gửi tới <email>, hạn dùng đến <giờ ngày>" với hai nút Đóng và Gán vai trò; bấm Gán vai trò thì mở trang của người mới tại phần "Vai trò theo pháp nhân" | PASS |
| H62 | TASK-1421. 4.4 thêm, bước 6 | Như H61, bấm Đóng ở hộp kết quả; làm lại và bấm Esc. Kiểm: test frontend, app thật | Về danh sách người dùng, không hỏi rời đi, danh sách có người mới; bấm Thêm người dùng lần nữa thì biểu mẫu trống | PASS |
| H51 | TASK-1424. Mục 6 dòng 19 f, g (MSG-CHUNG-37) | QT ở Hồ sơ của tôi, mở trang chi tiết một người dùng, Sửa, đổi Số điện thoại, bấm Back; chọn Ở lại; bấm Back lần nữa, chọn Vẫn rời đi. Kiểm: test frontend, app thật | Mỗi lần Back hiện "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?" với nút Ở lại, Vẫn rời đi. Ở lại: biểu mẫu còn mở, số đã gõ còn nguyên, địa chỉ không đổi. Vẫn rời đi: sang trang trước | PASS, `artifacts/H51-buoc-1-back.png` |
| H52 | TASK-1424. Mục 6 dòng 19 f, g (MSG-CHUNG-37) | Như H51 với nút Forward. Kiểm: test frontend, app thật | Như H51; Vẫn rời đi thì sang trang sau | PASS, `artifacts/H52-buoc-1-forward.png` |
| H53 | TASK-1424. Mục 6 dòng 19 f, g (MSG-CHUNG-37) | Biểu mẫu sửa có dữ liệu chưa lưu, bấm F5; rồi Hủy, Vẫn rời đi, bấm F5. Kiểm: test frontend, app thật | Lần đầu hiện hộp cảnh báo của trình duyệt; lần sau tải lại ngay | PASS |
| H54 | TASK-1424. Mục 6 dòng 19 f, g (MSG-CHUNG-37) | Thêm người dùng: chưa gõ gì bấm Hủy; mở lại, gõ email, bấm Hủy, chọn Ở lại; bấm Esc, chọn Vẫn rời đi. Kiểm: test frontend, app thật | Chưa gõ gì thì đóng ngay. Đã gõ thì Hủy và Esc đều hỏi như H51; Ở lại giữ email đã gõ; Vẫn rời đi đóng biểu mẫu | PASS, `artifacts/H54-buoc-1-esc.png` |
| H55 | TASK-1424. Mục 6 dòng 19 f, g (MSG-CHUNG-37) | Thêm người dùng hợp lệ, bấm Lưu. Kiểm: test frontend, app thật | Hiện hộp kết quả (H61), không hỏi rời đi | PASS |
| H56 | TASK-1424. Mục 6 dòng 17, 19 g | Sửa người dùng, Lưu khi máy chủ trả lời chậm, bấm Hủy, Vẫn rời đi, mở lại Sửa và gõ tiếp; lúc đó lần lưu đầu mới xong. Kiểm: test frontend | Câu đã lưu hiện ở trang chi tiết; biểu mẫu mở sau không bị đóng | PASS |
| H57 | TASK-1424. Mục 6 dòng 7 | Mở Sửa người dùng; trong lúc gõ, tài khoản được đọc lại vì đã có bản lưu mới hơn (của người khác, hoặc của lần lưu chậm ở H56); bấm Lưu. Kiểm: test frontend | Yêu cầu lưu mang phiên bản của lúc mở biểu mẫu, nên máy chủ từ chối như E03, không ghi đè bản mới | PASS |
| H63 | TASK-1419. FIN-01 QT-21 l, Bảng 4.4 dòng 2 (đặc tả v0.5.0) | QT đổi họ tên của người có hồ sơ nối tài khoản ở hai pháp nhân, một hồ sơ đã nghỉ việc; người đó là trưởng phòng. Kiểm: e2e, test frontend | Mọi hồ sơ đang nối, Trưởng phòng và ô chọn người hiện họ tên mới mà không phải tải lại trang; hồ sơ của người khác không đổi; mỗi hồ sơ có một dòng Lịch sử thay đổi | PASS |
| H64 | TASK-1419. FIN-01 QT-21 l, Bảng 4.4 dòng 2 (đặc tả v0.5.0) | Ghi sổ một bút toán, đổi tên, ghi bút toán thứ hai, đổi tên lần nữa, ghi bút toán thứ ba; có một bút toán nháp. Kiểm: e2e | Trang bút toán và dữ liệu máy chủ trả về cho sổ chi tiết: mỗi bút toán giữ họ tên lúc ghi sổ (màn hình Sổ chi tiết không có cột Nhân viên). Bút toán nháp hiện họ tên hiện tại, ghi sổ xong thì giữ họ tên lúc đó | PASS |
| H65 | TASK-1419 | Hồ sơ đã lệch họ tên từ trước; chạy thử rồi chạy ghi lệnh cập nhật dữ liệu, bước `linked-employee-names`. Kiểm: e2e | Chạy thử chỉ liệt kê; chạy ghi thì hồ sơ lấy họ tên của tài khoản, có dòng nhật ký ghi người chạy; chứng từ đã ghi giữ họ tên cũ; chạy lại không đổi gì | PASS |
| E51 | TASK-1419 | Sửa bút toán đã ghi sau khi đổi tên: giữ nhân viên cũ, đổi sang người khác, rồi đổi lại. Kiểm: e2e | Giữ nhân viên thì giữ họ tên lúc ghi; nhân viên vừa đặt vào thì lấy họ tên lúc sửa; bản cũ trong lịch sử bút toán giữ họ tên của nó | PASS |
| E52 | TASK-1419 | Đảo bút toán sau khi đổi tên. Kiểm: e2e | Bút toán đảo mang họ tên lúc ghi nó; bút toán gốc không đổi | PASS |
| E53 | TASK-1419 | Bút toán ghi trước khi nâng cấp, có cái đã sửa sau lần đổi tên cuối. Kiểm: e2e, chạy câu lệnh của migration | Hiện họ tên lúc ghi lần đầu; chạy lại không đổi dòng nào | PASS |
| E54 | TASK-1419 | Nhân sự nối hồ sơ với tài khoản đúng lúc QT đổi tên tài khoản đó, cả hai thứ tự. Kiểm: e2e | Hai việc đều xong, hồ sơ mang họ tên mới | PASS |
| E55 | TASK-1419 | Lưu mà không đổi họ tên; lưu bị từ chối vì người khác đã sửa. Kiểm: e2e | Hồ sơ không đổi, không có dòng nhật ký của hồ sơ | PASS |
| E56 | TASK-1419 | Bảng lương nhập từ tệp: ghi sổ, đổi tên, rồi hủy. Kiểm: e2e | Danh sách, bút toán và bản lưu khi hủy giữ họ tên lúc ghi; bản nháp của lần nhập sau hiện họ tên hiện tại | PASS |
| E57 | TASK-1419, FIN-21 (nhật ký giữ 10 năm) | Xóa nhật ký hết hạn lưu khi có bút toán đang dựa vào dòng đổi tên. Kiểm: e2e | Việc xóa chạy được, không bút toán nào bị sửa, bút toán vẫn mở được | PASS |
| E58 | TASK-1419 | Việc nền 00:00 gỡ vai trò của người vừa nghỉ ở một pháp nhân đúng lúc QT đổi tên người đó. Kiểm: e2e | Việc nền chờ đổi tên xong rồi làm tiếp, không bên nào báo lỗi | PASS |
| E59 | TASK-1419 | Bút toán ghi trước khi nâng cấp, lần sửa sau đổi sang nhân viên khác, người đó đổi tên nhiều lần. Kiểm: e2e, chạy câu lệnh của migration | Hiện họ tên lúc người đó được đặt vào bút toán; giá trị còn sót của nhân viên cũ được sửa; chạy lại không đổi dòng nào | PASS |
| E60 | TASK-1419. FIN-01 QT-21 l | Nhân sự mở biểu mẫu sửa hồ sơ, QT đổi họ tên tài khoản, Nhân sự bấm Lưu. Kiểm: e2e | Bị từ chối vì hồ sơ đã đổi (409); hồ sơ giữ họ tên mới, không ô nào bị ghi đè | PASS |
| E61 | TASK-1419 | Đổi thành họ tên 200 ký tự có mã HTML, dấu nháy, `%`, `_`; ghi bút toán; đổi tên lần nữa. Kiểm: e2e | Hồ sơ và bút toán giữ nguyên từng ký tự đã gõ | PASS |
| E89 | Bảng 3.8 | TASK-1459. Như R29 theo thứ tự ngược lại: nhập Từ ngày trước, Đến ngày sau. Kiểm: test frontend | Như R29 | PASS |
| E90 | FIN-21 UC-03 bước 2, MSG-CHUNG-16 | TASK-1459. Danh sách đang lọc theo Từ ngày 05/01/2027; sửa ô đó thành 31/06/2027 rồi bấm Enter. Kiểm: test frontend | Câu MSG-CHUNG-16 dưới ô; danh sách giữ kết quả đang có, không gọi lại API | PASS |
| E41 | TASK-1360. Ô Xem đổi giữa phiên (L-001) | TGĐ-M đang mở danh sách hẹp; quản trị viên tại Hoàn Long bật ô Xem FIN-01 cho vai trò Người lập phiếu; TGĐ-M đọc lại danh sách bằng phiên đang mở; ô đó bị tắt lại; TGĐ-M đọc lại lần nữa. Kiểm: e2e | Lần đọc sau khi bật trả danh sách đầy đủ của Mindra (có QC, N); lần đọc sau khi tắt trả lại danh sách hẹp, không 403; không lần nào có dòng Bị từ chối | PASS |
| E42 | TASK-1360. QT-10a f "từ bất kỳ pháp nhân đang làm việc nào" | Tổng giám đốc Hoàn Long giữ thêm Người lập phiếu ở công ty X đang ngừng hoạt động và đang làm việc ở X; mở danh sách, mở trang của A1. Kiểm: e2e | Danh sách hẹp hiện như H41; trang chi tiết của A1 mở được và có nút Khóa khẩn | PASS |
| E43 | TASK-1360. Bảng 3.8 chia trang 50 dòng | Có đúng 50 tài khoản quản trị, rồi 51; ngoài ra có hơn 50 người dùng thường. TGĐ-M mở danh sách, sang trang 2. Kiểm: e2e | 50: một trang, tổng 50; 51: trang đầu 50 dòng, tổng 51, trang 2 có 1 dòng; tổng số và số trang không tính người dùng thường | PASS |
| E44 | TASK-1360. L-004, Back sau Khóa khẩn | TGĐ-M khóa khẩn A1 ở trang chi tiết rồi bấm Back của trình duyệt về danh sách. Kiểm: test frontend, app thật | Danh sách đọc lại từ máy chủ: A1 mang nhãn Đã khóa, không hiện trạng thái cũ | PASS |
| E45 | TASK-1360. UC 4.3, chuyển pháp nhân làm việc | TGĐ-M đang ở danh sách hẹp chuyển pháp nhân làm việc sang Hoàn Long (có ô Xem), mở lại Người dùng; rồi chuyển về Mindra. Kiểm: test frontend, app thật | Ở Hoàn Long: danh sách đầy đủ như H45, có nhãn "tại pháp nhân", trang Hệ thống có đủ các ô theo quyền; về Mindra: lại là danh sách hẹp, trang Hệ thống chỉ còn ô Người dùng; không có dòng của pháp nhân trước còn sót trên màn hình | PASS |
| E46 | TASK-1360. Lệch bản khi deploy | Màn hình bản mới nhận phiên của máy chủ bản trước (không có trường Tổng giám đốc đang hoạt động) cho TGĐ-M; màn hình bản trước nhận phiên của máy chủ bản mới. Kiểm: test frontend của schema phiên, e2e của `GET /auth/me` | Lần đầu: phiên đọc được, trường thiếu coi như "không"; TGĐ-M không có mục Hệ thống, mở thẳng `/system/users` thì về Trang chủ như trước khi sửa; không lỗi. Lần sau: trường thừa bị bỏ qua, màn hình chạy như trước | PASS |
| E47 | TASK-1360. Mục 6 dòng 14, 17 (MSG-CHUNG-33, MSG-CHUNG-35); L-012, L-014 | QT mở danh sách Người dùng, lần đọc tùy chọn bộ lọc (`GET /users/filters`) lần lượt: chậm; trả 500; mất kết nối; trình duyệt ngoại tuyến; trả 403. Sau mỗi lỗi bấm nút đọc lại. Lặp lại với địa chỉ đang có `departmentId`, `role`. Kiểm: test frontend, app thật | Chưa có tùy chọn (đang đọc hoặc đọc lỗi): ô Phòng ban, Vai trò chỉ khóa khi địa chỉ không mang giá trị lọc của ô đó; ô vừa được bỏ lọc vẫn mở và giữ focus. Màn hình hẹp dưới 48rem ẩn hai ô này thì câu báo của chúng cũng ẩn. Lỗi 500: "Hệ thống gặp lỗi, mã tra cứu ..." kèm nút "Thử lại". Mất kết nối, ngoại tuyến: "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" kèm nút "Tải lại". Câu báo giữ nguyên trong lúc đọc lại, kể cả khi vừa có mạng lại, đọc được thì mất và hai ô có đủ tùy chọn. Đã có tùy chọn mà đọc lại bị lỗi: giữ tùy chọn và vẫn báo. Danh sách cũng mất kết nối: chỉ một câu, một nút "Tải lại", bấm thì đọc lại cả hai. Danh sách, ô tìm, lọc trạng thái vẫn dùng được. Địa chỉ có `departmentId`, `role` chưa có tên: ô hiện "Đang tải…" rồi "—", không hiện "Tất cả", và chọn "Tất cả" thì bỏ được bộ lọc. 403: không thêm câu nào, về Trang chủ như R35 | PASS |
| E48 | TASK-1360. Mục 6 dòng 14, 17 (MSG-CHUNG-33, MSG-CHUNG-35) | QT mở danh sách Người dùng: danh sách mất kết nối đúng lúc lần đọc tùy chọn bộ lọc trả 500. Kiểm: test frontend, app thật | Hai câu, mỗi câu đúng lý do của phần mình: thanh lọc hiện câu lỗi máy chủ kèm "Thử lại"; danh sách hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" kèm "Tải lại", không hiện câu lỗi chung | PASS |
| E50 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Cấp lại, Mở khóa, Khóa khẩn: xác nhận chậm, đóng, mở lại cùng hộp, gõ mật khẩu, lần đầu trả lời. Kiểm: test frontend (`fin01-late-saves.test.tsx`, `use-password-confirmation.test.tsx`) | Hộp sau và mật khẩu còn; trang báo kết quả lần đầu | PASS |
| E62 | Mục 6 dòng 19 g; rà soát đủ trường hợp 29/12/2026 | Thêm người dùng, Lưu chậm: rời sang trang khác rồi có trả lời; Back đang hỏi thì có trả lời. Kiểm: test frontend (`fin01-coverage.test.tsx`) | Địa chỉ không đổi, hộp kết quả không hiện ở trang khác; lần hai tới trang của Back; đúng một lệnh ghi | PASS |
| R34 | TASK-1360. QT-33, QT-34 h, US-16 | QC (không có ô Xem, không giữ Tổng giám đốc) gọi `GET /users`, `GET /users/filters`; mở thẳng `/system/users`. Kiểm: e2e (test R15 giữ nguyên), test frontend | Hai lời gọi đúng dạng đều 403, mỗi lời một dòng Bị từ chối; tham số sai (ví dụ `limit=51`) trả 400, không có dòng nào; màn hình về Trang chủ kèm hộp không có quyền, đúng một dòng Bị từ chối; menu không có mục Hệ thống | PASS |
| R35 | TASK-1360. QT-10a a, L-001, mất vai trò giữa phiên | TGĐ-M đang mở danh sách hẹp; vai trò Tổng giám đốc của người này bị xóa thẳng trong database (phiên còn mở); gọi `GET /users`, `GET /users/filters` bằng phiên đang mở, rồi bằng một phiên mới; trên màn hình đổi ô tìm. Kiểm: e2e, test frontend | Cả bốn lời gọi 403, không trả dòng nào, mỗi lời một dòng Bị từ chối; màn hình về Trang chủ kèm hộp không có quyền, không còn dòng cũ, cổng của trang không ghi thêm dòng nào; lần điều hướng kế tiếp menu không còn mục Hệ thống | PASS |
| R36 | TASK-1360. QT-10 b, đang hoạt động | Tổng giám đốc không có ô Xem mà mọi hồ sơ nhân viên đều Đã nghỉ việc, tài khoản còn mở, gọi danh sách; Tổng giám đốc vừa bị khóa gọi danh sách bằng phiên mở từ trước. Kiểm: e2e | Người đã nghỉ việc: bị từ chối như mọi yêu cầu ngoài Hồ sơ của tôi (`RESIGNED_PROFILE_ONLY`), màn hình chỉ có Hồ sơ của tôi; người bị khóa: 401 vì phiên đã kết thúc. Không lời gọi nào trả dòng | PASS |
| R37 | TASK-1360. Phiên không có pháp nhân làm việc; story câu 9 | Phiên của một Tổng giám đốc đang hoạt động được đặt không có pháp nhân làm việc thẳng trong database; gọi `GET /users`, `GET /users/filters`. Kiểm: e2e | Cả hai 403, không trả dòng nào, có dòng Bị từ chối; màn hình của phiên như vậy chỉ có Hồ sơ của tôi (UC 4.1 bước 5b) | PASS |
| R38 | TASK-1360. Không mở thêm gì ngoài QT-10a f | TGĐ-M gọi thẳng: thêm, sửa, cấp mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm trên A1; `GET /users/:id/history` của A1; `GET /users/:id` của QC và của N; danh sách pháp nhân, vai trò, phiên đăng nhập, rà soát quyền; mở thẳng các trang đó. Kiểm: e2e, test frontend | Mọi lời gọi 403 kèm dòng Bị từ chối, không có gì thay đổi; các trang đưa về Trang chủ kèm hộp không có quyền | PASS |
| R39 | TASK-1360. Không dò được ngoài tài khoản quản trị | TGĐ-M gọi `GET /users` với `q` là đúng email của QC, của N, của một địa chỉ không có tài khoản; với `departmentId` của Bộ phận QC (QC là trưởng phòng, không quản trị viên nào thuộc phòng này); với `role` là Nhân sự (NS giữ, không quản trị viên nào giữ ở Mindra). Kiểm: e2e | Mọi lời gọi trả không dòng nào và tổng số 0, giống hệt nhau giữa "có tài khoản nhưng không là quản trị" và "không có tài khoản" | PASS |
| R40 | TASK-1360. Mục 6 dòng 17, L-012 | Ở danh sách hẹp, API danh sách trả 500; rồi mất mạng lúc tải. Kiểm: test frontend | Hiện khung lỗi có nút tải lại, không hiện câu trống; không bị đưa về Trang chủ, không có hộp không có quyền; tải lại được thì danh sách hẹp hiện lại | PASS |
| H59 | TASK-1409. 4.5 khóa, bước 3; QT-02 e (đặc tả v0.5.0) | Tài khoản không nối hồ sơ nhân viên ở pháp nhân nào, giữ vai trò Xem báo cáo ở Hoàn Long; QT đang làm việc ở Mindra bấm Khóa tài khoản. Kiểm: e2e, test frontend | Hộp xác nhận nêu số phiên và có thêm câu nhắc "Tài khoản này còn vai trò Xem báo cáo. Hãy gỡ ở màn hình Gán vai trò nếu người này đã xong việc"; vẫn khóa được, vai trò giữ nguyên | PASS |
| H60 | TASK-1409. QT-02 e | Người giữ vai trò Xem báo cáo có hồ sơ nhân viên (kể cả đã nghỉ việc, ở pháp nhân khác); người không có hồ sơ và không giữ vai trò Xem báo cáo. Kiểm: e2e, test frontend | Hộp xác nhận không có câu nhắc | PASS |
| H58 | TASK-1412. 4.4 xem, bước 1; Bảng 3.8 (đặc tả v0.5.0) | QT mở danh sách; có người chưa đăng nhập lần nào, có người chưa đăng nhập và có mật khẩu tạm hạn 16:47 24/12/2026, có người đã từng đăng nhập nhưng vừa được cấp lại mật khẩu tạm. Kiểm: e2e, test frontend | Cột Lần đăng nhập gần nhất: người thứ nhất hiện "Chưa có"; người thứ hai hiện "Chưa có" kèm "Mật khẩu tạm hết hạn lúc 16:47 24/12/2026"; người thứ ba hiện lần đăng nhập kèm dòng hạn đó | PASS |
| E49 | TASK-1412. Bảng 3.7 | Mật khẩu tạm đã quá hạn mà chưa dùng; tài khoản Đã khóa còn mật khẩu tạm chưa dùng; tài khoản đã đổi mật khẩu tạm. Kiểm: unit test, e2e | Quá hạn: vẫn hiện dòng hạn để quản trị viên biết mà cấp lại. Đã khóa: không hiện, vì mở khóa sẽ gửi mật khẩu tạm mới. Đã đổi mật khẩu: không hiện | PASS |
| R51 | TASK-1420. Mục 6 dòng 17 (MSG-CHUNG-34) | QT thêm người dùng, rồi sửa người dùng: nhập dữ liệu, ngắt mạng, bấm Lưu. Kiểm: test frontend, app thật (phần thêm) | Hiện "Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại"; dữ liệu đã nhập còn nguyên. Máy chủ trả lời quá lâu thì vẫn hiện câu riêng, vì việc có thể đã lưu | PASS, `artifacts/R51-buoc-1-mat-ket-noi.png` |
| R52 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Danh sách người dùng đọc lại lỗi. Kiểm: test frontend (`fin02-reads.test.tsx`) | Còn, có khung báo | PASS |
| R53 | Mục 6 dòng 17, 19 c; giữ dữ liệu đang nhập 29/12/2026 | Lịch sử người dùng đọc lại lỗi 500, mất mạng, 403. Kiểm: test frontend (`fin02-reads.test.tsx`) | 500, mất mạng: dòng còn, câu lỗi dưới bảng. 403: lấy đi | PASS |

## Ghi chú của phần TASK-1360, danh sách cho Tổng giám đốc không có ô Xem (2026-12-28)

- Nguyên nhân: sai sót khi code. QT-10a f và dòng "Người dùng (4.4)" của Bảng 3.8 đã có từ bản chép `f9768d61` (2026-12-09), trước khi màn hình được code (`5784f256`, 2026-12-10), và không đổi ở bản BA `250bcb0`.
- H19 không BYPASS: case tả Tổng giám đốc làm việc ở nơi có ô Xem, vẫn đúng (nay kiểm lại ở H45). Vế "trang chi tiết mở được ở dạng chỉ xem, chỉ có nút Khóa khẩn" cũng còn đúng cho người không có ô Xem (H42, R24).
- Test hiện có phải đổi: `finny_be/test/users.e2e-spec.ts`, test `H19 lets an active director open an administrator without the View cell, and nothing else (QT-10a)`. Giữ ba khẳng định về trang chi tiết (mở được quản trị viên với `canEmergencyLock`, người thường bị `PERMISSION_DENIED`, mã lạ bị 403). Bỏ hai khẳng định `GET /users` trả `PERMISSION_DENIED` và `GET /users/filters` trả 403, thay bằng kết quả của H41 và H44; đổi tên test theo H41. Test `R15` và test `H19` thứ nhất giữ nguyên.
- R35, R37 dựng trạng thái thẳng trong database: gỡ vai trò qua màn hình thì mọi phiên của người đó kết thúc (QT-07 c), và người đang giữ vai trò Tổng giám đốc luôn có pháp nhân làm việc khi đăng nhập. Hai case kiểm việc máy chủ mặc định từ chối, không dựa vào hai điều đó.
- H44 và R37 theo phương án không nới quyền đã chọn cho câu 8, 9 của story, đã báo chủ dự án qua session điều phối ngày 2026-12-28; chủ dự án chọn khác thì sửa hai case này cùng code.

## Ghi chú của phần TASK-1358

- Đã chạy 2026-12-25: 36 PASS (HAPPY 8, EDGE 17, ERROR 11), 1 BYPASS (E31). Không case nào có trước TASK-1358 bị đánh BYPASS: phần lịch sử là phần thêm mới.
- E25, E39, E40 theo câu 6, 7 của story: chủ dự án chốt 2026-12-25, theo đề xuất.
- R32: test frontend phủ phần dùng cơ chế phiên đã có (API trả 401 thì về màn hình đăng nhập với câu 6a, Back không hiện lại dòng cũ). Còn chờ cơ chế dùng chung ở tầng router của L-004: bấm Back hay Forward tới trang không gọi API, trang lấy lại từ bfcache của trình duyệt; phần đó kiểm trên app thật sau khi cơ chế được merge.
- E37, E38 thêm khi code (2026-12-25). E38 bổ sung cho E23: theo QT-43 và code của việc 00:00, người chỉ có một hồ sơ thì tài khoản bị khóa và **giữ nguyên vai trò**, vai trò chỉ bị gỡ khi người đó còn hồ sơ đang làm việc ở pháp nhân khác. Vế "gỡ vai trò tại pháp nhân đó" trong E23 vì vậy không xảy ra với hồ sơ duy nhất; khi chạy E23 chỉ kiểm dòng "Khóa tài khoản", vế gỡ kiểm ở E38.
- Dòng gán, gỡ ghi trước bản có TASK-1358 không cho biết vai trò nào vừa đổi nên không ra dòng lịch sử (plan, mục "Khi làm"). Dữ liệu kiểm phải gán, gỡ bằng bản mới; dòng của lệnh cài đặt và lúc thêm pháp nhân vẫn hiện.
- Câu báo ghi nguyên văn ở R29, E33, E34 lấy từ Bảng 3.8 và FIN-21 UC-03 E1, E2.

## Ảnh chụp

TASK-1419, chạy trên ứng dụng thật (Chrome) ngày 2026-12-29, dữ liệu thử:

- artifacts/H63-buoc-1-doi-ho-ten.png, artifacts/H63-buoc-2-nguoi-dung-ten-moi.png: H63, quản trị viên đổi họ tên "Trưởng bộ phận kinh doanh" thành "Trần Minh Khoa" ở hộp Sửa người dùng, rồi lưu.
- artifacts/H63-buoc-3-danh-sach-nhan-vien.png, artifacts/H63-buoc-4-ho-so-ten-moi.png, artifacts/H63-buoc-5-lich-su-ho-so.png: H63, danh sách và hồ sơ nhân viên hiện họ tên mới; Lịch sử thay đổi có dòng họ tên cũ và mới.
- artifacts/H63-buoc-6-o-chon-truong-phong.png: H63, ô chọn Trưởng phòng hiện họ tên mới.
- artifacts/H64-buoc-1-but-toan-truoc-khi-doi.png: H64, bút toán ghi trước khi đổi vẫn hiện "Trưởng bộ phận kinh doanh".
- artifacts/H64-buoc-2-but-toan-sau-khi-doi.png: H64, bút toán ghi sau khi đổi hiện "Trần Minh Khoa".
- artifacts/H64-buoc-3-so-chi-tiet.png: H64, sổ chi tiết tài khoản 141 có cả hai bút toán. Màn hình này không có cột Nhân viên; họ tên lúc ghi nằm trong dữ liệu máy chủ trả về, kiểm bằng e2e và bằng lời gọi API trên ứng dụng thật.
- artifacts/E60-buoc-1-nhan-su-dang-sua.png, artifacts/E60-buoc-2-bi-tu-choi.png, artifacts/E60-buoc-3-ho-so-giu-ten-moi.png: E60, Nhân sự lưu biểu mẫu mở từ trước lần đổi tên thì bị từ chối; hồ sơ giữ họ tên mới, chức danh không bị ghi.

TASK-1358, chạy 2026-12-25:

- artifacts/H33-buoc-1-the-thong-tin.png, artifacts/H33-buoc-2-the-lich-su.png: H33 và H34 đến H38, hai thẻ, bảng năm cột với đủ các loại dòng.
- artifacts/H40-buoc-2-dong-moi.png: H40, dòng mới đứng đầu ngay sau khi sửa.
- artifacts/E33-buoc-2-khong-co-trong-khoang.png: E33, H39, câu trống khi lọc.
- artifacts/E35-buoc-1-tieng-anh.png: E35, bản tiếng Anh.
- artifacts/E36-kich-thuoc-768.png, artifacts/E36-kich-thuoc-390.png: E36, bảng cuộn trong khung.
- artifacts/E39-buoc-1-xem-them.png, artifacts/E39-buoc-2-sau-xem-them.png: E39, 20 mốc và nút Xem thêm, rồi đủ mốc và nút ẩn.
- artifacts/R24-buoc-1-khong-co-the-lich-su.png: R24, Tổng giám đốc chỉ có Khóa khẩn, không có thẻ.
- artifacts/R29-buoc-2-khoang-nguoc.png, artifacts/R30-buoc-2-ngay-khong-hop-le.png: R29 (chụp lại 2026-12-29, TASK-1459), câu báo dưới ô ngày, hiện đủ ba mốc; R30, danh sách giữ nguyên.
- artifacts/R32-buoc-1-phien-da-ket-thuc.png: R32, về màn hình đăng nhập với câu 6a.
- artifacts/R33-buoc-1-khung-loi.png: R33, khung lỗi có nút Tải lại.

## Ghi chú kết quả

TASK-1419, chạy 2026-12-29: H63 đến H65, E51 đến E61, 14 PASS; X1 của `../TC-lien-story.md` PASS. Kiểm bằng unit test, e2e với cơ sở dữ liệu thật và test frontend; H63, H64, E60 đã xem trên ứng dụng thật (mục Ảnh chụp). Họ tên lúc ghi lấy từ nhật ký truy cập, lưu 10 năm (QT-49): dòng đổi tên hết hạn bị xóa thì chứng từ ghi trước lần đổi đó hiện họ tên kế tiếp.

TASK-1409, chạy 2026-12-28: H59, H60, 2 PASS. Kiểm bằng e2e với cơ sở dữ liệu thật và test frontend; hộp khóa của H59 đã xem trên ứng dụng thật.

TASK-1412, chạy 2026-12-28: H58, E49, 2 PASS. Kiểm bằng unit test, e2e với cơ sở dữ liệu thật và test frontend; H58 (người chưa đăng nhập, còn mật khẩu tạm) đã xem trên ứng dụng thật ở cửa sổ rộng 1280, 1440 và 1920 (cột này ẩn khi cửa sổ hẹp hơn 1280). Ở 1280, chữ trong bảng xuống dòng nên cột Trạng thái không còn bị khung cắt. Ảnh: `artifacts/H58-kich-thuoc-1280-truoc.png` (đã có dòng hạn, chưa sửa cột bị cắt), `artifacts/H58-kich-thuoc-1280-sau.png`, `artifacts/H58-kich-thuoc-1440.png`, `artifacts/H58-kich-thuoc-1920.png`.

Lần chạy 2026-12-28 cho phần sửa của TASK-1360 (Tổng giám đốc không có ô Xem FIN-01 mở danh sách Người dùng; lỗi đọc bộ lọc): 21 case, 21 PASS, 0 FAIL.

- Chạy trên ứng dụng thật bằng Chrome, dữ liệu của lệnh cài đặt mẫu: H41, H42, H46, E44, E45, E47, E48, R34. Các case còn lại chạy bằng test e2e với cơ sở dữ liệu thật và test frontend.
- H41 trên ứng dụng thật dùng Tổng giám đốc Hoàn Long, tắt ô Xem FIN-01 của vai trò Tổng giám đốc. Người này còn ô Xem của hồ sơ nhân viên nên trang Hệ thống có thêm Phòng ban, Nhân viên; trường hợp chỉ có ô Người dùng thấy ở E45 (Giám đốc Mindra làm việc tại Hoàn Long, ma trận quyền mặc định).

| Case | Ảnh |
| --- | --- |
| H41 | `artifacts/H41-buoc-1-trang-he-thong.png`, `artifacts/H41-buoc-2-chi-thay-quan-tri-vien.png`, `artifacts/H41-kich-thuoc-dien-thoai.png` |
| H42 | `artifacts/H42-buoc-2-khoa-khan-tu-danh-sach.png` |
| H46 | `artifacts/H46-buoc-1-chi-tiet-chi-co-khoa-khan.png` |
| E44 | `artifacts/E44-buoc-2-back-ve-danh-sach.png` |
| E45 | `artifacts/E45-buoc-1-hoan-long-danh-sach-hep.png`, `artifacts/E45-buoc-2-mindra-day-du.png` |
| E47 | `artifacts/E47-buoc-1-bo-loc-loi-may-chu.png`, `artifacts/E47-buoc-2-bo-loc-mat-ket-noi.png` (lỗi được giả lập ở trình duyệt) |
| E48 | `artifacts/E48-buoc-1-danh-sach-mat-ket-noi.png` (lỗi được giả lập ở trình duyệt) |
| R34 | `artifacts/R34-buoc-1-nguoi-thuong-ve-trang-chu.png` |

Lần chạy 2026-12-25 cho TASK-1360: 18 case mới, 18 PASS, 0 FAIL. Ứng dụng thật chạy bằng Chrome tại `http://localhost:3000`, dữ liệu của lệnh cài đặt mẫu; Trưởng bộ phận chiến lược và Trưởng bộ phận QC được thêm vai trò Quản trị ở Mindra.

- Chạy trên ứng dụng thật: H29 đến H32, E13, E14, E20, E21, R19.
- Chỉ chạy bằng test e2e với cơ sở dữ liệu thật, đúng như cột "Kiểm": E15 đến E19, E22, R20 đến R22.
- E13: trên ứng dụng thật đã xem bằng Giám đốc Mindra và Tổng giám đốc Hoàn Long. Trường hợp thứ ba (có ô Xóa nhưng tài khoản ngoài phạm vi quản trị) chỉ kiểm bằng e2e và unit test.
- E14: ảnh `E14-buoc-1` chụp trước khi hộp hỏi mật khẩu đổi chữ (TASK-1376, ngày 2026-12-26). Hộp nay có nhãn "Mật khẩu hiện tại" và nút "Xác nhận"; kết quả của case không đổi, test frontend đã theo chữ mới.
- E17: bản backend trước được mô phỏng bằng câu lệnh SQL cùng dạng, không chạy bản build cũ.

| Case | Ảnh |
| --- | --- |
| H29 | `artifacts/H29-buoc-1-chu-xam-khoa-khan.png` |
| H30 | `artifacts/H30-buoc-1-khoa-thuong-co-nut-mo-khoa.png`, `artifacts/H30-buoc-2-da-mo-khoa.png` |
| H31 | `artifacts/H31-buoc-1-tieng-anh.png` |
| H32 | `artifacts/H32-buoc-3-back-sau-khoa-khan.png` |
| E13 | `artifacts/E13-buoc-1-giam-doc-khong-co-chu-xam.png`, `artifacts/E13-buoc-2-tong-giam-doc-chi-xem.png` |
| E14 | `artifacts/E14-buoc-1-trang-cu-con-nut.png`, `artifacts/E14-buoc-2-bi-tu-choi-va-tai-lai.png` |
| E20 | `artifacts/E20-kich-thuoc-may-tinh-bang.png`, `artifacts/E20-kich-thuoc-dien-thoai.png` |
| E21 | `artifacts/E21-buoc-2-back-khong-con-nut-mo-khoa.png` |

Lần chạy 2026-12-25 (TASK-1358), trên app thật với dữ liệu của lệnh cài đặt, trình duyệt và API: 36 PASS, 0 FAIL, 1 BYPASS (E31).

- E23, E30, E34, E38, vế thêm pháp nhân của E24, vế ba ngày khác nhau của H39: cần chỉnh giờ hoặc dựng dữ liệu thẳng trong database nên kết quả lấy từ test e2e và test frontend, chưa làm tay trên app. H39 trên app thật đã thử lọc hai phía, một phía và bỏ lọc trong một ngày.
- E39: app thật chạy với 19 và 22 mốc; đúng biên 20, 21, 41 mốc lấy từ test e2e và test frontend. E40: kết quả lấy từ test; trên app thật đã thử cùng cách với lịch sử của vai trò (E88 của US-08).
- R32: đã thử trên app thật phần phiên bị kết thúc rồi mở thẻ, và bấm Back sau khi đăng nhập lại. Trang lấy lại từ bfcache còn chờ cơ chế dùng chung của L-004.
- E31: BYPASS vì cách chia trang đổi sang 20 mốc và "Xem thêm", thay bằng E39, E40.

Lần chạy 2026-12-10 trên cơ sở dữ liệu `finny_release`, dữ liệu riêng của lần chạy (tài khoản `us06.*@mindra.vn`, bốn công ty phụ U6A, U6B, U6X, U6Y). 45 PASS, 0 FAIL, 1 BYPASS.

- R12: BYPASS từ 2026-12-25 (TASK-1360). Bản BA ngày 2026-12-25 đổi QT-10a e và M1b: tài khoản bị khóa khẩn không mở được trên màn hình, kể cả bởi quản trị viên khác, nên vế "quản trị viên khác mở được" không còn đúng. Thay bằng H29, R19 (quản trị viên khác không mở được) và R22 (người bị khóa không tự mở được bằng phiên cũ). Test e2e `R12` trong `finny_be/test/user-locks.e2e-spec.ts` đã đổi theo thành R19, R22.
- E07: BYPASS. Máy nhận thư của môi trường kiểm nhận mọi thư, không có cách làm một lần gửi thất bại mà không sửa code hay dừng dịch vụ. Phần "gửi lỗi" (dòng thông báo Gửi lỗi kèm lý do, không tự gửi lại, câu báo chưa gửi được email) chỉ được kiểm bằng unit test và e2e test, chưa kiểm trên hệ thống thật. Phần "Cấp mật khẩu tạm sinh mật khẩu mới và một dòng thông báo mới" đã thấy ở H10.

TASK-1421, chạy 2026-12-28: H61, H62, 2 PASS, bằng test frontend và ứng dụng thật. Vế câu báo của H04 và E07 nay nằm ở hộp kết quả, chạy lại bằng test frontend. Ảnh: `artifacts/H61-buoc-1-hop-ket-qua.png`, `artifacts/H61-buoc-2-phan-vai-tro.png`, `artifacts/H62-buoc-2-ve-danh-sach.png`.

Phần chưa làm theo quyết định của story, không tính vào kết quả:

- H14, H15: các dòng "đang đứng tên" (5a) chưa có liên kết tới phòng ban, pháp nhân. Câu "Đã báo bộ phận Nhân sự" hiện ra dù chưa có tin nào gửi cho Nhân sự.
- H13: trang chi tiết không có khối hồ sơ nhân viên; dòng đã sửa theo quyết định của chủ dự án ngày 2026-12-10.
- H21: trang Hệ thống tổng quan chỉ có ô Người dùng. Người không có quyền Xem thì menu không có mục "Hệ thống" để bấm; mở thẳng `/system` hiện "Bạn không có quyền xem trang này".
- Thông báo kiểm soát chỉ gửi email.

Cách chạy khác với chữ của case:

- H06: QC được thêm vai trò Người lập phiếu ở Hoàn Long để có pháp nhân thứ hai mà đổi pháp nhân mặc định.
- H18: quản trị viên Minh là quản trị viên duy nhất của Hoàn Long (Mindra còn quản trị viên khác), nên hộp xác nhận và thông báo nêu Hoàn Long.
- R12 chạy ngay sau H18 vì cần tài khoản vừa bị khóa khẩn.
- E01 chạy trên công ty phụ U6A có đúng hai quản trị viên (Mindra còn quản trị viên của các story trước); R08 dùng quản trị viên duy nhất của công ty phụ U6B, người này có vai trò ở Mindra.
- R17: Tổng giám đốc Hoàn Long được đặt Đã khóa thẳng trong cơ sở dữ liệu (khóa tay bị 2b chặn), xong case thì đặt lại Đang hoạt động.

Điểm lạ gặp trên đường, không làm FAIL case nào:

- Hộp xác nhận khóa luôn ghi "N phiên đang mở sẽ bị kết thúc và khóa tạm được gỡ", kể cả khi tài khoản có 0 phiên và không bị khóa tạm; wireframe của UC 4.5 chỉ ghi "2 phiên đang mở sẽ bị kết thúc. Chủ tài khoản sẽ nhận email báo việc khóa" (H12, H15, H20, E08).
- Email dài 254 ký tự không xuống dòng ở trang chi tiết và trong câu báo, tràn ra ngoài mép phải (ảnh `artifacts/E05-limits.png`).
- Dòng nhật ký của các việc trên tài khoản (tạo, sửa, khóa, mở khóa, khóa khẩn) có `companyId` trống; chỉ dòng Bị từ chối do thiếu quyền có pháp nhân.
- Dòng nhật ký của cấp lại mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm đều mang hành động `UPDATE`; chỉ khóa khẩn có hành động riêng `EMERGENCY_LOCK`.
- R08, R09 trên màn hình: bấm "Khóa tài khoản" hiện ngay câu 2a, 2b mà không gọi máy chủ, nên không có dòng nhật ký Bị từ chối; gọi thẳng máy chủ thì bị từ chối `LAST_HOLDER`.
- R13: Tổng giám đốc đã nghỉ việc vẫn đăng nhập được (tài khoản chưa bị khóa), phiên không có pháp nhân làm việc; khóa khẩn bị từ chối đúng như mong đợi.

## Ảnh chụp

- H27: `artifacts/H27-buoc-1-lua-chon-trong.png`, lựa chọn trống đứng đầu danh sách; `artifacts/H27-buoc-2-da-luu.png`, lưu để trống được.
- H28: `artifacts/H28-buoc-1-tu-dien-khi-gan-lan-dau.png`, gán xong thì trang chi tiết hiện pháp nhân mặc định Hoàn Long.

## Case của TASK-1556, TASK-1557, TASK-1566: hai người sửa cùng lúc (bug, 2026-12-30)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b, mục 6 dòng 7 và 12, mục 7.2 điểm 3. Kiểm bằng e2e (`fin01-record-versions.e2e-spec.ts`, `fin01-hr-versions.e2e-spec.ts`), test frontend và app thật với hai trình duyệt hoặc hai thẻ.

| ID | Nguồn | Các bước | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| E95 | TC-576, TC-1508, MSG-CHUNG-02 | TASK-1556. Hai quản trị viên cùng mở "Sửa người dùng"; người 1 đổi họ tên và lưu, người 2 lưu họ tên khác | "Người dùng <họ tên sau lần đổi> đã được <họ tên>, Quản trị, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất"; dữ liệu của người 1 giữ nguyên | PASS, `artifacts/E95-nguoi-khac-doi.png` |
| E96 | TC-1372, MSG-CHUNG-03 | TASK-1556. Một người mở hai thẻ; thẻ 1 đổi họ tên và lưu, thẻ 2 lưu họ tên khác | "Bạn vừa đổi người dùng <họ tên> ở thẻ trình duyệt khác lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | PASS, `artifacts/E96-chinh-minh-doi.png` |
| E97 | Mục 6 dòng 12, MSG-CHUNG-04 | TASK-1557. Hai trình duyệt cùng mở hộp Khóa; trình duyệt 1 khóa, trình duyệt 2 bấm Khóa. Làm với hai người khác nhau và với cùng một tài khoản | Cả hai lần: "Việc này vừa được người khác làm. Hãy tải lại trang"; một dòng nhật ký, một email. Khóa khẩn cũng vậy | PASS, `artifacts/E97-hai-nguoi.png`, `artifacts/E97-cung-mot-nguoi.png` |
| E98 | Mục 6 dòng 7 | TASK-1566. Hai thẻ cùng nhập họ tên "Run2 Quản lý P W"; lưu thẻ 1 rồi thẻ 2 | Thẻ 2 hiện lại câu lưu thành công; lịch sử chỉ có một dòng | PASS, `artifacts/E98-the-1.png`, `artifacts/E98-the-2.png` |
| E99 | Mục 6 dòng 12 | Bấm Mở khóa hai lần cùng một người; người khác bấm sau. Kiểm: e2e | Cùng người: thành công như lần đầu, gửi một mật khẩu tạm; người khác: MSG-CHUNG-04 | PASS |

Khác với đặc tả ở một chỗ: đặc tả viết chính mình bấm lại cùng việc thì hiện câu thành công của lần đầu, còn QC (TASK-1557) khóa bằng cùng một tài khoản và mong MSG-CHUNG-04. Việc khóa làm theo QC; các việc khác theo đặc tả.

## Case của TASK-1552, 1569, 1570, 1573 (bug, 2026-12-30)

Đặc tả: `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H66 | QT-29 f, Bảng 3.8 | TASK-1569. Mở danh sách; bấm tiêu đề Họ và tên hai lần; tìm, lọc và sang trang khi đang sắp giảm. Kiểm: e2e (`users.e2e-spec.ts`), test frontend (`user-list.test.tsx`), app thật | Mở ra A đến Z, tiêu đề có dấu sắp được; lần 1 tăng, lần 2 giảm, mũi tên đổi theo; đúng thứ tự chữ tiếng Việt (D rồi Đ; A, Ă, Â) trên toàn danh sách; về trang 1, giữ tìm và lọc | PASS | artifacts/H66-buoc-1-mac-dinh.png, artifacts/H66-buoc-2-bam-lan-1-tang.png, artifacts/H66-buoc-3-bam-lan-2-giam.png |
| H67 | QT-29 f | TASK-1569. Đang sắp giảm thì đổi bộ lọc trạng thái. Kiểm: test frontend | Vẫn sắp giảm | PASS |  |
| H68 | Bảng 3.8 | TASK-1570. Danh sách trống, chưa tìm, chưa lọc; người có ô Tạo, rồi người chỉ có ô Xem. Kiểm: test frontend (`user-pages.test.tsx`) | "Chưa có dữ liệu"; có nút Thêm người dùng khi có ô Tạo, không có nút khi chỉ Xem | PASS |  |
| E91 | Bảng 3.8 | TASK-1570. Danh sách trống, chưa tìm, chưa lọc. Kiểm: test frontend | "Chưa có dữ liệu" | PASS |  |
| E92 | Bảng 3.8 | TASK-1570. Tìm, hoặc lọc từng ô, không ra dòng nào. Kiểm: test frontend, app thật | "Không tìm thấy kết quả phù hợp" | PASS | artifacts/E92-buoc-1-tim-khong-thay.png |
| E93 | Bảng 3.8 | TASK-1570. Mở địa chỉ của trang quá trang cuối. Kiểm: test frontend | Không hiện "Chưa có dữ liệu" | PASS |  |
| E94 | Mục 6 dòng 1 | TASK-1573. Máy đặt America/New_York, mở trang của tài khoản Tạm khóa. Kiểm: test frontend (`user-detail.test.tsx`), app thật | Hai mốc giờ của khung khóa tạm theo giờ Việt Nam | PASS | artifacts/E94-buoc-1-may-dat-new-york.png |
| R54 | Mục 6 dòng 11 | TASK-1552. Người có ô Xem FIN-01 tại Hoàn Long mở thẳng trang của tài khoản chỉ có vai trò ở Mindra, nơi mình không có vai trò; làm lại sau khi có vai trò ở Mindra; mở mã không tồn tại. Kiểm: e2e, app thật | 403, về Trang chủ kèm MSG-CHUNG-01, không lộ họ tên, một dòng Bị từ chối; có vai trò ở Mindra hoặc mã không tồn tại thì "Không tìm thấy trang" như trước | PASS | artifacts/R54-buoc-1-tai-khoan-phap-nhan-khac.png |
