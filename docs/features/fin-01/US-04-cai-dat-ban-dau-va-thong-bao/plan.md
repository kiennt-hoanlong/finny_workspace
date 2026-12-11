# Plan: Cài đặt ban đầu và gửi tin

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: ma trận quyền nạp sẵn theo Bảng 4.11c (bảy hàng Release 0) | — | `packages/shared/src/permission.ts` |
| 3 | Tệp dữ liệu: khuôn, kiểm bằng zod, tệp mẫu theo Bảng 3.5 | R01 | `finny_be/src/modules/setup/setup-data.schema.ts`, `prisma/setup-data.example.json` |
| 4 | Cài đặt: công ty, phòng ban, tài khoản, hồ sơ, vai trò, ma trận, nhật ký, trong một lần lưu; chạy lại không đổi gì | H01 đến H06, E01, E02, R02 | `modules/setup/initial-setup.service.ts` mới |
| 5 | Mật khẩu tạm: sinh, băm, hạn 24 giờ; gửi email một lần ngay sau khi lưu, hàng chờ chỉ ghi "Đã gửi mật khẩu tạm" và kết quả gửi | H07, H08, E07, E08 | `modules/users/temporary-password.service.ts` mới |
| 6 | Bước gửi lại mật khẩu tạm cho quản trị viên chưa đăng nhập, kèm nhật ký và thông báo kiểm soát | H10, R03 đến R05 | `modules/setup/initial-setup.service.ts` |
| 7 | Gửi tin ngay sau khi thay đổi đã lưu: ghi kết quả gửi, tự gửi lại khi lỗi, không làm chậm hay làm hỏng thao tác gây ra tin | H11, E03 đến E05 | `modules/notifications/notifications.service.ts` mới, `modules/auth/temporary-lock.service.ts` |
| 8 | Mẫu email và người nhận: mật khẩu tạm, khóa tạm, thông báo kiểm soát; quy tắc người nhận thay | H07, H10, H11, E06 | `modules/notifications/notification-templates.ts`, `notification-recipients.rules.ts` mới |
| 9 | Script chạy trên server, build cùng backend | H09 | `finny_be/src/setup.ts` mới, `package.json` |
| 10 | Tài liệu vận hành: cách chạy cài đặt và gửi lại | — | `docs/operations.md`, `finny_be/README.md` |

## Quyết định kỹ thuật

- **Cài đặt là script chạy tay trên server**, không phải migration và không gắn vào workflow deploy (bạn đã chốt). Nó nằm trong mã nguồn backend và được build cùng, nên chạy bằng `node dist/setup.js --data <tệp>` trong image production.
- **Script khởi động ứng dụng ở dạng không mở cổng** để dùng lại đúng code ghi nhật ký, băm mật khẩu và xếp hàng chờ; không viết bản thứ hai của các phần đó.
- **Đã cài đặt hay chưa được nhận biết bằng pháp nhân gốc**: có pháp nhân không có công ty mẹ thì script không làm gì. Chỉ mục duy nhất "một pháp nhân gốc" bảo đảm hai lần chạy cùng lúc không tạo hai bộ dữ liệu.
- **Mật khẩu tạm không được lưu ở đâu ngoài email** (FIN-04 QT-41): email được gửi một lần ngay sau khi lần lưu thành công; hàng chờ chỉ có dòng "Đã gửi mật khẩu tạm" kèm kết quả. Gửi lỗi thì không tự gửi lại; cách khắc phục là cấp lại mật khẩu tạm (ở story này là bước gửi lại của script).
- **Không dùng tiến trình nền đọc hàng chờ** (bạn đã chốt): tin được gửi thẳng ngay sau khi thay đổi đã lưu xong, không chờ trong request. Bảng `notification_outbox` vẫn được ghi, làm sổ theo dõi từng tin: trạng thái, số lần thử, lỗi cuối. Cái giá: backend tắt đúng khoảng giữa lúc lưu và lúc gửi thì tin đó không được gửi, và nằm lại ở trạng thái Chờ gửi.
- **Tin khác gửi lỗi thì tự gửi lại tối đa 3 lần, cách nhau 5 phút** (FIN-04 QT-28.1); lần thứ ba vẫn lỗi thì tin giữ trạng thái Gửi lỗi. Các lần gửi lại được hẹn giờ trong bộ nhớ của backend, nên backend khởi động lại thì các lần gửi lại đang chờ bị mất. Nếu máy chủ thư đã nhận nhưng trả lời chậm quá thời gian chờ, người nhận có thể nhận hai email; chấp nhận, vì mất một email bảo mật tệ hơn nhận trùng.
- **Thông báo kiểm soát gửi qua email**; kênh Lark thêm khi FIN-04 có kết nối.
- **Script nói rõ email nào không gửi được và thoát với mã lỗi** (từ lần chạy thử và từ review), ở cả bước cài đặt lẫn bước gửi lại: mật khẩu tạm không còn ở đâu khác, nên người chạy phải biết ngay.
- **Thay mật khẩu tạm đi qua `UserCredentialsService`** (khóa dòng tài khoản rồi mới ghi), lấy email người nhận qua `UsersService`, kiểm "đã báo trong một giờ qua" qua `NotificationsService` (từ review). Riêng phần tạo tám tài khoản lúc cài đặt và phần đọc tài khoản ở đầu bước gửi lại vẫn dùng Prisma trực tiếp trong module setup: đây là script khởi tạo, ghi mọi bảng trong một lần lưu. Phần tìm Tổng giám đốc để gửi thông báo kiểm soát cũng đọc thẳng bảng vai trò và pháp nhân; chuyển sang service của module giữ vai trò khi US-08 làm thông báo gán vai trò.
- **Tin không thể gửi được (không có người nhận, nội dung lưu bị hỏng) không được hẹn gửi lại**: gửi lại cũng lỗi y như cũ.
- **Nội dung tin đọc lại từ database được kiểm bằng zod** trước khi dựng email; tin hỏng nội dung được đánh dấu Gửi lỗi kèm lý do.

