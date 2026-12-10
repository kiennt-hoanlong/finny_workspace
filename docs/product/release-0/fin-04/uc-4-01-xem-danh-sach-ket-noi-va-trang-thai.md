# FIN-04 UC 4.1 Xem danh sách kết nối và trạng thái

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.1 Xem danh sách kết nối và trạng thái

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem danh sách kết nối và trạng thái |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên, kế toán, Kế toán trưởng, Tổng giám đốc Hoàn Long và Giám đốc Mindra cần xem các kết nối kèm lượt đồng bộ gần nhất. Nhờ vậy họ biết ngay kết nối nào chạy tốt, kết nối nào có lỗi. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | **Người dùng** xem các **kết nối** tới **hệ thống ngoài** và biết kết nối nào đang dùng. Người dùng cũng biết **lượt đồng bộ** gần nhất của từng loại dữ liệu có lỗi không. |
| Điều kiện kích hoạt | Người dùng đã đăng nhập, có quyền Xem trên FIN-04 FIN_Ket noi he thong, chọn menu "Quản trị › Kết nối". |
| Điều kiện trước | Người dùng có quyền Xem trên FIN-04 tại công ty đang làm việc. Công ty Ngừng hoạt động vẫn xem được (QT-42). |
| Quy tắc áp dụng | QT-03, QT-05, QT-06, QT-31, QT-42 |
| Kết quả | Danh sách kết nối khớp điều kiện lọc. Mỗi kết nối kèm trạng thái và kết quả lượt đồng bộ gần nhất của từng loại dữ liệu đã khai. |
| Kết quả khi không thành công | Không có quyền Xem: menu không có mục Kết nối. Mở thẳng địa chỉ trang thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên", không hiện dữ liệu, ghi một dòng nhật ký truy cập loại Bị từ chối (FIN-01 mục 6 dòng 11). |

**Wireframe: Danh sách kết nối**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Kết nối</h4>
      <small>Quản trị › Kết nối</small>
      <span class="wf-actions">
        <button class="wf-b primary">Thêm kết nối</button>
      </span>
    </div>
    <div class="wf-tabs"><span class="on">Kết nối</span><span>Lịch sử đồng bộ</span><span>Thông báo đã gửi</span></div>
    <div class="wf-row">
      <span class="wf-in sel">Loại hệ thống: Tất cả</span>
      <span class="wf-in sel">Pháp nhân: Tất cả</span>
      <span class="wf-in sel">Trạng thái: Đang dùng, Lỗi kết nối</span> <b class="wf-n">3</b>
    </div>
    <div class="wf-cols">
      <div class="wf-card">
        <h5>LARK · Lark dùng chung <span class="wf-chip on">Đang dùng</span> <b class="wf-n">1</b></h5>
        <div class="wf-kv">
          <div><span>Loại hệ thống</span><b>Lark</b></div>
          <div><span>Phạm vi pháp nhân</span><b>Dùng chung</b></div>
          <div><span>Loại dữ liệu đồng bộ <b class="wf-n">2a</b></span><b>Chỉ gửi thông báo</b></div>
        </div>
      </div>
      <div class="wf-card">
        <h5>TASKY-MDR · Tasky dự án Mindra <span class="wf-chip on">Đang dùng</span> <b class="wf-n">4</b></h5>
        <div class="wf-kv">
          <div><span>Loại hệ thống</span><b>Tasky</b></div>
          <div><span>Phạm vi pháp nhân</span><b>Mindra</b></div>
          <div><span>Dự án, Nhận về <b class="wf-n">2</b></span><b>05/01/2027 02:00 · Xong · 12 bản ghi · 1 lỗi</b></div>
        </div>
        <div class="wf-msg err">Lượt gần nhất có lỗi › <b class="wf-n">2b</b></div>
        <div class="wf-foot"><button class="wf-b">Chạy đồng bộ</button> <b class="wf-n">2d</b></div>
      </div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sáng 05/01/2027, quản trị viên đang xem, sau lượt đồng bộ theo lịch 02:00 của TASKY-MDR; bộ lọc trạng thái đang ở giá trị mặc định; mỗi kết nối là một thẻ, mỗi loại dữ liệu đã khai là một dòng trên thẻ; LARK chưa khai loại dữ liệu nào nên thẻ hiện "Chỉ gửi thông báo"; hình vẽ 2 trong 3 kết nối đang dùng, thẻ của kết nối EMAIL không vẽ và cũng hiện "Chỉ gửi thông báo". Người chỉ có quyền Xem không thấy nút Thêm kết nối và Chạy đồng bộ.</p>
<p class="wf-cap"><b>Kết nối Lỗi kết nối và dòng cảnh báo kênh gửi</b></p>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Kết nối</h4>
      <small>Quản trị › Kết nối</small>
    </div>
    <div class="wf-msg err">Có 4 thông báo không gửi được qua kênh nào từ 09:00 10/06/2027. Hãy mở Thông báo đã gửi <b class="wf-n">1b</b></div>
    <div class="wf-tabs"><span class="on">Kết nối</span><span>Lịch sử đồng bộ</span><span>Thông báo đã gửi</span></div>
    <div class="wf-cols">
      <div class="wf-card">
        <h5>LARK · Lark dùng chung <span class="wf-chip warn">Lỗi kết nối</span></h5>
        <div class="wf-kv">
          <div><span>Đối tác, Nhận về</span><b>10/06/2027 07:00 · Lỗi · 0 bản ghi · 0 lỗi</b></div>
        </div>
        <div class="wf-msg err">Hệ thống ngoài từ chối khóa truy cập. Hãy nhập khóa mới <b class="wf-n">2c</b></div>
        <div class="wf-foot"><button class="wf-b primary">Nhập khóa mới</button></div>
      </div>
      <div class="wf-card">
        <h5>EMAIL · Email gửi thông báo <span class="wf-chip on">Đang dùng</span></h5>
        <div class="wf-kv">
          <div><span>Loại dữ liệu đồng bộ</span><b>Chỉ gửi thông báo</b></div>
        </div>
      </div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: 10/06/2027, khóa của LARK hết hạn cùng lúc máy chủ thư của EMAIL hỏng; 4 tin báo quản trị viên cũng gửi lỗi nên dòng cảnh báo đỏ hiện ở đầu màn hình với người có quyền Sửa (QT-28.2 c). Người chỉ có quyền Xem thấy thẻ đỏ với câu "Hệ thống ngoài từ chối khóa truy cập. Hãy báo quản trị viên nhập khóa mới", không có nút Nhập khóa mới và không thấy dòng cảnh báo.</p>
