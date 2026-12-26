# FIN-01 Quản trị hệ thống và phân quyền: bối cảnh và tổng quan

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.
>
> Cập nhật 2026-12-25 (TASK-1353), chép lại từ `finny-tai-lieu-ba/docs/r0-fin-01.md` @5f69317: thuật ngữ "Đề nghị đổi tài khoản nhận lương", "Hỏi lại mật khẩu"; tác nhân Người dùng, Kế toán trưởng, Trưởng bộ phận nhân sự (dòng mới), Tổng giám đốc; sơ đồ tổng quan (nút Trưởng bộ phận nhân sự và ba đường nối tới "Đề nghị đổi tài khoản nhận lương"); dòng 7 và 11 của bảng thủ tục. Hai chỗ còn theo bản cũ vì bản BA không có đoạn tương ứng để chép: gạch đầu dòng "Tài khoản nhận lương là chỗ dễ bị lợi dụng nhất" ở mục 1 và ví dụ của thuật ngữ COSO (đều còn ghi Nhân sự gửi, Kế toán trưởng duyệt).

## 1. Bối cảnh và thuật ngữ

Finny phục vụ hai **pháp nhân** là Hoàn Long (**công ty mẹ**) và Mindra (**công ty con**). Mỗi công ty có **sổ kế toán** riêng. **MISA** vẫn là sổ chính thức của hai công ty; Finny là phần mềm nội bộ.

Vì vậy FIN-01 FIN_Quan tri va phan quyen giữ cách làm gần MISA:

- **ma trận quyền** là danh sách đánh dấu theo **vai trò**;
- mọi thay đổi trên FIN-01 có hiệu lực ngay, không có việc nào chờ **Tổng giám đốc** xác nhận;
- việc nào có rủi ro lớn thì chặn hẳn bằng **khóa cứng** (Bảng 3.1a). Ví dụ: **quản trị viên** không tự gán vai trò cho mình và không gán vai trò Tổng giám đốc (QT-45.3).

Hai công ty rất nhỏ, một người làm nhiều việc. Tài liệu chỉ ghi chức vụ, không ghi tên người. Người của hai công ty:

Hoàn Long (công ty mẹ):

- Tổng giám đốc Hoàn Long: **người đại diện theo pháp luật** của Hoàn Long, giữ vai trò Tổng giám đốc tại Hoàn Long.
- Kế toán trưởng: người làm kế toán duy nhất của cả hai công ty, có hồ sơ **nhân viên** ở Hoàn Long. Người này giữ vai trò Kế toán và Kế toán trưởng ở cả hai công ty, và đứng tên kế toán trưởng của cả hai. Mindra không có kế toán riêng.
- Trưởng bộ phận **nhân sự**: làm cho cả hai công ty, có **hồ sơ nhân viên** ở Hoàn Long. Người này giữ vai trò **Nhân sự** ở cả hai công ty, thêm vai trò Quản lý và Người lập **phiếu** ở Hoàn Long.
- Trưởng bộ phận kinh doanh: làm cho cả hai công ty, có hồ sơ nhân viên ở Hoàn Long. Người này giữ vai trò Quản lý và Người lập phiếu ở Hoàn Long, vai trò Người lập phiếu ở Mindra.
- Pháp chế: làm theo hợp đồng dịch vụ, không phải nhân viên. Không có hồ sơ nhân viên và không có tài khoản Finny.

Mindra (công ty con):

- Giám đốc Mindra: người đại diện theo pháp luật của Mindra, giữ vai trò Tổng giám đốc tại Mindra.
- Trưởng bộ phận chiến lược: giữ vai trò Quản lý và Người lập phiếu tại Mindra.
- Quản trị viên: trưởng bộ phận phát triển và **quản trị viên** của cả hai công ty. Người này giữ vai trò Quản trị ở cả hai công ty, thêm vai trò Quản lý và Người lập phiếu ở Mindra (QT-45.1).
- Trưởng bộ phận QC: giữ vai trò Quản lý và Người lập phiếu tại Mindra.

Hai công ty chưa có **thủ quỹ**. Kế toán trưởng là người giữ quỹ của mọi nguồn tiền, cả tiền mặt và tài khoản ngân hàng, và trực tiếp thu chi tiền mặt.

Ví dụ về một người dùng không làm kế toán dùng Trưởng bộ phận QC của Mindra.

Ba điều cần nhớ khi đọc phần quy tắc:

- Bất kiêm nhiệm. Luật Kế toán không cho thủ quỹ làm kế toán trong cùng một công ty (nguyên tắc **bất kiêm nhiệm**), trừ doanh nghiệp rất nhỏ. Finny thể hiện ngoại lệ này bằng ô **Được kiêm nhiệm** trên pháp nhân; Hoàn Long và Mindra đều có đánh dấu ô này. Finny thêm một cặp kiểm soát nội bộ: người làm kế toán không giữ vai trò Tổng giám đốc (QT-27, QT-36).
- Quản trị viên quản lý tài khoản và **quyền**, không đụng số liệu kế toán. Vai trò Quản trị không xem số liệu kế toán, không sửa **phòng ban**, hồ sơ nhân viên (QT-31.6). Người giữ vai trò Quản trị không có quyền nào ở **phân hệ** chứa số liệu kế toán, kể cả **ghi sổ**, **khóa kỳ**, **xem lương cá nhân** (QT-31.5). Quản trị viên chỉ được giữ thêm vai trò Quản lý và Người lập phiếu, ở công ty có đánh dấu **Được kiêm nhiệm** (QT-45.1). Người giữ vai trò Nhân sự khai báo hồ sơ nhân viên và **phòng ban**. Người giữ vai trò Kế toán, Kế toán trưởng, Tổng giám đốc, Quản trị chỉ xem hồ sơ nhân viên (QT-23.1, QT-45.1).
- **Tài khoản nhận lương** là chỗ dễ bị lợi dụng nhất. Không ai nhập hay sửa thẳng được, kể cả lần nhập đầu. Người giữ vai trò Nhân sự gửi đề nghị theo giấy tờ ngân hàng của nhân viên, Kế toán trưởng duyệt, và nhân viên luôn nhận email báo (QT-44).

