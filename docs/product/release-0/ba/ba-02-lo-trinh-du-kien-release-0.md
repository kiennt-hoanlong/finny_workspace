# BA-02 Lộ trình dự kiến Release 0

> Chép từ chương BA-02 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Tóm lại. Làm từ thứ ba 08/12 đến thứ năm 31/12/2026, 18 ngày làm việc. Làm phần nền trước (đăng nhập, vai trò, hệ thống tài khoản), các phân hệ khác chạy song song sau đó.

### Mốc chính

| Ngày | Mốc | Kiểm bằng cách |
| --- | --- | --- |
| 08/12 | Bắt đầu | BA-01, BA-02 và đặc tả FIN-01 FIN_Quan tri va phan quyen đã duyệt |
| 09/12 | Phần nền FIN-01 xong | Đăng nhập được, có hai pháp nhân và các vai trò. Từ đây FIN-02 FIN_Danh muc ke toan, FIN-03 FIN_Danh ba doi tac bắt đầu |
| 14/12 | Phần nền FIN-02 xong | Có hệ thống tài khoản Thông tư 99 và kỳ kế toán. Từ đây sổ cái bắt đầu |
| 18/12 | FIN-01 xong | Quản trị viên tạo đủ tài khoản thật, gán vai trò; trưởng bộ phận nhân sự nhập hồ sơ nhân viên |
| 23/12 | Danh mục và sổ cái xong | Kế toán trưởng nhập thử số dư đầu kỳ, ghi vài bút toán, xem sổ cái |
| 30/12 | Bút toán công nợ xong | Ghi bút toán theo từng khách hàng, nhà cung cấp; xuất thử Sổ Nhật ký chung sang MISA |
| 31/12 | Release 0 xong | Lark và nhật ký chạy; nghiệm thu theo 6 tiêu chí thành công ở BA-01 |

### Lịch theo phân hệ

Xem biểu đồ ở đầu trang. Mỗi thanh là một phần việc, màu theo phân hệ, ghi rõ số ngày làm việc. Thứ tự đã xếp theo quan hệ giữa các phân hệ ở BA-09: phân hệ nào cần dữ liệu của phân hệ khác thì làm sau.

### Điều kiện bắt đầu và xong

Xong nghĩa là: chạy được trên môi trường thử, qua hết tiêu chí chấp nhận trong đặc tả, người dùng chính đã thử và đồng ý.

| Phân hệ | Bắt đầu khi | Người thử để xác nhận xong |
| --- | --- | --- |
| FIN-01 FIN_Quan tri va phan quyen | Đặc tả FIN-01 đã duyệt | Quản trị viên, trưởng bộ phận nhân sự |
| FIN-02 FIN_Danh muc ke toan | Phần nền FIN-01 xong | Kế toán trưởng |
| FIN-03 FIN_Danh ba doi tac | Phần nền FIN-01 xong | Kế toán trưởng |
| FIN-13 FIN_But toan va so cai | Phần nền FIN-02 xong; bút toán công nợ cần thêm FIN-03 xong | Kế toán trưởng |
| FIN-04 FIN_Ket noi he thong | FIN-01 xong, đã có quyền ứng dụng trên Lark | Quản trị viên, Tổng giám đốc Hoàn Long nhận thử thông báo |
| FIN-21 FIN_Nhat ky va kiem toan | Bảng ghi nhật ký có từ ngày đầu, mọi phân hệ ghi vào đó; 30/12 chỉ làm màn hình xem và báo cáo ngoại lệ | Tổng giám đốc Hoàn Long, Giám đốc Mindra |
