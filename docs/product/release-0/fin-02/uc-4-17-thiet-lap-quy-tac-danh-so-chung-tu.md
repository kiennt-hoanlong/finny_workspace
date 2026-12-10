# FIN-02 UC 4.17 Thiết lập quy tắc đánh số chứng từ

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.17 Thiết lập quy tắc đánh số chứng từ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thiết lập quy tắc đánh số chứng từ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần chọn cách đánh số cho từng loại chứng từ của từng công ty. Kế toán trưởng cũng gõ được số chứng từ gần nhất đang dùng. Mục đích: số chứng từ trên Finny nối tiếp đúng cách doanh nghiệp đang đánh số. |
| Tác nhân | Người có **quyền** Sửa: thiết lập, đổi từ ngày.<br>Người có quyền Xóa: xóa quy tắc chưa dùng. |
| Mô tả ngắn | Kế toán chọn cách đánh số cho từng **loại chứng từ** của từng công ty, và hình thức của **số bút toán**. Hệ thống gợi ý sẵn vài cách, kèm số ví dụ. Kế toán làm một trong ba việc:<br>- chọn một cách gợi ý;<br>- gõ **số chứng từ** gần nhất đang dùng để hệ thống nhận ra mẫu;<br>- gõ mẫu riêng.<br>Chưa chọn thì hệ thống dùng gợi ý mặc định. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Loại chứng từ đã có (4.10). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Đánh số chứng từ". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quan hệ | Dùng dữ liệu của: Khai báo loại chứng từ và quy định đính kèm (4.10). FIN-13 FIN_But toan va so cai dùng quy tắc này khi cấp **số chứng từ** và số bút toán. |
| Quy tắc áp dụng | QT-01, QT-43, QT-62, QT-70 đến QT-76, QT-85 |
| Kết quả | Mỗi loại chứng từ của công ty có một **quy tắc đánh số chứng từ**, ở trạng thái Đã tự chọn hoặc Đang dùng gợi ý. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình Đánh số chứng từ và hộp thoại Thiết lập**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Đánh số chứng từ</h4>
      <small>Danh mục › Đánh số chứng từ</small>
    </div>
    <div class="wf-msg info">Còn 5 loại chứng từ đang dùng gợi ý mặc định <b class="wf-n">1a</b></div>
    <table class="wf-t">
      <thead>
        <tr><th>Loại chứng từ <b class="wf-n">1</b></th><th>Mẫu số</th><th>Chu kỳ đánh lại số</th><th>Số bắt đầu</th><th>Số ví dụ</th><th>Trạng thái chọn</th><th></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>Phiếu thu</td><td>[Tiền tố]-[Năm 4 số]-[Số thứ tự]</td><td>Theo năm</td><td class="num">1</td><td>PT-2027-00001</td><td><span class="wf-chip">Đang dùng gợi ý</span></td><td><button class="wf-b">Thiết lập</button> <b class="wf-n">2</b></td></tr>
        <tr><td>Phiếu chi</td><td>[Tiền tố]-[Năm 4 số]-[Số thứ tự]</td><td>Theo năm</td><td class="num">1</td><td>PC-2027-00001</td><td><span class="wf-chip">Đang dùng gợi ý</span></td><td><button class="wf-b">Thiết lập</button></td></tr>
        <tr><td>Phiếu kế toán</td><td>[Tiền tố]-[Năm 4 số]-[Số thứ tự]</td><td>Theo năm</td><td class="num">1</td><td>PKT-2027-00001</td><td><span class="wf-chip">Đang dùng gợi ý</span></td><td><button class="wf-b">Thiết lập</button></td></tr>
        <tr><td>Số bút toán</td><td>[Tiền tố]-[Năm 4 số]-[Số thứ tự]</td><td>Theo năm</td><td class="num">1</td><td>BT-2027-00001</td><td><span class="wf-chip">Đang dùng gợi ý</span></td><td><button class="wf-b">Thiết lập</button></td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và các loại chứng từ khác; 3 cột khác: tiền tố, độ dài phần số, hiệu lực từ ngày</div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thiết lập đánh số Phiếu thu</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Pháp nhân <i>*</i></label><span class="wf-in ro">Mindra</span></div>
    <div class="wf-f"><label>Loại chứng từ <i>*</i></label><span class="wf-in ro">Phiếu thu</span></div>
    <div class="wf-f full"><label>Cách đánh số</label><span class="wf-rad">Theo năm (gợi ý mặc định của loại chứng từ): PT-2027-00001</span> <span class="wf-rad">Theo năm và tháng: PT2701/0001</span> <span class="wf-rad">Liên tục, không đánh lại: PT-000001</span></div>
    <div class="wf-f full"><label>Số chứng từ gần nhất</label><span class="wf-in">PT-000345</span> <b class="wf-n">3</b></div>
    <div class="wf-f"><label>Tiền tố <i>*</i></label><span class="wf-in">PT</span></div>
    <div class="wf-f full"><label>Mẫu số <i>*</i></label><span class="wf-in"><span class="wf-chip">Tiền tố</span>-<span class="wf-chip">Số thứ tự</span></span> <button class="wf-b">Tiền tố</button> <button class="wf-b">Năm 4 số</button> <button class="wf-b">Năm 2 số</button> <button class="wf-b">Tháng</button> <button class="wf-b">Số thứ tự</button></div>
    <div class="wf-f"><label>Độ dài phần số <i>*</i></label><span class="wf-in">6</span></div>
    <div class="wf-f"><label>Chu kỳ đánh lại số <i>*</i></label><span class="wf-in sel">Không đánh lại</span></div>
    <div class="wf-f"><label>Số bắt đầu <i>*</i></label><span class="wf-in">346</span></div>
    <div class="wf-f"><label>Hiệu lực từ ngày <i>*</i></label><span class="wf-in date">01/01/2027</span></div>
    <div class="wf-f full"><label>Số ví dụ</label><span class="wf-in ro">PT-000346</span> <b class="wf-n">4</b></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">5</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 4, ngày 27/01/2027 Mindra gõ số chứng từ gần nhất PT-000345, hệ thống điền mẫu số, độ dài 6, Không đánh lại, số bắt đầu 346. Mẫu số hiện bằng các ô chữ ghép; người dùng chèn thành phần bằng các nút Tiền tố, Năm 4 số, Năm 2 số, Tháng, Số thứ tự, gõ được ký tự ngăn cách giữa các ô.</p>
