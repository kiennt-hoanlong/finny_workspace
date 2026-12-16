# FIN-02 UC 4.6 Nối tài khoản sang MISA

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.6 Nối tài khoản sang MISA

Trên menu và màn hình hiện là "Nối tài khoản MISA". Tên use case là "Nối tài khoản sang MISA"; hai tên chỉ cùng một chức năng.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Nối tài khoản sang MISA |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần chọn tài khoản MISA cho từng tài khoản Finny. Mục đích: số liệu chuyển sang MISA vào đúng tài khoản Thông tư 133. Quy tắc theo điều kiện cho một tài khoản Finny chuyển sang nhiều tài khoản MISA. Đổi quy tắc theo ngày hiệu lực thì bút toán đã vào MISA không bị ảnh hưởng. |
| Tác nhân | Người có **quyền** Sửa: chọn, xác nhận gợi ý, sửa quy tắc, đổi từ ngày. Người có quyền Tạo: thêm quy tắc theo điều kiện, thêm **tài khoản MISA**. Người có quyền Xóa: xóa quy tắc, **ngừng dùng** hoặc xóa tài khoản MISA. |
| Mô tả ngắn | Với mỗi **tài khoản Finny** (**Thông tư 99**), người dùng chọn một hoặc nhiều **tài khoản MISA** (**Thông tư 133**). Các tài khoản MISA này nhận số liệu khi **chuyển sổ**. Người dùng cũng quản lý **danh mục** tài khoản MISA. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Danh mục tài khoản MISA và gợi ý nối đã **nạp sẵn**. |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02, chọn menu "Danh mục › Nối tài khoản MISA". Các nút chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-01 đến QT-04, QT-27 đến QT-33, QT-62, QT-85 |
| Kết quả | Mỗi tài khoản Finny có **quy tắc ngầm định** đã chọn. Mỗi lần chọn có người chọn và thời điểm chọn. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính (chọn tài khoản MISA)**

1. Đầu màn hình hiện số tài khoản còn Chưa chọn. Hệ thống liệt kê mỗi tài khoản Finny một dòng. Mỗi dòng có:
   - số hiệu, tên;
   - tài khoản MISA gợi ý;
   - tài khoản MISA đang chọn (ô thả xuống);
   - **cách chuyển**, **trạng thái chọn**;
   - người chọn, thời điểm chọn;
   - hiệu lực từ ngày.
2. Người dùng lọc theo trạng thái chọn, cách chuyển, phạm vi (dùng chung hoặc riêng một công ty). Mặc định các dòng Chưa chọn xếp trên cùng. Người dùng tìm theo số hiệu và tên, không phân biệt dấu. Hệ thống giữ các cấp trên như 4.1 bước 3. Mặc định chỉ hiện tài khoản Đang dùng; bộ lọc Trạng thái tài khoản cho xem cả tài khoản Ngừng dùng, dòng đó có nhãn Ngừng dùng. Ô đếm Chưa chọn không đếm tài khoản Ngừng dùng. Không có dòng khớp thì hiện "Không tìm thấy tài khoản phù hợp. Hãy đổi từ khóa hoặc bộ lọc".
3. Tại một dòng, người dùng làm một trong ba việc dưới đây. Ô thả xuống chỉ hiện tài khoản MISA Đang dùng. Gợi ý trỏ tới tài khoản MISA chưa có hoặc đã Ngừng dùng thì nút "Dùng gợi ý" mờ và dòng hiện "Tài khoản MISA 13881 chưa có trong danh mục. Hãy thêm ở thẻ Tài khoản MISA trước".
   - Bấm "Dùng gợi ý". Nút ẩn ở dòng đã Đang dùng gợi ý và dòng không có gợi ý. Nút mờ kèm câu của 4b khi quy tắc đã dùng cho bút toán đã vào MISA.
   - Chọn một tài khoản MISA khác trong ô thả xuống.
   - Chọn cách chuyển "Không chuyển".
