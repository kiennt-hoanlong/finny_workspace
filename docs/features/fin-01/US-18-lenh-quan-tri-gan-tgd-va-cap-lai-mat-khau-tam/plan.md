# Plan: Lệnh quản trị gán Tổng giám đốc và cấp lại mật khẩu tạm

Làm trên phần chung của lệnh ở US-15 (`finny_be/src/modules/admin-command/`). Không đổi schema, không có migration: `admin_command_runs.job` là chữ, `user_company_roles.assignedById` để trống cho lệnh.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test e2e viết trước cho mọi case của file TC, gọi thẳng service của lệnh như `test/admin-command.e2e-spec.ts`; phần dựng dữ liệu và chạy lệnh dùng chung đặt ở `test/support/admin-command.ts` | mọi case | `finny_be/test/admin-command-assign-ceo.e2e-spec.ts`, `admin-command-reissue-password.e2e-spec.ts`, `support/admin-command.ts` |
| 2 | Hai tên việc mới `assign-ceo`, `reissue-password`; `--admins-unavailable` bị từ chối với `assign-ceo` | R06 | `common/rules/admin-command-job.ts`, `admin-command.input.ts` và spec |
| 3 | Hàm thuần có unit test: `decideReissue`, `decideCeoAssignment` (3d, 3e, 3f); tách các bước chung với `decideUnlock` | R01 đến R10, E02 | `admin-command.rules.ts` và spec |
| 4 | Câu của Bảng 3.4 cho hai việc (bước 6, 3e, hai vế 3f) và câu đã chốt; câu kết quả soạn theo từng việc, `composeAdminCommandReport` thay `composeUnlockReport` | H01, H08, R01 đến R03, E04 | `admin-command.report.ts` và spec, `admin-command.runner.ts` |
| 5 | Giao diện của một việc: `save` trả mọi dòng nhật ký và tên vai trò cho thông báo; `finish` trả câu bước 6. Phần chung ghi từng dòng nhật ký | H03, H10 | `admin-command-job.ts`, `admin-command.service.ts` |
| 6 | Phần mật khẩu tạm dùng chung cho mở khóa và cấp lại (kết thúc phiên, xóa khóa tạm, gửi thư) | H08, E04, E05 | `admin-command-password.service.ts` mới, `unlock-job.service.ts` |
| 7 | Việc cấp lại mật khẩu tạm: dùng `UserCredentialsService.issueTemporaryPassword` (câu lệnh có điều kiện "không Đã khóa" của nút Cấp mật khẩu tạm) | H08 đến H12, E04 đến E06, R07 đến R10 | `reissue-password-job.service.ts` mới |
| 8 | Việc gán Tổng giám đốc: đọc mọi vai trò đang giữ, ghi một dòng `user_company_roles` cho mỗi pháp nhân, pháp nhân mặc định (QT-08 c), kết thúc phiên | H01 đến H07, E01 đến E03, E07, R01 đến R06 | `assign-ceo-job.service.ts` mới, `users/user-recovery.service.ts` |
| 9 | Mẫu thông báo kiểm soát của hai việc (Bảng 3.3a dòng 19), tên vai trò trong tin theo QT-24 d | H02, H09 | `notifications/notification-kinds.ts`, `notification-templates.ts` và spec |
| 10 | Hướng dẫn chạy: `docs/operations.md` mục 14 (tham số, ví dụ từng việc, mã thoát, giới hạn); bảng lệnh ở `finny_be/README.md` | — | `docs/operations.md`, `finny_be/README.md` |
| 11 | Chạy lint, prettier, type-check, test, test e2e của backend | mọi case | — |

## Quyết định kỹ thuật

