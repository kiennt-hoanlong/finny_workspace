# FIN-01 UC 4.2 Đổi mật khẩu và xem hồ sơ của mình

> Chép từ đặc tả FIN-01 v2.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-10. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây. Bước 2 và bước 3 của luồng xem hồ sơ và bước H3b của luồng ngoại lệ đã cập nhật theo bản BA ngày 2026-12-25 (repo `anhdt-mindra/finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 22596f2; TASK-1369); các phần khác còn theo v2.39.
>
> Cập nhật 2026-12-25 (TASK-1353): các dòng Tác nhân, Mô tả ngắn, Điều kiện trước, Quy tắc áp dụng, đoạn đầu của luồng chính bước 1, H1a, H1b và dòng 2 của bảng nghiệm thu chép lại từ `finny-tai-lieu-ba/docs/r0-fin-01.md` @5f69317. Phần còn lại vẫn theo v2.39.

### 4.2 Đổi mật khẩu và xem hồ sơ của mình

**Chuẩn tham chiếu:** **NIST SP 800-63B** cho mật khẩu. Trang tự phục vụ của phần mềm **nhân sự** phổ biến cho "Hồ sơ của tôi" (mục 2.3, thủ tục 3, 7 và 11).

**Khác MISA:** trang thông tin tài khoản giống **MISA**. Khác: **người dùng** xem **tài khoản nhận lương** đã che của mình; MISA không có việc này. Mục "Đề nghị chờ tôi duyệt" chỉ có ở Finny.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Đổi mật khẩu và xem hồ sơ của mình. |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Người dùng cần xem hồ sơ của mình và đổi mật khẩu, để tự giữ an toàn cho tài khoản. |
| Tác nhân | **Người dùng**. <br>Nhân viên có **hồ sơ nhân viên** nối với tài khoản (gửi, rút đề nghị đổi tài khoản nhận lương của hồ sơ mình, QT-44.2). <br>Trưởng bộ phận nhân sự hoặc **Tổng giám đốc** (xác nhận đề nghị, QT-44.5). <br>Người giữ **vai trò** **Kế toán trưởng** hoặc **Tổng giám đốc** (yêu cầu đổi mã đối tác, FIN-03 4.10). Cả ba dùng mục "Đề nghị chờ tôi duyệt". |
| Mô tả ngắn | Người dùng xem thông tin của chính mình, sửa số điện thoại và **pháp nhân mặc định**, đổi mật khẩu, kết thúc phiên trên thiết bị khác. Người có **hồ sơ nhân viên** xem **tài khoản nhận lương** đã che của mình, và tự gửi, rút đề nghị nhập, đổi hoặc bỏ tài khoản nhận lương của hồ sơ đó. Menu tài khoản ở góc phải trên cùng có các mục: "Hồ sơ của tôi". <br>"Đề nghị chờ tôi duyệt" kèm số đề nghị đang chờ, gồm cả yêu cầu đổi mã đối tác (FIN-03 4.10). Có đề nghị chờ mình duyệt thì cạnh tên ở góc phải trên cùng cũng hiện số đó, ví dụ "Trưởng bộ phận nhân sự (2) ▾". Mục này chỉ hiện với người giữ vai trò Kế toán trưởng hoặc Tổng giám đốc ở ít nhất một **pháp nhân**, và với Trưởng bộ phận nhân sự (QT-44.5); "Liên kết tài khoản Lark" (FIN-04 mục 4.9); "Đăng xuất" (4.1). |
| Điều kiện kích hoạt | Người dùng chọn "Hồ sơ của tôi", hoặc hệ thống yêu cầu đổi mật khẩu sau khi đăng nhập bằng **mật khẩu tạm**. |
| Điều kiện trước | Người dùng đã đăng nhập. Phần tài khoản nhận lương hiện ở mọi pháp nhân mà người dùng có hồ sơ nhân viên. Phần này hiện cả pháp nhân đang ngừng hoạt động và hồ sơ Đã nghỉ việc (QT-44.4, QT-16.2 d). Gửi đề nghị cần hồ sơ đang nối với tài khoản của người dùng (QT-44.2 a). Pháp nhân ngừng hoạt động thì các nút gửi bị ẩn (QT-16.2 a). |
| Quy tắc áp dụng | QT-03, QT-03b, QT-04, QT-05, QT-07, QT-08, QT-21, QT-21a, QT-33, QT-44.1, QT-44.2, QT-44.5, QT-44.6, QT-44.8, QT-46. |
| Kết quả | Thông tin của mình được lưu. <br>Hoặc mật khẩu mới có hiệu lực. |
| Kết quả khi không thành công | Không lưu thay đổi. <br>Mật khẩu cũ vẫn dùng. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Trang Hồ sơ của tôi**

> Wireframe dưới đây còn theo bản v2.39: chưa có các nút "Đề nghị nhập", "Đề nghị đổi", "Đề nghị bỏ", "Rút đề nghị" và mục "Đề nghị đổi tài khoản nhận lương"; chú thích về người thấy mục "Đề nghị chờ tôi duyệt" cũng theo bản cũ. Phần này làm theo luồng chính bước 1, H1a, H1b và dòng Mô tả ngắn.

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Trưởng bộ phận QC ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Hồ sơ của tôi <b class="wf-n">1</b></h4>
      <span class="wf-actions"><button class="wf-b">Đổi mật khẩu</button></span>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Email</label><span class="wf-in ro">qc@mindra.vn</span></div>
      <div class="wf-f"><label>Họ và tên</label><span class="wf-in ro">Trưởng bộ phận QC</span></div>
      <div class="wf-f"><label>Số điện thoại</label><span class="wf-in">0912 345 678</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Pháp nhân mặc định</label><span class="wf-in sel">Mindra</span></div>
      <div class="wf-f full"><label>Lần đăng nhập gần nhất</label><span class="wf-in ro">08/01/2027 17:42</span></div>
    </div>
    <div class="wf-foot"><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
    <div class="wf-cols">
      <div class="wf-card">
        <h5>Hồ sơ nhân viên</h5>
        <table class="wf-t">
          <thead><tr><th>Pháp nhân</th><th>Phòng ban</th><th>Chức danh</th><th>Trưởng phòng của</th></tr></thead>
          <tbody>
            <tr><td>Mindra</td><td>Bộ phận QC</td><td>Trưởng bộ phận QC</td><td>Bộ phận QC</td></tr>
          </tbody>
        </table>
      </div>
      <div class="wf-card">
        <h5>Vai trò tại từng pháp nhân</h5>
        <table class="wf-t">
          <thead><tr><th>Pháp nhân</th><th>Vai trò</th><th>Ghi chú</th></tr></thead>
          <tbody>
            <tr><td>Mindra</td><td>Quản lý</td><td></td></tr>
            <tr><td>Mindra</td><td>Người lập phiếu</td><td></td></tr>
          </tbody>
        </table>
      </div>
    </div>
    <h5 class="wf-sec">Các phiên đang mở của mình</h5>
    <table class="wf-t">
      <thead><tr><th>Thiết bị</th><th>Địa chỉ IP</th><th>Thời điểm bắt đầu</th><th>Hết hạn chậm nhất</th><th></th></tr></thead>
      <tbody>
        <tr class="sel"><td>Máy tính</td><td>113.190.25.14</td><td>11/01/2027 08:30</td><td>11/01/2027 20:30</td><td>Phiên hiện tại</td></tr>
        <tr><td>Điện thoại</td><td>113.190.25.14</td><td>11/01/2027 08:40</td><td>11/01/2027 20:40</td><td><button class="wf-b">Kết thúc</button> <b class="wf-n">4</b></td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Tài khoản nhận lương tại Mindra</h5>
    <div class="wf-kv"><div><span>Ngân hàng</span><b>Vietcombank</b></div><div><span>Số tài khoản</span><b>*********6543</b></div><div><span>Tên chủ tài khoản</span><b>TRUONG BO PHAN QC</b></div></div>
    <h5 class="wf-sec">Dữ liệu cá nhân tại Mindra</h5>
    <div class="wf-kv"><div><span>Số CCCD</span><b>********2345</b></div><div><span>Mã số thuế cá nhân</span><b>******6789</b></div><div><span>Số sổ BHXH</span><b>******6789</b></div></div>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▴</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Menu tài khoản</b><span>Hồ sơ của tôi</span><span>Đề nghị chờ tôi duyệt (2)</span><span>Liên kết tài khoản Lark</span><span>Đăng xuất</span></div>
    <div class="wf-main"><p><small>Menu mở khi bấm vào tên ở góc phải trên cùng, ở mọi màn hình</small></p></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: Trưởng bộ phận QC của Mindra, ngày 11/01/2027, đăng nhập lúc 08:30; lần đăng nhập trước đó là 08/01/2027 17:42. Phần dữ liệu cá nhân và tài khoản nhận lương hiện số đã che, không có nút sửa. Khung thứ hai là menu tài khoản đang mở của Kế toán trưởng: số trong ngoặc là số đề nghị đổi tài khoản nhận lương đang chờ người này duyệt. Mục này chỉ hiện với người giữ vai trò Kế toán trưởng hoặc Tổng giám đốc; trưởng bộ phận QC không thấy mục này.</p>
```

**Luồng chính (xem hồ sơ)**

1. Hệ thống hiện trang "Hồ sơ của tôi": email, họ và tên, số điện thoại, pháp nhân mặc định, lần đăng nhập gần nhất (lần đăng nhập thành công trước lần đang dùng). **Phòng ban** và chức danh ở từng pháp nhân mình có hồ sơ nhân viên. **Vai trò** tại từng pháp nhân. Các phiên đang mở. Số CCCD, **mã số thuế** cá nhân, số sổ **BHXH** và tài khoản nhận lương ở từng pháp nhân mình có hồ sơ (chỉ xem, QT-21, QT-44.2). Số **CCCD**, mã số thuế cá nhân, số sổ BHXH và số tài khoản nhận lương hiện dạng che, chỉ 4 chữ số cuối (QT-21a). Muốn sửa hoặc xóa sớm **dữ liệu cá nhân** thì báo bộ phận Nhân sự (QT-21c); dưới phần "Dữ liệu cá nhân" hiện chữ xám "Muốn sửa, hãy báo bộ phận Nhân sự". Muốn nhập, đổi hoặc bỏ tài khoản nhận lương thì nhân viên tự bấm "Đề nghị nhập", "Đề nghị đổi" hoặc "Đề nghị bỏ" ở tiêu đề phần "Tài khoản nhận lương", rồi làm theo luồng gửi đề nghị ở 4.8 (QT-44.2). Tài khoản nhận lương được đặt hoặc đổi thì người dùng nhận **email bảo mật** (QT-44.8). Trang có thêm các thông tin chỉ xem sau:
   - Ô lần đăng nhập gần nhất: chưa có lần đăng nhập thành công nào trước lần đang dùng thì hiện "Chưa có". Lần đăng nhập bằng mật khẩu tạm tính là một lần đăng nhập thành công.
   - Bảng hồ sơ nhân viên có cột "Trưởng phòng của", ghi các phòng ban mình đang làm trưởng phòng (QT-17). Cột "Ngày nghỉ việc" chỉ hiện khi hồ sơ đã có ngày nghỉ việc.
   - Bảng vai trò có cột Ghi chú. Dòng vai trò Xem báo cáo ghi "Xem báo cáo: toàn bộ pháp nhân", như 4.10, bước 2.
   - Dòng "Người giữ quỹ của: Tiền mặt Hoàn Long" ở từng pháp nhân mình đang giữ quỹ (FIN-02 QT-80).
2. Người dùng sửa số điện thoại hoặc ô Pháp nhân mặc định. Ô này chỉ chọn trong các pháp nhân đang hoạt động mà mình có vai trò (QT-08), và có một lựa chọn trống ở đầu danh sách. Để trống rồi lưu thì hợp lệ: lần đăng nhập sau hệ thống vào pháp nhân đang hoạt động đầu tiên theo mã mà người đó có vai trò (QT-08 b), không hiện câu nào. Ô Pháp nhân mặc định có giá trị không còn hợp lệ thì hiện trống và không chặn việc lưu. Các thông tin khác chỉ xem.
3. Người dùng bấm "Lưu". Hệ thống kiểm tra số điện thoại theo Bảng 4.4 (bước H3a, H3b), lưu và hiện câu ở Bảng 3.6.
4. Người dùng bấm "Kết thúc" ở một phiên khác của mình để đăng xuất khỏi thiết bị đó (QT-33). Hệ thống hỏi "Kết thúc phiên trên Điện thoại, IP 113.190.25.14?". Xác nhận thì hệ thống kết thúc phiên đó, ghi nhật ký truy cập và hiện "Đã kết thúc phiên trên thiết bị đó. Nếu nghi lộ mật khẩu, hãy đổi mật khẩu để kết thúc mọi phiên".

**Luồng đổi mật khẩu**

1. Người dùng bấm "Đổi mật khẩu", nhập mật khẩu hiện tại, mật khẩu mới và nhập lại mật khẩu mới, rồi bấm "Lưu".
2. Hệ thống kiểm tra mật khẩu hiện tại và mật khẩu mới theo QT-03.
3. Hệ thống lưu mật khẩu mới, bỏ trạng thái phải đổi mật khẩu, ghi nhật ký truy cập, gửi email bảo mật cho chủ tài khoản (QT-46.5).
4. Hệ thống kết thúc mọi phiên của người dùng, kể cả phiên đang dùng (QT-07), hiện "Đã đổi mật khẩu. Hãy đăng nhập lại bằng mật khẩu mới" và đưa về màn hình đăng nhập.

**Luồng ngoại lệ**

Số 1a đến 2f theo bước của luồng đổi mật khẩu; số bắt đầu bằng H theo luồng xem hồ sơ.

1. 1a. Đang phải đổi mật khẩu mà người dùng mở màn hình khác: hệ thống đưa về màn hình đổi mật khẩu và hiện "Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu trước khi tiếp tục" (QT-04). Màn hình đổi mật khẩu lần đầu có nút "Đăng xuất" để thoát mà không đổi. Bấm nút này thì hệ thống kết thúc phiên và về màn hình đăng nhập, mật khẩu tạm giữ nguyên. Người dùng vẫn bị buộc đổi mật khẩu ở lần đăng nhập sau, miễn là mật khẩu tạm còn hạn; hết hạn thì xử lý như 4.1, bước 3e.
2. 2a. Mật khẩu hiện tại không khớp: hiện "Mật khẩu hiện tại không đúng. Hãy nhập lại", không lưu. Lần sai này được đếm vào số lần sai của QT-05, theo **địa chỉ IP** của phiên. Lần sai thứ 5 liên tiếp thì email bị **khóa tạm** với địa chỉ IP đó (4.1, bước 3b) và hiện "Tài khoản đang bị khóa tạm đến 09:20. Hãy thử lại sau". Phiên đang dùng và phiên trên thiết bị khác giữ nguyên, nhưng màn hình này bị chặn từ địa chỉ IP đó tới hết khóa tạm, không kiểm tra mật khẩu (QT-05).
3. H3a. Số điện thoại có ký tự khác chữ số và dấu cách, hoặc dài quá 30 ký tự: hiện "Số điện thoại không hợp lệ. Hãy chỉ nhập chữ số và dấu cách, tối đa 30 ký tự", không lưu.
4. H3b. Ô Pháp nhân mặc định có pháp nhân đang ngừng hoạt động, hoặc pháp nhân mà người dùng không có vai trò (yêu cầu vẫn gửi tới dù ô không cho chọn): hiện "Pháp nhân mặc định phải là pháp nhân đang hoạt động mà bạn có vai trò. Hãy chọn pháp nhân khác", không lưu (QT-08 c).
5. 2b. Mật khẩu mới không đạt QT-03: hiện "Mật khẩu chưa đạt yêu cầu. Hãy dùng từ 8 đến 128 ký tự, gồm cả chữ và số", không lưu. Mật khẩu mới nằm trong **danh sách mật khẩu phổ biến**: hiện "Mật khẩu này quá phổ biến, dễ bị đoán. Hãy chọn mật khẩu khác", không lưu.
6. 2c. Hai lần nhập mật khẩu mới khác nhau: hiện "Mật khẩu nhập lại không khớp. Hãy nhập lại", không lưu.
7. 2d. Mật khẩu mới trùng mật khẩu hiện tại: hiện "Mật khẩu mới trùng mật khẩu hiện tại. Hãy chọn mật khẩu khác", không lưu.
8. 2e. Bỏ trống một trong ba ô mật khẩu: đánh dấu đỏ ô trống, hiện "Chưa nhập Mật khẩu mới. Hãy nhập đủ ba ô mật khẩu", không lưu, không đếm vào số lần sai.
9. 2f. **Hỏi lại mật khẩu** trước một việc nhạy cảm (QT-03b) mà mật khẩu nhập không đúng: hiện "Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn", không lưu việc đang làm; lần sai được đếm như 2a, lần sai thứ 5 liên tiếp cũng xử lý như 2a. Cặp email và địa chỉ IP của phiên đang khóa tạm thì hộp hỏi lại không kiểm tra mật khẩu, hiện câu khóa tạm như 2a và không lưu việc đang làm (QT-05). Bỏ trống ô mật khẩu thì nút "Xác nhận" không bấm được. Hộp có nút "Xác nhận" và "Hủy"; bấm "Hủy" thì không lưu việc đang làm, giữ dữ liệu trên biểu mẫu.
10. H1a. Hồ sơ chưa có tài khoản nhận lương: phần tài khoản nhận lương hiện "Chưa có tài khoản nhận lương. Hãy bấm Đề nghị nhập và đính kèm giấy tờ ngân hàng", kèm nút "Đề nghị nhập" (QT-44.2). Pháp nhân ngừng hoạt động thì không có nút và câu thay bằng "Mindra đang ngừng hoạt động nên chưa gửi được đề nghị. Hãy chờ pháp nhân hoạt động lại" (QT-16.2 a). Trang không có ô sửa thẳng tài khoản nhận lương. Hai trường hợp thay câu này, chỉ hiện ngày, không hiện số:
   - Có đề nghị Chờ xác nhận: "Đề nghị nhập tài khoản nhận lương gửi ngày 02/01/2027 đang chờ xác nhận", kèm nút "Rút đề nghị" (QT-44.6).
   - Đề nghị gần nhất bị từ chối và chưa có đề nghị mới: "Đề nghị ngày 02/01/2027 bị từ chối. Lý do: Sai tên chủ tài khoản. Hãy gửi lại đề nghị", kèm nút "Đề nghị nhập".
11. H1b. Hồ sơ đã có tài khoản nhận lương: chưa có đề nghị Chờ xác nhận thì phần này có nút "Đề nghị đổi" và "Đề nghị bỏ". Có đề nghị đổi: dưới tài khoản đang dùng hiện câu như H1a. Đề nghị Chờ xác nhận thì câu là "Đề nghị đổi tài khoản nhận lương gửi ngày 02/01/2027 đang chờ xác nhận"; đề nghị bỏ thì chữ "đổi" thay bằng "bỏ". Đề nghị gần nhất bị từ chối và chưa có đề nghị mới thì câu như H1a, kèm hai nút "Đề nghị đổi" và "Đề nghị bỏ", không có nút "Đề nghị nhập". Pháp nhân ngừng hoạt động thì không có nút "Đề nghị đổi", "Đề nghị bỏ" và câu thay bằng câu ngừng hoạt động của H1a.
12. H1c. Người dùng không có hồ sơ nhân viên ở pháp nhân nào (ví dụ kiểm toán viên, 4.4): bảng Hồ sơ nhân viên hiện "Bạn chưa có hồ sơ nhân viên. Hãy liên hệ bộ phận Nhân sự nếu bạn là nhân viên của công ty"; phần Tài khoản nhận lương và Dữ liệu cá nhân không hiện.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận QC nhập mật khẩu mới dài 129 ký tự, có cả chữ và số | Bấm "Lưu" | Hiện câu đầu ở bước 2b, không đổi mật khẩu (QT-03) |
| 2 | Trưởng bộ phận QC mở "Hồ sơ của tôi". | Xem phần Dữ liệu cá nhân. | Thấy chữ xám "Muốn sửa, hãy báo bộ phận Nhân sự", không có nút xóa (QT-21c).<br>Không đổi dữ liệu, không gửi tin. |

**Bảng 4.2b Dữ liệu đổi mật khẩu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mật khẩu hiện tại | Hiện dạng dấu chấm | Chữ, tối đa 128 ký tự | Có | |
| 2 | Mật khẩu mới | Theo QT-03 | Chữ, từ 8 đến 128 ký tự, có cả chữ và số, không nằm trong danh sách mật khẩu phổ biến. | Có | |
| 3 | Nhập lại mật khẩu mới | Phải giống ô Mật khẩu mới | Như ô Mật khẩu mới | Có | |

