# FIN-21 — Nhật ký và kiểm toán

Đặc tả nguồn: `finny-tai-lieu-ba/docs/r0-fin-21/` (`00-tong-quan.md` đến `11-su-co-sua-du-lieu.md`, `quy-tac.md`), `docs/r0-nhom-nghiep-vu.md`, `docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md`, bản `9fdb4da` (29/12/2026). Kế hoạch kiểm thử: [test-plan.md](test-plan.md), chủ dự án duyệt 30/12/2026.

Release 0 gồm 11 chức năng (FIN-21-UC-01 đến UC-11), chia 15 story (30/12/2026): US-02 đến US-11 do Phương Anh làm, US-12 đến US-15 giao anh Trung Kiên. Mỗi story một task Tasky (TASK-1535 đến TASK-1549, tạo 30/12/2026, Sprint 21, hạn chung 06/01/2027). TASK-1399 là task gốc của BA cho cả phân hệ, đã chuyển In review ngày 30/12/2026.

## Stories

| Thứ tự | Story | Tasky | Người làm | Phạm vi | Phụ thuộc | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | [US-01-ghi-nhat-ky-phan-con-thieu](US-01-ghi-nhat-ky-phan-con-thieu/US-01-ghi-nhat-ky-phan-con-thieu.md) | TASK-1535 | Phương Anh | UC-01: đối chiếu 20 thao tác và các trường của dòng nhật ký với nơi ghi; thêm Đăng xuất; số cá nhân đọc ra ở dạng che; câu E1 | FIN-01 US-01 | DRAFT |
| 02 | [US-02-man-nhat-ky-truy-cap](US-02-man-nhat-ky-truy-cap/US-02-man-nhat-ky-truy-cap.md) | TASK-1536 | Phương Anh | UC-02: màn Nhật ký, mười ô lọc, chi tiết dòng, mục menu | US-01 | DRAFT |
| 03 | [US-03-xuat-nhat-ky](US-03-xuat-nhat-ky/US-03-xuat-nhat-ky.md) | TASK-1537 | Phương Anh | UC-04 | US-02 | DRAFT |
| 04 | [US-04-lich-su-thay-doi-dung-chung](US-04-lich-su-thay-doi-dung-chung/US-04-lich-su-thay-doi-dung-chung.md) | TASK-1538 | Phương Anh | UC-03 phần dùng chung; khung lịch sử ở màn Nhật ký; sáu loại bản ghi đã có | US-02 | DRAFT |
| 05 | [US-05-lich-su-thay-doi-tung-loai-ban-ghi](US-05-lich-su-thay-doi-tung-loai-ban-ghi/US-05-lich-su-thay-doi-tung-loai-ban-ghi.md) | TASK-1539 | Phương Anh | UC-03 cho đối tác, bút toán, kỳ, tài khoản, nguồn tiền, năm tài chính | US-04; issue #130 | DRAFT |
| 06 | [US-06-dinh-kem-tep](US-06-dinh-kem-tep/US-06-dinh-kem-tep.md) | TASK-1540 | Phương Anh | UC-05: đính kèm vào bút toán và đối tác, tệp trùng, hạn lưu trữ, sửa thông tin tệp | FIN-13, FIN-03, FIN-02 US-08 | DRAFT |
| 07 | [US-07-xem-tai-tep-va-tep-khong-doc-duoc](US-07-xem-tai-tep-va-tep-khong-doc-duoc/US-07-xem-tai-tep-va-tep-khong-doc-duoc.md) | TASK-1541 | Phương Anh | UC-06: xem, tải, nhãn số bản ghi, Không đọc được, Gắn bản sao | US-06 | DRAFT |
| 08 | [US-08-go-tep](US-08-go-tep/US-08-go-tep.md) | TASK-1542 | Phương Anh | UC-07; mục Tệp đã gỡ | US-06 | DRAFT |
| 09 | [US-09-kho-tep-va-dua-vao-luu-tru](US-09-kho-tep-va-dua-vao-luu-tru/US-09-kho-tep-va-dua-vao-luu-tru.md) | TASK-1543 | Phương Anh | UC-08 luồng thứ nhất: Kho tệp, đưa vào lưu trữ, tự lưu trữ khi khóa kỳ, xuất Excel | US-06, US-07; issue #132 | DRAFT |
| 10 | [US-10-huy-tep](US-10-huy-tep/US-10-huy-tep.md) | TASK-1544 | Phương Anh | UC-08 luồng hủy tệp | US-09; issue #132 | DRAFT |
| 11 | [US-11-xac-nhan-thay-doi-nhay-cam](US-11-xac-nhan-thay-doi-nhay-cam/US-11-xac-nhan-thay-doi-nhay-cam.md) | TASK-1545 | Phương Anh | UC-09: đối chiếu phần đã làm ở FIN-02 với đặc tả mới, sửa chỗ lệch | FIN-02 US-03, US-04, US-05 | DRAFT |
| 12 | [US-12-su-co-sua-du-lieu](US-12-su-co-sua-du-lieu/US-12-su-co-sua-du-lieu.md) | TASK-1546 | Trung Kiên | UC-11: bảng sự cố, màn hình, kết luận, xác nhận, trả lại, mốc mới | FIN-13, FIN-02 US-05 | DRAFT |
| 13 | [US-13-kiem-chuoi-nhat-ky-hang-dem](US-13-kiem-chuoi-nhat-ky-hang-dem/US-13-kiem-chuoi-nhat-ky-hang-dem.md) | TASK-1547 | Trung Kiên | UC-01 luồng kiểm hằng đêm, A11; xóa theo hạn lưu; điểm nối sau khôi phục sao lưu | US-12 | DRAFT |
| 14 | [US-14-lap-bao-cao-ngoai-le](US-14-lap-bao-cao-ngoai-le/US-14-lap-bao-cao-ngoai-le.md) | TASK-1548 | Trung Kiên | UC-10: lập và lưu báo cáo, năm mục | US-11, US-12, US-07, US-08, US-10 | DRAFT |
| 15 | [US-15-xem-va-xac-nhan-bao-cao-ngoai-le](US-15-xem-va-xac-nhan-bao-cao-ngoai-le/US-15-xem-va-xac-nhan-bao-cao-ngoai-le.md) | TASK-1549 | Trung Kiên | UC-10: màn Báo cáo ngoại lệ, xác nhận đã xem, in, điều kiện khóa kỳ (g) | US-14 | DRAFT |

