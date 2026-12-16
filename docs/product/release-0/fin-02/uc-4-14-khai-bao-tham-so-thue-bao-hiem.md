# FIN-02 UC 4.14 Khai báo tham số thuế, bảo hiểm (từ Release 2)

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.14 Khai báo tham số thuế, bảo hiểm

Từ Release 2, trước FIN-12 FIN_Thue. Release 0 chưa có màn hình này. Nội dung dưới đây giữ ở FIN-02 FIN_Danh muc ke toan vì FIN-02 là gốc danh mục; FIN-07 FIN_Luong (từ Release 3), FIN-09 FIN_Doanh thu va phai thu, FIN-12, FIN-21 FIN_Nhat ky va kiem toan dẫn tới use case này và tới QT-55, QT-56 (quyết định họp 10/12/2026 dời màn hình sang Release 2, không bỏ nội dung).

Tiêu đề màn hình là "Tham số". Thẻ biểu thuế ghi "Biểu thuế thu nhập cá nhân", ở lối vào có thể ghi gọn là "Biểu thuế TNCN". Hai cách ghi chỉ cùng một biểu.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo tham số thuế, bảo hiểm (từ Release 2) |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo tham số thuế, bảo hiểm và biểu thuế thu nhập cá nhân theo ngày hiệu lực. Mỗi mức có căn cứ pháp lý. Mục đích: phép tính dùng đúng mức tại ngày chứng từ, mức cũ vẫn tra được. Mức mới chỉ được dùng khi Tổng giám đốc Hoàn Long đã xác nhận. |
| Tác nhân | Người có **quyền** Tạo: thêm tham số, thêm biểu mới.<br>Người có quyền Sửa: đổi mức, thay mức sai.<br>Người đề nghị: rút đề nghị đang chờ.<br>Tổng giám đốc công ty mẹ: xác nhận mức mới và biểu mới. |
| Mô tả ngắn | Người dùng khai báo **thuế suất**, tỷ lệ đóng bảo hiểm, **mức giảm trừ gia cảnh**, **lương cơ sở** và **biểu thuế thu nhập cá nhân** lũy tiến từng phần. Mỗi mức có ngày hiệu lực và **căn cứ pháp lý**. Các **phân hệ** lập **chứng từ**, tính thuế, tính lương lấy mức đang hiệu lực tại **ngày chứng từ**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Bước xác nhận mức mới cần người giữ **vai trò** Tổng giám đốc của Hoàn Long. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Tham số". Các nút "Thêm tham số", "Đổi mức", "Thay mức sai", "Thêm biểu mới" chỉ hiện với người có quyền tương ứng. Nút "Rút đề nghị" chỉ hiện với người đề nghị. |
| Quy tắc áp dụng | QT-03, QT-55, QT-56, QT-62, QT-83, QT-85 |
| Kết quả | Tham số có mức mới theo ngày hiệu lực. Mức mới dùng được sau khi Tổng giám đốc công ty mẹ xác nhận. Mức cũ được đóng, không mất. |
| Kết quả khi thất bại | Mức cũ giữ nguyên. Mức mới bị từ chối thì không bao giờ có hiệu lực. |

**Luồng chính (tham số)**

