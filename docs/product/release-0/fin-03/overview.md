# FIN-03 Danh bạ đối tác: bối cảnh và tổng quan

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 1. Bối cảnh và thuật ngữ

**Nhóm công ty** có nhiều công ty (**pháp nhân**) cùng làm việc với một số khách hàng và **nhà cung cấp**. Nếu mỗi công ty tự giữ một danh sách riêng, cùng một đối tác sẽ có nhiều mã khác nhau. Khi đó báo cáo **công nợ** hợp nhất không cộng được, và việc **chuyển sổ** sang **MISA** dễ lệch. Finny giữ **một danh bạ chung**. Phần khác nhau giữa các công ty để ở **thiết lập theo pháp nhân**: **tài khoản theo dõi công nợ theo đối tượng**, hạn mức, **số ngày được nợ**.

Người trong ví dụ lấy theo FIN-01 mục 1 và FIN-01 QT-47:
- **Kế toán trưởng**: người làm kế toán duy nhất, giữ **vai trò** Kế toán và Kế toán trưởng ở cả hai công ty.
- **Tổng giám đốc** Hoàn Long.
- Giám đốc Mindra: giữ vai trò Tổng giám đốc tại Mindra.
- Trưởng bộ phận kinh doanh: giữ vai trò Quản lý và Người lập phiếu ở Hoàn Long, Người lập phiếu ở Mindra (FIN-01 QT-47.4).
- **Quản trị viên**: giữ vai trò Quản trị ở cả hai công ty, thêm Quản lý và Người lập phiếu ở Mindra.

Quyền nạp sẵn theo **ma trận quyền** (FIN-01 Bảng 4.11c):
- Người giữ vai trò Kế toán hoặc Kế toán trưởng có **quyền** Tạo, Sửa, Xóa, Xuất dữ liệu trên FIN-03 FIN_Danh ba doi tac. Vì vậy chỉ kế toán tạo đối tác mới.
- Người giữ vai trò Người lập phiếu, Quản lý, Tổng giám đốc, Xem báo cáo chỉ xem.
- Người không có quyền Tạo, Sửa cần thêm hoặc sửa một đối tác thì gửi kế toán qua Lark. Tin gồm tên, địa chỉ, mã số thuế hoặc số giấy tờ, kèm giấy tờ nếu có. Cách này dùng cả cho người không có ô nào ở FIN-03, như Thủ quỹ, Nhân sự. Kế toán tạo đối tác và gắn tệp; gợi ý trùng (QT-21) chặn việc tạo trùng.
- Người giữ vai trò Quản trị ở bất kỳ công ty nào không dùng được quyền Tạo, Sửa, Xóa ở FIN-03. Điều này đúng cả khi người đó giữ thêm vai trò có quyền đó.
- Hạn mức công nợ và số ngày được nợ là thiết lập, không phải số liệu kế toán. Người giữ vai trò Quản trị có quyền Xem qua vai trò khác thì vẫn xem được hai mục này. Số dư công nợ không hiện ở FIN-03 với người không giữ vai trò Kế toán, Kế toán trưởng (QT-11.1 b).
- Bật một ô quyền bất kỳ ở hàng FIN-03 thì Tổng giám đốc nhận ngay **thông báo kiểm soát** (FIN-01 QT-31.5, QT-40).

