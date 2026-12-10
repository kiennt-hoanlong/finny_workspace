# FIN-13 UC 4.2 Lập bút toán nháp

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Lập bút toán nháp

| Mục | Nội dung |
| --- | --- |
| Tên use case | Lập bút toán nháp |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần lập bút toán nháp để ghi nghiệp vụ chưa có phiếu riêng mà không lệch Nợ Có. Số chứng từ dự kiến theo đúng cách đánh số công ty đang dùng. |
| Tác nhân | Người có quyền Tạo (thêm nháp); Người có quyền Sửa (sửa nháp); Người có quyền Xóa (xóa nháp) |
| Mô tả ngắn | Người dùng tự nhập một **bút toán** nhiều dòng **Nợ**, **Có**, lưu ở trạng thái Nháp để **ghi sổ** sau. Nháp sửa và xóa được. |
| Điều kiện trước | Thỏa cả ba điều:<br>- Người dùng đã đăng nhập.<br>- **Pháp nhân** của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen).<br>- Có ít nhất một **kỳ kế toán** đang mở (FIN-02 FIN_Danh muc ke toan). |
| Điều kiện kích hoạt | Thêm: người dùng có quyền Tạo trên FIN-13 FIN_But toan va so cai ở **pháp nhân**, bấm "Thêm bút toán". Sửa: người dùng có quyền Sửa, bấm "Sửa" trên bút toán Nháp. Xóa: người dùng có quyền Xóa, bấm "Xóa" trên bút toán Nháp chưa có số. |
| Quan hệ | Mở rộng: Dùng **gợi ý định khoản** (4.3). Tiếp theo: Ghi sổ bút toán (4.4). |
| Quy tắc áp dụng | QT-01 đến QT-05, QT-09, QT-10, QT-12 đến QT-16, QT-20, QT-60, QT-66, QT-67 |
| Kết quả | **Bút toán lập tay** ở trạng thái Nháp, loại Thông thường, không có **chứng từ nguồn**. Bút toán chưa có **số bút toán**, chưa ảnh hưởng **số dư**. |
| Kết quả khi không thành công | Bút toán không được lưu. Dữ liệu đang nhập còn trên biểu mẫu để sửa. Hệ thống báo lỗi theo luồng ngoại lệ. |

**Wireframe: Biểu mẫu thêm bút toán**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Thêm bút toán</h4></div>
    <h5 class="wf-sec">Thông tin chung</h5>
    <div class="wf-form">
      <div class="wf-f"><label>Pháp nhân</label><span class="wf-in ro">Mindra</span></div>
      <div class="wf-f"><label>Ngày hạch toán <i>*</i></label><span class="wf-in date">12/01/2027</span></div>
      <div class="wf-f"><label>Ngày chứng từ</label><span class="wf-in date">12/01/2027</span></div>
      <div class="wf-f"><label>Loại chứng từ</label><span class="wf-in sel">Phiếu kế toán</span></div>
      <div class="wf-f"><label>Số chứng từ</label><span class="wf-in">PKT-2027-00002</span> <button class="wf-b">Dùng số hệ thống</button> <b class="wf-n">3</b></div>
      <div class="wf-f"><label>Nghiệp vụ mẫu</label><span class="wf-in ro">Thuê văn phòng</span></div>
      <div class="wf-f full"><label>Diễn giải</label><span class="wf-in">Thuê văn phòng tháng 1</span></div>
      <div class="wf-f"><label>Loại tiền</label><span class="wf-in sel">VND</span></div>
      <div class="wf-f"><label>Tỷ giá <i>*</i></label><span class="wf-in">1</span></div>
      <div class="wf-f"><label>Ngân hàng lấy tỷ giá</label><span class="wf-in sel ph">Để trống khi là đồng Việt Nam</span></div>
      <div class="wf-f"><label>Lý do ghi lùi ngày</label><span class="wf-in ph">Chỉ hiện khi lùi quá 10 ngày</span></div>
      <div class="wf-f"><label>Lý do lệch tỷ giá</label><span class="wf-in ph">Chỉ hiện khi lệch quá 1%</span></div>
      <div class="wf-f full"><label>Tệp đính kèm</label><div class="wf-up">Đính kèm tệp chứng từ gốc (nếu có)</div> <b class="wf-n">7</b></div>
    </div>
    <h5 class="wf-sec">Các dòng Nợ Có</h5>
    <div class="wf-row"><span>Kiểu nhập</span> <span class="wf-rad on">Từng dòng</span> <span class="wf-rad">Cặp Nợ Có</span> <b class="wf-n">4</b></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản <i>*</i></th><th>Số tiền Nợ</th><th>Số tiền Có</th><th>Đối tác</th><th>Phòng ban</th><th>Hạng mục chi phí</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>6427</td><td class="num">30.000.000</td><td></td><td></td><td>Phát triển</td><td>Thuê văn phòng</td><td>Sao chép dòng · Xóa dòng</td></tr>
        <tr><td>133</td><td class="num">3.000.000</td><td></td><td></td><td></td><td></td><td>Sao chép dòng · Xóa dòng</td></tr>
        <tr><td>331</td><td></td><td class="num">33.000.000</td><td>DT00150 <b class="wf-n">5</b></td><td></td><td></td><td>Sao chép dòng · Xóa dòng</td></tr>
        <tr><td><b>Tổng Nợ, tổng Có</b> <b class="wf-n">6</b></td><td class="num"><b>33.000.000</b></td><td class="num"><b>33.000.000</b></td><td colspan="4">Chênh lệch: 0</td></tr>
      </tbody>
    </table>
    <div class="wf-row"><button class="wf-b">Thêm dòng</button></div>
    <div class="wf-more">… và 9 trường khác của dòng (Bảng 4.2b)</div>
    <div class="wf-foot"><button class="wf-b">Lưu và ghi sổ</button><button class="wf-b primary">Lưu nháp</button> <b class="wf-n">8</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 8, bút toán thuê văn phòng ở bước 10 của ví dụ sau khi sửa Có 331 thành 33.000.000, tổng Nợ bằng tổng Có.</p>
