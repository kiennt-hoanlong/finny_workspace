# FIN-02 UC 4.7 Khai báo quy chế và lựa chọn chính sách kế toán

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Khai báo quy chế và lựa chọn chính sách kế toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo quy chế và lựa chọn chính sách kế toán |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần lưu quy chế đã ký làm căn cứ. Kế toán trưởng chọn chính sách kế toán từng năm để hạch toán nhất quán. Kế toán trưởng cũng chỉnh tham số kiểm soát theo cách làm việc của công ty. Mọi lần nới lỏng đều có lý do và được báo cho Tổng giám đốc, Kế toán trưởng đứng tên. Tổng giám đốc tự chọn có cần mình xác nhận khi đổi ngưỡng, và bao lâu thì được nhắc lại. |
| Tác nhân | Người có **quyền** Tạo thêm quy chế. Người có quyền Sửa sửa quy chế. Người có quyền Xóa xóa quy chế. Người có **quyền Đổi chính sách** trên FIN-02 FIN_Danh muc ke toan tại công ty đổi lựa chọn chính sách và **tham số kiểm soát** (QT-63). Tổng giám đốc đổi **lựa chọn của Tổng giám đốc**, xác nhận tham số kiểm soát mới và nhận **thông báo kiểm soát**. |
| Mô tả ngắn | Người dùng lưu các **quy chế hạch toán kế toán** mà công ty đã ban hành. Người dùng chọn giá trị cho các điểm **chính sách kế toán** mà pháp luật cho doanh nghiệp tự chọn. Mỗi công ty, mỗi **năm tài chính** có giá trị riêng. Người dùng cũng đổi các **tham số kiểm soát** của công ty. Tổng giám đốc đổi hai **lựa chọn của Tổng giám đốc**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Tùy việc, người dùng có thêm một trong các điều sau tại công ty: <br>- Có quyền Xem: chỉ xem quy chế, tệp đã ký và các lựa chọn. <br>- Có quyền Tạo, Sửa hoặc Xóa quy chế trên FIN-02. <br>- Có quyền Đổi chính sách trên FIN-02. <br>- Giữ **vai trò** Tổng giám đốc, để đổi lựa chọn của Tổng giám đốc. Lựa chọn chính sách cần năm tài chính đã mở (4.3). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Chính sách kế toán". Các nút thêm, sửa, xóa quy chế và nút đổi lựa chọn, tham số chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-12, QT-34 đến QT-36, QT-45, QT-62, QT-63, QT-82 đến QT-85, QT-88 |
| Kết quả | Quy chế được lưu kèm tệp đã ký. Mỗi lựa chọn của năm có giá trị, **căn cứ pháp lý** và quy chế dẫn chiếu khi cần. Lựa chọn của Tổng giám đốc có hiệu lực ngay khi lưu. Tham số kiểm soát mới có hiệu lực khi Tổng giám đốc xác nhận. Nếu Tổng giám đốc đã tắt bước xác nhận, tham số mới có hiệu lực ngay khi lưu. |
| Kết quả khi thất bại | Giá trị cũ giữ nguyên, hệ thống không ghi nhật ký. Giá trị chờ Tổng giám đốc mà bị từ chối thì không bao giờ có hiệu lực. |

**Luồng chính (khai báo quy chế)**

1. Người dùng mở thẻ "Quy chế hạch toán" và chọn công ty. Hệ thống hiện danh sách quy chế: số văn bản, ngày ban hành, áp dụng từ, chủ đề, **tệp đính kèm**. Quy chế sắp theo ngày áp dụng, mới nhất ở trên. Người dùng lọc theo chủ đề; mặc định mọi chủ đề. Có thêm bộ lọc "Thiếu tệp" để thấy quy chế chưa có tệp bản đã ký. Công ty chưa có quy chế thì hiện "Hoàn Long chưa có quy chế hạch toán kế toán. Bấm Thêm quy chế để khai báo". Bấm số văn bản thì mở chi tiết quy chế: các trường Bảng 4.7a, tệp đã ký, các lựa chọn và tài khoản đang dẫn chiếu quy chế này, nút "Sửa", "Xóa" theo quyền.
2. Người dùng bấm "Thêm quy chế", nhập các trường theo Bảng 4.7a, đính kèm tệp văn bản đã ký, bấm "Lưu".
3. Hệ thống kiểm tra, lưu và ghi nhật ký. Hệ thống hiện "Đã lưu quy chế 01/2027/QC-HL", hộp thoại đóng, dòng quy chế được chọn sẵn (QT-93 a). Người có quyền Xóa bấm "Xóa" thì hệ thống hỏi "Xóa quy chế 01/2027/QC-HL? Thao tác này không hoàn tác được", xóa xong hiện "Đã xóa quy chế 01/2027/QC-HL". Quy chế đang được một lựa chọn chính sách dẫn chiếu thì khóa số văn bản, chủ đề và ngày áp dụng; vẫn sửa được nội dung và tệp, tệp cũ giữ nhãn Đã thay. Sửa quy chế đó được đưa vào báo cáo ngoại lệ (QT-85).

