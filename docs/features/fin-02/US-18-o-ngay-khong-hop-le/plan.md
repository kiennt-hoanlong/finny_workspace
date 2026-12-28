# Plan: Ô ngày gõ sai thì không lưu và báo dưới ô (lỗi C3)

Đường dẫn dưới đây tính từ `finny_fe/src` trừ khi ghi `finny_be`. Số dòng là dòng của thẻ `DateInput` hoặc `DateRange`, đo ngày 2026-12-28 trên nhánh `feature/FIN-02-C3/o-ngay-khong-hop-le`.

## Nguyên nhân

Hai phần, hai loại khác nhau.

- **Ngày cũ bị xóa im lặng: sai sót khi code.** `mindra-ui/components/date-input/date-input.tsx:117` gọi `commit(parseVnDate(masked))`, nên chữ không đọc được ra ngoài thành `null`, trùng với ô trống. Đây là chủ ý lúc viết component (commit be64a262, 04/12/2026; story design-system US-003 ghi "trả giá trị ISO hoặc null"; test `date-input.test.tsx:29` tên "flags a day that does not exist and clears the date it held"). Comment của component dặn "validate it with the form's rules", nhưng biểu mẫu chỉ nhận `null` nên không có gì để kiểm. Các biểu mẫu viết sau (bút toán và năm tài chính 18/12, dự án 22/12, hồ sơ nghỉ trước 2027 25/12) coi `null` là trống: ô không bắt buộc thì lưu `null`, ô bắt buộc thì báo câu "Chưa nhập". Đặc tả lúc đó đã ghi ô là "Ngày, dd/mm/yyyy" và không ở đâu cho phép lưu trống thay cho ngày gõ sai, nên phần này không do tài liệu.
- **Thiếu câu MSG-CHUNG-16: tài liệu thay đổi.** `git log -S"Hãy nhập ngày dạng"` trên cả repo không có commit nào; bản chép `docs/product/release-0` (v2.39, sửa lần cuối 26/12) không có "MSG-CHUNG-16", không có câu "không hợp lệ" nào cho ô ngày. "Ngày không có thật" chỉ xuất hiện ở TC của FIN-01 US-09 (f00f7296, 25/12) như một case gọi API. Câu có ở bản BA 22596f2, sau khi các biểu mẫu đã viết. Session này không mở được repo BA nên không xác định được commit BA thêm câu.
- **Mất viền đỏ ở dự án: sai sót khi code.** `DateInput` đặt `aria-invalid` của nó trước `{...props}`; nơi gọi truyền `aria-invalid={false}` hoặc `undefined` thì đè mất. Tám chỗ mắc (cột "Hiện nay" ghi "đè viền đỏ").

## Thiết kế chốt

