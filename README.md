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
- **CI/CD** (`.github/workflows/`): `be-*.yml` và `fe-*.yml`, chỉ chạy khi file của package tương ứng thay đổi.
- **Tag release:** backend `be-vX.Y.Z`, frontend `fe-vX.Y.Z`.
- **Docker image:** `ghcr.io/<owner>/<repo>/be` và `.../fe`.
- **`.claude/`, `harness.db`, `chrome-profile/`:** công cụ cục bộ, không commit.
