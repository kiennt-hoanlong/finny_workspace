# BA-07 Bản đồ quy trình nghiệp vụ

> Chép từ chương BA-07 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Danh sách quy trình

Release 0 có tám quy trình. Mỗi quy trình thuộc một phân hệ chính.

| Mã | Quy trình | Phân hệ | Người làm chính | Bao lâu một lần |
| --- | --- | --- | --- | --- |
| QTR-1 | Cấp và thu hồi tài khoản, vai trò | FIN-01 FIN_Quan tri va phan quyen | Quản trị viên | Khi có người vào, đổi việc, nghỉ việc |
| QTR-2 | Hồ sơ nhân viên và tài khoản nhận lương | FIN-01 | Trưởng bộ phận nhân sự, Kế toán trưởng duyệt tài khoản nhận lương | Khi có thay đổi |
| QTR-3 | Khai báo danh mục và mở năm tài chính | FIN-02 FIN_Danh muc ke toan | Kế toán trưởng | Lúc bắt đầu, rồi mỗi năm |
| QTR-4 | Quản lý đối tác | FIN-03 FIN_Danh ba doi tac | Kế toán trưởng | Khi có đối tác mới |
| QTR-5 | Nhập số dư đầu kỳ | FIN-13 FIN_But toan va so cai | Kế toán trưởng | Một lần khi bắt đầu dùng Finny |
| QTR-6 | Ghi bút toán | FIN-13 | Kế toán trưởng | Hằng ngày |
| QTR-7 | Khóa kỳ và chuyển sổ sang MISA | FIN-02, FIN-13 | Kế toán trưởng | Hằng tháng |
| QTR-8 | Rà soát kiểm soát | FIN-21 FIN_Nhat ky va kiem toan | Tổng giám đốc Hoàn Long, Giám đốc Mindra | Ngay khi có việc nhạy cảm; hằng tháng |

### Quy trình hiện tại

- Kế toán trưởng ghi mọi nghiệp vụ thẳng vào MISA, cho cả hai công ty.

- Tài khoản, quyền, hồ sơ nhân viên chưa nằm chung trên một phần mềm với sổ kế toán.

- Tổng giám đốc không được báo tự động khi có việc nhạy cảm; muốn biết thì phải hỏi hoặc tự mở MISA xem.

- Không có nhật ký chung ghi ai làm gì, lúc nào, ngoài nhật ký riêng của MISA.

### Quy trình đích

Sau Release 0, việc ghi sổ hằng ngày chuyển sang Finny. MISA chỉ nhận số từ Finny mỗi tháng.

FinnyGhi bút toán hằng ngày
→
FinnyCuối tháng: khóa kỳ, xuất Sổ Nhật ký chung
→
MISANhập tệp Excel, lập báo cáo, nộp tờ khai

