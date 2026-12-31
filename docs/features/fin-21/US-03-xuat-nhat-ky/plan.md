# Plan: Xuất các dòng nhật ký đang lọc ra tệp Excel

Đặc tả đối chiếu: `finny-tai-lieu-ba/docs/r0-fin-21/04-xuat-nhat-ky.md@9fdb4da`, FIN-21-UC-04. TC: [TC-03-xuat-nhat-ky.md](TC-03-xuat-nhat-ky.md) (HAPPY 41, EDGE 64, ERROR 37; 4 case BYPASS).

Giả định: US-02 đã có màn Nhật ký, route `GET /audit-logs` với mười ô lọc, hàm dựng điều kiện lọc và phạm vi pháp nhân, hàm đọc giá trị trước, sau thành các dòng "tên trường: giá trị" đã che số, hàm xét quyền xem giá trị theo phân hệ của dòng, feature `audit-log` ở frontend. Ngày 30/12/2026 chưa có dòng code nào của các phần đó. Story này gọi lại các hàm ấy, không viết bản thứ hai; tên hàm chốt khi US-02 vào `develop`.

Phần US-01 đã có (nhánh `feature/TASK-1535/fin-21-us-01-ghi-nhat-ky`, `7a5136c0`, chưa vào `develop`, theo tin của session US-01 ngày 31/12/2026): dòng Xuất ghi bằng `composeScreenEntry` ở `audit-log/screen-entry.ts`, cần thêm một giá trị vào `EAuditScreen` của `@finny/shared`; giá trị trước, sau đọc qua `maskAuditValues`. Dùng lại hai hàm này ở việc 3 và việc 6. US-01 có hai case chờ story này (E25, E26 của TC-01 FIN-21): báo session US-01 khi có code.

