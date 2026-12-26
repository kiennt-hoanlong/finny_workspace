```yaml
user_story:
  id: US-06-quan-ly-nguoi-dung
  group: fin-01
  title: "Quản lý người dùng: danh sách, thêm, sửa, cấp lại mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm và khóa khẩn"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md, docs/product/release-0/fin-01/uc-4-05-khoa-va-mo-khoa-nguoi-dung.md"
    sequence: "docs/product/release-0/fin-01/sequences.md#5-tạo-tài-khoản-tới-lần-đăng-nhập-đầu, #6-khóa-khóa-khẩn-và-mở-khóa, #12-sửa-người-dùng-cấp-lại-mật-khẩu-tạm-gỡ-khóa-tạm"
    rules: "FIN-01 QT-01, QT-02, QT-03b, QT-04, QT-05 h, QT-07, QT-09, QT-10, QT-10a, QT-11, QT-19, QT-31.3, QT-34, QT-46; Bảng 3.3a, 3.3d, 3.6, 3.7, 3.8, 4.4"
    figma: "382:920, 382:1101"
  tasky: TASK-1135, TASK-1144, TASK-1369
  in_scope: "UC 4.4 (xem danh sách, thêm, sửa kể cả đổi email, cấp lại mật khẩu tạm) và UC 4.5 (khóa tay, mở khóa, gỡ khóa tạm, khóa khẩn), mọi nhánh ngoại lệ trừ phần ghi ở out_of_scope. Cả backend và frontend: trang Người dùng, trang chi tiết, biểu mẫu thêm và sửa. Thay các route /users của bộ khung (đang nhận mật khẩu và vai trò kiểu cũ từ người tạo). Bổ sung theo đặc tả v2.39 (TASK-1144): Phần màn hình Người dùng của TASK-1144: câu hỏi xác nhận Cấp mật khẩu tạm và Mở khóa; Gỡ khóa tạm không hỏi; sau Khóa khẩn trang chi tiết giữ nguyên; chữ gợi ý ô Pháp nhân mặc định; câu khóa tạm ở trang chi tiết lấy số lần theo cấu hình. Bổ sung TASK-1369 (đặc tả ngày 2026-12-25, Bảng 4.4 dòng 4): ô Pháp nhân mặc định ở biểu mẫu Sửa luôn có lựa chọn trống ở đầu danh sách, để trống rồi lưu được (H27)."
  out_of_scope: "Gán vai trò và nút 'Gán vai trò' sau khi tạo (US-08). Tự khóa khi nghỉ việc và ghi nhận làm việc lại (US-09). Tin Lark cho Nhân sự và phần 'người giữ quỹ' của 5a (FIN-04, FIN-02). Số bước duyệt đang chờ trong hộp xác nhận (Release 1). Báo cáo cuối tháng. Lệnh khôi phục QT-48. Khóa cứng QT-31.5, QT-31.6 của vai trò Quản trị. Giữ họ tên lúc ghi trong nhật ký khi đổi họ tên (v2.39, Bảng 4.4 dòng 2): hoãn tới khi gộp US-07, làm cùng màn hình Lịch sử thay đổi, theo quyết định của chủ dự án ngày 2026-12-10."
  depends_on: [US-03-kiem-quyen-va-chuyen-phap-nhan, US-04-cai-dat-ban-dau-va-thong-bao, US-05-doi-mat-khau-va-ho-so-cua-toi]
  acceptance_criteria:
    - "Danh sách: người có quyền Xem trên FIN-01 thấy người dùng với phòng ban và vai trò tại pháp nhân đang làm việc, trạng thái Đang hoạt động, Tạm khóa hoặc Đã khóa; tìm theo họ tên hoặc email, lọc theo phòng ban, vai trò, trạng thái; nút Thêm, Sửa, Cấp mật khẩu tạm, Khóa chỉ hiện với người có đúng ô quyền (Bảng 3.8, QT-31.3, C1b)"
    - "Thêm (Chính, 3a đến 3d): tạo tài khoản không có mật khẩu do người tạo đặt, gửi mật khẩu tạm 24 giờ tới email mới, ghi nhật ký, báo ngay Tổng giám đốc Hoàn Long, hiện câu báo ở bước 5; dữ liệu sai thì báo mọi trường sai cùng lúc, email đã có tài khoản thì kèm liên kết tới tài khoản đó"
    - "Sửa (biểu đồ 12, 3e): lưu họ tên, số điện thoại, pháp nhân mặc định kèm nhật ký; đổi email của người khác phải nhập lại mật khẩu, rồi kết thúc mọi phiên của người đó, xóa khóa tạm, gửi email bảo mật tới cả địa chỉ cũ và mới, cấp mật khẩu tạm mới nếu cái cũ còn hạn; không đổi được email của người giữ vai trò Tổng giám đốc, Kế toán trưởng, Kế toán; hai người sửa cùng lúc thì người lưu sau bị từ chối"
    - "Cấp lại mật khẩu tạm (C1a, C1c): sau khi nhập lại mật khẩu, hệ thống gửi mật khẩu tạm mới, gỡ khóa tạm, kết thúc mọi phiên của người đó, ghi nhật ký; không làm được trên tài khoản Đã khóa và trên tài khoản của chính mình"
    - "Khóa tay (biểu đồ 6, 1a đến 1c, 2a, 2b, 5a): không khóa được chính mình và không khóa được quản trị viên hoặc Tổng giám đốc đang hoạt động cuối cùng của một pháp nhân, kiểm lại ngay lúc ghi; khóa xong thì mọi phiên kết thúc, khóa tạm bị xóa, chủ tài khoản nhận email bảo mật, câu báo nêu số phiên đã kết thúc và nơi người đó đang đứng tên kế toán trưởng, người đại diện, trưởng phòng; không có chức năng xóa người dùng"
    - "Mở khóa và gỡ khóa tạm (M1a, M1b): mở khóa cần nhập lại mật khẩu, đưa tài khoản về Đang hoạt động và gửi mật khẩu tạm mới, bị từ chối khi chủ tài khoản đã nghỉ việc; gỡ khóa tạm bỏ mọi khóa tạm của email ở mọi IP để đăng nhập lại được ngay"
    - "Khóa khẩn (K1a, QT-10a): Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào thấy và mở được tài khoản của người giữ vai trò Quản trị, khóa ngay sau khi nhập lại mật khẩu mà không cần ô quyền và không bị chặn bởi quy tắc người cuối cùng; mọi phiên kết thúc và Tổng giám đốc của mọi pháp nhân nhận thông báo"
    - "Thông báo kiểm soát (QT-04 h, Bảng 3.3a): cấp lại mật khẩu tạm, mở khóa, khóa tay hoặc đổi email của người giữ một trong bảy vai trò Gửi ngay thì Tổng giám đốc nhận tin ngay, không gửi cho chính người bị tác động"
    - "v2.39 4.4, 4.5: Cấp mật khẩu tạm và Mở khóa hỏi đúng câu v2.39 nêu tên và email; Gỡ khóa tạm làm ngay không hỏi; Khóa khẩn xong trang chi tiết giữ nguyên, nhãn Đã khóa, nút Khóa khẩn biến mất (4.4 cấp lại bước 1, 4.5 M1, G1, K2)"
    - "v2.39 Bảng 4.4 dòng 4: ô Pháp nhân mặc định để trống khi tạo, chữ gợi ý nói hệ thống tự điền ở lần gán vai trò đầu tiên"
    - "v2.39 QT-05: câu khóa tạm ở trang chi tiết người dùng nêu số lần theo cấu hình, không viết cứng (QT-05 b)"
    - "TASK-1369, Bảng 4.4 dòng 4: ô Pháp nhân mặc định ở biểu mẫu Sửa luôn có lựa chọn trống ở đầu danh sách; để trống rồi lưu thì hợp lệ, có dòng nhật ký (H27)"
    - "TASK-1369, QT-08 c: gán vai trò cho người chưa giữ vai trò ở pháp nhân nào thì pháp nhân của lần gán đó thành pháp nhân mặc định, trong cùng giao dịch, có dòng nhật ký; người đang giữ vai trò thì không đổi (H28, E10 đến E12, R18)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Route /users hiện tại là của bộ khung: tạo tài khoản với mật khẩu và vai trò kiểu cũ do người gọi gửi, không có khóa, mở khóa, cấp lại mật khẩu tạm"
      - "Chưa có danh sách theo pháp nhân đang làm việc (phòng ban, vai trò, trạng thái Tạm khóa), tìm và lọc"
      - "Chưa có kiểm người cuối cùng (QT-11), đổi email kèm lịch sử email, khóa khẩn"
      - "Mẫu thông báo mới chỉ có ba loại; thiếu tài khoản mới, khóa, mở khóa, đổi email, khóa khẩn"
      - "Frontend chưa có màn hình Người dùng nào"
      - "v2.39: câu hỏi xác nhận Cấp mật khẩu tạm, Mở khóa và chữ gợi ý pháp nhân mặc định còn theo bản cũ; câu khóa tạm ở trang chi tiết viết cứng 5 lần"
    last_verified: 2026-12-10
```

## Open questions for PO

1. **(non-blocking) Thông báo kiểm soát gửi qua kênh nào khi chưa có Lark?**
   Why it matters: đặc tả ghi "Lark và email kiểm soát"; FIN-04 chưa làm.
   Best guess: chỉ gửi email, như US-04 đã làm với thông báo cấp lại mật khẩu tạm.
2. **(đã chốt 2026-12-10) Email mật khẩu tạm gửi thất bại khi tạo tài khoản thì xử lý thế nào?**
   Theo FIN-04 QT-41: không tự gửi lại; quản trị viên cấp lại mật khẩu tạm. (Phương án hàng đợi Redis định buổi sáng đã bỏ.)

3. **(non-blocking) Chữ gợi ý chính xác của ô Pháp nhân mặc định là gì?**
   Why it matters: v2.39 đổi ý (tự điền ở lần gán vai trò đầu tiên) nhưng không ghi chữ gợi ý nguyên văn.
   Best guess: "Tự điền ở lần gán vai trò đầu tiên".

Last synced: 2026-12-26
