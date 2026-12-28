# Plan: quyền đổi mức kiểm soát lập tay của tài khoản dùng chung (lỗi C8)

Đọc trên nhánh `feature/FIN-02-C8/quyen-muc-kiem-soat-tai-khoan-dung-chung`, 2026-12-28. Không migration, không đổi schema, không màn hình mới.

## Nguyên nhân: sai sót khi code

QT-63 f ("Riêng mức kiểm soát lập tay của tài khoản dùng chung cần quyền Đổi chính sách tại Hoàn Long") đã có trong bản chép đặc tả từ 15/12/2026 (commit 6cfb79df). Code của US-01 viết ngày 17/12/2026 (bc540b1e): `readPolicyRight` chỉ đọc ô quyền ở pháp nhân đang làm việc cho mọi tài khoản. TC của US-01 (R16, R30) chỉ thử người đứng ở Hoàn Long nên không lộ. Hai test e2e đỏ đã tái hiện (thêm trả 201, sửa trả 200).

Bài học đề nghị thêm vào `lessons.md` khi `/work` (mã kế tiếp, hiện là L-011):

> **Quyền "tại công ty X" phải xét đúng công ty đặc tả nêu, không mặc định công ty đang làm việc.**
> - Lỗi: QT-63 f đòi quyền Đổi chính sách tại Hoàn Long cho mức kiểm soát của tài khoản dùng chung; code xét ô quyền ở pháp nhân đang làm việc cho mọi tài khoản, test chỉ có người đứng ở Hoàn Long.
> - Quy tắc: quy tắc quyền có nêu tên công ty, hoặc áp cho dữ liệu dùng chung cả nhóm, thì plan lập bảng "phạm vi dữ liệu × quyền xét ở công ty nào" cho từng lệnh ghi và từng lần đọc đi kèm. Trình duyệt khóa ô theo đúng điều kiện đó, lấy từ máy chủ.
> - Kiểm: mỗi dòng của bảng có test e2e với người chỉ giữ quyền ở công ty kia và đang đứng ở công ty kia; test frontend cho ô chỉ xem theo từng phạm vi.

## Bảng quyết định (phương án A)

HL: có ô Đổi chính sách FIN-02 tại Hoàn Long. LV: có ô đó ở pháp nhân đang làm việc. Đứng ở Hoàn Long thì HL và LV là một.

| Tài khoản | HL | LV | Đổi mức | Câu 3c nêu | So với trước |
| --- | --- | --- | --- | --- | --- |
| Dùng chung | có | có | Được | | không đổi |
| Dùng chung | có | không | Được | | **nới** (trước đây từ chối, nêu pháp nhân đang làm việc) |
| Dùng chung | không | có | Từ chối | Hoàn Long | **siết** (lỗi C8, trước đây được) |
| Dùng chung | không | không | Từ chối | Hoàn Long | chỉ đổi tên trong câu (trước đây nêu pháp nhân đang làm việc) |
| Riêng | bất kỳ | có | Được | | không đổi |
| Riêng | bất kỳ | không | Từ chối | Pháp nhân đang làm việc | không đổi |

Người được nới: chỉ người có Đổi chính sách tại Hoàn Long mà không có ở pháp nhân đang làm việc (ví dụ Kế toán trưởng Hoàn Long giữ vai trò Kế toán ở Mindra), chỉ với tài khoản dùng chung. Họ vẫn phải có Tạo hoặc Sửa ở pháp nhân đang làm việc, pháp nhân đó phải đang hoạt động, và người giữ vai trò Quản trị vẫn bị chặn: guard của route giữ ba kiểm này. Giữ nguyên mức thì không xét quyền, như trước.