4. Hệ thống kiểm tra theo các bước 4a, 4b, rồi lưu lựa chọn. Lựa chọn trùng với gợi ý thì trạng thái là Đang dùng gợi ý; khác gợi ý thì là Đã tự chọn (QT-30). Tài khoản có cách chuyển Không chuyển thì mọi **bút toán** có dòng ghi vào tài khoản đó không được chuyển sang **MISA** (QT-29). Các bút toán này nằm trong báo cáo của gói chuyển sổ để nhập tay vào MISA (FIN-20 FIN_Chuyen so MISA). Ví dụ **tài khoản** 412 có gợi ý Không chuyển:
   - bấm "Dùng gợi ý": cách chuyển theo gợi ý của tài khoản (riêng 412 là Không chuyển), trạng thái Đang dùng gợi ý;
   - chọn một tài khoản MISA: trạng thái Đã tự chọn;
   - chưa ai bấm: 412 vẫn Chưa chọn.
5. Hệ thống ghi người chọn, thời điểm chọn và nhật ký, rồi cập nhật số tài khoản còn Chưa chọn. Thay đổi được đưa vào báo cáo ngoại lệ của tháng (QT-85). Hệ thống hiện "Đã chọn tài khoản MISA 6421 cho tài khoản 6417", hoặc "Đã dùng gợi ý 1121 cho tài khoản 112". Dòng vừa đổi được chọn sẵn (QT-93 a).
6. Người có quyền Xuất dữ liệu bấm "Xuất ra Excel". Hệ thống xuất đúng dòng và cột đang lọc. Đầu tệp ghi công ty, ngày giờ xuất, người xuất; hệ thống ghi nhật ký Xuất dữ liệu, như 4.1 bước 6. Xong thì hiện "Đã xuất 152 dòng nối ra Excel". Bộ lọc không còn dòng thì không tạo tệp, hiện "Không có dòng nối nào để xuất. Hãy đổi bộ lọc". Lập tệp lỗi thì báo như 4.1 ngoại lệ 6b.

Quy tắc hiển thị: khi **tài khoản riêng của pháp nhân** chưa có quy tắc riêng, dòng hiện tài khoản MISA của **tài khoản cấp trên**. Dòng đó kèm ghi chú "theo tài khoản cấp trên" (QT-04).

**Luồng thử quy tắc**

1. Người dùng bấm "Thử quy tắc" trên màn hình.
2. Người dùng nhập một tài khoản Finny. Người dùng chọn thêm điều kiện nếu muốn, ví dụ loại tiền hoặc hạng mục chi phí.
3. Hệ thống xét các quy tắc của tài khoản đó theo thứ tự xét, như khi chuyển sổ (QT-28). Hệ thống hiện tài khoản MISA sẽ nhận số liệu và quy tắc đã khớp. Không điều kiện nào khớp thì hệ thống hiện kết quả của quy tắc ngầm định.
4. Thử quy tắc chỉ để xem. Hệ thống không lưu gì và không ghi nhật ký. Người có quyền Xem dùng được.

**Luồng thêm quy tắc theo điều kiện**

1. Người dùng bấm số hiệu một tài khoản Finny để mở chi tiết, rồi bấm "Thêm quy tắc".
2. Người dùng nhập các trường theo Bảng 4.6:
   - tài khoản MISA;
   - thứ tự xét;
   - điều kiện: **hạng mục chi phí**, hoặc điều kiện khác như phòng ban, **đối tượng công nợ**, **loại tiền**;
   - ghi chú điều kiện;
   - ngày hiệu lực;
   - phạm vi: dùng chung hoặc riêng một công ty.
3. Hệ thống kiểm tra, rồi lưu. Khi chuyển sổ (FIN-20), hệ thống xét các quy tắc theo thứ tự xét từ nhỏ đến lớn. Không điều kiện nào khớp thì hệ thống dùng quy tắc ngầm định (QT-28). Lưu xong hệ thống hiện "Đã thêm quy tắc chuyển 1121 cho loại tiền USD" và ở lại chi tiết tài khoản (QT-93 a).

**Luồng đổi quy tắc đã dùng cho bút toán đã vào MISA**

1. Người có quyền Sửa bấm "Đổi từ ngày" trên quy tắc, nhập ngày hiệu lực mới và tài khoản MISA mới. Hệ thống hỏi xác nhận "Đổi quy tắc của 1121 từ ngày 01/03/2027?" với nút "Đổi từ ngày" và "Không" (QT-93 d).
2. Hệ thống kiểm tra ngày hiệu lực mới không trùng ngày của dòng đã có và không trước ngày của dòng đã dùng để tính (bước 2a, 2b). Ngày mới được nằm giữa hai dòng đã có (QT-03 d).
3. Hệ thống đóng dòng liền trước: ngày hết hiệu lực là ngày liền trước ngày hiệu lực mới. Hệ thống tạo quy tắc mới có hiệu lực từ ngày đã nhập, hết hiệu lực ngày liền trước ngày của dòng liền sau nếu có (QT-03, QT-32). Xong thì hiện "Đã đổi quy tắc của 1121 từ ngày 01/03/2027".

