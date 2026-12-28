# Plan: Làm mới dữ liệu sau thao tác

Bốn phát hiện cùng gốc của bản rà soát FIN-02 ngày 28/12/2026: V12, V15, V18, T14 (Tasky: chưa có mã). Lane thường: chỉ frontend, không đổi API, không đổi schema, không migration, không câu chữ mới. Viết trên develop e7b0dc06, code trên f9dcc245. Quyết định A chọn (a); quyết định B: không đặt hạn chờ, vẫn chờ danh sách của chính màn hình như hiện nay. Chủ dự án chốt câu 1 đến 3 theo đề xuất ngày 28/12/2026.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Viết trước test của hàm dùng chung, rồi viết hàm `refreshAfterWrite(queryClient, own, gone)`: (a) đọc lại và CHỜ các key `own` của chính màn hình; (b) đánh dấu cũ mọi query còn lại, đọc lại phần đang hiện, không chờ; (c) `gone` là key của bản ghi vừa xóa: chỉ đánh dấu cũ, không đọc lại; (d) không bao giờ ném lỗi | H10, E06 đến E08, E11 đến E13, R01, R02 | `finny_fe/src/lib/refresh-after-write.ts`, `refresh-after-write.test.ts`, `lib/index.ts` |
| 2 | Mười query không được tự đọc lại khai `meta: KEPT_AFTER_WRITE` (hằng số ở lib). Chín query có `staleTime: Infinity` và giá trị mặc định của biểu mẫu năm (`staleTime: 0`). Test: mỗi `staleTime: Infinity` trong `features/*/queries.ts` phải có `meta` này | E01 đến E05 | `lib/refresh-after-write.ts`; `features/auth/queries.ts` (5), `access/queries.ts`, `journal/queries.ts`, `journal-amend/queries.ts`, `partner/queries.ts`, `fiscal-year/queries.ts`; `finny_fe/src/refresh-after-write.guard.test.tsx` |
| 3 | Lệnh ghi của FIN-02: thay khối `invalidateQueries` viết tay bằng một lời gọi hàm, `own` là key của chính feature. Bỏ import key của feature khác ở expense-item, project, voucher-type, sample-entry, cash-flow-mapping | H03, H05, H06, H07, H11, E13, E14 | `features/{account,currency,cash-source,project,voucher-type,numbering-rule,expense-item,sample-entry,default-account,report-line,cash-flow-mapping,misa-account}/hooks.ts`, `account/use-account-edit-save.ts` |
| 4 | File do session khác giữ: chỉ sửa thân của hàm làm mới dùng chung, không đụng dòng nào khác | H13, R04; đích của H01, H02 | `features/fiscal-year/hooks.ts` (`useRefreshFiscalYears`, `useDeleteFiscalYearMutation`), `fiscal-year/use-fiscal-year-save.ts` dòng 90, `accounting-policy/hooks.ts` (`useRefreshAccountingPolicy`) |
| 5 | Đề nghị chờ Tổng giám đốc: `useRefreshApprovals` gọi hàm với `own` là `approvalKeys.all`; bỏ `useRefreshApprovalAccess` vì phần chung đã đọc lại lời hỏi đó | H01, H02, H04, E15 | `features/approval/hooks.ts`, `features/access/hooks.ts` |
| 6 | Lệnh ghi của FIN-13 làm đổi FIN-02: nhánh thành công của `useJournalEntryRefresh`, `useAmendRefresh`, `usePayrollImportRefresh` gọi hàm; nhánh `refreshWhenOutdated` (lệnh bị từ chối, hộp còn mở) giữ nguyên, chỉ đọc lại key của mình | H08, H09, E16 | `features/journal/hooks.ts`, `journal-amend/hooks.ts`, `payroll-import/hooks.ts` |
| 7 | V18: `composeExpensePlace` dời bộ lọc Trạng thái khi dòng vừa đổi không còn trên cây vì trạng thái của nó, không chỉ khi đổi trạng thái | H14, H15, E17, E18 | `features/expense-item/expense-item-view.ts`, `expense-item-view.test.ts` |
| 8 | Test trang qua bảng route thật (`test-utils/fin02-app.tsx`, không sửa bộ dựng): mỗi phát hiện một test đi từ màn này sang màn kia trong một thẻ, mốc cũ 60 giây như app thật; một test bảng, mỗi chỗ gọi hàm ở việc 3 đến 6 một lệnh ghi (trừ `use-fiscal-year-save.ts` và `use-account-edit-save.ts`), đặt sẵn một query lạ trong bộ nhớ và đòi nó bị đánh dấu cũ | H01, H03, H06, H07, H08, H14, H15, E01 đến E05, E16, R04, R05 | `finny_fe/src/pages/refresh-after-write.test.tsx`, `finny_fe/src/refresh-after-write.guard.test.tsx`; thêm case vào `expense-item-detail-page.test.tsx` |
| 9 | Tài liệu: mục State của conventions thêm một gạch ("Sau lệnh ghi gọi `refreshAfterWrite`; không liệt kê key của feature khác; query không được tự đọc lại thì khai `meta: KEPT_AFTER_WRITE`"); mục "Thêm một màn hình gọi API" thêm bước; dòng story ở index | — | `docs/conventions.md`, `docs/features/fin-02/index.md` |

