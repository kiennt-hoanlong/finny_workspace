# FIN-13 UC 4.12 Xác nhận và mở lại số dư đầu kỳ

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.12 Xác nhận và mở lại số dư đầu kỳ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xác nhận và mở lại số dư đầu kỳ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần gửi số dư đầu kỳ cho Tổng giám đốc xác nhận. Khi nhập sai, Kế toán trưởng mở lại đợt kèm lý do. Tổng giám đốc cần đối chiếu số dư với bằng chứng trước khi số dư vào sổ. |
| Tác nhân | Người có quyền **Ghi sổ**: kế toán xác nhận ở bước một. Tổng giám đốc của công ty: xác nhận hoặc từ chối ở bước hai, trên màn hình xác nhận của FIN-21 FIN_Nhat ky va kiem toan. Người có **quyền Mở lại** trên FIN-13 FIN_But toan va so cai: mở lại đợt; quyền này nạp sẵn cho **Kế toán trưởng**. |
| Mô tả ngắn | Xác nhận có hai bước. Kế toán xác nhận thì đợt bị khóa và chờ Tổng giám đốc. Tổng giám đốc xác nhận thì **số dư đầu kỳ** mới được ghi vào sổ. Hệ thống ghi bằng một **bút toán** số dư đầu kỳ, kèm **Phiếu kế toán** do hệ thống tự lập. Muốn sửa sau đó, Kế toán trưởng mở lại đợt kèm lý do rồi sửa. Sau đó Tổng giám đốc xác nhận lại. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty của bản ghi đang hoạt động; công ty ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen). **Đợt số dư đầu kỳ** đã được tạo. Công ty có người nhận yêu cầu xác nhận theo FIN-21 mục 4.9. |
| Điều kiện kích hoạt | Kế toán xác nhận: người có quyền Ghi sổ bấm "Xác nhận số dư đầu kỳ" khi đợt Đang nhập hoặc Đã mở lại. Tổng giám đốc xác nhận: đợt ở trạng thái Chờ Tổng giám đốc xác nhận. Mở lại: người có quyền Mở lại trên FIN-13 tại công ty bấm "Mở lại" khi đợt Đã xác nhận. |
| Quy tắc áp dụng | QT-02, QT-08, QT-10, QT-18, QT-26, QT-27, QT-32, QT-39, QT-44 đến QT-53, QT-60, QT-61, QT-62, QT-65, QT-67, QT-71, QT-72, QT-75 |
| Kết quả | Kế toán xác nhận: đợt Chờ Tổng giám đốc xác nhận, bị khóa, chưa ghi sổ. Tổng giám đốc xác nhận: đợt Đã xác nhận, có bút toán số dư đầu kỳ đã ghi sổ. Bút toán kèm Phiếu kế toán và **bảng tính căn cứ**; số dư đầu kỳ của kỳ đầu tiên đã có. Tổng giám đốc từ chối: đợt quay về trạng thái trước để sửa. Mở lại: đợt Đã mở lại, sửa được dòng, bút toán số dư đầu kỳ về Nháp. |
| Kết quả khi không thành công | Đợt giữ trạng thái trước thao tác. Không bút toán nào được ghi sổ hay bỏ ghi. Hệ thống báo lỗi theo luồng ngoại lệ. |

