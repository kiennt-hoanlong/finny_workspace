# Quy ước code Finny

Tài liệu này ghi các quy ước áp dụng cho cả repo: đặt tên, hợp đồng API, luồng xử lý ở backend và frontend. Mục nào có ghi **(lint)** thì ESLint đã kiểm, vi phạm sẽ làm `pnpm lint` và CI đỏ. Các mục còn lại do người review kiểm.

Cách chạy và cấu trúc thư mục của từng app nằm trong README của app đó: [backend](../finny_be/README.md), [frontend](../finny_fe/README.md), [gói dùng chung](../packages/shared/README.md). Deploy, sao lưu và quy tắc cho migration: [operations.md](operations.md).

## 1. Quy ước chung

| Việc | Quy ước |
| --- | --- |
| Tên kiểu | `interface` bắt đầu bằng `I`, `type` bằng `T`, enum bằng `E` **(lint)** |
| Tên file | kebab-case, kèm vai trò khi có: `users.service.ts`, `login.dto.ts`, `product-list.tsx` |
| Enum | object `as const` đặt trong `@finny/shared`, không dùng `enum` của TypeScript |
| Kiểu và hằng số hai bên cùng dùng | đặt trong [`packages/shared`](../packages/shared). Thứ chỉ một bên dùng thì để ở bên đó |
| `any`, `console`, `@ts-ignore` | không dùng **(lint)** |
| Comment và commit | tiếng Anh. Commit theo Conventional Commits, commitlint kiểm |
| README, mô tả PR | tiếng Việt |

Backend không import `Role` và `ProductStatus` từ `@prisma/client` **(lint)**. Dùng `EUserRole` và `EProductStatus` của `@finny/shared`: kiểu của chúng khớp với enum Prisma sinh ra, nên hai bên lệch nhau thì `pnpm type-check` báo.

## 2. Hợp đồng API

Mọi response đi qua một trong hai hình dạng, khai ở `packages/shared/src/api-response.ts`.

| Trường hợp | Hình dạng | Ai tạo |
| --- | --- | --- |
| Thành công | `{ success: true, data, meta? }` | `ResponseInterceptor`. Controller chỉ trả dữ liệu |
| Lỗi | `{ success: false, statusCode, code, message, errors?, retryAfterSeconds?, path, timestamp, requestId }` | `AllExceptionsFilter` ở backend, `respondWithError` ở server của frontend |

- **`code`** (`EApiErrorCode`, khai ở `packages/shared/src/api-error.ts`) là thứ để code rẽ nhánh. Không rẽ nhánh theo `message`, và hạn chế rẽ theo `statusCode`: nhiều quy tắc dùng chung một status.
- **`message`** là tiếng Anh, dành cho log và lập trình viên. Frontend không hiện nó cho người dùng mà đổi `code` sang khoá i18n.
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
- **Phân quyền.** Mặc định mọi route cần JWT. `@Public()` mở route, `@Roles(EUserRole.Admin)` giới hạn quyền.
- **Biến môi trường** khai trong `config/env.schema.ts` và `.env.example`, đọc qua `ConfigService<TEnv, true>`. Không đọc `process.env` trong code nghiệp vụ.
- **Ranh giới thư mục (lint).** `common/`, `config/`, `database/`, `redis/`, `mail/` không import từ `modules/`. File test được miễn.
- **Thứ tự import (lint).** Thư viện của Node, rồi package ngoài, rồi file trong repo từ xa đến gần (`../..` trước `./`), mỗi nhóm xếp theo bảng chữ cái.

### Ghi dữ liệu khi nhiều request đến cùng lúc

"Đọc, kiểm tra, rồi ghi" bằng ba câu lệnh rời nhau là sai: hai request cùng đọc trước khi request kia ghi thì cả hai cùng qua bước kiểm tra. Chọn một trong các cách sau, theo thứ tự ưu tiên:

| Tình huống | Cách làm | Ví dụ trong repo |
| --- | --- | --- |
| Không được trùng | để unique index quyết định, bắt lỗi bằng `isUniqueViolation` | email của user |
| Đổi trạng thái, hoặc thứ chỉ dùng được một lần | một câu `updateMany` có điều kiện ở `where`, rồi xem `count` | `SessionsService.rotate` |
| Bộ đếm, giới hạn số lần (Redis) | tăng trước rồi mới xét kết quả (`INCR`), không `GET` rồi `SET` | `LoginAttemptsService.begin` |
| Quy tắc phụ thuộc nhiều dòng | `prisma.serializable(async (tx) => { ... })` | "admin cuối cùng" trong `UsersService` |

