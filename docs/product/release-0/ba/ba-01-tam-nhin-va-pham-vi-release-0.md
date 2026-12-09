# BA-01 Tầm nhìn và phạm vi Release 0

> Chép từ chương BA-01 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Tóm lại. Release 0 dựng phần nền của Finny từ 08/12 đến 31/12/2026, gồm sáu phân hệ: quản trị và phân quyền, danh mục kế toán, danh bạ đối tác, kết nối Lark và email, bút toán và sổ cái, nhật ký. Xong Release 0, kế toán ghi được bút toán cho cả Hoàn Long và Mindra trên Finny, xem sổ cái, và xuất Sổ Nhật ký chung sang MISA.

### Vấn đề và mục tiêu

Finny là phần mềm kế toán nội bộ của nhóm Hoàn Long. Nó ghi nghiệp vụ, kiểm soát ai được làm gì, giữ dấu vết mọi thao tác, rồi chuyển số sang MISA. MISA vẫn là sổ kế toán chính thức của hai công ty để nộp báo cáo.

Release 0 có ba mục tiêu:

- Có người dùng và quyền đúng cho hai công ty, để mọi phân hệ sau dùng chung.

- Ghi được sổ: có hệ thống tài khoản theo Thông tư 99, số dư đầu kỳ, bút toán, sổ cái cho từng công ty.

- Kiểm soát được: mọi thao tác có nhật ký, Tổng giám đốc được báo ngay việc nhạy cảm và nhận báo cáo ngoại lệ hằng tháng.

### Người dùng và hai pháp nhân

Hai pháp nhân: Hoàn Long (công ty mẹ) và Mindra (công ty con), mỗi bên một sổ kế toán riêng. Khoảng 10 người dùng, một người làm nhiều việc, chưa có thủ quỹ.

| Người | Việc | Dùng Finny để |
| --- | --- | --- |
| Tổng giám đốc Hoàn Long | Tổng giám đốc Hoàn Long, chủ sản phẩm Finny | Duyệt tài liệu và phạm vi; nhận thông báo kiểm soát, xem sổ và nhật ký, xác nhận báo cáo ngoại lệ |
| Giám đốc Mindra | Giám đốc Mindra, giữ vai trò Tổng giám đốc tại Mindra; chủ sản phẩm Finny | Như Tổng giám đốc Hoàn Long, cho Mindra |
| Kế toán trưởng | Kế toán trưởng, kế toán duy nhất của cả hai công ty, đang giữ quỹ | Khai báo danh mục, ghi bút toán, xem sổ, xuất sang MISA |
| Trưởng bộ phận nhân sự | Trưởng bộ phận nhân sự, cả hai công ty | Khai báo phòng ban, hồ sơ nhân viên, tài khoản nhận lương |
| Quản trị viên | Trưởng bộ phận phát triển, quản trị viên cả hai công ty | Tạo tài khoản, gán vai trò, cấu hình kết nối |
| Trưởng bộ phận kinh doanh, trưởng bộ phận chiến lược, trưởng bộ phận QC | Trưởng bộ phận kinh doanh, chiến lược, QC | Ở Release 0 chủ yếu đăng nhập và xem hồ sơ; lập phiếu từ giai đoạn sau |
| Pháp chế | Pháp chế, hợp đồng dịch vụ | Không có tài khoản |

### Trong phạm vi

| Phân hệ | Làm gì |
| --- | --- |
| FIN-01 FIN_Quan tri va phan quyen | Pháp nhân, phòng ban, hồ sơ nhân viên, người dùng, vai trò và ma trận quyền; đăng nhập, khóa tài khoản; tài khoản nhận lương do Nhân sự nhập, Kế toán trưởng duyệt |
| FIN-02 FIN_Danh muc ke toan | Hệ thống tài khoản Thông tư 99, năm tài chính và kỳ kế toán, loại chứng từ, loại tiền và tỷ giá, tham số; xuất Sổ Nhật ký chung sang MISA bằng tệp Excel |
| FIN-03 FIN_Danh ba doi tac | Khách hàng, nhà cung cấp dùng chung hai công ty, tài khoản ngân hàng, nhập từ Excel, gộp đối tác trùng |
| FIN-04 FIN_Ket noi he thong | Kết nối Lark và email, gửi thông báo, lấy tỷ giá |
| FIN-13 FIN_But toan va so cai | Số dư đầu kỳ, lập và ghi sổ bút toán, Sổ Nhật ký chung, sổ cái, sổ chi tiết, bảng cân đối số phát sinh |
| FIN-21 FIN_Nhat ky va kiem toan | Nhật ký mọi thao tác, tệp đính kèm, báo cáo ngoại lệ hằng tháng gửi Tổng giám đốc |

