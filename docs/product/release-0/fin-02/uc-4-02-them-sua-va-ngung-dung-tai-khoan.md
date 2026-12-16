# FIN-02 UC 4.2 Thêm, sửa và ngừng dùng tài khoản

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.2 Thêm, sửa và ngừng dùng tài khoản

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm, sửa và ngừng dùng tài khoản |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần mở thêm tài khoản chi tiết mà không lệch hệ thống tài khoản chuẩn. Kế toán trưởng cũng cần sửa, ngừng dùng, xóa tài khoản để không ai ghi nhầm vào tài khoản không còn dùng. Mức kiểm soát lập tay giúp bút toán lập tay vào tài khoản dễ bị lợi dụng luôn có chứng từ và được báo cho Tổng giám đốc. |
| Tác nhân | Người có **quyền** Tạo: thêm.<br>Người có quyền Sửa: sửa.<br>Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa.<br>Người có **quyền Đổi chính sách**: đổi **mức kiểm soát lập tay**. |
| Mô tả ngắn | Người dùng mở thêm **tài khoản chi tiết** dùng chung hoặc riêng cho một công ty. Người dùng cũng sửa thông tin, ngừng dùng **tài khoản** không còn dùng và xóa tài khoản tạo nhầm. |
| Điều kiện trước | Thỏa cả ba điều:<br>- Người dùng đã đăng nhập.<br>- Công ty đang làm việc đang hoạt động (FIN-01 QT-16).<br>- Người dùng có quyền Tạo, Sửa hoặc Xóa trên FIN-02 FIN_Danh muc ke toan tại công ty đó, tùy thao tác.<br>Đổi mức kiểm soát lập tay cần quyền Đổi chính sách (QT-63). |
| Điều kiện kích hoạt | Người dùng ở màn hình **Hệ thống tài khoản**. Người dùng có quyền trên FIN-02 theo thao tác:<br>- Tạo: để thêm.<br>- Sửa: để sửa.<br>- Xóa: để ngừng dùng, dùng lại, xóa. |
| Quan hệ | Mở rộng: Khai báo **quy chế hạch toán kế toán** (4.7) khi tài khoản khác Phụ lục II. |
| Quy tắc áp dụng | QT-02, QT-04 đến QT-12, QT-62 đến QT-64, QT-81, QT-84 |
| Kết quả | Tài khoản mới ở trạng thái Đang dùng; hoặc tài khoản được sửa, ngừng dùng, xóa. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính (thêm mới)**

1. Người dùng chọn một tài khoản trên cây, bấm "Thêm tài khoản con". Tài khoản Ngừng dùng không có nút này. Tài khoản cấp trên đã có bút toán vẫn có nút; bấm "Lưu" thì hệ thống báo như 4d. Trước khi chọn, người dùng tìm, lọc cây như 4.1 bước 3, 4.
2. Hệ thống mở biểu mẫu, điền sẵn **tài khoản cấp trên** và cấp. Cấp = cấp của tài khoản cấp trên + 1. Hệ thống cũng điền sẵn **loại tài khoản**, **tính chất số dư** và các **chiều theo dõi** lấy từ tài khoản cấp trên. Chiều theo dõi thừa hưởng được bật sẵn và khóa, không tắt được (QT-08). Hệ thống điền sẵn "Khoản mục tiền tệ có gốc ngoại tệ" theo tài khoản cấp trên; người dùng đổi được. Ô "Khóa ghi sổ" mặc định Không. Cấp trên đang khóa thì tài khoản con vẫn bị khóa theo (QT-11 d). Phạm vi điền sẵn theo Bảng 4.2 dòng 1; Pháp nhân điền sẵn công ty đang làm việc.
3. Người dùng chọn phạm vi "Dùng chung cả nhóm" hoặc "Riêng của pháp nhân". Người dùng nhập các trường theo Bảng 4.2, rồi bấm "Lưu".
4. Hệ thống kiểm tra dữ liệu (các bước 4a đến 4g).
5. Hệ thống lưu tài khoản ở trạng thái Đang dùng. Tài khoản mới dùng chung: tài khoản cấp trên không còn được **hạch toán** trực tiếp ở mọi công ty. Tài khoản mới là tài khoản riêng: tài khoản cấp trên chỉ thôi hạch toán trực tiếp ở công ty đó. Công ty khác vẫn ghi vào tài khoản cấp trên (QT-07).
6. Hệ thống ghi nhật ký, hiện "Đã thêm tài khoản 64171" và đưa tài khoản mới vào cây. Biểu mẫu đóng, dòng tài khoản mới được chọn sẵn (QT-93 a).

