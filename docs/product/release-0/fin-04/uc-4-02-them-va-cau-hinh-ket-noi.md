# FIN-04 UC 4.2 Thêm và cấu hình kết nối

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Thêm và cấu hình kết nối

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm và cấu hình kết nối |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên cần thêm, sửa và kiểm tra kết nối, để Finny gửi được thông báo và trao đổi được dữ liệu, kể cả khi hệ thống ngoài đổi khóa. Kết nối Ngân hàng giúp Finny tự lấy tỷ giá của nhiều ngân hàng, kế toán không phải nhập tay. |
| Tác nhân | Người có quyền Tạo (thêm); Người có quyền Sửa (sửa) |
| Mô tả ngắn | **Người dùng** khai báo một **kết nối** mới tới **hệ thống ngoài**. Với kết nối đã có, người dùng sửa **cấu hình**, **lịch chạy**, **khóa truy cập**. |
| Điều kiện kích hoạt | Thêm: người dùng có quyền Tạo trên FIN-04. Sửa: người dùng có quyền Sửa trên FIN-04. Với kết nối Lark: **ứng dụng Finny trên Lark** đã được tạo và được người quản trị Lark của công ty duyệt. |
| Điều kiện trước | Thêm cần quyền Tạo, sửa và **kiểm tra kết nối** cần quyền Sửa trên FIN-04. Công ty của kết nối đang hoạt động. Kết nối dùng chung không xét điều kiện này (QT-42). Kết nối Email đã có từ bước cài đặt (QT-39). |
| Quy tắc áp dụng | QT-01 đến QT-06, QT-08, QT-09, QT-30, QT-34, QT-35, QT-36, QT-38, QT-39, QT-40, QT-42 |
| Kết quả | Kết nối được lưu với trạng thái đã chọn (mặc định Đang dùng). Khóa truy cập đã **mã hóa**. Tổng giám đốc nhận **thông báo kiểm soát**. |
| Kết quả khi không thành công | Kết nối không được lưu, hệ thống hiện lỗi theo luồng ngoại lệ. Hệ thống không ghi nhật ký, không gửi thông báo kiểm soát. Kiểm tra kết nối không được thì hệ thống hiện lý do và ghi nhật ký truy cập (QT-40). **Trạng thái kết nối** giữ nguyên. |

**Wireframe: Biểu mẫu thêm kết nối và biểu mẫu sửa kết nối**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Thêm kết nối</h4></div>
    <div class="wf-form">
      <div class="wf-f"><label>Mã kết nối <i>*</i></label><span class="wf-in">TASKY-MDR</span> <b class="wf-n">3</b></div>
      <div class="wf-f"><label>Tên kết nối <i>*</i></label><span class="wf-in">Tasky dự án Mindra</span></div>
      <div class="wf-f"><label>Loại hệ thống <i>*</i></label><span class="wf-in sel">Tasky</span></div>
      <div class="wf-f"><label>Pháp nhân</label><span class="wf-in sel">Mindra</span><small>Để trống là dùng chung mọi pháp nhân</small></div>
      <div class="wf-f"><label>Trạng thái <i>*</i></label><span class="wf-rad on">Đang dùng</span> <span class="wf-rad">Ngừng dùng</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Khóa truy cập</label><span class="wf-in">••••••••</span></div>
      <h5 class="wf-sec">Cấu hình</h5>
      <div class="wf-f full"><label>Thiết lập kết nối <i>*</i></label><span class="wf-in">Địa chỉ hệ thống ngoài: https://tasky.example.com</span></div>
      <div class="wf-f full">
        <label>Loại dữ liệu đồng bộ và chiều, lịch chạy</label>
        <table class="wf-t">
          <thead>
            <tr><th>Loại dữ liệu đồng bộ</th><th>Chiều</th><th>Lịch chạy</th><th></th></tr>
          </thead>
          <tbody>
            <tr><td><span class="wf-in sel">Dự án</span></td><td><span class="wf-in sel">Nhận về</span></td><td>Hằng ngày <span class="wf-in sel">02:00</span></td><td><button class="wf-b">×</button></td></tr>
            <tr><td><span class="wf-in sel ph">Chọn loại dữ liệu</span></td><td><span class="wf-in sel ph">Chọn chiều</span></td><td>Hằng ngày <span class="wf-in sel ph">Chọn giờ, để trống thì chỉ chạy thủ công</span></td><td><button class="wf-b">×</button></td></tr>
          </tbody>
        </table>
      </div>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 3, đã nhập kết nối TASKY-MDR, chưa bấm Lưu. Ô Thiết lập kết nối hiện các ô của loại hệ thống Tasky theo Bảng 4.2a; ô Loại dữ liệu chỉ có các loại dùng được theo Bảng 4.2b. Chọn loại hệ thống Lark thì ô pháp nhân bị khóa ở Dùng chung. Nút × bỏ một dòng loại dữ liệu.</p>
