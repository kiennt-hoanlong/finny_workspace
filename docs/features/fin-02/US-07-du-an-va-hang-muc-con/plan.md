# Plan: Dự án và hạng mục con

Bắt đầu sau khi rebase nhánh này lên `feature/TASK-1222/hang-muc-chi-phi` (US-06 đã review xong): cần bảng hạng mục chi phí có CP-DUAN nạp sẵn và kiểm xóa của 4.8.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Migration thêm cột loại chi phí `costTypeId` (khóa ngoại `expense_items`, `Restrict`, bắt buộc) vào `project_sub_items`; sửa fixture và e2e FIN-13 đang tạo hạng mục con | — | `finny_be/prisma/schema.prisma`, `finny_be/prisma/migrations/<ts>_fin02_project_sub_item_cost_type/migration.sql`, `finny_be/src/testing/journal-issue.fixtures.ts` |
| 2 | Kiểu, hằng số dùng chung (trạng thái dự án, hạng mục con), mã lỗi mới, thực thể nhật ký `PROJECT`, `PROJECT_SUB_ITEM` | — | `packages/shared/src/project.ts`, `api-error.ts`, `audit-log.ts`, `index.ts` |
| 3 | Luật thuần: ngày kết thúc trước ngày bắt đầu, ma trận trạng thái × thao tác của dự án và hạng mục con, dự án nhận hạng mục con (Đang thực hiện, có khách hàng), loại chi phí hợp lệ (cấp 2, Đang dùng, khác CP-DUAN), kiểm 1f chỉ khi chọn hoặc đổi loại | R05, R19–R26, R30–R35, E07, H19 | `finny_be/src/modules/projects/project.rules.ts` (+ spec) |
| 4 | Đọc: danh sách dự án theo bộ lọc, tìm không dấu, phân trang, sắp xếp; trang dự án kèm hạng mục con, nhãn loại chi phí đã ngừng dùng, cờ đã dùng; tùy chọn biểu mẫu (khách hàng Đang dùng, người dùng đang hoạt động ở công ty, loại chi phí) và nhãn Đã nghỉ | H01, H17, H20, E08–E11, E23, R44, R47 | `project-reads.service.ts`, `project.view.ts`, `dto/project-query.dto.ts` |
| 5 | Thêm, sửa dự án: unique `(companyId, code)` đổi thành câu 3a, khóa mã khi đã có bút toán, khách hàng và người quản lý mới phải hợp lệ còn giá trị đang có thì giữ; nhật ký trước, sau | H02–H04, H18, E01, E02, E04, E07, E12, E13, E15, E18, R01–R04, R06–R12, R14 | `project-writes.service.ts`, `dto/create-project.dto.ts`, `dto/update-project.dto.ts` |
| 6 | Đóng, dùng lại, xóa dự án bằng `updateMany` có điều kiện trạng thái; xóa chặn theo dòng bút toán (5a), khóa ngoại `Restrict` là chốt chặn cuối | H05–H07, E21, E22, E24, R13, R31, R32 | `project-status.service.ts` |
| 7 | Thêm, sửa, ngừng dùng, dùng lại, xóa hạng mục con trong `prisma.serializable` cùng trạng thái dự án; unique `(projectId, code)`, `(projectId, nameFold)` đổi thành câu 1a, 1b | H08–H13, H19, E03, E05, E06, E16, E19, E20, R15–R30, R33–R35, R37, R38 | `project-sub-item-writes.service.ts`, `dto/*-project-sub-item.dto.ts` |
| 8 | Controller, module, `@RequirePermission` FIN-02 theo QT-63, `@ApiEnvelope`, `@ApiErrors`; e2e cho luật, quyền và năm case đồng thời | E18–E22, R43, R45–R47, R49 | `projects.controller.ts`, `projects.module.ts`, `app.module.ts`, `finny_be/test/projects.e2e-spec.ts` |
| 9 | FIN-13: ô chọn chỉ có dự án có khách hàng và hạng mục con có loại chi phí Đang dùng; dòng bút toán gắn dự án nội bộ bị từ chối câu 3d, hạng mục con có loại chi phí không Đang dùng bị từ chối | H14, H15, H20, E17, R39–R42 | `finny_be/src/modules/journal/accounting-lookups.service.ts`, `ledger-catalog.service.ts`, `journal-issue.reference.rules.ts` (+ spec), `finny_be/test/accounting-lookups.e2e-spec.ts` |
| 10 | Xóa hạng mục chi phí đang là loại chi phí của hạng mục con thì bị chặn như đã có trên danh mục khác | R36 | `finny_be/src/modules/expense-items/expense-item-status.service.ts`, `finny_be/test/expense-items.e2e-spec.ts` |
| 11 | Frontend feature: schema zod, api, queries, hooks, câu báo theo mã lỗi, locale vi, en | — | `finny_fe/src/features/project/*`, `finny_fe/src/i18n/locales/{vi,en}/project.json` |
| 12 | Trang Dự án: bộ lọc, tìm, phân trang, trạng thái trống, nút theo quyền, hộp Đóng dự án, Xóa, Dùng lại không hỏi, chọn sẵn dòng; mục ở trang Lối vào Danh mục, đường dẫn | H01, H05–H07, H16, E08–E10, E22, E24, R43–R45, R49 | `finny_fe/src/pages/projects-page.tsx`, `features/project/components/project-list.tsx`, `constants/catalog-entries.ts`, `constants/paths.ts`, `router.tsx` |
| 13 | Biểu mẫu Thêm, Sửa dự án: ô mã lọc ký tự, ô khách hàng, người quản lý kèm nhãn Đã nghỉ, mã khóa, trạng thái chỉ xem, Hủy hỏi Ở lại, giữ dữ liệu khi mất kết nối | H02–H04, H17, H18, E11, E12, E14, E15, R01–R06, R46, R48 | `features/project/components/project-form-dialog.tsx`, `use-project-form.ts`, `schemas.ts` |
| 14 | Trang dự án: bảng hạng mục con, nhãn Loại chi phí đã ngừng dùng, biểu mẫu Thêm, Sửa hạng mục con với ô chỉ xem lấy từ CP-DUAN và loại chi phí, nút theo trạng thái, dự án Đã đóng chỉ xem | H08–H13, H19, H20, E16, E23, R15–R22, R29 | `finny_fe/src/pages/project-detail-page.tsx`, `features/project/components/project-sub-item-table.tsx`, `project-sub-item-form-dialog.tsx` |

