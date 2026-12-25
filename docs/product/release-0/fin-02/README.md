# FIN-02 Danh mục kế toán (v1.68)

Mục lục tra cứu của phân hệ. Mỗi use case một file; mở đúng file cần, không đọc cả thư mục.

> **Bản chép dừng ở v1.68** (lấy ngày 14 và 15/12/2026), không chép tiếp. Bản đang có hiệu lực là `docs/r0-fin-02.md` ở repo `anhdt-mindra/finny-tai-lieu-ba`; chỗ khác nhau thì theo repo đó. Các file viết tay (`sequences.md`, `use-cases.md`, `database.md`) được sửa theo story; đầu mỗi file ghi phần nào đã soát theo bản mới. Dữ liệu nạp sẵn đang dùng là bản 23/12/2026, xem mục 6 của [database.md](database.md).

- Đặc tả gốc: [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)
- Figma: [page FIN-02](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-697), màn hình lối vào [383:700](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-700)

| File | Nội dung |
| --- | --- |
| [overview.md](overview.md) | phiên bản, phạm vi, bối cảnh, thuật ngữ, tác nhân, use case tổng quan, yêu cầu phi chức năng (2.3) |
| [rules.md](rules.md) | bảng quy tắc QT-xx (tra theo mã: `grep "QT-30 "`), Bảng 3.1 bảng tin, Bảng 3.2 câu báo |
| [system-jobs.md](system-jobs.md) | việc chạy theo lịch, dữ liệu nạp sẵn, quy tắc luôn đúng |
| [examples-and-nfr.md](examples-and-nfr.md) | ví dụ xuyên suốt (kịch bản nghiệm thu) |
| [use-cases.md](use-cases.md) | sơ đồ use case (Mermaid): ai làm được việc gì, viết tay từ đặc tả |
| [sequences.md](sequences.md) | biểu đồ tuần tự (Mermaid) của từng luồng: thứ tự kiểm, ai nhận tin, viết tay từ đặc tả |
| [database.md](database.md) | kế hoạch tạo database: bảng, ràng buộc, thứ tự migration, quyết định cần chốt |

## Use case

| UC | Tên | Figma | Quy tắc áp dụng |
| --- | --- | --- | --- |
| 4.1 | [Xem và tìm hệ thống tài khoản](uc-4-01-xem-va-tim-he-thong-tai-khoan.md) | [383:706](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-706) | QT-01, QT-07, QT-08, QT-11, QT-64, QT-81 |
| 4.2 | [Thêm, sửa và ngừng dùng tài khoản](uc-4-02-them-sua-va-ngung-dung-tai-khoan.md) | [383:829](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-829) | QT-02, QT-04 đến QT-12, QT-62 đến QT-64, QT-81, QT-84 |
| 4.3 | [Mở năm tài chính và sinh kỳ kế toán](uc-4-03-mo-nam-tai-chinh-va-sinh-ky-ke-toan.md) | [383:851](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-851) | QT-13 đến QT-16, QT-23, QT-62, QT-83, QT-87 |
| 4.4 | [Khóa và mở lại kỳ kế toán](uc-4-04-khoa-va-mo-lai-ky-ke-toan.md) | [383:867](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-867) | QT-14.1, QT-17 đến QT-23, QT-62, QT-63, QT-66, QT-67, QT-74, QT-83 đến QT-87, QT-92 |
| 4.5 | [Gắn tài khoản vào chỉ tiêu báo cáo](uc-4-05-gan-tai-khoan-vao-chi-tieu-bao-cao.md) | [383:895](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-895) | QT-04, QT-24 đến QT-26, QT-62, QT-85, QT-91 |
| 4.6 | [Nối tài khoản sang MISA](uc-4-06-noi-tai-khoan-sang-misa.md) | [383:911](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-911) | QT-01 đến QT-04, QT-27 đến QT-33, QT-62, QT-85 |
| 4.7 | [Khai báo quy chế và lựa chọn chính sách kế toán](uc-4-07-khai-bao-quy-che-va-lua-chon-chinh-sach-ke-toan.md) | [383:927](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-927) | QT-12, QT-34 đến QT-36, QT-45, QT-62, QT-63, QT-82 đến QT-85, QT-88 |
| 4.8 | [Thêm và sửa hạng mục chi phí](uc-4-08-them-va-sua-hang-muc-chi-phi.md) | [383:949](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-949) | QT-02, QT-04, QT-38 đến QT-42, QT-62, QT-85 |
| 4.9 | [Kích hoạt và ngừng dùng hạng mục chi phí](uc-4-09-kich-hoat-va-ngung-dung-hang-muc-chi-phi.md) | [383:965](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-965) | QT-02, QT-41, QT-62, QT-63 |
| 4.10 | [Khai báo loại chứng từ và quy định đính kèm](uc-4-10-khai-bao-loai-chung-tu-va-quy-dinh-dinh-kem.md) | [383:981](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-981) | QT-01, QT-02, QT-43 đến QT-47, QT-62, QT-76, QT-85 |
| 4.11 | [Khai báo nghiệp vụ mẫu](uc-4-11-khai-bao-nghiep-vu-mau.md) | [383:997](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-997) | QT-02, QT-04, QT-48, QT-49, QT-62, QT-90 |
| 4.12 | [Khai báo tài khoản ngầm định](uc-4-12-khai-bao-tai-khoan-ngam-dinh.md) | [383:1013](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1013) | QT-01, QT-02, QT-04, QT-50, QT-62, QT-85 |
| 4.13 | [Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá](uc-4-13-khai-bao-loai-tien-ty-gia-va-ngan-hang-lay-ty-gia.md) | [383:1029](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1029) | QT-02, QT-03, QT-37, QT-52 đến QT-54, QT-62, QT-77 đến QT-79, QT-85 |
| 4.14 | [Khai báo tham số thuế, bảo hiểm (từ Release 2)](uc-4-14-khai-bao-tham-so-thue-bao-hiem.md) | [383:1051](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1051) | QT-03, QT-55, QT-56, QT-62, QT-83, QT-85 |
| 4.15 | [Khai báo dự án](uc-4-15-khai-bao-du-an.md) | [383:1079](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1079) | QT-02, QT-38, QT-39, QT-40, QT-57, QT-58, QT-62 |
| 4.16 | [Khai báo nguồn tiền](uc-4-16-khai-bao-nguon-tien.md) | [383:1095](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1095) | QT-02, QT-59 đến QT-62, QT-77, QT-80, QT-83 đến QT-85 |
| 4.17 | [Thiết lập quy tắc đánh số chứng từ](uc-4-17-thiet-lap-quy-tac-danh-so-chung-tu.md) | [383:1111](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1111) | QT-01, QT-43, QT-62, QT-70 đến QT-76, QT-85 |
| 4.18 | [Xuất Sổ Nhật ký chung sang MISA (đã chuyển sang FIN-13)](uc-4-18-xuat-so-nhat-ky-chung-sang-misa.md) | [383:1127](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-1127) | QT-89 |
| 4.19 | [Khai báo bảng nối chỉ tiêu lưu chuyển tiền](uc-4-19-khai-bao-bang-noi-chi-tieu-luu-chuyen-tien.md) | [757:32430](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=757-32430) | QT-01, QT-02, QT-04, QT-62, QT-63, QT-85, QT-90, QT-91, QT-92 |
