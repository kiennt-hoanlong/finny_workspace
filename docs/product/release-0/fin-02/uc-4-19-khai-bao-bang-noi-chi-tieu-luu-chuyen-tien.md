# FIN-02 UC 4.19 Khai báo bảng nối chỉ tiêu lưu chuyển tiền

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.19 Khai báo bảng nối chỉ tiêu lưu chuyển tiền

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo bảng nối chỉ tiêu lưu chuyển tiền |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần quy định mỗi khoản tiền thu, tiền chi vào chỉ tiêu nào của **báo cáo lưu chuyển tiền tệ**. Mục đích: B03 của hai công ty và B03 hợp nhất tự có số theo **phương pháp trực tiếp**, người lập phiếu không phải chọn chỉ tiêu. |
| Tác nhân | Người có **quyền** Xem: xem bảng, thử tra. Người có quyền Tạo: thêm dòng. Người có quyền Sửa: đổi chỉ tiêu của dòng. Người có quyền Xóa: xóa dòng tự thêm. |
| Mô tả ngắn | Finny nạp sẵn **bảng nối chỉ tiêu lưu chuyển tiền**, giống cách MISA làm. Mỗi dòng nói: tiền vào hoặc tiền ra, đối ứng với **tài khoản** nào, theo **nghiệp vụ mẫu** nào nếu cần, thì vào chỉ tiêu nào của B03. Khi một **dòng tiền** được **ghi sổ**, hệ thống tự gắn chỉ tiêu theo bảng này (FIN-13 FIN_But toan va so cai). Kế toán chỉnh bảng cho đúng cách công ty đang hạch toán. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Bảng đã **nạp sẵn** theo Bảng 4.19b. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Nối lưu chuyển tiền". Người dùng cũng mở được từ đường dẫn ở mẫu B03 (4.5). Nút thêm, sửa, xóa chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-01, QT-02, QT-04, QT-62, QT-63, QT-85, QT-90, QT-91, QT-92 |
| Kết quả | Bảng nối có dòng mới hoặc dòng đã đổi chỉ tiêu. Dòng tiền ghi sổ từ lúc đó dùng bảng mới. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện bảng nối, sắp theo chiều rồi theo chỉ tiêu. Mỗi dòng có: chiều, tài khoản đối ứng, nghiệp vụ mẫu nếu có, chỉ tiêu. Dòng cũng có nhãn Nạp sẵn hoặc Tự thêm, người sửa gần nhất và thời điểm sửa.
2. Người dùng lọc theo chiều, chỉ tiêu, hoặc tìm theo số hiệu tài khoản đối ứng. Không có dòng khớp thì hiện "Không có dòng nối phù hợp".
3. Người dùng bấm "Thử tra", chọn chiều, tài khoản đối ứng và nghiệp vụ mẫu nếu có. Hệ thống hiện chỉ tiêu sẽ được gắn và dòng nối đã khớp, theo thứ tự ở QT-90 d. Không dòng nào khớp thì hiện "Chưa phân loại".
4. Người có quyền Tạo bấm "Thêm dòng", nhập các trường theo Bảng 4.19a.
5. Người dùng bấm "Lưu". Hệ thống kiểm tra theo các bước 5a đến 5e, rồi lưu dòng với nhãn Tự thêm. Hệ thống ghi nhật ký và đưa thao tác vào báo cáo ngoại lệ của tháng (QT-90 g). Màn hình hiện "Đã thêm dòng nối Tiền ra, 331, NV060 vào chỉ tiêu 21"; hộp thoại đóng, dòng mới được chọn sẵn (QT-93 a).
6. Người có quyền Sửa bấm "Sửa" trên một dòng, kể cả dòng nạp sẵn. Dòng nạp sẵn chỉ đổi được chỉ tiêu; chiều, tài khoản đối ứng, nghiệp vụ mẫu giữ nguyên. Dòng tự thêm đổi được mọi ô. Hệ thống kiểm tra như bước 5, ghi nhật ký giá trị trước và sau. Lưu xong hiện "Đã đổi dòng Tiền ra, 331 sang chỉ tiêu 07".
7. Người có quyền Xóa bấm "Xóa" trên một dòng tự thêm. Hệ thống hỏi "Xóa dòng nối Tiền ra, 331, NV060? Dòng tiền ghi sổ sau đó sẽ dùng dòng chung hơn". Người dùng bấm "Xóa dòng". Hệ thống xóa, ghi nhật ký, đưa vào báo cáo ngoại lệ. Xong thì hiện "Đã xóa dòng nối Tiền ra, 331, NV060" và chọn sẵn dòng liền trên (QT-93 b).

