# Plan: Lỗi lẻ của Nguồn tiền và Đánh số chứng từ (US-21)

Đặc tả đối chiếu: finny-tai-lieu-ba `docs/r0-fin-02.md` commit 22596f2 (25/12/2026). Việc 8 (T7) và câu báo của việc 6 (V23): chủ dự án chốt 28/12/2026, đều theo phương án (a).

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | T16, V22 (backend): `findKindErrors` trả lỗi theo từng ô: 3c ở `bankId` khi thiếu ngân hàng, ở `accountNumber` khi thiếu số tài khoản; 3d ở từng ô âm; 3e của `maxCashBalance` xét riêng, không bị ô kia che. Sửa test cũ đang chờ `bankId` cho trường hợp thiếu số | E01, R02, R04 | `finny_be/src/modules/cash-sources/cash-source.rules.ts`, `cash-source.rules.spec.ts`, `finny_be/test/cash-sources.e2e-spec.ts`, `cash-source-balance.e2e-spec.ts` |
| 2 | V22 (frontend): truyền `allowNegative` cho `NumberInput` của hai ô số tiền; câu 3d đã có ở locale và đi qua `errorOf` | H01, R01, R02 | `finny_fe/src/features/cash-source/components/cash-source-amount-field.tsx`, `finny_fe/src/pages/cash-sources-page.test.tsx` |
| 3 | T16 (frontend): chỉ thêm test màn hình cho câu 3c dưới ô Số tài khoản và dưới cả hai ô (ô đã đọc `errorOf('accountNumber')`) | R03, R04 | `finny_fe/src/pages/cash-sources-page.test.tsx` |
| 4 | V25 (dùng chung): thêm chế độ gõ tự do cho `Lookup`: prop tùy chọn `typedText` và `onTypedTextChange`; có prop thì chữ gõ không khớp dòng nào được giữ khi rời ô và báo ra ngoài, chọn một dòng thì xóa chữ gõ; không có prop thì hành vi cũ không đổi. `BankLookup` chuyển tiếp prop | H03 | `finny_fe/src/mindra-ui/components/lookup/lookup.tsx`, `lookup.test.tsx`, `finny_fe/src/features/partner/components/bank-lookup.tsx` (chỉ nếu kiểu prop cần) |
| 5 | V25 (nguồn tiền): với Ví điện tử dựng `BankLookup` nhãn "Nhà cung cấp ví" trên danh mục đã lọc Ngân hàng nước ngoài: chọn thì đặt `bankId` và xóa `walletProvider`, gõ thì ngược lại (giới hạn 200 ký tự, câu cắt `error.walletCut` giữ nguyên); ô khóa hiện tên ngân hàng hoặc tên đã gõ; lỗi của `bankId` hoặc `walletProvider` hiện dưới ô này. `toCashSourceInput` gửi `bankId` cho cả Ví điện tử. Backend `toStored`: có `bankId` thì `walletProvider` lưu trống; kiểm Ngân hàng nước ngoài đã áp cho mọi loại | H02, H03, E02, R05 | `finny_fe/src/features/cash-source/components/cash-source-bank-fields.tsx` (tách `cash-source-wallet-field.tsx` nếu quá 200 dòng), `cash-source-view.ts`, `cash-source-view.test.ts`, `finny_be/src/modules/cash-sources/cash-source-writes.service.ts`, `finny_be/test/cash-sources.e2e-spec.ts` |
| 6 | V23: `usePatternTyping` không nhận ký tự không thể thuộc mẫu khi gõ; trả thêm `unread` (chữ trong ô mà `readTypedPattern` không đọc được). `NumberingPatternEditor` thêm prop `onUnreadChange`; biểu mẫu 4.17 giữ `patternUnread` và schema báo lỗi ở `pattern` khi khác rỗng; biểu mẫu loại chứng từ làm tương tự với `suggestedPattern`. Câu báo: khóa mới `numberingRule:error.patternUnread` (vi, en) theo câu chủ dự án chốt 28/12/2026 | E03, R06, R07 | `finny_fe/src/features/numbering-rule/use-pattern-typing.ts`, `typed-pattern.ts`, `typed-pattern.test.ts`, `components/numbering-pattern-editor.tsx`, `components/numbering-rule-fields.tsx`, `schemas.ts`, `schemas.test.ts`, `use-numbering-rule-form.ts`; `finny_fe/src/features/voucher-type/components/voucher-type-numbering-fields.tsx`, `voucher-type/schemas.ts` (thêm một trường và một dòng kiểm); `finny_fe/src/i18n/locales/{vi,en}/numbering-rule.json` |
| 7 | T11: hàm thuần `getNumberingYear(day, years)` (Năm của năm tài chính chứa ngày, không có thì năm dương lịch); `composeSampleNumber`, `composeChangeSampleNumber` nhận danh sách năm; `useNumberingRuleForm` đọc năm bằng `useFiscalYearListQuery({})`, truyền xuống `NumberingWayOptions`. Năm chưa đọc xong thì không hiện số ví dụ, đọc lỗi thì hiện lỗi kèm nút Tải lại; chỉ in năm dương lịch khi đã biết các năm mà không năm nào chứa ngày | H04, E04, E05 | `finny_fe/src/features/numbering-rule/numbering-view.ts`, `numbering-view.test.ts`, `use-numbering-rule-form.ts`, `components/numbering-way-options.tsx`, `finny_fe/src/pages/numbering-rules-page.test.tsx` |
| 8 | T7 (chủ dự án chốt 28/12/2026, phương án a): tách "có quyền Sửa" (`usePermission`) khỏi "ghi được" (`useWritePermission`) ở ba chỗ chọn câu `update` hay `view`; ở pháp nhân ngừng hoạt động ẩn câu nhắc 1a và bỏ câu "Hãy…" của 2a, Xóa 2a | E06, E07 | `finny_fe/src/features/numbering-rule/components/numbering-rule-screen.tsx`, `components/numbering-dialogs.tsx`, `use-numbering-error-text.ts`, `finny_fe/src/pages/numbering-rules-page.test.tsx` |
| 9 | Phát hiện thêm (session điều phối giao 28/12/2026): bấm Hiện số tài khoản mà yêu cầu lỗi thì không báo gì, bấm lại cũng không gọi lại. Đổi `useAccountNumberQuery` thành `useRevealAccountNumberMutation`, lỗi báo ở góc màn hình; mất kết nối dùng `common:error.network` vì không có gì đang lưu | E11 | `account-number-cell.tsx`, `hooks.ts`, `queries.ts`, `api.ts`, `cash-sources-page.test.tsx` |
| 10 | Phát hiện thêm (câu H2, session điều phối chốt 28/12/2026): `reveal` ghi một dòng `EAuditAction.Reveal` trong cùng giao dịch với lần đọc, `after` chỉ có tên ô, không có số. Báo cáo cuối tháng tự đếm theo người (QT-21a f) vì đọc mọi dòng nhật ký của pháp nhân | E12 | `cash-source-reads.service.ts`, `cash-sources.controller.ts`, `test/cash-sources.e2e-spec.ts` |

