# Plan: Hồ sơ nhân viên, đề nghị đổi tài khoản nhận lương, nghỉ việc, làm việc lại và việc chạy theo giờ

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: trạng thái hồ sơ, loại và trạng thái đề nghị, các thao tác được làm trên hồ sơ, mã lỗi và mã cần xác nhận (5a đến 5k, Đ2a đến Đ2h, D1a, D3a đến D3e, N1a, N1c, L1a, X1a đến X1e, câu 00:00), kiểu dữ liệu hồ sơ, đề nghị, Hồ sơ của tôi | — | `packages/shared/src/employee.ts` (mới), `payroll-account-request.ts` (mới), `api-error.ts`, `profile.ts`, `index.ts` |
| 2 | Migration: loại đề nghị, số mới cho phép trống (đề nghị Bỏ), tệp giấy tờ, thời điểm rút; ngày làm việc lại, dấu đã xét nghỉ việc, thời điểm đổi tài khoản gần nhất, thời điểm xóa trắng; cột băm CCCD, mã số thuế, BHXH, số tài khoản kèm unique index một phần theo pháp nhân; bảng tệp lưu trữ; bảng lần chạy việc theo giờ | E03 | `finny_be/prisma/schema.prisma`, `prisma/migrations/2026121.._fin01_employees/` (mới) |
| 3 | Băm số nhạy cảm (HMAC, khóa từ env) và hàm che 4 số cuối dùng chung; điền cột băm cho hồ sơ nạp sẵn | R07 | `common/crypto/pii-hash.service.ts` (mới, +spec), `config/env.schema.ts`, `setup/initial-setup.service.ts` |
| 4 | Lưu tệp: giao diện lưu, đọc, xóa tệp, bản đầu ghi vào thư mục trên ổ đĩa (volume), kiểm loại PDF hoặc ảnh và tối đa 20 MB | E19, R14, R35 | `storage/*` (mới), `config/env.schema.ts`, `docker-compose*.yml` |
| 5 | Quy tắc thuần của hồ sơ: kiểm thêm, sửa (chỉ ô vừa đổi), định dạng, năm, QT-43.7, các thao tác được làm theo trạng thái, câu vướng khi xóa | H07, H08, E14 đến E16, E18, E25, E26, R04, R08 đến R10, R12, R24 đến R26, R29 đến R32 | `modules/employees/employee.rules.ts` (+spec) |
| 6 | Danh sách theo Bảng 3.8 (tìm không dấu, lọc phòng ban, trạng thái và ba bộ lọc, chia trang 50 dòng, `GET /employees/actions` cho nút Thêm), xem, Hiện số (Nhân sự, Kế toán trưởng tại pháp nhân của hồ sơ), lịch sử thay đổi; quyền Xem, `RequireHrWrite` cho ghi; hồ sơ pháp nhân khác trả không tìm thấy | H01 đến H03, H33, H50, E30, E31, E35, R01 đến R03, R28, R34 | `modules/employees/employees.controller.ts`, `employee-reads.service.ts`, `employee-list.rules.ts` (+spec), `employee.view.ts`, `employees.module.ts` (mới) |
| 7 | Thêm, sửa hồ sơ: trùng trong pháp nhân bằng unique index, nối tài khoản (họ tên, phòng ban người dùng), thêm kèm tài khoản nhận lương tạo đề nghị Nhập trong cùng giao dịch | H04 đến H09, E03, E04, E23, E24, E34, R05 đến R07, R09, R11, R12, R36, R37 | `modules/employees/employee-writes.service.ts`, `dto/*` |
| 8 | Quy tắc thuần của đề nghị: chốt vai trò duyệt (Bảng 3.2, QT-44.4, QT-44.5 d), người duyệt hợp lệ, người mở được giấy tờ, Đ2a đến Đ2c, D3e | H13, H14, E13, R13, R17, R22 | `modules/payroll-requests/payroll-request.rules.ts` (+spec) |
| 9 | Gửi và rút đề nghị: hỏi lại mật khẩu, lưu tệp, một đề nghị chờ mỗi hồ sơ (index có sẵn), cảnh báo Đ2f, Đ2g cần xác nhận, chuẩn hóa số | H10 đến H12, H15, H16, E01, E09, E10, E12, E23, E24, R14 đến R16, R19, R23, R35, R36 | `modules/payroll-requests/payroll-requests.controller.ts`, `payroll-request-submissions.service.ts`, `payroll-requests.module.ts` (mới) |
| 10 | Duyệt, từ chối, trang Đề nghị chờ tôi duyệt, mở hộp và mở giấy tờ có nhật ký; duyệt bằng `updateMany` có điều kiện Chờ duyệt, hai dòng nhật ký cùng mã truy vết | H17 đến H20, H23, E02, E11, E32, R17 đến R22, R33 | `modules/payroll-requests/payroll-request-decisions.service.ts`, `payroll-request-reads.service.ts` |
| 11 | Email bảo mật tài khoản nhận lương (mọi địa chỉ 90 ngày, người nối gần nhất), nghỉ việc, hủy nghỉ; thông báo kiểm soát: số trùng khi duyệt, nghỉ việc người Gửi ngay hoặc chính người ghi, mất quản trị viên hoặc Tổng giám đốc; chọn Tổng giám đốc đang hoạt động loại người đã nghỉ | H12, H21, H22, H24, H26, H27, H40, H41, E11, E32, E33 | `notifications/notification-kinds.ts`, `notification-templates.ts`, `control-recipients.service.ts`, `notification-recipients.rules.ts` (+spec) |
| 12 | Nghỉ việc: ghi, sửa, hủy, câu 00:00 và N1c cần xác nhận, không đòi CCCD; làm việc lại, sửa, hủy, Ghi nhầm; xóa có xác nhận; chặn gán thêm vai trò khi đã có ngày nghỉ | H24 đến H32, E08, E16, E17, E20 đến E22, E25 đến E27, R24 đến R27, R29 đến R32 | `modules/employees/employee-lifecycle.service.ts`, `roles/role-assignment.rules.ts` |
| 13 | Bộ chạy việc theo giờ: `@nestjs/schedule`, lịch từng việc đọc từ env dạng cron (mặc định giờ thật, dev đặt mỗi phút), bảng `job_leases` để một tiến trình chạy, việc chọn bản ghi theo trạng thái nên lần sau tự làm bù | E05, E07 | `modules/scheduler/*` (mới), `app.module.ts`, `config/env.schema.ts`, `.env.example`, `finny_be/package.json` |
| 14 | Việc 00:00: làm việc lại, chuyển nghỉ việc, xét từng người trong `serializable` riêng (khóa, kết thúc phiên, gỡ vai trò trừ vai trò bị chặn), dấu đã xét, ghi lần hỏng | H35 đến H43, E05, E06, E20, E21, E27 | `modules/scheduler/resignation.job.ts`, `resignation-job.rules.ts` (+spec), `users/user-locks.service.ts`, `roles/role-removals.service.ts` |
| 15 | Việc 02:00: lượt đăng nhập, phiên, dòng đếm đăng nhập sai cũ, nhật ký liền một mạch giữ mã kiểm tra dòng cuối, đề nghị và tệp quá hạn, xóa trắng dữ liệu cá nhân | H44 đến H47, E28 | `modules/scheduler/retention.job.ts`, `retention.rules.ts` (+spec), `audit-log/audit-log.service.ts` |
| 16 | Báo cáo cuối tháng: gom Bảng 3.3b từ nhật ký theo pháp nhân, tài khoản 90 ngày không đăng nhập, gửi email Tổng giám đốc (chưa có thì TGĐ HL) | H48, H49, E29, E33 | `modules/scheduler/monthly-report.job.ts`, `monthly-report.rules.ts` (+spec), `notification-templates.ts` |
| 17 | Hồ sơ của tôi trả khối tài khoản nhận lương, dữ liệu cá nhân đã che và đề nghị chờ của chính mình; người đã nghỉ còn tài khoản mở chỉ vào được trang này | H34, H43 | `modules/profile/*`, `auth/guards/access.guard.ts` |
| 18 | Test e2e: đồng thời, unique theo pháp nhân, việc chạy theo giờ chạy lại và chạy bù, quyền gọi thẳng API | E01 đến E07, E20 đến E22, E35, H35 đến H42, H50, R01, R02, R16, R17, R22, R28 đến R34, R37 | `finny_be/test/employees.e2e-spec.ts`, `payroll-requests.e2e-spec.ts`, `scheduled-jobs.e2e-spec.ts` (mới) |
| 19 | Frontend feature `employee`: api, queries, hooks, schemas cho hồ sơ, đề nghị, nghỉ việc, làm việc lại, xóa | — | `finny_fe/src/features/employee/*` (mới) |
| 20 | Trang Nhân viên: danh sách, hộp thêm có báo lỗi, trang hồ sơ (Thông tin chung, Dữ liệu cá nhân có Hiện, Tài khoản nhận lương, bảng đề nghị, Rút đề nghị), Lịch sử thay đổi | H01 đến H06, H10, H16, H17, H33, H50, E30, E31, E35, R01, R04 đến R08, R10, R13, R14 | `pages/employees-page.tsx`, `employee-detail-page.tsx` (mới), `features/employee/components/*` |
| 21 | Hộp gửi đề nghị đổi, hộp duyệt và từ chối, trang Đề nghị chờ tôi duyệt (chưa gắn đường dẫn vào trang) | H10, H18 đến H20, H23, E11, R17, R18 | `features/employee/components/*`, `pages/payroll-approvals-page.tsx` (mới) |
| 22 | Hộp ghi nhận nghỉ việc (bản không tạm ứng), hộp Làm việc lại có ô Ghi nhầm, xóa bị chặn | H24, H29, H30, R24, R27 | `features/employee/components/*` |
| 23 | Hồ sơ của tôi: khối Tài khoản nhận lương và Dữ liệu cá nhân theo Figma 736:369342 | H34 | `features/profile/components/*` |
| 24 | Thanh tab Quản trị thêm Nhân viên, đường dẫn, locale vi, en | H01 | `features/access/navigation.ts`, `constants/paths.ts`, `router.tsx`, `i18n/locales/*/employee.json` (mới), `i18n/resources.ts` |

