# Plan: Gán vai trò, ma trận quyền, rà soát quyền và phiên

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: bảy vai trò Gửi ngay, khóa cứng Bảng 3.1a, nghĩa ô theo hàng, kiểu dữ liệu và mã lỗi của gán, gỡ, ma trận, rà soát, phiên | — | `packages/shared/src/permission.ts`, `role-admin.ts` (mới), `access-review.ts` (mới), `api-error.ts` |
| 2 | Quy tắc gán thuần (không DB): đã gán, cặp cấm QT-27, Được kiêm nhiệm QT-36, QT-45.1, tự gán, Tổng giám đốc; trả mã nhánh 3a đến 3i | R01 đến R06, R08, E07 đến E10 | `finny_be/src/modules/roles/role-assignment.rules.ts` (+spec) |
| 3 | Gán vai trò: kiểm lại trong `serializable`, khóa dòng pháp nhân và người dùng (QT-11a), nghỉ việc 3i, ghi một lần, kết thúc phiên, nhật ký, tin Gửi ngay; route có `@ConfirmPassword` khi có vai trò Gửi ngay | H03, H04, H06, E02 đến E04, E12, R07, R12, R13 | `roles/role-assignments.service.ts`, `roles.controller.ts`, `roles.module.ts` |
| 4 | Gỡ vai trò: G1b, G2a, G2c kiểm lại trong giao dịch, G2d trả cờ cần hỏi lại, kết thúc phiên, nhật ký, tin | H07 đến H09, E01, E06, E11, E13, E14, R09 đến R11 | `roles/role-removals.service.ts` |
| 5 | Thông báo kiểm soát: gỡ vai trò, lưu ma trận (QT-40 d), đổi tên vai trò, kết thúc phiên của Tổng giám đốc | H04, H08, H15, H17, H30 | `notifications/notification-kinds.ts`, `notification-templates.ts`, `control-recipients.service.ts` |
| 6 | Trang chi tiết người dùng trả khối vai trò theo pháp nhân kèm quyền gán, gỡ từng khối, ghi chú Xem báo cáo, ghi chú trưởng phòng | H01, H05, E11, E12, R05 | `users/user-directory.service.ts`, `user-admin.view.ts` |
| 7 | Ma trận: đọc chín vai trò kèm số người đang giữ, ô theo hàng; quy tắc lưu thuần (QT-30, QT-31, QT-40 e); lưu cả lô theo `roles.version`, nhật ký từng ô, đếm người bị ảnh hưởng | H10, H13, H14, H16, E05, E16 đến E18, E20, R14 đến R17 | `roles/role-matrix.rules.ts` (+spec), `roles/role-matrix.service.ts` |
| 8 | Sửa tên, mô tả vai trò: trống, trùng tên vai trò, trùng tên mục menu (không phân biệt hoa thường), nhật ký, tin kèm tên gốc | H17, E21, R18, R19 | `roles/role-definitions.service.ts` |
| 9 | Rà soát quyền: danh sách theo pháp nhân có quyền Xem, lọc, phân trang 50, các dòng cần chú ý trong phạm vi (Đã khóa, kiêm nhiệm, không hồ sơ, không đăng nhập 90 ngày, nghỉ việc, thiếu CCCD, Được kiêm nhiệm chưa rà lại); ghi nhật ký lần In | H18 đến H23, H25, E22, E23 | `access-review/access-review.service.ts`, `access-review.rules.ts` (+spec), controller, module |
| 10 | Phiên và lượt đăng nhập của người khác: danh sách theo phạm vi, lượt của email không có tài khoản chỉ người có quyền Xem tại HL thấy; kết thúc một phiên, kết thúc tất cả phiên của một người | H26 đến H30, E23 đến E28, R20 | `sessions/sessions.service.ts`, `access-review/session-review.service.ts`, `login-attempt-review.service.ts` |
| 11 | Test e2e: đồng thời và quy tắc DB (E01 đến E06), quyền theo pháp nhân, khóa cứng gọi thẳng API | E01 đến E06, R13, R16, R20 | `finny_be/test/roles.e2e-spec.ts`, `access-review.e2e-spec.ts` |
| 12 | Frontend feature `role`: api, queries, hooks, schemas cho gán, gỡ, ma trận, sửa vai trò | — | `finny_fe/src/features/role/*` |
| 13 | Khối vai trò trên trang chi tiết người dùng: hộp Gán vai trò (vai trò mờ, khung báo lỗi trong hộp), Gỡ có hộp xác nhận và nhập lại mật khẩu, câu báo đã gán | H01 đến H09, E09 đến E15, R07 | `features/user/components/user-roles-*.tsx` |
| 14 | Trang Vai trò và quyền: danh sách vai trò, ma trận, ô đổi tô nền, đếm ô chưa lưu, tóm tắt khi lưu, hỏi khi rời trang | H10 đến H16, E16 đến E20, R14, R15 | `pages/roles-page.tsx`, `features/role/components/*` |
| 15 | Trang Rà soát quyền: bộ lọc, "Chỉ hiện dòng cần chú ý", câu 3a, In, bấm dòng mở người dùng | H18 đến H25, E22, E23 | `pages/access-review-page.tsx`, `features/access-review/*` |
| 16 | Trang Phiên đăng nhập: tab phiên, tab lượt đăng nhập, Kết thúc, kết thúc phiên của mình; nút "Kết thúc tất cả phiên" trên trang người dùng | H26 đến H30, E24 đến E28 | `pages/sessions-page.tsx`, `features/access-review/*`, `features/user/components/user-detail.tsx` |
| 17 | Thanh tab Quản trị và đường dẫn: thêm Vai trò và quyền, Rà soát quyền, Phiên đăng nhập; locale vi, en | — | `features/access/navigation.ts`, `constants/paths.ts`, `i18n/locales/*` |

## Quyết định kỹ thuật

- Module mới `roles` (gán, gỡ, ma trận, sửa vai trò) và `access-review` (rà soát, phiên, lượt đăng nhập của người khác); `access-control` giữ việc đọc quyền như cũ.
- Một lần lưu ở hộp Gán vai trò là một request mang nhiều vai trò. Máy chủ kiểm mọi quy tắc trước (chưa hỏi mật khẩu), rồi hỏi mật khẩu khi có vai trò Gửi ngay, rồi kiểm lại trên `tx` và ghi trong một `serializable`, gửi tin sau commit. QT-11a c, d (khóa dòng) được thay bằng giao dịch serializable của Postgres: mọi lệnh ghi liên quan (khóa tài khoản, gán, gỡ vai trò) đều serializable nên hai việc chạy cùng lúc không lách được quy tắc; không dùng `SELECT ... FOR UPDATE`.
- Lưu ma trận dùng optimistic concurrency trên `roles.version` (không serializable): gửi kèm `version` đã đọc; `updateMany` có điều kiện `version` bằng giá trị đó rồi tăng lên, không khớp thì trả mã dữ liệu đã đổi (E05).
- Hỏi lại của 3d, 3g, G2d: máy chủ trả mã nhánh cần xác nhận; frontend hỏi rồi gửi lại cùng yêu cầu kèm cờ đã xác nhận. Không có lệnh ghi nào được tự gửi lại.
- Báo cáo cuối tháng chưa có (US-09): chỉ ghi nhật ký, đủ để báo cáo đọc lại.

