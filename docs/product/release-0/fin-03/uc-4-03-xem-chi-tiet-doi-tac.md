# FIN-03 UC 4.3 Xem chi tiết đối tác

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Xem chi tiết đối tác

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem chi tiết đối tác |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Người có quyền Xem cần xem đủ thông tin của một đối tác. Gồm tài khoản ngân hàng, thiết lập ở từng công ty, lịch sử thay đổi. |
| Tác nhân | Người có **quyền** Xem |
| Mô tả ngắn | Người dùng xem toàn bộ thông tin của một **đối tác**. |
| Điều kiện kích hoạt | Người dùng bấm vào một dòng trong danh sách đối tác. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền Xem trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19). |
| Quy tắc áp dụng | QT-13.3, QT-14, QT-18, QT-19, QT-22, QT-24.1, QT-24.2, QT-34, QT-35 |
| Kết quả | Trang chi tiết đối tác với các nút đúng theo quyền của người xem. |
| Kết quả khi không thành công | Không có quyền Xem, kể cả khi mở thẳng đường dẫn nhận qua email hay Lark: không mở được trang. Hệ thống hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" và ghi một dòng nhật ký Bị từ chối (FIN-01 mục 6 dòng 11). |

**Wireframe: Trang chi tiết đối tác**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>DT00125 Công ty TNHH Vật tư Minh An <span class="wf-chip on">Đang dùng</span> <b class="wf-n">1</b></h4>
      <span class="wf-actions">
        <button class="wf-b">Sửa</button>
        <button class="wf-b">Đổi mã</button>
        <button class="wf-b">Đề xuất gộp</button> <b class="wf-n">4</b>
        <button class="wf-b">Ngừng dùng</button>
        <button class="wf-b danger">Xóa</button>
      </span>
    </div>
    <div class="wf-card">
      <h5>Thông tin chung</h5>
      <div class="wf-kv">
        <div><span>Mã đối tác</span><b>DT00125</b></div>
        <div><span>Tên đối tác</span><b>Công ty TNHH Vật tư Minh An</b></div>
        <div><span>Tên viết tắt</span><b>Minh An</b></div>
        <div><span>Loại đối tác</span><b>Tổ chức</b></div>
        <div><span>Mã số thuế</span><b>0101234567</b></div>
        <div><span>Là khách hàng</span><b>Không</b></div>
        <div><span>Là nhà cung cấp</span><b>Có</b></div>
        <div><span>Công ty trong nhóm</span><b>Không</b></div>
        <div><span>Địa chỉ</span><b>12 Láng Hạ, Đống Đa, Hà Nội</b></div>
        <div><span>Email</span><b>ketoan@minhan.vn</b></div>
        <div><span>Điện thoại</span><b>0243 123 4567</b></div>
        <div><span>Người liên hệ</span><b>Trưởng phòng mua hàng</b></div>
        <div><span>Số ngày được nợ mặc định</span><b>Phải thu: trống · Phải trả: 45</b></div>
        <div><span>Nhóm đối tác</span><b>VT Vật tư xây dựng</b></div>
        <div><span>Nguồn tạo</span><b>Nhập tay</b></div>
        <div><span>Mã cũ</span><b>DT00131 (đã gộp vào đối tác này)</b></div>
        <div><span>Ghi chú</span><b>Chỉ nhận chuyển khoản</b></div>
      </div>
    </div>
    <div class="wf-card">
      <h5>Tên gọi khác <b class="wf-n">5</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Tên</th><th>Nguồn sinh</th><th>Người</th><th>Thời điểm</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>Cty Minh An</td><td>Gộp</td><td>Kế toán trưởng</td><td>12/01/2027 10:00</td><td></td></tr>
          <tr><td>Vat tu Minh An</td><td>Dùng đối tác này</td><td>Kế toán trưởng</td><td>20/01/2027 09:15</td><td><button class="wf-b danger">Xóa</button></td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-card">
      <h5>Tài khoản ngân hàng</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Ngân hàng</th><th>Số tài khoản</th><th>Chủ tài khoản</th><th>Chi nhánh</th><th>Mặc định</th><th>Trạng thái</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>Vietcombank</td><td>0011004567890</td><td>CONG TY TNHH VAT TU MINH AN</td><td>Hà Nội</td><td>Có</td><td><span class="wf-chip on">Đang dùng</span></td><td><button class="wf-b">Sửa</button> <button class="wf-b">Ngừng dùng</button> <button class="wf-b danger">Xóa</button></td></tr>
        </tbody>
      </table>
      <div class="wf-row"><button class="wf-b">Thêm tài khoản</button></div>
    </div>
    <div class="wf-card">
      <h5>Thiết lập theo pháp nhân <b class="wf-n">2</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Pháp nhân</th><th>Tài khoản phải thu</th><th>Tài khoản phải trả</th><th class="num">Hạn mức công nợ</th><th class="num">Số ngày được nợ phải thu</th><th class="num">Số ngày được nợ phải trả</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>Hoàn Long <span class="wf-chip off">mặc định</span></td><td>131</td><td>331</td><td class="num"></td><td class="num"></td><td class="num">45</td><td><button class="wf-b">Sửa</button></td></tr>
          <tr><td>Mindra</td><td>131</td><td>331</td><td class="num"></td><td class="num"></td><td class="num">45</td><td><button class="wf-b">Sửa</button></td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-card">
      <h5>Tệp đính kèm <b class="wf-n">4</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Tên tệp</th><th>Loại hồ sơ</th><th>Ghi chú</th><th>Dung lượng</th><th>Người tải lên, ngày tải lên</th><th>Hạn lưu trữ</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>GiayPhepKD-MinhAn.pdf</td><td>Giấy phép kinh doanh</td><td></td><td class="num">420 KB</td><td>Kế toán trưởng, 05/01/2027</td><td></td><td><button class="wf-b">Tải về</button> <button class="wf-b">Sửa</button> <button class="wf-b danger">Gỡ</button></td></tr>
        </tbody>
      </table>
      <div class="wf-row"><button class="wf-b">Thêm tệp</button></div>
      <div class="wf-more">Cột, nút và nhãn "Đang gắn với 2 bản ghi" (khi tệp gắn nhiều bản ghi) theo FIN-21 4.5 đến 4.7</div>
    </div>
    <div class="wf-card">
      <h5>Lịch sử gộp <b class="wf-n">6</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Thời điểm</th><th>Đối tác bị gộp</th><th>Đối tác giữ lại</th><th>Căn cứ</th><th>Người xác nhận</th><th class="num">Chứng từ đã chuyển</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>12/01/2027 10:00</td><td>DT00131</td><td>DT00125</td><td>Người dùng đề xuất</td><td>Kế toán trưởng</td><td class="num">2</td><td><button class="wf-b">Xem bản chụp</button></td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-card">
      <h5>Lịch sử thay đổi <b class="wf-n">3</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Thời điểm</th><th>Người thao tác</th><th>Thao tác</th><th>Trường đã đổi</th></tr>
        </thead>
        <tbody>
          <tr><td>06/01/2027 08:05</td><td>Kế toán trưởng</td><td>Sửa</td><td>Số ngày được nợ mặc định phải trả: 30 thành 45</td></tr>
          <tr><td>05/01/2027 11:20</td><td>Kế toán trưởng</td><td>Sửa</td><td>Số ngày được nợ phải trả tại Mindra: 30 thành 45</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: đối tác Đang dùng, sau bước 12 của mục 5 và sau lần sửa số ngày được nợ phải trả mặc định lúc 08:05 ngày 06/01/2027 (FIN-21 mục 5, bước 2); người xem là Kế toán trưởng, đang làm việc ở Hoàn Long, có quyền Tạo, Sửa, Xóa nên thấy đủ các nút. Hoàn Long chưa có thiết lập riêng nên theo số mặc định 45. DT00125 là tổ chức nên số tài khoản hiện đủ; với đối tác cá nhân, số giấy tờ và số tài khoản hiện dạng che, kèm nút "Hiện" cho người có quyền Sửa (QT-34). Dòng tên gọi khác nguồn Gộp không có nút Xóa.</p>
