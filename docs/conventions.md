# Quy ước code Finny

Tài liệu này ghi các quy ước áp dụng cho cả repo: đặt tên, hợp đồng API, luồng xử lý ở backend và frontend. Mục nào có ghi **(lint)** thì ESLint đã kiểm, vi phạm sẽ làm `pnpm lint` và CI đỏ. Các mục còn lại do người review kiểm.

Cách chạy và cấu trúc thư mục của từng app nằm trong README của app đó: [backend](../finny_be/README.md), [frontend](../finny_fe/README.md), [gói dùng chung](../packages/shared/README.md).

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
- **`requestId`:** server của frontend sinh một id cho mỗi request, gửi sang backend qua header `x-request-id` và trả về trình duyệt cùng header đó. Backend ghi log và trả lỗi theo đúng id này, nên một id tìm được log ở cả hai server.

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
- **Dữ liệu bí mật có một cửa.** `passwordHash` và `refreshTokenHash` chỉ được đọc qua `UserCredentialsService`. Module khác cần dữ liệu của `users` thì gọi service mà `UsersModule` export, không tự truy vấn bảng `user`.
- **Lỗi.** Quy tắc nghiệp vụ ném `AppException(status, code, message)`. Lỗi HTTP thông thường (không tìm thấy, thiếu quyền) ném exception có sẵn của Nest; filter tự gán `code` theo status.
- **Trùng dữ liệu.** Để unique index của database quyết định rồi bắt lỗi bằng `isUniqueViolation`. Không kiểm tra trước rồi mới ghi: hai request cùng lúc sẽ cùng lọt.
- **Email** khai bằng `@EmailField()` trong DTO. Decorator này chuẩn hoá (bỏ khoảng trắng, chữ thường) ngay ở biên, nên service không chuẩn hoá lại.
- **Mỗi DTO một file** trong `dto/`. DTO trả về (`*-response.dto.ts`) chỉ để khai Swagger.
- **Swagger.** Route nào trả body cũng có `@ApiEnvelope(Model)` (thêm `{ paginated: true }` cho danh sách) và `@ApiErrors(...)` cho các status lỗi nó có thể trả.
- **Phân quyền.** Mặc định mọi route cần JWT. `@Public()` mở route, `@Roles(EUserRole.Admin)` giới hạn quyền.
- **Biến môi trường** khai trong `config/env.schema.ts` và `.env.example`, đọc qua `ConfigService<TEnv, true>`. Không đọc `process.env` trong code nghiệp vụ.
- **Ranh giới thư mục (lint).** `common/`, `config/`, `database/`, `redis/`, `mail/` không import từ `modules/`. File test được miễn.
- **Thứ tự import (lint).** Thư viện của Node, rồi package ngoài, rồi file trong repo từ xa đến gần (`../..` trước `./`), mỗi nhóm xếp theo bảng chữ cái.
- **Test** đặt cạnh file được test, tên `*.spec.ts`.

### Thêm một endpoint

1. Thêm kiểu hai bên cùng dùng (nếu có) vào `packages/shared`, rồi chạy `pnpm --filter @finny/shared build`.
2. Viết DTO vào và DTO trả về trong `modules/<tên>/dto/`.
3. Viết hàm ở service, trả view có `select`. Lỗi nghiệp vụ dùng `AppException`.
4. Thêm route ở controller với `@ApiEnvelope`, `@ApiErrors` và phân quyền.
5. Viết test cho service.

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
- **Lỗi.** Rẽ nhánh bằng `hasErrorCode(error, EApiErrorCode.X)`, rồi đổi sang khoá i18n. Không hiện `error.message`.
- **Chữ hiện cho người dùng** nằm trong `src/i18n/locales/<locale>/<namespace>.json`, đủ ở mọi locale. `pnpm i18n:check` kiểm việc này.
- **State.** Dữ liệu từ server dùng TanStack Query, state trên URL dùng nuqs, state giao diện dùng chung dùng Zustand, form dùng react-hook-form với zod.
- **Style** viết bằng CSS Modules và biến `--mindra-*`. Repo không cài Tailwind, nên class kiểu `text-muted-foreground` không có tác dụng.
- **Guard ở router** (`RequireAuth`, `GuestOnly`) chỉ để người dùng khỏi vào trang họ không dùng được. Backend mới là nơi kiểm quyền.
- **Định dạng số và tiền** đi qua một hàm chung, ví dụ `formatPrice`. Không tự nối ký hiệu tiền tệ vào chuỗi.

### Server của frontend (`server/`)

- Mọi lời gọi sang backend đi qua `requestBackend`: nó gắn Bearer token, IP của trình duyệt và request id.
- Lỗi do chính server này trả dùng `respondWithError`, để trình duyệt đọc mọi lỗi theo cùng một hình dạng. Lỗi của backend được chuyển tiếp nguyên vẹn.
- Token chỉ nằm trong cookie httpOnly và trong `server/`. Không trả token về trình duyệt.

### Thêm một màn hình gọi API

1. Thêm schema của response vào `features/<tên>/schemas.ts`, hàm gọi vào `api.ts`.
2. Thêm query key và `queryOptions` vào `queries.ts`, hook vào `hooks.ts`.
3. Viết component trong `components/`, export qua `index.ts`.
4. Thêm page trong `src/pages/` và route trong `src/router.tsx`.
5. Thêm chữ vào file locale của mọi ngôn ngữ, chạy `pnpm i18n:check`.
6. Viết test cho component, giả lập API bằng MSW.
