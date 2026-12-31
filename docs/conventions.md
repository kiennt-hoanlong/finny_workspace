# Quy ước code Finny

Tài liệu này ghi các quy ước áp dụng cho cả repo: đặt tên, hợp đồng API, luồng xử lý ở backend và frontend. Mục nào có ghi **(lint)** thì ESLint đã kiểm, vi phạm sẽ làm `pnpm lint` và CI đỏ. Mục ghi **(test)** do một test kiểm. Các mục còn lại do người review kiểm.

Cách chạy và cấu trúc thư mục của từng app nằm trong README của app đó: [backend](../finny_be/README.md), [frontend](../finny_fe/README.md), [gói dùng chung](../packages/shared/README.md). Deploy, sao lưu và quy tắc cho migration: [operations.md](operations.md).

## 1. Quy ước chung

| Việc | Quy ước |
| --- | --- |
| Tên kiểu | `interface` bắt đầu bằng `I`, `type` bằng `T`, enum bằng `E` **(lint)** |
| Tên file | kebab-case, kèm vai trò khi có: `users.service.ts`, `login.dto.ts`, `partner-table.tsx` |
| Enum | object `as const` đặt trong `@finny/shared`, không dùng `enum` của TypeScript |
| Kiểu và hằng số hai bên cùng dùng | đặt trong [`packages/shared`](../packages/shared). Thứ chỉ một bên dùng thì để ở bên đó |
| `any`, `console`, `@ts-ignore` | không dùng **(lint)** |
| Comment và commit | tiếng Anh. Commit theo Conventional Commits, commitlint kiểm |
| README, mô tả PR | tiếng Việt |

Backend không import từ `@prisma/client` các enum đã có bản trong `@finny/shared` (`Role`, `CompanyStatus`, `DepartmentStatus`, các enum `Partner*`) **(lint)**. Dùng `EUserRole`, `ECompanyStatus`, `EDepartmentStatus`, `EPartnerKind`... của `@finny/shared`: kiểu của chúng khớp với enum Prisma sinh ra, nên hai bên lệch nhau thì `pnpm type-check` báo.

## 2. Hợp đồng API

Mọi response đi qua một trong hai hình dạng, khai ở `packages/shared/src/api-response.ts`.

| Trường hợp | Hình dạng | Ai tạo |
| --- | --- | --- |
| Thành công | `{ success: true, data, meta? }` | `ResponseInterceptor`. Controller chỉ trả dữ liệu |
| Lỗi | `{ success: false, statusCode, code, message, errors?, fieldErrors?, mentions?, details?, retryAfterSeconds?, path, timestamp, requestId }` | `AllExceptionsFilter` ở backend, `respondWithError` ở server của frontend |

- **`code`** (`EApiErrorCode`, khai ở `packages/shared/src/api-error.ts`) là thứ để code rẽ nhánh. Không rẽ nhánh theo `message`, và hạn chế rẽ theo `statusCode`: nhiều quy tắc dùng chung một status.
- **`message`** là tiếng Anh, dành cho log và lập trình viên. Frontend không hiện nó cho người dùng mà đổi `code` sang khoá i18n.
- **`errors`** chỉ có khi `code` là `VALIDATION_FAILED`: dữ liệu sai kiểu, quá độ dài, có trường lạ (`ValidationPipe`). Mỗi phần tử là một câu tiếng Anh, không để rẽ nhánh.
- **`fieldErrors`** chỉ có khi `code` là `FIELDS_REJECTED` (400): một biểu mẫu vi phạm quy tắc nghiệp vụ, mọi trường sai được báo cùng lúc. Mỗi phần tử là `{ field, code, mentions }`: `field` là khoá trong body, `code` là mã của quy tắc (`FIELD_REQUIRED`, `COMPANY_CODE_TAKEN`...), `mentions` là những gì câu báo nhắc tới (có thể rỗng). Backend tạo bằng `fieldsRejected([...])` trong `common/exceptions/fields-rejected.ts`; frontend gắn từng câu vào đúng ô.
- **`mentions`** ở cấp ngoài cùng: những gì câu báo của một lời từ chối nhắc tới (tên, mã), theo thứ tự hiện. Chỉ có ở các mã mà comment trong `api-error.ts` ghi rõ. Backend truyền qua tham số cuối của `AppException`: `new AppException(status, code, message, { mentions })`.
- **`details`**: mọi điều sai của một yêu cầu, báo cùng lúc, khi danh sách không gắn được vào từng ô như `fieldErrors` (dòng của bút toán, dòng của tệp nhập). Chỉ có ở các mã mà comment trong `api-error.ts` ghi rõ. Mỗi phần tử có `code` riêng của lời từ chối đó (không thuộc `EApiErrorCode`) cùng những gì câu báo cần; kiểu khai trong `@finny/shared`, ví dụ `IJournalIssue`. Backend truyền qua tham số cuối của `AppException`: `{ details }`. Frontend đọc `error.details` bằng schema zod của feature biết mã đó, rồi đổi từng `code` sang khoá i18n.
- **Thêm một lỗi nghiệp vụ mới:** thêm mã vào `EApiErrorCode`, ném `AppException` với mã đó ở backend, rồi thêm câu thông báo ở frontend.
- **`requestId`:** server của frontend sinh một id cho mỗi request, gửi sang backend qua header `x-request-id` (`REQUEST_ID_HEADER` trong `@finny/shared`) và trả về trình duyệt cùng header đó. Backend ghi log và trả lỗi theo đúng id này, nên một id tìm được log ở cả hai server. Trang lỗi của frontend hiện id này để người dùng gửi kèm khi báo lỗi.

## 3. Backend (`finny_be`)

### Luồng xử lý

```
Controller → Service → PrismaService
```

