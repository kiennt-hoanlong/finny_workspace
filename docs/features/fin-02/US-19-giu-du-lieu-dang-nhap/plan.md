# Plan: Giữ dữ liệu đang nhập ở danh mục kế toán (US-19)

Chỉ sửa `finny_fe`. Mỗi dòng là một commit, test xanh sau từng dòng; dòng nào cũng viết test đỏ trước rồi mới sửa code. Thứ tự làm là thứ tự dòng. Nhánh `feature/FIN-02-C4-C6/khong-mat-du-lieu-dang-nhap`, tách từ `origin/develop` 8f7d1eb7.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 0 | Tái hiện trên Chrome thật trước khi code, ghi kết quả vào mục Ghi chú: (a) Esc hai lần liên tiếp trên biểu mẫu đang hỏi (hộp có tự đóng không); (b) Back hai lần nhanh khi màn Vai trò và quyền đang chặn (địa chỉ có lệch không); (c) Back rồi "Ở lại" có sinh yêu cầu `GET /auth/session` không | E15, E18, E19 | Không sửa file |
| 1 | Sổ đăng ký: theo dõi được thay đổi (`useHasUnsavedChanges`), lệnh bỏ đăng ký ngay (`releaseUnsavedChanges`), tín hiệu đóng các hộp hỏi của biểu mẫu (`dismissCloseQuestions`, `onDismissCloseQuestions`) | E24, E25 | `src/lib/use-unsaved-changes.ts`, `use-unsaved-changes.test.tsx`, `src/lib/index.ts` |
| 2 | Hook dùng chung cho biểu mẫu: ghi sổ đăng ký, Hủy và Esc hỏi khi đã nhập (kể cả lúc đang lưu), bỏ đăng ký khi đã lưu hoặc đã chọn "Vẫn rời đi" | H05, E09, E14, R09, R10 | `src/lib/use-form-leave.ts` (mới), `use-form-leave.test.tsx` (mới) |
| 3 | Một blocker duy nhất cho các trang FIN-02: `LeaveGuard` là route bố không có đường dẫn bọc `catalogRoutes`; hỏi MSG-CHUNG-37, cảnh báo của trình duyệt khi F5 hoặc đóng thẻ, tự đi tiếp khi không còn gì chưa lưu | H09 đến H14, E17 đến E21, E28, R07, R08 | `src/pages/leave-guard.tsx` (mới), `src/pages/index.ts`, `src/catalog-routes.tsx`, `src/router.leave.test.tsx` (mới), `src/router.session.test.tsx` (bảng route vẫn qua) |
| 4 | Chuyển pháp nhân thành công thì bỏ đăng ký trước khi về Trang chủ, để không hỏi lần hai; bị từ chối thì giữ đăng ký | E23, E24 | `src/features/auth/use-working-company.ts`, `components/company-switcher.test.tsx` |
| 5 | Lựa chọn chính sách theo năm: bỏ `useBlocker` và `useBeforeUnload` riêng, giữ `useUnsavedChanges`; bỏ hộp hỏi riêng của phần năm | E26 | `src/features/accounting-policy/use-policy-year-editor.ts`, `components/policy-year-section.tsx`, `src/pages/accounting-policies-choices.test.tsx` |
| 6 | Bốn biểu mẫu chưa hỏi: Thêm tài khoản con, Sửa tài khoản (không tách `AccountForm`: tệp vẫn dưới 200 dòng, và hai session khác đang sửa tệp này), Sửa tham số, Sửa lựa chọn của Tổng giám đốc; thêm Sửa lựa chọn chính sách | H05 đến H07, E10 đến E12, R09 | `src/features/account/components/account-form-dialog.tsx`, `src/features/accounting-policy/components/parameter-dialog.tsx`, `ceo-option-dialog.tsx`, `policy-choice-dialog.tsx`; test: `src/fin02-leave.test.tsx` (mới), bảng ở dòng 8 |
| 7 | 16 biểu mẫu đã hỏi chuyển sang hook (bỏ đoạn `isAskingToLeave` tự viết): 15 hộp thoại ở Bảng rà và trang loại chứng từ; trang loại chứng từ và "Khai báo quy chế" gọi `release()` trước khi chuyển trang | H08, H15, H16, E14 | Các tệp cột "Tệp" của Bảng rà, dòng 6 đến 21; `src/features/voucher-type/use-voucher-type-save.ts`; `src/features/fiscal-year/components/fiscal-year-form.tsx` (Mở năm lưu xong sang trang các kỳ nên cũng gọi `release()`) |
| 8 | Test bảng cho biểu mẫu: một bảng 21 dòng (màn, cách mở, ô để gõ), chạy bốn bước của H08 và bước Back của H11 cho từng dòng; test quét mã nguồn: tệp FIN-02 nào có `useForm` hoặc `use…Form(` cùng `<Dialog` mà không gọi `useFormLeave` và không nằm trong danh sách hộp xác nhận thì đỏ; tệp FIN-02 nào gọi `useBlocker` thì đỏ | H08, E13, E16, R11 | `src/fin02-forms.test.tsx` (mới), `src/fin02-source.test.ts` (mới), `src/test-utils/fin02-forms.ts` (mới: bảng) |
| 9 | Đọc lại lỗi, phần dùng chung: hàm quyết định `readView`, sổ các lần đọc lại lỗi, hook `useKeptRead`; khung báo `ReloadFailureNotice` đặt trong khung ứng dụng | H01 đến H03, E02, E03, E06, E07, R01, R02, R06 | `src/lib/kept-read.ts` (mới), `use-kept-read.ts` (mới), hai tệp test; `src/components/common/reload-failure-notice.tsx` (mới), test, `index.ts`; `src/pages/app-layout.tsx`, `app-layout.test.tsx` |
| 10 | Áp `useKeptRead` cho 15 màn danh sách và 4 trang chi tiết của FIN-02 (bảng Màn hình C4); 403 và 404 giữ nhánh hiện có | H04, R03 đến R05, E08 | Các tệp ở bảng Màn hình C4 |
| 11 | Hộp tự đọc dữ liệu và Lịch sử thay đổi: xét dữ liệu trước lỗi; `account-history` không ném lỗi, báo tại chỗ | E04, E05, E01 | `src/features/sample-entry/components/sample-entry-form-dialog.tsx`, `src/features/account/components/account-history.tsx`; kiểm lại (đã đúng, chỉ thêm test): `cash-source-dialogs.tsx`, `fiscal-year-form-dialog.tsx`, `report-line-form-dialog.tsx`, `cash-flow-mapping-form-dialog.tsx` |
| 12 | Test bảng cho màn hình: 19 dòng (route, API của danh sách, một chữ có trên màn), mỗi dòng chạy H04 và R01; mở rộng test quét mã nguồn: tệp FIN-02 có `isError` hoặc `throw` lỗi của query mà không qua `useKeptRead` thì đỏ | H04, R01, R11 | `src/fin02-reads.test.tsx` (mới), `src/fin02-source.test.ts`, `src/test-utils/fin02-screens.ts` (mới: bảng) |
| 13 | Cổng chất lượng: `pnpm lint`, `pnpm prettier`, `pnpm type-check`, `pnpm test:ci`, `pnpm i18n:check`; thêm bài học L-011, L-012, L-013 vào `finny-claude-kit` | — | — |

