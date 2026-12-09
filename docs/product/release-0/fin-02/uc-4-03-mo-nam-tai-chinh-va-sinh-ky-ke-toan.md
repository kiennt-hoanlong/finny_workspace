# FIN-02 UC 4.3 Mở năm tài chính và sinh kỳ kế toán

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Mở năm tài chính và sinh kỳ kế toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Mở năm tài chính và sinh kỳ kế toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần mở năm tài chính và để Finny tự sinh các kỳ. Mục đích: có kỳ để ghi sổ ngay từ ngày đầu năm. |
| Tác nhân | Người có **quyền** Tạo: mở năm.<br>Người có quyền Sửa: sửa năm, điền ngày phát hành **báo cáo tài chính** năm.<br>Người có quyền Xóa: xóa năm. |
| Mô tả ngắn | Người dùng mở **năm tài chính** mới cho một công ty. Hệ thống tự sinh đủ các kỳ tháng của năm để **ghi sổ**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Năm và kỳ". Nút mở năm cần quyền Tạo, nút sửa cần quyền Sửa, nút xóa cần quyền Xóa; mỗi nút chỉ hiện với người có quyền tương ứng. |
| Quan hệ | Mở rộng: Khai báo **lựa chọn chính sách kế toán** của năm (4.7). |
| Quy tắc áp dụng | QT-13 đến QT-16, QT-23, QT-62, QT-83, QT-87 |
| Kết quả | Một năm tài chính Đang mở cùng các kỳ tháng Đang mở, phủ kín năm. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình Năm và kỳ và hộp thoại Mở năm tài chính**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Năm và kỳ</h4>
      <small>Danh mục › Năm và kỳ</small>
      <span class="wf-actions"><button class="wf-b primary">Mở năm tài chính</button> <b class="wf-n">2</b></span>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Năm <b class="wf-n">1</b></th><th>Ngày bắt đầu</th><th>Ngày kết thúc</th><th>Chế độ kế toán của version gốc</th><th>Chế độ kế toán của version MISA</th><th>Trạng thái</th><th>Số kỳ đã khóa</th></tr>
      </thead>
      <tbody>
        <tr><td colspan="7">Hoàn Long chưa có năm tài chính nào</td></tr>
      </tbody>
    </table>
  </div>
</div>
<div class="wf-dlg">
  <h5>Mở năm tài chính</h5>
  <div class="wf-form">
    <div class="wf-f"><label>Pháp nhân <i>*</i></label><span class="wf-in ro">Hoàn Long</span></div>
    <div class="wf-f"><label>Năm <i>*</i></label><span class="wf-in">2027</span> <b class="wf-n">3</b></div>
    <div class="wf-f"><label>Ngày bắt đầu <i>*</i></label><span class="wf-in date">01/01/2027</span></div>
    <div class="wf-f"><label>Ngày kết thúc <i>*</i></label><span class="wf-in date">31/12/2027</span></div>
    <div class="wf-f"><label>Kỳ đầu tiên dùng Finny <i>*</i></label><span class="wf-in sel">01/2027</span></div>
    <div class="wf-f"><label>Chế độ kế toán của version gốc</label><span class="wf-in ro">Thông tư 99</span></div>
    <div class="wf-f"><label>Chế độ kế toán của version MISA</label><span class="wf-in ro">Thông tư 133</span></div>
    <div class="wf-f"><label>Số văn bản thông báo cơ quan thuế</label><span class="wf-in">12/TB-HL</span></div>
    <div class="wf-f"><label>Ngày thông báo</label><span class="wf-in date">15/12/2026</span></div>
    <div class="wf-f"><label>Bản chụp thông báo</label><span class="wf-up">thong-bao-che-do-ke-toan.pdf</span></div>
    <div class="wf-f"><label>Ngày phát hành báo cáo tài chính năm</label><span class="wf-in date ph">Nhập sau khi phát hành</span></div>
  </div>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
