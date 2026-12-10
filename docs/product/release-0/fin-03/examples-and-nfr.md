# FIN-03 Danh bạ đối tác: ví dụ xuyên suốt và yêu cầu phi chức năng

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 5. Ví dụ xuyên suốt

Bối cảnh: nhóm có hai công ty (**pháp nhân**) là Hoàn Long và Mindra. Ngày 05/01/2027, **Kế toán trưởng** làm việc ở Hoàn Long, nhập một tệp đối tác lấy từ **MISA** vào Finny. Trước đó danh bạ đã có **đối tác** DT00125 Công ty TNHH Vật tư Minh An. Đối tác này có **mã số thuế** 0101234567, là **nhà cung cấp**, **số ngày được nợ** phải trả mặc định 30. Tệp Excel ghi mã đang dùng bên MISA ở các dòng có mã.

| # | Sự kiện | Xử lý của hệ thống | Kết quả sau bước |
| ---: | --- | --- | --- |
| 1 | Kế toán trưởng nhập tệp Excel 5 dòng | Đọc từng dòng (QT-15) | **Lượt nhập** Đang xử lý |
| 2 | Dòng 1: ô mã để trống, Công ty CP In Hoa Sen, đủ dữ liệu | Tạo mới, tự cấp mã lúc tạo. Số lớn nhất là 125 nên mã mới là DT00126 (QT-02, QT-16) | Đã nhập. Danh sách tự cấp mã có dòng "Dòng 1: Công ty CP In Hoa Sen, mã mới DT00126" |
| 3 | Dòng 2: DT00127, Nguyễn Văn Bình, cá nhân, không mã số thuế, **số giấy tờ** 001085012345 | Giữ nguyên mã MISA (QT-16). Cá nhân không bắt buộc mã số thuế (QT-04). Số giấy tờ được lưu để làm dấu hiệu **gợi ý trùng** (QT-21) | Đã nhập |
| 4 | Dòng 3: DT00128, tổ chức, để trống tên | Thiếu trường bắt buộc | Lỗi: "Chưa nhập Tên đối tác. Hãy nhập đủ các trường bắt buộc" |
| 5 | Dòng 4: DT00125, Minh An | Mã đã tồn tại (QT-16) | Bỏ qua: "Mã đối tác đã tồn tại" |
| 6 | Dòng 5: DT00131, Cty Minh An, mã số thuế 0101234567 | Mã mới. Có **gợi ý trùng** với DT00125 vì trùng mã số thuế (QT-16, QT-21) | Chờ chọn |
| 7 | Kết thúc lượt nhập | Tổng hợp | 5 dòng: 2 thành công, 1 lỗi, 1 bỏ qua, 1 chờ chọn |
| 8 | Kế toán trưởng mở thẻ "Dòng chờ chọn". Tưởng là chi nhánh khác, Kế toán trưởng chọn "Không phải, tạo mới" | Tạo DT00131. Người chọn là kế toán, nên cặp DT00131 với DT00125 thành **cặp đã ghi nhớ** (QT-22). Ba đối tác mới vào báo cáo ngoại lệ tháng 1/2027 của Hoàn Long (QT-29, QT-32) | Dòng 5 Đã nhập. Lượt nhập có 3 thành công, 0 chờ chọn |
| 9 | Kế toán trưởng chuyển sang Mindra, sửa thiết lập của DT00125 tại Mindra: số ngày được nợ phải trả 45 | Lưu **thiết lập theo pháp nhân** (QT-19) | Hoàn Long dùng 30 ngày (mặc định). Mindra dùng 45 ngày. Hóa đơn mua của DT00125 ở Mindra có **hạn thanh toán** điền sẵn là ngày hóa đơn cộng 45 ngày (QT-09) |
| 10 | Trước ngày 12/01/2027, Hoàn Long **ghi sổ** 4 **hóa đơn** mua hàng của nhà cung cấp DT00131, tổng 44.000.000 đ. Hoàn Long lập thêm 2 **phiếu chi** trả DT00131, còn ở nháp | **Chứng từ** ghi nhận đối tác DT00131 | DT00131 có 4 chứng từ đã ghi sổ, 2 chứng từ nháp |
| 11 | Kế toán trưởng thử xóa DT00131 | Đối tác đã có chứng từ (QT-12) | Bị chặn: "Đối tác đã phát sinh 6 chứng từ nên không xóa được. Hãy ngừng dùng đối tác này" |
| 12 | Lúc 10:00 ngày 12/01/2027, Kế toán trưởng nhận ra hai mã là một công ty. Kế toán trưởng tự bấm "Đề xuất gộp" DT00131 vào DT00125 rồi xác nhận. Hệ thống không tự đề xuất cặp này, vì đây là cặp đã ghi nhớ ở bước 8 | Tạo một **đề xuất gộp** mới (QT-23). Hai đối tác cùng mã số thuế, cùng không phải **Công ty trong nhóm**. Vì vậy không có cảnh báo đỏ, không bị chặn. Hệ thống chọn sẵn DT00125 làm **đối tác giữ lại** vì được tạo trước. Khi xác nhận: <br>- Chuyển 2 phiếu chi nháp; 4 hóa đơn đã ghi sổ giữ nguyên. <br>- Cộng **số dư chi tiết** sang DT00125. <br>- "Cty Minh An" thành **tên gọi khác** của DT00125. <br>- Tổng giám đốc Hoàn Long và Giám đốc Mindra mỗi người nhận một **thông báo kiểm soát** "Đã gộp DT00131 vào DT00125", không có số tiền (QT-13, QT-14, QT-32). <br>- Màn hình của Kế toán trưởng hiện "Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125"; Kế toán trưởng nhận một tin Lark cùng nội dung (QT-13.7 c) | DT00131 Đã gộp. Báo cáo **công nợ** hiện 4 hóa đơn đã ghi sổ dưới DT00125. 2 phiếu chi nháp nay mang đối tác DT00125 |
| 13 | Kế toán trưởng lập **bút toán** mới, gõ "cty minh an" ở ô Đối tác | Tìm theo tên gọi khác. Đối tác Đã gộp không hiện trong ô chọn | Chỉ hiện DT00125 |
| 14 | Kế toán trưởng chuyển về làm việc ở Hoàn Long. Kế toán trưởng gửi **yêu cầu đổi mã** DT00126 thành DT00200, lý do "Khớp mã bên MISA" | Tạo yêu cầu Chờ duyệt thuộc Hoàn Long (QT-24.2). Người gửi giữ **vai trò** Kế toán trưởng nên bỏ bước kế toán trưởng. Mã chưa đổi (QT-24.3) | Trang chi tiết DT00126 hiện "Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt" |
| 15 | Tổng giám đốc Hoàn Long, đang làm việc ở Hoàn Long, duyệt bước **Tổng giám đốc** | Đổi mã; lưu DT00126 làm **mã cũ**. Tổng giám đốc Hoàn Long và Giám đốc Mindra mỗi người nhận một thông báo kiểm soát. Nhắc một lần (QT-25, QT-32): <br>- Màn hình của Tổng giám đốc Hoàn Long hiện "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200". <br>- Kế toán trưởng vừa là người gửi vừa là kế toán trưởng, nên chỉ nhận một tin Lark cùng nội dung | Công ty CP In Hoa Sen mang mã DT00200. Gõ "DT00126" vẫn ra DT00200, kèm dòng "DT00126 là mã cũ của đối tác này". Kế toán trưởng tự đổi mã bên MISA. Báo cáo ngoại lệ tháng 1/2027 của Hoàn Long có lần đổi mã; báo cáo tháng 2/2027 không có lại |