Không có tầng repository: Prisma đã là lớp truy cập dữ liệu. Chỉ tách thêm khi một truy vấn phức tạp được dùng ở từ hai service trở lên.

| Tầng | Làm gì | Không làm gì |
| --- | --- | --- |
| Controller | nhận DTO, gọi một hàm của service, khai phân quyền và Swagger | không chứa logic nghiệp vụ, không gọi Prisma |
| Service | logic nghiệp vụ và truy vấn Prisma | không đọc `Request`, không trả nguyên model của Prisma |
| DTO | kiểm và chuẩn hoá dữ liệu vào | không chứa logic |

### Quy tắc

- **Chỉ trả cột đã chọn.** Service trả một "view" với `select` liệt kê từng cột, ví dụ `USER_VIEW_SELECT` trong `modules/users/user.view.ts`. Cột mới thêm vào bảng sẽ không tự lộ ra API.
- **Dữ liệu bí mật có một cửa.** `passwordHash` chỉ được đọc qua `UserCredentialsService`, bảng `sessions` chỉ được đọc và ghi qua `SessionsService`. Module khác cần dữ liệu của `users` thì gọi service mà `UsersModule` export, không tự truy vấn bảng `user`.
- **Lỗi.** Quy tắc nghiệp vụ ném `AppException(status, code, message)`. Lỗi HTTP thông thường (không tìm thấy, thiếu quyền) ném exception có sẵn của Nest; filter tự gán `code` theo status.
- **Email** khai bằng `@EmailField()` trong DTO. Decorator này chuẩn hoá (bỏ khoảng trắng, chữ thường) ngay ở biên, nên service không chuẩn hoá lại.
- **Mỗi DTO một file** trong `dto/`. DTO trả về (`*-response.dto.ts`) chỉ để khai Swagger.
- **Swagger.** Route nào trả body cũng có `@ApiEnvelope(Model)` (thêm `{ paginated: true }` cho danh sách) và `@ApiErrors(...)` cho các status lỗi nó có thể trả.
- **Phân quyền.** Mặc định mọi route cần JWT. `@Public()` mở route. `@RequirePermission(module, action)` giới hạn theo một ô của ma trận quyền, tính từ vai trò của người gọi tại pháp nhân đang làm việc; request ghi phải gửi kèm pháp nhân đó trong header `x-company-id`. Hai quy tắc theo người dùng decorator riêng: `@RequireGroupAdministrator(action)` cho việc sửa dữ liệu dùng chung cả nhóm (QT-32: ô Xem FIN-01 tại pháp nhân đang làm việc, vai trò Quản trị tại pháp nhân gốc và ô `action` của FIN-01 qua vai trò giữ ở đó), `@RequireHrWrite(action)` cho việc ghi ở hàng FIN-01-HR (QT-31.6: ô của hàng đó và không giữ vai trò Quản trị ở pháp nhân nào). Bị từ chối thì `AccessGuard` ghi dòng nhật ký Bị từ chối. Việc nhạy cảm gắn thêm `@ConfirmPassword()`.
- **Người đã nghỉ việc** mà tài khoản còn mở (FIN-01 QT-43.4 e) chỉ gọi được route có `@AllowResigned()` ở chính hàm xử lý: `GET /auth/me`, `GET /me/profile`, `POST /auth/logout`, và `POST /access/screen-checks` vốn luôn từ chối người này. `ResignedGuard` chặn mọi route còn lại với mã `RESIGNED_PROFILE_ONLY`, nên route mới không phải làm gì; đừng gắn thêm nếu BA chưa đồng ý **(test)**. Route cần ô quyền mà service tự xét thì khai ô bằng `@PermissionReadByService()`, để lần từ chối được ghi nhật ký. Trong code, đọc `user.hasResigned` của người gọi, không tự truy vấn lại hồ sơ.
- **Biến môi trường** khai trong `config/env.schema.ts` và `.env.example`, đọc qua `ConfigService<TEnv, true>`. Không đọc `process.env` trong code nghiệp vụ.
- **Ranh giới thư mục (lint).** `common/`, `config/`, `database/`, `redis/`, `mail/`, `lark/` không import từ `modules/`. File test được miễn.
- **Thứ tự import (lint).** Thư viện của Node, rồi package ngoài, rồi file trong repo từ xa đến gần (`../..` trước `./`), mỗi nhóm xếp theo bảng chữ cái.

### Ghi dữ liệu khi nhiều request đến cùng lúc

"Đọc, kiểm tra, rồi ghi" bằng ba câu lệnh rời nhau là sai: hai request cùng đọc trước khi request kia ghi thì cả hai cùng qua bước kiểm tra. Chọn một trong các cách sau, theo thứ tự ưu tiên:

| Tình huống | Cách làm | Ví dụ trong repo |
| --- | --- | --- |
| Không được trùng | để unique index quyết định, bắt lỗi bằng `isUniqueViolation` | email của user |
| Đổi trạng thái, hoặc thứ chỉ dùng được một lần | một câu `updateMany` có điều kiện ở `where`, rồi xem `count` | `SessionsService.rotate` |
| Bộ đếm, giới hạn số lần | tăng trước rồi mới xét kết quả, trong một câu lệnh (`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`, hoặc `INCR` của Redis), không đọc rồi ghi | `LoginAttemptsService.begin` |
| Quy tắc phụ thuộc nhiều dòng | `prisma.serializable(async (tx) => { ... })` | "admin cuối cùng" trong `UsersService` |
| Ghi vào sổ kế toán của một công ty (ghi sổ, sửa thẳng, hủy, ghi đảo, tính lại số dư) | `LedgerWriteService.run(companyId, { audit }, async (tx) => { ... })`: mỗi công ty mỗi lúc một lượt ghi | `modules/journal/ledger-write.service.ts` |

Với `prisma.serializable`:

- Trong callback chỉ dùng `tx`, không dùng `this.prisma`: truy vấn đi ngoài transaction sẽ không được bảo vệ.
- Callback có thể chạy lại vài lần khi database báo xung đột, nên nó chỉ đọc và ghi database. Gửi mail, ghi Redis, hash mật khẩu đặt ngoài callback.
- Hai việc phải cùng thành công hoặc cùng thất bại thì đặt chung một transaction. Service khác nhận `tx` qua tham số, như `SessionsService.endAllOf(userId, tx)`.

Với `LedgerWriteService.run`:

- Hai quy tắc đầu của `prisma.serializable` vẫn áp dụng: chỉ dùng `tx`, callback có thể chạy lại. Callback trả `{ result, auditEntries, noticeIds }`; hàm tự ghi nhật ký ở cuối transaction và gửi thông báo sau khi commit.
- Thứ tự khóa cố định cho mọi phân hệ: sổ của công ty → bút toán (theo id) → kỳ (theo ngày) → tài khoản, nguồn tiền, quy tắc đánh số (theo id) → dãy số → dòng đếm của nhật ký.
- Khóa dòng tường minh (`FOR UPDATE`, `FOR SHARE`) trên dữ liệu của sổ chỉ viết trong service này và trong `LedgerCatalogService` (kỳ, tài khoản, nguồn tiền). Mọi kiểm tra trạng thái (kỳ đang mở, tài khoản còn dùng) đọc trên chính dòng vừa khóa.
- FIN-13 đọc danh mục của phân hệ khác (kỳ, tài khoản, đối tác, nhân viên, hạng mục, dự án, nguồn tiền, loại chứng từ) qua `LedgerCatalogService`, không tự viết câu truy vấn vào các bảng đó ở service ghi sổ.
- Chờ khóa quá 5 giây, khóa chéo quá 3 lần, hoặc chạy quá giờ: trả `409 LEDGER_BUSY`, không lưu gì. Trùng unique index làm hỏng cả transaction nên bắt ở ngoài `run`.

**Lệnh ghi có thể đến hai lần** (bấm đúp, hoặc phía gọi gửi lại sau khi hết thời gian chờ). Repo chưa có cơ chế idempotency chung. Endpoint nào mà chạy hai lần gây hậu quả (tạo đơn, trừ tiền) thì nhận một khoá do phía gọi sinh (header `Idempotency-Key`), lưu khoá đó vào cột có unique index, và lần thứ hai trả lại kết quả của lần đầu.

### Phiên đăng nhập

- Mỗi lần đăng nhập tạo một dòng trong `sessions`. Phiên còn hiệu lực khi dòng đó còn. Access token và refresh token đều mang id của phiên (`sid`).
- Mỗi request có JWT đều tra phiên trong database (`JwtStrategy`). Vì vậy xoá dòng là thu hồi ngay, và `request.user.role` luôn là quyền hiện tại. Không đọc quyền từ token.
- Muốn đăng xuất một user ở mọi nơi (đổi mật khẩu, đổi quyền, khoá tài khoản): gọi `SessionsService.endAllOf` trong cùng transaction với thay đổi đó.
- Refresh token dùng một lần. Gửi lại token cũ được coi là token đã lộ và kết thúc phiên đó.
- `GET /auth/session` trả 204 khi phiên còn hiệu lực. Giao diện gọi route này ở mỗi lần chuyển trang nên nó có giới hạn riêng (`SESSION_CHECK_THROTTLE_LIMIT`) và được tính là thao tác như mọi request. Đừng thêm việc vào route này và đừng gọi nó theo đồng hồ: lời gọi không do người dùng làm sai "Lần thao tác gần nhất" ở màn hình Phiên đăng nhập và tốn giới hạn số yêu cầu.
- Đổi ma trận quyền không kết thúc phiên nào, và có hiệu lực từ thao tác kế tiếp (FIN-01 QT-33 d). Sau mỗi lần kiểm phiên còn hiệu lực, giao diện đọc `GET /auth/access` (route riêng, cùng mức giới hạn) để menu, trang và nút theo quyền mới. Đọc không được thì giữ quyền đang có; máy chủ vẫn kiểm ở mỗi request.
- Lý do phiên kết thúc không ra khỏi backend, trừ một: vai trò vừa đổi (`SESSION_ENDED_BY_ROLE_CHANGE`), chỉ trả cho token đúng chữ ký của phiên đó và khi phiên còn sống lúc bị kết thúc (`SessionsService.wasEndedByRoleChange`). Mọi lý do khác giữ 401 chung **(test)**.

### Nhật ký truy cập

- Mọi thay đổi dữ liệu ghi một dòng nhật ký cho mỗi bản ghi bị tác động, bằng `AuditLogService.record(tx, context, entries)` **trong chính transaction của thay đổi đó**. Hàm bắt buộc nhận `tx`, nên thay đổi và dòng nhật ký cùng được lưu hoặc cùng không.
- `context` lấy ở controller bằng `@AuditContext()` rồi truyền xuống service; việc chạy không có request dùng `composeSystemAuditContext(source)`.
- `before`, `after` là bản ghi theo tên trường kỹ thuật. Service tự bỏ mật khẩu, token và tự mã hóa dữ liệu cá nhân; nơi gọi không che, không lọc. Dữ liệu cá nhân truyền vào là **giá trị gốc**, không phải bản đã mã hóa đọc từ database (nếu không sẽ bị mã hóa hai lần). Trường bí mật mới thì thêm tên vào `SECRET_FIELDS` trong `audit-log.rules.ts`.
- Gọi `record` **sau** các lệnh ghi dữ liệu của transaction, là lệnh cuối: nó giữ khóa dòng đếm của nhật ký tới khi transaction kết thúc, ghi tiếp bảng khác sau đó có thể gây deadlock với transaction khác.
- Thao tác bị từ chối vì thiếu quyền, khóa cứng, người cuối cùng, cặp vai trò cấm hoặc Được kiêm nhiệm: gọi `recordRejection` trước khi ném lỗi, **ngoài mọi transaction** (nó tự mở transaction riêng; gọi trong transaction đang ghi nhật ký sẽ tự chờ chính mình, gọi trong `prisma.serializable` có thể ghi nhiều dòng).
- Bảng `audit_logs` chỉ ghi thêm (trigger của database từ chối `UPDATE`, `DELETE`, `TRUNCATE`) và chỉ `AuditLogService` ghi vào. Thao tác hoặc loại đối tượng mới thêm vào `packages/shared/src/audit-log.ts`.
- Dữ liệu cá nhân lưu ở bảng nào cũng mã hóa bằng `PiiCipherService`; danh sách trường ở `PERSONAL_DATA_FIELDS`.

