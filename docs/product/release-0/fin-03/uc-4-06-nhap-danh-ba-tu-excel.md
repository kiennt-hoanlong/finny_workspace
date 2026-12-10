# FIN-03 UC 4.6 Nhập danh bạ từ Excel

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Nhập danh bạ từ Excel

| Mục | Nội dung |
| --- | --- |
| Tên use case | Nhập danh bạ từ Excel |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần nhập nhiều đối tác một lần từ Excel, giữ nguyên mã MISA. Mục đích là nạp danh bạ lúc triển khai mà không gõ tay từng đối tác. |
| Tác nhân | Người có **quyền** Tạo, nạp sẵn chỉ kế toán: tải tệp, xử lý dòng Chờ chọn. <br>Kế toán: quyết các **đề xuất gộp** sinh ra khi người không phải kế toán tạo mới. <br>Hệ thống: tạo **lượt nhập** nguồn **Đồng bộ**. |
| Mô tả ngắn | Người dùng tải tệp Excel theo mẫu để tạo nhiều **đối tác** một lần. Việc này dùng khi nạp danh bạ lúc triển khai. Danh sách khách hàng, nhà cung cấp thật do công ty cung cấp sau; đội phát triển dọn trùng trước khi nạp. Mã **MISA** được giữ nguyên. Đối tác lấy về qua **đồng bộ** (FIN-04 FIN_Ket noi he thong) cũng đi qua một lượt nhập và hiện ở cùng màn hình này. |
| Điều kiện kích hoạt | Người dùng bấm "Nhập từ Excel". Với nguồn Đồng bộ: một lượt đồng bộ đối tác chạy ở FIN-04. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền Tạo trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19). Tệp không quá 5.000 dòng và 5 MB (mục 6). |
| Quy tắc áp dụng | QT-01 đến QT-06, QT-15, QT-16, QT-17, QT-20, QT-21, QT-22, QT-23, QT-28, QT-29, QT-32, QT-34, QT-35 |
| Kết quả | Một **lượt nhập** với số dòng thành công, lỗi, bỏ qua, chờ chọn. Đối tác hợp lệ được tạo với nguồn Nhập Excel (lượt nhập nguồn Excel) hoặc nguồn Đồng bộ (lượt nhập nguồn Đồng bộ). |
| Kết quả khi không thành công | Tệp sai mẫu hoặc quá giới hạn: không tạo lượt nhập. Lỗi hệ thống giữa chừng: lượt nhập Thất bại, các dòng đã nhập giữ nguyên, dòng Chờ chọn vẫn ở thẻ Dòng chờ chọn (3a). |

