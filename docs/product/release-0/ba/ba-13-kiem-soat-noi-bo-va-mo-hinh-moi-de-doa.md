# BA-13 Kiểm soát nội bộ và mô hình mối đe dọa

> Chép từ chương BA-13 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Hai công ty chỉ có một người làm kế toán và một quản trị viên, nên không chia được việc cho nhiều người kiểm chéo. Finny bù bằng hai lớp: chặn trước những việc không được làm, và phát hiện sau để Tổng giám đốc thấy ngay việc bất thường. Rủi ro đã chấp nhận, không chặn thêm, ghi ở BA-06.

### Năm rủi ro và cách chặn

| Rủi ro | Chặn trước | Phát hiện sau |
| --- | --- | --- |
| 1. Sửa sổ để che sai sót hoặc gian lận Ví dụ: sửa số tiền một bút toán tháng trước sau khi đã báo cáo | Bút toán đã ghi sổ không sửa, không xóa; chỉ đảo hoặc bỏ ghi sổ, có nhật ký (FIN-13 QT-19). Kỳ đã khóa không ghi sổ được (FIN-13 QT-02). Số bút toán tăng liên tục, không bỏ số (FIN-13 QT-08). Tổng giám đốc không ghi sổ ở công ty mình (FIN-01 QT-31.2) | Đối soát số dư và so mã kiểm tra bút toán mỗi đêm; lệch thì báo kế toán trưởng. Báo cáo ngoại lệ hằng tháng gửi Tổng giám đốc xác nhận |
| 2. Đưa tiền về tài khoản của mình Ví dụ: đổi số tài khoản nhận lương của nhân viên thành tài khoản khác | Đổi tài khoản nhận lương phải có kế toán trưởng duyệt; không ai tự duyệt cho mình (FIN-01 QT-44.5). Tạo nguồn tiền, đổi người giữ quỹ phải chờ Tổng giám đốc xác nhận (mục 2) | Số tài khoản mới trùng tài khoản của hồ sơ khác thì báo ngay Tổng giám đốc (FIN-01 QT-44.7b) |
| 3. Quản trị viên tự cấp quyền Ví dụ: tự bật quyền ghi sổ để sửa bút toán | Vai trò Quản trị không có quyền nào trên sổ kế toán; không tự gán vai trò cho mình; không gán được Tổng giám đốc (khóa cứng, BA-12) | Gán vai trò nhạy cảm, bật quyền trên sổ, tạo tài khoản đều báo ngay Tổng giám đốc (mục 3). Tổng giám đốc có nút Khóa khẩn tài khoản quản trị viên (FIN-01 QT-10a) |
| 4. Xóa dấu vết Ví dụ: xóa dòng nhật ký hoặc tệp chứng từ gốc | Nhật ký chỉ ghi thêm, không ai sửa, xóa (FIN-21 QT-06). Tệp chứng từ chỉ hủy khi hết hạn lưu, có biên bản hủy (FIN-21 QT-23, QT-24) | Các dòng nhật ký nối nhau bằng khóa chống sửa nhật ký , kiểm mỗi đêm (FIN-21 QT-33). Lệch là có người can thiệp thẳng vào cơ sở dữ liệu: kế toán trưởng ghi kết luận, Tổng giám đốc xác nhận (FIN-21 QT-33.1) |
| 5. Lộ dữ liệu cá nhân Ví dụ: số CCCD, tài khoản nhận lương của nhân viên bị chép ra ngoài | Số CCCD, mã số thuế cá nhân, số sổ bảo hiểm, tài khoản nhận lương luôn hiện dạng che, chỉ 4 số cuối (FIN-01 QT-21a). Tin Lark, email không mang các số này | Mỗi lần bấm "Hiện" để xem đủ số đều ghi nhật ký; báo cáo hằng tháng đếm số lần theo người |

Mã kiểm tra: một chuỗi ký tự tính từ nội dung dữ liệu. Sửa dù một chữ số thì mã kiểm tra đổi, nên so mã kiểm tra là biết dữ liệu có bị sửa ngoài phần mềm hay không.

### Việc phải chờ Tổng giám đốc xác nhận

Những việc dưới đây chưa có hiệu lực khi lưu. Hệ thống tạo yêu cầu, Tổng giám đốc của công ty đó xác nhận hoặc từ chối trên màn hình ở FIN-21. Người xác nhận luôn khác người đề nghị.

| # | Việc | Phân hệ |
| --- | --- | --- |
| 1 | Tạo nguồn tiền, đổi người giữ quỹ, ngừng dùng hoặc dùng lại nguồn tiền | FIN-02 FIN_Danh muc ke toan |
| 2 | Thêm mức mới của tham số thuế, bảo hiểm, biểu thuế thu nhập cá nhân | FIN-02 |
| 3 | Đổi tham số kiểm soát, khi Tổng giám đốc đã bật "xác nhận khi đổi ngưỡng" | FIN-02 |
| 4 | Mở lại kỳ thuộc năm đã phát hành báo cáo tài chính, khi người mở không phải Tổng giám đốc | FIN-02 |
| 5 | Sửa ngày phát hành báo cáo tài chính năm | FIN-02 |
| 6 | Ghi sổ bút toán lập tay có tỷ giá lệch quá mức chặn, cài sẵn 3% | FIN-13 FIN_But toan va so cai |
| 7 | Xác nhận đợt số dư đầu kỳ | FIN-13 |

### Việc báo ngay cho Tổng giám đốc

Những việc dưới đây có hiệu lực ngay, nhưng hệ thống gửi thông báo kiểm soát qua Lark và email cho Tổng giám đốc ngay lúc đó. Người là đối tượng của tin không nhận tin. Danh sách đầy đủ và câu chữ của từng tin nằm ở BA-14, phần FIN-01 FIN_Quan tri va phan quyen, Bảng 3.3a.

- Tài khoản: tạo tài khoản; khóa, mở khóa, cấp lại mật khẩu, đổi email của người giữ vai trò nhạy cảm; khóa khẩn quản trị viên.

- Vai trò và quyền: gán, gỡ Quản trị, Kế toán, Kế toán trưởng, Nhân sự, Thủ quỹ, Xem báo cáo; bật quyền trên danh mục, đối tác, sổ, nhật ký; đổi tên vai trò.

- Công ty: ngừng hoạt động một công ty; đổi kế toán trưởng, người đại diện theo pháp luật; bật "Được kiêm nhiệm".

- Nhân sự: đổi trưởng phòng; ghi ngày nghỉ việc cho người giữ vai trò nhạy cảm; duyệt tài khoản nhận lương trùng hồ sơ khác.

- Ngoài phần mềm: đội phát triển chạy lệnh quản trị dựng sẵn hoặc khôi phục sao lưu.

Mọi việc ở mục 2 và mục 3 đều vào báo cáo ngoại lệ hằng tháng. Tổng giám đốc xác nhận đã xem báo cáo này mỗi tháng (FIN-21 FIN_Nhat ky va kiem toan).
