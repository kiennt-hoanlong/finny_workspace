# FIN-21 UC 4.10 Báo cáo ngoại lệ hằng tháng

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.10 Báo cáo ngoại lệ hằng tháng

| Mục | Nội dung |
| --- | --- |
| Tên use case | Báo cáo ngoại lệ hằng tháng |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Tổng giám đốc cần mỗi tháng nhận báo cáo ngoại lệ và xác nhận đã xem. Nhờ vậy rà được việc bất thường mà không phải tự lục nhật ký. |
| Tác nhân | Hệ thống, Tổng giám đốc; Kế toán trưởng chỉ xem phần xác nhận (5e) |
| Mô tả ngắn | Ngày đầu mỗi tháng, hệ thống lập báo cáo ngoại lệ của tháng trước cho từng công ty và gửi Tổng giám đốc. Tổng giám đốc đọc, rồi bấm xác nhận đã xem. |
| Điều kiện kích hoạt | Đến ngày đầu tháng (hệ thống lập báo cáo). Tổng giám đốc mở menu "Quản trị", mục "Báo cáo ngoại lệ". |
| Điều kiện trước | Tháng được báo cáo không trước tháng công ty bắt đầu dùng Finny (QT-39.1). Người xác nhận là người nhận theo QT-39.5. |
| Quy tắc áp dụng | QT-39.1 đến QT-39.8, QT-40 |
| Kết quả | Báo cáo của kỳ có người xác nhận đã xem, thời điểm xác nhận, ghi chú nếu có. |
| Kết quả khi không thành công | Lập báo cáo lỗi: hệ thống chạy bù ở lần chạy sau. Người không phải người nhận: không mở được báo cáo; riêng Kế toán trưởng của công ty chỉ mở được phần xác nhận (5e). |

