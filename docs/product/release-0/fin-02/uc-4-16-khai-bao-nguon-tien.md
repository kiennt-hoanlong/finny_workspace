# FIN-02 UC 4.16 Khai báo nguồn tiền

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.16 Khai báo nguồn tiền

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo nguồn tiền |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo nguồn tiền của từng công ty và chờ Tổng giám đốc xác nhận. Mục đích: ghi bút toán tiền theo từng quỹ, từng tài khoản ngân hàng mà Tổng giám đốc đã biết. |
| Tác nhân | Người có **quyền** Tạo: thêm.<br>Người có quyền Sửa: sửa, đổi **người giữ quỹ**.<br>Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa.<br>Người đề nghị: rút đề nghị đang chờ.<br>Tổng giám đốc: xác nhận, nhận **thông báo kiểm soát**. |
| Mô tả ngắn | Người dùng khai báo quỹ tiền mặt, **tài khoản** ngân hàng, ví điện tử của từng công ty. **Dòng bút toán** của tài khoản 111, 112 phải chọn **nguồn tiền**. Bốn việc sau chỉ có hiệu lực sau khi Tổng giám đốc xác nhận: tạo nguồn tiền, đổi người giữ quỹ, ngừng dùng, dùng lại. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Công ty có người dùng đang hoạt động đủ điều kiện giữ quỹ (QT-80). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Nguồn tiền". Các nút "Thêm nguồn tiền", "Sửa", "Đổi người giữ quỹ", "Ngừng dùng", "Dùng lại", "Xóa" chỉ hiện với người có quyền tương ứng. Nút "Rút đề nghị" chỉ hiện với người đề nghị. Nút "Hiện" ở số tài khoản chỉ hiện với người chỉ có quyền Xem, vì người có quyền Tạo hoặc Sửa đã thấy đủ số (QT-59 k). |
| Quy tắc áp dụng | QT-02, QT-59 đến QT-62, QT-77, QT-80, QT-83 đến QT-85 |
| Kết quả | Sau khi Tổng giám đốc xác nhận, nguồn tiền ở trạng thái Đang dùng. Nguồn tiền đó chọn được trên **bút toán** của công ty đó. |
| Kết quả khi thất bại | Nguồn tiền không đổi. Nguồn tiền mới bị Tổng giám đốc từ chối thì không bao giờ chọn được trên bút toán. |

**Luồng chính**

1. Hệ thống hiện danh sách nguồn tiền của công ty đang chọn. Mỗi dòng có: mã, tên, loại nguồn, ngân hàng, số tài khoản, **loại tiền**, tài khoản kế toán, **người giữ quỹ**, trạng thái. Mỗi dòng có liên kết "Xem sổ" mở sổ chi tiết đã lọc sẵn nguồn tiền đó ở FIN-13 FIN_But toan va so cai, kỳ đang mở. Người không có quyền Xem ở FIN-13 thì không thấy liên kết. Số tài khoản hiện che, chỉ còn 4 chữ số cuối, với người chỉ có quyền Xem; người có quyền Tạo hoặc Sửa thấy đủ số; bấm "Hiện" thì ghi nhật ký (QT-59 k). Danh sách sắp theo mã. Người dùng lọc theo loại nguồn, trạng thái, và bộ lọc "Thiếu tệp" cho nguồn tiền ngân hàng chưa có tệp xác nhận mở tài khoản; mặc định ẩn Ngừng dùng. Nguồn tiền Ngừng dùng chỉ hiện khi lọc, có nhãn Ngừng dùng và nút "Dùng lại". Công ty chưa có nguồn tiền thì hiện "Hoàn Long chưa có nguồn tiền. Bấm Thêm nguồn tiền để khai báo trước khi ghi bút toán tiền".
2. Người có quyền Tạo bấm "Thêm nguồn tiền", nhập các trường theo Bảng 4.16, rồi bấm "Lưu".
   - Ô tài khoản kế toán hiện mọi **tài khoản được hạch toán**, gồm **tài khoản dùng chung** và **tài khoản riêng của pháp nhân**. Các tài khoản thuộc nhóm 111, 112 (ví dụ 1111, 1121, 1122) đứng đầu danh sách, dưới nhãn "Gợi ý". Các tài khoản còn lại xếp bên dưới theo số hiệu. Danh sách không bị giới hạn ở nhóm gợi ý. Hệ thống chỉ kiểm tra tài khoản có hợp lệ hay không khi người dùng bấm "Lưu" (bước 3b). Ô này bắt buộc. Quỹ tiền mặt chỉ gắn tài khoản thuộc 111; nguồn ngân hàng, ví điện tử gắn 112. Nguồn ngoại tệ gắn tài khoản ngoại tệ 1112, 1122 (3i, 3j).
   - Ô người giữ quỹ bắt buộc, điền sẵn Kế toán trưởng. Ô này chỉ hiện người dùng đang hoạt động đủ điều kiện giữ quỹ tại công ty (QT-80). Công ty có đánh dấu Được kiêm nhiệm thì đó là người giữ **vai trò** Kế toán, **Kế toán trưởng** hoặc **Thủ quỹ**. Công ty không có đánh dấu này thì chỉ là người giữ vai trò Thủ quỹ.