</div>
<p class="wf-cap">Trạng thái: bước 4, ngày 04/01/2027 mở năm 2027, năm đầu tiên của Hoàn Long trên Finny, kỳ đầu tiên dùng Finny là kỳ 01/2027 (3a). Lưu xong hệ thống sinh 12 kỳ Đang mở của năm 2027.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách năm tài chính của công ty đang chọn. Mỗi năm hiện năm, ngày bắt đầu, ngày kết thúc, **chế độ kế toán** của **version gốc** và của **version MISA**, trạng thái. Danh sách cũng hiện số kỳ đã khóa trên tổng số kỳ.
2. Người dùng bấm "Mở năm tài chính".
3. Hệ thống mở biểu mẫu và điền sẵn năm kế tiếp năm gần nhất. Ngày bắt đầu là ngày liền sau ngày kết thúc năm trước. Ngày kết thúc là sau ngày bắt đầu đúng 12 tháng (QT-13). Chế độ kế toán của version gốc là **Thông tư 99**, của version **MISA** là **Thông tư 133**. Cả hai ô chế độ kế toán chỉ xem (QT-15).
4. Người dùng nhập các trường theo Bảng 4.3, bấm "Lưu".
5. Hệ thống kiểm tra dữ liệu (các bước 5a đến 5d).
6. Hệ thống lưu năm ở trạng thái Đang mở và sinh các kỳ. Mỗi kỳ là một tháng dương lịch nằm trong năm, đánh số từ 1, tất cả Đang mở (QT-14). Với năm đầu tiên, các kỳ trước **kỳ đầu tiên dùng Finny** ở trạng thái Đã khóa (QT-14.1).
7. Hệ thống ghi nhật ký, hiện "Đã mở năm tài chính 2027 của Hoàn Long, sinh 12 kỳ" và mở danh sách kỳ của năm.

**Luồng ngoại lệ**

- 3a. Công ty chưa có năm tài chính nào: hệ thống điền sẵn năm hiện tại và ngày bắt đầu 01/01. Hệ thống hiện thêm ô "Kỳ đầu tiên dùng Finny", mặc định kỳ 1. Chỉ người giữ **vai trò** **Kế toán trưởng** chọn được ô này. Bắt đầu dùng Finny giữa năm thì chọn kỳ đầu tiên, không sửa ngày bắt đầu (QT-14.1). Ví dụ: Hoàn Long và Mindra chọn kỳ 01/2027. Một công ty mới bắt đầu dùng Finny từ 01/07/2027 thì mở năm 2027 từ 01/01/2027 đến 31/12/2027. Công ty đó chọn kỳ đầu tiên là kỳ 07/2027.
- 5a. Công ty đã có năm tài chính cùng năm: hiện "Hoàn Long đã có năm tài chính 2027. Hãy chọn năm khác", không lưu (QT-13).
- 5b. Ngày bắt đầu không liền sau ngày kết thúc năm trước: hiện "Năm tài chính phải bắt đầu ngày 01/01/2028, ngay sau ngày kết thúc của năm 2027. Hãy sửa ngày bắt đầu", không lưu (QT-13).
- 5c. Năm tài chính không dài đúng 12 tháng và không phải năm đầu tiên của công ty: hiện "Năm tài chính phải dài đúng 12 tháng. Hãy chọn ngày kết thúc 31/12/2028", không lưu (QT-13).
- 5d. Năm đầu tiên của công ty dài khác 12 tháng: hệ thống xét theo độ dài năm (QT-13). Quá 15 tháng thì hệ thống hiện "Năm tài chính đầu tiên dài tối đa 15 tháng. Hãy sửa ngày kết thúc", không lưu. Từ 15 tháng trở xuống thì hệ thống hỏi "Năm tài chính khác 12 tháng chỉ dùng cho năm đầu tiên của doanh nghiệp mới thành lập. Hãy bấm Đồng ý nếu đúng". Người dùng bấm "Đồng ý" thì hệ thống lưu. Người dùng bấm "Không" thì hệ thống không lưu và quay lại biểu mẫu.

**Luồng sửa và xóa**

1. Năm chưa có **bút toán**: người dùng sửa được mọi trường của Bảng 4.3 trừ trường Pháp nhân. Đổi ngày bắt đầu hoặc ngày kết thúc thì hệ thống sinh lại các kỳ.
2. Năm đã có bút toán: hệ thống khóa ô ngày bắt đầu và ô ngày kết thúc (QT-15). Công ty đã có bút toán ghi sổ: hệ thống khóa ô kỳ đầu tiên dùng Finny (QT-14.1). Người dùng vẫn sửa được thông tin thông báo cơ quan thuế. Hai ô chế độ kế toán luôn chỉ xem.
3. Khi công ty đã nộp **báo cáo tài chính** năm, người có quyền Sửa điền ngày phát hành báo cáo tài chính năm, rồi bấm "Lưu". Hệ thống kiểm tra, lưu và ghi nhật ký (QT-87).
4. Người có quyền Xóa bấm "Xóa" trên năm chưa có dữ liệu. Hệ thống kiểm tra theo QT-16, hỏi xác nhận rồi xóa năm cùng các kỳ.

**Luồng ngoại lệ (sửa và xóa)**

