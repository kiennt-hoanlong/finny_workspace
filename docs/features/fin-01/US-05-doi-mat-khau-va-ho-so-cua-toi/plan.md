# Plan: Đổi mật khẩu và Hồ sơ của tôi

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: độ dài mật khẩu 8 đến 128, kiểu dữ liệu của hồ sơ và phiên, mã lỗi mới (mật khẩu hiện tại sai, mật khẩu mới trùng cũ, pháp nhân mặc định không hợp lệ) | E01 | `packages/shared/src/auth.ts`, `profile.ts` mới, `api-error.ts` |
| 2 | Đổi mật khẩu: kiểm mật khẩu hiện tại (đếm chung với đăng nhập sai), lưu, nhật ký, email, kết thúc mọi phiên, trong một lần lưu | H01, H03, E02 đến E04, R01 đến R03, R05 | `finny_be/src/modules/auth/password-change.service.ts` mới, `auth.controller.ts`, `password-confirmation.service.ts` |
| 3 | Mẫu email "mật khẩu đã đổi" | H01 | `modules/notifications/notification-templates.ts`, `notification-kinds.ts` |
| 4 | Hồ sơ của tôi: đọc hồ sơ, lần đăng nhập trước, phòng ban, vai trò, phiên đang mở | H04 đến H06, H09 | `modules/profile/*` mới |
| 5 | Sửa số điện thoại và pháp nhân mặc định, có nhật ký | H07, E05, E06, R07, R08 | `modules/profile/*`, `modules/users/users.service.ts` |
| 6 | Kết thúc một phiên khác của mình, có nhật ký | H08, R09, R10 | `modules/profile/*`, `modules/sessions/sessions.service.ts` |
| 7 | Server của frontend: cho phép các route mới đi qua | H01, H04 | `finny_fe/server/backend-proxy.ts` |
| 8 | Trang đổi mật khẩu theo Figma 382:732: ba ô, câu báo từng nhánh, câu báo 1a, về trang đăng nhập sau khi đổi; xử lý mã lỗi phải đổi mật khẩu | H01 đến H03, R01 đến R06 | `finny_fe/src/features/auth/*`, `pages/change-password-page.tsx` |
| 9 | Trang Hồ sơ của tôi: các khối chỉ xem, biểu mẫu sửa, danh sách phiên và hộp xác nhận kết thúc phiên; mục trong menu tài khoản | H04 đến H08, E05, R07 | `finny_fe/src/features/profile/*` mới, `pages/profile-page.tsx` mới, locale `vi` và `en` |
| 10 | Server của frontend chuyển tiếp chuỗi trình duyệt của người dùng tới backend ở mọi lời gọi, để phiên và nhật ký ghi đúng thiết bị | H10 | `finny_fe/server/backend-request.ts` |
| 11 | Cập nhật tài liệu | — | `finny_be/README.md`, `.claude/rules/security-backend.md` |

## Quyết định kỹ thuật

- **Không làm danh sách mật khẩu phổ biến** (chủ dự án chốt ngày 2026-12-09). Đây là chỗ lệch đặc tả QT-03 b, cần báo BA. Phần còn lại của chính sách theo đặc tả: 8 đến 128 ký tự, có cả chữ và số, khác mật khẩu đang dùng.
- **Mật khẩu chỉ được thay khi mật khẩu vừa kiểm còn nguyên** (một lệnh ghi có điều kiện), nên hai lần đổi cùng lúc không ghi đè lên nhau, và lần đăng nhập đang kiểm mật khẩu cũ không mở được phiên.
- **Hai lần nhập mật khẩu mới được so ở màn hình**; máy chủ chỉ nhận một giá trị.
- **Kết thúc phiên đang dùng không đi qua đường "kết thúc phiên khác"**: việc đó là Đăng xuất.
- **Loại thiết bị của một phiên suy từ chuỗi trình duyệt** thành Điện thoại, Máy tính bảng hoặc Máy tính, kèm tên trình duyệt.
- **Đổi mật khẩu trong một phiên đã mở không xét hạn 24 giờ của mật khẩu tạm**: hạn đó chặn ở bước đăng nhập. Cần BA xác nhận.
- **Khóa cứng của vai trò Quản trị (QT-31.5, QT-31.6) không làm ở story này** (chủ dự án chốt): guard phân quyền hiện chỉ cộng ô quyền theo vai trò.