Thứ tự: 1, 2 trước (một commit, chưa đổi hành vi); 3 đến 6 mỗi việc một commit; 7 độc lập. Chạy `pnpm lint`, `pnpm prettier`, `pnpm type-check`, `pnpm test:ci`, `pnpm i18n:check` trong `finny_fe`; không cần e2e backend.

## Bảng phụ thuộc

Lập từ các service đọc của backend (`finny_be/src/modules/*/*reads*.ts`, `*.view.ts`, `journal/accounting-lookups.service.ts`, `journal/catalogue-usage.service.ts`) và key factory ở `finny_fe/src/features/*/queries.ts`. "Đã làm mới" là thứ hooks hiện nay tự liệt kê. Cột cuối là thứ đang cũ tới 60 giây (ô chọn của bút toán: 5 phút).

| Lệnh ghi | Đã làm mới | Màn hình khác hiện dữ liệu lấy từ nó, đang thiếu |
| --- | --- | --- |
| Tài khoản (thêm, sửa, ngừng dùng, dùng lại, xóa) | `accountKeys` | Bảng tra MISA (`finnyAccount`); hạng mục chi phí và dự án (`suggestedAccount`); nghiệp vụ mẫu (`debitAccount`, `creditAccount`); tài khoản ngầm định (`account`); dòng gắn chỉ tiêu (`accounts`); bảng nối (`contraAccount`, chuỗi tài khoản); quy chế (`unlockedAccounts`); bút toán, sổ, sổ cái (`journalEntryKeys`). Nguồn tiền không thiếu: danh sách đã `staleTime: 0` |
| Loại tiền | `currencyKeys` | Ô chọn của bút toán (`accountingLookupKeys`) |
| Nguồn tiền (ghi thẳng và gửi đề nghị) | `cashSourceKeys`, `approvalKeys`, `accessKeys.approvals` | Ô chọn của bút toán; "đã dùng" của loại tiền (`currencies.service` đọc `cashSource`, `approvalRequest`) |
| Dự án, hạng mục con | `projectKeys`, `accountingLookupKeys` | Bút toán đã mở (tên dự án) |
| Loại chứng từ, quy định đính kèm | `voucherTypeKeys`, `numberingRuleKeys`, `journalEntryKeys` | Ô chọn của bút toán (V15); tài khoản ngầm định và nghiệp vụ mẫu (`voucherType`) |
| Đánh số (thiết lập, đổi từ ngày, xóa) | `numberingRuleKeys` | Không thiếu: số kế tiếp của bút toán đã `staleTime: 0` |
| Hạng mục chi phí | `expenseItemKeys`, `accountingLookupKeys` | Dự án (`costType`, T14); nghiệp vụ mẫu (`expenseItem`) |
| Nghiệp vụ mẫu | `sampleEntryKeys`, `journalEntryKeys` | Bảng nối (đọc qua `SampleEntryReadsService`) |
| Tài khoản ngầm định | `defaultAccountKeys` | Release 0 chưa có nơi dùng |
| Dòng gắn chỉ tiêu | `reportLineKeys` | Bảng nối (`ReportLineLookupService`) |
| Bảng nối lưu chuyển tiền | `cashFlowMappingKeys`, `sampleEntryKeys` | Dòng lưu chuyển tiền của FIN-13 (`cashFlowKeys`, nằm dưới `journalEntryKeys`) |
| Bảng tra MISA cũ | `misaAccountKeys` | Release 0 chưa có nơi dùng (màn nhập 4.17 của FIN-13 chưa có) |
| Năm tài chính (mở, sửa, xóa) | `fiscalYearKeys.lists()`, `details()`, `periodKeys` | Đánh số (`fiscalYear`); chính sách theo năm (`accountingPolicyKeys.year`); Tổng hợp của bút toán (`journalEntryKeys.overview`); giá trị mặc định của biểu mẫu năm đã `staleTime: 0` |
| Khóa kỳ, mở lại kỳ | như trên (`useRefreshFiscalYears`) | Bút toán và sổ (nút theo kỳ đã khóa); Tổng hợp; chính sách của năm đã khóa |
| Quy chế, lựa chọn chính sách, tham số | `accountingPolicyKeys` | Đề nghị đang chờ (`approvalKeys`, khi đổi tham số phải chờ xác nhận); tài khoản (mức kiểm soát theo quy chế); danh sách chọn quy chế đã `staleTime: 0` |
| Đề nghị: xác nhận, từ chối, rút ở màn Xác nhận | `approvalKeys` | Tham số (`accountingPolicyKeys.settings`); năm và kỳ (`fiscalYearKeys`, `periodKeys`); ô chọn nguồn tiền của bút toán; "đã dùng" của loại tiền (V12) |
| FIN-13: lưu nháp, ghi sổ, xóa, sửa, hủy, đảo; ghi sổ lượt nhập lương | `journalEntryKeys` (gồm sổ, sổ cái, dòng tiền, lịch sử), `payrollImportKeys` | Đánh số (`isLocked`, số đã cấp gần nhất, số loại còn dùng gợi ý: T14); cờ "đã dùng" quyết định nút Xóa của loại tiền, hạng mục, dự án, hạng mục con, loại chứng từ, nghiệp vụ mẫu; năm tài chính (đã có bút toán thì khóa ngày); hộp Khóa kỳ đã `staleTime: 0`; đối soát số dư (`reconciliationKeys`) |

