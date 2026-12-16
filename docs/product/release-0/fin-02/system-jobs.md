# FIN-02 Danh mục kế toán: hệ thống tự làm

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Hệ thống tự làm

Những việc không ai bấm, hệ thống tự chạy theo lịch, giờ Việt Nam. Lịch nào bị lỡ (máy chủ tắt, lỗi) thì chạy bù ngay khi hệ thống chạy lại.

##### Mỗi đêm: kiểm tra sổ của các kỳ đã khóa (FIN-13 chạy)

Mã kiểm tra sổ giống một "dấu vân tay" 64 ký tự của toàn bộ bút toán trong kỳ. Chỉ cần một bút toán đổi một con số, dấu vân tay đổi theo. Việc này bắt trường hợp sổ bị sửa ngoài Finny, ví dụ sửa thẳng trong cơ sở dữ liệu, sau khi kỳ đã khóa. FIN-02 FIN_Danh muc ke toan chỉ tính mã lúc khóa kỳ. Việc tính lại mỗi đêm, báo Tổng giám đốc và mở sự cố do FIN-13 FIN_But toan va so cai làm (FIN-13 QT-31 f); ở FIN-13 mã này gọi là "mã kiểm tra sổ của kỳ".

- Chỉ tính bút toán đã có số bút toán, xếp theo số bút toán, nối với mã của kỳ liền trước. Nhờ nối như vậy, sửa một kỳ cũ thì mọi kỳ sau cũng lệch. QT-22

- Người có quyền Xem cũng bấm được "Kiểm tra sổ" ở một kỳ đã khóa để so ngay, không cần chờ đêm (use case 4.4). QT-22

##### Mỗi tuần: nhắc Tổng giám đốc

- Kỳ quá hạn khóa: hạn khóa kỳ là ngày 20 của tháng liền sau kỳ (đổi được ở tham số kiểm soát, 4.7). Ví dụ kỳ 01/2027 phải khóa xong trước hết ngày 20/02/2027. Quá hạn mà chưa khóa thì mỗi tuần gửi thông báo kiểm soát cho Tổng giám đốc, kèm số ngày quá hạn và các điều kiện khóa còn thiếu. QT-86

- Chưa điền ngày phát hành báo cáo tài chính năm: quá 90 ngày sau ngày kết thúc năm mà ô này còn trống thì mỗi tuần gửi thông báo kiểm soát cho Tổng giám đốc, tới khi có người điền (use case 4.3). QT-87

##### Mỗi ngày: tự lấy tỷ giá

- Ngân hàng bật "Tự lấy tỷ giá" thì mỗi ngày hệ thống tự thêm dòng tỷ giá của ngân hàng đó qua kết nối khai báo ở FIN-04 FIN_Ket noi he thong, nguồn ghi "Tự lấy từ ngân hàng". Người dùng không sửa, không xóa dòng này. QT-79

- Lấy không được trong ngày thì không tạo dòng; lỗi kết nối báo theo FIN-04. Người dùng tự nhập tay nếu cần, kèm ảnh bảng tỷ giá làm chứng cứ (ngoại lệ 5a ở 4.13). QT-79

- Ngân hàng công bố lại tỷ giá của một ngày: dòng chưa dùng để tính thì ghi đè và ghi nhật ký; dòng đã dùng thì giữ nguyên, để chứng từ cũ tính lại vẫn ra đúng số đã ghi sổ (ngoại lệ 5b ở 4.13). QT-79 QT-03

##### Nhắc thay đổi chờ Tổng giám đốc xác nhận

- Đề nghị chờ quá "Số ngày nhắc lại" (nạp sẵn 5 ngày, Tổng giám đốc đổi được ở 4.7) thì nhắc lại người phải xác nhận, cứ chừng ấy ngày một lần, tới khi xác nhận hoặc từ chối. QT-83 QT-88

##### Báo cáo ngoại lệ hằng tháng

