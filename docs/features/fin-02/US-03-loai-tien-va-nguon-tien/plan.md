# Plan: Loại tiền, nguồn tiền và màn hình Xác nhận của Tổng giám đốc

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu dùng chung: trạng thái, loại nguồn, loại đề nghị, trạng thái đề nghị; mã lỗi mới; kiểu view loại tiền, nguồn tiền, đề nghị | — | `packages/shared/src/currency.ts`, `cash-source.ts`, `approval-request.ts`, `api-error.ts`, `index.ts` |
| 2 | Nạp sẵn VND bằng migration dữ liệu, chạy lại không trùng | H01 | `finny_be/prisma/migrations/<ngày>_fin02_seed_currencies/` |
| 3 | Loại tiền: đọc, thêm, sửa (khóa mã và số chữ số khi đã dùng), ngừng dùng, dùng lại, xóa; ô cấm bằng `updateMany` có điều kiện; trùng mã bằng khóa chính; nhật ký | H02–H05, E01–E06, R01–R16, R08b, R08c | `finny_be/src/modules/currencies/` (rules, service, controller, dto, `.spec.ts`), `test/currencies.e2e-spec.ts` |
| 4 | Tìm người quyết định: tách phần tìm Tổng giám đốc thay và chuyển công ty khác của FIN-03 thành hàm dùng chung, theo FIN-01 QT-26.1c b và FIN-21 QT-36.1, QT-36.3 | H45, E40, E40b, R65 | `finny_be/src/modules/approvals/approval-decider.rules.ts` (+ `.spec.ts`), `partners/partner-code-change.rules.ts` |
| 5 | Đề nghị chờ xác nhận (khung chung): tạo kèm lý do và tệp căn cứ, một đề nghị chờ cho mỗi việc (unique một phần), khóa bản ghi đích, rút, xác nhận (kiểm lại qua hàm của từng loại, ghi thay đổi trong `prisma.serializable`), từ chối; nhật ký cùng mã truy vết | H30–H36, H40–H44, E41, E44–E46, R57, R36, R44, R44b, R45, R49–R56, R60–R66 | `finny_be/src/modules/approvals/` (service, controller, view, dto), `test/approvals.e2e-spec.ts` |
| 6 | Thông báo: loại mới cho đề nghị mới, nhắc lại, kết quả, giao quỹ, bàn giao quỹ, đổi mức tồn quỹ, sửa nguồn tiền; không chép lý do, không nêu số tiền | H20, H21, H30, H40, H42 | `notifications/notification-kinds.ts`, `notification-templates.ts` (+ `.spec.ts`), `approvals/approval-notices.service.ts` |
| 7 | Nguồn tiền: đọc theo công ty đang làm việc, lọc, che số tài khoản và Hiện, nhãn chờ, Thiếu tệp, Cần đổi người giữ quỹ; ô gợi ý tài khoản và người giữ quỹ đủ điều kiện | H10, H14–H17, H23, E20, E23, E25, R48 | `finny_be/src/modules/cash-sources/` (service, view, controller) |
| 8 | Nguồn tiền: kiểm 3a đến 3m bằng một lệnh kiểm trước không lưu (nút Lưu của biểu mẫu), lệnh tạo kiểm lại rồi tạo qua khung đề nghị (nút Gửi của hộp gửi); nhắc 3f, 3k; tệp xác nhận tải lên kho tệp lúc Lưu, tệp không được gửi thì dọn | H11–H13, E10–E17, E13b, E15b, E22, R20–R39, R25b, R29, R76 | `cash-sources/cash-source.rules.ts` (+ `.spec.ts`), `cash-source-writes.service.ts`, `test/cash-sources.e2e-spec.ts` |
| 9 | Nguồn tiền: sửa lưu ngay (khóa năm ô sau khi được xác nhận), đổi người giữ quỹ, ngừng dùng, dùng lại qua khung đề nghị; xóa khi chưa dùng; kiểm lại lúc xác nhận | H20–H26, H42–H44, E21, E24, R40–R43, R41b, R43b, R51d–R51f, R46, R47, R51b–R51e | `cash-source-writes.service.ts`, `cash-source-approval.handlers.ts` |
| 10 | Nhắc đề nghị chờ quá 5 ngày: việc chạy theo lịch, mỗi đề nghị tối đa một lần một ngày, bỏ công ty ngừng hoạt động | H50, E50–E56 | `scheduler/approval-reminder-job.service.ts`, `approvals/approval-reminder.rules.ts` (+ `.spec.ts`) |
| 11 | Danh mục khác: tài khoản còn nguồn tiền gắn thì không ngừng dùng, xóa (UC 4.2 1c); bỏ Được kiêm nhiệm bị chặn (QT-80 d) | H80, R80–R82 | `accounts/account-writes.service.ts`, `companies/company.rules.ts`, `companies` service |
| 12 | Phân quyền FIN-02 và công ty ngừng hoạt động trên mọi route mới; menu Quản trị › Xác nhận của Tổng giám đốc theo vai trò TGĐ hoặc đã gửi đề nghị; mục Nguồn tiền ở trang Lối vào Danh mục của US-02 | R70–R75, R55, H18 | controller (`@RequirePermission`), `finny_fe/src/features/access/navigation.ts` |
| 13 | Frontend nguồn tiền: feature `cash-source` (api, queries, hooks, schemas), trang danh sách, biểu mẫu thêm và sửa theo khung `743:122734`, hộp ngừng dùng bị chặn chỉ làm khi có FIN-13 | H10–H13, H20, H22, H24, R20–R36, R40, R41 | `finny_fe/src/features/cash-source/`, `finny_fe/src/pages/cash-sources-page.tsx`, locale vi, en |
| 14 | Frontend hộp "Gửi Tổng giám đốc xác nhận" dùng chung (lý do, tệp căn cứ, dòng ghi chú theo loại) | H11, E43, R60–R64, R66 | `finny_fe/src/features/approval/components/approval-send-dialog.tsx` |
| 15 | Frontend màn Xác nhận của Tổng giám đốc: danh sách, chi tiết, hỏi lại khi xác nhận, từ chối có ý kiến, rút yêu cầu (khung `736:321965`, `739:22734`, `739:23037`, `739:23327`) | H32, H40, H41, R50, R52, R53, R54 | `finny_fe/src/features/approval/`, `finny_fe/src/pages/approvals-page.tsx`, locale |
| 16 | Người giữ quỹ ở FIN-01: hàm tìm nguồn tiền (Đang dùng, kể cả chờ đổi) một người đang giữ; tin dòng 3, 4 khi gỡ vai trò, khóa, khóa khẩn, nghỉ việc; câu trong hộp khóa; loại người đã ghi nghỉ việc khỏi ô chọn | H90–H93, E90–E93, E95, R90 | `cash-sources/cash-source-custodians.service.ts`, `roles/role-removals.service.ts`, `users/user-locks.service.ts`, `scheduler/resignation-job.service.ts`, `notifications/notification-templates.ts` |
| 17 | Hồ sơ của tôi dòng người giữ quỹ; rà soát quyền dòng cần chú ý và ghi chú Được kiêm nhiệm kèm nguồn tiền; báo cáo tháng đếm dòng đó | H94–H97 | `profile/profile.service.ts`, `access-review/access-review.rules.ts`, `scheduler/monthly-report.rules.ts`, frontend `features/profile`, `features/access-review` |

