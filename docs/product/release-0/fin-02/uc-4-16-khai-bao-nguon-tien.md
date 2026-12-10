# FIN-02 UC 4.16 Khai báo nguồn tiền

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.16 Khai báo nguồn tiền

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo nguồn tiền |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo nguồn tiền của từng công ty và chờ Tổng giám đốc xác nhận. Mục đích: nhập được số dư đầu kỳ và ghi bút toán tiền theo từng quỹ, từng tài khoản ngân hàng mà Tổng giám đốc đã biết. |
| Tác nhân | Người có **quyền** Tạo: thêm.<br>Người có quyền Sửa: sửa, đổi **người giữ quỹ**.<br>Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa.<br>Tổng giám đốc: xác nhận, nhận **thông báo kiểm soát**. |
| Mô tả ngắn | Người dùng khai báo quỹ tiền mặt, **tài khoản** ngân hàng, ví điện tử của từng công ty. **Dòng bút toán** và **số dư đầu kỳ** của tài khoản 111, 112 phải chọn **nguồn tiền**. Bốn việc sau chỉ có hiệu lực sau khi Tổng giám đốc xác nhận: tạo nguồn tiền, đổi người giữ quỹ, ngừng dùng, dùng lại. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Công ty có người dùng đang hoạt động đủ điều kiện giữ quỹ (QT-80). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Nguồn tiền". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-02, QT-59 đến QT-62, QT-77, QT-80, QT-83 đến QT-85 |
| Kết quả | Sau khi Tổng giám đốc xác nhận, nguồn tiền ở trạng thái Đang dùng. Nguồn tiền đó chọn được trên **bút toán** và số dư đầu kỳ của công ty đó. |
| Kết quả khi thất bại | Nguồn tiền không đổi. Nguồn tiền mới bị Tổng giám đốc từ chối thì không bao giờ chọn được trên bút toán. |

