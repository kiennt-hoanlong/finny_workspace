# Plan: Phần Lịch sử thay đổi ở từng loại bản ghi

Đặc tả đối chiếu: `finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da`, `quy-tac.md@9fdb4da`, `00-tong-quan.md@9fdb4da`; trả lời của BA ở issue #130, #131, #133, #137, #139; đặc tả phân hệ gốc `docs/r0-fin-02/` và `docs/r0-fin-03.md@7957848`. Rà code trên nhánh `feature/TASK-1538/fin-21-us-04-lich-su-thay-doi` (`d5351fde`), ngày 31/12/2026, đọc tĩnh. Story xây trên phần dùng chung của US-04 (hợp đồng mốc D1, bảng so sánh D2, khóa Liên kết tệp D4, quyền từng mốc D9, route từ màn Nhật ký D8): không viết lại.

Phạm vi theo trả lời issue #130 (30/12/2026): làm mới ở đối tác, tài khoản kế toán, nguồn tiền, năm tài chính. Bút toán và kỳ kế toán không thêm phần mới; chỉ bảo đảm lối từ màn Nhật ký hiện đủ mốc.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Trường và tên bản ghi con của bốn loại mới trong `@finny/shared`; build lại | — | `packages/shared/src/record-history.ts` |
| 2 | Luật dựng mốc: bảng trường của đối tác, tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác, nguồn tiền, năm tài chính; mốc bản ghi con kèm tên; "Mã cũ: bỏ"; số che theo loại đối tác lúc ghi | H01 đến H06, H14, H18, H19, E02, E03, E04, E08, E09, E14, E24, E42, E43 | `finny_be/src/modules/audit-log/record-history.rules.ts`, tệp mới `partner-history.rules.ts` và `.spec.ts` |
| 3 | Service chung: thêm đối tác (đọc bản ghi con và dòng Liên kết tệp), nguồn tiền, năm tài chính; quyền từng mốc cho dòng thiết lập; bảng tra bản ghi đã xóa | H09, H10, E01, E05, E06, E11, E12, E13, E23 | `record-history.service.ts` |
| 4 | Ba route `history` mới, DTO, `@ApiEnvelope`, `@ApiErrors`; e2e quyền của bốn route | H12, H16, H20, E20, E22, E29, E30, E32, R01 đến R05, R07, R10, R12 đến R17, R21, R22 | `partners/partners.controller.ts`, `cash-sources/cash-sources.controller.ts`, `fiscal-years/fiscal-years.controller.ts` và service đọc của từng module; `finny_be/test/partner-history.e2e-spec.ts`, `fin02-history.e2e-spec.ts` |
| 5 | Lối từ màn Nhật ký cho bút toán, kỳ, tham số: đăng ký bút toán với route của US-04 (dòng lương che bằng hàm của FIN-13, dòng `JOURNAL_ENTRY_ATTACHMENT`), nhãn thao tác riêng | H21 đến H28, E33 đến E36, R19, E65 | `audit-log/` (service của US-04), `journal/` (chỉ gọi hàm che dòng lương), `finny_be/test/audit-record-history.e2e-spec.ts` |
| 6 | Hồ sơ nhân viên: nhãn mốc "Sửa · Tài khoản nhận lương" | H29, E37, E38 | `finny_fe/src/features/employee/history-format.ts`, `finny_be/test/payroll-requests.e2e-spec.ts` |
| 7 | Frontend đối tác: `api.ts`, `queries.ts` (`partnerKeys.history`), hook, `history-format.ts`, thẻ lịch sử; đặt vào trang chi tiết | H07, H08, H30, E07, E10, E48, R06, R08, R09 | `finny_fe/src/features/partner/`, `pages/partner-detail-page.tsx` |
| 8 | Frontend tài khoản: thay danh sách riêng bằng khung chung, giữ chữ đang có | H11, E15 đến E18, R11 | `features/account/components/account-history.tsx`, `account-view.ts`, `queries.ts` |
| 9 | Frontend nguồn tiền: bấm dòng mở hộp chỉ xem, phần lịch sử bên dưới | H13, H15, H32, E19, E21, E25, E26, E27 | `features/cash-source/components/cash-source-table.tsx`, tệp mới `cash-source-view-dialog.tsx`, `history-format.ts` |
| 10 | Frontend năm tài chính: phần lịch sử dưới danh sách kỳ | H17, H33, E28, E31, R18 | `features/fiscal-year/` (tệp mới `fiscal-year-history.tsx`, `history-format.ts`), `pages/fiscal-year-periods-page.tsx` |
| 11 | Test bảng đi hết bốn nơi, bàn phím, cây truy cập, đọc lại sau khi lưu; chữ tiếng Việt và tiếng Anh | H31, E39, E40, E41, E44, E46, E47, R20 | `pages/history-pages.test.tsx`, `finny_fe/src/i18n/locales/{vi,en}/*.json` |
| 12 | Liên story và hồi quy theo file TC; sửa test tự động đang có; không sửa file TC của story trước | H34 đến H38, E61 đến E64, E66, R23 | test đang có của FIN-01, FIN-02, FIN-03, FIN-13 |
| 13 | `/release`: ba bề rộng, phóng to thu nhỏ, Chrome | E45, E49 đến E60 | thư mục `artifacts/` của story |