Kết luận của bảng: một lệnh ghi của FIN-02 chạm tới FIN-13 và FIN-21, và ngược lại. Tập "query của danh mục kế toán" trên thực tế là mọi query trừ phiên và vài query cố ý đứng yên. Vì vậy hàm dùng chung không nhận danh sách key của feature khác: nó lấy cả bộ nhớ đệm và chừa đúng những query tự khai là không đọc lại.

## Quyết định kỹ thuật

- **Ba cách đã cân (quyết định A).**

  | | (a) Hàm dùng chung, hooks gọi sau lệnh ghi | (b) Bảng phụ thuộc khai sẵn | (c) `meta` trên mutation, `MutationCache.onSuccess` tự chạy |
  | --- | --- | --- | --- |
  | Hook mới quên thì sao | Dữ liệu cũ như hôm nay (hỏng theo hướng xấu) | Như (a), thêm chỗ quên là dòng của bảng | Không quên được (hỏng theo hướng an toàn: đọc thừa) |
  | Vòng import | Không: hàm ở lib, key do người gọi đưa vào | Có, trừ khi bảng nằm ở tầng pages mà features không gọi được: journal → account, voucher-type → journal, sample-entry → voucher-type | Không |
  | Phạm vi đổi hành vi | Chỉ lệnh ghi của FIN-02, FIN-13, FIN-21 | Như (a) | Cả 123 mutation của ứng dụng, gồm khoảng 25 cái chỉ kiểm, xuất, tải, "Hiện" |
  | Được test trang chạy qua | Có, với mọi QueryClient | Có | Không, tới khi các bộ dựng test (`fin02-app.tsx` và hơn 20 file test khác) chuyển sang `makeQueryClient` |
  | Số file sửa | 20 hooks (mỗi file 1 đến 6 dòng), 1 file lib, 5 file queries | Như (a) cộng bảng; backend thêm một phép nối là bảng lệch mà không ai biết | 1 file lib, 5 file queries, các bộ dựng test, `meta` cho mutation không ghi |
  | Lần đọc trùng của màn đang mở | Không: phần chung không gồm `own` | Không | Có một lần bị hủy, vì `MutationCache.onSuccess` chạy trước `onSuccess` của hook |

  Chọn (a). Lý do: (b) chính là cách hôm nay viết gọn lại, và bảng trên cho thấy nó đã sót khoảng 40 cặp. (c) là cách chung nhất và nên là đích đến, nhưng trong một PR sửa lỗi FIN-02 nó đổi hành vi của FIN-01, FIN-03 mà test trang của các phân hệ đó không chạy qua, và phải rà từng mutation không ghi của cả ứng dụng. (a) cho cùng kết quả ở phía query (mọi thứ được đánh dấu cũ), chỉ kém (c) ở chỗ hook mới phải gọi hàm; chỗ kém này được chặn bằng test bảng ở việc 8 và dòng quy ước ở việc 9. (c) ghi vào Việc không làm.
