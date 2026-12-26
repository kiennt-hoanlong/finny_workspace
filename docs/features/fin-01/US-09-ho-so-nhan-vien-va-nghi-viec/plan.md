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

## TASK-1358: lịch sử thay đổi dùng bảng chung

BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026): cả năm màn Lịch sử thay đổi hiện 20 mốc mới nhất rồi nút "Xem thêm", không chia trang 50 dòng, không phải chờ Figma. Case H61, H62, E61 đến E64, R59, R60.

- Tab của hồ sơ dùng `RecordHistoryPanel` của `features/record-history` như người dùng, vai trò (US-06, US-08): hai ô ngày, bảng năm cột, hai câu trống, câu khoảng ngày ngược và ngày sai, khung lỗi có nút Tải lại, `limit` 20 và `upTo` từ trang hai. Phần riêng của màn chỉ còn cách viết một dòng (`features/employee/history-format.ts`).
- Tab Lịch sử thay đổi chỉ đọc API khi được mở, và đọc lại mỗi lần mở; thẻ Thông tin chung ẩn hẳn khi sang tab lịch sử (`.column[hidden]`).
- Backend không đổi: route đã nhận `page`, `limit`, `upTo`. Thêm test e2e đọc 45 mốc trong lúc có người sửa (`test/support/history.ts`).
