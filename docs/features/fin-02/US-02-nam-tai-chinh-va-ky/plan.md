# Plan: Năm tài chính và kỳ

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu dùng chung: trạng thái năm và kỳ, kiểu view năm, kỳ; mã lỗi 5a đến 5g, 1a, 1b, 3a, 3b, 3e, 4a, 4b, năm vừa bị đổi hoặc xóa; giới hạn 20 MB | — | `packages/shared/src/fiscal-year.ts`, `api-error.ts`, `index.ts` |
| 2 | Quy tắc thuần: năm kế tiếp điền sẵn, thứ tự kiểm của sơ đồ luồng (ngày kết thúc sau ngày bắt đầu, 5a, 5b, 5f, 5e, 5c, 5d), điều kiện phải hỏi lại, sinh kỳ tháng (kỳ đầu giữa tháng, kỳ khóa sẵn), ngày phát hành hợp lệ theo giờ Việt Nam | H02, H03, H06, H14, E01, E02, E07, R02–R09, R13, R16, R17 | `finny_be/src/modules/fiscal-years/fiscal-year.rules.ts` (+ `.spec.ts`), `common/rules/calendar.ts` |
| 3 | Đọc: danh sách năm của công ty đang làm việc kèm số kỳ đã khóa, lọc trạng thái, nhãn Thiếu tệp; danh sách kỳ của một năm; giá trị điền sẵn của biểu mẫu mở năm | H01, H04, R31 | `fiscal-year-reads.service.ts`, `fiscal-year.view.ts`, `fiscal-years.controller.ts`, `dto/` |
| 4 | Mở năm: kiểm và ghi năm, kỳ, kỳ đầu tiên của công ty trong một `prisma.serializable`; ô kỳ đầu tiên chỉ Kế toán trưởng; cờ xác nhận cho hộp hỏi 5d; ghi nhật ký | H02, H03, H06, H13, H14, E03, E10, E12, R01–R09, R29 | `fiscal-year-writes.service.ts`, `fiscal-year-errors.ts`, `fiscal-year-audit.ts`, `test/fiscal-years.e2e-spec.ts` |
| 5 | Tệp của năm: nhận tệp bất kỳ tối đa 20 MB cho bản chụp thông báo và tệp báo cáo, lưu vào kho tệp trước khi ghi năm, tải về; kho tệp lỗi thì không ghi năm | H05, E06, R10, R18, R32 | `fiscal-year-files.service.ts`, `fiscal-years.controller.ts`, `test/fiscal-years.e2e-spec.ts` |
| 6 | Sửa năm: ô khóa theo lịch sử khóa kỳ (QT-15 c, QT-14.1 e, QT-93 h), nối liền năm trước và sau (1a, 1b), sinh lại kỳ chưa khóa, đổi kỳ đầu tiên; kiểm bản ghi vừa bị người khác đổi | H07, H08, H15, E13, R14, R15, R30 | `fiscal-year-writes.service.ts` |
| 7 | Ngày phát hành lần đầu: 3a, 3e, thiếu tệp vẫn lưu; loại thông báo kiểm soát mới gửi Tổng giám đốc (Bảng 3.1 dòng 26); ngày đã điền thì từ chối xóa trắng (3b) và đổi | H09, H10, H16, E05, R16–R20, R33 | `fiscal-year-writes.service.ts`, `notifications/notification-kinds.ts`, `notification-templates.ts`, `fiscal-year-notices.service.ts` |
| 8 | Xóa năm: 4a (lựa chọn chính sách, lịch sử khóa kỳ), 4b, xóa kỳ theo, bỏ kỳ đầu tiên khi xóa năm đầu; cùng `prisma.serializable` với mở năm | H11, H12, E04, R21–R23 | `fiscal-year-writes.service.ts`, `test/fiscal-years.e2e-spec.ts` |
| 9 | Phân quyền theo ô FIN-02 trên từng route, từ chối Quản trị, công ty ngừng hoạt động chỉ xem | R24–R28 | `fiscal-years.controller.ts`, `fiscal-years.module.ts`, `app.module.ts` |
| 10 | Frontend, trang Lối vào Danh mục: nhóm và mục theo quyền Xem, thay cho việc chuyển thẳng | H01, E14 | `finny_fe/src/pages/catalogs-page.tsx` (+ test), `constants/paths.ts`, `i18n/locales/*/` |
| 11 | Frontend, feature `fiscal-year`: api, queries, hooks, schemas; trang danh sách năm (lọc, cột thao tác, nhãn Thiếu tệp, trạng thái trống) và trang danh sách kỳ | H01, H04, R24, R26–R28 | `finny_fe/src/features/fiscal-year/`, `pages/fiscal-years-page.tsx`, `pages/fiscal-year-periods-page.tsx`, `router.tsx` |
| 12 | Frontend, hộp thoại mở năm và sửa năm (đủ trường Bảng 4.3 theo khung 673:136898), hộp hỏi 5d, hộp xác nhận xóa, hỏi lại khi Hủy, câu báo lỗi dưới ô, câu báo khi xong; khóa locale vi, en | H02–H15, E08–E11, R01, R11, R12 | `features/fiscal-year/components/`, `fiscal-year-error-text.ts`, `i18n/locales/*/fiscal-year.json`, `i18n/resources.ts` |

