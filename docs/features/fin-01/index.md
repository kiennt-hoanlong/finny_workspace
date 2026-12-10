# FIN-01 — Quản trị hệ thống và phân quyền

Đặc tả nguồn: [docs/product/release-0/fin-01/](../../product/release-0/fin-01/README.md) (use case, quy tắc, [sơ đồ use case](../../product/release-0/fin-01/use-cases.md), [biểu đồ tuần tự](../../product/release-0/fin-01/sequences.md)).

Harness intake id: `5` (US-01), `6` (US-02), `7` (US-03), `8` (US-04), `9` (US-05), `10` (US-06), `11` (US-07), `12` (US-08); đều là spec_slice, lane high_risk. Quyết định: [DEC-002](../../decisions/DEC-002-audit-log-counter-row-and-pii-encryption.md).

## Stories

Mỗi story ứng với một task Tasky ở Sprint 20 (dự án FINY).

| Thứ tự | Story | Tasky | Phạm vi | Phụ thuộc | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [US-01-nhat-ky-truy-cap](US-01-nhat-ky-truy-cap/US-01-nhat-ky-truy-cap.md) · [TC](US-01-nhat-ky-truy-cap/TC-01-nhat-ky-truy-cap.md) (26 case, 26 PASS) · [plan](US-01-nhat-ky-truy-cap/plan.md) | TASK-1130, TASK-1143 | Bảng nhật ký và hàm ghi dùng chung (FIN-21 UC 4.1, FIN-01 QT-34) | — | DONE |
| 2 | [US-02-dang-nhap-va-dang-xuat](US-02-dang-nhap-va-dang-xuat/US-02-dang-nhap-va-dang-xuat.md) · [TC](US-02-dang-nhap-va-dang-xuat/TC-02-dang-nhap-va-dang-xuat.md) (56 case, 55 PASS, 1 BYPASS) · [plan](US-02-dang-nhap-va-dang-xuat/plan.md) | TASK-1131, TASK-1141 | Đăng nhập, đăng xuất, phiên, lượt đăng nhập, khóa tạm (UC 4.1) | US-01 | DONE |
| 3 | [US-03-kiem-quyen-va-chuyen-phap-nhan](US-03-kiem-quyen-va-chuyen-phap-nhan/US-03-kiem-quyen-va-chuyen-phap-nhan.md) · [TC](US-03-kiem-quyen-va-chuyen-phap-nhan/TC-03-kiem-quyen-va-chuyen-phap-nhan.md) (29 case, 29 PASS) · [plan](US-03-kiem-quyen-va-chuyen-phap-nhan/plan.md) | TASK-1132, TASK-1141 | Kiểm quyền theo pháp nhân, chuyển pháp nhân làm việc (UC 4.3, biểu đồ 2 và 4) | US-02 | DONE |
| 4 | [US-04-cai-dat-ban-dau-va-thong-bao](US-04-cai-dat-ban-dau-va-thong-bao/US-04-cai-dat-ban-dau-va-thong-bao.md) · [TC](US-04-cai-dat-ban-dau-va-thong-bao/TC-04-cai-dat-ban-dau-va-thong-bao.md) (35 case, 35 PASS) · [plan](US-04-cai-dat-ban-dau-va-thong-bao/plan.md) | TASK-1133, TASK-1143 | Cài đặt ban đầu, thông báo và email bảo mật (QT-46, QT-47, biểu đồ 20) | US-03 | DONE |
| 5 | [US-05-doi-mat-khau-va-ho-so-cua-toi](US-05-doi-mat-khau-va-ho-so-cua-toi/US-05-doi-mat-khau-va-ho-so-cua-toi.md) · [TC](US-05-doi-mat-khau-va-ho-so-cua-toi/TC-05-doi-mat-khau-va-ho-so-cua-toi.md) (28 case, 28 PASS) · [plan](US-05-doi-mat-khau-va-ho-so-cua-toi/plan.md) | TASK-1134, TASK-1144 | Đổi mật khẩu và Hồ sơ của tôi (UC 4.2, biểu đồ 3 và 11) | US-02 | DONE |
| 6 | [US-06-quan-ly-nguoi-dung](US-06-quan-ly-nguoi-dung/US-06-quan-ly-nguoi-dung.md) · [TC](US-06-quan-ly-nguoi-dung/TC-06-quan-ly-nguoi-dung.md) (52 case, 51 PASS, 1 BYPASS) · [plan](US-06-quan-ly-nguoi-dung/plan.md) | TASK-1135, TASK-1144 | Quản lý người dùng: thêm, sửa, khóa, mở khóa (UC 4.4, 4.5, biểu đồ 5, 6, 12) | US-03, US-04 | DONE |
| 7 | [US-07-phap-nhan-va-phong-ban](US-07-phap-nhan-va-phong-ban/US-07-phap-nhan-va-phong-ban.md) · [TC](US-07-phap-nhan-va-phong-ban/TC-07-phap-nhan-va-phong-ban.md) (95 case, 85 PASS, 10 BYPASS) · [plan](US-07-phap-nhan-va-phong-ban/plan.md) | TASK-1136 | Khai báo pháp nhân và phòng ban (UC 4.6, 4.7, biểu đồ 13 đến 15) | US-03, US-04, US-06 | DONE |
| 8 | [US-08-vai-tro-ma-tran-quyen-va-ra-soat](US-08-vai-tro-ma-tran-quyen-va-ra-soat/US-08-vai-tro-ma-tran-quyen-va-ra-soat.md) · [TC](US-08-vai-tro-ma-tran-quyen-va-ra-soat/TC-08-vai-tro-ma-tran-quyen-va-ra-soat.md) (78 case, 75 PASS, 3 FAIL) · [plan](US-08-vai-tro-ma-tran-quyen-va-ra-soat/plan.md) | TASK-1137 | Gán vai trò, ma trận quyền, rà soát quyền và phiên (UC 4.9 đến 4.12, biểu đồ 7, 8, 18, 19) | US-03, US-04, US-06, US-07 | DRAFT |
| 9 | US-09 (chưa viết) | TASK-1138 | Hồ sơ nhân viên, đổi tài khoản nhận lương, nghỉ việc và việc chạy theo giờ (UC 4.8, biểu đồ 9, 10, 16, 17, 21) | US-07 | — |
| 10 | [US-10-quy-uoc-danh-sach-va-bieu-mau](US-10-quy-uoc-danh-sach-va-bieu-mau/US-10-quy-uoc-danh-sach-va-bieu-mau.md) · [TC](US-10-quy-uoc-danh-sach-va-bieu-mau/TC-10-quy-uoc-danh-sach-va-bieu-mau.md) (9 case, 9 PASS) · [plan](US-10-quy-uoc-danh-sach-va-bieu-mau/plan.md) | TASK-1145 | Giới hạn độ dài ô NFR 8 cho màn hình FIN-01 đã có, trừ pháp nhân, phòng ban (NFR 19 a, QT-29 f chờ design) | US-05, US-06 | DONE |
