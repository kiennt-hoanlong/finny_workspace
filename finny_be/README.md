# Finny BE

NestJS + TypeScript + PostgreSQL.

## Yêu cầu
- Node 24+ (xem `.nvmrc` ở thư mục gốc)
- pnpm 12 (`corepack enable`, xem [README gốc](../README.md))
- Redis 7 trở lên, cho bộ đếm rate limit (docker compose của repo đã dùng `redis:7-alpine`)

## Bắt đầu
```bash
cp .env.example .env
docker compose up -d        # chạy ở thư mục gốc monorepo: Postgres + Redis + Mailpit (mail: http://localhost:8025)
pnpm install                # cài cả workspace, build packages/shared lần đầu
pnpm db:deploy              # áp migration
pnpm db:seed                # tạo admin (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD)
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
  mail/            # MailService (gửi email)
  modules/         # mỗi tính năng một module (auth, sessions, users, partners, health)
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
| `POST /api/v1/auth/login`, `/refresh` | public |
| `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | đã đăng nhập |
| `GET /api/v1/auth/companies`, `POST /api/v1/auth/active-company` `{ companyId }` | đã đăng nhập |
| `POST /api/v1/auth/change-password` `{ currentPassword, newPassword }` | đã đăng nhập, kể cả bằng mật khẩu tạm. Đổi xong thì mọi phiên kết thúc |
| `GET /api/v1/me/profile`, `PATCH /api/v1/me/profile` `{ phone, defaultCompanyId }`, `DELETE /api/v1/me/sessions/:id` | đã đăng nhập, không cần ô quyền nào |
| `/api/v1/users` (tạo, xem, sửa; phân trang `?page=&limit=`) | ô quyền FIN-01 |
| `GET /api/v1/partners?page=&limit=&q=&taxCode=&kind=&status=&isCustomer=&isSupplier=&groupId=`, `GET /api/v1/partners/:id` | đã đăng nhập |
| `POST /api/v1/partners`, `PATCH /api/v1/partners/:id` (không sửa mã, không sửa đối tác đã gộp) | đã đăng nhập |
| `GET /api/v1/partners/duplicates?page=&limit=` (các mã số thuế có từ hai đối tác chưa gộp trở lên), `POST /api/v1/partners/:id/merge` (gộp `sourceIds` vào đối tác `:id`) | đã đăng nhập |
| `GET /api/v1/partner-groups?page=&limit=&q=&isActive=`, `POST /api/v1/partner-groups`, `PATCH /api/v1/partner-groups/:id` | đã đăng nhập |
| `GET /api/health` | public |

Không có tự đăng ký: tài khoản do quản trị viên tạo (`POST /users`), tài khoản đầu tiên đến từ seed. Không có route xoá người dùng, vì nhật ký truy cập giữ tham chiếu tới người đã thao tác.

Mặc định mọi route cần JWT; dùng `@Public()` để mở.

### Cài đặt ban đầu và email thông báo
- `node dist/setup.js --data <tệp>` tạo dữ liệu ban đầu của FIN-01 (công ty, phòng ban, tài khoản, vai trò, ma trận quyền) và gửi mật khẩu tạm. Chạy tay một lần trên server; cách chạy ở [docs/operations.md](../docs/operations.md) mục 8.
- Email bảo mật và thông báo kiểm soát được gửi ngay sau khi thay đổi đã lưu (`NotificationsService`); bảng `notification_outbox` ghi trạng thái từng tin. Mật khẩu tạm chỉ có trong email, không lưu và không gửi lại.