- **"Đánh dấu cũ" rẻ.** `invalidateQueries` chỉ đọc lại query đang có màn hình dùng; phần còn lại chỉ bị đánh dấu và đọc khi được mở. Sau một lệnh ghi, số lời gọi thêm bằng số query đang hiện ngoài `own`: thường là vài query của khung trang và của màn đang hiện.
- **Chỉ chờ `own`, không đặt hạn (quyết định B: giữ như hiện nay).** Phần chung không gồm `own` nên mỗi query chỉ được gọi một lần. Lần đọc đang chạy từ trước lệnh ghi có thể trả dữ liệu cũ: query đang hiện đã có dữ liệu thì TanStack đọc lại ngay; lần đọc đầu tiên, hoặc của màn đã đóng, thì khi nó trả lời xong được đánh dấu cũ thêm một lần (lỗi thì thôi, không gọi lại). Hàm chỉ chờ lần đọc đầu tiên của query thuộc `own` đang hiện, không chờ lần đọc của màn đã đóng. Không hủy hai loại này, vì hàm đang chờ kết quả (như tỷ giá ghi sổ của bút toán) sẽ hiểu là đọc lỗi.
- **Đọc lại thất bại không thành lỗi của lệnh ghi.** `invalidateQueries` không ném khi một lần đọc lỗi (có test), nên hàm không cần bọc thêm. Lỗi đọc hiện ở chính màn hình của query đó, như mọi lần đọc khác.
- **Query đứng yên (việc 2).** `meta` là kênh có kiểu của TanStack; `staleTime` không nằm trong `Query.options` nên không dùng được để nhận biết. Mười query: phiên (đọc lại sẽ đổi pháp nhân của thẻ, trái FIN-01 4.3 3b), dấu phiên vừa kết thúc, dấu người dùng của phiên đã đổi, dấu trang vừa mất quyền, lời kiểm phiên, lời kiểm quyền mở màn hình (mỗi lần đọc bị từ chối ghi một dòng nhật ký), bản sao bút toán (đọc lại sẽ điền đè lên biểu mẫu đang nhập), bản cũ của bút toán, danh mục ngân hàng, giá trị mặc định của biểu mẫu năm tài chính (biểu mẫu đang mở không được đổi, như ghi chú sẵn có của `STALE_AFTER_WRITE`). Query khai `meta` này không bị đánh dấu cũ, kể cả khi đang không có màn hình dùng hoặc nằm dưới key `own`. Lệnh làm mới đích danh bằng key (ví dụ `authKeys.session` sau khi sửa pháp nhân) không đi qua hàm nên vẫn chạy.
- **Không đổi mốc 60 giây và 5 phút.** Hai mốc đó nay chỉ còn nghĩa với thay đổi của người khác (câu 1).
- **Nhánh lỗi không dùng hàm, trừ hai chỗ.** `use-policy-year-editor.ts` gọi `useRefreshAccountingPolicy` khi năm vừa bị khóa (5b), và xóa lần nhập lương gọi hàm khi lần nhập đã không còn. Các chỗ khác: lệnh bị từ chối thì hộp còn mở cùng dữ liệu đã nhập; đọc lại rộng lúc đó có thể gặp C4 (màn lỗi thay cả trang). Ba hook của FIN-13 giữ `refreshWhenOutdated` như cũ.
- **Xóa dự án.** `project/hooks.ts` đang chừa key của dự án vừa xóa. Hàm nhận key đó ở tham số `gone`: đánh dấu cũ mà không đọc lại. Xóa lần nhập lương dùng cùng tham số.
- **Mutation không ghi** (`check...`, `export...`, `download...`, "Hiện") không gọi hàm, như hiện nay.
- **V18 (việc 7).** Bỏ điều kiện `kind === 'status'`: dòng vừa đổi không còn trên cây vì trạng thái của nó thì bộ lọc dời sang trạng thái đó. Nhóm còn hiện nhờ hạng mục con khớp bộ lọc thì giữ bộ lọc, kể cả khi vừa đổi trạng thái nhóm; ở trang chi tiết, mục Ngừng dùng đưa bộ lọc sang Ngừng dùng. Không dời bộ lọc Tính chất, Được trừ và ô tìm (câu 3).

