# FIN-02 UC 4.8 Thêm và sửa hạng mục chi phí

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.8 Thêm và sửa hạng mục chi phí

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm và sửa hạng mục chi phí |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo hạng mục chi phí và hồ sơ phải có. Mỗi hạng mục kèm căn cứ pháp lý và điều kiện để chi phí được trừ. Mục đích: người đề nghị chi biết phải nộp hồ sơ gì, và khoản chi là chi phí được trừ. |
| Tác nhân | Người có **quyền** Tạo thêm hạng mục. Người có quyền Sửa sửa hạng mục. Người có quyền Xóa xóa hạng mục. |
| Mô tả ngắn | Người dùng khai báo **danh mục** chi phí hai cấp. Mỗi hạng mục kèm **tính chất chi phí**, **tài khoản chi phí gợi ý** và **căn cứ pháp lý**. Hạng mục cũng kèm **điều kiện để chi phí được trừ** và danh sách hồ sơ phải có. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Hạng mục chi phí". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quan hệ | Mở rộng: Kích hoạt và **ngừng dùng** **hạng mục chi phí** (4.9). |
| Quy tắc áp dụng | QT-02, QT-04, QT-38 đến QT-42, QT-62, QT-85 |
| Kết quả | Hạng mục mới ở trạng thái **Chưa kích hoạt**, chờ kích hoạt. |
| Kết quả khi thất bại | Dữ liệu không đổi, hệ thống không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Cây hạng mục chi phí và biểu mẫu Thêm hạng mục**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Hạng mục chi phí</h4>
      <small>Danh mục › Hạng mục chi phí</small>
      <span class="wf-actions"><button class="wf-b primary">Thêm hạng mục</button></span>
    </div>
    <div class="wf-row">
      <span class="wf-in search">Tìm mã, tên</span> <b class="wf-n">1</b>
      <span class="wf-in sel">Trạng thái: Chưa kích hoạt</span>
      <span class="wf-in sel">Tính chất chi phí: Tất cả</span>
      <span class="wf-in sel">Được trừ khi tính thuế: Tất cả</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Mã</th><th>Tên</th><th>Tính chất chi phí</th><th>Tài khoản gợi ý</th><th>Được trừ</th><th>Số hồ sơ</th><th>Trạng thái</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>VP</td><td>Văn phòng</td><td>Quản lý</td><td></td><td></td><td class="num">0</td><td><span class="wf-chip on">Đang dùng</span></td><td></td></tr>
        <tr class="sel"><td>VP-THUE</td><td>└ Thuê văn phòng</td><td>Quản lý</td><td>6427</td><td>Có</td><td class="num">2</td><td><span class="wf-chip warn">Chưa kích hoạt</span></td><td><button class="wf-b">Sửa</button> <button class="wf-b primary">Kích hoạt</button></td></tr>
        <tr><td>VP-VPP</td><td>└ Văn phòng phẩm</td><td>Quản lý</td><td>6423</td><td>Có</td><td class="num">1</td><td><span class="wf-chip on">Đang dùng</span></td><td><button class="wf-b">Sửa</button> <button class="wf-b">Ngừng dùng</button></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Thêm hạng mục</h4>
      <small>Danh mục › Hạng mục chi phí</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Mã hạng mục <i>*</i></label><span class="wf-in">VP-THUE</span></div>
      <div class="wf-f"><label>Tên hạng mục <i>*</i></label><span class="wf-in">Thuê văn phòng</span></div>
      <div class="wf-f"><label>Nhóm cha</label><span class="wf-in sel">VP Văn phòng</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Cấp <i>*</i></label><span class="wf-in ro">2</span></div>
      <div class="wf-f"><label>Tính chất chi phí <i>*</i></label><span class="wf-in sel">Quản lý</span> <b class="wf-n">3</b></div>
      <div class="wf-f"><label>Tài khoản chi phí gợi ý</label><span class="wf-in sel">6427</span></div>
      <div class="wf-f full"><label>Căn cứ pháp lý</label><span class="wf-in">Luật Thuế thu nhập doanh nghiệp, quy định về khoản chi được trừ</span></div>
      <div class="wf-f full"><label>Điều kiện để chi phí được trừ</label><span class="wf-in area">Có hợp đồng thuê, hóa đơn, thanh toán không dùng tiền mặt</span></div>
      <div class="wf-f full"><label>Được trừ khi tính thuế thu nhập doanh nghiệp <i>*</i></label><span class="wf-rad on">Có</span> <span class="wf-rad">Không</span></div>
    </div>
    <div class="wf-card">
      <h5>Hồ sơ <b class="wf-n">4</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Tên hồ sơ <i>*</i></th><th>Hồ sơ bắt buộc <i>*</i></th><th>Cần có lúc</th><th>Thứ tự hiển thị <i>*</i></th><th></th></tr>
        </thead>
        <tbody>
          <tr><td><span class="wf-in ph">Tên hồ sơ</span></td><td>☐</td><td><span class="wf-in sel">Lúc nộp phiếu</span></td><td class="num">1</td><td><button class="wf-b danger">Xóa dòng</button></td></tr>
        </tbody>
      </table>
      <button class="wf-b">Thêm dòng</button>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">5</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: hình trên là cây hạng mục ở bước 1, lọc các hạng mục Chưa kích hoạt; nút trên dòng chỉ hiện với người có quyền tương ứng. Hình dưới là bước 4, đã nhập đủ Bảng 4.8a, chưa nhập dòng hồ sơ nào (thêm được ở bước 4 hoặc sau khi lưu, bằng Sửa), trước khi bấm Lưu. Ô Yếu tố chi phí chỉ hiện khi tính chất là Trực tiếp dịch vụ. Chọn Được trừ là Không thì ô Điều kiện để chi phí được trừ đổi tên thành Lý do không được trừ (QT-41 b).</p>
