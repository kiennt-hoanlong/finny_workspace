# FIN-01 Quản trị hệ thống và phân quyền (v2.5, cập nhật một phần lên v2.39)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

Ngày 2026-12-10 đã cập nhật lên v2.39: use case 4.1 đến 4.5; trong `rules.md` các dòng QT-06, QT-08, QT-26.1c, QT-29, QT-46.7, QT-47.2 và dòng Bảng 3.3a về Tổng giám đốc; NFR 8 và 19 trong `examples-and-nfr.md`. Phần còn lại vẫn theo bản cũ (khoảng v2.22).

Ngày 2026-12-25 (TASK-1359) đã cập nhật riêng các đoạn về hồ sơ người đã nghỉ trước khi dùng Finny (QT-43.8) theo `finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 5f69317: `rules.md` (QT-43.8, QT-21 ý b, Bảng 3.3b, 3.6, 3.8), `uc-4-08-quan-ly-ho-so-nhan-vien.md`, `sequences.md` (biểu đồ 16), `use-cases.md` (nhóm C), `system-jobs.md` (việc 00:00, 02:00).

Ngày 2026-12-25 (TASK-1353) đã chép lại từ bản BA trong repo `finny-tai-lieu-ba` (`docs/r0-fin-01.md` @5f69317) các đoạn về đề nghị đổi tài khoản nhận lương và dấu "Là Bộ phận Nhân sự": xem dòng "Cập nhật 2026-12-25" ở đầu `rules.md`, `overview.md`, `examples-and-nfr.md`, `uc-4-02`, `uc-4-07`, `uc-4-08`; `sequences.md` (biểu đồ 9, 11, 15, 16) và `use-cases.md` đã soát lại theo đó. Từ ngày này bản gốc để đối chiếu là repo BA, không còn là artifact.

Ngày 2026-12-25 (TASK-1360, TASK-1364) cập nhật riêng phần mở khóa tài khoản bị khóa khẩn và lệnh quản trị dựng sẵn theo `docs/r0-fin-01.md` của repo `finny-tai-lieu-ba` (commit `5f69317`): trong `rules.md` là QT-10a e, QT-48, QT-48a, QT-48b, Bảng 3.4, dòng "Lệnh quản trị dựng sẵn" của Bảng 3.3a và Bảng 3.6, ô Mở khóa của tài khoản Đã khóa ở Bảng 3.7 (từng mục đã đồng bộ và chưa đồng bộ ghi ở đầu file đó); trong UC 4.5 là bước 3 của luồng khóa khẩn, ngoại lệ M1b và dòng 5 của bảng kiểm thêm; biểu đồ 6 và khối lệnh quản trị của biểu đồ 20 (`sequences.md`); mục lệnh khôi phục của `system-jobs.md`. Các khác biệt khác so với bản BA đó chưa đồng bộ.

Ngày 2026-12-25 (TASK-1358) đã chép từ repo `finny-tai-lieu-ba`, `docs/r0-fin-01.md` bản `5f69317`, riêng phần Lịch sử thay đổi của người dùng, của vai trò và luồng sửa tên, mô tả vai trò: use case 4.5 bước 7; use case 4.11 bước 7, luồng sửa vai trò, ngoại lệ S1a, S1b, Z1a, Bảng 4.11e; trong `rules.md` ý e của QT-34 và dòng "Lịch sử thay đổi" của Bảng 3.8; biểu đồ 22, 23 trong `sequences.md`. Phần xem lịch sử còn theo FIN-21 UC-03 (`docs/r0-fin-21/03-lich-su-thay-doi.md`, cùng bản), chưa có bản chép ở đây.

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-01](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-697), màn hình lối vào [382:700](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-700)

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | bối cảnh, thuật ngữ, tác nhân, use case tổng quan |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-30 "`) |
| [system-jobs.md](system-jobs.md) | việc chạy theo lịch, dữ liệu nạp sẵn, quy tắc luôn đúng |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu), yêu cầu phi chức năng |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Đăng nhập và đăng xuất](uc-4-01-dang-nhap-va-dang-xuat.md) | [382:706](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-706) | QT-01, QT-03 đến QT-08, QT-10, QT-43.4, QT-48 |
| 4.2 | [Đổi mật khẩu và xem hồ sơ của mình](uc-4-02-doi-mat-khau-va-xem-ho-so-cua-minh.md) | [382:732](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-732) | QT-03, QT-03b, QT-04, QT-05, QT-07, QT-08, QT-21, QT-21a, QT-33, QT-44.1, QT-44.2, QT-44.5, QT-44.6, QT-44.8, QT-46. |
| 4.3 | [Chuyển pháp nhân làm việc](uc-4-03-chuyen-phap-nhan-lam-viec.md) | [382:906](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-906) | QT-08, QT-16, QT-26 |
| 4.4 | [Thêm và sửa người dùng](uc-4-04-them-va-sua-nguoi-dung.md) | [382:920](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-920) | QT-01 đến QT-05, QT-03b, QT-07, QT-19, QT-32, QT-33, QT-34, QT-46. |
| 4.5 | [Khóa và mở khóa người dùng](uc-4-05-khoa-va-mo-khoa-nguoi-dung.md) | [382:1101](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1101) | QT-02, QT-03b, QT-04, QT-05, QT-07, QT-09, QT-10, QT-10a, QT-11, QT-23.4, QT-33, QT-34, QT-43, QT-46, QT-48. |
| 4.6 | [Khai báo pháp nhân](uc-4-06-khai-bao-phap-nhan.md) | [382:1129](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1129) | QT-11 đến QT-16, QT-16.3, QT-32, QT-33, QT-34, QT-36, QT-36c, QT-37, QT-38, QT-45, QT-46, QT-48. |
| 4.7 | [Khai báo phòng ban](uc-4-07-khai-bao-phong-ban.md) | [382:1145](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1145) | QT-17, QT-20, QT-26, QT-31.6, QT-32, QT-33, QT-34, QT-46. |
| 4.8 | [Quản lý hồ sơ nhân viên](uc-4-08-quan-ly-ho-so-nhan-vien.md) | [382:1161](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1161) | QT-03b, QT-10, QT-11, QT-19, QT-21, QT-21a, QT-21b, QT-21c, QT-22, QT-23, QT-23.1a, QT-31.6, QT-32, QT-33, QT-34, QT-43, QT-43.6, QT-43.7, QT-43.8, QT-44, QT-46. |
| 4.9 | [Gán vai trò theo pháp nhân](uc-4-09-gan-vai-tro-theo-phap-nhan.md) | [382:1183](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1183) | QT-03b, QT-07, QT-11, QT-16, QT-25, QT-26, QT-27, QT-32, QT-33, QT-34, QT-36, QT-37, QT-38, QT-43.7, QT-45, QT-46. |
| 4.10 | [Vai trò Xem báo cáo xem cả pháp nhân](uc-4-10-vai-tro-xem-bao-cao-xem-ca-phap-nhan.md) | [382:1199](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1199) | QT-26, QT-34 |
| 4.11 | [Cấu hình vai trò và ma trận quyền](uc-4-11-cau-hinh-vai-tro-va-ma-tran-quyen.md) | [382:1215](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1215) | QT-03b, QT-24, QT-26, QT-29 đến QT-34, QT-31.6, QT-39, QT-40, QT-41, QT-46. |
| 4.12 | [Rà soát quyền và phiên đăng nhập](uc-4-12-ra-soat-quyen-va-phien-dang-nhap.md) | [382:1231](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-1231) | QT-02, QT-06, QT-07, QT-10, QT-27, QT-29, QT-33, QT-34, QT-36, QT-36c, QT-43, QT-45.1, QT-46, QT-49. |
