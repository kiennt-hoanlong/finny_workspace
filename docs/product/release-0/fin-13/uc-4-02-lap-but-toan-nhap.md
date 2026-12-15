# FIN-13 UC 4.2 Lập bút toán nháp

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Lập bút toán nháp

| Mục | Nội dung |
| --- | --- |
| Tên use case | Lập bút toán nháp |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần lập bút toán nháp để ghi nghiệp vụ chưa có phiếu riêng mà không lệch Nợ Có. Số chứng từ dự kiến theo đúng cách đánh số công ty đang dùng. |
| Tác nhân | Người có quyền Tạo (thêm nháp); Người có quyền Sửa (sửa nháp); Người có quyền Xóa (xóa nháp) |
| Mô tả ngắn | Người dùng tự nhập một **bút toán** nhiều dòng **Nợ**, **Có**, lưu ở trạng thái Nháp để **ghi sổ** sau. Nháp sửa và xóa được. |
| Điều kiện trước | Thỏa cả ba điều:<br>- Người dùng đã đăng nhập.<br>- **Pháp nhân** của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen).<br>- Có ít nhất một **kỳ kế toán** đang mở (FIN-02 FIN_Danh muc ke toan). |
| Điều kiện kích hoạt | Thêm: người dùng có quyền Tạo trên FIN-13 FIN_But toan va so cai ở **pháp nhân**, bấm "Thêm bút toán". Sửa: người dùng có quyền Sửa, bấm "Sửa" trên bút toán Nháp. Xóa: người dùng có quyền Xóa, bấm "Xóa" trên bút toán Nháp chưa có số. |
| Quan hệ | Mở rộng: Dùng **gợi ý định khoản** (4.3). Tiếp theo: Ghi sổ bút toán (4.4). |
| Quy tắc áp dụng | QT-01 đến QT-05, QT-09, QT-10, QT-12 đến QT-16, QT-20, QT-60, QT-66, QT-67, QT-78 |
| Kết quả | **Bút toán lập tay** ở trạng thái Nháp, loại Thông thường, không có **chứng từ nguồn**. Bút toán chưa có **số bút toán**, chưa ảnh hưởng **số dư**. |
| Kết quả khi không thành công | Bút toán không được lưu. Dữ liệu đang nhập còn trên biểu mẫu để sửa. Hệ thống báo lỗi theo luồng ngoại lệ. |

**Luồng chính (thêm mới)**

1. Người dùng bấm "Thêm bút toán".
2. Hệ thống mở biểu mẫu với các giá trị sẵn:<br>- công ty đang làm việc, không đổi được (mục 2.1);<br>- **ngày hạch toán** và **ngày chứng từ** là hôm nay;<br>- **loại chứng từ** mặc định là "Phiếu kế toán";<br>- loại tiền là đồng Việt Nam với **tỷ giá** 1;<br>- hai dòng trống.<br>Người chỉ có quyền Tạo, không có quyền Ghi sổ, thấy thêm ở đầu biểu mẫu dòng ghi chú "Bạn có quyền lập bút toán nháp. Muốn ghi sổ, hãy nhờ người có quyền Ghi sổ". Dòng ghi chú này chỉ để báo, không chặn việc lưu nháp.
3. Người dùng nhập thông tin chung theo Bảng 4.2a. Hệ thống điền sẵn **số chứng từ** dự kiến. Số dự kiến là số kế tiếp của loại chứng từ đang chọn, theo **quy tắc đánh số chứng từ** có hiệu lực tại ngày chứng từ (QT-10). Người dùng đổi loại chứng từ, hoặc đổi ngày chứng từ sang chu kỳ khác, thì số dự kiến đổi theo. Người dùng được gõ số khác vào ô này, ví dụ số của **chứng từ** bên ngoài. Khi ghi sổ (4.4), hệ thống xử lý ô này như sau:<br>- Ô vẫn bằng số dự kiến: hệ thống cấp số chính thức.<br>- Ô khác số dự kiến mà hệ thống điền lần gần nhất: đó là **số tự gõ**, được giữ nguyên (QT-10 h).<br>Cạnh ô Số chứng từ có nút "Dùng số hệ thống". Bấm nút, hoặc xóa trống ô, thì hệ thống điền lại số dự kiến mới nhất.<br>
4. Người dùng nhập các dòng theo Bảng 4.2b. Có hai kiểu nhập:<br>- "Từng dòng": mỗi dòng một **tài khoản**, một số tiền Nợ hoặc Có.<br>- "Cặp Nợ Có": mỗi dòng nhập gồm tài khoản Nợ, tài khoản Có, số tiền. Hệ thống tách thành hai **dòng bút toán** đi cùng một cặp.<br>Dưới bảng dòng có nút "Thêm dòng". Cuối mỗi dòng có nút "Sao chép dòng" và nút "Xóa dòng". Sao chép dòng thì hệ thống thêm ngay bên dưới một dòng giống hệt để người dùng sửa. Bút toán phải còn ít nhất hai dòng, nên khi chỉ còn hai dòng thì nút "Xóa dòng" bị mờ. Ở kiểu "Cặp Nợ Có", xóa một cặp thì xóa cả hai dòng của cặp. Rê chuột vào nút "Xóa dòng" đang mờ thì hiện "Bút toán cần ít nhất hai dòng". Nhấn Enter ở ô cuối của dòng cuối thì hệ thống thêm một dòng.<br>Kiểu "Cặp Nợ Có": mỗi dòng cặp gồm tài khoản Nợ, tài khoản Có, một số tiền, diễn giải dòng. Mỗi dòng cặp mở ra được hai khối "Chi tiết bên Nợ" và "Chi tiết bên Có"; mỗi khối có đúng các ô của Bảng 4.2b dòng 4 đến 13 mà tài khoản bên đó dùng. Chỉ đổi kiểu nhập được khi bảng dòng còn trống; nháp mở lại đúng kiểu đã lưu. Trang chi tiết, sổ và màn điều chỉnh vẫn hiện từng dòng, mỗi cặp thành hai dòng. Ở kiểu "Từng dòng", dòng có nhiều tài khoản đối ứng thì hiện đủ các số hiệu, cách nhau dấu phẩy (QT-16).
5. Khi người dùng chọn tài khoản, hệ thống hiện và đánh dấu các ô bắt buộc của dòng theo tài khoản đó (QT-12 đến QT-15). Bút toán có loại tiền là **ngoại tệ** thì hệ thống điền tỷ giá ngày hạch toán và **ngân hàng lấy tỷ giá** ở thông tin chung (QT-66). Dòng ngoại tệ lấy loại tiền và tỷ giá của bút toán. Tỷ giá của dòng chỉ đổi khi **loại tỷ giá** của dòng khác (QT-15). Người dùng đổi được ngân hàng hoặc gõ tỷ giá trên chứng từ. Khi người dùng chọn đối tác hoặc nhập diễn giải, hệ thống điền sẵn **hạng mục chi phí** đã dùng lần trước cho cùng đối tác hoặc cùng nội dung; người lập đổi được (QT-14a e).<br>Dòng có số nguyên tệ thì ô Số tiền Nợ hoặc Có do hệ thống điền = số nguyên tệ × tỷ giá của dòng (QT-15 i). Đổi tài khoản thì hệ thống xóa các ô mà tài khoản mới không dùng, giữ các ô tài khoản mới vẫn dùng, và điền lại chỉ tiêu lưu chuyển tiền. Đổi loại tiền thì hệ thống xóa số nguyên tệ, lấy lại tỷ giá các dòng và tính lại số đồng.<br>Dòng Có của tài khoản tiền ngoại tệ có loại tỷ giá Ghi sổ thì hệ thống điền **tỷ giá ghi sổ** của nguồn tiền đó tại ngày hạch toán. Cách tính theo lựa chọn ở FIN-02, nạp sẵn bình quân gia quyền di động. Hệ thống hiện số dư nguyên tệ và số dư đồng của nguồn tiền làm căn cứ. Người dùng sửa được; sửa thì phải ghi lý do lệch tỷ giá, và bút toán vào báo cáo ngoại lệ hằng tháng (QT-71 b). Ví dụ: Vietcombank USD của Mindra còn 2.000 USD, số dư đồng 50.800.000, nên tỷ giá ghi sổ là 25.400.
6. Cuối bảng luôn hiện tổng Nợ, tổng Có và chênh lệch. Chênh lệch khác 0 thì hiện màu đỏ.
7. Người dùng đính kèm tệp **chứng từ gốc** (nếu có).
8. Người dùng bấm "Lưu nháp", hoặc "Lưu và ghi sổ" (luồng Lưu và ghi sổ ở dưới). Nút "Lưu và ghi sổ" chỉ hiện với người có quyền Ghi sổ, trên biểu mẫu thêm và biểu mẫu sửa nháp chưa từng ghi sổ. Bút toán đã ghi sổ không còn là Nháp; sửa theo 4.5.
9. Hệ thống kiểm tra kỳ, **cân đối Nợ Có**, mỗi dòng một bên, số chứng từ tự gõ không vượt dãy số của hệ thống, loại tỷ giá đúng bên, hạn thanh toán (ngoại lệ 9a đến 9j). Các **chiều theo dõi** bắt buộc và số chứng từ còn thiếu thì hệ thống chỉ đánh dấu cảnh báo, chưa chặn; các điều kiện này chặn ở bước ghi sổ (4.4). **Tệp đính kèm** còn thiếu thì không chặn ở bất kỳ bước nào, chỉ hiện nhãn "Thiếu tệp" (QT-11).
10. Hệ thống lưu bút toán ở trạng thái Nháp, ghi nhật ký, hiện "Đã lưu bút toán nháp". Hệ thống mở trang chi tiết bút toán nháp vừa lưu; trên trang có nút "Sửa", "Xóa" và "Ghi sổ" theo quyền. Nút "Lưu nháp" mờ trong lúc lưu; bấm lần nữa trên cùng biểu mẫu không tạo bút toán thứ hai.

**Luồng ngoại lệ**

1. 4a. **Tài khoản cấp trên** còn tài khoản con, tài khoản đã ngừng dùng, tài khoản bị khóa ghi sổ: không hiện trong ô chọn tài khoản (QT-14b). Riêng 4111 vẫn hiện, vì được ghi thẳng.
2. 4b. **Đối tác** Ngừng dùng hoặc Đã gộp: không hiện trong ô chọn đối tác (FIN-03 FIN_Danh ba doi tac).
3. 4c. Chọn nhân viên không thuộc pháp nhân của bút toán cho dòng tài khoản 141: hiện "Nhân viên không thuộc pháp nhân này. Hãy chọn nhân viên của pháp nhân Hoàn Long" (QT-12). Tên trong câu là tên công ty của bút toán; ví dụ trên là bút toán của Hoàn Long. Người của công ty khác trong nhóm thì ghi theo QT-12 c.
4. 5a. Ngày hạch toán chưa có tỷ giá của ngân hàng đã chọn: hệ thống lấy tỷ giá của ngày gần nhất có tỷ giá trước đó của cùng ngân hàng, không giới hạn số ngày, và hiện ngày của tỷ giá đó (FIN-02). Pháp nhân chưa có ngân hàng mặc định thì không lập được bút toán ngoại tệ. Hệ thống hiện "Pháp nhân chưa có ngân hàng mặc định lấy tỷ giá. Hãy nhờ kế toán trưởng khai báo trước" (FIN-02 QT-37).
5. 5b. Tỷ giá lấy được không phải của đúng ngày hạch toán: ô tỷ giá hiện kèm "Dùng tỷ giá USD của Vietcombank ngày 02/02/2027, ngày gần nhất có tỷ giá. Hãy gõ tỷ giá khác nếu cần". Chưa có tỷ giá nào của ngân hàng đó từ trước tới ngày hạch toán: ô tỷ giá để trống và hiện "Chưa có tỷ giá USD của Vietcombank. Hãy gõ tỷ giá hoặc nhờ kế toán trưởng bổ sung tỷ giá ở Danh mục" (FIN-02 4.13 N5f).
6. 5c. Ngân hàng đã chọn không công bố loại tiền này: hệ thống lấy ngân hàng kế tiếp theo thứ tự ưu tiên (FIN-02 QT-78 d). Không ngân hàng nào công bố thì ô tỷ giá để trống và hiện "Chưa ngân hàng nào công bố tỷ giá SGD. Hãy gõ tỷ giá quy đổi trên chứng từ" (QT-66 g).
7. 9a. Thiếu pháp nhân, ngày hạch toán hoặc dòng thiếu tài khoản: đánh dấu đỏ ô thiếu, hiện "Chưa nhập ngày hạch toán. Hãy nhập đủ các trường bắt buộc"; không lưu.
8. 9b. Ngày hạch toán thuộc kỳ đã khóa: hiện "Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở"; không lưu (QT-02).
9. 9c. Ngày hạch toán không thuộc kỳ nào đã khai báo: hiện "Ngày 05/01/2028 chưa thuộc kỳ kế toán nào. Hãy chọn ngày khác hoặc nhờ kế toán trưởng khai báo kỳ"; không lưu (QT-01).
10. 9d. Tổng Nợ khác tổng Có: hiện "Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng"; không lưu (QT-03).
11. 9e. Dòng có cả số tiền Nợ lẫn Có, hoặc cả hai bằng 0, hoặc số tiền âm: hiện "Dòng 2 chưa đúng. Hãy nhập một bên Nợ hoặc Có, số tiền lớn hơn 0"; không lưu (QT-04, QT-05).
12. 9f. Số chứng từ tự gõ cùng dạng với dãy số của hệ thống, và lớn hơn số đã cấp gần nhất của dãy: hiện "Số PKT-2027-00020 trùng dạng dãy số tự động và lớn hơn số đã cấp gần nhất PKT-2027-00012. Hãy dùng số khác hoặc để hệ thống cấp số"; không lưu. Dãy chưa cấp số nào thì chỗ số gần nhất hiện là "chưa có" (QT-10 i).
13. 9g. (đã bỏ theo quyết định họp 10/12/2026): bút toán chờ Tổng giám đốc xác nhận tỷ giá.
14. 9h. Từ Release 2, dòng Có 33311 lập tay thiếu ký hiệu, số hoặc ngày hóa đơn: hiện "Dòng thuế GTGT đầu ra cần ký hiệu, số, ngày hóa đơn trên MISA. Hãy nhập đủ", không lưu (Bảng 4.2b dòng 17, FIN-12 QT-06 d).
15. 9i. Dòng chọn loại tỷ giá sai bên: hiện "Dòng 2: loại tỷ giá Ghi sổ chỉ dùng cho bên Có tài khoản tiền, Có phải thu, Nợ phải trả. Hãy chọn loại Thực tế"; không lưu (QT-15 j).
16. 9j. Hạn thanh toán trước ngày chứng từ: hiện "Hạn thanh toán phải từ ngày chứng từ trở đi. Hãy sửa hạn thanh toán"; không lưu (Bảng 4.2b dòng 16).
17. 4d. Dòng lập tay vào tài khoản ở mức Chặn: hiện "Tài khoản 11211 ở mức Chặn, không lập tay được. Hãy chọn tài khoản khác"; không nhận dòng (QT-68, FIN-02 QT-81 d).

**Luồng sửa và xóa nháp**

1. Người dùng có quyền Sửa mở một bút toán Nháp, bấm "Sửa". Hệ thống mở biểu mẫu với dữ liệu hiện tại; pháp nhân không đổi được.
2. Người dùng sửa, bấm "Lưu nháp". Hệ thống kiểm tra như bước 9 của luồng thêm mới, kể cả 9f với số chứng từ tự gõ. Hệ thống lưu và ghi nhật ký giá trị trước, sau. Hệ thống ghi người sửa sau cùng trên bút toán, hiện "Đã lưu bút toán nháp" và mở trang chi tiết bút toán. Người khác vừa sửa bút toán này sau khi mình mở biểu mẫu thì hệ thống không lưu, hiện "Bút toán vừa được người khác sửa. Hãy tải lại rồi sửa" (cùng cách 4.14 ngoại lệ 4c).
3. Người dùng có quyền Xóa bấm "Xóa" trên bút toán Nháp chưa có số bút toán. Hệ thống hỏi "Xóa bút toán nháp này? Bút toán chưa có số nên xóa hẳn." với nút "Không" và nút đỏ "Xóa". Người dùng bấm "Xóa" thì hệ thống xóa bút toán cùng các dòng và các liên kết tệp (QT-20, FIN-21 QT-35), hiện "Đã xóa bút toán nháp" và về danh sách bút toán, giữ bộ lọc.
4. Bút toán đã có số bút toán không có nút "Xóa" (QT-20). Bút toán Đã ghi sổ sửa theo 4.5.
5. Bút toán Nháp có ngày hạch toán trong một kỳ thì kỳ đó chưa khóa được (QT-67). Trước khi **khóa kỳ**, người dùng phải ghi sổ, xóa, hoặc đổi ngày hạch toán của bút toán nháp sang kỳ khác.
6. Từ Release 3, nháp do Chốt kỳ sinh không có nút "Sửa", "Xóa"; đầu trang hiện câu ở QT-26 e (QT-20).

**Luồng Lưu và ghi sổ**

1. Người có quyền Ghi sổ bấm "Lưu và ghi sổ" trên biểu mẫu thêm, hoặc biểu mẫu sửa nháp chưa từng ghi sổ.
2. Hệ thống kiểm như bước 9 (ngoại lệ 9a đến 9j). Không đạt thì không lưu, ở lại biểu mẫu với câu báo của ngoại lệ đó.
3. Đạt thì hệ thống lưu bút toán ở Nháp, rồi ghi sổ như 4.4 từ bước 2.
4. Ghi sổ được: hiện "Đã ghi sổ bút toán BT-2027-00002" (4.4 bước 10) và mở trang chi tiết bút toán.
5. Không ghi sổ được, ví dụ thiếu đối tượng, tổng Nợ khác tổng Có: bút toán ở lại Nháp. Thiếu tệp không phải lý do để ở lại Nháp. Hệ thống mở trang chi tiết bút toán, hiện "Đã lưu bút toán nháp nhưng chưa ghi sổ được" kèm các câu báo của 4.4.
6. Nút mờ trong lúc chạy. Bấm lần nữa trên cùng biểu mẫu không tạo bút toán thứ hai.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra chỉ có quyền Xem trên FIN-13 FIN_But toan va so cai ở Mindra. | Mở "Kế toán › Bút toán" và một bút toán Nháp của Mindra. | Không có nút "Thêm bút toán", "Sửa", "Xóa" (QT-61 c). |
| 2 | Giả định Mindra đang ngừng hoạt động. | Kế toán trưởng mở mục "Bút toán" của Mindra. | Vẫn xem được bút toán.<br>Mọi việc thêm, sửa, xóa đều bị chặn. QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 3 | Mindra cuối năm 2027 có tiền gửi USD cần đánh giá lại. | Kế toán trưởng lập bút toán Nợ 1122 / Có 4131 1.200.000, nguyên tệ 0, rồi ghi sổ. | Lưu và ghi sổ được; dòng 1122 không bị đòi số nguyên tệ, không bị so tỷ giá (QT-15 h). QC kiểm thử dòng này cùng FIN-02 FIN_Danh muc ke toan. |
| 4 | Biểu mẫu thêm bút toán. | Thêm dòng thứ ba, rồi xóa một dòng, rồi xóa tiếp. | Còn hai dòng; nút "Xóa dòng" mờ khi chỉ còn hai dòng (bước 4). |
| 5 | Kế toán trưởng có vai trò ở cả hai công ty, đang làm việc ở Mindra. | Mở biểu mẫu thêm bút toán. | Ô Pháp nhân hiện Mindra, không chọn được Hoàn Long (Bảng 4.2a dòng 1). |
| 8 | Mindra đã ghi sổ BT-2027-00001 với đối tác DT00150 Sông Hồng, hạng mục "Thuê văn phòng". | Kế toán trưởng bấm "Thêm bút toán", chọn đối tác Sông Hồng. | Ô hạng mục điền sẵn "Thuê văn phòng"; đổi sang hạng mục khác được; không có câu báo, không có tin gửi. Bút toán vẫn Nháp, chưa có số. Nhật ký truy cập ghi hạng mục cuối cùng người lập chọn (QT-14a e). |
| 9 | Hôm nay 25/01/2027, kỳ 01/2027 đang mở. | Kế toán trưởng lập bút toán có ngày hạch toán 05/01/2027 (lùi 20 ngày), bấm "Lưu và ghi sổ". | Ghi sổ được, không hỏi lý do, không giới hạn số ngày lùi (QT-02 b). Trạng thái Đã ghi sổ; hiện "Đã ghi sổ bút toán BT-2027-00003"; không tin gửi; nhật ký ghi ngày hạch toán 05/01/2027; cột Ngày ghi sổ thực của Sổ Nhật ký chung là 25/01/2027. |

**Bảng 4.2a Dữ liệu thông tin chung của bút toán**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Công ty có sổ được ghi, là công ty đang làm việc (mục 2.1). Hệ thống điền, người dùng không đổi được. | Có | Hệ thống điền | Mindra |
| 2 | Ngày hạch toán | Ngày ghi vào sổ, quyết định **kỳ kế toán** (QT-01) | Có | Ngày dd/mm/yyyy | 12/01/2027 |
| 3 | Ngày chứng từ | Ngày trên **chứng từ** | Khi ghi sổ | Ngày dd/mm/yyyy | 12/01/2027 |
| 4 | Loại chứng từ | Chọn từ danh mục loại chứng từ (FIN-02). Mặc định "Phiếu kế toán". | Khi ghi sổ | Chọn từ danh sách | **Phiếu kế toán** |
| 5 | Số chứng từ | Hệ thống điền số dự kiến theo quy tắc đánh số (QT-10).<br>- Người dùng gõ số khác được. Số tự gõ không làm dãy số tăng (QT-10 h).<br>- Số tự gõ cùng dạng dãy số của hệ thống thì không lớn hơn số đã cấp gần nhất (QT-10 i).<br>- Số không trùng (QT-09). | Khi ghi sổ | Chữ, số, dấu gạch; tối đa 50 ký tự | PKT-2027-00002 |
| 6 | **Diễn giải** | Nội dung **nghiệp vụ**; dùng để gợi ý định khoản (4.3) | Không | Văn bản | Thuê văn phòng tháng 1 |
| 7 | Loại tiền | Một loại tiền cho cả bút toán, các dòng dùng chung (QT-15). Mặc định đồng Việt Nam. | Không | Mã loại tiền 3 chữ cái | VND |
| 8 | Tỷ giá | Mặc định 1. Với ngoại tệ, hệ thống lấy theo bảng tỷ giá (FIN-02) của ngân hàng ở dòng 9. Người dùng sửa được. | Có | Số dương, tối đa 6 chữ số thập phân | 1 |
| 9 | Ngân hàng lấy tỷ giá | Hệ thống chọn sẵn theo QT-66, người dùng đổi được. Để trống khi là đồng Việt Nam hoặc tỷ giá gõ trên chứng từ. | Không | Chọn từ danh sách ngân hàng | |
| 10 | (đã bỏ theo quyết định họp 10/12/2026) | | | | |
| 11 | (đã bỏ theo quyết định họp 10/12/2026) | | | | |
| 12 | **Nghiệp vụ mẫu** | Hệ thống tự ghi khi người dùng chọn gợi ý từ nghiệp vụ mẫu. | Không | Chọn từ danh sách | Thuê văn phòng |
| 13 | Tệp đính kèm | Tệp chứng từ gốc. Cần khi loại chứng từ yêu cầu (QT-11), hoặc khi có dòng vào **tài khoản nhạy cảm** (QT-68). Thiếu thì chỉ hiện nhãn "Thiếu tệp", không chặn. | Không | PDF, ảnh, Excel | hop-dong-thue-2027.pdf |

**Bảng 4.2b Dữ liệu dòng bút toán**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tài khoản | **Tài khoản chi tiết nhất**, đang dùng, không bị khóa ghi sổ. Riêng 4111 được ghi thẳng (QT-14b). | Có | Số hiệu tài khoản, tối đa 20 ký tự | 6427 |
| 2 | Số tiền Nợ | Theo **đồng tiền hạch toán** | Một trong hai | Số tiền đồng, không có phần thập phân | 30.000.000 |
| 3 | Số tiền Có | Theo đồng tiền hạch toán | Một trong hai | Số tiền đồng, không có phần thập phân | |
| 4 | Đối tác | Chọn từ danh bạ đối tác. Người có quyền Tạo ở FIN-03 có thêm nút "Tạo nhanh đối tác" ngay trong ô (FIN-03 4.4, FIN-03 QT-33 a). Đối tác được chọn thiếu tư cách mà dòng 131, 331 cần thì người có quyền Sửa ở FIN-03 được hỏi thêm tư cách (FIN-03 QT-33 d). | Tùy tài khoản (QT-12, QT-14a) | Chọn theo mã đối tác, tối đa 30 ký tự | DT00150 |
| 5 | Nhân viên | Nhân viên của pháp nhân. Hồ sơ Đã nghỉ việc chỉ chọn được khi tìm đích danh (FIN-01 QT-43.1b). | Tùy tài khoản (QT-12, QT-14a) | Chọn theo mã nhân viên, tối đa 30 ký tự | |
| 6 | Phòng ban | Phòng ban Đang dùng của công ty của bút toán (FIN-01). Người dùng chọn tay; Release 0 không tự điền theo nhân viên. Phòng ban lưu trên dòng; nhân viên đổi phòng ban sau đó thì dòng đã lưu không đổi. Bắt buộc với 641, 642, 622, 627 theo khai báo ở FIN-02. | Tùy tài khoản (QT-14a) | Chọn từ danh sách | Phát triển |
| 7 | Dự án, hạng mục con | Chỉ hiện khi **Hạng mục chi phí** là "Chi phí cho dự án": hiện ô Dự án, rồi ô Hạng mục con của dự án đó. Dự án do kế toán khai báo tay trong Finny (QT-14a e). | Tùy tài khoản (QT-14a) | Chọn từ danh sách | |
| 8 | **Hạng mục chi phí** | Chọn trước. Điền sẵn hạng mục đã dùng lần trước cho cùng đối tác hoặc cùng nội dung; người lập đổi được. Khoản chi không thuộc dự án vẫn vào một hạng mục cụ thể, không có nhóm gom chung (QT-14a e). Hạng mục có Được trừ là Không thì dòng hiện nhãn "Không được trừ khi tính thuế" (FIN-02 QT-41 g). | Tùy tài khoản (QT-14a) | Chọn từ danh sách | Thuê văn phòng |
| 9 | **Nguồn tiền** | Quỹ tiền mặt hoặc tài khoản ngân hàng. | Với tài khoản 111, 112 (QT-13) | Chọn theo mã nguồn tiền, tối đa 30 ký tự | Vietcombank Mindra |
| 10 | Số tiền **nguyên tệ** | Nợ hoặc Có, theo loại tiền của bút toán (QT-15). | Với tài khoản theo dõi **nguyên tệ** | Số, hai chữ số thập phân | 1.000,00 |
| 11 | Tỷ giá của dòng | Tỷ giá quy đổi sang đồng tiền hạch toán. Mặc định bằng tỷ giá của bút toán, khác khi loại tỷ giá của dòng khác (QT-15). Dòng Có tài khoản tiền loại Ghi sổ: hệ thống điền tỷ giá ghi sổ của nguồn tiền (bước 5). | Với tài khoản theo dõi nguyên tệ | Số dương, tối đa 6 chữ số thập phân | 25.400 |
| 12 | **Loại tỷ giá** | Thực tế, Ghi sổ, Ứng trước, Hợp đồng (QT-15). Hệ thống chọn sẵn theo QT-15 e, f; người dùng đổi được. | Với dòng ngoại tệ | Danh sách cố định | Thực tế |
| 13 | Ngân hàng lấy tỷ giá | Ngân hàng công bố tỷ giá của dòng. Hệ thống chọn sẵn, người dùng đổi được. Để trống khi tỷ giá gõ trên chứng từ (QT-66). | Không | Chọn từ danh sách ngân hàng | Vietcombank |
| 14 | Diễn giải dòng | Để trống thì lấy diễn giải của bút toán | Không | Văn bản | |
| 15 | **Tài khoản đối ứng** | Hệ thống tự xác định (QT-16) | Không | Hệ thống điền | 331 |
| 16 | **Hạn thanh toán** | Có ở dòng ghi vào 131, 331 (điền sẵn bằng ngày chứng từ cộng số ngày được nợ của đối tác tại pháp nhân, FIN-03 QT-09; không có số ngày thì để trống) và 1388, 244, 3388 (người lập nhập tay, để trống được). Người dùng sửa được. Dùng để tách nợ ngắn hạn, dài hạn (FIN-02 Bảng 4.5 dòng 6). | Không | Ngày, dd/mm/yyyy | 14/02/2027 |
| 17 | Hóa đơn của dòng thuế GTGT đầu ra | Từ Release 2. Chỉ có ở dòng Có 33311 lập tay, ví dụ thuế GTGT của hàng biếu, tặng không phát sinh doanh thu. Gồm ký hiệu, số, ngày hóa đơn và mã số thuế người nhận nếu có. Dòng này vào bảng kê thuế GTGT đầu ra của kỳ thuế chứa ngày hóa đơn (FIN-12 QT-06 d). Thiếu ký hiệu, số hoặc ngày thì hiện "Dòng thuế GTGT đầu ra cần ký hiệu, số, ngày hóa đơn trên MISA. Hãy nhập đủ", không lưu. | Với dòng Có 33311 lập tay | Ký hiệu tối đa 10 ký tự; số tối đa 8 chữ số; ngày dd/mm/yyyy; mã số thuế 10 hoặc 13 chữ số | 1C27THL; 00000125; 15/05/2027; 0312345678 |
| 18 | **Chỉ tiêu lưu chuyển tiền** | Chỉ có ở dòng ghi vào tài khoản tiền 111, 112, 113. Hệ thống điền sẵn theo bảng nối ngay khi dòng đủ tài khoản và có tài khoản đối ứng (QT-78). Dòng có nhiều tài khoản đối ứng thì hiện mỗi chỉ tiêu một dòng con kèm số tiền. Người lập đổi được trước khi ghi sổ; sau khi ghi sổ thì sửa theo QT-79. Chưa khớp dòng nối nào thì hiện "Chưa phân loại" màu vàng, vẫn ghi sổ được. | Không | Chọn từ danh sách chỉ tiêu của FIN-02 QT-90 b | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