**Luồng ngoại lệ**

- 4a. Thiếu trường bắt buộc: hệ thống đánh dấu đỏ trường thiếu, hiện "Chưa nhập Tên tài khoản. Hãy nhập Tên tài khoản", không lưu.
- 4b. Số hiệu đã có trong **tài khoản dùng chung** hoặc trong tài khoản riêng của công ty đó: hệ thống hiện "Số hiệu tài khoản đã tồn tại. Hãy nhập số hiệu khác", không lưu (QT-05).
- 4b1. Số hiệu của tài khoản dùng chung mới trùng số hiệu tài khoản riêng của một công ty khác: hệ thống hiện "Số hiệu 13881 đang là tài khoản riêng của Hoàn Long. Hãy nhập số hiệu khác", không lưu (QT-05 c).
- 4c. Tài khoản riêng không có tài khoản cấp trên: hệ thống hiện "Tài khoản riêng của pháp nhân chưa có tài khoản cấp trên. Hãy chọn tài khoản cấp trên", không lưu (QT-06).
- 4d. Tài khoản cấp trên đã có **bút toán** (kể cả bút toán Nháp; bút toán Đã hủy không tính, QT-09 a): hệ thống hiện "Tài khoản 6427 đã có bút toán, không mở tài khoản con được. Hãy mở tài khoản mới cùng cấp và ngừng dùng tài khoản cũ khi số dư bằng 0", không lưu (QT-09). Với **tài khoản con** riêng, hệ thống chỉ xét bút toán của công ty đó. Với tài khoản con dùng chung, hệ thống xét bút toán của mọi công ty.
- 4e. Thiếu quy chế về tài khoản: hiện hộp thoại "Tài khoản mở thêm ngoài Phụ lục II Thông tư 99 phải được ghi trong Quy chế hạch toán kế toán. Chưa có quy chế về tài khoản. Hãy khai báo quy chế hoặc chọn Vẫn lưu". Quy chế ở đây là quy chế hạch toán kế toán chủ đề Tài khoản của công ty. Người dùng chọn "Vẫn lưu" hoặc "Khai báo quy chế" (QT-12). Chọn nút nào hệ thống cũng lưu tài khoản. Chọn "Vẫn lưu" thì việc này vào báo cáo ngoại lệ (QT-85). Chọn "Khai báo quy chế" thì lưu xong hệ thống mở use case 4.7.
- 4f. Số hiệu tài khoản con không bắt đầu bằng số hiệu tài khoản cấp trên: hệ thống hiện "Số hiệu tài khoản con phải bắt đầu bằng 6417. Hãy nhập lại", không lưu (QT-05 d).
- 4g. Tài khoản dùng chung chọn cấp trên là tài khoản riêng: hệ thống hiện "Tài khoản dùng chung không nằm dưới tài khoản riêng 13881 của Hoàn Long. Hãy chọn tài khoản cấp trên dùng chung", không lưu (QT-06).
- 5a. Tài khoản 4111 là ngoại lệ: tài khoản này vẫn giữ đánh dấu "Được hạch toán" dù có tài khoản con `41111`, `41112`. Người dùng không bỏ được đánh dấu này (QT-64).

**Luồng sửa**

1. Người dùng mở chi tiết tài khoản, bấm "Sửa".
2. Hệ thống mở biểu mẫu với dữ liệu hiện tại. Nếu tài khoản đã có bút toán (QT-09 a, kể cả bút toán Nháp), hệ thống khóa các ô số hiệu, loại tài khoản, tính chất số dư, tài khoản cấp trên, "Được hạch toán". Hệ thống cũng khóa ô phạm vi và pháp nhân. Khi đó các chiều theo dõi đang bật cũng không tắt được (QT-09).
3. Người dùng sửa tên, tên tiếng Anh, bật thêm chiều theo dõi. Người dùng cũng đổi được đánh dấu "Khoản mục tiền tệ có gốc ngoại tệ" và "Khóa ghi sổ", rồi bấm "Lưu". Chỉ người có quyền Đổi chính sách đổi được ô "Mức kiểm soát lập tay" (QT-81).
4. Hệ thống kiểm tra như bước 4 của luồng thêm mới, rồi lưu, hiện "Đã lưu tài khoản 64171" và trả màn hình theo QT-93 a. Hệ thống ghi nhật ký giá trị trước, sau. Bật thêm một chiều theo dõi ở tài khoản cấp trên thì các tài khoản con được bật theo (QT-08). Người dùng đổi mức kiểm soát lập tay hoặc bỏ "Khóa ghi sổ" thì hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc (QT-84). Việc này vào báo cáo ngoại lệ (QT-85).

