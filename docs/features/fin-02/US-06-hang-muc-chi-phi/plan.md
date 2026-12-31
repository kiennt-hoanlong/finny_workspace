# Plan: Hạng mục chi phí: xem, tìm, xuất, thêm, sửa, xóa, kích hoạt, ngừng dùng, dùng lại

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Migration dữ liệu nạp sẵn nhóm CP, CP-DUAN (154), nhóm NS, LUONG, đều Đang dùng, `isSystem`; cập nhật database.md đợt 6 (CP-DUAN có nhóm cha CP, thêm NS) | H16 | `finny_be/prisma/migrations/<ts>_fin02_seed_expense_items/migration.sql`, `docs/product/release-0/fin-02/database.md` |
| 2 | Kiểu, hằng số dùng chung (tính chất, yếu tố, trạng thái, Cần có lúc, mục còn thiếu khi kích hoạt), mã lỗi mới, thực thể nhật ký `EXPENSE_ITEM` | — | `packages/shared/src/expense-item.ts`, `api-error.ts`, `audit-log.ts`, `index.ts` |
| 3 | Luật thuần: chuẩn hóa tên gần trùng, tính chất × yếu tố × tài khoản gợi ý, mục còn thiếu khi kích hoạt, luật sửa hạng mục Đang dùng, ma trận trạng thái × thao tác, mục nạp sẵn | R01–R22, R23–R31, R32–R37, R44–R48, E04–E09 | `finny_be/src/modules/expense-items/expense-item.rules.ts` (+ spec) |
| 4 | Đọc: cây theo bộ lọc và tìm kiếm giữ cấp trên, chi tiết kèm hồ sơ và ba điều kiện | H01, H18, E12–E16 | `expense-item-reads.service.ts`, `expense-item.view.ts`, `dto/expense-item-query.dto.ts` |
| 5 | Thêm, sửa trong một giao dịch: hồ sơ thay cả bộ, khóa mã khi đã dùng, `expectedUpdatedAt`, unique `code`/`nameFold` đổi thành câu 5b, 5b1; nhật ký trước, sau | H02–H08, H15, H17, H21, E01–E03, E05–E11, E19, E20, R01–R22, R29–R31, R46–R48 | `expense-item-writes.service.ts`, `dto/create-expense-item.dto.ts`, `dto/update-expense-item.dto.ts` |
| 6 | Kích hoạt, ngừng dùng, dùng lại, xóa bằng `prisma.serializable`; xóa chặn theo bút toán, nghiệp vụ mẫu, danh mục khác và nhóm còn hạng mục | H09–H14, E21, E22, R23–R28, R32–R45 | `expense-item-status.service.ts` |
| 7 | Controller, module, `@RequirePermission` FIN-02 theo QT-63, `@ApiEnvelope`, `@ApiErrors`; e2e cho luật, quyền và bốn case đồng thời | E18–E22, R50–R53 | `expense-items.controller.ts`, `expense-items.module.ts`, `app.module.ts`, `finny_be/test/expense-items.e2e-spec.ts` |
| 8 | UC 4.2 1c: tài khoản là tài khoản gợi ý của hạng mục Đang dùng thì không ngừng dùng; xóa bị chặn như tài khoản đã dùng | H20, E23, R54, R55 | `finny_be/src/modules/accounts/account-expense-use.rules.ts` (+ spec; từ TASK-1342 nằm trong `account-catalog-use.rules.ts`), `account-status.service.ts`; e2e nằm trong `finny_be/test/expense-items.e2e-spec.ts` |
| 9 | Frontend feature: schema zod, api, queries, hooks, câu báo theo mã lỗi, locale vi, en | — | `finny_fe/src/features/expense-item/*`, `finny_fe/src/i18n/locales/{vi,en}/expense-item.json` |
| 10 | Trang cây: bộ lọc, tìm, trạng thái trống, nhãn Cố định, nút theo quyền, mục ở trang Lối vào Danh mục, đường dẫn | H01, H18, E12–E18, R50 | `finny_fe/src/pages/expense-items-page.tsx`, `features/expense-item/components/expense-item-tree.tsx`, `constants/catalog-entries.ts`, `constants/paths.ts`, `router.tsx` |
| 11 | Biểu mẫu Thêm, Sửa: dòng hồ sơ Thêm dòng, Xóa dòng, ô Cần có lúc, đổi nhãn Lý do không được trừ, gợi ý 621/622/627, ô mã lọc ký tự, Hủy hỏi Ở lại | H02–H08, H17, E01–E06, R01–R22, R29–R31 | `features/expense-item/components/expense-item-form-dialog.tsx`, `use-expense-item-form.ts`, `schemas.ts` |
| 12 | Trang chi tiết với ba điều kiện kích hoạt; hộp Ngừng dùng, Xóa; Dùng lại không hỏi; chọn sẵn dòng sau thao tác | H09–H15, R23–R28, R38–R45 | `finny_fe/src/pages/expense-item-detail-page.tsx`, `features/expense-item/components/expense-item-status-dialogs.tsx` |
| 13 | Xuất Excel theo bộ lọc, câu đếm số hạng mục, bộ lọc rỗng, lỗi lập tệp | H19, E17, R49 | `features/expense-item/expense-item-export-workbook.ts`, `use-expense-item-export.ts` |

