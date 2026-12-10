# FIN-13 UC 4.1 Xem danh sách và chi tiết bút toán

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.1 Xem danh sách và chi tiết bút toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem danh sách và chi tiết bút toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần xem danh sách, chi tiết bút toán và bảng kê bút toán đã hủy. Mục đích là tra cứu bút toán liên quan và lịch sử sửa. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | Người dùng xem, lọc, tìm **bút toán** của một **pháp nhân**. Người dùng mở một bút toán để xem các dòng, **tệp đính kèm**, bút toán liên quan và lịch sử **bỏ ghi sổ**. |
| Điều kiện trước | Người dùng đã đăng nhập và có quyền Xem trên FIN-13 FIN_But toan va so cai tại pháp nhân. Pháp nhân ngừng hoạt động vẫn xem được (FIN-01 FIN_Quan tri va phan quyen). |
| Điều kiện kích hoạt | Người dùng đã đăng nhập, có quyền Xem trên FIN-13 ở công ty đang làm việc, chọn menu "Kế toán", mục "Bút toán". |
| Quy tắc áp dụng | QT-06, QT-07, QT-08, QT-23, QT-28, QT-29, QT-59, QT-62 |
| Kết quả | Danh sách bút toán khớp điều kiện lọc; trang chi tiết bút toán; **bảng kê bút toán đã hủy**. |
| Kết quả khi không thành công | Không hiện số liệu, hiện câu báo ở ngoại lệ 1a. |

**Wireframe: Danh sách bút toán**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><span class="on">Bút toán</span><span>Sổ cái</span><span>Số dư</span><span>Số dư đầu kỳ</span><span>Đối soát số dư</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Bút toán</h4>
        <small>Pháp nhân Mindra, kỳ 01/2027</small>
        <span class="wf-actions"><button class="wf-b primary">Thêm bút toán</button></span>
      </div>
      <div class="wf-tabs"><span class="on">Bút toán</span><span>Bút toán đã hủy <b class="wf-n">5</b></span></div>
      <div class="wf-row">
        <span class="wf-in search ph">Tìm theo số bút toán, số chứng từ, diễn giải</span>
        <span class="wf-in sel">Kỳ: 01/2027</span>
        <span class="wf-in sel">Trạng thái: Tất cả</span>
        <span class="wf-in sel">Loại bút toán: Tất cả</span> <b class="wf-n">3</b>
      </div>
      <div class="wf-row">
        <span class="wf-in date ph">Khoảng ngày</span>
        <span class="wf-in sel">Nguồn: Tất cả</span>
        <span class="wf-in sel">Loại chứng từ: Tất cả</span>
        <span class="wf-in sel">Tài khoản: Tất cả</span>
        <span class="wf-in sel">Đối tượng: Tất cả</span>
        <span class="wf-in sel">Người lập: Tất cả</span>
        <span class="wf-chk">Có bỏ ghi sổ</span>
        <span class="wf-chk">Chờ tôi ghi sổ</span>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th>Số bút toán <b class="wf-n">2</b></th><th>Ngày hạch toán</th><th>Số chứng từ</th><th>Diễn giải</th><th>Tổng phát sinh</th><th>Loại bút toán</th><th>Trạng thái</th></tr>
        </thead>
        <tbody>
          <tr><td>BT-2027-00006</td><td>25/01/2027</td><td>PKT-2027-00006</td><td>Mua văn phòng phẩm</td><td class="num">4.000.000</td><td>Đảo</td><td><span class="wf-chip on">Đã ghi sổ</span></td></tr>
          <tr><td>BT-2027-00005</td><td>22/01/2027</td><td>PKT-2027-00005</td><td>Mua văn phòng phẩm</td><td class="num">4.000.000</td><td>Thông thường</td><td><span class="wf-chip off">Đã bị đảo</span></td></tr>
          <tr><td>BT-2027-00004</td><td>20/01/2027</td><td>PKT-2027-00004</td><td>Thuê văn phòng tháng 1</td><td class="num">2.200.000</td><td>Điều chỉnh chênh lệch</td><td><span class="wf-chip on">Đã ghi sổ</span></td></tr>
          <tr class="sel"><td>BT-2027-00003 <b class="wf-n">4</b></td><td>15/01/2027</td><td>PKT-2027-00003</td><td>Trả nợ Minh An</td><td class="num">25.000.000</td><td>Thông thường</td><td><span class="wf-chip on">Đã ghi sổ</span></td></tr>
          <tr><td colspan="7">… và 2 bút toán khác</td></tr>
        </tbody>
      </table>
      <div class="wf-more">… và 5 cột khác: loại chứng từ, nguồn, số lần bỏ ghi sổ, người lập, số tệp</div>
      <div class="wf-pager">1-6 / 6 ‹ ›</div> <b class="wf-n">1</b>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: danh sách kỳ 01/2027 của Mindra sau bước 20 của ví dụ ở mục 5, mới nhất ở trên.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách bút toán của pháp nhân đang chọn trong kỳ hiện tại, mới nhất ở trên, 50 dòng mỗi trang.
