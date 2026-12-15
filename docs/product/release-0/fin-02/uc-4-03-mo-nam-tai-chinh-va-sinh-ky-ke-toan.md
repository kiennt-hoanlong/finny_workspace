# FIN-02 UC 4.3 Mở năm tài chính và sinh kỳ kế toán

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.3 Mở năm tài chính và sinh kỳ kế toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Mở năm tài chính và sinh kỳ kế toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần mở năm tài chính và để Finny tự sinh các kỳ. Mục đích: có kỳ để ghi sổ ngay từ ngày đầu năm. |
| Tác nhân | Người có **quyền** Tạo: mở năm.<br>Người có quyền Sửa: sửa năm, điền ngày phát hành **báo cáo tài chính** năm.<br>Người có quyền Xóa: xóa năm.<br>Kế toán trưởng: chọn kỳ đầu tiên dùng Finny (QT-14.1 a).<br>Tổng giám đốc: xác nhận hoặc từ chối đề nghị sửa ngày phát hành (QT-83).<br>Người đề nghị: rút đề nghị. |
| Mô tả ngắn | Người dùng mở **năm tài chính** mới cho một công ty. Hệ thống tự sinh đủ các kỳ tháng của năm để **ghi sổ**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Năm và kỳ". Nút mở năm cần quyền Tạo, nút sửa cần quyền Sửa, nút xóa cần quyền Xóa; mỗi nút chỉ hiện với người có quyền tương ứng. Nút "Rút đề nghị" chỉ hiện với người đề nghị. |
| Quan hệ | Mở rộng: Khai báo **lựa chọn chính sách kế toán** của năm (4.7). |
| Quy tắc áp dụng | QT-13 đến QT-16, QT-23, QT-62, QT-83, QT-87 |
| Kết quả | Một năm tài chính Đang mở cùng các kỳ tháng Đang mở, phủ kín năm. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện danh sách năm tài chính của công ty đang chọn. Mỗi năm hiện năm, ngày bắt đầu, ngày kết thúc, **chế độ kế toán** của **version gốc** và của **version MISA**, trạng thái. Danh sách cũng hiện số kỳ đã khóa trên tổng số kỳ. Năm mới nhất ở trên. Người dùng lọc theo trạng thái năm: Đang mở, Đã khóa, hoặc Tất cả; mặc định Tất cả.
2. Người dùng bấm "Mở năm tài chính".
3. Hệ thống mở biểu mẫu và điền sẵn năm kế tiếp năm gần nhất. Ngày bắt đầu là ngày liền sau ngày kết thúc năm trước. Ngày kết thúc là sau ngày bắt đầu đúng 12 tháng (QT-13). Chế độ kế toán của version gốc là **Thông tư 99**, của version **MISA** là **Thông tư 133**. Cả hai ô chế độ kế toán chỉ xem (QT-15).
4. Người dùng nhập các trường theo Bảng 4.3, bấm "Lưu".
5. Hệ thống kiểm tra dữ liệu (các bước 5a đến 5g).
6. Hệ thống lưu năm ở trạng thái Đang mở và sinh các kỳ. Mỗi kỳ là một tháng dương lịch nằm trong năm, đánh số từ 1, tất cả Đang mở (QT-14). Với năm đầu tiên, các kỳ trước **kỳ đầu tiên dùng Finny** ở trạng thái Đã khóa (QT-14.1). Năm trước đã khóa kỳ cuối năm thì hệ thống mang số dư sang năm này, không lập bút toán (QT-18 b).
7. Hệ thống ghi nhật ký, hiện "Đã mở năm tài chính 2027 của Hoàn Long, sinh 12 kỳ" và mở danh sách kỳ của năm (QT-93 a).

**Luồng ngoại lệ**

