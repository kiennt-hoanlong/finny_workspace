# Plan: Lệnh quản trị mở khóa theo văn bản

Làm sau phần TASK-1360 của US-06 (cột `users.isEmergencyLocked`, mã lỗi `USER_EMERGENCY_LOCKED`), trong cùng nhánh.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Migration chỉ thêm: bảng `admin_command_runs` lưu mỗi lần lệnh làm xong (số văn bản như đã nhập, khóa so trùng có unique index, ngày văn bản, họ tên người ký, họ tên người chạy, việc, tài khoản được giao, các pháp nhân, thời điểm) | E01, E04, R04 | `finny_be/prisma/schema.prisma`, `prisma/migrations/<mới>/migration.sql` |
| 2 | Test e2e viết trước, gọi thẳng service của lệnh như `test/setup.e2e-spec.ts`: mọi case của file TC | mọi case | `finny_be/test/admin-command.e2e-spec.ts` |
| 3 | Hàm thuần có unit test: đọc và kiểm đầu vào (3a, sai dạng), khóa so trùng của số văn bản, so họ tên (3b), quyết định 3d và 3f từ dữ liệu đã đọc, các câu của Bảng 3.4 và câu kết quả bước 6 | R01 đến R03, E04, E06, R14 | `finny_be/src/modules/admin-command/admin-command.input.ts`, `admin-command.rules.ts`, `admin-command.report.ts` và spec |
| 4 | Phần đọc, ghi bảng người dùng của việc mở khóa, đặt trong `modules/users` và export: tìm tài khoản theo email kèm vai trò Quản trị, hồ sơ nghỉ việc; đếm quản trị viên đang hoạt động khác của từng pháp nhân; câu lệnh mở khóa có điều kiện cho lệnh (Đã khóa, kể cả khóa khẩn; xóa dấu khóa khẩn; đặt mật khẩu tạm) | H01, H02, H07, E05, E07, R05 đến R09, R11, R12 | `modules/users/user-credentials.service.ts` (hàm mở khóa thứ hai), `modules/users/user-recovery.service.ts` mới, `users.module.ts` |
| 5 | Service của lệnh: phần chung cho mọi việc (đầu vào, 3a, 3b, ghi số văn bản, một transaction tuần tự hóa, nhật ký, thông báo, gửi thư sau khi lưu) và phần riêng của việc mở khóa đăng ký theo tên việc | H01 đến H07, E01 đến E03, E05, E12, R04, R10, R13 | `modules/admin-command/admin-command.service.ts`, `unlock-job.ts`, `admin-command.module.ts`, `app.module.ts` |
| 6 | Mẫu thông báo kiểm soát của lệnh (Bảng 3.3a) và người nhận là mọi Tổng giám đốc đang hoạt động, trừ người được mở | H03, H05, E09 | `modules/notifications/notification-kinds.ts`, `notification-templates.ts`, `control-recipients.service.ts` |
| 7 | Điểm chạy lệnh theo mẫu `setup.ts`: đọc tham số, dựng ứng dụng không có HTTP, in câu kết quả, đặt mã thoát; script `admin-command` | H01, E08 đến E10, R14 | `finny_be/src/admin-command.ts`, `finny_be/package.json` |
| 8 | Hướng dẫn chạy: mục mới trong `docs/operations.md` (khi nào dùng, tham số, ví dụ, mã thoát, việc cần làm khi email lỗi, giới hạn đã biết); bảng lệnh trong `finny_be/README.md` | — | `docs/operations.md`, `finny_be/README.md` |
| 9 | Chạy lint, prettier, type-check, test, test e2e của backend (có đổi schema và migration) | mọi case | — |

## Quyết định kỹ thuật