## Quyết định kỹ thuật

- V25 lưu gì: chọn trong danh mục thì lưu `bankId` (cột đã có, `walletProvider` trống); gõ thì lưu `walletProvider`. Đã kiểm các nơi đọc: `toCashSourceView` trả cả hai; bảng (`cash-source-table.tsx`), sắp xếp (`cash-source-view.ts`), nội dung đề nghị (`describeCreation`) đều lấy tên ngân hàng trước rồi tới tên gõ; `CONFIRMED_LOCKED_FIELDS` khóa cả hai; DTO nhận `bankId` cho mọi loại; nhãn Thiếu tệp và 3c chỉ xét loại Ngân hàng. Không có nơi nào khác đọc `bankId` của nguồn tiền. Không đổi schema.
- V25 component: repo không có ô vừa chọn vừa gõ; `Lookup` của mindra-ui bỏ chữ gõ khi rời ô. Thêm chế độ tùy chọn vào `Lookup` thay vì viết component thứ hai; các ô đang dùng `Lookup` không đổi vì không truyền prop mới.
- T16, thiếu cả hai: mỗi ô một lỗi, cùng câu 3c (FIN-01 mục 6 dòng 8, L-008). Mã lỗi không đổi, chỉ đổi `field`.
- T11 nguồn năm tài chính: `GET /fiscal-years` qua `useFiscalYearListQuery({})` của `@/features/fiscal-year` (accounting-policy đã dùng cách này), không thêm trường vào response của màn đánh số. Chỉ đọc, không sửa file của màn Năm tài chính.
- T11, ô Mẫu số gợi ý của 4.10 (`voucher-type-view.ts`, `getSampleYear`): không sửa. Câu ví dụ ghi rõ "năm {{year}}" và in đúng năm đó, loại chứng từ dùng chung cho mọi pháp nhân nên không gắn với năm tài chính của một pháp nhân.
- File của session khác: việc 6 thêm một trường và một dòng kiểm vào `voucher-type/schemas.ts` (V20 cũng sửa file này, khác chỗ). Không đụng `cash-source/schemas.ts`, `*-error-text.ts`, `common.json`, `lib/error-text.ts`.