Thứ tự phụ thuộc: mọi việc cần code của US-04; việc 2, 3 cần cách đọc số che của US-01; việc 5 cần màn Nhật ký của US-02. Story nào chưa vào `develop` thì cherry-pick theo `git-workflow.md`.

## Quyết định kỹ thuật

Chỗ ghi **cần duyệt** là chỗ chủ dự án phải chốt trước `/work`.

- **K1, cần duyệt.** Làm theo trả lời issue #130 thay cho ba tiêu chí của story viết theo bản `9fdb4da`: bút toán và kỳ kế toán không có phần "Lịch sử thay đổi" mới, tham số kiểm soát không có phần này. Lý do: BA trả lời ngày 30/12/2026, sau bản `9fdb4da`; bản `764e741` (v2.51) trên `main` đã ghi bảng này vào UC-03. Hệ quả: bớt hai màn, thêm màn chỉ xem của nguồn tiền.
- **K2, cần duyệt.** Dòng của tài khoản ngân hàng, tên gọi khác, thiết lập theo pháp nhân ghi `objectId` là mã của chính bản ghi con, mã đối tác nằm trong giá trị (`partnerId`). Đọc bản ghi con bằng điều kiện trên trường `partnerId` của giá trị trước hoặc giá trị sau, giới hạn ở ba loại đối tượng đó; không có migration. Nếu E12 không đạt 1 giây thì thêm chỉ mục biểu thức trong một migration riêng và báo lại. Phương án khác: thêm cột bản ghi cha vào `audit_logs` (đổi phần ghi của US-01, phải điền lại dòng cũ).
- **K3, cần duyệt.** Khung chi tiết tài khoản bỏ danh sách lịch sử riêng, dùng khung chung để có ô ngày, 20 mốc, "Xem thêm" và bảng so sánh như UC-03. Giữ: chữ của từng mốc lấy từ `describeHistoryEntry`, câu khi chưa có mốc, cách xử lý 404 và đọc lại lỗi (TC-01 H23, E32).
- **K4, cần duyệt.** "Màn mở một nguồn tiền" làm thành hộp xem chi tiết (`Dialog` của mindra-ui, nút "Đóng"), mở bằng bấm dòng; không thêm địa chỉ riêng. Lý do: màn Nguồn tiền đang dùng hộp cho Thêm, Sửa; đặc tả không yêu cầu địa chỉ mở thẳng. Hộp mở qua `useOpenDialog`, lần đọc qua `ReadGateDialog` (L-039).
- **K5.** Phần lịch sử của năm là component của feature `fiscal-year`, do trang `fiscal-year-periods-page.tsx` đặt dưới `AccountingPeriodScreen`: component màn kỳ đã 180 dòng, không thêm vào đó.
- **K6, cần thống nhất với session US-06.** Dòng `JOURNAL_ENTRY_ATTACHMENT` đã có của bút toán được đọc thành mốc "Gắn tệp", "Gỡ tệp" cùng dòng Liên kết tệp mới (D4 của US-04); không sửa dòng cũ.
- **K7.** Mốc của thiết lập theo pháp nhân mang pháp nhân của dòng; quyền xem giá trị xét bằng cơ chế D9 của US-04 với Xem FIN-03 tại pháp nhân đó. Đây là nơi đầu tiên E3 xảy ra với dữ liệu thật trên trang chi tiết.
- **K8.** Số của đối tác che theo loại đối tác lúc ghi dòng, không theo loại hiện tại: dòng của đối tác Cá nhân lưu số dưới khóa riêng và ở dạng che (US-01). Đọc bằng `maskAuditValues`, `maskStoredNumber` của US-01, không viết hàm che mới.
- **K9.** Dòng lương trong bản trước, bản sau của bút toán che bằng chính hàm FIN-13 đang dùng cho trang chi tiết bút toán; không viết luật che thứ hai.
- **K10.** Phần "Lịch sử sửa" của bút toán giữ nguyên sáu thao tác code đang hiện (lập, lưu nháp, ghi sổ, sửa sau ghi sổ, hủy, ghi đảo), dù trả lời #130 ghi người không có Xem FIN-21 "không thấy các mốc lập, ghi sổ": chức năng đã code thì không gỡ. Đang hỏi BA ở Q4.
- **K11.** Tên trường theo issue #131: bảng trường ở backend chỉ giữ khóa; chữ lấy từ khóa locale của nhãn đang có trên trang chi tiết hoặc biểu mẫu của phân hệ gốc, không tạo khóa trùng nghĩa. Trường không có trên màn nào (ví dụ nguồn tạo, đối tác nhận gộp) gom thành một danh sách gửi BA duyệt một lần ở `/work`.
- **K12.** Sau lệnh ghi trên cùng trang (thêm tài khoản ngân hàng, sửa tài khoản, khóa kỳ), phần lịch sử được đọc lại bằng `refreshAfterWrite` với key factory của feature; không gọi `invalidateQueries` rời.