Quy tắc hiển thị:

- Ô tài khoản đối ứng chỉ hiện **tài khoản dùng chung** Đang dùng (QT-04).
- Ô nghiệp vụ mẫu chỉ hiện nghiệp vụ Đang dùng có dòng ghi vào tài khoản tiền.
- Ô chỉ tiêu chỉ hiện các giá trị ở QT-90 b. Không có dòng tổng 20, 30, 40, 50, 60, 70.
- Dòng nạp sẵn không có nút Xóa (QT-90 e).

**Luồng ngoại lệ**

- 1a. Người giữ vai trò Quản trị mở màn hình: hệ thống hiện câu như 4.1 ngoại lệ 4b, không hiện bảng.
- 5a. Trùng dòng đã có ở cả ba ô: hệ thống không lưu, hiện "Đã có dòng Tiền ra, tài khoản 331, không có nghiệp vụ mẫu. Hãy sửa dòng đã có" (QT-90 c).
- 5b. Tài khoản đối ứng là tài khoản riêng, ví dụ khi gửi thẳng dữ liệu: hệ thống không lưu, hiện "Tài khoản 64171 là tài khoản riêng của Hoàn Long. Hãy chọn tài khoản dùng chung" (QT-04).
- 5c. Chỉ tiêu là dòng tổng, ví dụ gửi thẳng dữ liệu: hệ thống không lưu, hiện "Chỉ tiêu 20 là dòng tổng. Hãy chọn chỉ tiêu chi tiết" (QT-90 b).
- 5d. Nghiệp vụ mẫu không có dòng tiền đối ứng tài khoản đã chọn: hệ thống không lưu, hiện "Nghiệp vụ mẫu NV008 không có dòng tiền đối ứng tài khoản 331. Hãy chọn nghiệp vụ khác hoặc để trống".
- 5e. Thiếu trường bắt buộc: hệ thống không lưu, hiện "Chưa nhập Chỉ tiêu. Hãy chọn chỉ tiêu".
- 7a. Xóa dòng nạp sẵn, ví dụ gửi thẳng dữ liệu: hệ thống không xóa, hiện "Dòng nạp sẵn không xóa được. Hãy sửa chỉ tiêu của dòng" (QT-90 e).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận kinh doanh giữ vai trò Quản lý ở Hoàn Long, chỉ có quyền Xem ở FIN-02. | Mở bảng nối, bấm "Thử tra" với Tiền ra, 331. | Xem được bảng và kết quả thử tra là 02. Không có nút "Thêm dòng", "Sửa", "Xóa". |
| 2 | Bút toán trả nợ nhà cung cấp 20.000.000 đ đã ghi sổ ngày 10/01/2027, dòng tiền mang chỉ tiêu 02. | Ngày 12/01/2027 Kế toán trưởng đổi dòng "Tiền ra, 331" sang 07. Sau đó ghi sổ một bút toán trả nợ khác. | Dòng tiền ngày 10/01 vẫn mang 02. Dòng tiền mới mang 07. Nhật ký có giá trị trước và sau; báo cáo ngoại lệ tháng 01/2027 có dòng đổi bảng nối (QT-90 f, g). |
| 3 | Bảng nạp sẵn. | Thử tra Tiền vào, 515, nghiệp vụ mẫu NV051. Rồi thử tra Tiền vào, 515, không có nghiệp vụ mẫu. | Lần đầu ra 26, dòng khớp có nghiệp vụ NV051. Lần sau ra 27 (QT-90 d). |
| 4 | Bảng nạp sẵn. | Thử tra Tiền ra, 6421. Rồi thử tra Tiền ra, 6427. | 6421 ra 03 vì có dòng chi tiết hơn dòng 642. 6427 ra 02 theo dòng 642 (QT-90 d). |
| 5 | Kế toán trưởng đang ở Mindra. | Thêm một dòng nối. | Dòng hiện ở cả Hoàn Long và Mindra vì bảng dùng chung (QT-01). |
| 6 | Bảng có dòng Tiền ra, 331, NV060 vào chỉ tiêu 21 và dòng nạp sẵn Tiền ra, 331 vào chỉ tiêu 02. | Thử tra Tiền ra, 331, NV060; rồi thử tra Tiền ra, 331, không có nghiệp vụ mẫu. | Lần đầu ra 21 theo dòng có nghiệp vụ mẫu; lần sau ra 02 (QT-90 d). Bấm "Đóng" ở hộp thoại Thêm dòng thì không lưu gì. |