```

**Luồng chính (thêm mới)**

1. Người dùng bấm "Thêm bút toán".
2. Hệ thống mở biểu mẫu với các giá trị sẵn:<br>- công ty đang làm việc, không đổi được (mục 2.1);<br>- **ngày hạch toán** và **ngày chứng từ** là hôm nay;<br>- **loại chứng từ** mặc định là "Phiếu kế toán";<br>- loại tiền là đồng Việt Nam với **tỷ giá** 1;<br>- hai dòng trống.
3. Người dùng nhập thông tin chung theo Bảng 4.2a. Hệ thống điền sẵn **số chứng từ** dự kiến. Số dự kiến là số kế tiếp của loại chứng từ đang chọn, theo **quy tắc đánh số chứng từ** có hiệu lực tại ngày chứng từ (QT-10). Người dùng đổi loại chứng từ, hoặc đổi ngày chứng từ sang chu kỳ khác, thì số dự kiến đổi theo. Người dùng được gõ số khác vào ô này, ví dụ số của **chứng từ** bên ngoài. Khi ghi sổ (4.4), hệ thống xử lý ô này như sau:<br>- Ô vẫn bằng số dự kiến: hệ thống cấp số chính thức.<br>- Ô khác số dự kiến mà hệ thống điền lần gần nhất: đó là **số tự gõ**, được giữ nguyên (QT-10 h).<br>Cạnh ô Số chứng từ có nút "Dùng số hệ thống". Bấm nút, hoặc xóa trống ô, thì hệ thống điền lại số dự kiến mới nhất.<br>Ô "Lý do ghi lùi ngày" và ô "Lý do lệch tỷ giá" hiện ở phần Thông tin chung khi vượt ngưỡng (QT-69, QT-70.1).
4. Người dùng nhập các dòng theo Bảng 4.2b. Có hai kiểu nhập:<br>- "Từng dòng": mỗi dòng một **tài khoản**, một số tiền Nợ hoặc Có.<br>- "Cặp Nợ Có": mỗi dòng nhập gồm tài khoản Nợ, tài khoản Có, số tiền. Hệ thống tách thành hai **dòng bút toán** đi cùng một cặp.<br>Dưới bảng dòng có nút "Thêm dòng". Cuối mỗi dòng có nút "Sao chép dòng" và nút "Xóa dòng". Sao chép dòng thì hệ thống thêm ngay bên dưới một dòng giống hệt để người dùng sửa. Bút toán phải còn ít nhất hai dòng, nên khi chỉ còn hai dòng thì nút "Xóa dòng" bị mờ. Ở kiểu "Cặp Nợ Có", xóa một cặp thì xóa cả hai dòng của cặp. Nhấn Enter ở ô cuối của dòng cuối thì hệ thống thêm một dòng.
5. Khi người dùng chọn tài khoản, hệ thống hiện và đánh dấu các ô bắt buộc của dòng theo tài khoản đó (QT-12 đến QT-15). Bút toán có loại tiền là **ngoại tệ** thì hệ thống điền tỷ giá ngày hạch toán và **ngân hàng lấy tỷ giá** ở thông tin chung (QT-66). Dòng ngoại tệ lấy loại tiền và tỷ giá của bút toán. Tỷ giá của dòng chỉ đổi khi **loại tỷ giá** của dòng khác (QT-15). Người dùng đổi được ngân hàng hoặc gõ tỷ giá trên chứng từ.<br>Dòng Có của tài khoản tiền ngoại tệ có loại tỷ giá Ghi sổ thì hệ thống điền **tỷ giá ghi sổ** của nguồn tiền đó tại ngày hạch toán. Cách tính theo lựa chọn ở FIN-02, nạp sẵn bình quân gia quyền di động. Hệ thống hiện số dư nguyên tệ và số dư đồng của nguồn tiền làm căn cứ. Người dùng sửa được; sửa thì phải ghi lý do lệch tỷ giá, và bút toán vào báo cáo ngoại lệ hằng tháng (QT-71 b). Ví dụ: Vietcombank USD của Mindra còn 2.000 USD, số dư đồng 50.800.000, nên tỷ giá ghi sổ là 25.400.
6. Cuối bảng luôn hiện tổng Nợ, tổng Có và chênh lệch. Chênh lệch khác 0 thì hiện màu đỏ.
7. Người dùng đính kèm tệp **chứng từ gốc** (nếu có).
8. Người dùng bấm "Lưu nháp".
9. Hệ thống kiểm tra kỳ, **cân đối Nợ Có**, mỗi dòng một bên, số chứng từ tự gõ không vượt dãy số của hệ thống (ngoại lệ 9a đến 9f). Các **chiều theo dõi** bắt buộc, số chứng từ và **tệp đính kèm** còn thiếu thì hệ thống chỉ đánh dấu cảnh báo, chưa chặn. Các điều kiện này chặn ở bước ghi sổ (4.4).
10. Hệ thống lưu bút toán ở trạng thái Nháp, ghi nhật ký, hiện "Đã lưu bút toán nháp".

**Luồng ngoại lệ**

1. 4a. **Tài khoản cấp trên** còn tài khoản con, tài khoản đã ngừng dùng, tài khoản bị khóa ghi sổ: không hiện trong ô chọn tài khoản (QT-14b). Riêng 4111 vẫn hiện, vì được ghi thẳng.
2. 4b. **Đối tác** Ngừng dùng hoặc Đã gộp: không hiện trong ô chọn đối tác (FIN-03 FIN_Danh ba doi tac).
3. 4c. Chọn nhân viên không thuộc pháp nhân của bút toán cho dòng tài khoản 141: hiện "Nhân viên không thuộc pháp nhân này. Hãy chọn nhân viên của pháp nhân Hoàn Long" (QT-12). Tên trong câu là tên công ty của bút toán; ví dụ trên là bút toán của Hoàn Long. Người của công ty khác trong nhóm thì ghi theo QT-12 c.
4. 5a. Ngày hạch toán chưa có tỷ giá của ngân hàng đã chọn: hệ thống lấy tỷ giá gần nhất trước đó của cùng ngân hàng (FIN-02). Pháp nhân chưa có ngân hàng mặc định thì không lập được bút toán ngoại tệ. Hệ thống hiện "Pháp nhân chưa có ngân hàng mặc định lấy tỷ giá. Hãy nhờ kế toán trưởng khai báo trước" (FIN-02 QT-37).
5. 5b. Dòng tỷ giá gần nhất đó cũ quá tham số "Số ngày tối đa của tỷ giá thay thế" (FIN-02 QT-78 c): hệ thống không điền tỷ giá. Hệ thống hiện "Tỷ giá USD của Vietcombank gần nhất là ngày 02/02/2027, đã cũ quá 5 ngày. Hãy bổ sung tỷ giá ngày 10/02/2027". Bút toán không ghi sổ được tới khi có tỷ giá (FIN-02 4.13 N5b).
6. 9a. Thiếu pháp nhân, ngày hạch toán hoặc dòng thiếu tài khoản: đánh dấu đỏ ô thiếu, hiện "Chưa nhập ngày hạch toán. Hãy nhập đủ các trường bắt buộc"; không lưu.
7. 9b. Ngày hạch toán thuộc kỳ đã khóa: hiện "Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở"; không lưu (QT-02).
8. 9c. Ngày hạch toán không thuộc kỳ nào đã khai báo: hiện "Ngày 05/01/2028 chưa thuộc kỳ kế toán nào. Hãy chọn ngày khác hoặc nhờ kế toán trưởng khai báo kỳ"; không lưu (QT-01).
9. 9d. Tổng Nợ khác tổng Có: hiện "Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng"; không lưu (QT-03).
10. 9e. Dòng có cả số tiền Nợ lẫn Có, hoặc cả hai bằng 0, hoặc số tiền âm: hiện "Dòng 2 chưa đúng. Hãy nhập một bên Nợ hoặc Có, số tiền lớn hơn 0"; không lưu (QT-04, QT-05).
11. 9f. Số chứng từ tự gõ cùng dạng với dãy số của hệ thống, và lớn hơn số đã cấp gần nhất của dãy: hiện "Số PKT-2027-00020 trùng dạng dãy số tự động và lớn hơn số đã cấp gần nhất PKT-2027-00012. Hãy dùng số khác hoặc để hệ thống cấp số"; không lưu. Dãy chưa cấp số nào thì chỗ số gần nhất hiện là "chưa có" (QT-10 i).
12. 9g. Bút toán đang chờ Tổng giám đốc xác nhận tỷ giá: không có nút "Sửa", "Xóa" (QT-70.2).

**Luồng sửa và xóa nháp**

1. Người dùng có quyền Sửa mở một bút toán Nháp, bấm "Sửa". Hệ thống mở biểu mẫu với dữ liệu hiện tại; pháp nhân không đổi được.
2. Người dùng sửa, bấm "Lưu nháp". Hệ thống kiểm tra như bước 9 của luồng thêm mới, kể cả 9f với số chứng từ tự gõ. Hệ thống lưu và ghi nhật ký giá trị trước, sau. Hệ thống ghi người sửa sau cùng trên bút toán (QT-17 b).
3. Người dùng có quyền Xóa bấm "Xóa" trên bút toán Nháp chưa có số bút toán. Hệ thống hỏi "Xóa bút toán nháp này? Bút toán chưa có số nên xóa hẳn." với nút "Không" và nút đỏ "Xóa". Người dùng bấm "Xóa" thì hệ thống xóa bút toán cùng các dòng và các liên kết tệp (QT-20, FIN-21 QT-35).
4. Bút toán Nháp đã có số bút toán (đã từng ghi sổ rồi bỏ ghi) không có nút "Xóa", chỉ có "Sửa", "Ghi sổ lại" và "Hủy bút toán" (4.6).
5. Bút toán Nháp có ngày hạch toán trong một kỳ thì kỳ đó chưa khóa được (QT-67). Trước khi **khóa kỳ**, người dùng phải ghi sổ, xóa, hoặc đổi ngày hạch toán của bút toán nháp sang kỳ khác.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra chỉ có quyền Xem trên FIN-13 FIN_But toan va so cai ở Mindra. | Mở "Kế toán › Bút toán" và một bút toán Nháp của Mindra. | Không có nút "Thêm bút toán", "Sửa", "Xóa" (QT-61 c). |
| 2 | Giả định Mindra đang ngừng hoạt động. | Kế toán trưởng mở mục "Bút toán" của Mindra. | Vẫn xem được bút toán.<br>Mọi việc thêm, sửa, xóa đều bị chặn. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 3 | Mindra cuối năm 2027 có tiền gửi USD cần đánh giá lại. | Kế toán trưởng lập bút toán Nợ 1122 / Có 4131 1.200.000, nguyên tệ 0, rồi ghi sổ. | Lưu và ghi sổ được; dòng 1122 không bị đòi số nguyên tệ, không bị so tỷ giá (QT-15 h). QC kiểm thử dòng này cùng FIN-02 FIN_Danh muc ke toan. |
| 4 | Biểu mẫu thêm bút toán. | Thêm dòng thứ ba, rồi xóa một dòng, rồi xóa tiếp. | Còn hai dòng; nút "Xóa dòng" mờ khi chỉ còn hai dòng (bước 4). |
| 5 | Kế toán trưởng có vai trò ở cả hai công ty, đang làm việc ở Mindra. | Mở biểu mẫu thêm bút toán. | Ô Pháp nhân hiện Mindra, không chọn được Hoàn Long (Bảng 4.2a dòng 1). |

**Bảng 4.2a Dữ liệu thông tin chung của bút toán**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Công ty có sổ được ghi, là công ty đang làm việc (mục 2.1). Hệ thống điền, người dùng không đổi được. | Có | Hệ thống điền | Mindra |
| 2 | Ngày hạch toán | Ngày ghi vào sổ, quyết định **kỳ kế toán** (QT-01) | Có | Ngày dd/mm/yyyy | 12/01/2027 |
| 3 | Ngày chứng từ | Ngày trên **chứng từ** | Khi ghi sổ | Ngày dd/mm/yyyy | 12/01/2027 |
| 4 | Loại chứng từ | Chọn từ danh mục loại chứng từ (FIN-02). Mặc định "Phiếu kế toán". | Khi ghi sổ | Chọn từ danh sách | **Phiếu kế toán** |
| 5 | Số chứng từ | Hệ thống điền số dự kiến theo quy tắc đánh số (QT-10).<br>- Người dùng gõ số khác được. Số tự gõ không làm dãy số tăng (QT-10 h).<br>- Số tự gõ cùng dạng dãy số của hệ thống thì không lớn hơn số đã cấp gần nhất (QT-10 i).<br>- Số không trùng (QT-09). | Khi ghi sổ | Chữ, số, dấu gạch; tối đa 50 ký tự | PKT-2027-00002 |
| 6 | **Diễn giải** | Nội dung **nghiệp vụ**; dùng để gợi ý định khoản (4.3) | Không | Văn bản | Thuê văn phòng tháng 1 |
| 7 | Loại tiền | Một loại tiền cho cả bút toán, các dòng dùng chung (QT-15). Mặc định đồng Việt Nam. | Không | Mã loại tiền 3 chữ cái | VND |
| 8 | Tỷ giá | Mặc định 1. Với ngoại tệ, hệ thống lấy theo bảng tỷ giá (FIN-02) của ngân hàng ở dòng 9. Người dùng sửa được. | Có | Số dương, tối đa 6 chữ số thập phân | 1 |
| 9 | Ngân hàng lấy tỷ giá | Hệ thống chọn sẵn theo QT-66, người dùng đổi được. Để trống khi là đồng Việt Nam hoặc tỷ giá gõ trên chứng từ. | Không | Chọn từ danh sách ngân hàng | |
| 10 | Lý do lệch tỷ giá | Tỷ giá lệch quá mức so với tỷ giá cùng ngày của ngân hàng thì phải ghi lý do (QT-70). Ô hiện ở Thông tin chung khi vượt ngưỡng. | Khi lệch quá mức | Văn bản | Tỷ giá theo hợp đồng mua ngoại tệ |
| 11 | Lý do **ghi lùi ngày** | Ngày hạch toán sớm hơn ngày ghi sổ quá số ngày được lùi (QT-69). Ô hiện ở Thông tin chung khi vượt ngưỡng. | Khi ghi lùi quá mức | Văn bản | Nhận hóa đơn muộn từ nhà cung cấp |
| 12 | **Nghiệp vụ mẫu** | Hệ thống tự ghi khi người dùng chọn gợi ý từ nghiệp vụ mẫu. | Không | Chọn từ danh sách | Thuê văn phòng |
| 13 | Tệp đính kèm | Tệp chứng từ gốc. Bắt buộc khi loại chứng từ yêu cầu (QT-11), hoặc khi có dòng vào **tài khoản nhạy cảm** (QT-68). | Tùy loại chứng từ và tài khoản | PDF, ảnh, Excel | hop-dong-thue-2027.pdf |

**Bảng 4.2b Dữ liệu dòng bút toán**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tài khoản | **Tài khoản chi tiết nhất**, đang dùng, không bị khóa ghi sổ. Riêng 4111 được ghi thẳng (QT-14b). | Có | Số hiệu tài khoản, tối đa 20 ký tự | 6427 |
| 2 | Số tiền Nợ | Theo **đồng tiền hạch toán** | Một trong hai | Số tiền đồng, không có phần thập phân | 30.000.000 |
| 3 | Số tiền Có | Theo đồng tiền hạch toán | Một trong hai | Số tiền đồng, không có phần thập phân | |
| 4 | Đối tác | Chọn từ danh bạ đối tác. | Tùy tài khoản (QT-12, QT-14a) | Chọn theo mã đối tác, tối đa 30 ký tự | DT00150 |
| 5 | Nhân viên | Nhân viên của pháp nhân. Hồ sơ Đã nghỉ việc chỉ chọn được khi tìm đích danh (FIN-01 QT-43.1b). | Tùy tài khoản (QT-12, QT-14a) | Chọn theo mã nhân viên, tối đa 30 ký tự | |
| 6 | Phòng ban | Phòng ban Đang dùng của công ty của bút toán (FIN-01). Người dùng chọn tay; Release 0 không tự điền theo nhân viên. Phòng ban lưu trên dòng; nhân viên đổi phòng ban sau đó thì dòng đã lưu không đổi. Bắt buộc với 641, 642, 622, 627 theo khai báo ở FIN-02. | Tùy tài khoản (QT-14a) | Chọn từ danh sách | Phát triển |
| 7 | Dự án | | Tùy tài khoản (QT-14a) | Chọn từ danh sách | |
| 8 | **Hạng mục chi phí** | | Tùy tài khoản (QT-14a) | Chọn từ danh sách | Thuê văn phòng |
| 9 | **Nguồn tiền** | Quỹ tiền mặt hoặc tài khoản ngân hàng. | Với tài khoản 111, 112 (QT-13) | Chọn theo mã nguồn tiền, tối đa 30 ký tự | Vietcombank Mindra |
| 10 | Số tiền **nguyên tệ** | Nợ hoặc Có, theo loại tiền của bút toán (QT-15). | Với tài khoản theo dõi **nguyên tệ** | Số, hai chữ số thập phân | 1.000,00 |
| 11 | Tỷ giá của dòng | Tỷ giá quy đổi sang đồng tiền hạch toán. Mặc định bằng tỷ giá của bút toán, khác khi loại tỷ giá của dòng khác (QT-15). Dòng Có tài khoản tiền loại Ghi sổ: hệ thống điền tỷ giá ghi sổ của nguồn tiền (bước 5). | Với tài khoản theo dõi nguyên tệ | Số dương, tối đa 6 chữ số thập phân | 25.400 |
| 12 | **Loại tỷ giá** | Thực tế, Ghi sổ, Ứng trước, Hợp đồng (QT-15). Hệ thống chọn sẵn theo QT-15 e, f; người dùng đổi được. | Với dòng ngoại tệ | Danh sách cố định | Thực tế |
| 13 | Ngân hàng lấy tỷ giá | Ngân hàng công bố tỷ giá của dòng. Hệ thống chọn sẵn, người dùng đổi được. Để trống khi tỷ giá gõ trên chứng từ (QT-66). | Không | Chọn từ danh sách ngân hàng | Vietcombank |
| 14 | Diễn giải dòng | Để trống thì lấy diễn giải của bút toán | Không | Văn bản | |
| 15 | **Tài khoản đối ứng** | Hệ thống tự xác định (QT-16) | Không | Hệ thống điền | 331 |
| 16 | **Hạn thanh toán** | Chỉ có ở dòng ghi vào 131, 331. Hệ thống điền sẵn bằng ngày chứng từ cộng số ngày được nợ của đối tác tại pháp nhân (FIN-03 QT-09); không có số ngày thì để trống. Người dùng sửa được. Dùng để tách nợ ngắn hạn, dài hạn (FIN-02 Bảng 4.5 dòng 6). | Không | Ngày, dd/mm/yyyy | 14/02/2027 |

