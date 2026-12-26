# Plan: Quản lý người dùng

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: kiểu dữ liệu của danh sách, chi tiết, biểu mẫu người dùng; trạng thái tài khoản; mã lỗi mới (người cuối cùng, đã nghỉ việc, email bị khóa đổi, dữ liệu đã đổi, không tự làm với chính mình) | — | `packages/shared/src/user.ts`, `api-error.ts` |
| 2 | Migration chỉ thêm: bật `unaccent` để tìm họ tên không phân biệt dấu | H02 | `finny_be/prisma/migrations/*` |
| 3 | Bỏ các route `/users` của bộ khung (tạo với mật khẩu và vai trò kiểu cũ, sửa vai trò) | R10 | `modules/users/*` |
| 4 | Danh sách và chi tiết: theo pháp nhân đang làm việc, tìm, lọc, trạng thái Tạm khóa, phần Tổng giám đốc thấy thêm quản trị viên | H01 đến H03, H13, H19, R15 | `modules/users/user-directory.service.ts` mới, `users.controller.ts` |
| 5 | Mẫu thông báo mới và chọn người nhận: tài khoản mới, đổi email, khóa, mở khóa, khóa khẩn; email bảo mật đổi email, đã khóa, khóa khẩn | H04, H07, H09, H11, H12, H15, H18, R17 | `modules/notifications/*` |
| 6 | Thêm người dùng | H04, H05, E02, E04, E05, E07, R01 đến R03 | `modules/users/user-accounts.service.ts` mới |
| 7 | Sửa, đổi email (lịch sử email, kết thúc phiên, xóa khóa tạm, mật khẩu tạm mới), chặn khi người khác vừa sửa | H06 đến H09, E03, E06, R04, R16 | `user-accounts.service.ts`, `login-attempts.service.ts` |
| 8 | Cấp lại mật khẩu tạm, gỡ khóa tạm | H10, H11, H17, R06 | `user-accounts.service.ts`, `temporary-password.service.ts` |
| 9 | Khóa tay với kiểm người cuối cùng ngay lúc ghi, nơi đang đứng tên; mở khóa | H12 đến H16, H20, E01, E08, R07 đến R09, R11, R12 | `modules/users/user-locks.service.ts` mới |
| 10 | Khóa khẩn: không qua ô quyền, kiểm vai trò Tổng giám đốc đang hoạt động | H18, R13 | `user-locks.service.ts`, `users.controller.ts` |
| 11 | Gắn ô quyền và xác nhận mật khẩu cho từng route; kiểm từ chối | R05, R14 | `users.controller.ts` |
| 11a | Trang "Hệ thống tổng quan" (FIN-01 4.12, đặc tả v2.29): lối vào chung, mỗi ô hiện theo quyền Xem của phân hệ | H21 | `finny_fe/src/pages/system-page.tsx` |
| 12 | Frontend: mục menu Người dùng, trang danh sách có tìm, lọc, phân trang | H01 đến H03, H19, R15 | `finny_fe/src/features/user/*` mới, `pages/users-page.tsx` |
| 13 | Frontend: biểu mẫu Thêm và Sửa với các câu báo 3a đến 3e | H04, H06 đến H08, E03, E07, R01 đến R04, R16 | `features/user/components/*` |
| 14 | Frontend: trang chi tiết với các nút theo trạng thái và quyền, hộp xác nhận khóa, mở khóa, cấp lại, gỡ khóa tạm, khóa khẩn | H10, H12 đến H18, R06 đến R13 | `features/user/components/*`, `pages/user-detail-page.tsx` |
| 15 | Cập nhật tài liệu | — | `finny_be/README.md`, `docs/operations.md` |

## Quyết định kỹ thuật

- **Thông báo kiểm soát chỉ gửi email** (chưa có Lark), như US-04.
- **Khóa tay chạy trong giao dịch tuần tự hóa**: đếm quản trị viên và Tổng giám đốc đang hoạt động của từng pháp nhân rồi mới ghi, nên hai lần khóa cùng lúc không thể cùng làm mất người cuối cùng.
- **Chặn "người khác vừa sửa" bằng thời điểm sửa gần nhất** mà biểu mẫu gửi kèm: lệnh ghi chỉ khớp khi thời điểm đó còn nguyên.
- **Trạng thái Tạm khóa không lưu trên tài khoản**: tính từ các cặp email và IP đang bị khóa tạm.
- **Email trùng do chỉ mục duy nhất quyết định**, không kiểm trước rồi ghi.
- **Khóa khẩn không dùng ô quyền**: route kiểm trực tiếp vai trò Tổng giám đốc đang hoạt động của người gọi và vai trò Quản trị của tài khoản bị khóa.
- **Email mật khẩu tạm gửi lỗi thì không tự gửi lại** (FIN-04 QT-41; chủ dự án chốt lại ngày 2026-12-10, bỏ hàng đợi Redis đã định trước đó): quản trị viên bấm Cấp mật khẩu tạm, việc đó sinh mật khẩu mới và một thông báo mới.

## Chưa làm, để triển khai sau

