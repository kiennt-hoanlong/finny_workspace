# FIN-02 UC 4.3 Mở năm tài chính và sinh kỳ kế toán

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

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


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Mở năm tài chính**

```mermaid
flowchart TD
S([Bấm Mở năm tài chính]) --> A{"Công ty đã có<br/>năm tài chính nào?"}
A -->|Chưa| A1["Điền năm hiện tại, bắt đầu 01/01. Hiện ô Kỳ đầu tiên dùng Finny,<br/>mặc định kỳ 1, chỉ Kế toán trưởng chọn được. Ngoại lệ 3a<br/>QT-14.1"]:::s --> C
A -->|Có| A2["Điền năm kế tiếp, ngày bắt đầu liền sau năm trước,<br/>ngày kết thúc sau đó đúng 12 tháng<br/>QT-13"]:::s --> C
C["Chế độ kế toán Thông tư 99 và Thông tư 133, chỉ xem.<br/>Nhập theo Bảng 4.3, bấm Lưu<br/>QT-15"]:::u
C --> D{"Công ty đã có<br/>năm này?<br/>QT-13"}
D -->|Có| X1["Không lưu.<br/>Ngoại lệ 5a"]:::x
D -->|Không| F{"Ngày bắt đầu liền sau ngày kết thúc năm trước,<br/>không mở lùi trước năm đầu tiên?<br/>QT-13"}
F -->|Không| X2["Không lưu.<br/>Ngoại lệ 5b"]:::x
F -->|Có| D6{"Ô Năm không khớp năm<br/>của ngày kết thúc?<br/>QT-13"}
D6 -->|Có| X6["Không lưu.<br/>Ngoại lệ 5f"]:::x
D6 -->|Không| H{"Năm đầu tiên<br/>của công ty?"}
H -->|Không| D5{"Ngày bắt đầu là ngày đầu quý?<br/>QT-13"}
D5 -->|Không| X5["Không lưu.<br/>Ngoại lệ 5e"]:::x
D5 -->|Có| G{"Dài đúng<br/>12 tháng?"}
G -->|Không| X3["Không lưu.<br/>Ngoại lệ 5c"]:::x
G -->|Có| T
H -->|Có| I{"Quá 15 tháng, ngắn hơn 90 ngày,<br/>hoặc kết thúc không phải ngày cuối quý?<br/>QT-13"}
I -->|Có| X4["Không lưu, câu báo theo từng trường hợp.<br/>Ngoại lệ 5d"]:::x
I -->|Không| I2{"Dài đúng 12 tháng và<br/>bắt đầu ngày đầu quý?"}
I2 -->|Có| T
I2 -->|Không| J{"Hộp hỏi năm đầu khác 12 tháng hoặc<br/>không bắt đầu ngày đầu quý.<br/>Bấm Mở năm?<br/>Ngoại lệ 5d, 5e1"}
J -->|Không| J0["Không lưu, quay lại biểu mẫu"]:::s --> E1([Kết thúc]):::e
J -->|Mở năm| T
T{"Bản chụp thông báo<br/>quá 20 MB?"}
T -->|Có| X7["Không lưu.<br/>Ngoại lệ 5g"]:::x
T -->|Không| K["Lưu năm Đang mở, sinh kỳ tháng phủ kín năm, đánh số từ 1.<br/>Năm đầu tiên: kỳ trước kỳ đầu tiên dùng Finny ở trạng thái Đã khóa.<br/>Năm trước đã khóa kỳ cuối năm thì mang số dư sang, không lập bút toán<br/>QT-14, QT-14.1, QT-18"]:::s
K --> L["Ghi nhật ký, hiện Đã mở năm tài chính,<br/>mở danh sách kỳ<br/>QT-62, QT-93"]:::s --> E2([Kết thúc]):::e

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

**Sơ đồ luồng: Sửa năm và ngày phát hành báo cáo tài chính**

```mermaid
flowchart TD
S([Mở một năm, bấm Sửa]) --> A{"Năm đã có bút toán, hoặc có kỳ từng khóa<br/>ngoài kỳ khóa sẵn?<br/>QT-15"}
A -->|Chưa| A1["Sửa mọi trường trừ pháp nhân và chế độ kế toán.<br/>Ô kỳ đầu tiên chỉ Kế toán trưởng sửa được<br/>QT-14.1"]:::u
A1 --> A3{"Năm còn nối liền năm sau<br/>và năm trước?<br/>QT-13"}
A3 -->|Không| X3["Không lưu.<br/>Ngoại lệ 1a, 1b"]:::x
A3 -->|Có| A4["Kiểm lại như 5a đến 5g, lưu, sinh lại các kỳ chưa khóa.<br/>Kỳ khóa sẵn và lịch sử khóa kỳ giữ nguyên;<br/>đổi kỳ đầu tiên thì sinh lại toàn bộ kỳ năm đầu<br/>QT-14.1, QT-21"]:::s --> A5
A -->|Có| A2["Khóa ô Năm, ngày bắt đầu, ngày kết thúc. Công ty đã có bút toán ghi sổ,<br/>hoặc năm đầu có kỳ từng khóa ngoài kỳ khóa sẵn,<br/>thì khóa ô Kỳ đầu tiên dùng Finny. Vẫn sửa được thông báo cơ quan thuế<br/>QT-15, QT-14.1"]:::s --> A2b["Sửa thông báo cơ quan thuế, bấm Lưu"]:::u --> A5
A5["Lưu, ghi nhật ký, hiện Đã lưu năm tài chính<br/>QT-62"]:::s --> E1([Kết thúc]):::e
P([Đến hết Release 3: điền hoặc sửa ngày phát hành<br/>báo cáo tài chính năm, gắn tệp báo cáo đã nộp, bấm Lưu.<br/>Từ Release 4 ô trống chỉ đọc, ghi nhận ở FIN-14 QT-13]) --> P1{"Xóa trắng ngày<br/>đã điền?<br/>QT-87"}
P1 -->|Có| X1["Không cho xóa.<br/>Ngoại lệ 3b"]:::x
P1 -->|Không| P2{"Ngày sau ngày kết thúc năm<br/>và không ở tương lai?<br/>QT-87"}
P2 -->|Không| X2["Không lưu.<br/>Ngoại lệ 3a"]:::x
P2 -->|Có| P2b{"Tệp quá 20 MB?"}
P2b -->|Có| X4["Không lưu.<br/>Ngoại lệ 3e"]:::x
P2b -->|Không| P3{"Ngày phát hành<br/>đã điền trước đó?"}
P3 -->|Chưa| P3b{"Chưa gắn tệp báo cáo?"}
P3b -->|Có| P3c["Vẫn lưu, báo cáo năm hiện nhãn Thiếu tệp,<br/>nhắc nên gắn tệp. Ngoại lệ 3e<br/>QT-87"]:::s --> P4
P3b -->|Không| P4["Lưu, ghi nhật ký, hiện Đã lưu năm tài chính.<br/>Lần điền đầu gửi thông báo kiểm soát cho Tổng giám đốc<br/>QT-62, QT-84, QT-87"]:::s --> E3([Kết thúc]):::e
P3 -->|Rồi| P5["Sửa ngày, thay tệp, hoặc cả hai: lưu đề nghị Chờ xác nhận,<br/>hiện Đã gửi Tổng giám đốc xác nhận, ngày cũ vẫn dùng.<br/>Ngoại lệ 3c<br/>QT-83"]:::s --> P6{"Kết quả đề nghị?"}
P6 -->|Người đề nghị rút| P7["Đề nghị Đã rút, giữ ngày cũ,<br/>hiện Đã rút đề nghị"]:::u --> E4([Kết thúc]):::e
P6 -->|Tổng giám đốc từ chối| P8["Giữ ngày cũ, người đề nghị nhận tin<br/>QT-83"]:::t --> E5([Kết thúc]):::e
P6 -->|Tổng giám đốc xác nhận| P9["Dùng ngày, tệp mới. Tệp cũ giữ nhãn Đã thay,<br/>vẫn tải được. Ghi nhật ký, người đề nghị nhận tin Lark<br/>QT-83, QT-87"]:::t --> E6([Kết thúc]):::e
Q([Năm kết thúc quá 90 ngày,<br/>chưa có ngày phát hành]) --> Q1["Mỗi tuần gửi thông báo kiểm soát cho Tổng giám đốc<br/>tới khi điền. Ngoại lệ 3d<br/>QT-84, QT-87"]:::s --> E7([Kết thúc]):::e

class P e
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

**Sơ đồ luồng: Xóa năm**

```mermaid
flowchart TD
S([Người có quyền Xóa bấm Xóa trên một năm]) --> D1{"Năm đã có bút toán, chứng từ,<br/>lựa chọn chính sách hoặc lịch sử khóa kỳ?<br/>QT-16"}
D1 -->|Có| X1["Không xóa.<br/>Ngoại lệ 4a"]:::x
D1 -->|Không| D2{"Năm nằm giữa<br/>hai năm khác?<br/>QT-16"}
D2 -->|Có| X2["Không xóa.<br/>Ngoại lệ 4b"]:::x
D2 -->|Không| D3["Hỏi xác nhận, xóa năm cùng các kỳ,<br/>ghi nhật ký, hiện Đã xóa năm tài chính<br/>QT-16, QT-62"]:::s --> E1([Kết thúc]):::e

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
