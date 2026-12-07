# CLAUDE.md

Monorepo pnpm của Finny: `finny_be` (NestJS + Prisma), `finny_fe` (React + Vite, có server Hono trong `server/`), `packages/shared` (`@finny/shared`: kiểu và hằng số hai bên cùng dùng).

**Đọc [docs/conventions.md](docs/conventions.md) trước khi viết code.** Đó là nguồn chính cho quy ước đặt tên, hợp đồng API và luồng xử lý. File này chỉ nhắc các điểm dễ sai nhất.

## Lệnh

```bash
pnpm install                          # cả workspace
pnpm --filter @finny/shared build     # bắt buộc sau khi sửa packages/shared: backend đọc bản đã build
pnpm --filter finny-be start:dev
pnpm --filter finny_fe dev
```

Trong từng app: `pnpm lint`, `pnpm prettier`, `pnpm type-check`, `pnpm test` (frontend: `pnpm test:ci` để chạy một lần, thêm `pnpm i18n:check`). Chạy đủ các lệnh này trước khi báo xong việc.

Sửa auth, users, schema Prisma hoặc migration thì chạy thêm test e2e của backend (Postgres và Redis thật, cổng riêng):

```bash
docker compose -f docker-compose.test.yml up -d --wait
pnpm --filter finny-be test:e2e
```

## Quy tắc cứng

- Tên kiểu: `I` cho interface, `T` cho type, `E` cho enum. Enum là object `as const` trong `@finny/shared`.
- Lỗi nghiệp vụ ở backend: `AppException(status, EApiErrorCode.X, message)`. Thêm mã mới vào `packages/shared/src/api-error.ts`. Frontend rẽ nhánh theo `code` bằng `hasErrorCode`, không theo `message`.
- Backend: Controller → Service → Prisma. Service trả view có `select` liệt kê cột, không trả nguyên model. `passwordHash` chỉ đọc qua `UserCredentialsService`, bảng `sessions` chỉ qua `SessionsService`.
- Backend: không "đọc, kiểm tra, rồi ghi" bằng các câu lệnh rời. Dùng unique index, `updateMany` có điều kiện, hoặc `prisma.serializable(tx => ...)` (trong callback chỉ dùng `tx`, không gọi ra ngoài database). Quy tắc kiểu này phải có test e2e.
- Backend: migration phải để bản backend ngay trước đó chạy tiếp được (xoá hay đổi tên cột chia làm hai release). Không sửa migration đã merge. Xem [docs/operations.md](docs/operations.md).
- Mọi lời gọi ra ngoài process có thời gian chờ. Không tự gửi lại lệnh ghi khi hết thời gian chờ; frontend không đặt `retry` cho mutation.
- Backend: email trong DTO dùng `@EmailField()`. Route trả body có `@ApiEnvelope` và `@ApiErrors`.
- Frontend: component → `hooks.ts` → `queries.ts` → `api.ts` → `apiClient`. Response nào cũng truyền schema zod vào `apiClient`.
- Frontend: import theo một chiều `pages → features → components → lib`. Dùng feature qua `@/features/<tên>`. `server/` chỉ lấy `@/lib/<file>` và `@/features/<tên>/schemas` từ `src/`.
- Chữ hiện cho người dùng nằm trong file locale của mọi ngôn ngữ. Style dùng CSS Modules, repo không có Tailwind.
- Comment và commit bằng tiếng Anh (Conventional Commits). README và mô tả PR bằng tiếng Việt.
