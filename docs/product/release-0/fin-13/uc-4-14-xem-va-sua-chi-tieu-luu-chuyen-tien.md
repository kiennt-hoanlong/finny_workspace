# FIN-13 UC 4.14 Xem và sửa chỉ tiêu lưu chuyển tiền

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.14 Xem và sửa chỉ tiêu lưu chuyển tiền

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem và sửa chỉ tiêu lưu chuyển tiền |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần xem mỗi khoản tiền vào, tiền ra đang ở chỉ tiêu nào của **báo cáo lưu chuyển tiền tệ**. Chỗ hệ thống gắn chưa đúng thì sửa trước khi khóa kỳ. Mục đích: B03 lập theo phương pháp trực tiếp có số đúng mà người lập phiếu không phải chọn chỉ tiêu. |
| Tác nhân | Người có **quyền** Xem: xem danh sách **dòng tiền** và chỉ tiêu. Người có quyền Ghi sổ: sửa chỉ tiêu, chia dòng tiền thành nhiều chỉ tiêu, gán một chỉ tiêu cho nhiều dòng. Hệ thống: gắn chỉ tiêu khi ghi sổ. |
| Mô tả ngắn | Khi bút toán được **ghi sổ**, hệ thống tự gắn **chỉ tiêu lưu chuyển tiền** cho từng dòng tiền. Hệ thống dùng bảng nối ở FIN-02 FIN_Danh muc ke toan. Màn hình Dòng tiền liệt kê các dòng tiền của một kỳ, nổi bật các dòng **Chưa phân loại**. Kế toán sửa chỉ tiêu khi kỳ còn mở; việc sửa không đổi số tiền, không cần lý do sửa bút toán. |
| Điều kiện trước | Người dùng đã đăng nhập, có quyền Xem trên FIN-13 FIN_But toan va so cai tại công ty đang làm việc. Việc sửa cần công ty đang hoạt động (FIN-01 QT-16) và kỳ của bút toán đang mở. |
| Điều kiện kích hoạt | Người dùng chọn menu "Kế toán › Dòng tiền". Người dùng cũng mở được màn hình từ ba chỗ: đường dẫn ở hộp khóa kỳ (FIN-02 4.4), khung "Lưu chuyển tiền" trên chi tiết bút toán (4.7), dòng "Chưa phân loại" của B03 (FIN-14 FIN_Bao cao tai chinh va hop nhat). |
| Quy tắc áp dụng | QT-02, QT-16, QT-19, QT-31, QT-59, QT-60, QT-61, QT-78, QT-79 |
| Kết quả | Dòng tiền mang chỉ tiêu mới, nguồn Kế toán sửa. Nhật ký truy cập có giá trị trước và sau. |
| Kết quả khi thất bại | Chỉ tiêu giữ nguyên, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện dòng tiền của kỳ đang chọn, mặc định kỳ đang mở sớm nhất. Mỗi dòng có: ngày hạch toán, số bút toán, diễn giải, tài khoản tiền và nguồn tiền, tài khoản đối ứng. Dòng cũng có tiền vào hoặc tiền ra, chỉ tiêu, nguồn chỉ tiêu, dấu Nội bộ nếu có. Kỳ còn dòng Chưa phân loại thì đầu trang có dòng cảnh báo vàng nêu số dòng và tổng tiền (FIN-02 QT-92).
2. Người dùng lọc theo kỳ, chỉ tiêu (kể cả Chưa phân loại và Không tính), nguồn chỉ tiêu, nguồn tiền, dấu Nội bộ. Bấm số bút toán thì mở chi tiết bút toán (4.7).
3. Người có quyền Ghi sổ bấm "Sửa chỉ tiêu" trên một dòng. Hộp thoại hiện chỉ tiêu đang gắn và lý do gắn: dòng nối đã khớp, chỉ tiêu theo phân hệ, hoặc không dòng nào khớp. Người dùng chọn chỉ tiêu mới. Muốn chia thì bấm "Chia thành nhiều chỉ tiêu", nhập từng phần với chỉ tiêu và số tiền (QT-79 c).
4. Người dùng bấm "Lưu". Hệ thống kiểm tra theo các bước 4a đến 4c, rồi lưu chỉ tiêu mới với nguồn Kế toán sửa. Hệ thống ghi nhật ký với chỉ tiêu trước và sau (QT-79 e, f). Bút toán, số dư và mã kiểm tra bút toán không đổi (QT-79 d).
5. Người có quyền Ghi sổ đánh dấu nhiều dòng, bấm "Gán chỉ tiêu cho các dòng đã chọn", chọn một chỉ tiêu, bấm "Lưu". Hệ thống kiểm tra và ghi nhật ký từng dòng; dòng không đạt thì bỏ qua và báo lý do, các dòng khác vẫn lưu (QT-79 h).
6. Trên chi tiết bút toán (4.7), khung "Lưu chuyển tiền" liệt kê các dòng tiền của bút toán với chỉ tiêu và nguồn chỉ tiêu. Người có quyền Ghi sổ bấm "Sửa chỉ tiêu" ngay tại khung này, làm như bước 3 và 4.

**Luồng ngoại lệ**

