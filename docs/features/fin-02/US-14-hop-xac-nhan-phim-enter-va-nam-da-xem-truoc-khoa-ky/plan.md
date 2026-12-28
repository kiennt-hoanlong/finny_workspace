# Plan: hộp xác nhận và phím Enter; năm đã xem trước khóa kỳ (chưa có mã Tasky)

Trạng thái: đã làm xong code 28/12/2026, chưa commit. Đọc code trên nhánh `fix/fin-02-period-lock-dialogs` (8f7d1eb7) ngày 2026-12-28. Đặc tả đọc từ bản chép `docs/product/release-0`, chưa đối chiếu lại với `finny-tai-lieu-ba`.

Hai lỗi độc lập, làm thành hai commit: C1 chỉ frontend, C2 chỉ backend. Không migration, không thêm mã lỗi. API năm tài chính thêm cờ `hasEntries`; file locale thêm hai câu của issue #16.

## C1. Hộp Khóa kỳ, Mở lại kỳ làm ngay khi bấm Enter

Hiện trạng: `period-lock-dialog.tsx` và `period-reopen-dialog.tsx` bọc nội dung trong `<form onSubmit>` với nút chính `type="submit"`. Hộp vừa mở thì con trỏ ở ô Kỳ chỉ đọc (phần tử nhận được con trỏ đầu tiên), nên Enter ngay lúc đó khóa kỳ. Nút Khóa kỳ đang mờ thì trình duyệt không gửi, nên lỗi chỉ lộ khi đủ sáu điều kiện. Mọi hộp Xóa, Ngừng dùng khác của FIN-02 đi qua ba component dùng chung, nút `onClick`, không có form: không phải sửa, chỉ thiếu test giữ.

Cách sửa:

1. Hai hộp thay `<form noValidate className={styles.dialogForm} onSubmit={handleSubmit}>` bằng `<div className={styles.dialogForm}>` để giữ bố cục.
2. Nút chính thành `type="button"` với `onClick` gọi `handleSubmit` của react-hook-form (đang có sẵn trong component); lỗi lý do trống ở Mở lại kỳ vẫn hiện như cũ.
3. Ô Lý do là `textarea` nên Enter vẫn xuống dòng. Esc và Không đi qua `onOpenChange`, `onClose`, không đổi.
4. Không đụng `ConfirmPasswordDialog`, `ApprovalSendDialog`, các biểu mẫu thêm, sửa.

Test: jsdom không tự đặt con trỏ khi hộp mở (`showModal` là bản giả), nên test tự đặt con trỏ vào đúng phần tử trình duyệt sẽ chọn rồi mới `user.keyboard('{Enter}')`. Chạy test trước khi sửa để thấy H01, H02 đỏ.

## C2. Năm đã mở hộp Khóa kỳ thì xóa, sửa trả 500

Hiện trạng: `PeriodLockService.preview` và `lock` (module period-locks) gọi `ledgerLocks.reconcile`, tạo `BalanceReconciliationRun` loại Khóa kỳ có `periodId` trước khi xét điều kiện. `remove` và `rewritePeriods` trong `fiscal-year-writes.service.ts` gọi `accountingPeriod.deleteMany`, bị khóa ngoại `balance_reconciliation_runs_periodId_fkey` chặn. Ba case tái hiện đang nằm trong `finny_be/test/fiscal-years.e2e-spec.ts` (chưa commit).

Khóa ngoại RESTRICT trỏ tới kỳ và tới năm, và cách story xử lý:

