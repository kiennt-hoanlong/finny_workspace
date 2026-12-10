```yaml
user_story:
  id: US-04-cai-dat-ban-dau-va-thong-bao
  group: fin-01
  title: "Cài đặt ban đầu (công ty, phòng ban, tài khoản, vai trò, ma trận quyền) và gửi email bảo mật, thông báo kiểm soát"
  status: DONE
  sources:
    sequence: "docs/product/release-0/fin-01/sequences.md#20-cài-đặt-ban-đầu-và-lệnh-khôi-phục"
    rules: "FIN-01 QT-04 a c, QT-46.1, QT-46.5, QT-46.7, QT-47.1 đến QT-47.6; FIN-04 QT-28.1, QT-41 (docs/product/release-0/fin-04/rules.md); Bảng 3.3a (dòng cấp lại mật khẩu tạm), Bảng 3.3d (dòng mật khẩu tạm và khóa tạm), Bảng 3.5 trong rules.md; Bảng 4.11c trong uc-4-11-cau-hinh-vai-tro-va-ma-tran-quyen.md"
    figma: "không có màn hình trong story này"
  tasky: TASK-1133
  in_scope: "Khối 'Cài đặt ban đầu' của biểu đồ 20: lệnh cài đặt chạy ngoài giao diện, kể cả bước gửi lại mật khẩu tạm (QT-47.3 g h). Gửi tin qua email ngay sau khi thay đổi đã lưu, cho hai loại tin đã có nơi phát sinh: mật khẩu tạm và khóa tạm (email bảo mật), cấp lại mật khẩu tạm (thông báo kiểm soát)."
  out_of_scope: "Khối 'Lệnh khôi phục' của biểu đồ 20 (QT-48, US-09). Kênh Lark (FIN-04; story này chỉ gửi email). Các dòng khác của Bảng 3.3a và 3.3d: story của việc phát sinh tự xếp tin (đổi mật khẩu US-05; khóa, đổi email US-06; gán vai trò, ma trận US-08; nghỉ việc, tài khoản lương, việc chạy nền hỏng US-09). Email '20 lần nhập sai trong 1 giờ' (US-09). Báo cáo cuối tháng (FIN-21). Hàng FIN-07 của ma trận (Release 3)."
  depends_on: [US-01-nhat-ky-truy-cap, US-02-dang-nhap-va-dang-xuat, US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Chạy lệnh cài đặt trên database trống tạo đúng hai công ty, tám phòng ban có trưởng phòng, tám tài khoản kèm tám hồ sơ nhân viên, vai trò của từng người và ma trận quyền nạp sẵn; mã, họ tên, email lấy từ tệp dữ liệu công ty cung cấp (QT-47.1 đến QT-47.4, Bảng 3.5, Bảng 4.11c)"
    - "Mỗi bản ghi nạp sẵn có một dòng nhật ký Thêm với nguồn Cài đặt và không có người thao tác; lệnh hỏng giữa chừng thì không bản ghi nào và không dòng nhật ký nào được lưu (QT-47.6 b)"
    - "Chạy lệnh lần thứ hai không tạo thêm, không sửa và không gửi lại gì (QT-47.6 a)"
    - "Xong cài đặt, tám tài khoản nhận email mật khẩu tạm có hạn 24 giờ theo mẫu của Bảng 3.3d; đăng nhập bằng mật khẩu đó được và bị buộc đổi mật khẩu; mật khẩu tạm không được lưu ở đâu ngoài email, gửi lỗi thì không tự gửi lại (QT-47.3 f, QT-04, FIN-04 QT-41)"
    - "Bước gửi lại cấp mật khẩu tạm mới cho một quản trị viên chưa từng đăng nhập, ghi nhật ký kèm họ tên người chạy và gửi thông báo kiểm soát cho Tổng giám đốc; với người đã từng đăng nhập thì lệnh dừng, kể cả khi người đó đăng nhập đúng lúc lệnh đang chạy; email mật khẩu hoặc thông báo không gửi được thì script báo rõ và thoát với mã lỗi (QT-47.3 g h i)"
    - "Tin trong hàng chờ được gửi qua email đúng người nhận và đúng mẫu: email bảo mật luôn tới chủ tài khoản; thông báo kiểm soát không gửi cho chính người được nói tới và có người nhận thay theo thứ tự quy định (QT-46.5, QT-46.7)"
    - "Gửi tin không làm chậm hay làm hỏng thao tác gây ra tin; gửi lỗi thì tự gửi lại tối đa 3 lần cách nhau 5 phút, vẫn lỗi thì giữ trạng thái Gửi lỗi và không chặn các tin khác; tin không thể gửi được (không có người nhận, nội dung hỏng) không được gửi lại (QT-46.1, FIN-04 QT-28.1)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có lệnh cài đặt; seed hiện tại chỉ tạo một tài khoản ADMIN kiểu cũ và sản phẩm mẫu"
      - "Chưa có phần gửi tin; tin khóa tạm của US-02 mới chỉ được ghi vào `notification_outbox`"
      - "Chưa có chỗ sinh mật khẩu tạm và mẫu email"
      - "Tệp dữ liệu thật (mã, họ tên, email của tám người, mã phòng ban) chưa có; repo chỉ giữ được tệp mẫu theo Bảng 3.5"
    last_verified: 2026-12-09
```

## Open questions for PO

1. **(non-blocking) Dữ liệu thật của tám người và mã phòng ban lấy ở đâu?**
   Why it matters: QT-47.2 c và QT-47.3 e nói mã, họ tên, email do công ty cung cấp khi nạp; không được đưa dữ liệu thật vào repo.
   Best guess: lệnh nhận đường dẫn một tệp dữ liệu; repo có tệp mẫu theo Bảng 3.5 để chạy ở máy dev và trong test. Khi đưa vào dùng, bạn đưa tệp thật cho người chạy lệnh.

2. **(non-blocking) Thông báo kiểm soát gửi qua kênh nào khi chưa có Lark?**
   Why it matters: QT-46.1 nói gửi qua Lark và email; kết nối Lark thuộc FIN-04, làm sau FIN-01.
   Best guess: story này gửi email; kênh Lark cắm thêm khi FIN-04 có kết nối.

3. **(non-blocking) Tài khoản seed cũ `admin@finny.local` và sản phẩm mẫu có giữ không?**
   Why it matters: sau cài đặt, tám tài khoản thật thay vai trò của tài khoản seed; tài khoản seed mang quyền ADMIN kiểu cũ, chỉ còn tác dụng với module sản phẩm mẫu.
   Best guess: lệnh cài đặt không đụng tới tài khoản seed và sản phẩm mẫu; seed cũ vẫn dùng được ở máy dev.

Last synced: 2026-12-09
