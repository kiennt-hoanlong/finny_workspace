<!-- Mode: Backend (Integration) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-01.md, main fe30856 (v0.5.0, FIN-01 v3.34): QT-48, QT-48a, QT-48b, Bảng 3.3a dòng 19, Bảng 3.4 -->

Dữ liệu chung: dữ liệu của lệnh cài đặt (Hoàn Long, mã HL; Mindra, mã MDR). QT là Quản trị viên, quản trị viên duy nhất của Hoàn Long và Mindra trừ khi case ghi khác; QT2 là quản trị viên thứ hai của Mindra. CL là Trưởng bộ phận chiến lược (Quản lý, Người lập phiếu ở Mindra). KTT là Kế toán trưởng (Kế toán, Kế toán trưởng ở cả hai pháp nhân). TGĐ là Tổng giám đốc Hoàn Long, GĐ là Giám đốc Mindra. "Chạy gán" là chạy lệnh với `--job assign-ceo`, đủ họ tên người chạy, họ tên người ký, số và ngày văn bản, email của CL, pháp nhân MDR. "Chạy cấp lại" là chạy lệnh với `--job reissue-password` cho email của QT, pháp nhân MDR. Mọi case kiểm bằng test e2e của backend. Phần chung của lệnh (3a, 3b, 3c, pháp nhân không có, đồng thời một số văn bản, lỗi giữa chừng) đã kiểm ở TC-15 và chạy chung cho mọi việc; file này chỉ lặp lại phần có khác biệt.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Hai việc mới của một lệnh (một điểm vào, tham số `--job`) | 2/2 | H01, H08 |
| Bảng quyết định | Gán TGĐ: Đã khóa × đã giữ TGĐ ở pháp nhân trong văn bản × giữ vai trò bị cấm (Quản trị bất kỳ đâu; Kế toán, Kế toán trưởng cùng pháp nhân) × nghỉ việc | 5/5 cột (một cột hợp lệ) | H01, R01, R02, R03, R04 |
| Phân vùng | Vai trò đang giữ khi gán TGĐ: không có vai trò nào; Quản lý, Người lập phiếu; Thủ quỹ cùng pháp nhân; Kế toán ở pháp nhân khác; Kế toán cùng pháp nhân; Quản trị ở pháp nhân khác | 6/6 | H05, H01, E02, E02, R03, R03 |
| Bảng quyết định | Cấp lại: Đã khóa (tay, khẩn) × giữ Quản trị ở pháp nhân trong văn bản × còn quản trị viên khác × khai "quên mật khẩu, vắng mặt dài" × nghỉ việc | 6/6 cột | H08, R07, R09, R08, H11, R10 |
| Trạng thái × thao tác | Tài khoản × gán TGĐ: Đang hoạt động, khóa tạm (được); Đã khóa (ô cấm) | 2/2 chuyển, 1/1 ô cấm | H01, E03, R01 |
| Trạng thái × thao tác | Tài khoản × cấp lại: Đang hoạt động, khóa tạm (được, gỡ khóa tạm); Đã khóa tay, Đã khóa khẩn (ô cấm) | 2/2 chuyển, 2/2 ô cấm | H08, R07 |
| Trạng thái × thao tác | Chuỗi hai chuyển: mở khóa bằng lệnh mà email lỗi, rồi cấp lại bằng văn bản mới | 1/1 | E05 |
| Đồng thời | Hai lệnh gán cùng người, cùng pháp nhân, khác số văn bản; lệnh cấp lại và nút Khóa trên màn hình cùng lúc | 2/2 | E01, E06 |
| Phụ thuộc bên ngoài | Email mật khẩu tạm của việc cấp lại lỗi; lần lưu của việc gán hỏng giữa chừng | 2/2 | E04, E07 |
| Phân quyền | Người nhận tin: Tổng giám đốc đang hoạt động, không gồm người Đã khóa và chính người được giao (kể cả khi người đó vừa thành Tổng giám đốc) | 2/2 | H02, H09 |
| Phân vùng | Tên vai trò đã đổi tên hiển thị: ở câu cửa sổ lệnh, ở thông báo, ở câu 3e | 3/3 | H07, R03 |
| Phân vùng | Pháp nhân trong văn bản: một; nhiều; đang ngừng hoạt động | 3/3 mỗi việc | H01, H04, H06, H08, H12 |
| Không có | Màn hình; mốc thời gian mới (hạn 24 giờ của mật khẩu tạm đã kiểm ở US-04, US-06, US-15); lộ mật khẩu ở cửa sổ lệnh (cùng đường gửi thư với việc mở khóa, TC-15 E10) | — | — |
| Ngoài phạm vi | Đổi email, giao quyền quản trị, gỡ vai trò theo văn bản, tin Lark nhờ nối hồ sơ | — | Story |
| Câu hỏi mở | Không còn: bảy câu của story đã tự chốt ngày 2026-12-30 | — | R03, R06, R09, E04, H07 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Gán TGĐ, bước 4, bước 6 | CL đang có một phiên mở; chạy gán | Cửa sổ lệnh hiện "Đã gán vai trò Tổng giám đốc cho Trưởng bộ phận chiến lược tại Mindra theo văn bản số 12/2027", mã thoát 0; CL giữ Tổng giám đốc ở Mindra, người gán để trống; Quản lý, Người lập phiếu giữ nguyên; phiên của CL kết thúc với lý do đổi vai trò; không có email mật khẩu tạm; số văn bản được ghi là đã dùng cho việc `assign-ceo` | PASS | |
| H02 | Gán TGĐ, bước 5, Bảng 3.3a dòng 19, QT-46.7 | Như H01; có thêm một người giữ Tổng giám đốc đang Đã khóa | TGĐ và GĐ mỗi người một tin "Đội phát triển, người chạy lệnh Kỹ sư trực, vừa gán vai trò Tổng giám đốc cho Trưởng bộ phận chiến lược tại Mindra theo văn bản số 12/2027 ngày 04/01/2027 lúc …"; CL (vừa thành Tổng giám đốc) và người Đã khóa không nhận | PASS | |
| H03 | Gán TGĐ, QT-48b d, FIN-21 dòng 3a | Như H01 | Nhật ký có đúng một dòng thêm vai trò của CL ở Mindra: nguồn là lệnh quản trị, không gắn tài khoản người thao tác, ghi họ tên người chạy kèm số và ngày văn bản; như dòng gán vai trò trên màn hình, không có giá trị trước, giá trị sau ghi Quản lý, Người lập phiếu, Tổng giám đốc và vai trò vừa gán là Tổng giám đốc; chuỗi mã kiểm tra còn nguyên | PASS | |
| H04 | Gán TGĐ, nhiều pháp nhân | Chạy gán với HL, MDR | CL giữ Tổng giám đốc ở cả hai; câu bước 6 và thông báo ghi "tại Hoàn Long, Mindra"; mỗi Tổng giám đốc một tin; hai dòng nhật ký, mỗi pháp nhân một dòng | PASS | |
| H05 | Gán TGĐ, QT-45.1 e, QT-08 c | Người mới chưa giữ vai trò nào, chưa có hồ sơ nhân viên; chạy gán với HL, MDR | Gán được ở cả hai; pháp nhân mặc định của người đó là Hoàn Long (pháp nhân đầu tiên trong văn bản); nhật ký có thêm một dòng đổi pháp nhân mặc định | PASS | |
| H06 | Gán TGĐ, QT-16.3 a | Pháp nhân X đang ngừng hoạt động; chạy gán với X | Gán được; X vẫn ngừng hoạt động | PASS | |
| H07 | Gán TGĐ, QT-24 d, câu hỏi 2 | Vai trò Tổng giám đốc đã đổi tên hiển thị thành "Giám đốc điều hành"; chạy gán | Câu bước 6 "Đã gán vai trò Giám đốc điều hành cho …"; thông báo "… vừa gán vai trò Giám đốc điều hành (Tổng giám đốc) cho …" | PASS | |
| H08 | Cấp lại, bước 4, bước 6, QT-04 | QT có một phiên mở, đang bị khóa tạm ở một địa chỉ IP; chạy cấp lại | Cửa sổ lệnh hiện "Đã cấp lại mật khẩu tạm cho Quản trị viên tại Mindra theo văn bản số 12/2027", mã thoát 0; QT vẫn Đang hoạt động, phải đổi mật khẩu, mật khẩu tạm hạn 24 giờ; đúng một email mật khẩu tạm; mật khẩu cũ không đăng nhập được, mật khẩu tạm đăng nhập được và dẫn tới đổi mật khẩu; khóa tạm và số lần sai bị xóa; phiên kết thúc với lý do cấp lại mật khẩu; vai trò giữ nguyên; số văn bản được ghi là đã dùng cho việc `reissue-password` | PASS | |
| H09 | Cấp lại, bước 5, Bảng 3.3a dòng 19 | Như H08 | TGĐ và GĐ mỗi người một tin "Đội phát triển, người chạy lệnh Kỹ sư trực, vừa cấp lại mật khẩu tạm cho Quản trị viên tại Mindra theo văn bản số 12/2027 ngày 04/01/2027 lúc …"; QT không nhận | PASS | |
| H10 | Cấp lại, QT-48b d | Như H08 | Nhật ký có đúng một dòng cập nhật tài khoản QT: nguồn là lệnh quản trị, ghi người chạy và văn bản; trước là hạn mật khẩu tạm cũ, sau là hạn mới và phải đổi mật khẩu; không chứa mật khẩu | PASS | |
| H11 | Cấp lại, 3d, QT-48 b | QT2 đang hoạt động; chạy cấp lại có khai văn bản ghi QT2 quên mật khẩu; lặp với số văn bản khác, khai vắng mặt dài | Cả hai lần cấp lại được như H08 | PASS | |
| H12 | Cấp lại, nhiều pháp nhân, QT-16.3 a | Chạy cấp lại với HL, MDR; quản trị viên duy nhất của pháp nhân X đang ngừng hoạt động, chạy cấp lại với X | Lần đầu câu ghi "tại Hoàn Long, Mindra"; lần sau cấp lại được, X vẫn ngừng hoạt động | PASS | |
| E01 | Gán TGĐ, đồng thời | Hai lệnh gán TGĐ cho CL ở Mindra, hai số văn bản khác nhau, chạy cùng lúc | Đúng một lệnh thành công; lệnh kia dừng với câu "Người được giao đã giữ vai trò này tại Mindra. Hãy kiểm tra lại văn bản", số văn bản của nó chưa bị dùng; CL có đúng một dòng Tổng giám đốc ở Mindra | PASS | |
| E02 | Gán TGĐ, QT-27 c | CL giữ thêm Kế toán ở Hoàn Long và Thủ quỹ ở Mindra; chạy gán với MDR | Gán được: Kế toán ở pháp nhân khác và Thủ quỹ không cấm kiêm với Tổng giám đốc | PASS | |
| E03 | Gán TGĐ, QT-10 b | CL đang bị khóa tạm vì gõ sai mật khẩu đủ số lần; chạy gán | Gán được; khóa tạm giữ nguyên | PASS | |
| E04 | Cấp lại, câu hỏi 5 | Máy chủ thư từ chối email mật khẩu tạm của QT | Hiện "Đã cấp lại mật khẩu tạm cho Quản trị viên tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới" email của QT, mã thoát 2; số văn bản đã dùng; thông báo kiểm soát vẫn gửi; chạy lại cùng số thì dừng với câu 3c | PASS | |
| E05 | Mở khóa rồi cấp lại | QT bị khóa, không còn quản trị viên nào; mở khóa bằng lệnh mà email mật khẩu tạm lỗi; sau đó chạy cấp lại với số văn bản mới | Lần cấp lại thành công, QT nhận mật khẩu tạm mới và đăng nhập được (gỡ giới hạn đã ghi ở US-15) | PASS | |
| E06 | Cấp lại, đồng thời | QT2 đang hoạt động; chạy cấp lại (khai vắng mặt dài) cùng lúc QT2 bấm Khóa QT trên màn hình; lặp vài lần | Mỗi lần: hoặc lệnh xong (một email, số văn bản đã dùng), hoặc lệnh dừng với câu 3f "đã bị khóa", không email, số văn bản chưa bị dùng; cuối cùng QT Đã khóa | PASS | |
| E07 | Gán TGĐ, lỗi giữa chừng | Người chưa giữ vai trò nào; lần lưu hỏng ở bước ghi nhật ký | Lệnh báo lỗi; không có vai trò mới, pháp nhân mặc định không đổi, không tin, không dòng nhật ký, số văn bản chưa bị dùng; chạy lại cùng số thì thành công | PASS | |
| R01 | Gán TGĐ, 3f | CL bị QT khóa bằng tay; chạy gán | Dừng với "Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản"; không đổi gì | PASS | |
| R02 | Gán TGĐ, 3f, câu hỏi 3 | CL đã giữ Tổng giám đốc ở Mindra; chạy gán với MDR, rồi với HL, MDR | Cả hai lần dừng với "Người được giao đã giữ vai trò này tại Mindra. Hãy kiểm tra lại văn bản"; lần sau cũng không gán ở Hoàn Long | PASS | |
| R03 | Gán TGĐ, 3e, câu hỏi 1, 2 | Chạy gán cho KTT với MDR; vai trò Kế toán đổi tên hiển thị thành "Kế toán viên" rồi chạy lại; chạy gán cho QT với MDR; chạy gán cho một người chỉ giữ Quản trị ở Hoàn Long, với MDR | Lần một "Kế toán trưởng còn giữ vai trò Kế toán, Kế toán trưởng. Hãy bổ sung văn bản ghi các vai trò cần gỡ"; lần hai nêu "Kế toán viên, Kế toán trưởng"; hai lần sau nêu "còn giữ vai trò Quản trị"; không đổi gì | PASS | |
| R04 | Gán TGĐ, 3f nghỉ việc | Hồ sơ của CL ở Mindra đã ghi ngày nghỉ việc trong tương lai; lặp với người mà mọi hồ sơ đều Đã nghỉ việc | Cả hai lần dừng với câu nghỉ việc của 3f; không đổi gì | PASS | |
| R05 | Gán TGĐ, 3b | Người ký là CL | Dừng với câu thứ hai của 3b; không đổi gì | PASS | |
| R06 | Gán TGĐ, câu hỏi 7 | Chạy gán có `--admins-unavailable forgot-password` | Lệnh in cách dùng và lý do, mã thoát 1; không đổi gì | PASS | |
| R07 | Cấp lại, 3f | QT bị QT2 khóa bằng tay rồi QT2 thôi Quản trị; lặp với QT bị GĐ khóa khẩn | Cả hai lần dừng với "Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản"; không đổi gì | PASS | |
| R08 | Cấp lại, 3d | QT2 đang hoạt động ở Mindra và Hoàn Long; chạy cấp lại không khai lý do, với MDR rồi với MDR, HL | Dừng với câu 3d nêu MDR; lần sau mỗi pháp nhân một câu; không đổi gì | PASS | |
| R09 | Cấp lại, câu hỏi 4 | Chạy cấp lại cho CL (không giữ Quản trị ở đâu) | Dừng với "Người được giao không giữ vai trò Quản trị tại Mindra. Hãy kiểm tra lại văn bản"; không đổi gì | PASS | |
| R10 | Cấp lại, 3f nghỉ việc | Hồ sơ của QT ở Mindra đã ghi ngày nghỉ việc | Dừng với câu nghỉ việc của 3f; không đổi gì | PASS | |

## Ghi chú kết quả

Lần chạy 2026-12-30: 29 PASS, 0 FAIL. Mọi case chạy bằng test e2e với cơ sở dữ liệu thật (`test/admin-command-assign-ceo.e2e-spec.ts`, `test/admin-command-reissue-password.e2e-spec.ts`); 33 case của TC-15 chạy lại vẫn PASS. Chưa chạy bằng lệnh thật trên TEST: chờ merge, rồi chạy theo số văn bản QC đưa.