1. Hệ thống hiện danh sách tham số: mã, tên, nhóm, giá trị, đơn vị, hiệu lực từ, hiệu lực đến, trạng thái. Người dùng lọc theo nhóm. Người dùng chọn "Đang hiệu lực tại ngày" để chỉ xem mức áp dụng ở một ngày. Khi công ty có phát sinh, biểu **thuế tiêu thụ đặc biệt** và **thuế tài nguyên** khai báo như tham số, ở hai nhóm tương ứng. Danh sách sắp theo nhóm, mã, rồi theo hiệu lực từ, mới nhất ở trên.
2. Người có quyền Tạo bấm "Thêm tham số", nhập các trường theo Bảng 4.14a, kể cả căn cứ pháp lý, rồi bấm "Lưu". Tham số mới lưu ở trạng thái Chờ xác nhận, đi tiếp bước 4, 5 như đổi mức. Lưu xong hiện "Đã gửi Tổng giám đốc Hoàn Long xác nhận mức BHXH-NLD 8,5% từ 01/07/2027"; hộp thoại đóng, dòng mới được chọn sẵn (QT-93 a).
3. Để đổi mức, người có quyền Sửa bấm "Đổi mức" trên dòng tham số. Hộp thoại hiện mức đang dùng; người đó nhập giá trị mới, ngày hiệu lực mới và căn cứ pháp lý. Dòng đang có mức Chờ xác nhận thì nút "Đổi mức" mờ, hiện "Đang chờ Tổng giám đốc xác nhận mức mới" (QT-93 f).
4. Hệ thống kiểm tra rồi lưu mức mới ở trạng thái Chờ xác nhận. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc công ty mẹ, vì tham số dùng chung cả nhóm (QT-55, QT-83). Trong lúc chờ, các phân hệ vẫn dùng mức cũ. Màn hình hiện "Đã gửi Tổng giám đốc Hoàn Long xác nhận mức BHXH-NLD 8,5% từ 01/07/2027"; hộp thoại đóng, dòng tham số được chọn sẵn.
5. Tổng giám đốc công ty mẹ xác nhận (FIN-21 FIN_Nhat ky va kiem toan). Hệ thống đóng dòng cũ: ngày hết hiệu lực là ngày liền trước ngày hiệu lực mới (QT-03). Ví dụ: mức mới hiệu lực từ 01/07/2027 thì dòng cũ hết hiệu lực ngày 30/06/2027. Hệ thống ghi nhật ký và đưa mức mới vào báo cáo ngoại lệ của tháng (QT-85).
6. Trong lúc chờ, người đề nghị bấm "Rút đề nghị" trên dòng Chờ xác nhận. Hệ thống chuyển yêu cầu sang Đã rút, bỏ mức chờ khỏi danh mục (QT-55 h) và hiện "Đã rút đề nghị LUONG-CS". Màn hình hiện "Đã rút đề nghị mức BHXH-NLD từ 01/07/2027", dòng mức đang dùng được chọn sẵn.

**Luồng thay mức sai**

1. Người có quyền Sửa bấm "Thay mức sai" trên một mức đã dùng để tính. Mức đã có đề nghị thay đang chờ thì nút mờ (QT-93 f).
2. Người dùng nhập giá trị đúng, căn cứ pháp lý và lý do, bấm "Lưu". Mức thay thế giữ cùng mã, cùng ngày hiệu lực.
3. Hệ thống lưu mức thay thế ở trạng thái Chờ xác nhận và gửi yêu cầu cho Tổng giám đốc công ty mẹ (QT-55 i, QT-83). Màn hình hiện "Đã gửi Tổng giám đốc Hoàn Long xác nhận thay mức BHXH-NLD từ 01/01/2027"; hộp thoại đóng, dòng tham số được chọn sẵn.
4. Tổng giám đốc công ty mẹ xác nhận thì mức cũ chuyển sang Đã thay, chứng từ đã ghi sổ giữ số đã ghi. Hệ thống ghi nhật ký và đưa việc thay vào báo cáo ngoại lệ (QT-85).

**Luồng biểu thuế thu nhập cá nhân**

1. Người dùng mở thẻ "Biểu thuế thu nhập cá nhân". Hệ thống hiện các bậc của biểu đang hiệu lực và các biểu cũ.
2. Người có quyền Tạo bấm "Thêm biểu mới". Người đó nhập ngày hiệu lực, căn cứ pháp lý và các bậc theo Bảng 4.14b, rồi bấm "Lưu".
3. Hệ thống kiểm tra rồi lưu cả biểu ở trạng thái Chờ xác nhận. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc công ty mẹ, một lần cho cả biểu (QT-56, QT-83). Màn hình hiện "Đã gửi Tổng giám đốc Hoàn Long xác nhận biểu thuế thu nhập cá nhân từ 01/07/2027" và ở lại thẻ biểu thuế.
4. Tổng giám đốc công ty mẹ xác nhận. Hệ thống đóng các bậc của biểu cũ bằng ngày hết hiệu lực (QT-03). Hệ thống ghi nhật ký và đưa biểu mới vào báo cáo ngoại lệ.
5. Trong lúc chờ, người đề nghị bấm "Rút đề nghị" trên biểu đang chờ, như bước 6 luồng tham số. Màn hình hiện "Đã rút đề nghị biểu thuế thu nhập cá nhân từ 01/07/2027".

