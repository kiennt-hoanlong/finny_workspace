# TC-14: hộp xác nhận và phím Enter; năm đã xem trước khóa kỳ

Last run: 2026-12-28 (frontend `test:ci`; backend `test:e2e` các tệp fiscal-years, period-lock, period-locks, balance-reconciliation, catalogue-usage)
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: docs/product/release-0/fin-02 và fin-13, các mục ở sources của story -->

"Không làm" nghĩa là: trình duyệt không gửi lệnh ghi nào, hộp vẫn mở. "Câu 4a" là mã `FISCAL_YEAR_HAS_DATA` (409), "câu QT-93 h" là mã `FISCAL_YEAR_FIELD_LOCKED` (409); cả hai không lưu gì. "Xem trước" là `GET /accounting-periods/:id/lock-preview`, tức mở hộp Khóa kỳ.

Dữ liệu chung: KTT là Kế toán trưởng ở Hoàn Long. "Năm trống" là năm chưa có bút toán, lựa chọn chính sách và kỳ từng khóa. Case C1 chạy bằng test của frontend, case C2 bằng test e2e của backend trên Postgres thật.

| Kỹ thuật | Đối tượng | Case |
| --- | --- | --- |
| Bảng quyết định | Hộp (Khóa kỳ, Mở lại kỳ, ba hộp dùng chung) × phím (Enter ở ô chỉ đọc, Enter ở ô Lý do, Enter ở nút, Esc) × bấm nút | H01 đến H05, E01 đến E05 |
| Hồi quy | Hộp và biểu mẫu giữ Enter | R01, R02 |
| Bảng quyết định | Thứ sinh lượt (xem trước, lệnh khóa bị từ chối) × thao tác (xóa, đổi ngày, đổi kỳ đầu tiên) | H10 đến H12, E10 |
| Phân vùng | Năm trống; có kỳ từng khóa; có bút toán nháp, ghi sổ, đã hủy; bút toán từng ở kỳ của năm | H10, H14, E12, R10 đến R13 |
| Phạm vi ghi | Chỉ lượt của kỳ trong năm bị xóa; lượt của năm khác, lượt hằng đêm giữ nguyên; lượt có dòng lệch của năm khác không bị xóa | E11, E14, R16 |
| Đồng thời | Xem trước và xóa năm cùng lúc | E13 |
| Lỗi database | Khóa ngoại khác chặn xóa kỳ, xóa năm | R14 đến R17 |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | mục 2.3 dòng 8 | C1. Hộp Khóa kỳ đủ sáu điều kiện, con trỏ ở ô Kỳ; bấm Enter; rồi bấm nút Khóa kỳ | Enter: không làm. Bấm nút: gửi một lệnh khóa, hộp đóng, có câu báo | PASS | artifacts/H01-buoc-1-enter-khong-khoa-ky.png, artifacts/H01-buoc-2-bam-nut-khoa-duoc.png |
| H02 | mục 2.3 dòng 8 | C1. Hộp Mở lại kỳ đã nhập lý do, con trỏ ở ô Thao tác; bấm Enter; rồi bấm nút Mở lại kỳ | Enter: không làm, hộp mật khẩu không mở. Bấm nút: hộp mật khẩu mở | PASS | artifacts/H02-buoc-1-enter-khong-mo-lai.png, artifacts/H02-buoc-2-bam-nut-hoi-mat-khau.png |
| H03 | QT-93 d | C1. ConfirmQuestionDialog (Xóa loại tiền): con trỏ ở nút Không, bấm Enter; mở lại, bấm nút Xóa | Enter: hộp đóng, `onConfirm` không chạy. Bấm nút: `onConfirm` chạy một lần | PASS | |
| H04 | QT-93 d | C1. Như H03 với AccountConfirmDialog (Ngừng dùng tài khoản) | Như H03 | PASS | |
| H05 | QT-93 d | C1. Như H03 với FiscalYearConfirmDialog (Xóa năm tài chính) | Như H03 | PASS | |
| E01 | mục 2.3 dòng 8 | C1. Hộp Khóa kỳ và hộp Mở lại kỳ: gõ một dòng ở ô Lý do, bấm Enter, gõ tiếp | Không làm; ô Lý do có hai dòng | PASS | |
| E02 | 4.4 Mở lại 3a | C1. Hộp Mở lại kỳ, lý do trống, bấm nút Mở lại kỳ | Câu báo bắt buộc ở ô Lý do; hộp mật khẩu không mở | PASS | |
| E03 | QT-93 d | C1. Hai hộp: bấm Esc; mở lại, bấm Không | Hộp đóng cả hai lần, không gửi lệnh nào | PASS | |
| E04 | câu hỏi 1 | C1. Hộp Khóa kỳ đủ điều kiện: Tab tới nút Khóa kỳ rồi bấm Enter | Gửi một lệnh khóa (tính là bấm nút) | PASS | |
| E05 | 4.4 3i | C1. Hộp Khóa kỳ còn điều kiện chưa đạt: bấm Enter ở ô Kỳ | Không làm; nút Khóa kỳ vẫn mờ | PASS | |
| R01 | FIN-01 | C1. Hộp nhập mật khẩu của Mở lại kỳ: gõ mật khẩu, bấm Enter | Như trước khi sửa: gửi lệnh mở lại | PASS | |
| R02 | mục 2.3 dòng 8 | C1. Biểu mẫu Sửa năm tài chính: bấm Enter ở ô một dòng. Hộp Gửi Tổng giám đốc xác nhận (không có ô một dòng): Enter ở ô Lý do, rồi Enter ở nút Gửi | Như trước khi sửa: lưu; ô Lý do xuống dòng, nút Gửi thì gửi | PASS | |
| H10 | 4.3 luồng sửa 4 | C2. Năm 2026 trống; KTT xem trước kỳ 1; xóa năm | 204; năm và 12 kỳ mất; lượt Khóa kỳ của năm bị xóa, không còn trong `GET` lịch sử đối soát, mở chi tiết trả 404 | PASS | artifacts/H10-buoc-1-xoa-duoc-nam-da-xem-truoc-khoa-ky.png |
| H11 | 4.3 luồng sửa 1 | C2. Như H10 nhưng đổi ngày sang năm dương lịch 2027 | 200; kỳ sinh lại theo ngày mới; lượt còn, `periodId` rỗng, có trong `GET` lịch sử đối soát và mở được chi tiết | PASS | |
| H12 | 4.3 luồng sửa 1 | C2. Năm đầu tiên trống; xem trước kỳ 1; đổi kỳ đầu tiên sang 07/2026 | 200; kỳ 1 đến 6 Đã khóa sẵn; `firstPeriodStart` của công ty đổi; lượt còn, `periodId` rỗng | PASS | |
| H13 | QT-15 c | C2. Năm có một bút toán nháp; đọc danh sách và chi tiết năm | `areDatesLocked` và `isFirstPeriodLocked` là `true`; năm trống cạnh đó là `false` | PASS | |
| H14 | issue #16 | C1, C2. Mở hộp Sửa: (1) có bút toán, ô kỳ đầu tiên bị khóa; (2) có bút toán, không có ô kỳ đầu tiên hoặc ô chưa bị khóa; (3) chỉ có kỳ từng khóa, năm đầu tiên; (4) như 3, năm khác; (6) không ô nào khóa; và năm có cả bút toán lẫn kỳ từng khóa | Đúng từng chữ câu của issue #16 cho từng dòng; có cả hai thì ra câu bút toán; dòng 6 không hiện câu nào | PASS | |
| E10 | QT-55 d | C2. Năm trống; KTT gửi lệnh khóa kỳ 2 khi kỳ 1 còn mở (bị từ chối, đã sinh lượt); xóa năm; làm lại với đổi ngày | 204 và 200; không kỳ nào có lịch sử khóa; xóa năm thì lượt bị xóa, đổi ngày thì lượt còn, `periodId` rỗng | PASS | |
| E11 | QT-58 | C2. Năm 2026 và 2027 trống, mỗi năm xem trước hai kỳ; công ty có một lượt Hằng đêm; xóa năm 2027 | Chỉ hai lượt của năm 2027 bị xóa; lượt của năm 2026 còn và giữ `periodId`; lượt Hằng đêm không đổi | PASS | |
| E12 | QT-16 a, QT-15 c | C2. Năm có kỳ 1 đã khóa (có lượt Khóa kỳ) và đã xem trước kỳ 2; xóa năm; rồi đổi ngày | Câu 4a; câu QT-93 h; mọi lượt giữ nguyên `periodId` | PASS | artifacts/E12-buoc-1-nam-co-ky-tung-khoa-khong-xoa.png |
| E13 | QT-16 | C2. Năm trống; gửi cùng lúc 5 lần xem trước kỳ 1 và một lệnh xóa năm | Lệnh xóa trả 204 hoặc 409, không 500; xem trước trả 200 hoặc 404, không 500; không trả câu 4a vì năm trống; năm đã xóa thì không còn lượt nào của nó | PASS | |
| E14 | QT-58 | C2. Năm 2026 và 2027 trống; ba lượt xem trước ở năm 2027: một lượt tìm ra dòng lệch ở kỳ của năm 2026, một lượt đã đóng dòng lệch của một lượt Hằng đêm cũ, một lượt không có dòng nào; xóa năm 2027 | 204; hai lượt đầu còn, `periodId` rỗng; lượt thứ ba bị xóa; hai dòng lệch không đổi | PASS | |
| E15 | QT-58 | C2. Năm trống; xem trước kỳ 1; đổi ngày sang năm 2027; rồi xóa năm | 204; lượt đã thả khi sửa còn nguyên, `periodId` rỗng | PASS | |
| R10 | 4.3 4a | C2. Năm có một bút toán nháp, chưa có kỳ từng khóa; xóa năm | Câu 4a nêu năm; năm, kỳ, bút toán còn nguyên | PASS | |
| R11 | QT-93 h | C2. Như R10; đổi năm; đổi ngày; đổi kỳ đầu tiên (ba lệnh) | Câu QT-93 h cả ba lần; không kỳ nào đổi | PASS | |
| R12 | QT-16 a | C2. Như R10, R11 với bút toán đã ghi sổ, rồi với bút toán đã hủy | Như R10, R11 | PASS | |
| R13 | QT-15 c | C2. Bút toán của năm 2027 có dòng `journal_entry_revisions` trỏ tới kỳ 3 của năm 2026 (test chèn thẳng: luồng Sửa thẳng hiện không cho đổi sang năm khác); đã xem trước kỳ 3; xóa và đổi ngày năm 2026 | Câu 4a; câu QT-93 h; lượt giữ nguyên `periodId` | PASS | |
| R14 | lưới cuối | C2. Năm trống; test chèn thẳng một dòng `account_balances` cho kỳ 1; xóa năm; đổi ngày | Câu 4a; câu QT-93 h; không 500; năm và kỳ còn nguyên | PASS | |
| R15 | lưới cuối | C2. Năm trống; gửi lệnh sửa với `taxNoticeFileId` không có trong kho tệp | Như trước khi sửa, không bị đổi thành câu QT-93 h | PASS | |
| R16 | 4.3 luồng sửa 4 | C2. Năm 2025 lệch số dư; năm 2026 chưa có bút toán, đã xem trước kỳ 1 nên có dòng lệch mang sang, mỗi dòng gắn một tệp; xóa năm 2026 | 204; dòng lệch ở kỳ của năm 2026 mất cùng ghi chú và phần gắn tệp; dòng lệch của năm 2025, tệp gắn với nó và tệp gốc trong kho còn nguyên | PASS | |
| R17 | 4.3 luồng sửa 1 | C2. Năm đầu tiên chưa có bút toán, còn dòng lệch của lần đối soát cũ; đổi ngày, đổi kỳ đầu tiên | 200, sửa được | FAIL: trả câu QT-93 h. E2e chỉ chốt không 500 và không mất năm, kỳ, lượt, dòng lệch | |
