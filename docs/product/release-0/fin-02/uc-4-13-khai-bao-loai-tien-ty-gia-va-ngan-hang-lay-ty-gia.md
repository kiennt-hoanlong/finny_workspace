# FIN-02 UC 4.13 Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.13 Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo loại tiền, nhập tỷ giá theo ngày, theo ngân hàng, kèm tệp chứng cứ. Mục đích: chứng từ ngoại tệ quy đổi đúng tỷ giá theo Thông tư 99, và dòng tỷ giá nhập tay luôn có bằng chứng. Danh sách ngân hàng lấy tỷ giá giúp chứng từ tự lấy tỷ giá của ngân hàng doanh nghiệp thường xuyên giao dịch. |
| Tác nhân | Người có **quyền** Tạo: thêm **loại tiền**, **ngân hàng lấy tỷ giá**, **tỷ giá**. Người có quyền Sửa: sửa, đổi **ngân hàng mặc định**. Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng khai báo các **loại tiền** công ty giao dịch và danh sách **ngân hàng lấy tỷ giá** của từng công ty. Người dùng nhập **tỷ giá** theo ngày, theo ngân hàng. Tỷ giá dùng để quy đổi **ngoại tệ** ra **đồng tiền hạch toán**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). **Danh mục** ngân hàng đã **nạp sẵn** (FIN-03 QT-31). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Loại tiền và tỷ giá". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. Danh sách ngân hàng lấy tỷ giá cần quyền tại đúng công ty đó. |
| Quy tắc áp dụng | QT-02, QT-03, QT-37, QT-52 đến QT-54, QT-62, QT-77 đến QT-79, QT-85 |
| Kết quả | Loại tiền ở trạng thái Đang dùng. Công ty có danh sách ngân hàng lấy tỷ giá với một **ngân hàng mặc định**. Tỷ giá của ngày được lưu và dùng được trên **chứng từ** ngoại tệ. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình Loại tiền và tỷ giá, thẻ Tỷ giá và hộp thoại Thêm tỷ giá**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Loại tiền và tỷ giá</h4>
      <small>Danh mục › Loại tiền và tỷ giá</small>
      <span class="wf-actions"><button class="wf-b">Nhập từ tệp</button> <button class="wf-b primary">Thêm tỷ giá</button> <b class="wf-n">2</b></span>
    </div>
    <div class="wf-tabs"><span>Loại tiền</span><span>Ngân hàng lấy tỷ giá</span><span class="on">Tỷ giá</span></div>
    <div class="wf-row">
      <span class="wf-in sel">Loại tiền: USD</span> <b class="wf-n">1</b>
      <span class="wf-in sel">Ngân hàng: Tất cả</span>
      <span class="wf-in date">01/01/2027</span>
      <span class="wf-in date">31/01/2027</span>
      <span class="wf-in sel">Nguồn: Tất cả</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Loại tiền</th><th>Ngày áp dụng</th><th>Ngân hàng công bố</th><th>Loại tỷ giá</th><th>Tỷ giá</th><th>Nguồn</th><th>Trạng thái</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td>USD</td><td>25/01/2027</td><td>Vietcombank</td><td>Trung bình</td><td class="num">25.480</td><td>Nhập tay</td><td><span class="wf-chip on">Đang dùng</span></td><td><button class="wf-b off">Sửa</button> <button class="wf-b danger off">Xóa</button> <small>Đã dùng để tính</small> <button class="wf-b">Thay dòng sai</button></td></tr>
        <tr><td>USD</td><td>26/01/2027</td><td>Vietcombank</td><td>Trung bình</td><td class="num">25.495</td><td>Nhập tay</td><td><span class="wf-chip on">Đang dùng</span></td><td><button class="wf-b">Sửa</button> <button class="wf-b danger">Xóa</button></td></tr>
        <tr><td>USD</td><td>24/01/2027</td><td>BIDV</td><td>Trung bình</td><td class="num">25.470</td><td>Tự lấy từ ngân hàng</td><td><span class="wf-chip on">Đang dùng</span></td><td></td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Thêm tỷ giá</h5>
  <div class="wf-msg err">Đã có tỷ giá trung bình của USD tại Vietcombank ngày 25/01/2027. Hãy sửa dòng đã có, hoặc bấm Thay dòng sai nếu dòng đó đã được dùng <b class="wf-n">4a</b></div>
  <div class="wf-form">
    <div class="wf-f"><label>Loại tiền <i>*</i></label><span class="wf-in sel">USD</span></div>
    <div class="wf-f"><label>Ngày áp dụng <i>*</i></label><span class="wf-in date">25/01/2027</span></div>
    <div class="wf-f"><label>Ngân hàng công bố</label><span class="wf-in sel">Vietcombank</span></div>
    <div class="wf-f"><label>Loại tỷ giá <i>*</i></label><span class="wf-in sel">Trung bình</span></div>
    <div class="wf-f"><label>Tỷ giá mua chuyển khoản <i>*</i></label><span class="wf-in">25.300</span> <b class="wf-n">3</b></div>
    <div class="wf-f"><label>Tỷ giá bán chuyển khoản <i>*</i></label><span class="wf-in">25.660</span></div>
    <div class="wf-f"><label>Tỷ giá <i>*</i></label><span class="wf-in ro">25.480</span></div>
    <div class="wf-f"><label>Nguồn <i>*</i></label><span class="wf-in ro">Nhập tay</span></div>
    <div class="wf-f full"><label>Tệp chứng cứ <i>*</i></label><div class="wf-up">bang-ty-gia-vcb-25-01-2027.png</div></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
