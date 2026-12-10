# FIN-03 UC 4.4 Tạo nhanh đối tác trên chứng từ

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Tạo nhanh đối tác trên chứng từ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Tạo nhanh đối tác trên chứng từ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng đang lập bút toán cần tạo đối tác ngay tại ô chọn đối tác. Nhờ vậy không phải rời màn hình chứng từ. |
| Tác nhân | Người có **quyền** Tạo, nạp sẵn chỉ kế toán |
| Mô tả ngắn | Người dùng đang lập **chứng từ** mà chưa có **đối tác** cần dùng. Người dùng tạo đối tác ngay tại ô chọn đối tác, không rời màn hình chứng từ. Ở Release 0, chứng từ là **bút toán** (FIN-13 FIN_But toan va so cai). |
| Điều kiện kích hoạt | Người dùng gõ vào ô "Đối tác" trên chứng từ và không có kết quả (ô này tìm cả theo **tên gọi khác**). |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền Tạo trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19) và đang lập chứng từ. |
| Quy tắc áp dụng | QT-01 đến QT-05, QT-17, QT-21 đến QT-23, QT-28, QT-29, QT-32, QT-33 |
| Kết quả | Đối tác mới có **nguồn tạo** Tạo nhanh, được điền luôn vào chứng từ; hoặc đối tác đã có được điền vào chứng từ. |
| Kết quả khi không thành công | Dữ liệu không hợp lệ: không tạo đối tác, hộp thoại giữ dữ liệu đã nhập. Dữ liệu trên chứng từ giữ nguyên. |

**Wireframe: Hộp thoại tạo nhanh đối tác trên bút toán**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long</div>
  <div class="wf-main">
    <div class="wf-head"><h4>Bút toán<small>Đang lập</small></h4></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tác</th><th class="num">Nợ</th><th class="num">Có</th></tr>
      </thead>
      <tbody>
        <tr><td>152</td><td></td><td class="num">10.000.000</td><td class="num"></td></tr>
        <tr class="sel"><td>331</td><td><span class="wf-in search">Cty Minh An</span></td><td class="num"></td><td class="num">10.000.000</td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <p>+ Tạo đối tác "Cty Minh An" <b class="wf-n">1</b></p>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Tạo đối tác</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Mã đối tác</label><span class="wf-in ph">Để trống để tự cấp</span></div>
    <div class="wf-f full"><label>Tên đối tác <i>*</i></label><span class="wf-in">Cty Minh An</span> <b class="wf-n">2</b></div>
    <div class="wf-f"><label>Loại đối tác <i>*</i></label><span class="wf-rad on">Tổ chức</span><span class="wf-rad">Cá nhân</span></div>
    <div class="wf-f"><label>Nước ngoài</label><span class="wf-chk">Đối tác ở nước ngoài</span></div>
    <div class="wf-f"><label>Mã số thuế <i>*</i></label><span class="wf-in">0101234567</span></div>
    <div class="wf-f full"><label>Tư cách <i>*</i></label><span class="wf-chk">Là khách hàng</span><span class="wf-chk on">Là nhà cung cấp</span> <b class="wf-n">3</b></div>
  </div>
  <div class="wf-more">Số giấy tờ chỉ hiện khi chọn loại Cá nhân, không bắt buộc</div>
  <div class="wf-foot"><button class="wf-b">Hủy</button> <button class="wf-b primary">Tạo</button> <b class="wf-n">4</b></div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3, khi danh bạ mới có DT00125 (chưa nhập tệp Excel của mục 5), Kế toán trưởng lập bút toán ở Hoàn Long; dòng đang chọn đối tác là tài khoản 331 nên tư cách chọn sẵn Nhà cung cấp (QT-33); mã số thuế này trùng DT00125 nên bấm Tạo sẽ ra gợi ý trùng (4a).</p>
```

**Luồng chính**

1. Ô chọn đối tác hiện dòng tạo mới kèm từ khóa đã gõ, ví dụ "+ Tạo đối tác "Cty Minh An"".
2. Người dùng bấm dòng đó. Hệ thống mở hộp thoại rút gọn gồm: mã đối tác, tên, **loại đối tác**, ô "Nước ngoài", **mã số thuế**, **tư cách**. Mã đối tác không bắt buộc, chữ mờ "Để trống để tự cấp"; tên điền sẵn từ khóa. Chọn loại Cá nhân thì hiện thêm ô Số giấy tờ, không bắt buộc, như 4.2 bước 3. Mã gõ tay được kiểm tra như 4.2 bước 5c. Ví dụ: gõ NCC-10 cho khớp mã bên MISA.
3. Tư cách được chọn sẵn theo **tài khoản** của dòng bút toán (QT-33):<br>- 131 hoặc tài khoản chi tiết của 131: chọn **Khách hàng**. <br>- 331 hoặc tài khoản chi tiết của 331: chọn **Nhà cung cấp**. <br>- Tài khoản khác: không chọn sẵn. <br>Người dùng đổi được.
4. Người dùng bấm "Tạo". Hệ thống kiểm tra như 4.2 bước 5a đến 5e. Không có lỗi và không có **gợi ý trùng** thì hệ thống cấp mã (QT-02), lưu với nguồn Tạo nhanh, đóng hộp thoại và điền đối tác vào chứng từ. Dữ liệu đang nhập trên chứng từ giữ nguyên. Đối tác mới vào báo cáo ngoại lệ của Hoàn Long (QT-29, QT-32).

**Luồng ngoại lệ**

1. 4a. Có **gợi ý trùng** (QT-21): hộp thoại hỏi "Có phải là …?" như 4.2 bước 5e, có ô chọn, cột "Khớp theo" và ba nút (QT-22).
   - "Dùng đối tác này": hệ thống điền đối tác đang chọn vào chứng từ, không tạo đối tác mới, và lưu tên vừa gõ thành tên gọi khác (QT-22 b). Người có quyền Sửa vừa gõ mã số thuế mà đối tác đã có còn trống: người đó thấy hộp thoại "Bổ sung thông tin còn thiếu?". Hộp thoại có nút "Bổ sung" và "Bỏ qua". Đối tác đang chọn ở trạng thái Ngừng dùng thì làm theo QT-22 g.
   - "Không phải, tạo mới": hệ thống tạo đối tác mới và điền vào chứng từ. Người chọn là kế toán thì cặp này thành **cặp đã ghi nhớ**. Người chọn không phải kế toán thì hệ thống tạo thêm một **đề xuất gộp** Chờ xác nhận cho từng cặp được gợi ý (QT-22, QT-23).
   - "Quay lại sửa": hộp thoại gợi ý đóng, hộp thoại tạo nhanh giữ dữ liệu đã nhập, không tạo gì.
2. 4b. Thiếu trường bắt buộc, chưa chọn tư cách, mã gõ tay đã được dùng hoặc mã số thuế sai định dạng: hiện đúng câu báo của 4.2 bước 5a đến 5d, không tạo.
3. 4c. Đối tác được điền vào dòng thiếu tư cách mà QT-33 a chọn sẵn, ví dụ khách hàng KH-03 trên dòng 331. Người có quyền Sửa được hỏi "Thêm tư cách Nhà cung cấp cho KH-03?" với nút "Bỏ qua" và "Thêm". Bấm "Thêm" thì hệ thống thêm tư cách và ghi nhật ký. Người khác không bị hỏi; ô chọn đối tác Release 0 không lọc theo tư cách (QT-33 d).
4. 4d. Người dùng bấm "Hủy": hộp thoại đóng, không tạo gì, dữ liệu trên chứng từ giữ nguyên.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

