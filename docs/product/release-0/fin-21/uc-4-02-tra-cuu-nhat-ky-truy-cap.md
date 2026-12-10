# FIN-21 UC 4.2 Tra cứu nhật ký truy cập

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Tra cứu nhật ký truy cập

| Mục | Nội dung |
| --- | --- |
| Tên use case | Tra cứu nhật ký truy cập |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần lọc nhật ký, xem giá trị trước và giá trị sau. Nhờ vậy tìm nhanh thao tác cần kiểm tra. |
| Tác nhân | Người có **quyền** Xem trên FIN-21 FIN_Nhat ky va kiem toan |
| Mô tả ngắn | Người dùng xem danh sách **dòng nhật ký**, lọc theo thời gian, người **thao tác**, đối tượng. Người dùng mở một dòng để xem **giá trị trước** và **giá trị sau**. |
| Điều kiện kích hoạt | Người dùng đã đăng nhập, có quyền Xem trên FIN-21, chọn menu "Quản trị", mục "Nhật ký". |
| Điều kiện trước | Người dùng đã đăng nhập, đang làm việc ở một công ty, có quyền Xem trên FIN-21 tại công ty đó. Công ty ngừng hoạt động thì vẫn xem được, vì màn hình này chỉ để xem (FIN-01 QT-16.2 d). |
| Quan hệ | Mở rộng: Xem **lịch sử thay đổi** của một **bản ghi** (4.3), Xuất nhật ký (4.4). |
| Quy tắc áp dụng | QT-05 đến QT-11 |
| Kết quả | Danh sách dòng nhật ký khớp điều kiện lọc; chi tiết trước, sau của dòng được chọn. |
| Kết quả khi không thành công | Không có quyền: không mở được màn hình. Điều kiện lọc sai: danh sách giữ nguyên, hiện thông báo lỗi. |

**Wireframe: Nhật ký truy cập**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Nhật ký truy cập</h4>
      <small>Quản trị › Nhật ký</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Từ ngày <i>*</i></label><span class="wf-in date">07/01/2027</span> <b class="wf-n">3</b></div>
      <div class="wf-f"><label>Đến ngày <i>*</i></label><span class="wf-in date">07/01/2027</span></div>
      <div class="wf-f"><label>Pháp nhân</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Người thao tác</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Phân hệ</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Thao tác</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Loại đối tượng</label><span class="wf-in sel ph">Tất cả</span></div>
      <div class="wf-f"><label>Mã truy vết</label><span class="wf-in ph">Gõ đúng mã</span></div>
      <div class="wf-f"><label>Bản ghi bị tác động</label><span class="wf-in ph">Gõ một phần mã hoặc số, ví dụ BT-2027-00012</span></div>
      <div class="wf-f"><label>Số thứ tự</label><span class="wf-in ph">Gõ đúng số</span></div>
      <div class="wf-f"><label>Nguồn</label><span class="wf-in sel ph">Tất cả</span></div>
      <button class="wf-b">Xóa lọc</button> <b class="wf-n">4</b>
    </div>
    <div class="wf-more">Muốn xem mọi thay đổi của một chứng từ hay đối tác, có thể mở bản ghi đó, phần Lịch sử thay đổi</div>
    <table class="wf-t">
      <thead>
        <tr><th>Thời điểm <b class="wf-n">2</b></th><th>Pháp nhân</th><th>Người thao tác</th><th>Thao tác</th><th>Phân hệ</th><th>Loại đối tượng</th><th>Bản ghi bị tác động</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>07/01/2027 09:15 <b class="wf-n">5</b></td><td>Hoàn Long</td><td>Quản trị viên</td><td>Thêm</td><td>FIN-01</td><td>Gán vai trò</td><td>Xem báo cáo cho trưởng bộ phận kinh doanh</td></tr>
        <tr><td>07/01/2027 08:30</td><td>Hoàn Long</td><td>Kế toán trưởng</td><td>Thêm</td><td>FIN-13</td><td>Bút toán</td><td>BT-2027-00014</td></tr>
        <tr><td>07/01/2027 08:20</td><td>Hoàn Long</td><td>Trưởng bộ phận kinh doanh</td><td><span class="wf-chip warn">Bị từ chối</span></td><td>FIN-13</td><td>Màn hình</td><td>Sổ kế toán</td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và 2 dòng khác của ngày 07/01/2027</div>
    <div class="wf-pager">1-5 / 5 ‹ ›</div>
    <div class="wf-card">
      <h5>Chi tiết dòng nhật ký</h5>
      <div class="wf-kv">
        <div><span>Thời điểm</span><b>07/01/2027 09:15</b></div>
        <div><span>Pháp nhân</span><b>Hoàn Long</b></div>
        <div><span>Người thao tác</span><b>Quản trị viên</b></div>
        <div><span>Thao tác</span><b>Thêm</b></div>
        <div><span>Phân hệ</span><b>FIN-01</b></div>
        <div><span>Loại đối tượng</span><b>Gán vai trò</b></div>
        <div><span>Bản ghi bị tác động</span><b>Xem báo cáo cho trưởng bộ phận kinh doanh</b></div>
      </div>
      <div class="wf-more">… và 3 trường khác (Bảng 4.1)</div>
      <div class="wf-msg info">Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp</div> <b class="wf-n">5a</b>
      <div class="wf-foot"><button class="wf-b">Xem lịch sử bản ghi</button><button class="wf-b off">Mở bản ghi</button> <b class="wf-n">6</b></div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 5a, Kế toán trưởng có quyền Xem trên FIN-21 nhưng không có ô Xem ở hàng FIN-01, lọc ngày 07/01/2027 rồi mở dòng quản trị viên gán vai trò Xem báo cáo cho trưởng bộ phận kinh doanh ở Hoàn Long; giá trị trước, giá trị sau bị che.</p>
