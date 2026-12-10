# FIN-21 UC 4.11 Xử lý sự cố sửa dữ liệu

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.11 Xử lý sự cố sửa dữ liệu

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xử lý sự cố sửa dữ liệu |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Tổng giám đốc cần công ty bị chặn khóa kỳ khi sổ hoặc nhật ký bị sửa ngoài Finny. Chặn giữ tới khi Kế toán trưởng giải thích được và Tổng giám đốc đồng ý, để không khóa sổ trên số liệu chưa ai giải thích. |
| Tác nhân | Hệ thống mở sự cố và gỡ chặn. Kế toán trưởng của công ty ghi kết luận. Tổng giám đốc của công ty xác nhận hoặc trả lại. Hai người này gọi theo **vai trò**, không theo **quyền**. |
| Mô tả ngắn | So mã kiểm tra hằng đêm thấy sổ hoặc nhật ký bị sửa ngoài Finny thì hệ thống mở một **sự cố sửa dữ liệu**. Công ty bị chặn **khóa kỳ** và chặn tính lại số dư từ sổ. Đội phát triển điều tra, Kế toán trưởng ghi kết luận, rồi Tổng giám đốc xác nhận. Khi đó hệ thống gỡ chặn và lấy dữ liệu hiện tại làm mốc kiểm tra mới. |
| Điều kiện kích hoạt | Lần kiểm hằng đêm thấy lệch (QT-33 c, FIN-13 QT-31 f). Người dùng mở menu "Quản trị", mục "Sự cố sửa dữ liệu", hoặc mở từ đường dẫn trong thông báo. |
| Điều kiện trước | Công ty đang hoạt động. Người dùng đang hoạt động, giữ vai trò Kế toán trưởng hoặc Tổng giám đốc tại công ty của sự cố. Công ty không còn Tổng giám đốc đang hoạt động thì Tổng giám đốc của công ty kia trong nhóm làm thay (QT-33.1 c, QT-36.1 b). Tổng giám đốc Hoàn Long xem được sự cố của Mindra, chỉ xem (QT-33.1 f). Người khác không mở được (ngoại lệ 2d). |
| Quy tắc áp dụng | QT-33, QT-33.1, QT-36.1 |
| Quan hệ | Quy tắc ở phân hệ khác: FIN-13 QT-31, FIN-13 QT-76, FIN-02 QT-66. |
| Kết quả | Sự cố Đã giải quyết; công ty hết bị chặn khóa kỳ và tính lại số dư từ sổ; nhật ký ghi từng bước. |
| Kết quả khi không thành công | Sự cố giữ trạng thái cũ, chặn vẫn còn; hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Sự cố sửa dữ liệu của Mindra**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head"><h4>Sự cố sửa dữ liệu</h4><small>Quản trị › Sự cố sửa dữ liệu</small></div>
    <table class="wf-t">
      <thead>
        <tr><th>Pháp nhân <b class="wf-n">1</b></th><th>Loại kiểm</th><th>Ngày phát hiện</th><th>Trạng thái</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>Mindra</td><td>Lệch mã kiểm tra bút toán</td><td>10/02/2027</td><td><span class="wf-chip warn">Đang mở</span></td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <div class="wf-form">
        <div class="wf-f"><label>Bản ghi và kỳ bị lệch</label><span class="wf-in ro">BT-2027-00031, kỳ 01/2027</span></div>
        <div class="wf-f full"><label>Kết luận của kế toán trưởng <i>*</i></label><span class="wf-in area">Đội phát triển chạy sửa dữ liệu ngày 10/02 làm đổi ngày ghi sổ của BT-2027-00031; đã trả lại đúng giá trị cũ</span> <b class="wf-n">2</b></div>
      </div>
      <div class="wf-foot"><button class="wf-b primary">Lưu kết luận</button></div>
    </div>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Giám đốc Mindra ▾</span></div>
  <div class="wf-main">
    <div class="wf-head"><h4>Sự cố sửa dữ liệu: lệch mã kiểm tra bút toán kỳ 01/2027 <span class="wf-chip warn">Đã kết luận</span></h4><small>Quản trị › Sự cố sửa dữ liệu</small></div>
    <div class="wf-msg warn">Mindra đang bị chặn khóa kỳ và tính lại số dư từ sổ cho tới khi sự cố được giải quyết <b class="wf-n">1</b></div>
    <div class="wf-card">
      <div class="wf-form">
        <div class="wf-f"><label>Phát hiện lúc</label><span class="wf-in ro">10/02/2027 23:10</span></div>
        <div class="wf-f"><label>Loại kiểm</label><span class="wf-in ro">Lệch mã kiểm tra bút toán</span></div>
        <div class="wf-f"><label>Bản ghi và kỳ bị lệch</label><span class="wf-in ro">BT-2027-00031, kỳ 01/2027</span></div>
        <div class="wf-f full"><label>Kết luận của kế toán trưởng</label><span class="wf-in area ro">Đội phát triển chạy sửa dữ liệu ngày 10/02 làm đổi ngày ghi sổ của BT-2027-00031; đã trả lại đúng giá trị cũ</span> <b class="wf-n">2</b></div>
        <div class="wf-f"><label>Người kết luận</label><span class="wf-in ro">Kế toán trưởng, 12/02/2027 09:30</span></div>
        <div class="wf-f full"><label>Ý kiến trả lại</label><span class="wf-in area ph">Bắt buộc khi trả lại</span></div>
      </div>
      <div class="wf-foot"><button class="wf-b">Trả lại</button> <b class="wf-n">3a</b><button class="wf-b primary">Xác nhận kết luận</button> <b class="wf-n">3</b></div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Xác nhận kết luận?</h5>
  <p>Sự cố chuyển Đã giải quyết và công ty được khóa kỳ trở lại</p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Xác nhận kết luận</button></div>
