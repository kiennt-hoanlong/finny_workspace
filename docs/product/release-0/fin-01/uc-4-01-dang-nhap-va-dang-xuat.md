# FIN-01 UC 4.1 Đăng nhập và đăng xuất

> Chép từ đặc tả FIN-01 v2.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-10. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.1 Đăng nhập và đăng xuất

**Chuẩn tham chiếu:** **NIST SP 800-63B** (mục 2.3, thủ tục 3).

**Khác MISA:** **MISA** đăng nhập bằng tài khoản MISA ID và có chức năng quên mật khẩu tự đặt lại. Finny Release 0 đăng nhập bằng email, mật khẩu riêng của Finny; quên mật khẩu thì nhờ **quản trị viên** cấp lại **mật khẩu tạm**.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Đăng nhập và đăng xuất |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Mọi người dùng cần đăng nhập bằng email, mật khẩu và đăng xuất khi xong việc, để chỉ mình họ dùng được tài khoản của mình. Tài khoản tự **khóa tạm** khi bị nhập sai nhiều lần, để người khác không dò được mật khẩu. |
| Tác nhân | **Người dùng** |
| Mô tả ngắn | Người dùng vào Finny bằng email và mật khẩu, làm việc trong một **phiên đăng nhập**, và đăng xuất khi xong việc. |
| Điều kiện kích hoạt | Người dùng mở Finny khi chưa có phiên còn hiệu lực, hoặc bấm "Đăng xuất". |
| Điều kiện trước | Hệ thống đang chạy. <br>Email đã có **tài khoản người dùng** (nếu không, chỉ ghi lượt thất bại và đếm số lần sai theo cặp email và **địa chỉ IP**, QT-05). |
| Quan hệ | Mở rộng: Đổi mật khẩu (4.2) khi đang dùng **mật khẩu tạm**. |
| Quy tắc áp dụng | QT-01, QT-03 đến QT-08, QT-10, QT-43.4, QT-48 |
| Kết quả | Một phiên đăng nhập mới với **pháp nhân đang làm việc**. <br>Một **lượt đăng nhập** được ghi. |
| Kết quả khi không thành công | Không tạo phiên. <br>Ghi một lượt đăng nhập thất bại kèm lý do. <br>Người dùng ở lại màn hình đăng nhập với câu báo ở luồng ngoại lệ. |

**Wireframe: Màn hình đăng nhập**

```wireframe
<div class="wf-screen">
  <div class="wf-main">
    <div class="wf-head">
      <h4>Đăng nhập <b class="wf-n">1</b></h4>
      <small>Finny</small>
    </div>
    <div class="wf-msg err">Bạn đã nhập sai 5 lần. Tài khoản bị khóa tạm đến 09:20 và hệ thống đã gửi email báo cho chủ tài khoản. Hãy thử lại sau <b class="wf-n">3b</b></div>
    <div class="wf-form">
      <div class="wf-f full">
        <label>Email <i>*</i></label>
        <span class="wf-in">qc@mindra.vn</span>
      </div>
      <div class="wf-f full">
        <label>Mật khẩu <i>*</i></label>
        <span class="wf-in">••••••••</span>
        <button class="wf-b">Hiện</button>
      </div>
    </div>
    <div class="wf-foot">
      <button class="wf-b primary">Đăng nhập</button> <b class="wf-n">2</b>
    </div>
    <p><small>Quên mật khẩu? Hãy nhờ quản trị viên cấp lại mật khẩu tạm</small> <b class="wf-n">2a</b></p>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3b, qc@mindra.vn nhập sai mật khẩu lần thứ 5 lúc 09:05, tài khoản bị khóa tạm 15 phút theo QT-05.</p>
```

**Luồng chính (đăng nhập)**

