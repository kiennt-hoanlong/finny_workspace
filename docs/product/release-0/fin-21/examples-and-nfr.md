# FIN-21 Nhật ký và kiểm toán: ví dụ xuyên suốt và yêu cầu phi chức năng

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 5. Ví dụ xuyên suốt

Bối cảnh: **năm tài chính** 2027 của Hoàn Long kết thúc ngày 31/12/2027. **Loại chứng từ** "**Phiếu kế toán**" có bật bắt buộc **đính kèm tệp** gốc, **số năm lưu** là 10 năm (khai báo ở FIN-02 FIN_Danh muc ke toan). Lựa chọn "Cho phép bỏ ghi sổ" đang bật. Danh bạ đã có **đối tác** DT00125 Công ty TNHH Vật tư Minh An, số ngày được nợ mặc định 30. Kỳ 01/2027 là kỳ đầu tiên Hoàn Long dùng Finny.

Ngày 05/01/2027, lúc 08:40, Kế toán trưởng xác nhận **đợt số dư đầu kỳ** năm 2027 của Hoàn Long. Hệ thống tạo yêu cầu xác nhận gửi Tổng giám đốc Hoàn Long. Lúc 10:15, Tổng giám đốc Hoàn Long xác nhận (mục 4.9). Ngay lúc đó hệ thống sinh và **ghi sổ** **bút toán** số dư đầu kỳ BT-2027-00001, người ghi sổ là Kế toán trưởng (QT-37.3). Bút toán có **Phiếu kế toán** PKT-2027-00001, và được tự gắn **bảng tính căn cứ** SoDuDauKy-2027-HoanLong.xlsx (QT-31).

Hoàn Long đã có sẵn bút toán nháp BT-2027-00013. Kế toán trưởng là người làm kế toán duy nhất. Kế toán trưởng có các **quyền** nạp sẵn của **vai trò** Kế toán và Kế toán trưởng (FIN-01 Bảng 4.11c), trong đó có Xem, Sửa, Xóa, Xuất dữ liệu trên FIN-21. Các sự kiện 1 đến 9 xảy ra ngày 06/01/2027. Các bút toán được gọi bằng số ngay từ lúc còn nháp (xem lưu ý cuối mục 1).

