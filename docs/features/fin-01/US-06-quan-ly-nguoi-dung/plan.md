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