## Để lại cho story sau (từ review)

- **FIN-04 hoặc US-06** (đổi email): địa chỉ nhận được tra lại ở mỗi lần gửi, trong khi FIN-04 QT-28.1 d yêu cầu gửi lại dùng nguyên địa chỉ lưu cùng thông báo; bảng hàng chờ chưa có cột địa chỉ.
- **US-09** (nghỉ việc): "Tổng giám đốc đang hoạt động" mới lọc tài khoản chưa bị khóa, chưa loại người đã nghỉ việc (QT-10 b); nhánh pháp nhân không còn Tổng giám đốc mới có unit test cho quy tắc chọn người nhận.
- Thông báo kiểm soát gửi lỗi trong lúc script gửi lại đang chạy thì không được tự gửi lại, vì script thoát ngay; script báo số tin lỗi và người chạy phải tự báo cho Tổng giám đốc.
- **US-06**: bước gửi lại chưa gỡ khóa tạm đang có của quản trị viên đó (bảng tác dụng phụ của "cấp lại mật khẩu tạm"); làm cùng lúc với cấp lại mật khẩu tạm trên màn hình.
- **FIN-04** (nút "Gửi lại", hoặc khi chạy nhiều instance backend): một tin hiện chỉ có một nơi gửi; thêm nơi gửi thứ hai thì phải giành tin bằng một lệnh ghi có điều kiện trước khi gửi.
- Test H05 so database với chính hằng số ma trận, kèm sáu ô kiểm tay; lần review này đã soát tay đủ 9 vai trò × 7 hàng với Bảng 4.11c.
- **Hỏi PO trước khi chạy thật**: tên phòng "Bộ phận Kế toán trưởng" chép đúng chữ của QT-47.2 a, nhưng câu nguồn ở đó thiếu phần trưởng phòng trong ngoặc, có thể là lỗi soạn thảo của "Bộ phận Kế toán (Kế toán trưởng)". Tên này sẽ vào nhật ký.

## Bổ sung theo đặc tả v2.39 (TASK-1143)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Người nhận thông báo về người giữ vai trò Tổng giám đốc (cấp lại mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm, đổi họ tên): một Tổng giám đốc theo thứ tự QT-26.1c b, thay cho mọi Tổng giám đốc; vai trò Quản trị vẫn báo mọi Tổng giám đốc | H12, H13, H16, E13 | `finny_be/src/modules/notifications/notification-recipients.rules.ts` (+ spec), `control-recipients.service.ts`, `finny_be/test/user-locks.e2e-spec.ts` |
| 2 | Đổi tên phòng nạp sẵn thành "Bộ phận Kế toán" | H14 | `finny_be/src/modules/setup/setup-blueprint.ts`, `finny_be/test/setup.e2e-spec.ts` |
| 3 | Bước gửi lại mật khẩu tạm gọi `loginAttempts.clear` như Cấp mật khẩu tạm | H15, E14 | `finny_be/src/modules/setup/initial-setup.service.ts`, `finny_be/test/setup.e2e-spec.ts` |

- Danh sách Tổng giám đốc đã xếp theo mã pháp nhân, nên bước cuối lấy nhóm đầu tiên khác rỗng sau khi bỏ đối tượng; không thêm truy vấn. Test e2e tạo pháp nhân ngược thứ tự mã để kiểm thứ tự này đến từ database.
- Dòng Bảng 3.3a về Tổng giám đốc (bản v2.39) thay cho dòng "như dòng đổi email" khi đối tượng giữ vai trò Tổng giám đốc: phần vai trò đó chỉ báo một người.
- Dòng "Hỏi PO trước khi chạy thật" về tên phòng ở mục trên đã có câu trả lời ở v2.39: tên đúng là "Bộ phận Kế toán".
