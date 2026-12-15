# FIN-13 UC 4.7 Xem Sổ Nhật ký chung và sổ cái

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.7 Xem Sổ Nhật ký chung và sổ cái

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xem Sổ Nhật ký chung và sổ cái |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng và Tổng giám đốc cần một màn duy nhất để xem Sổ Nhật ký chung, lọc, tìm, mở chi tiết bút toán, xem bút toán nháp và đã hủy, xem sổ cái và sổ chi tiết, và xuất sang MISA. Mục đích là biết mỗi con số do đâu mà có, ai sửa gì, và bút toán nào cần xuất lại. |
| Tác nhân | Người có quyền Xem |
| Mô tả ngắn | Người dùng xem các loại sổ: <br>- **Sổ Nhật ký chung** của **pháp nhân**, có lọc, tìm, mở chi tiết bút toán và xuất sang MISA. Màn này thay màn liệt kê bút toán trước đây. <br>- Bút toán nháp và bút toán đã hủy (chưa lên sổ). <br>- **Sổ cái** của một **tài khoản**. <br>- **Sổ chi tiết** theo **đối tượng**, phòng ban, dự án, **hạng mục chi phí**, **nguồn tiền**. |
| Điều kiện trước | Người dùng đã đăng nhập, có quyền Xem trên FIN-13 FIN_But toan va so cai tại pháp nhân. Pháp nhân ngừng hoạt động vẫn xem được (FIN-01 FIN_Quan tri va phan quyen). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-13 ở công ty đang làm việc, chọn menu "Kế toán", mục "Sổ Nhật ký chung" hoặc "Sổ cái". |
| Quy tắc áp dụng | QT-06, QT-07, QT-08, QT-16, QT-23, QT-26, QT-28, QT-29, QT-34, QT-37, QT-38, QT-59, QT-62, QT-78 |
| Kết quả | Sổ hiện đúng các **bút toán** Đã **ghi sổ** và Đã bị đảo trong khoảng thời gian đã chọn. |
| Kết quả khi không thành công | Không hiện số liệu, hiện câu ở ngoại lệ 1a (mục 2.1). |

**Luồng chính**