**Wireframe: Danh sách nguồn tiền và biểu mẫu Thêm nguồn tiền**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Nguồn tiền</h4>
      <small>Danh mục › Nguồn tiền</small>
      <span class="wf-actions"><button class="wf-b primary">Thêm nguồn tiền</button></span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Mã</th><th>Tên</th><th>Loại nguồn</th><th>Ngân hàng</th><th>Số tài khoản</th><th>Loại tiền</th><th>Tài khoản kế toán</th><th>Người giữ quỹ</th><th>Trạng thái</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>TM-HL</td><td>Quỹ tiền mặt Hoàn Long</td><td>Tiền mặt</td><td></td><td></td><td>VND</td><td>1111</td><td>Kế toán trưởng</td><td><span class="wf-chip on">Đang dùng</span> <span class="wf-chip warn">Chờ xác nhận đổi người giữ quỹ</span></td><td><button class="wf-b">Sửa</button> <button class="wf-b off">Đổi người giữ quỹ</button> <button class="wf-b">Xem sổ</button></td></tr>
        <tr><td>VCB-HL</td><td>Tiền gửi Vietcombank Hoàn Long</td><td>Ngân hàng</td><td>Vietcombank</td><td>0011001234567</td><td>VND</td><td>1121</td><td>Kế toán trưởng</td><td><span class="wf-chip on">Đang dùng</span></td><td><button class="wf-b">Sửa</button> <button class="wf-b">Đổi người giữ quỹ</button> <button class="wf-b">Ngừng dùng</button> <button class="wf-b">Xem sổ</button></td></tr>
        <tr><td>VCB2-HL</td><td>Tiền gửi USD Vietcombank Hoàn Long</td><td>Ngân hàng</td><td>Vietcombank</td><td>0011009876543</td><td>USD</td><td>1122</td><td>Kế toán trưởng</td><td><span class="wf-chip warn">Chờ xác nhận</span></td><td><button class="wf-b">Rút đề nghị</button></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Thêm nguồn tiền</h4>
      <small>Danh mục › Nguồn tiền</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Pháp nhân <i>*</i></label><span class="wf-in ro">Hoàn Long</span></div>
      <div class="wf-f"><label>Mã nguồn tiền <i>*</i></label><span class="wf-in">VCB-HL</span> <b class="wf-n">2</b></div>
      <div class="wf-f full"><label>Tên nguồn tiền <i>*</i></label><span class="wf-in">Tiền gửi Vietcombank Hoàn Long</span></div>
      <div class="wf-f full"><label>Loại nguồn <i>*</i></label><span class="wf-rad">Tiền mặt</span> <span class="wf-rad on">Ngân hàng</span> <span class="wf-rad">Ví điện tử</span></div>
      <div class="wf-f"><label>Ngân hàng <i>*</i></label><span class="wf-in sel">Vietcombank</span></div>
      <div class="wf-f"><label>Số tài khoản <i>*</i></label><span class="wf-in">0011001234567</span></div>
      <div class="wf-f"><label>Chi nhánh</label><span class="wf-in">Hà Nội</span></div>
      <div class="wf-f"><label>Loại tiền <i>*</i></label><span class="wf-in sel">VND</span></div>
      <div class="wf-f full"><label>Tài khoản kế toán</label><span class="wf-in sel err">1281</span><small class="wf-err">Nguồn tiền chỉ gắn tài khoản thuộc nhóm 111, 112. Hãy chọn tài khoản 111 hoặc 112; tiền gửi có kỳ hạn ghi tài khoản 1281</small> <b class="wf-n">3b</b></div>
      <div class="wf-f"><label>Người giữ quỹ <i>*</i></label><span class="wf-in sel">Kế toán trưởng</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Số dư tối thiểu</label><span class="wf-in">50.000.000</span></div>
      <div class="wf-f"><label>Mức tồn quỹ tối đa</label><span class="wf-in ph">Chỉ bắt buộc với quỹ tiền mặt</span></div>
      <div class="wf-f full"><label>Tệp xác nhận mở tài khoản <i>*</i></label><div class="wf-up">xac-nhan-mo-tk-vcb-hoan-long.pdf</div></div>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: hình trên là danh sách ở bước 1; nút trên dòng chỉ hiện với người có quyền tương ứng, nút Rút đề nghị chỉ hiện với người đề nghị. Đổi người giữ quỹ là nút riêng vì phải chờ Tổng giám đốc xác nhận; trong lúc chờ, dòng có nhãn Chờ xác nhận đổi người giữ quỹ. Hình dưới là bước 3b, khai báo nguồn tiền VCB-HL của Hoàn Long nhưng chọn nhầm tài khoản 1281 nên không lưu được.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách nguồn tiền của công ty đang chọn. Mỗi dòng có: mã, tên, loại nguồn, ngân hàng, số tài khoản, **loại tiền**, tài khoản kế toán, **người giữ quỹ**, trạng thái. Mỗi dòng có liên kết "Xem sổ" mở sổ chi tiết đã lọc sẵn nguồn tiền đó ở FIN-13, kỳ đang mở. Người không có quyền Xem ở FIN-13 thì không thấy liên kết.
2. Người có quyền Tạo bấm "Thêm nguồn tiền", nhập các trường theo Bảng 4.16, rồi bấm "Lưu".
   - Ô tài khoản kế toán hiện mọi **tài khoản được hạch toán**, gồm **tài khoản dùng chung** và **tài khoản riêng của pháp nhân**. Các tài khoản thuộc nhóm 111, 112 (ví dụ 1111, 1121, 1122) đứng đầu danh sách, dưới nhãn "Gợi ý". Các tài khoản còn lại xếp bên dưới theo số hiệu. Danh sách không bị giới hạn ở nhóm gợi ý. Hệ thống chỉ kiểm tra tài khoản có hợp lệ hay không khi người dùng bấm "Lưu" (bước 3b).
   - Ô người giữ quỹ bắt buộc, điền sẵn Kế toán trưởng. Ô này chỉ hiện người dùng đang hoạt động đủ điều kiện giữ quỹ tại công ty (QT-80). Công ty có đánh dấu Được kiêm nhiệm thì đó là người giữ **vai trò** Kế toán, **Kế toán trưởng** hoặc **Thủ quỹ**. Công ty không có đánh dấu này thì chỉ là người giữ vai trò Thủ quỹ.