```

**Luồng chính**

1. Hệ thống mở danh sách với bộ lọc trạng thái mặc định là Đang dùng và Lỗi kết nối. Mỗi kết nối là một thẻ, sắp theo loại hệ thống rồi theo mã. Chỉ hiện kết nối dùng chung và kết nối của các công ty mà người dùng có quyền Xem trên FIN-04 (QT-31 e).
2. Mỗi thẻ hiện: mã, tên, loại hệ thống, **phạm vi pháp nhân**, trạng thái. Mỗi loại dữ liệu đã khai có một dòng về lượt đồng bộ gần nhất: thời điểm bắt đầu, trạng thái, **số bản ghi**, **số lỗi**. Thẻ có nút "Chạy đồng bộ" như trang chi tiết (4.4).
3. Người dùng chọn bộ lọc: loại hệ thống, công ty, trạng thái (Đang dùng, Lỗi kết nối, Ngừng dùng).
4. Người dùng bấm một thẻ. Hệ thống mở trang chi tiết gồm bốn phần: <br>- Thông tin kết nối (Bảng 4.2, **khóa truy cập** hiện **dạng che**). <br>- **Lịch sử đồng bộ** (4.5). <br>- **Liên kết mã** (4.6). <br>- Lịch sử thay đổi: các mốc ở QT-30, mới nhất ở trên. Mỗi mốc ghi thời điểm, người làm, việc đã làm, giá trị trước và sau. Ví dụ: "15/03/2027 09:12, Quản trị viên, Sửa LARK: đã đổi khóa truy cập".

**Luồng ngoại lệ**

- 1a. Không có kết nối nào khớp bộ lọc: hiện "Không có kết nối nào khớp bộ lọc". Chưa lọc thì danh sách luôn có kết nối Lark và kết nối Email khai lúc cài đặt (QT-08, QT-39).
- 1b. Có thông báo không gửi được qua kênh nào (QT-28.2 c): người có quyền Sửa thấy dòng cảnh báo đỏ cố định ở đầu màn hình, ví dụ "Có 4 thông báo không gửi được qua kênh nào từ 09:00 10/06/2027. Hãy mở Thông báo đã gửi". Bấm vào thì mở thẻ Thông báo đã gửi, lọc sẵn các dòng đó.
- 2a. Kết nối chưa khai loại dữ liệu nào, như EMAIL hay LARK khi chưa bật Đối tác: thẻ hiện "Chỉ gửi thông báo". Kết nối đã khai loại dữ liệu mà chưa chạy lượt nào: dòng của loại đó hiện "Chưa đồng bộ lần nào".
- 2b. Lượt gần nhất của một loại dữ liệu là **lượt có lỗi**: thẻ được đánh dấu đỏ, hiện "Lượt gần nhất có lỗi" kèm liên kết mở lượt đó.
- 2c. Kết nối ở trạng thái Lỗi kết nối: thẻ được đánh dấu đỏ. Người có quyền Sửa thấy "Hệ thống ngoài từ chối khóa truy cập. Hãy nhập khóa mới" và nút "Nhập khóa mới". Nút mở biểu mẫu sửa (4.2), con trỏ đặt sẵn ở ô khóa truy cập. Người không có quyền Sửa thấy "Hệ thống ngoài từ chối khóa truy cập. Hãy báo quản trị viên nhập khóa mới", không có nút.
- 2d. Nút "Chạy đồng bộ" trên thẻ chỉ hiện với người có quyền Sửa, và ẩn theo cùng điều kiện 1a, 2a, 2c của 4.4.
- 3a. Người dùng chọn trạng thái Ngừng dùng: thẻ hiện mờ, không có nút "Chạy đồng bộ".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một kết nối khai hai loại dữ liệu. Lượt gần nhất của loại thứ nhất có lỗi. Lượt mới hơn của loại thứ hai không có lỗi | Quản trị viên xem thẻ của kết nối đó | Thẻ vẫn được đánh dấu đỏ ở dòng của loại thứ nhất. Ở Release 0 mỗi loại hệ thống chỉ có một loại dữ liệu dùng được (Bảng 4.2b), nên dòng kiểm này làm từ release có loại hệ thống mở thêm loại dữ liệu |
| 2 | Giám đốc Mindra có vai trò Tổng giám đốc ở Mindra, giữ thêm Người lập phiếu ở Hoàn Long. Có kết nối riêng TASKY-HL của Hoàn Long | Giám đốc Mindra mở danh sách kết nối | Không thấy thẻ TASKY-HL (QT-31 e) |
| 3 | Kết nối LARK đang Lỗi kết nối | Quản trị viên bấm "Nhập khóa mới" trên thẻ, nhập khóa, lưu, rồi bấm "Kiểm tra kết nối" và kết nối được | LARK trở về Đang dùng ngay, không cần chạy đồng bộ. Tổng giám đốc của mọi công ty nhận thông báo kiểm soát (QT-40 d) |

