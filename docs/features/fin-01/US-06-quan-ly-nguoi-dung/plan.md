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

- Giữ họ tên lúc ghi trong nhật ký (Bảng 4.4 dòng 2) hoãn tới khi gộp US-07, theo quyết định của chủ dự án ngày 2026-12-10. Cập nhật 2026-12-25: bản BA `5f69317` không còn yêu cầu này, chỉ chứng từ giữ họ tên lúc ghi.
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

## Bổ sung theo bản BA ngày 2026-12-25: tài khoản bị khóa khẩn không mở khóa trên màn hình (TASK-1360)

Nguyên nhân: đặc tả thay đổi. Bản v2.39 trong repo ghi "một quản trị viên khác mở ở 4.5" (QT-10a e, M1b cũ) và code làm đúng bản đó (R12). Bản BA ngày 2026-12-25 (finny-tai-lieu-ba `docs/r0-fin-01.md`, commit `5f69317`) đổi thành chỉ mở theo văn bản qua lệnh QT-48. Không phải sai sót khi code, không thêm bài học.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: mã lỗi `USER_EMERGENCY_LOCKED`; một trường boolean mới trong `IUserActions` (người xem lẽ ra có nút Mở khóa nhưng tài khoản bị khóa khẩn); build lại `@finny/shared` | — | `packages/shared/src/api-error.ts`, `user-admin.ts` |
| 2 | Migration chỉ thêm: cột `users.isEmergencyLocked` kiểu boolean, mặc định `false`; cùng file đó đánh dấu tài khoản đang bị khóa khẩn từ trước bằng cách nối với nhật ký. Test migration viết trước, trên cơ sở dữ liệu riêng | E16, E17 | `finny_be/prisma/schema.prisma`, `prisma/migrations/<mới>/migration.sql`, `test/emergency-lock-flag-migration.e2e-spec.ts` (theo mẫu `login-attempt-method-migration.e2e-spec.ts`) |
| 3 | Mọi câu lệnh khóa ghi dấu ngay trong câu `updateMany` đổi trạng thái: khóa khẩn ghi `true`; khóa tay và tự khóa khi nghỉ việc ghi `false`. Dòng nhật ký của lần khóa ghi thêm trường này | H29, H30, E18 | `modules/users/user-locks.service.ts` (`lockIn`), `modules/scheduler/resignation-job.service.ts` (`lock`) |
| 4 | Mở khóa từ chối ngay trong câu lệnh ghi có điều kiện; khi không khớp thì đọc lại để nêu lý do theo thứ tự: không Đã khóa, bị khóa khẩn, đã nghỉ việc. Lần mở khóa thành công đặt dấu về `false`. Sửa test e2e `R12` cho khớp quy tắc mới (xem dưới) | R19, R20, R21, R22, E15, E22 | `modules/users/user-credentials.service.ts` (`unlock`), `user-locks.service.ts`, `user-admin.errors.ts`, `test/user-locks.e2e-spec.ts` |
| 5 | Nút của trang chi tiết: `canUnlock` sai khi bị khóa khẩn, trường mới đúng khi người xem có quyền mở khóa; API chi tiết đọc dấu; khai Swagger; schema của test e2e và các `NO_ACTIONS` trong test | H29, H30, E13 | `modules/users/user-admin.rules.ts` và spec, `user-directory.service.ts`, `dto/user-detail-response.dto.ts`, `test/support/schemas.ts`, `test/users.e2e-spec.ts` |
| 6 | Frontend: schema và dữ liệu mẫu thêm trường mới; chữ xám M1b đặt ở vùng nút của tiêu đề, đứng ngoài menu "…" ở máy tính bảng và điện thoại; khóa locale mới ở `vi` và `en` | H29, H31, E20, R20 | `finny_fe/src/features/user/schemas.ts`, `components/user-action-buttons.tsx` (đang 178 dòng: tách component con nếu vượt 200), `components/user.module.css`, `i18n/locales/{vi,en}/user.json`, `test-utils/msw/fixtures.ts`, `components/user-detail.test.tsx`, `pages/user-pages.test.tsx` |
| 7 | Frontend: thêm mã lỗi mới vào `STALE_ACCOUNT_CODES`, để trang mở từ trước hiện câu "tài khoản đã thay đổi" đang có rồi tải lại | E14 | `finny_fe/src/features/user/format.ts`, `components/user-detail.test.tsx` |
| 8 | Trang chi tiết đọc lại từ máy chủ mỗi lần hiện lại (Back, mở lại trong vòng một phút). Đặt `staleTime: 0` cho `userDetailOptions` (session điều phối đã chốt, xem dưới) | H32, E21 | `finny_fe/src/features/user/queries.ts`, `pages/user-pages.test.tsx` |
| 9 | Câu lệnh tính lại dấu khóa khẩn, dùng sau khi quay lui về bản backend trước rồi lên lại; test chạy đúng câu lệnh trong tài liệu | E19 | `docs/operations.md` mục 5, `test/emergency-lock-flag-migration.e2e-spec.ts` |
| 10 | Tài liệu: dòng `POST /users/:id/unlock` trong bảng route (từ chối tài khoản bị khóa khẩn) | — | `finny_be/README.md` |
| 11 | Chạy lint, prettier, type-check, test của backend và frontend, `i18n:check`, test e2e của backend (có đổi schema Prisma và migration) | mọi case trên | — |

### Test hiện có phải đổi

- `finny_be/test/user-locks.e2e-spec.ts`, test `R12 is undone by another administrator, never by the locked one (M1b)`: đang mong `canUnlock: true`, lời gọi mở khóa trả 200, tài khoản về `ACTIVE` và có một email mật khẩu tạm. Đổi thành: `canUnlock: false`, trường mới `true`, lời gọi trả 409 `USER_EMERGENCY_LOCKED`, tài khoản vẫn `LOCKED`, không có email mật khẩu tạm; vế "người bị khóa tự mở bằng phiên cũ nhận 401" giữ nguyên. Đây là R19 và R22 mới.
- Mọi chỗ so `actions` bằng `toEqual({ ...NO_ACTIONS, ... })` phải thêm trường mới vào `NO_ACTIONS`: `finny_be/test/user-locks.e2e-spec.ts`, `finny_be/test/users.e2e-spec.ts`, `finny_be/src/modules/users/user-admin.rules.spec.ts`, `finny_fe/src/features/user/components/user-detail.test.tsx`, `finny_fe/src/pages/user-pages.test.tsx`, `finny_fe/src/test-utils/msw/fixtures.ts`.

