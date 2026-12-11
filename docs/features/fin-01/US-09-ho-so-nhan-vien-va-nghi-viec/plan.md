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
