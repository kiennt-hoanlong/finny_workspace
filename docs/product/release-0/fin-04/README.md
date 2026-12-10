# FIN-04 Kết nối hệ thống (v1.15)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-04](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-697)

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | bối cảnh, thuật ngữ, tác nhân, use case tổng quan |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-30 "`) |
| [system-jobs.md](system-jobs.md) | việc chạy theo lịch, dữ liệu nạp sẵn, quy tắc luôn đúng |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu), yêu cầu phi chức năng |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Xem danh sách kết nối và trạng thái](uc-4-01-xem-danh-sach-ket-noi-va-trang-thai.md) | [384:700](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-700) | QT-03, QT-05, QT-06, QT-31, QT-42 |
| 4.2 | [Thêm và cấu hình kết nối](uc-4-02-them-va-cau-hinh-ket-noi.md) | [384:863](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-863) | QT-01 đến QT-06, QT-08, QT-09, QT-30, QT-34, QT-35, QT-36, QT-38, QT-39, QT-40, QT-42 |
| 4.3 | [Ngừng dùng và xóa kết nối](uc-4-03-ngung-dung-va-xoa-ket-noi.md) | [384:879](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-879) | QT-06, QT-07, QT-08, QT-30, QT-31, QT-34, QT-35, QT-36, QT-39, QT-42 |
| 4.4 | [Chạy đồng bộ](uc-4-04-chay-dong-bo.md) | [384:895](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-895) | QT-06, QT-09 đến QT-15, QT-18, QT-33a đến QT-33g, QT-34, QT-36, QT-38, QT-42 |
| 4.5 | [Xem lịch sử đồng bộ và chạy lại lượt có lỗi](uc-4-05-xem-lich-su-dong-bo-va-chay-lai-luot-co-loi.md) | [384:917](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-917) | QT-10 đến QT-14, QT-31, QT-33e, QT-33g, QT-42 |
| 4.6 | [Tra cứu và sửa liên kết mã](uc-4-06-tra-cuu-va-sua-lien-ket-ma.md) | [384:933](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-933) | QT-16, QT-17, QT-18, QT-26, QT-30, QT-32, QT-33f, QT-35, QT-37, QT-42 |
| 4.7 | [Gửi thông báo qua Lark và email](uc-4-07-gui-thong-bao-qua-lark-va-email.md) | [384:949](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-949) | QT-08, QT-20 đến QT-28, QT-35, QT-39, QT-41, QT-42, QT-43, QT-44 |
| 4.8 | [Xem thông báo đã gửi và gửi lại thông báo lỗi](uc-4-08-xem-thong-bao-da-gui-va-gui-lai-thong-bao-loi.md) | [384:957](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-957) | QT-20, QT-21, QT-24, QT-28, QT-29, QT-31, QT-35, QT-41 |
| 4.9 | [Tự liên kết tài khoản Lark](uc-4-09-tu-lien-ket-tai-khoan-lark.md) | [384:973](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-973) | QT-16, QT-26, QT-30, QT-32, QT-35, QT-37 |
