# FIN-21 Nhật ký và kiểm toán (v1.16)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-21](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-697)

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | bối cảnh, thuật ngữ, tác nhân, use case tổng quan |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-30 "`) |
| [system-jobs.md](system-jobs.md) | việc chạy theo lịch, dữ liệu nạp sẵn, quy tắc luôn đúng |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu), yêu cầu phi chức năng |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Ghi nhật ký truy cập tự động](uc-4-01-ghi-nhat-ky-truy-cap-tu-dong.md) | [386:700](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-700) | QT-01 đến QT-09, QT-32 đến QT-35, QT-37.3, QT-41, QT-43 |
| 4.2 | [Tra cứu nhật ký truy cập](uc-4-02-tra-cuu-nhat-ky-truy-cap.md) | [386:863](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-863) | QT-05 đến QT-11 |
| 4.3 | [Xem lịch sử thay đổi của một bản ghi](uc-4-03-xem-lich-su-thay-doi-cua-mot-ban-ghi.md) | [386:879](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-879) | QT-05, QT-08, QT-09, QT-11, QT-12, QT-32, QT-37.3 |
| 4.4 | [Xuất nhật ký](uc-4-04-xuat-nhat-ky.md) | [386:1096](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1096) | QT-10, QT-11, QT-13, QT-41 |
| 4.5 | [Đính kèm tệp vào chứng từ hoặc đối tác](uc-4-05-dinh-kem-tep-vao-chung-tu-hoac-doi-tac.md) | [386:1112](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1112) | QT-14 đến QT-18, QT-20, QT-22, QT-29, QT-30, QT-31, QT-35 |
| 4.6 | [Xem và tải tệp đính kèm](uc-4-06-xem-va-tai-tep-dinh-kem.md) | [386:1128](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1128) | QT-15, QT-17, QT-18, QT-19, QT-20, QT-21, QT-27, QT-31, QT-35 |
| 4.7 | [Gỡ tệp khỏi chứng từ](uc-4-07-go-tep-khoi-chung-tu.md) | [386:1144](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1144) | QT-18, QT-19, QT-20, QT-22, QT-29, QT-31, QT-35 |
| 4.8 | [Lưu trữ và hủy tệp theo thời hạn](uc-4-08-luu-tru-va-huy-tep-theo-thoi-han.md) | [386:1160](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1160) | QT-22 đến QT-30, QT-41, QT-42 |
| 4.9 | [Xác nhận thay đổi nhạy cảm](uc-4-09-xac-nhan-thay-doi-nhay-cam.md) | [386:1176](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1176) | QT-36, QT-37, QT-38, QT-01, QT-02 |
| 4.10 | [Báo cáo ngoại lệ hằng tháng](uc-4-10-bao-cao-ngoai-le-hang-thang.md) | [386:1192](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1192) | QT-39.1 đến QT-39.8, QT-40 |
| 4.11 | [Xử lý sự cố sửa dữ liệu](uc-4-11-xu-ly-su-co-sua-du-lieu.md) | [386:1208](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-1208) | QT-33, QT-33.1, QT-36.1 |