**Luồng ngoại lệ (sửa)**

- 3a. Bỏ đánh dấu "Khóa ghi sổ" mà chưa chọn quy chế hạch toán kế toán làm căn cứ: hiện "Chưa chọn quy chế làm căn cứ bỏ khóa ghi sổ. Hãy chọn quy chế hạch toán kế toán", không lưu (QT-11).
- 3b. Tài khoản con đặt mức kiểm soát lỏng hơn tài khoản cấp trên: hiện "Tài khoản con không được đặt mức kiểm soát lỏng hơn tài khoản cấp trên. Hãy chọn mức bằng hoặc chặt hơn", không lưu (QT-81). Ví dụ: đặt Tự do cho tài khoản con dưới 1121 đang Nhạy cảm.
- 3c. Người không có quyền Đổi chính sách thấy ô "Mức kiểm soát lập tay" ở dạng chỉ xem. Lệnh đổi gửi thẳng tới hệ thống bị từ chối, hiện "Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên" (QT-81).

**Luồng ngừng dùng, dùng lại và xóa**

1. Người dùng bấm "Ngừng dùng". Hệ thống kiểm tra **số dư** của tài khoản bằng 0 (QT-10), rồi hỏi xác nhận. Sau khi người dùng xác nhận, hệ thống chuyển trạng thái sang Ngừng dùng. Hộp xác nhận theo QT-93 d. Xong thì hệ thống hiện "Đã ngừng dùng tài khoản 64171", dòng vẫn được chọn.
2. Người dùng bấm "Dùng lại" trên tài khoản Ngừng dùng thì trạng thái trở về Đang dùng. Hệ thống hiện "Đã dùng lại tài khoản 64171".
3. Người dùng bấm "Xóa". Hệ thống kiểm tra tài khoản chưa được dùng ở đâu, hỏi xác nhận rồi xóa tài khoản. Nếu tài khoản cấp trên không còn tài khoản con nào thì tài khoản cấp trên được hạch toán trực tiếp trở lại. Hệ thống hiện "Đã xóa tài khoản 64171" và chọn sẵn tài khoản cấp trên (QT-93 b).

**Luồng ngoại lệ (ngừng dùng, dùng lại và xóa)**

- 1a. Tài khoản còn số dư: hệ thống hiện "Tài khoản còn số dư 12.500.000 đ tại Hoàn Long nên chưa ngừng dùng được. Hãy chuyển số dư sang tài khoản khác trước". Số dư tổng bằng 0 mà một đối tượng công nợ còn dư thì hiện "Tài khoản 131 còn số dư theo đối tượng công nợ tại Hoàn Long (An Phát dư Nợ 5.000.000 đ) nên chưa ngừng dùng được. Hãy chuyển số dư sang tài khoản khác trước". Tài khoản dùng chung còn số dư ở công ty khác thì hiện "Tài khoản 1388 còn số dư tại Mindra nên chưa ngừng dùng được. Hãy chuyển số dư sang tài khoản khác trước" (QT-10 c). Các câu này kèm liên kết "Xem sổ" (4.1 bước 5), không đổi trạng thái. Công ty mà người xem không có quyền Xem thì câu chỉ nêu "còn số dư ở một công ty khác", không nêu tên công ty và không có liên kết (như 1c). Người không có quyền Xem ở FIN-13 FIN_But toan va so cai thấy "Tài khoản còn số dư tại Hoàn Long nên chưa ngừng dùng được. Hãy chuyển số dư sang tài khoản khác trước", không có số tiền, không có liên kết.
- 1b. Tài khoản còn tài khoản con Đang dùng: hệ thống hiện "Tài khoản còn tài khoản con Đang dùng. Hãy ngừng dùng các tài khoản con trước", không đổi trạng thái.
- 1c. Tài khoản đang gắn ở danh mục khác còn Đang dùng (xét ở mọi công ty nếu là tài khoản dùng chung): hệ thống hiện "Tài khoản 1121 đang được dùng ở nguồn tiền VCB-HL. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước", kèm danh sách các mục, không đổi trạng thái. Mục thuộc công ty mà người xem không có quyền Xem thì danh sách chỉ ghi số lượng mục, không hiện mã và tên.
- 2a. Tài khoản cấp trên đang Ngừng dùng: hệ thống hiện "Tài khoản cấp trên 6417 đang Ngừng dùng. Hãy dùng lại tài khoản cấp trên trước", không đổi trạng thái.
- 3a. Tài khoản đã được dùng trong bút toán hoặc **danh mục** khác (chỉ cần một): hiện "Tài khoản đã được dùng nên không xóa được. Hãy ngừng dùng tài khoản này", không xóa (QT-02).

