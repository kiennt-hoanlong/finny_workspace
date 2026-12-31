# Plan: Màn Nhật ký truy cập (FIN-21-UC-02, TASK-1536)

Trạng thái: chờ chủ dự án duyệt, chưa `/work`. Lập ngày 30/12/2026 trên nhánh `feature/TASK-1399/fin-21-spec-plan` bản `1b4c32c3`.
Đặc tả đã đọc: `finny-tai-lieu-ba@9fdb4da`: `docs/r0-fin-21/02-tra-cuu-nhat-ky.md`, `01-ghi-nhat-ky.md` (bảng Dữ liệu của một dòng nhật ký), `quy-tac.md` (các mục story dẫn), `00-tong-quan.md` (Yêu cầu chung), `docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md`, `docs/r0-fin-01.md` (mục 6 dòng 11, mục 7.1).
File TC: [TC-02-man-nhat-ky-truy-cap.md](TC-02-man-nhat-ky-truy-cap.md), 210 case (HAPPY 95, EDGE 53, ERROR 62): 199 PENDING, 11 BYPASS (các case sắp xếp theo cột, bỏ ngày 31/12/2026).

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu, hằng số và mã lỗi dùng chung: dòng danh sách, chi tiết, khóa sắp xếp (đã bỏ 31/12/2026), sáu thao tác cảnh báo, giới hạn 64, 100, 18, mã lỗi khoảng ngày và ô quá dài | — | `packages/shared/src/audit-log.ts`, `audit-log-api.ts` (mới), `api-error.ts` |
| 2 | Migration: cột `objectLabel` và tám chỉ mục mới trên `audit_logs` (mục "Chỉ mục database") | E07 | `finny_be/prisma/schema.prisma`, `prisma/migrations/<thời điểm>_fin21_audit_log_read/` |
| 3 | Nhãn bản ghi bị tác động: danh mục cách lấy mã và tên theo loại đối tượng; `AuditLogService.record` điền `objectLabel` lúc ghi; dòng cũ không có nhãn thì tra tên hiện tại lúc đọc | H07, H08, E08, E16, E46, E47 | `finny_be/src/modules/audit-log/audit-subject.rules.ts` (mới), `audit-log.service.ts`, `audit-log-read.service.ts` |
| 4 | `GET /audit-logs`: phạm vi theo pháp nhân có ô Xem FIN-21, mười ô lọc, thứ tự cố định theo thời gian (bảy cách sắp xếp đã bỏ 31/12/2026), phân trang 50 | H02, H05 đến H16, H18 đến H32, E01 đến E06, E11 đến E26, R05, R16 đến R23, R43 đến R49 | `audit-log/audit-log-read.controller.ts`, `audit-log-read.service.ts`, `audit-log-query.rules.ts`, `dto/audit-log-query.dto.ts` (đều mới) |
| 5 | `GET /audit-logs/filter-options`: pháp nhân được xem, người dùng kèm nhãn Đã khóa, loại đối tượng đã có trong nhật ký | H19, H22, H27, R24, R57 | cùng controller và service |
| 6 | `GET /audit-logs/:seq`: mọi trường trừ mã kiểm tra, bảng so sánh có tên trường và tên tham chiếu, che số, che dòng lương, ẩn giá trị theo quyền, cờ mở bản ghi | H40 đến H57, E29 đến E36, E39, E40, R25 đến R33 | `audit-log/audit-values.rules.ts`, `audit-field-catalog.ts` (mới), `record-history.rules.ts` (dùng lại) |
| 7 | Test e2e: quyền ba tầng, không ghi dòng khi xem, một dòng Bị từ chối, không route sửa xóa, pháp nhân ngừng hoạt động | H63 đến H65, E41, R33, R37, R38, R40 đến R53 | `finny_be/test/audit-log-read.e2e-spec.ts`, `audit-log-read-access.e2e-spec.ts` (mới) |
| 8 | Test tải lớn chạy riêng và kiểm kế hoạch truy vấn | E07 | `finny_be/test/audit-log-read-load.e2e-spec.ts` (mới) |
| 9 | Máy chủ frontend chuyển ba route mới, với mọi loại phiên (L-007) | H63 | `finny_fe/server/app.test.ts` |
| 10 | Đường dẫn, mục menu, ô tổng quan, thẻ của thanh Quản trị, route; chữ xám cho quản trị viên | H60, H61, H62, H75 | `finny_fe/src/constants/paths.ts`, `navigation.ts`, `system-tiles.ts`, `src/system-routes.tsx`, `features/access/components/admin-tabs.tsx`, locale `common.json` |
| 11 | Feature `audit-log`: `api.ts`, `queries.ts` (key factory), `hooks.ts`, `schemas.ts` (zod cho response và cho bộ lọc) | H34, E27, E37 | `finny_fe/src/features/audit-log/` (mới) |
| 12 | Vùng bộ lọc: mười ô, lọc ngay, ô gõ lọc khi Enter hoặc rời ô, Xóa lọc, các câu E2, E3, MSG-CHUNG-17, 20, 21, dòng "Kết quả của lần lọc trước" | H18, H33 đến H38, E12, E17, E18, E20, E21, E23 đến E25, E28, R06 đến R15, R20, R21 | `features/audit-log/components/audit-log-filters.tsx`, `use-audit-log-filter.ts` |
| 13 | Bảng bảy cột, nhãn thao tác,  phân trang, ba trạng thái đọc | H01, H03, H04, H09, H17, H66 đến H68, H70, E09, E10, R01 đến R04, R13 | `features/audit-log/components/audit-log-table.tsx`, `pages/audit-log-page.tsx` |
| 14 | Vùng chi tiết và bảng so sánh dưới danh sách (D12) | H39, H41 đến H51, H55, H56, H58, H59, H69, E32 đến E35, E38, R25, R26, R31 | `features/audit-log/components/audit-log-detail.tsx`, `audit-value-table.tsx` |
| 15 | Thiếu quyền: `PermissionGate` với câu riêng, liên kết "Về trang Người dùng" cho quản trị viên (chờ câu hỏi 1) | R34 đến R36, R39, R54 đến R56, E43 | `pages/audit-log-page.tsx`, `features/auth/components/no-permission-dialog.tsx` |
| 16 | Chữ tiếng Việt và tiếng Anh: tên thao tác, loại đối tượng, nguồn, tên trường; `pnpm i18n:check` | H71, H72 | `finny_fe/src/i18n/locales/{vi,en}/audit-log.json` (mới) |
| 17 | `/release` trên Chrome: giao diện, bàn phím, điều hướng, ba bề rộng, hai ngôn ngữ | H73, H74, H76 đến H89, E42, E44, E45, E48, R58 | — |

## Tiến độ /work

