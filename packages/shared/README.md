# @finny/shared

Kiểu dữ liệu và hằng số thuộc về "hợp đồng" giữa backend và frontend: hình dạng response, giới hạn validate, enum. Viết một lần ở đây để hai bên không lệch nhau.

| File                                                                                     | Nội dung                                                                                                                                                 |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/api-response.ts`                                                                    | `IApiResponse`, `IApiErrorResponse`, `IApiErrorDetail`, `IPaginationMeta`, `REQUEST_ID_HEADER`                                                           |
| `src/api-error.ts`                                                                       | `EApiErrorCode` (mã lỗi), `isApiErrorCode`, `apiErrorCodeForStatus`                                                                                      |
| `src/auth.ts`                                                                            | `ITokenPair`, `PASSWORD_MIN_LENGTH`, `PASSWORD_MAX_LENGTH`, `normalizeEmail`                                                                             |
| `src/user.ts`                                                                            | `EUserRole`, `IUser`                                                                                                                                     |
| `src/partner.ts`                                                                         | Danh bạ đối tác (FIN-03): enum `EPartner*`, `IPartner`, `IPartnerGroup`, các input và query, giới hạn độ dài, `normalizePartnerCode`, `normalizeTaxCode` |
| `src/journal-entry.ts`                                                                   | Bút toán (FIN-13): trạng thái, loại, nguồn, mã các điều sai (`EJournalIssueCode`, `EJournalBlockerCode`) và `IJournalIssue`, giới hạn độ dài             |
| `src/journal-entry-api.ts`                                                               | Thân vào, ra của các route lập nháp và ghi sổ (FIN-13 nhóm G1, G2)                                                                                       |
| `src/journal-rate.ts`                                                                    | Phép tính của dòng ngoại tệ (FIN-13): tỷ giá của dòng, số tiền Việt theo tỷ giá ghi sổ, chi vượt số dư nguyên tệ                                         |
| `src/general-journal-api.ts`                                                             | Thân vào, ra của Sổ Nhật ký chung, thẻ bút toán nháp và đã hủy, lịch sử thay đổi của bút toán (FIN-13 nhóm G4)                                           |
| `src/ledger-api.ts`                                                                      | Thân vào, ra của sổ cái, bảng cân đối số phát sinh, số dư theo đối tượng (FIN-13 nhóm G5)                                                                |
| `src/reconciliation-api.ts`                                                              | Thân vào, ra của Đối soát số dư: lượt đối soát, dòng chênh lệch, đánh dấu đã xử lý, tính lại số dư (FIN-13 nhóm G7)                                      |
| `src/payroll-import-api.ts`                                                              | Thân vào, ra của Lương nhập bù: lần nhập, điều sai của tệp, ghi sổ, hủy (FIN-13 nhóm G8)                                                                 |
| `src/journal-entry-detail.ts`                                                            | Một bút toán như trang chi tiết đọc: kỳ, bút toán liên quan, các thao tác được phép (`EJournalEntryAction`)                                              |
| `src/accounting-overview.ts`, `src/accounting-lookups.ts`                                | Trang Tổng hợp của nhóm Kế toán; danh mục cho ô chọn của form bút toán và ô tìm nhân viên                                                                |
| `src/cash-flow.ts`, `src/ledger-check.ts`, `src/payroll-import.ts`, `src/misa-export.ts` | Enum của dòng tiền, đối soát và kiểm mã sổ, lương nhập bù, xuất sang MISA (FIN-13)                                                                       |
| `src/role-conflict.ts`                                                                   | Các cặp vai trò bị chặn hoặc phải hỏi lại (FIN-01 4.9, 3b, 3c, 3d, 3g): `findRoleConflict`, máy chủ dùng lúc ghi, hộp Gán vai trò dùng lúc chọn          |
| `src/stored-file.ts`                                                                     | `EStoredFilePurpose`: tệp trong kho được tải lên để làm gì (chứng từ bút toán, tệp lương nhập bù, tệp xuất MISA, bằng chứng đối soát)                    |

## Hai bên dùng thế nào

Cả hai import từ `@finny/shared`. Trường `exports` trong `package.json` quyết định mỗi bên nhận bản nào:

- **`finny_fe`** (`import`) nhận thẳng mã nguồn `src/index.ts`. Vite và Vitest tự biên dịch, nên sửa là thấy ngay, không cần build.
- **`finny_be`** (`require`) nhận bản đã build `dist/` (CommonJS). Lần `pnpm install` đầu tiên build sẵn, và `pnpm start:dev` của backend build lại trước khi chạy. Ngoài hai lúc đó, sau khi sửa gói này hoặc `git pull` có thay đổi trong đó, chạy `pnpm --filter @finny/shared build` (`pnpm install` không build lại khi mọi thứ đã cập nhật). Khi sửa nhiều lần liên tiếp thì để `pnpm --filter @finny/shared dev` chạy nền, nó build lại mỗi khi file đổi.

## Quy ước

- Chỉ đưa vào đây thứ mà **cả hai bên** cùng dùng. Thứ chỉ một bên cần thì để ở bên đó.
- Gói không có dependency lúc chạy (không NestJS, React, zod): chỉ có kiểu, hằng số và vài hàm thuần không phụ thuộc gì (như `normalizeEmail`).
- Thêm một mã lỗi: thêm vào `EApiErrorCode`. Backend ném mã đó bằng `AppException`, frontend đổi nó sang câu thông báo. Xem [docs/conventions.md](../../docs/conventions.md).
- Enum viết dạng object `as const` như `EPartnerStatus`, không dùng `enum` của TypeScript. Kiểu của nó là union các giá trị nên so được với enum mà Prisma sinh ra: thêm giá trị ở một bên mà quên bên kia thì `pnpm type-check` của backend báo lỗi.
- Ngày giờ là `string` (ISO 8601), đúng như JSON trả về.

## Scripts

| Lệnh                                  | Mô tả                      |
| ------------------------------------- | -------------------------- |
| `pnpm build`                          | build ra `dist/`           |
| `pnpm dev`                            | build lại mỗi khi file đổi |
| `pnpm type-check`                     | kiểm tra kiểu              |
| `pnpm lint` / `pnpm lint:fix`         | ESLint                     |
| `pnpm prettier` / `pnpm prettier:fix` | Prettier                   |