## Quyết định kỹ thuật
- Một module `approvals` dùng chung cho mọi loại ở Bảng 4.9: mỗi loại đăng ký một bộ xử lý (kiểm lúc gửi, kiểm lại và ghi lúc xác nhận, dọn khi từ chối hoặc rút). Story 4, 5 chỉ thêm bộ xử lý, không sửa khung.
- Một đề nghị chờ cho mỗi việc: dùng unique một phần `approval_requests_one_pending_key` đã có ở migration 16/12/2026. `targetKey` của mọi loại là id của nguồn tiền: lần tạo ghi dòng `cash_sources` ở Chờ xác nhận cùng lúc với đề nghị, nên trùng mã (QT-37.7 b) do unique `(companyId, code)` chặn và trả 1a khi dòng cũ đang chờ. Khóa mọi việc khác trên bản ghi đang có đề nghị chờ (QT-37.1, QT-93 f) kiểm trong cùng `prisma.serializable` với lần ghi.
- Lần tạo bị từ chối hoặc rút thì xóa dòng `cash_sources` (QT-59 j), đề nghị giữ `changes` để FIN-21 vẫn đọc được; nhờ vậy unique `(companyId, code)` cho dùng lại mã.
- Loại tiền "đã được dùng" khi có dòng `cash_sources` bất kỳ trạng thái (sau này thêm bút toán FIN-13).
- Hiện số tài khoản của nguồn tiền không ghi nhật ký Hiện: Bảng 4.1b dòng 15 của FIN-21 không liệt kê nguồn tiền.
- Tin Lark gửi qua email như FIN-03 tới khi nối Lark. Số ngày nhắc lại cố định 5 tới story 4.
- Câu báo theo issue #21 (BA duyệt). Ngừng dùng loại tiền xét cả nguồn tiền Chờ xác nhận tạo và Ngừng dùng chờ dùng lại (issue #19). Nguồn tiền Ngừng dùng chỉ sửa tên (issue #20). Câu chữ còn thiếu gom ở issue #25, dùng câu dev đề xuất tới khi BA trả lời.
- Khóa khi có đề nghị chờ (user chốt 18/12/2026): chờ tạo và chờ đổi người giữ quỹ khóa mọi việc; chờ ngừng dùng vẫn sửa và đổi người giữ quỹ được như câu trả lời issue #20, chỉ khóa xóa và ngừng dùng lần nữa; chờ dùng lại chỉ sửa tên. Chỗ này khác chữ QT-93 f và FIN-21 QT-37.1 b.
- VND (user chốt 18/12/2026): không xóa, không bỏ đánh dấu hạch toán; mã loại tiền không sửa sau khi tạo; VND nạp sẵn 0 chữ số thập phân.
- BA trả lời 18/12/2026, đều theo đề xuất của dev: #19 hỏi thêm (dùng lại bị chặn lúc bấm khi loại tiền hoặc tài khoản Ngừng dùng; tài khoản gắn nguồn tiền đang chờ không ngừng dùng, không xóa được); #22 (tài khoản theo số hiệu: tiền mặt 111 trừ nhánh 1112, ngân hàng và ví 112 trừ nhánh 1122, ngoại tệ nhánh 1112 hoặc 1122); #23 (mã nguồn tiền khóa); #24 (làm ngay 15 phần màn hình theo cách bố trí đã ghi); #25 (mười câu, câu 1 và 4 có chữ mới).
- Nhánh dựng trên nhánh story 2 (`feature/TASK-1218`, PR #59 đã duyệt) để dùng lại cột `attachedAt` của tệp và trang Lối vào Danh mục; rebase lên `develop` khi PR #59 merge.
- Lệnh xác nhận đề nghị gắn `@ConfirmPassword()` (FIN-02 mục 2.3 dòng 13); từ chối và rút thì không.
- Câu chữ theo quy ước chung đã có, không hỏi BA: quá dài (FIN-01 mục 6 dòng 8), ô bắt buộc trống (dòng 22 b), chưa chọn (4.2 ngoại lệ 4k), việc người khác vừa làm (dòng 12), ký tự ô mã (FIN-02 mục 2.3 dòng 15), hộp xác nhận và câu báo khi xong (QT-93, dòng 19).
- Người quyết định không lưu cứng trên đề nghị: tính lại lúc đọc danh sách, lúc quyết định và lúc nhắc (vai trò Tổng giám đốc đổi theo thời gian); `decidedById` chỉ ghi khi có quyết định.
- Route của màn Xác nhận của Tổng giám đốc không gắn với công ty đang làm việc và không dùng ô quyền: chỉ người quyết định được và người đề nghị đọc, quyết, rút; công ty ngừng hoạt động xét theo công ty của đề nghị (6e).
- Kiểm lại lúc xác nhận theo loại: tạo kiểm người đề nghị, người giữ quỹ, tài khoản, loại tiền; đổi người giữ quỹ kiểm người đề nghị và người giữ quỹ mới; ngừng dùng kiểm người đề nghị (số dư chờ FIN-13); dùng lại kiểm người đề nghị, tài khoản, loại tiền, không kiểm người giữ quỹ (issue #20: dùng lại xong mới hiện nhãn Cần đổi người giữ quỹ).
- Ô người giữ quỹ điền sẵn kế toán trưởng đứng tên của công ty (`companies.chiefAccountantId`) khi người đó đủ điều kiện, ngược lại để trống. Biểu mẫu Sửa hiện người giữ quỹ chỉ xem; đổi người giữ quỹ là thao tác riêng như hai nút trên Figma.
- Số ngày chờ của việc nhắc tính theo ngày ở giờ Việt Nam; `lastRemindedAt` chặn nhắc hai lần một ngày và cho chạy bù.
- Trang Loại tiền và các phần Figma chưa vẽ làm theo cách bố trí ở issue #24 (BA đồng ý 18/12/2026).
- Người giữ quỹ ở FIN-01 (việc 16, 17) tính nguồn tiền Đang dùng, kể cả đang chờ đổi người giữ quỹ (người cũ vẫn giữ tới khi xác nhận, QT-59 e); bỏ qua nguồn tiền Ngừng dùng (issue #20) và Chờ xác nhận tạo (chưa có hiệu lực, như dòng Hồ sơ của tôi).
- Một route tải tệp cho mọi biểu mẫu (user chốt 18/12/2026, ở lần chạy `/release` đầu): `POST /files` gửi dạng multipart, multer dừng ở 20 MB + 1 byte (3l), lưu dạng `application/octet-stream`. Gắn tệp vẫn kiểm quyền ở route lưu của từng bản ghi (FIN-21 QT-30), qua cột `attachedAt`. Bỏ ba route base64: `/cash-sources/files`, `/approvals/files` và `/fiscal-years/files` của story 2, kèm phần nới giới hạn body JSON và mã `FISCAL_YEAR_FILE_TOO_LARGE`. Case R24 của story 2 (tải tệp cần ô Tạo hoặc Sửa) không còn áp dụng: quyền kiểm lúc gắn.
- Tải tệp theo mô hình FIN-13 (user chốt 18/12/2026, khi rebase lên `develop`, thay cho dòng trên): mỗi phân hệ một route multipart `POST /fiscal-years/attachments/upload`, `/cash-sources/attachments/upload`, `/approvals/attachments/upload` (cùng dạng `POST /journal-entries/attachments/upload` của FIN-13), trả `{ storedFileId, fileName, byteSize, duplicateOf }`; `duplicateOf` nêu tệp cùng nội dung công ty đã có, chỉ cảnh báo (FIN-21 QT-16). Tệp ghi mục đích (`FISCAL_YEAR_DOCUMENT`, `CASH_SOURCE_CONFIRMATION`, `APPROVAL_EVIDENCE`), công ty đang làm việc và SHA-256 của nội dung; bản ghi chỉ gắn tệp do chính người gọi tải lên, cùng công ty, đúng mục đích và chưa bản ghi nào giữ. Route của năm tài chính và nguồn tiền đòi ô Xem, rồi ô Tạo hoặc Sửa FIN-02 (từ chối có ghi nhật ký, R24 của story 2 áp dụng lại); route của đề nghị chỉ cần đăng nhập vì route gửi đề nghị kiểm quyền của phân hệ. Phần dùng chung ở `modules/files` (`FileUploadsService`, `@UploadRoute()`). Migration của story 2 và 3 đổi tên để chạy sau migration FIN-13 cuối (`20261218110400`).
- Phần người giữ quỹ của FIN-01 gom ở `CustodianNoticesService` (module `custodians`), gọi từ gỡ vai trò, khóa, khóa khẩn và việc nghỉ việc 00:00, để không tạo vòng phụ thuộc giữa các module.
- Hai chỗ thiếu có sẵn của FIN-01, ghi ở backlog của harness 18/12/2026: tin 00:00 báo quản trị viên khi nhân viên nghỉ việc (QT-43.3 a) chưa có, nên dòng người giữ quỹ của QT-43.3 c chưa có chỗ để thêm (H93 chỉ kiểm được tin dòng 4); báo cáo tháng chưa có mục Dòng cần chú ý (Bảng 3.3b), nên H97 chưa làm được.
- `GET /cash-sources/options` dùng ô Xem: hộp "Đổi người giữ quỹ" (ô Sửa) cũng cần danh sách người giữ quỹ đủ điều kiện.
- Frontend lệch so với cách bố trí ở issue #24 phần 7: "Ngừng dùng", "Xóa" là nút trên dòng, không ở menu thả, vì nút mờ cần hiện chú thích khi di chuột (QT-93 f). Chờ user duyệt.

## TASK-1247: cập nhật chữ theo đặc tả fb1f16c (23/12/2026)

Kế hoạch chung cho cả chín mục chữ, gồm phần của US-02, US-04, US-05, US-06 (TC của story khác ghi kèm mã story). Chỉ đổi chữ: không đổi luồng, API, kiểu dùng chung, schema hay migration. Mỗi việc sửa hoặc thêm test khẳng định chữ mới trước, rồi mới sửa chữ. File locale ở `finny_fe/src/i18n/locales/`.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 18 | Hộp hỏi xóa của loại tiền, nguồn tiền, quy chế, năm tài chính: "Thao tác này không hoàn tác được" thành "Việc này không hoàn tác được" | H99, H100; US-04 H61; US-02 H18 | `vi/currency.json`, `vi/cash-source.json` (`dialog.deleteConsequence`), `vi/accounting-policy.json` (`regulation.delete.question`), `vi/fiscal-year.json` (`dialog.delete`); test: `pages/currencies-page.test.tsx` (H05), `cash-sources-page.test.tsx` (H26), `accounting-policies-page.test.tsx` (mẫu ở dòng 239 và thêm khẳng định câu hỏi), `fiscal-years-page.test.tsx` (dòng 305) |
| 19 | Hộp hỏi ngừng dùng loại tiền: vế sau thành "Loại tiền này sẽ không chọn được trên chứng từ mới" | H98 | `vi/currency.json` (`dialog.deactivateConsequence`); test: `currencies-page.test.tsx` (H04 thêm khẳng định) |
| 20 | Câu chặn ngừng dùng VND (2c) | R91 | `vi`, `en/currency.json` (`error.CURRENCY_BASE_CANNOT_DEACTIVATE`); test mới trong `currencies-page.test.tsx` |
| 21 | Câu thiếu lý do khi đổi lựa chọn chính sách (5e) và đổi tham số (3a) thành "Chưa nhập Lý do. Hãy nhập Lý do" | US-04 R63, R65 (R64 không sửa code) | `vi`, `en/accounting-policy.json` (`error.POLICY_REASON_REQUIRED`, `error.CONTROL_REASON_REQUIRED`); hai test mới trong `accounting-policies-page.test.tsx` |
| 22 | Câu 2c của nhóm CP, NS: "do hệ thống quản lý" thành "do Finny quản lý" | US-06 R60 | `vi`, `en/expense-item.json` (`error.EXPENSE_ITEM_SYSTEM_GROUP_LOCKED`); test: `features/expense-item/expense-item-error-text.test.ts` (dòng 89) |
| 23 | Dòng ghi chú hộp gửi khi mở lại kỳ của năm đã phát hành báo cáo tài chính; `reasonPlaceholder` giữ nguyên | US-05 H40 | `vi`, `en/fiscal-year.json` (`periodReopen.sendNote`); test: `pages/period-reopen.test.tsx` (dòng 300) |
| 24 | Tên đề nghị "Tạo nguồn tiền" thành "Thêm nguồn tiền" ở hộp gửi, màn hình Xác nhận của Tổng giám đốc và các tin | H101, H102 | backend `approvals/approvals.service.ts` (`KIND_LABELS`, comment dòng 155), `approvals.service.spec.ts` (test mới cho `ApprovalsService.describe`), `notifications/cash-notice-templates.spec.ts` (hằng `REQUEST` và bốn câu), `notification-kinds.ts` (comment dòng 495); frontend `vi`, `en/approval.json` (`kind.CASH_SOURCE_CREATE`), `pages/cash-sources-page.test.tsx` (dòng 583), comment ở `features/approval/use-send-summary.ts`, `components/approval-send-dialog.tsx` |
| 25 | Câu Sửa 1a, 1c: "Hãy tạo nguồn tiền mới" thành "Hãy thêm nguồn tiền mới" | R92, R93 | `vi`, `en/cash-source.json` (`error.CASH_SOURCE_FIELD_LOCKED`, `error.CASH_SOURCE_CODE_LOCKED`); test mới `features/cash-source/cash-source-error-text.test.ts` |
| 26 | Chạy lint, prettier, type-check, test ở backend; lint, prettier, type-check, `test:ci`, `i18n:check` ở frontend | — | — |
| 27 | Mục 8 (thêm khi đang /work): dòng ghi chú hộp gửi khi đổi tham số kiểm soát (Bảng 3.3 dòng 7); chạy lại việc 26 phần frontend | US-04 H62 | `vi`, `en/accounting-policy.json` (`setting.sendNote`); test: `accounting-policies-page.test.tsx` (H22 thêm khẳng định) |
| 28 | Mục 9 (thêm khi đang /work): dòng ghi chú hộp gửi khi đổi người giữ quỹ, ngừng dùng, dùng lại nguồn tiền (Bảng 3.3 dòng 2, 3, 4), sửa ngày phát hành hoặc thay tệp báo cáo tài chính năm (dòng 6), qua prop `note` có sẵn của hộp gửi; chạy lại việc 26 phần frontend | H103, H104, H105; US-05 H41 | `cash-source-request-send.tsx`, `vi`, `en/cash-source.json` (`send.note.<loại đề nghị>`); `fiscal-year-approval-send.tsx`, `vi`, `en/fiscal-year.json` (`issueDate.sendNote`); test: `cash-sources-page.test.tsx`, `fiscal-year-edit.test.tsx` |

Quyết định của TASK-1247:
- Hộp hỏi ngừng dùng và xóa loại tiền giữ hai khóa (`…Question` ở tiêu đề hộp, `…Consequence` ngay dưới): ghép lại đúng nguyên văn đặc tả dòng 2505, 2507, không gộp khóa.
- Bản tiếng Anh chỉ sửa chỗ nghĩa đổi: câu 2c thành "VND is the base currency and cannot be deactivated. Keep this currency"; hai câu thiếu lý do thành "No Reason entered. Enter a Reason" (như `approval.json`); câu 2c của nhóm thành "managed by Finny"; dòng ghi chú mở lại kỳ thành "Name the error to correct and why…"; tên đề nghị thành "Add cash source"; câu Sửa 1a, 1c thành "Add a new cash source…". "This cannot be undone" và "The currency can no longer be chosen on new documents" đã đúng nghĩa, giữ nguyên.
- Tên đề nghị không lưu trong `approval_requests` (bảng chỉ giữ loại và mã bản ghi), nên màn hình và tin nhắc lại của đề nghị cũ tự có chữ mới. Tin đã ghi vào `notification_outbox` trước lần đổi mang sẵn cụm "Tạo nguồn tiền …" trong `payload.request`: tin đã gửi và tin còn chờ gửi giữ chữ cũ, không migration.
- Backend không có câu tiếng Việt nào của chín mục ngoài `KIND_LABELS`: message mặc định của các mã lỗi là tiếng Anh, frontend hiện chữ theo mã.
- TC cũ trích nguyên văn chữ cũ chuyển BYPASS và có case mới thay (US-03 R43b; US-04 R41, R42). TC cũ ghi câu bằng mã nhánh giữ nguyên, `/release` chạy lại theo đặc tả fb1f16c: US-03 H04, H05, R07, H26, R40, H11, H30, H32, H40, H41, H50; US-02 H11; US-04 H06, R23; US-05 H19; US-06 R44, R46.
- E2E backend không bắt buộc: không đụng auth, users, schema, migration.

## TASK-1247, phần 2: phần còn lại của issue #48 theo đặc tả 4ff10ef (24/12/2026)

Kế hoạch chung cho US-01, US-03, US-04, US-05, US-06, US-08 (TC của story khác ghi kèm mã story). Đặc tả đối chiếu: finny-tai-lieu-ba `docs/r0-fin-02.md` bản 4ff10ef (23/12/2026), `docs/r0-fin-21.md` mục 4.9 bản 69a453d, `docs/r0-fin-01.md` mục 6, 7. Chữ lấy nguyên văn đặc tả. Không migration, không đổi bảng, không sửa code FIN-13 (chỉ đọc bảng và gọi hàm có sẵn). Việc 29, 30, 31, 33, 34 đổi hành vi ghi hoặc bảo mật nên bắt buộc có test e2e. Mỗi việc viết hoặc sửa test trước, thấy test đỏ rồi mới sửa code. Đường dẫn backend tính từ `finny_be/src/modules/`, test e2e ở `finny_be/test/`, frontend từ `finny_fe/src/`, locale ở `finny_fe/src/i18n/locales/` (`vi`, `en`).

| # | Việc | TC | Test viết trước | File sửa |
| - | ---- | -- | --------------- | -------- |
| 29 | Khóa lại kỳ (QT-22 e, issue #54): chỉ coi là "sổ đã thay đổi" khi mã khác lần khóa trước và có bút toán của chính kỳ được thêm, sửa, hủy giữa hai lần khóa. Khi đó gửi tin dòng 2 kèm danh sách; mã khác chỉ vì kỳ liền trước đổi thì gửi tin dòng 1 kèm mã mới. Nhãn lịch sử tính khi đọc theo cùng điều kiện, gọi `findChangedEntries` có sẵn của FIN-13 | US-05 H42, H43, H46, E42 đến E44; chạy lại H04, H16, H17, H18, H24, E19 | unit: `period-locks/period-lock.rules.spec.ts` (hàm mới `composeLedgerChange`: mã bằng; mã khác và danh sách rỗng; mã khác và có bút toán; bút toán chưa có số không tính), `period-lock.service.spec.ts` (tin mang `change: null` khi danh sách rỗng), `period-history.service.spec.ts` (nhãn theo từng cặp khóa liền nhau; đếm số lần gọi `findChangedEntries`). e2e: `period-locks.e2e-spec.ts` (kịch bản issue #54: khóa hai kỳ liền nhau, mở lại cả hai, sửa một bút toán của kỳ trước, khóa lại cả hai; rồi khóa lần ba sau khi thêm bút toán) | `period-locks/period-lock.rules.ts`, `period-lock.service.ts`, `period-history.service.ts` |
| 30 | Xác nhận ngừng dùng nguồn tiền (4.16 Xác nhận 2d, QT-59 n): trong cùng giao dịch, đề nghị Đổi người giữ quỹ đang chờ của nguồn tiền đó chuyển Hết hiệu lực bằng `ApprovalsService.expirePending` (đã có), ghi dòng nhật ký của đề nghị, ghi tin Bảng 3.1 dòng 28 cho người đề nghị đổi; người giữ quỹ giữ nguyên. Xác nhận đổi người giữ quỹ trước thì đề nghị ngừng dùng vẫn chờ (đã đúng, chỉ thêm test) | H107, H108, E96 đến E99, R94 đến R96; chạy lại H22, H24, H42, H43, R44b, R53; E24 chuyển BYPASS | unit: `cash-sources/cash-source-approvals.service.spec.ts` (file mới: có đề nghị đổi đang chờ thì hết hiệu lực, một dòng nhật ký, một tin; không có thì không ghi gì), `notifications/cash-notice-templates.spec.ts` (câu dòng 28 đúng từng chữ). e2e: `cash-sources.e2e-spec.ts` (ngừng dùng trước; đổi trước; hai lệnh xác nhận cùng lúc; xác nhận ngừng dùng cùng lúc rút đề nghị đổi; lệnh gửi thẳng lên đề nghị Hết hiệu lực; từ chối ngừng dùng thì đề nghị đổi vẫn chờ), sửa test "H22 R44 E24" theo luồng mới | `cash-sources/cash-source-approvals.service.ts`, `notifications/notification-kinds.ts` (loại tin `CASH_SOURCE_CUSTODIAN_CHANGE_EXPIRED`), `notifications/cash-notice-templates.ts` |
| 31 | Đổi mức kiểm soát lập tay phải nhập lại mật khẩu (mục 2.3 dòng 13, FIN-01 QT-03b). Backend: lệnh sửa tài khoản có mức khác mức đang lưu thì kiểm mức so với cấp trên (3b), rồi quyền Đổi chính sách (3c), rồi mật khẩu, đúng thứ tự sơ đồ Sửa tài khoản của 4.2, tất cả trước khi ghi; trong giao dịch kiểm lại, mức thật sự đổi mà chưa qua mật khẩu thì từ chối. Gửi lại đúng mức đang lưu thì không hỏi. Frontend: hộp mật khẩu mở sau hộp "Nâng và lưu" (nếu có), ghi "Đổi mức kiểm soát lập tay cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn"; lần bỏ khóa ghi sổ ghi "Bỏ khóa ghi sổ cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn" | US-01 H28, H29, E18 đến E21, R28 đến R31; US-04 H65; chạy lại US-01 H10, R15, R16 | unit: `accounts/account-writes.service.spec.ts` (file mới: thứ tự 3b, 3c, mật khẩu; không đổi mức thì không gọi kiểm mật khẩu; mức đổi trong giao dịch mà chưa qua mật khẩu thì từ chối). e2e bắt buộc: `accounts.e2e-spec.ts` (thiếu mật khẩu; sai mật khẩu, bộ đếm lần sai tăng; đúng mật khẩu; gửi lại mức cũ không hỏi; không có quyền thì câu 3c và không tính lần sai; tài khoản con nâng theo trong một lần hỏi; hai lệnh cùng lúc). component: `pages/accounts-page.test.tsx` (hộp mật khẩu với hai câu; H10, H18 thêm bước nhập mật khẩu; bấm "Đóng" thì không lưu) | `accounts/account-writes.service.ts`, `accounts/accounts.controller.ts` (mô tả header), `features/account/use-account-edit-save.ts`, `components/account-form-dialog.tsx`, `vi`, `en/account.json` (`password.unlock`, `password.controlLevel`) |
| 32 | Tin bỏ Khóa ghi sổ (Bảng 3.1 dòng 10) không ghi số văn bản quy chế: "…, căn cứ một quy chế hạch toán kế toán của {pháp nhân}. Mở Finny để xem quy chế. Hãy xem lại nếu việc này không theo chỉ đạo" (issue #30, BA chọn B) | US-04 H65; H53 chuyển BYPASS | unit: `notifications/policy-notice-templates.spec.ts` (một câu cho mọi số văn bản, kể cả số đúng mẫu cũ; tin đã ghi trước lần đổi còn `regulationNo` vẫn ra câu mới) | `notifications/policy-notice-templates.ts` (bỏ nhánh ghi số và `quoteRegulationNo`), `accounts/account-control-notices.service.ts` (thôi gửi số văn bản vào tin) |
| 33 | Thứ tự xét ở 4.2: ngừng dùng tài khoản gắn cả nguồn tiền Đang dùng lẫn nguồn tiền chờ thì hiện câu Đang dùng trước (1c); xóa tài khoản đã dùng ở bút toán hoặc danh mục khác thì hiện câu 3a trước câu 3b | R102, R103, E101; chạy lại R80, R81, R51d | unit: `accounts/account-cash-use.rules.spec.ts` (ca lẫn hai loại nguồn tiền; chỉ đếm số lượng khi người xem không có quyền Xem), rule mới `accounts/account-other-use.rules.ts` kèm `.spec.ts` (đã dùng ở nơi khác thì 3a; test so danh sách quan hệ của `Account` với model Prisma để không sót quan hệ mới). e2e bắt buộc: `accounts.e2e-spec.ts` (1c lẫn hai loại; 3a trước 3b; xóa cùng lúc từ chối đề nghị thêm nguồn tiền) | `accounts/account-cash-use.rules.ts`, `accounts/account-other-use.rules.ts` (mới), `accounts/account-status.service.ts` |
| 34 | Loại tiền "đã được dùng" (4.13 2k, 2d, QT-02 a) tính mọi nơi trỏ tới loại tiền: nguồn tiền, bút toán, số dư, quy tắc chuyển sang MISA. Một giá trị `isUsed` cho ô bị khóa ở biểu mẫu, câu 2k và câu 2d | R105, R106; chạy lại H03, H05, R09, R10 | unit: `currencies/currencies.service.spec.ts` (file mới: `isUsed` đúng khi từng quan hệ có dòng); `currency.rules.spec.ts` không đổi. e2e bắt buộc: `currencies.e2e-spec.ts` (loại tiền chỉ có bút toán: không đổi số chữ số thập phân, không xóa; chưa dùng ở đâu: đổi và xóa được) | `currencies/currencies.service.ts` (`CURRENCY_SELECT._count` đủ các quan hệ của `Currency`) |
| 35 | Câu trùng mã theo MSG-CHUNG-24 ở tài khoản, quy chế, loại tiền, nguồn tiền: backend gửi mã (và tên pháp nhân với quy chế, nguồn tiền) trong `mentions`; frontend ghép câu | US-01 R27; R99, R100; US-04 R67; chạy lại US-01 R07, R08, R09, E09; R01, R20, E05, E44; US-04 R01 | unit backend: `accounts/account-errors.spec.ts`, `cash-sources/cash-source.rules.spec.ts` (`composeCodeTakenError` có mã và tên pháp nhân), test của `regulation-writes`, `currencies` cho `mentions`. unit frontend: `features/account/account-error-text.test.ts`, `features/cash-source/cash-source-error-text.test.ts`, `features/accounting-policy/policy-error-text.test.ts`. component: `pages/accounts-page.test.tsx` (dòng 273), `currencies-page.test.tsx` (146), `cash-sources-page.test.tsx` (512), `accounting-policies-page.test.tsx` | `packages/shared/src/api-error.ts` (ghi `mentions` của bốn mã), `accounts/account-errors.ts`, `account-writes.service.ts`, `accounting-regulations/regulation-writes.service.ts`, `currencies/currencies.service.ts`, `cash-sources/cash-source.rules.ts`, `cash-source-writes.service.ts`; `features/account/account-error-text.ts`, `features/currency/currency-error-text.ts`, `features/cash-source/cash-source-error-text.ts`, `features/accounting-policy/policy-error-text.ts`; `vi`, `en` của bốn file locale |
| 36 | 4.7: (a) quy chế là căn cứ bỏ khóa của nhiều tài khoản thì câu nêu tài khoản số nhỏ nhất và "và N tài khoản khác"; (b) người không có quyền Đổi chính sách không thấy câu "Bấm Áp dụng cho năm để dùng"; (c) ô giá trị kiểu chữ dừng ở 500 ký tự, dán quá dài thì cắt và báo MSG-CHUNG-20, lệnh gửi thẳng quá dài trả câu MSG-CHUNG-21 | US-04 R68, E54, H64, E55, R69; chạy lại R09, H10, H11, R28 | unit backend: `accounting-regulations/regulation.rules.spec.ts` (một, hai, ba tài khoản), `accounting-policies/policy.rules.spec.ts` (500 và 501 ký tự). unit frontend: `features/accounting-policy/policy-error-text.test.ts`. component: `pages/accounting-policies-page.test.tsx` (ô báo theo quyền; dán 600 ký tự) | `accounting-regulations/regulation.rules.ts`; `accounting-policies/policy.rules.ts`, `dto/policy.dto.ts`, `packages/shared/src/api-error.ts` (mã `POLICY_VALUE_TOO_LONG`); `features/accounting-policy/components/policy-year-section.tsx`, `policy-choice-dialog.tsx` (`LimitedInput` của `@mindra-ui`), `policy-error-text.ts`; `vi`, `en/accounting-policy.json` |
| 37 | 4.16 Dùng lại 3b: tài khoản kế toán đã Ngừng dùng hoặc không còn được hạch toán thì chặn ngay lúc bấm, không mở hộp gửi; loại tiền cũng Ngừng dùng thì chỉ hiện câu 3a. Backend vẫn kiểm lại lúc gửi | E102, E103, R104; chạy lại R51e, R51f, H25 | unit backend: test của `toCashSourceView` (`isAccountUsable`). unit frontend: `features/cash-source/cash-source-view.test.ts` (hàm chọn câu chặn). component: `pages/cash-sources-page.test.tsx` (không mở hộp gửi). e2e: `cash-sources.e2e-spec.ts` (danh sách trả `isAccountUsable`; lệnh gửi thẳng vẫn bị chặn) | `packages/shared/src/cash-source.ts` (`ICashSource.isAccountUsable`), `cash-sources/cash-source.view.ts`, `cash-source-reads.service.ts`, `features/cash-source/schemas.ts`, `use-cash-source-actions.ts` |
| 38 | 4.9 ngoại lệ 2a và Dùng lại 3a: hạng mục có Được trừ là Không mà thiếu lý do thì câu ghi "Còn thiếu lý do không được trừ"; khối Điều kiện kích hoạt ở trang chi tiết vẫn đánh đúng dòng | US-06 R61, R62, R63, E30; chạy lại R24, R27, R39 | unit backend: `expense-items/expense-item.rules.spec.ts` (`findMissing` với hạng mục không được trừ). unit frontend: `features/expense-item/expense-item-error-text.test.ts`. component: `pages/expense-item-detail-page.test.tsx`, `pages/expense-items-page.test.tsx` | `packages/shared/src/expense-item.ts` (`EExpenseItemMissing.NonDeductibleReason`), `expense-items/expense-item.rules.ts`, `features/expense-item/components/expense-item-detail-panels.tsx`, `vi`, `en/expense-item.json` (`missing.NON_DEDUCTIBLE_REASON`) |
| 39 | Cây tài khoản: ô Trạng thái thêm lựa chọn "Tất cả" (mặc định vẫn "Đang dùng"); sau Ngừng dùng, Dùng lại mà dòng không còn khớp ô Trạng thái thì ô chuyển sang trạng thái mới và dòng được chọn sẵn (QT-93 a, j) | US-01 H24, H25, H26, E15, E16, E17, R26; chạy lại H01, H04, H05, H11, H12, H13 | unit backend: `accounts/account.rules.spec.ts` (`status: ALL`; bỏ trống vẫn chỉ Đang dùng). unit frontend: `features/account/search-params.test.ts`, `account-view.test.ts`. component: `pages/accounts-page.test.tsx` (viết lại hai test "H11…leaves the Đang dùng tree", "H12…leaves the Ngừng dùng tree"; test ba lựa chọn của ô). e2e: `accounts.e2e-spec.ts` (`status=ALL`; `status=XYZ` trả 400) | `packages/shared/src/account.ts` (`IAccountListFilter.status` dùng `ECatalogStatusFilter` đã có), `accounts/dto/account-query.dto.ts`, `accounts/account.rules.ts`, `features/account/search-params.ts`, `hooks.ts` (`selectMoved` như `features/voucher-type/hooks.ts`), `components/account-filters.tsx`, `components/account-row-actions.tsx` |
| 40 | Đánh số chứng từ: sau Thiết lập, Xóa, Đổi từ ngày mà dòng không còn khớp ô lọc trạng thái quy tắc thì ô chuyển sang trạng thái mới của dòng, dòng được chọn sẵn (QT-93 a) | US-08 H40, H41, E32, E33; chạy lại H21, H30, H34, E23 | unit backend: `numbering-rules/numbering-rule.rules.spec.ts` (giữ test của `matchesRowFilter`, `pickRuleInForce`, đổi nơi import). component: `pages/numbering-rules-page.test.tsx` (gợi ý sang tự chọn; tự chọn về gợi ý; Tất cả giữ; Đã khóa giữ) | `packages/shared/src/numbering-rule.ts` (nhận `pickRuleInForce`, `matchesRowFilter` chuyển từ backend sang), `numbering-rules/numbering-rule.rules.ts`, `numbering-reads.service.ts`, `features/numbering-rule/use-numbering-actions.ts`, `components/numbering-rule-screen.tsx` |
| 41 | Hộp hỏi ngừng dùng và xóa tài khoản đúng chữ QT-93 d; nhãn dòng lịch sử "Thêm tài khoản" | US-01 H21, H22, H23; chạy lại H11, H13, R17 | component: `pages/accounts-page.test.tsx` (H11, H13 thêm khẳng định chữ của hộp). unit: `features/account/account-view.test.ts` (`describeHistoryEntry` với dòng thêm) | `vi`, `en/account.json` (`dialog.deactivateBody`, `dialog.deleteBody`, `history.created`) |
| 42 | Nguồn tiền Ngừng dùng đang chờ xác nhận dùng lại có nhãn "Chờ xác nhận dùng lại" (QT-59 e) | H106; chạy lại H25, H35 | unit: `features/cash-source/cash-source-view.test.ts` (`getCashSourceLabels`). component: `pages/cash-sources-page.test.tsx` | `features/cash-source/cash-source-view.ts`, `vi`, `en/cash-source.json` (`label.pendingReactivate`) |
| 43 | Câu lọc không ra dòng ở quy chế và nguồn tiền theo câu chung QT-93 j | US-04 E53; E100; chạy lại H14, US-04 H07 | component: `pages/cash-sources-page.test.tsx` (dòng 273), `pages/accounting-policies-page.test.tsx` (test mới) | `vi`, `en/cash-source.json` (`empty.filtered`), `vi`, `en/accounting-policy.json` (`regulation.emptyFiltered`) |
| 44 | Câu 3f trong hộp khóa kỳ và nhãn liên kết đi kèm; câu 3o của nguồn tiền theo MSG-CHUNG-54. Câu Dùng lại 3b (`CASH_SOURCE_REACTIVATE_ACCOUNT_UNUSABLE`) và câu Xác nhận 6a (`APPROVAL_ACCOUNT_UNUSABLE`) là khóa riêng, giữ nguyên | US-05 H45; R101; chạy lại US-05 R04, R05, E36, E38; R38 chuyển BYPASS | component: `pages/period-lock.test.tsx` (dòng 233, 236). unit: `features/cash-source/cash-source-error-text.test.ts` (3o; hai câu kia không đổi) | `vi`, `en/fiscal-year.json` (`periodLock.unmetText.CHIEF_ACCOUNTANT_NAMED`, `periodLock.openCompany`), `vi`, `en/cash-source.json` (`error.CASH_SOURCE_ACCOUNT_UNUSABLE`) |
| 45 | "Công ty" thành "Pháp nhân" trên màn FIN-02 (frontend), các khóa ở bảng dưới | US-01 H27, E16, R25; H109, R97, R98; US-04 H63, R66; chạy lại H11, H32, E14, R54, R65, US-01 R12; US-01 H20 và R76 chuyển BYPASS | sửa chữ trong test trước: `features/account/account-error-text.test.ts` (dòng 107, thêm test cho `ACCOUNT_UNLOCK_REGULATION_INVALID`), `account-view.test.ts` (216, 222), `account-export-workbook.test.ts` (25), `features/fiscal-year/fiscal-year-error-text.test.ts` (210), `features/default-account/default-account-error-text.test.ts` (79), `pages/accounts-page.test.tsx` (416), `pages/cash-sources-page.test.tsx` (367, 588, 671 và test của câu đổi pháp nhân), `pages/ceo-approvals-page.test.tsx` (73, 258), `pages/accounting-policies-page.test.tsx` (nhãn ô của biểu mẫu quy chế) | `vi/account.json`, `vi/accounting-policy.json`, `vi/approval.json`, `vi/cash-source.json`; bản `en` chỉ sửa `approval.json` (`error.APPROVAL_COMPANY_INACTIVE`); comment ở `features/account/account-view.ts` dòng 172 |
| 46 | "công ty" thành "pháp nhân" ở hai mẫu email: tin đổi mức kiểm soát lập tay có tài khoản con của pháp nhân khác (Bảng 3.1 dòng 9), tin kỳ quá hạn khóa với điều kiện chưa khai báo kế toán trưởng (dòng 5) | US-01 H27; US-05 H44; chạy lại US-05 H31 | unit: `notifications/notification-templates.spec.ts` (dòng 436), `notifications/period-notice-templates.spec.ts` (dòng 123) | `notifications/notification-templates.ts` (dòng 243), `notifications/period-notice-templates.ts` (dòng 30) |
| 47 | Mất kết nối lúc tải màn hình, danh sách (MSG-CHUNG-35): component chung `ErrorState` hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" và nút "Tải lại" khi lỗi là mất kết nối; lỗi khác giữ "Đã có lỗi xảy ra", "Thử lại". Nút vẫn gọi `onRetry` có sẵn (đọc lại đúng thứ vừa lỗi) | US-01 R32 đến R36 | unit: `components/common/error-state.test.tsx` (có sẵn, thêm: truy vấn đang lỗi vì `NetworkError` hoặc `UPSTREAM_UNAVAILABLE`: câu và nút mới; lỗi 500: như cũ; nhận `error` qua prop thì theo prop). component: `pages/accounts-page.test.tsx` (MSW cắt kết nối; trả 500), một test mỗi phân hệ ở `pages/user-pages.test.tsx`, `partners-page.test.tsx`, `journal-page.test.tsx`, và `pages/route-error.test.tsx` | `components/common/error-state.tsx`, hook mới `components/common/use-connection-lost.ts`, `pages/route-error.tsx` (truyền `error`), `vi`, `en/common.json` (`error.connectionLost`, `error.reload`) |
| 48 | Mất kết nối lúc tải tệp lên ở bốn ô tệp FIN-02 và ô Tệp căn cứ của hộp gửi chung: dưới ô hiện câu MSG-CHUNG-35 và nút "Tải lại"; bấm thì ô tệp về trống và mở lại hộp chọn tệp, không tự gửi lại tệp | R107, R108; US-04 R70; US-05 R40 | unit: `features/stored-file/api.test.ts` (mất kết nối lúc tải thành lỗi nhận ra được), `upload-rules.test.ts` (`getUploadRefusal` có loại `connectionLost`). component: test của từng biểu mẫu (`cash-sources-page.test.tsx`, `accounting-policies-page.test.tsx`, `fiscal-year-edit.test.tsx`, `fiscal-year-open.test.tsx`) và của hộp gửi: câu, nút, bấm thì ô trống và không có request tải thứ hai | `features/stored-file/api.ts`, `upload-rules.ts`, component mới `features/stored-file/components/upload-reload.tsx`; `features/fiscal-year/components/fiscal-year-file-field.tsx`, `features/accounting-policy/components/regulation-file-field.tsx`, `features/cash-source/components/cash-source-file-field.tsx`, `features/approval/components/approval-send-dialog.tsx` và biểu mẫu chứa chúng |
| 49 | Hộp nhập lại mật khẩu dùng chung (`ConfirmPasswordDialog`): nút "Hủy" thành "Đóng" (en "Close") bằng khóa mới `auth.confirmPassword.close`; khóa `auth.confirmPassword.cancel` còn `PasswordActionDialog` của FIN-01 dùng, giữ "Hủy" | E104, R109; chạy lại R57, US-05 H38, R39 | unit: `features/auth/components/confirm-password-dialog.test.tsx` (dòng 114 tìm nút "Đóng") | `features/auth/components/confirm-password-dialog.tsx`, `vi`, `en/common.json` |
| 50 | Ghi câu trả lời issue #76 vào story (dòng ghi chú nằm dưới ô Tệp căn cứ, ngay trên hai nút; app đã đúng) | — | — | Đã ghi ở US-03, US-04, US-05; không sửa code |
| 52 | Xác nhận 6a khi nhiều điều không đạt (issue #82, FIN-21 4.9 6a, 4.16 Xác nhận 6a): hiện một câu, dừng ở điều đầu tiên: người đề nghị không còn hoạt động; người đề nghị đang bị khóa tạm (câu mới, có vế "hoặc chờ người đề nghị xử lý"); người giữ quỹ; tài khoản kế toán; loại tiền; cuối cùng là người đề nghị không còn quyền. Đề nghị vẫn Chờ xác nhận, không ghi gì | E105, R110 đến R113; chạy lại R51, R51b, R51c, R96, US-04 R47, US-05 R21; R110 thay E46 | unit: `approvals/approvals.service.spec.ts` (thứ tự từng cặp). e2e bắt buộc: `cash-sources.e2e-spec.ts` (khóa tạm; hết hạn khóa; khóa dài hạn cùng tài khoản ngừng dùng; hết quyền cùng tài khoản ngừng dùng; người giữ quỹ trước). component: `pages/ceo-approvals-page.test.tsx` | `approvals/approvals.service.ts` (`assertRequesterActive` trước `recheck`, `assertRequesterStillMay` sau), `approval-errors.ts`, `auth/login-attempts.service.ts` (`findLocks` nhận giao dịch), `packages/shared/src/api-error.ts` (`APPROVAL_REQUESTER_TEMPORARILY_LOCKED`), `features/approval/approval-error-text.ts`, `vi`, `en/approval.json` |
| 51 | `pnpm --filter @finny/shared build`; backend: lint, prettier, type-check, test, rồi `docker compose -f docker-compose.test.yml up -d --wait` và `pnpm --filter finny-be test:e2e`; frontend: lint, prettier, type-check, `test:ci`, `i18n:check` | — | — | — |

Chữ của việc 45 (khóa trong `vi`; số là dòng của `r0-fin-02.md` trừ khi ghi khác):

| Khóa | Chữ mới | Đặc tả |
| --- | --- | --- |
| `account:dialog.raiseOthers_one`, `_other` | "{{count}} tài khoản của pháp nhân khác" | 668 |
| `account:export.company` | "Pháp nhân" | 487 |
| `account:error.companyInactive` (dùng chung cho mười màn FIN-02) | "{{company}} đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" | 505, MSG-CHUNG-08 |
| `account:error.ACCOUNT_UNLOCK_REGULATION_INVALID` | "Quy chế này không làm căn cứ được cho tài khoản. Hãy chọn quy chế của pháp nhân sở hữu tài khoản, của Hoàn Long với tài khoản dùng chung" | Đặc tả không có nguyên văn (QT-11 c), chỉ đổi từ |
| `accountingPolicy:regulation.field.company` | "Pháp nhân" | Bảng 4.7a dòng 1 |
| `approval:detail.company`, `filter.company`, `column.company` | "Pháp nhân" | FIN-21 4.9 bước 4 |
| `approval:error.APPROVAL_NO_DECIDER` | "Không có Tổng giám đốc nào khác để xác nhận thay đổi này. Hãy ký văn bản để đội phát triển gán Tổng giám đốc cho pháp nhân" | FIN-21 4.9 1c |
| `approval:error.APPROVAL_COMPANY_INACTIVE` | "{{company}} đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" (đổi cả câu) | FIN-21 4.9 6e, MSG-CHUNG-08 |
| `cashSource:field.company` | "Pháp nhân" | Bảng 4.16 dòng 1 |
| `cashSource:warning.ACCOUNT_NUMBER_ELSEWHERE` | "Số tài khoản này đang dùng ở nguồn tiền của một pháp nhân khác. Hãy kiểm tra lại" | 2939 |
| `cashSource:error.workingCompanyChanged` | "Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu" | 261 |

Chữ mới của các việc khác:

| Việc | Chữ mới | Đặc tả |
| --- | --- | --- |
| 30 | Tin: "Đề nghị đổi người giữ quỹ TM-HL của Hoàn Long đã hết hiệu lực vì quỹ vừa được ngừng dùng lúc 10:00 15/02/2027. Quỹ giữ nguyên người giữ quỹ cũ" | Bảng 3.1 dòng 28 |
| 31 | "Đổi mức kiểm soát lập tay cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn"; "Bỏ khóa ghi sổ cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn" | 265 (mục 2.3 dòng 13) |
| 32 | Tin: "Kế toán trưởng vừa bỏ Khóa ghi sổ của tài khoản dùng chung 136 lúc 14:00 20/01/2027, căn cứ một quy chế hạch toán kế toán của Hoàn Long. Mở Finny để xem quy chế. Hãy xem lại nếu việc này không theo chỉ đạo" | Bảng 3.1 dòng 10 |
| 35 | "Số hiệu tài khoản 11211 đã có. Hãy nhập số hiệu tài khoản khác"; "Số văn bản 01/2027/QC-HL đã có ở Hoàn Long. Hãy nhập số văn bản khác"; "Mã loại tiền USD đã có. Hãy nhập mã loại tiền khác"; "Mã nguồn tiền TCB-USD đã có ở Mindra. Hãy nhập mã nguồn tiền khác" | 648, 1731, 2586, 2929 (MSG-CHUNG-24) |
| 36 | "Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 2 tài khoản khác nên không xóa được. Hãy giữ quy chế này"; người không có quyền Đổi chính sách: "Năm 2027 chưa áp dụng lựa chọn chính sách. Đang hiện giá trị đề xuất"; "Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại"; gửi thẳng: "Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự. Hãy rút gọn" | 1732, 1708, 1809, MSG-CHUNG-20, 21 |
| 38 | "Còn thiếu lý do không được trừ" | 2064 |
| 41 | "Ngừng dùng tài khoản 64171? Tài khoản sẽ không chọn được trên chứng từ mới"; "Xóa tài khoản 64171? Việc này không hoàn tác được"; nhãn lịch sử "Thêm tài khoản" | 371 (QT-93 d) |
| 42 | Nhãn "Chờ xác nhận dùng lại" | QT-59 e |
| 43 | "Không tìm thấy quy chế phù hợp. Hãy đổi từ khóa hoặc bộ lọc"; "Không tìm thấy nguồn tiền phù hợp. Hãy đổi từ khóa hoặc bộ lọc" | QT-93 j |
| 44 | "{{company}} chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi khóa kỳ"; nhãn liên kết "Mở Khai báo pháp nhân"; "Tài khoản 1121 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng" | 1153, 2943 (MSG-CHUNG-54) |
| 47, 48 | "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại", nút "Tải lại" | FIN-01 mục 6 dòng 17, MSG-CHUNG-35 |
| 49 | Nút "Đóng" | 265; FIN-01 mục 6 dòng 19 d |

Quyết định của TASK-1247, phần 2:
- Việc 29 không lưu cờ ở `period_lock_events` (không migration): nhãn tính lại mỗi lần mở Lịch sử. Hàm `composeLedgerChange` ở `period-lock.rules.ts` dùng chung cho tin lúc khóa và nhãn lúc đọc, nên hai nơi không lệch nhau. Chỉ đếm bút toán đã có số, như danh sách trong tin. Mã khác mà danh sách rỗng thì chỉ coi là do kỳ liền trước khi mã của kỳ liền trước thật sự khác lúc khóa lần trước (đọc từ `period_lock_events` của kỳ đó); không thì vẫn gửi tin dòng 2 không kèm danh sách và có nhãn, vì sổ bị sửa ngoài Finny (H46). Đối chiếu QT-22 e bản 16346ba. Thời điểm khóa lấy sau khi đã giữ được dòng kỳ và xét xong điều kiện, nên bút toán mà lệnh khóa phải chờ luôn nằm trước thời điểm đó (E44).
- Việc 29 chỉ gọi `LedgerPeriodLockService.findChangedEntries` (FIN-13, `journal/period-lock.service.ts`); `PeriodHistoryService` đã có sẵn service này. Hàm đọc theo cửa sổ `{ periodId, from, to }` từ lịch sử sửa của bút toán, nên gọi lại sau này với cửa sổ của một cặp khóa cũ vẫn ra đúng kết quả lúc khóa (bút toán chuyển ra khỏi kỳ sau đó vẫn được tìm qua `previousPeriodId`). Không phải sửa code FIN-13.
- Số truy vấn của Lịch sử: mỗi dòng Khóa kỳ có dòng Khóa kỳ liền trước và mã khác nhau thì một lần gọi `findChangedEntries`; dòng Mở lại, dòng khóa đầu tiên và cặp có mã bằng nhau không gọi. Kỳ có L lần khóa tốn nhiều nhất L - 1 lần gọi, chạy lần lượt (không `Promise.all`, để một lần mở Lịch sử không chiếm hết pool kết nối). Không gộp thành một truy vấn vì muốn vậy phải viết lại truy vấn của FIN-13.
- Dòng lịch sử đã ghi trước lần đổi này cũng theo điều kiện mới khi đọc: dòng có mã khác chỉ vì kỳ liền trước sẽ mất nhãn. Tin đã gửi giữ chữ cũ.
- Việc 30: hai đề nghị cùng chờ chỉ có khi gửi Ngừng dùng trước rồi mới gửi Đổi người giữ quỹ, vì nguồn tiền đang chờ đổi người giữ quỹ khóa mọi việc (user chốt 18/12/2026). Case dựng dữ liệu theo thứ tự đó.
- Việc 30: thời điểm trong tin dòng 28 là thời điểm Tổng giám đốc xác nhận ngừng dùng (`decidedAt` của đề nghị ngừng dùng, đọc trong cùng giao dịch), trùng với tin kết quả dòng 17. Tin dùng chữ "quỹ" cho mọi loại nguồn như các tin dòng 20, 21 đang làm. Loại tin là cột chữ của `notification_outbox`, thêm loại mới không cần migration. `expirePending` là một `updateMany` có điều kiện trong `prisma.serializable`: đề nghị đã được quyết hoặc đã rút ngay trước đó thì giữ nguyên và không có tin.
- Việc 31, các đường đổi được mức kiểm soát lập tay: (1) `PATCH /accounts/:id` với mức khác mức đang lưu, kể cả nới lỏng: hỏi mật khẩu; (2) tài khoản con, cháu nâng theo (QT-81 c) nằm trong chính lệnh đó, một lần hỏi cho cả lần lưu; (3) `POST /accounts` thêm tài khoản con với mức chặt hơn cấp trên: không hỏi, vì mục 2.3 dòng 13 chỉ nêu "đổi mức kiểm soát lập tay" và luồng thêm đặt mức lần đầu, không có tin dòng 9; (4) nạp sẵn bằng migration: không phải việc của người dùng. Không có API nào khác ghi cột này (FIN-13 chỉ đọc).
- Việc 31: mật khẩu kiểm ngoài giao dịch (nó ghi bộ đếm lần sai và giao dịch có thể chạy lại), sau khi đã đọc tài khoản để biết mức có đổi không. Vì vậy trong giao dịch kiểm lại: mức thật sự đổi mà lệnh chưa qua mật khẩu (người khác vừa đổi mức giữa chừng) thì từ chối bằng mã đòi nhập lại mật khẩu, không ghi. 3b rồi 3c (quyền Đổi chính sách) xét trước mật khẩu, để người không có quyền không bị tính lần nhập sai.
- Việc 31: lần lưu vừa bỏ khóa ghi sổ vừa đổi mức giữ như hiện nay, hỏi một lần với câu của bỏ khóa ghi sổ (BA đã trả lời ở issue #81: giữ cách này; sai mật khẩu hoặc Đóng thì không lưu thay đổi nào, case US-01 H30, R37).
- Việc 32: tin đã nằm trong `notification_outbox` có `regulationNo` vẫn đọc được (schema giữ trường này là tùy chọn) nhưng câu không còn ghi số.
- Việc 33: xóa tài khoản đang gắn nguồn tiền chờ thì trước khi trả câu 3b, đếm trong cùng giao dịch các nơi khác trỏ tới tài khoản (mọi quan hệ của model `Account` trừ nguồn tiền đang chờ, gồm bảng FIN-13, chỉ đọc); có thì trả 3a. Một test so danh sách quan hệ với model Prisma để quan hệ thêm sau không bị sót. Khóa ngoại vẫn là chốt cuối như hiện nay.
- Việc 34: `isUsed` của loại tiền là một câu hỏi có hay không (`some` của Prisma, thành `EXISTS`, dừng ở dòng đầu tiên) trên từng quan hệ của model `Currency` (`cashSources`, `misaMappingRules`, `accountBalances`, `accountPartyBalances`, rồi `journalEntries`), không đếm dòng. Bút toán Nháp cũng tính, đúng QT-02 a và đúng khóa ngoại. Xóa đã được khóa ngoại chặn từ trước; việc này làm câu 2k và ô bị khóa đúng theo.
- Việc 29, giới hạn đã biết: kỳ N+1 có bút toán sửa rồi sửa lại y như cũ, cùng lúc kỳ N đổi thật, thì khóa lại N+1 vẫn báo "Sổ đã thay đổi" (báo thừa, không bỏ sót). Tách được hai nguyên nhân thì phải so nội dung bút toán trong code FIN-13.
- Việc 34, giới hạn đã biết của 2k: việc đổi Số chữ số thập phân kiểm "đã dùng" trong `prisma.serializable`, nhưng lệnh ghi bút toán của FIN-13 chạy ở mức READ COMMITTED. Hai lệnh cùng lúc (sửa số chữ số thập phân và ghi bút toán đầu tiên của loại tiền đó) có thể cùng qua. Khóa ngoại chỉ chặn việc xóa. Chặn hẳn phải để lệnh ghi của FIN-13 giữ dòng loại tiền, ngoài phạm vi đợt này; đã ghi backlog harness.
- Việc 35: `mentions` của tài khoản và loại tiền là `[mã]`; của quy chế và nguồn tiền là `[mã, tên pháp nhân]`. Tài khoản riêng trùng số hiệu cũng dùng câu không có "ở <pháp nhân>" như dòng 648. Mã nguồn tiền trùng một nguồn tiền đang chờ thêm vẫn trả câu 1a của FIN-21 như cũ. Nghiệp vụ mẫu thuộc TASK-1263.
- Việc 36: "số nhỏ nhất" lấy theo thứ tự số hiệu của cây tài khoản (sắp theo chuỗi số hiệu). Ô báo năm chưa áp dụng có hai khóa (đủ ba câu; hai câu đầu), không ghép chuỗi. Lệnh gửi thẳng quá 500 ký tự trả mã riêng `POLICY_VALUE_TOO_LONG` thay cho lỗi kiểm DTO chung, để frontend có câu MSG-CHUNG-21. Việc so chữ với giá trị nạp sẵn không đổi.
- Việc 37: thêm cờ `isAccountUsable` (tính một lần cho cả danh sách bằng `findPostableAccounts` có sẵn) và `isCurrencyActive` vào dữ liệu nguồn tiền thay vì thêm route kiểm trước; frontend chọn câu theo thứ tự loại tiền rồi tài khoản như backend, chỉ từ hai cờ này, nên không phụ thuộc danh sách loại tiền đã tải xong chưa.
- Việc 38: thêm một giá trị vào `EExpenseItemMissing` thay vì để frontend tự đoán theo Được trừ. Trường `missing` của hạng mục (API đọc) cũng mang giá trị mới, nên khối Điều kiện kích hoạt chọn khóa theo Được trừ. Câu Sửa 1a không đổi.
- Việc 39: ô Trạng thái xếp "Đang dùng", "Ngừng dùng", "Tất cả" như các danh mục khác của FIN-02 (4.1 không liệt kê giá trị). Lệnh đọc nhận `status=ALL`; bỏ trống vẫn chỉ trả tài khoản Đang dùng, nên ô chọn tài khoản trên bút toán FIN-13 không đổi. Xuất Excel theo đúng bộ lọc. Nhãn "Tất cả" của ô Trạng thái ở hạng mục chi phí không đổi.
- Việc 40: `matchesRowFilter` và `pickRuleInForce` chuyển từ backend sang `@finny/shared` (hàm thuần trên kiểu dùng chung) để frontend biết dòng vừa lưu còn khớp ô lọc không; "hôm nay" ở frontend lấy bằng `getVnTodayIso` của `src/lib`. Hàm `pickRuleInForce` cùng tên ở `journal/journal-numbering.rules.ts` là của FIN-13, không đụng.
- Việc 41: hộp hỏi giữ hai khóa (câu hỏi ở tiêu đề, hậu quả ngay dưới), ghép lại đúng nguyên văn QT-93 d. Đặc tả không ghi nguyên văn nhãn dòng lịch sử; "Thêm tài khoản" theo quy tắc chung "Tạo" thành "Thêm" của issue #48.
- Việc 43: hai màn quy chế và nguồn tiền không có ô tìm, vẫn dùng nguyên văn câu chung có chữ "từ khóa" (user chốt).
- Việc 44: đặc tả không ghi nhãn liên kết của 3f; dev đặt "Mở Khai báo pháp nhân" theo tên màn hình trong câu 3f.
- Việc 45: bản tiếng Anh chỉ sửa chỗ nghĩa đổi; các câu chỉ đổi "công ty" thành "pháp nhân" giữ "company". Giữ "Công ty mẹ", "Công ty con", "Công ty trong nhóm"; chữ của màn FIN-01, FIN-13 và `common.json` không đổi.
- Việc 47: `ErrorState` tự biết lỗi là mất kết nối, nên 45 file đang dùng nó không phải sửa: hook `useConnectionLost` đọc bộ nhớ truy vấn của TanStack Query, có truy vấn đang hiển thị nào lỗi vì `isConnectionLost` (hàm có sẵn ở `src/lib/error-text.ts`) thì hiện câu và nút mới. Nơi có sẵn lỗi trong tay (`pages/route-error.tsx`) truyền thẳng qua prop `error`. Lỗi mạng được đánh dấu bằng `NetworkError` ngay chỗ gọi `fetch` và đọc thân câu trả lời (`src/lib/api-client.ts`, `http.ts`); một `TypeError` khác là lỗi lập trình, giữ "Đã có lỗi xảy ra". Cách còn lại là truyền `error` qua `renderError` của từng màn, phải sửa khoảng 40 màn gồm cả màn FIN-01 và FIN-13, nên không chọn.
- Việc 47 làm mọi màn dùng `ErrorState` đổi theo khi mất kết nối: FIN-01 (Người dùng, Pháp nhân, Phòng ban, Nhân viên, Vai trò, Phiên đăng nhập, Rà soát quyền, Hồ sơ của tôi, trang lỗi chung), FIN-03 (Đối tác, Nhập đối tác, Gợi ý gộp), FIN-13 (Kế toán, Sổ nhật ký chung, Bút toán nháp, chi tiết và các biểu mẫu bút toán, Sổ cái, Sổ chi tiết, Bảng cân đối, Số dư theo đối tượng, Lưu chuyển tiền, Đối soát, Nhập lương), FIN-21 (Xác nhận của Tổng giám đốc) và mười bốn trang FIN-02. Hồi quy mỗi phân hệ một màn ghi ở TC của US-01 (R34 đến R36), không thêm case vào docs/features/fin-01: thay đổi xuất phát từ mục 2.3 của FIN-02, chỉ một component chung đổi, và các story FIN-01 không có case nào về câu này.
- Việc 48: tệp được tải lên lúc bấm Lưu hoặc Gửi, trước lệnh lưu. `uploadFile` đánh dấu lỗi mất kết nối của bước tải để biểu mẫu phân biệt với mất kết nối lúc lưu (MSG-CHUNG-34, ngoài phạm vi đợt này). "Bản chụp thông báo" và "Tệp báo cáo tài chính đã nộp" dùng chung một component.
- Việc 49: `ConfirmPasswordDialog` chỉ có ba nơi dùng (sửa tài khoản, mở lại kỳ, xác nhận của Tổng giám đốc), không có màn FIN-01 hay FIN-13. Khóa `auth.confirmPassword.cancel` còn `PasswordActionDialog` dùng cho các hộp của FIN-01 (khóa, mở khóa người dùng, gỡ vai trò, lưu ma trận quyền), nên tách khóa mới thay vì đổi chữ khóa cũ. Không test nào của FIN-01, FIN-13 tìm nút "Hủy" trong `ConfirmPasswordDialog`; chỉ `confirm-password-dialog.test.tsx` phải sửa.
- Việc 52: thứ tự áp cho mọi loại đề nghị, vì không trái đặc tả hay case nào: đổi tham số kiểm soát không có điều kiện của bản ghi; mở lại kỳ, sửa ngày phát hành báo cáo chỉ đổi thứ tự khi vừa có lỗi của kỳ vừa hết quyền (US-05 R21 vẫn ra câu 4b). Khóa tạm lưu theo cặp email và địa chỉ mạng, có một cặp còn hạn khóa là tính; đọc bằng `LoginAttemptsService.findLocks` trong cùng giao dịch, approvals không truy vấn bảng đó.
- Chỗ code khác kế hoạch: việc 30 thêm `IStoredApproval.decidedAt` ở `approvals/approval-handlers.ts` để không phải truy vấn bảng đề nghị; việc 33 đặt e2e của 1c, 3a, 3b ở `cash-sources.e2e-spec.ts` (nơi có sẵn dữ liệu nguồn tiền); việc 35 đưa câu trùng mã của tài khoản, loại tiền xuống dưới ô mã đúng MSG-CHUNG-24; việc 39 không sửa phần giữ cấp trên của `filterAccountTree` vì phần "lọc trạng thái hiện cùng cấp trên" thuộc TASK-1263 (nhánh đó, commit 74999d53); H24, E17 của US-01 viết theo phạm vi đợt này; việc 47 thêm câu và nút vào `ListSkeleton`, vì khi trình duyệt offline TanStack Query tạm dừng lần đọc đầu nên `ErrorState` không hiện; tab Lựa chọn chính sách gộp hai khối mất kết nối thành một (`policy-sections.tsx`), trang chi tiết loại chứng từ dùng `ListSkeleton`; việc 48 thêm `index.ts` cho thư mục component mới của `stored-file`.
- TC cũ trích nguyên văn chữ cũ hoặc hành vi cũ chuyển BYPASS và có case mới thay: US-01 H20 (H27); US-03 R76 (R97), E24 (H107, E96), R38 (R101); US-04 H53 (H65). TC cũ ghi câu bằng mã nhánh giữ nguyên và chạy lại theo đặc tả 4ff10ef, danh sách ở cột TC của từng việc. US-03 H32 nhắc "cột Công ty" như tên cột, giữ và chạy lại, chữ mới kiểm ở H109. Từ việc 31, mọi case đổi mức kiểm soát lập tay (US-01 H10, H18, H19, H27, E12) có thêm bước nhập mật khẩu.

BA đã trả lời (issue ở finny-tai-lieu-ba):
- Issue #80: ngừng dùng, xóa loại tiền hỏi trước, bấm đồng ý mới kiểm. Giữ như app.
- Issue #81: hỏi mật khẩu một lần với câu của bỏ Khóa ghi sổ. Giữ như app, thêm case US-01 H30, R37 và test e2e ở `account-regulations.e2e-spec.ts`.
- Issue #82: hiện một câu, xét người đề nghị trước. Làm ở việc 52.
- Issue #89: thêm tài khoản con không hỏi mật khẩu. Giữ như code (case US-01 E20).
- Issue #90: mã kiểm tra sổ bằng lần khóa trước thì gửi tin dòng 1, không có nhãn. Giữ như code.

Không làm ở task này: câu 3j, 3b của nguồn tiền, câu trùng mã nghiệp vụ mẫu, tệp nạp sẵn (TASK-1263); liên kết "Xem sổ" (làm ở phần 3) và các phần của FIN-13; màn 4.5, 4.6, 4.19 chưa có; mất kết nối lúc lưu (MSG-CHUNG-34) ở các biểu mẫu chưa có câu này; câu mất kết nối khi offline từ trước ở các trang ngoài FIN-02 còn dùng `Skeleton` riêng (`user-loader`, `company-detail-page`, `partner-loader`, `partner-code-change-page`, `partner-merge-suggestion-loader`): các trang này chờ tới khi có mạng, lỗi mạng khi đang đọc vẫn hiện đúng câu.

Chỗ đặc tả chưa rõ, dev tự chọn:
- Người vừa xác nhận ngừng dùng cũng là người đề nghị đổi người giữ quỹ: dev vẫn gửi tin dòng 28 cho người đó, vì dòng 28 thuộc nhóm Duyệt và chỉ ghi người nhận là người đề nghị đổi.
- Màn Xác nhận của Tổng giám đốc (FIN-21): lọc "Chờ xác nhận" rồi quyết thì dòng rời danh sách, ô lọc không chuyển theo. QT-93 a là quy tắc của FIN-02 nên không làm ở đây.

## TASK-1247, phần 3: liên kết Xem sổ và tên cột tệp MISA (24/12/2026)

Đặc tả đối chiếu: finny-tai-lieu-ba `docs/r0-fin-02.md` (4.16 bước 1, Bảng 4.18, QT-89 j) và `docs/r0-fin-13.md` (4.7 bước 4, ngoại lệ 4a; 4.9) bản 5faf683. Không có migration.

| # | Việc | TC | Test | File sửa |
| - | ---- | -- | ---- | -------- |
| 53 | Mỗi dòng nguồn tiền có liên kết "Xem sổ" mở sổ chi tiết đã lọc nguồn tiền đó, kỳ đang mở; người không có quyền Xem FIN-13 không thấy | H110, H111, R114 | component: `pages/cash-sources-page.test.tsx` | `features/cash-source/components/cash-source-ledger-link.tsx`, `cash-source-table.tsx`, `cash-source-screen.tsx` |
| 54 | Sổ chi tiết có ô lọc Nguồn tiền, giữ khi mở kỳ trước và khi xuất Excel; kết quả đọc sổ trả thêm `fundSource`, nguồn tiền không có ở pháp nhân thì 404 | H110 đến H113, R115 | unit: `features/ledger/ledger-trace.test.ts`, `search-params.test.ts`; component: `pages/sub-ledger-page.test.tsx`; e2e: `ledger-books.e2e-spec.ts` | `journal/account-ledger.service.ts`, `ledger-export.service.ts`; `features/ledger/*` |
| 55 | Tệp xuất MISA: cột "Xuất lần đầu ở lần số", trang hai "Thay đổi so với lần xuất trước" (Bảng 4.18) | — | unit: `misa-export-workbook.rules.spec.ts`; e2e: `misa-exports.e2e-spec.ts` | `journal/misa-export-workbook.rules.ts` |

Quyết định:
- Backend đã lọc sẵn theo `fundSourceId`. Danh sách chọn chỉ có nguồn tiền Đang dùng, nên tên nguồn tiền đang xem lấy từ kết quả đọc sổ (`fundSource`) để nguồn Ngừng dùng vẫn hiện đúng tên.
- Các phần còn lại của version MISA (chỉ xuất bút toán Đã chốt, sửa ở kỳ đã khóa) thuộc TASK-1249, issue #50 ở finny-tai-lieu-ba.

## Không ghi đè lần lưu của người khác (29/12/2026)

Kế hoạch kiểm chung của tám loại bản ghi: loại tiền, nguồn tiền (US-03), quy chế (US-04), dự án, hạng mục con (US-07), loại chứng từ, quy định đính kèm (US-08), tài khoản ngầm định (US-09). Đặt ở đây vì US-03 có phần chung; bốn story kia dẫn về mục này. Không có migration.

Đặc tả: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, mục 6 dòng 7, 12, 23 và mục 7; finny-tai-lieu-ba/docs/r0-fin-02/00-tong-quan.md@d195d9e, Yêu cầu chung dòng 6, 8; finny-tai-lieu-ba/docs/r0-fin-02/quy-tac.md@d195d9e, mục "Lưu, hỏi xác nhận và báo khi xong".

Trong các bảng, "mới" là case thêm ở lần rà soát case ngày 29/12/2026, sau các case đã có của nhánh. Mã case kèm tệp: "TC-03 R140" là R140 của TC-03; X1 ở [TC-lien-story.md](../TC-lien-story.md).

### Bảng coverage 30 nhóm

| # | Nhóm | Diff chạm gì | Case hoặc test đã có | Case mới |
| --- | --- | --- | --- | --- |
| 1 | Điểm vào | 28 route ghi nhận thêm `expectedUpdatedAt` (thân lệnh, hoặc query của DELETE); không thêm màn hình, job | TC-07 R73, TC-08 R65, e2e "every write asks for the version" ở ba tệp `*versions*.e2e-spec.ts` | không |
| 2 | Trường nhập | Trường mới `expectedUpdatedAt` (`ExpectedVersionDto`, `IsInstant`) | TC-07 R73 (thiếu, sai dạng: 400) | không |
| 3 | Quy tắc nhiều điều kiện | Ai đã đổi × cùng hay khác nội dung × việc đã xong × đã xóa; thứ tự với câu từ chối cũ | Các dòng "Bảng quyết định" mới của TC-03, 04, 07, 08, 09; TC-03 E145, R151, R152 | TC-07 R78 |
| 4 | Thực thể có vòng đời | Ngừng dùng, dùng lại, đóng, xóa trên bản cũ | TC-03 H127, R143, R150; TC-07 H32, R70, R77; TC-08 H55, R66; TC-09 H29, R75 | không |
| 5 | Mốc thời gian | Giờ trong câu (giờ Việt Nam, hh:mm dd/mm/yyyy); so `updatedAt` | `stale-record-text.test.ts` (10:05 12/01/2027 từ 03:05Z) | không |
| 6 | Trạng thái dùng chung | Phiên bản bản ghi, khóa dòng, thứ tự khóa danh mục trước nhật ký | TC-03 E140, E141, E143, E144; TC-04 E93, E94; TC-07 E37, E38, E40; TC-08 E75, E78; TC-09 E38 | TC-08 E81 |
| 7 | Phụ thuộc bên ngoài | Kho tệp: `useUploadOnce` (quy chế, nguồn tiền, hộp gửi chung) | TC-03 H129, H130; TC-04 E95, R114 | X1 |
| 8 | Danh sách | không có: diff chỉ thêm cột `updatedAt` vào view, không đổi lọc, sắp xếp, phân trang | | |
| 9 | Phân quyền và phạm vi | Câu từ chối nêu tên người; bản ghi của pháp nhân khác; vai trò của người đổi | TC-07 R69, TC-09 E39, TC-03 R148 | TC-03 R153, TC-07 R78 |
| 10 | Nhánh của biểu đồ | không có: các biểu đồ của 10, 13, 15, 16 không có nhánh nào cho sửa cùng lúc; nhánh nằm ở bảng FIN-01 mục 6 | (xem bảng 1) | |
| 11 | Câu chữ và chi tiết | MSG-CHUNG-02, 03, 04, 10 cho tám loại bản ghi | Bảng 1 | TC-03 R153 đến R156, E151 đến E158, E146 (chờ BA) |
| 12 | Điều hướng | Không thêm route, không thêm chỗ tự chuyển; đổi kết quả "bị từ chối" trên hai trang chi tiết và sáu danh sách | TC-07 E36, R50; TC-08 H06, R52 | TC-07 E42, TC-08 E79, TC-03 E149 |
| 13 | Bàn phím và tiêu điểm | Lệnh gửi của 7 hộp Sửa, 12 hộp hỏi, 3 hộp gửi, trang chi tiết loại chứng từ | TC-03 H117, E113, R121; TC-09 E30; TC-07 E14 | TC-03 E147, E148 |
| 14 | Trạng thái đổi khi trang đang mở | Bản ghi bị sửa, xóa khi hộp đang mở | TC-07 R65; TC-08 E77; `catalogue-versions-currency-regulation.test.tsx` (đọc lại sau hộp) | TC-03 E149, TC-07 R78 |
| 15 | Tương tác với phần khác | `StaleRecordService`, `findPending`, `error-text`, `useApprovalSendMutation`, view có thêm `updatedAt` | Bảng 5 | X1 |
| 16 | Trạng thái của giao diện | Chỉ trạng thái "đang gửi" của các lệnh ghi; các vùng tải không đổi | TC-07 E22 (nút mờ), TC-03 E113 | TC-03 E147 (bước b) |
| 17 | Dữ liệu đang nhập dở | Lưu bị máy chủ từ chối thì giữ dữ liệu | TC-08 E77, TC-03 R121, TC-04 R114 | TC-03 E147 (bước c, d) |
| 18 | Hiển thị và định dạng | Câu mới rất dài (quy định đính kèm + pháp nhân + họ tên) | `stale-record-text.test.ts` (chữ) | TC-08 E80 |
| 19 | Nhật ký và dấu vết | Gửi lại không ghi dòng thứ hai; từ chối không ghi dòng nào | TC-03 H126 đến H131, E142; TC-04 H101, H102; TC-07 H31 đến H36; TC-08 H54 đến H58; TC-09 H28, H29 | không |
| 20 | Kích thước màn hình | Không sửa bố cục; chỉ có câu dài trong hộp và ở góc | | TC-08 E80 (375, 768, 1440) |
| 21 | Ngôn ngữ | 16 khóa mới ở `en/common.json`; đổi khóa ở `project`, `voucher-type`, `default-account` | `pnpm i18n:check` (đủ khóa); trước đợt này chưa có test nào so câu tiếng Anh | TC-03 E150 |
| 22 | Thư và thông báo gửi đi | Gửi lại không báo lần hai | TC-03 H129, H130, R146, R149, E143; TC-08 H54 | không |
| 23 | Việc chạy theo giờ | Không sửa job nào; `useUploadOnce` giữ mã tệp đã tải lên, trong khi việc hằng đêm của FIN-21 xóa tệp chưa gắn quá 24 giờ (`retention-job.service.ts`): quá 12 giờ thì tải lại | `use-upload-once.test.ts` | không |
| 24 | Dữ liệu cũ và nâng cấp | Không có migration; mọi bảng đã có `updatedAt`. Hợp đồng ghi đổi: thẻ mở từ trước khi phát hành gửi thiếu phiên bản thì nhận 400 | TC-07 R73, TC-08 R65; `numbering-rules.e2e-spec.ts`, `cash-source-balance.e2e-spec.ts` đã sửa theo | không |
| 25 | Nhiều tab, nhiều thiết bị | MSG-CHUNG-03; đổi pháp nhân ở tab khác | TC-03 R141, R147; TC-04 R115; TC-07 R66, R72, R46; TC-08 R62, R68, E67, E68; TC-09 R74 | không |
| 26 | Bảo mật ở đầu vào | `expectedUpdatedAt` sai dạng; mã của pháp nhân khác không lộ ai đã xóa | TC-07 R73, R69; TC-09 E39; TC-03 R148 | TC-07 R78 |
| 27 | Tải lớn và tốc độ | không có: thêm một lần đọc nhật ký chỉ ở nhánh từ chối; không có thao tác hàng loạt | | |
| 28 | Khả năng tiếp cận | Câu từ chối trong hộp (Callout `role="alert"`) | chưa có | TC-03 E148 |
| 29 | Trình duyệt và thiết bị | không có: không dùng API trình duyệt mới; chỉ cam kết Chrome, trình duyệt khác Ngoài phạm vi | | |
| 30 | Mạng chậm, mất mạng | Mất trả lời rồi bấm lại: không ghi đôi, không tải tệp đôi | TC-03 H129, H130 (trang); mọi case "gửi lại" e2e ở dòng 19 | X1 |

### Bảng 1: đối chiếu từng câu của đặc tả

Vị trí viết tắt: F6.<n> là finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, mục 6 dòng <n>; F7 là mục 7, F7.1, F7.2 là mục 7.1, 7.2 của cùng tệp; TQ là finny-tai-lieu-ba/docs/r0-fin-02/00-tong-quan.md@d195d9e, Yêu cầu chung (code và TC gọi là mục 2.3); QT là finny-tai-lieu-ba/docs/r0-fin-02/quy-tac.md@d195d9e, mục "Lưu, hỏi xác nhận và báo khi xong". Bốn tệp danh mục: finny-tai-lieu-ba/docs/r0-fin-02/10-loai-chung-tu.md, 13-loai-tien.md, 15-du-an.md, 16-nguon-tien.md, cùng bản d195d9e.

| # | Câu hoặc vế (nguyên văn) | Vị trí | Case kiểm |
| --- | --- | --- | --- |
| 1 | "Hai người sửa cùng lúc: bản ghi đã bị người khác đổi kể từ lúc mình mở. Khi đó hệ thống không lưu gì" | F6.7 | TC-03 R140, R146; TC-04 R114; TC-07 R65, R71; TC-08 R61, R67; TC-09 R73 |
| 2 | "và hiện MSG-CHUNG-02, nêu bản ghi, người đã đổi và lúc đổi" | F6.7 | như dòng 1; chữ: `stale-record-text.test.ts` |
| 3 | "Người đã đổi gọi bằng họ tên thật kèm vai trò người đó dùng khi lưu thay đổi" | F6.7 | Một vai trò, cùng pháp nhân: như dòng 1. Khác pháp nhân: TC-03 R153. Nhiều vai trò: TC-03 R156, E154 |
| 4 | "người giữ nhiều vai thì nêu vai dùng lúc lưu" | F6.7 | Ngoài phạm vi: FIN-01 (nhật ký chưa lưu vai), `US-02/plan.md` dòng 36. Lưu ý: TC-03 R140, TC-07 R65, TC-08 R61 đang ghim ngược lại |
| 5 | "Chính người dùng đã đổi bản ghi ở thẻ hoặc cửa sổ trình duyệt khác, với nội dung khác, thì cũng bị chặn lưu đè: hệ thống không lưu gì" | F6.7 | TC-03 R141, R147; TC-04 R115; TC-07 R66, R72; TC-08 R62, R68; TC-09 R74 |
| 6 | "và hiện MSG-CHUNG-03, không hiện câu thành công" | F6.7 | như dòng 5 |
| 7 | "Bản ghi vừa bị người khác xóa kể từ lúc mình mở, mà mình bấm "Sửa" hoặc "Xóa" trên bản ghi đó: hệ thống không lưu gì và hiện MSG-CHUNG-10" | F6.7 | TC-03 R142, R148; TC-04 R116; TC-07 R69, R76; TC-08 R65, R70. Tài khoản ngầm định không có xóa (TC-09, dòng Bảng quyết định) |
| 8 | "họ tên và vai trò gọi như ở MSG-CHUNG-02" | F6.7 | như dòng 7 |
| 9 | "Trường hợp này dùng câu xóa này, không dùng dòng 12" | F6.7 | TC-03 R142 (Ngừng dùng, Dùng lại trên bản đã xóa), TC-07 R69 |
| 10 | "Hai người cùng thêm bản ghi trùng mã hoặc trùng email thì người lưu sau nhận đúng câu báo trùng của luồng ngoại lệ" | F6.7 | Ngoài phạm vi: nhánh không đổi lệnh Thêm; case 3a của từng story (TC-07 R04, TC-08 R01) |
| 11 | "Bản ghi là: một dòng người dùng, pháp nhân, phòng ban, hồ sơ nhân viên" và hai vế ma trận quyền, gán vai trò | F6.7 | Ngoài phạm vi: FIN-01 |
| 12 | "Câu báo ghi chữ loại rồi định danh theo mục 7.2, điểm 3" | F6.7 | `stale-record-text.test.ts` (tám tên); TC-08 R67; TC-09 R73 |
| 13 | "Người dùng vừa đổi họ tên thì ghi họ tên sau lần đổi" | F6.7 | mới TC-03 R154 |
| 14 | "Việc hệ thống tự chạy đổi thì câu ghi "đã được Hệ thống đổi lúc …", không có vai trò" | F6.7 | TC-08 R61 (e2e "a change Finny made itself", unit "names Finny when nobody did it") |
| 15 | "MSG-CHUNG-03 viết loại bản ghi bằng chữ thường" | F6.7 | TC-03 R141, TC-04 R115, TC-07 R66, TC-08 R62, TC-09 R74 |
| 16 | "Vai trò trong câu là một vai trò theo dòng 23, không thêm "tại <pháp nhân>"" | F6.7 | TC-03 R153 |
| 17 | "Người đã đổi sau đó bị khóa hoặc nghỉ việc thì câu vẫn ghi họ tên và vai trò của người đó lúc lưu" | F6.7 | mới TC-03 R154 (bị khóa), R155 (mất vai trò, nghỉ việc), E151, E152 |
| 18 | "Các kiểm tra chạy lại lúc ghi theo QT-11a" | F6.7 | TC-03 E145, R152; TC-07 E41; TC-08 E76 |
| 19 | "Yêu cầu ghi mang pháp nhân lúc mở biểu mẫu theo QT-08" | F6.7 | Ngoài phạm vi: nhánh không đổi; TC-07 R46, TC-08 E68 chạy lại |
| 20 | "các phân hệ khác dẫn chiếu dòng này và chỉ thêm tên bản ghi, không chép lại câu báo" | F6.7 | Câu hỏi BA đã ghi ở US-03 (19), US-04 (7), US-07, US-08, US-09 |
| 21 | "Chính người đó bấm lại cùng nội dung, hoặc bấm hai lần, thì không nhận câu lỗi" | F6.7 | TC-03 H126, H129; TC-04 H101; TC-07 H31, H34; TC-08 H54, H57; TC-09 H28 |
| 22 | "hệ thống không ghi lần hai" | F6.7 | như dòng 21 (một dòng nhật ký) |
| 23 | "và hiện lại câu báo thành công của lần đầu" | F6.7 | như dòng 21 ở API; trên trang: mới TC-03 E147 (bước c) |
| 24 | "Vậy dòng này có bốn trường hợp: …" | F6.7 | tổng của dòng 1, 5, 7, 21 |
| 25 | "Câu báo chỉ nêu trạng thái đã đổi, không nêu người và lúc … là loại khác và theo phân hệ đó" | F6.7 | TC-03 R151 (câu 1a), E145 (câu 1d) |
| 26 | "Việc bấm lặp một việc đã được người khác làm xong … theo dòng 12 (MSG-CHUNG-04), không theo dòng này" | F6.7 | TC-03 R143, R150; TC-07 R70, R77; TC-08 R66; TC-09 R75 |
| 27 | "Bấm một nút hai lần liền chỉ ghi một lần" | F6.12 | TC-03 H127, H128, H130, H131; TC-04 H102; TC-07 H32, H33, H35, H36, E22; TC-08 H55, H56, H58; TC-09 H29 |
| 28 | "Việc vừa được người khác làm xong, ví dụ khóa một tài khoản vừa bị khóa, thì hiện MSG-CHUNG-04, không đổi gì" | F6.12 | như dòng 26; TC-07 E38, TC-08 E75, E12, E13 |
| 29 | "Bản ghi vừa bị người khác xóa không thuộc dòng này mà theo dòng 7" | F6.12 | như dòng 9 |
| 30 | "Chữ cố định giữ nguyên; phần cụ thể thay bằng dữ liệu thật tại thời điểm đó" | F6.23 | `stale-record-text.test.ts` |
| 31 | "Câu báo, tin nhắn và nhãn ngắn viết giờ trước ngày: hh:mm dd/mm/yyyy" | F6.23 | `stale-record-text.test.ts` |
| 32 | "Hai vai trò cùng cho quyền làm việc đó thì ghi vai trò đứng trước theo thứ tự ở QT-24 a" | F6.23 | TC-03 R156 |
| 33 | "Việc do hệ thống tự chạy mà câu mẫu mở đầu bằng chức vụ thì thay chức vụ bằng "Hệ thống", không có ngoặc" | F6.23 | như dòng 14 |
| 34 | Phần còn lại của dòng 23 (chữ đầu tin, "tại <pháp nhân>" trong tin, đổi tên vai trò) | F6.23 | Ngoài phạm vi: tin Lark, FIN-01 và FIN-21; nhánh không gửi tin mới |
| 35 | MSG-CHUNG-02: "<Loại bản ghi> <mã> đã được <họ tên>, <vai trò>, đổi lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | F7.1 | như dòng 1; chữ đúng từng chữ ở `stale-record-text.test.ts` |
| 36 | MSG-CHUNG-03: "Bạn vừa đổi <loại bản ghi> <mã> ở thẻ trình duyệt khác lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang để xem bản mới nhất" | F7.1 | như dòng 5 |
| 37 | MSG-CHUNG-04: "Việc này vừa được người khác làm. Hãy tải lại trang" | F7.1 | như dòng 26 |
| 38 | MSG-CHUNG-10: "<Loại bản ghi> <mã> đã được <họ tên>, <vai trò>, xóa lúc <hh:mm dd/mm/yyyy>. Hãy tải lại trang" | F7.1 | như dòng 7 |
| 39 | Cột "Hiện ở đâu" của bốn câu trên: "Hộp thông báo"; "hộp thông báo (lỗi của cả việc, có nút "Đóng")" | F7.1 | mới TC-03 E146 (chờ BA) |
| 40 | "Phần trong <…> là chỗ thay bằng dữ liệu thật tại thời điểm báo; phần chữ còn lại giữ đúng từng chữ" | F7, điểm 3 | như dòng 30 |
| 41 | "Trạng thái, vai trò viết đúng tên hiện trên màn hình, chữ đầu viết hoa" | F7.2, điểm 3 | TC-03 R140 ("Kế toán trưởng"); tiếng Anh: mới TC-03 E150 |
| 42 | "Việc do hệ thống tự chạy thì ghi "Hệ thống", không có vai trò" | F7.2, điểm 3 | như dòng 14 |
| 43 | "Loại bản ghi ở MSG-CHUNG-02, 03, 10 viết đúng chữ loại rồi định danh … Các phân hệ khác thêm loại của mình" | F7.2, điểm 3 | như dòng 12, 20 |
| 44 | "Hộp thông báo dùng nút "Đóng"" | F7.2, điểm 3 | mới TC-03 E146 (chờ BA) |
| 45 | "Hai người sửa cùng lúc: bản ghi đã bị người khác đổi kể từ lúc mình mở thì hệ thống không lưu gì." | TQ dòng 6 | như dòng 1 |
| 46 | "Màn hình hiện câu báo MSG-CHUNG-02." / "Chính người đó vừa đổi ở thẻ trình duyệt khác thì hiện MSG-CHUNG-03." / "Bản ghi đã bị người khác xóa thì hiện MSG-CHUNG-10." | TQ dòng 6 | như dòng 1, 5, 7 |
| 47 | "Trong các câu trên, loại bản ghi của FIN-02 được gọi tên là: tài khoản, năm tài chính, nghiệp vụ mẫu, dòng gắn chỉ tiêu, dòng nối chỉ tiêu, tham số, hạng mục, hồ sơ và dòng tra tài khoản MISA cũ." | TQ dòng 6 | Không nêu tám loại của nhánh: câu hỏi BA đã ghi (dòng 20). "hạng mục" ở đây là hạng mục chi phí, trùng chữ với "Hạng mục <mã>" của hạng mục con: đã nêu trong câu hỏi của US-07 |
| 48 | "Hai người cùng thêm mục trùng mã thì người lưu sau nhận câu báo trùng của chức năng đó." | TQ dòng 6 | Ngoài phạm vi: như dòng 10 |
| 49 | "Đã nhập dữ liệu ở biểu mẫu mà bấm "Hủy" hoặc Esc thì hệ thống hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?"" | TQ dòng 8 | TC-07 E14, TC-03 R121; sau câu từ chối mới: mới TC-03 E147 (bước d) |
| 50 | "Hộp xác nhận …: Esc như nút "Không", đóng hộp và không hỏi lại" | TQ dòng 8 | TC-09 E30; sau câu từ chối: mới TC-03 E147 (bước e) |
| 51 | "Phím Enter lưu hộp thoại, trừ khi con trỏ đang ở ô nhiều dòng" | TQ dòng 8 | mới TC-03 E147 (bước a) |
| 52 | "Hộp xác nhận Khóa kỳ, Mở lại kỳ, Xóa, Ngừng dùng chỉ làm khi bấm nút, phím Enter không làm." | TQ dòng 8 | TC-03 H117, TC-09 E30 (thành phần dùng chung `ConfirmQuestionDialog`, nhánh không sửa) |
| 53 | "Từ lúc bấm tới lúc có kết quả, nút vừa bấm mờ đi." | QT, Bấm hai lần | TC-07 E22; mới TC-03 E147 (bước b) |
| 54 | "Yêu cầu thứ hai tới sau khi việc trên mục đó đã xong thì hệ thống không làm lại, hiện "Việc này vừa được người khác làm. Hãy tải lại trang"" | QT, Bấm hai lần | Người khác: như dòng 26. Chính người đó: theo F6.7 và F6.12 là thành công (TC-07 H32, TC-08 H55) |
| 55 | "Thao tác xong: Hệ thống đóng hộp thoại → về danh sách hoặc cây đang mở → giữ bộ lọc → chọn sẵn dòng vừa đổi." | QT, Thao tác xong | Ngoài phạm vi: nhánh không đổi; TC-07 H05, TC-08 H12 chạy lại. Lần gửi lại thành công: mới TC-03 E147 (bước c) |
| 56 | "Đã lưu loại tiền USD", "Đã ngừng dùng loại tiền USD", "Đã dùng lại loại tiền USD", "Đã xóa loại tiền USD" | QT, Câu báo khi thao tác xong, dòng 12 | câu của lần gửi lại là câu thường: mới TC-03 E147 (bước c) cho "Đã lưu"; các câu khác TC-03 H127, H128 ở API |
| 57 | Dòng 9, 14, 15 của cùng bảng (loại chứng từ, dự án, nguồn tiền) | QT, Câu báo khi thao tác xong | như dòng 56: TC-08 H54, H55; TC-07 H31, H32; TC-03 H129, H130 |
| 58 | 10, 13, 15, 16: không có câu nào về sửa cùng lúc, bấm lặp, đã xóa | các tệp danh mục | không có dòng để đối chiếu |
| 59 | 07, 11: tham số, nghiệp vụ mẫu | các tệp danh mục | Ngoài phạm vi: US-04 (H85, E70), US-09 (E32, R49) đã có từ trước |

### Bảng 2: điều hướng

Nhánh không thêm route, không thêm chỗ tự chuyển, không đổi liên kết quay về. Thay đổi duy nhất: có thêm kết quả "bị từ chối" (MSG-CHUNG-02, 03, 04, 10) và "thành công nhưng không ghi" cho các lệnh đã có.

| Trang | Bấm trong app | Mở thẳng, tab mới | Tải lại sau khi bị từ chối | Back, Forward sau khi bị từ chối | Tự chuyển |
| --- | --- | --- | --- | --- | --- |
| Sáu danh sách (Loại tiền, Nguồn tiền, Quy chế, Dự án, Loại chứng từ, Tài khoản ngầm định) | không đổi | không đổi | mới TC-03 E149 | không có nghĩa: hộp không nằm trên URL, Back chỉ gặp câu hỏi rời biểu mẫu đã có (TC-08 E52, E53) | không có |
| Chi tiết dự án `/projects/:id` | không đổi | không đổi (TC-07 R50) | mới TC-07 E42 | mới TC-07 E42 | Xóa xong về danh sách: TC-07 E36 chạy lại; bị từ chối thì ở lại: E42 |
| Chi tiết loại chứng từ `/voucher-types/:id` | không đổi | không đổi | mới TC-08 E79 | TC-08 H52 chạy lại | "Khai báo quy chế" lưu rồi sang Quy chế: TC-08 H06 chạy lại; bị từ chối thì ở lại: E79 |

Trang lấy lại từ bộ nhớ trình duyệt: không có case; hộp và biểu mẫu không sống qua bfcache vì trang là SPA, điều hướng trong app không rời tài liệu.

### Bảng 3: bàn phím và tiêu điểm

Biểu mẫu và hộp có lệnh gửi bị đổi: hộp Sửa của loại tiền, nguồn tiền, quy chế, dự án, hạng mục con, tài khoản ngầm định, quy định đính kèm; biểu mẫu trên trang chi tiết loại chứng từ; mười hai hộp hỏi Ngừng dùng, Đóng dự án, Xóa; ba hộp gửi Tổng giám đốc của nguồn tiền.

| Việc | Đã có | Mới |
| --- | --- | --- |
| Enter một lần ở hộp Sửa | chưa có case nào bấm Enter ở các hộp này | TC-03 E147 (a) |
| Enter hai lần liền, không gửi khi đang chờ | TC-07 E22 (bấm chuột) | TC-03 E147 (b) |
| Enter ở hộp hỏi | TC-03 H117, TC-09 E30: đủ, thành phần dùng chung không sửa | không |
| Enter sau khi bị từ chối | chưa có | TC-03 E147 (c) |
| Esc sau khi bị từ chối, biểu mẫu đã nhập | TC-03 R121 (từ chối do mất mạng) | TC-03 E147 (d) |
| Esc sau khi bị từ chối, hộp hỏi | TC-09 E30 (trước khi gửi) | TC-03 E147 (e) |
| Esc lúc đang gửi | TC-03 E113: đủ | không |
| Tiêu điểm sau khi bị từ chối | chưa có | TC-03 E148 (sửa bằng `useFocusAfterSend`) |
| Tab, Shift+Tab, Space, mũi tên | không có: nhánh không thêm ô hay nút nào | không |
| Ô Lý do nhiều dòng ở hộp gửi | TC-04 H98: đủ | không |

### Bảng 4: trạng thái đổi khi trang đang mở

| Thay đổi | Lưu hoặc bấm nút | Tải lại | Đổi trang, Back | Không làm gì |
| --- | --- | --- | --- | --- |
| Bản ghi bị người khác sửa | dòng 1 của bảng 1 | mới TC-03 E149, TC-08 E79 | hỏi rời biểu mẫu như cũ: TC-08 H52, E52 | danh sách đọc lại sau hộp, hộp giữ phiên bản lúc mở: TC-07 R65, TC-08 E77, test trang (bước `readAgain`), TC-04 E70 |
| Bản ghi bị người khác xóa | dòng 7 của bảng 1 | mới TC-03 E149, TC-07 E42 | như trên | trang chi tiết đọc lại nhận 404: TC-07 R50 |
| Việc vừa được người khác làm | dòng 26 của bảng 1 | TC-03 E149 | không có nghĩa: không có dữ liệu đang nhập | không có nghĩa |
| Chính mình sửa ở thẻ khác | dòng 5 của bảng 1 | TC-03 E149 | như trên | như dòng "người khác sửa" |
| Phiên kết thúc | 401 đi trước mọi kiểm tra của nhánh: TC-08 R58, R59 chạy lại | không đổi | không đổi | không đổi |
| Mất quyền, đổi vai trò | mới TC-07 R78 | không đổi (FIN-01 US-16) | không đổi | không đổi |
| Đổi pháp nhân ở tab khác | TC-07 R46, TC-08 E68 chạy lại | không đổi | không đổi | không đổi |

Dữ liệu đang nhập không mất khi bị từ chối: TC-08 E77 (a), TC-04 R114, mới TC-03 E147 (c, d). Dữ liệu cũ không còn hiện sau tải lại: mới TC-03 E149.

### Bảng 5: ảnh hưởng tới phần khác

Cách tìm: `git grep` trên `finny_be/src`, `finny_be/test` và `finny_fe/src` cho `findPending(`, `findLastChange(`, địa chỉ của các route bị đổi, `describeChange(`, `describeRemoval(`, `StaleRecordService`, `getWriteErrorText`, `findStaleRecordText`, `useApprovalSendMutation`, `useUploadOnce`, `ApprovalSendDialog`, và mọi lệnh `update`, `delete` của tám bảng.

| Phần bị sửa | Nơi khác dùng | Story bị chạm | Case kiểm |
| --- | --- | --- | --- |
| `StaleRecordService.findLastChange` (viết lại cách ghép điều kiện, thêm `isAnyCompany`) | `accounts/account-versions`, `accounting-policies/policy-writes`, `control-settings/control-setting-versions`, `report-lines`, `cash-flow-mappings`, `sample-entries/sample-entry-stale`, `roles/role-definitions` | FIN-02 US-01, US-04, US-09, US-10; FIN-01 US-08 | Chạy lại: `accounts-versions.e2e-spec.ts`; TC-04 H85, H89, E70; TC-09 E32, R49; một case sửa cùng lúc của US-10 và của FIN-01 US-08 (ma trận quyền) |
| `AuditLogService.findLastChange` (`companyId` nhận `undefined`, trả thêm `companyId`) | như trên, và gọi thẳng: `expense-items/expense-item-changes.service.ts`, `fiscal-years/fiscal-year-writes.service.ts` | như trên, FIN-02 US-02, US-06 | Chạy lại: `expense-items.e2e-spec.ts`, `fiscal-years.e2e-spec.ts` |
| Lệnh ngừng dùng, dùng lại, đổi người giữ quỹ bắt buộc có phiên bản | `cash-source-corrections.e2e-spec.ts` (TASK-1427: sửa, hủy bút toán và ngừng dùng nguồn tiền cùng lúc) | US-03 và FIN-13 4.5, 4.16 | Chạy lại: `cash-source-corrections.e2e-spec.ts`, thân lệnh thêm phiên bản |
| `ApprovalsService.findPending` (trả thêm `reason`, `evidenceFileIds`) | `cash-source-reads`, `control-settings.service`, `fiscal-year-reads`, `fiscal-year-writes`, `period-list.service`, `period-lock.service`, `period-reopen.service` | US-02, US-03, US-04, US-05 | Chạy lại một happy-path mỗi nơi: danh sách năm và kỳ có đề nghị đang chờ, thẻ Tham số có đề nghị chờ (TC-04 H66), nguồn tiền chờ xác nhận (TC-03 H121) |
| `useApprovalSendMutation` dùng `useUploadOnce` | `period-reopen-dialog.tsx`, `parameter-dialog.tsx`, `fiscal-year-approval-send.tsx`, `cash-source-create-send.tsx`, `cash-source-request-send.tsx` | US-02, US-03, US-04, US-05 | mới X1; chạy lại TC-03 R108, H130 |
| `useUploadOnce` ở quy chế và nguồn tiền | `accounting-policy/hooks.ts`, `cash-source/use-cash-source-save.ts` | US-03, US-04 | TC-04 R114, E95, R70; TC-03 H129, R107 |
| `getWriteErrorText` gọi thêm `findStaleRecordText` | 20 tệp của frontend | mọi màn có lệnh ghi | `stale-record-text.test.ts` ("leaves every other failure alone"); không màn nào khác phát ba mã mới |
| View thêm `updatedAt` (loại tiền, dự án, hạng mục con, loại chứng từ, quy định, tài khoản ngầm định, quy chế, nguồn tiền) | Ô chọn loại tiền ở biểu mẫu nguồn tiền; ô chọn dự án, hạng mục con, loại chứng từ ở bút toán FIN-13; màn Đánh số chứng từ; nghiệp vụ mẫu | US-03, US-08 (4.17), US-09, FIN-13 | Chạy lại một happy-path mỗi nơi; `numbering-rules.e2e-spec.ts`, `project-customer-ledger.e2e-spec.ts`, `cash-source-balance.e2e-spec.ts` (đã sửa theo hợp đồng mới) |
| Lệnh ghi nguồn tiền kiểm phiên bản | Tổng giám đốc xác nhận ở FIN-21 (`cash-source-approvals.service.ts`, nhánh không sửa) đổi `updatedAt` của nguồn tiền | US-03 và FIN-21 4.9 | TC-03 E145, R150, R152 (đã đi xuyên hai phần) |
| Lưu loại chứng từ kiểm phiên bản | "Khai báo quy chế" sang màn Quy chế | US-08 và US-04 | TC-08 H06 chạy lại; mới TC-08 E79 |
| Mã lỗi `*_STATUS_CHANGED` nay ra câu MSG-CHUNG-04 | câu cũ có nêu trạng thái ở `project.json`, `voucher-type.json`, `default-account.json` | US-07, US-08, US-09 | TC-07 R31, R32, R33, E22; TC-08 E12, E13; TC-09 R75 (đã sửa chữ trong nhánh) |

Case liên story cho `docs/features/fin-02/TC-lien-story.md`: X1 (mục 6).

### Đã chạy lại

Các case đang có mà bảng 5 chỉ ra chạy lại bằng test tự động ngày 29/12/2026, không chạy lại trên trình duyệt:

- E2e backend: 22 tệp, 720 test, đạt hết: `accounts-versions`, `accounting-policies-versions`, `accounting-regulations`, `sample-entries`, `report-lines`, `cash-flow-mappings`, `roles`, `fiscal-years`, `period-locks`, `control-settings`, `control-settings-versions`, `cash-sources`, `cash-source-versions`, `cash-source-balance`, `catalogue-versions-currency-regulation`, `catalogue-versions-projects-vouchers`, `default-accounts`, `projects`, `project-customer-ledger`, `voucher-types`, `numbering-rules`, `currencies` (`.e2e-spec.ts`).
- E2e backend, thêm sau vòng đọc lại: `cash-source-corrections`, `expense-items`: 37 test, đạt hết.
- Frontend: 50 tệp test của các màn FIN-02, bút toán, vai trò và các tệp `fin02-*`, `refresh-after-write`. Lần đầu 1.441 trên 1.443 test đạt; hai test còn lại là TC-03 R139 (`fin02-stale-refusal.test.tsx`), dựng thứ tự trả lời không còn xảy ra từ khi nút Lưu chờ lần lưu trước (TC-08 E67). Case và test đã sửa theo, chạy lại riêng tệp đó đạt 17 trên 17.

### Không viết case

- Xóa tài khoản ngầm định: không có lệnh xóa.
- Chọn lại cùng một tệp từ đĩa sau khi lệnh đầu mất trả lời (tệp mới, mã tệp mới, nên thành MSG-CHUNG-03): đã có ở TC-04 E95 phần "tệp thứ ba".
- Đề nghị bị rút hoặc từ chối giữa hai lần bấm Gửi của cùng một hộp: cần ba người thao tác trong vài giây, không có vế đặc tả nào.
- Hai lần lưu rơi vào cùng một mili giây: không dựng được bằng test, không có vế đặc tả.
- Thẻ mở từ trước khi phát hành gửi thiếu phiên bản: API đã kiểm (TC-07 R73); giao diện bản cũ không dựng lại được.

## Vai trò lúc lưu trong câu báo (29/12/2026)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, mục 6 dòng 7, dòng 23, QT-24 a. Điều phối đã chọn phương án không đổi schema.

Cách làm (`finny_be/src/modules/access-control/role-at-save.ts`, `role-at-save.rules.ts`):

- Nhật ký không có cột vai trò. Lấy vai trò và ô quyền đang có, rồi bỏ đi mọi thay đổi có số thứ tự lớn hơn dòng lưu (dòng gán, gỡ vai trò; dòng bật, tắt ô ma trận).
- Quyền của việc: Thêm, Sửa, Xóa, Đổi chính sách theo thao tác của dòng; dòng Sửa có đổi trạng thái cần ô Xóa, trừ Kích hoạt hạng mục cần ô Sửa và năm tài chính cần ô Khóa kỳ hoặc Mở lại; lựa chọn của Tổng giám đốc, và việc Tổng giám đốc xác nhận hoặc từ chối, lấy vai trò Tổng giám đốc.
- Bản ghi của một pháp nhân xét vai trò ở pháp nhân đó. Xét mọi pháp nhân khi dòng nhật ký không cho biết người lưu làm ở đâu: bản ghi dùng chung, việc xác nhận, quy định đính kèm (sửa được từ pháp nhân khác), tài khoản riêng đổi theo cấp trên dùng chung. Riêng đổi mức kiểm soát và bỏ Khóa ghi sổ của tài khoản dùng chung thì chỉ xét Hoàn Long (FIN-02 QT-63 f). Nhiều vai trò cùng có quyền thì lấy theo thứ tự QT-24 a.
- Không tìm ra thì câu không nêu vai trò.
- Chỉ đọc khi lần lưu bị từ chối. Lần lưu thành công không thêm truy vấn.

Giới hạn: migration `20261218090000_fin13_amend_posted_permission` thêm ô quyền FIN-13 mà không ghi nhật ký, nên với lần lưu trước đó ô này được xem như đã bật. Các câu báo ở bảng dưới không dùng ô này. Khi xét mọi pháp nhân thì không biết người lưu làm ở pháp nhân nào, nên người giữ hai vai trò cùng có quyền ở hai pháp nhân được gọi theo QT-24 a.

Chưa có trong đặc tả: người rút đề nghị thêm nguồn tiền làm nguồn tiền đó mất đi; rút đề nghị không cần ô quyền nào. Câu MSG-CHUNG-10 khi đó lấy vai trò có ô Xóa, không có thì bỏ vai trò.

Bảng ảnh hưởng:

| Màn hình | Hàm gọi | Test chạy lại |
| --- | --- | --- |
| FIN-01, tên và mô tả vai trò | `role-definitions.service.ts` | `roles.e2e-spec.ts`; câu luôn nêu Quản trị, không dùng vai trò tìm được |
| FIN-01, phòng ban và hồ sơ nhân viên bị xóa (PR #251) | `department-versions.service.ts`, `employee-access.service.ts` | `departments`, `employees` trên bản ghép #247, #249, #251, #252. Phòng ban xét ô Xóa của FIN-01-HR; hồ sơ nhân viên xét vai trò Nhân sự (QT-23.1) |
| FIN-02, tài khoản | `account-versions.service.ts` | `accounts-versions.e2e-spec.ts` (E56, E57, E59 đổi kết quả), `accounts.e2e-spec.ts` |
| FIN-02, năm tài chính | `fiscal-year-writes.service.ts` | `fiscal-years.e2e-spec.ts` |
| FIN-02, chính sách, tham số, lựa chọn của Tổng giám đốc | `policy-writes.service.ts`, `control-setting-versions.service.ts` | `accounting-policies-versions.e2e-spec.ts`, `control-settings-versions.e2e-spec.ts` (E64 đổi kết quả) |
| FIN-02, chỉ tiêu, dòng nối, nghiệp vụ mẫu | `report-line-account-writes.service.ts`, `cash-flow-mapping-writes.service.ts`, `sample-entry-stale.service.ts` | `report-lines`, `cash-flow-mappings`, `sample-entries` |
| FIN-02, hạng mục chi phí | `expense-item-changes.service.ts` | `expense-items.e2e-spec.ts` |
| FIN-02, dòng tra MISA | `misa-account-writes.service.ts` | `misa-accounts.e2e-spec.ts` |
| FIN-02, tám danh mục của bảng 1 | `record-versions.service.ts` | `catalogue-versions-*.e2e-spec.ts`, `cash-source-versions.e2e-spec.ts` |