Ở Release 0, quy tắc đã có trong một lượt xuất (QT-89 g) được coi như đã dùng (QT-32 c). Nút "Đổi từ ngày" hiện trên quy tắc đó. Người dùng vẫn sửa thẳng thì hệ thống hỏi xác nhận theo bước 4c.

**Luồng xóa quy tắc**

1. Người có quyền Xóa bấm "Xóa" trên một quy tắc chưa dùng cho bút toán nào đã vào MISA.
2. Hệ thống kiểm tra (bước 2a), xóa quy tắc và ghi nhật ký. Trước khi xóa, hệ thống hỏi "Xóa quy tắc của 1121 từ ngày 01/03/2027? Thao tác này không hoàn tác được". Quy tắc bị xóa là quy tắc mới thay cho quy tắc liền trước thì quy tắc liền trước được bỏ ngày hết hiệu lực. Xong thì hiện "Đã xóa quy tắc của 1121 từ ngày 01/03/2027".

**Luồng quản lý danh mục tài khoản MISA**

1. Người dùng mở thẻ "Tài khoản MISA". Hệ thống hiện cây tài khoản MISA **nạp sẵn** theo Thông tư 133: mã, tên, **tài khoản cấp trên**, trạng thái. Người dùng tìm theo mã và tên, không phân biệt dấu; hệ thống giữ các cấp trên như 4.1 bước 3.
2. Người có quyền Tạo thêm tài khoản MISA, người có quyền Sửa sửa tài khoản MISA (mã, tên, tài khoản cấp trên). Tài khoản MISA nằm trong quy tắc đã dùng (QT-32) hoặc trong một lượt xuất thì khóa ô mã, chỉ sửa tên và tài khoản cấp trên (QT-27 c). Mục đích là khớp với **hệ thống tài khoản** đang mở trên **MISA**. Xong thì hiện "Đã thêm tài khoản MISA 1112" hoặc "Đã lưu tài khoản MISA 1112".
3. Người có quyền Xóa ngừng dùng tài khoản MISA không còn dùng, hoặc bấm "Dùng lại" ở tài khoản MISA Ngừng dùng; xong thì hiện "Đã ngừng dùng tài khoản MISA 1112" hoặc "Đã dùng lại tài khoản MISA 1112". Người đó cũng xóa được tài khoản MISA chưa có trong quy tắc nào; xong thì hiện "Đã xóa tài khoản MISA 1112". Ngừng dùng và xóa đều hỏi xác nhận (QT-93 d). Tài khoản MISA còn quy tắc Đang dùng trỏ tới thì không ngừng dùng được (ngoại lệ Tài khoản MISA, bước 3b).

**Cờ cảnh báo trên màn hình**

- "Thiếu mặc định": dòng của tài khoản có quy tắc theo điều kiện mà chưa có quy tắc ngầm định. Cờ nhắc người dùng thêm quy tắc ngầm định, vì mỗi tài khoản phải có một quy tắc ngầm định dùng chung hoặc riêng của công ty (QT-28 c, QT-33). Ví dụ: tài khoản 111 chỉ có quy tắc với điều kiện ngoại tệ, chưa có quy tắc ngầm định thì dòng 111 hiện cờ này.
- Cảnh báo tài khoản đích 3388: khi tài khoản MISA được chọn là **3388** (Phải trả, phải nộp khác), hệ thống hiện cảnh báo trên dòng đó. Tài khoản này gom các khoản phải trả khác nên dễ che mất nội dung thật của khoản. Người dùng kiểm tra lại lựa chọn. Đây chỉ là cảnh báo, hệ thống không chặn lưu.

**Luồng ngoại lệ**