**Wireframe: Màn hình nhập từ Excel: kết quả một lượt nhập và thẻ Dòng chờ chọn**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Nhập từ Excel</h4>
      <span class="wf-actions"><button class="wf-b">Tải tệp mẫu</button> <b class="wf-n">1</b></span>
    </div>
    <div class="wf-tabs"><span class="on">Lượt nhập</span><span>Dòng chờ chọn</span> <b class="wf-n">6</b></div>
    <div class="wf-up">Chọn tệp Excel theo mẫu <button class="wf-b primary">Tải lên</button> <b class="wf-n">2</b></div>
    <div class="wf-more">Dòng có mã đã có trong danh bạ sẽ bị bỏ qua, không cập nhật. Muốn sửa đối tác đã có thì sửa ở trang chi tiết</div>
    <div class="wf-card">
      <h5>Danh sách lượt nhập</h5>
      <div class="wf-row"><span class="wf-in sel">Nguồn: Tất cả</span></div>
      <table class="wf-t">
        <thead>
          <tr><th>Nguồn</th><th>Thời điểm</th><th>Người tải</th><th>Trạng thái</th><th class="num">Tổng số dòng</th><th class="num">Thành công</th><th class="num">Lỗi</th><th class="num">Bỏ qua</th><th class="num">Chờ chọn</th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>Excel<br><small>DanhBaDoiTac-MISA.xlsx</small></td><td>05/01/2027 09:00</td><td>Kế toán trưởng</td><td><span class="wf-chip on">Hoàn tất</span></td><td class="num">5</td><td class="num">2</td><td class="num">1</td><td class="num">1</td><td class="num">1</td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-row">Lượt nhập nguồn Excel <span class="wf-chip on">Hoàn tất</span> <b class="wf-n">5</b></div>
    <div class="wf-cols">
      <div class="wf-card"><small>Tổng số dòng</small><b>5</b></div>
      <div class="wf-card"><small>Thành công</small><b>2</b></div>
      <div class="wf-card"><small>Lỗi</small><b>1</b></div>
      <div class="wf-card"><small>Bỏ qua</small><b>1</b></div>
      <div class="wf-card"><small>Chờ chọn</small><b>1</b></div>
    </div>
    <div class="wf-row"><span class="wf-in sel">Kết quả: Lỗi, Bỏ qua, Chờ chọn</span></div>
    <table class="wf-t">
      <thead>
        <tr><th class="num">Dòng</th><th>Mã đối tác</th><th>Tên đối tác</th><th>Kết quả <b class="wf-n">4</b></th><th>Lý do</th><th>Đối tác gợi ý</th></tr>
      </thead>
      <tbody>
        <tr><td class="num">3</td><td>DT00128</td><td></td><td><span class="wf-chip warn">Lỗi</span></td><td>Chưa nhập Tên đối tác. Hãy nhập đủ các trường bắt buộc</td><td></td></tr>
        <tr><td class="num">4</td><td>DT00125</td><td>Minh An</td><td><span class="wf-chip off">Bỏ qua</span></td><td>Mã đối tác đã tồn tại</td><td></td></tr>
        <tr class="sel"><td class="num">5</td><td>DT00131</td><td>Cty Minh An</td><td><span class="wf-chip">Chờ chọn</span></td><td>Xử lý ở thẻ Dòng chờ chọn</td><td>DT00125 Công ty TNHH Vật tư Minh An, mã số thuế 0101234567, 12 Láng Hạ, Đống Đa, Hà Nội</td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <h5>Dòng được tự cấp mã</h5>
      <p>Dòng 1: Công ty CP In Hoa Sen, mã mới DT00126</p>
    </div>
    <div class="wf-foot"><button class="wf-b">Tải tệp lỗi</button> <b class="wf-n">7</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: đang xem lượt nhập nguồn Excel sau bước 5, với tệp 5 dòng ở mục 5; dòng 1 để trống ô mã nên được tự cấp DT00126; dòng 5 chờ kế toán chọn ở thẻ Dòng chờ chọn (bước 6). Lượt nhập nguồn Đồng bộ của ví dụ ở FIN-04, mục 5, bước 11 xảy ra sau thời điểm này nên chưa có trong danh sách.</p>
<p class="wf-cap"><b>Thẻ Dòng chờ chọn</b></p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Nhập từ Excel</h4></div>
    <div class="wf-tabs"><span>Lượt nhập</span><span class="on">Dòng chờ chọn (1)</span></div>
    <div class="wf-row"><span class="wf-in sel">Nguồn: Tất cả</span></div>
    <div class="wf-card">
      <h5>Dòng 5, lượt nhập DanhBaDoiTac-MISA.xlsx (Excel, 05/01/2027 09:00)</h5>
      <div class="wf-kv">
        <div><span>Tên trong tệp</span><b>Cty Minh An</b></div>
        <div><span>Mã số thuế</span><b>0101234567</b></div>
        <div><span>Số giấy tờ</span><b></b></div>
        <div><span>Địa chỉ</span><b></b></div>
        <div><span>Điện thoại</span><b></b></div>
        <div><span>Số tài khoản</span><b></b></div>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th></th><th>Đối tác gợi ý</th><th>Mã số thuế</th><th>Địa chỉ</th><th>Khớp theo</th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td><span class="wf-rad on"></span></td><td>DT00125 Công ty TNHH Vật tư Minh An</td><td>0101234567</td><td>12 Láng Hạ, Đống Đa, Hà Nội</td><td>Mã số thuế, Tên</td></tr>
        </tbody>
      </table>
      <div class="wf-foot"><button class="wf-b">Bỏ qua dòng này</button><button class="wf-b">Không phải, tạo mới</button><button class="wf-b primary">Dùng đối tác này</button></div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 6, Kế toán trưởng mở thẻ Dòng chờ chọn sau lượt nhập của mục 5; dòng 5 có một gợi ý DT00125 được chọn sẵn. Bấm "Bỏ qua dòng này" thì hộp thoại hỏi lý do (bắt buộc).</p>
