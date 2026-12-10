# FIN-13 Bút toán và sổ cái: bối cảnh và tổng quan

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 1. Bối cảnh và thuật ngữ

Hoàn Long (công ty mẹ) và Mindra (công ty con) mỗi công ty có một bộ sổ riêng trên Finny. Mỗi bộ sổ có hai version:

- **Version gốc** ghi theo Thông tư 99. Đây là sổ trên Finny và là nội dung của tài liệu này.
- **Version MISA** theo Thông tư 133 là bản cuối đẩy sang MISA, làm ở Release 3 (FIN-20 FIN_Chuyen so MISA).

Release 0 chỉ có version gốc.

Kế toán trưởng là người làm kế toán duy nhất của cả hai công ty. Người này giữ cả **vai trò** Kế toán và **Kế toán trưởng** ở mỗi công ty; hai công ty chưa có thủ quỹ. Người giữ vai trò Tổng giám đốc là Tổng giám đốc Hoàn Long ở Hoàn Long và Giám đốc Mindra ở Mindra. Người trong ví dụ là người thật, ghi theo chức vụ (FIN-01 QT-47).

Ban lãnh đạo cần số liệu tức thời. Vì vậy Finny cập nhật **số dư** **ngay khi ghi sổ**, không chờ tính lại cuối kỳ. Mỗi đêm Finny tự **đối soát số dư** với sổ để phát hiện sai lệch.

Luật Kế toán không cho làm mất dấu vết số liệu đã ghi. Vì vậy **bút toán** đã **ghi sổ** không sửa, không xóa trực tiếp. Khi bấm "Sửa, đảo hoặc hủy" trên một bút toán đã ghi sổ, kế toán chọn một trong hai cách:

- **Ghi điều chỉnh**: dùng được ở mọi trường hợp, trừ một trường hợp của bút toán **số dư đầu kỳ** nêu ở 4.5 bước 1b.
- **Bỏ ghi sổ** có lưu vết: khi doanh nghiệp cho phép và bút toán đủ điều kiện.

Bút toán nào cũng phải có **chứng từ**. Bút toán không có chứng từ bên ngoài thì hệ thống tự lập **Phiếu kế toán**.

Trước khi dùng Finny, kế toán chuyển số dư cuối ngày 31/12/2026 từ MISA sang làm **số dư đầu kỳ**. Số dư đầu kỳ chỉ được ghi sổ sau khi Tổng giám đốc xác nhận.

