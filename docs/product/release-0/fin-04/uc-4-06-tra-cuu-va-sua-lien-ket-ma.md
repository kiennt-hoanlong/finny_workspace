# FIN-04 UC 4.6 Tra cứu và sửa liên kết mã

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Tra cứu và sửa liên kết mã

| Mục | Nội dung |
| --- | --- |
| Tên use case | Tra cứu và sửa liên kết mã |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần tra một bản ghi Finny ứng với mã nào ở hệ thống ngoài, để đối chiếu dữ liệu hai bên. Quản trị viên cần thêm, sửa, xóa liên kết mã thủ công khi liên kết thiếu hoặc sai. |
| Tác nhân | Người có quyền Xem (tra cứu); Người có quyền Tạo (thêm); Người có quyền Sửa (sửa); Người có quyền Xóa (xóa) |
| Mô tả ngắn | **Người dùng** tra một **bản ghi** Finny đang ứng với mã nào ở **hệ thống ngoài**, và ngược lại. Liên kết thiếu hoặc sai thì người dùng sửa thủ công. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-04 FIN_Ket noi he thong, mở phần "Liên kết mã" ở trang chi tiết **kết nối**. |
| Điều kiện trước | Người dùng có quyền Xem trên FIN-04. Thêm, sửa, xóa cần thêm quyền Tạo, Sửa, Xóa tương ứng và công ty của kết nối đang hoạt động (QT-42). |
| Quy tắc áp dụng | QT-16, QT-17, QT-18, QT-26, QT-30, QT-32, QT-33f, QT-35, QT-37, QT-42 |
| Kết quả | Danh sách **liên kết mã** khớp điều kiện tìm; liên kết được thêm, sửa hoặc xóa nếu người dùng thao tác. |
| Kết quả khi không thành công | Liên kết không được lưu hoặc không bị xóa; hệ thống hiện lỗi theo luồng ngoại lệ. Không có quyền Xem: menu không có mục Kết nối. Mở thẳng địa chỉ trang thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên", không hiện dữ liệu, ghi một dòng nhật ký truy cập loại Bị từ chối (FIN-01 mục 6 dòng 11). |

**Wireframe: Liên kết mã và hộp thoại thêm liên kết**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>TASKY-MDR · Tasky dự án Mindra <span class="wf-chip on">Đang dùng</span></h4>
      <small>Quản trị › Kết nối</small>
    </div>
    <div class="wf-tabs"><span>Thông tin kết nối</span><span>Lịch sử đồng bộ</span><span class="on">Liên kết mã</span></div>
    <div class="wf-row">
      <span class="wf-in search ph">Tìm theo mã, tên bản ghi Finny, mã bên hệ thống ngoài</span> <b class="wf-n">3</b>
      <span class="wf-in sel">Loại bản ghi: Tất cả</span>
      <button class="wf-b primary">Thêm liên kết</button>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Loại bản ghi</th><th>Bản ghi Finny</th><th>Mã bên hệ thống ngoài</th><th>Ngày tạo</th><th>Người tạo</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>Dự án</td><td>DA-012 Triển khai kho dữ liệu <b class="wf-n">4</b></td><td>TSK-4471</td><td>05/01/2027</td><td>Hệ thống</td><td><button class="wf-b">Sửa</button> <button class="wf-b danger">Xóa</button></td></tr>
      </tbody>
    </table>
    <div class="wf-pager">1–12 / 12 ‹ ›</div> <b class="wf-n">1</b>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm liên kết</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Kết nối <i>*</i></label><span class="wf-in ro">TASKY-MDR</span></div>
    <div class="wf-f"><label>Loại bản ghi <i>*</i></label><span class="wf-in sel">Dự án</span></div>
    <div class="wf-f full"><label>Bản ghi Finny <i>*</i></label><span class="wf-in sel err">DA-012 Triển khai kho dữ liệu</span><small class="wf-err">Bản ghi này đã có liên kết mã ở kết nối TASKY-MDR. Hãy sửa liên kết đang có</small> <b class="wf-n">2a</b></div>
    <div class="wf-f full"><label>Mã bên hệ thống ngoài <i>*</i></label><span class="wf-in">TSK-4471</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button></div>
</div>
<div class="wf-dlg">
  <h5>Sửa liên kết</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Loại bản ghi</label><span class="wf-in ro">Dự án</span></div>
    <div class="wf-f full"><label>Bản ghi Finny</label><span class="wf-in ro">DA-012 Triển khai kho dữ liệu</span><small>Ghép nhầm bản ghi thì xóa liên kết này rồi thêm liên kết mới</small></div>
    <div class="wf-f full"><label>Mã bên hệ thống ngoài <i>*</i></label><span class="wf-in">TSK-4471</span> <b class="wf-n">3</b></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button></div>
