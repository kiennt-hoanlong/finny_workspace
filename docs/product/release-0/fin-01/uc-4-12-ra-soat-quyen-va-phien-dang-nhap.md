# FIN-01 UC 4.12 Rà soát quyền và phiên đăng nhập

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.12 Rà soát quyền và phiên đăng nhập

**Chuẩn tham chiếu:** **ISO/IEC 27001** và **COSO**, rà soát **quyền** định kỳ (mục 2.3, thủ tục 8).

**Khác MISA:** **MISA** có nhật ký truy cập nhưng không có màn hình rà soát quyền. Finny có màn hình này để xem khi cần; việc rà định kỳ do **Tổng giám đốc** làm trên **báo cáo ngoại lệ hằng tháng** (QT-46).

| Mục | Nội dung |
| --- | --- |
| Tên use case | Rà soát quyền và phiên đăng nhập |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Quản trị viên và Tổng giám đốc cần xem ai giữ vai trò gì ở công ty nào, kèm các dòng cần chú ý, để rà soát định kỳ và phát hiện quyền thừa. Quản trị viên cần xem và kết thúc phiên đáng ngờ, để xử lý kịp khi nghi tài khoản bị lộ. |
| Tác nhân | Người có **quyền** Xem trên FIN-01 FIN_Quan tri va phan quyen (xem). <br>**quản trị viên**, quyền Sửa (kết thúc phiên của người khác, QT-33). |
| Mô tả ngắn | Xem ai giữ **vai trò** gì ở **pháp nhân** nào, các dòng cần chú ý, các phiên đang mở và các **lượt đăng nhập**. <br>Kết thúc phiên đáng ngờ. |
| Điều kiện kích hoạt | Người có quyền Xem trên FIN-01 chọn menu "Quản trị", mục "Rà soát quyền" hoặc "Phiên đăng nhập". |
| Điều kiện trước | Người thao tác đã đăng nhập, có quyền Xem trên FIN-01 tại **pháp nhân đang làm việc**. Kết thúc phiên cần pháp nhân đó **đang hoạt động**; pháp nhân ngừng hoạt động thì chỉ xem (QT-16.2). |
| Quy tắc áp dụng | QT-02, QT-06, QT-07, QT-10, QT-27, QT-29, QT-33, QT-34, QT-36, QT-36c, QT-43, QT-45.1, QT-46, QT-49. |
| Kết quả | Danh sách rà soát đúng với dữ liệu hiện tại. <br>Phiên bị kết thúc mất hiệu lực ngay. |
| Kết quả khi không thành công | Phiên được chọn vẫn mở. <br>Danh sách không đổi. |

**Wireframe: Màn hình Rà soát quyền**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span>Người dùng</span><span>Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span class="on">Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Rà soát quyền <b class="wf-n">1</b></h4>
        <span class="wf-actions"><button class="wf-b">In</button> <b class="wf-n">5</b></span>
      </div>
      <div class="wf-row">
        <span class="wf-in sel">Pháp nhân: Tất cả</span>
        <span class="wf-in sel">Vai trò: Tất cả</span>
        <span class="wf-in sel">Trạng thái tài khoản: Đã khóa</span>
        <span class="wf-chk on">Chỉ hiện dòng cần chú ý</span> <b class="wf-n">2</b>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th>Người dùng</th><th>Trạng thái tài khoản</th><th>Pháp nhân</th><th>Vai trò</th><th>Người gán</th><th>Ngày gán</th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>Trưởng bộ phận QC <b class="wf-n">4</b></td><td><span class="wf-chip off">Đã khóa</span><br><small>Nhân viên Đã nghỉ việc còn vai trò</small> <b class="wf-n">3</b></td><td>Mindra</td><td>Người lập phiếu</td><td>Quản trị viên</td><td>05/01/2027</td></tr>
          <tr><td>Trưởng bộ phận QC</td><td><span class="wf-chip off">Đã khóa</span><br><small>Nhân viên Đã nghỉ việc còn vai trò</small></td><td>Mindra</td><td>Quản lý</td><td>Quản trị viên</td><td>05/01/2027</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3, ngày 21/01/2027. Trưởng bộ phận QC nghỉ việc, hệ thống đã tự khóa tài khoản (QT-43) nhưng người này còn 2 vai trò ở Mindra. Bộ lọc Trạng thái tài khoản là Đã khóa và "Chỉ hiện dòng cần chú ý" đang bật nên chỉ còn 2 dòng của trưởng bộ phận QC; các dòng cần chú ý của tài khoản Đang hoạt động hay của pháp nhân (kiêm nhiệm ở QT-36b, chưa có tệp căn cứ ở QT-36c) chỉ hiện khi đổi bộ lọc. Nút In in đúng 2 dòng đang hiện (bước 5).</p>