## Khác với kế hoạch khi làm

- Việc 4, 5: `Lookup` ở chế độ gõ tự do báo chữ ra ngoài ngay từng ký tự (không đợi rời ô), nên biểu mẫu luôn giữ đúng chữ đang hiện. `bank-lookup.tsx` không phải sửa. Ô ví tách ra `cash-source-wallet-field.tsx`. Luật "không bao giờ cả hai" ở backend là hàm `pickWalletProvider` trong `cash-source.rules.ts` để có unit test.
- Việc 1: `cash-source-balance.e2e-spec.ts` không có chỗ nào chờ lỗi ở ô cũ nên không sửa.
- Việc 6: chữ có dấu cũng không gõ được vào ô vì mẫu không đọc được; dán hoặc kéo thả thì chữ vẫn vào ô. Chữ không đọc được là trường riêng `patternUnread` của hai biểu mẫu, lỗi nằm ở chính trường đó (không ở `pattern`) để sửa ô là câu báo tự mất; còn chữ đó thì không báo thêm lỗi nào khác của mẫu số. Nút chèn thành phần giữ nguyên chữ trong ô, chọn một cách gợi ý thì thay cả ô. `patternUnread` không gửi lên backend. Ví dụ "gõ 12 khi mẫu chưa có năm" không đúng: "12" đọc được thành Năm 2 số; ví dụ đúng là "1", "{YYY", 11 chữ số.
- Việc 8: hook `use-numbering-advice.ts` trả `update`, `view` hoặc `inactive`, dùng ở cả ba chỗ.
- Việc 7: thêm `components/numbering-rule-head.tsx` để truyền danh sách năm xuống `NumberingWayOptions`.

## Sửa sau review vòng 1 (28/12/2026)

- M1 (E08): lời từ chối của máy chủ dưới một ô chỉ còn khi ô đó và các ô nó phụ thuộc (loại nguồn, loại tiền) vẫn như lúc bấm Lưu, theo cách của biểu mẫu loại chứng từ (`sentValues`): `use-cash-source-form.ts`, `cash-source-form-shell.tsx`.
- M2 (E09): như việc 7 ở trên; `numbering-sample-callout.tsx`, `numbering-way-options.tsx`.
- M3 (E10): `sanitizeNumberText` của mindra-ui, khi cho số âm, đọc "(5)" và dấu trừ U+2212 là số âm. Ô Hạn mức của thiết lập đối tác theo pháp nhân cũng dùng nên cũng đổi theo.
- M4: `addsForeignCharacter` so từng ký tự, không so số lượng, nên gõ "@" đè lên "#" đã dán cũng không nhận.
- E2e H02, H03: `ApprovalRequest.changes` lưu dạng `{ items, data }`; test đọc sai, code đúng.

## Nguyên nhân

| Mã | Nguyên nhân | Căn cứ | Bài học |
| --- | --- | --- | --- |
| V22 | Sai sót khi code | 3d có từ bản chép 09/12/2026 (f9768d61), code 18/12/2026 (4fb445f4) | L-008 |
| T16 | Sai sót khi code | 3c và mục 6 dòng 8 có trước 18/12/2026 | L-008 |
| V25 | Sai sót khi code | "chọn trong danh mục ngân hàng hoặc gõ tên" có từ 09/12/2026; plan US-12 dòng 72 ghi "chưa có", không task nhận | L-005 |
| V23 | Sai sót khi code (bỏ chữ im lặng, cf904998 ngày 23/12/2026); câu báo thì đặc tả chưa có | Mục 6 dòng 8; 4.17 không có câu | L-008; câu hỏi 2 |
| T11 | Sai sót khi code | QT-71 c "năm tài chính chứa ngày chứng từ" có trong rules.md từ 15/12/2026 (6cfb79df), code 22/12/2026 (3e3a3d84); backend làm đúng, frontend lệch | chưa có bài học khớp |
| T7 | Đặc tả không nói | 1a (cả bản 22596f2) không có câu cho pháp nhân ngừng hoạt động | câu hỏi 1 |
| E11, nút Hiện | Sai sót khi code | 2.3 dòng 7, 12 có từ trước khi code màn này | cùng dạng bài học về lần đọc phụ bị lỗi (US-20, T20) |
| E12, nhật ký của nút Hiện | Sai sót khi code | QT-59 k ghi rõ "mỗi lần bấm ghi nhật ký"; hai màn nhân viên và đối tác đã làm | L-005 |