Vì một người vừa lập vừa ghi sổ, Finny gửi Tổng giám đốc **thông báo kiểm soát** ngay khi có việc nhạy cảm. Việc nhạy cảm gồm: bỏ ghi sổ, hủy, đảo, mở lại số dư đầu kỳ, **bút toán lập tay** lớn vào **tài khoản nhạy cảm**, sổ bị lệch. Mỗi tháng Finny lập báo cáo ngoại lệ để Tổng giám đốc rà lại.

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
| **Số lũy kế** | Số cộng dồn của một số liệu từ đầu năm tới một thời điểm. Ví dụ: doanh thu tháng 1 là 100.000.000 đ, tháng 2 là 150.000.000 đ thì số lũy kế đến hết tháng 2 là 250.000.000 đ. |
| **Bút toán lập tay** | Bút toán do người dùng tự nhập từng dòng, không sinh ra từ chứng từ nguồn nào. Còn gọi là bút toán thủ công; tiếng Anh: manual journal entry. Ví dụ: Kế toán trưởng tự nhập bút toán thuê văn phòng của Mindra Nợ 6427, Nợ 133, Có 331. |
| **Chứng từ nguồn** | Bản ghi trên Finny sinh ra bút toán, như đợt số dư đầu kỳ, phiếu chi, hóa đơn, bảng lương, lần chạy khấu hao. Chứng từ nguồn không phải giấy tờ bên ngoài; giấy tờ bên ngoài là chứng từ gốc. Bút toán lập tay không có chứng từ nguồn; Release 0 chỉ có một loại là đợt số dư đầu kỳ. Ví dụ: đợt số dư đầu kỳ năm 2027 của Mindra là chứng từ nguồn của bút toán BT-2027-00001. |
| **Lượt ghi sổ** | Một lần ghi sổ đã định sẵn của một chứng từ nguồn; mỗi lượt chỉ sinh một bút toán. Tiếng Anh: posting event. Lượt ghi sổ là tên của sự kiện kế toán, không phải số đếm lần bấm. Đa số chứng từ nguồn có một lượt; bảng lương, lần chốt kỳ có nhiều lượt. Ví dụ: đợt số dư đầu kỳ có một lượt ghi sổ, nên bấm xác nhận hai lần cũng chỉ có một bút toán số dư đầu kỳ. |
| **Ghi sổ** | Thao tác đưa một bút toán nháp chính thức vào sổ kế toán. Khi ghi sổ, hệ thống cấp số bút toán, cập nhật số dư và khóa nội dung. Từ lúc đó bút toán không sửa, không xóa trực tiếp được. Muốn sửa sai thì bỏ ghi sổ hoặc ghi điều chỉnh. Ghi sổ là một hành động trong ma trận quyền, chỉ có ở hàng FIN-13 FIN_But toan va so cai. Hành động này chỉ bật được cho vai trò Kế toán, Kế toán trưởng (FIN-01 QT-31.2). Ví dụ: Kế toán trưởng ghi sổ bút toán thuê văn phòng 33.000.000 đồng của Hoàn Long. Bút toán nhận số BT-2027-00002 và số dư tài khoản 331 tăng 33.000.000 đồng. Tiếng Anh: post. |
| **Số bút toán** | Số thứ tự hệ thống cấp cho bút toán khi ghi sổ lần đầu. Số này liên tục trong năm của từng pháp nhân, không bỏ số, không cấp lại (QT-08). Số bút toán khác với số chứng từ là số của giấy tờ làm căn cứ. Ví dụ: bút toán thứ 15 của Mindra năm 2027 có số bút toán BT-2027-00015 và số chứng từ PC-2027-00012. |
| **Trạng thái bút toán** | Cho biết bút toán đang ở bước nào: Nháp, Đã ghi sổ, Đã bị đảo, Đã hủy. Chỉ bút toán Đã ghi sổ và Đã bị đảo được tính vào sổ và số dư. |
| **Loại bút toán** | Phân loại do hệ thống tự ghi theo cách bút toán sinh ra. Có sáu loại: Thông thường, Số dư đầu kỳ, Điều chỉnh chênh lệch, Đảo, Kết chuyển, Hệ thống tự sinh. Ví dụ: bút toán lập tay có loại Thông thường. |
| **Ghi điều chỉnh** | Cách sửa một bút toán đã ghi sổ bằng việc lập thêm bút toán mới, không sửa trực tiếp bút toán cũ. Nhờ vậy sổ giữ nguyên dấu vết. Có hai dạng: bút toán đảo và bút toán điều chỉnh chênh lệch. Ví dụ: bút toán BT-2027-00002 ghi thiếu 2.200.000 đ được sửa bằng bút toán mới BT-2027-00004. |
| **Bút toán gốc** | Bút toán đã ghi sổ bị sai, là bút toán mà bút toán đảo hoặc bút toán điều chỉnh chênh lệch trỏ về. Ví dụ: BT-2027-00005 là bút toán gốc của bút toán đảo BT-2027-00006. |
| **Bút toán đảo** | Bút toán mới ghi ngược lại toàn bộ một bút toán đã ghi sổ để triệt tiêu nó. Tài khoản và số tiền giữ nguyên, bên Nợ và bên Có đổi chỗ cho nhau. Ví dụ: bút toán gốc Nợ 6423, Có 111 4.000.000 đ thì bút toán đảo là Nợ 111, Có 6423 4.000.000 đ. Tiếng Anh: reversing entry. |
| **Bút toán điều chỉnh chênh lệch** | Bút toán mới chỉ ghi phần chênh giữa số đúng và số đã ghi. Bút toán này dùng khi bút toán gốc chỉ sai số tiền. Thao tác lập bút toán này gọi là điều chỉnh chênh lệch. Ví dụ: đã ghi Nợ 6427 30.000.000 đ, số đúng là 32.000.000 đ. Bút toán điều chỉnh chênh lệch ghi thêm Nợ 6427 2.000.000 đ. |
| **Ghi đỏ** | Ghi một số tiền âm để giảm số đã ghi thừa, giữ nguyên bên Nợ, bên Có của dòng. Còn gọi là ghi số âm. Finny chỉ dùng trong bút toán điều chỉnh chênh lệch. Ví dụ: đã ghi Nợ 6427 30.000.000 đ, số đúng là 28.000.000 đ thì ghi đỏ Nợ 6427 -2.000.000 đ. |
| **Bỏ ghi sổ** | Thao tác đưa một bút toán đã ghi sổ về trạng thái Nháp để sửa rồi ghi sổ lại, hoặc để hủy. Bút toán giữ nguyên số bút toán và số chứng từ. Số dư bị trừ lại phần của bút toán (QT-27). Hệ thống lưu bản chụp nội dung cũ, người làm, thời điểm và lý do bắt buộc. Chỉ làm được khi đủ điều kiện ở QT-25, trong đó có:<br>- Lựa chọn "Cho phép bỏ ghi sổ" đang bật. <br>- Người làm có quyền Bỏ ghi sổ (ô riêng, tách khỏi Ghi sổ). <br>- Kỳ của bút toán đang mở. <br>Ví dụ: bút toán BT-2027-00003 ghi 20.000.000 đồng, số đúng là 25.000.000 đồng. Kế toán trưởng bỏ ghi sổ, sửa số tiền rồi ghi sổ lại; bút toán vẫn giữ số BT-2027-00003. Tiếng Anh: unpost. |
| **Hủy bút toán** | Chấm dứt hiệu lực của một bút toán đã bỏ ghi sổ. Bút toán chuyển sang trạng thái Đã hủy, giữ nguyên số và các dòng nhưng không thể hiện trên sổ. Bút toán đã hủy không khôi phục được. Tiếng Anh: void. Ví dụ: bút toán BT-2027-00007 ghi trùng một khoản chi 4.000.000 đ. Kế toán bỏ ghi sổ rồi hủy; số BT-2027-00007 không cấp lại cho bút toán khác. |
| **Bảng kê bút toán đã hủy** | Danh sách mọi bút toán Đã hủy của một pháp nhân. Mỗi dòng ghi số bút toán, người hủy, thời điểm hủy và lý do. Bảng này cho thấy vì sao dãy số bút toán trên sổ có số bị thiếu. Ví dụ: Sổ Nhật ký chung nhảy từ BT-2027-00006 sang BT-2027-00008. Bảng kê có dòng BT-2027-00007, lý do "Ghi trùng khoản chi". |
| **Bản chụp** | Bản sao nguyên trạng nội dung bút toán tại một thời điểm. Hệ thống lưu bản này trước khi nội dung bị thay đổi, để sau này tra cứu. Tiếng Anh: snapshot. Ví dụ: bản chụp của BT-2027-00003 trước khi bỏ ghi sổ cho thấy số tiền cũ là 20.000.000 đ. |
| **Mã kiểm tra bút toán** | Chuỗi 64 ký tự hệ thống tính ra từ mọi thông tin của bút toán và các dòng của nó. Thông tin tính mã gồm cả số bút toán, người lập, người ghi sổ và thời điểm ghi sổ. Thông tin đổi dù một ký tự thì mã cũng đổi. Tiếng Anh: hash. Finny lưu mã này mỗi lần ghi sổ. Mỗi đêm Finny tính lại để so, nhằm phát hiện bút toán bị sửa trái phép. Mã không tính trên hai thứ: trạng thái bút toán, và dấu vết cập nhật (người sửa cuối, thời điểm sửa cuối). Việc đảo chỉ đổi trạng thái bút toán gốc từ Đã ghi sổ sang Đã bị đảo. Vì vậy việc đảo không làm đổi mã kiểm tra của bút toán gốc. Việc đảo cũng không làm đổi mã kiểm tra sổ của kỳ đã khóa (QT-31). <br>Ví dụ 1: BT-2027-00003 ghi 20.000.000 đ có mã bắt đầu bằng 9f2c…. Kế toán bỏ ghi sổ, sửa thành 25.000.000 đ và ghi sổ lại. Mã mới là 41ab…; mã cũ lưu trong lịch sử bỏ ghi sổ. <br>Ví dụ 2: BT-2027-00005 ghi 4.000.000 đ có mã bắt đầu bằng 7d30…. Sau khi bị đảo bằng BT-2027-00006, trạng thái của nó thành Đã bị đảo nhưng mã vẫn là 7d30…. |
| **Nhảy số bút toán** | Số bút toán trong một năm không liên tục, thiếu một số ở giữa. Trên Finny bút toán đã có số không xóa được, kể cả khi hủy vẫn giữ số, nên nhảy số nghĩa là có người xóa bút toán ngoài Finny. Mỗi đêm hệ thống kiểm tra; thấy nhảy số thì mở sự cố sửa dữ liệu (QT-31). Tiếng Anh: sequence gap. Ví dụ: Mindra có BT-2027-00031 và BT-2027-00033 nhưng không có BT-2027-00032. |
| **Mã kiểm tra sổ của kỳ** | Một mã kiểm tra tính khi khóa kỳ. Hệ thống tính mã nối tiếp mọi bút toán đã có số của kỳ, theo thứ tự số bút toán, cùng với mã kiểm tra sổ của kỳ liền trước. Mỗi loại bút toán góp vào mã như sau:<br>- Đã ghi sổ và Đã bị đảo: góp số bút toán và mã kiểm tra bút toán. <br>- Đã hủy: góp số bút toán kèm dấu đã hủy. <br>- Nháp chưa có số: không tính. <br>Mỗi lần khóa kỳ, mã này được gửi cho Tổng giám đốc trong thông báo kiểm soát để có một bản lưu bên ngoài. Mỗi đêm hệ thống tính lại mã để so. Sửa trái phép bất kỳ bút toán nào của kỳ đã khóa hoặc của kỳ trước đó đều làm mã này không còn khớp. Đảo một bút toán của kỳ đã khóa thì mã này không đổi. Lý do: bút toán gốc chỉ đổi trạng thái, còn bút toán đảo ghi vào kỳ đang mở. Ví dụ: khi khóa kỳ 01/2027 của Mindra, hệ thống tính mã nối sáu bút toán BT-2027-00001 đến BT-2027-00006. Hệ thống lưu một mã cho kỳ 01/2027. Khi khóa kỳ 02/2027, mã của kỳ 02 được tính có gồm mã của kỳ 01. |
| **Sổ cái** | Sổ của từng tài khoản, gồm số dư đầu kỳ, từng dòng phát sinh kèm tài khoản đối ứng và số dư cuối kỳ (mẫu S03b-DN). Tiếng Anh: general ledger. Ví dụ: sổ cái tài khoản 331 kỳ 01/2027 của Mindra cho thấy dư Có đầu kỳ 120.000.000 đ. Sổ cái tiếp theo liệt kê các lần ghi Nợ, ghi Có trong tháng và dư Có cuối kỳ 130.200.000 đ. |
| **Sổ chi tiết** | Sổ cái của một tài khoản nhưng chỉ lấy một phần dòng. Đó là các dòng thuộc một đối tượng, phòng ban, dự án, hạng mục chi phí hoặc nguồn tiền. Còn gọi là sổ kế toán chi tiết. Ví dụ: sổ chi tiết tài khoản 331 theo đối tác Minh An tại Hoàn Long tháng 01/2027. Sổ này liệt kê 4 hóa đơn mua, tổng 44.000.000 đ. |
| **Số dư theo đối tượng** | Số dư của một tài khoản chia theo từng đối tác hoặc nhân viên. Tổng các đối tượng bằng số dư của tài khoản. Ví dụ: tài khoản 331 dư Có 130.200.000 đ gồm Minh An 95.000.000 đ và Sông Hồng 35.200.000 đ. |
| **Truy vết** | Đi ngược từ một con số tổng hợp về các bút toán và chứng từ đã tạo ra nó. Người dùng bấm lần lượt trên màn hình. Tiếng Anh: drill-down. Ví dụ:<br>1. Bấm vào dư Có 130.200.000 đ của tài khoản 331 trên bảng cân đối số phát sinh để mở sổ cái 331. <br>2. Lọc theo đối tác Sông Hồng để có sổ chi tiết. <br>3. Bấm dòng của bút toán BT-2027-00002. <br>4. Bấm tệp hợp đồng thuê. |
| **Đợt số dư đầu kỳ** | Một lần nhập toàn bộ số dư đầu kỳ của một pháp nhân cho một năm tài chính. Số dư chuyển từ sổ cũ sang khi bắt đầu ghi sổ trên Finny. Ngày chốt số dư là ngày liền trước kỳ đầu tiên dùng Finny (FIN-02 QT-14.1). Đợt có bốn trạng thái:<br>- Đang nhập. <br>- Chờ Tổng giám đốc xác nhận: kế toán đã xác nhận, đợt bị khóa. <br>- Đã xác nhận: Tổng giám đốc đã xác nhận, hệ thống sinh và ghi sổ bút toán số dư đầu kỳ. <br>- Đã mở lại. <br>Mở lại đợt để sửa cần quyền Mở lại trên FIN-13, nạp sẵn chỉ cho vai trò Kế toán trưởng (QT-50). Ví dụ: đợt số dư đầu kỳ năm 2027 của Mindra, ngày chốt 31/12/2026, có tổng dư Nợ và tổng dư Có cùng bằng 1.380.000.000 đồng. Kế toán trưởng xác nhận, rồi Giám đốc Mindra xác nhận thì đợt mới được ghi sổ. Ở FIN-02 FIN_Danh muc ke toan, kỳ đầu tiên dùng Finny chỉ khóa được khi đợt đã được Tổng giám đốc xác nhận (FIN-02 QT-66 e). |
| **Ngày chốt số dư** | Ngày lấy số liệu ở hệ thống cũ để chuyển sang Finny, là ngày liền trước kỳ đầu tiên dùng Finny. Ví dụ: Mindra dùng Finny từ 01/01/2027 thì ngày chốt số dư là 31/12/2026. |
| **Chi tiết đầu kỳ** | Danh sách từng khoản cụ thể tạo nên một dòng số dư đầu kỳ. Danh sách này nhập ở release sau, khi phân hệ tương ứng phát hành. Ví dụ: dư Nợ đầu kỳ 220.000.000 đ của tài khoản 131 với Sao Việt gồm hai hóa đơn chưa thu 120.000.000 đ và 100.000.000 đ. |
| **Gợi ý định khoản** | Danh sách cặp tài khoản Nợ, Có hệ thống đề xuất khi lập bút toán. Gợi ý lấy từ lịch sử ghi sổ của pháp nhân và từ nghiệp vụ mẫu. Ví dụ: gõ diễn giải "Thuê văn phòng tháng 2" thì hệ thống gợi ý Nợ 6427, Có 331. |
| **Lượt đối soát** | Một lần chạy đối soát số dư cho một pháp nhân. Trạng thái: Đang chạy, Xong, Lỗi. Ví dụ: lượt đêm 25/01/2027 của Mindra chạy từ 23:00 đến 23:05, trạng thái Xong, 0 dòng lệch. |
| **Dòng chênh lệch** | Một số dư bị lệch mà lượt đối soát tìm ra. Dòng ghi rõ kỳ, tài khoản, đối tượng, số dư đang lưu, số dư tính lại. Trạng thái: Chưa xử lý, Đã xử lý. Theo QT-58, dòng chuyển sang Đã xử lý khi có một trong ba việc:<br>- Người có quyền Xác nhận chênh lệch đánh dấu, kèm ghi chú xử lý. <br>- Người có quyền đó chạy **tính lại số dư từ sổ**. <br>- Lượt sau không còn lệch ở cùng kỳ, tài khoản, đối tượng: hệ thống tự đóng. <br>Ví dụ: dòng lệch 200.000 đ của tài khoản 331 kỳ 01/2027. |
| **Tính lại số dư từ sổ** | Thủ tục kế toán trưởng chạy khi đối soát số dư báo lệch do lỗi hệ thống. Hệ thống tính lại số dư đang lưu của mọi kỳ, kể cả kỳ đã khóa, từ các dòng bút toán trên sổ. Thủ tục không sửa bút toán nào, nên không phải mở lại kỳ (QT-76). Ví dụ: số dư đang lưu của 331 là 130.200.000 đ, các dòng bút toán cộng lại 130.000.000 đ. Sau thủ tục, số dư đang lưu thành 130.000.000 đ. |
| **Chốt kỳ** | Chuỗi việc kế toán làm vào cuối kỳ để ra số liệu cuối cùng của kỳ. Chuỗi gồm: kiểm tra, đối chiếu, lập bút toán kết chuyển rồi khóa kỳ. Làm ở FIN-19 FIN_Chot ky, Release 0 chưa có. |
| **Sai sót trọng yếu** | Sai sót của năm trước đủ lớn để làm người đọc báo cáo tài chính hiểu sai, theo VAS 29. Kế toán trưởng quyết định sai sót nào là trọng yếu. Sai sót trọng yếu của năm đã phát hành báo cáo tài chính điều chỉnh qua tài khoản 4211. Tài khoản 4211 là lợi nhuận sau thuế chưa phân phối lũy kế đến cuối năm trước. Sai sót này không điều chỉnh qua doanh thu, chi phí của năm phát hiện (QT-24.2). Ví dụ: năm 2028 phát hiện năm 2027 ghi thiếu 50.000.000 đ chi phí thuê văn phòng. Kế toán ghi Nợ 4211, Có 331. |
| **Ô quyền** | Một ô của ma trận quyền, là giao của một vai trò với một hành động trên một phân hệ. Ô bật thì vai trò đó được làm việc đó. Quản trị viên tại Hoàn Long bật, tắt ô ở FIN-01. Ngoại lệ là các **khóa cứng** ở Bảng khóa cứng FIN-01 (FIN-01 Bảng 3.1a). Ví dụ: ô Mở lại trên FIN-13 nạp sẵn bật cho vai trò Kế toán trưởng, tắt cho vai trò Kế toán. |
| **Quyền Mở lại** | Quyền đưa một dữ liệu đã chốt về trạng thái sửa được. Ô Mở lại trên FIN-02 là mở lại kỳ đã khóa. Ô Mở lại trên FIN-13 là mở lại đợt số dư đầu kỳ đã xác nhận (FIN-01 QT-39). Ô trên FIN-13 nạp sẵn chỉ bật cho vai trò Kế toán trưởng. Ví dụ: ngày 27/01/2027 Kế toán trưởng dùng quyền Mở lại trên FIN-13 để mở lại đợt số dư đầu kỳ năm 2027 của Mindra. Kế toán trưởng sửa dòng 131 từ 220.000.000 đ thành 225.000.000 đ. |
| **Quyền Xác nhận chênh lệch** | Quyền xử lý **dòng chênh lệch** của đối soát số dư. Người có quyền đánh dấu đã xử lý kèm ghi chú, hoặc chạy tính lại số dư từ sổ (FIN-01 QT-41). Ô này trên FIN-13 nạp sẵn bật cho vai trò Kế toán trưởng. Ví dụ: lượt đối soát báo tài khoản 331 lệch 200.000 đ. Kế toán trưởng tìm ra nguyên nhân là lỗi hệ thống và chạy tính lại số dư từ sổ; dòng lệch được đóng. |
| **Version gốc, version MISA** | Hai bản của cùng một bộ sổ. Version gốc là sổ ghi trên Finny theo Thông tư 99, gồm mọi bút toán của tài liệu này. Version MISA là bản chuyển từ version gốc sang hệ thống tài khoản Thông tư 133 để đẩy sang MISA. Version MISA làm ở FIN-20 (Release 3). Ví dụ: bút toán BT-2027-00002 ở version gốc ghi Nợ 6427; bản version MISA của nó ghi Nợ 6422 theo tài khoản MISA. |
| **Tài khoản nhạy cảm** | Tài khoản được đặt mức Nhạy cảm ở FIN-02, vì bút toán lập tay ghi vào dễ bị dùng để che sai phạm. Bút toán lập tay có dòng vào tài khoản này chịu ba điều (QT-68):<br>- Bắt buộc có tệp đính kèm. <br>- Được liệt kê trong báo cáo ngoại lệ. <br>- Từ mức báo Tổng giám đốc trở lên thì Tổng giám đốc nhận thông báo kiểm soát. <br>Danh sách nạp sẵn gồm 111, 112, 113, 131, 138, 141, 331, 333, 334, 338, 341, 411, 421, 511, 515, 711, 811 và các tài khoản con. Ví dụ: Kế toán trưởng ghi bút toán lập tay Nợ 331, Có 112 25.000.000 đ cho Mindra. Giám đốc Mindra nhận thông báo kiểm soát. |
| **Ghi lùi ngày** | Ghi sổ một bút toán có ngày hạch toán sớm hơn ngày thực tế bấm ghi sổ. Lùi quá số ngày cho phép (tham số kiểm soát, nạp sẵn 10 ngày) thì phải nhập lý do ghi lùi ngày (QT-69). Ví dụ: ngày 25/01/2027 kế toán ghi sổ bút toán có ngày hạch toán 05/01/2027, lùi 20 ngày, nên phải nhập lý do. |
| **Tệp bằng chứng số dư** | Tệp chứng minh số dư đầu kỳ của một quỹ hoặc một tài khoản ngân hàng tại ngày chốt số dư. Dòng 111 kèm biên bản kiểm quỹ. Dòng 112 kèm sao kê hoặc giấy xác nhận số dư của ngân hàng. Số ghi trên bằng chứng phải bằng số dư của dòng (QT-47). Ví dụ: dòng 112 Vietcombank Mindra 800.000.000 đ kèm tệp sao kê ngày 31/12/2026 ghi số dư 800.000.000 đ. |
| **Đóng dãy số** | Việc hệ thống ngừng cấp số của một dãy số chứng từ khi kỳ cuối của chu kỳ đánh số bị khóa. Số cuối của dãy được ghi lại và liệt kê trong báo cáo ngoại lệ. Mở lại kỳ thì dãy mở lại (QT-10). Ví dụ: khóa kỳ 12/2027 thì dãy Phiếu kế toán năm 2027 của Mindra đóng ở số cuối PKT-2027-00153. |
| **Xác nhận chênh lệch** | Hành động trong ma trận quyền, ở Release 0 chỉ có ở hàng FIN-13. Hành động này đánh dấu đã xử lý một dòng chênh lệch do đối soát số dư tìm ra, bắt buộc kèm ghi chú nguyên nhân. Cùng quyền này dùng để chạy "Tính lại số dư từ sổ" khi lệch do lỗi hệ thống. Ô nạp sẵn cho vai trò Kế toán trưởng (QT-76). Mỗi lần xác nhận ghi một dòng nhật ký: giá trị trước là Chưa xử lý, giá trị sau là Đã xử lý kèm ghi chú. Ví dụ: lượt đối soát đêm 14/01/2027 báo tài khoản 331 của Hoàn Long lệch 200.000 đồng. Kế toán trưởng ghi nguyên nhân rồi đánh dấu đã xử lý. Tiếng Anh: resolve difference. |
| **Số dư đầu kỳ** | Số dư tại ngày đầu của một kỳ, bằng số dư cuối của kỳ liền trước. Kỳ đầu tiên dùng Finny bắt đầu 01/01/2027; số dư đầu kỳ của kỳ này chuyển từ sổ cũ (Excel, MISA) sang. Ví dụ: quỹ TM-HL còn 30.000.000 đ cuối ngày 31/12/2026 thì số dư đầu kỳ ngày 01/01/2027 là 30.000.000 đ. |
| **Bút toán** | Một lần ghi vào sổ kế toán, gồm các dòng Nợ và các dòng Có, tổng Nợ bằng tổng Có. Ví dụ: ghi sổ hóa đơn mua 22.000.000 đ sinh một bút toán ghi Có tài khoản 331 của Đức Hưng 22.000.000 đ. |


