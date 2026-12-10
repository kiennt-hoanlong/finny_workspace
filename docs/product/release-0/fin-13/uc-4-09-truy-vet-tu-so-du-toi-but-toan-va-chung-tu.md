# FIN-13 UC 4.9 Truy vết từ số dư tới bút toán và chứng từ

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Truy vết từ số dư tới bút toán và chứng từ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Truy vết từ số dư tới bút toán và chứng từ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần bấm từ một con số tới sổ, bút toán và tệp chứng từ. Mục đích là biết con số đó do đâu mà có. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | Người dùng bấm vào một con số trên **bảng cân đối số phát sinh** hoặc **số dư theo đối tượng**. Từ đó người dùng mở lần lượt **sổ chi tiết**, **bút toán**, tệp **chứng từ gốc** để biết con số do đâu mà có. |
| Điều kiện trước | Người dùng đã đăng nhập và có quyền Xem trên FIN-13 FIN_But toan va so cai tại công ty (**pháp nhân**). Công ty ngừng hoạt động vẫn xem được (FIN-01 FIN_Quan tri va phan quyen). |
| Điều kiện kích hoạt | Người dùng đang ở bảng cân đối số phát sinh, số dư theo đối tượng hoặc sổ (4.7, 4.8). Người dùng bấm vào một con số. |
| Quy tắc áp dụng | QT-39, QT-40, QT-59 |
| Kết quả | Người dùng thấy các **dòng bút toán** tạo nên con số, bút toán chứa dòng đó và **tệp đính kèm**. |
| Kết quả khi không thành công | Màn hình đang xem giữ nguyên. |

**Wireframe: Truy vết từ số dư tới bút toán và tệp đính kèm**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Truy vết</h4>
      <small>Mindra, kỳ 01/2027, tài khoản 331</small>
      <span class="wf-actions"><button class="wf-b">‹ Quay lại</button> <b class="wf-n">5</b></span>
    </div>
    <div class="wf-cols">
      <div class="wf-card">
        <h5>Số dư theo đối tượng: tài khoản 331</h5>
        <table class="wf-t">
          <thead>
            <tr><th>Đối tượng</th><th>Dư Có cuối kỳ</th></tr>
          </thead>
          <tbody>
            <tr><td>DT00125 Minh An</td><td class="num">95.000.000</td></tr>
            <tr class="sel"><td>DT00150 Sông Hồng <b class="wf-n">2</b></td><td class="num">35.200.000</td></tr>
            <tr><td><b>Tổng cộng</b></td><td class="num"><b>130.200.000</b></td></tr>
          </tbody>
        </table>
        <p><b>Sổ chi tiết 331, DT00150 Sông Hồng</b></p>
        <table class="wf-t">
          <thead>
            <tr><th>Số bút toán</th><th>Có</th></tr>
          </thead>
          <tbody>
            <tr class="sel"><td>BT-2027-00002 <b class="wf-n">3</b></td><td class="num">33.000.000</td></tr>
            <tr><td>BT-2027-00004</td><td class="num">2.200.000</td></tr>
            <tr><td><b>Số dư cuối kỳ</b></td><td class="num"><b>35.200.000</b></td></tr>
          </tbody>
        </table>
      </div>
      <div class="wf-card">
        <h5>Bút toán BT-2027-00002</h5>
        <div class="wf-kv">
          <div><span>Ngày hạch toán</span><b>12/01/2027</b></div>
          <div><span>Số chứng từ</span><b>PKT-2027-00002</b></div>
          <div><span>Diễn giải</span><b>Thuê văn phòng tháng 1</b></div>
          <div><span>Trạng thái</span><b>Đã ghi sổ</b></div>
        </div>
        <table class="wf-t">
          <thead>
            <tr><th>Tài khoản</th><th>Nợ</th><th>Có</th></tr>
          </thead>
          <tbody>
            <tr><td>6427</td><td class="num">30.000.000</td><td></td></tr>
            <tr><td>133</td><td class="num">3.000.000</td><td></td></tr>
            <tr class="sel"><td>331, DT00150</td><td></td><td class="num">33.000.000</td></tr>
            <tr><td><b>Tổng Nợ, tổng Có</b></td><td class="num"><b>33.000.000</b></td><td class="num"><b>33.000.000</b></td></tr>
          </tbody>
        </table>
      </div>
      <div class="wf-card">
        <h5>Tệp đính kèm</h5>
        <table class="wf-t">
          <tbody>
            <tr class="sel"><td>hop-dong-thue-2027.pdf <b class="wf-n">4</b></td></tr>
          </tbody>
        </table>
        <p>Tệp chứng từ gốc: hợp đồng thuê văn phòng đã ký, mở từ FIN-21</p>
      </div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: truy vết dư Có 331 của Mindra kỳ 01/2027 sau bước 20 của ví dụ, bắt đầu từ thẻ Số dư theo đối tượng (bước 2 của luồng chính). Ba khung là các màn hình mở lần lượt; dòng được chọn ở khung trước mở ra khung sau, dòng 331 được tô sáng trong bút toán. Bước 21 của ví dụ đi từ bảng cân đối số phát sinh qua sổ cái lọc Sông Hồng và tới cùng sổ chi tiết, bút toán, tệp.</p>
```

**Luồng chính**

1. Ở bảng cân đối số phát sinh, người dùng bấm vào một số của một **tài khoản**. Hệ thống mở **sổ cái** của tài khoản đó, với khoảng ngày từ ngày đầu của Từ kỳ tới ngày cuối của Đến kỳ. Sổ hiện đủ hai bên Nợ, Có; số vừa bấm khớp dòng "Cộng phát sinh" hoặc dòng số dư tương ứng của sổ.
2. Ở bảng số dư theo đối tượng, người dùng bấm vào một số của một **đối tượng**. Hệ thống mở sổ chi tiết của tài khoản, lọc theo đối tượng đó.
3. Ở sổ cái, sổ chi tiết hoặc **Sổ Nhật ký chung**, người dùng bấm một dòng. Hệ thống mở trang chi tiết bút toán (4.1) và tô sáng dòng vừa bấm.
4. Ở trang chi tiết bút toán, người dùng bấm một tệp đính kèm để xem tệp chứng từ gốc (FIN-21 FIN_Nhat ky va kiem toan). Nếu bút toán có **chứng từ nguồn**, người dùng bấm "Mở chứng từ nguồn".
5. Người dùng bấm quay lại để về màn hình trước; bộ lọc được giữ nguyên.

**Luồng ngoại lệ**

1. 1a. Người dùng bấm vào **số dư đầu kỳ** của kỳ đầu tiên: hệ thống mở bút toán số dư đầu kỳ, từ đó mở được **đợt số dư đầu kỳ**.
2. 1b. Người dùng bấm vào số dư đầu kỳ của các kỳ sau: hệ thống mở sổ cái của kỳ liền trước.
3. 4a. Bút toán không có tệp đính kèm: phần Tệp đính kèm hiện "Chưa có tệp đính kèm" (FIN-21 4.6 ngoại lệ 1a). Đây là dòng thông tin, không phải lỗi.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

