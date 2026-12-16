# FIN-02 UC 4.17 Thiết lập quy tắc đánh số chứng từ

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.17 Thiết lập quy tắc đánh số chứng từ

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thiết lập quy tắc đánh số chứng từ |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần chọn cách đánh số cho từng loại chứng từ của từng công ty. Kế toán trưởng cũng gõ được số chứng từ gần nhất đang dùng. Mục đích: số chứng từ trên Finny nối tiếp đúng cách doanh nghiệp đang đánh số. |
| Tác nhân | Người có **quyền** Sửa: thiết lập, đổi từ ngày.<br>Người có quyền Xóa: xóa quy tắc chưa dùng. |
| Mô tả ngắn | Kế toán chọn cách đánh số cho từng **loại chứng từ** của từng công ty, và hình thức của **số bút toán**. Hệ thống gợi ý sẵn vài cách, kèm số ví dụ. Kế toán làm một trong ba việc:<br>- chọn một cách gợi ý;<br>- gõ **số chứng từ** gần nhất đang dùng để hệ thống nhận ra mẫu;<br>- gõ mẫu riêng.<br>Chưa chọn thì hệ thống dùng gợi ý mặc định. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Loại chứng từ đã có (4.10). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Đánh số chứng từ". Nút "Thiết lập", "Đổi từ ngày" chỉ hiện với người có quyền Sửa; nút "Xóa" chỉ hiện với người có quyền Xóa. |
| Quan hệ | Dùng dữ liệu của: Khai báo loại chứng từ và quy định đính kèm (4.10). FIN-13 FIN_But toan va so cai dùng quy tắc này khi cấp **số chứng từ** và số bút toán. |
| Quy tắc áp dụng | QT-01, QT-43, QT-62, QT-70 đến QT-76, QT-85 |
| Kết quả | Mỗi loại chứng từ của công ty có một **quy tắc đánh số chứng từ**, ở trạng thái Đã tự chọn hoặc Đang dùng gợi ý. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính (chọn cách đánh số)**

1. Với công ty đang chọn, hệ thống liệt kê mỗi loại chứng từ Đang dùng một dòng, thêm một dòng "Số bút toán". Mỗi dòng có: tiền tố, **mẫu số**, độ dài phần số, **chu kỳ đánh lại số**, **số bắt đầu**, hiệu lực từ ngày, số ví dụ, **trạng thái chọn**. Trạng thái chọn là Đang dùng gợi ý hoặc Đã tự chọn. Quy tắc đã dùng để cấp số có thêm biểu tượng khóa. Loại chưa được chọn hiện các giá trị của gợi ý mặc định, với trạng thái Đang dùng gợi ý (QT-43). Loại chứng từ mới thêm ở 4.10 cũng hiện ở đây, trạng thái Đang dùng gợi ý, cho mọi công ty. Danh sách sắp theo tên loại chứng từ, dòng "Số bút toán" ở cuối. Người dùng lọc theo trạng thái quy tắc: Đang dùng gợi ý, Đã tự chọn, đã khóa; mặc định tất cả.
2. Người có quyền Sửa bấm "Thiết lập" ở một loại chứng từ có quy tắc chưa khóa. Hệ thống hiện các cách đánh số gợi ý kèm số ví dụ, theo Bảng 4.17b. Cách đầu tiên là gợi ý mặc định của loại chứng từ (QT-72).
3. Người dùng làm một trong ba việc:
   - chọn một cách gợi ý;
   - gõ vào ô "Số chứng từ gần nhất" số chứng từ gần nhất doanh nghiệp đang dùng trước Finny, ví dụ `PT-000345`. Hệ thống đọc ra tiền tố, mẫu số, độ dài phần số. Hệ thống đề xuất chu kỳ đánh lại số và số bắt đầu là số tiếp theo, rồi điền vào biểu mẫu;
   - gõ mẫu riêng vào ô mẫu số.
