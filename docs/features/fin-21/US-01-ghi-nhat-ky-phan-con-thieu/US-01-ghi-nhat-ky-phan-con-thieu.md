```yaml
user_story:
  id: US-01-ghi-nhat-ky-phan-con-thieu
  group: fin-21
  title: "Ghi nhật ký: bổ sung phần còn thiếu so với đặc tả mới để màn Nhật ký đọc đủ"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/01-ghi-nhat-ky.md@9fdb4da, FIN-21-UC-01 bước 1 đến 7, A1 đến A10, E1, bảng Dữ liệu của một dòng nhật ký"
    rules: "quy-tac.md@9fdb4da, mục Việc nào được ghi nhật ký; mục Danh sách thao tác được ghi nhật ký (STT 1 đến 25); mục Nội dung của một dòng nhật ký; mục Quyền xem và xuất nhật ký, dòng Số bị che (QT-01 đến QT-09, QT-34, QT-41)"
    sequence: "01-ghi-nhat-ky.md@9fdb4da, biểu đồ luồng của BA"
    figma: "không có màn hình"
  tasky: TASK-1535
  in_scope: "Đối chiếu từng dòng của Danh sách thao tác (19 thao tác) và từng trường của bảng Dữ liệu của một dòng nhật ký với nơi ghi hiện có; bổ sung chỗ thiếu: thao tác Đăng xuất (STT 24), loại đối tượng của dòng không gắn bản ghi, trường 3a, nguồn. Số cá nhân trong giá trị trước, sau đọc ra ở dạng che 4 chữ số cuối. Câu E1 ở mọi màn ghi."
  out_of_scope: "Kiểm chuỗi hằng đêm, xóa theo hạn lưu, khôi phục sao lưu (US-13). Dòng nhật ký của việc trên tệp (US-06 đến US-10). Thao tác In của báo cáo ngoại lệ (US-15). Màn hình xem (US-02)."
  depends_on: [FIN-01 US-01-nhat-ky-truy-cap]
  acceptance_criteria:
    - "Mỗi thao tác của Danh sách thao tác được ghi nhật ký mà phân hệ đã có trong code sinh đúng một dòng với đúng tên thao tác, giá trị trước và giá trị sau như cột của bảng; thao tác của phần chưa có code ghi vào bảng đối chiếu kèm nơi nhận (bước 3, 4; QT-01, QT-05)"
    - "Bấm Đăng xuất ghi một dòng Đăng xuất, Dùng chung, loại đối tượng 'Tài khoản người dùng', không có bản ghi bị tác động (STT 24; dòng Loại đối tượng của dòng không gắn bản ghi)"
    - "Dòng Đăng nhập, Khóa tạm, Xuất, In, Xóa theo hạn lưu, Bị từ chối ghi loại đối tượng và pháp nhân đúng bảng Dữ liệu của một dòng nhật ký, dòng 2 và 6 (bảng dòng 2, 6; QT-07)"
    - "Sửa bút toán đã ghi sổ, đổi chính sách, xác nhận chênh lệch, mở lại kỳ ghi bằng thao tác riêng, không ghi bằng Sửa; sửa bút toán đã ghi sổ thêm đúng một dòng, không có dòng Ghi sổ mới (A3, A4, A5; Quy tắc theo tình huống)"
    - "Giá trị trước, sau không bao giờ có mật khẩu, mã phiên, thông tin xác thực; số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương, số của đối tác Cá nhân và số tài khoản nguồn tiền đọc ra chỉ còn 4 chữ số cuối (bước 4; QT-34; dòng Số bị che)"
    - "Không ghi được dòng nhật ký thì cả thao tác bị hủy, dữ liệu không đổi và màn hình hiện câu E1; yêu cầu sửa hoặc xóa dòng nhật ký gửi thẳng bị từ chối (E1; QT-03, QT-06)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "`EAuditAction` chưa có Đăng xuất; có thêm các giá trị đặc tả mới không nhắc (UNPOST, REVERSE, APPROVE, LEDGER_MISMATCH, JOB_FAILED): giữ nguyên, không gỡ, /plan quyết tên hiển thị."
      - "Giá trị cá nhân đang lưu mã hóa (DEC-002) thay vì lưu ở dạng che như dòng Số bị che: giữ cách lưu, che ở lúc đọc; ghi vào Quyết định kỹ thuật để chủ dự án duyệt."
      - "Khoảng 148 nơi gọi `record` và 26 nơi gọi `recordRejection`: cần một bảng đối chiếu thao tác với nơi gọi, lập ở /plan."
      - "Câu E1 đã có mã `AUDIT_LOG_WRITE_FAILED` và case H10, H11 của FIN-01 TC-01; kiểm các màn FIN-02, FIN-03, FIN-13 có hiện đúng câu."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