- 3a. Công ty chưa có năm tài chính nào: hệ thống điền sẵn năm hiện tại và ngày bắt đầu 01/01; người dùng đổi Năm sang năm bắt đầu dùng Finny, ví dụ 2025 khi kỳ đầu tiên là 07/2025. Hệ thống hiện thêm ô "Kỳ đầu tiên dùng Finny", mặc định kỳ 1. Chỉ người giữ **vai trò** **Kế toán trưởng** chọn được ô này. Người khác thấy ô chỉ xem, có ghi chú "Chỉ Kế toán trưởng chọn được kỳ đầu tiên". Bắt đầu dùng Finny giữa năm thì chọn kỳ đầu tiên, không sửa ngày bắt đầu (QT-14.1). Ví dụ: Hoàn Long và Mindra chọn kỳ 07/2025, tháng có phát sinh đầu tiên. Một công ty mới bắt đầu dùng Finny từ 01/07/2027 thì mở năm 2027 từ 01/01/2027 đến 31/12/2027. Công ty đó chọn kỳ đầu tiên là kỳ 07/2027.
- 5a. Công ty đã có năm tài chính cùng năm: hiện "Hoàn Long đã có năm tài chính 2027. Hãy chọn năm khác", không lưu (QT-13).
- 5b. Ngày bắt đầu không liền sau ngày kết thúc năm trước: hiện "Năm tài chính phải bắt đầu ngày 01/01/2028, ngay sau ngày kết thúc của năm 2027. Hãy sửa ngày bắt đầu", không lưu (QT-13). Công ty đã có năm mà người dùng nhập năm trước năm đầu tiên: hiện "Hoàn Long đã có năm tài chính từ 2025, không mở lùi về năm 2024. Hãy chọn năm kế tiếp", không lưu (QT-13 e).
- 5c. Năm tài chính không dài đúng 12 tháng và không phải năm đầu tiên của công ty: hiện "Năm tài chính phải dài đúng 12 tháng. Hãy chọn ngày kết thúc 31/12/2028", không lưu (QT-13).
- 5d. Năm đầu tiên của công ty dài khác 12 tháng: hệ thống xét theo độ dài năm (QT-13 d, quy ước của Finny: từ 90 ngày đến 15 tháng). Năm đầu dài đúng 12 tháng và bắt đầu ngày đầu quý thì lưu như năm thường, không hỏi xác nhận. Quá 15 tháng thì hệ thống hiện "Năm tài chính đầu tiên dài tối đa 15 tháng. Hãy sửa ngày kết thúc", không lưu. Ngắn hơn 90 ngày thì hệ thống hiện "Năm đầu ngắn hơn 90 ngày phải cộng vào năm sau. Hãy chọn ngày kết thúc 31/12/2028", không lưu (QT-13 d). Ngày kết thúc không phải ngày cuối quý thì hệ thống hiện "Năm tài chính đầu tiên phải kết thúc ngày cuối quý. Hãy chọn ngày kết thúc 31/12/2028", không lưu (QT-13 d). Năm đầu từ 90 ngày đến 15 tháng mà khác 12 tháng, hoặc không bắt đầu ngày đầu quý (5e1), thì hệ thống chỉ hiện một hộp hỏi "Năm tài chính đầu tiên khác 12 tháng hoặc không bắt đầu ngày đầu quý chỉ dùng cho doanh nghiệp mới thành lập. Bạn có chắc không?" với hai nút "Mở năm" và "Không" (KT-102). Người dùng bấm "Mở năm" thì hệ thống lưu. Người dùng bấm "Không" thì hệ thống không lưu và quay lại biểu mẫu.
- 5e1. Năm đầu tiên của công ty có ngày bắt đầu không phải ngày đầu quý: hệ thống không chặn, dùng hộp ở 5d, bấm "Mở năm" là lưu. Ngày bắt đầu là ngày được cấp giấy chứng nhận đăng ký doanh nghiệp, có thể giữa tháng (QT-13 c, d).
- 5e. Năm không phải năm đầu tiên của công ty mà ngày bắt đầu không phải ngày đầu quý: hiện "Năm tài chính phải bắt đầu ngày đầu quý. Hãy chọn ngày 01/01, 01/04, 01/07 hoặc 01/10", không lưu (QT-13 c).
- 5f. Ô Năm không khớp năm của ngày kết thúc: hiện "Năm 2027 không khớp ngày kết thúc 31/12/2028. Hãy sửa năm hoặc ngày kết thúc", không lưu (QT-13).
- 5g. Bản chụp thông báo quá 20 MB: hệ thống không lưu, hiện "Bản chụp thông báo quá 20 MB. Hãy gắn tệp nhỏ hơn" (Bảng 4.3 trường 9; áp cả khi sửa năm).

**Luồng sửa và xóa**