<p class="wf-cap"><b>Biểu mẫu sửa kết nối đang Lỗi kết nối (luồng sửa)</b></p>
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head"><h4>Sửa kết nối LARK</h4></div>
    <div class="wf-form">
      <div class="wf-f"><label>Mã kết nối <i>*</i></label><span class="wf-in ro">LARK</span></div>
      <div class="wf-f"><label>Loại hệ thống <i>*</i></label><span class="wf-in ro">Lark</span></div>
      <div class="wf-f"><label>Pháp nhân</label><span class="wf-in ro">Dùng chung</span></div>
      <div class="wf-f"><label>Khóa truy cập</label><span class="wf-in ph">Nhập khóa mới</span><small>Đã có khóa, nhập khóa mới để thay</small></div>
      <div class="wf-f full"><label>Thiết lập kết nối <i>*</i></label><span class="wf-in">Mã ứng dụng Finny trên Lark: cli_a61f0c</span></div>
      <div class="wf-f full"><label>Loại dữ liệu đồng bộ và chiều, lịch chạy</label><span class="wf-in">Đối tác · Nhận về · Hằng ngày 07:00</span> <button class="wf-b">×</button></div>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: 10/06/2027, quản trị viên bấm "Nhập khóa mới" trên thẻ LARK đang Lỗi kết nối; ô mã và loại hệ thống khóa vì LARK đã có lượt đồng bộ; con trỏ ở ô khóa truy cập đang trống. Lưu xong, quản trị viên bấm "Kiểm tra kết nối" để LARK trở về Đang dùng.</p>