Release 0 đăng nhập bằng email và mật khẩu, chưa có **xác thực hai lớp** (QT-03a). **Người dùng**, phòng ban, nhân viên khai báo thủ công.

| Thuật ngữ | Nghĩa |
| --- | --- |
| **Kế thừa tác nhân** | Cách vẽ trong biểu đồ use case (UML: actor generalization). Một tác nhân chung, như Người dùng, gồm nhiều tác nhân cụ thể hơn. Tác nhân cụ thể làm được mọi việc của tác nhân chung, cộng thêm việc riêng. Ví dụ: Trưởng bộ phận nhân sự là Nhân sự nhưng cũng là Người dùng, nên vẫn đăng nhập và đổi mật khẩu như mọi người. |
| **Chuẩn tham chiếu** | Văn bản pháp luật hoặc chuẩn quốc tế mà một thủ tục của FIN-01 làm theo, đã thu nhỏ cho hai công ty nhỏ. Danh sách ở mục 2.3. Ví dụ: thủ tục đăng nhập theo NIST SP 800-63B. |
| **COSO** | Khung kiểm soát nội bộ quốc tế. FIN-01 dùng nguyên tắc bất kiêm nhiệm của khung này (tiếng Anh: segregation of duties, còn gọi là tách bạch nhiệm vụ). Ví dụ: Trưởng bộ phận nhân sự, giữ vai trò Nhân sự, gửi đề nghị đổi tài khoản nhận lương. <br>Kế toán trưởng duyệt. |
| **ISO/IEC 27001** | Chuẩn quốc tế về an toàn thông tin. FIN-01 dùng phần kiểm soát truy cập: cấp quyền khi vào làm, thu hồi khi nghỉ, nguyên tắc ít quyền nhất, ghi nhật ký, truy cập khẩn cấp. Ví dụ: hết ngày nghỉ việc thì tài khoản tự khóa. |
| **NIST SP 800-63B** | Hướng dẫn của Viện Tiêu chuẩn và Công nghệ Hoa Kỳ về mật khẩu và đăng nhập. FIN-01 dùng cho quy tắc mật khẩu, khóa tạm và phiên. Ví dụ: không bắt đổi mật khẩu định kỳ. |
| **Nguyên tắc ít quyền nhất** | Mỗi người chỉ được cấp đúng quyền cần cho việc của mình (ISO/IEC 27001). Ví dụ: Trưởng bộ phận QC chỉ giữ vai trò Quản lý và Người lập phiếu, nên chỉ xem số liệu của Bộ phận QC, không xem cả công ty. |
| **Công ty mẹ** | Pháp nhân nắm vốn góp của một pháp nhân khác. Tiếng Anh: parent company. Quy tắc ở QT-15. Ví dụ: Hoàn Long là công ty mẹ của Mindra. |
| **Công ty con** | Pháp nhân có vốn góp do công ty mẹ nắm giữ. Tiếng Anh: subsidiary. Ví dụ: Mindra là công ty con của Hoàn Long. |
| **Tỷ lệ sở hữu** | Phần trăm vốn góp của công ty con mà công ty mẹ nắm giữ (QT-15). Ví dụ: Hoàn Long nắm 92% vốn góp của Mindra thì nhập 92,00. |
| **Người đại diện theo pháp luật** | Người thay mặt công ty ký kết và chịu trách nhiệm trước pháp luật. Tiếng Anh: legal representative. Trên Finny, đây là một thông tin của pháp nhân (QT-38). Ví dụ: Tổng giám đốc Hoàn Long là người đại diện theo pháp luật của Hoàn Long, Giám đốc Mindra là người đại diện theo pháp luật của Mindra. Ở FIN-21 FIN_Nhat ky va kiem toan, người này không xác nhận yêu cầu thay Tổng giám đốc nếu không giữ vai trò Tổng giám đốc (FIN-21 QT-36.2). |
| **Người phụ trách kế toán** | Người được giao phụ trách kế toán thay cho kế toán trưởng ở doanh nghiệp nhỏ, theo Nghị định 174/2016/NĐ-CP. Trên Finny, người này ghi ở ô Kế toán trưởng của pháp nhân (QT-38). |
| **Thủ quỹ** | Tên một vai trò trên Finny, dành cho người trực tiếp giữ tiền mặt và thu, chi tiền mặt (QT-37). Tiếng Anh: cashier. Vai trò này không bắt buộc có người giữ. Người giữ tiền của từng nguồn tiền là người giữ quỹ, khai ở FIN-02. Ví dụ: Hoàn Long và Mindra chưa có ai giữ vai trò Thủ quỹ. Kế toán trưởng là người giữ quỹ tiền mặt và tài khoản ngân hàng. |
| **Trưởng phòng** | Người đứng đầu một phòng ban, ghi ở ô Trưởng phòng của phòng ban (QT-17). Người giữ vai trò Quản lý, tức quản lý cấp phòng ban, xem được số liệu của phòng ban mình làm trưởng phòng (QT-26). Trưởng bộ phận là trưởng phòng của phòng ban có tên "Bộ phận …". Ví dụ: Trưởng bộ phận kinh doanh là trưởng phòng Bộ phận Kinh doanh của Hoàn Long. |
| **Cây phòng ban** | Sơ đồ tổ chức của một pháp nhân: mỗi phòng ban có thể nằm dưới một phòng ban cha và có nhiều phòng ban con. Ví dụ: Nhóm Bán hàng trực tuyến trực thuộc Bộ phận Kinh doanh. |
| **Nhân viên** | Người lao động làm việc cho một pháp nhân. Trên Finny, mỗi nhân viên có một **hồ sơ nhân viên** ở từng công ty mình làm việc. Ví dụ: Trưởng bộ phận QC có hồ sơ nhân viên ở Mindra. |
| **Nối hồ sơ với tài khoản** | Việc gắn một hồ sơ nhân viên với tài khoản người dùng của chính người đó. Việc này làm ở ô Tài khoản người dùng của hồ sơ (QT-21). Bỏ nối là gỡ tài khoản khỏi hồ sơ. Ví dụ: hồ sơ NV012 nối với tài khoản qc@mindra.vn. |
| **Dữ liệu cá nhân** | Thông tin gắn với một người cụ thể, được Luật Bảo vệ dữ liệu cá nhân 2025 bảo vệ. Danh sách trên hồ sơ nhân viên, ai được xem và mức của từng loại ở QT-21 và Bảng 3.0. Ví dụ: số CCCD 001190012345 của Trưởng bộ phận QC. |
| **Che dữ liệu** | Cách hiện một số nhạy cảm chỉ với 4 chữ số cuối, các chữ số khác thay bằng dấu sao. Người được phép bấm "Hiện" để xem đủ (QT-21a). Ví dụ: số tài khoản 0011009876543 hiện là *********6543. |
| **Mở lại đợt số dư đầu kỳ** | Việc cho một đợt số dư đầu kỳ đã xác nhận sửa được trở lại. Đợt số dư đầu kỳ là số dư lúc bắt đầu dùng Finny (FIN-13 FIN_But toan va so cai). Trên ma trận quyền, đây là ô Mở lại ở hàng FIN-13 (QT-39). |
| **Mở lại** | Tên một hành động trong ma trận quyền và trong nhật ký. Tiếng Anh: reopen. Hành động này dùng cho hai việc: mở lại kỳ đã khóa (ô ở hàng FIN-02 FIN_Danh muc ke toan). <br>Mở lại đợt số dư đầu kỳ đã xác nhận (ô ở hàng FIN-13). Hai ô bật, tắt riêng nhau (QT-39). Trong nhật ký, hai việc phân biệt bằng loại đối tượng là Kỳ kế toán hoặc Đợt số dư đầu kỳ. Ví dụ: ngày 27/01/2027 Kế toán trưởng mở lại đợt số dư đầu kỳ năm 2027 của Hoàn Long. Nhật ký có một dòng Mở lại, loại đối tượng Đợt số dư đầu kỳ. |
| **Xem lương cá nhân** | Tên một hành động trong ma trận quyền, chỉ có ô ở hàng FIN-07 FIN_Luong (Release 3): xem lương của từng người (QT-41). Ví dụ: Trưởng bộ phận QC thấy tổng lương của Bộ phận QC, nhưng không thấy lương riêng của từng người. |
| **Phát sinh** | Cách kế toán nói một đối tượng đã có số liệu được ghi nhận. Hồ sơ nhân viên đã phát sinh là hồ sơ đã có bút toán, số dư, phiếu hoặc chứng từ. Ví dụ: hồ sơ NV012 đã có bút toán tạm ứng thì đã phát sinh. |
| **Tài khoản người dùng** | Bộ thông tin để một người dùng đăng nhập Finny, gồm email và mật khẩu. Tiếng Anh: user account. Trong tài liệu này, chữ "tài khoản" đứng một mình (tài khoản Đã khóa, khóa tài khoản) là tài khoản người dùng. Tài khoản ngân hàng nhận lương luôn ghi đủ là "tài khoản nhận lương". |
| **Phân quyền** | Việc quy định ai được làm gì trên hệ thống. Tiếng Anh: authorization. Trên Finny gồm hai việc: đặt quyền cho từng vai trò trên ma trận quyền, và gán vai trò cho người dùng tại từng pháp nhân. |
| **Chín vai trò** | Chín vai trò cố định của Finny (QT-24, Bảng 4.11): <br>- Người lập phiếu: lập phiếu đề nghị thu, chi, từ Release 1. <br>- Kế toán. <br>- Kế toán trưởng. <br>- Quản lý: trưởng một phòng ban, xem số liệu phòng mình. Khác "quản lý trực tiếp" ghi trên hồ sơ nhân viên. <br>- Tổng giám đốc. <br>- Quản trị. <br>- Xem báo cáo: chỉ xem báo cáo của cả pháp nhân. <br>- Thủ quỹ. <br>- Nhân sự. <br>Ví dụ: Trưởng bộ phận QC giữ vai trò Quản lý và Người lập phiếu ở Mindra. |
| **Hành động** | Một loại việc làm được trên một phân hệ, là một cột của ma trận quyền. Danh sách mười ba hành động ở QT-29. Ở hàng FIN-01, ô Xóa nghĩa là khóa, mở khóa tài khoản và ngừng hoạt động, hoạt động lại pháp nhân. Finny không xóa người dùng, pháp nhân (QT-09, QT-16). Ví dụ: Xuất dữ liệu là tải số liệu ra tệp. |
| **Tệp căn cứ** | Văn bản doanh nghiệp tự xác nhận đạt tiêu chí doanh nghiệp siêu nhỏ, tải lên khi đánh dấu Được kiêm nhiệm (QT-36c). Tệp dạng PDF hoặc ảnh, tối đa 20 MB. Ví dụ: tệp Xac-nhan-sieu-nho-2027.pdf của Mindra. |
| **Gán vai trò theo pháp nhân** | Việc cho một người dùng giữ một vai trò tại một công ty cụ thể. Mỗi lần như vậy là một lần gán. Ví dụ: Kế toán trưởng được gán vai trò Kế toán trưởng tại Hoàn Long và tại Mindra, đó là hai lần gán. |
| **Bất kiêm nhiệm** | Nguyên tắc không cho một người đồng thời giữ hai việc cần kiểm soát lẫn nhau. Tiếng Anh: segregation of duties. <br>COSO gọi là tách bạch nhiệm vụ. Các cặp vai trò bị cấm ở QT-27. Ví dụ: người ghi sổ khoản chi 3.000.000 đồng không đồng thời là người giữ và chi số tiền đó. |
| **Được kiêm nhiệm** | Ô đánh dấu trên từng pháp nhân. Khi có đánh dấu, tại công ty đó (QT-36, QT-37.2, QT-45.1): <br>- người giữ vai trò Kế toán hoặc Kế toán trưởng được giữ thêm vai trò Thủ quỹ và được làm người giữ quỹ. <br>- quản trị viên được giữ thêm vai trò Quản lý và Người lập phiếu. <br>Ví dụ: Hoàn Long và Mindra có đánh dấu sẵn, nên quản trị viên được giữ thêm vai trò Quản lý ở Mindra. |
| **Bước duyệt** | Một chặng trong quy trình duyệt phiếu, chờ một người cụ thể đồng ý hoặc từ chối. Có từ Release 1 (FIN-06 FIN_Quy trinh duyet). |
| **Lượt duyệt** | Một lần phiếu đi qua luồng, từ lúc nộp tới lúc Đã duyệt, Trả lại, Bị từ chối hoặc bị rút. Trả lại rồi nộp lại là lượt mới. Ví dụ: phiếu DN-MDR-2027-00008 có hai lượt duyệt. Có từ Release 1 (FIN-06 FIN_Quy trinh duyet). |
| **Mật khẩu tạm** | Mật khẩu hệ thống tự sinh rồi gửi thẳng tới email của chủ tài khoản. <br>Người bấm không nhìn thấy (QT-04). Ví dụ: gửi lúc 14:00 ngày 05/01/2027 thì dùng được đến 14:00 ngày 06/01/2027. |
| **Mã hóa một chiều** | Chuỗi ký tự sinh ra từ mật khẩu bằng một phép biến đổi một chiều: không suy ngược ra mật khẩu được. Tiếng Anh: hash. |
| **Pháp nhân đang làm việc** | Công ty mà người dùng đang chọn trong phiên (QT-08). Mọi màn hình nghiệp vụ hiện và ghi dữ liệu của công ty này. Ví dụ: Trưởng bộ phận nhân sự đang chọn Mindra thì phòng ban người đó thêm mới thuộc Mindra. |
| **Pháp nhân mặc định** | Công ty được chọn sẵn mỗi khi người dùng đăng nhập (QT-08). Ví dụ: pháp nhân mặc định của Trưởng bộ phận QC là Mindra. |
| **Lượt đăng nhập** | Một dòng ghi lại một lần thử đăng nhập, thành công hay thất bại (QT-06). Tiếng Anh: login attempt. Ví dụ: nhập sai 5 lần thì có 5 lượt thất bại. |
| **Khóa tạm** | Việc hệ thống tự chặn một cặp email và địa chỉ IP trong một thời gian ngắn, sau nhiều lần sai mật khẩu liên tiếp (QT-05). Tiếng Anh: temporary lockout. Khi khóa tạm, cặp đó không đăng nhập mới, không đổi mật khẩu và không hỏi lại mật khẩu được. Phiên đang mở không bị kết thúc. Tài khoản đang khóa tạm hiện trạng thái Tạm khóa. |
| **Khóa tài khoản** | Việc cho một tài khoản ngừng hoạt động. Người đó không đăng nhập được nữa, nhưng họ tên vẫn hiện trên dữ liệu cũ. Finny khóa thay cho xóa (QT-09, QT-10). Quản trị viên khóa bằng tay. <br>Hệ thống tự khóa khi nhân viên nghỉ việc (QT-43.2). |
| **Đang hoạt động** | Người dùng có tài khoản không bị khóa và không là người đã nghỉ việc (QT-10). Dùng một nghĩa này ở mọi quy tắc. Ví dụ: Giám đốc Mindra đăng nhập được và còn làm ở Mindra thì là Tổng giám đốc đang hoạt động. |
| **Người đã nghỉ việc** | Người mà mọi hồ sơ nhân viên nối với tài khoản đều ở trạng thái Đã nghỉ việc (QT-43.4). Còn một hồ sơ Đang làm việc ở pháp nhân nào thì chưa phải người đã nghỉ việc. |
| **Nhân sự** | Tên vai trò thứ chín, dành cho người lo hồ sơ nhân viên (QT-23, QT-44). Vai trò này không có quyền gì trên các phân hệ kế toán. Ví dụ: Trưởng bộ phận nhân sự giữ vai trò Nhân sự ở cả Hoàn Long và Mindra. |
| **Gửi ngay** | Danh sách các việc hệ thống gửi thông báo kiểm soát ngay khi xảy ra, không chờ báo cáo cuối tháng (QT-46.1, Bảng 3.3a). Ví dụ: gán vai trò Kế toán. |
| **Email bảo mật** | Email hệ thống gửi cho chủ tài khoản khi có việc liên quan tới an toàn của chính người đó. Email thuộc nhóm thông báo Bảo mật, chỉ gửi qua email, không ai tắt được. Danh sách việc và người nhận ở QT-46.5. <br>Cách gửi mô tả ở FIN-04. Ví dụ: Quản trị viên đổi email đăng nhập của Trưởng bộ phận QC. Hệ thống gửi hai email bảo mật, một tới địa chỉ cũ, một tới địa chỉ mới. |
| **Tài khoản nhận lương** | Tài khoản ngân hàng công ty chuyển lương cho một nhân viên. Tài khoản gồm ba thông tin: Ngân hàng, Số tài khoản, Tên chủ tài khoản (QT-44.1). Ví dụ: tài khoản nhận lương của hồ sơ NV012 là Vietcombank, số 0011009876543, chủ tài khoản TRUONG BO PHAN QC. |
| **Đề nghị đổi tài khoản nhận lương** | Yêu cầu nhập, đổi hoặc bỏ tài khoản nhận lương của một hồ sơ nhân viên. Nhân viên tự gửi đề nghị ở trang Hồ sơ của tôi, kèm giấy tờ ngân hàng của mình. Trưởng bộ phận nhân sự xác nhận (QT-44.2, QT-44.5). Ví dụ: Trưởng bộ phận QC có giấy xác nhận tài khoản Techcombank, số 1903456789012, và gửi đề nghị ở trang Hồ sơ của tôi. Người xác nhận theo Bảng 3.2. |
| **Giấy tờ ngân hàng** | Ảnh chụp hoặc bản quét giấy của ngân hàng ghi chủ tài khoản và số tài khoản của nhân viên. Giấy này đính kèm đề nghị đổi tài khoản nhận lương (QT-44.2). Tệp dạng PDF hoặc ảnh, tối đa 20 MB. Ví dụ: tệp Giay-xac-nhan-TK.pdf. |
| **Lệnh quản trị dựng sẵn** | Một lệnh đội phát triển viết sẵn, kiểm thử trước. Lệnh chạy theo văn bản giấy do Tổng giám đốc ký, khi chỉ cần một trong hai điều: một công ty không còn quản trị viên nào đăng nhập được. <br>Cần gán vai trò Tổng giám đốc (QT-48, Bảng 3.4). |
| **Đối soát** | Việc so số liệu ở hai nơi để tìm chênh lệch. Ví dụ: so số dư trên Finny với số tính lại từ sổ (FIN-13). |
| **Việc chạy nền** | Việc hệ thống tự chạy theo lịch, không cần ai bấm. Gồm: việc lúc 00:00 (QT-43.6). <br>Nhắc lại đề nghị lúc 08:00 (QT-44.7). <br>Xóa dữ liệu hết hạn lúc 02:00 (QT-49). <br>Lập báo cáo cuối tháng (FIN-21). <br>Đối soát số dư và so mã kiểm tra lúc 23:00 (FIN-13 FIN_But toan va so cai mục 6 dòng 5). |
| **Ghi nhầm ngày nghỉ việc** | Ô chọn khi bấm "Làm việc lại", dùng khi ngày nghỉ việc đã qua bị nhập nhầm. Hồ sơ trở lại như chưa nghỉ, giữ ngày vào làm cũ (QT-23.4). |
| **Bảng chuyển trạng thái** | Bảng nêu mỗi đối tượng, đang ở một trạng thái và gặp một sự kiện, thì sang trạng thái nào hoặc bị chặn (Bảng 3.7 đến Bảng 3.7d). |
| **Xác thực hai lớp** | Cách đăng nhập cần thêm một mã dùng một lần ngoài mật khẩu, lấy từ ứng dụng xác thực trên điện thoại. Tiếng Anh: two-factor authentication. Release 0 chưa có (QT-03a). |
| **Hỏi lại mật khẩu** | Hệ thống bắt người đang làm việc nhập lại mật khẩu của mình ngay trước khi lưu một việc nhạy cảm (QT-03b). Mục đích: người khác ngồi vào máy đang mở không làm thay được. Ví dụ: Trưởng bộ phận nhân sự bấm "Xác nhận" đề nghị đổi tài khoản nhận lương thì phải nhập lại mật khẩu. |
| **Danh sách mật khẩu phổ biến** | Khoảng 10.000 mật khẩu hay bị đoán, lưu sẵn trong Finny. Mật khẩu mới trùng một mục trong danh sách thì bị từ chối (QT-03). Ví dụ: Matkhau1. |
| **Khóa khẩn** | Nút để người giữ vai trò Tổng giám đốc khóa ngay tài khoản của một quản trị viên khi nghi người này lạm quyền (QT-10a). Người bấm phải đang hoạt động, ở bất kỳ công ty nào. <br>Không cần ô quyền. Ví dụ: Giám đốc Mindra khóa khẩn tài khoản của quản trị viên. |
| **Phân loại dữ liệu** | Bảng xếp mỗi loại dữ liệu cá nhân vào một mức (Bảng 3.0). Bảng nói ai xem đủ, có che không, có mã hóa khi lưu không, có xuất không. Ví dụ: số tài khoản nhận lương ở mức nhạy cảm. |
| **Căn cứ xử lý dữ liệu cá nhân** | Lý do pháp lý cho phép công ty giữ và dùng dữ liệu cá nhân (QT-21b). Căn cứ theo Luật Bảo vệ dữ liệu cá nhân 2025. Ví dụ: hợp đồng lao động và nghĩa vụ thuế, bảo hiểm. |
| **Mã tra cứu** | Dãy ký tự hệ thống hiện kèm câu báo khi gặp lỗi không lường trước, để đội phát triển tìm lỗi (mục 6, dòng 14). Ví dụ: E20270115-0932. |
| **Ứng phó sự cố** | Các bước phải làm khi nghi mật khẩu hoặc dữ liệu cá nhân bị lộ (mục 6, dòng 13). |
| **Khôi phục sao lưu** | Việc đưa dữ liệu về bản sao lưu đêm trước khi máy hỏng. Việc này làm theo văn bản và có ghi nhật ký (mục 6, dòng 10). |
| **Pháp nhân** | Một công ty có tư cách pháp lý, mã số thuế và sổ kế toán riêng trong nhóm: Hoàn Long hoặc Mindra. Mỗi tệp, mỗi chứng từ thuộc đúng một pháp nhân. Lời văn của đặc tả gọi là "công ty". Ví dụ: công nợ của Đức Hưng tại Mindra không cộng với công nợ tại Hoàn Long. |