- Ô Ngân hàng và Số tài khoản chỉ hiện khi loại nguồn là Ngân hàng hoặc Ví điện tử. Với Ví điện tử, ô Ngân hàng đổi tên thành Nhà cung cấp ví, chọn trong danh mục ngân hàng hoặc gõ tên.
3. Hệ thống kiểm tra (các bước 3a đến 3k), rồi lưu nguồn tiền ở trạng thái Chờ xác nhận và ghi nhật ký. Hệ thống gửi yêu cầu xác nhận cho Tổng giám đốc (QT-59, QT-83). Màn hình hiện "Đã gửi Tổng giám đốc xác nhận nguồn tiền VCB-HL". Nguồn tiền Chờ xác nhận chưa chọn được trên bút toán. Biểu mẫu đóng, dòng mới có nhãn Chờ xác nhận được chọn sẵn (QT-93 a).
   Rút đề nghị (thay cho bước 4): trong lúc chờ, người đề nghị bấm "Rút đề nghị" trên dòng đó. Hệ thống chuyển yêu cầu sang Đã rút, bỏ nguồn tiền khỏi danh mục (QT-59 j), hiện "Đã rút đề nghị VCB2-HL", về danh sách và chọn dòng liền trên vì nguồn tiền đã bỏ (QT-93 b).
4. Tổng giám đốc xác nhận (FIN-21 FIN_Nhat ky va kiem toan). Nguồn tiền chuyển sang Đang dùng. Người đề nghị nhận tin Lark về kết quả (QT-84 g). Người giữ quỹ nhận tin Lark "Bạn được giao giữ quỹ TM-HL của Hoàn Long từ 05/01/2027. Hãy mở Finny để xem mức tồn quỹ tối đa" (QT-80 g). Người giữ quỹ không có quyền Xem ở hàng FIN-02 tại công ty đó, ví dụ chỉ giữ vai trò Thủ quỹ ở Release 0, thì câu cuối của tin là "Hãy hỏi Kế toán trưởng mức tồn quỹ tối đa", và nút "Mở trong Finny" mở trang Hồ sơ của tôi thay cho màn hình Nguồn tiền.
5. Hệ thống tự thêm ngân hàng của nguồn tiền vào danh sách **ngân hàng lấy tỷ giá** của công ty, theo loại tiền. Việc này xảy ra khi thỏa cả ba điều:
   - nguồn tiền có loại tiền là **ngoại tệ**;
   - nguồn tiền có ngân hàng;
   - ngân hàng đó chưa có trong danh sách của loại tiền đó (QT-77).

**Luồng sửa, đổi người giữ quỹ, ngừng dùng**

