# Plan: Kiểm quyền theo pháp nhân và chuyển pháp nhân làm việc

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: danh mục ô quyền của bảy hàng Release 0, mã lỗi mới (thiếu quyền, pháp nhân đã đổi, không còn vai trò ở pháp nhân, pháp nhân ngừng hoạt động, hỏi lại mật khẩu), người dùng của phiên có thêm danh sách ô quyền và trạng thái pháp nhân | — | `packages/shared/src/permission.ts` mới, `api-error.ts`, `auth.ts` |
| 2 | Đồng bộ danh mục ô quyền vào DB lúc khởi động | H10 | `finny_be/src/modules/access-control/permission-sync.service.ts` mới |
| 3 | Tính quyền từ vai trò tại pháp nhân đang làm việc, đánh dấu route bằng ô quyền, ghi dòng Bị từ chối | H01 đến H03, E01, E04, R01, R02, R08 | `modules/access-control/*` mới, `modules/auth/guards/access.guard.ts` mới |
| 4 | Chuyển route quản trị người dùng từ ADMIN cũ sang ô quyền FIN-01 | R09 | `modules/users/users.controller.ts`, test cũ của users |
| 5 | Danh sách pháp nhân chọn được và chuyển pháp nhân | H04, H08, R03, R04 | `modules/auth/auth.controller.ts`, `working-company.service.ts`, `sessions.service.ts` |
| 6 | Yêu cầu ghi mang pháp nhân lúc mở biểu mẫu; chặn ghi khi pháp nhân ngừng hoạt động | E02, R05 | `modules/auth/guards/access.guard.ts` |
| 7 | Hỏi lại mật khẩu cho route được đánh dấu nhạy cảm, đếm lần sai chung với đăng nhập | H09, E06, R06, R07 | `modules/auth/password-confirmation.service.ts` và `temporary-lock.service.ts` mới, `guards/access.guard.ts` |
| 8 | Server của frontend: chuyển tiếp pháp nhân và mật khẩu hỏi lại, route chuyển pháp nhân | H04, E02 | `finny_fe/server/*` |
| 9 | Màn hình theo Figma 382:906: tên pháp nhân và danh sách chọn trên thanh trên cùng, menu và nút theo ô quyền, các câu báo 2a, 3a, 3b, 3c, 6b, hộp hỏi lại mật khẩu dùng chung | H04 đến H07, H09, E02, E03, E05, R03, R06 | `finny_fe/src/features/auth/*`, `features/access/*` mới, `pages/root-layout.tsx`, locale `vi` và `en` |
| 10 | Cập nhật tài liệu và quy tắc | — | `docs/conventions.md`, `finny_be/README.md`, `.claude/rules/security-backend.md` |

## Quyết định kỹ thuật

- **Quyền tính lại ở mỗi yêu cầu bằng một truy vấn**, không lưu trong phiên hay token và không cache, để đổi ma trận có hiệu lực ngay (QT-33 d). Với khoảng mười người dùng, một truy vấn thêm mỗi yêu cầu là chấp nhận được.
- **Chuyển pháp nhân là một lệnh ghi có điều kiện**: phiên chỉ nhận pháp nhân mới khi người dùng còn vai trò ở đó, nên không có khoảng hở giữa lúc kiểm và lúc ghi.
- **Pháp nhân lúc mở biểu mẫu đi trong header `X-Company-Id`** của mọi yêu cầu ghi tới route có đánh dấu ô quyền. Trình duyệt lấy giá trị từ phiên mà tab đó đang giữ, nên tab cũ tự mang pháp nhân cũ.
- **Mật khẩu hỏi lại đi trong header `X-Confirm-Password`**, được thêm vào danh sách che của log. Lần sai đếm chung bộ đếm với đăng nhập, theo cặp email và IP.
- **Module sản phẩm mẫu giữ cách kiểm ADMIN cũ**; cột `users.role` chưa bỏ (đợi release sau theo quy tắc hai release).
- **Hộp hỏi lại mật khẩu chưa gắn vào việc thật nào**: story này kiểm bằng một route chỉ có trong test và một trang thử trong test của frontend; các story sau gắn vào việc của mình.
- **Một guard thay cho ba** (khác dự định ban đầu): kiểm quyền, pháp nhân của yêu cầu ghi và hỏi lại mật khẩu nằm trong một `AccessGuard` đăng ký ở `AuthModule`, để thứ tự của biểu đồ 2 cố định ở một chỗ. Nó chạy sau guard JWT và guard mật khẩu tạm; có test e2e khóa thứ tự này.
- **Phần khóa tạm tách thành `TemporaryLockService`**, dùng chung cho đăng nhập và hỏi lại mật khẩu.
- **Đồng bộ danh mục ô quyền chỉ thêm và sắp lại thứ tự, không xóa** (từ review): bản cũ được quay về sau một lần deploy hỏng không được xóa ô quyền và ma trận của bản mới. Gỡ một ô là việc của migration.
- **Mật khẩu hỏi lại được mã hóa phần trăm trong header**, vì header chỉ chứa ký tự Latin.
- **Truy vấn phiên ở frontend không tự tải lại** (`staleTime: Infinity`), để tab cũ giữ pháp nhân cũ và yêu cầu ghi của nó bị từ chối đúng nhánh 3b.

## Để lại cho story sau (từ review)

- Tab cũ sau khi pháp nhân đổi ở tab khác: yêu cầu ghi bị chặn đúng 3b, nhưng yêu cầu đọc không mang pháp nhân nên một lần tải lại dữ liệu ở tab đó hiện dữ liệu của pháp nhân mới dưới tên pháp nhân cũ; mục pháp nhân cũ trong danh sách đang được đánh dấu nên bấm vào không làm gì, phải tải lại trang.
- Câu báo 3a nằm lại trên mọi trang cho tới lần chuyển pháp nhân thành công kế tiếp hoặc khi tải lại trang.
- Quyền và menu trên màn hình chỉ cập nhật sau khi tải lại trang, chuyển pháp nhân hoặc đăng nhập lại; máy chủ thì chặn ngay.
- `<Can>`, `<CanWrite>`, menu theo quyền và hộp hỏi lại mật khẩu chưa có màn hình nào dùng: US-06 trở đi gắn vào.
- Khung trang (thanh bên, trang Tổng quan) chưa dựng theo Figma; mới có phần chọn pháp nhân.
- Test e2e "applies a new role to the requests of sessions opened after it" của `users.e2e-spec.ts` đã bỏ có chủ ý: `users.role` không còn mở các route `/users`, case R09 kiểm đúng điều ngược lại.
- Ghi dòng Bị từ chối mà database lỗi thì người gọi nhận lỗi 500 thay vì 403; vẫn là từ chối, chưa có test riêng.

## Bổ sung theo đặc tả v2.39 (TASK-1141)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Nút xác nhận của hộp chuyển pháp nhân ghi Vẫn chuyển | H11 | locale `common` (`company.unsaved.confirm`), `company-switcher.test.tsx` |
- Release 2026-12-10: H11 FAIL lần đầu cùng nguyên nhân với US-02 H20; sau khi các biểu mẫu FIN-01 báo chưa lưu, chạy lại PASS.
