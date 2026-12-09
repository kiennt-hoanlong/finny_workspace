# FIN-21 Nhật ký và kiểm toán: bối cảnh và tổng quan

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 1. Bối cảnh và thuật ngữ

Finny là **sổ kế toán** nội bộ của hai công ty. **Chứng từ** đã **ghi sổ** không sửa và không xóa trực tiếp. Sửa sai thì ghi điều chỉnh, hoặc **bỏ ghi sổ** có lưu vết khi doanh nghiệp cho phép (FIN-13 FIN_But toan va so cai). Kế toán trưởng, người làm **kiểm soát nội bộ** và **kiểm toán** viên cần tin được số liệu. Muốn vậy, với bất kỳ con số nào, phải trả lời được hai câu hỏi. Một là ai đã làm gì, lúc nào, **giá trị trước** và **giá trị sau** ra sao. Hai là **chứng từ gốc** của nghiệp vụ nằm ở đâu. FIN-21 FIN_Nhat ky va kiem toan giữ một **nhật ký truy cập** chung, **chỉ ghi thêm**, cho mọi **phân hệ**. FIN-21 cũng giữ một **kho tệp** chung cho mọi chứng từ. **Tệp đính kèm** là **tài liệu kế toán**, nên phải lưu trữ đủ thời hạn theo Luật Kế toán 2015, không được hủy trước hạn.