Với `prisma.serializable`:

- Trong callback chỉ dùng `tx`, không dùng `this.prisma`: truy vấn đi ngoài transaction sẽ không được bảo vệ.
- Callback có thể chạy lại vài lần khi database báo xung đột, nên nó chỉ đọc và ghi database. Gửi mail, ghi Redis, hash mật khẩu đặt ngoài callback.
- Hai việc phải cùng thành công hoặc cùng thất bại thì đặt chung một transaction. Service khác nhận `tx` qua tham số, như `SessionsService.endAllOf(userId, tx)`.

**Lệnh ghi có thể đến hai lần** (bấm đúp, hoặc phía gọi gửi lại sau khi hết thời gian chờ). Repo chưa có cơ chế idempotency chung. Endpoint nào mà chạy hai lần gây hậu quả (tạo đơn, trừ tiền) thì nhận một khoá do phía gọi sinh (header `Idempotency-Key`), lưu khoá đó vào cột có unique index, và lần thứ hai trả lại kết quả của lần đầu.

### Phiên đăng nhập

- Mỗi lần đăng nhập tạo một dòng trong `sessions`. Phiên còn hiệu lực khi dòng đó còn. Access token và refresh token đều mang id của phiên (`sid`).
- Mỗi request có JWT đều tra phiên trong database (`JwtStrategy`). Vì vậy xoá dòng là thu hồi ngay, và `request.user.role` luôn là quyền hiện tại. Không đọc quyền từ token.
- Muốn đăng xuất một user ở mọi nơi (đổi mật khẩu, đổi quyền, khoá tài khoản): gọi `SessionsService.endAllOf` trong cùng transaction với thay đổi đó.
- Refresh token dùng một lần. Gửi lại token cũ được coi là token đã lộ và kết thúc phiên đó.

### Gọi ra ngoài

- Mọi lời gọi ra ngoài process (SMTP, HTTP tới dịch vụ khác) phải có thời gian chờ. Thư viện thường không đặt sẵn, như nodemailer.
- Hết thời gian chờ không có nghĩa là bên kia chưa làm. Không tự gửi lại một lệnh ghi, trừ khi lệnh đó có khoá idempotency.

- Mỗi dịch vụ ngoài có một service riêng trong thư mục của nó, như `mail/MailService`. Module nghiệp vụ gọi service đó và không import SDK của dịch vụ. Nhờ vậy test thay được cả dịch vụ bằng `overrideProvider` (test e2e đang thay `MailService`), và đổi nhà cung cấp chỉ sửa một chỗ. Chỉ tách interface khi có bản cài thứ hai thật sự, ví dụ lưu file trên đĩa và trên cloud.

### Khi một module lớn lên

Mặc định mỗi module có một controller và một service. Tách khi gặp một trong các dấu hiệu sau, không tách sẵn:

| Dấu hiệu | Tách thế nào | Ví dụ trong repo |
| --- | --- | --- |
| Một nhóm hàm có dependency và dữ liệu riêng, phần còn lại của service không dùng tới | service riêng theo việc nó làm, cùng module | `LoginAttemptsService` và `RegistrationOtpService` tách khỏi `AuthService` |
| Một bảng chỉ được phép đọc ghi qua một cửa | service riêng giữ bảng đó; module riêng nếu nhiều module khác cần | `UserCredentialsService`, `SessionsModule` |
| Controller phục vụ hai nhóm người dùng với quyền khác nhau (khách hàng và admin) | hai controller: `x.controller.ts` và `admin-x.controller.ts`, `@Roles` đặt ở cấp class như `UsersController` | chưa có |
| Phép tính nghiệp vụ không đọc ghi gì (tính phí, kiểm điều kiện, chuyển trạng thái) | hàm thuần trong `x.rules.ts`, có test riêng không cần mock | chưa có |
| Service vượt khoảng 300 dòng | tìm một trong các dấu hiệu trên; nếu không có thì tách theo use case (`create-order.service.ts`) | chưa có |

