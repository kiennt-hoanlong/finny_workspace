# FIN-13 Bút toán và sổ cái: ví dụ xuyên suốt và yêu cầu phi chức năng

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 5. Ví dụ xuyên suốt

Bối cảnh của ví dụ:

- Mindra bắt đầu **ghi sổ** trên Finny từ 01/01/2027, kỳ 01/2027 đang mở. **Số dư** chốt ở MISA ngày 31/12/2026.
- Kế toán trưởng giữ cả **vai trò** Kế toán và **Kế toán trưởng** tại Mindra. Người này đã được khai là kế toán trưởng của Mindra ở FIN-01 FIN_Quan tri va phan quyen từ 02/01/2027.
- Giám đốc Mindra giữ vai trò Tổng giám đốc tại Mindra. Mindra không có thủ quỹ; Kế toán trưởng giữ quỹ tiền mặt.
- Lựa chọn "Cho phép bỏ ghi sổ" đang bật. "Soát xét bút toán lập tay" đang tắt vì Mindra chỉ có một người có quyền Ghi sổ (QT-17).
- **Loại chứng từ** "Phiếu kế toán" được khai bắt buộc đính kèm tệp gốc.
- Mindra chưa chọn **quy tắc đánh số chứng từ** riêng. Vì vậy **Phiếu kế toán** dùng gợi ý mặc định: tiền tố PKT, năm, số thứ tự 5 chữ số, đánh lại theo năm (QT-10).
- **Đối tác** dùng trong ví dụ: DT00001 Hoàn Long (công ty trong nhóm), DT00125 Công ty TNHH Vật tư Minh An. Ngoài ra có DT00140 Công ty CP Giáo dục Sao Việt, DT00150 Công ty CP Tòa nhà Sông Hồng.
- Để gọn, ví dụ dùng **tài khoản** cấp 1 cho 111, 112, 211, 214. Thực tế kế toán chọn **tài khoản chi tiết nhất** (QT-14b, QT-74.1).
- Mindra không phải công ty cổ phần nên ghi vốn góp thẳng vào 4111.

Tệp Excel **số dư đầu kỳ** của Mindra có 9 dòng, tài khoản ghi theo số hiệu MISA (QT-74.3):

| Dòng | Tài khoản | Đối tượng, nguồn tiền | Dư Nợ | Dư Có |
| ---: | --- | --- | ---: | ---: |
| 1 | 111 | **Nguồn tiền**: Quỹ tiền mặt Mindra | 50.000.000 | |
| 2 | 112 | Nguồn tiền: Vietcombank Mindra | 800.000.000 | |
| 3 | 131 | DT00140 Sao Việt | 220.000.000 | |
| 4 | 141 | Nhân viên NV012 Trưởng bộ phận QC (Mindra) | 10.000.000 | |
| 5 | 211 | | 300.000.000 | |
| 6 | 214 | | | 60.000.000 |
| 7 | 331 | DT00125 Minh An | | 120.000.000 |
| 8 | 4111 | DT00001 Hoàn Long | | 1.000.000.000 |
| 9 | 42I (gõ nhầm, đúng là 4212, lợi nhuận năm 2026) | | | 200.000.000 |

