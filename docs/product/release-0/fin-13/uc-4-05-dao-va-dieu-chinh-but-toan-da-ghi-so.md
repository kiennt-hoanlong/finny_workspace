# FIN-13 UC 4.5 Đảo và điều chỉnh bút toán đã ghi sổ

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Đảo và điều chỉnh bút toán đã ghi sổ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Đảo và điều chỉnh bút toán đã ghi sổ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần sửa bút toán đã ghi sổ bằng bút toán đảo hoặc điều chỉnh chênh lệch. Nhờ vậy sổ không mất dấu vết. Khi bấm "Sửa, đảo hoặc hủy", Kế toán trưởng cần thấy đủ hai cách và lý do một cách bị mờ. |
| Tác nhân | Người có quyền **Ghi sổ** |
| Mô tả ngắn | **Bút toán** đã ghi sổ bị sai thì người dùng bấm "Sửa, đảo hoặc hủy" và chọn một trong hai cách. Use case này mô tả hộp thoại chọn cách sửa và cách A, **ghi điều chỉnh**. <br>Cách A có hai dạng: đảo toàn bộ rồi lập lại bút toán đúng, hoặc điều chỉnh chênh lệch khi chỉ sai số tiền. **Bút toán gốc** giữ nguyên nội dung. Cách B mô tả ở 4.6. |
| Điều kiện trước | Thỏa cả:<br>- Người dùng đã đăng nhập. <br>- **Pháp nhân** của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen). <br>- Bút toán gốc ở trạng thái Đã ghi sổ. <br>- Có ít nhất một kỳ đang mở. |
| Điều kiện kích hoạt | Người dùng bấm "Sửa, đảo hoặc hủy" trên trang chi tiết của một bút toán Đã ghi sổ. <br>Người dùng có quyền Ghi sổ hoặc quyền **Bỏ ghi sổ** (chỉ cần một). |
| Quan hệ | Lựa chọn còn lại trong cùng hộp thoại: cách B, **bỏ ghi sổ** (4.6). |
| Quy tắc áp dụng | QT-02, QT-05, QT-10, QT-11, QT-19, QT-21 đến QT-26, QT-31, QT-32, QT-60 |
| Kết quả | Một bút toán mới loại Đảo hoặc Điều chỉnh chênh lệch đã ghi sổ và trỏ về bút toán gốc. **Số dư** đã cập nhật. <br>Khi đảo, bút toán gốc chỉ đổi trạng thái sang Đã bị đảo. Nội dung, các dòng và **mã kiểm tra bút toán** của nó giữ nguyên. |
| Kết quả khi không thành công | Không bút toán mới nào được ghi. Bút toán gốc giữ nguyên trạng thái Đã ghi sổ, số dư không đổi. |

