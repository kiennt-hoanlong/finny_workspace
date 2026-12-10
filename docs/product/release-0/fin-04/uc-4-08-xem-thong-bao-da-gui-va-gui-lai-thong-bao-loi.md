# FIN-04 UC 4.8 Xem thông báo đã gửi và gửi lại thông báo lỗi

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.8 Xem thông báo đã gửi và gửi lại thông báo lỗi

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem thông báo đã gửi và gửi lại thông báo lỗi |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Quản trị viên cần xem thông báo đã gửi và kết quả gửi, để biết tin có tới người nhận không. Khi nguyên nhân lỗi đã được xử lý, quản trị viên cần gửi lại để người nhận vẫn nhận được tin. Mọi người có quyền Xem trên FIN-04 thấy mọi nhóm thông báo của công ty mình có quyền Xem, kể cả nhóm Bảo mật. Lý do: tin không có số tiền, không có mật khẩu (QT-22, QT-41). Đây là chủ ý, không phải lỗi phân quyền. |
| Tác nhân | Người có quyền Xem (xem); Người có quyền Sửa (**gửi lại**) |
| Mô tả ngắn | **Người dùng** kiểm tra Finny đã gửi những **thông báo** nào, tới ai, qua kênh nào, có tới nơi không. Sau khi xử lý nguyên nhân, người dùng gửi lại thông báo Gửi lỗi. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-04 FIN_Ket noi he thong, chọn "Quản trị › Kết nối › Thông báo đã gửi". |
| Điều kiện trước | Người dùng có quyền Xem trên FIN-04. Gửi lại cần thêm quyền Sửa. |
| Quy tắc áp dụng | QT-20, QT-21, QT-24, QT-28, QT-29, QT-31, QT-35, QT-41 |
| Kết quả | Danh sách thông báo khớp điều kiện lọc; thông báo gửi lại thành công chuyển Đã gửi. |
| Kết quả khi không thành công | Thông báo giữ Gửi lỗi, lý do được cập nhật theo lần gửi mới. Không có quyền Xem: menu không có mục Kết nối. Mở thẳng địa chỉ trang thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên", không hiện dữ liệu, ghi một dòng nhật ký truy cập loại Bị từ chối (FIN-01 mục 6 dòng 11). |

**Wireframe: Thông báo đã gửi**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Thông báo đã gửi</h4>
      <small>Quản trị › Kết nối › Thông báo đã gửi</small>
    </div>
    <div class="wf-tabs"><span>Kết nối</span><span>Lịch sử đồng bộ</span><span class="on">Thông báo đã gửi</span></div>
    <div class="wf-row">
      <span class="wf-in search ph">Tìm theo tiêu đề</span> <b class="wf-n">3</b>
      <span class="wf-in sel">Người nhận: Tất cả</span>
      <span class="wf-in sel">Pháp nhân: Tất cả</span>
      <span class="wf-in sel">Nhóm thông báo: Tất cả</span>
      <span class="wf-in sel">Kênh gửi: Tất cả</span>
      <span class="wf-in sel">Trạng thái gửi: Gửi lỗi</span>
      <span class="wf-in date ph">Khoảng ngày tạo</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>☐</th><th>Thời điểm tạo</th><th>Người nhận</th><th>Pháp nhân</th><th>Nhóm thông báo, tiêu đề</th><th>Kênh gửi</th><th>Trạng thái gửi</th><th>Giờ gửi</th><th>Thời điểm đã đọc</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>☑</td><td>14/01/2027 23:05</td><td>Kế toán trưởng</td><td>Hoàn Long</td><td>Việc cần xử lý · Đối soát số dư ngày 14/01/2027 có chênh lệch</td><td>Lark <b class="wf-n">2</b></td><td><span class="wf-chip warn">Gửi lỗi</span> <button class="wf-b">Gửi lại</button> <b class="wf-n">5</b></td><td></td><td></td></tr>
      </tbody>
    </table>
    <div class="wf-pager">1–1 / 1 ‹ ›</div> <b class="wf-n">1</b>
    <div class="wf-foot"><button class="wf-b">Gửi lại các dòng đã chọn</button> <b class="wf-n">5a</b></div>
    <div class="wf-card">
      <h5>Chi tiết thông báo <b class="wf-n">4</b></h5>
      <div class="wf-kv">
        <div><span>Nội dung</span><b>Đối soát số dư của Hoàn Long có lệch ở kỳ 01/2027. Mở Finny để xem chi tiết.</b></div>
        <div><span>Bản ghi liên quan</span><b>Lượt đối soát số dư ngày 14/01/2027</b></div>
        <div><span>Kênh gửi</span><b>Lark</b></div>
        <div><span>Số lần tự gửi lại</span><b>3</b></div>
        <div><span>Lý do gửi lỗi</span><b>Không tìm thấy tài khoản Lark của người nhận</b></div>
        <div><span>Đã nhận qua kênh khác</span><b>Người nhận đã nhận qua Email lúc 23:20 14/01/2027</b></div>
      </div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Gửi lại thông báo?</h5>
  <p>Người nhận đã nhận tin này qua Email. Vẫn gửi lại qua Lark?</p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Gửi lại</button></div>
