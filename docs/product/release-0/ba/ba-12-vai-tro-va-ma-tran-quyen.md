# BA-12 Vai trò và ma trận quyền

> Chép từ chương BA-12 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

BA-04 nói ai duyệt dự án; BA-10 nói mỗi vai trò làm việc gì. Tài liệu này nói hệ thống cài quyền thế nào: ai giữ vai trò nào, vai trò có ô quyền nào, và điều gì hệ thống luôn chặn. Nguồn: FIN-01 QT-24 đến QT-45, Bảng 3.1a, Bảng 4.11c.

### Ai giữ vai trò nào

Finny có đúng 9 vai trò cố định, không thêm, không xóa. Vai trò gán riêng cho từng công ty. Dữ liệu cài sẵn khi đưa vào dùng:

| Chức vụ | Hoàn Long | Mindra |
| --- | --- | --- |
| Tổng giám đốc Hoàn Long | Tổng giám đốc | Không giữ |
| Giám đốc Mindra | Không giữ | Tổng giám đốc |
| Kế toán trưởng | Kế toán, Kế toán trưởng | Kế toán, Kế toán trưởng |
| Trưởng bộ phận nhân sự | Nhân sự, Quản lý, Người lập phiếu | Nhân sự |
| Trưởng bộ phận kinh doanh | Quản lý, Người lập phiếu | Người lập phiếu |
| Quản trị viên | Quản trị | Quản trị, Quản lý, Người lập phiếu |
| Trưởng bộ phận chiến lược, trưởng bộ phận QC | Không giữ | Quản lý, Người lập phiếu |

Chưa ai giữ Thủ quỹ và Xem báo cáo. Nhân viên khác chưa cần vai trò ở Release 0. Cả hai công ty bật "Được kiêm nhiệm" (mục 4).

### Ma trận quyền cài sẵn

Ma trận quyền là bảng đánh dấu: vai trò nào được làm hành động nào ở phân hệ nào, giống MISA. Quản trị viên bật, tắt được từng ô, trừ các ô khóa cứng ở mục 3. Ô ghi Không có là vai trò không có quyền nào trên phân hệ đó.

| Vai trò | FIN-01 FIN_Quan tri va phan quyen | FIN-01 nhân sự | FIN-02 FIN_Danh muc ke toan | FIN-03 FIN_Danh ba doi tac | FIN-04 FIN_Ket noi he thong | FIN-13 FIN_But toan va so cai | FIN-21 FIN_Nhat ky va kiem toan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kế toán | Không có | Xem | Xem, Tạo, Sửa, Xóa, Khóa kỳ, Xuất dữ liệu | Xem, Tạo, Sửa, Xóa | Xem | Xem, Tạo, Sửa, Xóa, Ghi sổ, Bỏ ghi sổ | Xem |
| Kế toán trưởng | Không có | Xem | Như Kế toán, thêm Mở lại, Đổi chính sách | Như Kế toán | Xem | Như Kế toán, thêm Mở lại, Xác nhận chênh lệch | Xem, Sửa, Xóa, Xuất dữ liệu |
| Tổng giám đốc | Xem | Xem | Xem, Mở lại | Xem | Xem | Xem | Xem |
| Quản trị | Xem, Tạo, Sửa, Xóa | Xem | Không có | Không có | Xem, Tạo, Sửa, Xóa | Không có | Không có |
| Nhân sự | Không có | Xem, Tạo, Sửa, Xóa | Không có | Không có | Không có | Không có | Không có |
| Quản lý | Không có | Không có | Xem | Xem | Không có | Không có | Không có |
| Người lập phiếu | Không có | Không có | Xem | Xem, Tạo | Không có | Không có | Không có |
| Xem báo cáo | Không có | Không có | Xem | Không có | Không có | Xem cả công ty | Không có |
| Thủ quỹ | Không có | Không có | Không có | Không có | Không có | Không có | Không có |

- Một người giữ nhiều vai trò thì có tổng các ô của mọi vai trò đó, tính riêng ở từng công ty.

- Release 0 không có ô Duyệt. Việc Tổng giám đốc xác nhận kiểm theo vai trò, không theo ô.

