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
