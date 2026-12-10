# FIN-02 UC 4.2 Thêm, sửa và ngừng dùng tài khoản

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Thêm, sửa và ngừng dùng tài khoản

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm, sửa và ngừng dùng tài khoản |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần mở thêm tài khoản chi tiết mà không lệch hệ thống tài khoản chuẩn. Kế toán trưởng cũng cần sửa, ngừng dùng, xóa tài khoản để không ai ghi nhầm vào tài khoản không còn dùng. Mức kiểm soát lập tay giúp bút toán lập tay vào tài khoản dễ bị lợi dụng luôn có chứng từ và được báo cho Tổng giám đốc. |
| Tác nhân | Người có **quyền** Tạo: thêm.<br>Người có quyền Sửa: sửa.<br>Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa.<br>Người có **quyền Đổi chính sách**: đổi **mức kiểm soát lập tay**. |
| Mô tả ngắn | Người dùng mở thêm **tài khoản chi tiết** dùng chung hoặc riêng cho một công ty. Người dùng cũng sửa thông tin, ngừng dùng **tài khoản** không còn dùng và xóa tài khoản tạo nhầm. |
| Điều kiện trước | Thỏa cả ba điều:<br>- Người dùng đã đăng nhập.<br>- Công ty đang làm việc đang hoạt động (FIN-01 QT-16).<br>- Người dùng có quyền Tạo, Sửa hoặc Xóa trên FIN-02 FIN_Danh muc ke toan tại công ty đó, tùy thao tác.<br>Đổi mức kiểm soát lập tay cần quyền Đổi chính sách (QT-63). |
| Điều kiện kích hoạt | Người dùng ở màn hình **Hệ thống tài khoản**. Người dùng có quyền trên FIN-02 theo thao tác:<br>- Tạo: để thêm.<br>- Sửa: để sửa.<br>- Xóa: để ngừng dùng, dùng lại, xóa. |
| Quan hệ | Mở rộng: Khai báo **quy chế hạch toán kế toán** (4.7) khi tài khoản khác Phụ lục II. |
| Quy tắc áp dụng | QT-02, QT-04 đến QT-12, QT-62 đến QT-64, QT-81, QT-84 |
| Kết quả | Tài khoản mới ở trạng thái Đang dùng; hoặc tài khoản được sửa, ngừng dùng, xóa. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Biểu mẫu Thêm tài khoản con và hộp thoại cảnh báo chưa có quy chế**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Thêm tài khoản con</h4>
      <small>Danh mục › Hệ thống tài khoản › 6417</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Phạm vi <i>*</i></label><span class="wf-rad">Dùng chung cả nhóm</span> <span class="wf-rad on">Riêng của pháp nhân</span></div>
      <div class="wf-f"><label>Pháp nhân <i>*</i></label><span class="wf-in sel">Hoàn Long</span></div>
      <div class="wf-f"><label>Số hiệu tài khoản <i>*</i></label><span class="wf-in">64171</span></div>
      <div class="wf-f"><label>Tài khoản cấp trên <i>*</i></label><span class="wf-in ro">6417</span> <b class="wf-n">2</b></div>
      <div class="wf-f full"><label>Tên tài khoản <i>*</i></label><span class="wf-in">Phí sàn thương mại điện tử</span></div>
      <div class="wf-f full"><label>Tên tiếng Anh</label><span class="wf-in">E-commerce platform fees</span></div>
      <div class="wf-f"><label>Cấp <i>*</i></label><span class="wf-in ro">3</span></div>
      <div class="wf-f"><label>Loại tài khoản <i>*</i></label><span class="wf-in sel">Chi phí</span></div>
      <div class="wf-f"><label>Tính chất số dư <i>*</i></label><span class="wf-in sel">Dư Nợ</span></div>
      <div class="wf-f"><label>Được hạch toán <i>*</i></label><span class="wf-rad on">Có</span> <span class="wf-rad">Không</span> <b class="wf-n">5</b></div>
      <div class="wf-f full"><label>Chiều theo dõi <i>*</i></label><span class="wf-chk on">Bắt buộc phòng ban</span> <span class="wf-chk on">Bắt buộc hạng mục chi phí</span> <span class="wf-chk">Theo dõi đối tượng công nợ</span> <span class="wf-chk">Theo dõi nguyên tệ</span><small>Chiều theo dõi thừa hưởng được bật sẵn và khóa, không tắt được</small></div>
      <div class="wf-f"><label>Mức kiểm soát lập tay <i>*</i></label><span class="wf-in sel">Tự do</span></div>
    </div>
    <div class="wf-more">… và 6 trường khác (Bảng 4.2)</div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">3</b></div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Chưa có quy chế về tài khoản <b class="wf-n">4e</b></h5>
  <p>Tài khoản mở thêm ngoài Phụ lục II Thông tư 99 phải được ghi trong Quy chế hạch toán kế toán. Chưa có quy chế về tài khoản. Hãy khai báo quy chế hoặc chọn Vẫn lưu</p>
  <div class="wf-foot"><button class="wf-b">Khai báo quy chế</button><button class="wf-b primary">Vẫn lưu</button></div>
