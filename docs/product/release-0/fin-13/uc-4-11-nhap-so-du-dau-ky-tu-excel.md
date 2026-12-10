# FIN-13 UC 4.11 Nhập số dư đầu kỳ từ Excel

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.11 Nhập số dư đầu kỳ từ Excel

| Mục | Nội dung |
| --- | --- |
| Tên use case | Nhập số dư đầu kỳ từ Excel |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần nhập số dư đầu kỳ từ tệp Excel để chuyển số dư từ MISA sang Finny nhanh. |
| Tác nhân | Người có quyền Tạo |
| Mô tả ngắn | Người dùng tải tệp Excel theo mẫu để tạo nhiều dòng **số dư đầu kỳ** một lần. Cách này dùng khi chuyển **số dư** từ MISA sang lúc triển khai. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty (**pháp nhân**) của bản ghi đang hoạt động; công ty ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen). **Đợt số dư đầu kỳ** đã tạo. Ánh xạ **tài khoản** sang MISA đã khai ở FIN-02 FIN_Danh muc ke toan. |
| Điều kiện kích hoạt | **Đợt số dư đầu kỳ** ở trạng thái Đang nhập hoặc Đã mở lại. Người dùng có quyền Tạo trên FIN-13 FIN_But toan va so cai và bấm "Nhập từ Excel". |
| Quan hệ | Mở rộng của: Nhập số dư đầu kỳ bằng biểu mẫu (4.10). |
| Quy tắc áp dụng | QT-46, QT-54, QT-60, QT-74 |
| Kết quả | Hệ thống tạo một **lượt nhập** với số dòng Đã nhập, Lỗi, Bỏ qua. Các dòng hợp lệ thành dòng số dư đầu kỳ của đợt. |
| Kết quả khi không thành công | Tệp sai mẫu thì hệ thống không tạo lượt nhập. Dòng lỗi không thành dòng số dư; lý do ghi trong tệp lỗi. |

**Wireframe: Kết quả lượt nhập số dư đầu kỳ từ Excel**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Nhập số dư đầu kỳ từ Excel</h4>
      <small>Đợt số dư đầu kỳ năm 2027 của Mindra, Đang nhập</small>
      <span class="wf-actions"><button class="wf-b">Tải tệp mẫu</button> <b class="wf-n">1</b></span>
    </div>
    <div class="wf-row">
      <div class="wf-up">Chọn tệp Excel theo tệp mẫu</div>
      <button class="wf-b primary">Tải lên</button> <b class="wf-n">2</b>
    </div>
    <h5 class="wf-sec">Lượt nhập <span class="wf-chip on">Hoàn tất</span> <b class="wf-n">5</b></h5>
    <div class="wf-cols">
      <div class="wf-card"><small>Tổng số dòng</small><br><b>9</b></div>
      <div class="wf-card"><small>Đã nhập</small><br><b>8</b></div>
      <div class="wf-card"><small>Lỗi</small><br><b>1</b></div>
      <div class="wf-card"><small>Bỏ qua</small><br><b>0</b></div>
    </div>
    <div class="wf-kv">
      <div><span>Tổng dư Nợ của cả đợt sau khi nhập</span><b>1.380.000.000</b></div>
      <div><span>Tổng dư Có của cả đợt sau khi nhập</span><b>1.180.000.000</b></div>
    </div>
    <h5 class="wf-sec">Các dòng lỗi</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Dòng</th><th>Tài khoản MISA</th><th>Tài khoản Finny</th><th>Dư Nợ</th><th>Dư Có</th><th>Kết quả</th><th>Lý do</th></tr>
      </thead>
      <tbody>
        <tr><td>9</td><td>42I</td><td></td><td></td><td class="num">200.000.000</td><td><span class="wf-chip warn">Lỗi</span> <b class="wf-n">4</b></td><td>Không tìm thấy tài khoản MISA 42I. Hãy sửa mã trong tệp</td></tr>
      </tbody>
    </table>
    <div class="wf-foot"><button class="wf-b">Tải tệp lỗi</button> <b class="wf-n">6</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 4 của ví dụ, lượt nhập tệp 9 dòng đã Hoàn tất: 8 dòng Đã nhập, 1 dòng Lỗi; tổng dư Nợ và tổng dư Có còn lệch 200.000.000. Tệp bằng chứng của dòng 111, 112 gắn sau ở biểu mẫu (4.10).</p>