## 2. Tổng quan chức năng

### 2.1 Tác nhân

| Tác nhân | Mô tả |
| --- | --- |
| Người dùng | Bất kỳ ai có tài khoản **đang hoạt động**. Mọi tác nhân là người ở các dòng dưới, trừ Đội phát triển, đều là Người dùng, nên làm được các việc của dòng này. Các việc: đăng nhập, đăng xuất, đổi mật khẩu, chuyển **pháp nhân** làm việc, dùng trang "Hồ sơ của tôi". Ở trang này, người có **hồ sơ nhân viên** nối với tài khoản xem được hồ sơ và số **tài khoản nhận lương** đã che của mình, và gửi, rút **đề nghị đổi tài khoản nhận lương** của hồ sơ đó (QT-44.2). Không cần **quyền** nào (QT-33). |
| Người có quyền Xem trên FIN-01 FIN_Quan tri va phan quyen | Xem người dùng, pháp nhân, **vai trò**, **ma trận quyền**. Rà soát quyền. Xem phiên và **lượt đăng nhập** (QT-33). |
| Quản trị viên | Người giữ vai trò Quản trị. Đây là vai trò duy nhất có quyền Tạo, Sửa, Xóa ở hàng FIN-01 (QT-31.3). Quản trị viên tạo, sửa, khóa, mở khóa người dùng. <br>Cấp lại **mật khẩu tạm**. <br>Gán, gỡ vai trò. <br>Khai báo pháp nhân. <br>Sửa ma trận quyền (QT-33). Việc dùng chung cả nhóm chỉ quản trị viên tại Hoàn Long làm (QT-32). |
| Người có quyền ở hàng FIN-01-HR | Xem, thêm, sửa, ngừng dùng, xóa **phòng ban**. <br>Xem hồ sơ nhân viên (QT-33). Thêm, sửa, xóa hồ sơ nhân viên thì còn phải giữ vai trò **Nhân sự** (QT-23.1). |
| Kế toán trưởng | Người giữ vai trò Kế toán trưởng tại pháp nhân. Ở FIN-01, Kế toán trưởng chỉ làm một việc: bấm "Hiện" để xem đủ số đã che (QT-21a). |
| Trưởng bộ phận nhân sự | Trưởng phòng của phòng ban mang dấu Bộ phận Nhân sự tại pháp nhân (QT-17 h). Ở FIN-01, người này xác nhận đề nghị đổi tài khoản nhận lương do nhân viên gửi, trừ hồ sơ của chính mình (QT-44.5, Bảng 3.2). Pháp nhân chưa có Trưởng bộ phận nhân sự thì Trưởng bộ phận nhân sự của công ty mẹ xác nhận (QT-44.5 d). Việc này không cần ô quyền. |
| Tổng giám đốc | Nhận **thông báo kiểm soát** và rà **báo cáo ngoại lệ hằng tháng** (QT-46). Ở FIN-01, Tổng giám đốc xác nhận đề nghị đổi tài khoản nhận lương cho hồ sơ của Trưởng bộ phận nhân sự, và xác nhận thay khi không có Trưởng bộ phận nhân sự hợp lệ, sau bậc công ty mẹ (QT-44.5 d). Tổng giám đốc ký văn bản để đội phát triển chạy **lệnh quản trị dựng sẵn** (QT-48). Người giữ vai trò Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào có nút **Khóa khẩn** tài khoản quản trị viên (QT-10a). |
| Đội phát triển | Chạy lệnh cài đặt một lần khi đưa vào dùng (QT-47). **Khôi phục sao lưu** theo văn bản (mục 6, dòng 10). Chạy **lệnh quản trị dựng sẵn** theo văn bản giấy của Tổng giám đốc (QT-48, Bảng 3.4). Lệnh này dùng khi một pháp nhân không còn quản trị viên nào đăng nhập được, hoặc cần gán vai trò Tổng giám đốc. |
| Hệ thống | Các việc hệ thống tự làm: <br>- gửi mật khẩu tạm và **email bảo mật**. <br>Gửi thông báo kiểm soát và tin **Lark** (QT-46). <br>- hết ngày nghỉ việc thì chuyển hồ sơ sang Đã nghỉ việc. Hệ thống tự **khóa tài khoản** của **người đã nghỉ việc**, hoặc chỉ gỡ vai trò ở pháp nhân đó (QT-43). <br>- tới ngày làm việc lại thì đưa hồ sơ về Đang làm việc (QT-23.4). <br>- nhắc lại đề nghị đang chờ duyệt (QT-44.7). <br>- xóa trắng **dữ liệu cá nhân** hết hạn lưu (QT-21b). <br>Xóa dữ liệu hết thời hạn lưu (QT-49). <br>- lập báo cáo ngoại lệ hằng tháng (FIN-21 FIN_Nhat ky va kiem toan). |