**Luồng khai báo lựa chọn chính sách**

1. Người dùng mở thẻ "Lựa chọn chính sách", chọn công ty và năm tài chính.
2. Hệ thống hiện các lựa chọn theo Bảng 4.7b: tên, giá trị đang chọn, căn cứ pháp lý, quy chế dẫn chiếu, đánh dấu đã khóa.
3. Năm chưa có lựa chọn nào thì hệ thống hiện giá trị đề xuất. Giá trị đề xuất là giá trị của năm liền trước, mang theo căn cứ pháp lý và quy chế dẫn chiếu của năm đó. Chưa có năm trước thì giá trị đề xuất là giá trị **nạp sẵn** theo luật. Cho tới khi có người bấm "Áp dụng cho năm", các **phân hệ** khác tạm dùng các giá trị đề xuất này. Người có quyền Đổi chính sách bấm "Áp dụng cho năm" thì hệ thống kiểm 5a, 5d rồi lưu các giá trị cho năm. Nút "Áp dụng cho năm" chỉ hiện khi năm chưa có lựa chọn nào được lưu; đã áp dụng thì nút ẩn, đổi từng lựa chọn bằng "Sửa". Áp dụng xong hệ thống hiện "Đã áp dụng lựa chọn chính sách năm 2027 cho Hoàn Long", màn hình ở lại thẻ Lựa chọn chính sách.
4. Người có quyền Đổi chính sách bấm "Sửa" ở một lựa chọn, chọn giá trị, bấm "Lưu" (QT-35, QT-63). Đổi sang giá trị khác giá trị nạp sẵn theo luật thì phải nhập lý do (QT-35 e).
5. Hệ thống kiểm tra theo các bước 5a đến 5e rồi lưu. Hệ thống ghi nhật ký với hành động Đổi chính sách, kèm giá trị trước và sau. Hệ thống đưa thay đổi vào báo cáo ngoại lệ của tháng (QT-85). Giá trị khác giá trị nạp sẵn theo luật còn gửi thông báo kiểm soát cho Tổng giám đốc (Bảng 3.1 dòng 24). Hệ thống hiện "Đã lưu lựa chọn Ngưỡng ghi nhận tài sản cố định", màn hình ở lại thẻ đang mở (QT-93 b).

**Luồng đổi tham số kiểm soát**

1. Ở thẻ "Lựa chọn chính sách", hệ thống hiện nhóm "Tham số kiểm soát" theo Bảng 4.7d. Mỗi dòng có tên tham số, **người phụ trách**, giá trị đang dùng, giá trị mới đang chờ (nếu có) và trạng thái.
2. Người có quyền Đổi chính sách bấm "Sửa" ở một tham số, nhập giá trị mới và lý do, bấm "Lưu".
3. Hệ thống kiểm tra theo bước 3a, 3b. Bước tiếp theo tùy lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" (QT-88):
   - Lựa chọn đang Bật: hệ thống lưu giá trị mới ở trạng thái Chờ xác nhận. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc (QT-83). Trong lúc chờ, hệ thống vẫn dùng giá trị cũ. Đi tiếp bước 4. Màn hình hiện "Đã gửi Tổng giám đốc xác nhận Hạn khóa kỳ thành 15".
   - Lựa chọn đang Tắt: giá trị mới có hiệu lực ngay khi lưu. Hệ thống ghi nhật ký kèm giá trị cũ và mới, gửi thông báo kiểm soát cho Tổng giám đốc (QT-84). Hệ thống đưa thay đổi vào báo cáo ngoại lệ (QT-85). Màn hình hiện "Đã đổi tham số Hạn khóa kỳ thành 15" và ở lại thẻ Lựa chọn chính sách (QT-93 b). Luồng kết thúc.
4. Tổng giám đốc xác nhận trên màn hình xác nhận (FIN-21 FIN_Nhat ky va kiem toan). Giá trị mới có hiệu lực từ lúc xác nhận. Hệ thống ghi nhật ký kèm giá trị cũ và mới; người đề nghị nhận tin Lark về kết quả (QT-84 g); khi mở Finny, người đó thấy tham số mang giá trị mới ở thẻ Lựa chọn chính sách. Hệ thống đưa thay đổi vào báo cáo ngoại lệ (QT-85).

**Luồng Tổng giám đốc đổi lựa chọn của Tổng giám đốc**