## Quyết định kỹ thuật

- Hồ sơ của hạng mục gửi cả bộ trong lệnh Thêm và Sửa, lưu bằng xóa rồi tạo lại trong cùng giao dịch: biểu mẫu sửa nhiều dòng một lần, không cần API riêng cho từng dòng.
- "Đã được dùng" để khóa mã và chặn xóa xét dòng bút toán, nghiệp vụ mẫu và bảng tra tài khoản MISA cũ; khóa ngoại `Restrict` là chốt chặn cuối khi có lệnh chen giữa.
- Mục nạp sẵn gồm cả nhóm CP, NS: đánh `isSystem` cho cả bốn dòng; riêng CP-DUAN chặn thêm sửa và ngừng dùng (QT-38 d), các mục còn lại chỉ khóa mã và xóa (issue #41).
- Kích hoạt và ngừng dùng nhóm chạy trong `prisma.serializable` để không có hạng mục Đang dùng dưới nhóm Ngừng dùng (E21).
- Cây lấy cả danh mục một lần, lọc, tìm và xuất Excel ở trình duyệt: danh mục nhỏ, và đặc tả (từ bản e87c74e) không còn ghi nhật ký cho lượt xuất của 4.8, nên không cần API xuất riêng.
- Câu "đã được {họ tên}, {vai trò}, đổi lúc ..." dùng chung hàm `describeChangeActor` (tách từ năm tài chính) và `formatVnMomentText` (tách sang `lib`), không viết bản thứ hai.
- Ngừng dùng và Xóa hỏi xác nhận trước, câu từ chối (1a, 2a, 2b) hiện trong hộp hỏi như mọi danh mục FIN-02 đã làm; backend vẫn kiểm theo đúng thứ tự của biểu đồ trước khi đổi.
- Câu "Đã xuất N hạng mục chi phí" đếm mọi dòng trong tệp, gồm cả dòng nhóm, vì tệp là đúng những dòng cây đang hiện.
- Đếm "đã được dùng" qua `_count` của các khóa ngoại trỏ vào `expense_items` và chặn 1c bằng truy vấn `expense_items` trong module tài khoản, như US-03 đã làm với nguồn tiền; khóa ngoại `Restrict` là chốt chặn cuối.
- Hạng mục nạp sẵn (`isSystem`) không qua bước kích hoạt nên không áp luật thiếu điều kiện (QT-41 d); yếu tố chi phí bắt buộc với mọi hạng mục Trực tiếp dịch vụ kể cả nhóm cấp 1, trừ nhóm CP và CP-DUAN (QT-39 b, bản fe3109e); tài khoản Ngừng dùng không chọn mới được, tài khoản hạng mục đang có thì giữ (QT-02 b). Hai điểm đầu và cuối sửa theo review vòng 1, điểm yếu tố sửa theo đặc tả ngày 22/12/2026.
- Hồ sơ của hạng mục là bảng như Figma `743:106470`, mỗi ô nhập thẳng được. Thứ tự hiển thị là ô nhập (Bảng 4.8b dòng 3), dòng mới lấy số lớn nhất cộng 1. Đặc tả không ghi giới hạn; dev đặt 0 đến 999.
- Căn cứ pháp lý và Điều kiện để chi phí được trừ là ô nhiều dòng theo Bảng 4.8a dòng 8, 9 (Figma vẽ một dòng). Hồ sơ bắt buộc là ô đánh dấu kèm chữ Có, Không (Figma chỉ có chữ, Bảng 4.8b ghi ô đánh dấu).
- Trang danh sách theo Figma `1476:318473`: thao tác của dòng là menu, nhóm thu gọn được. Menu của hạng mục đã dùng vẫn có Xóa (nhãn ngoài không ghi) để người dùng đọc được câu 2a. Mã là liên kết sang trang chi tiết vì Figma không vẽ lối vào.
- Trang chi tiết theo Figma `673:155243`: từ chối kích hoạt hiện trong trang. Nút Xóa, Ngừng dùng, Dùng lại không có trên khung nhưng giữ theo 4.8, 4.9.
- Câu từ chối của máy chủ hiện dưới ô liên quan (Figma `752:28145`, `1476:316079`); câu không thuộc ô nào hiện ở cuối hộp.
- Giữ khác Figma vì đặc tả: nút Ngừng dùng ở hộp hỏi không đỏ (QT-93 d), dùng lại không hỏi (issue #42), ba bộ lọc.
- Cập nhật theo đặc tả bản fe3109e (22/12/2026): nhóm CP, NS có mã lỗi riêng để câu 2c nêu tên nhóm. `expense-item-changes.service.ts` đọc nhật ký để biết hạng mục vừa bị ai sửa hay xóa (MSG-CHUNG-02, 03, 10).
- Sau khi đổi trạng thái hoặc xóa, `composeExpensePlace` tính bộ lọc và dòng được chọn (QT-93 a, b); trang chi tiết về cây với cùng kết quả đó qua địa chỉ trang.
- Nhật ký không ghi vai trò dùng lúc lưu; câu báo tìm lại vai trò đó từ các dòng gán, gỡ vai trò và đổi ma trận quyền, như các danh mục khác (`access-control/role-at-save.ts`).

## TASK-1247 (23/12/2026)

Cập nhật chữ theo đặc tả fb1f16c, chỉ đổi chữ. Kế hoạch chung ở [plan của US-03](../US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247: việc 22 (câu 2c của nhóm CP, NS, case R60).

## TASK-1247, phần 2 (24/12/2026)

Phần còn lại của issue #48 theo đặc tả 4ff10ef. Kế hoạch chung ở [plan của US-03](../US-03-loai-tien-va-nguon-tien/plan.md), mục "TASK-1247, phần 2": việc 38 (câu "Còn thiếu lý do không được trừ" ở 4.9 ngoại lệ 2a và Dùng lại 3a; case R61, R62, R63, E30).

## TASK-1392 (29/12/2026)

Theo đặc tả v0.4.0 (bảng thay đổi ở issue #79, Phần 2), chỉ đổi frontend:

- Dòng 34: nhóm CP luôn đứng đầu cây, các nhóm khác sắp theo mã (`expense-item-view.ts`; case H38, E45). Tệp Excel theo thứ tự của cây.
- Dòng 41, 42: "do Finny quản lý" thành "do hệ thống quản lý" ở ba câu (case R60, R73, R74). Thay chữ đã đổi ở TASK-1247.