- Sau release (H24): trang người dùng mở được, chỉ để xem, cho tài khoản giữ vai trò ở một pháp nhân mà người xem có quyền Xem FIN-01, không chỉ tài khoản của pháp nhân đang làm việc. Lý do: khối vai trò hiện mọi pháp nhân đó (UC 4.9 bước 1) và bấm dòng rà soát phải mở được trang (UC 4.12 bước 4). Mọi hành động (sửa, khóa, cấp mật khẩu tạm, kết thúc tất cả phiên qua `canEndSessions`) vẫn chỉ theo pháp nhân đang làm việc.
- Mô tả của chín vai trò nạp bằng migration dữ liệu `20261210150000_fin01_role_descriptions` (chỉ điền khi đang trống) vì migration gốc đã merge.

## Chờ design, chưa làm trên màn hình (chủ dự án chốt 2026-12-10)

Phần không có design thì ghi lại và không dựng; backend vẫn làm đủ, kiểm bằng unit test và e2e. Đối chiếu lại từng khung Figma khi dựng màn hình; thấy thêm chỗ thiếu thì ghi vào đây.

- Hộp sửa tên, mô tả vai trò (S1a, S1b, Bảng 4.11e): không có khung; chỉ qua API (H17, E21, R18).
- **Đã làm ngày 30/12/2026 (TASK-1499 đến TASK-1510), theo chữ của đặc tả.** Trước đó: Câu báo lỗi trong hộp Gán vai trò ngoài 3i (3b, 3c, 3e, 3g nhánh không đánh dấu, 3h, R08): Figma chỉ vẽ khung lỗi của 3i. Phần lớn đã được chặn trước trên màn hình (vai trò mờ, không có nút); riêng 3c, 3g và lần gán gộp vi phạm thì máy chủ từ chối mà hộp không báo gì.
- **Đã làm ngày 30/12/2026 (TASK-1499 đến TASK-1510), theo chữ của đặc tả.** Trước đó: Hộp hỏi lại 3g (quản trị viên giữ thêm Quản lý, Người lập phiếu) và G2d (gỡ Quản lý của trưởng phòng): chưa có khung; lần gán hoặc gỡ cần hỏi lại này không làm được trên màn hình, chỉ qua API. Hộp hỏi 3d (Được kiêm nhiệm với Thủ quỹ) có khung ở Figma 736:264859 nên đã dựng.
- **Đã làm ngày 30/12/2026 (TASK-1499 đến TASK-1510), theo chữ của đặc tả.** Trước đó: Câu báo lỗi khi gỡ (G1b, G2a, G2c): chưa thấy khung; máy chủ từ chối, hộp gỡ không báo gì.

Rà soát quyền và Phiên đăng nhập (đối chiếu Figma 736:300616, 739:108402, 736:309190, 739:105164, 736:309861, 736:310692 và bản tablet, điện thoại):

- Đầu bản in ghi ngày giờ in và người in (bước 5, H25): không có khung bản in hay print stylesheet. Nút In ghi nhật ký rồi mở hộp in của trình duyệt, in đúng trang đang hiện (tối đa 50 dòng), không có đầu bản in. **Đã làm ở TASK-1522 (2026-12-30):** bản in riêng bằng CSS in của trình duyệt, đủ mọi dòng của bộ lọc (`GET /access-review/printout`).
- Bảng rà soát trống khi tắt "Chỉ hiện dòng cần chú ý": chưa có khung; bảng chỉ còn tiêu đề cột và chân trang, không có câu. Thanh tiêu đề thẻ "Dòng cần chú ý · N dòng" chỉ vẽ khi bật ô này, nên khi tắt không hiện. **Câu đã có ở TASK-1519 (2026-12-30):** "Không tìm thấy kết quả phù hợp" hoặc "Chưa có dữ liệu" (Bảng 3.8).
- Hộp xác nhận khi kết thúc phiên của người khác (luồng kết thúc phiên bước 1 "rồi xác nhận"): Figma chỉ vẽ hộp K1c cho phiên của mình và đi thẳng từ danh sách sang trạng thái đã kết thúc (739:105164). Màn desktop dùng nút "Kết thúc ▾" như Figma; menu của nút chưa có khung, đang có một mục "Kết thúc phiên này". Điện thoại bấm "Kết thúc" là kết thúc ngay. **Đã làm ở TASK-1523 (2026-12-30):** hỏi theo câu của 4.12, dùng khuôn hộp K1c.
- Câu báo lỗi khi kết thúc phiên hoặc ghi lần in thất bại: chưa có khung; đang hiện khung Callout đỏ với câu chung của `common:error.*` (riêng phiên đã kết thúc từ trước: "Phiên này đã kết thúc từ trước"). **Phần kết thúc phiên đã làm ở TASK-1523 (2026-12-30):** câu Z1a trong hộp đang mở.
- Lọc "Người dùng" ở tab Phiên đăng nhập (Figma vẽ, Bảng 3.8 có): làm ở TASK-1318, xem mục "Sửa bug TASK-1318" ở cuối. Không còn là mục chờ.
- Cột và bộ lọc "Cách đăng nhập" (Tài khoản Finny, Qua Lark) ở tab Lượt đăng nhập: làm ở TASK-1236, xem hai mục dưới. Không còn là mục chờ.
- Thiết bị dạng "Chrome · Windows": API chỉ có trình duyệt và loại thiết bị, màn hình hiện "Chrome · Máy tính".
- Ghi chú "Được kiêm nhiệm · giữ quỹ TM-HL": API chưa trả tên nguồn tiền, chỉ hiện "Được kiêm nhiệm". Ghi chú thứ chín "Người giữ quỹ không còn đủ điều kiện" (bước 3) chưa có trong `EAttentionNote`.
- Khoảng ngày ở tab Lượt đăng nhập: Figma vẽ một ô khoảng ngày; mindra-ui chưa có ô chọn khoảng ngày nên đang dùng hai ô Từ ngày, Đến ngày.
- Màu nhãn "Hết hạn" của phiên: chưa vẽ, đang dùng màu xám như "Đã kết thúc".
- Hộp thông tin ở tab Lượt đăng nhập ghi "Lượt của email không có tài khoản hiện là "không hợp lệ"" theo Figma, nhưng QT-06 b nói chữ "không hợp lệ" là cho chuỗi không phải email. Cần PO chốt câu.
- Câu 4a (tắt ô Xem khi hàng còn quyền khác): Figma không có chỗ hiện câu; ô Xem chỉ giữ nguyên khi bấm.
- Câu 4f (bật ô kế toán cho vai trò mình đang giữ) và câu "dữ liệu đã đổi" khi lưu ma trận (E05): chưa có khung; máy chủ từ chối, hộp tóm tắt không báo gì.
- Nghĩa của từng ô khi rê chuột (UC 4.11 bước 3, Bảng 3.1, 4.11b): Figma chỉ ghi chú "rê chuột vào ô để xem nghĩa", chưa có câu cho từng ô; chưa làm. Chỉ ô khóa cứng có câu (4b đến 4g, khi rê chuột vào ổ khóa). Đã làm ở TASK-1513, TASK-1514: câu lấy từ Bảng 3.1, 4.11b, ghi chú 2 của Bảng 4.11c và bảng tác nhân của từng phân hệ (finny-tai-lieu-ba `9fdb4da`). Ô Sửa ở hàng FIN-03 không ghi "xóa nhóm đối tác" của FIN-03 QT-19 d, vì app chưa có việc xóa nhóm. Ô Tạo ở hàng FIN-04, FIN-21 ghi "Chưa có việc nào dùng ô này", vì đặc tả không nêu việc nào.
- Khung tóm tắt khóa cứng của vai trò dưới ma trận (Figma 736:299744 vẽ cho Tổng giám đốc): chưa có câu cho tám vai trò còn lại; chưa làm.
- Hai hàng "Lương", "Chốt kỳ" ở Figma ma trận không có trong danh mục ô Release 0 (Bảng 4.11d) nên không hiện. Ngược lại ba cột Khóa kỳ, Đổi chính sách, Xác nhận chênh lệch Figma để "và 5 cột khác" nhưng Release 0 có ô, nên màn hình hiện đủ 11 cột (kéo ngang).
- "Kết thúc tất cả phiên" trên trang của chính mình (K1d nói hỏi như K1c): chưa có khung ở trang người dùng; nút ẩn trên trang của chính mình.
- Câu báo thành công khi gỡ vai trò, kết thúc tất cả phiên, lưu ma trận (Bảng 3.6, UC 4.11 bước 6): chưa có khung riêng; đang hiện bằng khung báo của trang (như khung "Đã gán vai trò" ở Figma 739:104622). Cần chủ dự án xác nhận.
- Ô "Gỡ ⌄" ở cột Thao tác (Figma vẽ dạng nút mở menu): chưa có menu nào được vẽ, nên dựng là nút "Gỡ" mở thẳng hộp gỡ.

