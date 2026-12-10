# FIN-04 Kết nối hệ thống: bối cảnh và tổng quan

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

## 1. Bối cảnh và thuật ngữ

Finny không vận hành độc lập:
- **Người dùng** làm việc hằng ngày trên Lark.
- **Dự án** nằm ở Tasky.
- **Tỷ giá** do ngân hàng công bố.
- Số liệu sổ kế toán được chuyển sang MISA.

Nếu mỗi **phân hệ** tự **kết nối** với **hệ thống ngoài** theo cách riêng thì có ba rủi ro. **Khóa truy cập** nằm rải rác. Không ai biết **lượt đồng bộ** nào lỗi. Cùng một **bản ghi** dễ bị tạo trùng. Vì vậy Finny tập trung việc này về **một nơi**:
- Mỗi hệ thống ngoài là một kết nối.
- Mỗi lần trao đổi dữ liệu là một lượt đồng bộ có kết quả rõ ràng.
- Mỗi bản ghi đã trao đổi có một **liên kết mã**, để lần **đồng bộ** sau nhận ra đúng bản ghi đó.

Lark là một ứng dụng ngoài. Hoàn Long và Mindra dùng chung một **tổ chức Lark**. Vì vậy Finny chỉ có một **ứng dụng Finny trên Lark** và một kết nối Lark dùng chung cho mọi công ty. Ở Release 0, người dùng và phòng ban vẫn khai báo thủ công trên Finny. Kết nối Lark dùng vào hai việc:
- Gửi **thông báo**. Thông báo kèm **đường dẫn** mở đúng **phiếu**, **bút toán** trên Finny và không chứa số tiền.
- Nhận **đối tác** về danh bạ đối tác. Danh bạ này dùng chung cho mọi công ty.

Finny không có chuông hay danh sách thông báo cho người nhận. Danh sách "Thông báo đã gửi" ở phân hệ này chỉ là nhật ký gửi để **quản trị viên** kiểm tra. Thông báo không chứa số tiền, nên quản trị viên xem được nhật ký này mà không thấy số liệu kế toán.

Các thay đổi nhạy cảm sinh ra **thông báo kiểm soát**. Ví dụ: gán **vai trò**, đổi **cấu hình** kết nối, khóa kỳ. Hệ thống tự gửi thông báo này cho Tổng giám đốc qua cả Lark và email, không ai tắt được. Nhờ vậy một người ngoài phòng kế toán luôn biết. Kết nối Lark và kết nối Email là hai đường gửi duy nhất, nên không ngừng dùng, không xóa được.

