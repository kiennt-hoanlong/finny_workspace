# FIN-13 Bút toán và sổ cái: ví dụ xuyên suốt và yêu cầu phi chức năng

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 5. Ví dụ xuyên suốt

Bối cảnh của ví dụ:

- Mindra có phát sinh đầu tiên ở kỳ 07/2025, đó là kỳ đầu tiên. Số dư đầu kỳ của kỳ đầu tiên bằng 0; chứng từ từ 07/2025 tới hết 2026 đã nhập bù vào Finny (QT-33), lương nhập bù theo 4.16, các khoản lương đã chi và bảo hiểm, thuế đã nộp nên 334, 3382, 3383, 3384, 3386, 3335 không còn số dư ở 01/2027. Ví dụ bắt đầu từ kỳ 01/2027, đang mở. Kỳ 12/2026 đã khóa; số dư cuối kỳ 12/2026 tự thành số dư đầu kỳ 01/2027 (QT-33).
- Kế toán trưởng giữ cả **vai trò** Kế toán và **Kế toán trưởng** tại Mindra. Người này đã được khai là kế toán trưởng của Mindra ở FIN-01 FIN_Quan tri va phan quyen.
- Giám đốc Mindra giữ vai trò Tổng giám đốc tại Mindra. Mindra không có thủ quỹ; Kế toán trưởng giữ quỹ tiền mặt.
- **Loại chứng từ** "Phiếu kế toán" được khai "Cần đính kèm tệp gốc": thiếu tệp thì vẫn ghi sổ, bút toán hiện nhãn "Thiếu tệp".
- Mindra chưa chọn **quy tắc đánh số chứng từ** riêng. Vì vậy **Phiếu kế toán** dùng gợi ý mặc định: tiền tố PKT, năm, số thứ tự 5 chữ số, đánh lại theo năm (QT-10).
- **Đối tác** dùng trong ví dụ: DT00001 Hoàn Long (công ty trong nhóm), DT00125 Công ty TNHH Vật tư Minh An. Ngoài ra có DT00140 Công ty CP Giáo dục Sao Việt, DT00150 Công ty CP Tòa nhà Sông Hồng.
- Để gọn, ví dụ dùng **tài khoản** cấp 1 cho 111, 112, 211, 214. Thực tế kế toán chọn **tài khoản chi tiết nhất** (QT-14b).
- Mindra không phải công ty cổ phần nên ghi vốn góp thẳng vào 4111.

Số dư chuyển sang đầu kỳ 01/2027 của Mindra (tự chuyển khi khóa kỳ 12/2026, không có bút toán):

| Tài khoản | Đối tượng, nguồn tiền | Dư Nợ | Dư Có |
| --- | --- | ---: | ---: |
| 111 | **Nguồn tiền**: Quỹ tiền mặt Mindra | 50.000.000 | |
| 112 | Nguồn tiền: Vietcombank Mindra | 800.000.000 | |
| 131 | DT00140 Sao Việt | 220.000.000 | |
| 141 | Nhân viên NV012 Trưởng bộ phận QC (Mindra) | 10.000.000 | |
| 211 | | 300.000.000 | |
| 214 | | | 60.000.000 |
| 331 | DT00125 Minh An | | 120.000.000 |
| 4111 | DT00001 Hoàn Long | | 1.000.000.000 |
| 4211 | Lợi nhuận chưa phân phối, đã gồm lãi năm 2026 chuyển từ 4212, đã ghi bằng bút toán lập tay ngày 01/01/2027 (QT-33 c) | | 200.000.000 |