- **Story riêng, không gộp vào US-06.** Một story ứng với một task Tasky (TASK-1364); lệnh có tác nhân, điểm vào và nguồn đặc tả riêng (đội phát triển, cửa sổ lệnh, Bảng 3.4 và biểu đồ 20), không thuộc UC 4.4, 4.5. Số US-15: số kế tiếp số lớn nhất của fin-01; US-13 không có trong index nhưng đã từng bị tránh khi đánh lại số US-14, nên không dùng lại.
- **Cách chạy** (đã làm đúng như dưới, hướng dẫn ở `docs/operations.md` mục 14): `docker compose ... exec be node dist/admin-command.js --job unlock --run-by "<họ tên người chạy>" --signed-by "<họ tên người ký>" --document-no "12/2027" --document-date 2027-01-04 --email qc@mindra.vn --company MDR [--company HL] [--admins-unavailable forgot-password|long-absence]`. Việc cần làm là một tham số chứ không phải lệnh con, để thiếu nó thì báo được bằng câu 3a.
- **"Quên mật khẩu, vắng mặt dài" là tham số riêng** (`--admins-unavailable`), không suy từ dữ liệu: QT-48 b nói do người ký đánh giá và lệnh không kiểm số ngày. Không khai nghĩa là văn bản không ghi. Tham số này không cần cho tài khoản bị khóa khẩn (QT-48 d).
- **Số văn bản dùng một lần do unique index quyết định.** Dòng của `admin_command_runs` được thêm trong chính transaction làm việc mở khóa: lệnh dừng hay lỗi thì transaction hoàn lại và số chưa bị dùng (QT-48b c); hai lệnh cùng số chạy cùng lúc thì index từ chối một lệnh, bắt lỗi trùng ở ngoài transaction và hiện câu 3c. Khóa so trùng: bỏ khoảng trắng hai đầu, gộp khoảng trắng liền nhau, không phân biệt chữ hoa thường.
- **Kiểm hết rồi ghi trong một `prisma.serializable`.** 3d và 3f phụ thuộc nhiều dòng (quản trị viên khác của từng pháp nhân, hồ sơ nhân viên), nên đọc và ghi phải cùng một transaction tuần tự hóa; trong callback chỉ dùng `tx`. Băm mật khẩu tạm làm trước, gửi thư làm sau khi lưu.
- **Thứ tự kiểm: 3a (gồm thiếu pháp nhân), email có tài khoản, 3b, 3c, 3f, tài khoản Đã khóa, vai trò Quản trị, 3d.** Email phải tìm ra tài khoản trước vì 3b so với họ tên của tài khoản đó. Hai bước vai trò Quản trị và 3d bỏ qua với tài khoản bị khóa khẩn. Một nhóm sai thì dừng ở nhóm đó. Thiếu nhiều trường thì mỗi trường một câu 3a; nhiều pháp nhân còn quản trị viên đang hoạt động thì mỗi pháp nhân một câu 3d.
- **Câu lệnh mở khóa vẫn có điều kiện**: chỉ khớp tài khoản đang Đã khóa. Không khớp (tài khoản vừa được mở ở nơi khác) thì lệnh dừng, không đổi gì (E05). `UserCredentialsService` vẫn là nơi duy nhất đổi mật khẩu và đưa tài khoản về Đang hoạt động; module lệnh không tự truy vấn bảng người dùng.
- **Kết thúc phiên**: tài khoản Đã khóa không thể còn phiên (mọi cách khóa đều kết thúc phiên, đăng nhập và làm mới phiên bị từ chối khi Đã khóa). Lệnh vẫn gọi `SessionsService.endAllOf` trong transaction với lý do `PASSWORD_RESET` như cấp lại mật khẩu tạm, để đúng bước 4 mà không thêm giá trị enum.
- **So họ tên ở 3b**: bỏ khoảng trắng thừa, không phân biệt chữ hoa thường, chuẩn hóa Unicode; so với họ tên của tài khoản được giao. Lệnh không đòi người chạy không giữ vai trò nào (QT-48b b) và không kiểm người ký có phải Tổng giám đốc (Bảng 3.4 không có ngoại lệ đó); họ tên người ký lưu ở `admin_command_runs`.
- **Nhật ký theo cách lệnh cài đặt đang làm**: `composeSystemAuditContext(EAuditSource.AdminCommand, runBy)` với `runBy` là "họ tên người chạy, văn bản {số} ngày {dd/MM/yyyy}" (FIN-21 dòng 3a); một dòng `UPDATE` trên tài khoản, ghi cuối transaction. Lệnh dừng không ghi dòng Bị từ chối (QT-34 h không có lý do này).
- **Câu chữ**: các câu của Bảng 3.4 in bằng tiếng Việt đúng từng chữ, câu kết quả ra stdout, câu dừng ra stderr. Sai dạng tham số (ngày không hợp lệ, việc lạ hoặc chưa làm) in cách dùng bằng tiếng Anh như `setup.ts`. Mã thoát: 0 khi xong; 1 khi dừng; 2 khi đã mở khóa nhưng một email không gửi được.
- **Không in mật khẩu tạm** ra cửa sổ lệnh hay log: đặc tả không yêu cầu, và lệnh cài đặt cũng không in.
- **Thông báo kiểm soát chỉ gửi email** (chưa có Lark) và được chờ gửi xong trước khi lệnh thoát, như bước gửi lại của lệnh cài đặt.
- **Để thêm bốn việc còn lại**: bảng `admin_command_runs`, phần chung của service, mẫu thông báo và cách ghi nhật ký không gắn với việc mở khóa; mỗi việc mới thêm một phần riêng và các tham số của nó.