Ở bước 12, **tổng phát sinh** **tài khoản** 331 của Hoàn Long trong tháng 1 không đổi. Trên báo cáo công nợ, phần trước đây nằm ở DT00131 nay hiện dưới DT00125. Trong sổ, 4 **bút toán** đã ghi vẫn lưu mã DT00131. 2 phiếu chi nháp chưa vào sổ và báo cáo; khi được ghi sổ, chúng vào dưới DT00125.

Về việc xóa (QT-12): giả sử ngay sau bước 8, khi DT00131 chưa có chứng từ nào, Kế toán trưởng nhận ra đã tạo nhầm. Khi đó xóa được DT00131. Cặp đã ghi nhớ DT00131 với DT00125 không chặn xóa và bị xóa theo. Ở bước 11, việc xóa bị chặn vì DT00131 đã có 6 chứng từ, không phải vì cặp đã ghi nhớ. Sau bước 12, DT00125 không xóa được vì đã tham gia một lần gộp đã xác nhận. DT00131 Đã gộp nên không có nút Xóa.

Về **đồng bộ** (QT-16): một lượt đồng bộ đối tác chạy sau lần gộp lúc 10:00 ngày 12/01/2027 (FIN-04 FIN_Ket noi he thong, mục 5, bước 11 và 12). Lượt này nhận về một đối tác trùng mã số thuế với DT00125. Dòng đó thuộc một lượt nhập nguồn Đồng bộ, không có tệp. Dòng hiện ở thẻ "Dòng chờ chọn", cùng chỗ với dòng 5 của bước 6. Vì DT00131 đã gộp, dòng này được gợi ý DT00125, kèm ghi chú "khớp với DT00131 đã gộp vào đối tác này" (QT-21).

