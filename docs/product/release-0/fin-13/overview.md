# FIN-13 Bút toán và sổ cái: bối cảnh và tổng quan

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

Tài liệu này đặc tả chức năng **Bút toán** và **sổ cái** của Finny. Đây là nơi mọi **nghiệp vụ** kế toán được ghi thành bút toán **Nợ**, **Có**. Bút toán được cấp số, cập nhật **số dư** và hiện trên **sổ kế toán**. Ở Release 0 chỉ có một nguồn bút toán: bút toán kế toán lập thủ công. Từ Release 1, phiếu, hóa đơn, bảng lương và các **chứng từ** khác đều **ghi sổ** qua **phân hệ** này. Vì vậy các quy tắc chung cho mọi bút toán được định nghĩa tại đây. Đó là **cân đối Nợ Có**, kỳ đang mở, **số chứng từ**, **tệp đính kèm**, không xóa, và sửa sau khi ghi sổ thì có lý do và có nhật ký.

**Ngày:** 11/12/2026 · **Phiên bản:** v1.39 (Dọn lớp 1 ngày 11/12/2026: QT-73 a đủ bảy tài khoản lưỡng tính theo FIN-02 QT-26 a, QT-14a e và QT-14b dẫn FIN-02 QT-07, QT-38, QT-39 d, QT-40 b, QT-64, QT-11 e nhãn Thiếu tệp khi đổi Cần đính kèm theo FIN-02 QT-46 e) · v1.38 (Sửa lỗi chéo lớp 9 vòng 2 ngày 11/12/2026: hủy bút toán đã xuất MISA gắn nhãn Cần xuất lại QT-28 f, câu thiếu tỷ giá 4.2 ngoại lệ 5b và 4.4 ngoại lệ 6g, dãy số đã đóng sang mục Danh mục của báo cáo ngoại lệ QT-71 b) · v1.37 (Sửa lỗi chéo lớp 9 ngày 11/12/2026: quyền nút Xuất sang MISA, bảy ô quyền, ngoại lệ xuất MISA, nhập bù, mức Chặn, bỏ ghép hóa đơn) · **Release:** 0 · **Đối tượng đọc:** BA, QC, dev, kế toán trưởng

**Trong phạm vi:**

- **Sổ Nhật ký chung**: một màn duy nhất để xem, lọc, tìm, mở chi tiết bút toán, xem **bảng kê bút toán đã hủy** và xuất sang MISA. Màn này thay màn liệt kê bút toán trước đây.
- Gắn **chỉ tiêu lưu chuyển tiền** cho từng **dòng tiền** khi ghi sổ. Kế toán xem, sửa chỉ tiêu trước khi khóa kỳ, có danh sách dòng tiền Chưa phân loại.
- Lập, sửa, xóa bút toán nháp; **gợi ý định khoản**.
- Ghi sổ, cấp **số bút toán** và cấp số chứng từ theo **quy tắc đánh số chứng từ**.
- Tự lập **Phiếu kế toán** cho bút toán không có chứng từ bên ngoài.
- Sửa bút toán đã ghi sổ thẳng trên phiếu gốc khi kỳ chưa khóa, bắt buộc có lý do, nhật ký giữ bản trước và bản sau. Ghi đảo chỉ khi quy định bắt buộc phải đảo. Hủy bút toán.
- Sổ cái, **sổ chi tiết**; **bảng cân đối số phát sinh** và **số dư theo đối tượng**, có nút "Xuất Excel" theo bộ lọc đang chọn (QT-38).
- **Truy vết** từ số dư tới bút toán và tệp chứng từ.
- Sửa **sai sót** của năm đã phát hành **báo cáo tài chính**.
- Kiểm soát **bút toán lập tay** vào **tài khoản nhạy cảm**: cần có tệp đính kèm. Thiếu tệp thì vẫn ghi sổ, bút toán hiện nhãn "Thiếu tệp", lọc được ở Sổ Nhật ký chung và có dòng trong báo cáo ngoại lệ hằng tháng (QT-11, QT-68).
- **Nhập bảng lương nhập bù từ Excel**: nhập lương từng nhân viên của các tháng từ kỳ đầu tiên (ví dụ 07/2025) tới hết 2026 bằng tệp Excel phiếu lương, hệ thống sinh bút toán theo từng nhân viên, kế toán kiểm rồi ghi sổ (4.16, QT-82).
- **Đối soát số dư** và so mã kiểm tra hằng đêm; thủ tục **tính lại số dư từ sổ**.
- Các sự kiện của FIN-13 FIN_But toan va so cai phát sinh **thông báo kiểm soát** và mục trong **báo cáo ngoại lệ hằng tháng**.

**Ngoài phạm vi (mô tả ở …):**