Cơ chế dùng chung của `lessons.md`: bốn trang nằm dưới `SessionGate` có sẵn (L-004); mọi lần đọc qua `useKeptRead` trong `RecordHistoryPanel` và `HistoryFailure` (L-012, L-029); hộp xem nguồn tiền dùng `useOpenDialog`, `ReadGateDialog` (L-033, L-039); đọc lại sau khi ghi dùng `refreshAfterWrite`. Không dùng `useFormLeave`, `LeaveGuard`, `ChoiceReadNotice`, `LimitedInput`: story không có biểu mẫu, ô chữ hay lệnh ghi. Trang FIN-03 nằm ngoài `LeaveGuard`; thẻ lịch sử chỉ đọc nên không cần.

## Bug QC và hành vi đang có trên cùng màn

| Task hoặc bản sửa | Hành vi đã đặt | Commit, PR | Story này |
| --- | --- | --- | --- |
| Issue #48, TASK-1247 phần 2 | Dòng đầu lịch sử tài khoản ghi "Thêm tài khoản" kèm người làm, thời điểm (TC-01 H23) | PR của FIN-02 US-01 | Giữ chữ; đổi khung theo K3 |
| Rà soát 28/12/2026 (C4) | Đọc lại lịch sử lỗi thì giữ mốc đang có, báo lỗi bên dưới; 404 thì ẩn (TC-01 E32) | `51b2fa9d`, `1f98f341` | Giữ (R11, E18) |
| Bản sửa câu báo FIN-02 | Bấm "Hiện" số tài khoản nguồn tiền lỗi thì nói rõ lý do | `a295688c` | Giữ; bấm nút "Hiện" không mở hộp xem (E19, H36) |
| Bản sửa màn năm và kỳ | Câu báo ở góc sau khi lưu; câu của đặc tả khi lệnh bị từ chối | `aac40724`, `96969940` | Giữ (H37) |
| FIN-02 TC-05 R27 | Lịch sử khóa kỳ không có route sửa, xóa | PR của FIN-02 US-05 | Giữ; hộp "Lịch sử" của kỳ không đổi |
| TASK-1358, issue #129, TASK-1459 | 20 mốc, "Xem thêm", khoảng ngày ngược ở khung chung | PR #177, `d278ad42` | Giữ qua US-04; bốn nơi mới theo cùng hành vi (E64) |
| TASK-1461 đến TASK-1466 | Biểu mẫu hồ sơ nhân viên; lịch sử ghi mã đã chuẩn hóa | `1742d165` | Giữ (H38) |

Không tìm thấy task `[Bug]` nào của QC về phần lịch sử ở trang chi tiết đối tác, màn Nguồn tiền, trang kỳ: ba nơi này chưa có phần lịch sử.

## Bảng ảnh hưởng

Tìm bằng `git grep` các tên `RecordHistoryService`, `RecordHistoryPanel`, `HISTORY_PAGES`, `AccountHistory`, `describeHistoryEntry`, `partnerAuditEntry`, `JournalHistoryService`, `EMPLOYEE_HISTORY_FIELDS`, `CashSourceTable`, `AccountingPeriodScreen`.

