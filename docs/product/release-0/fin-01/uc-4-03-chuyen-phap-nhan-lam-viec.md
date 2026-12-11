# FIN-01 UC 4.3 Chuyển pháp nhân làm việc

> Chép từ đặc tả FIN-01 v2.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-10. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Chuyển pháp nhân làm việc

**Chuẩn tham chiếu:** **ISO/IEC 27001**, **nguyên tắc ít quyền nhất**: **quyền** tính theo **pháp nhân đang làm việc** (mục 2.3, thủ tục 4).

**Giống MISA:** **MISA** cũng cho chọn dữ liệu kế toán (đơn vị) đang làm việc ngay trên thanh trên cùng, không phải đăng nhập lại.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Chuyển pháp nhân làm việc |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Người có vai trò ở cả hai công ty, như Kế toán trưởng, cần chuyển qua lại giữa hai công ty. Nhờ vậy người đó làm việc trên sổ của cả hai mà không phải đăng nhập lại. |
| Tác nhân | **Người dùng** |
| Mô tả ngắn | Người dùng làm việc ở nhiều **pháp nhân** chuyển qua lại giữa các pháp nhân mà không phải đăng nhập lại. |
| Điều kiện kích hoạt | Người dùng bấm vào tên **pháp nhân đang làm việc** trên thanh trên cùng. |
| Điều kiện trước | Người dùng đã đăng nhập và giữ **vai trò** ở ít nhất một pháp nhân, kể cả pháp nhân ngừng hoạt động. Người chỉ có một pháp nhân chỉ thấy tên pháp nhân, không chọn được (1a). <br>Chọn được khi có vai trò ở từ hai pháp nhân, kể cả pháp nhân ngừng hoạt động. Pháp nhân ngừng hoạt động chỉ để xem (QT-16.2). |
| Quy tắc áp dụng | QT-08, QT-16, QT-26 |
| Kết quả | Phiên ghi pháp nhân đang làm việc mới. <br>Mọi màn hình hiện dữ liệu và **quyền** theo pháp nhân đó. |
| Kết quả khi không thành công | Giữ nguyên pháp nhân đang làm việc. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Danh sách chọn pháp nhân làm việc trên thanh trên cùng**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long ▾ <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-card">
      <h5>Chuyển pháp nhân làm việc <b class="wf-n">1</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Mã</th><th>Pháp nhân</th><th></th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>HL</td><td>Hoàn Long</td><td><span class="wf-chip on">Pháp nhân đang làm việc</span></td></tr>
          <tr><td>MDR</td><td>Mindra <b class="wf-n">2</b></td><td></td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-head">
      <h4>Trang chủ <b class="wf-n">3</b></h4>
      <small>Hoàn Long</small>
    </div>
    <p>Trang chủ, menu và quyền hiện theo vai trò của người dùng tại pháp nhân đang làm việc.</p>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 1, Kế toán trưởng giữ vai trò ở cả Hoàn Long và Mindra, đang làm việc ở Hoàn Long.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách pháp nhân người dùng chọn được theo QT-08, đánh dấu pháp nhân đang làm việc. Pháp nhân ngừng hoạt động có nhãn Đang ngừng hoạt động (QT-16.2).
2. Người dùng chọn một pháp nhân khác.
3. Hệ thống ghi pháp nhân mới vào phiên, tải lại trang chủ, menu và quyền theo **vai trò** của người dùng tại pháp nhân mới (QT-26).

**Luồng ngoại lệ**

1. 1a. Người dùng chỉ có vai trò ở một pháp nhân, tính cả pháp nhân ngừng hoạt động: tên pháp nhân hiện dạng chữ, không bấm được.
2. 2a. Người dùng đang nhập dở một biểu mẫu chưa lưu: hệ thống hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn chuyển pháp nhân?" với hai nút "Ở lại" và "Vẫn chuyển". Chọn "Ở lại" thì không chuyển. Chọn "Vẫn chuyển" thì bỏ dữ liệu đang nhập và chuyển.
3. 3a. Vai trò của người dùng tại pháp nhân vừa chọn đã bị gỡ: hiện "Bạn không còn quyền làm việc ở pháp nhân này. Hãy chọn pháp nhân khác", giữ nguyên pháp nhân đang làm việc và cập nhật lại danh sách.
4. 3b. Người dùng mở Finny ở nhiều tab và chuyển pháp nhân ở một tab: mọi yêu cầu ghi mang theo pháp nhân đang làm việc lúc mở biểu mẫu (QT-08). Ở tab cũ, lúc bấm lưu mà pháp nhân đã khác, hệ thống không lưu gì và hiện "Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang".
5. 3c. Pháp nhân vừa chọn đang ngừng hoạt động: hệ thống vẫn chuyển. Thanh trên cùng có nhãn Đang ngừng hoạt động, mọi nút ghi bị ẩn trừ bốn việc ở QT-16.3, và hiện "Mindra đang ngừng hoạt động. Bạn chỉ xem được, không ghi được" (QT-16.2).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận nhân sự giữ Nhân sự, Quản lý, Người lập phiếu ở Hoàn Long; chỉ giữ Nhân sự ở Mindra | Chuyển sang Mindra, rồi chuyển về Hoàn Long | Ở Mindra chỉ có quyền của vai trò Nhân sự: menu không có mục của FIN-03 FIN_Danh ba doi tac.<br>Về Hoàn Long thì mục này có lại (QT-26) |