- Phân quyền, **vai trò**, **ma trận quyền**, người nhận thông báo, khai báo **kế toán trưởng** của **pháp nhân** (FIN-01 FIN_Quan tri va phan quyen).
- **Hệ thống tài khoản**, **kỳ kế toán**, khóa và **mở lại kỳ**, **loại chứng từ** và quy định đính kèm (FIN-02 FIN_Danh muc ke toan).
- Màn hình thiết lập quy tắc đánh số chứng từ, **nghiệp vụ mẫu**, **nguồn tiền** (FIN-02).
- **Tỷ giá** và danh sách ngân hàng lấy tỷ giá (FIN-02).
- **Lựa chọn chính sách kế toán**, **tham số kiểm soát**, **mức kiểm soát lập tay** của tài khoản (FIN-02).
- Danh bạ **đối tác** và **gộp đối tác** (FIN-03 FIN_Danh ba doi tac).
- Gửi thông báo qua Lark và email (FIN-04 FIN_Ket noi he thong).
- Lưu tệp đính kèm, **nhật ký truy cập**, màn hình **xác nhận của Tổng giám đốc** và báo cáo ngoại lệ hằng tháng (FIN-21 FIN_Nhat ky va kiem toan).
- Bút toán sinh từ phiếu, thu chi, hóa đơn, lương, tài sản, từ Release 1 trở đi. Các phân hệ này là FIN-05 FIN_He thong phieu, FIN-06 FIN_Quy trinh duyet, FIN-10 FIN_Ngan quy va nguon tien. Ngoài ra còn FIN-08 FIN_Chi phi va phai tra, FIN-09 FIN_Doanh thu va phai thu. Cuối cùng là FIN-07 FIN_Luong, FIN-11 FIN_Tai san va cong cu dung cu.
- Sổ quỹ, sổ tiền gửi ngân hàng và đối chiếu sao kê ngân hàng (FIN-10, FIN-19 FIN_Chot ky).
- **Chốt kỳ** và bút toán **kết chuyển** (FIN-19).
- Lập **version MISA** của sổ và chuyển sổ sang MISA (FIN-20 FIN_Chuyen so MISA, Release 3).
- **Báo cáo tài chính**, kể cả **báo cáo lưu chuyển tiền tệ** riêng và hợp nhất (FIN-14 FIN_Bao cao tai chinh va hop nhat).
- **Bảng nối chỉ tiêu lưu chuyển tiền** và cảnh báo dòng tiền Chưa phân loại khi khóa kỳ (FIN-02).
- Số dư đầu kỳ và số dư chi tiết đầu kỳ (tạm ứng, công nợ, lương, tài sản): đã bỏ theo quyết định họp 10/12/2026. Kỳ đầu tiên là tháng công ty có phát sinh đầu tiên (ví dụ 07/2025), số dư đầu kỳ bằng 0, chứng từ từ kỳ đầu tiên tới hết 2026 nhập bù. Hợp đồng đang chạy nhập ở FIN-22 FIN_Mua hang, hợp đồng lao động nhập ở FIN-07. Lương nhập bù của các tháng này nhập ở FIN-13 (4.16); FIN-07 Release 3 chỉ tính lương từ 01/2027 và không nhập lại các tháng đã nhập ở đây.
- Hai phép so của đối soát số dư: với chứng từ công nợ và với giao dịch tiền. Hai phép so có khi phân hệ tương ứng phát hành; phép so tiền có từ Release 1.
- Chặn bút toán lập tay vào **tài khoản** 111, 112, 113: từ Release 1, khi tiền chỉ ghi sổ qua phiếu thu chi.
- Xuất Excel của Sổ Nhật ký chung và của bảng kê bút toán đã hủy ra tệp thường. Xuất Sổ Nhật ký chung sang MISA làm ngay ở màn Sổ Nhật ký chung (4.7), không còn use case riêng ở FIN-02 (quyết định họp 10/12/2026). In sổ và Xuất Excel của sổ cái, sổ chi tiết, bảng cân đối số phát sinh, số dư theo đối tượng có ngay ở Release 0, theo ô Xem (4.7, 4.8; quyết định 10/12/2026).
- Nhập bút toán bất kỳ từ Excel. Lý do: dễ đi vòng qua kiểm tra tài khoản nhạy cảm và nhãn Thiếu tệp (QT-68). Ngoại lệ duy nhất là nhập bảng lương nhập bù ở 4.16, có mẫu tệp và bảng nối tài khoản cố định.
- Ghi sổ nhiều bút toán một lần. Lý do: mỗi bút toán phải qua đủ kiểm tra ở 4.4 và có thông báo kiểm soát riêng. Ngoại lệ duy nhất là ghi sổ một lần nhập bảng lương nhập bù ở 4.16; mỗi bút toán của lần nhập vẫn qua đủ kiểm tra ở 4.4.

## 1. Bối cảnh và thuật ngữ

Hoàn Long (công ty mẹ) và Mindra (công ty con) mỗi công ty có một bộ sổ riêng trên Finny. Mỗi bộ sổ có hai version:

- **Version gốc** ghi theo Thông tư 99. Đây là sổ trên Finny và là nội dung của tài liệu này.
- **Version MISA** theo Thông tư 133 là bản cuối đẩy sang MISA, làm ở Release 3 (FIN-20 FIN_Chuyen so MISA).

Release 0 chỉ có version gốc.

Kế toán trưởng là người làm kế toán duy nhất của cả hai công ty. Người này giữ cả **vai trò** Kế toán và **Kế toán trưởng** ở mỗi công ty; hai công ty chưa có thủ quỹ. Người giữ vai trò Tổng giám đốc là Tổng giám đốc Hoàn Long ở Hoàn Long và Giám đốc Mindra ở Mindra. Người trong ví dụ là người thật, ghi theo chức vụ (FIN-01 QT-47).

Ban lãnh đạo cần số liệu tức thời. Vì vậy Finny cập nhật **số dư** **ngay khi ghi sổ**, không chờ tính lại cuối kỳ. Mỗi đêm Finny tự **đối soát số dư** với sổ để phát hiện sai lệch.

Luật Kế toán không cho làm mất dấu vết số liệu đã ghi. Vì vậy **bút toán** đã **ghi sổ** không xóa. Kỳ chưa khóa thì kế toán sửa thẳng bút toán đã ghi sổ, kể cả sai số tiền, bắt buộc ghi lý do; nhật ký giữ bản trước và bản sau. Ghi đảo chỉ dùng khi quy định bắt buộc phải đảo. Kỳ đã khóa thì phải mở lại kỳ trước.

Bút toán nào cũng phải có **chứng từ**. Bút toán không có chứng từ bên ngoài thì hệ thống tự lập **Phiếu kế toán**.

Kỳ đầu tiên dùng Finny là tháng công ty có phát sinh đầu tiên (ví dụ 07/2025) và số dư đầu kỳ của kỳ đó bằng 0, vì chứng từ từ kỳ đầu tiên tới hết 2026 nhập bù vào Finny; từ 01/01/2027 dùng hằng ngày. Từ năm sau, hệ thống tự chuyển số dư khi khóa kỳ cuối năm.

Vì một người vừa lập vừa ghi sổ, Finny gửi Tổng giám đốc **thông báo kiểm soát** ngay khi có việc nhạy cảm. Việc nhạy cảm gồm: đảo, sổ bị lệch. Sửa bút toán đã ghi sổ và hủy chỉ ghi lý do và nhật ký, không gửi tin. Mỗi tháng Finny lập báo cáo ngoại lệ để Tổng giám đốc rà lại.

