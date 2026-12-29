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
| 8 | Xuất Excel: API trả dòng đang lọc; `/export/done` ghi nhật ký Xuất dữ liệu sau khi trình duyệt đã lập tệp; tệp dựng ở trình duyệt như FIN-03 | H05, E07, R13, R14 | `accounts.controller.ts`, `finny_fe/src/features/account/account-export-workbook.ts`, `use-account-export.ts` |
| 9 | Phân quyền theo ô FIN-02, công ty ngừng hoạt động chỉ xem, câu riêng cho Quản trị | R01, R02, R03, R12 | `accounts.controller.ts` (`@RequirePermission`), `finny_fe/src/pages/app-layout.tsx` (nhóm menu Danh mục) |
| 10 | Nạp sẵn hệ thống tài khoản: migration dữ liệu sinh từ tệp CSV của BA, chạy lại không trùng | H14, H15, H16, H17, E11 | `finny_be/prisma/migrations/<ngày>_fin02_seed_accounts/`, script sinh SQL |
| 11 | Frontend: feature `account` (api, queries, hooks, schemas), trang cây tài khoản, bảng chi tiết bên phải, biểu mẫu thêm và sửa, hộp xác nhận, khóa locale vi, en | H01–H13, E04, E07, R03, R05 | `finny_fe/src/features/account/`, `finny_fe/src/pages/accounts-page.tsx`, `i18n/locales/*/` |