**Wireframe: Hộp thoại Chọn cách sửa trên bút toán đã ghi sổ**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00002</h4>
      <small>Thuê văn phòng tháng 1</small>
      <span class="wf-chip on">Đã ghi sổ</span>
      <span class="wf-actions"><button class="wf-b">In phiếu kế toán</button><button class="wf-b">Nhân bản</button><button class="wf-b primary">Sửa, đảo hoặc hủy</button> <b class="wf-n">1</b></span>
    </div>
    <div class="wf-kv">
      <div><span>Ngày hạch toán</span><b>12/01/2027</b></div>
      <div><span>Loại chứng từ</span><b>Phiếu kế toán</b></div>
      <div><span>Số chứng từ</span><b>PKT-2027-00002</b></div>
      <div><span>Loại bút toán</span><b>Thông thường</b></div>
    </div>
    <h5 class="wf-sec">Các dòng Nợ Có</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tác</th><th>Số tiền Nợ</th><th>Số tiền Có</th></tr>
      </thead>
      <tbody>
        <tr><td>6427</td><td></td><td class="num">30.000.000</td><td></td></tr>
        <tr><td>133</td><td></td><td class="num">3.000.000</td><td></td></tr>
        <tr><td>331</td><td>DT00150</td><td></td><td class="num">33.000.000</td></tr>
        <tr><td colspan="2"><b>Tổng Nợ, tổng Có</b></td><td class="num"><b>33.000.000</b></td><td class="num"><b>33.000.000</b></td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Bút toán liên quan</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Số bút toán</th><th>Loại bút toán</th><th>Ngày hạch toán</th><th>Lý do điều chỉnh</th></tr>
      </thead>
      <tbody>
        <tr><td>BT-2027-00004</td><td>Điều chỉnh chênh lệch</td><td>20/01/2027</td><td>Hóa đơn thực tế 35.200.000</td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Chọn cách sửa <b class="wf-n">2</b></h5>
  <div class="wf-card">
    <span class="wf-rad on">Ghi điều chỉnh</span>
    <p>Lập bút toán mới để sửa, bút toán cũ giữ nguyên trên sổ. Chọn một dạng:</p>
    <div class="wf-row"><span class="wf-rad">Đảo bút toán: đảo toàn bộ rồi lập lại bút toán đúng</span></div>
    <div class="wf-row"><span class="wf-rad on">Điều chỉnh chênh lệch: chỉ ghi phần chênh khi sai số tiền</span></div>
  </div>
  <div class="wf-card">
    <span class="wf-rad">Bỏ ghi sổ</span> <span class="wf-chip off">Bị mờ, không chọn được</span> <b class="wf-n">3</b>
    <p>Đưa bút toán về Nháp để sửa trực tiếp rồi ghi sổ lại, hoặc hủy. Giữ số bút toán và số chứng từ, lưu lại nội dung cũ và lý do.</p>
    <small class="wf-err">Bút toán đã có bút toán điều chỉnh. Hãy sửa bằng ghi điều chỉnh</small>
  </div>
  <div class="wf-foot"><button class="wf-b">Đóng</button> <b class="wf-n">5</b><button class="wf-b primary">Tiếp tục</button> <b class="wf-n">4</b></div>
</div>
<p class="wf-cap">Trạng thái: bấm Sửa trên BT-2027-00002 sau bước 16 của ví dụ, cách B bị mờ vì đã có BT-2027-00004; số bước theo phần "Chọn cách sửa".</p>
<p class="wf-cap">Hình kế tiếp: Bút toán đảo dự kiến.</p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Đảo bút toán BT-2027-00005</h4><small>Bút toán đảo dự kiến, các dòng chỉ để xem</small></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tượng, nguồn tiền</th><th>Số tiền Nợ</th><th>Số tiền Có</th></tr>
      </thead>
      <tbody>
        <tr><td>111</td><td>Quỹ tiền mặt Mindra</td><td class="num">4.000.000</td><td></td></tr>
        <tr><td>6423</td><td></td><td></td><td class="num">4.000.000</td></tr>
        <tr><td colspan="2"><b>Tổng Nợ, tổng Có</b> <b class="wf-n">3</b></td><td class="num"><b>4.000.000</b></td><td class="num"><b>4.000.000</b></td></tr>
      </tbody>
    </table>
    <div class="wf-form">
      <div class="wf-f"><label>Ngày hạch toán <i>*</i></label><span class="wf-in date">25/01/2027</span></div>
      <div class="wf-f full"><label>Lý do điều chỉnh <i>*</i></label><span class="wf-in">Ghi nhầm khoản chi cá nhân</span></div>
      <div class="wf-f full"><label>Tệp đính kèm</label><div class="wf-up">bien-ban-chi-ca-nhan-01-2027.pdf</div></div>
    </div>
    <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Ghi sổ bút toán đảo</button> <b class="wf-n">4</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 3 và 4 của luồng đảo bút toán, bước 18 của ví dụ. Khi Soát xét bút toán lập tay bật, nút chính đổi chữ thành "Lưu nháp để người khác ghi sổ".</p>