4. Người dùng chỉnh tiền tố, độ dài phần số, chu kỳ đánh lại số, số bắt đầu, ngày hiệu lực theo Bảng 4.17a. Mỗi lần người dùng đổi, hệ thống hiện lại số ví dụ. Số ví dụ là số đầu tiên sẽ cấp theo quy tắc đang nhập. Mỗi ô thành phần của mẫu số có dấu x để bỏ, hoặc xóa bằng phím Backspace. Nút chèn một thành phần mờ khi thành phần đó đã có trong mẫu. Các thành phần là Tiền tố, Năm 4 số, Năm 2 số, Tháng, Số thứ tự. Riêng ký tự ngăn cách chèn được nhiều lần.
5. Người dùng bấm "Lưu". Hệ thống kiểm tra (các bước 5a đến 5h).
6. Hệ thống lưu quy tắc với trạng thái Đã tự chọn và ghi nhật ký. Màn hình hiện "Đã thiết lập đánh số Phiếu thu của Mindra: số đầu tiên PT-000346". Hộp thoại đóng, dòng loại chứng từ được chọn sẵn (QT-93 a).
7. Khi cấp số, hệ thống dùng quy tắc của công ty và loại chứng từ có hiệu lực tại **ngày chứng từ**. FIN-13 cấp số lúc **chứng từ** rời trạng thái nháp. Từ lần cấp số đầu tiên, quy tắc bị khóa (QT-73). Chứng từ nhập bù đến hết năm 2026 giữ số gốc, không cấp số theo quy tắc. Vì vậy chúng không làm quy tắc bị khóa. Quy tắc đánh số đầu tiên có hiệu lực từ 01/01/2027, ngày công ty bắt đầu lập chứng từ hằng ngày trên Finny (QT-73 h).

**Luồng đổi cách đánh số khi quy tắc đã khóa**

1. Người có quyền Sửa bấm "Đổi từ ngày" ở một loại chứng từ có quy tắc đã khóa.
2. Người dùng nhập ngày hiệu lực mới và chọn cách đánh số mới, như bước 2 đến 4 của luồng chính. Ô số bắt đầu cố định là 1. Ngày hiệu lực mới tùy chu kỳ của quy tắc đang dùng (QT-73):
   - Theo tháng: phải là ngày đầu tháng sau, vì đó là ngày đầu chu kỳ kế tiếp.
   - Theo năm: phải là ngày đầu **năm tài chính** sau, vì đó là ngày đầu chu kỳ kế tiếp. Ví dụ: 01/01/2028.
   - Không đánh lại: chọn được ngày bất kỳ, không trước hôm nay.
3. Hệ thống kiểm tra như bước 5 và các bước Đổi từ ngày 3a đến 3c. Hệ thống hỏi "Đổi cách đánh số Phiếu chi từ ngày 01/01/2028?" với nút "Đổi từ ngày" và "Không" (QT-93 d), rồi lưu một quy tắc mới. Quy tắc cũ và các số đã cấp giữ nguyên. **Chứng từ** có ngày chứng từ từ ngày hiệu lực mới trở đi nhận số theo quy tắc mới, ở một dãy số mới. Chứng từ có ngày chứng từ trước đó vẫn nhận số theo quy tắc cũ. Nếu cả quy tắc cũ và mới đều là Không đánh lại, số thứ tự nối tiếp số đã cấp, chỉ đổi hình thức (QT-73).
4. Hệ thống ghi nhật ký và đưa thay đổi vào báo cáo ngoại lệ của tháng (QT-85). Màn hình hiện cả hai quy tắc của loại chứng từ, xếp theo ngày hiệu lực. Quy tắc đang áp dụng nằm ở trên. Màn hình hiện "Đã đổi cách đánh số Phiếu chi từ 01/01/2028".

**Luồng xóa quy tắc**

1. Người có quyền Xóa bấm "Xóa" trên một quy tắc chưa dùng để cấp số.
2. Hệ thống kiểm tra (bước 2a), xóa quy tắc và ghi nhật ký. Loại chứng từ quay về gợi ý mặc định (QT-72). Trước khi xóa, hệ thống hỏi "Xóa quy tắc đánh số Phiếu chi từ 01/07/2027? Thao tác này không hoàn tác được". Quy tắc bị xóa là quy tắc mới thay cho quy tắc liền trước thì quy tắc liền trước được bỏ ngày hết hiệu lực. Loại chứng từ dùng tiếp quy tắc đó. Xong thì hiện "Đã xóa quy tắc đánh số Phiếu chi từ 01/07/2027".