</div>
<p class="wf-cap">Trạng thái: sáng 15/01/2027, quản trị viên đang làm việc ở Hoàn Long; hệ thống đã tự gửi lại 3 lần nhưng vẫn lỗi; bản email gửi bù đã tới lúc 23:20; Kế toán trưởng đã tự liên kết tài khoản Lark; quản trị viên lọc Trạng thái gửi: Gửi lỗi, mở chi tiết thông báo, bấm Gửi lại và hệ thống hỏi xác nhận vì người nhận đã nhận qua Email (QT-28.3 d).</p>
```

**Luồng chính**

1. Hệ thống hiện bảng thông báo, mới nhất ở trên, 50 dòng mỗi trang. Chỉ hiện thông báo của các công ty mà người dùng có quyền Xem trên FIN-04, cộng thông báo dùng chung (QT-31 e).
2. Mỗi dòng hiện: thời điểm tạo, người nhận, công ty, **nhóm thông báo**, tiêu đề, **kênh gửi**, **trạng thái gửi**, giờ gửi, **thời điểm đã đọc**.
3. Người dùng tìm theo tiêu đề và chọn bộ lọc: người nhận, công ty, nhóm thông báo, kênh gửi, trạng thái gửi, khoảng ngày (lọc theo thời điểm tạo).
4. Người dùng bấm một dòng. Hệ thống hiện chi tiết theo Bảng 4.7, gồm nội dung, **bản ghi** liên quan, kênh gửi, mã tin nhắn hoặc lý do gửi lỗi. Người nhận đã nhận cùng sự kiện qua kênh khác thì chi tiết hiện thêm, ví dụ "Người nhận đã nhận qua Email lúc 23:20 14/01/2027" (Bảng 4.7 trường 18).
5. Với thông báo Gửi lỗi, người có quyền Sửa bấm "Gửi lại". Dòng đã nhận qua kênh khác thì hệ thống hỏi "Người nhận đã nhận tin này qua Email. Vẫn gửi lại qua Lark?" với nút "Không" và "Gửi lại" (QT-28.3 d). Muốn gửi nhiều dòng, người dùng đánh dấu các dòng Gửi lỗi rồi bấm "Gửi lại các dòng đã chọn"; hộp xác nhận nêu số dòng đã nhận qua kênh khác (QT-28.3 e).
6. Hệ thống gửi lại với nguyên nội dung cũ: kênh Lark như bước 3 đến 6 của 4.7, kênh Email như bước 8 của 4.7. Thành công thì thông báo chuyển Đã gửi, ghi giờ gửi và mã tin nhắn, hiện "Đã gửi lại thông báo" (QT-28). Gửi nhiều dòng thì mỗi dòng theo bước này, xong hiện kết quả chung, ví dụ "Đã gửi lại 8 thông báo, 1 thông báo vẫn lỗi".

**Luồng ngoại lệ**

- 1a. Không có thông báo nào khớp ô tìm và bộ lọc: hiện "Không có thông báo nào khớp điều kiện tìm". Chưa lọc thì danh sách luôn có thư mật khẩu tạm gửi lúc cài đặt (QT-41).
- 5a. Thông báo đang Chờ gửi hoặc Đã gửi: không có nút "Gửi lại", không đánh dấu được để gửi nhiều dòng. Email có mật khẩu tạm cũng không đánh dấu được.
- 5b. Email có mật khẩu tạm: không có nút "Gửi lại"; chi tiết hiện nội dung "Đã gửi mật khẩu tạm". Muốn gửi lại thì **quản trị viên** cấp lại mật khẩu tạm ở FIN-01 FIN_Quan tri va phan quyen (QT-41).
- 6a. Gửi lại vẫn lỗi: thông báo giữ trạng thái Gửi lỗi, lý do được cập nhật theo lần gửi mới. Hệ thống hiện "Gửi lại không thành công: Không tìm thấy tài khoản Lark của người nhận. Hãy xử lý nguyên nhân rồi gửi lại".
- Màn hình không có nút sửa nội dung hay xóa thông báo với bất kỳ quyền nào (QT-29). Người nhận không có màn hình xem lại thông báo của mình trong Finny (QT-20).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kế toán trưởng chỉ có quyền Xem trên FIN-04 | Xem thông báo Gửi lỗi ở bước 14 của mục 5 | Không có nút "Gửi lại". Kiểm cùng FIN-01 FIN_Quan tri va phan quyen |