| Thuật ngữ | Nghĩa |
| --- | --- |
| **Bản ghi được gắn tệp** | Bản ghi mà tệp đính kèm được gắn vào. Ở Release 0 gồm chứng từ (chủ yếu là bút toán) và đối tác. Ngoài ra, một số bản ghi dùng trực tiếp một tệp làm giấy tờ căn cứ. Đó là lượt nhập (tệp Excel đã nhập), đợt số dư đầu kỳ (bảng cân đối cũ và bằng chứng số dư tiền), tỷ giá (bằng chứng tỷ giá). Cùng loại này còn có quy chế kế toán, năm tài chính (thông báo chế độ kế toán), xác nhận của Tổng giám đốc (văn bản căn cứ). Thêm hai nơi của FIN-01 FIN_Quan tri va phan quyen. Một là pháp nhân, với tệp căn cứ của dấu "Được kiêm nhiệm". Hai là đề nghị đổi tài khoản nhận lương, với giấy tờ ngân hàng. Ví dụ: hợp đồng khung HopDongKhung-MinhAn.pdf gắn vào đối tác DT00125. Hóa đơn HD-0001234.pdf gắn vào bút toán BT-2027-00012. |
| **Bảng tính căn cứ** | Tệp bảng tính cho thấy số liệu của một Phiếu kế toán do hệ thống tự lập được tính từ đâu. Ví dụ bảng số dư đầu kỳ lấy từ MISA, bảng khấu hao, bảng phân bổ, bảng kết chuyển. Hệ thống tự gắn tệp này vào bút toán, kế toán không phải tải lên. Ví dụ: tệp SoDuDauKy-2027-HoanLong.xlsx gồm 12 dòng, tổng dư Nợ bằng tổng dư Có 2.450.000.000 đ. Tệp được gắn vào bút toán BT-2027-00001 của Hoàn Long. |
| **Chứng từ còn sửa được** | Chứng từ đang ở trạng thái mà phân hệ của nó còn cho sửa. Chứng từ đã ghi sổ thì không còn sửa được. Bút toán đã bỏ ghi sổ trở về nháp thì lại sửa được, cho tới khi ghi sổ lại. Ví dụ: bút toán nháp BT-2027-00013 còn sửa được nên còn gắn tệp, gỡ tệp được. |
| **Chứng từ đã có số** | Chứng từ đã được cấp số ít nhất một lần. Ở Release 0, bút toán được cấp số khi ghi sổ lần đầu (FIN-13), nên bút toán đã bỏ ghi sổ về nháp vẫn là chứng từ đã có số. Gỡ tệp khỏi chứng từ đã có số thì tệp không biến mất mà chuyển sang mục "Tệp đã gỡ". Ví dụ: BT-2027-00012 ghi sổ ngày 06/01/2027, bỏ ghi sổ ngày 21/01/2027: lúc này nó là bút toán nháp nhưng đã có số. |
| **Kiểm toán** | Tiếng Anh: audit. Việc một bên độc lập kiểm tra sổ kế toán và chứng từ của doanh nghiệp để xác nhận số liệu trung thực, đúng quy định. Trên Finny, FIN-21 giữ bằng chứng phục vụ kiểm toán: ai đã làm gì, lúc nào, và giấy tờ gốc của từng nghiệp vụ. Ví dụ: kiểm toán viên yêu cầu nhật ký tháng 1/2027 của Hoàn Long, Kế toán trưởng xuất nhật ký ra tệp Excel để gửi. |
| **Kiểm soát nội bộ** | Tiếng Anh: internal control. Các quy định và việc tự kiểm tra do doanh nghiệp đặt ra để ngăn ngừa, phát hiện sai sót và gian lận. Ví dụ: Hoàn Long định kỳ rà nhật ký để biết ai đã sửa thông tin đối tác. |
| **Đường truy vết** | Tiếng Anh: audit trail. Chuỗi liên kết cho phép đi ngược từ một con số trên sổ kế toán về bút toán, rồi về giấy tờ gốc của nghiệp vụ. Ví dụ: từ khoản 12.500.000 đồng trên sổ kế toán của Hoàn Long, mở bút toán BT-2027-00012, rồi mở tệp HD-0001234.pdf. |
| **Thao tác** | Tiếng Anh: action. Loại việc đã làm trên Finny. Gồm Thêm, Sửa, Xóa, Ghi sổ, Bỏ ghi sổ, Hủy, Duyệt, Khóa kỳ, Mở lại, Đổi chính sách, Xác nhận chênh lệch. Gồm cả Đăng nhập, Xuất, Xóa theo hạn lưu, Hiện, Bị từ chối, Khôi phục sao lưu, Khóa khẩn, Khóa tạm. Danh sách đầy đủ ở Bảng 4.1b, mở rộng dần theo các phân hệ phát hành sau. |
| **Dòng nhật ký** | Một dòng của nhật ký truy cập, ứng với một lần tác động lên một bản ghi. Dòng ghi ai, lúc nào, thao tác gì, trên đối tượng nào, giá trị trước và giá trị sau. Ví dụ: tải một tệp lên rồi gắn vào bút toán BT-2027-00012 sinh hai dòng nhật ký. Đó là một dòng Thêm trên tệp đính kèm (thêm tệp) và một dòng Thêm trên liên kết tệp (gắn tệp). |
| **Khóa chống sửa nhật ký** | Tiếng Anh: hash chain. Cách hệ thống khóa nhật ký để không ai sửa lén được. Mỗi dòng nhật ký có một số thứ tự tăng liên tục. Mỗi dòng còn có một mã kiểm tra, tính từ nội dung dòng đó nối với mã kiểm tra của dòng liền trước. Sửa hoặc xóa một dòng thì mã kiểm tra của mọi dòng sau đều lệch, nên lần kiểm tra hằng đêm phát hiện được. Ví dụ: ai đó sửa thẳng trong cơ sở dữ liệu dòng Sửa DT00125 ngày 06/01/2027. Đêm đó hệ thống tính lại chuỗi, thấy lệch từ dòng này và gửi thông báo kiểm soát cho Tổng giám đốc. |
| **Chỉ ghi thêm** | Tiếng Anh: append-only. Cách lưu chỉ cho thêm dòng mới, không cho sửa hay xóa dòng đã có, nhờ đó nhật ký dùng được làm bằng chứng. Ví dụ: sửa nhầm một đối tác rồi sửa lại cho đúng thì nhật ký có hai dòng Sửa, dòng đầu vẫn còn nguyên. |
| **Đối tượng bị tác động** | Dữ liệu mà một thao tác tác động lên, xác định bằng loại đối tượng và bản ghi cụ thể. Ví dụ: khi sửa số ngày được nợ mặc định của Minh An, đối tượng bị tác động là đối tác DT00125. |
| **Loại đối tượng** | Loại dữ liệu của bản ghi bị tác động, như đối tác, bút toán, kỳ kế toán, tệp đính kèm. Ví dụ: dòng nhật ký Ghi sổ của BT-2027-00012 có loại đối tượng là Bút toán. |
| **Giá trị trước** | Tiếng Anh: before value. Toàn bộ dữ liệu của bản ghi ngay trước khi thao tác xảy ra, do hệ thống tự ghi lại. Ví dụ: sửa số ngày được nợ mặc định của DT00125 từ 30 thành 45 thì giá trị trước là 30. |
| **Giá trị sau** | Tiếng Anh: after value. Toàn bộ dữ liệu của bản ghi ngay sau khi thao tác xảy ra, do hệ thống tự ghi lại. Ví dụ: sửa số ngày được nợ mặc định của DT00125 từ 30 thành 45 thì giá trị sau là 45. |
| **Mã truy vết** | Tiếng Anh: trace ID, request ID. Mã do hệ thống tự sinh, gán chung cho các dòng nhật ký sinh ra từ cùng một lần thao tác của người dùng. Mã này dùng để gom các dòng đó lại khi tra cứu. Ví dụ: hai dòng thêm tệp và gắn tệp HD-0001234.pdf vào BT-2027-00012 cùng mang mã truy vết 7f3a9c21. |
| **Lịch sử thay đổi** | Các dòng nhật ký của riêng một bản ghi, xếp theo thời gian và hiện ngay trong trang chi tiết của bản ghi đó. Ví dụ: lịch sử thay đổi của bút toán BT-2027-00012 gồm các mốc lập, gắn tệp, gỡ tệp, ghi sổ. |
| **Dùng chung** | Cách gọi dòng nhật ký hoặc tệp không thuộc riêng pháp nhân nào. Ví dụ: dòng nhật ký Đăng nhập và dòng nhật ký sửa đối tác DT00125 hiện cột Pháp nhân là "Dùng chung". Lý do: danh bạ đối tác dùng cho cả Hoàn Long và Mindra. |
| **Chứng từ kế toán** | Tên gọi trong Luật Kế toán cho giấy tờ hoặc dữ liệu điện tử phản ánh một nghiệp vụ kinh tế đã phát sinh và hoàn thành. Chứng từ kế toán là căn cứ ghi sổ kế toán. Trên Finny, chứng từ kế toán gồm chứng từ lập trên hệ thống và chứng từ gốc đính kèm. Ví dụ: bút toán BT-2027-00012 cùng hóa đơn thuê văn phòng kèm theo. |
| **Tài liệu kế toán** | Tên gọi trong Luật Kế toán cho mọi giấy tờ, dữ liệu liên quan đến kế toán. Gồm chứng từ kế toán, sổ kế toán, báo cáo tài chính và các tài liệu liên quan khác. Tài liệu kế toán phải lưu trữ đủ thời hạn, không được hủy trước hạn. Ví dụ: tệp hóa đơn HD-0001234.pdf đính kèm bút toán BT-2027-00012 là tài liệu kế toán của Hoàn Long. |
| **Tệp gốc** | Tệp đính kèm là bản điện tử của chứng từ gốc, như bản quét, ảnh chụp hoặc tệp PDF của hóa đơn. Ví dụ: HD-0001234.pdf là tệp gốc của bút toán BT-2027-00012. |
| **Kho tệp** | Tiếng Anh: file storage. Nơi lưu nội dung các tệp đã tải lên Finny; màn hình quản lý lưu trữ và hủy tệp trong menu "Quản trị" cũng mang tên "Kho tệp". Ví dụ: sau khi gỡ HopDong-ThueVP.pdf khỏi BT-2027-00012, tệp này vẫn nằm trong kho tệp. |
| **Mã kiểm tra tệp** | Tiếng Anh: hash, checksum. Chuỗi ký tự do hệ thống tính ra từ nội dung tệp, giống dấu vân tay của tệp. Hai tệp có nội dung giống hệt nhau thì có cùng mã kiểm tra, dù tên tệp khác nhau. Finny dùng mã kiểm tra tệp để phát hiện tệp trùng khi tải lên. Ví dụ: tải lại HD-0001234.pdf vào BT-2027-00013 thì mã kiểm tra tệp trùng với tệp đã có, hệ thống hiện cảnh báo. Mã kiểm tra này chỉ dùng cho tệp. Mã kiểm tra của từng bút toán và mã kiểm tra sổ của kỳ đã khóa dùng để phát hiện can thiệp vào sổ, mô tả ở FIN-13 và FIN-02. |
| **Sự cố sửa dữ liệu** | Bản ghi hệ thống mở khi so mã kiểm tra hằng đêm thấy sổ hoặc nhật ký bị sửa ngoài Finny. Trong lúc sự cố chưa giải quyết, pháp nhân không khóa kỳ và không tính lại số dư từ sổ được. Kế toán trưởng ghi kết luận, Tổng giám đốc xác nhận thì sự cố được giải quyết (QT-33.1). Ví dụ: đêm 10/02/2027, mã kiểm tra của BT-2027-00031 của Mindra không khớp. Kế toán trưởng ghi kết luận, Giám đốc Mindra (vai trò Tổng giám đốc) xác nhận, thì Mindra khóa kỳ được trở lại. |
| **Đính kèm tệp** | Việc người dùng tải một tệp lên Finny và gắn tệp đó vào một chứng từ. Ví dụ: Kế toán trưởng đính kèm tệp HD-0001234.pdf vào bút toán BT-2027-00012. |
| **Gắn tệp** | Tạo liên kết giữa một tệp trong kho tệp và một chứng từ hoặc đối tác. Một tệp gắn được với nhiều chứng từ mà không phải lưu nhiều lần. Ví dụ: tệp HD-0001234.pdf gắn với cả BT-2027-00012 và BT-2027-00013. |
| **Liên kết tệp** | Một bản ghi nối một tệp với một chứng từ hoặc đối tác. Mỗi lần gắn tệp sinh một liên kết tệp, kèm loại hồ sơ và ghi chú. Liên kết tệp là một loại đối tượng của nhật ký. Ví dụ: tệp HD-0001234.pdf gắn vào BT-2027-00012 và BT-2027-00013 thì có hai liên kết tệp nhưng chỉ một tệp đính kèm. |
| **Gỡ tệp** | Bỏ liên kết giữa một tệp và một chứng từ; tệp vẫn nằm trong kho tệp và vẫn gắn với các chứng từ khác. Chứng từ chưa từng có số: liên kết bị xóa hẳn. Chứng từ đã có số: liên kết được giữ và đánh dấu đã gỡ, kèm người gỡ, thời điểm và lý do. Ví dụ: 06/01/2027 gỡ tệp HopDong-ThueVP.pdf đính kèm nhầm khỏi BT-2027-00012 khi bút toán chưa ghi sổ lần nào, nên liên kết bị xóa hẳn. |
| **Tệp đã gỡ** | Mục riêng trong phần "Tệp đính kèm" của chứng từ đã có số. Mục này liệt kê các tệp đã gỡ, kèm người gỡ, thời điểm gỡ, lý do gỡ. Tệp ở mục này vẫn xem và tải được. Tuy vậy, tệp không được tính khi kiểm tra chứng từ có đủ tệp gốc để ghi sổ. Ví dụ: Kế toán trưởng bỏ ghi sổ bút toán BT-2027-00020 đã có số. Sau đó Kế toán trưởng gỡ PhuLuc-02-ThueVP.pdf khỏi bút toán với lý do "Nhầm phụ lục". Tệp hiện ở mục "Tệp đã gỡ". |
| **Loại hồ sơ** | Loại giấy tờ của tệp trong bộ hồ sơ của chứng từ. Có thể là hóa đơn, hợp đồng, biên bản nghiệm thu và các loại khác. Danh sách nạp sẵn ở Bảng 4.5 dòng 2. Ví dụ: tệp HD-0001234.pdf có loại hồ sơ là Hóa đơn. |
| **Số năm lưu** | Tiếng Anh: retention period. Thời hạn lưu trữ tài liệu kế toán theo quy định, tính bằng năm. Số năm lưu khai báo cho từng loại chứng từ ở FIN-02 FIN_Danh muc ke toan. Số năm lưu bằng 0 nghĩa là lưu trữ vĩnh viễn. Ví dụ: loại chứng từ "Phiếu kế toán" có số năm lưu là 10 năm. |
| **Hạn lưu trữ** | Ngày cuối cùng phải giữ tệp. Hạn lưu trữ = ngày kết thúc năm tài chính của chứng từ + số năm lưu. Đến hết ngày này vẫn chưa được hủy; từ ngày hôm sau mới được hủy. Ví dụ: chứng từ thuộc năm tài chính 2027 của Hoàn Long, số năm lưu 10 năm. Hạn lưu trữ của tệp là 31/12/2037, và tệp được hủy từ 01/01/2038. |
| **Lưu trữ vĩnh viễn** | Lưu trữ không có ngày hết hạn, tệp không bao giờ được hủy. Trên Finny, tệp để trống hạn lưu trữ là tệp lưu trữ vĩnh viễn, trừ tệp chưa từng gắn vào bản ghi nào (QT-22). Ví dụ: tệp của chứng từ thuộc loại chứng từ có số năm lưu bằng 0, và tệp gắn với đối tác, đều để trống hạn lưu trữ. |
| **Tình trạng lưu trữ** | Nhãn hệ thống tự tính cho mỗi tệp ở màn hình "Kho tệp". Mỗi tệp chỉ có một tình trạng. Có bốn giá trị, xét theo thứ tự ưu tiên từ trên xuống. Gặp giá trị nào đúng trước thì lấy giá trị đó. (1) Đủ hạn, được hủy: đã qua hạn lưu trữ. (2) Quá hạn đưa vào lưu trữ: đã quá 12 tháng sau khi kết thúc năm tài chính mà chưa đưa vào lưu trữ. (3) Đã lưu trữ. (4) Chưa lưu trữ. Ví dụ: ngày 05/01/2038, tệp HD-0001234.pdf có hạn 31/12/2037 và đã đưa vào lưu trữ 15/03/2028. Tệp có tình trạng Đủ hạn, được hủy. |
| **Đưa vào lưu trữ** | Tiếng Anh: archive. Việc chuyển tài liệu kế toán của năm tài chính đã kết thúc sang cất giữ lâu dài, để tra cứu, kiểm tra về sau. Trong kế toán gọi là lưu trữ tài liệu kế toán. Trên Finny, thao tác này ghi nhận thời điểm tệp được đưa vào lưu trữ; tệp vẫn xem và tải được như trước. Ví dụ: tệp của chứng từ thuộc năm tài chính 2027 phải đưa vào lưu trữ chậm nhất ngày 31/12/2028. |
| **Hủy tệp** | Còn gọi là tiêu hủy tài liệu kế toán. Xóa hẳn tệp khỏi kho tệp, chỉ làm được khi tệp đã qua hạn lưu trữ và có biên bản hủy. Việc này khác với thao tác Hủy trong nhật ký, vốn là hủy bỏ một chứng từ; trong nhật ký, hủy tệp ghi bằng thao tác Xóa. Ví dụ: tệp HD-0001234.pdf có hạn lưu trữ 31/12/2037 thì đến hết ngày 31/12/2037 không hủy được, từ 01/01/2038 mới hủy được. |
| **Biên bản hủy** | Còn gọi là biên bản tiêu hủy tài liệu kế toán. Văn bản doanh nghiệp lập để ghi nhận việc hủy tài liệu kế toán đã qua hạn lưu trữ. Trên Finny, người hủy tệp phải nhập số và ngày của biên bản này. |
| **Thay đổi nhạy cảm** | Thay đổi không phải chứng từ nhưng có thể bị lợi dụng để gian lận. Vì vậy thay đổi này phải được Tổng giám đốc xác nhận rồi mới có hiệu lực. Danh sách ở Bảng 4.9. Ví dụ: tạo nguồn tiền, xác nhận đợt số dư đầu kỳ. |
| **Yêu cầu xác nhận** | Bản ghi hệ thống tạo khi có người làm một thay đổi nhạy cảm. Yêu cầu ghi người đề nghị, giá trị cũ, giá trị mới và lý do. Thay đổi chỉ có hiệu lực khi Tổng giám đốc xác nhận. Yêu cầu có năm trạng thái: Chờ xác nhận, Đã xác nhận, Từ chối, Đã rút, Hết hiệu lực (Bảng 4.9c). Ví dụ: ngày 05/01/2027, Kế toán trưởng xác nhận đợt số dư đầu kỳ năm 2027 của Hoàn Long. Hệ thống tạo yêu cầu Chờ xác nhận gửi Tổng giám đốc Hoàn Long. |