1. **Giá trị của ô ngày có ba dạng**, vẫn kiểu `string | null`: `null` là trống; `yyyy-mm-dd` là ngày thật; chuỗi khác là chính chữ đang hiện trong ô (ví dụ `31/06/2026`, `31/0`). `onValueChange` trả đúng ba dạng đó; `value` nhận lại chuỗi không đọc được thì hiện nguyên chữ. Vì chữ trong ô và giá trị đổi qua lại một-một nên bỏ được state `draft` của component: ô hiện đúng thứ biểu mẫu đang giữ. Hệ quả: `form.reset`, đổi ô Năm, nút Back không còn để chữ cũ treo trong ô (E09, E17).
2. **Vì sao không dùng callback thứ hai hay cờ lỗi riêng:** hai state cho một ô thì nơi nào quên cờ sẽ lại lưu `null`. Với một giá trị, nơi quên kiểm sẽ gửi `31/06/2026` lên và máy chủ từ chối 400: sai thì ồn, không mất dữ liệu.
3. **Một hàm, một schema.** `readIsoDate(value)` ở `mindra-ui/utils/date-format.ts`: trả ngày ISO nếu là ngày thật, còn lại `null`. Mọi phép so, tính, lời gọi máy chủ theo ngày đọc qua hàm này, nên lúc đang gõ chúng chạy như ô trống, đúng như hiện nay. `dayBoxSchema` (ô trống là `null`), `dayTextSchema` (ô trống là `''`), `isUnreadableDay` và hằng `DATE_INVALID_KEY` ở `lib/schemas.ts`: chuỗi không trống mà `readIsoDate` trả `null` thì lỗi `common:validation.dateInvalid`. Câu "{{field}} không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy" thêm vào `common.json` của vi và en; biểu mẫu truyền tên ô.
4. **Viền đỏ sửa ở component (L-010):** `aria-invalid` là đúng khi component thấy chữ không đọc được lúc đã rời ô, hoặc khi nơi gọi truyền `true`. Nơi gọi truyền `false`, `undefined` không tắt được nữa. Không sửa riêng `project-open-fields.tsx`.
5. **Thời điểm báo trong biểu mẫu:** như hiện nay. Chưa bấm Lưu thì không có câu; rời ô có viền đỏ do component tự đặt; bấm Lưu thì có câu; sau đó react-hook-form kiểm lại ô khi giá trị đổi nên câu mất khi sửa đúng, xóa trắng hoặc chọn lịch.
6. **Ô lọc:** hook `useDayFilter({ day, onDayChange })` trong `mindra-ui/hooks` giữ chữ không đọc được ở state của ô lọc, chỉ đưa ngày ISO hoặc `null` cho nơi gọi (địa chỉ trang, query), và cho biết ô đã rời mà còn chữ sai. Component `DayFilterField` (cạnh `DateRange` trong `mindra-ui`) gộp hook, ô ngày và câu báo; `DateRange` ghép hai `DayFilterField`, các màn lọc còn lại dùng thẳng component này. Cả hai nhận `invalidText` (bắt buộc) để hiện câu; hợp đồng `IDateRange` không đổi. Riêng sổ cái là biểu mẫu nên giữ `DateInput`, kiểm ô khi rời ô. Đề xuất hiện câu MSG-CHUNG-16 dưới ô lọc khi rời ô. Căn cứ: bảng câu dùng chung ghi "Ô ngày", "Dưới ô", không loại ô lọc; L-008 đòi ô đỏ phải có câu; ô lọc không có nút Lưu nên lúc rời ô là lúc sớm nhất mà không sớm hơn viền đỏ hiện nay. Việc này là bước 8, tách được (câu hỏi 1 của story).
7. **Máy chủ:** mọi DTO ghi đã từ chối chuỗi không phải ISO và ngày không có thật (`Matches` cùng `IsISO8601({ strict: true })`), ô bắt buộc không nhận `null`. Hai ngoại lệ, đều sửa: `ReverseJournalEntryDto.postingDate` chỉ có `Matches(DAY_PATTERN)` (gửi `2027-06-31` trả 422), đổi sang `DayField`; `RegulationInputDto.issuedOn`, `appliesFrom` thiếu `Matches` (gửi `2027-06-30T10:00:00Z` trả 500), thêm vào. Không thêm mã lỗi, không đổi schema database. Ô không bắt buộc vẫn nhận `null` vì đó là cách xóa ngày hợp lệ; lớp chặn "rỗng thay cho ngày sai" là ở chỗ frontend không còn đổi chữ sai thành `null`.

## Việc