3. Hệ thống kiểm tra (các bước 3a đến 3g), rồi lưu nguồn tiền ở trạng thái Chờ xác nhận và ghi nhật ký. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc (QT-59, QT-83). Màn hình hiện "Đã gửi Tổng giám đốc xác nhận nguồn tiền VCB-HL". Nguồn tiền Chờ xác nhận chưa chọn được trên bút toán. Trong lúc chờ, người đề nghị bấm được "Rút đề nghị" trên dòng đó. Hệ thống chuyển yêu cầu sang Đã rút, bỏ nguồn tiền khỏi danh mục (QT-59 j) và hiện "Đã rút đề nghị VCB2-HL".
4. Tổng giám đốc xác nhận (FIN-21 FIN_Nhat ky va kiem toan). Nguồn tiền chuyển sang Đang dùng. Người đề nghị nhận tin Lark về kết quả (QT-84 g). Người giữ quỹ nhận tin Lark "Bạn được giao giữ quỹ TM-HL của Hoàn Long từ 05/01/2027. Hãy mở Finny để xem mức tồn quỹ tối đa" (QT-80 g). Người giữ quỹ không có quyền Xem ở hàng FIN-02 tại công ty đó, ví dụ chỉ giữ vai trò Thủ quỹ ở Release 0, thì câu cuối của tin là "Hãy hỏi Kế toán trưởng mức tồn quỹ tối đa".
5. Hệ thống tự thêm ngân hàng của nguồn tiền vào danh sách **ngân hàng lấy tỷ giá** của công ty, theo loại tiền. Việc này xảy ra khi thỏa cả ba điều:
   - nguồn tiền có loại tiền là **ngoại tệ**;
   - nguồn tiền có ngân hàng;
   - ngân hàng đó chưa có trong danh sách của loại tiền đó (QT-77).

**Luồng sửa, đổi người giữ quỹ, ngừng dùng**

1. Người có quyền Sửa sửa nguồn tiền. Nguồn tiền đã có dòng bút toán hoặc dòng số dư đầu kỳ thì bốn ô bị khóa: ngân hàng, số tài khoản, loại tiền, tài khoản kế toán (QT-59). Các trường khác lưu ngay, có ghi nhật ký và gửi thông báo kiểm soát. Đổi **mức tồn quỹ tối đa** cũng gửi thông báo kiểm soát (QT-84). Người giữ quỹ nhận tin Lark "Mức tồn quỹ tối đa của quỹ TM-HL của Hoàn Long vừa được đổi. Hãy mở Finny để xem mức mới" (QT-80 g). Người giữ quỹ không có quyền Xem ở hàng FIN-02 thì câu cuối là "Hãy hỏi Kế toán trưởng mức mới".
2. Người có quyền Sửa đổi người giữ quỹ sang một người dùng khác đủ điều kiện theo QT-80. Việc đổi ở trạng thái Chờ xác nhận. Việc đổi chỉ có hiệu lực khi Tổng giám đốc xác nhận (QT-80, QT-83). Khi đó người giữ quỹ mới nhận tin như bước 4 của luồng chính. Người giữ quỹ cũ nhận tin "Quỹ TM-HL của Hoàn Long đã giao cho người giữ quỹ mới từ 05/01/2027. Hãy bàn giao quỹ" (QT-80 g).
3. Người có quyền Xóa bấm "Ngừng dùng" trên nguồn tiền có **số dư** trên sổ bằng 0. Đề nghị này chờ Tổng giám đốc xác nhận. Sau khi xác nhận, nguồn tiền Ngừng dùng không chọn được trên **chứng từ** mới. Bấm "Dùng lại" cũng cần Tổng giám đốc xác nhận (QT-59).
4. Người có quyền Xóa bấm "Xóa" trên nguồn tiền chưa được dùng. Hệ thống xóa và ghi nhật ký.

Danh sách mọi nguồn tiền kèm số dư cuối kỳ nằm trong **báo cáo ngoại lệ hằng tháng**. Tổng giám đốc dùng danh sách này để so với các tài khoản ngân hàng công ty thật sự có (QT-85).

**Luồng ngoại lệ**