**Bảng 4.19a Dữ liệu dòng nối chỉ tiêu lưu chuyển tiền**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Chiều | Tiền vào: dòng ghi Nợ tài khoản tiền 111, 112, 113. Tiền ra: dòng ghi Có tài khoản tiền. | Ô chọn | Có | Tiền ra |
| 2 | Tài khoản đối ứng | Tài khoản dùng chung Đang dùng, cấp nào cũng được. Dòng gắn tài khoản cấp trên áp dụng cho mọi tài khoản con (QT-90 a). | Ô chọn tài khoản | Có | 331 |
| 3 | Nghiệp vụ mẫu | Chỉ dùng khi cùng tài khoản đối ứng mà nghiệp vụ khác nhau phải vào chỉ tiêu khác nhau. Dòng có nghiệp vụ mẫu được xét trước (QT-90 d). | Ô chọn | Không | NV060 |
| 4 | Chỉ tiêu | Một trong 20 chỉ tiêu chi tiết của B03, chỉ tiêu 61, hoặc Không tính (QT-90 b) | Ô chọn | Có | 21 Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác |
| 5 | Nguồn | Nạp sẵn hoặc Tự thêm. Hệ thống tự ghi | Chữ, chỉ xem | Có | Tự thêm |

**Bảng 4.19b Bảng nối nạp sẵn**

Bảng dưới được nạp sẵn khi cài đặt, dùng chung cho cả nhóm. Mã và tên chỉ tiêu theo mẫu B03 của Thông tư 99. Dòng có tài khoản cấp trên áp dụng cho mọi tài khoản con, trừ khi tài khoản con có dòng riêng. Ví dụ: 6421 có dòng riêng nên không theo dòng 642.