- Phần của FIN-02 FIN_Danh muc ke toan (báo cáo lập ở FIN-21 FIN_Nhat ky va kiem toan) liệt kê các thao tác trong tháng: mở lại kỳ; đổi chính sách, lựa chọn kiểm soát, tham số kiểm soát, lựa chọn của Tổng giám đốc; tỷ giá nhập tay hoặc nhập từ tệp; đổi quy tắc đánh số và dãy số đã đóng kèm số cuối; mức mới của thuế, bảo hiểm, biểu thuế; đổi quy định bắt buộc đính kèm; đổi tài khoản gắn ở chỉ tiêu báo cáo, tài khoản ngầm định, hạng mục chi phí đã có bút toán, quy tắc chuyển sang MISA; mọi nguồn tiền kèm số dư cuối kỳ. Tính theo lúc thao tác, không theo ngày hạch toán. QT-85

##### Chạy một lần: dữ liệu nạp sẵn khi cài đặt

Kế toán không phải tải gì lên. Đội phát triển nạp các dữ liệu dưới đây một lần, lúc cài đặt, giống MISA tạo dữ liệu mới là đã có sẵn hệ thống tài khoản. Dữ liệu nạp sẵn không cần Tổng giám đốc xác nhận. Sau khi nạp, kế toán vẫn sửa, thêm, ngừng dùng được theo các use case ở trên.

Tải bảng nạp sẵn hệ thống tài khoản (182 tài khoản, tệp CSV)

- Hệ thống tài khoản chuẩn: 182 tài khoản lấy từ Phụ lục II Thông tư 99 (71 tài khoản cấp 1, 101 cấp 2, 10 cấp 3), dùng chung cả nhóm. Mỗi dòng trong bảng tải về đã ghi sẵn: tài khoản cấp trên, loại tài khoản, khóa ghi sổ, mức kiểm soát lập tay; cấp do hệ thống tự tính. QT-01 QT-05

- Khóa ghi sổ sẵn: 136, 336, 413, kể cả tài khoản con. QT-11

- Mức kiểm soát lập tay Nhạy cảm sẵn: 111, 112, 113, 131, 138, 141, 331, 333, 334, 338, 341, 411, 421, 511, 515, 711, 811 và tài khoản con; còn lại Tự do. QT-81

- 56 nghiệp vụ mẫu (NV001 đến NV056), tài khoản theo Thông tư 99. Loại chứng từ chỉ điền Phiếu kế toán, vì Release 0 mới có loại này. Nạp sau khi Kế toán trưởng duyệt. Tải bảng nghiệp vụ mẫu (tệp CSV) QT-48 QT-49

- 3 mẫu báo cáo B01 (126 chỉ tiêu), B02 (21), B03 (27) theo Thông tư 99. Chỉ nạp danh sách chỉ tiêu; chỉ tiêu lấy số từ tài khoản nào thì kế toán khai ở 4.5. Tải bảng chỉ tiêu (tệp CSV) QT-24

- Bảng ánh xạ chỉ tiêu lưu chuyển tiền (84 dòng): mỗi dòng tiền tự gắn chỉ tiêu B03 theo tài khoản đối ứng; kế toán sửa ở FIN-13. Tải bảng ánh xạ (tệp CSV) QT-90

- Danh mục khác nạp sẵn: loại chứng từ Phiếu kế toán (mã phieu_ke_toan, tiền tố PKT); giá trị chính sách kế toán theo luật; hai lựa chọn của Tổng giám đốc ("Tổng giám đốc xác nhận khi đổi ngưỡng" Bật, "Số ngày nhắc lại" 5 ngày); quyền Xuất dữ liệu bật sẵn cho Kế toán và Kế toán trưởng. QT-76 QT-35 QT-88 QT-89

### Luôn đúng ở mọi use case

- Dùng chung hay riêng từng công ty: dùng chung cả nhóm: loại tiền, tài khoản chuẩn, tài khoản MISA, mẫu và chỉ tiêu báo cáo, hạng mục chi phí, loại chứng từ, nghiệp vụ mẫu, tỷ giá, tham số thuế và bảo hiểm, biểu thuế thu nhập cá nhân. Riêng từng công ty: tài khoản chi tiết riêng, năm tài chính, kỳ kế toán, quy chế, chính sách, lựa chọn và tham số kiểm soát, quy tắc đánh số, ngân hàng lấy tỷ giá, dự án, nguồn tiền. Có cả hai loại dòng: quy tắc chuyển sang MISA, tài khoản ngầm định, quy định theo loại chứng từ; khi cả hai cùng có thì dòng riêng của công ty được dùng trước. QT-01