## Sửa bug TASK-1236: cột Cách đăng nhập (2026-12-23)

Thay quyết định cũ "cột và bộ lọc Cách đăng nhập: chưa làm". Test case: H31 đến H33, E29 đến E36.

- Enum `ELoginMethod` (`PASSWORD`, `LARK`) ở `@finny/shared`; cột `method` NOT NULL DEFAULT `PASSWORD` ở `login_attempts`. Chưa nơi nào ghi `LARK`: FIN-04 ghi khi làm đăng nhập qua Lark, không cần migration nữa.
- Nơi ghi luôn truyền `method` tường minh. DEFAULT chỉ để điền dòng cũ và để bản backend ngay trước ghi tiếp được (`docs/operations.md` mục 5). Không thêm index, kể cả khi có bộ lọc (mục dưới).
- Schema zod của frontend bắt buộc có `method`: backend và frontend lên cùng một lần deploy và rollback cùng nhau.
- Cột hiện ở cả tablet; thêm cột làm bảng tràn ở cửa sổ 768, nên ô Email đã nhập và ô Lý do thất bại xuống dòng (class `wrapText`), ở mọi độ rộng của bảng này.
- Migration kiểm bằng test e2e riêng `finny_be/test/login-attempt-method-migration.e2e-spec.ts` (E31).
- Nhãn của `PASSWORD` là "Tài khoản Finny" ("Finny account"), chủ dự án chọn thay cho "Mật khẩu" của QT-06 e, vì chữ đó đứng trong bảng dễ hiểu nhầm là đang hiện mật khẩu. Issue #75 ở finny-tai-lieu-ba: BA đồng ý và sẽ sửa đặc tả cho khớp.
- Chưa đối chiếu Figma.

## TASK-1236: bộ lọc Cách đăng nhập (2026-12-23)

Chủ dự án quyết làm luôn bộ lọc của Bảng 3.8 và 4.12 bước 2. Test case: H34 đến H36, E37 đến E42, R21; H31 chạy lại.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: thêm `method` vào `ILoginAttemptReviewQuery`; build lại gói | — | `packages/shared/src/access-review.ts` |
| 2 | Backend: DTO query nhận `method` (`@IsOptional`, `@IsEnum(ELoginMethod)`); service thêm điều kiện vào `where`, dùng chung cho danh sách và tổng số | H36, E38, E39, R21 | `finny_be/src/modules/access-review/dto/access-review-query.dto.ts`, `login-attempt-review.service.ts`, `finny_be/test/access-review.e2e-spec.ts` |
| 3 | Frontend dữ liệu: tham số URL `method` (`parseAsStringLiteral`), đưa vào `toLoginAttemptQuery` | E40 | `finny_fe/src/features/access-review/search-params.ts` |
| 4 | Frontend ô chọn "Cách đăng nhập" đặt trước ô Kết quả, đổi thì về trang 1; chữ vi, en | H31, H34, H35, E37, E41, E42 | `components/login-attempt-toolbar.tsx`, `login-attempt-list.test.tsx`, `i18n/locales/vi/access-review.json`, `en/access-review.json` |
| 5 | Chạy đủ lint, prettier, type-check, test, `i18n:check` ở hai app và e2e backend; kiểm trên trình duyệt ở 1440, 768, 390 | mọi case trên | — |

- Tham số query và tham số URL cùng tên `method`. Giá trị lạ trên URL coi như Tất cả (parser của nuqs trả null); giá trị lạ hoặc rỗng gọi thẳng API thì 400.
- Lựa chọn của ô lọc dùng lại nhãn `attempts.methodLabel` của cột, theo mẫu ô Kết quả ("Cách đăng nhập: Tất cả"); issue #75: hai lựa chọn cùng chữ như cột.
- Không thêm index cho `method`: chỉ hai giá trị và gần như mọi dòng là `PASSWORD`, nên index không chọn lọc. Danh sách vẫn đi theo index `attemptedAt`, như bộ lọc Kết quả; bảng chỉ giữ 2 năm.
- Không đổi schema Prisma hay migration: cột và enum đã có từ phần cột.
- Thẻ điện thoại vẫn không hiện cách đăng nhập (E35); ô lọc thì có ở mọi cỡ cửa sổ, vì thanh lọc dùng chung.
- Chưa đối chiếu Figma.
- Ô lọc này rộng hơn ô Kết quả (class `methodFilter`, 15.75rem): ở độ rộng chung, chữ "Cách đăng nhập: Tài khoản Finny" bị cắt.

## Sửa bug TASK-1311: lượt của tài khoản không còn vai trò (2026-12-24)

