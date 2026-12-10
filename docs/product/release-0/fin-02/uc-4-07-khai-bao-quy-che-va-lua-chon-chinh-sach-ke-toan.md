# FIN-02 UC 4.7 Khai báo quy chế và lựa chọn chính sách kế toán

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Khai báo quy chế và lựa chọn chính sách kế toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo quy chế và lựa chọn chính sách kế toán |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần lưu quy chế đã ký làm căn cứ. Kế toán trưởng chọn chính sách kế toán từng năm để hạch toán nhất quán. Kế toán trưởng cũng chỉnh lựa chọn kiểm soát nội bộ và tham số kiểm soát theo cách làm việc của công ty. Mọi lần nới lỏng đều có lý do và được báo cho Tổng giám đốc, Kế toán trưởng đứng tên. Tổng giám đốc tự chọn có cần mình xác nhận khi đổi ngưỡng, và bao lâu thì được nhắc lại. |
| Tác nhân | Người có **quyền** Tạo thêm quy chế. Người có quyền Sửa sửa quy chế. Người có quyền Xóa xóa quy chế. Người có **quyền Đổi chính sách** trên FIN-02 FIN_Danh muc ke toan tại công ty đổi lựa chọn chính sách, lựa chọn kiểm soát và **tham số kiểm soát** (QT-63). Tổng giám đốc đổi **lựa chọn của Tổng giám đốc**, xác nhận tham số kiểm soát mới và nhận **thông báo kiểm soát**. |
| Mô tả ngắn | Người dùng lưu các **quy chế hạch toán kế toán** mà công ty đã ban hành. Người dùng chọn giá trị cho các điểm **chính sách kế toán** mà pháp luật cho doanh nghiệp tự chọn. Mỗi công ty, mỗi **năm tài chính** có giá trị riêng. Người dùng cũng bật, tắt hai **lựa chọn kiểm soát nội bộ** và đổi các **tham số kiểm soát** của công ty. Tổng giám đốc đổi hai **lựa chọn của Tổng giám đốc**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Tùy việc, người dùng có thêm một trong các điều sau tại công ty: <br>- Có quyền Xem: chỉ xem quy chế, tệp đã ký và các lựa chọn. <br>- Có quyền Tạo, Sửa hoặc Xóa quy chế trên FIN-02. <br>- Có quyền Đổi chính sách trên FIN-02. <br>- Giữ **vai trò** Tổng giám đốc, để đổi lựa chọn của Tổng giám đốc. Lựa chọn chính sách cần năm tài chính đã mở (4.3). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Chính sách kế toán". Các nút thêm, sửa, xóa quy chế và nút đổi lựa chọn, tham số chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-12, QT-34 đến QT-36, QT-45, QT-62, QT-63, QT-68, QT-69, QT-82 đến QT-85, QT-88 |
| Kết quả | Quy chế được lưu kèm tệp đã ký. Mỗi lựa chọn của năm có giá trị, **căn cứ pháp lý** và quy chế dẫn chiếu khi cần. Lựa chọn kiểm soát và lựa chọn của Tổng giám đốc có hiệu lực ngay khi lưu. Tham số kiểm soát mới có hiệu lực khi Tổng giám đốc xác nhận. Nếu Tổng giám đốc đã tắt bước xác nhận, tham số mới có hiệu lực ngay khi lưu. |
| Kết quả khi thất bại | Giá trị cũ giữ nguyên, hệ thống không ghi nhật ký. Giá trị chờ Tổng giám đốc mà bị từ chối thì không bao giờ có hiệu lực. |