1. Năm chưa có **bút toán** và chưa có kỳ từng khóa (không tính kỳ khóa sẵn): người dùng sửa được mọi trường của Bảng 4.3 trừ Pháp nhân và hai ô chế độ kế toán (chỉ xem, QT-15). Ô kỳ đầu tiên chỉ Kế toán trưởng sửa được (QT-14.1 a). Đổi ngày bắt đầu hoặc ngày kết thúc thì hệ thống kiểm tra lại như bước 5a đến 5g và sinh lại các kỳ chưa khóa. Khi không đổi kỳ đầu tiên dùng Finny, kỳ Đã khóa sẵn trước kỳ đầu tiên giữ nguyên, lịch sử khóa kỳ giữ nguyên (QT-21). Đổi kỳ đầu tiên khi năm chưa có bút toán thì hệ thống sinh lại toàn bộ kỳ của năm đầu tiên: kỳ trước kỳ mới Đã khóa sẵn, kỳ từ kỳ mới trở đi Đang mở (QT-14.1 c).
2. Năm đã có bút toán, hoặc có kỳ từng khóa ngoài kỳ khóa sẵn: hệ thống khóa ô Năm, ô ngày bắt đầu và ô ngày kết thúc (QT-15). Công ty đã có bút toán ghi sổ, hoặc năm đầu tiên có kỳ từng khóa ngoài kỳ khóa sẵn: hệ thống khóa ô kỳ đầu tiên dùng Finny (QT-14.1 e). Người dùng vẫn sửa được thông tin thông báo cơ quan thuế. Hai ô chế độ kế toán luôn chỉ xem.
3. Đến hết Release 3, khi công ty đã nộp **báo cáo tài chính** năm, người có quyền Sửa điền ngày phát hành. Người đó gắn tệp báo cáo đã nộp, rồi bấm "Lưu". Từ Release 4, ô còn trống chỉ đọc, kèm đường dẫn "Ghi nhận đã nộp ở Báo cáo tài chính" (FIN-14 QT-13); ngày đã điền vẫn sửa theo 3c. Hệ thống kiểm tra, lưu và ghi nhật ký (QT-87). Lưu xong hệ thống hiện "Đã lưu năm tài chính 2027". Lần điền đầu tiên còn gửi thông báo kiểm soát cho Tổng giám đốc (Bảng 3.1 dòng 26).
4. Người có quyền Xóa bấm "Xóa" trên năm chưa có dữ liệu. Hệ thống kiểm tra theo QT-16, hỏi xác nhận rồi xóa năm cùng các kỳ. Hộp xác nhận: "Xóa năm tài chính 2029? Thao tác này không hoàn tác được". Xóa xong hệ thống hiện "Đã xóa năm tài chính 2029".

**Luồng ngoại lệ (sửa và xóa)**

- 1a. Sửa ngày làm năm không còn nối liền với năm sau (QT-13 b): hiện "Năm tài chính 2027 không còn nối liền năm tài chính 2028. Hãy sửa ngày kết thúc", không lưu.
- 1b. Sửa ngày làm năm không còn nối liền với năm trước (QT-13 b): hiện "Năm tài chính 2028 không còn nối liền năm tài chính 2027. Hãy sửa ngày bắt đầu", không lưu.
- 3a. Ngày phát hành ở tương lai, hoặc không sau ngày kết thúc năm: hiện "Ngày phát hành phải sau ngày kết thúc năm tài chính và không ở tương lai. Hãy nhập lại ngày phát hành", không lưu (QT-87).
- 3b. Người dùng xóa trắng ngày phát hành đã điền: hệ thống không cho xóa, hiện "Ngày phát hành đã điền không xóa được. Hãy sửa sang ngày đúng nếu điền nhầm" (QT-87).
- 3c. Người dùng sửa ngày phát hành đã điền sang ngày khác, thay tệp báo cáo, hoặc cả hai: hệ thống lưu thành đề nghị ở trạng thái Chờ xác nhận. Hệ thống hiện "Đã gửi Tổng giám đốc xác nhận ngày phát hành báo cáo tài chính năm 2027". Ngày cũ vẫn dùng cho tới khi Tổng giám đốc xác nhận (QT-83). Người đề nghị rút bằng nút "Rút đề nghị", hiện "Đã rút đề nghị sửa ngày phát hành báo cáo tài chính năm 2027"; Tổng giám đốc từ chối thì ngày cũ giữ nguyên và người đề nghị nhận tin (Bảng 3.1 dòng 17). Xác nhận xong, tệp cũ giữ lại với nhãn Đã thay, vẫn tải được (QT-87 c).
- 3d. Năm đã kết thúc quá 90 ngày mà ngày phát hành còn trống: hệ thống gửi **thông báo kiểm soát** cho Tổng giám đốc mỗi tuần. Hệ thống gửi cho tới khi ngày phát hành được điền (QT-87).
- 3e. Điền ngày phát hành mà chưa gắn tệp báo cáo: hệ thống vẫn lưu, báo cáo năm hiện nhãn "Thiếu tệp" và nhắc "Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp". Tệp quá 20 MB thì hệ thống không lưu, hiện "Tệp quá 20 MB. Hãy gắn tệp nhỏ hơn" (Bỏ theo quyết định 10/12/2026: chặn lưu khi thiếu tệp).
- 4a. Năm đã có dữ liệu: hiện "Năm tài chính 2027 đã có dữ liệu nên không xóa được. Năm này giữ nguyên trong danh sách. Hãy dùng năm này như bình thường; chỉ xóa được năm còn trống", không xóa. Dữ liệu ở đây là bút toán, **chứng từ**, lựa chọn chính sách hoặc lịch sử khóa kỳ; chỉ cần có một loại.
- 4b. Năm nằm giữa hai năm khác: hiện "Năm này nằm giữa hai năm tài chính khác nên không xóa được. Hãy xóa năm đầu hoặc năm cuối trước", không xóa.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Kiểm thêm bốn tình huống ô chỉ xem. Năm đã có bút toán hoặc có kỳ từng khóa: ô Năm và hai ô ngày chỉ xem (QT-15 c). Công ty đã có bút toán ghi sổ: ô kỳ đầu tiên chỉ xem (QT-14.1 e). Năm đầu tiên có kỳ từng khóa ngoài kỳ khóa sẵn mà công ty chưa có bút toán ghi sổ: ô kỳ đầu tiên chỉ xem (QT-14.1 e). Người không giữ vai trò Kế toán trưởng: ô kỳ đầu tiên chỉ xem, có ghi chú "Chỉ Kế toán trưởng chọn được kỳ đầu tiên".