- 3a. Mã đã có ở công ty này: hệ thống không lưu, hiện "Mã nguồn tiền đã tồn tại ở pháp nhân này. Hãy nhập mã khác" (QT-59).
- 3b. Tài khoản kế toán không thuộc nhóm 111, 112: hệ thống không lưu, hiện "Nguồn tiền chỉ gắn tài khoản thuộc nhóm 111, 112. Hãy chọn tài khoản 111 hoặc 112; tiền gửi có kỳ hạn ghi tài khoản 1281" (QT-60).
- 3c. Loại nguồn là Ngân hàng mà thiếu ngân hàng hoặc số tài khoản: hệ thống không lưu, hiện "Nguồn tiền ngân hàng chưa có ngân hàng hoặc số tài khoản. Hãy chọn ngân hàng và nhập số tài khoản".
- 3d. **Số dư** tối thiểu hoặc mức tồn quỹ tối đa âm: hệ thống không lưu, hiện "Giá trị không được nhỏ hơn 0. Hãy nhập lại".
- 3e. Loại nguồn là Tiền mặt mà chưa nhập mức tồn quỹ tối đa: hệ thống không lưu, hiện "Quỹ tiền mặt chưa có mức tồn quỹ tối đa. Hãy nhập mức tồn quỹ tối đa" (QT-59).
- 3f. Loại nguồn là Ngân hàng, thiếu tệp xác nhận mở tài khoản: hệ thống không lưu, hiện "Chưa có tệp xác nhận mở tài khoản của ngân hàng. Hãy đính kèm tệp" (QT-59).
- 3g. Người giữ quỹ để trống, hoặc không phải người dùng đang hoạt động đủ điều kiện giữ quỹ: hệ thống không lưu (QT-80). Công ty có đánh dấu Được kiêm nhiệm: hiện "Người giữ quỹ phải là người dùng đang giữ vai trò Kế toán, Kế toán trưởng hoặc Thủ quỹ tại Hoàn Long. Hãy chọn người khác". Công ty không có đánh dấu này: hiện "Người giữ quỹ phải là người dùng đang giữ vai trò Thủ quỹ tại Hoàn Long. Hãy chọn người khác".
- 4a. Tổng giám đốc từ chối: nguồn tiền không bao giờ được dùng, hệ thống báo cho người đề nghị. Nguồn tiền không còn trong danh mục; chỉ còn yêu cầu ở FIN-21 và nhật ký. Muốn khai báo lại thì người dùng tạo đề nghị mới, được dùng lại mã cũ (QT-59 j, QT-83).
- Sửa, bước 1a. Sửa ngân hàng, số tài khoản, loại tiền hoặc tài khoản kế toán của nguồn tiền đã có dòng bút toán: các ô này bị khóa. Hệ thống hiện câu báo nêu đúng ô bị khóa, ví dụ "Nguồn tiền đã có bút toán nên không sửa được Số tài khoản. Hãy tạo nguồn tiền mới nếu cần" (QT-59).
- Ngừng dùng, bước 3a. Số dư trên sổ khác 0: hệ thống không ngừng dùng, hiện "Nguồn tiền VCB-HL còn số dư 12.500.000 đồng nên chưa ngừng dùng được. Hãy chuyển hết số dư trước", kèm liên kết "Xem sổ" (QT-59).
- Xóa, bước 4a. Nguồn tiền đã được dùng: hệ thống không xóa, hiện "Nguồn tiền đã được dùng nên không xóa được. Hãy ngừng dùng nguồn tiền này" (QT-02).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Hoàn Long đã có nguồn tiền VCB-HL. | Thêm nguồn tiền cùng mã ở Mindra. | Lưu được, vì mã chỉ không trùng trong một công ty (QT-59). |
| 2 | Một dòng số dư đầu kỳ của tài khoản 1111. | Lưu mà chưa chọn nguồn tiền. | Không lưu (QT-61). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 3 | Giả định một người giữ vai trò Kế toán ở Hoàn Long đang giữ quỹ TM-HL, và tài khoản của người đó bị khóa. | Kế toán trưởng lập chứng từ chọn TM-HL, sau đó đổi người giữ quỹ sang chính mình. | Vẫn chọn được TM-HL và ghi sổ được. Việc đổi người giữ quỹ có hiệu lực khi Tổng giám đốc Hoàn Long xác nhận (QT-80). Kiểm cùng FIN-01 FIN_Quan tri va phan quyen. |
| 4 | Đề nghị tạo VCB2-HL bị Tổng giám đốc Hoàn Long từ chối. | Kế toán trưởng tạo lại nguồn tiền cùng mã VCB2-HL. | Lưu được ở Chờ xác nhận, vì lần tạo bị từ chối không còn trong danh mục (QT-59 j). |
| 5 | Tổng giám đốc Hoàn Long xác nhận tạo TM-HL. | Xem các tin đã gửi. | Tổng giám đốc chỉ có một thông báo kiểm soát, lúc tạo yêu cầu. Không có thông báo kiểm soát sau khi bấm xác nhận (QT-84 g). Người giữ quỹ nhận tin Lark giao quỹ, không có số tiền. |

