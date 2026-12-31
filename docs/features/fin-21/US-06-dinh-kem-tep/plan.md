# Plan: Đính kèm tệp vào bút toán và đối tác

Đối chiếu lại ngày 31/12/2026 với bản `764e741` (FIN-21 v2.51): chỗ đổi ghi ở quyết định 13 và ở mục cuối của file TC. Đặc tả đối chiếu ban đầu: `finny-tai-lieu-ba/docs/r0-fin-21/05-dinh-kem-tep.md@9fdb4da`, `quy-tac.md@9fdb4da`, `00-tong-quan.md@9fdb4da`, `docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da`. Code rà trên nhánh `feature/TASK-1399/fin-21-spec-plan` bản `1b4c32c3` (đọc tĩnh, chưa chạy app).

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hằng số và kiểu dùng chung: 13 loại hồ sơ và 2 loại hệ thống gán, giới hạn 60, 1.000, 500, mã lỗi mới, mục đích tệp của đối tác, loại đối tượng nhật ký của liên kết đối tác, kiểu của route mới; build `@finny/shared` | H05, R18 | `packages/shared/src/file-category.ts` (mới), `stored-file.ts`, `api-error.ts`, `audit-log.ts`, `journal-entry.ts`, `journal-amend-api.ts`, `partner-attachment.ts` (mới) |
| 2 | Migration chỉ thêm, một release: hai cột hạn lưu trữ ở `stored_files`; bảng `partner_attachments`; nới `fileCategory` lên 60 và `note` lên 1.000; unique một phần "một tệp một liên kết đang gắn"; giá trị enum mới | E52, E53 | `finny_be/prisma/schema.prisma`, `finny_be/prisma/migrations/` |
| 3 | `FileRetentionService`: tính hạn lúc gắn, tính lại khi ngày hạch toán, loại chứng từ, số năm lưu đổi; không ngắn lại; khóa dòng tệp khi tính | H23–H25, H40, E39–E51, E89 | `finny_be/src/storage/file-retention.service.ts` (mới), `journal-draft-writer.service.ts`, `journal-amend.service.ts`, `journal-attachments.service.ts`, `voucher-types/voucher-type-writes.service.ts` |
| 4 | Bước điền hạn cho tệp đã có, lặp lại được | H26, E54 | `finny_be/src/modules/seed-update/steps/` |
| 5 | Phần dùng chung ở backend: lưu tệp và gắn trong một giao dịch, cắt tên giữ đuôi, so trùng theo phạm vi, dòng "Đang gắn với" theo quyền Xem, dùng tệp đã có, đổi thành Dùng chung, hai dòng nhật ký, giới hạn có mã riêng | H09–H18, H27–H29, E05–E07, E09–E14, E17, E18, E22–E31, E55, R09, R11, R14, R17, R20–R22, R25, R27–R30, R51, R67 | `finny_be/src/modules/files/file-links.service.ts`, `file-duplicates.service.ts`, `attach-route.decorator.ts` (mới), `storage/uploaded-files.service.ts` |
| 6 | Route của bút toán: gắn tệp, dùng tệp đã có; mở rộng route sửa thông tin tệp (câu E9, loại hệ thống gán, 1.000 ký tự); hành động `ATTACH` cho bút toán Nháp | H01, H02, H19, H20, H22, H41, E02, E32, E34, R01, R02, R04, R05, R07, R32–R36, R38–R44, R46, R47, R49, R52–R57, R59–R66, R68, R72 | `finny_be/src/modules/journal/journal-attachments.service.ts`, `journal-amend.controller.ts`, `journal-entry-actions.rules.ts`, `journal-entry.errors.ts`, `dto/`, `finny_be/test/journal-attachments.e2e-spec.ts` (mới) |
| 7 | Route của đối tác: danh sách tệp, gắn tệp, dùng tệp đã có, sửa thông tin tệp; khóa dòng đối tác khi gắn; xóa đối tác xóa theo liên kết kèm nhật ký; thêm quan hệ mới vào `unattached-file.ts` | H03, H21, E01, E33, E57, E86, R03, R06, R37, R45, R58, R71 | `finny_be/src/modules/partners/partner-attachments.controller.ts`, `partner-attachments.service.ts` (mới), `partners.service.ts`, `storage/unattached-file.ts`, `finny_be/test/partner-attachments.e2e-spec.ts` (mới) |
| 8 | Máy chủ frontend: hai đường dẫn nhận tệp mới vào `FILE_UPLOAD_PATHS`, kèm test | R70 | `finny_fe/server/backend-proxy.ts`, `finny_fe/server/app.test.ts` |
| 9 | Feature dùng chung ở frontend: hộp "Thêm tệp" (chọn tệp, loại hồ sơ, ghi chú, lý do, thanh tiến độ, "Đang xử lý…"), hộp báo trùng ba nút, dòng sửa tại chỗ, ô chữ nhiều dòng có giới hạn | H04, H06–H08, H31, H32, H34–H37, E03, E04, E08, E15, E16, E19–E21, E35–E37, E60–E66, E70–E73, E76–E81, R08, R10, R12, R13, R15, R16, R19, R23, R24, R26, R31, R48, R50 | `finny_fe/src/features/file-attachment/` (mới: `api.ts`, `queries.ts`, `hooks.ts`, `schemas.ts`, `components/`), `finny_fe/src/mindra-ui/components/input/limited-input.tsx`, `finny_fe/src/i18n/locales/{vi,en}/fileAttachment.json` |
| 10 | Trang bút toán: nút "Thêm tệp" cho bút toán Nháp và đã ghi sổ mở hộp mới, nút "Sửa" ở dòng tệp | H30, H38, E38, E56, E67–E69, E74, E75, E82, E83, R69 | `finny_fe/src/features/journal-amend/components/attach/`, `finny_fe/src/features/journal-book/components/entry-attachments-card.tsx`, `entry-attachment-row.tsx`, `finny_fe/src/pages/journal-entry-slots.ts` |
| 11 | Trang đối tác: thẻ "Tệp đính kèm" | H33, H39, E58, E59, E84, E85 | `finny_fe/src/features/partner/components/partner-attachments-card.tsx` (mới), `finny_fe/src/pages/partner-detail-page.tsx` |
| 12 | Bảng test dùng chung của FIN-21 (biểu mẫu, rời trang, lưu muộn, đọc lại, ô có giới hạn) và chạy lại bộ hồi quy | E87, E88, H42–H51, E90–E99 | `finny_fe/src/fin21-forms.test.tsx`, `fin21-leave.test.tsx`, `fin21-late-saves.test.tsx`, `fin21-reads.test.tsx`, `fin21-fields.test.tsx` (mới, các story sau thêm dòng) |

