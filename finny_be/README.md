# Finny BE

NestJS + TypeScript + PostgreSQL.

## Yêu cầu
- Node 24+ (xem `.nvmrc` ở thư mục gốc)
- pnpm 12 (`corepack enable`, xem [README gốc](../README.md))
- Redis 7 trở lên: bộ đếm đăng nhập sai và OTP dùng `EXPIRE ... NX` (docker compose của repo đã dùng `redis:7-alpine`)

## Bắt đầu
```bash
cp .env.example .env
docker compose up -d        # chạy ở thư mục gốc monorepo: Postgres + Redis + Mailpit (mail: http://localhost:8025)
pnpm install                # cài cả workspace, build packages/shared lần đầu
pnpm db:deploy              # áp migration
pnpm db:seed                # tạo admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD), sản phẩm mẫu nếu SEED_SAMPLE_PRODUCTS=true
pnpm start:dev
```
- API: `http://localhost:4000/api/v1/...` (health: `/api/health`)
- Swagger: `http://localhost:4000/docs` (tắt ở production)

Backend dùng bản đã build của [`packages/shared`](../packages/shared) (kiểu dữ liệu và hằng số chung với frontend). `pnpm start:dev` build lại gói đó trước khi chạy. Với các lệnh khác (`pnpm test`, `pnpm type-check`...), sau khi sửa gói đó hoặc `git pull` có thay đổi trong đó, chạy `pnpm --filter @finny/shared build` trước.