## Quyết định kỹ thuật
- Nạp sẵn tài khoản bằng migration dữ liệu (như danh mục ngân hàng của FIN-03), vì bản deploy không chạy seed. Tệp mới của BA về sau thì thêm một migration dữ liệu mới, không sửa migration đã merge.
- Việc 10 làm ngày 17/12/2026 khi BA đính tệp 195 tài khoản: `account-seed.rules.ts` đọc tệp (bỏ BOM, trường có ngoặc kép), tính cấp từ cấp trên, bật chiều theo dõi của cấp trên cho tài khoản con (QT-08: 1111 và 1121 thêm Theo dõi nguyên tệ); `prisma/generate-account-seed.ts` sinh migration `20261217090000_fin02_seed_accounts`, mỗi tài khoản một INSERT có `ON CONFLICT ... DO NOTHING` nên số hiệu dùng chung đã có thì giữ nguyên.
- Được hạch toán tính lúc đọc theo công ty, không lưu cột (quyết định 2 của database.md).
- Vai trò Quản trị bị từ chối ở mọi route FIN-02 bằng decorator `RequireAccountingPermission` (đặt cờ từ chối Quản trị sẵn có của `AccessGuard`), nên R02 đúng cả khi người đó giữ vai trò khác có ô Xem.
- Cây đọc cả bảng của công ty đang làm việc rồi lọc ở backend (vài trăm dòng): tìm bỏ dấu bằng hàm `foldSearchText` dùng chung (tách từ phần nhập đối tác FIN-03), không dùng `unaccent` của Postgres.
- `workbook.ts` chuyển từ `features/partner` sang `lib` để FIN-02 và FIN-03 dùng chung.
- "Danh mục" trên menu (`/catalogs`) mở danh mục đầu tiên người dùng được xem: Hệ thống tài khoản, rồi Đối tác.
- Một số câu báo đặc tả chưa có chữ, dev tự đặt: số hiệu có chữ cái (R06), số hiệu quá 20 chữ số, tên quá 255 ký tự, thiếu Tính chất số dư, thêm con dưới tài khoản Ngừng dùng (R19), trạng thái vừa bị người khác đổi (R20, R21). BA trả lời ở issue #7 (17/12/2026): giữ câu 1, 4; sửa câu 2, 3, 5, 6.
- Nhật ký Xuất dữ liệu (6b, quyết định 17/12/2026): `POST /accounts/export` chỉ trả dòng, không ghi nhật ký; trình duyệt ghi tệp xong mới gọi `POST /accounts/export/done` (cùng quyền Xuất dữ liệu), backend đếm lại số dòng theo bộ lọc rồi ghi một dòng. Lập tệp lỗi thì không gọi, nên không có dòng nhật ký. FIN-03 (Đối tác) vẫn ghi lúc trả dòng.
- Thông báo đổi mức kiểm soát lập tay theo Bảng 3.1 dòng 9: tài khoản dùng chung gửi Tổng giám đốc mọi công ty, tài khoản riêng gửi Tổng giám đốc công ty đó (chưa có thì Tổng giám đốc Hoàn Long), không gửi chính người đổi (QT-84 j). Tin chỉ nêu số hiệu, không nêu tên tài khoản (QT-84 d).
- Đặt tài khoản cấp trên chặt hơn: BA trả lời ở issue #5 (17/12/2026), tài khoản con tự nâng theo (việc 12). Nâng mọi tài khoản bên dưới ở mọi công ty, như QT-08 bật chiều theo dõi. Hộp xác nhận đọc danh sách từ `GET /accounts/:id/control-raise?level=` (ô Đổi chính sách); lần lưu đọc lại trong transaction, nên thông báo nêu đúng các tài khoản đã nâng. Mỗi tài khoản nâng có một dòng nhật ký Đổi chính sách, `after.followedCode` là số hiệu cấp trên; lịch sử trả `followedCode` để hiện "(nâng theo 6417)".
- Thông báo đổi mức kiểm soát: BA trả lời ở issue #6 (17/12/2026), họ tên kèm vai trò trong ngoặc (việc 13). Vai trò là vai trò đầu tiên theo thứ tự vai trò, trong các vai trò người đổi giữ ở công ty đang làm việc có ô Đổi chính sách FIN-02. Các thông báo kiểm soát của FIN-01, FIN-03 vẫn chỉ ghi họ tên: chưa sửa, ngoài phạm vi story này.
- Issue #14 (finny-tai-lieu-ba, BA trả lời 17/12/2026): hộp xác nhận và thông báo chỉ nêu số hiệu người xem có quyền Xem FIN-02 (tài khoản dùng chung, tài khoản riêng của công ty người đó có ô Xem); tài khoản riêng của công ty khác chỉ đếm. `GET /accounts/:id/control-raise` trả `codes` và `otherCompanyCount` theo người gọi; thông báo ghi một tin cho từng Tổng giám đốc, mỗi tin tách theo ô Xem của người nhận (`PermissionsService.findCompaniesWithCell`, đọc trong transaction). Báo cáo ngoại lệ hằng tháng của FIN-02 chưa có nên chưa áp. "Công ty mình" của Tổng giám đốc tính theo ô Xem FIN-02, đúng chữ của BA ("người xem có quyền Xem"): vai trò Tổng giám đốc mặc định có ô này (`DEFAULT_ROLE_PERMISSIONS`); nếu quản trị tắt ô thì Tổng giám đốc cũng không thấy tài khoản riêng đó trên cây, nên tin chỉ đếm là nhất quán.
- Thêm con dưới tài khoản Ngừng dùng dùng chung mã lỗi với 2a (`ACCOUNT_PARENT_NOT_ACTIVE`, nêu số hiệu cấp trên); mã `ACCOUNT_PARENT_INACTIVE` bỏ hẳn.
- Giao diện và năm chỗ chưa có khung Figma: BA trả lời ở issue #3, #4 (17/12/2026), giữ bản dev đã làm.

## Việc sau câu trả lời BA 17/12/2026