Route của story (tên chốt ở `/work`, giữ đúng khuôn route đang có):

| Route | Ô quyền | Ghi chú |
| --- | --- | --- |
| `POST /journal-entries/attachments/files` (multipart) | Guard: FIN-13 Xem. Service: Sửa với Nháp, "Sửa, hủy bút toán đã ghi sổ" với bút toán đã có số | Mới. Một tệp một lời gọi: lưu, gắn, nhật ký trong một giao dịch |
| `POST /journal-entries/:id/attachments/reuse` | Như trên | Mới. "Dùng tệp đã có" |
| `PATCH /journal-entries/:id/attachments/:attachmentId` | Như trên | Đang có (route 3.10), mở rộng |
| `GET /partners/:id/attachments` | FIN-03 Xem | Mới. Dòng tối thiểu; US-07 thêm cột |
| `POST /partners/attachments/files` (multipart) | FIN-03 Sửa | Mới |
| `POST /partners/:id/attachments/reuse`, `PATCH /partners/:id/attachments/:attachmentId` | FIN-03 Sửa | Mới |

## Quyết định kỹ thuật

Mục có chữ **Cần duyệt** chờ chủ dự án quyết trước `/work`.

1. **Cần duyệt. Mô hình gắn tệp.** Đề xuất phương án A: giữ `journal_entry_attachments` làm bảng liên kết của bút toán (chỉ nới hai cột), thêm bảng `partner_attachments` cùng bộ cột (`partnerId`, `storedFileId`, `fileCategory`, `note`, người gắn, thời điểm gắn, `version`), và một service dùng chung `FileLinksService` giữ mọi quy tắc chung (so trùng, dùng lại, hạn lưu trữ, nhật ký). Lý do: FIN-13 đọc bảng hiện có ở khóa kỳ, bản ghi lại trước khi sửa, bút toán đảo, lượt nhập bảng lương (bảng ảnh hưởng); đổi tên hay gộp bảng phải chia hai release và chạm cả các luồng đó. Phương án B: một bảng `file_links` cho mọi loại bản ghi, chuyển dữ liệu của bút toán sang trong hai release. B gọn hơn cho Kho tệp, nhưng Kho tệp (US-09) đằng nào cũng phải gộp thêm chín quan hệ "bản ghi dùng trực tiếp" đang là khóa ngoại riêng. US-07 đến US-10 dựa vào phương án được chọn.
2. Một tệp gắn nhiều bản ghi: không đổi `UploadedFilesService.attach` (vẫn "người tải gắn một lần" cho năm tài chính, nguồn tiền, yêu cầu xác nhận). "Dùng tệp đã có" đi đường riêng trong `FileLinksService`, chỉ nhận tệp nằm trong phạm vi so trùng của người gọi. Unique một phần ở database: `(journalEntryId, storedFileId)` khi `detachedAt` trống, `(partnerId, storedFileId)`.
3. Cột mới của `stored_files`, chia theo story: US-06 thêm `retentionKind` (`NOT_COMPUTED`, `DATED`, `PERMANENT`; mặc định `NOT_COMPUTED`) và `retentionUntil` (ngày, cho trống). Ba trạng thái vì đặc tả phân biệt "Vĩnh viễn" với "để trống vì chưa tính hạn" của tệp nguồn tiền còn dùng. US-09 thêm thời điểm và người đưa vào lưu trữ, cùng chỉ mục cho ô lọc của Kho tệp (chủ dự án chốt 31/12/2026: Kho tệp không sắp xếp theo từng cột). US-07 thêm thời điểm đánh dấu "Không đọc được" và cột nối bản sao với tệp hỏng ở bảng liên kết. US-10 thêm dấu đã hủy. Pháp nhân trống là Dùng chung: cột `companyId` đang có.
4. 13 loại hồ sơ: `EFileCategory` trong `@finny/shared`, lưu mã (tối đa 60), nhãn ở file locale. Hai loại hệ thống gán nằm cùng enum, ngoài danh sách cho người dùng chọn; US-07 dùng lại. Giá trị chữ tự do đã lưu từ trước giữ nguyên và hiện nguyên văn.
5. **Cần duyệt. Điền hạn cho tệp đã có.** Migration chỉ thêm cột có giá trị mặc định, nên bản backend ngay trước chạy tiếp được. Hạn của tệp cũ điền bằng một bước mới của lệnh `seed-update` (lặp lại được, chạy sau khi triển khai bản mới); tệp do bản backend cũ gắn trong lúc chuyển bản được tính ở lần chạy sau. Chỉ điền cho tệp gắn bút toán; tệp do bản ghi dùng trực tiếp để `NOT_COMPUTED` cho US-09. Cần chốt ai chạy lệnh này khi triển khai.
6. **Cần duyệt. Luồng tải khác luồng đang có.** Hộp "Thêm tệp" chỉ gửi nội dung tệp khi bấm "Tải lên", mỗi tệp một lời gọi multipart tới route gắn, lưu và gắn trong một giao dịch. Nhờ vậy "Bỏ qua tệp này" và các câu E1, E3, E10 không để lại tệp nào, và hai dòng nhật ký cùng mã truy vết. Tệp trùng: máy chủ không lưu, trả 409 mã riêng kèm tên tệp đã có, ngày tải và các bản ghi người gọi được xem; chọn "Vẫn tải lên" thì trình duyệt gửi lại tệp đó kèm lựa chọn. Trùng trong lượt so bằng SHA-256 tính ở trình duyệt. Luồng cũ (tải lúc chọn qua `POST /journal-entries/attachments/upload`, gắn khi lưu) giữ nguyên cho biểu mẫu bút toán nháp, bút toán đảo, đối soát.
7. **Cần duyệt.** Giới hạn 20 lần tải mỗi phút của route nhận tệp giữ nguyên; tệp thứ 21 của một lượt nhận câu E7. Lựa chọn khác: nâng giới hạn riêng cho hai route mới.
8. Hộp "Đính kèm tệp" đang có của bút toán đã ghi sổ đổi theo đặc tả: nút mở "Thêm tệp", nút "Hủy" và "Tải lên", ô Lý do nhiều dòng 500 ký tự, thêm loại hồ sơ và ghi chú từng tệp. Route `POST /journal-entries/:id/attachments` giữ chạy.
9. mindra-ui chưa có ô chữ nhiều dòng có giới hạn: thêm dạng nhiều dòng cho `LimitedInput` trên `usePasteCut`, không viết ô mới trong feature.
10. Giới hạn có câu riêng kiểm trong service, trả `ATTACHMENT_NOTE_TOO_LONG`, `ATTACHMENT_REASON_TOO_LONG` (L-034). Mã mới khác: tệp trùng, tệp đã đính kèm (E5), bút toán đã hủy. Dùng lại `ATTACHMENT_PERIOD_LOCKED`, `ATTACHMENT_REASON_REQUIRED`, `ATTACHMENT_FILE_NOT_ALLOWED`, `PARTNER_MERGED`, `UPLOAD_FILE_TOO_LARGE`, `UPLOAD_FILE_NOT_STORED`.
11. Dòng Thêm trên Tệp đính kèm ghi lúc gắn, trong giao dịch của việc gắn (route tải cũ không ghi nhật ký, giữ nguyên). Liên kết của đối tác có loại đối tượng riêng, cùng tên hiển thị "Liên kết tệp": báo US-01, US-02.
12. Trong lúc chờ BA: Q1 thì chỉ so với tệp có mục đích gắn chứng từ hoặc đối tác; Q3 thì giữ cách xét quyền đang có (chỉ ô "Sửa, hủy bút toán đã ghi sổ").