- Đã dùng thì không xóa, chỉ ngừng dùng. Mục ngừng dùng không chọn được trên chứng từ mới, nhưng sổ và báo cáo cũ vẫn hiện. Ví dụ tài khoản 1121 đã có bút toán thì chỉ ngừng dùng được. Hạng mục chi phí mới tạo ở trạng thái Chưa kích hoạt; dự án thì gọi là Đã đóng. QT-02

- Danh mục có ngày hiệu lực (thuế, bảo hiểm, biểu thuế, quy tắc chuyển sang MISA) và tỷ giá: dòng đã dùng để tính thì không sửa, không xóa. Muốn đổi mức thì thêm dòng mới có ngày hiệu lực mới; hệ thống tự đóng dòng cũ vào ngày liền trước. QT-03

- Danh mục dùng chung chỉ trỏ tới tài khoản dùng chung. Tài khoản riêng của một công ty thừa hưởng quy tắc của tài khoản cấp trên. Ví dụ 64171 là tài khoản riêng của Hoàn Long, mở dưới 6417: nghiệp vụ mẫu dùng chung không được trỏ tới 64171, vì Mindra không thấy tài khoản này. QT-04

- Tài khoản chi phí 641, 642 có sẵn tài khoản con cố định theo Thông tư 99: lương và các khoản trích theo lương 6411, 6421; đồ dùng, công cụ dụng cụ 6413, 6423; khấu hao 6414, 6424; thuế, phí, lệ phí 6425; dự phòng phải thu khó đòi 6426; thuê tài sản, dịch vụ mua ngoài 6417, 6427; công tác phí, tiếp khách 6418, 6428; thuế thu nhập doanh nghiệp hiện hành 82111. Riêng 641 không có 6416. QT-51

- Nhật ký: mọi thao tác thêm, sửa, ngừng dùng, dùng lại, xóa, kích hoạt, khóa và mở lại kỳ, đổi chính sách, đổi kiểm soát, đổi ngân hàng lấy tỷ giá, điền ngày phát hành báo cáo tài chính đều ghi nhật ký (FIN-21 FIN_Nhat ky va kiem toan) kèm giá trị trước và sau. QT-62

- Quyền: xem cần quyền Xem; thêm cần quyền Tạo; sửa, kích hoạt, thiết lập cần quyền Sửa; ngừng dùng, dùng lại, xóa cần quyền Xóa. Khóa kỳ, mở lại kỳ, đổi chính sách, xuất sang MISA mỗi việc một quyền riêng. Lựa chọn của Tổng giám đốc thì chỉ người giữ vai trò Tổng giám đốc đổi được, không theo ma trận quyền. Danh mục của một công ty cần quyền tại công ty đó; danh mục dùng chung cần quyền tại ít nhất một công ty và đổi là có hiệu lực cho mọi công ty. QT-63

- Chờ Tổng giám đốc xác nhận mới có hiệu lực: tạo, sửa, ngừng dùng, dùng lại nguồn tiền; mức thuế, bảo hiểm, biểu thuế mới, kể cả sửa, xóa mức chưa dùng; đổi tham số kiểm soát khi lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đang Bật; mở lại kỳ của năm đã phát hành báo cáo tài chính khi người mở không phải Tổng giám đốc; sửa ngày phát hành báo cáo tài chính. Trong lúc chờ, bản ghi bị khóa; người xác nhận phải khác người đề nghị; không ai xác nhận thay. Thay đổi dùng chung do Tổng giám đốc Hoàn Long xác nhận. Màn hình xác nhận ở FIN-21. QT-83

- Thông báo kiểm soát gửi Tổng giám đốc qua Lark và email, người nhận không tắt được, không nêu số tiền. Gửi khi: khóa kỳ, khóa lại có mã khác, mở lại kỳ, quá hạn khóa, quá hạn điền ngày phát hành, đổi kiểm soát, bỏ "Khóa ghi sổ" của tài khoản, tạo hoặc sửa nguồn tiền, có việc chờ xác nhận. QT-84