Lưu ý về số bút toán trong các ví dụ: trên Finny, **bút toán** chỉ được cấp số khi ghi sổ lần đầu (FIN-13). Bút toán nháp chưa ghi sổ lần nào thì chưa có số. Để dễ theo dõi, các ví dụ trong tài liệu này gọi bút toán bằng số BT-2027-00012, BT-2027-00013 ngay từ lúc còn nháp.


## 2. Tổng quan chức năng

### 2.1 Tác nhân

| Tác nhân | Mô tả |
| --- | --- |
| Hệ thống | Tự ghi **dòng nhật ký** cho mọi **thao tác**. Nối **khóa chống sửa nhật ký** và kiểm tra chuỗi hằng đêm. Tự tính **mã kiểm tra tệp** và **hạn lưu trữ** của tệp. Tự gắn **bảng tính căn cứ** vào **bút toán** có **Phiếu kế toán** do hệ thống lập. Tạo yêu cầu xác nhận, lập báo cáo ngoại lệ hằng tháng. |
| Người có **quyền** Xem trên FIN-21 FIN_Nhat ky va kiem toan | Tra cứu, lọc **nhật ký truy cập**. Xem **giá trị trước** và **giá trị sau** của dòng nhật ký khi có thêm quyền Xem ở **phân hệ** của dòng đó (QT-11). |
| Người có quyền Xuất dữ liệu trên FIN-21 | Xuất nhật ký đang lọc ra tệp Excel. Xuất danh sách ở màn hình "Kho tệp". |
| Người có quyền Xem **bản ghi** | Xem **lịch sử thay đổi** của bản ghi, xem và tải **tệp đính kèm** của bản ghi. Quyền này lấy ở phân hệ của bản ghi. Ví dụ quyền Xem trên FIN-13 FIN_But toan va so cai với bút toán, quyền Xem trên FIN-03 FIN_Danh ba doi tac với **đối tác**. |
| Người có quyền Sửa **bản ghi được gắn tệp** | **Đính kèm tệp**, sửa **loại hồ sơ** và ghi chú, **gỡ tệp**. Quyền này lấy ở phân hệ của bản ghi được gắn tệp, ví dụ quyền Sửa trên FIN-13 với bút toán. |
| Người có quyền Sửa trên FIN-21 | Đưa tệp vào lưu trữ ở màn hình "Kho tệp". |
| Người có quyền Xóa trên FIN-21 | **Hủy tệp** đã qua hạn lưu trữ. |
| Người đề nghị | Người lưu một thay đổi nhạy cảm ở phân hệ gốc; xem yêu cầu của mình và rút yêu cầu đang chờ (QT-37.6). |
| Kế toán trưởng | Người giữ **vai trò** Kế toán trưởng tại công ty; hiện một người giữ vai trò này ở cả hai công ty. Người này ghi kết luận của **sự cố sửa dữ liệu** (QT-33.1). Gọi theo vai trò, không theo quyền. |
| Tổng giám đốc | Xác nhận hoặc từ chối yêu cầu xác nhận thay đổi nhạy cảm của công ty mình. Xác nhận đã xem báo cáo ngoại lệ hằng tháng. Xác nhận hoặc trả lại kết luận của sự cố sửa dữ liệu (QT-33.1). Công ty không còn Tổng giám đốc đang hoạt động thì Tổng giám đốc của công ty kia trong nhóm làm thay (QT-36.1, QT-39.5). Đây là tác nhân gọi theo **vai trò**, không theo quyền. |