1. Hệ thống hiện màn hình đăng nhập gồm ô Email, ô Mật khẩu và nút "Đăng nhập". Người dùng mở Finny trong Lark và đã liên kết tài khoản Lark thì Finny tự đăng nhập, không hiện màn hình này. Luồng đó theo FIN-04 QT-45; lượt đăng nhập ghi cách "Qua Lark" (QT-06 e). Chưa liên kết, hoặc Lark không xác nhận được người mở, thì hiện màn hình này như thường. Màn hình có hai dòng chữ gợi ý. Một dòng khẩu hiệu ngắn của Finny nằm gần tên Finny ở đầu màn hình. Một dòng nhắc "Dùng email công ty…" nằm gần ô Email, để người dùng nhập đúng email đã được khai báo cho tài khoản (QT-01). Hai dòng này chỉ để nhắc, không kiểm tra gì.
2. Người dùng nhập email, mật khẩu, bấm "Đăng nhập".
3. Hệ thống kiểm tra lần lượt: cặp email và địa chỉ IP không đang **khóa tạm** (QT-05), tài khoản có tồn tại, mật khẩu khớp, tài khoản **đang hoạt động**, mật khẩu tạm (nếu có) còn hạn.
4. Hệ thống đặt số lần sai về 0, ghi thời điểm đăng nhập và một lượt đăng nhập thành công, cách đăng nhập "Mật khẩu" (QT-05, QT-06).
5. Hệ thống tạo phiên đăng nhập theo QT-07 và chọn pháp nhân đang làm việc theo QT-08.
6. Hệ thống mở trang chủ của pháp nhân đang làm việc.

**Luồng đăng xuất**

1. Người dùng bấm "Đăng xuất" ở góc trên màn hình.
2. Hệ thống kết thúc phiên hiện tại và trở về màn hình đăng nhập. Phiên trên thiết bị khác không bị ảnh hưởng.
3. Đang có biểu mẫu chưa lưu thì hệ thống hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?" với hai nút "Ở lại" và "Vẫn đăng xuất"; chọn "Ở lại" thì không đăng xuất, dữ liệu trên biểu mẫu giữ nguyên.

**Luồng ngoại lệ**

