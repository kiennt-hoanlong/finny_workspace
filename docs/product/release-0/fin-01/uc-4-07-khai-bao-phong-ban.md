# FIN-01 UC 4.7 Khai báo phòng ban

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.
>
> Cập nhật 2026-12-25 (TASK-1353): luồng chính bước 3, 4, ngoại lệ 3f (nối sau 3e, 3e giữ bản cũ) và dòng 6 của Bảng 4.7 chép lại từ `finny-tai-lieu-ba/docs/r0-fin-01.md` @5f69317. Câu "Đổi Phòng ban cha cũng gửi như bước 3" ở bước 4 nằm trong đoạn chép nhưng chưa làm (ngoài phạm vi TASK-1353). Wireframe biểu mẫu chưa có ô "Là Bộ phận Nhân sự". Phần còn lại vẫn theo bản cũ.

### 4.7 Khai báo phòng ban

**Chuẩn tham chiếu:** quy chế tổ chức nội bộ (mục 2.3, thủ tục 5).

**Giống MISA:** **MISA** cũng khai báo cơ cấu tổ chức dạng cây. Khác: Finny ghi **trưởng phòng** để tính phạm vi xem số liệu của **vai trò** Quản lý (QT-26).

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo phòng ban |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Trưởng bộ phận nhân sự cần dựng **cây phòng ban** của từng công ty, có trưởng phòng, để chứng từ và chi phí ghi đúng phòng ban. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | Người có **quyền** ở hàng FIN-01-HR tại **pháp nhân** (**nạp sẵn**: **Nhân sự**): Tạo (thêm), Sửa (sửa), Xóa (ngừng dùng, dùng lại, xóa). Vai trò khác nạp sẵn chỉ xem (QT-40). |
| Mô tả ngắn | Người giữ vai trò Nhân sự dựng **cây phòng ban** của từng **pháp nhân** và chọn **trưởng phòng**. |
| Điều kiện kích hoạt | Người có quyền Xem ở hàng FIN-01-HR tại **pháp nhân đang làm việc** chọn menu "Quản trị", mục "Phòng ban". |
| Điều kiện trước | Người thao tác đã đăng nhập, pháp nhân đang làm việc **đang hoạt động**, có ô quyền ở hàng FIN-01-HR tại đó. <br>Pháp nhân đang làm việc ngừng hoạt động thì chỉ xem (QT-16.2). |
| Quy tắc áp dụng | QT-17, QT-20, QT-26, QT-31.6, QT-32, QT-33, QT-34, QT-46. |
| Kết quả | **Phòng ban** được lưu trong cây phòng ban của pháp nhân đang làm việc, trạng thái Đang dùng. |
| Kết quả khi không thành công | Phòng ban giữ nguyên. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Màn hình Phòng ban và hộp thoại Thêm phòng ban**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Trưởng bộ phận nhân sự ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span class="on">Phòng ban</span><span>Nhân viên</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Phòng ban</h4>
        <small>Cây phòng ban của Mindra <b class="wf-n">1</b></small>
        <span class="wf-actions">
          <button class="wf-b">Sửa</button> <b class="wf-n">4</b>
          <button class="wf-b">Ngừng dùng</button> <b class="wf-n">5</b>
          <button class="wf-b danger">Xóa</button> <b class="wf-n">6</b>
          <button class="wf-b">Lịch sử thay đổi</button> <b class="wf-n">7</b>
          <button class="wf-b primary">Thêm phòng ban</button> <b class="wf-n">2</b>
        </span>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th>Mã</th><th>Tên</th><th>Trưởng phòng</th><th>Số nhân viên</th><th>Trạng thái</th></tr>
        </thead>
        <tbody>
          <tr><td>PT</td><td>Bộ phận Phát triển</td><td></td><td class="num">0</td><td><span class="wf-chip on">Đang dùng</span></td></tr>
          <tr class="sel"><td>QC</td><td>Bộ phận QC</td><td></td><td class="num">0</td><td><span class="wf-chip on">Đang dùng</span></td></tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm phòng ban</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Pháp nhân <i>*</i></label><span class="wf-in ro">Mindra</span></div>
    <div class="wf-f"><label>Mã phòng ban <i>*</i></label><span class="wf-in err">QC</span><small class="wf-err">Mã phòng ban đã được dùng trong pháp nhân này. Hãy chọn mã khác</small> <b class="wf-n">3b</b></div>
    <div class="wf-f full"><label>Tên phòng ban <i>*</i></label><span class="wf-in">Nhóm Kiểm thử tự động</span></div>
    <div class="wf-f"><label>Phòng ban cha</label><span class="wf-in sel">Bộ phận QC</span></div>
    <div class="wf-f"><label>Trưởng phòng</label><span class="wf-in sel ph">Chọn người có hồ sơ Đang làm việc ở Mindra, đã nối tài khoản</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: ngày 05/01/2027, bước 7 của ví dụ xuyên suốt (mục 5). Mindra vừa có hai phòng ban QC và PT, chưa đặt trưởng phòng, chưa có nhân viên; trưởng bộ phận nhân sự, người giữ vai trò Nhân sự, bấm Lưu khi mã QC đã có ở Mindra (bước 3b). Các nút Sửa, Ngừng dùng, Xóa, Lịch sử thay đổi áp dụng cho dòng đang chọn. Người chỉ có quyền Xem chỉ thấy nút Lịch sử thay đổi; chỗ các nút khác hiện chữ xám "Chỉ người giữ vai trò Nhân sự thêm, sửa được" (bước 6b).</p>
