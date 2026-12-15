# FIN-13 Bút toán và sổ cái (v1.39)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-13](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-697), màn hình lối vào [385:700](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-700)
- Bản chép: đặc tả v1.39 ngày 11/12/2026, lấy ngày 2026-12-15. Thay bản v1.9. Bản trước ở đây có `system-jobs.md` (tóm tắt việc hệ thống tự chạy và quy tắc luôn đúng); phần đó nằm ở trang khác của artifact, chưa chép lại cho bản này nên đã bỏ khỏi thư mục. Việc chạy mỗi đêm tra ở QT-31 f, QT-55 đến QT-58 và UC 4.13.

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | phiên bản, phạm vi, bối cảnh, thuật ngữ, tác nhân, use case tổng quan |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-31 "`), Bảng 3.1 các tin gửi đi |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu), yêu cầu phi chức năng |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Xem danh sách và chi tiết bút toán (đã bỏ theo quyết định họp 10/12/2026)](uc-4-01-xem-danh-sach-va-chi-tiet-but-toan.md) | [385:706](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-706) | QT-38 |
| 4.2 | [Lập bút toán nháp](uc-4-02-lap-but-toan-nhap.md) | [385:860](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-860) | QT-01 đến QT-05, QT-09, QT-10, QT-12 đến QT-16, QT-20, QT-60, QT-66, QT-67, QT-78 |
| 4.3 | [Dùng gợi ý định khoản](uc-4-03-dung-goi-y-dinh-khoan.md) | [385:876](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-876) | QT-41, QT-42, QT-43 |
| 4.4 | [Ghi sổ bút toán](uc-4-04-ghi-so-but-toan.md) | [385:892](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-892) | QT-01 đến QT-19, QT-31, QT-32, QT-33, QT-43, QT-60, QT-65, QT-66, QT-68, QT-70, QT-71, QT-78 |
| 4.5 | [Sửa bút toán đã ghi sổ thẳng trên phiếu gốc, hủy và ghi đảo khi quy định bắt buộc](uc-4-05-sua-but-toan-da-ghi-so-thang-tren-phieu-goc-huy-va-ghi-dao.md) | [385:908](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-908) | QT-02, QT-19, QT-21, QT-23, QT-24, QT-25, QT-26, QT-27, QT-28, QT-29, QT-31, QT-32, QT-33, QT-43, QT-60, QT-63, QT-64, QT-71, QT-77, QT-78 |
| 4.6 | [Đã bỏ: đưa bút toán về Nháp để sửa hoặc hủy (theo quyết định họp 10/12/2026)](uc-4-06-dua-but-toan-ve-nhap-de-sua-hoac-huy.md) | [385:1143](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1143) | QT-19, QT-25 |
| 4.7 | [Xem Sổ Nhật ký chung và sổ cái](uc-4-07-xem-so-nhat-ky-chung-va-so-cai.md) | [385:1324](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1324) | QT-06, QT-07, QT-08, QT-16, QT-23, QT-26, QT-28, QT-29, QT-34, QT-37, QT-38, QT-59, QT-62, QT-78 |
| 4.8 | [Xem bảng cân đối số phát sinh và số dư theo đối tượng](uc-4-08-xem-bang-can-doi-so-phat-sinh-va-so-du-theo-doi-tuong.md) | [385:1346](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1346) | QT-32 đến QT-37, QT-38, QT-59, QT-73 |
| 4.9 | [Truy vết từ số dư tới bút toán và chứng từ](uc-4-09-truy-vet-tu-so-du-toi-but-toan-va-chung-tu.md) | [385:1362](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1362) | QT-39, QT-40, QT-59 |
| 4.10 | [Số dư đầu kỳ bằng biểu mẫu (đã bỏ theo quyết định họp 10/12/2026)](uc-4-10-so-du-dau-ky-bang-bieu-mau.md) | [385:1378](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1378) | QT-33, QT-44 |
| 4.11 | [Số dư đầu kỳ từ Excel (đã bỏ theo quyết định họp 10/12/2026)](uc-4-11-so-du-dau-ky-tu-excel.md) | [385:1394](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1394) | QT-33, QT-54 |
| 4.12 | [Xác nhận và mở lại số dư đầu kỳ (đã bỏ theo quyết định họp 10/12/2026)](uc-4-12-xac-nhan-va-mo-lai-so-du-dau-ky.md) | [385:1410](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1410) | QT-33 |
| 4.13 | [Đối soát số dư hằng đêm và xử lý chênh lệch](uc-4-13-doi-soat-so-du-hang-dem-va-xu-ly-chenh-lech.md) | [385:1426](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-1426) | QT-06, QT-31, QT-36, QT-55 đến QT-58, QT-59, QT-60, QT-61, QT-67, QT-71, QT-76 |
| 4.14 | [Xem và sửa chỉ tiêu lưu chuyển tiền](uc-4-14-xem-va-sua-chi-tieu-luu-chuyen-tien.md) | — | QT-02, QT-16, QT-19, QT-31, QT-59, QT-60, QT-61, QT-78, QT-79 |
| 4.15 | [Xem trang Nạp số liệu ban đầu (đã bỏ theo quyết định họp 10/12/2026)](uc-4-15-xem-trang-nap-so-lieu-ban-dau.md) | — | QT-33 |
| 4.16 | [Nhập bảng lương nhập bù từ Excel](uc-4-16-nhap-bang-luong-nhap-bu-tu-excel.md) | — | QT-02, QT-04, QT-09, QT-10, QT-12, QT-14a, QT-19, QT-28, QT-32, QT-33, QT-59, QT-60, QT-65, QT-71, QT-82 |
