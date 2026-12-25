# Báo cáo bước 01 SPEC của TASK-1263

"[FIN-02] Cập nhật theo rà nghiệp vụ kế toán 23/12, issue #79". Ngày lập: 24/12/2026. Trạng thái: chờ chủ dự án duyệt, chưa /plan, chưa /work.

## 0. Tóm tắt

- Đối chiếu trên: develop `0cbed5f` (nhánh `feature/TASK-1263/cap-nhat-theo-ra-nghiep-vu-23-12`), worktree chỉ đọc của PR #149 (US-11) và PR #150 (US-10), repo BA bản `69a453d` (đặc tả FIN-02 bản `4ff10ef`, tệp nạp sẵn bản `8d57d9a`), issue #48, #62 đến #77, #79.
- Số liệu của #79 đã tự kiểm bằng script so theo trường: khớp cả năm bộ dữ liệu (197 tài khoản, 164 dòng gắn, 87 dòng của 56 nghiệp vụ mẫu, 93 dòng nối, 22 dòng tra còn trống). Không thấy tham chiếu chéo nào trỏ tới tài khoản không tồn tại.
- Phát hiện làm đổi phạm vi:
  1. Bản tệp trên develop và trên hai PR cũ hơn bản mà #79 lấy làm mốc. Giữa hai bản còn commit `fa60771` của BA (thêm ba cột, đổi tính chất số dư của 1381, 1383, 3381, 3387). Phần này #79 không liệt kê, nó nằm ở issue #77 (FIN-13) mục "Chỉ đổi dữ liệu nạp sẵn", nhưng là dữ liệu của bảng tài khoản FIN-02. Chưa nhánh nào thêm ba cột này.
  2. Release 0 chưa có chức năng lập hay xem B01, B02, B03. Năm việc của #79 (3, 4, 7, 8, 9 ý b, c) là quy tắc tính số báo cáo, hiện chưa có nơi dùng.
  3. FIN-13 đã có `CatalogueUsageService` cho FIN-02 hỏi bút toán và số dư, nhưng chưa module FIN-02 nào gọi. Các phép kiểm nền ở mục "Việc để lại, chờ bút toán và sổ cái" vẫn chưa làm, trong khi việc 1, 14, 18, 25 của #79 sửa chính các phép kiểm đó.
  4. Xóa 4131 phụ thuộc code FIN-13: quy tắc ngoại tệ của bút toán còn gắn cứng 4131. Xóa trước khi FIN-13 làm xong #77 việc 8 thì bút toán đánh giá lại không lập được.
  5. Việc 14 có một mâu thuẫn trong đặc tả (xem F, BA-6).

## A. Bảng từng việc

Cách ghi phân loại: ĐÃ CÓ, CHƯA CÓ, CÓ MỘT PHẦN, PHỤ THUỘC #149, PHỤ THUỘC #150, THUỘC FIN-13, CHƯA CÓ NƠI DÙNG, CẦN BA TRẢ LỜI. "Đã có trong PR" nghĩa là code đã nằm trong PR đang mở, TASK-1263 chỉ kiểm lại sau khi PR merge. Đường dẫn tính từ gốc repo; `pr149/`, `pr150/` là worktree của hai PR.

### A1. Năm bộ dữ liệu nạp sẵn

| # | Dữ liệu | Số liệu #79, đã tự kiểm | Phân loại | Bằng chứng | Việc phải làm |
| --- | --- | --- | --- | --- | --- |
| 1 | `nap-san-tai-khoan-tt99.csv` | Khớp: 195 thành 197 tài khoản; bỏ 4131, 4132; thêm 5112, 5118, 215121, 215122; đổi 8 dòng (1282, 1288, 344, 511, 3348, 3523, 521, 82112). So với develop còn thêm: 3 cột mới và 4 tài khoản đổi tính chất số dư (commit `fa60771`) | CHƯA CÓ; đụng tệp với #149; phần bỏ 4131 chờ FIN-13 | `finny_be/prisma/seed-data/nap-san-tai-khoan-tt99.csv` (18 cột, 195 dòng); `pr149/...tt99.csv` (17 cột); `finny_be/prisma/schema.prisma:1339-1398` (model Account chưa có ba thuộc tính) | Thêm ba thuộc tính; migration dữ liệu theo mục D; chép tệp mới |
| 2 | `nap-san-dong-gan-chi-tieu.csv` | Khớp: 155 thành 164; thêm 9; đổi 12 (2 chuyển chỉ tiêu, 2 đổi kỳ hạn, 8 đổi cách lấy số); 28 chỉ tiêu chưa có dòng gắn, có 125, không có 165 | PHỤ THUỘC #150 | Tệp chỉ có ở `pr150/finny_be/prisma/seed-data/` (155 dòng, trùng bản `fa60771`); migration `pr150/.../20261223090100_fin02_seed_report_lines` | Migration sửa 12 dòng, thêm 9 dòng sau khi #150 merge |
| 3 | `nap-san-nghiep-vu-mau.csv` | Khớp: 87 dòng, 56 nghiệp vụ; đổi 29 dòng của 24 nghiệp vụ; NV051 dòng 1 thêm diễn giải. Mọi tài khoản trong tệp mới đều là tài khoản chi tiết nhất | CHƯA CÓ | `finny_be/prisma/seed-data/nap-san-nghiep-vu-mau.csv`; trên database develop có 29 dòng `sample_entry_lines` trỏ 111, 112, 334 (đã truy vấn trên database thử) | Migration sửa 29 dòng; chép tệp mới |
| 4 | `nap-san-mau-bao-cao.csv` | Khớp: đổi 1 dòng (B01 411: Dòng tổng thành Không, bỏ công thức) | PHỤ THUỘC #150 | Develop còn tệp 4 cột; `pr150/...mau-bao-cao.csv` khác bản BA đúng 1 dòng | Migration sửa `report_lines` của B01 411 |
| 5 | Bảng 4.19b | Khớp: 84 thành 93; bỏ 2 dòng 413; thêm 11 dòng; số thứ tự 1 đến 93 liền nhau, không trùng khóa | PHỤ THUỘC #150 | `finny_be/prisma/seed-data/nap-san-anh-xa-luu-chuyen-tien.csv` (84 dòng, #150 không đổi); migration `pr150/.../20261223090200_fin02_seed_cash_flow_mappings` | Migration bỏ 2, thêm 11; chép tệp mới |

Ghi chú kiểm chéo: bảng tra tính lại theo QT-30 c từ tệp mới khác bản nạp của #149 đúng 8 dòng (334, 3524, 821, 413, 5112, 5118, 1368, 3368); số dòng trống từ 28 còn 22, khớp nghiệm thu 4.6 dòng 20 (với điều kiện 4111 ra 4111 theo QT-07 c, đã đúng ở #149). Tệp `nap-san-tai-khoan-misa.csv` của #149 trùng bản BA (118 dòng).

### A2. 29 việc sửa code

