# FIN-02 UC 4.10 Khai báo loại chứng từ và quy định đính kèm

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.10 Khai báo loại chứng từ và quy định đính kèm

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo loại chứng từ và quy định đính kèm |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo loại chứng từ, gợi ý đánh số mặc định và thời hạn lưu trữ. Mục đích: chứng từ khớp mẫu của doanh nghiệp và có sẵn cách đánh số. Quy định bắt buộc đính kèm giúp bút toán luôn truy được về chứng từ gốc. |
| Tác nhân | Người có **quyền** Tạo: thêm **loại chứng từ**, thêm quy định riêng. Người có quyền Sửa: sửa loại chứng từ và quy định. Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng khai báo các **loại chứng từ** kế toán. Mỗi loại có gợi ý đánh số mặc định và thời hạn lưu trữ. Người dùng cũng quy định loại nào phải có tệp gốc đính kèm mới **ghi sổ** được. Cách đánh số thật của từng công ty thiết lập ở 4.17. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Loại chứng từ". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quan hệ | Mở rộng: Thiết lập **quy tắc đánh số chứng từ** (4.17). |
| Quy tắc áp dụng | QT-01, QT-02, QT-43 đến QT-47, QT-62, QT-76, QT-85 |
| Kết quả | Loại chứng từ ở trạng thái Đang dùng, có gợi ý đánh số mặc định. Loại chứng từ có quy định đính kèm chung, và có quy định riêng theo công ty nếu cần. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Chi tiết loại chứng từ Phiếu chi và phần Quy định**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Phiếu chi <span class="wf-chip on">Đang dùng</span> <b class="wf-n">3</b></h4>
      <small>Danh mục › Loại chứng từ</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Mã loại chứng từ <i>*</i></label><span class="wf-in">PC</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Tên loại chứng từ <i>*</i></label><span class="wf-in">Phiếu chi</span></div>
      <div class="wf-f"><label>Tiền tố mặc định</label><span class="wf-in">PC</span></div>
      <div class="wf-f"><label>Phân hệ</label><span class="wf-in sel">Thu chi</span></div>
      <div class="wf-f"><label>Số hiệu mẫu theo Thông tư 99</label><span class="wf-in">02-TT</span></div>
      <div class="wf-f"><label>Mẫu tự thiết kế <i>*</i></label><span class="wf-rad">Có</span> <span class="wf-rad on">Không</span></div>
      <div class="wf-f"><label>Thời hạn lưu trữ <i>*</i></label><span class="wf-in sel">10 năm</span></div>
      <div class="wf-f"><label>Chu kỳ đánh lại số mặc định <i>*</i></label><span class="wf-in sel">Theo năm</span></div>
      <div class="wf-f"><label>Mẫu số gợi ý</label><span class="wf-in"><span class="wf-chip">Tiền tố</span>-<span class="wf-chip">Năm 4 số</span>-<span class="wf-chip">Số thứ tự</span></span></div>
      <div class="wf-f"><label>Độ dài phần số gợi ý</label><span class="wf-in">5</span></div>
    </div>
    <div class="wf-card">
      <h5>Quy định</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Phạm vi <i>*</i></th><th>Bắt buộc đính kèm <i>*</i></th><th>Ghi chú</th></tr>
        </thead>
        <tbody>
          <tr><td>Mọi pháp nhân</td><td>☑ <b class="wf-n">4</b></td><td><span class="wf-in">Đính kèm bản chụp phiếu chi đã ký</span></td></tr>
          <tr><td><span class="wf-in sel">Mindra</span></td><td>☐</td><td><span class="wf-in"></span></td></tr>
        </tbody>
      </table>
      <button class="wf-b">Thêm quy định riêng</button> <b class="wf-n">5</b>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">6</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 5, ngày 07/01/2027 quy định chung của Phiếu chi bật Bắt buộc đính kèm, đang thêm quy định riêng cho Mindra với Bắt buộc đính kèm tắt.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách loại chứng từ gồm: mã, tên, tiền tố **số chứng từ** mặc định, **mẫu số** gợi ý, **phân hệ**. Các cột tiếp theo là số hiệu mẫu theo **Thông tư 99**, **chu kỳ đánh lại số** mặc định, thời hạn lưu trữ, **bắt buộc đính kèm**, trạng thái. Loại **Phiếu kế toán**, tiền tố PKT, được **nạp sẵn** (QT-76).