**Bảng 4.3 Dữ liệu nhập của năm tài chính**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Hoàn Long |
| 2 | Năm | Duy nhất trong công ty (QT-13). Năm là năm của ngày kết thúc. Đổi Năm thì hệ thống điền lại hai ngày theo QT-13, chỉ khi năm chưa có bút toán. Năm đã có bút toán hoặc có kỳ từng khóa ngoài kỳ khóa sẵn thì khóa ô này (QT-15 c). | Số nguyên 4 chữ số, dạng yyyy | Có | 2025 |
| 3 | Ngày bắt đầu | Liền sau ngày kết thúc năm trước. Ngày đầu quý (5e); riêng năm đầu tiên của doanh nghiệp mới thành lập là ngày được cấp giấy chứng nhận, có thể giữa tháng (5e1) | Ngày, dd/mm/yyyy | Có | 01/01/2025 |
| 4 | Ngày kết thúc | Đúng 12 tháng sau ngày bắt đầu. Năm đầu tiên từ 90 ngày đến 15 tháng, kết thúc ngày cuối quý (QT-13 d). | Ngày, dd/mm/yyyy | Có | 31/12/2025 |
| 5 | Chế độ kế toán của version gốc | Hệ thống điền Thông tư 99, chỉ xem (QT-15). | Chữ, chỉ xem | Có | Thông tư 99 |
| 6 | Chế độ kế toán của version MISA | Hệ thống điền Thông tư 133, chỉ xem (QT-15). | Chữ, chỉ xem | Có | Thông tư 133 |
| 7 | Số văn bản thông báo cơ quan thuế | Thông báo về chế độ kế toán áp dụng, nếu có (Thông tư 133 Điều 3 khoản 2). | Chữ, tối đa 50 ký tự | Không | 12/TB-HL |
| 8 | Ngày thông báo | | Ngày, dd/mm/yyyy | Không | 15/07/2025 |
| 9 | Bản chụp thông báo | **Tệp đính kèm** | Tệp đính kèm, tối đa 20 MB | Không | thong-bao-che-do-ke-toan.pdf |
| 10 | Ngày phát hành báo cáo tài chính năm | Ngày đã nộp báo cáo tài chính năm. Đến hết Release 3 người có quyền Sửa điền khi đã nộp. Từ Release 4 hệ thống điền khi ghi nhận đã nộp ở FIN-14 FIN_Bao cao tai chinh va hop nhat; ô trống chỉ đọc, kèm đường dẫn "Ghi nhận đã nộp ở Báo cáo tài chính". Ngày phải sau ngày kết thúc năm và không ở tương lai. Đã điền thì không xóa; sửa cần Tổng giám đốc xác nhận (QT-87). Ngày này là căn cứ ghi khoản **giảm trừ doanh thu** vào năm trước hay năm nay. | Ngày, dd/mm/yyyy | Không | 25/03/2028 |
| 11 | Kỳ đầu tiên dùng Finny | Chỉ hiện ở năm tài chính đầu tiên của công ty. Đổi Năm, ngày bắt đầu hoặc ngày kết thúc thì ô này về mặc định kỳ 1 của năm mới và người dùng chọn lại. Mặc định kỳ 1. Chọn tháng công ty có phát sinh đầu tiên. Các kỳ trước nó Đã khóa (QT-14.1). | Ô chọn kỳ trong năm, dạng mm/yyyy | Năm đầu tiên | Kỳ 07/2025 |
| 12 | Tệp báo cáo tài chính đã nộp | Bản báo cáo tài chính năm đã nộp. Điền cùng trường 10; thay tệp theo 3c, tệp cũ giữ lại nhãn Đã thay (QT-87 c). Từ Release 4 tệp gắn ở FIN-14 (FIN-14 QT-13), ô này ở FIN-02 chỉ xem. | **Tệp đính kèm**, tối đa 20 MB | Không (nên có khi điền trường 10) | bctc-2027-hoan-long.pdf |

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.