**Luồng ngoại lệ**

- 2a. Trùng mã và ngày hiệu lực: hệ thống không lưu, hiện "Tham số này đã có mức hiệu lực từ ngày 01/01/2027. Muốn đổi mức, hãy bấm Đổi mức trên dòng tham số đó" (QT-55).
- 2b. Ngày hết hiệu lực trước ngày hiệu lực: hệ thống không lưu, hiện "Ngày hết hiệu lực phải sau ngày hiệu lực. Hãy sửa ngày".
- 2c. Thiếu căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản" (QT-55).
- 2d. Ngày hiệu lực thuộc kỳ đã khóa của bất kỳ công ty nào: hệ thống không lưu, hiện "Ngày hiệu lực 01/01/2027 thuộc kỳ đã khóa của Mindra. Hãy chọn ngày trong kỳ đang mở hoặc dùng Thay mức sai". Ngày hiệu lực trước hôm nay mà kỳ còn mở thì hộp xác nhận nêu số chứng từ đã ghi sổ từ ngày đó vẫn giữ mức cũ.
- 2e. Giá trị âm, hoặc trên 100 với đơn vị %: hệ thống không lưu, hiện "Giá trị phải từ 0 trở lên; đơn vị % thì không quá 100. Hãy nhập lại".
- 2f. Khoảng hiệu lực chồng lên mức đang có: hệ thống không lưu, hiện "Khoảng hiệu lực chồng mức đang có từ 01/01/2027. Hãy sửa ngày" (QT-55 g).
- 2g. Thiếu trường bắt buộc ở Bảng 4.14a: hệ thống đánh dấu đỏ trường thiếu, không lưu, hiện "Chưa nhập Tên tham số. Hãy nhập Tên tham số" (nêu đúng tên trường còn thiếu).
- 3a. Người dùng sửa giá trị hoặc xóa một mức đã dùng để tính: hệ thống không lưu, hiện "Mức này đã được dùng để tính, không sửa được. Hãy bấm Đổi mức để thêm mức mới có ngày hiệu lực" (QT-03). Mức sai thì dùng luồng thay mức sai. Mức chưa dùng thì sửa, xóa được, có ghi nhật ký. Việc sửa, xóa đó cũng phải chờ Tổng giám đốc xác nhận như thêm mức mới (QT-83).
- 5a. Tổng giám đốc công ty mẹ từ chối: mức mới không bao giờ có hiệu lực, mức cũ giữ nguyên. Người đề nghị nhận tin Lark "Tổng giám đốc đã từ chối mức BHXH-NLD 8,5% từ ngày 01/07/2027. Mức cũ vẫn giữ nguyên. Hãy mở Finny để xem lý do và lập đề nghị mới nếu cần" (QT-83). Mã và ngày hiệu lực đó dùng lại được (QT-55 h).
- 6a. Đề nghị vừa được Tổng giám đốc xác nhận hoặc từ chối trước lúc rút: hệ thống không rút, hiện "Đề nghị đã được Tổng giám đốc quyết nên không rút được. Hãy xem kết quả ở Quản trị › Xác nhận của Tổng giám đốc" (QT-83 c).
- Thay mức sai, bước 2a. Thiếu lý do hoặc căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập lý do thay mức. Hãy nhập lý do và căn cứ pháp lý".
- Thay mức sai, bước 4a. Tổng giám đốc công ty mẹ từ chối: mức cũ giữ nguyên, không chuyển sang Đã thay.
- Biểu thuế, bước 3a. Trùng bậc và ngày hiệu lực: hệ thống không lưu, hiện "Bậc 3 đã có trong biểu hiệu lực từ ngày 01/01/2027. Hãy sửa bậc đã có" (QT-56).
- Biểu thuế, bước 3b. Thu nhập đến không lớn hơn thu nhập từ: hệ thống không lưu, hiện "Thu nhập đến phải lớn hơn thu nhập từ. Hãy nhập lại". Chỉ bậc cao nhất được để trống thu nhập đến (QT-56).
- Biểu thuế, bước 3c. Thiếu căn cứ pháp lý: hệ thống không lưu, hiện "Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản" (QT-56).
- Biểu thuế, bước 3d. Người dùng sửa một bậc của biểu đã dùng để tính: hệ thống không lưu, hiện "Biểu thuế đã được dùng để tính, không sửa được. Hãy bấm Thêm biểu mới với ngày hiệu lực mới" (QT-03).
- Biểu thuế, bước 3e. Thu nhập từ của một bậc khác thu nhập đến của bậc liền trước: hệ thống không lưu, hiện "Bậc 3 phải bắt đầu từ 30.000.000, là thu nhập đến của bậc 2. Hãy nhập lại".
- Biểu thuế, bước 3f. Thiếu trường bắt buộc ở Bảng 4.14b, hoặc thuế suất âm hay trên 100: hệ thống đánh dấu đỏ ô sai, không lưu, hiện "Thuế suất bậc 3 phải từ 0 đến 100. Hãy nhập lại" hoặc "Chưa nhập Thuế suất bậc 3. Hãy nhập Thuế suất".
- Biểu thuế, bước 4a. Tổng giám đốc công ty mẹ từ chối: biểu mới không bao giờ có hiệu lực, biểu cũ giữ nguyên (QT-83).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Tham số BHXH-NLD nạp sẵn khi cài đặt, giá trị 8%, hiệu lực từ 01/01/2027. | Kế toán trưởng lọc "Đang hiệu lực tại ngày" 15/01/2027. | Tham số hiện Đang hiệu lực, không cần ai xác nhận (QT-55). |
| 2 | Một mức mới hiệu lực từ 01/07/2027 đang Chờ xác nhận. | Giám đốc Mindra mở yêu cầu xác nhận. | Giám đốc Mindra không xác nhận được. Chỉ Tổng giám đốc Hoàn Long, công ty mẹ, xác nhận được (QT-83). Kiểm cùng FIN-21 FIN_Nhat ky va kiem toan. |
| 3 | Biểu thuế thu nhập cá nhân đã được dùng để tính. | Sửa thuế suất của một bậc. | Hệ thống không cho sửa, hiện câu báo của Biểu thuế, bước 3d (QT-03). |
| 4 | Mức BH-CTY mới bị Tổng giám đốc công ty mẹ từ chối. | Kế toán trưởng thêm lại mức BH-CTY cùng ngày hiệu lực. | Lưu được, vì mức bị từ chối không còn trong danh mục (QT-55 h). |

