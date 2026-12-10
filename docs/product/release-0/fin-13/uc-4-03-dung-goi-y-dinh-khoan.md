# FIN-13 UC 4.3 Dùng gợi ý định khoản

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Dùng gợi ý định khoản

| Mục | Nội dung |
| --- | --- |
| Tên use case | Dùng gợi ý định khoản |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần được gợi ý cặp tài khoản Nợ, Có khi lập bút toán. Nhờ vậy việc nhập nhanh hơn và định khoản nhất quán với các lần trước. |
| Tác nhân | Người có quyền Tạo (khi thêm **bút toán**) hoặc Người có quyền Sửa (khi sửa bút toán nháp) |
| Mô tả ngắn | Khi người dùng lập **bút toán**, hệ thống đề xuất cặp **tài khoản** **Nợ**, **Có**. Gợi ý dựa trên lịch sử **ghi sổ** của chính **pháp nhân** và **nghiệp vụ mẫu**, để nhập nhanh và nhất quán. |
| Điều kiện trước | Thỏa cả hai điều:<br>- Người dùng đã đăng nhập.<br>- Pháp nhân của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen).<br>Nghiệp vụ mẫu khai ở FIN-02 FIN_Danh muc ke toan, không bắt buộc. |
| Điều kiện kích hoạt | Người dùng đang ở biểu mẫu bút toán (4.2), đã nhập **diễn giải** hoặc chọn **đối tác**, **hạng mục chi phí**. |
| Quan hệ | Mở rộng của: Lập bút toán nháp (4.2). |
| Quy tắc áp dụng | QT-41, QT-42, QT-43 |
| Kết quả | Các **dòng bút toán** được điền sẵn tài khoản; người dùng vẫn toàn quyền sửa. |
| Kết quả khi không thành công | Không hiện gợi ý; người dùng tự chọn tài khoản. |

**Wireframe: Gợi ý định khoản trên biểu mẫu bút toán**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Thêm bút toán</h4></div>
    <div class="wf-form">
      <div class="wf-f"><label>Ngày hạch toán <i>*</i></label><span class="wf-in date">12/02/2027</span></div>
      <div class="wf-f"><label>Số chứng từ</label><span class="wf-in">PKT-2027-00007</span></div>
      <div class="wf-f full"><label>Diễn giải</label><span class="wf-in">Thuê văn phòng tháng 2</span> <b class="wf-n">1</b></div>
    </div>
    <div class="wf-card">
      <h5>Gợi ý định khoản <b class="wf-n">3</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Gợi ý từ</th><th>Tài khoản Nợ</th><th>Tài khoản Có</th><th>Số lần đã dùng</th><th>Lần dùng gần nhất</th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>Lịch sử ghi sổ <b class="wf-n">4</b></td><td>6427</td><td>331</td><td class="num">1</td><td>12/01/2027</td></tr>
          <tr><td>Nghiệp vụ mẫu: Thuê văn phòng</td><td>6427</td><td>331</td><td></td><td></td></tr>
        </tbody>
      </table>
      <small>Hiện tối đa 5 gợi ý; người dùng được bỏ qua hoặc sửa sau khi chọn.</small>
    </div>
    <h5 class="wf-sec">Các dòng Nợ Có</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản <i>*</i></th><th>Số tiền Nợ</th><th>Số tiền Có</th><th>Đối tác</th><th>Hạng mục chi phí</th></tr>
      </thead>
      <tbody>
        <tr><td>6427 <b class="wf-n">5</b></td><td class="num"><span class="wf-in ph">0</span></td><td></td><td></td><td><span class="wf-in sel ph">Chọn hạng mục chi phí</span></td></tr>
        <tr><td>331</td><td></td><td class="num"><span class="wf-in ph">0</span></td><td><span class="wf-in sel ph">Chọn đối tác</span></td><td></td></tr>
        <tr><td><b>Tổng Nợ, tổng Có</b></td><td class="num"><b>0</b></td><td class="num"><b>0</b></td><td colspan="2">Chênh lệch: 0</td></tr>
      </tbody>
    </table>
    <div class="wf-foot"><button class="wf-b">Lưu và ghi sổ</button><button class="wf-b primary">Lưu nháp</button></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 4, lập bút toán thuê văn phòng tháng 2 khi BT-2027-00002 đã ghi sổ; đã chọn gợi ý đầu, số tiền và các chiều theo dõi do người dùng nhập.</p>
```

**Luồng chính**

1. Người dùng nhập diễn giải; có thể chọn thêm đối tác, hạng mục chi phí.
2. Hệ thống chuẩn hóa diễn giải (QT-42). Hệ thống tìm trong lịch sử ghi sổ của pháp nhân các cặp tài khoản đã dùng với diễn giải, đối tác, hạng mục chi phí đó. Đồng thời, hệ thống tìm nghiệp vụ mẫu đang dùng có từ khóa khớp diễn giải.
3. Hệ thống hiện tối đa 5 gợi ý, sắp theo QT-43. Gợi ý từ lịch sử hiện: tài khoản Nợ, tài khoản Có, số lần đã dùng, lần dùng gần nhất. Gợi ý từ nghiệp vụ mẫu hiện tên nghiệp vụ mẫu và các tài khoản của mẫu.
4. Người dùng bấm một gợi ý. Hệ thống điền tài khoản vào các dòng; số tiền và các **chiều theo dõi** do người dùng nhập. Nếu gợi ý là nghiệp vụ mẫu, hệ thống ghi nhận nghiệp vụ mẫu đó trên bút toán.
5. Người dùng sửa lại tài khoản nếu cần và tiếp tục như 4.2.
6. Khi bút toán loại Thông thường được ghi sổ (4.4), hệ thống cộng 1 vào số lần dùng của từng cặp tài khoản Nợ, Có trong bút toán. Hệ thống ghi lại thời điểm dùng gần nhất. Bỏ ghi sổ, ghi sổ lại và đảo thì thống kê đổi theo QT-43 b.

**Luồng ngoại lệ**

1. 2a. Không có lịch sử và không có nghiệp vụ mẫu khớp: không hiện gợi ý, người dùng tự chọn tài khoản.
2. 3a. Gợi ý chứa tài khoản đã ngừng dùng: hệ thống không hiện gợi ý đó.
3. 4a. Người dùng bỏ qua gợi ý: bút toán lưu bình thường, không ghi nhận nghiệp vụ mẫu.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

