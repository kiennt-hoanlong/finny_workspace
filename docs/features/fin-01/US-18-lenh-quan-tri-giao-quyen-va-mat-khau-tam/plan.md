# Plan: Lệnh quản trị giao quyền và cấp lại mật khẩu tạm

| # | Việc | File |
| - | ---- | ---- |
| 1 | Phần chung: tên việc, tham số `--name`, `--remove-role`, câu kết quả và mẫu thông báo theo từng việc; service nhận kết quả của mỗi việc rồi ghi nhật ký, gửi mật khẩu tạm, gửi tin | `common/rules/admin-command-job.ts`, `modules/admin-command/admin-command.*.ts`, `admin-command-job.ts`, `notification-templates.ts` |
| 2 | Quy tắc 3d, 3e, 3f của ba việc, hàm thuần có unit test | `role-job.rules.ts` |
| 3 | Cấp lại mật khẩu tạm | `reissue-password-job.service.ts` |
| 4 | Gỡ, gán vai trò dùng chung; gán Tổng giám đốc; giao quyền quản trị | `role-change.service.ts`, `assign-ceo-job.service.ts`, `grant-admin-job.service.ts` |
| 5 | Đọc vai trò, tìm người giữ vai trò khác, khóa quản trị viên cũ | `modules/users/user-recovery.service.ts` |
| 6 | Test e2e với database thật; tài liệu vận hành | `test/admin-command-jobs.e2e-spec.ts`, `docs/operations.md` mục 14 |

## Quyết định kỹ thuật

- **Không cần migration.** `admin_command_runs.job` là chữ và bảng không gắn với việc mở khóa.
- **Nhật ký cùng dạng với thao tác trên màn hình** (gán, gỡ vai trò, thêm tài khoản, khóa khi nghỉ việc), để Lịch sử thay đổi đọc được mà không phải sửa.
- **Trùng unique index** (tài khoản hoặc vai trò vừa được lưu ở nơi khác) thì chạy lại một lần: lần sau đọc thấy dữ liệu mới và dừng với đúng câu của Bảng 3.4.
- **Pháp nhân mặc định**: người không còn vai trò nào trước khi gán thì lấy pháp nhân đang hoạt động đầu tiên trong văn bản (QT-08 c).
- **Mật khẩu tạm được băm trước transaction** cả khi giao quyền cho người đã có tài khoản, vì chỉ trong transaction mới biết có phải thêm tài khoản không; không dùng tới thì bỏ.
- `--name` hay `--remove-role` đi với việc không dùng tới thì lệnh từ chối, không bỏ qua trong im lặng.
