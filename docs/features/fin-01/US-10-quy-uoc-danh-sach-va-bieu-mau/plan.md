# Plan: Quy ước chung cho biểu mẫu FIN-01: giới hạn độ dài ô (NFR 8)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hook `usePasteCut` và component `LimitedInput` trong mindra-ui: `maxLength` chặn gõ quá, dán dài hơn thì hiện câu truyền vào dưới ô, gõ tiếp thì ẩn | E01, E02, E03 | `finny_fe/src/mindra-ui/hooks/use-paste-cut.ts`, `finny_fe/src/mindra-ui/components/input/limited-input.tsx` (+ test, css) |
| 2 | Câu NFR 8 dùng chung ở locale `common` (`input.cut`) | — | `finny_fe/src/i18n/locales/*/common.json` |
| 3 | Hộp Thêm, Sửa người dùng: Email, Họ và tên, Số điện thoại; hộp hỏi lại mật khẩu của màn hình Người dùng; ô tìm người dùng | H01, H02, H06 | `features/user/components/user-form-fields.tsx`, `password-action-dialog.tsx`, `user-search-input.tsx`, `create-user-dialog.test.tsx` |
| 4 | Hồ sơ của tôi: Số điện thoại | H03 | `features/profile/components/profile-account-form.tsx`, `my-profile.test.tsx` |
| 5 | Đăng nhập (Email, Mật khẩu), Đổi mật khẩu, hộp hỏi lại mật khẩu: `PasswordInput` nhận `fieldName` để báo | H04, H05, H06 | `features/auth/components/password-input.tsx`, `change-password-field.tsx`, `confirm-password-dialog.tsx`, `login-form.tsx` |

## Quyết định kỹ thuật
- `LimitedInput` nằm ở mindra-ui và nhận sẵn câu báo qua prop, vì feature không được import `@/components/common` (chiều phụ thuộc của repo) và mindra-ui không dùng i18n.
- Câu báo hiện ngay dưới ô với màu của FieldError; Figma chưa vẽ trạng thái này.
- Hai test cũ gõ 31 ký tự vào Số điện thoại để kiểm câu lỗi độ dài được thay bằng test NFR 8: ô không nhận quá 30 ký tự nên câu lỗi đó không còn xuất hiện ở giao diện; máy chủ vẫn kiểm độ dài như cũ.
- NFR 19 a và QT-29 f chờ design (quyết định của chủ dự án ngày 2026-12-10).
- Cập nhật 2026-12-17: Figma 4.6, 4.7 đã vẽ câu báo ở góc trên bên phải (component Callout dùng làm Toast). mindra-ui có `ToastProvider`, `useToast` (tự ẩn sau 5 giây theo NFR 19 a), mới dùng ở màn Pháp nhân, Phòng ban; màn khác của FIN-01 chưa chuyển sang. QT-29 f (sắp theo tiêu đề cột) vẫn chờ design.
- Sau review round 1: biết một lần dán bị cắt bằng cách đọc ô ngay sau lần dán (chữ dán không còn nguyên trong ô), nên đúng cả với ô không có vùng chọn (`type="email"`), chuỗi có xuống dòng, ô chỉ đọc. Câu báo ẩn khi giá trị ô đổi, không theo mọi phím.
- `LimitedInput` nhận `suffix` cho nút Hiện/Ẩn: `PasswordInput` dùng lại nó, bắt buộc `maxLength` và `fieldName`. Ba ô của Đổi mật khẩu đều có giới hạn 128.
- Ô tìm người dùng có tên riêng trong câu báo ("Ô tìm"), ô và câu báo nằm trong một khối của thanh lọc.

