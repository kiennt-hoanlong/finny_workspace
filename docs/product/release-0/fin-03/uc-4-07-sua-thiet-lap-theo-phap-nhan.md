# FIN-03 UC 4.7 Sửa thiết lập theo pháp nhân

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Sửa thiết lập theo pháp nhân

| Mục | Nội dung |
| --- | --- |
| Tên use case | Sửa thiết lập theo pháp nhân |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai thiết lập riêng của đối tác ở từng công ty. Gồm tài khoản theo dõi công nợ theo đối tượng, hạn mức, số ngày được nợ. Mục đích là mỗi công ty áp dụng đúng điều kiện riêng với cùng một đối tác. |
| Tác nhân | Người có **quyền** Sửa |
| Mô tả ngắn | Người dùng khai báo thiết lập riêng của **đối tác** tại một công ty. Gồm **tài khoản theo dõi công nợ theo đối tượng**, hạn mức và **số ngày được nợ**. |
| Điều kiện kích hoạt | Người dùng bấm "Sửa" ở dòng của một công ty trong phần **Thiết lập theo pháp nhân** của trang chi tiết đối tác. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty của dòng đang hoạt động. Người dùng có quyền Sửa trên FIN-03 FIN_Danh ba doi tac tại chính công ty đó (QT-19). Không có quyền này thì dòng đó không có nút "Sửa". Đối tác không ở **trạng thái** Đã gộp. |
| Quy tắc áp dụng | QT-09, QT-10, QT-18, QT-19 |
| Kết quả | Thiết lập của đối tác tại công ty đó được lưu và áp dụng cho **chứng từ** **ghi sổ** sau lúc lưu. |
| Kết quả khi không thành công | Không lưu; hộp thoại giữ dữ liệu đã nhập và hiện câu báo theo luồng ngoại lệ. |

**Wireframe: Phần Thiết lập theo pháp nhân và hộp thoại sửa**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>DT00140 Công ty CP Giáo dục Sao Việt <span class="wf-chip on">Đang dùng</span></h4></div>
    <div class="wf-card">
      <h5>Thiết lập theo pháp nhân <b class="wf-n">1</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Pháp nhân</th><th>Tài khoản phải thu</th><th>Tài khoản phải trả</th><th class="num">Hạn mức công nợ</th><th class="num">Số ngày được nợ phải thu</th><th class="num">Số ngày được nợ phải trả</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>Hoàn Long <span class="wf-chip off">mặc định</span></td><td>131</td><td></td><td class="num"></td><td class="num">30</td><td class="num"></td><td><button class="wf-b">Sửa</button></td></tr>
          <tr class="sel"><td>Mindra <span class="wf-chip off">mặc định</span></td><td>131</td><td></td><td class="num"></td><td class="num">30</td><td class="num"></td><td><button class="wf-b">Sửa</button> <b class="wf-n">2</b></td></tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Sửa thiết lập theo pháp nhân</h5>
  <div class="wf-form">
    <div class="wf-f full"><label>Pháp nhân <i>*</i></label><span class="wf-in ro">Mindra</span></div>
    <div class="wf-f"><label>Tài khoản phải thu</label><span class="wf-in sel">1311</span><small>Gợi ý: 131 và các tài khoản chi tiết của 131 đứng đầu danh sách</small> <b class="wf-n">3</b></div>
    <div class="wf-f"><label>Tài khoản phải trả</label><span class="wf-in sel"></span></div>
    <div class="wf-f"><label>Hạn mức công nợ</label><span class="wf-in">500.000.000</span></div>
    <div class="wf-f"><label>Số ngày được nợ phải thu</label><span class="wf-in">45</span></div>
    <div class="wf-f"><label>Số ngày được nợ phải trả</label><span class="wf-in"></span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button> <button class="wf-b primary">Lưu</button> <b class="wf-n">2</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 2, Kế toán trưởng đang sửa thiết lập của khách hàng DT00140 Sao Việt tại Mindra theo ví dụ của Bảng 4.7, chưa bấm Lưu; cả hai pháp nhân còn dùng giá trị mặc định (số ngày được nợ phải thu mặc định 30). Sao Việt chỉ là khách hàng nên ô Tài khoản phải trả và Số ngày được nợ phải trả để trống.</p>
