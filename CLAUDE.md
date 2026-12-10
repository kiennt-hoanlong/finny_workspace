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

## Quy tắc cứng cho code React (`finny_fe/src`)

Chi tiết và lý do nằm ở mục 4 của [docs/conventions.md](docs/conventions.md). Phần lớn bảng dưới đã có lint hoặc test chặn. Khi rule báo lỗi thì sửa code: không thêm `eslint-disable`, `@ts-expect-error`, không nới giới hạn trong `eslint.config.mjs`.

Trước khi khai báo hằng số, hàm định dạng, component hay kiểu mới, tìm trong `@finny/shared`, `@mindra-ui`, `@/components/common`, `src/lib` và feature đang sửa. Có rồi thì dùng, không viết bản thứ hai.

| Không viết | Viết |
| --- | --- |
| `role === 'ADMIN'`, `case 'ACTIVE':` | `EUserRole.Admin`, `EPartnerStatus.Active` của `@finny/shared` |
| chữ trong JSX, `placeholder="Tìm"`, chuỗi tiếng Việt trong code | `t('...')`, khoá thêm vào file locale của mọi ngôn ngữ |
| `useState` cho từng field của form | react-hook-form với schema zod trong `schemas.ts` |
| `useState` cùng `useEffect` để giữ một giá trị tính được | tính ngay khi render, phép tính nặng thì `useMemo` |
| chép dữ liệu server vào Zustand hay `useState`; Zustand cho state một màn | TanStack Query giữ dữ liệu server; `useState` cho state của một component |
| `queryKey: ['partners', ...]` ngoài `queries.ts` | key factory: `partnerKeys.list(filter)` |
| `fetch(...)` hay `apiClient(...)` trong component hoặc hook | hàm trong `api.ts` của feature |
| `as any`, `as unknown as X`, `a ?? b ?? c ?? '-'` | sửa kiểu hoặc schema zod |
| mã màu `#22C55E`, `rgb(...)` trong code hoặc CSS | `var(--mindra-*)` |
| `alert()`, `confirm()`, `catch {}` | `Dialog` của mindra-ui; lỗi đọc từ `error` của hook rồi hiện ra |
| `{(() => { ... })()}` trong JSX, ternary lồng nhau, component khai báo trong component | tính phía trên `return`, hoặc tách component |
| page trên 300 dòng, component trên 200 dòng, `hooks.ts` trên 150 dòng | tách component con hoặc hook |