- 4a. Cách chuyển là Chuyển sang MISA mà chưa chọn tài khoản MISA: hệ thống không lưu, hiện "Chưa chọn tài khoản MISA. Hãy chọn tài khoản MISA hoặc chọn Không chuyển" (QT-29).
- 4b. Quy tắc đã dùng cho bút toán đã vào MISA: ô chọn bị khóa, hiện "Quy tắc đã dùng cho bút toán đã vào MISA, không sửa được. Hãy bấm Đổi từ ngày để thêm quy tắc mới" (QT-32). Người không có quyền Sửa không thấy nút Đổi từ ngày nên thấy "Quy tắc đã dùng cho bút toán đã vào MISA, không sửa được. Hãy nhờ người có quyền Sửa đổi từ ngày".
- Xóa quy tắc, bước 2b. Quy tắc đã dùng cho bút toán đã vào MISA, hoặc đã có trong lượt xuất ở Release 0: hệ thống không xóa. Hệ thống hiện "Quy tắc đã dùng cho bút toán đã vào MISA nên không xóa được. Hãy bấm Đổi từ ngày để thêm quy tắc mới" (QT-32 a, c). Người không có quyền Sửa thấy "Quy tắc đã dùng cho bút toán đã vào MISA nên không xóa được. Hãy nhờ người có quyền Sửa đổi từ ngày".
- 4c. Release 0, người dùng sửa thẳng một quy tắc đã có trong lượt xuất: hệ thống hỏi "Quy tắc này đã dùng trong lượt xuất kỳ 01/2027. Sửa thẳng sẽ làm tệp xuất lại của kỳ đó khác tệp đã nhập vào MISA. Hãy dùng Đổi từ ngày. Vẫn sửa thẳng?", với hai nút "Vẫn sửa" và "Không" (QT-32 c, QT-93 d). Người dùng xác nhận thì hệ thống lưu, ghi nhật ký và hiện "Đã lưu quy tắc chuyển 1121"; không xác nhận thì không lưu.
- Thêm quy tắc, bước 3a. Quy tắc mới trùng quy tắc đã có ở cả năm điểm (công ty, tài khoản, hạng mục chi phí, thứ tự xét, ngày hiệu lực) và cả ba điều kiện phòng ban, đối tượng công nợ, loại tiền (QT-31 a, c). Hệ thống không lưu, hiện "Đã có quy tắc cùng điều kiện, thứ tự xét và ngày hiệu lực cho tài khoản này. Hãy đổi điều kiện, thứ tự xét hoặc ngày hiệu lực" (QT-31).
- Thêm quy tắc, bước 3b. Quy tắc đánh dấu ngầm định mà có điều kiện: hệ thống không lưu, hiện "Quy tắc ngầm định không có điều kiện. Hãy bỏ điều kiện". Đánh dấu ngầm định cho quy tắc khác cùng phạm vi và cùng ngày hiệu lực thì hệ thống hỏi rồi bỏ đánh dấu ở quy tắc ngầm định cũ.
- Đổi từ ngày, bước 2a. Ngày hiệu lực mới trước hoặc bằng ngày của dòng đã dùng để tính: hệ thống không lưu, hiện "Ngày hiệu lực mới phải sau ngày 01/01/2027 của quy tắc đã dùng. Hãy chọn ngày khác" (QT-03 d).
- Đổi từ ngày, bước 2b. Ngày hiệu lực mới trùng ngày của một dòng đã có: hệ thống không lưu, hiện "Ngày hiệu lực 01/04/2027 trùng ngày của dòng đã có. Hãy chọn ngày khác" (QT-03 d).
- Tài khoản MISA, bước 2b. Sửa mã tài khoản MISA đã nằm trong quy tắc đã dùng hoặc trong một lượt xuất: hệ thống không lưu, hiện "Tài khoản MISA 3385 đã dùng trong quy tắc chuyển nên không sửa được mã. Hãy thêm tài khoản MISA mới rồi bấm Đổi từ ngày ở quy tắc".
- Tài khoản MISA, bước 3b. Ngừng dùng tài khoản MISA còn quy tắc Đang dùng trỏ tới: hệ thống không đổi trạng thái, hiện "Tài khoản MISA 1112 đang được dùng ở 3 quy tắc chuyển. Hãy đổi các quy tắc đó trước", kèm danh sách quy tắc.
- Xóa quy tắc, bước 2a. Người dùng xóa quy tắc ngầm định duy nhất của một tài khoản trong phạm vi đang xem: hệ thống không xóa (QT-28). Hệ thống hiện "Đây là quy tắc ngầm định duy nhất của tài khoản trong phạm vi này nên không xóa được. Hãy sửa quy tắc này".
- Tài khoản MISA, bước 2a. Mã đã tồn tại: hệ thống không lưu, hiện "Mã tài khoản MISA đã tồn tại. Hãy nhập mã khác" (QT-27).
- Tài khoản MISA, bước 3a. Người dùng xóa tài khoản MISA đã có trong quy tắc chuyển: hệ thống không xóa. Hệ thống hiện "Tài khoản MISA đã được dùng trong quy tắc chuyển nên không xóa được. Hãy ngừng dùng tài khoản này".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Tài khoản 111 chỉ có quy tắc điều kiện ngoại tệ, chưa có quy tắc ngầm định. | Mở màn hình nối; sau đó xuất kỳ có phát sinh ở 111 (QT-33, QT-89 d). | Dòng 111 hiện cờ "Thiếu mặc định"; xuất bị chặn, hiện "Tài khoản 111 chưa có quy tắc ngầm định còn hiệu lực ở ngày 15/01/2027. Hãy thêm quy tắc rồi xuất lại". |
| 2 | Gợi ý của 113 là 13881 mà tài khoản MISA 13881 chưa có. | Bấm "Dùng gợi ý" ở dòng 113. | Nút mờ, hiện "Tài khoản MISA 13881 chưa có trong danh mục. Hãy thêm ở thẻ Tài khoản MISA trước". |
| 3 | Công ty Mindra có quy tắc riêng thứ tự xét 5 và quy tắc dùng chung thứ tự xét 1 cùng khớp một dòng bút toán. | Xuất kỳ có dòng bút toán đó. | Dùng quy tắc riêng thứ tự xét 5 (QT-31 b). |
| 3a | Mindra có hai quy tắc riêng của 1121 cùng thứ tự xét 2: quy tắc tạo trước điều kiện loại tiền USD, quy tắc tạo sau điều kiện phòng Kinh doanh. | Xuất kỳ có dòng 1121 bằng USD của phòng Kinh doanh. | Dùng quy tắc tạo trước, điều kiện USD (QT-31 b). |