2. Mỗi dòng hiện các cột sau:<br>- **số bút toán**, **ngày hạch toán**, **số chứng từ**, **loại chứng từ**;<br>- **diễn giải**, tổng phát sinh, **loại bút toán**;<br>- trạng thái, nguồn, số lần bỏ ghi sổ, người lập (QT-17 b);<br>- số tệp: số tệp đính kèm còn gắn, chưa gỡ (FIN-21 4.6).
3. Người dùng lọc theo kỳ, khoảng ngày, trạng thái, loại bút toán, nguồn (Lập tay, **Số dư đầu kỳ**). Người dùng cũng lọc được theo loại chứng từ, **tài khoản**, **đối tượng**, "có bỏ ghi sổ". Người dùng tìm theo số bút toán, số chứng từ, diễn giải. Người dùng lọc được theo người lập, và chọn "Chưa có tệp" để tìm bút toán chưa có tệp đính kèm nào còn gắn. Người có quyền Ghi sổ có thêm lựa chọn nhanh "Chờ tôi ghi sổ": bút toán Nháp có người lập khác mình.
4. Người dùng bấm một dòng. Hệ thống mở trang chi tiết gồm các phần:<br>- Thông tin chung, gồm cả người lập, người sửa sau cùng, người ghi sổ và thời điểm ghi sổ;<br>- Các dòng **Nợ** **Có** kèm tổng Nợ và tổng Có;<br>- Tệp đính kèm, Bút toán liên quan, Lịch sử bỏ ghi sổ;<br>- Lịch sử thay đổi (lấy từ FIN-21 FIN_Nhat ky va kiem toan).<br>Với bút toán **ngoại tệ**, Thông tin chung và từng dòng hiện thêm **ngân hàng lấy tỷ giá**. Bút toán có lý do **ghi lùi ngày** (QT-69) hoặc lý do lệch **tỷ giá** (QT-70) thì Thông tin chung hiện thêm các lý do đó.<br>Trang chi tiết có thêm hai nút. <br>- "In phiếu kế toán", cho người có quyền Xem. Bản in gồm: tên công ty, loại, số và ngày chứng từ, số bút toán, diễn giải, các dòng Nợ Có kèm đối tượng, tổng tiền bằng số và bằng chữ, danh sách tệp đính kèm, người lập, người ghi sổ, ô ký của người lập và kế toán trưởng. Bản Nháp in chữ "Nháp, chưa ghi sổ". Bản Đã hủy in chữ "Đã hủy". Phiếu do hệ thống tự lập in nhãn "Hệ thống tự lập". <br>- "Nhân bản", cho người có quyền Tạo, trên bút toán loại Thông thường ở mọi trạng thái, kể cả Đã hủy. Bấm thì hệ thống mở một bút toán nháp mới chép theo QT-77. <br>Mỗi lần in, hệ thống ghi một dòng nhật ký truy cập (FIN-01 QT-29 f).
5. Người dùng chọn thẻ "Bút toán đã hủy". Hệ thống hiện bảng kê bút toán đã hủy của pháp nhân, lọc được theo **năm tài chính**, sắp theo số bút toán. Bảng kê có các cột:<br>- số bút toán, ngày hạch toán, loại chứng từ, số chứng từ;<br>- diễn giải, tổng phát sinh;<br>- người hủy, thời điểm hủy, lý do bỏ ghi sổ.<br>Người dùng bấm một dòng thì hệ thống mở trang chi tiết của bút toán đó, chỉ để xem. Người có quyền Xem bấm "In" để in bảng kê của năm đang lọc, theo cách in ở 4.7 bước 7.

**Luồng ngoại lệ**

