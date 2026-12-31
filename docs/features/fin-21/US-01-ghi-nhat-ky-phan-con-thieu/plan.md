# Plan: US-01 Ghi nhật ký, phần còn thiếu so với đặc tả mới

Story: [US-01-ghi-nhat-ky-phan-con-thieu](US-01-ghi-nhat-ky-phan-con-thieu.md) (FIN-21-UC-01, TASK-1535). Case: [TC-01-ghi-nhat-ky-phan-con-thieu.md](TC-01-ghi-nhat-ky-phan-con-thieu.md).
Đặc tả: `finny-tai-lieu-ba/docs/r0-fin-21/01-ghi-nhat-ky.md@9fdb4da`, `quy-tac.md@9fdb4da`, `00-tong-quan.md@9fdb4da`.
Rà code ngày 30/12/2026 trên nhánh `feature/TASK-1399/fin-21-spec-plan` (bản `1b4c32c3`), đọc tĩnh, chưa chạy app.

Kit: `finny-claude-kit@23e3c27` (skill 02-plan, test-design, `rules/spec-source.md`, `lessons.md`). Theo luật của session điều phối, lượt này chỉ thêm hai tệp: bước cập nhật harness và `index.md` của skill 02-plan để session điều phối làm.

## 1. Việc phải làm

Story không có màn hình mới và không có route mới. Phần ghi nhật ký đã xong ở FIN-01 US-01 (TASK-1130). Việc của story là sửa các chỗ lệch tìm thấy ở hai bảng đối chiếu của mục 2 và 3.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Thêm thao tác Đăng xuất: `EAuditAction.Logout = 'LOGOUT'`. `POST /auth/logout` kết thúc phiên và ghi một dòng trong cùng một transaction: loại đối tượng `USER`, pháp nhân trống, không bản ghi, không phân hệ, không giá trị trước và sau, không pháp nhân liên quan. Kết thúc phiên bằng `updateMany` có điều kiện "phiên còn hoạt động"; không dòng nào đổi thì không ghi nhật ký | H01, E02, E03, E04, E05, E06, E07, E08, E09, E10, E11, E13, R01, R03, R04, R05 | `packages/shared/src/audit-log.ts`; `finny_be/src/modules/auth/auth.service.ts` (`logout`); `SessionsService` (thêm hàm nhận `tx`; bảng `sessions` vẫn chỉ đi qua service này); `audit-log.rules.ts` (`shapeAuditValues`); `audit-log.service.ts` (`composeLine`); `finny_be/test/login.e2e-spec.ts` |
| 2 | Dòng Đăng nhập mới ghi loại đối tượng `USER` thay cho `SESSION` | H03, H04, H05, H06, E16 | `auth.service.ts:430`; `login.e2e-spec.ts`, `auth.service.spec.ts` |
| 3 | In bản rà soát quyền ghi thao tác In (`PRINT`) thay cho Xuất; giá trị sau có tên bản in và điều kiện lọc | H08 | `access-review.service.ts` (`recordPrint`); `access-review.e2e-spec.ts` |
| 4 | Dòng Xuất của một danh sách ghi loại đối tượng `SCREEN` kèm tên màn hình (`after.screen`), điều kiện lọc và số dòng: danh mục tài khoản, bảng tra MISA, danh bạ đối tác. Tên màn hình lấy từ enum mới `EAuditScreen` ở `@finny/shared`, gồm cả ba giá trị `ledger-export.service.ts` đang ghi và `access-review` | H07, E14 | `account-reads.service.ts:123`, `misa-account-reads.service.ts:66`, `partners.service.ts:402`, `ledger-export.service.ts`, `access-review.service.ts`; test e2e ở Bảng ảnh hưởng |
| 5 | Dòng Xóa theo hạn lưu của nhật ký ghi loại đối tượng là loại dữ liệu bị xóa: thêm `EAuditObjectType.AuditLog = 'AUDIT_LOG'`, thay `SCREEN` ở `purgeBefore` | H09 | `packages/shared/src/audit-log.ts`; `audit-log.service.ts:248` |
| 6 | Số tài khoản của nguồn tiền (`accountNumber`) vào danh sách trường cá nhân: dòng mới lưu mã hóa như các số khác (DEC-002) | H26 | `PERSONAL_DATA_FIELDS` ở `packages/shared/src/audit-log.ts`; test e2e của nguồn tiền |
| 7 | Hàm đọc dùng chung `maskAuditValues(values, decrypt)`: trả giá trị trước, sau với mọi trường cá nhân chỉ còn 4 chữ số cuối, kể cả trường lồng bên trong và mảng; nhận cả giá trị mã hóa lẫn giá trị rõ của dòng cũ; không có tham số "xem đủ". `composeFieldDrafts` gọi hàm này thay cho đoạn che riêng. US-02, US-03, US-04 đọc giá trị qua hàm này | H25, H27, H28, E18, E19, E21, R10 | `audit-log.rules.ts`, `record-history.rules.ts`, `record-history.service.ts` |
| 8 | Câu E1 ở mọi màn ghi: rà các feature của FIN-02, FIN-03, FIN-13 có lỗi lưu đi qua `getErrorTextKey`; thêm test màn hình cho ba biểu mẫu đại diện. Đăng xuất gặp E1 theo quyết định kỹ thuật 3, giữ thông báo phiên kết thúc khi Back của TASK-1341 | H02, E01, E12, E22, R02, R11, R12, R13, R14, R15, R16, R17 | `finny_fe/src/lib/error-text.ts` (đã có); test ở `features/accounts`, `features/partners`, `features/journal`; `features/auth/hooks.ts`; `finny_fe/server/auth-routes.ts` |
| 9 | Test theo bảng: mỗi thao tác của Danh sách thao tác có đúng cột Giá trị trước, Giá trị sau; độ dài của mọi giá trị enum; trường bí mật gồm thông tin xác thực của kết nối | H18, E17, E20 | `audit-log.rules.spec.ts` |
| 10 | Test hồi quy cho phần đối chiếu thấy đã đúng, không sửa code sản phẩm: thêm test e2e chỗ chưa có, chạy lại test đang có | H10, H11, H12, H13, H14, H15, H16, H17, H19, H20, H21, H22, H23, H24, E15, R06, R07, R08, R09, R18, R19, R20 | `finny_be/test/audit-log.e2e-spec.ts` và test e2e của từng module |

