# Plan: Nạp lại dữ liệu nạp sẵn theo rà nghiệp vụ 23/12 bằng lệnh chạy tay, và đọc quy tắc dòng gắn theo thuộc tính của tài khoản (US-13)

Chủ dự án duyệt ngày 25/12/2026, gồm mọi mặc định ở Open questions của story; bước 4b lùi tới sau TASK-1306. Nhóm 1 đến 12 đã code xong cùng ngày.

Mỗi nhóm là một commit riêng, test xanh sau từng nhóm. Nhóm 1 tự đứng được: có thể tách thành PR nhỏ lên trước nếu người làm TASK-1305 (FIN-13) cần ba cột sớm. Cột "Cần trước" ghi nhóm phải xong trước; nhóm không ghi gì thì làm độc lập được. Bước 6 không thuộc đợt này (cuối bảng).

| # | Việc | TC | File | Cần trước |
| - | ---- | -- | ---- | --------- |
| 1 | Migration cấu trúc thêm ba cột của `accounts`, hai enum; kiểu và hằng số dùng chung; API tài khoản trả ba ô (màn hình không hiện) | H01, E01 | `finny_be/prisma/schema.prisma`, `finny_be/prisma/migrations/20261225090000_fin02_account_report_attributes/migration.sql`; `packages/shared/src/account.ts` (`EAccountTermSplit`, `EAccountDueDateSource`, ba ô của `IAccountView`); `finny_be/src/modules/accounts/account.view.ts`, `dto/account-response.dto.ts`; `finny_fe/src/features/account/schemas.ts` | — |
| 2 | Tài khoản con mới thêm chép ba thuộc tính của tài khoản cấp trên ở backend; lệnh thêm không nhận ba ô này từ người gọi | H03, E06 đến E08, R08 | `finny_be/src/modules/accounts/account-writes.service.ts`, `account.rules.ts` (hàm chép thuộc tính) và spec; `finny_be/test/accounts.e2e-spec.ts` | 1 |
| 3 | Quy tắc dòng gắn đọc thuộc tính của tài khoản thay cho danh sách số hiệu; hai câu 5b, câu 5e nêu tài khoản | H05 đến H08, E17 đến E22, R01 đến R07 | `packages/shared/src/report-line-rules.ts`; `finny_be/src/modules/report-lines/report-line-account.rules.ts` (`IAccountFacts` thêm Tính chất số dư và hai thuộc tính), `report-line-account-writes.service.ts`, `report-line-choices.spec.ts`, `report-line-account.rules.spec.ts`; `finny_fe/src/features/report-line/report-line-view.ts`, `use-report-line-form.ts`, `components/report-line-form-fields.tsx`, `report-line-error-text.ts`; locale `report-line.json` (vi, en) | 1 |
| 4 | Nền của lệnh: thư mục tệp nạp sẵn bản mới, hàm đọc tệp, hàm xếp dòng (sẽ đổi, đã đúng, giữ nguyên), trạng thái Dừng và dòng Lưu ý của một bước | R11, R15, E48 | `finny_be/prisma/seed-data/2026-12-23/` (năm tệp, mới); `finny_be/src/modules/seed-update/seed-update-step.ts`, `seed-update.service.ts`, `seed-update-report.ts` và spec, `seed-files.ts` (mới), `seed-row-state.ts` (mới, hàm thuần kèm spec); `finny_be/src/modules/accounts/account-seed.rules.ts` (đọc thêm ba cột khi tệp có) | 1 |
| 5 | Bước 1a `account-attributes` | H02, E02 đến E05 | `finny_be/src/modules/seed-update/steps/account-attributes.step.ts` và spec; `finny_be/test/seed-update-accounts.e2e-spec.ts` (mới) | 4 |
| 6 | Bước 1b `account-chart-23-12` | H04, E09 đến E16, R09, R10, R13 | `steps/account-chart.step.ts` và spec; `finny_be/src/database/row-lock.ts` (dùng lại); `seed-update-accounts.e2e-spec.ts` | 4 |
| 7 | Bước 2 `report-lines-23-12` | H09 đến H11, E23 đến E29, R12 | `steps/report-lines.step.ts` và spec; `packages/shared/src/audit-log.ts` (thêm loại đối tượng chỉ tiêu báo cáo) và nhãn ở locale của nhật ký; `finny_be/src/modules/report-lines/report-line-seed.rules.spec.ts` (thêm test cho tệp mới, giữ test của tệp cũ); `finny_be/test/seed-update-report-lines.e2e-spec.ts` (mới) | 4; nghiệm thu H11, E23 cần 3, 5, 6 |
| 8 | Bước 3 `sample-entries-23-12` | H12, H13, E30 đến E34, E45, R17 | `steps/sample-entries.step.ts` và spec; `finny_be/test/seed-update-sample-entries.e2e-spec.ts` (mới) | 4 |
| 9 | Bước 4a `cash-flow-mappings-23-12` và bước 4b `cash-flow-mappings-413` | H14, H15, E35 đến E39 | `finny_be/prisma/seed-data/2026-12-23/nap-san-anh-xa-luu-chuyen-tien.csv` (93 dòng, chép từ Bảng 4.19b); `steps/cash-flow-mappings.step.ts`, `steps/cash-flow-mappings-413.step.ts` và spec; `finny_be/src/modules/cash-flow-mappings/cash-flow-mapping-seed.rules.spec.ts` (thêm test tệp mới); `finny_be/test/seed-update-cash-flow.e2e-spec.ts` (mới) | 4 |
| 10 | Bước 5 `misa-lookup-23-12`; luật sinh bảng tra có hai bộ | H16, E40 đến E44, R16 | `finny_be/src/modules/misa-accounts/misa-account-seed.rules.ts` (bộ luật là tham số), `misa-account-seed.rules.spec.ts` (giữ H14, H15 cũ, thêm test bộ mới); `steps/misa-lookup.step.ts` và spec; `finny_be/test/seed-update-misa.e2e-spec.ts` (mới) | 4; dòng 5112, 5118 cần 6 |
| 11 | Đưa các bước vào danh sách chạy theo thứ tự; chạy cả lệnh | H17, E46, E47, R14 | `finny_be/src/modules/seed-update/seed-update.steps.ts`; `finny_be/test/seed-update.e2e-spec.ts` | 5 đến 10 |
| 12 | Tài liệu: hướng dẫn chạy (nhãn Dừng, Lưu ý, tên các bước, mẫu kết quả), ba cột của tài khoản, hai sơ đồ, index; mô tả PR ghi "cần chạy cập nhật dữ liệu nạp sẵn" | — | `docs/operations.md` mục 13; `docs/product/release-0/fin-02/database.md`, `sequences.md` (#12, #14), `README.md`; `docs/features/fin-02/index.md` | 11 |
| — | Để lại, không thuộc đợt này: bước 6 `remove-4131-4132` (xóa 4131, 4132 theo E4, đổi dòng tra 413) và việc đưa bước 4b vào danh sách chạy nếu chủ dự án chọn làm cùng | — | — | TASK-1306 |

## Quyết định kỹ thuật

- **Ba cột (nhóm 1), theo E3 phương án (a) và (i):** `termSplit` kiểu enum `AccountTermSplit` (`NONE`, `SPLIT`, `SPLIT_WITH_CASH_EQUIVALENT`), mặc định `NONE`; `balanceBySubAccount` kiểu Có/Không, mặc định Không; `dueDateSource` kiểu enum `AccountDueDateSource` cho phép trống (`PAYMENT_TERM_RECEIVABLE`, `PAYMENT_TERM_PAYABLE`, `PAYMENT_TERM_MANUAL`, `ALLOCATION_SCHEDULE`, `LOAN_REPAYMENT_SCHEDULE`, `TERM_DEPOSIT_LIST`), ứng với sáu giá trị chữ của tệp. Migration chỉ thêm cột có mặc định, không đổi dữ liệu, bản backend trước chạy tiếp được. **Kiểm lại trước khi tạo migration:** `git fetch` rồi xem `schema.prisma` của develop và các PR đang mở đã có cột cùng nghĩa ở `accounts` chưa; báo tên cột và tên enum cho người làm TASK-1305, vì bên đó chỉ đọc.
- **Tài khoản con (nhóm 2):** backend chép ba thuộc tính từ tài khoản cấp trên lúc tạo, không nhận từ người gọi (DTO không có ba ô, gửi kèm thì 400 như mọi trường thừa). Tính chất số dư giữ như hiện nay: biểu mẫu điền sẵn theo cấp trên, người dùng đổi được.
- **Quy tắc dòng gắn (nhóm 3):** `getReportLineMethods` và `getReportTerms` nhận thuộc tính của chính tài khoản được chọn, không nhận số hiệu hay chuỗi cấp trên nữa. Lưỡng tính là `balanceNature` bằng Lưỡng tính; hai cách từng tài khoản chi tiết mở khi `balanceBySubAccount` là Có; kỳ hạn theo `termSplit` (tài khoản Tách vẫn chọn được Không tách như hiện nay, đặc tả chỉ chặn hai chiều của 5e). Bỏ `DUAL_BALANCE_ACCOUNTS`, `TAX_ACCOUNT`, `TERM_ACCOUNTS`, `CASH_EQUIVALENT_ACCOUNT`. Mã lỗi giữ nguyên; `REPORT_LINE_ACCOUNT_METHOD_NOT_ALLOWED` thêm một `mentions` cho biết tài khoản có cách từng tài khoản chi tiết để chọn câu; `REPORT_LINE_ACCOUNT_CASH_EQUIVALENT` thêm `mentions` là số hiệu tài khoản. Frontend bản trước gặp `mentions` mới thì vẫn hiện câu cũ.
- **Tệp nạp sẵn (nhóm 4):** tệp trong `finny_be/prisma/seed-data/` giữ nguyên từng byte, vì các migration đã merge sinh ra từ chúng và bốn test `*-seed.rules.spec.ts` cùng test e2e nạp sẵn so SQL sinh ra với migration. Tệp bản 8d57d9a chép vào `finny_be/prisma/seed-data/2026-12-23/` (bốn tệp của BA; tệp bảng nối 93 dòng do dev chép từ Bảng 4.19b vì BA không có tệp). Mỗi bước đọc tệp cũ làm giá trị nạp sẵn cũ và tệp mới làm đích, nên số dòng đổi do chính hai tệp quyết định; test đơn vị của từng bước khóa các con số 33, 4, 4, 12, 9, 29, 11, 2, 7. Image backend đã chép cả thư mục `finny_be/prisma`.
- **Nhận ra dòng đã sửa, dùng chung cho mọi bước (quyết định 25/12 điểm 4):** xét các ô mà bước cần đổi của một dòng. Mọi ô còn đúng giá trị nạp sẵn cũ: đổi cả dòng. Mọi ô đã đúng giá trị mới: Đã đúng. Còn lại (sửa hết hoặc sửa một phần): Giữ nguyên cả dòng, in giá trị đang có. Ô khác của dòng (tên, mức kiểm soát) không ảnh hưởng. Không đọc nhật ký để đoán như bước PCT: ô được đổi rồi đổi lại đúng giá trị cũ thì lệnh vẫn đổi (mặc định của dev, Open questions 3).
- **Khung của lệnh (nhóm 4):** kết quả của một bước thêm `blocked` (lý do dừng) và `notes` (dòng Lưu ý). Bước có `blocked` không ghi gì dù có `--apply`, mang trạng thái Dừng; các bước sau vẫn chạy, dòng nào cần thứ bước bị dừng chưa tạo thì tự báo thiếu; mã thoát là 1 và tổng kết nêu bước bị dừng. Bước lỗi giữ hành vi cũ: hoàn lại cả bước, các bước sau không chạy. Mỗi bước vẫn là một giao dịch serializable của `SeedUpdateService`; các dòng nhật ký ghi bằng `composeSystemAuditContext(EAuditSource.Setup, runBy)` như bước PCT.
- **Thứ tự trong danh sách chạy (nhóm 11):** `pct-custom-form`, 1a, 1b, 2, 3, 4a, 5. Bước 4b viết và test ở đợt này nhưng chưa đưa vào danh sách tới sau TASK-1306 (chốt 25/12/2026, Open questions 1 của story). Phụ thuộc dữ liệu thật sự chỉ có: bước 5 cần 5112, 5118 của bước 1b. Bước 2, 3, 4a chỉ trỏ tới tài khoản đã có trong danh mục cũ (đã đối chiếu bằng script).

### Bước 1a `account-attributes`

- Điều kiện chạy: đã có ba cột. Không cần gì khác.
- Cũ so với mới: ba cột của tài khoản nạp sẵn dùng chung, từ mặc định (Không tách, Không, trống) sang giá trị của tệp. Có 33 tài khoản khác mặc định: Kỳ hạn và Nguồn ngày đến hạn ở 15 tài khoản (1281, 1282, 1283, 1288, 131, 1388, 242, 244, 331, 3387, 3388, 341, 3411, 3412, 344); Lấy số từng tài khoản chi tiết ở 18 tài khoản (333 và 13 tài khoản con, 3382, 3383, 3384, 3386). Tài khoản con người dùng đã thêm (dùng chung hoặc riêng, mọi cấp) lấy theo tài khoản cấp trên sau khi cấp trên đã có giá trị. 4131, 4132 không có trong tệp mới: không đụng.
- Nhận ra dòng đã sửa: ba cột không có trên màn hình nên chỉ có ba trạng thái: còn mặc định thì đổi; đã bằng đích thì Đã đúng; khác cả hai thì Giữ nguyên và in.
- Khi trùng: không có.
- Nhật ký: mỗi tài khoản được đổi một dòng Sửa tài khoản, trước và sau là ba ô.
- Chạy lại: 33 dòng Đã đúng, không ghi. Chỉ in tài khoản có đích khác mặc định và tài khoản con được đổi, không in các tài khoản mà đích là mặc định.
- Test e2e: H02, E02 đến E05; test đơn vị khóa số 33 và từng giá trị.

### Bước 1b `account-chart-23-12`

- Điều kiện chạy: 511 và 21512 có trong danh mục, là tài khoản dùng chung. Thiếu thì tài khoản con tương ứng vào Không tìm thấy.
- Cũ so với mới: (a) `balanceNature` của 1381, 1383 từ Lưỡng tính sang Dư Nợ; của 3381, 3387 từ Lưỡng tính sang Dư Có. (b) Thêm bốn tài khoản nạp sẵn dùng chung, Đang dùng, mọi ô theo tệp: 5112, 5118 dưới 511 (Doanh thu, Dư Có, Nhạy cảm); 215121 (Dư Nợ), 215122 (Dư Có) dưới 21512 (Tài sản, Tự do); ba thuộc tính là mặc định; các chiều theo dõi thừa hưởng từ cấp trên như luật nạp sẵn hiện có (`toSeedAccounts`).
- Nhận ra dòng đã sửa: Tính chất số dư còn Lưỡng tính thì đổi; đã bằng đích thì Đã đúng; giá trị khác thì Giữ nguyên. Tài khoản con người dùng đã thêm dưới bốn tài khoản này không đổi, in ở Lưu ý (Open questions 4).
- Khi trùng (E7): số hiệu mới đã có là tài khoản dùng chung thì dòng đó Giữ nguyên, không đổi ô nào (ba thuộc tính của cả bốn số hiệu đều là mặc định nên không có gì để bổ sung); đã có là tài khoản riêng của một pháp nhân thì cả bước Dừng, không ghi gì kể cả phần (a). Lần chạy nào cũng in kết quả kiểm trùng của bốn số hiệu, kể cả khi không trùng.
- Khóa: trước khi thêm tài khoản con, giữ dòng 511 và 21512 bằng `lockRow` (chờ tối đa 5 giây) như lệnh thêm tài khoản của US-12, để bút toán đang ghi vào 21512 xong trước; chờ quá hạn thì bước lỗi, không ghi. 21512 đã có bút toán thì vẫn thêm và in Lưu ý (Open questions 6); cấp trên đang Ngừng dùng thì không thêm tài khoản con đó.
- Nhật ký: bốn dòng Sửa tài khoản (Tính chất số dư), bốn dòng Thêm tài khoản.
- Chạy lại: 8 dòng Đã đúng.
- Test e2e: H04, E09 đến E16, R09, R10, R13; E14 là case đồng thời.

### Bước 2 `report-lines-23-12`

- Điều kiện chạy: chỉ tiêu 411, 123, 125, 135, 163, 165, 215, 265 của B01 và 24 của B02 có trong mẫu; các tài khoản được trỏ tới (4111, 3388, 1282, 1288, 2288, 1383, 131, 331, 635, 1111, 1121, 242, 3411) có trong danh mục, đều là tài khoản của bản nạp sẵn cũ. Thiếu thì dòng đó vào Không tìm thấy.
- Cũ so với mới, làm theo thứ tự này trong một giao dịch: (a) chỉ tiêu B01 411: `isTotal` từ Có sang Không, `formula` từ `411a + 411b` sang trống. (b) Đổi 12 dòng gắn nạp sẵn: 2288 từ chỉ tiêu 125 sang 165; 1383 từ 135 sang 163; 1282 và 1288 ở chỉ tiêu 123 từ Không tách sang Ngắn hạn; tám dòng 131, 331 ở chỉ tiêu 131, 132, 211, 212, 311, 312, 331, 332 từ cách chi tiết theo đối tác sang chi tiết từng đối tượng. (c) Thêm 9 dòng gắn nạp sẵn: 3388 vào 215 (Tổng dư Nợ chi tiết từng đối tượng, Dài hạn); 1282 và 1288 vào 265 (Dư Nợ, Dài hạn); 4111 vào 411 (Dư Có); năm dòng 635 vào chỉ tiêu 24 của B02 (Phát sinh Nợ không kể kết chuyển, đối ứng 1111, 1121, 242, 3388, 3411).
- Nhận ra dòng đã sửa: dòng nạp sẵn tìm theo đủ bộ cũ (chỉ tiêu, tài khoản, cách lấy số, tài khoản đối ứng, kỳ hạn). Còn đủ bộ cũ thì đổi; không còn bộ cũ mà có dòng nạp sẵn mang đủ bộ mới thì Đã đúng; không thấy cả hai thì dòng nạp sẵn đã bị sửa: Giữ nguyên, in các dòng nạp sẵn đang có của tài khoản đó ở hai chỉ tiêu liên quan.
- Khi trùng: bộ mới đã có sẵn ở một dòng người dùng tự thêm (dòng cần thêm, hoặc nơi đến của dòng chuyển chỉ tiêu) thì giữ nguyên cả dòng của người dùng lẫn dòng nạp sẵn cũ, in cả hai. Tự kiểm trùng bằng truy vấn, vì chỉ mục duy nhất không bắt được dòng có tài khoản đối ứng trống.
- Nhật ký: một dòng cho chỉ tiêu 411 (loại đối tượng mới cho chỉ tiêu báo cáo), 12 dòng Sửa và 9 dòng Thêm dòng gắn bằng `composeReportLineAccountEntry`.
- Chạy lại: 22 dòng Đã đúng.
- Test e2e: H09, E24 đến E28, R12; H10, H11, E23, E29 kiểm trên màn hình và qua phép kiểm lưu. Test đơn vị khóa 1, 12, 9 và tổng 164.

### Bước 3 `sample-entries-23-12`

- Điều kiện chạy: 1111, 1121, 3341 là tài khoản dùng chung Đang dùng. Tài khoản đích Ngừng dùng thì các dòng cần nó không đổi, in lý do (Open questions 8).
- Cũ so với mới: 29 dòng của 24 nghiệp vụ nạp sẵn, tìm theo mã nghiệp vụ và số thứ tự dòng; 32 ô tài khoản (Nợ hoặc Có) đổi 111 thành 1111, 112 thành 1121, 334 thành 3341; NV051 dòng 1 thêm diễn giải "Khi nhận lại ít hơn vốn góp thì ghi số tiền thực nhận" (trước để trống). Nghiệp vụ đang Ngừng dùng vẫn đổi.
- Nhận ra dòng đã sửa: theo quy tắc chung, xét các ô cần đổi của dòng (một hoặc hai ô tài khoản; riêng NV051 dòng 1 thêm ô diễn giải). Dòng không còn thì Không tìm thấy.
- Khi trùng: không có dòng thêm mới.
- Nhật ký: một dòng Sửa cho mỗi nghiệp vụ có dòng được đổi, bằng `composeSampleEntryEntry`.
- Chạy lại: 29 dòng Đã đúng.
- Test e2e: H12, E30 đến E34, R17; E45 là case người dùng lưu cùng lúc.

### Bước 4a `cash-flow-mappings-23-12` và bước 4b `cash-flow-mappings-413`

- Điều kiện chạy 4a: các tài khoản đối ứng (515, 171, 151, 155, 157, 6275, 623, 6415, 352, 356), nghiệp vụ NV052 và các chỉ tiêu 02, 06, 07, 23, 24 của B03 có sẵn; đều thuộc dữ liệu nạp sẵn cũ.
- Cũ so với mới 4a: thêm 11 dòng nạp sẵn, cột người sửa trống: Tiền vào, 515, NV052 vào 06; Tiền vào, 171 vào 24; Tiền ra, 151, 155, 157, 623 vào 02; Tiền ra, 6275, 6415, 352, 356 vào 07; Tiền ra, 171 vào 23. Sau 4a là 95 dòng.
- Khi trùng 4a: khóa (chiều, tài khoản đối ứng, nghiệp vụ mẫu) đã có: là dòng nạp sẵn cùng chỉ tiêu thì Đã đúng; là dòng người dùng tự thêm, hoặc dòng nạp sẵn đã bị đổi chỉ tiêu, thì Giữ nguyên và in. Tự kiểm trùng bằng truy vấn vì ô nghiệp vụ mẫu cho phép trống.
- Cũ so với mới 4b (E6): xóa dòng Tiền vào, 413 và Tiền ra, 413 (không nghiệp vụ mẫu), kể cả khi cột người sửa có giá trị hoặc chỉ tiêu đã bị đổi; dòng đã có người sửa thì in rõ là vẫn xóa. Sau 4b là 93 dòng (33 Tiền vào, 60 Tiền ra, 6 Không tính). Không bảng nào trỏ tới dòng nối.
- Nhật ký: 11 dòng Thêm, 2 dòng Xóa bằng `composeMappingEntry`, dòng Xóa ghi giá trị trước.
- Chạy lại: 11 dòng Đã đúng; 4b báo không còn gì để xóa.
- Test e2e: H14, E35 đến E37 cho 4a; H15, E38, E39 cho 4b, gọi thẳng bước nên không phụ thuộc danh sách chạy.
- **Thời điểm của 4b (chủ dự án chốt 25/12/2026: sau TASK-1306):** trên develop bút toán đánh giá lại còn ghi đối ứng 4131 (`journal-issue.currency.rules.ts:38`), và dòng nối áp cho cả tài khoản con (`classifyCashFlowPart`), nên hai dòng 413 đang đưa dòng tiền của bút toán đó vào chỉ tiêu 61. Mặc định của dev: 4b chỉ vào danh sách chạy cùng bước 6, sau TASK-1306. Tôi mới đọc code, chưa chạy thử trường hợp này.

### Bước 5 `misa-lookup-23-12`

- Điều kiện chạy: tài khoản đích là tài khoản dùng chung, Đang dùng, chi tiết nhất, không Khóa ghi sổ (QT-30 a). 5112, 5118 chưa có (bước 1b bị dừng) thì hai dòng đó báo thiếu tài khoản đích, các dòng khác vẫn đổi.
- Cũ so với mới: `finnyAccountId` của 7 dòng: 334, 3524, 821, 5112, 5118 từ trống sang 3341, 3525, 82111, 5112, 5118; 1368 từ 1368 sang 1388; 3368 từ 3368 sang 3388. Cột người sửa vẫn để trống. Sau bước: 95 dòng có tài khoản Finny, 23 dòng trống.
- Cách tính đích: `toSeedMisaAccounts` nhận bộ luật làm tham số. Bộ cũ giữ nguyên cho migration đã merge (test H14, H15 của US-11 không đổi). Bộ mới thêm 3348, 3523, 521 cùng tài khoản con, 82112 vào danh sách không ứng và ngoại lệ 1368 ra 1388, 3368 ra 3388. Bước 5 tính theo tệp tài khoản mới cộng 4131, 4132 còn trong danh mục, nên dòng 413 vẫn trống và ra đúng 7 dòng; bước 6 tính theo tệp mới thì thêm dòng 413 (8 dòng, 96 có, 22 trống). Đã tính lại cả hai con số bằng script.
- Nhận ra dòng đã sửa: dòng có người sửa (`editedById` khác trống) luôn Giữ nguyên, trừ khi giá trị đã bằng đích thì Đã đúng (mặc định của dev, Open questions 2); dòng chưa ai sửa theo quy tắc chung.
- Khi trùng: không có dòng thêm mới.
- Nhật ký: 7 dòng Sửa dòng tra, cùng dạng với nhật ký của màn Bảng tra.
- Chạy lại: 7 dòng Đã đúng; dòng 413 không được nhắc.
- Test e2e: H16, E40 đến E44, R16.

### Bước 6, để lại

- Nội dung khi làm: xóa 4131, 4132 chỉ khi không còn dòng nào trỏ tới (tài khoản con, dòng bút toán, số dư, nghiệp vụ mẫu, tài khoản ngầm định, dòng gắn, dòng nối, quy tắc và bảng tra MISA, nguồn tiền, hạng mục chi phí), còn thì chuyển Ngừng dùng; không xóa bút toán; xóa được thì đổi dòng tra 413 ra 413. Bước 4b đi cùng nếu chủ dự án chọn như mặc định.
- Điều kiện: TASK-1306 (issue #77 việc 8) đã lên develop, vì `journal-issue.currency.rules.ts` còn dùng 4131.
- Cách đóng story đúng quy trình: bước 6 nằm ở `out_of_scope` của story và ở mục Việc để lại của index, nên story đạt DONE khi 82 case của đợt này PASS. Khi TASK-1306 xong, mở lại story bằng yêu cầu thay đổi: thêm tiêu chí, thêm case bằng số tiếp theo (append mode), chạy lại release cho phần thêm.

### Khác đặc tả hoặc khác story bản trước, cần biết khi duyệt

- Tài khoản tách thành hai bước 1a, 1b để ba thuộc tính không bị chặn khi bước thêm tài khoản phải dừng vì trùng số hiệu (E7), và để PR nhỏ của nhóm 1 có thể kèm nhóm 4, 5 nếu TASK-1305 cần cả dữ liệu.
- Story bản trước ghi "đổi tám dòng" của tệp tài khoản. Tám dòng đó là so với tệp bản fa60771. So với database hiện nay: ba dòng (1282, 1288, 344) là đổi thuộc tính, nằm trong 33 tài khoản của bước 1a; năm dòng (511, 3348, 3523, 521, 82112) chỉ đổi cột Tài khoản MISA cũ, cột này không lưu trong database mà chỉ dùng để sinh bảng tra ở bước 5.
- Trong khoảng giữa lúc deploy và lúc chạy lệnh, quy tắc dòng gắn đọc ba cột còn mặc định (case E18). Chủ dự án đã chốt không viết code dự phòng.

### Chỗ làm khác plan (25/12/2026)

- Lệnh ghi chạy mỗi bước trong `writeBehindRowLock` của US-12 thay cho `prisma.serializable`: bước 1b cần giữ dòng 511, 21512 và hỏi sổ sau khi giữ. Vẫn là một giao dịch serializable cho mỗi bước, thêm giới hạn chờ khóa 5 giây, cả bước 8 giây; quá hạn thì bước báo "sổ đang bận". Chạy thử không giữ dòng nào.
- Giao diện hiện chưa có màn nhật ký truy cập nên chưa có nhãn loại đối tượng nào ở locale: loại mới `REPORT_LINE` chỉ thêm ở `@finny/shared`.
- Bước 1b: tài khoản con mới thừa hưởng chiều theo dõi và mức kiểm soát của cấp trên đang có trong database, không chỉ của tệp, để giữ QT-08 và QT-81 khi người dùng đã sửa 511 hoặc 21512 (E49).
- Chạy thử lần đầu: bước 5 báo chưa có 5112, 5118 (chạy thử không ghi nên bước 1b chưa thêm) và chỉ đếm 5 dòng; chạy ghi thì đủ 7.
- `isDualBalanceAccount`, `getReportLineMethods`, `getReportTerms` nhận thẳng tài khoản. Tài khoản Không tách mà gửi Tương đương tiền thì nay báo câu "không tách kỳ hạn" theo 5e, trước đây báo câu Tương đương tiền.
- Dòng nhắc dưới ô Cách lấy số của tài khoản lấy số từng tài khoản chi tiết (333, 3383...) có thêm vế "hoặc từng tài khoản chi tiết", cho khớp các cách đang hiện.
- Kết quả của một bước có thêm `pending` (dòng cần đổi mà chưa đổi được, in ở nhãn Lưu ý): tổng kết đếm riêng và không ghi "không còn gì để đổi" khi còn dòng này hoặc còn bước bị dừng.