- 3a. Ngày phát hành ở tương lai, hoặc không sau ngày kết thúc năm: hiện "Ngày phát hành phải sau ngày kết thúc năm tài chính và không ở tương lai. Hãy nhập lại ngày phát hành", không lưu (QT-87).
- 3b. Người dùng xóa trắng ngày phát hành đã điền: hệ thống không cho xóa, hiện "Ngày phát hành đã điền không xóa được. Hãy sửa sang ngày đúng nếu điền nhầm" (QT-87).
- 3c. Người dùng sửa ngày phát hành đã điền sang ngày khác: hệ thống lưu thành đề nghị ở trạng thái Chờ xác nhận. Hệ thống hiện "Đã gửi Tổng giám đốc xác nhận ngày phát hành mới". Ngày cũ vẫn dùng cho tới khi Tổng giám đốc xác nhận (QT-83).
- 3d. Năm đã kết thúc quá 90 ngày mà ngày phát hành còn trống: hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc mỗi tuần. Hệ thống gửi cho tới khi ngày phát hành được điền (QT-87).
- 4a. Năm đã có dữ liệu: hiện "Năm tài chính 2027 đã có dữ liệu nên không xóa được", không xóa. Dữ liệu ở đây là bút toán, **chứng từ**, **số dư đầu kỳ** hoặc lựa chọn chính sách; chỉ cần có một loại.
- 4b. Năm nằm giữa hai năm khác: hiện "Năm này nằm giữa hai năm tài chính khác nên không xóa được. Hãy xóa năm đầu hoặc năm cuối trước", không xóa.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.3 Dữ liệu nhập của năm tài chính**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Năm | Duy nhất trong công ty (QT-13) | Số nguyên 4 chữ số, dạng yyyy | Có | 2027 |
| 3 | Ngày bắt đầu | Liền sau ngày kết thúc năm trước | Ngày, dd/mm/yyyy | Có | 01/01/2027 |
| 4 | Ngày kết thúc | Đúng 12 tháng sau ngày bắt đầu. Năm đầu tiên tối đa 15 tháng (QT-13). | Ngày, dd/mm/yyyy | Có | 31/12/2027 |
| 5 | Chế độ kế toán của version gốc | Hệ thống điền Thông tư 99, chỉ xem (QT-15). | Chữ, chỉ xem | Có | Thông tư 99 |
| 6 | Chế độ kế toán của version MISA | Hệ thống điền Thông tư 133, chỉ xem (QT-15). | Chữ, chỉ xem | Có | Thông tư 133 |
| 7 | Số văn bản thông báo cơ quan thuế | Thông báo về chế độ kế toán áp dụng, nếu có (Thông tư 133 Điều 3 khoản 2). | Chữ, tối đa 50 ký tự | Không | 12/TB-HL |
| 8 | Ngày thông báo | | Ngày, dd/mm/yyyy | Không | 15/12/2026 |
| 9 | Bản chụp thông báo | **Tệp đính kèm** | Tệp đính kèm, tối đa 20 MB | Không | thong-bao-che-do-ke-toan.pdf |
| 10 | Ngày phát hành báo cáo tài chính năm | Ngày đã nộp báo cáo tài chính năm. Người dùng điền khi đã nộp. Ngày phải sau ngày kết thúc năm và không ở tương lai. Đã điền thì không xóa; sửa cần Tổng giám đốc xác nhận (QT-87). Ngày này là căn cứ ghi khoản **giảm trừ doanh thu** vào năm trước hay năm nay. | Ngày, dd/mm/yyyy | Không | 25/03/2028 |
| 11 | Kỳ đầu tiên dùng Finny | Chỉ hiện ở năm tài chính đầu tiên của công ty. Mặc định kỳ 1. Các kỳ trước nó Đã khóa (QT-14.1). | Ô chọn kỳ trong năm, dạng mm/yyyy | Năm đầu tiên | Kỳ 01/2027 |

**Biểu đồ hoạt động: Mở năm tài chính**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng chọn pháp nhân, bấm Mở năm tài chính]
    B --> C[Hệ thống điền sẵn năm, ngày bắt đầu, ngày kết thúc]
    C --> D[Người dùng nhập thông tin, bấm Lưu]
    D --> E{Đủ trường bắt buộc?}
    E -- Không --> F[Báo lỗi tại trường] --> D
    E -- Có --> G{Năm đã tồn tại?}
    G -- Có --> F
    G -- Không --> H{Nối liền năm trước?}
    H -- Không --> F
    H -- Có --> H1{Đúng 12 tháng?}
    H1 -- Có --> I[Lưu năm tài chính ở trạng thái Đang mở]
    H1 -- Không --> H2{Năm đầu tiên, không quá 15 tháng?}
    H2 -- Không --> F
    H2 -- Có --> H3{Người dùng đồng ý năm khác 12 tháng?}
    H3 -- Không --> D
    H3 -- Có --> I
    I --> J[Sinh các kỳ tháng phủ kín năm, kỳ trước kỳ đầu tiên Đã khóa]
    J --> K[Ghi nhật ký, hiện danh sách kỳ] --> L([Kết thúc])
```

