# Plan: Hệ thống tài khoản

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu dùng chung: enum loại, tính chất số dư, mức kiểm soát, trạng thái; mã lỗi; kiểu view tài khoản | — | `packages/shared/src/account.ts`, `api-error.ts`, `index.ts` |
| 2 | Quy tắc thuần: cấp, Được hạch toán theo công ty (kể cả 4111), số hiệu con bắt đầu bằng số hiệu cấp trên, mức kiểm soát không lỏng hơn cấp trên, chiều theo dõi thừa hưởng | H02, H07, E05, E06, R10, R15 | `finny_be/src/modules/accounts/account.rules.ts` (+ `.spec.ts`) |
| 3 | Đọc cây theo công ty đang làm việc, tìm bỏ dấu (`unaccent`) giữ cấp trên, các bộ lọc, chi tiết kèm lịch sử thay đổi | H01, H02, H03, H04, E04 | `accounts.service.ts`, `account.view.ts`, `accounts.controller.ts`, `dto/` |
| 4 | Thêm tài khoản con: kiểm 4a, 4b, 4b1, 4c, 4f, 4g; trùng số hiệu chặn bằng unique index, 4b1 kiểm trong `prisma.serializable`; ghi nhật ký | H06, H07, E01, E02, E03, E09, E10, R05–R11 | `accounts.service.ts`, `account-errors.ts`, `test/accounts.e2e-spec.ts` |
| 5 | Sửa: tên, tên tiếng Anh, chiều theo dõi (bật theo xuống con), khoản mục tiền tệ, đặt Khóa ghi sổ; nhật ký giá trị trước và sau | H08, H09, R04 | `accounts.service.ts` |
| 6 | Đổi mức kiểm soát lập tay: quyền Đổi chính sách, kiểm 3b, loại thông báo kiểm soát mới gửi TGĐ | H10, R15, R16 | `accounts.service.ts`, `notifications/notification-kinds.ts`, `account-control-notices.service.ts` |
| 7 | Ngừng dùng, dùng lại, xóa: điều kiện 1b, 2a; ô cấm trả lỗi; `updateMany` có điều kiện trạng thái | H11, H12, H13, E08, R17–R21 | `accounts.service.ts` |
| 8 | Xuất Excel: API trả dòng đang lọc và ghi nhật ký Xuất dữ liệu; tệp dựng ở trình duyệt như FIN-03 | H05, E07, R13, R14 | `accounts.controller.ts`, `finny_fe/src/features/account/account-export-workbook.ts`, `use-account-export.ts` |
| 9 | Phân quyền theo ô FIN-02, công ty ngừng hoạt động chỉ xem, câu riêng cho Quản trị | R01, R02, R03, R12 | `accounts.controller.ts` (`@RequirePermission`), `finny_fe/src/pages/app-layout.tsx` (nhóm menu Danh mục) |
| 10 | Nạp sẵn hệ thống tài khoản: migration dữ liệu sinh từ tệp CSV của BA, chạy lại không trùng | H14, H15, H16, H17, E11 | `finny_be/prisma/migrations/<ngày>_fin02_seed_accounts/`, script sinh SQL |
| 11 | Frontend: feature `account` (api, queries, hooks, schemas), trang cây tài khoản, bảng chi tiết bên phải, biểu mẫu thêm và sửa, hộp xác nhận, khóa locale vi, en | H01–H13, E04, E07, R03, R05 | `finny_fe/src/features/account/`, `finny_fe/src/pages/accounts-page.tsx`, `i18n/locales/*/` |

## Quyết định kỹ thuật
- Nạp sẵn tài khoản bằng migration dữ liệu (như danh mục ngân hàng của FIN-03), vì bản deploy không chạy seed. Tệp mới của BA về sau thì thêm một migration dữ liệu mới, không sửa migration đã merge.
- Việc 10 chờ tệp tài khoản mới (câu hỏi Q1 đến Q3 ở trang câu hỏi gửi BA). Các việc 1 đến 9 và 11 làm trước với dữ liệu test.
- Được hạch toán tính lúc đọc theo công ty, không lưu cột (quyết định 2 của database.md).
- Vai trò Quản trị bị từ chối ở mọi route FIN-02 bằng decorator `RequireAccountingPermission` (đặt cờ từ chối Quản trị sẵn có của `AccessGuard`), nên R02 đúng cả khi người đó giữ vai trò khác có ô Xem.
- Cây đọc cả bảng của công ty đang làm việc rồi lọc ở backend (vài trăm dòng): tìm bỏ dấu bằng hàm `foldSearchText` dùng chung (tách từ phần nhập đối tác FIN-03), không dùng `unaccent` của Postgres.
- `workbook.ts` chuyển từ `features/partner` sang `lib` để FIN-02 và FIN-03 dùng chung.
- "Danh mục" trên menu (`/catalogs`) mở danh mục đầu tiên người dùng được xem: Hệ thống tài khoản, rồi Đối tác.
- Một số câu báo đặc tả chưa có chữ, dev tự đặt (cần BA xác nhận): số hiệu có chữ cái (R06), số hiệu quá 20 chữ số, tên quá 255 ký tự, thiếu Tính chất số dư, thêm con dưới tài khoản Ngừng dùng (R19), trạng thái vừa bị người khác đổi (R20, R21).
- Giới hạn đã biết của 6b: nhật ký Xuất dữ liệu ghi khi API trả dòng, trước khi trình duyệt ghi tệp (như FIN-03). Nếu ghi tệp lỗi thì đã có dòng nhật ký.
