# Finny workspace

Monorepo gồm backend và frontend của Finny.

| Thư mục | Mô tả | Package manager | Node |
| --- | --- | --- | --- |
| [`finny_be/`](finny_be) | Backend NestJS + Prisma + Redis | pnpm | 22 |
| [`finny_fe/`](finny_fe) | Frontend React (Vite) + server Node nhỏ cho `/api/*` | npm | 24 |

Mỗi thư mục là một project độc lập (có `package.json`, lockfile, ESLint, Prettier, Dockerfile riêng). Xem README trong từng thư mục để biết cách chạy.

## Làm việc trong workspace

```bash
npm install                         # root: cài husky + commitlint (git hooks)
(cd finny_be && pnpm install)
(cd finny_fe && npm install)
```

- **Git hooks** (`.husky/`): `pre-commit` chạy `lint-staged` của package có file staged; `commit-msg` chạy commitlint (`<type>(<scope>): <subject>`).
- **CI** (`.github/workflows/be-ci.yml`, `fe-ci.yml`): chỉ chạy khi file của package tương ứng thay đổi.
- **Deploy dev** (`deploy-dev.yml`): push vào `develop` thì chạy CI, build image của app có thay đổi rồi deploy lên máy dev. Các bước nằm trong `_build-images.yml` và `_deploy.yml`.
- **Release:** backend dùng tag `be-vX.Y.Z` (`be-release.yml`, bước deploy production còn là placeholder). Frontend chưa có workflow release.
- **Docker image:** môi trường dev dùng `<IMAGE_PREFIX>finny_be` và `<IMAGE_PREFIX>finny_fe` trên Artifact Registry; release backend đẩy lên `ghcr.io/<owner>/<repo>/be`.
- **`.claude/`, `harness.db`, `chrome-profile/`:** công cụ cục bộ, không commit.