## Bốn câu hỏi đã chốt

Người dùng quyết ngày 2026-12-25: làm theo đề xuất, không tạo issue BA; đặc tả BA chưa ghi. Nội dung từng câu ở mục Open questions của story. Mọi câu chữ của lệnh nằm ở một nơi, `ADMIN_COMMAND_TEXT` trong `admin-command.report.ts`; điều kiện mở khóa nằm ở `decideUnlock` trong `admin-command.rules.ts`.

## Giới hạn đã biết

- Email mật khẩu tạm gửi lỗi sau khi lệnh đã lưu: số văn bản đã dùng nên không chạy lại cùng số được. Còn quản trị viên đang hoạt động thì người đó bấm Cấp mật khẩu tạm; không còn ai thì cần văn bản mới và phải chờ việc "cấp lại mật khẩu tạm" của lệnh (chưa làm). Ghi ở `docs/operations.md` mục 14. Đã gỡ ngày 2026-12-30 ở US-18: không còn ai thì chạy `--job reissue-password` với văn bản mới.
- Lệnh so mã pháp nhân đúng từng chữ (phân biệt chữ hoa, chữ thường) như khi lưu ở danh mục Pháp nhân; gõ `mdr` thì dừng với câu "Pháp nhân mdr không có trong hệ thống".

## Khác với bảng việc ở trên khi làm

- Việc 3: `admin-command.rules.ts` giữ cả phần chuẩn hóa chữ và khóa so trùng; tên các việc (`EAdminCommandJob`) đặt ở `common/rules/admin-command-job.ts` vì mẫu thông báo cũng dùng.
- Việc 5: phần riêng của việc mở khóa là `unlock-job.service.ts`, theo giao diện `IAdminCommandJob` ở `admin-command-job.ts`.
- Việc 4: `UserAdminModule` export thêm `TemporaryPasswordMailService` để dùng lại cách gửi mật khẩu tạm của màn hình.
- Việc 6: hàm `formatDay` chuyển từ `notifications/employee-notice-templates.ts` sang `common/rules/calendar.ts` để dòng nhật ký của lệnh dùng chung.
- Việc 7: tiến trình của lệnh chạy module gốc riêng `src/admin-command-app.module.ts`, không chạy `AppModule`: cả ứng dụng khi khởi động sẽ nhận việc theo lịch và lượt nhập đối tác đang chờ, rồi bị cắt khi lệnh thoát. Test e2e chặn việc thêm lại module có việc nền. Phần chạy và mã thoát ở `admin-command.runner.ts`: lỗi khi đóng tiến trình chỉ in ra, không đổi mã thoát.

## Để lại sau

- Khi thêm việc thứ hai của lệnh: tách phần soạn câu kết quả (`composeUnlockReport`, `IUnlockOutcome`) theo từng việc, hiện `AdminCommandService` và phần chạy lệnh dùng thẳng kiểu của việc mở khóa. Đã làm ở US-18 (2026-12-30): mỗi việc trả câu của mình, phần chung dùng `composeAdminCommandReport`.