13. Theo trả lời của BA ngày 31/12/2026 (bản `764e741`): (a) issue #132: tệp đã từng gắn đối tác giữ `PERMANENT` kể cả khi dùng lại cho bút toán hoặc gỡ khỏi đối tác; quy tắc "không ngắn lại" của `FileRetentionService` đã cho đúng kết quả này, không thêm cột. (b) issue #130: trang bút toán không có mốc tệp mới; dòng nhật ký của liên kết bút toán giữ loại đối tượng `JOURNAL_ENTRY_ATTACHMENT` đang có để US-05 đọc dòng cũ thành mốc "Gắn tệp", "Gỡ tệp" (quyết định K6 của US-05: đồng ý). (c) issue #136, #137: giá trị của mọi dòng Liên kết tệp, kể cả dòng Xóa, mang id bản ghi được gắn, tên tệp và số chứng từ hoặc mã, tên đối tác lúc ghi, để "Mở bản ghi" và cột Bản ghi bị tác động dùng. (d) Câu của cả việc hiện trong hộp thông báo có nút "Đóng", câu của ô hiện dưới ô, câu thành công ở góc màn hình (`quy-tac.md@764e741`, đoạn đầu tệp).

## Bug QC và hành vi đang có trên cùng màn

Session này không có công cụ Tasky và commit của phần tệp bút toán không ghi mã task `[Bug]`; danh sách lấy từ `git log` của các tệp sắp sửa. Session điều phối cần tra thêm Tasky theo tên màn "Tệp đính kèm".