**Bảng 4.6 Dữ liệu quy tắc chuyển tài khoản sang MISA**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm, hoặc riêng một công ty. Mặc định theo phạm vi của tài khoản Finny: tài khoản riêng thì riêng công ty đang chọn, tài khoản dùng chung thì Dùng chung cả nhóm. Chọn riêng thì công ty cố định theo công ty đang chọn | Ô chọn | Có | Dùng chung cả nhóm |
| 2 | Tài khoản Finny | Tài khoản theo Thông tư 99 | Ô chọn tài khoản | Có | 3386 |
| 3 | Tài khoản MISA gợi ý | Hệ thống nạp theo bảng nối Thông tư 99 sang Thông tư 133 của doanh nghiệp. Chỉ xem | Chữ, chỉ xem | Không | 3385 |
| 4 | Cách chuyển | Chuyển sang MISA (mặc định) hoặc Không chuyển. Chọn Không chuyển thì cả bút toán có dòng ghi vào tài khoản này không được chuyển (QT-29) | Ô chọn | Có | Chuyển sang MISA |
| 5 | Tài khoản MISA | Chọn trong danh mục tài khoản MISA. Bắt buộc khi cách chuyển là Chuyển sang MISA (QT-29) | Ô chọn tài khoản MISA | Tùy trường 4 | 3385 |
| 6 | Quy tắc ngầm định | Dùng khi không điều kiện nào khớp. Quy tắc đầu tiên của tài khoản trong mỗi phạm vi mặc định Có; quy tắc thêm sau mặc định Không. Quy tắc ngầm định không có điều kiện (bước 3b) | Ô đánh dấu, Có hoặc Không | Có | Có |
| 7 | Thứ tự xét | Số nguyên, số nhỏ xét trước | Số nguyên | Có | 1 |
| 8 | Hạng mục chi phí | Điều kiện hay gặp nhất. Chỉ áp dụng cho dòng có hạng mục này | Ô chọn hạng mục | Không | |
| 9 | Điều kiện khác | Ba ô riêng, mỗi ô không bắt buộc: Phòng ban (danh mục FIN-01 FIN_Quan tri va phan quyen), Đối tượng công nợ (danh mục FIN-03 FIN_Danh ba doi tac), Loại tiền (4.13). Ba ô tính vào phép so trùng (QT-31 c) | Ba ô chọn | Không | |
| 10 | Ghi chú điều kiện | Diễn giải điều kiện bằng lời | Chữ, nhiều dòng | Không | Áp dụng cho mọi dòng của tài khoản |
| 11 | Hiệu lực từ ngày | Ngày quy tắc bắt đầu áp dụng. Quy tắc nạp sẵn lấy ngày bắt đầu **năm tài chính** đầu tiên | Ngày, dạng ngày/tháng/năm | Có | 01/01/2027 |
| 12 | Hiệu lực đến ngày | Hệ thống điền khi quy tắc bị thay bằng quy tắc mới | Ngày, dạng ngày/tháng/năm, chỉ xem | Không | |
| 13 | Trạng thái chọn | Đang dùng gợi ý, Đã tự chọn, Chưa chọn. Hệ thống ghi | Chữ, chỉ xem | Có | Chưa chọn |

