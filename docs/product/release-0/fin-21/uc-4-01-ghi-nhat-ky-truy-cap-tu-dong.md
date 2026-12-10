# FIN-21 UC 4.1 Ghi nhật ký truy cập tự động

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.1 Ghi nhật ký truy cập tự động

| Mục | Nội dung |
| --- | --- |
| Tên use case | Ghi nhật ký truy cập tự động |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần Finny tự ghi mọi thao tác, không ai sửa, xóa được. Nhờ vậy biết ai đã làm gì, lúc nào, và dùng nhật ký làm bằng chứng khi kiểm toán. Tổng giám đốc cần biết ngay khi nhật ký bị sửa lén ngoài Finny. |
| Tác nhân | Hệ thống |
| Mô tả ngắn | Mỗi khi có **thao tác** trong Bảng 4.1b ở bất kỳ **phân hệ** nào, hệ thống tự ghi một **dòng nhật ký**. Thao tác gồm thay đổi dữ liệu, đăng nhập, xuất dữ liệu. Dòng nhật ký kèm **giá trị trước** và **giá trị sau**, và được nối vào **khóa chống sửa nhật ký**. Người dùng không phải làm gì thêm. |
| Điều kiện kích hoạt | Một người dùng hoặc một tiến trình tự động của hệ thống thực hiện một thao tác trong Bảng 4.1b. |
| Điều kiện trước | Thao tác đã qua kiểm tra nghiệp vụ của phân hệ gốc, kể cả kiểm tra công ty đang hoạt động. Theo FIN-01 QT-16, công ty Ngừng hoạt động thì mọi thao tác ghi bị chặn trước khi tới đây, trừ các ngoại lệ nêu ở FIN-01 QT-16. |
| Quy tắc áp dụng | QT-01 đến QT-09, QT-32 đến QT-35, QT-37.3, QT-41, QT-43 |
| Kết quả | Mỗi **bản ghi** bị tác động có thêm một dòng nhật ký không sửa, không xóa được, nằm trong khóa chống sửa nhật ký. |
| Kết quả khi không thành công | Không ghi được dòng nhật ký: thao tác bị hủy, dữ liệu không đổi (QT-03). |

**Wireframe: Nhật ký truy cập, chi tiết một dòng nhật ký Sửa**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Nhật ký truy cập</h4>
      <small>Quản trị › Nhật ký</small>
    </div>
    <table class="wf-t">
      <thead>
        <tr><th>Thời điểm</th><th>Pháp nhân</th><th>Người thao tác</th><th>Thao tác</th><th>Phân hệ</th><th>Loại đối tượng</th><th>Bản ghi bị tác động</th></tr>
      </thead>
      <tbody>
        <tr><td>06/01/2027 08:10</td><td>Hoàn Long</td><td>Kế toán trưởng</td><td>Thêm</td><td>FIN-13</td><td>Bút toán</td><td>BT-2027-00012</td></tr>
        <tr class="sel"><td>06/01/2027 08:05 <b class="wf-n">7</b></td><td>Dùng chung</td><td>Kế toán trưởng</td><td>Sửa</td><td>FIN-03</td><td>Đối tác</td><td>DT00125 Công ty TNHH Vật tư Minh An</td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <h5>Chi tiết dòng nhật ký</h5>
      <div class="wf-cols">
        <div class="wf-kv">
          <div><span>Thao tác <b class="wf-n">3</b></span><b>Sửa</b></div>
          <div><span>Phân hệ</span><b>FIN-03</b></div>
          <div><span>Loại đối tượng</span><b>Đối tác</b></div>
          <div><span>Bản ghi bị tác động</span><b>DT00125 Công ty TNHH Vật tư Minh An</b></div>
          <div><span>Pháp nhân</span><b>Dùng chung</b></div>
          <div><span>Người thao tác</span><b>Kế toán trưởng</b></div>
        </div>
        <div class="wf-kv">
          <div><span>Thời điểm <b class="wf-n">5</b></span><b>06/01/2027 08:05:12</b></div>
          <div><span>Địa chỉ IP</span><b>113.190.25.14</b></div>
          <div><span>Trình duyệt, thiết bị</span><b>Chrome trên Windows</b></div>
          <div><span>Mã truy vết</span><b>2b6e0d94</b></div>
          <div><span>Số thứ tự</span><b>10245</b></div>
          <div><span>Nguồn</span><b>Người dùng thao tác</b></div>
        </div>
      </div>
      <table class="wf-t">
        <thead>
          <tr><th>Trường dữ liệu</th><th>Giá trị trước <b class="wf-n">4</b></th><th>Giá trị sau</th></tr>
        </thead>
        <tbody>
          <tr><td>Mã đối tác</td><td>DT00125</td><td>DT00125</td></tr>
          <tr><td>Tên đối tác</td><td>Công ty TNHH Vật tư Minh An</td><td>Công ty TNHH Vật tư Minh An</td></tr>
          <tr class="sel"><td>Số ngày được nợ mặc định</td><td class="num">30</td><td class="num">45</td></tr>
        </tbody>
      </table>
      <div class="wf-more">… và các trường khác của đối tác, không đổi</div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 7, nhật ký truy cập ngày 06/01/2027 đã có thêm dòng Thêm bút toán lúc 08:10; dòng Sửa đối tác DT00125 lúc 08:05 đang được mở chi tiết, trường có thay đổi được tô nổi.</p>
