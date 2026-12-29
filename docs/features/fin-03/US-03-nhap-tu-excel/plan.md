# Plan: Nhập danh bạ đối tác từ Excel

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Chọn thư viện đọc và ghi tệp xlsx trong trình duyệt (P0-T11, `a364150`): `read-excel-file` 9.3.20, `write-excel-file` 4.1.1, thêm `fflate` để tìm công thức trong tệp; `pnpm audit --prod --audit-level high` không báo gì | H01, H10, R01, R02 | `finny_fe/package.json` |
| 2 | Hợp đồng nhập Excel (`4b09631`, `366c6a2`, `b064c50`): kiểu dùng chung của lượt nhập và dòng, 21 cột của tệp, lý do của dòng, giới hạn 5.000 dòng, 5 MB và 32 MiB, mã lỗi; `lastRowNumber` và bộ lọc `hasPending`; lớp dữ liệu của frontend và dữ liệu giả | E03, E06, R03, R04 | `packages/shared/src/partner-import.ts`, `api-error.ts`, `finny_fe/src/features/partner/api.ts`, `queries.ts`, `schemas.ts`, `use-partner-imports.ts`, `finny_fe/src/test-utils/msw/*` |
| 3 | Máy chủ nhập (P0-T12, `b1647f9`, PR #28): bảng lượt nhập và dòng của lượt; `POST /partner-imports` lưu các dòng rồi trả lời ngay; phần chạy nền kiểm từng dòng theo thứ tự bước 4; các route đọc lượt nhập, dòng, mã tự cấp, dòng lỗi, dòng chờ chọn; `POST /partner-import-rows/:id/resolve` cho ba nút; route nhập nhận lệnh tới 32 MiB | H02, H04 đến H08, E01 đến E07, E09, E10, R04 đến R06, R10 | `finny_be/prisma/schema.prisma`, migration `20261210110000_fin03_partner_imports`, `finny_be/src/modules/partners/partner-import*.ts`, `partner-imports.*`, `dto/*partner-import*`, `finny_be/src/common/http/json-body.ts`, `finny_be/src/app.setup.ts`, `nginx/nginx.conf` |
| 4 | Kiểm ô quyền FIN-03 trên các route nhập (`4de09f5`) và nhật ký của lượt nhập (`b48b174`), PR #28 | R08, R09 | `partner-imports.controller.ts`, `partner-imports.service.ts`, `partner-import.runner.ts`, `partner-audit.service.ts` |
| 5 | Sửa theo rà soát của UF-2 (PR #30, `1537631`): "Dùng đối tác này" báo đối tác đã gộp hoặc đã xóa (F5); che số ở kết quả lượt nhập (Q31); nginx 33m và server Hono chặn lệnh quá lớn (F2, F9); phiên của Quản trị bỏ ô ghi FIN-03 (perm-3); e2e quyền cho các route nhập | H09, R03, R09, R11 | `partner-imports.service.ts`, `partner-import.view.ts`, `partner-access.service.ts`, `finny_be/src/modules/auth/auth.service.ts`, `finny_fe/server/app.ts`, `backend-proxy.ts`, `nginx/nginx.conf` |
| 6 | Trang nhập theo Figma 383:23910 (P0-T13, `a0ae6f6`, PR #31) và các sửa của lớp dữ liệu (`f86e631`, `62518ae`, `e3b173c`, `cf9eff7`): hai thẻ, tệp mẫu và tệp lỗi, tải lên, kết quả lượt nhập, thẻ "Dòng chờ chọn" với ba nút, nút "Nhập từ Excel" có số dòng chờ chọn | H01, H03, H05 đến H11, E07, E08, R01 đến R04, R10 đến R12 | `finny_fe/src/pages/import-partners-page.tsx`, `pages/partners-page.tsx`, `features/partner/import-*.ts`, `use-partner-import*.ts`, `components/partner-import-*`, locale `vi` và `en`, `router.tsx` |
| 7 | Cổng quyền của trang nhập (PR #35, `db31c02`) dùng `PermissionGate` và `POST /access/screen-checks` (PR #32, #33) | R07, R09 | `finny_fe/src/pages/import-partners-page.tsx`, `finny_fe/src/features/access/*`, `finny_be/src/modules/auth/screen-access.service.ts` |
| 8 | Sửa theo câu hỏi mở 1 và 3 (PR #40, `f3f809c`, test ở `221239d`): "Bỏ qua dòng này" ghi một dòng nhật ký Sửa trên lượt nhập; mã nhóm trong tệp đổi chữ hoa rồi mới so, lý do in mã chữ hoa | H13, E06 | `finny_be/src/modules/partners/partner-imports.service.ts`, `partner-import-row.rules.ts`, `partner-import-row.rules.spec.ts`, `finny_be/test/partner-imports.e2e-spec.ts` |
| 9 | Dòng "Ngân hàng nước ngoài" của danh mục (`e350884`, PR #40): phần tra ngân hàng của lượt nhập bỏ dòng này | E11 | `finny_be/src/modules/partners/partner-import.rows.ts` |
| 10 | Thẻ "Dòng chờ chọn" dùng chung danh sách gợi ý và hai câu hỏi QT-22 d, g với form thêm đối tác (P0-T25, PR #34, `93ee546`, `08e13f8`); khoá ô chọn trong lúc lựa chọn đang gửi (`0617cb4`) | H14, E07, E08, R13 | `finny_fe/src/features/partner/components/duplicate-partner-options.tsx`, `partner-confirm-dialog.tsx`, `partner-import-pending-card.tsx`, `finny_fe/src/features/partner/format.ts`, locale `vi` và `en` |
| 11 | Test đổi pháp nhân từ trang nhập (PR #38, `0abd806`): trang không gửi lệnh kiểm quyền hay lệnh đọc nào ở pháp nhân mới | R14 | `finny_fe/src/pages/import-partners-page.test.tsx` |

## Quyết định kỹ thuật

- **Trình duyệt đọc tệp, máy chủ nhận các dòng dạng JSON.** Trình duyệt chỉ kiểm tệp: dòng tiêu đề của mẫu, 5.000 dòng hoặc 5 MB, ô số hay ngày ở cột chữ số, công thức không có giá trị, ô báo lỗi. Máy chủ kiểm từng dòng (`a0ae6f6`). Vì vậy máy chủ không có tệp gốc để lưu (câu hỏi mở 2).
- **Ghim `read-excel-file` 9.3.20 và `write-excel-file` 4.1.1**: các bản 4.1.2 đến 4.1.7 của `write-excel-file` ghi ra tệp hỏng (`a364150`).
- **Chỉ route nhập nhận lệnh tới 32 MiB (`PARTNER_IMPORT_MAX_BODY_BYTES`), các route khác giữ 100 KB**, đủ cho 5.000 dòng × 21 ô. Nginx nhận 33m, server Hono chặn lệnh lớn hơn trước khi đọc, backend trả 413 `PARTNER_IMPORT_TOO_LARGE`; trình duyệt đo cỡ lệnh trước khi gửi (hợp đồng P0-T12, `b1647f9`, `1537631`, `a0ae6f6`).
- **Lượt nhập trả lời ngay ở trạng thái Đang chờ; phần chạy nền nằm ngay trong tiến trình của backend.** Lượt cũ nhất chạy trước. Mỗi dòng là một giao dịch `serializable`, chỉ ghi kết quả khi dòng chưa có, nên không dòng nào chạy hai lần. Khi tắt, dòng đang chạy chạy xong; khởi động lại thì lượt dở chạy tiếp. Lỗi không do dòng gây ra làm lượt Thất bại tại dòng đó (comment ở `PartnerImportRunner`).
- **Mã tự cấp bị đối tác lưu cùng lúc lấy mất thì thử mã kế tiếp, tối đa 5 lần** (`AUTO_CODE_ATTEMPTS` ở `partner-import.runner.ts` và ở `resolve`).
- **Số đếm của lượt nhập tính lại từ các dòng mỗi lần đọc** (`countImportRows`), nên lựa chọn ở thẻ "Dòng chờ chọn" tự đổi số thành công, bỏ qua, chờ chọn.
- **Ba nút của dòng chờ chọn là một lệnh `resolve` serializable, chỉ ghi khi dòng còn Chờ chọn**: hai người chọn cùng lúc thì người sau nhận 409 `PARTNER_IMPORT_ROW_DECIDED` (comment ở `resolve`).
- **Trùng mã là Bỏ qua, không phải Lỗi; tệp mẫu 21 cột**: theo UC 4.6 v1.5, thay mặc định cũ của Q7.
- **Ô trống là `null`; ngân hàng so theo tên viết tắt, không phân biệt hoa thường; nhóm ngừng dùng và quá 20 nhóm có lý do riêng** (hợp đồng P0-T12, `366c6a2`).
- **Mã nhóm tách theo dấu phẩy, cắt khoảng trắng, đổi chữ hoa rồi mới so với danh mục** (Q13, `f3f809c`). Lý do của dòng Lỗi in mã chữ hoa, ví dụ "vt9" thành VT9.
- **Dòng "Ngân hàng nước ngoài" không dùng được khi nhập**: tệp mẫu không có cột tên ngân hàng và mã SWIFT (QT-27.1 d), nên phần tra ngân hàng bỏ dòng này (`e350884`).
- **"Dùng đối tác này" kiểm đối tác đã gộp, đã xóa trước khi kiểm gợi ý**, trả `PARTNER_MERGED` hoặc `NOT_FOUND`; trang chọn theo đối tác giữ lại hoặc bỏ chọn (F5, `1537631`).
- **Kết quả lượt nhập che số cá nhân với mọi người trừ người tải tệp; thẻ "Dòng chờ chọn" che với mọi người** (Q31, `1537631`).
- **"Không phải, thêm đối tác mới": kế toán chọn thì cặp thành đề xuất Từ chối không có lý do; người khác chọn thì mỗi gợi ý đang hiện thành một đề xuất chờ** (Q20, `b1647f9`).
- **"Không phải, thêm đối tác mới" kiểm mã của dòng trước tiên** (6c, BA-Q-091, TASK-1351): mã đã có thì 409 `PARTNER_CODE_TAKEN` kèm mã, dòng vẫn Chờ chọn; trước đó dòng thành Bỏ qua. Danh sách dòng chờ trả sẵn mã đã có của từng dòng (`takenCode`), nên gợi ý là Công ty trong nhóm thì thẻ hiện ngay câu 6c thay cho câu hỏi của QT-22 d; các dòng khác để máy chủ trả lời.
- **Lệnh `resolve` trả tên vừa lưu làm tên gọi khác** (`savedAlias`, TASK-1351), để câu sau "Dùng đối tác này" nói đúng phần đối tác giữ của dòng.
- **"Bỏ qua dòng này" ghi một dòng nhật ký Sửa trên lượt nhập, trong cùng giao dịch với lựa chọn**: trước là số dòng và Chờ chọn, sau là Bỏ qua kèm lý do (UC 4.6 bước 6, `f3f809c`).
- **Thẻ "Dòng chờ chọn" và form thêm đối tác dùng chung danh sách gợi ý, chữ cột "Khớp theo" và hai câu hỏi QT-22 d, g** (`08e13f8`). Trong lúc lựa chọn đang gửi, ô chọn bị khoá, để câu hỏi nêu đúng đối tác đã gửi (`0617cb4`).
- **Nhật ký của lượt nhập**: lượt nhập ghi một dòng Tạo của người tải; đối tác do lượt nhập tạo ghi dưới tên người tải, mã lần thao tác là mã lượt nhập (Q25, `b48b174`).
- **Trang nhập hỏi máy chủ một lần mỗi lượt mở khi người dùng không có ô Tạo**, để máy chủ ghi dòng Bị từ chối; cửa sổ được mở lại hay có mạng lại không hỏi thêm (PR #32, #33, #35).

## Để lại cho story sau

- Lưu tệp gốc làm tệp đính kèm và nút tải lại tệp gốc (H12): chờ kho tệp đính kèm, câu hỏi mở 2.
- Câu hướng dẫn cột Nhóm của tệp mẫu vẫn dặn gõ đúng hoa thường, trái với Q13 (khoá `import.guide.column.groupCodes` ở locale `vi` và `en`).
- Câu hướng dẫn cột Ngân hàng chưa nói dòng "Ngân hàng nước ngoài" không dùng được khi nhập (khoá `import.guide.column.bankShortName`, E11).
- Test thêm ngày 2026-12-11 (`364d919`): mã cũ và mã của đối tác đã xóa đi qua đường nhập (E02), "Không phải, thêm đối tác mới" với hai gợi ý (E09), "Dùng đối tác này" với dòng có cột ngân hàng (E10), dòng ghi "Ngân hàng nước ngoài" (E11), lỗi hệ thống thật và lần khởi động lại giữa lượt (R05), nhập lại dòng không mã sau lượt Thất bại (R06).
- Nghiệm thu P0-T19 (TASK-1129): chạy tay P0-S1 đến P0-S6 trên dev, soát từng chữ các câu báo mà UC 4.6 đòi, đổi id trong dữ liệu giả của MSW sang UUID.
- Lượt nhập nguồn Đồng bộ và nhánh 5a: khi có FIN-04.
- Giữ focus trên nút đang gửi (Q18): nếu sửa thì sửa cho nút của cả app.