```

**Luồng chính (chọn cách đánh số)**

1. Với công ty đang chọn, hệ thống liệt kê mỗi loại chứng từ Đang dùng một dòng, thêm một dòng "Số bút toán". Mỗi dòng có: tiền tố, **mẫu số**, độ dài phần số, **chu kỳ đánh lại số**, **số bắt đầu**, hiệu lực từ ngày, số ví dụ, **trạng thái chọn**. Trạng thái chọn là Đang dùng gợi ý hoặc Đã tự chọn. Quy tắc đã dùng để cấp số có thêm biểu tượng khóa. Loại chưa được chọn hiện các giá trị của gợi ý mặc định, với trạng thái Đang dùng gợi ý (QT-43). Loại chứng từ mới thêm ở 4.10 cũng hiện ở đây, trạng thái Đang dùng gợi ý, cho mọi công ty.
2. Người có quyền Sửa bấm "Thiết lập" ở một loại chứng từ có quy tắc chưa khóa. Hệ thống hiện các cách đánh số gợi ý kèm số ví dụ, theo Bảng 4.17b. Cách đầu tiên là gợi ý mặc định của loại chứng từ (QT-72).
3. Người dùng làm một trong ba việc:
   - chọn một cách gợi ý;
   - gõ vào ô "Số chứng từ gần nhất" số chứng từ gần nhất doanh nghiệp đang dùng trước Finny, ví dụ `PT-000345`. Hệ thống đọc ra tiền tố, mẫu số, độ dài phần số. Hệ thống đề xuất chu kỳ đánh lại số và số bắt đầu là số tiếp theo, rồi điền vào biểu mẫu;
   - gõ mẫu riêng vào ô mẫu số.
4. Người dùng chỉnh tiền tố, độ dài phần số, chu kỳ đánh lại số, số bắt đầu, ngày hiệu lực theo Bảng 4.17a. Mỗi lần người dùng đổi, hệ thống hiện lại số ví dụ. Số ví dụ là số đầu tiên sẽ cấp theo quy tắc đang nhập.
5. Người dùng bấm "Lưu". Hệ thống kiểm tra (các bước 5a đến 5g).
6. Hệ thống lưu quy tắc với trạng thái Đã tự chọn và ghi nhật ký. Màn hình hiện "Đã thiết lập đánh số Phiếu thu của Mindra: số đầu tiên PT-000346".
7. Khi cấp số, hệ thống dùng quy tắc của công ty và loại chứng từ có hiệu lực tại **ngày chứng từ**. FIN-13 cấp số lúc **chứng từ** rời trạng thái nháp. Từ lần cấp số đầu tiên, quy tắc bị khóa (QT-73).

**Luồng đổi cách đánh số khi quy tắc đã khóa**

1. Người có quyền Sửa bấm "Đổi từ ngày" ở một loại chứng từ có quy tắc đã khóa.
2. Người dùng nhập ngày hiệu lực mới và chọn cách đánh số mới, như bước 2 đến 4 của luồng chính. Ô số bắt đầu cố định là 1. Ngày hiệu lực mới tùy chu kỳ của quy tắc đang dùng (QT-73):
   - Theo tháng: phải là ngày đầu tháng sau, vì đó là ngày đầu chu kỳ kế tiếp.
   - Theo năm: phải là ngày đầu **năm tài chính** sau, vì đó là ngày đầu chu kỳ kế tiếp. Ví dụ: 01/01/2028.
   - Không đánh lại: chọn được ngày bất kỳ, không trước hôm nay.
3. Hệ thống kiểm tra như bước 5 và các bước Đổi từ ngày 3a đến 3c, rồi lưu một quy tắc mới. Quy tắc cũ và các số đã cấp giữ nguyên. **Chứng từ** có ngày chứng từ từ ngày hiệu lực mới trở đi nhận số theo quy tắc mới, ở một dãy số mới. Chứng từ có ngày chứng từ trước đó vẫn nhận số theo quy tắc cũ. Nếu cả quy tắc cũ và mới đều là Không đánh lại, số thứ tự nối tiếp số đã cấp, chỉ đổi hình thức (QT-73).
4. Hệ thống ghi nhật ký và đưa thay đổi vào báo cáo ngoại lệ của tháng (QT-85). Màn hình hiện cả hai quy tắc của loại chứng từ, xếp theo ngày hiệu lực. Quy tắc đang áp dụng nằm ở trên.

**Luồng xóa quy tắc**

1. Người có quyền Xóa bấm "Xóa" trên một quy tắc chưa dùng để cấp số.
2. Hệ thống kiểm tra (bước 2a), xóa quy tắc và ghi nhật ký. Loại chứng từ quay về gợi ý mặc định (QT-72).

**Luồng thiết lập số bút toán**

1. Người có quyền Sửa bấm "Thiết lập" ở dòng "Số bút toán".
2. Người dùng đổi tiền tố, mẫu số, độ dài phần số. Ô chu kỳ đánh lại số cố định là Theo năm, ô số bắt đầu cố định là 1. Lý do: số bút toán luôn liên tục theo năm (QT-75).
3. Hệ thống kiểm tra như bước 5, lưu và ghi nhật ký. Quy tắc đã dùng để cấp số bút toán thì người dùng đổi theo luồng "Đổi từ ngày".

**Luồng ngoại lệ**

- 1a. Chứng từ đầu tiên của một loại rời trạng thái nháp khi công ty chưa thiết lập: hệ thống cấp số theo gợi ý mặc định, khóa quy tắc đó. Trạng thái vẫn là Đang dùng gợi ý. Vì vậy kế toán nên thiết lập trước chứng từ đầu tiên. Khi công ty chưa có **bút toán** nào, màn hình hiện nhắc "Còn 5 loại chứng từ đang dùng gợi ý mặc định".
- 2a. Quy tắc đã khóa: hệ thống không hiện nút "Thiết lập", các ô chỉ xem, hiện "Quy tắc đã dùng để cấp số nên không sửa được. Hãy bấm Đổi từ ngày để đặt cách đánh số mới" (QT-73).
- 3a. Hệ thống không nhận ra mẫu từ số chứng từ gần nhất: hệ thống giữ nguyên biểu mẫu, hiện "Không nhận ra cách đánh số từ số PC/A. Hãy chọn một cách gợi ý hoặc gõ mẫu số". Ví dụ: số đã gõ không có phần số ở cuối.
- 3b. Hệ thống đọc được số chứng từ gần nhất: hệ thống đề xuất chu kỳ theo thành phần nhận ra. Số có năm và tháng thì đề xuất Theo tháng. Số chỉ có năm thì đề xuất Theo năm. Số không có năm thì đề xuất Không đánh lại. Với chu kỳ Theo năm hoặc Theo tháng, ngày hiệu lực đã sang năm hoặc tháng khác với số vừa gõ thì số bắt đầu là 1. Ví dụ: gõ PT2612/0345, ngày hiệu lực 01/01/2027 thì đề xuất Theo tháng, số bắt đầu 1. Người dùng sửa được các giá trị đề xuất.
- 5a. Mẫu số thiếu phần số thứ tự: hệ thống không lưu, hiện "Mẫu số chưa có Số thứ tự. Hãy thêm Số thứ tự vào mẫu số" (QT-71).
- 5b. Chu kỳ Theo năm mà mẫu số không có năm: không lưu, hiện "Đánh lại theo năm thì mẫu số phải có Năm 4 số hoặc Năm 2 số. Hãy sửa mẫu số" (QT-71).
- 5c. Chu kỳ Theo tháng mà mẫu số thiếu năm hoặc thiếu tháng: hệ thống không lưu, hiện "Đánh lại theo tháng thì mẫu số phải có năm và Tháng. Hãy sửa mẫu số" (QT-71).
- 5d. Độ dài phần số nhỏ hơn 3 hoặc lớn hơn 10: hệ thống không lưu, hiện "Độ dài phần số phải từ 3 đến 10 chữ số. Hãy nhập lại" (QT-70).
- 5e. Số bắt đầu nhỏ hơn 1: hệ thống không lưu, hiện "Số bắt đầu phải từ 1 trở lên. Hãy nhập lại".
- 5f. Mẫu số có phần tiền tố mà ô tiền tố để trống: hệ thống không lưu, hiện "Mẫu số có Tiền tố mà chưa nhập tiền tố. Hãy nhập tiền tố".
- 5g. Trùng công ty, loại chứng từ và ngày hiệu lực với một quy tắc đã có: hệ thống không lưu, hiện "Phiếu chi đã có quy tắc đánh số hiệu lực từ ngày 01/01/2028. Hãy chọn ngày hiệu lực khác" (QT-70).
- 7a. Số thứ tự vượt quá độ dài phần số, ví dụ số 100000 với độ dài 5: hệ thống vẫn cấp số và hiện đủ chữ số, không cắt bớt. Số cấp ra là `PC-2027-100000`.
- Đổi từ ngày, bước 3a. Ngày hiệu lực mới không phải ngày đầu chu kỳ kế tiếp của quy tắc đang dùng: hệ thống không lưu, hiện "Quy tắc đang dùng đánh lại theo năm. Ngày hiệu lực mới phải là 01/01/2028" (QT-73).
- Đổi từ ngày, bước 3b. Ngày hiệu lực mới trước hôm nay: hệ thống không lưu, hiện "Ngày hiệu lực mới không được trước ngày hôm nay. Hãy chọn từ hôm nay trở đi" (QT-73).
- Đổi từ ngày, bước 3c. Quy tắc mới sinh ra số trùng số đã cấp của cùng loại chứng từ, ví dụ khi giữ nguyên mẫu và chu kỳ của dãy cũ: hệ thống không lưu, hiện "Số đầu tiên PC-2028-00001 trùng số đã cấp. Hãy đổi mẫu số" (QT-74).
- Xóa, bước 2a. Quy tắc đã dùng để cấp số: hệ thống không xóa, hiện "Quy tắc đã dùng để cấp số nên không xóa được. Hãy bấm Đổi từ ngày để đặt cách đánh số mới" (QT-73).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Phiếu thu của Mindra đánh số Không đánh lại, đã cấp đến PT-000350 ngày 31/12/2027. | Lập phiếu thu ngày 02/01/2028. | Số là PT-000351 (QT-74). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 2 | Hoàn Long đã có quy tắc đánh số Phiếu chi. | Mindra lập phiếu chi. | Mindra nhận số theo quy tắc và dãy số riêng của Mindra (QT-70). |
| 3 | Kỳ 12/2027 của Hoàn Long đã khóa, dãy Phiếu chi năm 2027 đã đóng. | Ngày 12/01/2028 lập phiếu chi có ngày chứng từ 31/12/2027, ngày hạch toán 12/01/2028. | Không ghi sổ, hiện "Dãy số Phiếu chi năm 2027 đã đóng vì kỳ 12/2027 đã khóa. Hãy sửa ngày chứng từ hoặc mở lại kỳ 12/2027" (FIN-13 QT-10 g, QT-74 d). Kiểm cùng FIN-13. |

**Bảng 4.17a Dữ liệu nhập của quy tắc đánh số chứng từ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Mindra |
| 2 | Loại chứng từ | Cố định theo dòng đang thiết lập. Dòng "Số bút toán" không gắn loại chứng từ | Chữ, chỉ xem | Có | Phiếu thu |
| 3 | Số chứng từ gần nhất | Số chứng từ gần nhất doanh nghiệp đang dùng trước Finny. Hệ thống đọc ra tiền tố, mẫu số, độ dài và số tiếp theo để gợi ý | Chữ, tối đa 50 ký tự | Không | PT-000345 |
| 4 | Tiền tố | Tối đa 10 ký tự. Bắt buộc khi mẫu số có phần tiền tố | Chữ, tối đa 10 ký tự | Tùy trường 5 | PT |
| 5 | Mẫu số | Chọn từ các cách gợi ý hoặc gõ. Mẫu ghép từ các thành phần: tiền tố, năm 4 chữ số, năm 2 chữ số, tháng 2 chữ số, số thứ tự và ký tự ngăn cách (QT-71) | Chữ, tối đa 60 ký tự | Có | Tiền tố, gạch ngang, số thứ tự: PT-000346 |
| 6 | Độ dài phần số | Số chữ số của phần số thứ tự, từ 3 đến 10. Hệ thống thêm số 0 ở đầu cho đủ | Số nguyên từ 3 đến 10 | Có | 6 |
| 7 | Chu kỳ đánh lại số | Theo năm, Theo tháng, Không đánh lại | Ô chọn | Có | Không đánh lại |
| 8 | Số bắt đầu | Số thứ tự đầu tiên của chu kỳ đầu tiên áp dụng quy tắc, mặc định 1. Chỉ quy tắc đầu tiên của loại chứng từ ở công ty được nhập số khác 1 (QT-73) | Số nguyên dương | Có | 346 |
| 9 | Hiệu lực từ ngày | Quy tắc áp dụng cho chứng từ có ngày chứng từ từ ngày này. Ngày này cùng với công ty và loại chứng từ là duy nhất (QT-70). Với quy tắc đổi từ ngày, ngày này phải là ngày đầu chu kỳ kế tiếp (QT-73) | Ngày, dd/mm/yyyy | Có | 01/01/2027 |
| 10 | Số ví dụ | Hệ thống tự tính từ các trường trên, chỉ xem | Chữ, chỉ xem | Không | PT-000346 |
| 11 | Trạng thái chọn | Đang dùng gợi ý hoặc Đã tự chọn. Hệ thống ghi (QT-72) | Chữ, chỉ xem | Có | Đã tự chọn |

**Bảng 4.17b Các cách đánh số hệ thống gợi ý, ví dụ với Phiếu chi tiền tố `PC`, ngày chứng từ 15/01/2027**

| STT | Cách đánh số | Mẫu số | Độ dài phần số | Chu kỳ đánh lại số | Số ví dụ |
| ---: | --- | --- | ---: | --- | --- |
| 1 | Theo năm (gợi ý mặc định của loại chứng từ) | Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự | 5 | Theo năm | PC-2027-00001 |
| 2 | Theo năm và tháng | Tiền tố, năm 2 chữ số, tháng 2 chữ số, gạch chéo, số thứ tự | 4 | Theo tháng | PC2701/0001 |
| 3 | Liên tục, không đánh lại | Tiền tố, gạch ngang, số thứ tự | 6 | Không đánh lại | PC-000001 |

Cách 1 lấy đúng gợi ý mặc định khai báo ở loại chứng từ (Bảng 4.10a). Vì vậy cách 1 khác nhau giữa các loại chứng từ. Số ví dụ tính theo tiền tố của loại chứng từ đang thiết lập và ngày hiệu lực đang nhập.

**Biểu đồ hoạt động: Thiết lập quy tắc đánh số chứng từ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Hệ thống liệt kê loại chứng từ kèm cách đánh số đang dùng]
    B --> C[Người dùng chọn một loại chứng từ]
    C --> D{Quy tắc đã dùng để cấp số?}
    D -- Có --> E[Người dùng bấm Đổi từ ngày, nhập ngày hiệu lực mới]
    D -- Không --> F[Hệ thống hiện các cách gợi ý kèm số ví dụ]
    E --> E1{Ngày mới là đầu chu kỳ kế tiếp và không trước hôm nay?}
    E1 -- Không --> E2[Báo ngày hiệu lực phải là đầu chu kỳ kế tiếp] --> E
    E1 -- Có --> F
    F --> G{Người dùng chọn cách nào?}
    G -- Chọn một cách gợi ý --> J[Hệ thống điền mẫu số, độ dài, chu kỳ]
    G -- Gõ số chứng từ gần nhất --> H{Nhận ra mẫu?}
    H -- Không --> I[Báo không nhận ra, mời chọn gợi ý hoặc gõ mẫu] --> F
    H -- Có --> J
    G -- Gõ mẫu riêng --> J
    J --> K[Người dùng chỉnh tiền tố, số bắt đầu, ngày hiệu lực, hệ thống hiện số ví dụ]
    K --> L{Mẫu số hợp lệ, không trùng số đã cấp?}
    L -- Không --> M[Báo lỗi tại trường] --> K
    L -- Có --> N[Lưu quy tắc, trạng thái Đã tự chọn, ghi nhật ký]
    N --> O([Kết thúc])
```

