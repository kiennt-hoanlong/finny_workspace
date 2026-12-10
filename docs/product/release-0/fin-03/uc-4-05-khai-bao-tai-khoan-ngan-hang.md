# FIN-03 UC 4.5 Khai báo tài khoản ngân hàng

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Khai báo tài khoản ngân hàng

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo tài khoản ngân hàng |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai, ngừng dùng và xóa tài khoản ngân hàng của đối tác. Mục đích là tài khoản mặc định được điền sẵn khi chi tiền, tài khoản cũ không bị chọn nhầm. |
| Tác nhân | Người có **quyền** Sửa (thêm, sửa, đổi **tài khoản ngân hàng mặc định**); Người có quyền Xóa (ngừng dùng, dùng lại, xóa) |
| Mô tả ngắn | Người dùng thêm, sửa, ngừng dùng, xóa **tài khoản ngân hàng** nhận tiền của **đối tác**. **Tài khoản ngân hàng mặc định** được điền sẵn trên **phiếu chi** và **ủy nhiệm chi** từ Release 1. |
| Điều kiện kích hoạt | Ở phần **Tài khoản ngân hàng** của trang chi tiết đối tác, người dùng bấm "Thêm tài khoản". Hoặc người dùng bấm "Sửa", "Ngừng dùng", "Dùng lại", "Xóa" ở một dòng tài khoản. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền tương ứng trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19, QT-27.1); đối tác không ở **trạng thái** Đã gộp. |
| Quy tắc áp dụng | QT-07, QT-08, QT-18, QT-19, QT-27, QT-31, QT-32, QT-34 |
| Kết quả | Tài khoản ngân hàng được thêm, sửa, đổi trạng thái hoặc xóa; tài khoản mặc định đúng theo QT-07. |
| Kết quả khi không thành công | Không lưu, không xóa; danh sách tài khoản giữ nguyên và hiện câu báo theo luồng ngoại lệ. |

**Wireframe: Phần Tài khoản ngân hàng và hộp thoại thêm tài khoản**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>DT00125 Công ty TNHH Vật tư Minh An <span class="wf-chip on">Đang dùng</span></h4></div>
    <div class="wf-card">
      <h5>Tài khoản ngân hàng</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Ngân hàng</th><th>Số tài khoản</th><th>Chủ tài khoản</th><th>Chi nhánh</th><th>Mặc định</th><th>Trạng thái</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>Vietcombank</td><td>0011004567890</td><td>CONG TY TNHH VAT TU MINH AN</td><td>Hà Nội</td><td>Có</td><td><span class="wf-chip on">Đang dùng</span></td><td><button class="wf-b">Sửa</button> <b class="wf-n">4</b> <button class="wf-b">Ngừng dùng</button> <b class="wf-n">5</b> <button class="wf-b danger">Xóa</button> <b class="wf-n">6</b></td></tr>
        </tbody>
      </table>
      <div class="wf-row"><button class="wf-b">Thêm tài khoản</button> <b class="wf-n">1</b></div>
      <div class="wf-more">Đổi số tài khoản: Thêm tài khoản, đánh dấu Mặc định, rồi Ngừng dùng tài khoản cũ</div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm tài khoản</h5>
  <div class="wf-msg warn">Thêm hoặc đổi tài khoản mặc định sẽ báo ngay Tổng giám đốc. Hãy gọi xác minh với đối tác qua số điện thoại đã lưu trước khi lưu</div>
  <div class="wf-msg err">Tài khoản này đã có trong danh sách. Hãy kiểm tra lại ngân hàng và số tài khoản <b class="wf-n">3a</b></div>
  <div class="wf-form">
    <div class="wf-f"><label>Ngân hàng <i>*</i></label><span class="wf-in sel err">Vietcombank</span> <b class="wf-n">2</b></div>
    <div class="wf-f"><label>Số tài khoản <i>*</i></label><span class="wf-in err">0011004567890</span></div>
    <div class="wf-f full"><label>Chủ tài khoản <i>*</i></label><span class="wf-in">CONG TY TNHH VAT TU MINH AN</span></div>
    <div class="wf-f"><label>Chi nhánh</label><span class="wf-in">Hà Nội</span></div>
    <div class="wf-f"><label>Mặc định</label><span class="wf-chk">Tài khoản điền sẵn khi chi tiền</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button> <button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3, Kế toán trưởng nhập lại đúng ngân hàng và số tài khoản đã có nên bị chặn (3a). DT00125 đã có chứng từ ghi sổ nên hộp thoại hiện dòng nhắc xác minh (bước 2). Chọn "Ngân hàng nước ngoài" thì hiện thêm ô Tên ngân hàng và Mã SWIFT (QT-27.1 d).</p>
