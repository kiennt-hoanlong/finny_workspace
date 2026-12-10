# FIN-03 UC 4.9 Gộp đối tác trùng

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Gộp đối tác trùng

| Mục | Nội dung |
| --- | --- |
| Tên use case | Gộp đối tác trùng |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần xem hai đối tác nghi trùng cạnh nhau rồi mới gộp hoặc từ chối. Mục đích là một công ty chỉ còn một đối tác, công nợ không bị tách đôi, không gộp nhầm. |
| Tác nhân | Kế toán (xác nhận, từ chối); Người có **quyền** Tạo (tạo đề xuất); Hệ thống (tự rà đề xuất) |
| Mô tả ngắn | Một công ty đã bị khai báo thành hai **đối tác** có hai mã. Hệ thống hoặc người dùng đề xuất gộp; kế toán xác nhận rồi mới gộp. Nhờ vậy **công nợ** và báo cáo không bị tách đôi. |
| Điều kiện kích hoạt | Có một **đề xuất gộp**, sinh ra theo một trong ba cách của QT-23: <br>- Hệ thống tự rà ra. <br>- Người có quyền Tạo bấm "Đề xuất gộp" ở trang chi tiết đối tác. <br>- Người không phải kế toán chọn "Không phải, tạo mới" khi có **gợi ý trùng**. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Xác nhận, từ chối: người dùng giữ **vai trò** Kế toán hoặc **Kế toán trưởng** tại công ty đó (QT-19). Hai đối tác không ở **trạng thái** Đã gộp. |
| Quy tắc áp dụng | QT-11.1, QT-13, QT-14, QT-18, QT-19, QT-20, QT-21, QT-23, QT-25, QT-32 |
| Kết quả | Xác nhận: **chứng từ** chưa **ghi sổ** chuyển sang **đối tác giữ lại**. **Đối tác bị gộp** ở trạng thái Đã gộp. Báo cáo quy về đối tác giữ lại. Có một bản ghi **lịch sử gộp**. **Tổng giám đốc** mọi công ty nhận **thông báo kiểm soát**. Từ chối: hai đối tác giữ nguyên, cặp này thành **cặp đã ghi nhớ**. |
| Kết quả khi không thành công | Gộp bị chặn hoặc lỗi giữa chừng: không có gì bị chuyển, đề xuất vẫn Chờ xác nhận. Hệ thống hiện câu báo theo luồng ngoại lệ. |

**Wireframe: Danh sách đề xuất gộp, so sánh hai đối tác và xác nhận**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Đề xuất gộp</h4></div>
    <div class="wf-row"><span class="wf-in sel">Trạng thái: Chờ xác nhận</span></div>
    <table class="wf-t">
      <thead>
        <tr><th>Đối tác thứ nhất</th><th>Đối tác thứ hai</th><th>Căn cứ</th><th>Cách sinh</th><th>Người tạo</th><th>Ngày tạo</th><th>Trạng thái</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>DT00131 Cty Minh An</td><td>DT00125 Công ty TNHH Vật tư Minh An</td><td>Người dùng đề xuất</td><td>Người dùng bấm Đề xuất gộp</td><td>Kế toán trưởng</td><td>12/01/2027</td><td><span class="wf-chip">Chờ xác nhận</span></td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 1, Kế toán trưởng mở danh sách từ nút "Đề xuất gộp (1)" ở màn hình danh bạ, lúc 10:00 ngày 12/01/2027 (bước 12 của mục 5). Cách sinh là một trong ba: hệ thống tự rà, người dùng bấm Đề xuất gộp, tạo mới dù có gợi ý trùng.</p>
