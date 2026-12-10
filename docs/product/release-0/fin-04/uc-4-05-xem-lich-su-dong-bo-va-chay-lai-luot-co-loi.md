# FIN-04 UC 4.5 Xem lịch sử đồng bộ và chạy lại lượt có lỗi

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Xem lịch sử đồng bộ và chạy lại lượt có lỗi

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem lịch sử đồng bộ và chạy lại lượt có lỗi |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Người có quyền Xem cần xem lịch sử đồng bộ và lý do lỗi của từng bản ghi, để biết dữ liệu nào chưa vào Finny và vì sao. Quản trị viên cần chạy lại lượt có lỗi, để bù phần dữ liệu còn thiếu sau khi xử lý nguyên nhân. |
| Tác nhân | Người có quyền Xem (xem); Người có quyền Sửa (**chạy lại**) |
| Mô tả ngắn | **Người dùng** xem các **lượt đồng bộ** đã chạy và lý do lỗi của từng **bản ghi**. Sau khi xử lý nguyên nhân, người dùng chạy lại **lượt có lỗi**. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-04 FIN_Ket noi he thong. Người dùng mở phần "Lịch sử đồng bộ" ở trang chi tiết **kết nối** hoặc chọn "Quản trị › Kết nối › Lịch sử đồng bộ". |
| Điều kiện trước | Người dùng có quyền Xem trên FIN-04. Chạy lại cần thêm quyền Sửa, kết nối không Ngừng dùng, công ty của kết nối đang hoạt động (QT-42). |
| Quan hệ | Mở rộng: Chạy **đồng bộ** (4.4) khi người dùng bấm "Chạy lại". |
| Quy tắc áp dụng | QT-10 đến QT-14, QT-31, QT-33e, QT-33g, QT-42 |
| Kết quả | Danh sách lượt đồng bộ khớp điều kiện lọc; nếu chạy lại thì có thêm một lượt mới. |
| Kết quả khi không thành công | Chạy lại bị chặn thì không tạo lượt mới; lượt cũ giữ nguyên. Không có quyền Xem: menu không có mục Kết nối. Mở thẳng địa chỉ trang thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên", không hiện dữ liệu, ghi một dòng nhật ký truy cập loại Bị từ chối (FIN-01 mục 6 dòng 11). |

**Wireframe: Lịch sử đồng bộ và chi tiết lỗi**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Lịch sử đồng bộ</h4>
      <small>Quản trị › Kết nối › Lịch sử đồng bộ</small>
    </div>
    <div class="wf-tabs"><span>Kết nối</span><span class="on">Lịch sử đồng bộ</span><span>Thông báo đã gửi</span></div>
    <div class="wf-row">
      <span class="wf-in sel">Kết nối: Tất cả</span>
      <span class="wf-in sel">Loại dữ liệu: Tất cả</span>
      <span class="wf-in sel">Chiều: Tất cả</span>
      <span class="wf-in sel">Trạng thái: Tất cả</span>
      <span class="wf-in date ph">Khoảng ngày bắt đầu</span> <b class="wf-n">3</b>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Kết nối, loại dữ liệu, chiều</th><th>Thời điểm bắt đầu</th><th>Thời điểm kết thúc</th><th>Trạng thái</th><th>Số bản ghi</th><th>Số lỗi</th><th>Lý do</th><th>Người chạy</th></tr>
      </thead>
      <tbody>
        <tr><td>LARK · Đối tác, Nhận về</td><td>12/01/2027 10:30</td><td>12/01/2027 10:30</td><td><span class="wf-chip on">Xong</span></td><td class="num">3</td><td class="num">0</td><td></td><td>Quản trị viên</td></tr>
        <tr><td>TASKY-MDR · Dự án, Nhận về <b class="wf-n">6</b><br><small>Chạy lại từ lượt 06/01/2027 02:00</small></td><td>06/01/2027 08:30</td><td>06/01/2027 08:31</td><td><span class="wf-chip on">Xong</span></td><td class="num">12</td><td class="num">0</td><td></td><td>Quản trị viên</td></tr>
        <tr><td>TASKY-MDR · Dự án, Nhận về<br><small>Đã chạy lại: lượt 06/01/2027 08:30, Xong</small></td><td>06/01/2027 02:00</td><td>06/01/2027 02:00</td><td><span class="wf-chip warn">Lỗi</span></td><td class="num">0</td><td class="num">0</td><td>Hệ thống ngoài không phản hồi <b class="wf-n">2</b></td><td>Hệ thống</td></tr>
        <tr class="sel"><td>TASKY-MDR · Dự án, Nhận về</td><td>05/01/2027 02:00</td><td>05/01/2027 02:01</td><td><span class="wf-chip on">Xong</span></td><td class="num">12</td><td class="num">1</td><td></td><td>Hệ thống</td></tr>
      </tbody>
    </table>
    <div class="wf-pager">1–10 / 10 ‹ ›</div> <b class="wf-n">1</b>
    <div class="wf-cols">
      <div class="wf-card">
        <h5>Chi tiết lỗi: lượt 05/01/2027 02:00 <b class="wf-n">4</b></h5>
        <table class="wf-t">
          <thead>
            <tr><th>Mã bên hệ thống ngoài</th><th>Lý do</th></tr>
          </thead>
          <tbody>
            <tr><td>TSK-4480</td><td>Thiếu tên dự án</td></tr>
          </tbody>
        </table>
        <div class="wf-foot"><button class="wf-b primary">Chạy lại</button> <b class="wf-n">5</b></div>
      </div>
      <div class="wf-card">
        <h5>Chi tiết lượt 06/01/2027 02:00 (khi chọn dòng Lỗi)</h5>
        <div class="wf-kv">
          <div><span>Lý do chung</span><b>Hệ thống ngoài không phản hồi</b></div>
          <div><span>Đã chạy lại</span><b>Lượt 06/01/2027 08:30, Xong</b></div>
        </div>
        <div class="wf-foot"><button class="wf-b primary">Chạy lại</button></div>
      </div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: ngày 12/01/2027, sau lượt đồng bộ Đối tác chạy thủ công trên kết nối LARK; màn hình mở từ menu Quản trị › Kết nối nên hiện lượt của mọi kết nối; bảng vẽ 4 trong 10 lượt, gồm 9 lượt của TASKY-MDR và 1 lượt của LARK; đang chọn lượt 05/01/2027 02:00 có 1 lỗi nên khung chi tiết lỗi và nút Chạy lại hiện cho lượt này. Chọn lượt Đối tác 12/01/2027 10:30 (không có lỗi, 3 dòng chờ chọn) thì khung chi tiết hiện "Lượt này không có lỗi", liên kết mở lượt nhập và thẻ Dòng chờ chọn ở FIN-03, không có nút Chạy lại (4a).</p>