1. 2a. Quên mật khẩu: Release 0 không có chức năng tự đặt lại. Dưới nút "Đăng nhập" luôn có dòng chữ nhỏ "Quên mật khẩu? Hãy nhờ quản trị viên cấp lại mật khẩu tạm". Người dùng nhờ **quản trị viên** cấp lại mật khẩu tạm (4.4). Quản trị viên duy nhất của **pháp nhân** quên mật khẩu thì báo **Tổng giám đốc** Hoàn Long để khôi phục theo QT-48.
2. 2b. Bỏ trống Email hoặc Mật khẩu: đánh dấu đỏ ô trống, hiện "Chưa nhập Mật khẩu. Hãy nhập đủ email và mật khẩu", không ghi lượt đăng nhập, không tăng số lần sai. Email sai dạng hoặc dài quá 254 ký tự thì xử lý như 3a, để câu báo không khác nhau; lượt đăng nhập ghi email là "không hợp lệ" (QT-06).
3. 3a. Email không có trong hệ thống hoặc mật khẩu không khớp: hiện "Email hoặc mật khẩu không đúng. Hãy nhập lại", ghi lượt thất bại kèm lý do. Câu báo giống nhau cho cả hai trường hợp, để không lộ email nào đang có tài khoản. Số lần sai của cặp email và địa chỉ IP tăng 1, kể cả email không có tài khoản (QT-05).
4. 3b. Lần sai thứ 5 liên tiếp từ cùng địa chỉ IP, kể cả với email không có tài khoản: hệ thống khóa tạm email đó với địa chỉ IP đó theo QT-05, không kết thúc phiên đang mở của tài khoản, và hiện "Bạn đã nhập sai 5 lần. Tài khoản bị khóa tạm đến 09:20 và hệ thống đã gửi email báo cho chủ tài khoản. Hãy thử lại sau". Câu báo giống nhau dù email có tài khoản hay không, và dù **email bảo mật** chưa gửi vì quá hạn mức một email mỗi giờ (QT-05), như 3a.
5. 3c. Email đang khóa tạm với địa chỉ IP đang dùng, có tài khoản hay không: hiện "Tài khoản đang bị khóa tạm đến 09:20. Hãy thử lại sau", không kiểm tra mật khẩu, ghi lượt thất bại, không tăng số lần sai (QT-05). Nút "Đăng nhập" mờ và không bấm được khi ô Email vẫn là email đang khóa tạm; đổi ô Email thì nút bật lại, vì khóa tạm tính theo từng cặp email và địa chỉ IP (QT-05).
6. 3d. Tài khoản Đã khóa và mật khẩu đúng: hiện "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên", ghi lượt thất bại. Tài khoản của người giữ **vai trò** Quản trị thì hiện "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên khác, hoặc báo Tổng giám đốc Hoàn Long nếu bạn là quản trị viên duy nhất". Mật khẩu sai thì xử lý như 3a, để người đoán mò không biết tài khoản đã bị khóa. Tài khoản Đã khóa của người đã nghỉ việc (QT-43.4) và mật khẩu đúng: hiện "Tài khoản đã bị khóa vì bạn đã nghỉ việc. Nếu bạn vẫn đang làm, hãy báo bộ phận Nhân sự", ghi lượt thất bại. Quản trị viên không mở khóa được tài khoản này (QT-10 f).
7. 3e. Mật khẩu tạm đã quá hạn: hiện "Mật khẩu tạm đã hết hạn. Hãy nhờ quản trị viên cấp lại", ghi lượt thất bại. Tài khoản của người giữ vai trò Quản trị thì hiện "Mật khẩu tạm đã hết hạn. Hãy nhờ quản trị viên cấp lại, hoặc báo Tổng giám đốc Hoàn Long nếu bạn là quản trị viên duy nhất". Ở bước này mật khẩu đã khớp, nên tách câu theo người không làm lộ gì.
8. 3f. Một email bị sai đủ 20 lần trong 1 giờ, cộng từ mọi địa chỉ IP: hệ thống vẫn hiện câu ở 3a hoặc 3b, không khóa thêm, và gửi chủ tài khoản email bảo mật "Finny: nhiều lần nhập sai mật khẩu" ở Bảng 3.3d, nhiều nhất một email trong 1 giờ (QT-05b).
9. 5a. Người dùng đang dùng mật khẩu tạm: hệ thống mở ngay màn hình đổi mật khẩu (4.2) và hiện "Bạn đang dùng mật khẩu tạm. Hãy đổi mật khẩu trước khi tiếp tục". Đổi xong, mọi phiên kết thúc (QT-07); người dùng đăng nhập lại bằng mật khẩu mới rồi mới tới bước 6.
10. 5b. Người dùng chỉ còn **vai trò** ở **pháp nhân** đang ngừng hoạt động: hệ thống vào pháp nhân đó ở chế độ chỉ xem, hiện câu ở 4.3 bước 3c (QT-08 a, QT-16.2). Người dùng không có vai trò ở pháp nhân nào: phiên không có pháp nhân đang làm việc, hệ thống chỉ mở trang "Hồ sơ của tôi" và hiện "Tài khoản chưa có vai trò ở pháp nhân nào. Hãy liên hệ quản trị viên".
11. 5c. Người dùng là **người đã nghỉ việc** mà tài khoản còn mở: phiên không có pháp nhân đang làm việc. Hệ thống chỉ mở trang "Hồ sơ của tôi", dù người đó còn vai trò. Người đó chỉ xem trang này và đăng xuất được (QT-43.4 e), và hiện "Bạn đã nghỉ việc ở mọi công ty nên chỉ xem được Hồ sơ của tôi. Nếu bạn đã đi làm lại, hãy báo bộ phận Nhân sự".
12. 5d. Pháp nhân mặc định đang ngừng hoạt động, hoặc người dùng không còn vai trò ở đó: hệ thống vào pháp nhân thay theo QT-08b. Pháp nhân mặc định ngừng hoạt động thì hiện "Mindra đang ngừng hoạt động nên bạn đang làm việc ở Hoàn Long". Không còn vai trò thì hiện "Bạn không còn vai trò ở Mindra nên đang làm việc ở Hoàn Long".
13. 6a. Phiên hết hạn hoặc bị kết thúc trong lúc làm việc: ở thao tác kế tiếp, hệ thống về màn hình đăng nhập và hiện "Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại". Ô Email giữ lại địa chỉ người dùng đã dùng, ô Mật khẩu để trống.
14. 6b. Vai trò của người dùng tại pháp nhân đang làm việc không có ô quyền nào, ví dụ vai trò Thủ quỹ ở Release 0: trang chủ hiện "Vai trò của bạn tại Hoàn Long chưa có màn hình nào ở bản hiện tại. Bạn vẫn dùng được trang Hồ sơ của tôi và mục Liên kết tài khoản Lark".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận QC đăng nhập lúc 08:00, không thao tác gì từ 09:00 | Thao tác lúc 09:31 | Phiên đã quá 30 phút không thao tác nên hết hạn.<br>Hệ thống về màn hình đăng nhập, hiện câu ở bước 6a (QT-07) |
| 2 | Trưởng bộ phận QC đăng nhập lúc 08:00 và thao tác liên tục | Thao tác lúc 20:01 | Phiên đã quá 12 giờ nên hết hạn.<br>Hệ thống hiện câu ở bước 6a (QT-07) |
| 3 | Email qc@mindra.vn bị nhập sai mật khẩu 20 lần trong 1 giờ, từ 5 địa chỉ IP khác nhau, mỗi địa chỉ 4 lần | Nhập sai lần thứ 20 lúc 09:15 | Tài khoản không bị khóa, số lần sai của từng cặp email và địa chỉ IP vẫn như cũ.<br>Màn hình hiện câu ở bước 3a.<br>Chủ tài khoản nhận 1 email bảo mật "Finny: nhiều lần nhập sai mật khẩu" (Bảng 3.3d); lần sai thứ 21 trong cùng giờ không gửi thêm email.<br>Có 20 lượt đăng nhập thất bại, mỗi lượt ghi email, địa chỉ IP, lý do (QT-06) |
| 4 | Người dùng đang nhập dở biểu mẫu sửa hồ sơ nhân viên | Bấm "Đăng xuất", chọn "Ở lại" | Hệ thống hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?".<br>Phiên vẫn mở, dữ liệu trên biểu mẫu giữ nguyên, không ghi dòng nhật ký nào |