1. Người có quyền Sửa sửa nguồn tiền. Nguồn tiền đã được Tổng giám đốc xác nhận, hoặc đã có dòng bút toán, thì năm ô bị khóa: loại nguồn, ngân hàng, số tài khoản, loại tiền, tài khoản kế toán (QT-59 f). Các trường khác lưu ngay, có ghi nhật ký và gửi thông báo kiểm soát. Đổi **mức tồn quỹ tối đa** cũng gửi thông báo kiểm soát (QT-84). Người giữ quỹ nhận tin Lark "Mức tồn quỹ tối đa của quỹ TM-HL của Hoàn Long vừa được đổi. Hãy mở Finny để xem mức mới" (QT-80 g). Người giữ quỹ không có quyền Xem ở hàng FIN-02 thì câu cuối là "Hãy hỏi Kế toán trưởng mức mới".  Lưu xong hiện "Đã lưu nguồn tiền VCB-HL".
2. Người có quyền Sửa đổi người giữ quỹ sang một người dùng khác đủ điều kiện theo QT-80. Việc đổi ở trạng thái Chờ xác nhận. Việc đổi chỉ có hiệu lực khi Tổng giám đốc xác nhận (QT-80, QT-83). Khi đó người giữ quỹ mới nhận tin như bước 4 của luồng chính. Người giữ quỹ cũ nhận tin "Quỹ TM-HL của Hoàn Long đã giao cho người giữ quỹ mới từ 05/01/2027. Hãy bàn giao quỹ" (QT-80 g). Lưu đề nghị xong, màn hình hiện "Đã gửi Tổng giám đốc xác nhận đổi người giữ quỹ TM-HL"; dòng có nhãn Chờ xác nhận đổi người giữ quỹ. Trong lúc chờ, người đề nghị bấm "Rút đề nghị" trên dòng đó; màn hình hiện "Đã rút đề nghị đổi người giữ quỹ TM-HL".
3. Người có quyền Xóa bấm "Ngừng dùng" trên nguồn tiền có **số dư** trên sổ bằng 0. Đề nghị này chờ Tổng giám đốc xác nhận. Sau khi xác nhận, nguồn tiền Ngừng dùng không chọn được trên **chứng từ** mới. Bấm "Dùng lại" cũng cần Tổng giám đốc xác nhận (QT-59). Khi bấm "Ngừng dùng", màn hình hiện "Đã gửi Tổng giám đốc xác nhận ngừng dùng nguồn tiền VCB-HL". Khi bấm "Dùng lại", màn hình hiện "Đã gửi Tổng giám đốc xác nhận dùng lại nguồn tiền VCB-HL". Người đề nghị bấm "Rút đề nghị" trên dòng đang chờ thì hiện "Đã rút đề nghị ngừng dùng nguồn tiền VCB2-HL" hoặc "Đã rút đề nghị dùng lại nguồn tiền VCB2-HL", nguồn tiền giữ trạng thái cũ (QT-83 c).
4. Người có quyền Xóa bấm "Xóa" trên nguồn tiền chưa được dùng. Hệ thống xóa và ghi nhật ký. Hộp xác nhận theo QT-93 d. Xong thì hiện "Đã xóa nguồn tiền VCB2-HL".

Danh sách mọi nguồn tiền kèm số dư cuối kỳ nằm trong **báo cáo ngoại lệ hằng tháng**. Tổng giám đốc dùng danh sách này để so với các tài khoản ngân hàng công ty thật sự có (QT-85).

**Luồng ngoại lệ**