Tác nhân gọi theo quyền, trừ người đề nghị, Kế toán trưởng và Tổng giám đốc. Quyền của từng vai trò trên FIN-21 và các phân hệ khác lấy theo ba nguồn ở FIN-01 FIN_Quan tri va phan quyen:

- **ma trận quyền** nạp sẵn ở FIN-01 Bảng 4.11c;
- quyền của các hành động riêng (**Ghi sổ**, **Bỏ ghi sổ**, **Mở lại**, **Đổi chính sách**, **Xác nhận chênh lệch**) theo FIN-01 Bảng 4.11b;
- các khóa cứng theo Bảng khóa cứng FIN-01 (FIN-01 Bảng 3.1a).

FIN-21 chỉ ghi nhật ký các hành động đó. Trên FIN-21, mỗi quyền cho một việc (QT-10, QT-30):

- quyền Xem: tra nhật ký và mở màn hình "Kho tệp";
- quyền Sửa: đưa tệp vào lưu trữ;
- quyền Xóa: hủy tệp;
- quyền Xuất dữ liệu: xuất nhật ký và xuất danh sách ở màn hình "Kho tệp".

**Gắn tệp** và gỡ tệp là sửa hồ sơ của bản ghi được gắn tệp, nên cần quyền Sửa ở phân hệ của bản ghi đó.