| # | Sự kiện | Xử lý của hệ thống | Kết quả sau bước |
| ---: | --- | --- | --- |
| 1 | 05/01: Kế toán trưởng tạo **đợt số dư đầu kỳ** năm 2027 của Mindra. Kế toán trưởng gắn tệp bảng cân đối tài khoản của MISA tại 31/12/2026, rồi tải tệp Excel 9 dòng. | Đợt ở trạng thái Đang nhập; **ngày chốt số dư** 31/12/2026 (QT-45). Hệ thống đọc từng dòng (QT-54). | **Lượt nhập** Đang xử lý |
| 2 | Dòng 1 đến 8 hợp lệ | Tạo 8 dòng số dư | Đã nhập |
| 3 | Dòng 9: tài khoản 42I | Không tìm thấy tài khoản | Lỗi: "Không tìm thấy tài khoản MISA 42I. Hãy sửa mã trong tệp" |
| 4 | Kết thúc lượt nhập | Tổng hợp | 9 dòng: 8 dòng Đã nhập, 1 dòng Lỗi. Tổng **dư Nợ** 1.380.000.000, tổng **dư Có** 1.180.000.000 |
| 5 | Kế toán trưởng bấm "Xác nhận số dư đầu kỳ". | Tổng dư Nợ khác tổng dư Có (QT-47 a). | Bị chặn: "Tổng dư Nợ và tổng dư Có chưa bằng nhau, lệch 200.000.000. Hãy sửa các dòng số dư" |
| 6 | Kế toán trưởng thêm bằng biểu mẫu dòng 4211, dư Có 200.000.000. Lý do: lợi nhuận năm 2026 sang năm 2027 là lợi nhuận năm trước (QT-74.2). Ở dòng 111, Kế toán trưởng gắn biên bản kiểm quỹ ngày 31/12/2026, số dư theo bằng chứng 50.000.000. Ở dòng 112, Kế toán trưởng gắn sao kê Vietcombank, số dư theo bằng chứng 800.000.000. | Hệ thống lưu dòng. Số dư theo bằng chứng khớp số dư của dòng (QT-47 g). | Tổng dư Nợ 1.380.000.000, tổng dư Có 1.380.000.000 |
| 7 | Kế toán trưởng bấm "Xác nhận số dư đầu kỳ". Cùng ngày, Giám đốc Mindra mở màn hình xác nhận ở FIN-21 FIN_Nhat ky va kiem toan. Giám đốc Mindra xem bảng số dư và các tệp bằng chứng, rồi bấm "Xác nhận". | Bước kế toán: đợt đủ điều kiện QT-47, **pháp nhân** đã khai kế toán trưởng (QT-65). Đợt sang Chờ Tổng giám đốc xác nhận (QT-72 a). <br>Bước Tổng giám đốc: hệ thống sinh **bút toán** số dư đầu kỳ ngày 01/01/2027. Hệ thống tự lập **Phiếu kế toán** PKT-2027-00001, **ngày chứng từ** 01/01/2027. **Diễn giải** là "Số dư đầu kỳ năm 2027, chuyển từ MISA theo số liệu chốt ngày 31/12/2026". Hệ thống gắn **bảng tính căn cứ** là bảng số dư đầu kỳ và tệp Excel đã nhập (QT-62). Hệ thống cấp số BT-2027-00001; người ghi sổ là Kế toán trưởng, người xác nhận là Giám đốc Mindra (QT-75). Số liệu được cộng vào số dư đầu kỳ (QT-49, QT-39). | Đợt Đã xác nhận. Kỳ 01/2027 có số dư đầu kỳ, **số phát sinh** bằng 0 |
| 8 | Cùng ngày, Kế toán trưởng gửi đợt số dư đầu kỳ của Hoàn Long. Tổng giám đốc Hoàn Long xác nhận. | **Số bút toán** và **số chứng từ** cấp riêng theo **pháp nhân** (QT-08, QT-10). | Bút toán của Hoàn Long cũng mang số BT-2027-00001 và Phiếu kế toán PKT-2027-00001, trên sổ Hoàn Long |
| 9 | 12/01: Kế toán trưởng, đang ở công ty Mindra, bấm "Thêm bút toán". Kế toán trưởng gõ **diễn giải** "Thuê văn phòng tháng 1". | Loại chứng từ mặc định "Phiếu kế toán", số dự kiến PKT-2027-00002. Chưa có lịch sử. **Nghiệp vụ mẫu** có từ khóa "thuê văn phòng" khớp (QT-41, QT-42). | Gợi ý **Nợ** 6427 / **Có** 331, Kế toán trưởng chọn |
| 10 | Kế toán trưởng nhập Nợ 6427: 30.000.000, Nợ 133: 3.000.000, Có 331 (DT00150): 30.000.000. Kế toán trưởng bấm "Lưu nháp". | Tổng Nợ 33.000.000, tổng Có 30.000.000 (QT-03). | Bị chặn: "Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng". Kế toán trưởng sửa Có 331 thành 33.000.000, lưu được bút toán Nháp |
| 11 | Kế toán trưởng bấm "Ghi sổ" khi chưa đính kèm tệp. | Loại chứng từ bắt buộc đính kèm (QT-11). | Bị chặn: "Loại chứng từ Phiếu kế toán bắt buộc đính kèm tệp gốc. Hãy đính kèm tệp rồi ghi sổ" |
| 12 | Kế toán trưởng đính kèm hợp đồng thuê, bấm "Ghi sổ". | Người lập cũng là người ghi sổ. Việc này được phép vì "Soát xét bút toán lập tay" đang tắt (QT-17). Hệ thống cấp số BT-2027-00002, số chứng từ PKT-2027-00002. Hệ thống lưu **mã kiểm tra bút toán** và cập nhật số dư ngay (QT-08, QT-10, QT-31, QT-32). Dòng 331 là **tài khoản nhạy cảm**; 33.000.000 từ mức báo 20.000.000 trở lên. Vì vậy hệ thống gửi **thông báo kiểm soát** cho Giám đốc Mindra, không nêu số tiền (QT-68 c, QT-71). | 6427 phát sinh Nợ 30.000.000; 133 phát sinh Nợ 3.000.000; 331 Sông Hồng dư Có 33.000.000 |
| 13 | 15/01: Kế toán trưởng ghi sổ bút toán trả nợ Minh An. Bút toán ghi Nợ 331 (DT00125) 20.000.000 / Có 112 (Vietcombank Mindra) 20.000.000, đính kèm ủy nhiệm chi. | Bút toán có dòng vào tài khoản nhạy cảm nên bắt buộc tệp; tệp đã có (QT-68 a). Hệ thống cấp số BT-2027-00003, số chứng từ PKT-2027-00003. Tổng hai dòng nhạy cảm là 40.000.000, nên hệ thống gửi thông báo kiểm soát cho Giám đốc Mindra (QT-68 c). | 331 Minh An dư Có 100.000.000; 112 dư Nợ 780.000.000 |
| 14 | 18/01: phát hiện ủy nhiệm chi thực tế là 25.000.000. Kế toán trưởng bấm "Sửa, đảo hoặc hủy" trên BT-2027-00003. Hộp thoại "Chọn cách sửa" hiện hai cách, cả hai chọn được. Kế toán trưởng chọn cách B "Bỏ ghi sổ", lý do "Nhập sai số tiền ủy nhiệm chi". | Bút toán đủ điều kiện (QT-25). Hệ thống lưu **bản chụp**, đưa bút toán về Nháp, giữ số bút toán và số chứng từ. Hệ thống trừ lại số dư (QT-27) và gửi thông báo kiểm soát cho Giám đốc Mindra (QT-71). | 331 Minh An dư Có 120.000.000; 112 dư Nợ 800.000.000. Lịch sử bỏ ghi lần 1: Đang ở nháp |
| 15 | Kế toán trưởng sửa hai dòng thành 25.000.000, bấm "Ghi sổ lại". | Hệ thống giữ số BT-2027-00003 và PKT-2027-00003. Hệ thống cộng số dư theo nội dung mới và lưu mã kiểm tra bút toán mới (QT-28, QT-31). | 331 Minh An dư Có 95.000.000; 112 dư Nợ 775.000.000. Lịch sử lần 1: Đã ghi sổ lại |
| 16 | 20/01: hóa đơn thuê thực tế là 32.000.000 cộng thuế 3.200.000. Kế toán trưởng bấm "Sửa, đảo hoặc hủy" trên BT-2027-00002, chọn cách A "Ghi điều chỉnh", dạng "Điều chỉnh chênh lệch". Kế toán trưởng nhập số đúng, lý do "Hóa đơn thực tế 35.200.000", đính kèm hóa đơn. | Hệ thống tính phần chênh: Nợ 6427: 2.000.000, Nợ 133: 200.000, Có 331: 2.200.000. Hệ thống ghi sổ BT-2027-00004, số chứng từ PKT-2027-00004, trỏ về **bút toán gốc** (QT-22, QT-23). Bút toán được liệt kê trong báo cáo ngoại lệ tháng 01/2027 (QT-71 b). | 331 Sông Hồng dư Có 35.200.000. BT-2027-00002 vẫn Đã ghi sổ. Từ đây bấm "Sửa, đảo hoặc hủy" trên BT-2027-00002 thì cách B bị mờ. Lý do hiện ra: "Bút toán đã có bút toán điều chỉnh. Hãy sửa bằng ghi điều chỉnh" (QT-25 g) |
| 17 | 22/01: Kế toán trưởng ghi sổ bút toán mua văn phòng phẩm bằng tiền mặt. Bút toán ghi Nợ 6423: 4.000.000 / Có 111 (Quỹ tiền mặt Mindra): 4.000.000, đính kèm hóa đơn bán lẻ. | 111 là tài khoản nhạy cảm nên bắt buộc tệp; tệp đã có (QT-68 a). Số 4.000.000 dưới mức báo nên hệ thống không gửi thông báo. Hệ thống cấp số BT-2027-00005, số chứng từ PKT-2027-00005. | 111 dư Nợ 46.000.000 |
| 18 | 25/01: phát hiện khoản mua này không phải chi phí của công ty. Kế toán trưởng bấm "Sửa, đảo hoặc hủy" trên BT-2027-00005, chọn cách A "Ghi điều chỉnh", dạng "Đảo bút toán". Kế toán trưởng ghi lý do "Ghi nhầm khoản chi cá nhân", đính kèm biên bản xác nhận khoản chi cá nhân. | Hệ thống lập **bút toán đảo** Nợ 111: 4.000.000 / Có 6423: 4.000.000. Hệ thống cấp số BT-2027-00006, số chứng từ PKT-2027-00006 (QT-21). Trong cùng thao tác, thủ tục đảo chỉ đổi trạng thái của BT-2027-00005, không đổi nội dung và các dòng (QT-19). Hệ thống gửi thông báo kiểm soát cho Giám đốc Mindra (QT-71). | BT-2027-00005 chuyển Đã bị đảo, mã kiểm tra bút toán của nó giữ nguyên (QT-31); 111 dư Nợ 50.000.000 |
| 19 | Kế toán trưởng thử xóa BT-2027-00005 | Bút toán đã cấp số không xóa được (QT-19, QT-20) | Không có nút "Xóa" |
| 20 | Đêm 25/01: hệ thống **đối soát số dư** của Mindra. | Hệ thống tính lại số dư từ **dòng bút toán**, so với số đang lưu (QT-55). | Lượt Xong, 0 dòng lệch, không gửi thông báo |
| 21 | 26/01: Giám đốc Mindra mở **bảng cân đối số phát sinh**. Giám đốc Mindra bấm vào dư Có cuối kỳ của 331 là 130.200.000. | Hệ thống mở **sổ cái** 331 kỳ 01/2027. Giám đốc Mindra lọc theo đối tác Sông Hồng để có **sổ chi tiết**, rồi bấm dòng BT-2027-00002 (QT-40). | Sổ chi tiết Sông Hồng dư Có cuối kỳ 35.200.000. Mở BT-2027-00002 xem được hợp đồng thuê đính kèm |
| 22 | 27/01: phát hiện số dư đầu kỳ thiếu một hóa đơn 5.000.000 của Sao Việt. Dư Nợ 131 đúng là 225.000.000, dư Có 4211 đúng là 205.000.000. Kế toán trưởng mở đợt số dư đầu kỳ, bấm "Mở lại", lý do "Thiếu hóa đơn 5.000.000 của Sao Việt". | Hệ thống kiểm tra, thỏa cả ba điều sau. <br>- Người làm có **quyền Mở lại** trên FIN-13 FIN_But toan va so cai, ô nạp sẵn của vai trò Kế toán trưởng (QT-50 a). <br>- Kỳ 01/2027 đang mở. <br>- Năm 2027 chưa phát hành **báo cáo tài chính** (QT-50). <br>Hệ thống bỏ ghi BT-2027-00001 về Nháp, lưu bản chụp, giữ số bút toán và PKT-2027-00001. Hệ thống trừ lại số dư đầu kỳ và lưu lịch sử "Mở lại". **Nhật ký truy cập** ghi hành động Mở lại trên đợt (QT-60). Hệ thống gửi thông báo kiểm soát cho Giám đốc Mindra (QT-50 g). | Đợt Đã mở lại. Kỳ 01/2027 tạm chưa có số dư đầu kỳ. Lịch sử bỏ ghi lần 1 của BT-2027-00001: Đang ở nháp |
| 23 | Kế toán trưởng sửa dòng 131 thành 225.000.000, dòng 4211 thành 205.000.000, bấm "Xác nhận số dư đầu kỳ". Cùng ngày, Giám đốc Mindra xem bảng so số dư trước và sau trong Finny rồi bấm "Xác nhận". | Bước kế toán: tổng dư Nợ bằng tổng dư Có, cùng 1.385.000.000 (QT-47). Đợt sang Chờ Tổng giám đốc xác nhận. Hệ thống gửi thông báo kiểm soát nêu 2 dòng thay đổi kèm đường dẫn tới bảng so, không nêu số tiền (QT-71). Bảng so trong Finny ghi 131 DT00140 tăng 5.000.000, 4211 tăng 5.000.000. <br>Bước Tổng giám đốc: hệ thống ghi sổ lại chính BT-2027-00001 theo số liệu mới, không sinh bút toán thứ hai (QT-18, QT-50 e). Hệ thống gắn thêm bảng số dư đầu kỳ mới và tính lại số dư. | Đợt Đã xác nhận. 131 dư Nợ đầu kỳ 225.000.000; 4211 dư Có đầu kỳ 205.000.000. Lịch sử bỏ ghi lần 1: Đã ghi sổ lại |
| 24 | 02/02: Kế toán trưởng **khóa kỳ** 01/2027 ở FIN-02 FIN_Danh muc ke toan. | Hệ thống chạy ngay một **lượt đối soát** loại Khóa kỳ: Xong, 0 dòng lệch (QT-55, QT-67 c). Kỳ thỏa cả bốn điều kiện khóa sau. <br>- Không còn bút toán Nháp. <br>- Không còn bút toán bỏ ghi dở dang. <br>- Đợt số dư đầu kỳ Đã xác nhận. <br>- Pháp nhân đã khai kế toán trưởng. <br>Điều kiện báo cáo ngoại lệ của kỳ không xét, vì 01/2027 là kỳ đầu tiên dùng Finny (FIN-02 QT-66 g). Hệ thống tính mã nối sáu bút toán của kỳ, theo thứ tự số bút toán, thành **mã kiểm tra sổ của kỳ**. Hệ thống gửi mã này cho Giám đốc Mindra trong thông báo kiểm soát (QT-31). | Kỳ 01/2027 Đã khóa. Dãy Phiếu kế toán năm 2027 chưa đóng vì 01/2027 chưa phải kỳ cuối năm (QT-10 g). Từ đây bấm "Sửa, đảo hoặc hủy" trên bút toán của kỳ 01/2027 thì cách B bị mờ. Lý do hiện ra: "Kỳ 01/2027 đã khóa. Hãy mở lại kỳ trước khi bỏ ghi sổ" |