## Quyết định kỹ thuật

- Kiểm trùng số nhạy cảm bằng cột băm HMAC-SHA256 (khóa riêng `PII_HASH_KEY`) và unique index theo pháp nhân, vì cột mã hóa không so được. CCCD, mã số thuế, BHXH bỏ dấu cách, dấu gạch trước khi băm; mã nhân viên so không phân biệt hoa thường bằng unique index trên `lower("code")` (câu hỏi 7). Số tài khoản trùng giữa các pháp nhân (QT-44.7b) cũng tra bằng cột băm.
- Lưu tệp giấy tờ trên ổ đĩa của máy chủ qua một giao diện lưu tệp, chưa dùng S3 hay MinIO vì repo chưa có. Tệp chỉ đọc qua API có kiểm bốn người ở QT-44.2 g, không có đường dẫn công khai. Chủ dự án duyệt 2026-12-11; màn hình tải và mở giấy tờ chờ TASK-1148.
- Việc theo giờ dùng `@nestjs/schedule` 6.x (bản 12 chỉ có ESM, backend build CommonJS). Mỗi lúc một tiến trình chạy một việc nhờ bảng `job_leases`: lần chạy giữ chỗ bằng một câu `INSERT ... ON CONFLICT ... WHERE`, không dùng `pg_try_advisory_lock` vì khóa theo phiên không an toàn với pool kết nối của Prisma. Giờ chạy tính theo múi giờ Asia/Ho_Chi_Minh.
- Lịch của ba việc đọc từ env: `JOB_RESIGNATION_CRON` (mặc định `0 0 * * *`), `JOB_RETENTION_CRON` (`0 2 * * *`), `JOB_MONTHLY_REPORT_CRON` (`30 0 1 * *`); `.env.example` ghi giờ đặc tả. Chỉ lúc test (`/work`, `/release`) mới đặt `* * * * *` trong `.env` local để thử trong vòng một phút; test xong đặt lại giờ đặc tả (hoặc xóa ba biến để dùng mặc định) và nêu trong report của `/release`. Chủ dự án yêu cầu 2026-12-11.
- Mỗi lần chạy, việc chọn bản ghi đã tới hạn theo trạng thái, không theo ngày của lần chạy: hồ sơ Đang làm việc có ngày nghỉ trước hôm nay mà chưa có dấu đã xét, hồ sơ có ngày làm việc lại tới hạn, dòng quá hạn lưu. Nhờ vậy chạy mỗi phút không làm hai lần, và ngày bị lỡ tự được làm ở lần chạy kế tiếp. Muốn thử nghỉ việc trên dev thì ghi ngày nghỉ là hôm qua, chờ tối đa một phút.
- Báo cáo cuối tháng giữ một dòng cho mỗi pháp nhân và tháng trong bảng `monthly_report_runs`, nên chạy mỗi phút vẫn chỉ gửi một lần; muốn gửi lại để thử thì xóa dòng đó.
- Câu hỏi và cảnh báo cần xác nhận (câu 00:00, N1c, 5j, Đ2f, Đ2g, xác nhận xóa) làm như US-08: máy chủ trả mã cần xác nhận, frontend hỏi rồi gửi lại cùng yêu cầu kèm cờ đã xác nhận.
- Báo cáo cuối tháng lập cho tháng trước, đọc lại từ nhật ký, gửi email (câu hỏi 5 của story); chưa có màn hình và nút đã xem (FIN-21).
- Ô chữ của các biểu mẫu Nhân viên, đề nghị, nghỉ việc dùng lại cơ chế giới hạn độ dài NFR 8 của US-10.
- Module `employees` gồm cả hồ sơ và đề nghị (thư mục `payroll/`), vì thêm hồ sơ kèm tài khoản cũng tạo đề nghị; tách hai module thì phải gọi lẫn nhau. Việc theo giờ ở module `scheduler`.
- Trạng thái của từng bước vòng đời (R29 đến R32) kiểm bằng chính bảng nút `computeEmployeeActions`; ghi nhận và sửa là hai route riêng (POST, PATCH). Hồ sơ của pháp nhân khác trả 404 như không có và ghi một dòng Bị từ chối (R34).
- Xóa dữ liệu nhật ký theo hạn (QT-49b): trigger của `audit_logs` chỉ cho DELETE khi transaction đặt `finny.audit_retention_purge`, và chỉ `AuditLogService.purgeBefore` đặt cờ này.
- Tab Lịch sử thay đổi có bộ lọc khoảng ngày bằng hai ô Từ ngày, Đến ngày (mindra-ui chưa có ô chọn khoảng ngày), như tab Lượt đăng nhập của US-08.

## Phần Figma chưa vẽ: dựng từ khung có sẵn (chủ dự án duyệt 2026-12-11)

| Phần | Dựng theo |
| --- | --- |
| Lối vào Đề nghị chờ tôi duyệt | Mục trong menu tài khoản, Figma 736:362217 |
| Ô Tài khoản người dùng, Quản lý trực tiếp, Mã số thuế, BHXH, Tên chủ tài khoản, Giấy tờ của hộp Thêm | Bố cục 739:101504, nhãn ở 736:295904, ô giấy tờ ở 739:101901 |
| Biểu mẫu Sửa | Hộp Thêm, mã chỉ xem, không có ô tài khoản nhận lương và giấy tờ |
| Đề nghị nhập, Đề nghị bỏ | Hộp 739:101901; nút cạnh "Đề nghị đổi" ở thanh nút |
| Sửa ngày nghỉ, sửa ngày làm việc lại, Sửa ngày nghỉ ghi nhầm | Hộp 739:102431 và 739:102650 |
| Hủy nghỉ việc, hủy làm việc lại, xóa khi không vướng, rút đề nghị | Hộp xác nhận 739:97021; câu theo đặc tả, câu rút đề nghị do chủ dự án duyệt |
| Câu 00:00, N1c, 5j, Đ2f, Đ2g, nhắc trưởng phòng | Khung cảnh báo trong hộp 739:102431, khung báo trên trang 739:102867 |
| Dòng Chờ duyệt trên Hồ sơ của tôi | Khung Chờ duyệt của 736:295904 |
| Bản tablet, điện thoại, nền tối | Cách xếp của 736:296225, 736:296500; token màu |
| Bộ lọc "Có ngày nghỉ việc", "Chưa nối tài khoản", "Thiếu số CCCD" (Bảng 3.8, H50) | Ô đánh dấu như "Chỉ hiện dòng cần chú ý" của Rà soát quyền 736:300616; chủ dự án duyệt 2026-12-11 |

Chưa làm trên màn hình: nút In của danh sách (task QT-29 f); tải và mở giấy tờ ngân hàng, nên cả các hộp Đề nghị nhập, đổi, bỏ (chờ TASK-1148, chức năng tải tệp đang bị chặn). Backend của các phần này đã có và có test; hộp duyệt hiện tên giấy tờ, không có nút Mở.


## TASK-1359: thêm hồ sơ người đã nghỉ trước khi dùng Finny (QT-43.8, 2026-12-25)