</div>
<p class="wf-cap">Trạng thái: khung đầu là danh sách sự cố và sự cố Đang mở nhìn từ Kế toán trưởng ở bước 2, ngày 12/02/2027 trước khi bấm "Lưu kết luận". Khung sau: sau bước 2, Giám đốc Mindra mở sự cố để xác nhận ở bước 3; hộp thoại là bước hỏi lại.</p>
```

**Luồng chính**

1. Lần kiểm hằng đêm thấy lệch. Hệ thống mở sự cố Đang mở cho công ty; chuỗi nhật ký lệch thì mở cho mọi công ty (QT-33.1 a). Hệ thống gửi thông báo kiểm soát như QT-33 c, FIN-13 QT-31 f. Hệ thống chặn khóa kỳ và tính lại số dư từ sổ của công ty (QT-33.1 b).<br>Màn hình "Sự cố sửa dữ liệu" liệt kê sự cố của công ty đang làm việc, cột: Pháp nhân, Loại kiểm, Ngày phát hiện, Trạng thái. Sự cố chưa giải quyết ở trên. Tổng giám đốc Hoàn Long đang làm việc ở Hoàn Long thì thấy thêm sự cố của Mindra. Các sự cố này mở ở chế độ chỉ xem, trừ khi làm thay (QT-33.1 f). Bấm một dòng thì mở sự cố.
2. Đội phát triển điều tra bên ngoài Finny. Kế toán trưởng của công ty mở sự cố. Màn hình hiện ô Kết luận nhập được, nút "Lưu kết luận", và ý kiến trả lại lần trước nếu có. Kế toán trưởng nhập kết luận và bấm "Lưu kết luận". Sự cố chuyển Đã kết luận, ghi người kết luận và thời điểm; Tổng giám đốc nhận thông báo kiểm soát (QT-33.1 c, d). Quản trị viên nhận tin khi mở sự cố theo QT-33 c hoặc FIN-13 QT-31 f; tin này không có số bút toán, không có nội dung dòng nhật ký. Đội phát triển cần số bút toán hay số thứ tự dòng thì Tổng giám đốc hoặc Kế toán trưởng chuyển ngoài Finny.
3. Tổng giám đốc của công ty mở sự cố, đọc kết luận, bấm "Xác nhận kết luận". Hệ thống hỏi lại "Xác nhận kết luận? Sự cố chuyển Đã giải quyết và công ty được khóa kỳ trở lại", với nút "Không" và nút "Xác nhận kết luận". Tổng giám đốc bấm "Xác nhận kết luận" trong hộp thoại. Hệ thống kiểm người xác nhận khác người kết luận, chuyển sự cố sang Đã giải quyết, ghi người xác nhận và thời điểm.
4. Hệ thống gỡ chặn và ghi nhật ký. Hệ thống lấy dữ liệu đang lưu làm mốc cho lần kiểm sau và ghi chú mốc trên sự cố; với loại lệch chuỗi nhật ký thì theo QT-33.1 c bước 4. Tổng giám đốc nhận thông báo kiểm soát; Kế toán trưởng nhận tin Lark nhóm Việc cần xử lý (QT-33.1 c, d). Hệ thống hiện câu báo, ví dụ "Đã giải quyết sự cố sửa dữ liệu của Mindra".

**Luồng ngoại lệ**

- 1a. Lần kiểm sau vẫn lệch cùng loại khi sự cố chưa giải quyết: không mở sự cố mới (QT-33.1 a).
- 2a. Lưu kết luận để trống: hiện "Chưa có kết luận. Hãy nhập nguyên nhân và cách đã khắc phục", không lưu.
- 2b. Tổng giám đốc mở sự cố: không có ô kết luận và nút "Lưu kết luận".
- 2c. Pháp nhân của sự cố đang ngừng hoạt động: hiện "Pháp nhân đang ngừng hoạt động. Hãy chờ pháp nhân hoạt động lại", không có nút "Lưu kết luận", "Xác nhận kết luận", "Trả lại" (FIN-01 QT-16).
- 2d. Người không giữ vai trò Kế toán trưởng hay Tổng giám đốc tại công ty, trừ trường hợp ở QT-33.1 f: mục "Sự cố sửa dữ liệu" không hiện trên menu. Mở bằng đường dẫn thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" và ghi một dòng Bị từ chối.
- 3a. Tổng giám đốc không đồng ý: nhập ý kiến và bấm "Trả lại"; sự cố về Đang mở, Kế toán trưởng nhận tin Lark (QT-33.1 c, d). Ý kiến để trống: hiện "Chưa có ý kiến trả lại. Hãy nhập lý do không đồng ý", không trả lại.
- 3b. Người bấm xác nhận cũng là người kết luận, ví dụ một người giữ cả hai vai trò Kế toán trưởng và Tổng giám đốc tại công ty. Hệ thống hiện "Người xác nhận phải khác người kết luận. Hãy nhờ người khác kết luận lại", không xác nhận.
- 3c. Sự cố đã Đã giải quyết: không còn nút nào, không sửa, không xóa (QT-33.1 e).
- 3d. Tổng giám đốc Hoàn Long mở sự cố của Mindra, khi Mindra có Tổng giám đốc đang hoạt động: chỉ xem kết luận và lịch sử. Không có ô ý kiến trả lại, không có nút "Xác nhận kết luận", "Trả lại" (QT-33.1 f).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Mindra có sự cố sửa dữ liệu chưa giải quyết. Hoàn Long không có sự cố, các điều kiện khóa kỳ khác đã đạt. | Kế toán trưởng khóa kỳ 01/2027 của Hoàn Long, rồi bấm "Tính lại số dư từ sổ" của Hoàn Long. | Cả hai việc làm được ở Hoàn Long; chỉ Mindra bị chặn. QC kiểm thử dòng này cùng FIN-02 FIN_Danh muc ke toan và FIN-13 FIN_But toan va so cai. |
| 2 | Mindra có sự cố Đã kết luận, Giám đốc Mindra đang giữ vai trò Tổng giám đốc ở Mindra. Tổng giám đốc Hoàn Long không giữ vai trò nào ở Mindra. | Tổng giám đốc Hoàn Long mở sự cố của Mindra. | Thấy sự cố và kết luận, chỉ xem. Không có nút "Xác nhận kết luận", "Trả lại" (QT-33.1 f). |
| 3 | Đêm 18/11/2027 chuỗi nhật ký lệch từ dòng số 10245; hệ thống mở hai sự cố lệch chuỗi nhật ký, một cho Hoàn Long, một cho Mindra. Ngày 23/11 sự cố của Mindra được giải quyết. | Đêm 24/11 lần kiểm vẫn thấy lệch ở dòng số 10245. Ngày 11/12 sự cố của Hoàn Long được giải quyết. | Đêm 24/11 Mindra không có sự cố mới, không ai nhận lại tin. Hệ thống chỉ lấy mốc mới cho chuỗi sau ngày 11/12 (QT-33.1 c bước 4). |
| 4 | Tài khoản Tổng giám đốc Hoàn Long bị khóa, vai trò chưa gỡ. Hoàn Long có sự cố Đã kết luận. | Giám đốc Mindra mở sự cố của Hoàn Long. | Có đủ nút "Xác nhận kết luận", "Trả lại"; xác nhận xong thì Hoàn Long khóa kỳ được trở lại (QT-33.1 c). |
| 5 | Kế toán (không giữ vai trò Kế toán trưởng) ở Hoàn Long. | Tìm mục "Sự cố sửa dữ liệu", rồi mở thẳng đường dẫn một sự cố. | Mục không hiện trên menu. Mở đường dẫn thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên", nhật ký có một dòng Bị từ chối (2d). |

**Bảng 4.11 Dữ liệu sự cố sửa dữ liệu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Pháp nhân của sự cố. | Chọn sẵn | Có, hệ thống ghi | Mindra |
| 2 | Loại kiểm | Lệch mã kiểm tra bút toán, Lệch mã kiểm tra sổ, Nhảy số bút toán, Lệch chuỗi nhật ký. | Một trong bốn giá trị. | Có, hệ thống ghi | Lệch mã kiểm tra sổ |
| 3 | Trạng thái | Đang mở, Đã kết luận, Đã giải quyết. | Một trong ba giá trị. | Có, hệ thống ghi | Đã kết luận |
| 4 | Kết luận | Nguyên nhân và cách đã khắc phục. | Văn bản | Có khi kết luận | Đội phát triển chạy sửa dữ liệu ngày 10/02 |
| 5 | Người kết luận, thời điểm kết luận. | Hệ thống ghi | dd/mm/yyyy hh:mm | Có khi kết luận | Kế toán trưởng, 12/02/2027 09:30 |
| 6 | Ý kiến trả lại | Lý do Tổng giám đốc không đồng ý. | Văn bản | Có khi trả lại | |
| 7 | Người xác nhận, thời điểm xác nhận. | Hệ thống ghi | dd/mm/yyyy hh:mm | Có khi giải quyết | Giám đốc Mindra, 12/02/2027 14:05 |
| 8 | Ghi chú mốc | Mốc kiểm tra mới hệ thống lấy khi giải quyết. Với nhảy số, ghi thêm các số còn thiếu. | Văn bản, hệ thống ghi. | Có khi giải quyết | Mốc mới từ dữ liệu lúc 12/02/2027 14:05 |
| 9 | Bản ghi và kỳ bị lệch | Số bút toán lệch mã, kỳ lệch mã sổ, hoặc số bút toán bị thiếu. Với loại lệch chuỗi nhật ký, trường này ghi dòng đầu tiên bị lệch, hoặc khoảng số thứ tự bị đứt. Dòng được ghi bằng số thứ tự, thời điểm, thao tác, loại đối tượng, bản ghi bị tác động. Kèm nút "Mở dòng nhật ký" cho người có quyền Xem trên FIN-21. Hệ thống ghi khi mở sự cố; người xem được sự cố thấy trường này. | Văn bản, hệ thống ghi. | Có, hệ thống ghi | BT-2027-00031, kỳ 01/2027; dòng số 10245, 06/01/2027 08:05, Sửa, Đối tác, DT00125 |

**Biểu đồ hoạt động: Xử lý sự cố sửa dữ liệu**

```mermaid
flowchart TD
    A([Kiểm hằng đêm thấy lệch]) --> B[Mở sự cố Đang mở, chặn khóa kỳ và tính lại số dư]
    B --> C[Đội phát triển điều tra]
    C --> D[Kế toán trưởng ghi kết luận, sự cố Đã kết luận]
    D --> E{Tổng giám đốc đồng ý?}
    E -- Không --> F[Ghi ý kiến trả lại, sự cố về Đang mở] --> D
    E -- Có --> G[Sự cố Đã giải quyết, gỡ chặn, ghi nhật ký]
    G --> H[Lấy dữ liệu hiện tại làm mốc kiểm tra mới] --> Z([Kết thúc])
```