Với dữ liệu nạp sẵn:

- Kế toán trưởng (ở cả hai công ty) có quyền Xem, Sửa, Xóa, Xuất dữ liệu trên FIN-21.
- Tổng giám đốc Hoàn Long và Giám đốc Mindra (vai trò Tổng giám đốc) chỉ có quyền Xem. Quyền Xem trên FIN-21 của vai trò Tổng giám đốc luôn bật, quản trị viên không tắt được (Bảng khóa cứng FIN-01).
- Vai trò Quản trị không có quyền nào trên FIN-21 (FIN-01 QT-31.1). Quản trị viên không mở được nhật ký truy cập. Bằng vai trò Quản trị, quản trị viên xem lịch sử thay đổi của người dùng, vai trò, ma trận quyền, công ty và kết nối. Lịch sử này hiện ngay trong màn hình của FIN-01 và FIN-04 FIN_Ket noi he thong. Quản trị viên kiêm Quản lý, Người lập phiếu (FIN-01 QT-45.1) xem thêm lịch sử của bản ghi mà vai trò kiêm có quyền Xem, trừ phần bị khóa cứng theo FIN-01 QT-31.5 (QT-12).
- Không vai trò nào có quyền sửa hay xóa dòng nhật ký (QT-06).

### 2.2 Biểu đồ use case tổng quan

