# FIN-04 UC 4.4 Chạy đồng bộ

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Chạy đồng bộ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Chạy đồng bộ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên cần chạy đồng bộ ngay hoặc đặt lịch để Finny tự chạy hằng ngày, và được báo qua Lark khi lượt có lỗi. Kế toán cần đối tác nhận về chưa có liên kết mã dừng ở Chờ chọn, để danh bạ không trùng, không tự gộp. |
| Tác nhân | Người có quyền Sửa; Hệ thống |
| Mô tả ngắn | Finny trao đổi một loại dữ liệu với **hệ thống ngoài** qua một **kết nối**. **Người dùng** bấm chạy, hoặc hệ thống tự chạy theo lịch. Kết quả được ghi lại thành một **lượt đồng bộ**. |
| Điều kiện kích hoạt | Thủ công: người dùng có quyền Sửa trên FIN-04 FIN_Ket noi he thong, bấm "Chạy đồng bộ" ở thẻ kết nối (4.1) hoặc ở trang chi tiết kết nối. Nút chỉ hiện với quyền Sửa, và ẩn theo điều kiện 1a, 2a, 2c dưới đây. Theo lịch: đến giờ chạy khai trong **cấu hình** kết nối. |
| Điều kiện trước | Kết nối không Ngừng dùng và đã khai ít nhất một **loại dữ liệu đồng bộ**. **Pháp nhân** của kết nối đang hoạt động (QT-42). Chạy thủ công cần quyền Sửa trên FIN-04. |
| Quan hệ | Bao gồm: Gửi **thông báo** qua Lark (4.7) khi **lượt có lỗi**. |
| Quy tắc áp dụng | QT-06, QT-09 đến QT-15, QT-18, QT-33a đến QT-33g, QT-34, QT-36, QT-38, QT-42 |
| Kết quả | Một lượt đồng bộ ở trạng thái Xong hoặc Lỗi, có **số bản ghi**, **số lỗi**, **chi tiết lỗi**. **Liên kết mã** của các **bản ghi** đã trao đổi được lưu. Lượt đồng bộ **đối tác** có thêm một **lượt nhập** gắn với nó. Trong lượt nhập đó, đối tác chưa có liên kết mã dừng ở **Chờ chọn**, chưa tạo đối tác mới. |
| Kết quả khi không thành công | Bị chặn trước khi chạy thì không tạo lượt. Lượt không chạy hết thì kết thúc ở Lỗi kèm lý do. Bản ghi đã ghi trước đó giữ nguyên. **Quản trị viên** nhận thông báo (QT-15). |

**Wireframe: Trang chi tiết kết nối, chạy đồng bộ**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>LARK · Lark dùng chung <span class="wf-chip on">Đang dùng</span></h4>
      <small>Quản trị › Kết nối</small>
      <span class="wf-actions">
        <button class="wf-b primary">Chạy đồng bộ ▾</button> <b class="wf-n">1</b>
        <button class="wf-b">Sửa</button>
      </span>
    </div>
    <div class="wf-msg ok">Đồng bộ xong: 3 bản ghi, 0 lỗi, 3 dòng chờ chọn. Kế toán chọn đối tác ở Danh bạ đối tác › Dòng chờ chọn <b class="wf-n">7</b> <b class="wf-n">5b</b></div>
    <div class="wf-tabs"><span>Thông tin kết nối</span><span class="on">Lịch sử đồng bộ</span><span>Liên kết mã</span><span>Lịch sử thay đổi</span></div>
    <table class="wf-t">
      <thead>
        <tr><th>Loại dữ liệu, chiều</th><th>Thời điểm bắt đầu</th><th>Thời điểm kết thúc</th><th>Trạng thái</th><th>Số bản ghi</th><th>Số lỗi</th><th>Lý do</th><th>Người chạy</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>Đối tác, Nhận về</td><td>12/01/2027 10:30</td><td>12/01/2027 10:30</td><td><span class="wf-chip on">Xong</span></td><td class="num">3</td><td class="num">0</td><td></td><td>Quản trị viên <b class="wf-n">3</b></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Chạy đồng bộ: chọn loại dữ liệu</h5>
  <p>Đối tác, Nhận về</p>
  <p><small>Mỗi dòng là một loại dữ liệu đã khai, kèm chiều. Kết nối chỉ khai một loại thì bấm nút là chạy ngay, không hiện danh sách này.</small></p>