| Thuật ngữ | Nghĩa |
| --- | --- |
| **Hệ thống ngoài** | Tiếng Anh: external system. Phần mềm khác mà Finny trao đổi dữ liệu. Finny chia thành sáu loại hệ thống: <br>- Tasky: phần mềm quản lý dự án của công ty. <br>- Lark: ứng dụng nhắn tin và làm việc nhóm. Đây là ứng dụng ngoài mà Hoàn Long và Mindra dùng chung. <br>- Email. <br>- MISA: phần mềm kế toán công ty đang dùng. MISA nhận số liệu sổ chuyển từ Finny ở Release 3. <br>- Ngân hàng. <br>- Sàn thương mại điện tử. |
| **Phạm vi pháp nhân** | Cho biết kết nối phục vụ công ty nào: riêng một công ty, hoặc dùng chung cho mọi công ty. Ví dụ: TASKY-MDR chỉ thuộc Mindra, LARK dùng chung cho mọi công ty. Kết nối Lark và kết nối Email luôn dùng chung, không chọn được công ty (QT-08). Dùng chung nghĩa là ô Pháp nhân để trống. Trên màn hình, ô trống này hiện chữ "Dùng chung". |
| **Trạng thái kết nối** | Đang dùng, Lỗi kết nối hoặc Ngừng dùng. Người dùng chỉ chọn được Đang dùng hoặc Ngừng dùng. Kết nối Lark và Email luôn Đang dùng hoặc Lỗi kết nối (QT-08, QT-39). Lỗi kết nối do hệ thống tự đặt khi hệ thống ngoài từ chối khóa truy cập. Đồng bộ lại được, hoặc kiểm tra kết nối thành công, thì hệ thống tự trả về Đang dùng. Kết nối Ngừng dùng không chạy đồng bộ và không gửi thông báo. Lịch sử đồng bộ và liên kết mã của nó vẫn tra cứu được. Ví dụ: Tasky đổi khóa mà chưa ai nhập khóa mới. Lượt 02:00 của TASKY-MDR bị từ chối khóa, kết nối chuyển Lỗi kết nối. |
| **Cấu hình** | Tiếng Anh: configuration, config. Các thông số quy định một kết nối làm việc thế nào. Cấu hình gồm ba phần: thiết lập kết nối, loại dữ liệu đồng bộ kèm chiều, lịch chạy. Ví dụ: cấu hình của TASKY-MDR là nhận về loại dữ liệu Dự án, chạy hằng ngày lúc 02:00. |
| **Thiết lập kết nối** | Phần cấu hình cho Finny biết tìm hệ thống ngoài ở đâu và kết nối với danh nghĩa nào. Phần này khác nhau theo từng loại hệ thống. Ví dụ: địa chỉ của hệ thống ngoài, mã ứng dụng Finny trên Lark cli_a61f0c. |
| **Khóa truy cập** | Tiếng Anh: credential, API key, access token. Chuỗi ký tự bí mật do hệ thống ngoài cấp. Khóa có vai trò như mật khẩu để Finny được phép kết nối vào hệ thống đó. Khóa ở đây là chìa khóa, không phải khóa sổ. Ai có khóa truy cập đều vào được hệ thống ngoài dưới danh nghĩa Finny. Vì vậy Finny lưu khóa ở dạng đã mã hóa và không hiện lại. |
| **Mã hóa** | Tiếng Anh: encryption. Biến dữ liệu thành một chuỗi không đọc được trước khi lưu. Chỉ hệ thống mới đổi ngược lại được khi cần dùng. Trên Finny, khóa truy cập luôn được mã hóa. Nhờ vậy, người xem trực tiếp được dữ liệu lưu trữ cũng không đọc được khóa. |
| **Dạng che** | Tiếng Anh: masked. Cách hiển thị thay toàn bộ ký tự bằng dấu chấm tròn. Người xem biết ô đã có giá trị mà không đọc được giá trị. Ví dụ: khóa truy cập đã lưu hiện là ••••••••. |
| **Ứng dụng Finny trên Lark** | Tiếng Anh: Lark app. Một ứng dụng đăng ký trên Lark để thay mặt Finny gửi tin nhắn cho người dùng. Ứng dụng phải được người quản trị Lark của công ty duyệt. Ứng dụng có một mã ứng dụng, ví dụ cli_a61f0c. Hai công ty dùng chung một tổ chức Lark nên chỉ có một ứng dụng Finny trên Lark. |
| **Tổ chức Lark** | Tiếng Anh: Lark tenant, Lark organization. Không gian làm việc của một đơn vị trên Lark, chứa danh bạ người dùng và cây phòng ban của đơn vị đó. Hoàn Long và Mindra dùng chung một tổ chức Lark. Vì vậy nhân sự của cả hai công ty nằm trong cùng một danh bạ Lark. Ví dụ: một người làm việc cho cả Hoàn Long và Mindra chỉ có một tài khoản Lark, mã ou_5c1d77e0. Người đó nhận thông báo của cả hai công ty ở tài khoản này. |
| **Đồng bộ** | Tiếng Anh: synchronization, sync. Việc Finny tự trao đổi dữ liệu với một hệ thống ngoài qua một kết nối, thay cho nhập tay. Mỗi loại dữ liệu đi một chiều (QT-09): <br>- Nhận về: từ hệ thống ngoài vào Finny. <br>- Gửi đi: từ Finny sang hệ thống ngoài. <br>Mỗi lần chạy là một lượt đồng bộ. Release 0 chưa đồng bộ người dùng, phòng ban, nhân viên từ Lark (QT-19). Ví dụ: Finny nhận về danh mục dự án của Mindra từ Tasky. Dự án tạo bên Tasky tự có trên Finny với nguồn tạo Đồng bộ. Riêng đối tác nhận về từ Lark không ghi thẳng vào danh bạ ở FIN-03 FIN_Danh ba doi tac. Đối tác đi qua một lượt nhập nguồn Đồng bộ, qua cùng các bước kiểm tra và gợi ý trùng như dòng Excel. Hệ thống không tự tạo trùng, không tự gộp. |
| **Loại dữ liệu đồng bộ** | Loại bản ghi được trao đổi trong một lượt đồng bộ. Ví dụ: Dự án, Đối tác, Tỷ giá, Dòng sao kê ngân hàng, Đợt chuyển sổ MISA. |
| **Chiều** | Tiếng Anh: sync direction, gồm inbound và outbound. Hướng đi của dữ liệu khi đồng bộ, còn gọi là chiều đồng bộ. Nhận về là từ hệ thống ngoài vào Finny. Gửi đi là từ Finny sang hệ thống ngoài. Ví dụ: danh mục dự án từ Tasky đi theo chiều Nhận về. |
| **Lịch chạy** | Tiếng Anh: schedule, scheduled job. Giờ hệ thống tự chạy đồng bộ cho một loại dữ liệu mà không cần ai bấm. Lịch chạy khai trong cấu hình của kết nối. Ví dụ: TASKY-MDR có lịch chạy hằng ngày 02:00. Loại dữ liệu không có lịch chạy thì chỉ chạy thủ công, tức do người dùng bấm "Chạy đồng bộ". |
| **Lượt đồng bộ** | Tiếng Anh: sync run, sync job. Một lần Finny trao đổi một loại dữ liệu với hệ thống ngoài qua một kết nối. Lượt được ghi lại kèm thời điểm, người chạy và kết quả. Ví dụ: lượt 02:00 ngày 05/01/2027 của TASKY-MDR nhận 12 dự án, trong đó 1 dự án lỗi. |
| **Trạng thái lượt đồng bộ** | Bốn trạng thái: <br>- Chờ chạy: đã tạo, chưa bắt đầu. <br>- Đang chạy. <br>- Xong: đã chạy hết danh sách, kể cả khi có bản ghi lỗi. <br>- Lỗi: không chạy hết được. <br>Hệ thống ghi thời điểm tạo lượt khi lượt ở Chờ chạy. Hệ thống ghi thời điểm bắt đầu khi lượt chuyển sang Đang chạy. Ví dụ: Tasky bảo trì, Finny không kết nối được thì lượt kết thúc ở Lỗi. |
| **Số bản ghi** | Số bản ghi lượt đồng bộ đã xử lý, gồm cả bản ghi lỗi. Ví dụ: Tasky trả về 12 dự án thì số bản ghi là 12. |
| **Số lỗi** | Số bản ghi trong lượt đồng bộ bị bỏ qua vì dữ liệu không hợp lệ hoặc ghi bị lỗi. Mỗi bản ghi lỗi có ghi lý do. Dòng đối tác Chờ chọn và dòng Bỏ qua không tính là lỗi (QT-33e, QT-33g). Ví dụ: 1 trong 12 dự án thiếu tên thì số lỗi là 1. 11 dự án còn lại vẫn được ghi. |
| **Chi tiết lỗi** | Phần ghi lý do lỗi của một lượt đồng bộ. Phần này gồm lý do chung nếu cả lượt không chạy hết được, và lý do của từng bản ghi lỗi. Ví dụ: dự án mã TSK-4480, lý do "Thiếu tên dự án". |
| **Lịch sử đồng bộ** | Tiếng Anh: sync log, sync history. Danh sách mọi lượt đồng bộ đã chạy, mới nhất ở trên. Danh sách chỉ để xem, không sửa, không xóa. |
| **Lượt có lỗi** | Lượt đồng bộ ở trạng thái Lỗi, hoặc ở trạng thái Xong với số lỗi lớn hơn 0. Ví dụ: hai lượt sau của TASKY-MDR đều là lượt có lỗi. Lượt 05/01/2027 02:00 Xong với 1 lỗi. Lượt 06/01/2027 02:00 ở trạng thái Lỗi. |
| **Chạy lại** | Tiếng Anh: retry, rerun. Tạo một lượt đồng bộ mới cùng kết nối, loại dữ liệu và chiều với một lượt có lỗi, sau khi nguyên nhân đã được xử lý. Lượt cũ giữ nguyên trong lịch sử đồng bộ. Lượt mới lưu lượt gốc, nên lịch sử cho biết lỗi nào đã được chạy lại (QT-13). |
| **Mã bên hệ thống ngoài** | Tiếng Anh: external ID. Mã mà hệ thống ngoài dùng để gọi một bản ghi, khác với mã của chính bản ghi đó trên Finny. Ví dụ: dự án DA-012 trên Finny có mã bên Tasky là TSK-4471. |
| **Liên kết mã** | Tiếng Anh: ID mapping. Cặp ghép giữa một bản ghi trên Finny và mã bên hệ thống ngoài của bản ghi đó, trong phạm vi một kết nối. Nhờ liên kết mã, lần đồng bộ sau Finny nhận ra bản ghi đã có để cập nhật, không tạo bản ghi trùng. Ví dụ: ở kết nối TASKY-MDR, dự án DA-012 ghép với mã TSK-4471. |
| **Loại bản ghi** | Cho biết bản ghi trong một liên kết mã hoặc một thông báo thuộc loại nào. Ví dụ: Dự án, Người dùng, Phòng ban, Đối tác, Lượt đồng bộ. |
| **Ghi đè** | Tiếng Anh: overwrite. Thay giá trị đang có trên Finny bằng giá trị mới nhận về khi đồng bộ, giá trị cũ không còn. Ví dụ: nếu cho ghi đè, tên dự án đã sửa thủ công trên Finny sẽ bị thay bằng tên lấy từ Tasky. |
| **Kiểm tra kết nối** | Tiếng Anh: connection test. Thử kết nối tới hệ thống ngoài bằng cấu hình và khóa truy cập đã lưu, không tạo lượt đồng bộ (QT-40). Ví dụ: Quản trị viên vừa nhập khóa mới cho LARK, bấm "Kiểm tra kết nối" và thấy "Kết nối được LARK". |
| **Thông báo** | Tiếng Anh: notification. Một tin nhắn Finny gửi tới một người dùng qua Lark hoặc email, để báo có việc cần biết hoặc cần xử lý. Thông báo gồm nhóm thông báo, tiêu đề, nội dung và đường dẫn mở Finny. Ví dụ: thông báo "Đồng bộ có lỗi: TASKY-MDR, Dự án" gửi cho quản trị viên. |
| **Nhóm thông báo** | Phân loại thông báo theo mục đích, quyết định kênh gửi. Danh sách cố định sáu nhóm ở Bảng 4.7c: Kiểm soát, Bảo mật, Duyệt, Việc cần xử lý, Thông tin, Mã kiểm tra nhật ký (QT-43). Ví dụ: thông báo đồng bộ có lỗi và thông báo chênh lệch số dư thuộc nhóm Việc cần xử lý. |
| **Kênh gửi** | Tiếng Anh: channel. Phương tiện Finny dùng để chuyển thông báo tới người nhận. Release 0 có hai kênh: Lark và Email. Kênh của từng nhóm thông báo theo Bảng 4.7c (QT-21, QT-28.2): <br>- Nhóm Kiểm soát đi cả hai kênh. <br>- Nhóm Bảo mật và Mã kiểm tra nhật ký chỉ đi Email. <br>- Các nhóm khác chỉ đi Lark. Tin Lark gửi lỗi sau lần tự gửi lại cuối thì được gửi lại qua email. <br>Ví dụ: một thông báo kiểm soát gửi Giám đốc Mindra thành hai dòng, một dòng kênh Lark, một dòng kênh Email. |
| **Mã kiểm tra nhật ký** | Chuỗi ký tự tính từ nhật ký truy cập, đổi khác nếu ai sửa lén nhật ký (FIN-21 QT-33). Mỗi ngày, hệ thống gửi email mã kiểm tra của dòng nhật ký cuối ngày cho Tổng giám đốc. Email thuộc nhóm Mã kiểm tra nhật ký. Nhờ vậy có một bản nằm ngoài cơ sở dữ liệu. Cả hệ thống chỉ có một chuỗi nhật ký. Ví dụ: tối 05/01/2027 Tổng giám đốc Hoàn Long và Giám đốc Mindra cùng nhận email mã kiểm tra của dòng nhật ký cuối ngày. |
| **Tài khoản Lark** | Tiếng Anh: Lark user account. Danh tính của một người trên Lark, nơi người đó nhận tin nhắn. Đây không phải tài khoản kế toán. Ví dụ: tài khoản Lark của Kế toán trưởng có mã người dùng Lark là ou_3b7e92a1. |
| **Đường dẫn** | Tiếng Anh: link, deep link. Địa chỉ gắn trong thông báo, bấm vào là mở thẳng đúng bản ghi liên quan trên Finny. Ví dụ: nút "Mở trong Finny" mở đúng lượt đồng bộ có lỗi. |
| **Trạng thái gửi** | Ba trạng thái: <br>- Chờ gửi: đã ghi, chưa gửi đi. <br>- Đã gửi: Lark hoặc hệ thống email đã nhận. Với email, chưa có thư báo trả lại (4.7 bước 8b). <br>- Gửi lỗi: không gửi được, có ghi lý do. <br>Ví dụ: không tìm thấy tài khoản Lark của người nhận thì thông báo chuyển Gửi lỗi. |
| **Mã tin nhắn Lark** | Tiếng Anh: message ID. Mã Lark trả về cho mỗi tin nhắn đã nhận, dùng để đối chiếu với Lark khi cần. Ví dụ: om_8f2c41d7. |
| **Thời điểm đã đọc** | Thời điểm người nhận mở đường dẫn trong thông báo lần đầu. Ví dụ: tin nhắn gửi lúc 02:01, người nhận bấm "Mở trong Finny" lúc 08:10. Thời điểm đã đọc là 08:10. |
| **Thông báo đã gửi** | Tiếng Anh: notification log. Màn hình liệt kê mọi thông báo Finny đã gửi và kết quả gửi, để quản trị viên kiểm tra. Đây là nhật ký gửi, không phải hộp thư của người nhận. |
| **Gửi lại** | Tiếng Anh: resend. Gửi thêm lần nữa một thông báo đang Gửi lỗi, với nguyên người nhận, tiêu đề, nội dung và đường dẫn. Hệ thống tự gửi lại tối đa 3 lần, cách nhau 5 phút. Người có quyền Sửa cũng bấm "Gửi lại" được (QT-28). Kết quả cập nhật trên chính thông báo đó, không tạo thông báo mới. Riêng bản gửi email thay tin Lark lỗi là một thông báo mới (QT-28.2). |
| **Nhắc tên** | Tiếng Anh: mention. Việc gắn tên một người dùng vào một bình luận để người đó được báo. Mỗi lần như vậy là một lượt nhắc tên và sinh ra một thông báo. Bình luận có từ Release 1. |
| **Trạng thái dòng nhập** | Kết quả của một dòng trong lượt nhập (FIN-03). Bốn trạng thái: <br>- Đã nhập: đã tạo đối tác, cập nhật đối tác, hoặc đã liên kết với đối tác có sẵn. <br>- Chờ chọn: chờ kế toán chọn dùng đối tác đã có hay tạo mới. <br>- Bỏ qua: không xử lý, có ghi lý do. <br>- Lỗi: dữ liệu không hợp lệ, có ghi lý do. <br>Ví dụ: lượt nhập ngày 12/01/2027 của LARK có 3 dòng Chờ chọn. |
| **Chờ chọn** | Trạng thái của một dòng đối tác nhận về chưa có liên kết mã. Hệ thống chưa tạo đối tác mới và không tự gộp. Dòng chờ kế toán chọn dùng đối tác đã có hay tạo mới. Chỉ kế toán tạo đối tác mới. Dòng Chờ chọn của đồng bộ nằm trong lượt nhập của lượt đồng bộ đó. Dòng hiện ở thẻ "Dòng chờ chọn" của FIN-03, chung với dòng Chờ chọn của Excel. Dòng Chờ chọn không tính là lỗi của lượt đồng bộ. Ví dụ: lượt đồng bộ nhận 3 đối tác chưa có liên kết mã, cả 3 dòng ở Chờ chọn. Lượt vẫn Xong với 0 lỗi. |
| **Sao kê ngân hàng** | Tiếng Anh: bank statement. Bảng kê do ngân hàng cung cấp, liệt kê từng khoản tiền vào, tiền ra của một tài khoản ngân hàng trong một khoảng thời gian. Mỗi khoản là một dòng sao kê. Ví dụ: dòng sao kê ngày 10/01/2027 ghi Mindra nhận 50.000.000 đ từ khách hàng. Finny tự lấy sao kê từ release sau. Release 1 chỉ tải tệp sao kê hoặc nhập tay. |
| **Đợt chuyển sổ MISA** | Một lần Finny chuyển số liệu kế toán sang MISA, làm ở Release 3 (FIN-20 FIN_Chuyen so MISA). Ở tài liệu này, đợt chuyển sổ MISA chỉ là một loại dữ liệu đồng bộ và là một điều kiện chặn xóa kết nối. Ví dụ: đợt chuyển sổ tháng 1/2027 của Hoàn Long qua kết nối MISA. |
| **Thông báo kiểm soát** | Thông báo nhóm Kiểm soát. Hệ thống tự gửi Tổng giám đốc của công ty qua Lark và email ngay khi có việc nhạy cảm, không ai tắt được (FIN-04 QT-35). Như mọi thông báo, tin không ghi số tiền (FIN-04 QT-22). Ví dụ: Giám đốc Mindra nhận thông báo kiểm soát khi trưởng bộ phận chiến lược đặt người duyệt thay. |