```mermaid
flowchart LR
    HT([Hệ thống])
    NX([Quyền Xem trên FIN-21])
    NXU([Quyền Xuất dữ liệu trên FIN-21])
    CX([Quyền Xem bản ghi])
    CS([Quyền Sửa bản ghi được gắn tệp])
    TS([Quyền Sửa trên FIN-21])
    TX([Quyền Xóa trên FIN-21])
    TGD([Tổng giám đốc])
    NDN([Người đề nghị])
    UC1(Ghi nhật ký truy cập tự động)
    UC2(Tra cứu nhật ký truy cập)
    UC3(Xem lịch sử thay đổi của một bản ghi)
    UC4(Xuất nhật ký)
    UC5(Đính kèm tệp)
    UC6(Xem và tải tệp đính kèm)
    UC7(Gỡ tệp khỏi chứng từ)
    UC8(Lưu trữ và hủy tệp theo thời hạn)
    UC9(Xác nhận thay đổi nhạy cảm)
    UC10(Xác nhận đã xem báo cáo ngoại lệ hằng tháng)
    KTT([Kế toán trưởng])
    UC11(Xử lý sự cố sửa dữ liệu)
    HT --- UC1
    HT --- UC10
    NX --- UC2
    NX --- UC3
    NXU --- UC4
    CX --- UC3
    CX --- UC6
    CS --- UC5
    CS --- UC7
    TS --- UC8
    TX --- UC8
    TGD --- UC9
    NDN --- UC9
    TGD --- UC10
    HT --- UC11
    KTT --- UC11
    TGD --- UC11
```