| Thuật ngữ | Nghĩa |
| --- | --- |
| **Tài khoản chi tiết nhất** | Tài khoản không còn tài khoản con bên dưới. Chỉ loại này được chọn trên dòng bút toán và có số dư riêng. Ví dụ: 112 có hai tài khoản con 1121 và 1122 thì chỉ chọn được 1121 hoặc 1122, không chọn được 112. Ngoại lệ duy nhất là tài khoản 4111 (vốn góp của chủ sở hữu): được ghi thẳng dù có tài khoản con 41111, 41112 (QT-14b). |
| **Nợ** | Bên trái của một tài khoản; ghi số tiền vào bên này gọi là ghi Nợ. Tiếng Anh: debit. Ghi Nợ làm tăng tài khoản tiền, tài sản, chi phí. Ghi Nợ làm giảm tài khoản nợ phải trả, vốn, doanh thu. Chữ Nợ ở đây không có nghĩa là mắc nợ. Ví dụ: Mindra thu 10.000.000 đ tiền mặt thì ghi Nợ tài khoản 111 10.000.000 đ. |
| **Có** | Bên phải của một tài khoản; ghi số tiền vào bên này gọi là ghi Có. Tiếng Anh: credit. Ghi Có làm giảm tài khoản tiền, tài sản, chi phí. Ghi Có làm tăng tài khoản nợ phải trả, vốn, doanh thu. Chữ Có ở đây không có nghĩa là đang có. Ví dụ: Mindra chi 4.000.000 đ tiền mặt thì ghi Có tài khoản 111 4.000.000 đ. |
| **Cân đối Nợ Có** | Tổng số tiền ghi Nợ bằng tổng số tiền ghi Có trong cùng một bút toán. Đây là điều kiện bắt buộc của mọi bút toán. Ví dụ: bút toán có tổng Nợ 33.000.000 đ, tổng Có 30.000.000 đ là chưa cân đối, lệch 3.000.000 đ. |
| **Tài khoản đối ứng** | Tài khoản nằm ở bên còn lại của cùng một bút toán, cho biết tiền đi từ đâu tới đâu. Finny tự xác định và lưu trên từng dòng bút toán để hiện ở sổ cái (QT-16). Ví dụ: bút toán Nợ 331, Có 112 20.000.000 đ. Trên sổ cái 331, tài khoản đối ứng là 112. Trên sổ cái 112, tài khoản đối ứng là 331. |
| **Diễn giải** | Câu mô tả ngắn nội dung nghiệp vụ của bút toán hoặc của một dòng. Finny còn dùng diễn giải để tìm gợi ý định khoản. Ví dụ: "Thuê văn phòng tháng 1". |
| **Ngày hạch toán** | Ngày bút toán được tính vào sổ kế toán, quyết định bút toán thuộc kỳ nào. Ngày này có thể khác ngày chứng từ và khác ngày thực tế bấm ghi sổ. Ví dụ: hóa đơn ngày 31/01/2027 nhưng Kế toán trưởng ghi với ngày hạch toán 02/02/2027 thì bút toán thuộc kỳ 02/2027. |
| **Ngày chứng từ** | Ngày lập ghi trên chứng từ, có thể khác ngày hạch toán. Finny dùng ngày này để chọn những thứ đang hiệu lực: mức thuế, mức bảo hiểm, quy tắc đánh số, ngân hàng lấy tỷ giá. Riêng việc xét kỳ đã khóa thì dùng ngày hạch toán. Ví dụ: chứng từ lập ngày 10/01/2027, Kế toán trưởng ghi với ngày hạch toán 12/01/2027. Ngày chứng từ vẫn là 10/01/2027. |
| **Số chứng từ** | Số hiệu của chứng từ kế toán của bút toán. Hệ thống cấp số theo quy tắc đánh số chứng từ của pháp nhân và loại chứng từ đó. Số hệ thống cấp không trùng và tăng liên tục trong mỗi chu kỳ đánh số. Người dùng vẫn gõ được số riêng (QT-10). Ví dụ: PC-2027-00012 là phiếu chi thứ 12 của Hoàn Long trong năm 2027. |
| **Số tự gõ** | Số chứng từ người dùng tự gõ vào ô số chứng từ của bút toán lập tay. Số này khác với số dự kiến hệ thống điền sẵn. Số này thường là số của chứng từ bên ngoài. Số tự gõ giữ nguyên khi ghi sổ và không làm dãy số tăng. Hệ thống chặn số tự gõ khi thỏa cả hai điều: trông giống số của dãy, và lớn hơn số hệ thống đã cấp gần nhất. Lý do: sau này hệ thống cấp số sẽ không bị trùng (QT-10 h, i). Ví dụ: UNC-0125 là số tự gõ hợp lệ. PKT-2027-00020 bị chặn khi dãy mới cấp tới PKT-2027-00012. |
| **Đánh lại số** | Số thứ tự quay về số bắt đầu khi sang một chu kỳ mới (năm mới hoặc tháng mới). Có ba chu kỳ: theo năm, theo tháng, không đánh lại. Ví dụ: Phiếu chi đánh lại theo năm thì phiếu cuối năm 2026 là PC-2026-0153, phiếu đầu năm 2027 là PC-2027-0001. Nếu chọn không đánh lại thì số chạy nối tiếp qua các năm: sau PC-000153 là PC-000154, dù đã sang năm mới. |
| **Đối tượng** | Đối tác (FIN-03 FIN_Danh ba doi tac) hoặc nhân viên (FIN-01 FIN_Quan tri va phan quyen) gắn trên dòng bút toán. Đối tượng cho biết khoản tiền đó là của ai. Còn gọi là đối tượng công nợ. Đối tượng bắt buộc với các tài khoản theo dõi khoản phải thu, phải trả, tạm ứng, ký quỹ, vốn góp (QT-12). Ví dụ: dòng Có 331 33.000.000 đ gắn đối tượng DT00150 Công ty CP Tòa nhà Sông Hồng. |
| **Loại tỷ giá** | Cho biết tỷ giá trên một dòng ngoại tệ lấy theo cách nào. Có bốn loại: Thực tế; Ghi sổ; Ứng trước (tỷ giá tại ngày đã nhận hoặc trả tiền trước); Hợp đồng (tỷ giá thỏa thuận trong hợp đồng). Dòng nào dùng loại nào theo QT-15. Ví dụ: dòng Nợ 112 khi thu 1.000 USD dùng loại tỷ giá Thực tế. |
| **Tỷ giá thực tế** | Tỷ giá mua bán ngoại tệ tại ngày nghiệp vụ xảy ra. Còn gọi là tỷ giá giao dịch thực tế. Ví dụ: ngày 12/01/2027 Mindra thu 1.000 USD, tỷ giá ngày đó là 25.400 thì ghi sổ 25.400.000 đ. |
| **Số phát sinh** | Tổng số tiền ghi vào một tài khoản trong một kỳ, tính riêng từng bên. Tổng ghi bên Nợ gọi là phát sinh Nợ, tổng ghi bên Có gọi là phát sinh Có. Ví dụ: kỳ 01/2027 tài khoản 331 của Mindra được ghi Nợ 25.000.000 đ và ghi Có 35.200.000 đ. Phát sinh Nợ là 25.000.000 đ, phát sinh Có là 35.200.000 đ. |
| **Dư Nợ** | Số dư nằm ở bên Nợ, khi tổng ghi Nợ lớn hơn tổng ghi Có. Thường gặp ở tài khoản tiền, tài sản và chi phí. Ví dụ: tài khoản 112 của Mindra dư Nợ 800.000.000 đ nghĩa là Mindra đang có 800.000.000 đ trong ngân hàng. |
| **Dư Có** | Số dư nằm ở bên Có, khi tổng ghi Có lớn hơn tổng ghi Nợ. Thường gặp ở tài khoản nợ phải trả và vốn chủ sở hữu. Ví dụ: tài khoản 331 của Mindra dư Có 120.000.000 đ nghĩa là Mindra còn nợ nhà cung cấp 120.000.000 đ. |
| **Số dư cuối kỳ** | Số dư của tài khoản tại lúc kết thúc một kỳ, tính từ số dư đầu kỳ và số phát sinh trong kỳ. Ví dụ: tài khoản 331 dư Có đầu kỳ 120.000.000 đ, phát sinh Nợ 25.000.000 đ, phát sinh Có 35.200.000 đ. Số dư cuối kỳ = 120.000.000 − 25.000.000 + 35.200.000 = dư Có 130.200.000 đ. |
| **Bút toán lập tay** | Bút toán do người dùng tự nhập từng dòng, không sinh ra từ chứng từ nguồn nào. Còn gọi là bút toán thủ công; tiếng Anh: manual journal entry. Ví dụ: Kế toán trưởng tự nhập bút toán thuê văn phòng của Mindra Nợ 6427, Nợ 133, Có 331. |
| **Chứng từ nguồn** | Bản ghi trên Finny sinh ra bút toán, như phiếu chi, hóa đơn, bảng lương, lần chạy khấu hao. Chứng từ nguồn không phải giấy tờ bên ngoài; giấy tờ bên ngoài là chứng từ gốc. Bút toán lập tay không có chứng từ nguồn; Release 0 chưa có chứng từ nguồn nào. Ví dụ: phiếu chi PC-2027-00012 là chứng từ nguồn của bút toán ghi sổ từ phiếu đó (từ Release 1). |
| **Lượt ghi sổ** | Một lần ghi sổ đã định sẵn của một chứng từ nguồn; mỗi lượt chỉ sinh một bút toán. Tiếng Anh: posting event. Lượt ghi sổ là tên của sự kiện kế toán, không phải số đếm lần bấm. Đa số chứng từ nguồn có một lượt; bảng lương, lần chốt kỳ có nhiều lượt. Ví dụ: phiếu chi có một lượt ghi sổ, nên bấm ghi sổ hai lần cũng chỉ có một bút toán. |
| **Ghi sổ** | Thao tác đưa một bút toán nháp chính thức vào sổ kế toán. Khi ghi sổ, hệ thống cấp số bút toán, cập nhật số dư và khóa nội dung. Từ lúc đó bút toán không xóa; muốn sửa sai thì sửa thẳng khi kỳ chưa khóa (QT-19). Ghi sổ là một hành động trong ma trận quyền, chỉ có ở hàng FIN-13 FIN_But toan va so cai. Hành động này chỉ bật được cho vai trò Kế toán, Kế toán trưởng (FIN-01 QT-31.2). Ví dụ: Kế toán trưởng ghi sổ bút toán thuê văn phòng 33.000.000 đồng của Hoàn Long. Bút toán nhận số BT-2027-00001 và số dư tài khoản 331 tăng 33.000.000 đồng. Tiếng Anh: post. |
| **Số bút toán** | Số thứ tự hệ thống cấp cho bút toán khi ghi sổ lần đầu. Số này liên tục trong năm của từng pháp nhân, không bỏ số, không cấp lại (QT-08). Số bút toán khác với số chứng từ là số của giấy tờ làm căn cứ. Ví dụ: bút toán thứ 15 của Mindra năm 2027 có số bút toán BT-2027-00015 và số chứng từ PC-2027-00012. |
| **Trạng thái bút toán** | Cho biết bút toán đang ở bước nào: Nháp, Đã ghi sổ, Đã bị đảo, Đã hủy. Chỉ bút toán Đã ghi sổ và Đã bị đảo được tính vào sổ và số dư. Bút toán Đã bị đảo chỉ có khi quy định bắt buộc phải đảo (QT-21). |
| **Loại bút toán** | Phân loại do hệ thống tự ghi theo cách bút toán sinh ra. Có bốn loại: Thông thường, Đảo, Kết chuyển, Hệ thống tự sinh. Ví dụ: bút toán lập tay có loại Thông thường. |
| **Sửa thẳng** | Cách sửa bút toán ghi sai: sửa trực tiếp trên phiếu gốc khi kỳ chưa khóa, kể cả bút toán Đã ghi sổ và sai số tiền. Bắt buộc ghi lý do. Nhật ký giữ bản trước và bản sau. Không lập bút toán đảo hay bút toán chênh lệch để sửa lỗi nhập. Ví dụ: BT-2027-00002 ghi 20.000.000 đ, số đúng là 25.000.000 đ; kỳ 01/2027 chưa khóa nên Kế toán trưởng sửa thẳng hai dòng thành 25.000.000 đ, lý do "Nhập sai số tiền ủy nhiệm chi". |
| **Bút toán gốc** | Bút toán đã ghi sổ bị sai, là bút toán mà bút toán đảo trỏ về. Ví dụ: BT-2027-00010 là bút toán gốc của bút toán đảo BT-2027-00011. |
| **Bút toán đảo** | Bút toán mới ghi ngược toàn bộ một bút toán đã ghi sổ để triệt tiêu nó. Chỉ dùng khi quy định bắt buộc phải đảo (QT-21), không dùng để sửa lỗi nhập. Tài khoản và số tiền giữ nguyên, bên Nợ và bên Có đổi chỗ cho nhau. Ví dụ: doanh thu đã ghi nhận và xuất hóa đơn rồi không còn được ghi nhận, bút toán gốc Nợ 131, Có 511 10.000.000 đ thì bút toán đảo là Nợ 511, Có 131 10.000.000 đ. Tiếng Anh: reversing entry. |
| **Hủy bút toán** | Chấm dứt hiệu lực của một bút toán đã ghi sổ, ngay trên phiếu gốc khi kỳ chưa khóa (QT-28). Bút toán chuyển sang trạng thái Đã hủy, giữ nguyên số và các dòng nhưng không thể hiện trên sổ. Bút toán đã hủy không khôi phục được. Tiếng Anh: void. Ví dụ: bút toán BT-2027-00003 ghi trùng một khoản chi 4.000.000 đ. Kế toán hủy kèm lý do; số BT-2027-00003 không cấp lại cho bút toán khác. |
| **Bảng kê bút toán đã hủy** | Danh sách mọi bút toán Đã hủy của một pháp nhân. Mỗi dòng ghi số bút toán, người hủy, thời điểm hủy và lý do. Bảng này cho thấy vì sao dãy số bút toán trên sổ có số bị thiếu. Ví dụ: Sổ Nhật ký chung nhảy từ BT-2027-00002 sang BT-2027-00004. Bảng kê có dòng BT-2027-00003, lý do "Ghi trùng khoản chi". |
| **Bản chụp** | Bản sao nguyên trạng nội dung bút toán tại một thời điểm. Hệ thống lưu bản trước khi nội dung bị sửa, để sau này tra cứu. Tiếng Anh: snapshot. Ví dụ: bản chụp của BT-2027-00002 trước khi sửa cho thấy số tiền cũ là 20.000.000 đ. |
| **Mã kiểm tra bút toán** | Chuỗi 64 ký tự hệ thống tính ra từ mọi thông tin của bút toán và các dòng của nó. Thông tin tính mã gồm cả số bút toán, người lập, người ghi sổ và thời điểm ghi sổ. Thông tin đổi dù một ký tự thì mã cũng đổi. Tiếng Anh: hash. Finny lưu mã này mỗi lần ghi sổ. Mỗi đêm Finny tính lại để so, nhằm phát hiện bút toán bị sửa trái phép. Mã không tính trên hai thứ: trạng thái bút toán, và dấu vết cập nhật (người sửa cuối, thời điểm sửa cuối). Việc đảo chỉ đổi trạng thái bút toán gốc từ Đã ghi sổ sang Đã bị đảo. Vì vậy việc đảo không làm đổi mã kiểm tra của bút toán gốc. Việc đảo cũng không làm đổi mã kiểm tra sổ của kỳ đã khóa (QT-31). <br>Ví dụ: BT-2027-00002 ghi 20.000.000 đ có mã bắt đầu bằng 9f2c…. Kế toán sửa thẳng thành 25.000.000 đ. Mã mới là 41ab…; mã cũ lưu cùng bản trước trong lịch sử sửa. |
| **Nhảy số bút toán** | Số bút toán trong một năm không liên tục, thiếu một số ở giữa. Trên Finny bút toán đã có số không xóa được, kể cả khi hủy vẫn giữ số, nên nhảy số nghĩa là có người xóa bút toán ngoài Finny. Mỗi đêm hệ thống kiểm tra; thấy nhảy số thì mở sự cố sửa dữ liệu (QT-31). Tiếng Anh: sequence gap. Ví dụ: Mindra có BT-2027-00031 và BT-2027-00033 nhưng không có BT-2027-00032. |
| **Mã kiểm tra sổ của kỳ** | Một mã kiểm tra tính khi khóa kỳ. Hệ thống tính mã nối tiếp mọi bút toán đã có số của kỳ, theo thứ tự số bút toán, cùng với mã kiểm tra sổ của kỳ liền trước. Mỗi loại bút toán góp vào mã như sau:<br>- Đã ghi sổ và Đã bị đảo: góp số bút toán và mã kiểm tra bút toán. <br>- Đã hủy: góp số bút toán kèm dấu đã hủy. <br>- Nháp chưa có số: không tính. <br>Mỗi lần khóa kỳ, mã này được gửi cho Tổng giám đốc trong thông báo kiểm soát để có một bản lưu bên ngoài. Mỗi đêm hệ thống tính lại mã để so. Sửa trái phép bất kỳ bút toán nào của kỳ đã khóa hoặc của kỳ trước đó đều làm mã này không còn khớp. Đảo một bút toán của kỳ đã khóa thì mã này không đổi. Lý do: bút toán gốc chỉ đổi trạng thái, còn bút toán đảo ghi vào kỳ đang mở. Sửa thẳng một bút toán của kỳ đã khóa thì phải mở lại kỳ, nên mã được tính lại khi khóa lại. Ví dụ: khi khóa kỳ 01/2027 của Mindra, hệ thống tính mã nối ba bút toán BT-2027-00001 đến BT-2027-00003. Hệ thống lưu một mã cho kỳ 01/2027. Khi khóa kỳ 02/2027, mã của kỳ 02 được tính có gồm mã của kỳ 01. |
| **Sổ cái** | Sổ của từng tài khoản, gồm số dư đầu kỳ, từng dòng phát sinh kèm tài khoản đối ứng và số dư cuối kỳ (mẫu S03b-DN). Tiếng Anh: general ledger. Ví dụ: sổ cái tài khoản 331 kỳ 01/2027 của Mindra cho thấy dư Có đầu kỳ 120.000.000 đ. Sổ cái tiếp theo liệt kê các lần ghi Nợ, ghi Có trong tháng và dư Có cuối kỳ 130.200.000 đ. |
| **Sổ chi tiết** | Sổ cái của một tài khoản nhưng chỉ lấy một phần dòng. Đó là các dòng thuộc một đối tượng, phòng ban, dự án, hạng mục chi phí hoặc nguồn tiền. Còn gọi là sổ kế toán chi tiết. Ví dụ: sổ chi tiết tài khoản 331 theo đối tác Minh An tại Hoàn Long tháng 01/2027. Sổ này liệt kê 4 hóa đơn mua, tổng 44.000.000 đ. |
| **Số dư theo đối tượng** | Số dư của một tài khoản chia theo từng đối tác hoặc nhân viên. Tổng các đối tượng bằng số dư của tài khoản. Ví dụ: tài khoản 331 dư Có 130.200.000 đ gồm Minh An 95.000.000 đ và Sông Hồng 35.200.000 đ. |
| **Truy vết** | Đi ngược từ một con số tổng hợp về các bút toán và chứng từ đã tạo ra nó. Người dùng bấm lần lượt trên màn hình. Tiếng Anh: drill-down. Ví dụ:<br>1. Bấm vào dư Có 130.200.000 đ của tài khoản 331 trên bảng cân đối số phát sinh để mở sổ cái 331. <br>2. Lọc theo đối tác Sông Hồng để có sổ chi tiết. <br>3. Bấm dòng của bút toán BT-2027-00001. <br>4. Bấm tệp hợp đồng thuê. |
| **Gợi ý định khoản** | Danh sách cặp tài khoản Nợ, Có hệ thống đề xuất khi lập bút toán. Gợi ý lấy từ lịch sử ghi sổ của pháp nhân và từ nghiệp vụ mẫu. Ví dụ: gõ diễn giải "Thuê văn phòng tháng 2" thì hệ thống gợi ý Nợ 6427, Có 331. |
| **Lượt đối soát** | Một lần chạy đối soát số dư cho một pháp nhân. Trạng thái: Đang chạy, Xong, Lỗi. Ví dụ: lượt đêm 25/01/2027 của Mindra chạy từ 23:00 đến 23:05, trạng thái Xong, 0 dòng lệch. |
| **Dòng chênh lệch** | Một số dư bị lệch mà lượt đối soát tìm ra. Dòng ghi rõ kỳ, tài khoản, đối tượng, số dư đang lưu, số dư tính lại. Trạng thái: Chưa xử lý, Đã xử lý. Theo QT-58, dòng chuyển sang Đã xử lý khi có một trong ba việc:<br>- Người có quyền Xác nhận chênh lệch đánh dấu, kèm ghi chú xử lý. <br>- Người có quyền đó chạy **tính lại số dư từ sổ**. <br>- Lượt sau không còn lệch ở cùng kỳ, tài khoản, đối tượng: hệ thống tự đóng. <br>Ví dụ: dòng lệch 200.000 đ của tài khoản 331 kỳ 01/2027. |
| **Tính lại số dư từ sổ** | Thủ tục kế toán trưởng chạy khi đối soát số dư báo lệch do lỗi hệ thống. Hệ thống tính lại số dư đang lưu của mọi kỳ, kể cả kỳ đã khóa, từ các dòng bút toán trên sổ. Thủ tục không sửa bút toán nào, nên không phải mở lại kỳ (QT-76). Ví dụ: số dư đang lưu của 331 là 130.200.000 đ, các dòng bút toán cộng lại 130.000.000 đ. Sau thủ tục, số dư đang lưu thành 130.000.000 đ. |
| **Chốt kỳ** | Chuỗi việc kế toán làm vào cuối kỳ để ra số liệu cuối cùng của kỳ. Chuỗi gồm: kiểm tra, đối chiếu, lập bút toán kết chuyển rồi khóa kỳ. Làm ở FIN-19 FIN_Chot ky, Release 0 chưa có. |
| **Sai sót trọng yếu** | Sai sót của năm trước đủ lớn để làm người đọc báo cáo tài chính hiểu sai, theo VAS 29. Kế toán trưởng quyết định sai sót nào là trọng yếu. Sai sót trọng yếu của năm đã phát hành báo cáo tài chính điều chỉnh qua tài khoản 4211. Tài khoản 4211 là lợi nhuận sau thuế chưa phân phối lũy kế đến cuối năm trước. Sai sót này không điều chỉnh qua doanh thu, chi phí của năm phát hiện (QT-24.2). Ví dụ: năm 2028 phát hiện năm 2027 ghi thiếu 50.000.000 đ chi phí thuê văn phòng. Kế toán ghi Nợ 4211, Có 331 (từ Release 2 ghi bằng chứng từ điều chỉnh của FIN-08 FIN_Chi phi va phai tra, QT-24.2 f). |
| **Ô quyền** | Một ô của ma trận quyền, là giao của một vai trò với một hành động trên một phân hệ. Ô bật thì vai trò đó được làm việc đó. Quản trị viên tại Hoàn Long bật, tắt ô ở FIN-01. Ngoại lệ là các **khóa cứng** ở Bảng khóa cứng FIN-01 (FIN-01 Bảng 3.1a). Ví dụ: ô Ghi sổ trên FIN-13 nạp sẵn bật cho cả vai trò Kế toán và Kế toán trưởng, tắt cho vai trò Quản lý. |
| **Quyền Xác nhận chênh lệch** | Quyền xử lý **dòng chênh lệch** của đối soát số dư. Người có quyền đánh dấu đã xử lý kèm ghi chú, hoặc chạy tính lại số dư từ sổ (FIN-01 QT-41). Ô này trên FIN-13 nạp sẵn bật cho vai trò Kế toán trưởng. Ví dụ: lượt đối soát báo tài khoản 331 lệch 200.000 đ. Kế toán trưởng tìm ra nguyên nhân là lỗi hệ thống và chạy tính lại số dư từ sổ; dòng lệch được đóng. |
| **Version gốc, version MISA** | Hai bản của cùng một bộ sổ. Version gốc là sổ ghi trên Finny theo Thông tư 99, gồm mọi bút toán của tài liệu này. Version MISA là bản chuyển từ version gốc sang hệ thống tài khoản Thông tư 133 để đẩy sang MISA. Version MISA làm ở FIN-20 (Release 3). Ví dụ: bút toán BT-2027-00001 ở version gốc ghi Nợ 6427; bản version MISA của nó ghi Nợ 6422 theo tài khoản MISA. |
| **Tài khoản nhạy cảm** | Tài khoản được đặt mức Nhạy cảm ở FIN-02 FIN_Danh muc ke toan, vì bút toán lập tay ghi vào dễ bị dùng để che sai phạm. Bút toán lập tay có dòng vào tài khoản này chịu hai điều (QT-68):<br>- Cần có tệp đính kèm. Thiếu tệp thì vẫn ghi sổ được, bút toán hiện nhãn "Thiếu tệp". <br>- Được liệt kê trong báo cáo ngoại lệ. <br>Danh sách nạp sẵn gồm 111, 112, 113, 131, 138, 141, 331, 333, 334, 338, 341, 411, 421, 511, 515, 711, 811 và các tài khoản con. Ví dụ: Kế toán trưởng ghi bút toán lập tay Nợ 331, Có 112 25.000.000 đ cho Mindra. Giám đốc Mindra nhận thông báo kiểm soát. |
| **Thiếu tệp** | Nhãn hiện trên bút toán thiếu tệp đính kèm mà quy định yêu cầu: loại chứng từ "Cần đính kèm tệp gốc" (QT-11), bút toán lập tay vào tài khoản nhạy cảm (QT-68), bút toán dùng tỷ giá hợp đồng (QT-70). Nhãn không chặn việc nộp, ghi sổ hay sửa. Nhãn mất khi đã gắn tệp. Bút toán thiếu tệp lọc được ở Sổ Nhật ký chung và có dòng trong báo cáo ngoại lệ hằng tháng (QT-71 b). Hệ thống không có ô "lý do thiếu tệp" riêng. Ví dụ: BT-2027-00001 ghi sổ khi chưa gắn hợp đồng thuê, hiện nhãn "Thiếu tệp" cho tới khi kế toán gắn tệp. |
| **Đóng dãy số** | Việc hệ thống ngừng cấp số của một dãy số chứng từ khi kỳ cuối của chu kỳ đánh số bị khóa. Số cuối của dãy được ghi lại và liệt kê trong báo cáo ngoại lệ. Mở lại kỳ thì dãy mở lại (QT-10). Ví dụ: khóa kỳ 12/2027 thì dãy Phiếu kế toán năm 2027 của Mindra đóng ở số cuối PKT-2027-00153. |
| **Xác nhận chênh lệch** | Hành động trong ma trận quyền, ở Release 0 chỉ có ở hàng FIN-13. Hành động này đánh dấu đã xử lý một dòng chênh lệch do đối soát số dư tìm ra, bắt buộc kèm ghi chú nguyên nhân. Cùng quyền này dùng để chạy "Tính lại số dư từ sổ" khi lệch do lỗi hệ thống. Ô nạp sẵn cho vai trò Kế toán trưởng (QT-76). Mỗi lần xác nhận ghi một dòng nhật ký: giá trị trước là Chưa xử lý, giá trị sau là Đã xử lý kèm ghi chú. Ví dụ: lượt đối soát đêm 14/01/2027 báo tài khoản 331 của Hoàn Long lệch 200.000 đồng. Kế toán trưởng ghi nguyên nhân rồi đánh dấu đã xử lý. Tiếng Anh: resolve difference. |
| **Số dư đầu kỳ** | Số dư tại ngày đầu của một kỳ, bằng số dư cuối của kỳ liền trước. Kỳ đầu tiên dùng Finny là tháng công ty có phát sinh đầu tiên (ví dụ 07/2025) và số dư đầu kỳ của kỳ này bằng 0, vì không có khoản nào có trước kỳ đó. Từ kỳ thứ hai, số dư đầu kỳ do hệ thống tự mang sang (QT-33). Ví dụ: quỹ TM-HL còn 30.000.000 đ cuối ngày 31/12/2026 thì số dư đầu kỳ ngày 01/01/2027 là 30.000.000 đ. |
| **Bút toán** | Một lần ghi vào sổ kế toán, gồm các dòng Nợ và các dòng Có, tổng Nợ bằng tổng Có. Ví dụ: ghi sổ hóa đơn mua 22.000.000 đ sinh một bút toán ghi Có tài khoản 331 của Đức Hưng 22.000.000 đ. |
| **Dòng tiền** | Phần số tiền của một dòng bút toán ghi vào tài khoản tiền 111, 112, 113, ứng với một tài khoản đối ứng. Ghi Nợ tài khoản tiền là tiền vào, ghi Có là tiền ra. Mỗi dòng tiền mang một chỉ tiêu lưu chuyển tiền của mẫu B03 (QT-78). Ví dụ: bút toán Nợ 331 / Có 1121 20.000.000 đ có một dòng tiền ra 20.000.000 đ, chỉ tiêu 02. |
| **Dòng tiền nội bộ** | Dòng tiền đi giữa Hoàn Long và Mindra, nhận ra nhờ dấu Nội bộ trên dòng tiền. Từ Release 4, FIN-14 FIN_Bao cao tai chinh va hop nhat dùng dấu này để loại trừ tiền nội bộ trên báo cáo lưu chuyển tiền tệ hợp nhất (QT-78 h). Ví dụ: Mindra trả Hoàn Long 100.000.000 đ nợ gốc vay; dòng tiền ra của Mindra và dòng tiền vào của Hoàn Long đều mang dấu này. |

