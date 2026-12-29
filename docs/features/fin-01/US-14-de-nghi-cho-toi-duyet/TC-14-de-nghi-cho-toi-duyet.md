Last run: 2026-12-29 (giữ dữ liệu đang nhập 29/12/2026: case mới ở bảng coverage cùng tên, chạy bằng test frontend; phần Chrome chưa chạy). Trước đó: 2026-12-25
Last synced: 2026-12-29. Trước đó: 2026-12-25

<!-- Mode: UI (Browser) -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 dòng 622, 626, 642 (Bảng 3.8), 684 (UC 4.1 bước 6), 742 (UC 4.2), 306 (QT-44.7); r0-fin-03.md dòng 187 (QT-24.2), 1205, 1216 (UC 4.10) -->

Danh sách mở ở `/system/payroll-approvals`. "API lương" là `GET /payroll-requests/pending-for-me`, "API đổi mã" là `GET /partner-code-changes/waiting-for-me`. Case lỗi, chậm, biên số dòng và mốc giờ chạy bằng test component có giả lập API (MSW) và đồng hồ giả; H01, H02, H04, H08, H09 chạy thêm trên dev với tài khoản Tổng giám đốc Hoàn Long theo tình huống của QC.
Case ghi "(PR 2)" thuộc ô trang chủ, làm ở PR thứ hai của TASK-1319.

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
| E16 | Lọc loại | Đang chọn Loại "Đổi tài khoản nhận lương", chỉ còn đúng 1 đề nghị lương và không có yêu cầu đổi mã; duyệt đề nghị đó | Bảng hiện "Không có dòng nào khớp điều kiện tìm, lọc", không hiện câu trống của Bảng 3.8; không con số nào hiện; chọn lại "Tất cả" thì hiện câu trống của Bảng 3.8 (trả lời của BA ở issue #118) | PASS | artifacts/E16-buoc-1-dang-loc-het-de-nghi.png |
| E32 | Mục 6 dòng 19 f, g (MSG-CHUNG-37); giữ dữ liệu đang nhập 29/12/2026 | Hộp duyệt: gõ lý do, "Không", Esc, Back. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Đóng hoặc rời ngay, không hỏi (UC 4.8 bước 3) | PASS | |
| E33 | Mục 6 dòng 19 g, trả lời muộn; giữ dữ liệu đang nhập 29/12/2026 | Xác nhận đề nghị A chậm, đóng, mở B và gõ lý do, A trả lời. Kiểm: test frontend (`fin01-late-saves.test.tsx`) | Hộp B còn nguyên; trang báo A | PASS | |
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

## Ghi chú kết quả

- Case có ảnh chạy trên trình duyệt thật với backend, Postgres và Redis thật (dữ liệu dựng theo tình huống của QC). R01, R04, R07 đến R10 giả câu trả lời lỗi của API ngay trên trình duyệt.
- Case PASS không có ảnh (E02 đến E07, E09, E10, R02, R03, R05, R06, R11) chạy bằng test component và test hàm thuần có giả lập API, đồng hồ giả, như ghi ở đầu file.
- E12: Hoàn Long đặt tên đầy đủ "Công ty CP Hoàn Long", tên ngắn "Hoàn Long"; API đổi mã trả tên đầy đủ, API lương trả tên ngắn, danh sách hiện một tên.
- E15: từ TASK-1353 (2026-12-25) mục menu chỉ hiện với Kế toán trưởng, Tổng giám đốc và Trưởng bộ phận nhân sự, nên case "mục menu hiện với người không giữ vai trò duyệt" không còn áp dụng. Kết quả PASS ngày 2026-12-25 đổi thành BYPASS; thay bằng H76 và R66 của fin-01 US-09.

## Ảnh chụp

- artifacts/kich-thuoc-390-dien-thoai.png: danh sách ở màn hình điện thoại, hai ô lọc xếp dọc.
- artifacts/kich-thuoc-390-cuon-ngang.png: bảng cuộn ngang tới cột "Nội dung" ở màn hình điện thoại.
- artifacts/kich-thuoc-820-may-tinh-bang.png: danh sách ở máy tính bảng.
- artifacts/kich-thuoc-390-trang-chu.png: ô ở trang chủ trên màn hình điện thoại.
