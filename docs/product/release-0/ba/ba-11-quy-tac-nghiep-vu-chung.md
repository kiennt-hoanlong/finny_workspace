# BA-11 Quy tắc nghiệp vụ chung

> Chép từ chương BA-11 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Cách đánh mã quy tắc

- Mỗi đặc tả có bảng quy tắc riêng, đánh số từ QT-01. Quy tắc dài chia thành dòng con, ví dụ QT-44.1.

- Mỗi quy tắc chỉ viết một lần, ở bảng quy tắc. Use case, màn hình, bảng dữ liệu chỉ dẫn "theo QT-xx", không chép lại.

- Vì mỗi phân hệ đánh số riêng, khi dẫn sang phân hệ khác phải ghi kèm mã phân hệ: FIN-03 QT-01 khác FIN-13 QT-01.

- Quy tắc trong tài liệu này áp cho cả 6 phân hệ. Đặc tả phân hệ nào ghi khác thì theo đặc tả đó, và phải nêu rõ là ngoại lệ.

### Quy tắc dùng chung

| Quy tắc | Ví dụ | Nguồn |
| --- | --- | --- |
| Dữ liệu theo pháp nhân. Bút toán, số dư, kỳ kế toán thuộc một pháp nhân. Người dùng chỉ thấy pháp nhân mình có vai trò; quyền tính riêng ở từng pháp nhân. | Trưởng bộ phận nhân sự chuyển sang Mindra thì menu Danh bạ đối tác ẩn, vì ở Mindra trưởng bộ phận nhân sự chỉ giữ vai trò Nhân sự. | FIN-01 QT-26 |
| Ngừng dùng thay cho xóa. Mục chưa có dữ liệu thì xóa được. Mục đã có dữ liệu thì chỉ ngừng dùng: không chọn được trên chứng từ mới, dữ liệu cũ giữ nguyên. | Đối tác đã có bút toán không xóa được; ngừng dùng thì báo cáo cũ vẫn hiện tên đối tác. | FIN-02 FIN_Danh muc ke toan, FIN-03 QT-11 |
| Mọi thao tác đều ghi nhật ký, trong cùng một lần lưu. Lưu được thì có dòng nhật ký; lỗi thì cả hai cùng không lưu. Không ai sửa, xóa được dòng nhật ký. | Kế toán trưởng ghi sổ một bút toán: bút toán và dòng nhật ký "Ghi sổ" lưu cùng lúc. | FIN-21 QT-03, QT-06 |
| Tìm kiếm không phân biệt chữ hoa, chữ thường và dấu. | Gõ "thanh" ra cả trưởng bộ phận nhân sự và trưởng bộ phận kinh doanh. | FIN-01 FIN_Quan tri va phan quyen, FIN-02, FIN-03 FIN_Danh ba doi tac |
| Danh sách chia trang 50 dòng , mới nhất ở trên, trừ khi đặc tả ghi thứ tự khác. | Danh sách đối tác sắp theo mã tăng dần. | Cả 6 phân hệ |
| Câu báo lỗi nói lỗi gì và cách sửa , lấy nguyên văn từ luồng ngoại lệ của use case. | "Số tài khoản không hợp lệ. Hãy nhập từ 6 đến 20 chữ số" | Cả 6 phân hệ |

### Thời gian và ngày

- Giờ Việt Nam (UTC+7) cho mọi giờ hiện trên màn hình, giờ chạy theo lịch, ngày hạch toán, ngày chứng từ. Các mốc như hết ngày, đầu tháng, 01/01 cũng cắt theo giờ Việt Nam.

- Định dạng: ngày dd/mm/yyyy, ví dụ 15/01/2027; giờ hh:mm; nhật ký ghi tới giây, hh:mm:ss.

- Không dùng ngày làm việc. Release 0 không có lịch nghỉ lễ; mọi hạn và mốc nhắc tính theo ngày lịch, kể cả thứ Bảy, Chủ nhật.

### Số và làm tròn

| Loại số | Quy tắc | Ví dụ |
| --- | --- | --- |
| Cách viết số | Dấu chấm phân cách hàng nghìn, dấu phẩy thập phân | 25.400.000 · 92,50 |
| Tiền đồng Việt Nam | Làm tròn tới đồng, không có số lẻ | 25.400.000 |
| Tiền ngoại tệ ( nguyên tệ ) | Số chữ số thập phân theo khai báo loại tiền ở FIN-02 4.13, từ 0 đến 4, mặc định 2 | 1.000,00 USD |
| Tỷ giá | Tối đa sáu chữ số thập phân | 25.480,125 |
