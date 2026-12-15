# FIN-13 UC 4.4 Ghi sổ bút toán

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Ghi sổ bút toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Ghi sổ bút toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần ghi sổ để bút toán có số liên tục và số dư cập nhật ngay. Tổng giám đốc cần biết bút toán lập tay vào tài khoản nhạy cảm nào còn thiếu tệp đính kèm: bút toán đó hiện nhãn "Thiếu tệp" và có dòng trong báo cáo ngoại lệ. |
| Tác nhân | Người có quyền **Ghi sổ** |
| Mô tả ngắn | Người dùng ghi **bút toán** nháp vào sổ. Hệ thống kiểm tra đủ điều kiện, cấp **số bút toán** và **số chứng từ**. Hệ thống cập nhật **số dư** ngay, lưu **mã kiểm tra bút toán** và khóa nội dung bút toán. |
| Điều kiện trước | Thỏa cả ba điều:<br>- Người dùng đã đăng nhập.<br>- **Pháp nhân** của bản ghi đang hoạt động. Pháp nhân ngừng hoạt động thì mọi thao tác ghi bị chặn (FIN-01 FIN_Quan tri va phan quyen).<br>- Bút toán Nháp đã lưu. |
| Điều kiện kích hoạt | Bút toán ở trạng thái Nháp. Người dùng có quyền Ghi sổ ở **pháp nhân** của bút toán. Người dùng bấm "Ghi sổ" trên trang chi tiết hoặc "Lưu và ghi sổ" trên biểu mẫu. |
| Quy tắc áp dụng | QT-01 đến QT-19, QT-31, QT-32, QT-33, QT-43, QT-60, QT-65, QT-66, QT-68, QT-70, QT-71, QT-78 |
| Kết quả | Bút toán ở trạng thái Đã ghi sổ, có số bút toán, số chứng từ và mã kiểm tra bút toán. Số dư **tài khoản** và **số dư theo đối tượng** đã cập nhật. |
| Kết quả khi không thành công | Bút toán vẫn là Nháp, không số nào bị cấp, số dư không đổi. Hệ thống báo lỗi theo luồng ngoại lệ. |

**Luồng chính**

1. Người dùng bấm "Ghi sổ".
2. Hệ thống kiểm tra pháp nhân đã khai **kế toán trưởng** (QT-65) và người dùng có quyền Ghi sổ ở pháp nhân. Thiếu một điều ở bước này thì hệ thống dừng ngay và báo lỗi.
3. Hệ thống kiểm tra **ngày hạch toán** thuộc một kỳ đang mở (QT-01, QT-02). Không giới hạn số ngày lùi so với hôm nay; chỉ chặn theo kỳ đã khóa.
4. Hệ thống kiểm tra tổng **Nợ** bằng tổng **Có**, mỗi dòng một bên (QT-03, QT-04).
5. Hệ thống kiểm tra thỏa cả ba điều:<br>- đủ **loại chứng từ**, số chứng từ, **ngày chứng từ**;<br>- số chứng từ không trùng (QT-09);<br>- **số tự gõ** không vượt dãy số của hệ thống (QT-10 i).
6. Hệ thống kiểm tra từng dòng đủ **đối tượng**, **nguồn tiền**, các **chiều theo dõi** bắt buộc khác và thông tin **nguyên tệ** theo tài khoản (QT-12 đến QT-15).
7. Hệ thống kiểm tra **tệp đính kèm**, không để chặn. Bút toán cần tệp khi chỉ cần một trong ba điều:<br>- loại chứng từ yêu cầu (QT-11);<br>- bút toán lập tay có dòng vào **tài khoản nhạy cảm** (QT-68);<br>- bút toán hoặc dòng dùng tỷ giá hợp đồng mua bán ngoại tệ (QT-70).<br>Cần tệp mà chưa có tệp thì hệ thống vẫn ghi sổ và gắn nhãn "Thiếu tệp" cho bút toán (ngoại lệ 7a đến 7c). Không có ô "lý do thiếu tệp".
8. Hệ thống cấp số bút toán kế tiếp của pháp nhân trong năm, nếu bút toán chưa có số (QT-08). Với số chứng từ, hệ thống làm như sau:<br>- Ô vẫn bằng số dự kiến: hệ thống cấp số chính thức kế tiếp của dãy số theo **quy tắc đánh số chứng từ**.<br>- Ô chứa số tự gõ: hệ thống giữ nguyên, dãy số không tăng (QT-10 h).<br>Hệ thống chuyển bút toán sang Đã ghi sổ. Hệ thống ghi người ghi sổ, thời điểm ghi sổ và mã kiểm tra bút toán của lần ghi sổ này (QT-31).
9. Hệ thống cập nhật số dư tài khoản và số dư theo đối tượng của kỳ đó và mọi kỳ sau (QT-32, QT-33). Hệ thống gắn chỉ tiêu lưu chuyển tiền cho mọi dòng tiền của bút toán (QT-78).
10. Hệ thống cập nhật thống kê **gợi ý định khoản**, ghi nhật ký, hiện "Đã ghi sổ bút toán BT-2027-00001" và mở trang chi tiết bút toán đã ghi sổ.