1. Ở thẻ "Lựa chọn chính sách", hệ thống hiện nhóm "Lựa chọn của Tổng giám đốc" theo Bảng 4.7e: tên lựa chọn, người phụ trách, giá trị đang dùng. Mọi người có quyền Xem đều thấy nhóm này.
2. Người đang giữ vai trò Tổng giám đốc tại công ty bấm "Sửa", chọn giá trị mới, bấm "Lưu". Hệ thống không xét **ma trận quyền** (QT-88).
3. Hệ thống kiểm tra theo bước 2a, 3a rồi lưu. Giá trị mới có hiệu lực ngay, không cần ai xác nhận. Hệ thống ghi nhật ký kèm giá trị cũ và mới. Hệ thống gửi thông báo kiểm soát cho mọi người giữ vai trò Tổng giám đốc và **Kế toán trưởng** của công ty (QT-84). Hệ thống đưa thay đổi vào báo cáo ngoại lệ (QT-85). Màn hình hiện "Đã lưu lựa chọn Số ngày nhắc lại" và ở lại nhóm Lựa chọn của Tổng giám đốc.

**Luồng ngoại lệ**

Quy chế:

- Quy chế, bước 3a. Số văn bản đã có ở công ty: hệ thống không lưu, hiện "Số văn bản đã tồn tại ở công ty này. Hãy nhập số văn bản khác" (QT-34).
- Quy chế, bước 3b. Người dùng xóa quy chế đang được lựa chọn chính sách dẫn chiếu: hệ thống không xóa. Hệ thống hiện "Quy chế đang được lựa chọn chính sách dẫn chiếu nên không xóa được. Hãy đổi quy chế dẫn chiếu của lựa chọn trước" (QT-34).
- Quy chế, bước 3c. Thiếu trường bắt buộc ở Bảng 4.7a, ví dụ Chủ đề hoặc Nội dung: hệ thống đánh dấu đỏ trường thiếu, không lưu, hiện "Chưa nhập Chủ đề. Hãy nhập đủ các trường bắt buộc".
- Quy chế, bước 3d. Ngày ban hành sau hôm nay: hệ thống không lưu, hiện "Ngày ban hành không được sau hôm nay. Hãy nhập lại".
- Quy chế, bước 3e. Ngày áp dụng trước ngày ban hành: hệ thống không lưu, hiện "Ngày áp dụng không được trước ngày ban hành. Hãy nhập lại".

Lựa chọn chính sách:

- Lựa chọn chính sách, bước 1a. Công ty chưa có năm tài chính nào: ô Năm trống, thẻ hiện "Hoàn Long chưa có năm tài chính. Hãy mở năm tài chính trước", kèm liên kết mở 4.3 cho người có quyền Tạo; người không có quyền Tạo chỉ thấy câu đầu.
- 4a. Người dùng không có quyền Đổi chính sách trên FIN-02 tại công ty, kể cả người có quyền Sửa: hệ thống chỉ cho xem. Việc chỉ xem áp dụng cho các lựa chọn chính sách và tham số kiểm soát. Màn hình không có nút "Áp dụng cho năm", "Sửa", "Lưu". Lệnh đổi gửi thẳng tới hệ thống mà không qua nút cũng bị từ chối, không lưu. Hệ thống hiện "Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên" (QT-63).
- 5a. Giá trị khác giá trị nạp sẵn theo luật mà chưa gắn quy chế: hệ thống không lưu. Hệ thống hiện "Giá trị khác mặc định theo luật mà chưa có quy chế. Hãy chọn quy chế hạch toán kế toán đã ban hành lựa chọn này" (QT-35).
- 5b. Năm đã có bút toán ghi sổ: hệ thống khóa ô giá trị của mọi lựa chọn trong năm đó. Hệ thống hiện "Năm 2027 đã có bút toán ghi sổ nên lựa chọn chính sách của năm không đổi được. Hãy khai báo giá trị mới cho năm 2028" (QT-36 a).
- 5e. Giá trị khác giá trị nạp sẵn theo luật mà để trống lý do: hệ thống không lưu, hiện "Chưa nhập lý do. Hãy nhập lý do đổi lựa chọn chính sách" (QT-35 e).
- 5c. Thiếu căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản" (QT-35).
- 5d. Giá trị khác giá trị nạp sẵn và quy chế được gắn chưa có tệp bản đã ký: hệ thống vẫn lưu, quy chế hiện nhãn "Thiếu tệp" và nhắc "Quy chế 01/2027/QC-HL chưa có tệp bản đã ký của người đại diện theo pháp luật. Nên đính kèm tệp" (QT-35). (Bỏ theo quyết định 10/12/2026: chặn đổi lựa chọn khi thiếu tệp.)

Tham số kiểm soát:

- Tham số, bước 3a. Giá trị ngoài khoảng cho phép ở Bảng 4.7d, hoặc lý do để trống: hệ thống không lưu. Hệ thống hiện "Hạn khóa kỳ phải từ 1 đến 28. Hãy nhập lại" hoặc "Chưa nhập lý do. Hãy nhập lý do đổi tham số". Hạn điền ngày phát hành nhập 0, số âm, số thập phân, chữ hoặc quá 90 thì hiện "Hạn điền ngày phát hành báo cáo tài chính phải từ 1 đến 90 ngày. Hãy nhập lại".
- Tham số, bước 3b. Tham số đang có giá trị Chờ xác nhận: nút "Sửa" bị tắt. Hệ thống hiện "Đang chờ Tổng giám đốc xác nhận giá trị 15".
- Tham số, bước 4a. Tổng giám đốc từ chối: giá trị mới không bao giờ có hiệu lực. Hệ thống báo cho người đề nghị bằng tin Lark theo Bảng 3.1 dòng 17 ("Tổng giám đốc Hoàn Long đã từ chối yêu cầu Đổi tham số kiểm soát Hạn khóa kỳ của Hoàn Long lúc 10:15 29/01/2027. Mở Finny để xem lý do"). Trên màn hình yêu cầu hiện "Giá trị cũ vẫn giữ nguyên". Muốn đổi thì người đề nghị lập đề nghị lần mới (QT-83).
- Tham số, bước 4c. Người đề nghị bấm "Rút đề nghị" trên tham số đang chờ: hệ thống hiện "Đã rút đề nghị đổi Hạn khóa kỳ", giá trị cũ giữ nguyên (QT-83 c).
- Tham số, bước 4b. Đề nghị chờ quá "Số ngày nhắc lại" mà Tổng giám đốc chưa quyết: hệ thống gửi nhắc lại cho Tổng giám đốc, cứ chừng ấy ngày một lần (QT-83). Câu nhắc là "Yêu cầu Đổi tham số kiểm soát Hạn khóa kỳ của Hoàn Long đang chờ Tổng giám đốc xác nhận từ ngày 28/01/2027. Hãy xác nhận hoặc từ chối".

Lựa chọn của Tổng giám đốc:

- Lựa chọn của Tổng giám đốc, bước 2a. Người dùng không giữ vai trò Tổng giám đốc tại công ty, kể cả Kế toán trưởng: nút "Sửa" bị tắt. Quản trị viên không mở được màn hình này (FIN-01 QT-31.5). Hệ thống hiện "Chỉ Tổng giám đốc của Hoàn Long đổi được lựa chọn này". Lệnh đổi gửi thẳng tới hệ thống mà không qua nút cũng bị từ chối, không lưu (QT-88).
- Lựa chọn của Tổng giám đốc, bước 3a. "Số ngày nhắc lại" ngoài khoảng cho phép ở Bảng 4.7e: hệ thống không lưu. Hệ thống hiện "Số ngày nhắc lại phải từ 1 đến 30. Hãy nhập lại".
- Lựa chọn của Tổng giám đốc, bước 3b. Tổng giám đốc tắt "Tổng giám đốc xác nhận khi đổi ngưỡng" khi còn tham số đang Chờ xác nhận: hệ thống vẫn lưu. Đề nghị đang chờ vẫn ở trạng thái Chờ xác nhận cho tới khi Tổng giám đốc xác nhận hoặc từ chối. Chỉ những lần đổi tham số sau đó mới có hiệu lực ngay.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Hoàn Long đã có quy chế số 01/2027/QC-HL. | Kế toán trưởng thêm quy chế cùng số văn bản ở Mindra. | Lưu được, vì số văn bản chỉ không trùng trong một công ty (QT-34). |
| 2 | Hoàn Long đã có quy chế chủ đề Tài khoản. | Kế toán trưởng thêm tài khoản chi tiết mới cho Hoàn Long. | Không còn hộp thoại cảnh báo thiếu quy chế (QT-12). |
| 3 | Ma trận quyền nạp sẵn ở FIN-01 Bảng 4.11c. | Quản trị viên tìm cách bật ô Đổi chính sách ở hàng FIN-02 cho vai trò Quản trị. | Ô bị khóa, không bật được. Kiểm cùng FIN-01 FIN_Quan tri va phan quyen. |
| 4 | Tổng giám đốc Hoàn Long đổi một lựa chọn của Tổng giám đốc ở Hoàn Long. | Xem lựa chọn đó ở Mindra. | Lựa chọn của Mindra không đổi. Chỉ Giám đốc Mindra đổi được lựa chọn của Mindra. |

