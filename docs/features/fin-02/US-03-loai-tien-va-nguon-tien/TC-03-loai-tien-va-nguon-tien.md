Last run: 2026-12-28 (sửa lỗi rà soát 28/12/2026: case mới H118, H119, E112). Trước đó: 2026-12-28 (rà soát FIN-02: case mới H117). Trước đó: 2026-12-28 (sửa lỗi lẻ 28/12/2026: case mới H114, H115, H116, E106, E107, E108, E109, E110, E111, R116, R117, R118, R119, R120). Trước đó: 2026-12-24 (TASK-1247 phần 3, liên kết Xem sổ: case mới H110, H111, H112, H113, R114, R115). Trước đó: 2026-12-24 (TASK-1247 phần 2: case mới H106, H107, H108, H109, E96, E97, E98, E99, E100, E101, E102, E103, E104, E105, R94, R95, R96, R97, R98, R99, R100, R101, R102, R103, R104, R105, R106, R107, R108, R109, R110, R111, R112, R113; chạy lại H03, H05, H11, H14, H22, H24, H25, H32, H35, H42, H43, E05, E14, E44, R01, R09, R10, R20, R44b, R51, R51b, R51c, R51d, R51e, R51f, R53, R54, R57, R65, R80, R81). Trước đó: 2026-12-23 (TASK-1247: case mới H98, H99, H100, H101, H102, H103, H104, H105, R91, R92, R93; chạy lại H04, H05, H11, H26, H30, H32, H40, H41, H50, R07, R40). Trước đó: 2026-12-18
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình có design, Integration cho phần chờ design, lệnh gửi thẳng, đồng thời và việc chạy theo lịch) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md 4.13, 4.16; docs/r0-fin-21.md 4.9 (bản 31d385b); sequences.md#1, #7, #8, #22 -->
<!-- TASK-1247 (23/12/2026): thêm H98 đến H105, R91 đến R93; R43b chuyển BYPASS; chữ đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản fb1f16c. Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247 -->
<!-- TASK-1247 phần 2 (24/12/2026): thêm H106 đến H109, E96 đến E105, R94 đến R113; E24, R38, R76 chuyển BYPASS; chữ và luồng đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản 4ff10ef, docs/r0-fin-21.md bản 69a453d. Kế hoạch: plan.md, mục TASK-1247, phần 2 -->
<!-- TASK-1247 phần 3 (24/12/2026): thêm H110 đến H113, R114, R115 cho liên kết Xem sổ; đối chiếu docs/r0-fin-02.md, docs/r0-fin-13.md bản 5faf683. Kế hoạch: plan.md, mục TASK-1247, phần 3 -->

