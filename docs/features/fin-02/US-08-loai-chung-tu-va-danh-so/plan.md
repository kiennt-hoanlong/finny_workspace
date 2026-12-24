# Plan: Loại chứng từ, quy định cần đính kèm và quy tắc đánh số chứng từ, số bút toán

Điều kiện bắt đầu: rebase nhánh lên `origin/develop` nếu US-04, US-05 đã merge; chưa merge thì giữ nhánh tách từ `feature/TASK-1221/khoa-mo-lai-ky`.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu dùng chung: view loại chứng từ, quy định, quy tắc và dòng màn hình đánh số; ký hiệu mẫu số, hàm in số, đọc số gần nhất, kiểm QT-71 chuyển từ FIN-13 sang `@finny/shared` để màn hình tính số ví dụ cùng một cách; mã lỗi mới; hành động nhật ký | H22–H25, R11–R15, R23–R31 | `packages/shared/src/voucher-type.ts`, `numbering.ts` (+ `.spec.ts`), `api-error.ts`, `audit-log.ts`, `index.ts`; `finny_be/src/modules/journal/journal-numbering.rules.ts` |
| 2 | Migration: cột `moduleCode` của `voucher_types`, cột `requiredSince` của `voucher_attachment_rules`; nạp sẵn Phiếu kế toán và quy định chung của nó, chạy lại không thêm dòng | H08 | `finny_be/prisma/schema.prisma`, `prisma/migrations/<mới>_fin02_voucher_type_module_and_attachment_since/migration.sql`, `prisma/seed.ts` |
| 3 | FIN-13 đọc quy định đính kèm theo ngày chứng từ (bật chỉ áp từ `requiredSince`, tắt mất ngay) | H11, H15, E10, E11 | `journal/ledger-catalog.rules.ts` (+ `.spec.ts`), `ledger-catalog.service.ts`, `journal-entry.view.ts`, `general-journal.service.ts` |
| 4 | Đọc loại chứng từ: danh sách lọc phân hệ, trạng thái, tìm không dấu, sắp theo mã; chi tiết kèm quy định; cờ đã dùng, đã có chứng từ | H01, H03, E03, R16, R46 | `finny_be/src/modules/voucher-types/voucher-type-reads.service.ts`, `voucher-type.view.ts`, `voucher-types.controller.ts`, dto |
| 5 | Thêm, sửa loại chứng từ: kiểm 3a, 3c, 3d, 3g, 3h, 3i, mã khóa khi đã dùng, Phiếu kế toán khóa ô Mẫu tự thiết kế; hộp 3b tính công ty thiếu quy chế chủ đề Chứng từ theo quyền Xem; thêm thì tạo quy định chung; đổi thời hạn thì gửi thông báo dòng 25 cho Tổng giám đốc mọi công ty | H02, H04–H07, E01, E02, E04–E09, E14, E18, R01–R07, R09–R15 | `voucher-types/voucher-type.rules.ts` (+ `.spec.ts`), `voucher-type-writes.service.ts`, `notifications/notification-kinds.ts`, mẫu tin, `test/voucher-types.e2e-spec.ts` |
| 6 | Quy định đính kèm: sửa quy định chung, thêm, sửa, xóa quy định riêng (unique, 5a), ghi `requiredSince` khi chuyển sang Bật | H09, H10, H15, E17, R18, R19 | `voucher-types/voucher-attachment-rules.service.ts`, controller, dto |
| 7 | Ngừng dùng, dùng lại, xóa: `updateMany` có điều kiện trạng thái, Phiếu kế toán bị chặn, xóa loại chưa dùng cùng quy định | H12–H14, E12, E13, R20–R22 | `voucher-type-writes.service.ts`, `voucher-type.rules.ts` |
| 8 | Đọc màn hình đánh số của công ty: dòng mỗi loại Đang dùng và dòng Số bút toán, giá trị gợi ý hoặc quy tắc, trạng thái, khóa (kể cả gợi ý đã cấp số), câu nhắc 1a, lọc trạng thái | H20, H35, E16, E23 | `finny_be/src/modules/numbering-rules/numbering-reads.service.ts`, `numbering.view.ts`, `numbering-rules.controller.ts`, dto |
| 9 | Thiết lập và xóa quy tắc chưa khóa; thiết lập số bút toán (chu kỳ Theo năm, số bắt đầu 1); kiểm 5a đến 5h, 2a, QT-73 e | H21, H26, H33, H34, H36, E20, E21, R23–R30, R32, R35, R36, R41, R42, R44, R47 | `numbering-rules/numbering-rule.rules.ts` (+ `.spec.ts`), `numbering-rule-writes.service.ts`, `test/numbering-rules.e2e-spec.ts` |
| 10 | Đổi từ ngày: ngày đầu chu kỳ kế tiếp theo năm tài chính, không trước hôm nay giờ Việt Nam, số đầu tiên không trùng số đã cấp (3c), quy tắc cũ hết hiệu lực trước ngày mới; gợi ý đã khóa thì ghi thêm dòng `SUGGESTED` cho giai đoạn trước | H30–H32, H37, E24–E27, E29, R37–R40, R43 | `numbering-rule.rules.ts`, `numbering-rule-writes.service.ts`, `test/numbering-rules.e2e-spec.ts` |
| 11 | Đồng thời với FIN-13: các lệnh ghi quy tắc chạy trong `LedgerWriteService.run` của công ty, kiểm lại khóa trong cùng giao dịch | H27, H28, E19, E28 | `numbering-rule-writes.service.ts`, `test/numbering-rules.e2e-spec.ts` |
| 12 | Phân quyền và công ty ngừng hoạt động: `@RequirePermission` từng route, quy tắc chỉ của công ty phiên | E15, E16, R07, R08, R45, R46 | hai controller |
| 13 | Frontend Loại chứng từ: danh sách, lọc, tìm, chi tiết, biểu mẫu, hộp 3b, phần Quy định, hộp quy định riêng, hộp xác nhận (khung 753:28606, 673:155700, 752:29557, 1476:*) | H01–H15, E01–E09, E15, R01–R22 | `finny_fe/src/features/voucher-type/*`, `src/pages/voucher-types-page.tsx`, `router.tsx`, mục Danh mục ở `src/constants`, locale vi, en |
| 14 | Frontend Đánh số chứng từ: danh sách, lọc, câu 1a, 2a, hộp Thiết lập (ba cách, số gần nhất, ô thành phần, số ví dụ), Đổi từ ngày, Xóa, số bút toán (khung 681:60726, 753:29418, 1483:*) | H20–H26, H30, H33–H37, E16, E20–E26, R23–R44 | `finny_fe/src/features/numbering-rule/*`, `src/pages/numbering-rules-page.tsx`, `router.tsx`, locale |
| 15 | Tài liệu: index bỏ dòng story 8 ở Chuyển sang FIN-13 nếu đã có, ghi Việc để lại báo cáo ngoại lệ | — | `docs/features/fin-02/index.md` |

