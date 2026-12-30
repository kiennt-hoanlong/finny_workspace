# FIN-03 — Danh bạ đối tác

Đặc tả nguồn: [docs/product/release-0/fin-03/](../../product/release-0/fin-03/README.md) (use case, [quy tắc](../../product/release-0/fin-03/rules.md), [việc chạy theo lịch](../../product/release-0/fin-03/system-jobs.md), [ví dụ và yêu cầu phi chức năng](../../product/release-0/fin-03/examples-and-nfr.md)). Figma: page FIN-03 của file `7PUbmoUj7hNky7AcbRKt8d`, node `383:23689`.

Giai đoạn 0 gồm UC 4.1 đến 4.10. Công nợ theo từng đối tác (giai đoạn 2) đọc số từ FIN-08 và FIN-09, chờ đặc tả ngày 19/01/2027 nên chưa có story.

## Stories

Mỗi story gom các task Tasky ở Sprint 20 (dự án FINY) của cùng một nhóm use case. Task nghiệm thu cả phân hệ là TASK-1129: chạy lại mọi test, chạy tay các case CHƯA CHẠY trên môi trường dev, chụp ảnh vào `artifacts/` của từng story.

| Thứ tự | Story | Tasky | Phạm vi | Phụ thuộc | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [US-01-danh-ba-doi-tac](US-01-danh-ba-doi-tac/US-01-danh-ba-doi-tac.md) · [TC](US-01-danh-ba-doi-tac/TC-01-danh-ba-doi-tac.md) (91 case, 75 PASS, 16 CHƯA CHẠY) · [plan](US-01-danh-ba-doi-tac/plan.md) | TASK-1111 đến TASK-1118, TASK-1296 đến TASK-1299, TASK-1397 | Xem, tìm, thêm, sửa, xem chi tiết đối tác; tệp đính kèm; nhóm đối tác; đối tác nội bộ (UC 4.1, 4.2, 4.3) | FIN-01 US-03 | IN_PROGRESS |
| 2 | [US-02-tai-khoan-ngan-hang](US-02-tai-khoan-ngan-hang/US-02-tai-khoan-ngan-hang.md) · [TC](US-02-tai-khoan-ngan-hang/TC-02-tai-khoan-ngan-hang.md) (64 case, 41 PASS, 23 CHƯA CHẠY) · [plan](US-02-tai-khoan-ngan-hang/plan.md) | TASK-1126, TASK-1127, TASK-1296, TASK-1297, TASK-1299, TASK-1397 | Tài khoản ngân hàng của đối tác, danh mục ngân hàng (UC 4.5) | US-01 | IN_PROGRESS |
| 3 | [US-03-nhap-tu-excel](US-03-nhap-tu-excel/US-03-nhap-tu-excel.md) · [TC](US-03-nhap-tu-excel/TC-03-nhap-tu-excel.md) (60 case, 39 PASS, 21 CHƯA CHẠY) · [plan](US-03-nhap-tu-excel/plan.md) | TASK-1121 đến TASK-1123, TASK-1296, TASK-1297, TASK-1299, TASK-1351 | Nhập danh bạ từ Excel từng dòng, file mẫu (UC 4.6) | US-01, US-02 | IMPLEMENTED |
| 4 | [US-04-gop-doi-tac-trung](US-04-gop-doi-tac-trung/US-04-gop-doi-tac-trung.md) · [TC](US-04-gop-doi-tac-trung/TC-04-gop-doi-tac-trung.md) (62 case, 44 PASS, 18 CHƯA CHẠY) · [plan](US-04-gop-doi-tac-trung/plan.md) | TASK-1119, TASK-1120, TASK-1298, TASK-1300 | Đề xuất gộp từng cặp, so sánh, xác nhận hoặc từ chối gộp (UC 4.9) | US-01 | IMPLEMENTED |
| 5 | [US-05-doi-ma-doi-tac](US-05-doi-ma-doi-tac/US-05-doi-ma-doi-tac.md) · [TC](US-05-doi-ma-doi-tac/TC-05-doi-ma-doi-tac.md) (65 case, 64 PASS, 1 CHƯA CHẠY; H08 và R14 sửa theo TASK-1334, issue #119) · [plan](US-05-doi-ma-doi-tac/plan.md) | TASK-1124, TASK-1125, TASK-1380, TASK-1298 | Đổi mã đối tác qua kế toán trưởng rồi Tổng giám đốc, nhắc duyệt (UC 4.10) | US-01, US-04 | IMPLEMENTED |
| 6 | [US-06-tao-nhanh-thiet-lap-va-xoa](US-06-tao-nhanh-thiet-lap-va-xoa/US-06-tao-nhanh-thiet-lap-va-xoa.md) · [TC](US-06-tao-nhanh-thiet-lap-va-xoa/TC-06-tao-nhanh-thiet-lap-va-xoa.md) (54 case, 48 PASS, 6 CHƯA CHẠY) · [plan](US-06-tao-nhanh-thiet-lap-va-xoa/plan.md) | TASK-1296, TASK-1397, TASK-1297, TASK-1300 | Tạo nhanh trên chứng từ, thiết lập theo pháp nhân, ngừng dùng và xoá đối tác (UC 4.4, 4.7, 4.8) | US-01, US-04 | IN_PROGRESS |
| 7 | [US-07-phan-quyen-nhat-ky-va-che-so](US-07-phan-quyen-nhat-ky-va-che-so/US-07-phan-quyen-nhat-ky-va-che-so.md) · [TC](US-07-phan-quyen-nhat-ky-va-che-so/TC-07-phan-quyen-nhat-ky-va-che-so.md) (41 case, 38 PASS, 3 CHƯA CHẠY) · [plan](US-07-phan-quyen-nhat-ky-va-che-so/plan.md) | TASK-1128, TASK-1296, TASK-1297, TASK-1299, TASK-1397 | Ô quyền FIN-03 trên mọi việc, mở trang không có quyền thì ghi một dòng Bị từ chối, nhật ký thao tác, báo CEO, che số giấy tờ cá nhân, xuất Excel | FIN-01 US-01, FIN-01 US-03, US-01 | IN_PROGRESS |

Status: `IMPLEMENTED` là code đã vào `develop`, chờ tester nghiệm thu; `IN_PROGRESS` là còn màn hình đang làm.