### Gọi ra ngoài

- Mọi lời gọi ra ngoài process (SMTP, HTTP tới dịch vụ khác) phải có thời gian chờ. Thư viện thường không đặt sẵn, như nodemailer.
- Hết thời gian chờ không có nghĩa là bên kia chưa làm. Không tự gửi lại một lệnh ghi, trừ khi lệnh đó có khoá idempotency.

- Mỗi dịch vụ ngoài có một service riêng trong thư mục của nó, như `mail/MailService`. Module nghiệp vụ gọi service đó và không import SDK của dịch vụ. Nhờ vậy test thay được cả dịch vụ bằng `overrideProvider` (test e2e đang thay `MailService` và `LarkService`), và đổi nhà cung cấp chỉ sửa một chỗ. Chỉ tách interface khi có bản cài thứ hai thật sự, ví dụ lưu file trên đĩa và trên cloud.

- **Thông báo không gọi thẳng dịch vụ nào.** Module nghiệp vụ chỉ gọi `NotificationsService.record` rồi `dispatch`. Loại tin nào đi kênh nào (một hoặc nhiều kênh), thuộc nhóm thông báo nào, chỉ khai ở `channels/notice-routing.ts`. Có hai kiểu kênh trong `modules/notifications/channels`: kênh gửi ngay cài `NoticeChannel` (email), kênh đi qua hàng chờ cài `QueuedNoticeChannel` (Lark). Hàng chờ (`modules/notifications/queue`) quyết định khi nào gửi, gửi lại hay bỏ; kênh chỉ tra nơi nhận ở dịch vụ của mình và trả về một trong năm kết quả: đã nhận, lỗi riêng của tin, lỗi chung, không kết nối được, không có trả lời. Thêm một dịch vụ nhận mới gồm: một thư mục dịch vụ ở `src/` (như `mail/`, `lark/`), một tệp `*-notice.channel.ts`, một tham số ở `NoticeChannels`, và biến môi trường của dịch vụ đó.
- **Tin đi Lark mang sự kiện của nó.** Khi ghi, module truyền `event` cho `record`: mã sự kiện (cùng mã, cùng người nhận, cùng pháp nhân, cùng nhóm thì chỉ ra một tin), pháp nhân, vai trò gửi theo, bản ghi liên quan. Bản ghi mở ra thế nào do module sở hữu đăng ký ở `NoticeTargetsService`; đường dẫn trong tin chỉ mang mã thông báo.
- **Việc chạy nền không đặt trong module mà lệnh dòng lệnh nạp.** Phần khởi động hàng chờ nằm ở `NoticeWorkerModule`, chỉ `AppModule` import **(test)**.

### Khi một module lớn lên

Mặc định mỗi module có một controller và một service. Tách khi gặp một trong các dấu hiệu sau, không tách sẵn:

| Dấu hiệu | Tách thế nào | Ví dụ trong repo |
| --- | --- | --- |
| Một nhóm hàm có dependency và dữ liệu riêng, phần còn lại của service không dùng tới | service riêng theo việc nó làm, cùng module | `LoginAttemptsService` và `WorkingCompanyService` tách khỏi `AuthService` |
| Một bảng chỉ được phép đọc ghi qua một cửa | service riêng giữ bảng đó; module riêng nếu nhiều module khác cần | `UserCredentialsService`, `SessionsModule` |
| Controller phục vụ hai nhóm người dùng với quyền khác nhau (khách hàng và admin) | hai controller: `x.controller.ts` và `admin-x.controller.ts`, `@RequirePermission` đặt ở từng route như `UsersController` | chưa có |
| Phép tính nghiệp vụ không đọc ghi gì (tính phí, kiểm điều kiện, chuyển trạng thái) | hàm thuần trong `x.rules.ts`, có test riêng không cần mock | chưa có |
| Service vượt khoảng 300 dòng | tìm một trong các dấu hiệu trên; nếu không có thì tách theo use case (`create-order.service.ts`) | chưa có |

- Module khác chỉ dùng service mà module này export. Không import file bên trong module khác, không tự truy vấn bảng của module khác.
- Hai module cần gọi lẫn nhau là dấu hiệu ranh giới sai: gom phần chung thành module thứ ba (như `SessionsModule` cho `AuthModule` và `UsersModule`), không dùng `forwardRef`.

### Test

| Loại | Đặt ở đâu | Dùng cho |
| --- | --- | --- |
| Unit | cạnh file được test, `*.spec.ts`. Chạy bằng `pnpm test` | logic của một service, với Prisma giả |
| E2E | `finny_be/test/*.e2e-spec.ts`. Chạy bằng `pnpm test:e2e` | hành vi qua HTTP trên Postgres và Redis thật: phân quyền, phiên, transaction, request đồng thời |

