# FIN-01 UC 4.6 Khai báo pháp nhân

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Khai báo pháp nhân

**Chuẩn tham chiếu:** Luật Kế toán 2015; Nghị định 174/2016/NĐ-CP; Thông tư 99 (mục 2.3, thủ tục 1).

**Khác MISA:** **MISA** tạo mỗi công ty thành một dữ liệu kế toán riêng, không lưu quan hệ **công ty mẹ**. Finny khai báo cả nhóm trong một hệ thống, có công ty mẹ, **tỷ lệ sở hữu** và ô **Được kiêm nhiệm**.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo pháp nhân |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên tại Hoàn Long cần khai báo từng công ty, kèm công ty mẹ, kế toán trưởng và dấu **Được kiêm nhiệm**. Nhờ vậy mỗi công ty có sổ kế toán riêng và lập được báo cáo hợp nhất về sau. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | **Quản trị viên** tại Hoàn Long (QT-32): **quyền** Tạo (thêm), Sửa (sửa), Xóa (ngừng hoạt động, hoạt động lại) trên FIN-01 FIN_Quan tri va phan quyen. |
| Mô tả ngắn | Quản trị viên tại Hoàn Long khai báo các **pháp nhân** của nhóm, **công ty mẹ**, và các thông tin kế toán nền: ô **Được kiêm nhiệm**, **kế toán trưởng**, **người đại diện theo pháp luật**. Mọi thay đổi có hiệu lực ngay. |
| Điều kiện kích hoạt | Người có quyền Xem trên FIN-01 chọn menu "Quản trị", mục "Pháp nhân". |
| Điều kiện trước | Người thao tác đã đăng nhập và có quyền Xem trên FIN-01. Thêm, sửa, ngừng hoạt động, hoạt động lại cần giữ **vai trò** Quản trị tại Hoàn Long (QT-32; người khác chỉ xem, 2a). <br>Hoàn Long **đang hoạt động**. |
| Quy tắc áp dụng | QT-11 đến QT-16, QT-16.3, QT-32, QT-33, QT-34, QT-36, QT-36c, QT-37, QT-38, QT-45, QT-46, QT-48. |
| Kết quả | Pháp nhân Đang hoạt động, có ít nhất một quản trị viên. <br>Thông tin sửa có hiệu lực ngay. |
| Kết quả khi không thành công | Pháp nhân không được tạo hoặc giữ nguyên thông tin, trạng thái cũ. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Biểu mẫu Thêm pháp nhân và trang chi tiết pháp nhân**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span>Người dùng</span><span class="on">Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head"><h4>Thêm pháp nhân <b class="wf-n">2</b></h4></div>
      <div class="wf-form">
        <div class="wf-f"><label>Mã pháp nhân <i>*</i></label><span class="wf-in">MDR</span></div>
        <div class="wf-f"><label>Tên viết tắt</label><span class="wf-in">Mindra</span></div>
        <div class="wf-f full"><label>Tên <i>*</i></label><span class="wf-in">Công ty TNHH Mindra</span></div>
        <div class="wf-f"><label>Mã số thuế</label><span class="wf-in">0109876543</span></div>
        <div class="wf-f"><label>Được kiêm nhiệm</label><span class="wf-chk on">Kế toán, Kế toán trưởng được giữ thêm Thủ quỹ; quản trị viên được giữ thêm Quản lý, Người lập phiếu</span> <b class="wf-n">3</b></div>
        <div class="wf-f"><label>Tệp căn cứ <i>*</i></label><span class="wf-in">Xac-nhan-sieu-nho-2027.pdf</span> <button class="wf-b">Chọn tệp</button></div>
        <div class="wf-f"><label>Công ty mẹ <i>*</i></label><span class="wf-in sel">Hoàn Long</span> <b class="wf-n">4c</b></div>
        <div class="wf-f"><label>Tỷ lệ sở hữu của công ty mẹ</label><span class="wf-in">92,00</span></div>
        <div class="wf-f"><label>Đồng tiền hạch toán</label><span class="wf-in ro">VND</span></div>
        <div class="wf-f"><label>Chế độ kế toán</label><span class="wf-in ro">Thông tư 99</span></div>
      </div>
      <div class="wf-more">… và 3 trường khác (Bảng 4.6)</div>
      <div class="wf-foot"><button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
    </div>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span>Người dùng</span><span class="on">Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>MDR Mindra</h4>
        <small><span class="wf-chip on">Đang hoạt động</span></small>
        <span class="wf-actions">
          <button class="wf-b">Sửa</button>
          <button class="wf-b">Tải tệp căn cứ</button>
          <button class="wf-b">Ngừng hoạt động</button>
        </span>
      </div>
      <div class="wf-tabs"><span class="on">Thông tin chung</span><span>Lịch sử thay đổi</span></div>
      <div class="wf-kv">
        <div><span>Mã số thuế</span><b>0109876543</b></div>
        <div><span>Công ty mẹ</span><b>Hoàn Long, 92,00%</b></div>
        <div><span>Được kiêm nhiệm</span><b>Có đánh dấu</b></div>
        <div><span>Kế toán trưởng</span><b>Kế toán trưởng</b></div>
      </div>
      <div class="wf-more">… và các trường khác (Bảng 4.6)</div>
      <h5 class="wf-sec">Tệp căn cứ</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Tên tệp</th><th>Ngày tải</th><th>Người tải</th><th></th><th></th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>Xac-nhan-sieu-nho-2028.pdf</td><td>10/01/2028</td><td>Quản trị viên</td><td>Đang dùng</td><td><button class="wf-b">Mở</button></td></tr>
          <tr><td>Xac-nhan-sieu-nho-2027.pdf</td><td>05/01/2027</td><td>Quản trị viên</td><td></td><td><button class="wf-b">Mở</button></td></tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: khung đầu là biểu mẫu thêm pháp nhân MDR đã nhập xong, trước khi bấm Lưu; quản trị viên đang làm việc ở Hoàn Long. Khung sau là trang chi tiết pháp nhân MDR ngày 10/01/2028, sau khi quản trị viên tại Hoàn Long tải tệp căn cứ năm 2028 khi rà lại hằng năm (luồng sửa, bước 3). Tệp năm 2027 vẫn giữ, nút Mở ở mọi dòng (QT-36c). Pháp nhân ngừng hoạt động thì chỉ còn nút Hoạt động lại; người không giữ vai trò Quản trị tại Hoàn Long không thấy ba nút trên tiêu đề (bước 2a).</p>
