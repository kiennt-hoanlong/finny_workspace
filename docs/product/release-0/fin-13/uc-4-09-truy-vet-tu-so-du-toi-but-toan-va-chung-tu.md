# FIN-13 UC 4.9 Truy vết từ số dư tới bút toán và chứng từ

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Truy vết từ số dư tới bút toán và chứng từ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Truy vết từ số dư tới bút toán và chứng từ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần bấm từ một con số tới sổ, bút toán và tệp chứng từ. Mục đích là biết con số đó do đâu mà có. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | Người dùng bấm vào một con số trên **bảng cân đối số phát sinh** hoặc **số dư theo đối tượng**. Từ đó người dùng mở lần lượt **sổ chi tiết**, **bút toán**, tệp **chứng từ gốc** để biết con số do đâu mà có. |
| Điều kiện trước | Người dùng đã đăng nhập và có quyền Xem trên FIN-13 FIN_But toan va so cai tại công ty (**pháp nhân**). Công ty ngừng hoạt động vẫn xem được (FIN-01 FIN_Quan tri va phan quyen). |
| Điều kiện kích hoạt | Người dùng đang ở bảng cân đối số phát sinh, số dư theo đối tượng hoặc sổ (4.7, 4.8). Người dùng bấm vào một con số. |
| Quy tắc áp dụng | QT-39, QT-40, QT-59 |
| Kết quả | Người dùng thấy các **dòng bút toán** tạo nên con số, bút toán chứa dòng đó và **tệp đính kèm**. |
| Kết quả khi không thành công | Màn hình đang xem giữ nguyên. |

**Luồng chính**

1. Ở bảng cân đối số phát sinh, người dùng bấm vào một số của một **tài khoản**. Hệ thống mở **sổ cái** của tài khoản đó, với khoảng ngày từ ngày đầu của Từ kỳ tới ngày cuối của Đến kỳ. Sổ hiện đủ hai bên Nợ, Có; số vừa bấm khớp dòng "Cộng phát sinh" hoặc dòng số dư tương ứng của sổ.
2. Ở bảng số dư theo đối tượng, người dùng bấm vào một số của một **đối tượng**. Hệ thống mở sổ chi tiết của tài khoản, lọc theo đối tượng đó.
3. Ở sổ cái, sổ chi tiết hoặc **Sổ Nhật ký chung**, người dùng bấm một dòng. Hệ thống mở trang chi tiết bút toán (4.7 bước 9) và tô sáng dòng vừa bấm.
4. Ở trang chi tiết bút toán, người dùng bấm một tệp đính kèm để xem tệp chứng từ gốc (FIN-21 FIN_Nhat ky va kiem toan). Nếu bút toán có **chứng từ nguồn**, người dùng bấm "Mở chứng từ nguồn".
5. Người dùng bấm quay lại để về màn hình trước; bộ lọc được giữ nguyên.

**Luồng ngoại lệ**

1. 1a. Người dùng bấm vào **số dư đầu kỳ** của kỳ đầu tiên (ví dụ 07/2025): số dư bằng 0 nên không có gì để mở; hệ thống hiện "Kỳ đầu tiên, số dư đầu kỳ bằng 0" (QT-33 a).
2. 1b. Người dùng bấm vào số dư đầu kỳ của các kỳ sau: hệ thống mở sổ cái của kỳ liền trước.
3. 4a. Bút toán không có tệp đính kèm: phần Tệp đính kèm hiện "Chưa có tệp đính kèm" (FIN-21 4.6 ngoại lệ 1a); nếu bút toán cần tệp thì thêm nhãn "Thiếu tệp" (QT-11 e). Đây là dòng thông tin, không phải lỗi.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.