Tác nhân gọi theo quyền và theo vai trò. "Quyền trên FIN-01" là quyền ở hàng FIN-01 của ma trận quyền. Quyền với phòng ban và hồ sơ nhân viên luôn ghi rõ "ở hàng FIN-01-HR". Quy ước quyền của từng hàng ở QT-33 và Bảng 3.1. Ô nào bật sẵn cho vai trò nào ở QT-40 và Bảng 4.11c.

### 2.2 Biểu đồ use case tổng quan

Mọi tác nhân là người trong khung "Người dùng" đều là **người dùng** có tài khoản, nên làm được cả ba việc nối với khung (đăng nhập, đổi mật khẩu và Hồ sơ của tôi, chuyển **pháp nhân**). Trong UML gọi là **kế thừa tác nhân**. Mỗi tác nhân trong khung chỉ vẽ thêm việc riêng của mình. Hệ thống và Đội phát triển không đăng nhập vào Finny nên đứng ngoài khung.

```mermaid
flowchart LR
    subgraph ND [Người dùng, gồm mọi người có tài khoản]
        XEM([Người có quyền Xem trên FIN-01])
        QT([Quản trị viên])
        HR([Quyền ở hàng FIN-01-HR])
        NS([Nhân sự])
        TPNS([Trưởng bộ phận nhân sự])
        KTT([Kế toán trưởng])
        TGD([Tổng giám đốc])
    end
    UC1(Đăng nhập và đăng xuất)
    UC2(Đổi mật khẩu và Hồ sơ của tôi)
    UC3(Chuyển pháp nhân làm việc)
    UC14(Đề nghị đổi tài khoản nhận lương)
    UC4(Thêm và sửa người dùng)
    UC5(Khóa và mở khóa người dùng)
    UC6(Khai báo pháp nhân)
    UC7(Khai báo phòng ban)
    UC8(Quản lý hồ sơ nhân viên)
    UC9(Gán vai trò theo pháp nhân)
    UC10(Vai trò Xem báo cáo xem cả pháp nhân)
    UC11(Cấu hình vai trò và ma trận quyền)
    UC12(Rà soát quyền và phiên đăng nhập)
    UC13(Khôi phục khi không còn quản trị viên)
    HT([Hệ thống])
    DEV([Đội phát triển])
    ND --- UC1
    ND --- UC2
    ND --- UC3
    ND --- UC14
    TPNS --- UC14
    TGD --- UC14
    XEM --- UC12
    QT --- UC4
    QT --- UC5
    QT --- UC6
    QT --- UC9
    QT --- UC10
    QT --- UC11
    QT --- UC12
    HR --- UC7
    HR --- UC8
    NS --- UC8
    KTT --- UC8
    TGD --- UC5
    TGD --- UC8
    TGD --- UC13
    UC5 --- HT
    UC8 --- HT
    UC13 --- DEV
```