Đặc tả đối chiếu: `finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 5f69317 ngày 2026-12-25 (QT-43.8, mục 4.8 luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny, ngoại lệ 5a, 5b, 5k, 5l, câu 5i lý do 2, mục 6 dòng 22 c, kiểm thêm dòng 22, 43 đến 47). Test case: H52 đến H60, E36 đến E60, R38 đến R58. "Hồ sơ loại này" là hồ sơ thêm theo luồng đó; "dấu" là cột mới ở việc 2. Câu hỏi 10, 11 của story là issue #127, #128 ở finny-tai-lieu-ba, câu 12 hỏi về Figma; cả ba không chặn.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: hằng số ngày dùng Finny `FINNY_ADOPTION_DATE` (`2027-01-01`), kiểu body `ICreatePriorLeaverInput`, quy tắc ký tự `EMPLOYEE_CODE_PATTERN` (trỏ tới `CASH_SOURCE_CODE_PATTERN` như các ô mã khác), ba mã lỗi trong `fieldErrors`: `PRIOR_LEAVER_DATE_TOO_LATE` (5l), `EMPLOYEE_CODE_INVALID` (5b, ký tự) và `EMPLOYEE_LINK_RESIGNED_UNLINKED` (5i lý do 2); build lại `@finny/shared` | — | `packages/shared/src/employee.ts`, `api-error.ts` |
| 2 | Migration: cột `employees.isPriorLeaver` kiểu boolean, không null, mặc định `false`; không điền lại dữ liệu cũ, không thêm index, không thêm ràng buộc | E55 | `finny_be/prisma/schema.prisma`, `finny_be/prisma/migrations/20261225.._fin01_employee_prior_leaver/` (mới) |
| 3 | Quy tắc thuần, test viết trước: kiểm bốn ô bắt buộc và ngày nghỉ việc của luồng này (thiếu, 5k, 5l), ký tự của mã (5b), số CCCD không bắt buộc, 5g chỉ khi có điền; hàm cho biết hồ sơ có đang được miễn số CCCD (có dấu và còn Đã nghỉ việc) | E36, E37, R38 đến R42, R45, R54, R55 | `modules/employees/prior-leaver.rules.ts` (mới, +spec), `employee.rules.ts` (`checkEmployeeFields` nhận thêm lựa chọn không bắt buộc số CCCD, +spec) |
| 4 | Chuyển nguyên ba hàm kiểm dùng chung (`checkReferences`, `checkTaken`, `save`) từ `EmployeeWritesService` sang một service riêng để luồng mới dùng lại; đổi hai điểm: lỗi trùng mã kèm mã và tên pháp nhân cho câu 5b, và dấu _ trong mã không còn khớp với ký tự bất kỳ khi so trùng (E58) | — (H04 đến H09, R05 đến R07, R11 chạy lại) | `modules/employees/employee-form-checks.service.ts` (mới), `employee-writes.service.ts`, `employees.module.ts` |
| 5 | API thêm hồ sơ loại này: `POST /employees/prior-leavers`, DTO riêng không có ô tài khoản người dùng và tài khoản nhận lương, quyền như thêm hồ sơ thường; một giao dịch `serializable` kiểm 5b, 5d, 5f rồi lưu hồ sơ Đã nghỉ việc, không tài khoản, có dấu, đã mang dấu đã xét nghỉ việc, kèm dòng nhật ký; không xếp thông báo nào | H53, H54, E38, E48, E49, R43, R44, R46, R47, R49 đến R52, R55, E58, E59 | `modules/employees/dto/create-prior-leaver.dto.ts` (mới), `prior-leaver-writes.service.ts` (mới, kiểm bằng e2e ở việc 9 vì mọi nhánh đọc database), `employees.controller.ts`, `employees.module.ts`, `src/app.swagger.spec.ts` |
| 6 | Sửa hồ sơ: hồ sơ đang được miễn thì không đòi số CCCD ở lần sửa đầu; nối tài khoản cho hồ sơ đang được miễn bị từ chối bằng mã 5i lý do 2 | H56, R48, E47, E50 | `employee-writes.service.ts` (`checkLink`, dùng `isResignedPriorLeaver` của việc 3) |
| 7 | Bỏ dấu khi hồ sơ về Đang làm việc, ở cả ba đường: làm việc lại hôm nay hoặc đã qua, Sửa ngày nghỉ ghi nhầm, giai đoạn một của việc 00:00; dòng nhật ký ghi dấu trước và sau | H59, E41 đến E44 | `employee-lifecycle.service.ts`, `modules/scheduler/resignation-job.service.ts` |
| 8 | Bộ lọc "Thiếu số CCCD" của danh sách và dòng cần chú ý của báo cáo tháng bỏ qua hồ sơ đang được miễn. Rà soát quyền không đổi code, chỉ thêm test | H57, H58, E46, E47 | `employee-list.rules.ts` (+spec), `modules/scheduler/monthly-report-job.service.ts`, `test/access-review.e2e-spec.ts` |
| 9 | Test e2e mới cho luồng và vòng đời của hồ sơ loại này; bổ sung test việc 00:00, 02:00, ô tìm nhân viên của bút toán | H53 đến H60, E36 đến E51, E55, E58, E59, R38 đến R40, R42 đến R55 | `finny_be/test/prior-leavers.e2e-spec.ts` (mới), `test/support/prior-leavers.ts` (mới), `access-review.e2e-spec.ts`, `scheduled-jobs.e2e-spec.ts`, `accounting-lookups.e2e-spec.ts` |
| 10 | Frontend, tầng dữ liệu: hàm gọi API mới, hook ghi, schema của biểu mẫu thêm ô đánh dấu và ô Ngày nghỉ việc | — | `finny_fe/src/features/employee/api.ts`, `hooks.ts`, `schemas.ts` |
| 11 | Hộp Thêm nhân viên: ô "Đã nghỉ trước 01/01/2027" (chỉ khi thêm, không có ở biểu mẫu Sửa), chọn thì ẩn và bỏ giá trị ô Tài khoản người dùng, hiện ô Ngày nghỉ việc, gửi sang API mới; ô mã lọc ký tự gõ bằng `filterTypedCode` có sẵn; đổi ô thì bỏ câu lỗi của lần lưu trước; câu lỗi hiện dưới từng ô | H52, E52, E56, E57, R38, R40, R41, R54, R55 | `components/employee-form-dialog.tsx` (+test mới), `employee-form-fields.tsx`, `prior-leaver-toggle.tsx`, `employee-date-field.tsx`, `use-employee-form-save.ts` (mới), `pages/employee-pages.test.tsx` |
| 12 | Câu chữ vi và en: nhãn ô đánh dấu, nhãn Ngày nghỉ việc, câu 5l, câu 5i lý do 2, câu ký tự của 5b, câu 5a và 5b theo bản BA cho mọi hồ sơ, câu L1c tách riêng ở hộp Làm việc lại, câu "Đã thêm hồ sơ nhân viên" dùng sau mọi lần thêm (Bảng 3.6) | H53, E53, E60, R48, R56 | `i18n/locales/{vi,en}/employee.json`, `pages/employees-page.tsx`, `components/rehire-dialog.tsx` |
| 13 | Chạy lint, prettier, type-check, test của backend và frontend, `i18n:check`, e2e của backend (có đổi schema và migration); kiểm trên app thật các case màn hình, gồm Back và Forward | H52, H53, H56, H57, E41, E42, E52 đến E54, R38, R41 | — |

### Quyết định kỹ thuật

- **Dấu lưu riêng, không suy ra.** Hồ sơ thường ghi nhận nghỉ việc ngày 30/11/2026 rồi qua việc 00:00 có đúng trạng thái và ngày nghỉ như hồ sơ loại này nhưng không được miễn số CCCD (E47), nên trạng thái và ngày nghỉ không đủ để phân biệt. Dấu `isPriorLeaver` có nghĩa "thêm theo QT-43.8 và chưa về Đang làm việc". Chỉ một chỗ bật (việc 5); ba chỗ tắt là đúng ba chỗ đang xóa ngày nghỉ và dấu đã xét khi hồ sơ về Đang làm việc (QT-23.4 e). Được miễn số CCCD khi có dấu và còn Đã nghỉ việc.

| Việc trên hồ sơ loại này | Dấu | Miễn số CCCD |
| --- | --- | --- |
| Thêm theo luồng QT-43.8 | bật | có |
| Sửa hồ sơ; nhập, sửa, hủy ngày làm việc lại chưa tới | giữ | có |
| Về Đang làm việc: tới ngày làm việc lại, làm việc lại hôm nay hoặc đã qua, Sửa ngày nghỉ ghi nhầm | tắt | không |
| Ghi nhận nghỉ việc lần nữa rồi qua việc 00:00 | vẫn tắt | không (câu hỏi 11) |

- **Sửa ngày nghỉ.** Hồ sơ Đã nghỉ việc không có nút sửa ngày nghỉ (N4a) và story không thêm đường nào: ngày nghỉ gõ nhầm thì xóa hồ sơ rồi thêm lại, hoặc bấm Sửa ngày nghỉ ghi nhầm và ghi nhận nghỉ việc lại như hồ sơ thường, khi đó hồ sơ hết được miễn.
- **Việc 00:00 bỏ qua nhờ dữ liệu của hồ sơ, không thêm điều kiện vào việc.** Hồ sơ lưu ở Đã nghỉ việc, không tài khoản và mang sẵn dấu đã xét nghỉ việc (`resignationProcessedAt` đặt lúc thêm). Giai đoạn hai chỉ lấy hồ sơ Đang làm việc; giai đoạn ba và bước đánh dấu hồ sơ chưa nối chỉ lấy hồ sơ chưa có dấu đã xét, nên không câu lệnh nào chạm tới hồ sơ này và các hồ sơ khác không đổi. Giai đoạn một (tới ngày làm việc lại) vẫn áp dụng, theo kiểm thêm dòng 43; thay đổi duy nhất trong việc 00:00 là lệnh cập nhật của giai đoạn một ghi thêm dấu bằng `false`.
- **Ngày vào làm.** Ô vẫn hiện trong biểu mẫu của luồng này và không bắt buộc: đặc tả chỉ ẩn ô Tài khoản người dùng, chỉ kể bốn ô bắt buộc, và bước 2 có kiểm 5k cho ngày vào làm. Ngày nghỉ việc trước ngày vào làm thì báo câu N1a (issue #127, BA trả lời ngày 2026-12-25).
- **Migration.** Chỉ thêm một cột có mặc định, nên bản backend ngay trước đó chạy tiếp được: bản đó không đọc cột, hồ sơ bản đó thêm nhận `false`. Hồ sơ loại này dưới bản trước chỉ bị xử lý chặt hơn (bị đòi số CCCD khi sửa, hiện ở bộ lọc) và vẫn không bị việc 00:00 xét. Không đặt ràng buộc "có dấu thì phải Đã nghỉ việc" ở database: bản trước đưa hồ sơ về Đang làm việc mà không tắt dấu sẽ vấp ràng buộc đó. Điểm hở còn lại, chấp nhận: nếu bản trước chạy đúng lúc một hồ sơ loại này tới ngày làm việc lại thì dấu còn bật, và hồ sơ đó được miễn lại khi nghỉ việc lần sau.
- **Route và DTO riêng** thay vì thêm cờ vào `POST /employees`: DTO mới không có ô tài khoản người dùng và tài khoản nhận lương, nên yêu cầu gửi thẳng kèm hai ô đó bị `ValidationPipe` từ chối (R47); hàm `create` hiện có không bị đụng. Việc 4 tách hàm kiểm vì `employee-writes.service.ts` đã 489 dòng.
- **5l báo cùng lúc với các ô sai khác** (NFR 8, R54), là một phần tử của `fieldErrors` ở ô Ngày nghỉ việc. Ngày từ 01/01/2027 trở đi luôn nhận câu 5l, kể cả khi năm quá xa (R39); năm trước 2000 nhận câu 5k. 5l chỉ so với 01/01/2027, không so với hôm nay; luồng này không hỏi cảnh báo N1c và câu hỏi 00:00.
- **Chặn nối tài khoản chỉ áp cho hồ sơ đang được miễn**, bằng câu 5i lý do 2 của bản BA. Hàng "Nối hồ sơ với tài khoản lần đầu" của Bảng 3.7b cho hồ sơ thường không làm ở task này.
- **Không đưa dấu ra API.** `IEmployeeDetail` và các schema đọc không đổi; màn hình không cần biết dấu, máy chủ quyết định khi lưu. Lịch sử thay đổi hiện dòng Thêm hồ sơ như thường.
- **Ngày 01/01/2027 là hằng số trong `@finny/shared`**, không phải biến môi trường: đặc tả ghi cứng ngày này trong nhãn ô và câu 5l. Nhãn và câu trong locale nhận ngày qua tham số, định dạng từ hằng số đó.
- **Câu sau khi thêm** đổi cho cả hồ sơ thường, vì Bảng 3.6 có một dòng cho mọi lần thêm; H04 chạy lại ở `/release`.
- **Rà soát quyền** đang chỉ lấy hồ sơ Đang làm việc chưa có số CCCD nên đã không tính hồ sơ loại này; giữ nguyên code, thêm test cho H58 và H59.

- **Ký tự của mã nhân viên** (chốt 2026-12-25, trước đó để ngoài phạm vi). Chỉ áp ở luồng này, hồ sơ thường chờ TASK-1288. Frontend lọc ký tự gõ khi ô đánh dấu đang chọn; không tự sửa mã đã có trong ô. Mã dán vào, hoặc gõ trước khi chọn ô, do máy chủ trả lỗi lúc lưu, để câu này hiện cùng lúc với các ô sai khác. Chưa có mã lỗi dùng chung cho quy tắc này: nguồn tiền và hạng mục chi phí chặn ở DTO (`VALIDATION_FAILED`, không chỉ ra ô), dự án có mã riêng `PROJECT_CODE_INVALID`; theo cách của dự án nên thêm `EMPLOYEE_CODE_INVALID`.
- **Hai câu dùng chung 5a, 5b** (chốt 2026-12-25). `error.FIELD_REQUIRED` của namespace `employee` dùng ở biểu mẫu hồ sơ và ô Ngày làm việc lại của hộp Làm việc lại: câu mới đúng cho cả hai. Ô Số CCCD của hộp đó có câu riêng L1c nên tách thành `rehire.citizenIdErased`. `error.EMPLOYEE_CODE_TAKEN` chỉ dùng ở biểu mẫu hồ sơ. Ô Phòng ban dùng đúng mẫu câu của 5a ("Chưa nhập Phòng ban..."), không dùng MSG-CHUNG-15 ("Chưa chọn..."), vì 5a ghi rõ phòng ban trong câu của màn hình này.

### Lệch đặc tả

- Sơ đồ luồng "Thêm và sửa hồ sơ" của bản BA xét 5l trước rồi mới tới 5a, 5b, 5k và không nhắc 5d, 5f, 5g; lời của bước 2 thì kể đủ bảy bước kiểm. Đã chốt 2026-12-25: theo lời của bước 2 và NFR 8, kiểm đủ, báo cùng lúc; biểu đồ 16 trong `docs/product` đã sửa theo.
- Chưa kiểm Figma (382:1161) có khung cho ô "Đã nghỉ trước 01/01/2027" (câu hỏi 12 của story). Nếu chưa vẽ: đặt ô đánh dấu ở đầu biểu mẫu, dựng như ô Ghi nhầm ngày nghỉ việc của hộp Làm việc lại; ô Ngày nghỉ việc dựng như ô ngày của hộp Ghi nhận nghỉ việc (hai hộp ở bảng "Phần Figma chưa vẽ" phía trên).

### Điểm có thể xung đột với TASK-1353

TASK-1353 đang sửa phần đề nghị đổi tài khoản nhận lương. Task này không sửa file nào trong `modules/employees/payroll/` và `use-payroll-requests.ts`, nhưng cùng đụng các file dùng chung: `employee-writes.service.ts` (việc 4, 6), `employee.rules.ts`, `employees.controller.ts`, `employees.module.ts`, `employee-form-dialog.tsx`, `employee-form-fields.tsx`, hai tệp `employee.json`, `packages/shared/src/employee.ts`, `api-error.ts`. Việc 4 làm thành commit riêng; nếu xung đột nặng thì bỏ việc 4 và đặt hàm mới ngay trong `EmployeeWritesService`. Nhánh nào merge sau thì rebase theo `rules/shared/git-workflow.md`.

---

# Plan TASK-1353: nhân viên tự gửi đề nghị tài khoản nhận lương, Trưởng bộ phận nhân sự xác nhận (change request, 2026-12-25)

Phần trên là plan của TASK-1138, đã xong. Phần này chỉ gồm việc của TASK-1353. Đặc tả: bản BA `r0-fin-01.md` @5f69317, đã chép vào `docs/product/release-0/fin-01/` (xem dòng "Cập nhật 2026-12-25" ở đầu từng file).

## Nguyên nhân

| Điểm QC báo | Loại | Căn cứ ở bản đặc tả lúc code (commit `56ea9255`, 2026-12-11) |
| --- | --- | --- |
| Nhân viên chưa tự gửi, rút được ở Hồ sơ của tôi; Nhân sự còn gửi thay | Tài liệu thay đổi | `rules.md` dòng 119, QT-44.2 a: "Chỉ người giữ vai trò Nhân sự tại pháp nhân của hồ sơ, có ô Sửa ở hàng FIN-01-HR, nhập, đổi hoặc bỏ tài khoản nhận lương. Việc này làm ở màn hình Nhân viên (4.8)" |
| Người xác nhận là Trưởng bộ phận nhân sự; chữ "xác nhận" | Tài liệu thay đổi | `rules.md` dòng 121, QT-44.5: "Nói gọn: Kế toán trưởng duyệt; hồ sơ của Kế toán trưởng thì Tổng giám đốc duyệt" |
| Ô "Là Bộ phận Nhân sự" | Tài liệu thay đổi | `rules.md` dòng 36, QT-17 chỉ có mục a đến g |
| Bỏ ô tài khoản nhận lương ở biểu mẫu Thêm | Tài liệu thay đổi | `uc-4-08`, luồng thêm mới bước 4: "người giữ vai trò Nhân sự nhập đủ ba thông tin (QT-44.1) và đính kèm..." |
| Câu chờ ở Hồ sơ của tôi không nêu nhập, đổi, bỏ và ngày gửi; không có câu bị từ chối | Sai sót khi code | `uc-4-02` dòng 117 đến 120, H1a: "Đề nghị nhập tài khoản nhận lương gửi ngày 02/01/2027 đang chờ duyệt", "Đề nghị ngày 02/01/2027 bị từ chối. Lý do: ..."; H1b: "đề nghị bỏ thì chữ 'đổi' thay bằng 'bỏ'". Code lấy theo khung Figma 736:295904, câu cố định "Chờ duyệt: đổi tài khoản nhận lương" |
| Mục "Đề nghị chờ tôi duyệt" hiện với mọi người | Sai sót khi code, đã biết và hoãn | `uc-4-02` dòng 17: "Mục này chỉ hiện với người giữ vai trò Kế toán trưởng hoặc Tổng giám đốc ở ít nhất một pháp nhân (QT-44.5)". US-14 ghi ở `out_of_scope` (1), TC-14 E15 |
| Không còn ai giữ vai trò đã chốt thì không ai quyết định được | Sai sót khi code (thấy khi soát, QC chưa báo) | `rules.md` dòng 127, QT-44.9 c: "Không còn ai hợp lệ giữ vai trò đã chốt thì người duyệt thay theo thứ tự ở QT-44.5 quyết định" |
| Mục đề nghị của hồ sơ thiếu cột Ngày quyết định | Sai sót khi code (thấy khi soát) | `rules.md` dòng 416, Bảng 3.8: "Người quyết định, ngày quyết định, lý do từ chối, giấy tờ ngân hàng" |

Hộp gửi đề nghị và nút Mở giấy tờ chưa có trên màn hình là việc hoãn có ghi lại (chờ TASK-1148, TC-09 H10, H17, H19 BYPASS), không phải sai sót. Bốn dòng "Sai sót khi code" cần bài học theo `lessons.md`: đề xuất ở báo cáo, chờ session điều phối thêm.

## Thứ tự làm

Ba PR, mỗi PR đủ backend, frontend và test, chạy được riêng. PR A không phụ thuộc gì. PR B cần PR A. PR C cần PR B.

| # | PR | Việc | TC | File |
| - | -- | ---- | -- | ---- |
| 1 | A | Shared: `isHrDepartment` ở kiểu phòng ban và hai body ghi; mã lỗi `DEPARTMENT_HR_FLAG_TAKEN` | — | `packages/shared/src/department.ts`, `api-error.ts` |
| 2 | A | Migration 1: cột dấu, unique index một phần theo pháp nhân, đặt dấu cho Bộ phận Nhân sự của HL trên database đã cài; lệnh cài đặt ban đầu đặt dấu | H73, H74 | `finny_be/prisma/schema.prisma`, `prisma/migrations/20261226090000_fin01_department_hr_flag/migration.sql`, `src/modules/setup/setup-blueprint.ts` (+spec), `initial-setup.service.ts` |
| 3 | A | Thêm, sửa phòng ban nhận dấu trong `serializable`; trùng thì trả 3f kèm tên pháp nhân và mã phòng đang mang dấu, kể cả khi unique index bắt; nhật ký ghi giá trị dấu | H70, H71, E38, R63, R68 | `src/modules/departments/dto/create-department.dto.ts`, `update-department.dto.ts`, `department-response.dto.ts`, `department-writes.service.ts`, `department.errors.ts`, `department.view.ts`, `department-store.ts`, `department.rules.ts` (+spec) |
| 4 | A | Thông báo kiểm soát đặt dấu (nêu trưởng phòng hiện tại hoặc "phòng chưa có trưởng phòng") và bỏ dấu; dòng báo cáo hằng tháng cho đặt, bỏ dấu và đổi tên phòng | H70, H71, H78 | `src/modules/notifications/notification-kinds.ts`, `notification-templates.ts` (+spec), `src/modules/scheduler/report-change.rules.ts` (+spec) |
| 5 | A | Biểu mẫu phòng ban: ô đánh dấu "Là Bộ phận Nhân sự", câu 3f dưới ô, chữ vi và en | H70, H71, R63 | `finny_fe/src/features/department/schemas.ts`, `types.ts`, `format.ts`, `use-department-errors.ts`, `components/department-form-fields.tsx`, `create-department-dialog.tsx`, `edit-department-dialog.tsx`, `i18n/locales/{vi,en}/department.json`, `pages/department-page.test.tsx` |
| 6 | A | Test e2e phòng ban: hai request cùng đặt dấu, quyền, thông báo; test migration trên database riêng như `login-attempt-method-migration.e2e-spec.ts` | E38, R68, H74 (phần phòng ban) | `finny_be/test/departments.e2e-spec.ts`, `test/hr-flag-migration.e2e-spec.ts` (mới), `test/setup.e2e-spec.ts` |
| 7 | B | Shared: `EPayrollConfirmerRole` (HR_HEAD, CEO) thay `TPayrollApproverRole`; `confirmer` trong câu trả lời gửi; `canConfirm`, `isOwnerLocked`, `inUseBy` có tên pháp nhân trong hộp xác nhận; `canOpenDocument` ở dòng đề nghị; mã lỗi `PAYROLL_CONFIRMER_NO_LONGER_VALID` (D3f), `PAYROLL_OWNER_LOCKED` (D3g), `EMPLOYEE_LINK_HR_HEAD` thay `EMPLOYEE_LINK_CHIEF_ACCOUNTANT`; `PAYROLL_REJECT_REASON_MAX_LENGTH = 1000` | — | `packages/shared/src/payroll-account-request.ts`, `employee.ts`, `api-error.ts` |
| 8 | B | Migration 2: enum và cột `confirmerRole` cho phép trống, điền CEO cho dòng cũ có vai trò Tổng giám đốc, đặt default cho cột `approverRole` cũ | H74 | `prisma/schema.prisma`, `prisma/migrations/20261226090100_fin01_payroll_confirmer_role/migration.sql` |
| 9 | B | Quy tắc thuần: chọn người xác nhận lúc gửi (Bảng 3.2, QT-44.5 d, h), người xác nhận hợp lệ lúc quyết định (vai trò đã chốt, rồi người thay theo QT-44.9 c), Trưởng bộ phận nhân sự hợp lệ theo QT-17 d và phòng Đang dùng, ba người mở giấy tờ | H60 đến H63, H72, H79, E40 đến E45, R55, R62 | `src/modules/employees/payroll/payroll-request.rules.ts` (+spec), `payroll-request-store.ts` (đọc trưởng phòng mang dấu, Tổng giám đốc, pháp nhân đang hoạt động) |
| 10 | B | Quyết định: xét người xác nhận hợp lệ ngay trong giao dịch `serializable` (D3f), chặn xác nhận khi tài khoản chủ hồ sơ đã khóa (D3g), lý do từ chối tối đa 1.000, tiêu chí số trùng theo tài khoản nối; danh sách chờ tôi và hộp xác nhận theo quy tắc mới; mở giấy tờ theo ba người | H64, H65, H66, H80, H81, E37, E40, E48, E51, E58, E60, E61, R56 đến R62 | `payroll-request-decisions.service.ts`, `payroll-request-reads.service.ts`, `payroll-requests.controller.ts`, `dto/reject-payroll-request.dto.ts`, `dto/payroll-request-response.dto.ts` |
| 11 | B | QT-43.7 c: chặn bỏ, đổi tài khoản nối của hồ sơ đang nối với trưởng phòng mang dấu; bỏ lý do Kế toán trưởng | H77 | `src/modules/employees/employee.rules.ts` (+spec), `employee-writes.service.ts`, `employee.errors.ts` |
| 12 | B | Chữ "duyệt" thành "xác nhận" ở email bảo mật (câu mới của Bảng 3.3d), thông báo kiểm soát số trùng, báo cáo hằng tháng | H64, H78, E51 | `src/modules/notifications/employee-notice-templates.ts` (+spec), `src/modules/scheduler/report-change.rules.ts`, `monthly-report.rules.ts` (+spec) |
| 13 | B | `GET /me/approver-status`: giữ vai trò Kế toán trưởng hoặc Tổng giám đốc ở ít nhất một pháp nhân, hoặc là trưởng phòng mang dấu (chờ quyết định 2) | H75, H76, R66 | `src/modules/profile/profile.controller.ts`, `profile.service.ts`, `dto/approver-status-response.dto.ts` (mới), `packages/shared/src/profile.ts` |
| 14 | B | Frontend: hộp xác nhận (tiêu đề, nút, trạng thái, chữ xám dưới ô Lý do, nút Mở giấy tờ, câu D3f, D3g, D3c, Lưu ý nêu pháp nhân); mục menu chỉ hiện theo `approver-status`; tên trạng thái mới ở mọi nơi | H64, H65, H75, H76, E60, E61, R55, R56, R58, R59, R61, R66 | `finny_fe/src/features/employee/components/approval-dialog.tsx`, `approval-compare-table.tsx`, `use-refusal-text.ts`, `schemas.ts`, `api.ts`, `i18n/locales/{vi,en}/employee.json`; `features/pending-approval/api.ts` (mới), `queries.ts` (mới), `use-pending-approvals.ts`, `components/pending-approvals-menu-item.tsx`, `i18n/locales/{vi,en}/pending-approval.json`; `pages/app-layout.tsx` (+test) |
| 15 | B | Test e2e: bảng quyết định người xác nhận, người thay, đề nghị theo quy tắc cũ, D3f, D3g, mở giấy tờ; sửa các case cũ đang dựng bằng Kế toán trưởng | H60 đến H63, H72, H79, E37, E39 đến E45, E60, R55, R60 đến R62 | `finny_be/test/payroll-requests.e2e-spec.ts`, `test/employees.e2e-spec.ts`, `test/profile.e2e-spec.ts` |
| 16 | C | Shared: khối của Hồ sơ của tôi thêm `employeeId`, `employeeCode`, `isCompanyActive`, `canSubmitPayrollRequest`, `lastRejectedRequest`; `pendingRequest` thêm `id`, `canWithdraw`; body gửi có `employeeId`; bỏ `IInitialPayrollAccountInput`, `canRequestPayrollChange`, `canWithdrawPayrollRequest`; thêm `payrollRequestHint` cho 2b; mã lỗi `BANK_DOCUMENT_TYPE_INVALID` | — | `packages/shared/src/profile.ts`, `payroll-account-request.ts`, `employee.ts`, `api-error.ts` |
| 17 | C | Route của chính mình, không ô quyền, tìm hồ sơ theo `userId` của người gọi chứ không theo pháp nhân đang làm việc: tải giấy tờ, kiểm trước khi gửi, gửi (hỏi lại mật khẩu), danh sách đề nghị, rút. Hồ sơ không phải của mình trả như không có và ghi dòng Bị từ chối. Kiểm pháp nhân của hồ sơ đang hoạt động, một đề nghị chờ, chốt người xác nhận trong một giao dịch `serializable` | H52 đến H56, H59, E36, E47 đến E52, E54, E59, R38 đến R54, R64, R65 | `src/modules/employees/payroll/my-payroll-requests.controller.ts` (mới), `my-payroll-requests.service.ts` (mới, +spec), `payroll-request-submissions.service.ts`, `bank-documents.service.ts`, `bank-document.rules.ts` (+spec), `dto/submit-payroll-request.dto.ts`, `dto/list-payroll-requests-query.dto.ts`, `employees.module.ts` |
| 18 | C | Bỏ route gửi, rút, tải giấy tờ của màn hình Nhân viên; bỏ `submitForNewRecord` và trường tài khoản nhận lương của body thêm hồ sơ; chi tiết hồ sơ trả `payrollRequestHint` | H67 đến H69, R39, R67 | `payroll-requests.controller.ts`, `payroll-request-submissions.service.ts`, `employee-writes.service.ts`, `employee.rules.ts` (+spec), `employee-reads.service.ts`, `employee.view.ts` (+spec), `dto/create-employee.dto.ts`, `dto/employee-form-fields.ts` (+spec), `dto/employee-response.dto.ts` |
| 19 | C | Hồ sơ của tôi trả khối mới: đề nghị chờ, đề nghị gần nhất bị từ chối, pháp nhân đang hoạt động, có gửi được không | H52 đến H58, E46, E53, E56, E57 | `src/modules/employees/employee-profile.service.ts`, `employee.view.ts`, `src/modules/profile/dto/my-profile-response.dto.ts`, `profile.view.ts` |
| 20 | C | Frontend, feature mới `payroll-request` cho việc tự gửi: api, queries, hooks, schemas; hộp gửi (ba loại, tải tệp bằng `uploadFile` và `UploadReload` của `stored-file`, cảnh báo Đ2f, Đ2g, hỏi mật khẩu sau cùng); hộp rút; khối tài khoản nhận lương với câu và nút theo H1a, H1b; mục đề nghị của hồ sơ theo Bảng 3.8 | H52 đến H59, E46, E47, E49 đến E57, R42 đến R54 | `finny_fe/src/features/payroll-request/{api,queries,hooks,schemas,format,index}.ts` (mới), `components/{my-payroll-account,payroll-request-dialog,payroll-request-fields,withdraw-request-dialog,my-payroll-requests}.tsx` (+test, mới), `i18n/locales/{vi,en}/payroll-request.json` (mới), `i18n/resources.ts`; `features/profile/components/profile-personal-data.tsx`, `my-profile.test.tsx`, `schemas.ts`, `i18n/locales/{vi,en}/profile.json` |
| 21 | C | Frontend, màn hình Nhân viên chỉ xem: bỏ nút Rút, dòng Chờ xác nhận theo loại, chữ xám 2b, bảng đề nghị thêm cột Ngày quyết định và nút Mở (dùng chung bảng với Hồ sơ của tôi); bỏ `payrollAccount` ở hộp Thêm | H66 đến H69 | `features/employee/components/pending-request-callout.tsx`, `payroll-account-card.tsx`, `payroll-requests-card.tsx`, `employee-form-dialog.tsx`, `use-payroll-requests.ts`, `api.ts`, `schemas.ts`, `types.ts`, `pages/employee-pages.test.tsx` |
| 22 | C | Test e2e của route `/me`: gọi thẳng bằng hồ sơ của người khác, Nhân sự, pháp nhân đang làm việc khác, pháp nhân ngừng hoạt động, mật khẩu tạm, người không có hồ sơ; hai lần gửi cùng lúc; tệp | E36, E59, R38 đến R41, R52, R64, R65 | `finny_be/test/my-payroll-requests.e2e-spec.ts` (mới), `test/payroll-requests.e2e-spec.ts`, `test/employees.e2e-spec.ts` |

Mọi PR chạy đủ `pnpm lint`, `pnpm prettier`, `pnpm type-check`, `pnpm test` ở hai app, `pnpm test:ci` và `pnpm i18n:check` ở frontend, `pnpm --filter @finny/shared build` sau khi sửa shared, và test e2e của backend (có đổi schema, migration, hồ sơ nhân viên).

## Migration

Cả hai chỉ thêm, nên bản backend ngay trước chạy tiếp được (`docs/operations.md` mục 5).

Migration 1, `20261226090000_fin01_department_hr_flag`:

```sql
ALTER TABLE "departments" ADD COLUMN "isHrDepartment" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "departments_one_hr_per_company_key" ON "departments" ("companyId") WHERE "isHrDepartment";
UPDATE "departments" d SET "isHrDepartment" = true
FROM "companies" c
WHERE c."id" = d."companyId" AND c."code" = 'HL' AND d."name" = 'Bộ phận Nhân sự'
  AND (SELECT count(*) FROM "departments" x
       WHERE x."companyId" = d."companyId" AND x."name" = 'Bộ phận Nhân sự') = 1;