**Wireframe: Báo cáo ngoại lệ tháng 01/2027 của Hoàn Long**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Tổng giám đốc Hoàn Long ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Báo cáo ngoại lệ</h4>
      <small>Quản trị › Báo cáo ngoại lệ</small>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Kỳ <b class="wf-n">3</b></th><th>Pháp nhân</th><th>Ngày lập</th><th>Tình trạng</th><th>Người xác nhận</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>01/2027</td><td>Hoàn Long</td><td>01/02/2027</td><td><span class="wf-chip warn">Chưa xác nhận đã xem</span></td><td></td></tr>
      </tbody>
    </table>
    <div class="wf-more">Các tháng sau hiện thêm ở đây, báo cáo chưa xác nhận ở trên; báo cáo đã xác nhận có nhãn "Đã xác nhận đã xem" và tên người xác nhận</div>
  </div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Tổng giám đốc Hoàn Long ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Báo cáo ngoại lệ tháng 01/2027 <span class="wf-chip warn">Chưa xác nhận đã xem</span></h4>
      <span class="wf-actions"><button class="wf-b">In</button> <b class="wf-n">4</b></span>
      <small>Quản trị › Báo cáo ngoại lệ · Lập lúc 01/02/2027 00:30 <b class="wf-n">1</b></small>
    </div>
    <h5 class="wf-sec">1. Quyền <b class="wf-n">4</b></h5>
    <table class="wf-t">
      <thead>
        <tr><th>Thời gian</th><th>Người làm</th><th>Việc đã làm</th><th>Bản ghi</th></tr>
      </thead>
      <tbody>
        <tr><td>07/01/2027 09:15</td><td>Quản trị viên</td><td>Gán vai trò</td><td>Vai trò Xem báo cáo cho trưởng bộ phận kinh doanh</td></tr>
        <tr><td>Kiêm nhiệm đang có</td><td>Kế toán trưởng</td><td>Kế toán trưởng Hoàn Long giữ quỹ</td><td>TM-HL, VCB-HL</td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">2. Sổ</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Thời gian</th><th>Người làm</th><th>Việc đã làm</th><th>Bản ghi</th></tr>
      </thead>
      <tbody>
        <tr><td>05/01/2027 08:40</td><td>Kế toán trưởng</td><td>Yêu cầu xác nhận đợt số dư đầu kỳ (Tổng giám đốc Hoàn Long xác nhận 10:15)</td><td>Đợt số dư đầu kỳ năm 2027</td></tr>
        <tr><td>21/01/2027 09:00</td><td>Kế toán trưởng</td><td>Bỏ ghi sổ</td><td>BT-2027-00012</td></tr>
        <tr><td>27/01/2027 14:10</td><td>Kế toán trưởng</td><td>Mở lại đợt số dư đầu kỳ</td><td>Đợt số dư đầu kỳ năm 2027</td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">4. Đối tác</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Thời gian</th><th>Người làm</th><th>Việc đã làm</th><th>Bản ghi</th></tr>
      </thead>
      <tbody>
        <tr><td>05/01/2027 11:20</td><td>Kế toán trưởng</td><td>Đối tác mới, nguồn Nhập Excel</td><td>DT00126 Công ty CP In Hoa Sen</td></tr>
        <tr><td>05/01/2027 11:20</td><td>Kế toán trưởng</td><td>Đối tác mới, nguồn Nhập Excel</td><td>DT00127 Nguyễn Văn Bình</td></tr>
        <tr><td>05/01/2027 11:35</td><td>Kế toán trưởng</td><td>Đối tác mới, nguồn Nhập Excel</td><td>DT00131 Cty Minh An</td></tr>
        <tr><td>12/01/2027 10:00</td><td>Kế toán trưởng</td><td>Gộp đối tác</td><td>DT00131 vào DT00125</td></tr>
        <tr><td>15/01/2027 14:00</td><td>Kế toán trưởng</td><td>Đổi mã đối tác (Tổng giám đốc Hoàn Long duyệt)</td><td>DT00126 thành DT00200</td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và các mục 3, 5 (Bảng 4.10)</div>
    <div class="wf-f full"><label>Ghi chú</label><span class="wf-in area ph">Ghi chú, yêu cầu giải trình; kế toán trưởng nhận tin Lark báo có ghi chú; không ghi số tiền</span> <b class="wf-n">5d</b></div>
    <div class="wf-foot"><button class="wf-b primary">Xác nhận đã xem</button> <b class="wf-n">5</b></div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Xác nhận đã xem báo cáo ngoại lệ tháng 01/2027?</h5>
  <p>Sau khi xác nhận không rút lại được</p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Xác nhận đã xem</button></div>