| # | Sự kiện | Xử lý của hệ thống | Kết quả sau bước |
| ---: | --- | --- | --- |
| 1 | 08:02, Kế toán trưởng đăng nhập. | Ghi dòng Đăng nhập, không ghi công ty, kèm **địa chỉ IP** và thiết bị (QT-01, QT-05, QT-07). | 1 **dòng nhật ký**, **Dùng chung** |
| 2 | 08:05, sửa DT00125: số ngày được nợ mặc định từ 30 thành 45. | Ghi dòng Sửa, **giá trị trước** 30, **giá trị sau** 45. Danh bạ dùng chung nên không ghi công ty (QT-05, QT-07). | 2 dòng nhật ký |
| 3 | 08:10, lập bút toán nháp BT-2027-00012 tại Hoàn Long, diễn giải "Thuê văn phòng tháng 1/2027", số tiền 12.500.000 đồng. | Ghi dòng Thêm, chỉ có giá trị sau (QT-05). | 3 dòng nhật ký |
| 4 | 08:12, tải tệp HD-0001234.pdf (245 KB) vào BT-2027-00012, **loại hồ sơ** Hóa đơn. | Lưu tệp, gắn với bút toán. **Hạn lưu trữ** = 31/12/2027 + 10 năm = 31/12/2037 (QT-22). Ghi 2 dòng nhật ký cùng **mã truy vết**: Thêm trên **tệp đính kèm**, Thêm trên liên kết tệp (QT-02, QT-35). | BT-2027-00012 có 1 tệp; 5 dòng nhật ký |
| 5 | 08:14, tải nhầm tệp HopDong-ThueVP.pdf vào BT-2027-00012. | Lưu tệp, gắn với bút toán, ghi 2 dòng nhật ký. | BT-2027-00012 có 2 tệp; 7 dòng nhật ký |
| 6 | 08:15, gỡ HopDong-ThueVP.pdf khỏi BT-2027-00012. | Bút toán chưa ghi sổ lần nào nên chưa có số. Liên kết bị xóa hẳn, không hỏi lý do; tệp vẫn giữ trong **kho tệp** (QT-19). Ghi 1 dòng Xóa trên liên kết tệp (QT-35). | BT-2027-00012 còn 1 tệp; 8 dòng nhật ký |
| 7 | 08:20, mở bút toán nháp BT-2027-00013, tải lại HD-0001234.pdf. | **Mã kiểm tra tệp** trùng tệp ở bước 4, hệ thống hiện cảnh báo (QT-16). Kế toán trưởng chọn "Dùng tệp đã có". Hệ thống chỉ **gắn tệp** đã có, không lưu bản thứ hai (QT-17). Ghi 1 dòng Thêm trên liên kết tệp. | Tệp hóa đơn gắn với 2 bút toán; 9 dòng nhật ký |
| 8 | 08:30, **ghi sổ** BT-2027-00012 | FIN-13 FIN_But toan va so cai kiểm tra bút toán có **tệp gốc** (QT-20), rồi ghi sổ. Ghi dòng Ghi sổ. | 10 dòng nhật ký |
| 9 | 08:35, thử **gỡ tệp** hóa đơn khỏi BT-2027-00012. | Bút toán đã ghi sổ, không còn sửa được (QT-18). | Bị chặn: "Chứng từ không còn sửa được nên không đổi được tệp đính kèm. Hãy bỏ ghi sổ chứng từ trước nếu cần đổi tệp". Không có dòng nhật ký mới (QT-03) |
| 10 | 15/01/2027, Kế toán trưởng mở **nhật ký truy cập**, lọc ngày 06/01/2027. | Hiện 10 dòng. Chọn thêm công ty Hoàn Long thì còn 8 dòng. 2 dòng ở bước 1 và 2 là Dùng chung (QT-07, QT-10). | Danh sách 8 dòng của Hoàn Long |
| 11 | Mở dòng Sửa DT00125 | Hiện bảng so sánh: Số ngày được nợ mặc định, trước 30, sau 45. | Biết ai sửa, lúc nào, từ giá trị nào sang giá trị nào |
| 12 | Bấm "Xuất Excel" với bộ lọc ở bước 10. | Tạo tệp gồm đúng 8 dòng đang lọc (QT-13). Ghi 1 dòng Xuất vào nhật ký ngày 15/01/2027, giá trị sau là bộ lọc và số dòng 8 (QT-41). | Tệp Excel 8 dòng; nhật ký ngày 06/01/2027 vẫn 10 dòng |
| 13 | Mở dòng quản trị viên gán vai trò Xem báo cáo cho trưởng bộ phận kinh doanh ngày 07/01/2027. Cột **Phân hệ** của dòng là FIN-01 FIN_Quan tri va phan quyen. | Kế toán trưởng không có quyền Xem ở dòng FIN-01 của bảng phân quyền. Màn hình hiện thời điểm, người **thao tác**, thao tác, đối tượng. Màn hình không hiện giá trị trước, giá trị sau (QT-11). | "Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp" |
| 14 | 20/01/2027, Kế toán trưởng thử hủy HD-0001234.pdf ở màn hình "Kho tệp" | Chưa qua hạn lưu trữ (QT-23). | Bị chặn: "Tệp phải lưu trữ đến hết ngày 31/12/2037 nên chưa được hủy. Hãy hủy từ ngày 01/01/2038" |
| 15 | 21/01/2027 09:00, Kế toán trưởng cần bổ sung phụ lục hợp đồng thuê vào BT-2027-00012. Kế toán trưởng chọn "**Bỏ ghi sổ**", nhập lý do "Bổ sung phụ lục hợp đồng thuê". | FIN-13 kiểm tra đủ điều kiện và lưu bản chụp bút toán. FIN-21 FIN_Nhat ky va kiem toan ghi dòng **Bỏ ghi sổ**: giá trị trước là Đã ghi sổ, giá trị sau là Nháp (QT-05, QT-32). | BT-2027-00012 về nháp, giữ nguyên số, lại là **chứng từ còn sửa được** (QT-18). Bút toán đã có số nên từ giờ gỡ tệp phải nhập lý do (QT-19). Nhật ký ngày 21/01/2027 có 1 dòng của Hoàn Long |
| 16 | 09:05, sửa diễn giải của BT-2027-00012 thành "Thuê văn phòng tháng 1/2027 theo phụ lục 01". Sau đó tải thêm tệp PhuLuc-01-ThueVP.pdf, loại hồ sơ Hợp đồng. | Ghi dòng Sửa có giá trị trước, giá trị sau của diễn giải. Lưu tệp, gắn với bút toán, ghi 2 dòng nhật ký cùng mã truy vết (QT-02, QT-18). | BT-2027-00012 có 2 tệp; nhật ký ngày 21/01/2027 có 4 dòng của Hoàn Long |
| 17 | 09:10, bấm "Ghi sổ lại" | FIN-13 kiểm tra bút toán có tệp gốc chưa gỡ (QT-20), rồi ghi sổ lại với số cũ. FIN-21 ghi một dòng Ghi sổ mới; dòng Ghi sổ ngày 06/01/2027 giữ nguyên (QT-06, QT-32). | Nhật ký ngày 21/01/2027 có 5 dòng của Hoàn Long. **Lịch sử thay đổi** của BT-2027-00012 có 9 mốc |
| 18 | 22/01/2027, Kế toán trưởng mở phần "Tệp đính kèm" của bút toán số dư đầu kỳ BT-2027-00001. | Hiện 1 tệp SoDuDauKy-2027-HoanLong.xlsx, loại hồ sơ "Bảng tính căn cứ", người tải lên "Hệ thống". Không có nút "Gỡ" (QT-31). | Xem và tải được bảng tính căn cứ. Kế toán không phải tải tệp nào lên cho Phiếu kế toán này. Điều kiện bắt buộc đính kèm của loại chứng từ đã được đáp ứng (QT-20) |
| 19 | 01/02/2027, hệ thống lập báo cáo ngoại lệ tháng 01/2027 của Hoàn Long. | Mục Sổ có yêu cầu xác nhận đợt số dư đầu kỳ ngày 05/01/2027 và lần bỏ ghi sổ BT-2027-00012 ngày 21/01/2027. Hệ thống gửi thông báo kiểm soát cho Tổng giám đốc Hoàn Long (QT-39.5). | Báo cáo ở trạng thái Chưa xác nhận đã xem |
| 20 | 03/02/2027, Tổng giám đốc Hoàn Long mở báo cáo, ghi chú "Giải trình lần bỏ ghi sổ BT-2027-00012", bấm "Xác nhận đã xem". | Ghi người xác nhận, thời điểm, ghi chú. Ghi 1 dòng Sửa trên báo cáo (QT-39.6). Gửi Kế toán trưởng tin Lark "Tổng giám đốc có ghi chú trên báo cáo tháng 01/2027 của Hoàn Long. Hãy mở Finny để xem" (QT-39.7). | Hiện "Đã xác nhận đã xem báo cáo ngoại lệ tháng 01/2027". Từ lúc này kỳ 01/2027 của Hoàn Long đủ điều kiện về báo cáo ngoại lệ để khóa kỳ. Kỳ 02/2027 chỉ khóa được sau khi báo cáo tháng 02/2027 được xác nhận (QT-40) |