- Quy tắc nào dựa vào database hoặc Redis để đúng (unique, transaction, `updateMany` có điều kiện, bộ đếm) thì phải có test e2e. Bản giả không tái hiện được xung đột giữa hai request.
- Test e2e dựng `AppModule` thật, chỉ thay `MailService` và `LarkService` (bản giả ở `test/support/fake-lark.ts`). Mỗi test tự tạo dữ liệu với email riêng (`uniqueEmail`), không dựa vào thứ tự chạy và không xoá Redis.
- Response trong test e2e được đọc qua schema zod trong `test/support/schemas.ts`, nên response lệch hợp đồng làm test đỏ.

### Thêm một endpoint

1. Thêm kiểu hai bên cùng dùng (nếu có) vào `packages/shared`, rồi chạy `pnpm --filter @finny/shared build`.
2. Viết DTO vào và DTO trả về trong `modules/<tên>/dto/`.
3. Viết hàm ở service, trả view có `select`. Lỗi nghiệp vụ dùng `AppException`.
4. Thêm route ở controller với `@ApiEnvelope`, `@ApiErrors` và phân quyền.
5. Viết test cho service. Thêm test e2e nếu endpoint có quy tắc phân quyền hoặc quy tắc ghi đồng thời.

## 4. Frontend (`finny_fe`)

### Luồng gọi API

```
page / component → hooks.ts → queries.ts → api.ts → apiClient (lib) → /api/* (server/) → backend
```

Component và hook không gọi `fetch` hay `apiClient` trực tiếp. Chỉ `api.ts` của feature được import `apiClient` và `bffClient`, và chỉ `src/lib` được gọi `fetch` **(lint)**. Nhờ vậy path của backend chỉ nằm trong `api.ts`. Path mà `server/` cũng dùng thì khai ở `lib/endpoints.ts`.

Mọi lời gọi qua `apiClient`, `apiFileClient`, `apiNamedFileClient` và `bffClient` tự mang id của người mà tab đang mở (header `x-session-user`, `SESSION_USER_HEADER`). Các tab dùng chung cookie, nên khi người khác đã đăng nhập ở tab khác thì `server/` từ chối bằng 409 `SESSION_USER_CHANGED` và `RequireAuth` che cả khung **(test)**. Feature không gắn header này và không xử lý mã này. Liên kết `<a href>` tới `/api/backend/` không mang được header nên không được bảo vệ: chỉ dùng cho lời đọc.

### Các tầng và chiều import (lint)

```
pages, router  →  features  →  components  →  lib, i18n, constants
```

Import chỉ được trỏ từ trái sang phải. Ngoài ra:

- Dùng một feature qua cửa của nó: `@/features/auth`, không phải `@/features/auth/hooks`. Bên trong feature thì import bằng đường dẫn tương đối.
- Feature không import `components/`. Khi feature cần hiện một thành phần chung, nơi dùng truyền vào qua props, như `loading` và `renderError` của `PartnerList`.
- `mindra-ui` chỉ được import qua `@mindra-ui`.
- `server/` chỉ được lấy từ `src/` hai thứ: `@/lib/<file>` và `@/features/<tên>/schemas`. Lấy thứ khác sẽ kéo code của trình duyệt vào bản build Node.

### Một feature gồm những file nào

| File | Nội dung |
| --- | --- |
| `types.ts` | kiểu riêng của feature (kiểu chung với backend lấy từ `@finny/shared`) |
| `schemas.ts` | schema zod cho form và cho response |
| `api.ts` | mỗi endpoint một hàm, gọi `apiClient` hoặc `bffClient` |
| `queries.ts` | query key và `queryOptions` |
| `hooks.ts` | hook cho component dùng |
| `store.ts`, `search-params.ts` | state giao diện (Zustand) và state trên URL (nuqs) |
| `components/` | component của feature |
| `index.ts` | cửa của feature |

### Quy tắc

