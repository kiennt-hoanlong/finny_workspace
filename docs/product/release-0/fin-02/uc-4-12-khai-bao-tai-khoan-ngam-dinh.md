# FIN-02 UC 4.12 Khai báo tài khoản ngầm định

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.12 Khai báo tài khoản ngầm định

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo tài khoản ngầm định |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo tài khoản ngầm định theo loại chứng từ và vai trò dòng. Mục đích: chứng từ được điền sẵn tài khoản, giảm nhập tay. |
| Tác nhân | Người có **quyền** Tạo: thêm. Người có quyền Sửa: sửa. Người có quyền Xóa: **ngừng dùng**, dùng lại. |
| Mô tả ngắn | Người dùng khai báo **tài khoản** mà hệ thống tự điền khi lập **chứng từ**. Mỗi dòng khai báo theo **loại chứng từ**, **loại nghiệp vụ** và **vai trò dòng** (tiền, phải thu, phải trả, thuế, doanh thu, chi phí). |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Tài khoản ngầm định". Các nút "Thêm", "Sửa", "Ngừng dùng", "Dùng lại" chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-01, QT-02, QT-04, QT-50, QT-62, QT-85 |
| Kết quả | Dòng **tài khoản ngầm định** ở trạng thái Đang dùng, được dùng để điền sẵn tài khoản trên chứng từ. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện danh sách gồm: phạm vi, loại chứng từ, loại nghiệp vụ, vai trò dòng, **bên Nợ** hoặc Có, tài khoản, trạng thái. Người dùng lọc theo phạm vi, loại chứng từ, vai trò dòng. Dòng riêng của công ty ở trên, rồi đến dòng dùng chung; trong mỗi nhóm sắp theo loại chứng từ, vai trò dòng, đúng thứ tự xét ở QT-50. Bộ lọc Trạng thái mặc định Đang dùng; dòng Ngừng dùng có nhãn và nút "Dùng lại". Không có dòng khớp thì hiện "Không có tài khoản ngầm định phù hợp".
2. Người có quyền Tạo bấm "Thêm", nhập các trường theo Bảng 4.12, bấm "Lưu". Dòng dùng chung chỉ chọn được **tài khoản dùng chung**. Dòng riêng của một công ty chọn được tài khoản dùng chung và **tài khoản riêng của pháp nhân** đó (QT-04).
3. Hệ thống kiểm tra theo các bước 3a, 3b, lưu ở trạng thái Đang dùng và ghi nhật ký. Mỗi lần thêm, sửa, ngừng dùng được đưa vào báo cáo ngoại lệ của tháng (QT-85). Thay đổi chỉ áp dụng cho chứng từ lập sau lúc đổi. Chứng từ và **bút toán** đã có giữ nguyên (QT-50). Hệ thống hiện "Đã thêm tài khoản ngầm định Phiếu chi, Tiền, Có 1111" hoặc "Đã lưu tài khoản ngầm định Phiếu chi, Tiền". Hộp thoại đóng, về danh sách (QT-93 a).
4. Khi lập chứng từ, hệ thống tìm dòng khớp loại nghiệp vụ và vai trò dòng. Hệ thống xét theo thứ tự sau và lấy dòng khớp đầu tiên (QT-50):
   - (1) dòng riêng của công ty, đúng loại chứng từ;
   - (2) dòng riêng của công ty, để trống loại chứng từ;
   - (3) dòng dùng chung, đúng loại chứng từ;
   - (4) dòng dùng chung, để trống loại chứng từ.
   Trong mỗi bậc (1) đến (4), dòng đúng loại nghiệp vụ xét trước dòng để trống loại nghiệp vụ.

   Hệ thống điền tài khoản vào đúng bên Nợ hoặc **bên Có**. Người dùng sửa được tài khoản trên chứng từ trước khi **ghi sổ**. Ví dụ phiếu chi của Mindra: Mindra chưa có dòng riêng, hệ thống lấy dòng dùng chung "Phiếu chi, Tiền, Có 1111".
5. Người có quyền Xóa bấm "Ngừng dùng" trên một dòng. Dòng Ngừng dùng không còn được dùng để điền sẵn (QT-02). Bấm "Dùng lại" thì dòng trở về Đang dùng, không hỏi xác nhận. Hộp xác nhận theo QT-93 d chỉ khi ngừng dùng. Xong thì hiện "Đã ngừng dùng tài khoản ngầm định Phiếu chi, Tiền" hoặc "Đã dùng lại tài khoản ngầm định Phiếu chi, Tiền".

**Luồng ngoại lệ**

- 3a. Trùng một dòng đã có ở cả công ty, loại chứng từ, loại nghiệp vụ và vai trò dòng: hệ thống không lưu. Hệ thống hiện "Đã có tài khoản ngầm định cho tổ hợp này. Hãy sửa dòng đã có" (QT-50).
- 3b. Thiếu vai trò dòng, bên hoặc tài khoản: hệ thống hiện câu báo nêu tên trường còn thiếu, không lưu. Ví dụ thiếu tài khoản thì hiện "Chưa nhập Tài khoản. Hãy nhập Tài khoản".
- 4a. Không có dòng nào khớp: ô tài khoản trên chứng từ để trống, người lập chứng từ tự chọn.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.12 Dữ liệu nhập của tài khoản ngầm định**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm, hoặc riêng một công ty. Mặc định Dùng chung cả nhóm. Chọn riêng thì ô Pháp nhân hiện ra, cố định theo công ty đang chọn. | Ô chọn | Có | Dùng chung cả nhóm |
| 2 | Loại chứng từ | Để trống là áp dụng cho mọi loại chứng từ | Ô chọn | Không | Phiếu chi |
| 3 | Loại nghiệp vụ | Danh sách nạp sẵn ở FIN-02:<br>Thu tiền khách hàng, Trả nhà cung cấp, Tạm ứng, Hoàn ứng, Nộp thuế, Chuyển tiền nội bộ, Thu khác, Chi khác. Để trống là áp dụng cho mọi loại nghiệp vụ. | Ô chọn | Không | |
| 4 | Vai trò dòng | Chọn một trong 11 giá trị. Nhóm tiền và công nợ: Tiền, Phải trả, Phải thu, **Tạm ứng**. Nhóm thuế: **Thuế giá trị gia tăng** đầu vào, Thuế giá trị gia tăng đầu ra. Nhóm doanh thu và chi phí: Doanh thu, **Giảm trừ doanh thu**, Chi phí. Nhóm tỷ giá: Lãi **chênh lệch tỷ giá**, Lỗ chênh lệch tỷ giá. | Ô chọn | Có | Tiền |
| 5 | Bên | Nợ hoặc Có | Ô chọn | Có | Có |
| 6 | Tài khoản | Tài khoản theo **Thông tư 99**. Dòng dùng chung chỉ chọn tài khoản dùng chung (QT-04). | Ô chọn tài khoản | Có | 1111 |