</div>
<p class="wf-cap">Trạng thái: ngày 12/01/2027, sau bước 7 của lượt đồng bộ Đối tác chạy thủ công trên kết nối LARK; đây là lượt đồng bộ đầu tiên của kết nối LARK. Danh sách thả xuống dưới nút Chạy đồng bộ vẽ ở khung phụ. Trong lúc lượt chạy, nút đổi thành "Đang chạy…" và bị khóa (bước 3).</p>
```

**Luồng chính (chạy thủ công)**

1. Người dùng bấm "Chạy đồng bộ". Kết nối khai nhiều loại dữ liệu thì dưới nút hiện danh sách thả xuống, mỗi dòng "Loại dữ liệu, chiều"; người dùng chọn một dòng. Kết nối chỉ khai một loại thì chạy ngay loại đó. Mỗi loại dữ liệu chỉ có một **chiều** (QT-09), nên chiều đi theo loại đã chọn.
2. Hệ thống kiểm tra hai điều: kết nối không ở trạng thái Ngừng dùng, và không có lượt chưa xong cùng loại dữ liệu (QT-06, QT-14).
3. Hệ thống tạo lượt đồng bộ ở trạng thái Chờ chạy, ghi thời điểm tạo lượt và người chạy. Nút đổi thành "Đang chạy…" và bị khóa. Bảng Lịch sử đồng bộ thêm dòng Chờ chạy hoặc Đang chạy. Người dùng rời màn hình thì lượt vẫn chạy; kết quả xem ở Lịch sử đồng bộ.
4. Khi bắt đầu trao đổi dữ liệu, hệ thống chuyển lượt sang Đang chạy và ghi thời điểm bắt đầu (QT-11). Hệ thống trao đổi dữ liệu với hệ thống ngoài bằng **khóa truy cập** của kết nối.
5. Với mỗi bản ghi, hệ thống tìm liên kết mã. Đã có liên kết thì cập nhật bản ghi đã liên kết. Chưa có thì tạo bản ghi mới và lưu liên kết mã (QT-18). Cách ghi từng trường theo quy định của **phân hệ** sở hữu dữ liệu. Loại dữ liệu Đối tác đi theo cách riêng ở bước 5b đến 5e (QT-33a đến QT-33g).
6. Bản ghi không ghi được thì bị bỏ qua, số lỗi tăng một, lý do được ghi vào chi tiết lỗi (QT-12).
7. Hết danh sách, hệ thống chuyển lượt sang Xong, ghi thời điểm kết thúc, số bản ghi, số lỗi. Với lượt chạy thủ công, hệ thống hiện "Đồng bộ xong: 12 bản ghi, 1 lỗi. Xem chi tiết lỗi ở Lịch sử đồng bộ", phần sau là liên kết mở lượt đó. Lượt không có lỗi thì câu chỉ có phần đầu. Lượt đối tác có dòng Chờ chọn hoặc Bỏ qua thì câu này thêm phần ở bước 5b, 5c.
8. Nếu là lượt có lỗi, hệ thống gửi thông báo nhóm Việc cần xử lý cho **quản trị viên** qua Lark, không có số liệu kế toán (QT-15, QT-22).
9. Kết nối đang ở Lỗi kết nối mà lượt này kết nối được hệ thống ngoài thì hệ thống trả kết nối về Đang dùng. Hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc (QT-06, QT-36).

**Luồng chạy theo lịch**

1. Đến giờ chạy trong lịch của một loại dữ liệu, hệ thống tự làm các bước 2 đến 9 của luồng chạy thủ công. Người chạy ghi là Hệ thống (QT-10). Hệ thống không hiện câu ở bước 7 vì không có ai đang xem màn hình. Finny dừng đúng giờ chạy thì hệ thống chạy bù một lượt ngay khi Finny hoạt động trở lại. Hệ thống không chạy bù nhiều lượt cho cùng một loại dữ liệu.
2. Lấy **tỷ giá** ngân hàng cũng chạy theo luồng này. Đến giờ chạy của loại dữ liệu Tỷ giá, hệ thống lấy tỷ giá của mọi **ngân hàng lấy tỷ giá** đang chọn kết nối đó. Hệ thống ghi vào bảng tỷ giá của FIN-02 FIN_Danh muc ke toan với nguồn Tự lấy từ ngân hàng (QT-34). Cách lấy như sau: <br>- Chỉ lấy ngoại tệ Đang dùng mà dòng ngân hàng lấy tỷ giá áp dụng (QT-34 d). <br>- Mỗi ngân hàng, mỗi ngoại tệ, mỗi ngày là một bản ghi, ghi ba dòng tỷ giá: Trung bình, Mua, Bán (QT-34 d). <br>- Ngày đó đã có dòng nhập tay hoặc nhập từ tệp cùng loại tỷ giá: giữ dòng đã có, bản ghi ghi Bỏ qua (QT-34 h). <br>- Ngân hàng không công bố tỷ giá ngày đó: bản ghi ghi Bỏ qua, không tính lỗi, không gửi tin (QT-34 i). <br>- Dòng Tự lấy đã bị thay ở FIN-02: lượt sau không ghi đè dòng thay (QT-34 j). <br>- Tỷ giá nào không lấy được thì tính là một bản ghi lỗi, các tỷ giá khác vẫn được ghi (QT-12). Lượt có lỗi báo cả quản trị viên lẫn Kế toán trưởng (QT-15 f).

**Luồng ngoại lệ**

- 1a. Kết nối chưa khai **loại dữ liệu đồng bộ** nào: nút "Chạy đồng bộ" không hiện. Ví dụ: kết nối Lark khi chưa bật loại dữ liệu Đối tác.
- 2a. Kết nối Ngừng dùng: nút "Chạy đồng bộ" không hiện. Đến giờ chạy theo lịch, hệ thống bỏ qua, không tạo lượt.
- 2c. Kết nối riêng của công ty Ngừng hoạt động: nút "Chạy đồng bộ" không hiện. Đến giờ chạy theo lịch, hệ thống bỏ qua, không tạo lượt (QT-42).
- 2b. Đang có lượt chưa xong cùng loại dữ liệu: chạy thủ công thì hiện "Đang có một lượt đồng bộ chưa xong. Hãy đợi lượt kết thúc", không tạo lượt. Chạy theo lịch thì hệ thống bỏ qua lần chạy đó.
- 4a. Không kết nối được hệ thống ngoài: lượt chuyển sang Lỗi, số bản ghi là 0. Hệ thống ghi thời điểm kết thúc và lý do "Hệ thống ngoài không phản hồi". Hệ thống gửi thông báo cho quản trị viên (QT-15). **Trạng thái kết nối** không đổi.
- 4b. Hệ thống ngoài từ chối khóa truy cập: lượt chuyển sang Lỗi, số bản ghi là 0. Hệ thống ghi thời điểm kết thúc và lý do "Khóa truy cập bị từ chối". Hệ thống gửi thông báo cho quản trị viên (QT-15). Kết nối chuyển sang Lỗi kết nối, hệ thống gửi thông báo kiểm soát cho Tổng giám đốc (QT-06, QT-36).
- 5a. Lỗi hệ thống giữa chừng, hoặc lượt bị ngắt vì máy chủ dừng: hệ thống tự chuyển lượt sang Lỗi theo QT-11 d. Lượt Chờ chạy hoặc Đang chạy không cập nhật quá 1 giờ, hoặc còn dở khi Finny hoạt động lại, thì chuyển Lỗi. Lý do ghi "Lượt bị ngắt giữa chừng". Hệ thống ghi thời điểm kết thúc và số bản ghi đã xử lý. Các bản ghi đã ghi trước đó và liên kết mã của chúng giữ nguyên. Quản trị viên nhận tin (QT-15). Lượt này có nút **Chạy lại** như mọi lượt Lỗi; chạy lại không tạo trùng (QT-18). Từ lúc lượt chuyển Lỗi, chạy đồng bộ, ngừng dùng và lượt theo lịch không còn bị chặn bởi 2b.
- 5b. Loại dữ liệu Đối tác: hệ thống không ghi thẳng vào danh bạ. Hệ thống tạo một lượt nhập gắn với lượt đồng bộ, không có tệp. Mỗi đối tác nhận về thành một dòng của lượt nhập (QT-33a). Đối tác đã có liên kết mã thì được cập nhật, nhưng không bị **ghi đè** tên, mã số thuế, tài khoản ngân hàng (QT-33c). Đối tác chưa có liên kết mã thì hệ thống tìm gợi ý trùng, nhưng không tạo, không gộp. Dòng đó dừng ở Chờ chọn, kèm các đối tác gợi ý nếu có. Dòng Chờ chọn tính vào số bản ghi, không tính vào số lỗi (QT-33d, QT-33e). Tư cách và loại đối tác không lấy từ Lark, thiếu hai trường này không làm dòng thành Lỗi (QT-33a e). Kết thúc lượt chạy thủ công, hệ thống hiện "Đồng bộ xong: 3 bản ghi, 0 lỗi, 3 dòng chờ chọn. Kế toán chọn đối tác ở Danh bạ đối tác › Dòng chờ chọn". Ở thẻ "Dòng chờ chọn" của FIN-03 FIN_Danh ba doi tac, kế toán bấm một trong bốn nút (QT-33f): <br>- "Dùng đối tác này": lưu liên kết mã với đối tác đã chọn, dòng chuyển Đã nhập. <br>- "Không phải, tạo mới" hoặc "Tạo mới": mở hộp "Bổ sung trước khi tạo" để chọn loại đối tác và tư cách, rồi tạo đối tác và lưu liên kết mã. <br>- "Bỏ qua dòng này": không tạo, không liên kết; các lượt sau ghi Bỏ qua mã này (QT-33g e). <br>Liên kết mã ghi người tạo là kế toán đó.
- 5c. Lượt sau gặp lại đối tác còn đang Chờ chọn: hệ thống không tạo thêm dòng Chờ chọn và không tạo đối tác. Trong lượt nhập của lượt sau, dòng đó ghi Bỏ qua với lý do "Đối tác đang chờ chọn ở lượt nhập trước". Dòng Bỏ qua tính vào số bản ghi, không tính vào số lỗi. Câu kết quả thêm phần số dòng bỏ qua, ví dụ "Đồng bộ xong: 3 bản ghi, 0 lỗi, 1 dòng bỏ qua" (QT-33g).
- 5d. Đối tác nhận về không hợp lệ, ví dụ thiếu tên: dòng của lượt nhập ghi Lỗi kèm lý do. Bản ghi này tính là một bản ghi lỗi của lượt đồng bộ như bước 6 (QT-12, QT-33b).
- 5e. Đối tác đã có liên kết mã mà tên, mã số thuế hoặc tài khoản ngân hàng nhận về khác với Finny: hệ thống giữ nguyên giá trị trên Finny. Giá trị nhận về chỉ hiện trên dòng của lượt nhập để kế toán xem (QT-33c).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kế toán trưởng chỉ có quyền Xem trên FIN-04 | Mở trang chi tiết TASKY-MDR | Không có nút "Chạy đồng bộ". Kiểm cùng FIN-01 FIN_Quan tri va phan quyen |
| 2 | Kế toán trưởng có quyền Xem trên FIN-04 nhưng không giữ vai trò Quản trị | Một lượt của TASKY-MDR kết thúc ở Lỗi. Hôm sau, lượt Tỷ giá 08:30 của TYGIA-NH kết thúc ở Lỗi | Kế toán trưởng không nhận tin lỗi của TASKY-MDR; chỉ người giữ vai trò Quản trị nhận (QT-15). Kế toán trưởng có nhận tin lỗi tỷ giá, kèm đường dẫn mở bảng tỷ giá ở FIN-02 (QT-15 f) |
| 3 | Lượt 08:30 ngày 19/03/2027 của TYGIA-NH lỗi. Kế toán nhập tay tỷ giá USD Vietcombank ngày đó kèm ảnh | Quản trị viên bấm Chạy lại lượt đó | Dòng nhập tay giữ nguyên. Bản ghi USD Vietcombank ghi Bỏ qua với lý do "Đã có tỷ giá nhập tay USD Vietcombank ngày 19/03/2027" (QT-34 h) |
| 4 | Ngày 01/05/2027 ngân hàng không công bố tỷ giá | Lượt Tỷ giá theo lịch chạy | Lượt Xong, 0 lỗi; bản ghi ghi Bỏ qua "Ngân hàng không công bố tỷ giá ngày này"; không có tin gửi đi (QT-34 i) |
| 5 | Lượt TASKY-MDR đang chạy thì máy chủ khởi động lại | Finny chạy lại | Lượt chuyển Lỗi, lý do "Lượt bị ngắt giữa chừng"; có nút Chạy lại; lượt theo lịch hôm sau chạy bình thường (QT-11 d) |

**Bảng 4.4a Trường đối tác nhận từ Lark (QT-33a)**

Mỗi trường nhận về ghi vào trường tương ứng của FIN-03 Bảng 4.2. Trường không có trong bảng này không lấy từ Lark.

| STT | Trường bên Lark | Trường đối tác ở FIN-03 Bảng 4.2 | Ghi chú |
| ---: | --- | --- | --- |
| 1 | Tên | Tên đối tác (trường 2) | Bắt buộc. Thiếu thì dòng Lỗi (QT-33b) |
| 2 | Mã số thuế | Mã số thuế (trường 6) | |
| 3 | Địa chỉ | Địa chỉ (trường 11) | |
| 4 | Email | Email (trường 12) | |
| 5 | Điện thoại | Điện thoại (trường 13) | |
| 6 | Người liên hệ | Người liên hệ (trường 14) | |
| 7 | Mã bản ghi bên Lark | Mã bên hệ thống ngoài của liên kết mã | Ví dụ KH-0087 |
| 8 | Không có | Loại đối tác, Là khách hàng, Là nhà cung cấp (trường 4, 7, 8) | Không lấy từ Lark, không làm dòng Lỗi. Kế toán chọn ở hộp "Bổ sung trước khi tạo" (QT-33a e, QT-33f b) |

**Biểu đồ hoạt động: Chạy đồng bộ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Chạy đồng bộ hoặc đến giờ chạy theo lịch]
    B --> C{Kết nối Ngừng dùng hoặc pháp nhân Ngừng hoạt động?}
    C -- Có --> D[Không tạo lượt] --> Z([Kết thúc])
    C -- Không --> E{Đang có lượt chưa xong?}
    E -- Có --> D
    E -- Không --> F[Tạo lượt Chờ chạy, ghi thời điểm tạo lượt]
    F --> F2[Chuyển Đang chạy, ghi thời điểm bắt đầu]
    F2 --> G{Kết nối được hệ thống ngoài?}
    G -- Không --> H[Lượt Lỗi, ghi lý do]
    H --> H2{Bị từ chối khóa truy cập?}
    H2 -- Có --> H3[Kết nối chuyển Lỗi kết nối, gửi thông báo kiểm soát] --> M
    H2 -- Không --> M
    G -- Có --> I[Xử lý từng bản ghi, lưu liên kết mã, ghi bản ghi lỗi, để Chờ chọn đối tác chưa có liên kết mã]
    I --> K[Lượt Xong, ghi số bản ghi và số lỗi]
    K --> L{Số lỗi lớn hơn 0?}
    L -- Không --> Z
    L -- Có --> M[Gửi thông báo cho quản trị viên qua Lark]
    M --> Z
```