```

**Luồng chính**

1. Hệ thống hiện trang chi tiết gồm các phần: <br>- Thông tin chung: các trường của Bảng 4.2, thêm nguồn tạo, mã cũ, số giấy tờ khác (QT-13.3 f). Mã cũ gồm mã trước khi đổi và mã các đối tác đã gộp vào, mỗi mã kèm liên kết. <br>- **Tên gọi khác**. <br>- **Tài khoản ngân hàng**. <br>- **Thiết lập theo pháp nhân**. <br>- Tệp đính kèm (FIN-21 FIN_Nhat ky va kiem toan, 4.5 đến 4.7). <br>- Lịch sử gộp, chỉ hiện khi đối tác đã tham gia một lần gộp. <br>- Lịch sử thay đổi. <br>Số giấy tờ, số tài khoản của đối tác cá nhân hiện dạng che (QT-34).
2. Phần Thiết lập theo pháp nhân chỉ hiện các công ty mà người dùng có quyền Xem trên FIN-03 tại công ty đó (QT-19). Ví dụ: một người chỉ giữ **vai trò** ở Mindra thì chỉ thấy dòng Mindra. Giám đốc Mindra giữ thêm Người lập phiếu ở Hoàn Long nên thấy cả hai dòng. Người giữ thêm vai trò Xem báo cáo ở một công ty cũng thấy dòng của công ty đó.
3. Phần Lịch sử thay đổi lấy từ **nhật ký truy cập** (FIN-21), mới nhất ở trên.
4. Mỗi nút chỉ hiện với người có đúng quyền (QT-19):<br>- "Sửa", "Đổi mã", "Thêm tài khoản", "Thêm tệp", "Gỡ tệp", "Hiện", nút "Xóa" ở dòng tên gọi khác cần quyền Sửa (FIN-21 QT-30). <br>- "Đề xuất gộp" cần quyền Tạo. <br>- "Ngừng dùng", "Dùng lại", "Xóa" cần quyền Xóa. Các nút ở từng dòng tài khoản ngân hàng theo 4.5, nút "Sửa" ở từng dòng thiết lập theo 4.7. <br>- Người có quyền Xem mở và tải tệp đính kèm.
5. Phần Tên gọi khác có cột: tên, nguồn sinh (Dùng đối tác này, Gộp, Đổi tên), người, thời điểm. Người có quyền Sửa thấy nút "Xóa" ở dòng nguồn "Dùng đối tác này". Bấm thì hệ thống hỏi "Xóa tên gọi khác Cty Thiết bị An Phú? Từ nay gõ tên này sẽ không ra đối tác này nữa" với nút "Không" và "Xóa" màu đỏ. Dòng nguồn Gộp và Đổi tên không có nút (QT-26 c).
6. Phần Lịch sử gộp hiện ở trang của đối tác bị gộp và đối tác giữ lại, mỗi lần gộp một dòng. Cột: thời điểm, đối tác bị gộp, đối tác giữ lại, căn cứ, người xác nhận, nội dung xác minh, số chứng từ đã chuyển. Bấm "Xem bản chụp" thì hệ thống mở **bản chụp dữ liệu** chỉ đọc và danh sách chứng từ đã chuyển. Người có quyền Xem FIN-03 xem được.

**Luồng ngoại lệ**

1. 1a. Đối tác ở **trạng thái** Đã gộp: đầu trang hiện "Đối tác này đã gộp vào DT00125 Công ty TNHH Vật tư Minh An". Dòng này kèm liên kết tới **đối tác giữ lại**. Trang ẩn mọi nút thao tác: Sửa, Đổi mã, **Đề xuất gộp**, Ngừng dùng, Xóa, Thêm **tài khoản**, Thêm tệp. Nút Xóa ở tên gọi khác và nút Sửa ở phần Thiết lập theo pháp nhân cũng ẩn.
2. 1b. Đối tác có **yêu cầu đổi mã** Chờ duyệt: đầu trang hiện "Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt". Dòng này là liên kết mở thẳng yêu cầu (QT-24.2 f). Nút "Đổi mã" bị khóa (QT-24.1, 4.10).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

