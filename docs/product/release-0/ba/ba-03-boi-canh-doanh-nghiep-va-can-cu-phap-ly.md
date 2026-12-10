# BA-03 Bối cảnh doanh nghiệp và căn cứ pháp lý

> Chép từ chương BA-03 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Tóm lại. Hai công ty nhỏ, khoảng 10 người, chỉ có một kế toán. Vì vậy Finny cho một người kiêm nhiều việc ở những chỗ luật không cấm, và bù lại bằng nhật ký, thông báo cho Tổng giám đốc và báo cáo hằng tháng. Sổ trên Finny ghi theo Thông tư 99; sổ chính thức trên MISA vẫn theo Thông tư 133.

### Cơ cấu pháp nhân

| Pháp nhân | Vị trí | Tổng giám đốc |
| --- | --- | --- |
| Hoàn Long | Công ty mẹ | Tổng giám đốc Hoàn Long |
| Mindra | Công ty con | Giám đốc Mindra (giám đốc, giữ vai trò Tổng giám đốc) |

- Tách riêng theo từng công ty: sổ kế toán, bút toán, kỳ kế toán, nguồn tiền, hồ sơ nhân viên, vai trò của từng người.

- Dùng chung cả nhóm: danh sách người dùng (một tài khoản đăng nhập, có vai trò khác nhau ở mỗi công ty), danh bạ đối tác.

- Thay đổi dùng chung cả nhóm do Tổng giám đốc Hoàn Long xác nhận.

### Bộ máy và người dùng thật

Danh sách người và việc ở BA-01, mục 2. Bốn điều sau của bộ máy làm nên nhiều quy tắc trong đặc tả:

- Chỉ có một kế toán. Kế toán trưởng vừa là kế toán, vừa là kế toán trưởng của cả hai công ty, tự lập và tự ghi sổ bút toán. Không quy tắc nào được đòi hai kế toán.

- Chưa có thủ quỹ. Kế toán trưởng đang giữ quỹ tiền mặt.

- Có hai Tổng giám đốc. Việc của Tổng giám đốc này mà cần người duyệt thì chuyển sang Tổng giám đốc kia (Tổng giám đốc Hoàn Long và Giám đốc Mindra).

- Quản trị viên không đụng số liệu kế toán. Quản trị viên tạo tài khoản, gán quyền, nhưng không có quyền gì trên sổ kế toán. Đây là chỗ duy nhất không cho kiêm nhiệm.

### Chế độ kế toán

| Nội dung | Áp dụng |
| --- | --- |
| Cấu trúc sổ | Finny có hai bộ sổ: một của Hoàn Long, một của Mindra. Mỗi bộ sổ có hai version: version gốc theo Thông tư 99, là sổ ghi hằng ngày trên Finny; version MISA theo Thông tư 133, lập từ version gốc bằng cách đổi số hiệu tài khoản, để đẩy sang MISA. Release 0 chỉ có version gốc; version MISA làm ở FIN-20 FIN_Chuyen so MISA từ Release 3 |
| Chế độ kế toán trên Finny | Thông tư 99/2025/TT-BTC , thay Thông tư 200 từ năm tài chính 2026. Hệ thống tài khoản nạp sẵn theo thông tư này |
| Chế độ kế toán trên MISA | Thông tư 133 (cho doanh nghiệp nhỏ và vừa). Khi xuất sang MISA, số hiệu tài khoản được đổi theo bảng chuyển đổi. Ví dụ: tài khoản 3386 trên Finny thành 3385 trên MISA |
| Sổ chính thức | MISA. Báo cáo tài chính và tờ khai lập trên MISA |
| Hình thức sổ | Nhật ký chung: mọi bút toán ghi vào Sổ Nhật ký chung theo thứ tự thời gian, rồi lên sổ cái từng tài khoản |
| Đồng tiền ghi sổ | Đồng Việt Nam. Khoản bằng ngoại tệ quy đổi theo tỷ giá |
| Sửa sai | Bút toán đã ghi sổ không xóa được. Sửa bằng bút toán điều chỉnh, hoặc bỏ ghi sổ có lưu vết |

### Căn cứ pháp lý áp dụng

| Văn bản | Quy định gì | Ảnh hưởng tới Finny |
| --- | --- | --- |
| Luật Kế toán 2015 | Chứng từ, sổ kế toán, sửa sổ, lưu trữ, kế toán trưởng, kiêm nhiệm | Không xóa bút toán đã ghi sổ; chứng từ lưu 5 năm, 10 năm hoặc vĩnh viễn; kế toán trưởng phải được bổ nhiệm |
| Nghị định 174/2016/NĐ-CP | Hướng dẫn Luật Kế toán: hạn lưu, tiêu hủy, kiêm nhiệm ở doanh nghiệp siêu nhỏ | Ô "Được kiêm nhiệm" của mỗi pháp nhân; tài liệu chưa hết hạn lưu thì không xóa được |
| Thông tư 99/2025/TT-BTC | Hệ thống tài khoản, chứng từ, sổ, chống can thiệp sổ | Hệ thống tài khoản nạp sẵn; mỗi bút toán đã ghi sổ có mã kiểm tra để phát hiện bị sửa |
| Luật Bảo vệ dữ liệu cá nhân 2025 | Giữ và dùng dữ liệu cá nhân | Số CCCD, tài khoản nhận lương bị che với người không có quyền; căn cứ giữ dữ liệu là hợp đồng lao động, không xin đồng ý từng người |
| Luật Giao dịch điện tử 2023 | Giá trị của chứng từ và tệp điện tử | Tệp đính kèm lưu nguyên bản, không sửa được, in được |
| Thông tư 45/2013/TT-BTC, Nghị định 320/2025/NĐ-CP | Ngưỡng tài sản cố định, thời gian phân bổ công cụ dụng cụ | Chỉ là tham số nạp sẵn ở FIN-02 FIN_Danh muc ke toan, dùng từ giai đoạn sau |

Hóa đơn điện tử (Nghị định 123/2020/NĐ-CP) chưa liên quan Release 0: Finny không lập hóa đơn.

### Ngoại lệ công ty đã chấp nhận

Những chỗ công ty lớn sẽ tách người, còn ở đây một người làm, kèm cách kiểm soát bù:

| Ngoại lệ | Vì sao được phép | Kiểm soát bù |
| --- | --- | --- |
| Kế toán trưởng giữ quỹ tiền mặt | Luật Kế toán 2015 Điều 52 và Nghị định 174/2016 Điều 19 cho doanh nghiệp siêu nhỏ | Pháp nhân phải đánh dấu "Được kiêm nhiệm" và tải văn bản tự xác nhận là doanh nghiệp siêu nhỏ; tạo hay đổi người giữ quỹ cần Tổng giám đốc xác nhận |
| Một người tự lập và tự ghi sổ bút toán | Chỉ có một kế toán; luật không bắt buộc hai người | Nhật ký mọi thao tác; Tổng giám đốc được báo ngay việc nhạy cảm và xem lại qua báo cáo ngoại lệ hằng tháng |
| Một người giữ nhiều vai trò khác | Luật không cấm | Hiện ở màn hình rà soát quyền và trong báo cáo hằng tháng |

Cần làm trước khi chạy thật: hai công ty chưa có văn bản tự xác nhận doanh nghiệp siêu nhỏ để tải lên ô "Được kiêm nhiệm".