| Thuật ngữ | Nghĩa |
| --- | --- |
| **Nhóm công ty** | Hoàn Long (công ty mẹ) và các công ty con cùng dùng Finny, hiện có Mindra. |
| **Danh bạ đối tác** | Danh sách mọi đối tác, dùng chung cho cả nhóm công ty. Mọi chứng từ đều chọn đối tác từ danh sách này. Tương đương danh mục đối tượng (khách hàng, nhà cung cấp) trên MISA. |
| **Mã đối tác** | Mã Finny cấp cho mỗi đối tác để phân biệt và tìm nhanh. Mã không trùng nhau trong toàn nhóm công ty. Mã tự cấp gồm hai chữ DT và 5 chữ số; mã chuyển từ MISA giữ nguyên như bên MISA (QT-02, QT-16). Sau lần lưu đầu, mã chỉ đổi được qua một yêu cầu đổi mã (QT-24). Ví dụ: DT00125 là mã của Công ty TNHH Vật tư Minh An. |
| **Yêu cầu đổi mã** | Đề nghị đổi mã của một đối tác đã lưu, kèm mã mới và lý do. Mã chỉ đổi khi duyệt xong các bước theo QT-24. Trạng thái: Chờ duyệt, Đã duyệt, Bị từ chối, Đã rút (người gửi rút khi còn Chờ duyệt). Ví dụ: Kế toán trưởng đề nghị đổi DT00126 thành DT00200, lý do "Khớp mã bên MISA". Người gửi giữ vai trò Kế toán trưởng nên bỏ bước kế toán trưởng. Tổng giám đốc Hoàn Long hoặc Giám đốc Mindra duyệt bước Tổng giám đốc thì Công ty CP In Hoa Sen mang mã DT00200. |
| **Mã cũ** | Mã một đối tác từng dùng trước khi đổi mã hoặc trước khi bị gộp. Mã cũ không bao giờ cấp lại cho đối tác khác. Gõ mã cũ vào ô tìm kiếm vẫn ra đối tác đang dùng nó. Ví dụ: sau khi đổi mã, gõ DT00126 vẫn ra DT00200 Công ty CP In Hoa Sen. |
| **Loại đối tác** | Cho biết đối tác là Tổ chức (công ty, cơ quan) hay Cá nhân (một người). Tổ chức trong nước bắt buộc có mã số thuế, cá nhân thì không (QT-04). Ví dụ: Công ty CP In Hoa Sen là Tổ chức, ông Nguyễn Văn Bình là Cá nhân. |
| **Tư cách đối tác** | Cho biết đối tác là khách hàng, nhà cung cấp, hay cả hai. Người dùng chọn bằng hai ô Là khách hàng, Là nhà cung cấp, phải chọn ít nhất một ô (QT-03). Tư cách khác với **loại đối tác** (Tổ chức hay Cá nhân) và khác với **vai trò** của người dùng. Ví dụ: Công ty CP In Hoa Sen là nhà cung cấp; một công ty vừa mua vừa bán với Hoàn Long là cả hai. Tiếng Anh: partner role. |
| **Đối tác nước ngoài** | Đối tác đăng ký kinh doanh hoặc cư trú ở nước ngoài, đánh dấu bằng ô "Nước ngoài". Đối tác này không bắt buộc mã số thuế. Nếu có thì ghi mã số thuế hoặc số đăng ký kinh doanh ở nước sở tại (QT-04). Ví dụ: một công ty Singapore bán phần mềm cho Mindra. |
| **Số giấy tờ** | Số giấy tờ định danh của đối tác cá nhân: số căn cước công dân (viết tắt: CCCD) hoặc số hộ chiếu. Ô này chỉ hiện trên biểu mẫu khi loại đối tác là Cá nhân, và không bắt buộc. Ngoài ô đang nhập, số này luôn hiện dạng che, chỉ 4 số cuối (QT-34). Finny dùng số này trong ba việc:<br>- Khấu trừ thuế thu nhập cá nhân. Công ty giữ lại một phần tiền trả cho cá nhân để nộp thuế thay, nên phải ghi đúng người. <br>- Lập chứng từ chi tiền cho cá nhân. <br>- Làm một dấu hiệu gợi ý trùng. <br>Ví dụ: ông Nguyễn Văn Bình, mã DT00127, có số CCCD 001085012345. Sau này có người thêm đối tác "Nguyen Van Binh" với cùng số đó thì hệ thống hỏi "Có phải là DT00127 Nguyễn Văn Bình?". |
| **Hóa đơn** | Chứng từ do bên bán lập, ghi hàng hóa, dịch vụ đã bán và số tiền bên mua phải trả. Ngày hóa đơn là mốc để tính hạn thanh toán. Ví dụ: Minh An lập hóa đơn 11.000.000 đ ngày 10/01/2027 cho lô vật tư bán cho Hoàn Long. |
| **Phiếu chi** | Chứng từ ghi nhận một lần công ty chi tiền. Ví dụ: Hoàn Long lập phiếu chi 11.000.000 đ để trả tiền vật tư cho Minh An. |
| **Ủy nhiệm chi** | Lệnh do công ty lập, yêu cầu ngân hàng của mình trích tiền chuyển vào tài khoản ngân hàng của người nhận. Tiếng Anh: payment order. Ví dụ: Hoàn Long lập ủy nhiệm chi để ngân hàng chuyển 11.000.000 đ vào tài khoản của Minh An tại Vietcombank. |
| **Khách hàng** | Bên mua hàng hóa, dịch vụ của nhóm công ty. Trên Finny là đối tác được đánh dấu "Là khách hàng". Chỉ đối tác này mới chọn được trên chứng từ bán hàng và thu tiền. Ví dụ: một công ty thuê Mindra làm phần mềm là khách hàng. |
| **Nhà cung cấp** | Bên bán hàng hóa, dịch vụ cho nhóm công ty. Trên Finny là đối tác được đánh dấu "Là nhà cung cấp". Chỉ đối tác này mới chọn được trên chứng từ mua hàng và chi tiền. Ví dụ: Minh An bán vật tư cho Hoàn Long nên là nhà cung cấp. |
| **Công ty trong nhóm** | Đối tác chính là một công ty khác trong nhóm. Dùng để nhận diện giao dịch nội bộ khi hợp nhất báo cáo (FIN-14 FIN_Bao cao tai chinh va hop nhat). Ví dụ: Hoàn Long mua dịch vụ của Mindra thì chọn đối tác Mindra. Đối tác này được đánh dấu Công ty trong nhóm, có pháp nhân tương ứng là Mindra. |
| **Giao dịch nội bộ** | Giao dịch mua bán, vay mượn, chuyển tiền giữa hai công ty trong cùng nhóm. Tiếng Anh: intercompany transaction. Ví dụ: Mindra lập hóa đơn 50.000.000 đ tiền dịch vụ phần mềm cho Hoàn Long. |
| **Hợp nhất báo cáo** | Cộng số liệu của các công ty trong nhóm thành một bộ báo cáo chung. Giao dịch nội bộ được loại bỏ trước để không tính trùng. Tên chuẩn: lập báo cáo tài chính hợp nhất. Ví dụ: khoản 50.000.000 đ Mindra bán cho Hoàn Long bị loại ra khi cộng doanh thu của cả nhóm. |
| **Kỳ đã khóa** | Kỳ kế toán (một tháng) đã khóa sổ kế toán; trên Finny gọi là khóa kỳ (FIN-02 FIN_Danh muc ke toan). Kỳ đã khóa thì không ghi sổ thêm, không sửa chứng từ có ngày thuộc kỳ đó. Ví dụ: tháng 1/2027 đã khóa thì không ghi sổ thêm được chứng từ ngày 15/01/2027. |
| **Tổng phát sinh** | Tổng số tiền đã ghi sổ vào một tài khoản trong một khoảng thời gian, tính riêng bên Nợ và bên Có. Tên chuẩn: tổng số phát sinh. Ví dụ: tháng 1/2027 Hoàn Long ghi sổ 4 hóa đơn mua của Minh An, tổng 44.000.000 đ. Tổng phát sinh bên Có của tài khoản 331 trong tháng là 44.000.000 đ. |
| **Công nợ** | Khoản tiền chưa thanh toán giữa một công ty và một đối tác. Gồm công nợ phải thu (khách hàng còn nợ công ty) và công nợ phải trả (công ty còn nợ nhà cung cấp). Ví dụ: Hoàn Long mua 11.000.000 đ vật tư của Minh An chưa trả tiền. Hoàn Long có công nợ phải trả 11.000.000 đ với Minh An. |
| **Tài khoản phải thu** | Tài khoản theo dõi số tiền khách hàng còn nợ công ty. Đó là tài khoản 131 Phải thu của khách hàng và các tài khoản chi tiết như 1311. Ví dụ: Mindra bán dịch vụ 50.000.000 đ chưa thu tiền thì số dư tài khoản 131 tăng 50.000.000 đ. |
| **Tài khoản phải trả** | Tài khoản theo dõi số tiền công ty còn nợ nhà cung cấp. Đó là tài khoản 331 Phải trả cho người bán và các tài khoản chi tiết như 3311. Ví dụ: Hoàn Long mua vật tư 11.000.000 đ của Minh An chưa trả tiền thì số dư tài khoản 331 tăng 11.000.000 đ. |
| **Tài khoản theo dõi công nợ theo đối tượng** | Tên chung của tài khoản phải thu và phải trả, dùng khi định khoản với một đối tác. Mỗi đối tác có thể khai tài khoản này riêng ở từng công ty. Không khai thì Finny dùng 131 cho khách hàng, 331 cho nhà cung cấp (QT-10). Ví dụ: tại Hoàn Long, Minh An được khai tài khoản phải trả 3311 thay cho 331. |
| **Số dư tổng hợp** | Số dư của cả một tài khoản, cộng chung mọi đối tác. Ví dụ: Hoàn Long nợ Minh An 34.000.000 đ và nợ In Hoa Sen 6.000.000 đ thì số dư tổng hợp tài khoản 331 là 40.000.000 đ. |
| **Số dư chi tiết** | Số dư của một tài khoản tách riêng theo từng đối tác. Cộng số dư chi tiết của mọi đối tác thì ra số dư tổng hợp. Ví dụ: trong 40.000.000 đ trên tài khoản 331, số dư chi tiết của Minh An là 34.000.000 đ, của In Hoa Sen là 6.000.000 đ. |
| **Đối chiếu công nợ** | Công ty và đối tác so số công nợ trên sổ hai bên để xác nhận khớp nhau. Việc này thường lập thành biên bản. Finny làm việc này ở FIN-08 FIN_Chi phi va phai tra, FIN-09. Ví dụ: cuối tháng 1/2027 Hoàn Long gửi Minh An biên bản xác nhận còn nợ 34.000.000 đ. |
| **Bù trừ công nợ** | Áp dụng cho đối tác vừa là khách hàng vừa là nhà cung cấp. Lấy khoản phải thu trừ vào khoản phải trả của đối tác đó, chỉ thanh toán phần chênh lệch. Ví dụ: một đối tác nợ Mindra 10.000.000 đ, Mindra nợ lại đối tác đó 4.000.000 đ. Bù trừ xong, đối tác chỉ còn nợ Mindra 6.000.000 đ. |
| **Số ngày được nợ** | Số ngày tính từ ngày hóa đơn đến hạn thanh toán. Có hai ô tính riêng. Phải thu là số ngày khách hàng được nợ công ty. Phải trả là số ngày công ty được nợ nhà cung cấp. Hai ô giống điều khoản thanh toán của khách hàng và của nhà cung cấp trên MISA (QT-09). Ví dụ: hóa đơn mua ngày 10/01/2027, số ngày được nợ phải trả 30 thì hạn thanh toán là 09/02/2027. |
| **Hạn mức công nợ** | Số dư phải thu tối đa cho phép với khách hàng tại một công ty, tức số tiền tối đa khách hàng được nợ. Tiếng Anh: credit limit. Ví dụ: hạn mức 500.000.000 đ, khách hàng đang nợ 480.000.000 đ. Lập thêm hóa đơn 50.000.000 đ thì vượt hạn mức. |
| **Thiết lập theo pháp nhân** | Các thiết lập riêng của một đối tác tại một công ty. Gồm tài khoản phải thu, tài khoản phải trả, hạn mức công nợ, số ngày được nợ. Danh bạ dùng chung, nhưng mỗi công ty có thể áp dụng điều kiện riêng với cùng một đối tác. Ví dụ: Minh An được nợ 30 ngày tại Hoàn Long nhưng 45 ngày tại Mindra. |
| **Tài khoản ngân hàng** | Tài khoản đối tác mở tại ngân hàng để nhận tiền, gồm ngân hàng, số tài khoản, chủ tài khoản, chi nhánh. Khác với tài khoản kế toán như 131, 331. Mỗi tài khoản ngân hàng ở trạng thái Đang dùng hoặc Ngừng dùng. Tài khoản Ngừng dùng không chọn được trên chứng từ mới (QT-27). Ví dụ: Minh An có tài khoản số 0011004567890 tại Vietcombank. |
| **Tài khoản ngân hàng mặc định** | Tài khoản ngân hàng Finny điền sẵn khi chi tiền cho đối tác. Mỗi đối tác có tối đa một, và tài khoản đó phải đang dùng. Ví dụ: Minh An có hai tài khoản ngân hàng. Tài khoản tại Vietcombank là mặc định nên phiếu chi cho Minh An tự điền tài khoản này. |
| **Trạng thái** | Tình trạng sử dụng của một đối tác:<br>- Đang dùng: chọn được trên chứng từ mới. <br>- Ngừng dùng: không chọn được trên chứng từ mới; chứng từ cũ giữ nguyên. <br>- Đã gộp: đối tác đã gộp vào một đối tác khác. Đối tác này không chọn được trên chứng từ mới, không dùng lại được. Bút toán đã ghi sổ trước đó vẫn lưu mã của nó. |
| **Nguồn tạo** | Cách một đối tác được tạo ra. Hệ thống tự ghi, người dùng không sửa. <br>- Nhập tay: thêm trên biểu mẫu đầy đủ. <br>- Tạo nhanh: tạo ngay trên chứng từ. <br>- Nhập Excel: tạo từ một lượt nhập nguồn Excel. <br>- Đồng bộ: lấy tự động từ hệ thống khác, qua một lượt nhập nguồn Đồng bộ. |
| **Gợi ý trùng** | Trước khi tạo mã đối tác mới, hệ thống tự tìm đối tác đã có giống với nó và hỏi "Có phải là …?". Việc này áp dụng ở mọi chỗ gõ tên đối tác, kể cả nhập Excel và đồng bộ. Hệ thống tìm trong mọi đối tác Đang dùng, Ngừng dùng, Đã gộp (QT-21). Dấu hiệu từ mạnh đến yếu: mã số thuế, số giấy tờ, số tài khoản ngân hàng, tên trùng hoặc gần giống, điện thoại hoặc email. Ví dụ: Kế toán trưởng gõ "Cty Minh An" với mã số thuế 0101234567. Hệ thống hỏi "Có phải là DT00125 Công ty TNHH Vật tư Minh An?". |
| **Tên chuẩn hóa** | Tên đối tác sau khi hệ thống tự đưa về một dạng chung để so trùng. Cách làm theo thứ tự: viết chữ thường, bỏ dấu, thay ký tự đặc biệt bằng khoảng trắng. Sau đó gộp nhiều khoảng trắng thành một, rồi bỏ đúng tám từ chỉ loại hình. Tám từ đó là: công ty, cty, TNHH, cổ phần, CP, MTV, thương mại, dịch vụ. Hệ thống tự tính, người dùng không nhập và không sửa. Hai tên chuẩn hóa gọi là gần giống khi tên này nằm trọn trong tên kia, tính theo từ nguyên vẹn. Ví dụ:<br>- "công ty tnhh abc", "Công ty TNHH ABC" và "ABC" đều có tên chuẩn hóa là "abc", nên trùng nhau. <br>- "Cty Minh An" có tên chuẩn hóa "minh an". Tên này nằm trọn trong "vat tu minh an" của Công ty TNHH Vật tư Minh An, nên hai tên gần giống. <br>- "dong a" nằm trọn trong "cong nghe dong a", nhưng không nằm trọn trong "dong anh". <br>- "Phong ve SaoBay" có tên chuẩn hóa "phong ve saobay", khác "phong ve sao bay" của "Phòng vé Sao Bay" nên không gợi ý theo tên. Hai đối tác này vẫn được gợi ý nếu trùng mã số thuế, điện thoại hoặc email. |
| **Tên gọi khác** | Cách viết khác của tên một đối tác, lưu lại để lần sau gõ cách viết đó hệ thống nhận ra ngay. Tên gọi khác chỉ dùng để tìm và gợi ý; chứng từ và sổ luôn hiện tên chính. Tên gọi khác sinh ra trong ba trường hợp:<br>- Người dùng chọn "Dùng đối tác này" ở gợi ý trùng. <br>- Gộp đối tác. <br>- Đổi tên đối tác đã có chứng từ ghi sổ (QT-26). <br>Tên gọi khác hiện ở trang chi tiết đối tác. Người có quyền Sửa xóa được dòng sinh từ "Dùng đối tác này", không xóa được dòng sinh từ gộp và đổi tên (4.3 bước 5). Ví dụ: "Cty Minh An" là tên gọi khác của DT00125 Công ty TNHH Vật tư Minh An. Tiếng Anh: alias. |
| **Gộp đối tác** | Nhập hai mã đối tác thành một, sau khi kế toán xác nhận hai mã là cùng một đối tượng. Đối tác bị trùng chuyển sang "Đã gộp". Chứng từ chưa ghi sổ, hợp đồng, tài khoản ngân hàng, thiết lập chuyển sang đối tác giữ lại. Bút toán đã ghi sổ không bị sửa. Sổ chi tiết và báo cáo tự cộng số của đối tác bị gộp về đối tác giữ lại (FIN-13 QT-37). Ví dụ: gộp DT00131 Cty Minh An vào DT00125. 2 phiếu chi nháp chuyển sang DT00125. 4 hóa đơn đã ghi sổ vẫn lưu DT00131, nhưng hiện dưới DT00125 trên báo cáo công nợ. Tiếng Anh: merge. |
| **Đối tác bị gộp** | Đối tác khai trùng. Sau khi gộp, đối tác này ở trạng thái Đã gộp và không dùng nữa; mã của nó không cấp lại cho đối tác khác. Ví dụ: DT00131 trong ví dụ trên. |
| **Đối tác giữ lại** | Đối tác tiếp tục được dùng sau khi gộp, do kế toán chọn. Đối tác này nhận chứng từ chưa ghi sổ, tài khoản ngân hàng, thiết lập và tên gọi khác của đối tác bị gộp. Mọi báo cáo theo đối tác quy về nó. Ví dụ: DT00125 trong ví dụ trên. |
| **Đề xuất gộp** | Bản ghi nêu một cặp đối tác đều đã có mã, có dấu hiệu là cùng một đối tượng. Bản ghi kèm căn cứ và chờ kế toán quyết. Đề xuất sinh ra theo ba cách (QT-23):<br>- Hệ thống tự rà ra. <br>- Người dùng bấm "Đề xuất gộp". <br>- Người không phải kế toán vẫn tạo mới dù có gợi ý trùng. <br>Đề xuất chưa làm thay đổi gì. Kế toán xác nhận thì mới gộp. Kế toán từ chối thì hai đối tác giữ nguyên, và cặp đó thành cặp đã ghi nhớ. Đề xuất Chờ xác nhận không chặn xóa đối tác (QT-12). Ví dụ: hệ thống đề xuất gộp DT00131 với DT00125 vì hai đối tác cùng mã số thuế 0101234567. |
| **Cặp đã ghi nhớ** | Một cặp đối tác mà kế toán đã nói "không phải một đối tượng". Hệ thống không tự đề xuất gộp cặp đó nữa. Cặp đã ghi nhớ sinh ra theo hai cách:<br>- Kế toán chọn "Không phải, tạo mới" khi có gợi ý trùng. <br>- Kế toán từ chối một đề xuất gộp. <br>Người dùng vẫn tự bấm "Đề xuất gộp" cho cặp này được. Cặp đã ghi nhớ không chặn xóa đối tác. Khi một trong hai đối tác bị xóa, cặp này bị xóa theo (QT-12). Ví dụ: kế toán chọn "Không phải, tạo mới" khi tạo DT00131. Cặp DT00131 với DT00125 thành cặp đã ghi nhớ. |
| **Lệch danh tính** | Dấu hệ thống tự gắn cho một đề xuất gộp. Chỉ cần một trong hai điều:<br>- Hai đối tác đều có mã số thuế mà khác nhau. <br>- Hai đối tác đều có số giấy tờ mà khác nhau. <br>Có dấu này vẫn gộp được. Màn hình gộp hiện cảnh báo đỏ, và kế toán phải nhập nội dung xác minh. Thông báo kiểm soát và báo cáo ngoại lệ đánh dấu riêng lần gộp này. Ví dụ: một công ty đổi mã số thuế sau khi tách doanh nghiệp, nên có hai mã đối tác với hai mã số thuế. Kế toán gọi điện xác minh, rồi ghi "Đã xác nhận với bên bán, đổi mã số thuế từ tháng 3/2026" trước khi gộp. |
| **Tuổi nợ** | Số ngày một khoản công nợ đã quá hạn thanh toán. Tuổi nợ thường chia nhóm 1 đến 30 ngày, 31 đến 60 ngày, trên 60 ngày để biết khoản nào cần xử lý trước. Ví dụ: hóa đơn có hạn thanh toán 09/02/2027, đến ngày 11/03/2027 chưa trả thì tuổi nợ là 30 ngày. |
| **Bản chụp dữ liệu** | Bản sao toàn bộ thông tin của đối tác bị gộp tại thời điểm gộp, lưu lại chỉ để xem. Tiếng Anh: snapshot. Ví dụ: sau khi gộp DT00131, vẫn tra được tên, mã số thuế, tài khoản ngân hàng của DT00131 như lúc trước khi gộp. |
| **Lịch sử gộp** | Bản ghi Finny lưu cho mỗi lần gộp đối tác. Bản ghi gồm: gộp đối tác nào vào đối tác nào, căn cứ đề xuất, kế toán nào xác nhận và lúc nào. Bản ghi còn có số chứng từ chưa ghi sổ đã chuyển và bản chụp dữ liệu. Dùng để tra cứu, vì gộp không hoàn tác được. Người có quyền Xem đọc lịch sử gộp ở trang chi tiết của đối tác bị gộp và đối tác giữ lại (4.3 bước 6). Ví dụ: lịch sử gộp DT00131 vào DT00125 ghi căn cứ trùng mã số thuế, người xác nhận là Kế toán trưởng, 2 chứng từ đã chuyển. |
| **Liên kết với hệ thống ngoài** | Cặp ghép giữa một đối tác trên Finny và mã của đối tác đó ở một hệ thống khác. Nhờ cặp ghép này, lần đồng bộ sau nhận ra đúng đối tác. Ở FIN-04 FIN_Ket noi he thong gọi là liên kết mã. Ví dụ: DT00125 trên Finny ghép với mã của Minh An bên Lark. |
| **Danh mục ngân hàng** | Danh sách ngân hàng tại Việt Nam Finny nạp sẵn khi cài đặt, gồm mã, tên, tên viết tắt, mã SWIFT. Danh mục có thêm một dòng "Ngân hàng nước ngoài". Release 0 không có màn hình danh mục riêng: người dùng xem danh mục ngay trong ô chọn Ngân hàng (QT-31). Ví dụ: Vietcombank, mã SWIFT BFTVVNVX. |
| **Lời nhắc đổi mã bên MISA** | Lời nhắc hệ thống đưa ra đúng một lần. Lúc đưa ra: ngay khi mã mới của một đối tác có hiệu lực, hoặc ngay khi gộp hai đối tác. MISA vẫn là sổ chính thức và không tự biết Finny đã đổi mã hay gộp. Vì vậy người dùng phải tự làm việc đó bên MISA của từng công ty. Finny không theo dõi việc này đã làm hay chưa, và không nhắc lại (QT-25, QT-13.7). Ví dụ: DT00126 đổi thành DT00200 thì màn hình hiện "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200". |
| **Đối tác đã có chứng từ ghi sổ** | Đối tác thỏa một trong ba điều: <br>- Có số dư đầu kỳ ở một công ty. <br>- Có bút toán đã ghi sổ. <br>- Là đối tác giữ lại của một đối tác bị gộp có một trong hai thứ trên. <br>QT-26, QT-27.3, QT-32 b và luồng sửa 4.2 (S3a, S3b) dùng đúng nghĩa này. Ví dụ: NCC-08 chỉ có số dư đầu kỳ 4.000.000 đ vẫn là đối tác đã có chứng từ ghi sổ. |
| **Nhóm đối tác** | Nhóm để lọc và xem đối tác theo loại, như nhóm khách hàng, nhóm nhà cung cấp trên MISA. Release 0 một tầng, không có nhóm cha. Một đối tác thuộc một hoặc nhiều nhóm (QT-35). Ví dụ: nhóm "VT Vật tư xây dựng" gồm DT00125 Minh An. |
| **Mã số thuế** | Dãy số cơ quan thuế cấp cho một công ty hoặc cá nhân, in trên hóa đơn. Ví dụ (số giả): An Phát 0108765432; Mindra 0109876543; Hoàn Long 0105678901. |