## 2. Tổng quan chức năng

### 2.1 Tác nhân

| Tác nhân | Vai trò nạp sẵn có ô này (FIN-01 Bảng 4.11c) | Mô tả |
| --- | --- | --- |
| Người có quyền Xem | Kế toán, **Kế toán trưởng**, Tổng giám đốc, Xem báo cáo | Xem **bút toán** và sổ. Xem **bảng cân đối số phát sinh**, **số dư theo đối tượng**. Xem **bảng kê bút toán đã hủy** và kết quả đối soát. **Truy vết** tới tệp **chứng từ**. |
| Người có quyền Tạo | Kế toán, Kế toán trưởng | Thêm bút toán nháp. Tạo **đợt số dư đầu kỳ**. Thêm dòng **số dư đầu kỳ** bằng biểu mẫu và nhập từ Excel. Dùng **gợi ý định khoản** khi thêm bút toán. |
| Người có quyền Sửa | Kế toán, Kế toán trưởng | Sửa bút toán nháp, sửa dòng số dư đầu kỳ, gắn tệp bằng chứng vào đợt. Dùng gợi ý định khoản khi sửa bút toán. |
| Người có quyền Xóa | Kế toán, Kế toán trưởng | Xóa bút toán nháp chưa từng **ghi sổ**. Xóa dòng số dư đầu kỳ. Xóa đợt số dư đầu kỳ chưa xác nhận lần nào. |
| Người có quyền Ghi sổ | Kế toán, Kế toán trưởng | Ghi sổ bút toán. Sửa bút toán đã ghi sổ theo cách A (**ghi điều chỉnh**: đảo, điều chỉnh chênh lệch). Gửi đợt số dư đầu kỳ cho Tổng giám đốc xác nhận. |
| Người có quyền **Bỏ ghi sổ** | Kế toán, Kế toán trưởng | Sửa bút toán đã ghi sổ theo cách B: bỏ ghi sổ để sửa hoặc hủy. |
| Người có **quyền Mở lại** | Kế toán trưởng | Mở lại đợt số dư đầu kỳ đã xác nhận. |
| Người có **quyền Xác nhận chênh lệch** | Kế toán trưởng | Nhận tin Lark khi **đối soát số dư** có dòng lệch. Đánh dấu đã xử lý **dòng chênh lệch** kèm ghi chú. Chạy **tính lại số dư từ sổ**. |
| Tổng giám đốc | Theo **vai trò**, không theo **ô quyền** | Xác nhận hoặc từ chối đợt số dư đầu kỳ. Xác nhận hoặc từ chối **bút toán lập tay** có **tỷ giá** lệch quá mức chặn. Màn hình xác nhận ở FIN-21 FIN_Nhat ky va kiem toan. Nhận **thông báo kiểm soát**. Xác nhận đã xem **báo cáo ngoại lệ hằng tháng** (FIN-21). |
| Hệ thống | | Cấp **số bút toán** và **số chứng từ**. Tự lập **Phiếu kế toán**. Cập nhật **số dư** khi ghi sổ. Lưu **mã kiểm tra bút toán**. Chạy **đối soát số dư** và so mã kiểm tra hằng đêm. Gửi tin Lark và thông báo kiểm soát. |

