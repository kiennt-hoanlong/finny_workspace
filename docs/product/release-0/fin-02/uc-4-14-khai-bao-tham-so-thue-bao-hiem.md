# FIN-02 UC 4.14 Khai báo tham số thuế, bảo hiểm

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.14 Khai báo tham số thuế, bảo hiểm

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo tham số thuế, bảo hiểm |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo tham số thuế, bảo hiểm và biểu thuế thu nhập cá nhân theo ngày hiệu lực. Mỗi mức có căn cứ pháp lý. Mục đích: phép tính dùng đúng mức tại ngày chứng từ, mức cũ vẫn tra được. Mức mới chỉ được dùng khi Tổng giám đốc Hoàn Long đã xác nhận. |
| Tác nhân | Người có **quyền** Tạo: thêm tham số, thêm biểu mới.<br>Người có quyền Sửa: đổi mức.<br>Tổng giám đốc công ty mẹ: xác nhận mức mới và biểu mới. |
| Mô tả ngắn | Người dùng khai báo **thuế suất**, tỷ lệ đóng bảo hiểm, **mức giảm trừ gia cảnh**, **lương cơ sở** và **biểu thuế thu nhập cá nhân** lũy tiến từng phần. Mỗi mức có ngày hiệu lực và **căn cứ pháp lý**. Các **phân hệ** lập **chứng từ**, tính thuế, tính lương lấy mức đang hiệu lực tại **ngày chứng từ**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Bước xác nhận mức mới cần người giữ **vai trò** Tổng giám đốc của Hoàn Long. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Tham số". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-03, QT-55, QT-56, QT-62, QT-83, QT-85 |
| Kết quả | Tham số có mức mới theo ngày hiệu lực. Mức mới dùng được sau khi Tổng giám đốc công ty mẹ xác nhận. Mức cũ được đóng, không mất. |
| Kết quả khi thất bại | Mức cũ giữ nguyên. Mức mới bị từ chối thì không bao giờ có hiệu lực. |

**Wireframe: Màn hình Tham số và hộp thoại Thêm tham số**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Tham số</h4>
      <small>Danh mục › Tham số</small>
      <span class="wf-actions">
        <button class="wf-b primary">Thêm tham số</button> <b class="wf-n">2</b>
      </span>
    </div>
    <div class="wf-tabs"><span class="on">Tham số thuế và bảo hiểm</span><span>Biểu thuế thu nhập cá nhân</span></div>
    <div class="wf-row">
      <span class="wf-in sel">Nhóm: Tất cả</span> <b class="wf-n">1</b>
      <span class="wf-chk">Đang hiệu lực tại ngày</span>
      <span class="wf-in date ph">dd/mm/yyyy</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Mã</th><th>Tên</th><th>Giá trị</th><th>Đơn vị</th><th>Hiệu lực từ</th><th>Hiệu lực đến</th><th>Trạng thái</th><th></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>BHXH-NLD</td><td>Bảo hiểm xã hội, phần người lao động đóng</td><td class="num">8</td><td>%</td><td>01/01/2027</td><td></td><td><span class="wf-chip on">Đang hiệu lực</span></td><td><button class="wf-b">Đổi mức</button> <b class="wf-n">3</b> <button class="wf-b">Thay mức sai</button></td></tr>
        <tr><td>BHYT-NLD</td><td>Bảo hiểm y tế, phần người lao động đóng</td><td class="num">1,5</td><td>%</td><td>01/01/2027</td><td></td><td><span class="wf-chip on">Đang hiệu lực</span></td><td><button class="wf-b">Đổi mức</button></td></tr>
        <tr><td>LUONG-CS</td><td>Lương cơ sở</td><td class="num">2.340.000</td><td>đồng</td><td>01/07/2027</td><td></td><td><span class="wf-chip warn">Chờ xác nhận</span> <b class="wf-n">4</b></td><td><button class="wf-b">Rút đề nghị</button> <b class="wf-n">6</b></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm tham số</h5>
  <div class="wf-msg err">Tham số này đã có mức hiệu lực từ ngày 01/01/2027. Muốn đổi mức, hãy bấm Đổi mức trên dòng tham số đó <b class="wf-n">2a</b></div>
  <div class="wf-form">
    <div class="wf-f"><label>Mã tham số <i>*</i></label><span class="wf-in">BHXH-NLD</span></div>
    <div class="wf-f"><label>Nhóm <i>*</i></label><span class="wf-in sel">Bảo hiểm xã hội</span></div>
    <div class="wf-f full"><label>Tên tham số <i>*</i></label><span class="wf-in">Bảo hiểm xã hội, phần người lao động đóng</span></div>
    <div class="wf-f"><label>Giá trị <i>*</i></label><span class="wf-in">8</span></div>
    <div class="wf-f"><label>Đơn vị <i>*</i></label><span class="wf-in sel">%</span></div>
    <div class="wf-f"><label>Hiệu lực từ ngày <i>*</i></label><span class="wf-in date">01/01/2027</span></div>
    <div class="wf-f"><label>Hiệu lực đến ngày</label><span class="wf-in date ph">Để trống là đang áp dụng</span></div>
    <div class="wf-f full"><label>Căn cứ pháp lý <i>*</i></label><span class="wf-in">Luật Bảo hiểm xã hội 2024, điều về mức đóng</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button></div>