</div>
<p class="wf-cap">Trạng thái: khung đầu là danh sách báo cáo ngoại lệ Tổng giám đốc Hoàn Long thấy (bước 3), báo cáo chưa xác nhận ở trên. Khung sau: sau bước 4, Tổng giám đốc Hoàn Long mở báo cáo ngoại lệ tháng 01/2027 của Hoàn Long; hộp thoại là bước hỏi lại khi bấm "Xác nhận đã xem" ở bước 5.</p>
```

**Luồng chính**

1. Ngày đầu mỗi tháng, hệ thống lập báo cáo ngoại lệ của tháng vừa hết cho từng công ty, kể cả công ty đang ngừng hoạt động (QT-39.1). Hệ thống chụp lại nội dung báo cáo lúc lập; nội dung này không sửa được (QT-39.4).
2. Hệ thống gửi thông báo kiểm soát cho mọi người giữ **vai trò** Tổng giám đốc của công ty (QT-39.5).
3. Tổng giám đốc mở menu "Quản trị", mục "Báo cáo ngoại lệ". Màn hình liệt kê các báo cáo người này nhận theo QT-39.5, cột: Kỳ, Pháp nhân, Ngày lập, Tình trạng (nhãn "Chưa xác nhận đã xem" hoặc "Đã xác nhận đã xem"), Người xác nhận. Báo cáo chưa xác nhận ở trên. Bấm một dòng thì mở báo cáo của kỳ đó.
4. Báo cáo hiện các mục cố định theo Bảng 4.10. Mỗi mục liệt kê các sự kiện trong tháng: thời điểm, người làm, việc đã làm, **bản ghi**. Mục không có sự kiện ghi "Không có" (QT-39.3). Nút "In" tải bản PDF để in, gồm mọi mục, tình trạng xác nhận, người xác nhận, thời điểm, ghi chú. Nút này hiện với người xem được báo cáo (FIN-01 QT-29 f). Mỗi lần in, hệ thống ghi một dòng Xuất (QT-41).
5. Tổng giám đốc nhập ghi chú nếu muốn (không bắt buộc), bấm "Xác nhận đã xem". Hệ thống hỏi lại "Xác nhận đã xem báo cáo ngoại lệ tháng 01/2027? Sau khi xác nhận không rút lại được", với nút "Không" và nút "Xác nhận đã xem". Tổng giám đốc bấm "Xác nhận đã xem" trong hộp thoại. Hệ thống ghi người xác nhận, thời điểm, ghi chú, và ghi một **dòng nhật ký** Sửa trên báo cáo. Hệ thống hiện câu báo, ví dụ "Đã xác nhận đã xem báo cáo ngoại lệ tháng 01/2027" (QT-39.6). Kế toán trưởng của công ty nhận tin Lark nhóm Việc cần xử lý theo QT-39.7 f.

**Luồng ngoại lệ**

- 1a. Tháng trước tháng công ty bắt đầu dùng Finny, ví dụ tháng 12/2026 của Hoàn Long: không lập báo cáo (QT-39.1).
- 2a. Công ty không còn Tổng giám đốc đang hoạt động: hệ thống gửi báo cáo cho Tổng giám đốc của công ty kia trong nhóm. Người này mở và xác nhận đã xem báo cáo đó (QT-39.5, QT-36.1 b). Ví dụ: tài khoản Tổng giám đốc Hoàn Long bị khóa thì Giám đốc Mindra xác nhận báo cáo của Hoàn Long.
- 3a. Người không giữ vai trò Tổng giám đốc của công ty, và không làm thay ở 2a: mục "Báo cáo ngoại lệ" không hiện trên menu. Riêng Kế toán trưởng xem được phần xác nhận theo 5e. Mở bằng đường dẫn trực tiếp thì hiện "Bạn không phải người nhận báo cáo ngoại lệ của pháp nhân này nên không xem được. Hãy hỏi Tổng giám đốc nếu cần nội dung báo cáo".
- 4a. Báo cáo của tháng trước chưa được xác nhận đã xem: đầu báo cáo hiện thêm một dòng nhắc. Ví dụ: đầu báo cáo tháng 02/2027 hiện "Báo cáo ngoại lệ tháng 01/2027 chưa được xác nhận đã xem" (QT-39.8).
- 5a. Báo cáo đã được xác nhận: nút "Xác nhận đã xem" không hiện; báo cáo hiện người xác nhận, thời điểm và ghi chú. Không rút lại được việc xác nhận (QT-39.6).
- 5b. Báo cáo chưa được xác nhận: mỗi tuần một lần, hệ thống gửi lại thông báo kiểm soát nhắc Tổng giám đốc cho tới khi có người xác nhận (QT-39.8).
- 5c. Báo cáo của một kỳ chưa được xác nhận thì FIN-02 FIN_Danh muc ke toan không cho **khóa kỳ** đó, kể cả kỳ đầu tiên dùng Finny (QT-40). Ví dụ FIN-02 hiện "Báo cáo ngoại lệ kỳ 01/2027 của Mindra chưa được Tổng giám đốc xác nhận đã xem. Hãy nhờ Tổng giám đốc xác nhận rồi khóa kỳ".
- 5d. Tổng giám đốc có nhập ghi chú: hệ thống gửi tin Lark cho Kế toán trưởng của công ty, người nhận chọn theo FIN-04 QT-44. Tin theo mẫu ở QT-39.7, không kèm nội dung ghi chú, có đường dẫn tới phần xác nhận của báo cáo.
- 5e. Người giữ vai trò Kế toán trưởng tại công ty mở đường dẫn trong tin, hoặc mở mục "Báo cáo ngoại lệ" (với người này mục hiện trên menu). Màn hình chỉ hiện phần xác nhận của từng báo cáo: tháng, tình trạng, người xác nhận, thời điểm, ghi chú. Không hiện nội dung các mục, không có nút "Xác nhận đã xem", "In" (QT-39.7 e).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Báo cáo tháng 01/2027 của Hoàn Long đã lập. | Có yêu cầu sửa nội dung báo cáo gửi tới hệ thống không qua màn hình. | Hệ thống từ chối, nội dung giữ nguyên (QT-39.4). |
| 2 | Tháng 01/2027, Kế toán trưởng thêm một đối tác mới khi đang làm việc ở Mindra. | Giám đốc Mindra mở báo cáo tháng 01/2027 của Mindra. | Báo cáo Mindra không có mục Đối tác.<br>Đối tác mới hiện ở mục Đối tác của báo cáo Hoàn Long (QT-39.3). |
| 3 | Quản trị viên giữ vai trò Quản trị cùng Quản lý và Người lập phiếu ở Mindra (dữ liệu nạp sẵn). | Giám đốc Mindra mở báo cáo tháng 01/2027 của Mindra. | Mục Quyền liệt kê quản trị viên kiêm Quản lý, Người lập phiếu.<br>Báo cáo tháng 01/2027 của Hoàn Long không có dòng này. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 4 | Kế toán trưởng đang giữ quỹ của TM-HL và VCB-HL (dữ liệu nạp sẵn). | Tổng giám đốc Hoàn Long mở báo cáo tháng 01/2027 của Hoàn Long. | Mục Quyền có dòng kiêm nhiệm: Kế toán trưởng giữ quỹ TM-HL, VCB-HL. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 5 | Ngày 12/01/2027, quản trị viên cấp lại mật khẩu cho một nhân viên kinh doanh chỉ giữ vai trò Người lập phiếu. | Tổng giám đốc Hoàn Long mở báo cáo tháng 01/2027 của Hoàn Long. | Mục Quyền có dòng cấp lại mật khẩu đó.<br>Ngày 12/01/2027 Tổng giám đốc Hoàn Long không nhận tin ngay về việc này. |
| 6 | Tài khoản Kế toán trưởng bị khóa. Hoàn Long không còn ai đang hoạt động giữ vai trò Kế toán trưởng (tình huống kiểm thử). | Tổng giám đốc Hoàn Long xác nhận đã xem kèm ghi chú. | Tin Lark "Tổng giám đốc có ghi chú trên báo cáo tháng 01/2027 của Hoàn Long. Hãy mở Finny để xem" gửi Tổng giám đốc Hoàn Long (FIN-04 QT-44). QC kiểm thử dòng này cùng FIN-04 FIN_Ket noi he thong. |
| 7 | Tài khoản Tổng giám đốc Hoàn Long bị khóa, vai trò chưa gỡ. Báo cáo tháng 01/2027 của Hoàn Long chưa xác nhận. | Giám đốc Mindra mở mục "Báo cáo ngoại lệ", xác nhận đã xem báo cáo của Hoàn Long. | Giám đốc Mindra thấy và xác nhận được (2a). Kỳ 01/2027 của Hoàn Long đủ điều kiện báo cáo ngoại lệ để khóa kỳ (QT-40). |
| 8 | Tổng giám đốc Hoàn Long xác nhận báo cáo tháng 01/2027 của Hoàn Long kèm ghi chú "Giải trình lần bỏ ghi sổ BT-2027-00012". | Kế toán trưởng mở đường dẫn trong tin Lark. | Thấy phần xác nhận: tháng, người xác nhận, thời điểm, ghi chú. Không thấy nội dung các mục (5e). |

**Bảng 4.10 Các mục cố định của báo cáo ngoại lệ**

| STT | Mục | Nội dung | Ở Release 0 |
| ---: | --- | --- | --- |
| 1 | **Quyền** | Mọi việc ở FIN-01 Bảng 3.3b (FIN-01 QT-46.2), chia theo công ty như FIN-01 QT-46.3. Danh sách các trường hợp kiêm nhiệm đang có tại công ty gồm ba loại. Một: Kế toán hoặc Kế toán trưởng kiêm Thủ quỹ. Hai: người giữ vai trò Kế toán hoặc Kế toán trưởng đang giữ quỹ một nguồn tiền. Ba: quản trị viên kiêm Quản lý, Người lập phiếu (FIN-01 QT-36, QT-45.1). Tên vai trò có tên hiển thị khác tên gốc thì ghi kèm tên gốc (FIN-01 QT-24 d). | Có |
| 2 | Sổ | Kỳ và đợt: **mở lại kỳ**; **mở lại** **đợt số dư đầu kỳ**. Bút toán: **bỏ ghi sổ**; hủy; **bút toán** đảo hoặc điều chỉnh chênh lệch do người lập; bút toán lập tay vào tài khoản nhạy cảm. Bút toán ghi lùi ngày quá số ngày được lùi; bút toán dùng số chứng từ tự gõ (FIN-13 QT-10). Đối soát: dòng chênh lệch đối soát số dư, lần đánh dấu tay đã xử lý, lần tính lại số dư từ sổ (FIN-13 QT-76). Mọi yêu cầu xác nhận trong tháng, kể cả yêu cầu đã rút, bị từ chối hoặc hết hiệu lực (QT-37). Bút toán lập tay do chính người lập ghi sổ khi chỉ còn một người có quyền Ghi sổ (FIN-02 QT-68 a). Đổi lựa chọn chính sách kế toán, lựa chọn **kiểm soát nội bộ**, tham số kiểm soát, lựa chọn của Tổng giám đốc. Bỏ ghi sổ, hủy chỉ tính việc do người bấm, không tính việc hệ thống tự làm. **Sự cố sửa dữ liệu** kèm kết luận, người kết luận, người xác nhận (QT-33.1). Tệp: hủy tệp đã qua hạn lưu trữ, ghi số tệp, năm tài chính, số và ngày biên bản hủy, người hủy (QT-24). Gắn bản sao, biên bản vào chứng từ có tệp không đọc được (QT-18 g). Không thêm bước chờ Tổng giám đốc xác nhận cho việc hủy tệp; Tổng giám đốc xem lại sau qua báo cáo này. | Có |
| 3 | Tiền | Danh sách nguồn tiền kèm số dư cuối kỳ. Tạo, đổi người giữ quỹ, đổi mức tồn quỹ tối đa, ngừng dùng, dùng lại nguồn tiền (FIN-02 QT-85). Các sự kiện về thu chi, sao kê, đối soát ngân hàng. Từ Release 1, phần phiếu của FIN-05 FIN_He thong phieu gồm: mọi phiếu tạm ứng quá hạn ít nhất một ngày trong tháng (số phiếu, người nhận, ngày hoàn ứng, số ngày quá hạn, tình trạng cuối tháng); phiếu đã ghi sổ bị bỏ ghi sổ hoặc bị hủy; các lần đóng phần thừa, gia hạn hoàn ứng; phiếu quyết toán do kế toán ghi sổ cho chính mình; người giữ quỹ bấm Đã chi cho chính mình (FIN-05 QT-12 e, QT-14 b, QT-16 h, QT-20 e, QT-23 c). Từ Release 1, phần duyệt của FIN-06 FIN_Quy trinh duyet gồm: phiếu có bước Kế toán trưởng Bỏ qua vì kế toán trưởng là người lập hoặc người nhận tiền (số phiếu, người lập, người nhận, số tiền); phiếu có bước Tổng giám đốc do Tổng giám đốc công ty kia ký; lần chuyển người duyệt kèm lý do; lần đặt, kết thúc, xóa người duyệt thay; bước Chờ duyệt quá 7 ngày tại cuối tháng (FIN-06 QT-27). Từ Release 1, phần ngân quỹ của FIN-10 FIN_Ngan quy va nguon tien gồm: sao kê nhập tay; dòng sao kê Bỏ qua; dòng Lệch tài khoản nhận, kể cả dòng Tổng giám đốc đã bấm Đã xem; biên bản kiểm kê quỹ Hoàn tất có chênh lệch; phiếu chuyển tiền mà người giữ quỹ xác nhận đầu quỹ cũng là người lập hoặc người bấm Đã chuyển (FIN-10 QT-28 i). | Chỉ có danh sách nguồn tiền và các thay đổi nguồn tiền. Phần còn lại hiện khi **phân hệ** tiền phát hành |
| 4 | **Đối tác** | Chỉ ở báo cáo của Hoàn Long (QT-39.3). Đối tác mới, ghi rõ nguồn tạo, kể cả nguồn Đồng bộ. Tài khoản ngân hàng mới, kể cả tài khoản chuyển sang đối tác giữ lại khi gộp. Đổi tài khoản ngân hàng mặc định (FIN-03 QT-27.3, FIN-03 QT-32). Kể cả lần Finny tự chuyển mặc định khi tài khoản mặc định bị ngừng dùng hoặc xóa (FIN-03 QT-07). Gộp đối tác; đổi tên; các lần đổi mã đối tác. Mỗi lần đổi mã chỉ hiện một lần, ở báo cáo của tháng được duyệt, không hiện lại ở các tháng sau (FIN-03 QT-25). | Có |
| 5 | Danh mục | Dòng tỷ giá nguồn Nhập tay hoặc Nhập từ tệp, dòng tỷ giá sai đã được thay (FIN-02 QT-79 f). Chứng từ dùng tỷ giá gõ trên chứng từ, hoặc lệch quá ngưỡng phải ghi lý do (FIN-02 QT-54 e, g). Đổi mức kiểm soát lập tay của tài khoản; bỏ hoặc đặt lại khóa ghi sổ. Tài khoản riêng hoặc loại chứng từ thêm bằng "Vẫn lưu" khi chưa có quy chế. Đổi quy tắc đánh số và các dãy số đã đóng kèm số cuối. Thêm mức mới của tham số thuế, bảo hiểm, biểu thuế, kể cả mức thay mức sai. Đổi kết nối: tạo, đổi cấu hình, đổi khóa, đổi trạng thái, xóa kết nối; đổi hoặc xóa liên kết Lark của người dùng; khai kết nối Email lúc cài đặt (ở báo cáo tháng 01/2027). Thông báo kiểm soát gửi lỗi ở cả hai kênh Lark và email. Việc trên kết nối dùng chung và thông báo kiểm soát dùng chung hiện ở báo cáo của mọi công ty (FIN-04 QT-36 d). Đổi quy định bắt buộc tệp. Đổi dòng gắn tài khoản của chỉ tiêu báo cáo, tài khoản ngầm định, hạng mục chi phí, quy tắc chuyển tài khoản MISA. Đổi nhịp chuyển sổ sang MISA (FIN-20 FIN_Chuyen so MISA). | Có, trừ phần thuộc phân hệ chưa phát hành |
| 6 | Mua bán, công nợ | Các việc bất thường về đơn mua, hóa đơn, thanh toán, công nợ. | Chưa hiện |
| 7 | Lương, tài sản | Các việc bất thường về lương và tài sản. | Chưa hiện |
| 8 | Sổ MISA | Khác biệt giữa sổ Finny và sổ MISA; mở lại gói chuyển sổ MISA. | Chưa hiện |

Sự kiện xếp vào báo cáo theo thời điểm **thao tác**, không theo ngày hạch toán (QT-39.2).