Không có migration: cột `action` và `objectType` là chữ, giá trị mới chỉ thêm ở `@finny/shared`. Bản backend ngay trước đó chạy tiếp được vì không đọc các giá trị mới. Sau khi sửa `packages/shared` phải chạy `pnpm --filter @finny/shared build`.

Dòng nhật ký đã ghi không đổi được (trigger chỉ ghi thêm, chuỗi mã kiểm tra): các dòng Đăng nhập cũ vẫn mang `SESSION`, dòng in cũ vẫn mang `EXPORT`, dòng xuất cũ vẫn mang loại bản ghi, dòng nguồn tiền cũ vẫn có số tài khoản dạng rõ. US-02 khi hiện phải nhận cả hai dạng (ghi ở Case liên story đề xuất).

## 2. Bảng đối chiếu: Danh sách thao tác được ghi nhật ký

Nguồn: `quy-tac.md@9fdb4da`, mục Danh sách thao tác được ghi nhật ký. Bảng của đặc tả có 20 dòng (STT 1, 2, 3, 4, 6, 8 đến 19, 23, 24, 25), không phải 19 như story ghi. Cột "Nơi ghi" lấy bằng `git grep "EAuditAction\.<tên>"` trên `finny_be/src`, bỏ tệp `.spec.ts`. Cả backend có 199 nơi gọi `record` và 27 nơi gọi `recordRejection` (story ghi khoảng 148 và 26).

| STT | Thao tác | `EAuditAction` | Nơi ghi hiện có | Kết luận | Việc hoặc nơi nhận |
| ---: | --- | --- | --- | --- | --- |
| 1 | Thêm | `CREATE` | 61 chỗ ở mọi module FIN-01, FIN-02, FIN-03, FIN-13; tên gọi khác của đối tác ghi `PARTNER_ALIAS` | Đã có | Hồi quy |
| 2 | Sửa | `UPDATE` | 115 chỗ | Đã có. Lệch: duyệt một bước của yêu cầu đổi mã đối tác đang ghi `APPROVE`, đặc tả ghi Sửa (bảng Việc trên yêu cầu) | Giữ ghi Duyệt (quyết định kỹ thuật 5) |
| 3 | Xóa | `DELETE` | 39 chỗ; tên gọi khác ghi `PARTNER_ALIAS` | Đã có | Hồi quy |
| 4 | Ghi sổ | `POST` | `journal/journal-posting-audit.ts:51`, `journal/payroll-import-posting.service.ts:596` | Đã có | H17 |
| 6 | Hủy | `CANCEL` | `journal/journal-amend.service.ts:332`, `payroll-import-removal.service.ts:234`, `payroll-import-state.service.ts:104` | Đã có | H17 |
| 8 | Khóa kỳ | `LOCK_PERIOD` | `period-locks/period-lock.service.ts:225` | Đã có | H16 |
| 9 | Mở lại | `REOPEN` | `period-locks/period-reopen.service.ts:261`, loại đối tượng `ACCOUNTING_PERIOD` | Đã có | H16 |
| 10 | Đổi chính sách | `CHANGE_POLICY` | `accounting-policies/policy-writes.service.ts:49`, `control-settings/control-settings.service.ts:60`, `accounts/account-audit.ts` (mức kiểm soát lập tay của tài khoản) | Đã có | H14 |
| 11 | Xác nhận chênh lệch | `CONFIRM_DIFFERENCE` | `journal/balance-discrepancy-resolve.service.ts:120` (dòng chênh lệch), `journal/balance-recalculation.service.ts:210` (lượt Tính lại) | Đã có | H15 |
| 12 | Đăng nhập | `LOGIN` | `auth/auth.service.ts:430`, loại đối tượng `SESSION` | Còn thiếu một phần: loại đối tượng phải là "Tài khoản người dùng". Lần tự đăng nhập trong Lark thuộc phần chưa có code | Việc 2. Đăng nhập trong Lark: FIN-04 (TASK-1404) |
| 13 | Xuất | `EXPORT` | 10 chỗ: `access-review`, `accounts`, `misa-accounts`, `partners`, `journal/ledger-export`, `journal/misa-export-writer`, `journal/misa-exports`, `journal/payroll-import-reads`, `journal/journal-attachments.service.ts:220`, `journal/balance-reconciliation-read.service.ts:190` | Còn thiếu một phần: ba chỗ ghi loại đối tượng là loại bản ghi thay cho "Màn hình". Hai chỗ cuối ghi Xuất khi tải một tệp đính kèm, đặc tả không có dòng này. Xuất nhật ký và xuất Kho tệp chưa có code | Việc 4. Tải tệp đính kèm: US-07. Xuất nhật ký: US-03. Xuất Kho tệp: US-09 |
| 14 | Xóa theo hạn lưu | `RETENTION_PURGE` | `audit-log.service.ts:248` (nhật ký, `SCREEN`), `scheduler/retention-job.service.ts` (lần đăng nhập, phiên, đề nghị đổi tài khoản, dữ liệu cá nhân của hồ sơ) | Còn thiếu một phần: dòng của nhật ký ghi `SCREEN` thay cho loại dữ liệu bị xóa | Việc 5. Phần còn lại của xóa theo hạn lưu: US-13 |
| 15 | Hiện | `REVEAL` | `employees/employee-reads.service.ts:195`, `employees/payroll/payroll-request-reads.service.ts:52`, `partners/partners.service.ts:826`, `cash-sources/cash-source-reads.service.ts:96` | Đã có cho hồ sơ nhân viên, đề nghị đổi tài khoản, đối tác. Tải tệp Excel gốc của lượt nhập đối tác chưa có code (`partner-import.view.ts:318`, `hasSourceFile: false`). Nút Hiện ở nguồn tiền có trong code, bảng này của đặc tả không nêu: giữ | Tệp Excel gốc: FIN-03, chưa có story nhận, báo session điều phối |
| 16 | Bị từ chối | `REJECTED` | `AuditLogService.recordRejection`, 27 nơi gọi | Đã có | H10, H11, E15, R06 |
| 17 | Khôi phục sao lưu | `BACKUP_RESTORE` | Không có nơi ghi | Phần chưa có code | US-13 |
| 18 | Khóa khẩn | `EMERGENCY_LOCK` | `users/user-locks.service.ts:150` | Đã có | Hồi quy |
| 19 | Khóa tạm | `TEMP_LOCK` | `auth/temporary-lock.service.ts:71`, loại đối tượng `USER` | Đã có. Lệch nhỏ: dòng gắn bản ghi là tài khoản khi email khớp một người dùng, đặc tả xếp Khóa tạm vào dòng không gắn bản ghi | Giữ như code (chủ dự án duyệt 30/12/2026) |
| 23 | Sửa bút toán đã ghi sổ | `AMEND_POSTED` | `journal/journal-amend.service.ts:248` | Đã có | H13, R08 |
| 24 | Đăng xuất | Chưa có | `auth.service.ts:275` kết thúc phiên, không ghi nhật ký | Còn thiếu | Việc 1 |
| 25 | In | `PRINT` | Không có nơi ghi. Bản in rà soát quyền đang ghi `EXPORT` (`access-review.service.ts:77`) | Còn thiếu | Việc 3. In báo cáo ngoại lệ: US-15 |