- Ô Xuất dữ liệu ở FIN-02 chỉ dùng để xuất Sổ Nhật ký chung sang MISA. Ô Sửa, Xóa ở FIN-21 dùng để lưu trữ và hủy tệp hết hạn, không sửa được nhật ký.

### Khóa cứng

Khóa cứng là việc hệ thống luôn chặn, kể cả quản trị viên cũng không mở được. Đây là danh sách đầy đủ; tài liệu khác chỉ dẫn "Bảng khóa cứng FIN-01", không đếm lại.

| # | Hệ thống luôn chặn | Quy tắc |
| --- | --- | --- |
| 1 | Vai trò Quản trị có ô ở phân hệ khác FIN-01 FIN_Quan tri va phan quyen, FIN-01 nhân sự, FIN-04 FIN_Ket noi he thong | QT-31.1 |
| 2 | Vai trò khác Kế toán, Kế toán trưởng có ô Ghi sổ, Bỏ ghi sổ, Khóa kỳ | QT-31.2 |
| 3 | Tổng giám đốc ghi sổ, bỏ ghi sổ ở công ty mình | QT-31.2 |
| 4 | Vai trò khác Quản trị có ô Tạo, Sửa, Xóa ở FIN-01 | QT-31.3 |
| 5 | Tắt ô Xem, Sửa FIN-01 của Quản trị; tắt ô Xem FIN-01, FIN-13 FIN_But toan va so cai, FIN-21 FIN_Nhat ky va kiem toan của Tổng giám đốc | QT-31.4 |
| 6 | Người giữ Quản trị dùng ô ở phân hệ có số liệu kế toán, hoặc Tạo, Sửa, Xóa đối tác | QT-31.5 |
| 7 | Người giữ Quản trị thêm, sửa, xóa phòng ban, hồ sơ nhân viên | QT-31.6 |
| 8 | Quản trị viên giữ thêm vai trò khác ngoài Quản lý, Người lập phiếu | QT-45.1 |
| 9 | Tự gán, tự gỡ vai trò của chính mình; quản trị viên gán vai trò Tổng giám đốc | QT-45.3 |
| 10 | Kế toán hoặc Kế toán trưởng cùng giữ Tổng giám đốc ở một công ty | QT-27 |
| 11 | Tự duyệt đề nghị đổi tài khoản nhận lương do mình gửi hoặc của chính mình | QT-44.5 |
| 12 | Quản trị viên đổi email của tài khoản giữ Tổng giám đốc, Kế toán trưởng, Kế toán | QT-04 |
| 13 | Bỏ nối hồ sơ nhân viên khỏi tài khoản đang giữ Kế toán trưởng | QT-43.7 |

### Kiêm nhiệm

Kiêm nhiệm là một người giữ hai vai trò ở cùng một công ty. Ở hai công ty khác nhau thì không bị chặn.

| Cặp vai trò | Được không | Vì sao |
| --- | --- | --- |
| Kế toán hoặc Kế toán trưởng với Thủ quỹ | Chặn, trừ khi công ty bật "Được kiêm nhiệm" | Luật Kế toán: thủ quỹ không làm kế toán; luật cho doanh nghiệp siêu nhỏ kiêm |
| Kế toán hoặc Kế toán trưởng với Tổng giám đốc | Luôn chặn | Kiểm soát nội bộ: người ghi sổ không tự xác nhận số của mình |
| Quản trị với Quản lý, Người lập phiếu | Được, nếu công ty bật "Được kiêm nhiệm" | Công ty nhỏ, quản trị viên còn là trưởng bộ phận |
| Quản trị với vai trò khác | Luôn chặn | Quản trị viên không chạm số liệu kế toán và hồ sơ nhân viên |
| Kế toán với Kế toán trưởng; Quản lý, Nhân sự với vai trò khác | Được | Không có xung đột |

Hoàn Long và Mindra đều bật "Được kiêm nhiệm". Vì vậy Kế toán trưởng làm luôn người giữ quỹ tiền mặt, và quản trị viên giữ thêm Quản lý, Người lập phiếu ở Mindra. Mỗi trường hợp kiêm nhiệm hiện ở màn hình rà soát quyền và trong báo cáo cuối tháng gửi Tổng giám đốc (QT-36b).
