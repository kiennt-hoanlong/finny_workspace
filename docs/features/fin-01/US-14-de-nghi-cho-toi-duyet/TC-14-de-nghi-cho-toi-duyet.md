Last run: 2026-12-30 (bỏ mục "Đề nghị & duyệt" ở menu bên, TASK-1550: H18; đặc tả `finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b`, đối chiếu theo trích dẫn của session điều phối, 4.2). Trước đó: 2026-12-29 (26 case của TASK-1334; giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend, phần Chrome chưa chạy; case cũ chạy 2026-12-25)
Last synced: 2026-12-29

<!-- Mode: UI (Browser) -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 dòng 622, 626, 642 (Bảng 3.8), 684 (UC 4.1 bước 6), 742 (UC 4.2), 306 (QT-44.7); r0-fin-03.md dòng 187 (QT-24.2), 1205, 1216 (UC 4.10). Case TASK-1334: r0-fin-01.md@d195d9e và r0-fin-03.md@d195d9e, mục như ở story -->

Danh sách mở ở `/system/payroll-approvals`. "API lương" là `GET /payroll-requests/pending-for-me`, "API đổi mã" là `GET /partner-code-changes/waiting-for-me`. Case lỗi, chậm, biên số dòng và mốc giờ chạy bằng test component có giả lập API (MSW) và đồng hồ giả; H01, H02, H04, H08, H09 chạy thêm trên dev với tài khoản Tổng giám đốc Hoàn Long theo tình huống của QC.
Case ghi "(PR 2)" thuộc ô trang chủ, làm ở PR thứ hai của TASK-1319.
Case ghi "TASK-1334" thuộc change request ngày 2026-12-28 (issue #119), chạy ngày 2026-12-29. HL là Hoàn Long (công ty mẹ, không ngừng hoạt động được, QT-16.1), MDR là Mindra; pháp nhân ngừng hoạt động trong mọi case là MDR, ngừng và hoạt động lại bằng nút ở trang chi tiết pháp nhân. MSG-CHUNG-08 là câu ở D3c của UC 4.8. H11 đến H17, E18 đến E21, E23, E24, E28, R16 chạy trên trình duyệt; E25 đến E27, E22, R13, R14, E30, E31 là test e2e của máy chủ; E17, E29, R15 là test component.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Trang danh sách, mục menu tài khoản, số ở nút tài khoản, ô trang chủ (PR 2) | 4/4 | H01, H02, H09 |
| Phân vùng | Bộ lọc Loại: Tất cả, lương, đổi mã, giá trị lạ trên URL | 4/4 | H06, E14 |
| Phân vùng | Bộ lọc Pháp nhân: Tất cả, một pháp nhân, mã không có trong danh sách | 3/3 | H07, E14 |
| Bảng quyết định | Nguồn lương × nguồn đổi mã, mỗi nguồn: có dòng, rỗng, lỗi, đang tải | 9/9 cột sau khi gộp (đang tải gộp một cột; lỗi × rỗng đối xứng với rỗng × lỗi) | H01, H03, H05, E01, E10, R01 đến R04 |
| Trạng thái × thao tác | Đề nghị đang chờ tôi: tôi duyệt; người gửi rút ở phiên khác | 2/2 chuyển; ô cấm thuộc US-09 và fin-03 US-05, không đổi | H08, E11 |
| Mốc thời gian | Số ngày đã chờ: 0, 1 khi qua nửa đêm giờ Việt Nam, lệch ngày so với UTC, khớp dòng lương | 4/4 | E02, E03, E04 |
| Đồng thời | Story không thêm lệnh ghi; quyết định ở phiên khác khi danh sách đang mở | 1/1 | E11 |
| Phụ thuộc bên ngoài | Hai API đọc: lỗi 5xx, từ chối 403, hết thời gian chờ, dữ liệu sai dạng, thử lại | 5/5 | R01 đến R07, R10 |
| Danh sách | Rỗng, 1 dòng, 50, 51; lọc không ra dòng; đổi lọc khi ở trang 2; trùng thời điểm gửi | 7/7 | E01, H05, E06, E07, E08, E09, E05 |
| Phân quyền | Mở dòng đổi mã không cần ô FIN-03, không đổi pháp nhân; người không giữ vai trò duyệt | 2/2 | H04, E15 |
| Trường nhập | Không có trường nhập ngoài hai bộ lọc | — | — |
| Nhánh biểu đồ | Không có biểu đồ tuần tự; nhánh lấy từ UC 4.1 bước 6: có và không có đề nghị | 2/2 | H09, H10 |
| Ngoài phạm vi | Ẩn mục menu theo vai trò; người xác nhận theo quy tắc mới; nhãn và lọc "Thiếu tệp"; nhãn "Đang ngừng hoạt động"; sắp theo tiêu đề cột; Xác nhận của Tổng giám đốc (FIN-21) | — | Theo out_of_scope của story |
| Câu hỏi mở | Chỗ hiện số ở nút tài khoản (câu 2); câu khi lọc không ra dòng (câu 3); yêu cầu của pháp nhân ngừng hoạt động (câu 4) | — | H02, E08 viết theo best guess; câu 4 chưa có case |
| Bảng quyết định (TASK-1334) | Loại đề nghị (lương, đổi mã) × pháp nhân của đề nghị (hoạt động, ngừng): có dòng, có nhãn, được đếm | 4/4 cột | H11, H14, E17 |
| Điểm vào (TASK-1334) | Ba nơi đếm (nút tài khoản, mục menu, ô trang chủ), trang danh sách, trang yêu cầu đổi mã, hộp xác nhận lương, hai API đọc | 7/7 | H11 đến H15, E25, E26 |
| Trạng thái × thao tác (TASK-1334) | Pháp nhân ngừng hoạt động × (xem, duyệt, từ chối, rút) cho từng loại; hoạt động lại × (xem, quyết định) | 2/2 chuyển, 7/7 ô cấm | H13, H15, H16, H17, E21, R13, R14, R16 |
| Phân quyền (TASK-1334) | Người tới lượt, người gửi, người chưa tới lượt, người chỉ có vai trò ở pháp nhân ngừng hoạt động; đang làm việc ở pháp nhân khác | 5/5 | H13, E21, E22, E23 |
| Danh sách (TASK-1334) | Lọc Loại, lọc Pháp nhân với dòng có nhãn; chỉ có dòng của pháp nhân ngừng; dòng có nhãn ở trang 2; màn hình hẹp; tiếng Anh | 6/6 | E18, E19, E20, E28, E29 |
| Mốc thời gian (TASK-1334) | Việc nhắc 08:00 của yêu cầu đổi mã khi pháp nhân ngừng rồi hoạt động lại | 2/2 | E27 |
| Đồng thời (TASK-1334) | Không thêm lệnh ghi; pháp nhân đổi trạng thái ở phiên khác khi danh sách hoặc trang yêu cầu đang mở | 2/2 | E24, R16 |
| Phụ thuộc bên ngoài (TASK-1334) | API lương trả dòng thiếu trường mới | 1/1 | R15 |
| Trường nhập (TASK-1334) | Không có | — | — |
| Nhánh biểu đồ (TASK-1334) | Biểu đồ 9 nhánh D3c (giữ nguyên, kiểm lại ở danh sách); FIN-03 4.10 nhánh 4f | 2/2 | H15, H13 |
| Người xác nhận thay (TASK-1334) | Người xác nhận thay của hồ sơ ở pháp nhân ngừng hoạt động (QT-44.5 d), việc 11 của plan, đã quyết 2026-12-29: làm trong TASK-1334 | 2/2 | E30, E31 |
| Ngoài phạm vi (TASK-1334) | Hộp xác nhận lương và nút Rút đề nghị giữ D3c (US-09 E61); tin nhắc đề nghị lương (TASK-1149); nhãn ở bộ lọc Pháp nhân | — | Theo out_of_scope (8) của story |

Coverage của phần giữ dữ liệu đang nhập 29/12/2026 (C4 đọc lại lỗi, C5 Hủy và Esc, C6 rời trang, lệnh lưu trả lời muộn):

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Rời biểu mẫu | Hủy, Esc, Back, Forward, menu, liên kết; đã nhập và chưa nhập; lưu xong rồi chuyển trang | 1/1 | E32 |
| Đồng thời | Câu trả lời của lệnh lưu về sau khi hộp hoặc trang đã rời | 1/1 | E33 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Bảng 3.8 | Tổng giám đốc Hoàn Long có 3 yêu cầu đổi mã chờ bước của mình, không có đề nghị lương; mở danh sách | 3 dòng Loại "Đổi mã đối tác", đủ pháp nhân, người gửi, thời điểm gửi, số ngày đã chờ, mã hiện tại và mã mới; huy hiệu ghi 3 đề nghị; không có câu trống | PASS | artifacts/H01-buoc-1-danh-sach-3-yeu-cau.png |
| H02 | UC 4.2 | Như H01; mở menu tài khoản | Mục ghi "Đề nghị chờ tôi duyệt (3)"; nút tài khoản hiện số 3; bấm mục thì mở danh sách của H01 | PASS | artifacts/H02-buoc-1-so-o-menu-va-nut.png |
| H03 | Bảng 3.8 | Kế toán trưởng có 2 đề nghị lương và 2 yêu cầu đổi mã ở hai pháp nhân, thời điểm gửi xen kẽ | 4 dòng theo thời điểm gửi, cũ nhất ở trên, hai loại xen nhau; dòng lương có mã và họ tên nhân viên; menu ghi (4) | PASS | artifacts/H03-buoc-1-hai-loai-xen-nhau.png |
| H04 | QT-24.2 f | Tổng giám đốc không có ô Xem của FIN-03, đang làm việc ở pháp nhân khác pháp nhân của yêu cầu; bấm một dòng đổi mã | Mở trang yêu cầu đổi mã, có nút "Duyệt" và "Từ chối"; pháp nhân đang làm việc không đổi | PASS | artifacts/H04-buoc-1-mo-yeu-cau-o-phap-nhan-khac.png |
| H05 | QT-44.7 f | Người duyệt có đúng 1 đề nghị lương, không có yêu cầu đổi mã; bấm dòng đó | Danh sách 1 dòng Loại "Đổi tài khoản nhận lương"; hộp duyệt đề nghị lương mở như trước khi sửa | PASS | artifacts/H05-buoc-1-hop-duyet-luong.png |
| H06 | Lọc loại | Dữ liệu H03; chọn Loại lần lượt "Đổi mã đối tác", "Đổi tài khoản nhận lương", "Tất cả" | Lần lượt 2 dòng đổi mã, 2 dòng lương, 4 dòng; huy hiệu và menu giữ số 4 | PASS | artifacts/H06-buoc-1-loc-doi-ma.png |
| H07 | Lọc pháp nhân | Dữ liệu H03; chọn một pháp nhân | Chỉ còn dòng của pháp nhân đó, gồm cả hai loại; mỗi pháp nhân có đúng một lựa chọn trong bộ lọc | PASS | artifacts/H07-buoc-1-loc-phap-nhan.png |
| H08 | UC 4.10 bước 5 | Như H01; mở dòng đầu, bấm "Duyệt", rồi mở lại danh sách từ menu | Danh sách còn 2 dòng; menu và nút tài khoản ghi 2; không phải tải lại trang | PASS | artifacts/H08-buoc-1-dong-vua-duyet-roi-danh-sach.png |
| H09 | UC 4.1 bước 6 | (PR 2) Như H01; mở trang chủ | Có ô "Đề nghị chờ tôi duyệt (3)"; bấm thì mở danh sách của H01 | PASS | artifacts/H09-buoc-1-o-trang-chu.png, artifacts/H09-buoc-2-bam-o-mo-danh-sach.png |
| H10 | UC 4.1 bước 6 | (PR 2) Người dùng không có đề nghị nào chờ, hai API trả rỗng; mở trang chủ | Không có ô "Đề nghị chờ tôi duyệt" | PASS | artifacts/H10-buoc-1-khong-co-o.png |
| H11 | Bảng 3.8, issue #119 | TASK-1334. Ví dụ của BA: Kế toán trưởng tới lượt 1 yêu cầu đổi mã của MDR và 2 yêu cầu của HL; quản trị viên ngừng hoạt động MDR; Kế toán trưởng làm việc ở HL mở danh sách | 3 dòng, cũ nhất ở trên; cột Pháp nhân của dòng MDR có nhãn "Đang ngừng hoạt động", hai dòng HL không có nhãn; huy hiệu của trang ghi 3 | PASS | artifacts/H11-buoc-1-dong-mindra-co-nhan.png |
| H12 | UC 4.1 bước 6, UC 4.2, issue #119 | TASK-1334. Như H11; mở menu tài khoản rồi mở trang chủ | Nút tài khoản ghi 3, mục menu ghi "Đề nghị chờ tôi duyệt (3)", ô trang chủ ghi (3); bấm ô thì mở danh sách của H11 | PASS | artifacts/H12-buoc-1-o-trang-chu-ghi-3.png, artifacts/H12-buoc-2-nut-va-muc-menu-ghi-3.png |
| H13 | FIN-03 4.10 4f, QT-24.2 g | TASK-1334. Như H11, đang làm việc ở HL; bấm dòng của MDR | Mở trang yêu cầu, chỉ xem: không có nút "Duyệt", "Từ chối"; hiện câu MSG-CHUNG-08 nêu tên Mindra; phần yêu cầu và các bước duyệt vẫn đủ; pháp nhân đang làm việc vẫn là HL | PASS | artifacts/H13-buoc-1-chi-xem-co-cau-bao.png |
| H14 | Bảng 3.8, issue #119 | TASK-1334. Người xác nhận tới lượt 1 đề nghị lương của hồ sơ ở MDR và 1 của hồ sơ ở HL; MDR ngừng hoạt động; mở danh sách, menu, trang chủ | 2 dòng Loại "Đổi tài khoản nhận lương"; dòng MDR có nhãn, dòng HL không; ba nơi đếm đều ghi 2 | PASS | artifacts/H14-buoc-1-danh-sach-co-nhan.png, artifacts/H14-buoc-2-o-trang-chu-ghi-2.png, artifacts/H14-buoc-3-muc-menu-ghi-2.png |
| H15 | D3c, QT-16.2 b | TASK-1334. Như H14, đang làm việc ở HL; bấm dòng của MDR, bấm "Xác nhận", rồi nhập lý do và bấm "Từ chối" | Hộp xác nhận mở đủ nội dung và nút như trước; cả hai lần hiện câu MSG-CHUNG-08 nêu tên Mindra, không hỏi mật khẩu; đề nghị vẫn chờ; đóng hộp thì dòng còn nguyên nhãn, các số vẫn 2 | PASS | artifacts/H15-buoc-1-bam-xac-nhan.png, artifacts/H15-buoc-2-bam-tu-choi.png, artifacts/H15-buoc-3-dong-van-con-nhan.png |
| H16 | QT-24.2 g, issue #119 | TASK-1334. Sau H11, quản trị viên cho MDR hoạt động lại; Kế toán trưởng mở lại danh sách, mở dòng của MDR, bấm "Duyệt" | Dòng MDR mất nhãn, ba nơi đếm vẫn 3; trang yêu cầu có nút "Duyệt", "Từ chối", không còn câu MSG-CHUNG-08; duyệt xong thì danh sách còn 2 dòng và ba nơi đếm ghi 2 | PASS | artifacts/H16-buoc-1-mat-nhan-van-3.png, artifacts/H16-buoc-2-co-nut-duyet.png, artifacts/H16-buoc-3-duyet-xong-con-2.png |
| H17 | QT-16.2 c | TASK-1334. Sau H14, MDR hoạt động lại; người xác nhận mở lại danh sách, mở dòng của MDR, bấm "Xác nhận" và nhập mật khẩu | Dòng mất nhãn; xác nhận thành công; danh sách còn 1 dòng, ba nơi đếm ghi 1 | PASS | artifacts/H17-buoc-1-mat-nhan.png, artifacts/H17-buoc-2-xac-nhan-xong-con-1.png |
| E01 | Câu trống | Người giữ vai trò duyệt, hai API đều trả rỗng; mở danh sách và menu | Danh sách hiện câu trống của Bảng 3.8; không có huy hiệu; mục menu và nút tài khoản không kèm số | PASS | artifacts/E01-buoc-1-het-de-nghi.png |
| E02 | Số ngày | Yêu cầu đổi mã gửi 23:50 ngày 04/01/2027 giờ Việt Nam; xem lúc 00:10 ngày 05/01/2027 | Số ngày đã chờ là 1 | PASS | |
| E03 | Số ngày | Yêu cầu đổi mã gửi 00:30 ngày 05/01/2027 giờ Việt Nam (17:30 ngày 04/01 UTC); xem lúc 23:00 ngày 05/01/2027 | Số ngày đã chờ là 0, không tính theo ngày UTC | PASS | |
| E04 | Số ngày | Một đề nghị lương và một yêu cầu đổi mã gửi cùng phút, cách hôm nay 5 ngày lịch | Hai dòng cùng ghi 5 | PASS | |
| E05 | Bảng 3.8 | Hai dòng khác loại có cùng thời điểm gửi; tải lại danh sách ba lần | Thứ tự hai dòng giống nhau ở mọi lần tải | PASS | |
| E06 | Trang 50 | 50 đề nghị gộp từ hai loại | Một trang đủ 50 dòng, không có trang 2 | PASS | |
| E07 | Trang 50 | 51 đề nghị gộp từ hai loại | Trang 1 có 50 dòng cũ nhất, trang 2 có 1 dòng mới nhất; huy hiệu và menu ghi 51 | PASS | |
| E08 | Lọc loại | Như H01; chọn Loại "Đổi tài khoản nhận lương" | Bảng không có dòng và hiện câu không khớp điều kiện lọc (câu hỏi 3), không hiện câu trống của Bảng 3.8; huy hiệu và menu giữ số 3 | PASS | artifacts/E08-buoc-1-loc-khong-ra-dong.png |
| E09 | Trang 50 | 51 đề nghị, đang ở trang 2; đổi bộ lọc Pháp nhân | Danh sách về trang 1 của kết quả lọc | PASS | |
| E10 | Nguồn chậm | API lương đã trả rỗng, API đổi mã chưa trả; rồi API đổi mã trả 3 dòng | Lúc chờ: danh sách hiện khung chờ, không hiện câu trống, menu chưa kèm số. Khi trả xong: như H01 và H02 | PASS | |
| E11 | UC 4.10 3d | Danh sách đang mở có yêu cầu X; người gửi rút X ở phiên khác; người duyệt bấm dòng X, rồi tải lại danh sách | Trang yêu cầu hiện Đã rút, không có nút "Duyệt"; danh sách tải lại không còn X, các con số giảm 1 | PASS | artifacts/E11-buoc-1-yeu-cau-da-rut.png, artifacts/E11-buoc-2-danh-sach-con-2.png |
| E12 | Bảng 3.8 | Pháp nhân có tên ngắn, người duyệt giữ vai trò ở đó, có 1 đề nghị lương và 1 yêu cầu đổi mã | Cột Pháp nhân của hai dòng ghi cùng một tên; bộ lọc Pháp nhân có một lựa chọn cho pháp nhân đó | PASS | artifacts/E12-buoc-1-mot-ten-phap-nhan.png |
| E13 | UC 4.1 bước 6 | (PR 2) Người duyệt có 1 đề nghị lương và 2 yêu cầu đổi mã; mở trang chủ | Ô ghi (3), bằng số ở menu tài khoản | PASS | artifacts/E13-buoc-1-hai-loai.png |
| E14 | Lọc loại | Dữ liệu H01; mở danh sách với tham số Loại lạ và mã pháp nhân không có trong danh sách trên URL | Hai bộ lọc ở "Tất cả", hiện đủ 3 dòng | PASS | artifacts/E14-buoc-1-tham-so-la.png |
| E15 | UC 4.2 | Kế toán không giữ vai trò duyệt nào; mở menu tài khoản rồi mở danh sách | Mục menu hiện, không kèm số (ẩn mục là việc ngoài phạm vi); danh sách hiện câu trống; không có câu báo lỗi | BYPASS | artifacts/E15-buoc-1-nguoi-khong-duyet-danh-sach-rong.png |
| E16 | Lọc loại | Đang chọn Loại "Đổi tài khoản nhận lương", chỉ còn đúng 1 đề nghị lương và không có yêu cầu đổi mã; duyệt đề nghị đó | Bảng hiện "Không tìm thấy kết quả phù hợp", không hiện câu trống của Bảng 3.8; không con số nào hiện; chọn lại "Tất cả" thì hiện câu trống của Bảng 3.8 (trả lời của BA ở issue #118) | PASS | artifacts/E16-buoc-1-dang-loc-het-de-nghi.png |
| E17 | Bảng 3.8 | TASK-1334. Một người tới lượt 4 đề nghị: lương ở MDR, đổi mã của MDR, lương ở HL, đổi mã của HL; MDR ngừng hoạt động | 4 dòng theo thời điểm gửi; đúng hai dòng của MDR có nhãn, mỗi loại một dòng; ba nơi đếm ghi 4 | PASS | artifacts/E17-buoc-1-bon-dong.png |
| E18 | Lọc pháp nhân | TASK-1334. Dữ liệu E17; chọn Pháp nhân là Mindra, rồi Hoàn Long | Mindra: 2 dòng, đều có nhãn; Hoàn Long: 2 dòng, không nhãn; bộ lọc có đúng một lựa chọn cho mỗi pháp nhân, lựa chọn không kèm nhãn; các số giữ 4 | PASS | artifacts/E18-buoc-1-loc-mindra.png, artifacts/E18-buoc-2-loc-hoan-long.png |
| E19 | Lọc loại | TASK-1334. Dữ liệu E17; chọn Loại "Đổi mã đối tác", rồi "Đổi tài khoản nhận lương" | Mỗi lần 2 dòng, dòng của MDR có nhãn; các số giữ 4 | PASS | artifacts/E19-buoc-1-loc-doi-ma.png, artifacts/E19-buoc-2-loc-luong.png |
| E20 | Câu trống, issue #119 | TASK-1334. Người duyệt chỉ có đúng 1 yêu cầu đổi mã chờ, của MDR đang ngừng hoạt động | Danh sách 1 dòng có nhãn, không hiện câu trống; ba nơi đếm ghi 1; trang chủ có ô | PASS | artifacts/E20-buoc-1-trang-chu-co-o-ghi-1.png, artifacts/E20-buoc-2-mot-dong-co-nhan.png |
| E21 | FIN-03 4.10 4f | TASK-1334. Người gửi yêu cầu đổi mã của MDR (không tới lượt duyệt) mở trang yêu cầu khi MDR ngừng hoạt động, đang làm việc ở HL | Không có nút "Rút yêu cầu"; hiện câu MSG-CHUNG-08 nêu tên Mindra; danh sách "Đề nghị chờ tôi duyệt" của người gửi không có yêu cầu này | PASS | artifacts/E21-buoc-1-nguoi-gui-khong-co-nut-rut.png, artifacts/E21-buoc-2-danh-sach-nguoi-gui.png |
| E22 | QT-24.2 b, f | TASK-1334. Yêu cầu của MDR đang chờ bước Kế toán trưởng, MDR ngừng hoạt động; Giám đốc Mindra và Tổng giám đốc HL mở danh sách | Hai người này không thấy dòng đó và không được đếm; chỉ Kế toán trưởng của MDR thấy: việc chọn dòng vẫn theo lượt như khi pháp nhân hoạt động | PASS | artifacts/E22-buoc-1-giam-doc-mindra.png, artifacts/E22-buoc-2-tong-giam-doc-hoan-long.png |
| E23 | QT-16.2 a, UC 4.1 5b | TASK-1334. Người duyệt chỉ giữ vai trò ở MDR; MDR ngừng hoạt động; người đó đăng nhập lại, vào MDR ở chế độ chỉ xem, mở danh sách | Danh sách có dòng của MDR kèm nhãn; ba nơi đếm có số; mở dòng thì chỉ xem như H13 | PASS | artifacts/E23-buoc-1-muc-menu-che-do-chi-xem.png, artifacts/E23-buoc-2-danh-sach-co-nhan.png, artifacts/E23-buoc-3-chi-xem.png |
| E24 | QT-24.2 g | TASK-1334. Danh sách đang mở khi MDR còn hoạt động; quản trị viên ngừng hoạt động MDR ở phiên khác; người duyệt bấm dòng của MDR, rồi quay lại danh sách | Trang yêu cầu chỉ xem như H13; danh sách đọc lại có nhãn ở dòng đó, số không đổi | PASS | artifacts/E24-buoc-1-mo-dong-chi-xem.png, artifacts/E24-buoc-2-danh-sach-doc-lai-co-nhan.png |
| E25 | Hợp đồng API | TASK-1334. Gọi `GET /partner-code-changes/waiting-for-me` và `GET /partner-code-changes/:id` của cùng yêu cầu khi MDR ngừng hoạt động, rồi khi hoạt động lại | Ngừng: dòng có trong danh sách, `company.isActive` là false, `viewer.decidableRole` là null và `viewer.canWithdraw` là false ở cả hai API. Hoạt động lại: `isActive` true, `decidableRole` là vai trò của bước ở cả hai | PASS |  |
| E26 | Hợp đồng API | TASK-1334. Gọi `GET /payroll-requests/pending-for-me` với một đề nghị ở MDR ngừng hoạt động và một ở HL | Hai dòng; dòng MDR mang trạng thái pháp nhân không hoạt động, dòng HL mang trạng thái hoạt động; các trường khác không đổi | PASS |  |
| E27 | QT-24.2 g, QT-24.4 | TASK-1334. Yêu cầu của MDR gửi cách 5 ngày, MDR ngừng hoạt động, yêu cầu có trong danh sách của Kế toán trưởng; việc nhắc 08:00 chạy; hôm sau MDR hoạt động lại, việc nhắc chạy | Lần đầu: không tin nhắc, không ghi lượt nhắc, không chuyển bước, yêu cầu vẫn ở danh sách. Lần sau: đúng một tin nhắc | PASS |  |
| E28 | Bảng 3.8 | TASK-1334. Dữ liệu H11 ở màn hình rộng 390 px và 820 px, tiếng Việt và tiếng Anh | Nhãn nằm trong ô Pháp nhân, không đè chữ, bảng cuộn ngang như trước; bản tiếng Anh có nhãn và câu MSG-CHUNG-08 bằng tiếng Anh, nêu tên pháp nhân | PASS | artifacts/E28-buoc-1-danh-sach-390-vi.png, artifacts/E28-buoc-1-danh-sach-820-vi.png, artifacts/E28-buoc-2-danh-sach-390-en.png, artifacts/E28-buoc-2-danh-sach-820-en.png, artifacts/E28-buoc-3-yeu-cau-390-en.png |
| E29 | Bảng 3.8 | TASK-1334. 51 đề nghị, trong đó dòng thứ 51 (mới nhất) của MDR đang ngừng hoạt động | Trang 2 có 1 dòng kèm nhãn; các số ghi 51 | PASS |  |
| E30 | QT-44.5 d | TASK-1334 (việc 11, đã quyết 2026-12-29: làm trong TASK-1334). Đề nghị lương của hồ sơ ở MDR chốt Trưởng bộ phận nhân sự MDR; khóa tài khoản người đó; MDR ngừng hoạt động; Trưởng bộ phận nhân sự HL và Giám đốc Mindra mở danh sách | Dòng kèm nhãn nằm ở danh sách của Trưởng bộ phận nhân sự HL (công ty mẹ), không ở danh sách của Giám đốc Mindra; Trưởng bộ phận nhân sự HL mở được hộp xác nhận | PASS |  |
| E31 | QT-44.5 d | TASK-1334 (việc 11, đã quyết 2026-12-29: làm trong TASK-1334). Sau E30, MDR hoạt động lại | Dòng vẫn ở danh sách của Trưởng bộ phận nhân sự HL, mất nhãn; người đó xác nhận được | PASS |  |
| E32 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Hộp duyệt: gõ lý do, "Không", Esc, Back. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Đóng hoặc rời ngay, không hỏi (UC 4.8 bước 3) | PASS | |
| E33 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Xác nhận đề nghị A chậm, đóng, mở B và gõ lý do, A trả lời. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp B còn nguyên; trang báo A | PASS | |
| E34 | Bảng 3.8 | TASK-1494. Có 2 đề nghị lương; lọc Loại "Đổi mã đối tác", rồi bỏ lọc. Kiểm: test frontend, app thật | Hiện "Không tìm thấy kết quả phù hợp", không hiện "Không có đề nghị nào chờ bạn duyệt"; bỏ lọc thì đủ 2 dòng | PASS | artifacts/E34-buoc-1-loc-khong-co-ket-qua.png, artifacts/E34-buoc-2-bo-loc.png |
| H18 | 4.2 | TASK-1550. Trưởng bộ phận nhân sự tại Hoàn Long có một đề nghị Chờ xác nhận; xem menu bên, mở menu tài khoản, bấm "Đề nghị chờ tôi duyệt". Kiểm: test frontend (`app-sidebar.test.tsx`, `menu-names.test.ts`), app thật | Menu bên không có mục "Đề nghị & duyệt"; mục "Đề nghị chờ tôi duyệt (1)" ở menu tài khoản và ô cùng tên ở trang chủ vẫn có, mở đúng danh sách. Phần "Hay dùng" chưa cho ghim mục nào nên không ai còn giữ mục đã bỏ | PASS | artifacts/H18-buoc-1-menu-ben.png, artifacts/H18-buoc-2-menu-tai-khoan.png, artifacts/H18-buoc-3-mo-danh-sach.png |
| R01 | Nguồn lỗi | API đổi mã trả 500, API lương trả 2 dòng | Hiện 2 dòng lương và một dòng báo chưa tải được yêu cầu đổi mã, kèm nút "Thử lại"; không có huy hiệu số; mục menu và nút tài khoản không kèm số | PASS | artifacts/R01-buoc-1-nguon-doi-ma-loi.png |
| R02 | Nguồn lỗi | API đổi mã trả 500, API lương trả rỗng | Không hiện câu trống; hiện dòng báo và nút "Thử lại" như R01; không con số nào hiện | PASS | |
| R03 | Nguồn lỗi | API lương trả 500, API đổi mã trả 3 dòng | Hiện 3 dòng đổi mã và dòng báo chưa tải được đề nghị đổi tài khoản nhận lương; không con số nào hiện | PASS | |
| R04 | Nguồn lỗi | Cả hai API trả 500 | Trang báo lỗi chung của ứng dụng, có nút thử lại; không hiện câu trống; mục menu không kèm số | PASS | artifacts/R04-buoc-1-ca-hai-nguon-loi.png |
| R05 | Nguồn lỗi | API đổi mã không trả lời trong thời gian chờ, API lương trả 2 dòng | Như R01, dòng báo dùng câu hết thời gian chờ chung | PASS | |
| R06 | Nguồn lỗi | API đổi mã trả một dòng thiếu thời điểm gửi, API lương trả 2 dòng | Như R01; không có dòng đổi mã nào hiện thiếu ô | PASS | |
| R07 | Nguồn lỗi | Sau R01, API đổi mã trả được 3 dòng; bấm "Thử lại" | Dòng báo biến mất; danh sách có 5 dòng của hai loại; huy hiệu, menu và nút tài khoản ghi 5 | PASS | artifacts/R07-buoc-1-sau-khi-thu-lai.png |
| R08 | UC 4.1 bước 6 | (PR 2) API lương trả 500, API đổi mã trả 2 dòng; mở trang chủ | Ô hiện, không kèm số; bấm thì mở danh sách có dòng báo như R03 | PASS | artifacts/R08-buoc-1-o-khong-kem-so.png |
| R09 | UC 4.1 bước 6 | (PR 2) API đổi mã trả 500, API lương trả rỗng; mở trang chủ rồi mở danh sách từ menu | Trang chủ không có ô và không báo lỗi; danh sách báo như R02 | PASS | artifacts/R09-buoc-1-trang-chu-khong-o.png |
| R10 | Nguồn lỗi | Hai API trả 403 (người dùng bị từ chối); mở một trang bất kỳ rồi mở menu tài khoản | Khung trang và menu hiện bình thường, không câu báo lỗi, không con số nào hiện; vẫn mở được Hồ sơ của tôi và đăng xuất được | PASS | artifacts/R10-buoc-1-bi-tu-choi.png |
| R11 | Nguồn lỗi | API đổi mã trả 500, API lương trả 1 dòng; mở hộp duyệt của dòng đó, nhập mật khẩu, rồi API đổi mã được tải lại ngầm (quay lại cửa sổ) và trả 3 dòng | Hộp duyệt vẫn mở, mật khẩu đã nhập còn nguyên; tải xong thì nút tài khoản ghi 4 | PASS | |
| R12 | UC 4.2 1a, QT-04 | Người dùng đăng nhập bằng mật khẩu tạm, đang ở màn hình đổi mật khẩu | Khung trang không đọc hai API đề nghị; không con số nào hiện; đổi mật khẩu được như thường | PASS | artifacts/R12-buoc-1-mat-khau-tam.png |
| R13 | QT-16.2 a, QT-24.2 g | TASK-1334. MDR ngừng hoạt động; người tới lượt gọi thẳng API duyệt, rồi từ chối; người gửi gọi thẳng API rút yêu cầu đổi mã | Ba lệnh bị từ chối với mã `COMPANY_INACTIVE`; yêu cầu vẫn Chờ duyệt, vẫn ở danh sách của người tới lượt, không ghi quyết định nào | PASS |  |
| R14 | QT-16.2 b | TASK-1334. MDR ngừng hoạt động; người xác nhận gọi thẳng API kiểm trước, xác nhận, từ chối đề nghị lương; chủ hồ sơ gọi API rút | Bốn lệnh bị từ chối với mã `COMPANY_INACTIVE`; đề nghị vẫn chờ và vẫn ở danh sách; tài khoản nhận lương của hồ sơ không đổi | PASS |  |
| R15 | Nguồn lỗi | TASK-1334. API lương trả dòng không có trạng thái pháp nhân (máy chủ bản cũ), API đổi mã trả 2 dòng | Như R03: hiện 2 dòng đổi mã và dòng báo chưa tải được đề nghị lương kèm "Thử lại"; không dòng lương nào hiện mà thiếu thông tin nhãn; không con số nào hiện | PASS |  |
| R16 | FIN-03 4.10 4f | TASK-1334. Trang yêu cầu của MDR đang mở có nút "Duyệt"; quản trị viên ngừng hoạt động MDR ở phiên khác; người duyệt bấm "Duyệt" | Lệnh bị từ chối, hiện câu MSG-CHUNG-08 nêu tên Mindra; trang đọc lại thì không còn nút; yêu cầu vẫn Chờ duyệt | PASS | artifacts/R16-buoc-1-dang-mo-co-nut-duyet.png, artifacts/R16-buoc-2-bi-tu-choi.png |

## Ghi chú kết quả

- Case có ảnh chạy trên trình duyệt thật với backend, Postgres và Redis thật (dữ liệu dựng theo tình huống của QC). R01, R04, R07 đến R10 giả câu trả lời lỗi của API ngay trên trình duyệt.
- Case PASS không có ảnh (E02 đến E07, E09, E10, R02, R03, R05, R06, R11) chạy bằng test component và test hàm thuần có giả lập API, đồng hồ giả, như ghi ở đầu file.
- E12: Hoàn Long đặt tên đầy đủ "Công ty CP Hoàn Long", tên ngắn "Hoàn Long"; API đổi mã trả tên đầy đủ, API lương trả tên ngắn, danh sách hiện một tên.
- E15: từ TASK-1353 (2026-12-25) mục menu chỉ hiện với Kế toán trưởng, Tổng giám đốc và Trưởng bộ phận nhân sự, nên case "mục menu hiện với người không giữ vai trò duyệt" không còn áp dụng. Kết quả PASS ngày 2026-12-25 đổi thành BYPASS; thay bằng H76 và R66 của fin-01 US-09.
- TASK-1334 (chạy 2026-12-29), trên trình duyệt với backend, Postgres và Redis thật ở máy: H11 đến H17, E17 đến E24, E28, R16 (17 case). Đăng nhập, mở danh sách, menu, trang chủ, bấm nút đều làm trên màn hình. Dữ liệu ban đầu và việc cho MDR ngừng, hoạt động lại làm bằng API, không bấm nút ở trang chi tiết pháp nhân. Vai trò Kế toán của người gửi, và vai trò Kế toán trưởng tạm của Trưởng bộ phận nhân sự ở E17 đến E19, thêm thẳng vào database của máy.
- TASK-1334, chỉ bằng test e2e của máy chủ: E25, E26, E27, E30, E31, R13, R14 (bốn tệp e2e liên quan: 83 test, đều qua). Chỉ bằng test component có giả lập API: E29, R15.
- R16: sau khi lệnh bị từ chối và trang đọc lại, câu MSG-CHUNG-08 hiện một lần. Pháp nhân hoạt động lại khi trang còn mở thì câu mất và nút "Duyệt" trở lại.
- Case cũ (H01 đến H10, E01 đến E16, R01 đến R12) giữ kết quả ngày 2026-12-25, không chạy lại trên trình duyệt; toàn bộ test frontend đã chạy lại ngày 2026-12-29.
- E08, E16: ảnh chụp trước TASK-1494 nên còn câu cũ "Không có dòng nào khớp điều kiện tìm, lọc". Câu mới kiểm bằng test frontend và ảnh của E34.

## Ảnh chụp

- artifacts/kich-thuoc-390-dien-thoai.png: danh sách ở màn hình điện thoại, hai ô lọc xếp dọc.
- artifacts/kich-thuoc-390-cuon-ngang.png: bảng cuộn ngang tới cột "Nội dung" ở màn hình điện thoại.
- artifacts/kich-thuoc-820-may-tinh-bang.png: danh sách ở máy tính bảng.
- artifacts/kich-thuoc-390-trang-chu.png: ô ở trang chủ trên màn hình điện thoại.
