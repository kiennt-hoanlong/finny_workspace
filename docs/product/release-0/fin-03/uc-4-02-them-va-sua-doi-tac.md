# FIN-03 UC 4.2 Thêm và sửa đối tác

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Thêm và sửa đối tác

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm và sửa đối tác |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần thêm đối tác mới và sửa đối tác đã có, để chứng từ chọn được đúng đối tác. Hệ thống hỏi lại khi đối tác giống một đối tác đã có, để một đối tác không thành hai mã. Đánh dấu công ty trong nhóm giúp nhận diện giao dịch nội bộ khi hợp nhất báo cáo. |
| Tác nhân | Người có **quyền** Tạo, nạp sẵn chỉ kế toán (thêm mới); Người có quyền Sửa (sửa) |
| Mô tả ngắn | Người dùng tạo **đối tác** mới với đầy đủ thông tin, hoặc sửa thông tin của đối tác đã có. |
| Điều kiện kích hoạt | Thêm mới: người dùng bấm "Thêm đối tác". Sửa: người dùng bấm "Sửa" ở trang chi tiết đối tác. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người dùng có quyền Tạo (thêm mới) hoặc quyền Sửa (sửa) trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19). Sửa: đối tác không ở **trạng thái** Đã gộp. |
| Quan hệ | Mở rộng: Khai báo **tài khoản ngân hàng** (4.5), Sửa **thiết lập theo pháp nhân** (4.7), Đổi **mã đối tác** (4.10). |
| Quy tắc áp dụng | QT-01 đến QT-06, QT-09, QT-17, QT-18, QT-21 đến QT-23, QT-26, QT-29, QT-32, QT-34, QT-35 |
| Kết quả | Đối tác được lưu với trạng thái Đang dùng, **nguồn tạo** Nhập tay; hoặc thông tin đối tác được cập nhật. |
| Kết quả khi không thành công | Dữ liệu không hợp lệ: không lưu. Biểu mẫu giữ nguyên dữ liệu đã nhập và hiện câu báo theo luồng ngoại lệ. Người dùng chọn "Dùng đối tác này": không tạo đối tác mới. |

**Wireframe: Biểu mẫu thêm đối tác và hộp thoại gợi ý trùng**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Thêm đối tác</h4></div>
    <div class="wf-form">
      <div class="wf-f"><label>Mã đối tác</label><span class="wf-in ph">Để trống để tự cấp, hoặc gõ mã đang dùng bên MISA</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Loại đối tác <i>*</i></label><span class="wf-rad on">Tổ chức</span><span class="wf-rad">Cá nhân</span></div>
      <div class="wf-f full"><label>Tên đối tác <i>*</i></label><span class="wf-in">Cty Minh An</span> <b class="wf-n">3</b></div>
      <div class="wf-f"><label>Tên viết tắt</label><span class="wf-in"></span></div>
      <div class="wf-f"><label>Nước ngoài</label><span class="wf-chk">Đối tác ở nước ngoài</span></div>
      <div class="wf-f"><label>Mã số thuế <i>*</i></label><span class="wf-in">0101234567</span></div>
      <div class="wf-f"><label>Tư cách <i>*</i></label><span class="wf-chk">Là khách hàng</span><span class="wf-chk on">Là nhà cung cấp</span></div>
      <div class="wf-f"><label>Công ty trong nhóm</label><span class="wf-chk">Đối tác là pháp nhân khác trong nhóm</span></div>
      <div class="wf-f full"><label>Địa chỉ</label><span class="wf-in"></span></div>
      <div class="wf-f"><label>Email</label><span class="wf-in"></span></div>
      <div class="wf-f"><label>Điện thoại</label><span class="wf-in"></span></div>
      <div class="wf-f"><label>Người liên hệ</label><span class="wf-in"></span></div>
      <div class="wf-f"><label>Số ngày được nợ mặc định: phải thu</label><span class="wf-in"></span></div>
      <div class="wf-f"><label>Số ngày được nợ mặc định: phải trả</label><span class="wf-in">30</span></div>
      <div class="wf-f"><label>Nhóm đối tác</label><span class="wf-in sel">VT Vật tư xây dựng</span></div>
      <div class="wf-f full"><label>Ghi chú</label><span class="wf-in"></span></div>
    </div>
    <div class="wf-more">Pháp nhân tương ứng chỉ hiện khi đánh dấu Công ty trong nhóm; Số giấy tờ chỉ hiện dưới ô Mã số thuế khi loại đối tác là Cá nhân; dấu * của Mã số thuế chỉ hiện với tổ chức trong nước (Bảng 4.2)</div>
    <div class="wf-foot"><button class="wf-b">Hủy</button> <button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Có phải là DT00125 Công ty TNHH Vật tư Minh An? <b class="wf-n">5e</b></h5>
  <table class="wf-t">
    <thead>
      <tr><th></th><th>Mã</th><th>Tên</th><th>Mã số thuế</th><th>Địa chỉ</th><th>Khớp theo</th></tr>
    </thead>
    <tbody>
      <tr class="sel"><td><span class="wf-rad on"></span></td><td>DT00125</td><td>Công ty TNHH Vật tư Minh An</td><td>0101234567</td><td>12 Láng Hạ, Đống Đa, Hà Nội</td><td>Mã số thuế, Tên</td></tr>
    </tbody>
  </table>
  <div class="wf-foot"><button class="wf-b">Quay lại sửa</button><button class="wf-b">Không phải, tạo mới</button><button class="wf-b primary">Dùng đối tác này</button></div>