## 2. Tổng quan chức năng

### 2.1 Tác nhân

| Tác nhân | Mô tả |
| --- | --- |
| Người có **quyền** Xem | Xem và tìm **đối tác**, chọn đối tác trên **chứng từ**. |
| Người có quyền Tạo | Thêm đối tác, tạo nhanh đối tác trên chứng từ, nhập danh bạ từ Excel. Xử lý dòng Chờ chọn của **lượt nhập**, tạo **đề xuất gộp**. Với ma trận quyền nạp sẵn, chỉ vai trò Kế toán và Kế toán trưởng có quyền này; người khác cần đối tác mới thì nhờ kế toán tạo. |
| Người có quyền Sửa | Sửa đối tác, gửi **yêu cầu đổi mã**. Thêm và sửa **tài khoản ngân hàng**, đổi **tài khoản ngân hàng mặc định**, sửa **thiết lập theo pháp nhân**. Xóa tên gọi khác, gắn và gỡ tệp, thêm và sửa **nhóm đối tác**, bấm "Hiện" để xem đủ số đã che. |
| Người có quyền Xóa | Ngừng dùng, dùng lại, xóa đối tác; ngừng dùng, dùng lại, xóa tài khoản ngân hàng. |
| Người có quyền Xuất dữ liệu | Xuất danh bạ ra Excel theo mẫu nhập danh mục của MISA (QT-36). Nạp sẵn cho vai trò Kế toán và Kế toán trưởng. |
| Kế toán | Người giữ **vai trò** Kế toán hoặc **Kế toán trưởng** tại công ty đang làm việc. Xác nhận hoặc từ chối **gộp đối tác**. |
| Kế toán trưởng | Người giữ vai trò Kế toán trưởng tại công ty của yêu cầu đổi mã. Duyệt bước kế toán trưởng của yêu cầu đổi mã; nhận **lời nhắc đổi mã bên MISA** qua Lark. |
| Tổng giám đốc | Người giữ vai trò Tổng giám đốc tại một công ty: Tổng giám đốc Hoàn Long ở Hoàn Long, Giám đốc Mindra ở Mindra. Duyệt bước Tổng giám đốc của yêu cầu đổi mã thuộc công ty mình (QT-24.2). Nhận **thông báo kiểm soát** của FIN-03 FIN_Danh ba doi tac (QT-32). |
| Hệ thống | Tự rà đề xuất gộp hằng đêm, nhắc người duyệt yêu cầu đổi mã, tạo lượt nhập nguồn **Đồng bộ**. |

