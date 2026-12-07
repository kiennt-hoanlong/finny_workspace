# Finny BE

NestJS + TypeScript + PostgreSQL.

## Yêu cầu
- Node 22+ (xem `.nvmrc`)
- pnpm 12 (`corepack enable` hoặc `npm i -g pnpm`)

## Bắt đầu
```bash
cp .env.example .env
docker compose up -d        # chạy ở thư mục gốc monorepo: Postgres + Redis + Mailpit (mail: http://localhost:8025)
pnpm install
pnpm db:deploy              # áp migration
pnpm db:seed                # tạo admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD), sản phẩm mẫu nếu SEED_SAMPLE_PRODUCTS=true
pnpm start:dev
```
- API: `http://localhost:4000/api/v1/...` (health: `/api/health`)
- Swagger: `http://localhost:4000/docs` (tắt ở production)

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
  main.ts, app.module.ts
  config/          # schema và load biến môi trường
  common/          # filters, interceptors, guards, decorators, pipes, dto dùng chung
  database/        # PrismaService, DatabaseModule
prisma/            # schema.prisma, migrations, seed.ts
  modules/         # mỗi tính năng một module (users, auth, health, ...)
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

Đăng ký theo 2 bước: `register/request-otp` `{ email }` gửi mã OTP 6 số qua mail (email đã đăng ký thì trả 409), rồi `register` `{ email, password, name, otp }` mới tạo tài khoản và trả token. OTP hạn 10 phút, dùng một lần, tối đa 5 lần nhập sai, gửi lại cách nhau 60 giây. Cấu hình SMTP bằng `MAIL_*`.

Mặc định mọi route cần JWT; dùng `@Public()` để mở và `@Roles(Role.ADMIN)` để giới hạn quyền.
Response thành công: `{ success, data, meta? }`; lỗi: `{ success: false, statusCode, message, errors?, path, timestamp, requestId }`.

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
feature/* ─PR→ develop ─PR→ main ─(tag vX.Y.Z tạo tay)→ production
```
| Sự kiện | Kết quả |
|---|---|
| PR vào `develop` / `main` | chạy CI (lint, test, build) |
| Merge vào `develop` | CI + build image + tự deploy staging |
| Merge vào `main` | chỉ chạy CI, không deploy |
| Push tag `vX.Y.Z` | kiểm tra tag thuộc `main`, build image, deploy production (cần duyệt), tạo GitHub Release |

Release:
```bash
git checkout main && git pull
git tag v1.0.0 && git push origin v1.0.0
```
Hotfix: nhánh từ `main` → PR vào `main` → tag. Sau đó merge ngược `main` vào `develop` bằng tay.

### Cấu hình GitHub cần làm tay
- Branch protection cho `develop` và `main`: bắt buộc PR, CI xanh, ≥1 review.
- Tag protection cho `v*`: chỉ maintainer được tạo tag.
- Environments: `staging` (không cần duyệt), `production` (Required reviewers) kèm secrets riêng.
- Bước deploy trong `deploy-staging.yml` và `release.yml` hiện là placeholder (TODO).