Gợi ý nạp sẵn theo bảng nối của doanh nghiệp (bản 04/12/2026):

- 111 sang 1111, 1112 và 112 sang 1121, 1122, theo loại tiền;
- 113 sang 13881 "Tiền đang chuyển", tài khoản con của 1388 Kế toán trưởng mở trên MISA (Thông tư 133 không có tài khoản tiền đang chuyển), Kế toán trưởng xác nhận lại theo bảng nối;
- 211 sang 2111, 212 sang 2112, 213 sang 2113;
- 221, 222 sang 2281;
- 1282, 1283 sang 1288;
- 244 sang 1386;
- 2414 sang 2413;
- 3386 sang 3385 và 344 sang 3386 (hai số hiệu này lệch nhau giữa hai chế độ);
- 343 sang 3411;
- 3525 sang 3524;
- 511 sang 5113; 5111 sang 5111, 5113 sang 5113; 521 sang 511 (Chưa chọn), các tài khoản con 5211, 5212, 5213 theo quy tắc của 521 (QT-30 g);
- 621, 622, 627 sang 154;
- các tài khoản cấp 2 của 641 sang 6421;
- các tài khoản cấp 2 của 642 sang 6422;
- các tài khoản cấp 2 của 821 sang 821.

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Chọn tài khoản MISA cho một tài khoản Finny**

