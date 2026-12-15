# FIN-13 UC 4.3 Dùng gợi ý định khoản

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Dùng gợi ý định khoản

| Mục | Nội dung |
| --- | --- |
| Tên use case | Dùng gợi ý định khoản |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần được gợi ý cặp tài khoản Nợ, Có khi lập bút toán. Nhờ vậy việc nhập nhanh hơn và định khoản nhất quán với các lần trước. |
| Tác nhân | Người có quyền Tạo (khi thêm **bút toán**) hoặc Người có quyền Sửa (khi sửa bút toán nháp) |
| Mô tả ngắn | Khi người dùng lập **bút toán**, hệ thống đề xuất cặp **tài khoản** **Nợ**, **Có**. Gợi ý dựa trên lịch sử **ghi sổ** của chính **pháp nhân** và **nghiệp vụ mẫu**, để nhập nhanh và nhất quán. |
| Điều kiện trước | Thỏa cả hai điều:<br>- Người dùng đã đăng nhập.<br>- Pháp nhân của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen).<br>Nghiệp vụ mẫu khai ở FIN-02 FIN_Danh muc ke toan, không bắt buộc. |
| Điều kiện kích hoạt | Người dùng đang ở biểu mẫu bút toán (4.2), đã nhập **diễn giải** hoặc chọn **đối tác**, **hạng mục chi phí**. |
| Quan hệ | Mở rộng của: Lập bút toán nháp (4.2). |
| Quy tắc áp dụng | QT-41, QT-42, QT-43 |
| Kết quả | Các **dòng bút toán** được điền sẵn tài khoản; người dùng vẫn toàn quyền sửa. |
| Kết quả khi không thành công | Không hiện gợi ý; người dùng tự chọn tài khoản. |

**Luồng chính**

1. Người dùng nhập diễn giải; có thể chọn thêm đối tác, hạng mục chi phí.
2. Hệ thống chuẩn hóa diễn giải (QT-42). Hệ thống tìm trong lịch sử ghi sổ của pháp nhân các cặp tài khoản đã dùng với diễn giải, đối tác, hạng mục chi phí đó. Đồng thời, hệ thống tìm nghiệp vụ mẫu đang dùng có từ khóa khớp diễn giải.
3. Hệ thống hiện tối đa 5 gợi ý, sắp theo QT-43. Gợi ý từ lịch sử hiện: tài khoản Nợ, tài khoản Có, số lần đã dùng, lần dùng gần nhất. Gợi ý từ nghiệp vụ mẫu hiện tên nghiệp vụ mẫu và các tài khoản của mẫu.
4. Người dùng bấm một gợi ý. Hệ thống chỉ điền tài khoản vào dòng còn trống; dòng người dùng đã chọn tài khoản thì giữ nguyên. Số tiền và các **chiều theo dõi** do người dùng nhập. Nếu gợi ý là nghiệp vụ mẫu, hệ thống ghi nhận nghiệp vụ mẫu đó trên bút toán.
5. Người dùng sửa lại tài khoản nếu cần và tiếp tục như 4.2.
6. Khi bút toán loại Thông thường được ghi sổ (4.4), hệ thống cộng 1 vào số lần dùng của từng cặp tài khoản Nợ, Có trong bút toán. Hệ thống ghi lại thời điểm dùng gần nhất. Sửa thẳng, hủy và đảo thì thống kê đổi theo QT-43 b.

**Luồng ngoại lệ**

1. 2a. Không có lịch sử và không có nghiệp vụ mẫu khớp: không hiện gợi ý, người dùng tự chọn tài khoản.
2. 3a. Gợi ý chứa tài khoản đã ngừng dùng: hệ thống không hiện gợi ý đó.
3. 4a. Người dùng bỏ qua gợi ý: bút toán lưu bình thường, không ghi nhận nghiệp vụ mẫu.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.
