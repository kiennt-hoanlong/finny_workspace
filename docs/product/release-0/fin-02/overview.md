# FIN-02 Danh mục kế toán: bối cảnh và tổng quan

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Tài liệu này đặc tả chức năng **Danh mục** kế toán của Finny. Đây là nơi khai báo **hệ thống tài khoản** theo **Thông tư 99**, **năm tài chính** và **kỳ kế toán**, khóa và **mở lại kỳ**. Nơi này cũng khai báo **chỉ tiêu báo cáo** và **bảng nối chỉ tiêu lưu chuyển tiền**. Tiếp theo là **nối tài khoản** sang **MISA**, **chính sách kế toán**, **hạng mục chi phí**. Tiếp theo là **loại chứng từ**, **quy tắc đánh số chứng từ**, **nghiệp vụ mẫu**, **tài khoản ngầm định**, **loại tiền**, **tỷ giá**, **ngân hàng lấy tỷ giá**. Cuối cùng là **dự án** và **nguồn tiền**. Mọi **bút toán**, **chứng từ** và báo cáo ở các **phân hệ** khác đều chọn dữ liệu từ các danh mục này. Vì vậy, danh mục phải có trước khi ghi bút toán đầu tiên.

**Ngày:** 11/12/2026 · **Phiên bản:** v1.68 (Sửa lỗi chéo lớp 9 vòng 3: Bảng 4.14a dòng 4, 5 hạn nộp ghi tháng thứ M sau kỳ và ngày N hoặc ngày cuối tháng; QT-38 e1 lương nhập bù lấy tài khoản theo cột tệp, từ Release 3 theo phòng ban. Bản trước: v1.67 (Sửa lỗi chéo lớp 9 vòng 2: QT-55 thêm nhóm Hạn nộp thuế, Thuế nhà thầu; QT-62 hạn lưu tệp theo FIN-21 QT-22 g; QT-83 a thêm loại từ Release 2; LUONG không quyết định nhóm tài khoản; Bảng 3.1 thêm dòng 27, dòng 18 dẫn dòng 23; QT-89 m hủy bút toán đã xuất gắn Cần xuất lại. Bản trước v1.66: khôi phục 4.14, QT-55, QT-56 từ Release 2; hạng mục LUONG; mức Chặn 131, 331 từ Release 2; câu tin theo FIN-21 FIN_Nhat ky va kiem toan; ví dụ kỳ, số bút toán) · **Release:** 0 · **Đối tượng đọc:** BA, QC, dev, Kế toán trưởng

**Trong phạm vi:** tài liệu này gồm các việc sau. Hệ thống tài khoản: xem, tìm, thêm, sửa, **ngừng dùng** **tài khoản**. **Xuất Sổ Nhật ký chung sang MISA** bằng tệp Excel ở Release 0; nút xuất đặt ở màn hình Sổ nhật ký chung của FIN-13 FIN_But toan va so cai (FIN-13 4.7, bước 11). Năm và kỳ: mở năm tài chính, sinh kỳ kế toán, khóa và mở lại kỳ. Báo cáo: gắn tài khoản vào chỉ tiêu báo cáo; khai bảng nối chỉ tiêu lưu chuyển tiền. Bảng này dùng để lập **báo cáo lưu chuyển tiền tệ** theo **phương pháp trực tiếp**. MISA: danh mục **tài khoản MISA** và **quy tắc chuyển tài khoản** sang MISA. Chính sách: **quy chế hạch toán kế toán**, **lựa chọn chính sách kế toán** và **tham số kiểm soát**. Chi phí: hạng mục chi phí ba tầng (hạng mục, dự án, hạng mục con trong dự án) và **hồ sơ bắt buộc**. Chứng từ: loại chứng từ, quy định **cần đính kèm**, quy tắc đánh số chứng từ của từng công ty. Hạch toán: nghiệp vụ mẫu, tài khoản ngầm định. Tiền: loại tiền, tỷ giá và danh sách ngân hàng lấy tỷ giá của từng công ty. Ngoài ra còn dự án và nguồn tiền.

**Ngoài phạm vi (mô tả ở …):** các việc dưới đây thuộc phân hệ khác. **Pháp nhân**, phòng ban, phân hệ, **vai trò** và **ma trận quyền** (FIN-01 FIN_Quan tri va phan quyen). **Đối tác** (FIN-03 FIN_Danh ba doi tac). Danh mục ngân hàng, ở Release 0 được **nạp sẵn** và chỉ xem (FIN-03). Gửi **thông báo kiểm soát** qua Lark và email, kết nối tới ngân hàng để **tự lấy tỷ giá** (FIN-04 FIN_Ket noi he thong). Màn hình Tổng giám đốc xác nhận thay đổi, lập và xác nhận **báo cáo ngoại lệ hằng tháng** (FIN-21 FIN_Nhat ky va kiem toan). Lập và **ghi sổ** bút toán, cấp **số chứng từ** và **số bút toán** theo quy tắc đánh số (FIN-13 FIN_But toan va so cai). Tự lập **Phiếu kế toán**, **đối soát số dư** hằng đêm, gợi ý **định khoản** (FIN-13). Gắn nhãn "Thiếu tệp" khi chứng từ thiếu **tệp đính kèm**, không chặn ghi sổ (FIN-13 QT-11, FIN-21 QT-20). Lưu ngân hàng lấy tỷ giá đã dùng trên chứng từ, sửa và hủy bút toán đã ghi sổ (FIN-13). **Nhật ký truy cập** (FIN-21). Thu chi, sao kê, kiểm tra quỹ, cảnh báo **số dư** tối thiểu của nguồn tiền (FIN-10 FIN_Ngan quy va nguon tien). Tính lương và **thuế thu nhập cá nhân** (FIN-07 FIN_Luong). Kê khai thuế (FIN-12 FIN_Thue). Màn hình tham số thuế, bảo hiểm và biểu thuế thu nhập cá nhân (4.14) có từ Release 2, trước FIN-12; đặc tả giữ ở FIN-02. Các phép kiểm tra trước khi **khóa kỳ** theo từng phân hệ, có từ Release 3: chứng từ chưa ghi sổ, khấu hao, **kết chuyển** (FIN-19 FIN_Chot ky). **Kết chuyển** cuối kỳ, bút toán kết chuyển, **đánh giá lại ngoại tệ cuối kỳ** (FIN-19). Lập **version MISA**, đóng gói và **chuyển sổ** sang MISA, sổ chênh lệch Finny và MISA (FIN-20 FIN_Chuyen so MISA). Lập **báo cáo tài chính** (FIN-14 FIN_Bao cao tai chinh va hop nhat). Sửa chỉ tiêu lưu chuyển tiền trên từng bút toán tiền (FIN-13).

## 1. Bối cảnh và thuật ngữ

Finny **ghi sổ** theo **Thông tư 99** cho hai công ty: Hoàn Long (công ty mẹ) và Mindra (công ty con). Mỗi công ty là một **pháp nhân**, có một bộ **sổ kế toán** riêng. Mỗi bộ sổ có hai version. **Version gốc** theo Thông tư 99 là sổ ghi trên Finny. **Version MISA** theo **Thông tư 133** là bản cuối lập từ version gốc để đẩy sang **MISA**, làm ở Release 3. Release 0 chỉ có version gốc. MISA đang chạy Thông tư 133. Vì vậy mỗi **tài khoản** trên Finny cần biết sẽ chuyển sang tài khoản nào của MISA.

Finny **nạp sẵn** các phần chuẩn: **hệ thống tài khoản**, 56 **nghiệp vụ mẫu**, **mẫu báo cáo** B01, B02, B03, bảng nối chỉ tiêu lưu chuyển tiền. Finny cũng nạp sẵn **danh mục** **tài khoản MISA** và bảng gợi ý nối. Kế toán chỉ khai báo phần riêng của doanh nghiệp:

- **tài khoản chi tiết** mở thêm;
- **năm tài chính** và **kỳ kế toán**;
- **hạng mục chi phí**, **nguồn tiền**, **dự án**;
- **quy tắc đánh số chứng từ**;
- danh sách **ngân hàng lấy tỷ giá**;
- các **lựa chọn chính sách kế toán** mà pháp luật cho doanh nghiệp tự chọn.

Phần lớn danh mục **dùng chung cho cả nhóm**, để sổ của hai công ty **hạch toán** thống nhất và **hợp nhất** được. Phần gắn với sổ của từng công ty thì khai báo riêng cho từng công ty.

Các chức vụ của hai công ty và **vai trò** của họ ghi ở FIN-01 mục 1 và FIN-01 QT-47. Ở **phân hệ** này, các chức vụ làm việc như sau:

- **Kế toán trưởng** là người làm kế toán duy nhất. Kế toán trưởng giữ vai trò Kế toán và Kế toán trưởng ở cả hai công ty. Vì vậy Kế toán trưởng làm mọi việc khai báo, **khóa kỳ**, **mở lại kỳ**, đổi chính sách.
- Tổng giám đốc Hoàn Long và Giám đốc Mindra xác nhận thay đổi và nhận **thông báo kiểm soát**. Giám đốc Mindra giữ vai trò Tổng giám đốc tại Mindra.
- **Quản trị viên** không có ô **quyền** nào ở hàng FIN-02 FIN_Danh muc ke toan (FIN-01 QT-31.1, QT-31.5).

Hai công ty chưa có **thủ quỹ**. Kế toán trưởng trực tiếp giữ quỹ (FIN-01 QT-37). Không quy tắc nào của FIN-02 cần hai người làm kế toán.

| Thuật ngữ | Nghĩa |
| --- | --- |
| **Danh mục** | Bộ dữ liệu nền, khai báo một lần rồi chọn lại nhiều lần khi nhập liệu. Tiếng Anh: master data. Ví dụ: danh mục loại tiền gồm VND, USD. Khi lập chứng từ, người dùng chọn loại tiền trong danh mục này thay vì gõ tay. |
| **Danh mục dùng chung** | Danh mục không gắn với pháp nhân nào. Mọi pháp nhân cùng dùng một bộ. Ví dụ: hạng mục chi phí `VP-THUE` chọn được trên chứng từ của cả Hoàn Long và Mindra. |
| **Hợp nhất** | Cộng số liệu của các pháp nhân trong nhóm thành một bộ báo cáo chung. Các giao dịch giữa các pháp nhân với nhau được loại ra trước khi cộng. Việc này làm ở Release 4. Danh mục dùng chung giúp số liệu của hai sổ cộng được với nhau. Ví dụ: báo cáo hợp nhất của nhóm gồm số liệu của Hoàn Long và Mindra. |
| **Ngừng dùng** | Trạng thái của mục danh mục không còn được chọn trên chứng từ và khai báo mới. Trạng thái ngược lại là Đang dùng. Ngừng dùng được dùng thay cho xóa khi mục đã có dữ liệu, vì dữ liệu cũ vẫn giữ nguyên. Ví dụ: tài khoản đã Ngừng dùng vẫn hiện trên sổ của các kỳ trước. |
| **Chưa kích hoạt** | Trạng thái của hạng mục chi phí vừa tạo. Hạng mục chưa từng được kích hoạt nên chưa chọn được trên chứng từ. Trạng thái này khác Ngừng dùng: Ngừng dùng là trạng thái của mục đã từng dùng rồi bị ngừng. Ví dụ: hạng mục `VP-THUE` thêm ngày 06/01/2027 ở trạng thái Chưa kích hoạt. Hạng mục giữ trạng thái này cho tới khi đủ hồ sơ bắt buộc và được kích hoạt. |
| **Quyền Khóa kỳ** | Ô quyền Khóa kỳ ở hàng FIN-02 của ma trận quyền (FIN-01 QT-29). Ô này chỉ bật được cho vai trò Kế toán và Kế toán trưởng. Đây là **khóa cứng**: ô cố định bật hoặc tắt, không ai đổi được. Các khóa cứng ghi ở Bảng khóa cứng FIN-01 FIN_Quan tri va phan quyen (FIN-01 Bảng 3.1a). Ví dụ: Kế toán trưởng có quyền Khóa kỳ tại Hoàn Long. Vì vậy Kế toán trưởng thấy nút "Khóa kỳ" ở danh sách kỳ của Hoàn Long. |
| **Quyền Mở lại kỳ** | Ô quyền Mở lại ở hàng FIN-02 của ma trận quyền (FIN-01 QT-39). Hàng FIN-13 FIN_But toan va so cai của ma trận quyền không có ô Mở lại (FIN-01 Bảng 4.11d). Ví dụ: Giám đốc Mindra giữ vai trò Tổng giám đốc. Giám đốc Mindra có quyền Mở lại kỳ tại Mindra nhưng không có quyền Khóa kỳ. |
| **Quyền Đổi chính sách** | Ô quyền Đổi chính sách ở hàng FIN-02 của ma trận quyền (FIN-01 QT-41). Quyền này cho đổi lựa chọn chính sách kế toán. Quyền này cũng cho đổi tham số kiểm soát và mức kiểm soát lập tay của tài khoản (QT-63). Ví dụ: Kế toán trưởng đổi "Số tháng phân bổ công cụ dụng cụ tối đa" năm 2027 của Hoàn Long từ 36 xuống 24 tháng. Tổng giám đốc Hoàn Long mở cùng màn hình thì chỉ xem được, không có nút "Sửa". |
| **Thông tư 99** | Chế độ kế toán doanh nghiệp mà Finny áp dụng để ghi sổ. Phụ lục I của thông tư quy định mẫu chứng từ. Phụ lục II quy định hệ thống tài khoản. Ví dụ: tài khoản 6417 có trong Phụ lục II Thông tư 99. |
| **Thông tư 133** | Chế độ kế toán cho doanh nghiệp nhỏ và vừa, sổ MISA đang áp dụng. Thông tư 133 không có một số tài khoản của Thông tư 99. Một số tài khoản khác có số hiệu khác. Ví dụ: tài khoản 3386 của Thông tư 99 ứng với tài khoản 3385 của Thông tư 133. |
| **Số hiệu tài khoản** | Dãy số định danh một tài khoản trong hệ thống tài khoản. Ví dụ: 6427 là số hiệu của tài khoản chi phí dịch vụ mua ngoài thuộc chi phí quản lý. |
| **Loại tài khoản** | Nhóm xếp tài khoản theo thứ mà tài khoản ghi nhận. Có tám loại. Tài sản là thứ doanh nghiệp đang có. Nợ phải trả là khoản doanh nghiệp còn nợ. Vốn chủ sở hữu là phần của chủ doanh nghiệp. Năm loại còn lại là Doanh thu, Chi phí, Thu nhập khác, Chi phí khác, Xác định kết quả kinh doanh. Ví dụ: tài khoản 111 thuộc loại Tài sản. Tài khoản 331 theo dõi tiền còn nợ nhà cung cấp, thuộc loại Nợ phải trả. |
| **Tài khoản chuẩn** | Tài khoản có trong hệ thống tài khoản ban hành kèm Thông tư 99, được nạp sẵn. Ví dụ: 111, 131, 6417. |
| **Tài khoản cấp trên** | Tài khoản đứng ngay trên một hoặc nhiều tài khoản con trong hệ thống tài khoản. Số liệu của nó bằng tổng số liệu các tài khoản con. Trên MISA gọi là tài khoản tổng hợp. Ví dụ: Mindra mở 1121 và 1122 dưới 112 thì 112 là tài khoản cấp trên của hai tài khoản này. |
| **Tài khoản con** | Tài khoản mở ngay dưới một tài khoản khác để theo dõi chi tiết hơn. Ví dụ: `64171` là tài khoản con của 6417. |
| **Tài khoản chi tiết** | Tài khoản từ cấp 2 trở xuống, dùng để chia nhỏ số liệu của tài khoản cấp trên. Doanh nghiệp được mở thêm tài khoản chi tiết ngoài các tài khoản chuẩn. Ví dụ: Hoàn Long mở `64171 Phí sàn thương mại điện tử` dưới 6417. |
| **Tài khoản dùng chung** | Tài khoản không gắn pháp nhân, cả nhóm cùng dùng. Loại này gồm tài khoản chuẩn và các tài khoản chi tiết mở cho cả nhóm. Ví dụ: 6427 dùng được trên sổ của cả Hoàn Long và Mindra. |
| **Tài khoản riêng của pháp nhân** | Tài khoản chi tiết do một pháp nhân tự mở dưới một tài khoản đã có. Chỉ pháp nhân đó thấy và dùng tài khoản này. Ví dụ: `64171` là tài khoản riêng của Hoàn Long, Mindra không thấy tài khoản này. |
| **Hạch toán** | Toàn bộ việc ghi nhận một nghiệp vụ vào sổ kế toán. Kế toán xác định tài khoản, bên Nợ, bên Có, số tiền rồi ghi sổ. Ví dụ: hạch toán khoản chi 2.000.000 đ mua văn phòng phẩm vào tài khoản 642. |
| **Bên Nợ** | Một trong hai bên của tài khoản, viết tắt là Nợ, tiếng Anh: debit. Từ Nợ ở đây không có nghĩa là mắc nợ. Ghi bên Nợ làm tăng tài khoản tài sản, chi phí. Ghi bên Nợ làm giảm tài khoản nợ phải trả, vốn chủ sở hữu, doanh thu. Ví dụ: thu 5.000.000 đ tiền mặt thì ghi Nợ tài khoản 111. |
| **Bên Có** | Bên còn lại của tài khoản, viết tắt là Có, tiếng Anh: credit. Ghi bên Có làm giảm tài khoản tài sản, chi phí. Ghi bên Có làm tăng tài khoản nợ phải trả, vốn chủ sở hữu, doanh thu. Ví dụ: chi 2.000.000 đ tiền mặt thì ghi Có tài khoản 111. |
| **Tính chất số dư** | Thuộc tính cho biết tài khoản thường có số dư ở bên nào: Dư Nợ, Dư Có hoặc Lưỡng tính. Ví dụ: tài khoản 111 là Dư Nợ, tài khoản 131 là Lưỡng tính. |
| **Tài khoản đối ứng** | Tài khoản đứng ở vế còn lại của bút toán. Ví dụ: chi 2.000.000 đ tiền mặt mua văn phòng phẩm, ghi Nợ 642, Có 111. Tài khoản 111 là tài khoản đối ứng của 642. |
| **Tài khoản lưỡng tính** | Tài khoản có thể cùng lúc dư Nợ với đối tượng này và dư Có với đối tượng khác. Các tài khoản loại này gồm 131, 331, 138, 338, 333, 334, 141 (QT-26 a). Ví dụ: 131 có Sao Việt dư Nợ 220.000.000 đ và một khách hàng trả trước dư Có 10.000.000 đ. Ở FIN-13, bảng cân đối số phát sinh hiện riêng dư Nợ 220.000.000 đ và dư Có 10.000.000 đ. Bảng không bù trừ thành dư Nợ 210.000.000 đ (QT-73). |
| **Tài khoản được hạch toán** | Tài khoản chi tiết nhất, được chọn trực tiếp trên dòng bút toán. Hệ thống xét theo từng pháp nhân. Tài khoản có tài khoản con dùng chung thì không được hạch toán ở mọi pháp nhân. Tài khoản chỉ có tài khoản con riêng của một pháp nhân thì không được hạch toán ở pháp nhân đó. Tài khoản đó vẫn được hạch toán ở pháp nhân khác. Ngoại lệ duy nhất là tài khoản 4111: được hạch toán dù có tài khoản con `41111`, `41112`. Ví dụ: 642 có các tài khoản con dùng chung nên không được hạch toán ở cả hai công ty. Hoàn Long mở `64171` riêng dưới 6417 thì Hoàn Long không ghi vào 6417 nữa. Mindra vẫn ghi vào 6417. |
| **Chiều theo dõi** | Thông tin nhập kèm trên dòng bút toán, để xem số liệu của tài khoản theo từng góc. Các chiều gồm đối tượng công nợ, nguyên tệ, nhân viên, phòng ban, dự án, hạng mục chi phí, nguồn tiền. Mỗi tài khoản khai chiều nào bắt buộc. Dòng thiếu chiều bắt buộc thì không ghi sổ được. Trên MISA gọi là theo dõi chi tiết theo. Tiếng Anh: dimension. Ví dụ: tài khoản 6427 bắt buộc phòng ban. Vì vậy dòng Nợ 6427 30.000.000 đ phải chọn phòng ban Phát triển. |
| **Khóa ghi sổ** | Đánh dấu trên một tài khoản để tài khoản đó không được chọn trên bất kỳ bút toán nào. Đánh dấu này có hiệu lực ở mọi kỳ kế toán, dù tài khoản vẫn Đang dùng. Khóa ghi sổ khác Khóa kỳ. Khóa ghi sổ chặn riêng một tài khoản và không phụ thuộc thời gian. Khóa kỳ chặn mọi tài khoản trong một khoảng thời gian. Ví dụ: tài khoản 4132 được nạp sẵn ở trạng thái Khóa ghi sổ. Vì vậy không ai chọn được 4132 khi lập bút toán, kể cả ở kỳ Đang mở. |
| **Khóa kỳ** | Còn gọi là khóa sổ kế toán: khóa hẳn một kỳ kế toán của một pháp nhân. Đây là bước cuối của **chốt kỳ**. Chốt kỳ là cả chuỗi việc cuối kỳ: kiểm tra, đối chiếu, kết chuyển. Khóa kỳ là việc khóa lại sau khi chốt xong. Hai việc này khác nhau. Từ lúc khóa, bút toán và chứng từ có ngày hạch toán thuộc kỳ bị chặn bốn việc. Bốn việc đó là lập, ghi sổ, sửa hoặc hủy bút toán đã ghi sổ (sửa thẳng trên phiếu gốc), ghi bút toán đảo. Việc chặn áp dụng dù ghi vào tài khoản nào (FIN-13 QT-02). Khóa kỳ cần quyền Khóa kỳ ở hàng FIN-02. Quyền này chỉ bật được cho vai trò Kế toán và Kế toán trưởng. Khóa kỳ khác Khóa ghi sổ: Khóa ghi sổ chỉ chặn một tài khoản. Ví dụ: Kế toán trưởng khóa kỳ 12/2027 của Hoàn Long. Sau đó không ai ghi sổ được bút toán ngày hạch toán 20/12/2027 của Hoàn Long. Nhật ký có một dòng Khóa kỳ. |
| **Hạn khóa kỳ** | Ngày muộn nhất phải khóa xong một kỳ. Giá trị mặc định là ngày 20 của tháng liền sau kỳ. Hạn này là một tham số kiểm soát. Quá hạn mà chưa khóa thì mỗi tuần hệ thống gửi thông báo kiểm soát cho Tổng giám đốc. Ví dụ: hạn khóa kỳ 12/2027 là 20/01/2028. |
| **Mở lại kỳ** | Đưa kỳ đã khóa về trạng thái Đang mở để ghi sổ, sửa hoặc hủy bút toán tiếp. Còn gọi là bỏ khóa sổ kế toán. Mở lại kỳ phải thỏa cả bốn điều (QT-20.1, QT-20.2, QT-67): <br>- Người mở có quyền Mở lại ở hàng FIN-02. <br>- Người mở ghi lý do, nêu rõ bút toán cần sửa. <br>- Kỳ được mở là kỳ đã khóa sau cùng. <br>- Kỳ thuộc năm đã phát hành báo cáo tài chính thì cần Tổng giám đốc xác nhận, nếu người mở không phải Tổng giám đốc. <br>Mỗi lần mở lại, hệ thống ghi nhật ký với hành động Mở lại. Hệ thống gửi ngay thông báo kiểm soát cho Tổng giám đốc. Ví dụ: Kế toán trưởng mở lại kỳ 12/2027 của Hoàn Long để ghi bổ sung hóa đơn tiền điện về muộn. Tổng giám đốc Hoàn Long nhận ngay thông báo ghi kỳ, người mở và lý do. |
| **Lịch sử khóa kỳ** | Danh sách các lần khóa và mở lại của một kỳ. Mỗi dòng ghi người làm, thời điểm, lý do và mã kiểm tra sổ. Danh sách chỉ ghi thêm, không sửa, không xóa. Ví dụ: kỳ 12/2027 có ba dòng lịch sử: khóa ngày 15/01/2028, mở lại ngày 20/01/2028, khóa lại ngày 21/01/2028. |
| **Mã kiểm tra sổ** | Chuỗi 64 ký tự hệ thống tính khi khóa kỳ. Hệ thống tính từ mọi bút toán của kỳ, xếp theo số bút toán, nối với mã kiểm tra sổ của kỳ liền trước. Chỉ cần một bút toán thay đổi thì mã sẽ khác. Tiếng Anh: hash chain. Mã dùng để phát hiện sổ bị sửa sau khi khóa kỳ. Mỗi đêm, FIN-13 tính lại mã của các kỳ đã khóa và so sánh với mã đã lưu. Ở FIN-13, mã này gọi là **mã kiểm tra sổ của kỳ**. Người dùng cũng bấm được "Kiểm tra sổ" để so sánh ngay. Mỗi lần khóa, mã vừa tính được gửi cho Tổng giám đốc trong thông báo kiểm soát. Nhờ vậy có một bản lưu ngoài Finny. Ví dụ: kỳ 12/2027 khóa ngày 15/01/2028 và khóa lại ngày 21/01/2028 cho hai mã khác nhau. Điều đó nghĩa là sổ đã thay đổi giữa hai lần khóa. |
| **Bút toán nháp** | Bút toán đã lưu nhưng chưa ghi sổ, nên chưa làm thay đổi số dư. Bút toán được lập và ghi sổ ở FIN-13. Ví dụ: bút toán Nợ 642, Có 111 số tiền 2.000.000 đ ngày 28/12/2027 đang ở trạng thái Nháp. Khi đó kỳ 12/2027 chưa khóa được. |
| **Kỳ đầu tiên dùng Finny** | Kỳ kế toán đầu tiên một pháp nhân ghi sổ trên Finny. Đây là một thông tin của pháp nhân. Kế toán trưởng chọn kỳ này khi mở năm tài chính đầu tiên (QT-14.1). Công ty bắt đầu dùng Finny giữa năm thì chọn kỳ đầu tiên, không mở năm ngắn. Riêng doanh nghiệp mới thành lập thì năm tài chính đầu tiên dài từ 90 ngày đến 15 tháng (QT-13 d, QT-14.1 b). Kỳ đầu tiên là tháng công ty có phát sinh đầu tiên, nên không cố định một tháng cho mọi công ty. Ví dụ: Hoàn Long và Mindra cùng có kỳ đầu tiên là kỳ 07/2025. Một công ty mới bắt đầu dùng Finny từ tháng 7/2027 thì kỳ đầu tiên là kỳ 07/2027 của năm 2027. |
| **Ngày phát hành báo cáo tài chính năm** | Ngày doanh nghiệp đã nộp báo cáo tài chính của một năm tài chính. Kế toán điền ngày này vào năm đó (QT-87). Năm đã có ngày này thì kỳ của năm chỉ mở lại khi phải nộp lại báo cáo (QT-20.2). Ví dụ: Hoàn Long nộp báo cáo tài chính năm 2027 ngày 25/03/2028 thì điền 25/03/2028. |
| **Mẫu báo cáo** | Biểu mẫu của một báo cáo tài chính, gồm danh sách chỉ tiêu cố định. Finny nạp sẵn ba mẫu B01, B02, B03. Ví dụ: mẫu B01 có chỉ tiêu mã số 131. |
| **Báo cáo tình hình tài chính** | Mẫu B01 cho biết tại một ngày doanh nghiệp có những tài sản gì. Báo cáo cũng cho biết các tài sản đó hình thành từ nợ phải trả hay vốn chủ sở hữu. Báo cáo này trước đây gọi là bảng cân đối kế toán; tiếng Anh: balance sheet. Ví dụ: B01 của Mindra ngày 31/12/2027. |
| **Báo cáo kết quả hoạt động kinh doanh** | Mẫu B02: cho biết doanh thu, chi phí và lãi, lỗ của một kỳ. Tiếng Anh: income statement. Ví dụ: B02 của Mindra năm 2027. |
| **Báo cáo lưu chuyển tiền tệ** | Mẫu B03: cho biết tiền thu vào, chi ra trong kỳ theo từng loại hoạt động: kinh doanh, đầu tư, tài chính. Tiếng Anh: cash flow statement. Finny chỉ lập theo phương pháp trực tiếp, tức cộng từng khoản tiền thu, tiền chi theo chỉ tiêu (QT-91). Ví dụ: B03 của Mindra năm 2027. |
| **Chỉ tiêu báo cáo** | Một dòng có mã số trên mẫu báo cáo, thể hiện một con số tổng hợp từ các tài khoản. Ví dụ: chỉ tiêu mã số 131 "Phải thu ngắn hạn của khách hàng" trên B01 lấy số liệu từ tài khoản 131. |
| **Dòng gắn tài khoản** | Dòng khai báo chỉ tiêu báo cáo lấy số liệu từ tài khoản nào, theo cách lấy số nào, cộng hay trừ. Ví dụ: chỉ tiêu mã số 131 của B01 có dòng gắn tài khoản 131, cách lấy số "Tổng dư Nợ chi tiết theo đối tác", dấu Cộng. |
| **Cách lấy số** | Cách tính con số của một tài khoản để đưa vào chỉ tiêu báo cáo. Có 18 cách, liệt kê ở Bảng 4.5 dòng 3. Các nhóm chính là số dư, số dư đầu kỳ, số phát sinh, phát sinh không kể kết chuyển, và tổng số dư chi tiết theo từng đối tượng. Ví dụ: "Tổng dư Nợ chi tiết theo đối tác" của tài khoản 131 là tổng các khoản từng khách hàng còn nợ. Con số này không trừ đi khoản khách hàng khác đã trả trước. |
| **Số dư thuần** | Số dư thuần = tổng dư Nợ − tổng dư Có của một tài khoản. Ví dụ: tài khoản 131 dư Nợ 50.000.000 đ với An Phát và dư Có 10.000.000 đ với khách hàng khác. Số dư thuần = 50.000.000 − 10.000.000 = 40.000.000 đ. Con số này che mất khoản trả trước, nên không dùng cho tài khoản lưỡng tính. |
| **Kỳ hạn** | Thời gian còn lại đến ngày thu hồi hoặc thanh toán của một khoản. Ngắn hạn là từ 12 tháng trở xuống. Dài hạn là trên 12 tháng. Kỳ hạn dùng để tách số liệu của một tài khoản vào chỉ tiêu ngắn hạn hoặc dài hạn. Ví dụ: khoản vay còn 18 tháng nữa mới đến hạn trả là khoản dài hạn. |
| **Ghi âm** | Cách trình bày một số mang dấu âm trên báo cáo tài chính bằng cách đặt số đó trong ngoặc đơn. Ví dụ: khoản làm giảm 5.000.000 đ hiện là (5.000.000). |
| **Tài khoản Finny** | Tài khoản trong hệ thống tài khoản của Finny, theo Thông tư 99. Dùng khi cần phân biệt với tài khoản MISA. Ví dụ: tài khoản Finny 3386. |
| **Tài khoản MISA** | Tài khoản trên sổ MISA, theo Thông tư 133. Ví dụ: tài khoản MISA 3385 nhận số liệu của tài khoản Finny 3386. |
| **Xuất Sổ Nhật ký chung sang MISA** | Việc tạm thời ở Release 0, trước khi có chuyển sổ ở FIN-20 FIN_Chuyen so MISA. Finny lập một tệp Excel gồm các bút toán đã ghi sổ của một kỳ. Số hiệu tài khoản trong tệp đã đổi sang tài khoản MISA. Tệp theo đúng mẫu tệp nhập chứng từ của MISA, để kế toán nhập vào MISA. Việc này không phải chuyển sổ: kỳ không thành kỳ đã chuyển sổ (QT-89). Ví dụ: Kế toán trưởng xuất kỳ 01/2027 của Mindra. Kế toán trưởng nhận một tệp Excel có 48 bút toán ở trang thứ nhất và 2 bút toán ở trang "Nhập tay vào MISA". |
| **Nối tài khoản** | Việc ghép mỗi tài khoản Finny với tài khoản MISA tương ứng để chuyển sổ. Tiếng Anh: account mapping. Ví dụ: tài khoản 3386 của Finny nối sang tài khoản 3385 của MISA. Trên menu và màn hình hiện tên là "Nối tài khoản MISA". Tên menu và tên use case "Nối tài khoản sang MISA" chỉ cùng một chức năng. |
| **Quy tắc chuyển tài khoản** | Dòng khai báo một tài khoản Finny chuyển sang tài khoản MISA nào, theo điều kiện nào, từ ngày nào. Gọi tắt là quy tắc chuyển. Một tài khoản có nhiều quy tắc thì hệ thống xét theo thứ tự xét, số nhỏ xét trước. Ví dụ: tài khoản 111 có quy tắc với điều kiện loại tiền là ngoại tệ, chuyển sang tài khoản MISA 1112, hiệu lực từ 01/01/2027. |
| **Quy tắc ngầm định** | Quy tắc chuyển một tài khoản Finny sang tài khoản MISA khi không điều kiện nào của các quy tắc khác khớp. Mỗi tài khoản Finny có một quy tắc ngầm định dùng chung, và có thể có thêm một quy tắc ngầm định riêng của công ty. Ví dụ: tài khoản 111 có quy tắc ngầm định sang 1111. Vì vậy dòng nào không phải ngoại tệ thì chuyển sang 1111. |
| **Cách chuyển** | Lựa chọn của một quy tắc chuyển tài khoản: Chuyển sang MISA hoặc Không chuyển. Ví dụ: tài khoản 243 được nạp sẵn cách chuyển Không chuyển vì Thông tư 133 không có tài khoản này. |
| **Trạng thái chọn** | Cho biết một quy tắc do hệ thống gợi ý đã được người dùng xác nhận chưa. Trạng thái này dùng cho hai loại quy tắc. Quy tắc chuyển tài khoản sang MISA có ba trạng thái: Chưa chọn, Đang dùng gợi ý, Đã tự chọn. Quy tắc đánh số chứng từ có hai trạng thái: Đang dùng gợi ý, Đã tự chọn. Ví dụ: tài khoản 3386 đang Chưa chọn. Kế toán bấm "Dùng gợi ý" thì trạng thái chuyển thành Đang dùng gợi ý. |
| **Chính sách kế toán** | Các nguyên tắc và phương pháp kế toán doanh nghiệp chọn áp dụng, trong số những cách pháp luật cho phép. Ví dụ: chọn phân bổ công cụ dụng cụ tối đa 36 tháng. |
| **Quy chế hạch toán kế toán** | Văn bản doanh nghiệp tự ban hành khi sửa đổi, bổ sung chứng từ, tài khoản, sổ kế toán. Phần sửa đổi, bổ sung là so với Thông tư 99. Doanh nghiệp cũng ban hành quy chế khi chọn một chính sách kế toán. Finny lưu số văn bản, chủ đề, nội dung và tệp đã ký để làm căn cứ. Quy chế làm căn cứ cho một lựa chọn chính sách khác mặc định thì cần đính kèm tệp bản đã ký, do người đại diện theo pháp luật ký. Thiếu tệp thì quy chế vẫn dùng được, chỉ hiện nhãn "Thiếu tệp". Ví dụ: quy chế số `01/2027/QC-HL` của Hoàn Long ghi việc mở tài khoản chi tiết `64171`. |
| **Lựa chọn chính sách kế toán** | Giá trị doanh nghiệp chọn, bật hoặc tắt cho một điểm chính sách kế toán mà luật cho tự quyết. Lựa chọn khai theo từng pháp nhân và từng năm tài chính; gọi tắt là lựa chọn chính sách. Năm đã có bút toán Đã ghi sổ thì mọi lựa chọn của năm đó bị khóa đến hết năm (QT-36 a). Đổi giá trị cần quyền Đổi chính sách. Ví dụ: năm 2027 Hoàn Long chọn "Số tháng phân bổ công cụ dụng cụ tối đa" là 36 tháng. |
| **Tham số kiểm soát** | Một con số ngưỡng mà kiểm soát nội bộ dùng. Release 0 còn hai tham số: Hạn khóa kỳ và Hạn điền ngày phát hành báo cáo tài chính năm (Bảng 4.7d). Mỗi pháp nhân có một giá trị dùng cho mọi năm, nạp sẵn khi cài đặt. Đổi giá trị cần quyền Đổi chính sách. Khi lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đang Bật, giá trị mới chỉ có hiệu lực sau khi Tổng giám đốc xác nhận (QT-82). Ví dụ: Kế toán trưởng đổi hạn khóa kỳ của Hoàn Long từ ngày 20 sang ngày 15 tháng sau. Giá trị mới chỉ dùng từ lúc Tổng giám đốc Hoàn Long xác nhận. |
| **Người phụ trách kiểm soát** | Người duy nhất được đổi một lựa chọn kiểm soát hoặc một tham số kiểm soát. Có hai giá trị: Kế toán trưởng hoặc Tổng giám đốc. Hệ thống nạp sẵn người phụ trách, không ai sửa được. Ví dụ: "Hạn khóa kỳ" do Kế toán trưởng phụ trách; "Số ngày nhắc lại" do Tổng giám đốc phụ trách. |
| **Lựa chọn của Tổng giám đốc** | Lựa chọn kiểm soát có người phụ trách là Tổng giám đốc. Chỉ người đang giữ vai trò Tổng giám đốc tại pháp nhân đổi được lựa chọn này. Hệ thống không xét ma trận quyền, nên kế toán trưởng và quản trị viên không đổi được (QT-88). Mỗi pháp nhân có hai lựa chọn nạp sẵn: "Tổng giám đốc xác nhận khi đổi ngưỡng" nạp sẵn Bật; "Số ngày nhắc lại" nạp sẵn 5 ngày. Giá trị mới có hiệu lực ngay, không cần ai xác nhận. Mỗi lần đổi, hệ thống ghi nhật ký và đưa vào báo cáo ngoại lệ hằng tháng. Hệ thống cũng gửi thông báo kiểm soát cho mọi Tổng giám đốc và Kế toán trưởng của pháp nhân. Ví dụ: Tổng giám đốc Hoàn Long đổi "Số ngày nhắc lại" của Hoàn Long từ 5 sang 3. Từ lúc đó, đề nghị chờ xác nhận quá 3 ngày thì hệ thống nhắc lại. |
| **Mức kiểm soát lập tay** | Thuộc tính của tài khoản cho biết bút toán lập tay được ghi vào tài khoản đó tới đâu. Có ba mức. Tự do: ghi bình thường. Nhạy cảm: cần đính kèm tệp; thiếu tệp thì bút toán vẫn ghi sổ, chỉ hiện nhãn "Thiếu tệp". Chặn: tài khoản không nhận dòng của bút toán lập tay. Bút toán lập tay là bút toán kế toán tự nhập trên FIN-13, không sinh ra từ chứng từ của phân hệ khác. Ví dụ: tài khoản 1121 nạp sẵn mức Nhạy cảm. Vì vậy bút toán lập tay ghi vào 1121 cần đính kèm tệp; thiếu tệp thì vẫn ghi sổ, bút toán hiện nhãn "Thiếu tệp". |
| **Căn cứ pháp lý** | Điều, khoản của văn bản pháp luật hoặc quy chế nội bộ cho phép một lựa chọn hay một khoản chi. Ví dụ: lựa chọn "Ngưỡng ghi nhận tài sản cố định" có căn cứ pháp lý là Thông tư 45/2013/TT-BTC Điều 3. |
| **Loại tiền** | Một đồng tiền doanh nghiệp có giao dịch, định danh bằng mã 3 chữ cái. Ví dụ: VND, USD. |
| **Đồng tiền hạch toán** | Đồng tiền dùng để ghi sổ kế toán và lập báo cáo; còn gọi là đơn vị tiền tệ trong kế toán. Finny chỉ có một đồng tiền hạch toán là đồng Việt Nam (VND), không ngừng dùng được (QT-52). Mọi khoản ngoại tệ đều quy đổi về VND theo tỷ giá. Ví dụ: Mindra thu 1.000 USD với tỷ giá 25.480 thì khoản thu được ghi sổ là 25.480.000 đ. |
| **Ngoại tệ** | Mọi loại tiền khác đồng tiền hạch toán. Ví dụ: USD, EUR. |
| **Nguyên tệ** | Số tiền tính bằng chính đồng tiền của giao dịch, trước khi quy đổi ra đồng tiền hạch toán. Ví dụ: hóa đơn 1.000 USD có số tiền nguyên tệ là 1.000 USD, số tiền quy đổi là 25.480.000 đ. |
| **Tỷ giá** | Số đồng Việt Nam đổi được một đơn vị ngoại tệ tại một ngày, do từng ngân hàng công bố. Tỷ giá dùng để quy đổi nguyên tệ sang đồng tiền hạch toán. Mỗi ngân hàng mỗi ngày có một dòng loại Trung bình. Dòng này bằng trung bình cộng tỷ giá mua và bán chuyển khoản. Dòng loại Mua, Bán chỉ thêm khi cần (QT-53). Tiếng Anh: exchange rate. Ví dụ: ngày 26/01/2027 Vietcombank công bố tỷ giá USD mua chuyển khoản 25.150, bán chuyển khoản 25.450. Tỷ giá trung bình là 25.300. |
| **Tỷ giá mua chuyển khoản** | Giá ngân hàng mua vào một đơn vị ngoại tệ khi khách bán ngoại tệ qua tài khoản. Ví dụ: ngày 25/01/2027 Vietcombank mua USD chuyển khoản giá 25.300. |
| **Tỷ giá bán chuyển khoản** | Giá ngân hàng bán ra một đơn vị ngoại tệ khi khách mua ngoại tệ qua tài khoản. Ví dụ: ngày 25/01/2027 Vietcombank bán USD chuyển khoản giá 25.660. |
| **Tỷ giá trung bình** | Trung bình cộng của tỷ giá mua chuyển khoản và tỷ giá bán chuyển khoản của một ngân hàng trong ngày. Ví dụ: mua 25.300, bán 25.660 thì tỷ giá trung bình = (25.300 + 25.660) : 2 = 25.480. |
| **Ngân hàng lấy tỷ giá** | Ngân hàng nằm trong danh sách pháp nhân khai để lấy tỷ giá cho giao dịch ngoại tệ. Mỗi pháp nhân khai được nhiều ngân hàng. Mỗi dòng áp dụng cho một loại ngoại tệ hoặc cho mọi loại. Ví dụ: Hoàn Long khai Vietcombank cho mọi loại ngoại tệ và BIDV riêng cho USD. Ở FIN-04 FIN_Ket noi he thong, ngân hàng bật "Tự lấy tỷ giá" thì chọn một kết nối loại Ngân hàng. Hệ thống tự lấy tỷ giá hằng ngày qua kết nối đó. Trên bút toán ngoại tệ, Finny lưu ngân hàng có tỷ giá đã dùng, để trống khi tỷ giá nhập tay (FIN-13 FIN_But toan va so cai). |
| **Ngân hàng mặc định** | Ngân hàng lấy tỷ giá dùng trước tiên cho chứng từ không đi qua tài khoản ngân hàng. Đó là các chứng từ như hóa đơn hay ghi nhận công nợ. Ngân hàng mặc định là ngân hàng thương mại nơi doanh nghiệp thường xuyên giao dịch. Mỗi pháp nhân, mỗi loại tiền có một ngân hàng mặc định. Ví dụ: Vietcombank là ngân hàng mặc định của Hoàn Long. Vì vậy hóa đơn 1.000 USD ngày 25/01/2027 được quy đổi theo tỷ giá 25.480 của Vietcombank. |
| **Thứ tự ưu tiên** | Số thứ tự của một ngân hàng lấy tỷ giá; số nhỏ xét trước. Số này dùng để chọn ngân hàng thay thế khi ngân hàng mặc định không công bố tỷ giá của một loại tiền. Ví dụ: Vietcombank không công bố tỷ giá đồng KRW. Khi đó hệ thống lấy tỷ giá của BIDV, ngân hàng có thứ tự ưu tiên 2. |
| **Dòng tỷ giá nhập tay** | Dòng trong danh mục tỷ giá có nguồn Nhập tay (QT-79). Người dùng gõ dòng này kèm ảnh bảng tỷ giá ngân hàng công bố. Khác với tỷ giá gõ trên chứng từ. Ví dụ: trước khi Hoàn Long bật Tự lấy tỷ giá cho Vietcombank (FIN-04), mọi dòng tỷ giá USD của Vietcombank đều là dòng tỷ giá nhập tay. |
| **Tỷ giá gõ trên chứng từ** | Tỷ giá kế toán gõ thẳng trên một chứng từ. Tỷ giá này không lấy từ danh mục tỷ giá của ngân hàng chọn theo QT-78 (QT-54 e). Ví dụ: tỷ giá hợp đồng mua bán ngoại tệ 25.800 trên phiếu chi ngày 25/01/2027. |
| **Tự lấy tỷ giá** | Đánh dấu trên một ngân hàng lấy tỷ giá để hệ thống tự lấy tỷ giá hằng ngày của ngân hàng đó. Hệ thống lấy qua một kết nối khai báo ở FIN-04, thay cho việc nhập tay. Ví dụ: bật Tự lấy tỷ giá cho Vietcombank thì mỗi ngày bảng tỷ giá có thêm dòng USD của Vietcombank. Nguồn của dòng này là "Tự lấy từ ngân hàng". |
| **Tỷ giá giao dịch thực tế** | Tỷ giá dùng để quy đổi một giao dịch ngoại tệ tại ngày giao dịch. Giá trị nạp sẵn là tỷ giá trung bình của ngân hàng thương mại nơi doanh nghiệp thường xuyên giao dịch. Ví dụ: Hoàn Long thu 1.000 USD ngày 25/01/2027 thì quy đổi theo 25.480. |
| **Tỷ giá ghi sổ** | Tỷ giá mà khoản ngoại tệ đang được ghi trên sổ từ trước. Tỷ giá này được dùng lại khi khoản đó được thu, trả hoặc chi ra. Có hai cách tính. Đích danh: lấy đúng tỷ giá của từng khoản. Bình quân gia quyền di động: lấy tỷ giá bình quân tính lại sau mỗi lần tiền vào. Ví dụ: 1.000 USD đã ghi vào tài khoản 112 với tỷ giá 25.400. Khi chi số USD này, bên Có 112 ghi 25.400.000 đ dù tỷ giá ngày chi là 25.600. |
| **Khoản mục tiền tệ có gốc ngoại tệ** | Tiền và các khoản sẽ thu, sẽ trả bằng một số ngoại tệ cố định. Tài khoản có đánh dấu này được đánh giá lại ngoại tệ cuối kỳ. Ví dụ: tiền gửi 1.000 USD, khoản phải trả nhà cung cấp 2.000 USD. |
| **Đánh giá lại ngoại tệ cuối kỳ** | Việc tính lại số dư theo tỷ giá cuối kỳ, cho các khoản mục tiền tệ có gốc ngoại tệ. Phần chênh lệch được ghi nhận vào sổ. Việc này làm ở FIN-19. Ví dụ: tiền gửi 1.000 USD đang ghi sổ 25.000.000 đ, tỷ giá cuối kỳ là 25.480. Khi đó ghi tăng 480.000 đ. |
| **Chênh lệch tỷ giá** | Khoản lãi hoặc lỗ do cùng một số ngoại tệ được quy đổi theo hai tỷ giá khác nhau ở hai thời điểm. Ví dụ: khoản phải thu 1.000 USD ghi nhận theo tỷ giá 25.000. Khi thu tiền, tỷ giá là 25.480 thì lãi chênh lệch tỷ giá 480.000 đ. |
| **Thuế giá trị gia tăng** | Thuế tính trên giá bán hàng hóa, dịch vụ. Người mua trả thuế cho người bán, người bán nộp lại cho Nhà nước. Viết tắt: thuế GTGT; tiếng Anh: VAT. Ví dụ: Mindra xuất hóa đơn 100.000.000 đ, thuế suất 10%. Khi đó thuế giá trị gia tăng đầu ra là 10.000.000 đ. Thuế trên hóa đơn Mindra mua vào gọi là thuế giá trị gia tăng đầu vào. |
| **Thuế thu nhập doanh nghiệp** | Thuế tính trên lợi nhuận của doanh nghiệp. Lợi nhuận = doanh thu − các chi phí được trừ. Ví dụ: lợi nhuận tính thuế là 500.000.000 đ, thuế suất 20% thì thuế thu nhập doanh nghiệp là 100.000.000 đ. |
| **Thuế thu nhập cá nhân** | Thuế tính trên thu nhập của cá nhân. Với tiền lương, doanh nghiệp trừ thuế vào lương của nhân viên rồi nộp thay. Việc tính thuế làm ở FIN-07. Ví dụ: nhân viên có thu nhập tính thuế 10.000.000 đ một tháng, thuế suất 5% thì thuế là 500.000 đ. |
| **Các khoản trích theo lương** | Các khoản tính theo tỷ lệ phần trăm trên lương mà doanh nghiệp và người lao động phải đóng. Các khoản gồm bảo hiểm xã hội, bảo hiểm y tế, bảo hiểm thất nghiệp, kinh phí công đoàn. Ví dụ: bảo hiểm xã hội 8% trên lương là phần người lao động đóng. |
| **Tài sản cố định** | Tài sản doanh nghiệp dùng lâu dài cho hoạt động và có giá trị từ ngưỡng ghi nhận trở lên. Ví dụ: máy photocopy 45.000.000 đ dùng trên 1 năm là tài sản cố định, vì vượt ngưỡng 30.000.000 đ. |
| **Công cụ dụng cụ** | Đồ dùng phục vụ hoạt động nhưng chưa đủ điều kiện là tài sản cố định. Ví dụ: màn hình máy tính 5.000.000 đ. |
| **Phân bổ** | Chia một khoản đã chi một lần thành chi phí của nhiều kỳ, theo thời gian sử dụng. Ví dụ: bộ bàn ghế 12.000.000 đ dùng 12 tháng thì mỗi tháng ghi 1.000.000 đ vào chi phí. |
| **Giá vốn** | Chi phí trực tiếp để tạo ra hàng hóa, dịch vụ đã bán, ghi ở tài khoản 632. Ví dụ: Mindra bàn giao dự án cho An Phát. Khi đó chi phí thực hiện dự án đang gom ở tài khoản 154 được chuyển sang 632 thành giá vốn. |
| **Hạng mục chi phí** | Danh mục phân loại khoản chi theo nội dung chi, gồm ba tầng. Tầng một là hạng mục, gồm nhóm (cấp 1) và hạng mục (cấp 2). Tầng hai là dự án. Tầng ba là **hạng mục con**, khai trong một dự án (QT-38). Mỗi hạng mục kèm căn cứ pháp lý, điều kiện để chi phí được trừ khi tính thuế và hồ sơ bắt buộc. Khoản chi không thuộc dự án vẫn chọn một hạng mục cụ thể. Trên MISA gọi là khoản mục chi phí. Ví dụ: nhóm VP Văn phòng có hạng mục VP-THUE Thuê văn phòng. |
| **Chi phí cho dự án** | Hạng mục cố định do hệ thống nạp sẵn, là cổng của khoản chi thuộc một dự án. Trên phiếu chi, người dùng chọn hạng mục này thì mới hiện ô Dự án, rồi ô Hạng mục con. Hạng mục này không sửa, không xóa, không ngừng dùng được (QT-38 d). Ví dụ: tiền thuê ngoài thiết kế cổng thông tin cho An Phát chọn hạng mục Chi phí cho dự án, dự án DA-2027-01, hạng mục con Thiết kế giao diện. |
| **Hạng mục con** | Hạng mục tầng ba, kế toán khai trong một dự án (4.15). Hạng mục con thuộc đúng một dự án và kế thừa của hạng mục Chi phí cho dự án: tính chất chi phí, tài khoản chi phí gợi ý, hồ sơ bắt buộc, đánh dấu được trừ; không gắn sẵn yếu tố chi phí (QT-39 d). Ví dụ: dự án DA-2027-01 có hạng mục con Thiết kế giao diện. |
| **Tính chất chi phí** | Cho biết hạng mục chi phí phục vụ việc gì. Có bốn giá trị: Trực tiếp dịch vụ, Bán hàng, Quản lý, Chi phí khác. Trực tiếp dịch vụ là chi để làm ra dịch vụ bán cho khách. Chi phí khác ghi vào 811 (QT-39 c). Tính chất chi phí quyết định khoản chi ghi vào nhóm tài khoản nào, trừ hạng mục LUONG (QT-38 e1). Ví dụ: tiền thuê văn phòng có tính chất Quản lý, ghi vào 642. |
| **Yếu tố chi phí** | Phân loại thêm của hạng mục Trực tiếp dịch vụ. Có ba yếu tố: Nguyên vật liệu trực tiếp (621), Nhân công trực tiếp (622), Chi phí sản xuất chung (627). Trong kế toán giá thành còn gọi là khoản mục giá thành. Ví dụ: lương lập trình viên làm dự án cho khách hàng là Nhân công trực tiếp, ghi vào 622. |
| **Tài khoản chi phí gợi ý** | Tài khoản chi phí khai báo sẵn cho một hạng mục chi phí. Hệ thống dùng tài khoản này để gợi ý khi hạch toán khoản chi thuộc hạng mục đó. Ví dụ: hạng mục `VP-THUE` có tài khoản chi phí gợi ý là 6427. |
| **Chi phí được trừ** | Khoản chi được tính vào chi phí khi tính thuế thu nhập doanh nghiệp, nhờ đó làm giảm số thuế phải nộp. Trong nghề hay gọi là chi phí hợp lý. Ví dụ: tiền thuê văn phòng có hợp đồng, hóa đơn và thanh toán không dùng tiền mặt là chi phí được trừ. |
| **Điều kiện để chi phí được trừ** | Những điều kiện một khoản chi phải đáp ứng để là chi phí được trừ. Điều kiện ghi bằng lời trên từng hạng mục chi phí. Ví dụ: hạng mục `VP-THUE` ghi "Có hợp đồng thuê, hóa đơn, thanh toán không dùng tiền mặt". |
| **Hồ sơ bắt buộc** | Giấy tờ phải có khi chi theo một hạng mục chi phí. Giấy tờ này được đánh dấu bắt buộc trong danh sách hồ sơ của hạng mục. Ví dụ: hạng mục `VP-THUE` có hai hồ sơ bắt buộc là Hợp đồng thuê văn phòng và Hóa đơn giá trị gia tăng. |
| **Quy tắc đánh số chứng từ** | Cách đánh số kế toán chọn cho từng loại chứng từ ở từng pháp nhân; gọi tắt là quy tắc đánh số. Quy tắc gồm tiền tố, mẫu số, độ dài phần số thứ tự, chu kỳ đánh lại số, số bắt đầu và ngày hiệu lực. Kế toán chưa chọn thì hệ thống dùng gợi ý mặc định. Ví dụ: Hoàn Long đánh số Phiếu chi bằng tiền tố PC, năm và số thứ tự 5 chữ số, đánh lại theo năm. Vì vậy phiếu chi đầu tiên năm 2027 là PC-2027-00001. |
| **Mẫu số** | Khuôn ghép nên số chứng từ. Khuôn gồm các thành phần: tiền tố, năm 4 chữ số, năm 2 chữ số, tháng, số thứ tự và ký tự ngăn cách. Ví dụ: mẫu gồm tiền tố, năm 2 chữ số, tháng, dấu "/" rồi số thứ tự. Với tiền tố `PT`, tháng 12/2027, số thứ tự 34, độ dài 4, mẫu này cho ra `PT2712/0034`. |
| **Chu kỳ đánh lại số** | Khoảng thời gian mà hết khoảng đó thì số thứ tự đếm lại từ đầu. Có ba giá trị: Theo năm, Theo tháng, Không đánh lại. "Đánh lại" nghĩa là sang năm mới hoặc tháng mới thì số thứ tự quay về 1. Ví dụ: Phiếu chi đánh lại Theo năm. Sau `PC-2027-00480` của tháng 12/2027, phiếu chi đầu tiên năm 2028 là `PC-2028-00001`. Dãy Không đánh lại thì đếm tiếp mãi: sau `PT-000345` là `PT-000346`, dù đã sang năm mới. |
| **Số bắt đầu** | Số thứ tự đầu tiên của chu kỳ đầu tiên áp dụng một quy tắc đánh số. Giá trị mặc định là 1. Số này dùng khi bắt đầu dùng Finny giữa chừng, để nối tiếp dãy số doanh nghiệp đang có. Ví dụ: Mindra đã lập phiếu thu đến số `PT-000345` trên sổ cũ. Mindra đặt số bắt đầu 346 thì phiếu thu đầu tiên trên Finny là `PT-000346`. |
| **Cần đính kèm** | Quy định theo loại chứng từ (trước đây gọi là Bắt buộc đính kèm). Chứng từ thuộc loại đó cần có tệp gốc. Thiếu tệp thì vẫn nộp, ghi sổ được; chứng từ hiện nhãn "Thiếu tệp", lọc được ở danh sách và có dòng trong báo cáo ngoại lệ hằng tháng. Tệp gốc là bản chụp hoặc bản điện tử của chứng từ gốc. Ví dụ: Hoàn Long bật Cần đính kèm cho Phiếu chi. Phiếu chi chưa có tệp gốc vẫn ghi sổ được, chỉ hiện nhãn "Thiếu tệp". |
| **Nghiệp vụ mẫu** | Định khoản mẫu cho một tình huống hay gặp, gồm các cặp tài khoản Nợ, Có và từ khóa. Khi lập bút toán, hệ thống so sánh từ khóa với diễn giải để gợi ý định khoản. Ví dụ: nghiệp vụ mẫu NV057 "Trả tiền thuê văn phòng bằng chuyển khoản" gợi ý Nợ 6427, Có 1121. |
| **Giảm trừ doanh thu** | Khoản làm giảm doanh thu đã ghi nhận, như chiết khấu thương mại, giảm giá hàng bán, hàng bán bị trả lại. Ví dụ: Mindra giảm giá 5.000.000 đ cho An Phát sau khi đã xuất hóa đơn. |
| **Vai trò dòng** | Cho biết một dòng trên chứng từ ghi nhận khoản gì. Các vai trò gồm Tiền, Phải trả, Phải thu, Tạm ứng, Thuế giá trị gia tăng đầu vào, Doanh thu, Chi phí và các vai trò khác ở Bảng 4.12. Hệ thống dựa vào vai trò dòng để chọn tài khoản ngầm định. Ví dụ: trên Phiếu chi, dòng có vai trò Tiền là dòng ghi giảm tiền mặt. |
| **Loại nghiệp vụ** | Phân loại giao dịch thu chi theo mục đích, danh sách nạp sẵn ở FIN-02 (Bảng 4.12 dòng 3). Trên tài khoản ngầm định, để trống loại nghiệp vụ nghĩa là áp dụng cho mọi loại nghiệp vụ. Ví dụ: dòng tài khoản ngầm định của Phiếu chi để trống loại nghiệp vụ thì dùng cho mọi phiếu chi. |
| **Tài khoản ngầm định** | Tài khoản hệ thống tự điền khi lập chứng từ, theo loại chứng từ, loại nghiệp vụ và vai trò dòng. Người dùng sửa được tài khoản này trước khi ghi sổ. Ví dụ: lập Phiếu chi thì dòng có vai trò Tiền được điền sẵn Có tài khoản 1111. |
| **Dự án** | Một công việc có thời hạn mà pháp nhân muốn gom riêng doanh thu, chi phí. Công trình cũng khai như dự án. Dự án có khách hàng là dự án làm cho khách. Dự án không có khách hàng là dự án nội bộ. Dự án do người dùng khai báo bằng tay trên Finny, không lấy từ phần mềm khác (QT-58). Tiếng Anh: project. Ví dụ: DA-2027-01 Xây dựng cổng thông tin khách hàng An Phát của Mindra. |
| **Mức tồn quỹ tối đa** | Số tiền mặt lớn nhất được giữ trong một quỹ tiền mặt. Mọi quỹ tiền mặt bắt buộc khai báo mức này. Từ Release 1, giao dịch rút tiền ngân hàng về quỹ làm quỹ vượt mức này thì bị chặn (FIN-10 FIN_Ngan quy va nguon tien). Ví dụ: quỹ `TM-HL` có mức tồn quỹ tối đa 50.000.000 đ. |
| **Người giữ quỹ** | Người chịu trách nhiệm giữ tiền của một nguồn tiền. Nguồn tiền nào cũng bắt buộc có người giữ quỹ. Pháp nhân có đánh dấu Được kiêm nhiệm thì người giữ quỹ là người dùng đang hoạt động giữ vai trò Kế toán, Kế toán trưởng hoặc Thủ quỹ. Pháp nhân không đánh dấu thì người giữ quỹ chỉ là người giữ vai trò Thủ quỹ (QT-80, FIN-01 QT-37.2). Đổi người giữ quỹ chỉ có hiệu lực sau khi Tổng giám đốc xác nhận (QT-83). Ví dụ: Kế toán trưởng giữ quỹ tiền mặt TM-HL của Hoàn Long và quỹ tiền mặt của Mindra. |
| **Số ngày nhắc lại** | Một lựa chọn của Tổng giám đốc, khai theo từng pháp nhân, nạp sẵn 5 ngày. Chỉ người giữ vai trò Tổng giám đốc đổi được giá trị này (QT-88). Giá trị dùng cho yêu cầu xác nhận của Tổng giám đốc và yêu cầu đổi mã đối tác. Yêu cầu chờ quá số ngày này thì hệ thống nhắc lại người đang phải quyết. Sau đó cứ chừng ấy ngày hệ thống nhắc một lần. Ví dụ: số ngày nhắc lại là 5, yêu cầu tạo ngày 05/01/2027 chưa ai xử lý. Hệ thống nhắc ngày 10/01, 15/01, 20/01/2027. Yêu cầu đổi mã đối tác dùng giá trị của công ty của yêu cầu (FIN-03 QT-24.2 a, FIN-03 QT-24.4 b), vì người được nhắc là Kế toán trưởng, Tổng giám đốc của chính công ty đó. |
| **Đổi chính sách** | Hành động trong ma trận quyền, chỉ có ô ở hàng FIN-02 (FIN-01 QT-29). Hành động này gồm đổi lựa chọn chính sách kế toán, tham số kiểm soát hoặc mức kiểm soát lập tay của tài khoản. Quyền Sửa không đủ để đổi các mục này. Lựa chọn của Tổng giám đốc không theo quyền này (QT-63). Mỗi lần đổi, nhật ký ghi hành động Đổi chính sách kèm giá trị trước và sau. Tiếng Anh: change policy. Ví dụ: ngày 10/02/2027 Kế toán trưởng đổi "Số tháng phân bổ công cụ dụng cụ tối đa" năm 2027 của Hoàn Long từ 36 xuống 24 tháng. Nhật ký có một dòng Đổi chính sách, trước là 36 tháng, sau là 24 tháng. |
| **Nguồn tiền** | Một quỹ tiền mặt, một tài khoản ngân hàng hoặc một ví điện tử của công ty, khai ở FIN-02. Tiền ra, tiền vào của công ty đều qua một nguồn tiền. Ví dụ: quỹ tiền mặt TM-HL của Hoàn Long. |

## 2. Tổng quan chức năng

Trang **Danh mục** là lối vào chung của các danh mục kế toán. Trên trang này còn có các mục đối tác: Danh bạ đối tác, Nhập danh bạ từ Excel, Đề xuất gộp đối tác. Các mục đối tác do FIN-03 FIN_Danh ba doi tac mô tả, không thuộc tài liệu này. 

### 2.1 Tác nhân

| Tác nhân | Mô tả |
| --- | --- |
| Người có **quyền** Xem | Xem và tìm mọi **danh mục**, xem **lịch sử khóa kỳ**. Ô chọn danh mục trên **chứng từ** của phân hệ khác không cần quyền này (QT-63 g). |
| Người có quyền Tạo | Thêm mới mục danh mục và mở **năm tài chính**. Mục danh mục gồm **tài khoản**, **dòng gắn tài khoản** của chỉ tiêu, dòng nối lưu chuyển tiền, **quy tắc chuyển tài khoản**, quy chế, **hạng mục chi phí**, **loại chứng từ**. Mục danh mục còn gồm **nghiệp vụ mẫu**, **tài khoản ngầm định**, **loại tiền**, **tỷ giá**, **ngân hàng lấy tỷ giá**, tham số, **dự án**, **nguồn tiền**. |
| Người có quyền Sửa | Sửa mục danh mục đã có, chọn **tài khoản MISA**, kích hoạt **hạng mục chi phí**. Thiết lập **quy tắc đánh số chứng từ**, đổi **ngân hàng mặc định**. |
| Người có quyền Xóa | **Ngừng dùng**, dùng lại, xóa danh mục. |
| Người có **quyền Khóa kỳ** | **Khóa kỳ** kế toán. |
| Người có **quyền Mở lại kỳ** | **Mở lại kỳ** kế toán đã khóa (QT-67). |
| Người có **quyền** Xuất dữ liệu | **Xuất Sổ Nhật ký chung sang MISA** (QT-89) và nút Xuất ra Excel của Hệ thống tài khoản (4.1), Nối tài khoản MISA (4.6), Hạng mục chi phí (4.8). Quyền này **nạp sẵn** cho Kế toán và **Kế toán trưởng** (FIN-01 Bảng 4.11c). |
| Người có **quyền Đổi chính sách** | Đổi **lựa chọn chính sách kế toán**. Đổi **tham số kiểm soát** và **mức kiểm soát lập tay** của tài khoản (QT-63). |
| Tổng giám đốc | Người giữ **vai trò** Tổng giám đốc tại công ty. Công ty chưa có thì dùng Tổng giám đốc của Hoàn Long; Hoàn Long chưa có thì dùng Tổng giám đốc công ty còn lại (FIN-01 QT-26.1c b). Xác nhận theo FIN-21 QT-36.1 b, nhận tin theo FIN-04 QT-35 b, xác nhận báo cáo theo FIN-01 QT-46.3 e. Tổng giám đốc làm bốn việc: <br>- Xác nhận các thay đổi cần Tổng giám đốc xác nhận (QT-83), trên màn hình ở FIN-21 FIN_Nhat ky va kiem toan. <br>- Nhận **thông báo kiểm soát**. <br>- Xác nhận đã xem **báo cáo ngoại lệ hằng tháng**. <br>- Đổi hai **lựa chọn của Tổng giám đốc** (QT-88). |

Tác nhân được gọi tên theo quyền. Quy ước quyền ghi ở QT-63. Ô nào bật sẵn cho vai trò nào ghi ở FIN-01 Bảng 4.11c. Các khóa cứng ghi ở Bảng khóa cứng FIN-01 FIN_Quan tri va phan quyen (FIN-01 Bảng 3.1a). Với các chức vụ thật:

- Kế toán trưởng làm mọi việc của **phân hệ** này ở cả hai công ty.
- Tổng giám đốc Hoàn Long và Giám đốc Mindra mở lại kỳ, xác nhận thay đổi và đổi **lựa chọn của Tổng giám đốc** ở công ty mình.
- Quản trị viên không dùng phân hệ này.

Ô Xuất dữ liệu ở hàng FIN-02 FIN_Danh muc ke toan dùng cho QT-89. Ô này cũng dùng cho các nút Xuất ra Excel ở Hệ thống tài khoản (4.1), Nối tài khoản MISA (4.6) và Hạng mục chi phí (4.8).

### 2.2 Biểu đồ use case tổng quan

```mermaid
flowchart LR
    NX([Quyền Xem])
    KT([Quyền Tạo])
    KS([Quyền Sửa])
    KX([Quyền Xóa])
    TGD([Tổng giám đốc])
    KK([Quyền Khóa kỳ])
    KM([Quyền Mở lại kỳ])
    KD([Quyền Đổi chính sách])
    KXD([Quyền Xuất dữ liệu])
    UC1(Xem và tìm hệ thống tài khoản)
    UC2(Thêm, sửa và ngừng dùng tài khoản)
    UC3(Mở năm tài chính và sinh kỳ kế toán)
    UC4(Khóa và mở lại kỳ kế toán)
    UC5(Gắn tài khoản vào chỉ tiêu báo cáo)
    UC6(Nối tài khoản sang MISA)
    UC7(Khai báo quy chế và lựa chọn chính sách kế toán)
    UC8(Thêm và sửa hạng mục chi phí)
    UC9(Kích hoạt và ngừng dùng hạng mục chi phí)
    UC10(Khai báo loại chứng từ và quy định đính kèm)
    UC11(Khai báo nghiệp vụ mẫu)
    UC12(Khai báo tài khoản ngầm định)
    UC13(Khai báo loại tiền, tỷ giá và ngân hàng lấy tỷ giá)
    UC14(Khai báo tham số thuế, bảo hiểm: từ Release 2)
    UC15(Khai báo dự án)
    UC16(Khai báo nguồn tiền)
    UC17(Thiết lập quy tắc đánh số chứng từ)
    UC18(Xuất Sổ Nhật ký chung sang MISA)
    UC19(Khai báo bảng nối chỉ tiêu lưu chuyển tiền)
    NX --- UC1
    KT --- UC2
    KS --- UC2
    KX --- UC2
    KT --- UC3
    KS --- UC3
    KK --- UC4
    KM --- UC4
    KT --- UC5
    KS --- UC5
    KT --- UC6
    KS --- UC6
    KT --- UC7
    KD --- UC7
    KT --- UC8
    KS --- UC8
    KS --- UC9
    KX --- UC9
    KT --- UC10
    KS --- UC10
    KT --- UC11
    KS --- UC11
    KT --- UC12
    KS --- UC12
    KT --- UC13
    KS --- UC13
    KT --- UC14
    KS --- UC14
    KT --- UC15
    KS --- UC15
    KT --- UC16
    KS --- UC16
    KS --- UC17
    KXD --- UC18
    KT --- UC19
    KS --- UC19
    KX --- UC19
    NX --- UC19
    NX --- UC4
    KX --- UC3
    KX --- UC5
    KX --- UC6
    KS --- UC7
    KX --- UC7
    KX --- UC8
    KX --- UC10
    KX --- UC11
    KX --- UC12
    KX --- UC13
    KX --- UC15
    KX --- UC16
    KX --- UC17
    TGD --- UC4
    TGD --- UC7
    TGD --- UC14
    TGD --- UC16
```

### 2.3 Yêu cầu phi chức năng

| STT | Yêu cầu |
| ---: | --- |
| 1 | Giờ hiển thị và giờ chạy việc theo lịch là giờ Việt Nam (UTC+7). Ngày hiện theo thứ tự ngày, tháng, năm, ví dụ 25/01/2027. |
| 2 | Số dùng dấu chấm phân cách nghìn và dấu phẩy thập phân, ví dụ 25.480,50. Số tiền tính bằng đồng Việt Nam, trừ số tiền **nguyên tệ**. |
| 3 | Chạy trên trình duyệt Chrome, Edge, Safari bản mới, trên máy tính. |
| 4 | Tệp nhập (**tỷ giá** nhập từ tệp, QT-79) tối đa 5.000 dòng hoặc 5 MB. |
| 5 | Việc chạy theo lịch bị lỡ thì hệ thống chạy bù ngay khi chạy lại. Các việc chạy theo lịch gồm thông báo quá **hạn khóa kỳ** (QT-86), nhắc ngày phát hành **báo cáo tài chính** (QT-87), **tự lấy tỷ giá** (QT-79), nhắc lại đề nghị chờ xác nhận (QT-83 f). Quy tắc chạy chung theo FIN-01 mục 6, dòng 5. Hai máy cùng chạy thì chỉ một bản làm. Việc chết giữa chừng thì chạy bù ở lần sau. Việc hỏng thì quản trị viên được báo. |
| 6 | Hai người sửa cùng lúc: bản ghi đã bị người khác đổi kể từ lúc mình mở thì hệ thống không lưu gì. Màn hình hiện "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang" (như FIN-01 mục 6, dòng 7). Hai người cùng thêm mục trùng mã thì người lưu sau nhận câu báo trùng của luồng ngoại lệ. |
| 7 | Danh sách dài phân trang 50 dòng. Bấm tiêu đề cột để sắp xếp. Đang tải và mất kết nối theo FIN-01 mục 6, dòng 17: hiện dấu chờ, hoặc hiện "Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại". Dữ liệu đã nhập vẫn giữ trên biểu mẫu. |
| 8 | Phím Tab đi theo thứ tự ô trên màn hình. Phím Esc đóng hộp thoại khi chưa nhập gì. Nút "Đóng" đóng hộp thoại, không lưu, không ghi nhật ký; màn hình trở về như lúc trước khi mở hộp. Đã nhập dữ liệu mà bấm "Đóng" hoặc Esc thì hệ thống hỏi theo FIN-01 mục 6, dòng 19 g (hai nút "Ở lại" và "Vẫn rời đi"). Phím Enter lưu hộp thoại, trừ khi con trỏ đang ở ô nhiều dòng (khi đó là xuống dòng). Hộp xác nhận Khóa kỳ, Mở lại kỳ, Xóa, Ngừng dùng chỉ làm khi bấm nút, phím Enter không làm. |
| 9 | Mọi ô lý do ở FIN-02 FIN_Danh muc ke toan là chữ nhiều dòng, tối đa 1.000 ký tự; dài hơn thì không lưu, hiện "Lý do tối đa 1.000 ký tự. Hãy rút gọn". Mỗi yêu cầu ghi mang theo công ty đang chọn lúc mở biểu mẫu. Lúc bấm Lưu mà công ty đang làm việc đã khác thì hệ thống không lưu, hiện "Bạn đã chuyển sang công ty khác. Hãy mở lại biểu mẫu ở công ty cần lưu". |
| 10 | Mỗi lần lưu của FIN-02 là một giao dịch: xong hết hoặc không đổi gì. Ví dụ: Tổng giám đốc xác nhận nguồn tiền mà bước thêm ngân hàng lấy tỷ giá lỗi thì nguồn tiền vẫn Chờ xác nhận; mở năm mà sinh kỳ lỗi thì không lưu năm. Khóa kỳ kiểm tra điều kiện và đổi trạng thái trong cùng một giao dịch. Bút toán ghi vào kỳ đang được khóa thì bị từ chối, hiện "Kỳ 12/2027 đang được khóa. Hãy thử lại sau ít phút". |
| 11 | Hiệu năng theo FIN-01 mục 6, dòng 9. Khóa kỳ làm xong trong 30 giây với tới 10.000 bút toán của kỳ; trong lúc chạy nút "Khóa kỳ" mờ. Quá 30 giây thì hệ thống hủy toàn bộ, kỳ giữ Đang mở, hiện "Khóa kỳ chưa xong, chưa có gì thay đổi. Hãy thử lại". |
| 12 | Lỗi bất ngờ của hệ thống theo FIN-01 mục 6, dòng 14: hiện mã tra cứu, dữ liệu không đổi. |
| 13 | Hỏi lại mật khẩu (FIN-01 QT-03b) trước các việc: mở lại kỳ, Tổng giám đốc xác nhận thay đổi ở QT-83, bỏ Khóa ghi sổ của tài khoản, đổi mức kiểm soát lập tay. Nhập sai hoặc bấm "Đóng" ở hộp hỏi lại thì không làm việc đó. |
| 14 | Người không có quyền mà gọi thẳng một chức năng ghi: hệ thống không đổi gì, hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" và ghi một dòng nhật ký truy cập loại Bị từ chối (FIN-01 mục 6, dòng 11). Ví dụ: người không có quyền Khóa kỳ gọi thẳng việc khóa kỳ. |
