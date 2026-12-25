```yaml
user_story:
  id: US-12-de-nghi-cho-toi-duyet
  group: fin-01
  title: "Đề nghị chờ tôi duyệt gộp cả yêu cầu đổi mã đối tác: danh sách, bộ lọc, số ở menu tài khoản và ô trang chủ"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 (25/12/2026, mới hơn bản chép ở docs/product): dòng 742 (UC 4.2, mô tả ngắn: mục menu, số cạnh tên), dòng 684 (UC 4.1 bước 6: ô trang chủ), dòng 1409 (UC 4.8, luồng xác nhận bước 1)"
    rules: "r0-fin-01.md dòng 642 (Bảng 3.8: cột, lọc, sắp xếp), dòng 622 (chia trang 50), dòng 626 (câu trống), dòng 306 (QT-44.7 b, f); r0-fin-03.md dòng 187 (QT-24.2 f, g), dòng 1205 (UC 4.10 bước 4), dòng 1216 (3d)"
    sequence: "không có biểu đồ tuần tự cho mục này; hai nguồn dữ liệu đã có ở fin-01 US-09 và fin-03 US-05"
    figma: "739:84235 (danh sách), 736:362217 (menu tài khoản), theo ghi chú của US-09; chưa mở lại Figma ở story này"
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

1. **(non-blocking) UC 4.1 bước 6 dẫn tới "4.2 bước 7", nhưng UC 4.2 không có bước 7 (luồng xem hồ sơ và luồng đổi mật khẩu đều có 4 bước). Ô trang chủ mở màn hình nào?**
   Why it matters: đây là chỗ duy nhất nói bấm ô thì đi đâu.
   Best guess: mở danh sách "Đề nghị chờ tôi duyệt" mà mục menu tài khoản mở (mô tả ngắn của 4.2 và Bảng 3.8).

2. **(non-blocking) Đặc tả ghi số hiện "cạnh tên ở góc phải trên cùng", ví dụ "Trưởng bộ phận nhân sự (2) ▾". Thanh trên cùng hiện chỉ có nút tròn ghi chữ cái đầu, không có tên. Số đặt ở đâu?**
   Why it matters: tiêu chí về số ở nút tài khoản cần một chỗ hiện được design chấp nhận; thêm tên vào thanh trên cùng là đổi design.
   Best guess: số hiện thành huy hiệu nhỏ trên nút tài khoản và trong tên đọc của nút; ở đầu menu, tên ghi kèm "(3)". Design muốn khác thì chỉ đổi phần hiển thị.

3. **(non-blocking) Đang lọc mà không dòng nào khớp (ví dụ lọc "Đổi tài khoản nhận lương" khi chỉ có yêu cầu đổi mã) thì hiện câu nào?**
   Why it matters: Bảng 3.8 chỉ cho danh sách này câu "Không có đề nghị nào chờ bạn duyệt"; hiện câu đó khi vẫn còn đề nghị loại khác là sai sự thật.
   Best guess: hiện "Không có dòng nào khớp điều kiện tìm, lọc" như các danh sách khác của FIN-01.

4. **(non-blocking) Yêu cầu đổi mã của pháp nhân đang ngừng hoạt động có nằm trong danh sách và trong con số không?**
   Why it matters: Bảng 3.8 có nhãn "Đang ngừng hoạt động" cho dòng như vậy, còn QT-24.2 g nói không ai quyết định được yêu cầu đó. Máy chủ đổi mã hiện bỏ các yêu cầu này khỏi danh sách (fin-03 US-05, case H08 đã PASS theo cách đó); máy chủ lương vẫn trả nhưng không cho biết pháp nhân đã ngừng.
   Best guess: có hiện kèm nhãn và được đếm, người duyệt mở ra thấy câu của UC 4.10 4f. Việc này cần sửa API nên làm ở task riêng; story này giữ nguyên dữ liệu hai API đang trả.

Last synced: 2026-12-25
