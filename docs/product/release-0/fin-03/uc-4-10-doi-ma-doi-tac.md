# FIN-03 UC 4.10 Đổi mã đối tác

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.10 Đổi mã đối tác

| Mục | Nội dung |
| --- | --- |
| Tên use case | Đổi mã đối tác |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần đổi mã một đối tác đã lưu cho khớp với hệ thống khác. Mã chỉ đổi khi duyệt đủ các bước, để không ai tự đổi mã một mình. |
| Tác nhân | Người có **quyền** Sửa: gửi yêu cầu, rút yêu cầu mình gửi. <br>**Kế toán trưởng**: duyệt bước kế toán trưởng. <br>**Tổng giám đốc**: duyệt bước Tổng giám đốc. <br>Hệ thống: báo người duyệt khi tới lượt, nhắc người duyệt. |
| Mô tả ngắn | Người dùng đề nghị đổi mã của một **đối tác** đã lưu, kể cả khi đối tác đã có **chứng từ**. Mã mới chỉ có hiệu lực khi duyệt xong các bước theo QT-24.2, QT-24.3. |
| Điều kiện kích hoạt | Người dùng bấm "Đổi mã" ở trang chi tiết đối tác. |
| Điều kiện trước | Người dùng đã đăng nhập. **Pháp nhân đang làm việc** đang hoạt động. Người gửi có quyền Sửa trên FIN-03 FIN_Danh ba doi tac tại công ty đó (QT-19). Đối tác không ở **trạng thái** Đã gộp và chưa có yêu cầu Chờ duyệt (QT-24.1). Yêu cầu thuộc công ty đang làm việc của người gửi. Người duyệt giữ đúng **vai trò** tại công ty đó (QT-24.2), mở yêu cầu từ bất kỳ công ty đang làm việc nào (QT-24.2 f). |
| Quy tắc áp dụng | QT-01, QT-02, QT-18, QT-19, QT-24, QT-25, QT-32 |
| Kết quả | Duyệt xong: đối tác mang mã mới, **mã cũ** được lưu và vẫn tìm ra; hệ thống nhắc đổi mã bên **MISA** đúng một lần. Bị từ chối: mã giữ nguyên. |
| Kết quả khi không thành công | Dữ liệu không hợp lệ: không tạo yêu cầu, hộp thoại giữ dữ liệu đã nhập. Yêu cầu bị từ chối: mã giữ nguyên, người gửi nhận tin Lark. Yêu cầu Đã rút: mã giữ nguyên. |

**Wireframe: Yêu cầu đổi mã: các bước duyệt, hộp thoại Đổi mã, yêu cầu đang chờ duyệt**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Yêu cầu đổi mã <span class="wf-chip on">Đã duyệt</span> <b class="wf-n">6</b><small>Công ty CP In Hoa Sen</small></h4>
    </div>
    <div class="wf-msg warn">Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200 <b class="wf-n">8</b></div>
    <div class="wf-kv">
      <div><span>Công ty của yêu cầu</span><b>Hoàn Long</b></div>
      <div><span>Mã cũ</span><b>DT00126</b></div>
      <div><span>Mã mới</span><b>DT00200</b></div>
      <div><span>Lý do</span><b>Khớp mã bên MISA</b></div>
      <div><span>Người gửi</span><b>Kế toán trưởng, 15/01/2027 09:00</b> <b class="wf-n">3</b></div>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Bước</th><th>Người làm</th><th>Kết quả</th><th>Thời điểm</th></tr>
      </thead>
      <tbody>
        <tr><td>Bước kế toán trưởng</td><td></td><td><span class="wf-chip off">Bỏ qua, người gửi giữ vai trò Kế toán trưởng</span> <b class="wf-n">4b</b></td><td></td></tr>
        <tr><td>Bước Tổng giám đốc</td><td>Tổng giám đốc Hoàn Long</td><td><span class="wf-chip on">Đã duyệt</span> <b class="wf-n">5</b></td><td>15/01/2027 14:00</td></tr>
      </tbody>
    </table>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 8, dữ liệu bước 14 và 15 của mục 5; Kế toán trưởng gửi nên bỏ bước kế toán trưởng; Tổng giám đốc Hoàn Long vừa duyệt bước cuối nên thấy lời nhắc đổi mã bên MISA.</p>