Ghi chú: Finny không dời bút toán cũ sang tài khoản khác như chức năng Chuyển tài khoản hạch toán của MISA. Lý do: Finny không đổi tài khoản hàng loạt trên bút toán cũ, và kỳ đã khóa có mã kiểm tra sổ (QT-22). Muốn đổi tài khoản thì mở tài khoản mới, lập bút toán chuyển số dư ở FIN-13, rồi ngừng dùng tài khoản cũ khi số dư bằng 0.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một người chỉ có quyền Sửa trên FIN-02 tại Hoàn Long, không có quyền Xóa. | Người đó mở chi tiết một tài khoản. | Không thấy nút "Ngừng dùng" và "Xóa". Người đó vẫn sửa được tài khoản. |
| 2 | Finny vừa cài đặt. | Kế toán trưởng mở tài khoản 1121, 131, 3341, 811 và 6427. | 1121, 131, 3341, 811 ở mức kiểm soát lập tay Nhạy cảm. 6427 ở mức Tự do (QT-81). |
| 3 | Tài khoản 1121 đang Nhạy cảm. | Kế toán trưởng thêm tài khoản con 11211. | Tài khoản con nhận sẵn mức Nhạy cảm. |
| 4 | Tài khoản 11211 dưới 1121 đang Nhạy cảm. | Kế toán trưởng đặt 11211 sang Chặn. | Lưu được, vì Chặn chặt hơn Nhạy cảm. |
| 5 | Tài khoản 136 đang khóa ghi sổ. | Lập bút toán. | Không chọn được tài khoản 136 (QT-11). |
| 6 | Một tài khoản đang ở mức Chặn. | Lập tay một dòng bút toán vào tài khoản đó. | Hệ thống không nhận dòng này, hiện "Tài khoản 11211 ở mức Chặn, không lập tay được. Hãy chọn tài khoản khác" (QT-81 d). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 7 | Tài khoản 4132 đang khóa ghi sổ; 4131 không khóa. | Lập bút toán, tìm tài khoản 4132 rồi tài khoản 4131. | Không chọn được 4132. Chọn được 4131 để ghi đánh giá lại ngoại tệ cuối kỳ (QT-11 b). |
| 8 | Tài khoản 642 đang khóa ghi sổ; tài khoản con 6421 có ô Khóa ghi sổ là Không, 6422 có ô là Có. | Thêm tài khoản con 6423, rồi bỏ khóa 642 (có quy chế làm căn cứ). | 6423 mới có ô mặc định Không. Trước khi bỏ khóa, cả ba con không chọn được. Sau khi bỏ khóa, chọn được 6421 và 6423, không chọn được 6422 (QT-11 d). |