## 2. Tổng quan chức năng

### 2.1 Tác nhân

| Tác nhân | Mô tả |
| --- | --- |
| Người có quyền Xem | Xem danh sách **kết nối**, **lịch sử đồng bộ**, **liên kết mã**, **thông báo đã gửi**. |
| Người có quyền Tạo | Thêm kết nối, thêm liên kết mã. |
| Người có quyền Sửa | Sửa **cấu hình** và **khóa truy cập** của kết nối. **Kiểm tra kết nối**. Chạy **đồng bộ** thủ công. **Chạy lại** **lượt có lỗi**. Sửa liên kết mã. **Gửi lại** **thông báo** Gửi lỗi. |
| Người có quyền Xóa | Ngừng dùng, dùng lại, xóa kết nối, trừ kết nối Lark và Email. Xóa liên kết mã. |
| **Người dùng** Finny | Tự liên kết **tài khoản Lark** của chính mình (4.9). |
| Hệ thống | Chạy đồng bộ theo lịch. Gửi thông báo qua Lark hoặc email khi **phân hệ** khác yêu cầu. Gửi **thông báo kiểm soát** qua Lark và email. Tự gửi lại thông báo Gửi lỗi. Báo **quản trị viên** khi người nhận không nhận được tin qua kênh nào; tin báo đó cũng lỗi thì bật cảnh báo trên màn hình Kết nối. Tự chuyển lượt bị ngắt giữa chừng sang Lỗi. |

