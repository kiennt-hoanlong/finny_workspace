# BA-06 Giả định, ràng buộc, rủi ro và quyết định

> Chép từ chương BA-06 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Giả định

- Khoảng 10 người dùng thật; hệ thống thiết kế cho 30 người cùng lúc.

- Kế toán trưởng có bảng cân đối số phát sinh từ MISA để làm số dư đầu kỳ.

- MISA nhập được Sổ Nhật ký chung từ tệp Excel theo mẫu nhập của MISA.

- Công ty tạo được ứng dụng trên Lark để Finny gửi tin.

- Hoàn Long và Mindra đều đạt tiêu chí doanh nghiệp siêu nhỏ, nên được cho kế toán trưởng giữ quỹ.

- Đội dev đủ người làm song song FIN-01 FIN_Quan tri va phan quyen, FIN-02 FIN_Danh muc ke toan, FIN-03 FIN_Danh ba doi tac từ 10/12.

### Ràng buộc

Những điều không đổi được, thiết kế phải theo.

- Release 0 xong trước 31/12/2026.

- MISA vẫn là sổ chính thức. Finny không thay MISA ở Release 0.

- Luật áp dụng ở BA-03.

- Chỉ có một kế toán. Không quy tắc nào được đòi hai kế toán.

- Thử nghiệm và dữ liệu mẫu chỉ dùng số CCCD, số tài khoản giả.

- Chạy trên trình duyệt máy tính; điện thoại mở được nhưng không tối ưu.

### Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
| --- | --- |
| Lịch không có ngày dự phòng | Trễ thì chủ sản phẩm chọn phần cắt sang Release 1, không dời ngày 31/12 |
| Chưa có số dư đầu kỳ thật để thử | Kế toán trưởng gửi bảng cân đối số phát sinh từ MISA trước 15/12 |
| Tệp xuất ra MISA không nhập được | Có mẫu nhập của MISA trước 15/12; xuất thử từ 23/12 |
| Chưa có quyền tạo ứng dụng Lark | Quản trị viên xin trước 22/12; chưa có thì tạm gửi email |

### Rủi ro chấp nhận

Đã biết, đã cân nhắc, quyết định không chặn thêm.

| Rủi ro | Vì sao chấp nhận | Bù bằng |
| --- | --- | --- |
| Release 0 không có xác thực hai lớp | Làm từ Release 1 | Hỏi lại mật khẩu trước việc nhạy cảm |
| Kế toán trưởng tự lập và tự ghi sổ bút toán | Chỉ có một kế toán | Nhật ký, thông báo kiểm soát, báo cáo ngoại lệ hằng tháng |
| Kế toán trưởng giữ quỹ tiền mặt | Luật cho doanh nghiệp siêu nhỏ | Tổng giám đốc xác nhận người giữ quỹ; có trong báo cáo hằng tháng |
| Người có quyền bấm "Hiện" xem số đã che không giới hạn số lần | Chặn số lần làm khó việc thật | Báo cáo hằng tháng đếm số lần bấm theo người |

### Sổ quyết định đã chốt

| Quyết định | Ghi ở |
| --- | --- |
| Chủ sản phẩm là Tổng giám đốc Hoàn Long và Giám đốc Mindra; một trong hai người duyệt là đủ | BA-04 |
| Xác thực hai lớp bắt buộc từ Release 1 cho quản trị viên, kế toán trưởng, Tổng giám đốc | FIN-01 FIN_Quan tri va phan quyen |
| Không đồng bộ người dùng, phòng ban từ Lark ở Release 0; quản trị viên khai báo tay | FIN-01, FIN-04 FIN_Ket noi he thong |
| Tài khoản không có ngày hết hạn; kiểm toán xong thì quản trị viên khóa tay | FIN-01 |
| Nhân viên không tự gửi đề nghị đổi tài khoản nhận lương; Nhân sự nhập theo giấy tờ ngân hàng, kế toán trưởng duyệt | FIN-01 |
| Hoàn Long và Mindra bật "Được kiêm nhiệm" | FIN-01, BA-03 |
| Phân quyền tự quyết theo thứ tự: luật trước, còn lại cho kiêm nhiệm kèm kiểm soát bù; không ai tự duyệt việc có lợi cho mình | BA-12 |
| Việc hiếm mà rủi ro cao làm ngoài phần mềm, theo văn bản Tổng giám đốc ký. Ví dụ: khôi phục quyền quản trị | BA-01 |
| Sửa tài liệu theo hướng rút gọn: cắt trước khi thêm, chặn cứng trước "cho làm rồi báo", không tăng số quy tắc | Quy trình kiểm tra tài liệu |
| Tổng giám đốc chưa xác nhận báo cáo ngoại lệ hằng tháng thì không báo cho Tổng giám đốc còn lại | FIN-21 FIN_Nhat ky va kiem toan |
| Tin Lark và email chỉ mang họ tên, việc vừa xảy ra, pháp nhân, thời điểm và đường dẫn; không gửi CCCD, mã số thuế, số tài khoản, số tiền. Thủ tục dữ liệu với Lark là việc chung của công ty, ngoài Finny | FIN-01, FIN-04 |
| Ứng lương, cả phiếu xin ứng và ghi sổ, làm cùng FIN-07 FIN_Luong Lương ở Release 3, không làm ở hệ thống phiếu Release 1 | BA-01, FIN-07 |
| Phiếu xin nghỉ, tăng ca, làm remote, sửa sai sót chấm công, đề xuất tuyển dụng để ngoài Finny, vẫn làm trên Lark; Finny chỉ nhận kết quả chấm công | BA-01, FIN-07 |
