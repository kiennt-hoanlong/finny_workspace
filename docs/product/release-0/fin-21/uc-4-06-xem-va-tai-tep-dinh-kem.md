# FIN-21 UC 4.6 Xem và tải tệp đính kèm

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Xem và tải tệp đính kèm

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem và tải tệp đính kèm |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Tổng giám đốc và Kế toán trưởng cần xem, tải tệp gốc, kể cả bảng tính căn cứ. Nhờ vậy đối chiếu được số trên sổ với chứng từ gốc. |
| Tác nhân | Người có **quyền** Xem **bản ghi** |
| Mô tả ngắn | Người dùng xem danh sách tệp của một **chứng từ** hoặc **đối tác**, mở xem hoặc tải về. Với chứng từ, đây là bước cuối của **đường truy vết**: từ số trên **sổ kế toán**, tới sổ chi tiết, tới **bút toán**, tới **tệp gốc**. |
| Điều kiện kích hoạt | Người dùng mở phần "Tệp đính kèm" ở trang chi tiết của một chứng từ hoặc đối tác mình có quyền Xem. |
| Điều kiện trước | Người dùng đã đăng nhập, có quyền Xem ít nhất một bản ghi mà tệp đang gắn tới (QT-21). |
| Quy tắc áp dụng | QT-15, QT-17, QT-18, QT-19, QT-20, QT-21, QT-27, QT-31, QT-35 |
| Kết quả | Người dùng xem hoặc tải được tệp của bản ghi, kể cả tệp ở mục "Tệp đã gỡ". |
| Kết quả khi không thành công | Không có quyền hoặc không đọc được tệp: tệp không mở, hiện thông báo lỗi; dữ liệu không đổi. |