| Việc | Ý | Phân loại | Bằng chứng | Việc phải làm |
| --- | --- | --- | --- | --- |
| 1 | Hộp hỏi 4d khi tài khoản cấp trên đã có bút toán | CHƯA CÓ | `finny_be/src/modules/accounts/account-writes.service.ts:338-380` (`composeNewAccount` không kiểm bút toán; cả câu chặn cũ cũng chưa từng có); FIN-13 đã có `hasLiveEntry` ở `finny_be/src/modules/journal/catalogue-usage.service.ts:62` | Kiểm bút toán của cấp trên, trả mã lỗi cần xác nhận, hộp hỏi "Thêm", "Không" ở frontend |
| 1 | Số ghi thẳng trên sổ, bảng cân đối; Nháp phải chọn lại tài khoản | THUỘC FIN-13 | Xem mục B | Không làm |
| 2 | Chặn 4d1 theo nguồn tiền, hai câu | CHƯA CÓ | `account-writes.service.ts:338-380`; quy tắc đọc nguồn tiền đã có cho nhánh 1c ở `finny_be/src/modules/accounts/account-cash-use.rules.ts` | Thêm phép kiểm trước 4d, hai câu báo |
| 3 | Dòng gắn cấp trên không lấy số của tài khoản con có dòng gắn riêng | CHƯA CÓ NƠI DÙNG; CẦN BA TRẢ LỜI (BA-1) | Không tệp nào ngoài module `report-lines` của #150 đọc `report_line_accounts` (đã grep `finny_be/src`, `finny_fe/src`, `packages/shared/src`) | Không làm ở Release 0 nếu BA đồng ý |
| 4 | Chỉ tiêu 24 không lấy bút toán đánh giá lại thuần | CHƯA CÓ NƠI DÙNG | Như việc 3 | Như việc 3 |
| 5 | Bỏ 4131, 4132 khỏi danh mục | CHƯA CÓ | `finny_be/prisma/migrations/20261217090000_fin02_seed_accounts/migration.sql:446-449` | Mục D, migration M2 |
| 5 | Bỏ chỗ gắn cứng 4131 | THUỘC FIN-13 | `finny_be/src/modules/journal/journal-issue.currency.rules.ts:38` | Không làm |
| 5 | Ví dụ 4132 thành 136, 4131 thành 515 | CHƯA CÓ (chỉ dữ liệu thử) | `finny_be/test/account-regulations.e2e-spec.ts:136`, `finny_be/src/modules/notifications/policy-notice-templates.spec.ts:84` và 5 tệp test khác tự tạo tài khoản 4132 | Đổi ví dụ trong test của FIN-02 khi tiện |
| 5 | Bảng nối không còn dòng vào chỉ tiêu 61 | PHỤ THUỘC #150 | Dữ liệu số 5 | Migration M5 |
| 6 | a: lưỡng tính theo ô Tính chất số dư, kể cả tài khoản con | PHỤ THUỘC #150 | `pr150/packages/shared/src/report-line-rules.ts:20-28` (danh sách 7 số hiệu ghi cứng) | Đọc `balanceNature`; chuyển dữ kiện tài khoản vào hàm quy tắc dùng chung cho backend và biểu mẫu |
| 6 | a: tài khoản con mới lấy sẵn Tính chất số dư của cấp trên | ĐÃ CÓ | `finny_fe/src/features/account/account-view.ts:81` | Không |
| 6 | b: "từng đối tượng" gồm đối tác và nhân viên | ĐÃ CÓ ở phần khai báo; phần tính số CHƯA CÓ NƠI DÙNG | `pr150/finny_fe/src/i18n/locales/vi/report-line.json` (khóa `method.DEBIT_BALANCE_BY_OBJECT`) | Không |
| 6 | c: cách từng tài khoản chi tiết theo cột | PHỤ THUỘC #150; cần thuộc tính mới | `pr150/packages/shared/src/report-line-rules.ts:30-31, 60-68` (chỉ 333) | Đọc thuộc tính mới |
| 6 | d: câu 5b cho tài khoản ở ý c | PHỤ THUỘC #150 | `report-line.json`, khóa `REPORT_LINE_ACCOUNT_METHOD_NOT_ALLOWED` chỉ có một câu | Thêm câu thứ hai |
| 6 | e: tài khoản con lấy ba cột theo cấp trên | CHƯA CÓ | `schema.prisma:1339-1398`; `account-writes.service.ts:365-379` | Thêm thuộc tính, gán khi thêm tài khoản con |
| 7 | Dư Nợ, Dư Có ra số âm kèm cảnh báo | CHƯA CÓ NƠI DÙNG | Như việc 3 | Như việc 3 |
| 8 | Nhận ra bút toán kết chuyển theo dòng ghi vào 911 | CHƯA CÓ NƠI DÙNG | Như việc 3 | Như việc 3 |
| 9 | a: ô Kỳ hạn theo cột | PHỤ THUỘC #150 | `pr150/packages/shared/src/report-line-rules.ts:71-97` (11 số hiệu và 1281 ghi cứng) | Đọc thuộc tính mới |
| 9 | b, c: ngày đến hạn, trừ dòng hạn sớm nhất | CHƯA CÓ NƠI DÙNG; ô Hạn thanh toán THUỘC FIN-13 (#77 việc 14) | Như việc 3 | Không làm |
| 9 | d: hai câu 5e | PHỤ THUỘC #150 | `report-line.json`: câu thứ nhất đã đúng; câu Tương đương tiền còn "Chỉ tài khoản 1281 chọn được…" | Đổi câu thứ hai, thêm số hiệu vào câu |
| 10 | 5c, 5f, 5g, 5h, 5i, 6b, ô Tài khoản, nút "Xóa" | PHỤ THUỘC #150 (đã có trong PR) | `pr150/finny_be/src/modules/report-lines/report-line-account.rules.ts:38-118`; `report-line.json` phần `error` | Kiểm lại sau merge |
| 11 | a: dòng cảnh báo vàng cuối năm | CHƯA CÓ | `finny_be/src/modules/period-locks/period-lock.service.ts:97-130` (preview chỉ có dòng tiền Chưa phân loại); module journal chưa có hàm đọc số dư theo loại tài khoản | Hàm đọc mới (xem E8), thêm dòng vào hộp khóa kỳ |
| 11 | b: kỳ nhập bù vẫn hiện sáu điều kiện, dòng báo cáo ngoại lệ Đạt | ĐÃ CÓ | `finny_be/src/modules/period-locks/lock-conditions.rules.ts:44-49, 79-93` | Không |
| 12 | Bỏ bước mang số dư khi khóa kỳ cuối năm; mở năm tính số dư đầu năm | ĐÃ CÓ ở FIN-02; phần số dư THUỘC FIN-13 | `period-lock.service.ts:190-260` không có bước mang số dư; FIN-13 không lưu số dư đầu kỳ mà cộng dồn mọi kỳ trước (`finny_be/src/modules/journal/account-ledger.service.ts:188-215`) | Chỉ sửa sơ đồ trong tài liệu |
| 13 | a: bút toán năm nhập bù vẫn sửa, hủy được | THUỘC FIN-13 | Xem mục B | Không làm |
| 13 | b: năm có kỳ từ 01/2027 vẫn bị nhắc | ĐÃ CÓ | `finny_be/src/modules/period-locks/weekly-reminder.rules.ts:42-49`; `packages/shared/src/payroll-import.ts:15` | Không |
| 13 | c: pháp nhân ngừng hoạt động không nhắc, mốc 90 ngày theo lịch | ĐÃ CÓ | `weekly-reminder.rules.ts:42-49` (không đếm lại, chỉ không gửi trước ngày hoạt động lại); `weekly-reminder-job.service.ts:80-84` (bỏ qua pháp nhân ngừng hoạt động); test `weekly-reminder.rules.spec.ts:87-94` | Sửa lời chú thích cho khớp |
| 14 | Khóa lựa chọn khi đã Áp dụng cho năm và có bút toán ghi sổ | CHƯA CÓ; CẦN BA TRẢ LỜI (BA-6) | `finny_be/src/modules/accounting-policies/policy-reads.service.ts:147` (`isLocked: false`); `policy-writes.service.ts:73-108` (áp dụng lưu giá trị đề xuất), `:143-150` (chưa áp dụng thì không sửa được); FIN-13 có `yearHasPostedEntry` (`catalogue-usage.service.ts:76`) | Tính `isLocked`, chặn khi sửa; cách sửa trước khi áp dụng chờ BA |
| 15 | a: tròn 15 tháng cũng chặn, câu mới | CHƯA CÓ | `finny_be/src/modules/fiscal-years/fiscal-year.rules.ts:99-101` (so sánh lớn hơn); `finny_fe/src/i18n/locales/vi/fiscal-year.json:136` | Đổi phép so sánh, đổi chữ |
| 15 | b: ngày gợi ý | CÓ MỘT PHẦN | `fiscal-year.rules.ts:87-110`: gợi ý năm ngắn lấy quý của ngày kết thúc, đặc tả lấy quý của ngày bắt đầu cộng 12 tháng | Sửa cách tính |
| 15 | c: thứ tự kiểm, mỗi ô một câu | CÓ MỘT PHẦN | `fiscal-year.rules.ts:163-171`: trả một vi phạm duy nhất | Trả vi phạm theo từng ô |
| 15 | d: chữ ô chế độ kế toán | CHƯA CÓ | `fiscal-year.json:18` chỉ có "Thông tư 99" | Thêm chữ cho năm bắt đầu trước 01/01/2026 |
| 15 | e: đổi ô Năm | CÓ MỘT PHẦN | `finny_fe/src/features/fiscal-year/fiscal-year-view.ts:99-106`: năm đầu đúng; năm sau đang dời cả hai ngày | Giữ ngày bắt đầu, ngày kết thúc đủ 12 tháng |
| 16 | Tin mở lại kỳ gửi mọi người giữ vai Kế toán trưởng | CHƯA CÓ | `finny_be/src/modules/notifications/control-recipients.service.ts:165-185` (lấy `company.chiefAccountant`) | Chọn theo vai trò, trừ người mở |
| 17 | Bỏ gửi email bù khi Lark lỗi | CHƯA CÓ NƠI DÙNG | `finny_be/src/modules/notifications/cash-notice-templates.ts:122` ("Lark notices go by email until Lark is connected"); không có code gửi Lark | Không làm; làm cùng FIN-04 |
| 18 | a: nguồn tiền ngoại tệ, kiểm lại khi xác nhận | CHƯA CÓ | `finny_be/src/modules/cash-sources/cash-source-writes.service.ts:297` (phép kiểm số dư chưa làm); FIN-13 có `readFundSourceBalances` trả cả hai số dư (`catalogue-usage.service.ts:143`) | Làm phép kiểm nền và phần mới |
| 18 | b: tài khoản còn số dư nguyên tệ | CHƯA CÓ | `finny_be/src/modules/accounts/account-status.service.ts:44` (chờ FIN-13); FIN-13 có `findAccountRemainders` (`catalogue-usage.service.ts:103`) | Phụ thuộc E2 |
| 18 | c: câu 3b, 3j | CHƯA CÓ | `finny_fe/src/i18n/locales/vi/cash-source.json:163-164` | Đổi chữ ở mọi file locale |
| 19 | Tệp xuất MISA: số chứng từ gốc, 4 cột | THUỘC FIN-13 | Xem mục B | Không làm |
| 20 | Điều kiện nhắc đối tác mới | THUỘC FIN-13 | Xem mục B | Không làm |
| 21 | a: dải NV001 đến NV103, mã từ NV104, câu 4a1 | CHƯA CÓ | `finny_be/src/modules/sample-entries/sample-entry.rules.ts:132-141` | Sửa mã điền sẵn, thêm phép chặn và mã lỗi |
| 21 | b: câu 4a | CHƯA CÓ | `finny_fe/src/i18n/locales/vi/sample-entry.json:124` | Đổi chữ |
| 21 | c: ô Chỉ tiêu lưu chuyển tiền | PHỤ THUỘC #150 (đã có trong PR) | `pr150/finny_fe/src/features/sample-entry/components/sample-entry-cash-flow.tsx`; `pr150/.../vi/sample-entry.json:111-113` | Kiểm lại sau merge |
| 21 | d: ví dụ NV057 thành NV104 | Chỉ dữ liệu thử | | Đổi trong test khi sửa ý a |
| 22 | a: quy tắc ngoại tệ xét trước bảng nối | THUỘC FIN-13 | Xem mục B | Không làm |
| 22 | b đến f | PHỤ THUỘC #150 (đã có trong PR) | `pr150/finny_fe/src/i18n/locales/vi/cash-flow-mapping.json` (các khóa `CASH_FLOW_MAPPING_TAKEN`, `_LINE_NOT_MAPPED`, `_ACCOUNT_INACTIVE`, `_ENTRY_INACTIVE`, `_LOCKED`, `dialog.deleteConsequence`, `notice.*`, `column.updatedBy`) | Kiểm lại sau merge |
| 23 | a: giá trị nạp sẵn của bảng tra | PHỤ THUỘC #149 | `pr149/finny_be/prisma/migrations/20261223090100_fin02_seed_misa_accounts/migration.sql` (lệch 8 dòng, đã so bằng script) | Migration M6 |
| 23 | b đến e | PHỤ THUỘC #149 (đã có trong PR) | `pr149/finny_fe/src/i18n/locales/vi/misa-account.json` (`page.missing`, `page.noneMissing`, `filter.search`, `dialog.title`, `MISA_ACCOUNT_FINNY_UNUSABLE_SUBSTITUTE`, `MISA_ACCOUNT_CHANGED`) | Kiểm lại sau merge; dòng đếm phải ra 22 |
| 24 | a: lời nhắc còn hiện sau nhập bù | CHƯA CÓ | `finny_be/src/modules/numbering-rules/numbering-reads.service.ts:101, 256-263` | Đổi điều kiện |
| 24 | b: bút toán nhập bù không khóa quy tắc số bút toán | ĐÃ CÓ | `numbering-reads.service.ts:221-252` | Không |
| 24 | c: chặn thành phần trùng khi gõ, dán | ĐÃ CÓ | Commit `cf904998`; `finny_fe/src/i18n/locales/vi/numbering-rule.json:156-160` | Không |
| 25 | a: không bỏ trống Khách hàng khi dự án đã có bút toán | CHƯA CÓ | `finny_be/src/modules/projects/project.rules.ts:92-106` | Thêm phép chặn và câu |
| 25 | b: ngày kết thúc bằng ngày bắt đầu, câu 3b | CÓ MỘT PHẦN | `project.rules.ts:100` đã cho bằng nhau; `finny_fe/src/i18n/locales/vi/project.json:150` còn chữ cũ | Đổi chữ |
| 26 | a: hạng mục không được trừ | CÓ MỘT PHẦN | `finny_be/src/modules/expense-items/expense-item.rules.ts:134-150, 214-218`: đã chặn, dùng chung câu "ba mục" | Câu riêng "hai mục" cho hạng mục không được trừ |
| 26 | b, c: câu 5e, Xóa 2b | CHƯA CÓ | `finny_fe/src/i18n/locales/vi/expense-item.json:160, 172` | Đổi chữ |
| 27 | PCT là mẫu tự thiết kế | CHƯA CÓ | `finny_be/prisma/migrations/20261223140000_fin02_seed_voucher_types/migration.sql:12-20` (`isCustomForm` là false); cảnh báo chỉ hiện khi bật ô này (`voucher-type-writes.service.ts:231`) | Migration M0 |
| 28 | Câu báo bốn ô tệp | CHƯA CÓ; CẦN BA TRẢ LỜI một phần (BA-5) | `finny_be/src/modules/files/file-uploads.service.ts:39-58` (không kiểm đuôi, nội dung); không có thuộc tính `accept` ở frontend | Kiểm đuôi và nội dung, hai câu chung. Dùng lại `detectDocumentType` ở `finny_be/src/storage/document-type.ts` (đã có, FIN-02 chưa gọi) |
| 29 | Nút của mục đang chờ xác nhận mờ, có chữ khi di chuột | ĐÃ CÓ (chưa chạy màn hình) | `finny_fe/src/i18n/locales/vi/accounting-policy.json:170`; `cash-source.json:55` | Rà ở /plan |
| 29 | Năm có đề nghị sửa ngày phát hành đang chờ thì cả năm không sửa được | CÓ MỘT PHẦN | `finny_be/src/modules/fiscal-years/fiscal-year-writes.service.ts:646-663` (chỉ chặn khi đổi tiếp ngày phát hành hoặc tệp) | Chặn mọi ô khi đang chờ |
| 29 | Ô tìm cắt khoảng trắng, để trống hiện lại danh sách | CÓ MỘT PHẦN | Đã có ở `finny_fe/src/features/account/search-params.ts:33`, `sample-entry/search-params.ts:65`, `voucher-type/search-params.ts:38`; các màn khác chưa rà | Rà từng màn ở /plan |
| 29 | Lọc cũng giữ cấp trên | Cây tài khoản CHƯA CÓ; hạng mục chi phí ĐÃ CÓ; chỉ tiêu báo cáo đã có trong #150 | `finny_be/src/modules/accounts/account.rules.ts:123-144`; `finny_fe/src/features/expense-item/expense-item-view.ts:70-86`; `pr150/finny_fe/src/features/report-line/report-line-view.ts:49` | Sửa cây tài khoản |
| 29 | Dòng gắn, dòng nối không chặn ngừng dùng tài khoản | ĐÃ CÓ | `finny_be/src/modules/accounts/account-catalog-use.rules.ts`; issue #72 | Không |
| 29 | Phạm vi mặc định Riêng khi cấp trên riêng, ô không khóa | ĐÃ CÓ | `finny_fe/src/features/account/account-view.ts:74-76`; `account-form-fields.tsx:48-63`; `account-writes.service.ts:353-355` | Không |
| 29 | Ô Bắt buộc nguồn tiền chỉ hiện ở nhóm 111, 112 | CHƯA CÓ | `finny_fe/src/features/account/components/account-switch-fields.tsx:36-45` | Ẩn ô ở tài khoản ngoài nhóm |
| 29 | Hộp hỏi 4e chỉ khi thêm | ĐÃ CÓ | `account-writes.service.ts:147-150` (chỉ trong `create`) | Không |
| 29 | Dòng gắn trong danh sách bản ghi kiểm hai người sửa | PHỤ THUỘC #150 (đã có trong PR) | `report-line.json`, khóa `REPORT_LINE_ACCOUNT_CHANGED` | Kiểm lại sau merge |

### A3. 16 dòng chỉ đổi câu chữ, ví dụ, nghiệm thu

Không dòng nào cần sửa code ứng dụng. TASK-1247 (PR #153) đã làm phần chữ theo đặc tả bản `fb1f16c`; 16 dòng này là chữ của tài liệu bản `4ff10ef`.

| # | Chỗ | Ghi nhận |
| --- | --- | --- |
| 1 | Bảng thuật ngữ mục 1 (5 thuật ngữ) | Chỉ tài liệu |
| 2 | 2.3 dòng 15 (Mã tham số) | Chỉ tài liệu; Release 0 chưa dùng ô này |
| 3 | QT-02 b | Hành vi của bút toán thuộc FIN-13 (#77 việc 11) |
| 4 | QT-20.4 | Chỉ tài liệu |
| 5 | QT-26 d | Chỉ tài liệu |
| 6 | QT-40, 4.15 | Chỉ tài liệu |
| 7 | QT-61, 4.16, Bảng 4.2 trường 13, 14, 16 | Chỉ tài liệu |
| 8 | QT-74 ví dụ | Chỉ tài liệu |
| 9 | QT-92 ví dụ, mục 5 dòng 22 | Chỉ tài liệu |
| 10 | QT-93 d, Bảng 3.3 (vị trí dòng ghi chú) | ĐÃ CÓ: BA sửa đặc tả theo app, issue #76 đã đóng, PR #153 |
| 11 | Bảng 3.2 dòng 5, 4.5 (ví dụ 3371) | Chỉ ví dụ; mẫu câu đã đúng trong #150 |
| 12 | Bảng 4.5b (mới) | Hướng dẫn cho kế toán |
| 13 | Bảng 4.19c (mới) | Hướng dẫn cho kế toán |
| 14 | Bảng 4.7b dòng 9 | Chỉ tài liệu |
| 15 | Mục 5 dòng 5, 25 | Chỉ tài liệu |
| 16 | 4.16 nghiệm thu dòng 2 | Ca kiểm của QC; hành vi "Ghi sổ" thuộc FIN-13 |

### A4. Số việc theo phân loại

Đếm theo ý (71 ý của 29 việc, 5 bộ dữ liệu, 16 dòng chữ). Một ý có hai nhãn thì đếm theo nhãn đứng trước.

| Phân loại | Số ý |
| --- | ---: |
| ĐÃ CÓ | 12 |
| CHƯA CÓ | 24 (22 ý code và bộ dữ liệu 1, 3) |
| CÓ MỘT PHẦN | 7 |
| PHỤ THUỘC #149 | 2 (1 phải làm, 1 đã có trong PR) |
| PHỤ THUỘC #150 | 13 (bộ dữ liệu 2, 4, 5; 6 ý phải sửa; 4 ý đã có trong PR) |
| THUỘC FIN-13 | 6 (việc 1 phần sổ, 5 phần gắn cứng 4131, 13 a, 19, 20, 22 a) |
| CHƯA CÓ NƠI DÙNG | 6 |
| Chỉ ví dụ, dữ liệu thử | 1 |
| Chỉ tài liệu (16 dòng chữ) | 16, trong đó 1 dòng ĐÃ CÓ |
| CẦN BA TRẢ LỜI (nhãn phụ) | 3 ý: việc 3 (kéo theo 4, 7, 8, 9), việc 14, việc 28 |

## B. Phần thuộc FIN-13, không đưa vào phạm vi làm

| Việc của #79 | Phần thuộc FIN-13 | Tệp cụ thể | Việc tương ứng ở #77 | Ranh giới |
| --- | --- | --- | --- | --- |
| 1 | Số của tài khoản cấp trên cộng số ghi thẳng trên sổ cái, bảng cân đối số phát sinh, số dư theo đối tượng | `finny_be/src/modules/journal/ledger-balance-tables.rules.ts` (dòng 107-161), `ledger-balance-tables.service.ts`, `account-ledger.service.ts` | Việc 17 | FIN-02 chỉ làm hộp hỏi và cho lưu tài khoản con. Đọc code: `composeTrialBalance` và `ledger-scope.service.ts:68` đã cộng số ghi thẳng của mọi tài khoản cấp trên, nên mở tài khoản con không làm mất số cũ; chưa chạy thử, phần tài khoản lưỡng tính vẫn thuộc #77 việc 17 |
| 1 | Bút toán Nháp đang ghi tài khoản cấp trên phải chọn lại | `finny_be/src/modules/journal/ledger-catalog.service.ts:386-398`, `ledger-catalog.rules.ts:15-26` | 4.2 ngoại lệ 4a của FIN-13 | Đã chặn sẵn theo "Được hạch toán"; chưa chạy thử |
| 5 | Bỏ gắn cứng 4131, nhận bút toán đánh giá lại theo 515, 635 | `finny_be/src/modules/journal/journal-issue.currency.rules.ts:38, 59-70, 179-183`; test `journal-issue.currency.rules.spec.ts:29, 117-132`, `journal-issue.rules.facts.spec.ts:108`; `finny_be/src/testing/journal-issue.fixtures.ts:47` | Việc 8 | FIN-02 chỉ bỏ hai tài khoản khỏi danh mục (E4) |
| 9, 6 | Ô Hạn thanh toán theo Nguồn ngày đến hạn; cách hiện số dư của tài khoản lưỡng tính | Các tệp `journal-issue.*.rules.ts`, `ledger-balance-tables.rules.ts` | Việc 14 | FIN-02 thêm thuộc tính và dữ liệu; FIN-13 đọc |
| 12 | Số dư nối sang năm sau | `finny_be/src/modules/journal/account-ledger.service.ts:188-215`, `ledger-balance-tables.service.ts:143-145` | Việc 1 | Đã cộng dồn qua mọi kỳ; FIN-02 không có bước nào phải bỏ |
| 13 a | Năm nhập bù không xét ngày phát hành khi sửa, hủy | `finny_be/src/modules/journal/journal-posting.service.ts:312-323`, `ledger-catalog.service.ts:65, 254`, `journal-amend.rules.ts` | Việc 2 | FIN-02 chỉ có phần nhắc (đã có) |
| 19 | Tệp xuất Sổ Nhật ký chung sang MISA | `finny_be/src/modules/journal/misa-export-template.ts:8, 40`, `misa-export-workbook.rules.ts:67-96`, `misa-export-reader.service.ts`, `misa-export-writer.service.ts` | Không thấy trong #77; cần người làm FIN-13 nhận | Đặc tả ở FIN-02 mục 4.18, code ở module journal |
| 20 | Điều kiện nhắc đối tác mới ở hộp xuất | `finny_be/src/modules/journal/misa-exports.service.ts`, `finny_fe/src/features/journal-book/components/misa-export-dialog.tsx`, `finny_fe/src/i18n/locales/vi/journal-book.json:209` | Như trên | Như trên |
| 22 a | Quy tắc ngoại tệ xét trước bảng nối | `finny_be/src/modules/journal/journal-cash-flow.service.ts`, `journal-cash-flow.rules.ts`; sau #150 hàm tra nằm ở `finny_be/src/modules/cash-flow-mappings/cash-flow-mapping-lookup.service.ts` | Việc 9 | FIN-02 chỉ nạp bảng nối; "Thử tra" không có loại tiền |
| Chữ 3, 16 | Bút toán mang mục Ngừng dùng; ca "Ghi sổ" thiếu nguồn tiền | Module journal | Việc 11, việc 14 | Không có code FIN-02 |

Lưu ý: việc 19, 20 không có mục tương ứng trong #77 mà tôi đọc được. Cần báo người làm FIN-13 nhận hai việc này từ #79.

## C. Đề xuất story, PR và thứ tự

Quy ước của chủ dự án là một task, một nhánh, một PR. Đề xuất dưới đây tách làm hai PR, lý do nêu ngay sau. Hai story đã viết ở trạng thái DRAFT và ghi rõ là đề xuất.

| Thứ tự | Story | Nội dung | Chờ gì | Cỡ ước lượng |
| --- | --- | --- | --- | --- |
| 1 | US-12 Phép kiểm và câu báo | Việc 1, 2, 11, 14, 15, 16, 18, 21 (a, b), 24 (a), 25, 26, 27, 28, 29 | Làm được ngay; việc 14 chờ BA-6; việc 11 chờ E8 | 14 việc, khoảng 25 ý; khoảng 55 đến 70 tệp (20 tệp backend, 12 tệp frontend, 14 tệp locale của 7 màn, còn lại là test); 1 migration dữ liệu nhỏ (M0) |
| 2 | US-13 Nạp lại dữ liệu nạp sẵn | Bộ dữ liệu 1 đến 5; việc 5, 6, 9 (a, d), 23 (a); kiểm lại phần đã có của việc 10, 21 (c), 22, 23 | #149 và #150 merge; E3 đến E7; FIN-13 #77 việc 8 cho phần bỏ 4131 | 5 bộ dữ liệu, 9 ý code; khoảng 30 đến 40 tệp; 6 migration (1 đổi cấu trúc, 5 dữ liệu); 4 tệp csv |

Lý do đề xuất hai PR:
1. US-13 bị chặn bởi ba thứ ngoài tầm của task (hai PR chưa merge, quyết định xóa và ghi đè dữ liệu, code FIN-13), US-12 thì không. Gộp một PR thì 14 việc làm được ngay phải chờ theo.
2. US-13 đổi cấu trúc bảng và xóa dữ liệu, thuộc làn rủi ro cao; US-12 gần như không đụng dữ liệu. Tách ra thì PR có migration được rà riêng.
3. Một PR gộp ước khoảng 90 đến 110 tệp, khó rà.

Nếu chủ dự án giữ một PR: làm theo đúng thứ tự trên trong cùng nhánh hiện tại, phần US-12 trước; khi #149, #150 merge thì rebase nhánh lên develop rồi làm phần US-13; mở PR sau cùng. Khi đó hai story gộp thành một.

Rủi ro đụng độ với #149, #150 (tệp cả hai PR cùng sửa mà TASK-1263 cũng sẽ sửa):

| Tệp | #149 | #150 | TASK-1263 | Cách giảm |
| --- | --- | --- | --- | --- |
| `finny_be/prisma/schema.prisma` | Có | Có | US-13 (ba thuộc tính) | Chỉ sửa sau khi hai PR merge |
| `packages/shared/src/api-error.ts` | Có | Có | US-12, US-13 (mã lỗi mới) | Thêm mã ở cuối khối của từng danh mục |
| `finny_be/src/modules/accounts/account-seed.rules.ts` | Có | Có | US-13 | Sau merge |
| `finny_be/prisma/seed-data/nap-san-tai-khoan-tt99.csv` | Có | Không | US-13 | Sau merge |
| `finny_be/src/modules/accounts/account.rules.ts` | Có | Không | US-12 (lọc giữ cấp trên) | Sửa một hàm riêng, xung đột nhỏ |
| `finny_be/src/modules/accounts/accounts.module.ts` | Có | Có | US-12 (nối service của FIN-13) | Xung đột một dòng import |
| `finny_fe/src/i18n/locales/*/sample-entry.json`, thư mục `sample-entries` | Không | Có | US-12 (việc 21 a, b) | Chỉ sửa khóa đã có và quy tắc mã |
| `packages/shared/src/report-line-rules.ts`, `report-line.json` | Không | Tệp mới | US-13 | Sau merge |
| `docs/features/fin-02/index.md` | Có | Có | Đã thêm hai dòng 12, 13 | Xung đột ở hai dòng liền kề dòng 10, 11 |
| `docs/product/release-0/fin-02/sequences.md`, `database.md` | Có | Có | /plan của hai story | Sửa sau khi hai PR merge |

Migration của hai PR mang mốc `20261223090000` đến `20261223090200`. Migration của TASK-1263 đặt mốc từ `20261224…` trở đi và chỉ tạo khi các bảng nó sửa đã có trên develop.

## D. Bảng migration

Cấu trúc hiện có đã kiểm: bảng `accounts` chưa có ba thuộc tính Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn (`schema.prisma:1339-1398`); `misa_accounts.finnyAccountId`, `editedById`, `editedAt` chỉ có ở #149; `report_line_accounts.accountId` cho phép trống chỉ có ở #150.

Cột có thật để nhận biết "chưa ai sửa":

| Bảng | Cột dùng được | Ghi chú |
| --- | --- | --- |
| `accounts` | `isStandard`, `createdAt`, `updatedAt` | Không có cột người sửa. Trên database dựng từ migration của develop, cả 195 dòng nạp sẵn có `createdAt` bằng `updatedAt` (đã truy vấn). Mọi lần sửa qua ứng dụng đều đổi `updatedAt`. Nhật ký `audit_logs` (objectType `ACCOUNT`, objectId) cũng dùng được |
| `sample_entries`, `sample_entry_lines` | `isSeeded`, `createdAt`, `updatedAt` | 56 nghiệp vụ và 87 dòng nạp sẵn có hai mốc bằng nhau |
| `report_line_accounts` (#150) | `isSeeded`, `createdAt`, `updatedAt` | Người sửa lấy từ nhật ký |
| `cash_flow_mappings` | `isSeeded`, `updatedById` | Dòng nạp sẵn chưa ai sửa có `updatedById` trống |
| `misa_accounts` (#149) | `editedById`, `editedAt` | Có CHECK hai cột cùng trống hoặc cùng có |
| `voucher_types` | `createdAt`, `updatedAt` | PCT trên database thử có hai mốc bằng nhau |

Cách chắc nhất, không phụ thuộc mốc thời gian, là sửa theo giá trị: chỉ đổi khi cột đang mang đúng giá trị nạp sẵn cũ.

| Mã | Story | Tên đề xuất | Loại | Bảng | Đổi hoặc xóa dữ liệu đã có | Bảng tham chiếu tới dữ liệu bị đổi | Tương thích bản backend ngay trước |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M0 | US-12 | `fin02_pct_custom_form` | Dữ liệu | `voucher_types` | Đổi 1 dòng: PCT `isCustomForm` từ false sang true | Không khóa ngoại nào bị ảnh hưởng | Chạy được: cột đã có |
| M1 | US-13 | `fin02_account_report_attributes` | Cấu trúc | `accounts`, 2 kiểu enum mới | Không | Không | Chạy được: ba cột có giá trị mặc định (Không tách, Không, trống) |
| M2 | US-13 | `fin02_reseed_accounts_23_12` | Dữ liệu | `accounts` | Đổi: ba thuộc tính của tài khoản nạp sẵn (và tài khoản con người dùng đã thêm, theo cấp trên); `balanceNature` của 1381, 1383, 3381, 3387. Thêm 4 tài khoản. Xóa hoặc ngừng dùng 4131, 4132 | Tới 4131, 4132: `accounts.parentId` (tài khoản con riêng), `journal_entry_lines`, `account_balances`, `account_party_balances`, `balance_discrepancies`, `posting_suggestion_stats` (2 cột), `sample_entry_lines` (2 cột), `default_accounts`, `report_line_accounts` (2 cột), `cash_flow_mappings`, `misa_mapping_rules`, `misa_accounts.finnyAccountId` (#149), `cash_sources`, `expense_items.suggestedAccountId`; tất cả ON DELETE RESTRICT. Dữ liệu nạp sẵn không dòng nào trỏ 4131, 4132 (dòng gắn chỉ tiêu 417 và hai dòng nối trỏ 413). Quy chế: `accounts.unlockRegulationId` của chính 4132 nếu đã bỏ khóa | Không lỗi, nhưng: quy tắc ngoại tệ của FIN-13 còn đòi 4131 nên bút toán đánh giá lại không lập được cho tới khi #77 việc 8 lên (E4). 21512 có tài khoản con thì thôi ghi sổ trực tiếp |
| M3 | US-13 | `fin02_reseed_report_lines_23_12` | Dữ liệu | `report_lines`, `report_line_accounts` | Đổi: B01 411 (`isTotal`, `formula`); 12 dòng gắn (2 đổi chỉ tiêu, 2 đổi kỳ hạn, 8 đổi cách lấy số). Thêm 9 dòng | `report_line_accounts` không bị bảng nào tham chiếu; khóa duy nhất `report_line_accounts_source_key` | Phải lên cùng code đọc thuộc tính tài khoản: quy tắc ghi cứng của #150 không cho 1282, 1288 kỳ hạn Ngắn hạn, Dài hạn, nên sửa lại các dòng đó sẽ bị từ chối |
| M4 | US-13 | `fin02_reseed_sample_entries_23_12` | Dữ liệu | `sample_entry_lines` | Đổi 29 dòng (tài khoản Nợ, Có), 1 diễn giải | Không bảng nào tham chiếu `sample_entry_lines` | Chạy được |
| M5 | US-13 | `fin02_reseed_cash_flow_mappings_23_12` | Dữ liệu | `cash_flow_mappings` | Xóa 2 dòng 413; thêm 11 dòng | Không khóa ngoại nào trỏ tới dòng nối: `cash_flow_lines.sources` ghi tên dòng nối trong JSON, không tham chiếu | Chạy được |
| M6 | US-13 | `fin02_reseed_misa_lookup_23_12` | Dữ liệu | `misa_accounts` | Đổi `finnyAccountId` của 8 dòng | Không | Chạy được. Phải chạy sau M2 (cần 5112, 5118 và 413 là tài khoản chi tiết nhất) |

Thứ tự bắt buộc: M1, M2, rồi M3 đến M6 (M3 cần 4111 và các tài khoản đối ứng, M6 cần kết quả của M2). M0 độc lập. Test e2e xóa bảng `accounts` rồi chạy lại SQL nạp sẵn, nên các test dùng dữ liệu nạp sẵn phải chạy thêm các migration mới theo đúng thứ tự.

Các quyết định của từng migration nằm ở mục E (E3 đến E7); báo cáo không tự chốt.

**Cập nhật 24/12/2026 theo quyết định của chủ dự án: dữ liệu nạp sẵn đổi bằng script chạy tay, không tạo migration dữ liệu mới.**

- Chỉ M1 (thêm ba cột của `accounts`, đổi cấu trúc) còn là migration. Migration nạp sẵn cũ không sửa.
- M0 (PCT, US-12) và M2 đến M6 (US-13) của bảng trên không tạo thành migration nữa: mỗi dòng thành một bước có tên của lệnh chạy tay `node dist/seed-update.js`. Nội dung đổi dữ liệu, bảng tham chiếu và thứ tự của từng dòng giữ nguyên giá trị phân tích; cột "Tương thích bản backend ngay trước" chỉ còn áp cho M1.
- Phần xóa 4131, 4132 tách khỏi M2 thành bước riêng (E4): xóa chỉ khi không còn dòng nào trỏ tới ở các bảng của cột "Bảng tham chiếu" dòng M2; còn thì chuyển Ngừng dùng; không tự xóa bút toán; chỉ chạy sau khi FIN-13 xong issue #77 việc 8. Bước M2 còn lại: đổi ba thuộc tính, `balanceNature` của 1381, 1383, 3381, 3387, thêm 4 tài khoản, đổi tám dòng của #79.
- Thiết kế lệnh đã được chủ dự án duyệt ngày 24/12/2026: tệp `finny_be/src/seed-update.ts` theo mẫu `finny_be/src/setup.ts`; chạy tay, không tự chạy khi deploy; người chạy là người có quyền vào máy chủ dev; mặc định chỉ in ra những gì sẽ đổi, `--apply` mới ghi; mỗi bước một giao dịch; chạy lại không đổi gì thêm; chỉ đổi ô còn đúng giá trị nạp sẵn cũ (khớp cách "sửa theo giá trị" ở trên), dòng người dùng đã sửa thì giữ và in ra; ghi nhật ký; test e2e gọi thẳng cùng hàm; `docs/operations.md` thêm mục hướng dẫn chạy.
- Thứ tự bước: tài khoản (M2), mẫu báo cáo và dòng gắn (M3), nghiệp vụ mẫu (M4), bảng nối (M5), bảng tra (M6), rồi bước xóa 4131, 4132. Dòng tra 413 ra 413 của M6 chỉ đúng sau bước xóa; đề xuất (chưa chốt): M6 đổi bảy dòng, bước xóa đổi dòng 413 khi xóa được.
- Database dựng từ migration (CI, test e2e, production lần đầu, dev dựng lại) mang dữ liệu nạp sẵn cũ cho tới khi chạy lệnh với `--apply`: 195 tài khoản còn 4131, 4132; PCT là Không. Sau mọi bước trừ bước xóa: 199 tài khoản, 23 dòng tra chưa có tài khoản Finny; sau bước xóa: 197 và 22. Câu "test e2e phải chạy thêm các migration mới" ở trên đổi thành: test gọi thẳng service của lệnh sau khi nạp SQL cũ.
- Các điểm cần trả lời trước khi viết các bước của US-13 nằm ở Open questions 3 đến 6 của story US-13, mỗi điểm kèm đề xuất.

**Cập nhật 25/12/2026, sau khi lập plan của US-13 (đã đếm lại trên tệp thật):**

- M1 là migration duy nhất: `20261225090000_fin02_account_report_attributes`, thêm `termSplit`, `balanceBySubAccount`, `dueDateSource` và hai enum; không đổi dữ liệu. Trước khi tạo phải kiểm develop và các PR đang mở chưa có cột cùng nghĩa.
- Các dòng M2 đến M6 thành bảy bước của lệnh: 1a `account-attributes` (33 tài khoản mang thuộc tính khác mặc định, cùng tài khoản con người dùng đã thêm), 1b `account-chart-23-12` (4 tài khoản đổi Tính chất số dư, thêm 4 tài khoản), 2 `report-lines-23-12` (chỉ tiêu 411, đổi 12, thêm 9), 3 `sample-entries-23-12` (29 dòng của 24 nghiệp vụ, 32 ô tài khoản và 1 diễn giải), 4a `cash-flow-mappings-23-12` (thêm 11), 4b `cash-flow-mappings-413` (xóa 2), 5 `misa-lookup-23-12` (7 dòng). Bước 6 (xóa 4131, 4132, dòng tra 413) để lại, chờ TASK-1306.
- Số "đổi 8 dòng" của tệp tài khoản là so với bản fa60771. So với database hiện nay: ba dòng (1282, 1288, 344) nằm trong 33 tài khoản của bước 1a; năm dòng (511, 3348, 3523, 521, 82112) chỉ đổi cột Tài khoản MISA cũ, cột này không lưu trong database, chỉ dùng để sinh bảng tra.
- Tệp nạp sẵn cũ trong `finny_be/prisma/seed-data/` giữ nguyên; tệp bản 8d57d9a nằm ở `finny_be/prisma/seed-data/2026-12-23/`. Luật sinh bảng tra có hai bộ, để test so với migration đã merge không đổi.
- Bước 2, 3, 4a chỉ trỏ tới tài khoản đã có trong danh mục cũ nên không phụ thuộc bước tài khoản; chỉ dòng tra 5112, 5118 của bước 5 cần bước 1b.
- Phát hiện mới về hai dòng nối 413 (bước 4b): trên develop, bút toán đánh giá lại còn ghi đối ứng 4131 và dòng nối áp cho cả tài khoản con, nên hai dòng này đang đưa dòng tiền của bút toán đó vào chỉ tiêu 61. Câu "không bao giờ khớp" của issue #77 chỉ đúng sau việc 8. Plan để 4b chưa vào danh sách chạy cho tới khi chủ dự án chọn thời điểm.

## E. Quyết định cần chủ dự án

| Mã | Quyết định | Lựa chọn | Đề xuất |
| --- | --- | --- | --- |
| E1 | Chia story và PR | (a) Một story, một PR theo quy ước, làm phần không phụ thuộc trước. (b) Hai story, hai PR như mục C, cần thêm một task Tasky. (c) Bốn story nhỏ cỡ một ngày (tài khoản và nguồn tiền; năm, kỳ, chính sách; danh mục khác; dữ liệu) | (b) |
| E2 | Phép kiểm nền chờ FIN-13 mà #79 sửa (4d, khóa chính sách, ngừng dùng nguồn tiền còn số dư, ngừng dùng tài khoản còn số dư, dự án đã có bút toán) | (a) Làm cả phép kiểm nền của đúng các việc #79 đụng tới. (b) Chỉ làm phần mới, phép kiểm nền để task khác; khi đó việc 14, 18 không nghiệm thu được. (c) Làm hết mục "Việc để lại, chờ bút toán và sổ cái" (13 dòng) trong TASK-1263 | (a); riêng ngừng dùng tài khoản còn số dư (việc 18 b) kéo theo cả nhánh 1a với ba câu và liên kết Xem sổ, nên nêu rõ có nhận không |
| E3 | Ba thuộc tính mới của tài khoản và bốn tài khoản đổi tính chất số dư (thuộc #77 mục dữ liệu, FIN-13 cũng đọc) | Ai làm: (a) TASK-1263. (b) Người làm #77. Kiểu dữ liệu: (i) hai enum và một cột Có/Không. (ii) ba cột chữ chép nguyên giá trị của tệp | (a) và (i); thống nhất tên cột với người làm #77 trước khi tạo migration để hai bên không thêm trùng |
| E4 | Bỏ 4131, 4132 | (a) Xóa khi không còn gì trỏ tới; còn thì chuyển Ngừng dùng và ghi lại để xử lý tay. (b) Chỉ chuyển Ngừng dùng ở mọi trường hợp; khi đó 413 chưa ghi sổ được, dòng tra 413 không dùng được. (c) Xóa cả dữ liệu trỏ tới (bút toán thử) trên môi trường dev. Thời điểm: (i) cùng lúc với các dữ liệu khác. (ii) tách migration này, chỉ đưa lên sau khi FIN-13 xong #77 việc 8 | (a) và (ii) |
| E5 | Dòng nạp sẵn người dùng đã sửa (8 dòng tài khoản, 12 dòng gắn, 29 dòng nghiệp vụ mẫu, 8 dòng tra, B01 411, PCT) | (a) Chỉ đổi cột còn mang đúng giá trị nạp sẵn cũ; dòng đã khác thì giữ. (b) Ghi đè mọi dòng nạp sẵn theo tệp mới. (c) Chỉ đổi dòng chưa ai sửa theo cột ở mục D (`updatedById`, `editedById`, `createdAt` bằng `updatedAt`) | (a) cho mọi bảng; riêng bảng tra dùng thêm `editedById` trống, khớp đề xuất của phiên làm #149 |
| E6 | Hai dòng nối 413 vào chỉ tiêu 61 | (a) Xóa cả khi đã có người đổi chỉ tiêu. (b) Chỉ xóa khi `updatedById` trống | (a): dòng này không bao giờ khớp (issue #77) và đặc tả bỏ hẳn |
| E7 | 5112, 5118, 215121, 215122 trùng số hiệu tài khoản người dùng đã tự thêm | (a) Tài khoản dùng chung trùng số: giữ dòng của người dùng, chỉ bổ sung thuộc tính. (b) Ghi đè thành dòng nạp sẵn. Tài khoản riêng của một pháp nhân trùng số: (c) dừng migration và báo. (d) bỏ qua tài khoản nạp sẵn đó | (a) và (c) |
| E8 | Hàm đọc số dư cuối năm theo loại tài khoản cho việc 11, nằm trong module journal | (a) TASK-1263 thêm một hàm chỉ đọc vào `CatalogueUsageService`. (b) Người làm FIN-13 viết | (a), báo người làm #77 |
| E9 | Tài liệu `docs/product/release-0/fin-02` | Hiện là bản chép v1.68 ngày 15/12, cũ hơn nhiều so với bản BA (UC 4.6 còn là "Nối tài khoản sang MISA", còn 4.14, còn 4131, 4132 ở 4 tệp). Từ US-09 các story đã trỏ thẳng repo BA. (a) Giữ nguyên, ghi rõ ở README là bản chép dừng ở v1.68; chỉ vẽ lại các sơ đồ trong `sequences.md` mà story đụng tới. (b) Chép lại toàn bộ từ bản BA mới. (c) Bỏ các tệp use case, chỉ giữ `sequences.md` và `database.md` | (a) |
| E10 | Việc 28, vế "có mã độc" | (a) Làm kiểm đuôi và nội dung tệp, quét mã độc để lại. (b) Chờ có bộ quét rồi làm cả việc 28 | (a), kèm câu BA-5 |
| E11 | Các quy tắc tính số báo cáo (việc 3, 4, 7, 8, 9 b, c) | (a) Không làm ở Release 0, ghi vào Việc để lại. (b) Làm thành thư viện tính số chưa có màn hình | (a), kèm câu BA-1 |
| E12 | Việc 19, 20 (xuất MISA) | (a) Báo người làm FIN-13 nhận. (b) TASK-1263 làm dù code ở module journal | (a) |

**Cập nhật 24/12/2026, quyết định của chủ dự án về dữ liệu:**

- Mọi thay đổi dữ liệu nạp sẵn của TASK-1263 làm bằng script chạy tay, không tạo migration dữ liệu mới: PCT của US-12 (M0), M2 đến M6 của US-13 và việc xóa 4131, 4132. M1 (đổi cấu trúc) vẫn là migration. Migration nạp sẵn cũ không sửa. Thiết kế lệnh `node dist/seed-update.js` đã duyệt (mục D).
- E4 đã chốt: xóa 4131, 4132 chỉ khi không còn dòng nào trỏ tới, còn thì chuyển Ngừng dùng, không tự xóa bút toán (lựa chọn (a); lựa chọn (c) không được chọn); chỉ chạy sau khi FIN-13 xong issue #77 việc 8 (lựa chọn (ii)). Cách xử lý dữ liệu thử còn trỏ tới hai tài khoản (dựng lại database dev, hoặc xóa tay sau khi sao lưu) chưa được duyệt; trả lời của BA ở issue #85 khớp cả hai hướng.
- E5 coi như chốt theo thiết kế script, cho dữ liệu chạy bằng script: chỉ đổi ô còn đúng giá trị nạp sẵn cũ, dòng người dùng đã sửa thì giữ và in ra (lựa chọn (a)). Các điểm của E5 nằm ngoài ý đó hỏi lại khi tới US-13: dòng cần thêm mới trùng dòng người dùng đã tự thêm; dòng mới sửa một phần thì đổi từng ô hay giữ cả dòng; bảng tra có dùng thêm `editedById` trống hay không (Open questions 3 của story US-13).
- E3, E6, E7 vẫn chưa quyết.

**Cập nhật 25/12/2026, quyết định của chủ dự án:**

- E3 đã chốt: phương án (a) và (i). TASK-1263 thêm ba cột Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn vào `accounts` bằng migration cấu trúc. TASK-1263 cũng làm cả ba mục trùng với TASK-1305 của FIN-13: ba cột mới, đổi Tính chất số dư của 1381, 1383, 3381, 3387, và dòng gắn 3382, 3383, 3384, 3386; TASK-1305 chỉ đọc các cột đó. Lý do: danh mục tài khoản thuộc FIN-02 và các bước nạp lại của US-13 cần đúng ba cột này; để một bên thêm thì không có hai migration trùng nhau. Migration ba cột là nhóm đầu của plan, tách được thành PR nhỏ nếu TASK-1305 cần sớm. Điều kiện trước khi tạo migration: kiểm develop và các PR đang mở chưa có cột cùng nghĩa, báo tên cột cho người làm TASK-1305.
- E6 đã chốt: xóa hai dòng nối 413 vào chỉ tiêu 61, kể cả khi đã có người sửa. Thời điểm chạy bước xóa còn chờ chọn (mục D).
- E7 đã chốt: số hiệu mới trùng tài khoản dùng chung đã tự thêm thì giữ, chỉ bổ sung thuộc tính còn thiếu; trùng tài khoản riêng của một pháp nhân thì dừng bước đó, không ghi gì, báo ra; chạy thử cũng in có trùng hay không.
- Các điểm của E5: dòng người dùng đã sửa một phần, hoặc dòng cần thêm mà người dùng đã tự thêm trùng khóa, thì giữ nguyên cả dòng và in ra; ngoại lệ duy nhất là hai dòng nối 413. Bảng tra dùng thêm điều kiện chưa ai sửa, và ô đổi rồi đổi lại thì vẫn đổi: hai điểm này chưa chốt riêng, làm theo mặc định của dev.
- Chủ dự án tự chạy lệnh trên dev ngay sau khi US-13 lên dev; không viết code dự phòng cho khoảng giữa.
- Bước xóa 4131, 4132 (E4) để riêng, chờ TASK-1306 (issue #77 việc 8).

## F. Câu hỏi BA

Đã tạo issue ở finny-tai-lieu-ba ngày 24/12/2026: BA-1 #83, BA-2 #84, BA-3 #85, BA-4 #86, BA-5 #87, BA-6 #88.

| Mã | Tóm tắt | Chặn | Đoán tốt nhất |
| --- | --- | --- | --- |
| BA-1 | Release 0 chưa có màn lập B01, B02 thì quy tắc tính số của việc 3, 4, 7, 8, 9 và nghiệm thu 4.5 dòng 6 (vế xem báo cáo), 7 đến 10, 12 đến 15 kiểm ở đâu | Chặn phạm vi US-13 | Không làm ở Release 0 |
| BA-2 | Nghiệp vụ mẫu tự thêm đã mang mã trong dải NV057 đến NV103 | Không | Giữ nguyên, chỉ chặn khi thêm mới hoặc đổi mã |
| BA-3 | 4131, 4132 đã có bút toán, số dư hoặc tài khoản con | Không | Xóa khi không còn gì trỏ tới, còn thì Ngừng dùng |
| BA-4 | Dòng tra 1361, 3361 vẫn trỏ tài khoản đang Khóa ghi sổ | Không | Giữ theo tệp |
| BA-5 | Vế "có mã độc" của MSG-CHUNG-27 khi chưa có bộ quét | Không | Chưa bắt buộc ở Release 0 |
| BA-6 | Năm chưa bấm Áp dụng cho năm thì sửa ô giá trị ở đâu: 4.7 bước 3 chỉ cho sửa sau khi áp dụng, QT-36 a mới lại khóa ngay khi áp dụng nếu năm đã có bút toán ghi sổ | Chặn việc 14 | Cho sửa giá trị đề xuất trước khi áp dụng |

Điểm chưa nhất quán khác trong đặc tả, không cần hỏi: #79 ghi tệp tài khoản "vẫn 20 cột" và "cột Tính chất số dư không đổi ở lượt này"; điều đó đúng so với bản `fa60771`, nhưng bản dev đang chạy là bản 17 hoặc 18 cột, nên phần đổi thật lớn hơn bảng của #79.

## G. Điều chưa kiểm chứng được

1. Chưa chạy ứng dụng và chưa mở màn hình nào: mọi kết luận ĐÃ CÓ dựa trên đọc code, khóa locale và test có sẵn. Riêng việc 24 ý c và các ý "đã có trong PR" của việc 10, 22, 23 chỉ kiểm bằng khóa locale, quy tắc backend và mô tả story của hai PR.
2. Chưa xem Figma của bất kỳ màn nào trong phạm vi.
3. Chưa đọc hết issue #48 và #62 từng dòng; chỉ dùng mục lục của #48 và ghi chú của #79 rằng bản mới đã gồm câu trả lời ở #62. Chưa đối chiếu từng câu chữ của 16 dòng "chỉ đổi câu chữ" với tài liệu; chỉ xác định là không có code.
4. Chưa đọc sâu code FIN-13 cho việc 1 (số ghi thẳng), 13 a, 19, 20, 22 a: chỉ định vị tệp. Nhận định "FIN-13 đã chặn bút toán Nháp ghi vào tài khoản có tài khoản con" suy từ `ledger-catalog.service.ts:386-398`, chưa chạy thử.
5. Việc 12: kết luận ĐÃ CÓ dựa trên việc số dư đầu kỳ được cộng dồn khi đọc; chưa chạy ca nghiệm thu FIN-13 4.4 dòng 16.
6. Việc 29: chưa rà ô tìm của mọi màn danh mục; chưa mở màn hình để xem nút mờ và chữ khi di chuột.
7. Không biết dữ liệu thật trên môi trường dev: có bút toán nào ghi 4131, có tài khoản tự thêm mang số 5112, 5118, có nghiệp vụ mẫu tự thêm trong dải NV057 đến NV103, có dòng nạp sẵn nào đã bị sửa hay không. Các quyết định E4 đến E7 và câu BA-2, BA-3 phụ thuộc điều này; nên truy vấn database dev trước khi viết migration.
8. Mốc `createdAt` bằng `updatedAt` chỉ kiểm trên database dựng mới từ migration của develop, chưa kiểm trên database dev đã chạy lâu.
9. Không đọc được lịch sử git của repo BA tại máy (clone nông); các bản cũ của tệp lấy qua REST (`fb1f16c`, `fa60771`).
10. Ước lượng số tệp ở mục C là ước theo số module chạm tới, chưa có plan chi tiết.
11. Harness: `harness.db` chưa có nên đã chạy `init` (tệp nằm ở gốc repo, được gitignore), rồi `intake` (id 1, làn high_risk) và `story add` cho hai story.
