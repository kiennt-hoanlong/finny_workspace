# Plan: so phiên bản khi sửa tài khoản (việc để lại của US-01)

Đọc trên nhánh `fix/fin-02-hai-nguoi-sua-tai-khoan` ngày 2026-12-28 (đã có US-15, US-16). Một PR, backend và frontend cùng lúc. Không migration, không đổi schema: `accounts.updatedAt` (`@updatedAt`) đã có và GET đã trả.

Chưa chạy `harness intake`: session này chỉ được ghi trong worktree, harness nằm ở `finny_workspace`. Không tạo task Tasky (chủ dự án quyết gói FIN-02 không tạo task).

## Nguyên nhân: hoãn có chủ ý, không phải sai sót khi code

| Mốc | Căn cứ |
| --- | --- |
| 17/12/2026 | BA trả lời issue #7 câu 6; user chốt để lại câu thứ hai (người khác vừa sửa tài khoản): US-01 mục Open questions câu 10, TC-01 bảng coverage dòng "Ngoài phạm vi ... Việc để lại (user chốt 17/12/2026)", `index.md` mục "Chưa làm theo chốt của user" |
| 28/12/2026 | Chủ dự án quyết "Làm luôn"; câu báo theo bản BA 22596f2 (MSG-CHUNG-02, 03, 10) |

Việc để lại có story gốc ghi rõ và có nơi nhận, nên không thêm bài học vào `lessons.md`.

## Thiết kế chốt