1. Người dùng chọn khoảng thời gian (mặc định là kỳ hiện tại). Sổ luôn là của công ty đang làm việc; ô Pháp nhân chỉ hiện tên (mục 2.1).
2. Ở thẻ "Nhật ký chung", hệ thống hiện mọi **dòng bút toán** trong khoảng thời gian, sắp theo QT-38. Sổ có các cột: <br>- **Ngày hạch toán**, **số bút toán**, **số chứng từ**, **ngày chứng từ**, **diễn giải**. <br>- Tài khoản, **tài khoản đối ứng**, số tiền **Nợ**, số tiền Có. <br>- Ngày ghi sổ thực, tức ngày bấm ghi sổ. Cột này cho người đọc thấy ngày bấm ghi sổ thực khác ngày hạch toán (QT-38). <br>Cuối sổ hiện tổng Nợ và tổng **Có**. Ô tìm theo số chứng từ, diễn giải lọc các dòng của sổ đang xem.
3. Ở thẻ "Sổ cái", người dùng chọn một tài khoản. Hệ thống hiện dòng "Số dư đầu kỳ", rồi từng dòng phát sinh, rồi dòng "Cộng phát sinh" và dòng "Số dư cuối kỳ". Mỗi dòng phát sinh có ngày hạch toán, số bút toán, số chứng từ, diễn giải. Dòng phát sinh còn có tài khoản đối ứng, Nợ, Có, **số dư** sau dòng. Mỗi số dư khác 0 ghi kèm chữ Nợ hoặc Có, kể cả dòng Số dư đầu kỳ, Số dư cuối kỳ và sổ chi tiết. Khoảng ngày không trùng kỳ thì Số dư đầu kỳ là số dư cuối ngày liền trước "từ ngày"; Cộng phát sinh và Số dư cuối kỳ tính đến hết "đến ngày". Ví dụ: xem 111 từ 10/01/2027 đến 20/01/2027, cuối ngày 09/01 dư Nợ 50.000.000 đ thì Số dư đầu kỳ hiện "50.000.000 Nợ".
4. Người dùng lọc sổ cái theo **đối tác**, nhân viên, phòng ban, dự án, hạng mục chi phí hoặc nguồn tiền để có sổ chi tiết. Ô lọc Đối tác tìm theo mã, mã cũ, tên, tên gọi khác, mã số thuế (FIN-03 4.1 bước 3). Sổ chi tiết theo đối tác có ô chọn "Hiện mã đối tác: Mã hiện tại / Mã lúc ghi sổ", mặc định Mã hiện tại (FIN-03 4.10 bước 6). Ô lọc Nhân viên liệt kê cả hồ sơ Đã nghỉ việc, kèm nhãn "Đã nghỉ việc"; giới hạn tìm đích danh chỉ áp khi lập bút toán. Dòng bút toán giữ mã nhân viên. Tên hiện theo hồ sơ ở FIN-01. Với tài khoản 334, ô lọc này theo QT-59 d.
5. Người dùng chọn **tài khoản cấp trên**: hệ thống gộp **số phát sinh** và số dư của mọi tài khoản con (QT-34). Riêng tài khoản 4111 thì gộp cả số ghi thẳng vào 4111 và số của các tài khoản con. Với **tài khoản lưỡng tính**, sổ cái hiện số dư sau từng dòng của cả tài khoản. **Dư Nợ**, **dư Có** theo đối tượng xem ở 4.8 (QT-73).
6. Với tài khoản theo dõi **nguyên tệ**, hệ thống hiện thêm cột loại tiền, số tiền nguyên tệ, **tỷ giá**.
7. Người có quyền Xem bấm "In". Hệ thống tạo bản in của sổ đang xem: Sổ Nhật ký chung mẫu S03a-DN, sổ cái mẫu S03b-DN, hoặc sổ chi tiết theo bộ lọc đang chọn. Đầu bản in ghi công ty, khoảng thời gian, bộ lọc, người in, thời điểm in. Kỳ chưa khóa thì bản in có thêm chữ "Kỳ chưa khóa, số liệu còn thay đổi". Cuối bản in có chỗ ký của người lập sổ, kế toán trưởng và người đại diện theo pháp luật. Mỗi lần in, hệ thống ghi một dòng nhật ký truy cập, thao tác In (FIN-21 FIN_Nhat ky va kiem toan). In đi theo ô Xem (FIN-01 QT-29 f).
8. Người dùng lọc, tìm bút toán. Bộ lọc gồm: kỳ, khoảng ngày, trạng thái, loại bút toán, loại chứng từ, tài khoản, đối tượng, người lập, và "Thiếu tệp" để tìm bút toán mang nhãn Thiếu tệp, tức bút toán cần tệp mà chưa có tệp đính kèm nào còn gắn (QT-11 e). Ô tìm theo số bút toán, số chứng từ, diễn giải. Mặc định hiện kỳ hiện tại, mới nhất ở trên, 50 dòng mỗi trang.
9. Người dùng bấm một bút toán. Hệ thống mở trang chi tiết gồm các phần:<br>- Thông tin chung, gồm người lập, người sửa sau cùng, người ghi sổ, thời điểm ghi sổ và số bút toán, số chứng từ (QT-08, QT-62);<br>- Các dòng **Nợ** **Có** kèm tổng Nợ và tổng Có;<br>- Tệp đính kèm, Bút toán liên quan (bút toán đảo hoặc bút toán gốc, QT-23), Lịch sử sửa với liên kết "Xem bản chụp" (QT-29);<br>- Trao đổi (từ Release 1, FIN-05 QT-30): khung trao đổi của bút toán; ai xem được bút toán thì xem, viết và nhắc tên được;<br>- Lưu chuyển tiền: các **dòng tiền** kèm chỉ tiêu và nguồn chỉ tiêu (QT-78). Người có quyền Ghi sổ sửa chỉ tiêu ngay tại đây khi kỳ còn mở (4.14);<br>- Lịch sử thay đổi lấy từ FIN-21 FIN_Nhat ky va kiem toan;<br>- Các nút "Sửa", "Hủy bút toán", "Ghi đảo" cho người đủ quyền (4.5), nút "In phiếu kế toán" và "Nhân bản" (QT-77).
10. Người dùng chọn thẻ "Bút toán nháp và đã hủy". Hệ thống hiện bút toán Nháp và **bảng kê bút toán đã hủy** của công ty, lọc được theo **năm tài chính**, sắp theo số bút toán. Các bút toán này chưa lên sổ: không có trong Sổ Nhật ký chung, sổ cái và số dư (QT-06). Mỗi dòng có số bút toán, ngày hạch toán, loại chứng từ, số chứng từ, diễn giải, tổng phát sinh, trạng thái; bút toán Đã hủy có thêm người hủy, thời điểm hủy, lý do (QT-28). Bấm một dòng thì mở trang chi tiết như bước 9.
11. Người có quyền Xuất dữ liệu ở hàng FIN-02 FIN_Danh muc ke toan bấm "Xuất sang MISA" (FIN-02 QT-89 a, QT-61 e). Hộp thoại có ô chọn kỳ, ô đánh dấu "Chỉ bút toán chưa có trong lượt xuất nào" (mặc định Không, FIN-02 QT-89 j) và câu nhắc "Hãy xuất danh bạ đối tác mới trong kỳ (FIN-03) và nhập vào MISA trước khi nhập tệp này" (FIN-02 QT-89 n). Người dùng bấm "Xuất". Hệ thống lập tệp Excel gồm các bút toán Đã ghi sổ và Đã bị đảo của kỳ, số hiệu tài khoản đã đổi sang tài khoản MISA, theo mẫu tệp nhập chứng từ của MISA (FIN-02 QT-89 b, c). Việc này không phải chuyển sổ. Ở Release 0, nhãn "Cần xuất lại" mất khi bút toán đã sửa nằm trong lượt xuất này (FIN-02 QT-89 m, QT-26 f). Hệ thống ghi một dòng nhật ký truy cập.
12. Trang Tổng hợp của nhóm Kế toán có hai ô. Bút toán nháp: số bút toán đang Nháp, bấm thì mở thẻ "Bút toán nháp và đã hủy". Đối soát: kết quả lượt đối soát gần nhất và số dòng chênh lệch chưa xử lý, bấm thì mở Đối soát số dư (4.13).
13. Người có quyền Xem bấm "Xuất Excel" ở thẻ "Sổ cái" (sổ cái hoặc sổ chi tiết theo bộ lọc đang chọn). Hệ thống lập tệp Excel có đúng các dòng, cột và số dư đang hiện, đầu tệp ghi công ty, khoảng thời gian, bộ lọc, người xuất, thời điểm xuất. Dòng lương ẩn trên màn hình cũng ẩn trong tệp (QT-59 d, e). Hệ thống ghi một dòng nhật ký truy cập (QT-38).

