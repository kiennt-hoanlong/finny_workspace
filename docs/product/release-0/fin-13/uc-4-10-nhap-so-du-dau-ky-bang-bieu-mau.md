# FIN-13 UC 4.10 Nhập số dư đầu kỳ bằng biểu mẫu

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.10 Nhập số dư đầu kỳ bằng biểu mẫu

| Mục | Nội dung |
| --- | --- |
| Tên use case | Nhập số dư đầu kỳ bằng biểu mẫu |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần nhập số dư đầu kỳ bằng biểu mẫu, kèm tệp bằng chứng. Nhờ vậy số dư chuyển từ MISA sang Finny đủ chi tiết theo đối tượng. |
| Tác nhân | Người có quyền Tạo: tạo đợt, thêm dòng.<br>Người có quyền Sửa: sửa dòng, gắn, thay, gỡ tệp.<br>Người có quyền Xóa: xóa dòng, xóa đợt.<br>Người có quyền Xem: mở đợt chỉ để xem, không có nút. |
| Mô tả ngắn | Người dùng tạo **đợt số dư đầu kỳ** của công ty và gắn tệp bảng cân đối **tài khoản** của hệ thống cũ. Người dùng nhập từng dòng **số dư** theo **tài khoản**, **đối tượng**, dự án, **nguồn tiền**, loại tiền. Dòng 111, 112 gắn thêm **tệp bằng chứng số dư**. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty (**pháp nhân**) của bản ghi đang hoạt động; công ty ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen). **Năm tài chính** và kỳ đầu tiên dùng Finny đã khai ở FIN-02 FIN_Danh muc ke toan. Danh mục tài khoản, **đối tác**, nguồn tiền đã có. |
| Điều kiện kích hoạt | Thêm: người dùng có quyền Tạo trên FIN-13 FIN_But toan va so cai ở công ty. Người dùng chọn menu "Kế toán", mục "Số dư đầu kỳ". Sửa dòng: người dùng có quyền Sửa. Xóa dòng hoặc đợt: người dùng có quyền Xóa. Xem: người có quyền Xem mở mục "Số dư đầu kỳ". |
| Quan hệ | Mở rộng: Nhập **số dư đầu kỳ** từ Excel (4.11). Tiếp theo: Xác nhận và mở lại số dư đầu kỳ (4.12). |
| Quy tắc áp dụng | QT-12, QT-13, QT-44, QT-45, QT-46, QT-47, QT-51, QT-52, QT-60, QT-74 |
| Kết quả | Đợt số dư đầu kỳ ở trạng thái Đang nhập, có các dòng đã nhập. Đợt chưa ảnh hưởng sổ và số dư. |
| Kết quả khi không thành công | Dòng không được lưu, đợt giữ nguyên; hệ thống báo lỗi theo luồng ngoại lệ. |