**Bảng 4.16 Dữ liệu nhập của nguồn tiền**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Mã nguồn tiền | Duy nhất trong công ty (QT-59) | Chữ, tối đa 30 ký tự | Có | VCB-HL |
| 3 | Tên nguồn tiền | | Chữ, tối đa 200 ký tự | Có | Tiền gửi Vietcombank Hoàn Long |
| 4 | Loại nguồn | Tiền mặt, Ngân hàng, Ví điện tử | Ô chọn | Có | Ngân hàng |
| 5 | Ngân hàng | Chọn từ **danh mục** ngân hàng (FIN-03 QT-31). Cần có khi loại nguồn là Ngân hàng | Ô chọn ngân hàng | Tùy trường 4 | Vietcombank |
| 6 | Số tài khoản | Cần có khi loại nguồn là Ngân hàng | Chữ, tối đa 50 ký tự | Tùy trường 4 | 0011001234567 |
| 7 | Chi nhánh | | Chữ, tối đa 255 ký tự | Không | Hà Nội |
| 8 | Loại tiền | Chọn trong loại tiền Đang dùng | Ô chọn | Có | VND |
| 9 | Tài khoản kế toán | Chọn trong mọi tài khoản được hạch toán. Nhóm 111, 112 đứng đầu danh sách, dưới nhãn "Gợi ý". Khi lưu, tài khoản phải thuộc nhóm 111, 112 (QT-60) | Ô chọn tài khoản | Không | 1121 |
| 10 | Người giữ quỹ | Người dùng đang hoạt động đủ điều kiện giữ quỹ theo QT-80, điền sẵn Kế toán trưởng. Đổi người giữ quỹ cần Tổng giám đốc xác nhận | Ô chọn người dùng | Có | Kế toán trưởng |
| 11 | Số dư tối thiểu | Mức để cảnh báo khi số dư xuống thấp (FIN-10 FIN_Ngan quy va nguon tien) | Số tiền, không âm | Không | 50.000.000 |
| 12 | Mức tồn quỹ tối đa | Số tiền mặt lớn nhất được giữ trong quỹ. FIN-10 kiểm tra mức này từ Release 1. Bắt buộc với quỹ tiền mặt (QT-59) | Số tiền, không âm | Tùy trường 4 | 50.000.000 (quỹ tiền mặt TM-HL) |
| 13 | Tệp xác nhận mở tài khoản | Văn bản ngân hàng xác nhận đã mở tài khoản. Bắt buộc khi loại nguồn là Ngân hàng (QT-59) | **Tệp đính kèm**, tối đa 20 MB | Tùy trường 4 | xac-nhan-mo-tk-vcb-hoan-long.pdf |
| 14 | Trạng thái | Chờ xác nhận, Đang dùng, Ngừng dùng. Hệ thống suy ra, người dùng không nhập. Chờ xác nhận khi lần tạo nguồn tiền còn chờ Tổng giám đốc xác nhận. Ngoài trường hợp đó là Đang dùng hoặc Ngừng dùng, theo đánh dấu đang dùng. Lần tạo bị từ chối hoặc đã rút thì nguồn tiền không còn trong danh mục (QT-59 j) | Chữ, chỉ xem | Có | Chờ xác nhận |