```

**Luồng chính (thêm mới)**

1. Hệ thống hiện danh sách pháp nhân theo Bảng 3.8: mã, tên, **mã số thuế**, công ty mẹ, **tỷ lệ sở hữu**, trạng thái. Bấm một dòng thì mở trang chi tiết pháp nhân (Bảng 3.8).
2. Quản trị viên tại Hoàn Long bấm "Thêm pháp nhân". Hệ thống mở biểu mẫu theo Bảng 4.6, điền sẵn **đồng tiền hạch toán** VND, không đổi được (QT-14). **Chế độ kế toán** tự điền Thông tư 99, chỉ xem, không chọn (QT-13).
3. Quản trị viên nhập thông tin theo Bảng 4.6, kể cả công ty mẹ, và đánh dấu Được kiêm nhiệm nếu pháp nhân thuộc diện ở QT-36, kèm **tệp căn cứ** (QT-36c). Sau đó bấm "Lưu". Đánh dấu Được kiêm nhiệm thì **Tổng giám đốc** nhận ngay **thông báo kiểm soát** (Bảng 3.3a).
4. Hệ thống kiểm tra dữ liệu (các bước 4a đến 4d), lưu pháp nhân và ghi **nhật ký truy cập**.
5. Hệ thống gán **vai trò** Quản trị tại pháp nhân mới cho người tạo (QT-45.3), không đăng xuất người đó (QT-07), và hiện "Đã thêm pháp nhân MDR. Bạn được gán vai trò Quản trị tại pháp nhân này". Lần gán này gửi tin theo QT-46. Bước 4 và bước 5 ghi trong một giao dịch: gán vai trò không được thì pháp nhân cũng không được tạo.
6. Trang chi tiết pháp nhân mới hiện nhắc "Pháp nhân chưa có kế toán trưởng. Hãy chọn kế toán trưởng trước khi ghi sổ bút toán đầu tiên" cho tới khi có kế toán trưởng (QT-38). Vai trò Kế toán trưởng của pháp nhân mới được gán ở 4.9; vai trò **Tổng giám đốc** do đội phát triển gán theo QT-48 (QT-45.3).

**Luồng sửa**

1. Quản trị viên tại Hoàn Long mở một pháp nhân, bấm "Sửa", đổi thông tin, bấm "Lưu".
2. Hệ thống kiểm tra như bước 4 của luồng thêm mới và các bước S1a đến S1f, lưu ngay, ghi nhật ký truy cập và hiện câu ở Bảng 3.6. Mã pháp nhân chỉ xem (QT-12). Mọi lần sửa vào báo cáo cuối tháng (Bảng 3.3b). Đặt, đổi kế toán trưởng hoặc người đại diện theo pháp luật thì **gửi ngay** thông báo kiểm soát (QT-38, Bảng 3.3a).
3. Rà lại Được kiêm nhiệm mỗi năm: quản trị viên tại Hoàn Long bấm "Tải tệp căn cứ" trên trang chi tiết, chọn tệp mới và lưu. Tệp mới hiện đầu mục Tệp căn cứ với chữ "Đang dùng"; tệp cũ vẫn giữ. Dòng cần chú ý ở 4.12 biến mất (QT-36c).
4. Người có quyền Xem trên FIN-01 bấm "Mở" ở một dòng của mục Tệp căn cứ để xem hoặc tải xuống tệp. Tải nhầm tệp thì tải tệp đúng lên; không có nút gỡ tệp (QT-36c).

**Luồng ngừng hoạt động**

1. Quản trị viên tại Hoàn Long bấm "Ngừng hoạt động". Hộp thoại xác nhận nêu số phiên đang làm việc ở pháp nhân sẽ kết thúc, và nêu rằng mọi việc ghi dữ liệu của pháp nhân sẽ bị chặn, trừ bốn việc ở QT-16.3. Pháp nhân còn kỳ kế toán chưa khóa thì hộp thoại nêu thêm: "Mindra còn 1 kỳ kế toán chưa khóa (07/2027). Hãy hỏi kế toán trưởng trước khi ngừng hoạt động". Quản trị viên xác nhận. Hệ thống kiểm tra các bước N1a đến N1d, chuyển pháp nhân sang Ngừng hoạt động, ghi nhật ký truy cập và gửi ngay thông báo kiểm soát (QT-16.1, Bảng 3.3a).
2. Hệ thống kết thúc mọi phiên đang làm việc ở pháp nhân đó và chặn mọi việc ghi dữ liệu của pháp nhân đó theo QT-16.
3. Muốn dùng lại, quản trị viên tại Hoàn Long bấm "Hoạt động lại", xác nhận. Hệ thống kiểm tra các bước N3a, N3b, chuyển pháp nhân về Đang hoạt động, ghi nhật ký truy cập và gửi ngay thông báo kiểm soát như bước 1.

**Luồng ngoại lệ**

Số 2a, 4a đến 4d theo bước của luồng thêm mới (4a đến 4d cũng dùng cho luồng sửa). Số bắt đầu bằng S theo luồng sửa. Số bắt đầu bằng N theo luồng ngừng hoạt động.

1. 2a. Người thao tác không giữ vai trò Quản trị tại Hoàn Long: không thấy nút "Thêm pháp nhân", "Sửa", "Tải tệp căn cứ", "Ngừng hoạt động", "Hoạt động lại" (QT-32).
2. 4a. Thiếu trường bắt buộc: đánh dấu đỏ trường thiếu, hiện "Chưa nhập Tên. Hãy nhập đủ các trường bắt buộc", không lưu (QT-13).
3. 4b. Mã pháp nhân đã có: hiện "Mã pháp nhân đã được dùng. Hãy chọn mã khác", không lưu. Mã số thuế trùng pháp nhân khác: hiện "Mã số thuế đã được khai báo cho pháp nhân MDR. Hãy kiểm tra lại", không lưu (QT-12).
4. 4c. Công ty mẹ hoặc tỷ lệ sở hữu không đạt QT-15. Không chọn công ty mẹ cho pháp nhân khác Hoàn Long: hiện "Chưa chọn công ty mẹ. Hãy chọn một pháp nhân đang hoạt động". Chọn tạo vòng: hiện "Công ty mẹ không hợp lệ vì tạo vòng lặp giữa các pháp nhân. Hãy chọn pháp nhân khác". Tỷ lệ sai, kể cả nhập quá hai chữ số thập phân: hiện "Tỷ lệ sở hữu không hợp lệ. Hãy nhập số lớn hơn 0 và không quá 100, tối đa hai chữ số thập phân. Chỉ nhập khi đã chọn công ty mẹ". Không lưu. Với Hoàn Long, ô Công ty mẹ bị khóa.
5. 4d. Mã số thuế sai định dạng theo Bảng 4.6: hiện "Mã số thuế không hợp lệ. Hãy nhập 10 chữ số, hoặc 13 chữ số dạng 0109876543-001", không lưu.
6. S1a. Ô Đồng tiền hạch toán chỉ xem, luôn là VND (QT-14).
7. S1b. Chọn kế toán trưởng là người chưa giữ vai trò Kế toán trưởng tại pháp nhân này: hiện "Trưởng bộ phận QC chưa giữ vai trò Kế toán trưởng tại pháp nhân này. Hãy gán vai trò trước khi chọn", không lưu (QT-38).
8. S1c. Bỏ đánh dấu Được kiêm nhiệm khi còn người giữ cặp Kế toán hoặc Kế toán trưởng với **Thủ quỹ**, hoặc cặp Quản trị với Quản lý hay Người lập **phiếu**: hiện "Không bỏ được Được kiêm nhiệm: Quản trị viên, Kế toán trưởng đang giữ cặp vai trò được kiêm nhiệm tại pháp nhân này. Hãy gỡ bớt một vai trò trước", không lưu (QT-36). Câu liệt kê mọi người đang giữ cặp vai trò. Bỏ đánh dấu khi một **nguồn tiền** đang dùng có **người giữ quỹ** không giữ vai trò Thủ quỹ: hiện "Nguồn tiền Tiền mặt Mindra đang do kế toán giữ quỹ. Hãy đổi người giữ quỹ sang thủ quỹ trước", không lưu (QT-36, QT-37.2). Vướng cả hai điều thì hiện mọi câu vướng, mỗi câu một dòng, theo thứ tự trong bảng ngoại lệ, giống mục 6, dòng 8.
9. S1d. Ô Người đại diện theo pháp luật và ô Kế toán trưởng chỉ liệt kê **người dùng** đang hoạt động (QT-38). Người đang đứng tên mà bị **khóa tài khoản** vẫn hiện ở ô cho tới khi được thay. Nếu yêu cầu vẫn gửi tới với một người đã bị khóa: hiện "Tài khoản Trưởng bộ phận QC đã bị khóa. Hãy chọn người khác", không lưu.
10. S1e. Pháp nhân đang ngừng hoạt động: không có nút "Sửa"; chỉ có nút "Hoạt động lại" (QT-16.2).
11. S1f. Đánh dấu Được kiêm nhiệm mà chưa chọn tệp căn cứ, hoặc tệp không phải PDF, ảnh hay lớn hơn 20 MB: hiện "Chưa có tệp căn cứ hợp lệ cho Được kiêm nhiệm. Hãy tải lên văn bản doanh nghiệp tự xác nhận, dạng PDF hoặc ảnh, tối đa 20 MB", không lưu (QT-36c). Chỉ kiểm khi người dùng bật ô Được kiêm nhiệm hoặc tải tệp. Pháp nhân **nạp sẵn** đã có đánh dấu mà chưa có tệp thì vẫn sửa được ô khác, và thiếu tệp hiện ở dòng cần chú ý của 4.12 (QT-36c).
12. N1a. Ngừng hoạt động pháp nhân mình đang làm việc: hiện "Bạn đang làm việc ở pháp nhân này. Hãy chuyển sang pháp nhân khác trước khi ngừng hoạt động", không đổi (QT-16).
13. N1b. Pháp nhân là Hoàn Long: không có nút "Ngừng hoạt động" (QT-16).
14. N1c. Pháp nhân đang là công ty mẹ của một pháp nhân đang hoạt động: hiện "Pháp nhân này đang là công ty mẹ của Mindra. Hãy đổi công ty mẹ của các pháp nhân đó trước", không đổi (QT-15).
15. N1d. Không có nút xóa pháp nhân (QT-16).
16. N3a. Công ty mẹ của pháp nhân đang ngừng hoạt động: hiện "Công ty mẹ MDR đang ngừng hoạt động. Hãy cho công ty mẹ hoạt động lại trước", không đổi (QT-16).
17. N3b. Pháp nhân không còn người dùng đang hoạt động nào giữ vai trò Quản trị ở đó: hiện "Pháp nhân chưa có quản trị viên đang hoạt động. Hãy mở khóa tài khoản của một người đang giữ vai trò Quản trị tại pháp nhân này, hoặc nhờ Tổng giám đốc Hoàn Long ký văn bản giao quyền quản trị trước", không đổi (QT-11, QT-16, QT-48). Lệnh ở QT-48 gán được vai trò Quản trị ở pháp nhân đang ngừng hoạt động.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giả định công ty X đang ngừng hoạt động. Người duy nhất giữ vai trò Tổng giám đốc ở X đang hoạt động | Quản trị viên khóa tài khoản người đó (4.5) | Khóa được, vì công ty đang ngừng hoạt động không bị kiểm tra điều luôn còn Tổng giám đốc (QT-11) |
| 2 | Giả định Mindra ngừng hoạt động suốt tháng 2/2027 | Hết tháng 2/2027 | Hệ thống vẫn lập báo cáo cuối tháng 2/2027 của Mindra.<br>Giám đốc Mindra vẫn xác nhận được là đã xem (QT-16.3, QT-46.3) |

**Bảng 4.6 Dữ liệu nhập của pháp nhân**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã pháp nhân | Theo QT-12 | Chữ, tối đa 20 ký tự | Có | MDR |
| 2 | Tên | Tên đầy đủ theo đăng ký kinh doanh. | Chữ, tối đa 255 ký tự | Có | Công ty TNHH Mindra |
| 3 | Tên viết tắt | Hiện trên thanh chọn pháp nhân | Chữ, tối đa 100 ký tự | Không | Mindra |
| 4 | Mã số thuế | Theo QT-12 | Số, 10 chữ số, hoặc 13 chữ số dạng 10 số, gạch ngang, 3 số. | Không | 0109876543 |
| 5 | Địa chỉ | Địa chỉ trụ sở | Chữ, không giới hạn | Không | 25 Duy Tân, Cầu Giấy, Hà Nội |
| 6 | Được kiêm nhiệm | Ô đánh dấu, theo QT-36 | Ô đánh dấu | Không | Có đánh dấu |
| 6a | Tệp căn cứ | Văn bản doanh nghiệp tự xác nhận đạt tiêu chí doanh nghiệp siêu nhỏ (QT-36c). <br>Mọi tệp đã tải được giữ, tệp mới nhất là tệp đang dùng. | Tệp PDF hoặc ảnh, tối đa 20 MB. | Có khi đánh dấu Được kiêm nhiệm | Xac-nhan-sieu-nho-2027.pdf |
| 7 | Công ty mẹ | Theo QT-15 | Chọn từ danh sách pháp nhân | Có, trừ Hoàn Long | Hoàn Long |
| 8 | Tỷ lệ sở hữu của công ty mẹ. | Phần trăm, theo QT-15 | Số, tối đa 2 chữ số thập phân, lớn hơn 0 và không quá 100. | Không | 92,00 |
| 9 | Đồng tiền hạch toán | Hệ thống điền, không đổi được (QT-14) | Luôn là VND | Có | VND |
| 10 | Chế độ kế toán | Theo QT-13. <br>Cố định Thông tư 99, chỉ xem, không chọn. | Tự điền | Tự điền | Thông tư 99 |
| 11 | Kế toán trưởng | Kế toán trưởng hoặc **người phụ trách kế toán**, theo QT-38. | Chọn từ danh sách người dùng | Không khi tạo. <br>Phải có trước khi **ghi sổ** **bút toán** đầu tiên. | Kế toán trưởng |
| 12 | **Người đại diện theo pháp luật** | Theo QT-38 | Chọn từ danh sách người dùng | Không | Giám đốc Mindra |