`control-raise`: guard đổi từ Đổi chính sách sang Sửa ở pháp nhân đang làm việc, service tự xét Đổi chính sách theo phạm vi của tài khoản. Hệ quả: người có Đổi chính sách mà không có Sửa không còn xem trước được (họ vốn không lưu được); người thiếu Đổi chính sách vẫn nhận 403, mã đổi từ `PERMISSION_DENIED` sang `ACCOUNT_POLICY_CHANGE_DENIED`; người thiếu Đổi chính sách mà có Sửa, hỏi một tài khoản không có hoặc của pháp nhân khác, nhận 404 thay vì 403, như lệnh sửa. Người giữ vai trò Quản trị ở bất kỳ pháp nhân nào, kể cả khi còn là Kế toán trưởng ở Hoàn Long, vẫn bị guard chặn ở cả ba route và có một dòng Bị từ chối mỗi lần (R20).

## Việc theo thứ tự làm (test viết trước)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Bỏ hàm thuần `decidePolicyRight` của bản đầu: mỗi phạm vi chỉ còn xét một nơi nên không còn gì để quyết định | — | — |
| 2 | `readPolicyRights` đọc quyền, tên pháp nhân và tên vai trò ở Hoàn Long (`shared`) và ở pháp nhân đang làm việc (`own`); `composeNewAccount`, `checkLevelChange`, lệnh sửa và lần xem trước chọn theo phạm vi của tài khoản. Lời từ chối 3c ghi nhật ký Bị từ chối bằng `AuditLogService.recordRejection` ở `loggingPolicyRefusal`, bọc ngoài cả lệnh nên nằm ngoài giao dịch (cách của `company-edits.service.ts`). Đổi tên hai test đỏ R73, R74 thành US-15 R01, R02; thêm test cho các dòng còn lại, không gửi thông báo, nhật ký, mật khẩu | H01, H03, H04, H05, H09, H10, R01, R02, R04 đến R08, R10 đến R18 | `account-writes.service.ts`, `account-writes.service.spec.ts`, `finny_be/test/accounts.e2e-spec.ts` |
| 3 | `previewRaise` đọc phạm vi của tài khoản, xét cùng hàm và ghi Bị từ chối như trên; guard của route đổi sang Sửa | H11, R09, R17, R19, R20 | `account-writes.service.ts`, `accounts.controller.ts`, `accounts.e2e-spec.ts` |
| 4 | Phiên có thêm `rootPermissions`: `ISessionState`, `sessionAccess` (lọc như `permissions` với người giữ vai trò Quản trị), DTO Swagger | E03 | `packages/shared/src/auth.ts`, `finny_be/src/modules/auth/auth.service.ts`, `dto/auth-response.dto.ts`, `finny_be/test/auth.e2e-spec.ts` |
| 5 | Frontend đọc trường mới: schema zod mặc định mảng rỗng, `useRootPermission` cạnh `usePermission`, dữ liệu mẫu của test và của máy chủ frontend | E04 | `finny_fe/src/features/auth/schemas.ts`, `features/access/hooks.ts`, `test-utils/msw/fixtures.ts`, `finny_fe/server/app.test.ts` |
| 6 | Hộp Thêm và Sửa: `canChangePolicy` tính theo phạm vi đang chọn (hook riêng của feature để `account-form-dialog.tsx` không quá 200 dòng); đổi phạm vi thì đặt lại mức về mức cấp trên trong `onChange` của ô Phạm vi | H02, H06, H07, H08, E01, E02, E05, E06, E07 | `features/account/use-account-policy-right.ts` mới, `components/account-form-dialog.tsx`, `account-form-fields.tsx`, `pages/accounts-page.test.tsx` |
| 7 | Thêm bài học vào `lessons.md` của `finny-claude-kit`; cập nhật dòng 3c ở TC của US-01 nếu câu chữ lệch | — | ngoài repo code |

Chạy e2e backend vì sửa `auth` (`docker-compose.test.yml`), và đủ lint, type-check, test của hai app; build lại `@finny/shared` sau việc 4.

## Quyết định kỹ thuật

