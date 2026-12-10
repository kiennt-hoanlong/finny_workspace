# FIN-04 UC 4.7 Gửi thông báo qua Lark và email

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Gửi thông báo qua Lark và email

| Mục | Nội dung |
| --- | --- |
| Tên use case | Gửi thông báo qua Lark và email |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Mọi người dùng cần nhận thông báo trên Lark kèm đường dẫn mở đúng bản ghi, để mở Finny đúng chỗ bằng một lần bấm. Tổng giám đốc cần nhận thông báo kiểm soát qua Lark và email, để biết ngay mọi thay đổi nhạy cảm. Chủ tài khoản cần nhận email bảo mật đúng địa chỉ, không lộ mật khẩu tạm. |
| Tác nhân | Hệ thống |
| Mô tả ngắn | Khi một **phân hệ** có việc cần báo cho **người dùng**, hệ thống gửi tin qua Lark hoặc email theo **nhóm thông báo**. Tin kèm **đường dẫn** mở đúng **bản ghi** trên Finny. Hệ thống ghi lại kết quả gửi. **Thông báo kiểm soát** đi cả hai kênh. |
| Điều kiện kích hoạt | Một phân hệ phát sinh sự kiện cần báo. Sự kiện theo cột "Dùng cho" của Bảng 4.7c và danh sách sự kiện kiểm soát ở Bảng 4.7b. |
| Điều kiện trước | **Kết nối** Email đã có (QT-39). **Thông báo** kênh Lark cần kết nối Lark đã khai. Không xét công ty có đang hoạt động không. Thông báo của công ty Ngừng hoạt động vẫn gửi (QT-42). |
| Quy tắc áp dụng | QT-08, QT-20 đến QT-28, QT-35, QT-39, QT-41, QT-42, QT-43, QT-44 |
| Kết quả | Mỗi người nhận có một **thông báo** ở mỗi **kênh gửi**. Kênh Email thì mỗi địa chỉ một thông báo. Thông báo ở trạng thái Đã gửi (có giờ gửi, mã tin nhắn) hoặc Gửi lỗi (có lý do). |
| Kết quả khi không thành công | Thông báo ở **trạng thái gửi** Gửi lỗi kèm lý do. Hệ thống tự **gửi lại** và báo **quản trị viên** theo QT-28. Nghiệp vụ sinh ra thông báo không bị chặn. |

**Wireframe: Tin nhắn thông báo trên Lark**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Lark <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Finny</h4>
      <small>Ứng dụng Finny trên Lark</small>
    </div>
    <div class="wf-card">
      <h5>
        <span class="wf-chip warn">Việc cần xử lý</span>
        Đối soát số dư ngày 14/01/2027 có chênh lệch <b class="wf-n">5</b>
      </h5>
      <p>Đối soát số dư của Hoàn Long có lệch ở kỳ 01/2027. Mở Finny để xem chi tiết. <b class="wf-n">1</b></p>
      <div class="wf-foot">
        <button class="wf-b primary">Mở trong Finny</button> <b class="wf-n">7</b>
      </div>
    </div>
    <p><small>15/01/2027 08:05</small> <b class="wf-n">6</b></p>
  </div>