- 3a. Mã đã có ở công ty này: hệ thống không lưu, hiện "Mã nguồn tiền đã tồn tại ở công ty này. Hãy nhập mã khác" (QT-59).
- 3b. Tài khoản kế toán không thuộc nhóm 111, 112: hệ thống không lưu, hiện "Nguồn tiền chỉ gắn tài khoản thuộc nhóm 111, 112. Hãy chọn tài khoản 111 hoặc 112" (QT-60). Tiền gửi có kỳ hạn ghi tài khoản 1281, không khai báo là nguồn tiền; từ Release 1 khai ở danh sách Tiền gửi có kỳ hạn (FIN-10 QT-32).
- 3c. Loại nguồn là Ngân hàng mà thiếu ngân hàng hoặc số tài khoản: hệ thống không lưu, hiện "Nguồn tiền ngân hàng chưa có ngân hàng hoặc số tài khoản. Hãy chọn ngân hàng và nhập số tài khoản".
- 3d. **Số dư** tối thiểu hoặc mức tồn quỹ tối đa âm: hệ thống không lưu, hiện "Giá trị không được nhỏ hơn 0. Hãy nhập lại".
- 3e. Loại nguồn là Tiền mặt mà chưa nhập mức tồn quỹ tối đa, hoặc nhập 0: hệ thống không lưu, hiện "Quỹ tiền mặt chưa có mức tồn quỹ tối đa lớn hơn 0. Hãy nhập mức tồn quỹ tối đa" (QT-59).
- 3f. Loại nguồn là Ngân hàng, thiếu tệp xác nhận mở tài khoản: hệ thống vẫn lưu, nguồn tiền hiện nhãn "Thiếu tệp" và nhắc "Chưa có tệp xác nhận mở tài khoản của ngân hàng. Nên đính kèm tệp" (QT-59). (Bỏ theo quyết định 10/12/2026: chặn lưu khi thiếu tệp.)
- 3g. Người giữ quỹ để trống, hoặc không phải người dùng đang hoạt động đủ điều kiện giữ quỹ: hệ thống không lưu (QT-80). Công ty có đánh dấu Được kiêm nhiệm: hiện "Người giữ quỹ phải là người dùng đang giữ vai trò Kế toán, Kế toán trưởng hoặc Thủ quỹ tại Hoàn Long. Hãy chọn người khác". Công ty không có đánh dấu này: hiện "Người giữ quỹ phải là người dùng đang giữ vai trò Thủ quỹ tại Hoàn Long. Hãy chọn người khác".
- 3h. Chưa nhập Tên nguồn tiền: hệ thống không lưu, hiện "Chưa nhập Tên nguồn tiền. Hãy nhập Tên nguồn tiền".
- 3i. Tài khoản kế toán không hợp loại nguồn hoặc loại tiền: hệ thống không lưu. Hệ thống hiện "Quỹ tiền mặt gắn 111; ngân hàng, ví gắn 112; ngoại tệ gắn 1112 hoặc 1122. Hãy chọn lại".
- 3j. Chưa chọn tài khoản kế toán: hệ thống không lưu, hiện "Chưa chọn Tài khoản kế toán. Hãy chọn tài khoản 111 hoặc 112".
- 3k. Số tài khoản trùng nguồn tiền khác của cùng công ty: hệ thống không lưu, hiện "Số tài khoản đã có ở nguồn tiền VCB-HL. Hãy nhập số khác". Trùng nguồn tiền của công ty khác thì vẫn lưu và nhắc "Số tài khoản này đang dùng ở nguồn tiền của một công ty khác. Hãy kiểm tra lại" (QT-59 k). Câu không nêu tên công ty, vì người dùng có thể không có quyền Xem ở công ty đó.
- Đổi người giữ quỹ, bước 2a. Người được chọn không đủ điều kiện giữ quỹ: hệ thống không lưu, hiện câu báo như 3g. Khi sửa nguồn tiền mà ô người giữ quỹ không đổi thì hệ thống không kiểm lại ô này (QT-59 l).
- Rút đề nghị, bước 2b. Đề nghị vừa được Tổng giám đốc quyết trước lúc rút: hệ thống không rút, hiện "Đề nghị đã được Tổng giám đốc quyết nên không rút được. Hãy xem kết quả ở Quản trị › Xác nhận của Tổng giám đốc".
- Xác nhận, bước 2c. Tổng giám đốc bấm xác nhận ngừng dùng mà nguồn tiền đã có số dư khác 0 từ lúc đề nghị: hệ thống không xác nhận, hiện "Không xác nhận được: nguồn tiền VCB2-HL còn số dư. Hãy từ chối yêu cầu hoặc chờ người đề nghị chuyển hết số dư" (QT-59 g).
- Đổi người giữ quỹ, ngừng dùng, dùng lại, bước Từ chối. Tổng giám đốc từ chối thì nguồn tiền giữ trạng thái cũ và người đề nghị nhận tin Lark (QT-83 c).
- 4a. Tổng giám đốc từ chối: nguồn tiền không bao giờ được dùng, hệ thống báo cho người đề nghị. Nguồn tiền không còn trong danh mục; chỉ còn yêu cầu ở FIN-21 và nhật ký. Muốn khai báo lại thì người dùng tạo đề nghị mới, được dùng lại mã cũ (QT-59 j, QT-83).
- Sửa, bước 1a. Sửa loại nguồn, ngân hàng, số tài khoản, loại tiền hoặc tài khoản kế toán của nguồn tiền đã được Tổng giám đốc xác nhận hoặc đã có dòng bút toán: các ô này bị khóa. Hệ thống hiện câu báo nêu đúng ô bị khóa, ví dụ "Nguồn tiền đã được Tổng giám đốc xác nhận nên không sửa được Số tài khoản. Hãy tạo nguồn tiền mới nếu cần" (QT-59 f).
- Ngừng dùng, bước 3a. Số dư trên sổ khác 0: hệ thống không ngừng dùng, hiện "Nguồn tiền VCB2-HL còn số dư 12.500.000 đ nên chưa ngừng dùng được. Hãy chuyển hết số dư trước", kèm liên kết "Xem sổ" (QT-59).
- Xóa, bước 4a. Nguồn tiền đã được dùng: hệ thống không xóa, hiện "Nguồn tiền đã được dùng nên không xóa được. Hãy ngừng dùng nguồn tiền này" (QT-02).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Hoàn Long đã có nguồn tiền VCB-HL. | Thêm nguồn tiền cùng mã ở Mindra. | Lưu được, vì mã chỉ không trùng trong một công ty (QT-59). |
| 2 | Một dòng bút toán ghi vào tài khoản 1111. | Lưu mà chưa chọn nguồn tiền. | Không lưu (QT-61). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 3 | Giả định một người giữ vai trò Kế toán ở Hoàn Long đang giữ quỹ TM-HL, và tài khoản của người đó bị khóa. | Kế toán trưởng lập chứng từ chọn TM-HL, sau đó đổi người giữ quỹ sang chính mình. | Vẫn chọn được TM-HL và ghi sổ được. Việc đổi người giữ quỹ có hiệu lực khi Tổng giám đốc Hoàn Long xác nhận (QT-80). Kiểm cùng FIN-01 FIN_Quan tri va phan quyen. |
| 4 | Đề nghị tạo VCB2-HL bị Tổng giám đốc Hoàn Long từ chối. | Kế toán trưởng tạo lại nguồn tiền cùng mã VCB2-HL. | Lưu được ở Chờ xác nhận, vì lần tạo bị từ chối không còn trong danh mục (QT-59 j). |
| 5 | Người chỉ có quyền Xem ở Hoàn Long. | Mở danh sách nguồn tiền. | Số tài khoản ngân hàng chỉ hiện 4 chữ số cuối, ví dụ *********4567 (QT-59 k). |
| 6 | Hoàn Long đã có nguồn tiền VCB-HL số tài khoản 0071000123456. | Tạo nguồn tiền VCB3-HL cùng số tài khoản. | Không lưu, hiện "Số tài khoản đã có ở nguồn tiền VCB-HL. Hãy nhập số khác" (ngoại lệ 3k). |
| 7 | Nguồn tiền VCB-HL đã được Tổng giám đốc xác nhận, chưa có bút toán. | Kế toán trưởng sửa Số tài khoản. | Không lưu, hiện câu của ngoại lệ Sửa 1a. |
| 8 | Tổng giám đốc Hoàn Long xác nhận tạo TM-HL. | Xem các tin đã gửi. | Tổng giám đốc chỉ có một thông báo kiểm soát, lúc tạo yêu cầu. Không có thông báo kiểm soát sau khi bấm xác nhận (QT-84 g). Người giữ quỹ nhận tin Lark giao quỹ, không có số tiền. |