1. **Phiên bản là `updatedAt`.** `IUpdateAccountInput.expectedUpdatedAt: string` bắt buộc (`@IsInstant()` có sẵn: `@IsDateString()` còn nhận dạng tuần như "2026-W52-1", đọc ra ngày không hợp lệ), không có giai đoạn tùy chọn, như các danh mục khác. Mã lỗi 409 mới: `ACCOUNT_CHANGED` (`mentions`: số hiệu, họ tên, vai trò, giờ), `ACCOUNT_CHANGED_BY_YOU` (số hiệu, giờ), `ACCOUNT_REMOVED` (số hiệu, họ tên, vai trò, giờ).
2. **Service mới `AccountVersionsService`** (`account-versions.service.ts`), dùng `StaleRecordService` đã mở rộng ở US-16, không sửa nó. `findRow(db, id, companyId, context)`: đọc theo `visibleAt`; không thấy thì hỏi dòng Xóa trong nhật ký, lần lượt với `companyId` null (dùng chung) rồi pháp nhân đang làm việc (riêng), có thì ném `ACCOUNT_REMOVED` với số hiệu lấy từ `before.code`, không thì 404. Tài khoản riêng của pháp nhân khác không bao giờ được hỏi nên vẫn 404. `assertUnchanged(db, row, expectedUpdatedAt, context)`: so mili giây; khác thì `describeChange` với `objectType` Account, `companyId: row.companyId ?? undefined`, `actions` là Sửa, Thêm, Đổi chính sách. Phần mới không nằm trong `account-writes.service.ts` (đã 693 dòng); file đó chỉ đổi chỗ gọi, tăng dưới khoảng 10 dòng. Việc tách lệnh thêm và lệnh sửa vẫn là việc riêng.
3. **Vì sao ba hành động.** Dòng nhật ký của một tài khoản: sửa ô thường, bật chiều theo cha (`cascadeTracking`), ngừng dùng, dùng lại, `seed-update` ghi Sửa; đổi mức và con nâng theo cha (`composeRaisedEntry`) ghi Đổi chính sách; lệnh Thêm ghi Thêm. Thiếu Đổi chính sách thì lần lưu chỉ đổi mức, hoặc con bị nâng, sẽ báo tên người sửa trước đó (H04, H05). Một lần Lưu ghi Sửa rồi Đổi chính sách cùng người, cùng giao dịch: dòng `seq` lớn nhất là đủ. `companyId` của dòng là `account.companyId` (null với dùng chung, pháp nhân với riêng, kể cả con riêng bị nâng theo cha dùng chung).
4. **`updateMany` có đặt `updatedAt`** (Prisma đặt cột `@updatedAt` ở `update`, `updateMany`, `upsert`; US-16 đã dựa vào điều này ở lựa chọn chính sách và có case PASS). H05, H06, H07 khẳng định lại cho `raiseChildren`, `cascadeTracking`, `moveStatus`. SQL thô (migration nạp sẵn) không đặt; chỉ chạy lúc deploy.
5. **Lưu không đổi gì thì không ghi.** Hiện `saveChanges` luôn chạy `tx.account.update`, nên bấm Lưu không đổi gì vẫn làm `updatedAt` mới mà không có dòng nhật ký: người mở hộp sau đó bị từ chối với tên của người lưu trước nữa. Sửa: tính `composeUpdateEntries` trước, rỗng thì trả về, không `update` (bật chiều theo cha chỉ xảy ra khi tài khoản có đổi nên không sót).
6. **Thứ tự của lệnh sửa:** guard (quyền Sửa, pháp nhân hoạt động) → 400 của DTO → 3a thiếu quy chế (chỉ xét dạng lệnh) → đọc tài khoản (404 hoặc MSG-10) → **phiên bản** → 3b → 3c → mật khẩu → giao dịch serializable: đọc lại, **so lại phiên bản**, rồi như cũ. Phiên bản xét trước 3b, 3c vì hai phép đó tính trên dữ liệu người dùng chưa thấy (E08); lời từ chối vì phiên bản không ghi dòng Bị từ chối của 3c. `checkLevelChange`, đổi tên thành `checkBeforePassword`, nay luôn đọc tài khoản (trước chỉ đọc khi lệnh có đổi mức), nên lệnh bỏ Khóa ghi sổ cũng được xét phiên bản trước mật khẩu. Hai lệnh song song: cả hai qua lần kiểm trước, giao dịch serializable cho một lệnh ghi, lệnh kia chạy lại và bị từ chối ở lần so trong giao dịch.
7. **Hộp Nâng tài khoản con:** `control-raise` không nhận phiên bản; lệnh PATCH sau đó gửi phiên bản lúc mở hộp Sửa, nên tài khoản bị đổi ở bất kỳ lúc nào từ lúc mở (trước hay sau khi xem danh sách con) đều bị từ chối. `control-raise` chỉ thêm MSG-10 qua `findRow`.
8. **Ngừng dùng, Dùng lại, Xóa:** không gửi phiên bản, theo mẫu hạng mục chi phí và nghiệp vụ mẫu (danh mục có trạng thái). Ba lệnh thay `findVisible` (đã xóa) bằng `AccountVersionsService.findRow` để có MSG-10. Xem câu 3 của story.
9. **Vai trò trong câu:** `StaleRecordService` đọc vai trò của người đổi ở pháp nhân người xem đang làm việc và chỉ nêu khi có đúng một. Giữ nguyên; xem câu 2 của story.
10. **Frontend:** `AccountRowActions` lưu bản tài khoản lúc bấm Sửa và truyền bản đó vào `EditAccountDialog`, nên cả hộp (ô nhập, phép kiểm 3a, phép so mức, lệnh gửi) dùng một bản; `useAccountEditSave` không giữ bản riêng. Khi hộp Sửa hoặc hộp Thêm tài khoản con còn mở, `useSelectedAccount` giữ tài khoản đó (`hold`), nên danh sách tải lại không còn dòng thì hộp và phần đã gõ vẫn còn, Lưu ở hộp Sửa nhận MSG-CHUNG-10 hoặc 02; đóng hộp thì khung chi tiết theo danh sách mới. `account-screen.tsx` chỉ thêm việc truyền `hold` xuống khung chi tiết. Lần lưu có mật khẩu chỉ báo xong sau khi danh sách đã tải lại, như lần lưu không mật khẩu, để lần Sửa kế tiếp có phiên bản mới. `composeUpdateInput` thêm `expectedUpdatedAt: account.updatedAt`. Không sửa `AddAccountForm`, `EditAccountForm`, `AddAccountDialog`, `EditAccountDialog`. `getAccountErrorText` thêm ba mã, viết như `misa-account-error-text.ts` (vai trò dịch bằng `common:companyRole.*`, biến thể `_NO_ROLE`, giờ bằng `formatVnMomentText`, thiếu họ tên thì `common:error.changedSinceRead`). Lời từ chối không phải mã mật khẩu đã làm hộp mật khẩu đóng và hiện ở hộp Sửa (`onRefusal` sẵn có). Hộp xác nhận Ngừng dùng, Dùng lại, Xóa dùng chung hàm câu báo nên có MSG-10.

