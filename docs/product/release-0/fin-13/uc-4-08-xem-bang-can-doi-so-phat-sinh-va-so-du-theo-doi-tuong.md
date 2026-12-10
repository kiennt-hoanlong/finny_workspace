# FIN-13 UC 4.8 Xem bảng cân đối số phát sinh và số dư theo đối tượng

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.8 Xem bảng cân đối số phát sinh và số dư theo đối tượng

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem bảng cân đối số phát sinh và số dư theo đối tượng |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần xem bảng cân đối số phát sinh và số dư theo đối tượng. Mục đích là nắm tình hình tài khoản và công nợ tức thời. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | Người dùng xem **số dư đầu kỳ**, **số phát sinh** và **số dư cuối kỳ** của mọi **tài khoản**. Người dùng cũng xem **số dư** của một tài khoản chia theo từng **đối tác**, nhân viên. Số liệu luôn mới nhất vì số dư cập nhật ngay khi **ghi sổ**. |
| Điều kiện trước | Người dùng đã đăng nhập và có quyền Xem trên FIN-13 FIN_But toan va so cai tại công ty (**pháp nhân**). Công ty ngừng hoạt động vẫn xem được (FIN-01 FIN_Quan tri va phan quyen). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-13 ở công ty đang làm việc, chọn menu "Kế toán", mục "Số dư". |
| Quy tắc áp dụng | QT-32 đến QT-37, QT-59, QT-73 |
| Kết quả | **Bảng cân đối số phát sinh** của kỳ; bảng **số dư theo đối tượng** của tài khoản đã chọn. |
| Kết quả khi không thành công | Không hiện số liệu, hiện câu ở 4.1 ngoại lệ 1a (mục 2.1). |

**Wireframe: Bảng cân đối số phát sinh**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Số dư</h4><small>Mindra, kỳ 01/2027</small><span class="wf-actions"><button class="wf-b">In</button> <b class="wf-n">7</b></span></div>
    <div class="wf-tabs"><span class="on">Bảng cân đối số phát sinh</span><span>Số dư theo đối tượng <b class="wf-n">5</b></span></div>
    <div class="wf-row">
      <span class="wf-in ro">Pháp nhân: Mindra</span>
      <span class="wf-in sel">Từ kỳ: 01/2027</span>
      <span class="wf-in sel">Đến kỳ: 01/2027</span> <b class="wf-n">1</b>
      <span class="wf-in sel ph">Loại tiền</span> <b class="wf-n">6</b>
      <span class="wf-chk">Hiện tài khoản không có số</span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản <b class="wf-n">2</b></th><th>Dư Nợ đầu kỳ</th><th>Dư Có đầu kỳ</th><th>Phát sinh Nợ</th><th>Phát sinh Có</th><th>Dư Nợ cuối kỳ</th><th>Dư Có cuối kỳ</th></tr>
      </thead>
      <tbody>
        <tr><td>▸ 111</td><td class="num">50.000.000</td><td></td><td class="num">4.000.000</td><td class="num">4.000.000</td><td class="num">50.000.000</td><td></td></tr>
        <tr><td>▸ 112</td><td class="num">800.000.000</td><td></td><td></td><td class="num">25.000.000</td><td class="num">775.000.000</td><td></td></tr>
        <tr><td>331 · Xem theo đối tượng</td><td></td><td class="num">120.000.000</td><td class="num">25.000.000</td><td class="num">35.200.000</td><td></td><td class="num">130.200.000</td></tr>
        <tr><td>▾ 642</td><td></td><td></td><td class="num">36.000.000</td><td class="num">4.000.000</td><td class="num">32.000.000</td><td></td></tr>
        <tr><td colspan="7">… và 7 tài khoản khác</td></tr>
        <tr><td><b>Tổng cộng</b> <b class="wf-n">4</b></td><td class="num"><b>1.380.000.000</b></td><td class="num"><b>1.380.000.000</b></td><td class="num"><b>68.200.000</b></td><td class="num"><b>68.200.000</b></td><td class="num"><b>1.390.200.000</b></td><td class="num"><b>1.390.200.000</b></td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: bảng cân đối số phát sinh kỳ 01/2027 của Mindra sau bước 20 của ví dụ; ba cặp tổng bằng nhau. Dấu ▸ là tài khoản cấp trên đang gập, ▾ là đang mở. Mọi số trong bảng hiện dạng liên kết, bấm để truy vết (4.9).</p>
