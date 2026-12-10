# FIN-13 UC 4.7 Xem Sổ Nhật ký chung và sổ cái

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Xem Sổ Nhật ký chung và sổ cái

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem Sổ Nhật ký chung và sổ cái |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần xem Sổ Nhật ký chung, sổ cái và sổ chi tiết. Mục đích là biết mỗi con số do đâu mà có và bút toán nào ghi lùi ngày. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | Người dùng xem ba loại sổ: <br>- **Sổ Nhật ký chung** của **pháp nhân**. <br>- **Sổ cái** của một **tài khoản**. <br>- **Sổ chi tiết** theo **đối tượng**, phòng ban, dự án, **hạng mục chi phí**, **nguồn tiền**. |
| Điều kiện trước | Người dùng đã đăng nhập, có quyền Xem trên FIN-13 FIN_But toan va so cai tại pháp nhân. Pháp nhân ngừng hoạt động vẫn xem được (FIN-01 FIN_Quan tri va phan quyen). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-13 ở công ty đang làm việc, chọn menu "Kế toán", mục "Sổ cái". |
| Quy tắc áp dụng | QT-06, QT-16, QT-34, QT-37, QT-38, QT-39, QT-59 |
| Kết quả | Sổ hiện đúng các **bút toán** Đã **ghi sổ** và Đã bị đảo trong khoảng thời gian đã chọn. |
| Kết quả khi không thành công | Không hiện số liệu, hiện câu ở 4.1 ngoại lệ 1a (mục 2.1). |

**Wireframe: Sổ cái của một tài khoản**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Sổ cái</h4><small>Mẫu S03b-DN</small><span class="wf-actions"><button class="wf-b">In</button> <b class="wf-n">7</b></span></div>
    <div class="wf-tabs"><span>Nhật ký chung <b class="wf-n">2</b></span><span class="on">Sổ cái</span></div>
    <div class="wf-row">
      <span class="wf-in ro">Pháp nhân: Mindra</span>
      <span class="wf-in date">01/01/2027</span>
      <span class="wf-in date">31/01/2027</span> <b class="wf-n">1</b>
      <span class="wf-in sel">Tài khoản: 111</span> <b class="wf-n">3</b>
      <span class="wf-in search ph">Tìm theo số chứng từ, diễn giải</span>
    </div>
    <div class="wf-row">
      <span class="wf-in sel">Đối tác: Tất cả</span>
      <span class="wf-in sel">Nhân viên: Tất cả</span>
      <span class="wf-in sel">Phòng ban: Tất cả</span>
      <span class="wf-in sel">Dự án: Tất cả</span>
      <span class="wf-in sel">Hạng mục chi phí: Tất cả</span>
      <span class="wf-in sel">Nguồn tiền: Tất cả</span> <b class="wf-n">4</b>
      <span class="wf-in sel">Hiện mã đối tác: Mã hiện tại</span>
    </div>
    <small>Ô Đối tác có thêm lựa chọn "Theo mã gốc (không quy về đối tác giữ lại)" (ngoại lệ 4d).</small>
    <table class="wf-t">
      <thead>
        <tr><th>Ngày hạch toán</th><th>Số bút toán, số chứng từ</th><th>Diễn giải</th><th>Tài khoản đối ứng</th><th>Nợ</th><th>Có</th><th>Số dư</th></tr>
      </thead>
      <tbody>
        <tr><td colspan="4"><b>Số dư đầu kỳ</b></td><td></td><td></td><td class="num"><b>50.000.000</b></td></tr>
        <tr><td>22/01/2027</td><td>BT-2027-00005<br><small>PKT-2027-00005</small></td><td>Mua văn phòng phẩm</td><td>6423</td><td></td><td class="num">4.000.000</td><td class="num">46.000.000</td></tr>
        <tr><td>25/01/2027</td><td>BT-2027-00006<br><small>PKT-2027-00006</small></td><td>Mua văn phòng phẩm</td><td>6423</td><td class="num">4.000.000</td><td></td><td class="num">50.000.000</td></tr>
        <tr><td colspan="4"><b>Cộng phát sinh</b></td><td class="num"><b>4.000.000</b></td><td class="num"><b>4.000.000</b></td><td></td></tr>
        <tr><td colspan="4"><b>Số dư cuối kỳ</b></td><td></td><td></td><td class="num"><b>50.000.000</b></td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: thẻ Sổ cái, tài khoản 111 của Mindra kỳ 01/2027; bút toán Đã bị đảo BT-2027-00005 và bút toán đảo BT-2027-00006 cùng hiện.</p>