```

**Luồng chính**

1. Hệ thống hiện bảng lượt đồng bộ, mới nhất ở trên, 50 dòng mỗi trang.
2. Mỗi dòng hiện: kết nối, loại dữ liệu, **chiều**, thời điểm bắt đầu, thời điểm kết thúc, trạng thái, **số bản ghi**, **số lỗi**, lý do, người chạy. Cột Lý do hiện lý do chung của lượt Lỗi, ví dụ "Hệ thống ngoài không phản hồi". Nhờ vậy lượt Lỗi có 0 lỗi không bị hiểu là không có gì phải làm. Lượt đã được chạy lại hiện thêm "Đã chạy lại: lượt 06/01/2027 08:30, Xong"; lượt tạo bằng Chạy lại hiện "Chạy lại từ lượt 06/01/2027 02:00" (QT-13 c).
3. Người dùng chọn bộ lọc: kết nối, loại dữ liệu, chiều, trạng thái, khoảng ngày (lọc theo thời điểm bắt đầu của lượt).
4. Người dùng bấm một lượt. Hệ thống hiện **chi tiết lỗi**: lý do chung của lượt (nếu lượt Lỗi) và danh sách bản ghi lỗi. Mỗi bản ghi lỗi gồm **mã bên hệ thống ngoài** và lý do. Với lượt đồng bộ **đối tác**, hệ thống hiện thêm: <br>- Liên kết mở **lượt nhập** của lượt đó ở FIN-03 FIN_Danh ba doi tac. Liên kết chỉ hiện với người có quyền Xem ở FIN-03. <br>- Số dòng đối tác còn **Chờ chọn**: lấy từ lượt nhập gắn với lượt, là số dòng còn Chờ chọn lúc mở màn hình. Số này không phải dữ liệu của lượt đồng bộ, nên QT-13 không áp dụng; kế toán xử lý tới đâu, số giảm tới đó. <br>- Liên kết mở thẻ "Dòng chờ chọn" ở FIN-03, bộ lọc "Lượt nhập" chọn sẵn lượt nhập của lượt đang xem. Liên kết chỉ hiện khi số dòng chờ chọn lớn hơn 0 và người xem có quyền Tạo ở FIN-03 (QT-15 e).
5. Với lượt có lỗi, người có quyền Sửa bấm "Chạy lại".
6. Hệ thống tạo một lượt mới cùng kết nối, loại dữ liệu, chiều và chạy như 4.4. Lượt cũ giữ nguyên (QT-13).

**Luồng ngoại lệ**

- 1a. Chưa có lượt nào: hiện "Chưa có lượt đồng bộ nào".
- 4a. Lượt Xong không có lỗi: phần chi tiết hiện "Lượt này không có lỗi". Dòng Chờ chọn và dòng Bỏ qua không phải là lỗi, nên lượt chỉ có các dòng này thì không có nút "Chạy lại".
- 5a. Kết nối của lượt đang Ngừng dùng: hiện "Kết nối đang ngừng dùng, không chạy lại được. Hãy dùng lại kết nối trước".
- 5b. Đang có lượt chưa xong cùng loại dữ liệu: hiện "Đang có một lượt đồng bộ chưa xong. Hãy đợi lượt kết thúc" (QT-14).
- 5c. Lượt đang Chờ chạy, Đang chạy, hoặc Xong không có lỗi: không có nút "Chạy lại".
- 5d. Kết nối riêng của công ty Ngừng hoạt động: không có nút "Chạy lại"; gọi thẳng chức năng thì không tạo lượt (QT-42).
- Màn hình không có nút sửa hay xóa lượt đồng bộ với bất kỳ quyền nào (QT-13).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra có vai trò Tổng giám đốc ở Mindra, giữ thêm Người lập phiếu ở Hoàn Long. Có kết nối riêng TASKY-HL của Hoàn Long | Giám đốc Mindra mở "Lịch sử đồng bộ" và "Thông báo đã gửi" | Không thấy lượt của TASKY-HL, không thấy thông báo của Hoàn Long (QT-31 e) |
| 2 | Kế toán trưởng chỉ có quyền Xem trên FIN-04 | Xem lượt 06/01/2027 02:00 của TASKY-MDR, trạng thái Lỗi | Không có nút "Chạy lại". Kiểm cùng FIN-01 FIN_Quan tri va phan quyen |
| 3 | Tổng giám đốc Hoàn Long giữ thêm Xem báo cáo ở Mindra | Mở "Lịch sử đồng bộ" và "Thông báo đã gửi" | Không thấy lượt của TASKY-MDR, không thấy thông báo của Mindra (QT-31 e) |