```

**Luồng chính (thêm mới)**

1. Hệ thống hiện cây hạng mục hai cấp. Mỗi dòng có mã, tên, tính chất chi phí, tài khoản chi phí gợi ý, số hồ sơ, trạng thái. Mỗi dòng cũng cho biết hạng mục có được trừ khi tính **thuế thu nhập doanh nghiệp** hay không. Người dùng tìm theo mã, tên, không phân biệt dấu; hệ thống giữ các cấp trên như 4.1 bước 3. Người dùng lọc theo trạng thái, tính chất chi phí, được trừ khi tính thuế thu nhập doanh nghiệp.
2. Người dùng bấm "Thêm hạng mục", chọn nhóm cha, nhập các trường theo Bảng 4.8a. Nhóm cha để trống nếu tạo nhóm cấp 1.
3. Với hạng mục Trực tiếp dịch vụ, người dùng chọn **yếu tố chi phí**. Hệ thống gợi ý **tài khoản** 621, 622 hoặc 627 tương ứng.
4. Người dùng bấm "Thêm dòng" để thêm các dòng hồ sơ theo Bảng 4.8b, bấm "Xóa dòng" để bỏ dòng thừa, rồi bấm "Lưu".
5. Hệ thống kiểm tra dữ liệu theo các bước 5a đến 5g.
6. Hệ thống lưu hạng mục ở trạng thái Chưa kích hoạt (QT-41) và ghi nhật ký. Hệ thống hiện "Đã thêm hạng mục VP-THUE. Hãy kích hoạt để dùng trên chứng từ".

**Luồng sửa và xóa**

1. Người có quyền Sửa mở hạng mục, bấm "Sửa". Người dùng đổi thông tin hoặc thêm, sửa, xóa dòng hồ sơ, rồi bấm "Lưu". Hệ thống kiểm tra như bước 5, lưu và ghi nhật ký giá trị trước, sau. Dòng bút toán đã **ghi sổ** giữ nguyên tài khoản đã ghi (QT-41). Hạng mục đã có **dòng bút toán** thì thay đổi được đưa vào báo cáo ngoại lệ của tháng khi đổi một trong các mục sau, chỉ cần một (QT-85):
   - Tài khoản chi phí gợi ý.
   - Đánh dấu được trừ khi tính thuế thu nhập doanh nghiệp.
   - Tính chất chi phí.
   - Yếu tố chi phí.
2. Người có quyền Xóa bấm "Xóa" trên hạng mục chưa được dùng. Hệ thống hỏi xác nhận, rồi xóa hạng mục cùng các dòng hồ sơ của nó (QT-42).

**Luồng ngoại lệ**

- 5a. Thiếu trường bắt buộc: hệ thống không lưu, hiện "Chưa nhập Tên hạng mục. Hãy nhập Tên hạng mục".
- 5b. Mã đã tồn tại: hệ thống không lưu, hiện "Mã hạng mục đã tồn tại. Hãy nhập mã khác" (QT-38).
- 5c. Nhóm cha được chọn là một hạng mục cấp 2: hệ thống không lưu. Hệ thống hiện "Danh mục chi phí chỉ có hai cấp. Hãy chọn một nhóm cấp 1 làm nhóm cha" (QT-38).
- 5d. Tính chất là Trực tiếp dịch vụ mà chưa chọn yếu tố chi phí: hệ thống không lưu. Hệ thống hiện "Hạng mục Trực tiếp dịch vụ chưa có yếu tố chi phí. Hãy chọn Nguyên vật liệu trực tiếp, Nhân công trực tiếp hoặc Chi phí sản xuất chung" (QT-39).
- 5e. Chỉ áp cho tính chất Bán hàng, Quản lý. Tài khoản chi phí gợi ý là 154 hoặc 632: hệ thống không lưu. Hệ thống hiện "Hạng mục bán hàng, quản lý không dùng tài khoản 154, 632. Hãy chọn tài khoản thuộc 641 hoặc 642" (QT-40).
- 5f. Hai dòng hồ sơ trùng tên: hệ thống không lưu, hiện "Hồ sơ này đã có trong danh sách. Hãy đổi tên hồ sơ" (QT-42).
- 5g. Hạng mục Chi phí khác có tài khoản gợi ý ngoài 811: hệ thống không lưu, hiện "Hạng mục chi phí khác chỉ dùng tài khoản thuộc 811. Hãy chọn tài khoản 811" (QT-39 c).
- Sửa, bước 1a. Hạng mục Đang dùng bị sửa mất căn cứ pháp lý, mất điều kiện để chi phí được trừ, hoặc mất mọi **hồ sơ bắt buộc**: hệ thống không lưu. Chỉ cần thiếu một mục là bị chặn. Hệ thống hiện "Hạng mục đang dùng phải có đủ căn cứ pháp lý, điều kiện để chi phí được trừ và hồ sơ bắt buộc. Hãy nhập đủ ba mục này" (QT-41).
- Xóa, bước 2a. Hạng mục đã được dùng: hệ thống không xóa. Hệ thống hiện "Hạng mục đã được dùng nên không xóa được. Hãy ngừng dùng hạng mục này" (QT-02).
- Xóa, bước 2b. Nhóm cấp 1 còn hạng mục con: hệ thống không xóa. Hệ thống hiện "Nhóm VP còn 3 hạng mục con nên không xóa được. Hãy ngừng dùng nhóm này".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Quản trị viên giữ thêm vai trò Người lập phiếu ở Hoàn Long, từ Release 1. | Lập phiếu đề nghị, mở ô hạng mục chi phí; rồi tìm menu "Danh mục › Hạng mục chi phí". | Chọn được VP-MAYCHU trên phiếu (QT-63 g). Menu Danh mục không có (FIN-01 QT-31.5). Kiểm cùng FIN-05. |
| 2 | Hạng mục tài trợ VP-TAITRO cho tài khoản 811. | Chọn tính chất Chi phí khác, tài khoản gợi ý 811, lưu. | Lưu được (QT-39 a, c). |
| 3 | Hạng mục VP-KHONGHD có Được trừ là Không, đã nhập Lý do không được trừ, chưa có hồ sơ. | Bấm "Kích hoạt". | Kích hoạt được, vì hạng mục không được trừ không bắt buộc hồ sơ (QT-41 b). Dòng phiếu dùng hạng mục này có nhãn "Không được trừ khi tính thuế" (QT-41 g). |
| 4 | Hạng mục khoán thiết kế có hồ sơ bắt buộc "Chứng từ khấu trừ thuế thu nhập cá nhân", Cần có lúc là Lúc ghi sổ. | Người lập phiếu nộp phiếu chưa có hồ sơ này. | Nộp được. Kế toán bấm Đã chi khi chưa đính kèm thì bị chặn (QT-42 c). Kiểm cùng FIN-05. |

**Bảng 4.8a Dữ liệu nhập của hạng mục chi phí**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã hạng mục | Duy nhất trong toàn nhóm (QT-38) | Chữ, tối đa 30 ký tự | Có | VP-THUE |
| 2 | Tên hạng mục | | Chữ, tối đa 255 ký tự | Có | Thuê văn phòng |
| 3 | Nhóm cha | Để trống nếu là nhóm cấp 1 | Ô chọn nhóm cấp 1 | Không | VP Văn phòng |
| 4 | Cấp | Hệ thống tự tính: 1 hoặc 2 | Số nguyên, hệ thống tính | Có | 2 |
| 5 | Tính chất chi phí | Trực tiếp dịch vụ, Bán hàng, Quản lý, Chi phí khác (QT-39) | Ô chọn | Có | Quản lý |
| 6 | Yếu tố chi phí | Chỉ hiện và bắt buộc khi tính chất là Trực tiếp dịch vụ | Ô chọn | Tùy trường 5 | |
| 7 | Tài khoản chi phí gợi ý | Chọn trong **tài khoản dùng chung** (QT-04, QT-40) | Ô chọn tài khoản | Không | 6427 |
| 8 | Căn cứ pháp lý | Điều, khoản của văn bản pháp luật cho phép khoản chi. Cần có để kích hoạt. | Chữ, nhiều dòng | Không | Luật Thuế thu nhập doanh nghiệp, quy định về khoản chi được trừ |
| 9 | Điều kiện để chi phí được trừ | Cần có để kích hoạt. Trường 10 là Không thì ô này đổi tên thành "Lý do không được trừ" (QT-41 b). | Chữ, nhiều dòng | Không | Có hợp đồng thuê, hóa đơn, thanh toán không dùng tiền mặt |
| 10 | Được trừ khi tính thuế thu nhập doanh nghiệp | Có hoặc Không | Ô đánh dấu, Có hoặc Không | Có | Có |

**Bảng 4.8b Dữ liệu dòng hồ sơ của hạng mục**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tên hồ sơ | Không trùng trong một hạng mục (QT-42) | Chữ, tối đa 255 ký tự | Có | Hợp đồng thuê văn phòng |
| 2 | Hồ sơ bắt buộc | Đánh dấu nếu **chứng từ** dùng hạng mục này phải có hồ sơ đó. | Ô đánh dấu, Có hoặc Không | Có | Có |
| 3 | Thứ tự hiển thị | Số nguyên | Số nguyên | Có | 1 |
| 4 | Cần có lúc | Chỉ dùng khi trường 2 là Có. Lúc nộp phiếu: kiểm khi nộp phiếu. Lúc ghi sổ: kiểm khi bấm Đã chi hoặc ghi sổ phiếu quyết toán. Theo QT-42 c | Ô chọn: Lúc nộp phiếu, Lúc ghi sổ | Tùy trường 2 | Lúc nộp phiếu |