### Phân quyền
- Giới hạn một route bằng `@RequirePermission(module, action)`: một ô của ma trận quyền. Danh mục ô nằm ở `PERMISSION_CATALOGUE` trong `@finny/shared` và được đồng bộ vào bảng `permissions` mỗi lần khởi động. Việc đồng bộ chỉ thêm ô, không xóa: gỡ một ô khỏi database phải làm bằng migration.
- Quyền của người gọi là tổng các ô đang bật của những vai trò người đó giữ tại pháp nhân đang làm việc của phiên. Quyền được đọc lại ở mỗi request, nên đổi ma trận có hiệu lực ngay. Việc khác Xem trên một phân hệ cần thêm ô Xem của phân hệ đó.
- Thiếu quyền trả `PERMISSION_DENIED` và ghi một dòng nhật ký Bị từ chối.
- Request ghi tới route có ô quyền phải gửi header `x-company-id` là pháp nhân lúc mở biểu mẫu. Khác pháp nhân của phiên thì trả `WORKING_COMPANY_CHANGED`; pháp nhân đang ngừng hoạt động thì trả `COMPANY_INACTIVE`.
- `POST /auth/active-company` đổi pháp nhân đang làm việc của phiên, chỉ khi người dùng còn vai trò ở đó (`NO_ROLE_AT_COMPANY` nếu không).
- Việc nhạy cảm gắn `@ConfirmPassword()`: người gọi gửi mật khẩu của chính mình trong header `x-confirm-password`, mã hóa phần trăm (`encodeConfirmPassword` trong `@finny/shared`, tức `encodeURIComponent`) vì header không chứa được ký tự có dấu. Sai thì trả `PASSWORD_CONFIRMATION_WRONG` và được đếm chung với đăng nhập sai.

### Phiên đăng nhập
- Mỗi lần đăng nhập tạo một phiên (bảng `sessions`), nên một tài khoản đăng nhập được trên nhiều thiết bị và đăng xuất ở thiết bị này không ảnh hưởng thiết bị khác.
- Mỗi request có JWT đều tra phiên trong database. Phiên đã kết thúc là access token của nó hết dùng được ngay, không chờ hết hạn, và quyền (`role`) luôn là quyền hiện tại của user.
- Refresh token dùng một lần: `refresh` trả cặp token mới và token cũ hết hiệu lực. Gửi lại một refresh token đã dùng thì phiên đó bị kết thúc (`INVALID_REFRESH_TOKEN`), vì token có thể đã lộ. Hai lệnh refresh cùng một token thì nhiều nhất một lệnh thành công; phía gọi phải tự xếp hàng các lần refresh (frontend làm việc này trong `api-client.ts`).
- Phiên hết hạn sau `SESSION_MAX_HOURS` giờ kể từ lúc đăng nhập, hoặc sau `SESSION_IDLE_MINUTES` phút không có request, tuỳ mốc nào tới trước. Đổi refresh token không kéo dài phiên.
- Phiên kết thúc tại chỗ (`endedAt`, `endReason`), không bị xoá, để màn hình rà soát phiên xem lại được.
- Khi đăng nhập, phiên nhận pháp nhân đang làm việc: pháp nhân mặc định của người dùng, hoặc pháp nhân đang hoạt động đầu tiên theo mã mà người đó có vai trò. Người chưa có vai trò hoặc đã nghỉ việc có phiên không có pháp nhân.
- Đăng nhập bằng mật khẩu tạm thì mọi route trả `PASSWORD_CHANGE_REQUIRED`, trừ route gắn `@AllowTemporaryPassword()` (`/auth/me`, `/auth/logout`, `/auth/change-password`).

### Đăng nhập sai và khoá tạm
- Số lần sai được đếm theo cặp email và địa chỉ IP, trong bảng `login_failure_counters`, kể cả email không có tài khoản. Bộ đếm không tự hết hạn; nó về 0 khi đăng nhập thành công từ IP đó hoặc khi hết thời gian khoá.
- Sai `LOGIN_MAX_ATTEMPTS` lần liên tiếp thì cặp đó bị khoá `LOGIN_LOCK_MINUTES` phút. Lần sai gây khoá trả `LOGIN_LOCK_STARTED`, các lần sau trả `LOGIN_LOCKED`; cả hai kèm `retryAfterSeconds`.
- Lượt thử được giữ chỗ trước khi kiểm mật khẩu, nên gửi dồn nhiều request cùng lúc cũng không thử được quá số lần cho phép.
- Mỗi lần thử ghi một dòng vào `login_attempts`. Email sai dạng hoặc dài quá 254 ký tự được ghi là "không hợp lệ" và trả lời giống sai mật khẩu.
- Lần khoá được lưu cùng một dòng nhật ký Khóa tạm và một tin báo chủ tài khoản trong `notification_outbox` (nhiều nhất một tin mỗi giờ cho một tài khoản).