Tác nhân gọi theo quyền. **Vai trò** nào có quyền nào do **ma trận quyền** ở FIN-01 FIN_Quan tri va phan quyen quy định. Quyền nạp sẵn trên FIN-04 FIN_Ket noi he thong nằm ở FIN-01 Bảng 4.11c, tính riêng ở từng công ty (FIN-01 QT-26a):
- Vai trò Quản trị: Xem, Tạo, Sửa, Xóa.
- Vai trò Kế toán, Kế toán trưởng, Tổng giám đốc: chỉ Xem.
- Các vai trò khác (Người lập **phiếu**, Quản lý, Nhân sự, Thủ quỹ, Xem báo cáo): không có ô nào trên FIN-04.

Ví dụ: trưởng bộ phận QC giữ vai trò Quản lý và Người lập phiếu ở Mindra (FIN-01 QT-47.4), nên không mở được FIN-04.

Mọi thao tác ngoài xem đều cần thêm quyền Xem. Người nhận thông báo là bất kỳ **người dùng** Finny nào. Họ nhận tin trên Lark hoặc email theo **nhóm thông báo** (Bảng 4.7c), không thao tác trong phân hệ này. Dòng **đối tác** **Chờ chọn** do người giữ vai trò Kế toán hoặc Kế toán trưởng xử lý ở FIN-03 FIN_Danh ba doi tac. Họ cũng không thao tác trong phân hệ này.