Việc trên tệp (A6) và việc trên yêu cầu xác nhận (A8) ghi bằng Thêm, Sửa, Xóa:

| Việc | Nơi ghi hiện có | Kết luận | Nơi nhận |
| --- | --- | --- | --- |
| Tải tệp lên, gắn, sửa, gỡ tệp của bút toán | `journal-attachments.service.ts`, loại đối tượng `JOURNAL_ENTRY_ATTACHMENT`, `STORED_FILE` | Có một phần; chưa tách Tệp đính kèm và Liên kết tệp | US-06, US-07, US-08 |
| Đưa vào lưu trữ, hủy tệp, đánh dấu Không đọc được | Không có | Phần chưa có code | US-09, US-10, US-07 |
| Gửi, quyết định yêu cầu xác nhận | `approvals/approvals.service.ts`, loại đối tượng `APPROVAL_REQUEST` | Đã có | US-11 đối chiếu chi tiết |
| Gửi, duyệt, từ chối, rút yêu cầu đổi mã đối tác | `partners/partner-code-changes.service.ts`, loại đối tượng `PARTNER_CODE_CHANGE` | Đã có; bước duyệt ghi `APPROVE` | Quyết định kỹ thuật 5 |

Giá trị của `EAuditAction` có trong code mà đặc tả mới không nhắc: `UNPOST` (không nơi ghi), `REVERSE` (`journal-posting.service.ts:283`), `APPROVE` (`partner-code-changes.service.ts:458`, `partner-merge-suggestions.service.ts:416`), `LEDGER_MISMATCH` (`period-history.service.ts`), `JOB_FAILED` (`job-failure.service.ts:52`, `monthly-report-job.service.ts:92`). Giữ nguyên, không gỡ. Tên hiển thị: BA đã trả lời issue #133 và đưa vào đặc tả v2.51 (`quy-tac.md@764e741`, STT 7, 26, 27, 28): "Duyệt", "Ghi đảo", "Lệch sổ", "Việc chạy hỏng". `UNPOST` không có trong danh sách và không có nơi ghi.

## 3. Bảng đối chiếu: Dữ liệu của một dòng nhật ký

Nguồn: `01-ghi-nhat-ky.md@9fdb4da`, mục Thông tin lưu. Cột của bảng `audit_logs` ở `finny_be/prisma/schema.prisma`, model `AuditLog`.

