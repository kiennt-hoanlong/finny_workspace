# FIN-21 UC 4.9 Xác nhận thay đổi nhạy cảm

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Xác nhận thay đổi nhạy cảm

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xác nhận thay đổi nhạy cảm |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Tổng giám đốc cần mọi thay đổi nhạy cảm chờ mình xác nhận rồi mới có hiệu lực. Nhờ vậy không ai một mình tạo nguồn tiền, đổi tham số kiểm soát hay xác nhận số dư đầu kỳ. Kế toán trưởng, người đề nghị, cần rút được yêu cầu và biết kết quả. |
| Tác nhân | Người đề nghị, Tổng giám đốc, Hệ thống |
| Mô tả ngắn | Một số thay đổi không phải **chứng từ** nhưng dễ bị lợi dụng để gian lận (Bảng 4.9). Khi có người làm một thay đổi như vậy, hệ thống chưa đổi dữ liệu ngay mà tạo một yêu cầu xác nhận gửi Tổng giám đốc. Thay đổi chỉ có hiệu lực khi Tổng giám đốc xác nhận. |
| Điều kiện kích hoạt | Người dùng lưu một thay đổi trong Bảng 4.9 ở **phân hệ** gốc của thay đổi đó. Tổng giám đốc hoặc người đề nghị mở menu "Quản trị", mục "Xác nhận của Tổng giám đốc". |
| Điều kiện trước | Công ty của thay đổi đang hoạt động. Người đề nghị có **quyền** làm thay đổi ở phân hệ gốc. Người quyết định là người theo QT-36.1. |
| Quy tắc áp dụng | QT-36, QT-37, QT-38, QT-01, QT-02 |
| Kết quả | Yêu cầu chuyển sang Đã xác nhận và thay đổi có hiệu lực; hoặc chuyển sang Từ chối, Đã rút và **bản ghi** đích giữ nguyên. |
| Kết quả khi không thành công | Không tạo được yêu cầu, kiểm tra lại không đạt, hoặc thiếu ý kiến khi từ chối. Khi đó bản ghi đích giữ nguyên, yêu cầu giữ trạng thái cũ. |

**Wireframe: Xác nhận của Tổng giám đốc, chi tiết một yêu cầu**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Tổng giám đốc Hoàn Long ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Xác nhận của Tổng giám đốc</h4>
      <small>Quản trị › Xác nhận của Tổng giám đốc</small>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Thời gian đề nghị</th><th>Pháp nhân</th><th>Loại thay đổi</th><th>Bản ghi đích</th><th>Người đề nghị</th><th>Trạng thái <b class="wf-n">4</b></th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>05/01/2027 08:40</td><td>Hoàn Long</td><td>Xác nhận đợt số dư đầu kỳ</td><td>Đợt số dư đầu kỳ năm 2027</td><td>Kế toán trưởng</td><td><span class="wf-chip warn">Chờ xác nhận</span></td></tr>
        <tr><td>04/01/2027 16:20</td><td>Hoàn Long</td><td>Tạo nguồn tiền</td><td>Nguồn tiền VCB-HL</td><td>Kế toán trưởng</td><td><span class="wf-chip on">Đã xác nhận</span></td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <h5>Chi tiết yêu cầu <b class="wf-n">5</b></h5>
      <div class="wf-kv">
        <div><span>Pháp nhân</span><b>Hoàn Long</b></div>
        <div><span>Loại thay đổi</span><b>Xác nhận đợt số dư đầu kỳ</b></div>
        <div><span>Nội dung</span><b>Đợt số dư đầu kỳ năm 2027, ngày chốt 31/12/2026: Đang nhập → Đã xác nhận. 12 dòng số dư, tổng dư Nợ 2.450.000.000 đồng bằng tổng dư Có</b></div>
        <div><span>Người đề nghị</span><b>Kế toán trưởng</b></div>
        <div><span>Thời điểm đề nghị</span><b>05/01/2027 08:40</b></div>
        <div><span>Tệp căn cứ</span><b><a>SoDuDauKy-2027-HoanLong.xlsx</a>, <a>BCDTK-MISA-2026-HL.pdf</a></b></div>
        <div><span>Bản ghi đích</span><b><a>Mở bản ghi đích</a></b></div>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th>Tài khoản</th><th>Dư Nợ</th><th>Dư Có</th></tr>
        </thead>
        <tbody>
          <tr><td>1121</td><td class="num">1.200.000.000</td><td class="num"></td></tr>
          <tr><td>4111</td><td class="num"></td><td class="num">2.000.000.000</td></tr>
        </tbody>
      </table>
      <div class="wf-more">… và 10 tài khoản khác; tổng dư Nợ 2.450.000.000 bằng tổng dư Có</div>
      <div class="wf-f full"><label>Ý kiến</label><span class="wf-in area ph">Bắt buộc khi từ chối</span> <b class="wf-n">6b</b></div>
      <div class="wf-foot"><button class="wf-b danger">Từ chối</button><button class="wf-b primary">Xác nhận</button> <b class="wf-n">6</b></div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Gửi Tổng giám đốc xác nhận</h5>
  <p>Tạo nguồn tiền TCB-HL của Hoàn Long</p>
  <div class="wf-f full"><label>Tệp căn cứ</label><span class="wf-in ph">Chọn một hoặc nhiều tệp, tối đa 20 MB một tệp</span> <b class="wf-n">2</b></div>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Gửi</button></div>