| Bảng | Xử lý |
| --- | --- |
| `balance_reconciliation_runs.periodId` | Xóa năm: xóa lượt không giữ dòng lệch của năm khác, lượt còn lại đặt rỗng. Sửa năm: đặt rỗng (việc 3) |
| `period_lock_events`, `document_number_sequences.closedByPeriodId`, `ledger_integrity_runs`, `ledger_integrity_findings` | Chỉ có khi kỳ từng khóa: đã bị chặn bằng lịch sử khóa |
| `journal_entries.periodId`, `.fiscalYearId`; `journal_entry_revisions.previousPeriodId` | Xét trước khi ghi (việc 2) |
| `balance_discrepancies.periodId` | Có cả ở kỳ của năm chưa từng có bút toán: đối soát mang chênh lệch cuối kỳ của năm trước sang mọi kỳ tới ngày hiện tại (`compareSubject`). Xóa năm: xóa cùng ghi chú và phần gắn tệp (việc 3). Sửa năm: **CHƯA ĐẠT**, rơi vào lưới cuối (việc 4) |
| `account_balances`, `account_party_balances`, `misa_exports`, `journal_number_counters.fiscalYearId` | Chỉ sinh ra khi kỳ, năm từng có bút toán; còn sót thì lưới cuối (việc 4) |
| `accounting_policy_choices.fiscalYearId` | Đã xét (`policyChoices`) |

Cách sửa đã chọn:

1. **Module journal** (chủ của bảng lượt đối soát và bút toán), trong `CatalogueUsageService` đã export: sửa `yearHasEntry` để tính thêm bút toán từng ở kỳ của năm (`journal_entry_revisions.previousPeriod.fiscalYearId`); thêm một hàm trả tập id các năm có bút toán của công ty cho danh sách; thêm `releaseRunsOfYear(tx, companyId, fiscalYearId)`: một câu `updateMany` đặt `periodId = null` cho lượt có `period.fiscalYearId` là năm đó; thêm `deleteReconciliationOfYear(tx, companyId, fiscalYearId)`: xóa dòng lệch ở kỳ của năm cùng phần gắn tệp, xóa lượt của năm không còn tìm ra (`discrepancies`) và không đóng (`closedDiscrepancies`) dòng lệch nào, rồi gọi `releaseRunsOfYear` cho phần còn lại. Không viết hàm thứ hai cho việc `yearHasEntry` đã làm.
2. **Chặn trước khi ghi.** `FiscalYearsModule` import `JournalModule` (không vòng: `JournalModule` không import module nào của năm tài chính). Trong giao dịch serializable sẵn có: `remove` ném `hasData` khi năm có bút toán; `update` ném `fieldLocked` khi năm có bút toán mà lệnh đổi năm, ngày hoặc kỳ đầu tiên. Thứ tự các lời từ chối cũ giữ nguyên.
3. **Xóa hoặc thả lượt.** Ngay trước `accountingPeriod.deleteMany`, bằng chính `tx`: `remove` gọi `deleteReconciliationOfYear` (chủ dự án quyết 28/12/2026: năm chưa có bút toán thì xóa luôn lượt và dòng lệch; tệp gốc giữ trong kho theo FIN-21 QT-22), `rewritePeriods` gọi `releaseRunsOfYear` (chưa quyết xóa ở đây). Một lượt so số dư của cả công ty nên có thể giữ dòng lệch của năm khác kèm ghi chú và tệp: lượt đó chỉ thả. Lượt đã thả khi sửa năm không còn trỏ tới năm nào, nên xóa năm sau đó không xóa lượt này (E15). Năm bị từ chối thì ném trước bước này, nên lượt của năm có kỳ từng khóa không đổi.
4. **Lưới cuối.** P2003 làm hỏng cả giao dịch nên bắt ở ngoài `prisma.serializable`: trong `remove` và trong `saving`. Dùng `isForeignKeyViolation` có sẵn, chỉ nhận khóa ngoại trỏ tới kỳ hoặc năm (tên chứa `eriodId_fkey` hoặc `fiscalYearId_fkey`; kiểm lại tên thật của khóa ngoại ghép `accounting_periods` tới `fiscal_years`). `remove` đổi thành `hasData`, `update` thành `fieldLocked`. P2003 khác, ví dụ của tệp đính kèm, đi tiếp như cũ. P2003 của `balance_reconciliation_runs_periodId_fkey`, và khi xóa năm cả `balance_discrepancies_periodId_fkey`, không phải dữ liệu (một lượt vừa chạy): chạy lại giao dịch, tối đa 5 lần, hết lượt thì trả `LEDGER_BUSY` (409). Phía xem trước và lệnh khóa: `startPeriodLock` gặp P2003 này thì trả 404 như kỳ không tồn tại.
5. **View.** `toFiscalYearView` nhận thêm "năm có bút toán": `areDatesLocked` và `isFirstPeriodLocked` là `true` khi có lịch sử khóa hoặc có bút toán. `FiscalYearReadsService` đọc tập năm có bút toán một lần cho cả danh sách, đi từ các năm của công ty và hỏi `EXISTS` cho từng năm. Frontend đã khóa ô theo hai cờ này (`fiscal-year-period-fields.tsx`). View trả thêm cờ `hasEntries`; `getLockedDescriptionKey` chọn câu dưới tiêu đề hộp Sửa theo lý do đầu tiên khớp: bút toán, rồi kỳ từng khóa (nguyên văn BA, issue #16).

Các hướng đã loại:

| Hướng | Lý do loại |
| --- | --- |
| Xem trước không ghi lượt | Trái FIN-13 4.13 bước 1 và QT-55 d (lượt chạy ngay khi bấm khóa kỳ); hỏng liên kết tới kết quả lượt ở điều kiện 3d |
| Xóa mọi lượt cùng kỳ | Lượt có thể đã tìm ra hoặc đóng dòng lệch của năm khác: xóa là mất dòng lệch, ghi chú, tệp. Khi xóa năm chỉ xóa lượt không giữ dòng lệch của năm khác |
| Xóa lượt khi sửa năm, ngày, kỳ đầu tiên | Trái QT-58, chủ dự án chưa quyết; năm vẫn còn nên giữ lịch sử |
| Đổi khóa ngoại sang SET NULL | Cần migration; cách đã chọn làm cùng việc ở một câu lệnh có chủ đích |

## Việc theo thứ tự làm (test viết trước)

| # | Lỗi | Việc | TC | File |
| - | --- | ---- | -- | ---- |
| 1 | C1 | Test Enter và bấm nút cho hai hộp; bỏ form, nút `type="button"` | H01, H02, E01 đến E05, R01 | `finny_fe/src/pages/period-lock.test.tsx`, `period-reopen.test.tsx`; `features/fiscal-year/components/period-lock-dialog.tsx`, `period-reopen-dialog.tsx` |
| 2 | C1 | Test giữ cho ba hộp dùng chung và cho biểu mẫu giữ Enter | H03 đến H05, R02 | test mới cạnh `confirm-question-dialog.tsx`, `account-confirm-dialog.tsx`, `fiscal-year-confirm-dialog.tsx`; `pages/fiscal-year-edit.test.tsx` |
| 3 | C2 | Các hàm ở module journal, kiểm bằng e2e trên Postgres thật | E11, E14, R13 | `finny_be/src/modules/journal/catalogue-usage.service.ts`, `ledger-check-runs.service.ts`, `test/catalogue-usage.e2e-spec.ts` |
| 4 | C2 | Chặn trước khi ghi, thả lượt, lưới cuối | H10 đến H12, E10 đến E15, R10 đến R17 | `fiscal-year-writes.service.ts`, `fiscal-years.module.ts`, `test/fiscal-years.e2e-spec.ts` (nối vào ba case tái hiện đang có) |
| 5 | C2 | Hai cờ khóa ô ở view | H13, H14 | `fiscal-year.view.ts`, `fiscal-year-reads.service.ts` và spec; `packages/shared/src/fiscal-year.ts`; frontend `fiscal-year-view.ts`, `schemas.ts`, locale |
| 6 | — | Cập nhật `docs/features/fin-02/index.md`: dòng US-14 và hai dòng US-02 ở mục "Chờ bút toán và sổ cái" (bỏ phần đã làm) | — | `index.md` |

Chạy trước khi báo xong: `pnpm lint`, `prettier`, `type-check`, `test` ở backend; thêm `test:ci`, `i18n:check` ở frontend; e2e backend với `docker-compose.test.yml` (quy tắc dựa vào database nên bắt buộc). Kiểm tay C1 trên Chrome vì jsdom không có con trỏ tự động của hộp.

## Chưa đạt

- CHƯA ĐẠT: năm chưa có bút toán mà còn dòng lệch ở kỳ của nó thì không sửa được ngày, kỳ đầu tiên. Trả câu QT-93 h, không mất dữ liệu (R17 FAIL). Chủ dự án mới quyết xóa dòng lệch khi xóa năm, chưa quyết khi sửa. Cách tránh khi năm nằm đầu hoặc cuối và kỳ của nó không còn số dư lưu: xóa năm rồi mở lại với ngày đúng.

## Việc để lại

- QT-14.1 e, vế "kỳ đầu tiên không đổi được sau lần ghi sổ đầu tiên của công ty": story chỉ khóa khi chính năm đầu tiên có bút toán. Công ty ghi sổ ở năm thứ hai rồi đổi kỳ đầu tiên của năm đầu tiên còn trống vẫn được. `CatalogueUsageService.companyHasPostedEntry` có sẵn, chưa ai gọi.
- Không xóa năm chứa kỳ đầu tiên khi công ty đã ghi sổ ở năm khác (issue #15).
- Câu mô tả hộp Sửa dòng 5 của issue #16, khi công ty đã ghi sổ ở năm khác và chỉ ô kỳ đầu tiên bị khóa, làm cùng QT-14.1 e ở trên: "Công ty đã có bút toán ghi sổ: kỳ đầu tiên dùng Finny không sửa được."
- `period-error-text.ts` (frontend) chưa có câu riêng cho 404 của xem trước và lệnh khóa khi kỳ vừa bị xóa: để lại vì PR #195 đang sửa file này.
- Dữ liệu dev đã dính lỗi tự hết sau khi sửa code: lần xóa kế tiếp xóa lượt, lần sửa kế tiếp thả lượt. Không cần `seed-update`.

## Rủi ro

- Xem trước chạy cùng lúc với xóa năm: đã xử lý ở cả hai phía (mục 4 của C2, E13). Lượt đang chạy mà bị xóa thì tự dừng, ghi một dòng lỗi vào log máy chủ, người bấm nhận 404.
- Xóa lượt và dòng lệch khi xóa năm là ngoại lệ của QT-58, đặc tả chưa ghi: cần báo BA.
- Lượt Hằng đêm đã tìm ra dòng lệch bị xóa vẫn giữ số dòng lệch lúc chạy, nên số ở danh sách lượt có thể lớn hơn số dòng còn xem được.
- Lưới cuối trả câu "đã có dữ liệu" mà không nói dữ liệu nào (câu hỏi 3 của story).
- Lượt Khóa kỳ không còn kỳ (sau khi sửa năm, hoặc có dòng lệch khi xóa năm): màn lịch sử đối soát không đọc kỳ của lượt (`RUN_SELECT` không có `periodId`), nhưng báo cáo nào về sau lọc lượt theo kỳ sẽ không thấy các lượt này.
- Danh sách năm thêm một truy vấn hỏi năm nào có bút toán; `journal_entries` đã có chỉ mục theo công ty và năm; phần đọc `journal_entry_revisions` theo kỳ cũ chưa có chỉ mục riêng.
- Enter ở nút đang giữ con trỏ vẫn làm (câu hỏi 1): nếu BA muốn chặn cả trường hợp này thì phải sửa thêm ba hộp dùng chung.