## 2. Tổng quan chức năng

### 2.1 Tác nhân

| Tác nhân | Vai trò nạp sẵn có ô này (FIN-01 Bảng 4.11c) | Mô tả |
| --- | --- | --- |
| Người có quyền Xem | Kế toán, **Kế toán trưởng**, Tổng giám đốc, Xem báo cáo | Xem **bút toán** và sổ. Xem **bảng cân đối số phát sinh**, **số dư theo đối tượng**. Xem **bảng kê bút toán đã hủy** và kết quả đối soát. **Truy vết** tới tệp **chứng từ**. In sổ, bảng kê, phiếu kế toán. Từ Release 1, trao đổi trên bút toán. |
| Người có quyền Tạo | Kế toán, Kế toán trưởng | Thêm bút toán nháp. Dùng **gợi ý định khoản** khi thêm bút toán. Nhân bản, lập lại bút toán đúng sau khi ghi đảo. Nhập tệp Excel bảng lương nhập bù, xóa lần nhập chưa ghi sổ (4.16). |
| Người có quyền Sửa | Kế toán, Kế toán trưởng | Sửa bút toán nháp. Dùng gợi ý định khoản khi sửa bút toán. |
| Người có quyền Xóa | Kế toán, Kế toán trưởng | Xóa bút toán nháp chưa từng **ghi sổ**. |
| Người có quyền Ghi sổ | Kế toán, Kế toán trưởng | Ghi sổ bút toán, lưu và ghi sổ. Ghi đảo khi quy định bắt buộc phải đảo. Sửa chỉ tiêu lưu chuyển tiền trên dòng tiền khi kỳ còn mở (QT-79). Ghi sổ lần nhập bảng lương nhập bù (4.16). |
| Người có quyền **Sửa, hủy bút toán đã ghi sổ** | Kế toán, Kế toán trưởng | Sửa thẳng bút toán đã ghi sổ ở kỳ chưa khóa, hủy bút toán, hủy lần nhập bảng lương nhập bù đã ghi sổ (QT-25, QT-28, 4.16). |
| Người có **quyền Xác nhận chênh lệch** | Kế toán trưởng | Nhận tin Lark khi **đối soát số dư** có dòng lệch. Đánh dấu đã xử lý **dòng chênh lệch** kèm ghi chú. Chạy **tính lại số dư từ sổ**. |
| Tổng giám đốc | Theo **vai trò**, không theo **ô quyền** | Nhận **thông báo kiểm soát**. Xác nhận đã xem **báo cáo ngoại lệ hằng tháng** (FIN-21 FIN_Nhat ky va kiem toan). |
| Hệ thống | | Cấp **số bút toán** và **số chứng từ**. Tự lập **Phiếu kế toán**. Cập nhật **số dư** khi ghi sổ, sửa, hủy. Lưu **mã kiểm tra bút toán**. Đánh dấu "Cần xuất lại" trên bút toán đã xuất MISA mà bị sửa hoặc bị hủy. Mang số dư sang năm sau khi khóa kỳ cuối năm. Chạy **đối soát số dư** và so mã kiểm tra hằng đêm. Gắn chỉ tiêu lưu chuyển tiền cho dòng tiền khi ghi sổ (QT-78). Gửi tin Lark và thông báo kiểm soát. |