</div>
<div class="wf-dlg">
  <h5>Xác nhận thay đổi này?</h5>
  <p>Thay đổi có hiệu lực ngay và không rút lại được</p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Xác nhận</button></div>
</div>
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-card">
      <h5>Chi tiết yêu cầu: Xác nhận đợt số dư đầu kỳ <span class="wf-chip warn">Chờ xác nhận</span></h5>
      <div class="wf-foot"><button class="wf-b danger">Rút yêu cầu</button> <b class="wf-n">4a</b></div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 5, Tổng giám đốc Hoàn Long mở yêu cầu xác nhận đợt số dư đầu kỳ năm 2027 của Hoàn Long do Kế toán trưởng gửi lúc 08:40 ngày 05/01/2027. Hộp thoại "Gửi Tổng giám đốc xác nhận" là hộp thoại người đề nghị thấy ở phân hệ gốc khi lưu một thay đổi khác (bước 2); hộp thoại "Xác nhận thay đổi này?" là bước hỏi lại ở bước 6. Khung cuối: Kế toán trưởng mở cùng yêu cầu thì thấy nút "Rút yêu cầu" thay cho "Từ chối", "Xác nhận" (4a).</p>
```

**Luồng chính**

1. Người dùng làm một thay đổi trong Bảng 4.9 ở phân hệ gốc và bấm lưu. Ví dụ: Kế toán trưởng bấm xác nhận **đợt số dư đầu kỳ** năm 2027 của Hoàn Long ở FIN-13.
2. Hệ thống không đổi bản ghi đích mà khóa bản ghi đích. Với đợt số dư đầu kỳ, đợt chuyển sang "Chờ Tổng giám đốc xác nhận" (QT-37.1). Hệ thống tạo một yêu cầu xác nhận ở trạng thái Chờ xác nhận. Yêu cầu tự điền nội dung đổi từ giá trị nào sang giá trị nào. Tệp căn cứ của yêu cầu gồm hai nguồn:<br>- các tệp đang gắn với bản ghi đích ở phân hệ gốc, ví dụ bảng cân đối cũ của đợt số dư đầu kỳ.<br>- các tệp người đề nghị chọn ở ô "Tệp căn cứ" của hộp thoại gửi: không bắt buộc, nhiều tệp, tối đa 20 MB một tệp. Đã gửi thì không thêm được; muốn thêm thì rút rồi gửi lại.<br>Hệ thống ghi một **dòng nhật ký** Thêm trên yêu cầu đó. Người dùng thấy "Đã gửi Tổng giám đốc xác nhận. Thay đổi chỉ có hiệu lực sau khi được xác nhận".
3. Hệ thống gửi thông báo kiểm soát cho người quyết định theo QT-36.1 (QT-38.1). Ví dụ: Tổng giám đốc Hoàn Long với yêu cầu của Hoàn Long.
4. Tổng giám đốc mở menu "Quản trị", mục "Xác nhận của Tổng giám đốc". Màn hình liệt kê, ở mọi công ty, hai nhóm yêu cầu: yêu cầu người này quyết định được theo QT-36.1, QT-36.3, và yêu cầu do chính người này gửi. Danh sách có cột Pháp nhân, yêu cầu Chờ xác nhận ở trên. Mở được từ bất kỳ công ty đang làm việc nào (như FIN-01 QT-26 b).<br>Mục này hiện trên menu với người giữ vai trò Tổng giám đốc ở bất kỳ công ty nào, và với người đã gửi ít nhất một yêu cầu. Danh sách rỗng hiện "Chưa có yêu cầu xác nhận nào". Nút "Xác nhận", "Từ chối" chỉ hiện với người quyết định được yêu cầu đó, không xét công ty đang làm việc.
5. Tổng giám đốc bấm vào một yêu cầu để xem chi tiết theo Bảng 4.9b. Chi tiết có đường dẫn "Mở bản ghi đích" và tên tệp căn cứ bấm được để mở. Với đợt số dư đầu kỳ, chi tiết có thêm bảng số dư rút gọn theo tài khoản.
6. Tổng giám đốc bấm "Xác nhận". Hệ thống hỏi lại "Xác nhận thay đổi này? Thay đổi có hiệu lực ngay và không rút lại được", với nút "Không" và nút "Xác nhận". Tổng giám đốc bấm "Xác nhận" trong hộp thoại. Hệ thống kiểm tra lại mọi điều kiện của bản ghi đích và quyền của người đề nghị (QT-37.2, QT-37.3). Đạt thì hệ thống làm các việc sau trong cùng một lần lưu. Hệ thống ghi thay đổi vào bản ghi đích. Yêu cầu chuyển sang Đã xác nhận, kèm người quyết định và thời điểm. Hệ thống ghi dòng Sửa trên yêu cầu và dòng của thay đổi trên bản ghi đích, cùng **mã truy vết**. Thay đổi dẫn tới **ghi sổ** thì dòng Ghi sổ ghi người **thao tác** là người đề nghị (QT-37.3). Dòng của thay đổi trên bản ghi đích, dòng Ghi sổ và dòng gắn bảng tính căn cứ ghi cột Phân hệ là phân hệ gốc ở Bảng 4.9, ví dụ FIN-13 với đợt số dư đầu kỳ. Dòng Sửa trên yêu cầu xác nhận ghi FIN-21 (QT-11 a). Hiện "Đã xác nhận, thay đổi đã có hiệu lực".
7. Hệ thống gửi tin Lark báo kết quả cho người đề nghị (QT-37.9).

**Luồng ngoại lệ**

- 1a. Bản ghi đích đã có một yêu cầu cùng loại đang chờ: hiện "Thay đổi này đang chờ Tổng giám đốc xác nhận nên chưa gửi thêm được. Hãy chờ kết quả hoặc rút yêu cầu đang chờ"; không tạo yêu cầu mới (QT-37.7).
- 1b. Công ty chưa có ai giữ **vai trò** Tổng giám đốc đang hoạt động: yêu cầu vẫn được tạo và gửi Tổng giám đốc đang hoạt động của công ty kia trong nhóm. Người này quyết định (QT-36.1 b).
- 1c. Người gửi là người duy nhất quyết định được yêu cầu này: yêu cầu chuyển cho Tổng giám đốc của công ty khác. Không còn Tổng giám đốc nào khác thì hệ thống không tạo yêu cầu, bản ghi đích giữ nguyên. Hệ thống hiện "Không có Tổng giám đốc nào khác để xác nhận thay đổi này. Hãy ký văn bản để đội phát triển gán Tổng giám đốc cho pháp nhân" (QT-36.3).
- 1d. Người dùng sửa, xóa hoặc đổi trạng thái bản ghi đích đang có yêu cầu Chờ xác nhận: hệ thống chặn, bản ghi giữ nguyên. Hệ thống hiện "Bản ghi đang chờ Tổng giám đốc xác nhận nên chưa sửa được. Hãy chờ kết quả hoặc rút yêu cầu" (QT-37.1).
- 3a. Yêu cầu còn Chờ xác nhận quá "Số ngày nhắc lại" (nạp sẵn 5 ngày): hệ thống gửi lại thông báo kiểm soát nhắc người quyết định. Sau đó cứ số ngày đó hệ thống nhắc một lần. Không ai quyết định thay (QT-36.2, QT-38.2).
- 4a. Người đang mở là người đề nghị: không có nút "Xác nhận", "Từ chối". Khi yêu cầu còn Chờ xác nhận, có nút "Rút yêu cầu". Bấm "Rút yêu cầu" thì hệ thống hỏi "Rút yêu cầu này? Thay đổi sẽ không có hiệu lực", với nút "Không" và nút "Rút yêu cầu". Bấm "Rút yêu cầu" thì yêu cầu chuyển sang Đã rút, bản ghi đích hết bị khóa. Nhật ký có dòng Sửa trên yêu cầu, màn hình hiện "Đã rút yêu cầu" (QT-37.6).
- 4b. Thay đổi **dùng chung** cả nhóm (ví dụ thêm mức mới của tham số bảo hiểm): yêu cầu hiện cho Tổng giám đốc của Hoàn Long (QT-36.1).
- 6a. Kiểm tra lại không đạt: hệ thống hiện câu báo nêu lý do, ví dụ "Không xác nhận được: tài khoản của người đề nghị đang bị khóa. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý". Yêu cầu vẫn ở Chờ xác nhận (QT-37.2, QT-37.3).
- 6b. Tổng giám đốc bấm "Từ chối": ô Ý kiến bắt buộc. Chưa nhập thì hiện "Chưa nhập ý kiến. Hãy nhập ý kiến khi từ chối". Nhập rồi thì yêu cầu chuyển sang Từ chối, bản ghi đích giữ nguyên và hết bị khóa. Màn hình hiện "Đã từ chối thay đổi"; hệ thống gửi tin Lark cho người đề nghị (QT-37.5, QT-37.9).
- 6c. Yêu cầu đã Đã xác nhận, Từ chối, Đã rút hoặc Hết hiệu lực: không có nút "Xác nhận", "Từ chối", "Rút yêu cầu"; không sửa, không xóa được (QT-37.8).
- 6d. **Bút toán** ở Bảng 4.9 dòng 6 (tỷ giá lệch quá mức chặn) bị sửa sau khi được xác nhận mà chưa ghi sổ: yêu cầu chuyển sang Hết hiệu lực. Nhật ký có dòng Sửa trên yêu cầu. Muốn ghi sổ thì gửi yêu cầu mới (QT-37.4).
- 6e. Pháp nhân của yêu cầu đang ngừng hoạt động: hiện "Pháp nhân đang ngừng hoạt động. Hãy chờ pháp nhân hoạt động lại", không có nút "Xác nhận", "Từ chối", "Rút yêu cầu" (QT-37.2, FIN-01 QT-16.2).
- 6f. Hai lần bấm "Xác nhận" hoặc "Từ chối" tới cùng lúc, hoặc yêu cầu vừa được người khác xử lý: lần sau hiện "Yêu cầu này đã được xử lý. Hãy tải lại trang để xem", không đổi gì. Câu này dùng chung cho mọi loại yêu cầu ở Bảng 4.9.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một yêu cầu của Hoàn Long do Kế toán trưởng gửi, Tổng giám đốc Hoàn Long quyết định, đã chờ quá 5 ngày. | Giám đốc Mindra mở mục "Xác nhận của Tổng giám đốc" | Không thấy yêu cầu đó của Hoàn Long. |
| 2 | Tổng giám đốc Hoàn Long đổi số ngày nhắc lại của Hoàn Long thành 3. Một yêu cầu tạo ngày 05/01/2027 chưa được xử lý. | Tới ngày 08/01/2027. | Tổng giám đốc Hoàn Long nhận lần nhắc đầu tiên. QC kiểm thử dòng này cùng FIN-02 FIN_Danh muc ke toan. |
| 3 | Tổng giám đốc Hoàn Long được bật ô quyền và lập yêu cầu tạo nguồn tiền của Hoàn Long; yêu cầu chuyển cho Giám đốc Mindra (QT-36.3 b). | Giám đốc Mindra mở mục "Xác nhận của Tổng giám đốc", lần lượt khi đang làm việc ở Hoàn Long và ở Mindra. | Cả hai lần đều thấy yêu cầu, cột Pháp nhân là Hoàn Long, có nút "Xác nhận", "Từ chối". |
| 4 | Mức BHXH 22% từ 01/07/2027 đang Chờ xác nhận. | Kế toán trưởng thêm một mức khác cùng mã, cùng ngày 01/07/2027. | Bị chặn theo 1a, không tạo yêu cầu thứ hai (QT-37.7 b). Danh mục tham số hiện mức 22% với nhãn "Chờ xác nhận", không có nút Sửa, Xóa. |

**Bảng 4.9 Thay đổi phải chờ Tổng giám đốc xác nhận (Release 0)**

| STT | Thay đổi | Phân hệ gốc |
| ---: | --- | --- |
| 1 | Tạo nguồn tiền, đổi người giữ quỹ, ngừng dùng và dùng lại nguồn tiền | FIN-02 FIN_Danh muc ke toan |
| 2 | Thêm mức mới, sửa hoặc xóa mức chưa dùng của tham số thuế, bảo hiểm, biểu thuế thu nhập cá nhân. Đây là thay đổi dùng chung cả nhóm | FIN-02 |
| 3 | Đổi tham số kiểm soát do Kế toán trưởng phụ trách, khi lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đang Bật (FIN-02 QT-82). Ba lựa chọn sau có hiệu lực ngay khi lưu, không cần xác nhận: lựa chọn của Tổng giám đốc, "Soát xét bút toán lập tay", "Cho phép bỏ ghi sổ" | FIN-02 |
| 4 | **Mở lại kỳ** thuộc năm đã phát hành báo cáo tài chính, khi người mở không phải Tổng giám đốc | FIN-02 |
| 5 | Sửa ngày phát hành báo cáo tài chính năm đã điền | FIN-02 |
| 6 | **Ghi sổ** **bút toán** lập tay có tỷ giá lệch quá mức chặn (tham số kiểm soát ở FIN-02, giá trị nạp sẵn 3%). Xác nhận chỉ cho phép ghi sổ; người có quyền Ghi sổ bấm ghi sổ sau đó (QT-37.4) | FIN-13 FIN_But toan va so cai |
| 7 | Xác nhận và xác nhận lại đợt số dư đầu kỳ. Khi Tổng giám đốc xác nhận, hệ thống sinh và ghi sổ bút toán số dư đầu kỳ, người ghi sổ là người đề nghị (QT-37.3) | FIN-13 |

FIN-01 FIN_Quan tri va phan quyen không có việc nào chờ Tổng giám đốc xác nhận. Việc của FIN-01 gửi Tổng giám đốc ngay, hoặc vào báo cáo cuối tháng, theo FIN-01 QT-46.

Điều kiện riêng của từng thay đổi (ai được đề nghị, cần nhập gì) mô tả ở phân hệ gốc. Hai thay đổi sau cũng phải chờ xác nhận, nhưng làm từ Release 1: lưu phiên bản luồng duyệt (FIN-06 QT-05); đặt, đổi loại cơ quan nhận tiền nộp của **đối tác**.

Đổi mã đối tác không nằm trong Bảng 4.9; việc này có luồng duyệt riêng ở FIN-03. Yêu cầu đổi mã chờ quá số ngày nhắc lại thì hệ thống nhắc người đang phải duyệt theo FIN-03 QT-24.4.

**Bảng 4.9b Dữ liệu của một yêu cầu xác nhận**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Pháp nhân của thay đổi; trống là thay đổi dùng chung cả nhóm. | Chọn từ danh sách công ty. | Không | Hoàn Long |
| 2 | Loại thay đổi | Một dòng trong Bảng 4.9. | Chọn từ Bảng 4.9, tối đa 40 ký tự khi lưu. | Có | Xác nhận đợt số dư đầu kỳ |
| 3 | Bản ghi đích | Bản ghi sẽ bị đổi; trống khi thay đổi là tạo bản ghi mới. Bút toán nháp chưa có số thì ghi số chứng từ dự kiến (FIN-13 4.4 ngoại lệ 6e). | Mã hoặc số của bản ghi. | Không | Đợt số dư đầu kỳ năm 2027 |
| 4 | Nội dung | Đổi gì, từ giá trị nào sang giá trị nào, lý do; hệ thống tự điền giá trị cũ và mới. | Chữ, không giới hạn | Có | Đang nhập, Đã xác nhận |
| 5 | Người đề nghị, thời điểm đề nghị. | Hệ thống tự ghi | Người dùng; ngày giờ dd/mm/yyyy hh:mm. | Có | Kế toán trưởng, 05/01/2027 08:40 |
| 6 | Trạng thái | Một giá trị ở Bảng 4.9c. | Chọn từ Bảng 4.9c | Có | Chờ xác nhận |
| 7 | Người quyết định, thời điểm quyết định. | Người theo QT-36.1; luôn khác người đề nghị. | Người dùng; ngày giờ dd/mm/yyyy hh:mm. | Không | Tổng giám đốc Hoàn Long, 05/01/2027 10:15 |
| 8 | Ý kiến | Ý kiến của người quyết định; bắt buộc khi từ chối. | Chữ, không giới hạn | Không | |
| 9 | Tệp căn cứ | Giấy tờ làm căn cứ cho thay đổi. Gồm tệp đang gắn với bản ghi đích, cộng tệp người đề nghị chọn ở ô "Tệp căn cứ" khi gửi (4.9 bước 2). Nguồn theo Bảng 4.9:<br>- dòng 1: quyết định mở tài khoản hoặc giao quỹ.<br>- dòng 2: văn bản quy định mức mới.<br>- dòng 3: quy chế.<br>- dòng 4, 5: văn bản đề nghị.<br>- dòng 6: bằng chứng tỷ giá.<br>- dòng 7: bảng cân đối của hệ thống cũ. | Một hoặc nhiều tệp trong **kho tệp**, tối đa 20 MB một tệp. | Không | SoDuDauKy-2027-HoanLong.xlsx |
| 10 | Đường dẫn mở bản ghi đích | Mở bản ghi đích ở phân hệ gốc. Với xác nhận đợt số dư đầu kỳ, chi tiết yêu cầu hiện thêm bảng số dư theo tài khoản, mọi tệp của đợt, tệp bảng cân đối của hệ thống cũ, và bảng so trước và sau nếu là lần xác nhận lại (FIN-13 4.12 bước 5). Với xác nhận tỷ giá, chi tiết hiện các thông tin ở FIN-13 4.4 ngoại lệ 6e. | Đường dẫn, hệ thống ghi. | Có | Đợt số dư đầu kỳ năm 2027 của Hoàn Long |

**Bảng 4.9c Trạng thái của yêu cầu xác nhận**

| STT | Trạng thái | Khi nào | Bản ghi đích |
| ---: | --- | --- | --- |
| 1 | Chờ xác nhận | Vừa tạo | Giữ giá trị cũ, bị khóa; đợt số dư đầu kỳ ở trạng thái "Chờ Tổng giám đốc xác nhận" (QT-37.1). Thay đổi tạo bản ghi mới, ví dụ mức tham số mới: mức chờ hiện trong danh mục với nhãn "Chờ xác nhận", không có nút Sửa, Xóa (QT-37.7 c) |
| 2 | Đã xác nhận | Người quyết định bấm "Xác nhận" và kiểm tra lại đạt. | Nhận giá trị mới |
| 3 | Từ chối | Người quyết định bấm "Từ chối", có ý kiến. | Giữ giá trị cũ, hết khóa |
| 4 | Đã rút | Người đề nghị bấm "Rút yêu cầu" khi còn Chờ xác nhận (QT-37.6). | Giữ giá trị cũ, hết khóa |
| 5 | Hết hiệu lực | Bảng 4.9 dòng 6: bút toán bị sửa sau khi xác nhận, trước khi ghi sổ (QT-37.4). | Bút toán giữ nội dung đã sửa, chưa ghi sổ được |

**Biểu đồ hoạt động: Xác nhận thay đổi nhạy cảm**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng lưu thay đổi nhạy cảm]
    B --> P{Người gửi là người duy nhất quyết được?}
    P -- Có --> P2{Còn Tổng giám đốc ở pháp nhân khác?}
    P2 -- Không --> Q[Không tạo yêu cầu, báo lỗi] --> Z([Kết thúc])
    P2 -- Có --> C
    P -- Không --> C{Đã có yêu cầu cùng loại đang chờ?}
    C -- Có --> D[Báo đang chờ xác nhận] --> Z
    C -- Không --> E[Tạo yêu cầu Chờ xác nhận, khóa bản ghi đích]
    E --> F[Gửi thông báo kiểm soát cho người quyết định]
    F --> G{Kết quả}
    G -- Quá số ngày nhắc lại --> R[Nhắc lại người quyết định, không ai quyết thay] --> G
    G -- Người đề nghị rút --> W[Yêu cầu Đã rút, bản ghi đích giữ nguyên] --> Z
    G -- Từ chối --> H[Yêu cầu Từ chối, bản ghi đích giữ nguyên] --> L
    G -- Xác nhận --> I{Kiểm tra lại bản ghi đích và quyền người đề nghị đạt?}
    I -- Không --> J[Báo lý do, yêu cầu vẫn chờ] --> G
    I -- Có --> K[Ghi thay đổi vào bản ghi đích, người đề nghị là người ghi sổ nếu có, ghi nhật ký] --> L
    L[Gửi tin Lark cho người đề nghị] --> Z
```