```

**Luồng chính**

1. Người dùng chọn khoảng thời gian (mặc định là kỳ hiện tại). Sổ luôn là của công ty đang làm việc; ô Pháp nhân chỉ hiện tên (mục 2.1).
2. Ở thẻ "Nhật ký chung", hệ thống hiện mọi **dòng bút toán** trong khoảng thời gian, sắp theo QT-38. Sổ có các cột: <br>- **Ngày hạch toán**, **số bút toán**, **số chứng từ**, **ngày chứng từ**, **diễn giải**. <br>- Tài khoản, **tài khoản đối ứng**, số tiền **Nợ**, số tiền Có. <br>- Ngày ghi sổ thực, tức ngày bấm ghi sổ. Cột này cho người đọc thấy bút toán nào **ghi lùi ngày** (QT-38). <br>Cuối sổ hiện tổng Nợ và tổng **Có**. Ô tìm theo số chứng từ, diễn giải lọc các dòng của sổ đang xem.
3. Ở thẻ "Sổ cái", người dùng chọn một tài khoản. Hệ thống hiện dòng "Số dư đầu kỳ", rồi từng dòng phát sinh, rồi dòng "Cộng phát sinh" và dòng "Số dư cuối kỳ". Mỗi dòng phát sinh có ngày hạch toán, số bút toán, số chứng từ, diễn giải. Dòng phát sinh còn có tài khoản đối ứng, Nợ, Có, **số dư** sau dòng.
4. Người dùng lọc sổ cái theo **đối tác**, nhân viên, phòng ban, dự án, hạng mục chi phí hoặc nguồn tiền để có sổ chi tiết. Ô lọc Đối tác tìm theo mã, mã cũ, tên, tên gọi khác, mã số thuế (FIN-03 4.1 bước 3). Sổ chi tiết theo đối tác có ô chọn "Hiện mã đối tác: Mã hiện tại / Mã lúc ghi sổ", mặc định Mã hiện tại (FIN-03 4.10 bước 6). Ô lọc Nhân viên liệt kê cả hồ sơ Đã nghỉ việc, kèm nhãn "Đã nghỉ việc"; giới hạn tìm đích danh chỉ áp khi lập bút toán. Dòng bút toán giữ mã nhân viên. Tên hiện theo hồ sơ ở FIN-01; hồ sơ đã ẩn danh thì hiện tên ẩn danh, lọc theo mã vẫn được. Với tài khoản 334, ô lọc này theo QT-59 d.
5. Người dùng chọn **tài khoản cấp trên**: hệ thống gộp **số phát sinh** và số dư của mọi tài khoản con (QT-34). Riêng tài khoản 4111 thì gộp cả số ghi thẳng vào 4111 và số của các tài khoản con. Với **tài khoản lưỡng tính**, sổ cái hiện số dư sau từng dòng của cả tài khoản. **Dư Nợ**, **dư Có** theo đối tượng xem ở 4.8 (QT-73).
6. Với tài khoản theo dõi **nguyên tệ**, hệ thống hiện thêm cột loại tiền, số tiền nguyên tệ, **tỷ giá**.
7. Người có quyền Xem bấm "In". Hệ thống tạo bản in của sổ đang xem: Sổ Nhật ký chung mẫu S03a-DN, sổ cái mẫu S03b-DN, hoặc sổ chi tiết theo bộ lọc đang chọn. Đầu bản in ghi công ty, khoảng thời gian, bộ lọc, người in, thời điểm in. Kỳ chưa khóa thì bản in có thêm chữ "Kỳ chưa khóa, số liệu còn thay đổi". Cuối bản in có chỗ ký của người lập sổ, kế toán trưởng và người đại diện theo pháp luật. Mỗi lần in, hệ thống ghi một dòng nhật ký truy cập (FIN-01 QT-29 f).

**Luồng ngoại lệ**

1. 2a. Bút toán Nháp và Đã hủy không hiện trên sổ (QT-06). Bút toán Đã bị đảo và **bút toán đảo** của nó cùng hiện, mỗi bút toán ở ngày hạch toán của mình.
2. 3a. Tài khoản không có phát sinh trong khoảng thời gian: vẫn hiện **số dư đầu kỳ**, **số dư cuối kỳ** và dòng "Không có phát sinh trong kỳ".
3. 3b. Khoảng thời gian chứa kỳ đầu tiên: số của bút toán số dư đầu kỳ nằm trong dòng "Số dư đầu kỳ", không hiện thành dòng phát sinh (QT-39).
4. 4a. Lọc theo đối tác hoặc nhân viên: số dư đầu kỳ và cuối kỳ lấy từ **số dư theo đối tượng**. <br>Lọc theo nguồn tiền: sổ hiện số dư đầu kỳ, phát sinh và số dư cuối kỳ của nguồn tiền đó. Số dư đầu kỳ = dòng số dư đầu kỳ có nguồn tiền đó + các dòng phát sinh của nguồn tiền trước khoảng đang xem. <br>Lọc theo phòng ban, dự án, hạng mục chi phí: sổ chỉ hiện phát sinh và cộng phát sinh.
5. 4b. Lọc theo đối tác giữ lại sau khi gộp: sổ gồm cả số phát sinh đã ghi cho đối tác bị gộp (QT-37).
6. 4c. Người dùng gõ mã cũ ở ô lọc Đối tác, ví dụ "KH-03" sau khi KH-03 đã gộp vào DT00015. Ô chọn hiện DT00015 kèm dòng "KH-03 đã gộp vào đối tác này". Gõ mã cũ của lần đổi mã, ví dụ "DT00126", thì hiện DT00200 kèm "DT00126 là mã cũ của đối tác này".
7. 4d. Người dùng cần xem riêng số đã ghi cho đối tác bị gộp, ví dụ để đối chiếu với sổ MISA cũ. Người dùng chọn "Theo mã gốc (không quy về đối tác giữ lại)" ở ô lọc Đối tác rồi chọn KH-03. Sổ chỉ hiện các dòng đã ghi cho KH-03, số dư đầu kỳ và cuối kỳ tính trên các dòng đó.
8. 2b. Công ty có sự cố sửa dữ liệu chưa giải quyết: đầu trang hiện "Sổ của Hoàn Long đang có sự cố sửa dữ liệu ở kỳ 10/2027, số liệu có thể đã bị sửa ngoài Finny". Câu không có số tiền (QT-31 f).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra có quyền Xem trên FIN-13 FIN_But toan va so cai ở Mindra, không có ở Hoàn Long. Công ty đang làm việc là Hoàn Long. | Mở menu, rồi chuyển công ty ở thanh trên cùng. | Ở Hoàn Long menu không có nhóm Kế toán. Danh sách chuyển công ty có Mindra; chuyển sang Mindra thì xem được sổ của Mindra (QT-59 a, mục 2.1). |
| 2 | Hoàn Long có hai tài khoản ngân hàng trên 1121, trong đó có VCB-HL. | Lọc sổ cái 1121 theo nguồn tiền VCB-HL, kỳ 01/2027. | Sổ có số dư đầu kỳ, phát sinh và số dư cuối kỳ của VCB-HL; số dư cuối kỳ bằng sao kê ngày 31/01/2027 (ngoại lệ 4a). |
| 3 | Người giữ vai trò Xem báo cáo ở Hoàn Long. | Mở sổ cái 3341 kỳ 03/2027, lọc theo nhân viên. | Thấy số tiền; cột nhân viên hiện "Nhân viên (đã ẩn)", ô lọc Nhân viên không áp (QT-59 d). |
| 4 | Sổ cái 111 kỳ 01/2027 của Mindra, kỳ chưa khóa. | Bấm "In". | Bản in có mẫu S03b-DN, chữ "Kỳ chưa khóa, số liệu còn thay đổi" và chỗ ký; nhật ký truy cập có một dòng (bước 7). |