## Quyết định kỹ thuật
- Ba bảng của đợt 2 đã có trên `develop`. Có một migration mới chỉ thêm cột cho phép trống `stored_files.attachedAt` (`20261218100000_stored_files_attached_at`), sinh ra từ review round 1: việc dọn tệp 02:00 chỉ xóa tệp chưa từng gắn, nên tệp gỡ khỏi năm hoặc tệp của năm đã xóa được giữ lại (FIN-21 QT-22 d). Tệp đã từng gắn không gắn lại được cho bản ghi khác. Chưa có việc dọn tệp đã gỡ theo hạn lưu trữ: thuộc kho tệp FIN-21.
- Mở năm, sửa ngày và xóa năm cùng chạy trong `prisma.serializable` vì luật "các năm nối liền nhau" không biểu diễn được bằng unique index; trùng năm còn được chặn bằng unique `(companyId, year)`. E03 và E04 là test e2e.
- Hộp hỏi 5d: lệnh mở năm mang cờ "đã xác nhận"; thiếu cờ mà năm đầu thuộc diện phải hỏi thì backend trả mã riêng để frontend hiện hộp hỏi, không lưu. Lệnh gửi thẳng không lách được hộp hỏi.
- Tệp tải lên trước bằng lệnh riêng `POST /fiscal-years/files`, rồi lệnh mở năm hoặc sửa năm gửi mã tệp (như giấy tờ ngân hàng của FIN-01); chỉ gắn được tệp do chính người gọi tải lên và chưa bản ghi nào giữ. Tệp đi trong thân JSON dạng base64, vì server của frontend chỉ chuyển lệnh ghi dạng JSON để chống CSRF và đã nhận thân tới 32 MB; không mở thêm đường multipart. Chưa làm phần phát hiện tệp trùng và mã kiểm tra tệp của FIN-21. Story 3 đã thay đường này bằng một lệnh tải tệp multipart chung `POST /files` cho mọi biểu mẫu (xem plan.md của US-03, mục Quyết định kỹ thuật).
- 5e (năm sau năm đầu không bắt đầu ngày đầu quý) không tới được qua màn hình, vì năm trước luôn kết thúc ngày cuối quý; R05 dựng dữ liệu qua database.
- Cần user duyệt: cho tới story 3, ngày phát hành đã điền thì ô chỉ xem; lệnh gửi thẳng đổi ngày bị từ chối bằng câu QT-93 h (R20). Đặc tả ghi đổi ngày là đề nghị chờ Tổng giám đốc (3c), phần đó làm ở story 3.
- Thông báo dòng 26 điền tên người làm thay cho chức danh, như thông báo đổi mức kiểm soát của US-01 (đang chờ BA ở issue #6).
- Kiểm "bản ghi vừa bị người khác đổi" bằng `updatedAt` gửi kèm lệnh sửa và xóa, như các biểu mẫu FIN-01.
- Issue #13 (BA trả lời 17/12/2026): năm đã điền ngày phát hành mà chưa có tệp thì gắn tệp báo cáo lần đầu lưu ngay, không gửi thêm thông báo kiểm soát (H16, thuộc việc 7 và 12). Gắn tệp kèm đổi ngày, hoặc thay tệp đã có, là đường 3c của story 3: lệnh bị từ chối (R33).
- `GET /fiscal-years/defaults` chỉ cần ô Xem: biểu mẫu Sửa đọc `canChooseFirstPeriod` ở đây, người chỉ có Xem và Sửa vẫn mở được.
- `apiClient` nhận `timeoutMs` cho riêng một lời gọi; tải tệp chờ 120 giây, các lời gọi khác giữ 20 giây. Chặng từ server của frontend tới backend vẫn 15 giây, tính sau khi đã đọc xong thân lệnh.
- Tệp tải về luôn là `application/octet-stream` kèm tên gốc ở thuộc tính `download`, không mở trong trình duyệt.
- Khác câu BA chốt, do app chưa có cơ chế: câu báo khi xong hiện bằng khung thông báo trên danh sách (như Hệ thống tài khoản), chưa phải ở góc màn hình 5 giây.
- Câu "năm vừa bị người khác đổi hoặc xóa" lấy tên người, vai trò và giờ từ dòng nhật ký mới nhất của năm. Vai trò là vai trò cho quyền làm việc đó lúc lưu, đứng trước theo QT-24 a khi có nhiều (từ 29/12/2026); không tìm ra thì câu bỏ phần vai trò.
- Ô tệp báo cáo chỉ bật khi đã có ngày phát hành (backend từ chối tệp báo cáo không kèm ngày).
- Chưa làm (reviewer nêu, mức nhỏ): bảng tệp chưa có cột mục đích, nên tệp tải qua đường của năm tài chính có thể được chính người đó gắn làm giấy tờ ngân hàng; thân lệnh 28 MB được đọc trước khi kiểm đăng nhập, như đường nhập đối tác; nhãn "Pháp nhân" giữ theo Figma và phần còn lại của app dù đặc tả mới ghi "Công ty".
- Issue #15 và #16 (BA trả lời 17/12/2026): xóa năm đầu khi còn năm sau thì kỳ đầu tiên về kỳ 1 của năm còn lại (H17, việc 8); dòng mô tả hộp thoại Sửa và cột Ghi chú của kỳ (E15, E16, việc 11, 12). Phần cần bút toán của hai câu trả lời này chờ FIN-13.
- Câu "bản ghi vừa bị đổi" của FIN-01 mục 6 dòng 7 còn hai ý chưa làm: chính người dùng đổi ở thẻ trình duyệt khác thì câu phải là "Bạn vừa đổi ... ở thẻ trình duyệt khác lúc ..." (hiện nêu tên chính họ); người giữ nhiều vai thì nêu vai dùng lúc lưu (nhật ký chưa lưu vai, việc của FIN-01). Đã ghi backlog harness.
- Review: round 1 FAIL (4 critical), round 2 PASS. Sau round 2 sửa thêm bốn minor: ô Kỳ đầu tiên trở về kỳ đã lưu khi năm và ngày trở về giá trị cũ, component không import `api.ts`, kiểm ngày phát hành trước hộp hỏi 5d, một tệp không nằm ở cả hai ô của một năm.

## TASK-1247 (23/12/2026)

Cập nhật chữ theo đặc tả fb1f16c, chỉ đổi chữ. Kế hoạch chung ở [plan của US-03](../US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247: việc 18 (hộp xác nhận xóa năm, case H18).