</div>
<p class="wf-cap">Trạng thái: tin nhắn Kế toán trưởng thấy trên Lark sau bước 6, ở lần gửi lại lúc 08:05 ngày 15/01/2027 (4.8, ví dụ bước 16). Tiêu đề và nội dung không có số tiền, không có số dư; nút Mở trong Finny mở lượt đối soát số dư ngày 14/01/2027 của Hoàn Long.</p>
```

**Luồng chính**

1. Phân hệ phát sinh sự kiện chuyển cho hệ thống: người nhận, công ty, nhóm thông báo (Bảng 4.7c), tiêu đề, nội dung, bản ghi liên quan. Thư phải gửi tới nhiều địa chỉ thì phân hệ chuyển thêm các địa chỉ email (QT-21). Tiêu đề và nội dung không chứa số tiền (QT-22). Thông báo kiểm soát có người nhận theo QT-35, phân hệ không bỏ bớt được người nhận.
2. Hệ thống tạo đường dẫn mở bản ghi liên quan. Sau đó hệ thống ghi thông báo ở trạng thái Chờ gửi cho từng người nhận, mỗi kênh của nhóm một thông báo. Kênh Email thì mỗi địa chỉ một thông báo (QT-21, QT-23, QT-43). Email có mật khẩu tạm thì nội dung lưu là "Đã gửi mật khẩu tạm" (QT-41).
3. Với thông báo kênh Lark, hệ thống dùng **kết nối** Lark dùng chung cho mọi công ty (QT-08, QT-25).
4. Hệ thống xác định **tài khoản Lark** của người nhận bằng **liên kết mã**; chưa có thì tìm theo email và lưu liên kết (QT-26). Thông báo đã ghi sẵn tài khoản Lark nhận (Bảng 4.7 trường 17) thì gửi tới tài khoản đó, không tìm theo liên kết mã (QT-26 e).
5. Hệ thống gửi tin nhắn Lark gồm nhóm thông báo, tiêu đề, nội dung và nút "Mở trong Finny".
6. Lark nhận tin. Hệ thống chuyển thông báo sang Đã gửi, ghi giờ gửi và **mã tin nhắn Lark** (QT-24).
7. Người nhận bấm "Mở trong Finny". Finny yêu cầu đăng nhập nếu chưa đăng nhập, mở đúng bản ghi, và ghi **thời điểm đã đọc** ở lần mở đầu tiên (QT-27). Đường dẫn mang công ty của thông báo. Người nhận đang làm việc ở công ty khác thì Finny chọn công ty theo QT-23 d. Ví dụ: Finny hiện "Đã chuyển sang Mindra để mở nội dung này", rồi mở.
8. Với thông báo kênh Email, hệ thống gửi thư tới địa chỉ của dòng đó qua kết nối Email (QT-25, QT-39). Thư gồm nhóm thông báo, tiêu đề, nội dung và đường dẫn nếu có. Thư mật khẩu tạm mang mật khẩu do FIN-01 FIN_Quan tri va phan quyen sinh, mật khẩu chỉ có trong thư (QT-41). Hệ thống email nhận thư thì thông báo chuyển Đã gửi (QT-24). Đã gửi nghĩa là máy chủ thư đã nhận và chưa có thư báo trả lại.

**Luồng ngoại lệ**

- 3a. Chưa khai kết nối Lark: thông báo chuyển Gửi lỗi, lý do "Chưa có kết nối Lark".
- 4a. Không có liên kết mã và không tìm thấy tài khoản Lark theo email: thông báo chuyển Gửi lỗi, lý do "Không tìm thấy tài khoản Lark của người nhận".
- 4b. Tài khoản Lark tìm theo email đã liên kết với người dùng Finny khác: hệ thống không lưu liên kết, không gửi. Thông báo chuyển Gửi lỗi với lý do "Tài khoản Lark của người nhận đang liên kết với người dùng khác", rồi xử lý tiếp như 6b. Quản trị viên kiểm tra và xóa liên kết sai ở 4.6 (QT-26 d).
- 6a. Lark từ chối hoặc không phản hồi: thông báo chuyển Gửi lỗi, lý do ghi theo phản hồi của Lark, ví dụ "Lark không phản hồi".
- 6b. Thông báo chuyển Gửi lỗi ở bất kỳ bước nào: hệ thống tự **gửi lại** tối đa 3 lần, cách nhau 5 phút (QT-28.1). Sau lần cuối, tin Lark được gửi lại qua email tới chính người nhận, cùng nhóm thông báo. Bản email là một thông báo mới kênh Email (QT-28.2 a). Người nhận vẫn không nhận được tin qua kênh nào thì **quản trị viên** nhận một thông báo nhóm Việc cần xử lý. Tin lỗi là thông báo kiểm soát thì báo quản trị viên qua email (QT-28.2 b). Thông báo kiểm soát gửi lỗi cả hai kênh thì còn được đưa vào **báo cáo ngoại lệ hằng tháng** (QT-28.2). Email có mật khẩu tạm không tự gửi lại (QT-41).
- 7a. Người nhận không có quyền xem bản ghi ở công ty nào: Finny hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" (FIN-01 mục 6 dòng 11) và ghi một dòng nhật ký truy cập loại Bị từ chối (QT-23). Thời điểm đã đọc vẫn được ghi. Tin gửi quản trị viên về bản ghi chứa số liệu kế toán không có đường dẫn nên không rơi vào bước này (QT-23 c).
- 7b. Bản ghi liên quan đã bị xóa: Finny hiện "Nội dung này không còn tồn tại". Thông báo vẫn còn trong danh sách "Thông báo đã gửi" (QT-29).
- 8a. Hệ thống email từ chối hoặc không phản hồi: thông báo kênh Email chuyển Gửi lỗi, lý do ghi theo phản hồi. Ví dụ "Hệ thống email không phản hồi". Hệ thống xử lý tiếp như 6b.
- 8b. Thư báo trả lại về địa chỉ gửi của kết nối EMAIL trong 24 giờ sau khi gửi. Khi đó hệ thống chuyển dòng đó từ Đã gửi sang Gửi lỗi, lý do "Địa chỉ email không nhận thư", rồi xử lý như 6b. Thư mật khẩu tạm thì không tự gửi lại, quản trị viên cấp lại theo QT-41 c, d. Ví dụ: gõ nhầm email lúc tạo tài khoản thì quản trị viên được báo và sửa email ở FIN-01.
- Một thông báo Gửi lỗi không chặn nghiệp vụ đã sinh ra nó: **lượt đồng bộ**, kết quả đối soát vẫn được lưu bình thường.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kế toán trưởng làm việc ở cả Hoàn Long và Mindra, đã liên kết tài khoản Lark | Mỗi công ty phát sinh một sự kiện cần báo Kế toán trưởng | Cả hai thông báo đi qua cùng kết nối LARK, tới cùng một tài khoản Lark. Mỗi thông báo vẫn ghi đúng công ty của nó (QT-25) |
| 2 | Giả định một công ty mới chưa có ai giữ vai trò Tổng giám đốc | Quản trị viên thêm một kết nối riêng của công ty đó | Tổng giám đốc Hoàn Long nhận thông báo kiểm soát (QT-35) |
| 3 | Giả định một người là Tổng giám đốc của cả hai công ty | Quản trị viên sửa cấu hình LARK | Người đó chỉ nhận một tin Lark và một email cho sự kiện này (QT-35) |
| 4 | Giám đốc Mindra đang làm việc ở Hoàn Long với vai trò Người lập phiếu | Bấm "Mở trong Finny" ở thông báo kiểm soát của Mindra | Finny chuyển sang Mindra, hiện "Đã chuyển sang Mindra để mở nội dung này", mở đúng bản ghi (QT-23 d) |
| 5 | Trên máy dùng chung, trưởng bộ phận kinh doanh đã liên kết nhầm tài khoản Lark ou_1009 của trưởng bộ phận QC. Trưởng bộ phận QC chưa có liên kết | Phân hệ gửi tin cho trưởng bộ phận QC, tìm theo email ra ou_1009 | Không gửi, không ghi đè liên kết. Thông báo Gửi lỗi "Tài khoản Lark của người nhận đang liên kết với người dùng khác" (4b) |

**Bảng 4.7 Dữ liệu của một thông báo**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Người nhận | Một người dùng Finny. | Chọn từ người dùng | Có | Kế toán trưởng |
| 2 | Công ty | Để trống là thông báo dùng chung mọi công ty. Chỉ dùng để lọc và giới hạn người xem, không dùng để chọn kết nối (QT-25). | Chọn từ danh sách công ty | Không | Hoàn Long |
| 3 | Nhóm thông báo | Một trong sáu nhóm ở Bảng 4.7c (QT-43). | Chọn từ danh sách | Có | Việc cần xử lý |
| 4 | Tiêu đề | Không chứa số tiền (QT-22). | Chữ, tối đa 255 ký tự | Có | **Đối soát số dư** ngày 14/01/2027 có chênh lệch |
| 5 | Nội dung | Không chứa số tiền (QT-22). Email có mật khẩu tạm lưu "Đã gửi mật khẩu tạm" (QT-41). | Chữ, không giới hạn độ dài | Không | Đối soát số dư của Hoàn Long có lệch ở kỳ 01/2027. Mở Finny để xem chi tiết. |
| 6 | Bản ghi liên quan | **Loại bản ghi** và bản ghi mà thông báo nói tới. | Chọn từ danh sách | Không | Lượt đối soát số dư ngày 14/01/2027 |
| 7 | Đường dẫn | Mở đúng bản ghi liên quan trên Finny (QT-23). | Địa chỉ trang web | Không | Nút "Mở trong Finny" |
| 8 | **Kênh gửi** | Lark hoặc Email, theo nhóm thông báo (Bảng 4.7c, QT-21). | Chọn từ danh sách | Có | Lark |
| 9 | Địa chỉ email | Địa chỉ thư thực gửi tới. Mỗi dòng một địa chỉ (QT-21, QT-26). | Email, tối đa 255 ký tự | Khi kênh Email | giamdoc@mindra.vn |
| 10 | **Trạng thái gửi** | Chờ gửi, Đã gửi, Gửi lỗi. Với email, Đã gửi nghĩa là máy chủ thư đã nhận và chưa có thư báo trả lại (4.7 bước 8b). | Chọn từ danh sách | Có | Đã gửi |
| 11 | Số lần tự gửi lại | Số lần hệ thống đã tự gửi lại. Lần bấm "Gửi lại" bằng tay không tính (QT-28.1). | Số nguyên từ 0 đến 3 | Có | 3 |
| 12 | Giờ gửi | Hệ thống ghi khi Lark hoặc hệ thống email nhận tin. | Ngày giờ, giờ Việt Nam | Khi Đã gửi | 15/01/2027 08:05 |
| 13 | Mã tin nhắn | Mã do Lark hoặc hệ thống email trả về, dùng để đối chiếu khi cần. Với Lark là mã tin nhắn Lark. | Chữ, tối đa 100 ký tự | Khi Đã gửi | om_8f2c41d7 |
| 14 | Lý do gửi lỗi | Hệ thống ghi khi Gửi lỗi. | Chữ | Khi Gửi lỗi | Không tìm thấy tài khoản Lark của người nhận |
| 15 | Thời điểm đã đọc | Hệ thống ghi khi người nhận mở đường dẫn lần đầu (QT-27). | Ngày giờ, giờ Việt Nam | Không | 15/01/2027 08:12 |
| 16 | Thời điểm tạo | Hệ thống ghi khi tạo thông báo. Dùng để xếp và lọc theo ngày ở danh sách "Thông báo đã gửi" (4.8). | Ngày giờ, giờ Việt Nam | Có | 14/01/2027 23:05 |
| 17 | Tài khoản Lark nhận | Mã người dùng Lark mà tin phải tới, ghi sẵn khi tạo. Chỉ có ở tin báo tài khoản Lark cũ (QT-37 d). Có trường này thì hệ thống gửi thẳng, không tìm theo liên kết mã (QT-26 e). | Chữ, tối đa 100 ký tự | Không | ou_1001 |
| 18 | Đã nhận qua kênh khác | Hệ thống tự điền khi có dòng khác cùng sự kiện, cùng người nhận đã Đã gửi. Chi tiết thông báo hiện ví dụ "Người nhận đã nhận qua Email lúc 23:20 14/01/2027" (QT-28.3 d). | Kênh và giờ gửi, chỉ xem | Không | Email, 14/01/2027 23:20 |

**Bảng 4.7b Sự kiện sinh thông báo kiểm soát và email mã kiểm tra nhật ký ở Release 0**

Bảng gom mọi sự kiện theo phân hệ phát sinh. Điều kiện chi tiết của từng sự kiện xem ở quy tắc gốc. Người nhận mặc định là mọi Tổng giám đốc đang hoạt động của công ty có sự kiện. Công ty chưa có Tổng giám đốc thì gửi Tổng giám đốc Hoàn Long (QT-35). Mọi dòng là nhóm Kiểm soát, gửi cả Lark và email, trừ dòng 12.

| STT | Phân hệ phát sinh | Sự kiện | Người nhận | Quy tắc gốc |
| ---: | --- | --- | --- | --- |
| 1 | FIN-01 | Các việc ở danh sách Gửi ngay của FIN-01 QT-46.1. Danh sách gồm cả: <br>- Đổi email, cấp lại mật khẩu tạm, mở khóa, khóa tay tài khoản của người giữ một trong bảy **vai trò** ở danh sách đó. <br>- Tạo tài khoản. <br>- Bật ô ở phân hệ chứa số liệu kế toán, hoặc một ô bất kỳ ở FIN-03 FIN_Danh ba doi tac. <br>- Đặt, đổi hoặc bỏ trưởng phòng; đánh dấu Được kiêm nhiệm. <br>- Ghi nhận nghỉ việc của người giữ một trong bảy vai trò. <br>- Khóa khẩn, khôi phục sao lưu, việc trên tài khoản của Tổng giám đốc. <br>- **Lệnh quản trị dựng sẵn** (FIN-01 QT-48). <br>Tin chỉ mang dữ liệu tối thiểu. Tin không có số CCCD, mã số thuế, số sổ BHXH, số tài khoản hay số tiền (FIN-01 mục 6, dòng 15). | Theo FIN-01 Bảng 3.3a | FIN-01 QT-46.1 |
| 2 | FIN-02 FIN_Danh muc ke toan | Khóa kỳ. <br>Khóa lại kỳ mà mã kiểm tra sổ khác lần trước. <br>Mở lại kỳ. <br>Kỳ quá hạn khóa, nhắc mỗi tuần. <br>Ngày phát hành báo cáo tài chính năm còn trống quá hạn, nhắc mỗi tuần. <br>Đổi lựa chọn kiểm soát nội bộ, tham số kiểm soát, mức kiểm soát lập tay. <br>Bỏ "Khóa ghi sổ" của tài khoản. <br>Tạo, sửa nguồn tiền. | Tổng giám đốc | FIN-02 QT-84, FIN-02 QT-86, FIN-02 QT-87 |
| 3 | FIN-02 | Tổng giám đốc đổi một **lựa chọn của Tổng giám đốc**. | Mọi người giữ vai trò Tổng giám đốc và Kế toán trưởng của công ty | FIN-02 QT-88 |
| 4 | FIN-03 | Đổi mã **đối tác** được duyệt xong. <br>Gộp đối tác được xác nhận. <br>Thêm tài khoản ngân hàng cho đối tác đã có chứng từ ghi sổ. <br>Đổi tài khoản ngân hàng mặc định của đối tác đã có chứng từ ghi sổ, kể cả lần hệ thống tự chuyển (FIN-03 QT-27.3). <br>Tin không có số giấy tờ, số tài khoản đầy đủ hay số tiền. Tài khoản chỉ ghi tên ngân hàng và 4 số cuối (FIN-03 QT-32 c). | Tổng giám đốc của mọi công ty | FIN-03 QT-25, FIN-03 QT-27, FIN-03 mục 4.9 |
| 5 | FIN-03 | (Bỏ: lời nhắc duyệt đổi mã thuộc nhóm Duyệt, Bảng 4.7c) | | FIN-03 QT-24.4 |
| 6 | FIN-04 FIN_Ket noi he thong | Tạo kết nối, đổi **cấu hình**, đổi **khóa truy cập**, đổi **trạng thái kết nối**, xóa kết nối. <br>Đổi hoặc xóa liên kết Lark của một người dùng. | Tổng giám đốc. Kết nối dùng chung thì gửi Tổng giám đốc của mọi công ty. Không gửi cho chính người bị đổi hoặc xóa liên kết Lark (QT-35 b) | QT-36, QT-37 |
| 7 | FIN-13 FIN_But toan va so cai | Bỏ ghi sổ. <br>Hủy **bút toán** đã có số. <br>Đảo bút toán do người bấm. <br>Kế toán trưởng mở lại đợt số dư đầu kỳ. <br>Tính lại số dư từ sổ. <br>Ghi sổ bút toán lập tay vào **tài khoản nhạy cảm** từ mức phải báo. | Tổng giám đốc | FIN-13 QT-71 |
| 8 | FIN-13 | Lượt đối soát số dư có dòng lệch. <br>Đánh dấu tay đã xử lý một dòng chênh lệch. <br>So mã kiểm tra sổ hằng đêm thấy lệch mã hoặc nhảy số. | Theo FIN-13 QT-71 | FIN-13 QT-57, FIN-13 QT-58, FIN-13 QT-71 |
| 9 | FIN-21 FIN_Nhat ky va kiem toan | Có **yêu cầu xác nhận** mới. <br>Yêu cầu còn Chờ xác nhận quá "Số ngày nhắc lại": nhắc cứ chừng ấy ngày một lần. | Tổng giám đốc có quyền quyết định yêu cầu | FIN-21 QT-38 |
| 10 | FIN-21 | Báo cáo ngoại lệ hằng tháng vừa lập. <br>Báo cáo chưa được xác nhận đã xem: nhắc mỗi tuần. | Mọi người giữ vai trò Tổng giám đốc của công ty | FIN-21 QT-39 |
| 11 | FIN-21 | Kiểm tra hằng đêm thấy chuỗi **mã kiểm tra nhật ký** bị lệch. | Tổng giám đốc | FIN-21 QT-33 |
| 12 | FIN-21 | Email **mã kiểm tra nhật ký** của dòng nhật ký cuối cùng trong ngày, mỗi ngày. Dòng này thuộc nhóm Mã kiểm tra nhật ký, chỉ qua email, không phải thông báo kiểm soát. Kiểm chuỗi thấy lệch thì mở sự cố sửa dữ liệu. | Tổng giám đốc của từng công ty | FIN-21 QT-33, FIN-21 QT-33.1 |

**Bảng 4.7c Nhóm thông báo (QT-43)**

Danh sách cố định. Phân hệ phát sinh chọn nhóm, nhóm quyết định kênh gửi.

| STT | Nhóm | Kênh gửi | Dùng cho ở Release 0 |
| ---: | --- | --- | --- |
| 1 | Kiểm soát | Lark và Email, mỗi kênh một dòng. | Sự kiện ở Bảng 4.7b, dòng 1 đến 11, trừ dòng 5 (QT-35). |
| 2 | Bảo mật | Email. | **Email bảo mật** gửi chủ tài khoản theo FIN-01 QT-46.5. |
| 3 | Duyệt | Lark. Lỗi sau lần tự gửi lại cuối thì gửi lại qua Email (QT-28.2). | Việc chờ người nhận duyệt, và kết quả duyệt gửi người yêu cầu. <br>- Đề nghị đổi tài khoản nhận lương chờ duyệt, nhắc lại và kết quả (FIN-01 Bảng 3.3c). <br>- Kết quả yêu cầu xác nhận gửi người đề nghị (FIN-21 QT-37.9). <br>- Yêu cầu đổi mã đối tác tới lượt duyệt (FIN-03 QT-24.4 c). <br>- Lời nhắc duyệt đổi mã đối tác (FIN-03 QT-24.4). <br>- Kết quả yêu cầu đổi mã, kể cả yêu cầu tự bị từ chối khi đối tác bị gộp (FIN-03 QT-24.3, FIN-03 QT-13.6). <br>- Từ Release 1: **phiếu** chờ duyệt, đã duyệt. |
| 4 | Việc cần xử lý | Lark. Lỗi sau lần tự gửi lại cuối thì gửi lại qua Email (QT-28.2). Riêng tin báo quản trị viên về thông báo kiểm soát gửi lỗi: Email. | - Lượt đồng bộ có lỗi (QT-15). <br>- Người nhận không nhận được tin (QT-28.2). <br>- Chênh lệch đối soát số dư, gửi người có quyền Xác nhận chênh lệch (FIN-13 QT-57). <br>- Nhắc đổi mã bên MISA (FIN-03 QT-25). <br>- Nhắc gộp bên MISA (FIN-03 QT-13.7). <br>- So mã kiểm tra sổ thấy lệch: báo quản trị viên, chỉ nêu công ty và kỳ (FIN-13 QT-31). <br>- Các tin Lark khác của FIN-01 Bảng 3.3c. <br>- Tổng giám đốc ghi chú ở báo cáo tháng: gửi Kế toán trưởng, không kèm nội dung ghi chú (FIN-21 QT-39.7). <br>- Lượt tỷ giá có lỗi, hoặc kết nối lấy tỷ giá chuyển Lỗi kết nối hay Ngừng dùng: gửi thêm Kế toán trưởng (QT-15 f). <br>- Giao quỹ, đổi người giữ quỹ, đổi mức tồn quỹ tối đa: gửi người giữ quỹ mới và cũ (FIN-02 QT-80 g). <br>Tin gửi theo vai trò của một công ty theo QT-44. |
| 5 | Thông tin | Lark. Lỗi sau lần tự gửi lại cuối thì gửi lại qua Email (QT-28.2). | Báo việc đã xảy ra, người nhận không phải làm gì. Ví dụ: báo tài khoản Lark cũ khi liên kết Lark của người dùng bị đổi hoặc xóa (QT-37). |
| 6 | Mã kiểm tra nhật ký | Email. | Email mã kiểm tra của dòng nhật ký cuối ngày (Bảng 4.7b dòng 12, FIN-21 QT-33). Kiểm chuỗi thấy lệch thì xử lý theo thủ tục sự cố sửa dữ liệu ở FIN-21 QT-33.1. |

**Biểu đồ hoạt động: Gửi thông báo qua Lark**

Biểu đồ vẽ thông báo kênh Lark. Thông báo kênh Email đi theo bước 8, có cùng nhánh gửi lại.

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Phân hệ khác yêu cầu gửi thông báo]
    B --> C[Ghi thông báo Chờ gửi cho từng người nhận, mỗi kênh của nhóm một dòng]
    C --> D{Có kết nối Lark?}
    D -- Không --> E[Chuyển Gửi lỗi, ghi lý do]
    D -- Có --> F{Đã có liên kết mã Lark của người nhận?}
    F -- Có --> I[Gửi tin nhắn kèm đường dẫn, không có số tiền]
    F -- Không --> G{Tìm thấy theo email?}
    G -- Không --> E
    G -- Có --> H[Lưu liên kết mã]
    H --> I
    I --> K{Lark nhận tin?}
    K -- Không --> E
    K -- Có --> L[Chuyển Đã gửi, ghi giờ gửi và mã tin nhắn] --> Z([Kết thúc])
    E --> R{Đã tự gửi lại đủ 3 lần?}
    R -- Chưa --> S[Đợi 5 phút, tăng số lần tự gửi lại] --> D
    R -- Rồi --> M[Gửi cùng nội dung qua email cho chính người nhận, nhóm giữ nguyên, trừ thông báo kiểm soát]
    M --> T{Người nhận không nhận được tin qua kênh nào?}
    T -- Không --> Z
    T -- Có --> U[Báo quản trị viên, thông báo kiểm soát thì báo qua email và đưa vào báo cáo tháng] --> Z
```