**Wireframe: Màn hình Chính sách kế toán, thẻ Lựa chọn chính sách**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Chính sách kế toán</h4>
      <small>Danh mục › Chính sách kế toán</small>
    </div>
    <div class="wf-tabs"><span>Quy chế hạch toán</span><span class="on">Lựa chọn chính sách</span></div>
    <div class="wf-row">
      <span class="wf-in sel">Pháp nhân: Hoàn Long</span>
      <span class="wf-in sel">Năm tài chính: 2027</span> <b class="wf-n">1</b>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Lựa chọn <b class="wf-n">2</b></th><th>Giá trị đang chọn</th><th>Căn cứ pháp lý</th><th>Quy chế dẫn chiếu</th><th>Đã khóa</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>Ngưỡng ghi nhận tài sản cố định</td><td>30.000.000 đồng và dùng trên 1 năm</td><td>Thông tư 45/2013/TT-BTC Điều 3</td><td></td><td>☑ <b class="wf-n">5b</b></td><td><button class="wf-b">Sửa</button></td></tr>
        <tr><td>Số tháng phân bổ công cụ dụng cụ tối đa</td><td>36 tháng</td><td>Nghị định 320/2025/NĐ-CP Điều 10 khoản 6 điểm a</td><td></td><td>☐</td><td><button class="wf-b">Sửa</button> <b class="wf-n">4</b></td></tr>
        <tr><td>Phương pháp lập báo cáo lưu chuyển tiền tệ</td><td>Gián tiếp</td><td>Mẫu B03, Thông tư 99</td><td></td><td>☐</td><td><button class="wf-b">Sửa</button></td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và 9 lựa chọn khác (Bảng 4.7b)</div>
    <div class="wf-card">
      <h5>Kiểm soát nội bộ</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Lựa chọn</th><th>Trạng thái</th><th>Người đổi gần nhất</th><th>Thời điểm đổi</th></tr>
        </thead>
        <tbody>
          <tr><td>Soát xét bút toán lập tay</td><td><span class="wf-rad on">Bật</span> <span class="wf-rad">Tắt</span></td><td></td><td></td></tr>
          <tr><td>Cho phép bỏ ghi sổ</td><td><span class="wf-rad on">Bật</span> <span class="wf-rad">Tắt</span></td><td></td><td></td></tr>
        </tbody>
      </table>
      <div class="wf-f full"><label>Lý do <i>*</i></label><span class="wf-in area ph">Nhập lý do đổi lựa chọn kiểm soát</span></div>
      <div class="wf-msg err">Hoàn Long chỉ có 1 người có quyền ghi sổ, cần từ 2 người mới bật được soát xét bút toán lập tay. Hãy để Tắt</div>
      <div class="wf-foot"><button class="wf-b primary">Lưu</button></div>
    </div>
    <div class="wf-card">
      <h5>Tham số kiểm soát</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Tham số</th><th>Người phụ trách</th><th>Giá trị đang dùng</th><th>Giá trị mới</th><th>Trạng thái</th><th></th></tr>
        </thead>
        <tbody>
          <tr><td>Hạn khóa kỳ, ngày của tháng sau</td><td>Kế toán trưởng</td><td class="num">20</td><td class="num">15</td><td><span class="wf-chip warn">Chờ xác nhận</span></td><td><button class="wf-b off">Sửa</button></td></tr>
          <tr><td>Mức lệch tỷ giá phải ghi lý do</td><td>Kế toán trưởng</td><td class="num">1%</td><td></td><td></td><td><button class="wf-b">Sửa</button></td></tr>
        </tbody>
      </table>
      <div class="wf-more">… và 5 tham số khác (Bảng 4.7d)</div>
    </div>
    <div class="wf-card">
      <h5>Lựa chọn của Tổng giám đốc</h5>
      <table class="wf-t">
        <thead><tr><th>Lựa chọn</th><th>Người phụ trách</th><th>Giá trị đang dùng</th><th></th></tr></thead>
        <tbody>
          <tr><td>Tổng giám đốc xác nhận khi đổi ngưỡng</td><td>Tổng giám đốc</td><td>Bật</td><td><button class="wf-b off">Sửa</button></td></tr>
          <tr><td>Số ngày nhắc lại</td><td>Tổng giám đốc</td><td class="num">5</td><td><button class="wf-b off">Sửa</button></td></tr>
        </tbody>
      </table>
      <div class="wf-msg info">Chỉ Tổng giám đốc của Hoàn Long đổi được lựa chọn này</div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: Hoàn Long, năm 2027, Kế toán trưởng có quyền Đổi chính sách; số bước theo luồng khai báo lựa chọn chính sách, dòng đã khóa là minh họa; ở nhóm Kiểm soát nội bộ vừa thử bật "Soát xét bút toán lập tay" ngày 28/01/2027; hạn khóa kỳ mới đang chờ Tổng giám đốc xác nhận; Kế toán trưởng chỉ xem được lựa chọn của Tổng giám đốc.</p>
