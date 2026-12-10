# FIN-02 UC 4.6 Ánh xạ tài khoản sang MISA

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Ánh xạ tài khoản sang MISA

| Mục | Nội dung |
| --- | --- |
| Tên use case | Ánh xạ tài khoản sang MISA |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần chọn tài khoản MISA cho từng tài khoản Finny. Mục đích: số liệu chuyển sang MISA vào đúng tài khoản Thông tư 133. Quy tắc theo điều kiện cho một tài khoản Finny chuyển sang nhiều tài khoản MISA. Đổi quy tắc theo ngày hiệu lực thì bút toán đã vào MISA không bị ảnh hưởng. |
| Tác nhân | Người có **quyền** Sửa: chọn, xác nhận gợi ý, sửa quy tắc, đổi từ ngày. Người có quyền Tạo: thêm quy tắc theo điều kiện, thêm **tài khoản MISA**. Người có quyền Xóa: xóa quy tắc, **ngừng dùng** hoặc xóa tài khoản MISA. |
| Mô tả ngắn | Với mỗi **tài khoản Finny** (**Thông tư 99**), người dùng chọn một hoặc nhiều **tài khoản MISA** (**Thông tư 133**). Các tài khoản MISA này nhận số liệu khi **chuyển sổ**. Người dùng cũng quản lý **danh mục** tài khoản MISA. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Danh mục tài khoản MISA và gợi ý ánh xạ đã **nạp sẵn**. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02, chọn menu "Danh mục › Ánh xạ tài khoản MISA". Các nút chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-01 đến QT-04, QT-27 đến QT-33, QT-62, QT-85 |
| Kết quả | Mỗi tài khoản Finny có **quy tắc ngầm định** đã chọn. Mỗi lần chọn có người chọn và thời điểm chọn. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình Ánh xạ tài khoản MISA**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Ánh xạ tài khoản MISA</h4>
      <small>Danh mục › Ánh xạ tài khoản MISA</small>
      <span class="wf-actions"><button class="wf-b primary">Xuất Sổ Nhật ký chung sang MISA</button> <b class="wf-n">6</b></span>
    </div>
    <div class="wf-tabs"><span class="on">Quy tắc chuyển tài khoản</span><span>Tài khoản MISA</span></div>
    <div class="wf-msg warn">Còn 7 tài khoản Chưa chọn <b class="wf-n">1</b></div>
    <div class="wf-row">
      <span class="wf-in search">Tìm số hiệu, tên</span>
      <span class="wf-in sel">Trạng thái chọn: Tất cả</span> <b class="wf-n">2</b>
      <span class="wf-in sel">Cách chuyển: Tất cả</span>
      <span class="wf-in sel">Phạm vi: Dùng chung cả nhóm</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản Finny</th><th>Tài khoản MISA gợi ý</th><th>Tài khoản MISA</th><th>Cách chuyển</th><th>Trạng thái chọn</th><th>Người chọn</th><th>Hiệu lực từ ngày</th></tr>
      </thead>
      <tbody>
        <tr><td><u>221</u></td><td>2281</td><td><span class="wf-in sel ph">Chọn tài khoản MISA</span> <button class="wf-b">Dùng gợi ý</button> <b class="wf-n">3</b></td><td><span class="wf-in sel">Chuyển sang MISA</span></td><td><span class="wf-chip warn">Chưa chọn</span></td><td></td><td>01/01/2027</td></tr>
        <tr><td>412</td><td>Không chuyển</td><td></td><td><span class="wf-in sel ph">Chọn cách chuyển</span> <button class="wf-b">Dùng gợi ý</button></td><td><span class="wf-chip warn">Chưa chọn</span></td><td></td><td>01/01/2027</td></tr>
        <tr><td>3386</td><td>3385</td><td><span class="wf-in sel">3385</span></td><td><span class="wf-in sel">Chuyển sang MISA</span></td><td><span class="wf-chip on">Đang dùng gợi ý</span></td><td>Kế toán trưởng <b class="wf-n">5</b></td><td>01/01/2027</td></tr>
        <tr><td>2414</td><td>2413</td><td><span class="wf-in sel">2412</span></td><td><span class="wf-in sel">Chuyển sang MISA</span></td><td><span class="wf-chip">Đã tự chọn</span> <b class="wf-n">4</b></td><td>Kế toán trưởng</td><td>01/01/2027</td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và 5 dòng Chưa chọn khác (113, 343, 344, 3525, 521) xếp cùng nhóm trên cùng; 2 cột khác: tên tài khoản, thời điểm chọn</div>
    <h4>Các lượt xuất trước <b class="wf-n">7</b></h4>
    <table class="wf-t">
      <thead>
        <tr><th>Lượt</th><th>Kỳ</th><th>Người xuất</th><th>Thời điểm</th><th>Số bút toán</th><th>Số dòng</th><th>Phải nhập tay</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td class="num">1</td><td>01/2027</td><td>Kế toán</td><td>05/02/2027 10:20</td><td class="num">20</td><td class="num">58</td><td class="num">1</td><td><button class="wf-b">Tải tệp</button></td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: ngày 08/01/2027, sau khi bấm "Dùng gợi ý" cho 3386 và tự chọn 2412 cho 2414; còn 7 tài khoản Chưa chọn (113, 221, 343, 344, 3525, 412, 521), hình chỉ vẽ 221 và 412; 412 có gợi ý Không chuyển chờ người có quyền Sửa xác nhận. Nút "Xuất Sổ Nhật ký chung sang MISA" chỉ hiện với người có quyền Xuất dữ liệu (4.18). Số hiệu tài khoản Finny là liên kết mở chi tiết tài khoản có nút "Thêm quy tắc". Phần "Các lượt xuất trước" hiện cho mọi người có quyền Xem, chỉ đọc; nút "Tải tệp" chỉ hiện với người có quyền Xuất dữ liệu.</p>