Bước 1 đến 7 phải vào cùng một PR: đổi nghĩa của `onValueChange` mà nơi dùng chưa sửa thì nơi đó gửi chữ sai lên máy chủ. Bước 8 tách PR được.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | `readIsoDate`; `DateInput` trả và nhận ba dạng, bỏ `draft`, lịch nhận `readIsoDate(value)`, gộp `aria-invalid`; sửa test đang giữ hành vi cũ; cập nhật playground | R10, H05, E01, E12 | `mindra-ui/utils/date-format.ts`, `mindra-ui/components/date-input/*`, `mindra-ui/playground/sections/date-input-demo.tsx`, `voucher-demo.tsx` |
| 2 | `dayBoxSchema`, `DATE_INVALID_KEY`, câu vi và en | E05 | `lib/schemas.ts`, `i18n/locales/{vi,en}/common.json` |
| 3 | FIN-02 năm tài chính và dự án (bảng dưới, dòng 1 đến 6) | H01 đến H05, E01 đến E04, E06, E07, E09 đến E11, R01 đến R09 | `features/fiscal-year/*`, `features/project/*` |
| 4 | FIN-02 quy tắc đánh số, quy chế (dòng 7, 8) | R11, R12 | `features/numbering-rule/*`, `features/accounting-policy/*` |
| 5 | FIN-01 hồ sơ nhân viên, nghỉ việc, làm việc lại (dòng 9 đến 12) | R13, R14 | `features/employee/*` |
| 6 | FIN-13 bút toán, nháp đảo, đảo bút toán (dòng 13 đến 18) | H06, E08, R15 đến R19 | `features/journal/*`, `features/journal-amend/*` |
| 7 | Máy chủ: `DayField` cho đảo bút toán; dạng ngày cho quy chế; test e2e gửi chuỗi sai và rỗng vào từng route ghi | R20, R21 | `finny_be/src/modules/journal/dto/journal-amend-input.dto.ts`, `finny_be/src/modules/accounting-regulations/dto/regulation.dto.ts`, `finny_be/test/support/days.ts`, `finny_be/test/*.e2e-spec.ts` của từng phân hệ |
| 8 | Ô lọc: `useDayFilter`, `DateRange` nhận `invalidText`, bảy màn lọc (dòng 19 đến 25) | E13 đến E17 | `mindra-ui/hooks/*`, `mindra-ui/components/date-range/*`, các file ở bảng |

## Mọi nơi dùng

Bắt buộc: C = có, K = không. "Im lặng" = lưu được và ngày cũ bị xóa. Mọi dòng 1 đến 18 có chung việc: đổi schema của ô sang `dayBoxSchema` (hoặc `refine` bằng cùng hàm ở nơi dùng `''` cho trống), hiện câu với tên ô, bỏ `value ?? ''` và `value || null` làm mất chữ.

