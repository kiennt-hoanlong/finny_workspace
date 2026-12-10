# FIN-04 UC 4.3 Ngừng dùng và xóa kết nối

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Ngừng dùng và xóa kết nối

| Mục | Nội dung |
| --- | --- |
| Tên use case | Ngừng dùng và xóa kết nối |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Quản trị viên cần ngừng dùng kết nối không còn cần, dùng lại kết nối đã ngừng và xóa kết nối khai nhầm. Nhờ vậy danh sách gọn mà không mất lịch sử đã có. |
| Tác nhân | Người có quyền Xóa |
| Mô tả ngắn | **Người dùng** ngừng dùng **kết nối** không còn cần, dùng lại kết nối đã ngừng, hoặc xóa kết nối khai nhầm chưa từng được dùng. |
| Điều kiện kích hoạt | Người dùng có quyền Xóa trên FIN-04 FIN_Ket noi he thong, ở trang chi tiết kết nối. |
| Điều kiện trước | Người dùng có quyền Xóa trên FIN-04. Kết nối không phải kết nối Lark hay Email (QT-08, QT-39). **Pháp nhân** của kết nối đang hoạt động (QT-42). |
| Quy tắc áp dụng | QT-06, QT-07, QT-08, QT-30, QT-31, QT-34, QT-35, QT-36, QT-39, QT-42 |
| Kết quả | Kết nối chuyển Ngừng dùng, trở về Đang dùng, hoặc bị xóa nếu chưa từng được dùng. Mỗi lần đổi trạng thái hoặc xóa, Tổng giám đốc nhận **thông báo kiểm soát**. |
| Kết quả khi không thành công | Trạng thái và dữ liệu của kết nối giữ nguyên; hệ thống hiện lý do theo luồng ngoại lệ. |

**Wireframe: Trang chi tiết kết nối và hộp xác nhận ngừng dùng**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>TASKY-MDR · Tasky dự án Mindra <span class="wf-chip on">Đang dùng</span></h4>
      <small>Quản trị › Kết nối</small>
      <span class="wf-actions">
        <button class="wf-b">Chạy đồng bộ</button>
        <button class="wf-b">Kiểm tra kết nối</button>
        <button class="wf-b">Sửa</button>
        <button class="wf-b danger">Ngừng dùng</button> <b class="wf-n">1</b>
        <button class="wf-b danger">Xóa</button> <b class="wf-n">3</b> <b class="wf-n">3a</b>
      </span>
    </div>
    <div class="wf-tabs"><span class="on">Thông tin kết nối</span><span>Lịch sử đồng bộ</span><span>Liên kết mã</span><span>Lịch sử thay đổi</span></div>
    <div class="wf-kv">
      <div><span>Mã kết nối</span><b>TASKY-MDR</b></div>
      <div><span>Tên kết nối</span><b>Tasky dự án Mindra</b></div>
      <div><span>Loại hệ thống</span><b>Tasky</b></div>
      <div><span>Pháp nhân</span><b>Mindra</b></div>
      <div><span>Thiết lập kết nối</span><b>Địa chỉ hệ thống ngoài: https://tasky.example.com</b></div>
      <div><span>Loại dữ liệu đồng bộ và chiều</span><b>Dự án, Nhận về</b></div>
      <div><span>Lịch chạy</span><b>Hằng ngày 02:00</b></div>
      <div><span>Khóa truy cập</span><b>••••••••</b></div>
      <div><span>Trạng thái</span><b>Đang dùng</b></div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Ngừng dùng kết nối TASKY-MDR?</h5>
  <p>Lịch chạy của kết nối dừng từ lúc này. Lịch sử đồng bộ và liên kết mã vẫn tra cứu được.</p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger">Ngừng dùng</button></div>