- **Response nào cũng được kiểm bằng schema.** `apiClient(path, schema)` trả dữ liệu đã qua schema. Response sai hình dạng ném `ApiContractError`. Schema viết kèm `satisfies z.ZodType<Kiểu>` để luôn khớp với kiểu trong `@finny/shared`.
- **Lỗi.** Rẽ nhánh bằng `hasErrorCode(error, EApiErrorCode.X)`, rồi đổi sang khoá i18n. Không hiện `error.message`. Feature chỉ viết câu cho mã lỗi nghiệp vụ của mình. Các lỗi còn lại (hết thời gian chờ, mất mạng, rate limit, không có quyền, hệ thống gián đoạn) lấy khoá từ `getErrorTextKey(error)`, câu nằm ở `common:error.*`. Lỗi làm hỏng cả trang thì để nó rơi vào `RouteError`.
- **Không nuốt lỗi.** `catch` rỗng bị chặn **(lint)**, và `catch` chỉ để ghi log cũng không được. Lỗi của query và mutation đọc từ `error` của hook rồi hiện cho người dùng. Chỗ nào cố ý bỏ qua lỗi thì comment nói rõ vì sao, như `getSessionUser`.
- **Không dùng `alert`, `confirm`, `prompt` của trình duyệt (lint).** Hỏi lại người dùng bằng `Dialog` của mindra-ui. Báo lỗi bằng `FieldError`, `Callout` hoặc `ErrorState`.
- **Chữ hiện cho người dùng** nằm trong `src/i18n/locales/<locale>/<namespace>.json`, đủ ở mọi locale. `pnpm i18n:check` kiểm việc này. Không viết chữ thẳng vào code **(lint)**: ESLint chặn chữ trong JSX, chữ trong các thuộc tính người dùng đọc được (`placeholder`, `title`, `alt`, `label`, `aria-label`) và mọi chuỗi có dấu tiếng Việt.
- **Tên vai trò từ API** hiện qua `useRoleNames()` (hoặc `formatRoleName`, `formatRoleText`) của `src/lib/role-name.ts`, không hiện thẳng `roleName`: vai trò còn giữ tên gốc thì hiện theo ngôn ngữ đang chọn, vai trò Quản trị đã đổi tên thì giữ nguyên chữ đã gõ. Ba chỗ cố ý giữ chữ đang lưu: ô nhập trong hộp Sửa vai trò, câu báo tên đã được dùng và lịch sử của vai trò. `src/role-names.test.tsx` đi qua các màn đang có tên vai trò; màn mới có tên vai trò thì thêm vào test này.
- **State và form** có mục riêng bên dưới: [State](#state), [Form](#form).
- **Style** viết bằng CSS Modules và biến `--mindra-*`. Repo không cài Tailwind, nên class kiểu `text-muted-foreground` không có tác dụng. Không viết mã màu, xem [Kiểu và giá trị](#kiểu-và-giá-trị).
- **Guard ở router** (`RequireAuth`, `GuestOnly`) chỉ để người dùng khỏi vào trang họ không dùng được. Backend mới là nơi kiểm quyền.
- **Kiểm lại phiên khi chuyển trang** là việc của `SessionGate` (`features/auth`), đặt trên mọi trang trong `router.tsx`: màn hình đích chỉ được dựng sau khi server trả lời phiên còn hay hết. Trang mới chỉ cần nằm dưới route đó, không tự gọi kiểm phiên; trang nằm ngoài `AppLayout` thì đặt dưới một `SessionGate` riêng, như màn hình đổi mật khẩu lần đầu **(test)**. Không kiểm phiên bằng `loader` của React Router: nó làm trang đích dựng trễ, trong khi các luồng đăng nhập, đăng xuất, chuyển pháp nhân cần trang đích dựng ngay.
- **Câu hỏi khi rời biểu mẫu chưa lưu** (MSG-CHUNG-37) là việc của một `LeaveGuard` duy nhất, đặt trên các trang trong `router.tsx`; trang mới đặt dưới route đó, trang đứng ngoài phải ghi tên và lý do trong `fin02-leave.test.tsx` **(test)**. Trang và hộp không gọi `useBlocker` riêng: React Router chỉ hỏi blocker đăng ký sau cùng **(test)**. Biểu mẫu của trang gọi `useUnsavedChanges(isDirty)`, biểu mẫu trong hộp dùng `useFormLeave`. Lưu xong mà mở trang khác thì gọi `release()` ngay trước `navigate`, nếu không chính câu hỏi này giữ người dùng lại **(test)**. Test nguồn chỉ thấy biểu mẫu tự gọi `navigate`; biểu mẫu để trang chuyển trang qua callback thì tự thêm một dòng vào bảng `FIN01_LEADS_AWAY`.
- **Phiên chỉ hết khi server nói là hết.** Chỉ khi server từ chối phiên bằng 401 ở bước đổi token (hoặc ngay sau khi đổi xong) thì người dùng mới về màn hình đăng nhập; cookie chỉ bị xóa vì lời từ chối đó. Riêng khi phiên kết thúc vì đổi vai trò, cookie refresh được giữ (token đó không mở được gì nữa) để thẻ nào của trình duyệt cũng hỏi được lý do **(test)**. Mất mạng, 429, 5xx, quá thời gian chờ thì giữ phiên và báo đúng lỗi đó.
- **Dữ liệu nền của khung trang** (lời đọc mà menu, đầu trang gọi cho mọi người đăng nhập, ở trang nào cũng vậy) lấy `enabled` từ `useFrameDataEnabled()` của `@/features/auth`, và khi hook này sai thì hiện như không có dữ liệu, không dùng phần còn trong bộ nhớ đệm. Hook này sai với người chỉ có Hồ sơ của tôi: người đã nghỉ việc (backend từ chối mọi lời đọc đó) và người không có vai trò ở pháp nhân nào.
- **Người không có vai trò ở pháp nhân nào** chỉ mở được các trang trong `isOpenWithoutCompany` của `features/auth/config.ts`; `RequireAuth` đưa mọi địa chỉ khác về Hồ sơ của tôi kèm hộp MSG-CHUNG-01. Trang mới mặc định đóng với họ, không phải làm gì. Khung trang cần biết ai chỉ có Hồ sơ của tôi thì dùng `isKeptToProfile`.
- **Câu báo của khung trang** (cạnh `LoginNotice`) không hiện khi `user.hasResigned`: người đó chỉ đọc một câu.
- **Người thiếu ô quyền của một trang** được đưa về Trang chủ kèm hộp MSG-CHUNG-01: bọc trang trong `PermissionGate`. Hook đọc dữ liệu của trang nằm trong component con bên trong cổng, nếu không máy chủ sẽ ghi hai dòng Bị từ chối. Trang để máy chủ quyết định thì hiện `RefusedScreen` khi bị từ chối. Phân hệ có câu riêng thì truyền `refusalTitle`. Quyền đổi khi trang đang mở: `useRefusedReads` trong `AppLayout` đọc lại phiên một lần khi lần đọc bị 403, trang không tự làm. Trang là biểu mẫu mà cổng chỉ hỏi ô Xem thì truyền `isFormPage`, để thẻ khác chuyển pháp nhân không làm mất dữ liệu đang nhập. Query tự đọc lại theo chu kỳ (`refetchInterval`) xét `state.fetchFailureReason` để dừng khi bị từ chối, không xét `state.error`.
- **Trang mới cần ô quyền** phải suy ra được phân hệ từ `src/constants` (`SIDEBAR_MODULES`, `ADMIN_TABS`, `CATALOG_GROUPS`); trang không cần ô quyền mà nằm dưới đường dẫn của một phân hệ thì thêm vào `PAGES_WITHOUT_CELL` ở `features/access/screen-module.ts` **(test)**.
- **Định dạng số và tiền** đi qua một hàm chung, ví dụ `formatPrice`. Không tự nối ký hiệu tiền tệ vào chuỗi. Một việc chỉ có một hàm và một tên: đã có `formatPrice` thì không thêm `formatCurrency` hay `formatMoney`.
- **Thời gian chờ và gửi lại.** `apiClient` huỷ request sau `REQUEST_TIMEOUT_MS` và ném lỗi tên `TimeoutError`. Query (đọc) được TanStack Query thử lại tối đa 2 lần khi gặp lỗi mạng hoặc 5xx. Mutation (ghi) không được tự thử lại: không đặt `retry` cho `useMutation`. Người dùng bấm lại là một lệnh mới. Trường hợp duy nhất `apiClient` tự gửi lại một request là sau 401 và refresh thành công: backend đã từ chối request đó trước khi làm gì.

### Trước khi viết code mới: tìm cái đã có

| Sắp viết | Tìm trước ở | Không làm |
| --- | --- | --- |
| Hằng số, giới hạn | `@finny/shared`, `src/constants`, `config.ts` và `api.ts` của feature | khai báo lại cùng một giá trị ở file khác |
| Hàm định dạng | `format.ts` của feature, `src/lib` | gọi `Intl.NumberFormat` hay nối chuỗi trong component; bọc hàm có sẵn dưới một tên khác |
| Kiểm tra dữ liệu nhập | `schemas.ts` của feature, `src/lib/schemas.ts` | viết regex hay `if` kiểm tra trong component |
| Component | `@mindra-ui`, `@/components/common`, `components/` của feature | viết component trùng việc hoặc trùng tên với cái đã có |
| Kiểu, enum | `@finny/shared`, `types.ts` của feature | khai báo lại kiểu đã có |

Code mới đặt ở đâu:

- Component chỉ một feature dùng: `features/<tên>/components/`. Dùng ở từ hai feature hoặc hai trang trở lên: `components/common/`. Nút, ô nhập, dialog và các thành phần cơ bản khác lấy từ `@mindra-ui`, không viết lại.
- Hàm thuần (không JSX, không hook): `format.ts` của feature, hoặc `src/lib` khi nhiều feature dùng.

### Viết component

- **Độ dài file (lint).** Page tối đa 300 dòng, component 200 dòng, `hooks.ts` và file `use-*.ts` 150 dòng. Một hàm trong `src/lib` hoặc `format.ts` tối đa 30 dòng. Dòng trống và comment không tính. File vượt giới hạn thì tách ra.
- **`return` đọc như mục lục.** Nhìn `return` của một page hay một component lớn là biết màn hình gồm những phần nào. Mỗi phần là một component con hoặc một hàm `renderXxx()`, không phải vài trăm dòng JSX liền nhau.
- **Khi nào tách thành component riêng.** Khi khối JSX dài hơn 50 dòng, hoặc được dùng ở từ hai nơi, hoặc có state hay hook riêng. Khối ngắn không có state riêng thì để hàm `renderXxx()` trong component là đủ.
- **Không khai báo component bên trong component khác (lint).** React tạo lại component đó ở mỗi lần render và state của nó mất. Đưa nó ra ngoài, cùng file hoặc file riêng.
- **Không gọi hàm tại chỗ trong JSX (lint)** kiểu `{(() => { ... })()}`, và **không lồng toán tử ba ngôi (lint)**. Tính giá trị phía trên `return`, hoặc tách component.
- **Tên component nói nó hiện cái gì:** `PartnerTable`, `LoginForm`. Không đặt tên chung chung như `Row`, `Item`, `Section`, `Data`, `Result`, `Handler`.

```tsx
// Sai: logic nằm trong JSX
return <div>{(() => { const canEdit = isOwner && !isLocked; return canEdit ? <EditButton /> : null; })()}</div>;

// Đúng: tính trước, JSX chỉ còn bố cục
const canEdit = isOwner && !isLocked;
return <div>{canEdit ? <EditButton /> : null}</div>;
```

### Form

- Form dùng react-hook-form với `zodResolver`. Không giữ từng field bằng `useState`, không kiểm tra dữ liệu bằng `if` trong hàm submit.
- Schema của form nằm trong `features/<tên>/schemas.ts`, kiểu của form suy ra bằng `z.infer`. Form tạo và form sửa dùng chung schema. Viết kèm `satisfies z.ZodType<Kiểu>` để dữ liệu form luôn là body hợp lệ cho backend.
- Câu báo lỗi trong schema là khoá i18n (`validation.min`), component dịch khi hiện. Giới hạn độ dài lấy từ `@finny/shared` để hai bên dùng cùng một số.

### State

| Loại state | Nơi giữ | Ví dụ |
| --- | --- | --- |
| Dữ liệu từ server | TanStack Query | danh sách đối tác, người đang đăng nhập |
| Bộ lọc, trang, từ khoá tìm kiếm | URL, qua nuqs (`search-params.ts`) | `page`, `q` |
| State giao diện dùng ở nhiều màn | Zustand (`store.ts`) | `viewMode` |
| Dữ liệu đang nhập | react-hook-form | form tạo đối tác |
| State của riêng một component | `useState` | dialog đang mở, tab đang chọn |

- Không dùng Zustand cho state chỉ một màn dùng.
- Không chép dữ liệu server sang Zustand hay `useState`. Query là nơi duy nhất giữ dữ liệu đó. Chép ra chỗ thứ hai thì hai chỗ sẽ lệch nhau.
- Giá trị tính được từ props hoặc state thì tính ngay khi render: `const total = price * quantity`. Không dùng `useState` cùng `useEffect` để giữ nó **(lint)**. Phép tính nặng thì bọc `useMemo`.
- `useEffect`, `useMemo` và `useCallback` khai đủ dependency **(lint)**.
- Query key lấy từ key factory trong `queries.ts`, ví dụ `partnerKeys.list(filter)`. Không viết mảng key ở file khác **(lint)**: lệch một chữ là `invalidateQueries` không còn tìm thấy query.
- Hook ghi mới của FIN-02, FIN-13 và đề nghị chờ Tổng giám đốc, sau khi ghi thành công, gọi `refreshAfterWrite(queryClient, [key của chính feature])` của `@/lib`. Hàm đánh dấu cũ mọi query khác, nên không liệt kê key của feature khác. Các hook ghi sẵn có đã theo cách này, trừ `cash-flow`, `reconciliation` và lệnh xuất MISA của `journal-book` còn liệt kê key bằng tay. Query không được tự đọc lại (phiên, bản sao đang điền vào biểu mẫu) khai `meta: KEPT_AFTER_WRITE`; query có `staleTime: Infinity` luôn phải khai **(test)**.
- Tham số của route đọc bằng `useParams()` và xử lý trường hợp thiếu, không ép kiểu `as string`. Query string đọc qua parser của nuqs, không tự đọc `URLSearchParams` trong component.

### Kiểu và giá trị

- **So sánh giá trị nghiệp vụ bằng hằng số (lint).** Viết `role === EUserRole.Admin`, không viết `role === 'ADMIN'`. Khi giá trị đổi ở `@finny/shared`, chỗ dùng hằng số đổi theo, còn chuỗi viết tay phải tìm từng chỗ.
- **Trường có enum thì kiểu là enum.** `status: EPartnerStatus`, không `status: string`.
- **Không ép kiểu để trình biên dịch im.** `as any` và `as unknown as X` bị chặn **(lint)**. Kiểu không khớp nghĩa là kiểu hoặc schema đang sai: sửa ở đó.
- **Không đoán field bằng chuỗi fallback** kiểu `order.a ?? order.b ?? order.c ?? '-'`. Response đã qua schema nên mỗi dữ liệu nằm ở đúng một field. Backend trả không nhất quán thì sửa hợp đồng, không che ở frontend.
- **Số có nghĩa nghiệp vụ là hằng số có tên:** `PARTNER_LIST_PAGE_SIZE`, `REQUEST_TIMEOUT_MS`, `PARTNER_NAME_MAX_LENGTH`. Không viết thẳng `5` hay `20_000` vào chỗ dùng.
- **Không viết mã màu.** Chuỗi màu (`#22C55E`, `rgb(...)`, `hsl(...)`) trong `.ts` và `.tsx` bị chặn **(lint)**, trong CSS của app cũng vậy **(test)**. Dùng `var(--mindra-*)`: token đổi theo theme Light và Dark, màu viết tay thì không. Thiếu tông màu thì thêm vào Figma rồi sinh lại token theo [README của mindra-ui](../finny_fe/src/mindra-ui/README.md).

### Khi lint hoặc test báo lỗi

- Sửa code cho đúng rule. Không thêm `eslint-disable` hay `@ts-expect-error`, và không nới giới hạn trong `eslint.config.mjs` để cho qua.
- Rule chặn nhầm một trường hợp hợp lệ thì sửa rule trong `eslint.config.mjs`, thêm ca đó vào `scripts/eslint-conventions.test.ts`, và nêu trong mô tả PR.
- Một lệnh đỏ vì lỗi có sẵn, không do thay đổi của mình, thì ghi rõ trong báo cáo hoặc mô tả PR. Không lờ đi.

### Server của frontend (`server/`)

- Mọi lời gọi sang backend đi qua `requestBackend`: nó gắn Bearer token, IP của trình duyệt và request id, và đặt thời gian chờ `BACKEND_TIMEOUT_MS`. Quá thời gian thì trả 504, không gọi lại.
- Lỗi do chính server này trả dùng `respondWithError`, để trình duyệt đọc mọi lỗi theo cùng một hình dạng. Lỗi của backend được chuyển tiếp nguyên vẹn.
- Token chỉ nằm trong cookie httpOnly và trong `server/`. Không trả token về trình duyệt.
- Route nào dùng token trong cookie thay cho người gọi thì đặt `refuseOtherUser` (`server/session-user.ts`) trước hàm xử lý, và trước khi đọc thân yêu cầu. Nó so `x-session-user` với người dùng trong mọi cookie token của chính yêu cầu đó; khác thì 409, không gọi backend, không đụng cookie. Yêu cầu không có header thì đi qua. Đăng nhập và đăng xuất không so: hai việc này phải chạy được dù cookie là của ai **(test)**.
- Trả lời 401 chỉ xóa cookie khi yêu cầu có mang cookie token: trả lời về trễ không được xóa phiên của người vừa đăng nhập **(test)**.

### Thêm một màn hình gọi API

1. Thêm schema của response vào `features/<tên>/schemas.ts`, hàm gọi vào `api.ts`.
2. Thêm query key và `queryOptions` vào `queries.ts`, hook vào `hooks.ts`. Hook ghi làm mới dữ liệu như mục [State](#state).
3. Viết component trong `components/`, export qua `index.ts`.
4. Thêm page trong `src/pages/` và route trong `src/router.tsx`, bên trong `AppLayout`, dưới đường dẫn của phân hệ trong `APP_PATHS` (ví dụ danh bạ đối tác là `catalogs/partners`). Menu bên đánh dấu phân hệ theo đường dẫn này. Phân hệ mới thêm mục menu của mình vào `SIDEBAR_MODULES` trong `src/constants/navigation.ts`.
5. Thêm chữ vào file locale của mọi ngôn ngữ, chạy `pnpm i18n:check`.
6. Viết test cho component, giả lập API bằng MSW.