**Bảng 4.14a Dữ liệu nhập của tham số thuế và bảo hiểm**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã tham số | Cùng với ngày hiệu lực là duy nhất (QT-55) | Chữ, tối đa 50 ký tự | Có | BHXH-NLD |
| 2 | Tên tham số | | Chữ, tối đa 255 ký tự | Có | Bảo hiểm xã hội, phần người lao động đóng |
| 3 | Nhóm | Một trong 13 nhóm ở QT-55. Nhóm Thuế giá trị gia tăng có các mã thuế suất 10%, 5%, 0% và Không chịu thuế | Ô chọn | Có | Bảo hiểm xã hội |
| 4 | Giá trị | Số. Từ 0 trở lên; đơn vị % thì không quá 100 (2e). Đơn vị ngày thì là số nguyên. Hạn nộp ghi theo dòng 5. | Số, tối đa 4 chữ số thập phân | Có | 8 |
| 5 | Đơn vị | Phần trăm, đồng hoặc ngày. Hạn nộp ghi bằng hai số: tháng thứ M sau kỳ (1 là tháng liền sau) và ngày N của tháng đó, hoặc "ngày cuối tháng"; hạn nộp thuế nhà thầu ghi số ngày sau ngày trả; số ngày nhắc trước hạn ghi số ngày (FIN-12 Bảng 3.1). Ví dụ: hạn nộp kỳ khai quý là tháng thứ 1 sau quý, ngày cuối tháng; quyết toán năm là tháng thứ 3 sau năm, ngày cuối tháng | Ô chọn | Có | % |
| 6 | Hiệu lực từ ngày | | Ngày, dd/mm/yyyy. Không thuộc kỳ đã khóa (2d), không chồng mức đang có (2f). | Có | 01/01/2027 |
| 7 | Hiệu lực đến ngày | Người dùng nhập được khi thêm. Khi có mức mới, hệ thống điền đè bằng ngày liền trước ngày hiệu lực mới (QT-03). | Ngày, dd/mm/yyyy | Không | |
| 8 | Căn cứ pháp lý | Số hiệu văn bản và điều khoản quy định mức này (QT-55) | Chữ, tối đa 300 ký tự | Có | Luật Bảo hiểm xã hội 2024, điều về mức đóng |