```mermaid
flowchart TD
S([Mở Danh mục, Nối tài khoản MISA]) --> A["Đầu màn hình hiện số tài khoản Chưa chọn. Mỗi tài khoản Finny một dòng:<br/>số hiệu, tên, gợi ý, tài khoản MISA đang chọn, cách chuyển, trạng thái chọn,<br/>người chọn, thời điểm chọn, hiệu lực từ ngày. Tài khoản riêng chưa có<br/>quy tắc riêng hiện theo tài khoản cấp trên. Cờ Thiếu mặc định<br/>QT-04, QT-30, QT-33"]:::s
A --> B["Lọc, tìm, chọn một dòng. Dòng Chưa chọn xếp trên cùng"]:::u
B --> C{"Quy tắc đã dùng cho<br/>bút toán đã vào MISA?<br/>QT-32"}
C -->|Có| C1["Ô chọn bị khóa, hiện câu báo. Đổi bằng<br/>luồng Đổi từ ngày. Ngoại lệ 4b"]:::x --> E0([Kết thúc]):::e
C -->|Không, nhưng quy tắc đã có trong lượt xuất| C2{"Release 0: người dùng vẫn sửa thẳng<br/>quy tắc đã có trong lượt xuất?<br/>QT-32"}
C2 -->|Không| E1([Kết thúc]):::e
C2 -->|Có| C3{"Hỏi xác nhận: tệp xuất lại của kỳ sẽ khác<br/>tệp đã nhập vào MISA. Bấm Vẫn sửa?<br/>Ngoại lệ 4c"}
C3 -->|Có| C4["Lưu, ghi nhật ký,<br/>hiện Đã lưu quy tắc chuyển<br/>QT-62"]:::s --> E5([Kết thúc]):::e
C3 -->|Không| C5["Không lưu"]:::s --> E6([Kết thúc]):::e
C -->|Không| D{"Làm việc nào?"}
D -->|Dùng gợi ý| D0{"Gợi ý trỏ tới tài khoản MISA<br/>chưa có hoặc Ngừng dùng?"}
D0 -->|Có| D00["Nút Dùng gợi ý mờ, hiện tài khoản MISA<br/>chưa có trong danh mục, thêm ở thẻ Tài khoản MISA"]:::x --> E7([Kết thúc]):::e
D0 -->|Không| D1["Lấy đúng gợi ý, kể cả gợi ý Không chuyển.<br/>Trạng thái Đang dùng gợi ý<br/>QT-30"]:::s --> L
D -->|Chọn Không chuyển| D2["Cách chuyển Không chuyển: bút toán ghi vào tài khoản<br/>không chuyển sang MISA, vào báo cáo của gói chuyển sổ<br/>QT-29"]:::s --> D3
D -->|Chọn tài khoản MISA khác| F{"Cách chuyển là Chuyển sang MISA<br/>mà chưa chọn tài khoản MISA?<br/>QT-29"}
F -->|Có| X1["Không lưu.<br/>Ngoại lệ 4a"]:::x
F -->|Không| F2["Tài khoản MISA là 3388 thì cảnh báo trên dòng,<br/>không chặn lưu"]:::s --> D3
D3["Lựa chọn khác gợi ý thì Đã tự chọn,<br/>trùng gợi ý thì Đang dùng gợi ý<br/>QT-30"]:::s --> L
L["Ghi người chọn, thời điểm chọn, nhật ký.<br/>Cập nhật số tài khoản Chưa chọn, vào báo cáo ngoại lệ tháng.<br/>Hiện câu báo, chọn sẵn dòng vừa đổi<br/>QT-62, QT-85, QT-93"]:::s --> E2([Kết thúc]):::e
X([Người có quyền Xuất dữ liệu bấm Xuất ra Excel]) --> XA{"Bộ lọc còn dòng?"}
XA -->|Không| XB["Không tạo tệp, hiện Không có dòng nối nào để xuất"]:::x --> E8([Kết thúc]):::e
XA -->|Có| XC["Xuất dòng, cột đang lọc, ghi nhật ký Xuất dữ liệu,<br/>hiện Đã xuất. Lập tệp lỗi thì báo như 4.1"]:::s --> E9([Kết thúc]):::e
T([Bấm Thử quy tắc, nhập tài khoản Finny và điều kiện]) --> T1["Xét quy tắc theo thứ tự xét như khi chuyển sổ, hiện tài khoản MISA<br/>và quy tắc khớp; không khớp thì theo quy tắc ngầm định.<br/>Chỉ xem, không lưu, không ghi nhật ký<br/>QT-28"]:::s --> E10([Kết thúc]):::e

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

**Sơ đồ luồng: Thêm, đổi và xóa quy tắc**

```mermaid
flowchart TD
S([Mở chi tiết một tài khoản Finny]) --> A{"Việc cần làm?"}
A -->|Thêm quy tắc| T1["Nhập tài khoản MISA, thứ tự xét, điều kiện,<br/>ghi chú, ngày hiệu lực, phạm vi. Bấm Lưu<br/>QT-28"]:::u
T1 --> T2{"Trùng công ty, tài khoản, hạng mục, thứ tự xét,<br/>ngày hiệu lực và cả phòng ban, đối tượng công nợ,<br/>loại tiền?<br/>QT-31"}
T2 -->|Có| X1["Không lưu.<br/>Thêm quy tắc, bước 3a"]:::x
T2 -->|Không| T4{"Đánh dấu ngầm định mà có điều kiện?<br/>QT-28"}
T4 -->|Có| X4["Không lưu.<br/>Thêm quy tắc, bước 3b"]:::x
T4 -->|Không| T5{"Đánh dấu ngầm định cho quy tắc khác<br/>cùng phạm vi, cùng ngày hiệu lực?"}
T5 -->|Có| T6["Hỏi rồi bỏ đánh dấu ở<br/>quy tắc ngầm định cũ"]:::s --> T3
T5 -->|Không| T3["Lưu, ghi nhật ký, hiện Đã thêm quy tắc chuyển,<br/>ở lại chi tiết tài khoản<br/>QT-62, QT-93"]:::s --> E1([Kết thúc]):::e
A -->|Đổi từ ngày| D1["Người có quyền Sửa nhập ngày hiệu lực mới,<br/>tài khoản MISA mới<br/>QT-32"]:::u
D1 --> D0{"Hỏi xác nhận Đổi quy tắc từ ngày.<br/>Bấm Đổi từ ngày?<br/>QT-93"}
D0 -->|Không| D00["Không lưu"]:::s --> E5([Kết thúc]):::e
D0 -->|Có| D2{"Ngày mới sau ngày của dòng<br/>đã dùng để tính?<br/>QT-03"}
D2 -->|Không| X2["Không lưu.<br/>Đổi từ ngày, bước 2a"]:::x
D2 -->|Có| D4{"Ngày mới trùng ngày<br/>của dòng đã có?<br/>QT-03"}
D4 -->|Có| X5["Không lưu.<br/>Đổi từ ngày, bước 2b"]:::x
D4 -->|Không| D3["Đóng dòng liền trước ở ngày liền trước ngày mới.<br/>Tạo quy tắc mới từ ngày đã nhập, hết hiệu lực ngày liền trước<br/>dòng liền sau nếu có. Hiện Đã đổi quy tắc<br/>QT-03, QT-32"]:::s --> E2([Kết thúc]):::e
A -->|Xóa quy tắc| R0{"Quy tắc đã dùng cho bút toán đã vào MISA,<br/>hoặc có trong lượt xuất ở Release 0?<br/>QT-32"}
R0 -->|Có| X6["Không xóa, hướng dẫn Đổi từ ngày.<br/>Xóa quy tắc, bước 2b"]:::x
R0 -->|Không| R1{"Là quy tắc ngầm định duy nhất<br/>của tài khoản trong phạm vi đang xem?<br/>QT-28"}
R1 -->|Có| X3["Không xóa.<br/>Xóa quy tắc, bước 2a"]:::x
R1 -->|Không| R2["Hỏi xác nhận, xóa, ghi nhật ký. Quy tắc bị xóa thay<br/>quy tắc liền trước thì quy tắc liền trước được bỏ ngày hết hiệu lực.<br/>Hiện Đã xóa quy tắc<br/>QT-62, QT-93"]:::s --> E3([Kết thúc]):::e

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