Các bước 3 đến 6 kiểm tra mọi điều kiện cùng lúc; bước 7 chỉ gắn nhãn, không chặn. Có lỗi thì hệ thống hiện mọi lỗi cùng lúc, mỗi lỗi một dòng, và không ghi sổ.

Các bước 8 đến 10 là một thao tác trọn vẹn. Lỗi ở bất kỳ bước nào thì bút toán vẫn là Nháp, không số nào bị cấp, số dư không đổi.

**Luồng ngoại lệ**

1. 2a. Người dùng không có quyền Ghi sổ ở pháp nhân, hoặc giữ **vai trò** Tổng giám đốc hay Quản trị (FIN-01 QT-31.2, QT-31.5): nút "Ghi sổ" không hiện.
2. 2b. (đã bỏ theo quyết định họp 10/12/2026): Soát xét bút toán lập tay. Người lập tự ghi sổ được (QT-17).
3. 2c. Pháp nhân chưa khai kế toán trưởng: hiện "Pháp nhân chưa khai kế toán trưởng. Hãy nhờ quản trị viên khai kế toán trưởng ở phần Pháp nhân", không ghi sổ (QT-65).
4. 2d. (đã bỏ theo quyết định họp 10/12/2026): bút toán lập khi Soát xét còn bật.
5. 2e. Từ Release 3, nháp do Chốt kỳ sinh: không có nút "Ghi sổ" ở FIN-13 FIN_But toan va so cai; đầu trang hiện câu ở QT-26 e.
6. 3a. Kỳ đã khóa: hiện "Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở"; không ghi sổ (QT-02).
7. 3b. (đã bỏ theo quyết định họp 10/12/2026): ghi lùi ngày quá mức phải có lý do. Không còn giới hạn số ngày lùi (QT-02 b).
8. 4a. Tổng Nợ khác tổng Có: hiện câu như 4.2 ngoại lệ 9d; không ghi sổ (QT-03).
9. 5a. Thiếu loại chứng từ, số chứng từ hoặc ngày chứng từ: hiện "Bút toán chưa có đủ loại chứng từ, số chứng từ và ngày chứng từ. Hãy nhập đủ rồi ghi sổ", không ghi sổ (QT-09).
10. 5b. Số chứng từ tự gõ đã được dùng: hiện "Số chứng từ PKT-2027-00001 đã được dùng trong chu kỳ đánh số năm 2027. Hãy dùng số khác"; không ghi sổ (QT-09). Số tự gõ của bút toán Đã bị đảo, Đã hủy không tính là đã dùng (QT-09 c).
11. 5c. Số dự kiến điền sẵn lúc lập nháp đã được cấp cho bút toán khác ghi sổ trước: hệ thống cấp số kế tiếp còn trống của dãy. Hệ thống hiện "Đã ghi sổ bút toán BT-2027-00016. Số chứng từ là PKT-2027-00016, khác số dự kiến PKT-2027-00015 vì số đó đã được cấp cho bút toán khác".
12. 5d. Số tự gõ cùng dạng với dãy số của hệ thống, và lớn hơn số đã cấp gần nhất của dãy: hiện câu như 4.2 ngoại lệ 9f; không ghi sổ (QT-10 i).
13. 6a. Dòng thiếu đối tượng: hiện "Dòng 3: tài khoản 331 bắt buộc có đối tượng. Hãy chọn đối tượng"; không ghi sổ (QT-12).
14. 6b. Dòng tài khoản 111, 112 thiếu nguồn tiền: hiện theo cùng mẫu, ví dụ "Dòng 2: tài khoản 112 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền"; không ghi sổ (QT-13).
15. 6c. Dòng thiếu phòng ban, dự án, **hạng mục chi phí** hoặc thông tin nguyên tệ mà tài khoản bắt buộc: hiện theo cùng mẫu. Ví dụ: "Dòng 1: tài khoản 6427 bắt buộc có hạng mục chi phí. Hãy chọn hạng mục chi phí"; không ghi sổ (QT-14a, QT-15).
16. 6d. (đã bỏ theo quyết định họp 10/12/2026): tỷ giá lệch quá mức phải ghi lý do.
17. 6e. (đã bỏ theo quyết định họp 10/12/2026): tỷ giá lệch quá mức chặn, gửi Tổng giám đốc xác nhận.
18. 6f. (đã bỏ theo quyết định họp 10/12/2026): xác nhận tỷ giá của Tổng giám đốc hết hiệu lực.
19. 6g. Dòng ngoại tệ còn trống ô tỷ giá vì ngân hàng chưa có tỷ giá nào từ trước tới ngày hạch toán (4.2 ngoại lệ 5b): hiện "Chưa có tỷ giá USD của Vietcombank. Hãy gõ tỷ giá hoặc nhờ kế toán trưởng bổ sung tỷ giá ở Danh mục rồi ghi sổ"; bút toán ở lại Nháp (QT-66, FIN-02 4.13 N5f). Người lập đã gõ tỷ giá thì ghi sổ được, tỷ giá tính là tỷ giá gõ trên chứng từ (FIN-02 QT-54 e).
20. 6h. Ghi sổ bút toán loại Đảo đang ở Nháp, mà bút toán gốc không còn ở trạng thái Đã ghi sổ: hiện "Bút toán gốc BT-2027-00010 không còn ở trạng thái Đã ghi sổ. Hãy xóa bút toán đảo này", không ghi sổ (QT-21 g).
21. 7a. Loại chứng từ cần đính kèm mà bút toán chưa có tệp: vẫn ghi sổ; hiện "Đã ghi sổ bút toán BT-2027-00001. Bút toán chưa có tệp gốc nên mang nhãn Thiếu tệp" (QT-11).
22. 7b. Bút toán lập tay có dòng vào tài khoản nhạy cảm mà chưa có tệp: vẫn ghi sổ; hiện "Đã ghi sổ bút toán BT-2027-00002. Bút toán có dòng vào tài khoản nhạy cảm 112 mà chưa có chứng từ gốc nên mang nhãn Thiếu tệp" (QT-68 a).
23. 7c. Bút toán dùng tỷ giá hợp đồng mà chưa có tệp hợp đồng: vẫn ghi sổ; hiện "Đã ghi sổ bút toán BT-2027-00004. Bút toán dùng tỷ giá hợp đồng mà chưa có hợp đồng mua bán ngoại tệ nên mang nhãn Thiếu tệp" (QT-70, FIN-02 QT-54 i).
24. 8a. (đã bỏ theo quyết định họp 10/12/2026): ghi sổ lại sau khi bỏ ghi sổ. Bút toán đã ghi sổ sửa theo 4.5.
25. 8b. Hai người cùng bấm ghi sổ một bút toán: lần đến sau nhận "Bút toán đã được ghi sổ. Hãy tải lại trang để xem", số dư chỉ cộng một lần (QT-06, QT-32).
26. 8c. Ngày chứng từ thuộc chu kỳ có dãy số đã đóng mà ô vẫn là số dự kiến: hiện "Dãy số Phiếu kế toán năm 2027 đã đóng vì kỳ 12/2027 đã khóa. Hãy sửa ngày chứng từ, gõ số của chứng từ hoặc mở lại kỳ 12/2027"; không ghi sổ (QT-10 g). Ví dụ: ngày hạch toán 05/01/2028, ngày chứng từ 28/12/2027. Số tự gõ cùng dạng dãy đã đóng vẫn theo QT-10 i.
27. 8d. Lỗi giữa chừng khi ghi sổ: hiện "Chưa ghi sổ được, bút toán vẫn là Nháp. Hãy thử lại sau ít phút"; không số nào bị cấp, số dư không đổi.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kỳ 01/2027 của Mindra đã khóa và có mã kiểm tra sổ. | Người có quyền Mở lại trên FIN-02 FIN_Danh muc ke toan mở lại kỳ 01/2027. | Mã kiểm tra sổ trên kỳ bị xóa.<br>Giá trị cũ còn ở lịch sử khóa kỳ (QT-31 c). QC kiểm thử dòng này cùng FIN-02. |
| 2 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 3 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 4 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 5 | Giả định một loại chứng từ đánh lại theo tháng. Tháng 01/2027 đã cấp tới số thứ tự 15. | Kế toán trưởng ghi sổ chứng từ đầu tiên có ngày chứng từ trong tháng 02/2027. | Số thứ tự quay về số bắt đầu, vì tháng 02/2027 có dãy số riêng (QT-10 c). |
| 6 | Bút toán dùng số chứng từ PKT-2027-00007 đã bị hủy. | Kế toán trưởng ghi sổ một bút toán mới loại Phiếu kế toán. | Số PKT-2027-00007 không được cấp lại cho bút toán mới (QT-10 f). |
| 7 | Một bút toán lập tay ghi sổ ngày 15/01/2027 với số tự gõ UNC-0125. | Hệ thống lập báo cáo ngoại lệ tháng 01/2027. | Mục Sổ có bút toán này kèm số chứng từ tự gõ (QT-10 j). |
| 8 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 9 | Bút toán lập tay của Hoàn Long Nợ 331: 25.000.000, Có 112: 25.000.000, có ủy nhiệm chi. | Kế toán trưởng ghi sổ. | Trạng thái Đã ghi sổ; hiện "Đã ghi sổ bút toán BT-2027-00001". Không gửi thông báo kiểm soát (QT-68 c đã bỏ). Nhật ký có dòng ghi sổ. Báo cáo ngoại lệ tháng có mục Sổ liệt kê bút toán lập tay vào tài khoản nhạy cảm (QT-71 b). 331 giảm, 112 giảm 25.000.000 đ. |
| 10 | Giám đốc Mindra mở phần cài đặt thông báo. | Tìm thông báo kiểm soát. | Không có cách tắt thông báo kiểm soát. QC kiểm thử dòng này cùng FIN-04 FIN_Ket noi he thong. |
| 11 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 12 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 13 | (đã bỏ theo quyết định họp 10/12/2026) | | |
| 14 | (đã bỏ theo quyết định họp 10/12/2026) | | |

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.
