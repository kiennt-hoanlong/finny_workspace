# FIN-02 UC 4.15 Khai báo dự án

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.15 Khai báo dự án

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo dự án |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo dự án của từng công ty. Mục đích: gắn chi phí, doanh thu theo dự án trên bút toán. |
| Tác nhân | Người có **quyền** Tạo: thêm.<br>Người có quyền Sửa: sửa.<br>Người có quyền Xóa: đóng **dự án**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng khai báo **danh mục** **dự án** của từng công ty. Dự án dùng để gắn chi phí và doanh thu theo dự án trên **dòng bút toán**. Công trình cũng khai báo như dự án. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Dự án". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-02, QT-40, QT-57, QT-58, QT-62 |
| Kết quả | Dự án ở trạng thái Đang thực hiện, chọn được trên **chứng từ** của công ty đó. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Biểu mẫu Thêm dự án**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Thêm dự án</h4>
      <small>Danh mục › Dự án</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Pháp nhân <i>*</i></label><span class="wf-in ro">Mindra</span></div>
      <div class="wf-f"><label>Mã dự án <i>*</i></label><span class="wf-in">DA-2027-01</span> <b class="wf-n">2</b></div>
      <div class="wf-f full"><label>Tên dự án <i>*</i></label><span class="wf-in">Xây dựng cổng thông tin khách hàng An Phát</span></div>
      <div class="wf-f"><label>Khách hàng</label><span class="wf-in sel">Công ty CP An Phát</span> <b class="wf-n">3d</b></div>
      <div class="wf-f"><label>Người quản lý dự án</label><span class="wf-in sel">Trưởng bộ phận phát triển</span></div>
      <div class="wf-f"><label>Ngày bắt đầu</label><span class="wf-in date">04/01/2027</span></div>
      <div class="wf-f"><label>Ngày kết thúc</label><span class="wf-in date">30/06/2027</span></div>
      <div class="wf-f"><label>Trạng thái <i>*</i></label><span class="wf-in ro">Đang thực hiện</span> <b class="wf-n">4</b></div>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 2, biểu mẫu điền theo ví dụ ở Bảng 4.15, trước khi bấm Lưu; để trống Khách hàng thì là dự án nội bộ.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách dự án của công ty đang chọn: mã, tên, khách hàng, người quản lý, ngày bắt đầu, ngày kết thúc, trạng thái, nguồn tạo.
2. Người có quyền Tạo bấm "Thêm dự án", nhập các trường theo Bảng 4.15, rồi bấm "Lưu". Ô khách hàng chỉ hiện **đối tác** Đang dùng có đánh dấu là khách hàng (FIN-03 FIN_Danh ba doi tac).
3. Hệ thống kiểm tra (các bước 3a đến 3d). Hệ thống lưu dự án với trạng thái Đang thực hiện, nguồn tạo Nhập tay, rồi ghi nhật ký.
4. Khi dự án kết thúc, người có quyền Xóa bấm "Đóng dự án". Hệ thống hỏi xác nhận, chuyển sang Đã đóng và ghi nhật ký. Dự án Đã đóng không chọn được trên chứng từ mới. Chứng từ cũ giữ nguyên. Muốn ghi thêm chi phí, người có quyền Xóa bấm "Dùng lại" để đưa dự án về Đang thực hiện, có ghi nhật ký (như dùng lại ở QT-63 a).
5. Người có quyền Xóa bấm "Xóa" trên dự án chưa được dùng. Hệ thống xóa và ghi nhật ký.

Quy tắc hiển thị: dự án có nguồn tạo **Đồng bộ** Tasky do FIN-04 FIN_Ket noi he thong tạo và cập nhật. Với dự án này, màn hình hiện thêm mã dự án bên Tasky và thời điểm đồng bộ, chỉ xem.

**Luồng sửa**

1. Người có quyền Sửa bấm "Sửa" trên một dự án. Mã dự án khóa khi dự án đã có bút toán.
2. Người dùng sửa tên, khách hàng, ngày bắt đầu, ngày kết thúc, người quản lý, rồi bấm "Lưu". Ô trạng thái chỉ xem.
3. Hệ thống kiểm tra như bước 3 của luồng chính, lưu và ghi nhật ký giá trị trước, sau.

**Luồng ngoại lệ**

- 3a. Mã đã có ở công ty này: hệ thống không lưu, hiện "Mã dự án đã tồn tại ở pháp nhân này. Hãy nhập mã khác" (QT-57). Hai công ty được dùng cùng một mã dự án.
- 3b. Ngày kết thúc trước ngày bắt đầu: hệ thống không lưu, hiện "Ngày kết thúc phải sau ngày bắt đầu".
- 3c. Thiếu mã hoặc tên: hệ thống không lưu, hiện câu báo nêu đúng trường còn thiếu, ví dụ khi thiếu mã thì hiện "Chưa nhập Mã dự án. Hãy nhập Mã dự án".
- 3d. Dự án không có khách hàng là dự án nội bộ: hệ thống vẫn lưu. Dự án nội bộ không dùng được với **hạng mục chi phí** Trực tiếp dịch vụ (QT-40).
- 5a. Dự án đã được dùng: hệ thống không xóa, hiện "Dự án đã được dùng nên không xóa được. Hãy chuyển dự án sang Đã đóng" (QT-58).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Mindra có dự án DA-2027-01. | Lập bút toán ở Hoàn Long. | Không chọn được dự án này trên dòng bút toán (QT-57). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 2 | Dự án DA-2027-01 đã đóng ngày 30/06/2027. Tháng 08/2027 có hóa đơn chi phí về muộn. | Người có quyền Xóa bấm "Dùng lại", rồi lập bút toán ghi 154 cho dự án. | Dự án về Đang thực hiện, chọn được trên bút toán. Nhật ký có dòng dùng lại. |
| 3 | Người quản lý dự án DA-2027-01 nghỉ việc ngày 30/06/2027. | Kế toán trưởng sửa tên dự án, bấm Lưu. | Lưu được. Ô người quản lý vẫn hiện tên người cũ kèm nhãn "Đã nghỉ". |

**Bảng 4.15 Dữ liệu nhập của dự án**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Mindra |
| 2 | Mã dự án | Duy nhất trong công ty (QT-57) | Chữ, tối đa 30 ký tự | Có | DA-2027-01 |
| 3 | Tên dự án | | Chữ, tối đa 255 ký tự | Có | Xây dựng cổng thông tin khách hàng An Phát |
| 4 | Khách hàng | Chọn từ danh bạ đối tác. Để trống là dự án nội bộ | Ô chọn đối tác | Không | Công ty CP An Phát |
| 5 | Người quản lý dự án | Ô chỉ cho chọn người dùng đang hoạt động tại công ty. Người đã chọn mà bị khóa hoặc nghỉ việc vẫn hiện tên kèm nhãn "Đã nghỉ". Các ô khác vẫn lưu được | Ô chọn người dùng | Không | Trưởng bộ phận phát triển |
| 6 | Ngày bắt đầu | | Ngày, dd/mm/yyyy | Không | 04/01/2027 |
| 7 | Ngày kết thúc | | Ngày, dd/mm/yyyy | Không | 30/06/2027 |
| 8 | Trạng thái | Đang thực hiện, Đã đóng. Khi thêm, trạng thái luôn là Đang thực hiện. Trạng thái chỉ đổi bằng nút Đóng dự án và Dùng lại của người có quyền Xóa (bước 4, QT-58). Trong biểu mẫu Sửa ô này chỉ xem | Chữ, chỉ xem | Có | Đang thực hiện |

