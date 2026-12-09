# FIN-03 UC 4.8 Ngừng dùng và xóa đối tác

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.8 Ngừng dùng và xóa đối tác

| Mục | Nội dung |
| --- | --- |
| Tên use case | Ngừng dùng và xóa đối tác |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần ngừng dùng đối tác không còn giao dịch và xóa đối tác tạo nhầm. Mục đích là đối tác cũ không bị chọn nhầm trên chứng từ mới, danh bạ không có đối tác thừa. |
| Tác nhân | Người có **quyền** Xóa |
| Mô tả ngắn | Người dùng ngừng dùng **đối tác** không còn giao dịch, dùng lại khi cần, hoặc xóa đối tác tạo nhầm chưa có **chứng từ**. |
| Điều kiện kích hoạt | Người dùng bấm "Ngừng dùng", "Dùng lại" hoặc "Xóa" ở trang chi tiết đối tác. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền Xóa trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19); đối tác không ở **trạng thái** Đã gộp. |
| Quy tắc áp dụng | QT-11, QT-11.1, QT-12, QT-18, QT-20, QT-22, QT-23 |
| Kết quả | Đối tác chuyển Ngừng dùng hoặc Đang dùng; hoặc đối tác bị xóa cùng dữ liệu đi kèm. |
| Kết quả khi không thành công | Xóa bị chặn hoặc lỗi giữa chừng: đối tác và mọi dữ liệu đi kèm giữ nguyên. Hệ thống hiện câu báo theo luồng ngoại lệ. |

**Wireframe: Trang chi tiết đối tác khi xóa bị chặn**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>DT00131 Cty Minh An <span class="wf-chip on">Đang dùng</span></h4>
      <span class="wf-actions">
        <button class="wf-b">Sửa</button>
        <button class="wf-b">Đổi mã</button>
        <button class="wf-b">Đề xuất gộp</button>
        <button class="wf-b">Ngừng dùng</button> <b class="wf-n">1</b>
        <button class="wf-b danger">Xóa</button> <b class="wf-n">3</b>
      </span>
    </div>
    <div class="wf-msg err">Đối tác đã phát sinh 6 chứng từ nên không xóa được. Hãy ngừng dùng đối tác này <b class="wf-n">3a</b></div>
    <div class="wf-card">
      <h5>Thông tin chung</h5>
      <div class="wf-kv">
        <div><span>Mã đối tác</span><b>DT00131</b></div>
        <div><span>Tên đối tác</span><b>Cty Minh An</b></div>
        <div><span>Mã số thuế</span><b>0101234567</b></div>
        <div><span>Là nhà cung cấp</span><b>Có</b></div>
      </div>
      <div class="wf-more">… và các trường khác (Bảng 4.2)</div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3, Kế toán trưởng bấm Xóa khi DT00131 đã có 6 chứng từ (3a, bước 11 của mục 5); bấm Ngừng dùng lúc này sẽ ra cảnh báo 1a vì DT00131 còn số dư phải trả ở Hoàn Long; với đối tác Ngừng dùng, nút Dùng lại thay cho nút Ngừng dùng (bước 2).</p>