**Bảng 4.7a Dữ liệu nhập của quy chế hạch toán kế toán**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Số văn bản | Duy nhất trong công ty (QT-34) | Chữ, tối đa 50 ký tự | Có | 01/2027/QC-HL |
| 3 | Ngày ban hành | | Ngày, ghi ngày/tháng/năm. Không sau hôm nay (bước 3d). | Có | 02/01/2027 |
| 4 | Áp dụng từ | | Ngày, ghi ngày/tháng/năm. Không trước ngày ban hành (bước 3e). | Có | 01/01/2027 |
| 5 | Chủ đề | Một trong sáu chủ đề: **Chứng từ**, **Tài khoản**, **Sổ kế toán**, **Tỷ giá**, Dự phòng, Khác. | Ô chọn | Có | Tài khoản |
| 6 | Nội dung | Nội dung lựa chọn và lý do. | Chữ, nhiều dòng | Có | Mở **tài khoản chi tiết** 64171 để theo dõi phí sàn thương mại điện tử. |
| 7 | Tệp văn bản đã ký | Bản đã ký của người đại diện theo pháp luật. Tệp nên có khi quy chế làm căn cứ cho một lựa chọn chính sách khác giá trị nạp sẵn; thiếu tệp vẫn lưu, quy chế hiện nhãn "Thiếu tệp" (QT-35). | Tệp đính kèm, tối đa 20 MB | Không | quy-che-hach-toan-2027.pdf |

**Bảng 4.7b Các lựa chọn chính sách và giá trị nạp sẵn theo luật**

| STT | Lựa chọn | Giá trị nạp sẵn | Căn cứ |
| ---: | --- | --- | --- |
| 1 | **Tỷ giá giao dịch thực tế** | Trung bình tỷ giá mua và bán chuyển khoản của ngân hàng thương mại nơi thường xuyên giao dịch. Ngân hàng được dùng khai báo ở danh sách **ngân hàng lấy tỷ giá** (4.13). | **Thông tư 99** Phụ lục II, tài khoản 413 mục 1.2.1 |
| 2 | (đã bỏ theo quyết định họp 10/12/2026: lựa chọn về tỷ giá gần đúng; Finny không kiểm mức lệch, QT-54 d) | | |
| 3 | **Tỷ giá ghi sổ** khi thu nợ, trả nợ | Đích danh từng khoản | Tài khoản 413 mục 1.2.2 điểm a |
| 4 | Tỷ giá ghi sổ **bên Có** tài khoản tiền | Bình quân gia quyền di động | Tài khoản 413 mục 1.2.2 điểm b |
| 5 | Hàng về chưa có hóa đơn | Hàng đã nhận chưa có hóa đơn ghi Có 335. Áp cho mọi chi phí, công cụ, tài sản, theo giá chưa thuế (FIN-22 FIN_Mua hang, từ Release 2). | Tài khoản 335 mục 1 điểm a |
| 6 | Ngưỡng ghi nhận **tài sản cố định** | 30.000.000 đ và dùng trên 1 năm | Thông tư 45/2013/TT-BTC Điều 3 |
| 7 | Số tháng **phân bổ** **công cụ dụng cụ** tối đa | 36 tháng | Nghị định 320/2025/NĐ-CP Điều 10 khoản 6 điểm a |
| 8 | Công cụ dụng cụ ghi một lần | Khi thời gian sử dụng không quá 12 tháng | Tài khoản 153 mục 1 điểm d, đ |
| 9 | Cách phân bổ chi phí chờ phân bổ (242) | Đường thẳng theo thời gian sử dụng | Tài khoản 242 mục 1 điểm c |
| 10 | Bán công cụ dụng cụ chưa phân bổ hết | Chuyển phần chưa phân bổ về 153 rồi ghi **giá vốn** 632. | Tài khoản 153 mục 3 điểm d, h |
| 11 | Luồng chi phí dịch vụ | 621, 622, 627 về 154 rồi 632 | Tài khoản 154 mục 7; tài khoản 622 mục 1 |
| 12 | Phương pháp lập **báo cáo lưu chuyển tiền tệ** | Trực tiếp, không đổi được (QT-91 f). Chỉ tiêu lấy theo bảng nối chỉ tiêu lưu chuyển tiền (4.19) | Mẫu B03, Thông tư 99 |

**Bảng 4.7c** (Bỏ từ 10/12/2026: không còn lựa chọn kiểm soát nội bộ.)

**Bảng 4.7d Tham số kiểm soát dùng ở Release 0**

Mỗi công ty có một giá trị cho mỗi tham số, dùng cho mọi năm (QT-82). Khi cài đặt, mỗi công ty nhận giá trị nạp sẵn ở bảng dưới. Căn cứ ghi cho mọi tham số là "Quy chế kiểm soát nội bộ của doanh nghiệp". Người phụ trách của mọi tham số dưới đây là Kế toán trưởng. Đổi tham số có cần Tổng giám đốc xác nhận hay không tùy lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" ở Bảng 4.7e. Từ họp 10/12/2026 chỉ còn hai tham số: dòng 2 và dòng 7; các dòng khác giữ số thứ tự và ghi là đã bỏ. Các tham số dành cho phân hệ của Release sau nằm ngoài phạm vi tài liệu này.