## Khớp với việc của session khác

- `fiscal-year/hooks.ts`, `use-fiscal-year-save.ts`, `accounting-policy/hooks.ts`: chỉ sửa thân hàm làm mới. Các hộp Khóa kỳ, Mở lại kỳ, Rút đề nghị, Sửa tham số gọi `useRefreshFiscalYears` và `useRefreshAccountingPolicy` nên tự được hưởng, không sửa file nào của chúng.
- Gói cơ chế biểu mẫu (C4): khi `query.isError` không còn thay cả trang lúc đã có dữ liệu thì rủi ro 3 hết; hai gói không sửa chung dòng nào.
- Gói chữ dùng chung (nhánh `feature/FIN-02-chu-dung-chung/cau-bao-loi`): không chạm hooks.

## Test thêm

- `lib/refresh-after-write.test.ts`: đánh dấu cũ mọi query trừ query có `meta`; chỉ đọc lại query đang hiện; chờ `own`, không chờ phần còn lại; lần đọc bắt đầu trước lệnh ghi không được dùng thay lần đọc sau; một lần đọc lỗi không ném; `own` chỉ gửi một lời gọi; query vừa xóa không bị đọc lại.
- `refresh-after-write.guard.test.tsx`: bảng hook ghi × query lạ (việc 8); quét `features/*/queries.ts`, mỗi `staleTime: Infinity` phải đi cùng `meta`.
- Không đếm hook bằng cách quét mã nguồn: phép đếm đó dễ vỡ mà chặn được ít. Hook mới quên gọi hàm thì dựa vào quy ước.
- Bốn test trang cho V12, V15, T14 (ba ý), V18; mỗi test viết trước khi sửa và phải đỏ trên develop.

## Rủi ro