```

**Luồng chính**

1. Người dùng bấm "Ngừng dùng" trên một đối tác Đang dùng. Hệ thống hỏi "Ngừng dùng DT00131? Đối tác sẽ không chọn được trên chứng từ mới" với nút "Không" và "Ngừng dùng", rồi chuyển **trạng thái** sang Ngừng dùng (QT-11).
2. Với đối tác Ngừng dùng, nút "Ngừng dùng" đổi thành "Dùng lại". Người dùng bấm "Dùng lại" thì trạng thái trở về Đang dùng.
3. Người dùng bấm "Xóa". Hệ thống kiểm tra ba điều kiện của QT-12 theo đúng thứ tự 3a, 3b, 3c và chỉ hiện câu của điều kiện đầu tiên không thỏa. Đủ điều kiện thì hệ thống hỏi "Xóa DT00131? Tài khoản ngân hàng, thiết lập và tên gọi khác của đối tác bị xóa theo, không lấy lại được" với nút "Không" và "Xóa" màu đỏ. Hệ thống xóa đối tác cùng **tài khoản ngân hàng**, **thiết lập theo pháp nhân**, **tên gọi khác**, **liên kết với hệ thống ngoài** của nó (QT-20). Mã và các mã cũ của đối tác vẫn được lưu để không cấp lại (QT-12 d).
4. Trong cùng lần xóa ở bước 3, hệ thống xóa luôn các **đề xuất gộp** Chờ xác nhận hoặc Từ chối và các **cặp đã ghi nhớ** có đối tác này. Yêu cầu đổi mã Chờ duyệt của đối tác tự chuyển Bị từ chối (QT-12 c). Đối tác còn lại của cặp không đổi gì. Sau này nhập một đối tác giống như vậy thì hệ thống **gợi ý trùng** lại như lần đầu (QT-21).

**Luồng ngoại lệ**

1. 1a. Đối tác còn **số dư** **công nợ** ở một công ty: hộp thoại xác nhận hiện cảnh báo, không chặn (QT-11.1). Mỗi công ty còn số dư hiện một dòng theo QT-11.1 b. <br>- Công ty mà người thao tác giữ **vai trò** Kế toán hoặc **Kế toán trưởng**: dòng có số tiền, ví dụ "Đối tác còn số dư công nợ tại Hoàn Long: 44.000.000 đ. Đối tác Ngừng dùng không chọn được trên chứng từ mới. Hãy kiểm tra trước khi ngừng dùng". <br>- Công ty người đó giữ vai trò khác: dòng không có số tiền, ví dụ "Đối tác còn số dư công nợ tại Hoàn Long. Đối tác Ngừng dùng không chọn được trên chứng từ mới. Hãy kiểm tra trước khi ngừng dùng". <br>- Công ty người đó không giữ vai trò nào: chung một dòng "Đối tác còn công nợ hoặc chứng từ chưa ghi sổ ở công ty khác trong nhóm". <br>Người dùng bấm "Vẫn ngừng dùng" hoặc "Hủy".
2. 3a. Đối tác đã có chứng từ: hiện "Đối tác đã phát sinh 6 chứng từ nên không xóa được. Hãy ngừng dùng đối tác này", không xóa.
3. 3b. Đối tác là **đối tác giữ lại** của một lần gộp đã xác nhận: hiện "Đối tác đã tham gia một lần gộp đã xác nhận nên không xóa được. Hãy ngừng dùng đối tác này", không xóa (QT-12). **Đối tác bị gộp** ở trạng thái Đã gộp nên không có nút "Xóa" (4.3, 1a).
4. 3c. Đối tác chưa có chứng từ nhưng đã có **số dư đầu kỳ**: hiện "Đối tác đã có số dư đầu kỳ nên không xóa được. Hãy ngừng dùng đối tác này", không xóa (QT-12).
5. 4a. Lỗi giữa chừng khi xóa: hệ thống hủy toàn bộ lần xóa. Đối tác, đề xuất gộp và cặp đã ghi nhớ của nó giữ nguyên. Hệ thống hiện "Xóa không thành công, dữ liệu chưa thay đổi. Hãy thử lại".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Ô Xóa ở hàng FIN-03 được bật cho vai trò Người lập phiếu (tình huống kiểm thử, cách dựng ở 4.2). DT00131 còn số dư phải trả 44.000.000 đ ở Hoàn Long. | Trưởng bộ phận kinh doanh, đang làm việc ở Hoàn Long, bấm "Ngừng dùng". | Cảnh báo là dòng không có số tiền ở 1a. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 2 | DT00131 còn số dư 44.000.000 đ ở Hoàn Long và 12.000.000 đ ở Mindra. | Kế toán trưởng bấm "Ngừng dùng". | Cảnh báo có hai dòng theo 1a, mỗi công ty một dòng, đều có số tiền: 44.000.000 đ tại Hoàn Long, 12.000.000 đ tại Mindra. |

