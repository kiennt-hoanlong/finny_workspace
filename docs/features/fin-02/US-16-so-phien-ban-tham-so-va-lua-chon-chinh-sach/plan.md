# Plan: so phiên bản khi sửa tham số, lựa chọn của Tổng giám đốc, lựa chọn chính sách (lỗi C7)

Trạng thái: đã làm xong, review PASS vòng 1 (2026-12-28). Đọc trên `origin/develop` ngày 2026-12-28, nhánh `feature/FIN-02-C7/so-phien-ban-tham-so`. Một PR, backend và frontend cùng lúc. Không migration, không đổi schema. B1 (lựa chọn chính sách) và B2 (lựa chọn của Tổng giám đốc) đã được session điều phối xác nhận làm chung PR này.

Chưa chạy `harness intake` và chưa tạo task Tasky: session này chỉ được ghi trong worktree, harness nằm ở `finny_workspace`. Không tạo task Tasky (chủ dự án quyết ngày 28/12/2026).

## Nguyên nhân: sai sót khi code (phần câu báo là tài liệu thay đổi)

| Mốc | Căn cứ |
| --- | --- |
| 2026-12-09, `f9768d61` | Bản chép `docs/product/release-0/fin-02/overview.md` mục 2.3 dòng 6 đã ghi: "bản ghi đã bị người khác đổi kể từ lúc mình mở thì hệ thống không lưu gì", kèm câu chung "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang". Câu này không đổi ở `6cfb79df` (15/12) và tới nay (`git log -S` chỉ ra một commit) |
| 2026-12-21, `a8d9abfd` | US-04 thêm `control-settings` và `PolicyWritesService.update`, ghi không điều kiện. Story và TC của US-04 không có dòng nào cho mục 2.3 dòng 6, cũng không ghi ở `out_of_scope` (chỉ có case hai người cùng thêm, cùng áp dụng, cùng gửi đề nghị) |
| 2026-12-22, 23 | US-06, US-09, US-10, US-11 làm so phiên bản cho hạng mục, nghiệp vụ mẫu, dòng gắn, dòng nối, dòng tra |
| Bản BA mới nhất | Thêm danh sách bản ghi (có "lựa chọn chính sách, tham số") và thay câu chung bằng MSG-CHUNG-02, 03, 10 |

Kết luận: quy tắc "không lưu gì" có trong đặc tả 12 ngày trước khi code, nên việc ghi đè là **sai sót khi code**; phải thêm bài học (đề xuất ở cuối). Riêng chữ của câu báo và danh sách bản ghi là **tài liệu thay đổi**.

## Thiết kế chốt