| # | Sự kiện | Xử lý của hệ thống | Kết quả sau bước |
| ---: | --- | --- | --- |
| 1 | 12/01: Kế toán trưởng, đang ở công ty Mindra, bấm "Thêm bút toán". Kế toán trưởng gõ **diễn giải** "Thuê văn phòng tháng 1". | Loại chứng từ mặc định "Phiếu kế toán", số dự kiến PKT-2027-00001. Chưa có lịch sử. **Nghiệp vụ mẫu** có từ khóa "thuê văn phòng" khớp (QT-41, QT-42). | Gợi ý **Nợ** 6427 / **Có** 331, Kế toán trưởng chọn dùng |
| 2 | Kế toán trưởng nhập Nợ 6427: 30.000.000, Nợ 133: 3.000.000, Có 331 (DT00150): 30.000.000. Kế toán trưởng bấm "Lưu nháp". | Tổng Nợ 33.000.000, tổng Có 30.000.000 (QT-03). | Bị chặn: "Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng". Kế toán trưởng sửa Có 331 thành 33.000.000, lưu được bút toán Nháp |
| 3 | Kế toán trưởng bấm "Ghi sổ" khi chưa đính kèm tệp. | Loại chứng từ cần đính kèm nhưng không chặn (QT-11). Người lập cũng là người ghi sổ (QT-17). Hệ thống cấp số BT-2027-00001, số chứng từ PKT-2027-00001, lưu **mã kiểm tra bút toán** và cập nhật số dư ngay (QT-08, QT-10, QT-31, QT-32). | Ghi sổ được; bút toán mang nhãn "Thiếu tệp" và có dòng trong báo cáo ngoại lệ tháng 01/2027. 331 Sông Hồng dư Có 33.000.000; 6427 phát sinh Nợ 30.000.000; 133 phát sinh Nợ 3.000.000 |
| 4 | Kế toán trưởng gắn tệp hợp đồng thuê vào BT-2027-00001, lý do "Bổ sung hợp đồng thuê". | Bút toán đã ghi sổ, kỳ chưa khóa: Kế toán trưởng có quyền Sửa, hủy bút toán đã ghi sổ và có lý do (QT-11 f). Gắn tệp không phải sửa bút toán: số bút toán, số dư và mã kiểm tra không đổi (QT-31 e). Hệ thống ghi nhật ký truy cập. | Nhãn "Thiếu tệp" mất. Số dư như bước 3 |
| 5 | 15/01: Kế toán trưởng ghi sổ bút toán trả nợ Minh An. Bút toán ghi Nợ 331 (DT00125) 20.000.000 / Có 112 (Vietcombank Mindra) 20.000.000, đính kèm ủy nhiệm chi. | Bút toán có dòng vào tài khoản nhạy cảm nên cần tệp; tệp đã có nên không có nhãn Thiếu tệp (QT-68 a). Hệ thống cấp số BT-2027-00002, số chứng từ PKT-2027-00002. | 331 Minh An dư Có 100.000.000; 112 dư Nợ 780.000.000. Không có thông báo kiểm soát, vì không còn mức báo |
| 6 | 18/01: phát hiện ủy nhiệm chi thực tế là 25.000.000. Kỳ 01/2027 chưa khóa nên Kế toán trưởng bấm "Sửa" thẳng trên BT-2027-00002, sửa hai dòng thành 25.000.000, lý do "Nhập sai số tiền ủy nhiệm chi". | Bút toán Đã ghi sổ, kỳ đang mở, có quyền Ghi sổ, có lý do (QT-25). Hệ thống lưu bản trước và bản sau vào nhật ký, giữ số BT-2027-00002 và PKT-2027-00002, cộng lại số dư theo nội dung mới, tính lại mã kiểm tra bút toán (QT-19, QT-27, QT-31). Không gửi thông báo kiểm soát (QT-71). | 331 Minh An dư Có 95.000.000; 112 dư Nợ 775.000.000. Bút toán vẫn Đã ghi sổ, không có bút toán đảo |
| 7 | 20/01: hóa đơn thuê thực tế là 32.000.000 cộng thuế 3.200.000. Kế toán trưởng sửa thẳng BT-2027-00001: Nợ 6427 32.000.000, Nợ 133 3.200.000, Có 331 (DT00150) 35.200.000, lý do "Hóa đơn thực tế 35.200.000", đính kèm hóa đơn. | Như bước 6. Không lập bút toán chênh lệch. | 331 Sông Hồng dư Có 35.200.000. Lịch sử sửa của BT-2027-00001 có một dòng, bản trước 33.000.000 |
| 8 | 22/01: Kế toán trưởng ghi sổ bút toán mua văn phòng phẩm bằng tiền mặt. Bút toán ghi Nợ 6423: 4.000.000 / Có 111 (Quỹ tiền mặt Mindra): 4.000.000, đính kèm hóa đơn bán lẻ. | 111 là tài khoản nhạy cảm nên cần tệp; tệp đã có nên không có nhãn Thiếu tệp (QT-68 a). Hệ thống cấp số BT-2027-00003, số chứng từ PKT-2027-00003. | 111 dư Nợ 46.000.000 |
| 9 | 25/01: phát hiện khoản mua này không phải chi phí của công ty. Kế toán trưởng bấm "Hủy bút toán" trên BT-2027-00003, lý do "Ghi nhầm khoản chi cá nhân". | Hệ thống chuyển bút toán sang Đã hủy, giữ số BT-2027-00003, trừ lại số dư (QT-28). Không gửi thông báo kiểm soát (QT-71). Không lập bút toán đảo vì không có quy định bắt buộc phải đảo (QT-21). | 111 dư Nợ 50.000.000. Bút toán hiện ở bảng kê bút toán đã hủy |
| 10 | Kế toán trưởng thử xóa BT-2027-00003 | Bút toán đã cấp số không xóa được (QT-19, QT-20) | Không có nút "Xóa" |
| 11 | Đêm 25/01: hệ thống **đối soát số dư** của Mindra. | Hệ thống tính lại số dư từ **dòng bút toán**, so với số đang lưu (QT-55). | Lượt Xong, 0 dòng lệch, không gửi thông báo |
| 12 | 26/01: Giám đốc Mindra mở **bảng cân đối số phát sinh**. Giám đốc Mindra bấm vào dư Có cuối kỳ của 331 là 130.200.000. | Hệ thống mở **sổ cái** 331 kỳ 01/2027. Giám đốc Mindra lọc theo đối tác Sông Hồng để có **sổ chi tiết**, rồi bấm dòng BT-2027-00001 (QT-40). | Sổ chi tiết Sông Hồng dư Có cuối kỳ 35.200.000. Mở BT-2027-00001 xem được lịch sử sửa |
| 13 | 02/02: Kế toán trưởng **khóa kỳ** 01/2027 ở FIN-02 FIN_Danh muc ke toan. | Hệ thống chạy ngay một **lượt đối soát** loại Khóa kỳ: Xong, 0 dòng lệch (QT-55, QT-67 b). Kỳ thỏa các điều kiện khóa kỳ của FIN-02 QT-66, trong đó không còn bút toán Nháp và số dư khớp (QT-67). Ngày 01/02/2027 Giám đốc Mindra đã xác nhận đã xem báo cáo ngoại lệ tháng 01/2027 (FIN-21 QT-40). Hệ thống tính **mã kiểm tra sổ của kỳ** và gửi cho Giám đốc Mindra (QT-31 b). | Kỳ 01/2027 đã khóa. Từ lúc này muốn sửa bút toán của kỳ phải mở lại kỳ (QT-02 c) |