**Bảng 4.14b Dữ liệu một bậc của biểu thuế thu nhập cá nhân**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Bậc thuế | Số thứ tự bậc. Cùng với ngày hiệu lực là duy nhất (QT-56) | Số nguyên | Có | 1 |
| 2 | Thu nhập từ | Thu nhập tính thuế mỗi tháng, đơn vị đồng. Bậc sau bắt đầu đúng bằng thu nhập đến của bậc liền trước (3e). | Số tiền, đồng, dạng 10.000.000 | Có | 0 |
| 3 | Thu nhập đến | Để trống ở bậc cao nhất | Số tiền, đồng | Không | 10.000.000 |
| 4 | Thuế suất | Phần trăm, từ 0 đến 100 (Biểu thuế, bước 3f) | Phần trăm, tối đa 2 chữ số thập phân | Có | 5 |
| 5 | Hiệu lực từ ngày | Chung cho cả biểu | Ngày, dd/mm/yyyy | Có | 01/01/2027 |
| 6 | Hiệu lực đến ngày | Hệ thống điền khi có biểu mới | Ngày, dd/mm/yyyy | Không | |
| 7 | Căn cứ pháp lý | Chung cho cả biểu: số hiệu văn bản và điều khoản (QT-56) | Chữ, tối đa 300 ký tự | Có | Luật **Thuế thu nhập cá nhân**, biểu thuế lũy tiến từng phần |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm tham số và đổi mức**