### 2.3 Thủ tục và chuẩn tham chiếu

FIN-01 FIN_Quan tri va phan quyen gồm mười ba thủ tục. Mỗi thủ tục làm theo một **chuẩn tham chiếu**, thu nhỏ cho hai công ty nhỏ, nơi một người làm nhiều việc. Finny chọn quy tắc đơn giản, phổ biến.

| STT | Thủ tục | Chuẩn tham chiếu | Cách làm trên Finny | Quy tắc, use case |
| ---: | --- | --- | --- | --- |
| 1 | Khai báo **pháp nhân** | Luật Kế toán 2015. <br>Nghị định 174/2016/NĐ-CP, doanh nghiệp nhỏ được cử **người phụ trách kế toán** thay **kế toán trưởng**. Thông tư 99. | **Quản trị viên** tại Hoàn Long khai báo. Đổi kế toán trưởng, người đại diện thì ghi nhật ký và vào báo cáo cuối tháng. | QT-12 đến QT-16, QT-36, QT-38; 4.6 |
| 2 | Cấp và thu hồi tài khoản (vào làm, đổi việc, nghỉ việc). | **ISO/IEC 27001**, kiểm soát truy cập: cấp khi vào làm, thu hồi ngay khi nghỉ. | Chỉ quản trị viên tạo và khóa tay. Tổng giám đốc có thêm **Khóa khẩn** với quản trị viên. Người ngoài công ty như kiểm toán viên dùng tài khoản thường, xong việc thì khóa tay. Hết ngày nghỉ việc, hệ thống tự **khóa tài khoản** của **người đã nghỉ việc**. | QT-01, QT-02, QT-09 đến QT-11, QT-43. <br>4.4, 4.5. |
| 3 | Đăng nhập, mật khẩu, phiên | **NIST SP 800-63B** | Quy tắc mật khẩu, **danh sách mật khẩu phổ biến**, **hỏi lại mật khẩu**, **khóa tạm** và phiên. Email báo khi đổi mật khẩu. | QT-03 đến QT-08; 4.1, 4.2 |
| 4 | **Vai trò** và **ma trận quyền** | ISO/IEC 27001, **nguyên tắc ít quyền nhất**. **COSO**, **bất kiêm nhiệm**. | **Chín vai trò** cố định. Một bảng **khóa cứng** duy nhất (Bảng 3.1a). Ô **Được kiêm nhiệm** đánh dấu tay. | QT-24 đến QT-33, QT-39 đến QT-41, QT-45. <br>4.9 đến 4.11. |
| 5 | **Phòng ban** | Quy chế nội bộ | **Trưởng phòng** phải có hồ sơ **nhân viên** Đang làm việc ở pháp nhân đó, nối với **tài khoản người dùng**. | QT-17, QT-19, QT-20; 4.7 |
| 6 | **Hồ sơ nhân viên** | Bộ luật Lao động 2019. Luật Bảo vệ **dữ liệu cá nhân** 2025. | Chỉ người giữ vai trò **Nhân sự** thêm, sửa, xóa. <br>Người khác chỉ xem. Có **phân loại dữ liệu**, che, hạn lưu sau khi nghỉ việc. | QT-21 đến QT-23, Bảng 3.0; 4.8 |
| 7 | **Tài khoản nhận lương** | COSO, bất kiêm nhiệm: người gửi khác người xác nhận. | Nhân viên gửi đề nghị theo giấy tờ ngân hàng của mình, Trưởng bộ phận nhân sự xác nhận. Email báo nhân viên mỗi lần đặt hoặc đổi. | QT-44; 4.8 |
| 8 | Rà soát **quyền** định kỳ | ISO/IEC 27001; COSO | **Báo cáo ngoại lệ hằng tháng** cho **Tổng giám đốc**. Tin ngay chỉ với các việc ở danh sách **Gửi ngay** (Bảng 3.3a). | QT-46; 4.12 |
| 9 | **Nhật ký truy cập** | Luật Kế toán 2015. ISO/IEC 27001, ghi nhật ký. | Mọi thay đổi ghi ai, lúc nào, giá trị trước và sau. Không ai sửa, xóa. Hết thời hạn lưu thì hệ thống tự xóa. | QT-34, QT-49 |
| 10 | Khôi phục khi không còn quản trị viên đăng nhập được. | ISO/IEC 27001, truy cập khẩn cấp | Đội phát triển chạy **lệnh quản trị dựng sẵn** theo văn bản giấy của Tổng giám đốc. Lệnh ghi nhật ký và gửi ngay mọi Tổng giám đốc. | QT-48; Bảng 3.4 |
| 11 | Hồ sơ của tôi | Trang tự phục vụ của phần mềm nhân sự phổ biến. | Xem thông tin của mình. Sửa số điện thoại và **pháp nhân mặc định**. Xem số **tài khoản nhận lương** đã che. Gửi, rút đề nghị đổi tài khoản nhận lương của mình. Kết thúc phiên khác của mình. | 4.2 |
| 12 | **Ứng phó sự cố** lộ mật khẩu hoặc dữ liệu cá nhân. | ISO/IEC 27001, quản lý sự cố. Luật Bảo vệ dữ liệu cá nhân 2025. | Tổng giám đốc Hoàn Long quyết định. Người giữ vai trò Tổng giám đốc dùng **Khóa khẩn** nếu nghi quản trị viên. Quản trị viên khóa tài khoản, kết thúc phiên. Công ty báo cơ quan chuyên trách trong 72 giờ. | Mục 6, dòng 13 |
| 13 | **Khôi phục sao lưu** | ISO/IEC 27001, sao lưu | Đội phát triển khôi phục theo văn bản của người ký theo QT-48a a. Sau đó thu hồi mọi phiên, chạy bù việc 00:00, báo mọi Tổng giám đốc việc cần làm lại. | Mục 6, dòng 10 |