**Wireframe: Đợt số dư đầu kỳ và hộp thoại Thêm dòng**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Số dư đầu kỳ</h4>
      <span class="wf-chip">Đang nhập</span>
      <span class="wf-actions"><button class="wf-b danger">Xóa đợt</button><button class="wf-b">Nhập từ Excel</button><button class="wf-b primary">Xác nhận số dư đầu kỳ</button></span>
    </div>
    <div class="wf-row">
      <span class="wf-in ro">Pháp nhân: Mindra</span>
      <span class="wf-in sel">Năm tài chính: 2027</span> <b class="wf-n">1</b>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Ngày chốt số dư <i>*</i></label><span class="wf-in date">31/12/2026</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Ghi chú</label><span class="wf-in ph">Nhập ghi chú</span></div>
      <div class="wf-f full"><label>Tệp bảng cân đối tài khoản của hệ thống cũ <i>*</i></label><span class="wf-in">bang-can-doi-tai-khoan-misa-31-12-2026.xlsx</span> <b class="wf-n">2</b></div>
      <div class="wf-f full"><label>Tệp khác</label><span class="wf-in ph">Biên bản đối chiếu công nợ, tờ khai bảo hiểm (không bắt buộc)</span></div>
    </div>
    <div class="wf-row"><button class="wf-b">Thêm dòng</button> <b class="wf-n">3</b></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tác</th><th>Nhân viên</th><th>Nguồn tiền</th><th>Dư Nợ</th><th>Dư Có</th><th>Tệp bằng chứng</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>111</td><td></td><td></td><td>Quỹ tiền mặt Mindra</td><td class="num">50.000.000</td><td></td><td>bien-ban-kiem-quy-31-12-2026.pdf</td><td>Sửa · Xóa <b class="wf-n">6</b></td></tr>
        <tr><td>131</td><td>DT00140</td><td></td><td></td><td class="num">220.000.000</td><td></td><td></td><td>Sửa · Xóa</td></tr>
        <tr><td>141</td><td></td><td>NV012 Trưởng bộ phận QC</td><td></td><td class="num">10.000.000</td><td></td><td></td><td>Sửa · Xóa</td></tr>
        <tr><td>331</td><td>DT00125</td><td></td><td></td><td></td><td class="num">120.000.000</td><td></td><td>Sửa · Xóa</td></tr>
        <tr><td colspan="8">… và 4 dòng khác</td></tr>
        <tr><td colspan="4"><b>Tổng dư Nợ, tổng dư Có</b> <b class="wf-n">5</b></td><td class="num"><b>1.380.000.000</b></td><td class="num"><b>1.180.000.000</b></td><td colspan="2">Chênh lệch: 200.000.000</td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Lượt nhập <b class="wf-n">7</b></h5>
    <table class="wf-t">
      <thead>
        <tr><th>Thời điểm</th><th>Người tải</th><th>Tên tệp</th><th>Trạng thái</th><th>Tổng dòng</th><th>Đã nhập</th><th>Lỗi</th><th>Bỏ qua</th></tr>
      </thead>
      <tbody>
        <tr><td>05/01/2027 09:10</td><td>Kế toán trưởng</td><td>so-du-dau-ky-mindra.xlsx</td><td>Hoàn tất</td><td class="num">9</td><td class="num">8</td><td class="num">1</td><td class="num">0</td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm dòng</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Tài khoản <i>*</i></label><span class="wf-in sel">4211</span></div>
    <div class="wf-f"><label>Đối tác</label><span class="wf-in sel ph">Chọn đối tác</span></div>
    <div class="wf-f"><label>Nhân viên</label><span class="wf-in sel ph">Chọn nhân viên</span></div>
    <div class="wf-f"><label>Dự án</label><span class="wf-in sel ph">Chọn dự án</span></div>
    <div class="wf-f"><label>Nguồn tiền</label><span class="wf-in sel ph">Chọn nguồn tiền</span></div>
    <div class="wf-f"><label>Loại tiền</label><span class="wf-in sel">VND</span></div>
    <div class="wf-f"><label>Tỷ giá</label><span class="wf-in ph">0</span></div>
    <div class="wf-f"><label>Dư Nợ</label><span class="wf-in ph">0</span></div>
    <div class="wf-f"><label>Dư Có</label><span class="wf-in">200.000.000</span></div>
    <div class="wf-f"><label>Dư Nợ nguyên tệ</label><span class="wf-in ph">0</span></div>
    <div class="wf-f"><label>Dư Có nguyên tệ</label><span class="wf-in ph">0</span></div>
    <div class="wf-f"><label>Số dư theo bằng chứng</label><span class="wf-in ph">0</span></div>
    <div class="wf-f"><label>Tệp bằng chứng</label><span class="wf-in ph">Chọn tệp</span></div>
  </div>
  <small>Số dư theo bằng chứng và tệp bằng chứng bắt buộc với dòng 111, 112</small>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 6 của ví dụ, đợt đã có tệp bảng cân đối của hệ thống cũ và 8 dòng nhập từ Excel; Kế toán trưởng đang thêm dòng 4211 dư Có 200.000.000, là lợi nhuận năm 2026 ghi ở 4212 trên MISA (QT-74.2), để tổng dư Nợ bằng tổng dư Có.</p>