| Trường | Cột | Nơi ghi | Kết luận | Việc hoặc nơi nhận |
| --- | --- | --- | --- | --- |
| 1. Thời điểm | `occurredAt` | `writeLines`: `new Date()`, một thời điểm cho các dòng của một lần ghi | Đã có. Hiện theo giờ Việt Nam là việc của nơi hiển thị | US-02 |
| 1a. Số thứ tự | `seq` | `audit_log_head`, tăng trong transaction của nơi gọi | Đã có | Hồi quy: E01, E02, E08 của TC-01 FIN-01 |
| 1b. Mã kiểm tra dòng | `hash` `Char(64)` | `computeAuditHash` | Đã có | Hồi quy: H07, E05, E07 của TC-01 FIN-01 |
| 2. Pháp nhân | `companyId` | Nơi gọi đưa vào; đăng nhập luôn trống; Bị từ chối lấy pháp nhân của bản ghi, không có thì pháp nhân đang làm việc (`recordRejection`) | Đã có. Đăng xuất chưa có | Việc 1 |
| 2a. Pháp nhân liên quan | `relatedCompanyIds` | Các dòng trên tài khoản người dùng, khóa tạm, Bị từ chối của người không làm việc ở pháp nhân nào | Đã có | Hồi quy: H06 của TC-01 FIN-01 |
| 3. Người thao tác | `actorId` | `IAuditContext.actorId`; việc hệ thống tự chạy để trống | Đã có | Hồi quy: H05 của TC-01 FIN-01 |
| 3a. Người chạy lệnh, văn bản | `runBy` | `admin-command.service.ts:86` ("họ tên, văn bản số ngày"), `seed-update.service.ts:124`, `initial-setup.service.ts:169` | Đã có cho lệnh quản trị dựng sẵn và cài đặt. Khôi phục sao lưu thuộc phần chưa có code | US-13 |
| 4. Thao tác | `action` `VarChar(50)` | `assertKnown` từ chối giá trị ngoài `EAuditAction` | Đã có; thiếu Đăng xuất | Việc 1, 9 |
| 5. Phân hệ | `module` `VarChar(20)` | Nơi gọi đưa vào; `EAuditModule` có `FIN-01-HR` | Đã có | Hồi quy |
| 6. Loại đối tượng | `objectType` `VarChar(63)` | Nơi gọi đưa vào; `assertKnown` từ chối giá trị ngoài `EAuditObjectType` | Còn thiếu một phần: Đăng nhập (`SESSION`), Xuất của ba danh sách, Xóa theo hạn lưu của nhật ký (`SCREEN`) chưa đúng dòng 6; Bị từ chối và Khóa tạm đã đúng; Khôi phục sao lưu ("Bản sao lưu") chưa có code | Việc 2, 4, 5. Bản sao lưu: US-13 |
| 7. Bản ghi bị tác động | `objectId` | Nơi gọi đưa vào; đăng nhập luôn trống. Hệ thống chưa kiểm tra bản ghi có tồn tại khi ghi | Đã có, trừ việc kiểm tra tồn tại | Quyết định kỹ thuật 6 |
| 8. Giá trị trước | `before` | `prepareAuditValues` bỏ trường bí mật, mã hóa trường cá nhân; `shapeAuditValues` bỏ giá trị không thuộc thao tác | Đã có. Số tài khoản nguồn tiền chưa nằm trong danh sách trường cá nhân | Việc 6, 7 |
| 9. Giá trị sau | `after` | Như trên | Như trên | Việc 6, 7 |
| 10. Địa chỉ IP | `ip` | `composeAuditContext`: `request.ip` | Đã có | Hồi quy: H01 của TC-01 FIN-01 |
| 11. Trình duyệt, thiết bị | `userAgent` | `composeAuditContext`: tiêu đề `user-agent` nguyên văn | Đã có. Đổi thành "Chrome trên Windows" là việc của nơi hiển thị | US-02 |
| 12. Mã truy vết | `traceId` `VarChar(64)` | `request.auditTraceId`, một mã cho một request | Đã có | Hồi quy: H03 của TC-01 FIN-01 |
| 13. Nguồn | `source` (enum `AuditSource`) | `composeAuditContext` ghi `USER`; `composeSystemAuditContext` ghi `SETUP`, `SCHEDULE`, `ADMIN_COMMAND`. Dòng hệ thống ghi trong một request của người dùng dùng ngữ cảnh của request nên mang `USER` | Đã có bốn giá trị. `BACKUP_RESTORE` có trong enum, chưa có nơi ghi | US-13 |

## 4. Quyết định kỹ thuật

Chủ dự án đã duyệt cả tám dòng ngày 30/12/2026.

| # | Quyết định | Lý do | Trạng thái |
| --- | --- | --- | --- |
| 1 | Số cá nhân tiếp tục lưu đủ và mã hóa trong nhật ký (DEC-002), che 4 chữ số cuối ở lúc đọc bằng một hàm dùng chung. Đặc tả ghi "Khi ghi dòng, hệ thống lưu các số này ở dạng che (chỉ 4 chữ số cuối)" | Dòng đã ghi không sửa được, nên đổi cách lưu chỉ áp cho dòng mới và tạo hai dạng dữ liệu. Kết quả người dùng thấy giống đặc tả: không màn hình, lịch sử hay tệp xuất nào có số đủ, không có nút Hiện. Cách che dùng lại hàm đang có (`maskPersonalNumber`, `maskAccountNumber`) | Chủ dự án duyệt 30/12/2026: theo đề xuất |
| 2 | Dòng cũ không đổi: Đăng nhập cũ mang `SESSION`, bản in cũ mang `EXPORT`, dòng xuất cũ mang loại bản ghi, dòng nguồn tiền cũ có số tài khoản dạng rõ. Không viết migration sửa dữ liệu nhật ký. Nơi hiển thị nhận cả hai dạng; hàm đọc che cả giá trị rõ | Trigger chỉ ghi thêm và chuỗi mã kiểm tra không cho sửa dòng. Số tài khoản nguồn tiền dạng rõ vẫn nằm trong database ở các dòng cũ: rủi ro ghi ở mục 9 | Chủ dự án duyệt 30/12/2026 |
| 3 | Đăng xuất gặp lỗi ghi nhật ký: backend hủy cả việc kết thúc phiên và trả `AUDIT_LOG_WRITE_FAILED`; máy chủ frontend không xóa cookie; màn hình hiện câu E1, người dùng vẫn ở trong Finny và bấm lại được. Hiện tại `useLogoutMutation` rời phiên ở `onSettled`, tức cả khi lỗi | Theo E1: "Hệ thống hủy toàn bộ thao tác, dữ liệu không đổi". Phương án khác: vẫn cho rời phiên để người dùng không bị giữ lại, chấp nhận thiếu một dòng Đăng xuất | Chủ dự án duyệt 30/12/2026: làm theo E1 |
| 4 | Tên màn hình của dòng Xuất, In lưu ở `after.screen` bằng một khóa của enum `EAuditScreen` (`@finny/shared`); loại đối tượng là `SCREEN`. Dòng Bị từ chối không gắn bản ghi tiếp tục lưu đường dẫn ở `after.path` | Cột `objectType` giới hạn trong `EAuditObjectType`; tên hiển thị đổi theo ngôn ngữ nên không lưu chữ tiếng Việt. US-02 đổi khóa và đường dẫn thành tên màn hình | Dev quyết, báo để biết |
| 5 | Bước duyệt yêu cầu đổi mã đối tác đang ghi `APPROVE`; đặc tả ghi "Duyệt, từ chối, rút yêu cầu đổi mã đối tác: Sửa". Giữ như code đang có | Đổi tên thao tác chạm lịch sử yêu cầu đổi mã và test của FIN-03; `APPROVE` còn dùng cho đề xuất gộp đối tác, đặc tả không nêu | Chủ dự án duyệt 30/12/2026: giữ ghi Duyệt (`APPROVE`), không đổi sang Sửa; BA được hỏi tên hiển thị ở câu hỏi 1 |
| 6 | Không thêm bước đọc database để kiểm tra bản ghi bị tác động có tồn tại ở `record`. Đặc tả: "Khi ghi, hệ thống kiểm tra bản ghi bị tác động có tồn tại" | Mỗi nơi gọi ghi dòng nhật ký trong cùng transaction với chính bản ghi đó; loại đối tượng đã được kiểm với danh sách. Thêm một lần đọc cho mỗi dòng làm mọi lệnh ghi chậm hơn và dòng Xóa ghi sau khi xóa thì không kiểm được | Chủ dự án duyệt 30/12/2026: không thêm bước kiểm tra |
| 7 | Dòng Đăng xuất để trống Phân hệ và Pháp nhân liên quan, như dòng Đăng nhập | Đặc tả chỉ nêu "phân hệ và bản ghi bị tác động: trống khi đăng nhập"; đăng xuất cùng loại | Chủ dự án duyệt 30/12/2026: để trống, không hỏi BA |
| 8 | Việc 5 sửa một dòng ở `purgeBefore`, đoạn code mà US-13 (anh Trung Kiên) cũng làm tiếp. US-01 chỉ đổi loại đối tượng của dòng nhật ký, không đổi cách xóa | Tiêu chí thứ ba của story nêu Xóa theo hạn lưu; `out_of_scope` lại giao xóa theo hạn lưu cho US-13 | Chủ dự án duyệt 30/12/2026: US-01 sửa dòng này |