```

**Luồng chính**

1. Người có quyền Sửa bấm "Thêm tài khoản".
2. Người dùng chọn ngân hàng từ **danh mục ngân hàng** (QT-31), nhập số tài khoản, chủ tài khoản, chi nhánh. Muốn tài khoản này được điền sẵn khi chi tiền thì đánh dấu "Mặc định". Đối tác Nước ngoài chọn được "Ngân hàng nước ngoài", khi đó nhập thêm Tên ngân hàng và Mã SWIFT (QT-27.1 d). Với **đối tác đã có chứng từ ghi sổ**, hộp thoại hiện dòng nhắc "Thêm hoặc đổi tài khoản mặc định sẽ báo ngay Tổng giám đốc. Hãy gọi xác minh với đối tác qua số điện thoại đã lưu trước khi lưu". Dưới bảng tài khoản luôn có dòng gợi ý "Đổi số tài khoản: Thêm tài khoản, đánh dấu Mặc định, rồi Ngừng dùng tài khoản cũ" (QT-27.2 b).
3. Người dùng bấm "Lưu". Hệ thống kiểm tra trường bắt buộc, định dạng số tài khoản (QT-27.1) và trùng (QT-08), rồi lưu tài khoản ở **trạng thái** Đang dùng. Nếu đây là tài khoản đầu tiên của đối tác, hệ thống tự đặt làm mặc định (QT-07). Nếu đối tác đã có **chứng từ** **ghi sổ**, hệ thống gửi **thông báo kiểm soát** theo QT-32 (QT-27.3). Tài khoản mới vào báo cáo ngoại lệ của Hoàn Long.
4. Người có quyền Sửa bấm "Sửa" ở một dòng tài khoản, đổi chi nhánh, chủ tài khoản hoặc ô "Mặc định", bấm "Lưu". Ô Ngân hàng và Số tài khoản luôn bị khóa (QT-27.2). Hệ thống kiểm tra như bước 3 rồi lưu. Đổi tài khoản mặc định của đối tác đã có chứng từ ghi sổ thì hệ thống gửi thông báo kiểm soát theo QT-32 (QT-27.3). Mọi lần đổi tài khoản mặc định vào báo cáo ngoại lệ của Hoàn Long.
5. Người có quyền Xóa bấm "Ngừng dùng" ở một dòng tài khoản Đang dùng; tài khoản chuyển sang Ngừng dùng và không chọn được trên chứng từ mới. Với tài khoản Ngừng dùng, nút này đổi thành "Dùng lại"; bấm thì tài khoản trở về Đang dùng.
6. Người có quyền Xóa bấm "Xóa" ở một dòng tài khoản. Hệ thống hỏi "Xóa tài khoản Vietcombank, số cuối 7890? Không lấy lại được" với nút "Không" và "Xóa" màu đỏ, rồi xóa.

**Luồng ngoại lệ**

1. 1a. Người dùng không có quyền Sửa, ví dụ trưởng bộ phận kinh doanh chỉ giữ **vai trò** Người lập phiếu: không thấy nút "Thêm tài khoản", "Sửa" (QT-27.1).
2. 3a. Trùng ngân hàng và số tài khoản với một tài khoản đã có của đối tác: hiện "Tài khoản này đã có trong danh sách. Hãy kiểm tra lại ngân hàng và số tài khoản", không lưu (QT-08).
3. 3b. Thiếu ngân hàng, số tài khoản hoặc chủ tài khoản: đánh dấu đỏ trường thiếu, hiện "Chưa nhập Số tài khoản. Hãy nhập đủ các trường bắt buộc", không lưu.
4. 3c. Số tài khoản có ký tự lạ hoặc sai độ dài: hiện "Số tài khoản chỉ gồm chữ số, dài 6 đến 20 chữ số. Hãy nhập lại", không lưu (QT-27.1). Với "Ngân hàng nước ngoài": hiện "Số tài khoản nước ngoài gồm chữ và số, tối đa 34 ký tự. Hãy nhập lại", không lưu.
5. 3d. Đánh dấu mặc định khi đã có tài khoản mặc định khác: tài khoản cũ tự bỏ đánh dấu (QT-07).
6. 3e. Chọn "Ngân hàng nước ngoài" mà thiếu Tên ngân hàng hoặc Mã SWIFT: hiện "Chưa nhập Mã SWIFT. Hãy nhập đủ các trường bắt buộc", không lưu (QT-27.1 d).
7. 4a. Mọi tài khoản đã lưu: ô Ngân hàng và Số tài khoản bị khóa. Người dùng bấm vào hai ô này thì hiện "Không sửa được số tài khoản đã lưu. Hãy thêm tài khoản mới" (QT-27.2). Tài khoản đã có chứng từ dùng tới thì ô Chủ tài khoản cũng bị khóa, chỉ sửa được Chi nhánh và Mặc định.
8. 5a. Ngừng dùng tài khoản đang là mặc định: tài khoản đang dùng được thêm sớm nhất còn lại tự thành mặc định. Lần tự chuyển này tính là đổi tài khoản mặc định như bước 4 (QT-27.3). Đối tác đã có chứng từ ghi sổ thì hệ thống gửi thông báo kiểm soát, ghi người làm là người vừa thao tác. Lần đổi vào báo cáo ngoại lệ của Hoàn Long. Không còn tài khoản đang dùng nào thì đối tác không có tài khoản mặc định (QT-07).
9. 5b. Tài khoản Ngừng dùng thì ô "Mặc định" bị khóa, vì tài khoản mặc định phải đang dùng (QT-07).
10. 6a. Tài khoản đã có chứng từ dùng tới: hiện "Tài khoản đã dùng trên chứng từ nên không xóa được. Hãy ngừng dùng tài khoản này", không xóa (QT-27.2).
11. 6b. Xóa tài khoản đang là mặc định: xử lý như 5a.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.5 Dữ liệu tài khoản ngân hàng**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Ngân hàng | Chọn từ danh mục ngân hàng nạp sẵn (QT-31). Khóa sau khi lưu (QT-27.2) | Có | Chọn một ngân hàng trong danh mục | Vietcombank |
| 1a | Tên ngân hàng, Mã SWIFT | Chỉ hiện khi Ngân hàng là "Ngân hàng nước ngoài", gõ tay (QT-27.1 d). Khóa sau khi lưu. | Có, khi ô hiện | Tên tối đa 255 ký tự; mã SWIFT 8 hoặc 11 ký tự chữ và số | Deutsche Bank, DEUTDEFF |
| 2 | Số tài khoản | Khóa sau khi lưu; muốn đổi thì thêm tài khoản mới (QT-27.2). Đối tác cá nhân: hiện dạng che (QT-34). | Có | Chỉ gồm chữ số, dài 6 đến 20 chữ số (QT-27.1). Ngân hàng nước ngoài: chữ và số, tối đa 34 ký tự. | 0011004567890 |
| 3 | Chủ tài khoản | Tên in trên tài khoản | Có | Chuỗi tối đa 255 ký tự | CONG TY TNHH VAT TU MINH AN |
| 4 | Chi nhánh | | Không | Chuỗi tối đa 255 ký tự | Hà Nội |
| 5 | Mặc định | Tài khoản điền sẵn khi chi tiền. Chỉ đánh dấu được tài khoản Đang dùng (QT-07); đổi cần quyền Sửa (QT-27.1) | Không | Đánh dấu có hoặc không | Có |
| 6 | Trạng thái | Đang dùng hoặc Ngừng dùng. Hệ thống ghi Đang dùng khi thêm; đổi bằng nút "Ngừng dùng", "Dùng lại" | Có, hệ thống ghi | Một trong hai giá trị | Đang dùng |