<p class="wf-cap">Hình kế tiếp: Điều chỉnh chênh lệch.</p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Điều chỉnh chênh lệch BT-2027-00002</h4><small>Chỉ cột Số đúng sửa được</small></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tượng</th><th>Bên</th><th>Số đang có</th><th>Số đúng</th><th>Phần chênh</th></tr>
      </thead>
      <tbody>
        <tr><td>6427</td><td></td><td>Nợ</td><td class="num">30.000.000</td><td class="num"><span class="wf-in">32.000.000</span></td><td class="num">2.000.000</td></tr>
        <tr><td>133</td><td></td><td>Nợ</td><td class="num">3.000.000</td><td class="num"><span class="wf-in">3.200.000</span></td><td class="num">200.000</td></tr>
        <tr><td>331</td><td>DT00150</td><td>Có</td><td class="num">33.000.000</td><td class="num"><span class="wf-in">35.200.000</span></td><td class="num">2.200.000</td></tr>
        <tr><td colspan="5"><b>Phần chênh Nợ, phần chênh Có</b> <b class="wf-n">4</b></td><td class="num"><b>2.200.000 / 2.200.000</b></td></tr>
      </tbody>
    </table>
    <div class="wf-form">
      <div class="wf-f"><label>Ngày hạch toán <i>*</i></label><span class="wf-in date">20/01/2027</span></div>
      <div class="wf-f full"><label>Lý do điều chỉnh <i>*</i></label><span class="wf-in">Hóa đơn thực tế 35.200.000</span></div>
      <div class="wf-f full"><label>Tệp đính kèm</label><div class="wf-up">hoa-don-thue-01-2027.pdf</div></div>
    </div>
    <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Ghi sổ bút toán điều chỉnh chênh lệch</button> <b class="wf-n">5</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 2 đến 5 của luồng điều chỉnh chênh lệch, bước 16 của ví dụ. Phần chênh do hệ thống tự tính. Khi Soát xét bút toán lập tay bật, nút chính đổi chữ thành "Lưu nháp để người khác ghi sổ".</p>
