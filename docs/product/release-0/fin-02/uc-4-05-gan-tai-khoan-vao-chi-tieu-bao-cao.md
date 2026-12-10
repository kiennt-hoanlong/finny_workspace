# FIN-02 UC 4.5 Gắn tài khoản vào chỉ tiêu báo cáo

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Gắn tài khoản vào chỉ tiêu báo cáo

| Mục | Nội dung |
| --- | --- |
| Tên use case | Gắn tài khoản vào chỉ tiêu báo cáo |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần gắn tài khoản vào từng chỉ tiêu của B01, B02, B03. Mục đích: báo cáo tài chính lấy đúng số liệu từ sổ kế toán. |
| Tác nhân | Người có **quyền** Tạo: thêm **dòng gắn tài khoản**. Người có quyền Sửa: sửa dòng. Người có quyền Xóa: xóa dòng. |
| Mô tả ngắn | Người dùng xem các chỉ tiêu của **mẫu báo cáo** B01, B02, B03. Với mỗi chỉ tiêu, người dùng khai báo lấy số từ **tài khoản** nào, theo cách nào. **Báo cáo tài chính** (FIN-14 FIN_Bao cao tai chinh va hop nhat) dùng khai báo này để lấy số liệu. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Mẫu báo cáo B01, B02, B03 đã **nạp sẵn** (QT-24). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02, chọn menu "Danh mục › Chỉ tiêu báo cáo". Nút thêm, sửa, xóa dòng chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-04, QT-24 đến QT-26, QT-62, QT-85 |
| Kết quả | Chỉ tiêu có danh sách **dòng gắn tài khoản** đúng quy tắc. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình Chỉ tiêu báo cáo và hộp thoại Thêm dòng**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Chỉ tiêu báo cáo</h4>
      <small>Danh mục › Chỉ tiêu báo cáo</small>
    </div>
    <div class="wf-tabs"><span class="on">B01 Báo cáo tình hình tài chính <b class="wf-n">1</b></span><span>B02 Báo cáo kết quả hoạt động kinh doanh</span><span>B03 Báo cáo lưu chuyển tiền tệ</span></div>
    <div class="wf-row"><span class="wf-chip">Khuôn khổ: Chuẩn Việt Nam Thông tư 99</span></div>
    <table class="wf-t">
      <thead>
        <tr><th>Mã số <b class="wf-n">2</b></th><th>Tên</th><th>Dòng tổng</th><th>Công thức</th><th>Ghi âm</th><th>Số dòng tài khoản đã gắn</th></tr>
      </thead>
      <tbody>
        <tr><td>100</td><td>Tài sản ngắn hạn</td><td>☑</td><td>110+120+130</td><td>☐</td><td class="num">0</td></tr>
        <tr class="sel"><td>131</td><td>└ Phải thu ngắn hạn của khách hàng <b class="wf-n">3</b></td><td>☐</td><td></td><td>☐</td><td class="num">0</td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và các chỉ tiêu khác của mẫu B01</div>
    <div class="wf-card">
      <h5>Dòng gắn tài khoản của chỉ tiêu 131 Phải thu ngắn hạn của khách hàng</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Tài khoản</th><th>Cách lấy số</th><th>Tài khoản đối ứng</th><th>Dấu</th><th>Kỳ hạn</th></tr>
        </thead>
        <tbody>
        </tbody>
      </table>
      <button class="wf-b">Thêm dòng</button> <b class="wf-n">4</b>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm dòng</h5>
  <div class="wf-form">
    <div class="wf-f full"><label>Chỉ tiêu <i>*</i></label><span class="wf-in ro">B01, mã số 131 Phải thu ngắn hạn của khách hàng</span></div>
    <div class="wf-f"><label>Tài khoản <i>*</i></label><span class="wf-in sel">131</span></div>
    <div class="wf-f"><label>Tài khoản đối ứng</label><span class="wf-in sel"></span></div>
    <div class="wf-f full"><label>Cách lấy số <i>*</i></label><span class="wf-in sel">Tổng dư Nợ chi tiết theo đối tác</span> <b class="wf-n">4</b></div>
    <div class="wf-f full"><label>Các cách chọn được cho 131</label><span class="wf-in ro">Tổng dư Nợ, Tổng dư Có chi tiết theo đối tác hoặc từng đối tượng</span> <b class="wf-n">5b</b></div>
    <div class="wf-f"><label>Dấu <i>*</i></label><span class="wf-rad on">Cộng</span> <span class="wf-rad">Trừ</span></div>
    <div class="wf-f"><label>Kỳ hạn <i>*</i></label><span class="wf-in sel">Ngắn hạn</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button></div>
