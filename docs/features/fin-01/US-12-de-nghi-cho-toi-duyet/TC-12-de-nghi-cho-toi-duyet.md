Last run: PENDING
Last synced: 2026-12-25

<!-- Mode: UI (Browser) -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 dòng 622, 626, 642 (Bảng 3.8), 684 (UC 4.1 bước 6), 742 (UC 4.2), 306 (QT-44.7); r0-fin-03.md dòng 187 (QT-24.2), 1205, 1216 (UC 4.10) -->

Danh sách mở ở `/system/payroll-approvals`. "API lương" là `GET /payroll-requests/pending-for-me`, "API đổi mã" là `GET /partner-code-changes/waiting-for-me`. Case lỗi, chậm, biên số dòng và mốc giờ chạy bằng test component có giả lập API (MSW) và đồng hồ giả; H01, H02, H04, H08, H09 chạy thêm trên dev với tài khoản Tổng giám đốc Hoàn Long theo tình huống của QC.
Case ghi "(PR 2)" chỉ chạy được sau khi ô trang chủ vào develop; trước đó để PENDING, không đánh BYPASS.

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

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Bảng 3.8 | Tổng giám đốc Hoàn Long có 3 yêu cầu đổi mã chờ bước của mình, không có đề nghị lương; mở danh sách | 3 dòng Loại "Đổi mã đối tác", đủ pháp nhân, người gửi, thời điểm gửi, số ngày đã chờ, mã hiện tại và mã mới; huy hiệu ghi 3 đề nghị; không có câu trống | PENDING | |
| H02 | UC 4.2 | Như H01; mở menu tài khoản | Mục ghi "Đề nghị chờ tôi duyệt (3)"; nút tài khoản hiện số 3; bấm mục thì mở danh sách của H01 | PENDING | |
| H03 | Bảng 3.8 | Kế toán trưởng có 2 đề nghị lương và 2 yêu cầu đổi mã ở hai pháp nhân, thời điểm gửi xen kẽ | 4 dòng theo thời điểm gửi, cũ nhất ở trên, hai loại xen nhau; dòng lương có mã và họ tên nhân viên; menu ghi (4) | PENDING | |
| H04 | QT-24.2 f | Tổng giám đốc không có ô Xem của FIN-03, đang làm việc ở pháp nhân khác pháp nhân của yêu cầu; bấm một dòng đổi mã | Mở trang yêu cầu đổi mã, có nút "Duyệt" và "Từ chối"; pháp nhân đang làm việc không đổi | PENDING | |
| H05 | QT-44.7 f | Người duyệt có đúng 1 đề nghị lương, không có yêu cầu đổi mã; bấm dòng đó | Danh sách 1 dòng Loại "Đổi tài khoản nhận lương"; hộp duyệt đề nghị lương mở như trước khi sửa | PENDING | |
| H06 | Lọc loại | Dữ liệu H03; chọn Loại lần lượt "Đổi mã đối tác", "Đổi tài khoản nhận lương", "Tất cả" | Lần lượt 2 dòng đổi mã, 2 dòng lương, 4 dòng; huy hiệu và menu giữ số 4 | PENDING | |
| H07 | Lọc pháp nhân | Dữ liệu H03; chọn một pháp nhân | Chỉ còn dòng của pháp nhân đó, gồm cả hai loại; mỗi pháp nhân có đúng một lựa chọn trong bộ lọc | PENDING | |
| H08 | UC 4.10 bước 5 | Như H01; mở dòng đầu, bấm "Duyệt", rồi mở lại danh sách từ menu | Danh sách còn 2 dòng; menu và nút tài khoản ghi 2; không phải tải lại trang | PENDING | |
| H09 | UC 4.1 bước 6 | (PR 2) Như H01; mở trang chủ | Có ô "Đề nghị chờ tôi duyệt (3)"; bấm thì mở danh sách của H01 | PENDING | |
| H10 | UC 4.1 bước 6 | (PR 2) Người dùng không có đề nghị nào chờ, hai API trả rỗng; mở trang chủ | Không có ô "Đề nghị chờ tôi duyệt" | PENDING | |
| E01 | Câu trống | Người giữ vai trò duyệt, hai API đều trả rỗng; mở danh sách và menu | Danh sách hiện câu trống của Bảng 3.8; không có huy hiệu; mục menu và nút tài khoản không kèm số | PENDING | |
| E02 | Số ngày | Yêu cầu đổi mã gửi 23:50 ngày 04/01/2027 giờ Việt Nam; xem lúc 00:10 ngày 05/01/2027 | Số ngày đã chờ là 1 | PENDING | |
| E03 | Số ngày | Yêu cầu đổi mã gửi 00:30 ngày 05/01/2027 giờ Việt Nam (17:30 ngày 04/01 UTC); xem lúc 23:00 ngày 05/01/2027 | Số ngày đã chờ là 0, không tính theo ngày UTC | PENDING | |
| E04 | Số ngày | Một đề nghị lương và một yêu cầu đổi mã gửi cùng phút, cách hôm nay 5 ngày lịch | Hai dòng cùng ghi 5 | PENDING | |
| E05 | Bảng 3.8 | Hai dòng khác loại có cùng thời điểm gửi; tải lại danh sách ba lần | Thứ tự hai dòng giống nhau ở mọi lần tải | PENDING | |
| E06 | Trang 50 | 50 đề nghị gộp từ hai loại | Một trang đủ 50 dòng, không có trang 2 | PENDING | |
| E07 | Trang 50 | 51 đề nghị gộp từ hai loại | Trang 1 có 50 dòng cũ nhất, trang 2 có 1 dòng mới nhất; huy hiệu và menu ghi 51 | PENDING | |
| E08 | Lọc loại | Như H01; chọn Loại "Đổi tài khoản nhận lương" | Bảng không có dòng và hiện câu không khớp điều kiện lọc (câu hỏi 3), không hiện câu trống của Bảng 3.8; huy hiệu và menu giữ số 3 | PENDING | |
| E09 | Trang 50 | 51 đề nghị, đang ở trang 2; đổi bộ lọc Pháp nhân | Danh sách về trang 1 của kết quả lọc | PENDING | |
| E10 | Nguồn chậm | API lương đã trả rỗng, API đổi mã chưa trả; rồi API đổi mã trả 3 dòng | Lúc chờ: danh sách hiện khung chờ, không hiện câu trống, menu chưa kèm số. Khi trả xong: như H01 và H02 | PENDING | |
| E11 | UC 4.10 3d | Danh sách đang mở có yêu cầu X; người gửi rút X ở phiên khác; người duyệt bấm dòng X, rồi tải lại danh sách | Trang yêu cầu hiện Đã rút, không có nút "Duyệt"; danh sách tải lại không còn X, các con số giảm 1 | PENDING | |
| E12 | Bảng 3.8 | Pháp nhân có tên ngắn, người duyệt giữ vai trò ở đó, có 1 đề nghị lương và 1 yêu cầu đổi mã | Cột Pháp nhân của hai dòng ghi cùng một tên; bộ lọc Pháp nhân có một lựa chọn cho pháp nhân đó | PENDING | |
| E13 | UC 4.1 bước 6 | (PR 2) Người duyệt có 1 đề nghị lương và 2 yêu cầu đổi mã; mở trang chủ | Ô ghi (3), bằng số ở menu tài khoản | PENDING | |
| E14 | Lọc loại | Dữ liệu H01; mở danh sách với tham số Loại lạ và mã pháp nhân không có trong danh sách trên URL | Hai bộ lọc ở "Tất cả", hiện đủ 3 dòng | PENDING | |
| E15 | UC 4.2 | Kế toán không giữ vai trò duyệt nào; mở menu tài khoản rồi mở danh sách | Mục menu hiện, không kèm số (ẩn mục là việc ngoài phạm vi); danh sách hiện câu trống; không có câu báo lỗi | PENDING | |
| R01 | Nguồn lỗi | API đổi mã trả 500, API lương trả 2 dòng | Hiện 2 dòng lương và một dòng báo chưa tải được yêu cầu đổi mã, kèm nút "Thử lại"; không có huy hiệu số; mục menu và nút tài khoản không kèm số | PENDING | |
| R02 | Nguồn lỗi | API đổi mã trả 500, API lương trả rỗng | Không hiện câu trống; hiện dòng báo và nút "Thử lại" như R01; không con số nào hiện | PENDING | |
| R03 | Nguồn lỗi | API lương trả 500, API đổi mã trả 3 dòng | Hiện 3 dòng đổi mã và dòng báo chưa tải được đề nghị đổi tài khoản nhận lương; không con số nào hiện | PENDING | |
| R04 | Nguồn lỗi | Cả hai API trả 500 | Trang báo lỗi chung của ứng dụng, có nút thử lại; không hiện câu trống; mục menu không kèm số | PENDING | |
| R05 | Nguồn lỗi | API đổi mã không trả lời trong thời gian chờ, API lương trả 2 dòng | Như R01, dòng báo dùng câu hết thời gian chờ chung | PENDING | |
| R06 | Nguồn lỗi | API đổi mã trả một dòng thiếu thời điểm gửi, API lương trả 2 dòng | Như R01; không có dòng đổi mã nào hiện thiếu ô | PENDING | |
| R07 | Nguồn lỗi | Sau R01, API đổi mã trả được 3 dòng; bấm "Thử lại" | Dòng báo biến mất; danh sách có 5 dòng của hai loại; huy hiệu, menu và nút tài khoản ghi 5 | PENDING | |
| R08 | UC 4.1 bước 6 | (PR 2) API lương trả 500, API đổi mã trả 2 dòng; mở trang chủ | Ô hiện, không kèm số; bấm thì mở danh sách có dòng báo như R03 | PENDING | |
| R09 | UC 4.1 bước 6 | (PR 2) API đổi mã trả 500, API lương trả rỗng; mở trang chủ rồi mở danh sách từ menu | Trang chủ không có ô và không báo lỗi; danh sách báo như R02 | PENDING | |
| R10 | Nguồn lỗi | Hai API trả 403 (người dùng bị từ chối); mở một trang bất kỳ rồi mở menu tài khoản | Khung trang và menu hiện bình thường, không câu báo lỗi, không con số nào hiện; vẫn mở được Hồ sơ của tôi và đăng xuất được | PENDING | |
