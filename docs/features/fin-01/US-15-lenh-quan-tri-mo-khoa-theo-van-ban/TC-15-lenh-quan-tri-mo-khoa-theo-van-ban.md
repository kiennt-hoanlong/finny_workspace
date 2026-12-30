Last run: 2026-12-25
Last synced: 2026-12-25

<!-- Mode: Backend (Integration) -->
<!-- Nguồn: docs/product/release-0/fin-01/rules.md (QT-48, QT-48a, QT-48b, Bảng 3.3a, Bảng 3.4), sequences.md#20-cài-đặt-ban-đầu-và-lệnh-khôi-phục; bản BA ngày 2026-12-25, commit 5f69317 -->

Dữ liệu chung: dữ liệu của lệnh cài đặt (Hoàn Long, mã HL; Mindra, mã MDR). QT là quản trị viên duy nhất của Mindra trừ khi case ghi khác; QT2 là quản trị viên thứ hai của Mindra. TGĐ là Tổng giám đốc Hoàn Long, GĐ là Giám đốc Mindra. "Chạy lệnh" là chạy lệnh quản trị với việc mở khóa, đủ họ tên người chạy, họ tên người ký, số và ngày văn bản, email của QT, pháp nhân MDR, trừ phần case nêu khác. Mọi case kiểm bằng test e2e của backend; H01, R01, R05 chạy thêm bằng lệnh thật ở `/release`.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Lệnh quản trị chạy ngoài giao diện (một điểm vào) | 1/1 | H01 |
| Phân vùng | Sáu trường bắt buộc của 3a: thiếu, chỉ có khoảng trắng, thiếu nhiều trường; pháp nhân thiếu | 6/6 trường, 3 vùng sai | R01, R13 |
| Phân vùng | Email người được giao: khớp; khác chữ hoa và khoảng trắng; không có tài khoản | 3/3 | H01, E11, R10 |
| Phân vùng | Số văn bản: mới; đã dùng; đã dùng nhưng khác chữ hoa và khoảng trắng | 3/3 | H01, R04, E04 |
| Phân vùng | Họ tên người chạy, người ký so với người được giao: khác; trùng; trùng sau khi bỏ khác biệt chữ hoa và khoảng trắng | 3/3 | H01, R02, R03, E06 |
| Phân vùng | Ngày văn bản và việc cần làm: đúng dạng; sai dạng; việc chưa làm | 3/3 | H01, R14 |
| Bảng quyết định | Ngoại lệ 3d: bị khóa khẩn × pháp nhân còn quản trị viên đang hoạt động khác × khai "quên mật khẩu, vắng mặt dài" | 4/4 cột | H02, H01, R05, H06 |
| Bảng quyết định | Ngoại lệ 3f về nghỉ việc: đã nghỉ việc ở mọi hồ sơ; đã ghi ngày nghỉ việc ở pháp nhân trong văn bản; chỉ ghi ở pháp nhân ngoài văn bản; cùng lúc bị khóa khẩn | 4/4 cột | R07, R09, E07, R08 |
| Trạng thái × thao tác | Tài khoản × lệnh mở khóa: Đã khóa bằng tay, Đã khóa khẩn (mở được); Đang hoạt động, Tạm khóa (ô cấm); tự khóa vì nghỉ việc (ô cấm, 3f) | 2/2 chuyển, 3/3 ô cấm | H01, H02, R11, R07 |
| Trạng thái × thao tác | Số văn bản: chưa dùng sang đã dùng khi lệnh xong; giữ chưa dùng khi lệnh dừng hoặc lỗi; đã dùng thì chặn | 3/3 | H01, E02, E03, R04 |
| Trạng thái × thao tác | Chuỗi hai chuyển: mở bằng lệnh rồi khóa tay rồi mở trên màn hình | 1/1 | H02 |
| Đồng thời | Hai lệnh cùng số văn bản; hai lệnh khác số trên một tài khoản; lệnh và nút Mở khóa của màn hình trên một tài khoản | 3/3 | E01, E05 |
| Phụ thuộc bên ngoài | Email mật khẩu tạm lỗi; email thông báo kiểm soát lỗi; lần lưu hỏng giữa chừng | 3/3 | E08, E09, E03 |
| Phân quyền | Lệnh không qua ô quyền; người nhận tin: Tổng giám đốc đang hoạt động, không gồm người Đã khóa và chính người được mở | 1/1 | H03 |
| Nhánh của biểu đồ | Biểu đồ 20, khối lệnh quản trị: 3a, 3b, 3c, 3d, 3f, hợp lệ, gửi mật khẩu tạm | 7/7 | R01 đến R09, H01 |
| Không có | Màn hình; danh sách có phân trang; mốc thời gian mới (hạn 24 giờ của mật khẩu tạm đã kiểm ở US-04, US-06) | — | — |
| Ngoài phạm vi | Bốn việc còn lại của lệnh và ngoại lệ 3e; kênh Lark; cách màn hình nhật ký hiện người chạy lệnh; kiểm người ký là Tổng giám đốc | — | Story |
| Câu hỏi mở | Không còn: bốn câu của story đã chốt ngày 2026-12-25 (người dùng quyết, đặc tả BA chưa ghi) | — | R10 đến R13, E08, E12 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính, bước 4, bước 6 | QT bị khóa bằng tay, đang có khóa tạm và số lần sai ở một địa chỉ IP; chạy lệnh | Cửa sổ lệnh hiện câu Mở khóa của bước 6 với họ tên QT, Mindra và số văn bản, mã thoát 0; QT Đang hoạt động, phải đổi mật khẩu, vai trò giữ nguyên; đúng một email mật khẩu tạm hạn 24 giờ; mật khẩu trước khi khóa không đăng nhập được, mật khẩu tạm đăng nhập được và dẫn tới trang đổi mật khẩu; khóa tạm và số lần sai bị xóa; không còn phiên nào của QT đang mở; số văn bản được ghi là đã dùng | PASS | |
| H02 | QT-10a e, QT-48 d, 3d | Mindra có QT và QT2 đều đang hoạt động; GĐ khóa khẩn QT; chạy lệnh, không khai "quên mật khẩu, vắng mặt dài"; sau đó QT2 khóa QT bằng tay và mở trang chi tiết của QT | Lệnh mở được như H01, 3d không chặn; QT không còn dấu khóa khẩn: sau lần khóa tay, trang chi tiết có nút Mở khóa, không có chữ xám M1b, và QT2 mở được trên màn hình | PASS | |
| H03 | Bước 5, Bảng 3.3a, QT-46.7 | Như H01; có thêm một người giữ vai trò Tổng giám đốc đang Đã khóa | TGĐ và GĐ mỗi người nhận đúng một thông báo kiểm soát theo mẫu của lệnh: người chạy lệnh, "mở khóa tài khoản của" QT "tại Mindra", số và ngày văn bản, giờ làm; người Đã khóa và chính QT không nhận | PASS | |
| H04 | QT-48b d, FIN-21 dòng 3a | Như H01 | Nhật ký có đúng một dòng của lần mở khóa: nguồn là lệnh quản trị, không gắn tài khoản người thao tác, ghi họ tên người chạy kèm số và ngày văn bản; giá trị trước là Đã khóa, sau là Đang hoạt động; không chứa mật khẩu; chuỗi mã kiểm tra của nhật ký còn nguyên | PASS | |
| H05 | Bước 6, nhiều pháp nhân | QT giữ vai trò Quản trị và là quản trị viên duy nhất ở cả Hoàn Long và Mindra, bị khóa bằng tay; chạy lệnh với hai pháp nhân HL, MDR | Câu bước 6 và thông báo kiểm soát đều ghi "tại Hoàn Long, Mindra"; một email mật khẩu tạm; mỗi Tổng giám đốc một tin | PASS | |
| H06 | 3d, QT-48 b | QT bị khóa bằng tay, QT2 đang hoạt động; chạy lệnh có khai văn bản ghi quản trị viên còn lại quên mật khẩu; lặp với tài khoản khác và số văn bản khác, khai vắng mặt dài | Cả hai lần mở được như H01 | PASS | |
| H07 | QT-16.3 a | Pháp nhân X đang ngừng hoạt động; quản trị viên duy nhất của X bị khóa bằng tay; chạy lệnh với pháp nhân X | Mở được như H01; X vẫn ngừng hoạt động | PASS | |
| E01 | 3c, đồng thời | Hai lệnh cùng một số văn bản, cho hai tài khoản Đã khóa khác nhau, chạy cùng lúc | Đúng một lệnh thành công; lệnh kia dừng với câu 3c; chỉ một tài khoản được mở, một email mật khẩu tạm | PASS | |
| E02 | QT-48b c | Lệnh dừng lần lượt vì 3b, 3d, 3f; mỗi lần sau đó chạy lại cùng số văn bản với đầu vào đã sửa | Lần chạy lại thành công: lệnh dừng không làm số văn bản bị tính là đã dùng | PASS | |
| E03 | QT-48b c, lỗi giữa chừng | Lần lưu hỏng giữa chừng (bước ghi nhật ký báo lỗi) | Lệnh báo lỗi, mã thoát khác 0; QT vẫn Đã khóa, không có email, không có tin, không có dòng nhật ký; chạy lại cùng số văn bản thì thành công | PASS | |
| E04 | 3c, so số văn bản | Số "05/2027/VB-HL" đã dùng; chạy lệnh khác với " 05/2027/vb-hl " (khác chữ hoa, thừa khoảng trắng) | Dừng với câu 3c; không đổi gì | PASS | |
| E05 | Đồng thời, một tài khoản | Hai lệnh khác số văn bản cùng mở QT, chạy cùng lúc; lặp lại với một lệnh và một lời gọi Mở khóa từ màn hình của QT2 (QT bị khóa bằng tay, có khai "vắng mặt dài") | Mỗi lần đúng một bên mở được và đúng một email mật khẩu tạm; lệnh thua dừng, không đổi gì, số văn bản của nó chưa bị dùng | PASS | |
| E06 | 3b, so họ tên | Họ tên người chạy lệnh chỉ khác họ tên QT ở chữ hoa, chữ thường và khoảng trắng thừa | Dừng với câu thứ nhất của 3b; không đổi gì | PASS | |
| E07 | 3f, pháp nhân ngoài văn bản | QT có hồ sơ đã ghi ngày nghỉ việc ở Hoàn Long, hồ sơ ở Mindra vẫn Đang làm việc; văn bản chỉ ghi Mindra | Mở được như H01: 3f chỉ xét hồ sơ ở pháp nhân trong văn bản và người đã nghỉ việc ở mọi hồ sơ | PASS | |
| E08 | FIN-04 QT-41, câu hỏi 4 | Máy chủ thư từ chối email mật khẩu tạm | QT đã được mở khóa, số văn bản đã dùng; lệnh hiện "Đã mở khóa tài khoản của Quản trị viên tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới" email của QT, mã thoát 2; không tự gửi lại; thông báo kiểm soát vẫn gửi; chạy lại cùng số văn bản thì dừng với câu 3c | PASS | |
| E09 | Bước 5, phụ thuộc lỗi | Máy chủ thư từ chối email thông báo kiểm soát | QT đã được mở khóa và đã nhận mật khẩu tạm; lệnh nêu số thông báo chưa gửi được và thoát với mã khác 0; dòng tin nằm ở bảng tin gửi đi với trạng thái Gửi lỗi | PASS | |
| E10 | Không lộ mật khẩu | Như H01, thu toàn bộ chữ lệnh in ra và log của lần chạy | Không chỗ nào chứa mật khẩu tạm; bảng tin gửi đi chỉ lưu "Đã gửi mật khẩu tạm" | PASS | |
| E11 | Email, chuẩn hóa | Email của QT nhập bằng chữ hoa, có khoảng trắng hai đầu | Khớp tài khoản của QT; mở được như H01 | PASS | |
| E12 | Câu hỏi 3 | QT bị khóa khẩn, rồi QT2 gỡ vai trò Quản trị của QT; chạy lệnh | Mở được như H02 dù QT không còn vai trò Quản trị (câu hỏi 3, đã chốt) | PASS | |
| R01 | 3a | Chạy lệnh thiếu lần lượt từng trường: họ tên người chạy lệnh, họ tên người ký, số văn bản, ngày văn bản, việc cần làm, email người được giao; một lần chỉ nhập khoảng trắng; một lần thiếu hai trường | Mỗi lần hiện câu 3a nêu đúng trường thiếu, thiếu hai trường thì hai câu; mã thoát khác 0; QT vẫn Đã khóa, không email, không tin, không dòng nhật ký, số văn bản chưa bị dùng | PASS | |
| R02 | 3b, người chạy lệnh | Họ tên người chạy lệnh trùng họ tên của QT | Dừng với câu thứ nhất của 3b; không đổi gì | PASS | |
| R03 | 3b, người ký | Họ tên người ký trùng họ tên của QT | Dừng với câu thứ hai của 3b; không đổi gì | PASS | |
| R04 | 3c | Số văn bản đã dùng cho một lệnh mở khóa thành công trước đó; chạy lệnh cho tài khoản Đã khóa khác với cùng số | Dừng với câu 3c nêu số văn bản; không đổi gì | PASS | |
| R05 | 3d | QT bị khóa bằng tay, QT2 đang hoạt động, không khai "quên mật khẩu, vắng mặt dài"; lặp lại khi QT2 đang Tạm khóa | Cả hai lần dừng với câu 3d nêu mã MDR (Tạm khóa vẫn là đang hoạt động, QT-10 b); không đổi gì | PASS | |
| R06 | 3f, pháp nhân | Văn bản ghi pháp nhân mã ABC không có trong hệ thống | Dừng với câu thứ nhất của 3f nêu ABC; không đổi gì | PASS | |
| R07 | 3f, đã nghỉ việc | Mọi hồ sơ nhân viên của QT đều Đã nghỉ việc, tài khoản đã tự khóa | Dừng với câu nghỉ việc của 3f; không đổi gì | PASS | |
| R08 | 3f, khóa khẩn và đã nghỉ việc | QT bị khóa khẩn, sau đó mọi hồ sơ của QT chuyển Đã nghỉ việc | Dừng với câu nghỉ việc của 3f, dù tài khoản bị khóa khẩn (QT-10 f); không đổi gì | PASS | |
| R09 | 3f, đã ghi ngày nghỉ việc | Hồ sơ của QT ở Mindra đã ghi ngày nghỉ việc trong tương lai, QT bị khóa bằng tay | Dừng với câu nghỉ việc của 3f (QT-43.7 b); không đổi gì | PASS | |
| R10 | Câu hỏi 2 | Email người được giao không thuộc tài khoản nào | Dừng với câu "Không có tài khoản nào dùng email" kèm email đã nhập ". Hãy kiểm tra lại văn bản", mã thoát 1; không đổi gì, số văn bản chưa bị dùng | PASS | |
| R11 | Câu hỏi 2 | QT đang Đang hoạt động; lặp lại khi QT đang Tạm khóa | Cả hai lần dừng với câu "Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản", mã thoát 1, không đổi gì: mật khẩu của QT không đổi, không email, khóa tạm giữ nguyên, số văn bản chưa bị dùng | PASS | |
| R12 | Câu hỏi 2 | Người được giao bị khóa bằng tay, không bị khóa khẩn, chỉ giữ vai trò Quản trị ở Hoàn Long; văn bản ghi Mindra. Lặp lại với người không giữ vai trò Quản trị ở đâu | Cả hai lần dừng với câu "Người được giao không giữ vai trò Quản trị tại Mindra. Hãy kiểm tra lại văn bản", mã thoát 1; không đổi gì, số văn bản chưa bị dùng | PASS | |
| R13 | Câu hỏi 1 | Chạy lệnh không ghi pháp nhân nào | Dừng với câu "Thiếu pháp nhân. Hãy nhập đủ theo văn bản", mã thoát 1; không đổi gì, số văn bản chưa bị dùng | PASS | |
| R14 | Đầu vào sai dạng | Ngày văn bản không phải một ngày có thật; việc cần làm là việc chưa làm (đổi email; ba việc khác đã làm ở US-18), hoặc một chữ lạ | Lệnh in cách dùng và lý do, mã thoát khác 0; không đổi gì, số văn bản chưa bị dùng | PASS | |

## Ghi chú kết quả

Lần chạy 2026-12-25: 33 PASS, 0 FAIL. Mọi case chạy bằng test e2e với cơ sở dữ liệu thật.

- Chạy thêm bằng lệnh thật (`node dist/admin-command.js`, bản đã build, trên máy kiểm): một tài khoản bị khóa khẩn được mở (H02), thiếu số văn bản (R01), số văn bản đã dùng (R04), còn quản trị viên khác đang hoạt động (R05), email mật khẩu tạm bị từ chối (E08), hai lệnh cùng số chạy cùng lúc (E01).
- E09 (email thông báo kiểm soát lỗi) chỉ kiểm bằng e2e.
- Ngày 2026-12-26 chạy thêm trong container dựng từ `finny_be/Dockerfile` (nền Debian thay cho Alpine, vì mạng của máy kiểm không tới được kho gói Alpine): H02 mã thoát 0, R01 và R04 mã thoát 1, đúng câu.
