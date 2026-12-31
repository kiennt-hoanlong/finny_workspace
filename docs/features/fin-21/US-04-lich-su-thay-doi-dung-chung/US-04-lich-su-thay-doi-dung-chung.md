```yaml
user_story:
  id: US-04-lich-su-thay-doi-dung-chung
  group: fin-21
  title: "Lịch sử thay đổi của một bản ghi: dòng thời gian dùng chung, bảng so sánh, mở từ màn Nhật ký"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da, FIN-21-UC-03; 02-tra-cuu-nhat-ky.md@9fdb4da, bước 6, A4"
    rules: "quy-tac.md@9fdb4da, mục Lịch sử thay đổi của bản ghi; mục Quyền xem và xuất nhật ký; mục Nhật ký của việc trên tệp, dòng Thao tác và loại đối tượng (QT-12, QT-11, QT-08, QT-09, QT-35)"
    sequence: "BA không vẽ biểu đồ cho UC-03; vẽ ở /plan"
    figma: "FIN-01 823:12096, 824:15244, 739:103059 (khung lịch sử đã vẽ, issue #129); /plan tra thêm page FIN-21"
  tasky: TASK-1538
  in_scope: "UC-03 bước 1 đến 4, A1, A2, A3, E1, E2, E3 cho phần dùng chung: service đọc ba nhóm dòng, thành phần dòng thời gian, bảng so sánh của một mốc. UC-02 bước 6: nút 'Xem lịch sử bản ghi' và khung bên phải ở màn Nhật ký, kể cả bản ghi đã xóa. Áp ngay cho sáu loại đã có lịch sử: người dùng, vai trò, pháp nhân, phòng ban, hồ sơ nhân viên, tài khoản kế toán (màn tài khoản chưa hiện)."
  out_of_scope: "Đối tác, bút toán, kỳ kế toán, nguồn tiền, năm tài chính và các loại còn lại (US-05, danh sách chờ issue #130). Mốc 'Gắn tệp', 'Sửa tệp', 'Gỡ tệp' của đối tác (US-06, US-08)."
  depends_on: [US-02-man-nhat-ky-truy-cap, FIN-01 US-06-quan-ly-nguoi-dung, FIN-01 US-07-phap-nhan-va-phong-ban, FIN-01 US-08-vai-tro-ma-tran-quyen-va-ra-soat, FIN-01 US-09-ho-so-nhan-vien-va-nghi-viec]
  acceptance_criteria:
    - "Dòng thời gian gồm dòng của bản ghi, của bản ghi con và dòng Liên kết tệp, chỉ các thao tác làm đổi dữ liệu; dòng Hiện, Bị từ chối, Xuất, Đăng nhập, Khóa tạm không có; mốc của bản ghi con ghi tên bản ghi con (bước 1)"
    - "Mốc mới nhất ở trên, mỗi mốc hiện thời điểm, người thao tác, thao tác và tóm tắt 'tên trường: giá trị trước thành giá trị sau'; mốc dưới cùng là Thêm; việc hệ thống tự chạy ghi 'Hệ thống' (bước 2, 4, A2; QT-08 a)"
    - "Hai ô Từ ngày, Đến ngày không bắt buộc: trống cả hai hiện tất cả, một ô lọc một phía, từ ngày sau đến ngày hoặc ngày sai thì không lọc và hiện đúng câu; quá 20 mốc thì có 'Xem thêm' mỗi lần 20 mốc, đổi khoảng ngày thì về 20 mốc đầu (bước 2, A1, E1, E2)"
    - "Bấm một mốc mở bảng so sánh đầy đủ; số đã che vẫn che ở tóm tắt và ở bảng so sánh, không có nút Hiện; địa chỉ IP, thiết bị, mã truy vết không hiện ở dòng thời gian với bất kỳ ai (bước 3; phần Quy tắc)"
    - "Thiếu quyền Xem ở phân hệ của mốc, tại pháp nhân của mốc: mốc vẫn hiện, phần giá trị hiện MSG-CHUNG-56, đúng cả khi mở từ trang chi tiết lẫn từ màn Nhật ký (E3; QT-11 a, b)"
    - "Người có quyền Xem bản ghi thấy phần Lịch sử thay đổi trong trang chi tiết mà không cần quyền trên FIN-21; người không có thì phần này không hiện và route từ chối; quản trị viên xem được lịch sử bản ghi của FIN-01, phần khóa cứng thì không (QT-12)"
    - "Ở màn Nhật ký, 'Xem lịch sử bản ghi' mở khung bên phải có nút 'Đóng'; bản ghi đã xóa hiện câu A3 và mốc trên cùng là Xóa kèm toàn bộ giá trị trước khi xóa (UC-02 bước 6, A4; UC-03 A3; QT-09)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "`RecordHistoryService.findPage` và `RecordHistoryPanel` đã có 20 mốc, 'Xem thêm', khoảng ngày; chưa có bảng so sánh của một mốc, chưa gom dòng Liên kết tệp, chưa có lối mở theo loại đối tượng và mã bản ghi từ màn Nhật ký."
      - "Chưa có nhánh cho bản ghi đã xóa: service hiện đi từ bản ghi còn tồn tại."
      - "Quyền xem giá trị theo phân hệ của từng mốc chưa xét riêng từng mốc."
      - "Sửa chỗ dùng chung nên phải chạy lại case lịch sử của TASK-1358, TASK-1384 ở năm màn FIN-01."
    last_verified: 2026-12-30
```

## Open questions for PO

1. **(non-blocking) Issue #130 ở finny-tai-lieu-ba: Release 0 phải có phần Lịch sử thay đổi ở những loại bản ghi nào.**
   Why it matters: quyết định danh sách màn của US-05; story này chỉ làm phần dùng chung và sáu loại đã có.
   Best guess: các loại đặc tả nêu tên, thêm nguồn tiền và năm tài chính.
2. **(non-blocking) Issue #131 ở finny-tai-lieu-ba: tên tiếng Việt của từng trường.**
   Why it matters: chữ ở tóm tắt mốc và bảng so sánh.
   Best guess: nhãn trên màn hình của phân hệ gốc.