| STT | Chiều | Tài khoản đối ứng | Nghiệp vụ mẫu | Chỉ tiêu |
| ---: | --- | --- | --- | --- |
| 1 | Tiền vào | 111 |  | Không tính |
| 2 | Tiền vào | 112 |  | Không tính |
| 3 | Tiền vào | 113 |  | Không tính |
| 4 | Tiền vào | 511 |  | 01 Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác |
| 5 | Tiền vào | 131 |  | 01 Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác |
| 6 | Tiền vào | 3331 |  | 01 Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác |
| 7 | Tiền vào | 3387 |  | 01 Tiền thu từ bán hàng, cung cấp dịch vụ và doanh thu khác |
| 8 | Tiền vào | 515 |  | 27 Tiền thu lãi cho vay, cổ tức và lợi nhuận được chia |
| 9 | Tiền vào | 515 | NV051 | 26 Tiền thu hồi đầu tư góp vốn vào đơn vị khác |
| 10 | Tiền vào | 128 |  | 24 Tiền thu hồi cho vay, bán lại các công cụ nợ của đơn vị khác |
| 11 | Tiền vào | 221 |  | 26 Tiền thu hồi đầu tư góp vốn vào đơn vị khác |
| 12 | Tiền vào | 222 |  | 26 Tiền thu hồi đầu tư góp vốn vào đơn vị khác |
| 13 | Tiền vào | 228 |  | 26 Tiền thu hồi đầu tư góp vốn vào đơn vị khác |
| 14 | Tiền vào | 211 |  | 22 Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác |
| 15 | Tiền vào | 213 |  | 22 Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác |
| 16 | Tiền vào | 217 |  | 22 Tiền thu từ thanh lý, nhượng bán TSCĐ và các tài sản dài hạn khác |
| 17 | Tiền vào | 411 |  | 31 Tiền thu từ phát hành cổ phiếu, nhận vốn góp của chủ sở hữu |
| 18 | Tiền vào | 3411 |  | 33 Tiền thu từ đi vay |
| 19 | Tiền vào | 343 |  | 33 Tiền thu từ đi vay |
| 20 | Tiền vào | 711 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 21 | Tiền vào | 133 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 22 | Tiền vào | 333 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 23 | Tiền vào | 136 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 24 | Tiền vào | 138 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 25 | Tiền vào | 141 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 26 | Tiền vào | 244 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 27 | Tiền vào | 331 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 28 | Tiền vào | 334 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 29 | Tiền vào | 336 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 30 | Tiền vào | 338 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 31 | Tiền vào | 344 |  | 06 Tiền thu khác từ hoạt động kinh doanh |
| 32 | Tiền vào | 413 |  | 61 Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ |
| 33 | Tiền ra | 111 |  | Không tính |
| 34 | Tiền ra | 112 |  | Không tính |
| 35 | Tiền ra | 113 |  | Không tính |
| 36 | Tiền ra | 331 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 37 | Tiền ra | 133 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 38 | Tiền ra | 1332 |  | 21 Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác |
| 39 | Tiền ra | 152 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 40 | Tiền ra | 153 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 41 | Tiền ra | 154 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 42 | Tiền ra | 156 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 43 | Tiền ra | 242 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 44 | Tiền ra | 335 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 45 | Tiền ra | 621 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 46 | Tiền ra | 627 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 47 | Tiền ra | 6271 |  | 03 Tiền chi trả cho người lao động |
| 48 | Tiền ra | 622 |  | 03 Tiền chi trả cho người lao động |
| 49 | Tiền ra | 632 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 50 | Tiền ra | 641 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 51 | Tiền ra | 6411 |  | 03 Tiền chi trả cho người lao động |
| 52 | Tiền ra | 642 |  | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 53 | Tiền ra | 6421 |  | 03 Tiền chi trả cho người lao động |
| 54 | Tiền ra | 6425 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 55 | Tiền ra | 334 |  | 03 Tiền chi trả cho người lao động |
| 56 | Tiền ra | 635 |  | 04 Chi phí đi vay đã trả |
| 57 | Tiền ra | 3334 |  | 05 Thuế thu nhập doanh nghiệp đã nộp |
| 58 | Tiền ra | 333 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 59 | Tiền ra | 131 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 60 | Tiền ra | 136 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 61 | Tiền ra | 138 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 62 | Tiền ra | 141 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 63 | Tiền ra | 244 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 64 | Tiền ra | 336 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 65 | Tiền ra | 338 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 66 | Tiền ra | 344 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 67 | Tiền ra | 353 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 68 | Tiền ra | 811 |  | 07 Tiền chi khác cho hoạt động kinh doanh |
| 69 | Tiền ra | 211 |  | 21 Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác |
| 70 | Tiền ra | 213 |  | 21 Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác |
| 71 | Tiền ra | 217 |  | 21 Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác |
| 72 | Tiền ra | 241 |  | 21 Tiền chi để mua sắm, xây dựng TSCĐ và các tài sản dài hạn khác |
| 73 | Tiền ra | 128 |  | 23 Tiền chi cho vay, mua các công cụ nợ của đơn vị khác |
| 74 | Tiền ra | 221 |  | 25 Tiền chi đầu tư góp vốn vào đơn vị khác |
| 75 | Tiền ra | 222 |  | 25 Tiền chi đầu tư góp vốn vào đơn vị khác |
| 76 | Tiền ra | 228 |  | 25 Tiền chi đầu tư góp vốn vào đơn vị khác |
| 77 | Tiền ra | 411 |  | 32 Tiền trả lại vốn góp cho các chủ sở hữu, mua lại cổ phiếu đã phát hành |
| 78 | Tiền ra | 419 |  | 32 Tiền trả lại vốn góp cho các chủ sở hữu, mua lại cổ phiếu đã phát hành |
| 79 | Tiền ra | 3411 |  | 34 Tiền trả nợ gốc vay |
| 80 | Tiền ra | 343 |  | 34 Tiền trả nợ gốc vay |
| 81 | Tiền ra | 3412 |  | 35 Tiền trả nợ gốc thuê tài chính |
| 82 | Tiền ra | 332 |  | 36 Cổ tức, lợi nhuận đã trả cho chủ sở hữu |
| 83 | Tiền ra | 421 |  | 36 Cổ tức, lợi nhuận đã trả cho chủ sở hữu |
| 84 | Tiền ra | 413 |  | 61 Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ |
| 85 | Tiền ra | 338 | Trả lợi nhuận cho chủ sở hữu (FIN-12 Bảng 3.8), nạp sẵn từ Release 2 | 36 Cổ tức, lợi nhuận đã trả cho chủ sở hữu |

Ghi chú cho kế toán khi kiểm tra bảng:

- Tiền chuyển giữa hai công ty trong nhóm không dùng bảng này mà theo chỉ tiêu do FIN-10 FIN_Ngan quy va nguon tien quy định cho từng mục đích chuyển (QT-90 d, bước 1).
- Thanh lý tài sản cố định thu tiền ghi Có 711 thì bảng cho 06. Kế toán sửa thành 22 trên bút toán ở FIN-13, hoặc thêm dòng có nghiệp vụ mẫu thanh lý tài sản.
- Tiền trả nhà cung cấp tài sản cố định qua 331 thì bảng cho 02. Kế toán thêm dòng có nghiệp vụ mẫu riêng như ví dụ ở wireframe, hoặc sửa trên bút toán.

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.
