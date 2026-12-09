# FIN-02 UC 4.12 Khai báo tài khoản ngầm định

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.12 Khai báo tài khoản ngầm định

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo tài khoản ngầm định |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo tài khoản ngầm định theo loại chứng từ và vai trò dòng. Mục đích: chứng từ được điền sẵn tài khoản, giảm nhập tay. |
| Tác nhân | Người có **quyền** Tạo: thêm. Người có quyền Sửa: sửa. Người có quyền Xóa: **ngừng dùng**, dùng lại. |
| Mô tả ngắn | Người dùng khai báo **tài khoản** mà hệ thống tự điền khi lập **chứng từ**. Mỗi dòng khai báo theo **loại chứng từ**, **loại nghiệp vụ** và **vai trò dòng** (tiền, phải thu, phải trả, thuế, doanh thu, chi phí). |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Tài khoản ngầm định". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-01, QT-02, QT-04, QT-50, QT-62, QT-85 |
| Kết quả | Dòng **tài khoản ngầm định** ở trạng thái Đang dùng, được dùng để điền sẵn tài khoản trên chứng từ. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình Tài khoản ngầm định và hộp thoại Thêm**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Tài khoản ngầm định</h4>
      <small>Danh mục › Tài khoản ngầm định</small>
      <span class="wf-actions"><button class="wf-b primary">Thêm</button> <b class="wf-n">2</b></span>
    </div>
    <div class="wf-row">
      <span class="wf-in sel">Phạm vi: Tất cả</span> <b class="wf-n">1</b>
      <span class="wf-in sel">Loại chứng từ: Tất cả</span>
      <span class="wf-in sel">Vai trò dòng: Tất cả</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Phạm vi</th><th>Loại chứng từ</th><th>Loại nghiệp vụ</th><th>Vai trò dòng</th><th>Bên</th><th>Tài khoản</th><th>Trạng thái</th></tr>
      </thead>
      <tbody>
        <tr><td>Dùng chung cả nhóm</td><td>Phiếu chi</td><td></td><td>Tiền</td><td>Có</td><td>1111</td><td><span class="wf-chip on">Đang dùng</span></td></tr>
        <tr><td>Dùng chung cả nhóm</td><td>Phiếu thu</td><td></td><td>Tiền</td><td>Nợ</td><td>1111</td><td><span class="wf-chip on">Đang dùng</span></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm tài khoản ngầm định</h5>
  <div class="wf-msg err">Đã có tài khoản ngầm định cho tổ hợp này. Hãy sửa dòng đã có <b class="wf-n">3a</b></div>
  <div class="wf-form">
    <div class="wf-f full"><label>Phạm vi <i>*</i></label><span class="wf-in sel">Dùng chung cả nhóm</span></div>
    <div class="wf-f"><label>Loại chứng từ</label><span class="wf-in sel">Phiếu chi</span></div>
    <div class="wf-f"><label>Loại nghiệp vụ</label><span class="wf-in sel ph">Để trống là áp dụng cho mọi loại nghiệp vụ</span></div>
    <div class="wf-f"><label>Vai trò dòng <i>*</i></label><span class="wf-in sel">Tiền</span></div>
    <div class="wf-f"><label>Bên <i>*</i></label><span class="wf-rad">Nợ</span> <span class="wf-rad on">Có</span></div>
    <div class="wf-f"><label>Tài khoản <i>*</i></label><span class="wf-in sel">1111</span> <b class="wf-n">2</b></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 3a, thêm lần nữa dòng dùng chung cho Phiếu chi, vai trò dòng Tiền, trong khi danh sách đã có dòng này.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách gồm: phạm vi, loại chứng từ, loại nghiệp vụ, vai trò dòng, **bên Nợ** hoặc Có, tài khoản, trạng thái. Người dùng lọc theo phạm vi, loại chứng từ, vai trò dòng.