**Wireframe: Phần Tệp đính kèm của bút toán, xem và tải tệp, tệp không đọc được, tệp đã gỡ**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00012 <span class="wf-chip on">Đã ghi sổ</span></h4>
      <small>Thuê văn phòng tháng 1/2027 theo phụ lục 01</small>
    </div>
    <div class="wf-tabs"><span>Thông tin chung</span><span>Các dòng Nợ Có</span><span class="on">Tệp đính kèm (2) <b class="wf-n">1</b></span><span>Bút toán liên quan</span><span>Lịch sử bỏ ghi sổ</span><span>Lịch sử thay đổi</span></div>
    <div class="wf-more">Bút toán đã ghi sổ nên không thêm, sửa, gỡ tệp được. Muốn đổi tệp, hãy bỏ ghi sổ bút toán trước</div>
    <table class="wf-t">
      <thead>
        <tr><th>Tên tệp</th><th>Loại hồ sơ</th><th>Ghi chú</th><th>Dung lượng</th><th>Người tải lên, ngày tải lên</th><th>Hạn lưu trữ</th><th></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>HD-0001234.pdf <b class="wf-n">2</b><br><small>Đang gắn với 2 bản ghi</small> <b class="wf-n">4</b></td><td>Hóa đơn</td><td>Hóa đơn thuê văn phòng tháng 1</td><td class="num">245 KB</td><td>Kế toán trưởng, 06/01/2027</td><td>31/12/2037</td><td><button class="wf-b">Tải về</button> <b class="wf-n">3</b></td></tr>
        <tr><td>PhuLuc-01-ThueVP.pdf</td><td>Hợp đồng</td><td></td><td class="num">180 KB</td><td>Kế toán trưởng, 21/01/2027</td><td>31/12/2037</td><td><button class="wf-b">Tải về</button></td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <h5>Bản ghi đang gắn tệp HD-0001234.pdf</h5>
      <ul>
        <li>BT-2027-00012</li>
        <li>BT-2027-00013</li>
      </ul>
    </div>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00020 <span class="wf-chip on">Đã ghi sổ</span></h4>
      <small>Trả tiền thuê văn phòng tháng 2/2027</small>
    </div>
    <div class="wf-tabs"><span>Thông tin chung</span><span>Các dòng Nợ Có</span><span class="on">Tệp đính kèm (3)</span><span>Bút toán liên quan</span><span>Lịch sử bỏ ghi sổ</span><span>Lịch sử thay đổi</span></div>
    <div class="wf-more">Bút toán đã ghi sổ nên không thêm, sửa, gỡ tệp được. Muốn đổi tệp, hãy bỏ ghi sổ bút toán trước</div>
    <table class="wf-t">
      <thead>
        <tr><th>Tên tệp</th><th>Loại hồ sơ</th><th>Ghi chú</th><th>Dung lượng</th><th>Người tải lên, ngày tải lên</th><th>Hạn lưu trữ</th><th></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>uy-nhiem-chi-0125.pdf <span class="wf-chip warn">Không đọc được</span> <b class="wf-n">2b</b></td><td>Ủy nhiệm chi</td><td></td><td class="num">310 KB</td><td>Kế toán trưởng, 05/02/2027</td><td>31/12/2037</td><td><button class="wf-b">Gắn bản sao</button> <b class="wf-n">7</b></td></tr>
        <tr><td>uy-nhiem-chi-0125-ban-sao.pdf<br><small>Bản sao của uy-nhiem-chi-0125.pdf</small></td><td>Bản sao thay tệp hỏng</td><td>Bản sao ngân hàng cấp ngày 10/03/2027</td><td class="num">295 KB</td><td>Kế toán trưởng, 12/03/2027</td><td>31/12/2037</td><td><button class="wf-b">Tải về</button></td></tr>
        <tr><td>BB-hu-hong-tep-01.pdf</td><td>Biên bản tệp hư hỏng</td><td>Biên bản số 01/2027/BB-HL</td><td class="num">120 KB</td><td>Kế toán trưởng, 12/03/2027</td><td>31/12/2037</td><td><button class="wf-b">Tải về</button></td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Tệp đã gỡ <b class="wf-n">6</b></h5>
    <table class="wf-t">
      <thead>
        <tr><th>Tên tệp</th><th>Người gỡ</th><th>Thời điểm gỡ</th><th>Lý do gỡ</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>PhuLuc-02-ThueVP.pdf</td><td>Kế toán trưởng</td><td>08/02/2027 10:20</td><td>Nhầm phụ lục</td><td><button class="wf-b">Tải về</button></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00001 <span class="wf-chip on">Đã ghi sổ</span></h4>
      <small>Số dư đầu kỳ năm 2027</small>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Tên tệp</th><th>Loại hồ sơ</th><th>Ghi chú</th><th>Người tải lên, ngày tải lên</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>SoDuDauKy-2027-Mindra-lan2.xlsx <span class="wf-chip on">Đang dùng</span> <b class="wf-n">5</b></td><td>Bảng tính căn cứ</td><td>Lần xác nhận ngày 28/01/2027</td><td>Hệ thống, 28/01/2027</td><td><button class="wf-b">Tải về</button></td></tr>
        <tr><td>SoDuDauKy-2027-Mindra.xlsx <span class="wf-chip off">Đã thay</span></td><td>Bảng tính căn cứ</td><td>Lần xác nhận ngày 05/01/2027</td><td>Hệ thống, 05/01/2027</td><td><button class="wf-b">Tải về</button></td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: khung đầu, bút toán BT-2027-00012 đã ghi sổ lại ngày 21/01/2027 nên chỉ xem và tải, không có nút "Thêm tệp", "Sửa", "Gỡ"; đang mở danh sách chứng từ gắn với tệp hóa đơn (bước 4). Khung thứ hai, ngày 12/03/2027, tệp ủy nhiệm chi của BT-2027-00020 không đọc được; Kế toán trưởng đã gắn bản sao và biên bản dù bút toán đã ghi sổ (QT-18 g); tệp phụ lục gỡ ngày 08/02/2027 khi bút toán đã có số nằm ở mục "Tệp đã gỡ". Khung cuối là bút toán số dư đầu kỳ của Mindra sau lần xác nhận lại ngày 28/01/2027 (QT-31 f).</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách tệp còn gắn với bản ghi, tiêu đề phần ghi số tệp. Mỗi dòng hiện: tên tệp, **loại hồ sơ**, ghi chú, dung lượng, người tải lên, ngày tải lên, **hạn lưu trữ**. Tệp có nhãn "Không đọc được" thì nhãn hiện ngay sau tên tệp (2b). Chứng từ không còn sửa được thì đầu danh sách hiện chữ xám:<br>- bút toán đã ghi sổ: "Bút toán đã ghi sổ nên không thêm, sửa, gỡ tệp được. Muốn đổi tệp, hãy bỏ ghi sổ bút toán trước".<br>- bút toán Đã hủy: "Bút toán đã hủy nên không đổi được tệp đính kèm".
