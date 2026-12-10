# FIN-21 Nhật ký và kiểm toán: hệ thống tự làm

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Hệ thống tự làm

Những việc không ai bấm, hệ thống tự chạy theo lịch, giờ Việt Nam. Lịch nào bị lỡ (máy chủ tắt, lỗi) thì chạy bù ngay khi hệ thống chạy lại: kiểm tra khóa chống sửa nhật ký, email mã kiểm tra cuối ngày, lập báo cáo ngoại lệ, nhắc lại, xóa theo hạn lưu.

##### Mỗi đêm: kiểm tra khóa chống sửa nhật ký

Mỗi dòng nhật ký mang một "dấu vân tay" (mã kiểm tra) tính từ chính nó nối với dấu vân tay của dòng liền trước. Ai sửa hay xóa một dòng ngoài Finny thì mọi dòng sau đều lệch, nên kiểm lại cả chuỗi là bắt được.

- Tính lại cả chuỗi từ dòng còn lại đầu tiên sau lần xóa theo hạn gần nhất. Thấy lệch hoặc số thứ tự bị đứt thì gửi thông báo kiểm soát cho Tổng giám đốc, nêu số thứ tự dòng đầu tiên bị lệch, và mở sự cố sửa dữ liệu. Xem use case 4.1 (luồng hằng đêm) và 4.11. QT-33 QT-33.1

- Sau khi khôi phục từ bản sao lưu, các dòng ghi sau bản sao lưu bị mất nên chuỗi có chỗ đứt. Dòng nhật ký Khôi phục sao lưu đánh dấu điểm nối: chuỗi được kiểm từ dòng đó như chuỗi mới, không mở sự cố cho chỗ đứt này. Khoảng thời gian bị mất được ghi vào báo cáo ngoại lệ tháng của mọi công ty. QT-33.2

##### Mỗi ngày: email mã kiểm tra và xóa dòng hết hạn

- Email mã kiểm tra dòng cuối ngày cho Tổng giám đốc của từng công ty, loại thông báo audit_hash. Email nằm ngoài database nên dùng để đối chiếu nếu cả database bị sửa. Xem use case 4.1. QT-33

- Xóa dòng nhật ký đã hết thời hạn lưu theo FIN-01 QT-49, ghi một dòng Xóa theo hạn lưu. Đây là cách duy nhất một dòng nhật ký mất đi. QT-43 QT-06

##### Ngày đầu mỗi tháng: báo cáo ngoại lệ

- Lập báo cáo tháng vừa hết cho từng công ty, gửi thông báo kiểm soát cho Tổng giám đốc. Chưa xác nhận đã xem thì mỗi tuần nhắc lại một lần. Xem use case 4.10. QT-39.1 QT-39.5 QT-39.8

##### Theo "Số ngày nhắc lại": nhắc yêu cầu chờ xác nhận

- Yêu cầu còn Chờ xác nhận quá Số ngày nhắc lại (nạp sẵn 5 ngày) thì nhắc người quyết định, rồi cứ chừng ấy ngày nhắc một lần. Ví dụ tạo ngày 05/01/2027 thì nhắc ngày 10/01, 15/01, 20/01/2027. Yêu cầu đã rút thì thôi nhắc. Xem use case 4.9. QT-38.2 QT-37.6

### Luôn đúng ở mọi use case

- Nhật ký chỉ ghi thêm. Không ai sửa hay xóa được dòng nhật ký, kể cả quản trị viên, Kế toán trưởng, Tổng giám đốc. Màn hình không có nút sửa, xóa. QT-06

- Không ghi được nhật ký thì không làm. Thay đổi dữ liệu và dòng nhật ký lưu cùng một lần; một trong hai hỏng thì cả hai không lưu. QT-03

- Không bao giờ ghi mật khẩu, mã phiên đăng nhập hay thông tin xác thực của kết nối vào giá trị trước, giá trị sau. QT-34

- Dữ liệu cá nhân luôn che trong nhật ký và tệp xuất: CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương chỉ hiện 4 số cuối, không có nút "Hiện". QT-11

- Tệp không bao giờ bị ghi đè. Mã kiểm tra tệp, chỗ lưu, dung lượng cố định từ lúc tải lên. Muốn thay tệp thì tải tệp mới và gắn thêm, tệp cũ vẫn giữ. QT-14

- Dữ liệu nạp sẵn khi cài đặt không cần Tổng giám đốc xác nhận. QT-38.3