Tác nhân gọi theo ô quyền ở hàng FIN-13 FIN_But toan va so cai của **ma trận quyền** (FIN-01 QT-29, FIN-01 Bảng 4.11d). Hàng này không có ô Duyệt, Xuất dữ liệu, Mở lại. Nút "Xuất sang MISA" ở Sổ Nhật ký chung hiện cho người có quyền Xuất dữ liệu ở hàng FIN-02 FIN_Danh muc ke toan, nạp sẵn Kế toán và Kế toán trưởng (FIN-02 QT-89 a, FIN-01 Bảng 4.11c ghi chú 3, QT-61). Ô nạp sẵn và cách đổi ô theo FIN-01 Bảng 4.11c. Khóa cứng theo Bảng khóa cứng FIN-01 FIN_Quan tri va phan quyen (FIN-01 Bảng 3.1a), trong đó:

- Ô Ghi sổ, Sửa, hủy bút toán đã ghi sổ chỉ bật được cho vai trò Kế toán và Kế toán trưởng.
- Ô Xem của vai trò Tổng giám đốc luôn bật.

Quyền tính theo từng **pháp nhân** (FIN-01 QT-26). Vai trò Quản lý, Người lập phiếu, Thủ quỹ, Nhân sự, Quản trị không có ô nào trên FIN-13 ở Release 0.