```

**Luồng chính**

1. Ở công ty đang làm việc, người dùng chọn **năm tài chính**, bấm "Tạo đợt số dư đầu kỳ". Chưa có đợt thì trang hiện trạng thái trống (ngoại lệ 1c).
2. Hệ thống tạo đợt ở trạng thái Đang nhập. Hệ thống điền **ngày chốt số dư** là ngày liền trước ngày đầu của kỳ đầu tiên (QT-45). Người dùng gắn tệp bảng cân đối tài khoản của hệ thống cũ tại ngày chốt số dư, nhập ghi chú nếu cần. Người dùng gắn thêm "Tệp khác" nếu cần, ví dụ biên bản đối chiếu công nợ.
3. Người dùng bấm "Thêm dòng", nhập theo Bảng 4.10, bấm "Lưu". Ô tài khoản chỉ có **tài khoản chi tiết nhất** (QT-74.1). Nếu năm bắt đầu dùng Finny từ kỳ đầu năm thì ô tài khoản không có 4212 (QT-74.2). Với dòng 111, 112, người dùng nhập thêm số dư theo bằng chứng và gắn tệp bằng chứng số dư. Tệp này là biên bản kiểm quỹ cho 111; sao kê hoặc giấy xác nhận số dư của ngân hàng cho 112.
4. Hệ thống kiểm tra dòng theo ngoại lệ 4a đến 4e rồi lưu.
5. Hệ thống luôn hiện tổng **dư Nợ**, tổng **dư Có** và chênh lệch của cả đợt. Hệ thống đánh dấu vàng dòng còn thiếu nguồn tiền, đối tượng hoặc tệp bằng chứng. Hệ thống cũng đánh dấu vàng dòng có số dư theo bằng chứng khác số dư của dòng (QT-47).
6. Khi đợt ở trạng thái Đang nhập hoặc Đã mở lại, người có quyền Sửa sửa được dòng, người có quyền Xóa xóa được dòng. Người có quyền Sửa cũng thay hoặc gỡ được tệp bảng cân đối, tệp khác và tệp bằng chứng của dòng. <br>- Đợt chưa xác nhận lần nào: tệp gỡ hẳn. <br>- Đợt đã xác nhận ít nhất một lần: tệp chỉ được đánh dấu đã gỡ, lý do bắt buộc, tệp vẫn giữ (FIN-21 QT-19). <br>- Đợt Chờ Tổng giám đốc xác nhận hoặc Đã xác nhận: mọi tệp bị khóa.
7. Trang đợt có phần "Lượt nhập": mỗi lượt nhập Excel một dòng, gồm thời điểm, người tải, tên tệp, trạng thái, tổng số dòng, số dòng Đã nhập, Lỗi, Bỏ qua. Bấm một dòng thì hệ thống mở lại màn hình kết quả của lượt đó (4.11 bước 5). Người có quyền Tạo tải được tệp lỗi; người có quyền Xem tải được tệp gốc.

**Luồng ngoại lệ**

1. 1a. Công ty đã có đợt số dư đầu kỳ của năm đó: hệ thống mở đợt đã có, không tạo đợt mới (QT-44).
2. 1b. Người dùng chọn năm không phải năm bắt đầu dùng Finny, ví dụ 2028: hệ thống không tạo đợt, hiện "Năm 2028 không phải năm bắt đầu dùng Finny. Số dư đầu năm lấy từ số dư cuối năm 2027" (QT-44).
3. 1c. Công ty chưa có đợt: người có quyền Tạo thấy "Mindra chưa có đợt số dư đầu kỳ năm 2027. Hãy bấm Tạo đợt số dư đầu kỳ" kèm nút "Tạo đợt số dư đầu kỳ". Người không có quyền Tạo thấy "Chưa có đợt số dư đầu kỳ năm 2027".
4. 4a. Dòng trùng dòng đã có ở cả sáu thông tin: hệ thống không lưu, hiện "Đã có dòng số dư cho tài khoản và đối tượng này. Hãy sửa dòng đã có". Sáu thông tin là tài khoản, **đối tác**, nhân viên, dự án, nguồn tiền, loại tiền (QT-46).
5. 4b. Người dùng nhập cả dư Nợ lẫn dư Có, hoặc để cả hai bằng 0, hoặc nhập số âm: hệ thống không lưu, hiện "Dòng số dư chưa đúng. Hãy nhập dư Nợ hoặc dư Có, số tiền lớn hơn 0" (QT-46).
6. 4c. Dòng ngoại tệ thiếu **tỷ giá** hoặc số nguyên tệ: hệ thống không lưu, hiện "Dòng ngoại tệ chưa có tỷ giá hoặc số nguyên tệ. Hãy nhập đủ".
7. 4d. Người dùng gõ thẳng số hiệu 4212, hoặc sửa một dòng cũ có 4212, khi kỳ đầu tiên là kỳ đầu năm tài chính. Ô chọn tài khoản đã ẩn 4212 (bước 3), nên chỉ gặp trường hợp này khi gõ thẳng hoặc sửa dòng cũ: hệ thống không lưu, hiện "Lợi nhuận năm trước ghi vào 4211. Hãy cộng số dư 4212 ở MISA vào dòng 4211" (QT-74.2).
8. 4e. Tài khoản không phải tài khoản chi tiết nhất. Ô chọn tài khoản đã ẩn các tài khoản này (bước 3), nên chỉ gặp khi gõ thẳng số hiệu hoặc sửa dòng cũ: hệ thống không lưu, hiện "Tài khoản 112 có tài khoản con. Hãy chọn tài khoản chi tiết nhất" (QT-74.1).
9. 6a. Đợt ở trạng thái Chờ Tổng giám đốc xác nhận hoặc Đã xác nhận: hệ thống ẩn các nút thêm, sửa, xóa dòng (QT-46). Đợt Chờ Tổng giám đốc xác nhận thì đầu trang hiện "Số dư đầu kỳ đang chờ Tổng giám đốc xác nhận". Đợt Đã xác nhận thì đầu trang hiện "Số dư đầu kỳ đã xác nhận. Hãy nhờ người có quyền mở lại đợt nếu cần sửa". Chỉ người có **quyền Mở lại** trên FIN-13 mở lại được đợt (4.12). Đợt Chờ Tổng giám đốc xác nhận có thêm liên kết "Xem yêu cầu xác nhận" ở đầu trang, mở yêu cầu ở FIN-21 để người gửi rút được.
10. 6b. Người có quyền Xóa bấm "Xóa đợt" khi đợt ở trạng thái Đang nhập (chưa xác nhận lần nào): hệ thống hỏi "Xóa đợt số dư đầu kỳ năm 2027 cùng 18 dòng?" với nút "Không" và nút đỏ "Xóa đợt". Người dùng bấm "Xóa đợt" thì hệ thống xóa đợt cùng mọi dòng. Đợt Đã xác nhận hoặc Đã mở lại thì không có nút này (QT-51).
11. 6c. Đợt Đang nhập nhưng đã xác nhận ít nhất một lần, rồi người gửi rút yêu cầu hoặc Tổng giám đốc từ chối: không có nút "Xóa đợt". Kế toán sửa dòng rồi bấm "Xác nhận số dư đầu kỳ" lại (QT-51 h).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra chỉ có quyền Xem trên FIN-13 FIN_But toan va so cai ở Mindra. | Mở "Kế toán › Số dư đầu kỳ". | Không có nút "Tạo đợt số dư đầu kỳ", "Thêm dòng", "Nhập từ Excel" (QT-61 c). |

**Bảng 4.10 Dữ liệu dòng số dư đầu kỳ**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tài khoản | **Tài khoản chi tiết nhất**, đang dùng | Có | Số hiệu, tối đa 20 ký tự | 331 |
| 2 | Đối tác | Bắt buộc khi xác nhận, với **tài khoản theo dõi công nợ theo đối tượng** (QT-12, QT-47). | Tùy tài khoản | Chọn theo mã đối tác, tối đa 30 ký tự | DT00125 |
| 3 | Nhân viên | Bắt buộc khi xác nhận, với tài khoản 141. | Tùy tài khoản | Chọn theo mã nhân viên, tối đa 30 ký tự | |
| 4 | Dự án | | Không | Chọn từ danh sách | |
| 5 | Nguồn tiền | Bắt buộc khi xác nhận, với tài khoản 111, 112. Nhờ đó có số dư đầu kỳ của từng quỹ, từng tài khoản ngân hàng. | Tùy tài khoản | Chọn theo mã nguồn tiền, tối đa 30 ký tự | |
| 6 | Loại tiền | Mặc định đồng Việt Nam | Không | Mã loại tiền 3 chữ cái | VND |
| 7 | Tỷ giá | Bắt buộc khi loại tiền khác đồng Việt Nam. | Tùy loại tiền | Số dương, tối đa 6 chữ số thập phân | |
| 8 | Dư Nợ | Theo **đồng tiền hạch toán** | Một trong hai | Số tiền đồng, không có phần thập phân | |
| 9 | Dư Có | Theo đồng tiền hạch toán | Một trong hai | Số tiền đồng, không có phần thập phân | 120.000.000 |
| 10 | Dư Nợ **nguyên tệ** | Chỉ với dòng **ngoại tệ** | Tùy loại tiền | Số, hai chữ số thập phân | |
| 11 | Dư Có nguyên tệ | Chỉ với dòng ngoại tệ | Tùy loại tiền | Số, hai chữ số thập phân | |
| 12 | Số dư theo bằng chứng | Số dư ghi trên tệp bằng chứng. Số này phải bằng số dư của dòng (QT-47 g). Với dòng ngoại tệ, nhập số nguyên tệ theo sao kê và so với số dư nguyên tệ của dòng. | Khi xác nhận, với tài khoản 111, 112 | Số, hai chữ số thập phân | 50.000.000 |
| 13 | Tệp bằng chứng | **Tệp bằng chứng số dư**: biên bản kiểm quỹ (111), sao kê hoặc giấy xác nhận số dư của ngân hàng (112). Dòng tài khoản khác gắn được, ví dụ biên bản đối chiếu công nợ cho 131. | Bắt buộc khi xác nhận, với tài khoản 111, 112; dòng khác không bắt buộc | PDF, ảnh | bien-ban-kiem-quy-31-12-2026.pdf |

Thông tin của đợt gồm:

- Công ty và năm tài chính.
- Ngày chốt số dư: bắt buộc, ví dụ 31/12/2026.
- Tệp bảng cân đối tài khoản của hệ thống cũ tại ngày chốt số dư: bắt buộc khi xác nhận (QT-47 f). Ví dụ: bang-can-doi-tai-khoan-misa-31-12-2026.xlsx.
- Tệp khác: không bắt buộc, nhiều tệp. Ví dụ: biên bản đối chiếu công nợ, tờ khai bảo hiểm, bổ sung khi Tổng giám đốc yêu cầu.
- Ghi chú.
- Lượt nhập: danh sách lượt nhập Excel của đợt (bước 7).