1. **Hook ghi mới quên gọi hàm.** Chỉ có quy ước nhắc; test bảng giữ các hook hiện có. Hết hẳn khi làm (c).
2. **Đọc thừa.** Mỗi lệnh ghi thêm tối đa vài lời gọi GET của màn đang hiện. Với 30 người dùng không đáng kể; giới hạn 100 yêu cầu mỗi phút theo IP của vài route cũ cần xem lại ở /work nếu màn nào đang hiện nhiều query.
3. **C4 gặp nhiều hơn.** Phần chung đọc lại query đang hiện; nếu lần đọc đó lỗi lúc một hộp thoại khác còn mở thì màn lỗi thay cả trang. Chỉ xảy ra khi lệnh ghi thành công rồi mạng lỗi ngay sau, và hộp của lệnh ghi đó đã đóng. Riêng bản nháp chính sách năm: `policy-tab.tsx` dùng `isLoadingError` cho danh sách năm nên đọc lại lỗi không làm mất bản nháp.
4. **Biểu mẫu điền từ query.** Đã rà mọi `useForm`, bản nháp và `key` dựng lại của ba phân hệ. Biểu mẫu chỉ lấy `defaultValues` lúc mở nên đọc lại không điền đè. Hai ca phải chừa: bản sao bút toán và giá trị mặc định của biểu mẫu năm. Phần chung chỉ đọc lại query đang hiện đúng lúc lệnh ghi xong, nên hộp mở sau đó không bị ảnh hưởng.
5. **Test có sẵn đếm đúng số lời gọi.** Màn đang hiện thêm query ngoài `own` thì số lời gọi tăng; sửa con số mong đợi, không nới phép so.
6. **Chưa chạy hết trên app.** Bốn phát hiện đã tái hiện bằng test trang (đỏ trước khi sửa, xanh sau khi sửa). V12, V15, V18 và ý tên tài khoản của T14 đã chạy trên Chromium với backend thật trước và sau khi sửa (28/12/2026); hai ý còn lại của T14 chưa.

## Việc không làm

- **Ba file ghi khác của FIN-13:** `cash-flow/hooks.ts` (3 lệnh), `reconciliation/hooks.ts` (2 lệnh), `journal-book/hooks.ts` (xuất sang MISA) vẫn liệt kê key bằng tay.
- **(c) cho cả ứng dụng:** `MutationCache.onSuccess` gọi cùng hàm này cho mọi mutation, mutation không ghi khai `meta`; cần chuyển các bộ dựng test sang `makeQueryClient` và rà 123 mutation. Ghi thành story sau; khi đó gỡ lời gọi ở 20 hooks.
- **Lệnh ghi bị từ chối vì người khác vừa đổi (V14, C7):** không tự ra từ cơ chế này. Đọc lại sau lời từ chối đụng C4 và cần câu báo riêng; để gói xung đột.
- **Dữ liệu người khác đổi ở trình duyệt khác:** câu 1.
- **Dời bộ lọc Tính chất, ô tìm sau khi sửa:** câu 3.

## Nguyên nhân bug và bài học

- **V12: sai sót khi code.** Dòng 19 a ("tải lại dữ liệu") có trong bản chép từ 10/12/2026; hook của đề nghị chỉ làm mới danh sách đề nghị và để "bản ghi của phân hệ" cho người gọi, mà màn Xác nhận thì không gọi.
- **V15: sai sót khi code.** UC 4.10 đã ghi "Loại Ngừng dùng không chọn được khi lập chứng từ mới" từ bản 15/12/2026; hook liệt kê ba key và sót key của ô chọn. Loại tiền, nguồn tiền sót cùng kiểu.
- **V18: sai sót khi code.** QT-93 a không đổi; hàm tính nơi trở về chỉ xét ca đổi trạng thái.
- **T14: sai sót khi code.** Cùng gốc với V12, V15.
- Không phần nào do tài liệu thay đổi. Chưa đọc bản BA mới nhất; nếu /work thấy câu nào khác thì ghi lại ở đây.
- Bài học đã có: L-004. Sau khi merge, dòng "Cơ chế dùng chung" của L-004 ghi: `refreshAfterWrite` (`finny_fe/src/lib/refresh-after-write.ts`); hook ghi mới gọi hàm này với key của chính feature, không liệt kê key của feature khác.

## Ghi chú cho /work và /release

- So lại bốn câu trích với `docs/r0-fin-01.md`, `docs/r0-fin-02.md` ở finny-tai-lieu-ba trước khi sửa.
- Case chạy trên Chrome thật cần hai thao tác liền nhau trong 60 giây ở cùng thẻ; đừng tải lại trang giữa chừng, tải lại là mất bộ nhớ đệm và che lỗi.