```

**Luồng chính**

1. Người dùng thực hiện một thao tác ở phân hệ bất kỳ, ví dụ bấm "Lưu" khi sửa **đối tác**.
2. Phân hệ kiểm tra nghiệp vụ của riêng nó.
3. Hệ thống xác định thao tác (theo Bảng 4.1b), phân hệ, **loại đối tượng** và bản ghi bị tác động.
4. Hệ thống chụp giá trị trước và giá trị sau của bản ghi theo QT-05, bỏ đi mật khẩu, mã phiên và thông tin xác thực (QT-34).
5. Hệ thống ghi kèm công ty, người thao tác, thời điểm xảy ra, **địa chỉ IP**, trình duyệt và thiết bị, **mã truy vết**.
6. Hệ thống cấp số thứ tự kế tiếp và tính mã kiểm tra dòng nối với dòng liền trước (QT-33). Hệ thống lưu thay đổi dữ liệu và dòng nhật ký trong cùng một lần lưu (QT-03).
7. Dòng nhật ký hiện ngay ở **nhật ký truy cập** (4.2) và ở **lịch sử thay đổi** của bản ghi (4.3).

**Luồng kiểm tra khóa chống sửa nhật ký hằng đêm**

1. Mỗi đêm, hệ thống tính lại mã kiểm tra của mọi dòng nhật ký còn lại theo số thứ tự, rồi so với mã kiểm tra đã lưu (QT-33). Việc tính bắt đầu từ dòng còn lại đầu tiên sau lần xóa theo hạn gần nhất (QT-43).
2. Hệ thống gửi email cho Tổng giám đốc của từng công ty, ghi mã kiểm tra của dòng cuối cùng trong ngày.
3. Mỗi ngày, hệ thống xóa các dòng đã hết thời hạn lưu theo FIN-01 QT-49 và ghi dòng Xóa theo hạn lưu (QT-43).

- 1a (kiểm tra chuỗi). Có dòng bị lệch mã kiểm tra, hoặc số thứ tự bị đứt: hệ thống gửi thông báo kiểm soát cho Tổng giám đốc. Ví dụ: "Nhật ký truy cập bị lệch từ dòng số 10245 (06/01/2027 08:05, Đối tác), cần kiểm tra ngay". Đồng thời hệ thống mở sự cố sửa dữ liệu theo QT-33.1 và gửi tin cho quản trị viên theo QT-33 c. Bước 2, 3 của đêm đó vẫn chạy.

**Luồng ngoại lệ**

- 2a. Kiểm tra nghiệp vụ không đạt: phân hệ từ chối thao tác theo thông báo lỗi của nó, không có dòng nhật ký nào được ghi (QT-03). Trừ lần bị chặn ở Bảng 4.1b dòng 16: dữ liệu không đổi nhưng có một dòng Bị từ chối. Ví dụ: quản trị viên tự gán vai trò Kế toán cho mình, bị khóa cứng chặn, nhật ký có một dòng Bị từ chối.
- 3a. Một lần thao tác tác động nhiều bản ghi, ví dụ gộp đối tác, hoặc tải tệp và gắn vào **chứng từ**: mỗi bản ghi một dòng nhật ký. Các dòng cùng mã truy vết (QT-02).
- 3b. Thao tác là **bỏ ghi sổ**, **ghi sổ** lại hoặc hủy một **bút toán**: hệ thống ghi dòng tương ứng trên chính bút toán đó. Đó là dòng Bỏ ghi sổ, dòng Ghi sổ mới hoặc dòng Hủy. Các dòng cũ giữ nguyên (QT-32).
- 3c. Thao tác là **mở lại kỳ** hoặc **mở lại** **đợt số dư đầu kỳ**: cả hai ghi thao tác Mở lại. Loại đối tượng của dòng cho biết việc nào đã làm: **Kỳ kế toán** hoặc Đợt số dư đầu kỳ. Mở lại đợt số dư đầu kỳ còn ghi thêm một dòng Bỏ ghi sổ trên bút toán số dư đầu kỳ, cùng mã truy vết (QT-32).
- 3d. Thao tác là **đổi chính sách** hoặc **xác nhận chênh lệch**: hệ thống ghi dòng mang đúng tên thao tác đó. Dòng Đổi chính sách nằm trên lựa chọn bị đổi. Dòng Xác nhận chênh lệch nằm trên dòng chênh lệch. Cả hai có đủ giá trị trước và giá trị sau, không ghi bằng thao tác Sửa (QT-05, QT-32).
- 3e. Thao tác trên tệp (tải lên, gắn, sửa, gỡ, **đưa vào lưu trữ**, hủy): thao tác và loại đối tượng theo QT-35.
- 3f. Thao tác là xuất dữ liệu ra tệp: hệ thống ghi dòng Xuất, giá trị sau gồm điều kiện lọc và số dòng đã xuất (QT-41).
- 3g. Thay đổi nhạy cảm (Bảng 4.9): lúc người đề nghị lưu, hệ thống ghi dòng Thêm trên yêu cầu xác nhận; bản ghi đích chưa đổi. Lúc Tổng giám đốc xác nhận, hệ thống ghi hai dòng cùng mã truy vết (mục 4.9). Đó là dòng Sửa trên yêu cầu xác nhận và dòng của thay đổi trên bản ghi đích.
- 5a. Thao tác do hệ thống tự chạy: dòng nhật ký không có người thao tác, địa chỉ IP, trình duyệt và thiết bị. Màn hình hiện người thao tác là "Hệ thống" (QT-08).
- 5b. Dữ liệu bị tác động là dữ liệu **dùng chung**: dòng nhật ký không ghi công ty, màn hình hiện "Dùng chung" (QT-07).
- 6a. Không ghi được dòng nhật ký: hệ thống hủy toàn bộ thao tác, dữ liệu không đổi, hiện "Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại" (QT-03).
- 6b. Thao tác là ghi sổ do Tổng giám đốc xác nhận đợt số dư đầu kỳ: dòng Ghi sổ ghi người thao tác là người đề nghị (QT-37.3).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Nhật ký có hai dòng Mở lại: một trên kỳ 01/2027 của Hoàn Long, một trên đợt số dư đầu kỳ năm 2027 của Hoàn Long. | Kế toán trưởng lọc thao tác Mở lại, rồi lọc thêm loại đối tượng Kỳ kế toán. | Lọc Mở lại thì thấy cả hai dòng.<br>Lọc thêm Kỳ kế toán thì chỉ còn dòng mở lại kỳ. |
| 2 | Trưởng bộ phận nhân sự (vai trò Nhân sự tại Mindra) mở hồ sơ NV012. | Bấm "Hiện" số CCCD. | Nhật ký có một dòng Hiện, giá trị sau ghi tên trường đã hiện. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 3 | Quản trị viên không có quyền Xem trên FIN-21. | Mở thẳng đường dẫn màn hình Nhật ký. | Nhật ký có một dòng Bị từ chối, ghi đường dẫn và việc bị từ chối. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 4 | Nhật ký có dòng của Hoàn Long ngày 31/12/2027 và ngày 01/01/2028. Năm tài chính trùng năm dương lịch. | Lần xóa hằng ngày chạy ngày 01/01/2038. Đêm đó hệ thống kiểm tra khóa chống sửa nhật ký. | Các dòng của năm tài chính 2027 bị xóa, có một dòng Xóa theo hạn lưu ghi đủ thông tin theo Bảng 4.1b.<br>Các dòng ngày 01/01/2028 giữ tới ngày 01/01/2039.<br>Lần kiểm tra chuỗi không báo lệch. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 5 | Dòng Sửa DT00125 ngày 06/01/2027. | Có yêu cầu sửa hoặc xóa dòng đó gửi tới hệ thống không qua màn hình. | Hệ thống từ chối, dòng nhật ký giữ nguyên (QT-06). |

**Bảng 4.1 Dữ liệu của một dòng nhật ký**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Thời điểm | Ngày giờ xảy ra thao tác, chính xác đến giây. | Ngày giờ dd/mm/yyyy hh:mm:ss, giờ Việt Nam. | Có | 06/01/2027 08:05:12 |
| 1a | Số thứ tự | Hệ thống tự cấp, tăng liên tục, không bỏ số (QT-33). Không là cột của danh sách; hiện ở chi tiết dòng, trong tệp xuất, và tra được bằng ô lọc Số thứ tự (Bảng 4.2 dòng 9). | Số nguyên dương | Có | 10245 |
| 1b | Mã kiểm tra dòng | Hệ thống tự tính từ nội dung dòng nối với mã kiểm tra dòng liền trước (QT-33); không hiện trên màn hình. | Chuỗi 64 ký tự | Có | |
| 2 | Pháp nhân | Pháp nhân của dữ liệu bị tác động; trống là Dùng chung (QT-07). Dòng Bị từ chối: pháp nhân của bản ghi bị chặn; không gắn bản ghi thì là công ty đang làm việc. | Chọn từ danh sách công ty. | Không | Hoàn Long |
| 2a | Pháp nhân liên quan | Chỉ có ở dòng việc trên tài khoản người dùng. Ví dụ cấp lại mật khẩu, khóa, mở khóa, đổi email, đổi họ tên, khóa tự động. Là danh sách công ty người đó giữ vai trò ngay trước việc (FIN-01 QT-46.3 b). Cột Pháp nhân của các dòng này là Dùng chung. Dùng để lọc (QT-10 d). | Danh sách công ty, hệ thống ghi. | Không | Hoàn Long, Mindra |
| 3 | Người thao tác | Người dùng đã thực hiện; trống là Hệ thống (QT-08). | Chọn từ danh sách người dùng. | Không | Kế toán trưởng |
| 3a | Người chạy lệnh, văn bản | Họ tên người chạy, số và ngày văn bản. Chỉ có ở dòng do lệnh quản trị dựng sẵn (FIN-01 QT-48b) và Khôi phục sao lưu ghi (QT-08 b). | Chữ, hệ thống ghi. | Không | Trưởng nhóm phát triển, văn bản 05/2027/VB-HL ngày 12/03/2027 |
| 4 | Thao tác | Một giá trị trong Bảng 4.1b. | Chọn từ Bảng 4.1b, tối đa 50 ký tự khi lưu. | Có | Sửa |
| 5 | Phân hệ | Phân hệ của bản ghi bị tác động; **quyền** xem giá trị trước, giá trị sau xét theo cột này (QT-11). Dòng của phòng ban, hồ sơ nhân viên, đề nghị đổi tài khoản nhận lương ghi FIN-01-HR. | Mã phân hệ, tối đa 20 ký tự. | Không | FIN-03 FIN_Danh ba doi tac; FIN-01-HR |
| 6 | Loại đối tượng | Loại dữ liệu bị tác động. Dòng Bị từ chối: loại của bản ghi bị chặn, hoặc "Màn hình" kèm tên màn hình. | Tên loại dữ liệu, tối đa 63 ký tự khi lưu. | Có | Đối tác |
| 7 | Bản ghi bị tác động | Bản ghi cụ thể, hiện bằng mã hoặc số của nó; trống với Đăng nhập. Tên vai trò hiện theo QT-05. | Mã hoặc số của bản ghi. | Không | DT00125 Công ty TNHH Vật tư Minh An |
| 8 | Giá trị trước | Dữ liệu của bản ghi ngay trước thao tác (QT-05). | Danh sách tên trường và giá trị. | Tùy thao tác | Số ngày được nợ mặc định: 30 |
| 9 | Giá trị sau | Dữ liệu của bản ghi ngay sau thao tác (QT-05). | Danh sách tên trường và giá trị. | Tùy thao tác | Số ngày được nợ mặc định: 45 |
| 10 | Địa chỉ IP | Địa chỉ mạng của máy thực hiện thao tác. | IPv4 hoặc IPv6 | Không | 113.190.25.14 |
| 11 | Trình duyệt, thiết bị | Trình duyệt và thiết bị người dùng đang dùng. | Chữ, không giới hạn | Không | Chrome trên Windows |
| 12 | Mã truy vết | Mã chung của các dòng sinh ra từ cùng một lần thao tác (QT-02). | Chuỗi tối đa 64 ký tự. | Không | 7f3a9c21 |
| 13 | Nguồn | Dòng sinh ra từ đâu: Người dùng thao tác, Cài đặt (bản ghi nạp sẵn, FIN-01 QT-47.6 b), Việc chạy theo lịch, Lệnh quản trị dựng sẵn, Khôi phục sao lưu. Hiện ở chi tiết dòng và lọc được (Bảng 4.2 dòng 10). | Một trong năm giá trị, hệ thống ghi. | Có | Người dùng thao tác |

Cùng một bộ tên cột ở Bảng 4.1 dùng cho danh sách, chi tiết dòng, bộ lọc (Bảng 4.2) và tệp Excel (4.4).

**Bảng 4.1b Danh sách thao tác được ghi nhật ký**

| STT | Thao tác | Khi nào ghi | Giá trị trước | Giá trị sau |
| ---: | --- | --- | --- | --- |
| 1 | Thêm | Tạo mới một bản ghi. | Trống | Có |
| 2 | Sửa | Đổi thông tin một bản ghi. | Có | Có |
| 3 | Xóa | Xóa một bản ghi còn được phép xóa. | Có | Trống |
| 4 | **Ghi sổ** | Ghi sổ một chứng từ, kể cả ghi sổ lại sau khi bỏ ghi sổ. | Có | Có |
| 5 | Bỏ ghi sổ | Đưa một bút toán đã ghi sổ về nháp để sửa hoặc hủy (FIN-13 FIN_But toan va so cai). Ở Release 0 phát sinh khi người dùng bỏ ghi sổ bút toán lập tay và khi mở lại đợt số dư đầu kỳ. | Có | Có |
| 6 | Hủy | Hủy một chứng từ. Ở Release 0 là hủy bút toán đã bỏ ghi sổ: bút toán giữ nguyên số và không thể hiện trên sổ. | Có | Có |
| 7 | Duyệt | Duyệt một chứng từ (phát sinh từ Release 1). | Có | Có |
| 8 | **Khóa kỳ** | Khóa một **kỳ kế toán**. | Có | Có |
| 9 | **Mở lại** | Mở lại một kỳ kế toán đã khóa (FIN-02 FIN_Danh muc ke toan, loại đối tượng là Kỳ kế toán), hoặc mở lại một đợt số dư đầu kỳ đã xác nhận (FIN-13, loại đối tượng là Đợt số dư đầu kỳ). Hai việc dùng chung một thao tác, phân biệt theo **đối tượng bị tác động**. Cả hai cần quyền Mở lại (FIN-01 Bảng 4.11b). | Có | Có |
| 10 | **Đổi chính sách** | Đổi giá trị một lựa chọn chính sách kế toán hoặc một lựa chọn **kiểm soát nội bộ** của công ty (FIN-02), ví dụ tắt "Cho phép bỏ ghi sổ". Cần quyền Đổi chính sách (FIN-01 Bảng 4.11b). | Có | Có |
| 11 | **Xác nhận chênh lệch** | Xác nhận đã xử lý một dòng chênh lệch của đối soát số dư, kèm ghi chú xử lý (FIN-13). | Có | Có |
| 12 | Đăng nhập | Người dùng đăng nhập thành công, kể cả lần đăng nhập bằng mật khẩu tạm. Lần đăng nhập bằng mật khẩu tạm và lần đăng nhập lại sau khi đổi mật khẩu là hai dòng. Đổi mật khẩu ghi một dòng Sửa trên Tài khoản người dùng, giá trị không chứa mật khẩu (QT-34). | Trống | Trống |
| 13 | Xuất | Xuất dữ liệu ra tệp, ví dụ xuất nhật ký ra Excel (QT-41), xuất Sổ Nhật ký chung sang MISA (FIN-02 QT-89). | Trống | Điều kiện lọc, số dòng đã xuất |
| 14 | Xóa theo hạn lưu | Hệ thống tự xóa các dòng nhật ký và dữ liệu khác đã hết thời hạn lưu (QT-43, FIN-01 QT-49). | Trống | Bảng bị xóa, số dòng đã xóa, khoảng thời gian của các dòng đó; với **nhật ký truy cập** thêm số thứ tự và mã kiểm tra của dòng cuối cùng bị xóa |
| 15 | Hiện | Người có quyền bấm "Hiện" số đầy đủ của dữ liệu cá nhân trên hồ sơ nhân viên, hoặc mở hộp thoại duyệt đề nghị đổi tài khoản nhận lương (FIN-01 QT-21a). | Trống | Tên trường đã hiện |
| 16 | Bị từ chối | Thao tác bị chặn vì một trong các lý do của FIN-01 QT-34 h (chỉ cần một). Lý do gồm: thiếu quyền, kể cả mở thẳng đường dẫn màn hình, bản ghi, tệp; khóa cứng; kiểm tra người cuối cùng; cặp vai trò bị cấm; Được kiêm nhiệm. Pháp nhân và loại đối tượng theo Bảng 4.1 dòng 2, 6. | Trống | Đường dẫn, việc bị từ chối, lý do |
| 17 | Khôi phục sao lưu | Đội phát triển khôi phục từ bản sao lưu (FIN-01 mục 6, dòng 10). Kể cả khôi phục thử vào môi trường thử (QT-33.2 c). | Trống | Bản sao lưu đã dùng, khoảng thời gian dữ liệu bị mất; lần thử ghi "Khôi phục vào môi trường thử" và số văn bản |
| 18 | Khóa khẩn | Người giữ **vai trò** Tổng giám đốc đang hoạt động ở bất kỳ công ty nào khóa khẩn tài khoản của một quản trị viên (FIN-01 QT-10a). | Có | Có |
| 19 | Khóa tạm | Hệ thống tự khóa tạm một cặp email và địa chỉ IP sau lần nhập sai mật khẩu thứ năm liên tiếp; mỗi lần khóa một dòng, người làm là Hệ thống, và báo cáo ngoại lệ hằng tháng đếm số dòng này (FIN-01 QT-05, QT-46.3). | Trống | Email, địa chỉ IP, thời điểm hết khóa |

Danh sách này mở rộng dần khi các phân hệ ở release sau thêm thao tác mới. Việc chưa có thao tác riêng trong danh sách thì ghi bằng thao tác Thêm, Sửa hoặc Xóa trên bản ghi bị đổi. Ví dụ: các thao tác trên tệp ghi theo QT-35; quyết định trên yêu cầu xác nhận ghi bằng Sửa. Mở lại đợt số dư đầu kỳ, đổi chính sách và xác nhận chênh lệch đã có thao tác riêng ở dòng 9, 10, 11. Vì vậy ba việc này không ghi bằng Sửa (QT-32).

**Biểu đồ hoạt động: Ghi nhật ký truy cập**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng hoặc hệ thống thực hiện thao tác]
    B --> C{Thao tác hợp lệ?}
    C -- Không --> D[Phân hệ báo lỗi, không ghi nhật ký] --> Z([Kết thúc])
    C -- Có --> E[Xác định thao tác, đối tượng, bản ghi bị tác động]
    E --> F[Chụp giá trị trước và giá trị sau]
    F --> G[Ghi kèm pháp nhân, người thao tác, thời điểm, mã truy vết]
    G --> G2[Cấp số thứ tự, tính mã kiểm tra sổ với dòng liền trước]
    G2 --> H{Ghi được nhật ký?}
    H -- Không --> I[Hủy thao tác, dữ liệu không đổi] --> Z
    H -- Có --> J[Lưu thay đổi cùng dòng nhật ký] --> Z
```

