# FIN-02 UC 4.4 Khóa và mở lại kỳ kế toán

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Khóa và mở lại kỳ kế toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khóa và mở lại kỳ kế toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khóa kỳ theo thứ tự khi kỳ đủ điều kiện, để số đã khóa không bị thay đổi. Kế toán trưởng, Tổng giám đốc Hoàn Long, Giám đốc Mindra cần mở lại kỳ đã khóa sau cùng kèm lý do. Mục đích: sửa được sổ khi chứng từ về muộn mà vẫn lưu vết, và Tổng giám đốc biết ngay khi sổ bị đổi. |
| Tác nhân | Người có **quyền Khóa kỳ**: **khóa kỳ**. Người có **quyền Mở lại kỳ** trên FIN-02 FIN_Danh muc ke toan tại công ty: **mở lại kỳ** (QT-67). Người có **quyền** Xem: xem lịch sử, kiểm tra sổ. Tổng giám đốc: nhận **thông báo kiểm soát**, xác nhận mở lại kỳ của năm đã phát hành **báo cáo tài chính**. |
| Mô tả ngắn | Người dùng khóa một kỳ để khóa **sổ kế toán** của kỳ đó. Khi cần điều chỉnh số liệu trên sổ kế toán, người dùng **mở lại kỳ** đã khóa sau cùng. Mỗi lần khóa hay mở lại, hệ thống đều lưu lịch sử và báo cho Tổng giám đốc. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Công ty đã có **năm tài chính** và kỳ (4.3). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, đang ở danh sách kỳ của một **năm tài chính**. Người có quyền Xem mở được danh sách kỳ, bấm "Lịch sử" và "Kiểm tra sổ". Nút "Khóa kỳ" chỉ hiện với người có quyền Khóa kỳ. Nút "Mở lại kỳ" chỉ hiện với người có quyền Mở lại kỳ. |
| Quy tắc áp dụng | QT-14.1, QT-17 đến QT-23, QT-62, QT-63, QT-66, QT-67, QT-74, QT-83 đến QT-87 |
| Kết quả | Kỳ đổi trạng thái. Có thêm một dòng **lịch sử khóa kỳ**. |
| Kết quả khi thất bại | Kỳ giữ nguyên trạng thái, không có dòng lịch sử mới. Hệ thống hiện các điều kiện chưa đạt. Đề nghị mở lại bị từ chối hoặc không còn hiệu lực thì kỳ vẫn Đã khóa. |

