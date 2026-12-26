# Finny workspace

Monorepo gồm backend, frontend và gói dùng chung của Finny, quản lý bằng **pnpm workspace**: một `pnpm-lock.yaml` ở thư mục gốc cho tất cả.

| Thư mục | Mô tả |
| --- | --- |
| [`finny_be/`](finny_be) | Backend NestJS + Prisma + Redis |
| [`finny_fe/`](finny_fe) | Frontend React (Vite) + server Node nhỏ cho `/api/*` |
| [`packages/shared/`](packages/shared) | `@finny/shared`: kiểu dữ liệu và hằng số mà backend và frontend dùng chung |

Mỗi app vẫn có `package.json`, ESLint, Prettier và Dockerfile riêng. Xem README trong từng thư mục để biết cách chạy.

Quy ước viết code (đặt tên, hợp đồng API, luồng xử lý ở backend và frontend): [docs/conventions.md](docs/conventions.md).

Deploy, rollback, sao lưu và khôi phục database, quy tắc cho migration: [docs/operations.md](docs/operations.md).

## Yêu cầu

- Node 24+ (xem `.nvmrc`).
- pnpm 12. Chạy `corepack enable` một lần, sau đó lệnh `pnpm` tự dùng đúng phiên bản ghi ở `packageManager` trong `package.json`. Nếu máy đang có pnpm 10 cài toàn cục (ví dụ qua Homebrew) thì bản đó không tự chuyển sang bản 12 được: nâng nó lên, hoặc gõ `corepack pnpm ...` thay cho `pnpm ...`.

## Làm việc trong workspace

```bash
pnpm install                        # cài cả workspace, bật git hooks, build packages/shared lần đầu
pnpm --filter finny-be start:dev    # hoặc: cd finny_be && pnpm start:dev
pnpm --filter finny_fe dev          # hoặc: cd finny_fe && pnpm dev
```

- **Gói dùng chung** ([`packages/shared`](packages/shared)): frontend đọc thẳng mã nguồn, backend đọc bản đã build. Sau khi sửa gói này, hoặc `git pull` có thay đổi trong đó, chạy `pnpm --filter @finny/shared build` để backend thấy bản mới (`pnpm start:dev` của backend tự làm việc này trước khi chạy).
- **Thêm dependency:** chạy trong thư mục của app (`cd finny_fe && pnpm add <tên>`), lockfile ở thư mục gốc tự cập nhật. Package nào cần chạy script lúc cài thì khai trong `allowBuilds` của `pnpm-workspace.yaml`.
- **Git hooks** (`.husky/`): `pre-commit` chạy `lint-staged` của package có file staged; `commit-msg` chạy commitlint (`<type>(<scope>): <subject>`).
- **Test e2e của backend** chạy trên Postgres và Redis thật, dựng bằng `docker-compose.test.yml` ở cổng riêng (55432, 56379) nên không đụng database dev hay Redis sẵn có trên máy: `docker compose -f docker-compose.test.yml up -d --wait`, rồi `pnpm --filter finny-be test:e2e`.
- **CI** (`.github/workflows/be-ci.yml`, `fe-ci.yml`): chạy khi file của app tương ứng thay đổi. Thay đổi ở `packages/shared`, lockfile hoặc `package.json` gốc thì chạy cả hai. Ngoài lint, test và build, CI của backend áp migration lên database trống, so với `schema.prisma` và chạy test e2e; cả hai CI quét lỗ hổng của dependency (`pnpm audit`).
- **Deploy dev** (`deploy-dev.yml`): push vào `develop` thì chạy CI, build image của app có thay đổi rồi deploy lên máy dev. Các bước nằm trong `_build-images.yml` và `_deploy.yml`. Trước khi đổi bản, database được sao lưu; health check không qua thì tự quay về bản trước.
- **Release:** backend dùng tag `be-vX.Y.Z` (`be-release.yml`, bước deploy production còn là placeholder). Frontend chưa có workflow release.
- **Docker image:** build từ thư mục gốc, vì lockfile và `packages/shared` nằm ở đó: `docker build -f finny_be/Dockerfile .` (tương tự với `finny_fe`). Môi trường dev dùng `<IMAGE_PREFIX>finny_be` và `<IMAGE_PREFIX>finny_fe` trên Artifact Registry; release backend đẩy lên `ghcr.io/<owner>/<repo>/be`.
- **`.claude/`:** bộ công cụ Claude Code của dự án (quy trình `/spec`, `/plan`, `/work`, `/release`, rules, skill, bài học trong `.claude/skills/03-work/lessons.md`), commit chung trong repo. Cài đặt cá nhân để ở `.claude/settings.local.json` (không commit).
- **`harness.db`, `chrome-profile/`:** công cụ cục bộ, không commit.