Người không có quyền Xem trên FIN-13 tại công ty đang làm việc thấy như sau. Quy định này áp cho mọi use case.

- Menu không có nhóm "Kế toán".
- Mở thẳng đường dẫn của Sổ Nhật ký chung, Sổ cái, Số dư hoặc Đối soát số dư: hiện câu ở 4.7 ngoại lệ 1a, không hiện số liệu.
- Mở thẳng đường dẫn của việc cần quyền khác, như Thêm hay Ghi sổ: hiện câu chung "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" (FIN-01 mục 6 dòng 11).
- Người giữ vai trò Quản trị: hiện "Vai trò Quản trị không xem, không sửa số liệu kế toán", như FIN-02 4.1 ngoại lệ 4b.
- Mọi trường hợp trên ghi một dòng nhật ký truy cập loại Bị từ chối.

Bút toán, sổ và số dư luôn là của công ty đang làm việc (FIN-01 QT-08). Muốn xem công ty khác thì chuyển công ty ở thanh trên cùng (FIN-01 4.3). Ô "Pháp nhân" trên các màn hình của FIN-13 chỉ hiện tên, không phải ô chọn.

Tình trạng hiện tại của Hoàn Long và Mindra:

- Kế toán trưởng là người làm kế toán duy nhất, giữ cả vai trò Kế toán và Kế toán trưởng ở hai công ty. Kế toán trưởng tự lập, tự ghi sổ, tự sửa bút toán đã ghi sổ ở kỳ chưa khóa. Kế toán trưởng cũng là người xử lý chênh lệch đối soát (QT-17).
- Hiện hai công ty chưa có thủ quỹ. FIN-02 FIN_Danh muc ke toan điền sẵn Kế toán trưởng làm **người giữ quỹ** của mọi **nguồn tiền** (FIN-02 QT-80 c). Nếu công ty giao quỹ cho người giữ vai trò Thủ quỹ, người đó không có ô nào trên FIN-13 ở Release 0 và chỉ bàn giao biên bản kiểm quỹ cho kế toán. FIN-13 không kiểm tra người giữ quỹ khi ghi sổ.
- Tổng giám đốc Hoàn Long và Giám đốc Mindra nhận thông báo kiểm soát của FIN-13 ở công ty mình.

