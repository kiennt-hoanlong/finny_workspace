# Plan: Đăng nhập và đăng xuất

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Mã lỗi và kiểu dùng chung: tài khoản đã khóa, mật khẩu tạm hết hạn, phải đổi mật khẩu, vừa bị khóa tạm; kết quả đăng nhập có pháp nhân đang làm việc, câu báo 5b đến 5d, cờ mật khẩu tạm; bỏ mã OTP | — | `packages/shared/src/api-error.ts`, `auth.ts` |
| 2 | Migration chỉ thêm: bảng đếm lần sai theo cặp email và IP | — | `finny_be/prisma/schema.prisma`, migration mới |
| 3 | Gỡ tự đăng ký OTP và route xóa người dùng (route, service, DTO, biến môi trường, mẫu email, test cũ) | R12, R13 | `modules/auth/*`, `modules/users/*`, `config/env.schema.ts`, `mail/*` |
| 4 | Mã truy vết do server sinh cho mỗi request, nhật ký dùng mã này | H14 | `app.module.ts`, `common/decorators/audit-context.decorator.ts` |
| 5 | Phiên: kết thúc tại chỗ có lý do; hạn 12 giờ và 30 phút không thao tác; đổi token không kéo dài quá 12 giờ | H03, H12, E07 đến E10 | `modules/sessions/sessions.service.ts`, `auth/strategies/jwt.strategy.ts`, `auth.service.ts` |
| 6 | Bộ đếm lần sai và khóa tạm trên Postgres, một câu lệnh cho mỗi lần thử | H13, E01 đến E05, R06 | `modules/auth/login-attempts.service.ts` |
| 7 | Luồng đăng nhập theo đúng thứ tự biểu đồ: chuẩn hóa email, ghi lượt, nhật ký Đăng nhập và Khóa tạm, tin vào hàng chờ | H01, H02, E06, E11, R01 đến R11, R14 | `modules/auth/auth.service.ts`, `dto/login.dto.ts`, `auth.rules.ts` mới |
| 8 | Chọn pháp nhân đang làm việc khi đăng nhập | H05 đến H07, H09 đến H11 | `modules/auth/working-company.service.ts` mới |
| 9 | Chặn phiên đang dùng mật khẩu tạm, trừ hồ sơ của mình, đổi mật khẩu, đăng xuất | H08 | guard mới trong `common/guards/`, `auth.controller.ts` |
| 10 | Server của frontend: nhận kết quả đăng nhập mới, chuyển tiếp mã lỗi và giờ hết khóa | H01, R05 | `finny_fe/server/auth-routes.ts`, `backend-schemas.ts` |
| 11 | Màn hình đăng nhập theo Figma 382:706: câu báo từng nhánh, dòng quên mật khẩu, nút hiện mật khẩu, câu báo 6a khi bị đưa về, câu báo 5b đến 5d ở trang chủ, chuyển tới trang đổi mật khẩu | H04, H05, H06, H08, H09, E07, R01, R05 đến R08, R10, R11 | `finny_fe/src/features/auth/*`, `pages/login-page.tsx`, locale `vi` và `en` |
| 12 | Cập nhật quy tắc và tài liệu cho khớp | — | `.claude/rules/security-backend.md`, `docs/conventions.md` |

## Quyết định kỹ thuật

- **Bộ đếm lần sai chuyển từ Redis sang Postgres.** QT-05 c không giới hạn thời gian giữa hai lần sai, nên bộ đếm không được tự hết hạn; lần khóa phải được lưu cùng lúc với dòng nhật ký Khóa tạm và tin trong hàng chờ. Vẫn giữ nguyên tắc cũ: giữ chỗ trước khi kiểm mật khẩu, và database lỗi thì từ chối đăng nhập. Quy tắc trong `security-backend.md` sẽ sửa theo. Giới hạn số yêu cầu mỗi phút vẫn ở Redis.
- **Giữ cặp token truy cập và token làm mới.** Hạn của phiên là mốc sớm hơn giữa "đăng nhập + 12 giờ" và "thao tác cuối + 30 phút", ghi vào `expiresAt` để bản backend trước vẫn đọc đúng. Mỗi request có phiên ghi lại thời điểm thao tác cuối trong cùng câu lệnh kiểm phiên, để mốc 30 phút tính đúng từ request cuối.
- **3b và 3c dùng hai mã lỗi khác nhau** vì câu báo khác nhau; cả hai trả thời điểm hết khóa. Người giữ vai trò Quản trị nhận mã lỗi riêng ở 3d và 3e.
- **Email sai dạng không bị chặn ở bước kiểm dữ liệu vào** mà đi tiếp vào luồng 3a, để câu báo không khác nhau (2b). Màn hình chỉ chặn ô trống.
- **Trang đổi mật khẩu chưa có** (US-05): story này chỉ chuyển hướng tới đường dẫn đó và hiện trang tạm. Chưa ai có mật khẩu tạm cho tới US-06.
- **Lần thử đếm vượt ngưỡng mà chưa có khóa thì tự khóa cặp đó** (từ review): nếu lần thử thứ năm chết giữa chừng, bộ đếm không kẹt mãi ở trạng thái từ chối.
- **Lúc mở phiên, tài khoản được xác nhận lại bằng một lệnh ghi có điều kiện** (mật khẩu vừa kiểm còn nguyên, tài khoản chưa bị khóa), vì mật khẩu được đọc trước bước kiểm chậm (từ review).
- **Đăng xuất khi token truy cập đã hết hạn**: server của frontend đổi token một lần rồi mới kết thúc phiên (từ review).
- **Câu lệnh SQL viết tay đọc giờ theo UTC**, vì cột thời gian của Prisma lưu UTC không kèm múi giờ.

## Để lại cho story sau (từ review)

- **US-09** (việc chạy theo giờ): dọn dòng `login_failure_counters` không khóa và đã cũ; email bịa đặt tạo dòng không bao giờ được xóa.
- **US-05** (đổi mật khẩu): xử lý mã `PASSWORD_CHANGE_REQUIRED` ở frontend; cân nhắc đưa trang chủ và trang sản phẩm vào sau đăng nhập, hiện người dùng mật khẩu tạm vẫn xem được hai trang công khai này.
- **US-06** (khóa tài khoản): `SessionsService.findUser` chưa kiểm `users.status`; khóa tài khoản phải kết thúc phiên trong cùng transaction.
- Câu báo 6a không hiện khi tải lại trang sau lúc phiên hết hạn: trình duyệt không phân biệt được với khách chưa từng đăng nhập.
- Ở lần sai thứ năm, email có tài khoản chạy thêm vài truy vấn so với email không có; chênh lệch rất nhỏ so với bước kiểm mật khẩu, chưa xử lý.
- Câu báo 3b viết cứng "5 lần" trong khi ngưỡng cấu hình được qua `LOGIN_MAX_ATTEMPTS`.
- Bộ đếm đang ở 4, hai yêu cầu mật khẩu đúng gửi cùng lúc: yêu cầu thứ hai bị đếm vượt ngưỡng nên khóa cặp đó và ghi một dòng Khóa tạm, trong khi yêu cầu đầu đăng nhập được và xóa bộ đếm. Nút Đăng nhập bị khóa khi đang gửi nên khó gặp từ màn hình.
- Dòng nhật ký Khóa tạm ghi nguồn "Người dùng thao tác" với người thao tác trống; màn hình nhật ký (FIN-21) phải hiện người thao tác trống là Hệ thống.
- Giờ hết khóa tính theo đồng hồ của ứng dụng, còn lúc kiểm thì theo đồng hồ của database; hai đồng hồ lệch thì thời gian khóa lệch theo.
- Sau đăng nhập màn hình mở trang Sản phẩm; trang chủ theo pháp nhân đang làm việc chưa có và tên pháp nhân chưa hiện trên đầu trang (US-03, chuyển pháp nhân).
- Giới hạn `AUTH_THROTTLE_LIMIT` (10 lần đăng nhập mỗi phút cho một IP) chặn trước cả bộ đếm khóa tạm khi nhiều người chung một IP đăng nhập dồn dập; câu báo lúc đó là câu chung "thử quá nhiều lần".

## Bổ sung theo đặc tả v2.39 (TASK-1141)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Chọn pháp nhân lúc đăng nhập: không còn pháp nhân đang hoạt động thì lấy pháp nhân ngừng hoạt động đầu tiên theo mã (QT-08 b) | H15, R15 | `finny_be/src/modules/auth/auth.rules.ts` (+ spec), `working-company.service.ts` |
| 2 | Câu 5b mới, câu 5c cho mã `Resigned` đã có | H16, H17 | `finny_fe/src/features/auth/components/login-notice.tsx` (+ test), locale `common` |
| 3 | Câu 5a trên màn hình đổi mật khẩu sau đăng nhập (kiểm, sửa nếu thiếu) | H18 | `finny_fe/src/features/auth/components/change-password-form.tsx` |
| 4 | Câu 3b lấy số lần theo cấu hình: lỗi 429 của lần khóa đầu mang thêm `failedAttempts` | E18 | `packages/shared/src/api-response.ts`, `finny_be/src/common/exceptions/too-many-login-attempts.exception.ts`, `all-exceptions.filter.ts`, `finny_fe/src/lib/api-error.ts`, `features/auth/format.ts`, locale |
| 5 | Nút Đăng nhập mờ khi ô Email là email đang khóa tạm, tự bật lại khi hết khóa | E16, E17 | `finny_fe/src/features/auth/components/login-form.tsx` (+ test), `hooks.ts` |
| 6 | Phiên hết hạn: màn hình đăng nhập giữ email qua state của router (không qua URL) | H19 | `finny_fe/src/features/auth/hooks.ts`, `login-form.tsx`, `schemas.ts` |
| 7 | Đăng xuất hỏi khi còn biểu mẫu chưa lưu | H20, H21, E19 | `finny_fe/src/features/auth/components/user-menu.tsx` (+ test), hộp hỏi dùng chung với chuyển pháp nhân |
| 8 | Nhãn nút Hiện mật khẩu, Ẩn mật khẩu | H22 | locale `common` (`auth.showPassword`, `auth.hidePassword`) |

- Hộp hỏi khi đăng xuất chưa có trong Figma: dựng theo hộp hỏi khi chuyển pháp nhân (cùng Dialog, nút Ở lại bên trái). Nhãn nút ô mật khẩu theo chữ đặc tả v2.39 "Hiện mật khẩu", "Ẩn mật khẩu" (Figma đang vẽ chữ ngắn hơn).
- Email giữ lại khi phiên hết hạn đi qua state của router, không đặt trên URL, vì email là dữ liệu cá nhân.
- Việc 3: câu 5a đã có từ US-05 cùng test của nó (`change-password-form.test.tsx`), không phải sửa.
- Test e2e H09 cũ (khẳng định phiên không có pháp nhân khi chỉ còn pháp nhân ngừng hoạt động) được thay bằng H15, H16; TC H09 đánh BYPASS.
- Hộp hỏi khi chuyển pháp nhân (`UnsavedChangesDialog`) nhận tiêu đề, mô tả, nhãn nút qua props để dùng chung cho đăng xuất.
- Biểu đồ hoạt động của UC 4.1 (nút "Có vai trò ở pháp nhân đang hoạt động và chưa nghỉ việc?" → Không → chỉ mở Hồ sơ của tôi) lệch với chữ của 5b và QT-08 b bản v2.39. Code theo chữ; cần báo BA sửa biểu đồ.
- Giới hạn đã biết (review): nút Đăng nhập chỉ nhớ email của lần bị khóa gần nhất. Bị khóa với email A, gửi thử email B, rồi gõ lại A thì nút bật; máy chủ vẫn từ chối bằng câu 3c nên không sai về an toàn.
- Release 2026-12-10: H20, H21 FAIL lần đầu vì không biểu mẫu FIN-01 nào báo chưa lưu; sửa bằng `useUnsavedChanges` ở form Hồ sơ của tôi, hộp Thêm/Sửa người dùng (`use-user-form.ts`) và form Đổi mật khẩu, chạy lại PASS.

## Sửa chữ màn hình đăng nhập theo đặc tả ngày 2026-12-22 (TASK-1235, TASK-1237, TASK-1238)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Viết test trước cho form đăng nhập: câu 3b mới (vi với 5 lần và 3 lần, en), dòng 2a mới (vi, en), chữ gợi ý của hai ô (vi, en; ô Mật khẩu còn chữ gợi ý khi bấm Hiện mật khẩu; ô có chữ gợi ý sau câu báo 2b) | R16, R18, H23 đến H26, E20, E21, R23, E18 (cũ) | `finny_fe/src/features/auth/components/login-form.test.tsx` |
| 2 | Sửa `auth.lockStarted` (bỏ đoạn gửi email) và `auth.forgotPassword` (thêm câu cho quản trị viên duy nhất, không dấu chấm cuối) ở cả hai ngôn ngữ | R16 đến R20, E23, H23, H24 | `finny_fe/src/i18n/locales/vi/common.json`, `finny_fe/src/i18n/locales/en/common.json` |
| 3 | Thêm khóa `auth.emailPlaceholder`, `auth.passwordPlaceholder` ở cả hai ngôn ngữ; form đăng nhập truyền `placeholder` cho ô Email và ô Mật khẩu | H25, H26, E20 đến E22, R23 | hai file locale trên, `finny_fe/src/features/auth/components/login-form.tsx` |
| 4 | Kiểm phần không đổi: chạy lại test có sẵn của câu khóa tạm ở màn hình Đổi mật khẩu, hộp xác nhận bằng mật khẩu và câu 5b; không sửa `auth.locked`, `auth.notice.*`, `auth.brand.*`, `home.*`, `password-input.tsx` | H27, H28, E24, E25, R21, R22 | — (`change-password-form.test.tsx`, `confirm-password-dialog.test.tsx`, `login-notice.test.tsx` chỉ chạy, không sửa) |