```mermaid
flowchart TD
S([Từ Release 2. Người có quyền Tạo bấm Thêm tham số,<br/>hoặc người có quyền Sửa bấm Đổi mức; nhập giá trị,<br/>ngày hiệu lực, căn cứ pháp lý, bấm Lưu]) --> A{"Dữ liệu hợp lệ?<br/>QT-55"}
A -->|Trùng mã và ngày hiệu lực| X1["Không lưu. Ngoại lệ 2a"]:::x
A -->|Hết hiệu lực trước ngày hiệu lực| X2["Không lưu. Ngoại lệ 2b"]:::x
A -->|Thiếu căn cứ pháp lý| X3["Không lưu. Ngoại lệ 2c"]:::x
A -->|Ngày thuộc kỳ đã khóa| X4["Không lưu. Ngoại lệ 2d"]:::x
A -->|Giá trị âm hoặc trên 100%| X5["Không lưu. Ngoại lệ 2e"]:::x
A -->|Chồng khoảng hiệu lực| X6["Không lưu. Ngoại lệ 2f"]:::x
A -->|Thiếu trường bắt buộc| X12["Không lưu, đánh dấu đỏ trường thiếu.<br/>Ngoại lệ 2g"]:::x
A -->|Hợp lệ| AH{"Ngày hiệu lực trước hôm nay,<br/>kỳ còn mở?"}
AH -->|Có| AQ{"Hộp xác nhận nêu số chứng từ đã ghi sổ<br/>từ ngày đó vẫn giữ mức cũ. Bấm Lưu?<br/>Ngoại lệ 2d"}
AQ -->|Không| AN["Không lưu"]:::s --> E5([Kết thúc]):::e
AQ -->|Có| B
AH -->|Không| B["Lưu mức mới Chờ xác nhận, gửi yêu cầu<br/>cho Tổng giám đốc công ty mẹ; phân hệ vẫn dùng mức cũ<br/>QT-55, QT-83"]:::s
B --> C{"Người đề nghị bấm Rút đề nghị<br/>trước khi có quyết định?"}
C -->|Có| C1{"Tổng giám đốc đã quyết<br/>(xác nhận hoặc từ chối) trước lúc rút?"}
C1 -->|Có| X7["Không rút. Ngoại lệ 6a"]:::x
C1 -->|Không| R["Yêu cầu Đã rút, bỏ mức chờ<br/>QT-55 h"]:::s --> E1([Kết thúc]):::e
C -->|Không| D{"Tổng giám đốc công ty mẹ<br/>xác nhận?"}:::a
D -->|Từ chối| X8["Mức mới không có hiệu lực, mức cũ giữ nguyên,<br/>tin Lark cho người đề nghị. Ngoại lệ 5a"]:::x
D -->|Xác nhận| F["Đóng dòng cũ ngày liền trước ngày hiệu lực mới,<br/>ghi nhật ký, đưa vào báo cáo ngoại lệ<br/>QT-03, QT-85"]:::s --> E2([Kết thúc]):::e
T([Người có quyền Sửa bấm Thay mức sai<br/>trên mức đã dùng để tính]) --> T1{"Đủ lý do và căn cứ pháp lý?"}
T1 -->|Không| X9["Không lưu. Thay mức sai, bước 2a"]:::x
T1 -->|Có| T2["Lưu mức thay thế cùng mã, cùng ngày hiệu lực,<br/>Chờ xác nhận<br/>QT-55, QT-83"]:::s --> T3{"Tổng giám đốc công ty mẹ<br/>xác nhận?"}:::a
T3 -->|Từ chối| X10["Mức cũ giữ nguyên.<br/>Thay mức sai, bước 4a"]:::x
T3 -->|Xác nhận| T4["Mức cũ chuyển Đã thay, chứng từ đã ghi sổ<br/>giữ số đã ghi; ghi nhật ký, báo cáo ngoại lệ<br/>QT-85"]:::s --> E3([Kết thúc]):::e
M([Sửa giá trị hoặc xóa một mức]) --> M1{"Mức đã dùng để tính?<br/>QT-03"}
M1 -->|Có| X11["Không lưu. Ngoại lệ 3a"]:::x
M1 -->|Không| M2["Sửa, xóa được, chờ Tổng giám đốc xác nhận<br/>như thêm mức mới<br/>QT-83"]:::s --> E4([Kết thúc]):::e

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
class T e
class M e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Biểu thuế thu nhập cá nhân**

```mermaid
flowchart TD
S([Từ Release 2. Người có quyền Tạo mở thẻ Biểu thuế<br/>thu nhập cá nhân, bấm Thêm biểu mới, nhập ngày hiệu lực,<br/>căn cứ pháp lý, các bậc theo Bảng 4.14b, bấm Lưu]) --> A{"Biểu hợp lệ?<br/>QT-56"}
A -->|Trùng bậc và ngày hiệu lực| X1["Không lưu. Biểu thuế, bước 3a"]:::x
A -->|Thu nhập đến không lớn hơn thu nhập từ| X2["Không lưu. Biểu thuế, bước 3b"]:::x
A -->|Thiếu căn cứ pháp lý| X3["Không lưu. Biểu thuế, bước 3c"]:::x
A -->|Bậc không nối liền bậc trước| X5["Không lưu. Biểu thuế, bước 3e"]:::x
A -->|Thiếu trường hoặc thuế suất ngoài 0 đến 100| X7["Không lưu. Biểu thuế, bước 3f"]:::x
A -->|Hợp lệ| B["Lưu cả biểu Chờ xác nhận, gửi một yêu cầu<br/>cho Tổng giám đốc công ty mẹ<br/>QT-56, QT-83"]:::s
B --> C{"Người đề nghị bấm Rút đề nghị?"}
C -->|Có| C1{"Tổng giám đốc đã quyết<br/>trước lúc rút?"}
C1 -->|Có| X8["Không rút. Ngoại lệ 6a"]:::x
C1 -->|Không| R["Đã rút đề nghị biểu thuế"]:::s --> E1([Kết thúc]):::e
C -->|Không| D{"Tổng giám đốc công ty mẹ<br/>xác nhận?"}:::a
D -->|Từ chối| X6["Biểu mới không có hiệu lực, biểu cũ giữ nguyên.<br/>Biểu thuế, bước 4a"]:::x
D -->|Xác nhận| F["Đóng các bậc của biểu cũ, ghi nhật ký,<br/>đưa biểu mới vào báo cáo ngoại lệ<br/>QT-03, QT-85"]:::s --> E2([Kết thúc]):::e
M([Sửa một bậc của biểu đã dùng để tính]) --> X4["Không lưu. Biểu thuế, bước 3d<br/>QT-03"]:::x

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
class M e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```