Phần US-02 đã có (nhánh `feature/TASK-1536/fin-21-us-02-man-nhat-ky`, chỉ backend, chưa vào `develop`, theo tin của session US-02 ngày 31/12/2026): điều kiện lọc và phạm vi dòng ở `audit-log/audit-log-query.rules.ts` (`composeAuditLogConditions`, `assertAuditLogQuery`); che và dựng giá trị trước, sau ở `audit-values.rules.ts`. Dùng lại ở việc 3 đến 5. Màn Nhật ký sắp xếp được theo cả bảy cột (`sort`, `direction` của `GET /audit-logs`); tệp không nhận hai tham số này và luôn xếp theo thời gian, mới nhất ở trên (case H87 của US-02 đã ghi theo).

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hằng số, mã lỗi, kiểu dùng chung: ngưỡng 1.000.000 dòng, giới hạn 32.767 ký tự một ô, trạng thái lượt xuất, `AUDIT_EXPORT_EMPTY`, `AUDIT_EXPORT_TOO_LARGE`, `AUDIT_EXPORT_NOT_READY` | — | `packages/shared/src/audit-export.ts`, `api-error.ts` |
| 2 | Migration thêm bảng `audit_exports` (người xuất, pháp nhân, bộ lọc, mốc số thứ tự, trạng thái, số dòng, khóa tệp ở kho lưu, khóa chống gửi lặp duy nhất theo người, các mốc thời gian) | E42 | `finny_be/prisma/schema.prisma`, migration mới |
| 3 | Hàm thuần dựng ô và trang tính: ghép "tên trường: giá trị", cắt ở 32.767 ký tự kèm câu ghi thêm, chặn chữ giống công thức, bỏ ký tự điều khiển, đầu tệp, hàng tiêu đề cột | H15 đến H17, H24, H25, H40, H41, E61, E62, E07 đến E11, E13 đến E15, E55 | `finny_be/src/modules/audit-log/audit-export-cell.rules.ts`, `audit-export-sheet.rules.ts` |
| 4 | Route đếm `GET /audit-logs/export/count`: dùng điều kiện lọc của US-02, đếm có chặn trên ở ngưỡng cộng một, trả số dòng và mốc số thứ tự | E01, E02, E44, R01, R02, R16, R27 | `audit-export.controller.ts`, `audit-export-reads.service.ts`, DTO |
| 5 | Lượt xuất: `POST /audit-logs/exports` (khóa chống gửi lặp, kiểm 0 dòng và ngưỡng), `GET` và `DELETE /audit-logs/exports/:id`; bộ chạy lần lượt từng lượt, đọc theo lô bằng số thứ tự, ghi tệp theo luồng vào kho lưu, ghi nhịp, đánh dấu hỏng khi backend khởi động lại | H13, H18 đến H23, H28, H30, E12, E16, E17, E19 đến E25, E31, R06 đến R08, R10, R15, R17, R18 | `audit-exports.service.ts`, `audit-export-runner.service.ts`, `finny_be/src/storage/file-store.ts`, `gcs-file-store.ts` |
| 6 | Route tải `GET /audit-logs/exports/:id/file`: trong một giao dịch đánh dấu đã giao bằng `updateMany` có điều kiện và ghi dòng Xuất, rồi trả tệp theo luồng | H26, H27, E26, E27, R09, R34 | `audit-export-delivery.service.ts` |
| 7 | Quyền của bốn route (Xem và Xuất dữ liệu trên FIN-21, chỉ chủ lượt, cho phép khi pháp nhân ngừng hoạt động) và bộ e2e ma trận quyền | E32, E56, R20 đến R24, R26, R28 đến R31, R36 | `audit-export.controller.ts`, `finny_be/test/audit-export.e2e-spec.ts` |
| 8 | Dọn lượt xuất quá 24 giờ trong việc 02:00 đang có | E39 đến E41 | `finny_be/src/modules/scheduler/retention-job.service.ts` |
| 9 | Máy chủ frontend: thời gian chờ chỉ tính tới khi có tiêu đề, bật cho đúng route tải tệp của lượt xuất; test | H29 | `finny_fe/server/backend-request.ts`, `backend-proxy.ts`, `app.test.ts` |
| 10 | Nút bận dùng chung: mờ, chữ "Đang xử lý…", báo đang bận cho cây truy cập | H03, H10, H11 | `finny_fe/src/components/common/busy-button.tsx`, locale `common` |
| 11 | Feature `audit-log`: bốn hàm ở `api.ts`, schema zod, hook `use-audit-export.ts` (đếm, tạo, hỏi trạng thái, tải, hủy) với `useOpenDialog`, `holdSessionUser`, `saveBlob`, `getNoSaveErrorText` | H01 đến H03, E03 đến E05, E29, E34, E35, E57 đến E60, R11 đến R14 | `finny_fe/src/features/audit-log/` |
| 12 | Nút `AuditExportButton` (ẩn theo quyền), hộp `AuditExportDialog` (lần đếm qua `ReadGateDialog`), câu báo, locale tiếng Việt và tiếng Anh | H04 đến H09, H12, H31, E33, E36 đến E38, R03 đến R05, R19, R25, R32, R33, R35, R37 | `finny_fe/src/features/audit-log/components/`, `i18n/locales/vi`, `en` |
| 13 | Kiểm trên trình duyệt ở `/release`, chạy tay bài 1.000.000 dòng trên database thử, chạy nhóm case liên story và các case cũ được dẫn mã | H32 đến H39, E18, E43, E45 đến E54 | — |

## Quyết định kỹ thuật

Các ý 1 đến 5 và ý 7 cần chủ dự án duyệt trước `/work`.