</div>
<p class="wf-cap">Trạng thái: ngày 20/01/2027, quản trị viên vừa bấm Ngừng dùng và hệ thống hỏi xác nhận. Kết nối Ngừng dùng có nút Dùng lại. Trang chi tiết của kết nối Lark và Email không có nút Ngừng dùng và Xóa. Nếu bấm Xóa ở kết nối này thì hiện "Kết nối đã có 17 lượt đồng bộ, 12 liên kết mã, không xóa được. Hãy ngừng dùng kết nối nếu không còn cần" (3a). Ở kết nối chưa từng dùng, bấm Xóa thì hộp xác nhận hỏi "Xóa kết nối TYGIA-MDR? Kết nối bị xóa hẳn, không lấy lại được" với nút "Không" và nút đỏ "Xóa". Nút Ngừng dùng, Xóa tô đỏ theo FIN-01 mục 6 dòng 18.</p>
```

**Luồng chính**

1. Người dùng bấm "Ngừng dùng". Hệ thống hỏi xác nhận, chuyển trạng thái sang Ngừng dùng. **Lịch chạy** của kết nối dừng từ lúc này. Hệ thống ghi nhật ký, hiện "Đã ngừng dùng kết nối TYGIA-NH" và gửi thông báo kiểm soát cho Tổng giám đốc (QT-36).
2. Người dùng bấm "Dùng lại" trên kết nối Ngừng dùng thì trạng thái trở về Đang dùng, lịch chạy tiếp tục từ lần kế tiếp. Hệ thống ghi nhật ký, hiện "Đã dùng lại kết nối TYGIA-NH" và gửi thông báo kiểm soát cho Tổng giám đốc (QT-36).
3. Người dùng bấm "Xóa". Hệ thống kiểm tra kết nối thỏa cả bốn điều: <br>- Chưa có **lượt đồng bộ** nào. <br>- Chưa có **liên kết mã** nào. <br>- Chưa có **đợt chuyển sổ MISA** nào. <br>- Chưa được **ngân hàng lấy tỷ giá** nào chọn. <br>Thỏa cả bốn thì hệ thống hỏi "Xóa kết nối TYGIA-MDR? Kết nối bị xóa hẳn, không lấy lại được" với nút "Không" và nút đỏ "Xóa". Người dùng bấm "Xóa" thì hệ thống xóa kết nối, ghi nhật ký và hiện "Đã xóa kết nối TYGIA-MDR". Hệ thống gửi thông báo kiểm soát theo QT-36 b, nêu mã, tên, loại, phạm vi của kết nối, người xóa, lúc xóa (QT-36 a).

**Luồng ngoại lệ**

- 1a. Kết nối đang có lượt đồng bộ Chờ chạy hoặc Đang chạy: hiện "Kết nối đang có lượt đồng bộ chưa xong. Hãy đợi lượt kết thúc", không đổi trạng thái.
- 1b. Kết nối là kết nối Lark hoặc Email: trang chi tiết không có nút "Ngừng dùng" và "Xóa", vì mọi **thông báo** đi qua hai kết nối này (QT-08, QT-39). Yêu cầu ngừng dùng hoặc xóa gửi lên không qua màn hình thì bị chặn với "Kết nối LARK không ngừng dùng, không xóa được. Hãy sửa kết nối nếu cần".
- 1d. Kết nối riêng của công ty Ngừng hoạt động: không có nút "Ngừng dùng", "Dùng lại", "Xóa" (QT-42).
- 1c. Kết nối đang được ngân hàng lấy tỷ giá chọn: hộp xác nhận hiện thêm cảnh báo "Có 2 ngân hàng đang lấy tỷ giá qua kết nối này. Ngừng dùng thì tỷ giá của các ngân hàng đó phải nhập tay hoặc nhập từ tệp". Hệ thống vẫn cho ngừng (QT-34).
- 3a. Kết nối đã được dùng: hiện "Kết nối đã có 17 lượt đồng bộ, 12 liên kết mã, không xóa được. Hãy ngừng dùng kết nối nếu không còn cần", không xóa (QT-07). Kết nối đang được ngân hàng lấy tỷ giá chọn thì câu này nêu thêm số ngân hàng. Ví dụ: "Kết nối đã có 1 lượt đồng bộ, đang được 2 ngân hàng lấy tỷ giá dùng, không xóa được. Hãy ngừng dùng kết nối nếu không còn cần".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | TYGIA-NH dùng chung, ở trạng thái Đang dùng | Quản trị viên bấm "Ngừng dùng" và xác nhận | Tổng giám đốc Hoàn Long và Giám đốc Mindra đều nhận thông báo kiểm soát qua Lark và email (QT-36) |
| 2 | Kế toán trưởng chỉ có quyền Xem trên FIN-04 | Mở trang chi tiết TASKY-MDR | Không có nút "Ngừng dùng", "Dùng lại", "Xóa". Kiểm cùng FIN-01 FIN_Quan tri va phan quyen |
| 3 | TYGIA-MDR riêng của Mindra, tạo ngày 05/01/2027, chưa từng dùng | Quản trị viên xóa ngày 07/01/2027 | Giám đốc Mindra nhận thông báo kiểm soát qua Lark và email. Báo cáo ngoại lệ tháng 01/2027 của Mindra có cả dòng tạo lẫn dòng xóa (QT-36) |