Bảng cân đối số phát sinh kỳ 01/2027 của Mindra sau bước 12:

| Tài khoản | Dư Nợ đầu kỳ | Dư Có đầu kỳ | Phát sinh Nợ | Phát sinh Có | Dư Nợ cuối kỳ | Dư Có cuối kỳ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 111 | 50.000.000 | | | | 50.000.000 | |
| 112 | 800.000.000 | | | 25.000.000 | 775.000.000 | |
| 131 | 220.000.000 | | | | 220.000.000 | |
| 133 | | | 3.200.000 | | 3.200.000 | |
| 141 | 10.000.000 | | | | 10.000.000 | |
| 211 | 300.000.000 | | | | 300.000.000 | |
| 214 | | 60.000.000 | | | | 60.000.000 |
| 331 | | 120.000.000 | 25.000.000 | 35.200.000 | | 130.200.000 |
| 4111 | | 1.000.000.000 | | | | 1.000.000.000 |
| 4211 | | 200.000.000 | | | | 200.000.000 |
| 642 | | | 32.000.000 | | 32.000.000 | |
| **Tổng cộng** | **1.380.000.000** | **1.380.000.000** | **60.200.000** | **60.200.000** | **1.390.200.000** | **1.390.200.000** |

Ba cặp tổng đều bằng nhau.

