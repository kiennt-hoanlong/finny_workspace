# Plan: Ghi nhật ký truy cập

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Danh sách thao tác (Bảng 4.1b), nguồn, loại đối tượng của FIN-01, mã phân hệ | — | `packages/shared/src/audit-log.ts`, `index.ts` |
| 2 | Bảng `audit_logs` và bảng một dòng `audit_log_head` (số thứ tự và mã kiểm tra cuối); trigger chặn UPDATE, DELETE | R02, R03 | `finny_be/prisma/schema.prisma`, migration mới |
| 3 | Mã hóa dữ liệu cá nhân dùng chung: mã hóa, giải mã, khóa đọc từ cấu hình | E04, E06, R05 | `finny_be/src/common/crypto/pii-cipher.service.ts` + spec, `config/env.schema.ts`, `.env.example` |
| 3b | Hàm thuần: giữ trước/sau theo thao tác, bỏ trường bí mật, mã hóa trường dữ liệu cá nhân, tính mã kiểm tra, kiểm lại chuỗi | H04, H07, E03, E04, E05, E07 | `finny_be/src/modules/audit-log/audit-log.rules.ts` + spec |
| 4 | `AuditLogService.record(tx, context, entries)`: cấp số thứ tự, nối mã kiểm tra, ghi trong transaction của nơi gọi | H01, H02, H03, H05, H06, H08, R01, R04 | `audit-log.service.ts`, `audit-log.module.ts`, `app.module.ts` |
| 5 | `AuditLogService.recordRejection(context, …)`: tự mở transaction, vì dữ liệu nghiệp vụ không đổi | H09 | `audit-log.service.ts` |
| 6 | Ngữ cảnh của request: người thao tác, pháp nhân, IP, thiết bị, mã truy vết; bản cho việc hệ thống tự chạy | H01, H05 | `finny_be/src/common/decorators/audit-context.decorator.ts`, `common/interfaces/audit-context.interface.ts` |
| 7 | Test e2e trên Postgres thật: cùng lần lưu, ghi đồng thời, lần lưu bị hủy, chặn sửa xóa | H02, E01, E02, R01, R02, R03 | `finny_be/test/audit-log.e2e-spec.ts` |

## Quyết định kỹ thuật

- **Số thứ tự cấp từ một dòng đếm, không dùng sequence của Postgres.** Sequence bỏ số khi transaction bị hủy, trái QT-33 a. Mỗi lần ghi khóa dòng `audit_log_head`, tăng số, và trả lại khi rollback. Hệ quả: các thao tác ghi xếp hàng qua dòng này; trong transaction SERIALIZABLE, hai lần ghi cùng lúc thì một lần được `prisma.serializable` chạy lại. Chấp nhận được với số người dùng của hai công ty.
- **Hàm ghi bắt buộc nhận `tx`.** Không có cách gọi ngoài transaction của thay đổi dữ liệu, nên QT-03 đúng theo cấu trúc. Riêng dòng Bị từ chối tự mở transaction.
- **Ngữ cảnh truyền bằng tham số, không dùng AsyncLocalStorage.** Controller lấy từ request bằng một decorator rồi đưa xuống service. Không thêm dependency, và việc tự chạy dùng cùng một kiểu.
- **Chặn sửa, xóa bằng trigger ở DB**, không chỉ bằng việc không viết API. Việc xóa theo hạn lưu (US-17) sẽ thêm đường riêng bằng migration của nó.
- **Thao tác và loại đối tượng lưu dạng chữ**, kiểm theo hằng số trong `@finny/shared`, không dùng enum Postgres: đặc tả nói danh sách này mở rộng dần theo từng release.
- **Mã kiểm tra là SHA-256** của nội dung dòng (JSON với khóa đã sắp xếp) nối với mã của dòng trước; thời điểm do ứng dụng đặt để nội dung tính mã là cố định.
- **Dữ liệu cá nhân trong nhật ký lưu đủ, mã hóa từng trường ở tầng ứng dụng** (câu hỏi 1, đã trả lời). AES-256-GCM, mỗi giá trị một IV ngẫu nhiên, lưu dạng `v1:<iv>:<tag>:<ciphertext>`; `v1` là phiên bản khóa để đổi khóa sau này. Khóa 32 byte đọc từ biến môi trường `PII_ENCRYPTION_KEY`, khai trong `env.schema.ts`, thiếu thì app không khởi động. Không dùng pgcrypto: khóa sẽ đi trong câu SQL và lọt vào log của Postgres.
- **Mã kiểm tra tính trên nội dung đã lưu (đã mã hóa)**, nên kiểm chuỗi hằng đêm không cần khóa mã hóa.
- **Che 4 số cuối không làm ở story này**: đó là việc của nơi hiển thị. Hàm ghi không che, hàm đọc cho màn hình (FIN-21) giải mã rồi che.
- Tên trường lưu tên kỹ thuật (câu hỏi 2, đã trả lời). Danh sách trường dữ liệu cá nhân là hằng số trong `@finny/shared`, dùng chung cho nhật ký và hồ sơ nhân viên.
- **Cột pháp nhân và người thao tác có khóa ngoại**, bản ghi bị tác động thì không: bản ghi có thể bị xóa mà dòng nhật ký phải còn (QT-09 c).