2. Người dùng bấm vào tên tệp. Tệp PDF, PNG, JPG mở để xem trong tab mới của trình duyệt. Các loại tệp khác (Excel, Word…) được tải về máy.
3. Người dùng bấm "Tải về". Hệ thống tải tệp về máy với đúng tên tệp đã lưu.
4. Tệp đang gắn với nhiều bản ghi thì dòng tệp hiện thêm nhãn số bản ghi, ví dụ "Đang gắn với 2 bản ghi". Số này đếm mọi bản ghi tệp đang gắn, kể cả bản ghi người dùng không có quyền Xem. Người dùng bấm vào nhãn để xem danh sách các bản ghi mình có quyền Xem. Nếu có bản ghi người dùng không được xem, danh sách ghi thêm một dòng, ví dụ "và 1 bản ghi bạn không có quyền xem". Ví dụ: tệp **dùng chung** HopDongKhung-MinhAn.pdf gắn với đối tác DT00125, một bút toán của Hoàn Long và một bút toán của Mindra. Giám đốc Mindra chỉ giữ **vai trò** ở Mindra. Vì vậy Giám đốc Mindra thấy 2 bản ghi và dòng "và 1 bản ghi bạn không có quyền xem".
5. Với bút toán có **Phiếu kế toán** do hệ thống lập, danh sách có **bảng tính căn cứ** do hệ thống gắn. Tệp này có loại hồ sơ "Bảng tính căn cứ", người tải lên là "Hệ thống". Người dùng xem và tải tệp này như mọi tệp khác (QT-31). Sau lần xác nhận lại đợt số dư đầu kỳ, bảng mới nhất xếp trên cùng với nhãn "Đang dùng", bảng cũ có nhãn "Đã thay" (QT-31 f).
6. **Chứng từ đã có số** mà từng có tệp bị gỡ thì phía dưới danh sách có mục "Tệp đã gỡ". Mỗi dòng hiện: tên tệp, người gỡ, thời điểm gỡ, lý do gỡ. Người dùng xem và tải các tệp này như ở bước 2, 3 (QT-19).
7. Tệp có nhãn "Không đọc được": người có quyền Sửa trên FIN-13 thấy nút "Gắn bản sao" ở dòng tệp, kể cả khi chứng từ đã ghi sổ (QT-18 g). Bấm nút thì hộp thoại cho chọn tệp bản sao và tệp biên bản, loại hồ sơ điền sẵn "Bản sao thay tệp hỏng", "Biên bản tệp hư hỏng". Tải lên xong, bản sao hiện ngay dưới tệp hỏng với nhãn, ví dụ, "Bản sao của uy-nhiem-chi-0125.pdf". Hệ thống hiện "Đã gắn bản sao". Hai tệp này không có nút "Gỡ".

**Luồng ngoại lệ**

- 1a. Bản ghi chưa có tệp nào còn gắn: hiện "Chưa có tệp đính kèm". Nếu **loại chứng từ** bắt buộc **đính kèm tệp** gốc, hiện thêm "Loại chứng từ này bắt buộc có tệp gốc mới ghi sổ được" (QT-20). Câu nhắc này chỉ hiện khi chứng từ còn sửa được, không hiện với chứng từ Đã ghi sổ hay Đã hủy.
- 2a. Người dùng không có quyền Xem bản ghi nào mà tệp gắn tới, mở tệp bằng đường dẫn trực tiếp: hiện "Bạn không có quyền xem tệp này. Hãy nhờ người phụ trách bản ghi gửi tệp", không mở tệp (QT-21). Hệ thống ghi một dòng Bị từ chối (Bảng 4.1b dòng 16).
- 2b. Không đọc được tệp từ **kho tệp**: hệ thống hiện "Không mở được tệp. Đã báo kế toán trưởng". Hệ thống làm thêm ba việc:<br>- đánh dấu tệp "Không đọc được", nhãn hiện ở dòng tệp và lọc được ở màn hình "Kho tệp" (4.8). <br>- ghi một dòng Sửa trên Tệp đính kèm, người làm là Hệ thống (QT-35). <br>- gửi tin Lark nhóm Việc cần xử lý cho Kế toán trưởng của công ty của tệp, người nhận chọn theo FIN-04 QT-44. Tin có đường dẫn tới bản ghi, không có số liệu. Mỗi tệp chỉ gửi một lần cho tới khi đã gắn bản sao. <br>Kế toán trưởng lập biên bản và gắn bản sao theo QT-27, QT-18 g (bước 7).

Xem và tải tệp thành công không làm thay đổi dữ liệu nên không sinh **dòng nhật ký** (QT-01). Lần bị chặn ở 2a sinh một dòng Bị từ chối.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Tệp uy-nhiem-chi-0125.pdf của BT-2027-00020 không đọc được. Bút toán đã ghi sổ, kỳ 01 đến 06/2027 đã khóa. | Kế toán trưởng bấm "Gắn bản sao", chọn bản sao và biên bản. | Hai tệp được gắn mà không phải mở lại kỳ hay bỏ ghi sổ. Mã kiểm tra bút toán không đổi, đêm đó không có sự cố. Nhật ký có hai dòng Thêm trên Liên kết tệp; báo cáo ngoại lệ tháng đó có việc này ở mục Sổ (QT-18 g). |