**Bảng 4.16 Dữ liệu nhập của nguồn tiền**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Mã nguồn tiền | Duy nhất trong công ty (QT-59) | Chữ, tối đa 30 ký tự | Có | VCB-HL |
| 3 | Tên nguồn tiền | | Chữ, tối đa 200 ký tự. Thiếu thì báo 3h. | Có | Tiền gửi Vietcombank Hoàn Long |
| 4 | Loại nguồn | Tiền mặt, Ngân hàng, Ví điện tử. Khóa khi nguồn tiền đã được Tổng giám đốc xác nhận hoặc đã có dòng bút toán (QT-59 f). | Ô chọn | Có | Ngân hàng |
| 5 | Ngân hàng | Chọn từ **danh mục** ngân hàng (FIN-03 QT-31). Cần có khi loại nguồn là Ngân hàng. Chỉ hiện khi loại nguồn là Ngân hàng hoặc Ví điện tử. Với Ví điện tử, ô đổi tên thành Nhà cung cấp ví, chọn trong danh mục ngân hàng hoặc gõ tên. | Ô chọn ngân hàng | Tùy trường 4 | Vietcombank |
| 6 | Số tài khoản | Cần có khi loại nguồn là Ngân hàng. Chỉ hiện khi loại nguồn là Ngân hàng hoặc Ví điện tử. | Chữ, tối đa 50 ký tự | Tùy trường 4 | 0011001234567 |
| 7 | Chi nhánh | | Chữ, tối đa 255 ký tự | Không | Hà Nội |
| 8 | Loại tiền | Chọn trong loại tiền Đang dùng | Ô chọn | Có | VND |
| 9 | Tài khoản kế toán | Chọn trong mọi tài khoản được hạch toán. Nhóm 111, 112 đứng đầu danh sách, dưới nhãn "Gợi ý". Khi lưu, tài khoản phải thuộc nhóm 111, 112 (QT-60). Bắt buộc. Quỹ tiền mặt gắn 111; ngân hàng, ví gắn 112; nguồn ngoại tệ gắn 1112 hoặc 1122 (3i, 3j). | Ô chọn tài khoản | Có | 1121 |
| 10 | Người giữ quỹ | Người dùng đang hoạt động đủ điều kiện giữ quỹ theo QT-80, điền sẵn Kế toán trưởng. Đổi người giữ quỹ cần Tổng giám đốc xác nhận | Ô chọn người dùng | Có | Kế toán trưởng |
| 11 | Số dư tối thiểu | Mức để cảnh báo khi số dư của nguồn xuống dưới mức này. Từ Release 1, FIN-10 FIN_Ngan quy va nguon tien gửi thông báo kiểm soát cho Tổng giám đốc theo FIN-10 QT-31. | Số tiền, không âm | Không | 50.000.000 |
| 12 | Mức tồn quỹ tối đa | Số tiền mặt lớn nhất được giữ trong quỹ. FIN-10 kiểm tra mức này từ Release 1. Bắt buộc với quỹ tiền mặt (QT-59) | Số tiền; quỹ tiền mặt phải lớn hơn 0 (3e) | Tùy trường 4 | 50.000.000 (quỹ tiền mặt TM-HL) |
| 13 | Tệp xác nhận mở tài khoản | Văn bản ngân hàng xác nhận đã mở tài khoản. Cần có khi loại nguồn là Ngân hàng; thiếu tệp vẫn lưu, nguồn tiền hiện nhãn "Thiếu tệp" (QT-59) | **Tệp đính kèm**, tối đa 20 MB | Không | xac-nhan-mo-tk-vcb-hoan-long.pdf |
| 14 | Trạng thái | Chờ xác nhận, Đang dùng, Ngừng dùng. Hệ thống suy ra, người dùng không nhập. Chờ xác nhận khi lần tạo nguồn tiền còn chờ Tổng giám đốc xác nhận. Ngoài trường hợp đó là Đang dùng hoặc Ngừng dùng, theo đánh dấu đang dùng. Lần tạo bị từ chối hoặc đã rút thì nguồn tiền không còn trong danh mục (QT-59 j) | Chữ, chỉ xem | Có | Chờ xác nhận |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm nguồn tiền**