**Luồng thiết lập số bút toán**

1. Người có quyền Sửa bấm "Thiết lập" ở dòng "Số bút toán".
2. Người dùng đổi tiền tố, mẫu số, độ dài phần số. Ô chu kỳ đánh lại số cố định là Theo năm, ô số bắt đầu cố định là 1. Lý do: số bút toán luôn liên tục theo năm (QT-75).
3. Hệ thống kiểm tra như bước 5, lưu và ghi nhật ký. Hệ thống hiện "Đã thiết lập đánh số bút toán của Mindra", đóng hộp thoại và ở lại danh sách quy tắc đánh số. Quy tắc đã dùng để cấp số bút toán thì người dùng đổi theo luồng "Đổi từ ngày".

**Luồng ngoại lệ**

- 1a. Chứng từ đầu tiên của một loại rời trạng thái nháp khi công ty chưa thiết lập: hệ thống cấp số theo gợi ý mặc định, khóa quy tắc đó. Trạng thái vẫn là Đang dùng gợi ý. Vì vậy kế toán nên thiết lập trước chứng từ đầu tiên. Khi công ty chưa có **bút toán** nào, màn hình hiện nhắc "Còn 5 loại chứng từ đang dùng gợi ý mặc định. Hãy bấm Thiết lập trước chứng từ đầu tiên". Người không có quyền Sửa thấy "Còn 5 loại chứng từ đang dùng gợi ý mặc định. Hãy nhờ người có quyền Sửa thiết lập trước chứng từ đầu tiên".
- 2a. Quy tắc đã khóa: hệ thống không hiện nút "Thiết lập", các ô chỉ xem, hiện "Quy tắc đã dùng để cấp số nên không sửa được. Hãy bấm Đổi từ ngày để đặt cách đánh số mới" (QT-73). Người không có quyền Sửa không thấy nút Đổi từ ngày nên thấy "Quy tắc đã dùng để cấp số nên không sửa được. Hãy nhờ người có quyền Sửa đổi từ ngày".
- 3a. Hệ thống không nhận ra mẫu từ số chứng từ gần nhất: hệ thống giữ nguyên biểu mẫu, hiện "Không nhận ra cách đánh số từ số PC/A. Hãy chọn một cách gợi ý hoặc gõ mẫu số". Ví dụ: số đã gõ không có phần số ở cuối.
- 3b. Hệ thống đọc được số chứng từ gần nhất: hệ thống đề xuất chu kỳ theo thành phần nhận ra. Số có năm và tháng thì đề xuất Theo tháng. Số chỉ có năm thì đề xuất Theo năm. Số không có năm thì đề xuất Không đánh lại. Với chu kỳ Theo năm hoặc Theo tháng, ngày hiệu lực đã sang năm hoặc tháng khác với số vừa gõ thì số bắt đầu là 1. Ví dụ: gõ PT2612/0345, ngày hiệu lực 01/01/2027 thì đề xuất Theo tháng, số bắt đầu 1. Người dùng sửa được các giá trị đề xuất.
- 5a. Mẫu số thiếu phần số thứ tự: hệ thống không lưu, hiện "Mẫu số chưa có Số thứ tự. Hãy thêm Số thứ tự vào mẫu số" (QT-71).
- 5b. Chu kỳ Theo năm mà mẫu số không có năm: không lưu, hiện "Đánh lại theo năm thì mẫu số phải có Năm 4 số hoặc Năm 2 số. Hãy sửa mẫu số" (QT-71).
- 5c. Chu kỳ Theo tháng mà mẫu số thiếu năm hoặc thiếu tháng: hệ thống không lưu, hiện "Đánh lại theo tháng thì mẫu số phải có năm và Tháng. Hãy sửa mẫu số" (QT-71).
- 5d. Độ dài phần số nhỏ hơn 3 hoặc lớn hơn 10: hệ thống không lưu, hiện "Độ dài phần số phải từ 3 đến 10 chữ số. Hãy nhập lại" (QT-70).
- 5e. Số bắt đầu nhỏ hơn 1: hệ thống không lưu, hiện "Số bắt đầu phải từ 1 trở lên. Hãy nhập lại".
- 5f. Mẫu số có phần tiền tố mà ô tiền tố để trống: hệ thống không lưu, hiện "Mẫu số có Tiền tố mà chưa nhập tiền tố. Hãy nhập tiền tố".
- 5g. Trùng công ty, loại chứng từ và ngày hiệu lực với một quy tắc đã có: hệ thống không lưu, hiện "Phiếu chi đã có quy tắc đánh số hiệu lực từ ngày 01/01/2028. Hãy chọn ngày hiệu lực khác" (QT-70).
- 5h. Mẫu số có một thành phần hai lần, trừ ký tự ngăn cách: hệ thống chặn ngay lúc chèn, hiện "Mẫu số có hai Năm 4 số. Hãy bỏ bớt một". Câu đổi theo thành phần: Tiền tố, Năm 4 số, Năm 2 số, Tháng, Số thứ tự.
- 7a. Số thứ tự vượt quá độ dài phần số, ví dụ số 100000 với độ dài 5: hệ thống vẫn cấp số và hiện đủ chữ số, không cắt bớt. Số cấp ra là `PC-2027-100000`.
- Đổi từ ngày, bước 3a. Ngày hiệu lực mới không phải ngày đầu chu kỳ kế tiếp của quy tắc đang dùng: hệ thống không lưu, hiện "Quy tắc đang dùng đánh lại theo năm. Ngày hiệu lực mới phải là 01/01/2028. Hãy chọn lại" (QT-73). Quy tắc Theo tháng thì hiện "Quy tắc đang dùng đánh lại theo tháng. Ngày hiệu lực mới phải là ngày đầu tháng sau. Hãy chọn lại".
- Đổi từ ngày, bước 3b. Ngày hiệu lực mới trước hôm nay: hệ thống không lưu, hiện "Ngày hiệu lực mới không được trước ngày hôm nay. Hãy chọn từ hôm nay trở đi" (QT-73).
- Đổi từ ngày, bước 3c. Quy tắc mới sinh ra số trùng số đã cấp của cùng loại chứng từ, ví dụ khi giữ nguyên mẫu và chu kỳ của dãy cũ: hệ thống không lưu, hiện "Số đầu tiên PC-2028-00001 trùng số đã cấp. Hãy đổi mẫu số" (QT-74).
- Xóa, bước 2a. Quy tắc đã dùng để cấp số: hệ thống không xóa, hiện "Quy tắc đã dùng để cấp số nên không xóa được. Hãy bấm Đổi từ ngày để đặt cách đánh số mới" (QT-73). Người không có quyền Sửa không thấy nút Đổi từ ngày nên thấy "Quy tắc đã dùng để cấp số nên không xóa được. Hãy nhờ người có quyền Sửa đổi từ ngày".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Phiếu thu của Mindra đánh số Không đánh lại, đã cấp đến PT-000350 ngày 31/12/2027. | Lập phiếu thu ngày 02/01/2028. | Số là PT-000351 (QT-74). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 2 | Hoàn Long đã có quy tắc đánh số Phiếu chi. | Mindra lập phiếu chi. | Mindra nhận số theo quy tắc và dãy số riêng của Mindra (QT-70). |
| 3 | Bút toán BT-2027-00031 của Hoàn Long bị hủy. | Ghi sổ bút toán kế tiếp. | Số kế tiếp là BT-2027-00032; số 00031 không dùng lại (QT-75 b). |
| 4 | Ngày 15/06/2027 Kế toán trưởng đổi tiền tố số bút toán của Hoàn Long. | Lưu quy tắc mới. | Quy tắc mới chỉ có hiệu lực từ 01/01/2028; số đã cấp giữ nguyên (QT-75 c, QT-73 c). |
| 5 | Kỳ 12/2027 của Hoàn Long đã khóa, dãy Phiếu chi năm 2027 đã đóng. | Ngày 12/01/2028 lập phiếu chi có ngày chứng từ 31/12/2027, ngày hạch toán 12/01/2028. | Không ghi sổ, hiện "Dãy số Phiếu chi năm 2027 đã đóng vì kỳ 12/2027 đã khóa. Hãy sửa ngày chứng từ, gõ số của chứng từ hoặc mở lại kỳ 12/2027" (FIN-13 QT-10 g, QT-74 d). Kiểm cùng FIN-13. |