1. 1a. Người dùng không có quyền Xem trên FIN-13 ở công ty đang làm việc mà mở thẳng đường dẫn: hiện "Bạn không có quyền xem sổ kế toán của Hoàn Long. Hãy liên hệ quản trị viên", không hiện số liệu, ghi nhật ký Bị từ chối (mục 2.1).
2. 1b. Người dùng mở đường dẫn tới bút toán, sổ hoặc lượt đối soát của công ty khác công ty đang làm việc, ví dụ từ tin Lark. Có quyền Xem ở công ty đó thì hệ thống chuyển công ty đang làm việc sang công ty đó rồi mở. Không có quyền thì hiện "Bạn không có quyền xem sổ kế toán của Mindra. Hãy liên hệ quản trị viên", không hiện số liệu, ghi nhật ký Bị từ chối.
3. 3a. Không có bút toán nào khớp: hiện "Không tìm thấy bút toán phù hợp. Hãy đổi điều kiện lọc" và nút "Thêm bút toán" (nút này chỉ hiện với người có quyền Tạo).
4. 4a. Bút toán Đã bị đảo: đầu trang hiện "Bút toán này đã bị đảo bởi BT-2027-00006" kèm liên kết tới **bút toán đảo**.
5. 4b. Bút toán loại Đảo hoặc Điều chỉnh chênh lệch: đầu trang hiện **bút toán gốc** và lý do điều chỉnh.
6. 4c. Bút toán Nháp đã từng **ghi sổ**: hiện nhãn "Đã bỏ ghi sổ, chờ ghi lại hoặc hủy". Phần Lịch sử bỏ ghi sổ cho xem **bản chụp** nội dung trước khi bỏ ghi. Riêng bút toán số dư đầu kỳ đang ở Nháp do đợt được mở lại thì hiện nhãn "Đợt số dư đầu kỳ đang mở lại, chờ xác nhận lại". Bút toán này không có nút "Sửa", "Ghi sổ lại", "Hủy bút toán". Bút toán chỉ được ghi sổ lại qua việc xác nhận lại đợt (4.12).
7. 4d. Bút toán có **chứng từ nguồn**: hiện nút "Mở chứng từ nguồn". Ở Release 0, nút này mở **đợt số dư đầu kỳ**. **Bút toán lập tay** không có chứng từ nguồn nên không có nút này.
8. 4e. Bút toán có **Phiếu kế toán** do hệ thống tự lập (QT-62): Thông tin chung hiện loại chứng từ "Phiếu kế toán", số chứng từ, **ngày chứng từ** và nhãn "Hệ thống tự lập". Phần Tệp đính kèm hiện **bảng tính căn cứ**.
9. 4f. Bút toán Đã hủy: đầu trang hiện "Bút toán đã hủy, không thể hiện trên sổ" kèm người hủy, thời điểm hủy; không có nút thao tác nào ngoài xem.
10. 4g. Bút toán lập tay đang chờ Tổng giám đốc xác nhận tỷ giá: đầu trang hiện nhãn "Đang chờ Tổng giám đốc xác nhận tỷ giá". Bút toán không có nút "Sửa", "Xóa", "Ghi sổ"; người đã gửi chỉ có nút "Rút yêu cầu" (QT-70.2).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Người giữ vai trò Xem báo cáo ở Hoàn Long. Bút toán lương tháng 03/2027 có dòng 3341 theo từng nhân viên. | Mở bút toán lương và tệp đính kèm. | Tệp chỉ là bảng tổng hợp lương theo phòng ban. Cột nhân viên của dòng 3341 hiện "Nhân viên (đã ẩn)" (QT-59 d, QT-68). |
| 2 | Kế toán trưởng đang làm việc ở Hoàn Long, có quyền Xem ở cả hai công ty. | Bấm đường dẫn trong tin Lark tới lượt đối soát của Mindra. | Công ty đang làm việc chuyển sang Mindra, lượt đối soát mở đúng (ngoại lệ 1b). |
| 3 | BT-2027-00002 của Mindra Đã ghi sổ. | Giám đốc Mindra bấm "In phiếu kế toán". | Bản in có đủ các thông tin ở bước 4 và ô ký. Nhật ký truy cập có một dòng ghi lần in. |
| 4 | Bút toán Soát xét bật, người lập khác người đang xem. | Người có quyền Ghi sổ chọn "Chờ tôi ghi sổ". | Danh sách chỉ có bút toán Nháp có người lập khác mình. |