</div>
<p class="wf-cap">Trạng thái: Quản trị viên, có đủ quyền Tạo, Sửa, Xóa trên FIN-04, mở kết nối TASKY-MDR sau lượt chạy lại ngày 06/01/2027; kết nối có 12 liên kết mã, đều là dự án; bảng vẽ 1 trong 12 liên kết; bấm Thêm liên kết cho dự án DA-012 đã có liên kết rồi bấm Lưu thì bị chặn. Hộp Sửa liên kết chỉ cho sửa mã bên hệ thống ngoài; ô bản ghi Finny khóa (Bảng 4.6 trường 3). Nút Xóa tô đỏ.</p>
```

**Luồng chính (tra cứu)**

1. Hệ thống hiện bảng liên kết mã của kết nối, 50 dòng mỗi trang.
2. Mỗi dòng hiện: **loại bản ghi**, bản ghi Finny (mã và tên), **mã bên hệ thống ngoài**, ngày tạo, người tạo. Loại bản ghi ví dụ là **Dự án**, Người dùng, Phòng ban, **Đối tác**. Cột người tạo ghi như sau: <br>- Liên kết do **đồng bộ** hoặc do gửi **thông báo** tạo ra: ghi Hệ thống. <br>- Liên kết do kế toán chọn ở dòng **Chờ chọn**: ghi tên kế toán đó (QT-33f). <br>- Liên kết do người dùng tự liên kết **tài khoản Lark**: ghi tên người đó (4.9). <br>- Liên kết thêm bằng tay: ghi tên người thêm.
3. Người dùng nhập từ khóa. Hệ thống tìm trong mã và tên bản ghi Finny, mã bên hệ thống ngoài. Người dùng lọc thêm theo loại bản ghi.
4. Người dùng bấm vào bản ghi Finny. Hệ thống mở bản ghi đó nếu người dùng có quyền xem ở **phân hệ** tương ứng. Bản ghi thuộc công ty khác công ty đang làm việc thì Finny chọn công ty để mở như QT-23 d. Ví dụ: bấm DA-012 của Mindra khi đang làm việc ở Hoàn Long thì hiện "Đã chuyển sang Mindra để mở nội dung này".

**Luồng ngoại lệ** (luồng tra cứu)

- 3a. Không có liên kết nào khớp: hiện "Không tìm thấy liên kết mã phù hợp".
- 4a. Người dùng không có quyền xem bản ghi Finny ở công ty nào: hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" và ghi một dòng nhật ký truy cập loại Bị từ chối (FIN-01 mục 6 dòng 11).

**Luồng thêm, sửa, xóa**

1. Người có quyền Tạo bấm "Thêm liên kết", nhập theo Bảng 4.6, bấm "Lưu".
2. Hệ thống kiểm tra bản ghi Finny có thật và chưa trùng liên kết (QT-16, QT-17), lưu, ghi nhật ký, hiện "Đã lưu liên kết mã".
3. Người có quyền Sửa bấm "Sửa" ở một dòng. Hộp "Sửa liên kết" chỉ cho đổi mã bên hệ thống ngoài; ô bản ghi Finny khóa, kèm ghi chú "Ghép nhầm bản ghi thì xóa liên kết này rồi thêm liên kết mới". Người dùng bấm "Lưu". Hệ thống kiểm tra như bước 2, lưu, hiện "Đã lưu liên kết mã".
4. Người có quyền Xóa bấm nút đỏ "Xóa" ở một dòng. Hệ thống hỏi "Xóa liên kết DA-012 ↔ TSK-4471? Lần đồng bộ sau, Finny coi bản ghi này chưa có liên kết" với nút "Không" và nút đỏ "Xóa". Với liên kết loại Đối tác, câu hỏi thêm "Dòng sẽ chờ kế toán chọn lại ở Danh bạ đối tác". Người dùng bấm "Xóa" thì hệ thống xóa liên kết, ghi nhật ký, hiện "Đã xóa liên kết mã". Lần đồng bộ sau, bản ghi này được coi như chưa có liên kết mã (QT-18). Với đối tác, hệ thống không tự tạo đối tác mới. Dòng của đối tác đó dừng ở Chờ chọn trong lượt nhập của lượt đồng bộ, để kế toán chọn lại đối tác đã có (QT-33d, FIN-03 4.6).

**Luồng ngoại lệ** (luồng thêm, sửa, xóa; các mục 2a đến 2d áp dụng cả cho bước 3)

- 1a. Kết nối là kết nối Lark: danh sách loại bản ghi không có Người dùng, vì liên kết người dùng chỉ tạo theo QT-37. Dòng loại Người dùng cũng không có nút "Sửa". Yêu cầu thêm hoặc sửa liên kết loại Người dùng gửi thẳng, không qua màn hình, thì hiện "Liên kết tài khoản Lark chỉ do chính người dùng tạo. Hãy nhờ người đó tự liên kết", không lưu.
- 1b. Kết nối riêng của công ty Ngừng hoạt động: không có nút "Thêm liên kết", "Sửa", "Xóa"; gọi thẳng chức năng thì không lưu (QT-42).
- 1c. Loại bản ghi Đối tác: ô Loại bản ghi của hộp "Thêm liên kết" không có Đối tác. Dòng loại Đối tác không có nút "Sửa", chỉ có "Xóa". Nút "Thêm liên kết" của thẻ vẫn dùng được cho các loại khác. Liên kết đối tác chỉ sinh khi kế toán xử lý dòng Chờ chọn (FIN-03 4.6, FIN-03 QT-20 d). Xóa liên kết đối tác có ghi nhật ký.
- 2a. Bản ghi Finny đã có liên kết trong kết nối này: hiện "Bản ghi này đã có liên kết mã ở kết nối TASKY-MDR. Hãy sửa liên kết đang có", không lưu (QT-16).
- 2b. Mã bên hệ thống ngoài đã liên kết với bản ghi khác cùng loại: hiện "Mã TSK-4471 đã liên kết với DA-012 Triển khai kho dữ liệu. Hãy kiểm tra lại mã", không lưu (QT-16).
- 2c. Bản ghi Finny không còn tồn tại: hiện "Bản ghi Finny không tồn tại. Hãy chọn lại bản ghi", không lưu (QT-17).
- 2d. Liên kết loại Phòng ban ở kết nối Lark: mỗi phòng ban Finny chỉ ghép một phòng ban Lark, và ngược lại (QT-16, QT-32). Một phòng ban Lark đã có liên kết thì không ghép được với phòng ban Finny thứ hai, kể cả phòng ban của công ty khác. Hệ thống chặn với câu như 2b, ví dụ "Mã od-kt01 đã liên kết với PB-KT Kế toán. Hãy kiểm tra lại mã". Ở Release 0 liên kết phòng ban chưa được chức năng nào dùng tới.
- 4a. Xóa một liên kết loại Người dùng ở kết nối Lark: sau khi xóa, hệ thống báo cho tài khoản Lark cũ bằng tin gửi thẳng tới tài khoản đó (QT-37 d). Người dùng đã nghỉ việc hoặc bị khóa thì không gửi tin này (QT-37 e). Hệ thống cũng gửi **thông báo kiểm soát** cho Tổng giám đốc, trừ khi chính Tổng giám đốc đó là người bị xóa liên kết (QT-35 b).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Mã TSK-4471 đã liên kết với DA-012 ở TASKY-MDR | Quản trị viên lưu cùng mã TSK-4471 ở một kết nối khác | Hệ thống cho lưu, vì quy tắc không trùng chỉ tính trong từng kết nối (QT-16) |
| 2 | Kế toán trưởng chỉ có quyền Xem trên FIN-04 | Mở phần "Liên kết mã" của TASKY-MDR | Không có nút "Thêm liên kết", "Sửa", "Xóa". Kiểm cùng FIN-01 FIN_Quan tri va phan quyen |

**Bảng 4.6 Dữ liệu liên kết mã**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Kết nối | Cố định theo kết nối đang xem | Cố định | Có | TASKY-MDR |
| 2 | Loại bản ghi | Loại bản ghi Finny được ghép. Không chọn được Đối tác (FIN-03 QT-20 d). Ở kết nối Lark không chọn được Người dùng (QT-37). | Chọn từ danh sách | Có | Dự án |
| 3 | Bản ghi Finny | Chọn từ danh sách bản ghi của loại đã chọn. Không sửa được sau khi lưu. | Chọn từ danh sách bản ghi | Có | DA-012 Triển khai kho dữ liệu |
| 4 | Mã bên hệ thống ngoài | Mã của bản ghi đó ở hệ thống ngoài | Chữ, tối đa 200 ký tự | Có | TSK-4471 |

