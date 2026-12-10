# BA-10 Use case tổng quan

> Chép từ chương BA-10 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Luồng công việc trên Finny

Release 0 có 73 việc, xếp theo thứ tự làm thật: dựng hệ thống, khai báo, nhập số dư đầu kỳ, rồi làm hằng ngày và cuối tháng. Mỗi khối màu là một vai trò, ghi kèm người đang giữ. Mỗi dòng trong khối là một use case: một việc làm trọn từ đầu tới cuối.

Mã như 13·4 là mục 4.4 của đặc tả FIN-13. Chữ đậm (56 việc): làm và kiểm trước. Chữ mờ (17 việc): làm sau, vẫn trong Release 0.

1Dựng hệ thống · một lần, khi đưa vào dùng

##### Quản trị Quản trị viên

- 01·6Khai báo pháp nhân
- 01·4Thêm và sửa người dùng
- 01·9Gán vai trò theo pháp nhân
- 01·11Cấu hình vai trò và ma trận quyền
- 01·10Vai trò Xem báo cáo xem cả pháp nhân
- 04·2Thêm và cấu hình kết nối

##### Mọi người dùng cả 12 người

- 01·1Đăng nhập và đăng xuất
- 01·2Đổi mật khẩu và xem hồ sơ của mình
- 04·9Tự liên kết tài khoản Lark

↓

2Khai báo danh mục và hồ sơ · một lần, sau đó sửa khi cần

##### Kế toán, Kế toán trưởng Kế toán trưởng

- 02·1Xem và tìm hệ thống tài khoản
- 02·2Thêm, sửa và ngừng dùng tài khoản
- 02·3Mở năm tài chính và sinh kỳ kế toán
- 02·5Gắn tài khoản vào chỉ tiêu báo cáo
- 02·6Ánh xạ tài khoản sang MISA
- 02·7Khai báo quy chế và lựa chọn chính sách kế toán
- 02·8Thêm và sửa hạng mục chi phí
- 02·9Kích hoạt và ngừng dùng hạng mục chi phí
- 02·10Khai báo loại chứng từ và quy định đính kèm
- 02·11Khai báo nghiệp vụ mẫu
- 02·12Khai báo tài khoản ngầm định
- 02·13Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá
- 02·14Khai báo tham số thuế, bảo hiểm
- 02·15Khai báo dự án
- 02·16Khai báo nguồn tiền
- 02·17Thiết lập quy tắc đánh số chứng từ
- 03·2Thêm và sửa đối tác
- 03·5Khai báo tài khoản ngân hàng
- 03·6Nhập danh bạ từ Excel
- 03·7Sửa thiết lập theo pháp nhân

##### Nhân sự Trưởng bộ phận nhân sự

- 01·7Khai báo phòng ban
- 01·8Quản lý hồ sơ nhân viên

↓

3Nhập số dư đầu kỳ · một lần, lấy số từ MISA

##### Kế toán, Kế toán trưởng Kế toán trưởng

- 13·10Nhập số dư đầu kỳ bằng biểu mẫu
- 13·11Nhập số dư đầu kỳ từ Excel

##### Tổng giám đốc Tổng giám đốc Hoàn Long, Giám đốc Mindra

- 13·12Xác nhận và mở lại số dư đầu kỳ

↓

4Làm hằng ngày

##### Kế toán, Kế toán trưởng Kế toán trưởng

- 13·1Xem danh sách và chi tiết bút toán
- 13·2Lập bút toán nháp
- 13·3Dùng gợi ý định khoản
- 13·4Ghi sổ bút toán
- 13·5Đảo và điều chỉnh bút toán đã ghi sổ
- 13·6Bỏ ghi sổ để sửa hoặc hủy bút toán
- 13·7Xem Sổ Nhật ký chung và sổ cái
- 13·8Xem bảng cân đối số phát sinh và số dư theo đối tượng
- 13·9Truy vết từ số dư tới bút toán và chứng từ
- 03·1Xem danh sách và tìm đối tác
- 03·3Xem chi tiết đối tác
- 03·4Tạo nhanh đối tác trên chứng từ
- 03·8Ngừng dùng và xóa đối tác
- 03·9Gộp đối tác trùng
- 03·10Đổi mã đối tác
- 21·5Đính kèm tệp vào chứng từ hoặc đối tác
- 21·6Xem và tải tệp đính kèm
- 21·7Gỡ tệp khỏi chứng từ

##### Tổng giám đốc Tổng giám đốc Hoàn Long, Giám đốc Mindra

- 21·9Xác nhận thay đổi nhạy cảm

##### Quản trị Quản trị viên

- 01·5Khóa và mở khóa người dùng
- 04·1Xem danh sách kết nối và trạng thái
- 04·3Ngừng dùng và xóa kết nối
- 04·4Chạy đồng bộ
- 04·5Xem lịch sử đồng bộ và chạy lại lượt có lỗi
- 04·6Tra cứu và sửa liên kết mã
- 04·8Xem thông báo đã gửi và gửi lại thông báo lỗi

##### Mọi người dùng cả 12 người

- 01·3Chuyển pháp nhân làm việc

##### Hệ thống tự chạy

- 21·1Ghi nhật ký truy cập tự động
- 04·7Gửi thông báo qua Lark và email

↓

5Cuối tháng và kiểm soát

##### Kế toán, Kế toán trưởng Kế toán trưởng

- 02·4Khóa và mở lại kỳ kế toán
- 02·18Xuất Sổ Nhật ký chung sang MISA
- 13·13Đối soát số dư hằng đêm và xử lý chênh lệch
- 21·2Tra cứu nhật ký truy cập
- 21·3Xem lịch sử thay đổi của một bản ghi
- 21·4Xuất nhật ký
- 21·8Lưu trữ và hủy tệp theo thời hạn

##### Tổng giám đốc Tổng giám đốc Hoàn Long, Giám đốc Mindra

- 21·10Báo cáo ngoại lệ hằng tháng
- 21·11Xử lý sự cố sửa dữ liệu

##### Quản trị Quản trị viên

- 01·12Rà soát quyền và phiên đăng nhập

- Một người giữ được nhiều vai trò, gán riêng cho từng công ty (BA-12).

- Quản lý (các trưởng bộ phận) và Người lập phiếu (mọi nhân viên cần đề nghị chi) chưa có việc riêng ở Release 0; việc chính là lập và duyệt phiếu, có từ Release 1. Nhân viên khác chỉ làm các việc của mọi người dùng.