Tác nhân gọi theo ô quyền ở hàng FIN-13 FIN_But toan va so cai của **ma trận quyền** (FIN-01 QT-29, FIN-01 Bảng 4.11d). Hàng này không có ô Duyệt, Xuất dữ liệu. Ô nạp sẵn và cách đổi ô theo FIN-01 Bảng 4.11c. Khóa cứng theo Bảng khóa cứng FIN-01 FIN_Quan tri va phan quyen (FIN-01 Bảng 3.1a), trong đó:

- Ô Ghi sổ, Bỏ ghi sổ chỉ bật được cho vai trò Kế toán và Kế toán trưởng.
- Ô Xem của vai trò Tổng giám đốc luôn bật.

Quyền tính theo từng **pháp nhân** (FIN-01 QT-26). Vai trò Quản lý, Người lập phiếu, Thủ quỹ, Nhân sự, Quản trị không có ô nào trên FIN-13 ở Release 0.

Người không có quyền Xem trên FIN-13 tại công ty đang làm việc thấy như sau. Quy định này áp cho mọi use case.

- Menu không có nhóm "Kế toán".
- Mở thẳng đường dẫn của Bút toán, Sổ cái, Số dư, Số dư đầu kỳ hoặc Đối soát số dư: hiện câu ở 4.1 ngoại lệ 1a, không hiện số liệu.
- Mở thẳng đường dẫn của việc cần quyền khác, như Thêm hay Ghi sổ: hiện câu chung "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" (FIN-01 mục 6 dòng 11).
- Người giữ vai trò Quản trị: hiện "Vai trò Quản trị không xem, không sửa số liệu kế toán", như FIN-02 4.1 ngoại lệ 4b.
- Mọi trường hợp trên ghi một dòng nhật ký truy cập loại Bị từ chối.