Dữ liệu dựng sẵn: Hoàn Long (HL, mã nhỏ nhất) và Mindra (MD), cả hai có đánh dấu Được kiêm nhiệm trừ khi case nói khác. Kế toán trưởng (KTT) ở HL và MD; Kế toán (KT) và Thủ quỹ (TQ) ở HL; Tổng giám đốc HL (TGĐ HL); Giám đốc MD (GĐ MD); Quản lý (QL, chỉ Xem FIN-02) ở HL; Quản trị (QTV). Hệ thống tài khoản nạp sẵn (US-01).
Case ghi "API" kiểm thêm bằng lệnh gửi thẳng; phần Figma chưa vẽ làm theo cách bố trí ở issue #24 (BA đồng ý 18/12/2026) nên các case đó cũng kiểm trên màn hình. Tin Lark kiểm ở hộp thư email (chưa nối Lark).

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Nhánh biểu đồ | #22 thêm: 2a, 2e, 2f, 2b, hợp lệ | 5/5 | R01, R02–R04, R05, R06, H02 |
| Nhánh biểu đồ | #22 sửa: 2f, ô khóa, hợp lệ | 3/3 | R05, R10, H03 |
| Nhánh biểu đồ | #22 ngừng dùng, dùng lại, xóa: 2c, 2g, 2d, dùng lại, được phép | 5/5 | R07, R08, R09, H04, H04, H05 |
| Nhánh biểu đồ | #7 thêm nguồn tiền: 3a, 3h, 3j, 3b, 3i, 3c, 3d, 3e, 3k (cùng công ty), 3g, hợp lệ, opt 3k (công ty khác), opt 3f, xác nhận | 14/14 | R20–R33, H11, E14, H13, H40 |
| Nhánh biểu đồ | #7 nhánh mới của bản 31d385b: 3l, 3m | 2/2 | R34, R35 |
| Nhánh biểu đồ | #8 sửa: Sửa 1a, lưu ngay, opt đổi mức tồn quỹ | 3/3 | R40, H20, H21 |
| Nhánh biểu đồ | #8 đổi người giữ quỹ: 2a, đủ điều kiện, xác nhận | 3/3 | R41, H22, H42 |
| Nhánh biểu đồ | #8 ngừng dùng, dùng lại: được phép, xác nhận đổi trạng thái | 2/2 (3a, 2c ngoài phạm vi) | H24, H25, H43 |
| Nhánh biểu đồ | #8 xóa: chưa dùng | 1/1 (4a ngoài phạm vi) | H26 |
| Nhánh biểu đồ | #1 chung: gửi, loop nhắc, rút khi chưa quyết, rút khi đã quyết, từ chối, xác nhận | 6/6 | H30, H50, H31, R52, H41, H40 |
| Nhánh FIN-21 4.9 | Gửi: chưa có lý do, 1a, 1b, 1c, 36.3 chuyển công ty khác, 1d | 6/6 | R60, R36, E40, R65, H45, R44 |
| Nhánh FIN-21 4.9 | Quyết định: 6e, 6c, người đề nghị chỉ có Rút (4a), 6b, 6f, 6a, xác nhận | 7/7 | R54, R53, H32, R50, E41, R51, H40 |
| Phân vùng | Mã loại tiền: hợp lệ, chữ thường, 2 ký tự, 4 ký tự, có số | 5/5 | H02, R02, R03, E01, R04 |
| Phân vùng | Tên: có chữ, rỗng, chỉ khoảng trắng | 3/3 | H02, R05, R05b |
| Phân vùng | Lý do của hộp gửi: có chữ, rỗng, chỉ khoảng trắng, dán quá 500, gửi thẳng quá 500 | 5/5 | H11, R60, R61, E43, R62 |
| Biên | Số chữ số thập phân 0, 4 (nhận), 5, -1 (không nhận) | 4/4 | E02, R11 |
| Biên | Tên loại tiền 100, 101; mã nguồn tiền 30, 31; tên nguồn tiền 200, 201; số tài khoản 50, 51 | 8/8 | E03, E10 |
| Biên | Lý do 500, 501 | 2/2 | E43, R62 |
| Biên | Tệp 20 MB và lớn hơn 20 MB (tệp xác nhận, tệp căn cứ) | 4/4 | E11, R34, R63 |
| Biên | Mức tồn quỹ quỹ tiền mặt 0, 1; số âm | 3/3 | R27, E12, R26 |
| Bảng quyết định | Loại nguồn × ô bắt buộc: Tiền mặt (mức tồn quỹ), Ngân hàng (ngân hàng, số tài khoản, nhắc tệp), Ví điện tử (không bắt buộc, không nhắc tệp) | 3/3 cột | H11, H12, E13 |
| Bảng quyết định | Tài khoản × loại nguồn × loại tiền: 111 tiền mặt VND, 112 ngân hàng VND, 1122 ngân hàng USD, 112 cho tiền mặt, 111 cho ngân hàng, 1121 cho USD, 131 | 7/7 cột | H11, H12, E15, R23, R24, R25, R22 |
| Bảng quyết định | Người giữ quỹ × Được kiêm nhiệm: có đánh dấu (KT, KTT, TQ được; QL không), không đánh dấu (TQ được; KTT không, câu riêng) | 4/4 cột | H11, E16, R31, R32 |
| Bảng quyết định | Số tài khoản trùng: cùng công ty, công ty khác, khác nhau | 3/3 cột | R33, E14, H11 |
| Bảng quyết định | Người quyết định: công ty có TGĐ; HL chưa có TGĐ; MD chưa có Giám đốc; người đề nghị là TGĐ duy nhất quyết được; không còn TGĐ khác | 5/5 cột | H40, E40, E40b, H45, R65 |
| Bảng quyết định | Ai thấy gì ở màn xác nhận: người quyết định, người đề nghị, TGĐ công ty khác, người không phải hai loại trên | 4/4 cột | H32, H32, E42, R55 |
| Bảng quyết định | Kiểm lại lúc xác nhận: đạt, người đề nghị bị khóa tạm (R110, thay E46 theo issue #82), người đề nghị bị khóa, người đề nghị mất quyền, người giữ quỹ hết đủ điều kiện, tài khoản ngừng dùng, loại tiền ngừng dùng | 6/6 cột | H40, R51, R51b, R51c, R51d, R51e |
| Bảng quyết định | Phân quyền FIN-02: không Xem, QTV, chỉ Xem, có Tạo, có Sửa, có Xóa, thiếu đúng ô của thao tác, công ty ngừng hoạt động | 8/8 cột | R70, R71, R72, H11, H20, H24, R75, R73 |
| Trạng thái × thao tác | Loại tiền Đang dùng, Ngừng dùng × sửa, ngừng dùng, dùng lại, xóa | 6/6 chuyển hợp lệ, 2/2 ô cấm | H03, H04, H05, E04; R12, R13 |
| Trạng thái × thao tác | Nguồn tiền Chờ xác nhận (tạo), Đang dùng, Đang dùng chờ đổi người giữ quỹ, Đang dùng chờ ngừng dùng, Ngừng dùng, Ngừng dùng chờ dùng lại × sửa, đổi người giữ quỹ, ngừng dùng, dùng lại, xóa, rút | 9/9 chuyển hợp lệ, 6/6 nhóm ô cấm | H20, H22, H24, H25, H26, H31, H33, H34, H35; R44, R45, R46, R47, R48, R49 |
| Trạng thái × thao tác | Đề nghị Chờ xác nhận, Đã xác nhận, Từ chối, Đã rút × xác nhận, từ chối, rút | 3/3 chuyển hợp lệ, 3/3 nhóm ô cấm | H40, H41, H31; R52, R53, R53b |
| Mốc thời gian | Nhắc lại: ngày 4, ngày 5, ngày 10; đã rút; công ty ngừng hoạt động; hoạt động lại; lỡ một lần chạy; chạy hai lần trong ngày | 8/8 | E50, H50, E51, E52, E53, E55, E56, E54 |
| Đồng thời | Hai lần tạo cùng mã nguồn tiền; hai lần xác nhận; xác nhận và rút cùng lúc; hai lần thêm cùng mã loại tiền | 4/4 | E44, E41, E45, E05 |
| Phụ thuộc | Kho tệp không lưu được (tệp xác nhận, tệp căn cứ); gửi thông báo | 3/3 | R35, R64, H30 |
| Danh sách | Nguồn tiền: rỗng, sắp theo mã, ẩn Ngừng dùng mặc định, lọc loại nguồn, trạng thái, Thiếu tệp; xác nhận: rỗng, chờ ở trên | 8/8 | E20, H10, H10, H14, H14, H14, E42, H32 |
| Danh mục khác | Tài khoản còn nguồn tiền gắn (UC 4.2 1c); bỏ Được kiêm nhiệm (QT-80 d) | 4/4 | R80, R81, R82, H80 |
| Bảng quyết định | Người giữ quỹ mất điều kiện × cách mất: gỡ vai trò, khóa, khóa khẩn, nghỉ việc; gỡ một vai trò mà vẫn đủ điều kiện | 5/5 cột | H90, H91, H92, H93, E90 |
| Bảng quyết định | Người nhận tin dòng 4: có người có ô Sửa FIN-02; không còn ai (TGĐ, câu khác); người mất điều kiện tự có ô Sửa | 3/3 cột | H90, E91, H90 |
| Phân vùng | Nguồn tiền do người đó giữ: Đang dùng, chờ đổi người giữ quỹ, Chờ xác nhận tạo, Ngừng dùng; một và hai quỹ | 5/5 | H90, E95, E93, E93, E92 |
| Rà soát quyền, báo cáo | Dòng cần chú ý người giữ quỹ, ghi chú Được kiêm nhiệm, số đếm báo cáo tháng, Hồ sơ của tôi, ô chọn sau nghỉ việc | 5/5 | H95, H96, H97, H94, R90 |
| Ngoài phạm vi | Ngừng dùng 3a, Xác nhận 2c, Xem sổ, khóa ô khi đã có bút toán, xóa 4a vì đã có bút toán, kiểm thêm 4.16 #2, #3, 4.13 #8 đến #15 | — | Chờ FIN-13 (mục Việc để lại của index) |
| Ngoài phạm vi | Bảng 4.9 dòng 3, 4, 5; Hết hiệu lực (S3 của FIN-21); Số ngày nhắc lại đổi được (kiểm thêm FIN-21 #2) | — | Story 4, story 5 |
| Ngoài phạm vi | Mục nguồn tiền trong báo cáo ngoại lệ (QT-85, ghi ở #1 nhánh xác nhận) | — | FIN-21 4.10 |
| Ngoài phạm vi | Màn hình trang Loại tiền và các phần chưa có design (story, out_of_scope) | — | Kiểm ở mức API tới khi có design |
| Bảng quyết định | Ngừng dùng loại tiền × nguồn tiền gắn: Đang dùng, Chờ xác nhận tạo, Ngừng dùng chờ dùng lại, Ngừng dùng không chờ, không có (issue #19) | 5/5 cột | R08, R08b, R08c, E06, H04 |
| Bảng quyết định | Nguồn tiền Ngừng dùng: sửa tên, sửa ô khác, đổi người giữ quỹ, nhãn Cần đổi người giữ quỹ trước và sau dùng lại (issue #20) | 4/4 cột | E21, R42, R43, E23 |
| Câu báo | Bảy câu dev viết, BA duyệt ở issue #21 | 7/7 | R51b đến R51e, R37, R38, R49 |
| Bảng quyết định | VND và mã loại tiền (user chốt 18/12/2026): xóa VND, bỏ đánh dấu hạch toán, sửa mã loại tiền chưa dùng | 3/3 cột | R14, R15, R16 |
| Bảng quyết định | Nguồn tiền có đề nghị chờ × thao tác: chờ tạo (khóa hết), chờ đổi người giữ quỹ (khóa hết), chờ ngừng dùng (sửa và đổi người giữ quỹ được, xóa và ngừng dùng khóa; user chốt 18/12/2026 theo issue #20), chờ dùng lại (chỉ sửa tên) | 4/4 cột | R45, R44, E24, R44b, E21 |
| Bảng quyết định | Issue #19 hỏi thêm (BA trả lời 18/12/2026): dùng lại khi loại tiền hoặc tài khoản Ngừng dùng chặn lúc bấm; ngừng dùng, xóa tài khoản gắn nguồn tiền đang chờ chặn | 3/3 cột | R51e, R51f, R51d |
| Bảng quyết định | Issue #22: tài khoản theo loại nguồn và loại tiền, nhận theo số hiệu kể cả tài khoản con | 4/4 cột | H11, H12, E15, E15b, R25b |
| Ô khóa | Issue #23: mã nguồn tiền không sửa sau khi tạo | 1/1 | R43b |
| Màn hình | Issue #24: 15 phần Figma chưa vẽ làm theo cách bố trí dev ghi | — | Các case liên quan kiểm trên màn hình |
| Câu báo | Issue #25 (BA duyệt, sửa câu 1 và 4): mười câu, VND 0 chữ số thập phân | 10/10 | R10, R14–R16, R41b, R42, R43, R43b, R51d–R51f |
| Quy ước chung | FIN-02 mục 2.3: hỏi lại mật khẩu khi xác nhận (dòng 13), ký tự của Mã nguồn tiền (dòng 15), phân trang 50 dòng và sắp xếp (dòng 7), đổi công ty lúc đang mở biểu mẫu (dòng 9); dòng được chọn ở trang khác (QT-93 a) | 5/5 | H40, R57, R29, E25, R76, E26 |
| Ngoài phạm vi | Hai người sửa cùng một nguồn tiền, loại tiền (FIN-01 mục 6 dòng 7): FIN-02 mục 2.3 dòng 6 không liệt kê hai bản ghi này | — | Không làm; lần lưu sau ghi đè như US-01 |
| Lối vào | Mục Nguồn tiền ở trang Lối vào Danh mục (issue #12) | 2/2 | H18, R74 |
| Câu chữ (TASK-1247) | Chữ đổi theo đặc tả fb1f16c: hộp hỏi ngừng dùng loại tiền, hộp hỏi xóa loại tiền, hộp hỏi xóa nguồn tiền, câu 2c, tên đề nghị Thêm nguồn tiền (màn hình; tin), câu Sửa 1a, câu Sửa 1c, dòng ghi chú hộp gửi khi đổi người giữ quỹ, ngừng dùng, dùng lại | 11/11 câu | H98, H99, H100, R91, H101, H102, R92, R93, H103, H104, H105 |
| Trạng thái × thao tác | Đề nghị Đổi người giữ quỹ: Chờ xác nhận sang Hết hiệu lực khi đề nghị Ngừng dùng của cùng nguồn tiền được xác nhận; Hết hiệu lực × xác nhận, từ chối, rút | 1/1 chuyển, 3/3 ô cấm | H107; R94 |
| Bảng quyết định | Hai đề nghị Ngừng dùng và Đổi người giữ quỹ cùng chờ × việc của Tổng giám đốc: xác nhận ngừng dùng trước; xác nhận đổi trước; từ chối ngừng dùng; xác nhận ngừng dùng mà kiểm lại không đạt; chỉ có đề nghị ngừng dùng | 5/5 cột | H107, E96, R95, R96, H43 |
| Đồng thời | Xác nhận ngừng dùng cùng lúc xác nhận đổi người giữ quỹ; cùng lúc rút đề nghị đổi; xóa tài khoản cùng lúc từ chối đề nghị thêm nguồn tiền gắn tài khoản đó | 3/3 | E97, E98, E101 |
| Phụ thuộc | Tin Bảng 3.1 dòng 28 cho người đề nghị đổi; mất kết nối lúc tải tệp xác nhận, tệp căn cứ (MSG-CHUNG-35) | 3/3 | H108, R107, R108 |
| Nhãn | QT-59 e: nhãn theo việc đang chờ: thêm, đổi người giữ quỹ, ngừng dùng, dùng lại | 4/4 | H11, H22, H24, H106 |
| Bảng quyết định | 4.2 khi tài khoản gắn nguồn tiền: ngừng dùng × (chỉ Đang dùng; chỉ đang chờ; cả hai thì câu Đang dùng); xóa × (chỉ đang chờ thì 3b; đang chờ và đã dùng ở nơi khác thì 3a) | 5/5 cột | R80, R51d, R102, R51d, R103 |
| Bảng quyết định | Dùng lại nguồn tiền × loại tiền, tài khoản: đều dùng được; loại tiền Ngừng dùng; tài khoản Ngừng dùng; tài khoản không còn được hạch toán; cả hai không dùng được (chỉ câu loại tiền); lệnh gửi thẳng | 6/6 cột | H25, R51e, R51f, E102, E103, R104 |
| Bảng quyết định | Loại tiền đã được dùng × nơi dùng: nguồn tiền; chỉ bút toán; chưa dùng ở đâu × sửa số chữ số thập phân, xóa | 6/6 ô | R10, R09, R105, R106, H03, H05 |
| Danh sách | Nguồn tiền: lọc không ra dòng (QT-93 j) | 1/1 | E100 |
| Câu chữ (TASK-1247 phần 2) | Theo đặc tả 4ff10ef: nhãn Pháp nhân ở biểu mẫu nguồn tiền và ở màn Xác nhận (ô lọc, cột, chi tiết); câu 3k; câu mục 2.3 dòng 9; câu 1c của FIN-21; câu 6e (MSG-CHUNG-08); câu trùng mã loại tiền, mã nguồn tiền (MSG-CHUNG-24); câu 3o (MSG-CHUNG-54); nút Đóng của hộp mật khẩu | 12/12 chỗ | H109, E14, R97, R65, R98, R99, R100, R101, E104 |
| Hồi quy | Hộp có ô mật khẩu của FIN-01 (PasswordActionDialog) giữ nút Hủy sau khi tách khóa locale | 1/1 | R109 |
| Bảng quyết định | Nhiều điều không đạt lúc xác nhận, hiện câu đầu tiên (issue #82, BA đã trả lời): khóa tạm và tài khoản kế toán; khóa dài hạn, khóa tạm và tài khoản kế toán; hết quyền và tài khoản kế toán; người giữ quỹ, tài khoản kế toán và hết quyền; hết hạn khóa tạm | 5/5 cột | R110, R111, R112, R113, E105 |
| Câu hỏi đã trả lời | Ngừng dùng, xóa loại tiền: hỏi trước, bấm đồng ý mới kiểm (issue #80) | — | Như app đang làm; R91 |
| Ngoài phạm vi | Câu 3j, 3b của nguồn tiền | — | TASK-1263 |
| Phân vùng | Xem sổ: nguồn tiền Đang dùng, Ngừng dùng, không có ở pháp nhân; có và không có quyền Xem FIN-13; lọc một nguồn, tất cả nguồn, kỳ trước | 7/7 | H110, H111, H112, H113, R114, R115 |
| Rà soát 28/12/2026 | Hộp Xóa loại tiền và phím Enter | 1/1 | H117 |

## Case

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính 1 | Cài đặt mới; KTT HL mở danh sách loại tiền (API) | Có VND, Đồng tiền hạch toán Có, Đang dùng, 0 chữ số thập phân (user chốt, báo BA ở issue #25); chạy nạp lại không sinh dòng thứ hai | PASS |  |
| H02 | Chính 2 | KTT HL thêm USD, "Đô la Mỹ", 2 chữ số, không đánh dấu hạch toán (API) | USD Đang dùng; câu "Đã thêm loại tiền USD"; nhật ký Thêm | PASS |  |
| H03 | Chính 3 | USD chưa có nguồn tiền; KTT đổi tên và số chữ số thành 0 (API) | Lưu; nhật ký Sửa có giá trị trước và sau; câu "Đã lưu loại tiền USD" | PASS |  |
| H04 | Chính 4, 5 | USD không còn nguồn tiền gắn; người có quyền Xóa ngừng dùng, rồi dùng lại (API) | Ngừng dùng rồi Đang dùng; hai dòng nhật ký; danh sách vẫn hiện USD lúc Ngừng dùng kèm nhãn | PASS |  |
| H05 | Chính 6 | EUR chưa được dùng; người có quyền Xóa xóa (API) | EUR mất khỏi danh sách; nhật ký Xóa; câu "Đã xóa loại tiền EUR" | PASS |  |
| E01 | 2e | Mã "USDD" (4 ký tự) | Không lưu, câu 2e | PASS |  |
| E02 | Bảng 4.13a | Thêm JPY với 0 chữ số, KRW với 4 chữ số | Cả hai lưu được | PASS |  |
| E03 | Bảng 4.13a | Tên 100 ký tự; tên 101 ký tự (API) | 100 lưu; 101 không lưu, câu "Tên loại tiền tối đa 100 ký tự. Hãy rút gọn" (FIN-01 mục 6 dòng 8) | PASS |  |
| E04 | QT-93 g | USD Ngừng dùng; KTT sửa tên (API) | Lưu được, USD vẫn Ngừng dùng | PASS |  |
| E05 | 2a | Hai lệnh thêm GBP gửi cùng lúc (e2e) | Một lệnh lưu, lệnh kia câu 2a; chỉ một dòng GBP | PASS |  |
| R01 | 2a | Thêm "USD" khi đã có USD | Không lưu, câu 2a | PASS |  |
| R02 | 2e | Mã "usd" | Không lưu, câu 2e (không tự đổi hoa) | PASS |  |
| R03 | 2e | Mã "US" | Không lưu, câu 2e | PASS |  |
| R04 | 2e | Mã "U5D" | Không lưu, câu 2e | PASS |  |
| R05 | 2f | Tên rỗng khi thêm; lần khác khi sửa | Không lưu, câu 2f | PASS |  |
| R05b | 2f | Tên chỉ có khoảng trắng | Không lưu, câu 2f | PASS |  |
| R06 | 2b | Thêm CNY có đánh dấu Đồng tiền hạch toán; lần khác sửa USD bật đánh dấu | Không lưu, câu 2b; VND vẫn là đồng tiền hạch toán duy nhất | PASS |  |
| R07 | 2c | Ngừng dùng VND | Câu 2c, VND vẫn Đang dùng | PASS |  |
| R08 | 2g | USD có nguồn tiền VCB-USD Đang dùng; ngừng dùng USD | Câu 2g nêu VCB-USD, USD vẫn Đang dùng | PASS |  |
| R08b | 2g, issue #19 | USD chỉ có nguồn tiền VCB-USD Chờ xác nhận tạo; ngừng dùng USD | Không đổi, câu chờ xác nhận của issue #19 nêu VCB-USD | PASS |  |
| R08c | 2g, issue #19 | USD chỉ có TCB-USD Ngừng dùng với đề nghị Dùng lại đang chờ; ngừng dùng USD | Không đổi, câu chờ xác nhận của issue #19 nêu TCB-USD | PASS |  |
| E06 | 2g, issue #19 | USD chỉ có TCB-USD Ngừng dùng, không đề nghị nào chờ; ngừng dùng USD | Ngừng dùng được | PASS |  |
| R09 | 2d | USD có nguồn tiền gắn (bất kỳ trạng thái); xóa USD | Câu 2d, USD còn | PASS |  |
| R10 | Bảng 4.13a | USD có nguồn tiền gắn; lệnh gửi thẳng đổi số chữ số thập phân (API) | Không lưu, câu số 4 của issue #25; giá trị giữ nguyên | PASS |  |
| R11 | Bảng 4.13a | Số chữ số thập phân 5; lần khác -1 (API) | Không lưu, câu "Số chữ số thập phân phải từ 0 đến 4. Hãy nhập lại" (mẫu câu 4.7 ngoại lệ 3a) | PASS |  |
| R12 | Trạng thái | USD Ngừng dùng; lệnh ngừng dùng lần nữa (API) | Không đổi, câu "Việc này vừa được người khác làm. Hãy tải lại trang" (FIN-01 mục 6 dòng 12) | PASS |  |
| R13 | Trạng thái | USD Đang dùng; lệnh dùng lại (API) | Không đổi, câu FIN-01 mục 6 dòng 12 | PASS |  |
| R14 | QT-52 b (user chốt 18/12/2026) | VND chưa có nguồn tiền nào; lệnh xóa VND (API) | Không xóa, câu số 1 của issue #25 | PASS |  |
| R15 | QT-52 b | Sửa VND bỏ đánh dấu Đồng tiền hạch toán (API) | Không lưu, câu số 2 của issue #25; VND vẫn là đồng tiền hạch toán | PASS |  |
| R16 | Chính 3 | EUR chưa được dùng; lệnh gửi thẳng đổi mã thành EUX (API) | Không lưu, câu số 3 của issue #25 | PASS |  |
| H10 | 4.16 bước 1 | HL có TM-HL, VCB-HL, TCB-HL (Ngừng dùng); KTT mở Nguồn tiền | Thấy TM-HL, VCB-HL theo mã, đủ cột; TCB-HL ẩn; số tài khoản đủ | PASS | artifacts/H10-buoc-1-danh-sach-nguon-tien.png |
| H11 | Chính 2, 3 | KTT thêm VCB-HL Ngân hàng, Vietcombank, số 0071000123456, VND, 1121, người giữ quỹ điền sẵn KTT, có tệp; Lưu, nhập lý do, Gửi | VCB-HL Chờ xác nhận, chọn sẵn; câu "Đã gửi Tổng giám đốc xác nhận nguồn tiền VCB-HL"; một đề nghị Chờ xác nhận, người quyết định TGĐ HL; nhật ký Thêm trên đề nghị | PASS | artifacts/H11-buoc-0-nguoi-giu-quy-dien-san-ktt.png, artifacts/H11-buoc-1-bieu-mau-da-dien.png, artifacts/H11-buoc-2-da-gui.png, artifacts/H11-buoc-3-dong-moi-chon-san.png |
| H12 | Chính 2 | KTT thêm TM-HL Tiền mặt, VND, 1111, mức tồn quỹ 50.000.000 | Chờ xác nhận; không có ô ngân hàng, số tài khoản; không nhắc tệp | PASS |  |
| H13 | 3f | Thêm nguồn Ngân hàng không có tệp | Vẫn gửi được; nhắc 3f màu vàng; dòng có nhãn Thiếu tệp; gắn tệp sau thì nhãn mất | PASS |  |
| H14 | Chính 1 | Danh sách có nguồn đủ ba loại, một Ngừng dùng, một Thiếu tệp (API) | Lọc loại nguồn, trạng thái (hiện Ngừng dùng kèm nhãn và nút Dùng lại), Thiếu tệp đều ra đúng dòng | PASS |  |
| H15 | QT-59 k | QL (chỉ Xem) mở danh sách; bấm Hiện ở VCB-HL (API) | Số tài khoản che dạng 8 dấu * rồi 4 số cuối (dài như nhau mọi dòng, user chốt 18/12/2026); Hiện trả đủ số; KTT thấy đủ số, không có nút Hiện | PASS | artifacts/vai-tro-chi-xem-nguon-tien.png |
| H16 | Bước 2 | KTT mở ô tài khoản kế toán (API) | Mọi tài khoản được hạch toán; nhóm 111, 112 đứng đầu dưới nhãn Gợi ý, còn lại theo số hiệu | PASS |  |
| H17 | Bước 2, QT-80 | HL có Được kiêm nhiệm; KTT mở ô người giữ quỹ (API) | Có KT, KTT, TQ đang hoạt động; không có QL, không có người bị khóa | PASS |  |
| E10 | Bảng 4.16 | Mã 30 và 31 ký tự; tên 200 và 201; số tài khoản 50 và 51 (API) | Giá trị đúng biên lưu; lệch một ký tự không lưu, câu "<Tên ô> tối đa N ký tự. Hãy rút gọn" (FIN-01 mục 6 dòng 8) | PASS |  |
| E11 | Bảng 4.16 trường 13 | Tệp xác nhận đúng 20 MB | Nhận tệp, lưu được | PASS |  |
| E12 | 3e | Quỹ tiền mặt mức tồn quỹ 1 | Lưu được | PASS |  |
| E13 | QT-59 b | Ví điện tử MOMO-HL không ngân hàng, không số tài khoản, không tệp | Lưu được; không nhắc 3f, không nhãn Thiếu tệp | PASS |  |
| E13b | Bảng 4.16 trường 5 | Ví điện tử, ô Nhà cung cấp ví gõ tên "MoMo" (không chọn trong danh mục ngân hàng) | Lưu được, danh sách hiện "MoMo" ở cột Ngân hàng | PASS |  |
| E14 | 3k | MD có nguồn tiền số 0071000123456; KTT HL thêm nguồn cùng số | Vẫn gửi được; nhắc 3k (không nêu tên công ty) | PASS |  |
| E15 | 3i | Nguồn Ngân hàng USD với 1122 | Lưu được | PASS |  |
| E15b | Issue #22 | HL có tài khoản riêng 11221 dưới 1122; nguồn Ngân hàng USD với 11221 | Lưu được | PASS |  |
| E16 | QT-80, QT-37.2 FIN-01 | MD không có Được kiêm nhiệm; người giữ quỹ là TQ MD | Lưu được | PASS |  |
| E17 | QT-80 c, QT-37.2 FIN-01 | MD không có Được kiêm nhiệm; KTT MD mở biểu mẫu thêm | Ô người giữ quỹ không điền sẵn KTT (không đủ điều kiện), chỉ liệt kê TQ MD | PASS |  |
| E20 | Chính 1 | Công ty chưa có nguồn tiền; mở danh sách | Câu trạng thái trống "Hoàn Long chưa có nguồn tiền. Bấm Thêm nguồn tiền để khai báo trước khi ghi bút toán tiền" | PASS | artifacts/E20-buoc-1-trang-thai-trong.png |
| E21 | QT-93 g, issue #20 | TCB-HL Ngừng dùng; KTT bấm Sửa, đổi tên | Biểu mẫu chỉ ô Tên sửa được, ô khác chỉ xem; lưu được, vẫn Ngừng dùng | PASS |  |
| E23 | QT-59 l, issue #20 | TCB-HL Ngừng dùng, người giữ quỹ bị khóa; sau đó TGĐ xác nhận dùng lại | Lúc Ngừng dùng không có nhãn Cần đổi người giữ quỹ; dùng lại xong dòng hiện nhãn | PASS |  |
| E24 | Issue #20 (user chốt 18/12/2026) | VCB-HL chờ ngừng dùng; KTT sửa tên, rồi đổi người giữ quỹ sang KT, nhập lý do, Gửi | Sửa lưu ngay; đề nghị đổi người giữ quỹ gửi được, VCB-HL có hai đề nghị chờ; TGĐ xác nhận từng đề nghị độc lập | BYPASS |  |
| E22 | QT-59 j, kiểm thêm 4.16 #1 | HL có VCB-HL; KTT MD thêm VCB-HL ở MD | Lưu được | PASS |  |
| E25 | FIN-02 mục 2.3 dòng 7 | Công ty có 50 nguồn tiền, rồi 51 (API dựng dữ liệu); bấm tiêu đề cột Tên | 50 dòng một trang, dòng 51 ở trang hai; sắp xếp theo cột vừa bấm | PASS | artifacts/E25-buoc-1-trang-hai.png, artifacts/E25-buoc-2-sap-xep-theo-ten.png |
| E26 | QT-93 a, FIN-21 4.9 "Mở bản ghi đích", FIN-01 UC 4.5 5a | Công ty có hơn 50 nguồn tiền; mở danh sách với một nguồn tiền được chọn nằm ở trang 2 (qua Mở bản ghi đích, liên kết trong hộp khóa người giữ quỹ, hoặc dòng vừa thêm) | Danh sách mở đúng trang có dòng được chọn; dòng hiện ra và được chọn | PASS | artifacts/E26-buoc-1-mo-dung-trang-co-dong-chon.png |
| R20 | 3a | HL đã có VCB-HL Đang dùng; thêm VCB-HL ở HL | Không lưu, câu 3a, không mở hộp gửi | PASS |  |
| R21 | 3h, 3j | Tên rỗng; lần khác chưa chọn tài khoản | Không lưu, câu 3h; câu 3j | PASS |  |
| R22 | 3b | Chọn 131; lần khác 1281 | Không lưu, câu 3b đúng chữ đặc tả, ô tài khoản viền đỏ | PASS |  |
| R23 | 3i | Tiền mặt với 1121 | Không lưu, câu 3i | PASS |  |
| R24 | 3i | Ngân hàng với 1111 | Không lưu, câu 3i | PASS |  |
| R25 | 3i | Ngân hàng USD với 1121 | Không lưu, câu 3i | PASS |  |
| R25b | Issue #22 | Nguồn Ngân hàng VND với 1122; lần khác quỹ tiền mặt VND với 1112 | Không lưu, câu 3i | PASS |  |
| R26 | 3d | Số dư tối thiểu -1; lần khác mức tồn quỹ -1 | Không lưu, câu 3d | PASS |  |
| R27 | 3e | Tiền mặt bỏ trống mức tồn quỹ; lần khác nhập 0 | Không lưu, câu 3e | PASS |  |
| R28 | 3c | Ngân hàng thiếu ngân hàng; lần khác thiếu số tài khoản | Không lưu, câu 3c | PASS |  |
| R29 | FIN-02 mục 2.3 dòng 15 | Mã nguồn tiền có khoảng trắng hoặc chữ có dấu ("VCB HL", "Quỹ-HL"), dán vào ô | Ô đánh dấu đỏ, không lưu, câu "Mã nguồn tiền chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại" | PASS |  |
| R31 | 3g | HL có Được kiêm nhiệm; người giữ quỹ là QL; lần khác để trống (API) | Không lưu, câu 3g bản có đánh dấu | PASS |  |
| R32 | 3g | MD không có Được kiêm nhiệm; người giữ quỹ là KTT MD | Không lưu, câu 3g bản không đánh dấu | PASS |  |
| R33 | 3k, kiểm thêm 4.16 #6 | HL có VCB-HL số 0071000123456; thêm VCB3-HL cùng số | Không lưu, câu 3k nêu VCB-HL | PASS |  |
| R34 | 3l | Tệp xác nhận lớn hơn 20 MB | Câu 3l, không nhận tệp, không lưu; biểu mẫu giữ dữ liệu | PASS |  |
| R35 | 3m | Kho tệp không lưu được tệp xác nhận | Câu 3m, không lưu nguồn tiền, không có đề nghị | PASS |  |
| R36 | FIN-21 1a, kiểm thêm FIN-21 #4 | VCB2-HL đang Chờ xác nhận (tạo); thêm nguồn tiền cùng mã VCB2-HL | Câu 1a, không có đề nghị thứ hai; dòng VCB2-HL nhãn Chờ xác nhận, không có Sửa, Xóa | PASS |  |
| R37 | Issue #21 câu 5 | Lệnh gửi thẳng tạo nguồn tiền với loại tiền Ngừng dùng | Không lưu, câu số 5 của issue #21 | PASS |  |
| R38 | Issue #21 câu 6 | Lệnh gửi thẳng tạo nguồn tiền với tài khoản Ngừng dùng hoặc không được hạch toán | Không lưu, câu số 6 của issue #21 | BYPASS |  |
| R39 | Bước 2 | Lệnh gửi thẳng tạo nguồn tiền ở HL với tài khoản riêng của MD | Không lưu, câu số 6 của issue #21 | PASS |  |
| H18 | Issue #12, #24 | KTT mở trang Lối vào Danh mục | Nhóm Tiền tệ có mục Loại tiền và Nguồn tiền, mở đúng trang | PASS | artifacts/H18-buoc-1-nhom-tien-te.png |
| H20 | Sửa bước 1 | VCB-HL Đang dùng; KTT đổi tên, chi nhánh, số dư tối thiểu | Lưu ngay; câu "Đã lưu nguồn tiền VCB-HL"; nhật ký Sửa; TGĐ HL nhận thông báo kiểm soát (Bảng 3.1 dòng 11) không nêu số tiền | PASS |  |
| H21 | Sửa bước 1, QT-80 g | TM-HL Đang dùng, người giữ quỹ TQ (vai trò Thủ quỹ không có ô Xem FIN-02); KTT đổi mức tồn quỹ | TGĐ HL nhận thông báo kiểm soát dòng 11 không nêu số tiền; TQ nhận tin dòng 22 với câu cuối "Hãy hỏi Kế toán trưởng mức mới" | PASS |  |
| H22 | Đổi người giữ quỹ bước 2 | TM-HL người giữ quỹ KTT; KTT đổi sang TQ, nhập lý do, Gửi | Câu "Đã gửi Tổng giám đốc xác nhận đổi người giữ quỹ TM-HL"; nhãn Chờ xác nhận đổi người giữ quỹ; người giữ quỹ vẫn là KTT; TM-HL vẫn chọn được | PASS |  |
| H23 | QT-59 l | Người giữ quỹ của TM-HL bị khóa tài khoản | Dòng hiện nhãn Cần đổi người giữ quỹ; KTT sửa tên TM-HL không đổi người giữ quỹ thì lưu được | PASS |  |
| H24 | Ngừng dùng bước 3 | VCB-HL Đang dùng; người có quyền Xóa bấm Ngừng dùng, nhập lý do, Gửi | Câu "Đã gửi Tổng giám đốc xác nhận ngừng dùng nguồn tiền VCB-HL"; nhãn Chờ xác nhận ngừng dùng; vẫn Đang dùng | PASS |  |
| H25 | Dùng lại bước 3 | TCB-HL Ngừng dùng; bấm Dùng lại, nhập lý do, Gửi (API) | Câu "Đã gửi Tổng giám đốc xác nhận dùng lại nguồn tiền TCB-HL"; vẫn Ngừng dùng tới khi xác nhận | PASS |  |
| H26 | Xóa bước 4 | VCB2-HL Đang dùng chưa có bút toán; người có quyền Xóa xóa, đồng ý ở hộp (API) | Mất khỏi danh sách; câu "Đã xóa nguồn tiền VCB2-HL"; chọn dòng liền trên; nhật ký Xóa | PASS |  |
| R40 | Sửa 1a, kiểm thêm 4.16 #7 | VCB-HL đã được xác nhận; lệnh gửi thẳng đổi số tài khoản; lần khác đổi loại nguồn, ngân hàng, loại tiền, tài khoản | Không lưu, câu Sửa 1a nêu đúng ô; trên biểu mẫu năm ô chỉ xem | PASS |  |
| R41 | Đổi người giữ quỹ 2a | Đổi người giữ quỹ TM-HL sang QL | Không lưu, câu 3g, không có đề nghị | PASS |  |
| R41b | Issue #25 câu 6 | Đổi người giữ quỹ TM-HL sang chính người đang giữ | Không tạo đề nghị, câu số 6 của issue #25 | PASS |  |
| H30 | QT-38.1, kiểm thêm 4.16 #8 | Sau H11 | TGĐ HL nhận đúng một thông báo kiểm soát (FIN-21 Bảng 3.1 dòng 1) ghi "Mở Finny để xem lý do", không chép lý do | PASS |  |
| H31 | Rút đề nghị, QT-59 j | VCB2-HL Chờ xác nhận (tạo); KTT (người đề nghị) bấm Rút đề nghị | Câu "Đã rút đề nghị VCB2-HL"; đề nghị Đã rút; VCB2-HL mất khỏi danh sách; thêm lại mã VCB2-HL được | PASS |  |
| H32 | FIN-21 bước 4, 5, 4a | Sau H11; TGĐ HL và KTT HL (người đề nghị) mở Quản trị › Xác nhận của Tổng giám đốc | Cả hai thấy menu và đề nghị, cột Công ty, đề nghị chờ ở trên; chi tiết theo Bảng 4.9b có lý do, tệp căn cứ (gồm tệp xác nhận mở tài khoản của VCB-HL và tệp chọn ở hộp gửi, bấm mở được), Mở bản ghi đích; TGĐ có Xác nhận, Từ chối; KTT chỉ có Rút yêu cầu | PASS | artifacts/H32-buoc-1-danh-sach-ktt.png, artifacts/H32-buoc-2-chi-tiet-nguoi-de-nghi.png, artifacts/H32-buoc-3-chi-tiet-tgd.png |
| H33 | Rút đổi người giữ quỹ | Sau H22; KTT rút | Câu "Đã rút đề nghị đổi người giữ quỹ TM-HL"; người giữ quỹ vẫn KTT; nút mở lại | PASS |  |
| H34 | Rút ngừng dùng | Sau H24; KTT rút | Câu rút ngừng dùng; VCB-HL Đang dùng, hết nhãn chờ | PASS |  |
| H35 | Rút dùng lại | Sau H25; người đề nghị rút (API) | Câu rút dùng lại; TCB-HL vẫn Ngừng dùng | PASS |  |
| H36 | FIN-21 4a | VCB2-HL Chờ xác nhận (tạo); KTT mở chi tiết ở màn Xác nhận của Tổng giám đốc, bấm Rút yêu cầu, đồng ý ở hộp hỏi; lần khác bấm Không | Đồng ý: đề nghị Đã rút, câu "Đã rút yêu cầu", nhật ký Sửa trên đề nghị, VCB2-HL mất khỏi danh mục; bấm Không: không đổi gì | PASS | artifacts/H36-buoc-1-hop-hoi-rut.png, artifacts/H36-buoc-2-da-rut.png |
| H40 | FIN-21 bước 6, 7, FIN-02 mục 2.3 dòng 13 | TGĐ HL bấm Xác nhận đề nghị tạo VCB-HL, đồng ý ở hộp hỏi lại, nhập đúng mật khẩu ở hộp hỏi lại mật khẩu | VCB-HL Đang dùng; đề nghị Đã xác nhận kèm người và thời điểm; nhật ký Sửa trên đề nghị (FIN-21) và trên nguồn tiền (FIN-02) cùng mã truy vết; câu "Đã xác nhận, thay đổi đã có hiệu lực"; KTT nhận tin kết quả; người giữ quỹ nhận tin dòng 20; không có thêm thông báo kiểm soát | PASS | artifacts/H40-buoc-1-da-xac-nhan.png |
| H41 | FIN-21 6b, 4a của 4.16, kiểm thêm 4.16 #4 | TGĐ HL từ chối đề nghị tạo VCB2-HL, có ý kiến | Đề nghị Từ chối; VCB2-HL mất khỏi danh sách; KTT nhận tin; tạo lại VCB2-HL được, ở Chờ xác nhận | PASS |  |
| H42 | Đổi người giữ quỹ, QT-80 g | TGĐ HL xác nhận đề nghị ở H22 | Người giữ quỹ TM-HL là TQ; TQ nhận tin dòng 20 với câu cuối "Hãy hỏi Kế toán trưởng mức tồn quỹ tối đa", nút mở Hồ sơ của tôi (TQ không có Xem FIN-02); KTT nhận tin dòng 21 | PASS |  |
| H43 | Ngừng dùng, dùng lại | TGĐ HL xác nhận đề nghị ở H24; lần khác ở H25 | VCB-HL Ngừng dùng, không có trong danh sách chọn nguồn tiền; TCB-HL Đang dùng | PASS |  |
| H44 | Từ chối đổi trạng thái | TGĐ HL từ chối đề nghị ở H24 | VCB-HL giữ Đang dùng, hết nhãn chờ; KTT nhận tin | PASS |  |
| H45 | QT-36.3, kiểm thêm FIN-21 #3 | QTV bật ô Tạo FIN-02 cho TGĐ HL; TGĐ HL tạo TCB2-HL | Người quyết định là GĐ MD; GĐ MD thấy đề nghị khi làm việc ở HL và ở MD, có Xác nhận, Từ chối; TGĐ HL chỉ có Rút | PASS |  |
| E40 | FIN-21 1b, QT-36.1 b | HL không còn TGĐ đang hoạt động; KTT HL tạo nguồn tiền | Đề nghị gửi GĐ MD (thứ tự FIN-01 QT-26.1c b); GĐ MD xác nhận được | PASS |  |
| E40b | QT-36.1 b, FIN-01 QT-26.1c b | MD không còn Giám đốc đang hoạt động; KTT MD tạo nguồn tiền | Đề nghị gửi TGĐ HL; TGĐ HL xác nhận được | PASS |  |
| E46 | FIN-21 6a; thay bằng R110, E105 (issue #82) | KTT (người đề nghị) bị khóa tạm do nhập sai mật khẩu; TGĐ HL bấm Xác nhận | Xác nhận được như thường | BYPASS |  |
| E41 | FIN-21 6f | Hai lệnh xác nhận cùng một đề nghị gửi cùng lúc; lần khác xác nhận và từ chối cùng lúc (e2e) | Một lệnh có hiệu lực; lệnh kia câu 6f, không đổi gì; một dòng nhật ký quyết định | PASS |  |
| E42 | Kiểm thêm FIN-21 #1 | Đề nghị của HL do TGĐ HL quyết; GĐ MD mở màn xác nhận; danh sách của người chưa có đề nghị nào | GĐ MD không thấy đề nghị đó; danh sách rỗng hiện "Chưa có yêu cầu xác nhận nào" | PASS |  |
| E43 | FIN-21 bước 2, kiểm thêm #6, #10 | Ở hộp gửi: gõ quá 500 ký tự; dán 600 ký tự; lý do đúng 500 ký tự rồi Gửi | Ô dừng ở 500; dán thì cắt và hiện câu cắt bớt; 500 ký tự gửi được | PASS | artifacts/E43-buoc-2-dan-600-ky-tu.png |
| E44 | QT-37.7 b | Hai lệnh tạo nguồn tiền cùng mã TCB3-HL gửi cùng lúc (e2e) | Một nguồn tiền, một đề nghị; lệnh kia câu 1a hoặc 3a | PASS |  |
| E45 | 2b của Rút, 6f | Lệnh rút và lệnh xác nhận cùng một đề nghị gửi cùng lúc (e2e) | Chỉ một lệnh có hiệu lực; lệnh kia hiện câu Rút đề nghị 2b hoặc 6f; trạng thái nguồn tiền khớp với lệnh có hiệu lực | PASS |  |
| R42 | Issue #20 | TCB-HL Ngừng dùng; xem dòng; lệnh gửi thẳng đổi người giữ quỹ | Menu ⋯ chỉ có Dùng lại và Xóa, không có Đổi người giữ quỹ; lệnh gửi thẳng không tạo đề nghị, câu số 5 của issue #25 | PASS | artifacts/R42-buoc-1-menu-ngung-dung.png |
| R43 | Issue #20 | TCB-HL Ngừng dùng; lệnh gửi thẳng sửa chi nhánh, mức tồn quỹ | Không lưu, câu số 5 của issue #25 | PASS |  |
| R43b | Issue #23 | VCB-HL Đang dùng; biểu mẫu Sửa; lệnh gửi thẳng đổi mã | Ô Mã chỉ xem; lệnh gửi thẳng không lưu, câu số 10 của issue #25 | BYPASS |  |
| R44 | FIN-21 1d, QT-93 f | TM-HL chờ đổi người giữ quỹ; KTT xem dòng; lệnh gửi thẳng sửa, xóa, ngừng dùng, đổi người giữ quỹ lần nữa | Nút Sửa mờ, hiện "Đang chờ Tổng giám đốc xác nhận" khi di chuột; trong menu ⋯ các mục Đổi người giữ quỹ, Ngừng dùng, Xóa mờ, dưới tên có câu đó; lệnh gửi thẳng không lưu, câu 1d (đổi người giữ quỹ lần nữa: câu 1a) | PASS | artifacts/R44-buoc-1-sua-mo-khi-cho.png, artifacts/R44-buoc-2-menu-muc-mo.png |
| R44b | QT-93 f, issue #20 | VCB-HL chờ ngừng dùng; lệnh gửi thẳng xóa, ngừng dùng lần nữa | Trong menu ⋯ mục Ngừng dùng, Xóa mờ, Đổi người giữ quỹ bấm được; xóa không lưu, câu 1d; ngừng dùng lần nữa câu 1a | PASS | artifacts/R44b-buoc-1-menu-cho-ngung-dung.png |
| R45 | QT-37.7 c | VCB2-HL Chờ xác nhận (tạo); lệnh gửi thẳng sửa, xóa, ngừng dùng | Không đổi, câu 1d | PASS |  |
| R46 | Trạng thái | VCB-HL Đang dùng; lệnh dùng lại (API) | Không tạo đề nghị, câu FIN-01 mục 6 dòng 12 | PASS |  |
| R47 | Trạng thái | TCB-HL Ngừng dùng; lệnh ngừng dùng (API) | Không tạo đề nghị, câu FIN-01 mục 6 dòng 12 | PASS |  |
| R48 | QT-02 b | TCB-HL Ngừng dùng; lệnh gửi thẳng chọn TCB-HL ở nơi chọn nguồn tiền (danh sách chọn của API) | TCB-HL không có trong danh sách chọn; Chờ xác nhận cũng không có | PASS |  |
| R49 | Rút | Người không phải người đề nghị gửi thẳng lệnh rút | Không rút, câu số 7 của issue #21 | PASS |  |
| R50 | FIN-21 6b | TGĐ HL bấm Từ chối không nhập ý kiến | Câu 6b, đề nghị vẫn Chờ xác nhận | PASS |  |
| R51 | FIN-21 6a, issue #24 | KTT (người đề nghị) bị khóa dài hạn sau khi gửi; TGĐ HL bấm Xác nhận | Hai nút vẫn hiện; bấm Xác nhận thì ô báo đỏ câu 6a bản chỉ từ chối được, đề nghị vẫn Chờ xác nhận; Từ chối vẫn bấm được | PASS |  |
| R51b | 6a, issue #21 câu 4 | Người đề nghị bị gỡ ô Tạo FIN-02 sau khi gửi; TGĐ xác nhận | Không xác nhận, câu số 4 của issue #21 | PASS |  |
| R51c | 6a, issue #21 câu 1 | Người giữ quỹ trong đề nghị tạo bị gỡ vai trò; TGĐ xác nhận | Không xác nhận, câu số 1 | PASS |  |
| R51d | Issue #19 hỏi thêm 2 | VCB-HL Chờ xác nhận (tạo) gắn 1121; ngừng dùng 1121, lần khác xóa 1121 | Không đổi, câu số 9 của issue #25 nêu 1121 và VCB-HL | PASS |  |
| R51e | Issue #19 hỏi thêm 1 | TCB-USD Ngừng dùng, USD đã Ngừng dùng (E06); bấm Dùng lại TCB-USD | Hộp gửi không mở, không có đề nghị, câu số 7 của issue #25 | PASS |  |
| R51f | Issue #19 hỏi thêm 1 | TCB-HL Ngừng dùng gắn 1121, 1121 đã Ngừng dùng; bấm Dùng lại TCB-HL | Hộp gửi không mở, không có đề nghị, câu số 8 của issue #25 | PASS |  |
| R52 | Rút đề nghị 2b | Đề nghị vừa được TGĐ xác nhận; KTT bấm Rút đề nghị trên trang cũ | Không rút, câu 2b | PASS |  |
| R53 | FIN-21 6c | Đề nghị Đã xác nhận, Từ chối, Đã rút; mở chi tiết; lệnh gửi thẳng xác nhận, từ chối, rút | Không có nút; lệnh gửi thẳng không đổi gì | PASS |  |
| R53b | Kiểm thêm FIN-21 #9 | Đề nghị đang Chờ xác nhận; người đề nghị mở chi tiết | Lý do chỉ xem, không có nút sửa; API không có lệnh sửa đề nghị (muốn đổi thì rút rồi gửi lại) | PASS |  |
| R54 | FIN-21 6e, QT-83 c2 | HL ngừng hoạt động khi đề nghị đang chờ; TGĐ HL và KTT mở chi tiết | Câu 6e ở chỗ các nút, không có Xác nhận, Từ chối, Rút; lệnh gửi thẳng bị từ chối | PASS |  |
| R55 | FIN-21 bước 4 | QL HL (không phải TGĐ, chưa gửi đề nghị) | Menu không có mục Xác nhận của Tổng giám đốc; lệnh gửi thẳng đọc đề nghị của người khác bị từ chối | PASS |  |
| R56 | Quyết định | Người đề nghị (không phải người quyết định) gửi thẳng lệnh xác nhận đề nghị của mình | Từ chối, đề nghị vẫn Chờ xác nhận | PASS |  |
| R57 | FIN-02 mục 2.3 dòng 13, FIN-01 QT-03b | TGĐ HL xác nhận, nhập sai mật khẩu ở hộp hỏi lại; lần khác bấm Đóng; lệnh gửi thẳng không kèm mật khẩu | Không xác nhận, đề nghị vẫn Chờ xác nhận; lần sai tính như một lần đăng nhập sai; từ chối và rút không hỏi mật khẩu | PASS | artifacts/R57-buoc-1-sai-mat-khau.png |
| R60 | FIN-21 bước 2 | Hộp gửi để trống lý do, bấm Gửi | Không gửi, ô viền đỏ, câu chưa nhập lý do; không có nguồn tiền, không có đề nghị | PASS |  |
| R61 | Kiểm thêm FIN-21 #5 | Lý do chỉ có khoảng trắng | Như R60 | PASS |  |
| R62 | Kiểm thêm FIN-21 #12 | Lệnh gửi thẳng với lý do 501 ký tự; lần khác 600 | Không tạo đề nghị, câu "Lý do tối đa 500 ký tự. Hãy rút gọn"; bản ghi đích không bị khóa | PASS |  |
| R63 | Kiểm thêm FIN-21 #11 | Tệp căn cứ lớn hơn 20 MB | Câu quá 20 MB, không nhận tệp, hộp giữ lý do | PASS |  |
| R64 | Kiểm thêm FIN-21 #11 | Kho tệp không lưu được tệp căn cứ, bấm Gửi | Câu "Tải tệp không thành công. Hãy thử lại"; không có đề nghị; bản ghi đích không khóa | PASS | artifacts/R64-buoc-1-tai-tep-loi.png |
| R65 | FIN-21 1c, QT-36.3 c | Chỉ TGĐ HL là TGĐ trong nhóm, MD không có; TGĐ HL (có ô Tạo) tạo nguồn tiền HL | Câu 1c, không có nguồn tiền, không có đề nghị | PASS |  |
| R66 | Kiểm thêm FIN-21 #7 | Hộp gửi đã gõ lý do; bấm Không; lần khác Esc | Hộp đóng, không hỏi lại, không có nguồn tiền, không có đề nghị | PASS | artifacts/R66-buoc-1-bam-khong.png |
| H50 | QT-83 f, FIN-21 3a | Đề nghị tạo ngày N còn chờ; chạy việc nhắc ngày N+5 | TGĐ nhận một thông báo nhắc lại | PASS |  |
| E50 | Biên | Chạy việc nhắc ngày N+4 | Không nhắc | PASS |  |
| E51 | QT-38.2 b | Chạy ngày N+10 (đã nhắc N+5) | Nhắc lần hai | PASS |  |
| E52 | QT-37.6 | Đề nghị đã rút ngày N+3; chạy ngày N+5 | Không nhắc | PASS |  |
| E53 | QT-38.2 e | HL ngừng hoạt động; chạy ngày N+5 | Không nhắc đề nghị của HL | PASS |  |
| E54 | QT-38.2 b | Chạy việc nhắc hai lần ngày N+5 (hai tiến trình cùng lúc) (e2e) | Chỉ một lần nhắc | PASS |  |
| E55 | QT-38.2 e | HL ngừng hoạt động từ N+3, hoạt động lại ngày N+7; chạy 08:00 ngày N+8, rồi N+10 | N+8 nhắc một lần; N+10 nhắc tiếp theo bội số từ ngày tạo | PASS |  |
| E56 | QT-38.2 b, chạy bù | Việc nhắc không chạy ngày N+5; chạy ngày N+6, rồi ngày N+10 | N+6 nhắc một lần (chạy bù); N+10 nhắc lần hai | PASS |  |
| R70 | Phân quyền | Người không có Xem FIN-02 mở trang Nguồn tiền; lệnh gửi thẳng đọc | Bị từ chối, nhật ký Bị từ chối | PASS |  |
| R71 | Phân quyền | QTV gửi lệnh thêm loại tiền, thêm nguồn tiền | Bị từ chối | PASS |  |
| R72 | Phân quyền | QL (chỉ Xem) mở trang; lệnh gửi thẳng thêm, sửa, ngừng dùng, xóa loại tiền và nguồn tiền | Không có nút; lệnh bị từ chối | PASS |  |
| R73 | FIN-01 QT-16.2 | MD ngừng hoạt động; KTT MD mở trang, gửi lệnh thêm | Chỉ xem; lệnh ghi bị từ chối | PASS |  |
| R75 | QT-63, tác nhân 4.13, 4.16 | Người chỉ có Xem và Tạo gửi lệnh sửa, đổi người giữ quỹ; người có Xem và Sửa gửi lệnh ngừng dùng, dùng lại, xóa; người có Xem và Xóa gửi lệnh thêm | Mỗi lệnh bị từ chối, nhật ký Bị từ chối; trên màn hình không có nút tương ứng | PASS |  |
| R76 | FIN-02 mục 2.3 dòng 9 | KTT mở biểu mẫu thêm nguồn tiền ở HL, chuyển sang MD ở thẻ khác, quay lại bấm Lưu | Không lưu, câu "Bạn đã chuyển sang công ty khác. Hãy mở lại biểu mẫu ở công ty cần lưu" | BYPASS | artifacts/R76-buoc-1-da-doi-cong-ty.png |
| H80 | QT-80 d | MD có Được kiêm nhiệm, mọi nguồn tiền đang dùng do TQ giữ; QTV bỏ đánh dấu | Lưu được | PASS |  |
| R74 | Issue #12 | Người không có Xem FIN-02 mở trang Lối vào Danh mục | Không có mục Nguồn tiền | PASS | artifacts/R74-buoc-1-khong-co-nguon-tien.png |
| H90 | FIN-01 G3b, QT-37.3 b, d | HL có Được kiêm nhiệm; KT chỉ giữ vai trò Kế toán, giữ quỹ TM-HL; QTV gỡ vai trò Kế toán | Vẫn gỡ; QTV HL nhận tin Bảng 3.3c dòng 3 nêu TM-HL; KTT HL (ô Sửa FIN-02) nhận tin dòng 4; KT không nhận tin dòng 4 | PASS |  |
| H91 | FIN-01 4.5 bước 5a | KT giữ quỹ TM-HL; QTV khóa tài khoản KT | Vẫn khóa; hộp hiện "Người này đang là người giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long. Hãy chọn người giữ quỹ khác" kèm liên kết; KTT HL nhận tin dòng 4 | PASS |  |
| H92 | FIN-01 4.5 khóa khẩn | Như H91 nhưng khóa khẩn | Vẫn khóa; KTT HL nhận tin dòng 4; hộp không liệt kê nơi đứng tên | PASS |  |
| H93 | FIN-01 QT-43.3 c | Hồ sơ của KT (giữ quỹ TM-HL) có ngày nghỉ việc; việc 00:00 chạy | Tin cho QTV HL có thêm dòng "Người này đang là người giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long. Hãy chọn người giữ quỹ khác"; KTT HL nhận tin dòng 4 | BYPASS |  |
| H94 | FIN-01 Hồ sơ của tôi | KT giữ quỹ TM-HL (Đang dùng), là người giữ quỹ của VCB2-HL đang Chờ xác nhận tạo và TCB-HL Ngừng dùng; KT mở Hồ sơ của tôi | Có dòng "Người giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long"; không có VCB2-HL, TCB-HL | PASS |  |
| H95 | FIN-01 4.12, QT-37.3 e | Sau H90; QTV mở rà soát quyền HL; rồi TGĐ xác nhận đổi người giữ quỹ TM-HL sang TQ | Có dòng riêng "Người giữ quỹ không còn đủ điều kiện" cho TM-HL, trống cột Vai trò và Người gán; sau khi đổi thì dòng mất | PASS |  |
| H96 | FIN-01 4.12 bước 3 | KTT HL giữ quỹ TM-HL; mở rà soát quyền | Dòng vai trò Kế toán trưởng của KTT có ghi chú "Được kiêm nhiệm" kèm tên TM-HL | PASS |  |
| H97 | FIN-01 Bảng 3.3b | Tháng có TM-HL ở trạng thái như H95 trước khi đổi; chạy báo cáo ngoại lệ tháng | Mục dòng cần chú ý có một dòng cho TM-HL (đếm theo nguồn tiền) | BYPASS |  |
| E90 | FIN-01 G3b | KTT giữ cả Kế toán trưởng và Kế toán, giữ quỹ TM-HL; QTV gỡ vai trò Kế toán | Vẫn đủ điều kiện, không có tin dòng 3, dòng 4 | PASS |  |
| E91 | FIN-01 Bảng 3.3c dòng 4, kiểm thêm 4.5 #2 | Ở HL chỉ KTT có ô Sửa FIN-02 (KT đã bị gỡ vai trò); KTT giữ quỹ TM-HL và bị khóa | TGĐ HL nhận câu "…và không còn ai đổi được người giữ quỹ. Hãy giao vai trò Kế toán cho người thay…"; không ai khác nhận tin dòng 4 | PASS |  |
| E92 | FIN-01 Bảng 3.3c | KT giữ quỹ TM-HL và VCB-HL; QTV gỡ vai trò Kế toán | Mỗi người nhận một tin, liệt kê cả hai quỹ sau "của:" | PASS |  |
| E93 | Issue #20 | Người giữ quỹ chỉ của TCB-HL Ngừng dùng và VCB2-HL Chờ xác nhận tạo; bị khóa | Không có câu người giữ quỹ trong hộp khóa, không có tin dòng 4, không có dòng ở rà soát quyền | PASS |  |
| E95 | QT-59 e | TM-HL đang chờ đổi người giữ quỹ từ KT sang TQ; KT bị khóa | Vẫn tính KT là người giữ quỹ TM-HL: câu trong hộp khóa, tin dòng 4, dòng ở rà soát quyền | PASS |  |
| R90 | FIN-01 QT-43.7 b | Hồ sơ của TQ đã ghi ngày nghỉ việc (chưa tới ngày); KTT mở ô người giữ quỹ; lệnh gửi thẳng chọn TQ | Ô chọn không có TQ; lệnh gửi thẳng không lưu, câu 3g | PASS |  |
| R80 | UC 4.2 1c | 1121 gắn với VCB-HL Đang dùng; ngừng dùng 1121 | Câu 1c nêu VCB-HL, 1121 vẫn Đang dùng | PASS |  |
| R81 | UC 4.2 1c | 1121 dùng chung gắn với nguồn tiền của MD; người dùng HL không có Xem ở MD ngừng dùng 1121 | Bị chặn, danh sách chỉ ghi số lượng mục, không hiện mã | PASS |  |
| R82 | QT-80 d, FIN-01 QT-36 | MD có Được kiêm nhiệm, TM-MD Đang dùng do KTT MD giữ; QTV bỏ đánh dấu | Không lưu, câu "Nguồn tiền Tiền mặt Mindra đang do kế toán giữ quỹ. Hãy đổi người giữ quỹ sang thủ quỹ trước" | PASS |  |
| H98 | Chính 4, QT-93 d (TASK-1247) | USD Đang dùng, không còn nguồn tiền gắn; người có quyền Xóa bấm Ngừng dùng ở dòng USD, rồi bấm Không | Hộp hỏi ghi "Ngừng dùng loại tiền USD? Loại tiền này sẽ không chọn được trên chứng từ mới" (câu hỏi ở tiêu đề, vế sau ngay dưới), nút Ngừng dùng và Không; bấm Không thì USD vẫn Đang dùng | PASS | artifacts/H98-buoc-1-hop-hoi-ngung-dung-usd.png |
| H99 | Chính 6, QT-93 d (TASK-1247) | EUR chưa được dùng; người có quyền Xóa bấm Xóa ở dòng EUR, rồi bấm Không | Hộp hỏi ghi "Xóa loại tiền EUR? Việc này không hoàn tác được", nút Xóa tô đỏ và Không; bấm Không thì EUR còn | PASS | artifacts/H99-buoc-1-hop-hoi-xoa-eur.png |
| H100 | 4.16 Xóa bước 4, QT-93 d (TASK-1247) | VCB2-HL Đang dùng chưa có bút toán; người có quyền Xóa chọn Xóa ở dòng VCB2-HL, rồi bấm Không | Hộp hỏi ghi "Xóa nguồn tiền VCB2-HL? Việc này không hoàn tác được", nút Xóa tô đỏ và Không; bấm Không thì VCB2-HL còn | PASS | artifacts/H100-buoc-1-hop-hoi-xoa-nguon-tien.png |
| H101 | Bảng 3.3 dòng 1, FIN-21 4.9 bước 2, 4 (TASK-1247) | KTT HL điền biểu mẫu thêm VCB3-HL, bấm Lưu, nhập lý do, bấm Gửi; TGĐ HL mở Quản trị › Xác nhận của Tổng giám đốc rồi mở đề nghị | Hộp gửi tự điền "Thêm nguồn tiền VCB3-HL của Hoàn Long"; cột loại đề nghị ở danh sách và dòng loại ở chi tiết ghi "Thêm nguồn tiền"; không chỗ nào còn "Tạo nguồn tiền" | PASS | artifacts/H101-buoc-1-hop-gui.png, artifacts/H101-buoc-2-da-gui.png, artifacts/H101-buoc-3-chi-tiet-tgd.png |
| H102 | FIN-21 Bảng 3.1 dòng 1, 8 (TASK-1247) | Sau H101: xem hộp thư TGĐ HL; TGĐ HL xác nhận, xem hộp thư KTT HL. Lần khác, với VCB4-HL, TGĐ HL từ chối | Tin dòng 1 và hai tin dòng 8 (xác nhận, từ chối) gọi đề nghị là "Thêm nguồn tiền VCB3-HL của Hoàn Long" (lần từ chối: VCB4-HL); tin nhắc lại dòng 2 ghép tên bằng cùng một hàm, kiểm ở unit test | PASS | artifacts/H102-buoc-1-hai-ket-qua.png |
| R91 | 2c (TASK-1247) | Người có quyền Xóa bấm Ngừng dùng ở dòng VND, bấm Ngừng dùng ở hộp hỏi | Hộp hỏi vẫn mở, ô báo ghi "VND là đồng tiền hạch toán nên không ngừng dùng được. Hãy giữ loại tiền này"; VND vẫn Đang dùng | PASS | artifacts/R91-buoc-1-chan-ngung-dung-vnd.png |
| R92 | Sửa 1a (TASK-1247) | API: VCB-HL đã được Tổng giám đốc xác nhận; lệnh gửi thẳng đổi số tài khoản | Không lưu, mã lỗi nêu ô Số tài khoản; câu của mã lỗi: "Nguồn tiền đã được Tổng giám đốc xác nhận nên không sửa được Số tài khoản. Hãy thêm nguồn tiền mới nếu cần" (biểu mẫu khóa ô nên chữ kiểm ở unit test frontend) | PASS |  |
| R93 | Sửa 1c (TASK-1247), thay R43b | VCB-HL Đang dùng; mở biểu mẫu Sửa; API: lệnh gửi thẳng đổi mã | Ô Mã chỉ xem; lệnh gửi thẳng không lưu; câu của mã lỗi: "Mã nguồn tiền không sửa được. Hãy thêm nguồn tiền mới nếu cần mã khác" (chữ kiểm ở unit test frontend) | PASS | artifacts/R93-buoc-1-o-ma-chi-xem.png |
| H103 | Bảng 3.3 dòng 2 (TASK-1247) | TM-HL Đang dùng; KTT chọn Đổi người giữ quỹ, chọn người mới, bấm Lưu, rồi bấm Không ở hộp gửi | Hộp gửi có dòng ghi chú "Người giữ quỹ vẫn là người cũ cho tới khi Tổng giám đốc xác nhận"; bấm Không thì không có đề nghị | PASS | artifacts/H103-buoc-1-ghi-chu-doi-nguoi-giu-quy.png |
| H104 | Bảng 3.3 dòng 3 (TASK-1247) | VCB-HL Đang dùng; người có quyền Xóa chọn Ngừng dùng, rồi bấm Không ở hộp gửi | Hộp gửi có dòng ghi chú "Nguồn tiền vẫn dùng được cho tới khi Tổng giám đốc xác nhận"; bấm Không thì không có đề nghị | PASS | artifacts/H104-buoc-1-ghi-chu-ngung-dung.png |
| H105 | Bảng 3.3 dòng 4 (TASK-1247) | VCB2-HL Ngừng dùng, loại tiền và tài khoản kế toán Đang dùng; người có quyền Xóa chọn Dùng lại, rồi bấm Không ở hộp gửi | Hộp gửi có dòng ghi chú "Nguồn tiền chưa dùng được cho tới khi Tổng giám đốc xác nhận"; bấm Không thì không có đề nghị | PASS | artifacts/H105-buoc-1-ghi-chu-dung-lai.png |
| H106 | QT-59 e (TASK-1247 phần 2) | Dựng: TCB-HL Ngừng dùng, loại tiền VND và tài khoản kế toán đều Đang dùng. KT (có Xóa) lọc Trạng thái "Ngừng dùng", chọn Dùng lại ở TCB-HL, nhập lý do, Gửi; sau đó KT bấm Rút đề nghị | Sau khi gửi: dòng TCB-HL vẫn Ngừng dùng, cạnh trạng thái có nhãn "Chờ xác nhận dùng lại", nút Dùng lại và Xóa mờ; sau khi rút: nhãn mất | PASS | artifacts/H106-buoc-1-nhan-cho-dung-lai.png |
| H107 | Xác nhận 2d, QT-59 n, FIN-21 6g (TASK-1247 phần 2) | Dựng: TM-HL Đang dùng, người giữ quỹ KTT; KT gửi Ngừng dùng TM-HL trước, rồi KTT gửi Đổi người giữ quỹ sang TQ (thứ tự này vì nguồn tiền đang chờ đổi người giữ quỹ thì không gửi ngừng dùng được). TGĐ HL mở Quản trị › Xác nhận của Tổng giám đốc, xác nhận đề nghị Ngừng dùng (nhập mật khẩu) | TM-HL Ngừng dùng, người giữ quỹ vẫn là KTT; đề nghị Đổi người giữ quỹ có trạng thái Hết hiệu lực, chi tiết không có nút Xác nhận, Từ chối, Rút yêu cầu; ở màn Nguồn tiền (lọc Ngừng dùng) dòng TM-HL không còn nhãn chờ, không có nút Rút đề nghị, nút Dùng lại và Sửa bấm được; nhật ký có dòng Sửa trên đề nghị đổi (Chờ xác nhận sang Hết hiệu lực) cùng mã truy vết với lần xác nhận ngừng dùng | PASS | artifacts/H107-buoc-1-het-hieu-luc.png, artifacts/H107-buoc-2-nguon-tien.png |
| H108 | Bảng 3.1 dòng 28 (TASK-1247 phần 2) | Sau H107: xem hộp thư của KTT, KT, TQ | KTT (người đề nghị đổi) nhận đúng một tin "Đề nghị đổi người giữ quỹ TM-HL của Hoàn Long đã hết hiệu lực vì quỹ vừa được ngừng dùng lúc (giờ và ngày Tổng giám đốc xác nhận). Quỹ giữ nguyên người giữ quỹ cũ"; KT nhận tin kết quả xác nhận ngừng dùng (dòng 17); TQ không nhận tin giao quỹ (dòng 20), KTT không nhận tin bàn giao quỹ (dòng 21) | PASS |  |
| H109 | Bảng 4.16 dòng 1, FIN-21 4.9 bước 4, Bảng 4.9b (TASK-1247 phần 2) | KTT bấm Thêm nguồn tiền; TGĐ HL mở Quản trị › Xác nhận của Tổng giám đốc rồi mở một đề nghị | Ô chỉ xem ở đầu biểu mẫu có nhãn "Pháp nhân"; ở màn Xác nhận, ô lọc, cột của danh sách và dòng ở chi tiết đều ghi "Pháp nhân"; không chỗ nào trong bốn chỗ còn ghi "Công ty" | PASS | artifacts/H109-buoc-1-bieu-mau.png, artifacts/H109-buoc-2-man-xac-nhan.png |
| H110 | 4.16 bước 1, FIN-13 4.7 bước 4, ngoại lệ 4a (TASK-1247 phần 3) | Dựng: TM-HL (tài khoản 1111) có bút toán Nợ 9.000.000 ngày 20/11/2026 và Có 2.000.000 ngày 10/12/2026; kỳ đang mở là 12/2026. KTT mở Danh mục › Nguồn tiền, bấm Xem sổ ở dòng TM-HL | Mọi dòng có liên kết Xem sổ; mở "Sổ chi tiết 1111 · TM-HL", ô Nguồn tiền là TM-HL, từ 01/12/2026 đến 31/12/2026, Số dư đầu kỳ 9.000.000 Nợ, Cộng phát sinh Có 2.000.000, Số dư cuối kỳ 7.000.000 Nợ | PASS | artifacts/H110-buoc-1-lien-ket-xem-so.png, artifacts/H110-buoc-2-so-chi-tiet-ky-dang-mo.png, artifacts/H110-buoc-3-dien-thoai.png |
| H111 | 4.16 bước 1 (TASK-1247 phần 3) | KTT lọc Trạng thái Ngừng dùng, bấm Xem sổ ở TCB-HL rồi bấm Quay lại | Mở "Sổ chi tiết 1121 · TCB-HL", ô Nguồn tiền hiện TCB-HL dù đã ngừng dùng, "Không có phát sinh trong kỳ"; Quay lại về danh sách, giữ bộ lọc Ngừng dùng | PASS | artifacts/H111-buoc-1-nguon-tien-ngung-dung.png, artifacts/H111-buoc-2-so-cua-nguon-ngung-dung.png |
| H112 | FIN-13 4.9, 1b (TASK-1247 phần 3) | Tiếp H110: bấm số ở dòng Số dư đầu kỳ | Mở kỳ 11/2026, vẫn lọc TM-HL, có dòng Nợ 9.000.000 | PASS | artifacts/H112-buoc-1-ky-truoc-giu-nguon-tien.png |
| H113 | FIN-13 4.7 bước 4 (TASK-1247 phần 3) | Dựng: VCB8-HL có Nợ 3.000.000, VCB9-HL có Nợ 5.000.000, cùng tài khoản 11217, kỳ 12/2026. Bấm Xem sổ của VCB9-HL, đổi ô Nguồn tiền sang VCB8-HL, rồi sang Tất cả | Lần lượt chỉ có 5.000.000; chỉ có 3.000.000; đủ hai dòng và tiêu đề "Sổ chi tiết tài khoản 11217", số dư cuối kỳ 8.000.000 | PASS | artifacts/H113-buoc-1-tat-ca-nguon-tien.png |
| H114 | Bảng 4.16 dòng 11, 12 (V22) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Thêm nguồn tiền Ngân hàng hợp lệ, Số dư tối thiểu 50.000.000, Mức tồn quỹ tối đa trống | Qua bước kiểm, mở hộp gửi Tổng giám đốc; không có câu 3d | PASS (trình duyệt, test) |  |
| H115 | Bước 2, Bảng 4.16 dòng 5 (V25) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Thêm nguồn tiền Ví điện tử, ô Nhà cung cấp ví gõ "viet", chọn dòng Vietcombank, Lưu và gửi | Lưu được; cột Ngân hàng của danh sách và dòng Ngân hàng trong đề nghị gửi Tổng giám đốc hiện "Vietcombank"; DB: `bankId` là Vietcombank, `walletProvider` trống | PASS (trình duyệt, test) | artifacts/H115-buoc-1-vi-chon-ngan-hang.png |
| H116 | Bước 2, Bảng 4.16 dòng 5 (V25) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Thêm Ví điện tử, gõ "MoMo" không chọn dòng nào, rời ô, Lưu và gửi | Ô vẫn giữ "MoMo" sau khi rời; lưu được, danh sách hiện "MoMo"; DB: `walletProvider` = MoMo, `bankId` trống (E13b của TC-03 vẫn đúng) | PASS (trình duyệt, test) | artifacts/H116-buoc-1-vi-go-ten.png |
| H118 | QT-83 a, b; QT-02 b (V12, V15) (sửa lỗi rà soát 28/12/2026) | ĐK: KTT đã gửi đề nghị ngừng dùng nguồn tiền VCB-HL. TGĐ đăng nhập (TGĐ có quyền lập bút toán trong dữ liệu thử). Bước: 1. Mở Lập bút toán, ô Nguồn tiền: có VCB-HL. 2. Trong 5 phút, mở Xác nhận của Tổng giám đốc, Xác nhận đề nghị. 3. Mở lại Lập bút toán, ô Nguồn tiền. Cách kiểm: Trình duyệt | Bước 3: không còn VCB-HL | PASS | artifacts/H118-buoc-3.png, artifacts/truoc-H118.png |
| H119 | QT-02 b (sửa lỗi rà soát 28/12/2026) | ĐK: loại tiền EUR Đang dùng, chưa có nguồn tiền dùng. KTT. Bước: 1. Mở Lập bút toán, ô Loại tiền: có EUR. 2. Trong 5 phút, mở Danh mục › Loại tiền, Ngừng dùng EUR. 3. Mở lại Lập bút toán, ô Loại tiền. Cách kiểm: Trình duyệt | Bước 3: không còn EUR | PASS | artifacts/H119-buoc-3.png |
| E96 | Xác nhận 2d chiều ngược, QT-59 n; thay E24 (TASK-1247 phần 2) | Dựng: VCB-HL Đang dùng, người giữ quỹ KTT. KT gửi Ngừng dùng VCB-HL; KTT sửa tên VCB-HL; KTT gửi Đổi người giữ quỹ sang KT. TGĐ HL xác nhận Đổi người giữ quỹ trước, rồi xác nhận Ngừng dùng | Sửa tên lưu ngay; đề nghị đổi gửi được, VCB-HL có hai đề nghị chờ; sau lần xác nhận đầu: người giữ quỹ là KT, có tin dòng 20, 21, đề nghị Ngừng dùng vẫn Chờ xác nhận và dòng còn nhãn Chờ xác nhận ngừng dùng; sau lần hai: VCB-HL Ngừng dùng; không đề nghị nào Hết hiệu lực, không có tin dòng 28 | PASS |  |
| E97 | QT-59 n, đồng thời (e2e) (TASK-1247 phần 2) | Dựng: TM-HL Đang dùng, người giữ quỹ KTT; KT gửi Ngừng dùng TM-HL trước, rồi KTT gửi Đổi người giữ quỹ sang TQ (thứ tự này vì nguồn tiền đang chờ đổi người giữ quỹ thì không gửi ngừng dùng được). Hai lệnh xác nhận (đề nghị Ngừng dùng và đề nghị Đổi người giữ quỹ) gửi cùng lúc | Chỉ có hai kết cục: đổi người giữ quỹ có hiệu lực trước thì cả hai đề nghị Đã xác nhận, người giữ quỹ là TQ, không có tin dòng 28; ngừng dùng có hiệu lực trước thì đề nghị đổi Hết hiệu lực, lệnh xác nhận đổi bị từ chối và không đổi gì, người giữ quỹ vẫn KTT, đúng một tin dòng 28. Không bao giờ còn đề nghị đổi Chờ xác nhận trên nguồn tiền Ngừng dùng | PASS |  |
| E98 | QT-59 n, Rút đề nghị 2b, đồng thời (e2e) (TASK-1247 phần 2) | Dựng: TM-HL Đang dùng, người giữ quỹ KTT; KT gửi Ngừng dùng TM-HL trước, rồi KTT gửi Đổi người giữ quỹ sang TQ (thứ tự này vì nguồn tiền đang chờ đổi người giữ quỹ thì không gửi ngừng dùng được). Lệnh xác nhận Ngừng dùng và lệnh rút đề nghị Đổi người giữ quỹ gửi cùng lúc | Đề nghị đổi kết thúc ở đúng một trạng thái, Đã rút hoặc Hết hiệu lực; có tin dòng 28 khi và chỉ khi Hết hiệu lực; TM-HL Ngừng dùng, người giữ quỹ vẫn KTT | PASS |  |
| E99 | QT-37.7 a (TASK-1247 phần 2) | Sau H107: KT gửi Dùng lại TM-HL, TGĐ HL xác nhận; KTT gửi Đổi người giữ quỹ sang TQ lần nữa | Gửi được: có đề nghị Đổi người giữ quỹ mới ở Chờ xác nhận; đề nghị cũ vẫn Hết hiệu lực | PASS |  |
| E100 | QT-93 j (TASK-1247 phần 2) | Dựng: HL có TM-HL, VCB-HL, không có nguồn tiền Ví điện tử. KTT lọc Loại nguồn "Ví điện tử" | Danh sách trống, hiện "Không tìm thấy nguồn tiền phù hợp. Hãy đổi từ khóa hoặc bộ lọc"; bỏ lọc thì danh sách hiện lại | PASS | artifacts/E100-buoc-1-loc-trong.png |
| E101 | 4.2 3a, 3b, đồng thời (e2e) (TASK-1247 phần 2) | Dựng: tài khoản 11219 riêng HL chỉ gắn VCB9-HL đang Chờ xác nhận thêm. Gửi cùng lúc: lệnh xóa 11219 và lệnh Tổng giám đốc từ chối đề nghị thêm VCB9-HL | Hoặc 11219 bị xóa (sau khi VCB9-HL rời danh mục), hoặc lệnh xóa nhận câu 3b và 11219 còn; không bao giờ lộ lỗi khóa ngoại, không có nguồn tiền nào trỏ tới tài khoản đã xóa | PASS |  |
| E102 | Dùng lại 3b, QT-59 o (TASK-1247 phần 2) | Dựng: TCB-HL Ngừng dùng gắn 1121; KTT thêm tài khoản con 11211 dưới 1121 (1121 thôi được hạch toán); loại tiền Đang dùng. KT bấm Dùng lại ở TCB-HL | Chặn ngay, hộp gửi không mở, không có đề nghị; hiện "Chưa dùng lại được nguồn tiền TCB-HL: tài khoản 1121 đã ngừng dùng hoặc không còn được hạch toán. Hãy dùng lại tài khoản 1121 trước" | PASS | artifacts/E102-buoc-1-chan-tai-khoan.png |
| E103 | Dùng lại 3a, 3b, QT-59 o (TASK-1247 phần 2) | Dựng: TCB-USD Ngừng dùng, USD đã Ngừng dùng và tài khoản 1122 cũng đã Ngừng dùng. KT bấm Dùng lại ở TCB-USD | Chặn ngay, hộp gửi không mở; chỉ hiện câu 3a "Chưa dùng lại được nguồn tiền TCB-USD: loại tiền USD đã ngừng dùng. Hãy dùng lại loại tiền USD trước", không hiện câu về tài khoản | PASS | artifacts/E103-buoc-1-chan-loai-tien.png |
| E104 | Mục 2.3 dòng 13, FIN-01 mục 6 dòng 19 d (TASK-1247 phần 2) | Dựng: một đề nghị thêm nguồn tiền đang chờ. TGĐ HL bấm Xác nhận, đồng ý ở hộp hỏi lại; ở hộp nhập lại mật khẩu bấm nút bên cạnh nút Xác nhận | Nút ghi "Đóng" (không còn "Hủy"); bấm thì hộp đóng, không xác nhận, đề nghị vẫn Chờ xác nhận | PASS | artifacts/E104-buoc-1-nut-dong.png |
| E105 | FIN-21 6a, issue #82 (TASK-1247 phần 2) | Tiếp R110 nhưng tài khoản 1121 vẫn Đang dùng: chờ hết hạn khóa tạm của KTT (hoặc quản trị viên gỡ khóa tạm), TGĐ HL bấm Xác nhận lại | Xác nhận được, VCB3-HL Đang dùng | PASS |  |
| E106 | 3d, 3e (V22) (sửa lỗi lẻ 28/12/2026) | Test backend và test màn hình. Quỹ tiền mặt, Số dư tối thiểu -1, Mức tồn quỹ tối đa trống | Hai lỗi: `minBalance` câu 3d, `maxCashBalance` câu 3e | PASS (test) |  |
| E107 | Luồng sửa 1, QT-59 f (V25) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Mở Sửa nguồn tiền Ví điện tử của H115 đã được xác nhận | Ô Nhà cung cấp ví chỉ xem, hiện "Vietcombank"; đổi tên rồi Lưu được, `bankId` giữ nguyên | PASS (test) |  |
| E108 | 3c, FIN-01 mục 6 dòng 8 (T16) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Thêm nguồn tiền Ngân hàng, trống Ngân hàng và Số tài khoản, Lưu (3c dưới hai ô), rồi đổi Loại nguồn sang Ví điện tử; lần khác chỉ gõ vào Số tài khoản | Đổi loại: hai ô hết đỏ, hết câu báo. Gõ một ô: chỉ câu của ô đó mất, các câu khác còn | PASS (trình duyệt, test) |  |
| E109 | 3d (V22) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Dán "(5.000.000)" rồi "−5.000.000" (dấu trừ U+2212) vào Số dư tối thiểu | Ô hiện -5.000.000,00, Lưu báo câu 3d | PASS (trình duyệt, test) |  |
| E110 | QT-59 k, 2.3 dòng 7, 12 (phát hiện thêm, ngoài báo cáo rà soát, session điều phối giao 28/12/2026) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Tổng giám đốc (chỉ có quyền Xem) bấm Hiện số tài khoản TCB-HL lúc mất mạng; nối mạng lại, bấm Hiện lần nữa. Lần khác máy chủ từ chối vì thiếu quyền (test) | Lần 1: câu mất kết nối ở góc màn hình, số vẫn che, nút Hiện còn bấm được; lần 2: hiện đủ số. Thiếu quyền: câu thiếu quyền | PASS (trình duyệt, test) | artifacts/E110-buoc-1-hien-so-loi.png |
| E111 | QT-59 k, FIN-01 QT-21a f (phát hiện thêm, câu H2 của báo cáo rà soát, session điều phối chốt 28/12/2026) (sửa lỗi lẻ 28/12/2026) | Test backend. Tổng giám đốc bấm Hiện hai lần ở một nguồn tiền; lần khác người ở Mindra gọi với nguồn tiền của Hoàn Long | Hai dòng nhật ký Xem đủ số ở pháp nhân Hoàn Long, đúng người, đúng nguồn tiền, không kèm số; nguồn của pháp nhân khác: không tìm thấy, không ghi dòng nào | PASS (e2e) |  |
| E112 | QT-83 c (sửa lỗi rà soát 28/12/2026) | ĐK: nguồn tiền có đề nghị đang chờ. Bước: Rút đề nghị ở màn Nguồn tiền. Cách kiểm: Test (`pages/cash-sources-page.test.tsx`) | Như hiện nay: câu "Đã rút đề nghị" kèm mã, nguồn chờ tạo rời danh sách, có một dòng được chọn | PASS |  |
| R94 | FIN-21 6c, QT-37.8 (TASK-1247 phần 2) | Sau H107, API: gửi thẳng lệnh xác nhận, từ chối, rút đề nghị Đổi người giữ quỹ đã Hết hiệu lực | Cả ba lệnh không đổi gì: đề nghị vẫn Hết hiệu lực, người giữ quỹ vẫn là KTT, không có tin | PASS |  |
| R95 | Xác nhận 2d, FIN-21 6b (TASK-1247 phần 2) | Dựng: TM-HL Đang dùng, người giữ quỹ KTT; KT gửi Ngừng dùng TM-HL trước, rồi KTT gửi Đổi người giữ quỹ sang TQ (thứ tự này vì nguồn tiền đang chờ đổi người giữ quỹ thì không gửi ngừng dùng được). TGĐ HL từ chối đề nghị Ngừng dùng, nhập ý kiến | TM-HL vẫn Đang dùng; đề nghị Đổi người giữ quỹ vẫn Chờ xác nhận, không Hết hiệu lực; không có tin dòng 28 | PASS |  |
| R96 | Xác nhận 2d, FIN-21 6a (TASK-1247 phần 2) | Dựng: TM-HL Đang dùng, người giữ quỹ KTT; KT gửi Ngừng dùng TM-HL trước, rồi KTT gửi Đổi người giữ quỹ sang TQ (thứ tự này vì nguồn tiền đang chờ đổi người giữ quỹ thì không gửi ngừng dùng được); sau đó KT bị gỡ ô Xóa FIN-02. TGĐ HL bấm xác nhận đề nghị Ngừng dùng | Không xác nhận, hiện câu 6a người đề nghị không còn quyền; cả hai đề nghị vẫn Chờ xác nhận; TM-HL vẫn Đang dùng; không có tin dòng 28 | PASS |  |
| R97 | Mục 2.3 dòng 9; thay R76 (TASK-1247 phần 2) | KTT mở biểu mẫu Thêm nguồn tiền ở HL, chuyển sang MD ở thẻ trình duyệt khác, quay lại bấm Lưu | Không lưu, hiện "Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu" | PASS | artifacts/R97-buoc-1-da-doi-phap-nhan.png |
| R98 | FIN-21 6e, MSG-CHUNG-08 (TASK-1247 phần 2) | Dựng: MD có đề nghị Thêm nguồn tiền đang chờ; QTV cho MD ngừng hoạt động. GĐ MD (người quyết định) và KTT MD (người đề nghị) mở chi tiết đề nghị | Ở chỗ các nút hiện "Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại"; không có nút Xác nhận, Từ chối, Rút yêu cầu | PASS | artifacts/R98-buoc-1-nguoi-de-nghi.png, artifacts/R98-buoc-2-nguoi-quyet-dinh.png |
| R99 | 4.13 2a, MSG-CHUNG-24 (TASK-1247 phần 2) | KTT thêm loại tiền mã "USD" khi đã có USD | Không lưu; dưới ô Mã ghi "Mã loại tiền USD đã có. Hãy nhập mã loại tiền khác" | PASS | artifacts/R99-buoc-1-trung-ma.png |
| R100 | 4.16 3a, MSG-CHUNG-24 (TASK-1247 phần 2) | Dựng: HL đã có VCB-HL Đang dùng. KTT thêm nguồn tiền mã VCB-HL ở HL, bấm Lưu | Không lưu, hộp gửi không mở; dưới ô Mã ghi "Mã nguồn tiền VCB-HL đã có ở Hoàn Long. Hãy nhập mã nguồn tiền khác" | PASS | artifacts/R100-buoc-1-trung-ma.png |
| R101 | 4.16 3o, MSG-CHUNG-54; thay R38 (TASK-1247 phần 2) | Dựng: tài khoản 11218 riêng HL, Đang dùng, chưa gắn nguồn tiền nào. KTT mở biểu mẫu Thêm nguồn tiền, chọn 11218; ở phiên khác ngừng dùng 11218; KTT bấm Lưu. API: lệnh gửi thẳng thêm nguồn tiền với tài khoản không được hạch toán | Không lưu, hộp gửi không mở; dưới ô Tài khoản kế toán ghi "Tài khoản 11218 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng"; lệnh gửi thẳng trả cùng mã lỗi. Câu Dùng lại 3b và câu Xác nhận 6a giữ chữ riêng (R51f, E102) | PASS | artifacts/R101-buoc-1-tai-khoan-khong-dung-duoc.png |
| R102 | 4.2 ngoại lệ 1c, QT-60 e (TASK-1247 phần 2) | Dựng: 1121 (không có tài khoản con) gắn VCB-HL Đang dùng và VCB9-HL Chờ xác nhận thêm. KTT ngừng dùng 1121 | 1121 vẫn Đang dùng; hiện câu của nguồn tiền Đang dùng "Tài khoản 1121 đang được dùng ở nguồn tiền VCB-HL. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước", không hiện câu đang chờ Tổng giám đốc xác nhận | PASS |  |
| R103 | 4.2 ngoại lệ 3a, 3b (TASK-1247 phần 2) | Dựng: 1121 gắn VCB9-HL Chờ xác nhận thêm và là tài khoản gợi ý của hạng mục chi phí VP-THUE. KTT bấm Xóa 1121, rồi Xóa ở hộp hỏi | Không xóa; hiện câu 3a "Tài khoản đã được dùng nên không xóa được. Hãy ngừng dùng tài khoản này", không hiện câu 3b | PASS |  |
| R104 | Dùng lại 3b, FIN-21 QT-37.2 (TASK-1247 phần 2) | Dựng như E102. API: gửi thẳng lệnh Dùng lại TCB-HL kèm lý do | Bị từ chối với mã của Dùng lại 3b, không có đề nghị; danh sách nguồn tiền trả cờ tài khoản không dùng được cho TCB-HL | PASS |  |
| R105 | 4.13 2k, QT-02 a (TASK-1247 phần 2) | Dựng: USD Đang dùng, không gắn nguồn tiền nào, có một bút toán ngoại tệ USD ở FIN-13. KTT mở Sửa USD; API: gửi thẳng lệnh đổi Số chữ số thập phân | Ô Số chữ số thập phân bị khóa trên biểu mẫu; lệnh gửi thẳng không lưu, câu của mã lỗi "Loại tiền USD đã được dùng nên không sửa được Số chữ số thập phân. Hãy giữ nguyên" | PASS | artifacts/R105-buoc-1-o-bi-khoa.png |
| R106 | 4.13 2d, QT-02 a (TASK-1247 phần 2) | Dựng như R105. Người có quyền Xóa bấm Xóa ở dòng USD, rồi Xóa ở hộp hỏi | Không xóa, hiện "Loại tiền đã được dùng nên không xóa được. Hãy ngừng dùng loại tiền này"; USD còn | PASS | artifacts/R106-buoc-1-khong-xoa-duoc.png |
| R107 | FIN-01 mục 6 dòng 17, MSG-CHUNG-35 (TASK-1247 phần 2) | Dựng: DevTools chặn request tới đường dẫn tải tệp của nguồn tiền (`/cash-sources/attachments/upload`). KTT điền biểu mẫu Thêm nguồn tiền Ngân hàng, chọn tệp xác nhận, bấm Lưu; rồi bấm Tải lại | Không lưu, hộp gửi không mở; dưới ô Tệp xác nhận mở tài khoản hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" và nút "Tải lại"; bấm Tải lại thì ô tệp về trống và mở hộp chọn tệp, không có request tải nào tự gửi lại; các ô khác giữ dữ liệu | PASS | artifacts/R107-buoc-1-tai-tep-mat-ket-noi.png, artifacts/R107-buoc-2-o-tep-trong.png |
| R108 | FIN-01 mục 6 dòng 17, MSG-CHUNG-35, FIN-21 4.9 bước 2 (TASK-1247 phần 2) | Dựng: DevTools chặn request tới `/approvals/attachments/upload`. KT bấm Ngừng dùng ở VCB-HL, nhập lý do, chọn tệp căn cứ, bấm Gửi; rồi bấm Tải lại | Không có đề nghị; dưới ô Tệp căn cứ hiện câu mất kết nối và nút "Tải lại"; bấm thì ô tệp về trống và mở hộp chọn tệp, không tự gửi lại; lý do đã nhập giữ nguyên | PASS | artifacts/R108-buoc-1-tai-tep-mat-ket-noi.png, artifacts/R108-buoc-2-o-tep-trong.png |
| R109 | Hồi quy FIN-01, hộp có ô mật khẩu (TASK-1247 phần 2) | QTV mở Quản trị › Người dùng, bấm Khóa ở một người dùng | Hộp khóa người dùng (có ô mật khẩu) vẫn có nút "Hủy" như trước; chữ của màn FIN-01 không đổi | PASS | artifacts/R109-buoc-1-hop-khoa-nguoi-dung.png |
| R110 | FIN-21 6a, issue #82 (TASK-1247 phần 2) | Dựng: KTT gửi đề nghị thêm VCB3-HL gắn 1121, sau đó tài khoản của KTT bị nhập sai mật khẩu tới khi khóa tạm (ở máy hay địa chỉ mạng nào cũng tính) và 1121 bị ngừng dùng. TGĐ HL bấm Xác nhận | Không xác nhận; chỉ một câu "Không xác nhận được: tài khoản của người đề nghị đang bị khóa. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý"; đề nghị vẫn Chờ xác nhận, nguồn tiền không đổi, không có tin kết quả; nút Từ chối vẫn bấm được | PASS | artifacts/R110-buoc-1-khoa-tam.png |
| R111 | FIN-21 6a, issue #82 (TASK-1247 phần 2) | Như R110 nhưng tài khoản của KTT bị khóa dài hạn (hoặc nghỉ việc) sau khi đã bị khóa tạm | Chỉ một câu "Không xác nhận được: tài khoản của người đề nghị đang bị khóa. Hãy từ chối yêu cầu"; không có câu về 1121; đề nghị vẫn Chờ xác nhận | PASS |  |
| R112 | 4.16 Xác nhận 6a, issue #82 (TASK-1247 phần 2) | Dựng: người đề nghị còn hoạt động, bị gỡ ô Tạo FIN-02 sau khi gửi; 1121 bị ngừng dùng. TGĐ HL bấm Xác nhận | Chỉ một câu "Không xác nhận được: tài khoản 1121 đã ngừng dùng hoặc không còn được hạch toán. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý"; đề nghị vẫn Chờ xác nhận | PASS |  |
| R113 | 4.16 Xác nhận 6a, issue #82 (TASK-1247 phần 2) | Dựng: KTT vừa là người đề nghị vừa là người giữ quỹ trong đề nghị, bị gỡ hết vai trò ở HL sau khi gửi; 1121 bị ngừng dùng. TGĐ HL bấm Xác nhận | Chỉ một câu của người giữ quỹ "Không xác nhận được: {họ tên} không còn đủ điều kiện giữ quỹ tại Hoàn Long. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý"; đề nghị vẫn Chờ xác nhận | PASS |  |
| R114 | 4.16 bước 1 (TASK-1247 phần 3) | Người có quyền Xem FIN-02, không có quyền Xem FIN-13 (Người đề nghị ở Mindra) mở danh sách nguồn tiền | Danh sách hiện bình thường, không dòng nào có liên kết Xem sổ | PASS | artifacts/R114-buoc-1-khong-co-quyen-xem-so.png |
| R115 | FIN-13 4.7 bước 4 (TASK-1247 phần 3) | Mở địa chỉ Sổ chi tiết với mã nguồn tiền không có ở pháp nhân đang làm việc; API: gửi mã nguồn tiền của pháp nhân khác | Hiện "Không tìm thấy tài khoản hoặc nguồn tiền", ô Nguồn tiền ghi "Nguồn tiền không có trong danh sách"; chọn Tất cả thì ra sổ của cả tài khoản; API trả 404 | PASS | artifacts/R115-buoc-1-khong-co-nguon-tien.png |
| R116 | 3d (V22) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Thêm nguồn tiền Ngân hàng, gõ -5.000.000 vào Số dư tối thiểu, Lưu | Ô hiện -5.000.000,00 (không thành 5.000.000,00); không lưu; câu 3d dưới ô Số dư tối thiểu, ô Mức tồn quỹ tối đa không đỏ | PASS (trình duyệt, test) | artifacts/R116-buoc-1-so-am.png |
| R117 | 3d (V22) (sửa lỗi lẻ 28/12/2026) | Test backend (check, tạo, sửa) và test màn hình. Cả hai ô âm; lần khác chỉ Mức tồn quỹ tối đa âm ở biểu mẫu Sửa | Mỗi ô âm một lỗi 3d ở đúng ô; không ghi DB | PASS (test) |  |
| R118 | 3c (T16) (sửa lỗi lẻ 28/12/2026) | Trình duyệt. Thêm nguồn tiền Ngân hàng, chọn Vietcombank, để trống Số tài khoản, Lưu | Câu 3c dưới ô Số tài khoản; ô Ngân hàng không đỏ | PASS (trình duyệt, test) |  |
| R119 | 3c (T16) (sửa lỗi lẻ 28/12/2026) | Test backend và test màn hình. Thiếu Ngân hàng, có Số tài khoản; lần khác thiếu cả hai | Thiếu ngân hàng: lỗi ở `bankId`. Thiếu cả hai: hai lỗi, `bankId` và `accountNumber`, cả hai ô đỏ và có câu 3c | PASS (trình duyệt, test) | artifacts/R119-buoc-1-thieu-ca-hai.png |
| R120 | Bảng 4.16 dòng 5 (V25) (sửa lỗi lẻ 28/12/2026) | Test backend. Ví điện tử gửi `bankId` của dòng Ngân hàng nước ngoài; lần khác gửi cả `bankId` hợp lệ và `walletProvider` | Lần đầu bị từ chối ở `bankId` như nguồn Ngân hàng; lần hai lưu `bankId`, `walletProvider` trống. Ô chọn trên màn hình không có dòng Ngân hàng nước ngoài | PASS (test) |  |
| H117 | QT-93 d (rà soát 28/12/2026) | ConfirmQuestionDialog (Xóa loại tiền): con trỏ ở nút Không, bấm Enter; mở lại, bấm nút Xóa | Enter: hộp đóng, `onConfirm` không chạy. Bấm nút: `onConfirm` chạy một lần | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-loai-tien-mac-dinh.png: màn Loại tiền ở trạng thái mặc định.
- artifacts/man-hinh-bieu-mau-them-loai-tien.png: biểu mẫu Thêm loại tiền lúc mới mở.
- artifacts/man-hinh-bieu-mau-loai-tien-loi.png: biểu mẫu Thêm loại tiền khi mã sai và thiếu tên.
- artifacts/man-hinh-bieu-mau-them-nguon-tien.png: biểu mẫu Thêm nguồn tiền lúc mới mở.
- artifacts/vai-tro-chi-xem-nguon-tien.png: danh sách Nguồn tiền với vai trò chỉ có Xem FIN-02: số tài khoản che dạng ********1234 thẳng cột, có nút Hiện, không có nút Thêm, Sửa.
- artifacts/hoi-quy-US02-mo-nam-co-tep.png: hồi quy US-02, mở năm tài chính có bản chụp thông báo, tệp tải qua lệnh tải tệp chung.
- artifacts/hoi-quy-US01-he-thong-tai-khoan.png: hồi quy US-01, màn Hệ thống tài khoản.

## Ghi chú kết quả

- Sửa lỗi rà soát 28/12/2026 (V12, V15; H118, H119, E112): Nguồn tiền VCB-HL gắn tài khoản 1121; loại tiền thử là USD thay cho EUR. H118: vai trò Tổng giám đốc mặc định không có quyền Tạo của FIN-13, quản trị bật ô quyền này trước khi chạy và tắt lại sau đó. Trên trình duyệt: Chromium với backend và Postgres thật, không tải lại trang giữa các bước. "Trong 60 giây": màn đích vừa được xem chưa tới 60 giây (ô chọn của bút toán: 5 phút), là điều kiện để lỗi lộ ra. Ảnh `truoc-*` là bản chưa sửa.
- H93: BYPASS. Việc 00:00 của FIN-01 chưa gửi tin cho quản trị viên khi hồ sơ tới ngày nghỉ việc (FIN-01 QT-43.3 a). Đây là lỗi có sẵn ngoài story, đã ghi backlog harness, nên câu người giữ quỹ chưa có tin nào để gắn vào. Tin dòng 4 cho KTT dùng chung đường với H90, H91.
- H97: BYPASS. Báo cáo ngoại lệ tháng của FIN-01 chưa có mục "Dòng cần chú ý" (lỗi có sẵn ngoài story, đã ghi backlog harness).
- R43b: BYPASS. Đặc tả fb1f16c (4.16 Sửa 1c) ghi "Hãy thêm nguồn tiền mới nếu cần mã khác", thay chữ câu số 10 của issue #25; thay bằng R93. Kết quả PASS ngày 18/12/2026 là theo chữ cũ.
- H50: chạy lại ngày 23/12/2026 bằng cách lùi thời điểm gửi đề nghị 5 ngày trong database rồi để việc nhắc chạy; tin nhắc gọi đề nghị là "Thêm nguồn tiền".
- E24: BYPASS. Đặc tả 4ff10ef (4.16 Xác nhận 2d, QT-59 n): hai đề nghị không còn được xác nhận độc lập, xác nhận ngừng dùng trước thì đề nghị đổi người giữ quỹ Hết hiệu lực; thay bằng H107 (ngừng dùng trước) và E96 (đổi trước, kèm sửa tên trong lúc chờ ngừng dùng). Kết quả PASS 18/12/2026 là theo đặc tả cũ.
- R38: BYPASS. Đặc tả 4ff10ef (4.16 3o, MSG-CHUNG-54) ghi "Tài khoản 1121 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng", thay câu số 6 của issue #21; thay bằng R101.
- E46: BYPASS. Kết quả PASS 18/12/2026 là theo cách hiểu cũ. BA trả lời issue #82: người đề nghị đang bị khóa tạm thì không xác nhận được; thay bằng R110 (đang khóa) và E105 (hết hạn khóa).
- R76: BYPASS. Đặc tả 4ff10ef (mục 2.3 dòng 9) ghi "pháp nhân" thay cho "công ty"; thay bằng R97.
- H32: giữ và chạy lại. Chữ "cột Công ty" trong case là tên cũ của cột; từ TASK-1247 phần 2 cột tên "Pháp nhân" (H109 kiểm chữ).
- Case cũ chạy lại theo đặc tả 4ff10ef: H03, H05, H11, H14, H22, H24, H25, H32, H35, H42, H43, E05, E14, E44, R01, R09, R10, R20, R44b, R51d, R51e, R51f, R53, R54, R57, R65, R80, R81.
- R109 là hồi quy của hộp FIN-01, ghi ở đây thay vì ở TC của FIN-01: thay đổi xuất phát từ việc tách khóa locale của hộp nhập lại mật khẩu FIN-02 dùng.
- Sửa lỗi lẻ 28/12/2026 (PR #198; đặc tả bản 22596f2): Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. E2e backend `cash-sources`, `cash-source-balance` đạt 81 test. Hai cách làm sau do dev chọn, chưa có trả lời của BA: nguồn tiền Ngân hàng thiếu cả hai ô thì mỗi ô một câu 3c; ở ô Nhà cung cấp ví, gõ đúng tên một ngân hàng mà không chọn dòng thì lưu thành tên gõ. Nhà cung cấp ví không bắt buộc vì đặc tả không có câu báo. Các mã V, T trong case là mã của báo cáo rà soát FIN-02 ngày 28/12/2026.
- Rà soát 28/12/2026: H117 kiểm bằng test frontend của component dùng chung, không chụp ảnh trên app.