```

**Chọn cách sửa (dùng chung cho 4.5 và 4.6)**

1. Người dùng mở một bút toán Đã ghi sổ và bấm "Sửa, đảo hoặc hủy". Nút này hiện với người có quyền Ghi sổ hoặc quyền Bỏ ghi sổ ở **pháp nhân** của bút toán.
2. Hệ thống kiểm tra các điều kiện của cách B (QT-25, QT-26) rồi mở hộp thoại "Chọn cách sửa". Hộp thoại luôn hiện đúng hai lựa chọn theo Bảng 4.5a, không ẩn lựa chọn nào (QT-19).
3. Cách B đủ điều kiện thì chọn được. Cách B chưa đủ điều kiện thì bị mờ, không chọn được. Ngay dưới lựa chọn, hệ thống ghi lý do của từng điều kiện chưa đạt, mỗi lý do một dòng, theo Bảng 4.5b. Bút toán đã có trong một lượt xuất Sổ Nhật ký chung sang MISA (FIN-02 QT-89 g) thì dưới cách B có thêm dòng cảnh báo, không chặn: "Bút toán đã có trong lượt xuất MISA ngày 05/05/2027. Sửa trực tiếp sẽ làm sổ Finny khác MISA. Nên chọn Ghi điều chỉnh".
4. Người dùng chọn một cách. Ngay dưới cách A có hai nút chọn con: "Đảo bút toán" và "Điều chỉnh chênh lệch"; chọn cách A thì chọn luôn một dạng. Người dùng bấm "Tiếp tục" thì hệ thống mở thẳng màn hình của dạng đã chọn, theo các luồng bên dưới. Chọn cách B thì đi theo 4.6.
5. Người dùng bấm "Đóng" thì hộp thoại đóng, bút toán không đổi.

**Bảng 4.5a Hai lựa chọn trong hộp thoại "Chọn cách sửa"**

| Lựa chọn | Tên và mô tả hiện trên màn hình | Khi nào chọn được | Kết quả trên sổ |
| --- | --- | --- | --- |
| Cách A | "Ghi điều chỉnh": lập bút toán mới để sửa, bút toán cũ giữ nguyên trên sổ. Gồm hai dạng: "Đảo bút toán" (đảo toàn bộ rồi lập lại bút toán đúng) và "Điều chỉnh chênh lệch" (chỉ ghi phần chênh khi sai số tiền). | Luôn chọn được với người có quyền Ghi sổ, dù kỳ của bút toán gốc đã khóa hay chưa. <br>Người không có quyền Ghi sổ thấy lựa chọn bị mờ, ghi chú "Không có quyền Ghi sổ ở pháp nhân này. Hãy nhờ người có quyền Ghi sổ". <br>Riêng bút toán **số dư đầu kỳ** xem ngoại lệ 1b của phần "Chọn cách sửa". | Sổ có thêm bút toán mới trỏ về bút toán gốc. Bút toán gốc vẫn hiện trên sổ. |
| Cách B | "Bỏ ghi sổ": đưa bút toán về Nháp để sửa trực tiếp rồi ghi sổ lại, hoặc hủy. <br>Giữ **số bút toán** và **số chứng từ**, lưu lại nội dung cũ và lý do. | Chỉ khi đủ mọi điều kiện ở QT-25. Chưa đủ thì bị mờ kèm lý do (Bảng 4.5b). | Bút toán tạm rời sổ. <br>Ghi sổ lại thì sổ chỉ hiện nội dung mới với số cũ. <br>Hủy thì bút toán không hiện trên sổ, chỉ hiện ở **bảng kê bút toán đã hủy**. |

**Bảng 4.5b Lý do cách B bị mờ**

| Điều kiện của cách B chưa đạt | Lý do hiện dưới lựa chọn "Bỏ ghi sổ" |
| --- | --- |
| Lựa chọn "Cho phép bỏ ghi sổ" đang tắt (QT-25 a) | "Doanh nghiệp không cho phép bỏ ghi sổ. Hãy sửa bằng ghi điều chỉnh" |
| Người dùng không có quyền Bỏ ghi sổ ở pháp nhân (QT-25 b) | "Không có quyền Bỏ ghi sổ ở pháp nhân này. Hãy sửa bằng ghi điều chỉnh" |
| Kỳ của bút toán đã khóa (QT-25 d) | "Kỳ 01/2027 đã khóa. Hãy mở lại kỳ trước khi bỏ ghi sổ". Năm của bút toán đã phát hành báo cáo tài chính thì không hiện dòng này, chỉ hiện dòng kế tiếp, vì mở lại kỳ cũng không bỏ ghi sổ được |
| Năm của bút toán đã phát hành **báo cáo tài chính** (QT-25 e) | "Năm 2027 đã phát hành báo cáo tài chính. Hãy sửa bằng ghi điều chỉnh" |
| Bút toán đã vào MISA. <br>Áp dụng từ Release 3 (QT-25 f). | "Bút toán đã chuyển sang MISA. Hãy ghi bút toán đảo rồi ghi bút toán đúng" |
| Bút toán đã có **bút toán đảo** hoặc **bút toán điều chỉnh chênh lệch** trỏ về (QT-25 g) | "Bút toán đã có bút toán điều chỉnh. Hãy sửa bằng ghi điều chỉnh" |
| Bút toán đang có bút toán đảo hoặc điều chỉnh chênh lệch ở Nháp, chờ ghi sổ (QT-25 g) | "Bút toán đang có bút toán điều chỉnh chờ ghi sổ. Hãy ghi sổ hoặc xóa bút toán đó trước", kèm liên kết tới bút toán nháp. Cách A cũng mờ với cùng câu (ngoại lệ 1e) |
| Bút toán loại **Kết chuyển** hoặc Hệ thống tự sinh (QT-26, release sau) | "Loại bút toán này không bỏ ghi sổ được. Hãy sửa bằng ghi điều chỉnh" |
| Bút toán loại **Số dư đầu kỳ** (QT-26) | "Bút toán số dư đầu kỳ không bỏ ghi sổ được. Hãy mở lại đợt số dư đầu kỳ", kèm liên kết tới đợt (4.12) |
| **Chứng từ nguồn** đã có **chứng từ** khác dựa vào. <br>Áp dụng từ Release 1 (QT-25 h). | Nêu rõ chứng từ đang chặn. <br>Ví dụ: "Phiếu chi đã được khớp với dòng sao kê ngày 20/01/2027. Hãy sửa bằng ghi điều chỉnh" |

Điều kiện có lý do (QT-25 c) không làm cách B bị mờ: người dùng nhập lý do sau khi chọn cách B (4.6).

**Luồng chính (đảo bút toán)**

1. Người dùng bấm "Sửa, đảo hoặc hủy". Hệ thống mở hộp thoại "Chọn cách sửa" theo các bước ở trên.
2. Người dùng chọn cách A "Ghi điều chỉnh", rồi chọn dạng "Đảo bút toán".
3. Hệ thống hiện **bút toán đảo** dự kiến: các dòng của bút toán gốc với bên **Nợ**, bên **Có** đổi cho nhau. **Tài khoản**, số tiền, **đối tượng** và các **chiều theo dõi** khác giữ nguyên. **Ngày hạch toán** mặc định là hôm nay.
4. Người dùng chọn ngày hạch toán, nhập lý do theo Bảng 4.5c, bấm "Ghi sổ bút toán đảo" (wireframe "Bút toán đảo dự kiến"). Bấm "Không" thì màn hình đóng, không lập gì. Khi "Soát xét bút toán lập tay" bật, nút "Ghi sổ bút toán đảo" đổi chữ thành "Lưu nháp để người khác ghi sổ".
5. Hệ thống kiểm tra ngày hạch toán thuộc kỳ đang mở và có lý do.
6. Hệ thống lập bút toán loại Đảo trỏ về bút toán gốc. Hệ thống cấp **số chứng từ** mới cùng **loại chứng từ** theo quy tắc đánh số (QT-10). Hệ thống cấp **số bút toán**, ghi sổ và cập nhật số dư. Khi "Soát xét bút toán lập tay" đang bật, hệ thống lưu bút toán đảo ở Nháp. Các việc ghi sổ ở bước này chỉ xảy ra khi người khác ghi sổ (QT-17 b). Khi đó hệ thống hiện "Đã lưu bút toán đảo của BT-2027-00005 ở Nháp. Hãy nhờ người khác có quyền Ghi sổ ghi sổ". Trong cùng thao tác ghi sổ đó, hệ thống chỉ đổi trạng thái của bút toán gốc từ Đã ghi sổ sang Đã bị đảo. Mọi thông tin khác và các dòng của bút toán gốc không đổi. Mã kiểm tra bút toán của bút toán gốc giữ nguyên (QT-19, QT-21, QT-31). Bút toán đảo có mã kiểm tra bút toán riêng như mọi bút toán ghi sổ.
7. Khi bút toán đảo được ghi sổ, hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc, nêu cả người lập lẫn người ghi sổ (QT-71). Hệ thống hiện "Đã đảo bút toán BT-2027-00005 bằng BT-2027-00006". Nút "Lập lại bút toán đúng" hiện trên trang chi tiết của bút toán gốc Đã bị đảo, cho mọi người có quyền Tạo. Bấm nút này thì hệ thống mở một bút toán nháp mới chép từ bút toán gốc theo QT-77. Người dùng sửa bút toán nháp đó rồi ghi sổ (4.2, 4.4).

**Luồng điều chỉnh chênh lệch**

1. Ở hộp thoại "Chọn cách sửa", người dùng chọn cách A "Ghi điều chỉnh", rồi chọn dạng "Điều chỉnh chênh lệch".
2. Hệ thống hiện các dòng của bút toán gốc với số tiền đang có trên sổ, gồm cả các lần điều chỉnh chênh lệch trước (wireframe "Điều chỉnh chênh lệch"). Chỉ cột số tiền sửa được. Tài khoản, đối tượng và các chiều theo dõi khác bị khóa.
3. Người dùng nhập số tiền đúng cho các dòng sai.
4. Hệ thống tính phần chênh của từng dòng: phần chênh = số đúng − số đang có. Dòng không đổi thì bỏ qua. Dòng giảm thì phần chênh là số âm (QT-05). Hệ thống hiện **bút toán điều chỉnh chênh lệch** dự kiến và kiểm tra phần chênh **cân đối Nợ Có**.
5. Người dùng chọn ngày hạch toán, nhập lý do, bấm "Ghi sổ bút toán điều chỉnh chênh lệch". Bấm "Không" thì màn hình đóng, không lập gì. Khi "Soát xét bút toán lập tay" bật, nút đổi chữ thành "Lưu nháp để người khác ghi sổ".
6. Hệ thống lập bút toán loại Điều chỉnh chênh lệch trỏ về bút toán gốc. Hệ thống cấp số, ghi sổ và cập nhật số dư. Khi "Soát xét bút toán lập tay" đang bật, hệ thống lưu bút toán ở Nháp và chỉ ghi sổ khi người khác người lập ghi sổ (QT-17 b). Khi đó hệ thống hiện "Đã lưu bút toán điều chỉnh chênh lệch của BT-2027-00002 ở Nháp. Hãy nhờ người khác có quyền Ghi sổ ghi sổ". Bút toán gốc vẫn ở trạng thái Đã ghi sổ. Bút toán điều chỉnh chênh lệch do người lập được liệt kê trong **báo cáo ngoại lệ hằng tháng** (QT-71 b).

**Nháp đảo, nháp điều chỉnh**

Khi "Soát xét bút toán lập tay" bật, bút toán đảo và bút toán điều chỉnh chênh lệch nằm ở Nháp chờ người khác ghi sổ. Với các nháp này:

- Người có quyền Sửa chỉ sửa được ngày hạch toán, lý do, tệp đính kèm, và số đúng của nháp điều chỉnh chênh lệch. Tài khoản, đối tượng, các chiều theo dõi và bên Nợ, Có khóa theo bút toán gốc.
- Người có quyền Xóa xóa được nháp, vì nháp chưa có số (QT-20). Xóa xong thì bút toán gốc chọn lại được cách A, cách B.
- Mỗi bút toán gốc chỉ có một nháp như vậy tại một lúc (QT-21 g).
- Người sửa sau cùng cũng tính là người lập (QT-17 b).

**Luồng ngoại lệ của phần "Chọn cách sửa"**

1. 1a. Bút toán ở trạng thái Nháp, Đã bị đảo hoặc Đã hủy: không có nút "Sửa, đảo hoặc hủy". Bút toán Nháp sửa theo 4.2.
2. 1b. Bút toán loại Số dư đầu kỳ: cách B luôn bị mờ với lý do "Bút toán số dư đầu kỳ không bỏ ghi sổ được. Hãy mở lại đợt số dư đầu kỳ", kèm liên kết tới đợt (4.12). Cách A tùy trường hợp như sau (QT-19, QT-50). <br>- Năm chưa phát hành báo cáo tài chính, người bấm có **quyền Mở lại**: cách A bị mờ. Hệ thống hướng dẫn "Hãy sửa số dư đầu kỳ bằng cách mở lại đợt số dư đầu kỳ". Có kỳ đã khóa thì hướng dẫn thêm "Hãy mở lại các kỳ đã khóa trước, kỳ khóa sau mở trước, rồi mở lại đợt" (QT-50 c). <br>- Năm chưa phát hành, người bấm không có quyền Mở lại: cách A chọn được, chỉ với dạng "Điều chỉnh chênh lệch", ghi vào kỳ đang mở. <br>- Năm đã phát hành: đợt không mở lại được. Cách A chọn được, chỉ với dạng "Điều chỉnh chênh lệch", ghi vào kỳ đang mở (QT-50 f). <br>Không trường hợp nào được đảo toàn bộ bút toán số dư đầu kỳ.
3. 1c. Bút toán loại Đảo hoặc Điều chỉnh chênh lệch: không có nút "Sửa, đảo hoặc hủy". Bút toán loại này sai thì lập bút toán mới (4.2).
4. 1d. Người dùng có quyền Bỏ ghi sổ nhưng không có quyền Ghi sổ: cách A bị mờ, ghi chú "Không có quyền Ghi sổ ở pháp nhân này. Hãy nhờ người có quyền Ghi sổ".
5. 1e. Bút toán gốc đang có một bút toán đảo hoặc điều chỉnh chênh lệch ở Nháp: hộp thoại vẫn mở, nhưng cả cách A và cách B đều mờ với câu "Bút toán đang có bút toán điều chỉnh chờ ghi sổ. Hãy ghi sổ hoặc xóa bút toán đó trước", kèm liên kết tới bút toán nháp đó (QT-21 g, QT-25 g).

**Luồng ngoại lệ của luồng đảo bút toán**

1. 3a. Bút toán gốc đã có bút toán điều chỉnh chênh lệch: bút toán đảo lấy số tiền sau điều chỉnh chênh lệch. Nhờ vậy, tổng ảnh hưởng của bút toán gốc và các bút toán điều chỉnh chênh lệch về 0.
2. 5a. Thiếu lý do: hiện "Chưa có lý do điều chỉnh. Hãy nhập lý do", không ghi sổ (QT-23).
3. 5b. Ngày hạch toán thuộc kỳ đã khóa: hiện câu như 4.2 ngoại lệ 9b; không ghi sổ (QT-02, QT-24).
4. 5c. Năm của bút toán gốc đã phát hành **báo cáo tài chính**: ô ngày hạch toán chỉ cho chọn ngày trong năm phát hiện, nên không có câu báo lỗi. Đầu màn hình hiện dòng hướng dẫn "Năm 2027 đã phát hành báo cáo tài chính. Bút toán điều chỉnh ghi vào năm 2028 và cần thuyết minh" (QT-24.1).
5. 5d. Bút toán đảo chưa có tệp, mà chỉ cần một trong hai điều: loại chứng từ bắt buộc đính kèm, hoặc bút toán đảo có dòng vào tài khoản nhạy cảm (QT-68 a). Hệ thống hiện câu như 4.4 ngoại lệ 7a hoặc 7b, không ghi sổ (QT-11). Bút toán đảo đã có thông báo kiểm soát Đảo bút toán (QT-71), nên không gửi thêm thông báo theo mức báo của QT-68 c.
6. 5e. Năm gốc đã phát hành báo cáo tài chính, **kế toán trưởng** xác định là **sai sót trọng yếu**: không đảo. Phần doanh thu, chi phí cũng không điều chỉnh chênh lệch. Kế toán trưởng lập **bút toán lập tay** mới (4.2) ghi phần sai vào tài khoản 4211. Diễn giải của bút toán đó ghi "Sai sót trọng yếu năm 2026" (QT-24.2).
7. 6a. Bút toán gốc thuộc kỳ đã khóa: vẫn đảo được, không phải **mở lại kỳ** của bút toán gốc. Bút toán đảo ghi vào kỳ đang mở (QT-24). Bút toán gốc đổi trạng thái sang Đã bị đảo ngay trong kỳ đã khóa. **Mã kiểm tra sổ của kỳ** đã khóa không đổi và vẫn khớp, vì mã kiểm tra bút toán không gồm trạng thái (QT-31).
8. 6b. Ghi sổ bút toán đảo lỗi giữa chừng: không có bút toán đảo nào được ghi. Bút toán gốc vẫn ở trạng thái Đã ghi sổ, số dư không đổi (QT-21, QT-32).

**Luồng ngoại lệ của luồng điều chỉnh chênh lệch**

1. 2a. Bút toán sai tài khoản hoặc sai đối tượng: không dùng được điều chỉnh chênh lệch. Người dùng đảo bút toán rồi lập lại bút toán đúng.
2. 4a. Không dòng nào thay đổi: hiện "Chưa có số tiền nào thay đổi. Hãy nhập số đúng cho dòng sai", không ghi sổ.
3. 4b. Phần chênh không cân đối Nợ Có: hiện "Phần chênh lệch chưa cân, lệch 200.000. Hãy sửa số đúng của các dòng", không ghi sổ (QT-03).
4. 5a. Thiếu lý do, kỳ đã khóa, năm đã phát hành, thiếu tệp hoặc sai sót trọng yếu: xử lý như ngoại lệ 5a đến 5e của luồng đảo bút toán.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.5c Dữ liệu nhập khi đảo, điều chỉnh**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Bút toán gốc | Cố định theo bút toán đang sửa | Có | Hệ thống điền | BT-2027-00002 |
| 2 | Dạng điều chỉnh của cách A | Đảo bút toán, hoặc Điều chỉnh chênh lệch. | Có | Danh sách cố định | Điều chỉnh chênh lệch |
| 3 | Ngày hạch toán | Thuộc kỳ đang mở (QT-24) | Có | Ngày dd/mm/yyyy | 20/01/2027 |
| 4 | Lý do điều chỉnh | Vì sao bút toán gốc sai | Có | Văn bản | Hóa đơn thực tế 35.200.000 |
| 5 | Số tiền đúng | Chỉ dùng cho điều chỉnh chênh lệch. Nhập theo từng dòng. | Với điều chỉnh chênh lệch | Số tiền đồng, không có phần thập phân | 32.000.000 |
| 6 | **Tệp đính kèm** | **Chứng từ** làm căn cứ điều chỉnh (QT-11) | Tùy loại chứng từ | PDF, ảnh, Excel | hoa-don-thue-01-2027.pdf |

**Biểu đồ hoạt động: Sửa bút toán đã ghi sổ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Sửa trên bút toán Đã ghi sổ]
    B --> B1[Hệ thống kiểm tra điều kiện của cách B]
    B1 --> C{Cách B đủ mọi điều kiện?}
    C -- Không --> C1[Hộp thoại hiện hai cách, cách B bị mờ kèm lý do]
    C -- Có --> C2[Hộp thoại hiện hai cách, cả hai chọn được]
    C1 --> D[Người dùng chọn cách A, ghi điều chỉnh]
    C2 --> E{Người dùng chọn cách nào?}
    E -- Cách A --> D
    E -- Cách B --> F[Nhập lý do, lưu bản chụp, bút toán về Nháp, trừ lại số dư]
    F --> G{Sửa rồi ghi sổ lại?}
    G -- Có --> H[Ghi sổ lại, giữ số bút toán và số chứng từ cũ]
    G -- Không --> I[Hủy bút toán, giữ số, hiện ở bảng kê bút toán đã hủy]
    D --> J{Chỉ sai số tiền?}
    J -- Có --> K[Ghi sổ bút toán điều chỉnh chênh lệch]
    J -- Không --> L[Ghi sổ bút toán đảo, bút toán gốc thành Đã bị đảo]
    L --> M[Lập lại bút toán đúng nếu cần]
    H --> Z([Kết thúc])
    I --> Z
    K --> Z
    M --> Z
```

