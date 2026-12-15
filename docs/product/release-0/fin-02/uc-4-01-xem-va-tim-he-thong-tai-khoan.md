# FIN-02 UC 4.1 Xem và tìm hệ thống tài khoản

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.1 Xem và tìm hệ thống tài khoản

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem và tìm hệ thống tài khoản |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng, Tổng giám đốc Hoàn Long và Giám đốc Mindra cần xem, tìm tài khoản trên cây. Mục đích: chọn đúng tài khoản khi hạch toán và biết tài khoản đó chuyển sang tài khoản MISA nào. |
| Tác nhân | Người có **quyền** Xem |
| Mô tả ngắn | Người dùng xem **hệ thống tài khoản** dạng cây. Người dùng lọc theo loại và trạng thái, tìm theo số hiệu, tên. |
| Điều kiện trước | Thỏa cả hai điều:<br>- Người dùng đã đăng nhập.<br>- Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc.<br>Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16). Công ty đang ngừng hoạt động vẫn chọn được để xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng đã đăng nhập, có quyền Xem trên FIN-02, chọn menu "Danh mục › Hệ thống tài khoản". |
| Quy tắc áp dụng | QT-01, QT-07, QT-08, QT-11, QT-64, QT-81 |
| Kết quả | Cây **tài khoản** của công ty đang chọn, khớp điều kiện lọc. |
| Kết quả khi thất bại | Cây không đổi. Khi không có tài khoản khớp, hệ thống hiện "Không tìm thấy tài khoản phù hợp. Hãy đổi từ khóa hoặc bộ lọc". |

**Luồng chính**

1. Hệ thống hiện cây tài khoản của công ty đang chọn. Cây gồm **tài khoản dùng chung** và **tài khoản riêng của pháp nhân** của công ty đó. Tài khoản sắp theo số hiệu tăng dần. Mặc định cây chỉ hiện tài khoản Đang dùng.
2. Mỗi dòng hiện số hiệu, tên, cấp, **loại tài khoản**, **tính chất số dư** và đánh dấu "Được hạch toán". Dòng cũng hiện các **chiều theo dõi** đang bật, **mức kiểm soát lập tay**, **tài khoản MISA** tương ứng và trạng thái. Đánh dấu "Được hạch toán" tính theo công ty đang chọn (QT-07). Tài khoản riêng của công ty có nhãn "Riêng". Tài khoản **khóa ghi sổ** có biểu tượng khóa.
3. Người dùng gõ từ khóa vào ô tìm kiếm. Hệ thống tìm trong số hiệu, tên và tên tiếng Anh, không phân biệt chữ hoa, chữ thường và dấu. Hệ thống giữ nguyên các cấp trên của tài khoản tìm thấy, để người dùng biết vị trí của tài khoản trong cây.
4. Người dùng chọn bộ lọc: loại tài khoản, trạng thái, được **hạch toán**, khóa ghi sổ, chỉ tài khoản riêng.
5. Người dùng bấm vào một tài khoản để xem chi tiết. Chi tiết gồm thông tin theo Bảng 4.2 và các quy tắc chuyển sang **MISA** (4.6). Chi tiết cũng có lịch sử thay đổi, lấy từ **nhật ký truy cập** (FIN-21 FIN_Nhat ky va kiem toan). Mục lịch sử hiện với mọi người có quyền Xem tài khoản ở FIN-02, không cần quyền ở FIN-21 (FIN-21 QT-12 b). Chi tiết có liên kết "Xem sổ" mở sổ cái của tài khoản ở FIN-13 FIN_But toan va so cai, kỳ đang mở. Người không có quyền Xem ở FIN-13 thì không thấy liên kết.
6. Người có quyền Xuất dữ liệu bấm "Xuất ra Excel". Hệ thống xuất đúng các dòng và cột đang hiện theo bộ lọc, kể cả cột Tài khoản MISA. Đầu tệp ghi công ty, ngày giờ xuất, người xuất. Hệ thống ghi nhật ký với hành động Xuất dữ liệu (như QT-89 h). Hệ thống tải tệp về máy và hiện "Đã xuất 152 tài khoản ra Excel" (Bảng 3.2 dòng 2).

**Luồng ngoại lệ**

- 2a. Cột tài khoản MISA lấy từ **quy tắc ngầm định**: tài khoản còn Chưa chọn thì hệ thống hiện "Chưa chọn". Tài khoản có **cách chuyển** Không chuyển thì hệ thống hiện "Không chuyển" (QT-28).
- 2b. Tài khoản 4111 có hai **tài khoản con** `41111`, `41112`: hệ thống vẫn hiện đánh dấu "Được hạch toán" (QT-64).
- 3a. Không có tài khoản nào khớp: hệ thống hiện "Không tìm thấy tài khoản phù hợp. Hãy đổi từ khóa hoặc bộ lọc".
- 4a. Người dùng đổi công ty: cây hiện tài khoản dùng chung và tài khoản riêng của công ty mới chọn. Ô Pháp nhân chỉ hiện công ty mà người dùng có quyền Xem trên FIN-02.
- 4b. Người dùng không có quyền Xem trên FIN-02 tại công ty đang làm việc: menu không có nhóm Danh mục. Mở thẳng đường dẫn thì hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" (FIN-01 mục 6, dòng 11). Riêng người giữ vai trò Quản trị thì hiện "Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu". Cả hai trường hợp ghi nhật ký Bị từ chối.
- 6a. Bộ lọc không còn dòng nào: hệ thống không tạo tệp, hiện "Không có tài khoản nào để xuất. Hãy đổi bộ lọc".
- 6b. Lập tệp lỗi giữa chừng: hệ thống không tải tệp, không ghi nhật ký Xuất dữ liệu, hiện "Xuất tệp không thành công. Hãy thử lại".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Quản trị viên giữ vai trò Quản trị ở cả hai công ty và vai trò Quản lý ở Mindra. | Tìm cách mở "Danh mục › Hệ thống tài khoản". | Không mở được, kể cả ở Mindra. Kiểm cùng FIN-01 FIN_Quan tri va phan quyen. |
| 2 | Mindra đang ngừng hoạt động. | Kế toán trưởng tìm cách chọn Mindra làm công ty đang làm việc ở FIN-02. | Chọn được Mindra. Thanh trên cùng có nhãn Đang ngừng hoạt động. Xem được cây tài khoản, danh sách kỳ, lịch sử khóa kỳ, bấm được Kiểm tra sổ. Không có nút Thêm, Sửa, Xóa, Khóa kỳ, Mở lại kỳ, Xuất (FIN-01 QT-16.2). Gọi thẳng chức năng ghi thì hiện "Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ công ty hoạt động lại". |
| 3 | Dữ liệu nạp sẵn. | Mở nhánh 641 và 642 trên cây. | Thấy các tài khoản cấp 2 theo QT-51, ví dụ 6417 và 6427 "Chi phí dịch vụ mua ngoài". Nhánh 641 không có 6416. Thuế thu nhập doanh nghiệp hiện hành là 82111. |
| 4 | Dữ liệu nạp sẵn. | Mở nhánh 511 và 521 trên cây. | Thấy 5111 "Doanh thu bán hàng hóa", 5113 "Doanh thu cung cấp dịch vụ" dưới 511; 5211, 5212, 5213 dưới 521. 511 và 521 không còn đánh dấu "Được hạch toán". |
