# FIN-21 UC 4.7 Gỡ tệp khỏi chứng từ

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Gỡ tệp khỏi chứng từ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Gỡ tệp khỏi chứng từ |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần gỡ tệp đính kèm nhầm để hồ sơ của chứng từ đúng trước khi ghi sổ. |
| Tác nhân | Người có **quyền** Sửa **bản ghi được gắn tệp** |
| Mô tả ngắn | Người dùng gỡ một **tệp đính kèm** nhầm khỏi **chứng từ còn sửa được** (hoặc khỏi **đối tác**). Tệp không bị xóa khỏi **kho tệp**. Với **chứng từ đã có số**, tệp chuyển sang mục "Tệp đã gỡ" kèm lý do. |
| Điều kiện kích hoạt | Người dùng mở phần "Tệp đính kèm" ở trang chi tiết của một chứng từ còn sửa được hoặc của một đối tác. Người dùng có quyền Sửa ở **phân hệ** của **bản ghi** đó. |
| Điều kiện trước | Như 4.5; tệp không phải **bảng tính căn cứ** do hệ thống gắn (QT-31). |
| Quy tắc áp dụng | QT-18, QT-19, QT-20, QT-22, QT-29, QT-31, QT-35 |
| Kết quả | Tệp không còn trong danh sách tệp còn gắn của bản ghi; tệp vẫn nằm trong kho tệp. |
| Kết quả khi không thành công | Bị chặn hoặc thiếu lý do: liên kết giữ nguyên, không có **dòng nhật ký**. |

**Wireframe: Phần Tệp đính kèm của bút toán, hộp thoại xác nhận gỡ tệp**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00012 <span class="wf-chip">Nháp</span></h4>
      <small>Thuê văn phòng tháng 1/2027</small>
    </div>
    <div class="wf-tabs"><span>Thông tin chung</span><span>Các dòng Nợ Có</span><span class="on">Tệp đính kèm (2)</span><span>Bút toán liên quan</span><span>Lịch sử bỏ ghi sổ</span><span>Lịch sử thay đổi</span></div>
    <div class="wf-row"><button class="wf-b">Thêm tệp</button></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tên tệp</th><th>Loại hồ sơ</th><th>Ghi chú</th><th>Dung lượng</th><th>Người tải lên, ngày tải lên</th><th>Hạn lưu trữ <b class="wf-n">4</b></th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>HD-0001234.pdf</td><td>Hóa đơn</td><td>Hóa đơn thuê văn phòng tháng 1</td><td class="num">245 KB</td><td>Kế toán trưởng, 06/01/2027</td><td>31/12/2037</td><td><button class="wf-b">Tải về</button> <button class="wf-b">Sửa</button> <button class="wf-b">Gỡ</button></td></tr>
        <tr class="sel"><td>HopDong-ThueVP.pdf</td><td></td><td></td><td class="num">1,2 MB</td><td>Kế toán trưởng, 06/01/2027</td><td>31/12/2037</td><td><button class="wf-b">Tải về</button> <button class="wf-b">Sửa</button> <button class="wf-b">Gỡ</button> <b class="wf-n">1</b></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Gỡ tệp khỏi chứng từ</h5>
  <p>Gỡ tệp HopDong-ThueVP.pdf khỏi chứng từ này? Tệp vẫn được giữ trong kho tệp <b class="wf-n">2</b></p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger">Gỡ</button> <b class="wf-n">3</b></div>
</div>
<div class="wf-dlg">
  <h5>Gỡ tệp khỏi chứng từ đã có số</h5>
  <p>Gỡ tệp PhuLuc-02-ThueVP.pdf khỏi chứng từ này? Tệp vẫn được giữ trong kho tệp</p>
  <div class="wf-f full"><label>Lý do gỡ <i>*</i></label><span class="wf-in area">Nhầm phụ lục</span> <b class="wf-n">2b</b></div>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger">Gỡ</button></div>