1. **Phiên bản là `updatedAt` có sẵn.** `IControlSetting.updatedAt: string | null` (null khi pháp nhân chưa có dòng); `IAccountingPolicyChoice.updatedAt: string | null` (null khi năm chưa áp dụng). Lệnh ghi thêm trường bắt buộc `expectedUpdatedAt`: `string | null` cho tham số và lựa chọn của Tổng giám đốc, `string` cho lựa chọn chính sách.
2. **Tham số và lựa chọn của Tổng giám đốc**, trong giao dịch serializable đang có: đọc dòng, so với `expectedUpdatedAt` (null khớp với "chưa có dòng"; null mà đã có dòng là cũ; có giá trị mà chưa có dòng là 400). Ghi bằng lệnh có điều kiện thay cho upsert: có dòng thì `updateMany` kèm `updatedAt`, chưa có thì `create` và unique index `(companyId, key)` quyết định. `create` trùng khóa thì chạy lại giao dịch đúng một lần; lần hai thấy dòng và từ chối. `save()` dạng upsert giữ nguyên cho lúc Tổng giám đốc xác nhận. So phiên bản và ghi có điều kiện nằm ở service riêng `ControlSettingVersionsService` (tách theo dấu hiệu "service vượt khoảng 300 dòng" của conventions).
3. **Thứ tự xét của tham số:** giá trị và lý do, đề nghị đang chờ, rồi mới tới phiên bản. Phiên bản chỉ được so khi không có đề nghị chờ, nên `APPROVAL_ALREADY_PENDING` và MSG-CHUNG-09 giữ nguyên. Luồng gửi duyệt so phiên bản trước khi gọi `approvals.submit`. Lúc xác nhận không so lại: tham số bị khóa suốt thời gian chờ.
4. **Câu báo nêu ai sau khi Tổng giám đốc xác nhận:** người xác nhận, vì dòng nhật ký Đổi chính sách và `updatedById` là của họ. Không đọc thêm bảng đề nghị. Xem Open questions 1 của story.
5. **Lựa chọn chính sách:** `updateMany` thêm điều kiện `updatedAt`, đếm 0 thì từ chối. Xét sau năm chưa áp dụng và sau khóa 5b. `updatedAt` không thêm vào `IStoredChoice` để nó không lọt vào `before` của nhật ký; lúc GET thì đọc cùng một dòng với giá trị (`findSavedChoices`), không đọc bằng câu truy vấn thứ hai, vì giá trị cũ đi với phiên bản mới sẽ cho ghi đè. Phần chung là `IPolicyChoiceInput`; `IUpdatePolicyChoiceInput` thêm `expectedUpdatedAt`, `IApplyPolicyChoiceInput` thêm `key`, nên Áp dụng cho năm không phải gửi phiên bản.
6. **`StaleRecordService` mở rộng bằng ba trường tùy chọn của `ISharedRecord`:** `companyId` (mặc định null), `actions` (mặc định Update, Create), `match` (điều kiện thêm trên dòng nhật ký). Hai nơi đang dùng không sửa. Tham số: `ChangePolicy`, `companyId`, `objectId` là `<companyId>:<key>`. Lựa chọn chính sách ghi nhật ký theo năm nên `match` lấy dòng có `after.key` bằng khóa, hoặc dòng Áp dụng cho năm (`before` trống). `AuditLogService.findLastChange` nhận thêm `match`.
7. **Mã lỗi (409):** `ControlSettingChanged`, `ControlSettingChangedByYou` (dùng chung cho tham số và lựa chọn của Tổng giám đốc; `mentions`: khóa, họ tên, vai trò, giờ hoặc khóa, giờ) và `PolicyChoiceChanged`, `PolicyChoiceChangedByYou` (khóa, năm, rồi như trên).
8. **Frontend:** `findPolicyErrorText` thêm bốn mã, viết như `misa-account-error-text.ts` (vai trò dịch bằng `common:companyRole.*`, biến thể `_NO_ROLE`, giờ bằng `formatVnMomentText`, thiếu tên thì câu `common:error.changedSinceRead`). Chữ loại bản ghi chọn theo `isCeoOption` của khóa. Tên tham số dùng tên ngắn (`setting.short.*`: "Hạn khóa kỳ"), như toast, hộp gửi và MSG-CHUNG-09 của chính màn này và như mẫu ở TC H19; cột đầu của bảng ghi "Hạn khóa kỳ, ngày của tháng sau", ghép vào câu báo thì khó đọc. Chỗ này lệch với Best guess 2 của story ("lấy như cột đầu của bảng"). Hộp còn mở sau khi bị từ chối, không tự tải lại.
9. **Phiên bản lúc mở hộp** (đã kiểm): `ControlSettingsSection` giữ cả object `setting` trong `useState` lúc bấm Sửa, nên danh sách tải lại không thay prop; hai hộp chỉ cần gửi `setting.updatedAt`. `usePolicyYearEditor` thì chỉ giữ khóa và lấy `editing` từ dữ liệu đang sống, nên phải giữ thêm `updatedAt` lúc gọi `edit()` và gửi giá trị đó.
10. **Năm được người khác áp dụng khi hộp đang mở** (thấy khi làm, TC E15): hộp mở lúc năm chưa áp dụng nên không có phiên bản để gửi. Trước đây bấm Lưu ghi thẳng đè lên giá trị vừa áp dụng. Giờ frontend không gửi, hiện câu sẵn có của `POLICY_YEAR_ALREADY_APPLIED` ("Năm này đã áp dụng lựa chọn chính sách. Hãy tải lại trang để xem bản mới nhất").