| # | File:dòng | Phân hệ, màn | Ô | BB | Hiện nay khi gõ sai | Việc riêng | Test |
| - | --- | --- | --- | -- | --- | --- | --- |
| 1 | `features/fiscal-year/components/fiscal-year-date-field.tsx:51` qua `fiscal-year-period-fields.tsx:79` | FIN-02 Mở năm, Sửa năm | Ngày bắt đầu | C | Không lưu, nhưng câu "Chưa nhập Ngày bắt đầu" | `schemas.ts:242` so hai ngày chỉ khi cả hai là ngày thật; `use-fiscal-year-form.ts:57` kỳ đầu tiên lấy `readIsoDate`; `fiscal-year-view.ts:123` `getBaseRegimeKey` so chuỗi | `fiscal-year-form.test.tsx`, `schemas`; R03, R08, E07, E09 |
| 2 | như trên, `fiscal-year-period-fields.tsx:89` | FIN-02 Mở năm, Sửa năm | Ngày kết thúc | C | Không lưu, câu "Chưa nhập Ngày kết thúc" | như dòng 1; gợi ý 12 tháng và số kỳ đã tự an toàn (`parseIso`), thêm test giữ | R04, E07 |
| 3 | như trên, `fiscal-year-notice-fields.tsx:67` | FIN-02 Sửa năm (và Mở năm) | Ngày thông báo | K | Im lặng | chỉ việc chung | R01, H01, H03, E01 đến E04 |
| 4 | như trên, `fiscal-year-notice-fields.tsx:85` | FIN-02 Sửa năm (và Mở năm) | Ngày phát hành báo cáo tài chính năm | K | Im lặng; rời ô còn làm mất tệp báo cáo đã chọn (`dropStatementsIfNoDate`) | chữ sai không phải `null` nên tệp được giữ; `fiscal-year-view.ts:249` và `:209` giữ nguyên | R02, E06 |
| 5 | `features/project/components/project-open-fields.tsx:69` | FIN-02 Thêm dự án, Sửa | Ngày bắt đầu | K | Im lặng; đè viền đỏ | `schemas.ts:124` so hai ngày chỉ khi cả hai là ngày thật | `project-form` test; R05, R07, R09, E11, E12 |
| 6 | `features/project/components/project-open-fields.tsx:86` | FIN-02 Thêm dự án, Sửa | Ngày kết thúc | K | Im lặng; đè viền đỏ | như dòng 5 | R06, R07, H05, E10 |
| 7 | `features/numbering-rule/components/numbering-date-field.tsx:45` | FIN-02 Quy tắc đánh số: Thêm, Sửa, Đổi từ ngày | Hiệu lực từ ngày, Ngày hiệu lực mới | C | Không lưu, câu bắt buộc; đè viền đỏ | `schemas.ts:65`; `numbering-view.ts:151` số mẫu lấy `readIsoDate`, chữ sai thì dùng hôm nay như ô trống | R11 |
| 8 | `features/accounting-policy/components/regulation-form-dialog.tsx:96` | FIN-02 Quy chế kế toán: Thêm, Sửa | Ngày ban hành, Áp dụng từ | C | Không lưu, câu "Chưa nhập ..." | `errorOf` thêm nhánh câu ngày; `schemas.ts:104` | R12 |
| 9 | `features/employee/components/employee-date-field.tsx:28` | FIN-01 Thêm, Sửa hồ sơ nhân viên | Ngày vào làm | K | Im lặng (`''` thành `null`) | `schemas.ts:170`; `errorOf` của biểu mẫu nhận lỗi của schema bên cạnh lỗi máy chủ | R13 |
| 10 | như trên | FIN-01 Thêm hồ sơ nghỉ trước 2027 | Ngày nghỉ việc | C | Gửi `null`, máy chủ trả câu chưa nhập | `schemas.ts:171` | R14 |
| 11 | `features/employee/components/resignation-dialog.tsx:112` | FIN-01 Ghi nhận nghỉ việc, Sửa ngày nghỉ | Ngày nghỉ việc | C | Gửi `''`, máy chủ từ chối 400, câu chung; đè viền đỏ | `schemas.ts:137`; hiện lỗi của schema dưới ô | R14 |
| 12 | `features/employee/components/rehire-dialog.tsx:132` | FIN-01 Làm việc lại | Ngày làm việc lại | C trừ khi chọn ghi nhầm | Gửi `null`, máy chủ trả câu của nó; đè viền đỏ | `schemas.ts:142`; không kiểm khi đã chọn ghi nhầm | R14 |
| 13 | `features/journal/components/entry-form/general-info-card.tsx:96` | FIN-13 Lập, sửa bút toán; sửa bút toán đã ghi sổ | Ngày hạch toán | C | Không lưu, câu "Chưa nhập ngày hạch toán"; đè viền đỏ | `form-schemas.ts:128`; `use-open-period-hint.ts:15`; `use-foreign-lines.ts:45` tỷ giá ghi sổ; `entry-input.ts:206` `canPreviewEntry` | R15, E08 |
| 14 | `features/journal/components/entry-form/general-info-card.tsx:121` | như trên | Ngày chứng từ | K khi nháp | Im lặng với bút toán nháp | thêm `FieldError` và `fieldTexts.documentDate` (`use-entry-form-report.ts:17`); `use-document-number.ts:20`; `line-usage.ts:90` qua `use-entry-lines.ts:55`, `use-entry-pairs.ts:61` | R16, H06, E08 |
| 15 | `features/journal/components/entry-form/line-cells.tsx:104` qua `line-row-parts.tsx:59`, `entry-pair-row.tsx:95` | FIN-13 bảng dòng bút toán, hai cách nhập | Hạn thanh toán | K | Im lặng; ô còn hiện trống vì `formatIsoAsVnDate` | ô hiện chữ đã gõ; `form-schemas.ts:31, 73` thêm lỗi theo dòng; `use-entry-form-report.ts:49` đưa vào `lineTexts`, `invalidRows`; `canPreviewEntry` | R17 |
| 16 | `features/journal/components/entry-form/detail-panel.tsx:77` | FIN-13 khung chi tiết của dòng | Hạn thanh toán | K | Im lặng | như dòng 15 | R17 |
| 17 | `features/journal/components/entry-form/reversal-draft-fields.tsx:70` | FIN-13 sửa nháp của bút toán đảo | Ngày hạch toán | C | Không lưu, câu chưa nhập; đè viền đỏ | `use-reversal-draft-form.ts:43` số chứng từ dự kiến; `form-schemas.ts:201` | R19 |
| 18 | `features/journal-amend/components/reversal/reversal-fields-card.tsx:66` | FIN-13 Đảo bút toán | Ngày hạch toán | C | Không gửi, câu "Bạn chưa chọn ngày hạch toán"; đè viền đỏ | `form-schemas.ts:24`; `use-reversal-form.ts:63` số chứng từ dự kiến; DTO ở bước 7 | R18, R20 |
| 19 | `features/ledger/components/ledger-day-fields.tsx:65, 82` | FIN-13 Sổ cái tài khoản, bộ lọc | Từ ngày, Đến ngày | C | Không lọc, sổ cũ giữ nguyên; viền đỏ khi rời ô, không có câu | `handleDay` chỉ `commit` khi là ngày thật; `form-schemas.ts:9` thêm lỗi ngày sai, so hai ngày khi cả hai thật; kiểm ô khi rời ô | E15 |
| 20 | `features/reconciliation/components/run-filters.tsx:36` (`DateRange`) | FIN-13 Đối soát số dư, bộ lọc | Từ ngày, Đến ngày | K | Bỏ lọc đầu đó; viền đỏ, không có câu | truyền `invalidText`; địa chỉ trang chỉ nhận ISO | E16 |
| 21 | `features/partner/components/partner-created-filter.tsx:68, 80` | FIN-03 Danh sách đối tác, bộ lọc Ngày tạo | Từ ngày, Đến ngày | K | như dòng 20 | `useDayFilter`, `FieldError` dưới ô | E13, E17 |
| 22 | `features/access-review/components/login-attempt-toolbar.tsx:22, 33` | FIN-01 Rà soát phiên, thẻ lượt đăng nhập | Từ ngày, Đến ngày | K | như dòng 20 | `useDayFilter`; ô chưa có `Field` bao ngoài nên phải thêm chỗ cho câu | E16 |
| 23 | `features/employee/components/employee-history.tsx:46, 54` | FIN-01 Lịch sử thay đổi của hồ sơ nhân viên | Từ ngày, Đến ngày | K | như dòng 20 | như dòng 22 | E16 |
| 24 | `features/company/components/company-history.tsx:39` (`DateRange`) | FIN-01 Lịch sử thay đổi của pháp nhân | Từ ngày, Đến ngày | K | như dòng 20 | truyền `invalidText`; `lib/schemas.ts:63` `composeHistoryQuery` chỉ nhận ngày thật | E14 |
| 25 | `features/department/components/department-history-dialog.tsx:92` (`DateRange`) | FIN-01 Lịch sử thay đổi của phòng ban | Từ ngày, Đến ngày | K | như dòng 20 | như dòng 24 | E14 |
| 26 | `mindra-ui/components/date-range/date-range.tsx:39, 49` | Component dùng chung của dòng 20, 24, 25 | — | — | — | bước 8 | `date-range.test.tsx` |
| 27 | `mindra-ui/playground/sections/date-input-demo.tsx:14, 23, 33`, `voucher-demo.tsx:44` | Trang mẫu của thư viện | — | — | — | cập nhật theo hợp đồng mới | — |

Sau khi rebase lên develop c7f6414a (28/12/2026): dòng 23, 24, 25 dùng chung `features/record-history/components/history-day-field.tsx` của #177. Component đó đã tự hiện MSG-CHUNG-16 và chỉ lọc khi cả hai ô đọc được, nên PR này giữ nguyên nó và chỉ thêm vào danh sách của `date-box-usage.test.ts`.

Không dùng `DateInput`, không sửa: ô Tháng lương của bảng lương; các ô chỉ đọc hiện ngày bằng `formatIsoAsVnDate`. Nhập từ Excel: tệp đối tác (`partner-import-row.rules.ts`) và tệp bảng lương không có cột ngày. Không có chức năng tự lưu nháp nào ở frontend (đã tìm `autosave`, `localStorage`, `setInterval`).

## Rủi ro

- Một nơi dùng bị sót sẽ gửi chữ sai lên máy chủ và nhận 400 với câu chung. Chốt chặn: `finny_fe/scripts/date-box-usage.test.ts` tìm mọi `DateInput` ngoài `mindra-ui` và so với danh sách đã rà, thêm nơi mới mà chưa khai thì test đỏ. Ô lọc dùng `DateRange`, `DayFilterField` không cần khai: kiểu dữ liệu của chúng chỉ trả ngày thật.
- Biểu mẫu hồ sơ nhân viên vốn để máy chủ trả mọi câu; thêm một lỗi do schema của frontend trả thì `errorOf` phải gộp hai nguồn, ô nào cũng chỉ một câu.
- `general-info-card.tsx` và `fiscal-year-form.tsx` đang gần giới hạn dòng của lint; thêm `FieldError` có thể phải tách component, không nới giới hạn.
- Nhánh này chạm `fiscal-year-form.tsx` và các hộp thoại mà session khác đang sửa (Khóa kỳ, Hủy, Esc). Chỉ sửa phần ô ngày và schema, rebase trước khi mở PR.

## Đổi so với bản đầu, lúc làm

- Đã rà lại mọi `DateInput`, `DateRange`, `type="date"`: không có nơi nào ngoài bảng trên.
- **Hồ sơ nhân viên, làm việc lại:** lỗi của schema chặn lệnh gửi, nên khi có ô ngày sai thì schema báo kèm các lỗi mà trình duyệt tự kiểm được. Không có ô ngày sai thì máy chủ vẫn trả mọi câu như cũ. Còn lệch mục 6 dòng 8 ở các lỗi chỉ máy chủ biết: chúng hiện ở lần Lưu sau, khi ô ngày đã đúng. Danh sách đủ ở bảng "Lỗi theo ô của hồ sơ nhân viên" bên dưới.

Tình trạng quyết định: chưa đạt đặc tả (mục 6 dòng 8). Session điều phối đồng ý làm như vậy ngày 28/12/2026 trong lúc trình chủ dự án; chủ dự án chưa trả lời. Không tạo task Tasky theo quyết định của chủ dự án về các gói FIN-02.
- **Hạn thanh toán đang có chữ sai, rồi chọn đối tác:** `use-entry-lines.ts`, `use-entry-pairs.ts` giữ chữ đã gõ, không điền đè hạn của đối tác, để người dùng thấy và sửa ô sai; ô trống thì vẫn tự điền.
- **Ô tệp báo cáo tài chính:** mở khi Ngày phát hành là ngày thật hoặc khi đang có tệp; gõ dở vào ô trống không mở.
- **Ô lọc Ngày tạo:** nút xóa ngày bấm được cả khi ô chỉ còn chữ sai (`DayFilterBox` nhận state của `useDayFilter` từ nơi gọi). Việc ô đang được gõ hay đã rời thì `DayFilterBox` tự giữ, nên đóng hộp lúc ô còn chữ sai rồi mở lại vẫn có viền đỏ kèm câu. Sổ cái đọc địa chỉ trang bằng `parseAsIsoDay` như ba màn kia, bỏ `parseAsLedgerDay`.
- **Hộp nghỉ việc:** nút Vẫn lưu trước đây gửi thẳng giá trị ô, không qua schema; nay qua cùng một lần kiểm.
- **Đọc địa chỉ trang:** `parseAsIsoDay` ở `lib` dùng cho đối tác, đối soát, rà soát phiên. Phải sửa ở đây vì `DateInput` nay hiện nguyên chữ không đọc được: `?from=abc` sẽ hiện "abc" trong ô và gửi lên máy chủ.
- **Lịch sử hồ sơ nhân viên:** hai ô lọc trước đây bị gỡ khỏi màn trong lúc đọc khoảng ngày mới, nay ở lại để chữ đang gõ không mất.
- **Xem trước bút toán:** `dropUnreadableDays` đổi chữ sai thành `null` trước khi gọi, nên gõ dở Ngày chứng từ, Hạn thanh toán vẫn xem trước được như ô trống; Ngày hạch toán sai thì không gọi.