## Quyết định kỹ thuật

- Cột loại chi phí đặt bắt buộc ngay: chưa có chức năng nào tạo hạng mục con ngoài test, nên bảng trên các môi trường không có dòng; bản backend trước không ghi bảng này.
- "Đã được dùng" của dự án và hạng mục con xét dòng bút toán FIN-13 (`_count` của `journalEntryLines`); khóa ngoại `Restrict` chặn lệnh chen giữa.
- Khách hàng, người quản lý: giá trị mới phải đúng điều kiện của ô chọn; giá trị đang có thì giữ dù nay Ngừng dùng hoặc đã nghỉ (QT-02 b, Bảng 4.15 dòng 5). Gửi thẳng giá trị không hợp lệ trả 400 theo câu chung của ô chọn, vì đặc tả không có câu riêng.
- Người quản lý chọn trong người dùng đang hoạt động có vai trò tại công ty, cùng cách chọn trưởng phòng của FIN-01.
- Xóa hạng mục con đã dùng khi gửi thẳng: câu MSG-CHUNG-55 (R34).
- Biểu đồ mục 18 của sequences.md cũ hơn đặc tả (thiếu loại chi phí, luồng ngừng dùng, xóa, dùng lại hạng mục con): làm theo đặc tả, không sửa file biểu đồ.
- Hạng mục con Ngừng dùng vẫn có nút Sửa (QT-93 g, kiểm thêm 8), dù Figma 1481:76484 chỉ vẽ Dùng lại; sửa theo review vòng 1 (H21).
- Dự án đã bỏ khách hàng mà còn hạng mục con: máy chủ từ chối Sửa hạng mục con bằng câu 1d (luồng sửa "kiểm như bước 1"), nên màn hình ẩn nút Sửa ở hạng mục con của dự án đó (E25).
- Xóa dự án ghi một dòng nhật ký, `before` kèm danh sách hạng mục con bị xóa theo.
- H17: ô người quản lý giữ người đã nghỉ trong danh sách chọn kèm nhãn "Đã nghỉ" vì ô chọn phải có giá trị đang lưu; đổi sang người khác thì không chọn lại được người đó.
- Dự án Đã đóng chỉ sửa được Tên; hạng mục con của nó sửa được Tên, ngừng dùng hoặc xóa, không dùng lại (4.15 hạng mục con bước 4, bản fe3109e). Figma 1482:79056 vẽ chỉ xem: làm theo đặc tả. Gửi thẳng đổi ô khác trả mã `PROJECT_CLOSED_NAME_ONLY`, câu QT-93 h.
- Sau Đóng dự án, Dùng lại, ô lọc Trạng thái chuyển theo trạng thái mới khi đang giấu dòng vừa đổi (QT-93 a, bản fe3109e).
- Sửa sau release lần 1: mã, tên trống và mã sai ký tự gửi thẳng được kiểm ở service để trả mã lỗi riêng (R03, R07); màn dự án hiện câu NFR 9 khi đổi công ty (R46) và câu NFR 7 khi mất kết nối; mọi mutation của app chạy với `networkMode: 'always'` để không tự gửi lại lệnh ghi khi có mạng lại (R48).
- Cột loại chi phí `project_sub_items.costTypeId` chưa có trong docs/product/release-0/fin-02/database.md (tài liệu chỉ đọc): ghi ở đây, xem migration `20261221120000_fin02_project_sub_item_cost_type`.
- Thao tác của dòng là menu có nhãn như Figma và như hạng mục chi phí. Nút Thêm dự án nằm cùng hàng bộ lọc theo Figma 1481:48884, 753:28936 (khung 681:59966 vẽ ở hàng tiêu đề). Lý do không được trừ nằm chung ô như Figma 1482:51968.
- `stripTypedCode` chuyển vào `src/lib`, hạng mục chi phí dùng chung.