## Thiết kế

**C4, một hook và một khung báo.** `useKeptRead(query)` ở `lib` trả `{ data, failure }`. Quy tắc nằm ở một hàm thuần `readView`:

| Tình huống | Kết quả |
| --- | --- |
| Chưa có dữ liệu, đang đọc | `data` trống, `failure` trống: màn hình hiện khung chờ như hiện nay |
| Chưa có dữ liệu, đọc lỗi | `failure`: màn hình hiện màn lỗi thay trang như hiện nay (403 câu từ chối, 404 trang không tìm thấy, còn lại `renderError`) |
| Đã có dữ liệu, đọc lại lỗi 403 hoặc 404 | `failure`: giữ hành vi hiện có, vì người dùng đã mất quyền xem hoặc bản ghi không còn; hộp đang mở mất theo trang |
| Như trên, ở nơi trước story đã giữ dữ liệu | Truyền `isKeptWhenRefused` cho `useKeptRead`: trả `data` cũ và ghi khung báo. Dùng ở lựa chọn chính sách của một năm, Bảng tra MISA, hộp Thêm nguồn tiền, Mở và Sửa năm, Gắn tài khoản vào chỉ tiêu, Thêm dòng nối |
| Đã có dữ liệu, đọc lại lỗi 401 | Không báo gì: `session-refresh` và `useSessionEndRedirect` đưa về đăng nhập |
| Đã có dữ liệu, đọc lại lỗi khác (5xx, mất mạng, quá thời gian chờ, sai dạng) | Trả `data` cũ, `failure` trống; ghi lần lỗi vào sổ để khung báo hiện |

Màn hình chỉ còn ba dòng: `failure` thì trả màn lỗi, `data` trống thì trả khung chờ, còn lại dựng màn với `data`. `ReloadFailureNotice` (trong `components/common`, đặt ở `AppLayout` cạnh `LoginNotice`) đọc sổ: mọi lần lỗi đều là mất kết nối thì hiện `common:error.connectionLost` và nút `common:error.reload`; có lỗi khác thì hiện `common:error.title`, dòng mã yêu cầu và nút `common:error.retry`. Nút gọi lại `refetch` của đúng các lần đọc đang lỗi. Dòng trong sổ tự mất khi query đọc lại được hoặc màn hình rời đi, nên khung tự mất. Không thêm khóa locale nào.

**C5, một hook.** `useFormLeave({ isDirty, onClose })` trả `requestClose` (gắn vào `onOpenChange` của hộp và nút Hủy), `question` (truyền thẳng cho `LeaveFormQuestion` đã có) và `release`. Hook ghi biểu mẫu vào sổ đăng ký khi `isDirty`, nên câu hỏi đăng xuất và chuyển pháp nhân cũng nhận ra mọi biểu mẫu FIN-02.

**C6, một blocker.** `LeaveGuard` là phần tử của một route bố không có đường dẫn, bọc mọi route trong `catalogRoutes`. Nó gọi `useBlocker` một lần với điều kiện: phiên còn trong cache, sổ đăng ký có biểu mẫu chưa lưu, và đường dẫn đích khác đường dẫn hiện tại. Khi bị chặn nó hiện `LeaveFormQuestion`; "Ở lại" gọi `reset` rồi đưa thanh địa chỉ về trang đang hiện nếu lệch; "Vẫn rời đi" gọi `proceed`, hoặc mở đúng trang của thanh địa chỉ nếu lệch (Back hai lần nhanh). Lưu xong trong lúc hỏi thì đi tiếp nơi người dùng đã chọn, kể cả khi chính lệnh lưu cũng muốn chuyển trang. Nó cũng gắn `beforeunload` trong lúc sổ có biểu mẫu chưa lưu.