## Việc

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu và mã lỗi dùng chung, build lại `@finny/shared` | — | `packages/shared/src/control-setting.ts`, `accounting-policy.ts`, `api-error.ts` |
| 2 | `StaleRecordService` và `findLastChange` nhận `companyId`, `actions`, `match` | E05, E06, E12 | `finny_be/src/modules/access-control/stale-record.service.ts` (+spec), `audit-log/audit-log.service.ts` |
| 3 | GET trả `updatedAt`; DTO nhận `expectedUpdatedAt` (null được, thiếu thì 400) | H05, R01, R02, R04, R05 | `control-settings/control-setting-values.service.ts`, `control-settings.service.ts`, `dto/control-setting.dto.ts` (+spec DTO) |
| 4 | Tham số lưu ngay: so phiên bản, ghi có điều kiện, từ chối 02 và 03 | H01 đến H04, H08, E01, E02, E09, E10, R06, R07 | `control-setting-versions.service.ts` (mới), `control-settings.service.ts` (+spec), `control-settings.controller.ts`, `finny_be/test/control-settings-versions.e2e-spec.ts` (mới); `control-settings.e2e-spec.ts` chỉ thêm phiên bản vào lệnh gửi |
| 5 | Tham số gửi duyệt, sau khi xác nhận, đề nghị chờ, từ chối, rút | H06, H07, E07, E08 | như việc 4 |
| 6 | Lựa chọn của Tổng giám đốc | H09, H10, E03, E13 | như việc 4 |
| 7 | Lựa chọn chính sách: view có `updatedAt`, `update()` so và ghi có điều kiện | H11 đến H13, E04, E12, E16, R03, R08 | `accounting-policies/policy-reads.service.ts`, `policy-writes.service.ts` (+spec), `dto/`, `finny_be/test/accounting-policies-versions.e2e-spec.ts` (mới), R08 ở `accounting-policies-lock.e2e-spec.ts` |
| 8 | Test e2e hồ sơ của hạng mục (không sửa code) | H14 | `finny_be/test/expense-items.e2e-spec.ts` |
| 9 | Frontend: schema zod, `api.ts`, câu báo, khóa locale vi và en | H15, E05, E06 | `finny_fe/src/features/accounting-policy/schemas.ts`, `api.ts`, `policy-error-text.ts` (+test), `i18n/locales/{vi,en}/accounting-policy.json` |
| 10 | Ba hộp sửa gửi phiên bản lúc mở; hộp gửi duyệt | H16, H17, H18, E15 | `finny_fe/src/pages/accounting-policies-versions.test.tsx` (mới), `components/parameter-dialog.tsx`, `ceo-option-dialog.tsx`, `use-policy-year-editor.ts`, `policy-choice-dialog.tsx`, `policy-tab.tsx` hoặc `policy-year-section.tsx` (+test) |
| 11 | Chạy lại e2e cũ; chạy trình duyệt hai phiên | R09, H19 đến H23, E11, E14 | — |

## Hợp đồng API và bản frontend cũ còn mở

Làm như các danh mục khác khi thêm `expectedUpdatedAt`: trường bắt buộc, không có giai đoạn tùy chọn. Bản frontend cũ còn mở lúc deploy gửi lệnh không có trường này và nhận 400, hiện câu lỗi chung, không lưu gì; tải lại trang là có bản mới. Đây là hướng an toàn: nếu để tùy chọn thì thẻ cũ vẫn ghi đè. Chiều ngược lại (frontend mới gặp backend cũ khi rollback): backend cũ từ chối trường lạ (`forbidNonWhitelisted`) và frontend mới không đọc được câu trả lời thiếu `updatedAt`; rollback phải lùi cả hai app.

## Bài học đề xuất (thêm ở `/work`, repo finny-claude-kit)

L-011 · Mọi lệnh sửa bản ghi phải so phiên bản lúc mở. Lỗi: mục 2.3 dòng 6 áp cho mọi bản ghi, US-04 ghi tham số và lựa chọn chính sách không điều kiện. Vì sao lọt: yêu cầu phi chức năng không thành acceptance criterion, TC chỉ có case cùng thêm. Quy tắc: story có lệnh sửa thì có criterion và case e2e "hai người cùng sửa" cho từng loại bản ghi, kể cả bản ghi chưa có dòng và bản ghi đổi qua đề nghị. Kiểm: reviewer tìm `update`, `updateMany`, `upsert` trong diff, mỗi lệnh phải có điều kiện phiên bản hoặc lý do.

## Lỗi khác thấy được (không sửa trong PR này)

- `ParameterDialog` nhận `requiresCeoConfirmation` từ dữ liệu đang sống. Tổng giám đốc đổi lựa chọn X khi hộp đang mở thì hộp đổi dạng giữa chừng; nếu danh sách chưa kịp tải lại, người dùng bấm Lưu ở dạng "lưu ngay" nhưng máy chủ lại tạo đề nghị bằng lý do của biểu mẫu, không qua hộp gửi và không có tệp.
- Dòng nhật ký lúc Tổng giám đốc xác nhận đề nghị đổi tham số không mang lý do của đề nghị.
- Bản chép `docs/product/release-0/fin-02/overview.md` mục 2.3 dòng 6 còn câu cũ so với bản BA.

## Rủi ro

- Test e2e và test frontend đang gọi ba lệnh ghi này phải thêm phiên bản; R09 chặn việc sót. Ngoài ba file của R09 còn `no-role-session.e2e-spec.ts` và `resigned-approvals.e2e-spec.ts` cũng gửi đề nghị đổi tham số.
- Người giữ nhiều vai trò thì câu báo không có vai trò (quy ước sẵn có của `describeChangeActor`).
