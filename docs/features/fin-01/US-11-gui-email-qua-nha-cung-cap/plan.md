# Plan: Gửi email thật qua nhà cung cấp

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hợp đồng chung: `MailTransport` (abstract class làm token DI) và `MailSendError { retryable }` | — | `finny_be/src/mail/mail-transport.ts` |
| 2 | Chuyển code nodemailer sang `SmtpMailTransport`, đổi lỗi SMTP thành `MailSendError` thử lại được; `MailService` thành lớp trung gian, chữ ký `send` giữ nguyên | H07, R08 | `finny_be/src/mail/smtp-mail.transport.ts`, `mail.service.ts` |
| 3 | `ResendMailTransport` gọi API Resend bằng `fetch`: 429, 5xx, đứt mạng, quá giờ thì thử lại được, 4xx khác thì không; thời gian chờ 10 giây cho cả lần gọi; header `Idempotency-Key` | E02, E04, R03, R04, R05, R06 | `finny_be/src/mail/resend-mail.transport.ts` |
| 4 | Env: `MAIL_PROVIDER` (`smtp` mặc định, `resend`), `RESEND_API_KEY` bắt buộc khi chọn `resend`; `createMailTransport` chọn adapter, `MailModule` dùng nó qua `useFactory` | E01, R01, R02 | `finny_be/src/config/env.schema.ts`, `finny_be/src/mail/mail-provider.ts`, `mail-transport.factory.ts`, `mail.module.ts` |
| 5 | Hàng đợi thông báo: truyền khóa `notice/<id>` khi gửi; chỉ xếp lịch thử lại khi lỗi thử lại được. Email mật khẩu tạm giữ gửi một lần | E02, E03, R03, R07 | `finny_be/src/modules/notifications/notifications.service.ts` |
| 6 | Lý do lỗi không mang khóa API, mật khẩu tạm hay nội dung email (khóa chỉ nằm ở lời gọi ra Resend, không qua request nào pino ghi, nên không cần thêm vào danh sách redact) | R06 | `finny_be/src/mail/resend-mail.transport.ts` |
| 7 | Cấu hình chạy và deploy: `.env.example`, compose dev và prod, `_deploy.yml` truyền `MAIL_PROVIDER`, `RESEND_API_KEY`; hướng dẫn thêm nhà cung cấp mới ở `docs/operations.md` | H01 | `finny_be/.env.example`, `docker-compose.dev.yml`, `docker-compose.prod.yml`, `.github/workflows/_deploy.yml`, `docs/operations.md` |
| 8 | Kiểm trên dev với hộp thư thật (cần domain đã xác minh và secret trên GitHub environment dev) | H01–H06, H08 | — |

## Quyết định kỹ thuật
- Mỗi nhà cung cấp là một adapter sau `MailTransport`; thêm AWS SES hay GCP là một file adapter, một giá trị của `MAIL_PROVIDER` và một nhánh trong env schema, không sửa phần gọi.
- Resend gọi qua HTTP API bằng `fetch` của Node, không qua SMTP của Resend và không thêm gói `resend`: có khóa chống trùng, mã lỗi rõ ràng để biết lúc nào được thử lại, và `AbortController` cắt hẳn lời gọi sau 10 giây.
- SMTP giữ làm adapter mặc định cho local, e2e (Mailpit) và mọi dịch vụ có SMTP.
- Khóa chống trùng chỉ dùng cho thông báo đã lưu, vốn được thử lại; email mật khẩu tạm gửi một lần nên không cần.
- Hàng đợi thông báo trước đây thử lại mọi lỗi; nay lỗi 4xx không thử lại (thử lại vẫn hỏng và tốn hạn mức gửi).