- **Báo bộ phận Nhân sự khi khóa một trưởng phòng** (UC 4.5 bước 5a, Bảng 3.3c): đặc tả yêu cầu gửi tin Lark cho người giữ vai trò Nhân sự. Story này chưa gửi tin nào vì chưa có Lark (FIN-04). Màn hình vẫn hiện nguyên văn câu của đặc tả "Đã báo bộ phận Nhân sự", nên câu đó chưa đúng cho tới khi việc này được làm.
- **Liên kết tới pháp nhân và phòng ban** trong các dòng "đang đứng tên" (5a): chờ có trang Pháp nhân, Phòng ban (US-07).
- **Báo quản trị viên khi một thông báo gửi lỗi hẳn** (FIN-04 QT-28.2 b, QT-41 d): thuộc phần hạ tầng thông báo của FIN-04, chưa có.

## Bổ sung theo đặc tả v2.39 (TASK-1144)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Câu hỏi xác nhận Cấp mật khẩu tạm, Mở khóa theo v2.39 | H22, H23 | locale `user` (`reissue.confirm`, `unlock.confirm`), test hộp hỏi |
| 2 | Kiểm Gỡ khóa tạm không hỏi, Khóa khẩn ở lại trang chi tiết (đã có, thêm test nếu thiếu) | H24, H25 | `user-detail.test.tsx` |
| 3 | Chữ gợi ý ô Pháp nhân mặc định | H26 | locale `user` (`form.defaultCompanyLater`, `detail.defaultCompanyLater`) |
| 4 | Trang chi tiết trả số lần sai của từng khóa tạm; câu khóa tạm dùng số đó | E09 | `finny_be/src/modules/auth/login-attempts.service.ts` (`findLocks`), `user-admin.view.ts`, `packages/shared/src/user-admin.ts`, `finny_fe/src/features/user` (schema, câu), locale `user` |

- Giữ họ tên lúc ghi trong nhật ký (Bảng 4.4 dòng 2) hoãn tới khi gộp US-07, theo quyết định của chủ dự án ngày 2026-12-10.
- Chữ gợi ý theo cách đoán đã ghi ở câu hỏi PO: "Tự điền ở lần gán vai trò đầu tiên".
- Số lần trong câu khóa tạm không vượt `LOGIN_MAX_ATTEMPTS`: các lượt gửi cùng lúc có thể đếm quá ngưỡng nhưng chỉ chừng đó mật khẩu được kiểm (review).
- Dòng gợi ý dưới ô Pháp nhân mặc định đổi theo Bảng 4.4 dòng 4: "Chỉ chọn trong các pháp nhân người này có vai trò" (review).
- Giới hạn đã biết (review): trang chi tiết hiện "Tự điền ở lần gán vai trò đầu tiên" khi không có pháp nhân nào chọn được, kể cả người có vai trò mà mọi pháp nhân đều ngừng hoạt động; API chi tiết chưa trả thông tin có vai trò ở đâu hay không.

## Sửa bug TASK-1369: lựa chọn trống ở biểu mẫu Sửa người dùng (2026-12-26)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Luôn hiện lựa chọn trống, chữ xám "Chọn pháp nhân" (chủ dự án chốt ngày 2026-12-27), ở đầu ô Pháp nhân mặc định, bỏ prop `hasNoDefaultCompany` | H27 | `finny_fe/src/features/user/components/user-form-fields.tsx`, `edit-user-dialog.tsx` và test |
| 2 | Test e2e xóa pháp nhân mặc định đang hợp lệ, kèm nhật ký; không sửa code backend | H27 | `finny_be/test/user-edits.e2e-spec.ts` |

- Nguyên nhân: tài liệu thay đổi. Bảng 4.4 dòng 4 lúc code không nói tới lựa chọn trống. Không migration, không đổi API.

## Sửa bug: tự điền pháp nhân mặc định ở lần gán vai trò đầu tiên (2026-12-26)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test e2e viết trước | H28, E10, E11, E12, R18 | `finny_be/test/roles.e2e-spec.ts` |
| 2 | Trong giao dịch gán vai trò: người chưa giữ vai trò nào thì đặt pháp nhân mặc định là pháp nhân của lần gán, kèm dòng nhật ký Sửa người dùng | H28, E10, E11, E12, R18 | `finny_be/src/modules/roles/role-assignments.service.ts`, `finny_be/src/modules/users/users.service.ts` |

- Nguyên nhân: sai sót khi code. QT-08 c và Bảng 4.4 dòng 4 đã có quy tắc này từ v2.39; story chỉ làm chữ gợi ý "Tự điền ở lần gán vai trò đầu tiên".
- Chủ dự án chốt ngày 2026-12-26: người đã có vai trò từ trước và tám tài khoản của script cài đặt để yên, không điền bù; người không có vai trò nào thì ô trống, nên được gán lại thì tự điền.
- Biểu đồ 5 và 7 trong `sequences.md` còn theo bản cũ, chưa vẽ bước tự điền; khi cần đối chiếu thì đọc repo BA.
- Không migration, không đổi API.