| Session | Việc | Tình trạng |
| --- | --- | --- |
| 1 (31/12/2026) | Việc 1 đến 5 và phần e2e của việc 7 cho hai route đã có | Xong phần code và unit test. Lint, prettier, type-check, 3.358 unit test backend, build: xanh. Test e2e: `finny_be/test/audit-log-read.e2e-spec.ts`, `audit-log-read-access.e2e-spec.ts` |
| 2 (31/12/2026) | Việc 6, phần chính: `GET /audit-logs/:seq` | Xong phần code và unit test: mọi trường trừ mã kiểm tra, bảng so sánh (Thêm, Xóa, Đăng nhập theo A2), che 4 chữ số cuối cho số cá nhân và số tài khoản nguồn tiền (cả dòng cũ lưu mã hóa), ẩn giá trị theo quyền ở phân hệ của dòng (E5; dòng không có phân hệ theo lựa chọn A của issue #135), trạng thái của nút "Mở bản ghi" (A3, A4), dòng ngoài phạm vi trả 404. Bộ kiểm backend xanh (3.381 unit test) |
| e2e (31/12/2026) | Chạy trên Postgres 16 và Redis dựng tại máy của session (không có Docker; trình giả lập Cloud Storage thay bằng một máy chủ giả chỉ đủ cho bước tạo bucket) | Migration áp được lên database trống, `prisma migrate diff` không lệch. Hai tệp e2e của story: 42/42 xanh. Chạy lại `audit-log.e2e-spec.ts`, `access.e2e-spec.ts` và một tệp của đối tác: 92/92 xanh. Cả bộ e2e: đang chạy, kết quả ghi ở báo cáo; các test tải tệp lên không tin được trên máy chủ giả |
| Còn lại của backend | Tên của bản ghi được dẫn tới trong bảng so sánh (E36), che dòng lương của bút toán (E31), nhãn cho bản ghi con và cho vai trò (H08, H57), test tải lớn (E07, việc 8) | Chưa làm |
| 3 (31/12/2026) | Việc 9 đến 16 (frontend) | Xong phần chính: mục menu, ô tổng quan, thẻ của thanh Quản trị, route `/system/audit-logs`, mười ô lọc, danh sách có phân trang (ban đầu có sắp xếp theo cột, đã gỡ), vùng chi tiết và bảng "Giá trị trước, giá trị sau" dưới danh sách, màn thiếu quyền (dẫn về Trang chủ kèm hộp báo; quản trị viên có đường dẫn "Về trang Người dùng"), chữ xám cho quản trị viên ở trang Hệ thống (H62), test so khớp tên sắp xếp của backend với file ngôn ngữ. Lint, prettier, type-check, `i18n:check`, build: xanh. `pnpm test:ci`: 7.091 test qua, 3 test hỏng có từ trước và không thuộc story (xem dưới). |
| Còn lại của frontend | Danh mục tên trường cho bảng so sánh (D5; hiện đang hiện khóa kỹ thuật), test proxy của server Hono (L-007), rà responsive và trợ năng | Chưa làm |

Khác so với bảng việc ở trên, sau session 1:

- Các tệp đọc nhật ký nằm trong thư mục `modules/audit-log` (`audit-log-read.controller.ts`, `audit-log-read.service.ts`, `audit-log-query.rules.ts`) và là một module Nest riêng, `AuditLogReadModule`, vì `AccessControlModule` đã import `AuditLogModule`.
- Nhãn bản ghi (việc 3): đã có cách lấy mã và tên cho 22 loại đối tượng có mã hoặc tên của riêng mình (`audit-subject.rules.ts`, `audit-subject.lookup.ts`). Các loại là bản ghi con (ô quyền, vai trò của người dùng, tài khoản ngân hàng của đối tác, kỳ kế toán, yêu cầu xác nhận…) chưa có nhãn: làm ở session 2 cùng danh mục trường. Vai trò ghép "tên hiển thị hiện tại (tên gốc)" lúc đọc: cũng ở session 2.
- ĐÃ BỎ ngày 31/12/2026 (xem mục "Bỏ sắp xếp theo cột"). Ghi lại để biết đã từng làm: Sắp theo cột có nhãn (D4): câu truy vấn sắp bằng vị trí của mã trong danh sách đã xếp theo tên tiếng Việt (`AUDIT_*_SORT_NAMES` ở `@finny/shared`), trên tập dòng đã lọc; chưa đọc theo từng nhóm bằng chỉ mục như D4 mô tả. Case tải lớn E07 sẽ cho biết có cần đổi không.
- ĐÃ BỎ ngày 31/12/2026 cùng việc sắp xếp theo cột: Tên tiếng Việt của thao tác, phân hệ và loại đối tượng dùng để sắp xếp nằm ở `packages/shared/src/audit-log-api.ts`; tên loại đối tượng là bản tạm trong lúc chờ issue #131. Session 3 thêm test frontend giữ các tên này khớp tệp locale.
- Hai mã lỗi mới: `AUDIT_LOG_RANGE_INVALID` (E2, E3 khi gửi thẳng), `AUDIT_LOG_FILTER_TOO_LONG` (MSG-CHUNG-21, kèm tên ô và giới hạn).

### Bỏ sắp xếp theo cột (chủ dự án quyết 31/12/2026)

Chủ dự án quyết ở session US-03 và xác nhận phạm vi gỡ ở session US-02: UC-02 và Figma không nêu sắp theo từng cột, nên màn chỉ xếp theo thời gian, dòng mới nhất ở trên; hai dòng cùng thời điểm thì số thứ tự lớn hơn ở trên. Lời chốt ngày 30/12 (có sắp xếp, D4) bị thay.

| Đã gỡ | Còn lại |
| --- | --- |
| Tham số `sort`, `direction` của `GET /audit-logs`; `EAuditLogSort`, `EAuditLogSortDirection` ở `@finny/shared`. Gửi hai tham số này thì nhận 400 (ValidationPipe từ chối tham số lạ) | `AUDIT_LOG_ORDER` ở `audit-log-query.rules.ts`: `occurredAt DESC, seq DESC` |
| D4 (sắp theo chữ) và việc dùng ba bảng tên làm khóa sắp xếp | Ba bảng tên còn lại ở `@finny/shared` với tên mới `AUDIT_ACTION_NAMES`, `AUDIT_MODULE_NAMES`, `AUDIT_OBJECT_TYPE_NAMES`: tệp Excel của US-03 do backend ghi cần cùng tên với màn hình (đặc tả v2.51). Test `shared-names.test.ts` giữ chúng bằng file ngôn ngữ tiếng Việt. Danh sách loại đối tượng của ô lọc lấy từ `EAuditObjectType` |
| Chỉ mục `audit_logs_objectLabel_seq_idx`: sửa thẳng migration `20261231090000_fin21_audit_log_read` vì chưa merge | Các chỉ mục phục vụ ô lọc và thứ tự thời gian |
| Tiêu đề cột bấm được; `sort`, `direction` trên địa chỉ | Bảy tiêu đề cột thường, như Figma |
| Case H10 đến H17, E01, R05, R49: đánh dấu BYPASS, giữ mã | Case mới H90, H91, R59 ở cuối file TC |

Hệ quả cho story khác: US-03 đã xuất theo thời gian nên không đổi. US-03 và US-01 từng phải thêm tên cho `Logout`, `AuditLog` vào ba bảng tên sắp xếp; nay phải thêm tên vào `AUDIT_ACTION_NAMES`, `AUDIT_OBJECT_TYPE_NAMES` và vào `finny_fe/src/i18n/locales/{vi,en}/audit-log.json`.

Câu của QUGD mục 1 ("Bấm tiêu đề cột thì sắp tăng, bấm lần nữa thì sắp giảm") không áp dụng ở màn này theo quyết định trên; dòng 138 của bảng đối chiếu trong file TC ghi rõ.

### Đặc tả v2.51 (commit 764e741, 31/12/2026)

BA trả lời issue #130 đến #138 và đẩy đặc tả v2.51. Plan lập theo bản 9fdb4da; dưới đây là các chỗ đổi trong phạm vi story và tình trạng của code. Bản v2.51 không nói gì về sắp xếp theo cột.

| # | Chỗ đổi ở v2.51 | Code hiện tại | Việc |
| --- | --- | --- | --- |
| 1 | Bước 3: câu chữ xám đổi thành "Muốn xem mọi thay đổi của một đối tác hay tài khoản kế toán, có thể mở bản ghi đó, phần Lịch sử thay đổi" (#130) | Đã sửa ở hai file ngôn ngữ | Xong (H37) |
| 2 | Danh sách thao tác có 24 giá trị: thêm Ghi đảo, Duyệt, Lệch sổ, Việc chạy hỏng (#133). Tên là "Ghi đảo", không phải "Đảo bút toán" | Đã đổi tên; ô lọc Thao tác bỏ "Bỏ ghi sổ" (không có trong danh sách). "Đăng xuất" có khi gặp code của US-01 | Xong phần của nhánh này (H26, H95) |
| 3 | E1: về Trang chủ rồi hiện hộp báo; hộp của quản trị viên có liên kết "Về trang Người dùng" (#134, phương án A) | Đúng như đã làm | Không đổi |
| 4 | Dòng để trống cột Phân hệ: ai có Xem FIN-21 và thấy dòng đều xem được giá trị; số phải che vẫn che (#135, phương án A). US-01 ghi dòng Khóa tạm, Xóa theo hạn lưu mới với Phân hệ trống; dòng cũ còn FIN-01, FIN-01-HR | Đúng như đã làm: xét theo cột Phân hệ của từng dòng nên dòng cũ và dòng mới đều đúng | Thêm case cho dòng cũ và dòng mới; chạy khi có code của US-01 |
| 5 | Ô lọc 8: tìm theo mã hoặc số nằm trên dòng, **không tìm theo tên**. Gõ số bút toán không ra các dòng lúc còn nháp | **Lệch:** đang tìm trên cả nhãn (mã và tên) | Chờ chủ dự án chọn cách lưu mã riêng (xem câu hỏi) |
| 6 | Cột Bản ghi bị tác động giữ mã, số và tên lúc ghi (#137, phương án A, trùng D3). Bút toán chưa có số bút toán hiện số chứng từ; chưa có cả hai thì hiện "Chưa có số" kèm tên lần nhập. Vai trò hiện tên hiển thị hiện tại kèm tên gốc trong ngoặc | Có: nhãn lúc ghi; bút toán lấy số bút toán rồi số chứng từ. **Chưa có:** "Chưa có số · tên lần nhập"; tên vai trò lúc đọc (H08, H57) | Phần còn lại của backend |
| 7 | Mục mới "Nút Mở bản ghi": bản ghi con mở trang của bản ghi chứa nó; lượt chạy việc không có nút; bản ghi của pháp nhân khác thì chuyển pháp nhân rồi mở nếu có quyền Xem ở đó, không thì nút mờ (#136) | **Chưa có:** `record-paths.ts` chỉ có bốn loại, không chuyển pháp nhân | Phần còn lại của frontend và backend (`recordAccess` xét quyền tại pháp nhân của bản ghi đã có) |
| 8 | Bước 5: tên trường là nhãn của ô trên màn của phân hệ gốc; tên loại đối tượng theo đặc tả của phân hệ gốc; giá trị hiện như trên màn gốc; cùng tên dùng ở cột, ô lọc, bảng so sánh, tệp Excel (#131, phương án B) | **Chưa có:** bảng so sánh hiện khóa kỹ thuật và giá trị như đã lưu | D5 không còn chờ BA; việc lớn nhất còn lại, dùng chung với US-03 |
| 9 | E1: chưa có pháp nhân đang làm việc thì về Hồ sơ của tôi | Theo cơ chế chung của FIN-01 US-16; chưa có test riêng ở màn này | Thêm case R62 |

### Vòng review 1 (31/12/2026)

Người review độc lập đọc toàn bộ thay đổi của story. Kết quả và cách xử lý:

| # | Mức | Điều tìm thấy | Xử lý |
| --- | --- | --- | --- |
| 1 | Chặn | Số tài khoản nằm trong giá trị lồng nhau (`changes: [{ field: 'accountNumber', before, after }]` của đề nghị gửi Tổng giám đốc) hiện đủ số ở chi tiết dòng | Đã sửa: `audit-values.rules.ts` che số ở mọi tầng, theo khóa và theo `field` của một thay đổi; có unit test |
| 2 | Nên sửa | Danh sách số cá nhân được ghi thành một chuỗi mã hóa của cả danh sách; nơi đọc che như một số | Đã sửa: giải mã rồi che từng số; test dùng đúng dạng nơi ghi tạo ra. Số lưu dạng số cũng được che |
| 3 | Nên sửa | Bảng so sánh định dạng mọi số theo kiểu tiền (2026 thành "2.026", số lẻ bị làm tròn) | Đã sửa: hiện số như đã lưu |
| 4 | Cần hỏi | Dòng dùng chung hiện tên mọi pháp nhân liên quan, kể cả pháp nhân người xem không được xem | Chưa sửa; đưa vào câu hỏi cho chủ dự án (QT-10 c có cho phép không) |
| 5 | Nên sửa | Migration tạo chỉ mục bằng `CREATE INDEX` thường, khóa ghi bảng `audit_logs` trong lúc dựng; một chỉ mục không dùng | Chỉ mục không dùng đã bỏ cùng việc bỏ sắp xếp. Việc khóa ghi lúc dựng chỉ mục: chưa xử lý, ghi vào rủi ro của /release (bảng hiện còn nhỏ; `CREATE INDEX CONCURRENTLY` không chạy được trong transaction của Prisma migrate) |
| 6 | Cần xem | Dòng ghi trước khi có nhãn: hiện tên hiện tại nhưng ô lọc 8 không tìm thấy | Là quyết định D3 đã ghi (case E47); phần "sắp theo cột Bản ghi" không còn |
| 7 | Nhỏ | Trang và tổng số đọc bằng hai câu lệnh | Chưa sửa; lệch tối đa một dòng vừa ghi, không sai dữ liệu |
| 8 | Nhỏ | `seq`, `page`, `line` trên địa chỉ không được kiểm; "Bộ lọc khác" đóng dù địa chỉ có ô lọc nằm trong đó | Đã sửa: giá trị không phải số nguyên dương bị bỏ; khung tự mở khi có ô lọc bên trong đang đặt |
| 9 | Nhỏ | "Mở bản ghi" của pháp nhân khác pháp nhân đang làm việc có thể dẫn tới trang không tìm thấy | Thuộc issue #136 đang chờ BA |

### Vòng review 2 (31/12/2026)

Người review độc lập đọc commit gỡ sắp xếp và sửa vòng 1. Không có lỗi chặn; không tìm thấy nơi ghi nào còn để lộ đủ số (đã dò đề nghị gửi Tổng giám đốc, nguồn tiền, xóa đối tác có tài khoản ngân hàng, số giấy tờ của đối tác, đề nghị đổi tài khoản nhận lương).

| # | Mức | Điều tìm thấy | Xử lý |
| --- | --- | --- | --- |
| 1 | Nên sửa | Việc che số dựa vào tên khóa: một nơi ghi mới dùng dạng khác (`oldValue`/`newValue`, khóa số nhiều, chuỗi JSON dưới khóa thường) sẽ lộ số mà không test nào đỏ | Chưa sửa. Khi rebase lên US-01 thì thay bằng `maskAuditValues` của US-01 và thêm test ghim các dạng nơi ghi đang dùng; ghi vào rủi ro |
| 2 | Nên sửa | Hai khóa ngôn ngữ `list.sortBy`, `list.newestFirst` không còn dùng | Đã xóa ở cả hai ngôn ngữ |
| 3 | Nên sửa | "Bộ lọc khác" chỉ tự mở lúc mở màn; địa chỉ đổi khi màn đang hiện (Back, liên kết tới cùng màn) thì ô lọc chạy mà khung đóng | Đã sửa: khung mở mỗi khi một ô lọc bên trong đang đặt. Chưa có test tự động cho trường hợp địa chỉ đổi từ ngoài (bộ dựng test của repo không nối nuqs với router); kiểm bằng tay ở /release |
| 4 | Nên sửa | Migration đã sửa tại chỗ: database nào đã áp bản cũ sẽ lệch checksum | Chỉ có database test của các session; đã báo US-03 dựng lại. Chưa có môi trường chung nào áp migration này |
| 5 | Nhỏ | `line` trên địa chỉ chỉ nhận tới 9 chữ số; `page=01` bị từ chối | Đã sửa: nhận tới 10 chữ số và số 0 đứng đầu |
| 6 | Nhỏ | Đoạn mã thừa trong `audit-values.rules.ts`; tên một test nói quá | Đã sửa |
| 7 | Nhỏ | Số tiền lớn lưu dạng số hiện không có dấu ngăn cách | Giữ: giá trị "hiện như trên màn gốc" thuộc việc danh mục tên trường (v2.51, mục 8) |
| 8 | Nhỏ | Mấy dòng của plan còn nhắc sắp xếp | Đã sửa |

### Test hỏng không do story này (31/12/2026)

Đã kiểm từng nhóm, không nhóm nào do thay đổi của US-02:

| Nơi | Test hỏng | Nguyên nhân | Cách kiểm |
| --- | --- | --- | --- |
| Frontend | `pages/payroll-import-page.test.tsx`, `pages/payroll-imports-page.test.tsx`, `features/reconciliation/components/evidence-files.test.tsx` (mỗi tệp một test về lưu file) | Máy của session chạy Node 22, repo yêu cầu Node 24 trở lên; `Blob` của bản 22 không trả nội dung như test chờ | Hỏng y như vậy khi cất hết thay đổi của story (`git stash`) |
| Backend e2e | Các bộ có tải file lên, nhập bảng lương, xuất MISA, và những ca dùng kết quả của chúng (xóa hồ sơ nhân viên, nguồn tiền) | Không có Docker nên kho file là một máy chủ giả chỉ đủ cho bước tạo bucket; thư viện Cloud Storage báo `FILE_NO_UPLOAD` (nội dung tải lên không khớp), route trả 500 | Bật log lỗi của máy chủ khi chạy lại `payroll-imports.e2e-spec.ts` |
| Backend e2e | `scheduled-jobs.e2e-spec.ts`: hai ca báo cáo tháng | Test tính "một ngày của tháng sau" bằng hôm nay cộng 32 ngày; chạy đúng ngày 31/12 thì rơi vào 01/02, báo cáo lấy nhầm tháng. Lỗi của test, có từ trước. Đã sửa ngày 31/12/2026 theo lời chủ dự án (commit riêng, ngoài phạm vi story): test dùng `aDayOfNextMonth` ở `test/support/days.ts` | Sau khi sửa: 27/27 ca của bộ này qua, chạy đúng ngày 31/12 |
| Backend e2e | `access-review.e2e-spec.ts`: hai ca thứ tự in | Chỉ hỏng trong lần chạy cả bộ; chạy riêng thì qua | Chạy riêng: qua |

Việc còn phải làm ở `/release`: chạy cả bộ e2e trên stack Docker thật (`docker-compose.test.yml`) và Node 24, vì máy của session không dựng được.

### Hàm che số: gộp với US-01 khi rebase

US-01 (nhánh `feature/TASK-1535/fin-21-us-01-ghi-nhat-ky`, chưa vào `develop`) có `maskAuditValues` và `maskStoredNumber` ở `audit-log.rules.ts`, và thêm `accountNumber` vào `PERSONAL_DATA_FIELDS`. `audit-values.rules.ts` của US-02 viết trước khi biết, nên phần che trong `showAuditValue` (`readStored`, `showMasked`, khóa `accountNumber` viết riêng) là bản thứ hai. Khi story vào sau rebase: `showAuditValue` gọi `maskStoredNumber` của US-01, bỏ `readStored`, `showMasked` và khóa viết riêng; `composeAuditValueRows` (dựng bảng so sánh) giữ lại vì US-01 không có. Test `audit-values.rules.spec.ts` giữ nguyên để giữ hành vi.

### Dòng cũ phải hiện như dòng mới (từ US-01, 31/12/2026)

Chủ dự án đã duyệt ở US-01: không sửa dòng nhật ký cũ, nơi hiển thị nhận cả hai dạng. Phần của US-02, chưa làm, thuộc phần còn lại của backend và frontend:

| Dòng | Dạng cũ | Dạng mới | Màn Nhật ký hiện |
| --- | --- | --- | --- |
| Đăng nhập | Loại đối tượng SESSION | USER | "Tài khoản người dùng"; ô lọc Loại đối tượng chọn mục này ra cả hai. Chỉ áp cho thao tác Đăng nhập |
| Xuất danh mục | ACCOUNT, MISA_ACCOUNT, PARTNER, không có bản ghi | SCREEN với `after.screen` | "Màn hình" kèm tên màn (Danh mục tài khoản, Bảng tra tài khoản MISA cũ, Danh bạ đối tác) |
| In rà soát quyền | Thao tác Xuất, `after.screen` là `access-review` | Thao tác In, `after.screen` là `ACCESS_REVIEW` | "Màn hình: Rà soát quyền"; thao tác hiện đúng như đã lưu |
| Bị từ chối không gắn bản ghi | SCREEN | SCREEN | "Màn hình", tên màn suy từ `after.path` |
| Xóa theo hạn lưu của nhật ký | SCREEN, `after.table` là `audit_logs` | AUDIT_LOG | "Nhật ký truy cập" |

Khi rebase lên US-01: thêm tên cho `EAuditAction.Logout` và `EAuditObjectType.AuditLog` vào ba bảng tên ở `audit-log-api.ts`; test "a login and a logout" của US-01 cần phần giả cho lần đọc nhãn; dùng `maskAuditValues` của US-01 cho cả giá trị (nó còn nhận dạng `{field, before, after}` của yêu cầu xác nhận).

### Case chờ story khác

| Case | Chờ |
| --- | --- |
| H84 | US-01 (thao tác Đăng xuất) |
| H87 | US-03 (Xuất Excel) |
| H88 | US-04 (khung lịch sử bên phải) |
| H89 | US-12 (nút "Mở dòng nhật ký" ở sự cố) |

H85, H86, E48, R58 dùng chức năng đã có trên `develop` (FIN-03 US-07, FIN-01 US-16, US-08), chỉ chờ frontend của chính US-02. Bốn case E24 đến E27 của TC US-01 chờ màn của US-02.

## Luồng (BA không vẽ biểu đồ cho UC-02)

```mermaid
sequenceDiagram
    actor U as Người xem
    participant FE as Màn Nhật ký
    participant BE as Backend
    participant DB as Database
    U->>FE: mở Quản trị, Nhật ký
    alt thiếu ô Xem FIN-21 (E1)
        FE->>BE: POST /access/screen-checks
        BE->>DB: ghi một dòng Bị từ chối
        FE-->>U: câu E1, không đọc dữ liệu
    else có ô Xem
        FE->>BE: GET /audit-logs (7 ngày, trang 1)
        BE->>DB: đọc dòng của pháp nhân được xem và dòng Dùng chung (A1)
        FE-->>U: bảy cột, 50 dòng
        opt đổi ô lọc (bước 3, 4)
            alt điều kiện sai (E2, E3)
                FE-->>U: câu báo, giữ kết quả cũ, không gọi máy chủ
            else hợp lệ
                FE->>BE: GET /audit-logs
                FE-->>U: danh sách mới, hoặc câu E4
            end
        end
        opt bấm một dòng (bước 5)
            FE->>BE: GET /audit-logs/:seq
            BE->>DB: đọc dòng, tên tham chiếu, quyền ở phân hệ của dòng
            alt thiếu Xem ở phân hệ của dòng (E5)
                FE-->>U: thông tin của dòng và câu MSG-CHUNG-56
            else
                FE-->>U: thông tin của dòng và bảng so sánh, số đã che
            end
        end
    end
```

## Quyết định kỹ thuật

Dòng có chữ "cần duyệt" là chỗ chủ dự án quyết trước `/work`.

- D1. Ba route chỉ đọc trong module `audit-log`, gắn `@RequirePermission(Fin21, View)`. Không có route ghi nào; việc xem không ghi dòng nhật ký.
- D2. Phạm vi dòng (A1) lọc ngay trong câu truy vấn theo danh sách pháp nhân mà người xem có ô Xem FIN-21, đọc lại ở mỗi request. Số thứ tự và chi tiết của dòng ngoài phạm vi trả về như dòng không có (danh sách rỗng, 404), để không lộ là dòng đó tồn tại.
- D3 (chủ dự án đã chốt, 30/12/2026). Cột Bản ghi bị tác động và ô lọc 8 cần mã và tên của bản ghi, trong khi `audit_logs` chỉ lưu mã định danh nội bộ. Thêm cột `objectLabel` (cho phép trống) vào `audit_logs`; `AuditLogService.record` điền mã và tên của bản ghi đúng lúc ghi dòng, theo một danh mục cách lấy nhãn của từng loại đối tượng (dòng Xóa lấy từ giá trị trước). Mỗi dòng giữ tên lúc ghi: bản ghi đổi tên thì dòng cũ vẫn hiện tên cũ. Riêng vai trò hiện theo ví dụ của đặc tả, "tên hiển thị hiện tại (tên gốc)", ghép lúc đọc. Cột mới nằm ngoài danh sách trường của mã kiểm tra dòng nên chuỗi mã kiểm tra không đổi. Dòng đã có trước story để trống nhãn (bảng chỉ ghi thêm, không điền lại): lúc đọc hiện mã và tên hiện tại của bản ghi, và ô lọc 8 không tìm ra các dòng đó. Cách này khác câu "Cột Bản ghi bị tác động … hiện tên hiển thị hiện tại" của `quy-tac.md`: issue #137. Chạm đường ghi của mọi phân hệ (khoảng 170 nơi gọi `record`, không sửa nơi gọi) và cùng tệp với US-01.
- ĐÃ BỎ ngày 31/12/2026 (xem mục "Bỏ sắp xếp theo cột"). Ghi lại để biết đã từng làm: D4 (chủ dự án đã chốt, 30/12/2026). Sắp theo cột Pháp nhân, Người thao tác, Thao tác, Loại đối tượng là sắp theo chữ tiếng Việt hiện trên màn hình, kể cả khi giao diện đang là tiếng Anh. Cách làm: service tính thứ tự các giá trị theo tên, rồi đọc trang theo chỉ mục (cột, thời điểm) của từng giá trị.
- D5 (chủ dự án đã duyệt phương án đầy đủ, 30/12/2026). Bảng so sánh cần tên trường và tên của bản ghi được dẫn tới (giá trị đang lưu là mã định danh) cho khoảng 55 loại đối tượng; code mới có danh mục cho sáu loại (`record-history.rules.ts`). Đề xuất: US-02 lập danh mục cho mọi loại đang có trong `EAuditObjectType`, US-04 và US-05 dùng lại. Khóa chưa có tên thì hiện khóa kỹ thuật và ghi cảnh báo ở máy chủ. Đây là phần nặng nhất của story. Phương án khác: US-02 chỉ làm các loại đặc tả nêu tên, phần còn lại chuyển US-05; khi đó màn Nhật ký có dòng hiện khóa kỹ thuật cho tới khi US-05 xong.
- D6 (chủ dự án đã chốt ở US-01, 30/12/2026, theo session điều phối). Giữ cách lưu của DEC-002 (số cá nhân lưu mã hóa); phần đọc giải mã rồi chỉ trả 4 chữ số cuối, dòng đã lưu ở dạng che thì trả nguyên. Dùng các hàm che đang có (`maskPersonalNumber`, `maskPartnerNumber`, `maskAccountNumber`, `maskPayrollLines`), gom vào một hàm đọc giá trị của nhật ký. Hàm đọc dùng chung do story vào `develop` trước thêm, story sau dùng lại.
- D7 (chủ dự án đã chốt, 30/12/2026). Ngưỡng của case tải lớn (E07): 1.000.000 dòng, trang đầu dưới 1 giây, mỗi lần lọc dưới 2 giây, tổng số dòng đếm chính xác. Test tải lớn chạy riêng, không nằm trong bộ e2e chạy ở mỗi PR; bộ e2e thường chỉ kiểm kế hoạch truy vấn không quét cả bảng.
- D8 (đổi ở session 3 của /work). Bộ lọc, cách sắp, trang và dòng đang mở nằm trên địa chỉ bằng `nuqs`, như các màn danh sách khác của repo (`features/audit-log/search-params.ts`). Tải lại trang hoặc gửi đường dẫn cho người khác thì giữ nguyên bộ lọc; mở màn từ menu thì về mặc định của bước 1. Bản đầu của plan ghi "không nằm trên địa chỉ, trừ `seq`": bỏ, vì trái quy ước của repo và làm mất bộ lọc khi tải lại. `seq` vẫn là tham số để nút "Mở dòng nhật ký" của US-12 dẫn tới.
- D9. Ô Mã truy vết nhận chữ, số và dấu gạch: mã đang được ghi là chuỗi 36 ký tự có dấu "-". Đặc tả ghi "Chữ và số"; báo lại ở mục "Đặc tả khác hành vi đang có".
- D10. E1 giữ cách của FIN-01 US-16 cho tới khi BA trả lời câu hỏi 1: `PermissionGate` với câu riêng, về Trang chủ, hộp thông báo; hộp của quản trị viên có thêm liên kết "Về trang Người dùng". Xem mục "Hành vi E1".
- D11 (chủ dự án đã chốt, 30/12/2026). Ô Người thao tác chỉ liệt kê tài khoản thuộc pháp nhân mà người xem có ô Xem FIN-21: tài khoản đang giữ vai trò ở các pháp nhân đó, cộng tài khoản từng thao tác trên dữ liệu của các pháp nhân đó (để người đã bị gỡ vai trò hoặc đã khóa vẫn lọc được), và mục "Hệ thống". Hệ quả: dòng Dùng chung của người chỉ thuộc pháp nhân khác (ví dụ dòng Đăng nhập) vẫn hiện tên ở cột Người thao tác nhưng không chọn được ở ô lọc. Ô Loại đối tượng liệt kê mọi loại đã có trong nhật ký, không thu hẹp theo người xem.
- D12. Theo khung Figma 1667:211141, chi tiết dòng và bảng so sánh là hai vùng nằm ngay dưới danh sách trên cùng trang, không phải hộp thoại: bấm một dòng thì dòng đó được tô và hai vùng hiện ra. Mỗi vùng đọc đủ ba trạng thái bằng `useKeptRead`. Bộ lọc dùng react-hook-form với schema zod, không phải biểu mẫu lưu dữ liệu nên không gắn `useFormLeave`.
- D13. Migration chỉ thêm chỉ mục và một cột cho phép trống, bản backend ngay trước vẫn chạy. Bảng `audit_logs` hiện còn nhỏ nên tạo chỉ mục trong migration thường; khi bảng lớn thì theo `docs/operations.md`.
- D14 (chủ dự án đã chốt, 31/12/2026). Cột Phân hệ, ô lọc Phân hệ và mục Phân hệ ở chi tiết hiện tên phân hệ thay cho mã, dùng đúng bộ tên đang có ở màn Vai trò và quyền (`role.json`, `module.*`: "Bút toán và sổ cái", "Danh bạ đối tác", "Nhân viên, phòng ban"…); sắp theo cột này theo tên. Đặc tả và Figma ghi mã (FIN-13); không hỏi BA.
- D15 (chủ dự án đã chốt, 31/12/2026). Nhãn của ô lọc, cột và mục ở chi tiết là "Pháp nhân" như đặc tả. Figma đang ghi "Công ty"; chủ dự án báo bên thiết kế.

## Chỉ mục database trên audit_logs

| Ô lọc | Chỉ mục | Tình trạng |
| --- | --- | --- |
| Lọc 1 Từ ngày, đến ngày | `(occurredAt, seq)` | Mới |
| Lọc 2 Pháp nhân; phạm vi A1 | `(companyId, occurredAt)` | Đã có |
| Lọc 2, vế Pháp nhân liên quan | GIN `(relatedCompanyIds)` | Mới |
| Lọc 3 Người thao tác | `(actorId, occurredAt)` | Đã có |
| Lọc 4 Phân hệ | `(module, occurredAt)` | Mới |
| Lọc 5 Thao tác | `(action, occurredAt)` | Mới |
| Lọc 6 Loại đối tượng | `(objectType, occurredAt)` mới; `(objectType, objectId, seq)` đã có | Mới một, đã có một |
| Lọc 7 Mã truy vết | `(traceId)` | Đã có |
| Lọc 8 Bản ghi bị tác động | GIN `fold_search_text("objectLabel") gin_trgm_ops` trên `audit_logs` | Mới (D3) |
| (Đã bỏ 31/12/2026) Sắp theo Bản ghi bị tác động | `(objectLabel, seq)` trên `audit_logs` | Đã gỡ khỏi migration |
| Lọc 9 Số thứ tự | Khóa chính `seq` | Đã có |
| Lọc 10 Nguồn | `(source, occurredAt)` | Mới |

Tám chỉ mục mới trên `audit_logs` làm mỗi lần ghi nhật ký của mọi phân hệ tốn thêm; E07 đo cả thời gian ghi một dòng trước và sau migration.

## Hành vi E1 so với FIN-01 US-16

| Điểm | Đang có (FIN-01 US-16, TASK-1383, DONE) | UC-02 E1 |
| --- | --- | --- |
| Nơi hiện câu | Về Trang chủ rồi hiện hộp thông báo (`RefusedScreen`, `NoPermissionDialog`); căn cứ `docs/r0-fin-01.md@9fdb4da`, mục 6 dòng 11: "Hệ thống đưa người đó về Trang chủ rồi hiện MSG-CHUNG-01 … Phân hệ khác được dùng câu riêng nêu tên việc (mẫu MSG-CHUNG-13)", và mục 7.1: MSG-CHUNG-13 hiện ở "Hộp thông báo" | Chỉ ghi "mở bằng đường dẫn trực tiếp thì hiện" câu; không nói về Trang chủ. Khung Figma 1665:69225 (trang cũ) vẽ câu chặn ngay trên màn Nhật ký |
| Câu của người thường | MSG-CHUNG-01, hoặc câu riêng của phân hệ (FIN-13 đã dùng mẫu MSG-CHUNG-13) | "Bạn không có quyền xem nhật ký tại Hoàn Long. Hãy liên hệ quản trị viên" |
| Câu của quản trị viên | "Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu" ở mọi trang FIN-02, FIN-13 | Cùng câu |
| Liên kết "Về trang Người dùng" | Chưa có ở đâu | "Dưới câu này có liên kết" |
| Dòng Bị từ chối | Đúng một dòng mỗi lần mở; tải lại, đóng hộp không ghi thêm | "Mỗi lần bị chặn như vậy, hệ thống ghi một dòng Bị từ chối" |
| Back | Không quay lại địa chỉ vừa bị từ chối | Không nói |

Kết luận: câu chữ, mục menu ẩn, chữ xám và dòng Bị từ chối không trái nhau. Chỗ chưa rõ là nơi hiện câu: FIN-01 dòng 11 (cùng bản đặc tả) vẫn ghi về Trang chủ, còn UC-02 E1 và khung Figma gợi ý hiện tại chỗ. Theo `rules/spec-source.md`, mục Task cũ và bug QC đã sửa, điểm 4: giữ hành vi của bản sửa bug (về Trang chủ, hộp thông báo, thêm liên kết vào hộp của quản trị viên), không lặng lẽ đổi, và gửi câu hỏi 1 cho BA. Nếu BA chọn hiện tại chỗ thì phải sửa `PermissionGate` cho riêng màn này và sửa các case R34, R35, R39, E43; 40 case của TC-16 không đổi.

## Bug QC và hành vi đang có trên cùng màn

Màn Nhật ký là màn mới, chưa có bug QC của riêng nó. Các bug QC đã chạm cùng hành vi (tra Tasky theo tên màn và hành vi, ngày 30/12/2026; lịch sử git của bản clone bị cắt nên chưa tra được số PR của từng bug, trừ các số ghi trong `lessons.md`):

| Bug | Hành vi đã đặt | US-02 xử lý |
| --- | --- | --- |
| TASK-1383 (FIN-01 US-16, ba PR, TC-16 40 case PASS) | Thiếu quyền mở màn thì về Trang chủ kèm hộp, đúng một dòng Bị từ chối, Back không gặp lại địa chỉ | Giữ nguyên (D10); chạy lại TC-16 H01, H03, E01, E05 |
| TASK-1317, TASK-1313 | Người không có vai trò và người đã nghỉ việc về Hồ sơ của tôi | Không đổi; R50 kiểm người đã nghỉ việc ở route mới |
| TASK-1339 (PR #178) | `SessionGate` kiểm lại phiên ở mỗi lần đổi trang, Back, Forward | Trang mới nằm dưới `SessionGate`; R52, R54, H77; chạy lại `src/router.session.test.tsx` |
| TASK-1516 | Menu cập nhật ngay sau khi ô Xem của vai trò bị tắt | Mục Nhật ký theo cùng cách đọc quyền; R53 |
| TASK-1513, TASK-1514 | Ô FIN-21 của ma trận quyền và chữ giải thích từng ô | Không sửa `features/role`; chạy lại case của hai task trong TC-08 của FIN-01 |
| TASK-1459 | Lịch sử thay đổi: khoảng ngày ngược thì không lọc theo ngày và hiện mọi thay đổi (`useHistoryDays`) | UC-02 E2 ghi khác cho màn Nhật ký (giữ kết quả lần lọc trước). Không sửa và không dùng lại `useHistoryDays`; viết hook riêng của bộ lọc Nhật ký. Hành vi của phần Lịch sử thay đổi do US-04 đối chiếu |
| TASK-1358, TASK-1384, TASK-1416 | Phần Lịch sử thay đổi của người dùng, vai trò, pháp nhân, phòng ban, hồ sơ nhân viên; 20 mốc và "Xem thêm" | US-02 đọc danh mục trường của `record-history.rules.ts`, không đổi kết quả của `RecordHistoryService`; chạy lại `record-history.rules.spec.ts` và case lịch sử của TC-06 đến TC-09 của FIN-01 nếu việc 6 tách hàm dùng chung |
| TASK-1318 | Bộ lọc Người dùng ở tab Phiên đăng nhập | Xem lại ô chọn người dùng của màn đó trước khi viết ô Người thao tác, có thì dùng lại |

## Bảng ảnh hưởng

Tìm bằng `git grep` trên `finny_fe/src`, `finny_fe/server`, `finny_be/src`, `packages/shared/src`.

| Thứ bị sửa hoặc dùng chung | Nơi khác đang dùng | Story bị chạm | Case kiểm |
| --- | --- | --- | --- |
| `SIDEBAR_MODULES` (`constants/navigation.ts`): thêm FIN-21 vào `viewModules` của mục Hệ thống | `features/access/hooks.ts`, `features/access/screen-module.ts` | FIN-01 US-12, US-16 (câu hỏi 2 của US-16 về vai trò chỉ có ô Xem FIN-21) | H61; `navigation.test.ts`, `screen-module.test.ts`; TC-16 H01, H03 |
| `ADMIN_TABS`, `SYSTEM_SECTIONS` (`constants/system-tiles.ts`): thêm mục Nhật ký | `features/access/hooks.ts`, `screen-module.ts` (`findScreenModule`), `resigned-screen-report.tsx` | FIN-01 US-16, US-13; US-09, US-12, US-15 của FIN-21 thêm mục sau | H60, H62, R34, R50; `admin-tabs.test.tsx` |
| `APP_PATHS`, `system-routes.tsx` | Test duyệt mọi địa chỉ của router (US-16), `router.session.test.tsx` (US-13) | FIN-01 US-13, US-16 | H75, R52; hai test đó |
| `NoPermissionDialog`, `RefusedScreen`, `PermissionGate`: thêm liên kết vào hộp | 47 tệp dùng `PermissionGate` | FIN-01 US-16, FIN-02, FIN-03, FIN-13 | R35; TC-16 H01, E01, E05; `permission-gate.test.tsx` |
| `AuditLogService.record`: điền thêm cột nhãn bản ghi (D3) | Khoảng 170 nơi gọi ở mọi module ghi | FIN-01 US-01; mọi story có lệnh ghi; US-01 của FIN-21 sửa cùng tệp | E08, H07; FIN-01 TC-01 H01 đến H09, E01, R02, R03; `audit-log.e2e-spec.ts` |
| Bảng `audit_logs`: một cột và tám chỉ mục mới | Sáu tệp đọc bảng bằng Prisma: `role-at-save.ts`, `audit-log.service.ts`, `record-history.service.ts`, `journal-history.service.ts`, `monthly-report-job.service.ts`, một bước của `seed-update`; việc xóa theo hạn lưu | FIN-01 US-01, US-09; lịch sử bút toán của FIN-13; US-13, US-14 của FIN-21 | E07; bộ e2e của `audit-log`, lịch sử bút toán, báo cáo hằng tháng, xóa theo hạn lưu |
| `PERSONAL_DATA_FIELDS`, `PiiCipherService`, các hàm che số | 17 tệp ở `employees`, `partners`, `cash-sources`, `journal` | FIN-01 US-09, FIN-03 US-07, FIN-13; US-01, US-03, US-04 của FIN-21 | H52 đến H54, E29, E30; FIN-03 TC-07 H04 đến H09 |
| `maskPayrollLines` (`journal-payroll.rules.ts`) | Sổ, bút toán của FIN-13 | FIN-13 | E31; bộ e2e của dòng lương |
| `record-history.rules.ts` (danh mục trường) | `RecordHistoryService`, `RecordHistoryPanel` | FIN-01 US-06 đến US-09; US-04, US-05 của FIN-21 | H45, E36; `record-history.rules.spec.ts` |
| Locale `common.json` (`admin.tab.*`, `system.tile.*`), thêm `audit-log.json` | Mọi màn của thanh Quản trị | — | H72 (`pnpm i18n:check`) |
| Máy chủ frontend (`finny_fe/server`) | Mọi route | — | Việc 9, `server/app.test.ts` |

## Case liên story đề xuất

Chủ dự án dặn (31/12/2026): case liên story ghi thẳng vào tệp TC của US-02, không tạo `TC-lien-story.md` và không thêm vào TC của các story trước. Tám dòng dưới đã thành case H84 đến H89, E48, R58 (mục "Liên story" của tệp TC); case nào cần story khác thì chạy khi story đó đã vào `develop`.

| Đề xuất | Làm ở | Kiểm ở | Story có tên |
| --- | --- | --- | --- |
| Bấm Đăng xuất rồi đăng nhập lại: màn Nhật ký có dòng Đăng xuất, Dùng chung, "Tài khoản người dùng" | FIN-01 đăng xuất (US-01 của FIN-21) | Màn Nhật ký | US-01, US-02 |
| Bấm "Hiện" số giấy tờ của đối tác Cá nhân: màn Nhật ký có dòng Hiện, giá trị sau là tên trường, số vẫn che | FIN-03 US-07 | Màn Nhật ký | FIN-03 US-07, US-02 |
| Mở thẳng một màn không có quyền ở bất kỳ phân hệ nào: màn Nhật ký có đúng một dòng Bị từ chối với đường dẫn đó | FIN-01 US-16 | Màn Nhật ký | FIN-01 US-16, US-02 |
| Tắt ô Xem FIN-21 của một vai trò: mục Nhật ký mất khỏi menu của người giữ vai trò đó, lần lọc kế tiếp bị từ chối | FIN-01 US-08 | Màn Nhật ký | FIN-01 US-08, US-02 |
| Lọc ở màn Nhật ký rồi Xuất Excel: tệp đúng các dòng khớp bộ lọc; dòng trong tệp luôn xếp theo thời gian, mới nhất ở trên (US-03 đã chốt) | US-02 | US-03 | US-02, US-03 |
| Từ chi tiết dòng bấm "Xem lịch sử bản ghi", kể cả bản ghi đã xóa | US-02 | US-04 | US-02, US-04 |
| Từ sự cố Lệch chuỗi nhật ký bấm "Mở dòng nhật ký": màn Nhật ký mở với ô Số thứ tự điền sẵn | US-12 | Màn Nhật ký | US-12, US-02 |
| Đổi tên hiển thị của vai trò: cột Bản ghi bị tác động của dòng cũ hiện "tên mới (tên gốc)" | FIN-01 US-08 | Màn Nhật ký | FIN-01 US-08, US-02 |

## Yêu cầu chung của phân hệ (00-tong-quan.md, Yêu cầu chung)

| Dòng | Nội dung | Ở US-02 |
| --- | --- | --- |
| 1 | Giờ Việt Nam | Làm riêng ở việc 4 và 12: khoảng ngày tính theo giờ Việt Nam ở máy chủ, "hôm nay" ở trình duyệt; hiển thị dùng `lib/format-time` đã có (E02 đến E04, H03) |
| 2 | Theo Quy ước giao diện chung | Đã có nhờ phân trang, `ListSkeleton` của mindra-ui và `components/common`; riêng 50 dòng mỗi trang và câu lọc không ra làm ở việc 4, 13 |
| 3 | Trình duyệt | Chỉ cam kết Chrome (chủ dự án chốt); bàn phím ở H58, H59, H74 |
| 4 | Tệp tối đa 20 MB | Không áp dụng: không có ô tệp |
| 5 | Việc chạy theo lịch | Không áp dụng: không thêm job |
| 6 | Ghi cùng giao dịch; mặc định 7 ngày, 50 dòng | Vế ghi: đã có (FIN-01 US-01), D3 điền nhãn bản ghi ngay trong dòng nhật ký. Vế màn hình: việc 4, 12, 13 (H01, H02) |
| 7 | Đang tải, mất kết nối | Đã có nhờ `useKeptRead`, `ReloadFailureNotice`, `ReadGateDialog`, `ChoiceReadNotice`; không tự viết nhánh lỗi (R01, R02, R24, R31). Vế tệp tải lên không áp dụng |
| 8 | Nút của biểu mẫu và hộp thoại; MSG-CHUNG-37 | Chi tiết là vùng trên trang, không phải hộp thoại (D12), nên không có nút "Đóng". MSG-CHUNG-37 không áp dụng: không có biểu mẫu lưu dữ liệu, không dùng `useFormLeave`; trang vẫn nằm dưới `LeaveGuard` như mọi trang |
| 9 | Hai người cùng làm | Không áp dụng: không có lệnh ghi |
| 10 | Nút đổi chữ "Đang xử lý…" | Không áp dụng ở story này: nút Xuất Excel thuộc US-03 |
| 11 | Ô chữ nhiều dòng | Không áp dụng: không có ô nhiều dòng. Hai ô gõ có giới hạn (64, 100) dùng `LimitedInput` để cắt và hiện MSG-CHUNG-20; gửi thẳng quá dài trả mã riêng cho MSG-CHUNG-21 (L-034) |

Cơ chế dùng chung khác được dùng lại, không viết lại: `SessionGate` (trang nằm trong khung của app), `refreshAfterWrite` không cần vì không có lệnh ghi, `useOpenDialog` không cần vì chi tiết không phải hộp thoại (D12).

## Câu hỏi cho BA

Bảng đầy đủ đã gửi session điều phối.

1. Issue #134 ở finny-tai-lieu-ba: câu E1 hiện tại chỗ trên màn Nhật ký hay sau khi về Trang chủ như FIN-01 mục 6 dòng 11. Trong lúc chờ làm theo đề xuất A (về Trang chủ rồi hiện hộp, hộp của quản trị viên có liên kết "Về trang Người dùng"). Liên quan việc 15 và các case R34, R35, R39, E43.
2. Issue #135 ở finny-tai-lieu-ba: dòng có cột Phân hệ trống mà có giá trị sau (Xóa theo hạn lưu, Khôi phục sao lưu) thì ai xem được giá trị đó. Trong lúc chờ làm theo lựa chọn A (mọi người có Xem FIN-21); case R30 ghi theo A.
3. Issue #136 ở finny-tai-lieu-ba: nút "Mở bản ghi" với loại đối tượng không có trang chi tiết riêng, và với bản ghi của pháp nhân khác pháp nhân đang làm việc. Trong lúc chờ làm theo đề xuất A: bản ghi con mở trang của bản ghi cha, loại không có trang thì không hiện nút; bản ghi của pháp nhân khác thì nút mờ kèm câu A3 khi thiếu quyền Xem ở pháp nhân đó.
4. Issue #133 ở finny-tai-lieu-ba (chung với US-01): các thao tác đã có trong code mà Danh sách thao tác không nêu. Trong lúc chờ dùng tên "Đảo bút toán", "Duyệt", "Lệch sổ", "Việc chạy hỏng"; thao tác bỏ ghi sổ không hiện ở ô lọc vì không có dòng nào. Không chặn.

5. Cột Bản ghi bị tác động: chủ dự án chốt mỗi dòng giữ tên lúc ghi (D3), khác câu "hiện tên hiển thị hiện tại" của `quy-tac.md`; gửi BA xác nhận.

Câu 5 đã thành issue #137 ở finny-tai-lieu-ba (chủ dự án duyệt 30/12/2026); trong lúc chờ làm theo D3.

Từ US-03: issue #138 ở finny-tai-lieu-ba hỏi có thêm ô lọc lấy hay không lấy dòng của pháp nhân đã ngừng hoạt động. Trong lúc chờ làm theo đề xuất A: không thêm, giữ mười ô lọc. BA chọn B thì US-02 thêm ô lọc thứ 11.

Đang chờ từ trước: issue #131 ở finny-tai-lieu-ba (tên tiếng Việt của loại đối tượng và của trường); trong lúc chờ lấy nhãn trên màn hình của phân hệ gốc.

## Đặc tả khác hành vi đang có

- E1 so với FIN-01 US-16: xem mục "Hành vi E1".
- `quy-tac.md`, dòng "Số bị che": "hệ thống lưu các số này ở dạng che"; code lưu mã hóa (DEC-002). Thuộc US-01; US-02 che lúc đọc (D6).
- Ô Mã truy vết: "Chữ và số"; mã đang ghi có dấu gạch (D9).
- Danh sách thao tác có 19 thao tác; `EAuditAction` có thêm UNPOST, REVERSE, APPROVE, LEDGER_MISMATCH, JOB_FAILED và chưa có Đăng xuất (US-01). Theo luật không gỡ chức năng đã code, dòng của năm thao tác đó vẫn hiện ở màn Nhật ký; tên hiển thị tạm theo issue #133 (mục Câu hỏi cho BA, câu 4). Chủ dự án đã chốt ở US-01: bước duyệt yêu cầu đổi mã đối tác giữ ghi Duyệt; dòng Đăng xuất để trống Phân hệ; dòng Khóa tạm giữ gắn tài khoản như code.
- Menu bên đang ghi "Hệ thống", thanh thẻ bên trong ghi "Quản trị"; đặc tả gọi là menu "Quản trị". Không đổi tên mục đang có.
- UC-02 E2 (giữ kết quả lần lọc trước) khác hành vi của phần Lịch sử thay đổi sau TASK-1459; hai màn khác nhau, US-04 đối chiếu phần của mình.
- Khung Figma của FIN-21 trong tệp `7PUbmoUj7hNky7AcbRKt8d` ghi "đã chuyển sang file Finny R0 23/12, không sửa"; chưa có mã của tệp mới.
- Đặc tả và Figma hiện mã phân hệ (FIN-13, FIN-01-HR); chủ dự án chốt hiện tên phân hệ (D14).
- Figma ghi "Công ty" ở ô lọc, cột và chi tiết của màn Nhật ký; đặc tả ghi "Pháp nhân"; làm theo đặc tả (D15).
- Figma vẽ cột Thời điểm của danh sách dạng dd/mm/yyyy hh:mm, chi tiết có giây; bảng Dữ liệu của một dòng nhật ký ghi dd/mm/yyyy hh:mm:ss. Chủ dự án chốt theo đặc tả (31/12/2026): danh sách hiện cả giây, case H03.

## Chỗ story cần sửa (session này không sửa)

- Tiêu chí 7 ghi liên kết "Về trang Người dùng" cho cả hai câu; đặc tả chỉ đặt liên kết dưới câu của quản trị viên.
- `sources.figma`: thay "chưa tra node" bằng các khung 1667:211141, 1665:68151, 1665:68824, 1665:68947, 1665:69030, 1665:69077, 1665:69225, 1764:447034, 1777:66966, 1777:69457, kèm ghi chú trang đã chuyển tệp.
- `sources.sequence`: biểu đồ đã vẽ ở tệp này.
- `feasibility.gaps`: thêm hai chỗ thiếu: nhãn và ô tìm theo Bản ghi bị tác động chưa có nơi lưu (D3); giá trị trước, sau lưu mã định danh, chưa có danh mục tên trường cho phần lớn loại đối tượng (D5).
- `depends_on`: thêm FIN-01 US-16.
- Mục Open questions: thêm bốn câu hỏi ở trên sau khi có số issue.
- `test-plan.md` và `index.md` ghi US-02 hai session; ước lượng mới ở dưới.

## Rủi ro

- Dòng nhật ký ghi trước story không có nhãn lưu theo dòng: hiện tên hiện tại và không tìm được bằng ô lọc 8 (D3).
- D3 và D5 là khối lượng chính và chạm đường ghi của mọi phân hệ; US-01 sửa cùng `audit-log.service.ts`, story vào sau phải rebase.
- Thêm tám chỉ mục làm chậm mọi lần ghi nhật ký; chưa đo.
- Tên trường tiếng Việt phụ thuộc issue #131; nếu BA chọn nguồn khác nhãn màn hình thì phải sửa lại tệp locale.
- Câu hỏi 1 có thể đổi cách chặn của riêng màn này so với 53 địa chỉ còn lại.
- Chưa có mã tệp Figma mới: case so Figma ở 1440 có thể phải đổi mã khung.

## Ước lượng

Ba session `/work` (một: việc 1 đến 5 và 7, 8; hai: việc 6 và danh mục trường; ba: việc 9 đến 16) và một session `/release`. Nếu chủ dự án chọn phương án hẹp của D5 thì còn hai session `/work`.