</div>
<p class="wf-cap">Trạng thái: sau bước 5, khi danh bạ mới có DT00125 (chưa nhập tệp Excel của mục 5), Kế toán trưởng đang làm việc ở Hoàn Long, thêm "Cty Minh An"; có gợi ý trùng (5e) vì mã số thuế vừa nhập trùng với DT00125.</p>
```

**Luồng chính (thêm mới)**

1. Người dùng bấm "Thêm đối tác".
2. Hệ thống mở biểu mẫu; ô **mã đối tác** để trống với chữ mờ "Để trống để tự cấp, hoặc gõ mã đang dùng bên MISA", **loại đối tác** là Tổ chức. Người dùng được gõ mã riêng, ví dụ mã đang dùng bên **MISA** (QT-02).
3. Người dùng nhập thông tin theo Bảng 4.2, chọn ít nhất một **tư cách**. Chọn loại đối tác là Cá nhân thì biểu mẫu hiện thêm ô **Số giấy tờ**, không bắt buộc; chọn Tổ chức thì ô này ẩn. Đánh dấu "Nước ngoài" thì ô **Mã số thuế** không còn bắt buộc (QT-04).
4. Người dùng bấm "Lưu".
5. Hệ thống kiểm tra dữ liệu theo các bước 5a đến 5e.
6. Hệ thống cấp mã nếu ô mã trống (QT-02), lưu đối tác và ghi nhật ký. Hệ thống hiện "Đã thêm đối tác DT00126" rồi mở trang chi tiết. Lần lưu có sinh đề xuất gộp (QT-22 f) thì câu báo là "Đã thêm đối tác DT00020. Đã tạo đề xuất gộp để kế toán xem lại". Đối tác mới vào báo cáo ngoại lệ của Hoàn Long (QT-29, QT-32). Người bấm "Hủy" thì biểu mẫu đóng, không lưu gì.

**Luồng ngoại lệ**

1. 1a. Người giữ vai trò Quản trị mở thẳng đường dẫn thêm hoặc sửa đối tác: hiện "Người giữ vai trò Quản trị không thêm, sửa, xóa đối tác được. Hãy nhờ kế toán", không lưu. Hệ thống ghi một dòng nhật ký Bị từ chối (FIN-01 mục 6 dòng 11).
2. 5a. Thiếu trường bắt buộc: hệ thống đánh dấu đỏ trường thiếu và hiện câu nêu tên trường thiếu, không lưu. Ví dụ: "Chưa nhập Mã số thuế. Hãy nhập đủ các trường bắt buộc"; "Chưa nhập Pháp nhân tương ứng. Hãy nhập đủ các trường bắt buộc"; "Chưa nhập Tên đối tác. Hãy nhập đủ các trường bắt buộc".
3. 5b. Chưa chọn tư cách nào: hiện "Chưa chọn tư cách. Hãy chọn Là khách hàng, Là nhà cung cấp hoặc cả hai", không lưu (QT-03).
4. 5c. Mã đối tác đang được dùng, hoặc là **mã cũ** của một đối tác, kể cả mã của đối tác đã xóa (QT-12 d): hiện "Mã đối tác đã được dùng. Hãy nhập mã khác", không lưu (QT-01). Mã dài quá 30 ký tự: hiện "Mã đối tác dài quá 30 ký tự. Hãy nhập mã ngắn hơn", không lưu (QT-02).
5. 5d. Mã số thuế sai định dạng theo QT-04: hiện "Mã số thuế không đúng định dạng. Hãy nhập 10 chữ số hoặc dạng 0123456789-001 với tổ chức, 10 hoặc 12 chữ số với cá nhân", không lưu. **Đối tác Nước ngoài** không bị kiểm tra định dạng.
6. 5e. Có **gợi ý trùng** (QT-21): hệ thống hiện hộp thoại "Có phải là …?" với danh sách đối tác gợi ý, xếp theo QT-21. Mỗi đối tác một dòng có ô chọn, mã, tên, mã số thuế, địa chỉ, cột "Khớp theo"; dòng đầu được chọn sẵn. Đối tác Ngừng dùng ghi "(Ngừng dùng)" cạnh tên. Người dùng chọn một trong ba nút (QT-22):
   - "Dùng đối tác này": hệ thống không tạo đối tác mới, lưu tên vừa gõ thành **tên gọi khác** của đối tác đang chọn (trừ khi đã có, QT-22 b). Người có quyền Sửa vừa gõ mã số thuế hoặc địa chỉ mà đối tác đã có còn trống: người đó thấy hộp thoại "Bổ sung thông tin còn thiếu?". Hộp thoại có nút "Bổ sung" và "Bỏ qua". Sau đó hệ thống mở đối tác đã có. Đối tác đang chọn ở trạng thái Ngừng dùng thì làm theo QT-22 g.
   - "Không phải, tạo mới": hệ thống lưu đối tác mới như bước 6. Người chọn là kế toán thì cặp này thành **cặp đã ghi nhớ**. Người chọn không phải kế toán thì hệ thống tạo thêm một **đề xuất gộp** Chờ xác nhận cho từng cặp được gợi ý (QT-22, QT-23). Đối tác gợi ý là Công ty trong nhóm khớp theo mã số thuế thì hệ thống hỏi lại trước khi tạo (QT-22 d).
   - "Quay lại sửa": hộp thoại đóng, biểu mẫu giữ dữ liệu đã nhập, không tạo gì (QT-22 a).

**Luồng sửa**

1. Người dùng có quyền Sửa mở chi tiết đối tác, bấm "Sửa".
2. Hệ thống mở biểu mẫu với dữ liệu hiện tại. Ô mã đối tác luôn bị khóa; muốn đổi mã thì dùng nút "Đổi mã" ở trang chi tiết (4.10).
3. Người dùng sửa, bấm "Lưu". Hệ thống kiểm tra như bước 5a, 5b, 5d của luồng thêm mới và theo QT-26 (S3a, S3b), rồi lưu và ghi nhật ký giá trị trước, sau.
4. Thông tin sau khi sửa có dấu hiệu trùng với một đối tác khác, ví dụ mã số thuế mới là mã số thuế của đối tác khác. Hệ thống vẫn lưu, và tạo một **đề xuất gộp** cho cặp đó để kế toán quyết. Câu báo là "Đã lưu. Đối tác này có dấu hiệu trùng với NCC-07, đã tạo đề xuất gộp để kế toán xem lại". Riêng **cặp đã ghi nhớ** thì không tạo đề xuất (QT-23).

**Luồng ngoại lệ của luồng sửa**

1. S3a. Đối tác đã có **chứng từ** **ghi sổ**, người dùng đổi một trong ba ô: mã số thuế đã có, loại đối tác, ô "Nước ngoài". Hệ thống hiện "Đối tác đã có chứng từ ghi sổ nên không đổi được mã số thuế, loại đối tác và ô Nước ngoài. Nếu thông tin cũ sai, hãy thêm đối tác mới với thông tin đúng rồi gộp đối tác này vào", không lưu. Bổ sung mã số thuế đang trống thì vẫn lưu được. Cách xử lý thông tin cũ sai ở QT-26 a.
2. S3b. Đối tác đã có chứng từ ghi sổ mà người dùng đổi tên: biểu mẫu hiện thêm ô "Lý do đổi tên", bắt buộc. Để trống thì hiện "Chưa nhập lý do đổi tên. Hãy nhập lý do", không lưu. Lưu được thì tên cũ tự thành tên gọi khác của đối tác. Lần đổi tên vào báo cáo ngoại lệ của Hoàn Long (QT-26, QT-32).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

Các dòng ghi "tình huống kiểm thử" cần bật thêm một ô quyền cho một vai trò. QC dựng các dòng này ở môi trường thử, với một quản trị viên không giữ vai trò đó, hoặc một quản trị viên thứ hai (FIN-01 4.11 bước 4f). Lý do: quản trị viên nạp sẵn giữ thêm Người lập phiếu, Quản lý nên bị chặn bật ô ở hàng FIN-03 (FIN-01 QT-40 e). Cách dựng này dùng cho mọi dòng "tình huống kiểm thử" của 4.6, 4.8, 4.9, 4.10.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kế toán trưởng đang làm việc ở Mindra. | Thêm một đối tác mới. | Đối tác mới có trong báo cáo ngoại lệ tháng đó của Hoàn Long. Báo cáo của Mindra không có dòng này. QC kiểm thử dòng này cùng FIN-21 FIN_Nhat ky va kiem toan. |
| 2 | Ô Tạo ở hàng FIN-03 được bật cho vai trò Người lập phiếu (tình huống kiểm thử). Trưởng bộ phận kinh doanh thêm đối tác, đã gõ địa chỉ mà DT00125 còn trống; có gợi ý trùng DT00125. | Chọn "Dùng đối tác này". | Không có hộp thoại "Bổ sung thông tin còn thiếu?", vì người này không có quyền Sửa. Thông tin chung của DT00125 không đổi; tên vừa gõ được lưu thành tên gọi khác của DT00125 (QT-22 b). |
| 3 | Ô Tạo ở hàng FIN-03 được bật cho vai trò Người lập phiếu (tình huống kiểm thử). Trưởng bộ phận kinh doanh thêm đối tác, có gợi ý trùng DT00125. | Chọn "Không phải, tạo mới". | Đối tác mới được tạo. Danh sách "Đề xuất gộp" có một đề xuất Chờ xác nhận cho từng cặp được gợi ý. Không cặp nào thành cặp đã ghi nhớ. |
| 4 | Cùng một dữ liệu: "Cty Minh An", mã số thuế 0101234567. | Nhập lần lượt ở thêm đối tác, tạo nhanh trên bút toán, nhập Excel, đồng bộ. | Cả bốn chỗ cho cùng danh sách gợi ý, cùng thứ tự. Riêng nhập Excel và đồng bộ: dòng dừng ở Chờ chọn, không hiện hộp thoại, không hỏi bổ sung thông tin. |

**Bảng 4.2 Dữ liệu nhập của đối tác**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã đối tác | Để trống thì hệ thống tự cấp lúc lưu; gõ mã riêng thì chỉ kiểm tra không trùng (QT-01, QT-02). Sau lần lưu đầu ô luôn khóa; đổi mã qua **yêu cầu đổi mã** (QT-24). | Không | Chuỗi tối đa 30 ký tự. Mã tự cấp gồm hai chữ DT và 5 chữ số. | DT00125 |
| 2 | Tên đối tác | Tên đầy đủ theo đăng ký kinh doanh hoặc giấy tờ tùy thân. | Có | Chuỗi tối đa 255 ký tự | Công ty TNHH Vật tư Minh An |
| 3 | Tên viết tắt | Tên gọi ngắn để tìm nhanh | Không | Chuỗi tối đa 100 ký tự | Minh An |
| 4 | Loại đối tác | Tổ chức hoặc Cá nhân | Có | Một trong hai giá trị | Tổ chức |
| 5 | Nước ngoài | Đánh dấu nếu đối tác ở nước ngoài; khi đó mã số thuế không bắt buộc (QT-04). | Không | Đánh dấu có hoặc không, mặc định không | Không |
| 6 | Mã số thuế | Bắt buộc với tổ chức trong nước (QT-04). | Tùy trường 4, 5 | Tổ chức trong nước: 10 chữ số, hoặc 13 ký tự dạng 0123456789-001. Cá nhân: 10 hoặc 12 chữ số. Nước ngoài: tối đa 20 ký tự. | 0101234567 |
| 7 | Là **khách hàng** | Đánh dấu nếu bán hàng cho đối tác | Một trong hai | Đánh dấu có hoặc không | Không |
| 8 | Là **nhà cung cấp** | Đánh dấu nếu mua hàng của đối tác | Một trong hai | Đánh dấu có hoặc không | Có |
| 9 | **Công ty trong nhóm** | Đánh dấu nếu đối tác là một công ty khác trong nhóm (**pháp nhân**). | Không | Đánh dấu có hoặc không | Không |
| 10 | Pháp nhân tương ứng | Chỉ hiện và bắt buộc khi trường 9 được đánh dấu (QT-06). | Tùy trường 9 | Chọn một pháp nhân đang hoạt động | |
| 11 | Địa chỉ | Địa chỉ trên **hóa đơn** | Không | Văn bản | 12 Láng Hạ, Đống Đa, Hà Nội |
| 12 | Email | Email nhận chứng từ, **đối chiếu công nợ** | Không | Email hợp lệ, tối đa 255 ký tự | ketoan@minhan.vn |
| 13 | Điện thoại | | Không | Chuỗi tối đa 30 ký tự | 0243 123 4567 |
| 14 | Người liên hệ | | Không | Chuỗi tối đa 200 ký tự | Trưởng phòng mua hàng |
| 15 | **Số ngày được nợ** mặc định | Hai ô: Phải thu (dùng cho dòng 131) và Phải trả (dùng cho dòng 331). Dùng khi công ty chưa có thiết lập riêng (QT-09). | Không | Mỗi ô là số nguyên từ 0 trở lên | Phải thu để trống, phải trả 30 |
| 16 | Số giấy tờ | Số căn cước công dân hoặc số hộ chiếu của đối tác cá nhân. Chỉ hiện khi trường 4 là Cá nhân, đặt ngay dưới ô Mã số thuế; chọn Tổ chức thì ô ẩn và không lưu giá trị. Dùng khi khấu trừ thuế thu nhập cá nhân, khi lập chứng từ chi cho cá nhân, và làm một dấu hiệu gợi ý trùng (QT-21). Ngoài ô đang nhập, số này hiện dạng che (QT-34). | Không | Chuỗi tối đa 20 ký tự. Số căn cước công dân có 12 chữ số. | 001085012345 (ông Nguyễn Văn Bình, DT00127) |
| 17 | Lý do đổi tên | Chỉ hiện ở luồng sửa, khi người dùng đổi tên một đối tác đã có chứng từ ghi sổ (QT-26). | Có, khi ô hiện | Văn bản | Đổi tên theo giấy chứng nhận đăng ký doanh nghiệp mới |
| 18 | Nhóm đối tác | Một hoặc nhiều nhóm trong danh mục nhóm đối tác (QT-35). | Không | Chọn nhiều nhóm | VT Vật tư xây dựng |
| 19 | Ghi chú | Lưu ý về đối tác, như thẻ Ghi chú trên MISA. Hiện ở phần Thông tin chung, không dùng để gợi ý trùng. | Không | Văn bản tối đa 1.000 ký tự | Chỉ nhận chuyển khoản |
| 20 | Là người dùng | Từ Release 1. Chỉ hiện khi trường 4 là Cá nhân. Chọn tài khoản người dùng Finny là chính đối tác này, ví dụ chủ sở hữu cá nhân nhận lợi nhuận. Khi có, người dùng đó được tính là người nhận tiền trên phiếu chi cho đối tác, để không tự duyệt khoản của mình (FIN-06 QT-08 a). | Không | Chọn một người dùng | Tổng giám đốc Hoàn Long |

**Biểu đồ hoạt động: Thêm đối tác**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Thêm đối tác]
    B --> C[Hệ thống mở biểu mẫu, ô mã để trống]
    C --> D[Người dùng nhập thông tin, bấm Lưu]
    D --> E{Đủ trường bắt buộc, đúng định dạng?}
    E -- Không --> F[Báo lỗi tại trường] --> D
    E -- Có --> G{Mã đã gõ bị trùng?}
    G -- Có --> F
    G -- Không --> H{Có gợi ý trùng?}
    H -- Có --> I{Vẫn tạo mới?}
    I -- Quay lại sửa --> D
    I -- Không --> J[Dùng đối tác đã có, lưu tên gọi khác, hỏi bổ sung nếu có quyền Sửa] --> K([Kết thúc])
    I -- Có --> L[Cấp mã nếu trống, lưu đối tác, ghi nhật ký]
    L --> N{Người chọn là kế toán?}
    N -- Có --> N1[Ghi cặp đã ghi nhớ] --> M
    N -- Không --> N2[Tạo đề xuất gộp Chờ xác nhận] --> M
    H -- Không --> L2[Cấp mã nếu trống, lưu đối tác, ghi nhật ký] --> M
    M[Mở trang chi tiết đối tác] --> K
```

