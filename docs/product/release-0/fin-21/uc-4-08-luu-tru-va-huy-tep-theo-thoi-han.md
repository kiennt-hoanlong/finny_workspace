# FIN-21 UC 4.8 Lưu trữ và hủy tệp theo thời hạn

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.8 Lưu trữ và hủy tệp theo thời hạn

| Mục | Nội dung |
| --- | --- |
| Tên use case | Lưu trữ và hủy tệp theo thời hạn |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần theo dõi hạn lưu trữ và ghi nhận việc đưa tệp vào lưu trữ. Nhờ vậy tài liệu kế toán được lưu đúng Luật Kế toán. Kế toán trưởng chỉ hủy được tệp đã qua hạn và có biên bản hủy, để không ai hủy tài liệu trước hạn. |
| Tác nhân | Người có **quyền** Sửa trên FIN-21 FIN_Nhat ky va kiem toan, Người có quyền Xóa trên FIN-21 (với dữ liệu nạp sẵn: Kế toán trưởng) |
| Mô tả ngắn | Người dùng theo dõi **hạn lưu trữ** của tệp. Người dùng ghi nhận việc đưa tệp vào lưu trữ sau khi kết thúc **năm tài chính**. Người dùng **hủy tệp** đã qua hạn lưu trữ khi có biên bản. Hệ thống chặn mọi yêu cầu hủy khi chưa qua hạn. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-21 mở màn hình "Kho tệp" trong menu "Quản trị". |
| Điều kiện trước | Người dùng đã đăng nhập, đang làm việc ở một công ty, có quyền Xem trên FIN-21 tại công ty đó. Công ty ngừng hoạt động thì chỉ xem, tải và xuất danh sách (FIN-01 QT-16.2 d). **Đưa vào lưu trữ** cần thêm quyền Sửa, hủy tệp cần thêm quyền Xóa, xuất danh sách cần thêm quyền Xuất dữ liệu. |
| Quy tắc áp dụng | QT-22 đến QT-30, QT-41, QT-42 |
| Kết quả | Tệp có thời điểm **đưa vào lưu trữ**. Tệp đã qua hạn được hủy cùng các liên kết của nó, có **dòng nhật ký** ghi số và ngày **biên bản hủy**. |
| Kết quả khi không thành công | Bị chặn khi hủy: tệp và mọi liên kết giữ nguyên, không có dòng nhật ký. |

**Wireframe: Kho tệp, hộp thoại hủy tệp đã qua hạn lưu trữ**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Kho tệp</h4>
      <small>Quản trị › Kho tệp</small>
      <span class="wf-actions">
        <button class="wf-b">Xuất Excel</button>
        <button class="wf-b">Đưa vào lưu trữ</button> <b class="wf-n">4</b>
        <button class="wf-b danger">Hủy tệp</button>
      </span>
    </div>
    <div class="wf-row">
      <span class="wf-in sel">Năm tài chính: 2027</span>
      <span class="wf-in sel">Pháp nhân: Hoàn Long, Dùng chung</span>
      <span class="wf-in sel">Tình trạng: Đủ hạn, được hủy</span>
      <span class="wf-in sel ph">Loại hồ sơ: Tất cả</span>
      <span class="wf-in ph">Tìm theo tên tệp</span> <b class="wf-n">3</b>
    </div>
    <div class="wf-row">Đã chọn 1 tệp</div>
    <table class="wf-t">
      <thead>
        <tr><th>☐ Tên tệp <b class="wf-n">1</b></th><th>Pháp nhân</th><th>Số chứng từ đang gắn</th><th>Người tải lên</th><th>Ngày tải lên</th><th>Hạn lưu trữ</th><th>Thời gian đưa vào lưu trữ</th><th>Tình trạng <b class="wf-n">2</b></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>☑ HD-0001234.pdf</td><td>Hoàn Long</td><td class="num">2</td><td>Kế toán trưởng</td><td>06/01/2027</td><td>31/12/2037</td><td>15/03/2028 09:00</td><td><span class="wf-chip warn">Đủ hạn, được hủy</span></td></tr>
        <tr><td>☐ HopDong-ThueVP.pdf</td><td>Hoàn Long</td><td class="num">0</td><td>Kế toán trưởng</td><td>06/01/2027</td><td>31/12/2037</td><td>15/03/2028 09:00</td><td><span class="wf-chip warn">Đủ hạn, được hủy</span></td></tr>
        <tr><td>☐ PhuLuc-01-ThueVP.pdf</td><td>Hoàn Long</td><td class="num">1</td><td>Kế toán trưởng</td><td>21/01/2027</td><td>31/12/2037</td><td>15/03/2028 09:00</td><td><span class="wf-chip warn">Đủ hạn, được hủy</span></td></tr>
      </tbody>
    </table>
    <div class="wf-pager">1-3 / 3 ‹ ›</div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Hủy 1 tệp</h5>
  <p>HD-0001234.pdf · <a>Xem tệp</a></p>
  <p>Tệp đang gắn với 2 chứng từ; hủy tệp sẽ xóa tệp khỏi các chứng từ này</p>
  <div class="wf-form">
    <div class="wf-f"><label>Số biên bản hủy <i>*</i></label><span class="wf-in err ph">Nhập số biên bản hủy</span></div>
    <div class="wf-f"><label>Ngày biên bản hủy <i>*</i></label><span class="wf-in date err ph">Chọn ngày</span></div>
  </div>
  <div class="wf-msg err">Chưa nhập số hoặc ngày biên bản hủy. Hãy nhập đủ số và ngày biên bản</div> <b class="wf-n">4a</b>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger">Xác nhận hủy</button></div>
