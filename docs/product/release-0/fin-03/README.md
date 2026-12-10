# FIN-03 Danh bạ đối tác (v1.5)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-03](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23689)

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | bối cảnh, thuật ngữ, tác nhân, use case tổng quan |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-30 "`) |
| [system-jobs.md](system-jobs.md) | việc chạy theo lịch, dữ liệu nạp sẵn, quy tắc luôn đúng |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu), yêu cầu phi chức năng |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Xem danh sách và tìm đối tác](uc-4-01-xem-danh-sach-va-tim-doi-tac.md) | [383:23692](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23692) | QT-14, QT-19, QT-25, QT-34, QT-35, QT-36 |
| 4.2 | [Thêm và sửa đối tác](uc-4-02-them-va-sua-doi-tac.md) | [383:23708](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23708) | QT-01 đến QT-06, QT-09, QT-17, QT-18, QT-21 đến QT-23, QT-26, QT-29, QT-32, QT-34, QT-35 |
| 4.3 | [Xem chi tiết đối tác](uc-4-03-xem-chi-tiet-doi-tac.md) | [383:23724](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23724) | QT-13.3, QT-14, QT-18, QT-19, QT-22, QT-24.1, QT-24.2, QT-34, QT-35 |
| 4.4 | [Tạo nhanh đối tác trên chứng từ](uc-4-04-tao-nhanh-doi-tac-tren-chung-tu.md) | [383:23740](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23740) | QT-01 đến QT-05, QT-17, QT-21 đến QT-23, QT-28, QT-29, QT-32, QT-33 |
| 4.5 | [Khai báo tài khoản ngân hàng](uc-4-05-khai-bao-tai-khoan-ngan-hang.md) | [383:23894](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23894) | QT-07, QT-08, QT-18, QT-19, QT-27, QT-31, QT-32, QT-34 |
| 4.6 | [Nhập danh bạ từ Excel](uc-4-06-nhap-danh-ba-tu-excel.md) | [383:23910](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23910) | QT-01 đến QT-06, QT-15, QT-16, QT-17, QT-20, QT-21, QT-22, QT-23, QT-28, QT-29, QT-32, QT-34, QT-35 |
| 4.7 | [Sửa thiết lập theo pháp nhân](uc-4-07-sua-thiet-lap-theo-phap-nhan.md) | [383:23932](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23932) | QT-09, QT-10, QT-18, QT-19 |
| 4.8 | [Ngừng dùng và xóa đối tác](uc-4-08-ngung-dung-va-xoa-doi-tac.md) | [383:23948](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23948) | QT-11, QT-11.1, QT-12, QT-18, QT-20, QT-22, QT-23 |
| 4.9 | [Gộp đối tác trùng](uc-4-09-gop-doi-tac-trung.md) | [383:23970](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23970) | QT-11.1, QT-13, QT-14, QT-18, QT-19, QT-20, QT-21, QT-23, QT-25, QT-32 |
| 4.10 | [Đổi mã đối tác](uc-4-10-doi-ma-doi-tac.md) | [383:23986](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23986) | QT-01, QT-02, QT-18, QT-19, QT-24, QT-25, QT-32 |