**Wireframe: Danh sách kỳ và hộp thoại xác nhận Khóa kỳ**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Danh sách kỳ của năm tài chính 2027 <b class="wf-n">1</b></h4>
      <small>Danh mục › Năm và kỳ › 2027</small>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Số thứ tự</th><th>Ngày bắt đầu</th><th>Ngày kết thúc</th><th>Trạng thái</th><th>Người khóa</th><th>Thời điểm khóa</th><th></th></tr>
      </thead>
      <tbody>
        <tr><td class="num">10</td><td>01/10/2027</td><td>31/10/2027</td><td><span class="wf-chip off">Đã khóa</span></td><td>Kế toán trưởng</td><td>06/11/2027 17:10</td><td><button class="wf-b">Lịch sử</button> <button class="wf-b">Kiểm tra sổ</button></td></tr>
        <tr><td class="num">11</td><td>01/11/2027</td><td>30/11/2027</td><td><span class="wf-chip off">Đã khóa</span></td><td>Kế toán trưởng</td><td>07/12/2027 16:45</td><td><button class="wf-b">Mở lại kỳ</button> <button class="wf-b">Lịch sử</button> <button class="wf-b">Kiểm tra sổ</button></td></tr>
        <tr class="sel"><td class="num">12</td><td>01/12/2027</td><td>31/12/2027</td><td><span class="wf-chip on">Đang mở</span></td><td></td><td></td><td><button class="wf-b danger">Khóa kỳ</button> <b class="wf-n">2</b> <button class="wf-b">Lịch sử</button></td></tr>
      </tbody>
    </table>
    <div class="wf-more">… và 9 kỳ khác, từ kỳ 1 đến kỳ 9, đều Đã khóa</div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Khóa kỳ <b class="wf-n">4</b></h5>
  <p>Khóa kỳ 12/2027 của Hoàn Long? Sau khi khóa không ghi sổ được vào kỳ này</p>
  <div class="wf-form">
    <div class="wf-f"><label>Kỳ kế toán <i>*</i></label><span class="wf-in ro">Kỳ 12/2027</span></div>
    <div class="wf-f"><label>Thao tác <i>*</i></label><span class="wf-in ro">Khóa kỳ</span></div>
    <div class="wf-f full"><label>Điều kiện khóa <b class="wf-n">3</b></label>
      <table class="wf-t">
        <tbody>
          <tr><td>(a) Mọi kỳ trước đã khóa</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(b) Không còn bút toán nháp trong kỳ</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(c) Không còn bút toán đã bỏ ghi sổ chưa ghi lại hoặc hủy</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(d) Đối soát số dư vừa chạy: 0 dòng lệch</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(e) Đợt số dư đầu kỳ đã xác nhận (chỉ kỳ đầu tiên dùng Finny)</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(f) Đã khai báo Kế toán trưởng</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(g) Báo cáo ngoại lệ kỳ 12/2027 đã được xác nhận đã xem</td><td><span class="wf-chip on">Đạt</span></td></tr>
          <tr><td>(h) Không có sự cố sửa dữ liệu chưa giải quyết</td><td><span class="wf-chip on">Đạt</span></td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-f full"><label>Lý do</label><span class="wf-in area ph">Nhập ghi chú nếu cần</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger">Khóa kỳ</button></div>
</div>
<div class="wf-dlg">
  <h5>Khóa kỳ: còn điều kiện chưa đạt <b class="wf-n">3i</b></h5>
  <p>Kỳ 12/2027 của Hoàn Long chưa khóa được</p>
  <table class="wf-t">
    <tbody>
      <tr><td>(a) Mọi kỳ trước đã khóa</td><td><span class="wf-chip on">Đạt</span></td><td></td></tr>
      <tr><td>(b) Không còn bút toán nháp trong kỳ</td><td><span class="wf-chip warn">Chưa đạt</span></td><td>Kỳ 12/2027 còn 3 bút toán nháp. Hãy ghi sổ hoặc xóa các bút toán nháp rồi khóa kỳ · <u>Mở danh sách bút toán</u></td></tr>
      <tr><td>(g) Báo cáo ngoại lệ kỳ 12/2027 đã được xác nhận đã xem</td><td><span class="wf-chip warn">Chưa đạt</span></td><td>Báo cáo ngoại lệ kỳ 12/2027 của Hoàn Long chưa được Tổng giám đốc xác nhận đã xem. Hãy nhờ Tổng giám đốc xác nhận rồi khóa kỳ</td></tr>
    </tbody>
  </table>
  <div class="wf-more">… và 5 điều kiện khác, đều Đạt</div>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b danger off">Khóa kỳ</button></div>
</div>
<div class="wf-dlg">
  <h5>Mở lại kỳ</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Kỳ kế toán <i>*</i></label><span class="wf-in ro">Kỳ 11/2027</span></div>
    <div class="wf-f full"><label>Lý do <i>*</i></label><span class="wf-in area ph">Nêu số bút toán cần sửa, không ghi số tiền.</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Mở lại kỳ</button></div>
