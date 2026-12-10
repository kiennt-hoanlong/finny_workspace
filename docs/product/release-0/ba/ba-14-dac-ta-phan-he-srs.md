# BA-14 Đặc tả phân hệ (SRS)

> Chép từ chương BA-14 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Cách đọc

Mỗi phân hệ có một bản đặc tả, chỉ gồm phần riêng của phân hệ đó. Phạm vi, bối cảnh, thuật ngữ, vai trò và quy tắc chung đã có ở BA-01 đến BA-13, không nhắc lại. Mỗi bản có 5 phần:

- Đặc tả use case: mỗi use case có bảng tóm tắt, màn hình, sơ đồ luồng, luồng chính, luồng ngoại lệ kèm câu báo, quy tắc áp dụng, dữ liệu, chỗ khác MISA.
- Hệ thống tự làm: việc chạy theo lịch, dữ liệu nạp sẵn.
- Luôn đúng ở mọi use case.
- Ví dụ xuyên suốt với người thật của hai công ty; cũng là kịch bản nghiệm thu (BA-15).
- Yêu cầu phi chức năng riêng của phân hệ.

Cuối mỗi bản có bảng quy tắc gốc, thu gọn sẵn. Bấm mã QT ở bất kỳ đâu sẽ mở đúng dòng.

### Tìm gì ở đâu

| Cần tìm | Ở đâu |
| --- | --- |
| Luồng, ngoại lệ, câu báo, màn hình của một việc | Use case trong bản đặc tả của phân hệ |
| Việc chạy theo lịch, chạy bù | Mục "Hệ thống tự làm" của từng phân hệ |
| Dữ liệu nạp sẵn | FIN-02 FIN_Danh muc ke toan, mục "Hệ thống tự làm", phần dữ liệu nạp sẵn (3 tệp tải về); số dư đầu kỳ ở FIN-13 FIN_But toan va so cai |
| Tin gửi Lark, email | FIN-04 FIN_Ket noi he thong và mục "Hệ thống tự làm" của từng phân hệ |
| Nhật ký truy cập, tệp đính kèm | FIN-21 FIN_Nhat ky va kiem toan |
| Hiệu năng, sao lưu, giới hạn tệp | Tiêu chí thành công ở BA-01 và mục "Yêu cầu phi chức năng" của từng phân hệ |
| Điều kiện bắt đầu và xong của từng phân hệ | BA-02 |
| Kịch bản nghiệm thu | BA-15 |
| Đặc tả thiếu hoặc mâu thuẫn | Hỏi theo BA-16, không tự đoán |

### Sáu bản đặc tả

FIN-01 · v2.5FIN_Quan tri va phan quyen12 use case · 121 quy tắcFIN-02 · v1.8FIN_Danh muc ke toan18 use case · 94 quy tắcFIN-03 · v1.5FIN_Danh ba doi tac10 use case · 48 quy tắcFIN-04 · v1.15FIN_Ket noi he thong9 use case · 53 quy tắcFIN-13 · v1.9FIN_But toan va so cai13 use case · 85 quy tắcFIN-21 · v1.16FIN_Nhat ky va kiem toan11 use case · 68 quy tắc