## Bổ sung theo đặc tả v2.39 (TASK-1144)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểm nút Hủy của hộp hỏi lại mật khẩu giữ dữ liệu biểu mẫu (đã có, thêm test nếu thiếu) | H11 | `finny_fe/src/features/auth/components/confirm-password-dialog.test.tsx` |
| 2 | Câu H1c khi chưa có hồ sơ nhân viên | H12 | locale `profile` (`employments.empty`), `profile-employments` test |

- Nút Đăng xuất trên màn hình đổi mật khẩu lần đầu (1a) hoãn: Figma chưa vẽ, TASK-1144 ghi chỉ làm nếu Figma có.

## Sửa bug TASK-1348: mỗi ô mật khẩu trống một câu báo (2026-12-26)

Bỏ trống Mật khẩu mới và Nhập lại mật khẩu mới thì cả hai ô tô đỏ nhưng chỉ ô đầu có câu báo. `changePasswordFormSchema` gặp ô trống là dừng, không kiểm 2b, 2c, 2d; `change-password-form.tsx` chỉ hiện câu 2e cho ô trống đầu tiên (`firstMissing`).

- **Nguyên nhân: sai sót khi code.** Mục 6 dòng 8 ("Một lần bấm Lưu hiện cùng lúc mọi trường sai, mỗi trường một câu báo") đã có ở `docs/product/release-0/fin-01/examples-and-nfr.md` từ commit f9768d61 (2026-12-09), trước commit code cb712204 (2026-12-10). `/work` thêm bài học vào `lessons.md`.
- **Căn cứ:** finny-tai-lieu-ba `docs/r0-fin-01.md` commit 22596f2: 4.2 ngoại lệ 2a đến 2e, Bảng 4.2b (tên ô), mục 6 dòng 8 và dòng 22 f.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test frontend viết trước cho từng case; theo code ở develop thì R06 và R16 xanh sẵn (giữ làm rào chắn), các case còn lại đỏ | R06, R11 đến R16, E07 | `finny_fe/src/features/auth/components/change-password-form.test.tsx` |
| 2 | Schema: báo 2e cho từng ô trống rồi kiểm tiếp ô đã nhập: 2b cho ô mới; 2d khi ô hiện tại và ô mới đều đã nhập; 2c khi hai ô mật khẩu mới đều đã nhập. Bỏ `PASSWORD_MISSING_KEY` nếu không còn nơi dùng | R06, R11 đến R15 | `finny_fe/src/features/auth/schemas.ts` (`changePasswordFormSchema`) |
| 3 | Biểu mẫu: bỏ `firstMissing`, ô nào có lỗi thì hiện câu của ô đó; sửa comment ở ô nhập | R11, R12, E07 | `components/change-password-form.tsx`, `components/change-password-field.tsx` |
| 4 | Chạy lint, prettier, type-check, `test:ci`, `i18n:check` của frontend; kiểm trên app thật R06, R11 đến R16, E07 | mọi case trên | — |

- Không migration, không đổi API, backend, `@finny/shared`, locale: khóa `auth.changePassword.missing` đã nhận `{{field}}` và nhãn ô thứ ba đã là "Nhập lại mật khẩu mới" (vi), "Repeat new password" (en).
- Câu của ô thứ ba ghép theo tên ô ở Bảng 4.2b ("Chưa nhập Nhập lại mật khẩu mới. Hãy nhập đủ ba ô mật khẩu"), khác câu QC ghi trong bug; `/work` comment trên task nêu căn cứ.
- Ô đã nhập không bị so với ô trống (2c, 2d chỉ xét khi cả hai ô đã nhập): đặc tả không nói, xem câu hỏi 2 của story.
- R16 đi qua máy chủ (ô hiện tại chỉ có khoảng trắng nhận 2a): bug không đổi phần này, case chỉ để kiểm lại dòng 22 f.
- Không đụng: câu báo khi dán quá dài (`input.cut`), danh sách mật khẩu phổ biến, giao diện biểu mẫu (TASK-1349).