**Bảng 4.2 Dữ liệu nhập của tài khoản**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm hoặc Riêng của pháp nhân. Mặc định theo tài khoản cấp trên: cấp trên riêng thì Riêng của pháp nhân; cấp trên dùng chung thì Riêng của pháp nhân đang chọn, người dùng đổi được. Khóa khi tài khoản đã có bút toán (QT-09). | Ô chọn | Có | Riêng của pháp nhân |
| 2 | Pháp nhân | Chỉ hiện và bắt buộc khi phạm vi là Riêng của pháp nhân. Điền sẵn công ty đang làm việc. Khóa khi tài khoản đã có bút toán (QT-09). | Ô chọn công ty Đang dùng | Tùy trường 1 | Hoàn Long |
| 3 | **Số hiệu tài khoản** | Duy nhất theo QT-05 | Chữ, tối đa 20 ký tự, chỉ chữ số | Có | 64171 |
| 4 | Tên tài khoản | | Chữ, tối đa 255 ký tự | Có | Phí sàn thương mại điện tử |
| 5 | Tên tiếng Anh | | Chữ, tối đa 255 ký tự | Không | E-commerce platform fees |
| 6 | Tài khoản cấp trên | Bắt buộc với tài khoản riêng (QT-06). Tài khoản dùng chung chỉ chọn được cấp trên là tài khoản dùng chung (4g) | Ô chọn tài khoản | Tùy trường 1 | 6417 |
| 7 | Cấp | Hệ thống tự tính theo tài khoản cấp trên | Số nguyên, hệ thống tính | Có | 3 |
| 8 | Loại tài khoản | Tài sản, Nợ phải trả, Vốn chủ sở hữu, Doanh thu, Chi phí, Thu nhập khác, Chi phí khác, Xác định kết quả kinh doanh. | Ô chọn | Có | Chi phí |
| 9 | Tính chất số dư | **Dư Nợ**, **Dư Có**, Lưỡng tính | Ô chọn | Có | Dư Nợ |
| 10 | Được hạch toán | Tài khoản chi tiết nhất, chọn được trên bút toán. Hệ thống tự tính theo từng công ty (QT-07). Người dùng chỉ đặt được cho tài khoản mới chưa có tài khoản con. | Ô đánh dấu, Có hoặc Không | Có | Có |
| 11 | Theo dõi **đối tượng công nợ** | Bắt buộc **đối tác** trên **dòng bút toán** | Ô đánh dấu, Có hoặc Không | Có | Không |
| 12 | Theo dõi **nguyên tệ** | Ghi thêm số tiền nguyên tệ | Ô đánh dấu, Có hoặc Không | Có | Không |
| 13 | Bắt buộc nhân viên | Dùng cho 141, 334, 3388 với nhân viên | Ô đánh dấu, Có hoặc Không | Có | Không |
| 14 | Bắt buộc phòng ban | Dùng cho 641, 642, 622, 627 | Ô đánh dấu, Có hoặc Không | Có | Có |
| 15 | Bắt buộc **dự án** | Bật thì dòng bút toán vào tài khoản này phải có dự án; ô Dự án chỉ hiện khi dòng chọn hạng mục "Chi phí cho dự án". Hệ thống không tự bật và không ép chọn dự án theo tài khoản 154, 621, 622, 632 (FIN-13 QT-14a f). | Ô đánh dấu, Có hoặc Không | Có | Không |
| 16 | Bắt buộc **hạng mục chi phí** | Dùng cho 641, 642, 621, 622, 627, 811 | Ô đánh dấu, Có hoặc Không | Có | Có |
| 17 | Bắt buộc **nguồn tiền** | Dùng cho 111, 112 | Ô đánh dấu, Có hoặc Không | Có | Không |
| 18 | **Khoản mục tiền tệ có gốc ngoại tệ** | Được **đánh giá lại ngoại tệ cuối kỳ** (FIN-19 FIN_Chot ky, từ Release 3). Điền sẵn theo tài khoản cấp trên. | Ô đánh dấu, Có hoặc Không | Có | Không |
| 19 | **Khóa ghi sổ** | Không cho chọn trên bút toán (QT-11). Bỏ đánh dấu thì phải chọn quy chế làm căn cứ. Khi thêm, ô mặc định Không. Tài khoản cấp trên đang khóa thì tài khoản con bị khóa theo, dù ô này là Không. Bỏ khóa cấp trên thì tài khoản con chọn được, trừ tài khoản con có ô này là Có (QT-11 d). | Ô đánh dấu, Có hoặc Không | Có | Không |
| 20 | Quy chế căn cứ bỏ khóa ghi sổ | Quy chế hạch toán kế toán cho phép dùng lại tài khoản đang khóa ghi sổ. Chọn trong quy chế của công ty có chủ đề Tài khoản. Chưa có quy chế thì ô trống, kèm liên kết "Khai báo quy chế" mở 4.7. | Ô chọn quy chế | Khi bỏ trường 19 | 01/2027/QC-HL |
| 21 | Mức kiểm soát lập tay | Tự do, Nhạy cảm, Chặn. Hệ thống điền sẵn mức của tài khoản cấp trên. Người dùng chỉ đặt được mức bằng hoặc chặt hơn. Chỉ người có quyền Đổi chính sách đổi được (QT-81). | Ô chọn | Có | Tự do |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm tài khoản con**