## Scripts
| Lệnh | Mô tả |
|---|---|
| `pnpm start:dev` | chạy dev, watch |
| `pnpm build` | build ra `dist/` |
| `pnpm lint` / `pnpm lint:fix` | ESLint |
| `pnpm prettier` / `pnpm prettier:fix` | Prettier |
| `pnpm type-check` | kiểm tra kiểu |
| `pnpm test` / `pnpm test:cov` | unit test |
| `pnpm test:e2e` | test e2e trên Postgres và Redis thật (xem [Test](#test)) |
| `pnpm db:migrate` | tạo và áp migration (dev) |
| `pnpm db:deploy` | áp migration (CI/production) |
| `pnpm db:seed` | seed admin |
| `pnpm prisma:generate` | sinh Prisma client |

## Cấu trúc thư mục
```
src/
  main.ts, app.setup.ts, app.module.ts
  config/          # schema và kiểm tra biến môi trường
  common/          # filters, interceptors, guards, decorators, exceptions, dto dùng chung
  database/        # PrismaService, DatabaseModule
  redis/           # Redis client dùng chung
  mail/            # MailService (gửi mã OTP)
  modules/         # mỗi tính năng một module (auth, sessions, users, products, partners, health)
  testing/         # FakeRedis cho unit test
prisma/            # schema.prisma, migrations, seed.ts
test/              # test e2e (*.e2e-spec.ts) và phần dựng app trong support/
```
Mỗi module trong `modules/<tên>/` gồm: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`, `*.spec.ts`.

## Test
| Loại | Lệnh | Cần gì |
|---|---|---|
| Unit (`src/**/*.spec.ts`) | `pnpm test` | không cần database hay Redis |
| E2E (`test/*.e2e-spec.ts`) | `pnpm test:e2e` | stack test đang chạy |

```bash
docker compose -f docker-compose.test.yml up -d --wait   # ở thư mục gốc: Postgres :55432, Redis :56379
pnpm test:e2e                                            # tự áp migration trước khi chạy
docker compose -f docker-compose.test.yml down
```
Test e2e dựng app thật và gọi qua HTTP, chỉ thay phần gửi mail. Chúng không đọc `.env`: địa chỉ database và Redis cố định theo `docker-compose.test.yml` (đổi bằng `E2E_DATABASE_URL`, `E2E_REDIS_URL`), và từ chối chạy nếu tên database không kết thúc bằng `_test`. Stack test giữ dữ liệu trong RAM, mỗi lần `up` là một database trống.

## API chính
| Endpoint | Quyền |
|---|---|
| `POST /api/v1/auth/register/request-otp`, `/register`, `/login`, `/refresh` | public |
| `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | đã đăng nhập |
| `/api/v1/users` (CRUD, phân trang `?page=&limit=`) | ADMIN |
| `GET /api/v1/products?page=&limit=&q=`, `GET /api/v1/products/:id` | public |
| `POST /api/v1/products` `{ name, price, status? }` | ADMIN |
| `GET /api/v1/partners?page=&limit=&q=&taxCode=&kind=&status=&isCustomer=&isSupplier=&groupId=`, `GET /api/v1/partners/:id` | đã đăng nhập |
| `POST /api/v1/partners`, `PATCH /api/v1/partners/:id` (không sửa mã, không sửa đối tác đã gộp) | đã đăng nhập |
| `GET /api/v1/partners/duplicates?page=&limit=` (các mã số thuế có từ hai đối tác chưa gộp trở lên), `POST /api/v1/partners/:id/merge` (gộp `sourceIds` vào đối tác `:id`) | đã đăng nhập |
| `GET /api/v1/partner-groups?page=&limit=&q=&isActive=`, `POST /api/v1/partner-groups`, `PATCH /api/v1/partner-groups/:id` | đã đăng nhập |
| `GET /api/health` | public |

Đăng ký theo 2 bước: `register/request-otp` `{ email }` gửi mã OTP 6 số qua mail (email đã đăng ký thì trả 409), rồi `register` `{ email, password, name, otp }` mới tạo tài khoản và trả token. Mặc định OTP hạn 10 phút, dùng một lần, tối đa 5 lần nhập sai, gửi lại cách nhau 60 giây; đổi bằng `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`. Cấu hình SMTP bằng `MAIL_*`.

Mặc định mọi route cần JWT; dùng `@Public()` để mở và `@Roles(EUserRole.Admin)` để giới hạn quyền.

### Phiên đăng nhập
- Mỗi lần đăng nhập tạo một phiên (bảng `sessions`), nên một tài khoản đăng nhập được trên nhiều thiết bị và đăng xuất ở thiết bị này không ảnh hưởng thiết bị khác.
- Mỗi request có JWT đều tra phiên trong database. Phiên bị xoá là access token của nó hết dùng được ngay, không chờ hết hạn, và quyền (`role`) luôn là quyền hiện tại của user.
- Refresh token dùng một lần: `refresh` trả cặp token mới và token cũ hết hiệu lực. Gửi lại một refresh token đã dùng thì phiên đó bị kết thúc (`INVALID_REFRESH_TOKEN`), vì token có thể đã lộ. Hai lệnh refresh cùng một token thì nhiều nhất một lệnh thành công; phía gọi phải tự xếp hàng các lần refresh (frontend làm việc này trong `api-client.ts`).
- Phiên hết hạn theo `JWT_REFRESH_EXPIRES_IN` kể từ lần refresh gần nhất. Phiên đã hết hạn của một user được dọn khi user đó đăng nhập lại.
- Đăng nhập sai `LOGIN_MAX_ATTEMPTS` lần thì email đó bị khoá `LOGIN_LOCK_MINUTES` phút (`LOGIN_LOCKED`). Lượt thử được trừ trước khi kiểm mật khẩu, nên gửi dồn nhiều request cùng lúc cũng không thử được quá số lần cho phép.

Quy tắc của `/api/v1/users`:
- Response chỉ gồm `id`, `email`, `name`, `role`, `emailVerifiedAt`, `createdAt`, `updatedAt`.
- Đổi mật khẩu, đổi quyền hoặc xoá một user thì mọi phiên của user đó kết thúc ngay, cả access token đã cấp.
- Không tự xoá chính mình (`CANNOT_DELETE_SELF`), không xoá hay hạ quyền admin cuối cùng (`LAST_ADMIN`). Quy tắc admin cuối cùng chạy trong transaction serializable, nên hai lệnh hạ quyền hai admin cuối đến cùng lúc thì một lệnh bị từ chối.

## Response và mã lỗi
Thành công: `{ success: true, data, meta? }`. Lỗi: `{ success: false, statusCode, code, message, errors?, retryAfterSeconds?, path, timestamp, requestId }`.

`code` cho biết lý do, để phía gọi rẽ nhánh. Danh sách đầy đủ ở `EApiErrorCode` trong [`packages/shared/src/api-error.ts`](../packages/shared/src/api-error.ts).

| `code` | Status | Khi nào |
|---|---|---|
| `VALIDATION_FAILED` | 400 | body hoặc query sai; `errors` liệt kê từng trường |
| `INVALID_CREDENTIALS` | 401 | sai email hoặc mật khẩu |
| `INVALID_REFRESH_TOKEN` | 401 | refresh token sai, đã dùng hoặc đã bị thu hồi |
| `LOGIN_LOCKED` | 429 | đăng nhập sai quá nhiều lần; `retryAfterSeconds` cho biết còn bao lâu |
| `RATE_LIMITED` | 429 | vượt rate limit |
| `EMAIL_TAKEN` | 409 | email đã có tài khoản |
| `OTP_INVALID` | 400 | mã OTP sai hoặc hết hạn |
| `OTP_COOLDOWN` | 429 | xin gửi lại OTP quá sớm |
| `CANNOT_DELETE_SELF`, `LAST_ADMIN` | 409 | xem quy tắc của `/users` ở trên |
| `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `UPSTREAM_UNAVAILABLE`, `INTERNAL_ERROR` | theo status | lỗi không có mã riêng nhận mã theo status |

`requestId` lấy từ header `x-request-id` nếu phía gọi gửi (server của frontend luôn gửi), nên một id tìm được log ở cả hai server.

Quy ước viết code (luồng controller → service, cách ném lỗi, DTO, Swagger): xem [docs/conventions.md](../docs/conventions.md).

## Rate limit và IP của client
Rate limit đếm theo IP của client (`req.ip`): mọi route dùng chung `THROTTLE_LIMIT` request mỗi `THROTTLE_TTL_MS`; riêng `login`, `register` và `register/request-otp` là `AUTH_THROTTLE_LIMIT` request mỗi phút.

Trình duyệt không gọi backend trực tiếp mà đi qua server của frontend (`finny_fe/server`). Server đó gửi IP của trình duyệt trong header `X-Forwarded-For`. Backend chỉ tin header này khi kết nối đến từ một địa chỉ nằm trong `TRUST_PROXY` (danh sách IP hoặc dải CIDR, cách nhau bằng dấu phẩy). Từ nguồn khác, header bị bỏ qua và backend dùng địa chỉ của chính kết nối.

| `TRUST_PROXY` | Khi nào dùng |
|---|---|
| để trống (mặc định) | không tin ai: mọi người dùng đi qua server frontend bị tính chung một IP |
| `127.0.0.1,::1` | chạy cả hai app trên máy (giá trị trong `.env.example`) |
| `172.16.0.0/12,192.168.0.0/16` | chạy trong Docker (mặc định của `docker-compose.dev.yml`): các dải Docker cấp cho mạng bridge |

Không nhận `true`, số hop hay `0.0.0.0/0`, vì khi đó ai gọi được cổng backend cũng tự khai được IP. Mọi máy nằm trong dải tin cậy đều khai được IP tuỳ ý, nên giữ dải hẹp nhất có thể và không mở cổng backend ra ngoài.

## Commit
Dùng Conventional Commits (`feat:`, `fix:`, `chore:` ...), được kiểm tra bởi commitlint.

## Quy trình nhánh và CI/CD
```
feature/* ─PR→ develop ─PR→ main ─(tag be-vX.Y.Z tạo tay)→ production
```
| Sự kiện | Workflow | Kết quả |
|---|---|---|
| PR vào `develop` / `main` | `be-ci.yml` | chạy CI (lint, unit test, migration + test e2e, audit, build) |
| Merge vào `develop` | `deploy-dev.yml` | CI + build image + tự deploy lên máy dev |
| Merge vào `main` | `be-ci.yml` | chỉ chạy CI, không deploy |
| Push tag `be-vX.Y.Z` | `be-release.yml` | kiểm tra tag thuộc `main`, build image, deploy production (cần duyệt), tạo GitHub Release |

Release:
```bash
git checkout main && git pull
git tag be-v1.0.0 && git push origin be-v1.0.0
```
Hotfix: nhánh từ `main` → PR vào `main` → tag. Sau đó merge ngược `main` vào `develop` bằng tay.

### Cấu hình GitHub cần làm tay
- Branch protection cho `develop` và `main`: bắt buộc PR, CI xanh, ≥1 review.
- Tag protection cho `be-v*`: chỉ maintainer được tạo tag.
- Environments: `dev` (không cần duyệt; danh sách secrets và variables ghi ở đầu `_deploy.yml`), `production` (Required reviewers) kèm secrets riêng.
- Bước deploy production trong `be-release.yml` hiện là placeholder (TODO). Deploy dev đã chạy thật.

Deploy tự sao lưu database trước khi đổi bản và tự quay về bản trước khi health check không qua. Chi tiết, cách khôi phục và quy tắc cho migration: [docs/operations.md](../docs/operations.md).