<p class="wf-cap"><b>Màn hình đề xuất gộp, so sánh hai đối tác và xác nhận</b></p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Đề xuất gộp <span class="wf-chip">Chờ xác nhận</span> <b class="wf-n">1</b><small>Căn cứ: người dùng đề xuất</small></h4>
    </div>
    <div class="wf-cols">
      <div class="wf-card">
        <h5>DT00131 Cty Minh An <b class="wf-n">2</b></h5>
        <div><span class="wf-rad">Đối tác giữ lại</span></div>
        <ul>
          <li>Mã số thuế: 0101234567</li>
          <li>Tư cách: Nhà cung cấp</li>
          <li>Công ty trong nhóm: Không</li>
          <li>Địa chỉ: chưa có</li>
          <li>Tài khoản ngân hàng: chưa có</li>
          <li>Công nợ hiện tại tại Hoàn Long: phải trả 44.000.000 đ</li>
        </ul>
      </div>
      <div class="wf-card">
        <h5>DT00125 Công ty TNHH Vật tư Minh An</h5>
        <div><span class="wf-rad on">Đối tác giữ lại</span> <b class="wf-n">3</b></div>
        <ul>
          <li>Mã số thuế: 0101234567</li>
          <li>Tư cách: Nhà cung cấp</li>
          <li>Công ty trong nhóm: Không</li>
          <li>Địa chỉ: 12 Láng Hạ, Đống Đa, Hà Nội</li>
          <li>Tài khoản ngân hàng: Vietcombank 0011004567890</li>
          <li>Công nợ hiện tại tại Hoàn Long: phải trả 20.000.000 đ</li>
        </ul>
      </div>
    </div>
    <div class="wf-kv">
      <div><span>Chứng từ chưa ghi sổ sẽ chuyển</span><b>2 (chứng từ chi tiền: 2)</b></div>
      <div><span>Chứng từ đã ghi sổ sẽ giữ nguyên</span><b>4</b></div>
    </div>
    <div class="wf-more">Bút toán điều chỉnh, hủy cho chứng từ đã ghi sổ của đối tác bị gộp nên ghi trước khi gộp; ghi sau khi gộp sẽ mang đối tác giữ lại</div>
    <div class="wf-msg err">Gộp không hoàn tác được</div>
    <div class="wf-form">
      <div class="wf-f full"><label>Gõ mã đối tác bị gộp để xác nhận <i>*</i></label><span class="wf-in">DT00131</span></div>
    </div>
    <div class="wf-foot">
      <button class="wf-b">Không phải một đối tượng</button> <b class="wf-n">3a</b>
      <button class="wf-b danger">Xác nhận gộp</button>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 3 với dữ liệu bước 12 của mục 5; Kế toán trưởng xem đề xuất; hệ thống đã chọn sẵn DT00125 làm đối tác giữ lại vì được tạo trước (bước 2); đây chỉ là gợi ý; Kế toán trưởng đã gõ mã DT00131, chưa bấm Xác nhận gộp. Hai đối tác cùng mã số thuế nên không có cảnh báo đỏ và ô Nội dung xác minh; khi xảy ra 2a hoặc 2b, hai phần này hiện ngay trên ô gõ mã xác nhận. Dòng Công nợ hiện tại theo QT-11.1 b. Nút "Xác nhận gộp" màu đỏ vì gộp không hoàn tác được (mục 6).</p>
