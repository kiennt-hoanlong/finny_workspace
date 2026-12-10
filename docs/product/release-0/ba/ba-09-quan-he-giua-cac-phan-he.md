# BA-09 Quan hệ giữa các phân hệ

> Chép từ chương BA-09 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Dữ liệu dùng chung và phạm vi kiểm lại

Mũi tên là dữ liệu đi từ phân hệ chủ sang phân hệ dùng. Chỉ phân hệ chủ được tạo, sửa, xóa dữ liệu của mình; phân hệ khác chỉ đọc. Dòng Đổi thì kiểm trong mỗi ô: đặc tả hoặc mã của phân hệ đó đổi thì chạy lại ca kiểm thử của các phân hệ ghi ở đó.

**Chữ trong hình** (sơ đồ gốc xem ở artifact):

- FIN-01 Quản trị và phân quyền
- Chủ: pháp nhân, người dùng, vai trò, ma trận quyền, phòng ban, hồ sơ nhân viên
- Đổi thì kiểm: cả năm phân hệ còn lại
- mọi phân hệ đọc
- FIN-02 Danh mục kế toán
- Chủ: tài khoản, kỳ kế toán,
- chứng từ, loại tiền, tỷ giá,
- nguồn tiền, tham số
- Đổi thì kiểm: FIN-13,
- tệp xuất sang MISA
- FIN-13 Bút toán và sổ cái
- Chủ: bút toán, số dư
- Đổi thì kiểm: FIN-02 (xuất MISA),
- FIN-21 (báo cáo ngoại lệ)
- FIN-03 Danh bạ đối tác
- Chủ: đối tác
- Đổi thì kiểm: FIN-13
- tài khoản, kỳ,
- chứng từ, tiền
- bút toán để
- xuất MISA
- đối tác
- ghi nhật ký
- ghi nhật ký;
- bút toán cho báo cáo ngoại lệ
- ghi nhật ký
- FIN-21 Nhật ký và kiểm toán
- Chủ: nhật ký truy cập, tệp đính kèm, xác nhận của Tổng giám đốc, báo cáo ngoại lệ. Mọi phân hệ ghi vào.
- Đổi thì kiểm: cả năm phân hệ còn lại
- FIN-04 Kết nối hệ thống
- Chủ: kết nối, hàng đợi thông báo. FIN-01, 02, 13, 21 gửi tin qua đây ra Lark, email.
- Đổi thì kiểm: mọi chỗ gửi tin ở FIN-01, 02, 13, 21
