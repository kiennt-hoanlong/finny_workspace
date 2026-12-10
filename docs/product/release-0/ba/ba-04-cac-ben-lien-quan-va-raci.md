# BA-04 Các bên liên quan và RACI

> Chép từ chương BA-04 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Tóm lại. Chủ sản phẩm là Tổng giám đốc Hoàn Long và Giám đốc Mindra, duyệt cuối mọi tài liệu nghiệp vụ; một trong hai người duyệt là đủ. Quản trị viên duyệt cuối tài liệu kỹ thuật. BA viết. Kế toán trưởng và trưởng bộ phận nhân sự góp ý phần nghiệp vụ của mình và là người thử khi nghiệm thu. Mỗi việc chỉ có một người duyệt cuối.

### Danh sách bên liên quan

| Người | Chức danh | Quan tâm điều gì ở Release 0 |
| --- | --- | --- |
| Tổng giám đốc Hoàn Long | Tổng giám đốc Hoàn Long, chủ sản phẩm | Phạm vi, lịch, chất lượng tài liệu; kiểm soát: biết ngay việc nhạy cảm, có báo cáo ngoại lệ hằng tháng |
| Giám đốc Mindra | Giám đốc Mindra, chủ sản phẩm | Như Tổng giám đốc Hoàn Long, cho Mindra |
| Kế toán trưởng | Kế toán trưởng cả hai công ty | Ghi sổ đúng, xuất được sang MISA, không mất thêm việc tay |
| Trưởng bộ phận nhân sự | Trưởng bộ phận nhân sự | Hồ sơ nhân viên, phòng ban, tài khoản nhận lương |
| Quản trị viên | Trưởng bộ phận phát triển, quản trị viên | Làm kịp lịch, thiết kế kỹ thuật, vận hành hệ thống |
| Pháp chế | Pháp chế | Căn cứ pháp lý, văn bản công ty phải ký (tự xác nhận doanh nghiệp siêu nhỏ, văn bản cho việc làm ngoài phần mềm) |
| Trưởng bộ phận kinh doanh, trưởng bộ phận chiến lược, trưởng bộ phận QC | Trưởng bộ phận kinh doanh, chiến lược, QC | Chỉ cần biết; dùng nhiều từ giai đoạn sau |
| BA | Người viết tài liệu bàn giao | Tài liệu đủ để dev làm mà không phải đoán |
| Dev, QA | Đội phát triển và kiểm thử | Hiểu đúng yêu cầu, có ca kiểm thử rõ |

### Vai trò trong dự án

RACI là cách ghi ai làm gì với một việc. Mỗi việc có đúng một A.

- R, người làm: trực tiếp viết hoặc làm ra kết quả.

- A, người duyệt cuối: chịu trách nhiệm và quyết định kết quả có được dùng không.

- C, người góp ý: phải được hỏi trước khi chốt.

- I, người được báo: biết kết quả sau khi chốt.

### Ma trận RACI theo tài liệu

| Việc | Tổng giám đốc Hoàn Long, Giám đốc Mindra (chủ sản phẩm) | BA | Kế toán trưởng | Trưởng bộ phận nhân sự | Quản trị viên | Dev, QA |
| --- | --- | --- | --- | --- | --- | --- |
| Tổng quan, giả định và quyết định (BA-01 đến BA-06) | A | R | C | I | C | I |
| Nghiệp vụ (BA-07 đến BA-13) | A | R | C | C | C | I |
| Đặc tả phân hệ (BA-14) | A | R | C | C | C | C |
| Kiểm thử, câu hỏi của dev và phiếu đổi (BA-15, BA-16) | A | R | C | C | C | C |
| Đổi phạm vi hoặc lịch | A | R | C | I | C | I |
| Trả lời câu hỏi của dev | A | R | C | C | I | I |
| Nghiệm thu Release 0 | A | C | R | R | R | C |

Pháp chế là C cho căn cứ pháp lý (BA-03) và mọi văn bản công ty phải ký; không có dòng riêng.