```

**Luồng chính**

1. Hệ thống hiện mỗi công ty một dòng. Công ty chưa có thiết lập thì hiện giá trị đang áp dụng theo QT-09, QT-10, ghi chú "mặc định".
2. Người dùng bấm "Sửa" ở một công ty, nhập các trường theo Bảng 4.7, bấm "Lưu". Ô **Tài khoản phải thu** hiện mọi **tài khoản** kế toán; 131 và các tài khoản chi tiết của 131 đứng đầu danh sách dưới nhãn "Gợi ý". Ô **Tài khoản phải trả** làm tương tự với 331.
3. Hệ thống kiểm tra tài khoản đã chọn đúng loại (bước 3a, 3b) và giá trị không âm (bước 3c). Còn số dư ở tài khoản cũ thì cảnh báo (bước 3d). Xong thì lưu và ghi nhật ký giá trị trước, sau. Tài khoản theo dõi công nợ theo đối tượng mới chỉ áp dụng cho **chứng từ** **ghi sổ** sau lúc lưu; **bút toán** đã ghi sổ không đổi (QT-10).

**Luồng ngoại lệ**

1. 3a. Tài khoản phải thu không phải 131 hoặc tài khoản chi tiết của 131: hiện "Tài khoản phải thu không phải 131 hoặc tài khoản chi tiết của 131. Hãy chọn lại", không lưu.
2. 3b. Tài khoản phải trả không phải 331 hoặc tài khoản chi tiết của 331: hiện "Tài khoản phải trả không phải 331 hoặc tài khoản chi tiết của 331. Hãy chọn lại", không lưu.
3. 3c. **Hạn mức công nợ** âm hoặc số ngày được nợ âm: hiện "Hạn mức công nợ và số ngày được nợ không được âm. Hãy nhập số từ 0 trở lên", không lưu.
4. 3d. Người dùng đổi tài khoản phải thu hoặc phải trả mà đối tác còn số dư ở tài khoản cũ tại công ty đó. Hộp thoại cảnh báo "Đối tác còn số dư ở tài khoản 131. Chứng từ thu, trả cho khoản cũ cần chọn lại 131, hoặc lập bút toán chuyển số dư sang 1311" với nút "Hủy" và "Vẫn lưu". Hệ thống không chặn (QT-10 b).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.7 Dữ liệu thiết lập theo pháp nhân**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo dòng đang sửa | Có | Chỉ đọc | Mindra (khách hàng DT00140 Công ty CP Giáo dục Sao Việt) |
| 2 | **Tài khoản phải thu** | Chọn trong mọi tài khoản; 131 và tài khoản chi tiết của 131 đứng đầu dưới nhãn "Gợi ý". Khi lưu phải là 131 hoặc tài khoản chi tiết của 131. Để trống thì dùng 131 | Không | Chọn một tài khoản đang dùng của pháp nhân (FIN-02 FIN_Danh muc ke toan) | 1311 |
| 3 | **Tài khoản phải trả** | Chọn trong mọi tài khoản; 331 và tài khoản chi tiết của 331 đứng đầu dưới nhãn "Gợi ý". Khi lưu phải là 331 hoặc tài khoản chi tiết của 331. Để trống thì dùng 331 | Không | Chọn một tài khoản đang dùng của pháp nhân (FIN-02) | Để trống (Sao Việt chỉ là khách hàng) |
| 4 | Hạn mức công nợ | Số tiền tối đa **khách hàng** được nợ tại công ty. | Không | Số tiền đồng Việt Nam, từ 0 trở lên. Tối đa 2 chữ số thập phân. | 500.000.000 |
| 5 | Số ngày được nợ | Hai ô Phải thu và Phải trả, ghi đè số ngày mặc định tương ứng ở đối tác (QT-09). | Không | Mỗi ô là số nguyên từ 0 trở lên | Phải thu 45, phải trả để trống |