```

**Luồng chính (chọn tài khoản MISA)**

1. Đầu màn hình hiện số tài khoản còn Chưa chọn. Hệ thống liệt kê mỗi tài khoản Finny một dòng. Mỗi dòng có:
   - số hiệu, tên;
   - tài khoản MISA gợi ý;
   - tài khoản MISA đang chọn (ô thả xuống);
   - **cách chuyển**, **trạng thái chọn**;
   - người chọn, thời điểm chọn;
   - hiệu lực từ ngày.
2. Người dùng lọc theo trạng thái chọn, cách chuyển, phạm vi (dùng chung hoặc riêng một công ty). Mặc định các dòng Chưa chọn xếp trên cùng. Người dùng tìm theo số hiệu và tên, không phân biệt dấu. Hệ thống giữ các cấp trên như 4.1 bước 3.
3. Tại một dòng, người dùng làm một trong ba việc dưới đây. Ô thả xuống chỉ hiện tài khoản MISA Đang dùng.
   - Bấm "Dùng gợi ý".
   - Chọn một tài khoản MISA khác trong ô thả xuống.
   - Chọn cách chuyển "Không chuyển".
4. Hệ thống kiểm tra theo các bước 4a, 4b, rồi lưu lựa chọn. Lựa chọn trùng với gợi ý thì trạng thái là Đang dùng gợi ý; khác gợi ý thì là Đã tự chọn (QT-30). Tài khoản có cách chuyển Không chuyển thì mọi **bút toán** có dòng ghi vào tài khoản đó không được chuyển sang **MISA** (QT-29). Các bút toán này nằm trong báo cáo của gói chuyển sổ để nhập tay vào MISA (FIN-20 FIN_Chuyen so MISA). Ví dụ **tài khoản** 412 có gợi ý Không chuyển:
   - bấm "Dùng gợi ý": cách chuyển là Không chuyển, trạng thái Đang dùng gợi ý;
   - chọn một tài khoản MISA: trạng thái Đã tự chọn;
   - chưa ai bấm: 412 vẫn Chưa chọn.
5. Hệ thống ghi người chọn, thời điểm chọn và nhật ký, rồi cập nhật số tài khoản còn Chưa chọn. Thay đổi được đưa vào báo cáo ngoại lệ của tháng (QT-85).

Quy tắc hiển thị: khi **tài khoản riêng của pháp nhân** chưa có quy tắc riêng, dòng hiện tài khoản MISA của **tài khoản cấp trên**. Dòng đó kèm ghi chú "theo tài khoản cấp trên" (QT-04).

**Luồng thêm quy tắc theo điều kiện**

1. Người dùng bấm số hiệu một tài khoản Finny để mở chi tiết, rồi bấm "Thêm quy tắc".
2. Người dùng nhập các trường theo Bảng 4.6:
   - tài khoản MISA;
   - thứ tự xét;
   - điều kiện: **hạng mục chi phí**, hoặc điều kiện khác như phòng ban, **đối tượng công nợ**, **loại tiền**;
   - ghi chú điều kiện;
   - ngày hiệu lực;
   - phạm vi: dùng chung hoặc riêng một công ty.
3. Hệ thống kiểm tra, rồi lưu. Khi chuyển sổ (FIN-20), hệ thống xét các quy tắc theo thứ tự xét từ nhỏ đến lớn. Không điều kiện nào khớp thì hệ thống dùng quy tắc ngầm định (QT-28).

**Luồng đổi quy tắc đã dùng cho bút toán đã vào MISA**

1. Người có quyền Sửa bấm "Đổi từ ngày" trên quy tắc, nhập ngày hiệu lực mới và tài khoản MISA mới.
2. Hệ thống kiểm tra ngày hiệu lực mới phải sau ngày hiệu lực của quy tắc cũ (bước 2a).
3. Hệ thống đóng quy tắc cũ: ngày hết hiệu lực là ngày liền trước ngày hiệu lực mới. Hệ thống tạo quy tắc mới có hiệu lực từ ngày đã nhập (QT-03, QT-32).

Ở Release 0, quy tắc đã có trong một lượt xuất (QT-89 g) được coi như đã dùng (QT-32 c). Nút "Đổi từ ngày" hiện trên quy tắc đó. Người dùng vẫn sửa thẳng thì hệ thống hỏi xác nhận theo bước 4c.

**Luồng xóa quy tắc**

1. Người có quyền Xóa bấm "Xóa" trên một quy tắc chưa dùng cho bút toán nào đã vào MISA.
2. Hệ thống kiểm tra (bước 2a), xóa quy tắc và ghi nhật ký.

**Luồng quản lý danh mục tài khoản MISA**

1. Người dùng mở thẻ "Tài khoản MISA". Hệ thống hiện cây tài khoản MISA **nạp sẵn** theo Thông tư 133: mã, tên, **tài khoản cấp trên**, trạng thái. Người dùng tìm theo mã và tên, không phân biệt dấu; hệ thống giữ các cấp trên như 4.1 bước 3.
2. Người có quyền Tạo thêm tài khoản MISA, người có quyền Sửa sửa tài khoản MISA (mã, tên, tài khoản cấp trên). Mục đích là khớp với **hệ thống tài khoản** đang mở trên **MISA**.
3. Người có quyền Xóa ngừng dùng tài khoản MISA không còn dùng. Người đó cũng xóa được tài khoản MISA chưa có trong quy tắc nào.

**Luồng ngoại lệ**

- 4a. Cách chuyển là Chuyển sang MISA mà chưa chọn tài khoản MISA: hệ thống không lưu, hiện "Chưa chọn tài khoản MISA. Hãy chọn tài khoản MISA hoặc chọn Không chuyển" (QT-29).
- 4b. Quy tắc đã dùng cho bút toán đã vào MISA: ô chọn bị khóa, hiện "Quy tắc đã dùng cho bút toán đã vào MISA, không sửa được. Hãy bấm Đổi từ ngày để thêm quy tắc mới" (QT-32).
- 4c. Release 0, người dùng sửa thẳng một quy tắc đã có trong lượt xuất: hệ thống hỏi "Quy tắc này đã dùng trong lượt xuất kỳ 01/2027. Sửa thẳng sẽ làm tệp xuất lại của kỳ đó khác tệp đã nhập vào MISA. Hãy dùng Đổi từ ngày. Vẫn sửa thẳng?" (QT-32 c). Người dùng xác nhận thì hệ thống lưu và ghi nhật ký; không xác nhận thì không lưu.
- Thêm quy tắc, bước 3a. Quy tắc mới trùng quy tắc đã có ở cả năm điểm: công ty, tài khoản, hạng mục chi phí, thứ tự xét, ngày hiệu lực. Hệ thống không lưu, hiện "Đã có quy tắc cùng thứ tự xét và ngày hiệu lực cho tài khoản này. Hãy đổi thứ tự xét hoặc ngày hiệu lực" (QT-31).
- Đổi từ ngày, bước 2a. Ngày hiệu lực mới không sau ngày hiệu lực cũ: hệ thống không lưu, hiện "Ngày hiệu lực mới phải sau ngày 01/01/2027 của quy tắc đang dùng. Hãy chọn ngày khác".
- Xóa quy tắc, bước 2a. Người dùng xóa quy tắc ngầm định duy nhất của một tài khoản: hệ thống không xóa (QT-28). Hệ thống hiện "Đây là quy tắc ngầm định duy nhất của tài khoản nên không xóa được. Hãy sửa quy tắc này".
- Tài khoản MISA, bước 2a. Mã đã tồn tại: hệ thống không lưu, hiện "Mã tài khoản MISA đã tồn tại. Hãy nhập mã khác" (QT-27).
- Tài khoản MISA, bước 3a. Người dùng xóa tài khoản MISA đã có trong quy tắc chuyển: hệ thống không xóa. Hệ thống hiện "Tài khoản MISA đã được dùng trong quy tắc chuyển nên không xóa được. Hãy ngừng dùng tài khoản này".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.6 Dữ liệu quy tắc chuyển tài khoản sang MISA**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm, hoặc riêng một công ty | Ô chọn | Có | Dùng chung cả nhóm |
| 2 | Tài khoản Finny | Tài khoản theo Thông tư 99 | Ô chọn tài khoản | Có | 3386 |
| 3 | Tài khoản MISA gợi ý | Hệ thống nạp theo bảng ánh xạ Thông tư 99 sang Thông tư 133 của doanh nghiệp. Chỉ xem | Chữ, chỉ xem | Không | 3385 |
| 4 | Cách chuyển | Chuyển sang MISA (mặc định) hoặc Không chuyển. Chọn Không chuyển thì cả bút toán có dòng ghi vào tài khoản này không được chuyển (QT-29) | Ô chọn | Có | Chuyển sang MISA |
| 5 | Tài khoản MISA | Chọn trong danh mục tài khoản MISA. Bắt buộc khi cách chuyển là Chuyển sang MISA (QT-29) | Ô chọn tài khoản MISA | Tùy trường 4 | 3385 |
| 6 | Quy tắc ngầm định | Dùng khi không điều kiện nào khớp | Ô đánh dấu, Có hoặc Không | Có | Có |
| 7 | Thứ tự xét | Số nguyên, số nhỏ xét trước | Số nguyên | Có | 1 |
| 8 | Hạng mục chi phí | Điều kiện hay gặp nhất. Chỉ áp dụng cho dòng có hạng mục này | Ô chọn hạng mục | Không | |
| 9 | Điều kiện khác | Theo phòng ban, đối tượng công nợ, loại tiền | Ô chọn | Không | |
| 10 | Ghi chú điều kiện | Diễn giải điều kiện bằng lời | Chữ, nhiều dòng | Không | Áp dụng cho mọi dòng của tài khoản |
| 11 | Hiệu lực từ ngày | Ngày quy tắc bắt đầu áp dụng. Quy tắc nạp sẵn lấy ngày bắt đầu **năm tài chính** đầu tiên | Ngày, dạng ngày/tháng/năm | Có | 01/01/2027 |
| 12 | Hiệu lực đến ngày | Hệ thống điền khi quy tắc bị thay bằng quy tắc mới | Ngày, dạng ngày/tháng/năm, chỉ xem | Không | |
| 13 | Trạng thái chọn | Đang dùng gợi ý, Đã tự chọn, Chưa chọn. Hệ thống ghi | Chữ, chỉ xem | Có | Chưa chọn |

Gợi ý nạp sẵn theo bảng ánh xạ của doanh nghiệp (bản 04/12/2026):

- 111 sang 1111, 1112 và 112 sang 1121, 1122, theo loại tiền;
- 113: Không chuyển (Thông tư 133 không có tài khoản tiền đang chuyển), Kế toán trưởng xác nhận lại theo bảng ánh xạ;
- 211 sang 2111, 212 sang 2112, 213 sang 2113;
- 221, 222 sang 2281;
- 1282, 1283 sang 1288;
- 244 sang 1386;
- 2414 sang 2413;
- 3386 sang 3385 và 344 sang 3386 (hai số hiệu này lệch nhau giữa hai chế độ);
- 343 sang 3411;
- 3525 sang 3524;
- 511 sang 5113, 521 sang 511;
- 621, 622, 627 sang 154;
- các tài khoản cấp 2 của 641 sang 6421;
- các tài khoản cấp 2 của 642 sang 6422;
- các tài khoản cấp 2 của 821 sang 821.

**Biểu đồ hoạt động: Chọn tài khoản MISA**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Hệ thống liệt kê tài khoản Finny kèm tài khoản MISA gợi ý]
    B --> C[Người dùng chọn một tài khoản Finny]
    C --> D{Quy tắc đã dùng cho bút toán đã vào MISA?}
    D -- Có --> E[Người dùng bấm Đổi từ ngày, nhập ngày hiệu lực mới]
    E --> F[Hệ thống đóng quy tắc cũ, tạo quy tắc mới]
    F --> G{Chuyển sang MISA?}
    D -- Không --> G
    G -- Không --> H[Ghi cách chuyển là Không chuyển]
    G -- Có --> I{Dùng gợi ý?}
    I -- Có --> J[Ghi tài khoản gợi ý, trạng thái Đang dùng gợi ý]
    I -- Không --> K[Người dùng chọn tài khoản MISA khác, trạng thái Đã tự chọn]
    H --> L[Ghi người chọn, thời điểm chọn, nhật ký]
    J --> L
    K --> L
    L --> M{Còn tài khoản Chưa chọn?}
    M -- Có --> C
    M -- Không --> N([Kết thúc])
```