## 5. Bug QC và hành vi đang có trên cùng màn

Theo `rules/spec-source.md`, mục Task cũ và bug QC đã sửa. Tìm bằng tên task `[Bug]` trên Tasky (dự án FINY, 454 task, đọc ngày 30/12/2026) và `git log` của các tệp sắp sửa. Sau `/work` chạy lại test của bốn bug dưới đây.

| Bug QC | Đã sửa hành vi gì | Commit | Ở story này |
| --- | --- | --- | --- |
| TASK-1341 Đăng xuất: không hiện thông báo phiên đã kết thúc khi bấm Back sau khi đăng xuất | `useLogoutMutation` ghi nhớ phiên đã kết thúc ở `onSettled` rồi mới rời phiên | `7a5205c8` (case ở TC-13 FIN-01) | Việc 8 chạm đúng đoạn này. Đăng xuất thành công giữ nguyên (E01). Đăng xuất gặp E1 thì không ghi nhớ phiên kết thúc: theo E1 của đặc tả mới, chủ dự án duyệt quyết định 3 ngày 30/12/2026 |
| TASK-1522 Rà soát quyền: bản in thiếu ngày giờ in và người in, thừa mục ngoài bảng | Bản in chỉ gồm bảng, có thời điểm và người in | `98412a7a` | Việc 3 chỉ đổi thao tác của dòng nhật ký từ Xuất sang In, không đổi nội dung bản in; chạy lại test của bug |
| TASK-1416 Chi tiết người dùng: không hiện thẻ Lịch sử thay đổi | Thẻ hiện lại | Xem TC-06 FIN-01 | Việc 7 đổi nơi đặt đoạn che; chạy lại case (H28) |
| TASK-1459 Lịch sử thay đổi hồ sơ nhân viên: vẫn lọc khi khoảng ngày không hợp lệ | Bỏ bộ lọc ngày khi từ ngày sau đến ngày | `d278ad42` | Không chạm; chạy lại cùng H28 |

Không bản sửa bug QC nào bị đặc tả mới đảo lại, trừ một điểm ở TASK-1341 mà chủ dự án đã duyệt theo E1 (quyết định kỹ thuật 3). Hành vi đang có khác, không đến từ bug QC:

| Hành vi đang có | Nguồn | Đặc tả mới | Xử lý |
| --- | --- | --- | --- |
| Câu "Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại" và mã `AUDIT_LOG_WRITE_FAILED` (v2.39) | H10, H11, R07 của TC-01 FIN-01 | E1 giữ nguyên câu | Giữ; thêm case cho FIN-02, FIN-03, FIN-13 |
| Lịch sử thay đổi nêu tên người chạy lệnh thay cho "Hệ thống" | Commit `7f0de29b` | Dòng "Người chạy lệnh dựng sẵn hoặc khôi phục sao lưu" | Giữ; hồi quy H22 |
| Việc 00:00 chờ lệnh đổi tên rồi mới lấy khóa nhật ký | Commit `0bd9a7e3` | Không nêu | Giữ; việc 1 không đổi thứ tự lấy khóa của các nơi ghi khác |
| Lịch sử thay đổi của người dùng, vai trò, hồ sơ nhân viên che số cá nhân | TASK-1358, TASK-1384 | Dòng "Số bị che" | Giữ kết quả; việc 7 chỉ đổi nơi đặt đoạn che |
| Tải tệp đính kèm của bút toán và của dòng chênh lệch ghi một dòng Xuất trên `STORED_FILE` | `journal-attachments.service.ts:220`, `balance-reconciliation-read.service.ts:190` | "Thao tác chỉ xem thì không sinh dòng nhật ký, trừ bốn thao tác Hiện, Bị từ chối, Đăng xuất và In" | Khác đặc tả mới. Không đổi ở story này; giao US-07 quyết |
| Nút Hiện số tài khoản ở màn Nguồn tiền ghi dòng Hiện | `cash-source-reads.service.ts:96` | Dòng STT 15 không nêu nguồn tiền; dòng "Số bị che" nêu "Số đầy đủ chỉ nằm trên ... màn hình nguồn tiền" | Giữ |
| Đăng xuất luôn về trang Đăng nhập, kể cả khi lời gọi lỗi | `features/auth/hooks.ts`, TC-02 FIN-01 | E1 | Quyết định kỹ thuật 3 |

## 6. Bảng ảnh hưởng

Tìm bằng `git grep` ngày 30/12/2026.

| Thay đổi | Lệnh tìm | Nơi dùng chung bị chạm | Kiểm lại |
| --- | --- | --- | --- |
| Loại đối tượng của Đăng nhập | `git grep "EAuditObjectType.Session\|EAuditAction.Login"` | `scheduler/monthly-report-job.service.ts:99` (bỏ dòng Đăng nhập theo thao tác, không theo loại đối tượng); `scheduler/report-change.rules.ts:21`; `access-review/session-review.service.ts`, `profile/profile.service.ts:152` (dòng Sửa trên phiên, không đổi); test `login.e2e-spec.ts`, `login-alert.e2e-spec.ts`, `resigned-access.e2e-spec.ts`, `audit-log.e2e-spec.ts`, `auth.service.spec.ts` | Báo cáo hằng tháng của FIN-01 vẫn không đếm Đăng nhập, Đăng xuất |
| Thao tác Đăng xuất | `git grep "sessions.end(\|SessionEndReason.LOGOUT"`; `git grep -l "auth/logout" finny_be/test` | `auth.service.ts:249`, `:276`; `SessionsService`; test `login.e2e-spec.ts`, `session-check.e2e-spec.ts`, `profile.e2e-spec.ts`, `access-review.e2e-spec.ts`; `finny_fe/server/auth-routes.ts:93`; `features/auth/hooks.ts`, `use-logout-question.ts` | Đăng xuất khi có biểu mẫu chưa lưu (FIN-01 UC 4.1); hai người dùng chung trình duyệt (FIN-01 US-17) |
| Thao tác và loại đối tượng của Xuất, In | `git grep -l "EAuditAction.Export"` | Test `accounts.e2e-spec.ts`, `misa-accounts.e2e-spec.ts`, `partner-export.e2e-spec.ts`, `ledger-books.e2e-spec.ts`, `access-review.e2e-spec.ts`; không đổi: `misa-exports`, `payroll-imports`, `journal-amend`, `balance-reconciliation` | Báo cáo hằng tháng của FIN-01 có đọc dòng Xuất, In và Xóa theo hạn lưu gắn pháp nhân: thêm tên "màn hình", "nhật ký truy cập", "xuất", "in" ở `report-change.rules.ts`; dòng Đăng xuất bị loại cùng Đăng nhập (`NOT_REPORTED_ACTIONS`) |
| Danh sách trường cá nhân | `git grep "PERSONAL_DATA_FIELDS"`; `git grep -ln accountNumber finny_be/src/modules/{audit-log,approvals,scheduler}` | `audit-log.rules.ts` là nơi duy nhất đọc danh sách; không module nào khác đọc `accountNumber` từ giá trị trước, sau của nhật ký. `/work` tìm lại trong `cash-sources` và `access-control/stale-record.service.ts` trước khi sửa | Màn Nguồn tiền, yêu cầu xác nhận về nguồn tiền (FIN-02 US-03) |
| Hàm che lúc đọc | `git grep "maskPersonalNumber\|composeFieldDrafts"` | `record-history.rules.ts`, `record-history.service.ts`, `user-history.rules.ts`, `role-history.rules.ts` | Lịch sử thay đổi của sáu loại bản ghi đang có |
| Câu E1 ở hộp Khóa kỳ, Mở lại kỳ, Kiểm tra sổ (phát hiện ở `/work`) | `git grep "isFailedMidway\|WRITE_ERROR_CASES"` | `features/fiscal-year/period-error-text.ts`; bảng `WRITE_ERROR_CASES` dùng cho 15 màn FIN-02 | FIN-02 US-05: H30 |
| Câu E1 ở lệnh ghi bút toán và lần nhập lương (phát hiện ở `/work`) | `git grep "formatJournalErrorCode"` | `features/journal/issue-text.ts`; `entry-actions/use-refused-texts.ts`, `journal-amend`, `payroll-import` | FIN-13: H31 |
| Dòng Đăng xuất và báo cáo hằng tháng của FIN-01 | `git grep "EAuditAction.Login" finny_be/src/modules/scheduler` | `monthly-report-job.service.ts`, `monthly-report.rules.ts` (`NOT_REPORTED_ACTIONS`), `report-change.rules.ts` | FIN-01 US-09: H29 |
| Loại đối tượng `AUDIT_LOG` | `git grep "RetentionPurge"` | `audit-log.service.ts:248`, `scheduler/retention-job.service.ts`, `scheduler/report-change.rules.ts` | Việc 02:00 và dòng của báo cáo hằng tháng |

## 7. Case liên story đề xuất

Không tự tạo `TC-lien-story.md`. Đề xuất để session điều phối gom:

| # | Story liên quan | Case |
| --- | --- | --- |
| 1 | US-02 | Màn Nhật ký hiện "Tài khoản người dùng" cho cả dòng Đăng nhập cũ (`SESSION`) và mới (`USER`); ô lọc Loại đối tượng chọn "Tài khoản người dùng" ra cả hai |
| 2 | US-02, US-03 | Dòng in rà soát quyền cũ (`EXPORT`) và mới (`PRINT`) đều hiện "Màn hình: Rà soát quyền"; dòng Xuất cũ mang loại bản ghi vẫn hiện được tên |
| 3 | US-02, US-03, US-04 | Số tài khoản nguồn tiền ở dòng cũ (dạng rõ) và dòng mới (mã hóa) đều chỉ hiện 4 chữ số cuối ở chi tiết dòng, Lịch sử thay đổi và tệp xuất |
| 4 | US-02 | Ô lọc Thao tác có Đăng xuất; dòng Đăng xuất hiện Pháp nhân "Dùng chung", Bản ghi bị tác động trống |
| 5 | US-13 | Kiểm chuỗi hằng đêm chạy qua ranh giới giữa dòng của bản cũ và dòng của bản này không báo lệch; dòng Xóa theo hạn lưu mang `AUDIT_LOG` |
| 6 | US-14 | Dòng Đăng xuất không vào báo cáo ngoại lệ hằng tháng (STT 24) |
| 7 | US-07 | Tải tệp đính kèm có còn ghi dòng Xuất hay không, sau khi US-07 quyết |
| 8 | US-11 | Gửi yêu cầu xác nhận về nguồn tiền: số tài khoản trong nội dung yêu cầu lưu mã hóa ở dòng Thêm trên yêu cầu xác nhận |