| # | Việc | Issue | File |
| - | ---- | ----- | ---- |
| 12 | Đặt cấp trên chặt hơn thì mọi tài khoản con, cháu đang lỏng hơn nâng lên bằng mức mới trong cùng transaction; con đã bằng hoặc chặt hơn giữ nguyên; đặt lỏng hơn thì con giữ mức cũ. Hộp xác nhận trước khi lưu nêu số và số hiệu tài khoản con sẽ nâng. Một thông báo kiểm soát gộp kèm danh sách con nâng theo. Lịch sử từng con có dòng "Mức kiểm soát lập tay: … thành … (nâng theo 6417)". Thêm TC và test e2e | #5 | `account-writes.service.ts`, `account.rules.ts`, `account-audit.ts`, `account-control-notices.service.ts`, `notification-kinds.ts`, `notification-templates.ts`, `account-form-dialog.tsx`, `account-history.tsx`, locale |
| 13 | Thông báo mở đầu "{họ tên} ({vai trò})": vai trò cho người đổi quyền Đổi chính sách ở công ty đang làm việc | #6 | `account-writes.service.ts`, `account-control-notices.service.ts`, `notification-templates.ts` |
| 14 | Ô Số hiệu dừng ở 20 ký tự, ô Tên và Tên tiếng Anh dừng ở 255; dán quá dài thì cắt và hiện "… tối đa N ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" dưới ô | #7 câu 2, 3 | `account-form-fields.tsx`, `schemas.ts`, locale |
| 15 | Thêm con dưới tài khoản Ngừng dùng: câu báo nêu số hiệu cấp trên, cùng chữ với 2a | #7 câu 5 | `account-errors.ts`, `account-error-text.ts`, locale |
| 16 | Ngừng dùng, Dùng lại khi người khác vừa làm đúng việc đó: "Việc này vừa được người khác làm. Hãy tải lại trang" | #7 câu 6 | locale |

## TASK-1247, phần 2 (24/12/2026)

Phần còn lại của issue #48 theo đặc tả 4ff10ef. Kế hoạch chung ở [plan của US-03](../US-03-loai-tien-va-nguon-tien/plan.md), mục "TASK-1247, phần 2": việc 31 (nhập lại mật khẩu khi đổi mức kiểm soát lập tay; case H28, H29, E18 đến E21, R28 đến R31), việc 35 (câu trùng số hiệu; R27), việc 39 (ô Trạng thái có Tất cả và chuyển theo trạng thái mới; H24, H25, H26, E15, E16, E17, R26), việc 41 (hộp hỏi ngừng dùng, xóa và nhãn lịch sử; H21, H22, H23), việc 45, 46 (chữ pháp nhân; H27, E16, R25), việc 47 (mất kết nối ở component chung; R32 đến R36). H20 chuyển BYPASS, thay bằng H27.

## TASK-1342 (29/12/2026)

Câu báo khi ngừng dùng tài khoản đang gắn danh mục khác (4.2 ngoại lệ 1c), theo BA-Q-094 và đính chính ở issue #62, case H87 đến H89, E76, R97:

- Backend đọc hạng mục chi phí, nghiệp vụ mẫu, nguồn tiền cùng lúc và trả một mã `ACCOUNT_USED_BY_CATALOGUES`, `details` là từng loại kèm số lượng và các mục người xem được thấy. Bỏ ba mã `ACCOUNT_USED_BY_EXPENSE_ITEM`, `ACCOUNT_USED_BY_SAMPLE_ENTRY`, `ACCOUNT_USED_BY_CASH_SOURCE`.
- Một mục thì câu nêu loại và mã; từ hai mục thì đếm theo loại và có danh sách bên dưới. Chỉ có nguồn tiền thì câu kết thúc "Hãy ngừng dùng các nguồn tiền đó trước".
- Tài khoản ngầm định vẫn chặn như cũ, hỏi sau ba loại trên; nguồn tiền đang chờ xác nhận hỏi sau cùng.
- Không làm ở đây: BA-Q-086, 096 đã có sẵn; vị trí nút "Rút đề nghị" ở dòng kỳ (BA-Q-098) chờ chốt giữa đặc tả và Figma.