**Bảng 4.1 Dữ liệu đăng nhập**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Email | Email đã khai báo cho tài khoản (QT-01). | Chữ, tối đa 254 ký tự, dạng email. | Có | qc@mindra.vn |
| 2 | Mật khẩu | Hiện dạng dấu chấm, có nút "Hiện mật khẩu" và "Ẩn mật khẩu". | Chữ, tối đa 128 ký tự. <br>Luật thành phần của QT-03 (chữ và số, **danh sách mật khẩu phổ biến**) chỉ kiểm khi đặt mật khẩu mới, không kiểm lúc đăng nhập. | Có | |

**Biểu đồ hoạt động: Đăng nhập**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng nhập email, mật khẩu]
    B --> C{Cặp email và IP đang khóa tạm?}
    C -- Có --> D[Báo đang khóa tạm, ghi lượt thất bại] --> Z([Kết thúc])
    C -- Không --> E{Email và mật khẩu đúng?}
    E -- Không --> F[Báo email hoặc mật khẩu không đúng, ghi lượt thất bại]
    F --> F3[Tăng số lần sai của cặp email và địa chỉ IP thêm 1]
    F3 --> G{Sai đủ 5 lần liên tiếp?}
    G -- Có --> H[Khóa tạm email với địa chỉ IP này 15 phút, gửi email cho chủ tài khoản nếu có] --> Z
    G -- Không --> B
    E -- Có --> Q{Tài khoản Đã khóa?}
    Q -- Có --> R[Báo tài khoản đã bị khóa, ghi lượt thất bại] --> Z
    Q -- Không --> I{Mật khẩu tạm hết hạn?}
    I -- Có --> J[Báo mật khẩu tạm hết hạn, ghi lượt thất bại] --> Z
    I -- Không --> K[Đặt số lần sai về 0, ghi lượt thành công, tạo phiên]
    K --> L{Đang dùng mật khẩu tạm?}
    L -- Có --> M[Bắt đổi mật khẩu, kết thúc mọi phiên]
    M --> B
    L -- Không --> S{Có vai trò ở pháp nhân đang hoạt động và chưa nghỉ việc?}
    S -- Không --> T[Chỉ mở Hồ sơ của tôi, chưa có vai trò thì báo chưa được gán vai trò] --> P
    S -- Có --> U[Chọn pháp nhân đang làm việc theo pháp nhân mặc định]
    U --> N[Mở trang chủ của pháp nhân đang làm việc]
    N --> P([Kết thúc])
```