**Bảng 4.17a Dữ liệu nhập của quy tắc đánh số chứng từ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Mindra |
| 2 | Loại chứng từ | Cố định theo dòng đang thiết lập. Dòng "Số bút toán" không gắn loại chứng từ | Chữ, chỉ xem | Có | Phiếu thu |
| 3 | Số chứng từ gần nhất | Số chứng từ gần nhất doanh nghiệp đang dùng trước Finny. Hệ thống đọc ra tiền tố, mẫu số, độ dài và số tiếp theo để gợi ý | Chữ, tối đa 50 ký tự | Không | PT-000345 |
| 4 | Tiền tố | Tối đa 10 ký tự. Bắt buộc khi mẫu số có phần tiền tố | Chữ, tối đa 10 ký tự | Tùy trường 5 | PT |
| 5 | Mẫu số | Chọn từ các cách gợi ý hoặc gõ. Mẫu ghép từ các thành phần: tiền tố, năm 4 chữ số, năm 2 chữ số, tháng 2 chữ số, số thứ tự và ký tự ngăn cách (QT-71) | Chữ, tối đa 60 ký tự | Có | Tiền tố, gạch ngang, số thứ tự: PT-000346 |
| 6 | Độ dài phần số | Số chữ số của phần số thứ tự, từ 3 đến 10. Hệ thống thêm số 0 ở đầu cho đủ | Số nguyên từ 3 đến 10 | Có | 6 |
| 7 | Chu kỳ đánh lại số | Theo năm, Theo tháng, Không đánh lại | Ô chọn | Có | Không đánh lại |
| 8 | Số bắt đầu | Số thứ tự đầu tiên của chu kỳ đầu tiên áp dụng quy tắc, mặc định 1. Chỉ quy tắc đầu tiên của loại chứng từ ở công ty được nhập số khác 1 (QT-73) | Số nguyên dương | Có | 346 |
| 9 | Hiệu lực từ ngày | Quy tắc áp dụng cho chứng từ có ngày chứng từ từ ngày này. Ngày này cùng với công ty và loại chứng từ là duy nhất (QT-70). Với quy tắc đổi từ ngày, ngày này phải là ngày đầu chu kỳ kế tiếp (QT-73) | Ngày, dd/mm/yyyy | Có | 01/01/2027 |
| 10 | Số ví dụ | Hệ thống tự tính từ các trường trên, chỉ xem | Chữ, chỉ xem | Không | PT-000346 |
| 11 | Trạng thái chọn | Đang dùng gợi ý hoặc Đã tự chọn. Hệ thống ghi (QT-72) | Chữ, chỉ xem | Có | Đã tự chọn |

