```yaml
user_story:
  id: US-11-gui-email-qua-nha-cung-cap
  group: fin-01
  title: "Gửi email thật qua nhà cung cấp: mật khẩu tạm tới hộp thư thật, mail service đổi được nhà cung cấp"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md
    sequence:
      - "docs/product/release-0/fin-01/sequences.md#5-tạo-tài-khoản-tới-lần-đăng-nhập-đầu"
      - "docs/product/release-0/fin-01/sequences.md#6-khóa-khóa-khẩn-và-mở-khóa"
      - "docs/product/release-0/fin-01/sequences.md#12-sửa-người-dùng-cấp-lại-mật-khẩu-tạm-gỡ-khóa-tạm"
      - "docs/product/release-0/fin-01/sequences.md#20-cài-đặt-ban-đầu-và-lệnh-khôi-phục"
    rules: "QT-04, QT-10 e, QT-47.3 f-h, QT-46.5, Bảng 3.3d (docs/product/release-0/fin-01/rules.md)"
    figma: "không có: email dùng mẫu chữ hiện tại của Bảng 3.3d, không làm giao diện HTML mới"
  tasky: TASK-1228
  in_scope: "Email mật khẩu tạm khi thêm người dùng, cấp lại mật khẩu tạm, mở khóa và lệnh cài đặt ban đầu (kể cả --resend) tới hộp thư thật trên dev. Lớp gửi thư chung cho mọi email của Finny, chọn nhà cung cấp bằng cấu hình: SMTP (local, e2e, dịch vụ có SMTP) và Resend; thêm nhà cung cấp khác (AWS SES, GCP...) chỉ cần thêm một adapter. Cấu hình deploy dev."
  out_of_scope: "Giao diện HTML có thương hiệu cho email (chưa có design). Kênh Lark (TASK-1149). Hàng đợi gửi lại cho email mật khẩu tạm (giữ nguyên: gửi một lần, lỗi thì quản trị viên cấp lại). Nhận email đến, webhook trạng thái giao thư. Tài khoản Resend, xác minh domain và API key là việc của đội hạ tầng."
  depends_on: [US-04-cai-dat-ban-dau-va-thong-bao, US-06-quan-ly-nguoi-dung]
  acceptance_criteria:
    - "Trên dev, quản trị viên thêm người dùng mới thì người đó nhận email 'Finny: mật khẩu tạm' đúng chữ Bảng 3.3d trong hộp thư thật và đăng nhập được bằng mật khẩu đó (QT-04 a, c)"
    - "Trên dev, cấp lại mật khẩu tạm và mở khóa tài khoản thì chủ tài khoản nhận email mật khẩu tạm mới trong hộp thư thật và đăng nhập được (QT-04 a, QT-10 e)"
    - "Chạy lệnh cài đặt ban đầu và lệnh --resend trên dev thì tài khoản nhận email mật khẩu tạm thật (QT-47.3 f, g)"
    - "Các email bảo mật và thông báo kiểm soát khác đi qua cùng nhà cung cấp, nội dung không đổi (QT-46.5, Bảng 3.3a, 3.3d)"
    - "Nhà cung cấp từ chối hoặc không trả lời trong thời gian chờ: việc đã lưu vẫn giữ, màn hình báo chưa gửi được như hiện nay, nhật ký không chứa mật khẩu tạm hay khóa API (QT-04, FIN-04 QT-41)"
    - "Đổi nhà cung cấp chỉ bằng cấu hình MAIL_PROVIDER; thiếu cấu hình bắt buộc của nhà cung cấp đã chọn thì backend không khởi động (security-backend: env)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "MailService gắn cứng nodemailer SMTP; chưa có interface chung cho nhà cung cấp"
      - "Chưa có adapter Resend (gói resend), chưa có MAIL_PROVIDER, RESEND_API_KEY trong env schema, .env.example, workflow deploy, file compose và docs/operations.md"
      - "Lỗi gửi chưa phân loại được lỗi thử lại được và lỗi không thử lại; chưa có khóa chống gửi trùng (idempotency) cho hàng đợi thông báo"
      - "Hạ tầng: chưa có tài khoản Resend, domain gửi đã xác minh, API key và secret trên GitHub environment dev"
    last_verified: 2026-12-16
```

## Open questions for PO

1. **(non-blocking) Email gửi từ địa chỉ và tên hiển thị nào?**
   Why it matters: domain này phải được xác minh trên Resend (SPF, DKIM, DMARC) trước khi kiểm trên dev; người nhận thấy tên này trong hộp thư.
   Best guess: `Finny <no-reply@finny.hoanlong.tech>`, một subdomain riêng để không ảnh hưởng uy tín gửi thư của domain chính.

2. **(non-blocking) Ai tạo tài khoản Resend, thêm bản ghi DNS và đặt API key vào GitHub environment dev?**
   Why it matters: tiêu chí trên dev chỉ kiểm được khi có ba thứ này; code và unit test làm được trước.
   Best guess: đội hạ tầng, theo mô tả "Đang bị chặn bởi" của TASK-1228.

Last synced: 2026-12-17