Bút toán, sổ và số dư luôn là của công ty đang làm việc (FIN-01 QT-08). Muốn xem công ty khác thì chuyển công ty ở thanh trên cùng (FIN-01 4.3). Ô "Pháp nhân" trên các màn hình của FIN-13 chỉ hiện tên, không phải ô chọn.

Tình trạng hiện tại của Hoàn Long và Mindra:

- Kế toán trưởng là người làm kế toán duy nhất, giữ cả vai trò Kế toán và Kế toán trưởng ở hai công ty. Kế toán trưởng tự lập, tự ghi sổ, tự bỏ ghi sổ. Kế toán trưởng cũng là người mở lại đợt số dư đầu kỳ và người xử lý chênh lệch đối soát. Vì chỉ có một người có quyền Ghi sổ, lựa chọn "Soát xét bút toán lập tay" được để ở trạng thái tắt (QT-17).
- Hiện hai công ty chưa có thủ quỹ. FIN-02 FIN_Danh muc ke toan điền sẵn Kế toán trưởng làm **người giữ quỹ** của mọi **nguồn tiền** (FIN-02 QT-80 c). Nếu công ty giao quỹ cho người giữ vai trò Thủ quỹ, người đó không có ô nào trên FIN-13 ở Release 0 và chỉ bàn giao biên bản kiểm quỹ cho kế toán. FIN-13 không kiểm tra người giữ quỹ khi ghi sổ.
- Tổng giám đốc Hoàn Long và Giám đốc Mindra (giữ vai trò Tổng giám đốc ở Mindra) xác nhận đợt số dư đầu kỳ ở công ty mình. Hai người cũng nhận thông báo kiểm soát của FIN-13 ở công ty mình.

