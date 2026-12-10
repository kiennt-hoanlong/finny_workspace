# BA-15 Kế hoạch và kịch bản nghiệm thu

> Chép từ chương BA-15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Phạm vi

Nghiệm thu 6 tiêu chí thành công ở BA-01, trên môi trường thử, bằng dữ liệu giả: số căn cước, số tài khoản ngân hàng đều là số giả. Không kiểm phần ngoài phạm vi Release 0.

### Kịch bản theo người thật

Kịch bản là ví dụ xuyên suốt ở cuối mỗi bản đặc tả (BA-14): mỗi bước đã ghi ai làm gì và hệ thống phải ra kết quả gì. Người kiểm làm lại đúng các bước đó. Tiêu chí chi tiết là bảng luồng ngoại lệ và mục "Kiểm thêm khi nghiệm thu" của từng use case (BA-14); mỗi dòng là một lần kiểm. Ngày kiểm theo mốc ở BA-02.

| Tiêu chí ở BA-01 | Kịch bản | Người kiểm | Ngày |
| --- | --- | --- | --- |
| Mỗi người chỉ làm được việc đúng vai trò | Ví dụ xuyên suốt FIN-01 FIN_Quan tri va phan quyen (43 bước) | Quản trị viên, trưởng bộ phận nhân sự | 18/12 |
| Nhập và xác nhận số dư đầu kỳ, ghi bút toán, bảng cân đối số phát sinh cân | Ví dụ xuyên suốt FIN-02 FIN_Danh muc ke toan (26 bước), FIN-03 FIN_Danh ba doi tac (15 bước), FIN-13 FIN_But toan va so cai (44 bước) | Kế toán trưởng; Giám đốc Mindra xác nhận số dư đầu kỳ Mindra | 23/12 và 30/12 |
| Xuất Sổ Nhật ký chung sang MISA, MISA nhập được | FIN-02 use case 4.18, với sổ của kỳ đã ghi ở dòng trên | Kế toán trưởng | 30/12 |
| Tổng giám đốc nhận thông báo ngay và báo cáo ngoại lệ hằng tháng | Ví dụ xuyên suốt FIN-04 FIN_Ket noi he thong (29 bước), FIN-21 FIN_Nhat ky va kiem toan (26 bước) | Tổng giám đốc Hoàn Long, Giám đốc Mindra | 31/12 |
| 30 người dùng cùng lúc, mở màn hình trong 3 giây, sao lưu mỗi đêm | Chạy thử 30 phiên cùng lúc; khôi phục bản sao lưu đêm trước sang môi trường thử | Dev, quản trị viên xem kết quả | 31/12 |

### Tiêu chí đạt

- Đạt khi mọi bước cho đúng kết quả đã ghi trong ví dụ, câu báo đúng từng chữ như bảng ngoại lệ.

- Không đạt, phải sửa trước khi nghiệm thu: sai số liệu trên sổ, làm được việc ngoài quyền, thiếu dòng nhật ký, Tổng giám đốc không nhận được thông báo.

- Lỗi khác (chữ, bố cục) ghi lại; chủ sản phẩm quyết sửa ngay hay để sau.

### Biên bản nghiệm thu

| Phân hệ | Người ký nghiệm thu | Ngày | Kết quả |
| --- | --- | --- | --- |
| FIN-01 FIN_Quan tri va phan quyen | Quản trị viên | | |
| FIN-02 FIN_Danh muc ke toan, FIN-03 FIN_Danh ba doi tac, FIN-13 FIN_But toan va so cai | Kế toán trưởng | | |
| FIN-04 FIN_Ket noi he thong | Quản trị viên | | |
| FIN-21 FIN_Nhat ky va kiem toan | Tổng giám đốc Hoàn Long | | |
| Toàn bộ Release 0 | Tổng giám đốc Hoàn Long hoặc Giám đốc Mindra | | |