## Quyết định kỹ thuật

1. **Một blocker ở route bố, không phải blocker trong từng biểu mẫu.** `shouldBlockNavigation` của react-router 8.5.3 chỉ gọi hàm đăng ký sau cùng (`node_modules/react-router/dist/development/lib/router/router.js`, dòng 1340 đến 1352). Hook có `useBlocker` trong từng biểu mẫu sẽ sai khi hai biểu mẫu cùng mở (trang loại chứng từ đang sửa cùng hộp Quy định đính kèm; giá trị nháp của năm cùng hộp Sửa lựa chọn): biểu mẫu mở sau chưa nhập gì sẽ che biểu mẫu đã nhập phía dưới. Một blocker đọc sổ đăng ký thì đúng với mọi số biểu mẫu.
2. **Blocker đặt ở route bố của FIN-02, chưa đặt ở `AppLayout`.** Đặt ở `AppLayout` thì thứ tự đăng ký với blocker của màn Vai trò và quyền (`use-role-matrix-editor.ts`) và hộp Đổi mật khẩu (`change-password-dialog.tsx`) phụ thuộc trang được mở thẳng hay đi tới từ trang khác, tức có lúc che mất nhau. Dưới `catalogRoutes` sau dòng 5 không còn `useBlocker` nào khác (test quét mã nguồn giữ điều này), nên không hỏi hai lần và không tắt nhau. Hành vi ngoài FIN-02 không đổi: bút toán (chỉ ghi sổ đăng ký, không có blocker), Vai trò và quyền, Đổi mật khẩu giữ nguyên. Phân hệ khác muốn có thì chuyển route vào dưới `LeaveGuard` và bỏ blocker riêng.
3. **Không hỏi thừa.** Sau lưu rồi chuyển trang: nơi lưu gọi `release()` trước `navigate` (Thêm loại chứng từ sang chi tiết, "Khai báo quy chế" ở loại chứng từ và ở Thêm tài khoản con; cả hai đã lưu xong mới chuyển trang nên không còn gì để mất). Đăng xuất và phiên hết: `leaveSession` xóa phiên khỏi cache trước khi điều hướng nên điều kiện của blocker sai, không chặn. Chuyển pháp nhân: dòng 4. Tham số địa chỉ: nuqs ghi thẳng vào lịch sử, router không thấy; điều hướng cùng đường dẫn cũng không hỏi vì trang không bị dựng lại.
4. **SessionGate.** Điều hướng bị chặn không đổi `useLocation`, nên `usePageCheck` không chạy: "Ở lại" không gọi kiểm phiên, không che trang. "Vẫn rời đi" đổi trang một lần, kiểm một lần. Test đếm yêu cầu `GET /auth/session` cho cả bấm liên kết và Back. Nếu bước 0 (c) cho thấy Back rồi "Ở lại" làm `useQuietSessionCheck` gọi kiểm phiên (địa chỉ của cửa sổ đổi tạm rồi quay lại), sửa trong `use-session-check.ts` bằng cách bỏ qua lần đổi đó; đây là thay đổi ở FIN-01, test `router.session.test.tsx` phải qua.
5. **Hộp con trên biểu mẫu.** Hộp là `<dialog>` của trình duyệt, Esc chỉ tới hộp trên cùng; `Dialog` đã bỏ qua `cancel` của hộp lồng. Hook không nghe phím toàn trang nên không đóng nhầm hộp dưới. Hộp xác nhận, hộp gửi Tổng giám đốc, hộp mật khẩu không dùng hook nên Esc đóng ngay, không hỏi.
6. **Lúc đang lưu.** Không khóa Hủy và Esc (session chính quyết 28/12/2026: đổi hành vi ngoài phạm vi). Hủy, Esc, Back hoặc menu lúc đang lưu hỏi như thường vì biểu mẫu còn chưa lưu; lệnh lưu xong trong lúc hộp hỏi mở thì sổ trống, `LeaveGuard` tự gọi `proceed`.
7. **Một hộp hỏi một lúc.** Khi điều hướng bị chặn, `LeaveGuard` gọi `dismissCloseQuestions()` để hộp hỏi do Hủy hoặc Esc của biểu mẫu đóng lại; chỉ còn hộp hỏi của điều hướng. Back khi hộp hỏi đang mở: react-router chuyển blocker từ `blocked` sang `blocked` với đích mới, hộp hỏi giữ nguyên. Back hai lần nhanh: xem Rủi ro 2.
8. **`beforeunload` chỉ gắn khi có biểu mẫu chưa lưu**, không dùng `useBeforeUnload` gắn thường trực, để trang sạch vẫn vào được bộ nhớ của trình duyệt và `SessionGate` vẫn nhận `pageshow` (E30).
9. **C4 và thử lại.** Không đổi `shouldRetry` của `query-client.ts`: lỗi 5xx và mất mạng thử lại 2 lần rồi mới thành lỗi; trong lúc thử query vẫn ở trạng thái có dữ liệu nên không có khung báo. "Tải lại" gọi `refetch` một lần cho mỗi lần đọc đang lỗi.
10. **Dữ liệu mới về không ghi đè chữ đang gõ.** Không biểu mẫu nào của FIN-02 dùng `values` của react-hook-form hay `reset` theo dữ liệu đọc về (đã rà bằng `grep`); `defaultValues` chỉ đọc lúc mở. Test E01 và test bảng giữ điều này.
11. **Phím Esc liên tiếp.** Bước 0 (a) tái hiện được nên sửa ở `Dialog` của mindra-ui: hộp trên cùng bắt Esc ở `keydown` (nghe ở `window`, sau mọi thành phần bên trong hộp), gọi `onOpenChange(false)` và chặn mặc định, để trình duyệt không tự đóng hộp ở lần Esc thứ hai. Thêm test vào `dialog.test.tsx`; chạy toàn bộ test của frontend.
12. **Địa chỉ tạm khi Back bị chặn.** Trình duyệt đổi địa chỉ trước, router mới từ chối và hoàn lại; trong khoảng đó nuqs đọc tham số của địa chỉ kia nên hộp phụ thuộc dòng đang chọn, thẻ, năm bị đóng và mất dữ liệu. `useHeldAddress` (`src/lib/held-address.ts`, gọi ở `RootLayout`) nghe `popstate` sau router và trước nuqs, chặn sự kiện từ lúc `LeaveGuard` từ chối tới lúc người dùng trả lời.
13. **Lưu xong sau khi đã rời.** Lệnh lưu vẫn chạy tiếp và vẫn báo đã lưu, nhưng không chuyển trang, không mở hộp (`useIsMounted`, `leave` của `useVoucherTypeSave`).