## Việc

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểu, ba mã lỗi; build lại `@finny/shared` | — | `packages/shared/src/account.ts`, `api-error.ts` |
| 2 | `AccountVersionsService` (`findRow`, `assertUnchanged`), hàm lỗi, khai báo trong module | H01, H03, H08, H11, E04, E05, E11, R04, R05, R06 | `accounts/account-versions.service.ts` (+spec), `account-errors.ts`, `accounts.module.ts` |
| 3 | DTO nhận `expectedUpdatedAt`; `@ApiErrors` giữ 409 | R01, R02 | `accounts/dto/update-account.dto.ts` (+spec DTO) |
| 4 | Lệnh sửa: kiểm trước mật khẩu, so lại trong giao dịch, bỏ ghi khi không đổi gì | H01, H02, H04, H09, H10, E01, E02, E03, E08, E09, E10, E12, E14, R03 | `accounts/account-writes.service.ts` (+spec), `finny_be/test/accounts-versions.e2e-spec.ts` (mới) |
| 5 | Con nâng theo cha, bật chiều theo cha, ngừng dùng và dùng lại, `seed-update`: chỉ thêm test, sửa nếu đỏ | H05, H06, H07, E06, E07, E13 | `accounts-versions.e2e-spec.ts`; E06 ở `seed-update-accounts.e2e-spec.ts` |
| 6 | MSG-10 ở Ngừng dùng, Dùng lại, Xóa và `control-raise` | H12 | `accounts/account-status.service.ts`, `account-writes.service.ts` (`readRaise`) |
| 7 | Frontend: câu báo ba mã, khóa locale vi và en | H13, H14, H16, E06 | `features/account/account-error-text.ts` (+test), `i18n/locales/{vi,en}/account.json` |
| 8 | Frontend: giữ bản lúc mở, gửi phiên bản | H15, H17, H18, E15 đến E20 | `features/account/hooks.ts`, `components/account-screen.tsx`, `account-detail-panel.tsx`, `account-row-actions.tsx`, `use-account-edit-save.ts`, `account-view.ts` (+test), `pages/accounts-page.test.tsx` hoặc file test mới `accounts-versions.test.tsx` |
| 9 | Thêm phiên bản vào mọi lệnh PATCH /accounts của test cũ và dữ liệu mẫu MSW | R07 | `accounts.e2e-spec.ts`, `account-regulations.e2e-spec.ts` (sáu file còn lại ở R07 và ba file test trang không gọi thẳng PATCH /accounts nên không phải sửa, chỉ chạy lại) |
| 10 | Trình duyệt hai phiên | H19 đến H23 | — |
| 11 | Xóa dòng "Hai người cùng sửa một tài khoản" và mục "Chưa làm theo chốt của user" (hết dòng) ở `index.md`; cập nhật dòng "Ngoài phạm vi" của TC-01 | — | `docs/features/fin-02/index.md`, TC-01 |

Sửa lệnh ghi có quy tắc đồng thời nên chạy e2e backend (`docker-compose.test.yml`); đủ lint, prettier, type-check, test của hai app và `pnpm i18n:check`.

## Hợp đồng API và bản frontend cũ còn mở

Như US-16: trường bắt buộc. Thẻ cũ còn mở lúc deploy gửi PATCH thiếu trường, nhận 400 và câu lỗi chung, không lưu gì; tải lại là có bản mới. Rollback phải lùi cả hai app (backend cũ từ chối trường lạ).

## Điểm cần người quyết (chi tiết ở story)

- Câu 1: chữ của MSG-CHUNG-10 lấy theo mẫu trong repo.
- Câu 2: tài khoản dùng chung, người đổi không giữ vai trò ở pháp nhân người xem thì câu không có vai trò.
- Câu 3: Ngừng dùng, Dùng lại, Xóa không so phiên bản.
- Câu 4: con đổi theo cha nêu người đổi cha; `seed-update` hiện câu chung.
- Câu 5: người dùng gõ mật khẩu rồi mới thấy câu báo (máy chủ không đếm).

## Lỗi khác thấy được (không sửa ở đây)