### 2.2 Biểu đồ use case tổng quan

Người có quyền Xem, Tạo, Sửa, Xóa đều là **người dùng** Finny. Vì vậy họ nằm trong khung "Người dùng Finny" và cũng tự liên kết **tài khoản Lark** được (**kế thừa tác nhân**, xem FIN-01 mục 2.2).

```mermaid
flowchart LR
    subgraph ND [Người dùng Finny]
        NX([Quyền Xem])
        KT([Quyền Tạo])
        KS([Quyền Sửa])
        KX([Quyền Xóa])
    end
    HT([Hệ thống])
    UC1(Xem danh sách kết nối và trạng thái)
    UC2(Thêm, cấu hình và kiểm tra kết nối)
    UC3(Ngừng dùng và xóa kết nối)
    UC4(Chạy đồng bộ)
    UC5(Xem lịch sử đồng bộ và chạy lại lượt có lỗi)
    UC6(Tra cứu và sửa liên kết mã)
    UC7(Gửi thông báo qua Lark và email)
    UC8(Xem thông báo đã gửi và gửi lại)
    UC9(Tự liên kết tài khoản Lark)
    NX --- UC1
    NX --- UC5
    NX --- UC6
    NX --- UC8
    KT --- UC2
    KT --- UC6
    KS --- UC2
    KS --- UC4
    KS --- UC5
    KS --- UC6
    KS --- UC8
    KX --- UC3
    KX --- UC6
    ND --- UC9
    HT --- UC4
    HT --- UC7
    HT --- UC8
```

