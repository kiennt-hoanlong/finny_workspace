```yaml
user_story:
  id: US-12-de-nghi-cho-toi-duyet
  group: fin-01
  title: "Đề nghị chờ tôi duyệt gộp cả yêu cầu đổi mã đối tác: danh sách, bộ lọc, số ở menu tài khoản và ô trang chủ"
  status: IN_PROGRESS
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 (25/12/2026, mới hơn bản chép ở docs/product): dòng 742 (UC 4.2, mô tả ngắn: mục menu, số cạnh tên), dòng 684 (UC 4.1 bước 6: ô trang chủ), dòng 1409 (UC 4.8, luồng xác nhận bước 1)"
    rules: "r0-fin-01.md dòng 642 (Bảng 3.8: cột, lọc, sắp xếp), dòng 622 (chia trang 50), dòng 626 (câu trống), dòng 306 (QT-44.7 b, f); r0-fin-03.md dòng 187 (QT-24.2 f, g), dòng 1205 (UC 4.10 bước 4), dòng 1216 (3d)"
    sequence: "không có biểu đồ tuần tự cho mục này; hai nguồn dữ liệu đã có ở fin-01 US-09 và fin-03 US-05"
    figma: "739:84235 (danh sách), 736:362217 (menu tài khoản), đã mở lại ngày 2026-12-25"
  tasky: TASK-1319
  in_scope: "Sửa lỗi QC báo: Tổng giám đốc Hoàn Long có 3 yêu cầu đổi mã đối tác đang chờ nhưng danh sách báo không có, menu tài khoản không có số, trang chủ không có ô. Chỉ làm ở frontend, gộp đúng hai loại: đề nghị đổi tài khoản nhận lương và yêu cầu đổi mã đối tác. PR 1: danh sách gộp, lọc Loại và Pháp nhân, chia trang 50, số ở mục menu và ở nút tài khoản. PR 2 (sau khi PR của TASK-1312 vào develop): ô 'Đề nghị chờ tôi duyệt (N)' ở trang chủ."
  out_of_scope: "(1) Chỉ hiện mục menu cho Kế toán trưởng, Tổng giám đốc, Trưởng bộ phận nhân sự: phiên đăng nhập không trả vai trò, cần quyết định về quyền và API, chủ dự án chưa chốt; mục vẫn hiện với mọi người như hiện nay. (2) Người xác nhận đề nghị lương theo quy tắc mới (Trưởng bộ phận nhân sự) và chữ 'xác nhận' thay 'duyệt': TASK-1289, TASK-1290. (3) Nhãn và bộ lọc 'Thiếu tệp': TASK-1289, TASK-1290. (4) Nhãn 'Đang ngừng hoạt động': API đổi mã bỏ yêu cầu của pháp nhân ngừng hoạt động, API lương không trả trạng thái pháp nhân; cần sửa API (câu hỏi 4). (5) Sắp theo tiêu đề cột (QT-29 f): chờ design, như US-10. (6) Xác nhận của Tổng giám đốc (FIN-21 4.9): màn hình khác, không gộp. (7) Mọi thay đổi API, quyền, schema, migration."
  depends_on: [US-09-ho-so-nhan-vien-va-nghi-viec, fin-03/US-05-doi-ma-doi-tac]
  acceptance_criteria:
    - "Danh sách hiện mọi đề nghị đổi tài khoản nhận lương và yêu cầu đổi mã đối tác đang tới lượt người xem, ở mọi pháp nhân; mỗi dòng có loại, pháp nhân, người gửi, thời điểm gửi, số ngày đã chờ; dòng lương thêm mã và họ tên nhân viên, dòng đổi mã thêm mã hiện tại và mã mới; cũ nhất ở trên, không phân biệt loại (Bảng 3.8)"
    - "Số ngày đã chờ của hai loại tính cùng một cách: số ngày lịch theo giờ Việt Nam kể từ ngày gửi (Số ngày, QT-44.7 b)"
    - "Bấm dòng đổi mã thì mở trang yêu cầu đổi mã, bấm dòng lương thì mở hộp duyệt đề nghị lương đang có; không cần ô quyền, không cần đổi pháp nhân đang làm việc; quyết định xong thì dòng rời danh sách và các con số giảm theo (QT-24.2 f, QT-44.7 f, UC 4.10 bước 5, UC 4.10 3d)"
    - "Bộ lọc Loại có đủ hai loại và bộ lọc Pháp nhân lọc trên danh sách gộp; danh sách chia trang 50 dòng; con số không đổi theo bộ lọc (Lọc loại, Lọc pháp nhân, Trang 50)"
    - "Mục 'Đề nghị chờ tôi duyệt' ở menu tài khoản kèm tổng số đề nghị của hai loại; số đó cũng hiện ở nút tài khoản góc phải trên cùng (UC 4.2)"
    - "Không có đề nghị nào ở cả hai loại thì danh sách hiện câu trống của Bảng 3.8 và không con số nào hiện (Câu trống)"
    - "Một trong hai nguồn chưa tải xong hoặc tải lỗi thì không hiện câu trống và không hiện con số như thể đã đủ; danh sách hiện phần tải được, báo nguồn chưa tải được và cho thử lại (Nguồn chậm, Nguồn lỗi; yêu cầu của TASK-1319, đặc tả không nêu)"
    - "PR 2: trang chủ có ô 'Đề nghị chờ tôi duyệt (N)', N là tổng số của hai loại; bấm thì mở danh sách; không có đề nghị thì không có ô (UC 4.1 bước 6)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Danh sách và mục menu chỉ đọc đề nghị đổi tài khoản nhận lương; API và hook 'yêu cầu đổi mã chờ tôi duyệt' đã có nhưng chưa màn hình nào dùng"
      - "Bộ lọc Loại chỉ có lựa chọn 'Tất cả'; danh sách chưa chia trang; bộ lọc chưa nằm trên URL"
      - "Dòng yêu cầu đổi mã không có sẵn số ngày đã chờ; hai API gọi tên pháp nhân khác nhau khi pháp nhân có tên ngắn (API lương trả tên ngắn, API đổi mã trả tên đầy đủ)"
      - "Nút tài khoản chỉ có chữ cái đầu của tên, chưa có chỗ hiện số (câu hỏi 2)"
      - "Trang chủ chưa có ô nào; khung ô dùng chung đang làm ở TASK-1312, chưa vào develop"
    last_verified: 2026-12-25
```

## Open questions for PO

Bốn câu đều non-blocking, đã tạo issue ở `finny-tai-lieu-ba` ngày 2026-12-25. BA đã trả lời #117, #118, #119 cùng ngày; #116 chưa có trả lời.

1. Issue #116: UC 4.1 bước 6 dẫn tới "4.2 bước 7" không tồn tại. Ô trang chủ mở danh sách "Đề nghị chờ tôi duyệt".
2. Issue #117: thanh trên cùng không có tên để đặt số cạnh tên. Làm theo Figma: huy hiệu số đỏ trên nút tài khoản (739:84235), đầu menu chỉ ghi tên (736:362217); tên đọc của nút có số.
3. Issue #118: câu hiện khi đang lọc mà không có dòng nào khớp. Hiện "Không có dòng nào khớp điều kiện tìm, lọc".
4. Issue #119: yêu cầu đổi mã của pháp nhân đang ngừng hoạt động có hiện và được đếm không. BA chọn: hiện kèm nhãn "Đang ngừng hoạt động" và có đếm, làm ở task riêng do BA tạo; story này giữ dữ liệu hai API đang trả.

Last synced: 2026-12-25
