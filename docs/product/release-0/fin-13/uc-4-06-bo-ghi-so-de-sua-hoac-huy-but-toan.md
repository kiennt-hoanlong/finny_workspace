# FIN-13 UC 4.6 Bỏ ghi sổ để sửa hoặc hủy bút toán

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Bỏ ghi sổ để sửa hoặc hủy bút toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Bỏ ghi sổ để sửa hoặc hủy bút toán |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần bỏ ghi sổ để sửa sai sót vừa ghi hoặc hủy bút toán. Nội dung cũ và lý do vẫn được lưu đủ. Tổng giám đốc cần được báo ngay mỗi lần bỏ ghi sổ hoặc hủy. |
| Tác nhân | Người có quyền **Bỏ ghi sổ** |
| Mô tả ngắn | Cách B trong hộp thoại "Chọn cách sửa". Doanh nghiệp cho phép và **bút toán** đủ điều kiện thì người dùng đưa bút toán đã **ghi sổ** về Nháp. Sau đó người dùng sửa rồi ghi sổ lại, hoặc hủy. Nội dung cũ, người làm và lý do được lưu lại đầy đủ. Ở Release 0, cách này thực tế chỉ dùng cho **bút toán lập tay**. |
| Điều kiện trước | Thỏa cả: <br>- Người dùng đã đăng nhập. <br>- **Pháp nhân** của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen). <br>- Bút toán ở trạng thái Đã ghi sổ. |
| Điều kiện kích hoạt | Bút toán đủ mọi điều kiện ở QT-25. Người dùng chọn cách B "Bỏ ghi sổ" trong hộp thoại "Chọn cách sửa" (4.5). |
| Quan hệ | Bao gồm: Lập bút toán nháp (4.2, luồng sửa), Ghi sổ bút toán (4.4). Lựa chọn còn lại trong cùng hộp thoại: cách A (4.5). |
| Quy tắc áp dụng | QT-08, QT-19, QT-25 đến QT-32, QT-60, QT-63, QT-64, QT-67, QT-69, QT-71 |
| Kết quả | Bút toán được ghi sổ lại với nội dung đúng, giữ **số bút toán** và **số chứng từ** cũ. Hoặc bút toán ở trạng thái Đã hủy. <br>Có thêm một dòng lịch sử bỏ ghi sổ. |
| Kết quả khi không thành công | Bút toán vẫn Đã ghi sổ. Không có dòng lịch sử bỏ ghi sổ mới, **số dư** không đổi. |

**Wireframe: Bút toán sau khi bỏ ghi sổ**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00003</h4>
      <small>Đã bỏ ghi sổ, chờ ghi lại hoặc hủy</small>
      <span class="wf-chip warn">Nháp</span>
      <span class="wf-actions"><button class="wf-b">Sửa</button> <b class="wf-n">5</b><button class="wf-b primary">Ghi sổ lại</button> <b class="wf-n">6</b><button class="wf-b danger">Hủy bút toán</button></span>
    </div>
    <div class="wf-kv">
      <div><span>Ngày hạch toán</span><b>15/01/2027</b></div>
      <div><span>Loại chứng từ</span><b>Phiếu kế toán</b></div>
      <div><span>Số chứng từ</span><b>PKT-2027-00003</b></div>
      <div><span>Số lần bỏ ghi sổ</span><b>1</b></div>
    </div>
    <h5 class="wf-sec">Các dòng Nợ Có</h5>
    <table class="wf-t">
      <thead>
        <tr><th>Tài khoản</th><th>Đối tác</th><th>Nguồn tiền</th><th>Số tiền Nợ</th><th>Số tiền Có</th></tr>
      </thead>
      <tbody>
        <tr><td>331</td><td>DT00125</td><td></td><td class="num">20.000.000</td><td></td></tr>
        <tr><td>112</td><td></td><td>Vietcombank Mindra</td><td></td><td class="num">20.000.000</td></tr>
        <tr><td colspan="3"><b>Tổng Nợ, tổng Có</b></td><td class="num"><b>20.000.000</b></td><td class="num"><b>20.000.000</b></td></tr>
      </tbody>
    </table>
    <h5 class="wf-sec">Lịch sử bỏ ghi sổ <b class="wf-n">3</b> <b class="wf-n">4</b></h5>
    <table class="wf-t">
      <thead>
        <tr><th>Lần</th><th>Người bỏ ghi</th><th>Thời điểm</th><th>Lý do</th><th>Kết quả</th></tr>
      </thead>
      <tbody>
        <tr><td>1</td><td>Kế toán trưởng</td><td>18/01/2027</td><td>Nhập sai số tiền ủy nhiệm chi</td><td>Đang ở nháp</td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 4 (bước 14 của ví dụ), bút toán về Nháp và giữ số; lý do nhập ở bước 3 hiện ở dòng lịch sử.</p>