| Commit | Hành vi đã đặt | Story này | Case giữ |
| --- | --- | --- | --- |
| `58f3d911`, `e8950bad` | Bút toán đảo, nháp hay đã ghi sổ, giữ ít nhất một tệp căn cứ | Không đổi | R72 |
| `86591c7c` | Tệp đã từng gắn bút toán, dòng chênh lệch không bị việc 02:00 dọn | Giữ; thêm quan hệ của đối tác | E86 |
| `dbea7a9d` | Hộp đính kèm đang mở không tự đóng khi bút toán đọc lại không còn cho gắn | Giữ, chuyển sang `useOpenDialog` | R24, E60 |
| `47ac74ec` | Không ghi đè nháp người khác vừa sửa (so phiên bản) | Giữ | R41, E34 |
| `e7753c47` | Route nhận tệp phải có trong danh sách của máy chủ frontend | Giữ, thêm hai đường dẫn | R70 |
| `97ccc1ef` | Tệp đang tải không gửi dưới tên người khác vừa đăng nhập cùng trình duyệt | Giữ (`holdSessionUser`) | E77 |
| `e8798819` | Thời gian kiểm tệp nằm trong thời gian chờ của máy chủ frontend | Giữ | E19 |

Chỗ đặc tả mới khác hành vi đang có (làm theo đặc tả, ghi trong mô tả PR):