Số bút toán của Mindra trong tháng chạy liền từ 00001 đến 00003, không bỏ số. BT-2027-00003 Đã hủy vẫn giữ số và không tính vào số dư (QT-08).

Dòng tiền của kỳ 01/2027 sau bước 12 (QT-78):

- BT-2027-00002: tiền ra 25.000.000, đối ứng 331, chỉ tiêu 02. Lần sửa ở bước 6 gắn lại cùng chỉ tiêu.
- BT-2027-00003 đã hủy nên không có dòng tiền.

B03 tháng 01/2027 của Mindra vì vậy có chỉ tiêu 02 là (25.000.000), tiền cuối kỳ 825.000.000, khớp tổng dư Nợ cuối kỳ của 111 và 112.

Ba bút toán đều có **chứng từ** là Phiếu kế toán, số chạy liền từ PKT-2027-00001 đến PKT-2027-00003, do Kế toán trưởng lập kèm **chứng từ gốc**. Sang năm 2028, Phiếu kế toán đầu tiên của Mindra là PKT-2028-00001 vì dãy số đánh lại theo năm (QT-10).
## 6. Yêu cầu phi chức năng

| STT | Yêu cầu |
| ---: | --- |
| 1 | Mọi thời điểm hiện trên màn hình dùng giờ Việt Nam (UTC+7). Giờ này cũng áp dụng cho **ngày hạch toán**, **ngày chứng từ**, lịch chạy đối soát. |
| 2 | Ngày hiện dạng dd/mm/yyyy. Số dùng dấu chấm phân cách nghìn và dấu phẩy thập phân, ví dụ 25.400.000 và 1.000,00. Số tiền theo **đồng tiền hạch toán** là đồng Việt Nam, làm tròn tới đồng. **Nguyên tệ** có hai chữ số thập phân. **Tỷ giá** có tối đa sáu chữ số thập phân. |
| 3 | Chạy trên máy tính, trình duyệt Chrome, Edge, Safari bản mới. |
| 4 | Tệp Excel số dư đầu kỳ (đã bỏ theo quyết định họp 10/12/2026). |
| 5 | Việc chạy theo lịch lúc 23:00 gồm **đối soát số dư** và so mã kiểm tra hằng đêm. Nếu việc này bị lỡ, ví dụ do máy dừng, hệ thống chạy bù ngay khi chạy lại được. Mỗi **pháp nhân** chạy một lượt. Công ty ngừng hoạt động vẫn chạy. Việc 23:00 là một việc chạy nền theo FIN-01 mục 1. Lượt chạy hỏng thì báo như 4.13 ngoại lệ 2a. |
| 6 | **Ghi sổ**, sửa bút toán đã ghi sổ, ghi đảo, hủy, tính lại **số dư**: mỗi việc là một giao dịch trọn vẹn. Lỗi giữa chừng thì không thay đổi nào được lưu (QT-32). |
| 7 | Danh sách dài phân trang 50 dòng. Bấm tiêu đề cột để sắp xếp, trừ sổ giữ thứ tự theo QT-38. Đang tải và mất kết nối theo FIN-01 mục 6 dòng 17. Màu nút theo FIN-01 mục 6 dòng 18: nút "Xóa", "Hủy bút toán" tô đỏ. |
| 8 | Bàn phím trên biểu mẫu bút toán: Tab sang ô kế, Enter ở ô cuối của dòng cuối thì thêm dòng, Esc đóng hộp thoại không lưu. |
| 9 | Trang Nạp số liệu ban đầu đã bỏ (đã bỏ theo quyết định họp 10/12/2026). |