Tab Lượt đăng nhập bỏ sót lượt của tài khoản không giữ vai trò ở pháp nhân nào: điều kiện lọc chỉ nhận lượt của người có vai trò trong phạm vi (`findReviewedUserIds`) và lượt không gắn tài khoản (`userId` null), trong khi lượt sai mật khẩu của một tài khoản có thật luôn mang `userId`. Test case: H37 đến H39, E43 đến E50, R22 đến R24.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test e2e viết trước, chạy đỏ ở H37 đến H39, E44, E46 đến E48 (E43, E45, R22 đến R24 xanh sẵn, giữ làm rào chắn): tài khoản không vai trò Đã khóa và Đang hoạt động, lượt Thành công, gỡ và gán vai trò, 51 lượt qua hai trang, lọc kết hợp, thứ tự, người xem chỉ ở MDR, vai trò chỉ ở pháp nhân ngoài phạm vi | H37 đến H39, E43 đến E48, R22 đến R24 | `finny_be/test/access-review.e2e-spec.ts` |
| 2 | Service: người có quyền Xem FIN-01 tại pháp nhân gốc thấy thêm lượt của tài khoản không có dòng vai trò nào; sửa comment của class | H37 đến H39, E44, E46 đến E48 | `finny_be/src/modules/access-review/login-attempt-review.service.ts` |
| 3 | Chữ của lý do `WRONG_PASSWORD` theo QT-06 a: "Sai email hoặc mật khẩu", EN "Wrong email or password"; test frontend viết trước | E49 | `finny_fe/src/i18n/locales/{vi,en}/access-review.json`, `login-attempt-list.test.tsx` |
| 4 | Chạy lint, prettier, type-check, test của backend và frontend, e2e của backend, i18n:check; kiểm trên app thật H37 đến H39, E43, E49, R22 | mọi case trên | — |

