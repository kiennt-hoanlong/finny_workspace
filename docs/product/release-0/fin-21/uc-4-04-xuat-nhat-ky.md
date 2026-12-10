# FIN-21 UC 4.4 Xuất nhật ký

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Xuất nhật ký

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xuất nhật ký |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần xuất nhật ký đang lọc ra Excel. Tệp dùng để gửi kiểm toán viên hoặc lưu hồ sơ kiểm soát nội bộ. |
| Tác nhân | Người có **quyền** Xuất dữ liệu trên FIN-21 FIN_Nhat ky va kiem toan |
| Mô tả ngắn | Người dùng xuất các **dòng nhật ký** đang lọc ra tệp Excel để gửi **kiểm toán** viên hoặc lưu hồ sơ **kiểm soát nội bộ**. |
| Điều kiện kích hoạt | Người dùng đang ở màn hình **Nhật ký truy cập** (4.2), có quyền Xem và quyền Xuất dữ liệu trên FIN-21, bấm "Xuất Excel". |
| Điều kiện trước | Như 4.2, thêm quyền Xuất dữ liệu trên FIN-21. |
| Quy tắc áp dụng | QT-10, QT-11, QT-13, QT-41 |
| Kết quả | Một tệp Excel chứa mọi dòng nhật ký khớp điều kiện lọc; nhật ký có thêm một dòng Xuất. |
| Kết quả khi không thành công | Không có dòng khớp hoặc lỗi tạo tệp: không có tệp, không ghi dòng Xuất. |

**Wireframe: Nhật ký truy cập, hộp thoại xác nhận xuất nhật ký**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Nhật ký truy cập</h4>
      <small>Quản trị › Nhật ký</small>
      <span class="wf-actions"><button class="wf-b">Xuất Excel</button> <b class="wf-n">1</b></span>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Từ ngày <i>*</i></label><span class="wf-in date">06/01/2027</span></div>
      <div class="wf-f"><label>Đến ngày <i>*</i></label><span class="wf-in date">06/01/2027</span></div>
      <div class="wf-f"><label>Pháp nhân</label><span class="wf-in sel">Hoàn Long</span></div>
      <div class="wf-f"><label>Người thao tác</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Phân hệ</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Thao tác</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Loại đối tượng</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Mã truy vết</label><span class="wf-in ph">Gõ đúng mã</span></div>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Thời điểm</th><th>Pháp nhân</th><th>Người thao tác</th><th>Thao tác</th><th>Phân hệ</th><th>Loại đối tượng</th><th>Bản ghi bị tác động</th></tr>
      </thead>
      <tbody>
        <tr><td>06/01/2027 08:30</td><td>Hoàn Long</td><td>Kế toán trưởng</td><td>Ghi sổ</td><td>FIN-13</td><td>Bút toán</td><td>BT-2027-00012</td></tr>
        <tr><td>06/01/2027 08:10</td><td>Hoàn Long</td><td>Kế toán trưởng</td><td>Thêm</td><td>FIN-13</td><td>Bút toán</td><td>BT-2027-00012</td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và 6 dòng khác của Hoàn Long trong ngày 06/01/2027</div>
    <div class="wf-pager">1-8 / 8 ‹ ›</div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Xuất nhật ký</h5>
  <p>Số dòng sẽ xuất: 8. Xuất các dòng nhật ký đang lọc ra tệp Excel? <b class="wf-n">2</b></p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Xuất</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: sau bước 2, bộ lọc ngày 06/01/2027 và pháp nhân Hoàn Long có 8 dòng khớp.</p>
```

**Luồng chính**

1. Người dùng lọc nhật ký theo Bảng 4.2, bấm "Xuất Excel".
2. Hệ thống hiện hộp thoại "Số dòng sẽ xuất: 8. Xuất các dòng nhật ký đang lọc ra tệp Excel?" với nút "Không" và nút "Xuất".
3. Người dùng bấm "Xuất". Bấm "Không" thì hộp thoại đóng, không tạo tệp.
4. Hệ thống tạo tệp Excel gồm mọi dòng khớp điều kiện lọc, không chỉ trang đang xem. Các cột theo Bảng 4.1, cùng tên cột như trên màn hình, có cả số thứ tự; trừ mã kiểm tra dòng. **Giá trị trước** và **giá trị sau** ghi dạng "tên trường: giá trị", mỗi trường một dòng trong ô.
5. Trình duyệt tải tệp về. Đầu tệp ghi điều kiện lọc, người xuất, thời điểm xuất, số dòng, số thứ tự nhỏ nhất và lớn nhất. Nhờ vậy người nhận tệp kiểm được tệp có đủ dòng không. Hệ thống ghi một dòng nhật ký Xuất, giá trị sau có điều kiện lọc và số dòng đã xuất (QT-41).

**Luồng ngoại lệ**

- 1a. Người dùng không có quyền Xuất dữ liệu trên FIN-21, ví dụ Tổng giám đốc Hoàn Long: nút "Xuất Excel" không hiện.
- 2a. Không có dòng nào khớp điều kiện lọc: hiện "Không có dòng nhật ký nào để xuất. Hãy đổi điều kiện lọc", không tạo tệp, không ghi dòng Xuất.
- 4a. Dòng có cột **Phân hệ** là phân hệ mà người xuất không có quyền Xem: dòng vẫn có trong tệp. Hai cột giá trị trước và giá trị sau để trống (QT-11, QT-13).
- 4b. Lỗi khi tạo tệp: hiện "Xuất nhật ký không thành công. Hãy thử lại".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