**Wireframe: Đợt số dư đầu kỳ và hộp thoại xác nhận**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Số dư đầu kỳ</h4>
      <small>Mindra, năm tài chính 2027, ngày chốt số dư 31/12/2026</small>
      <span class="wf-chip warn">Đã mở lại</span>
      <span class="wf-actions"><button class="wf-b">Nhập từ Excel</button><button class="wf-b primary">Xác nhận số dư đầu kỳ</button> <b class="wf-n">1</b></span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tác</th><th>Nguồn tiền</th><th>Dư Nợ</th><th>Dư Có</th></tr>
      </thead>
      <tbody>
        <tr><td>112</td><td></td><td>Vietcombank Mindra</td><td class="num">800.000.000</td><td></td></tr>
        <tr><td>131</td><td>DT00140</td><td></td><td class="num">225.000.000</td><td></td></tr>
        <tr><td>4211</td><td></td><td></td><td></td><td class="num">205.000.000</td></tr>
        <tr><td colspan="5">… và 6 dòng khác</td></tr>
        <tr><td colspan="3"><b>Tổng dư Nợ, tổng dư Có</b> <b class="wf-n">2</b></td><td class="num"><b>1.385.000.000</b></td><td class="num"><b>1.385.000.000</b></td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Bút toán số dư đầu kỳ <b class="wf-n">4</b></h5>
    <div class="wf-kv">
      <div><span>Số bút toán</span><b>BT-2027-00001</b></div>
      <div><span>Trạng thái</span><b>Nháp, Đợt số dư đầu kỳ đang mở lại, chờ xác nhận lại</b></div>
      <div><span>Loại chứng từ</span><b>Phiếu kế toán, Hệ thống tự lập</b></div>
      <div><span>Số chứng từ</span><b>PKT-2027-00001</b></div>
    </div>
    <h5 class="wf-sec">Lịch sử của đợt <b class="wf-n">6</b></h5>
    <table class="wf-t">
      <thead>
        <tr><th>Hành động</th><th>Người làm</th><th>Thời điểm</th><th>Lý do</th></tr>
      </thead>
      <tbody>
        <tr><td>Xác nhận</td><td>Kế toán trưởng</td><td>05/01/2027</td><td></td></tr>
        <tr><td>Tổng giám đốc xác nhận</td><td>Giám đốc Mindra</td><td>05/01/2027</td><td></td></tr>
        <tr><td>Mở lại</td><td>Kế toán trưởng</td><td>27/01/2027</td><td>Thiếu hóa đơn 5.000.000 của Sao Việt</td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Xác nhận số dư đầu kỳ <b class="wf-n">3</b></h5>
  <div class="wf-kv">
    <div><span>Số dòng</span><b>9</b></div>
    <div><span>Tổng dư Nợ</span><b>1.385.000.000</b></div>
    <div><span>Tổng dư Có</span><b>1.385.000.000</b></div>
    <div><span>Ngày chốt số dư</span><b>31/12/2026</b></div>
    <div><span>Ngày hạch toán của bút toán</span><b>01/01/2027</b></div>
  </div>
  <small>Sau khi bấm Xác nhận, đợt chuyển sang Chờ Tổng giám đốc xác nhận. Bút toán chỉ được ghi sổ khi Tổng giám đốc xác nhận.</small>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Xác nhận</button> <b class="wf-n">4</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 23 của ví dụ, đợt Đã mở lại đã sửa xong dòng 131 và 4211, Kế toán trưởng bấm xác nhận lại; lần xác nhận đầu (bước 7 của ví dụ) cũng qua hộp thoại tóm tắt này.</p>
<p class="wf-cap">Hình kế tiếp: Đầu trang đợt Đã xác nhận.</p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Số dư đầu kỳ</h4>
      <small>Mindra, năm tài chính 2027, ngày chốt số dư 31/12/2026</small>
      <span class="wf-chip on">Đã xác nhận</span>
      <span class="wf-actions"><button class="wf-b">Mở lại</button> <b class="wf-n">1</b></span>
    </div>
    <div class="wf-msg">Số dư đầu kỳ đã xác nhận. Hãy nhờ người có quyền mở lại đợt nếu cần sửa</div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 7 của ví dụ, Kế toán trưởng mở đợt Đã xác nhận. Nút "Mở lại" chỉ hiện với người có quyền Mở lại; người chỉ có quyền Xem thấy trang không có nút. Số bước theo luồng mở lại.</p>
