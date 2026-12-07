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
  modules/         # mỗi tính năng một module (auth, users, products, health)
prisma/            # schema.prisma, migrations, seed.ts
```
Mỗi module trong `modules/<tên>/` gồm: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/`, `*.spec.ts`.

## API chính
| Endpoint | Quyền |
|---|---|
| `POST /api/v1/auth/register/request-otp`, `/register`, `/login`, `/refresh` | public |
| `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | đã đăng nhập |
| `/api/v1/users` (CRUD, phân trang `?page=&limit=`) | ADMIN |
| `GET /api/v1/products?page=&limit=&q=`, `GET /api/v1/products/:id` | public |
| `POST /api/v1/products` `{ name, price, status? }` | ADMIN |
| `GET /api/health` | public |

Đăng ký theo 2 bước: `register/request-otp` `{ email }` gửi mã OTP 6 số qua mail (email đã đăng ký thì trả 409), rồi `register` `{ email, password, name, otp }` mới tạo tài khoản và trả token. Mặc định OTP hạn 10 phút, dùng một lần, tối đa 5 lần nhập sai, gửi lại cách nhau 60 giây; đổi bằng `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`. Cấu hình SMTP bằng `MAIL_*`.

Mặc định mọi route cần JWT; dùng `@Public()` để mở và `@Roles(EUserRole.Admin)` để giới hạn quyền.

Quy tắc của `/api/v1/users`:
- Response chỉ gồm `id`, `email`, `name`, `role`, `emailVerifiedAt`, `createdAt`, `updatedAt`.
- Đổi mật khẩu hoặc đổi quyền của một user thì refresh token của user đó bị thu hồi. Access token đã cấp vẫn dùng được đến khi hết hạn (`JWT_ACCESS_EXPIRES_IN`).
- Không tự xoá chính mình (`CANNOT_DELETE_SELF`), không xoá hay hạ quyền admin cuối cùng (`LAST_ADMIN`).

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
| PR vào `develop` / `main` | `be-ci.yml` | chạy CI (lint, test, build) |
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