2. Người có quyền Tạo bấm "Thêm", nhập các trường theo Bảng 4.12, bấm "Lưu". Dòng dùng chung chỉ chọn được **tài khoản dùng chung**. Dòng riêng của một công ty chọn được tài khoản dùng chung và **tài khoản riêng của pháp nhân** đó (QT-04).
3. Hệ thống kiểm tra theo các bước 3a, 3b, lưu ở trạng thái Đang dùng và ghi nhật ký. Mỗi lần thêm, sửa, ngừng dùng được đưa vào báo cáo ngoại lệ của tháng (QT-85). Thay đổi chỉ áp dụng cho chứng từ lập sau lúc đổi. Chứng từ và **bút toán** đã có giữ nguyên (QT-50).
4. Khi lập chứng từ, hệ thống tìm dòng khớp loại nghiệp vụ và vai trò dòng. Hệ thống xét theo thứ tự sau và lấy dòng khớp đầu tiên (QT-50):
   - (1) dòng riêng của công ty, đúng loại chứng từ;
   - (2) dòng riêng của công ty, để trống loại chứng từ;
   - (3) dòng dùng chung, đúng loại chứng từ;
   - (4) dòng dùng chung, để trống loại chứng từ.

   Hệ thống điền tài khoản vào đúng bên Nợ hoặc **bên Có**. Người dùng sửa được tài khoản trên chứng từ trước khi **ghi sổ**. Ví dụ phiếu chi của Mindra: Mindra chưa có dòng riêng, hệ thống lấy dòng dùng chung "Phiếu chi, Tiền, Có 1111".
5. Người có quyền Xóa bấm "Ngừng dùng" trên một dòng. Dòng Ngừng dùng không còn được dùng để điền sẵn (QT-02). Bấm "Dùng lại" thì dòng trở về Đang dùng.

**Luồng ngoại lệ**

- 3a. Trùng một dòng đã có ở cả công ty, loại chứng từ, loại nghiệp vụ và vai trò dòng: hệ thống không lưu. Hệ thống hiện "Đã có tài khoản ngầm định cho tổ hợp này. Hãy sửa dòng đã có" (QT-50).
- 3b. Thiếu vai trò dòng, bên hoặc tài khoản: hệ thống hiện câu báo nêu tên trường còn thiếu, không lưu. Ví dụ thiếu tài khoản thì hiện "Chưa nhập Tài khoản. Hãy nhập Tài khoản".
- 4a. Không có dòng nào khớp: ô tài khoản trên chứng từ để trống, người lập chứng từ tự chọn.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.12 Dữ liệu nhập của tài khoản ngầm định**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm, hoặc riêng một công ty | Ô chọn | Có | Dùng chung cả nhóm |
| 2 | Loại chứng từ | Để trống là áp dụng cho mọi loại chứng từ | Ô chọn | Không | Phiếu chi |
| 3 | Loại nghiệp vụ | Cùng danh sách loại nghiệp vụ của giao dịch thu chi (FIN-10 FIN_Ngan quy va nguon tien). Để trống là áp dụng cho mọi loại nghiệp vụ. | Ô chọn | Không | |
| 4 | Vai trò dòng | Chọn một trong 11 giá trị. Nhóm tiền và công nợ: Tiền, Phải trả, Phải thu, **Tạm ứng**. Nhóm thuế: **Thuế giá trị gia tăng** đầu vào, Thuế giá trị gia tăng đầu ra. Nhóm doanh thu và chi phí: Doanh thu, **Giảm trừ doanh thu**, Chi phí. Nhóm tỷ giá: Lãi **chênh lệch tỷ giá**, Lỗ chênh lệch tỷ giá. | Ô chọn | Có | Tiền |
| 5 | Bên | Nợ hoặc Có | Ô chọn | Có | Có |
| 6 | Tài khoản | Tài khoản theo **Thông tư 99**. Dòng dùng chung chỉ chọn tài khoản dùng chung (QT-04). | Ô chọn tài khoản | Có | 1111 |