```

**Luồng chính**

1. Kế toán bấm nút "Đề xuất gộp" ở màn hình danh bạ (4.1 bước 7) để mở danh sách đề xuất gộp, rồi chọn một đề xuất. Mỗi đề xuất nêu hai đối tác và căn cứ. Căn cứ là một hoặc nhiều dấu hiệu của QT-21, hoặc "người dùng đề xuất", hoặc "tạo mới dù có gợi ý trùng".
2. Hệ thống hiện hai đối tác cạnh nhau: mã, tên, **mã số thuế**, tư cách, **Công ty trong nhóm**, địa chỉ, **tài khoản ngân hàng**. Hệ thống hiện thêm công nợ hiện tại và chứng từ chưa ghi sổ ở từng công ty, theo QT-11.1 b. Hệ thống chọn sẵn đối tác được tạo trước làm đối tác giữ lại; đây chỉ là gợi ý, kế toán xem lại trước khi gõ mã xác nhận. Lý do: đối tác tạo trước thường là bản gốc chuyển từ MISA. Hệ thống hiện số chứng từ chưa ghi sổ sẽ chuyển (chia theo **loại chứng từ**), và số chứng từ đã ghi sổ sẽ giữ nguyên. Kế toán đổi lựa chọn thì hai con số này cập nhật theo. Màn hình có dòng chữ đỏ "Gộp không hoàn tác được" (QT-14 e). Kèm dòng nhắc "Bút toán điều chỉnh, hủy cho chứng từ đã ghi sổ của đối tác bị gộp nên ghi trước khi gộp; ghi sau khi gộp sẽ mang đối tác giữ lại".
3. Kế toán giữ hoặc đổi đối tác giữ lại, gõ **mã đối tác** bị gộp vào ô xác nhận, bấm "Xác nhận gộp". Nếu đang có cảnh báo đỏ ở 2a hoặc 2b, kế toán phải nhập thêm nội dung xác minh.
4. Hệ thống chuyển sang đối tác giữ lại (QT-13.3, QT-14, QT-20):<br>- Chứng từ chưa ghi sổ, hợp đồng, đơn hàng và **liên kết với hệ thống ngoài**. <br>- Những tài khoản ngân hàng và **thiết lập theo pháp nhân** mà đối tác giữ lại chưa có. <br>- Tên và các **tên gọi khác** của đối tác bị gộp, thành tên gọi khác của đối tác giữ lại. <br>- Tệp đính kèm của đối tác bị gộp, gắn thêm vào đối tác giữ lại (QT-13.3 a). <br>**Bút toán** và chứng từ đã ghi sổ không đổi (QT-13.4).
5. Hệ thống đặt tư cách của đối tác giữ lại bằng hợp tư cách của hai đối tác. Các trường còn trống của đối tác giữ lại lấy giá trị của đối tác bị gộp (QT-13.3).
6. Hệ thống làm tiếp ba việc:<br>- Cộng **số dư chi tiết** của đối tác bị gộp vào đối tác giữ lại (QT-13.4). <br>- Trỏ các đối tác đã gộp vào đối tác bị gộp từ trước sang đối tác giữ lại (QT-13.5). <br>- Chuyển Bị từ chối các **yêu cầu đổi mã** Chờ duyệt của đối tác bị gộp và gửi tin Lark cho người gửi. Chuyển Từ chối các đề xuất gộp Chờ xác nhận khác của nó (QT-13.6).
7. Hệ thống chuyển đối tác bị gộp sang Đã gộp và ghi nhật ký. Hệ thống lưu lịch sử gộp: **bản chụp dữ liệu**, số chứng từ đã chuyển, người xác nhận, nội dung xác minh nếu có. Màn hình hiện "Đã gộp DT00131 vào DT00125, chuyển 2 chứng từ chưa ghi sổ", kèm lời nhắc "Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125". Kế toán trưởng của từng công ty nêu trong lời nhắc nhận một tin Lark cùng nội dung (QT-13.7 c).
8. Hệ thống gửi thông báo kiểm soát và ghi lần gộp vào **báo cáo ngoại lệ hằng tháng** của Hoàn Long theo QT-32. Thông báo liệt kê các tài khoản ngân hàng chuyển từ đối tác bị gộp sang, ghi ngân hàng và 4 số cuối. Báo cáo tính các **tài khoản** này là tài khoản ngân hàng mới (QT-13.3). Lần gộp **lệch danh tính** được đánh dấu đỏ riêng ở cả hai nơi. Tin chỉ ghi "Có nội dung xác minh" kèm đường dẫn; nội dung xác minh xem trong Finny (QT-13.7 b).

**Luồng ngoại lệ**

1. 1a. Người có quyền Tạo bấm "Đề xuất gộp" ở trang chi tiết đối tác, chọn đối tác thứ hai: hệ thống tạo đề xuất, đi tiếp bước 2. Ô chọn đối tác thứ hai tìm như 4.1 bước 3, không hiện đối tác Đã gộp (1b). Chọn chính đối tác đang xem: hiện "Hai đối tác trùng nhau. Hãy chọn một đối tác khác". Cặp đã ghi nhớ vẫn đề xuất lại được theo cách này. Khi đó hệ thống tạo một đề xuất mới Chờ xác nhận; lần từ chối cũ giữ nguyên để tra cứu (QT-23).
2. 1b. Đối tác thứ hai đang ở trạng thái Đã gộp: không có trong danh sách để chọn.
3. 1c. Người dùng không giữ vai trò Kế toán hoặc Kế toán trưởng tại công ty đang làm việc: người đó tạo được đề xuất như 1a. Người đó không thấy nút "Xác nhận gộp", "Không phải một đối tượng"; dòng công nợ hiện theo QT-11.1 b, không có số tiền. Đề xuất chờ kế toán quyết (QT-19, QT-23).
4. 1d. Cặp này đã có một đề xuất Chờ xác nhận, theo thứ tự nào cũng vậy. Hệ thống không tạo đề xuất thứ hai và mở đề xuất đó (QT-23). Người giữ vai trò Kế toán, Kế toán trưởng thấy "Cặp này đã có đề xuất gộp đang chờ xác nhận. Hãy xử lý đề xuất đó". Người khác thấy "Cặp này đã có đề xuất gộp đang chờ kế toán xác nhận".
5. 2a. Hai đối tác đều có mã số thuế mà khác nhau: hệ thống không chặn gộp, tự đánh dấu đề xuất là lệch danh tính. Hệ thống hiện cảnh báo đỏ "Hai đối tác có mã số thuế khác nhau. Hãy xác minh và ghi nội dung xác minh trước khi gộp", và hiện ô "Nội dung xác minh" bắt buộc (QT-13.2). Kế toán vẫn chọn được "Xác nhận gộp" hoặc "Không phải một đối tượng".
6. 2b. Hai đối tác đều có **số giấy tờ** mà khác nhau: xử lý như 2a, cảnh báo đỏ là "Hai đối tác có số giấy tờ khác nhau. Hãy xác minh và ghi nội dung xác minh trước khi gộp" (QT-13.2).
7. 2c. Hai đối tác khác nhau ở ô "Công ty trong nhóm" hoặc ô Pháp nhân tương ứng: nút "Xác nhận gộp" bị khóa. Hệ thống hiện "Hai đối tác khác nhau ở ô Công ty trong nhóm hoặc Pháp nhân tương ứng nên không gộp được. Hãy sửa cho giống nhau trước khi gộp" (QT-13.1). "Không phải một đối tượng" vẫn bấm được.
8. 3a. Kế toán bấm "Không phải một đối tượng": bắt buộc ghi lý do. Để trống thì hiện "Chưa nhập lý do từ chối. Hãy nhập lý do" và không lưu. Có lý do thì đề xuất chuyển Từ chối, hai đối tác giữ nguyên, cặp này thành cặp đã ghi nhớ. Người dùng vẫn tự đề xuất lại được như 1a (QT-23).
9. 3b. Có cảnh báo đỏ ở 2a hoặc 2b, kế toán để trống ô "Nội dung xác minh" và bấm "Xác nhận gộp": hiện "Chưa nhập nội dung xác minh. Hãy nhập nội dung xác minh trước khi gộp", không gộp (QT-13.2).
10. 3c. Mã gõ vào ô xác nhận khác mã đối tác bị gộp: hiện "Mã vừa gõ khác mã đối tác bị gộp. Hãy gõ đúng mã DT00131", không gộp.
11. 4a. Lỗi giữa chừng: hủy toàn bộ thao tác, không có gì bị chuyển, hiện "Gộp không thành công, dữ liệu chưa thay đổi. Hãy thử lại".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Ô Tạo ở hàng FIN-03 được bật cho vai trò Người lập phiếu (tình huống kiểm thử, cách dựng ở 4.2). Trưởng bộ phận kinh doanh ở trang chi tiết DT00131. | Bấm "Đề xuất gộp", chọn DT00125. | Hệ thống tạo đề xuất và mở màn hình so sánh. Người này không thấy nút "Xác nhận gộp" và "Không phải một đối tượng" (1c). Dòng công nợ chỉ ghi "Đối tác còn số dư công nợ tại Hoàn Long", không có số tiền (QT-11.1 b). |

**Biểu đồ hoạt động: Gộp đối tác**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Hệ thống hoặc người dùng tạo đề xuất gộp]
    B --> B2{Cặp đã có đề xuất Chờ xác nhận?}
    B2 -- Có --> B3[Mở đề xuất đang chờ] --> C
    B2 -- Không --> C[Kế toán xem hai đối tác cạnh nhau]
    C --> C2{Mã số thuế hoặc số giấy tờ đều có mà khác nhau?}
    C2 -- Có --> C3[Hiện cảnh báo đỏ, bắt buộc nhập nội dung xác minh] --> D
    C2 -- Không --> D{Đúng là một đối tượng?}
    D -- Không --> E[Ghi lý do, đề xuất Từ chối, thành cặp đã ghi nhớ] --> Z([Kết thúc])
    D -- Có --> D2{Khác nhau ở ô Công ty trong nhóm hoặc Pháp nhân tương ứng?}
    D2 -- Có --> D3[Chặn gộp, báo sửa cho giống nhau] --> Z
    D2 -- Không --> F[Chọn đối tác giữ lại, gõ mã bị gộp, xác nhận]
    F --> G[Chuyển chứng từ chưa ghi sổ, tài khoản ngân hàng, thiết lập, tên gọi khác, hợp tư cách, điền trường trống]
    G --> H{Thành công?}
    H -- Không --> I[Hủy toàn bộ, báo lỗi] --> Z
    H -- Có --> J[Cộng số dư chi tiết, trỏ lại đối tác đã gộp trước đó, từ chối yêu cầu đổi mã đang chờ]
    J --> K[Đánh dấu Đã gộp, lưu lịch sử, ghi nhật ký]
    K --> K2[Gửi thông báo kiểm soát cho Tổng giám đốc mọi pháp nhân, ghi báo cáo ngoại lệ của Hoàn Long]
    K2 --> K3[Nhắc gộp bên MISA một lần] --> Z
```