Tác nhân gọi theo quyền (QT-19). Riêng gộp đối tác và duyệt đổi mã gọi theo vai trò (QT-19, QT-24.2). Vai trò nào có quyền nào thì theo **ma trận quyền** ở FIN-01.

### 2.2 Biểu đồ use case tổng quan

```mermaid
flowchart LR
    NX([Quyền Xem])
    QT([Quyền Tạo])
    QS([Quyền Sửa])
    QX([Quyền Xóa])
    QXD([Quyền Xuất dữ liệu])
    KE([Kế toán])
    KTT([Kế toán trưởng])
    TGD([Tổng giám đốc])
    HT([Hệ thống])
    UC1(Xem danh sách và tìm đối tác)
    UC2(Xem chi tiết đối tác)
    UC3(Thêm và sửa đối tác)
    UC4(Tạo nhanh đối tác trên chứng từ)
    UC5(Khai báo tài khoản ngân hàng)
    UC6(Nhập danh bạ từ Excel)
    UC7(Sửa thiết lập theo pháp nhân)
    UC8(Ngừng dùng và xóa đối tác)
    UC9(Gộp đối tác trùng)
    UC10(Đổi mã đối tác)
    NX --- UC1
    QXD --- UC1
    NX --- UC2
    QT --- UC3
    QS --- UC3
    QT --- UC4
    QS --- UC5
    QX --- UC5
    QT --- UC6
    KE --- UC6
    HT --- UC6
    QS --- UC7
    QX --- UC8
    QT --- UC9
    KE --- UC9
    HT --- UC9
    QS --- UC10
    KTT --- UC10
    TGD --- UC10
    HT --- UC10
```

