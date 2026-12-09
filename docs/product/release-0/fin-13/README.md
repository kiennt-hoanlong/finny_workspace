# FIN-13 Bút toán và sổ cái (v1.9)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-13](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-697), màn hình lối vào [385:700](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-700)

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | bối cảnh, thuật ngữ, tác nhân, use case tổng quan |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-30 "`) |
| [system-jobs.md](system-jobs.md) | việc chạy theo lịch, dữ liệu nạp sẵn, quy tắc luôn đúng |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu), yêu cầu phi chức năng |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Xem danh sách và chi tiết bút toán](uc-4-01-xem-danh-sach-va-chi-tiet-but-toan.md) | [385:706](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-706) | QT-06, QT-07, QT-08, QT-23, QT-28, QT-29, QT-59, QT-62 |
| 4.2 | [Lập bút toán nháp](uc-4-02-lap-but-toan-nhap.md) | [385:860](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-860) | QT-01 đến QT-05, QT-09, QT-10, QT-12 đến QT-16, QT-20, QT-60, QT-66, QT-67 |
| 4.3 | [Dùng gợi ý định khoản](uc-4-03-dung-goi-y-dinh-khoan.md) | [385:876](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-876) | QT-41, QT-42, QT-43 |
| 4.4 | [Ghi sổ bút toán](uc-4-04-ghi-so-but-toan.md) | [385:892](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-892) | QT-01 đến QT-19, QT-31, QT-32, QT-33, QT-43, QT-60, QT-65, QT-66, QT-68 đến QT-71 |
| 4.5 | [Đảo và điều chỉnh bút toán đã ghi sổ](uc-4-05-dao-va-dieu-chinh-but-toan-da-ghi-so.md) | [385:908](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-908) | QT-02, QT-05, QT-10, QT-11, QT-19, QT-21 đến QT-26, QT-31, QT-32, QT-60 |
| 4.6 | [Bỏ ghi sổ để sửa hoặc hủy bút toán](uc-4-06-bo-ghi-so-de-sua-hoac-huy-but-toan.md) | [385:1143](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1143) | QT-08, QT-19, QT-25 đến QT-32, QT-60, QT-63, QT-64, QT-67, QT-69, QT-71 |
| 4.7 | [Xem Sổ Nhật ký chung và sổ cái](uc-4-07-xem-so-nhat-ky-chung-va-so-cai.md) | [385:1324](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1324) | QT-06, QT-16, QT-34, QT-37, QT-38, QT-39, QT-59 |
| 4.8 | [Xem bảng cân đối số phát sinh và số dư theo đối tượng](uc-4-08-xem-bang-can-doi-so-phat-sinh-va-so-du-theo-doi-tuong.md) | [385:1346](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1346) | QT-32 đến QT-37, QT-59, QT-73 |
| 4.9 | [Truy vết từ số dư tới bút toán và chứng từ](uc-4-09-truy-vet-tu-so-du-toi-but-toan-va-chung-tu.md) | [385:1362](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1362) | QT-39, QT-40, QT-59 |
| 4.10 | [Nhập số dư đầu kỳ bằng biểu mẫu](uc-4-10-nhap-so-du-dau-ky-bang-bieu-mau.md) | [385:1378](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1378) | QT-12, QT-13, QT-44, QT-45, QT-46, QT-47, QT-51, QT-52, QT-60, QT-74 |
| 4.11 | [Nhập số dư đầu kỳ từ Excel](uc-4-11-nhap-so-du-dau-ky-tu-excel.md) | [385:1394](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1394) | QT-46, QT-54, QT-60, QT-74 |
| 4.12 | [Xác nhận và mở lại số dư đầu kỳ](uc-4-12-xac-nhan-va-mo-lai-so-du-dau-ky.md) | [385:1410](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1410) | QT-02, QT-08, QT-10, QT-18, QT-26, QT-27, QT-32, QT-39, QT-44 đến QT-53, QT-60, QT-61, QT-62, QT-65, QT-67, QT-71, QT-72, QT-75 |
| 4.13 | [Đối soát số dư hằng đêm và xử lý chênh lệch](uc-4-13-doi-soat-so-du-hang-dem-va-xu-ly-chenh-lech.md) | [385:1426](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1426) | QT-06, QT-31, QT-36, QT-55 đến QT-58, QT-59, QT-60, QT-61, QT-67, QT-71, QT-76 |