- Đã sửa sau review vòng 2: danh sách tải lại mà không còn tài khoản đang sửa (bị xóa, bị bộ lọc loại ra) thì `useSelectedAccount` không thấy dòng, khung chi tiết bị gỡ cùng hộp Sửa và phần đã gõ, không có câu báo. Xem điểm 10.
- Đã sửa sau khi chạy E16 trên Chrome với máy chủ thật: tài khoản đã bị xóa thì `GET /accounts/:id/history` trả 404 lúc đọc lại, `AccountHistory` ném lỗi khi dựng nên cả trang thành trang lỗi, mất hộp Sửa. Nay đã có dữ liệu thì giữ dữ liệu cũ khi đọc lại lỗi; 404 mà chưa có dữ liệu thì không hiện gì; lỗi khác ở lần đọc đầu vẫn ra trang lỗi. Các lời đọc khác trong khung chi tiết và hộp Sửa không làm sập trang: tài khoản cấp trên (`AccountParentFailure` hiện Callout, có dữ liệu thì giữ), quy chế làm căn cứ (lỗi thì danh sách chọn trống), `control-raise` (lỗi hiện ở hộp), `useTreeFolds` không đọc máy chủ.
- Còn lại: danh sách tải lại **thất bại** (`query.isError`) thì cả màn hình thay bằng trang lỗi, hộp đang mở cũng mất. US-19 (nhánh `feature/FIN-02-C4-C6/khong-mat-du-lieu-dang-nhap`) sửa lỗi này.
- Đã làm trong story này (session điều phối giao ngày 28/12/2026): tài khoản cấp trên bị xóa khi đang mở hộp Thêm tài khoản con thì Lưu hiện MSG-CHUNG-10 nêu tài khoản cấp trên. `AccountWritesService.findParent` dùng `AccountVersionsService.refuseMissing`, cùng chỗ `findRow` dùng; frontend không đổi vì hộp đã dùng `getAccountErrorText` (H24, H25, E21, R08).
- Đã sửa sau review vòng 1: `isUnlockingAccount` trong `EditAccountForm` từng chạy trên bản đang sống còn form theo bản lúc mở. Người khác bật Khóa ghi sổ khi hộp đang mở thì bấm Lưu không gửi lệnh nào và không hiện câu báo; máy chủ không nhận được lệnh nên không báo được gì.
- Lệnh sửa của hạng mục chi phí (`expense-item-writes.service.ts`) cũng luôn `update` kể cả khi không đổi gì, nhưng lần nào cũng ghi một dòng nhật ký Sửa, nên câu báo không nêu sai người (đọc code, chưa chạy thử).
- Bản chép `docs/product/release-0/fin-02/overview.md` mục 2.3 dòng 6 còn câu cũ, chưa có MSG-CHUNG-02, 03, 10.
- Giờ trong câu báo là giờ của dòng nhật ký, phiên bản là `updatedAt` do Prisma đặt: hai giá trị lệch nhau vài mili giây, không ảnh hưởng câu (hiển thị tới phút).

## Rủi ro

- `account-history.tsx`: US-19 cũng sửa file này bằng `useKeptRead` và `ReadFailure`. Khi rebase thì lấy bản US-19, giữ E16, E18, E19, E20 của story này.
- Lệnh PATCH /accounts của test cũ thiếu phiên bản thì nhận 400; R07 chặn việc sót. Lúc làm chỉ thấy hai file e2e gọi route này (`accounts`, `account-regulations`).
- Case E21 của US-01 (`accounts.e2e-spec.ts`: sửa tên và đổi mức cùng lúc) trước đây đòi lệnh đổi mức luôn thắng. Theo mục 2.3 dòng 6 hai lệnh cùng phiên bản thì lệnh tới trước thắng, nên test đổi thành: đúng một lệnh 200, lệnh kia nhận `ACCOUNT_CHANGED_BY_YOU`, mức cuối là của lệnh thắng.
- Nhánh `feature/FIN-02-C4-C6/khong-mat-du-lieu-dang-nhap` merge sau: PR này không đụng bốn hàm của `account-form-dialog.tsx`; nếu nhánh đó đổi chữ ký `useAccountEditSave` thì giải quyết khi rebase.
- `findRow` hỏi nhật ký hai lần khi tài khoản không còn; chỉ chạy ở nhánh 404.