1. **Cách tạo và tải tệp tới 1.000.000 dòng (cần duyệt).** Hiện trạng: máy chủ frontend hủy cả lời gọi, kể cả phần thân đang trả về, sau `BACKEND_TIMEOUT_MS` 15 giây (`finny_fe/server/backend-request.ts`); trình duyệt tự hủy sau 20 giây (`REQUEST_TIMEOUT_MS`). Sổ FIN-13 dựng cả tệp trong bộ nhớ rồi trả trong một lời gọi (`ledger-export.service.ts`); danh mục tài khoản, đối tác dựng tệp ở trình duyệt. Cả hai cách không tới được 1.000.000 dòng.
   - **Đề xuất (A): lượt xuất chạy nền.** Bốn lời gọi ngắn, lời gọi nào cũng dưới 15 giây: đếm, tạo lượt (trả 202), hỏi trạng thái mỗi 2 giây, tải tệp. Backend đọc nhật ký theo lô 5.000 dòng bằng số thứ tự, ghi tệp theo luồng thẳng vào kho lưu, không giữ cả tệp trong bộ nhớ. Riêng route tải tệp, máy chủ frontend chỉ tính 15 giây cho tới khi nhận tiêu đề, sau đó để thân tệp chảy tới hết; trình duyệt đặt thời gian chờ riêng 15 phút cho lời gọi này. Mọi lời gọi vẫn có thời gian chờ.
   - Phương án B: một lời gọi trả tệp theo luồng, bỏ giới hạn 15 giây cho route đó. Ít code hơn, không cần bảng. Nhược: tiêu đề 200 đã gửi thì không báo được lỗi tạo tệp (E2); một kết nối database và một kết nối HTTP bị giữ nhiều phút; mất mạng giữa chừng phải tạo lại từ đầu.
   - Phương án C: backend trả dữ liệu từng trang, trình duyệt dựng tệp như danh mục tài khoản. Loại: 1.000.000 dòng không vừa bộ nhớ của tab, và việc che số, cắt ô phải làm ở máy chủ.
   - Phương án D: như A, nhưng trình duyệt tải tệp bằng địa chỉ có chữ ký của kho lưu, không qua máy chủ frontend. Không phải sửa giới hạn 15 giây; đổi lại phải cấp quyền ký cho tài khoản dịch vụ, mở thêm nguồn trong chính sách nội dung của trang, và tệp không còn đi qua lớp kiểm phiên của Finny.