```

**Luồng chính (rà soát quyền)**

1. Hệ thống hiện bảng rà soát: mỗi dòng là một lần gán vai trò, cộng các dòng riêng ở bước 3, gồm **người dùng**, trạng thái tài khoản, pháp nhân, vai trò, người gán, ngày gán. Chỉ hiện pháp nhân mà người xem có quyền Xem trên FIN-01.
2. Người xem lọc theo pháp nhân, vai trò, trạng thái tài khoản, hoặc chọn "Chỉ hiện dòng cần chú ý". Mở từ số người đang giữ ở màn hình Vai trò và quyền (4.11, bước 1) thì bộ lọc vai trò và pháp nhân đã chọn sẵn.
3. Hệ thống đánh dấu tám loại dòng cần chú ý, mỗi loại một ghi chú: "Tài khoản không gắn hồ sơ nhân viên" (tài khoản có vai trò mà không nối **hồ sơ nhân viên** nào, QT-02). "Được kiêm nhiệm chưa rà lại" (pháp nhân có đánh dấu mà chưa có tệp căn cứ hoặc tệp đã quá 12 tháng, QT-36c); "Không đăng nhập 90 ngày" (tài khoản Đang hoạt động mà lần đăng nhập thành công gần nhất, hoặc lúc tạo nếu chưa từng đăng nhập thành công, cách hôm nay quá 90 ngày, QT-46.6); "Được kiêm nhiệm" (mọi trường hợp kiêm nhiệm ở QT-36: cặp Kế toán hoặc **Kế toán trưởng** với **Thủ quỹ**; dòng vai trò Kế toán hoặc Kế toán trưởng của người đang giữ quỹ, ghi thêm tên **nguồn tiền**; quản trị viên giữ thêm Quản lý hay Người lập **phiếu**); "Tài khoản Đã khóa còn giữ vai trò" (QT-10); "Nhân viên Đã nghỉ việc còn vai trò" hoặc "Nhân viên Đã nghỉ việc, tài khoản còn mở" (**người đã nghỉ việc** theo QT-43.4); "Hồ sơ thiếu số CCCD" (hồ sơ nhân viên chưa có số CCCD và chưa xóa trắng, trừ hồ sơ ở QT-43.8 còn Đã nghỉ việc, QT-21). "Người giữ quỹ không còn đủ điều kiện" (nguồn tiền đang dùng có người giữ quỹ không còn đạt QT-37.2; dòng hiện tới khi đã đổi người giữ quỹ, QT-37.3). Dòng của người đã nghỉ việc luôn hiện ghi chú về nghỉ việc, thay cho ghi chú "Tài khoản Đã khóa còn giữ vai trò". Đơn vị tính: ghi chú theo tài khoản (không gắn hồ sơ, không đăng nhập 90 ngày, Đã khóa, nghỉ việc, kiêm nhiệm của một người) hiện ở mọi dòng gán vai trò của tài khoản đó. Ghi chú theo pháp nhân ("Được kiêm nhiệm chưa rà lại"), theo hồ sơ ("Hồ sơ thiếu số CCCD") và theo nguồn tiền ("Người giữ quỹ không còn đủ điều kiện") hiện thành dòng riêng, mỗi pháp nhân, hồ sơ hoặc nguồn tiền một dòng. Các dòng này để trống cột Vai trò và Người gán. Trong báo cáo cuối tháng đếm theo tài khoản, pháp nhân, hồ sơ hoặc nguồn tiền, mỗi đối tượng một dòng (Bảng 3.3b).
4. Quản trị viên bấm vào một dòng để mở trang chi tiết người dùng và chỉnh vai trò (4.9).
5. Người xem bấm "In" để in bảng theo đúng bộ lọc đang chọn (QT-29). Đầu bản in ghi ngày giờ in và người in. Mỗi lần in ghi một dòng nhật ký truy cập. Bảng không có số nhạy cảm nên không cần che. FIN-01 vẫn không có Xuất dữ liệu (QT-33).

**Luồng xem phiên và lượt đăng nhập**

1. Tab "Phiên đăng nhập" hiện các phiên của người dùng có vai trò ở pháp nhân mà người xem có quyền Xem trên FIN-01, như bảng rà soát. Cột, lọc, sắp xếp theo Bảng 3.8: người dùng, thiết bị, **địa chỉ IP**, **pháp nhân đang làm việc** (phiên chưa có pháp nhân đang làm việc hiện "Chưa chọn"), thời điểm bắt đầu, lần thao tác gần nhất, thời điểm hết hạn chậm nhất (QT-07), trạng thái (Đang mở, Hết hạn, Đã kết thúc). Mặc định lọc phiên Đang mở, mới nhất ở trên.
2. Tab "Lượt đăng nhập" hiện các lượt thử đăng nhập theo Bảng 3.8, mới nhất ở trên, cùng phạm vi người dùng như tab phiên. Lượt của email không có tài khoản chỉ người có quyền Xem trên FIN-01 tại Hoàn Long thấy: thời điểm, email đã nhập (hoặc chữ "không hợp lệ", QT-06), người dùng (nếu khớp), kết quả, lý do thất bại, địa chỉ IP. Người xem lọc theo khoảng ngày, email, kết quả. Không có nút sửa hay xóa (QT-06). Hai tab chỉ còn dữ liệu trong thời hạn lưu: phiên 1 năm, lượt đăng nhập 2 năm (QT-49). Mọi danh sách dài của FIN-01 chia trang 50 dòng.

**Luồng kết thúc phiên**

1. Quản trị viên bấm "Kết thúc" ở một phiên Đang mở, hoặc "Kết thúc tất cả phiên" ở trang chi tiết một người dùng, rồi xác nhận.
2. Hệ thống ghi thời điểm kết thúc, ghi **nhật ký truy cập**, hiện câu ở Bảng 3.6 và đưa việc vào báo cáo cuối tháng (QT-46.2). Kết thúc phiên của người giữ vai trò Tổng giám đốc thì Tổng giám đốc khác trong nhóm nhận ngay thông báo kiểm soát (Bảng 3.3a). Ở thao tác kế tiếp, người dùng của phiên đó về màn hình đăng nhập với thông báo "Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại" (4.1, bước 6a).

**Luồng ngoại lệ**

Số 3a theo bước của luồng rà soát; số bắt đầu bằng K theo luồng kết thúc phiên.

1. 3a. Không có dòng cần chú ý: hiện "Không có trường hợp nào cần chú ý".
2. K1a. Phiên đã Hết hạn hoặc Đã kết thúc: không có nút "Kết thúc".
3. K1b. Người chỉ có quyền Xem: không có nút "Kết thúc" ở phiên của người khác (QT-33).
4. K1c. Kết thúc chính phiên mình đang dùng: hệ thống hỏi "Bạn sẽ bị đăng xuất. Tiếp tục?"; đồng ý thì xử lý như đăng xuất (4.1).
5. K1d. Bấm "Kết thúc tất cả phiên" ở trang chi tiết một người dùng: hệ thống hỏi "Kết thúc 2 phiên đang mở của Trưởng bộ phận QC?". Đồng ý thì kết thúc và hiện câu ở Bảng 3.6. Trang là của chính mình thì hỏi như K1c.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Dữ liệu nạp sẵn (QT-47.4) | Quản trị viên mở "Rà soát quyền", lọc công ty Hoàn Long, rồi lọc Mindra | Hoàn Long có đúng 9 dòng gán vai trò, Mindra có đúng 12 dòng.<br>Số này chưa tính các dòng riêng |
| 2 | Dữ liệu nạp sẵn | Quản trị viên lọc vai trò Kế toán trưởng, rồi lọc thêm trạng thái tài khoản Đã khóa | Lần lọc đầu còn 2 dòng của Kế toán trưởng, ở Hoàn Long và Mindra.<br>Lần lọc sau không còn dòng nào |
| 3 | Giám đốc Mindra chỉ có quyền Xem trên FIN-01 tại Mindra, theo ma trận nạp sẵn | Mở "Rà soát quyền", rồi mở tab "Phiên đăng nhập" | Chỉ thấy các lần gán vai trò tại Mindra.<br>Chỉ thấy phiên của người có vai trò ở Mindra |
| 4 | Một email không có tài khoản bị thử đăng nhập 3 lần | Quản trị viên, rồi Giám đốc Mindra, mở tab "Lượt đăng nhập" và lọc theo email đó | Quản trị viên thấy đủ 3 lượt thất bại, kèm thời điểm, lý do, địa chỉ IP.<br>Giám đốc Mindra không thấy lượt nào (QT-06) |
| 5 | Giả định trưởng bộ phận kinh doanh Đang hoạt động, đăng nhập thành công lần cuối ngày 04/01/2027 | Quản trị viên xem bảng ngày 04/04/2027, rồi ngày 05/04/2027 | Ngày 04/04/2027, đúng 90 ngày: chưa có ghi chú.<br>Ngày 05/04/2027: mọi dòng của người này có ghi chú "Không đăng nhập 90 ngày" (QT-46.6) |
| 6 | Tình huống ở dòng 5, người này không đăng nhập thêm | Hệ thống lập báo cáo cuối tháng 4/2027 ngày 01/05/2027 | Báo cáo của Hoàn Long và báo cáo của Mindra mỗi báo cáo có một dòng, nêu 117 ngày.<br>Không ai nhận tin ngay (QT-46.6) |
| 7 | Một đề nghị đổi tài khoản nhận lương của Hoàn Long được quyết định ngày 20/03/2027; năm tài chính 2027 kết thúc 31/12/2027 | Việc xóa hằng ngày chạy ngày 31/12/2037, rồi ngày 01/01/2038 | Ngày 31/12/2037 đề nghị vẫn còn.<br>Ngày 01/01/2038 đề nghị bị xóa; nhật ký truy cập có một dòng Xóa theo hạn lưu (QT-49) |