Bảng cân đối số phát sinh kỳ 01/2027 của Mindra sau bước 20:

| Tài khoản | Dư Nợ đầu kỳ | Dư Có đầu kỳ | Phát sinh Nợ | Phát sinh Có | Dư Nợ cuối kỳ | Dư Có cuối kỳ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 111 | 50.000.000 | | 4.000.000 | 4.000.000 | 50.000.000 | |
| 112 | 800.000.000 | | | 25.000.000 | 775.000.000 | |
| 131 | 220.000.000 | | | | 220.000.000 | |
| 133 | | | 3.200.000 | | 3.200.000 | |
| 141 | 10.000.000 | | | | 10.000.000 | |
| 211 | 300.000.000 | | | | 300.000.000 | |
| 214 | | 60.000.000 | | | | 60.000.000 |
| 331 | | 120.000.000 | 25.000.000 | 35.200.000 | | 130.200.000 |
| 4111 | | 1.000.000.000 | | | | 1.000.000.000 |
| 4211 | | 200.000.000 | | | | 200.000.000 |
| 642 | | | 36.000.000 | 4.000.000 | 32.000.000 | |
| **Tổng cộng** | **1.380.000.000** | **1.380.000.000** | **68.200.000** | **68.200.000** | **1.390.200.000** | **1.390.200.000** |