</div>
<p class="wf-cap">Trạng thái: số bước theo luồng nhập tỷ giá; bước 4a, nhập lần nữa tỷ giá trung bình USD của Vietcombank ngày 25/01/2027 đã có trong danh sách. Cột cuối của bảng: dòng chưa dùng có Sửa, Xóa; dòng đã dùng có Sửa, Xóa mờ và nút Thay dòng sai; dòng Tự lấy từ ngân hàng chưa dùng không có nút nào, đã dùng thì chỉ có nút Thay dòng sai. Nút Nhập từ tệp chỉ hiện với người có quyền Tạo.</p>
```

**Luồng chính (loại tiền)**

1. Hệ thống hiện danh sách loại tiền gồm: mã, tên, số chữ số thập phân, đánh dấu đồng tiền hạch toán, trạng thái. VND được **nạp sẵn** là đồng tiền hạch toán.
2. Người dùng bấm "Thêm loại tiền", nhập các trường theo Bảng 4.13a, bấm "Lưu". Hệ thống kiểm tra, lưu ở trạng thái Đang dùng và ghi nhật ký.

**Luồng khai báo ngân hàng lấy tỷ giá**

1. Người dùng mở thẻ "Ngân hàng lấy tỷ giá", chọn công ty. Hệ thống hiện danh sách gồm: ngân hàng, loại ngoại tệ áp dụng (hoặc "Mọi loại"), đánh dấu ngân hàng mặc định. Các cột tiếp theo là **thứ tự ưu tiên**, **tự lấy tỷ giá**, kết nối, trạng thái. Ngân hàng của các **nguồn tiền** ngoại tệ đã khai báo ở 4.16 có sẵn trong danh sách (QT-77).
2. Người có quyền Tạo bấm "Thêm ngân hàng", nhập các trường theo Bảng 4.13c, bấm "Lưu".
3. Hệ thống kiểm tra theo các bước N3a, N3b, lưu ở trạng thái Đang dùng và ghi nhật ký.
4. Để đổi ngân hàng mặc định của một loại tiền, người có quyền Sửa đánh dấu mặc định ở ngân hàng khác và nhập lý do đổi. Lý do bắt buộc ở mọi lần đổi. Hệ thống bỏ đánh dấu ở ngân hàng mặc định cũ, lưu lý do, ghi nhật ký. Ngân hàng mới dùng cho chứng từ có **ngày chứng từ** từ ngày đổi trở đi. Chứng từ có ngày chứng từ trước ngày đổi vẫn dùng ngân hàng cũ (QT-77).
5. Khi lập chứng từ ngoại tệ, hệ thống chọn ngân hàng cho tỷ giá theo QT-78. Hệ thống lưu ngân hàng đã dùng trên chứng từ. Chứng từ ngoại tệ được lập ở FIN-13 FIN_But toan va so cai và các **phân hệ** lập chứng từ.
6. Người có quyền Xóa bấm "Ngừng dùng" trên một ngân hàng lấy tỷ giá. Hệ thống kiểm tra theo các bước N6a, N6b, chuyển sang Ngừng dùng và ghi nhật ký. Ngân hàng Ngừng dùng không còn được chọn tự động cho chứng từ mới. Tỷ giá đã lưu và chứng từ cũ giữ nguyên (QT-02).

**Luồng nhập tỷ giá**

1. Người dùng mở thẻ "Tỷ giá", lọc theo loại tiền, ngân hàng, khoảng ngày, nguồn.
2. Người dùng bấm "Thêm tỷ giá", chọn ngoại tệ, ngày áp dụng, ngân hàng công bố, loại tỷ giá. Ô ngân hàng điền sẵn ngân hàng mặc định của loại tiền đó, nếu đã khai báo. Ngân hàng mặc định lấy từ danh sách ngân hàng lấy tỷ giá của công ty đang chọn (QT-77). Người dùng chọn được bất kỳ ngân hàng nào trong **danh mục** ngân hàng (QT-54).
3. Với loại Trung bình, người dùng nhập **tỷ giá mua chuyển khoản** và bán chuyển khoản. Hệ thống tự tính: tỷ giá = (tỷ giá mua chuyển khoản + tỷ giá bán chuyển khoản) ÷ 2 (QT-53). Ví dụ: (25.300 + 25.660) ÷ 2 = 25.480. Với loại Mua hoặc Bán, người dùng nhập thẳng tỷ giá. Người dùng đính kèm tệp chứng cứ, ví dụ ảnh bảng tỷ giá ngân hàng công bố ngày đó.
4. Người dùng bấm "Lưu". Hệ thống kiểm tra theo các bước 4a đến 4d, lưu với nguồn Nhập tay và ghi nhật ký. Dòng Nhập tay và Nhập từ tệp được đưa vào báo cáo ngoại lệ của tháng (QT-79, QT-85).
5. Với ngân hàng bật Tự lấy tỷ giá, mỗi ngày hệ thống tự thêm dòng tỷ giá của ngân hàng đó, nguồn là Tự lấy từ ngân hàng. Hệ thống lấy tỷ giá qua kết nối ở FIN-04 FIN_Ket noi he thong. Người dùng không sửa, không xóa được dòng này. Dòng nhập hàng loạt từ tệp có nguồn Nhập từ tệp và cũng phải kèm tệp chứng cứ (QT-79).

**Luồng nhập tỷ giá từ tệp**

1. Người có quyền Tạo bấm "Nhập từ tệp", tải mẫu tệp có các cột theo Bảng 4.13b.
2. Người dùng chọn tệp đã điền, đính kèm một tệp chứng cứ cho cả lượt nhập, bấm "Nhập".
3. Hệ thống xét từng dòng. Dòng đúng thì thêm với nguồn Nhập từ tệp. Dòng trùng ngày, ngân hàng, loại tiền và loại tỷ giá với dòng đã có thì bỏ qua (QT-53). Dòng lỗi thì ghi lý do.
4. Hệ thống hiện bảng kết quả từng dòng và câu "Đã thêm 20 dòng, bỏ qua 2 dòng trùng, 1 dòng lỗi". Hệ thống ghi nhật ký. Các dòng đã thêm vào báo cáo ngoại lệ (QT-85).

**Luồng thay dòng tỷ giá sai**

1. Người có quyền Sửa bấm "Thay dòng sai" trên một dòng Nhập tay, Nhập từ tệp hoặc Tự lấy từ ngân hàng đã dùng để tính (QT-79 e).
2. Người dùng nhập tỷ giá đúng, lý do và tệp chứng cứ, bấm "Lưu".
3. Hệ thống thêm dòng mới cùng loại tiền, ngân hàng, ngày, loại tỷ giá. Dòng cũ chuyển sang trạng thái Đã thay, không còn được chọn cho chứng từ mới (QT-03, QT-53). Chứng từ đã ghi sổ giữ tỷ giá đã ghi.
4. Hệ thống hiện danh sách chứng từ đã dùng dòng cũ, để kế toán tự lập bút toán điều chỉnh ở FIN-13. Hệ thống ghi nhật ký, gửi thông báo kiểm soát cho Tổng giám đốc và đưa việc thay vào báo cáo ngoại lệ (QT-84, QT-85).

Quy tắc hiển thị: ở bước 2, ô ngoại tệ không hiện đồng tiền hạch toán và loại tiền Ngừng dùng.

**Luồng ngoại lệ**

Loại tiền:

- Loại tiền, bước 2a. Mã đã tồn tại: hệ thống hiện "Mã loại tiền đã tồn tại. Hãy nhập mã khác", không lưu (QT-52).
- Loại tiền, bước 2b. Đánh dấu một loại tiền khác là đồng tiền hạch toán: hệ thống hiện "Đồng tiền hạch toán đã là VND. Hãy bỏ đánh dấu đồng tiền hạch toán", không lưu (QT-52).
- Loại tiền, bước 2c. **Ngừng dùng** VND: hệ thống hiện "Không ngừng dùng được đồng tiền hạch toán", không đổi gì (QT-52).
- Loại tiền, bước 2d. Xóa loại tiền đã được dùng: hệ thống hiện "Loại tiền đã được dùng nên không xóa được. Hãy ngừng dùng loại tiền này", không xóa (QT-02).

Tỷ giá:

- 4a. Trùng loại tiền, ngân hàng, ngày và loại tỷ giá: hệ thống hiện "Đã có tỷ giá trung bình của USD tại Vietcombank ngày 25/01/2027. Hãy sửa dòng đã có, hoặc bấm Thay dòng sai nếu dòng đó đã được dùng", không lưu (QT-53).
- 4b. Tỷ giá nhỏ hơn hoặc bằng 0: hệ thống hiện "Tỷ giá phải lớn hơn 0. Hãy nhập lại", không lưu.
- 4c. Sửa hoặc xóa tỷ giá đã dùng trên chứng từ: hệ thống hiện "Tỷ giá đã được dùng để tính nên không sửa được. Hãy bấm Thay dòng sai trên dòng này", không lưu (QT-03). Dòng chưa dùng thì sửa, xóa được và có ghi nhật ký, không cần Tổng giám đốc xác nhận. Riêng dòng Tự lấy từ ngân hàng thì không sửa, không xóa; đã dùng thì có nút Thay dòng sai (QT-79).
- 4d. Chưa đính kèm tệp chứng cứ: hệ thống hiện "Chưa có tệp chứng cứ của tỷ giá. Hãy đính kèm ảnh bảng tỷ giá ngân hàng công bố", không lưu (QT-79).
- 5a. Hệ thống tự lấy tỷ giá không thành công trong ngày: hệ thống không tạo dòng tỷ giá. Lỗi kết nối được ghi nhận. Kế toán trưởng và quản trị viên được thông báo theo FIN-04 QT-15. Người dùng nhập tay tỷ giá của ngày đó nếu cần, kèm tệp chứng cứ, hoặc nhờ quản trị viên chạy lại lượt ở FIN-04 (FIN-04 QT-34 g).
- 5b. Ngân hàng công bố lại tỷ giá của một ngày đã có dòng Tự lấy từ ngân hàng: hệ thống xử lý theo hai trường hợp. Dòng chưa được dùng để tính thì hệ thống ghi đè bằng tỷ giá mới và ghi nhật ký. Dòng đã dùng thì giữ nguyên (QT-79). Tỷ giá công bố lại chỉ được lấy khi có lượt sau trong cùng ngày, do quản trị viên chạy đồng bộ hoặc chạy lại ở FIN-04; lịch chỉ chạy một lần mỗi ngày. Ngày đó đã có dòng Nhập tay hoặc Nhập từ tệp cùng loại tiền, ngân hàng, loại tỷ giá thì lượt tự lấy giữ dòng đã có, không ghi đè (FIN-04 QT-34 h). Với dòng nhập từ tệp trùng cả loại tiền, ngân hàng, ngày và loại tỷ giá với dòng đã có, hệ thống giữ dòng đã có. Hệ thống báo dòng trùng trong kết quả nhập (QT-53).
- Nhập từ tệp, bước 2a. Tệp quá giới hạn: hệ thống không nhập dòng nào, hiện "Tệp vượt quá 5.000 dòng hoặc 5 MB. Hãy chia nhỏ tệp" (mục 2.3).
- Nhập từ tệp, bước 2b. Chưa đính kèm tệp chứng cứ: hệ thống không nhập, hiện "Chưa đính kèm tệp chứng cứ. Hãy đính kèm trước khi nhập" (QT-79).
- Thay dòng sai, bước 2a. Thiếu lý do hoặc tệp chứng cứ: hệ thống không lưu, hiện "Chưa nhập lý do thay dòng tỷ giá. Hãy nhập lý do và đính kèm tệp chứng cứ".

Chọn ngân hàng khi lập chứng từ (bước 5 của luồng khai báo ngân hàng lấy tỷ giá):

- N5a. Ngân hàng có công bố loại tiền này nhưng thiếu tỷ giá ở ngày cần dùng: chứng từ lấy dòng tỷ giá gần nhất trước đó của cùng ngân hàng. Ví dụ ngày cần dùng là ngày nghỉ (QT-78).
- N5b. Dòng tỷ giá gần nhất đó cũ quá số ngày tối đa của tỷ giá thay thế: hệ thống không dùng dòng đó. Số ngày tối đa nạp sẵn là 5 ngày (Bảng 4.7d). Hệ thống hiện "Tỷ giá USD của Vietcombank gần nhất là ngày 02/02/2027, đã cũ quá 5 ngày. Hãy bổ sung tỷ giá ngày 10/02/2027". Đánh giá lại cuối kỳ cũng không dùng dòng này (QT-78). Câu báo hiện ở bước kế toán điền tỷ giá trên chứng từ (FIN-13 4.2, bước 5b).
- N5c. Ngân hàng mặc định không bao giờ công bố tỷ giá của loại tiền này: hệ thống lấy tỷ giá của ngân hàng khác. Ngân hàng đó là ngân hàng kế tiếp theo thứ tự ưu tiên (QT-78).
- N5d. Không ngân hàng nào trong danh sách công bố loại tiền này: kế toán tự quy đổi qua một đồng tiền trung gian. Kế toán gõ tỷ giá đã quy đổi trên chứng từ. Hệ thống không tự quy đổi. Cách quy đổi phải áp dụng như nhau giữa các kỳ và được thuyết minh (QT-78).
- N5e. Công ty chưa có ngân hàng mặc định nào: phân hệ lập chứng từ báo "Hoàn Long chưa khai báo ngân hàng mặc định để lấy tỷ giá. Hãy khai báo ở danh sách ngân hàng lấy tỷ giá". Phân hệ đó dẫn về màn hình này (QT-37).

Ngân hàng lấy tỷ giá:

- N3a. Trùng cả công ty, ngân hàng và loại tiền với một dòng đã có: hệ thống hiện "Vietcombank đã có trong danh sách cho loại tiền này. Hãy sửa dòng đã có", không lưu (QT-77).
- N3b. Bật Tự lấy tỷ giá mà chưa chọn kết nối: hệ thống hiện "Chưa chọn kết nối để tự lấy tỷ giá. Hãy chọn kết nối hoặc tắt Tự lấy tỷ giá", không lưu (QT-79).
- N4a. Đổi ngân hàng mặc định mà chưa nhập lý do: hệ thống hiện "Chưa nhập lý do đổi ngân hàng mặc định. Hãy nhập lý do", không lưu (QT-77).
- N4b. Bỏ đánh dấu ngân hàng mặc định duy nhất khi công ty đã có giao dịch ngoại tệ: hệ thống không lưu. Hệ thống hiện "Pháp nhân sẽ không còn ngân hàng mặc định để lấy tỷ giá. Hãy chọn ngân hàng mặc định khác trước" (QT-37).
- N6a. Ngừng dùng ngân hàng mặc định duy nhất khi công ty đã có giao dịch ngoại tệ: hệ thống hiện câu báo như N4b, không ngừng dùng (QT-37).
- N6b. Ngân hàng còn nguồn tiền ngoại tệ Đang dùng: hệ thống không ngừng dùng. Hệ thống hiện "Vietcombank còn nguồn tiền ngoại tệ đang dùng nên không ngừng dùng được. Hãy ngừng dùng nguồn tiền đó trước" (QT-77).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Đã có tỷ giá trung bình USD của Vietcombank ngày 25/01/2027. | Thêm tỷ giá trung bình USD cùng ngày của BIDV. | Lưu được, vì khác ngân hàng (QT-53). |
| 2 | Hoàn Long đã có Vietcombank trong danh sách ngân hàng lấy tỷ giá. | Thêm BIDV thứ tự ưu tiên 2, rồi thêm ngân hàng thứ ba, thứ tư. | Đều lưu được, không giới hạn số ngân hàng (QT-77). |
| 3 | Hoàn Long đã có danh sách ngân hàng lấy tỷ giá. | Chuyển sang Mindra. | Thấy danh sách riêng của Mindra. Thay đổi ở Hoàn Long không ảnh hưởng Mindra. |
| 4 | Danh mục ngân hàng nạp sẵn. | Mở ô chọn ngân hàng. | Chọn được mọi ngân hàng Đang dùng trong danh mục. Release 0 không có màn hình thêm, sửa ngân hàng (QT-54). |
| 5 | Vietcombank là ngân hàng mặc định cho mọi loại ngoại tệ. BIDV là ngân hàng mặc định riêng cho USD. | Lập một hóa đơn bằng USD, rồi một hóa đơn bằng EUR. | Hóa đơn USD lấy tỷ giá BIDV. Hóa đơn EUR lấy tỷ giá Vietcombank (QT-77). Kiểm cùng FIN-13 FIN_But toan va so cai. |

**Bảng 4.13a Dữ liệu nhập của loại tiền**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã loại tiền | 3 chữ cái, duy nhất (QT-52) | Chữ in hoa, đúng 3 ký tự | Có | USD |
| 2 | Tên loại tiền | | Chữ, tối đa 100 ký tự | Có | Đô la Mỹ |
| 3 | Số chữ số thập phân | Số chữ số sau dấu phẩy khi hiển thị và làm tròn. | Số nguyên từ 0 đến 4 | Có | 2 |
| 4 | Đồng tiền hạch toán | Chỉ VND được đánh dấu | Ô đánh dấu, Có hoặc Không | Có | Không |

**Bảng 4.13b Dữ liệu nhập của tỷ giá**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Loại tiền | Ngoại tệ Đang dùng | Ô chọn | Có | USD |
| 2 | Ngày áp dụng | | Ngày, dạng ngày/tháng/năm | Có | 25/01/2027 |
| 3 | Ngân hàng công bố | Chọn từ danh mục ngân hàng (FIN-03 QT-31). Bất kỳ ngân hàng nào trong danh mục cũng chọn được. | Ô chọn ngân hàng | Không | Vietcombank |
| 4 | Loại tỷ giá | Mua, Bán, Trung bình | Ô chọn | Có | Trung bình |
| 5 | Tỷ giá mua chuyển khoản | Nhập khi loại tỷ giá là Trung bình. | Số, tối đa 6 chữ số thập phân, dạng 25.950,5 | Tùy trường 4 | 25.300 |
| 6 | **Tỷ giá bán chuyển khoản** | Nhập khi loại tỷ giá là Trung bình. | Số, tối đa 6 chữ số thập phân | Tùy trường 4 | 25.660 |
| 7 | Tỷ giá | Số đồng Việt Nam đổi một đơn vị ngoại tệ. Hệ thống tự tính với loại Trung bình. | Số lớn hơn 0, tối đa 6 chữ số thập phân | Có | 25.480 |
| 8 | Nguồn | Hệ thống ghi một trong ba giá trị: Nhập tay, Tự lấy từ ngân hàng, Nhập từ tệp (QT-79). Người dùng chỉ xem. | Chữ, chỉ xem | Có | Nhập tay |
| 9 | Tệp chứng cứ | Ảnh hoặc tệp bảng tỷ giá ngân hàng công bố. Bắt buộc khi nguồn là Nhập tay hoặc Nhập từ tệp (QT-79). | **Tệp đính kèm**, tối đa 20 MB | Tùy trường 8 | bang-ty-gia-vcb-25-01-2027.png |
| 10 | Trạng thái | Đang dùng hoặc Đã thay. Hệ thống ghi Đã thay khi dòng bị thay theo luồng thay dòng tỷ giá sai. | Chữ, chỉ xem | Có | Đang dùng |

**Bảng 4.13c Dữ liệu nhập của ngân hàng lấy tỷ giá**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Ngân hàng | Chọn từ danh mục ngân hàng (FIN-03 QT-31) | Ô chọn ngân hàng | Có | Vietcombank |
| 3 | Loại ngoại tệ áp dụng | Một ngoại tệ Đang dùng. Để trống là áp dụng cho mọi loại ngoại tệ. Không có hai dòng trùng cả công ty, ngân hàng và loại ngoại tệ (QT-77). | Ô chọn | Không | (để trống: mọi loại) |
| 4 | Ngân hàng mặc định | Dùng cho chứng từ không đi qua **tài khoản** ngân hàng. Mỗi công ty, mỗi loại tiền chỉ có một dòng mặc định Đang dùng (QT-77). | Ô đánh dấu, Có hoặc Không | Có | Có |
| 5 | Thứ tự ưu tiên | Số nguyên, số nhỏ xét trước. Dùng để chọn ngân hàng thay khi ngân hàng mặc định không công bố tỷ giá của loại tiền (QT-78). | Số nguyên | Có | 1 |
| 6 | Tự lấy tỷ giá | Bật thì hệ thống tự lấy tỷ giá hằng ngày của ngân hàng này (QT-79). | Ô đánh dấu, Có hoặc Không | Có | Không |
| 7 | Kết nối | Kết nối dùng để lấy tỷ giá. Chỉ liệt kê kết nối loại Ngân hàng đã khai loại dữ liệu Tỷ giá, dùng chung hoặc riêng của công ty đang chọn, không Ngừng dùng (FIN-04 QT-34 f). Bắt buộc khi bật Tự lấy tỷ giá. | Ô chọn kết nối | Tùy trường 6 | |
| 8 | Lý do đổi ngân hàng mặc định | Bắt buộc khi đổi ngân hàng mặc định của một loại tiền sang ngân hàng khác. | Chữ, nhiều dòng | Tùy trường 4 | Chuyển tài khoản thanh toán chính sang BIDV từ 01/07/2027 |