| STT | Tham số | Người phụ trách | Giá trị nạp sẵn | Giá trị cho phép | Nơi dùng |
| ---: | --- | --- | --- | --- | --- |
| 1 | (đã bỏ theo quyết định họp 10/12/2026: số ngày được lùi ngày hạch toán; ngày hạch toán không giới hạn lùi, chỉ chặn theo kỳ đã khóa) | | | | |
| 2 | **Hạn khóa kỳ**, ngày của tháng sau | Kế toán trưởng | 20 | Từ 1 đến 28. | Hạn khóa kỳ và thông báo quá hạn (QT-86) |
| 3 | (đã bỏ theo quyết định họp 10/12/2026: mức bút toán lập tay phải báo) | | | | |
| 4 | (đã bỏ theo quyết định họp 10/12/2026: mức lệch tỷ giá phải ghi lý do) | | | | |
| 5 | (đã bỏ theo quyết định họp 10/12/2026: mức lệch tỷ giá cần Tổng giám đốc) | | | | |
| 6 | (đã bỏ theo quyết định họp 10/12/2026: số ngày tối đa của tỷ giá thay thế; lấy tỷ giá ngày gần nhất, không giới hạn tuổi) | | | | |
| 7 | Hạn điền ngày phát hành **báo cáo tài chính** năm | Kế toán trưởng | 90 ngày sau ngày kết thúc năm. | Số nguyên từ 1 đến 90 (luật cho 90 ngày nộp báo cáo tài chính năm). | Ngày phát hành còn trống quá hạn thì hệ thống nhắc mỗi tuần (QT-87). |

**Bảng 4.7e Lựa chọn của Tổng giám đốc**

Mỗi công ty có một giá trị cho mỗi lựa chọn, dùng cho mọi năm. Chỉ người đang giữ vai trò Tổng giám đốc tại công ty đổi được. Đổi xong, giá trị mới có hiệu lực ngay (QT-88). Khi cài đặt, mỗi công ty nhận giá trị nạp sẵn ở bảng dưới. Màn hình không cho thêm, không cho xóa lựa chọn.

| STT | Lựa chọn | Người phụ trách | Giá trị nạp sẵn | Giá trị cho phép | Ý nghĩa |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tổng giám đốc xác nhận khi đổi ngưỡng | Tổng giám đốc | Bật | Bật, Tắt. | Bật thì mỗi lần đổi một trong hai tham số kiểm soát ở Bảng 4.7d phải chờ Tổng giám đốc xác nhận. Tắt thì giá trị mới có hiệu lực ngay khi lưu; Tổng giám đốc chỉ nhận thông báo kiểm soát. |
| 2 | Số ngày nhắc lại | Tổng giám đốc | 5 ngày | Số nguyên từ 1 đến 30. | Hệ thống nhắc lại người phải quyết khi một đề nghị chờ quá số ngày này. Có hai loại đề nghị: chờ Tổng giám đốc xác nhận; đổi mã **đối tác** chờ duyệt (FIN-03 FIN_Danh ba doi tac). Cứ số ngày này hệ thống nhắc một lần, cho tới khi có quyết định. Yêu cầu đổi mã đối tác dùng giá trị của công ty của yêu cầu (FIN-03 QT-24.2 a, FIN-03 QT-24.4 b). |
| 3 | Mức phải có đề xuất mua (từ Release 2) | Tổng giám đốc | 20.000.000 đ | Số lớn hơn 0. | Mua từ mức này, tính gồm thuế, phải có đề xuất mua được duyệt; số đã mua cộng dồn đạt mức thì chặn đề nghị thanh toán (FIN-22 QT-01, QT-04b). |
| 4 | Số báo giá tối thiểu (từ Release 2) | Tổng giám đốc | 2 | Số nguyên từ 1 đến 5. | Số báo giá còn hiệu lực của các nhà cung cấp khác nhau khi đạt mức (FIN-22 QT-08). |
| 5 | Số ngày cộng dồn (từ Release 2) | Tổng giám đốc | 30 ngày | Số nguyên từ 1 đến 90. | Số ngày tính số đã mua cộng dồn của một nhà cung cấp (FIN-22 QT-04a). |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Khai báo quy chế**