## 8. Yêu cầu chung của phân hệ

Nguồn: `00-tong-quan.md@9fdb4da`, mục Yêu cầu chung.

| STT | Yêu cầu | Ở story này |
| ---: | --- | --- |
| 1 | Thời gian theo giờ Việt Nam | Đã có nhờ cơ chế chung: `occurredAt` lưu thời điểm tuyệt đối, nơi hiển thị đổi sang giờ Việt Nam. Story không hiện thời điểm. Mốc 01/01 của xóa theo hạn lưu: US-13 |
| 2 | Theo Quy ước giao diện chung | Không áp dụng: không có màn hình mới. Câu E1 hiện bằng thành phần báo lỗi đang có của từng biểu mẫu |
| 3 | Trình duyệt | Chỉ cam kết Chrome (chủ dự án). Case UI và Responsive chạy trên Chrome |
| 4 | Tệp đính kèm tối đa 20 MB | Không áp dụng: story không có ô tệp |
| 5 | Việc chạy theo lịch chạy bù | Không áp dụng: story không thêm việc chạy theo lịch. Việc 5 chỉ đổi loại đối tượng của dòng do việc 02:00 ghi |
| 6 | Dòng nhật ký ghi cùng giao dịch với thao tác; màn Nhật ký lọc 7 ngày, 50 dòng | Vế một: đã có nhờ `AuditLogService.record(tx, ...)`; việc 1 làm riêng cho Đăng xuất (H01, R01). Vế hai: US-02 |
| 7 | Đang tải và mất kết nối | Không áp dụng: không có lần đọc mới, không có tải tệp. Đăng xuất mất kết nối giữ hành vi đang có của FIN-01 |
| 8 | Nút của biểu mẫu, MSG-CHUNG-37 | Đã có nhờ cơ chế chung: hỏi trước khi đăng xuất lúc biểu mẫu chưa lưu (`use-logout-question.ts`, `useFormLeave`, `LeaveGuard`); story không viết lại |
| 9 | Hai người cùng làm một việc | Không áp dụng theo câu chữ (áp cho Tệp đính kèm, Kho tệp, báo cáo ngoại lệ, sự cố). Việc 1 vẫn có case bấm Đăng xuất hai lần chỉ ghi một dòng (E06) |
| 10 | Nút mờ và đổi chữ "Đang xử lý…" | Không áp dụng: Đăng xuất không nằm trong danh sách nút của dòng này |
| 11 | Giới hạn ô nhập chữ nhiều dòng | Không áp dụng: story không có ô nhập |

Cơ chế dùng chung của `lessons.md` (`SessionGate`, `useKeptRead`, `useFormLeave`, `LeaveGuard`, `ReadGateDialog`, `ChoiceReadNotice`, `refreshAfterWrite`, `useOpenDialog`, `LimitedInput`): story không có màn hình hay lần đọc mới nên không dùng thêm cơ chế nào; phần Đăng xuất chạm `SessionGate` và `LeaveGuard` đang có, không viết lại.

## 9. Rủi ro

| Rủi ro | Mức | Cách giảm |
| --- | --- | --- |
| Đăng xuất bắt đầu lấy khóa `audit_log_head`, xếp hàng cùng mọi lệnh ghi; đăng xuất chậm hơn khi sổ đang ghi | Vừa | Transaction ngắn, chỉ `updateMany` phiên và một dòng nhật ký; case E09 |
| Số tài khoản nguồn tiền dạng rõ còn trong các dòng nhật ký cũ | Vừa | Hàm đọc che cả dạng rõ; ghi vào Quyết định kỹ thuật 2 để chủ dự án biết |
| Đổi thao tác và loại đối tượng của dòng Xuất, In làm vỡ test e2e của FIN-01, FIN-02, FIN-03, FIN-13 | Vừa | Bảng ảnh hưởng đã liệt kê từng tệp test; sửa cùng lần |
| Hàm đọc phải phân biệt giá trị mã hóa và giá trị rõ | Vừa | Dựa vào định dạng bản mã của `PiiCipherService`; case E18, R10 |
| Đăng xuất khóa dòng phiên rồi mới khóa `audit_log_head`; sửa người dùng (`user-edits.service.ts`) khóa theo thứ tự ngược. Hai việc cùng lúc trên một người dùng có thể bị Postgres hủy một bên | Thấp | Thứ tự này đã có sẵn ở `profile.service.ts`; bên bị hủy nhận lỗi và bấm lại. Ghi lại để theo dõi |
| Trong lúc triển khai, backend mới chạy với máy chủ frontend cũ: đăng xuất gặp E1 vẫn bị xóa cookie trong khi phiên còn mở ở backend tới khi hết hạn | Thấp | Triển khai máy chủ frontend cùng lượt với backend; ghi vào ghi chú release |
| US-13 và US-01 cùng sửa `audit-log.service.ts` | Thấp | Quyết định kỹ thuật 8; story vào `develop` sau thì rebase |

## 10. Chỗ story cần sửa

Không tự sửa tệp story; báo session điều phối.