```

Bốn trạng thái của đợt:

- Đang nhập (nhãn xám): mới tạo, chưa xác nhận lần nào, sửa và xóa được.
- Chờ Tổng giám đốc xác nhận (nhãn vàng): kế toán đã xác nhận, đợt bị khóa, chưa ghi sổ.
- Đã xác nhận (nhãn xanh): Tổng giám đốc đã xác nhận, bút toán đã ghi sổ, đợt bị khóa.
- Đã mở lại (nhãn cam, kèm dòng "Số dư đầu kỳ đang tạm gỡ khỏi sổ"): đã từng được xác nhận, đang sửa, không xóa được.

Đợt chỉ đi theo các chiều sau:

- Đang nhập sang Chờ Tổng giám đốc xác nhận.
- Chờ Tổng giám đốc xác nhận sang Đã xác nhận, khi Tổng giám đốc xác nhận.
- Chờ Tổng giám đốc xác nhận quay về Đang nhập hoặc Đã mở lại, khi Tổng giám đốc từ chối hoặc người gửi rút yêu cầu.
- Đã xác nhận sang Đã mở lại.
- Đã mở lại sang Chờ Tổng giám đốc xác nhận.

**Luồng chính (xác nhận)**

1. Người có quyền Ghi sổ bấm "Xác nhận số dư đầu kỳ".
2. Hệ thống kiểm tra các điều kiện ở QT-47 và QT-48. Các điều kiện gồm cả tệp bảng cân đối của hệ thống cũ và tệp bằng chứng của dòng 111, 112. Hệ thống kiểm tra mọi điều kiện và hiện mọi lỗi cùng lúc, mỗi lỗi một dòng.
3. Hệ thống hiện tóm tắt: số dòng, tổng **dư Nợ**, tổng **dư Có**, **ngày chốt số dư** và **ngày hạch toán** của bút toán sẽ sinh. Người dùng bấm "Xác nhận".
4. Hệ thống chuyển đợt sang Chờ Tổng giám đốc xác nhận và khóa đợt. Hệ thống lưu dòng lịch sử "Xác nhận" kèm **bản chụp** các dòng, rồi gửi yêu cầu xác nhận theo FIN-21 mục 4.9. Màn hình hiện "Đã gửi số dư đầu kỳ năm 2027 của Mindra cho Tổng giám đốc xác nhận" (QT-72 a).
5. Tổng giám đốc mở màn hình xác nhận ở FIN-21. Tổng giám đốc xem bảng **số dư** theo **tài khoản**, tệp bảng cân đối của hệ thống cũ và các **tệp bằng chứng số dư**. Màn hình xác nhận có đường dẫn mở đợt, mọi tệp của đợt, và bảng so trước và sau nếu là lần xác nhận lại (FIN-21 Bảng 4.9b). Tổng giám đốc bấm "Xác nhận" (QT-72 b).
6. Hệ thống sinh một bút toán loại Số dư đầu kỳ từ các dòng của đợt. Ngày hạch toán là ngày đầu của kỳ đầu tiên (QT-45). Bút toán này không có **chứng từ** bên ngoài, nên hệ thống tự lập Phiếu kế toán cho nó (QT-62). **Loại chứng từ** là "Phiếu kế toán". **Số chứng từ** cấp tự động theo quy tắc đánh số, ví dụ PKT-2027-00001. **Ngày chứng từ** bằng ngày hạch toán. **Diễn giải** nêu căn cứ, ví dụ "Số dư đầu kỳ năm 2027, chuyển từ MISA theo số liệu chốt ngày 31/12/2026". Hệ thống gắn bảng tính căn cứ làm **tệp đính kèm** của bút toán. Bảng tính căn cứ gồm bảng số dư đầu kỳ do hệ thống xuất từ các dòng của đợt. Nếu đợt nhập từ Excel, bảng tính căn cứ gồm thêm tệp Excel gốc của **lượt nhập**. Sau đó hệ thống kiểm tra lại QT-47, QT-48 và quyền của người gửi (QT-75). Hệ thống cấp **số bút toán** và ghi sổ; người ghi sổ là người gửi ở bước 1. Tổng giám đốc được ghi là người xác nhận ở FIN-21.
7. Hệ thống cộng các dòng vào số dư đầu kỳ của **tài khoản** và của **đối tượng** ở kỳ đầu tiên. Các dòng này không tính vào **số phát sinh**. Hệ thống cập nhật **số dư** các kỳ sau (QT-33, QT-39).
8. Hệ thống chuyển đợt sang Đã xác nhận, ghi người và thời điểm xác nhận. Hệ thống lưu một dòng lịch sử "Tổng giám đốc xác nhận" và ghi nhật ký. Trang đợt hiện "Đã xác nhận số dư đầu kỳ năm 2027 của Mindra". Người gửi nhận tin Lark về kết quả (FIN-21).

Các bước 6 đến 8 là một thao tác trọn vẹn. Lỗi ở bất kỳ bước nào thì đợt vẫn Chờ Tổng giám đốc xác nhận. Khi đó không bút toán nào được ghi sổ, không số nào bị cấp.

**Luồng mở lại**

1. Người có quyền Mở lại trên FIN-13 tại công ty mở đợt Đã xác nhận và bấm "Mở lại". Theo ma trận nạp sẵn, người đó giữ **vai trò** Kế toán trưởng (QT-50 a).
2. Hệ thống kiểm tra điều kiện mở lại, phải thỏa cả hai (QT-50 c). Hệ thống kiểm tra trước: năm chưa phát hành **báo cáo tài chính**. Năm đã phát hành thì chỉ hiện ngoại lệ 2b, không xét kỳ. Sau đó hệ thống kiểm tra mọi kỳ từ kỳ đầu tiên đến kỳ hiện tại đang mở.
3. Hệ thống cảnh báo "Khi mở lại, số dư đầu kỳ tạm thời bị gỡ khỏi sổ cho tới khi Tổng giám đốc xác nhận lại. Hãy nhập lý do mở lại". Người dùng nhập lý do và bấm "Mở lại".
4. Hệ thống bỏ ghi bút toán số dư đầu kỳ về Nháp bằng thủ tục **bỏ ghi sổ** (QT-27). Hệ thống lưu một dòng lịch sử bỏ ghi sổ, gồm **bản chụp** nội dung cũ, người làm, thời điểm và lý do mở lại. Số bút toán và số chứng từ giữ nguyên. Hệ thống tăng số lần bỏ ghi sổ của bút toán. Hệ thống trừ lại số dư đầu kỳ đã cộng ở mọi kỳ và chuyển đợt sang Đã mở lại. Lịch sử của đợt có thêm dòng "Mở lại", kèm lý do và bản chụp các dòng của đợt (QT-51). **Nhật ký truy cập** (FIN-21) có hai dòng (QT-60). Dòng thứ nhất ghi hành động Mở lại trên **đợt số dư đầu kỳ**. Dòng thứ hai ghi hành động Bỏ ghi sổ trên bút toán số dư đầu kỳ. Tất cả các việc trên nằm trong một thao tác trọn vẹn. Hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc, nêu người mở lại và lý do (QT-50 g, QT-71).
5. Người có quyền Tạo thêm dòng, người có quyền Sửa sửa dòng, người có quyền Xóa xóa dòng của đợt (4.10, 4.11). Trong lúc đợt Đã mở lại, bút toán số dư đầu kỳ ở Nháp không sửa tay được và không hủy được. Kỳ đầu tiên cũng chưa khóa được trong lúc này (QT-67).
6. Người có quyền Ghi sổ xác nhận lại theo bước 1 đến 4 của luồng chính. Lịch sử lưu thêm bảng so số dư trước và sau, theo từng tài khoản và đối tượng. Thông báo kiểm soát gửi Tổng giám đốc chính là thông báo tạo yêu cầu của FIN-21 QT-38.1, có thêm số dòng thay đổi và đường dẫn tới bảng so; hệ thống không gửi tin thứ hai. Thông báo không nêu số tiền (QT-51, QT-71).
7. Tổng giám đốc xác nhận như bước 5 của luồng chính. Hệ thống không sinh bút toán mới. Hệ thống lập lại các dòng của chính bút toán số dư đầu kỳ cũ theo số liệu mới và ghi sổ lại. Số bút toán và số Phiếu kế toán cũ giữ nguyên. Bảng tính căn cứ theo số liệu mới được gắn thêm; bảng cũ không bị xóa. Dòng lịch sử bỏ ghi sổ chuyển kết quả "Đã ghi sổ lại". Hệ thống tính lại số dư của mọi kỳ sau (QT-50 e).

**Luồng ngoại lệ của luồng xác nhận**

1. 2a. Tổng dư Nợ khác tổng dư Có: hệ thống không xác nhận, hiện "Tổng dư Nợ và tổng dư Có chưa bằng nhau, lệch 200.000.000. Hãy sửa các dòng số dư" (QT-47 a).
2. 2b. Dòng tài khoản 111, 112 thiếu **nguồn tiền**: hệ thống không xác nhận, hiện "Dòng tài khoản 112 chưa có nguồn tiền. Hãy chọn nguồn tiền" kèm danh sách dòng thiếu (QT-47 b).
3. 2c. Dòng **tài khoản theo dõi công nợ theo đối tượng** thiếu đối tượng: hệ thống không xác nhận, hiện "Dòng tài khoản 131 chưa có đối tượng. Hãy chọn đối tượng" kèm danh sách dòng thiếu (QT-47 c).
4. 2d. Kỳ đầu tiên đã khóa: hệ thống không xác nhận, hiện "Kỳ 01/2027 đã khóa. Hãy mở lại kỳ trước khi xác nhận số dư đầu kỳ" (QT-02, QT-47 d).
5. 2e. Công ty chưa khai **kế toán trưởng**: hệ thống không xác nhận, hiện câu báo như 4.4 ngoại lệ 2c (QT-47 e, QT-65).
6. 2f. Đợt chưa có tệp bảng cân đối tài khoản của hệ thống cũ: hệ thống không xác nhận (QT-47 f). Màn hình hiện "Đợt chưa có bảng cân đối tài khoản của hệ thống cũ. Hãy đính kèm bảng tại ngày chốt số dư".
7. 2g. Dòng 111, 112 thiếu tệp bằng chứng, hoặc số dư theo bằng chứng khác số dư của dòng: hệ thống không xác nhận (QT-47 g). Màn hình hiện "Dòng tài khoản 111, nguồn tiền Quỹ tiền mặt Mindra: thiếu tệp bằng chứng hoặc số dư theo bằng chứng chưa khớp. Hãy đính kèm bằng chứng và nhập đúng số dư".
8. 2h. Tổng **chi tiết đầu kỳ** lệch với dòng số dư: hệ thống không xác nhận (QT-48). Việc kiểm tra này áp dụng từ release có chi tiết đầu kỳ; Release 0 chưa kiểm. Màn hình hiện "Tài khoản 131, đối tượng DT00140: chi tiết đầu kỳ lệch với số dư đầu kỳ. Hãy sửa chi tiết hoặc dòng số dư".
9. 2i. Đợt chưa có dòng nào: hệ thống không xác nhận, hiện "Đợt chưa có dòng số dư đầu kỳ nào. Hãy thêm dòng hoặc nhập từ Excel".
10. 4a. Hai người cùng bấm xác nhận một đợt, hoặc một người bấm hai lần: hệ thống chỉ ghi nhận lần đầu. Lần sau nhận "Số dư đầu kỳ đã được gửi Tổng giám đốc xác nhận. Hãy chờ kết quả".
11. 4b. Người gửi bấm "Rút yêu cầu" trên màn hình của FIN-21 khi đợt còn Chờ Tổng giám đốc xác nhận: yêu cầu chuyển Đã rút. Đợt quay về Đang nhập nếu là lần đầu, hoặc Đã mở lại nếu đã từng mở lại, và sửa được (QT-72 a).
12. 5a. Tổng giám đốc từ chối: ô Ý kiến là bắt buộc; thiếu thì hiện câu báo theo FIN-21 mục 4.9 ngoại lệ 6b. Ý kiến của Tổng giám đốc lưu làm lý do ở lịch sử của đợt. Đợt quay về Đang nhập nếu là lần đầu, hoặc Đã mở lại nếu đã từng mở lại. Lịch sử có dòng "Tổng giám đốc từ chối" kèm lý do. Không bút toán nào được ghi sổ; người gửi nhận tin Lark. Kế toán sửa dòng rồi xác nhận lại từ bước 1 (QT-72 d).
13. 6a. Lúc Tổng giám đốc xác nhận, người gửi hoặc đợt không còn đủ điều kiện: hệ thống không ghi sổ, đợt vẫn Chờ Tổng giám đốc xác nhận (QT-75). Chỉ cần một trong ba trường hợp: người gửi không còn quyền Ghi sổ; tài khoản người dùng của người gửi bị khóa; đợt không còn đạt QT-47. Tổng giám đốc thấy câu theo đúng trường hợp. <br>- Mất quyền: "Không ghi sổ được số dư đầu kỳ vì người gửi không còn quyền Ghi sổ. Hãy từ chối để kế toán xử lý". <br>- Tài khoản bị khóa: "Không ghi sổ được số dư đầu kỳ vì tài khoản của người gửi đã bị khóa. Hãy từ chối và báo quản trị viên". <br>- Đợt không còn đạt: "Không ghi sổ được số dư đầu kỳ vì đợt không còn đạt điều kiện xác nhận: thiếu tệp bằng chứng dòng 112. Hãy từ chối để kế toán xử lý".
14. 6b. Hai lần bấm **xác nhận của Tổng giám đốc** tới cùng lúc: hệ thống chỉ sinh bút toán ở lần đầu. Lần sau nhận câu theo FIN-21 mục 4.9 ngoại lệ 6f: "Yêu cầu này đã được xử lý. Hãy tải lại trang để xem" (QT-18).

**Luồng ngoại lệ của luồng mở lại**

1. 1a. Người dùng không có quyền Mở lại trên FIN-13 tại công ty: nút "Mở lại" không hiện (QT-50 a). Nút cũng không hiện dù người đó có quyền Ghi sổ hay Bỏ ghi sổ. Ví dụ: người chỉ giữ vai trò Kế toán; Giám đốc Mindra (vai trò Tổng giám đốc) (FIN-01 QT-31.2).
2. 1b. Đợt đang Chờ Tổng giám đốc xác nhận: không có nút "Mở lại". Muốn sửa thì người gửi rút yêu cầu, hoặc Tổng giám đốc từ chối (ngoại lệ 4b, 5a của luồng xác nhận).
3. 2a. Có kỳ đã khóa trong khoảng từ kỳ đầu tiên đến kỳ hiện tại: hệ thống không mở lại, hiện "Kỳ 01/2027 đã khóa. Hãy mở lại các kỳ đã khóa trước khi mở lại số dư đầu kỳ" (QT-50 c). Ngoại lệ này chỉ xét khi năm chưa phát hành báo cáo tài chính (bước 2). Các kỳ được mở lại ở FIN-02 FIN_Danh muc ke toan theo thứ tự ngược: kỳ khóa sau mở trước.
4. 2b. Năm đã phát hành báo cáo tài chính: hệ thống không mở lại (QT-50 f). Màn hình hiện "Năm 2027 đã phát hành báo cáo tài chính, không mở lại được số dư đầu kỳ. Hãy sửa số dư bằng bút toán điều chỉnh ở kỳ đang mở".
5. 3a. Thiếu lý do: hệ thống không mở lại, hiện "Chưa có lý do mở lại. Hãy nhập lý do" (QT-50 b).
6. 6a. Xác nhận lại mà số liệu chưa đạt điều kiện: hệ thống báo lỗi như ngoại lệ 2a đến 2i của luồng xác nhận (QT-47, QT-48). Đợt vẫn Đã mở lại, bút toán vẫn ở Nháp.
7. 7a. Tổng giám đốc từ chối lần xác nhận lại: hệ thống xử lý như ngoại lệ 5a của luồng xác nhận. Đợt quay về Đã mở lại, bút toán vẫn ở Nháp.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra chỉ có quyền Xem trên FIN-13 FIN_But toan va so cai ở Mindra. | Mở đợt Đang nhập. | Không có nút "Xác nhận số dư đầu kỳ" (QT-61 c). |
| 2 | Giả định một người không giữ vai trò Tổng giám đốc tại Mindra. | Người đó mở đợt Chờ Tổng giám đốc xác nhận. | Không có nút "Xác nhận" và "Từ chối" (QT-61 d). |
| 3 | Đợt số dư đầu kỳ của Hoàn Long Chờ Tổng giám đốc xác nhận. | Yêu cầu xác nhận được tạo. | Tổng giám đốc Hoàn Long là người xác nhận.<br>Giám đốc Mindra không thấy yêu cầu này. |
| 4 | Giám đốc Mindra vừa xác nhận hoặc từ chối đợt. | QC xem nhật ký truy cập. | Có một dòng ghi việc xác nhận hoặc từ chối của Giám đốc Mindra (QT-60 a). |
| 5 | Đợt có dòng 111, 112. Giám đốc Mindra xác nhận đợt ngày 20/01/2027, ngày hạch toán của bút toán là 01/01/2027. | Hệ thống ghi sổ bút toán số dư đầu kỳ. | Bút toán được ghi sổ, không đòi lý do ghi lùi ngày.<br>Không áp kiểm soát tài khoản nhạy cảm và tỷ giá lệch của bút toán lập tay (QT-68, QT-69). |

**Biểu đồ hoạt động: Xác nhận số dư đầu kỳ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Xác nhận số dư đầu kỳ]
    B --> B1{Pháp nhân đã khai kế toán trưởng?}
    B1 -- Không --> X[Báo lỗi, đợt chưa xác nhận] --> Z([Kết thúc])
    B1 -- Có --> C[Kiểm tra cùng lúc tổng dư Nợ bằng tổng dư Có, nguồn tiền, đối tượng, kỳ đầu tiên đang mở, bảng cân đối hệ thống cũ, bằng chứng 111, 112]
    C --> D{Có điều kiện chưa đạt?}
    D -- Có --> X2[Hiện mọi lỗi cùng lúc, mỗi lỗi một dòng, đợt chưa xác nhận] --> Z
    D -- Không --> P[Đợt sang Chờ Tổng giám đốc xác nhận, khóa đợt]
    P --> Q{Tổng giám đốc xác nhận?}
    Q -- Từ chối hoặc người gửi rút --> R[Đợt quay về trạng thái trước, lưu lý do] --> Z
    Q -- Xác nhận --> Q1{Người gửi còn quyền Ghi sổ và đợt còn đạt điều kiện?}
    Q1 -- Không --> Q2[Không ghi sổ, đợt vẫn chờ, Tổng giám đốc từ chối để kế toán xử lý] --> Z
    Q1 -- Có --> G{Đợt đã từng được xác nhận?}
    G -- Chưa --> G1[Sinh bút toán số dư đầu kỳ, tự lập Phiếu kế toán, cấp số, ghi sổ với người ghi sổ là người gửi]
    G -- Rồi --> G2[Ghi sổ lại bút toán cũ theo số liệu mới, giữ số cũ]
    G1 --> H[Gắn bảng tính căn cứ, cộng vào số dư đầu kỳ của tài khoản và đối tượng]
    G2 --> H
    H --> I[Đợt sang Đã xác nhận, lưu lịch sử Tổng giám đốc xác nhận] --> Z
```

