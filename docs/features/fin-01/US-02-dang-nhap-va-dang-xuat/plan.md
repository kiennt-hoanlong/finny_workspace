# Plan: Đăng nhập và đăng xuất

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Mã lỗi và kiểu dùng chung: tài khoản đã khóa, mật khẩu tạm hết hạn, phải đổi mật khẩu, vừa bị khóa tạm; kết quả đăng nhập có pháp nhân đang làm việc, câu báo 5b đến 5d, cờ mật khẩu tạm; bỏ mã OTP | — | `packages/shared/src/api-error.ts`, `auth.ts` |
| 2 | Migration chỉ thêm: bảng đếm lần sai theo cặp email và IP | — | `finny_be/prisma/schema.prisma`, migration mới |
| 3 | Gỡ tự đăng ký OTP và route xóa người dùng (route, service, DTO, biến môi trường, mẫu email, test cũ) | R12, R13 | `modules/auth/*`, `modules/users/*`, `config/env.schema.ts`, `mail/*` |
| 4 | Mã truy vết do server sinh cho mỗi request, nhật ký dùng mã này | H14 | `app.module.ts`, `common/decorators/audit-context.decorator.ts` |
| 5 | Phiên: kết thúc tại chỗ có lý do; hạn 12 giờ và 30 phút không thao tác; đổi token không kéo dài quá 12 giờ | H03, H12, E07 đến E10 | `modules/sessions/sessions.service.ts`, `auth/strategies/jwt.strategy.ts`, `auth.service.ts` |
| 6 | Bộ đếm lần sai và khóa tạm trên Postgres, một câu lệnh cho mỗi lần thử | H13, E01 đến E05, R06 | `modules/auth/login-attempts.service.ts` |
| 7 | Luồng đăng nhập theo đúng thứ tự biểu đồ: chuẩn hóa email, ghi lượt, nhật ký Đăng nhập và Khóa tạm, tin vào hàng chờ | H01, H02, E06, E11, R01 đến R11, R14 | `modules/auth/auth.service.ts`, `dto/login.dto.ts`, `auth.rules.ts` mới |
| 8 | Chọn pháp nhân đang làm việc khi đăng nhập | H05 đến H07, H09 đến H11 | `modules/auth/working-company.service.ts` mới |
| 9 | Chặn phiên đang dùng mật khẩu tạm, trừ hồ sơ của mình, đổi mật khẩu, đăng xuất | H08 | guard mới trong `common/guards/`, `auth.controller.ts` |
| 10 | Server của frontend: nhận kết quả đăng nhập mới, chuyển tiếp mã lỗi và giờ hết khóa | H01, R05 | `finny_fe/server/auth-routes.ts`, `backend-schemas.ts` |
| 11 | Màn hình đăng nhập theo Figma 382:706: câu báo từng nhánh, dòng quên mật khẩu, nút hiện mật khẩu, câu báo 6a khi bị đưa về, câu báo 5b đến 5d ở trang chủ, chuyển tới trang đổi mật khẩu | H04, H05, H06, H08, H09, E07, R01, R05 đến R08, R10, R11 | `finny_fe/src/features/auth/*`, `pages/login-page.tsx`, locale `vi` và `en` |
| 12 | Cập nhật quy tắc và tài liệu cho khớp | — | `.claude/rules/security-backend.md`, `docs/conventions.md` |

## Quyết định kỹ thuật

