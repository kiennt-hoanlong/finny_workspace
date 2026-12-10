# DEC-002 Nhật ký truy cập đánh số bằng một dòng đếm; dữ liệu cá nhân mã hóa ở tầng ứng dụng

- Status: accepted
- Date: 2026-12-09
- Story: [US-01-nhat-ky-truy-cap](../features/fin-01/US-01-nhat-ky-truy-cap/US-01-nhat-ky-truy-cap.md)

## Bối cảnh

FIN-21 yêu cầu mỗi dòng nhật ký có số thứ tự tăng liên tục, không bỏ số, và một mã kiểm tra nối với dòng liền trước
(QT-33), được lưu cùng lần lưu với thay đổi dữ liệu (QT-03). Sequence của Postgres bỏ số khi transaction bị hủy.
Nhật ký còn chứa giá trị trước và sau của hồ sơ nhân viên, tức là có CCCD, mã số thuế, số sổ BHXH, số tài khoản.

## Quyết định

- Số thứ tự và mã kiểm tra cuối nằm ở một dòng duy nhất, `audit_log_head`. Mỗi lần ghi tăng dòng này trong
  transaction của nơi gọi (`AuditLogService.record(tx, …)`), nên rollback trả lại số.
- Mã kiểm tra là SHA-256 của nội dung dòng (JSON có khóa đã sắp xếp) nối với mã của dòng trước, tính trên dạng đã
  lưu, kể cả phần đã mã hóa.
- `audit_logs` chỉ ghi thêm: trigger của database từ chối `UPDATE`, `DELETE` và `TRUNCATE`.
- Dữ liệu cá nhân được lưu đủ nhưng mã hóa từng trường ở tầng ứng dụng (`PiiCipherService`, AES-256-GCM, khóa
  `PII_ENCRYPTION_KEY`). Che 4 số cuối là việc của nơi hiển thị. Không dùng pgcrypto, vì khóa sẽ đi trong câu SQL.

## Hệ quả

- Mọi thao tác ghi của hệ thống xếp hàng qua dòng `audit_log_head`. Hai transaction SERIALIZABLE ghi cùng lúc thì
  một cái bị Postgres hủy và `prisma.serializable` chạy lại. Chấp nhận với số người dùng của Release 0; nếu sau này
  nghẽn thì phải đổi cách đánh số, và đó là thay đổi lớn.
- Kiểm tra chuỗi hằng đêm không cần khóa mã hóa.
- Mất `PII_ENCRYPTION_KEY` là mất dữ liệu cá nhân; đổi khóa cần một bản backend đọc được cả hai khóa (xem
  `docs/operations.md` mục 7).
- Không tìm kiếm hay kiểm trùng trực tiếp trên trường đã mã hóa được. Bảng nào cần kiểm trùng (hồ sơ nhân viên) phải
  có thêm một cột dấu vân tay.
- Việc xóa dòng theo hạn lưu sẽ phải mở một đường riêng qua trigger, bằng migration của story đó.
- Trigger chặn được ứng dụng, không chặn được người có quyền chủ bảng: role mà backend dùng vẫn tắt được trigger. Chuỗi mã kiểm tra là lớp phát hiện cho trường hợp đó. Tách role chạy migration khỏi role chạy ứng dụng là việc vận hành để sau.
- Bản mã chưa gắn với trường hay dòng chứa nó (chưa có AAD): chép bản mã từ chỗ này sang chỗ khác vẫn giải mã được. Trong nhật ký thì chuỗi mã kiểm tra bắt được; trước khi hồ sơ nhân viên dùng `PiiCipherService` phải thêm ngữ cảnh vào phép mã hóa, vì đổi sau cần phiên bản `v2`.