```mermaid
flowchart TD
S([Mở thẻ Quy chế hạch toán, chọn công ty]) --> A{"Việc cần làm?"}
A -->|Thêm hoặc sửa| B["Nhập theo Bảng 4.7a, đính kèm<br/>tệp văn bản đã ký, bấm Lưu.<br/>Quy chế đang được dẫn chiếu thì khóa số văn bản,<br/>chủ đề, ngày áp dụng; tệp cũ giữ nhãn Đã thay"]:::u
B --> B1{"Thiếu trường bắt buộc ở Bảng 4.7a?"}
B1 -->|Có| X3["Tô đỏ trường thiếu, không lưu.<br/>Quy chế, bước 3c"]:::x
B1 -->|Không| B2{"Ngày ban hành sau hôm nay?"}
B2 -->|Có| X4["Không lưu.<br/>Quy chế, bước 3d"]:::x
B2 -->|Không| B3{"Ngày áp dụng trước ngày ban hành?"}
B3 -->|Có| X5["Không lưu.<br/>Quy chế, bước 3e"]:::x
B3 -->|Không| C{"Số văn bản đã có<br/>ở công ty này?<br/>QT-34"}
C -->|Có| X1["Không lưu.<br/>Quy chế, bước 3a"]:::x
C -->|Không| C1["Lưu, ghi nhật ký, hiện Đã lưu quy chế,<br/>chọn sẵn dòng quy chế. Sửa quy chế đang được dẫn chiếu<br/>thì vào báo cáo ngoại lệ<br/>QT-62, QT-85, QT-93"]:::s --> E1([Kết thúc]):::e
A -->|Xóa| D{"Đang được một lựa chọn<br/>chính sách dẫn chiếu?<br/>QT-34"}
D -->|Có| X2["Không xóa.<br/>Quy chế, bước 3b"]:::x
D -->|Không| D0{"Hỏi xác nhận xóa quy chế.<br/>Bấm Xóa?<br/>QT-93"}
D0 -->|Không| D2["Không xóa"]:::s --> E3([Kết thúc]):::e
D0 -->|Có| D1["Xóa, ghi nhật ký,<br/>hiện Đã xóa quy chế<br/>QT-62"]:::s --> E2([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Đổi lựa chọn chính sách kế toán**

```mermaid
flowchart TD
S([Mở thẻ Lựa chọn chính sách, chọn công ty và năm]) --> A{"Có quyền<br/>Đổi chính sách?<br/>QT-63"}
A -->|Không| A1["Chỉ xem, không có nút.<br/>Gọi thẳng thì từ chối. Ngoại lệ 4a"]:::x --> E1([Kết thúc]):::e
A -->|Có| D{"Năm đã có bút toán ghi sổ?<br/>QT-36"}
D -->|Có| X1["Khóa ô giá trị của mọi lựa chọn trong năm,<br/>hướng dẫn khai báo cho năm sau.<br/>Ngoại lệ 5b"]:::x
D -->|Không| C["Bấm Sửa ở một lựa chọn, chọn giá trị,<br/>nhập lý do nếu khác giá trị nạp sẵn, bấm Lưu"]:::u
C --> F{"Thiếu căn cứ pháp lý?<br/>QT-35"}
F -->|Có| X2["Không lưu.<br/>Ngoại lệ 5c"]:::x
F -->|Không| G{"Khác giá trị nạp sẵn theo luật?<br/>QT-35"}
G -->|Không| L
G -->|Có| G2{"Để trống lý do?<br/>QT-35"}
G2 -->|Có| X4["Không lưu.<br/>Ngoại lệ 5e"]:::x
G2 -->|Không| H{"Đã gắn quy chế dẫn chiếu?<br/>QT-35"}
H -->|Không| X3["Không lưu.<br/>Ngoại lệ 5a"]:::x
H -->|Có| H2{"Quy chế có tệp bản đã ký?"}
H2 -->|Không| H3["Vẫn lưu, quy chế hiện nhãn Thiếu tệp,<br/>nhắc nên đính kèm tệp. Ngoại lệ 5d"]:::s --> L2
H2 -->|Có| L2["Gửi thông báo kiểm soát cho Tổng giám đốc<br/>QT-84"]:::s --> L
L["Lưu, ghi nhật ký Đổi chính sách kèm giá trị trước, sau.<br/>Vào báo cáo ngoại lệ, hiện Đã lưu lựa chọn,<br/>ở lại thẻ đang mở<br/>QT-62, QT-85, QT-93"]:::s --> E2([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Bật, tắt lựa chọn kiểm soát nội bộ**

```mermaid
flowchart TD
S([Mở thẻ Lựa chọn chính sách, chọn công ty và năm]) --> A0{"Công ty đã có<br/>năm tài chính?"}
A0 -->|Chưa| A1["Ô Năm trống, hiện câu báo; người có quyền Tạo<br/>có liên kết mở 4.3. Lựa chọn chính sách, bước 1a"]:::x --> E0([Kết thúc]):::e
A0 -->|Có| B{"Năm đã có lựa chọn<br/>nào được lưu?<br/>QT-36"}
B -->|Rồi| B0["Nút Áp dụng cho năm ẩn,<br/>đổi từng lựa chọn bằng Sửa ở 4.7 #2"]:::s --> E1([Kết thúc]):::e
B -->|Chưa| B1["Hiện giá trị đề xuất: của năm liền trước kèm căn cứ<br/>và quy chế dẫn chiếu; chưa có năm trước thì nạp sẵn theo luật.<br/>Phân hệ khác tạm dùng giá trị này"]:::s
B1 --> C{"Người có quyền Đổi chính sách<br/>bấm Áp dụng cho năm?<br/>QT-63"}
C -->|Không| E2([Kết thúc]):::e
C -->|Có| D{"Có giá trị khác nạp sẵn<br/>mà chưa gắn quy chế?<br/>QT-35"}
D -->|Có| X1["Không lưu.<br/>Ngoại lệ 5a"]:::x
D -->|Không| D1["Quy chế thiếu tệp đã ký thì vẫn lưu,<br/>hiện nhãn Thiếu tệp. Ngoại lệ 5d"]:::s
D1 --> F["Lưu các giá trị cho năm, ghi nhật ký,<br/>hiện Đã áp dụng lựa chọn chính sách năm,<br/>ở lại thẻ Lựa chọn chính sách<br/>QT-62"]:::s --> E3([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Đổi tham số kiểm soát**

```mermaid
flowchart TD
S([Người có quyền Đổi chính sách bấm Sửa ở một tham số]) --> A{"Tham số đang có giá trị<br/>Chờ xác nhận?<br/>QT-83"}
A -->|Có| A1["Nút Sửa bị tắt, hiện đang chờ<br/>Tổng giám đốc xác nhận.<br/>Tham số, bước 3b"]:::x --> E1([Kết thúc]):::e
A -->|Không| B["Nhập giá trị mới và lý do, bấm Lưu"]:::u
B --> C{"Giá trị ngoài khoảng ở Bảng 4.7d,<br/>hoặc để trống lý do?"}
C -->|Có| X1["Không lưu.<br/>Tham số, bước 3a"]:::x
C -->|Không| D{"Tổng giám đốc xác nhận<br/>khi đổi ngưỡng đang Bật?<br/>QT-88"}
D -->|Tắt| D1["Có hiệu lực ngay. Ghi nhật ký giá trị cũ, mới,<br/>gửi thông báo kiểm soát cho Tổng giám đốc,<br/>vào báo cáo ngoại lệ, hiện Đã đổi tham số<br/>QT-82, QT-84, QT-85"]:::s --> E2([Kết thúc]):::e
D -->|Bật| F["Lưu ở Chờ xác nhận, gửi yêu cầu cho Tổng giám đốc,<br/>hiện Đã gửi Tổng giám đốc xác nhận.<br/>Trong lúc chờ vẫn dùng giá trị cũ<br/>QT-82, QT-83"]:::s
F --> G{"Kết quả đề nghị"}
G -->|Quá Số ngày nhắc lại| G1["Nhắc lại Tổng giám đốc,<br/>cứ chừng ấy ngày một lần.<br/>Tham số, bước 4b"]:::s --> G
G -->|Người đề nghị rút| G3["Hiện Đã rút đề nghị,<br/>giá trị cũ giữ nguyên.<br/>Tham số, bước 4c"]:::u --> E5([Kết thúc]):::e
G -->|Tổng giám đốc từ chối| G2["Giá trị mới không bao giờ có hiệu lực,<br/>người đề nghị nhận tin Lark. Tham số, bước 4a<br/>QT-83"]:::t --> E3([Kết thúc]):::e
G -->|Tổng giám đốc xác nhận ở FIN-21| H["Có hiệu lực từ lúc xác nhận. Ghi nhật ký giá trị cũ, mới,<br/>người đề nghị nhận tin Lark về kết quả,<br/>vào báo cáo ngoại lệ<br/>QT-84, QT-85"]:::t --> E4([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Tổng giám đốc đổi lựa chọn của Tổng giám đốc**

```mermaid
flowchart TD
S([Bấm Sửa ở nhóm Lựa chọn của Tổng giám đốc]) --> A{"Người bấm đang giữ vai trò<br/>Tổng giám đốc tại công ty?<br/>QT-88"}
A -->|Không| A1["Nút Sửa bị tắt, kể cả Kế toán trưởng;<br/>gọi thẳng thì từ chối. Quản trị viên không mở được.<br/>Lựa chọn của Tổng giám đốc, bước 2a"]:::x --> E1([Kết thúc]):::e
A -->|Có| B["Chọn giá trị mới, bấm Lưu.<br/>Không xét ma trận quyền"]:::t
B --> C{"Số ngày nhắc lại<br/>ngoài 1 đến 30?"}
C -->|Có| X1["Không lưu.<br/>Lựa chọn của Tổng giám đốc, bước 3a"]:::x
C -->|Không| D["Lưu, có hiệu lực ngay. Tắt xác nhận khi còn<br/>tham số Chờ xác nhận thì đề nghị đó vẫn chờ: Lựa chọn của Tổng giám đốc, bước 3b.<br/>Ghi nhật ký, gửi thông báo kiểm soát cho Tổng giám đốc và Kế toán trưởng,<br/>vào báo cáo ngoại lệ, hiện Đã lưu lựa chọn<br/>QT-84, QT-85, QT-88"]:::s --> E2([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```