| Hành vi đang có | Đặc tả `@9fdb4da` | Xử lý |
| --- | --- | --- |
| Nút "Đính kèm tệp" chỉ có ở bút toán đã ghi sổ; bút toán Nháp thêm tệp ở biểu mẫu sửa | Nút "Thêm tệp" ở trang chi tiết của chứng từ còn sửa được | Thêm nút cho Nháp; biểu mẫu sửa giữ ô chọn tệp |
| Hộp có nút "Không", "Đính kèm"; Lý do một dòng; loại hồ sơ và ghi chú luôn trống | "Hủy", "Tải lên"; Lý do nhiều dòng 500; loại hồ sơ, ghi chú từng tệp | Quyết định 8 |
| Tệp được lưu ngay lúc chọn; tệp trùng chỉ hiện một dòng chữ dưới tên tệp | Lưu khi bấm "Tải lên"; hộp chọn phương án ba nút | Quyết định 6 |
| Ghi chú tối đa 500, loại hồ sơ tối đa 40 (`JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH`, cột database) | 1.000 và 60 | Nới cột, đổi hằng số |
| Bút toán đã ghi sổ chỉ xét ô "Sửa, hủy bút toán đã ghi sổ" | "cần thêm quyền" | Câu hỏi Q3, giữ hành vi đang có |
| Sửa thông tin tệp mà tệp vừa bị gỡ: 404 | MSG-CHUNG-04 (Yêu cầu chung dòng 9) | Đổi theo đặc tả, R49 |
| Mỗi lần mở tệp của bút toán ghi một dòng Xuất | UC-06: xem, tải thành công không sinh dòng nhật ký | Không đụng ở story này; báo US-07 |

## Bảng ảnh hưởng

Tìm bằng `git grep` trên `finny_be/src`, `finny_fe/src`, `finny_fe/server`, `packages/shared/src`.