| # | Chỗ | Hiện ghi | Theo đặc tả hoặc code |
| --- | --- | --- | --- |
| 1 | `in_scope`, tiêu đề index | "19 thao tác" | Bảng của đặc tả có 20 dòng |
| 2 | `feasibility.gaps` | "Khoảng 148 nơi gọi `record` và 26 nơi gọi `recordRejection`" | 199 và 27 (không tính tệp test) |
| 3 | `acceptance_criteria` thứ ba và `out_of_scope` | Tiêu chí nêu Xóa theo hạn lưu; `out_of_scope` giao xóa theo hạn lưu cho US-13 | Cần ghi rõ: US-01 chỉ sửa loại đối tượng của dòng |
| 4 | `in_scope` | Chưa nêu thao tác In của bản rà soát quyền đang ghi bằng Xuất | Thêm vào phạm vi (việc 3) |
| 5 | `feasibility.gaps` | Chưa nêu số tài khoản nguồn tiền đang lưu dạng rõ trong nhật ký | Thêm (việc 6) |
| 6 | `test-plan.md`, dòng US-01 | "loại đối tượng Tệp đính kèm và Liên kết tệp" | Hai loại này thuộc US-06 đến US-10 theo `out_of_scope` của story |

## 11. Ước lượng

Một session `/work` kèm `/release`, như `index.md` đã ghi. Thêm tối đa một session nếu việc 4 làm vỡ nhiều test e2e hơn Bảng ảnh hưởng.

Trước khi báo xong: `pnpm lint`, `pnpm prettier`, `pnpm type-check`, `pnpm test` ở `finny_be`; `pnpm test:ci`, `pnpm i18n:check` ở `finny_fe`; `pnpm --filter finny-be test:e2e` vì story sửa auth.

## 12. Đặc tả v2.51 so với bản đã làm

BA đẩy đặc tả FIN-21 v2.51 ngày 30/12/2026 (`finny-tai-lieu-ba@764e741`; đọc lại ngày 31/12/2026 ở `main@7957848`, phần FIN-21 không đổi thêm). So với `9fdb4da` trong phạm vi story:

| # | Chỗ đổi | Nguồn | So với code ở PR #270 | Việc |
| --- | --- | --- | --- | --- |
| 1 | Thêm bốn thao tác vào Danh sách: STT 7 Duyệt (duyệt một bước của yêu cầu đổi mã, xác nhận gộp đối tác; từ chối, rút vẫn ghi Sửa), 26 Ghi đảo, 27 Lệch sổ, 28 Việc chạy hỏng | `quy-tac.md@764e741`, Danh sách thao tác được ghi nhật ký | Khớp với quyết định kỹ thuật 5 (giữ ghi Duyệt). Danh sách nay có 24 thao tác | Không sửa code; H36 |
| 2 | Lệch sổ: giá trị trước Trống, giá trị sau Có | STT 27 | Lệch: `period-history.service.ts` ghi mã kiểm tra sổ cũ ở giá trị trước | Đã sửa (chủ dự án duyệt 31/12/2026): giá trị trước để trống; mã kiểm tra sổ lúc khóa chuyển sang giá trị sau (`lockedLedgerHash`) cạnh mã hiện tại, để nhật ký không mất dấu vết. H35 |
| 3 | "Dòng Khóa tạm, Xóa theo hạn lưu, Khôi phục sao lưu để trống cột này" (cột Phân hệ) | `01-ghi-nhat-ky.md@764e741`, bảng dòng 5; `quy-tac.md@764e741`, dòng Xem giá trị trước, giá trị sau | Lệch ở hai nơi: dòng Khóa tạm ghi FIN-01 (`temporary-lock.service.ts`); dòng Xóa theo hạn lưu của dữ liệu cá nhân trên hồ sơ nhân viên ghi FIN-01-HR (`retention-job.service.ts`). Các dòng Xóa theo hạn lưu khác đã để trống | Đã sửa (chủ dự án duyệt 31/12/2026): hai dòng để trống Phân hệ. H33, H34 |
| 4 | Dòng để trống cột Phân hệ: ai có Xem FIN-21 và thấy dòng thì xem được giá trị | `00-tong-quan.md@764e741`; issue #135 | Không thuộc story (quyền đọc ở US-02). Dòng Đăng nhập, Đăng xuất của story để trống Phân hệ nên theo luật này | US-02 |
| 5 | Cột Bản ghi bị tác động giữ mã, số và tên lúc ghi dòng | `quy-tac.md@764e741`, dòng Bản ghi bị tác động; issue #137 | Không thuộc story: US-02 đã thêm cột `objectLabel` | US-02 |
| 6 | E1 thêm câu "Dữ liệu đã nhập vẫn giữ trên biểu mẫu" | `01-ghi-nhat-ky.md@764e741`, E1 | Khớp: R13, R15, E22 đã kiểm dữ liệu còn nguyên | Không sửa |
| 7 | Nơi hiện câu báo: lỗi của cả việc hiện trong hộp thông báo có nút "Đóng" | `00-tong-quan.md@764e741` | Đăng xuất gặp E1 đã hiện trong hộp có nút "Đóng". Biểu mẫu Sửa đối tác hiện E1 ở khung báo lỗi đầu biểu mẫu, là cách đang có của FIN-03 | Không sửa ở story này; nêu để US-02 và FIN-03 biết |
| 8 | Dòng Ghi sổ: giá trị trước "Trạng thái: Nháp", giá trị sau "Trạng thái: Đã ghi sổ" và số bút toán | `quy-tac.md@764e741`, dòng Ghi sổ bút toán | Chưa đối chiếu với nơi ghi của FIN-13 | Nêu cho session điều phối; ngoài việc đã duyệt của story |

Câu trả lời của BA cho ba câu hỏi của story: câu 1 thành issue #133, đã trả lời (dòng 1 ở trên). Câu 2 và 3 chủ dự án đã chốt không hỏi; bản v2.51 không nói khác.
