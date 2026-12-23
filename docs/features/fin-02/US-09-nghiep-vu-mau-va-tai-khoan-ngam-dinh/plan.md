# Plan: Nghiệp vụ mẫu và tài khoản ngầm định

Điều kiện bắt đầu: nhánh của story phải có code của US-06 (hạng mục chi phí, đang ở `feature/TASK-1222/hang-muc-chi-phi`) và US-08 (loại chứng từ, chưa commit ở worktree `task-1224`). Trước `/work`: commit US-08, rồi rebase nhánh `feature/TASK-1225/nghiep-vu-mau-tai-khoan-ngam-dinh` lên nhánh có cả hai. Thiếu hai story này thì không có ô chọn loại chứng từ, hạng mục chi phí và không có PKT để nạp sẵn.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu, hằng số dùng chung: cách tính số tiền, loại nghiệp vụ, vai trò dòng, bên; giới hạn độ dài; mã lỗi 4a đến 4e, 2a, 2b, 3a, hai mã 1c mới; hai module trong danh mục quyền nếu chưa có | — | `packages/shared/src/sample-entry.ts`, `default-account.ts`, `api-error.ts`, `index.ts` |
| 2 | Migration: unique mã nghiệp vụ mẫu không phân biệt hoa thường; nạp sẵn 56 nghiệp vụ, 87 dòng từ tệp CSV (bỏ qua mã đã có) | H23, R06 | `finny_be/prisma/migrations/<mới>/migration.sql`, `prisma/schema.prisma`, `prisma/seed-data/nap-san-nghiep-vu-mau.csv`, `test/sample-entries-seed.e2e-spec.ts` |
| 3 | Backend đọc nghiệp vụ mẫu: danh sách có lọc, tìm không dấu theo mã, tên, từ khóa, số hiệu tài khoản, phân trang 50, sắp cột; chi tiết; mã kế tiếp | H01, H03, H10, H11, E02, E12, E13, E15, R25 | `finny_be/src/modules/sample-entries/` (module, controller, `sample-entry-reads.service.ts`, `sample-entry.view.ts`, `dto/`) |
| 4 | Backend thêm, sửa nghiệp vụ mẫu: kiểm theo thứ tự 4d, 4e, 4a, 4b, 4c; ký tự của mã; tài khoản dùng chung Đang dùng; loại chứng từ, hạng mục Đang dùng; `expectedUpdatedAt`; nhật ký | H04, H05, H21, H22, E01, E03–E05, E07, E08, E22, E25, R01–R18, R22–R24, R26, R27, R29, R47 | `sample-entry.rules.ts`, `sample-entry-writes.service.ts`, `sample-entry.errors.ts`, `dto/sample-entry.dto.ts`, `test/sample-entries.e2e-spec.ts` |
| 5 | Backend ngừng dùng, dùng lại, xóa nghiệp vụ mẫu (2a, 2b gồm bút toán và dòng nối lưu chuyển tiền) | H06, H07, H09, E06, E09, E10, E14, R19–R21, R28 | `sample-entry-status.service.ts`, `test/sample-entries.e2e-spec.ts` |
| 6 | Kiểm lại gợi ý định khoản của FIN-13 sau khi ngừng dùng, dùng lại (không sửa code FIN-13) | H08, E06 | `finny_be/test/sample-entries.e2e-spec.ts` |
| 7 | Backend tài khoản ngầm định: danh sách (riêng trước chung, lọc), thêm, sửa, ngừng dùng, dùng lại; QT-04; trùng tổ hợp 3a; không có lệnh xóa; nhật ký trước và sau | H12–H18, E16–E21, E26, E27, R30–R43 | `finny_be/src/modules/default-accounts/` (module, controller, reads, writes, rules, errors, view, `dto/`), `test/default-accounts.e2e-spec.ts` |
| 8 | Chặn ngừng dùng tài khoản khi nghiệp vụ mẫu hoặc tài khoản ngầm định Đang dùng còn gắn (1c); xóa bị chặn (3a) | H19, H20, E23–E25, R44, R45 | `finny_be/src/modules/accounts/account-catalog-use.rules.ts` (mới), `account-status.service.ts`, `account-errors.ts`, `test/accounts.e2e-spec.ts` |
| 9 | Frontend nghiệp vụ mẫu: mục ở trang Danh mục, danh sách, lọc, tìm, chi tiết, biểu mẫu thêm và sửa có bảng dòng định khoản, hộp ngừng dùng, xóa, câu báo | H01–H07, H09–H11, H21, H22, E01–E05, E08, E11–E15, E30, R01–R12, R19, R20, R22–R25, R27, R46, R47 | `finny_fe/src/features/sample-entry/`, `pages/sample-entries-page.tsx`, `constants/paths.ts`, `constants/catalog-entries.ts`, `router.tsx`, `locales/vi`, `locales/en` |
| 10 | Frontend tài khoản ngầm định: mục ở trang Danh mục, danh sách, lọc, hộp thêm và sửa (Phạm vi Riêng cố định pháp nhân, lọc ô tài khoản theo phạm vi), ngừng dùng, dùng lại | H02, H12–H18, E11, E17–E21, E26–E30, R30–R33, R37, R43 | `finny_fe/src/features/default-account/`, `pages/default-accounts-page.tsx`, các file dùng chung như việc 9 |
| 11 | Frontend Hệ thống tài khoản: hiện câu 1c cho hai nguồn mới | H19, H20, E24 | `finny_fe/src/features/account/` (bảng chữ lỗi), `locales/vi`, `locales/en` |
| 12 | Khóa mã khi sửa nghiệp vụ nạp sẵn hoặc đã được dùng (issue #59): ô Mã chỉ xem, lệnh đổi mã gửi thẳng bị từ chối bằng câu QT-93 h; câu báo theo khuôn của đặc tả bản fe3109e (4a nêu mã, MSG-CHUNG-54, mục Ngừng dùng nêu mã) | H24, E31, R48, R05, R13, R15, R17, R34, R36 | `sample-entry.rules.ts`, `sample-entry-writes.service.ts`, `default-account.rules.ts`, `sample-entry-form-fields.tsx`, `locales/vi`, `locales/en`, `test/sample-entries.e2e-spec.ts` |
| 13 | Sửa lỗi `/release` tìm ra: giới hạn dung lượng lệnh lưu nghiệp vụ mẫu (100 dòng, 1.000 ký tự); bút toán ghi cùng lúc nghiệp vụ mẫu bị xóa thì bị từ chối, không trả 500 (sửa ở module bút toán của FIN-13 vì khóa phải nằm trong giao dịch ghi bút toán); ô Mã không nhận ký tự lạ khi gõ, dùng chung với hạng mục chi phí; câu báo khi đã chuyển pháp nhân; bề rộng hộp thoại | E22, E09, R12, E29 | `packages/shared/src/sample-entry.ts`, `finny_be/src/common/http/json-body.ts`, `finny_be/src/modules/journal/journal-entry-check.service.ts`, `test/journal-overlap.e2e-spec.ts`, `finny_fe/src/lib/typed-code.ts`, `sample-entry-error-text.ts`, `default-account-error-text.ts`, `sample-entry.module.css` |

## Quyết định kỹ thuật

- Nạp sẵn bằng migration SQL sinh từ tệp CSV, `ON CONFLICT (code) DO NOTHING`, như cách nạp hệ thống tài khoản; không nạp ở seed để môi trường nào cũng có.
- Sửa nghiệp vụ mẫu thay cả bộ dòng trong một giao dịch `prisma.serializable` (xóa dòng cũ, ghi dòng mới), kèm điều kiện `updatedAt` khớp `expectedUpdatedAt`.
- Trùng mã (4a) và trùng tổ hợp (3a) dựa vào unique index, bắt lỗi P2002; không đọc trước rồi ghi.
- Xóa nghiệp vụ mẫu dựa vào khóa ngoại Restrict của bút toán và dòng nối, đổi lỗi khóa ngoại thành câu 2b; cờ nạp sẵn kiểm bằng `deleteMany` có điều kiện.
- E25: lệnh thêm, sửa nghiệp vụ mẫu và lệnh ngừng dùng tài khoản cùng chạy ở mức serializable để một trong hai bị từ chối.
- Tài khoản ngầm định không có `expectedUpdatedAt`: mục 2.3 dòng 6 không liệt kê 4.12.
- Giới hạn nội bộ đặc tả không nêu: từ khóa, diễn giải, diễn giải dòng 1.000 ký tự; tối đa 100 dòng định khoản một nghiệp vụ.
- Hai quy tắc 1c của nguồn tiền và hạng mục chi phí đang ở hai file riêng; hai nguồn mới gom vào một file `account-catalog-use.rules.ts`, không sửa hai file cũ.
- Không có đường xóa tài khoản ngầm định và không có bước 4 của 4.12 (điền sẵn khi lập chứng từ): khác biểu đồ #21 ở nhánh "phân hệ lập chứng từ hỏi tài khoản", theo `out_of_scope` của story.
- Issue #55 đến #59 của finny-tai-lieu-ba đã có câu trả lời của BA (22/12/2026); #59 đổi từ không khóa sang khóa mã, làm ở việc 12.
- Module chỉ đọc bảng của chính nó; module khác đọc qua service được export và truyền `tx` để ở cùng giao dịch (`AccountLinksService`, `findLinkFact`, `findUsingAccount`).