```mermaid
flowchart TD
S([Chọn tài khoản trên cây, bấm Thêm tài khoản con]) --> A["Điền sẵn tài khoản cấp trên, cấp, loại, tính chất số dư,<br/>chiều theo dõi. Chiều thừa hưởng bật sẵn, không tắt được.<br/>Phạm vi theo Bảng 4.2, pháp nhân là công ty đang làm việc<br/>QT-08, QT-11"]:::s
A --> B["Chọn Dùng chung cả nhóm hoặc Riêng của pháp nhân,<br/>nhập theo Bảng 4.2, bấm Lưu"]:::u
B --> C{"Thiếu trường<br/>bắt buộc?"}
C -->|Có| X1["Tô đỏ trường thiếu, không lưu.<br/>Ngoại lệ 4a"]:::x
C -->|Không| D{"Số hiệu đã có trong tài khoản dùng chung<br/>hoặc tài khoản riêng của công ty đó?<br/>QT-05"}
D -->|Có| X2["Không lưu.<br/>Ngoại lệ 4b"]:::x
D -->|Không| D2{"Tài khoản dùng chung mới trùng số hiệu<br/>tài khoản riêng của công ty khác?<br/>QT-05"}
D2 -->|Có| X7["Không lưu.<br/>Ngoại lệ 4b1"]:::x
D2 -->|Không| F{"Tài khoản riêng mà không có<br/>tài khoản cấp trên?<br/>QT-06"}
F -->|Có| X3["Không lưu.<br/>Ngoại lệ 4c"]:::x
F -->|Không| F2{"Số hiệu con không bắt đầu bằng<br/>số hiệu tài khoản cấp trên?<br/>QT-05"}
F2 -->|Có| X5["Không lưu.<br/>Ngoại lệ 4f"]:::x
F2 -->|Không| F3{"Tài khoản dùng chung mà cấp trên<br/>là tài khoản riêng?<br/>QT-06"}
F3 -->|Có| X6["Không lưu.<br/>Ngoại lệ 4g"]:::x
F3 -->|Không| G{"Tài khoản cấp trên đã có bút toán,<br/>kể cả Nháp?<br/>QT-09"}
G -->|Có| X4["Không lưu.<br/>Ngoại lệ 4d"]:::x
G -->|Không| H{"Tài khoản ngoài Phụ lục II Thông tư 99<br/>và công ty chưa có quy chế<br/>chủ đề Tài khoản?<br/>QT-12"}
H -->|Có| H1{"Hộp thoại cảnh báo.<br/>Người dùng chọn?<br/>Ngoại lệ 4e"}
H1 -->|Khai báo quy chế| K
H1 -->|Vẫn lưu| H3["Ghi vào báo cáo ngoại lệ<br/>QT-85"]:::s --> K
H -->|Không| K["Lưu ở trạng thái Đang dùng. Tài khoản cấp trên thôi hạch toán trực tiếp:<br/>ở mọi công ty nếu tài khoản mới dùng chung, chỉ ở công ty đó nếu riêng.<br/>Riêng 4111 vẫn hạch toán được, ngoại lệ 5a<br/>QT-07, QT-64"]:::s
K --> L["Ghi nhật ký, hiện Đã thêm tài khoản, đưa vào cây,<br/>chọn sẵn dòng mới<br/>QT-62, QT-93"]:::s
L --> M{"Đã chọn Khai báo quy chế?"}
M -->|Có| M1["Mở khai báo quy chế ở 4.7"]:::s --> E1([Kết thúc]):::e
M -->|Không| E2([Kết thúc]):::e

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

**Sơ đồ luồng: Sửa tài khoản**

```mermaid
flowchart TD
S([Mở chi tiết tài khoản, bấm Sửa]) --> A{"Tài khoản đã có bút toán,<br/>kể cả Nháp?<br/>QT-09"}
A -->|Có| A1["Khóa số hiệu, loại, tính chất số dư, tài khoản cấp trên,<br/>Được hạch toán, phạm vi, pháp nhân.<br/>Chiều theo dõi đang bật không tắt được"]:::s --> B
A -->|Không| B["Sửa tên, bật thêm chiều theo dõi, đổi đánh dấu, bấm Lưu.<br/>Mức kiểm soát lập tay chỉ người có quyền Đổi chính sách đổi được<br/>QT-63, QT-81"]:::u
B --> C{"Bỏ Khóa ghi sổ mà chưa chọn<br/>quy chế làm căn cứ?<br/>QT-11"}
C -->|Có| X1["Không lưu.<br/>Ngoại lệ 3a"]:::x
C -->|Không| D{"Mức kiểm soát của tài khoản con<br/>lỏng hơn tài khoản cấp trên?<br/>QT-81"}
D -->|Có| X2["Không lưu.<br/>Ngoại lệ 3b"]:::x
D -->|Không| D3{"Người không có quyền Đổi chính sách<br/>mà gửi lệnh đổi mức kiểm soát lập tay?<br/>QT-81"}
D3 -->|Có| X3["Từ chối, không lưu.<br/>Ngoại lệ 3c"]:::x
D3 -->|Không| F["Kiểm như luồng thêm, lưu, hiện Đã lưu tài khoản,<br/>ghi nhật ký giá trị trước và sau.<br/>Bật chiều theo dõi ở tài khoản cấp trên thì tài khoản con bật theo<br/>QT-08, QT-62, QT-93"]:::s
F --> G{"Đổi mức kiểm soát lập tay<br/>hoặc bỏ Khóa ghi sổ?"}
G -->|Có| G1["Gửi thông báo kiểm soát<br/>cho Tổng giám đốc, vào báo cáo<br/>ngoại lệ<br/>QT-84, QT-85"]:::s --> E1([Kết thúc]):::e
G -->|Không| E2([Kết thúc]):::e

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