## Để lại cho story sau (từ review)

- **US-02** (story đầu tiên gắn hàm ghi): `audit_logs.actorId` là khóa ngoại RESTRICT, nên `DELETE /users/:id` sẽ lỗi với user đã có dòng nhật ký. Phải bỏ xóa user (QT-09) trong chính story đó.
- **US-03** (pháp nhân đang làm việc vào phiên): điền `companyId` trong `composeAuditContext`; hiện luôn trống, nên dòng Bị từ chối không gắn bản ghi chưa có pháp nhân.
- **Story đầu tiên có endpoint ghi**: thêm mã lỗi dùng chung cho nhánh 6a ("không ghi được nhật ký"), không bọc lỗi xung đột serializable.
- **US-02**: mã truy vết sinh một lần phía server cho mỗi request và lưu trên request; hiện lấy từ header `x-request-id` do client gửi, nên client đặt được trùng mã giữa các thao tác, và hai nơi cùng dựng ngữ cảnh trong một request có thể lệch mã.
- **Story hồ sơ nhân viên**: thêm ngữ cảnh (AAD) vào `PiiCipherService` trước khi dùng cho bảng `employees` (xem DEC-002); nơi gọi nhật ký truyền giá trị gốc, không truyền bản mã đọc từ DB.
- `record` chưa buộc `objectId` cho thao tác trên bản ghi (QT-09 b): nơi gọi luôn truyền bản ghi vừa ghi trong cùng transaction; xét lại khi có nơi gọi thật.

## Bổ sung theo đặc tả v2.39 (TASK-1143)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Mã lỗi mới `AuditLogWriteFailed` trong `@finny/shared` | — | `packages/shared/src/api-error.ts` |
| 2 | `AuditLogService.record` bắt lỗi của hai câu lệnh ghi nhật ký và ném `AppException(500, AuditLogWriteFailed)`; giao dịch của thao tác bị hủy | H10, R07 | `finny_be/src/modules/audit-log/audit-log.service.ts` (+ spec), `finny_be/test/users.e2e-spec.ts` (H10, cạnh các helper sửa người dùng) |
| 3 | Frontend: mã đó đổi thành câu 6a trong bảng câu lỗi chung, thêm khóa ở mọi file locale | H11, R07 | `finny_fe/src/lib/error-text.ts` (+ test), `finny_fe/src/i18n/locales/*/common.json` |

- Bắt lỗi ngay ở hàm ghi nhật ký dùng chung, không ở từng thao tác: mọi phân hệ gọi hàm này đều được câu 6a mà không phải sửa.
- Dòng nhật ký Bị từ chối (`recordRejection`) cũng đi qua `record`: ghi lỗi thì người dùng nhận câu 6a thay cho câu bị từ chối. Chấp nhận được vì không có dữ liệu nào đổi. Lỗi gốc chỉ được ghi log tên và mã, không ghi message, vì message của Prisma có thể chép giá trị của dòng.