| Thứ bị sửa | Nơi khác đang dùng | Story bị chạm | Case kiểm |
| --- | --- | --- | --- |
| Bảng `journal_entry_attachments` (nới cột, unique mới) | `journal-draft-writer.service.ts`, `journal-posting.service.ts`, `journal-reversal.service.ts`, `payroll-import-removal.service.ts`, `period-lock.service.ts` | FIN-13 bút toán, FIN-02 US-05 | H40, E87, R72 |
| `stored_files` (cột mới, quan hệ mới) | `storage/unattached-file.ts` qua `retention-job.service.ts`, `company-evidence-uploads.service.ts`, `bank-documents.service.ts`, `uploaded-files.service.ts`; `misa-export-writer.service.ts`, `payroll-import-create.service.ts` | FIN-01 việc 02:00, FIN-02 US-02, US-03, FIN-13 | E86, E88, E54 |
| `IUploadedStoredFile.duplicateOf` | `attachment-picker.tsx`, `use-attachment-uploads.ts`, `features/stored-file/schemas.ts`, `features/journal/schemas.ts` | Biểu mẫu bút toán, đối soát | H40, E88 |
| `JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH`, độ dài loại hồ sơ | `dto/journal-entry-input.dto.ts`, `dto/journal-amend-input.dto.ts`, `journal-amend-api.ts` | FIN-13 lưu nháp, sửa bút toán đã ghi sổ | H40, E05 |
| `EJournalEntryAction.Attach` (thêm Nháp) | `journal-entry-actions.rules.ts`, `entry-attach-action.tsx`, fixture MSW | Trang chi tiết bút toán | H01, R01, R02, R05 |
| `AttachmentPicker`, `useAttachmentUploads` (không sửa, hộp mới không dùng) | `journal-entry-form.tsx`, `reversal-fields-card.tsx`, `use-reversal-draft-form.ts`, `reconciliation/resolve-form.tsx` | FIN-13 | H40, E88 |
| `FILE_UPLOAD_PATHS` | Mọi route nhận tệp qua máy chủ frontend | FIN-01, FIN-02, FIN-13 | R70, E88 |
| Lưu nháp, sửa bút toán đã ghi sổ (gọi tính lại hạn) | `journal-draft-writer.service.ts`, `journal-amend.service.ts` | FIN-13 | E42–E45, H40 |
| Lưu loại chứng từ (gọi tính lại hạn) | `voucher-type-writes.service.ts` | FIN-02 US-08 | E46 |
| Xóa đối tác, gộp đối tác (khóa ngoại mới, L-021) | `partners.service.ts`, `partner-merge-suggestions.service.ts` | FIN-03 US-01, US-04 | R71, E33, R37 |
| Trang chi tiết đối tác (thẻ mới) | `partner-detail-page.tsx`, các test `partner-detail-*.test.tsx` | FIN-03 US-01 | H33, E58 |
| `LimitedInput` (thêm dạng nhiều dòng) | Mọi ô có giới hạn của FIN-01, FIN-02 (`fin02-fields.test.tsx`) | FIN-01, FIN-02 | Chạy lại `fin02-fields.test.tsx`; R08 |

## Case liên story đề xuất

Chưa ghi vào `TC-lien-story.md`; session điều phối gom. Theo lời dặn của chủ dự án ngày 31/12/2026, các dòng này đã thành case H42 đến H49, E90 đến E95 ở mục "Liên story" của file TC, kèm bảng case cũ phải chạy lại.

| Đề xuất | Làm ở | Kiểm ở | Nội dung |
| --- | --- | --- | --- |
| X-a | US-06 | US-07 | Tệp vừa gắn hiện trong danh sách đủ cột, đúng hạn lưu trữ; tiêu đề phần đếm đúng số tệp |
| X-b | US-06 | US-07, US-08 | Tệp dùng lại cho hai bản ghi hiện "Đang gắn với 2 bản ghi"; gỡ ở một bản ghi thì bản ghi kia còn tệp, hạn không ngắn lại |
| X-c | US-06 | US-09 | Tệp gắn bút toán hiện ở Kho tệp với pháp nhân của bút toán; tệp gắn đối tác hiện là Dùng chung, hạn "Vĩnh viễn" |
| X-d | US-06 | US-02, US-04, US-05 | Hai dòng Thêm hiện ở màn Nhật ký với tên "Tệp đính kèm", "Liên kết tệp"; Lịch sử thay đổi của bút toán có mốc "Gắn tệp", "Sửa tệp" |
| X-e | US-06 | US-14 | Gắn tệp vào chứng từ đã ghi sổ có dòng ở mục Sổ của báo cáo ngoại lệ tháng đó |
| X-f | FIN-02 US-05 | US-06, US-09 | Khóa kỳ xong, trang bút toán trong kỳ mất nút "Thêm tệp" và "Sửa"; tệp của kỳ được tự đưa vào lưu trữ |
| X-g | FIN-03 US-04 | US-06, US-07 | Gộp đối tác xong, trang đối tác bị gộp còn xem được tệp, không còn nút "Thêm tệp", "Sửa" |
| X-h | FIN-02 US-08 | US-06, US-10 | Đổi số năm lưu của loại chứng từ làm hạn dài thêm; tệp chưa tới hạn mới không hủy được |