### 2.2 Biểu đồ use case tổng quan

```mermaid
flowchart LR
    NX([Quyền Xem])
    TA([Quyền Tạo])
    SU([Quyền Sửa])
    XO([Quyền Xóa])
    GS([Quyền Ghi sổ])
    BG([Quyền Sửa, hủy bút toán đã ghi sổ])
    XC([Quyền Xác nhận chênh lệch])
    HT([Hệ thống])
    UC1(Xem danh sách và chi tiết bút toán, đã gộp vào UC7)
    UC2(Lập bút toán nháp)
    UC3(Dùng gợi ý định khoản)
    UC4(Ghi sổ bút toán)
    UC5(Sửa thẳng, hủy và ghi đảo bút toán đã ghi sổ)
    UC6(Đã bỏ, gộp vào UC5)
    UC7(Xem Sổ Nhật ký chung và sổ cái, xuất sang MISA)
    UC8(Xem bảng cân đối số phát sinh và số dư theo đối tượng)
    UC9(Truy vết từ số dư tới bút toán và chứng từ)
    UC10(Số dư đầu kỳ bằng biểu mẫu, đã bỏ)
    UC11(Số dư đầu kỳ từ Excel, đã bỏ)
    UC12(Xác nhận và mở lại số dư đầu kỳ, đã bỏ)
    UC13(Đối soát số dư hằng đêm và xử lý chênh lệch)
    UC14(Xem và sửa chỉ tiêu lưu chuyển tiền)
    UC15(Trang Nạp số liệu ban đầu, đã bỏ)
    UC16(Nhập bảng lương nhập bù từ Excel)
    NX --- UC7
    NX --- UC8
    NX --- UC9
    TA --- UC2
    SU --- UC2
    XO --- UC2
    TA --- UC3
    SU --- UC3
    GS --- UC4
    GS --- UC5
    BG --- UC5
    NX --- UC13
    XC --- UC13
    HT --- UC4
    HT --- UC13
    NX --- UC14
    GS --- UC14
    HT --- UC14
    TA --- UC16
    GS --- UC16
    BG --- UC16
    HT --- UC16
```

Use case 4.5 gồm ba việc: sửa thẳng bút toán đã ghi sổ ở kỳ chưa khóa, hủy bút toán, và ghi đảo khi quy định bắt buộc. Use case 4.1 gộp vào 4.7. Use case 4.6, 4.10, 4.11, 4.12, 4.15 đã bỏ theo quyết định họp 10/12/2026; sơ đồ trên trang cần vẽ lại. Use case 4.16 (Nhập bảng lương nhập bù từ Excel) thêm theo quyết định bổ sung 10/12/2026; sơ đồ trên trang cần thêm use case này.