Ba cặp tổng đều bằng nhau. Bút toán số dư đầu kỳ BT-2027-00001 chỉ nằm ở hai cột số dư đầu kỳ, không tính vào số phát sinh (QT-39).

Bút toán BT-2027-00005 và bút toán đảo BT-2027-00006 đều thể hiện trên sổ. Vì vậy tài khoản 111 và 642 có số phát sinh ở cả hai bên. Số dư vẫn trở về như trước khi ghi nhầm.

Số bút toán của Mindra trong tháng chạy liền từ 00001 đến 00006, không bỏ số. Điều này đúng dù có một lần **bỏ ghi sổ** rồi ghi lại (QT-08).

Sáu bút toán đều có **chứng từ** là Phiếu kế toán, số chạy liền từ PKT-2027-00001 đến PKT-2027-00006. Phiếu đầu do hệ thống tự lập cho bút toán số dư đầu kỳ. Năm phiếu sau do Kế toán trưởng lập kèm **chứng từ gốc**. Sang năm 2028, Phiếu kế toán đầu tiên của Mindra là PKT-2028-00001 vì dãy số đánh lại theo năm (QT-10).

Sau bước 23 (mở lại và xác nhận lại số dư đầu kỳ), số liệu thay đổi như sau:

- Dòng 131 có dư Nợ đầu kỳ và cuối kỳ là 225.000.000.
- Dòng 4211 có dư Có đầu kỳ và cuối kỳ là 205.000.000.
- Dòng tổng cộng thành 1.385.000.000 ở hai cột đầu kỳ và 1.395.200.000 ở hai cột cuối kỳ.
- Số phát sinh giữ nguyên 68.200.000.