## 6. Yêu cầu phi chức năng

| Mục | Yêu cầu |
| --- | --- |
| Giờ và ngày | Giờ Việt Nam (UTC+7). Ngày hiện dạng dd/mm/yyyy, ví dụ 15/01/2027. |
| Số và tiền | Số dùng dấu chấm phân cách hàng nghìn và dấu phẩy thập phân, ví dụ 500.000.000 hoặc 92,50. Tiền là đồng Việt Nam. |
| Trình duyệt | Chrome, Edge, Safari bản mới, trên máy tính. |
| Tệp nhập | Mỗi tệp Excel tối đa 5.000 dòng hoặc 5 MB (4.6, 2b). |
| Việc chạy theo lịch | Rà **đề xuất gộp** hằng đêm lúc 01:00 (QT-23); kiểm tra và gửi lời nhắc duyệt đổi mã mỗi ngày lúc 08:00 (QT-24.4). Lần chạy bị lỡ, ví dụ vì hệ thống dừng, thì chạy bù ngay khi hệ thống chạy lại. Yêu cầu đổi mã của công ty đang ngừng hoạt động không được nhắc cho tới khi công ty hoạt động lại (QT-24.2 g). |
| Tìm kiếm | Tìm không phân biệt hoa thường và dấu tiếng Việt (4.1 bước 3). |
| Hai người sửa cùng lúc | Làm như FIN-01 FIN_Quan tri va phan quyen mục 6 dòng 7. Bản ghi đã bị người khác đổi kể từ lúc mình mở thì hệ thống không lưu gì và hiện "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang". Áp dụng cho: đối tác, tài khoản ngân hàng, thiết lập theo pháp nhân, đề xuất gộp, yêu cầu đổi mã, dòng chờ chọn. Hai người cùng xử lý một dòng chờ chọn hay cùng duyệt một bước thì người bấm sau nhận câu trên, không ghi hai lần. |
| Chờ máy chủ và mất mạng | Làm như FIN-01 mục 6 dòng 17. Hiện dấu chờ, khóa nút vừa bấm. Không kết nối được thì báo, giữ dữ liệu đã nhập. |
| Màu nút | Làm như FIN-01 mục 6 dòng 18. Ở FIN-03, nút màu đỏ gồm: Xóa đối tác, Xóa tài khoản ngân hàng, Xóa tên gọi khác, Xác nhận gộp, Từ chối yêu cầu đổi mã. Nút chính như Lưu, Duyệt dùng màu chính. |
| Bàn phím | Mọi ô và nút đi được bằng phím Tab theo thứ tự trên màn hình. Enter trong biểu mẫu bấm nút chính; Esc đóng hộp thoại như bấm "Hủy". |