- 1a. Người dùng không có quyền Xem trên FIN-13 tại công ty: hệ thống không hiện số liệu, hiện câu như 4.7 ngoại lệ 1a.
- 3a. Kỳ của bút toán đã khóa: không có nút "Sửa chỉ tiêu". Gửi thẳng dữ liệu không qua màn hình thì hệ thống không lưu, hiện "Kỳ 01/2027 đã khóa nên không sửa được chỉ tiêu. Hãy mở lại kỳ nếu cần sửa" (QT-79 b).
- 3b. Người dùng không có quyền Ghi sổ, ví dụ Tổng giám đốc: xem được danh sách, không thấy nút "Sửa chỉ tiêu" và ô chọn nhiều dòng (QT-79 a).
- 4a. Đã chia thành nhiều phần mà tổng các phần khác số tiền dòng tiền: hệ thống không lưu, hiện "Tổng các phần là 18.000.000 đ, khác số tiền dòng tiền 20.000.000 đ. Hãy sửa số tiền các phần" (QT-79 c).
- 4b. Chỉ tiêu là dòng tổng, ví dụ gửi thẳng dữ liệu: hệ thống không lưu, hiện "Chỉ tiêu 20 là dòng tổng. Hãy chọn chỉ tiêu chi tiết" (FIN-02 QT-90 b).
- 4c. Người khác vừa sửa chỉ tiêu của cùng dòng tiền: hệ thống không lưu, hiện "Chỉ tiêu của dòng tiền này vừa được người khác sửa. Hãy tải lại rồi sửa".
- 5a. Trong các dòng đã chọn có dòng thuộc kỳ đã khóa: hệ thống bỏ qua dòng đó, hiện "Đã gán chỉ tiêu cho 4 dòng. Bỏ qua 1 dòng của kỳ đã khóa". Các dòng còn lại vẫn lưu.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Bút toán Nợ 6427 10.000.000, Nợ 1331 1.000.000 / Có 1121 11.000.000 vừa ghi sổ. | Mở khung "Lưu chuyển tiền" của bút toán. | Một dòng tiền ra 11.000.000, chỉ tiêu 02, nguồn Tự gắn (QT-78 b). |
| 2 | Bút toán Nợ 331 20.000.000, Nợ 3411 10.000.000 / Có 1121 30.000.000 vừa ghi sổ. | Mở khung "Lưu chuyển tiền". | Hai dòng tiền: 20.000.000 chỉ tiêu 02, 10.000.000 chỉ tiêu 34 (QT-78 b). |
| 3 | Dòng tiền BT-2027-00015 đã được sửa thành 22. | Ghi đảo bút toán này vì quy định bắt buộc phải đảo. | Bút toán đảo có dòng tiền ra 50.000.000, chỉ tiêu 22. Chỉ tiêu 22 của kỳ về 0 (QT-78 f). |
| 4 | Dòng tiền đã sửa thành 22. Kế toán trưởng sửa thẳng diễn giải của bút toán. | Mở khung "Lưu chuyển tiền". | Dòng tiền vẫn mang 22, nguồn Kế toán sửa, vì tài khoản tiền và tài khoản đối ứng không đổi (QT-78 g). |
| 5 | Kế toán trưởng sửa chỉ tiêu của một dòng tiền. | Đêm đó hệ thống so mã kiểm tra. | Không có lệch mã kiểm tra bút toán (QT-31 e, QT-79 d). Nhật ký có một dòng Sửa chỉ tiêu lưu chuyển tiền. |
| 6 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 7 | Mindra ghi Nợ 331 (đối tác DT00001 Hoàn Long) / Có 1121 15.000.000. | Lọc "Chỉ dòng tiền nội bộ". | Dòng tiền ra 15.000.000, chỉ tiêu 02, có dấu Nội bộ (QT-78 h). |

**Bảng 4.14 Dữ liệu dòng tiền**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Bút toán, dòng bút toán | Dòng ghi vào tài khoản tiền mà dòng tiền thuộc về | Có | Hệ thống điền | BT-2027-00016, dòng 2 |
| 2 | Chiều | Tiền vào hoặc Tiền ra, theo bên Nợ, Có của dòng tài khoản tiền | Có | Hệ thống điền | Tiền ra |
| 3 | Tài khoản đối ứng | Theo QT-16; một dòng tài khoản tiền có nhiều tài khoản đối ứng thì có nhiều dòng tiền (QT-78 b) | Có | Hệ thống điền | 331 |
| 4 | Số tiền | Theo đồng tiền hạch toán, lớn hơn 0. | Có | Số tiền đồng | 20.000.000 |
| 5 | Chỉ tiêu lưu chuyển tiền | Một trong các giá trị của FIN-02 QT-90 b, hoặc Chưa phân loại | Có | Chọn từ danh sách | 02 |
| 6 | Nguồn chỉ tiêu | Tự gắn, Theo phân hệ, hoặc Kế toán sửa (QT-79 e) | Có | Hệ thống điền | Tự gắn |
| 7 | Dòng nối đã dùng | Dòng của bảng nối đã khớp khi gắn; trống nếu Chưa phân loại hoặc Kế toán sửa | Không | Hệ thống điền | Tiền ra, 331 |
| 8 | Người sửa, thời điểm sửa, lý do | Chỉ có khi nguồn là Kế toán sửa | Không | Hệ thống điền; lý do là chữ, tối đa 255 ký tự | Kế toán trưởng, 31/01/2027 10:15, Thanh lý tài sản cố định |
| 9 | Dòng tiền nội bộ | Có khi dòng đối ứng ghi kèm đối tượng là công ty kia trong nhóm (QT-78 h) | Không | Có hoặc Không, hệ thống điền | Không |