## Thứ tự làm và việc làm song song

Bốn luồng, chạy song song được. Chủ dự án chốt ngày 30/12/2026: bốn story cuối (US-12 đến US-15) giao anh Trung Kiên, mười một story đầu do Phương Anh làm.

| Luồng | Người làm | Thứ tự | Ghi chú |
| --- | --- | --- | --- |
| A. Nhật ký | Phương Anh | US-01 → US-02 → (US-03 song song US-04) → US-05 | US-05 chờ trả lời issue #130 cho danh sách cuối |
| B. Tệp | Phương Anh | US-06 → (US-07 song song US-08) → US-09 → US-10 | US-09, US-10 chờ issue #132 cho phần tệp dùng chung |
| C. Xác nhận | Phương Anh | US-11 | Rà soát phần đã làm ở FIN-02, không phụ thuộc story khác của FIN-21 |
| D. Sự cố và báo cáo ngoại lệ | Trung Kiên | US-12 → US-13 → US-14 → US-15 | US-14 đọc dòng nhật ký do US-07, US-08, US-10, US-11 ghi: làm sau khi các story đó vào `develop`, hoặc làm trước và thêm các dòng đó sau |

Chỗ hai người chạm nhau: nút 'Mở dòng nhật ký' ở chi tiết sự cố (US-12) cần màn Nhật ký của US-02; mục Sổ của báo cáo (US-14) cần dòng nhật ký của tệp và của yêu cầu xác nhận.

Điểm phải giữ thứ tự giữa các luồng:

- Menu Quản trị, `paths.ts`, `system-tiles.ts`, `navigation.ts`: US-02 thêm mục đầu tiên; US-09, US-15, US-12 thêm mục của mình. Nhánh nào vào `develop` sau thì rebase khi có xung đột.
- Migration: mỗi story có migration riêng, đặt tên theo thời điểm tạo; hai luồng cùng sửa `stored_files` (B) hoặc `audit_logs` (A, C) thì story sau rebase rồi đặt lại thứ tự.
- US-12 đổi hành vi sự cố của FIN-13 (sự cố không còn tự đóng khi lần kiểm sau khớp); anh Trung Kiên làm cả hai phía, gắn với TASK-1310, TASK-1398.

Ước lượng số session (mỗi session một lần `/plan`, hoặc một lần `/work` kèm `/release` của một story):

| Việc | Phương Anh | Trung Kiên |
| --- | --- | --- |
| `/plan` | 11 | 4 |
| `/work` và `/release`, một session: US-01, US-07, US-08, US-10; US-13 | 4 | 1 |
| `/work` và `/release`, hai session: US-03, US-04, US-05, US-09; US-12, US-14, US-15 | 8 | 6 |
| US-11: hai session `/work`, một session `/release` (theo `plan.md` của story) | 3 | |
| US-02: ba session `/work`, một session `/release` (theo `plan.md` của story) | 4 | |
| US-06: năm session (theo `plan.md` của story) | 5 | |
| Tổng, chưa tính sửa theo review và bug QC | khoảng 35 | khoảng 11 |

US-05, US-07 đến US-10 chưa có `plan.md`; số của các story này là ước lượng lúc chia story.

## Việc để lại

| Từ story | Việc còn thiếu | Lý do | Story hoặc task nhận |
| --- | --- | --- | --- |
| US-13, US-07, US-11, US-14, US-15, US-12 | 15 tin Lark của bảng Tin do FIN-21 gửi (`quy-tac.md`, dòng 1 đến 15, 17) và các dòng của báo cáo ngoại lệ thuộc FIN-04 | FIN-04 chưa có trong code (TASK-1404) | US-16-tin-lark-cua-fin-21, chưa mở; mở khi TASK-1404 xong |
| US-05 | Phần Lịch sử thay đổi của các danh mục FIN-02 còn lại | Chờ issue #130 | US-17, chỉ mở nếu BA chọn mọi loại bản ghi |
| US-09, US-10 | Đưa vào lưu trữ, hủy tệp dùng chung bởi người chỉ có quyền ở một pháp nhân | Chờ issue #132 | Chính US-09, US-10, sau khi BA trả lời |

## Câu hỏi đang hỏi BA

- issue #130 ở finny-tai-lieu-ba: Release 0 phải có phần Lịch sử thay đổi ở những loại bản ghi nào.
- issue #131 ở finny-tai-lieu-ba: tên tiếng Việt của loại đối tượng và của từng trường lấy theo nguồn nào.
- issue #132 ở finny-tai-lieu-ba: người có quyền ở một pháp nhân có lưu trữ, hủy được tệp dùng chung không.
- issue #133 ở finny-tai-lieu-ba: tên hiển thị của các thao tác đã có trong code mà Danh sách thao tác không nêu.
- issue #134 ở finny-tai-lieu-ba: màn Nhật ký, Kho tệp: câu báo thiếu quyền hiện tại chỗ hay sau khi về Trang chủ.
- issue #135 ở finny-tai-lieu-ba: dòng để trống cột Phân hệ thì ai xem được giá trị trước, giá trị sau.
- issue #136 ở finny-tai-lieu-ba: nút "Mở bản ghi" với bản ghi không có trang chi tiết riêng và bản ghi của pháp nhân khác.
- issue #137 ở finny-tai-lieu-ba: cột Bản ghi bị tác động của dòng cũ hiện tên lúc ghi hay tên hiện tại.
- issue #138 ở finny-tai-lieu-ba: có cần ô lọc lấy hay không lấy dòng của pháp nhân đã ngừng hoạt động.

Đã báo QC ở TASK-1399 ngày 30/12/2026.