Lịch từng phân hệ ở BA-02, thứ tự phụ thuộc ở BA-09.

### Ngoài phạm vi

Làm ở các giai đoạn sau:

- Phiếu và duyệt: hệ thống phiếu, quy trình duyệt, thu chi và ngân quỹ.

- Mua bán: mua hàng, chi phí và phải trả, doanh thu và phải thu, công nợ trên danh bạ, đọc chứng từ từ ảnh.

- Lương, tài sản, thuế. Ứng lương, cả việc xin ứng lẫn ghi sổ, làm cùng FIN-07 FIN_Luong Lương ở Release 3.

- Báo cáo và chốt kỳ: báo cáo tài chính và hợp nhất, sổ quản trị, ngân sách, dashboard, chốt kỳ và đối soát, chuyển sổ sang MISA tự động.

Không làm trong Finny: phiếu xin nghỉ, xin tăng ca, xin làm remote, đề nghị sửa sai sót chấm công, đề xuất tuyển dụng. Đây là việc nhân sự, vẫn làm trên Lark. Finny chỉ nhận kết quả chấm công để tính lương (FIN-07).

### Nguyên tắc chung

Mọi tài liệu và mọi phân hệ đều theo tám nguyên tắc này.

- MISA là sổ chính thức. Finny làm gần cách của MISA, theo chuẩn công ty lớn rút gọn cho công ty khoảng 10 người.

- Luật trước. Luật Kế toán 2015, Thông tư 99, Luật Bảo vệ dữ liệu cá nhân. Ngoài phần luật bắt buộc thì cho một người kiêm nhiều việc, kèm kiểm soát bù.

- Không ai tự duyệt việc của mình.

- Chặn cứng trước khi "cho làm rồi báo". Một dòng chặn thay cho nhiều dòng ngoại lệ.

- Việc hiếm mà rủi ro cao làm ngoài phần mềm, theo văn bản Tổng giám đốc ký, có nhật ký. Ví dụ: khôi phục quyền quản trị, gán Tổng giám đốc.

- Không để việc nào kẹt vì thiếu người. Mỗi việc có người làm thay khi người chính vắng.

- Mọi thao tác có nhật ký, không ai sửa hay xóa được.

- Mỗi quy tắc viết ở một chỗ. Tài liệu khác dẫn chiếu, không chép lại.

### Tiêu chí thành công

Release 0 coi là xong khi:

- Kế toán trưởng nhập và xác nhận số dư đầu kỳ, ghi bút toán cho cả hai công ty, bảng cân đối số phát sinh cân.

- Xuất Sổ Nhật ký chung của một kỳ sang MISA bằng tệp Excel và MISA nhập được.

- Mỗi người chỉ làm được việc đúng vai trò của mình, kiểm theo ma trận quyền và bảng khóa cứng.

- Tổng giám đốc nhận thông báo ngay khi có việc nhạy cảm và nhận báo cáo ngoại lệ mỗi tháng.

- 30 người dùng cùng lúc, mở một màn hình xong trong 3 giây, sao lưu mỗi đêm.

- Xong trước 31/12/2026.

### Phê duyệt

| Người duyệt | Duyệt phần | Ngày |
| --- | --- | --- |
| Tổng giám đốc Hoàn Long, Giám đốc Mindra, chủ sản phẩm | Toàn bộ tài liệu | 07/12/2026 |
| Kế toán trưởng, kế toán trưởng | Phạm vi kế toán (FIN-02 FIN_Danh muc ke toan, FIN-13 FIN_But toan va so cai) và tiêu chí thành công | Chưa duyệt |
| Quản trị viên, trưởng bộ phận phát triển | Phạm vi kỹ thuật và lịch | Chưa duyệt |