</div>
<p class="wf-cap">Trạng thái: bước 4, ngày 15/01/2028 Kế toán trưởng khóa kỳ 12/2027 của Hoàn Long; lượt đối soát chạy lúc bấm không có dòng lệch, tám điều kiện khóa đã đạt. Hộp thoại thứ hai là trường hợp 3i, còn điều kiện chưa đạt nên nút "Khóa kỳ" mờ. Hộp thoại thứ ba mở khi bấm "Mở lại kỳ"; nút này chỉ có ở kỳ đã khóa sau cùng (kỳ 11). Kỳ có đề nghị mở lại đang chờ thì cột Trạng thái có thêm nhãn "Đang chờ Tổng giám đốc xác nhận mở lại". Nút "Kiểm tra sổ" chỉ có ở kỳ Đã khóa.</p>
```

**Luồng chính (khóa kỳ)**

1. Hệ thống hiện danh sách kỳ của năm: số thứ tự, ngày bắt đầu, ngày kết thúc, trạng thái, người khóa, thời điểm khóa. Kỳ có đề nghị mở lại đang chờ thì có nhãn "Đang chờ Tổng giám đốc xác nhận mở lại".
2. Người dùng có quyền Khóa kỳ bấm "Khóa kỳ" ở một kỳ Đang mở.
3. Hệ thống chạy ngay một lượt **đối soát số dư** cho công ty (FIN-13 QT-55). Sau đó hệ thống kiểm tra tám điều kiện khóa kỳ theo thứ tự dưới đây. Kỳ phải thỏa cả tám điều kiện (QT-66):
   - (a) mọi kỳ trước đã khóa (QT-18);
   - (b) không còn **bút toán nháp** có ngày **hạch toán** trong kỳ;
   - (c) không còn **bút toán** đã **bỏ ghi sổ** mà chưa ghi lại hoặc hủy (QT-19);
   - (d) lượt **đối soát số dư** vừa chạy ở bước này đã xong và không có dòng lệch chưa xử lý;
   - (e) với **kỳ đầu tiên dùng Finny**, **đợt số dư đầu kỳ** đã được Tổng giám đốc xác nhận;
   - (f) công ty đã khai báo **Kế toán trưởng**;
   - (g) **báo cáo ngoại lệ hằng tháng** của chính kỳ đang khóa đã được Tổng giám đốc xác nhận đã xem, kể cả kỳ đầu tiên dùng Finny. Xác nhận đã xem của kỳ vẫn giữ khi kỳ được mở lại rồi khóa lại. Việc mở lại và các bút toán thêm vào nằm trong báo cáo ngoại lệ của tháng thao tác (QT-85 b);
   - (h) công ty không có sự cố sửa dữ liệu chưa giải quyết, tức Đang mở hoặc Đã kết luận (FIN-21 QT-33.1).
4. Hệ thống hỏi xác nhận "Khóa kỳ 12/2027 của Hoàn Long? Sau khi khóa không ghi sổ được vào kỳ này". Hộp thoại liệt kê tám điều kiện, mỗi dòng có dấu Đạt. Người dùng nhập lý do nếu cần, bấm "Khóa kỳ".
5. Hệ thống chuyển kỳ sang Đã khóa, ghi người khóa và thời điểm khóa. Hệ thống tính **mã kiểm tra sổ** của kỳ từ mọi bút toán đã có số của kỳ, nối với mã của kỳ liền trước (QT-22). Kỳ là kỳ cuối của một chu kỳ đánh số thì hệ thống đóng các dãy **số chứng từ** của chu kỳ đó (QT-74).
6. Hệ thống ghi một dòng lịch sử với thao tác **Khóa kỳ** kèm mã kiểm tra sổ. Hệ thống ghi nhật ký với hành động Khóa kỳ. Hệ thống gửi thông báo kiểm soát kèm mã kiểm tra sổ cho Tổng giám đốc (QT-84). Màn hình hiện "Đã khóa kỳ 12/2027 của Hoàn Long". Mã mới khác mã của lần khóa trước thì thông báo kèm danh sách bút toán được thêm, sửa, hủy giữa hai lần khóa (QT-22). Mọi kỳ của năm đã khóa thì năm chuyển sang Đã khóa (QT-23).

**Luồng mở lại kỳ**

1. Người có quyền Mở lại kỳ trên FIN-02 tại công ty bấm "Mở lại kỳ" ở một kỳ Đã khóa (QT-67). Ví dụ ở Hoàn Long, người đó là Kế toán trưởng hoặc Tổng giám đốc Hoàn Long. Nút "Mở lại kỳ" chỉ hiện ở kỳ đã khóa sau cùng; ngoại lệ 2a chỉ xảy ra khi gọi thẳng chức năng.
2. Hệ thống kiểm tra kỳ thỏa cả hai điều kiện (QT-20.1):
   - là kỳ đã khóa sau cùng của công ty;
   - không phải kỳ trước kỳ đầu tiên dùng Finny.
3. Hệ thống mở hộp thoại "Mở lại kỳ". Người dùng nhập lý do, nêu số bút toán cần sửa, không ghi số tiền, rồi bấm "Mở lại kỳ".
4. Hệ thống chuyển kỳ về Đang mở. Hệ thống xóa người khóa, thời điểm khóa và mã kiểm tra sổ ở kỳ; mã cũ vẫn còn trong lịch sử (QT-22). Các dãy số chứng từ đã đóng khi khóa kỳ này được mở lại (QT-74).
5. Hệ thống ghi một dòng lịch sử với thao tác Mở lại kỳ kèm lý do, ghi nhật ký với hành động Mở lại. Hệ thống gửi ngay thông báo kiểm soát cho Tổng giám đốc kèm kỳ và người mở, và cho người nhận thêm ở QT-84 f. Lý do chỉ xem trong Finny (QT-84 d). Màn hình hiện "Đã mở lại kỳ 12/2027 của Hoàn Long". Năm đang Đã khóa thì trở về Đang mở.
6. Kế toán trưởng đứng tên nhận tin Lark khi người mở là người khác: "Kỳ 12/2027 của Hoàn Long vừa được Tổng giám đốc Hoàn Long mở lại. Lý do: xem trên Finny. Hãy sửa và khóa lại trước 20/01/2028". Tin không nêu số tiền (FIN-04 QT-22).

**Luồng xem lịch sử và kiểm tra sổ**

1. Người có **quyền** Xem bấm "Lịch sử" ở một kỳ. Hệ thống hiện các lần khóa, mở lại, mới nhất ở trên. Mỗi lần có thao tác, người làm, thời điểm, lý do, mã kiểm tra sổ.
2. Lần khóa có mã kiểm tra sổ khác lần khóa liền trước được gắn nhãn "Sổ đã thay đổi so với lần khóa trước".
3. Ở một kỳ Đã khóa, người dùng bấm "Kiểm tra sổ". Hệ thống tính lại mã kiểm tra sổ từ các bút toán đang có của kỳ, rồi so với mã đã lưu (QT-22).
4. Hai mã trùng nhau: hệ thống hiện "Sổ kỳ 12/2027 khớp với lúc khóa". Kỳ đã lấy mốc mới sau sự cố (QT-22 i) thì hệ thống hiện "Sổ kỳ 03/2027 khớp với mốc ngày 20/05/2027. Sổ kỳ này đã được sửa ngoài Finny, sự cố mở ngày 12/05/2027 đã giải quyết".

**Luồng ngoại lệ**

Khóa kỳ:

- Khóa, bước 3a. Còn kỳ trước đang mở: hệ thống không khóa, hiện "Chưa khóa được kỳ 02/2027: kỳ 01/2027 còn đang mở. Hãy khóa các kỳ trước".
- Khóa, bước 3b. Còn bút toán nháp có **ngày hạch toán** trong kỳ: hệ thống không khóa (QT-66). Hệ thống hiện "Kỳ 12/2027 còn 3 bút toán nháp. Hãy ghi sổ hoặc xóa các bút toán nháp rồi khóa kỳ", kèm liên kết tới danh sách bút toán.
- Khóa, bước 3c. Còn bút toán đã bỏ ghi sổ mà chưa ghi lại hoặc hủy: hệ thống không khóa (QT-19). Hệ thống hiện "Kỳ 12/2027 còn 2 bút toán đã bỏ ghi sổ chưa ghi lại hoặc hủy. Hãy ghi sổ lại hoặc hủy các bút toán này rồi khóa kỳ", kèm liên kết tới danh sách bút toán.
- Khóa, bước 3d. Lượt đối soát vừa chạy có dòng lệch chưa xử lý: hệ thống không khóa (QT-66). Hệ thống hiện "Đối soát số dư của Hoàn Long vừa chạy có 1 dòng lệch chưa xử lý. Hãy xử lý các dòng lệch rồi khóa kỳ", kèm liên kết tới kết quả đối soát. Lệch do hệ thống thì Kế toán trưởng chạy "Tính lại số dư từ sổ" ở FIN-13. Lượt đối soát chạy lỗi: hệ thống không khóa, hiện "Đối soát số dư chưa chạy xong nên chưa khóa được kỳ 12/2027. Hãy bấm Khóa kỳ lại sau ít phút".
- Khóa, bước 3e. Kỳ là kỳ đầu tiên công ty dùng Finny, mà đợt số dư đầu kỳ chưa được Tổng giám đốc xác nhận: hệ thống không khóa (QT-66). Hệ thống hiện "Đợt số dư đầu kỳ của Mindra chưa được xác nhận. Hãy hoàn tất xác nhận số dư đầu kỳ rồi khóa kỳ 01/2027".
- Khóa, bước 3f. Công ty chưa khai báo Kế toán trưởng: hệ thống không khóa, hiện "Mindra chưa khai báo kế toán trưởng. Hãy khai báo ở thông tin pháp nhân rồi khóa kỳ" (QT-66).
- Khóa, bước 3g. Báo cáo ngoại lệ hằng tháng của kỳ đang khóa chưa được Tổng giám đốc xác nhận đã xem: hệ thống không khóa (QT-66, QT-85). Hệ thống hiện "Báo cáo ngoại lệ kỳ 12/2027 của Hoàn Long chưa được Tổng giám đốc xác nhận đã xem. Hãy nhờ Tổng giám đốc xác nhận rồi khóa kỳ".
- Khóa, bước 3h. Công ty có sự cố sửa dữ liệu chưa giải quyết: hệ thống không khóa (QT-66 h). Hệ thống hiện "Mindra đang có sự cố sửa dữ liệu chưa giải quyết. Hãy chờ Tổng giám đốc xác nhận kết luận rồi khóa kỳ".
- Khóa, bước 3i. Còn điều kiện chưa đạt: hệ thống không khóa. Hộp thoại hiện đủ tám điều kiện, mỗi dòng có dấu Đạt hoặc Chưa đạt. Dòng chưa đạt kèm câu báo của bước 3a đến 3h và liên kết tới nơi xử lý. Nút "Khóa kỳ" mờ khi còn dòng chưa đạt.
- Khóa, bước 4a. Khóa kỳ này làm một đề nghị mở lại đang chờ mất hiệu lực (QT-20.3 c). Hộp thoại xác nhận hiện "Kỳ 12/2027 đang có đề nghị mở lại chờ Tổng giám đốc xác nhận. Khóa kỳ 01/2028 sẽ làm đề nghị đó hết hiệu lực. Vẫn khóa?". Người dùng xác nhận thì hệ thống khóa kỳ và chuyển đề nghị sang Hết hiệu lực. Hệ thống gửi tin Lark cho người đề nghị và Tổng giám đốc.
- Khóa, bước 5a. Lỗi giữa chừng: hệ thống hủy toàn bộ thao tác, kỳ vẫn Đang mở. Hệ thống hiện "Khóa kỳ không thành công, dữ liệu chưa thay đổi. Hãy thử lại".
- Khóa, quá hạn. Đến **hạn khóa kỳ** mà kỳ chưa khóa: mỗi tuần hệ thống gửi thông báo kiểm soát cho Tổng giám đốc (QT-86). Thông báo kèm số ngày quá hạn và các điều kiện khóa chưa đạt.

Mở lại kỳ:

- Mở lại, bước 1a. Người dùng không có quyền Mở lại kỳ trên FIN-02 tại công ty: không thấy nút "Mở lại kỳ". Không có quyền nghĩa là người dùng không giữ **vai trò** nào đang bật ô quyền Mở lại. Gọi thẳng chức năng thì hệ thống từ chối, hiện "Bạn không có quyền mở lại kỳ tại Mindra. Hãy liên hệ quản trị viên" (QT-67), và ghi một dòng nhật ký Bị từ chối (FIN-01 QT-34h).
- Mở lại, bước 2a. Còn kỳ sau đang Đã khóa: hệ thống không mở, hiện "Chỉ mở lại được kỳ đã khóa sau cùng. Hãy mở lại kỳ 12/2027 trước".
- Mở lại, bước 2b. Kỳ nằm trước kỳ đầu tiên dùng Finny: không có nút "Mở lại kỳ" (QT-14.1, QT-20.1). Gọi thẳng chức năng thì hệ thống từ chối, không mở. Hệ thống hiện "Kỳ 06/2027 nằm trước kỳ đầu tiên dùng Finny nên không mở lại được".
- Mở lại, bước 3a. Để trống lý do: hệ thống không mở, hiện "Chưa nhập lý do mở lại kỳ. Hãy nhập lý do, nêu rõ bút toán cần sửa".
- Mở lại, bước 4a. Kỳ thuộc năm đã điền ngày phát hành báo cáo tài chính năm, và người mở không giữ vai trò Tổng giám đốc: thỏa cả hai điều kiện này. Ví dụ người mở là Kế toán trưởng. Khi đó hệ thống lưu đề nghị mở lại ở trạng thái Chờ xác nhận, hiện "Đã gửi Tổng giám đốc xác nhận việc mở lại kỳ 12/2027". Kỳ vẫn Đã khóa cho tới khi Tổng giám đốc xác nhận (QT-20.2, QT-83). Tổng giám đốc từ chối thì kỳ giữ Đã khóa. Người mở là Tổng giám đốc thì không cần bước này.
- Mở lại, bước 4b. Khi Tổng giám đốc bấm xác nhận, điều kiện mở lại không còn đúng: hệ thống không mở lại, kỳ vẫn Đã khóa (QT-20.3). Ví dụ kỳ sau đã được khóa, hoặc Kế toán trưởng không còn quyền Mở lại kỳ. Hệ thống hiện "Đề nghị mở lại kỳ 12/2027 không còn hiệu lực vì kỳ 01/2028 đã khóa. Hãy từ chối đề nghị này".

Xem lịch sử và kiểm tra sổ:

- Kiểm tra sổ, bước 4a. Hai mã khác nhau: hệ thống xử lý như lần kiểm hằng đêm thấy lệch (FIN-13 QT-31 f, FIN-21 QT-33.1 a). Công ty chưa có sự cố chưa giải quyết cùng loại kiểm thì hệ thống mở sự cố sửa dữ liệu (FIN-21 QT-33.1 a). Hệ thống gửi thông báo kiểm soát nêu kỳ và người bấm (QT-84). Hệ thống ghi nhật ký. Đã có sự cố như vậy thì không mở thêm, không gửi lại thông báo. Màn hình hiện "Sổ kỳ 12/2027 đã bị thay đổi sau khi khóa: mã kiểm tra sổ không khớp. Hệ thống đã mở sự cố và báo Tổng giám đốc".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kỳ 12/2027 của Hoàn Long Đã khóa, kỳ 01/2028 đang mở. | Ghi sổ, hoặc sửa một bút toán có ngày hạch toán 20/12/2027. Sau đó đảo bút toán 20/12/2027 với ngày hạch toán 05/01/2028. | Ghi sổ, sửa: hệ thống không cho làm (QT-17). Đảo với ngày hạch toán 05/01/2028: được (QT-17 b). |
| 2 | Kỳ 01/2027 là kỳ đầu tiên Mindra dùng Finny. Các điều kiện khác đã đạt. Giám đốc Mindra chưa xác nhận đã xem báo cáo ngoại lệ tháng 01/2027. | Kế toán trưởng khóa kỳ 01/2027. | Không khóa. Hệ thống hiện "Báo cáo ngoại lệ kỳ 01/2027 của Mindra chưa được Tổng giám đốc xác nhận đã xem. Hãy nhờ Tổng giám đốc xác nhận rồi khóa kỳ" (QT-66 g). |
| 3 | Trưởng bộ phận nhân sự giữ vai trò Nhân sự và Quản lý ở Hoàn Long. | Mở danh sách kỳ của Hoàn Long. | Không thấy nút "Khóa kỳ". |
| 4 | Tổng giám đốc Hoàn Long giữ vai trò Tổng giám đốc ở Hoàn Long. | Mở danh sách kỳ, mở lại kỳ 12/2027 và nhập lý do. | Kỳ về Đang mở. Không thấy nút "Khóa kỳ", không sửa được danh mục. |
| 5 | Lịch sử khóa kỳ đã có dòng. | Một người dùng bất kỳ tìm cách sửa hoặc xóa một dòng lịch sử. | Không có thao tác nào cho phép (QT-21). |
| 6 | Năm 2027 đã điền ngày phát hành 28/03/2028. Đề nghị mở lại kỳ 12/2027 của Hoàn Long đang Chờ xác nhận. | Tổng giám đốc Hoàn Long xác nhận, hoặc từ chối. | Xác nhận: kỳ về Đang mở. Từ chối: kỳ giữ Đã khóa. Cả hai trường hợp, Kế toán trưởng nhận tin Lark về kết quả. Kiểm cùng FIN-21 FIN_Nhat ky va kiem toan. |
| 7 | Như dòng 6. | Kế toán trưởng rút đề nghị. | Đề nghị chuyển sang Đã rút, kỳ giữ Đã khóa. Kiểm cùng FIN-21. |
| 8 | Ma trận quyền ở FIN-01. | Quản trị viên tìm cách bật ô Mở lại ở hàng FIN-02 cho vai trò Quản trị, rồi cho vai trò Kế toán. | Ô của vai trò Quản trị bị khóa, không bật được. Bật cho vai trò Kế toán thì được; người giữ vai trò Kế toán từ đó thấy nút "Mở lại kỳ". Kiểm cùng FIN-01. |
| 9 | Một vai trò chỉ được bật ô Mở lại ở hàng FIN-13, không bật ở hàng FIN-02. | Người giữ vai trò đó mở danh sách kỳ. | Không thấy nút "Mở lại kỳ" (QT-67). Kiểm cùng FIN-01, FIN-13. |
| 10 | Báo cáo ngoại lệ tháng 03/2027 của Hoàn Long đã được xác nhận đã xem ngày 08/04/2027. Ngày 10/05/2027 kỳ 03/2027 được mở lại, ghi thêm một bút toán. | Kế toán trưởng khóa lại kỳ 03/2027. | Khóa được, không cần xác nhận lại báo cáo tháng 03/2027. Việc mở lại và bút toán thêm nằm trong báo cáo ngoại lệ tháng 05/2027 (QT-85 b). |
| 11 | Giám đốc Mindra giữ quyền Mở lại kỳ ở Mindra. | Giám đốc Mindra mở lại kỳ 09/2027 của Mindra. | Thông báo kiểm soát gửi thêm Tổng giám đốc Hoàn Long và Kế toán trưởng đứng tên của Mindra. Kế toán trưởng nhận thêm tin Lark nhắc khóa lại (QT-84 f). |
| 12 | Người chỉ có quyền Xem ở Hoàn Long. | Mở danh sách kỳ năm 2027, bấm "Lịch sử" và "Kiểm tra sổ" ở kỳ 11/2027. | Xem được lịch sử, kiểm tra sổ được. Không thấy nút "Khóa kỳ", "Mở lại kỳ". |

**Bảng 4.4 Dữ liệu nhập khi khóa và mở lại kỳ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | **Kỳ kế toán** | Cố định theo dòng đang thao tác | Chữ, dạng tháng/năm, chỉ xem | Có | Kỳ 12/2027 |
| 2 | Thao tác | Khóa kỳ hoặc Mở lại kỳ, theo nút đã bấm | Chữ, chỉ xem | Có | Mở lại kỳ |
| 3 | Lý do | Bắt buộc khi mở lại kỳ. Chữ nhắc trong ô: "Nêu số bút toán cần sửa, không ghi số tiền." Không bắt buộc khi khóa | Chữ, nhiều dòng | Tùy trường 2 | Bổ sung hóa đơn tiền điện tháng 12/2027 về muộn |

**Biểu đồ hoạt động: Khóa kỳ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Khóa kỳ]
    B --> B1[Chạy ngay một lượt đối soát số dư]
    B1 --> C{Mọi kỳ trước đã khóa?}
    C -- Không --> D[Báo kỳ trước còn đang mở] --> Z([Kết thúc, không đổi gì])
    C -- Có --> E{Còn bút toán nháp hoặc bút toán bỏ ghi sổ chưa xử lý?}
    E -- Có --> F[Báo số bút toán cần xử lý] --> Z
    E -- Không --> E1{Lượt đối soát vừa chạy lỗi hoặc còn dòng lệch?}
    E1 -- Có --> F1[Báo số dòng lệch cần xử lý] --> Z
    E1 -- Không --> E2{Kỳ đầu tiên mà số dư đầu kỳ chưa xác nhận?}
    E2 -- Có --> F2[Báo phải xác nhận số dư đầu kỳ] --> Z
    E2 -- Không --> E3{Pháp nhân đã có kế toán trưởng?}
    E3 -- Không --> F3[Báo phải khai báo kế toán trưởng] --> Z
    E3 -- Có --> E5{Báo cáo ngoại lệ của kỳ này đã được Tổng giám đốc xác nhận đã xem?}
    E5 -- Không --> F5[Báo chờ Tổng giám đốc xác nhận báo cáo ngoại lệ] --> Z
    E5 -- Có --> G{Xác nhận khóa?}
    G -- Không --> Z
    G -- Có --> H[Chuyển kỳ sang Đã khóa, ghi người khóa và thời điểm]
    H --> I[Tính mã kiểm tra sổ của kỳ, nối với mã của kỳ trước]
    I --> I1[Đóng dãy số chứng từ nếu là kỳ cuối của chu kỳ đánh số]
    I1 --> J[Ghi lịch sử khóa kỳ và nhật ký, gửi mã kiểm tra sổ cho Tổng giám đốc]
    J --> K{Mọi kỳ của năm đã khóa?}
    K -- Có --> L[Chuyển năm sang Đã khóa] --> M([Kết thúc])
    K -- Không --> M
```