- Chữ gợi ý truyền từ `login-form.tsx` qua props. `PasswordInput` dùng chung với màn hình Đổi mật khẩu và hộp xác nhận bằng mật khẩu nên không đặt chữ gợi ý mặc định ở đó.
- Đặc tả không có bản tiếng Anh. Chữ tiếng Anh: 3b "You entered the wrong password {{attempts}} times. The account is temporarily locked until {{time}}. Please try again later"; 2a "Forgot your password? Ask an administrator for a new temporary password. If you are the only administrator, tell the General Director of Hoàn Long"; chữ gợi ý "Enter your email", "Enter your password".
- Chỉ frontend đổi; backend, `packages/shared`, mã lỗi và việc xếp email báo khóa tạm giữ nguyên, nên `/work` không cần chạy e2e của backend. R17, R19, E23 kiểm ở `/release` trên app thật và mailpit.
- Ảnh `artifacts/H04-man-hinh-dang-nhap.png` và `artifacts/R05-khoa-tam.png` chụp chữ cũ; `/release` chụp lại.
- Mô tả PR phải nêu: dòng 2a theo đặc tả, không có dấu chấm cuối, khác Expected của TASK-1235; TASK-1237 và mục 1 của TASK-1235 không sửa code vì BA thống nhất dùng "pháp nhân" từ ngày 2026-12-22 (issue #47 ở finny-tai-lieu-ba: https://github.com/anhdt-mindra/finny-tai-lieu-ba/issues/47#issuecomment-7935477395); chuỗi Actual trong mô tả TASK-1238 chép nhầm, ảnh của bug và app thật đều hiện câu "Bạn đã nhập sai 5 lần…".

## Bug TASK-1284: chờ thêm 5 giây và email khi một email bị sai 5 lần trong 1 giờ (3f, QT-05b)

Đặc tả đối chiếu: `finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 5faf683 ngày 2026-12-24, cùng trả lời của BA ở issue #99 đến #103. Chủ dự án duyệt ngày 2026-12-24: số lần sai trong 1 giờ lưu ở Redis; không migration, không đổi schema, không thêm việc vào việc 02:00. Chỉ backend đổi. "Cửa sổ" là 60 phút gần nhất; "đủ ngưỡng" là email có từ 5 lần sai ở màn hình đăng nhập trong cửa sổ, cộng mọi địa chỉ IP.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Ba biến môi trường: ngưỡng (mặc định 5), cửa sổ (60 phút), thời gian chờ thêm (5000 ms, nhận từ 1 đến 10000; 0 hoặc để trống thì không khởi động, để không vô tình tắt bước chờ) | — | `finny_be/src/config/env.schema.ts`, `.env.example`, `test/support/env.ts` |
| 2 | Kho đếm ở Redis: một script ghi lần sai, bỏ phần quá cửa sổ, đếm số lần và số địa chỉ IP; đọc không ghi; xóa theo email; mỗi lệnh có thời gian chờ | E26 đến E29, E46, E53, R29 | `modules/auth/login-failure-window.service.ts` mới (+ spec) |
| 3 | Hàm xóa kho đếm theo danh sách email: chờ xong, không ném lỗi, lỗi chỉ ghi log kèm hash | R30 | `modules/auth/login-failure-window.service.ts` (+ spec) |
| 4 | Các hàm gọi `clear`, `removeLocks` gọi việc 3 sau khi transaction đã lưu | E36, E37, E54, và một ca e2e cho mỗi chỗ gọi còn lại | `modules/users/user-accounts.service.ts`, `user-edits.service.ts`, `user-locks.service.ts`, `modules/setup/initial-setup.service.ts` |
| 5 | Loại thông báo và mẫu email "nhiều lần nhập sai mật khẩu"; `hasRecent` nhận danh sách loại; khóa tạm xét hạn mức trên cả hai loại email về nhập sai | H34, H35, E33, E34, E35 | `modules/notifications/notification-kinds.ts`, `notification-templates.ts` (+ spec), `notifications.service.ts` (+ spec), `modules/auth/temporary-lock.service.ts` |
| 6 | Service mới: xếp email trong `prisma.serializable` (bỏ qua email không có tài khoản và tài khoản Đã khóa), trả lời có phải chờ không, hàm chờ | H30, H32, E31, E40, E42, E45, R25 | `modules/auth/login-alert.service.ts` mới (+ spec), `auth.module.ts` |
| 7 | `AuthService.login`: đọc số lần sai trước `begin`; ở nhánh 3a ghi lần sai sau các lệnh Postgres rồi xét email; xét chờ một lần ở cuối cho mọi kết quả | H29, H31, H33, H36, E30, E32, E38, E39, E41, E44, E47, R24, R26, R27, R28 | `modules/auth/auth.service.ts` (+ spec) |
| 8 | Test e2e mới; app test cho test dùng client Redis để ghi lần sai với thời điểm cũ và đọc hạn sống của khóa | H29 đến H36, E26 đến E42, E44 đến E54, R24 đến R26 | `finny_be/test/login-alert.e2e-spec.ts` mới, `test/support/app.ts` |
| 9 | Chạy cả bộ e2e; soát các test cũ có từ 5 lần sai (loại tin trong hàng chờ, bước 61 phút của E06) và chỉ sửa test nào đỏ | Case cũ chạy lại (bảng ở file TC) | `test/login.e2e-spec.ts`, `user-locks`, `users`, `user-edits`, `profile`, `access`, `setup` |
| 10 | Kiểm tay: nút Đăng nhập chờ được 5 giây trên trình duyệt; dừng và bật lại Redis trên stack dev. Không sửa code frontend | E43, R31 | — |
| 11 | Tài liệu: README backend, nhánh 3f ở biểu đồ 1 | — | `finny_be/README.md`, `docs/product/release-0/fin-01/sequences.md` |

### Quyết định kỹ thuật

**1. Kho đếm ở Redis.** Mỗi email một sorted set, khóa là `login-failures:` cộng hash SHA-256 của chuỗi đã gõ sau chuẩn hóa: cùng cách băm với bộ đếm của cặp, nên email không có tài khoản và email sai dạng được cộng như email thật. Mỗi lần sai là một phần tử gồm địa chỉ IP và một mã ngẫu nhiên, điểm là thời điểm sai tính bằng mili giây. Khóa có hạn sống bằng cửa sổ, đặt lại ở mỗi lần ghi, nên tự mất sau 1 giờ không có lần sai mới. Dùng client `REDIS_CLIENT` đã có. Không đếm từ `login_attempts` vì email sai dạng ở đó lưu chung một chữ và các việc ở QT-05 h không xóa được lượt.

**2. Một bước nguyên tử, đồng hồ của Redis.** Ghi, bỏ phần tử cũ hơn cửa sổ, đặt hạn sống, đếm số phần tử và số địa chỉ IP khác nhau nằm trong một script Lua gọi bằng `EVAL`, như bộ giới hạn số yêu cầu đang làm. Redis chạy từng script trọn vẹn, nên các lần sai tới cùng lúc nhận các số đếm khác nhau, không lần nào bị bỏ sót và không cần transaction hay khóa nào ở Postgres. Thời điểm lấy bằng lệnh `TIME` ngay trong script: một đồng hồ cho mọi tiến trình backend, không phụ thuộc đồng hồ của app (Redis 7 cho ghi sau `TIME`). Không dùng `MULTI`: phải lấy giờ từ app và kéo cả danh sách về để đếm địa chỉ IP. Số địa chỉ IP chỉ đếm khi đã đủ ngưỡng. Test e2e dựng mốc 59 và 61 phút bằng cách ghi thẳng phần tử với điểm cũ vào Redis của stack test; máy chạy test và Redis của stack ở cùng một máy nên cùng đồng hồ.

**3. Lần nào được ghi, việc nào xóa.**

| Việc | Xử lý | Căn cứ |
| --- | --- | --- |
| Lần sai ở màn hình đăng nhập (câu 3a, 3b), kể cả email không có tài khoản, sai dạng, tài khoản Đã khóa | Ghi một phần tử | 3f, QT-05a |
| Lần gặp câu 3c, bộ đếm của cặp vượt ngưỡng chưa có khóa | Không ghi, có chờ | Issue #100 |
| Mật khẩu đúng (đăng nhập được, câu 3d, 3e) | Không ghi, không xóa; đủ ngưỡng thì chờ | Issue #99 |
| Bỏ trống (2b), bị giới hạn số yêu cầu | Không ghi, không chờ | 2b |
| Sai ở Đổi mật khẩu và hộp hỏi lại mật khẩu | Không ghi, không chờ; `PasswordConfirmationService` không đổi | Issue #101 |
| Bảy việc của QT-05 h | Xóa khóa của email sau khi transaction đã lưu (mục 4) | QT-05 h, issue #99 |
| Lần sai quá 1 giờ, hết 15 phút khóa tạm | Phần tử quá 1 giờ tự bị bỏ; hết khóa tạm không xóa gì | Issue #99 |

**4. Xóa theo QT-05 h sau khi transaction đã lưu.** Quy ước cấm gọi Redis trong callback của transaction, nên `clear` và `removeLocks` giữ nguyên (chỉ xóa ở Postgres). Mỗi hàm dưới đây gọi `LoginFailureWindowService.forget(emails)` ngay sau khi transaction trả về, trước khi gửi thư, cùng kiểu với việc `dispatch` thông báo sau khi lưu; transaction rollback thì không tới bước này. `PrismaService` không đổi (chủ dự án chọn cách gọi tường minh thay cho móc sau commit). Cách này dễ bị quên ở chỗ gọi mới, nên doc của `clear` và `removeLocks` nhắc bước xóa, và test e2e có một ca riêng cho từng chỗ gọi.

| File | Hàm | Việc | Transaction |
| --- | --- | --- | --- |
| `modules/users/user-accounts.service.ts` | `create` | Thêm tài khoản | `$transaction` |
| | `reissueTemporaryPassword` | Cấp lại mật khẩu tạm | `$transaction` |
| | `removeTemporaryLock` (gọi `removeLocks`) | Gỡ khóa tạm | `$transaction` |
| `modules/users/user-edits.service.ts` | `applyEmailChange`, gọi từ `update` | Đổi email, cả địa chỉ cũ và mới | `$transaction` |
| `modules/users/user-locks.service.ts` | `unlock` | Mở khóa | `$transaction` |
| | `lockIn`, gọi từ `lock` và `lockInEmergency` | Khóa, khóa khẩn | `prisma.serializable` |
| `modules/setup/initial-setup.service.ts` | `resendTemporaryPassword` | Gửi lại mật khẩu tạm của lệnh cài đặt | `$transaction` |

- Xóa lỗi hoặc hết thời gian chờ: ghi log kèm hash email, không ném lỗi, việc đã lưu giữ nguyên. Hệ quả: email đó còn chờ thêm tới khi các lần sai quá 1 giờ, và có thể nhận thêm một email cảnh báo.
- Việc 00:00 khóa tài khoản do nghỉ việc hiện không gọi `clear`; bug này không đổi điều đó.

**5. Redis lỗi lúc đăng nhập.** Hiện nay Redis chết thì mọi route đã lỗi 500: `ThrottlerGuard` là guard toàn cục, bước tăng bộ đếm của nó ném lỗi và không ai bắt, yêu cầu không tới được `AuthService`. Kho đếm mới làm cùng một kiểu: lỗi hoặc hết thời gian chờ ở lệnh Redis thì đăng nhập trả lỗi hệ thống chung, không bỏ qua bước đếm.

- Không có phiên mồ côi: lệnh đọc số lần sai chạy đầu tiên, trước `begin`. Lỗi ở đây thì chưa có gì được ghi (không lượt, không tăng bộ đếm của cặp, không phiên). Với kết quả không phải lần sai (đăng nhập đúng, câu 3c, 3d, 3e), quyết định chờ dùng số đã đọc này, nên sau khi phiên đã lưu không còn lệnh Redis nào.
- Lần sai: các lệnh Postgres chạy trước như hiện nay (lượt thất bại, khóa cặp, email khóa tạm), rồi mới ghi vào Redis. Lỗi ở lệnh ghi thì trả 500 thay cho câu 3a hoặc 3b; lượt và khóa tạm đã lưu vẫn đúng.
- Không lộ email có tài khoản hay không: hai lệnh Redis giống nhau và chạy ở cùng một chỗ cho mọi email; lệnh đọc trước `begin`, lệnh ghi trước bước xếp email.
- Không treo: mỗi lệnh Redis của kho đếm (đọc, ghi, xóa) có thời gian chờ 1 giây, là hằng số có tên trong service; hết giờ thì coi là lỗi và không gửi lại. Lệnh ghi hết giờ có thể đã được Redis nhận; khi đó lần sai vẫn được đếm, không gây hại. Mã của phần tử do app sinh, nên ioredis có gửi lại lệnh sau khi mất kết nối thì cũng không đếm hai lần.
- Client Redis dùng chung chưa đặt thời gian chờ cho từng lệnh, nên bước giới hạn số yêu cầu vẫn có thể treo khi Redis nhận lệnh mà không trả lời; đó là tình trạng có sẵn, không sửa ở bug này.

**6. Redis mất dữ liệu hoặc đầy.** Redis của hạ tầng không có volume: dựng lại container thì số lần sai trong 1 giờ về 0, mỗi email có lại 4 lần sai không chờ. Chấp nhận được: khóa tạm, lượt đăng nhập và hạn mức email nằm ở Postgres nên không đổi (E52). Redis đó chạy `noeviction` với 200 MB: đầy thì lệnh ghi lỗi, đăng nhập sai trả 500 như mục 5 (bộ giới hạn số yêu cầu cũng lỗi cùng lúc). Mỗi lần sai chiếm vài trăm byte trong 1 giờ và mỗi địa chỉ IP bị giới hạn 10 lần đăng nhập mỗi phút.

**7. Chờ thêm 5 giây.**

- Quy tắc: ngay trước khi trả kết quả của một yêu cầu đăng nhập đã qua bước kiểm dữ liệu vào, nếu email đủ ngưỡng (lần sai thì tính cả chính nó) thì chờ rồi mới trả. Áp cho câu 3a, 3b, 3c, 3d, 3e và đăng nhập đúng.
- Đặt một chỗ ở cuối `AuthService.login`, sau mọi lệnh database và Redis: lúc chờ không giữ transaction hay kết nối database. Đăng nhập đúng thì phiên đã lưu xong rồi mới chờ; client bỏ đi giữa chừng thì phiên tự hết hạn như mọi phiên không dùng.
- Quyết định chờ chỉ dựa vào hash của chuỗi đã gõ; câu báo, mã lỗi và thứ tự kiểm không đổi. Việc xếp email chỉ có ở tài khoản đang hoạt động nên chạy trong lúc chờ, để thời gian trả lời không chênh nhau vì bước này. Yêu cầu không đợi việc này xong, nên database chậm cũng không làm lệch thời gian. Lỗi khi xếp email chỉ ghi log, không đổi câu trả lời; lần sai kế tiếp xét gửi lại.
- Câu 3b, 3c: `retryAfterSeconds` tính lúc khóa nên sau khi chờ lệch 5 giây về phía muộn hơn; màn hình tính giờ hết khóa từ lúc bấm nút nên vẫn hiện đúng giờ.
- Không đặt trần số yêu cầu đang chờ: mỗi địa chỉ IP gửi được nhiều nhất `AUTH_THROTTLE_LIMIT` lần đăng nhập mỗi phút và bị từ chối trước khi vào service; yêu cầu đang chờ chỉ giữ một bộ hẹn giờ và kết nối HTTP. Chờ là theo từng yêu cầu, không xếp hàng theo email.
- `BACKEND_TIMEOUT_MS` (15 giây) và thời gian chờ của trình duyệt (20 giây) không đổi; biến thời gian chờ nhận tối đa 10000 ms để cấu hình sai cũng không vượt 15 giây.
- Người dùng thật: gõ sai 5 lần liền từ một máy thì lần thứ 5 chờ 5 giây rồi mới thấy câu 3b, mỗi lần bấm lại lúc đang khóa cũng chờ 5 giây; hết khóa, lần đăng nhập đúng vẫn chờ 5 giây cho tới khi các lần sai kia quá 1 giờ.

**8. Email "nhiều lần nhập sai mật khẩu" và hạn mức dùng chung.**

- Loại thông báo mới, nội dung lưu số lần sai và số địa chỉ IP mà script trả về cho chính lần sai đó (số thật tính tới lúc gửi, issue #103); mẫu theo đúng chữ Bảng 3.3d. Cột `kind` của hàng chờ là chuỗi nên không cần migration.
- Mỗi lần sai làm email đủ ngưỡng đều xét xếp tin, trừ email không có tài khoản và tài khoản Đã khóa (trạng thái đọc từ dòng tài khoản đã nạp cho bước kiểm mật khẩu, gồm cả khóa do nghỉ việc). Hạn mức quyết định có xếp hay không. Mật khẩu bị thay hoặc tài khoản bị khóa đúng lúc đang kiểm mật khẩu thì lần đó vẫn được đếm nhưng không xét gửi, vì dòng tài khoản đã đọc không còn đúng.
- Hạn mức: `hasRecent` nhận danh sách hai loại (khóa tạm, nhiều lần nhập sai). Cả đường khóa tạm và đường mới đều xét rồi xếp trong `prisma.serializable`, nên hai yêu cầu cùng lúc không xếp hai tin. Hệ quả theo QT-05 b: đã có email "nhiều lần nhập sai" trong giờ thì lần khóa tạm sau đó vẫn khóa, vẫn ghi nhật ký, nhưng không gửi email khóa tạm (E33).
- Lần sai vừa khóa cặp vừa đủ ngưỡng gửi email khóa tạm (issue #102): trong một yêu cầu bước khóa chạy trước, bước mới thấy đã có tin trong giờ nên không xếp nữa. Giới hạn đã biết: khi mười yêu cầu sai từ một địa chỉ IP tới cùng lúc, tin duy nhất có thể thuộc một trong hai loại (E42 chỉ đòi đúng một tin).

**9. Biến môi trường.** Thời gian chờ thêm phải cấu hình được để test không chậm: bộ e2e đặt một giá trị ngắn cho cả bộ (khoảng 200 ms) và chỉ kiểm cận dưới; "không chờ" kiểm bằng unit test với bộ hẹn giờ giả. Ngưỡng và cửa sổ cũng vào env, cùng kiểu với `LOGIN_MAX_ATTEMPTS` và `LOGIN_LOCK_MINUTES`, để QC rút ngắn cửa sổ trên môi trường TEST khi cần kiểm mốc hết 1 giờ. Câu trong email luôn ghi "1 giờ" theo đặc tả.

**10. Không làm yếu khóa tạm.** `begin`, `lock`, `reset`, `giveBack`, `TemporaryLockService.start`, `PasswordConfirmationService` và hai mã lỗi 3b, 3c giữ nguyên. Thay đổi duy nhất ở đường khóa tạm là danh sách loại khi xét hạn mức email (mục 8). Redis không được đọc để quyết định khóa hay mở khóa.

### Đã kiểm khi làm (2026-12-24)

- Ghi sau lệnh `TIME` trong một script chạy được trên Redis 7.4.12 của stack test. Script ghi mất khoảng 24 ms khi một email có 10.000 lần sai trong 1 giờ, khoảng 110 ms ở 100.000 lần (vì đếm địa chỉ IP); Redis không phục vụ lệnh khác trong lúc đó.
- Chạy bản build với thời gian chờ thật 5 giây và một Redis riêng: Redis dừng hẳn thì hai loại email nhận cùng lỗi 500, không có phiên; bật lại thì đăng nhập được, cặp đang khóa tạm vẫn khóa. Redis nhận kết nối mà không trả lời thì yêu cầu treo ở bước giới hạn số yêu cầu, như mục 5 đã ghi.
- Việc 9: chỉ H07 của `user-edits` đỏ, vì tám tài khoản của `setUpGroup` dùng email cố định và Redis không xóa giữa các test. Sửa ở `test/support/actors.ts`: `setUpGroup` xóa số lần sai của tám email đó; không đổi assertion nào.

### Ca cho QC

Chạy tay trên môi trường TEST với hai địa chỉ IP thật: H30, H31 (kịch bản 1 của bug), H32, H33 (kịch bản 2 của bug), H29 (ví dụ dòng 3 của mục 4.1), H34 (hộp thư), H35, H36, E32, E48, E49 (các mục "QC kiểm" của BA), E43 (màn hình). Các ca nhiều địa chỉ IP, mốc 59 và 61 phút, gửi cùng lúc kiểm bằng e2e ở việc 8; ca Redis lỗi kiểm bằng unit test. Trước khi QC chạy lại bug cần triển khai ba biến mới với giá trị mặc định (5 lần, 60 phút, 5000 ms).

### Điểm có thể xung đột với việc đang làm ở session khác

- TASK-1270 và TASK-1272 đã vào `develop` (PR #157, #158); nhánh đã rebase lên `fc72d083`. PR #158 thêm nhánh khóa do nghỉ việc vào `AuthService.login`; việc 7 giữ nguyên nhánh đó và chỉ thêm bước chờ ở cuối.
- TASK-1311 không sửa gì trong `modules/auth`. Bug này không sửa `LoginAttemptsService.record`, `ILoginAttemptRecord` hay bảng `login_attempts`; trong `auth.service.ts` nó chạm hàm `login` cạnh hai chỗ gọi `recordFailure`.
- `notification-kinds.ts`, `notification-templates.ts`, `env.schema.ts`, `.env.example`, `test/support/env.ts`, `test/support/app.ts` là file nhiều task cùng thêm dòng.
- `test/login.e2e-spec.ts`: ca mới nằm ở file riêng; chỉ sửa file này nếu việc 9 thấy test đỏ (bước cuối của E06 sẽ xếp tin loại mới thay cho tin khóa tạm, số tin vẫn là 2).
- File TC của story này: bug này đã dùng H29 đến H36, E26 đến E54, R24 đến R31.

### Lệch biểu đồ và tài liệu

- Biểu đồ 1 của `sequences.md` chưa có nhánh 3f. Việc 11 thêm: trong nhánh 3a một bước `opt` "Email đủ 5 lần sai trong 1 giờ: báo chủ tài khoản nếu tài khoản đang hoạt động và chưa có email về nhập sai trong giờ", và ở cuối biểu đồ một bước `opt` "Email đủ 5 lần sai trong 1 giờ: chờ thêm 5 giây rồi mới trả kết quả". Thứ tự kiểm của bước 3 không đổi.
- `.claude/rules/security-backend.md` đang ghi bộ đếm đăng nhập ở Postgres; cần thêm dòng cho bộ đếm 1 giờ ở Redis và cách xử lý khi Redis lỗi. File này không nằm trong git của repo nên không thuộc PR; chủ dự án cập nhật ở bộ quy tắc chung.
- Bản chép đặc tả trong `docs/product` còn ghi 20 lần; chép lại thuộc TASK-1246. BA sẽ sửa QT-05b và Bảng 3.3d theo issue #99 đến #103.
- Câu hỏi 6 của US-09 (email "20 lần nhập sai trong 1 giờ" thuộc story nào) được trả lời bằng bug này: làm ở US-02.

## TASK-1313: người đã nghỉ việc mà tài khoản còn mở chỉ xem Hồ sơ của tôi và đăng xuất (QT-43.4 e, 5c, Bảng 3.7d)

Đặc tả đối chiếu: `finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 5f69317 ngày 2026-12-25: QT-43.4 e; mục 4.1 bước 3 và 5c; Bảng 3.7d dòng "Hồ sơ cuối cùng của chủ phiên sang Đã nghỉ việc"; mục 4.2; QT-04 c; QT-34 h; mục 6 dòng 11. Không migration, không đổi schema. Mã TC của phần này: H41 đến H56, E61 đến E82, R41 đến R55. BA đã trả lời issue #110, #120, #121 ngày 2026-12-25: mọi giả định được chọn; ví dụ ở #120 thêm hai việc (mục 7 và 11 của thiết kế ở máy chủ, mục 8 của thiết kế ở giao diện).

Hiện trạng (đọc code và số đo e2e của ngày 2026-12-25): máy chủ chỉ xét "đã nghỉ việc" lúc đăng nhập, khi chọn pháp nhân (`auth.rules.ts`). Sau bước đó không chỗ nào xét lại, nên phiên mở từ trước và các route không cần ô quyền chưa theo QT-43.4 e. Giao diện chỉ hiện câu 5c một lần sau đăng nhập.

### Thiết kế ở máy chủ

1. **Cờ đã nghỉ việc đi cùng người gọi của mỗi yêu cầu.** `SessionsService.findUser` (câu lệnh đã chạy ở mọi yêu cầu có phiên) trả thêm `hasResigned`, tính trong chính câu lệnh đó: người dùng có ít nhất một hồ sơ nhân viên và mọi hồ sơ đều `RESIGNED`. Khi `hasResigned` đúng, `activeCompanyId` trả về là `null` (đúng chữ 5c: phiên không có pháp nhân đang làm việc), còn dòng `sessions` giữ nguyên pháp nhân đã chọn. `IAuthUser` có thêm trường `hasResigned`. Mảnh SQL của điều kiện đặt cạnh `RESIGNED_USER_WHERE` trong `users/active-user.ts` để hai cách viết của cùng một định nghĩa nằm một chỗ. Dạng câu lệnh đã thử trên Postgres 17 với bảng tạm: `CROSS JOIN LATERAL (SELECT COALESCE(bool_and(e."status" = 'RESIGNED'), false) AS "hasResigned" FROM "employees" e WHERE e."userId" = u."id")`, rồi `CASE WHEN r."hasResigned" THEN NULL ELSE s."activeCompanyId" END`.
2. **Guard mới `ResignedGuard`, mặc định chặn.** Đặt ở `modules/auth/guards`, không truy vấn khi cho qua (chỉ ghi nhật ký khi từ chối route có ô quyền, mục 7): yêu cầu không có người gọi (route `@Public()`) hoặc người gọi chưa nghỉ việc thì cho qua; người đã nghỉ việc chỉ qua khi chính hàm xử lý mang `@AllowResigned()`; còn lại ném `AppException(403, EApiErrorCode.ResignedProfileOnly, ...)`. Guard chỉ đọc metadata của hàm, không đọc của class, và kiểu của decorator là `MethodDecorator`: không mở được cả một controller, route thêm sau này vào controller đã có route được phép vẫn bị chặn.
3. **Đúng bốn route mang `@AllowResigned()`:** `GET /auth/me`, `GET /me/profile`, `POST /auth/logout` và, là ngoại lệ, `POST /access/screen-checks` (mục 11). `POST /auth/refresh` là route công khai nên vẫn dùng được, phiên giữ Đang mở (Bảng 3.7d). Không thêm route nào khác nếu chưa có trả lời của BA và người dùng chưa đồng ý.
4. **Thứ tự guard:** giới hạn số yêu cầu, JWT (đọc phiên, có cờ), guard mật khẩu tạm (nhường người đã nghỉ việc), `ResignedGuard`, `AccessGuard`. Đăng ký `ResignedGuard` trong `AuthModule`, ngay trước `AccessGuard`, vì cần `AuditLogService`; PR #161 cũng đã sửa `auth.module.ts` nên chỉ thêm đúng một dòng. Nhờ đứng trước `AccessGuard`, người đã nghỉ việc bị từ chối trước bước kiểm ô quyền, trước bước kiểm pháp nhân của lệnh ghi và trước bước nhập lại mật khẩu: mật khẩu sai gửi kèm không được đếm (R51). Guard mật khẩu tạm cho người đã nghỉ việc đi qua (`user.hasResigned`), vì `ResignedGuard` chạy ngay sau đó và quyết định; nhờ vậy người đã nghỉ việc đang dùng mật khẩu tạm xem được Hồ sơ của tôi (issue #110).
5. **Mã lỗi:** `RESIGNED_PROFILE_ONLY` (403), thêm vào `packages/shared/src/api-error.ts`. Một mã cho mọi route để giao diện nhận ra ngay ở lời từ chối đầu tiên, dù route đó có ô quyền hay không.
6. **Lời đọc phiên và kết quả đăng nhập:** `ISessionState` có thêm `hasResigned`. Với người đã nghỉ việc, `GET /auth/me` trả `hasResigned: true`, `activeCompany: null`, `permissions: []`, kể cả ở phiên cũ còn giữ pháp nhân; điều này tự có vì `me()` dựng từ `IAuthUser` đã không còn pháp nhân. `isAdministrator` và `mustChangePassword` giữ giá trị thật: đó là dữ kiện về chính người đó, trang Hồ sơ của tôi vốn đã liệt kê vai trò, và không ô quyền nào suy ra từ hai trường này. Kết quả đăng nhập: `hasResigned` lấy từ lựa chọn pháp nhân đã có (`choice.notice?.code === ELoginNotice.Resigned`) trong `openSession()`; `notice` giữ nguyên để giao diện bản trước vẫn hiện câu 5c.
7. **Nhật ký "Bị từ chối" (QT-34 h): giữ như hiện nay với route có ô quyền.** Hiện người đã nghỉ việc gọi route có ô quyền ở phiên không có pháp nhân thì có một dòng Bị từ chối vì thiếu quyền; chặn sớm hơn không được làm mất dòng này. `ResignedGuard` đọc `PERMISSION_KEY` của route (hàm rồi class, như `AccessGuard`): có thì gọi `AuditLogService.recordRejection` với lý do `MissingPermission` rồi mới từ chối (issue #120); route không có ô quyền thì từ chối, không ghi. `GET /users/:id` cần ô Xem của FIN-01 nhưng service tự xét (Tổng giám đốc cũng được xem), nên khai ô bằng `@PermissionReadByService()` để guard ghi đúng; decorator này không cho vào và không chặn ai. Người này không có ô quyền nào nên lý do thiếu quyền đúng nghĩa. Cột pháp nhân để trống vì phiên không có pháp nhân; `relatedCompanyIds` là các pháp nhân người đó còn vai trò (tham số tùy chọn mới của `recordRejection`, đọc bằng `WorkingCompanyService.findCurrentRoleCompanyIds`), nên dòng vào báo cáo ngoại lệ tháng của các pháp nhân đó; không còn vai trò nào thì để rỗng và dòng vào báo cáo của pháp nhân gốc (QT-46.3 b). Việc lập báo cáo tháng không phải sửa. Nơi gọi khác của `recordRejection` không đổi.
8. **Chi phí:** không thêm lượt truy vấn nào. Câu lệnh kiểm phiên có thêm một lần tra `employees` theo chỉ mục `employees_userId_idx` (đã có; mỗi người nhiều nhất một hồ sơ ở mỗi pháp nhân). Chưa đo thời gian; kiểm bằng `EXPLAIN` ở `/work`.
9. **Hai yêu cầu chạy cùng lúc với việc chuyển trạng thái hồ sơ:** cờ được đọc từ dữ liệu đã lưu tại lúc yêu cầu bắt đầu, trong cùng câu lệnh với bước kiểm phiên. Yêu cầu bắt đầu trước khi việc chuyển được lưu thì chạy tới cùng; yêu cầu bắt đầu sau thì bị từ chối. Đó là nghĩa của "từ thao tác kế tiếp" ở Bảng 3.7d, và cùng mức bảo đảm với ô quyền (đọc ở guard, không khóa). Không có trạng thái dùng chung nào được ghi ở bước này nên không cần giao dịch hay khóa. E64 kiểm bằng yêu cầu thật gửi cùng lúc.
10. **Làm việc lại:** không lưu cờ ở đâu, nên ngay khi một hồ sơ về Đang làm việc (QT-23.4 d, lưu tại chỗ hoặc do việc 00:00) yêu cầu kế tiếp được nhận. Phiên cũ còn giữ pháp nhân nên dùng lại đủ như trước (H46).

11. **Lời báo mở màn hình là ngoại lệ thứ tư, người dùng duyệt ngày 2026-12-25** theo trả lời của BA ở issue #120: gõ thẳng địa chỉ một trang cần ô quyền phải có một dòng Bị từ chối, mà giao diện đưa về Hồ sơ của tôi trước khi trang được dựng nên không có yêu cầu nào khác tới máy chủ. Chấp nhận được chỉ vì route này không cho người đã nghỉ việc điều gì:
    - `ScreenAccessService` xét `user.hasResigned` trước khi đọc ô quyền và luôn từ chối vì thiếu quyền (403 `PERMISSION_DENIED`), không phụ thuộc phiên có pháp nhân hay không. R53 thử với mọi ô của `PERMISSION_CATALOGUE`, cả phiên mới và phiên cũ.
    - Không trả dữ liệu, không đổi trạng thái nào ngoài một dòng Bị từ chối (có `relatedCompanyIds` như mục 7). Ô hoặc đường dẫn sai thì 400, không ghi dòng nào (R54).
    - Số yêu cầu chịu giới hạn chung của dự án như mọi route khác, không đặt giới hạn riêng (người dùng quyết định ngày 2026-12-25). Quá giới hạn thì giao diện bỏ qua, chỉ thiếu dòng nhật ký (E79).

### Thiết kế ở giao diện

1. **Cờ của phiên.** `authUserSchema` thêm `hasResigned: z.boolean().default(false)` (máy chủ bản trước không gửi thì là `false`). Mọi quyết định ở giao diện dựa vào cờ này, không dựa vào câu báo của lần đăng nhập.
2. **Điều hướng.** `RequireAuth`: người đã nghỉ việc ở đường dẫn khác `/profile` thì chuyển về `/profile` (thay thế lịch sử), xét trước bước mật khẩu tạm; vì mọi trang sau đăng nhập, kể cả trang không tìm thấy, nằm dưới `RequireAuth`, một chỗ này đủ cho Trang chủ, `/change-password` và mọi đường dẫn khác. `getLandingPath`: người đã nghỉ việc luôn tới `/profile`, bỏ qua trang đích và bỏ qua mật khẩu tạm. `PasswordChangeGate`: không đưa người đã nghỉ việc sang trang đổi mật khẩu.
3. **Câu 5c.** `LoginNotice` hiện câu 5c khi phiên có cờ, không cần trạng thái điều hướng, nên còn sau khi tải lại trang; nhánh cũ theo `notice` của lần đăng nhập giữ lại cho máy chủ bản trước và chỉ chạy khi phiên không có cờ (không hiện hai lần). Locale: chỉ sửa khóa `auth.notice.resigned` của `vi/common.json` thành đúng chữ đặc tả ("pháp nhân"); bản `en` đang có đã cùng nghĩa và các khóa cạnh nó dịch "pháp nhân" là "company", nên giữ nguyên. Không thêm khóa mới.
4. **Khung trang.** Không sửa `pages/app-layout.tsx`. Menu trái: `useSidebarModules` trả danh sách rỗng khi phiên có cờ. Đầu trang: `CompanySwitcher` vốn không hiện và không gọi `/auth/companies` khi phiên không có pháp nhân. Menu tài khoản: `UserMenu` bỏ các mục do feature khác thêm (`children`) khi phiên có cờ, còn Hồ sơ của tôi và Đăng xuất; mục không được dựng nên không gọi máy chủ.
5. **Dữ liệu nền của khung trang.** Thêm hook `useFrameDataEnabled()` ở `@/features/auth`: đúng khi đã có phiên và phiên không có cờ. Mọi lời đọc mà khung trang gọi cho mọi người đăng nhập lấy `enabled` từ hook này, và khi hook sai thì trả giá trị rỗng, không trả dữ liệu còn trong bộ nhớ đệm. Áp dụng ngay cho `GET /approvals/access` (`useIsApprovalParticipant`).
6. **Bị giới hạn giữa chừng.** `apiClient` (và hai hàm đọc tệp) báo cho người nghe mới `onResignedProfileOnly` khi máy chủ trả mã `RESIGNED_PROFILE_ONLY`, như đang làm với mã phải đổi mật khẩu. Hook `useResignedSession()` gắn ở `RequireAuth` đánh dấu phiên trong bộ nhớ đệm: `hasResigned: true`, `activeCompany: null`, `permissions: []`. Từ đó: `RequireAuth` gỡ trang đang mở rồi chuyển về `/profile`. Trang bị gỡ trước nên `useBlocker` của ma trận quyền không giữ đường đi và không hỏi dữ liệu chưa lưu. Thông báo nổi của trang nằm trong `ToastProvider` đặt ngay dưới `RequireAuth` nên mất cùng trang, và `WorkingCompanyNotice` không hiện gì khi phiên có cờ (lỗi chuyển pháp nhân còn trong bộ nhớ đệm của mutation): chỉ còn câu 5c (issue #121). Câu 5c hiện, menu rỗng, các lời đọc nền tắt (`enabled` sai nên không đọc lại khi cửa sổ lấy lại tiêu điểm hay khi gắn lại). Lời từ chối 4xx vốn không được gọi lại (`lib/query-client.ts`). Nhiều lời từ chối cùng lúc chỉ đặt cùng một giá trị nên không lặp. `sessionOptions` giữ `staleTime: Infinity`: không đọc lại phiên ở nền.
7. **Hồ sơ của tôi chỉ xem: ẩn nút, không để nút mờ.** Số điện thoại và Pháp nhân mặc định hiện như Email và Họ tên (ô chỉ đọc); không có nút Lưu, Đổi mật khẩu, Kết thúc. Căn cứ: mục 6 dòng 11 "nút mà người dùng không có quyền dùng thì không hiện"; mục 4.3 bước 3c cũng ẩn nút ghi khi chỉ xem; câu 5c luôn nằm trên trang đã nêu lý do nên không cần chữ xám giải thích, tức không cần chữ mới ngoài đặc tả.
8. **Mở thẳng một trang cần ô quyền (issue #120).** `RequireAuth` dựng `refusalReport` cạnh lệnh chuyển về `/profile`; `router.tsx` truyền vào `ResignedScreenReport` của `features/access` (truyền từ ngoài vào vì `access` đã phụ thuộc `auth`). Component này tìm phân hệ của đường dẫn bằng `findScreenModule` rồi gọi lại `useScreenPermission`, tức cùng `screenCheckOptions` với các trang có cổng quyền: một lần cho mỗi lần mở, không gửi lại khi dựng lại, StrictMode, lấy lại tiêu điểm hay bị từ chối. `findScreenModule` khớp tiền tố dài nhất trên dữ liệu điều hướng có sẵn (`SIDEBAR_MODULES`, `ADMIN_TABS`, `CATALOG_GROUPS`), không có bảng thứ hai; chỉ hai nhóm trang không cần ô quyền mà menu không khai được ghi thêm: `/system/payroll-approvals` và `/catalogs/partners/code-changes/:id`. Địa chỉ không có trong bảng route thì không gửi. Một test duyệt bảng route để trang thêm sau này không bị bỏ sót.
   Phiên bị giới hạn giữa chừng thì không gửi, vì máy chủ đã ghi lời đọc bị từ chối: `useResignedSession` nhớ đường dẫn đang mở lúc phiên bị đánh dấu và trả `isLimitedHere`; `RequireAuth` bỏ `refusalReport` khi cờ này đúng. Việc này không phụ thuộc lệnh chuyển trang có đi được hay không. Đường dẫn được quên khi `/profile` mở ra, nên mở lại đúng địa chỉ đó về sau vẫn được báo. `findScreenModule` so khớp không phân biệt hoa thường, như React Router.

### Việc theo thứ tự làm (TDD: test của mỗi việc viết trước và phải đỏ)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu và mã dùng chung: `ISessionState.hasResigned`, `EApiErrorCode.ResignedProfileOnly`; build lại gói | — | `packages/shared/src/auth.ts`, `api-error.ts` |
| 2 | Viết trước bộ e2e: hàm dựng người N, phiên mới và phiên cũ; hàm đổi trạng thái hồ sơ; các case đọc và bị từ chối. Không sửa `test/support/actors.ts`, `app.ts` (PR #161 đã sửa) | H41 đến H48, E61 đến E63, E65, E66, E68, E69, R41 đến R49, R51, R52 | `finny_be/test/resigned-access.e2e-spec.ts` (mới), `test/support/resigned.ts` (mới), `test/support/schemas.ts` (thêm `hasResigned`) |
| 3 | Người gọi mang cờ và không có pháp nhân khi đã nghỉ việc, đọc trong câu lệnh kiểm phiên; mảnh SQL cạnh `RESIGNED_USER_WHERE`; thêm trường vào các fixture `IAuthUser` | H44, H46, E61 đến E63 | `modules/users/active-user.ts`, `modules/sessions/sessions.service.ts` (+ spec), `common/interfaces/auth-user.interface.ts`; fixture ở `jwt.strategy.spec.ts`, `access.guard.spec.ts`, `password-confirmation.service.spec.ts`, `audit-context.decorator.spec.ts`, `auth.service.spec.ts` (hai chỗ) |
| 4 | `@AllowResigned()` và `ResignedGuard`; ghi Bị từ chối ở route có ô quyền; đăng ký ngay trước `AccessGuard`; guard mật khẩu tạm nhường người đã nghỉ việc | R41 đến R49, R51, E66, E68 | `common/decorators/allow-resigned.decorator.ts` (mới), `modules/auth/guards/resigned.guard.ts` (+ spec, mới), `common/guards/temporary-password.guard.ts` (+ spec), `modules/auth/auth.module.ts` |
| 5 | Gắn `@AllowResigned()` vào ba route | H42, H43, H44, H45 | `modules/auth/auth.controller.ts` (`me`, `logout`), `modules/profile/profile.controller.ts` (`find`) |
| 6 | Lời đọc phiên và kết quả đăng nhập trả `hasResigned`; khai Swagger. Chỉ sửa `me()` và `openSession()`, không đụng `login()` | H41, H42, H44 | `modules/auth/auth.service.ts` (+ spec), `modules/auth/dto/auth-response.dto.ts` |
| 7 | Test duyệt toàn bộ route: lấy bảng route của ứng dụng đang chạy (qua `HttpAdapterHost`), không viết tay; tham số đường dẫn thay bằng một UUID; gọi bằng phiên mới và phiên cũ; gọi đăng xuất sau cùng. Bộ test đã gắn sẵn `ProbeController`, là bằng chứng cho route thêm sau này | R50 | `finny_be/test/resigned-access.e2e-spec.ts`, `test/support/resigned.ts` |
| 8 | Case đồng thời: 20 yêu cầu cùng lúc với việc chuyển trạng thái hồ sơ, lặp nhiều vòng | E64 | `finny_be/test/resigned-access.e2e-spec.ts` |
| 9 | Chạy cả bộ unit và e2e của backend; chỉ sửa test cũ nào đỏ vì thêm trường | Case cũ chạy lại (bảng ở file TC) | — |
| 10 | Giao diện: schema phiên, fixture dùng chung; server của frontend chuyển cờ trong kết quả đăng nhập | E70 | `finny_fe/src/features/auth/schemas.ts`, `src/test-utils/msw/fixtures.ts`, `src/test-utils/fin02-app.tsx`, `fiscal-year-app.tsx`, `server/app.test.ts` |
| 11 | Người nghe mã `RESIGNED_PROFILE_ONLY` ở lớp gọi API; câu chung cho mã này là câu không có quyền | H55, E72, E73 | `finny_fe/src/lib/api-client.ts` (+ test), `lib/index.ts`, `lib/error-text.ts` |
| 12 | Hook đánh dấu phiên và hook `useFrameDataEnabled` | H55, E71 đến E73 | `features/auth/use-resigned-session.ts` (mới, + test), `features/auth/index.ts` |
| 13 | Điều hướng: `getLandingPath`, `RequireAuth`, `PasswordChangeGate`, `GuestOnly` | H52, E67, E74, E75 | `features/auth/config.ts` (+ test), `components/require-auth.tsx` (+ test), `components/password-change-gate.tsx`, `components/guest-only.test.tsx` |
| 14 | Câu 5c theo cờ của phiên; sửa chữ tiếng Việt | H49, H50, H54, E70 | `features/auth/components/login-notice.tsx` (+ test), `src/i18n/locales/vi/common.json` (chỉ khóa `auth.notice.resigned`) |
| 15 | Khung trang: menu trái rỗng, không gọi `/approvals/access`; menu tài khoản bỏ mục thêm | H49, E71, E72 | `features/access/hooks.ts` (+ test), `features/auth/components/user-menu.tsx` (+ test) |
| 16 | Hồ sơ của tôi chỉ xem: khối tài khoản dạng chỉ đọc, bảng phiên không có nút Kết thúc, trang không có nút Đổi mật khẩu | H51 | `features/profile/components/profile-account-summary.tsx` (mới), `my-profile.tsx` (+ test), `profile-sessions.tsx`, `pages/profile-page.tsx` |
| 17 | Test tích hợp qua router với MSW: đăng nhập, tải lại, gõ thẳng địa chỉ, đăng xuất, bị giới hạn giữa chừng, làm việc lại, đếm lời gọi của khung trang | H49, H50, H52, H53, H55, H56, E67, E71 đến E75 | `finny_fe/src/router.test.tsx` |
| 18 | Lint, prettier, type-check, test của cả hai app, `i18n:check`, e2e của backend | — | — |
| 19 | Tài liệu: decorator mới ở mục Phân quyền; quy tắc cho người đã nghỉ việc | — | `docs/conventions.md`, `finny_be/README.md` |
| 20 | Dòng Bị từ chối vào báo cáo tháng đúng pháp nhân: `relatedCompanyIds` cho `recordRejection` (issue #120) | E68, E76, E77 | `modules/audit-log/audit-log.service.ts`, `modules/auth/working-company.service.ts`, `guards/resigned.guard.ts`, `screen-access.service.ts` (+ spec, mới); `finny_be/test/resigned-approvals.e2e-spec.ts` (mới, tách khỏi `resigned-access` cùng R47 đến R49) |
| 21 | Mở thẳng một trang cần ô quyền: route thứ tư luôn từ chối; giao diện gửi một lời báo | E78, E79, R53, R54 | `modules/auth/screen-access.controller.ts`; `finny_be/test/screen-access.e2e-spec.ts`; `finny_fe/src/features/access/screen-module.ts` (+ test, mới), `components/resigned-screen-report.tsx` (mới), `src/router.tsx`, `router.test.tsx` |
| 22 | Sửa sau review: chỉ còn câu 5c khi bị giới hạn giữa chừng; dữ liệu chưa lưu không giữ đường và không gây lời báo thừa; địa chỉ viết hoa | E80 đến E82 | `finny_fe/src/features/auth/use-resigned-session.ts`, `components/require-auth.tsx`, `components/working-company-notice.tsx`, `features/access/screen-module.ts` (+ test), `src/router.test.tsx` |

### Quyết định kỹ thuật

- **Giữ phiên, không kết thúc.** Bảng 3.7d ghi rõ phiên giữ Đang mở; kết thúc phiên là việc của bước khóa tài khoản (việc 00:00, US-09).
- **Chặn theo danh sách cho phép, không theo danh sách cấm.** Route mới không cần ai nhớ đánh dấu; R50 làm bộ test đỏ nếu có route thứ năm được mở mà chưa sửa TC.
- **Không đặt bước xét vào `AccessGuard`.** Guard đó chỉ làm việc khi route có ô quyền hoặc cần nhập lại mật khẩu; các route không có hai thứ này (hồ sơ của mình, đổi mật khẩu, ba loại đề nghị) sẽ không được xét.
- **Không gọi `UsersService.hasResigned` trong một guard riêng.** Cách đó thêm một truy vấn cho mỗi yêu cầu của mọi người dùng và buộc guard nằm trong `modules/`.
- **Không thêm cột cờ, không xóa pháp nhân của phiên trong database.** Cả hai phải được cập nhật ở mọi nơi đổi trạng thái hồ sơ (việc 00:00, làm việc lại, ghi nhầm ngày nghỉ việc), dễ lệch, và cột mới cần migration. Tính từ hồ sơ ở mỗi yêu cầu thì luôn đúng và mở lại ngay khi làm việc lại.
- **Không dùng lại mã `PERMISSION_DENIED`.** Giao diện cần phân biệt để đưa về Hồ sơ của tôi kèm câu 5c, khác đường của người thiếu ô quyền (TASK-1317).
- **Giao diện đánh dấu phiên tại chỗ, không đọc lại phiên từ máy chủ.** Mã lỗi đã là câu trả lời của máy chủ; đọc lại thêm một lời gọi có thể hỏng và trái lý do `staleTime: Infinity` của phiên.
- **Không thêm điều kiện nghỉ việc vào `SessionsService.switchCompany`.** Guard đã từ chối trước khi tới đó và người gọi đã không còn pháp nhân; thêm nữa là quy tắc thứ hai phải giữ khớp.
- **`chooseWorkingCompany` giữ nguyên.** Nó vẫn tự xét hồ sơ lúc đăng nhập; bảng quyết định của file TC (H41, H47, H48, E61 đến E63) chạy qua cả đường đăng nhập và đường từng yêu cầu để hai nơi không lệch nhau.

### Nếu sau này BA đổi trả lời ở issue #110, #120, #121

BA đã trả lời ngày 2026-12-25 đúng như giả định; bảng này giữ lại để biết chỗ phải đổi.

| Trả lời | Chỗ phải đổi |
| --- | --- |
| Người đã nghỉ việc đang dùng mật khẩu tạm phải đổi mật khẩu trước | Bỏ phần nhường người đã nghỉ việc ở guard mật khẩu tạm; thêm `@AllowResigned()` cho `POST /auth/change-password` (chỉ khi `mustChangePassword`, kiểm ở service); `RequireAuth` và `getLandingPath` xét mật khẩu tạm trước cờ nghỉ việc, cho phép `/change-password`; sửa E66, E67 và danh sách cho phép của R50 |
| Người đã nghỉ việc được tự đổi mật khẩu | Thêm `@AllowResigned()` cho `POST /auth/change-password`; hiện lại nút Đổi mật khẩu và cho mở `/change-password`; R45 thành case đổi được; sửa R50 |
| Người đã nghỉ việc được kết thúc phiên khác của mình | Thêm `@AllowResigned()` cho `DELETE /me/sessions/:id`; `ProfileSessions` hiện lại nút Kết thúc; R46 thành case kết thúc được; sửa R50 |
| Không ghi Bị từ chối, hoặc ghi với mọi route (issue #120) | Bỏ lời gọi `recordRejection` ở `ResignedGuard`, hoặc gọi ở mọi route và thêm lý do mới ở `EAuditRejectionReason` (chỉ là hằng số, không migration); sửa E68 |
| Cần thêm MSG-CHUNG-01 (issue #121) | Làm bằng cơ chế của TASK-1317 sau khi nhánh đó merge |

### Phối hợp với PR và task khác

- **PR #161 (TASK-1284, đã merge ngày 2026-12-25, nhánh này đã rebase lên)** sửa `login()` trong `auth.service.ts`, `auth.service.spec.ts`, `auth.rules.ts`, `auth.module.ts`, `test/support/actors.ts`, `app.ts`, và cùng thêm vào US-02, TC-02, `plan.md`, `index.md`. Phần này chỉ sửa `me()` và `openSession()`, hai fixture ở cuối `auth.service.spec.ts`, chỉ thêm một dòng ở `auth.module.ts`, không sửa `auth.rules.ts`, `login.e2e-spec.ts`, `actors.ts`, `app.ts`. Sau khi rebase, bốn tệp tài liệu giữ cả hai phần và số case ở `index.md` đã cộng lại.
- **TASK-1319 (chưa code)** sẽ sửa `app-layout.tsx`, `user-menu.tsx`, `app-header.tsx` của mindra-ui, `features/employee` và tạo `features/pending-approval`. Phần này không sửa `app-layout.tsx` và chỉ thêm một điều kiện ở `user-menu.tsx`. PR nào merge sau thì rebase. Điều TASK-1319 phải giữ:
  1. Mọi lời đọc mà khung trang gọi cho mọi người đăng nhập (`GET /payroll-requests/pending-for-me`, `GET /partner-code-changes/waiting-for-me`, và lời đọc tương tự về sau) lấy `enabled` từ `useFrameDataEnabled()` của `@/features/auth`; khi hook sai thì trả 0 đề nghị, không dùng dữ liệu còn trong bộ nhớ đệm, không dựng mục hay con số cạnh tên.
  2. Gọi qua `apiClient`, không tự gọi `fetch`, để lời từ chối giữa chừng tới được người nghe; không đặt `retry`; nếu đọc theo chu kỳ thì chu kỳ cũng dừng khi hook sai; lỗi của các lời đọc này không hiện thành hộp lỗi ở khung trang.
  3. Với người đã nghỉ việc, menu tài khoản chỉ có Hồ sơ của tôi và Đăng xuất: mục thêm vào menu đi qua `children` của `UserMenu` (đã bị bỏ khi phiên có cờ), hoặc tự xét hook trên.
  4. Route mới ở máy chủ không gắn `@AllowResigned()`; R50 sẽ đỏ nếu gắn. Máy chủ từ chối cả hai lời đọc trên với mã `RESIGNED_PROFILE_ONLY` (R48, R49).
  5. Nếu TASK-1319 merge trước: nhánh này thêm việc gắn hook vào các lời đọc mới của khung trang và mở rộng E71, E72 cho các địa chỉ đó. Đã làm ngày 2026-12-25: `usePendingRequestCount` xét `useFrameDataEnabled()`.
- **TASK-1317** (người không có vai trò mở thẳng màn hình khác, về Trang chủ kèm MSG-CHUNG-01) và nội dung Trang chủ: phần này không sửa `home-page.tsx`, `features/access/navigation.ts`, `no-permission-notice.tsx`. Bước xét cờ nghỉ việc ở `RequireAuth` đứng trước mọi bước của TASK-1317.
- **TASK-1246** (đối chiếu chữ với đặc tả): khóa `auth.notice.resigned` đã sửa ở đây; dòng nhắc cạnh ô Email vẫn thuộc task đó.

### Triển khai lệch phiên bản

- Không migration: bản backend trước chạy tiếp được trên cùng database; trong lúc còn chạy song song, bản trước xử lý như hiện nay.
- Máy chủ mới, giao diện bản trước: lời đọc phiên của người đã nghỉ việc không có pháp nhân và ô quyền, nên giao diện bản trước xử lý như người chưa có pháp nhân (đã có sẵn); trường lạ `hasResigned` bị schema bỏ qua; mã lỗi lạ được đọc theo status 403 thành câu không có quyền chung (`lib/api-error.ts`). Không kiểm tự động được, đã đọc code.
- Giao diện mới, máy chủ bản trước: không có cờ thì coi là `false`, chạy như hiện nay (E70).

### Giới hạn đã biết

- Phiên mở lúc đã nghỉ việc không có pháp nhân. Sau khi làm việc lại, máy chủ nhận yêu cầu ngay, nhưng phiên đó vẫn chưa có pháp nhân như mọi phiên mở lúc chưa có pháp nhân: người dùng đăng nhập lại. Phiên mở từ trước khi nghỉ thì dùng lại đủ sau khi tải lại trang.
- Trình duyệt đang bị giới hạn không tự biết khi hồ sơ về Đang làm việc: phải tải lại trang hoặc đăng nhập lại (H56).
- Yêu cầu bị từ chối vẫn tính là thao tác của phiên (mốc 30 phút), như lời từ chối vì mật khẩu tạm.
- Màn hình rà soát phiên (4.12) vẫn hiện pháp nhân mà phiên cũ đã chọn.
- Yêu cầu đã qua bước xét trước lúc hồ sơ chuyển trạng thái thì chạy tới cùng (mục 9 của thiết kế).
- Việc xét theo vai trò hoặc theo người, không theo ô quyền (Khóa khẩn; xem giấy tờ, quyết định đề nghị tài khoản nhận lương), thì người đã nghỉ việc bị từ chối mà không có dòng Bị từ chối, đúng trả lời của BA ở issue #120: chỉ việc cần ô quyền mới tính.
- Khách gõ địa chỉ một trang cần ô quyền, bị đưa tới màn hình đăng nhập rồi mới đăng nhập: vào thẳng Hồ sơ của tôi, không gửi lời báo (E74). Ví dụ của BA là đăng nhập trước rồi mới gõ địa chỉ.
- Lời báo của trang tổng quan mà nhiều phân hệ cùng mở được (`/system`, `/catalogs`) ghi phân hệ đầu tiên của mục menu (FIN-01, FIN-02).

## TASK-1317: người không có vai trò ở pháp nhân nào chỉ mở Hồ sơ của tôi; mở thẳng màn hình khác thì về đó kèm MSG-CHUNG-01 (UC 4.1 bước 5b)

Đặc tả đối chiếu: `finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 5f69317 ngày 2026-12-25: mục 4.1 bước 5b, 5a, 5c; mục 6 dòng 11; mục 7.1 dòng MSG-CHUNG-01; QT-08; QT-33; QT-34 h; QT-46.3 b; mục 4.2; mục 4.9 bước G3a. Phạm vi người dùng chốt ngày 2026-12-25: chỉ người không có vai trò ở pháp nhân nào. Chỉ frontend đổi. Không migration, không route mới, không sửa code máy chủ (chỉ thêm một tệp e2e giữ hành vi). Mã TC của phần này: H61 đến H68, E91 đến E107, R61 đến R68.

Hiện trạng (đo trên Chrome ngày 2026-12-25 và đọc code sau TASK-1313): người này sau đăng nhập đã vào Hồ sơ của tôi (`getLandingPath`), nhưng gõ địa chỉ khác thì trang đó vẫn được dựng: trang cần ô quyền hiện câu không có quyền tại chỗ kèm nút "Về trang chủ"; Trang chủ, Xác nhận của Tổng giám đốc, Đề nghị chờ tôi duyệt mở được; menu trái còn Tổng quan và các phân hệ chưa có trang; câu 5b chỉ hiện ở trang mà lần đăng nhập mở ra. Máy chủ đã chặn đúng: route cần ô quyền trả 403 và ghi Bị từ chối, chuyển pháp nhân trả 409.

### Thiết kế (dùng lại cơ chế của TASK-1313, không viết bản thứ hai)

1. **Ai thuộc nhánh này.** Phiên có `activeCompany === null` và `hasResigned === false`. Máy chủ chỉ trả phiên như vậy cho người không có vai trò ở pháp nhân nào (`chooseWorkingCompany` trong `auth.rules.ts`: còn vai trò ở bất kỳ pháp nhân nào, kể cả ngừng hoạt động, thì phiên có pháp nhân). Người có pháp nhân không bao giờ đi vào nhánh này.
2. **Hai hàm thuần ở `features/auth/config.ts`.** `isOpenWithoutCompany(pathname)`: đúng với `/profile` và `/change-password`, so không phân biệt hoa thường và bỏ dấu `/` cuối, như cách router khớp địa chỉ (E94). `isKeptToProfile(user)`: `hasResigned` hoặc không có pháp nhân; khung trang dùng hàm này để thu menu và dữ liệu nền cho cả hai loại người.
3. **`RequireAuth`: thêm nhánh thứ ba, sau nhánh nghỉ việc và nhánh mật khẩu tạm.** Phiên không có pháp nhân mà địa chỉ không qua `isOpenWithoutCompany` thì trả `refusalReport` cạnh `<Navigate replace to={PROFILE_PATH} />`, đúng cách nhánh nghỉ việc đang làm. Thứ tự các nhánh giữ: chưa đăng nhập, nghỉ việc, mật khẩu tạm, không có pháp nhân. `getLandingPath`, `GuestOnly`, `PasswordChangeGate`, `router.tsx`, `app-layout.tsx` không sửa.
4. **Hộp MSG-CHUNG-01.** Component mới `NoPermissionDialog` trong `features/auth/components` (`Dialog` của mindra-ui): tiêu đề là khóa có sẵn `forbidden.title` (đúng chữ MSG-CHUNG-01 ở cả hai ngôn ngữ), một nút dùng khóa mới `forbidden.close` ("Đóng", "Close"; chữ "Đóng" theo mục 7.1 và 7.2 điểm 3). `RequireAuth` giữ một state "vừa bị đưa về": đặt lúc trả nhánh ở mục 3 (đặt state ngay trong lúc dựng, như `useResignedSession` đang làm với `limitedAt`), và dựng hộp cạnh `<Outlet />` khi state đúng; bấm Đóng, Esc thì xóa state. Không dùng trạng thái điều hướng, nên tải lại, Back, Forward không làm hộp hiện lại. Hộp không dựng khi `user.hasResigned` (issue #121).
5. **Câu 5b theo phiên.** `LoginNotice`: sau hai nhánh của câu 5c (theo cờ của phiên, rồi theo `notice` của máy chủ trước TASK-1313), phiên không có pháp nhân thì hiện `auth.notice.noActiveRole`, không cần trạng thái điều hướng. Nhánh theo mã `NoActiveRole` của lần đăng nhập thành thừa, bỏ. Câu nằm ở khung trang nên hiện ở cả hai trang được mở, và còn sau khi tải lại. Chữ ở locale không sửa.
6. **Khung trang.** `useSidebarModules` trả danh sách rỗng, `UserMenu` bỏ các mục do feature khác thêm, `useFrameDataEnabled` trả sai khi `isKeptToProfile(user)`: menu trái không có mục, menu tài khoản còn Hồ sơ của tôi và Đăng xuất, không có số cạnh nút tài khoản, không gọi `/approvals/access`, `/payroll-requests/pending-for-me`, `/partner-code-changes/waiting-for-me`. `CompanySwitcher` vốn không hiện và không gọi `/auth/companies` khi phiên không có pháp nhân.
7. **Đúng một dòng Bị từ chối.** `refusalReport` vẫn là `ResignedScreenReport` (không sửa code, chỉ sửa chú thích): tìm phân hệ của địa chỉ bằng `findScreenModule` rồi gọi `useScreenPermission`, tức `screenCheckOptions` (một lần cho mỗi lần mở; không gửi lại khi dựng lại, lấy lại tiêu điểm, mạng có lại hay bị từ chối). Trang bị đưa về trước khi được dựng nên cổng quyền của chính trang không kịp gửi lời báo thứ hai. Trang không cần ô quyền và địa chỉ không có thì không gửi. Máy chủ ghi dòng không có pháp nhân và không có pháp nhân liên quan; việc lập báo cáo tháng đã đưa dòng như vậy vào báo cáo của pháp nhân gốc (`monthly-report-job.service.ts`, QT-46.3 b).

### Các quyết định và căn cứ

| Điều phải quyết | Quyết định | Căn cứ |
| --- | --- | --- |
| Địa chỉ còn mở | `/profile` và `/change-password` | 5b "chỉ mở trang Hồ sơ của tôi"; đổi mật khẩu là một luồng của chính UC 4.2, mở bằng nút trên trang đó, và mục 2.1 ghi mọi Người dùng đổi mật khẩu không cần quyền nào (QT-33); 5a và 4.2 bước 1a cần trang này. Đặc tả không cấm nên giữ việc đổi mật khẩu. Mục Liên kết tài khoản Lark (FIN-04) khi có thì thêm vào cùng danh sách |
| Trang chủ (`/`) | Đóng: về Hồ sơ của tôi kèm hộp; không ghi Bị từ chối | 5b "mở thẳng màn hình khác" không trừ Trang chủ; Trang chủ là trang của pháp nhân đang làm việc (bước 6) mà người này không có; mục 6 dòng 11: người chưa có pháp nhân thì nơi về là Hồ sơ của tôi. Không ghi vì Trang chủ không cần ô quyền (issue #120: chỉ việc cần ô quyền mới tính) |
| Xác nhận của Tổng giám đốc, Đề nghị chờ tôi duyệt, trang yêu cầu đổi mã đối tác | Đóng như trên; không ghi Bị từ chối | 5b; ba trang không cần ô quyền (`PAGES_WITHOUT_CELL`, tab có `viewModule: null`). Trường hợp người đó là người xác nhận hoặc người gửi: câu 16 của story, không chặn |
| Địa chỉ không có, phân hệ chưa có trang | Đóng như trên, không hiện trang Không tìm thấy trang, không ghi | 5b "chỉ mở"; một quy tắc theo địa chỉ, không cho biết địa chỉ nào có thật; nút "Về trang chủ" của trang đó dẫn tới trang đóng; cùng cách với người đã nghỉ việc (H52). Đặc tả không nói riêng về địa chỉ không có: đây là suy luận |
| Mật khẩu tạm | Xét trước: mọi địa chỉ về trang Đổi mật khẩu với câu 5a, không có hộp, không ghi | 5a "rồi mới tới bước 6"; 4.2 bước 1a; QT-04 c |
| Menu trái | Không có mục nào, kể cả Tổng quan và các phân hệ chưa có trang | 5b; mục 6 dòng 11 "nút mà người dùng không có quyền dùng thì không hiện"; L-004: mục menu nào cũng phải có route mở được |
| Mục Đề nghị chờ tôi duyệt, số cạnh nút tài khoản | Không hiện, không gọi máy chủ | 5b; UC 4.2: mục chỉ hiện với người giữ vai trò Kế toán trưởng, Tổng giám đốc và với Trưởng bộ phận nhân sự; code hiện chọn người xác nhận đề nghị lương theo vai trò (`approverRole`), nên người không có vai trò không là người xác nhận của đề nghị nào |
| Dòng Bị từ chối khi gõ thẳng trang cần ô quyền | Đúng một dòng mỗi lần mở, lý do thiếu quyền | Mục 6 dòng 11; QT-34 h; ví dụ của BA ở issue #120; cơ chế ở mục 7 của thiết kế |
| Câu báo hiện ở đâu, loại nào | Hộp thông báo có nút Đóng, hiện trên Hồ sơ của tôi sau khi đã đưa về | Mục 7.1: cột "Hiện ở đâu" của MSG-CHUNG-01 ghi "Hộp thông báo, hiện sau khi đưa người dùng về... Hồ sơ của tôi"; hộp thông báo "có nút Đóng" (đầu mục 7.1, 7.2 điểm 3); BA gọi là "hộp" ở issue #121 |
| Có cùng lúc với câu 5b không | Có: câu 5b nằm trên trang, hộp nằm trên cùng | 5b ghi cả hai câu; hai câu cùng chỉ một nơi cần báo là quản trị viên, không trái nhau như trường hợp 5c ở issue #121 |
| Hộp mất khi nào, có hiện lại không | Mất khi bấm Đóng hoặc Esc, khi tải lại trang, khi đăng xuất. Không hiện lại khi tải lại, Back, Forward, lấy lại tiêu điểm, mở trang được mở. Chỉ hiện lại khi có một lần bị đưa về mới | Mỗi hộp ứng với một lần mở thẳng; state nằm trong bộ nhớ của trang, không nằm trong lịch sử trình duyệt; `Navigate replace` nên Back không gặp lại địa chỉ đã bị từ chối |
| Bấm mục menu có tính là mở thẳng không | Không có mục nào dẫn tới trang đóng nên không phát sinh. `RequireAuth` xét theo địa chỉ, không theo cách tới: gõ địa chỉ, dấu trang, liên kết trong tin, Back, Forward đều như nhau. Liên kết giữa hai trang được mở không phải lần từ chối | QT-34 h: "chặn lúc chọn trên giao diện, trước khi yêu cầu tới máy chủ, không phải là lần bị từ chối"; mục 6 dòng 11: nút không có quyền thì không hiện; 4.3 bước 2b coi Back tới trang không có quyền là một lần không có quyền |
| Trang đích sau đăng nhập (`?next=`) | Bỏ qua: vào Hồ sơ của tôi với câu 5b, không có hộp, không ghi Bị từ chối | Bước 5 và 5b: kết quả của lần đăng nhập là "chỉ mở Hồ sơ của tôi" kèm câu 5b; lúc gõ địa chỉ người đó còn là khách; `getLandingPath` đã làm vậy, cùng cách với E74 của TASK-1313 |

### Việc theo thứ tự làm (TDD: test của mỗi việc viết trước và phải đỏ)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hai hàm thuần `isOpenWithoutCompany`, `isKeptToProfile`; test theo bảng giá trị (hoa thường, dấu `/` cuối, địa chỉ lạ, ba loại phiên) | E94, E95 | `finny_fe/src/features/auth/config.ts` (+ `config.test.ts`) |
| 2 | `NoPermissionDialog`: chữ `forbidden.title`, nút `forbidden.close`, đóng bằng nút và Esc, tiếng Việt và tiếng Anh | H62, H67, E97 | `features/auth/components/no-permission-dialog.tsx` (+ test, mới); `src/i18n/locales/vi/common.json`, `en/common.json` (thêm khóa `forbidden.close`) |
| 3 | `RequireAuth`: nhánh không có pháp nhân (đưa về bằng REPLACE, dựng `refusalReport` một lần, mở hộp); hai trang được mở; mật khẩu tạm đi trước; người đã nghỉ việc và người có pháp nhân không đổi | H62 đến H65, E92, E93, E96, E98, E99, E102, E105, R65, R67 | `features/auth/components/require-auth.tsx` (+ test) |
| 4 | Câu 5b theo phiên; bỏ nhánh theo mã `NoActiveRole`; không hiện hai câu | H61, H63, E105 | `features/auth/components/login-notice.tsx` (+ test) |
| 5 | Khung trang dùng `isKeptToProfile`: dữ liệu nền tắt, menu trái rỗng, menu tài khoản bỏ mục thêm | H61, E106 | `features/auth/use-resigned-session.ts` (hàm `useFrameDataEnabled`), `features/access/hooks.ts` (+ `hooks.test.tsx`), `features/auth/components/user-menu.tsx` (+ test) |
| 6 | Test tích hợp qua router (MSW, dựng hai lần): nhóm test mới cho người không có vai trò, dùng lại cách đếm lời gọi và lời báo của nhóm người đã nghỉ việc; sửa ba dòng cuối của test E70 (người đó nay bị đưa về từ `/`) | H61 đến H65, H67, H68 (phần màn hình), E91 đến E106, R64 đến R68 | `finny_fe/src/router.test.tsx` |
| 7 | Test e2e giữ hành vi của máy chủ với phiên không có pháp nhân (xanh ngay, không sửa code máy chủ): route cần ô quyền, lời báo mở màn hình và báo cáo tháng, chuyển pháp nhân, các lời đọc không cần ô quyền, việc của chính mình, gỡ vai trò cuối rồi đăng nhập lại | R61 đến R63, E107, H66, H68 | `finny_be/test/no-role-session.e2e-spec.ts` (mới) |
| 8 | Chú thích của `ResignedScreenReport` (nay báo cho cả người không có pháp nhân); hai dòng quy tắc khung trang ở mục 4 | — | `features/access/components/resigned-screen-report.tsx` (chỉ chú thích), `docs/conventions.md` |
| 9 | Lint, prettier, type-check, `test:ci`, `i18n:check` của frontend; e2e của backend: tệp mới và `screen-access`, `access`, `login`, `resigned-access` | Case cũ chạy lại (bảng ở file TC) | — |

### Máy chủ: không sửa

- Route nghiệp vụ nào cũng cần ô quyền tại pháp nhân đang làm việc; phiên không có pháp nhân không có ô nào (`PermissionsService.findHeld` trả rỗng), `AccessGuard` từ chối và ghi Bị từ chối. Chuyển pháp nhân trả 409 vì không có vai trò ở pháp nhân nào. Lời báo mở màn hình đã trả 403 và ghi một dòng cho phiên này.
- Các route không cần ô quyền là việc của chính người đó (hồ sơ, mật khẩu, phiên của mình) hoặc chỉ trả thứ gắn với người đó (đề nghị chờ mình, yêu cầu mình đã gửi). 5b nói về màn hình được mở, không cấm các việc này như QT-43.4 e cấm người đã nghỉ việc, nên giữ nguyên. Vì vậy không thêm guard kiểu `ResignedGuard`. Việc 7 ghi lại hành vi này bằng test.
- Không có phiên "mở từ trước" ở trạng thái này: gán hoặc gỡ vai trò kết thúc mọi phiên của người đó (`role-assignments.service.ts`, `role-removals.service.ts`, QT-07 c), nên phiên không có pháp nhân chỉ sinh ra lúc đăng nhập (H68).

### Chỉ dựa vào phiên đang có; điểm sẽ hưởng khi cơ chế kiểm lại phiên merge (L-004)

TASK-1317 không đọc lại phiên, không thêm lời gọi `/auth/me`, không tự xử lý bfcache. Nhánh mới chỉ đọc `useSessionQuery()`. Khi cơ chế dùng chung của session TASK-1335, TASK-1338, TASK-1339 làm mới phiên ở mỗi lần đổi trang, Back, Forward, các điểm sau tự đúng mà không phải sửa phần này:

- Người không có vai trò đang mở Finny thì được gán vai trò (phiên bị kết thúc ở máy chủ): hiện nay tab chỉ biết khi một lời gọi trả 401 (lời đọc Hồ sơ của tôi, hoặc lời báo mở màn hình của trang cần ô quyền); bị đưa về từ Trang chủ hay từ địa chỉ không có thì chưa biết.
- Người vừa bị gỡ vai trò cuối cùng mà tab còn giữ phiên cũ: như trên, tới lời gọi kế tiếp mới về màn hình đăng nhập.
- Back sau khi đăng xuất và câu 6a ở màn hình đăng nhập (E104 chỉ kiểm dữ liệu không hiện lại).

Khi rebase lên cơ chế đó, nếu `require-auth.tsx` bị sửa: giữ thứ tự chưa đăng nhập, nghỉ việc, mật khẩu tạm, không có pháp nhân.

### Nếu sau này đổi quyết định ở câu 16

| Trả lời | Chỗ phải đổi |
| --- | --- |
| Người xác nhận hoặc người gửi không có vai trò vẫn mở được cả ba trang | Thêm ba địa chỉ vào danh sách của `isOpenWithoutCompany` (trang yêu cầu đổi mã so theo tiền tố); `UserMenu` và `useFrameDataEnabled` chỉ còn xét `hasResigned`; sửa H61, E92 |
| Chỉ mở Đề nghị chờ tôi duyệt | Thêm một địa chỉ; `UserMenu` và `useFrameDataEnabled` như dòng trên; sửa H61, E92 |

### Phối hợp với PR và task khác

- **PR #170 (TASK-1316, đang mở)** sửa `constants/home-tiles.ts`, `constants/system-tiles.ts`, `features/home/tiles.test.ts`, `pages/home-page.test.tsx` và tài liệu của US-12: không trùng tệp code nào, không trùng mã TC (tệp TC khác). Chỉ `docs/features/fin-01/index.md` cùng bị sửa, ở hai dòng khác nhau.
- **Session TASK-1335, TASK-1338, TASK-1339** có thể sửa `require-auth.tsx`, `router.tsx`, `app-layout.tsx`, `hooks.ts` của `auth` và thêm case vào tệp TC này. Phần này không sửa `router.tsx`, `app-layout.tsx`, `hooks.ts`; ở `require-auth.tsx` chỉ thêm một nhánh và một state. Mã TC để trống H57 đến H60, E83 đến E90, R56 đến R60 cho phần đó.
- **Việc đưa người có pháp nhân mà thiếu quyền về Trang chủ (làm sau)**: dùng lại được `NoPermissionDialog` và khóa `forbidden.close`; `ForbiddenState` và các trang đang dùng nó không sửa ở đây.
- **FIN-04**: khi có trang hoặc mục Liên kết tài khoản Lark, thêm địa chỉ vào `isOpenWithoutCompany` và mục vào menu tài khoản của người không có pháp nhân.

### Giới hạn đã biết

- Mở địa chỉ gốc của ứng dụng (`/`) khi còn phiên thì người này thấy hộp không có quyền, theo đúng chữ 5b (H64). Nếu BA muốn Trang chủ chỉ chuyển thầm về Hồ sơ của tôi thì chỉ đổi một điều kiện ở `RequireAuth` và sửa H64.
- Hộp nằm trong bộ nhớ của trang: chưa đóng mà tải lại thì hộp mất (E98).
- Khách gõ địa chỉ một trang cần ô quyền rồi mới đăng nhập: vào thẳng Hồ sơ của tôi, không có dòng Bị từ chối (E101), như E74 của TASK-1313.
- Lời báo của trang tổng quan mà nhiều phân hệ cùng mở được (`/system`, `/catalogs`) ghi phân hệ đầu tiên của mục menu, như TASK-1313.
- Trước TASK-1317, gõ thẳng một trang quản trị xét quyền bằng `usePermission` (Người dùng, Pháp nhân, Vai trò và quyền) không có dòng Bị từ chối; với người không có vai trò nay có một dòng. Người có pháp nhân mà thiếu quyền vẫn như cũ, thuộc phần làm sau.
- Giao diện mới chạy với máy chủ trước TASK-1313 (không gửi `hasResigned`): người đã nghỉ việc đi theo nhánh 5b sau trang mở đầu (E70). Máy chủ đó không còn chạy sau khi PR #168 lên.
- Tên `ResignedScreenReport` giữ nguyên để không sửa `router.tsx`; đổi tên là việc dọn dẹp, làm khi không còn session nào sửa tệp đó.

## TASK-1378: bỏ mốc 30 phút không thao tác (26/12/2026)

BA bỏ mốc này ở issue #126 (25/12/2026); đặc tả cập nhật ở lượt sau nên `rules.md` và `uc-4-01-dang-nhap-va-dang-xuat.md` (bản chép của đặc tả trong `docs/product`) chưa đổi; chỉ biểu đồ ở `sequences.md` do dev vẽ đã đổi theo. Loại nguyên nhân: tài liệu thay đổi.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hạn của phiên là 12 giờ kể từ khi đăng nhập, lúc mở phiên và ở mỗi yêu cầu; phiên mở từ bản trước còn hạn được kéo tới đủ 12 giờ ở yêu cầu kế tiếp | E108, E109; US-13 H13, H21, E61, E18 | `finny_be/src/modules/sessions/sessions.service.ts` |
| 2 | Hạn lưu 1 năm tính từ lúc đăng xuất, bị kết thúc hoặc hết 12 giờ, mốc nào tới trước; phiên đã hết 12 giờ rồi mới bị kết thúc vẫn tính từ mốc 12 giờ | test e2e theo ví dụ của BA | `sessions.service.ts`, `modules/scheduler/retention-job.service.ts` |
| 3 | Bỏ biến `SESSION_IDLE_MINUTES`; máy chủ còn đặt biến này thì backend bỏ qua | — | `config/env.schema.ts`, `.env.example`, `test/support/env.ts` |
| 4 | Dòng mô tả ở màn hình Phiên đăng nhập, tiếng Việt và tiếng Anh | US-13 H22 | `finny_fe/src/i18n/locales/{vi,en}/access-review.json` |

- Không đổi schema, không có migration. `lastActivityAt` vẫn được ghi, vì màn hình Phiên đăng nhập hiện cột này.
- Bản backend trước chạy lại (rollback) thì đọc cùng cột `expiresAt` và tự rút hạn về 30 phút ở yêu cầu kế tiếp.
- Chỉ trong lúc chuyển bản: phiên đã hết hạn theo mốc 30 phút của bản trước mà vai trò đổi khi chưa đủ 12 giờ từ lúc đăng nhập thì nhận câu đổi vai trò thay cho câu chung. Phiên không sống lại, và ca này tự hết sau 12 giờ.
- Người dùng không thao tác tới 12 giờ vẫn vào được phiên: BA đã cân nhắc điểm này ở issue #126.

## TASK-1373: gỡ QT-05b (cộng lần sai trong 1 giờ, chờ thêm 5 giây, email "nhiều lần nhập sai mật khẩu") (28/12/2026)

Căn cứ: bình luận cập nhật của BA ngày 2026-12-25 trên issue #99 và #101 của `finny-tai-lieu-ba`: Release 0 bỏ hẳn QT-05b, giữ QT-05 và QT-05a; bình luận thay mọi trả lời trước ở issue #99 đến #103. `docs/r0-fin-01.md` @22596f2 chưa phản ánh. Loại nguyên nhân: tài liệu thay đổi. Mô tả task ghi "đã làm ở PR #161" là nói PR đã thêm QT-05b (merge `8fe7086c`, TASK-1284); toàn bộ phần đó còn trong `develop`. Chỉ backend đổi. Không revert nguyên PR #161: xem mục "Phần của PR #161 phải giữ".

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test e2e mới cho hành vi sau khi gỡ, viết trước và phải đỏ: ví dụ của BA, 20 lần từ 5 địa chỉ IP, có và không có tài khoản giống nhau, hai ca đồng thời, QT-05 e, QT-05 h, tin cũ trong hàng chờ, khóa cũ trong Redis, máy chủ thư lỗi, giới hạn số yêu cầu, tài khoản Đã khóa. "Ngay" kiểm bằng cận trên 3 giây; file này không đặt biến chờ nào | H69 đến H71, E110 đến E119, R69, R70, R72 | `finny_be/test/login-without-hourly-count.e2e-spec.ts` mới |
| 2 | `AuthService.login`: gộp `check` trở lại `login` và ném lỗi trực tiếp như trước `8fe7086c`; bỏ `TLoginOutcome`, `wrongTry`, hai tham số `failureWindow`, `loginAlert` của constructor. Giữ mọi thay đổi sau PR #161 ở file này (`git diff 8fe7086c HEAD -- finny_be/src/modules/auth/auth.service.ts`). Unit test: bỏ khối QT-05b, thêm ca "không còn bộ hẹn giờ nào khi `login` trả về" | H69, H70, E110, E111, E112, R72 | `modules/auth/auth.service.ts` (+ spec) |
| 3 | Xóa hai service của QT-05b và chỗ đăng ký, export | H69 (Redis không có khóa mới) | xóa `modules/auth/login-failure-window.service.ts`, `login-alert.service.ts` và hai spec; `modules/auth/auth.module.ts` |
| 4 | Bảy chỗ của QT-05 h bỏ lời gọi `failureWindow.forget`, tham số constructor và import; `ILockOutcome` bỏ trường `email`, `removeTemporaryLock` trả lại `noticeIds`; sửa doc của `clear`, `removeLocks`. Ở `user-locks.service.ts` chỉ xóa đúng các dòng này (PR #176 đang sửa cùng file) | E116; bộ e2e `user-locks`, `users`, `user-edits`, `profile`, `setup` chạy lại | `modules/users/user-accounts.service.ts`, `user-edits.service.ts`, `user-locks.service.ts`, `modules/setup/initial-setup.service.ts`, `modules/auth/login-attempts.service.ts` |
| 5 | Hạn mức email khóa tạm chỉ tính loại khóa tạm: `hasRecent` nhận lại một loại; `TemporaryLockService` dùng lại hằng số riêng `NOTICE_INTERVAL_MS`; xóa `WRONG_PASSWORD_NOTICES`, `WRONG_PASSWORD_NOTICE_INTERVAL_MS` và import `ENotificationKind` ở `auth.rules.ts` | H71, E113, E114, E117; E06, E23 chạy lại | `modules/auth/temporary-lock.service.ts`, `auth.rules.ts`, `modules/notifications/notifications.service.ts` (+ spec) |
| 6 | Xóa loại thông báo `RepeatedWrongPasswords`, `IRepeatedWrongPasswordsNotice`, mẫu và schema của nó. Unit test: `composeStoredMail('REPEATED_WRONG_PASSWORDS', …)` ném lỗi "cannot be sent from what is stored" | E118 | `modules/notifications/notification-kinds.ts`, `notification-templates.ts` (+ spec) |
| 7 | Bỏ ba biến `LOGIN_ALERT_*`. Unit test: cấu hình còn đặt ba biến (kể cả `LOGIN_ALERT_DELAY_MS=0` và giá trị không phải số) vẫn hợp lệ và kết quả không có ba khóa đó | E120 | `config/env.schema.ts` (+ spec), `.env.example`, `test/support/env.ts` |
| 8 | Bộ test: xóa `login-alert.e2e-spec.ts`; `setUpGroup` bỏ bước `forget`. Giữ `ITestApp.redis` (`session-check.e2e-spec.ts` dòng 431 và E119 dùng) | Case cũ chạy lại (bảng ở file TC) | xóa `finny_be/test/login-alert.e2e-spec.ts`; `test/support/actors.ts` |
| 9 | Tài liệu: README backend bỏ mục "Một email bị sai nhiều lần trong 1 giờ", sửa dòng yêu cầu Redis và dòng hạn mức ("tính chung với tin ở mục dưới") | — | `finny_be/README.md` |
| 10 | Chạy cả bộ e2e của backend (sửa auth và users); kiểm tay H72 trên Chrome, R71 và E121 trên stack dev | H72, R71, E121 | — |

`docs/product` (`rules.md`, `uc-4-01-dang-nhap-va-dang-xuat.md`, `sequences.md`, `README.md`) đã sửa ở bước /spec ngày 2026-12-28; `/work` không sửa lại.

### Phần của PR #161 phải giữ, và phần có từ trước PR #161

Đọc từ `git diff 8fe7086c^1 8fe7086c`:

| Thứ | Có từ | Xử lý |
| --- | --- | --- |
| Hạn mức một email khóa tạm mỗi giờ (QT-05 b) | Trước PR #161: `temporary-lock.service.ts` đã có `NOTICE_INTERVAL_MS` và `hasRecent(tx, ENotificationKind.TemporaryLock, …)`; PR #161 chỉ nới thành danh sách hai loại | Giữ quy tắc, thu về một loại (việc 5) |
| Xếp email khóa tạm an toàn khi gửi cùng lúc | Trước PR #161: `TemporaryLockService.start` chạy `lock` trong `prisma.serializable`, PR #161 không đổi | Giữ nguyên; E113, E114 kiểm |
| Đếm theo cặp email và IP, khóa 15 phút, `begin` giữ chỗ trước khi kiểm mật khẩu | Trước PR #161 (`LoginAttemptsService`, bảng `login_failure_counters`); PR #161 chỉ sửa hai đoạn doc | Giữ code, sửa lại doc (việc 4) |
| Thời gian như nhau cho email không có tài khoản (một lần argon2 với hash giả) | Trước PR #161 (`dummyHash` trong `AuthService`) | Giữ nguyên; khi gộp `check` vào `login` giữ thứ tự: `begin`, tìm tài khoản, khóa tạm, argon2, trạng thái tài khoản |
| `ITestApp.redis` ở `test/support/app.ts` | PR #161 | Giữ: `session-check.e2e-spec.ts` (thêm sau) đang dùng |
| Ghi chú "nobody is told on the strength of it" ở nhánh `openSession` trả `null` | PR #161 | Trả về câu chú thích trước đó; nhánh vẫn ghi lượt `WRONG_PASSWORD` và trả câu 3a |
| Lời gọi Redis có thời gian chờ 1 giây | PR #161, chỉ trong `LoginFailureWindowService` | Mất cùng service. Client Redis dùng chung vẫn chưa có thời gian chờ từng lệnh (tình trạng có từ trước, đã ghi ở mục 5 của TASK-1284) |

### Quyết định kỹ thuật

- **Không migration, không đổi schema.** PR #161 không có migration nào. Cột `notification_outbox.kind` là `String` (`schema.prisma` dòng 728), không phải enum của Postgres; số lần sai trong 1 giờ chỉ nằm ở Redis. Không có bảng, cột hay giá trị enum nào chỉ phục vụ bộ đếm 1 giờ, nên không có gì để đề nghị xóa.
- **Tin `REPEATED_WRONG_PASSWORDS` còn trong hàng chờ.** Hệ thống không có tiến trình quét hàng chờ (doc của `NotificationsService`: "There is no background worker"); tin chỉ được gửi bởi tiến trình đã xếp nó, qua bộ hẹn giờ trong bộ nhớ. Tin chưa gửi lúc deploy vì vậy nằm yên ở trạng thái chờ hoặc gửi lỗi, như mọi loại tin khi tiến trình dừng. Nếu có ai gọi gửi lại, `composeStoredMail` ném lỗi cho loại không biết, `sendStored` bắt lỗi và trả `canRetry: false`: tin sang gửi lỗi kèm lý do, không hẹn lại, không ném ra ngoài (E118). Không màn hình nào đọc `notification_outbox` (chỉ `notifications.service.ts` dùng bảng này; frontend không có chuỗi loại thông báo). Không giữ lại mẫu email để gửi nốt tin cũ: BA đã bỏ email này.
- **Tin cũ không tính vào hạn mức email khóa tạm.** Trong 1 giờ đầu sau deploy, người vừa nhận email "nhiều lần nhập sai" của bản trước mà bị khóa tạm thì nhận thêm email khóa tạm. Đúng QT-05 b (hạn mức là của email khóa tạm) và tự hết sau 1 giờ; không giữ hằng số loại cũ chỉ để phục vụ 1 giờ đó.
- **Khóa cũ trong Redis tự hết hạn.** Script ghi của bản trước đặt `PEXPIRE` bằng cửa sổ (60 phút) ở mỗi lần ghi (`RECORD_SCRIPT`; case E53 cũ đã kiểm). Sau deploy không ai đọc hay ghi các khóa `login-failures:*`; chậm nhất 1 giờ sau lần sai cuối của bản trước thì hết. Không viết lệnh dọn.
- **Biến môi trường cũ.** `envShape` là `z.object` không `strict`, khóa lạ bị bỏ khi đọc, nên môi trường còn đặt `LOGIN_ALERT_*` vẫn khởi động được (cùng cách với `SESSION_IDLE_MINUTES` ở TASK-1378). Các tệp compose, `infra/` và workflow không truyền ba biến này cho container backend (không tệp nào nhắc tới `LOGIN_ALERT`), nên dev và production đang chạy bằng giá trị mặc định; không có gì phải gỡ ở hạ tầng hay GitHub Environment.
- **Bản backend trước chạy lại được.** Rollback: bản trước đọc cùng schema, tự ghi lại kho đếm trong Redis và dùng mặc định của ba biến (E121).
- **Frontend không đổi.** PR #161 không sửa `finny_fe`. `BACKEND_TIMEOUT_MS` (15 giây) và `REQUEST_TIMEOUT_MS` (20 giây) là giới hạn chung, không đặt riêng cho bước chờ; không có chữ hay trạng thái màn hình nào dành cho bước chờ.
- **Test e2e ở file riêng**, không thêm vào `login.e2e-spec.ts` (791 dòng). "Ngay" kiểm bằng cận trên 3 giây thay cho việc theo dõi `holdBack` (hàm này bị xóa): nếu bước chờ còn sót với mặc định 5000 ms thì test đỏ.
- **Lệch biểu đồ:** không. Biểu đồ 1 của `sequences.md` đã bỏ nhánh 3f; thứ tự kiểm của bước 3 không đổi.

### Phối hợp với PR và task khác

- PR #176, #177, #189 đang mở cũng sửa `docs/features/fin-01/index.md`: nhánh này chỉ sửa dòng US-02. PR #176 có thể sửa `user-locks.service.ts`: việc 4 chỉ xóa các dòng `failureWindow`, trường `email` của `ILockOutcome` và ba chỗ tách `email`; xung đột thì rebase theo `rules/shared/git-workflow.md`.
- `.claude/rules/security-backend.md` còn dòng "Wrong passwords at login are also counted per email over every IP in Redis…". Tệp không nằm trong git của repo; chủ dự án bỏ dòng đó ở bộ quy tắc chung.
- QC kiểm ở TASK-1375: H69, H72 (ví dụ của BA) và H71 (khóa tạm 15 phút giữ nguyên).
- Câu 17 của story (mục c của QT-05b ở bản chép v2.5) không chặn: code không chạm trạng thái Tạm khóa.