<p class="wf-cap">Hình kế tiếp: Hộp thoại Bỏ ghi sổ.</p>
<div class="wf-dlg">
  <h5>Bỏ ghi sổ BT-2027-00003</h5>
  <p>Bút toán về Nháp, giữ số bút toán và số chứng từ. Số dư bị trừ lại cho tới khi ghi sổ lại. Tổng giám đốc nhận thông báo kiểm soát.</p>
  <div class="wf-f full"><label>Lý do <i>*</i></label><span class="wf-in area">Nhập sai số tiền ủy nhiệm chi</span></div>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger">Bỏ ghi sổ</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 3 của luồng chính, bước 14 của ví dụ.</p>
```

**Luồng chính**

1. Người dùng chọn cách B "Bỏ ghi sổ" trong hộp thoại "Chọn cách sửa" và bấm "Tiếp tục".
2. Hệ thống kiểm tra lại đủ các điều kiện ở QT-25.
3. Hệ thống mở hộp thoại "Bỏ ghi sổ" có ô Lý do bắt buộc, nút "Không" và nút đỏ "Bỏ ghi sổ". Người dùng nhập lý do, bấm "Bỏ ghi sổ". Bấm "Không" thì hộp thoại đóng, bút toán không đổi.
4. Hệ thống làm bốn việc trong một thao tác trọn vẹn (QT-27): <br>- Lưu một dòng lịch sử bỏ ghi sổ. Dòng này gồm **bản chụp** bút toán và các dòng, **mã kiểm tra bút toán** của lần ghi sổ bị bỏ, người làm, thời điểm, lý do. Kết quả của dòng là "Đang ở nháp". <br>- Chuyển bút toán về Nháp, giữ **số bút toán** và **số chứng từ**. <br>- Trừ lại phần **số dư** của bút toán. <br>- Tăng số lần bỏ ghi sổ thêm 1. <br>Lỗi giữa chừng thì bút toán vẫn Đã ghi sổ, số dư không đổi. Hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc (QT-71). Thông báo nêu người bỏ ghi, bút toán và lý do, không nêu số tiền.
5. Người có quyền Sửa sửa bút toán như luồng sửa ở 4.2. Việc sửa nằm trong giới hạn của QT-63 như sau. <br>- Ô **pháp nhân**, số bút toán, **loại chứng từ** và số chứng từ bị khóa. <br>- **Ngày chứng từ** chỉ đổi trong cùng chu kỳ đánh số. <br>- **Ngày hạch toán** mới phải thuộc một kỳ đang mở của cùng **năm tài chính**.
6. Người có quyền Ghi sổ bấm "Ghi sổ lại". Hệ thống kiểm tra như 4.4, kể cả lý do **ghi lùi ngày** (QT-69). Hệ thống giữ số bút toán và số chứng từ cũ, cộng số dư theo nội dung mới, lưu mã kiểm tra bút toán mới. Dòng lịch sử chuyển kết quả "Đã ghi sổ lại", ghi người và thời điểm ghi lại.

**Luồng hủy bút toán**

1. Sau bước 4 của luồng chính, người có quyền Bỏ ghi sổ bấm "Hủy bút toán".
2. Hệ thống hỏi xác nhận "Bút toán BT-2027-00003 sẽ bị hủy, giữ số và không thể hiện trên sổ. Thao tác này không hoàn tác được", với nút "Không" và nút đỏ "Hủy bút toán".
3. Người dùng xác nhận. Hệ thống chuyển bút toán sang Đã hủy, giữ nguyên số bút toán, số chứng từ và các dòng. Dòng lịch sử chuyển kết quả "Đã hủy", ghi người hủy và thời điểm hủy. Bút toán hiện ở **bảng kê bút toán đã hủy** (QT-28). Hệ thống gửi thông báo kiểm soát cho Tổng giám đốc (QT-71).

**Luồng ngoại lệ**

Một điều kiện của cách B có thể thay đổi giữa lúc mở hộp thoại và lúc bấm "Tiếp tục", ví dụ kỳ vừa bị khóa. Khi đó, ở bước 2 hệ thống hiện đúng câu lý do ở Bảng 4.5b và không bỏ ghi sổ. Hai dòng Bảng 4.5b về **loại bút toán** không đổi theo thời gian, nên không có ngoại lệ riêng ở bước 2.

1. 2a. Lựa chọn "Cho phép bỏ ghi sổ" vừa bị tắt: hiện "Doanh nghiệp không cho phép bỏ ghi sổ. Hãy sửa bằng ghi điều chỉnh".
2. 2b. Người dùng vừa bị gỡ quyền Bỏ ghi sổ ở **pháp nhân**: hiện "Không có quyền Bỏ ghi sổ ở pháp nhân này. Hãy sửa bằng ghi điều chỉnh".
3. 2c. Kỳ của bút toán vừa bị khóa: hiện "Kỳ 01/2027 đã khóa. Hãy mở lại kỳ trước khi bỏ ghi sổ". Người có **quyền Mở lại** trên FIN-02 FIN_Danh muc ke toan **mở lại kỳ** (FIN-02). Sau đó người dùng bấm "Sửa, đảo hoặc hủy" lần nữa thì cách B chọn được.
4. 2d. Năm của bút toán vừa được ghi ngày phát hành **báo cáo tài chính**: hiện "Năm 2027 đã phát hành báo cáo tài chính. Hãy sửa bằng ghi điều chỉnh".
5. 2e. Bút toán vừa có **bút toán đảo** hoặc **bút toán điều chỉnh chênh lệch** trỏ về: hiện "Bút toán đã có bút toán điều chỉnh. Hãy sửa bằng ghi điều chỉnh". Bút toán vừa có bút toán đảo hoặc điều chỉnh chênh lệch ở Nháp thì hiện "Bút toán đang có bút toán điều chỉnh chờ ghi sổ. Hãy ghi sổ hoặc xóa bút toán đó trước".
6. 2f. Bút toán vừa vào MISA (từ Release 3): hiện "Bút toán đã chuyển sang MISA. Hãy ghi bút toán đảo rồi ghi bút toán đúng". Bút toán còn chờ chuyển thì không bị chặn.
7. 2g. **Chứng từ nguồn** vừa có **chứng từ** khác dựa vào (từ Release 1): hiện câu nêu rõ chứng từ đang chặn. Ví dụ: "Phiếu chi đã được khớp với dòng sao kê ngày 20/01/2027. Hãy sửa bằng ghi điều chỉnh".
8. 3a. Thiếu lý do: hiện "Chưa có lý do bỏ ghi sổ. Hãy nhập lý do", không thực hiện.
9. 5a. Ngày hạch toán mới thuộc năm tài chính khác: hiện "Ngày hạch toán phải thuộc năm 2027. Hãy hủy bút toán này và lập bút toán mới nếu cần chuyển sang năm khác", không lưu (QT-63). Câu này ưu tiên hơn 4.2 ngoại lệ 9c khi ngày mới vừa thuộc năm khác vừa chưa thuộc kỳ nào.
10. 5b. Ngày hạch toán mới thuộc kỳ đã khóa của cùng năm, ví dụ kỳ 12/2027: hiện câu như 4.2 ngoại lệ 9b, không lưu (QT-63).
11. 5c. Ngày chứng từ mới thuộc chu kỳ đánh số khác: hiện "Ngày chứng từ phải thuộc cùng chu kỳ đánh số với số chứng từ PKT-2027-00003. Hãy chọn lại ngày chứng từ", không lưu (QT-63).
12. 6a. Người dùng **khóa kỳ** khi bút toán đang ở Nháp sau khi bỏ ghi: FIN-02 chặn việc khóa kỳ. Kỳ chỉ khóa được khi bút toán đã ghi sổ lại hoặc đã hủy (QT-30, QT-67).
13. 6b. Lựa chọn "Cho phép bỏ ghi sổ" bị tắt khi bút toán đang ở Nháp sau khi bỏ ghi: bút toán vẫn sửa, ghi sổ lại hoặc hủy được. Lựa chọn này chỉ chặn các lần bỏ ghi sổ mới.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | BT-2027-00003 của Mindra đang ở Nháp sau khi bỏ ghi sổ. | Giám đốc Mindra mở bút toán. | Không có nút "Sửa", "Ghi sổ lại", "Hủy bút toán" (QT-61 b). |
| 2 | Trong tháng 01/2027, Mindra có bốn việc: bỏ ghi sổ, đảo, điều chỉnh chênh lệch, mở lại đợt số dư đầu kỳ. | Hệ thống lập báo cáo ngoại lệ tháng 01/2027 ngày 01/02/2027. | Mục Sổ liệt kê đủ bốn việc này (QT-71 b). |
| 3 | Kỳ 01/2027 còn mở. Ngày 03/02/2027, Kế toán trưởng bỏ ghi sổ một bút toán có ngày hạch toán 20/01/2027. | Hệ thống lập báo cáo ngoại lệ tháng 01/2027 và tháng 02/2027. | Lần bỏ ghi sổ nằm trong báo cáo tháng 02/2027, không nằm trong báo cáo tháng 01/2027 (QT-71 b). |