Quy tắc của `/api/v1/users`:
- Response chỉ gồm `id`, `email`, `name`, `role`, `emailVerifiedAt`, `createdAt`, `updatedAt`.
- Đổi mật khẩu hoặc đổi quyền một user thì mọi phiên của user đó kết thúc ngay, cả access token đã cấp.
- Không hạ quyền admin cuối cùng (`LAST_ADMIN`). Quy tắc admin cuối cùng chạy trong transaction serializable, nên hai lệnh hạ quyền hai admin cuối đến cùng lúc thì một lệnh bị từ chối.

## Response và mã lỗi
Thành công: `{ success: true, data, meta? }`. Lỗi: `{ success: false, statusCode, code, message, errors?, retryAfterSeconds?, path, timestamp, requestId }`.

`code` cho biết lý do, để phía gọi rẽ nhánh. Danh sách đầy đủ ở `EApiErrorCode` trong [`packages/shared/src/api-error.ts`](../packages/shared/src/api-error.ts).

| `code` | Status | Khi nào |
|---|---|---|
| `VALIDATION_FAILED` | 400 | body hoặc query sai; `errors` liệt kê từng trường |
| `INVALID_CREDENTIALS` | 401 | sai email hoặc mật khẩu |
| `INVALID_REFRESH_TOKEN` | 401 | refresh token sai, đã dùng hoặc đã bị thu hồi |
| `LOGIN_LOCK_STARTED`, `LOGIN_LOCKED` | 429 | lần sai vừa gây khoá tạm, và các lần thử trong lúc khoá; `retryAfterSeconds` cho biết còn bao lâu |
| `ACCOUNT_LOCKED`, `TEMPORARY_PASSWORD_EXPIRED` (và bản `_ADMINISTRATOR`) | 403 | mật khẩu đúng nhưng tài khoản đã khoá, hoặc mật khẩu tạm quá hạn |
| `PASSWORD_CHANGE_REQUIRED` | 403 | đang dùng mật khẩu tạm, phải đổi mật khẩu trước |
| `PERMISSION_DENIED`, `COMPANY_INACTIVE` | 403 | thiếu ô quyền; ghi vào pháp nhân đang ngừng hoạt động |
| `NO_ROLE_AT_COMPANY`, `WORKING_COMPANY_CHANGED` | 409 | chuyển sang pháp nhân không có vai trò; request ghi mang pháp nhân khác pháp nhân của phiên |
| `PASSWORD_CONFIRMATION_REQUIRED`, `PASSWORD_CONFIRMATION_WRONG` | 403 | việc nhạy cảm thiếu mật khẩu hỏi lại, hoặc mật khẩu sai |
| `RATE_LIMITED` | 429 | vượt rate limit |
| `EMAIL_TAKEN` | 409 | email đã có tài khoản |
| `LAST_ADMIN` | 409 | xem quy tắc của `/users` ở trên |
| `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `UPSTREAM_UNAVAILABLE`, `INTERNAL_ERROR` | theo status | lỗi không có mã riêng nhận mã theo status |

`requestId` lấy từ header `x-request-id` nếu phía gọi gửi (server của frontend luôn gửi), nên một id tìm được log ở cả hai server. Mã truy vết trên dòng nhật ký truy cập thì khác: backend tự sinh cho mỗi request, không lấy từ header.

Quy ước viết code (luồng controller → service, cách ném lỗi, DTO, Swagger): xem [docs/conventions.md](../docs/conventions.md).

## Rate limit và IP của client
Rate limit đếm theo IP của client (`req.ip`): mọi route dùng chung `THROTTLE_LIMIT` request mỗi `THROTTLE_TTL_MS`; riêng `login` là `AUTH_THROTTLE_LIMIT` request mỗi phút.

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
