# FIN-03 UC 4.1 Xem danh sách và tìm đối tác

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.1 Xem danh sách và tìm đối tác

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem danh sách và tìm đối tác |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Người có quyền Xem cần tìm nhanh đối tác theo mã, tên, mã số thuế. Ví dụ: Tổng giám đốc Hoàn Long, Giám đốc Mindra, Kế toán trưởng, trưởng bộ phận kinh doanh. Mục đích là chọn đúng đối tác trước khi lập chứng từ hoặc tra cứu. |
| Tác nhân | Người có **quyền** Xem |
| Mô tả ngắn | Người dùng xem danh sách **đối tác**, lọc theo **tư cách** và **trạng thái**, tìm theo mã, tên, **mã số thuế**. |
| Điều kiện kích hoạt | Người dùng chọn menu "Danh bạ đối tác". |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền Xem trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19). |
| Quy tắc áp dụng | QT-14, QT-19, QT-25, QT-34, QT-35, QT-36 |
| Kết quả | Danh sách đối tác khớp điều kiện lọc; hoặc tệp Excel các đối tác đang lọc. |
| Kết quả khi không thành công | Không có quyền Xem: menu "Danh bạ đối tác" không hiện. Không có đối tác khớp: danh sách trống kèm câu báo ở 3a. |

**Wireframe: Màn hình danh bạ đối tác**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Danh bạ đối tác</h4>
      <span class="wf-actions">
        <button class="wf-b">Đề xuất gộp (1)</button> <b class="wf-n">7</b>
        <button class="wf-b">Nhóm đối tác</button>
        <button class="wf-b">Xuất ra Excel</button> <b class="wf-n">6</b>
        <button class="wf-b">Nhập từ Excel (1 dòng chờ chọn)</button>
        <button class="wf-b primary">Thêm đối tác</button>
      </span>
    </div>
    <div class="wf-row">
      <span class="wf-in search">minh an</span> <b class="wf-n">3</b>
      <span class="wf-in sel">Tư cách: Tất cả</span>
      <span class="wf-in sel">Trạng thái: Đang dùng</span>
      <span class="wf-in sel">Công ty trong nhóm: Tất cả</span>
      <span class="wf-in sel">Nguồn tạo: Tất cả</span>
      <span class="wf-in sel">Nhóm: Tất cả</span>
      <span class="wf-in">Ngày tạo: 01/01/2027 – 31/01/2027</span> <b class="wf-n">4</b>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Mã <b class="wf-n">2</b></th><th>Tên</th><th>Mã số thuế</th><th>Tư cách</th><th>Điện thoại</th><th>Trạng thái</th></tr>
      </thead>
      <tbody>
        <tr><td>DT00125</td><td>Công ty TNHH Vật tư Minh An</td><td>0101234567</td><td>Nhà cung cấp</td><td>0243 123 4567</td><td><span class="wf-chip on">Đang dùng</span></td></tr>
        <tr><td>DT00131</td><td>Cty Minh An</td><td>0101234567</td><td>Nhà cung cấp</td><td></td><td><span class="wf-chip on">Đang dùng</span></td></tr>
      </tbody>
    </table>
    <div class="wf-pager">1-2 / 2 ‹ › <b class="wf-n">5</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 5, Kế toán trưởng có quyền Tạo, Sửa, Xuất dữ liệu nên thấy đủ các nút, tìm từ khóa "minh an" trong các đối tác Đang dùng (dữ liệu mục 5, sau bước 8). Nhãn trạng thái: Đang dùng màu xanh, Ngừng dùng màu xám, Đã gộp màu cam. Số trên nút "Đề xuất gộp" là số đề xuất Chờ xác nhận; số trên nút "Nhập từ Excel" là số dòng Chờ chọn, chỉ hiện với người có quyền Tạo.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách đối tác Đang dùng, sắp theo mã tăng dần, 50 dòng mỗi trang. Mã tăng dần theo QT-21 e: so chữ và số từ trái sang phải, như sắp xếp trong Excel.