```

Migration 2, `20261226090100_fin01_payroll_confirmer_role`:

```sql
CREATE TYPE "PayrollConfirmerRole" AS ENUM ('HR_HEAD', 'CEO');
ALTER TABLE "payroll_account_requests" ADD COLUMN "confirmerRole" "PayrollConfirmerRole";
UPDATE "payroll_account_requests" SET "confirmerRole" = 'CEO' WHERE "approverRole" = 'CEO';
ALTER TABLE "payroll_account_requests" ALTER COLUMN "approverRole" SET DEFAULT 'CEO';
```

- Bản backend trước không biết hai cột mới: cột dấu có default, cột `confirmerRole` cho phép trống. Dòng nó chèn sau migration có `confirmerRole` trống và được xử lý như đề nghị theo quy tắc cũ.
- Bản mới không đọc, không ghi `approverRole` nữa; default CEO để dòng mới vẫn hợp lệ với bản trước (bản trước đọc cột này là bắt buộc). Nếu phải quay về bản trước, đề nghị mới sẽ do Tổng giám đốc của pháp nhân đã chốt quyết định: vẫn nằm trong thứ tự thay của QT-44.5 d, không có lỗi máy chủ. Xóa `approverRole` ở release sau (task riêng).
- `approverCompanyId` giữ nguyên nghĩa: pháp nhân nơi vai trò xác nhận được giữ (pháp nhân của hồ sơ, công ty mẹ, hoặc pháp nhân của Tổng giám đốc thay).
- Unique index một phần viết tay trong SQL như `payroll_account_requests_one_pending_key`; `schema.prisma` chỉ thêm cột.

## Hợp đồng API

Mới, không cần ô quyền, không phụ thuộc pháp nhân đang làm việc:

| Route | Body, tham số | Trả về | Lỗi riêng |
| --- | --- | --- | --- |
| `POST /me/payroll-documents` | multipart, trường `file` | 201 `{ id, fileName, sizeBytes }` | 400 theo ô `file`: `BANK_DOCUMENT_REQUIRED`, `BANK_DOCUMENT_TYPE_INVALID` (sai đuôi), `BANK_DOCUMENT_INVALID` (nội dung không khớp đuôi, MSG-CHUNG-27); 413 `UPLOAD_FILE_TOO_LARGE` kèm tên tệp; 503 `UPLOAD_FILE_NOT_STORED`; 403 khi người gọi không có hồ sơ nào đang nối |
| `POST /me/payroll-requests/checks` | như body gửi | 204 khi gửi được | như route gửi, trừ mật khẩu. Không ghi gì. Có route này để kiểm Đ2a đến Đ2h và cảnh báo trước, rồi mới hỏi mật khẩu một lần (luồng gửi bước 2) |
| `POST /me/payroll-requests` | header `x-confirm-password`; `{ employeeId, kind, bankId, accountNo, holder, reason, documentId, acknowledged }` | 201 `{ request, confirmer }`, `confirmer` là `{ role, company, isOtherCompany }` hoặc `null` khi chưa có người xác nhận hợp lệ (QT-44.5 h) | 404 khi hồ sơ không nối với người gọi; 409 `COMPANY_INACTIVE`, `PAYROLL_REQUEST_PENDING`; 409 `PAYROLL_ACCOUNT_IN_USE`, `PAYROLL_ACCOUNT_PENDING` với `mentions` là mã hồ sơ và tên pháp nhân chỉ khi người gọi có quyền Xem ở hàng FIN-01-HR tại pháp nhân đó, ngược lại rỗng; 400 theo ô như hiện nay |
| `GET /me/payroll-requests` | `employeeId`, `status` tùy chọn | dòng theo Bảng 3.8, mới nhất ở trên, thêm `canOpenDocument` | 404 khi hồ sơ không nối với người gọi |
| `POST /me/payroll-requests/:id/withdraw` | — | 204 | 404 khi không phải người gửi; 409 `PAYROLL_REQUEST_CLOSED`, `COMPANY_INACTIVE` |
| `GET /me/approver-status` | — | `{ showsPendingApprovals }` | — |

Đổi:

| Route | Thay đổi |
| --- | --- |
| `GET /me/profile` | mỗi khối thêm `employeeId`, `employeeCode`, `isCompanyActive`, `canSubmitPayrollRequest`, `lastRejectedRequest: { submittedAt, reason } \| null` (chỉ khi đề nghị gần nhất bị từ chối); `pendingRequest` thêm `id`, `canWithdraw` |
| `GET /payroll-requests/pending-for-me` | dòng tính theo người xác nhận hợp lệ lúc đọc (vai trò đã chốt, rồi người thay) |
| `GET /payroll-requests/:id` | 403 cho người không hợp lệ (D1a); thêm `canConfirm`, `isOwnerLocked`; `inUseBy: { code, companyName } \| null` |
| `POST /payroll-requests/:id/approve` | giữ đường dẫn; thêm 409 `PAYROLL_CONFIRMER_NO_LONGER_VALID` (D3f), `PAYROLL_OWNER_LOCKED` (D3g) |
| `POST /payroll-requests/:id/reject` | thêm 409 `PAYROLL_CONFIRMER_NO_LONGER_VALID`; lý do tối đa 1.000 ký tự |
| `GET /payroll-requests/:id/document` | người gửi, người xác nhận hợp lệ (hoặc người đã quyết định), Nhân sự tại pháp nhân của hồ sơ |
| `GET /employees/:id/payroll-requests` | dòng thêm `canOpenDocument` |
| `GET /employees/:id` | bỏ `actions.canRequestPayrollChange`, `actions.canWithdrawPayrollRequest`; thêm `payrollRequestHint: 'NOT_LINKED' \| 'RESIGNED_NO_LOGIN' \| null`; `pendingRequest.confirmerRole` thay `approverRole` |
| `POST /employees` | bỏ `payrollAccount`, không còn hỏi lại mật khẩu |
| `POST /departments`, `PATCH /departments/:id` | body và câu trả lời thêm `isHrDepartment`; 400 theo ô `isHrDepartment`: `DEPARTMENT_HR_FLAG_TAKEN`, `mentions` là tên pháp nhân và mã phòng đang mang dấu |

Bỏ: `POST /employees/:id/payroll-requests`, `POST /payroll-requests/:id/withdraw`, `POST /employee-documents`. Frontend và backend lên cùng một lần deploy nên không giữ route cũ.

## Test

- Unit backend: `payroll-request.rules.spec.ts` (bảng quyết định chọn người xác nhận, 7 cột; người hợp lệ lúc quyết định, 8 cột; ba người mở giấy tờ; kiểm trường), `bank-document.rules.spec.ts` (đuôi, nội dung, cỡ), `employee.rules.spec.ts` (QT-43.7 c, `payrollRequestHint`, bỏ nút gửi và rút), `department.rules.spec.ts`, `notification-templates.spec.ts` (hai câu đặt dấu, một câu bỏ dấu), `employee-notice-templates.spec.ts` (câu email mới), `report-change.rules.spec.ts`, `setup-blueprint.spec.ts`, `my-payroll-requests.service.spec.ts`.
- E2e backend (Postgres, Redis thật): `departments.e2e-spec.ts` (E38, R63, R68, H70, H71), `hr-flag-migration.e2e-spec.ts` (H74), `payroll-requests.e2e-spec.ts` (H60 đến H65, H72, H79, E37, E39 đến E45, E60, E61, R55 đến R62), `my-payroll-requests.e2e-spec.ts` (H52 đến H56, H59, E36, E47 đến E54, E59, R38 đến R54, R64, R65), `profile.e2e-spec.ts` (khối mới, `approver-status`), `employees.e2e-spec.ts` (H69, H77, R67), `setup.e2e-spec.ts` (H73), `scheduled-jobs.e2e-spec.ts` (H78).
- Frontend (Vitest, MSW): khối tài khoản nhận lương theo 9 cột của bảng H1a, H1b; hộp gửi với từng câu Đ2a đến Đ2h, cảnh báo rồi mới hỏi mật khẩu; hộp rút; mục đề nghị; hộp xác nhận với D3f, D3g; mục menu theo `approver-status`; ô đánh dấu và câu 3f; màn hình Nhân viên không còn nút.
- Trình duyệt ở `/release`: mọi case không ghi "gọi API" của phần bổ sung trong TC-09, kèm bước Back sau mỗi thao tác đổi trạng thái (E55), rồi chạy lại 84 case cũ còn PASS.

## Quyết định kỹ thuật

- Vai trò xác nhận lưu ở cột mới `confirmerRole` cùng `approverCompanyId`, không thêm giá trị vào enum vai trò: Trưởng bộ phận nhân sự là một vị trí (trưởng phòng của phòng mang dấu), không phải một trong chín vai trò.
- Người xác nhận hợp lệ tính lúc đọc và lúc quyết định, không lưu theo người: ai đang giữ vai trò đã chốt và hợp lệ thì quyết định được (QT-44.9 b); không còn ai thì gọi lại đúng hàm chọn lúc gửi với dữ liệu hiện tại (QT-44.9 c). Đổi trưởng phòng hay đổi dấu vì thế không phải cập nhật đề nghị nào.
- Đề nghị có `confirmerRole` trống (gửi theo quy tắc cũ với vai trò Kế toán trưởng, hoặc do bản backend trước chèn) được coi là không còn ai giữ vai trò đã chốt, nên đi theo QT-44.9 c (chờ quyết định 1).
- Trưởng bộ phận nhân sự hợp lệ khi: phòng mang dấu Đang dùng, hồ sơ của trưởng phòng ở pháp nhân đó Đang làm việc, tài khoản đang hoạt động (QT-17 d). Khóa ngoại sẵn có đã bảo đảm trưởng phòng có hồ sơ nối tại pháp nhân.
- Kiểm "còn là người xác nhận" chuyển vào trong giao dịch `serializable` của xác nhận và từ chối, để lần đổi trưởng phòng cùng lúc không lọt (D3f).
- D1a và D3f tách bằng nơi xảy ra: mở hộp thoại trả 403 `PERMISSION_DENIED`; bấm quyết định trả 409 `PAYROLL_CONFIRMER_NO_LONGER_VALID`.
- D3g chỉ xét tài khoản của chủ hồ sơ đã khóa; trường hợp đã nghỉ việc mà tài khoản còn mở chờ câu hỏi 10 của story.
- Số trùng (Đ2f, Đ2g, dòng Lưu ý, thông báo kiểm soát) so theo "không cùng nối một tài khoản người dùng" thay cho "không cùng số CCCD", gom về một hàm ở `payroll-request-store.ts`. Câu cảnh báo cho người gửi không nêu mã hồ sơ kia khi người gửi không có quyền Xem ở đó: nay người gửi là mọi nhân viên.
- Tải giấy tờ giữ `BankDocumentsService` (kiểm PDF, JPG, PNG theo nội dung), thêm kiểm đuôi; câu trả lời và mã lỗi quá cỡ, lưu lỗi dùng chung với `uploadFile` của frontend để có câu MSG-CHUNG-29, MSG-CHUNG-35.
- Ngày trong câu H1a, H1b là ngày gửi theo giờ Việt Nam (câu chờ và câu từ chối trong đặc tả dùng cùng một ngày mẫu).
- Việc tự gửi nằm ở feature frontend mới `payroll-request`; `profile` và `employee` dùng qua `@/features/payroll-request`. Bảng đề nghị dùng chung cho Hồ sơ của tôi và màn hình Nhân viên.
- Không tự viết cách kiểm phiên (bài học L-004): mọi dữ liệu mới đọc qua TanStack Query; sau gửi, rút, xác nhận, từ chối thì làm mới query hồ sơ của tôi, đề nghị và danh sách chờ.
- Biểu đồ tuần tự 9, 11, 15, 16 đã soát lại theo bản BA; code không làm khác biểu đồ, trừ nhánh `opt` nhắc 08:00 (ngoài phạm vi).

## Chờ quyết định (chủ dự án, không hỏi BA)

1. Đề nghị đang chờ gửi theo quy tắc cũ (Nhân sự gửi, vai trò Kế toán trưởng): plan để người thay theo QT-44.5 d quyết định, không sửa dữ liệu (E45). Cách khác: migration đóng các đề nghị này. Ảnh hưởng bước 8, 9, 15.
2. Dữ liệu "có phải người xác nhận" cho mục menu: plan dùng route riêng `GET /me/approver-status` đọc bằng TanStack Query. Cách khác: thêm vào `GET /auth/me`, nhưng phiên đang giữ `staleTime: Infinity` và cơ chế kiểm lại ở tầng router của L-004 chưa vào `develop`. Ảnh hưởng bước 13, 14.
3. Đặt dấu cho Bộ phận Nhân sự của Hoàn Long trên database đã cài bằng migration, nhận phòng theo mã pháp nhân `HL` và tên phòng nạp sẵn; lần đặt này không có dòng nhật ký và không gửi thông báo kiểm soát. Cách khác: không đặt, để Nhân sự tự đánh dấu. Ảnh hưởng bước 2, 6.

## Rủi ro

- Phạm vi lớn hơn một ngày làm: 22 bước, 89 case mới. Chia ba PR để dev và QC nhận từng phần.
- `/release` của change request phải chạy lại 84 case cũ còn PASS của TC-09.
- Câu "hệ thống đã báo quản trị viên" (QT-44.5 h) hiện trong khi tin Lark chưa có; người xác nhận cũng chưa nhận tin nào khi có đề nghị mới, chỉ thấy qua mục Đề nghị chờ tôi duyệt.
- Chưa có QT-44.5 g: Trưởng bộ phận nhân sự vắng mà còn hoạt động thì đề nghị chờ tới khi người này quay lại, hoặc chủ hồ sơ rút rồi gửi lại.
- Đặc tả trong `docs/product` nay có những điểm chưa làm (liệt kê ở `out_of_scope` của story); người đọc sau cần xem cùng story.
- US-14 ghi việc đổi người xác nhận và nhãn Thiếu tệp thuộc TASK-1289, TASK-1290: cần đối chiếu trên Tasky để không làm trùng.
- Chưa mở lại Figma cho task này. Theo ghi chú ngày 2026-12-11 của story, khung Hồ sơ của tôi (736:369342) còn câu "hãy đưa giấy tờ ngân hàng cho bộ phận Nhân sự" và không có nút đề nghị. Trước `/work` cần xem lại khung này; nếu vẫn chưa vẽ thì dựng từ hộp 739:101901 và khung sẵn có, chủ dự án duyệt như bảng "Phần Figma chưa vẽ" ở trên.

## Ghi chú sau `/work` (2026-12-25)

Chủ dự án duyệt cả ba khối vào **một PR** (không chia ba như bảng trên) và quyết ba điểm ở mục "Chờ quyết định": (1) giữ nguyên dữ liệu, người thay quyết định; (2) dùng `GET /me/approver-status` cùng cơ chế sẵn có của mục menu (`usePendingRequestCount`, `useFrameDataEnabled`); (3) **không** đặt dấu trong migration, thay bằng bước `hr-department-flag` của lệnh `seed-update` (`finny_be/src/modules/seed-update/steps/hr-department-flag.step.ts`), chỉ đặt khi Hoàn Long có đúng một phòng Đang dùng tên "Bộ phận Nhân sự" và chưa phòng nào mang dấu. Migration 1 vì vậy không có câu `UPDATE`. Sau khi deploy cần chạy cập nhật dữ liệu nạp sẵn (`docs/operations.md` mục 13).

Chỗ làm khác plan:

| Điểm | Plan | Đã làm | Lý do |
| --- | --- | --- | --- |
| Câu trả lời của `POST /me/payroll-documents` | `{ id, fileName, sizeBytes }` | `{ storedFileId, fileName, byteSize, duplicateOf: null }` | Dùng lại `uploadFile` và `UploadReload` của feature `stored-file` (cùng hình dạng với mọi route tải tệp khác) |
| Kiểm trước khi hỏi mật khẩu ở hộp xác nhận | không có route | thêm `POST /payroll-requests/:id/approve/checks` (204, không ghi gì) | Luồng xác nhận bước 3: D3b, D3c, D3f, D3g phải báo ngay lúc bấm, trước khi hỏi mật khẩu (R58, R61, E61) |
| `canConfirm` ở `GET /payroll-requests/:id` | có | không có | Hộp chỉ mở cho người xác nhận hợp lệ (D1a trả 403), nên trường này luôn đúng |
| `acknowledged` ở body thêm hồ sơ | giữ | bỏ cùng `payrollAccount` | Cảnh báo duy nhất của lần thêm là số tài khoản trùng, nay không còn |
| Thông báo dấu Bộ phận Nhân sự | trong `department-writes.service.ts` | tách `department-notices.service.ts` | Giữ file dưới giới hạn độ dài |
| Mục menu | `pages/app-layout.tsx` | `features/pending-approval` (`useShowsPendingApprovals`, `usePendingRequestCount` chỉ đọc khi mục hiện) | Theo quyết định 2 |
| Câu Đã xác nhận, Đã từ chối | chữ "đổi" cố định | theo loại đề nghị (nhập, đổi, bỏ) như câu Đã gửi, Đã rút | Bảng 3.6 chỉ nêu mẫu "đổi"; Đ1a quy định thay chữ theo loại |
| Người đã nghỉ ở mọi pháp nhân (câu hỏi 10) | gửi được | đã mở bảy route bằng `@AllowResigned()` | Chủ dự án duyệt danh sách route ngày 2026-12-26 (ghi ở story) |
| Người không giữ vai trò nào (TASK-1317) | chưa nêu | Trưởng bộ phận nhân sự không có vai trò thì không thấy mục, không quyết định được; đề nghị chờ, không chuyển người thay | Quyết định của chủ dự án ở TASK-1317 |
| Chữ xám dưới Dữ liệu cá nhân | chưa nêu | thêm "Muốn sửa, hãy báo bộ phận Nhân sự", bỏ câu "hãy đưa giấy tờ ngân hàng cho bộ phận Nhân sự" | Đoạn 4.2 bước 1 đã chép cho task này; câu cũ trái với việc nhân viên tự gửi |

Phần Figma chưa vẽ (dựng từ khung có sẵn và câu chữ của đặc tả, chưa mở lại Figma trong lần `/work` này): các nút đề nghị và câu H1a, H1b ở khối Tài khoản nhận lương của Hồ sơ của tôi (khung 736:369342), mục đề nghị ở Hồ sơ của tôi, hộp gửi đề nghị cho nhân viên (dựng theo hộp 739:101901), hộp Rút đề nghị, ô đánh dấu "Là Bộ phận Nhân sự", câu D3f, D3g trong hộp xác nhận (khung 736:296659).

Câu hỏi 12 (dấu trên phòng Ngừng dùng): BA trả lời ngày 2026-12-25 ở issue #125 của finny-tai-lieu-ba, đúng cách đã làm (E44, R77).

Bổ sung sau vòng review 1 (PASS, 12 ghi chú minor):

- Bước `hr-department-flag` của `seed-update` chỉ ghi một dòng nhật ký, **không** gửi thông báo kiểm soát của QT-17 h (như phương án migration ở mục "Chờ quyết định", điểm 3): đây là dữ liệu nạp sẵn theo QT-47.2 a, không phải thao tác của người dùng.
- Mục Test ở trên ghi `my-payroll-requests.service.spec.ts`: không viết file này, hành vi của service được kiểm ở `finny_be/test/my-payroll-requests.e2e-spec.ts` (service chỉ gọi database và các service khác).
- Thêm sau review: máy chủ từ chối loại đề nghị không khớp trạng thái tài khoản (`PAYROLL_REQUEST_KIND_MISMATCH`, R72) và ngân hàng không có trong danh mục (`BANK_NOT_IN_CATALOGUE`, R73); người không phải người xác nhận luôn nhận D3f dù đề nghị ở trạng thái nào (R74); báo cáo hằng tháng nêu mã và tên phòng ban ở các dòng Phòng ban, và dòng thêm phòng kèm trưởng phòng có vế "đặt trưởng phòng".
- Chưa làm, để lại (minor): gộp truy vấn ở `findPendingForMe` và `mayOpenDocument` (M9); test e2e mới đọc response bằng ép kiểu, chưa có schema zod trong `test/support/schemas.ts` (M10).
- Vòng review 2 (PASS): đã sửa thứ tự kiểm trong giao dịch của xác nhận, từ chối (người xác nhận trước, trạng thái sau) và thêm test gửi Đổi, Bỏ thành công. Còn để lại: hai mã `PAYROLL_REQUEST_KIND_MISMATCH`, `BANK_NOT_IN_CATALOGUE` chưa có câu riêng ở frontend (hiện câu lỗi chung; chỉ gặp khi gọi thẳng máy chủ hoặc trang đã cũ) vì đặc tả chưa có câu cho hai trường hợp này.

---

## TASK-1358: lịch sử thay đổi dùng bảng chung

BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026): cả năm màn Lịch sử thay đổi hiện 20 mốc mới nhất rồi nút "Xem thêm", không chia trang 50 dòng, không phải chờ Figma. Case H84, H85, E74 đến E77, R78, R79.

- Tab của hồ sơ dùng `RecordHistoryPanel` của `features/record-history` như người dùng, vai trò (US-06, US-08): hai ô ngày, bảng năm cột, hai câu trống, câu khoảng ngày ngược và ngày sai, khung lỗi có nút Tải lại, `limit` 20 và `upTo` từ trang hai. Phần riêng của màn chỉ còn cách viết một dòng (`features/employee/history-format.ts`).
- Tab Lịch sử thay đổi chỉ đọc API khi được mở, và đọc lại mỗi lần mở; thẻ Thông tin chung ẩn hẳn khi sang tab lịch sử (`.column[hidden]`).
- Backend không đổi: route đã nhận `page`, `limit`, `upTo`. Thêm test e2e đọc 45 mốc trong lúc có người sửa (`test/support/history.ts`).

## Hồ sơ vừa bị người khác xóa (MSG-CHUNG-10)

Làm chung với phòng ban; cách làm và bảng ảnh hưởng ở mục cùng tên trong plan của US-07. Case R82, R83.

## TASK-1463, TASK-1464: sửa mã nhân viên, ba số cá nhân ở biểu mẫu Sửa (bug, 2026-12-29)

Đặc tả: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, QT-21 a, QT-21a, 4.8 luồng sửa bước 1, Bảng 3.3b, Bảng 4.8. Case H103 đến H110, E101 đến E105, E109, E113, R101 đến R106.

- **Mã:** `PATCH /employees/:id` nhận thêm `code`, không bắt buộc: bỏ trống trường thì giữ mã, để biểu mẫu mở từ bản trước vẫn lưu được. Mã chỉ được kiểm khi đổi (QT-22): thiếu, ký tự, trùng; unique index quyết định khi hai người lưu cùng lúc. Không có migration.
- **Ký tự của mã:** áp cho mã được sửa và hồ sơ nghỉ trước 2027. Khi thêm hồ sơ thường vẫn chờ TASK-1288.
- **Ba số:** API không đổi. Máy chủ chỉ trả bản che; số đủ chỉ có qua `POST /employees/:id/reveal`, mỗi lần một dòng nhật ký. Biểu mẫu giữ số đủ riêng cho từng ô, không dùng chung với trang chi tiết, không vào cache. Lưu xong thì trang chi tiết bỏ mọi số đang hiện.
- **Ô đã có số chiếm trọn một hàng** của biểu mẫu: nửa hàng cùng hai nút thì cắt mất 4 số cuối.

| Phần khác bị chạm tới | Vì sao | Case |
| --- | --- | --- |
| Bút toán, sổ chi tiết (FIN-13) | Hiện mã nhân viên, đọc từ hồ sơ | H104 |
| Lịch sử thay đổi, nhật ký | Thêm trường Mã nhân viên | H103 |
| Báo cáo ngoại lệ hằng tháng | Thêm việc "Sửa mã nhân viên" của Bảng 3.3b | H110 |
| Thẻ Tài khoản nhận lương ở trang chi tiết | Dùng chung nút Hiện, Ẩn | H109 |
| Bộ lọc Phòng ban của danh sách | Dùng chung `form-options`; chỉ danh sách tài khoản đổi | H50 |
| Ô mã tài khoản kế toán (FIN-02) | `keepDigits` chuyển sang `lib`, hành vi không đổi | Test của `features/account` |