- **Đưa quyền tại Hoàn Long ra trình duyệt bằng một trường của phiên** (`rootPermissions`, cùng dạng với `permissions`), không thêm route và không thêm trường vào từng tài khoản. Lý do: phiên là nơi duy nhất trình duyệt đọc ô quyền (`usePermission`), nên trường mới được đọc lại đúng lúc với `permissions` (đăng nhập, chuyển pháp nhân, tải lại trang) mà không cần query, key hay lệnh làm mới riêng; `findHeldAtRoot` đã có sẵn. Route riêng cần thêm api, schema, query, hook, DTO và phải tự làm mới khi chuyển pháp nhân. Trường trên `IAccountView` không dùng được cho hộp Thêm, nơi phạm vi do người dùng chọn. Trường chung (không phải cờ riêng của tài khoản) để phần sửa hai lỗi hoãn ở bỏ Khóa ghi sổ (N3, N4, mô tả ở mục Thấy thêm) dùng lại sau.
- **Máy chủ cũ không gửi trường thì coi như không có quyền tại Hoàn Long**: ô chỉ xem, máy chủ vẫn là nơi chặn thật.
- **Phiên không có pháp nhân đang làm việc thì `rootPermissions` rỗng**, như `permissions`: người đã nghỉ việc có thể còn vai trò trên giấy ở Hoàn Long (L-007).
- **Tên vai trò trong thông báo kiểm soát** lấy ở nơi đã cho quyền: Hoàn Long với tài khoản dùng chung, pháp nhân đang làm việc với tài khoản riêng.
- **Dòng Bị từ chối** có cùng nội dung với dòng guard ghi (đường dẫn, ô Đổi chính sách FIN-02, thiếu quyền, pháp nhân đang làm việc), nên lần xem trước bị từ chối để lại dòng như trước khi đổi guard.
- **Quyền vẫn đọc một lần trước giao dịch**, mức và phạm vi của tài khoản đọc lại trong giao dịch, như hiện nay; phạm vi của tài khoản không đổi được sau khi tạo ở Release 0.
- **Đặt lại mức khi đổi phạm vi làm trong hàm xử lý sự kiện**, không dùng `useEffect`. Đặt lại ở cả hai chiều để giá trị không phụ thuộc thứ tự bấm (E02).

## Quyết định đã nhận (28/12/2026, qua session điều phối)

- Phương án A: tài khoản dùng chung chỉ xét ở Hoàn Long, đúng chữ QT-63 f. Session điều phối báo chủ dự án đã chốt. Bản đầu của plan (chỉ siết, đòi cả hai nơi) bỏ.
- Ghi nhật ký Bị từ chối cho 3c, cả tài khoản dùng chung và riêng, căn cứ `sequences.md` dòng 18. Session điều phối duyệt.

## Thấy thêm, không làm ở đây

- N3: bỏ Khóa ghi sổ với quy chế không hợp lệ chỉ hiện lỗi chung thay vì câu của ô Quy chế; ô này chỉ liệt kê quy chế của pháp nhân đang làm việc nên đứng ở Mindra không bỏ khóa được tài khoản dùng chung (cần quy chế của Hoàn Long).
- N4: bỏ khóa tài khoản dùng chung mà thiếu quyền Sửa ở Hoàn Long thì hiện sai câu và không ghi nhật ký Bị từ chối (`decideLock` trong `account-writes.service.ts`).
- Nơi nhận: bản rà soát FIN-02 28/12/2026, mục ngoài Release 0, N3 và N4, do session điều phối giữ (chủ dự án quyết các gói FIN-02 không tạo task Tasky).
- Thêm tài khoản con với mức chặt hơn cấp trên không gửi thông báo kiểm soát và không hỏi mật khẩu (US-01 E20, issue #89 đã chốt phần mật khẩu); QT-81 f ghi "mỗi lần đổi". Phần thông báo: session điều phối giữ trong danh sách điểm hỏi BA (28/12/2026).
- `account-writes.service.ts` dài gần 700 dòng (trước đó 609), quá mốc khoảng 300 dòng của conventions; nên tách lệnh thêm và lệnh sửa ở một việc riêng.
