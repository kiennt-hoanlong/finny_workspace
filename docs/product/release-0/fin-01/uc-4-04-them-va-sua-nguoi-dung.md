# FIN-01 UC 4.4 Thêm và sửa người dùng

> Chép từ đặc tả FIN-01 v2.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-10. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây. Dòng 4 của Bảng 4.4 đã cập nhật theo bản BA ngày 2026-12-25 (repo `anhdt-mindra/finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 22596f2; TASK-1369); các phần khác còn theo v2.39.

### 4.4 Thêm và sửa người dùng

**Chuẩn tham chiếu:** **ISO/IEC 27001**, kiểm soát truy cập: cấp tài khoản khi vào làm (mục 2.3, thủ tục 2).

**Giống MISA:** **quản trị viên** thêm **người dùng**, hệ thống gửi thư mời qua email. Khác: Finny gửi **mật khẩu tạm** có hạn 24 giờ, người tạo không nhìn thấy.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm và sửa người dùng |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên cần thêm, sửa tài khoản và cấp lại **mật khẩu tạm**, để người mới có tài khoản làm việc và người quên mật khẩu vào lại được. Quản trị viên không biết mật khẩu của ai. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | **Quản trị viên**: **quyền** Tạo (thêm), quyền Sửa (sửa, cấp lại **mật khẩu tạm**) trên FIN-01 FIN_Quan tri va phan quyen (QT-31, QT-33). |
| Mô tả ngắn | Quản trị viên tạo tài khoản cho người mới, sửa thông tin **người dùng** và cấp lại mật khẩu tạm cho người quên mật khẩu. |
| Điều kiện kích hoạt | Người có quyền Xem trên FIN-01 chọn menu "Quản trị", mục "Người dùng". |
| Điều kiện trước | Người thao tác đã đăng nhập, đang làm việc ở một **pháp nhân** **đang hoạt động**, có quyền Xem trên FIN-01 ở đó. Thêm, sửa, cấp lại mật khẩu tạm cần giữ **vai trò** Quản trị ở đó (QT-31.3). |
| Quan hệ | Mở rộng: **Gán vai trò theo pháp nhân** (4.9). <br>Khóa và mở khóa người dùng (4.5). |
| Quy tắc áp dụng | QT-01 đến QT-05, QT-03b, QT-07, QT-19, QT-32, QT-33, QT-34, QT-46. |
| Kết quả | Tài khoản Đang hoạt động. <br>Chủ tài khoản nhận mật khẩu tạm qua email. |
| Kết quả khi không thành công | Không tạo, không sửa tài khoản. <br>Không gửi mật khẩu tạm. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Danh sách người dùng, biểu mẫu Thêm người dùng và thông báo đã gửi mật khẩu tạm**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span class="on">Người dùng</span><span>Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Người dùng</h4>
        <small>Tại Mindra</small>
        <span class="wf-actions"><button class="wf-b primary">Thêm người dùng</button> <b class="wf-n">1</b></span>
      </div>
      <div class="wf-row">
        <span class="wf-in">Tìm theo họ tên hoặc email</span>
        <span class="wf-in sel">Phòng ban: Tất cả</span>
        <span class="wf-in sel">Vai trò: Tất cả</span>
        <span class="wf-in sel">Trạng thái: Tất cả</span>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th>Họ và tên</th><th>Email</th><th>Phòng ban tại Mindra</th><th>Vai trò tại Mindra</th><th>Lần đăng nhập gần nhất</th><th>Trạng thái</th></tr>
        </thead>
        <tbody>
          <tr><td>Giám đốc Mindra</td><td>giamdoc@mindra.vn</td><td></td><td>Tổng giám đốc</td><td>05/01/2027 08:10</td><td><span class="wf-chip on">Đang hoạt động</span></td></tr>
          <tr><td>Kế toán trưởng</td><td>ketoantruong@hoanlong.vn</td><td></td><td>Kế toán, Kế toán trưởng</td><td>05/01/2027 09:00</td><td><span class="wf-chip on">Đang hoạt động</span></td></tr>
          <tr><td>Quản trị viên</td><td>quantri@mindra.vn</td><td></td><td>Quản trị</td><td>05/01/2027 07:45</td><td><span class="wf-chip on">Đang hoạt động</span></td></tr>
          <tr><td>Trưởng bộ phận nhân sự</td><td>nhansu@hoanlong.vn</td><td></td><td>Nhân sự</td><td>05/01/2027 10:30</td><td><span class="wf-chip on">Đang hoạt động</span></td></tr>
        </tbody>
      </table>
      <div class="wf-pager">1-4 / 4 ‹ ›</div>
    </div>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span class="on">Người dùng</span><span>Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head"><h4>Thêm người dùng <b class="wf-n">1</b></h4></div>
      <div class="wf-form">
        <div class="wf-f"><label>Email <i>*</i></label><span class="wf-in">qc@mindra.vn</span> <b class="wf-n">2</b></div>
        <div class="wf-f"><label>Họ và tên <i>*</i></label><span class="wf-in">Trưởng bộ phận QC</span></div>
        <div class="wf-f"><label>Số điện thoại</label><span class="wf-in">0912 345 678</span></div>
        <div class="wf-f"><label>Pháp nhân mặc định</label><span class="wf-in ro">Chọn sau khi gán vai trò</span></div>
      </div>
      <div class="wf-foot"><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Đã tạo tài khoản <b class="wf-n">5</b></h5>
  <p>Đã tạo tài khoản Trưởng bộ phận QC. Mật khẩu tạm đã gửi tới qc@mindra.vn, hạn dùng đến 14:00 06/01/2027.</p>
  <div class="wf-foot"><button class="wf-b primary">Gán vai trò</button> <b class="wf-n">6</b></div>
</div>
<p class="wf-cap">Trạng thái: khung đầu là danh sách người dùng tại Mindra lúc 13:55 ngày 05/01/2027, trước khi thêm trưởng bộ phận QC. Cột Trạng thái là nhãn: Đang hoạt động viền liền, Tạm khóa viền màu cảnh báo, Đã khóa viền nét đứt. Danh sách chia trang 50 dòng (Bảng 3.8). Danh sách Nhân viên ở 4.8 dùng cùng khung, nút Thêm nhân viên chỉ hiện với người giữ vai trò Nhân sự. Hai khung sau là luồng thêm mới, sau bước 5, lúc 14:00 cùng ngày; quản trị viên tạo tài khoản cho trưởng bộ phận QC.</p>
```

**Luồng chính (xem danh sách)**

1. Hệ thống hiện danh sách người dùng theo Bảng 3.8: **phòng ban** tại **pháp nhân đang làm việc** (theo QT-19, để trống nếu không có hồ sơ ở đây), **vai trò** tại pháp nhân đang làm việc, trạng thái (Đang hoạt động, Tạm khóa, Đã khóa).
2. Người xem tìm theo họ tên hoặc email ở ô tìm, lọc theo phòng ban, vai trò, trạng thái (Bảng 3.8). Nút "Thêm người dùng" ở góc phải, chỉ hiện với người có quyền Tạo trên FIN-01. Bấm một dòng thì mở trang chi tiết người dùng (4.5).

**Luồng thêm mới**

1. Quản trị viên bấm "Thêm người dùng". Hệ thống mở biểu mẫu theo Bảng 4.4. Biểu mẫu không có ô phòng ban (QT-19).
2. Quản trị viên nhập email, họ và tên, số điện thoại. Ô **pháp nhân mặc định** để trống. Ở lần gán vai trò đầu tiên, hệ thống tự điền pháp nhân của lần gán đó vào ô này (QT-08).
3. Quản trị viên bấm "Lưu". Hệ thống kiểm tra dữ liệu (các bước 3a đến 3d), báo mọi trường sai cùng một lần.
4. Hệ thống tạo tài khoản, gửi mật khẩu tạm theo QT-04, ghi **nhật ký truy cập**, và **gửi ngay** **thông báo kiểm soát** cho **Tổng giám đốc** của Hoàn Long (QT-02, Bảng 3.3a).
5. Hệ thống hiện "Đã tạo tài khoản Trưởng bộ phận QC. Mật khẩu tạm đã gửi tới qc@mindra.vn, hạn dùng đến 09:15 05/01/2027".
6. Quản trị viên bấm "Gán vai trò" để mở phần "Vai trò theo pháp nhân" của người dùng mới (4.9).

**Luồng sửa**

1. Quản trị viên mở chi tiết một người dùng, bấm "Sửa", đổi thông tin theo Bảng 4.4, bấm "Lưu". Đổi email của người khác thì hệ thống **hỏi lại mật khẩu** trước khi lưu (QT-03b).
2. Hệ thống kiểm tra như bước 3 của luồng thêm mới, lưu, ghi nhật ký truy cập và hiện câu ở Bảng 3.6. Có đổi email thì câu báo theo dòng "Sửa người dùng, có đổi email" của Bảng 3.6.
3. Email thay đổi thì hệ thống kết thúc mọi phiên của người được sửa (QT-07), xóa **khóa tạm** và số lần sai đang ghi (QT-05), và gửi **email bảo mật** tới cả địa chỉ cũ và mới (QT-46.5). Người đó còn mật khẩu tạm chưa hết hạn thì mật khẩu tạm cũ hết hiệu lực và mật khẩu tạm mới gửi tới địa chỉ mới (QT-04). Tài khoản Đã khóa vẫn đổi được email, để khôi phục tài khoản khi người đó mất hộp thư cũ. Không gửi mật khẩu tạm, mở khóa sau đó thì gửi tới địa chỉ mới (Bảng 3.7). Người được sửa đang giữ một trong bảy vai trò ở Bảng 3.3a (**Tổng giám đốc**, Quản trị, Kế toán, **Kế toán trưởng**, **Nhân sự**, Xem báo cáo, **Thủ quỹ**) thì hệ thống gửi ngay **thông báo kiểm soát** theo Bảng 3.3a (ví dụ: đổi email của trưởng bộ phận nhân sự, Nhân sự ở cả hai pháp nhân, thì Tổng giám đốc Hoàn Long và Giám đốc Mindra mỗi người nhận một tin), không gửi cho chính người được đổi email (QT-46.7).

**Luồng cấp lại mật khẩu tạm**

1. Quản trị viên bấm "Cấp mật khẩu tạm" ở trang chi tiết. Hệ thống hỏi "Cấp mật khẩu tạm mới cho Trưởng bộ phận QC? Mật khẩu tạm gửi tới qc@mindra.vn và mọi phiên của người này kết thúc". Quản trị viên xác nhận và nhập lại mật khẩu của mình (QT-03b).
2. Hệ thống gửi mật khẩu tạm mới theo QT-04, gỡ **khóa tạm** nếu có, đặt số lần sai về 0, kết thúc mọi phiên của người đó (QT-07), ghi nhật ký truy cập. Người được cấp lại đang giữ một trong bảy vai trò ở danh sách Gửi ngay thì Tổng giám đốc nhận ngay thông báo kiểm soát. Đang giữ vai trò Tổng giám đốc thì Tổng giám đốc kia nhận (QT-04, Bảng 3.3a).
3. Hệ thống hiện "Đã gửi mật khẩu tạm mới tới qc@mindra.vn, hạn dùng đến 09:15 05/01/2027".

**Luồng ngoại lệ**

Số 3a đến 3d theo bước của luồng thêm mới, cũng dùng cho luồng sửa; số C1a theo luồng cấp lại mật khẩu tạm.

1. 3a. Thiếu email hoặc họ và tên: đánh dấu đỏ trường thiếu, hiện "Chưa nhập Họ và tên. Hãy nhập đủ các trường bắt buộc", không lưu.
2. 3b. Email sai định dạng hoặc dài quá 254 ký tự: hiện "Email không hợp lệ. Hãy kiểm tra lại", không lưu.
3. 3c. Email đã có tài khoản, kể cả tài khoản Đã khóa: hiện "Email này đã có tài khoản. Hãy dùng tài khoản đó" kèm liên kết mở tài khoản đó, không lưu (QT-01).
4. 3d. Số điện thoại có ký tự khác chữ số và dấu cách, hoặc dài quá 30 ký tự: hiện "Số điện thoại không hợp lệ. Hãy chỉ nhập chữ số và dấu cách, tối đa 30 ký tự", không lưu.
5. C1a. Tài khoản Đã khóa: không có nút "Cấp mật khẩu tạm"; mở khóa thì đã có mật khẩu tạm mới (4.5).
6. C1b. Người thao tác không có quyền Sửa trên FIN-01: không có nút "Sửa", "Cấp mật khẩu tạm" (QT-31.3).
7. 3e. Luồng sửa, đổi email của người đang giữ vai trò Tổng giám đốc, Kế toán trưởng hoặc Kế toán: ô Email chỉ xem, hiện "Email của người giữ vai trò này chỉ đổi được theo văn bản của Tổng giám đốc. Hãy gửi văn bản cho đội phát triển" (QT-04, QT-48a).
8. C1c. Quản trị viên mở trang tài khoản của chính mình: không có nút "Cấp mật khẩu tạm". Người đó tự đổi mật khẩu ở 4.2, quên mật khẩu thì nhờ quản trị viên khác, không còn ai thì theo QT-48.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận kinh doanh có vai trò ở cả Hoàn Long và Mindra | Quản trị viên mở danh sách người dùng ở Hoàn Long, rồi ở Mindra | Hai nơi hiện cùng một tài khoản, cùng một email.<br>Biểu mẫu không có ô chọn công ty để tạo tài khoản riêng (QT-02) |
| 2 | Tổng giám đốc Hoàn Long chỉ giữ vai trò Tổng giám đốc, có quyền Xem trên FIN-01 | Mở danh sách và trang chi tiết người dùng | Chỉ xem được.<br>Không có nút "Thêm người dùng", "Sửa", "Cấp mật khẩu tạm", "Khóa tài khoản" (QT-31.3) |
| 3 | Giả định Tổng giám đốc Hoàn Long cần một kiểm toán viên xem báo cáo của Hoàn Long (email, họ tên giả) | Quản trị viên tạo tài khoản thường cho kiểm toán viên, gán vai trò Xem báo cáo tại Hoàn Long | Tổng giám đốc Hoàn Long nhận ngay thông báo kiểm soát về tài khoản mới và về lần gán.<br>Tài khoản hiện ở dòng cần chú ý của 4.12, vì có vai trò mà không nối hồ sơ nhân viên.<br>Kiểm toán xong, quản trị viên khóa tay ở 4.5 (QT-02) |
| 4 | Giả định trưởng bộ phận kinh doanh được gán thêm vai trò Quản trị tại Hoàn Long. Hai người cùng mở trang của trưởng bộ phận QC; trưởng bộ phận kinh doanh lưu trước | Quản trị viên bấm "Lưu" | Hiện "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang".<br>Hệ thống không lưu gì (mục 6, dòng 7) |

**Bảng 4.4 Dữ liệu nhập của người dùng**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Email | Tên đăng nhập (QT-01) | Chữ, tối đa 254 ký tự, dạng email. | Có | qc@mindra.vn |
| 2 | Họ và tên | Hiện trên **chứng từ**, **lượt duyệt**, nhật ký truy cập. <br>Hồ sơ nhân viên đã nối tài khoản luôn lấy họ tên này (QT-21l). <br>Đổi họ tên chỉ đổi chỗ hiện tên hiện tại (danh sách, hồ sơ đã nối, ô chọn người). Chứng từ, lượt duyệt, dòng nhật ký đã ghi giữ họ tên lúc ghi. | Chữ, tối đa 200 ký tự | Có | Trưởng bộ phận QC |
| 3 | Số điện thoại | Để liên hệ. <br>Chủ tài khoản tự sửa được ở "Hồ sơ của tôi" | Chữ số và dấu cách, tối đa 30 ký tự. | Không | 0912 345 678 |
| 4 | Pháp nhân mặc định | **Pháp nhân** chọn sẵn khi đăng nhập (QT-08). <br>Để trống khi thêm; ở lần gán vai trò đầu tiên hệ thống tự điền pháp nhân của lần gán đó. Chỉ chọn trong các pháp nhân đang hoạt động mà người đó có vai trò. Người dùng đổi được ở Hồ sơ của tôi, quản trị viên đổi được ở biểu mẫu Sửa. <br>Ô không bắt buộc: bỏ chọn (để trống) rồi lưu thì hợp lệ; lần đăng nhập sau hệ thống vào pháp nhân đang hoạt động đầu tiên theo mã mà người đó có vai trò (QT-08 b), không hiện câu nào. | Chọn từ danh sách pháp nhân; đầu danh sách có một lựa chọn trống. | Không | Mindra |