| Nơi bị chạm | Dùng gì | Story | Case kiểm |
| --- | --- | --- | --- |
| Trang chi tiết đối tác (`partner-detail-page.tsx`, `features/partner`) | Thêm một thẻ; `partnerKeys` thêm khóa lịch sử | FIN-03 US-01, US-02, US-06 | H34; hồi quy TC-01 H12, E04 |
| Phần ghi nhật ký của đối tác (`partner-audit.service.ts`, `partner-company-settings.service.ts`, `partners.service.ts`) | Chỉ đọc dòng đã ghi; không sửa nơi ghi | FIN-03 US-07 | E61 |
| Khung chi tiết tài khoản (`account-history.tsx`, `account-detail-panel.tsx`, `account-view.ts`) | Đổi sang khung chung | FIN-02 US-01 | H35, R11; US-04 E37 chạy lại |
| Màn Nguồn tiền (`cash-source-table.tsx`, `cash-source-screen.tsx`, `cash-source-dialogs.tsx`) | Dòng thành bấm được, thêm một hộp | FIN-02 US-03 | H36, E19 |
| Trang kỳ của năm (`fiscal-year-periods-page.tsx`) | Thêm một vùng dưới danh sách kỳ | FIN-02 US-02, US-05 | H37, E31 |
| Hộp "Lịch sử" của kỳ (`period-history-dialog.tsx`, `period-locks.controller.ts`) | Không chạm | FIN-02 US-05 | H37, E28 |
| Lịch sử sửa bút toán (`journal-history.service.ts`, `journal-entry-reads.controller.ts`) | Không chạm; hàm che dòng lương được gọi thêm từ `audit-log` | FIN-13 | E63, H25 |
| Thẻ lịch sử hồ sơ nhân viên (`employee/history-format.ts`) | Nhãn một mốc | FIN-01 US-09 | H29, H38 |
| `RecordHistoryService`, `record-history.rules.ts`, sáu nơi gọi đang có | Thêm ba loại bản ghi | FIN-01 US-06 đến US-09; FIN-21 US-04 | E64; hồi quy của US-04 |
| Route `GET /audit-logs/record-history` và khung ở màn Nhật ký | Thêm loại bút toán, bản ghi con của đối tác | FIN-21 US-02, US-04 | E65, H22 |
| Cách đọc số che | Gọi `maskAuditValues`, `maskStoredNumber` | FIN-21 US-01 | E66 |
| Dòng Liên kết tệp, dòng `JOURNAL_ENTRY_ATTACHMENT` | Chỉ đọc | FIN-21 US-06, US-08 | H10, E34 |
| Thay đổi chờ Tổng giám đốc xác nhận (nguồn tiền, năm) | Mốc có khi thay đổi có hiệu lực | FIN-21 US-11 | E22, E29 |
| Các danh mục FIN-02 khác | Không chạm | FIN-02 | E62 |
| `SessionGate`, cách xử lý thiếu quyền | Không chạm; trang không đổi địa chỉ | FIN-01 US-03, US-13, US-16 | R23 |

## Yêu cầu chung của phân hệ

Theo `00-tong-quan.md@9fdb4da`, bảng Yêu cầu chung.

| Dòng | Áp dụng thế nào |
| --- | --- |
| 1. Giờ Việt Nam | Đã có nhờ `composeHistoryRange` và `formatVnDateTime` của khung chung; E06 |
| 2. Quy ước giao diện chung | Đã có nhờ khung chung của US-04 (câu lọc không ra, định dạng ngày, số); làm riêng ở việc 9: hộp xem chi tiết dùng nút "Đóng" |
| 3. Trình duyệt, bàn phím | Chỉ cam kết Chrome; bàn phím làm riêng ở việc 9, 11 (E21, E40) |
| 4. Tệp tối đa 20 MB | Không áp dụng: story không tải tệp |
| 5. Việc chạy theo lịch | Không áp dụng: story không có job |
| 6. Ghi nhật ký cùng giao dịch; 7 ngày và 50 dòng | Không áp dụng: story không ghi; lịch sử theo A1 là 20 mốc (E61 kiểm không ghi dòng nào) |
| 7. Đang tải, mất kết nối | Đã có nhờ `useKeptRead`, `HistoryFailure`, `ReadGateDialog`; R08, R18, E25. MSG-CHUNG-34 và thanh tiến độ tệp không áp dụng |
| 8. Nút của biểu mẫu và hộp thoại | Hộp xem nguồn tiền là hộp xem chi tiết: nút "Đóng" (H13, E21); MSG-CHUNG-37 không áp dụng vì không có biểu mẫu |
| 9. Hai người cùng làm | Không áp dụng cho lệnh ghi; phần đọc khi người khác vừa sửa hoặc xóa: E11, E18, E26 |
| 10. Nút "Đang xử lý…" | Không áp dụng: không nút nào của danh sách này thuộc story; "Xem thêm" khóa trong lúc tải, đã có |
| 11. Ô nhập chữ nhiều dòng | Không áp dụng: story không có ô chữ |