2. **Thư viện ghi tệp Excel theo luồng (cần duyệt).** `write-excel-file` đang dùng nhận cả mảng dòng trong bộ nhớ. Đề xuất thêm `exceljs` ở backend, chỉ dùng bộ ghi theo luồng của nó, ghim phiên bản. Phương án khác: tự ghi XML của trang tính và nén theo luồng. Việc đầu tiên của `/work` là chạy thử 1.000.000 dòng với thư viện được chọn rồi mới dựng tiếp.
3. **Dòng Xuất ghi lúc tệp được giao lần đầu (cần duyệt).** Biểu đồ của UC-04 ghi dòng Xuất sau khi trình duyệt tải tệp. Lượt tạo xong mà không ai tải (đóng tab, bấm "Không") thì không có dòng Xuất. Tải lại cùng lượt sau khi đứt mạng không ghi dòng thứ hai. Khác mẫu FIN-13, nơi dòng được ghi trước khi trả tệp trong cùng một lời gọi.
4. **(Đã đổi, xem dưới.) Bấm "Không", Esc hoặc rời màn khi đang xử lý thì hủy lượt.** Áp nguyên câu "Bấm "Không" thì hộp thoại đóng, không tạo tệp". Tệp lớn có thể mất vài phút; không giữ người dùng trong hộp.
5. **Nội dung tệp luôn bằng tiếng Việt (cần duyệt).** Tên cột, tên thao tác, loại đối tượng, tên trường do backend ghi; bảng tên hiện chỉ có tiếng Việt ở backend (`record-history.rules.ts`, issue #131). Nút, hộp hỏi và câu báo có đủ tiếng Việt và tiếng Anh.
6. Số dòng ở hộp hỏi và số dòng trong tệp là một: lần đếm trả kèm số thứ tự lớn nhất lúc đếm, lượt xuất chỉ lấy dòng tới mốc đó (bài học L-035). Đầu tệp cần số dòng trước khi ghi dòng, nên lượt đếm lại lúc bắt đầu; số dòng ghi được khác số ở đầu tệp thì lượt hỏng (E2).
7. **Ngưỡng của bài tải lớn E43 (cần duyệt):** 1.000.000 dòng tạo xong trong 10 phút, bộ nhớ backend tăng không quá 300 MB, màn khác trả lời dưới 2 giây. Bài này chạy tay trên database thử, không chạy trong CI; CI kiểm biên bằng ngưỡng và cỡ lô đặt nhỏ ở test (E22, E23, R18) và bằng số đếm giả (E02, R02).
8. Mỗi lúc backend chạy một lượt; lượt sau chờ, nút vẫn ghi "Đang xử lý…". Tệp tạm nằm ở kho lưu, không có dòng trong `stored_files` nên không hiện ở Kho tệp; việc 02:00 dọn sau 24 giờ. Chỉ người tạo lượt hỏi, hủy, tải được; người khác nhận 404.
9. Ô chữ lấy từ dữ liệu người dùng gõ được chặn công thức như các tệp trình duyệt dựng (`typedTextCell`, FIN-02 QT-89 p). Sổ FIN-13 dựng ở máy chủ hiện chưa có phép chặn này; story này không sửa sổ FIN-13.
10. Xuất theo bộ lọc đang áp cho danh sách, không theo ô đang gõ dở hay đang báo lỗi (E05).
11. Lỗi lúc đếm là lỗi đọc: dùng `ReadGateDialog` và câu lỗi đọc kèm "Tải lại" (L-012, L-039). Câu E2 chỉ dùng cho lỗi từ bước tạo tệp trở đi. Mất kết nối lúc xuất dùng `getNoSaveErrorText`, không dùng MSG-CHUNG-34 vì không có dữ liệu nhập nào để lưu.

Chủ dự án duyệt ngày 31/12/2026: ý 2 (thư viện `exceljs`), ý 3 (dòng Xuất ghi lúc giao tệp lần đầu), ý 5 (nội dung tệp chỉ có tiếng Việt, đã báo QC ở TASK-1537), ý 7 (ngưỡng của bài E43). Ý 1 (lượt xuất chạy nền, hỏi trạng thái mỗi 2 giây) cũng đã duyệt ngày 31/12/2026; chưa dựng kênh máy chủ đẩy tin vì Finny chưa có kênh nào và kênh đó cũng bị giới hạn 15 giây cắt.

Chủ dự án đổi ý 4 ngày 31/12/2026: đã bấm "Xuất" thì lượt không dừng. "Không" và Esc chỉ đóng hộp; lượt chạy tiếp, nút "Xuất Excel" mờ và ghi "Đang xử lý…" tới khi có kết quả; chuyển sang màn khác của Finny thì lượt vẫn chạy và tệp vẫn tải về (E57 đến E60). Vì vậy trạng thái lượt đang chạy giữ ở một store của feature `audit-log`, gắn ở khung trang, không ở component của màn. Tải lại trang hoặc đóng tab thì không còn ai nhận tệp: lượt tự hết hạn, không có dòng Xuất (E29). Bỏ route `DELETE /audit-logs/exports/:id` và trạng thái đã hủy.

Chủ dự án chốt ngày 31/12/2026, không hỏi BA:

- Tên tệp bằng tiếng Anh: `Audit log {từ ngày} to {đến ngày}.xlsx`, ngày dạng dd-mm-yyyy; lọc theo Số thứ tự thì `Audit log no. {số thứ tự}.xlsx` (H40, E55).
- Pháp nhân đang làm việc ngừng hoạt động vẫn xuất được: các route của story mang `@AllowInactiveCompany()` (E56).
- Tệp có 14 cột như màn hình: Pháp nhân liên quan không thành cột, Người chạy lệnh và văn bản ghi trong cột Người thao tác (H41).
- Dòng trong tệp xếp theo thời gian, mới nhất ở trên, không theo cách sắp trên màn (E61).

Câu hỏi cho BA: issue #138 ở finny-tai-lieu-ba đã có trả lời (chọn A): không thêm ô lọc cho pháp nhân ngừng hoạt động; dòng của pháp nhân ngừng hoạt động hiện và được xuất như mọi dòng khác.

## Khác plan khi làm (/work, 31/12/2026)

- **Thư viện ghi tệp: `exceljs`, theo quyết định của chủ dự án ngày 31/12/2026.** Bài thử 1.000.000 dòng cho thấy bộ ghi theo luồng của `exceljs` vẫn giữ cả trang tính trong bộ nhớ, khoảng 660 MB (17 giây), vượt ngưỡng 300 MB của ý 7; cách tự ghi XML và nén bằng `archiver` chỉ tốn khoảng 93 MB (57 giây). Chủ dự án chọn giữ `exceljs` vì không cho rằng một lần xuất tới gần 1.000.000 dòng. Ngưỡng 300 MB của ý 7 vì vậy không còn áp cho bài E43; lớp `XlsxStreamWriter` giữ nguyên giao diện nên đổi lại được mà không đụng phần chạy nền.
- Bỏ route `DELETE` (ý 4 đã đổi). Bốn route: `GET /audit-logs/export/count`, `POST /audit-logs/exports` (202), `GET /audit-logs/exports/:id`, `GET /audit-logs/exports/:id/file`.
- Frontend nằm ở feature riêng `audit-export`, không ở `audit-log`, để không đụng feature của US-02 khi hai nhánh gộp. Trang Nhật ký của US-02 gắn `<AuditExportButton filter={...} />`; `AuditExportNotices` đã gắn ở `AppLayout`.
- Nút bận dùng chung nằm ở `@mindra-ui` (`BusyButton`), vì feature không được nhập từ `components/common`.
- Lần đếm chạy ngay khi bấm "Xuất Excel" (nút ghi "Đang xử lý…"), không qua `ReadGateDialog`; lỗi đếm hiện trong hộp bằng `ReadFailure` kèm "Tải lại".
- Hai chỗ ghép US-01 với US-02 đã sửa trên nhánh này: tên của `LOGOUT` và `AUDIT_LOG` trong `audit-log-api.ts`; dòng Đăng nhập, Đăng xuất không có nhãn bản ghi (`audit-log.service.ts`).

Chưa làm được, chờ story khác:

- Gắn nút vào trang Nhật ký và kiểm trên trình duyệt: chờ frontend của US-02.
- Tên trường tiếng Việt trong hai ô giá trị: backend chưa có bảng tên (issue #131); tệp đang ghi key kỹ thuật (H16 chưa đạt phần tên trường).
- Dòng lương của bút toán gộp và che theo FIN-13 (H19): chưa làm ở màn hình lẫn tệp.
- Bài 1.000.000 dòng thật qua cả backend và database (E43), bài đếm trên bảng lớn (E44).

Test: unit backend 3.457 đạt; e2e `test/audit-export.e2e-spec.ts` 32 case đạt, chạy trên Postgres 16 và Redis dựng tại máy, kho lưu là máy chủ giả viết tay (không phải `fake-gcs-server` của CI). Hai case của `scheduled-jobs.e2e-spec.ts` (H48, H78) đỏ cả khi gỡ thay đổi của story này.

## Đặc tả đổi sau khi lập plan

Đã so bản `9fdb4da` với bản `7957848` (FIN-21 v2.51, 31/12/2026) cho `04-xuat-nhat-ky.md` và ba mục của `quy-tac.md` trong phạm vi:

- Bước 4 thêm "Cột Bản ghi bị tác động ghi giống trên màn" (issue #137): code đã ghi nhãn lúc ghi dòng (`objectLabel`), dòng cũ chưa có nhãn lấy tên hiện tại như màn hình. Riêng vai trò phải hiện tên hiển thị hiện tại: tệp đang lấy nhãn đã lưu, chờ cách làm của màn hình ở US-02 (E64).
- Dòng để trống cột Phân hệ thì tệp có đủ giá trị trước, sau (issue #135): code đã làm vậy, có e2e (E63).
- Issue #131: tên trường theo nhãn của ô trên màn của phân hệ gốc. Chưa có bảng tên ở backend; việc còn lại như mục "Chưa làm được".
- Issue #133 thêm bốn tên thao tác (Ghi đảo, Duyệt, Lệch sổ, Việc chạy hỏng): tệp lấy tên từ bảng tên thao tác của US-02, không có bảng riêng.
- Issue #138: không thêm ô lọc; không đổi gì.

Không chỗ nào của bản mới trái các quyết định của chủ dự án ngày 31/12/2026.

## Bug QC và hành vi đang có trên cùng màn

Màn Nhật ký chưa có code nên chưa có task `[Bug]` nào của QC trên màn này. Tra Tasky ngày 31/12/2026 (1.517 task, lọc tiêu đề có "Bug" cùng "xuất", "Excel", "export", "tệp xuất"): không có bug nào của QC về xuất tệp Excel. Phần dưới tra thêm bằng `git log` và các file TC.

| Hành vi đang có | Ở đâu | Story này làm gì |
| --- | --- | --- |
| Chữ người dùng gõ mà giống công thức được thêm dấu nháy trong tệp xuất (FIN-02 QT-89 p) | `finny_fe/src/lib/workbook.ts`, commit `8fb9f5fc`, PR #196 | Giữ cùng quy tắc ở tệp dựng tại máy chủ (E13) |
| Bấm lần hai khi nút chưa kịp khóa không tạo tệp thứ hai | `useLedgerExport` ở `finny_fe/src/features/ledger/hooks.ts`, `useAccountExport` | Giữ: cờ bận trong hook, cộng khóa chống gửi lặp ở máy chủ (E03, E24) |
| Người khác đăng nhập cùng trình duyệt thì không lưu tệp, không báo dưới tên người mới (FIN-01 US-17) | `holdSessionUser` ở `finny_fe/src/lib/session-user.ts` | Dùng lại (E35) |
| Không có dòng để xuất thì báo ở góc màn hình, không có tệp, không ghi dòng Xuất | `ledgerErrors.exportEmpty`, `use-export-error-toast.ts` | Cùng hành vi, câu của E1 (R01) |
| Lệnh ghi quá thời gian chờ không tự gửi lại | `requestBackend`, `apiClient` | Giữ; bấm lại dùng cùng khóa chống gửi lặp (R13) |
| Thiếu quyền khi gửi lệnh: về Trang chủ rồi hiện MSG-CHUNG-01 (FIN-01 US-16, TASK-1383) | `require-auth.tsx`, `RefusalContext` | Không đổi; R33 kiểm theo cơ chế đó |

Đặc tả mới khác hành vi đang có: dòng Xuất của sổ FIN-13 được ghi trước khi tệp rời máy chủ, còn UC-04 vẽ ghi sau khi tải (quyết định 3); Quy ước giao diện chung ghi "đúng các cột đang xem" còn UC-04 ghi đủ cột của bảng dữ liệu (làm theo UC-04).

## Bảng ảnh hưởng

Tìm bằng `git grep` ngày 30/12/2026 trên `1b4c32c3`.

| Thứ bị chạm | Nơi khác dùng (`git grep`) | Story bị chạm | Case kiểm |
| --- | --- | --- | --- |
| `requestBackend` và thời gian chờ 15 giây | `server/auth-routes.ts`, `server/backend-proxy.ts`, `server/token-refresh.ts` | Mọi route của mọi phân hệ | H29 (route khác vẫn nhận 504); chạy lại `finny_fe/server/app.test.ts`, `auth-refresh.test.ts` |
| `FileStore` thêm ghi và đọc theo luồng | `file-storage.service.ts`, `uploaded-files.service.ts`, `gcs-file-store.ts` | FIN-13 tệp đính kèm, FIN-02 năm tài chính, nguồn tiền, US-06, US-07 | Chạy lại `gcs-file-store.spec.ts`, `file-storage.service.spec.ts`; không đổi hàm đang có |
| `RetentionJobService` (việc 02:00) | `scheduler-cron.service.ts`, `retention.rules.ts` | FIN-01 xóa theo hạn lưu, dọn tệp chưa gắn; US-13 | E39 đến E41; chạy lại test của việc 02:00 |
| Điều kiện lọc và phạm vi pháp nhân của US-02 | Chưa có code | US-02, US-04 | H21 so tệp với route danh sách cho từng ô lọc |
| Dòng nhật ký Xuất mới (`EAuditAction.Export`, loại đối tượng `SCREEN`, phân hệ FIN-21) | `access-review.service.ts`, `account-reads.service.ts`, `ledger-export.service.ts`, `misa-account-reads.service.ts`, `partners.service.ts` ghi cùng loại dòng | US-02 (hiện dòng), US-14 (đếm trong báo cáo ngoại lệ) | H36, H38 |
| `apiNamedFileClient`, `saveBlob` (dùng lại, thêm thời gian chờ riêng) | `features/ledger`, `journal-book`, `payroll-import`, `company`, `reconciliation` | FIN-13, FIN-02 | Chạy lại `api-client.test.ts`, `file-download.test.ts` |
| Nút bận dùng chung (mới) | Chưa nơi nào có chữ "Đang xử lý…" trên nút | US-06, US-07, US-09, US-10, US-15 | H39 |
| `packages/shared/src/api-error.ts` | Mọi feature | — | `pnpm --filter @finny/shared build`, type-check hai app |

## Case liên story

Theo lời dặn của chủ dự án ngày 31/12/2026, case liên story nằm ngay trong file TC của story: mục "Liên story: ảnh hưởng lên story và phân hệ khác" (H36 đến H39, E45 đến E54) và bảng "Case cũ chạy lại". Không tạo `TC-lien-story.md`, không sửa file TC của story khác. H38, H39, E47, E54 chạy được khi US-14, US-06 đến US-10, US-15, US-09, US-04 có code; trước đó ghi BYPASS kèm lý do ở `/release`. E45, E46 theo trả lời issue #135, #137.

## Yêu cầu chung của phân hệ

Từng dòng của `00-tong-quan.md@9fdb4da`, mục Yêu cầu chung.

| Dòng | Áp cho story này | Cách có |
| --- | --- | --- |
| 1. Giờ Việt Nam | Có: cột Thời điểm, thời điểm xuất, biên ngày của bộ lọc | Biên ngày: đã có nhờ điều kiện lọc của US-02. Cột và đầu tệp: làm riêng ở việc 3, dùng `BUSINESS_TIME_ZONE` của `common/rules/calendar.ts` |
| 2. Quy ước giao diện chung | Có: hộp xác nhận, câu báo 5 giây ở góc, số có dấu chấm phân cách nghìn | Đã có: `Dialog` của mindra-ui, `useOpenDialog`, `useToast`, hàm định dạng số đang dùng |
| 3. Trình duyệt, bàn phím | Có: Enter, Esc, Tab ở hộp hỏi; chỉ cam kết Chrome | Đã có nhờ `Dialog`; kiểm ở H06 đến H08 |
| 4. Tệp đính kèm tối đa 20 MB | Không áp dụng: story không tải tệp lên | — |
| 5. Việc chạy theo lịch | Một phần: chỉ thêm bước dọn tệp xuất tạm vào việc 02:00 | Chạy đúng giờ, chạy bù, báo việc hỏng: đã có nhờ `JobRunnerService`; bước dọn làm riêng ở việc 8 |
| 6. Dòng nhật ký ghi cùng giao dịch; mặc định 7 ngày, 50 dòng | Có: dòng Xuất ghi cùng giao dịch với việc đánh dấu đã giao tệp | Đã có nhờ `AuditLogService.record` trong giao dịch; làm ở việc 6. 7 ngày và 50 dòng là của US-02; tệp không theo trang |
| 7. Đang tải, mất kết nối | Có: lần đếm, lệnh xuất, lần tải tệp. Thanh tiến độ tải lên: không áp dụng | Lần đếm: `ReadGateDialog`. Lệnh xuất: `getNoSaveErrorText`. Không dùng MSG-CHUNG-34 |
| 8. Nút của hộp thoại, rời biểu mẫu | Một phần: nút việc "Xuất" và nút "Không", Esc như "Không". MSG-CHUNG-37 và hộp báo trùng tệp: không áp dụng, hộp không có ô nhập | Đã có nhờ `Dialog`; không dùng `useFormLeave`, `LeaveGuard` |
| 9. Hai người cùng làm một việc | Không áp dụng: dòng này áp cho Tệp đính kèm, Kho tệp, báo cáo ngoại lệ, sự cố. Hai người cùng xuất thì mỗi người một tệp, một dòng Xuất (E25) | — |
| 10. Nút mờ và ghi "Đang xử lý…" | Có: nút "Xuất Excel" lúc đếm và nút "Xuất" lúc xuất | Chưa có cơ chế dùng chung: làm nút bận dùng chung ở việc 10, các story khác của FIN-21 dùng lại |
| 11. Ô nhập chữ nhiều dòng | Không áp dụng: story không có ô nhập. Bộ lọc gửi thẳng quá dài dùng lại phép kiểm và mã lỗi của US-02 (R16) | — |

Cơ chế dùng chung trong `lessons.md`: dùng `SessionGate` (có sẵn ở router), `ReadGateDialog`, `useOpenDialog`, `refreshAfterWrite` (sau khi xuất, đọc lại danh sách nhật ký để thấy dòng Xuất mới); `useKeptRead` là của màn Nhật ký ở US-02; không dùng `useFormLeave`, `LeaveGuard`, `ChoiceReadNotice`, `LimitedInput` vì story không có biểu mẫu, ô chọn hay ô nhập.

## Ước lượng số session /work

Hai session `/work` theo phương án A: một cho backend (việc 1 đến 8), một cho máy chủ frontend và frontend (việc 9 đến 12), kèm `/release` ở session thứ hai; bài E43 chạy tay thêm khoảng nửa session. Chọn phương án B thì còn một session, như ước lượng ban đầu ở `index.md`. Chỉ bắt đầu được khi US-02 đã vào `develop`.