```

**Luồng chính**

1. Hệ thống hiện cây phòng ban của pháp nhân đang làm việc: mã, tên, trưởng phòng, số nhân viên (chỉ đếm hồ sơ Đang làm việc), trạng thái. Cây sắp theo mã phòng ban trong từng cấp.
2. Người có quyền Tạo bấm "Thêm phòng ban", nhập thông tin theo Bảng 4.7, bấm "Lưu".
3. Hệ thống kiểm tra dữ liệu (các bước 3a đến 3f), báo mọi trường sai cùng một lần. Hợp lệ thì hệ thống lưu phòng ban vào pháp nhân đang làm việc và hiện câu ở Bảng 3.6. Có chọn trưởng phòng, hoặc có đánh dấu "Là Bộ phận Nhân sự", thì hệ thống **gửi ngay** **thông báo kiểm soát** cho **Tổng giám đốc** của pháp nhân (QT-17, QT-17 h, Bảng 3.3a).
4. Người có quyền Sửa bấm "Sửa" để đổi thông tin, trừ mã phòng ban chỉ xem (QT-17). Hệ thống kiểm tra như bước 3, chỉ kiểm các ô vừa đổi giá trị, lưu. Đổi trưởng phòng, hoặc bỏ trống ô Trưởng phòng đang có người, thì gửi thông báo kiểm soát như bước 3 (QT-17, Bảng 3.3a). Đặt hoặc bỏ dấu "Là Bộ phận Nhân sự" cũng gửi như bước 3 (QT-17 h). Đổi Phòng ban cha cũng gửi như bước 3 (QT-17 e, Bảng 3.3a).
5. Người có quyền Xóa bấm "Ngừng dùng" hoặc "Dùng lại" (QT-20, bước 5a, 5b). Hệ thống lưu và ghi nhật ký truy cập.
6. Người có quyền Xóa bấm "Xóa" với phòng ban tạo nhầm. Hệ thống kiểm tra QT-20 rồi hỏi "Xóa phòng ban Bộ phận QC? Việc này không hoàn tác được". Người đó xác nhận thì hệ thống xóa.
7. Người có quyền Xem chọn một phòng ban trên cây, bấm "Lịch sử thay đổi" để xem các lần sửa, kể cả đổi trưởng phòng (QT-34, Bảng 3.8).

**Luồng ngoại lệ**

1. 3a. Thiếu mã hoặc tên: đánh dấu đỏ trường thiếu, hiện "Chưa nhập Tên phòng ban. Hãy nhập đủ các trường bắt buộc", không lưu.
2. 3b. Mã đã có trong pháp nhân đang làm việc: hiện "Mã phòng ban đã được dùng trong pháp nhân này. Hãy chọn mã khác", không lưu (QT-17).
3. 3c. Phòng ban cha tạo vòng, hoặc đang Ngừng dùng: phòng ban Ngừng dùng không có trong danh sách chọn. Nếu yêu cầu vẫn gửi tới, hoặc chọn tạo vòng, hiện "Phòng ban cha không hợp lệ vì tạo vòng lặp trong cây phòng ban hoặc đang ngừng dùng. Hãy chọn phòng ban khác", không lưu (QT-17).
4. 3d. Trưởng phòng không đạt QT-17: người đó không có trong danh sách chọn. Nếu yêu cầu vẫn gửi tới, hệ thống báo theo nguyên nhân, không lưu. Không có hồ sơ Đang làm việc tại pháp nhân: "Người này không có hồ sơ nhân viên đang làm việc tại pháp nhân này. Hãy chọn trưởng phòng khác". Hồ sơ chưa nối **tài khoản người dùng**: "Hồ sơ của người này chưa nối tài khoản đăng nhập. Hãy nối tài khoản ở hồ sơ nhân viên trước, hoặc chọn trưởng phòng khác". Tài khoản đã khóa: "Tài khoản Trưởng bộ phận QC đã bị khóa. Hãy chọn người khác". Người thao tác chọn chính mình, trái QT-17g: "Bạn không tự đặt mình làm trưởng phòng được. Hãy nhờ người khác giữ vai trò Nhân sự".
5. 3e. Trưởng phòng được chọn chưa giữ vai trò Quản lý ở pháp nhân này: hệ thống vẫn lưu. Hệ thống hiện lưu ý, không chặn: "Người này chưa giữ vai trò Quản lý ở pháp nhân này nên phiếu của phòng ban sẽ do Tổng giám đốc duyệt. Hãy báo quản trị viên nếu cần gán vai trò" (QT-26.1c). <br>3f. Đặt dấu "Là Bộ phận Nhân sự" cho phòng thứ hai trong cùng pháp nhân (QT-17 h: nhiều nhất một phòng): hiện "Mindra đã có phòng mang dấu Bộ phận Nhân sự là NS. Hãy bỏ dấu ở phòng đó trước", không lưu.
6. 5a. Ngừng dùng phòng ban còn phòng ban con đang dùng: hiện "Phòng ban còn phòng ban con đang dùng. Hãy ngừng dùng các phòng ban con trước", không đổi (QT-20).
7. 5b. Dùng lại phòng ban con khi phòng ban cha đang Ngừng dùng: hiện "Phòng ban cha PT đang ngừng dùng. Hãy dùng lại phòng ban cha trước", không đổi (QT-20).
8. 6a. Phòng ban đã được dùng: hiện "Phòng ban đã được dùng nên không xóa được. Hãy ngừng dùng phòng ban này", không xóa (QT-20).
9. 6b. Người chỉ có quyền Xem: không có nút thêm, sửa, ngừng dùng, xóa (QT-33). Chỗ các nút này hiện chữ xám "Chỉ người giữ vai trò Nhân sự thêm, sửa được".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Mindra đã có phòng ban mã QC | Trưởng bộ phận nhân sự chuyển sang Hoàn Long, thêm phòng ban mã QC | Lưu được, vì mã phòng ban chỉ cần duy nhất trong từng công ty (QT-17) |
| 2 | Kế toán trưởng chỉ có hồ sơ nhân viên ở Hoàn Long | Trưởng bộ phận nhân sự mở ô Trưởng phòng của Bộ phận QC ở Mindra | Kế toán trưởng không có trong danh sách chọn (QT-17) |

**Bảng 4.7 Dữ liệu nhập của phòng ban**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo pháp nhân đang làm việc (QT-17). | Tự điền | Có | Mindra |
| 2 | Mã phòng ban | Theo QT-17 | Chữ, tối đa 30 ký tự | Có | QC |
| 3 | Tên phòng ban | Tên hiện trên **chứng từ** và cây phòng ban. | Chữ, tối đa 200 ký tự | Có | Bộ phận QC |
| 4 | Phòng ban cha | Theo QT-17. <br>Để trống nếu là cấp cao nhất. | Chọn từ cây phòng ban | Không | |
| 5 | Trưởng phòng | Theo QT-17 | Chọn từ danh sách **người dùng** | Không | Trưởng bộ phận QC |
| 6 | Là Bộ phận Nhân sự | Ô đánh dấu theo QT-17 h. Mỗi pháp nhân nhiều nhất một phòng ban có dấu. | Ô đánh dấu | Không | Bỏ trống |