```mermaid
flowchart TD
S([Người có quyền Tạo bấm Thêm nguồn tiền]) --> A["Nhập mã, tên, loại nguồn, ngân hàng, số tài khoản,<br/>loại tiền, tài khoản kế toán, người giữ quỹ điền sẵn<br/>Kế toán trưởng, tệp xác nhận. Bấm Lưu"]:::u
A --> B{"Mã đã có<br/>ở công ty này?<br/>QT-59"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ 3a"]:::x
B -->|Không| B2{"Chưa nhập tên, hoặc<br/>chưa chọn tài khoản kế toán?"}
B2 -->|Có| X5["Không lưu.<br/>Ngoại lệ 3h, 3j"]:::x
B2 -->|Không| C{"Tài khoản kế toán<br/>ngoài nhóm 111, 112?<br/>QT-60"}
C -->|Có| X2["Không lưu.<br/>Ngoại lệ 3b"]:::x
C -->|Không| C2{"Tài khoản không hợp<br/>loại nguồn hoặc loại tiền?"}
C2 -->|Có| X6["Không lưu.<br/>Ngoại lệ 3i"]:::x
C2 -->|Không| D{"Thiếu ngân hàng, số tài khoản, mức tồn quỹ<br/>theo loại nguồn, hoặc số âm?<br/>QT-59"}
D -->|Có| X3["Không lưu.<br/>Ngoại lệ 3c, 3d, 3e"]:::x
D -->|Không| D2{"Số tài khoản trùng nguồn tiền<br/>khác của cùng công ty?<br/>QT-59"}
D2 -->|Có| X7["Không lưu. Ngoại lệ 3k"]:::x
D2 -->|Không| D3{"Số tài khoản trùng nguồn tiền<br/>của công ty khác?"}
D3 -->|Có| D4["Vẫn lưu, nhắc kiểm tra lại số tài khoản.<br/>Ngoại lệ 3k"]:::s --> F
D3 -->|Không| F{"Người giữ quỹ<br/>đủ điều kiện?<br/>QT-80"}
F -->|Không| X4["Không lưu.<br/>Ngoại lệ 3g"]:::x
F -->|Có| F2["Nguồn ngân hàng thiếu tệp xác nhận thì vẫn lưu,<br/>hiện nhãn Thiếu tệp. Ngoại lệ 3f"]:::s
F2 --> G["Lưu ở Chờ xác nhận, ghi nhật ký, gửi yêu cầu xác nhận<br/>cho Tổng giám đốc, hiện Đã gửi Tổng giám đốc xác nhận.<br/>Chưa chọn được trên bút toán<br/>QT-59, QT-83, QT-84"]:::s
G --> H{"Kết quả<br/>đề nghị"}
H -->|Người đề nghị rút| W{"Tổng giám đốc đã quyết<br/>trước lúc rút?"}
W -->|Có| W1["Không rút, hiện đề nghị đã được quyết.<br/>Rút đề nghị, bước 2b"]:::x
W -->|Không| W2["Yêu cầu Đã rút, bỏ nguồn tiền khỏi danh mục,<br/>hiện Đã rút đề nghị<br/>QT-59"]:::u --> E4([Kết thúc]):::e
H -->|Tổng giám đốc từ chối| H1["Nguồn tiền không bao giờ dùng được, bỏ khỏi danh mục,<br/>người đề nghị nhận tin. Ngoại lệ 4a<br/>QT-83"]:::t --> E1([Kết thúc]):::e
H -->|Tổng giám đốc xác nhận| I["Đang dùng. Người đề nghị nhận tin Lark về kết quả,<br/>người giữ quỹ nhận tin Lark được giao giữ quỹ<br/>QT-84, QT-80"]:::t
I --> J{"Ngoại tệ, có ngân hàng, ngân hàng chưa<br/>có trong danh sách của loại tiền?"}
J -->|Có| J1["Tự thêm ngân hàng vào danh sách<br/>ngân hàng lấy tỷ giá<br/>QT-77"]:::s --> E2([Kết thúc]):::e
J -->|Không| E3([Kết thúc]):::e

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

**Sơ đồ luồng: Sửa và đổi người giữ quỹ**

```mermaid
flowchart TD
S([Người có quyền Sửa mở một nguồn tiền]) --> A{"Đổi người<br/>giữ quỹ?"}
A -->|Không| B{"Đã được Tổng giám đốc xác nhận<br/>hoặc đã có dòng bút toán?<br/>QT-59"}
B -->|Có| B1["Khóa loại nguồn, ngân hàng, số tài khoản, loại tiền,<br/>tài khoản kế toán. Ngoại lệ Sửa 1a"]:::s --> C
B -->|Không| C["Sửa các trường còn lại, bấm Lưu"]:::u
C --> D["Lưu ngay, ghi nhật ký, gửi thông báo kiểm soát,<br/>kể cả khi đổi mức tồn quỹ tối đa<br/>QT-59, QT-84"]:::s
D --> D1{"Đổi mức tồn quỹ tối đa?"}
D1 -->|Có| D2["Người giữ quỹ nhận tin Lark<br/>mức tồn quỹ vừa được đổi<br/>QT-80"]:::s --> E1([Kết thúc]):::e
D1 -->|Không| E4([Kết thúc]):::e
A -->|Có| F["Chọn người giữ quỹ mới<br/>QT-80"]:::u
F --> F1{"Người được chọn<br/>đủ điều kiện giữ quỹ?"}
F1 -->|Không| X1["Không lưu.<br/>Đổi người giữ quỹ, bước 2a"]:::x
F1 -->|Có| G["Việc đổi ở Chờ xác nhận, gửi Tổng giám đốc,<br/>hiện Đã gửi Tổng giám đốc xác nhận đổi người giữ quỹ<br/>QT-80, QT-83"]:::s
G --> H{"Kết quả<br/>đề nghị"}
H -->|Người đề nghị rút| H3["Giữ người giữ quỹ cũ, hiện Đã rút đề nghị.<br/>Đã được quyết thì không rút, Rút đề nghị, bước 2b"]:::u --> E5([Kết thúc]):::e
H -->|Tổng giám đốc xác nhận| H1["Người giữ quỹ mới có hiệu lực, nhận tin Lark giao quỹ;<br/>người giữ quỹ cũ nhận tin Lark bàn giao<br/>QT-80"]:::t --> E2([Kết thúc]):::e
H -->|Tổng giám đốc từ chối| H2["Việc đổi không có hiệu lực,<br/>người đề nghị nhận tin Lark<br/>QT-83"]:::t --> E3([Kết thúc]):::e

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

**Sơ đồ luồng: Ngừng dùng, dùng lại, xóa**

```mermaid
flowchart TD
S([Người có quyền Xóa chọn một nguồn tiền]) --> A{"Làm gì?"}
A -->|Ngừng dùng| B{"Số dư trên sổ<br/>bằng 0?<br/>QT-59"}
B -->|Không| X1["Không ngừng dùng, kèm liên kết Xem sổ.<br/>Ngoại lệ Ngừng dùng 3a"]:::x
B -->|Có| B2{"Hỏi xác nhận ngừng dùng.<br/>Bấm Ngừng dùng?<br/>QT-93"}
B2 -->|Không| B3["Không gửi đề nghị, không ghi nhật ký"]:::s --> E5([Kết thúc]):::e
B2 -->|Có| C
A -->|Dùng lại| C["Đề nghị chờ Tổng giám đốc xác nhận,<br/>hiện Đã gửi Tổng giám đốc xác nhận<br/>QT-59, QT-83"]:::s
C --> D{"Kết quả<br/>đề nghị"}
D -->|Người đề nghị rút| D3["Nguồn tiền giữ trạng thái cũ,<br/>hiện Đã rút đề nghị<br/>QT-83"]:::u --> E4([Kết thúc]):::e
D -->|Tổng giám đốc xác nhận| D4{"Ngừng dùng mà nguồn tiền đã có<br/>số dư khác 0 từ lúc đề nghị?<br/>QT-59"}
D4 -->|Có| X3["Không xác nhận được.<br/>Xác nhận, bước 2c"]:::x
D4 -->|Không| D1["Đổi trạng thái, ghi nhật ký.<br/>Ngừng dùng thì không chọn được<br/>trên chứng từ mới<br/>QT-02, QT-62"]:::t --> E1([Kết thúc]):::e
D -->|Tổng giám đốc từ chối| D2["Giữ trạng thái cũ,<br/>người đề nghị nhận tin Lark<br/>QT-83"]:::t --> E2([Kết thúc]):::e
A -->|Xóa| F{"Nguồn tiền đã<br/>được dùng?<br/>QT-02"}
F -->|Có| X2["Không xóa, gợi ý ngừng dùng.<br/>Ngoại lệ Xóa 4a"]:::x
F -->|Không| GQ{"Hỏi xác nhận xóa nguồn tiền.<br/>Bấm Xóa?<br/>QT-93"}
GQ -->|Không| GN["Không xóa, không ghi nhật ký"]:::s --> E6([Kết thúc]):::e
GQ -->|Có| G["Xóa, ghi nhật ký,<br/>hiện Đã xóa nguồn tiền<br/>QT-62"]:::s --> E3([Kết thúc]):::e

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
