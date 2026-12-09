# FIN-21 UC 4.3 Xem lịch sử thay đổi của một bản ghi

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Xem lịch sử thay đổi của một bản ghi

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem lịch sử thay đổi của một bản ghi |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Người có quyền Xem bản ghi cần xem lịch sử thay đổi ngay trong trang chi tiết. Nhờ vậy biết bản ghi đã qua những lần tạo, sửa, ghi sổ nào. |
| Tác nhân | Người có **quyền** Xem **bản ghi**. Quản trị viên thuộc nhóm này với bản ghi của FIN-01 FIN_Quan tri va phan quyen, FIN-04 FIN_Ket noi he thong. Người có quyền Xem trên FIN-21 FIN_Nhat ky va kiem toan |
| Mô tả ngắn | Người dùng xem toàn bộ các lần một bản ghi đã bị tác động, dạng dòng thời gian. Bản ghi có thể là **chứng từ**, **đối tác**, tài khoản, **kỳ kế toán**… Dòng thời gian hiện ngay trong trang chi tiết của bản ghi đó. |
| Điều kiện kích hoạt | Người dùng mở phần "Lịch sử thay đổi" ở trang chi tiết của một bản ghi mình có quyền Xem. Hoặc người dùng bấm "Xem lịch sử bản ghi" từ một **dòng nhật ký** (4.2). |
| Điều kiện trước | Người dùng đã đăng nhập, có quyền Xem bản ghi ở **phân hệ** của bản ghi, tại công ty của bản ghi. Bản ghi **dùng chung** thì xét quyền tại công ty đang làm việc. |
| Quy tắc áp dụng | QT-05, QT-08, QT-09, QT-11, QT-12, QT-32, QT-37.3 |
| Kết quả | Dòng thời gian các **thao tác** trên bản ghi, mới nhất ở trên. |
| Kết quả khi không thành công | Không có quyền Xem bản ghi: phần "Lịch sử thay đổi" không hiện. |

**Wireframe: Phần Lịch sử thay đổi ở trang chi tiết bút toán**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00012 <span class="wf-chip on">Đã ghi sổ</span></h4>
      <small>Thuê văn phòng tháng 1/2027 theo phụ lục 01</small>
    </div>
    <div class="wf-tabs"><span>Thông tin chung</span><span>Các dòng Nợ Có</span><span>Tệp đính kèm</span><span>Bút toán liên quan</span><span>Lịch sử bỏ ghi sổ</span><span class="on">Lịch sử thay đổi <b class="wf-n">1</b></span></div>
    <div class="wf-row"><span class="wf-in date">Từ ngày 01/01/2027</span> <span class="wf-in date">Đến ngày 31/01/2027</span> <b class="wf-n">2a</b></div>
    <ul>
      <li>21/01/2027 09:10 · Kế toán trưởng · <b>Ghi sổ</b> · Trạng thái: Nháp → Đã ghi sổ <b class="wf-n">2</b></li>
      <li>21/01/2027 09:05 · Kế toán trưởng · <b>Gắn tệp</b> · PhuLuc-01-ThueVP.pdf, loại hồ sơ Hợp đồng</li>
      <li>21/01/2027 09:05 · Kế toán trưởng · <b>Sửa</b> · Diễn giải: Thuê văn phòng tháng 1/2027 → Thuê văn phòng tháng 1/2027 theo phụ lục 01 <b class="wf-n">3</b>
        <table class="wf-t">
          <thead>
            <tr><th>Trường dữ liệu</th><th>Giá trị trước</th><th>Giá trị sau</th></tr>
          </thead>
          <tbody>
            <tr class="sel"><td>Diễn giải</td><td>Thuê văn phòng tháng 1/2027</td><td>Thuê văn phòng tháng 1/2027 theo phụ lục 01</td></tr>
            <tr><td>Loại chứng từ</td><td>Phiếu kế toán</td><td>Phiếu kế toán</td></tr>
            <tr><td>Trạng thái</td><td>Nháp</td><td>Nháp</td></tr>
          </tbody>
        </table>
        <div class="wf-more">… và các trường khác của bút toán, không đổi</div>
      </li>
      <li>21/01/2027 09:00 · Kế toán trưởng · <b>Bỏ ghi sổ</b> · Trạng thái: Đã ghi sổ → Nháp; Số lần bỏ ghi sổ: 0 → 1 <b class="wf-n">2d</b></li>
      <li>06/01/2027 08:30 · Kế toán trưởng · <b>Ghi sổ</b> · Trạng thái: Nháp → Đã ghi sổ</li>
      <li>06/01/2027 08:15 · Kế toán trưởng · <b>Gỡ tệp</b> · HopDong-ThueVP.pdf</li>
      <li>06/01/2027 08:14 · Kế toán trưởng · <b>Gắn tệp</b> · HopDong-ThueVP.pdf</li>
      <li>06/01/2027 08:12 · Kế toán trưởng · <b>Gắn tệp</b> · HD-0001234.pdf, loại hồ sơ Hóa đơn</li>
      <li>06/01/2027 08:10 · Kế toán trưởng · <b>Thêm</b> <b class="wf-n">4</b></li>
    </ul>
  </div>