```

**Luồng chính**

1. Hệ thống hiện các dòng nhật ký của 7 ngày gần nhất, tính cả hôm nay. Ô Từ ngày điền sẵn hôm nay trừ 6 ngày, ô Đến ngày điền sẵn hôm nay. Dòng mới nhất ở trên, 50 dòng mỗi trang.
2. Mỗi dòng hiện: thời điểm, pháp nhân, người thao tác, thao tác, **phân hệ**, **loại đối tượng**, bản ghi bị tác động. Cột Thao tác hiện dạng nhãn. Các thao tác Xóa, Bỏ ghi sổ, Hủy, Mở lại, Bị từ chối, Khóa tạm, Khóa khẩn dùng nhãn màu cảnh báo, để nhìn ra ngay.
3. Người dùng chọn điều kiện lọc theo Bảng 4.2. Dưới bộ lọc có dòng chữ xám: "Muốn xem mọi thay đổi của một chứng từ hay đối tác, có thể mở bản ghi đó, phần Lịch sử thay đổi".
4. Danh sách tự cập nhật ngay khi người dùng đổi một ô lọc, không cần bấm nút. Nút "Xóa lọc" đưa bộ lọc về 7 ngày gần nhất như bước 1.
5. Người dùng bấm vào một dòng. Hệ thống mở chi tiết gồm toàn bộ thông tin ở Bảng 4.1 và bảng so sánh. Bảng so sánh có mỗi trường dữ liệu một dòng, gồm tên trường bằng tiếng Việt, giá trị trước, giá trị sau. Trường có thay đổi được tô nổi. Số CCCD, mã số thuế cá nhân, số sổ BHXH và số tài khoản nhận lương hiện dạng che. Màn hình này không có nút "Hiện" (FIN-01 QT-21a).
6. Từ chi tiết, người dùng bấm "Xem lịch sử bản ghi" để xem mọi dòng nhật ký của cùng bản ghi (4.3). Người dùng cũng có thể bấm "Mở bản ghi" để tới trang chi tiết của bản ghi.

**Luồng ngoại lệ**

- 1a. Người dùng không có quyền Xem trên FIN-21, ví dụ quản trị viên: mục "Nhật ký" không hiện trên menu. Mở bằng đường dẫn trực tiếp thì hiện "Bạn không có quyền xem nhật ký" và ghi một dòng Bị từ chối. Quản trị viên xem lịch sử của người dùng, **vai trò**, kết nối ở màn hình FIN-01 FIN_Quan tri va phan quyen, FIN-04 FIN_Ket noi he thong (QT-12). Với người giữ vai trò Quản trị, menu "Quản trị" hiện chữ xám ở chỗ của mục này: "Nhật ký truy cập do Kế toán trưởng, Tổng giám đốc xem. Lịch sử của người dùng, vai trò xem ngay trên trang của bản ghi" (FIN-01 mục 6, dòng 11).
- 2a. Dòng của công ty mà người dùng không có quyền Xem trên FIN-21: không hiện trong danh sách (QT-10 c).
- 3a. Từ ngày sau đến ngày: hiện "Từ ngày đang sau đến ngày. Hãy chọn lại khoảng ngày", không lọc.
- 4a. Không dòng nào khớp: hiện "Không có dòng nhật ký nào khớp điều kiện lọc".
- 5a. Người dùng không có quyền Xem trên phân hệ ghi ở cột Phân hệ của dòng: phần giá trị trước, giá trị sau bị ẩn. Thay vào đó màn hình hiện "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp". Các thông tin còn lại vẫn hiện (QT-11).
- 5b. Dòng Thêm: cột giá trị trước để trống. Dòng Xóa: cột giá trị sau để trống. Dòng Đăng nhập: không có bảng so sánh (QT-05).
- 6a. Người dùng không có quyền Xem bản ghi: nút "Mở bản ghi" hiện mờ, không bấm được.
- 6b. Bản ghi đã bị xóa: nút "Mở bản ghi" không hiện; nút "Xem lịch sử bản ghi" vẫn bấm được (QT-09).

Màn hình này chỉ để xem. Không có nút sửa, xóa dòng nhật ký với bất kỳ vai trò nào (QT-06).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Ngày 07/01/2027 quản trị viên gán vai trò Xem báo cáo cho trưởng bộ phận kinh doanh ở Hoàn Long. Cột Phân hệ của dòng là FIN-01. | Tổng giám đốc Hoàn Long (có ô Xem ở hàng FIN-01) mở dòng đó. | Thấy đủ giá trị trước và giá trị sau, không bị che như ở 5a (QT-11). |
| 2 | Tổng giám đốc Hoàn Long có quyền Xem trên FIN-21 ở Hoàn Long, chỉ giữ vai trò Xem báo cáo ở Mindra. | Đang làm việc ở Hoàn Long, mở ô lọc Pháp nhân. | Danh sách chỉ có Hoàn Long và Dùng chung, không có Mindra. Danh sách dòng không có dòng nào của Mindra (QT-10 c). |
| 3 | Quản trị viên cấp lại mật khẩu cho Kế toán trưởng, người giữ vai trò ở cả hai công ty. | Giám đốc Mindra lọc Pháp nhân Mindra. | Thấy dòng cấp lại mật khẩu: cột Pháp nhân là Dùng chung, Pháp nhân liên quan có Hoàn Long, Mindra (QT-10 d). |

**Bảng 4.2 Điều kiện lọc nhật ký**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Từ ngày, đến ngày | Khoảng thời gian xảy ra thao tác. | Ngày dd/mm/yyyy | Có | 06/01/2027 đến 06/01/2027 |
| 2 | Pháp nhân | Một công ty người dùng có quyền Xem trên FIN-21, hoặc "Dùng chung". Lọc một công ty thì ra cả dòng có công ty đó trong Pháp nhân liên quan (QT-10 d). | Chọn từ danh sách | Không | Hoàn Long |
| 3 | Người thao tác | Một người dùng, hoặc "Hệ thống". Danh sách gồm cả tài khoản đã khóa, có nhãn "Đã khóa". | Chọn từ danh sách người dùng. | Không | Kế toán trưởng |
| 4 | Phân hệ | Phân hệ của bản ghi bị tác động. Danh sách có riêng FIN-01-HR. | Chọn từ danh sách phân hệ. | Không | FIN-13 FIN_But toan va so cai |
| 5 | Thao tác | Một giá trị trong Bảng 4.1b. | Chọn từ Bảng 4.1b | Không | **Ghi sổ** |
| 6 | Loại đối tượng | Loại dữ liệu bị tác động. | Chọn từ danh sách | Không | **Bút toán** |
| 7 | **Mã truy vết** | Gõ đúng mã để xem mọi dòng của cùng một lần thao tác. | Chữ và số, tối đa 64 ký tự. | Không | 7f3a9c21 |
| 8 | Bản ghi bị tác động | Gõ một phần mã hoặc số của bản ghi, không phân biệt chữ hoa, chữ thường. Bản ghi đã xóa vẫn tìm được. | Chữ, tối đa 100 ký tự. | Không | BT-2027-00012; DT00125 |
| 9 | Số thứ tự | Gõ đúng số để mở dòng đó, ví dụ số ghi trên sự cố lệch chuỗi nhật ký. Ô này có số thì hệ thống bỏ qua các ô lọc khác. Chỉ để tra, không thêm cột vào danh sách. | Số nguyên dương | Không | 10245 |
| 10 | Nguồn | Một giá trị ở Bảng 4.1 dòng 13. | Chọn từ danh sách | Không | Cài đặt |