```

**Luồng chính**

1. Màn hình "Nhập từ Excel" có hai thẻ: "Lượt nhập" và "Dòng chờ chọn". Thẻ "Lượt nhập" có nút "Tải tệp mẫu". Tệp mẫu có các cột theo Bảng 4.2, trừ trường 9, 10 và 17, kèm một trang hướng dẫn. Tệp mẫu có thêm bốn cột tài khoản ngân hàng: Ngân hàng (tên viết tắt trong danh mục), Số tài khoản, Chủ tài khoản, Chi nhánh (QT-28 c). Cột Nhóm ghi mã nhóm, cách nhau bằng dấu phẩy (QT-35). Cột **Mã đối tác** ghi mã đang dùng bên MISA để giữ nguyên mã đó; để trống thì hệ thống tự cấp mã (QT-02, QT-16). Cạnh nút "Tải lên" có dòng nhắc "Dòng có mã đã có trong danh bạ sẽ bị bỏ qua, không cập nhật. Muốn sửa đối tác đã có thì sửa ở trang chi tiết".
2. Người có quyền Tạo chọn tệp và bấm "Tải lên". Hệ thống lưu tệp gốc làm **tệp đính kèm** và tạo một lượt nhập ở **trạng thái** Đang chờ.
3. Hệ thống đọc từng dòng, chuyển lượt nhập sang Đang xử lý.
4. Với mỗi dòng, hệ thống kiểm tra theo thứ tự dưới đây và ghi đúng một kết quả:
   - Dòng sai dữ liệu như 4.2 bước 5a đến 5d: thiếu trường bắt buộc, chưa chọn **tư cách**, sai **mã số thuế**, mã quá dài. Hệ thống ghi Lỗi; lý do dùng nguyên câu của 4.2 bước 5a đến 5d cho cùng lỗi, ví dụ "Chưa nhập Tên đối tác. Hãy nhập đủ các trường bắt buộc". Ngân hàng hoặc số tài khoản sai: lý do là "Ngân hàng không có trong danh mục" hoặc "Số tài khoản phải gồm 6 đến 20 chữ số" (QT-28 c). Mã nhóm chưa có: lý do theo QT-35 e.
   - Có mã đối tác và mã đó đã tồn tại, kể cả là **mã cũ** hay mã của đối tác đã xóa. Dòng ghi Bỏ qua, lý do "Mã đối tác đã tồn tại". Đối tác đã có không bị ghi đè (QT-16, QT-28). Mã chưa tồn tại thì giữ nguyên, kể cả mã MISA không theo dạng DT.
   - Dòng trùng tên, mã số thuế hoặc số giấy tờ với một dòng còn Chờ chọn ở lượt nhập trước: ghi Bỏ qua. Lý do: "Đối tác đang chờ chọn ở lượt nhập trước" (như FIN-04 QT-33g).
   - Có **gợi ý trùng** (QT-21): ghi Chờ chọn, chưa tạo đối tác, lưu kèm các đối tác gợi ý.
   - Còn lại: tạo đối tác với **nguồn tạo** Nhập Excel, ghi Đã nhập. Nếu ô mã để trống, hệ thống cấp mã lúc tạo theo QT-02. Dòng có cột tài khoản ngân hàng thì thêm tài khoản đó làm mặc định (QT-28 c).
5. Hệ thống chuyển lượt nhập sang Hoàn tất và hiện kết quả:
   - tổng số dòng, số thành công (số dòng Đã nhập), số lỗi, số bỏ qua, số chờ chọn;
   - bảng các dòng Lỗi, Bỏ qua và Chờ chọn, mỗi dòng kèm lý do, có bộ lọc theo kết quả;
   - danh sách "Dòng được tự cấp mã". Mỗi dòng viết như "Dòng 1: Công ty CP In Hoa Sen, mã mới DT00126".
6. Người dùng mở thẻ "Dòng chờ chọn" và xử lý từng dòng bằng một trong ba nút (QT-22). Mỗi đối tác gợi ý có ô chọn và cột "Khớp theo"; dòng đầu được chọn sẵn (QT-21 d).
   - "Dùng đối tác này": hệ thống không tạo đối tác, dùng đối tác đang chọn. Dòng chuyển Bỏ qua, số bỏ qua của lượt nhập tăng 1. Tên trong tệp lưu thành **tên gọi khác** của đối tác đó (QT-22 b). Hệ thống không hỏi bổ sung thông tin còn thiếu và không thêm tài khoản ngân hàng (QT-28 c).
   - "Không phải, tạo mới": hệ thống tạo đối tác, cấp mã theo QT-02 nếu ô mã trống. Dòng chuyển Đã nhập; số thành công của lượt nhập tăng 1. Người chọn là kế toán thì cặp này thành **cặp đã ghi nhớ**. Người chọn không phải kế toán thì hệ thống tạo thêm một **đề xuất gộp** Chờ xác nhận cho từng cặp được gợi ý để kế toán quyết (QT-23).
   - "Bỏ qua dòng này": người có quyền Tạo nhập lý do, bắt buộc. Dòng chuyển Bỏ qua kèm lý do đó, số bỏ qua tăng 1, hệ thống ghi nhật ký. Hệ thống không tạo đối tác, không lưu tên gọi khác. Dòng nguồn Đồng bộ thì màn hình hiện thêm "Các lượt đồng bộ sau sẽ bỏ qua mã này cho tới khi bản ghi bên Lark đổi tên hoặc mã số thuế" (FIN-04 QT-33g e).
   - Dù chọn nút nào, số chờ chọn của lượt nhập giảm 1 và dòng rời thẻ "Dòng chờ chọn".
7. Người dùng bấm "Tải tệp lỗi" để nhận lại các dòng Lỗi kèm cột lý do, sửa rồi nhập lại.

**Luồng ngoại lệ**

1. 2a. Tệp không đúng mẫu (thiếu cột bắt buộc, sai định dạng tệp): hiện "Tệp không đúng mẫu. Hãy tải tệp mẫu và nhập lại", không tạo lượt nhập.
2. 2b. Tệp quá 5.000 dòng hoặc quá 5 MB: hiện "Tệp quá 5.000 dòng hoặc quá 5 MB. Hãy chia thành nhiều tệp nhỏ hơn", không tạo lượt nhập.
3. 3a. Lỗi hệ thống giữa chừng: lượt nhập chuyển sang Thất bại. Các dòng đã ghi kết quả giữ nguyên; dòng Chờ chọn vẫn ở thẻ "Dòng chờ chọn". Lượt Thất bại hiện số đếm của các dòng đã chạy, kèm "Dừng ở dòng 3 của 8"; nút "Tải tệp lỗi" vẫn có. Người tải tệp mở lại màn hình thì thấy "Lượt nhập DanhBa-bo-sung-2028.xlsx thất bại ở dòng 3. Hãy tải lại tệp". Khi người dùng nhập lại cùng tệp, dòng có mã đã nhập sẽ bị Bỏ qua (QT-16). Dòng còn Chờ chọn ở lượt trước bị Bỏ qua theo bước 4. Dòng để trống ô mã đã được tạo ở lượt trước thì trùng với đối tác vừa tạo, nên ghi Chờ chọn.

**Thẻ Dòng chờ chọn và lượt nhập nguồn Đồng bộ**

1. Thẻ "Lượt nhập" liệt kê các lượt nhập đã chạy, mới nhất ở trên. Mỗi lượt hiện nguồn (Excel hoặc Đồng bộ), thời điểm, người tải và trạng thái. Nguồn Excel hiện tên tệp; nguồn Đồng bộ hiện tên hệ thống ngoài, người tải ghi người chạy của lượt đồng bộ (FIN-04 QT-10): tên người bấm, hoặc "Hệ thống" với lượt theo lịch. Mỗi lượt có tổng số dòng, số thành công, số lỗi, số bỏ qua, số chờ chọn. Người dùng lọc được theo nguồn.
2. Thẻ "Dòng chờ chọn" gom mọi dòng Chờ chọn của mọi lượt nhập, cả nguồn Excel lẫn nguồn Đồng bộ. Mỗi dòng ghi: nguồn, lượt nhập (tên tệp hoặc hệ thống ngoài và thời điểm chạy), số dòng, tên đối tác, các đối tác gợi ý. Dòng hiện thêm dữ liệu của chính nó: mã số thuế, số giấy tờ, địa chỉ, điện thoại, số tài khoản (che theo QT-34). Mỗi dòng có ba nút "Dùng đối tác này", "Không phải, tạo mới", "Bỏ qua dòng này". Dòng nguồn Đồng bộ không có gợi ý trùng chỉ có hai nút "Tạo mới" và "Bỏ qua dòng này". Người dùng lọc được theo nguồn và theo lượt nhập. Mở từ chi tiết lượt đồng bộ ở FIN-04 thì bộ lọc "Lượt nhập" chọn sẵn lượt nhập của lượt đó.
3. Khi một lượt đồng bộ đối tác chạy, hệ thống tự tạo một lượt nhập nguồn Đồng bộ gắn với lượt đồng bộ đó (FIN-04, use case 4.4). Người dùng không tải tệp. Lượt nhập này không có tệp đính kèm, không có tên tệp, không có nút "Tải tệp lỗi".
4. Mỗi đối tác nhận về là một dòng của lượt nhập. Hệ thống kiểm tra từng dòng như bước 4 của luồng chính. Dòng thiếu dữ liệu bắt buộc thì ghi Lỗi kèm lý do. Tư cách và loại đối tác không lấy từ hệ thống ngoài, nên thiếu hai trường này không làm dòng thành Lỗi (FIN-04 QT-33a e). Trường nhận từ Lark ghép theo FIN-04 Bảng 4.4a. Dòng hợp lệ chưa có liên kết thì ghi Chờ chọn và chưa tạo đối tác, kể cả khi không có gợi ý trùng. Lý do: chỉ kế toán tạo đối tác mới (QT-16, FIN-04 QT-33d). Đối tác đã có **liên kết với hệ thống ngoài** từ lượt trước thì không qua gợi ý trùng lần nữa. Dòng ghi Đã nhập và hệ thống cập nhật đối tác theo cách sau (FIN-04 QT-33c): <br>- Chỉ điền các trường đang trống của Bảng 4.2: địa chỉ, điện thoại, email, người liên hệ. <br>- Không ghi đè trường đã có giá trị. Không bao giờ đổi tên, **mã số thuế**, tư cách, **tài khoản ngân hàng** (QT-28). <br>- Giá trị nhận về khác với Finny hiện trên dòng của lượt nhập để kế toán xem. <br>- Lịch sử thay đổi ghi người thao tác là "Hệ thống (lượt đồng bộ LARK lúc 15/03/2027 08:00)". <br>- Lần cập nhật tính là sửa đối tác, nên hệ thống rà đề xuất gộp theo QT-23 b.
5. Người dùng xử lý dòng Chờ chọn nguồn Đồng bộ ở thẻ "Dòng chờ chọn", giống bước 6 của luồng chính. Khác dòng Excel ở bốn điểm: <br>- Chọn xong thì hệ thống lưu liên kết với hệ thống ngoài cho đối tác được chọn hoặc vừa tạo (FIN-04, QT-20 d). <br>- "Dùng đối tác này" mà lưu được liên kết thì dòng chuyển Đã nhập, số thành công tăng 1, lý do "Đã liên kết với KH-01". Chỉ luồng ngoại lệ 5a mới ghi Bỏ qua. <br>- "Tạo mới" hoặc "Không phải, tạo mới" mở hộp "Bổ sung trước khi tạo" có ô Loại đối tác (Tổ chức, Cá nhân) và hai ô đánh dấu Là khách hàng, Là nhà cung cấp. Chưa chọn tư cách thì hiện "Chưa chọn tư cách. Hãy chọn khách hàng, nhà cung cấp hoặc cả hai", không tạo (QT-03). <br>- Đối tác tạo mới có nguồn tạo Đồng bộ.
6. Dòng Chờ chọn không tính là lỗi của lượt đồng bộ. Dòng Lỗi của lượt nhập nguồn Đồng bộ tính vào số lỗi của lượt đồng bộ. Muốn nhập lại dòng lỗi thì sửa dữ liệu ở hệ thống ngoài rồi chạy lại lượt đồng bộ (FIN-04, use case 4.5).
7. Kế toán biết có dòng chờ chọn qua nút "Nhập từ Excel" ở màn hình danh bạ. Với người có quyền Tạo, nút hiện số dòng đang Chờ chọn, ví dụ "Nhập từ Excel (2 dòng chờ chọn)". Hệ thống không gửi tin Lark riêng cho dòng Chờ chọn (FIN-04 QT-15 e).

**Luồng ngoại lệ của dòng nguồn Đồng bộ**

1. 5a. Đối tác được chọn ở "Dùng đối tác này" đã có liên kết trên cùng kết nối với một mã khác. Vẫn chọn được, nhưng không tạo liên kết thứ hai: một đối tác chỉ ứng với một mã ngoài (FIN-04 QT-16). Dòng chuyển Bỏ qua với lý do "KH-01 đã liên kết với mã LK-001 trên kết nối này". Hệ thống ghi nhớ mã LK-005 để các lượt sau ghi Bỏ qua cùng lý do (như FIN-04 QT-33g). Màn hình hiện "Đã bỏ qua. Hãy báo người quản lý Lark xóa bản ghi trùng LK-005".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Ô Tạo ở hàng FIN-03 được bật cho vai trò Người lập phiếu (tình huống kiểm thử, cách dựng ở 4.2). Trưởng bộ phận kinh doanh tải tệp có một dòng Chờ chọn, gợi ý DT00125 và DT00126. | Chọn "Không phải, tạo mới". | Đối tác mới được tạo với nguồn tạo Nhập Excel, dòng chuyển Đã nhập. "Đề xuất gộp" có thêm hai đề xuất Chờ xác nhận: đối tác mới với DT00125, đối tác mới với DT00126. Không cặp nào thành cặp đã ghi nhớ. |

**Biểu đồ hoạt động: Nhập danh bạ từ Excel**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng tải tệp lên]
    B --> C{Đúng mẫu, không quá 5.000 dòng và 5 MB?}
    C -- Không --> D[Báo tệp không đúng mẫu hoặc quá giới hạn] --> Z([Kết thúc])
    C -- Có --> E[Tạo lượt nhập, đọc từng dòng]
    E --> F{Dòng hợp lệ?}
    F -- Không --> G[Ghi dòng Lỗi kèm lý do]
    F -- Có --> H0{Ô mã để trống?}
    H0 -- Có --> H2
    H0 -- Không --> H{Trùng mã?}
    H -- Có --> I[Ghi dòng Bỏ qua]
    H -- Không --> H2{Có gợi ý trùng?}
    H2 -- Có --> I2[Ghi dòng Chờ chọn]
    H2 -- Không --> J[Tạo đối tác, cấp mã nếu ô mã trống, ghi dòng Đã nhập]
    G --> K{Còn dòng?}
    I --> K
    I2 --> K
    J --> K
    K -- Có --> F
    K -- Không --> L[Lượt nhập Hoàn tất, hiện kết quả] --> Z
```