### Quyết định kỹ thuật (TASK-1360)

- **Lưu một cột boolean có mặc định, không suy từ nhật ký mỗi lần mở khóa.** Nhật ký bị xóa theo hạn lưu (`RETENTION_PURGE`) và chỉ `AuditLogService` được đụng tới bảng đó, nên quy tắc không thể dựa lâu dài vào dòng `EMERGENCY_LOCK`. Cột boolean không cho null vì bộ lọc `not` của Prisma bỏ qua dòng null: cột loại khóa cho phép null sẽ làm mọi tài khoản khóa thường không mở được nếu viết điều kiện sơ ý.
- **Migration một lần là đủ** (`docs/operations.md` mục 5: thêm cột có default làm trong một release). Bản backend trước không nhắc tới cột này trong câu lệnh nào nên chạy tiếp được (E17).
- **Đánh dấu dữ liệu cũ bằng thời điểm khóa.** Điều kiện: tài khoản đang `LOCKED` và có dòng nhật ký `action = 'EMERGENCY_LOCK'`, `objectType = 'USER'`, `objectId` là tài khoản đó, mà `after.lockedAt` bằng đúng `users.lockedAt`. Mở khóa xóa `lockedAt` và lần khóa sau ghi thời điểm mới, nên trùng thời điểm nghĩa là lần khóa hiện tại chính là lần khóa khẩn; tài khoản đã được mở, hoặc đã mở rồi khóa tay lại, không khớp. Căn cứ DEC-002: `status`, `lockedAt` trong `after` không thuộc `PERSONAL_DATA_FIELDS` nên lưu dạng thường, không mã hóa; migration chỉ đọc `audit_logs` (trigger cấm sửa, xóa); chỉ mục `(objectType, objectId, seq)` phục vụ phép nối.
- **Migration không ghi dòng nhật ký và không đổi `updatedAt`.** Dấu chỉ chép lại một việc nhật ký đã có; migration không tính được mã kiểm tra nối chuỗi (DEC-002: chỉ `AuditLogService` ghi). Giữ `updatedAt` để biểu mẫu sửa đang mở vẫn lưu được (cơ chế của E03).
- **Hai bản backend không phục vụ cùng lúc khi deploy bình thường**: container cũ bị thay rồi container mới mới chạy `prisma migrate deploy`. Bản trước chỉ chạy trên cơ sở dữ liệu mới khi quay lui. Trong lúc đó nó khóa khẩn mà không đặt dấu, và mở khóa hay khóa lại mà không sửa dấu. Sau khi lên lại bản mới, chạy câu lệnh tính lại dấu (việc 9): cùng điều kiện như lúc đánh dấu dữ liệu cũ, đặt cả `true` lẫn `false`. Bản mới cũng tự ghi đè dấu ở mọi lần khóa (việc 3, E18).
- **Từ chối nằm trong chính câu lệnh ghi.** `where` của `updateMany` thêm `isEmergencyLocked: false` cạnh `status: LOCKED` và điều kiện chưa nghỉ việc; không đọc rồi kiểm rồi ghi. Mật khẩu tạm được băm trước transaction như hiện nay nhưng chỉ gửi sau khi lưu, nên lời từ chối không gửi gì.
- **Bị khóa khẩn và đã nghỉ việc thì trả mã của khóa khẩn**: trang không có nút nên hộp M1a không mở được, và Nhân sự ghi nhận làm việc lại cũng không gỡ được lý do này.
- **Lời từ chối không ghi dòng Bị từ chối**: QT-34 h liệt kê các lý do được ghi và không có lý do này; kiểm thêm 5 ghi "Không có số liệu". Cũng như M1a hiện nay.
- **Máy chủ quyết định ai thấy chữ xám** qua trường mới của `actions`: đúng khi người xem có ô Xóa của FIN-01, tài khoản trong phạm vi quản trị, Đã khóa và bị khóa khẩn. Lý do chọn nhóm người này ghi ở mục 4 của story. Frontend chỉ hiện theo trường đó.
- **Không thêm câu mới cho trang mở từ trước**: dùng câu `action.stale` đang có; sau khi tải lại, chữ xám M1b hiện ở chỗ của nút.
- **Dấu chỉ mất khi mở khóa bằng lệnh quản trị (US-15).** Gỡ vai trò Quản trị, đổi email, làm việc lại không đổi dấu: QT-10a e gắn quy tắc với tài khoản bị khóa khẩn, không với vai trò.

### Đọc lại trang chi tiết khi Back (bài học L-004), đã chốt

Truy vấn chi tiết người dùng trước đây dùng `staleTime` mặc định 60 giây, nên Back trong khoảng đó còn hiện nút của trạng thái cũ (E21); máy chủ vẫn từ chối (R19). Session điều phối chốt ngày 2026-12-25: đặt `staleTime: 0` cho `userDetailOptions`, theo mẫu đang có ở `features/journal`, `cash-source`, `cash-flow`. Đây là cấu hình truy vấn, không phải cách kiểm phiên viết riêng. Trong lúc đọc lại, trang hiện dữ liệu cũ một nhịp rồi thay bằng dữ liệu mới.

### Đã kiểm bằng thực nghiệm và khác với bảng việc khi làm