## Yêu cầu chung của phân hệ

Theo `00-tong-quan.md@9fdb4da`, mục Yêu cầu chung.

| Dòng | Áp dụng cho story | Đã có nhờ | Làm riêng ở việc |
| --- | --- | --- | --- |
| 1 Giờ Việt Nam | Có: ngày tải trong câu báo trùng, hạn lưu trữ | Hàm định dạng ngày giờ dùng chung của `src/lib`; hạn là kiểu ngày, lấy từ ngày kết thúc năm tài chính | Không |
| 2 Quy ước giao diện chung | Có | `Dialog`, `Toast` của mindra-ui; câu báo góc màn hình 5 giây | Việc 9 |
| 3 Trình duyệt | Chỉ cam kết Chrome | — | Không |
| 4 Tệp tối đa 20 MB | Có | `UPLOAD_FILE_MAX_BYTES`, `UploadTooLargeInterceptor`, `isFileTooLarge` của `features/stored-file` | Không |
| 5 Việc chạy theo lịch | Không áp dụng: story không thêm việc theo lịch; việc 02:00 chỉ kiểm hồi quy | — | — |
| 6 Nhật ký cùng giao dịch | Có (vế đầu). Vế màn Nhật ký: không áp dụng, US-02 | `JournalDraftSaveService.inTransaction`, `AuditLogService.record(tx, …)` | Việc 5: dòng Thêm trên Tệp đính kèm |
| 7 Đang tải, mất kết nối, thanh tiến độ | Có | `UploadConnectionLostError`, `UploadReload` của `features/stored-file`; `useKeptRead`, `ReloadFailureNotice` cho phần tệp của đối tác | Việc 9: thanh tiến độ từng tệp |
| 8 Nút của biểu mẫu và hộp thoại, MSG-CHUNG-37, hộp báo trùng | Có | `useFormLeave`, `LeaveGuard`, `useOpenDialog`, `SessionGate`; hộp tự đọc trước khi mở dùng `ReadGateDialog`; không có danh sách chọn đọc từ máy chủ nên không cần `ChoiceReadNotice` | Việc 9: hộp chọn phương án ba nút, Esc như "Bỏ qua tệp này" |
| 9 Hai người cùng làm, kỳ vừa khóa, đối tác vừa gộp | Có | Phiên bản của bút toán và của liên kết với `updateMany` có điều kiện; `lockPeriods` giữ kỳ; `refreshAfterWrite` | Việc 7: khóa dòng đối tác; việc 6, 7: câu E9, E10 |
| 10 "Đang xử lý…" | Có: nút "Tải lên" | — | Việc 9 |
| 11 Ô chữ nhiều dòng 1.000 và 500 | Có: Ghi chú 1.000, Lý do 500 | `LimitedInput`, `usePasteCut`, câu `common:input.cut` | Việc 9: dạng nhiều dòng; việc 5: mã lỗi riêng |

## Câu hỏi cho BA

Đã gửi bảng về session điều phối, chưa có số issue: Q1 phạm vi so tệp trùng; Q2 hạn của tệp gắn nháp chưa có loại chứng từ; Q3 ô quyền với bút toán đã ghi sổ; Q4 số M của câu kết quả; Q5 mất kết nối giữa lượt; Q6 tệp 0 byte; Q7 thứ tự giữa tệp quá 20 MB và hộp báo trùng. Không câu nào chặn `/work`; phần phụ thuộc làm theo cách giữ an toàn ghi ở bảng coverage của file TC.

## Ước lượng

5 session `/work`: (1) việc 1 đến 4; (2) việc 5, 6 và e2e của bút toán; (3) việc 7, 8 và e2e của đối tác; (4) việc 9; (5) việc 10 đến 12 và hồi quy. Nên làm trước US-07 đến US-10.
