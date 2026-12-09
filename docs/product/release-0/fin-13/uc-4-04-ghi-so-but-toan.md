# FIN-13 UC 4.4 Ghi sổ bút toán

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Ghi sổ bút toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Ghi sổ bút toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần ghi sổ để bút toán có số liên tục và số dư cập nhật ngay. Tổng giám đốc cần bút toán lập tay bất thường có tệp, lý do hoặc xác nhận của mình. Mỗi việc nhạy cảm trên sổ được báo ngay cho Tổng giám đốc. |
| Tác nhân | Người có quyền **Ghi sổ** |
| Mô tả ngắn | Người dùng ghi **bút toán** nháp vào sổ. Hệ thống kiểm tra đủ điều kiện, cấp **số bút toán** và **số chứng từ**. Hệ thống cập nhật **số dư** ngay, lưu **mã kiểm tra bút toán** và khóa nội dung bút toán. |
| Điều kiện trước | Thỏa cả ba điều:<br>- Người dùng đã đăng nhập.<br>- **Pháp nhân** của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen).<br>- Bút toán Nháp đã lưu. |
| Điều kiện kích hoạt | Bút toán ở trạng thái Nháp. Người dùng có quyền Ghi sổ ở **pháp nhân** của bút toán. Người dùng bấm "Ghi sổ" trên trang chi tiết hoặc "Lưu và ghi sổ" trên biểu mẫu. |
| Quy tắc áp dụng | QT-01 đến QT-19, QT-31, QT-32, QT-33, QT-43, QT-60, QT-65, QT-66, QT-68 đến QT-71 |
| Kết quả | Bút toán ở trạng thái Đã ghi sổ, có số bút toán, số chứng từ và mã kiểm tra bút toán. Số dư **tài khoản** và **số dư theo đối tượng** đã cập nhật. |
| Kết quả khi không thành công | Bút toán vẫn là Nháp, không số nào bị cấp, số dư không đổi. Hệ thống báo lỗi theo luồng ngoại lệ. |

**Wireframe: Trang chi tiết bút toán nháp khi bấm Ghi sổ**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Chi tiết bút toán</h4>
      <small>Chưa có số bút toán</small>
      <span class="wf-chip warn">Nháp</span>
      <span class="wf-actions"><button class="wf-b">Sửa</button><button class="wf-b danger">Xóa</button><button class="wf-b primary">Ghi sổ</button> <b class="wf-n">1</b></span>
    </div>
    <div class="wf-msg err">Loại chứng từ Phiếu kế toán bắt buộc đính kèm tệp gốc. Hãy đính kèm tệp rồi ghi sổ <b class="wf-n">7a</b></div>
    <h5 class="wf-sec">Thông tin chung</h5>
    <div class="wf-kv">
      <div><span>Pháp nhân</span><b>Mindra</b></div>
      <div><span>Ngày hạch toán <b class="wf-n">3</b></span><b>12/01/2027</b></div>
      <div><span>Ngày chứng từ</span><b>12/01/2027</b></div>
      <div><span>Loại chứng từ</span><b>Phiếu kế toán</b></div>
      <div><span>Số chứng từ <b class="wf-n">5</b></span><b>PKT-2027-00002</b></div>
      <div><span>Diễn giải</span><b>Thuê văn phòng tháng 1</b></div>
    </div>
    <h5 class="wf-sec">Các dòng Nợ Có</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Dòng</th><th>Tài khoản</th><th>Đối tác</th><th>Phòng ban</th><th>Hạng mục chi phí</th><th>Số tiền Nợ</th><th>Số tiền Có</th></tr>
      </thead>
      <tbody>
        <tr><td>1</td><td>6427</td><td></td><td>Phát triển</td><td>Thuê văn phòng</td><td class="num">30.000.000</td><td></td></tr>
        <tr><td>2</td><td>133</td><td></td><td></td><td></td><td class="num">3.000.000</td><td></td></tr>
        <tr><td>3</td><td>331</td><td>DT00150 <b class="wf-n">6</b></td><td></td><td></td><td></td><td class="num">33.000.000</td></tr>
        <tr><td colspan="5"><b>Tổng Nợ, tổng Có</b> <b class="wf-n">4</b></td><td class="num"><b>33.000.000</b></td><td class="num"><b>33.000.000</b></td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Tệp đính kèm <b class="wf-n">7</b></h5>
    <p>Chưa có tệp đính kèm</p>
    <div class="wf-more">… và các phần Bút toán liên quan, Lịch sử bỏ ghi sổ, Lịch sử thay đổi</div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 11 của ví dụ, Kế toán trưởng bấm Ghi sổ khi chưa đính kèm tệp. Đính kèm hợp đồng thuê rồi ghi sổ thì hiện "Đã ghi sổ bút toán BT-2027-00002".</p>