**Biểu đồ hoạt động: Mở lại đợt số dư đầu kỳ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B{Người dùng có quyền Mở lại trên FIN-13?}
    B -- Không --> X1[Không có nút Mở lại] --> Z([Kết thúc])
    B -- Có --> C[Bấm Mở lại trên đợt Đã xác nhận]
    C --> E{Năm chưa phát hành báo cáo tài chính?}
    E -- Không --> X3[Không mở lại, sửa bằng bút toán điều chỉnh ở kỳ đang mở] --> Z
    E -- Có --> D{Mọi kỳ từ kỳ đầu tiên đến hiện tại đang mở?}
    D -- Không --> X2[Báo kỳ đã khóa, không mở lại] --> Z
    D -- Có --> F{Đã nhập lý do?}
    F -- Không --> X4[Yêu cầu nhập lý do] --> Z
    F -- Có --> G[Bỏ ghi bút toán số dư đầu kỳ về Nháp, lưu bản chụp, giữ số]
    G --> H[Trừ lại số dư đầu kỳ ở mọi kỳ, đợt sang Đã mở lại, lưu lịch sử mở lại]
    H --> H1[Gửi thông báo kiểm soát cho Tổng giám đốc]
    H1 --> I[Sửa dòng rồi xác nhận lại qua hai bước] --> Z
```