- **So thời điểm khóa:** so dạng chữ, `after ->> 'lockedAt' = to_char("lockedAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`, không ép kiểu. Cột là `TIMESTAMP(3)` không múi giờ, Prisma ghi giờ UTC; nhật ký ghi `toISOString()`. Test migration chạy trên database đặt múi giờ `Asia/Ho_Chi_Minh` với mili giây `.120` và `.007`; E19 chạy câu lệnh trên dòng nhật ký do chính ứng dụng ghi.
- **Câu mở khóa là một `UPDATE` duy nhất**: đã xem SQL Prisma sinh ra, điều kiện trạng thái, dấu khóa khẩn và nghỉ việc đều nằm trong `WHERE` của câu đó. Cột không cho null nên không vướng cách `not` bỏ qua null.
- **`findDirectors` chỉ lấy người đang hoạt động**: điều kiện `ACTIVE_USER_WHERE`, loại người Đã khóa và người đã nghỉ việc ở mọi hồ sơ (test H03 của US-15).
- Trường mới của `IUserActions` là `isUnlockByDocumentOnly`.
- Test của TASK-1360 nằm ở file riêng `finny_be/test/emergency-lock.e2e-spec.ts`; E19 ở file đó thay vì file test migration, vì phải mở khóa qua API. Test `R12` cũ trong `user-locks.e2e-spec.ts` đổi thành R19, R22.
- Phần "người đã nghỉ việc chỉ xem Hồ sơ của tôi" mới có trên `develop` không đụng tới các file của plan này; người đã nghỉ việc bị `ResignedGuard` chặn trước khi tới route mở khóa.

## TASK-1358: thẻ "Lịch sử thay đổi" của người dùng (2026-12-25)

Đặc tả: finny-tai-lieu-ba `5f69317`, UC 4.5 bước 7, QT-34 e, Bảng 3.8; FIN-21 UC-03. Test case: H33 đến H40, E23 đến E40, R23 đến R33. Dùng lại cơ chế lịch sử của pháp nhân, phòng ban, hồ sơ nhân viên (`RecordHistoryService`, `record-history.rules.ts`, `IRecordHistoryEntry`, `RecordHistoryQueryDto`, `recordHistoryPageSchema`); không thêm bảng, không thêm migration; dòng nhật ký gán, gỡ vai trò ghi thêm vai trò vừa đổi (mục "Khi làm"). Cùng task với phần vai trò ở [US-08](../US-08-vai-tro-ma-tran-quyen-va-ra-soat/plan.md); việc 1 và 6 dùng chung cho cả hai story.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: thêm giá trị cho `ERecordHistoryChange` (khóa, khóa khẩn, mở khóa, gán vai trò, gỡ vai trò, đổi ô quyền, đổi mật khẩu, cấp mật khẩu tạm, gỡ khóa tạm) và `ERecordHistoryField` (email, số điện thoại, pháp nhân mặc định, mô tả); `IRecordHistoryEntry` thêm `companyName` và `permissionCode`, `null` ở mọi dòng khác; build lại gói | — | `packages/shared/src/record-history.ts`, `finny_be/src/modules/audit-log/dto/record-history-entry-response.dto.ts`, `finny_fe/src/lib/schemas.ts`, `finny_fe/src/test-utils/msw/fixtures.ts` |
| 2 | Quy tắc thuần, unit test viết trước: dòng nhật ký của tài khoản và dòng gán vai trò ra hàng nào (bảng ở mục "Loại dòng"); dòng không đổi trường nào không ra hàng; ba dòng về mật khẩu và khóa tạm ra hàng không có giá trị | H33 đến H38, E23 đến E26, E32, R31 | `finny_be/src/modules/audit-log/user-history.rules.ts` (+spec) mới |
| 3 | `RecordHistoryService`: thêm bản ghi loại tài khoản người dùng kèm danh sách pháp nhân người xem có quyền Xem; đọc thêm dòng gán vai trò theo khóa chính xác; bỏ thêm thao tác `TEMP_LOCK`; đổi mã vai trò sang tên hiển thị, kèm tên gốc trong ngoặc khi khác (`composeRoleNoticeName` của `@finny/shared`), pháp nhân sang tên | E27 đến E31, E37 | `finny_be/src/modules/audit-log/record-history.service.ts`, `record-history.rules.ts` |
| 4 | Route `GET /users/:id/history`: `@RequirePermission(Fin01, View)`, rồi `UserScopeService.assertMayView` như trang chi tiết; danh sách pháp nhân được xem lấy từ một hàm dùng chung, không chép vòng lặp lần thứ ba | R23 đến R28, E28 | `finny_be/src/modules/users/users.controller.ts`, `user-history.service.ts` mới, `access-control/permissions.service.ts` |
| 5 | Test e2e viết trước: quyền và phạm vi, từng loại dòng, lọc, 20, 21 và 41 mốc, dòng mới ghi giữa hai lần "Xem thêm", không lộ dữ liệu nhạy cảm, tắt ô Xem giữa phiên | H33 đến H39, E23 đến E30, E32, E37 đến E40, R23 đến R28, R31 | `finny_be/test/user-history.e2e-spec.ts` mới |
| 6 | Bảng lịch sử dùng chung ở frontend: năm cột, hai ô ngày, dòng đếm mốc, hai câu trống, 20 mốc một lần với nút "Xem thêm", khung lỗi; chữ ở `common.history.*` (vi, en) | H33, H39, E33 đến E36, E39, E40, R29, R30, R33 | `finny_fe/src/features/record-history/` (+test) mới, `lib/schemas.ts`, `i18n/locales/{vi,en}/common.json` |
| 7 | Feature `user`: `getUserHistory`, `userKeys.history`, `useUserHistoryQuery`; nhãn cột Việc và giá trị; thẻ "Lịch sử thay đổi" cạnh thẻ thông tin, chỉ có khi người xem có ô Xem FIN-01; làm mới lịch sử sau mọi thao tác trên trang, kể cả gán, gỡ vai trò | H33 đến H40, E35, R24, R32 | `finny_fe/src/features/user/api.ts`, `queries.ts`, `hooks.ts`, `history-format.ts` (+test) mới, `components/user-history.tsx` mới, `components/user-detail.tsx`, `user-detail.test.tsx`, `i18n/locales/{vi,en}/user.json` |
| 8 | Lint, prettier, type-check, test ở shared, backend, frontend; `i18n:check`; e2e backend; mở app bằng `.claude/bin/pw` ở 1440, 768, 390 | mọi case trên | — |