### Lỗi theo ô của hồ sơ nhân viên

Rà mọi `fieldError` của `employee.rules.ts`, `prior-leaver.rules.ts`, `employee-form-checks.service.ts`, `employee-writes.service.ts`, `employee-lifecycle.service.ts`. "Cùng lúc" = trình duyệt báo cùng lần bấm Lưu với câu của ô ngày sai.

| Hộp | Ô và lỗi | Khi có ô ngày sai |
| --- | --- | --- |
| Thêm, Sửa hồ sơ | Mã, Họ và tên (khi không nối tài khoản), Phòng ban trống; Ngày nghỉ việc trống ở hồ sơ nghỉ trước 2027 (5a) | Cùng lúc |
| Thêm hồ sơ thường | Số CCCD trống (5a) | Cùng lúc |
| Sửa hồ sơ | Số CCCD trống mà hồ sơ chưa có, hồ sơ còn làm việc (QT-21 d) | Cùng lúc |
| Sửa hồ sơ | Số CCCD trống mà hồ sơ chưa có, hồ sơ đã nghỉ việc (QT-43.8 d) | Cần máy chủ: dữ liệu trả về không cho biết hồ sơ có phải loại nghỉ trước 2027 |
| Thêm, Sửa hồ sơ | CCCD, mã số thuế, BHXH sai dạng (5g) | Cùng lúc |
| Thêm hồ sơ nghỉ trước 2027 | Năm của ô ngày còn lại ngoài khoảng (5k); Ngày nghỉ việc từ 01/01/2027 (5l); mã sai ký tự (5b) | Cùng lúc |
| Thêm hồ sơ nghỉ trước 2027 | Ngày nghỉ việc trước Ngày vào làm (N1a) | Không xét: chỉ so khi cả hai là ngày thật |
| Sửa hồ sơ | Người quản lý là chính người đó | Cùng lúc |
| Sửa hồ sơ | Đổi tài khoản khi có đề nghị chờ xác nhận, hoặc khi đã có ngày nghỉ việc (5i) | Cùng lúc |
| Sửa hồ sơ | Đổi tài khoản: các lý do 5i còn lại (tài khoản còn mở, đã nghỉ và có tài khoản nhận lương, trưởng bộ phận Nhân sự, hồ sơ nghỉ trước 2027) | Cần máy chủ |
| Thêm, Sửa hồ sơ | Trùng mã, trùng tài khoản, trùng CCCD, mã số thuế, BHXH (5b, 5c, 5d) | Cần máy chủ |
| Thêm, Sửa hồ sơ | Phòng ban ngừng dùng, quản lý không còn làm việc, tài khoản bị khóa (5f, 5h): chỉ xảy ra khi đổi sau lúc mở hộp | Cần máy chủ |
| Làm việc lại | Số CCCD trống hoặc sai dạng khi hồ sơ đã xóa số (QT-21b f) | Cùng lúc |
| Làm việc lại | Ngày trống, năm ngoài khoảng, không sau ngày nghỉ (L1a, 5k) | Cùng một ô với câu ngày sai, không xét |
| Nghỉ việc | Năm ngoài khoảng, trước ngày vào làm (5k, N1a) | Hộp chỉ có một ô, không xét |

## Lỗi khác thấy được, không sửa ở đây

- Ba bản `calendarDaySchema = z.iso.date()` giống nhau ở `journal`, `cash-flow`, `reconciliation`; hai hằng `ISO_DAY` ở `fiscal-year`; bốn decorator ngày gần giống nhau ở backend (`employees`, `journal`, `projects`, `fiscal-years`). Nên gom về một chỗ.
- `rehire-dialog.tsx`, `resignation-dialog.tsx`, `employee-date-field.tsx`: `Field` không đặt `data-invalid` như các biểu mẫu khác.
- Harness chưa khởi tạo trên máy này (`Database not initialized`), nên chưa chạy `intake`, `story add`.
