# FIN-02 UC 4.9 Kích hoạt và ngừng dùng hạng mục chi phí

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Kích hoạt và ngừng dùng hạng mục chi phí

| Mục | Nội dung |
| --- | --- |
| Tên use case | Kích hoạt và ngừng dùng hạng mục chi phí |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần chỉ kích hoạt được hạng mục chi phí đã đủ căn cứ và hồ sơ. Mục đích: không khoản chi nào dùng hạng mục thiếu căn cứ. |
| Tác nhân | Người có **quyền** Sửa kích hoạt hạng mục. Người có quyền Xóa **ngừng dùng** và dùng lại hạng mục. |
| Mô tả ngắn | **Hạng mục chi phí** chỉ dùng được trên **chứng từ** sau khi kích hoạt. Hệ thống chỉ cho kích hoạt khi hạng mục có đủ **căn cứ pháp lý**, **điều kiện để chi phí được trừ** và **hồ sơ bắt buộc**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Hạng mục chi phí đã có (4.8). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 mở một hạng mục chi phí. Nút "Kích hoạt" chỉ hiện với người có quyền Sửa. Nút "Ngừng dùng", "Dùng lại" chỉ hiện với người có quyền Xóa. |
| Quy tắc áp dụng | QT-02, QT-41, QT-62, QT-63 |
| Kết quả | Hạng mục chuyển từ **Chưa kích hoạt** sang Đang dùng và chọn được trên chứng từ. Hoặc hạng mục chuyển sang Ngừng dùng. |
| Kết quả khi thất bại | Dữ liệu không đổi, hệ thống không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính (kích hoạt)**

1. Người có quyền Sửa mở hạng mục đang Chưa kích hoạt, bấm "Kích hoạt". Hạng mục mở từ cây ở 4.8; cây hạng mục có bộ lọc Trạng thái, chọn "Chưa kích hoạt" để lọc ra các hạng mục cần kích hoạt. Không có hạng mục nào Chưa kích hoạt thì hiện "Không có hạng mục nào chờ kích hoạt".
2. Nhóm cấp 1 chỉ cần mã, tên và **tính chất chi phí** (QT-41). Hạng mục cấp 2 phải thỏa cả ba điều kiện sau (QT-41):
   - Có căn cứ pháp lý.
   - Có điều kiện để chi phí được trừ.
   - Có ít nhất một hồ sơ đánh dấu bắt buộc.
   Hạng mục không được trừ khi tính thuế thì cần căn cứ pháp lý và lý do không được trừ. Hạng mục đó không cần hồ sơ (QT-41 b).
3. Hệ thống chuyển hạng mục sang Đang dùng và ghi nhật ký. Hệ thống hiện "Đã kích hoạt hạng mục VP-THUE". Màn hình về cây hạng mục, dòng vừa kích hoạt được chọn sẵn (QT-93 a).

**Luồng ngừng dùng và dùng lại**

1. Người có quyền Xóa bấm "Ngừng dùng" trên hạng mục Đang dùng. Hệ thống hỏi xác nhận, chuyển hạng mục sang Ngừng dùng và ghi nhật ký. Hộp xác nhận: "Ngừng dùng hạng mục VP-THUE? Phiếu mới không chọn được hạng mục này". Xong thì hiện "Đã ngừng dùng hạng mục VP-THUE".
2. Hạng mục Ngừng dùng không chọn được trên chứng từ mới. Chứng từ cũ giữ nguyên (QT-02).
3. Muốn dùng lại, người có quyền Xóa bấm "Dùng lại". Hệ thống kiểm tra ba điều kiện như bước 2 của luồng chính. Thiếu điều kiện thì hệ thống báo như Dùng lại 3a, 3b. Đủ điều kiện thì hệ thống chuyển hạng mục sang Đang dùng và ghi nhật ký. Xong thì hiện "Đã dùng lại hạng mục VP-THUE".

**Luồng ngoại lệ**

- 2a. Thiếu một hoặc nhiều điều kiện: hệ thống giữ trạng thái Chưa kích hoạt và liệt kê các mục còn thiếu. Hệ thống hiện "Chưa kích hoạt được hạng mục VP-THUE. Còn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi kích hoạt lại". Câu nêu đúng các mục còn thiếu, ghép bằng dấu phẩy: "Còn thiếu căn cứ pháp lý", "Còn thiếu điều kiện được trừ", "Còn thiếu căn cứ pháp lý, hồ sơ bắt buộc". Người dùng bổ sung theo 4.8 rồi kích hoạt lại.
- 2b. Hạng mục cấp 2 có nhóm cha chưa Đang dùng: hệ thống không kích hoạt, hiện "Nhóm VP chưa Đang dùng. Hãy kích hoạt nhóm cha trước" (QT-41 h).
- Ngừng dùng, bước 1a. Nhóm cấp 1 còn hạng mục cấp 2 Đang dùng: hệ thống không đổi, hiện "Nhóm VP còn 2 hạng mục đang dùng. Hãy ngừng dùng các hạng mục này trước".
- Ngừng dùng, bước 1c. Hạng mục "Chi phí cho dự án": không có nút Ngừng dùng. Gọi thẳng chức năng thì hệ thống từ chối, hiện "Hạng mục Chi phí cho dự án do hệ thống quản lý nên không ngừng dùng được. Hãy chọn hạng mục khác" (QT-38 d). Hạng mục con ngừng dùng ở 4.15.
- Ngừng dùng, bước 1b. Còn phiếu chưa ghi sổ dùng hạng mục: hộp xác nhận nêu thêm "Còn 3 phiếu chưa ghi sổ dùng VP-THUE. Các phiếu này vẫn giữ hạng mục"; người dùng vẫn ngừng dùng được.
- Dùng lại, bước 3a. Thiếu điều kiện: hệ thống giữ trạng thái Ngừng dùng, hiện "Chưa dùng lại được hạng mục VP-THUE. Còn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi bấm Dùng lại". Câu nêu đúng các mục còn thiếu như 2a.
- Dùng lại, bước 3b. Nhóm cha đang Ngừng dùng: hệ thống không đổi, hiện "Nhóm VP đang ngừng dùng. Hãy dùng lại nhóm trước".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giả định một người chỉ có quyền Tạo trên FIN-02. | Người đó mở một hạng mục Chưa kích hoạt. | Không thấy nút "Kích hoạt". |
| 2 | Hạng mục Chi phí cho dự án (CP-DUAN) do hệ thống nạp sẵn. | Kế toán trưởng mở hạng mục này. | Không thấy nút "Sửa", "Ngừng dùng", "Xóa" (QT-38 d). |

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.