### Cột, bộ lọc, sắp xếp (L-002)

| Loại | Tên | Nguồn | Ghi chú |
| --- | --- | --- | --- |
| Cột | Thời điểm | `occurredAt` | giờ Việt Nam, `formatVnDateTime` |
| Cột | Người thao tác | `actorName` | `null` thì ghi "Hệ thống" |
| Cột | Việc | `change`, `field` | chữ ở locale `user`, bảng "Loại dòng" dưới |
| Cột | Trước | `before` | dòng gán, gỡ: kèm `companyName` |
| Cột | Sau | `after` | dòng gán, gỡ: kèm `companyName` |
| Lọc | Từ ngày | tham số `from` | để trống thì mở phía đó |
| Lọc | Đến ngày | tham số `to` | để trống thì mở phía đó |
| Sắp xếp | Thời điểm, mới nhất ở trên | `seq` giảm dần | cố định, không bấm tiêu đề cột, như ba màn lịch sử đã có |

### Loại dòng

| Dòng nhật ký (`objectType`, thao tác, nội dung) | Hàng |
| --- | --- |
| `USER` `CREATE` | Thêm người dùng; Sau: họ tên và email |
| `USER` `UPDATE`, `name`, `email`, `phone`, `defaultCompanyId` khác nhau giữa trước và sau | mỗi trường đổi một hàng; pháp nhân mặc định hiện bằng tên |
| `USER` `UPDATE`, `status` từ ACTIVE sang LOCKED | Khóa tài khoản (không có người thao tác: Hệ thống, là tự khóa khi nghỉ việc) |
| `USER` `EMERGENCY_LOCK` | Khóa khẩn |
| `USER` `UPDATE`, `status` từ LOCKED sang ACTIVE | Mở khóa (một hàng, dù dòng có cả hạn mật khẩu tạm) |
| `USER` `UPDATE`, có `passwordChanged` | Đổi mật khẩu, ô Trước, Sau trống |
| `USER` `UPDATE`, chỉ có `tempPasswordUntil` | Cấp mật khẩu tạm, ô Trước, Sau trống |
| `USER` `UPDATE`, có `temporaryLocks` | Gỡ khóa tạm, ô Trước, Sau trống (dòng có địa chỉ IP, không đưa ra) |
| `USER_COMPANY_ROLE` `CREATE`: `after.assignedRoles`, hoặc chỉ có `after.role` | mỗi vai trò thêm một hàng Gán vai trò |
| `USER_COMPANY_ROLE` `DELETE`: `before.removedRoles` | mỗi vai trò mất một hàng Gỡ vai trò |
| `USER` `TEMP_LOCK`, mọi dòng `REJECTED`, dòng `SESSION` | không ra hàng |

### Căn cứ trong code

- Dòng gán, gỡ vai trò: `objectType` `USER_COMPANY_ROLE`, `objectId` là `userId:companyId` (`role-assignments.service.ts:58`), `companyId` là pháp nhân của lần gán, trước và sau là `{ userId, companyId, roles: [...] }` (`role-assignments.service.ts:218-226`, `role-removals.service.ts:146-158`, `resignation-job.service.ts:385-397`). Lệnh cài đặt và lúc tạo pháp nhân ghi dạng khác: `objectId` là `userId:companyId:vai trò`, chỉ có `after: { userId, companyId, role }` (`initial-setup.service.ts:338`, `company-creation.service.ts:142-152`). Không dòng nào mang `objectId` là mã người dùng, nên cơ chế hiện tại (`linesOf`, `record-history.service.ts:38-46`) không tìm ra; tìm được bằng khóa chính xác vì index là `(objectType, objectId, seq)` (`schema.prisma:782`).
- Dòng của tài khoản: `objectType` `USER`, `companyId` trống (`user-audit.ts:5-16`). Thêm `user-accounts.service.ts:74-78`; sửa `user-edits.service.ts:216-232`; tự sửa `profile.service.ts:116-125`; cấp mật khẩu tạm `user-accounts.service.ts:126-134` và `initial-setup.service.ts:169-178`; gỡ khóa tạm `user-accounts.service.ts:170-183`; mở khóa `user-locks.service.ts:189-207`; khóa tay và khóa khẩn `user-locks.service.ts:284-292` (thao tác `UPDATE` hoặc `EMERGENCY_LOCK`); tự khóa khi nghỉ việc `resignation-job.service.ts:327-336`; đổi mật khẩu `password-change.service.ts:66-75`; khóa tạm `temporary-lock.service.ts:66-80` (thao tác `TEMP_LOCK`).
- Không dòng nào giữ mật khẩu hay mã băm: dòng Thêm chỉ lấy `NEW_ACCOUNT_SELECT` (`user-credentials.service.ts:30-37`); các dòng khác chỉ có hạn mật khẩu tạm và cờ. Lịch sử chỉ đưa ra các trường có trong bảng "Loại dòng".
- Ai mở được trang chi tiết: `UserScopeService.assertMayView` (`user-scope.service.ts:127-158`); route `GET /users/:id` không gắn ô quyền vì QT-10a (`users.controller.ts:106-116`). Khối vai trò của trang chỉ lấy pháp nhân người xem có quyền Xem (`role-directory.service.ts:48,59`, `role-company-access.service.ts:54-75`) và route của nó đã đòi ô Xem tại pháp nhân đang làm việc (`role-assignments.controller.ts:58`).

### Quyết định kỹ thuật