- Module khác chỉ dùng service mà module này export. Không import file bên trong module khác, không tự truy vấn bảng của module khác.
- Hai module cần gọi lẫn nhau là dấu hiệu ranh giới sai: gom phần chung thành module thứ ba (như `SessionsModule` cho `AuthModule` và `UsersModule`), không dùng `forwardRef`.

### Test

| Loại | Đặt ở đâu | Dùng cho |
| --- | --- | --- |
| Unit | cạnh file được test, `*.spec.ts`. Chạy bằng `pnpm test` | logic của một service, với Prisma giả và `FakeRedis` |
| E2E | `finny_be/test/*.e2e-spec.ts`. Chạy bằng `pnpm test:e2e` | hành vi qua HTTP trên Postgres và Redis thật: phân quyền, phiên, transaction, request đồng thời |

- Quy tắc nào dựa vào database hoặc Redis để đúng (unique, transaction, `updateMany` có điều kiện, bộ đếm) thì phải có test e2e. Bản giả không tái hiện được xung đột giữa hai request.
- Test e2e dựng `AppModule` thật, chỉ thay `MailService`. Mỗi test tự tạo dữ liệu với email riêng (`uniqueEmail`), không dựa vào thứ tự chạy và không xoá Redis.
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

Component không gọi `fetch` và không gọi `apiClient` trực tiếp.

### Các tầng và chiều import (lint)

```
pages, router  →  features  →  components  →  lib, i18n, constants
```

Import chỉ được trỏ từ trái sang phải. Ngoài ra:

- Dùng một feature qua cửa của nó: `@/features/auth`, không phải `@/features/auth/hooks`. Bên trong feature thì import bằng đường dẫn tương đối.
- Feature không import `components/`. Khi feature cần hiện một thành phần chung, nơi dùng truyền vào qua props, như `fallback` và `forbidden` của `RequireAuth`.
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
- **Chữ hiện cho người dùng** nằm trong `src/i18n/locales/<locale>/<namespace>.json`, đủ ở mọi locale. `pnpm i18n:check` kiểm việc này.
- **State.** Dữ liệu từ server dùng TanStack Query, state trên URL dùng nuqs, state giao diện dùng chung dùng Zustand, form dùng react-hook-form với zod.
- **Style** viết bằng CSS Modules và biến `--mindra-*`. Repo không cài Tailwind, nên class kiểu `text-muted-foreground` không có tác dụng.
- **Guard ở router** (`RequireAuth`, `GuestOnly`) chỉ để người dùng khỏi vào trang họ không dùng được. Backend mới là nơi kiểm quyền.
- **Định dạng số và tiền** đi qua một hàm chung, ví dụ `formatPrice`. Không tự nối ký hiệu tiền tệ vào chuỗi.
- **Thời gian chờ và gửi lại.** `apiClient` huỷ request sau `REQUEST_TIMEOUT_MS` và ném lỗi tên `TimeoutError`. Query (đọc) được TanStack Query thử lại tối đa 2 lần khi gặp lỗi mạng hoặc 5xx. Mutation (ghi) không được tự thử lại: không đặt `retry` cho `useMutation`. Người dùng bấm lại là một lệnh mới. Trường hợp duy nhất `apiClient` tự gửi lại một request là sau 401 và refresh thành công: backend đã từ chối request đó trước khi làm gì.

### Server của frontend (`server/`)

- Mọi lời gọi sang backend đi qua `requestBackend`: nó gắn Bearer token, IP của trình duyệt và request id, và đặt thời gian chờ `BACKEND_TIMEOUT_MS`. Quá thời gian thì trả 504, không gọi lại.
- Lỗi do chính server này trả dùng `respondWithError`, để trình duyệt đọc mọi lỗi theo cùng một hình dạng. Lỗi của backend được chuyển tiếp nguyên vẹn.
- Token chỉ nằm trong cookie httpOnly và trong `server/`. Không trả token về trình duyệt.

### Thêm một màn hình gọi API

1. Thêm schema của response vào `features/<tên>/schemas.ts`, hàm gọi vào `api.ts`.
2. Thêm query key và `queryOptions` vào `queries.ts`, hook vào `hooks.ts`.
3. Viết component trong `components/`, export qua `index.ts`.
4. Thêm page trong `src/pages/` và route trong `src/router.tsx`.
5. Thêm chữ vào file locale của mọi ngôn ngữ, chạy `pnpm i18n:check`.
6. Viết test cho component, giả lập API bằng MSW.