Trên sổ vẫn chỉ có một bút toán số dư đầu kỳ BT-2027-00001. Nội dung trước khi mở lại xem được ở lịch sử bỏ ghi sổ của bút toán này.


## 6. Yêu cầu phi chức năng

| STT | Yêu cầu |
| ---: | --- |
| 1 | Mọi thời điểm hiện trên màn hình dùng giờ Việt Nam (UTC+7). Giờ này cũng áp dụng cho **ngày hạch toán**, **ngày chứng từ**, lịch chạy đối soát và số ngày ghi lùi. |
| 2 | Ngày hiện dạng dd/mm/yyyy. Số dùng dấu chấm phân cách nghìn và dấu phẩy thập phân, ví dụ 25.400.000 và 1.000,00. Số tiền theo **đồng tiền hạch toán** là đồng Việt Nam, làm tròn tới đồng. **Nguyên tệ** có hai chữ số thập phân. **Tỷ giá** có tối đa sáu chữ số thập phân. |
| 3 | Chạy trên máy tính, trình duyệt Chrome, Edge, Safari bản mới. |
| 4 | Tệp Excel nhập **số dư đầu kỳ** tối đa 5.000 dòng hoặc 5 MB (4.11 ngoại lệ 2b). |
| 5 | Việc chạy theo lịch lúc 23:00 gồm **đối soát số dư** và so mã kiểm tra hằng đêm. Nếu việc này bị lỡ, ví dụ do máy dừng, hệ thống chạy bù ngay khi chạy lại được. Mỗi **pháp nhân** chạy một lượt. Công ty ngừng hoạt động vẫn chạy. Việc 23:00 là một việc chạy nền theo FIN-01 mục 1. Lượt chạy hỏng thì báo như 4.13 ngoại lệ 2a. |
| 6 | **Ghi sổ**, đảo, **bỏ ghi sổ**, mở lại đợt, tính lại **số dư**: mỗi việc là một giao dịch trọn vẹn. Lỗi giữa chừng thì không thay đổi nào được lưu (QT-32). |
| 7 | Danh sách dài phân trang 50 dòng. Bấm tiêu đề cột để sắp xếp, trừ sổ giữ thứ tự theo QT-38. Đang tải và mất kết nối theo FIN-01 mục 6 dòng 17. Màu nút theo FIN-01 mục 6 dòng 18: nút "Xóa", "Xóa đợt", "Hủy bút toán", "Bỏ ghi sổ" tô đỏ. |
| 8 | Bàn phím trên biểu mẫu bút toán: Tab sang ô kế, Enter ở ô cuối của dòng cuối thì thêm dòng, Esc đóng hộp thoại không lưu. |