- Vế thêm vào `OR` là bộ lọc quan hệ của Prisma trong chính câu truy vấn (`user: { companyRoles: { none: {} } }`, ra `NOT EXISTS`), đặt cùng chỗ với vế `userId: null` nên chỉ có khi người xem có quyền Xem tại pháp nhân gốc. Không đọc danh sách id về rồi `notIn`. Danh sách và tổng số dùng chung `where` như cũ; các bộ lọc vẫn `AND` với cả khối `OR`.
- "Không còn vai trò" là không có dòng nào ở `user_company_roles`, tính lúc xem, kể cả pháp nhân ngừng hoạt động (R24, E44, E45, E50; BA xác nhận ở issue #104).
- `seesUnknownEmails` gác cả hai loại lượt nên đổi tên cho đúng nghĩa; cách tính giữ nguyên.
- Không đổi `SessionReviewService`: tab Phiên đăng nhập giữ phạm vi theo 4.12 bước 1 (story, câu hỏi 7).
- Không đổi schema, migration, index (khóa chính của `user_company_roles` bắt đầu bằng `userId`), `@finny/shared`. Frontend chỉ đổi khóa `attempts.reason.WRONG_PASSWORD` ở hai file locale; khung thông tin của tab và các lý do khác, kể cả "Email không hợp lệ", giữ nguyên (story, câu hỏi 6 và 8).
- Service này chưa có unit test; phạm vi xem dựa vào database nên kiểm bằng e2e.
- Bản chép đặc tả ở `docs/product/release-0/fin-01` (4.12 bước 2, biểu đồ 19) chưa có vế "tài khoản không còn vai trò nào"; không sửa tay, chờ chép lại từ finny-tai-lieu-ba.
## Sửa bug TASK-1318: lọc phiên theo người dùng (2026-12-25)

Thay quyết định cũ "Lọc Người dùng ở tab Phiên đăng nhập: chưa làm". Thanh lọc của tab chỉ có ô Trạng thái; thêm ô Người dùng theo Bảng 3.8 và 4.12 luồng xem phiên bước 1 (finny-tai-lieu-ba 5f69317), Figma 736:309331. Test case: H40 đến H45, E51 đến E68, R25 đến R32.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: `userId` trong `ISessionReviewQuery`; kiểu `ISessionReviewUser` (id, họ tên, email) và `ISessionReviewFilters`; build lại gói | — | `packages/shared/src/access-review.ts` |
| 2 | Test e2e viết trước, trong `describe` riêng: lọc theo người đi cùng trạng thái, 51 phiên qua hai trang, danh sách người để chọn (phạm vi, thứ tự, trùng họ tên, 60 người), người ngoài phạm vi và UUID không có thật trả trống như nhau, tài khoản không vai trò, gỡ và gán vai trò, `userId` sai định dạng, 403, 401 | H42, H43, E51, E59, E63 đến E66, R26 đến R30 | `finny_be/test/access-review.e2e-spec.ts`, `finny_be/test/support/schemas.ts` |
| 3 | Backend lọc: DTO nhận `userId` (`@IsOptional`, `@IsUUID`); `findPage` thu tập người trong phạm vi về đúng người được hỏi (không thuộc phạm vi thì thành rỗng) rồi mới gọi `SessionsService.findPageOf` | H42, E51, E63 đến E65, R26 đến R28 | `finny_be/src/modules/access-review/dto/access-review-query.dto.ts`, `session-review.service.ts` |
| 4 | Backend danh sách người: `GET /access-review/sessions/filters` (ô Xem FIN-01, `@ApiEnvelope`, `@ApiErrors`); `findFilters` trả id, họ tên, email của đúng tập `findReviewedUserIds`, xếp theo họ tên rồi email | H43, E59, E63 đến E66, R27, R29, R30 | `access-review.controller.ts`, `session-review.service.ts`, `dto/access-review-response.dto.ts` |
| 5 | Frontend dữ liệu: schema zod, hàm api, key và query của danh sách người; tham số URL `userId`; hook trả `userId` đã đối chiếu với danh sách người, dùng chung cho thanh lọc và danh sách | E60, R25, R32 | `finny_fe/src/features/access-review/schemas.ts`, `api.ts`, `queries.ts`, `hooks.ts`, `search-params.ts`, `config.ts` |
| 6 | Frontend ô Người dùng (`Lookup` của mindra-ui) đặt trước ô Trạng thái: gõ tìm theo họ tên hoặc email, hai cột Họ và tên, Email, dòng "Tất cả" ở đầu, đổi thì về trang 1; test frontend viết trước | H40, H41, H44, H45, E52, E53, E57 đến E59, E61, E66, R31 | `components/session-user-filter.tsx` (mới), `session-toolbar.tsx`, `access-review.module.css`, `session-user-filter.test.tsx` (mới), `pages/access-review-pages.test.tsx` (E61) |
| 7 | Frontend danh sách: gửi `userId` đã đối chiếu, chờ danh sách người khi URL có `userId`, câu trống theo đang lọc hay chưa; chữ vi, en (chỉ thêm khóa) | E54 đến E56, E60, E68, R25, R32 | `components/session-list.tsx`, `session-user-filter.test.tsx`, `session-list.test.tsx` (thêm API giả của danh sách người), `i18n/locales/vi/access-review.json`, `en/access-review.json` |
| 8 | Chạy đủ lint, prettier, type-check, test, `i18n:check` ở hai app và e2e backend; kiểm trên app thật ở 1440, 768, 390 | E62, E67 và các case ghi "app thật" | — |

- Ô chọn là `Lookup`, không phải `Select`: bug cần tìm kiếm và số người có thể nhiều. `Select` chỉ nhảy theo chữ cái đầu của nhãn, mà nhãn nào cũng mở đầu bằng "Người dùng: " nên gõ không tìm được ai; `Lookup` gõ để lọc, bỏ dấu, và có hai cột để hiện email. Lúc đóng, ô vẫn là "Người dùng: Tất cả ▾" rộng 13.75rem như Figma.
- `Lookup` không có mục "Tất cả": chưa chọn ai thì `value` là null, chữ "Người dùng: Tất cả" là placeholder tô màu như chữ thường; dòng "Tất cả" (giá trị `SESSION_USER_ALL`) đứng đầu danh sách khi chưa gõ, chọn thì bỏ `userId`. Khi đang gõ dòng này ẩn đi, để Enter không chọn nhầm "Tất cả". Không sửa mindra-ui.
- Cột mã của `Lookup` là họ tên, cột tên là email (`--lookup-code-width` đặt ở class của ô); `filterOption` riêng: họ tên hoặc email chứa chuỗi gõ, qua `normalizeSearchText`. Hai người trùng họ tên phân biệt bằng email trong danh sách; ô đã chọn có `title` là họ tên kèm email.
- Nguồn danh sách người là route mới `GET /access-review/sessions/filters`, trả cả tập `findReviewedUserIds` trong một lần, không chia trang; frontend tìm tại chỗ. Không ghép vào `GET /access-review/filters` (của màn Rà soát quyền: mỗi màn sẽ tải thừa dữ liệu của màn kia), không dùng API danh sách người dùng (theo pháp nhân đang làm việc, khác phạm vi của tab). Danh sách chọn và danh sách phiên dùng chung một hàm tính phạm vi nên không lệch nhau.
- Tải cả danh sách thay vì tìm ở máy chủ: `findPage` vốn đã đọc toàn bộ id trong phạm vi ở mỗi yêu cầu, thêm họ tên và email không đổi bậc chi phí; tìm ở máy chủ cần thêm debounce, tìm bỏ dấu trong SQL và một lời gọi riêng để hiện tên người đã chọn từ URL. Khi số tài khoản lên cỡ vài nghìn thì chuyển sang tìm ở máy chủ qua `onQueryChange` của `Lookup`, giao diện không đổi.
- Email trong danh sách không mở rộng dữ liệu người xem thấy: cùng những người đó đã hiện email ở trang người dùng và tab Lượt đăng nhập. Danh sách gồm cả tài khoản Đã khóa còn vai trò và người chưa có phiên.
- Lọc ở backend, trước khi chia trang, không mở rộng phạm vi: `userId` chỉ thu hẹp tập id trong phạm vi. Id ngoài phạm vi, id không có thật và người không có phiên đều ra 200 với danh sách rỗng và cùng một `meta`; không trả 403 hay 404 vì hai mã đó cho biết id có thật hay không (R26). Không đụng `SessionsService` (đã lọc theo `userId`, có index `sessions.userId`); không schema, migration, index, phân quyền.
- `userId` không hợp lệ trên URL coi như Tất cả, như `method=abc` ở E40: frontend chỉ gửi `userId` khi id đó có trong danh sách người vừa tải; chuỗi lạ, UUID lạ, người đã ra khỏi phạm vi đều thành Tất cả, không báo lỗi (R25). Hệ quả: URL có `userId` thì danh sách phiên chờ danh sách người tải xong (E60), danh sách người lỗi thì tab hiện trạng thái lỗi có Thử lại (R32). Gọi thẳng API với `userId` sai định dạng thì 400 (R28).
- Câu trống: "đang lọc" là có chọn người hoặc trạng thái khác Đang mở, kể cả Tất cả; còn lại là chưa lọc. Khóa mới `sessions.emptyFiltered`, cùng chữ với `user:list.empty`; mỗi feature giữ câu trống của mình như hiện nay.
- Tham số query và tham số URL cùng tên `userId`; tab Lượt đăng nhập không đọc tham số này (E61). Key của danh sách người tách khỏi `accessReviewKeys.sessions()` để kết thúc một phiên không tải lại danh sách người.
- Locale chỉ thêm khóa: `sessions.filter.user`, `userValue`, `userName`, `userEmail`, `userEmpty` và `sessions.emptyFiltered`; không sửa khóa cũ.
- Hạn chế biết trước: đã chọn một người mà mở ô thì chữ đang hiện là họ tên người đó, gõ tiếp sẽ nối vào sau; muốn tìm người khác phải xóa chữ trước, hoặc chọn từ danh sách. Đây là hành vi chung của `Lookup` ở mọi màn, không sửa trong task này.
- BA đã xác nhận 2026-12-25 việc hiện email trong ô và câu khi gõ không khớp ai (story, câu hỏi 10, 11; issue #111, #112 ở finny-tai-lieu-ba).
- Figma: khung điện thoại chưa mở được và Figma không vẽ lúc danh sách đang mở; cỡ 768 và 390 dựng theo thanh lọc dùng chung (E67), đối chiếu lại khi có khung.
- Bản chép đặc tả ở `docs/product/release-0/fin-01` chưa có hai vế mới của Bảng 3.8 (câu trống khi đang lọc, phiên của chính người xem có trong danh sách); không sửa tay, chờ chép lại từ finny-tai-lieu-ba.
- PR #159 (TASK-1311) sửa cùng các file story, TC, plan, index, locale và `access-review.e2e-spec.ts`: case của mục này bắt đầu từ H40, E51, R25, số H37 đến H39, E43 đến E50, R22 đến R24 là của PR đó.
- Khác với bản plan đầu, ghi khi làm: test frontend của ô Người dùng và của câu trống nằm ở file riêng `session-user-filter.test.tsx` thay vì `session-list.test.tsx`, vì cần API giả lọc theo tham số; E61 cần cả trang nên nằm ở `pages/access-review-pages.test.tsx`. Danh sách người xếp ở service bằng `localeCompare('vi')` như bảng Rà soát quyền, không xếp trong SQL, vì collation của database có thể đưa Đ và chữ có dấu ra sau Z.
- Đối chiếu `.claude/skills/03-work/lessons.md`. L-001: phạm vi xem chặn ở backend (R26, R27, R29 bằng e2e), không chỉ ẩn ở ô chọn. L-002, dòng Tab Phiên đăng nhập của Bảng 3.8: tám cột đã có (H26); lọc trạng thái đã có (`state`); lọc người dùng làm ở đây (`userId` trong DTO, ô trên màn hình, H42 và H41); mặc định Đang mở và bắt đầu mới nhất ở trên đã có (H40, H42). Sắp xếp khi bấm tiêu đề cột (QT-29 f) chưa có và nằm ngoài phạm vi task này. L-003: danh sách phiên chỉ có một loại bản ghi, không áp dụng.

## TASK-1358: nút Sửa vai trò trên màn hình và Lịch sử thay đổi của vai trò (2026-12-25)

Đặc tả: finny-tai-lieu-ba `5f69317`, UC 4.11 bước 7, luồng sửa vai trò, S1a, S1b, Z1a, Bảng 3.6, 3.8, 4.11e, mục 6 dòng 7, 8, 12, 17, 19, 22; FIN-21 UC-03. Test case: H46 đến H52, E69 đến E89, R33 đến R46. Thay mục "Hộp sửa tên, mô tả vai trò … chỉ qua API" ở phần "Chờ design". Lịch sử dùng lại cơ chế đã có; phần dùng chung (kiểu dữ liệu của dòng lịch sử, bảng lịch sử ở frontend) là việc 1 và 6 của [plan US-06](../US-06-quan-ly-nguoi-dung/plan.md), làm trước.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Shared: `IUpdateRoleInput` thêm `expected` (tên, mô tả đã đọc lúc mở hộp); `MENU_ITEM_NAMES` khớp chữ đang hiện trên app; build lại gói | — | `packages/shared/src/role-admin.ts` |
| 2 | Quy tắc tên, unit test viết trước: chỉ kiểm khi tên đổi; tên gốc của chính vai trò luôn đặt lại được | E70, E85, R34, R35 | `finny_be/src/modules/roles/role-name.rules.ts` (+spec) |
| 3 | `PATCH /roles/:role`, e2e viết trước: không đổi gì thì không ghi, không nhật ký, không tin; chạy trong `prisma.serializable`; giá trị đã đọc không khớp thì từ chối kèm người đã đổi và lúc đổi (`StaleRecordService.describeChange`); trùng tên do chỉ mục duy nhất thì kèm tên vai trò đang giữ tên | H47, E69, E71, E72, E74, E75, E76, E86, R41, R45 | `roles/role-definitions.service.ts`, `dto/role-matrix.dto.ts`, `role-admin.errors.ts`, `finny_be/test/roles.e2e-spec.ts` |
| 4 | `canEdit` của trang vai trò tính cả pháp nhân đang làm việc đang hoạt động | R40 | `roles/role-matrix.service.ts` |
| 5 | Quy tắc thuần của lịch sử vai trò, unit test viết trước: dòng `ROLE` ra hàng đổi tên, đổi mô tả; dòng `ROLE_PERMISSION` thao tác Sửa ra một hàng mỗi ô (mã ô, trước, sau); ô nạp sẵn, dòng Bị từ chối, dòng không đổi gì không ra hàng | H49, E79 đến E82 | `finny_be/src/modules/audit-log/role-history.rules.ts` (+spec) mới, `record-history.service.ts` |
| 6 | Route `GET /roles/:role/history` với `@RequirePermission(Fin01, View)`; e2e viết trước | H49, H51, R42 đến R44 | `roles/roles.controller.ts`, `roles/role-definitions.service.ts`, `finny_be/test/roles.e2e-spec.ts` |
| 7 | Test so `MENU_ITEM_NAMES` với chữ tiếng Việt của menu bên trái, tab Quản trị, trang Danh mục, menu tài khoản | R36 | `finny_fe/src/features/role/menu-names.test.ts` mới |
| 8 | Feature `role`, phần dữ liệu: `updateRole`, `getRoleHistory`; `roleKeys.history`; `useUpdateRole`, `useRoleHistoryQuery`; schema zod của biểu mẫu (cắt khoảng trắng, bắt buộc, 100, 500); lưu xong làm mới `roleKeys.all` | H46, H48, H52, E78 | `finny_fe/src/features/role/api.ts`, `queries.ts`, `hooks.ts`, `schemas.ts`, `types.ts` |
| 9 | Hộp sửa vai trò: react-hook-form, hai ô, Hủy và Lưu, câu S1a, S1b dưới ô, Z1a và câu dữ liệu đã đổi trong hộp, hỏi khi rời hộp đã nhập, cắt chữ dán quá dài | H46, H47, E71 đến E73, E75 đến E78, R33 đến R35, R37, R38, R46 | `features/role/use-edit-role.ts` mới, `components/edit-role-dialog.tsx` (+test) mới, `features/role/format.ts` |
| 10 | Hộp lịch sử của vai trò: bảng dùng chung trong `Dialog`, nút Đóng; nhãn cột Việc (đổi tên, đổi mô tả, hành động và phân hệ của ô), Tắt, Bật | H49 đến H52, E79, E80 | `components/role-history-dialog.tsx` (+test) mới, `features/role/format.ts` |
| 11 | Nút "Sửa" (chỉ khi `canEdit`) và "Lịch sử thay đổi" ở vai trò đang xem; câu của Bảng 3.6 trên trang; chữ vi, en | H46, H49, H50, E83, E84, R39, R40 | `components/role-actions.tsx` mới, `components/role-list.tsx`, `pages/roles-page.tsx`, `roles-page.test.tsx`, `i18n/locales/{vi,en}/role.json` |
| 12 | Lint, prettier, type-check, test ở shared, backend, frontend; `i18n:check`; e2e backend; mở app bằng `.claude/bin/pw` ở 1440, 768, 390; chạy lại H17, E21, R18 cũ | mọi case trên | — |

### Cột, bộ lọc, sắp xếp của hộp lịch sử (L-002)

| Loại | Tên | Nguồn | Ghi chú |
| --- | --- | --- | --- |
| Cột | Thời điểm | `occurredAt` | giờ Việt Nam |
| Cột | Người thao tác | `actorName` | `null` thì ghi "Hệ thống" |
| Cột | Việc | `change`, `field`, `permissionCode` | đổi tên; đổi mô tả; ô quyền ghi hành động và phân hệ bằng chữ đã có ở `role.json` (`action.*`, `module.*`) |
| Cột | Trước | `before` | tên, mô tả cũ; ô quyền: Tắt hoặc Bật |
| Cột | Sau | `after` | tên, mô tả mới; ô quyền: Tắt hoặc Bật |
| Lọc | Từ ngày | tham số `from` | để trống thì mở phía đó |
| Lọc | Đến ngày | tham số `to` | để trống thì mở phía đó |
| Sắp xếp | Thời điểm, mới nhất ở trên | `seq` giảm dần | cố định |

Ô của hộp sửa (Bảng 4.11e): Tên vai trò (chữ, bắt buộc, tối đa 100 ký tự, không trùng vai trò khác và tên mục menu, không phân biệt hoa thường); Mô tả (chữ, không bắt buộc, tối đa 500 ký tự).

### Căn cứ trong code

- Ma trận: mỗi ô đã đổi là một dòng riêng, không phải một dòng cho cả lần lưu: `objectType` `ROLE_PERMISSION`, `objectId` là `vai trò:phân hệ.hành động`, `companyId` trống, trước `{ isOn }`, sau `{ isOn }` (`role-matrix.service.ts:171-183`). Ô nạp sẵn lúc cài đặt là dòng `CREATE` cùng dạng khóa, sau `{ role, permissionCode }` (`initial-setup.service.ts:356`). Lần gửi thẳng vi phạm khóa cứng là dòng `REJECTED` trên `ROLE` (`role-matrix.service.ts:124-134`).
- Sửa vai trò: dòng `ROLE`, `objectId` là mã vai trò, trước và sau `{ displayName, description }` (`role-definitions.service.ts:70-78`).
- `PATCH /roles/:role` (`roles.controller.ts:112-124`, chỉ quản trị viên tại Hoàn Long): tên trống hoặc chỉ khoảng trắng, tên quá 100, mô tả quá 500 trả 400 `VALIDATION_FAILED`, không có mã riêng cho S1a (`dto/role-matrix.dto.ts:71-85`); trùng vai trò khác trả `ROLE_NAME_TAKEN` kèm tên hiển thị của vai trò đó, trùng mục menu trả `ROLE_NAME_IS_MENU_NAME` kèm tên mục (`role-name.rules.ts:15-26`), so không phân biệt hoa thường và khoảng trắng hai đầu. Màn hình ghép câu S1a, S1b từ mã và tên kèm theo; S1a do biểu mẫu báo trước khi gửi.
- Thiếu ở máy chủ: lần lưu nào cũng `update` và ghi một dòng nhật ký, kể cả khi không đổi gì (`role-definitions.service.ts:66-78`); không có điều kiện chống ghi đè, người lưu sau thắng (cột `version` chỉ tăng khi lưu ma trận, `schema.prisma:350-352`); trùng tên phát hiện bởi chỉ mục duy nhất thì lời từ chối không kèm tên vai trò (`role-definitions.service.ts:99-102`); tên được kiểm cả khi không đổi (`role-definitions.service.ts:54-65`).
- `MENU_ITEM_NAMES` viết cứng 22 tên (`packages/shared/src/role-admin.ts:230-253`): có "Tổng hợp" trong khi menu ghi "Kế toán" (`common.json`, `module.ledger`), thiếu "Xác nhận của Tổng giám đốc" và 15 mục của trang Danh mục.
- `canEdit` chỉ xét vai trò Quản trị tại Hoàn Long (`role-matrix.service.ts:69`), chưa xét pháp nhân đang làm việc ngừng hoạt động.
- Frontend: `features/role/api.ts` chưa có lời gọi `PATCH`; `role-list.tsx` chưa có nút nào ngoài chọn vai trò và số người đang giữ.

### Quyết định kỹ thuật

- **Tên, mô tả là một bản ghi, ô quyền là bản ghi khác** (câu 10, chủ dự án chốt 2026-12-25, theo đề xuất): chống ghi đè bằng cách so tên và mô tả mà biểu mẫu đã đọc (`expected`) với bản đang lưu, trong giao dịch serializable, không dùng và không tăng `roles.version`. Nhờ vậy sửa tên không làm hỏng lần lưu ma trận đang dở của người khác (E76) và ngược lại; không cần migration. Thứ tự kiểm: nội dung gửi lên giống bản đang lưu thì thành công, không ghi (E69, E86), dù giá trị đã đọc đã cũ; rồi giá trị đã đọc; rồi tên.
- **Lưu không đổi gì thì trả thành công mà không ghi** (mục 6 dòng 7): không dòng nhật ký rỗng, không tin, không vào báo cáo ngoại lệ. Dòng rỗng đã có từ trước vẫn nằm trong nhật ký, lịch sử bỏ qua vì không trường nào đổi (E81).
- **Lịch sử chỉ lấy lần sửa**: dòng `ROLE` và dòng `ROLE_PERMISSION` có thao tác Sửa; ô nạp sẵn (thao tác Thêm của lệnh cài đặt) không hiện (câu 9, chủ dự án chốt 2026-12-25, theo đề xuất).
- **Đọc dòng ô quyền theo tiền tố `vai trò:`**, dùng `escapeLikePattern` vì mã vai trò có dấu gạch dưới, là ký tự đại diện của `LIKE`; không lấy theo danh mục ô hiện tại để ô đã bỏ khỏi danh mục vẫn hiện.
- **Mỗi ô một hàng**: `permissionCode` mang mã ô, `before` và `after` là bật hay tắt; frontend ghi hành động và phân hệ bằng chữ đã có, mã lạ thì ghi nguyên mã.
- **Danh sách mục menu vẫn ở `@finny/shared`** để máy chủ so được, kèm một test ở frontend so với chữ của app để hai nơi không lệch nữa (câu 11, chủ dự án chốt 2026-12-25, theo đề xuất).
- **Giới hạn dòng**: `roles-page.tsx` 174 dòng, chỉ thêm câu báo và truyền `canEdit`, không thêm state của hai hộp; hai nút và hai hộp nằm ở `role-actions.tsx`; biểu mẫu và lệnh lưu ở `use-edit-role.ts` (dưới 150 dòng); `role-list.tsx` 75 dòng nhận thêm chỗ đặt nút; `hooks.ts` 51 dòng thêm hai hook. Nếu `roles-page.tsx` vượt 200 dòng thì chuyển `RoleMatrixScreen` sang `features/role/components`.
- **Câu thành công** hiện bằng khung báo của trang như câu lưu ma trận đang làm; đặc tả ghi góc màn hình 5 giây (mục 6 dòng 19 a), mindra-ui đã có `toast` nhưng trang này chưa dùng. Giữ cách đang có để không lệch trong cùng trang.
- **Figma** (đối chiếu 2026-12-25): khung 382:1215 nay có hộp "Sửa vai trò" (1475:273241, 1475:273802) và nút "Lịch sử thay đổi" ở đầu thẻ ma trận (1475:288917). Hai nút đặt ở đầu thẻ ma trận theo khung đó. Khung hộp sửa không vẽ ô Mô tả, vẫn làm theo Bảng 4.11e; hộp lịch sử không có khung, dựng theo hộp của phòng ban (824:15244).

### Nguyên nhân thiếu

- Nút Sửa và hộp sửa: đặc tả đã có từ bản chép `f9768d61` (2026-12-09: luồng sửa vai trò, S1a, S1b, Bảng 4.11e, wireframe có nút Sửa). Máy chủ đã làm; màn hình hoãn theo quyết định của chủ dự án ngày 2026-12-10 vì không có khung Figma, có ghi ở mục "Chờ design" và ghi chú của H17, E21, R18. Không phải sai sót khi code, cũng không phải tài liệu đổi. BA thêm sau: Z1a, mã MSG-CHUNG-14 và câu về khoảng trắng ở S1a, bốn trường hợp của mục 6 dòng 7 (không ghi lần hai khi lưu lại cùng nội dung).
- Lịch sử của vai trò: làm thiếu so với đặc tả đã có. Bảng 3.8, QT-34 e và ghi chú 4 của Bảng 4.11c đã có ở `f9768d61`; story lúc đó (`5699bbf4`) không nhắc tới lịch sử ở `in_scope` lẫn `out_of_scope`. Bước 7 của UC 4.11 (vị trí nút, hộp có nút Đóng, giữ ô đang chọn) BA thêm sau.

### Câu hỏi đã chốt

Câu 12, 13, 14 của story: chủ dự án chốt 2026-12-25, theo đề xuất; không hỏi BA. Câu 7 của US-06: BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026), áp cả năm màn.

### Bổ sung TASK-1360 (2026-12-28): lần đọc bộ lọc của Rà soát quyền bị lỗi

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hai ô lọc Pháp nhân, Vai trò báo lỗi đọc và có nút đọc lại, dùng chung với danh sách Người dùng (US-06 E47). Mã E92 vì PR #192 đã dùng E90, E91 | E92 | `finny_fe/src/features/list-filter/`, `features/access-review/components/access-review-filters.tsx`, `access-review-toolbar.tsx`, `access-review-list.tsx`, `pages/list-filters-failure.test.tsx` |
| 2 | Ba danh sách của feature đưa lỗi của chính nó cho `ErrorState`, như US-06 E48 | E93 | `finny_fe/src/features/access-review/`, `pages/access-review-page.tsx`, `pages/sessions-page.tsx` |
| 3 | Ô Người dùng của tab Phiên đăng nhập báo lỗi đọc bằng `FiltersFailure`; danh sách đang chờ danh sách người thì để danh sách báo (R32) | E94 | `finny_fe/src/features/access-review/components/{access-review-filters,session-toolbar,session-list,session-user-filter}.tsx` |

### Khi làm (2026-12-25)

- Đường đọc lịch sử nằm ở `RoleDefinitionsService.findHistory`: `RoleDirectoryService` là khối vai trò ở trang người dùng, không phải danh mục vai trò.
- Đổi tên vai trò xong, frontend làm mới mọi query đã đọc: tên vai trò nằm ở danh sách người dùng, ô lọc, trang chi tiết, Rà soát quyền (H48), và feature `role` không import được khóa của feature `user` (vòng import).
- **`PATCH /roles/:role` chạy trong `prisma.serializable`** (review vòng 1): bước "không đổi gì thì không ghi" là đọc, kiểm rồi ghi; ở mức mặc định, một lần lưu gửi hai lần cùng lúc ghi hai dòng nhật ký và gửi hai tin (E86).
- **Bản frontend cũ** (trang mở từ trước khi deploy) gửi `PATCH` không có `expected`: máy chủ vẫn lưu, không so, như trước TASK-1358. Lý do: từ chối thì người đang mở trang cũ không lưu được mà câu báo không giải thích được vì sao; khoảng thời gian này ngắn. Màn hình mới luôn gửi `expected`. Deploy máy chủ trước màn hình.
- **Câu MSG-CHUNG-02 nêu vai trò Quản trị** (tên hiển thị hiện tại): chỉ vai trò này sửa được tên, mô tả vai trò (QT-32). Màn này không dùng phần vai trò của hàm dùng chung.
- **Danh sách mục menu** gồm 14 mục menu trái, 8 tab Quản trị, 15 mục trang Danh mục, 2 mục menu tài khoản (kể cả "Đăng xuất"). Bỏ "Tổng hợp" vì app không còn. Tên các nhóm ở trang Danh mục và chữ "Quản trị" trên thanh tab là tiêu đề, không phải mục.
- **Rời trang khi hộp Sửa có chữ chưa lưu** (mục 6 dòng 19 g): react-router chỉ có một blocker một lúc nên ma trận và hộp Sửa không có blocker riêng: cả hai chỉ báo có dữ liệu chưa lưu (`useUnsavedChanges`), và `LeaveGuard` chung của app hỏi MSG-CHUNG-37 (finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0, UC 4.11 5a). Đường về màn hình đăng nhập không bị chặn: trước đây phiên hết hạn khi ma trận có ô chưa lưu thì câu hỏi rời trang giữ người dùng lại.

## Tên vai trò ở giao diện tiếng Anh (28/12/2026, PR #192)

Chủ dự án yêu cầu: vai trò có sẵn phải có chữ tiếng Anh. Đặc tả chỉ có tên gốc tiếng Việt (QT-24 a) và không nói về giao diện tiếng Anh.

- Vai trò còn giữ tên gốc thì hiện theo `common:companyRole`, mô tả gốc theo `role:description`. Tên hoặc mô tả đã được Quản trị sửa thì hiện đúng chữ đã gõ. Hai phần xét riêng.
- Một chỗ dùng chung: `src/lib/role-name.ts`. So theo mã vai trò kèm tên, không dò theo chữ: khi Thủ quỹ đã đổi tên thì vai trò khác đặt được tên "Thủ quỹ". Riêng lịch sử của người dùng chỉ có chữ, nhưng vai trò đã đổi tên luôn kèm tên gốc trong ngoặc nên không nhầm được. Câu "tên đã được dùng" trích đúng tên đang lưu.
- Không đổi máy chủ, không đổi schema. Ô nhập trong hộp Sửa và lịch sử đổi tên của vai trò giữ chữ đang lưu, vì đó là dữ liệu.
- Tin nhắn và email do máy chủ soạn vẫn bằng tiếng Việt như mọi tin khác.
- Giới hạn: máy chủ chỉ so tên với tên đang lưu, nên Quản trị vẫn đặt được tên "Accountant" cho một vai trò khác.

## Hai người sửa cùng lúc (30/12/2026, TASK-1556, 1557, 1566, 1568)

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@59bf81b, mục 6 dòng 7 và 12, mục 7.2 điểm 3. Áp dụng cho cả US-06, US-07, US-08, US-09.

- **Một chỗ quyết định ở máy chủ:** `access-control/record-versions.service.ts`. Người đổi, vai trò lúc lưu và giờ đọc từ nhật ký; giao diện dựng câu bằng `lib/stale-record-text.ts`.
- **Bản đọc gửi kèm:** `updatedAt` của người dùng, pháp nhân, phòng ban, hồ sơ; `version` của ma trận; `expectedRoles` (các vai trò đang giữ lúc mở hộp) khi gán và gỡ vai trò. Trường mới là tùy chọn, để trang mở từ trước khi deploy vẫn lưu được. Chiều ngược lại thì không: máy chủ bản trước từ chối trường lạ, nên deploy máy chủ trước màn hình (gán, gỡ vai trò, nghỉ việc, làm việc lại).
- **Thứ tự kiểm khi gán vai trò:** pháp nhân ngừng hoạt động, tài khoản bị khóa, cặp vai trò bị cấm, rồi mới tới bản đọc cũ; các câu hỏi lại đứng sau cùng.
- **Khóa tài khoản:** ai bấm sau cũng nhận MSG-CHUNG-04, kể cả cùng một người (theo QC, TASK-1557).
- **Không đổi schema, không có migration.** `RecordVersionsService` dùng chung với danh mục FIN-02; năm tài chính đầu tiên nay ghi thêm một dòng nhật ký của pháp nhân, để câu báo nêu đúng người vừa đổi.