2. Người dùng bấm "Thêm loại chứng từ", nhập các trường theo Bảng 4.10a, bấm "Lưu".
3. Hệ thống kiểm tra theo các bước 3a đến 3f, lưu ở trạng thái Đang dùng và ghi nhật ký.
4. Tại phần "Quy định", người có quyền Sửa bật hoặc tắt "Bắt buộc đính kèm" ở dòng quy định chung. Người đó nhập ghi chú, bấm "Lưu".
5. Nếu một công ty cần quy định khác, người có quyền Tạo bấm "Thêm quy định riêng". Người đó chọn công ty, bật hoặc tắt "Bắt buộc đính kèm" (Bảng 4.10b).
6. Hệ thống lưu và ghi nhật ký. Mỗi lần đổi "Bắt buộc đính kèm" được đưa vào báo cáo ngoại lệ của tháng (QT-85). Khi ghi sổ ở FIN-13 FIN_But toan va so cai, hệ thống lấy quy định riêng của công ty nếu có. Không có quy định riêng thì hệ thống lấy quy định chung (QT-46).

**Luồng ngừng dùng và xóa**

1. Người có quyền Xóa bấm "Ngừng dùng" trên một loại chứng từ. Loại Ngừng dùng không chọn được khi lập **chứng từ** mới. Bấm "Dùng lại" thì loại trở về Đang dùng.
2. Người có quyền Xóa bấm "Xóa" trên loại chứng từ chưa được dùng. Hệ thống xóa loại chứng từ cùng các quy định của nó và ghi nhật ký.

**Luồng ngoại lệ**

- 3a. Mã đã tồn tại: hệ thống hiện "Mã loại chứng từ đã tồn tại. Hãy nhập mã khác", không lưu (QT-43).
- 3b. Người dùng đánh dấu "Mẫu tự thiết kế" khi chưa có **quy chế hạch toán kế toán** chủ đề **Chứng từ**: hệ thống cảnh báo bằng hộp thoại. Hộp thoại hiện "Mẫu chứng từ khác Phụ lục I Thông tư 99 phải được ghi trong Quy chế hạch toán kế toán. Chưa có quy chế về chứng từ. Hãy khai báo quy chế hoặc chọn Vẫn lưu". Người dùng chọn "Vẫn lưu" hoặc "Khai báo quy chế" (QT-45). Loại chứng từ dùng chung thì hộp thoại xét mọi công ty đang hoạt động và nêu tên các công ty chưa có quy chế (QT-45 b). Chọn nút nào hệ thống cũng lưu loại chứng từ. Chọn "Vẫn lưu" thì việc này vào báo cáo ngoại lệ (QT-85). Chọn "Khai báo quy chế" thì lưu xong hệ thống mở 4.7.
- 3c. Chưa chọn thời hạn lưu trữ: hệ thống hiện "Chưa chọn thời hạn lưu trữ. Hãy chọn 5 năm, 10 năm hoặc Vĩnh viễn", không lưu (QT-44).
- 3d. Mẫu số gợi ý không hợp lệ: hệ thống báo lỗi như ở 4.17, không lưu. Chỉ cần một trong hai lỗi là mẫu số không hợp lệ. Lỗi thứ nhất: thiếu phần số thứ tự. Lỗi thứ hai: thiếu phần năm, tháng mà chu kỳ đánh lại số mặc định cần (QT-71).
- 3e. Sửa gợi ý đánh số mặc định của một loại chứng từ: gợi ý mới chỉ dùng cho công ty chưa cấp số nào theo gợi ý cũ. Với công ty đã cấp số, quy tắc đang dùng đã khóa và giữ nguyên. Muốn đổi thì làm theo 4.17 (QT-73).
- 3f. **Ngừng dùng** hoặc xóa loại Phiếu kế toán: thao tác không thực hiện được. Hệ thống hiện "Phiếu kế toán là loại chứng từ hệ thống dùng để tự lập chứng từ, không ngừng dùng hay xóa được" (QT-76).
- 5a. Công ty đã có quy định riêng cho loại chứng từ này: hệ thống hiện "Pháp nhân này đã có quy định riêng cho loại chứng từ. Hãy sửa quy định đã có", không lưu (QT-46).
- Xóa, bước 2a. Loại chứng từ đã được dùng: hệ thống hiện "Loại chứng từ đã được dùng nên không xóa được. Hãy ngừng dùng loại chứng từ này", không xóa (QT-02).
- Ngừng dùng, bước 1a. Loại là Phiếu kế toán: hệ thống hiện câu báo như 3f, không ngừng dùng (QT-76).
- Xóa, bước 2b. Loại là Phiếu kế toán: hệ thống hiện câu báo như 3f, không xóa (QT-76).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một phiếu chi của Hoàn Long đã có số và từng gắn tệp gốc. | Gỡ tệp đó khỏi chứng từ. | Tệp đã gỡ không còn được tính khi kiểm tra quy định bắt buộc đính kèm (QT-46). Kiểm cùng FIN-13 FIN_But toan va so cai, FIN-21 FIN_Nhat ky va kiem toan. |