- **Story riêng US-18**, không sửa US-15: hai việc có nguồn đặc tả, test case và người hỏi riêng (QC, phiếu 1230-151259). Số 18 là số kế tiếp số lớn nhất của fin-01.
- **Tên việc**: `assign-ceo` (gán vai trò Tổng giám đốc) và `reissue-password` (cấp lại mật khẩu tạm), cùng chữ với nút "Cấp mật khẩu tạm" của màn hình (`reissueTemporaryPassword`). Các tham số khác giữ như US-15.
- **Phần riêng của một việc trả mọi dòng nhật ký** (`IJobChange.entries`), phần chung ghi từng dòng với cùng ngữ cảnh "người chạy, văn bản". Gán Tổng giám đốc cần nhiều dòng; mở khóa và cấp lại mật khẩu vẫn một dòng.
- **Câu kết quả theo từng việc**: `finish` của một việc trả câu bước 6 và việc đó đã trọn chưa (`isComplete`, sai khi mật khẩu tạm không gửi được). Phần chung chỉ thêm dòng thông báo lỗi và chọn mã thoát. Mọi câu chữ vẫn nằm ở `ADMIN_COMMAND_TEXT`.
- **Gán Tổng giám đốc ghi thẳng `user_company_roles` trong transaction của lệnh**, không qua `RoleAssignmentsService` của màn hình: màn hình chặn vai trò Tổng giám đốc (QT-45.3 d), chặn pháp nhân đang ngừng hoạt động và hỏi lại mật khẩu, còn lệnh được làm cả ba (QT-48 d, QT-16.3 a). Dòng nhật ký dùng `composeAssignmentKey` và cùng dạng `before`, `after` với màn hình. Phần đọc tài khoản vẫn qua `UserRecoveryService` (thêm mọi vai trò đang giữ).
- **3e dùng `findRoleConflict` của `@finny/shared`**, hàm màn hình Gán vai trò đang dùng, cho từng pháp nhân trong văn bản với vai trò Tổng giám đốc: Quản trị ở bất kỳ đâu (QT-45.1 b) và Kế toán, Kế toán trưởng cùng pháp nhân (QT-27 c). Thủ quỹ không cản.
- **Thứ tự kiểm của gán Tổng giám đốc**: phần chung (3a, email có tài khoản, 3b, 3c, pháp nhân của 3f), rồi nghỉ việc (3f), Đã khóa (3f), đã giữ vai trò (3f), vai trò bị cấm (3e). Một nhóm sai thì dừng ở nhóm đó.
- **Thứ tự kiểm của cấp lại mật khẩu tạm**: phần chung, rồi nghỉ việc (3f), Đã khóa (3f), không giữ Quản trị, 3d. Câu lệnh đặt mật khẩu vẫn có điều kiện "không Đã khóa": tài khoản vừa bị khóa ở nơi khác thì lệnh dừng với câu 3f, không đổi gì (E06).
- **Hai lệnh gán cùng người, cùng pháp nhân chạy cùng lúc** (hai số văn bản): transaction tuần tự hóa cho một lệnh lưu, lệnh kia chạy lại, thấy vai trò đã có và dừng với câu 3f; số văn bản của nó chưa bị dùng (E01).
- **Mật khẩu tạm của mở khóa và cấp lại dùng chung một phần** (`AdminCommandPasswordService`): băm trước transaction, kết thúc phiên và xóa khóa tạm trong transaction, quên cửa sổ đếm lần sai và gửi thư sau khi lưu.

## Bảy câu hỏi đã chốt

Tự chốt ngày 2026-12-30 theo hướng hợp lý nhất (như US-15), không chặn việc để hỏi BA; đặc tả BA chưa ghi. Nội dung từng câu ở mục Open questions của story.

## Giới hạn đã biết

- Gán Tổng giám đốc chưa gỡ được vai trò theo văn bản: người được giao còn giữ vai trò bị cấm thì quản trị viên gỡ trên màn hình rồi chạy lại (câu 1).
- Lệnh so mã pháp nhân đúng từng chữ, như US-15.

Last synced: 2026-12-30