**Sơ đồ luồng: Ngừng dùng, dùng lại và xóa**

```mermaid
flowchart TD
S([Bấm Ngừng dùng]) --> N1{"Số dư bằng 0 ở mọi công ty,<br/>kể cả theo đối tượng công nợ?<br/>QT-10"}
N1 -->|Không| X1["Không đổi trạng thái, kèm liên kết Xem sổ.<br/>Ngoại lệ 1a"]:::x
N1 -->|Có| N2{"Còn tài khoản con<br/>Đang dùng?"}
N2 -->|Có| X2["Không đổi trạng thái.<br/>Ngoại lệ 1b"]:::x
N2 -->|Không| N2b{"Còn danh mục khác<br/>đang gắn, còn Đang dùng?"}
N2b -->|Có| X4["Không đổi trạng thái, hiện danh sách mục.<br/>Ngoại lệ 1c"]:::x
N2b -->|Không| N3["Hỏi xác nhận, chuyển Ngừng dùng,<br/>ghi nhật ký, hiện Đã ngừng dùng tài khoản<br/>QT-62, QT-93"]:::s --> E1([Kết thúc]):::e
R([Bấm Dùng lại ở tài khoản Ngừng dùng]) --> R0{"Tài khoản cấp trên<br/>đang Ngừng dùng?"}
R0 -->|Có| X5["Không đổi trạng thái.<br/>Ngoại lệ 2a"]:::x
R0 -->|Không| R1["Trở về Đang dùng, ghi nhật ký,<br/>hiện Đã dùng lại tài khoản<br/>QT-62"]:::s --> E2([Kết thúc]):::e
D([Bấm Xóa]) --> D1{"Đã dùng trong bút toán<br/>hoặc danh mục khác?<br/>QT-02"}
D1 -->|Có| X3["Không xóa, hướng dẫn ngừng dùng.<br/>Ngoại lệ 3a"]:::x
D1 -->|Không| D2["Hỏi xác nhận, xóa, ghi nhật ký. Tài khoản cấp trên hết tài khoản con<br/>thì được hạch toán trực tiếp trở lại, được chọn sẵn<br/>QT-07, QT-62, QT-93"]:::s --> E3([Kết thúc]):::e

class R e
class D e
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