**Bảng 4.10a Dữ liệu nhập của loại chứng từ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã loại chứng từ | Duy nhất (QT-43) | Chữ, tối đa 30 ký tự | Có | PC |
| 2 | Tên loại chứng từ | | Chữ, tối đa 200 ký tự | Có | Phiếu chi |
| 3 | Tiền tố mặc định | Tiền tố số chứng từ, dùng khi công ty chưa đặt quy tắc đánh số riêng (4.17). Tối đa 10 ký tự. | Chữ, tối đa 10 ký tự | Không | PC |
| 4 | Phân hệ | Phân hệ của Finny sử dụng loại chứng từ này | Ô chọn | Không | Thu chi |
| 5 | Số hiệu mẫu theo Thông tư 99 | Theo Phụ lục I. Ví dụ: 01-TT phiếu thu, 02-TT phiếu chi, 03-TT giấy đề nghị **tạm ứng**. | Chữ, tối đa 20 ký tự | Không | 02-TT |
| 6 | Mẫu tự thiết kế | Đánh dấu khi mẫu khác Phụ lục I (QT-45) | Ô đánh dấu, Có hoặc Không | Có | Không |
| 7 | Thời hạn lưu trữ | Ô chọn: 5 năm, 10 năm, Vĩnh viễn (QT-44) | Ô chọn | Có | 10 năm |
| 8 | Chu kỳ đánh lại số mặc định | Theo năm (mặc định), Theo tháng, Không đánh lại. Dùng khi công ty chưa đặt quy tắc đánh số riêng. | Ô chọn | Có | Theo năm |
| 9 | Mẫu số gợi ý | Mẫu số hệ thống gợi ý cho loại chứng từ này (QT-71). Để trống thì dùng mẫu: tiền tố, gạch ngang, năm đủ bốn chữ số, gạch ngang, số thứ tự. | Chữ, tối đa 60 ký tự, ghép từ các thành phần ở QT-71 | Không | Tiền tố-Năm-Số thứ tự |
| 10 | Độ dài phần số gợi ý | Số chữ số của phần số thứ tự, từ 3 đến 10. Để trống thì dùng 5. | Số nguyên từ 3 đến 10 | Không | 5 |

Bốn trường 3, 8, 9, 10 hợp thành gợi ý đánh số mặc định của loại chứng từ (QT-43). Ví dụ với các giá trị ở cột Ví dụ, phiếu chi đầu tiên của năm 2027 có số `PC-2027-00001`.

**Bảng 4.10b Dữ liệu quy định theo loại chứng từ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Mọi pháp nhân (quy định chung), hoặc một công ty (quy định riêng) | Ô chọn | Có | Mọi pháp nhân |
| 2 | Bắt buộc đính kèm | Phải có tệp gốc đính kèm mới ghi sổ được | Ô đánh dấu, Có hoặc Không | Có | Có |
| 3 | Ghi chú | | Chữ, nhiều dòng | Không | Đính kèm bản chụp phiếu chi đã ký |