## Câu hỏi cho BA

Bảng đầy đủ đã gửi session điều phối ngày 31/12/2026; chưa có số issue. Không câu nào chặn `/work`: trong lúc chờ làm theo đề xuất.

- Q1: lịch sử của năm tài chính có gồm mốc Khóa kỳ, Mở lại của từng kỳ (bản ghi con theo UC-03 bước 1) hay không, vì FIN-02 ghi nút "Lịch sử" của kỳ "là việc khác". Đề xuất: không gồm.
- Q2: thay đổi của nguồn tiền, năm tài chính đang chờ Tổng giám đốc xác nhận có mốc lúc gửi, lúc xác nhận, hay chỉ một mốc khi có hiệu lực. Đề xuất: một mốc khi có hiệu lực, như yêu cầu đổi mã đối tác.
- Q3: dòng Nợ Có của bút toán không có dòng nhật ký riêng (nằm trong bản chụp của bút toán); tên bản ghi con ghi thế nào. Đề xuất: hiện trong bảng so sánh theo số thứ tự dòng.
- Q4: phần "Lịch sử sửa" đang hiện cả mốc lập, lưu nháp, ghi sổ, ghi đảo; trả lời #130 ghi người không có Xem FIN-21 không thấy mốc lập, ghi sổ. Đề xuất: giữ như đang có.
- Đang chờ sẵn: Q4 của US-04 (bản ghi nạp sẵn không có mốc Thêm, áp cho tài khoản nạp sẵn và Khách lẻ). Đã có trả lời, làm theo: #130, #131, #133, #137, #139.

## Chỗ đặc tả mới khác hành vi đang có

- Bản `main` của repo BA (`7957848`, FIN-21 v2.51 ở `764e741`) đã khác `9fdb4da` ở 12 tệp của `r0-fin-21`: UC-03 có bảng loại bản ghi của #130, thêm thao tác Ghi đảo (STT 26), câu về tên lúc ghi của #137. Plan dẫn câu theo `9fdb4da` và trả lời issue; nội dung trùng với `764e741`.
- Khung chi tiết tài khoản: đang là danh sách không có ô ngày, "Xem thêm", bảng so sánh; đặc tả yêu cầu theo UC-03 (K3).
- Màn Nguồn tiền: bấm dòng hiện không làm gì; đặc tả v2.81 thêm màn chỉ xem (K4).
- Trang chi tiết đối tác: chưa có thẻ lịch sử, thẻ Thiết lập theo pháp nhân chưa đặt trên trang (component đã có, ngoài phạm vi story này).

## Chỗ story cần sửa (báo session điều phối, không tự sửa)

- `in_scope` và tiêu chí 2, 3: viết theo `9fdb4da`; theo trả lời #130 thì bút toán dùng "Lịch sử sửa" đang có, kỳ dùng nút "Lịch sử" đang có, tham số kiểm soát không có phần này.
- `out_of_scope`: "chờ trả lời issue #130; BA chọn phương án A thì mở story US-17": BA đã chọn B, không cần US-17.
- `in_scope` thiếu màn chỉ xem của nguồn tiền (FIN-02 v2.81, `16-nguon-tien.md` bước 1).
- `feasibility.gaps`: thêm việc dòng bản ghi con của đối tác không mang mã đối tác ở `objectId` (K2); mục LeaveGuard đã kiểm, không cần.
- `sources.figma`: chưa tra được khung của bốn nơi mới (tệp Figma của FIN-21 đã chuyển, chưa có mã tệp mới); ở 1440 so theo khung chung 823:12096 và bố cục trang đang có.
- `depends_on`: thêm FIN-21 US-01, US-02; `Open questions`: câu 1 đã có trả lời.

## Ước lượng số session /work

Ba session:

1. Backend và `@finny/shared`: việc 1 đến 6.
2. Frontend bốn nơi: việc 7 đến 11.
3. Liên story, hồi quy, `/release`: việc 12, 13.

Thêm một session nếu US-02 hoặc US-04 chưa có code lúc bắt đầu (phải chờ hoặc cherry-pick), hoặc nếu K2 phải thêm migration.