<p class="wf-cap"><b>Hộp thoại Đổi mã</b></p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>DT00126 Công ty CP In Hoa Sen <span class="wf-chip on">Đang dùng</span></h4></div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Đổi mã đối tác</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Mã hiện tại</label><span class="wf-in ro">DT00126</span></div>
    <div class="wf-f"><label>Mã mới <i>*</i></label><span class="wf-in">DT00200</span> <b class="wf-n">2</b></div>
    <div class="wf-f full"><label>Lý do <i>*</i></label><span class="wf-in">Khớp mã bên MISA</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button> <button class="wf-b primary">Gửi duyệt</button> <b class="wf-n">3</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 3, Kế toán trưởng đang làm việc ở Hoàn Long, chưa bấm Gửi duyệt (bước 14 của mục 5).</p>
<p class="wf-cap"><b>Yêu cầu đổi mã đang chờ duyệt</b></p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Yêu cầu đổi mã <span class="wf-chip">Chờ duyệt</span><small>Công ty CP In Hoa Sen</small></h4>
    </div>
    <div class="wf-kv">
      <div><span>Công ty của yêu cầu</span><b>Hoàn Long</b></div>
      <div><span>Mã cũ</span><b>DT00126</b></div>
      <div><span>Mã mới</span><b>DT00200</b></div>
      <div><span>Lý do</span><b>Khớp mã bên MISA</b></div>
      <div><span>Người gửi</span><b>Kế toán trưởng, 15/01/2027 09:00</b></div>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Bước</th><th>Người làm</th><th>Kết quả</th><th>Thời điểm</th></tr>
      </thead>
      <tbody>
        <tr><td>Bước kế toán trưởng</td><td></td><td><span class="wf-chip off">Bỏ qua, người gửi giữ vai trò Kế toán trưởng</span></td><td></td></tr>
        <tr class="sel"><td>Bước Tổng giám đốc</td><td></td><td><span class="wf-chip">Đang chờ</span></td><td></td></tr>
      </tbody>
    </table>
    <div class="wf-form">
      <div class="wf-f full"><label>Lý do từ chối</label><span class="wf-in"></span></div>
    </div>
    <div class="wf-foot"><button class="wf-b danger">Từ chối</button> <b class="wf-n">5a</b> <button class="wf-b primary">Duyệt</button> <b class="wf-n">5</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 5, Tổng giám đốc Hoàn Long mở yêu cầu từ tin Lark lúc 14:00 ngày 15/01/2027, chưa bấm. Người gửi mở cùng màn hình thì không thấy "Duyệt", "Từ chối" mà thấy nút "Rút yêu cầu" (3d).</p>