```

**Luồng chính**

1. Hệ thống hiện nút "Tải tệp mẫu". Tệp mẫu có các cột theo Bảng 4.10 và một trang hướng dẫn. Tài khoản ghi bằng số hiệu MISA ở cột "Tài khoản MISA"; cột "Tài khoản Finny" không bắt buộc. **Đối tác**, nhân viên, dự án, **nguồn tiền**, loại tiền nhập bằng mã.
2. Người dùng chọn tệp và bấm "Tải lên". Hệ thống lưu tệp gốc làm **tệp đính kèm**. Hệ thống tạo một lượt nhập ở trạng thái Đang chờ và gắn lượt nhập với đợt số dư đầu kỳ.
3. Hệ thống đọc từng dòng, chuyển lượt nhập sang Đang xử lý.
4. Với mỗi dòng, hệ thống tìm tài khoản Finny theo QT-74.3. Hệ thống gộp dòng MISA 4211, 4212 thành một dòng 4211 theo QT-74.2. Hệ thống tìm đối tác, nhân viên, dự án, nguồn tiền, loại tiền theo mã, rồi kiểm tra như 4.10. Hệ thống ghi kết quả của dòng: Đã nhập, Lỗi (kèm lý do), hoặc Bỏ qua (kèm lý do).
5. Hệ thống chuyển lượt nhập sang Hoàn tất. Màn hình hiện tổng số dòng, số dòng Đã nhập, Lỗi, Bỏ qua và bảng các dòng lỗi. Màn hình cũng hiện tổng **dư Nợ**, tổng **dư Có** của cả đợt sau khi nhập. Bảng kết quả có cột "Tài khoản Finny" ghi tài khoản Finny hệ thống đã tìm cho từng dòng.
6. Người dùng bấm "Tải tệp lỗi" để nhận lại các dòng lỗi kèm cột lý do. Người dùng sửa rồi nhập lại, hoặc bổ sung bằng biểu mẫu (4.10). Tệp bằng chứng của dòng 111, 112 và tệp bảng cân đối của hệ thống cũ gắn ở biểu mẫu (4.10), không nhập qua Excel.

**Luồng ngoại lệ**

1. 2a. Tệp không đúng mẫu (thiếu cột bắt buộc, sai định dạng tệp): hệ thống không tạo lượt nhập, hiện "Tệp không đúng mẫu. Hãy dùng tệp mẫu".
2. 2b. Tệp quá 5.000 dòng hoặc quá 5 MB: hệ thống không tạo lượt nhập, hiện "Tệp vượt giới hạn 5.000 dòng hoặc 5 MB. Hãy chia thành nhiều tệp" (mục 6).
3. 2c. Đợt đang ở trạng thái Chờ Tổng giám đốc xác nhận hoặc Đã xác nhận: hệ thống ẩn nút "Nhập từ Excel" (QT-46).
4. 3a. Lỗi hệ thống xảy ra giữa chừng: lượt nhập chuyển sang Thất bại, các dòng đã nhập trước đó giữ nguyên. Màn hình hiện "Lượt nhập bị dừng giữa chừng, đã nhập 6 dòng. Hãy tải lại cùng tệp, dòng đã nhập sẽ được bỏ qua". Khi người dùng nhập lại tệp, các dòng này bị bỏ qua theo QT-54.
5. 4a. Hệ thống không tìm thấy một mã trên dòng: dòng Lỗi, lý do nêu đúng loại mã. <br>- Tài khoản: "Không tìm thấy tài khoản MISA 42I. Hãy sửa mã trong tệp". <br>- Đối tác: "Không tìm thấy mã đối tác KH-99. Hãy sửa mã trong tệp". <br>- Nhân viên: "Không tìm thấy mã nhân viên NV099. Hãy sửa mã trong tệp". <br>- Dự án: "Không tìm thấy mã dự án DA-99. Hãy sửa mã trong tệp". <br>- Nguồn tiền: "Không tìm thấy mã nguồn tiền VCB-99. Hãy sửa mã trong tệp".
6. 4b. Tài khoản MISA ứng với nhiều tài khoản Finny chi tiết nhất: dòng Lỗi, lý do "Tài khoản MISA 112 ứng với nhiều tài khoản Finny. Hãy ghi cột Tài khoản Finny" (QT-74.3).
7. 4c. Tài khoản Finny ghi trong tệp không phải **tài khoản chi tiết nhất**: dòng Lỗi, lý do như 4.10 ngoại lệ 4e (QT-74.1).
8. 4d. Dòng có cả dư Nợ lẫn dư Có, hoặc không có số tiền, hoặc có số âm: dòng Lỗi, lý do như 4.10 ngoại lệ 4b.
9. 4e. Dòng trùng tổ hợp với dòng đã có trong đợt: dòng Bỏ qua, lý do "Đã có dòng số dư cho tài khoản và đối tượng này. Hãy sửa dòng đã có" (QT-54).
10. 4f. Tài khoản Finny của dòng có quy tắc chuyển sang MISA chưa được xác nhận (FIN-02 QT-30): dòng Lỗi, lý do "Tài khoản 221 chưa xác nhận ánh xạ MISA. Hãy xác nhận ánh xạ của tài khoản 221 trước" (QT-74.3).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