```

**Luồng chính (khai báo quy chế)**

1. Người dùng mở thẻ "Quy chế hạch toán" và chọn công ty. Hệ thống hiện danh sách quy chế: số văn bản, ngày ban hành, áp dụng từ, chủ đề, **tệp đính kèm**.
2. Người dùng bấm "Thêm quy chế", nhập các trường theo Bảng 4.7a, đính kèm tệp văn bản đã ký, bấm "Lưu".
3. Hệ thống kiểm tra, lưu và ghi nhật ký.

**Luồng khai báo lựa chọn chính sách**

1. Người dùng mở thẻ "Lựa chọn chính sách", chọn công ty và năm tài chính.
2. Hệ thống hiện các lựa chọn theo Bảng 4.7b: tên, giá trị đang chọn, căn cứ pháp lý, quy chế dẫn chiếu, đánh dấu đã khóa.
3. Năm chưa có lựa chọn nào thì hệ thống hiện giá trị đề xuất. Giá trị đề xuất là giá trị của năm liền trước, mang theo căn cứ pháp lý và quy chế dẫn chiếu của năm đó. Chưa có năm trước thì giá trị đề xuất là giá trị **nạp sẵn** theo luật. Cho tới khi có người bấm "Áp dụng cho năm", các **phân hệ** khác tạm dùng các giá trị đề xuất này. Người có quyền Đổi chính sách bấm "Áp dụng cho năm" thì hệ thống kiểm 5a, 5d rồi lưu các giá trị cho năm.
4. Người có quyền Đổi chính sách bấm "Sửa" ở một lựa chọn, chọn giá trị, bấm "Lưu" (QT-68).
5. Hệ thống kiểm tra theo các bước 5a đến 5d rồi lưu. Hệ thống ghi nhật ký với hành động Đổi chính sách, kèm giá trị trước và sau. Hệ thống đưa thay đổi vào báo cáo ngoại lệ của tháng (QT-85).

**Luồng bật, tắt lựa chọn kiểm soát nội bộ**

1. Ở thẻ "Lựa chọn chính sách", hệ thống hiện riêng nhóm "Kiểm soát nội bộ" gồm hai lựa chọn theo Bảng 4.7c. Mỗi lựa chọn có trạng thái Bật hoặc Tắt, người đổi gần nhất và thời điểm đổi. Hai lựa chọn này thuộc công ty, không đổi theo năm đang chọn.
2. Người có quyền Đổi chính sách đổi một lựa chọn sang Bật hoặc Tắt, nhập lý do, bấm "Lưu". Hai lựa chọn không bao giờ bị khóa, đổi được bất kỳ lúc nào (QT-68).
3. Hệ thống kiểm tra theo bước 3a, 3c rồi lưu. Hệ thống ghi nhật ký với hành động Đổi chính sách, kèm giá trị trước, sau và lý do. Hệ thống gửi thông báo kiểm soát cho Tổng giám đốc, và cho Kế toán trưởng đứng tên khi người đổi không phải người đó (QT-84 h). Lý do xem trong Finny (QT-84 d). Giá trị mới có hiệu lực ngay khi lưu, kể cả khi năm đã có **bút toán** (QT-68).

**Luồng đổi tham số kiểm soát**

1. Ở thẻ "Lựa chọn chính sách", hệ thống hiện nhóm "Tham số kiểm soát" theo Bảng 4.7d. Mỗi dòng có tên tham số, **người phụ trách**, giá trị đang dùng, giá trị mới đang chờ (nếu có) và trạng thái.
2. Người có quyền Đổi chính sách bấm "Sửa" ở một tham số, nhập giá trị mới và lý do, bấm "Lưu".
3. Hệ thống kiểm tra theo bước 3a, 3b. Bước tiếp theo tùy lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" (QT-88):
   - Lựa chọn đang Bật: hệ thống lưu giá trị mới ở trạng thái Chờ xác nhận. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc (QT-83). Trong lúc chờ, hệ thống vẫn dùng giá trị cũ. Đi tiếp bước 4.
   - Lựa chọn đang Tắt: giá trị mới có hiệu lực ngay khi lưu. Hệ thống ghi nhật ký kèm giá trị cũ và mới, gửi thông báo kiểm soát cho Tổng giám đốc (QT-84). Hệ thống đưa thay đổi vào báo cáo ngoại lệ (QT-85). Luồng kết thúc.
4. Tổng giám đốc xác nhận trên màn hình xác nhận (FIN-21 FIN_Nhat ky va kiem toan). Giá trị mới có hiệu lực từ lúc xác nhận. Hệ thống ghi nhật ký kèm giá trị cũ và mới; người đề nghị nhận tin Lark về kết quả (QT-84 g). Hệ thống đưa thay đổi vào báo cáo ngoại lệ (QT-85).

**Luồng Tổng giám đốc đổi lựa chọn của Tổng giám đốc**

1. Ở thẻ "Lựa chọn chính sách", hệ thống hiện nhóm "Lựa chọn của Tổng giám đốc" theo Bảng 4.7e: tên lựa chọn, người phụ trách, giá trị đang dùng. Mọi người có quyền Xem đều thấy nhóm này.
2. Người đang giữ vai trò Tổng giám đốc tại công ty bấm "Sửa", chọn giá trị mới, bấm "Lưu". Hệ thống không xét **ma trận quyền** (QT-88).
3. Hệ thống kiểm tra theo bước 2a, 3a rồi lưu. Giá trị mới có hiệu lực ngay, không cần ai xác nhận. Hệ thống ghi nhật ký kèm giá trị cũ và mới. Hệ thống gửi thông báo kiểm soát cho mọi người giữ vai trò Tổng giám đốc và **Kế toán trưởng** của công ty (QT-84). Hệ thống đưa thay đổi vào báo cáo ngoại lệ (QT-85).

**Luồng ngoại lệ**

Quy chế:

- Quy chế, bước 3a. Số văn bản đã có ở công ty: hệ thống không lưu, hiện "Số văn bản đã tồn tại ở pháp nhân này. Hãy nhập số văn bản khác" (QT-34).
- Quy chế, bước 3b. Người dùng xóa quy chế đang được lựa chọn chính sách dẫn chiếu: hệ thống không xóa. Hệ thống hiện "Quy chế đang được lựa chọn chính sách dẫn chiếu nên không xóa được. Hãy đổi quy chế dẫn chiếu của lựa chọn trước" (QT-34).
- Quy chế, bước 3c. Thiếu trường bắt buộc ở Bảng 4.7a, ví dụ Chủ đề hoặc Nội dung: hệ thống đánh dấu đỏ trường thiếu, không lưu, hiện "Chưa nhập Chủ đề. Hãy nhập đủ các trường bắt buộc".

Lựa chọn chính sách:

- 4a. Người dùng không có quyền Đổi chính sách trên FIN-02 tại công ty, kể cả người có quyền Sửa: hệ thống chỉ cho xem. Việc chỉ xem áp dụng cho các lựa chọn chính sách, hai lựa chọn kiểm soát và tham số kiểm soát. Màn hình không có nút "Áp dụng cho năm", "Sửa", "Lưu". Lệnh đổi gửi thẳng tới hệ thống mà không qua nút cũng bị từ chối, không lưu. Hệ thống hiện "Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên" (QT-63, QT-68).
- 5a. Giá trị khác giá trị nạp sẵn theo luật mà chưa gắn quy chế: hệ thống không lưu. Hệ thống hiện "Giá trị khác mặc định theo luật mà chưa có quy chế. Hãy chọn quy chế hạch toán kế toán đã ban hành lựa chọn này" (QT-35).
- 5b. Lựa chọn đã khóa: hệ thống khóa ô giá trị. Hệ thống hiện "Lựa chọn đã có bút toán áp dụng trong năm 2027, không đổi được. Hãy khai báo giá trị mới cho năm 2028" (QT-36).
- 5c. Thiếu căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản" (QT-35).
- 5d. Giá trị khác giá trị nạp sẵn và quy chế được gắn chưa có tệp bản đã ký: hệ thống không lưu. Hệ thống hiện "Quy chế 01/2027/QC-HL chưa có tệp bản đã ký của người đại diện theo pháp luật. Hãy đính kèm tệp rồi đổi lựa chọn" (QT-35).

Kiểm soát nội bộ:

- Kiểm soát nội bộ, bước 3a. Người dùng bật "Soát xét bút toán lập tay" khi công ty có dưới hai người có quyền **ghi sổ**: hệ thống không lưu. Hệ thống hiện "Hoàn Long chỉ có 1 người có quyền ghi sổ, cần từ 2 người mới bật được soát xét bút toán lập tay. Hãy để Tắt" (QT-69).
- Kiểm soát nội bộ, bước 3b. Người dùng tắt "Cho phép bỏ ghi sổ" khi còn bút toán đã **bỏ ghi sổ** chưa ghi lại hoặc chưa hủy: hệ thống vẫn lưu. Các bút toán đã bỏ ghi sổ đó vẫn được sửa rồi ghi sổ lại, hoặc được hủy (FIN-13 FIN_But toan va so cai). Hệ thống chỉ không cho bỏ ghi sổ thêm bút toán nào.
- Kiểm soát nội bộ, bước 3c. Lý do để trống: hệ thống không lưu, hiện "Chưa nhập lý do. Hãy nhập lý do đổi lựa chọn kiểm soát" (QT-68 d).

Tham số kiểm soát:

- Tham số, bước 3a. Giá trị ngoài khoảng cho phép ở Bảng 4.7d, hoặc lý do để trống: hệ thống không lưu. Hệ thống hiện "Hạn khóa kỳ phải từ 1 đến 28. Hãy nhập lại" hoặc "Chưa nhập lý do. Hãy nhập lý do đổi tham số".
- Tham số, bước 3b. Tham số đang có giá trị Chờ xác nhận: nút "Sửa" bị tắt. Hệ thống hiện "Đang chờ Tổng giám đốc xác nhận giá trị 15".
- Tham số, bước 4a. Tổng giám đốc từ chối: giá trị mới không bao giờ có hiệu lực. Hệ thống báo cho người đề nghị "Tổng giám đốc đã từ chối đổi Hạn khóa kỳ thành 15. Giá trị cũ vẫn giữ nguyên". Muốn đổi thì người đề nghị lập đề nghị lần mới (QT-83).
- Tham số, bước 4b. Đề nghị chờ quá "Số ngày nhắc lại" mà Tổng giám đốc chưa quyết: hệ thống gửi nhắc lại cho Tổng giám đốc, cứ chừng ấy ngày một lần (QT-83). Câu nhắc là "Đề nghị đổi Hạn khóa kỳ thành 15 đang chờ Tổng giám đốc xác nhận từ ngày 28/01/2027. Hãy xác nhận hoặc từ chối".

Lựa chọn của Tổng giám đốc:

- Lựa chọn của Tổng giám đốc, bước 2a. Người dùng không giữ vai trò Tổng giám đốc tại công ty, kể cả Kế toán trưởng: nút "Sửa" bị tắt. Quản trị viên không mở được màn hình này (FIN-01 QT-31.5). Hệ thống hiện "Chỉ Tổng giám đốc của Hoàn Long đổi được lựa chọn này". Lệnh đổi gửi thẳng tới hệ thống mà không qua nút cũng bị từ chối, không lưu (QT-88).
- Lựa chọn của Tổng giám đốc, bước 3a. "Số ngày nhắc lại" ngoài khoảng cho phép ở Bảng 4.7e: hệ thống không lưu. Hệ thống hiện "Số ngày nhắc lại phải từ 1 đến 30. Hãy nhập lại".
- Lựa chọn của Tổng giám đốc, bước 3b. Tổng giám đốc tắt "Tổng giám đốc xác nhận khi đổi ngưỡng" khi còn tham số đang Chờ xác nhận: hệ thống vẫn lưu. Đề nghị đang chờ vẫn ở trạng thái Chờ xác nhận cho tới khi Tổng giám đốc xác nhận hoặc từ chối. Chỉ những lần đổi tham số sau đó mới có hiệu lực ngay.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Hoàn Long đã có quy chế số 01/2027/QC-HL. | Kế toán trưởng thêm quy chế cùng số văn bản ở Mindra. | Lưu được, vì số văn bản chỉ không trùng trong một công ty (QT-34). |
| 2 | Hoàn Long đã có quy chế chủ đề Tài khoản. | Kế toán trưởng thêm tài khoản chi tiết mới cho Hoàn Long. | Không còn hộp thoại cảnh báo thiếu quy chế (QT-12). |
| 3 | Ma trận quyền nạp sẵn ở FIN-01 Bảng 4.11c. | Quản trị viên tìm cách bật ô Đổi chính sách ở hàng FIN-02 cho vai trò Quản trị. | Ô bị khóa, không bật được. Kiểm cùng FIN-01 FIN_Quan tri va phan quyen. |
| 4 | "Cho phép bỏ ghi sổ" của Hoàn Long đang Tắt. | Kế toán trưởng bấm Sửa trên một bút toán đã ghi sổ. | Chỉ còn cách ghi bút toán điều chỉnh (QT-68). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 5 | "Cho phép bỏ ghi sổ" của Hoàn Long đã Tắt từ năm 2027. | Kế toán trưởng mở năm tài chính 2028. | Lựa chọn vẫn Tắt, không quay về mặc định. |
| 6 | "Cho phép bỏ ghi sổ" của Hoàn Long đang Tắt. | Chuyển sang Mindra. | Lựa chọn của Mindra giữ giá trị riêng của Mindra. |
| 7 | Giả định Hoàn Long có thêm một người giữ vai trò Kế toán, tức có 2 người có quyền ghi sổ. | Kế toán trưởng bật "Soát xét bút toán lập tay". | Lưu được. |
| 8 | Như dòng 7. | Người lập một bút toán lập tay bấm ghi sổ chính bút toán đó. | Hệ thống không cho; người còn lại mới ghi sổ được (QT-69). Kiểm cùng FIN-13. |
| 9 | Như dòng 7, sau đó người thứ hai bị gỡ vai trò Kế toán. | Kế toán trưởng lập một bút toán lập tay rồi bấm ghi sổ. | Ghi sổ được, vì chỉ còn một người có quyền Ghi sổ. Tổng giám đốc nhận thông báo kiểm soát ở lần đầu; bút toán vào báo cáo ngoại lệ. Lựa chọn vẫn Bật, hệ thống không tự tắt (QT-68 a). |
| 10 | Tổng giám đốc Hoàn Long đổi một lựa chọn của Tổng giám đốc ở Hoàn Long. | Xem lựa chọn đó ở Mindra. | Lựa chọn của Mindra không đổi. Chỉ Giám đốc Mindra đổi được lựa chọn của Mindra. |
| 11 | Như dòng 7, sau đó Kế toán trưởng bị gỡ vai trò, chỉ còn người giữ vai trò Kế toán. | Người đó lập một bút toán lập tay rồi bấm ghi sổ. | Ghi sổ được, như dòng 9. Không cần ai có quyền Đổi chính sách tắt lựa chọn (QT-68 a). |
| 12 | Như dòng 7. Người giữ vai trò Kế toán lập bút toán lập tay khi lựa chọn đang Bật, rồi tắt lựa chọn. | Người đó bấm ghi sổ bút toán vừa lập. | Hệ thống không cho, hiện "Bút toán này được lập khi Soát xét bút toán lập tay đang Bật nên phải do người khác ghi sổ. Hãy nhờ người khác có quyền Ghi sổ" (QT-68 a). |
| 13 | Như dòng 7. | Người giữ vai trò Kế toán bỏ ghi sổ một bút toán của Kế toán trưởng, sửa số tiền rồi bấm ghi sổ lại; hoặc lập bút toán đảo. | Hệ thống không cho tự ghi sổ. Bút toán sửa và bút toán đảo ở Nháp, chờ người khác ghi sổ (QT-69 a). Kiểm cùng FIN-13. |
| 14 | Như dòng 7, người đổi là Kế toán không phải Kế toán trưởng đứng tên, đang làm thay. | Tắt "Soát xét bút toán lập tay", nhập lý do, bấm Lưu. | Tổng giám đốc và Kế toán trưởng đứng tên cùng nhận thông báo kiểm soát; tin ghi "Mở Finny để xem lý do" (QT-84 h). |

**Bảng 4.7a Dữ liệu nhập của quy chế hạch toán kế toán**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Số văn bản | Duy nhất trong công ty (QT-34) | Chữ, tối đa 50 ký tự | Có | 01/2027/QC-HL |
| 3 | Ngày ban hành | | Ngày, ghi ngày/tháng/năm | Có | 02/01/2027 |
| 4 | Áp dụng từ | | Ngày, ghi ngày/tháng/năm | Có | 01/01/2027 |
| 5 | Chủ đề | **Chứng từ**, **Tài khoản**, **Sổ kế toán**, **Tỷ giá**, Dự phòng và các chủ đề khác. | Ô chọn | Có | Tài khoản |
| 6 | Nội dung | Nội dung lựa chọn và lý do. | Chữ, nhiều dòng | Có | Mở **tài khoản chi tiết** 64171 để theo dõi phí sàn thương mại điện tử. |
| 7 | Tệp văn bản đã ký | Bản đã ký của người đại diện theo pháp luật. Tệp bắt buộc khi quy chế làm căn cứ cho một lựa chọn chính sách khác giá trị nạp sẵn (QT-35). | Tệp đính kèm, tối đa 20 MB | Tùy trường hợp | quy-che-hach-toan-2027.pdf |

**Bảng 4.7b Các lựa chọn chính sách và giá trị nạp sẵn theo luật**

| STT | Lựa chọn | Giá trị nạp sẵn | Căn cứ |
| ---: | --- | --- | --- |
| 1 | **Tỷ giá giao dịch thực tế** | Trung bình tỷ giá mua và bán chuyển khoản của ngân hàng thương mại nơi thường xuyên giao dịch. Ngân hàng được dùng khai báo ở danh sách **ngân hàng lấy tỷ giá** (4.13). | **Thông tư 99** Phụ lục II, tài khoản 413 mục 1.2.1 |
| 2 | **Tỷ giá xấp xỉ** | Được dùng, lệch không quá 1% so với **tỷ giá trung bình** ngày giao dịch | Như trên |
| 3 | **Tỷ giá ghi sổ** khi thu nợ, trả nợ | Đích danh từng khoản | Tài khoản 413 mục 1.2.2 điểm a |
| 4 | Tỷ giá ghi sổ **bên Có** tài khoản tiền | Bình quân gia quyền di động | Tài khoản 413 mục 1.2.2 điểm b |
| 5 | Hàng về chưa có hóa đơn | Chi phí ghi Có 335, tài sản ghi Có 331 theo giá tạm tính. | Tài khoản 335 mục 1 điểm a; tài khoản 331 mục 2 |
| 6 | Ngưỡng ghi nhận **tài sản cố định** | 30.000.000 đồng và dùng trên 1 năm | Thông tư 45/2013/TT-BTC Điều 3 |
| 7 | Số tháng **phân bổ** **công cụ dụng cụ** tối đa | 36 tháng | Nghị định 320/2025/NĐ-CP Điều 10 khoản 6 điểm a |
| 8 | Công cụ dụng cụ ghi một lần | Khi thời gian sử dụng không quá 12 tháng | Tài khoản 153 mục 1 điểm d, đ |
| 9 | Cách phân bổ chi phí chờ phân bổ (242) | Đường thẳng theo thời gian sử dụng | Tài khoản 242 mục 1 điểm c |
| 10 | Bán công cụ dụng cụ chưa phân bổ hết | Chuyển phần chưa phân bổ về 153 rồi ghi **giá vốn** 632. | Tài khoản 153 mục 3 điểm d, h |
| 11 | Luồng chi phí dịch vụ | 621, 622, 627 về 154 rồi 632 | Tài khoản 154 mục 7; tài khoản 622 mục 1 |
| 12 | Phương pháp lập **báo cáo lưu chuyển tiền tệ** | Gián tiếp; đổi được sang Trực tiếp | Mẫu B03, Thông tư 99 |

**Bảng 4.7c Hai lựa chọn kiểm soát nội bộ**

Hai lựa chọn này không phải chính sách kế toán (QT-68). Mỗi công ty có một giá trị cho mỗi lựa chọn, dùng cho mọi năm. Người có quyền đổi được bất kỳ lúc nào, giá trị mới có hiệu lực ngay khi lưu. Mở năm tài chính mới không làm giá trị đổi. Căn cứ ghi cho cả hai lựa chọn là quy chế kiểm soát nội bộ của doanh nghiệp. Mỗi lần đổi, người đổi bắt buộc nhập lý do (QT-68 d). Khi cài đặt, mỗi công ty nhận giá trị mặc định ở bảng dưới.

| STT | Lựa chọn | Người phụ trách | Mặc định | Ý nghĩa | Điều kiện |
| ---: | --- | --- | --- | --- | --- |
| 1 | Soát xét **bút toán** lập tay | Kế toán trưởng | Tắt | Bật thì bút toán lập tay phải do người khác người lập **ghi sổ**. Mục đích là luôn có người thứ hai soát xét. | Chỉ bật được khi công ty có từ hai người có quyền ghi sổ (QT-69). Hoàn Long và Mindra chỉ có Kế toán trưởng ghi sổ nên để Tắt. |
| 2 | Cho phép **bỏ ghi sổ** | Kế toán trưởng | Bật | Bật thì kế toán được chọn bỏ ghi sổ để sửa hoặc hủy bút toán đã ghi sổ. Điều kiện bỏ ghi sổ theo FIN-13. Tắt thì chỉ sửa bằng **bút toán điều chỉnh**. | Người có quyền Đổi chính sách tắt được bất kỳ lúc nào (QT-68). |

**Bảng 4.7d Tham số kiểm soát dùng ở Release 0**

Mỗi công ty có một giá trị cho mỗi tham số, dùng cho mọi năm (QT-82). Khi cài đặt, mỗi công ty nhận giá trị nạp sẵn ở bảng dưới. Căn cứ ghi cho mọi tham số là "Quy chế kiểm soát nội bộ của doanh nghiệp". Người phụ trách của mọi tham số dưới đây là Kế toán trưởng. Đổi tham số có cần Tổng giám đốc xác nhận hay không tùy lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" ở Bảng 4.7e. Các tham số dành cho phân hệ của Release sau nằm ngoài phạm vi tài liệu này.

| STT | Tham số | Người phụ trách | Giá trị nạp sẵn | Giá trị cho phép | Nơi dùng |
| ---: | --- | --- | --- | --- | --- |
| 1 | Số ngày được lùi **ngày hạch toán** | Kế toán trưởng | 10 ngày | Số nguyên lớn hơn 0. | Bút toán có ngày hạch toán sớm hơn ngày lập quá số ngày này thì phải ghi lý do (FIN-13). |
| 2 | **Hạn khóa kỳ**, ngày của tháng sau | Kế toán trưởng | 20 | Từ 1 đến 28. | Hạn khóa kỳ và thông báo quá hạn (QT-86) |
| 3 | Mức bút toán lập tay phải báo | Kế toán trưởng | 20.000.000 đồng | Số lớn hơn 0. | Bút toán lập tay có tổng tiền các dòng vào tài khoản mức Nhạy cảm (cộng cả dòng Nợ và dòng Có) từ mức này trở lên thì hệ thống gửi thông báo kiểm soát (QT-81, FIN-13 QT-68 c). |
| 4 | Mức lệch tỷ giá phải ghi lý do | Kế toán trưởng | 1% | Lớn hơn 0 và nhỏ hơn tham số 5. | Tỷ giá trên chứng từ lệch quá mức này so với tỷ giá trung bình thì phải ghi lý do (FIN-13). |
| 5 | Mức lệch tỷ giá cần Tổng giám đốc | Kế toán trưởng | 3% | Lớn hơn tham số 4. | Tỷ giá lệch quá mức này thì phải qua Tổng giám đốc (FIN-13). |
| 6 | Số ngày tối đa của tỷ giá thay thế | Kế toán trưởng | 5 ngày | Số nguyên lớn hơn 0. | Tỷ giá thay thế là tỷ giá lấy từ ngày gần nhất trước đó. Tỷ giá này cũ quá số ngày tối đa thì không dùng được (QT-78). |
| 7 | Hạn điền ngày phát hành **báo cáo tài chính** năm | Kế toán trưởng | 90 ngày sau ngày kết thúc năm. | Số nguyên lớn hơn 0. | Ngày phát hành còn trống quá hạn thì hệ thống nhắc mỗi tuần (QT-87). |

**Bảng 4.7e Lựa chọn của Tổng giám đốc**

Mỗi công ty có một giá trị cho mỗi lựa chọn, dùng cho mọi năm. Chỉ người đang giữ vai trò Tổng giám đốc tại công ty đổi được. Đổi xong, giá trị mới có hiệu lực ngay (QT-88). Khi cài đặt, mỗi công ty nhận giá trị nạp sẵn ở bảng dưới. Màn hình không cho thêm, không cho xóa lựa chọn.

| STT | Lựa chọn | Người phụ trách | Giá trị nạp sẵn | Giá trị cho phép | Ý nghĩa |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tổng giám đốc xác nhận khi đổi ngưỡng | Tổng giám đốc | Bật | Bật, Tắt. | Bật thì mỗi lần đổi một tham số kiểm soát ở Bảng 4.7d phải chờ Tổng giám đốc xác nhận. Tắt thì giá trị mới có hiệu lực ngay khi lưu; Tổng giám đốc chỉ nhận thông báo kiểm soát. |
| 2 | Số ngày nhắc lại | Tổng giám đốc | 5 ngày | Số nguyên từ 1 đến 30. | Hệ thống nhắc lại người phải quyết khi một đề nghị chờ quá số ngày này. Có hai loại đề nghị: chờ Tổng giám đốc xác nhận; đổi mã **đối tác** chờ duyệt (FIN-03 FIN_Danh ba doi tac). Cứ số ngày này hệ thống nhắc một lần, cho tới khi có quyết định. Đề nghị đổi mã đối tác dùng giá trị của công ty mẹ Hoàn Long. |