## Bảng rà biểu mẫu (C5, C6)

Loại hộp theo nút đóng: "Hủy" là biểu mẫu, "Không" là hộp xác nhận, "Đóng" là hộp kết quả hoặc xem chi tiết. "Sổ" là có ghi vào `use-unsaved-changes` hay chưa.

| # | Hộp (màn) | Tệp trong `src/features` | Loại | Hủy, Esc hiện nay | Sổ | Sẽ làm |
| - | --------- | ------------------------ | ---- | ----------------- | -- | ------ |
| 1 | Thêm tài khoản con (Hệ thống tài khoản) | `account/components/account-form-dialog.tsx` | Biểu mẫu | Đóng thẳng | Chưa | Áp hook |
| 2 | Sửa tài khoản | cùng tệp | Biểu mẫu | Đóng thẳng | Chưa | Áp hook |
| 3 | Sửa tham số (Chính sách kế toán) | `accounting-policy/components/parameter-dialog.tsx` | Biểu mẫu | Đóng thẳng | Chưa | Áp hook |
| 4 | Sửa lựa chọn của Tổng giám đốc | `accounting-policy/components/ceo-option-dialog.tsx` | Biểu mẫu | Đóng thẳng | Chưa | Áp hook |
| 5 | Sửa lựa chọn chính sách (dời sau Release 4) | `accounting-policy/components/policy-choice-dialog.tsx` | Biểu mẫu | Đóng thẳng | Chưa | Áp hook; chỉ có dòng trong test bảng |
| 6 | Thêm, Sửa quy chế (dời sau Release 4) | `accounting-policy/components/regulation-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 7 | Thêm, Sửa loại tiền | `currency/components/currency-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 8 | Thêm, Sửa nguồn tiền | `cash-source/components/cash-source-form-shell.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 9 | Đổi người giữ quỹ | `cash-source/components/custodian-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 10 | Thêm, Sửa hạng mục chi phí | `expense-item/components/expense-item-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 11 | Thêm, Sửa dự án | `project/components/project-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 12 | Thêm, Sửa hạng mục con | `project/components/sub-item-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 13 | Thêm, Sửa quy tắc đánh số | `numbering-rule/components/numbering-rule-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 14 | Quy định đính kèm (chi tiết loại chứng từ) | `voucher-type/components/attachment-rule-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 15 | Thêm, Sửa loại chứng từ (biểu mẫu trong trang) | `voucher-type/components/voucher-type-detail.tsx` | Biểu mẫu trong trang | Hủy đã hỏi; không có Esc | Có | Chuyển sang hook; menu, đường dẫn, Back, Forward hỏi nhờ `LeaveGuard`; `release()` sau lưu |
| 16 | Thêm, Sửa nghiệp vụ mẫu | `sample-entry/components/sample-entry-form-shell.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 17 | Thêm, Sửa tài khoản ngầm định (dời sau Release 4) | `default-account/components/default-account-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 18 | Gắn tài khoản vào chỉ tiêu | `report-line/components/report-line-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 19 | Thêm, Sửa dòng nối lưu chuyển tiền | `cash-flow-mapping/components/cash-flow-mapping-form-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 20 | Sửa dòng tra MISA | `misa-account/components/misa-account-edit-dialog.tsx` | Biểu mẫu | Đã hỏi | Chưa | Chuyển sang hook |
| 21 | Mở năm tài chính, Sửa năm | `fiscal-year/components/fiscal-year-form.tsx` (mở từ `fiscal-year-form-dialog.tsx`) | Biểu mẫu | Đã hỏi (hộp hỏi tự dựng) | Có | Chuyển sang hook và `LeaveFormQuestion` |
| 22 | Giá trị đã sửa của năm chưa áp dụng (dời sau Release 4) | `accounting-policy/use-policy-year-editor.ts` | Trạng thái nháp trong trang | Không có nút Hủy; rời trang đã hỏi bằng blocker riêng | Có | Bỏ blocker riêng, dùng `LeaveGuard` |
| 23 | Gửi Tổng giám đốc xác nhận, mở từ Sửa tham số, Thêm và Sửa nguồn tiền, Đổi người giữ quỹ, Sửa năm, Mở lại kỳ | `approval/components/approval-send-dialog.tsx` và các tệp `*-send.tsx` | Hộp xác nhận có ô lý do | Đóng ngay, về biểu mẫu phía dưới | Không | Không đổi; test E12 |
| 24 | Mở lại kỳ | `fiscal-year/components/period-reopen-dialog.tsx` | Hộp xác nhận có ô lý do | Đóng ngay | Không | Không đổi; test E13 |
| 25 | Khóa kỳ | `fiscal-year/components/period-lock-dialog.tsx` | Hộp xác nhận | Đóng ngay | Không | Không đụng (session khác) |
| 26 | Hộp hỏi 4d, hộp tăng mức, hộp hỏi lại mật khẩu trên biểu mẫu tài khoản | `account/components/account-parent-entries-dialog.tsx`, `account-raise-dialog.tsx`, `ConfirmPasswordDialog` của `auth` | Hộp xác nhận, hộp mật khẩu | Đóng ngay, về biểu mẫu | Không | Không đổi; test E10, E11 |
| 27 | Thiếu quy chế (tài khoản, loại chứng từ) | `account/components/account-regulation-dialog.tsx`, `voucher-type/components/regulation-missing-dialog.tsx` | Hộp chọn phương án, mọi nút đều lưu | Esc không đóng | Không | Không đổi; test E16 |
| 28 | Các hộp Ngừng dùng, Dùng lại, Xóa, Đóng dự án, Rút đề nghị, Xác nhận mở năm | `*-status-dialogs.tsx`, `*-confirm-dialog(s).tsx`, `*-delete-dialog.tsx`, `*-withdraw-dialog.tsx`, `numbering-dialogs.tsx`, `sample-entry-dialogs.tsx`, `sub-item-dialogs.tsx`, `project-dialogs.tsx` | Hộp xác nhận | Đóng ngay | Không | Không đổi |
| 29 | Xem quy chế, xem nghiệp vụ mẫu, lịch sử kỳ, kỳ chưa mở lại được | `regulation-detail-dialog.tsx`, `sample-entry-detail-dialog.tsx`, `period-history-dialog.tsx`, `period-blocked-dialog.tsx` | Hộp xem, hộp kết quả | Đóng ngay | Không | Không đổi |
| 30 | Ô ghi chú ở trang Xác nhận của Tổng giám đốc (FIN-21 UC 4.9) | `approval/components/approval-decision.tsx` | Ô ghi chú của quyết định, trong trang | Không có Hủy | Không | Không đổi (câu 2 của story) |
| 31 | Ô tra cứu ở Bảng nối lưu chuyển tiền | `cash-flow-mapping/use-cash-flow-lookup.ts` | Ô tìm kiếm, không lưu | — | Không | Không đổi; nằm trong danh sách miễn của test quét |

## Màn hình C4 trong FIN-02

| # | Màn | Tệp trong `src/features` | Hiện nay |
| - | --- | ------------------------ | -------- |
| 1 | Hệ thống tài khoản | `account/components/account-screen.tsx` | `isError` trả màn lỗi |
| 2 | Bảng tra tài khoản MISA cũ | `misa-account/components/misa-account-screen.tsx` | Đã giữ dữ liệu, không báo gì; chuyển sang hook để có khung báo |
| 3 | Loại tiền | `currency/components/currency-screen.tsx` | `isError` |
| 4 | Nguồn tiền | `cash-source/components/cash-source-screen.tsx` | `isError` |
| 5 | Chính sách kế toán (ba lần đọc) | `accounting-policy/components/regulation-tab.tsx`, `policy-tab.tsx`, `control-settings-section.tsx` | `isError` |
| 6 | Hạng mục chi phí | `expense-item/components/expense-item-screen.tsx` | `isError` |
| 7 | Dự án | `project/components/project-screen.tsx` | `isError` |
| 8 | Quy tắc đánh số | `numbering-rule/components/numbering-rule-screen.tsx` | `isError` |
| 9 | Loại chứng từ | `voucher-type/components/voucher-type-screen.tsx` | `isError` |
| 10 | Nghiệp vụ mẫu | `sample-entry/components/sample-entry-screen.tsx` | `isError` |
| 11 | Tài khoản ngầm định | `default-account/components/default-account-screen.tsx` | `isError` |
| 12 | Chỉ tiêu báo cáo (danh sách và bảng tài khoản gắn) | `report-line/components/report-line-screen.tsx`, `report-line-accounts-panel.tsx` | `isError`; 403 xét trước cả dữ liệu |
| 13 | Bảng nối lưu chuyển tiền | `cash-flow-mapping/components/cash-flow-mapping-screen.tsx` | `isError` |
| 14 | Năm tài chính | `fiscal-year/components/fiscal-year-screen.tsx` | `isError` |
| 15 | Xác nhận của Tổng giám đốc | `approval/components/approval-screen.tsx` | `isError` |
| 16 | Chi tiết hạng mục chi phí | `expense-item/components/expense-item-detail-screen.tsx` | `isError`, 404 |
| 17 | Chi tiết dự án | `project/components/project-detail-screen.tsx` | `isError`, 404 |
| 18 | Các kỳ của một năm (hai lần đọc) | `fiscal-year/components/accounting-period-screen.tsx` | Xét lỗi trước dữ liệu |
| 19 | Chi tiết loại chứng từ | `src/pages/voucher-type-page.tsx` | Đã giữ dữ liệu, không báo gì; chuyển sang hook |

Thêm: `account/components/account-history.tsx` (`throw error` làm mất cả trang) và `sample-entry/components/sample-entry-form-dialog.tsx` (xét `isError` trước dữ liệu) ở dòng 11.

## Ngoài FIN-02: cùng mẫu code của C4, không sửa trong story này

Khung báo và hook nằm ở chỗ dùng chung nên các màn dưới đây chỉ cần đổi ba dòng để dùng; story này không đổi vì ngoài phạm vi và chưa có task nhận.

- FIN-01: `user/components/user-list.tsx`, `access-review/components/access-review-list.tsx`, `login-attempt-list.tsx`, `session-list.tsx`, `profile/components/my-profile.tsx`, `employee/components/employee-list.tsx`, `pages/employee-detail-page.tsx`, `company/components/company-list.tsx`, `department/components/department-screen.tsx`; ném lỗi làm mất trang: `employee/components/employee-history.tsx`, `employee-form-dialog.tsx`, `company/components/company-history.tsx`, `edit-company-dialog.tsx`, `department/components/department-history-dialog.tsx`, `create-department-dialog.tsx`, `edit-department-dialog.tsx`, `pending-approval/use-pending-approvals.ts`.
- FIN-03: `partner/components/partner-list.tsx`, `partner-merge-suggestion-list.tsx` (`partner-company-setting-card.tsx` và `partner-bank-account-content.tsx` đã dùng `isLoadingError`, đúng).
- FIN-13: `journal/components/accounting-overview.tsx`, `entry-form/new-entry-form.tsx`, `journal-book/components/general-journal.tsx`, `draft-entries.tsx`, `entry-history-line.tsx`, `ledger/components/account-ledger-card.tsx`, `account-ledger-screen.tsx`, `party-balances-screen.tsx`, `trial-balance-screen.tsx`, `cash-flow/components/cash-flow-screen.tsx`, `reconciliation/components/open-tab.tsx`, `payroll-import/components/payroll-imports-view.tsx`, `pages/reverse-journal-entry-page.tsx`, `pages/amend-journal-entry-page.tsx`.
- C6 ngoài FIN-02: biểu mẫu người dùng (`user/use-user-form.ts`), hồ sơ (`profile/components/profile-account-form.tsx`), bút toán và ghi đảo (`journal/components/entry-form/`) chỉ ghi sổ đăng ký, chưa hỏi khi Back hoặc bấm menu.

## Chưa đạt

- **Lưu muộn đóng biểu mẫu mở sau.** Lưu khi máy chủ chậm, Hủy, "Vẫn rời đi", mở lại biểu mẫu và gõ: khi lần lưu đầu trả lời, biểu mẫu đang gõ bị đóng mà không hỏi. Có từ trước story, reviewer thấy khi đọc code (`currency-screen.tsx`, `fiscal-year-screen.tsx` và các `use-*-actions.ts` cùng mẫu). Loại chứng từ và Mở năm đã xử lý ở story này. Story nhận: US-24-bieu-mau-bao-du-loi, cho mọi màn FIN-02 cùng mẫu (session điều phối quyết 28/12/2026).
- **Thẻ khác chuyển pháp nhân rồi thẻ này đọc lại bị 403.** Thẻ khác chuyển phiên sang pháp nhân mà người dùng không có quyền Xem FIN-02; thẻ này đang nhập, danh sách đọc lại bị 403 thì trang đổi sang câu từ chối và mất chữ đã gõ, trong khi FIN-01 UC 4.3 3b nói biểu mẫu mở ở pháp nhân cũ còn giữ. Có từ trước story ở các màn thay trang khi 403. Chờ chủ dự án quyết; chưa có story nhận.

## Giới hạn dòng của lint

- `src/lib/**/*.ts`: mỗi hàm tối đa 30 dòng, kể cả hook. `useFormLeave`, `useKeptRead`, `readView` phải tách hàm con; tệp `use-*.ts` tối đa 150 dòng.
- Component tối đa 200 dòng, page 300 dòng. Tệp sát giới hạn: `account-form-dialog.tsx` (190), `policy-choice-dialog.tsx` (189), `fiscal-year-form.tsx` (203 dòng thô), `fiscal-year-screen.tsx` (207 dòng thô), `voucher-type-detail.tsx` (182). Chuyển sang hook làm bớt dòng ở 16 biểu mẫu đã hỏi; tệp nào vẫn vượt thì tách component con, không thêm `eslint-disable`, không nới giới hạn.
- Feature không import `components/`: hook và sổ nằm ở `lib`, khung báo ở `components/common` do `AppLayout` dựng, `LeaveGuard` ở `pages`.

## Nguyên nhân bug và bài học

| Lỗi | Kết luận | Căn cứ |
| --- | -------- | ------ |
| C4 | Sai sót khi code | Câu "Dữ liệu đã nhập vẫn giữ trên biểu mẫu" có ở `docs/product/release-0/fin-02/overview.md` mục 2.3 dòng 7 từ commit f9768d61 (09/12/2026); 19 c "Lỗi thì giữ hộp mở cùng dữ liệu đã nhập" có ở bản chép FIN-01 từ 48ff889f (10/12/2026). Màn đầu tiên của FIN-02 viết ngày 17/12/2026 (bc540b1e) và 13 màn sau chép cùng mẫu `if (query.isError) return …`. Màn Bảng tra MISA (b497ff24, 23/12/2026) đã xét dữ liệu trước lỗi, tức đặc tả lúc đó đủ để làm đúng. Lưu ý: hai câu đặc tả nói về lỗi nói chung, không nêu riêng trường hợp đọc lại ở nền |
| C5 | Sai sót khi code | Dòng 8 "Đã nhập dữ liệu mà bấm Đóng hoặc Esc thì hệ thống hỏi … (hai nút Ở lại và Vẫn rời đi)" có ở bản chép từ 6cfb79df (15/12/2026). `account-form-dialog.tsx` viết ngày 17/12/2026 (bc540b1e, US-01), `parameter-dialog.tsx` và `ceo-option-dialog.tsx` ngày 21/12/2026 (a8d9abfd, US-04); story và TC của US-01, US-04 không nhắc dòng 8. US-03 (4fb445f4, 18/12/2026) cùng đợt đã làm đúng và tạo `LeaveFormQuestion` |
| C6 | Sai sót khi code | Câu "Nút Back, Forward của trình duyệt trong Finny cũng hỏi như vậy" đã có ở commit cũ nhất của `r0-fin-01.md` trong repo BA, 2026-12-17T02:52:24Z (09:52 giờ Việt Nam; session điều phối tra). Biểu mẫu đầu tiên của FIN-02 (bc540b1e, tài khoản) commit 11:29 cùng ngày, các biểu mẫu khác từ 18/12/2026, đều sau câu này. Giới hạn của căn cứ: trước mốc đó repo BA không có lịch sử nên không biết câu được viết từ bao giờ; riêng biểu mẫu tài khoản chỉ cách 1 giờ 37 phút. Bản chép FIN-01 trong repo này (v2.39) chỉ có dòng 19 ý a đến e, nhưng dòng 8 của FIN-02 đã dẫn "19 g" |

Bài học viết sẵn, thêm vào cuối `lessons.md` (mã do người thêm chốt theo số kế tiếp):

### L-011 · Đọc lại bị lỗi không được thay màn hình đang có dữ liệu
- Nguồn: chưa gán, lỗi C4 (28/12/2026).
- Lỗi: đặc tả ghi "Dữ liệu đã nhập vẫn giữ trên biểu mẫu" và "Lỗi thì giữ hộp mở cùng dữ liệu đã nhập"; 14 màn FIN-02 viết `if (query.isError) return <màn lỗi>` trước khi xét dữ liệu đang có, nên một lần đọc lại ở nền bị lỗi xóa cả màn hình lẫn hộp đang nhập. Lỗi lọt vì test chỉ có lần đọc đầu bị lỗi, và mẫu code được chép từ màn này sang màn khác.
- Quy tắc: màn hình xét dữ liệu trước, lỗi sau. Đã có dữ liệu thì giữ màn hình và báo lỗi ở khung riêng; màn lỗi thay trang chỉ dùng khi chưa có dữ liệu. Dùng `useKeptRead` (`finny_fe/src/lib/use-kept-read.ts`) và `ReloadFailureNotice`, không tự viết nhánh `isError`, không `throw` lỗi của query trong component.
- Kiểm: mỗi màn có một dòng trong test bảng "đã có dữ liệu, đọc lại 500 thì màn còn" (`finny_fe/src/fin02-reads.test.tsx`); test quét mã nguồn đỏ khi có nhánh `isError` ngoài hook; TC của `/release` có case đổi cửa sổ rồi quay lại lúc máy chủ lỗi khi đang nhập.

### L-012 · Quy ước chung cho mọi biểu mẫu phải nằm ở một hook và có test bảng đi hết biểu mẫu
- Nguồn: chưa gán, lỗi C5 (28/12/2026).
- Lỗi: mục 2.3 dòng 8 của FIN-02 ghi đã nhập mà bấm Hủy hoặc Esc thì hỏi "Ở lại", "Vẫn rời đi"; US-01 và US-04 không đưa dòng này vào story nên bốn biểu mẫu đóng thẳng, trong khi 16 biểu mẫu khác mỗi nơi tự viết lại cùng một đoạn hỏi. Lỗi lọt vì quy ước chung không thuộc use case nào và không có nơi nào liệt kê đủ biểu mẫu.
- Quy tắc: quy ước của mục "yêu cầu chung" (mục 2.3 của phân hệ, mục 6 của FIN-01) áp cho mọi màn thì làm thành một hook hoặc component dùng chung; plan của mỗi story có biểu mẫu mới phải ghi từng dòng của mục đó là đã có nhờ chỗ dùng chung hay làm riêng. Biểu mẫu mới dùng `useFormLeave` (`finny_fe/src/lib/use-form-leave.ts`), không tự viết `isAskingToLeave`, không gọi `useBlocker`.
- Kiểm: biểu mẫu mới thêm một dòng vào bảng của `finny_fe/src/fin02-forms.test.tsx` (hoặc bảng của phân hệ đó); test quét mã nguồn đỏ khi một tệp có biểu mẫu trong hộp thoại mà không dùng hook; reviewer đối chiếu từng dòng của mục yêu cầu chung với story.

### L-013 · Rời biểu mẫu đã nhập phải hỏi ở mọi lối ra, và Back phải kiểm trên trình duyệt thật
- Nguồn: chưa gán, lỗi C6 (28/12/2026).
- Lỗi: mục 6 dòng 19 g của FIN-01 ghi menu, Back, Forward cũng hỏi; các biểu mẫu FIN-02 chỉ hỏi ở nút Hủy và Esc. Bản sửa đầu tiên vẫn lọt: Back ở hộp Sửa tài khoản không hỏi và mất dữ liệu, vì trình duyệt đổi địa chỉ trước khi router kịp từ chối, nuqs đọc địa chỉ tạm, dòng đang chọn mất và hộp đóng theo. Test dùng `createMemoryRouter` không có bước đổi địa chỉ tạm nên vẫn xanh.
- Quy tắc: trang có biểu mẫu nằm dưới `LeaveGuard` (`finny_fe/src/pages/leave-guard.tsx`), không gọi `useBlocker` riêng. Không để thứ gì đọc địa chỉ trong lúc điều hướng đang bị chặn (`useHeldAddress` ở `RootLayout`). Lệnh lưu trả lời sau khi người dùng đã rời biểu mẫu thì chỉ báo, không chuyển trang.
- Kiểm: test Back, Forward và Back hai lần nhanh dùng `createBrowserRouter` với `popstate` thật (`hasBrowserHistory` của `renderFin02App`); TC `/release` bấm Back trên Chrome với hộp phụ thuộc tham số địa chỉ (dòng đang chọn, thẻ, năm, bộ lọc), so cả tham số trên thanh địa chỉ sau "Ở lại".

## Câu hỏi cần quyết định

Không câu nào chặn; mặc định dưới đây được dùng nếu chủ dự án không đổi.

| # | Câu hỏi | Lựa chọn | Đề xuất |
| - | ------- | -------- | ------- |
| 1 | Khung báo đọc lại lỗi nằm sau hộp thoại đang mở | (a) Chỉ khung phía trên trang; (b) thêm thông báo góc màn hình 5 giây | (a) |
| 2 | Hộp xác nhận có ô lý do đã gõ, bấm Back hoặc menu | (a) Không hỏi; (b) hỏi MSG-CHUNG-37 | (a) |
| 3 | Lúc đang lưu | (a) Hủy mờ, Esc không đóng ở mọi biểu mẫu FIN-02; (b) giữ như hiện nay, theo quy tắc hỏi chung | Đã quyết: (b) |
| 4 | Esc liên tiếp làm trình duyệt tự đóng hộp (nếu bước 0 tái hiện được) | (a) Sửa ở `Dialog` của mindra-ui cho mọi phân hệ; (b) chỉ bắt phím ở hook FIN-02, mở task cho phần còn lại | (a) |
| 5 | Dòng 4 sửa một dòng ở `features/auth` (FIN-01): chuyển pháp nhân thành công thì bỏ đăng ký | (a) Làm; (b) không đụng FIN-01, chấp nhận hỏi hai lần ở FIN-02 | (a); test hiện có của chuyển pháp nhân phải qua |
| 6 | Màn ngoài FIN-02 ở mục trên | (a) Mở task riêng cho từng phân hệ; (b) làm ngay trong story này | (a); cần session điều phối gán mã task |

## Rủi ro

1. Esc liên tiếp: Chromium chỉ cho trang từ chối đóng hộp một vài lần liên tiếp (ghi chú ở `src/lib/use-hold-escape.ts`). Bước 0 (a) xác nhận; cách xử lý ở quyết định 11.
2. Back hai lần thật nhanh: react-router hoàn lại lần Back bị chặn bằng `history.go`, lần Back thứ hai tới trước khi hoàn xong có thể làm thanh địa chỉ lệch với trang đang hiện. Màn Vai trò và quyền hiện có cùng rủi ro. Bước 0 (b) đo; nếu lệch, khi "Ở lại" thì `LeaveGuard` đưa địa chỉ về đúng trang đang hiện; E18 là case chốt.
3. Bỏ blocker riêng của lựa chọn chính sách theo năm (dòng 5) là thay đổi ở phần dời sau Release 4; `accounting-policies-choices.test.tsx` phải qua nguyên vẹn.
4. (Không còn: không khóa Hủy lúc đang lưu.)
5. Đọc lại bị 403 lúc đang nhập vẫn làm mất hộp và dữ liệu đã gõ ở các màn trước story đã thay trang khi 403: giữ theo yêu cầu. Ca thẻ khác chuyển pháp nhân nằm ở mục Chưa đạt.

## Ghi chú cho /work và /release

- Đọc `lessons.md` L-004, L-005, L-009, L-010 trước khi code: không viết cách kiểm phiên riêng; phần để lại phải có task nhận; biết lệch đặc tả thì sửa hoặc hỏi, không ghi "lưu ý"; sửa ở chỗ dùng chung.
- Case "(trình duyệt)" chạy bằng `.claude/bin/pw` trên Chrome thật: H01 đến H03, H05 đến H07, H09 đến H16, E01, E10 đến E12, E15, E17, E18, E22, E23, E30, R02 đến R04, R06, R07, R09. Lỗi đọc lại: chặn yêu cầu GET của danh sách bằng lệnh route của `pw`, hoặc dừng container backend; mất mạng: chế độ offline của trình duyệt. Sau mỗi thao tác đổi trạng thái có bước bấm Back (L-004).
- Kết quả bước 0 (28/12/2026, Chrome thật, trước khi sửa): (a) có: ở Thêm loại tiền đã nhập, đến lần Esc thứ 5 liên tiếp trình duyệt tự đóng biểu mẫu dù React còn giữ; (b) có: đo ở hộp Đổi mật khẩu (cùng `useBlocker`), Back hai lần nhanh rồi "Ở lại" thì thanh địa chỉ là `/catalogs` trong khi màn hình vẫn là Hồ sơ của tôi; (c) không: Back rồi "Ở lại" không sinh yêu cầu `GET /auth/session` nào, nên không sửa `use-session-check.ts`.
- Mất mạng: khi trình duyệt biết là đang ngắt mạng, TanStack Query giữ lần đọc lại ở trạng thái chờ chứ không báo lỗi; `readView` coi trạng thái này là mất kết nối để khung báo hiện (H03).