</div>
<p class="wf-cap">Trạng thái: ngày 05/01/2038, đã qua hạn 31/12/2037; luồng hủy tệp, bấm "Xác nhận hủy" khi chưa nhập số và ngày biên bản hủy (4a). Các số 1 đến 4 trên bảng theo luồng theo dõi và đưa vào lưu trữ.</p>
```

**Luồng chính (theo dõi và đưa vào lưu trữ)**

1. Hệ thống hiện danh sách tệp của công ty đang chọn và tệp dùng chung, 50 dòng mỗi trang. Mỗi dòng hiện tên tệp, pháp nhân, số chứng từ đang gắn, người tải lên, ngày tải lên. Dòng còn hiện hạn lưu trữ, thời điểm đưa vào lưu trữ và **tình trạng lưu trữ**. Tệp dùng chung hiện pháp nhân là "Dùng chung". Tệp có nhãn "Không đọc được" thì nhãn hiện sau tên tệp. Danh sách gồm cả:<br>- tệp mà bản ghi ở QT-25 b dùng trực tiếp, xếp năm tài chính theo QT-22 g.<br>- tệp dùng chung gắn với chứng từ của công ty đang chọn, xếp năm tài chính theo QT-28 b trên các chứng từ đó.<br>- tệp chỉ gắn đối tác, xếp vào mục "Không thuộc năm nào".<br>- tệp không còn gắn bản ghi nào.<br>Người dùng bấm tên tệp thì mở hoặc tải tệp như 4.6 bước 2, 3 (QT-21 b). Bấm số chứng từ đang gắn thì hiện danh sách bản ghi như 4.6 bước 4, mỗi bản ghi có đường dẫn mở.
2. Hệ thống tính tình trạng lưu trữ của từng tệp theo QT-42. Mỗi tệp chỉ có một trong bốn tình trạng: Đủ hạn, được hủy; Quá hạn đưa vào lưu trữ; Đã lưu trữ; Chưa lưu trữ.
3. Người dùng lọc theo năm tài chính, pháp nhân (công ty đang chọn, Dùng chung), tình trạng, loại hồ sơ, và nhãn "Không đọc được". Người dùng tìm theo tên tệp bằng cách gõ một phần tên. Tệp gắn với **chứng từ** của nhiều năm thì xếp vào năm tài chính sớm nhất (QT-28).
4. Người dùng chọn các tệp cần lưu trữ, bấm "Đưa vào lưu trữ". Ô chọn ở đầu cột chọn mọi tệp khớp bộ lọc, kể cả tệp ở trang khác. Thanh trên bảng ghi số tệp đã chọn, ví dụ "Đã chọn 1.250 tệp".
5. Hệ thống ghi thời điểm đưa vào lưu trữ cho từng tệp, ghi một dòng nhật ký Sửa cho mỗi tệp (QT-35). Tệp đã lưu trữ vẫn xem và tải được như trước.
6. Người có quyền Xuất dữ liệu trên FIN-21 bấm "Xuất Excel" để xuất danh sách đang lọc. Tệp dùng làm danh mục tệp đã lưu trữ hoặc phụ lục biên bản hủy. Tệp có các cột ở bước 1, thêm số các chứng từ đang gắn. Hệ thống ghi một dòng Xuất (QT-41).

**Luồng hủy tệp**

1. Người dùng lọc tình trạng "Đủ hạn, được hủy", chọn một hoặc nhiều tệp, bấm "Hủy tệp". Hộp thoại liệt kê mọi tệp đã chọn, mỗi tệp có đường dẫn "Xem tệp". Tệp đang gắn với chứng từ thì hộp thoại ghi thêm, ví dụ, "Tệp đang gắn với 2 chứng từ; hủy tệp sẽ xóa tệp khỏi các chứng từ này". Một biên bản hủy dùng cho cả lượt.
2. Hệ thống kiểm tra tệp thỏa cả hai điều. Một là tệp đã qua hạn lưu trữ, tức hôm nay là ngày sau hạn lưu trữ (QT-23). Hai là không **bản ghi** nào đang dùng trực tiếp tệp (QT-25).
3. Hệ thống yêu cầu nhập số và ngày biên bản hủy (QT-24).
4. Người dùng nhập và bấm "Xác nhận hủy".
5. Hệ thống xóa tệp khỏi **kho tệp**, xóa mọi liên kết của tệp, kể cả liên kết đã đánh dấu gỡ (QT-26).
6. Hệ thống ghi một dòng nhật ký Xóa cho tệp, gồm thông tin của tệp trước khi hủy, số và ngày biên bản. Hệ thống ghi thêm một dòng Xóa cho mỗi liên kết, cùng **mã truy vết** (QT-26). Hệ thống hiện câu báo, ví dụ "Đã hủy tệp HD-0001234.pdf".

**Luồng ngoại lệ**

Luồng theo dõi và đưa vào lưu trữ:

- 1a. Người dùng không có quyền Sửa trên FIN-21, ví dụ Tổng giám đốc Hoàn Long: nút "Đưa vào lưu trữ" không hiện (QT-30). Người không có quyền Xem trên FIN-21 không thấy mục "Kho tệp" trên menu. Mở bằng đường dẫn trực tiếp thì hiện "Bạn không có quyền xem kho tệp", không hiện dữ liệu, ghi một dòng Bị từ chối.
- 1b. Người dùng không có quyền Xuất dữ liệu trên FIN-21: nút "Xuất Excel" không hiện.
- 1c. Công ty đang làm việc đang ngừng hoạt động: nút "Đưa vào lưu trữ" và "Hủy tệp" không hiện; vẫn xem, tải, xuất được (FIN-01 QT-16.2 d).
- 2a. Tệp có tình trạng "Quá hạn đưa vào lưu trữ" (QT-42): dòng được tô đỏ.
- 4a. Tệp được chọn đã có thời điểm đưa vào lưu trữ: hệ thống bỏ qua tệp đó, giữ thời điểm cũ, không ghi nhật ký cho tệp đó.

Luồng hủy tệp:

- 1a. Người dùng không có quyền Xóa trên FIN-21, ví dụ Tổng giám đốc Hoàn Long: nút "Hủy tệp" không hiện (QT-30).
- 2a. Chưa qua hạn lưu trữ: hiện câu báo, ví dụ "Tệp phải lưu trữ đến hết ngày 31/12/2037 nên chưa được hủy. Hãy hủy từ ngày 01/01/2038". Hệ thống không hủy (QT-23).
- 2b. Tệp **lưu trữ vĩnh viễn**: hiện "Tệp thuộc diện lưu trữ vĩnh viễn nên không được hủy. Hãy bỏ chọn tệp này"; không hủy (QT-23).
- 2c. Có bản ghi đang dùng trực tiếp tệp: hiện thông báo theo QT-25; không hủy.
- 4a. Chưa nhập số hoặc ngày biên bản: hiện "Chưa nhập số hoặc ngày biên bản hủy. Hãy nhập đủ số và ngày biên bản", không hủy (QT-24).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Tệp HopDongKhung-MinhAn.pdf gắn với đối tác DT00125, lưu trữ vĩnh viễn. | Kế toán trưởng gỡ tệp khỏi đối tác. Hơn 12 tháng sau ngày tải lên, Kế toán trưởng bấm "Hủy tệp" | Hiện "Tệp thuộc diện lưu trữ vĩnh viễn nên không được hủy. Hãy bỏ chọn tệp này".<br>Tệp đã từng gắn nên không tính hạn 12 tháng của tệp chưa từng gắn (QT-22). |

**Biểu đồ hoạt động: Hủy tệp đã qua hạn lưu trữ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng chọn tệp, bấm Hủy tệp]
    B --> C{Tệp lưu trữ vĩnh viễn?}
    C -- Có --> D[Báo không được hủy] --> Z([Kết thúc, tệp vẫn giữ])
    C -- Không --> E{Đã qua hạn lưu trữ?}
    E -- Không --> D
    E -- Có --> F{Đang được dùng ở nơi khác?}
    F -- Có --> D
    F -- Không --> G[Người dùng nhập số và ngày biên bản hủy]
    G --> H{Xác nhận hủy?}
    H -- Không --> Z
    H -- Có --> I[Xóa tệp và các liên kết của tệp]
    I --> J[Ghi nhật ký kèm thông tin biên bản] --> K([Kết thúc])
```