**Biểu đồ hoạt động: Mở lại kỳ**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Mở lại kỳ]
    B --> B1{Có quyền Mở lại kỳ trên FIN-02 tại pháp nhân?}
    B1 -- Không --> B2[Từ chối, báo không có quyền mở lại kỳ] --> Z
    B1 -- Có --> C{Là kỳ đã khóa sau cùng?}
    C -- Không --> D[Báo phải mở lại kỳ sau trước] --> Z([Kết thúc, không đổi gì])
    C -- Có --> E[Người dùng nhập lý do]
    E --> F{Có lý do?}
    F -- Không --> G[Báo thiếu lý do] --> E
    F -- Có --> F1{Năm đã phát hành báo cáo tài chính và người mở không phải Tổng giám đốc?}
    F1 -- Có --> F2[Gửi Tổng giám đốc xác nhận, kỳ vẫn Đã khóa] --> F3{Tổng giám đốc xác nhận?}
    F3 -- Không --> Z
    F3 -- Có --> F4{Điều kiện mở lại vẫn đúng?}
    F4 -- Không --> F5[Báo đề nghị không còn hiệu lực, kỳ vẫn Đã khóa] --> Z
    F4 -- Có --> H
    F1 -- Không --> H[Chuyển kỳ về Đang mở, xóa mã kiểm tra sổ ở kỳ, mở lại dãy số chứng từ đã đóng]
    H --> I[Ghi lịch sử mở lại kèm lý do, ghi nhật ký, báo ngay cho Tổng giám đốc]
    I --> J[Chuyển năm về Đang mở nếu năm đang Đã khóa] --> K([Kết thúc])
```