2. Mỗi dòng hiện: mã, tên, mã số thuế, tư cách (**Khách hàng**, **Nhà cung cấp**), điện thoại, trạng thái. Mã số thuế của đối tác cá nhân hiện dạng che (QT-34).
3. Người dùng gõ từ khóa vào ô tìm kiếm. Hệ thống tìm trong mã, **mã cũ**, tên, tên viết tắt, **tên gọi khác**, mã số thuế; không phân biệt hoa thường và dấu. Một đối tác khớp khi trường đó chứa từ khóa ở bất kỳ vị trí nào, ví dụ gõ "hai au" ra "Cty Phần mềm Hải Âu". Người có quyền Sửa tìm thêm được theo số giấy tờ, số tài khoản ngân hàng (kể cả tài khoản Ngừng dùng), điện thoại, email. Kết quả khớp theo các trường này kèm dòng giải thích, ví dụ "Khớp số tài khoản 0011004567890 tại Vietcombank".
4. Người dùng chọn bộ lọc: tư cách, trạng thái, **công ty trong nhóm**, nhóm đối tác (QT-35), ngày tạo từ ngày đến ngày. Lọc thêm theo **nguồn tạo**: Nhập tay, Tạo nhanh, Nhập Excel, Đồng bộ.
5. Hệ thống cập nhật danh sách theo từ khóa và bộ lọc.
6. Người có quyền Xuất dữ liệu bấm "Xuất ra Excel". Hệ thống xuất đúng các dòng đang lọc theo QT-36 và ghi nhật ký.
7. Mọi người có quyền Xem thấy nút "Đề xuất gộp", kèm số đề xuất Chờ xác nhận. Bấm nút thì hệ thống mở danh sách đề xuất gộp. Cột: hai đối tác, căn cứ, cách sinh, người tạo, ngày tạo, trạng thái. Danh sách lọc theo trạng thái, mặc định Chờ xác nhận, cũ nhất ở trên. Chỉ người giữ vai trò Kế toán, Kế toán trưởng thấy nút xác nhận (4.9 bước 1c).
8. Người có quyền Sửa bấm "Nhóm đối tác" để thêm, sửa nhóm (QT-35).

**Luồng ngoại lệ**

1. 3a. Không có đối tác nào khớp: người có quyền Tạo thấy "Không tìm thấy đối tác phù hợp. Hãy thử từ khóa khác" và nút "Thêm đối tác". Người không có quyền Tạo thấy "Không tìm thấy đối tác phù hợp. Hãy thử từ khóa khác, hoặc nhờ kế toán thêm đối tác mới".
2. 3b. Từ khóa là mã của một đối tác Đã gộp: kết quả hiện **đối tác giữ lại**. Kèm theo là dòng "DT00131 đã gộp vào đối tác này" (QT-14).
3. 3c. Từ khóa là mã cũ sau khi đổi mã: kết quả hiện đối tác đó. Kèm theo là dòng "DT00126 là mã cũ của đối tác này" (QT-25).
4. 4a. Người dùng chọn trạng thái "Đã gộp": danh sách hiện chính các đối tác Đã gộp, mỗi dòng có thêm đối tác giữ lại. Gõ "DT00131" khi đang lọc Đã gộp thì hiện DT00131.
5. 4b. Người dùng chuyển sang một công ty mà mình không có quyền Xem trên FIN-03: menu "Danh bạ đối tác" ẩn. Màn hình đang mở chuyển về trang chủ (QT-19). Ở thẻ trình duyệt khác còn mở danh bạ, thao tác kế tiếp xét theo công ty đang làm việc mới của phiên. Không có quyền Xem thì về trang chủ và hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên". Màn hình yêu cầu đổi mã không theo bước này (QT-24.2 f).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Người dùng có quyền Xem ở Hoàn Long nhưng không có quyền nào ở Mindra, ví dụ trưởng bộ phận nhân sự. | Chuyển công ty đang làm việc sang Mindra, rồi chuyển lại Hoàn Long. | Ở Mindra, menu "Danh bạ đối tác" ẩn. Về Hoàn Long, menu hiện lại. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |

