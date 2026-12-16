# FIN-02 UC 4.13 Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.13 Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo loại tiền, nhập tỷ giá theo ngày, theo ngân hàng, nên kèm tệp chứng cứ. Mục đích: chứng từ ngoại tệ quy đổi đúng tỷ giá theo Thông tư 99, và dòng tỷ giá nhập tay có bằng chứng; thiếu tệp thì dòng hiện nhãn "Thiếu tệp". Danh sách ngân hàng lấy tỷ giá giúp chứng từ tự lấy tỷ giá của ngân hàng doanh nghiệp thường xuyên giao dịch. |
| Tác nhân | Người có **quyền** Tạo: thêm **loại tiền**, **ngân hàng lấy tỷ giá**, **tỷ giá**. Người có quyền Sửa: sửa, đổi **ngân hàng mặc định**. Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng khai báo các **loại tiền** công ty giao dịch và danh sách **ngân hàng lấy tỷ giá** của từng công ty. Người dùng nhập **tỷ giá** theo ngày, theo ngân hàng. Tỷ giá dùng để quy đổi **ngoại tệ** ra **đồng tiền hạch toán**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). **Danh mục** ngân hàng đã **nạp sẵn** (FIN-03 QT-31). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Loại tiền và tỷ giá". Mỗi nút chỉ hiện với người có quyền tương ứng. Các nút gồm "Thêm loại tiền", "Thêm ngân hàng", "Thêm tỷ giá", "Nhập từ tệp", "Sửa", "Thay dòng sai", "Ngừng dùng", "Dùng lại", "Xóa". Danh sách ngân hàng lấy tỷ giá cần quyền tại đúng công ty đó. |
| Quy tắc áp dụng | QT-02, QT-03, QT-37, QT-52 đến QT-54, QT-62, QT-77 đến QT-79, QT-85 |
| Kết quả | Loại tiền ở trạng thái Đang dùng. Công ty có danh sách ngân hàng lấy tỷ giá với một **ngân hàng mặc định**. Tỷ giá của ngày được lưu và dùng được trên **chứng từ** ngoại tệ. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính (loại tiền)**

1. Hệ thống hiện danh sách loại tiền gồm: mã, tên, số chữ số thập phân, đánh dấu đồng tiền hạch toán, trạng thái. VND được **nạp sẵn** là đồng tiền hạch toán. Loại tiền và ngân hàng lấy tỷ giá Ngừng dùng vẫn hiện, kèm nhãn Ngừng dùng.
2. Người dùng bấm "Thêm loại tiền", nhập các trường theo Bảng 4.13a, bấm "Lưu". Hệ thống kiểm tra, lưu ở trạng thái Đang dùng và ghi nhật ký. Lưu xong hiện "Đã thêm loại tiền USD", hộp thoại đóng, dòng mới được chọn sẵn (QT-93 a).
3. Người có quyền Sửa bấm "Sửa" ở một loại tiền, đổi tên hoặc số chữ số thập phân (mã không đổi sau khi đã dùng), bấm "Lưu". Hệ thống kiểm tra theo bước 2e, 2f, lưu, ghi nhật ký và hiện "Đã lưu loại tiền USD".
4. Người có quyền Xóa bấm "Ngừng dùng" ở một loại tiền Đang dùng. Hệ thống kiểm tra theo bước 2c, 2g, hỏi xác nhận (QT-93 d), chuyển sang Ngừng dùng, ghi nhật ký và hiện "Đã ngừng dùng loại tiền USD".
5. Người có quyền Xóa bấm "Dùng lại" ở loại tiền Ngừng dùng: hệ thống chuyển sang Đang dùng, ghi nhật ký và hiện "Đã dùng lại loại tiền USD".
6. Người có quyền Xóa bấm "Xóa" ở loại tiền chưa được dùng. Hệ thống kiểm tra theo bước 2d, hỏi xác nhận, xóa, ghi nhật ký và hiện "Đã xóa loại tiền USD".

**Luồng khai báo ngân hàng lấy tỷ giá**

1. Người dùng mở thẻ "Ngân hàng lấy tỷ giá", chọn công ty. Hệ thống hiện danh sách gồm: ngân hàng, loại ngoại tệ áp dụng (hoặc "Mọi loại"), đánh dấu ngân hàng mặc định. Các cột tiếp theo là **thứ tự ưu tiên**, **tự lấy tỷ giá**, kết nối, trạng thái. Ngân hàng của các **nguồn tiền** ngoại tệ đã khai báo ở 4.16 có sẵn trong danh sách (QT-77).
2. Người có quyền Tạo bấm "Thêm ngân hàng", nhập các trường theo Bảng 4.13c, bấm "Lưu".
3. Hệ thống kiểm tra theo các bước N3a đến N3c, lưu ở trạng thái Đang dùng và ghi nhật ký. Hệ thống hiện "Đã thêm Vietcombank vào danh sách ngân hàng lấy tỷ giá".
4. Để đổi ngân hàng mặc định của một loại tiền, người có quyền Sửa đánh dấu mặc định ở ngân hàng khác và nhập lý do đổi. Lý do bắt buộc ở mọi lần đổi. Hệ thống bỏ đánh dấu ở ngân hàng mặc định cũ, lưu lý do, ghi nhật ký. Ngân hàng mới dùng cho chứng từ có **ngày chứng từ** từ ngày đổi trở đi. Chứng từ có ngày chứng từ trước ngày đổi vẫn dùng ngân hàng cũ (QT-77). Xong thì hiện "Đã đổi ngân hàng mặc định của USD sang BIDV".
5. Khi lập chứng từ ngoại tệ, hệ thống chọn ngân hàng cho tỷ giá theo QT-78. Hệ thống lưu ngân hàng đã dùng trên chứng từ. Chứng từ ngoại tệ được lập ở FIN-13 FIN_But toan va so cai và các **phân hệ** lập chứng từ.
6. Người có quyền Xóa bấm "Ngừng dùng" trên một ngân hàng lấy tỷ giá. Hệ thống kiểm tra theo các bước N6a, N6b, hỏi xác nhận (QT-93 d), chuyển sang Ngừng dùng và ghi nhật ký, hiện "Đã ngừng dùng Vietcombank trong danh sách ngân hàng lấy tỷ giá". Ngân hàng Ngừng dùng không còn được chọn tự động cho chứng từ mới. Tỷ giá đã lưu và chứng từ cũ giữ nguyên (QT-02).
7. Người có quyền Xóa bấm "Dùng lại" ở ngân hàng Ngừng dùng: hệ thống chuyển sang Đang dùng, ghi nhật ký và hiện "Đã dùng lại Vietcombank trong danh sách ngân hàng lấy tỷ giá". Loại tiền đó có thể đã có ngân hàng mặc định khác Đang dùng. Khi đó ngân hàng được dùng lại không còn là mặc định (QT-77 d). Hệ thống nhắc "USD đã có ngân hàng mặc định BIDV nên Vietcombank dùng lại không là mặc định" (Bảng 3.2 dòng 12).
8. Người có quyền Xóa bấm "Xóa" ở ngân hàng chưa được dùng trên chứng từ nào: hệ thống hỏi xác nhận, xóa, ghi nhật ký và hiện "Đã xóa Vietcombank khỏi danh sách ngân hàng lấy tỷ giá". Ngân hàng đã được dùng thì hiện "Vietcombank đã được dùng nên không xóa được. Hãy ngừng dùng ngân hàng này" (QT-02).

**Luồng nhập tỷ giá**

1. Người dùng mở thẻ "Tỷ giá", lọc theo loại tiền, ngân hàng, khoảng ngày, nguồn. Dòng tỷ giá sắp theo ngày áp dụng, mới nhất ở trên. Có thêm bộ lọc "Thiếu tệp" để thấy dòng chưa có tệp chứng cứ. Bộ lọc Trạng thái mặc định Đang dùng; dòng Đã thay có nhãn và liên kết tới dòng thay nó. Không có dòng khớp thì hiện "Không có tỷ giá USD từ 01/01/2027 đến 31/01/2027. Bấm Thêm tỷ giá hoặc Nhập từ tệp".
2. Người dùng bấm "Thêm tỷ giá", chọn ngoại tệ, ngày áp dụng, ngân hàng công bố, loại tỷ giá. Ô ngân hàng điền sẵn ngân hàng mặc định của loại tiền đó, nếu đã khai báo. Ngân hàng mặc định lấy từ danh sách ngân hàng lấy tỷ giá của công ty đang chọn (QT-77). Người dùng chọn được bất kỳ ngân hàng nào trong **danh mục** ngân hàng (QT-54).
3. Với loại Trung bình, người dùng nhập **tỷ giá mua chuyển khoản** và bán chuyển khoản. Hệ thống tự tính: tỷ giá = (tỷ giá mua chuyển khoản + tỷ giá bán chuyển khoản) ÷ 2 (QT-53). Ví dụ: (25.300 + 25.660) ÷ 2 = 25.480. Với loại Mua hoặc Bán, người dùng nhập thẳng tỷ giá. Người dùng đính kèm tệp chứng cứ, ví dụ ảnh bảng tỷ giá ngân hàng công bố ngày đó.
4. Người dùng bấm "Lưu". Hệ thống kiểm tra theo các bước 4a đến 4f, lưu với nguồn Nhập tay và ghi nhật ký. Dòng Nhập tay và Nhập từ tệp được đưa vào báo cáo ngoại lệ của tháng (QT-79, QT-85). Hệ thống hiện "Đã thêm tỷ giá USD ngày 25/01/2027 của Vietcombank: 25.480".
5. Với ngân hàng bật Tự lấy tỷ giá, mỗi ngày hệ thống tự thêm dòng tỷ giá của ngân hàng đó, nguồn là Tự lấy từ ngân hàng. Hệ thống lấy tỷ giá qua kết nối ở FIN-04 FIN_Ket noi he thong. Người dùng không sửa, không xóa được dòng này. Dòng nhập hàng loạt từ tệp có nguồn Nhập từ tệp và cũng cần kèm tệp chứng cứ; thiếu tệp thì vẫn nhập, dòng hiện nhãn "Thiếu tệp" (QT-79).

**Luồng nhập tỷ giá từ tệp**

1. Người có quyền Tạo bấm "Nhập từ tệp", tải mẫu tệp. Tệp mẫu là tệp Excel (.xlsx) có một dòng tiêu đề và bảy cột: 
   - Loại tiền: mã, ví dụ USD.
   - Ngày áp dụng: ngày/tháng/năm.
   - Ngân hàng công bố: đúng tên trong danh mục ngân hàng, ví dụ Vietcombank.
   - Loại tỷ giá: Mua, Bán hoặc Trung bình.
   - Tỷ giá mua chuyển khoản.
   - Tỷ giá bán chuyển khoản.
   - Tỷ giá: để trống nếu loại Trung bình.
   Số viết theo mục 2.3, dòng 2, ví dụ 25.480,5. Không có cột Nguồn và Trạng thái.
2. Người dùng chọn tệp đã điền, đính kèm một tệp chứng cứ (ảnh hoặc PDF, tối đa 20 MB) cho cả lượt nhập, bấm "Nhập". Tệp sai loại hoặc có mã độc thì hiện "Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác" (FIN-01 mục 6, dòng 4), không nhập dòng nào. Hệ thống hỏi xác nhận "Nhập 23 dòng tỷ giá từ tệp?" với nút "Nhập tệp" và "Không" (QT-93 d). Tệp chứng cứ được gắn vào từng dòng đã thêm của lượt.
3. Hệ thống xét từng dòng. Dòng đúng thì thêm với nguồn Nhập từ tệp. Dòng trùng ngày, ngân hàng, loại tiền và loại tỷ giá với dòng đã có thì bỏ qua (QT-53); hai dòng trùng nhau ngay trong tệp thì dòng đứng trước được thêm, dòng đứng sau bị bỏ qua. Dòng lỗi thì ghi lý do. Ngân hàng khớp theo tên trong danh mục ngân hàng. Lượt nhập làm theo từng dòng độc lập: lỗi hệ thống giữa chừng thì hủy cả lượt, không dòng nào được thêm, và người dùng nhập lại được. Bảng kết quả ghi lý do từng dòng lỗi. Ví dụ: "Dòng 7: tỷ giá phải lớn hơn 0"; "Dòng 9: ngày áp dụng sau hôm nay"; "Dòng 12: chưa có loại tiền EUR"; "Dòng 15: chưa có ngân hàng Vietcom trong danh mục ngân hàng"; "Dòng 18: ngày áp dụng phải theo dạng ngày/tháng/năm".
4. Hệ thống hiện bảng kết quả từng dòng và câu "Đã thêm 20 dòng tỷ giá từ tệp, bỏ qua 2 dòng trùng, 1 dòng lỗi". Hệ thống ghi nhật ký. Các dòng đã thêm vào báo cáo ngoại lệ (QT-85).

**Luồng thay dòng tỷ giá sai**

1. Người có quyền Sửa bấm "Thay dòng sai" trên một dòng Nhập tay, Nhập từ tệp hoặc Tự lấy từ ngân hàng đã dùng để tính (QT-79 e).
2. Người dùng nhập tỷ giá đúng, lý do và tệp chứng cứ, bấm "Lưu".
3. Hệ thống hỏi xác nhận "Thay dòng tỷ giá USD ngày 25/01/2027? Có 3 chứng từ đã dùng dòng cũ" với nút "Thay dòng" và "Không" (QT-93 d). Xác nhận thì hệ thống thêm dòng mới cùng loại tiền, ngân hàng, ngày, loại tỷ giá. Dòng cũ chuyển sang trạng thái Đã thay, không còn được chọn cho chứng từ mới (QT-03, QT-53). Chứng từ đã ghi sổ giữ tỷ giá đã ghi. Dòng cũ đã Đã thay thì lệnh lưu sau bị từ chối, hiện "Dòng tỷ giá này đã được thay" (QT-93 e).
4. Hệ thống hiện danh sách chứng từ đã dùng dòng cũ, để kế toán sửa thẳng trên phiếu gốc ở FIN-13 (kỳ đã khóa thì mở lại kỳ, QT-20.1). Hệ thống ghi nhật ký, gửi thông báo kiểm soát cho Tổng giám đốc và đưa việc thay vào báo cáo ngoại lệ (QT-84, QT-85). Màn hình hiện "Đã thay dòng tỷ giá. Có 3 chứng từ đã dùng dòng cũ".

Quy tắc hiển thị: ở bước 2, ô ngoại tệ không hiện đồng tiền hạch toán và loại tiền Ngừng dùng.

**Luồng ngoại lệ**

Loại tiền:

- Loại tiền, bước 2a. Mã đã tồn tại: hệ thống hiện "Mã loại tiền đã tồn tại. Hãy nhập mã khác", không lưu (QT-52).
- Loại tiền, bước 2b. Đánh dấu một loại tiền khác là đồng tiền hạch toán: hệ thống hiện "Đồng tiền hạch toán đã là VND. Hãy bỏ đánh dấu đồng tiền hạch toán", không lưu (QT-52).
- Loại tiền, bước 2c. **Ngừng dùng** VND: hệ thống hiện "Không ngừng dùng được đồng tiền hạch toán", không đổi gì (QT-52).
- Loại tiền, bước 2e. Mã không đúng 3 chữ cái in hoa: hệ thống không lưu, hiện "Mã loại tiền phải là 3 chữ cái in hoa, ví dụ USD. Hãy nhập lại" (QT-52).
- Loại tiền, bước 2f. Chưa nhập Tên loại tiền: hệ thống không lưu, hiện "Chưa nhập Tên loại tiền. Hãy nhập Tên loại tiền".
- Loại tiền, bước 2g. Ngừng dùng loại tiền còn nguồn tiền Đang dùng gắn vào: hệ thống không đổi trạng thái, hiện "Loại tiền USD đang được dùng ở nguồn tiền USD-HL. Hãy ngừng dùng nguồn tiền đó trước".
- Loại tiền, bước 2d. Xóa loại tiền đã được dùng: hệ thống hiện "Loại tiền đã được dùng nên không xóa được. Hãy ngừng dùng loại tiền này", không xóa (QT-02).

Tỷ giá:

- 4a. Trùng loại tiền, ngân hàng, ngày và loại tỷ giá: hệ thống hiện "Đã có tỷ giá trung bình của USD tại Vietcombank ngày 25/01/2027. Hãy sửa dòng đã có, hoặc bấm Thay dòng sai nếu dòng đó đã được dùng", không lưu (QT-53).
- 4b. Tỷ giá nhỏ hơn hoặc bằng 0: hệ thống hiện "Tỷ giá phải lớn hơn 0. Hãy nhập lại", không lưu.
- 4c. Sửa hoặc xóa tỷ giá đã dùng trên chứng từ: hệ thống hiện "Tỷ giá đã được dùng để tính nên không sửa được. Hãy bấm Thay dòng sai trên dòng này", không lưu (QT-03). Dòng chưa dùng thì sửa, xóa được và có ghi nhật ký, không cần Tổng giám đốc xác nhận. Riêng dòng Tự lấy từ ngân hàng thì không sửa, không xóa; đã dùng thì có nút Thay dòng sai (QT-79).
- 4d. Chưa đính kèm tệp chứng cứ: hệ thống vẫn lưu, dòng hiện nhãn "Thiếu tệp" và nhắc "Chưa có tệp chứng cứ của tỷ giá. Nên đính kèm ảnh bảng tỷ giá ngân hàng công bố" (QT-79). (Bỏ theo quyết định 10/12/2026: chặn lưu khi thiếu tệp.)
- 4e. Ngày áp dụng sau hôm nay: hệ thống hiện "Ngày áp dụng không được sau hôm nay. Hãy nhập lại", không lưu.
- 4f. Tỷ giá mua sai: hệ thống hiện "Tỷ giá mua chuyển khoản phải lớn hơn 0 và không lớn hơn tỷ giá bán. Hãy nhập lại", không lưu.
- 5a. Hệ thống tự lấy tỷ giá không thành công trong ngày: hệ thống không tạo dòng tỷ giá. Lỗi kết nối được ghi nhận. Kế toán trưởng và quản trị viên được thông báo theo FIN-04 QT-15. Người dùng nhập tay tỷ giá của ngày đó nếu cần, nên kèm tệp chứng cứ, hoặc nhờ quản trị viên chạy lại lượt ở FIN-04 (FIN-04 QT-34 g).
- 5b. Ngân hàng công bố lại tỷ giá của một ngày đã có dòng Tự lấy từ ngân hàng: hệ thống xử lý theo hai trường hợp. Dòng chưa được dùng để tính thì hệ thống ghi đè bằng tỷ giá mới và ghi nhật ký. Dòng đã dùng thì giữ nguyên (QT-79). Tỷ giá công bố lại chỉ được lấy khi có lượt sau trong cùng ngày, do quản trị viên chạy đồng bộ hoặc chạy lại ở FIN-04; lịch chỉ chạy một lần mỗi ngày. Ngày đó đã có dòng Nhập tay hoặc Nhập từ tệp cùng loại tiền, ngân hàng, loại tỷ giá thì lượt tự lấy giữ dòng đã có, không ghi đè (FIN-04 QT-34 h). Với dòng nhập từ tệp trùng cả loại tiền, ngân hàng, ngày và loại tỷ giá với dòng đã có, hệ thống giữ dòng đã có. Hệ thống báo dòng trùng trong kết quả nhập (QT-53).
- Nhập từ tệp, bước 2a. Tệp quá giới hạn: hệ thống không nhập dòng nào, hiện "Tệp vượt quá 5.000 dòng hoặc 5 MB. Hãy chia nhỏ tệp" (mục 2.3).
- Nhập từ tệp, bước 2b. Chưa đính kèm tệp chứng cứ: hệ thống vẫn nhập, các dòng hiện nhãn "Thiếu tệp" và nhắc "Chưa đính kèm tệp chứng cứ. Nên đính kèm sau" (QT-79). (Bỏ theo quyết định 10/12/2026: chặn nhập khi thiếu tệp.)
- Thay dòng sai, bước 2a. Thiếu lý do: hệ thống không lưu, hiện "Chưa nhập lý do thay dòng tỷ giá. Hãy nhập lý do". Thiếu tệp chứng cứ thì vẫn lưu, dòng thay hiện nhãn "Thiếu tệp".

Chọn ngân hàng khi lập chứng từ (bước 5 của luồng khai báo ngân hàng lấy tỷ giá):

- N5a. Ngân hàng có công bố loại tiền này nhưng thiếu tỷ giá ở ngày cần dùng: chứng từ lấy dòng tỷ giá gần nhất trước đó của cùng ngân hàng. Ví dụ ngày cần dùng là ngày nghỉ (QT-78). Dòng gần nhất dùng được dù cũ bao nhiêu ngày. Hệ thống hiện ngày của tỷ giá được dùng, ví dụ "Tỷ giá USD của Vietcombank ngày 02/02/2027" khi cần ngày 10/02/2027. Chứng từ chưa ghi sổ mà sau đó ngân hàng có dòng tỷ giá đúng ngày cần dùng thì khi mở lại hoặc khi ghi sổ, hệ thống hiện "Đã có tỷ giá USD của Vietcombank ngày 07/01/2027. Hãy chọn lại tỷ giá trước khi ghi sổ". Chứng từ đã ghi sổ giữ tỷ giá đã dùng; muốn đổi thì sửa thẳng trên phiếu gốc ở kỳ chưa khóa.
- N5b. (đã bỏ theo quyết định họp 10/12/2026: tham số số ngày tối đa của tỷ giá thay thế, không còn giới hạn tuổi của tỷ giá thay thế).
- N5c. Ngân hàng mặc định không bao giờ công bố tỷ giá của loại tiền này: hệ thống lấy tỷ giá của ngân hàng khác. Ngân hàng đó là ngân hàng kế tiếp theo thứ tự ưu tiên (QT-78).
- N5d. Không ngân hàng nào trong danh sách công bố loại tiền này: kế toán tự quy đổi qua một đồng tiền trung gian. Kế toán gõ tỷ giá đã quy đổi trên chứng từ. Hệ thống không tự quy đổi. Cách quy đổi phải áp dụng như nhau giữa các kỳ và được thuyết minh (QT-78).
- N5e. Công ty chưa có ngân hàng mặc định nào: phân hệ lập chứng từ báo "Hoàn Long chưa khai báo ngân hàng mặc định để lấy tỷ giá. Hãy khai báo ở danh sách ngân hàng lấy tỷ giá". Phân hệ đó dẫn về màn hình này (QT-37). Người không có quyền Sửa ở FIN-02 thì câu báo là "Hoàn Long chưa khai báo ngân hàng mặc định để lấy tỷ giá. Hãy nhờ Kế toán trưởng khai báo ở danh sách ngân hàng lấy tỷ giá".
- N5f. Ngân hàng chưa có dòng tỷ giá nào của loại tiền này từ trước tới ngày cần dùng: ô tỷ giá để trống, người lập gõ tỷ giá hoặc nhờ Kế toán trưởng bổ sung dòng tỷ giá (FIN-13 4.2 ngoại lệ 5b).

Ngân hàng lấy tỷ giá:

- N3a. Trùng cả công ty, ngân hàng và loại tiền với một dòng đã có: hệ thống hiện "Vietcombank đã có trong danh sách cho loại tiền này. Hãy sửa dòng đã có", không lưu (QT-77).
- N3b. Bật Tự lấy tỷ giá mà chưa chọn kết nối: hệ thống hiện "Chưa chọn kết nối để tự lấy tỷ giá. Hãy chọn kết nối hoặc tắt Tự lấy tỷ giá", không lưu (QT-79).
- N3c. Thứ tự ưu tiên trùng một ngân hàng khác của cùng công ty và loại tiền: hệ thống hiện "Thứ tự ưu tiên 2 đã có ở BIDV. Hãy chọn số khác", không lưu.
- N4a. Đổi ngân hàng mặc định mà chưa nhập lý do: hệ thống hiện "Chưa nhập lý do đổi ngân hàng mặc định. Hãy nhập lý do", không lưu (QT-77).
- N4b. Bỏ đánh dấu ngân hàng mặc định duy nhất khi công ty đã có giao dịch ngoại tệ: hệ thống không lưu. Hệ thống hiện "Công ty sẽ không còn ngân hàng mặc định để lấy tỷ giá. Hãy chọn ngân hàng mặc định khác trước" (QT-37).
- N6a. Ngừng dùng ngân hàng mặc định duy nhất khi công ty đã có giao dịch ngoại tệ: hệ thống hiện câu báo như N4b, không ngừng dùng (QT-37).
- N6b. Ngân hàng còn nguồn tiền ngoại tệ Đang dùng: hệ thống không ngừng dùng. Hệ thống hiện "Vietcombank còn nguồn tiền ngoại tệ đang dùng nên không ngừng dùng được. Hãy ngừng dùng nguồn tiền đó trước" (QT-77).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Đã có tỷ giá trung bình USD của Vietcombank ngày 25/01/2027. | Thêm tỷ giá trung bình USD cùng ngày của BIDV. | Lưu được, vì khác ngân hàng (QT-53). |
| 2 | Hoàn Long đã có Vietcombank trong danh sách ngân hàng lấy tỷ giá. | Thêm BIDV thứ tự ưu tiên 2, rồi thêm ngân hàng thứ ba, thứ tư. | Đều lưu được, không giới hạn số ngân hàng (QT-77). |
| 3 | Hoàn Long đã có danh sách ngân hàng lấy tỷ giá. | Chuyển sang Mindra. | Thấy danh sách riêng của Mindra. Thay đổi ở Hoàn Long không ảnh hưởng Mindra. |
| 4 | Danh mục ngân hàng nạp sẵn. | Mở ô chọn ngân hàng. | Chọn được mọi ngân hàng Đang dùng trong danh mục. Release 0 không có màn hình thêm, sửa ngân hàng (QT-54). |
| 5 | Vietcombank là ngân hàng mặc định cho mọi loại ngoại tệ. BIDV là ngân hàng mặc định riêng cho USD. | Lập một hóa đơn bằng USD, rồi một hóa đơn bằng EUR. | Hóa đơn USD lấy tỷ giá BIDV. Hóa đơn EUR lấy tỷ giá Vietcombank (QT-77). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 6 | Hoàn Long đã đổi ngân hàng mặc định của USD sang BIDV; Vietcombank đang Ngừng dùng. | Bấm "Dùng lại" ở Vietcombank. | Vietcombank về Đang dùng, không là mặc định; hiện "USD đã có ngân hàng mặc định BIDV nên Vietcombank dùng lại không là mặc định" (QT-77 d). |

**Bảng 4.13a Dữ liệu nhập của loại tiền**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã loại tiền | 3 chữ cái, duy nhất (QT-52) | Chữ in hoa, đúng 3 ký tự | Có | USD |
| 2 | Tên loại tiền | | Chữ, tối đa 100 ký tự | Có | Đô la Mỹ |
| 3 | Số chữ số thập phân | Số chữ số sau dấu phẩy khi hiển thị và làm tròn. Khóa khi loại tiền đã được dùng. | Số nguyên từ 0 đến 4 | Có | 2 |
| 4 | Đồng tiền hạch toán | Chỉ VND được đánh dấu | Ô đánh dấu, Có hoặc Không | Có | Không |

**Bảng 4.13b Dữ liệu nhập của tỷ giá**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Loại tiền | Ngoại tệ Đang dùng | Ô chọn | Có | USD |
| 2 | Ngày áp dụng | | Ngày, dạng ngày/tháng/năm. Không sau hôm nay (4e). | Có | 25/01/2027 |
| 3 | Ngân hàng công bố | Chọn từ danh mục ngân hàng (FIN-03 QT-31). Bất kỳ ngân hàng nào trong danh mục cũng chọn được. Điền sẵn ngân hàng mặc định của loại tiền (bước 2); người dùng đổi được. | Ô chọn ngân hàng | Có | Vietcombank |
| 4 | Loại tỷ giá | Mua, Bán, Trung bình | Ô chọn | Có | Trung bình |
| 5 | Tỷ giá mua chuyển khoản | Nhập khi loại tỷ giá là Trung bình. Lớn hơn 0 và không lớn hơn tỷ giá bán (4f). | Số, tối đa 6 chữ số thập phân, dạng 25.950,5 | Tùy trường 4 | 25.300 |
| 6 | **Tỷ giá bán chuyển khoản** | Nhập khi loại tỷ giá là Trung bình. Không nhỏ hơn tỷ giá mua (4f). | Số, tối đa 6 chữ số thập phân | Tùy trường 4 | 25.660 |
| 7 | Tỷ giá | Số đồng Việt Nam đổi một đơn vị ngoại tệ. Hệ thống tự tính với loại Trung bình. | Số lớn hơn 0, tối đa 6 chữ số thập phân | Có | 25.480 |
| 8 | Nguồn | Hệ thống ghi một trong ba giá trị: Nhập tay, Tự lấy từ ngân hàng, Nhập từ tệp (QT-79). Người dùng chỉ xem. | Chữ, chỉ xem | Có | Nhập tay |
| 9 | Tệp chứng cứ | Ảnh hoặc tệp bảng tỷ giá ngân hàng công bố. Cần có khi nguồn là Nhập tay hoặc Nhập từ tệp; thiếu tệp vẫn lưu, dòng hiện nhãn "Thiếu tệp" (QT-79). | **Tệp đính kèm**, tối đa 20 MB | Không | bang-ty-gia-vcb-25-01-2027.png |
| 10 | Trạng thái | Đang dùng hoặc Đã thay. Hệ thống ghi Đã thay khi dòng bị thay theo luồng thay dòng tỷ giá sai. | Chữ, chỉ xem | Có | Đang dùng |

**Bảng 4.13c Dữ liệu nhập của ngân hàng lấy tỷ giá**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Ngân hàng | Chọn từ danh mục ngân hàng (FIN-03 QT-31) | Ô chọn ngân hàng | Có | Vietcombank |
| 3 | Loại ngoại tệ áp dụng | Một ngoại tệ Đang dùng. Để trống là áp dụng cho mọi loại ngoại tệ. Không có hai dòng trùng cả công ty, ngân hàng và loại ngoại tệ (QT-77). | Ô chọn | Không | (để trống: mọi loại) |
| 4 | Ngân hàng mặc định | Dùng cho chứng từ không đi qua **tài khoản** ngân hàng. Mỗi công ty, mỗi loại tiền chỉ có một dòng mặc định Đang dùng (QT-77). Ngân hàng đầu tiên của loại tiền, hoặc của Mọi loại, được đánh dấu mặc định sẵn. | Ô đánh dấu, Có hoặc Không | Có | Có |
| 5 | Thứ tự ưu tiên | Số nguyên, số nhỏ xét trước. Dùng để chọn ngân hàng thay khi ngân hàng mặc định không công bố tỷ giá của loại tiền (QT-78). Không trùng ngân hàng khác của cùng công ty và loại tiền (N3c). | Số nguyên | Có | 1 |
| 6 | Tự lấy tỷ giá | Bật thì hệ thống tự lấy tỷ giá hằng ngày của ngân hàng này (QT-79). | Ô đánh dấu, Có hoặc Không | Có | Không |
| 7 | Kết nối | Kết nối dùng để lấy tỷ giá. Chỉ liệt kê kết nối loại Ngân hàng đã khai loại dữ liệu Tỷ giá, dùng chung hoặc riêng của công ty đang chọn, không Ngừng dùng (FIN-04 QT-34 f). Bắt buộc khi bật Tự lấy tỷ giá. | Ô chọn kết nối | Tùy trường 6 | |
| 8 | Lý do đổi ngân hàng mặc định | Bắt buộc khi đổi ngân hàng mặc định của một loại tiền sang ngân hàng khác. | Chữ, nhiều dòng | Tùy trường 4 | Chuyển tài khoản thanh toán chính sang BIDV từ 01/07/2027 |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Loại tiền**

```mermaid
flowchart TD
S([Bấm Thêm loại tiền, nhập Bảng 4.13a, bấm Lưu;<br/>hoặc người có quyền Sửa bấm Sửa, đổi tên, số chữ số thập phân]) --> A{"Mã loại tiền<br/>đã tồn tại?<br/>QT-52"}
A -->|Có| X1["Không lưu.<br/>Loại tiền, bước 2a"]:::x
A -->|Không| A2{"Mã không đúng<br/>3 chữ cái in hoa?<br/>QT-52"}
A2 -->|Có| X5["Không lưu.<br/>Loại tiền, bước 2e"]:::x
A2 -->|Không| A3{"Chưa nhập<br/>Tên loại tiền?"}
A3 -->|Có| X6["Không lưu.<br/>Loại tiền, bước 2f"]:::x
A3 -->|Không| B{"Đánh dấu đồng tiền hạch toán<br/>cho loại khác VND?<br/>QT-52"}
B -->|Có| X2["Không lưu.<br/>Loại tiền, bước 2b"]:::x
B -->|Không| C["Lưu Đang dùng, ghi nhật ký, hiện Đã thêm<br/>hoặc Đã lưu loại tiền, chọn sẵn dòng<br/>QT-62, QT-93"]:::s --> E1([Kết thúc]):::e
N([Người có quyền Xóa bấm Ngừng dùng,<br/>Dùng lại hoặc Xóa một loại tiền]) --> N0{"Bấm nút nào?"}
N0 -->|Ngừng dùng| N1{"Là VND?<br/>QT-52"}
N1 -->|Có| X3["Không đổi gì.<br/>Loại tiền, bước 2c"]:::x
N1 -->|Không| N4{"Còn nguồn tiền Đang dùng<br/>gắn vào?"}
N4 -->|Có| X7["Không đổi trạng thái.<br/>Loại tiền, bước 2g"]:::x
N4 -->|Không| N5["Hỏi xác nhận, chuyển Ngừng dùng,<br/>ghi nhật ký, hiện Đã ngừng dùng<br/>QT-02, QT-62, QT-93"]:::s --> E3([Kết thúc]):::e
N0 -->|Dùng lại| N6["Chuyển Đang dùng, ghi nhật ký,<br/>hiện Đã dùng lại loại tiền<br/>QT-62"]:::s --> E4([Kết thúc]):::e
N0 -->|Xóa| N2{"Loại tiền<br/>đã được dùng?<br/>QT-02"}
N2 -->|Có| X4["Không xóa.<br/>Loại tiền, bước 2d"]:::x
N2 -->|Không| N3["Hỏi xác nhận, xóa, ghi nhật ký,<br/>hiện Đã xóa loại tiền<br/>QT-62, QT-93"]:::s --> E2([Kết thúc]):::e

class N e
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

**Sơ đồ luồng: Thêm ngân hàng lấy tỷ giá**

```mermaid
flowchart TD
S([Mở thẻ Ngân hàng lấy tỷ giá,<br/>chọn công ty]) --> A["Hiện danh sách. Ngân hàng của các nguồn tiền<br/>ngoại tệ đã có sẵn trong danh sách<br/>QT-77"]:::s
A --> B["Người có quyền Tạo bấm Thêm ngân hàng,<br/>nhập Bảng 4.13c, bấm Lưu"]:::u
B --> C{"Trùng công ty, ngân hàng<br/>và loại tiền với dòng đã có?<br/>QT-77"}
C -->|Có| X1["Không lưu.<br/>Ngoại lệ N3a"]:::x
C -->|Không| D{"Bật Tự lấy tỷ giá<br/>mà chưa chọn kết nối?<br/>QT-79"}
D -->|Có| X2["Không lưu.<br/>Ngoại lệ N3b"]:::x
D -->|Không| D2{"Thứ tự ưu tiên trùng ngân hàng khác<br/>của cùng công ty và loại tiền?"}
D2 -->|Có| X3["Không lưu.<br/>Ngoại lệ N3c"]:::x
D2 -->|Không| F["Lưu Đang dùng, ghi nhật ký,<br/>hiện Đã thêm vào danh sách ngân hàng lấy tỷ giá<br/>QT-62"]:::s --> E1([Kết thúc]):::e
R([Người có quyền Xóa bấm Dùng lại hoặc Xóa<br/>ở một ngân hàng]) --> R0{"Bấm nút nào?"}
R0 -->|Dùng lại| R1["Chuyển Đang dùng, ghi nhật ký, hiện Đã dùng lại.<br/>Loại tiền đã có ngân hàng mặc định khác thì ngân hàng này<br/>không là mặc định, hiện câu nhắc<br/>QT-77"]:::s --> E2([Kết thúc]):::e
R0 -->|Xóa| R2{"Ngân hàng đã được dùng<br/>trên chứng từ?<br/>QT-02"}
R2 -->|Có| X4["Không xóa, hướng dẫn ngừng dùng"]:::x
R2 -->|Không| R3["Hỏi xác nhận, xóa, ghi nhật ký,<br/>hiện Đã xóa khỏi danh sách<br/>QT-62, QT-93"]:::s --> E3([Kết thúc]):::e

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

**Sơ đồ luồng: Đổi ngân hàng mặc định, ngừng dùng ngân hàng**

```mermaid
flowchart TD
S([Người có quyền Sửa đánh dấu<br/>mặc định ở ngân hàng khác]) --> A{"Đã nhập<br/>lý do đổi?<br/>QT-77"}
A -->|Chưa| X1["Không lưu.<br/>Ngoại lệ N4a"]:::x
A -->|Rồi| B["Bỏ dấu ở ngân hàng cũ, lưu lý do, ghi nhật ký.<br/>Ngân hàng mới dùng cho chứng từ có ngày từ ngày đổi;<br/>chứng từ trước ngày đổi vẫn dùng ngân hàng cũ<br/>QT-77, QT-62"]:::s --> E1([Kết thúc]):::e
G([Bỏ dấu ngân hàng mặc định, hoặc<br/>người có quyền Xóa bấm Ngừng dùng]) --> G1{"Là ngân hàng mặc định duy nhất<br/>và công ty đã có giao dịch ngoại tệ?<br/>QT-37"}
G1 -->|Có| X2["Không lưu.<br/>Ngoại lệ N4b, N6a"]:::x
G1 -->|Không| G2{"Ngừng dùng mà ngân hàng còn<br/>nguồn tiền ngoại tệ Đang dùng?<br/>QT-77"}
G2 -->|Có| X3["Không ngừng dùng.<br/>Ngoại lệ N6b"]:::x
G2 -->|Không| G3["Hỏi xác nhận khi ngừng dùng, lưu, ghi nhật ký.<br/>Ngân hàng Ngừng dùng không còn được chọn tự động;<br/>tỷ giá và chứng từ cũ giữ nguyên<br/>QT-02, QT-62, QT-93"]:::s --> E2([Kết thúc]):::e

class G e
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

**Sơ đồ luồng: Nhập tỷ giá**

```mermaid
flowchart TD
S([Bấm Thêm tỷ giá: chọn ngoại tệ, ngày,<br/>ngân hàng công bố, loại tỷ giá]) --> A["Ô ngân hàng điền sẵn ngân hàng mặc định của loại tiền;<br/>chọn được mọi ngân hàng trong danh mục. Ô ngoại tệ không hiện<br/>đồng tiền hạch toán và loại tiền Ngừng dùng<br/>QT-77, QT-54"]:::s
A --> B{"Loại tỷ giá<br/>là Trung bình?"}
B -->|Có| B1["Nhập tỷ giá mua và bán chuyển khoản;<br/>hệ thống tính trung bình cộng<br/>QT-53"]:::u
B -->|Không| B2["Nhập thẳng tỷ giá<br/>Mua hoặc Bán"]:::u
B1 --> C["Đính kèm tệp chứng cứ nếu có, bấm Lưu<br/>QT-79"]:::u
B2 --> C
C --> D{"Trùng loại tiền, ngân hàng,<br/>ngày và loại tỷ giá?<br/>QT-53"}
D -->|Có| X1["Không lưu.<br/>Ngoại lệ 4a"]:::x
D -->|Không| F{"Tỷ giá nhỏ hơn<br/>hoặc bằng 0?"}
F -->|Có| X2["Không lưu.<br/>Ngoại lệ 4b"]:::x
F -->|Không| G2{"Ngày áp dụng sau hôm nay?"}
G2 -->|Có| X6["Không lưu.<br/>Ngoại lệ 4e"]:::x
G2 -->|Không| G3{"Loại Trung bình mà tỷ giá mua chuyển khoản<br/>nhỏ hơn hoặc bằng 0, hoặc lớn hơn tỷ giá bán?"}
G3 -->|Có| X7["Không lưu.<br/>Ngoại lệ 4f"]:::x
G3 -->|Không| G{"Chưa có<br/>tệp chứng cứ?<br/>QT-79"}
G -->|Có| G4["Vẫn lưu, dòng hiện nhãn Thiếu tệp,<br/>nhắc nên đính kèm. Ngoại lệ 4d"]:::s --> H
G -->|Không| H["Lưu nguồn Nhập tay, ghi nhật ký,<br/>vào báo cáo ngoại lệ tháng, hiện Đã thêm tỷ giá<br/>QT-79, QT-85"]:::s --> E1([Kết thúc]):::e
Q([Sửa hoặc xóa một dòng tỷ giá]) --> Q1{"Dòng nguồn Tự lấy<br/>từ ngân hàng?<br/>QT-79"}
Q1 -->|Có| X4["Không sửa, không xóa được;<br/>đã dùng thì có nút Thay dòng sai<br/>QT-79"]:::x
Q1 -->|Không| Q2{"Đã dùng để tính<br/>trên chứng từ?<br/>QT-03"}
Q2 -->|Có| X5["Không lưu, hướng dẫn Thay dòng sai.<br/>Ngoại lệ 4c"]:::x
Q2 -->|Không| Q3["Lưu hoặc xóa (xóa thì hỏi xác nhận, bấm Không<br/>thì không xóa), ghi nhật ký,<br/>không cần Tổng giám đốc xác nhận<br/>QT-62, QT-93"]:::s --> E2([Kết thúc]):::e

class Q e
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

**Sơ đồ luồng: Nhập tỷ giá từ tệp**

```mermaid
flowchart TD
S([Người có quyền Tạo bấm Nhập từ tệp,<br/>tải mẫu tệp theo Bảng 4.13b]) --> A["Chọn tệp đã điền, đính kèm một tệp chứng cứ<br/>cho cả lượt nhập, bấm Nhập"]:::u
A --> A1{"Tệp sai loại<br/>hoặc có mã độc?"}
A1 -->|Có| X3["Không nhập dòng nào, hiện<br/>tệp không hợp lệ, hãy chọn tệp khác"]:::x
A1 -->|Không| B{"Tệp quá 5.000 dòng<br/>hoặc 5 MB?"}
B -->|Có| X1["Không nhập dòng nào.<br/>Nhập từ tệp, bước 2a"]:::x
B -->|Không| B2{"Hỏi xác nhận nhập số dòng từ tệp.<br/>Bấm Nhập tệp?<br/>QT-93"}
B2 -->|Không| B3["Không nhập"]:::s --> E2([Kết thúc]):::e
B2 -->|Có| D["Xét từng dòng: dòng đúng thêm với nguồn Nhập từ tệp;<br/>trùng ngày, ngân hàng, loại tiền, loại tỷ giá với dòng đã có<br/>hoặc dòng trước trong tệp thì bỏ qua; dòng lỗi ghi lý do.<br/>Lỗi hệ thống giữa chừng thì hủy cả lượt<br/>QT-53"]:::s
D --> C{"Chưa đính kèm<br/>tệp chứng cứ?<br/>QT-79"}
C -->|Có| C1["Vẫn nhập, các dòng đã thêm hiện nhãn Thiếu tệp,<br/>nhắc nên đính kèm sau. Nhập từ tệp, bước 2b"]:::s --> F
C -->|Không| C2["Gắn tệp chứng cứ vào từng dòng đã thêm"]:::s --> F
F["Hiện kết quả từng dòng và số dòng đã thêm, bỏ qua, lỗi.<br/>Ghi nhật ký, dòng đã thêm vào báo cáo ngoại lệ<br/>QT-62, QT-85"]:::s --> E1([Kết thúc]):::e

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

**Sơ đồ luồng: Thay dòng tỷ giá sai**

```mermaid
flowchart TD
S([Người có quyền Sửa bấm Thay dòng sai<br/>trên dòng tỷ giá đã dùng để tính<br/>QT-79]) --> A["Nhập tỷ giá đúng, lý do,<br/>tệp chứng cứ, bấm Lưu"]:::u
A --> B{"Thiếu lý do?"}
B -->|Có| X1["Không lưu.<br/>Thay dòng sai, bước 2a"]:::x
B -->|Không| B2{"Hỏi xác nhận thay dòng, nêu số chứng từ<br/>đã dùng dòng cũ. Bấm Thay dòng?<br/>QT-93"}
B2 -->|Không| B3["Không lưu"]:::s --> E2([Kết thúc]):::e
B2 -->|Có| B4{"Dòng cũ đã Đã thay<br/>do lệnh trước?"}
B4 -->|Có| X2["Từ chối, hiện dòng tỷ giá này đã được thay"]:::x
B4 -->|Không| C["Thêm dòng mới cùng loại tiền, ngân hàng, ngày,<br/>loại tỷ giá; thiếu tệp thì dòng thay hiện nhãn Thiếu tệp.<br/>Dòng cũ thành Đã thay, không còn được chọn;<br/>chứng từ đã ghi sổ giữ tỷ giá đã ghi<br/>QT-03, QT-53"]:::s
C --> D["Hiện danh sách chứng từ đã dùng dòng cũ để kế toán sửa thẳng<br/>trên phiếu gốc ở FIN-13; kỳ đã khóa thì mở lại kỳ.<br/>Ghi nhật ký, đưa vào báo cáo ngoại lệ<br/>QT-20.1, QT-62, QT-85"]:::s
D --> T["Gửi thông báo kiểm soát<br/>cho Tổng giám đốc<br/>QT-84"]:::s --> E1([Kết thúc]):::e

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

**Sơ đồ luồng: Tự lấy tỷ giá hằng ngày**

```mermaid
flowchart TD
S([Mỗi ngày, với ngân hàng<br/>bật Tự lấy tỷ giá]) --> A{"Lấy tỷ giá qua kết nối<br/>FIN-04 thành công?"}
A -->|Không| A1["Không tạo dòng; lỗi kết nối ghi nhận, Kế toán trưởng<br/>và quản trị viên được báo theo FIN-04 QT-15.<br/>Người dùng nhập tay nếu cần. Ngoại lệ 5a"]:::s --> E1([Kết thúc]):::e
A -->|Có| A2{"Ngày đó đã có dòng Nhập tay hoặc<br/>Nhập từ tệp cùng loại tiền, ngân hàng,<br/>loại tỷ giá?"}
A2 -->|Có| A3["Giữ dòng đã có, không ghi đè<br/>FIN-04 QT-34"]:::s --> E5([Kết thúc]):::e
A2 -->|Không| B{"Ngày đó đã có dòng<br/>Tự lấy từ ngân hàng?"}
B -->|Chưa| B1["Thêm dòng nguồn Tự lấy từ ngân hàng<br/>QT-79"]:::s --> E2([Kết thúc]):::e
B -->|Rồi| C{"Dòng đó đã<br/>dùng để tính?<br/>QT-79"}
C -->|Chưa| C1["Ghi đè bằng tỷ giá mới,<br/>ghi nhật ký. Ngoại lệ 5b"]:::s --> E3([Kết thúc]):::e
C -->|Rồi| C2["Giữ nguyên dòng cũ.<br/>Ngoại lệ 5b"]:::s --> E4([Kết thúc]):::e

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

**Sơ đồ luồng: Chọn tỷ giá khi lập chứng từ ngoại tệ**

```mermaid
flowchart TD
S([Lập chứng từ ngoại tệ ở phân hệ khác]) --> A{"Chứng từ đi qua<br/>tài khoản ngân hàng?<br/>QT-78"}
A -->|Có| A1["Lấy ngân hàng<br/>của nguồn tiền"]:::s
A -->|Không| B{"Công ty đã có<br/>ngân hàng mặc định?<br/>QT-37"}
B -->|Chưa| X1["Báo chưa khai báo ngân hàng mặc định,<br/>dẫn về màn hình này. Ngoại lệ N5e"]:::x
B -->|Rồi| B1{"Ngân hàng mặc định có công bố<br/>tỷ giá loại tiền này?<br/>QT-78"}
B1 -->|Có| B5["Lấy ngân hàng mặc định"]:::s
B1 -->|Không bao giờ| B2{"Ngân hàng kế tiếp theo<br/>thứ tự ưu tiên có công bố?<br/>QT-78"}
B2 -->|Có| B3["Lấy ngân hàng đó.<br/>Ngoại lệ N5c"]:::s
B2 -->|Không ngân hàng nào| B4["Kế toán tự quy đổi qua đồng tiền trung gian,<br/>nhập tay tỷ giá. Hệ thống không tự quy đổi.<br/>Ngoại lệ N5d"]:::u --> E1([Kết thúc]):::e
A1 --> C
B5 --> C
B3 --> C
C{"Ngân hàng có tỷ giá<br/>ở ngày chứng từ?"}
C -->|Có| H["Dùng tỷ giá đó, lưu ngân hàng đã dùng trên chứng từ.<br/>Kế toán đổi được sang ngân hàng khác có tỷ giá ngày đó<br/>QT-78"]:::s --> E2([Kết thúc]):::e
C -->|Không| C2{"Ngân hàng có dòng tỷ giá nào<br/>trước ngày cần dùng?"}
C2 -->|Không| X2["Ô tỷ giá để trống; người lập gõ tỷ giá<br/>hoặc nhờ Kế toán trưởng bổ sung dòng tỷ giá.<br/>Ngoại lệ N5f"]:::u --> E4([Kết thúc]):::e
C2 -->|Có| D1["Dùng dòng gần nhất trước đó của cùng ngân hàng,<br/>dù cũ bao nhiêu ngày, hiện ngày của tỷ giá được dùng.<br/>Ngoại lệ N5a"]:::s --> D2
D2{"Chứng từ chưa ghi sổ, sau đó ngân hàng<br/>có dòng đúng ngày?"}
D2 -->|Có| D3["Khi mở lại hoặc ghi sổ hiện đã có tỷ giá đúng ngày,<br/>hãy chọn lại trước khi ghi sổ"]:::s --> E3([Kết thúc]):::e
D2 -->|Không| H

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