```

**Luồng chính**

1. Người dùng chọn kỳ (từ kỳ, đến kỳ). Số liệu là của công ty đang làm việc (mục 2.1).
2. Hệ thống hiện bảng cân đối số phát sinh, mỗi tài khoản một dòng. Mỗi dòng có sáu cột: **dư Nợ** đầu kỳ, **dư Có** đầu kỳ, phát sinh **Nợ**, phát sinh **Có**, dư Nợ cuối kỳ, dư Có cuối kỳ. Tài khoản 131, 331, 138, 338 hiện cùng lúc dư Nợ và dư Có. Hai số này cộng theo từng **đối tượng**, không bù trừ (QT-73).
3. **Tài khoản cấp trên** hiện số tổng của các tài khoản con và mở ra, gập lại được. Tài khoản cấp trên có dấu ▸ khi đang gập và ▾ khi đang mở. Mọi số bấm được để truy vết (4.9) hiện dạng liên kết.
4. Dòng "Tổng cộng" cuối bảng hiện tổng từng cột. Tổng dư Nợ đầu kỳ bằng tổng dư Có đầu kỳ. Tổng phát sinh Nợ bằng tổng phát sinh Có. Tổng dư Nợ cuối kỳ bằng tổng dư Có cuối kỳ.
5. Người dùng chọn thẻ "Số dư theo đối tượng" rồi chọn một tài khoản, ví dụ 131, 331, 141. Hệ thống hiện mỗi đối tác hoặc nhân viên một dòng, với sáu cột số như bước 2. Dòng tổng bằng số của tài khoản đó trên bảng cân đối số phát sinh (QT-35). Trên bảng cân đối số phát sinh, tài khoản theo dõi theo đối tượng có liên kết "Xem theo đối tượng". Bấm liên kết thì hệ thống mở thẻ này, chọn sẵn tài khoản và kỳ đang xem.
6. Người dùng chọn một loại tiền để xem thêm các cột **nguyên tệ**.
7. Người có quyền Xem bấm "In" để in bảng cân đối số phát sinh hoặc bảng số dư theo đối tượng đang xem. Bản in theo cách ở 4.7 bước 7.

**Luồng ngoại lệ**

1. 2a. Tài khoản không có số dư và không có số phát sinh trong kỳ: hệ thống mặc định ẩn dòng này. Người dùng bật "Hiện tài khoản không có số" để xem.
2. 2b. Đợt số dư đầu kỳ của năm chưa ở trạng thái Đã xác nhận, tức đang ở Đang nhập, Chờ Tổng giám đốc xác nhận hoặc Đã mở lại: đầu trang hiện "Chưa xác nhận số dư đầu kỳ năm 2027. Hãy hoàn tất đợt số dư đầu kỳ" kèm liên kết tới **đợt số dư đầu kỳ**.
3. 2c. Tài khoản 131 có Sao Việt dư Nợ 225.000.000, một khách hàng ứng trước dư Có 10.000.000: dòng 131 hiện cuối kỳ dư Nợ 225.000.000 và dư Có 10.000.000. Hệ thống không hiện dư Nợ 215.000.000 (QT-73).
4. 2d. Công ty có sự cố sửa dữ liệu chưa giải quyết: đầu trang hiện câu như 4.7 ngoại lệ 2b (QT-31 f).
5. 5a. Đối tác đã bị gộp: số của đối tác này cộng vào dòng của đối tác giữ lại (QT-37).
6. 5b. Tài khoản không theo dõi **đối tượng**: hệ thống hiện "Tài khoản 6427 không theo dõi theo đối tượng. Hãy chọn tài khoản theo dõi công nợ theo đối tượng".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