**Luồng ngoại lệ**

1. 1a. Người dùng không có quyền Xem trên FIN-13 ở công ty đang làm việc mà mở thẳng đường dẫn: hiện "Bạn không có quyền xem sổ kế toán của Hoàn Long. Hãy liên hệ quản trị viên", không hiện số liệu, ghi nhật ký Bị từ chối (mục 2.1).
2. 1b. Người dùng mở đường dẫn tới bút toán, sổ hoặc lượt đối soát của công ty khác công ty đang làm việc, ví dụ từ tin Lark. Có quyền Xem ở công ty đó thì hệ thống chuyển công ty đang làm việc sang công ty đó rồi mở. Không có quyền thì hiện "Bạn không có quyền xem sổ kế toán của Mindra. Hãy liên hệ quản trị viên", không hiện số liệu, ghi nhật ký Bị từ chối.
3. 8a. Công ty chưa có bút toán nào: hiện "Mindra chưa có bút toán nào. Hãy bấm Thêm bút toán" kèm nút "Thêm bút toán" (nút này chỉ hiện với người có quyền Tạo).
4. 8b. Không có bút toán nào khớp bộ lọc: hiện "Không tìm thấy bút toán phù hợp. Hãy đổi điều kiện lọc" và nút "Thêm bút toán" (nút này chỉ hiện với người có quyền Tạo).
5. 9a. Bút toán Đã bị đảo: đầu trang hiện "Bút toán này đã bị đảo bởi BT-2027-00011" kèm liên kết tới **bút toán đảo**. Người có quyền Tạo có thêm nút "Lập lại bút toán đúng" (QT-77 g).
6. 9b. Bút toán loại Đảo: đầu trang hiện **bút toán gốc** và lý do, ví dụ "Bút toán đảo của BT-2027-00010. Lý do: Quy định bắt buộc phải đảo doanh thu".
7. 9c. Bút toán Đã sửa ít nhất một lần: phần Lịch sử sửa liệt kê từng lần, mỗi dòng có "Xem bản chụp" mở bản trước và bản sau chỉ để xem (QT-29).
8. 9d. Bút toán có **chứng từ nguồn**: hiện nút "Mở chứng từ nguồn". Ở Release 0 chưa có chứng từ nguồn nên chưa có nút này. **Bút toán lập tay** không có chứng từ nguồn.
9. 9e. Bút toán có **Phiếu kế toán** do hệ thống tự lập (QT-62): Thông tin chung hiện loại chứng từ "Phiếu kế toán", số chứng từ, **ngày chứng từ** và nhãn "Hệ thống tự lập". Phần Tệp đính kèm hiện **bảng tính căn cứ**, nên bút toán này không mang nhãn Thiếu tệp.
10. 9f. Bút toán Đã hủy: đầu trang hiện "Bút toán đã hủy, không thể hiện trên sổ" kèm người hủy, thời điểm hủy. Bút toán không có nút sửa, hủy, ghi đảo; chỉ có "In phiếu kế toán" và "Nhân bản".
11. 9g. Từ Release 3, bút toán do Chốt kỳ sinh (loại Kết chuyển, Hệ thống tự sinh): không có nút "Sửa", "Xóa", "Ghi sổ"; đầu trang hiện câu ở QT-26 e.
12. 11a. Kỳ đã chọn chưa có bút toán Đã ghi sổ: hiện "Kỳ 01/2027 chưa có bút toán đã ghi sổ để xuất. Hãy chọn kỳ khác"; không lập tệp.
13. 11b. Bút toán đã xuất mà bị sửa thẳng sau đó: hàng của bút toán hiện nhãn "Cần xuất lại", và đầu màn hiện "Có 1 bút toán cần xuất lại sang MISA" (QT-26 f). Bút toán đã xuất mà bị hủy: nhãn hiện ở bảng kê bút toán đã hủy và được đếm vào câu đầu màn (QT-28 f).
14. 2a. Bút toán Nháp và Đã hủy không hiện trên sổ (QT-06). Bút toán Đã bị đảo và **bút toán đảo** của nó cùng hiện, mỗi bút toán ở ngày hạch toán của mình.
15. 3a. Tài khoản không có phát sinh trong khoảng thời gian: vẫn hiện **số dư đầu kỳ**, **số dư cuối kỳ** và dòng "Không có phát sinh trong kỳ".
16. 3b. (đã bỏ theo quyết định họp 10/12/2026): số của bút toán số dư đầu kỳ nằm trong dòng "Số dư đầu kỳ".
17. 4a. Lọc theo đối tác hoặc nhân viên: số dư đầu kỳ và cuối kỳ lấy từ **số dư theo đối tượng**. <br>Lọc theo nguồn tiền: sổ hiện số dư đầu kỳ, phát sinh và số dư cuối kỳ của nguồn tiền đó. Số dư đầu kỳ = dòng số dư đầu kỳ có nguồn tiền đó + các dòng phát sinh của nguồn tiền trước khoảng đang xem. <br>Lọc theo phòng ban, dự án, hạng mục chi phí: sổ chỉ hiện phát sinh và cộng phát sinh.
18. 4b. Lọc theo đối tác giữ lại sau khi gộp: sổ gồm cả số phát sinh đã ghi cho đối tác bị gộp (QT-37).
19. 4c. Người dùng gõ mã cũ ở ô lọc Đối tác, ví dụ "KH-03" sau khi KH-03 đã gộp vào DT00015. Ô chọn hiện DT00015 kèm dòng "KH-03 đã gộp vào đối tác này". Gõ mã cũ của lần đổi mã, ví dụ "DT00126", thì hiện DT00200 kèm "DT00126 là mã cũ của đối tác này".
20. 4d. Người dùng cần xem riêng số đã ghi cho đối tác bị gộp, ví dụ để đối chiếu với sổ MISA cũ. Người dùng chọn "Theo mã gốc (không quy về đối tác giữ lại)" ở ô lọc Đối tác rồi chọn KH-03. Sổ chỉ hiện các dòng đã ghi cho KH-03, số dư đầu kỳ và cuối kỳ tính trên các dòng đó.
21. 2b. Công ty có sự cố sửa dữ liệu chưa giải quyết: đầu trang hiện "Sổ của Hoàn Long đang có sự cố sửa dữ liệu ở kỳ 10/2027, số liệu có thể đã bị sửa ngoài Finny". Câu không có số tiền (QT-31 f).
22. 1c. Người dùng chọn khoảng ngày có "đến ngày" trước "từ ngày": hệ thống không hiện sổ, hiện "Khoảng ngày chưa đúng. Hãy chọn đến ngày sau từ ngày". Hệ thống giữ khoảng ngày cũ cho tới khi người dùng sửa đúng.
23. 13a. Bộ lọc không có dòng nào để xuất: hiện "Không có dòng nào để xuất. Hãy đổi điều kiện lọc"; không lập tệp.
24. 11c. Kỳ có dòng ghi vào tài khoản mà quy tắc chuyển MISA còn Chưa chọn, hoặc tài khoản không có quy tắc ngầm định còn hiệu lực ở ngày hạch toán: không lập tệp, hiện mỗi tài khoản một dòng, ví dụ "Tài khoản 3386 chưa xác nhận nối MISA. Hãy xác nhận nối trước khi xuất" hoặc "Tài khoản 221 chưa có quy tắc ngầm định còn hiệu lực ở ngày 15/01/2027. Hãy thêm quy tắc rồi xuất lại" (FIN-02 QT-89 d).
25. 11d. Đánh dấu "Chỉ bút toán chưa có trong lượt xuất nào" mà kỳ không còn bút toán như vậy: không lập tệp, hiện "Kỳ 03/2027 không còn bút toán chưa xuất. Hãy bỏ đánh dấu để xuất lại cả kỳ" (FIN-02 QT-89 l).
26. 11e. Kỳ đã chọn là kỳ nhập bù: hộp thoại hiện "Kỳ 06/2026 là kỳ nhập bù, đã có trên MISA. Xuất lại có thể nhân đôi số liệu" với nút "Vẫn xuất" và "Không"; không chặn (FIN-02 QT-89 o).
27. 11f. Nút "Xuất sang MISA" không hiện với người không có quyền Xuất dữ liệu ở hàng FIN-02 (QT-61 e).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giám đốc Mindra có quyền Xem trên FIN-13 FIN_But toan va so cai ở Mindra, không có ở Hoàn Long. Công ty đang làm việc là Hoàn Long. | Mở menu, rồi chuyển công ty ở thanh trên cùng. | Ở Hoàn Long menu không có nhóm Kế toán. Danh sách chuyển công ty có Mindra; chuyển sang Mindra thì xem được sổ của Mindra (QT-59 a, mục 2.1). |
| 2 | Hoàn Long có hai tài khoản ngân hàng trên 1121, trong đó có VCB-HL. | Lọc sổ cái 1121 theo nguồn tiền VCB-HL, kỳ 01/2027. | Sổ có số dư đầu kỳ, phát sinh và số dư cuối kỳ của VCB-HL; số dư cuối kỳ bằng sao kê ngày 31/01/2027 (ngoại lệ 4a). |
| 3 | Người giữ vai trò Xem báo cáo ở Hoàn Long. | Mở sổ cái 3341 kỳ 03/2027, lọc theo nhân viên. | Thấy số tiền; cột nhân viên hiện "Nhân viên (đã ẩn)", ô lọc Nhân viên không áp (QT-59 d). |
| 4 | Sổ cái 111 kỳ 01/2027 của Mindra, kỳ chưa khóa. | Bấm "In". | Bản in có mẫu S03b-DN, chữ "Kỳ chưa khóa, số liệu còn thay đổi" và chỗ ký; nhật ký truy cập có một dòng (bước 7). |
| 5 | Kế toán trưởng đang làm việc ở Hoàn Long, có quyền Xem ở cả hai công ty. | Bấm đường dẫn trong tin Lark tới lượt đối soát của Mindra. | Công ty đang làm việc chuyển sang Mindra, lượt đối soát mở đúng (ngoại lệ 1b). |
| 6 | BT-2027-00001 của Mindra Đã ghi sổ. | Giám đốc Mindra bấm "In phiếu kế toán". | Bản in có đủ các thông tin ở bước 9 và ô ký. Nhật ký truy cập có một dòng ghi lần in. |
| 7 | Kỳ 01/2027 của Mindra có 3 bút toán Đã ghi sổ. BT-2027-00001 đã xuất sang MISA rồi bị sửa thẳng. | Kế toán trưởng bấm "Xuất sang MISA", chọn kỳ 01/2027. | Tệp Excel có 3 bút toán. Trước khi xuất, BT-2027-00001 có nhãn "Cần xuất lại"; sau khi xuất, nhãn mất. Nhật ký truy cập có một dòng xuất. Không có tin gửi. |
| 8 | Sổ cái 112 kỳ 01/2027 của Mindra, lọc nguồn tiền VCB-MD. | Người có quyền Xem bấm "Xuất Excel". | Tệp Excel có đúng các dòng, số dư đầu kỳ, cộng phát sinh, số dư cuối kỳ như màn hình, kèm bộ lọc nguồn tiền VCB-MD. Nhật ký truy cập có một dòng xuất. |
| 9 | Sổ cái 111 kỳ 01/2027 của Mindra, bộ lọc không khớp dòng nào. | Bấm "Xuất Excel". | Hiện "Không có dòng nào để xuất. Hãy đổi điều kiện lọc"; không lập tệp (ngoại lệ 13a). |