### 2.2 Biểu đồ use case tổng quan

```mermaid
flowchart LR
    NX([Quyền Xem])
    TA([Quyền Tạo])
    SU([Quyền Sửa])
    XO([Quyền Xóa])
    GS([Quyền Ghi sổ])
    TGD([Tổng giám đốc])
    BG([Quyền Bỏ ghi sổ])
    ML([Quyền Mở lại])
    XC([Quyền Xác nhận chênh lệch])
    HT([Hệ thống])
    UC1(Xem danh sách và chi tiết bút toán)
    UC2(Lập bút toán nháp)
    UC3(Dùng gợi ý định khoản)
    UC4(Ghi sổ bút toán)
    UC5(Cách A, đảo và điều chỉnh bút toán đã ghi sổ)
    UC6(Cách B, bỏ ghi sổ để sửa hoặc hủy bút toán)
    UC7(Xem Sổ Nhật ký chung và sổ cái)
    UC8(Xem bảng cân đối số phát sinh và số dư theo đối tượng)
    UC9(Truy vết từ số dư tới bút toán và chứng từ)
    UC10(Nhập số dư đầu kỳ bằng biểu mẫu)
    UC11(Nhập số dư đầu kỳ từ Excel)
    UC12(Xác nhận và mở lại số dư đầu kỳ)
    UC13(Đối soát số dư hằng đêm và xử lý chênh lệch)
    NX --- UC1
    NX --- UC7
    NX --- UC8
    NX --- UC9
    TA --- UC2
    SU --- UC2
    XO --- UC2
    TA --- UC3
    SU --- UC3
    TA --- UC10
    SU --- UC10
    XO --- UC10
    TA --- UC11
    TGD --- UC12
    GS --- UC4
    GS --- UC5
    GS --- UC12
    NX --- UC13
    XC --- UC13
    BG --- UC6
    ML --- UC12
    HT --- UC4
    HT --- UC12
    HT --- UC13
```

Use case 4.5 và 4.6 dùng chung một điểm vào. Nút "Sửa, đảo hoặc hủy" trên **bút toán** đã **ghi sổ** mở hộp thoại "Chọn cách sửa" với hai lựa chọn: cách A và cách B (mục 4.5).