- **Ai xem được**: phải qua cả hai cửa ở mỗi yêu cầu: ô Xem FIN-01 tại pháp nhân đang làm việc (guard, có dòng Bị từ chối), rồi đúng quy tắc mở trang chi tiết (`assertMayView`). Tổng giám đốc mở trang theo QT-10a mà không có ô Xem thì không có thẻ và API trả 403: 4.5 bước 7 và QT-34 e đều ghi "người có quyền Xem", trang đó chỉ để bấm Khóa khẩn. Khối vai trò hiện nay cũng không tải được trong trường hợp này.
- **Lần gán, gỡ vai trò chỉ ở pháp nhân người xem có quyền Xem** (FIN-21 UC-03 bước 1), trùng cách khối vai trò đang làm; lọc ngay trong câu truy vấn bằng `companyId` và danh sách khóa `userId:companyId` cộng `userId:companyId:<chín vai trò>`, không đọc về rồi lọc.
- **Hai trường mới của dòng lịch sử** (`companyName`, `permissionCode`) theo cách `parentName`, `followedCode` đã làm: frontend ghép "Kế toán tại Mindra" bằng locale, máy chủ không trả câu tiếng Việt.
- **Tên vai trò, pháp nhân là tên lúc xem**, như các tên khác của cơ chế này và theo QT-24 d. Vai trò có tên hiển thị khác tên gốc thì ghi kèm tên gốc trong ngoặc, ví dụ "Nhân viên (Người lập phiếu)" (FIN-21 `quy-tac.md`, dòng "Giá trị trước và giá trị sau"; E37). Máy chủ ghép bằng `composeRoleNoticeName`, hàm các tin kiểm soát đang dùng.
- **Bảng lịch sử dùng chung đặt ở `features/record-history`**, không ở `components/common`: ESLint cấm feature import `components/`. Hai màn mới (người dùng, vai trò) cùng dùng, không viết bản thứ tư và thứ năm của `company-history.tsx`, `department-history-dialog.tsx`, `employee-history.tsx`. Ba màn cũ đã chuyển sang bảng này trong cùng TASK-1358, theo issue #129 (US-07, US-09).
- **20 mốc và "Xem thêm"** (câu 7, chủ dự án chốt 2026-12-25; BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026): áp cả năm màn): `useInfiniteQuery`, `limit` 20. Từ trang thứ hai, yêu cầu kèm `upTo` là `id` của hàng đầu trang một; máy chủ bỏ dòng nhật ký có `seq` lớn hơn, nên dòng mới ghi giữa hai lần bấm không đẩy hàng cũ sang trang sau (không lặp, không sót) và tổng số mốc khớp với danh sách đang xem. Mở lại hoặc đổi khoảng ngày thì đọc từ đầu và có dòng mới. Trang sau lỗi thì các hàng đã đọc còn nguyên, trừ khi mất quyền Xem. Ba màn cũ dùng cùng cách đọc.
- **Khoảng ngày ngược** (R29): `DateRange` của mindra-ui đang chặn bằng `min`, `max`; khi làm phải kiểm ô có nhận ngày gõ tay ngoài khoảng không, rồi hiện câu của Bảng 3.8 và bỏ lọc theo ngày (TASK-1459). Ba màn cũ dùng cùng hai ô này.
- **Giới hạn dòng**: `user-detail.tsx` 69 dòng, thêm hai thẻ vẫn dưới 200; `features/user/format.ts` đã 232 dòng nên nhãn lịch sử nằm ở file mới `history-format.ts`; `hooks.ts` 48 dòng, thêm một hook; `user-directory.service.ts` 234 dòng nên việc đọc lịch sử nằm ở service mới; `record-history.rules.ts` 267 dòng nên quy tắc của tài khoản nằm ở file mới.
- **Figma** (đối chiếu 2026-12-25): khung 1474:196180 trong 382:1101 vẽ hai thẻ "Thông tin chung" và "Lịch sử thay đổi"; không có khung cho nội dung thẻ lịch sử nên dựng theo thẻ của pháp nhân (823:12096).

### Nguyên nhân thiếu

Làm thiếu so với đặc tả đã có, không phải tài liệu đổi: bản chép `f9768d61` (2026-12-09) đã có dòng "Lịch sử thay đổi ở chi tiết người dùng, pháp nhân, vai trò…" ở Bảng 3.8 và câu "Người có quyền Xem trên FIN-01 xem lịch sử của người dùng…" ở QT-34 e, trước khi màn hình người dùng được code (`509777e6`, 2026-12-10). Story lúc đó (`94d4e5a2`) không đưa lịch sử vào `in_scope` lẫn `out_of_scope`; `user-detail-page.tsx` ghi "belong to later stories" nhưng không story nào nhận. Bước 7 của UC 4.5 thì BA thêm sau (chỉ có ở bản `5f69317`), nó nói rõ vị trí thẻ và các loại việc.

### Câu hỏi đã chốt

Câu 6 của story: chủ dự án chốt 2026-12-25, theo đề xuất; không hỏi BA. Câu 7: BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026), áp cả năm màn.

### Khi làm (2026-12-25)

- **Dòng gán, gỡ vai trò phải ghi thêm vai trò vừa đổi.** `AuditLogService` bỏ `before` của dòng Thêm và `after` của dòng Xóa (`audit-log.rules.ts:66-67`), nên dòng lưu trong database chỉ còn cả danh sách vai trò, không suy ra được vai trò nào vừa đổi. Ba nơi ghi thêm một trường: `after.assignedRoles` (`role-assignments.service.ts`), `before.removedRoles` (`role-removals.service.ts`, `resignation-job.service.ts`). Dòng ghi trước thay đổi này không ra hàng, vì đoán có thể sai (gỡ rồi gán lại cùng một vai trò).
- **Danh sách pháp nhân được xem** lấy từ `PermissionsService.findCompaniesWithCell` đã có, không thêm hàm.
- **Lịch sử luôn đọc lại khi mở** (`HISTORY_PAGES`: `staleTime` 0, `gcTime` 0), nên bấm Back không hiện danh sách cũ; các thao tác trên trang vẫn làm mới khóa `['users', 'history', id]` để thẻ đang mở cập nhật ngay.
- **Hai ô ngày** ở `use-history-days.ts`: ngày gõ tay tính khi bấm Enter hoặc rời ô, ngày chọn trên lịch tính ngay; `DateRange` của mindra-ui lọc ngay khi đang gõ và không có chỗ hiện lỗi nên không dùng.
- **Ba dòng về mật khẩu và khóa tạm** chỉ ra hàng khi dòng nhật ký không đổi trường nào khác và không đổi trạng thái (`findAccessChange`), nên đổi email kèm cấp lại mật khẩu tạm và mở khóa vẫn một hàng (H35, H36). Hàng không mang giá trị nào.
- **`.detail[hidden]`** trong `user.module.css`: thẻ là cột flex nên thuộc tính `hidden` không tự ẩn; test đọc file CSS vì jsdom không áp stylesheet.
- **Thứ tự deploy**: máy chủ trước, màn hình sau. Máy chủ cũ từ chối tham số lạ (`upTo`, và `expected` của US-08) bằng 400.