| Quy trình | Các bước |
| --- | --- |
| QTR-1 Cấp, thu hồi tài khoản | Quản trị viên tạo tài khoản và gán vai trò, nhân viên nhận mật khẩu tạm và đổi mật khẩu ở lần đăng nhập đầu. Gán vai trò nhạy cảm thì Tổng giám đốc nhận thông báo ngay. Hết ngày nghỉ việc, tài khoản của người đó tự bị khóa. |
| QTR-2 Hồ sơ nhân viên | Nhân sự tạo hồ sơ, phòng ban. Nhân sự nhập tài khoản nhận lương theo giấy tờ ngân hàng; tài khoản chỉ có hiệu lực khi kế toán trưởng duyệt. |
| QTR-3 Danh mục | Kế toán trưởng rà hệ thống tài khoản nạp sẵn, mở năm tài chính (hệ thống sinh các kỳ kế toán), khai loại chứng từ, loại tiền, nguồn tiền. Tạo hay đổi nguồn tiền cần Tổng giám đốc xác nhận. |
| QTR-4 Đối tác | Kế toán thêm đối tác hoặc nhập từ Excel. Hệ thống gợi ý đối tác trùng; kế toán gộp nếu đúng là một. |
| QTR-5 Số dư đầu kỳ | Kế toán xuất bảng cân đối tài khoản từ MISA, nhập số dư vào Finny, đính kèm tệp MISA. Tổng Nợ bằng tổng Có thì kế toán xác nhận; hệ thống ghi sổ bút toán số dư đầu kỳ. |
| QTR-6 Ghi bút toán | Kế toán lập bút toán, đính kèm chứng từ gốc, ghi sổ. Hệ thống cấp số, cập nhật số dư. Bút toán vào tài khoản nhạy cảm thì Tổng giám đốc nhận thông báo. Sửa bút toán đã ghi sổ bằng bút toán điều chỉnh hoặc bỏ ghi sổ. |
| QTR-7 Khóa kỳ, chuyển sổ | Đầu tháng sau, kế toán khóa kỳ, xuất Sổ Nhật ký chung của kỳ, nhập tệp vào MISA, rồi so bảng cân đối số phát sinh hai bên. |
| QTR-8 Rà soát kiểm soát | Tổng giám đốc đọc thông báo kiểm soát khi có. Đầu mỗi tháng nhận báo cáo ngoại lệ của tháng trước, xem và bấm xác nhận đã xem. |

### Điểm chuyển giao giữa Finny và MISA

| Chiều | Cái gì | Quy định |
| --- | --- | --- |
| MISA sang Finny, một lần | Số dư đầu kỳ | Kế toán nhập tay hoặc từ Excel theo bảng cân đối tài khoản của MISA; tệp MISA đính kèm làm bằng chứng. |
| Finny sang MISA, hằng tháng | Sổ Nhật ký chung của một kỳ, tệp Excel đúng mẫu nhập của MISA | Chỉ bút toán đã ghi sổ; không có bút toán số dư đầu kỳ vì MISA đã có. Số hiệu tài khoản đổi từ Thông tư 99 sang Thông tư 133; tài khoản chưa xác nhận cách đổi thì không xuất được. Bút toán dùng tài khoản không có bên MISA được tách ra trang "Nhập tay vào MISA". Số chứng từ trên MISA là số bút toán Finny, để đối chiếu hai bên. Xuất không làm đổi sổ; xuất lại thì tạo lượt mới, lượt cũ giữ nguyên. |

Tệp xuất ở Release 0 là bản đổi tạm từ version gốc, không lưu thành version MISA (xem cấu trúc sổ ở BA-03). Version MISA và chuyển sổ tự động làm ở FIN-20 FIN_Chuyen so MISA từ Release 3.

### Kiểm soát trên từng quy trình

| Quy trình | Kiểm soát chính |
| --- | --- |
| QTR-1 | Quản trị viên không có quyền trên sổ kế toán; Tổng giám đốc được báo ngay khi có người được gán vai trò nhạy cảm |
| QTR-2 | Số CCCD, tài khoản nhận lương bị che; tài khoản nhận lương cần kế toán trưởng duyệt; không ai tự duyệt tài khoản nhận lương của mình |
| QTR-3 | Nguồn tiền cần Tổng giám đốc xác nhận; khóa kỳ, mở lại kỳ có nhật ký |
| QTR-4 | Gợi ý trùng trước khi thêm; gộp đối tác có nhật ký |
| QTR-5 | Tổng Nợ bằng tổng Có; bắt buộc đính kèm tệp MISA; mỗi năm một đợt |
| QTR-6 | Nợ bằng Có; kỳ đã khóa không ghi được; số bút toán liên tục; mã kiểm tra phát hiện sửa sổ; đối soát số dư mỗi đêm |
| QTR-7 | Không xuất khi còn tài khoản chưa xác nhận cách đổi; mỗi lượt xuất được lưu lại kèm tệp |
| QTR-8 | Báo cáo hằng tháng ghi lại người xác nhận và thời điểm |