- **Bộ đếm lần sai chuyển từ Redis sang Postgres.** QT-05 c không giới hạn thời gian giữa hai lần sai, nên bộ đếm không được tự hết hạn; lần khóa phải được lưu cùng lúc với dòng nhật ký Khóa tạm và tin trong hàng chờ. Vẫn giữ nguyên tắc cũ: giữ chỗ trước khi kiểm mật khẩu, và database lỗi thì từ chối đăng nhập. Quy tắc trong `security-backend.md` sẽ sửa theo. Giới hạn số yêu cầu mỗi phút vẫn ở Redis.
- **Giữ cặp token truy cập và token làm mới.** Hạn của phiên là mốc sớm hơn giữa "đăng nhập + 12 giờ" và "thao tác cuối + 30 phút", ghi vào `expiresAt` để bản backend trước vẫn đọc đúng. Mỗi request có phiên ghi lại thời điểm thao tác cuối trong cùng câu lệnh kiểm phiên, để mốc 30 phút tính đúng từ request cuối.
- **3b và 3c dùng hai mã lỗi khác nhau** vì câu báo khác nhau; cả hai trả thời điểm hết khóa. Người giữ vai trò Quản trị nhận mã lỗi riêng ở 3d và 3e.
- **Email sai dạng không bị chặn ở bước kiểm dữ liệu vào** mà đi tiếp vào luồng 3a, để câu báo không khác nhau (2b). Màn hình chỉ chặn ô trống.
- **Trang đổi mật khẩu chưa có** (US-05): story này chỉ chuyển hướng tới đường dẫn đó và hiện trang tạm. Chưa ai có mật khẩu tạm cho tới US-06.
- **Lần thử đếm vượt ngưỡng mà chưa có khóa thì tự khóa cặp đó** (từ review): nếu lần thử thứ năm chết giữa chừng, bộ đếm không kẹt mãi ở trạng thái từ chối.
- **Lúc mở phiên, tài khoản được xác nhận lại bằng một lệnh ghi có điều kiện** (mật khẩu vừa kiểm còn nguyên, tài khoản chưa bị khóa), vì mật khẩu được đọc trước bước kiểm chậm (từ review).
- **Đăng xuất khi token truy cập đã hết hạn**: server của frontend đổi token một lần rồi mới kết thúc phiên (từ review).
- **Câu lệnh SQL viết tay đọc giờ theo UTC**, vì cột thời gian của Prisma lưu UTC không kèm múi giờ.

## Để lại cho story sau (từ review)

- **US-09** (việc chạy theo giờ): dọn dòng `login_failure_counters` không khóa và đã cũ; email bịa đặt tạo dòng không bao giờ được xóa.
- **US-05** (đổi mật khẩu): xử lý mã `PASSWORD_CHANGE_REQUIRED` ở frontend; cân nhắc đưa trang chủ và trang sản phẩm vào sau đăng nhập, hiện người dùng mật khẩu tạm vẫn xem được hai trang công khai này.
- **US-06** (khóa tài khoản): `SessionsService.findUser` chưa kiểm `users.status`; khóa tài khoản phải kết thúc phiên trong cùng transaction.
- Câu báo 6a không hiện khi tải lại trang sau lúc phiên hết hạn: trình duyệt không phân biệt được với khách chưa từng đăng nhập.
- Ở lần sai thứ năm, email có tài khoản chạy thêm vài truy vấn so với email không có; chênh lệch rất nhỏ so với bước kiểm mật khẩu, chưa xử lý.
- Câu báo 3b viết cứng "5 lần" trong khi ngưỡng cấu hình được qua `LOGIN_MAX_ATTEMPTS`.
- Bộ đếm đang ở 4, hai yêu cầu mật khẩu đúng gửi cùng lúc: yêu cầu thứ hai bị đếm vượt ngưỡng nên khóa cặp đó và ghi một dòng Khóa tạm, trong khi yêu cầu đầu đăng nhập được và xóa bộ đếm. Nút Đăng nhập bị khóa khi đang gửi nên khó gặp từ màn hình.
- Dòng nhật ký Khóa tạm ghi nguồn "Người dùng thao tác" với người thao tác trống; màn hình nhật ký (FIN-21) phải hiện người thao tác trống là Hệ thống.
- Giờ hết khóa tính theo đồng hồ của ứng dụng, còn lúc kiểm thì theo đồng hồ của database; hai đồng hồ lệch thì thời gian khóa lệch theo.
- Sau đăng nhập màn hình mở trang Sản phẩm; trang chủ theo pháp nhân đang làm việc chưa có và tên pháp nhân chưa hiện trên đầu trang (US-03, chuyển pháp nhân).
- Giới hạn `AUTH_THROTTLE_LIMIT` (10 lần đăng nhập mỗi phút cho một IP) chặn trước cả bộ đếm khóa tạm khi nhiều người chung một IP đăng nhập dồn dập; câu báo lúc đó là câu chung "thử quá nhiều lần".