**Bảng 4.17b Các cách đánh số hệ thống gợi ý, ví dụ với Phiếu chi tiền tố `PC`, ngày chứng từ 15/01/2027**

| STT | Cách đánh số | Mẫu số | Độ dài phần số | Chu kỳ đánh lại số | Số ví dụ |
| ---: | --- | --- | ---: | --- | --- |
| 1 | Theo năm (gợi ý mặc định của loại chứng từ) | Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự | 5 | Theo năm | PC-2027-00001 |
| 2 | Theo năm và tháng | Tiền tố, năm 2 chữ số, tháng 2 chữ số, gạch chéo, số thứ tự | 4 | Theo tháng | PC2701/0001 |
| 3 | Liên tục, không đánh lại | Tiền tố, gạch ngang, số thứ tự | 6 | Không đánh lại | PC-000001 |

Cách 1 lấy đúng gợi ý mặc định khai báo ở loại chứng từ (Bảng 4.10a). Vì vậy cách 1 khác nhau giữa các loại chứng từ. Số ví dụ tính theo tiền tố của loại chứng từ đang thiết lập và ngày hiệu lực đang nhập.

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Chọn cách đánh số**

```mermaid
flowchart TD
S([Người có quyền Sửa bấm Thiết lập ở một loại chứng từ]) --> A{"Quy tắc đã dùng<br/>để cấp số?<br/>QT-73"}
A -->|Có| X1["Không có nút Thiết lập, chỉ xem.<br/>Ngoại lệ 2a"]:::x
A -->|Không| B["Hiện các cách gợi ý kèm số ví dụ;<br/>cách đầu là gợi ý mặc định của loại chứng từ<br/>QT-72, QT-43"]:::s
B --> C{"Gõ số chứng từ<br/>gần nhất?"}
C -->|Không| F["Chọn một cách gợi ý<br/>hoặc gõ mẫu riêng"]:::u
C -->|Có| D{"Nhận ra mẫu?"}
D -->|Không| D1["Báo không nhận ra, giữ nguyên biểu mẫu.<br/>Ngoại lệ 3a"]:::s --> F
D -->|Có| D2["Điền tiền tố, mẫu số, độ dài, chu kỳ đề xuất theo thành phần.<br/>Số bắt đầu là số tiếp theo; chu kỳ Theo năm, Theo tháng mà<br/>ngày hiệu lực đã sang năm, tháng khác thì số bắt đầu là 1.<br/>Ngoại lệ 3b"]:::s --> G
F --> G["Chỉnh tiền tố, độ dài, chu kỳ, số bắt đầu,<br/>ngày hiệu lực; số ví dụ hiện lại. Chèn một thành phần<br/>hai lần thì bị chặn ngay, Ngoại lệ 5h. Bấm Lưu<br/>QT-70"]:::u
G --> H{"Mẫu số đúng luật?<br/>có phần số thứ tự; có năm, tháng<br/>đúng chu kỳ đánh lại<br/>QT-71"}
H -->|Không| X2["Không lưu.<br/>Ngoại lệ 5a, 5b, 5c"]:::x
H -->|Có| I{"Độ dài, số bắt đầu, tiền tố hợp lệ,<br/>chưa có quy tắc cùng ngày hiệu lực?<br/>QT-70"}
I -->|Không| X3["Không lưu.<br/>Ngoại lệ 5d, 5e, 5f, 5g"]:::x
I -->|Có| J["Lưu ở Đã tự chọn, ghi nhật ký,<br/>hiện số đầu tiên sẽ cấp, chọn sẵn dòng<br/>QT-72, QT-62, QT-93"]:::s
J --> K["Lần cấp số đầu tiên ở FIN-13 dùng quy tắc<br/>có hiệu lực tại ngày chứng từ, rồi khóa quy tắc.<br/>Chứng từ nhập bù đến hết 2026 giữ số gốc, không khóa<br/>QT-73"]:::s --> E1([Kết thúc]):::e
N([Chứng từ đầu tiên của loại rời nháp<br/>khi công ty chưa thiết lập]) --> N1["Cấp số theo gợi ý mặc định, khóa quy tắc,<br/>trạng thái vẫn Đang dùng gợi ý.<br/>Ngoại lệ 1a<br/>QT-73"]:::s --> E2([Kết thúc]):::e
V([Số thứ tự vượt độ dài phần số]) --> V1["Vẫn cấp số, hiện đủ chữ số, không cắt bớt.<br/>Ngoại lệ 7a"]:::s --> E3([Kết thúc]):::e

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

**Sơ đồ luồng: Đổi từ ngày khi quy tắc đã khóa**

```mermaid
flowchart TD
S([Người có quyền Sửa bấm Đổi từ ngày]) --> A["Nhập ngày hiệu lực mới, chọn cách đánh số mới<br/>như bước 2 đến 4. Số bắt đầu cố định là 1<br/>QT-73"]:::u
A --> B{"Ngày mới<br/>trước hôm nay?"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ Đổi từ ngày 3b"]:::x
B -->|Không| C{"Là ngày đầu chu kỳ kế tiếp?<br/>quy tắc cũ Không đánh lại<br/>thì ngày nào cũng được<br/>QT-73"}
C -->|Không| X2["Không lưu.<br/>Ngoại lệ Đổi từ ngày 3a"]:::x
C -->|Có| D{"Qua các kiểm tra<br/>của bước 5?"}
D -->|Không| X3["Không lưu.<br/>Ngoại lệ 5a đến 5h"]:::x
D -->|Có| F{"Số đầu tiên trùng<br/>số đã cấp?<br/>QT-74"}
F -->|Có| X4["Không lưu.<br/>Ngoại lệ Đổi từ ngày 3c"]:::x
F -->|Không| F2{"Hỏi xác nhận đổi cách đánh số từ ngày.<br/>Bấm Đổi từ ngày?<br/>QT-93"}
F2 -->|Không| F3["Không lưu"]:::s --> E2([Kết thúc]):::e
F2 -->|Có| G["Lưu quy tắc mới; quy tắc cũ và số đã cấp giữ nguyên.<br/>Chứng từ từ ngày mới nhận số ở dãy mới; cả hai quy tắc<br/>đều Không đánh lại thì số nối tiếp, chỉ đổi hình thức<br/>QT-73"]:::s
G --> H["Ghi nhật ký, đưa vào báo cáo ngoại lệ tháng.<br/>Hiện cả hai quy tắc, quy tắc đang áp dụng ở trên,<br/>hiện Đã đổi cách đánh số<br/>QT-62, QT-85"]:::s --> E1([Kết thúc]):::e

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

**Sơ đồ luồng: Thiết lập số bút toán**

```mermaid
flowchart TD
S([Người có quyền Sửa bấm Thiết lập ở dòng Số bút toán]) --> A{"Quy tắc đã dùng<br/>để cấp số bút toán?"}
A -->|Có| A1["Đổi theo luồng Đổi từ ngày"]:::s --> E1([Kết thúc]):::e
A -->|Không| B["Đổi tiền tố, mẫu số, độ dài phần số.<br/>Chu kỳ cố định Theo năm, số bắt đầu cố định 1<br/>QT-75"]:::u
B --> C{"Qua các kiểm tra<br/>của bước 5?"}
C -->|Không| X1["Không lưu.<br/>Ngoại lệ 5a đến 5h"]:::x
C -->|Có| D["Lưu, ghi nhật ký, hiện Đã thiết lập đánh số bút toán,<br/>ở lại danh sách quy tắc<br/>QT-62"]:::s --> E2([Kết thúc]):::e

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

**Sơ đồ luồng: Xóa quy tắc**

```mermaid
flowchart TD
S([Người có quyền Xóa bấm Xóa trên một quy tắc]) --> A{"Quy tắc đã dùng<br/>để cấp số?<br/>QT-73"}
A -->|Có| X1["Không xóa.<br/>Ngoại lệ Xóa 2a"]:::x
A -->|Không| A2{"Hỏi xác nhận xóa quy tắc đánh số.<br/>Bấm Xóa?<br/>QT-93"}
A2 -->|Không| A3["Không xóa"]:::s --> E3([Kết thúc]):::e
A2 -->|Có| A4{"Quy tắc bị xóa thay cho<br/>quy tắc liền trước?"}
A4 -->|Có| B1["Xóa, ghi nhật ký. Quy tắc liền trước bỏ ngày hết hiệu lực,<br/>loại chứng từ dùng tiếp quy tắc đó<br/>QT-72"]:::s --> E1([Kết thúc]):::e
A4 -->|Không| B["Xóa, ghi nhật ký. Loại chứng từ<br/>quay về gợi ý mặc định<br/>QT-72"]:::s --> E2([Kết thúc]):::e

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