```

**Luồng chính**

1. Người có quyền Sửa mở trang chi tiết đối tác, bấm "Đổi mã".
2. Hệ thống mở hộp thoại gồm: Mã hiện tại (chỉ đọc), Mã mới, Lý do. Mã mới và Lý do bắt buộc.
3. Người dùng nhập mã mới, lý do, bấm "Gửi duyệt". Hệ thống kiểm tra (3a đến 3c), rồi tạo **yêu cầu đổi mã** ở trạng thái Chờ duyệt và xác định các bước cần duyệt một lần theo QT-24.3. Mã của đối tác chưa đổi. Trang chi tiết đối tác hiện "Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt". Hệ thống gửi tin Lark nhóm Duyệt cho mọi người được duyệt bước đầu tiên cần duyệt. Ví dụ: "Có yêu cầu đổi mã DT00126 thành DT00200 của Hoàn Long chờ bạn duyệt", kèm đường dẫn mở thẳng yêu cầu (QT-24.4 c).
4. Người giữ vai trò Kế toán trưởng tại công ty của yêu cầu mở yêu cầu rồi bấm "Duyệt". Mở được qua tin Lark, mục "Đề nghị chờ tôi duyệt" ở menu tài khoản hoặc dòng báo ở trang chi tiết đối tác (QT-24.2 f). Duyệt xong, hệ thống gửi tin tới lượt cho người được duyệt bước Tổng giám đốc (QT-24.4 c).
5. Người giữ vai trò Tổng giám đốc tại công ty của yêu cầu mở yêu cầu theo cùng cách và bấm "Duyệt" (QT-24.2). Ở Hoàn Long là Tổng giám đốc Hoàn Long, ở Mindra là Giám đốc Mindra.
6. Duyệt xong các bước cần có, hệ thống đổi mã của đối tác sang mã mới, chuyển yêu cầu sang Đã duyệt, lưu mã cũ, ghi nhật ký (QT-25). Từ lúc này, chứng từ, sổ, báo cáo lập mới hiện mã mới. **Sổ chi tiết** in được theo mã tại thời điểm ghi.
7. Hệ thống gửi **thông báo kiểm soát** và ghi lần đổi mã vào **báo cáo ngoại lệ hằng tháng** của Hoàn Long theo QT-32.
8. Cùng lúc mã mới có hiệu lực, hệ thống đưa ra **lời nhắc đổi mã bên MISA**, đúng một lần (QT-25). <br>- Màn hình của người vừa duyệt bước cuối hiện "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200". Câu nêu mọi công ty đã có chứng từ hoặc số dư với đối tác (QT-25 d). <br>- Người gửi yêu cầu và Kế toán trưởng của từng công ty nêu trong câu nhận một tin Lark cùng nội dung. Tin thuộc nhóm Việc cần xử lý (FIN-04 QT-43). Finny không hỏi lại việc này và không nhắc lại.

**Luồng ngoại lệ**

1. 3a. Mã mới đang được dùng, hoặc là mã cũ của một đối tác khác, kể cả đối tác đã xóa: hiện "Mã đối tác đã được dùng. Hãy nhập mã khác", không gửi (QT-01). Mã cũ của chính đối tác này, hoặc mã của đối tác đã gộp vào nó, thì gửi yêu cầu được và vẫn qua đủ bước duyệt. Ví dụ: đổi DT00200 về lại DT00126; đổi DT00015 về KH-03 sau khi gộp KH-03 vào DT00015 (QT-26 a). Mã mới dài quá 30 ký tự: hiện "Mã đối tác dài quá 30 ký tự. Hãy nhập mã ngắn hơn", không gửi (QT-02).
2. 3b. Để trống Lý do: hiện "Chưa nhập lý do đổi mã. Hãy nhập lý do", không gửi.
3. 3c. Đối tác đã có một yêu cầu đổi mã Chờ duyệt: nút "Đổi mã" bị khóa. Trang chi tiết hiện "Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt" (QT-24.1).
4. 3d. Người gửi bấm "Rút yêu cầu" khi yêu cầu còn Chờ duyệt. Hệ thống hỏi "Rút yêu cầu đổi mã DT00126 thành DT00200?" với nút "Không" và "Rút yêu cầu". Yêu cầu chuyển Đã rút, mã giữ nguyên, hệ thống ghi nhật ký. Người duyệt của bước đang chờ hết thấy yêu cầu trong mục "Đề nghị chờ tôi duyệt"; hệ thống không nhắc nữa. Muốn sửa mã mới thì rút rồi gửi lại (QT-24.1 c).
5. 4a. Người duyệt bước kế toán trưởng bấm "Từ chối": bắt buộc ghi lý do; để trống thì hiện "Chưa nhập lý do từ chối. Hãy nhập lý do" và không lưu. Có lý do thì yêu cầu chuyển Bị từ chối, mã giữ nguyên, ghi nhật ký, người gửi nhận tin Lark báo kết quả (QT-24.3).
6. 4b. Người gửi giữ vai trò Kế toán trưởng tại công ty của yêu cầu: hệ thống bỏ bước 4; yêu cầu đi thẳng sang bước 5 (QT-24.3). Ví dụ: Kế toán trưởng gửi khi làm việc ở Hoàn Long thì chỉ cần Tổng giám đốc Hoàn Long duyệt.
7. 4c. Bước đang chờ đã quá "Số ngày nhắc lại" (nạp sẵn 5 ngày): hệ thống nhắc mọi người được duyệt bước đó qua Lark (QT-24.4). Hệ thống nhắc cứ chừng ấy ngày một lần, cho tới khi bước đó được duyệt hoặc từ chối. Con số là tổng số ngày yêu cầu đã chờ ở bước đó (QT-24.4 d). Ví dụ lời nhắc lần thứ nhất: "Yêu cầu đổi mã DT00126 thành DT00200 đã chờ duyệt 5 ngày. Hãy duyệt hoặc từ chối". Lần thứ hai: "Yêu cầu đổi mã DT00126 thành DT00200 đã chờ duyệt 10 ngày. Hãy duyệt hoặc từ chối". Người gửi không nhận lời nhắc (QT-24.3).
8. 4d. Người đã duyệt bước kế toán trưởng cũng giữ vai trò Tổng giám đốc tại công ty của yêu cầu. Người đó không thấy nút "Duyệt" ở bước Tổng giám đốc của yêu cầu đó (QT-24.2).
9. 4e. Yêu cầu đang chờ bước 4 và có một trong hai điều sau. Một: công ty của yêu cầu không còn ai đang hoạt động, khác người gửi, giữ vai trò Kế toán trưởng. Hai: bước 4 đã nhắc hai lần mà chưa ai duyệt hay từ chối. Hệ thống bỏ bước 4, yêu cầu chuyển sang bước 5, ghi nhật ký và đưa việc chuyển vào báo cáo ngoại lệ (QT-24.2 e). Ví dụ: kế toán chỉ giữ vai trò Kế toán gửi yêu cầu ngày 10/09, rồi giữ tạm vai trò Kế toán trưởng khi Kế toán trưởng nghỉ phép. Người gửi không được duyệt bước của mình; Kế toán trưởng vắng nên sau lần nhắc thứ hai, yêu cầu chuyển sang Tổng giám đốc.
10. 4f. Công ty của yêu cầu đang ngừng hoạt động: yêu cầu giữ Chờ duyệt. Nút "Duyệt", "Từ chối", "Rút yêu cầu" ẩn; màn hình hiện "Pháp nhân đang ngừng hoạt động. Hãy chờ pháp nhân hoạt động lại". Lời nhắc tạm dừng, chạy tiếp khi công ty hoạt động lại (QT-24.2 g).
11. 5a. Người duyệt bước Tổng giám đốc bấm "Từ chối": xử lý như 4a.
12. 5b. Người gửi giữ vai trò Tổng giám đốc tại công ty của yêu cầu: hệ thống bỏ bước 5. Duyệt xong bước 4 là đủ, yêu cầu đi thẳng sang bước 6 (QT-24.3).
13. 5c. Công ty của yêu cầu không còn ai đang hoạt động giữ vai trò Tổng giám đốc. Ví dụ: Giám đốc Mindra nghỉ việc khi yêu cầu của Mindra đang chờ bước 5. Bước 5 chuyển sang Tổng giám đốc Hoàn Long. Chính Hoàn Long không còn ai thì chuyển sang Tổng giám đốc đang hoạt động của công ty còn lại (QT-24.2 b). Hệ thống gửi tin tới lượt cho người nhận bước (QT-24.4 c).
14. 6a. **Đối tác bị gộp** vào đối tác khác khi yêu cầu còn Chờ duyệt: yêu cầu tự chuyển Bị từ chối, không có người từ chối. Lý do ghi là "Đối tác đã gộp vào DT00125". Người gửi nhận tin Lark cùng nội dung (QT-13.6).
15. 8a. Người gửi yêu cầu cũng giữ vai trò Kế toán trưởng: người đó chỉ nhận một tin Lark, không nhận hai.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kế toán trưởng gửi một yêu cầu khi làm việc ở Hoàn Long và một yêu cầu khi làm việc ở Mindra. | Tổng giám đốc Hoàn Long và Giám đốc Mindra mở cả hai yêu cầu. | Chỉ Tổng giám đốc Hoàn Long có nút "Duyệt" ở yêu cầu của Hoàn Long. Chỉ Giám đốc Mindra có nút "Duyệt" ở yêu cầu của Mindra. |
| 2 | Ô Sửa ở hàng FIN-03 được bật cho vai trò Người lập phiếu (tình huống kiểm thử, cách dựng ở 4.2). Trưởng bộ phận kinh doanh, đang làm việc ở Hoàn Long, gửi yêu cầu đổi DT00127 thành DT00210. | Kế toán trưởng duyệt, rồi Tổng giám đốc Hoàn Long duyệt. | Trước bước của Kế toán trưởng, Tổng giám đốc Hoàn Long chưa có nút "Duyệt". Sau bước của Kế toán trưởng, đối tác vẫn mang mã DT00127. Sau bước cuối, đối tác mang mã DT00210. Trưởng bộ phận kinh doanh và Kế toán trưởng mỗi người nhận một tin Lark nhắc đổi mã bên MISA. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 3 | Quản trị viên bật ô Sửa ở hàng FIN-03 cho vai trò Tổng giám đốc (tình huống kiểm thử, cách dựng ở 4.2). | Tổng giám đốc Hoàn Long gửi yêu cầu đổi mã khi làm việc ở Hoàn Long. | Hệ thống bỏ bước Tổng giám đốc (5b). Kế toán trưởng duyệt xong thì đối tác mang mã mới; Giám đốc Mindra không phải duyệt. |
| 4 | Trưởng bộ phận kinh doanh gửi yêu cầu như dòng 2 (tình huống kiểm thử, cách dựng ở 4.2) nhưng khi làm việc ở Mindra. Kế toán trưởng đã duyệt bước kế toán trưởng. Sau đó tài khoản Kế toán trưởng bị khóa, Mindra không còn ai đang hoạt động giữ vai trò Kế toán trưởng. | Giám đốc Mindra duyệt, mã mới có hiệu lực. | Tin Lark nhắc đổi mã bên MISA gửi trưởng bộ phận kinh doanh và Giám đốc Mindra, mỗi người một tin (FIN-04 QT-44). QC kiểm thử dòng này cùng FIN-04 FIN_Ket noi he thong. |

**Biểu đồ hoạt động: Đổi mã đối tác**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người có quyền Sửa nhập mã mới, lý do, gửi duyệt]
    B --> C{Mã mới hợp lệ, có lý do?}
    C -- Không --> D[Báo lỗi, không gửi] --> Z([Kết thúc])
    C -- Có --> E{Người gửi giữ vai trò Kế toán trưởng?}
    E -- Có --> G
    E -- Không --> F{Bước kế toán trưởng duyệt?}
    F -- Từ chối --> R[Bị từ chối, mã giữ nguyên, báo người gửi] --> Z
    F -- Duyệt --> G{Người gửi giữ vai trò Tổng giám đốc?}
    G -- Có --> H
    G -- Không --> G2{Bước Tổng giám đốc duyệt?}
    G2 -- Từ chối --> R
    G2 -- Duyệt --> H[Đổi mã, lưu mã cũ, ghi nhật ký]
    H --> I[Gửi thông báo kiểm soát, ghi báo cáo ngoại lệ của Hoàn Long]
    I --> J[Nhắc đổi mã bên MISA một lần] --> Z
```