```

**Luồng chính**

1. Người dùng bấm "Ghi sổ".
2. Hệ thống kiểm tra pháp nhân đã khai **kế toán trưởng** (QT-65) và người dùng có quyền Ghi sổ ở pháp nhân. Nếu lựa chọn "Soát xét bút toán lập tay" đang bật, hoặc bút toán được lập khi lựa chọn đang bật, hệ thống kiểm tra thêm người ghi sổ khác người lập (QT-17). Thiếu một điều ở bước này thì hệ thống dừng ngay và báo lỗi.
3. Hệ thống kiểm tra **ngày hạch toán** thuộc một kỳ đang mở (QT-01, QT-02). Với **bút toán lập tay**, ngày hạch toán sớm hơn hôm nay quá số ngày được lùi thì người dùng phải nhập lý do **ghi lùi ngày** (QT-69).
4. Hệ thống kiểm tra tổng **Nợ** bằng tổng **Có**, mỗi dòng một bên (QT-03, QT-04).
5. Hệ thống kiểm tra thỏa cả ba điều:<br>- đủ **loại chứng từ**, số chứng từ, **ngày chứng từ**;<br>- số chứng từ không trùng (QT-09);<br>- **số tự gõ** không vượt dãy số của hệ thống (QT-10 i).
6. Hệ thống kiểm tra từng dòng đủ **đối tượng**, **nguồn tiền**, các **chiều theo dõi** bắt buộc khác và thông tin **nguyên tệ** theo tài khoản (QT-12 đến QT-15). Với bút toán lập tay có **ngoại tệ**, hệ thống so **tỷ giá** với tỷ giá cùng ngày của ngân hàng (QT-70).
7. Hệ thống kiểm tra **tệp đính kèm**. Tệp bắt buộc khi chỉ cần một trong hai điều:<br>- loại chứng từ yêu cầu (QT-11);<br>- bút toán lập tay có dòng vào **tài khoản nhạy cảm** (QT-68).
8. Hệ thống cấp số bút toán kế tiếp của pháp nhân trong năm, nếu bút toán chưa có số (QT-08). Với số chứng từ, hệ thống làm như sau:<br>- Ô vẫn bằng số dự kiến: hệ thống cấp số chính thức kế tiếp của dãy số theo **quy tắc đánh số chứng từ**.<br>- Ô chứa số tự gõ: hệ thống giữ nguyên, dãy số không tăng (QT-10 h).<br>Hệ thống chuyển bút toán sang Đã ghi sổ. Hệ thống ghi người ghi sổ, thời điểm ghi sổ và mã kiểm tra bút toán của lần ghi sổ này (QT-31).
9. Hệ thống cập nhật số dư tài khoản và số dư theo đối tượng của kỳ đó và mọi kỳ sau (QT-32, QT-33).
10. Hệ thống cập nhật thống kê **gợi ý định khoản**, ghi nhật ký, hiện "Đã ghi sổ bút toán BT-2027-00002". Bút toán lập tay vào tài khoản nhạy cảm có tổng tiền từ mức báo trở lên thì hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc (QT-68 c, QT-71).

Các bước 3 đến 7 kiểm tra mọi điều kiện cùng lúc. Có lỗi thì hệ thống hiện mọi lỗi cùng lúc, mỗi lỗi một dòng, và không ghi sổ.

Các bước 8 đến 10 là một thao tác trọn vẹn. Lỗi ở bất kỳ bước nào thì bút toán vẫn là Nháp, không số nào bị cấp, số dư không đổi.

**Luồng ngoại lệ**

1. 2a. Người dùng không có quyền Ghi sổ ở pháp nhân, hoặc giữ **vai trò** Tổng giám đốc hay Quản trị (FIN-01 QT-31.2, QT-31.5): nút "Ghi sổ" không hiện.
2. 2b. Lựa chọn "Soát xét bút toán lập tay" đang bật và người ghi sổ là người lập: hiện "Bút toán lập tay phải do người khác người lập ghi sổ. Hãy nhờ người khác có quyền Ghi sổ", không ghi sổ (QT-17). Công ty chỉ còn một người đang hoạt động có quyền Ghi sổ thì không chặn (QT-17 c).
3. 2c. Pháp nhân chưa khai kế toán trưởng: hiện "Pháp nhân chưa khai kế toán trưởng. Hãy nhờ quản trị viên khai kế toán trưởng ở phần Pháp nhân", không ghi sổ (QT-65).
4. 2d. Lựa chọn "Soát xét bút toán lập tay" đã tắt, nhưng bút toán được lập khi lựa chọn đang Bật, và người ghi sổ là người lập: hiện "Bút toán này được lập khi Soát xét bút toán lập tay đang Bật nên phải do người khác ghi sổ. Hãy nhờ người khác có quyền Ghi sổ", không ghi sổ (QT-17 b). Công ty chỉ còn một người đang hoạt động có quyền Ghi sổ thì không chặn (QT-17 c).
5. 3a. Kỳ đã khóa: hiện "Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở"; không ghi sổ (QT-02).
6. 3b. Ghi lùi ngày quá mức mà chưa có lý do: hiện "Ngày hạch toán sớm hơn hôm nay 20 ngày. Hãy nhập lý do ghi lùi ngày"; không ghi sổ (QT-69). Hệ thống mở hộp thoại có ô lý do, nút "Không" và nút "Ghi sổ". Nhập lý do rồi bấm "Ghi sổ" thì hệ thống lưu lý do và ghi sổ tiếp.
7. 4a. Tổng Nợ khác tổng Có: hiện câu như 4.2 ngoại lệ 9d; không ghi sổ (QT-03).
8. 5a. Thiếu loại chứng từ, số chứng từ hoặc ngày chứng từ: hiện "Bút toán chưa có đủ loại chứng từ, số chứng từ và ngày chứng từ. Hãy nhập đủ rồi ghi sổ", không ghi sổ (QT-09).
9. 5b. Số chứng từ tự gõ đã được dùng: hiện "Số chứng từ PKT-2027-00002 đã được dùng trong chu kỳ đánh số năm 2027. Hãy dùng số khác"; không ghi sổ (QT-09).
10. 5c. Số dự kiến điền sẵn lúc lập nháp đã được cấp cho bút toán khác ghi sổ trước: hệ thống cấp số kế tiếp còn trống của dãy. Hệ thống hiện "Đã ghi sổ bút toán BT-2027-00016. Số chứng từ là PKT-2027-00016, khác số dự kiến PKT-2027-00015 vì số đó đã được cấp cho bút toán khác".
11. 5d. Số tự gõ cùng dạng với dãy số của hệ thống, và lớn hơn số đã cấp gần nhất của dãy: hiện câu như 4.2 ngoại lệ 9f; không ghi sổ (QT-10 i).
12. 6a. Dòng thiếu đối tượng: hiện "Dòng 3: tài khoản 331 bắt buộc có đối tượng. Hãy chọn đối tượng"; không ghi sổ (QT-12).
13. 6b. Dòng tài khoản 111, 112 thiếu nguồn tiền: hiện theo cùng mẫu, ví dụ "Dòng 2: tài khoản 112 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền"; không ghi sổ (QT-13).
14. 6c. Dòng thiếu phòng ban, dự án, **hạng mục chi phí** hoặc thông tin nguyên tệ mà tài khoản bắt buộc: hiện theo cùng mẫu. Ví dụ: "Dòng 1: tài khoản 6427 bắt buộc có hạng mục chi phí. Hãy chọn hạng mục chi phí"; không ghi sổ (QT-14a, QT-15).
15. 6d. Tỷ giá lệch quá mức phải ghi lý do mà chưa có lý do: hiện "Tỷ giá lệch 1,2% so với tỷ giá Vietcombank ngày 12/01/2027. Hãy nhập lý do lệch tỷ giá"; không ghi sổ (QT-70.1). Hệ thống mở hộp thoại có ô lý do, nút "Không" và nút "Ghi sổ", như ngoại lệ 3b.
16. 6e. Tỷ giá lệch quá mức chặn: hiện "Tỷ giá lệch 3,5%, vượt mức chặn. Hãy gửi Tổng giám đốc xác nhận trước khi ghi sổ" và nút "Gửi Tổng giám đốc xác nhận"; bút toán ở lại Nháp. Nút này cũng hiện sẵn trên trang chi tiết bút toán nháp cho người lập và người có quyền Ghi sổ, không cần bấm Ghi sổ trước (QT-70.2 b). Người dùng bấm nút thì bút toán bị khóa cho tới khi có kết quả. Tổng giám đốc xác nhận thì người có quyền Ghi sổ bấm "Ghi sổ" lại được (QT-70.2 e). Tổng giám đốc từ chối thì người dùng sửa tỷ giá. <br>Yêu cầu xác nhận tỷ giá (FIN-21 Bảng 4.9 dòng 6) hiện: số chứng từ dự kiến, diễn giải, đối tác, loại tiền, số nguyên tệ, tỷ giá gõ, ngân hàng và tỷ giá trung bình cùng ngày, mức lệch, mức chặn, tệp chứng từ và đường dẫn mở bút toán nháp. Bản ghi đích của bút toán nháp là số chứng từ dự kiến, ví dụ PKT-2027-00009.
17. 6f. Bút toán đã được Tổng giám đốc xác nhận tỷ giá rồi được sửa trước khi ghi sổ: yêu cầu xác nhận chuyển sang Hết hiệu lực. Tỷ giá vẫn lệch quá mức chặn thì hệ thống xử lý như 6e (QT-70.2).
18. 6g. Bút toán ngoại tệ chưa có tỷ giá của ngân hàng trong số ngày cho phép (4.2 ngoại lệ 5b): hiện "Chưa có tỷ giá USD của Vietcombank ngày 04/01/2027 để so. Hãy nhờ kế toán trưởng bổ sung tỷ giá ở Danh mục rồi ghi sổ"; bút toán ở lại Nháp (QT-66, FIN-02 4.13 N5b).
19. 6h. Ghi sổ bút toán loại Đảo hoặc Điều chỉnh chênh lệch đang ở Nháp, mà bút toán gốc không còn ở trạng thái Đã ghi sổ: hiện "Bút toán gốc BT-2027-00005 không còn ở trạng thái Đã ghi sổ. Hãy xóa bút toán điều chỉnh này", không ghi sổ (QT-21 g).
20. 7a. Loại chứng từ bắt buộc đính kèm mà bút toán chưa có tệp: hiện "Loại chứng từ Phiếu kế toán bắt buộc đính kèm tệp gốc. Hãy đính kèm tệp rồi ghi sổ"; không ghi sổ (QT-11).
21. 7b. Bút toán lập tay có dòng vào tài khoản nhạy cảm mà chưa có tệp: hiện "Bút toán có dòng vào tài khoản nhạy cảm 112. Hãy đính kèm chứng từ gốc rồi ghi sổ"; không ghi sổ (QT-68 a).
22. 8a. Bút toán đã có số (ghi sổ lại sau khi bỏ ghi): hệ thống giữ số bút toán và số chứng từ cũ, không cấp số mới. Mã kiểm tra bút toán được tính lại theo nội dung mới (QT-08, QT-28, QT-31).
23. 8b. Hai người cùng bấm ghi sổ một bút toán: lần đến sau nhận "Bút toán đã được ghi sổ. Hãy tải lại trang để xem", số dư chỉ cộng một lần (QT-06, QT-32).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kỳ 01/2027 của Mindra đã khóa và có mã kiểm tra sổ. | Người có quyền Mở lại trên FIN-02 FIN_Danh muc ke toan mở lại kỳ 01/2027. | Mã kiểm tra sổ trên kỳ bị xóa.<br>Giá trị cũ còn ở lịch sử khóa kỳ (QT-31 c). QC kiểm thử dòng này cùng FIN-02. |
| 2 | Mindra chỉ có Kế toán trưởng giữ quyền Ghi sổ. | Kế toán trưởng bật "Soát xét bút toán lập tay" ở FIN-02. | Hệ thống không cho bật (QT-17 c).<br>Giả định Mindra có từ 2 người có quyền Ghi sổ thì bật được. QC kiểm thử dòng này cùng FIN-02. |
| 3 | Giả định lựa chọn "Soát xét bút toán lập tay" vừa được bật hoặc tắt ở Mindra. | Kế toán trưởng mở nhật ký truy cập. | Có một dòng ghi người đổi, thời điểm, giá trị trước và sau.<br>Giám đốc Mindra nhận thông báo kiểm soát (QT-17 e). |
| 4 | Giả định lựa chọn vừa được bật ở Mindra. | Người lập bấm "Ghi sổ" bút toán lập tay của mình ngay sau đó. | Hệ thống chặn như ngoại lệ 2b, vì lựa chọn có hiệu lực ngay khi lưu.<br>Lựa chọn của Hoàn Long không đổi. |
| 5 | Giả định một loại chứng từ đánh lại theo tháng. Tháng 01/2027 đã cấp tới số thứ tự 15. | Kế toán trưởng ghi sổ chứng từ đầu tiên có ngày chứng từ trong tháng 02/2027. | Số thứ tự quay về số bắt đầu, vì tháng 02/2027 có dãy số riêng (QT-10 c). |
| 6 | Bút toán dùng số chứng từ PKT-2027-00007 đã bỏ ghi sổ rồi bị hủy. | Kế toán trưởng ghi sổ một bút toán mới loại Phiếu kế toán. | Số PKT-2027-00007 không được cấp lại cho bút toán mới (QT-10 f). |
| 7 | Một bút toán lập tay ghi sổ ngày 15/01/2027 với số tự gõ UNC-0125. | Hệ thống lập báo cáo ngoại lệ tháng 01/2027. | Mục Sổ có bút toán này kèm số chứng từ tự gõ (QT-10 j). |
| 8 | Vietcombank là ngân hàng mặc định USD của Mindra. Tỷ giá trung bình ngày 12/01/2027 là 25.400. | Kế toán trưởng gõ tỷ giá 26.300, để trống ngân hàng lấy tỷ giá, rồi bấm "Ghi sổ". | Hệ thống vẫn so với 25.400 của Vietcombank và xử lý như ngoại lệ 6e.<br>Nhập tay 25.700 thì xử lý như ngoại lệ 6d (QT-66 e). |
| 9 | Bút toán lập tay của Hoàn Long Nợ 331: 25.000.000, Có 112: 25.000.000, có ủy nhiệm chi. | Kế toán trưởng ghi sổ. | Tổng giám đốc Hoàn Long nhận thông báo kiểm soát.<br>Giám đốc Mindra không nhận (QT-71 a). |
| 10 | Giám đốc Mindra mở phần cài đặt thông báo. | Tìm thông báo kiểm soát. | Không có cách tắt thông báo kiểm soát. QC kiểm thử dòng này cùng FIN-04 FIN_Ket noi he thong. |
| 11 | Giả định "Soát xét bút toán lập tay" bật ở Mindra. Người lập lập nháp 2.000.000. | Người thứ hai có quyền Ghi sổ sửa số tiền thành 20.000.000, rồi bấm "Ghi sổ". | Hiện câu ở ngoại lệ 2b, không ghi sổ, vì người sửa sau cùng cũng tính là người lập (QT-17 b). |
| 12 | Bút toán bán 1.000 USD có dòng Có 1122 loại tỷ giá Ghi sổ, lệch 4% so với tỷ giá Vietcombank cùng ngày. | Kế toán trưởng bấm "Ghi sổ". | Ghi sổ được, không phải ghi lý do, không phải chờ Tổng giám đốc (QT-70 a). |
| 13 | Giả định Mindra có hai người có quyền Ghi sổ, lựa chọn Soát xét bật. Người thứ nhất lập nháp, sau đó tài khoản người thứ hai bị khóa. | Người thứ nhất bấm "Ghi sổ". | Ghi sổ được; Giám đốc Mindra nhận thông báo kiểm soát ở lần đầu (QT-17 c). |
| 14 | Giả định như dòng 13, nhưng người thứ hai chỉ nghỉ phép, tài khoản chưa bị khóa. | Người thứ nhất bấm "Ghi sổ". | Hiện câu ở ngoại lệ 2b, không ghi sổ; người nghỉ phép vẫn tính là đang hoạt động (QT-17 c). |

**Biểu đồ hoạt động: Ghi sổ bút toán**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Ghi sổ]
    B --> B1{Pháp nhân đã khai kế toán trưởng?}
    B1 -- Không --> X[Báo lỗi, bút toán vẫn là Nháp] --> Z([Kết thúc])
    B1 -- Có --> C{Có quyền ghi sổ?}
    C -- Không --> X
    C -- Có --> D{Kỳ đang mở?}
    D -- Không --> X
    D -- Có --> E[Kiểm tra cùng lúc lý do ghi lùi ngày, cân đối Nợ Có, loại số ngày chứng từ, đối tượng và nguồn tiền, lý do lệch tỷ giá, tệp bắt buộc]
    E --> F{Có điều kiện chưa đạt?}
    F -- Có --> X1[Hiện mọi lỗi cùng lúc, mỗi lỗi một dòng, bút toán vẫn là Nháp] --> Z
    F -- Không --> G1{Tỷ giá lệch quá mức chặn mà chưa được xác nhận?}
    G1 -- Có --> G2[Gửi Tổng giám đốc xác nhận, bút toán vẫn là Nháp] --> Z
    G1 -- Không --> J[Cấp số bút toán, cấp số chứng từ nếu ô vẫn là số dự kiến]
    J --> K[Chuyển sang Đã ghi sổ, lưu mã kiểm tra bút toán, cập nhật số dư]
    K --> L[Cập nhật thống kê gợi ý, ghi nhật ký, gửi thông báo kiểm soát nếu có] --> Z
```