Sau bước 9, nhật ký ngày 06/01/2027 có 10 dòng: 8 dòng của Hoàn Long (bước 3 đến 8) và 2 dòng Dùng chung (bước 1 và 2). Trong ngày này kho tệp nhận 2 tệp. Tệp hóa đơn gắn với BT-2027-00012 và BT-2027-00013. Tệp hợp đồng không còn gắn **bản ghi** nào nhưng vẫn được giữ.

Sau bước 17, nhật ký ngày 21/01/2027 có 5 dòng của Hoàn Long: Bỏ ghi sổ, Sửa, thêm tệp, gắn tệp, Ghi sổ. Các con số ở bước 15 đến 17 chỉ đếm dòng của Hoàn Long. Dòng Đăng nhập của Kế toán trưởng ngày 21/01/2027 là dòng Dùng chung, không tính vào đây. Không dòng nào của ngày 06/01/2027 bị sửa hay xóa. Lịch sử thay đổi của BT-2027-00012 gồm 9 mốc, từ dưới lên: Thêm, gắn tệp hóa đơn, gắn tệp hợp đồng, gỡ tệp hợp đồng, Ghi sổ, Bỏ ghi sổ, Sửa, gắn tệp phụ lục, Ghi sổ.


## 6. Yêu cầu phi chức năng

| STT | Yêu cầu |
| ---: | --- |
| 1 | Thời gian theo giờ Việt Nam (UTC+7). Quy định này áp dụng cả cho thời điểm của **dòng nhật ký**, mốc ngày đầu tháng của báo cáo ngoại lệ và mốc 01/01 của việc xóa theo hạn lưu. |
| 2 | Ngày dạng dd/mm/yyyy; ngày giờ dạng dd/mm/yyyy hh:mm hoặc hh:mm:ss. Số dùng dấu chấm phân cách nghìn và dấu phẩy thập phân; số tiền bằng đồng Việt Nam. |
| 3 | Chạy trên máy tính, trình duyệt Chrome, Edge, Safari bản mới. |
| 4 | Tệp nhập dữ liệu giới hạn 5.000 dòng hoặc 5 MB. FIN-21 FIN_Nhat ky va kiem toan không có chức năng nhập tệp. **Tệp đính kèm** tối đa 20 MB một tệp, như các ô tệp ở FIN-01 FIN_Quan tri va phan quyen, FIN-02 FIN_Danh muc ke toan (4.5 ngoại lệ 3a). |
| 5 | Việc chạy theo lịch bị lỡ thì chạy bù ngay khi hệ thống chạy lại. Các việc đó là kiểm tra khóa chống sửa nhật ký hằng đêm, email mã kiểm tra cuối ngày, lập báo cáo ngoại lệ, nhắc lại, xóa theo hạn lưu. Các việc này chạy trên cùng bộ chạy việc theo lịch của FIN-01 mục 6 dòng 5. Việc hỏng thì người giữ vai trò Quản trị tại Hoàn Long nhận email và tin Lark trong 1 giờ. Lần hỏng vào báo cáo ngoại lệ của Hoàn Long (FIN-01 QT-46.3 d). |
| 6 | Dòng nhật ký được ghi trong cùng giao dịch với **thao tác** (QT-03). Màn hình **nhật ký truy cập** lọc trên khoảng 7 ngày mặc định và phân trang 50 dòng. |
| 7 | Màn hình danh sách hiện "Đang tải…" trong lúc chờ dữ liệu. Tải tệp lên hiện thanh tiến độ của từng tệp. Mất kết nối giữa chừng thì hiện "Mất kết nối. Hãy kiểm tra mạng rồi thử lại" và không lưu gì, kể cả tệp đang tải dở. |