</div>
<p class="wf-cap">Trạng thái: bấm Lưu khi Hoàn Long chưa có quy chế hạch toán kế toán chủ đề Tài khoản; chọn "Vẫn lưu" thì tài khoản 64171 được lưu ở trạng thái Đang dùng.</p>
```

**Luồng chính (thêm mới)**

1. Người dùng chọn một tài khoản trên cây, bấm "Thêm tài khoản con".
2. Hệ thống mở biểu mẫu, điền sẵn **tài khoản cấp trên** và cấp. Cấp = cấp của tài khoản cấp trên + 1. Hệ thống cũng điền sẵn **loại tài khoản**, **tính chất số dư** và các **chiều theo dõi** lấy từ tài khoản cấp trên. Chiều theo dõi thừa hưởng được bật sẵn và khóa, không tắt được (QT-08).
3. Người dùng chọn phạm vi "Dùng chung cả nhóm" hoặc "Riêng của pháp nhân". Người dùng nhập các trường theo Bảng 4.2, rồi bấm "Lưu".
4. Hệ thống kiểm tra dữ liệu (các bước 4a đến 4e).
5. Hệ thống lưu tài khoản ở trạng thái Đang dùng. Tài khoản mới dùng chung: tài khoản cấp trên không còn được **hạch toán** trực tiếp ở mọi công ty. Tài khoản mới là tài khoản riêng: tài khoản cấp trên chỉ thôi hạch toán trực tiếp ở công ty đó. Công ty khác vẫn ghi vào tài khoản cấp trên (QT-07).
6. Hệ thống ghi nhật ký, hiện "Đã thêm tài khoản 64171" và đưa tài khoản mới vào cây.

**Luồng ngoại lệ**

- 4a. Thiếu trường bắt buộc: hệ thống đánh dấu đỏ trường thiếu, hiện "Chưa nhập Tên tài khoản. Hãy nhập Tên tài khoản", không lưu.
- 4b. Số hiệu đã có trong **tài khoản dùng chung** hoặc trong tài khoản riêng của công ty đó: hệ thống hiện "Số hiệu tài khoản đã tồn tại. Hãy nhập số hiệu khác", không lưu (QT-05).
- 4c. Tài khoản riêng không có tài khoản cấp trên: hệ thống hiện "Tài khoản riêng của pháp nhân chưa có tài khoản cấp trên. Hãy chọn tài khoản cấp trên", không lưu (QT-06).
- 4d. Tài khoản cấp trên đã có **bút toán**: hệ thống hiện "Tài khoản 6427 đã có bút toán, không mở tài khoản con được. Hãy mở tài khoản mới cùng cấp và ngừng dùng tài khoản cũ khi số dư bằng 0", không lưu (QT-09). Với **tài khoản con** riêng, hệ thống chỉ xét bút toán của công ty đó. Với tài khoản con dùng chung, hệ thống xét bút toán của mọi công ty.
- 4e. Thiếu quy chế về tài khoản: hiện hộp thoại "Tài khoản mở thêm ngoài Phụ lục II Thông tư 99 phải được ghi trong Quy chế hạch toán kế toán. Chưa có quy chế về tài khoản. Hãy khai báo quy chế hoặc chọn Vẫn lưu". Quy chế ở đây là quy chế hạch toán kế toán chủ đề Tài khoản của công ty. Người dùng chọn "Vẫn lưu" hoặc "Khai báo quy chế" (QT-12). Chọn nút nào hệ thống cũng lưu tài khoản. Chọn "Vẫn lưu" thì việc này vào báo cáo ngoại lệ (QT-85). Chọn "Khai báo quy chế" thì lưu xong hệ thống mở use case 4.7.
- 5a. Tài khoản 4111 là ngoại lệ: tài khoản này vẫn giữ đánh dấu "Được hạch toán" dù có tài khoản con `41111`, `41112`. Người dùng không bỏ được đánh dấu này (QT-64).

**Luồng sửa**

1. Người dùng mở chi tiết tài khoản, bấm "Sửa".
2. Hệ thống mở biểu mẫu với dữ liệu hiện tại. Nếu tài khoản đã có bút toán, hệ thống khóa các ô số hiệu, loại tài khoản, tính chất số dư, tài khoản cấp trên, "Được hạch toán". Khi đó các chiều theo dõi đang bật cũng không tắt được (QT-09).
3. Người dùng sửa tên, tên tiếng Anh, bật thêm chiều theo dõi. Người dùng cũng đổi được đánh dấu "Khoản mục tiền tệ có gốc ngoại tệ" và "Khóa ghi sổ", rồi bấm "Lưu". Chỉ người có quyền Đổi chính sách đổi được ô "Mức kiểm soát lập tay" (QT-81).
4. Hệ thống kiểm tra như bước 4 của luồng thêm mới, rồi lưu và ghi nhật ký giá trị trước, sau. Bật thêm một chiều theo dõi ở tài khoản cấp trên thì các tài khoản con được bật theo (QT-08). Người dùng đổi mức kiểm soát lập tay hoặc bỏ "Khóa ghi sổ" thì hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc (QT-84). Việc này vào báo cáo ngoại lệ (QT-85).

**Luồng ngoại lệ (sửa)**

- 3a. Bỏ đánh dấu "Khóa ghi sổ" mà chưa chọn quy chế hạch toán kế toán làm căn cứ: hiện "Chưa chọn quy chế làm căn cứ bỏ khóa ghi sổ. Hãy chọn quy chế hạch toán kế toán", không lưu (QT-11).
- 3b. Tài khoản con đặt mức kiểm soát lỏng hơn tài khoản cấp trên: hiện "Tài khoản con không được đặt mức kiểm soát lỏng hơn tài khoản cấp trên. Hãy chọn mức bằng hoặc chặt hơn", không lưu (QT-81). Ví dụ: đặt Tự do cho tài khoản con dưới 1121 đang Nhạy cảm.
- 3c. Người không có quyền Đổi chính sách thấy ô "Mức kiểm soát lập tay" ở dạng chỉ xem. Lệnh đổi gửi thẳng tới hệ thống bị từ chối, hiện "Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên" (QT-81).

**Luồng ngừng dùng, dùng lại và xóa**

1. Người dùng bấm "Ngừng dùng". Hệ thống kiểm tra **số dư** của tài khoản bằng 0 (QT-10), rồi hỏi xác nhận. Sau khi người dùng xác nhận, hệ thống chuyển trạng thái sang Ngừng dùng.
2. Người dùng bấm "Dùng lại" trên tài khoản Ngừng dùng thì trạng thái trở về Đang dùng.
3. Người dùng bấm "Xóa". Hệ thống kiểm tra tài khoản chưa được dùng ở đâu, hỏi xác nhận rồi xóa tài khoản. Nếu tài khoản cấp trên không còn tài khoản con nào thì tài khoản cấp trên được hạch toán trực tiếp trở lại.

**Luồng ngoại lệ (ngừng dùng, dùng lại và xóa)**

- 1a. Tài khoản còn số dư: hệ thống hiện "Tài khoản còn số dư 12.500.000 đồng tại Hoàn Long nên chưa ngừng dùng được. Hãy chuyển số dư sang tài khoản khác trước", kèm liên kết "Xem sổ" (4.1 bước 5), không đổi trạng thái.
- 1b. Tài khoản còn tài khoản con Đang dùng: hệ thống hiện "Tài khoản còn tài khoản con Đang dùng. Hãy ngừng dùng các tài khoản con trước", không đổi trạng thái.
- 3a. Tài khoản đã được dùng trong bút toán, **số dư đầu kỳ** hoặc **danh mục** khác (chỉ cần một): hiện "Tài khoản đã được dùng nên không xóa được. Hãy ngừng dùng tài khoản này", không xóa (QT-02).

Ghi chú: Finny không dời bút toán cũ sang tài khoản khác như chức năng Chuyển tài khoản hạch toán của MISA. Lý do: bút toán đã ghi sổ không sửa (FIN-13), và kỳ đã khóa có mã kiểm tra sổ (QT-22). Muốn đổi tài khoản thì mở tài khoản mới, lập bút toán chuyển số dư ở FIN-13, rồi ngừng dùng tài khoản cũ khi số dư bằng 0.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một người chỉ có quyền Sửa trên FIN-02 tại Hoàn Long, không có quyền Xóa. | Người đó mở chi tiết một tài khoản. | Không thấy nút "Ngừng dùng" và "Xóa". Người đó vẫn sửa được tài khoản. |
| 2 | Finny vừa cài đặt. | Kế toán trưởng mở tài khoản 1121, 131, 3341, 811 và 6427. | 1121, 131, 3341, 811 ở mức kiểm soát lập tay Nhạy cảm. 6427 ở mức Tự do (QT-81). |
| 3 | Tài khoản 1121 đang Nhạy cảm. | Kế toán trưởng thêm tài khoản con 11211. | Tài khoản con nhận sẵn mức Nhạy cảm. |
| 4 | Tài khoản 11211 dưới 1121 đang Nhạy cảm. | Kế toán trưởng đặt 11211 sang Chặn. | Lưu được, vì Chặn chặt hơn Nhạy cảm. |
| 5 | Tài khoản 136 đang khóa ghi sổ. | Lập bút toán. | Không chọn được tài khoản 136 (QT-11). |
| 6 | Một tài khoản đang ở mức Chặn. | Lập tay một dòng bút toán vào tài khoản đó. | Hệ thống không nhận dòng này. Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 7 | Tài khoản 4132 đang khóa ghi sổ; 4131 không khóa. | Lập bút toán, tìm tài khoản 4132 rồi tài khoản 4131. | Không chọn được 4132. Chọn được 4131 để ghi đánh giá lại ngoại tệ cuối kỳ (QT-11 b). |

**Bảng 4.2 Dữ liệu nhập của tài khoản**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm hoặc Riêng của pháp nhân | Ô chọn | Có | Riêng của pháp nhân |
| 2 | Pháp nhân | Chỉ hiện và bắt buộc khi phạm vi là Riêng của pháp nhân. | Ô chọn công ty Đang dùng | Tùy trường 1 | Hoàn Long |
| 3 | **Số hiệu tài khoản** | Duy nhất theo QT-05 | Chữ, tối đa 20 ký tự, chỉ chữ số | Có | 64171 |
| 4 | Tên tài khoản | | Chữ, tối đa 255 ký tự | Có | Phí sàn thương mại điện tử |
| 5 | Tên tiếng Anh | | Chữ, tối đa 255 ký tự | Không | E-commerce platform fees |
| 6 | Tài khoản cấp trên | Bắt buộc với tài khoản riêng (QT-06) | Ô chọn tài khoản | Tùy trường 1 | 6417 |
| 7 | Cấp | Hệ thống tự tính theo tài khoản cấp trên | Số nguyên, hệ thống tính | Có | 3 |
| 8 | Loại tài khoản | Tài sản, Nợ phải trả, Vốn chủ sở hữu, Doanh thu, Chi phí, Thu nhập khác, Chi phí khác, Xác định kết quả kinh doanh. | Ô chọn | Có | Chi phí |
| 9 | Tính chất số dư | **Dư Nợ**, **Dư Có**, Lưỡng tính | Ô chọn | Có | Dư Nợ |
| 10 | Được hạch toán | Tài khoản chi tiết nhất, chọn được trên bút toán. Hệ thống tự tính theo từng công ty (QT-07). Người dùng chỉ đặt được cho tài khoản mới chưa có tài khoản con. | Ô đánh dấu, Có hoặc Không | Có | Có |
| 11 | Theo dõi **đối tượng công nợ** | Bắt buộc **đối tác** trên **dòng bút toán** | Ô đánh dấu, Có hoặc Không | Có | Không |
| 12 | Theo dõi **nguyên tệ** | Ghi thêm số tiền nguyên tệ | Ô đánh dấu, Có hoặc Không | Có | Không |
| 13 | Bắt buộc nhân viên | Dùng cho 141, 334, 3388 với nhân viên | Ô đánh dấu, Có hoặc Không | Có | Không |
| 14 | Bắt buộc phòng ban | Dùng cho 641, 642, 622, 627 | Ô đánh dấu, Có hoặc Không | Có | Có |
| 15 | Bắt buộc **dự án** | Dùng cho 154, 621, 622, 632 của dịch vụ theo dự án. | Ô đánh dấu, Có hoặc Không | Có | Không |
| 16 | Bắt buộc **hạng mục chi phí** | Dùng cho 641, 642, 621, 622, 627, 811 | Ô đánh dấu, Có hoặc Không | Có | Có |
| 17 | Bắt buộc **nguồn tiền** | Dùng cho 111, 112 | Ô đánh dấu, Có hoặc Không | Có | Không |
| 18 | **Khoản mục tiền tệ có gốc ngoại tệ** | Được **đánh giá lại ngoại tệ cuối kỳ** (FIN-19 FIN_Chot ky). | Ô đánh dấu, Có hoặc Không | Có | Không |
| 19 | **Khóa ghi sổ** | Không cho chọn trên bút toán (QT-11). Bỏ đánh dấu thì phải chọn quy chế làm căn cứ. | Ô đánh dấu, Có hoặc Không | Có | Không |
| 20 | Quy chế căn cứ bỏ khóa ghi sổ | Quy chế hạch toán kế toán cho phép dùng lại tài khoản đang khóa ghi sổ. | Ô chọn quy chế | Khi bỏ trường 19 | 01/2027/QC-HL |
| 21 | Mức kiểm soát lập tay | Tự do, Nhạy cảm, Chặn. Hệ thống điền sẵn mức của tài khoản cấp trên. Người dùng chỉ đặt được mức bằng hoặc chặt hơn. Chỉ người có quyền Đổi chính sách đổi được (QT-81). | Ô chọn | Có | Tự do |