**Sơ đồ luồng: Danh mục tài khoản MISA**

```mermaid
flowchart TD
S([Mở thẻ Tài khoản MISA]) --> A["Hiện cây tài khoản MISA nạp sẵn theo<br/>Thông tư 133: mã, tên, cấp trên, trạng thái"]:::s
A --> B{"Việc cần làm?"}
B -->|Thêm hoặc sửa| C{"Mã đã tồn tại?<br/>QT-27"}
C -->|Có| X1["Không lưu.<br/>Tài khoản MISA, bước 2a"]:::x
C -->|Không| C2{"Sửa mã của tài khoản MISA đã nằm trong<br/>quy tắc đã dùng hoặc lượt xuất?<br/>QT-27"}
C2 -->|Có| X4["Không lưu, ô mã bị khóa.<br/>Tài khoản MISA, bước 2b"]:::x
C2 -->|Không| C1["Lưu, ghi nhật ký, hiện Đã thêm hoặc Đã lưu<br/>QT-62"]:::s --> E1([Kết thúc]):::e
B -->|Xóa| D{"Đã có trong<br/>quy tắc chuyển?<br/>QT-27"}
D -->|Có| X2["Không xóa, hãy ngừng dùng.<br/>Tài khoản MISA, bước 3a"]:::x
D -->|Không| D1["Hỏi xác nhận, xóa, ghi nhật ký,<br/>hiện Đã xóa tài khoản MISA<br/>QT-62, QT-93"]:::s --> E2([Kết thúc]):::e
B -->|Ngừng dùng| F0{"Còn quy tắc Đang dùng<br/>trỏ tới?"}
F0 -->|Có| X3["Không đổi trạng thái, kèm danh sách quy tắc.<br/>Tài khoản MISA, bước 3b"]:::x
F0 -->|Không| F["Hỏi xác nhận, Ngừng dùng: không hiện trong ô chọn,<br/>quy tắc cũ giữ nguyên. Ghi nhật ký, hiện Đã ngừng dùng<br/>QT-02, QT-62, QT-93"]:::s --> E3([Kết thúc]):::e
B -->|Dùng lại| G["Trở về Đang dùng, ghi nhật ký,<br/>hiện Đã dùng lại tài khoản MISA<br/>QT-62"]:::s --> E4([Kết thúc]):::e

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
