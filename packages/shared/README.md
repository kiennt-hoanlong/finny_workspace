# @finny/shared

Kiểu dữ liệu và hằng số thuộc về "hợp đồng" giữa backend và frontend: hình dạng response, giới hạn validate, enum. Viết một lần ở đây để hai bên không lệch nhau.

| File                  | Nội dung                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/api-response.ts` | `IApiResponse`, `IApiErrorResponse`, `IPaginationMeta`, `REQUEST_ID_HEADER`                                                                              |
| `src/api-error.ts`    | `EApiErrorCode` (mã lỗi), `isApiErrorCode`, `apiErrorCodeForStatus`                                                                                      |
| `src/auth.ts`         | `ITokenPair`, `PASSWORD_MIN_LENGTH`, `PASSWORD_MAX_LENGTH`, `normalizeEmail`                                                                             |
| `src/user.ts`         | `EUserRole`, `IUser`                                                                                                                                     |
| `src/product.ts`      | `EProductStatus`, `IProduct`, `ICreateProductInput`, giới hạn độ dài tên và ô tìm kiếm                                                                   |
| `src/partner.ts`      | Danh bạ đối tác (FIN-03): enum `EPartner*`, `IPartner`, `IPartnerGroup`, các input và query, giới hạn độ dài, `normalizePartnerCode`, `normalizeTaxCode` |

## Hai bên dùng thế nào

Cả hai import từ `@finny/shared`. Trường `exports` trong `package.json` quyết định mỗi bên nhận bản nào:

- **`finny_fe`** (`import`) nhận thẳng mã nguồn `src/index.ts`. Vite và Vitest tự biên dịch, nên sửa là thấy ngay, không cần build.
- **`finny_be`** (`require`) nhận bản đã build `dist/` (CommonJS). Lần `pnpm install` đầu tiên build sẵn, và `pnpm start:dev` của backend build lại trước khi chạy. Ngoài hai lúc đó, sau khi sửa gói này hoặc `git pull` có thay đổi trong đó, chạy `pnpm --filter @finny/shared build` (`pnpm install` không build lại khi mọi thứ đã cập nhật). Khi sửa nhiều lần liên tiếp thì để `pnpm --filter @finny/shared dev` chạy nền, nó build lại mỗi khi file đổi.

## Quy ước

- Chỉ đưa vào đây thứ mà **cả hai bên** cùng dùng. Thứ chỉ một bên cần thì để ở bên đó.
- Gói không có dependency lúc chạy (không NestJS, React, zod): chỉ có kiểu, hằng số và vài hàm thuần không phụ thuộc gì (như `normalizeEmail`).
- Thêm một mã lỗi: thêm vào `EApiErrorCode`. Backend ném mã đó bằng `AppException`, frontend đổi nó sang câu thông báo. Xem [docs/conventions.md](../../docs/conventions.md).
- Enum viết dạng object `as const` như `EProductStatus`, không dùng `enum` của TypeScript. Kiểu của nó là union các giá trị nên so được với enum mà Prisma sinh ra: thêm giá trị ở một bên mà quên bên kia thì `pnpm type-check` của backend báo lỗi.
- Ngày giờ là `string` (ISO 8601), đúng như JSON trả về.

## Scripts

| Lệnh                                  | Mô tả                      |
| ------------------------------------- | -------------------------- |
| `pnpm build`                          | build ra `dist/`           |
| `pnpm dev`                            | build lại mỗi khi file đổi |
| `pnpm type-check`                     | kiểm tra kiểu              |
| `pnpm lint` / `pnpm lint:fix`         | ESLint                     |
| `pnpm prettier` / `pnpm prettier:fix` | Prettier                   |
