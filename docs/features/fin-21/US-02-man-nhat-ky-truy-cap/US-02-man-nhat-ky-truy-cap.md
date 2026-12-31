```yaml
user_story:
  id: US-02-man-nhat-ky-truy-cap
  group: fin-21
  title: "Màn Nhật ký truy cập: danh sách, mười ô lọc và chi tiết một dòng nhật ký"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/02-tra-cuu-nhat-ky.md@9fdb4da, FIN-21-UC-02; 01-ghi-nhat-ky.md@9fdb4da, bảng Dữ liệu của một dòng nhật ký; 00-tong-quan.md@9fdb4da, Yêu cầu chung dòng 1, 6, 7"
    rules: "quy-tac.md@9fdb4da, mục Quyền xem và xuất nhật ký; mục Nội dung của một dòng nhật ký; mục Nhật ký chỉ ghi thêm và thời hạn lưu (QT-05, QT-06, QT-09, QT-10, QT-11, QT-12)"
    sequence: "BA không vẽ biểu đồ cho UC-02; vẽ ở /plan"
    figma: "file 7PUbmoUj7hNky7AcbRKt8d, page FIN-21 (page ghi đã chuyển sang file Finny R0 ngày 23/12, chưa có mã file mới): 1667:211141, 1665:68151, 1665:68824, 1665:68947, 1665:69030, 1665:69077, 1665:69225, 1764:447034, 1777:66966, 1777:69457"
  tasky: TASK-1536
  in_scope: "UC-02 bước 1 đến 5, A1, A2, E1 đến E5; ở bước 6 chỉ nút 'Mở bản ghi' (A3, A4). Mục 'Nhật ký' của menu Quản trị, chữ xám cho quản trị viên. Danh sách chỉ xếp theo thời gian, mới nhất ở trên, không sắp xếp theo từng cột (chủ dự án chốt 31/12/2026); chỉ mục database cho từng ô lọc."
  out_of_scope: "Nút 'Xem lịch sử bản ghi' và khung lịch sử bên phải (US-04). Nút 'Xuất Excel' (US-03). Bốn mục còn lại của menu Quản trị (US-09, US-11, US-15, US-12)."
  depends_on: [US-01-ghi-nhat-ky-phan-con-thieu, FIN-01 US-01-nhat-ky-truy-cap, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Người có quyền Xem trên FIN-21 mở Quản trị, Nhật ký thấy các dòng của 7 ngày gần nhất theo giờ Việt Nam, mới nhất ở trên, 50 dòng mỗi trang, bảy cột, cột Thao tác là nhãn và sáu thao tác dùng nhãn cảnh báo (bước 1, 2)"
    - "Mười ô lọc đúng bảng Điều kiện lọc nhật ký; ô chọn lọc ngay, ô gõ lọc khi Enter hoặc rời ô; 'Xóa lọc' về 7 ngày; ô Số thứ tự có số thì bỏ qua các ô khác; dưới bộ lọc có dòng chữ xám (bước 3, 4; bảng dòng 1 đến 10)"
    - "Điều kiện lọc sai thì không lọc, giữ kết quả cũ kèm câu 'Kết quả của lần lọc trước': từ ngày sau đến ngày, ô ngày trống, ngày sai định dạng, số thứ tự không hợp lệ; không dòng nào khớp hiện câu E4 (E2, E3, E4; bảng dòng 7, 8, 9)"
    - "Chỉ thấy dòng của pháp nhân mình có quyền Xem trên FIN-21 và dòng Dùng chung; lọc một pháp nhân ra cả dòng có pháp nhân đó trong Pháp nhân liên quan; số thứ tự của dòng không được thấy hiện câu E4 (A1; QT-10 c, d)"
    - "Bấm một dòng mở chi tiết đủ các trường của bảng Dữ liệu của một dòng nhật ký và bảng so sánh, trường đổi được tô nổi, góc khung ghi 'Không sửa, không xóa được'; dòng Thêm, Xóa, Đăng nhập theo A2; số cá nhân chỉ hiện 4 chữ số cuối, không có nút Hiện (bước 5, A2; QT-11 c, d, e)"
    - "Thiếu quyền Xem ở phân hệ của dòng thì phần giá trị trước, sau bị ẩn và hiện MSG-CHUNG-56, thông tin khác vẫn hiện; 'Mở bản ghi' mờ kèm câu khi rê chuột nếu thiếu quyền Xem bản ghi, không hiện nếu bản ghi đã xóa (E5, A3, A4; QT-11 a, b)"
    - "Người thiếu quyền Xem trên FIN-21 không thấy mục Nhật ký; mở thẳng đường dẫn thì hiện đúng câu theo người thường hoặc quản trị viên, dưới câu của quản trị viên có liên kết 'Về trang Người dùng', và ghi một dòng Bị từ chối; pháp nhân ngừng hoạt động vẫn xem được; không route nào sửa hoặc xóa dòng nhật ký (E1; QT-06)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có route đọc nhật ký, chưa có feature và trang ở frontend, chưa có đường dẫn và mục menu; `navigation.ts` đang ghi FIN-21 vào menu khi có màn đầu tiên."
      - "`audit_logs` chưa có chỉ mục cho `occurredAt`, `action`, `module`, `source` đứng riêng; cần chỉ mục cho từng ô lọc."
      - "Số cá nhân trong giá trị trước, sau đang lưu mã hóa (DEC-002); phần đọc phải đổi sang dạng che 4 chữ số cuối."
      - "Tên tiếng Việt của loại đối tượng và của trường: mới có bảng cho sáu loại ở `record-history.rules.ts`."
      - "FIN-01 US-16 đang đưa người thiếu quyền về Trang chủ; UC-02 E1 ghi hiện câu tại chỗ: /plan đối chiếu với các bản sửa bug của US-16 trước khi đổi."
    last_verified: 2026-12-30
```

## Open questions for PO

1. **(non-blocking) Issue #131 ở finny-tai-lieu-ba: tên tiếng Việt của loại đối tượng và của từng trường lấy theo nguồn nào.**
   Why it matters: QC so chữ từng tên ở cột Loại đối tượng, ô lọc và bảng so sánh.
   Best guess: lấy đúng nhãn trên màn hình của phân hệ gốc.