## Quyết định kỹ thuật
- Phân hệ lưu ở `voucher_types.moduleCode`, giá trị là mã phân hệ của danh mục FIN-01 (`EAuditModule`), trống được.
- QT-46 e: mỗi dòng quy định có `requiredSince`. Chuyển sang Bật thì ghi ngày hôm nay (giờ Việt Nam); FIN-13 coi chứng từ cần tệp khi quy định áp dụng đang Bật và ngày chứng từ từ `requiredSince` trở đi. Xóa quy định riêng thì công ty về quy định chung với `requiredSince` của dòng chung.
- Gợi ý mặc định coi là đã khóa khi công ty chưa có dòng quy tắc cho loại đó mà đã có dãy số `document_number_sequences` cấp số đầu tiên từ năm 2027; số bút toán mặc định coi là đã khóa khi đã có `journal_number_counters` của năm từ 2027. FIN-13 giữ cách cấp số hiện tại. Đổi từ ngày trên gợi ý đã khóa ghi thêm một dòng `SUGGESTED` (giá trị gợi ý, hiệu lực 01/01/2027, `lockedAt` là lần cấp đầu, hết hiệu lực trước ngày mới) để FIN-13 vẫn cấp số cho ngày trước quy tắc mới.
- Thiết lập, Đổi từ ngày, Xóa quy tắc chạy trong khóa sổ của công ty (`LedgerWriteService.run`), cùng khóa mà FIN-13 giữ khi cấp số, nên không có quy tắc nào lưu sau khi số đã cấp theo gợi ý (E28).
- "Đã được dùng" của loại chứng từ: có bút toán (kể cả nháp), nghiệp vụ mẫu, tài khoản ngầm định, quy tắc hoặc dãy số trỏ tới. "Đã có chứng từ" (3h): có bút toán dùng loại đó.
- Câu nhắc 1a hiện khi công ty chưa có bút toán nào được cấp số bút toán.
- Figma: phần chưa vẽ và phần khác đặc tả làm theo đặc tả, đã báo ở issue #53 của finny-tai-lieu-ba và comment Tasky cho QC; các chữ phụ của Figma không có trong đặc tả giữ như Figma.
- 4.10 3e: sửa gợi ý đánh số của một loại thì mỗi công ty đã cấp số theo gợi ý cũ mà chưa có quy tắc được ghi một dòng `SUGGESTED` mang gợi ý cũ, hiệu lực 01/01/2027, đã khóa, trong cùng giao dịch sửa loại (review vòng 1).
- Quy tắc đầu tiên của một dòng (loại chứng từ hoặc số bút toán) cố định hiệu lực từ 01/01/2027 (QT-73 h); ngày khác bị từ chối (user chốt 21/12/2026).
- Mã loại chứng từ duy nhất không phân biệt hoa thường và khoảng trắng hai đầu bằng unique index trên `upper(btrim(code))` (QT-43 a); lệnh sửa loại chạy READ COMMITTED sau `FOR UPDATE` trên dòng loại, FIN-13 giữ dòng loại `FOR SHARE` khi cấp số (review vòng 2, 3).
- Chi tiết loại chứng từ chỉ xem, nút "Sửa" chuyển sang biểu mẫu (4.10 bước 3); phần đặc tả không bắt buộc thì theo đúng Figma (user chốt 21/12/2026).

## TASK-1247, phần 2 (24/12/2026)

Phần còn lại của issue #48 theo đặc tả 4ff10ef. Kế hoạch chung ở [plan của US-03](../US-03-loai-tien-va-nguon-tien/plan.md), mục "TASK-1247, phần 2": việc 40 (ô lọc của màn Đánh số chứng từ chuyển theo trạng thái mới của dòng, QT-93 a; case H40, H41, E32, E33).