</div>
<p class="wf-cap">Trạng thái: bước 4, thêm dòng cho chỉ tiêu 131 của B01, chỉ tiêu chưa có dòng gắn nào. Tài khoản 131 lưỡng tính nên ô Cách lấy số không có Số dư thuần, Dư Nợ, Dư Có thường.</p>
```

**Luồng chính**

1. Người dùng chọn mẫu báo cáo: B01 **Báo cáo tình hình tài chính**, B02 **Báo cáo kết quả hoạt động kinh doanh**, B03 **Báo cáo lưu chuyển tiền tệ**. Mỗi mẫu ghi rõ khuôn khổ: Chuẩn Việt Nam **Thông tư 99**, Chuẩn Việt Nam **Thông tư 133** (số đã chuyển đổi), hoặc Quản trị.
2. Hệ thống hiện cây chỉ tiêu theo thứ tự hiển thị. Mỗi chỉ tiêu có:
   - mã số, tên;
   - đánh dấu dòng tổng;
   - công thức cộng trừ từ các chỉ tiêu khác, ví dụ 110+120+130;
   - đánh dấu **ghi âm** (số trong ngoặc đơn);
   - số dòng tài khoản đã gắn.
3. Người dùng bấm vào một chỉ tiêu. Hệ thống hiện các dòng gắn tài khoản của chỉ tiêu.
4. Người dùng bấm "Thêm dòng", nhập các trường theo Bảng 4.5, bấm "Lưu".
5. Hệ thống kiểm tra theo các bước 5a đến 5c, rồi lưu và ghi nhật ký. Thao tác được đưa vào báo cáo ngoại lệ của tháng (QT-85). Báo cáo tài chính đã lập giữ nguyên số đã lấy.
6. Người dùng sửa hoặc xóa một dòng gắn tài khoản. Hệ thống kiểm tra như bước 5, ghi nhật ký và đưa vào báo cáo ngoại lệ.

Quy tắc hiển thị:

- Thuộc tính của chỉ tiêu (mã số, tên, công thức, dòng tổng, ghi âm) là dữ liệu **nạp sẵn**, chỉ xem. Không có nút thêm, xóa chỉ tiêu (QT-24).
- Ô tài khoản ở bước 4 chỉ hiện **tài khoản dùng chung** (QT-04).
- Với **tài khoản lưỡng tính**, ô **cách lấy số** ở bước 4 chỉ hiện các cách chi tiết theo **đối tác** hoặc từng đối tượng (QT-26).

**Luồng ngoại lệ**

- 5a. Trùng dòng đã có: hệ thống không lưu, hiện "Dòng này đã có trong chỉ tiêu. Hãy sửa dòng đã có" (QT-25).
- 5b. Người dùng chọn **cách lấy số** là **Số dư thuần**, **Dư Nợ** hoặc **Dư Có** thường cho **tài khoản lưỡng tính**: hệ thống không lưu (QT-26). Ví dụ: gửi thẳng dữ liệu không qua màn hình. Hệ thống hiện "Tài khoản 131 là tài khoản lưỡng tính. Hãy chọn cách lấy số chi tiết theo đối tác hoặc từng đối tượng".
- 5c. Thiếu trường bắt buộc: hệ thống không lưu, hiện "Chưa nhập Cách lấy số. Hãy nhập Cách lấy số".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận kinh doanh giữ vai trò Quản lý ở Hoàn Long, chỉ có quyền Xem ở FIN-02. | Mở chỉ tiêu 131 của B01. | Xem được các dòng gắn tài khoản. Không có nút "Thêm dòng", sửa, xóa. |

**Bảng 4.5 Dữ liệu dòng gắn tài khoản của chỉ tiêu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Chỉ tiêu | Cố định theo chỉ tiêu đang mở | Chữ, chỉ xem | Có | B01, mã số 131 Phải thu ngắn hạn của khách hàng |
| 2 | Tài khoản | Chọn trong tài khoản dùng chung | Ô chọn tài khoản | Có | 131 |
| 3 | Cách lấy số | Tài khoản lưỡng tính chỉ chọn được các cách chi tiết theo đối tác hoặc từng đối tượng (QT-26). Danh sách đủ có 13 cách:<br>- **Dư Nợ**<br>- **Dư Có**<br>- Số dư thuần<br>- Phát sinh Nợ<br>- Phát sinh Có<br>- Tổng dư Nợ chi tiết theo **đối tác**<br>- Tổng dư Có chi tiết theo đối tác<br>- Tổng dư Nợ chi tiết từng đối tượng (đối tác và nhân viên)<br>- Tổng dư Có chi tiết từng đối tượng<br>- Tổng dư Nợ từng **tài khoản chi tiết**<br>- Tổng dư Có từng tài khoản chi tiết<br>- Theo chỉ tiêu lưu chuyển tiền trên giao dịch tiền<br>- Dư Nợ đầu kỳ | Ô chọn | Có | Tổng dư Nợ chi tiết theo đối tác |
| 4 | **Tài khoản đối ứng** | Dùng cho B02, B03 khi chỉ lấy **số phát sinh** đối ứng với một tài khoản | Ô chọn tài khoản | Không | 911 |
| 5 | Dấu | Cộng hoặc Trừ khi tổng hợp vào chỉ tiêu | Ô chọn | Có | Cộng |
| 6 | **Kỳ hạn** | Ngắn hạn: còn lại từ 12 tháng trở xuống. Dài hạn: trên 12 tháng. Hoặc Không tách. Dùng cho 131, 1283, 1388, 242, 244, 331, 3387, 341, 344. <br>Nguồn ngày đến hạn: <br>- 3387 và 242: theo lịch phân bổ còn lại. <br>- 131, 331: theo ô Hạn thanh toán trên dòng bút toán (FIN-13 Bảng 4.2b, FIN-03 QT-09). Dòng để trống ô này tính là ngắn hạn. <br>- 1283, 341, 344: theo ngày đáo hạn trên khoản vay hoặc hợp đồng (FIN-10 QT-23). <br>- tài khoản khác chỉ được chọn Không tách. <br>Dòng thiếu ngày đến hạn xếp vào ngắn hạn. Báo cáo hiện cảnh báo "Có 3 khoản chưa có ngày đến hạn, đã xếp vào ngắn hạn". | Ô chọn | Có | Ngắn hạn |