## Sửa bug TASK-1360: Tổng giám đốc không có ô Xem mở danh sách Người dùng (2026-12-28)

Nguyên nhân: sai sót khi code. QT-10a f và dòng "Người dùng (4.4)" của Bảng 3.8 có từ bản chép `f9768d61` (2026-12-09), trước khi màn hình được code (`5784f256`, 2026-12-10), và không đổi ở bản BA `250bcb0`. Code gắn ô Xem ở guard cho `GET /users`, `GET /users/filters` và ở cổng của trang; test e2e H19 thứ hai khẳng định đúng hành vi sai đó. Lần bổ sung ngày 2026-12-25 thấy lỗi nhưng chỉ ghi vào `out_of_scope`, không có task nhận. Test case: H41 đến H46, E41 đến E46, R34 đến R40. Không migration, không route mới, không chữ mới.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: `ISessionState.isActiveDirector` (giữ vai trò Tổng giám đốc ở bất kỳ pháp nhân nào và đang hoạt động, QT-10 b); build lại gói | E46 | `packages/shared/src/auth.ts` |
| 2 | Test e2e viết trước: danh sách hẹp, tìm, ba bộ lọc, tổng số, chia trang, ô Xem bật tắt, mất vai trò, đã nghỉ việc, bị khóa, pháp nhân ngừng hoạt động, phiên không có pháp nhân làm việc, không dò được, không mở thêm gì, nhật ký. Sửa test H19 thứ hai (xem dưới) | H41, H43 đến H45, E41 đến E43, R34 đến R39 | `finny_be/test/users.e2e-spec.ts`, file mới `finny_be/test/director-user-list.e2e-spec.ts` |
| 3 | Một hàm quyết định phạm vi danh sách ở mỗi yêu cầu: có ô Xem tại pháp nhân đang làm việc thì đầy đủ (như hiện nay); không có ô Xem, là Tổng giám đốc đang hoạt động và phiên có pháp nhân làm việc thì hẹp; còn lại ghi dòng Bị từ chối rồi 403, như `assertMayView` | H41, H45, E41, R34 đến R37 | `finny_be/src/modules/users/user-scope.service.ts` |
| 4 | `GET /users` và `GET /users/filters` đổi `@RequirePermission` thành `@PermissionReadByService`, service gọi hàm ở việc 3. Danh sách hẹp: điều kiện phạm vi của câu truy vấn chỉ còn "giữ vai trò Quản trị ở bất kỳ pháp nhân nào"; tìm, ba bộ lọc, tổng số dùng nguyên phần còn lại của câu đó. Bộ lọc hẹp: phòng ban và vai trò tại pháp nhân đang làm việc của chính các tài khoản đó | H41, H43, H44, E42, E43, R39 | `users.controller.ts`, `user-directory.service.ts` (238 dòng: tách phần danh sách và bộ lọc sang `user-list.service.ts` nếu vượt giới hạn) |
| 5 | Phiên trả `isActiveDirector`, đọc lại ở mỗi lần `GET /auth/me`; một định nghĩa dùng chung với `UserScopeService.isActiveDirector` (không viết câu đếm thứ hai); khai Swagger và schema của test e2e | E46, R35 | `modules/auth/auth.service.ts`, `working-company.service.ts`, `dto/auth-response.dto.ts`, `test/support/schemas.ts` |
| 6 | Frontend: schema phiên thêm `isActiveDirector: z.boolean().default(false)`; dữ liệu mẫu | E46 | `finny_fe/src/features/auth/schemas.ts`, `test-utils/msw/fixtures.ts` |
| 7 | Lối vào: mục Hệ thống của menu, ô Người dùng, tab Người dùng khai thêm "mở cho Tổng giám đốc đang hoạt động"; ba hàm lọc trong `navigation.ts` nhận thêm cờ đó, theo mẫu `isForApprovalParticipants` | H41, E45, R34 | `finny_fe/src/constants/navigation.ts`, `system-tiles.ts`, `features/access/navigation.ts` (+test), `hooks.ts` (125 dòng, giới hạn 150) |
| 8 | Cổng của trang: `PermissionGate` và `useScreenPermission` nhận `isOpenWithoutCell`; khi đúng thì cho qua, không gọi `screenCheckOptions`, không xét `useLostVisitPermissions`. `users-page.tsx` truyền cờ của phiên; ẩn nhãn "tại pháp nhân" khi người xem không có ô Xem | H41, H42, E44, E45, R34, R35, R40 | `features/access/components/permission-gate.tsx` (+test), `features/access/hooks.ts` (+test), `pages/users-page.tsx`, `pages/user-pages.test.tsx` |
| 9 | Tài liệu: bảng route (`GET /users`, `GET /users/filters`), trường mới của phiên, lệch bản khi deploy (không cần thứ tự) | — | `finny_be/README.md`, `docs/operations.md` |
| 10 | Lint, prettier, type-check, test ở shared, backend, frontend; `i18n:check`; e2e backend (đổi phần users và auth); mở app bằng `.claude/bin/pw` với phiên TGĐ-M | mọi case trên | — |
| 11 | Trang chi tiết: người xem không có ô Xem FIN-01 tại pháp nhân đang làm việc thì không hiện khối "Vai trò theo pháp nhân" và không gọi `GET /users/:id/company-roles` (route gắn ô Xem ở cấp class, giữ nguyên) | H46 | `finny_fe/src/features/user/components/user-detail.tsx` (+test), `pages/director-user-list.test.tsx`, `finny_be/test/director-user-list.e2e-spec.ts` |
| 12 | Ô lọc phòng ban, vai trò khi lần đọc tùy chọn chưa xong hoặc bị lỗi (lỗi có sẵn, L-014, L-029): câu báo và nút đọc lại trong thanh lọc, giữ focus khi đọc lại, ô không hiện "Tất cả" khi địa chỉ đang lọc; danh sách đã báo mất kết nối thì chỉ để câu của danh sách. Không câu mới: MSG-CHUNG-33, MSG-CHUNG-35. Phần chung ở feature `list-filter`, dùng cùng Rà soát quyền (US-08 E92) | E47 | `finny_fe/src/features/list-filter/`, `features/user/components/user-filters.tsx`, `user-list-toolbar.tsx` (+test), `user-list.tsx`, `pages/list-filters-failure.test.tsx` |
| 13 | Danh sách đưa lỗi của chính nó cho `ErrorState`; trước đây `ErrorState` xét mọi lần đọc lỗi trên trang nên lỗi 500 của bộ lọc che mất câu mất kết nối | E48 | `finny_fe/src/features/user/{types.ts,components/user-list.tsx}`, `pages/users-page.tsx` |

### Cột, bộ lọc, sắp xếp của danh sách hẹp (L-002)

| Loại | Tên | Danh sách hẹp |
| --- | --- | --- |
| Cột | Họ và tên, Email, Lần đăng nhập gần nhất, Trạng thái | như danh sách đầy đủ |
| Cột | Phòng ban, Vai trò tại pháp nhân đang làm việc | của chính tài khoản quản trị đó, trống nếu không có; trang chi tiết mà QT-10a f cho mở đã trả hai thông tin này |
| Tìm | Họ tên, email | chỉ trong các tài khoản quản trị |
| Lọc | Trạng thái | ba giá trị cố định |
| Lọc | Phòng ban, Vai trò | tùy chọn rút từ các tài khoản quản trị (mục dưới) |
| Sắp xếp | Họ và tên, A đến Z | không đổi |

### Quyết định kỹ thuật

- **Màn hình biết qua phiên, máy chủ không tin phiên.** `isActiveDirector` đi cùng `isAdministrator` trong `ISessionState`; `SessionGate` chỉ hỏi phiên còn hay hết ở mỗi lần điều hướng, không đọc lại quyền; menu và cổng theo kịp khi một lần đọc bị 403 (`useRefusedReads` đọc lại phiên). Trường chỉ để hiện lối vào: mỗi lời gọi `GET /users`, `GET /users/filters` đọc lại ô Xem, vai trò Tổng giám đốc và trạng thái đang hoạt động trong database (L-001).
- **Mặc định từ chối.** Hàm ở việc 3 chỉ có hai lối cho qua, liệt kê rõ; mọi trường hợp khác rơi vào nhánh từ chối có dòng Bị từ chối. Người đã nghỉ việc ở mọi pháp nhân bị `ResignedGuard` chặn trước; người bị khóa không còn phiên.
- **Người có ô Xem không đổi gì**: cùng câu truy vấn, cùng bộ lọc. Tổng giám đốc có ô Xem vẫn thấy danh sách của pháp nhân cộng quản trị viên nơi khác (H19).
- **Chỉ mở hai route đọc.** `GET /users/:id/history`, khối vai trò, mọi route ghi và mọi màn FIN-01 khác giữ nguyên ô quyền (R38, R24).
- **Cổng cho qua thì không có gì để ghi.** Dòng Bị từ chối của màn hình do `screenCheckOptions` gửi khi cổng từ chối; cổng đã cho qua nên không gửi. Máy chủ cũng không ghi vì lời gọi được phép. Khi người này mất vai trò lúc trang đang mở, lần đọc danh sách bị 403 và máy chủ ghi một dòng; `useRefusedReads` đọc lại phiên, cổng đưa về Trang chủ; `useWasOpen` giữ cho cổng không ghi dòng thứ hai (R35).
- **`useLostVisitPermissions` không áp cho lối này**: dữ liệu đó chỉ mang ô quyền tại pháp nhân mà tab khác vừa chuyển tới, còn vai trò Tổng giám đốc không theo pháp nhân làm việc. Ở pháp nhân mới, lần đọc danh sách trả danh sách hẹp chứ không bị từ chối.
- **Lệch bản khi deploy**: không cần thứ tự nào (`docs/operations.md` mục 5). Màn hình mới gặp máy chủ cũ thì trường thiếu thành `false`, chạy như trước khi sửa; màn hình cũ bỏ qua trường thừa (E46). `findUserByEmail` gọi `GET /users?q=` và chỉ dùng ở hộp Thêm người dùng (cần ô Tạo), nên không tới được từ danh sách hẹp; gọi thẳng thì chỉ ra tài khoản quản trị (R39).
- **Trang chi tiết không gửi lời gọi bị từ chối.** Khối vai trò theo cùng điều kiện với thẻ Lịch sử thay đổi (R24): `GET /users/:id/company-roles` cần ô Xem, nên gọi nó cho người này sẽ hiện câu báo lỗi và ghi một dòng Bị từ chối cho một lần mở trang hợp lệ. Không mở route; các lời đọc còn lại của trang và khung trang đều được phép (H46).
- **Tham số sai trả 400 trước khi xét quyền, không có dòng Bị từ chối.** Quyền của `GET /users`, `GET /users/filters` do service xét, sau bước kiểm tham số, nhất quán với `GET /users/:id` khi mã sai dạng. Câu trả lời 400 không mang dữ liệu nào. "Mỗi lần một dòng Bị từ chối" tính trên yêu cầu đúng dạng (R34).
- **Tác dụng phụ ở menu Hệ thống.** Tổng giám đốc không có ô nào mở `/system` trước đây được chuyển thẳng tới Xác nhận của Tổng giám đốc; nay thấy trang Hệ thống có ô Người dùng, lối tới trang xác nhận là tab cùng tên ở trang Người dùng.
- **Không có chữ mới**: không có câu nào của đặc tả cho danh sách hẹp, nên chỉ ẩn nhãn "tại pháp nhân" (danh sách không còn là của pháp nhân đó) và dùng lại câu trống đang có.

### Phần trình chủ dự án

Hai điểm dưới đây đã chọn phương án không nới quyền, đã báo chủ dự án qua session điều phối ngày 2026-12-28 (story câu 8, 9).

| # | Điểm | Đã chọn | Phương án khác |
| - | ---- | ------- | -------------- |
| 1 | Tùy chọn của ô lọc phòng ban, vai trò. Trả đủ như hiện nay thì lộ tên mọi phòng ban của pháp nhân đang làm việc, ngoài QT-10a f | Giữ cả ba bộ lọc của Bảng 3.8; tùy chọn chỉ gồm phòng ban, vai trò tại pháp nhân đang làm việc của các tài khoản quản trị (đúng dữ liệu hai cột đang hiện) | (a) Ẩn hai ô lọc với người này, `GET /users/filters` giữ 403: ít code hơn, nhưng lệch chữ của Bảng 3.8 nên phải hỏi BA. (b) Trả đủ phòng ban và chín vai trò: nới quyền, không đề xuất |
| 2 | Phiên của Tổng giám đốc không có pháp nhân làm việc | Từ chối danh sách (R37), theo "từ bất kỳ pháp nhân đang làm việc nào" và UC 4.1 bước 5b | Cho qua như trang chi tiết và lệnh Khóa khẩn hiện nay (hai chỗ đó không đòi pháp nhân làm việc; không đổi trong lần sửa này) |

Cột Phòng ban và Vai trò của các dòng quản trị viên được giữ vì trang chi tiết, thứ QT-10a f cho mở, đã trả cùng thông tin; nếu chủ dự án muốn để trống hai cột với người này thì H41, H44 đổi theo.

### Test hiện có phải đổi

- `finny_be/test/users.e2e-spec.ts`, test `H19 lets an active director open an administrator without the View cell, and nothing else (QT-10a)`: giữ ba khẳng định về trang chi tiết; bỏ hai khẳng định `GET /users` trả `PERMISSION_DENIED` và `GET /users/filters` trả 403, thay bằng kết quả của H41, H44. Test `R15` và test H19 thứ nhất giữ nguyên.
- Test của `navigation.ts`, `PermissionGate`, `useScreenPermission`, `AdminTabs`, trang Hệ thống và dữ liệu mẫu của phiên thêm trường mới với giá trị `false`; kết quả cũ không đổi.

## Sửa bug TASK-1419: đổi họ tên không tới hồ sơ nhân viên (2026-12-29)

Nguyên nhân: lưu người dùng chỉ ghi bảng tài khoản; hồ sơ giữ bản chép họ tên từ lúc nối. Trái QT-21 l (finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0).

Cách làm: đổi tên thì ghi luôn mọi hồ sơ đang nối, mỗi hồ sơ một dòng nhật ký. Dòng bút toán đã ghi giữ id của lần đổi tên gần nhất lúc ghi (`journal_entry_lines.employeeNameLogSeq`); họ tên lúc ghi tra từ nhật ký. Chủ dự án chọn cách lưu id này ngày 2026-12-29. Dòng nhật ký hết hạn 10 năm bị xóa thì chứng từ hiện họ tên của lần đổi kế tiếp.

### Bảng ảnh hưởng

Tìm bằng `git grep fullName`, nơi ghi bảng `employees`, và nơi dùng `useEditUser`.

| Màn hoặc luồng | Story | Chạm vào | Hiện tên nào | Case |
| --- | --- | --- | --- | --- |
| Danh sách và hồ sơ nhân viên | US-09 | `employees.fullName` | hiện tại | X1, E60 |
| Thêm hồ sơ, nối tài khoản | US-09 | đọc tên tài khoản, khóa dòng tài khoản | hiện tại | E54, TC-09 H05 |
| Việc nền 00:00 (nghỉ việc) | US-09 | thứ tự khóa tài khoản, hồ sơ, nhật ký | — | E58 |
| Phòng ban, Trưởng phòng | US-07 | `employees.fullName` | hiện tại | H63, X1 |
| Lịch sử thay đổi của hồ sơ | US-09 | dòng nhật ký mới | trước, sau | H63 |
| Rà soát quyền, báo cáo cuối tháng | US-08 | `employees.fullName` | hiện tại | chỉ đọc cột đã có, không đổi code: chạy lại `access-review.e2e-spec.ts`, `scheduled-jobs.e2e-spec.ts` |
| Tìm nhân viên khi lập bút toán | FIN-02 | `employees.fullName` | hiện tại | X1 |
| Bút toán, sửa, đảo, lịch sử bút toán | FIN-02 | cột mới | lúc ghi | H64, E51, E52 |
| Sổ chi tiết, xuất sổ | FIN-02 | cột mới; tiêu đề lọc theo người | dòng: lúc ghi; tiêu đề: hiện tại | H64, X1 |
| Số dư theo đối tượng, đối soát số dư | FIN-02 | số gộp theo người | hiện tại | không đổi code: chạy lại `ledger-books.e2e-spec.ts`, `balance-reconciliation.e2e-spec.ts` |
| Nhập bảng lương | FIN-02 | cột mới | bản nháp: hiện tại; đã ghi: lúc ghi | E56 |
| Xóa nhật ký hết hạn | US-01 | dòng nhật ký mà bút toán dựa vào | — | E57 |
| Đề nghị chờ tôi duyệt, hộp duyệt tài khoản nhận lương | US-14, US-09 | `employees.fullName` | hiện tại | không đổi code: chạy lại `payroll-requests.e2e-spec.ts` |
| Thư báo nghỉ việc, thư báo trùng tài khoản nhận lương | US-09 | `employees.fullName` lúc gửi | lúc gửi | không đổi code: chạy lại `employees.e2e-spec.ts`, `payroll-requests.e2e-spec.ts` |
| Câu từ chối nêu người còn số dư ở màn Tài khoản | FIN-02 | `employees.fullName` | hiện tại | không đổi code: chạy lại `accounts-deactivate-balance.e2e-spec.ts` |
| Lệnh cập nhật dữ liệu | vận hành | thêm một bước | — | H65 |