</div>
<div class="wf-screen">
  <div class="wf-main">
    <table class="wf-t">
      <thead>
        <tr><th>Tên tệp</th><th>Loại hồ sơ</th><th>Ghi chú</th><th></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>HD-0001234.pdf</td><td><span class="wf-in sel">Hóa đơn</span></td><td><span class="wf-in">Hóa đơn thuê văn phòng tháng 1/2027</span></td><td><button class="wf-b">Bỏ</button> <button class="wf-b primary">Lưu</button> <b class="wf-n">6a</b></td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: khung đầu sau bước 2, lúc 08:15 ngày 06/01/2027, gỡ tệp HopDong-ThueVP.pdf tải nhầm khỏi bút toán nháp BT-2027-00012; bút toán chưa ghi sổ lần nào nên hộp thoại không hỏi lý do (bước 2a). Hộp thoại thứ hai là ngoại lệ 2b, ngày 08/02/2027 gỡ phụ lục khỏi BT-2027-00020 đã có số, đã bỏ ghi sổ về nháp. Khung cuối là dòng tệp đang sửa loại hồ sơ, ghi chú (4.5 ngoại lệ 6a).</p>
```

**Luồng chính**

1. Người dùng bấm "Gỡ" ở dòng tệp.
2. Hệ thống hỏi xác nhận, ví dụ "Gỡ tệp HopDong-ThueVP.pdf khỏi chứng từ này? Tệp vẫn được giữ trong kho tệp".
3. Người dùng xác nhận. Hệ thống bỏ liên kết giữa tệp và bản ghi theo QT-19; tệp và các liên kết của nó với bản ghi khác giữ nguyên.
4. Hệ thống tính lại **hạn lưu trữ** của tệp theo các bản ghi còn gắn. Hạn mới sớm hơn hạn đang có thì giữ hạn đang có: gỡ tệp không làm hạn ngắn lại (QT-22 f).
5. Hệ thống ghi nhật ký (QT-35), hiện "Đã gỡ tệp khỏi chứng từ".

**Luồng ngoại lệ**

- 1a. **Chứng từ** không còn sửa được: nút "Gỡ" không hiện. Yêu cầu gỡ gửi bằng cách khác bị từ chối với thông báo "Chứng từ không còn sửa được nên không đổi được tệp đính kèm. Hãy bỏ ghi sổ chứng từ trước nếu cần đổi tệp" (QT-18). **Bút toán** đã **bỏ ghi sổ**, đang ở nháp, thì nút "Gỡ" hiện lại cho tới khi bút toán được **ghi sổ** lại.
- 1b. Tệp là **bảng tính căn cứ** do hệ thống tự gắn: không có nút "Gỡ" ở bất kỳ trạng thái nào của bút toán. Yêu cầu gỡ gửi bằng cách khác bị từ chối với thông báo "Bảng tính căn cứ do hệ thống gắn nên không gỡ được. Hãy tải thêm tệp nếu cần bổ sung căn cứ" (QT-31). Tệp có loại hồ sơ "Bản sao thay tệp hỏng" hoặc "Biên bản tệp hư hỏng" cũng không có nút "Gỡ" (QT-18 g).
- 1c. Pháp nhân đang làm việc đã đổi ở tab khác của trình duyệt: hệ thống không gỡ, hiện "Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang" (FIN-01 QT-08 e).
- 2a. Chứng từ chưa từng có số, hoặc bản ghi là đối tác: hộp thoại chỉ hỏi xác nhận. Ở bước 3 liên kết bị xóa hẳn và tệp biến khỏi phần "Tệp đính kèm".
- 2b. Chứng từ đã có số (ví dụ bút toán đã bỏ ghi sổ về nháp): hộp thoại có thêm ô "Lý do gỡ", bắt buộc. Bấm "Gỡ" khi chưa nhập lý do thì hiện "Chưa nhập lý do gỡ tệp. Hãy nhập lý do" và không gỡ. Ở bước 3, liên kết được đánh dấu đã gỡ kèm người gỡ, thời điểm, lý do; tệp chuyển sang mục "Tệp đã gỡ" (QT-19).
- 3a. Sau khi gỡ, chứng từ thuộc loại bắt buộc đính kèm không còn tệp nào còn gắn: hệ thống vẫn cho gỡ. Hệ thống hiện "Đã gỡ tệp khỏi chứng từ", rồi hiện thêm câu nhắc dạng cảnh báo, không chặn: "Chứng từ chưa có tệp gốc nên chưa ghi sổ được. Hãy đính kèm tệp gốc trước khi ghi sổ" (QT-20).
- 4a. **Tệp đã gỡ** khỏi mọi bản ghi: giữ hạn lưu trữ đã tính gần nhất (QT-22).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

