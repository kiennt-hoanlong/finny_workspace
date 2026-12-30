```yaml
user_story:
  id: US-18-lenh-quan-tri-giao-quyen-va-mat-khau-tam
  group: fin-01
  title: "Lệnh quản trị dựng sẵn: cấp lại mật khẩu tạm, giao quyền quản trị, gán vai trò Tổng giám đốc theo văn bản"
  status: DONE
  sources:
    rules: "finny-tai-lieu-ba docs/r0-fin-01.md, commit fe308564 (v3.34): QT-08 c, QT-10, QT-11, QT-16.3 a, QT-27, QT-38, QT-43.4, QT-43.7 b, QT-45.1, QT-45.3 d, QT-48, QT-48a, QT-48b; Bảng 3.3a, Bảng 3.4. Nhật ký: FIN-21 dòng 3a"
    figma: "không có màn hình trong story này"
  tasky: "chưa có task"
  in_scope: "Ba việc của lệnh quản trị sau việc mở khóa (US-15): cấp lại mật khẩu tạm, giao quyền quản trị (kể cả thêm tài khoản và khóa quản trị viên cũ đã nghỉ việc), gán vai trò Tổng giám đốc; ngoại lệ 3e và các vế còn lại của 3f."
  out_of_scope: "Đổi email theo văn bản (việc thứ năm của QT-48a c): chưa làm. Kênh Lark (FIN-04). Kiểm người ký có đúng là Tổng giám đốc: như US-15."
  depends_on: [US-15-lenh-quan-tri-mo-khoa-theo-van-ban, US-08-vai-tro-ma-tran-quyen-va-ra-soat]
  acceptance_criteria:
    - "Hai mươi lần chạy QC yêu cầu ngày 2026-12-30 (TC-569, TC-596 đến TC-606, TC-1054, TC-1155 đến TC-1158, TC-1294) ra đúng câu của Bảng 3.4 theo đúng thứ tự; lần dừng không đổi gì (Bảng 3.4)"
    - "Cấp lại mật khẩu tạm: mật khẩu cũ hết dùng, mọi phiên kết thúc, khóa tạm được gỡ, mật khẩu mới chỉ đi qua email (bước 4, QT-04, QT-05 h, QT-07)"
    - "Giao quyền quản trị: gán vai trò Quản trị ở từng pháp nhân, kể cả pháp nhân ngừng hoạt động; gỡ đúng các vai trò ghi trong văn bản; người chưa có tài khoản thì thêm tài khoản và gửi mật khẩu tạm; khóa tài khoản còn mở của quản trị viên cũ đã nghỉ việc, không khóa người vắng mặt dài (bước 4, QT-48b e f g)"
    - "Gán Tổng giám đốc: ở từng pháp nhân, không cần điều kiện về quản trị viên (QT-48 d)"
    - "Mọi phiên của người được đổi vai trò kết thúc; mỗi thay đổi có dòng nhật ký mang người chạy và văn bản; mọi Tổng giám đốc đang hoạt động nhận thông báo kiểm soát (bước 4, 5, QT-48b d)"
    - "Hai lệnh chạy cùng lúc cho một người thì đúng một lệnh thành công; lỗi giữa chừng thì không đổi gì (Bảng 3.4, QT-11a)"
```

## Open questions for PO

Ba điểm dưới đây đặc tả chưa ghi. **Người dùng duyệt ngày 2026-12-30, làm theo đề xuất, không tạo issue BA.** Điều kiện nằm ở `role-job.rules.ts`.

1. **(đã chốt) Một lệnh vướng nhiều ngoại lệ thì báo câu nào trước?** Thiếu thông tin, trùng người, số văn bản đã dùng, dữ liệu sai (3f), còn quản trị viên (3d), xung đột vai trò (3e).
2. **(đã chốt) "Quản trị viên cũ đã nghỉ việc" là ai?** Người đã nghỉ việc (QT-43.4) còn giữ vai trò Quản trị ở pháp nhân trong văn bản và tài khoản còn mở.
3. **(đã chốt) Gán Tổng giám đốc có được ghi kèm vai trò cần gỡ không?** Có.

Hai điểm làm theo cách gần nhất với phần đã chốt ở US-15, chưa hỏi riêng:

- Vai trò cần gỡ mà người được giao không giữ: dừng với câu "Người được giao không giữ vai trò Kế toán tại Mindra. Hãy kiểm tra lại văn bản".
- Cấp lại mật khẩu tạm cho người không giữ vai trò Quản trị ở pháp nhân trong văn bản: dừng với câu của US-15.

Last synced: 2026-12-30