</div>
<p class="wf-cap">Trạng thái: bút toán BT-2027-00012 sau khi ghi sổ lại ngày 21/01/2027, đủ 9 mốc; đang mở bảng so sánh của mốc Sửa.</p>
```

**Luồng chính**

1. Hệ thống lấy các dòng nhật ký sau:<br>- dòng của bản ghi đang xem.<br>- dòng của các bản ghi con hiện trong trang chi tiết. Bản ghi con gồm tài khoản ngân hàng, thiết lập theo pháp nhân của đối tác; các dòng Nợ Có của bút toán; các dòng của đợt số dư đầu kỳ. Với người dùng, bản ghi con là các lần gán, gỡ vai trò, chỉ ở công ty người xem có quyền Xem trên FIN-01. Mỗi mốc của bản ghi con ghi tên bản ghi con, ví dụ "Tài khoản ngân hàng 0011004567890".<br>- các dòng Liên kết tệp của bản ghi đó, hiện với nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp" (QT-35).<br>Lịch sử thay đổi chỉ gồm thao tác làm đổi dữ liệu (Bảng 4.1b dòng 1 đến 11, 17, 18). Dòng Hiện, Bị từ chối, Xuất, Đăng nhập, Khóa tạm không hiện ở đây; người có quyền Xem trên FIN-21 xem các dòng đó ở nhật ký truy cập (4.2). Với **bút toán**, dòng thời gian gồm đủ từng lần **ghi sổ**, **bỏ ghi sổ**, ghi sổ lại, hủy (QT-32).
2. Hệ thống hiện dòng thời gian, mới nhất ở trên. Mỗi mốc hiện: thời điểm, người thao tác, thao tác, tóm tắt các trường đã đổi dạng "tên trường: giá trị trước → giá trị sau". Phần này có ô lọc theo khoảng ngày (FIN-01 Bảng 3.8).
3. Người dùng bấm vào một mốc để xem đầy đủ bảng so sánh **giá trị trước** và **giá trị sau**.
4. Mốc dưới cùng là thao tác Thêm, cho biết ai tạo bản ghi và lúc nào.

**Luồng ngoại lệ**

- 2a. Bản ghi có hơn 20 mốc trong khoảng ngày đang lọc: hệ thống hiện 20 mốc mới nhất và nút "Xem thêm".
- 2b. Thao tác do hệ thống tự chạy: người thao tác hiện là "Hệ thống" (QT-08).
- 2c. **Địa chỉ IP**, trình duyệt và thiết bị, **mã truy vết** không hiện ở dòng thời gian, với bất kỳ ai. Người có quyền Xem trên FIN-21 xem các thông tin này ở **nhật ký truy cập** (4.2).
- 2d. Bút toán đã từng bỏ ghi sổ: mốc Bỏ ghi sổ hiện người làm và thời điểm. Lý do bỏ ghi và bản chụp nội dung trước khi bỏ ghi xem ở phần "Lịch sử bỏ ghi sổ" của bút toán (FIN-13 FIN_But toan va so cai). Dòng thời gian này không lặp lại các thông tin đó (QT-32).
- 3a. Người dùng không có quyền Xem trên **phân hệ** của mốc: các mốc vẫn hiện. Điều này đúng cả khi mở từ trang chi tiết lẫn từ nhật ký truy cập. Phần giá trị trước, giá trị sau hiện "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp" (QT-11).
- 4a. Bản ghi đã bị xóa: không còn trang chi tiết, chỉ mở được lịch sử từ nhật ký truy cập. Mốc trên cùng là thao tác Xóa kèm toàn bộ giá trị trước khi xóa (QT-09).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Quản trị viên không có ô nào trên FIN-21, có ô Xem ở hàng FIN-01. | Mở phần "Lịch sử thay đổi" của người dùng trưởng bộ phận kinh doanh. | Xem được đủ các mốc, kèm giá trị trước và giá trị sau (QT-12). |
| 2 | Trưởng bộ phận nhân sự đã sửa hồ sơ nhân viên NV012 ở Mindra. | Trưởng bộ phận nhân sự (vai trò Nhân sự tại Mindra) mở phần "Lịch sử thay đổi" của hồ sơ, bấm vào mốc sửa. | Bảng so sánh che số CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương, chỉ hiện 4 chữ số cuối.<br>Không có nút "Hiện" (QT-11). QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 3 | Có email giả mạo đổi tài khoản ngân hàng của DT00125. Kế toán trưởng đã thêm tài khoản ngân hàng mới cho DT00125. | Kế toán trưởng mở phần "Lịch sử thay đổi" của DT00125. | Có mốc Thêm ghi tên bản ghi con "Tài khoản ngân hàng" kèm số tài khoản (4.3 bước 1). |
| 4 | Kế toán trưởng duyệt đề nghị đổi tài khoản nhận lương của NV012. Trước đó trưởng bộ phận nhân sự đã bấm "Hiện" số CCCD trên hồ sơ. | Trưởng bộ phận nhân sự mở "Lịch sử thay đổi" của hồ sơ NV012. | Có mốc "Sửa · Tài khoản nhận lương", người thao tác là Kế toán trưởng, số tài khoản che (FIN-01 4.8). Không có mốc Hiện của lần bấm "Hiện" số CCCD. |