</div>
<div class="wf-dlg">
  <h5>Đổi mức BHXH-NLD <b class="wf-n">3</b></h5>
  <div class="wf-form">
    <div class="wf-f"><label>Mức đang dùng</label><span class="wf-in ro">8 %, hiệu lực từ 01/01/2027</span></div>
    <div class="wf-f"><label>Giá trị mới <i>*</i></label><span class="wf-in">8,5</span></div>
    <div class="wf-f"><label>Hiệu lực từ ngày <i>*</i></label><span class="wf-in date">01/07/2027</span></div>
    <div class="wf-f full"><label>Căn cứ pháp lý <i>*</i></label><span class="wf-in">Luật Bảo hiểm xã hội 2024, điều về mức đóng</span></div>
  </div>
  <div class="wf-msg">Mức mới chờ Tổng giám đốc công ty mẹ xác nhận</div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button></div>
</div>
<p class="wf-cap">Trạng thái: bước 2a, thêm tham số BHXH-NLD với ngày hiệu lực 01/01/2027 đã có; muốn đổi mức thì bấm "Đổi mức" trên dòng tham số, mở hộp thoại thứ hai. Nút "Thay mức sai" chỉ hiện ở mức đã dùng để tính; nút "Rút đề nghị" chỉ hiện với người đề nghị. Dòng lương cơ sở mới đang chờ Tổng giám đốc công ty mẹ xác nhận. Số liệu lương cơ sở là minh họa.</p>
```

**Luồng chính (tham số)**

1. Hệ thống hiện danh sách tham số: mã, tên, nhóm, giá trị, đơn vị, hiệu lực từ, hiệu lực đến, trạng thái. Người dùng lọc theo nhóm. Người dùng chọn "Đang hiệu lực tại ngày" để chỉ xem mức áp dụng ở một ngày. Khi công ty có phát sinh, biểu **thuế tiêu thụ đặc biệt** và **thuế tài nguyên** khai báo như tham số, ở hai nhóm tương ứng.
2. Người có quyền Tạo bấm "Thêm tham số", nhập các trường theo Bảng 4.14a, kể cả căn cứ pháp lý, rồi bấm "Lưu".
3. Để đổi mức, người có quyền Sửa bấm "Đổi mức" trên dòng tham số. Hộp thoại hiện mức đang dùng; người đó nhập giá trị mới, ngày hiệu lực mới và căn cứ pháp lý.
4. Hệ thống kiểm tra rồi lưu mức mới ở trạng thái Chờ xác nhận. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc công ty mẹ, vì tham số dùng chung cả nhóm (QT-55, QT-83). Trong lúc chờ, các phân hệ vẫn dùng mức cũ.
5. Tổng giám đốc công ty mẹ xác nhận (FIN-21 FIN_Nhat ky va kiem toan). Hệ thống đóng dòng cũ: ngày hết hiệu lực là ngày liền trước ngày hiệu lực mới (QT-03). Ví dụ: mức mới hiệu lực từ 01/07/2027 thì dòng cũ hết hiệu lực ngày 30/06/2027. Hệ thống ghi nhật ký và đưa mức mới vào báo cáo ngoại lệ của tháng (QT-85).
6. Trong lúc chờ, người đề nghị bấm "Rút đề nghị" trên dòng Chờ xác nhận. Hệ thống chuyển yêu cầu sang Đã rút, bỏ mức chờ khỏi danh mục (QT-55 h) và hiện "Đã rút đề nghị LUONG-CS".

**Luồng thay mức sai**

1. Người có quyền Sửa bấm "Thay mức sai" trên một mức đã dùng để tính.
2. Người dùng nhập giá trị đúng, căn cứ pháp lý và lý do, bấm "Lưu". Mức thay thế giữ cùng mã, cùng ngày hiệu lực.
3. Hệ thống lưu mức thay thế ở trạng thái Chờ xác nhận và gửi yêu cầu cho Tổng giám đốc công ty mẹ (QT-55 i, QT-83).
4. Tổng giám đốc công ty mẹ xác nhận thì mức cũ chuyển sang Đã thay, chứng từ đã ghi sổ giữ số đã ghi. Hệ thống ghi nhật ký và đưa việc thay vào báo cáo ngoại lệ (QT-85).

**Luồng biểu thuế thu nhập cá nhân**

1. Người dùng mở thẻ "Biểu thuế thu nhập cá nhân". Hệ thống hiện các bậc của biểu đang hiệu lực và các biểu cũ.
2. Người có quyền Tạo bấm "Thêm biểu mới". Người đó nhập ngày hiệu lực, căn cứ pháp lý và các bậc theo Bảng 4.14b, rồi bấm "Lưu".
3. Hệ thống kiểm tra rồi lưu cả biểu ở trạng thái Chờ xác nhận. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc công ty mẹ, một lần cho cả biểu (QT-56, QT-83).
4. Tổng giám đốc công ty mẹ xác nhận. Hệ thống đóng các bậc của biểu cũ bằng ngày hết hiệu lực (QT-03). Hệ thống ghi nhật ký và đưa biểu mới vào báo cáo ngoại lệ.

**Luồng ngoại lệ**

- 2a. Trùng mã và ngày hiệu lực: hệ thống không lưu, hiện "Tham số này đã có mức hiệu lực từ ngày 01/01/2027. Muốn đổi mức, hãy bấm Đổi mức trên dòng tham số đó" (QT-55).
- 2b. Ngày hết hiệu lực trước ngày hiệu lực: hệ thống không lưu, hiện "Ngày hết hiệu lực phải sau ngày hiệu lực. Hãy sửa ngày".
- 2c. Thiếu căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản" (QT-55).
- 3a. Người dùng sửa giá trị hoặc xóa một mức đã dùng để tính: hệ thống không lưu, hiện "Mức này đã được dùng để tính, không sửa được. Hãy bấm Đổi mức để thêm mức mới có ngày hiệu lực" (QT-03). Mức sai thì dùng luồng thay mức sai. Mức chưa dùng thì sửa, xóa được, có ghi nhật ký. Việc sửa, xóa đó cũng phải chờ Tổng giám đốc xác nhận như thêm mức mới (QT-83).
- 5a. Tổng giám đốc công ty mẹ từ chối: mức mới không bao giờ có hiệu lực, mức cũ giữ nguyên. Người đề nghị nhận tin Lark "Tổng giám đốc đã từ chối mức BHXH-NLD 8,5% từ ngày 01/07/2027. Mức cũ vẫn giữ nguyên" (QT-83). Mã và ngày hiệu lực đó dùng lại được (QT-55 h).
- Biểu thuế, bước 3a. Trùng bậc và ngày hiệu lực: hệ thống không lưu, hiện "Bậc 3 đã có trong biểu hiệu lực từ ngày 01/01/2027. Hãy sửa bậc đã có" (QT-56).
- Biểu thuế, bước 3b. Thu nhập đến không lớn hơn thu nhập từ: hệ thống không lưu, hiện "Thu nhập đến phải lớn hơn thu nhập từ. Hãy nhập lại". Chỉ bậc cao nhất được để trống thu nhập đến (QT-56).
- Biểu thuế, bước 3c. Thiếu căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản" (QT-56).
- Biểu thuế, bước 3d. Người dùng sửa một bậc của biểu đã dùng để tính: hệ thống không lưu, hiện "Biểu thuế đã được dùng để tính, không sửa được. Hãy bấm Thêm biểu mới với ngày hiệu lực mới" (QT-03).
- Biểu thuế, bước 4a. Tổng giám đốc công ty mẹ từ chối: biểu mới không bao giờ có hiệu lực, biểu cũ giữ nguyên (QT-83).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Tham số BHXH-NLD nạp sẵn khi cài đặt, giá trị 8%, hiệu lực từ 01/01/2027. | Kế toán trưởng lọc "Đang hiệu lực tại ngày" 15/01/2027. | Tham số hiện Đang hiệu lực, không cần ai xác nhận (QT-55). |
| 2 | Một mức mới hiệu lực từ 01/07/2027 đang Chờ xác nhận. | Giám đốc Mindra mở yêu cầu xác nhận. | Giám đốc Mindra không xác nhận được. Chỉ Tổng giám đốc Hoàn Long, công ty mẹ, xác nhận được (QT-83). Kiểm cùng FIN-21 FIN_Nhat ky va kiem toan. |
| 3 | Biểu thuế thu nhập cá nhân đã được dùng để tính. | Sửa thuế suất của một bậc. | Hệ thống không cho sửa, hiện câu báo của Biểu thuế, bước 3d (QT-03). |
| 4 | Mức BH-CTY mới bị Tổng giám đốc công ty mẹ từ chối. | Kế toán trưởng thêm lại mức BH-CTY cùng ngày hiệu lực. | Lưu được, vì mức bị từ chối không còn trong danh mục (QT-55 h). |

**Bảng 4.14a Dữ liệu nhập của tham số thuế và bảo hiểm**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã tham số | Cùng với ngày hiệu lực là duy nhất (QT-55) | Chữ, tối đa 50 ký tự | Có | BHXH-NLD |
| 2 | Tên tham số | | Chữ, tối đa 255 ký tự | Có | Bảo hiểm xã hội, phần người lao động đóng |
| 3 | Nhóm | Một trong 11 nhóm ở QT-55 | Ô chọn | Có | Bảo hiểm xã hội |
| 4 | Giá trị | Số | Số, tối đa 4 chữ số thập phân | Có | 8 |
| 5 | Đơn vị | Phần trăm hoặc đồng | Ô chọn | Có | % |
| 6 | Hiệu lực từ ngày | | Ngày, dd/mm/yyyy | Có | 01/01/2027 |
| 7 | Hiệu lực đến ngày | Để trống là đang áp dụng. Hệ thống điền khi có mức mới | Ngày, dd/mm/yyyy | Không | |
| 8 | Căn cứ pháp lý | Số hiệu văn bản và điều khoản quy định mức này (QT-55) | Chữ, tối đa 300 ký tự | Có | Luật Bảo hiểm xã hội 2024, điều về mức đóng |

**Bảng 4.14b Dữ liệu một bậc của biểu thuế thu nhập cá nhân**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Bậc thuế | Số thứ tự bậc. Cùng với ngày hiệu lực là duy nhất (QT-56) | Số nguyên | Có | 1 |
| 2 | Thu nhập từ | Thu nhập tính thuế mỗi tháng, đơn vị đồng | Số tiền, đồng, dạng 10.000.000 | Có | 0 |
| 3 | Thu nhập đến | Để trống ở bậc cao nhất | Số tiền, đồng | Không | 10.000.000 |
| 4 | Thuế suất | Phần trăm | Phần trăm, tối đa 2 chữ số thập phân | Có | 5 |
| 5 | Hiệu lực từ ngày | Chung cho cả biểu | Ngày, dd/mm/yyyy | Có | 01/01/2027 |
| 6 | Hiệu lực đến ngày | Hệ thống điền khi có biểu mới | Ngày, dd/mm/yyyy | Không | |
| 7 | Căn cứ pháp lý | Chung cho cả biểu: số hiệu văn bản và điều khoản (QT-56) | Chữ, tối đa 300 ký tự | Có | Luật **Thuế thu nhập cá nhân**, biểu thuế lũy tiến từng phần |