```

**Luồng chính (thêm mới)**

1. Người dùng bấm "Thêm kết nối".
2. Hệ thống mở biểu mẫu, chọn sẵn trạng thái Đang dùng và phạm vi Dùng chung.
3. Người dùng nhập thông tin theo Bảng 4.2. Phần cấu hình hiện các ô phù hợp với loại hệ thống đã chọn. Chọn loại hệ thống Lark hoặc Email thì ô Pháp nhân bị khóa ở Dùng chung, ô trạng thái khóa ở Đang dùng (QT-08, QT-39).
4. Người dùng bấm "Lưu".
5. Hệ thống kiểm tra dữ liệu theo thứ tự 5a đến 5j và dừng ở câu đầu tiên vướng.
6. Hệ thống mã hóa khóa truy cập, lưu kết nối, ghi nhật ký. Hệ thống hiện "Đã thêm kết nối TASKY-MDR" và mở trang chi tiết. Khóa truy cập từ lúc này chỉ hiện **dạng che**.
7. Hệ thống gửi thông báo kiểm soát cho Tổng giám đốc qua Lark và email, nêu ai thêm kết nối nào, lúc nào (QT-35, QT-36).

**Luồng ngoại lệ**

- 5a. Thiếu trường bắt buộc: hệ thống đánh dấu đỏ trường thiếu, hiện "Chưa nhập Tên kết nối. Hãy nhập Tên kết nối", không lưu (QT-04).
- 5b. Mã kết nối đã tồn tại: hiện "Mã kết nối đã được dùng. Hãy nhập mã khác", không lưu (QT-01).
- 5c. Loại hệ thống là Lark và hệ thống đã có một kết nối Lark khác: hiện "Đã có kết nối Lark LARK, dùng chung cho mọi pháp nhân. Hãy sửa kết nối LARK thay vì thêm mới", không lưu (QT-08).
- 5d. Một dòng lịch chạy chưa chọn loại dữ liệu, hoặc giờ chạy không hợp lệ: hiện "Lịch chạy không hợp lệ. Hãy chọn loại dữ liệu và nhập giờ chạy dạng hh:mm", không lưu (QT-09).
- 5e. Loại hệ thống là Lark mà yêu cầu gửi lên có chọn công ty: hiện "Kết nối Lark dùng chung cho mọi pháp nhân. Hãy để trống ô pháp nhân", không lưu (QT-08). Trường hợp này xảy ra khi yêu cầu gửi bằng cách khác, không qua biểu mẫu.
- 5f. Cùng một loại dữ liệu được khai hai lần: hiện "Mỗi loại dữ liệu chỉ khai một lần, với một chiều. Hãy bỏ dòng trùng", không lưu (QT-09).
- 5g. Loại hệ thống là Ngân hàng mà có loại dữ liệu chọn **chiều** Gửi đi: hiện "Kết nối ngân hàng chỉ được chiều Nhận về. Hãy chọn chiều Nhận về", không lưu (QT-38).
- 5h. Loại hệ thống là Email và hệ thống đã có kết nối Email: hiện "Đã có kết nối Email EMAIL. Hãy sửa kết nối EMAIL thay vì thêm mới", không lưu (QT-39).
- 5i. Công ty đã chọn đang Ngừng hoạt động: hiện "Pháp nhân Mindra đang ngừng hoạt động. Hãy chọn pháp nhân khác hoặc để trống", không lưu (QT-42).
- 5j. Loại dữ liệu chưa dùng được với loại hệ thống đã chọn (Bảng 4.2b): hiện "Loại dữ liệu này chưa dùng được với kết nối Ngân hàng ở bản hiện tại. Hãy bỏ dòng này", không lưu. Trường hợp này xảy ra khi yêu cầu gửi bằng cách khác, không qua biểu mẫu.

**Luồng sửa**

1. Người dùng mở chi tiết kết nối, bấm "Sửa". Bấm "Nhập khóa mới" trên thẻ kết nối Lỗi kết nối (4.1 bước 2c) cũng mở biểu mẫu này, con trỏ đặt sẵn ở ô khóa truy cập.
2. Hệ thống mở biểu mẫu với dữ liệu hiện tại. Kết nối đã có **lượt đồng bộ** hoặc **liên kết mã** thì ô mã và ô loại hệ thống không sửa được (QT-01, QT-02). Ô khóa truy cập để trống, kèm ghi chú "Đã có khóa, nhập khóa mới để thay". Với kết nối Lark và Email, ô Pháp nhân luôn khóa ở Dùng chung, ô trạng thái không có lựa chọn Ngừng dùng (QT-08, QT-39).
3. Người dùng sửa, bấm "Lưu". Để trống ô khóa truy cập thì giữ khóa cũ. Nhập giá trị mới thì khóa cũ bị thay (QT-05). Bấm "×" để bỏ một dòng loại dữ liệu: loại đó thôi đồng bộ từ lúc lưu, lịch sử đồng bộ cũ và liên kết mã giữ nguyên. Việc bỏ dòng tính là đổi cấu hình (QT-36). Ví dụ: muốn tắt đồng bộ Đối tác của LARK thì bỏ dòng Đối tác.
4. Hệ thống kiểm tra như bước 5 của luồng thêm mới, không tính chính kết nối đang sửa. Ví dụ: 5c chỉ chặn khi đã có một kết nối Lark khác. Kết nối riêng của công ty Ngừng hoạt động thì nút "Sửa" không hiện (QT-42). Hệ thống lưu và ghi nhật ký giá trị trước, sau. Nhật ký chỉ ghi "đã đổi khóa truy cập", không ghi giá trị khóa. Hệ thống hiện "Đã lưu kết nối TASKY-MDR. Lịch chạy mới áp dụng từ lần chạy kế tiếp".
5. Cấu hình hoặc khóa truy cập thay đổi thì hệ thống gửi thông báo kiểm soát cho Tổng giám đốc. Tin nêu giá trị cấu hình trước và sau. Với khóa truy cập, tin chỉ ghi "đã đổi khóa truy cập" (QT-05, QT-36). Với kết nối Email hoặc Lark, tin này gửi bằng cấu hình cũ, trước khi hệ thống lưu ở bước 4 (QT-36). Một lần lưu chỉ sinh một tin cho mỗi người nhận, mỗi kênh, nêu mọi mục đã đổi (QT-36 e).
6. Lịch chạy mới áp dụng từ lần chạy kế tiếp (QT-09).

**Luồng kiểm tra kết nối**

1. Người có quyền Sửa bấm "Kiểm tra kết nối" ở trang chi tiết kết nối (wireframe 4.3). Nút không hiện với kết nối Ngừng dùng và với kết nối riêng của công ty Ngừng hoạt động (QT-42).
2. Hệ thống thử kết nối bằng cấu hình và khóa truy cập đã lưu. Với kết nối Email, hệ thống gửi một thư thử tới email đăng nhập của người bấm (QT-40). Trong lúc chờ, nút đổi thành "Đang kiểm tra…" và bị khóa tới khi có kết quả.
3. Hệ thống hiện "Kết nối được LARK" và ghi **nhật ký truy cập**. Hệ thống không tạo lượt đồng bộ. Kết nối đang Lỗi kết nối thì hệ thống trả về Đang dùng, ghi nhật ký và gửi thông báo kiểm soát (QT-36, QT-40 d). Kết nối đang Đang dùng thì trạng thái giữ nguyên.

**Luồng ngoại lệ** (luồng kiểm tra kết nối)

- 2a. Hệ thống ngoài từ chối khóa: hiện "Không kết nối được TASKY-MDR: Khóa truy cập bị từ chối. Hãy kiểm tra thiết lập kết nối và khóa truy cập". Trạng thái kết nối giữ nguyên. Hệ thống vẫn ghi nhật ký truy cập (QT-40).
- 2b. Hệ thống ngoài không phản hồi: hiện "Không kết nối được TASKY-MDR: Hệ thống ngoài không phản hồi. Hãy thử lại sau". Trạng thái kết nối giữ nguyên. Hệ thống vẫn ghi nhật ký truy cập (QT-40).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kế toán trưởng chỉ có quyền Xem trên FIN-04 | Mở danh sách kết nối, rồi mở trang chi tiết LARK | Không có nút "Thêm kết nối", "Sửa", "Kiểm tra kết nối". Kiểm cùng FIN-01 FIN_Quan tri va phan quyen |
| 2 | Một kết nối loại Ngân hàng khai riêng cho Mindra | Kế toán trưởng mở danh sách ngân hàng lấy tỷ giá của Hoàn Long | Kết nối đó không có trong danh sách để chọn (QT-34). Kiểm cùng FIN-02 FIN_Danh muc ke toan |

**Bảng 4.2 Dữ liệu nhập của kết nối**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã kết nối | Duy nhất trong toàn hệ thống (QT-01). | Chữ, tối đa 50 ký tự, không dấu cách | Có | LARK |
| 2 | Tên kết nối | Tên gọi để nhận biết trên thẻ. | Chữ, tối đa 200 ký tự | Có | Lark dùng chung |
| 3 | Loại hệ thống | Tasky, Lark, Email, MISA, Ngân hàng, Sàn thương mại điện tử. | Chọn từ danh sách | Có | Lark |
| 4 | Pháp nhân | Công ty của kết nối. Để trống là dùng chung mọi công ty (QT-03). Ô trống hiện chữ "Dùng chung". Kết nối Lark và Email luôn để trống (QT-08, QT-39). | Chọn từ công ty đang hoạt động | Không | Dùng chung |
| 5 | **Thiết lập kết nối** | Phần cấu hình riêng theo loại hệ thống. Các ô theo Bảng 4.2a. | Các ô theo loại hệ thống. Địa chỉ là địa chỉ trang web | Có | Mã ứng dụng cli_a61f0c |
| 6 | **Loại dữ liệu đồng bộ** và **chiều** | Phần cấu hình: kết nối này **đồng bộ** những loại dữ liệu nào. Mỗi loại khai một lần với một chiều, Nhận về hoặc Gửi đi (QT-09). Kết nối Ngân hàng chỉ được Nhận về (QT-38). Loại dùng được theo loại hệ thống ở Bảng 4.2b. | Chọn từ danh sách | Không | **Dự án**, Nhận về |
| 7 | Lịch chạy | Phần cấu hình: giờ chạy tự động của từng loại dữ liệu. Để trống thì chỉ chạy thủ công (QT-09). | Chữ "Hằng ngày" cố định, kèm ô chọn giờ dạng hh:mm theo giờ Việt Nam | Không | Hằng ngày 02:00 |
| 8 | Khóa truy cập | Chuỗi ký tự bí mật do hệ thống ngoài cấp. Lưu ở dạng đã mã hóa, không hiện lại (QT-05). | Chữ, nhập ở ô che ký tự | Không | •••••••• |
| 9 | Trạng thái | Người dùng chọn Đang dùng hoặc Ngừng dùng. Kết nối Lark và Email luôn Đang dùng. Lỗi kết nối do hệ thống tự đặt (QT-06). | Chọn từ danh sách | Có | Đang dùng |

Các trường 5, 6, 7 hợp thành phần Cấu hình của kết nối. Cách khai cho hai trường hợp thường gặp:
- Kết nối Lark ở Release 0 khai trường 6 là **Đối tác**, chiều Nhận về, để nhận đối tác (QT-19). Để trống trường 7 thì đối tác chỉ đồng bộ khi người dùng bấm "Chạy đồng bộ". Kết nối Lark chưa khai trường 6 vẫn gửi được **thông báo**.
- Kết nối loại Ngân hàng dùng để lấy **tỷ giá** khai trường 6 là Tỷ giá, chiều Nhận về. Trường 7 là giờ lấy hằng ngày (QT-34). Sau đó kết nối này được chọn ở từng **ngân hàng lấy tỷ giá** tại FIN-02.

**Bảng 4.2a Ô Thiết lập kết nối theo loại hệ thống**

Khóa truy cập (trường 8) nhập ở ô riêng, không nằm trong bảng này.

| STT | Loại hệ thống | Ô | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- |
| 1 | Email | Địa chỉ gửi thư | Có | thongbao@hoanlong.vn |
| 2 | Email | Tên người gửi hiển thị | Có | Finny Hoàn Long |
| 3 | Email | Máy chủ gửi thư | Có | smtp.hoanlong.vn |
| 4 | Email | Cổng | Có | 587 |
| 5 | Email | Cách bảo mật đường truyền: chọn một trong hai cách máy chủ thư hỗ trợ. Mật khẩu hộp thư nhập ở ô Khóa truy cập | Có | Mã hóa khi bắt đầu gửi |
| 6 | Lark | Mã ứng dụng Finny trên Lark | Có | cli_a61f0c |
| 7 | Tasky | Địa chỉ hệ thống ngoài | Có | https://tasky.example.com |
| 8 | Ngân hàng | Địa chỉ dịch vụ tỷ giá của ngân hàng | Có | https://tygia.vidu.vn |
| 9 | MISA, Sàn thương mại điện tử | Địa chỉ hệ thống ngoài | Có | https://misa.vidu.vn |

**Bảng 4.2b Loại dữ liệu dùng được ở Release 0**

Loại dữ liệu không có trong bảng thì không có trong ô chọn của biểu mẫu (bước 5j). Lý do: lượt của loại đó chưa được mô tả ở Release 0, có nút Chạy đồng bộ mà không chạy được.

| STT | Loại hệ thống | Loại dữ liệu, chiều | Ghi chú |
| ---: | --- | --- | --- |
| 1 | Tasky | Dự án, Nhận về | FIN-02 ghi dữ liệu dự án |
| 2 | Lark | Đối tác, Nhận về | Qua lượt nhập của FIN-03 (QT-33a) |
| 3 | Ngân hàng | Tỷ giá, Nhận về | QT-34. Dòng sao kê ngân hàng từ release sau |
| 4 | Email | Không có | Chỉ gửi thông báo |
| 5 | MISA | Không có | Đợt chuyển sổ MISA ở Release 3 |
| 6 | Sàn thương mại điện tử | Không có | Từ release sau |

**Biểu đồ hoạt động: Thêm kết nối**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng bấm Thêm kết nối]
    B --> C[Người dùng nhập thông tin, bấm Lưu]
    C --> D{Đủ trường bắt buộc?}
    D -- Không --> E[Báo lỗi tại trường] --> C
    D -- Có --> F{Trùng mã?}
    F -- Có --> E
    F -- Không --> G{Loại Lark hoặc Email và đã có kết nối cùng loại?}
    G -- Có --> E
    G -- Không --> H[Mã hóa khóa truy cập]
    H --> I[Lưu kết nối, ghi nhật ký]
    I --> K[Mở trang chi tiết, khóa truy cập hiện dạng che]
    K --> M[Gửi thông báo kiểm soát cho Tổng giám đốc qua Lark và email] --> L([Kết thúc])
```

