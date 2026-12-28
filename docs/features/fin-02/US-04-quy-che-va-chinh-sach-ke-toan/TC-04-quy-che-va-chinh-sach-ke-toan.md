Last run: 2026-12-28 (biểu mẫu báo đủ lỗi 28/12/2026: case mới E92, R113). Trước đó: 2026-12-28 (rà soát 28/12/2026: hai người cùng sửa tham số, lựa chọn, case mới H68 đến H89, E60 đến E76, R71 đến R79; ô ngày không hợp lệ, case mới R80; tham số kiểm soát và xác nhận của Tổng giám đốc, case mới H90 đến H100, E77 đến E91, R81 đến R104). Trước đó: 2026-12-28 (giữ dữ liệu đang nhập 28/12/2026: case mới H67, E57, E58, E59). Trước đó: 2026-12-28 (sửa lỗi rà soát 28/12/2026: case mới H66, E56). Trước đó: 2026-12-24 (TASK-1247 phần 2: case mới H63, H64, H65, E53, E54, E55, R66, R67, R68, R69, R70; chạy lại H02, H07, H10, H11, E05, R01, R09, R28, R47, R60). Trước đó: 2026-12-23 (TASK-1247: case mới H61, H62, R63, R64, R65; chạy lại H06, R23). Trước đó: 2026-12-18
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, đồng thời, hàm đọc cho phân hệ khác và việc chạy theo lịch) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md 4.7, 4.2 (4e, luồng sửa 3a); docs/r0-fin-21.md 4.9 (bản 31d385b); issue #26, #27, #28, #30; sequences.md#16, #9, #10, #1 -->
<!-- TASK-1247 (23/12/2026): thêm H61, H62, R63 đến R65; R41, R42 chuyển BYPASS; chữ đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản fb1f16c. Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247 -->
<!-- TASK-1247 phần 2 (24/12/2026): thêm H63 đến H65, E53 đến E55, R66 đến R70; H53 chuyển BYPASS; chữ và luồng đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản 4ff10ef. Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247, phần 2 -->
<!-- Giữ dữ liệu đang nhập (28/12/2026): thêm H67, E57, E58, E59. Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 2.3 dòng 7, 8; docs/r0-fin-01.md bản 22596f2 mục 6 dòng 17, 19 c, 19 d, 19 f, 19 g; MSG-CHUNG-35, MSG-CHUNG-37; FIN-01 UC 4.1 bước 3 và 6a, UC 4.3 2a -->
<!-- Rà soát 28/12/2026 (hai người cùng sửa tham số, lựa chọn): thêm H68 đến H89, E60 đến E76, R71 đến R79. Nguồn: FIN-02 mục 2.3 dòng 6 bản BA 22596f2, MSG-CHUNG-02, 03, 09; uc-4-07; sequences.md#9, #10 -->
<!-- Rà soát 28/12/2026 (ô ngày không hợp lệ): thêm R80. Nguồn: finny-tai-lieu-ba bản 22596f2, docs/r0-fin-01.md mục 7 MSG-CHUNG-16 và mục 6 dòng 8 -->
<!-- Rà soát 28/12/2026 (tham số kiểm soát và xác nhận của Tổng giám đốc): thêm H90 đến H100, E77 đến E91, R81 đến R104. Nguồn: uc-4-07 (Tham số bước 3, 3b, 4a, 4c; 4a; Lựa chọn của Tổng giám đốc 2a), QT-83 c, c2, FIN-01 QT-16.2 a, mục 2.3 dòng 9, MSG-CHUNG-08, 20, 21, FIN-21 4.9 bước 5, 6e, Bảng 4.9b dòng 10; sequences.md#10 -->

Dữ liệu dựng sẵn: Hoàn Long (HL) và Mindra (MD) đang hoạt động, HL đã mở năm 2026 và 2027, MD đã mở năm 2027. Kế toán trưởng (KTT, có Tạo, Sửa, Xóa, Đổi chính sách) ở HL và MD; Kế toán (KT, có Tạo, Sửa, Xóa, không có Đổi chính sách) ở HL; Quản lý (QL, chỉ Xem) ở HL; Tổng giám đốc HL (TGĐ HL); Giám đốc MD (GĐ MD); Quản trị (QTV). Lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" gọi tắt là lựa chọn xác nhận, mặc định Bật.
Case ghi "API" kiểm bằng lệnh gửi thẳng. Tám phần Figma chưa vẽ làm theo bố trí ở issue #28 nên vẫn kiểm trên màn hình. Tin Lark kiểm ở hộp thư email (chưa nối Lark). Câu báo ghi bằng mã nhánh hoặc số issue chứa chữ.

Dữ liệu của H68 đến H89, E60 đến E76, R71 đến R79 (rà soát 28/12/2026): pháp nhân Hoàn Long (HL). KTT1, KTT2: hai Kế toán trưởng ở HL (có ô Đổi chính sách). TGĐ1, TGĐ2: hai Tổng giám đốc của HL. P là tham số Hạn khóa kỳ, P2 là Hạn điền ngày phát hành; N là lựa chọn Số ngày nhắc lại; X là lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" (cài đặt: Bật). K, K2 là hai lựa chọn chính sách không cố định của năm 2027 đã áp dụng, chưa có bút toán.
"Phiên bản" là `updatedAt` mà lần đọc trả về, `null` khi pháp nhân chưa có dòng. "Bị từ chối 02" nghĩa là: 409, mã `...CHANGED`, `mentions` nêu bản ghi, họ tên, vai trò, giờ của dòng nhật ký; giá trị trong database không đổi, không thêm dòng nhật ký, không thêm thông báo. "Bị từ chối 03": như vậy với mã `...CHANGED_BY_YOU`, `mentions` nêu bản ghi và giờ.
Case Trình duyệt chạy bằng hai phiên thật: hai profile trình duyệt riêng qua `.claude/bin/pw`, mỗi phiên một người.

Dữ liệu của H90 đến H100, E77 đến E91, R81 đến R104 (rà soát 28/12/2026): pháp nhân Hoàn Long (HL) đang hoạt động, Mindra (MD) dùng cho case ngừng hoạt động. KTT: Kế toán trưởng có ô Đổi chính sách. XEM: người chỉ có ô Xem FIN-02. TGĐ: Tổng giám đốc của pháp nhân. P: tham số Hạn khóa kỳ. X: lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng".
"Câu 08" là MSG-CHUNG-08 có tên pháp nhân. "Câu 02 của X" là MSG-CHUNG-02 nêu lựa chọn X, người đổi, giờ (câu `stale.ceoOption.*`). Câu báo ghi bằng mã, nguyên văn ở nguồn.

Dữ liệu của R80 (rà soát 28/12/2026): Kế toán trưởng ở Hoàn Long.
"Bị từ chối" nghĩa là: không lưu gì, ngày đã lưu trước đó còn nguyên khi mở lại, ô vẫn hiện đúng chữ đã gõ, ô có viền đỏ, dưới ô có câu MSG-CHUNG-16 với tên ô của case. Case nào khác thì ghi rõ.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Nhánh biểu đồ | #16 thêm, sửa quy chế: 3c, 3d, 3e, 3a, 3f, 3g, hợp lệ, opt sửa quy chế đang được dẫn chiếu | 8/8 | R02, R03, R04, R01, R05, R06, H02, H05 |
| Nhánh biểu đồ | #16 xóa: 3b, xóa được (bấm Xóa, bấm Không) | 3/3 | R08, H06, E07 |
| Nhánh biểu đồ | #9 mở thẻ: 1a, năm chưa áp dụng, năm đã có lựa chọn | 3/3 | R20, H10, H13 |
| Nhánh biểu đồ | #9 Áp dụng cho năm: 5a, hợp lệ | 2/2 | R25, H11 |
| Nhánh biểu đồ | #9 sửa lựa chọn: 4a, 5c, trùng nạp sẵn, 5e, 5a, opt 5d, đủ lý do và quy chế | 7/7 (5b ngoài phạm vi) | R21, R24, H13, R23, R22, E14, H14 |
| Nhánh biểu đồ | #10 tham số: 3b, 3a, đang Tắt, đang Bật | 4/4 | R43, R40, H21, H22 |
| Nhánh biểu đồ | #10 lựa chọn của Tổng giám đốc: 2a, 3a, hợp lệ, ghi chú 3b | 4/4 | R50, R52, H31, E22 |
| Nhánh biểu đồ | #1 với loại Đổi tham số kiểm soát: gửi, nhắc, rút, rút khi đã quyết, từ chối, xác nhận | 6/6 | H22, H40, H25, R45, H24, H23 |
| Nhánh UC 4.2 | 4e (Vẫn lưu, Khai báo quy chế, đã có quy chế), luồng sửa 3a | 4/4 | H50, H51, H52, R60 |
| Phân vùng | Số văn bản: hợp lệ, rỗng, chỉ khoảng trắng, có khoảng trắng đầu cuối, trùng trong công ty, trùng ở công ty khác | 6/6 | H02, R02, R07, E08, R01, E01 |
| Phân vùng | Chủ đề: sáu giá trị, ngoài danh sách | 2/2 | H07, R14 |
| Phân vùng | Giá trị lựa chọn kiểu số (dòng 4, 5): số nguyên hợp lệ, 0, âm, thập phân, chữ, rỗng | 6/6 | H14, H15, R26, R27 |
| Phân vùng | Giá trị lựa chọn kiểu chữ: bằng nạp sẵn, khác hoa thường và khoảng trắng thừa, khác hẳn, rỗng | 4/4 | H13, E10, H16, R28 |
| Phân vùng | Lý do đổi lựa chọn, lý do đổi tham số (đang Tắt), lý do hộp gửi (đang Bật): có chữ, rỗng, chỉ khoảng trắng | 9/9 | H14, R23, H21, R41, H22, R42 |
| Phân vùng | Giá trị tham số và Số ngày nhắc lại: số nguyên trong khoảng, 0, âm, thập phân, chữ | 5/5 mỗi ô | H21, H26, H31, R40, R52 |
| Biên | Số văn bản 50, 51 ký tự | 2/2 | E02, R07 |
| Biên | Ngày ban hành: hôm nay, ngày mai (giờ Việt Nam); áp dụng bằng ngày ban hành, trước một ngày | 4/4 | E03, R03, R04 |
| Biên | Tệp đúng 20 MB, lớn hơn 20 MB | 2/2 | E04, R05 |
| Biên | Dòng 5: 0, 1, 36, 37; dòng 4: 0, 1 | 6/6 | R26, E11, R27, E12 |
| Biên | Chữ lựa chọn 500, 501; lý do tham số 1.000, 1.001; lý do hộp gửi 500, 501 (khung story 3) | 4/4 | E13, R28, E20, R41 |
| Biên | Hạn khóa kỳ 0, 1, 28, 29; hạn điền ngày phát hành 0, 1, 90, 91; Số ngày nhắc lại 0, 1, 30, 31 | 12/12 | R40, E20, R52, E30 |
| Biên | Nhắc lại: chờ N-1 ngày, đúng N ngày; đổi N khi đang chờ | 3/3 | E40, H40 |
| Bảng quyết định | Xóa và khóa ô của quy chế: không ai dẫn chiếu; lựa chọn dẫn chiếu; tài khoản dẫn chiếu; cả hai | 4/4 cột | H06, R08, R09, E52 |
| Bảng quyết định | Giá trị so với nạp sẵn × quy chế × lý do × tệp: bằng nạp sẵn; khác, thiếu quy chế; khác, thiếu lý do; khác, đủ, có tệp; khác, đủ, thiếu tệp; đổi về nạp sẵn | 6/6 cột | H13, R22, R23, H14, E14, E17 |
| Bảng quyết định | Giá trị đề xuất: chưa có năm trước; năm trước đã áp dụng; năm trước chưa áp dụng | 3/3 cột | H10, H12, E18 |
| Bảng quyết định | Lựa chọn xác nhận × việc: Bật đổi tham số (chờ); Tắt đổi tham số (ngay); Tắt khi còn đề nghị chờ; Bật lại | 4/4 cột | H22, H21, E22, H32 |
| Bảng quyết định | Ai nhận tin: đổi lựa chọn khác nạp sẵn (TGĐ); đổi tham số ngay (TGĐ); đề nghị chờ (người quyết định, một tin); đổi lựa chọn của TGĐ (mọi TGĐ và KTT, kể cả người đổi); người đổi là TGĐ (TGĐ công ty còn lại) | 5/5 cột | H14, H21, H22, H31, E34 |
| Bảng quyết định | Bỏ Khóa ghi sổ: tài khoản dùng chung với quy chế HL; với quy chế MD; tài khoản riêng MD với quy chế MD; với quy chế HL; chưa chọn | 5/5 cột | H53, R61, E50, R62, R60 |
| Trạng thái × thao tác | Tham số (Đang dùng, Chờ xác nhận) × (Sửa, Rút, Xác nhận, Từ chối) | 4/4 chuyển, 4/4 ô cấm | H21, H22, H23, H24, H25, R43, R45, R46 |
| Trạng thái × thao tác | Năm (chưa áp dụng, đã áp dụng) × (Áp dụng cho năm, Sửa lựa chọn) | 2/2 chuyển, 2/2 ô cấm | H11, H13, R31, R34 |
| Phân quyền | Quy chế: Xem, chỉ Tạo, chỉ Sửa, không Xóa, công ty khác, công ty ngừng hoạt động | 6/6 cột | R11, R12, R13 |
| Phân quyền | Lựa chọn và tham số: có Đổi chính sách, có Sửa không Đổi chính sách, chỉ Xem, công ty khác, công ty ngừng hoạt động | 5/5 cột | H14, R21, R44, R32, R33 |
| Phân quyền | Lựa chọn của Tổng giám đốc: TGĐ của công ty, KTT, QL, TGĐ công ty khác, QTV, công ty ngừng hoạt động | 6/6 cột | H31, R50, R51, R54 |
| Đồng thời | Trùng số văn bản; Áp dụng cho năm hai lần; hai đề nghị cho một tham số; xác nhận hai lần | 4/4 | E06, E16, E21, E23 |
| Phụ thuộc ngoài | Kho tệp lỗi khi lưu quy chế | 1/1 | R06 |
| Phụ thuộc ngoài | Gửi email, Lark | — | Tin ghi vào bảng thông báo cùng lần lưu, việc gửi do FIN-04 lo, không nằm trên đường ghi |
| Danh sách | Quy chế: trống, lọc chủ đề, lọc Thiếu tệp, sắp theo ngày áp dụng | 4/4 | E05, H07, H01 |
| Ngoài phạm vi | 5b khóa lựa chọn khi năm có bút toán ghi sổ (QT-36 a) | — | Chờ FIN-13, ghi ở index |
| Ngoài phạm vi | Báo cáo ngoại lệ hằng tháng (QT-85) | — | Story này chỉ kiểm dòng nhật ký |
| Ngoài phạm vi | Phân trang danh sách quy chế quá 50 dòng | — | Quy ước chung của FIN-01 US-10, đã có test ở đó |
| Câu hỏi mở | Số văn bản có gạch chéo trong tin bỏ Khóa ghi sổ | — | Issue #30, không chặn; H53 theo đề xuất A |
| Câu chữ (TASK-1247) | Chữ đổi theo đặc tả fb1f16c: hộp hỏi xóa quy chế, câu thiếu lý do của Tham số 3a (đang Tắt; hộp gửi khi đang Bật), câu 5e, dòng ghi chú hộp gửi khi đổi tham số | 5/5 câu | H61, R63, R64, R65, H62 |
| Danh sách | Quy chế: lọc không ra dòng (QT-93 j) | 1/1 | E53 |
| Biên | Số tài khoản lấy quy chế làm căn cứ bỏ khóa trong câu không xóa được: 1, 2, 3 | 3/3 | R09, E54, R68 |
| Bảng quyết định | Ô báo năm chưa áp dụng × quyền: có Đổi chính sách (ba câu, có nút); chỉ Xem; có Sửa mà không có Đổi chính sách (hai câu, không nút) | 3/3 cột | H10, H64, H64 |
| Biên | Giá trị kiểu chữ của lựa chọn: gõ tới 500, dán 600, gửi thẳng 501 | 3/3 | E55, E55, R69 |
| Phụ thuộc | Mất kết nối lúc tải tệp văn bản đã ký (MSG-CHUNG-35) | 1/1 | R70 |
| Câu chữ (TASK-1247 phần 2) | Theo đặc tả 4ff10ef: câu lọc không ra quy chế; nhãn ô Pháp nhân ở biểu mẫu quy chế; câu quy chế không làm căn cứ được; câu trùng số văn bản (MSG-CHUNG-24); câu hộp mật khẩu khi bỏ khóa ghi sổ; tin Bảng 3.1 dòng 10 không ghi số văn bản | 6/6 | E53, H63, R66, R67, H65, H65 |
| Câu hỏi đã trả lời | Một lần lưu vừa bỏ Khóa ghi sổ vừa đổi mức kiểm soát lập tay: hỏi một lần, câu của bỏ Khóa ghi sổ (issue #81) | — | US-01 H30, R37 |
| Bảng quyết định | Sửa tham số, Sửa lựa chọn × đã nhập (chưa, rồi) × cách đóng (Hủy, Esc); hộp Gửi Tổng giám đốc xác nhận mở trên biểu mẫu (giữ dữ liệu đang nhập 28/12/2026) | 5/5 cột | H67, E57 |
| Hồi quy | Giá trị của năm chưa áp dụng: rời trang, đổi năm, đổi thẻ; một hộp hỏi một lúc (giữ dữ liệu đang nhập 28/12/2026) | 2/2 | E58, E59 |
| Phân vùng | Loại bản ghi: tham số lưu ngay; tham số gửi duyệt; lựa chọn của Tổng giám đốc; lựa chọn chính sách; hồ sơ của hạng mục (rà soát 28/12/2026) | Đủ | H68, H73, H76, H78; US-06 H35 |
| Phân vùng | Phiên bản lúc mở: null (chưa có dòng); có dòng; thiếu; sai dạng; có giá trị khi chưa có dòng (rà soát 28/12/2026) | Đủ | H68, H69, R71, R74, R75 |
| Bảng quyết định | Ai lưu trước: người khác; chính mình; người xác nhận đề nghị; người có nhiều vai trò; không có dòng nhật ký (rà soát 28/12/2026) | Đủ | H68, H70, H74, E64, E65 |
| Bảng quyết định | Phiên bản cũ gặp cùng lúc với: đề nghị chờ; thiếu quyền; giá trị ngoài khoảng; năm đã khóa (rà soát 28/12/2026) | Đủ | E66, R76, R77, R78 |
| Chuyển trạng thái | Đề nghị: chờ, đã xác nhận, bị từ chối, đã rút (rà soát 28/12/2026) | Đủ | E66, H74, E67 |
| Đồng thời | Hai lệnh cùng phiên bản gửi cùng lúc, mỗi loại bản ghi (rà soát 28/12/2026) | Đủ | E60, E61, E62, E63 |
| Điểm vào | API; hộp sửa; hộp gửi Tổng giám đốc; hai phiên trình duyệt; hai thẻ một phiên (rà soát 28/12/2026) | Đủ | H68, H82, H84, H85, H86 |
| Trạng thái màn hình | Danh sách tải lại khi hộp đang mở; tải lại trang rồi lưu lại (rà soát 28/12/2026) | Đủ | H83, E70, E69 |
| Trạng thái × thao tác | Đề nghị tham số (Chờ, Đã xác nhận, Từ chối, Đã rút) × Rút đề nghị từ màn tham số (rà soát 28/12/2026) | 1/1 chuyển, 3/3 ô cấm | H90, R81, R82, R83 |
| Bảng quyết định | Nút Sửa của tham số: quyền Đổi chính sách × đang chờ × pháp nhân hoạt động (rà soát 28/12/2026) | 6/6 cột | H91, H92, R84, R85, R86, R87 |
| Bảng quyết định | Nút Sửa của lựa chọn Tổng giám đốc: là TGĐ × pháp nhân hoạt động (rà soát 28/12/2026) | 4/4 cột | H93, R88, R89, R90 |
| Bảng quyết định | Nút Rút đề nghị của tham số: người gửi × pháp nhân hoạt động (rà soát 28/12/2026) | 4/4 cột | H90, R85, R91, R92 |
| Phân quyền | Lệnh gửi thẳng ở pháp nhân ngừng hoạt động: đổi tham số, đổi lựa chọn TGĐ, rút đề nghị (rà soát 28/12/2026) | 3/3 | R93, R94, R95 |
| Bảng quyết định | V13: dạng hộp lúc mở (Bật, Tắt) × X lúc lưu (Bật, Tắt) (rà soát 28/12/2026) | 4/4 cột | H94, H95, E77, E78 |
| Biên | Lý do gửi thẳng máy chủ: 1.000 và 1.001 ký tự ở đổi tham số (X Tắt), sửa lựa chọn chính sách, Áp dụng cho năm; 501 và 1.001 ở đổi tham số (X Bật) (rà soát 28/12/2026) | đủ | E90, E91, R100, R101, R102 |
| Đồng thời | TGĐ đổi X cùng lúc KTT lưu tham số (rà soát 28/12/2026) | 1/1 | E79 |
| Phân vùng | Mở bản ghi đích theo loại bản ghi: tham số; nguồn tiền Đang dùng, Chờ xác nhận, Ngừng dùng, đã xóa hoặc không thấy (rà soát 28/12/2026) | 5/5 | H96; US-03 H121, E115, E116, E117 đến E125 |
| Phân vùng | Câu 4a theo loại và trạng thái yêu cầu: tham số Từ chối; tham số trạng thái khác; loại khác Từ chối (rà soát 28/12/2026) | 3/3 | H97, E80, E81 |
| Biên | Ô Lý do: 1.000 và 1.001 ký tự (dán vào ô; lọt qua ô), ở hộp tham số và hộp lựa chọn chính sách (rà soát 28/12/2026) | 6/6 | E82, E86, R96, E83, E87, R97 |
| Phân vùng | Ô Lý do: nhiều dòng (Enter xuống dòng, không lưu) (rà soát 28/12/2026) | 2/2 | H98, H99 |
| Điểm vào | API; màn Chính sách kế toán; chi tiết yêu cầu; danh sách nguồn tiền; trình duyệt thật (rà soát 28/12/2026) | 5/5 | R93, H91, H96, H100; US-03 H121 |
| Mốc thời gian, phụ thuộc bên ngoài, danh sách phân trang | không có trong phạm vi (rà soát 28/12/2026) | — | — |
| Ngoài phạm vi | MSG-CHUNG-10: tham số, lựa chọn của Tổng giám đốc, lựa chọn chính sách không có thao tác xóa; hộp gửi Tổng giám đốc giữ 500 ký tự; yêu cầu của pháp nhân khác pháp nhân đang làm việc (rà soát 28/12/2026) | — | Xem Ghi chú kết quả |
| Rà soát 28/12/2026 | Dữ liệu cũ sau thao tác: nhãn Chờ xác nhận của tham số sau khi Tổng giám đốc từ chối; lựa chọn đang sửa dở khi đọc lại năm bị lỗi | 2/2 | H66, E56 |
| Rà soát 28/12/2026 | Ô Ngày ban hành, Áp dụng từ của quy chế gõ ngày không có thật; phần chung ở US-02 | 1/1 | R80 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Quy chế 1 | HL có ba quy chế ngày áp dụng khác nhau; KTT mở Danh mục › Chính sách kế toán | Thẻ Quy chế hạch toán mở sẵn, ba dòng xếp ngày áp dụng mới nhất ở trên, đủ năm cột; có nút Thêm quy chế, Sửa, Xóa | PASS | artifacts/H01-buoc-1-danh-sach-quy-che.png |
| H02 | Quy chế 2, 3 | KTT thêm quy chế 01/2027/QC-HL đủ trường, đính kèm tệp PDF 1 MB | Câu báo "Đã lưu quy chế 01/2027/QC-HL", hộp đóng, dòng mới được chọn sẵn; có dòng nhật ký Tạo; tệp tải lại được | PASS | artifacts/H02-buoc-1-da-luu-quy-che.png |
| H03 | Quy chế 1 | Quy chế 01/2027/QC-HL đang được một lựa chọn năm 2027 và tài khoản 4132 dẫn chiếu; KTT bấm số văn bản | Chi tiết hiện đủ trường Bảng 4.7a, tệp đã ký, tên lựa chọn kèm năm và số hiệu tài khoản đang dẫn chiếu, nút Sửa, Xóa | PASS | artifacts/H03-buoc-1-chi-tiet-quy-che.png, artifacts/H03-buoc-2-chi-tiet-co-tai-khoan.png |
| H04 | Quy chế 3 | Quy chế chưa ai dẫn chiếu; KT đổi số văn bản, chủ đề, ngày áp dụng, nội dung | Lưu, câu báo đã lưu theo số văn bản mới; nhật ký Sửa có giá trị trước và sau; không có dấu báo cáo ngoại lệ | PASS | artifacts/H04-buoc-1-da-sua-quy-che.png |
| H05 | Quy chế 3 | Quy chế đang được lựa chọn dẫn chiếu; KTT mở Sửa, đổi nội dung và thay tệp | Ba ô Số văn bản, Chủ đề, Áp dụng từ bị khóa; lưu được; tệp cũ hiện nhãn Đã thay và vẫn tải được; dòng nhật ký có dấu để báo cáo ngoại lệ đọc | PASS | artifacts/H05-buoc-1-ba-o-bi-khoa.png, artifacts/H05-buoc-2-tep-cu-da-thay.png |
| H06 | Quy chế 3 | Danh sách ba quy chế, quy chế giữa chưa ai dẫn chiếu; KTT bấm Xóa rồi Xóa ở hộp hỏi | Hộp hỏi đúng câu của bước 3, nút Xóa tô đỏ; xóa xong câu báo "Đã xóa quy chế …", dòng liền trên được chọn; nhật ký Xóa | PASS | artifacts/H06-buoc-1-hop-hoi-xoa.png, artifacts/H06-buoc-2-da-xoa-chon-dong-tren.png |
| H07 | Quy chế 1 | HL có quy chế đủ sáu chủ đề, một quy chế không có tệp; lọc Chủ đề = Tài khoản, rồi bật lọc Thiếu tệp | Lọc chủ đề chỉ còn quy chế Tài khoản; lọc Thiếu tệp chỉ còn quy chế không tệp, dòng đó có nhãn Thiếu tệp | PASS | artifacts/H07-buoc-1-loc-thieu-tep.png |
| H10 | Lựa chọn 1 đến 3 | MD năm 2027 chưa áp dụng, không có năm trước; KTT mở thẻ Lựa chọn chính sách | 11 dòng theo thứ tự Bảng 4.7b, dòng Hàng về chưa có hóa đơn sau dòng 3, giá trị và căn cứ nạp sẵn; ô báo năm chưa áp dụng (chữ issue #28); nút Áp dụng cho năm; không dòng nào có nút Sửa | PASS | artifacts/H10-buoc-1-nam-chua-ap-dung.png |
| H11 | Lựa chọn 3 | Tiếp H10; KTT bấm Áp dụng cho năm | Câu báo "Đã áp dụng lựa chọn chính sách năm 2027 cho Mindra", ở lại thẻ; 11 dòng được lưu; nút Áp dụng và ô báo mất; 9 dòng có nút Sửa, dòng 1 và 10 ghi Không đổi được; nhật ký Đổi chính sách | PASS | artifacts/H11-buoc-1-da-ap-dung.png |
| H12 | Lựa chọn 3 | HL năm 2026 đã áp dụng, dòng 5 là 24 kèm quy chế và căn cứ riêng; mở năm 2027 chưa áp dụng | Dòng 5 đề xuất 24 kèm căn cứ và quy chế của năm 2026, các dòng khác theo năm 2026; bấm Áp dụng thì lưu đúng các giá trị đó, không gửi thông báo kiểm soát | PASS | artifacts/H12-buoc-1-de-xuat-theo-nam-truoc.png |
| H13 | Lựa chọn 4, 5 | Năm đã áp dụng; KTT sửa dòng 2, giữ giá trị nạp sẵn, đổi căn cứ pháp lý | Biểu mẫu không bắt quy chế, lý do; câu báo "Đã lưu lựa chọn Tỷ giá ghi sổ khi thu nợ, trả nợ"; không có thông báo kiểm soát; nhật ký Đổi chính sách | PASS | artifacts/H13-buoc-1-doi-can-cu.png |
| H14 | Lựa chọn 4, 5 | KTT sửa dòng 5 thành 24, chọn quy chế có tệp, nhập lý do | Lưu, câu báo đã lưu; cột Quy chế dẫn chiếu hiện số văn bản; mỗi TGĐ HL nhận một thông báo kiểm soát dòng 24, tin không chép lý do; nhật ký có giá trị trước, sau | PASS | artifacts/H14-buoc-1-da-luu-khac-luat.png |
| H15 | Issue #26 | KTT sửa dòng 4 thành 50.000.000, chọn quy chế, nhập lý do | Ô chỉ nhận số tiền, cạnh ô có chữ cố định về điều kiện dùng trên 1 năm; lưu; TGĐ nhận tin dòng 24 không nêu số tiền | PASS | artifacts/H15-buoc-1-bieu-mau-so-tien.png, artifacts/H15-buoc-2-da-luu.png |
| H16 | Issue #26 | KTT sửa dòng 3 thành "Đích danh", chọn quy chế, nhập lý do | Lưu; TGĐ nhận một tin dòng 24 | PENDING | |
| H17 | QT-36 f | API nội bộ: đọc giá trị có hiệu lực của MD năm 2027 trước và sau khi áp dụng; sau đó sửa dòng 5 thành 24 | Trước khi áp dụng trả giá trị đề xuất đủ 11 mã; sau khi áp dụng trả giá trị đã lưu; dòng 5 trả số 24, dòng 4 trả số | PENDING | |
| H18 | Issue #28 c | Năm đã áp dụng, 11 lựa chọn | Tiêu đề thẻ ghi "11 lựa chọn · 2 đã khóa" (dòng 1 và 10) | PASS | artifacts/H11-buoc-1-da-ap-dung.png |
| H20 | Tham số 1 | HL chưa từng đổi tham số; QL mở thẻ Lựa chọn chính sách | Nhóm Tham số kiểm soát có hai dòng: Hạn khóa kỳ 20, Hạn điền ngày phát hành 90, người phụ trách Kế toán trưởng, trạng thái Đang dùng; QL không thấy nút Sửa | PASS | artifacts/vai-tro-quan-ly-the-lua-chon.png |
| H21 | Tham số 2, 3 (Tắt) | Lựa chọn xác nhận của HL đang Tắt; KTT sửa Hạn khóa kỳ thành 15, nhập lý do | Biểu mẫu có ô Lý do bắt buộc, không mở hộp gửi; câu báo "Đã đổi tham số Hạn khóa kỳ thành 15"; giá trị đang dùng là 15 ngay; TGĐ HL nhận tin dòng 8 có "từ ngày 20 sang ngày 15", không chép lý do; nhật ký có lý do | PASS | artifacts/H21-buoc-1-co-hieu-luc-ngay.png |
| H22 | Tham số 2, 3 (Bật) | Lựa chọn xác nhận đang Bật; KTT sửa Hạn khóa kỳ thành 15, bấm Lưu, nhập lý do ở hộp gửi, bấm Gửi | Biểu mẫu không có ô Lý do; hộp gửi chung mở; câu báo "Đã gửi Tổng giám đốc xác nhận Hạn khóa kỳ thành 15"; dòng hiện giá trị mới 15, trạng thái Chờ xác nhận, ô báo vẫn dùng 20; giá trị đang dùng vẫn 20; người quyết định nhận đúng một tin dòng 15 | PASS | artifacts/H22-buoc-1-da-gui-cho-xac-nhan.png |
| H23 | Tham số 4 | Tiếp H22; TGĐ HL mở Quản trị › Xác nhận của Tổng giám đốc, xác nhận | Giá trị đang dùng thành 15, dòng về Đang dùng, nút Sửa bật lại; KTT nhận tin kết quả xác nhận; không có thông báo kiểm soát thứ hai; nhật ký trên đề nghị và trên tham số cùng mã truy vết, cột Phân hệ là FIN-02 | PASS | |
| H24 | Tham số 4a | Đề nghị đổi Hạn khóa kỳ đang chờ; TGĐ HL từ chối kèm ý kiến | Giá trị đang dùng giữ 20, cột Giá trị mới trống, nút Sửa bật lại; KTT nhận tin từ chối theo Bảng 3.1 dòng 17; màn hình yêu cầu hiện "Giá trị cũ vẫn giữ nguyên"; KTT lập được đề nghị lần mới | PENDING | |
| H25 | Tham số 4c | Đề nghị đang chờ; KTT bấm Rút đề nghị ở dòng tham số | Câu báo "Đã rút đề nghị đổi Hạn khóa kỳ"; giá trị giữ 20; đề nghị thành Đã rút; nút Sửa bật lại | PASS | artifacts/H25-buoc-1-da-rut-de-nghi.png |
| H26 | Tham số 3 | Lựa chọn xác nhận Tắt; KTT sửa Hạn điền ngày phát hành thành 60, nhập lý do | Lưu, giá trị đang dùng 60 ngày; TGĐ nhận tin dòng 8 | PASS | artifacts/H26-buoc-1-han-dien-60.png |
| H27 | FIN-21 4.9 bước 5 | Tiếp H22; TGĐ HL mở chi tiết đề nghị | Chi tiết ghi loại Đổi tham số kiểm soát, tên tham số, công ty, giá trị trước 20 và sau 15, lý do, người đề nghị; có nút Xác nhận, Từ chối | PASS | artifacts/H27-buoc-1-danh-sach-de-nghi.png, artifacts/H27-buoc-3-ten-ban-ghi-dich.png |
| H30 | TGĐ 1, 2a | QL, rồi KTT, mở thẻ Lựa chọn chính sách của HL | Nhóm Lựa chọn của Tổng giám đốc hiện hai dòng: Bật, 5 ngày, người phụ trách Tổng giám đốc; nút Sửa tắt; ô báo "Chỉ Tổng giám đốc của Hoàn Long đổi được lựa chọn này" | PASS | artifacts/vai-tro-quan-ly-the-lua-chon.png, artifacts/vai-tro-tong-giam-doc-the-lua-chon.png |
| H31 | TGĐ 2, 3 | HL có hai người giữ vai trò TGĐ; một TGĐ sửa Số ngày nhắc lại thành 7 | Câu báo "Đã lưu lựa chọn Số ngày nhắc lại", ở lại nhóm; giá trị 7 ngày ngay; cả hai TGĐ (kể cả người đổi) và KTT của HL mỗi người một tin dòng 14 ghi "từ 5 ngày sang 7 ngày"; nhật ký | PASS | artifacts/H31-buoc-1-da-luu-so-ngay.png |
| H32 | TGĐ 2, 3 | TGĐ HL đổi lựa chọn xác nhận sang Tắt, KTT đổi một tham số; rồi TGĐ đổi lại Bật, KTT đổi tham số lần nữa | Lần Tắt: tham số có hiệu lực ngay như H21. Lần Bật lại: mở hộp gửi và chờ xác nhận như H22 | PASS | artifacts/H32-buoc-1-tgd-tat-xac-nhan.png, artifacts/H32-buoc-2-bat-lai-mo-hop-gui.png |
| H33 | Kiểm thêm 4 | TGĐ HL đổi Số ngày nhắc lại của HL thành 7; xem thẻ của MD | MD vẫn 5 ngày; GĐ MD không nhận tin | PASS | |
| H40 | Tham số 4b | Số ngày nhắc lại của HL là 3; đề nghị đổi tham số tạo ngày D; chạy việc nhắc ngày D+3 và D+6 | Mỗi lần người quyết định nhận một tin nhắc theo Bảng 3.1 dòng 16 nêu ngày D; ngày D+4 không có tin | PENDING | |
| H41 | Bảng 4.7e dòng 2 | Số ngày nhắc lại của MD là 2, của HL là 5; yêu cầu đổi mã đối tác chờ duyệt của MD tạo ngày D; chạy việc nhắc ngày D+2 | Người duyệt của yêu cầu MD nhận tin nhắc ở D+2; yêu cầu cùng tuổi của HL chưa bị nhắc | PENDING | |
| H50 | 4.2 4e | HL chưa có quy chế chủ đề Tài khoản; KTT thêm tài khoản con 64171, bấm Lưu, chọn Vẫn lưu | Hộp chọn đúng câu 4e với hai nút; tài khoản được lưu; dòng nhật ký có dấu thêm khi chưa có quy chế | PASS | artifacts/H50-buoc-1-hop-canh-bao-4e.png, artifacts/H50-buoc-2-van-luu.png |
| H51 | 4.2 4e | Như H50, chọn Khai báo quy chế | Tài khoản được lưu, rồi mở trang Chính sách kế toán ở thẻ Quy chế hạch toán | PASS | artifacts/H51-buoc-1-mo-the-quy-che.png |
| H52 | Kiểm thêm 2 | HL đã có một quy chế chủ đề Tài khoản; KTT thêm tài khoản con | Không có hộp cảnh báo, lưu ngay | PASS | artifacts/H52-buoc-1-loi-them-tai-khoan.png, artifacts/H52-buoc-2-luu-ngay-khong-canh-bao.png |
| H53 | 4.2 sửa 3, 4 | Tài khoản dùng chung 4132 đang Khóa ghi sổ; KTT (có quyền Sửa tại HL) bỏ đánh dấu, chọn quy chế 01/2027/QC-HL của HL, nhập lại mật khẩu | Ô chọn quy chế hiện ngay khi bỏ đánh dấu; lưu; tài khoản ghi quy chế căn cứ; TGĐ mọi công ty nhận tin dòng 10 có số văn bản (issue #30 phương án A); chi tiết quy chế liệt kê tài khoản 4132 | BYPASS | artifacts/H53-buoc-1-da-bo-khoa.png |
| H54 | Issue #27 | Quy chế chỉ là căn cứ bỏ khóa của 4132; KTT mở Sửa, đổi nội dung | Ba ô bị khóa như H05; lưu được; nhật ký có dấu báo cáo ngoại lệ | PASS | artifacts/H54-buoc-1-ba-o-bi-khoa.png |
| H60 | Issue #12 | QL mở trang Lối vào Danh mục; người không có quyền Xem FIN-02 mở cùng trang | QL thấy mục Chính sách kế toán, bấm thì mở trang; người kia không thấy mục và mở thẳng đường dẫn thì bị từ chối | PENDING | |
| E01 | Kiểm thêm 1 | HL đã có 01/2027/QC-HL; KTT chuyển sang MD, thêm quy chế cùng số văn bản | Lưu được ở MD | PASS | artifacts/H02-buoc-1-da-luu-quy-che.png |
| E02 | Biên | Số văn bản dài đúng 50 ký tự | Lưu được | PASS | artifacts/E02-buoc-1-so-van-ban-50-ky-tu.png |
| E03 | Biên | Ngày ban hành là hôm nay theo giờ Việt Nam (kiểm lúc 00:30 giờ Việt Nam, tức hôm qua theo UTC); Áp dụng từ bằng ngày ban hành | Lưu được | PASS | artifacts/H02-buoc-1-da-luu-quy-che.png |
| E04 | Biên 3f | Tệp đúng 20 MB | Lưu được | PENDING | |
| E05 | Quy chế 1, Bảng 4.7a dòng 7 | MD chưa có quy chế; KTT mở thẻ, rồi thêm quy chế không đính kèm tệp, sau đó sửa để gắn tệp | Lúc đầu hiện câu trạng thái trống nêu tên Mindra; thêm xong dòng có nhãn Thiếu tệp; gắn tệp xong nhãn mất | PASS | artifacts/man-hinh-buoc-1-quy-che-mac-dinh.png |
| E06 | QT-34 a, đồng thời | API: hai lệnh thêm quy chế cùng số văn bản ở HL gửi cùng lúc | Đúng một lệnh lưu, lệnh kia nhận câu 3a; chỉ một dòng trong database | PENDING | |
| E07 | Quy chế 3 | KTT bấm Xóa rồi bấm Không ở hộp hỏi | Hộp đóng, quy chế còn nguyên, không có nhật ký | PASS | artifacts/E07-buoc-1-bam-khong.png |
| E08 | Phân vùng | Thêm quy chế với số văn bản có khoảng trắng đầu và cuối, phần còn lại trùng quy chế đã có | Khoảng trắng bị cắt, nhận câu 3a | PASS | artifacts/E08-buoc-1-cat-khoang-trang-trung-so.png |
| E10 | Issue #26 | KTT sửa dòng 2 thành " đích danh TỪNG khoản " | Coi bằng giá trị nạp sẵn: không bắt quy chế, lý do; lưu; không có thông báo kiểm soát | PASS | artifacts/E10-buoc-1-giong-luat-khac-hoa-thuong.png |
| E11 | Biên | KTT sửa dòng 5 lần lượt thành 36 (không gắn quy chế), rồi 1 (gắn quy chế, lý do) | 36 lưu không cần quy chế; 1 lưu được và gửi tin dòng 24 | PENDING | |
| E12 | Biên | KTT sửa dòng 4 thành 1 kèm quy chế, lý do | Lưu được | PENDING | |
| E13 | Biên | Giá trị kiểu chữ dài đúng 500 ký tự, kèm quy chế, lý do | Lưu được | PENDING | |
| E14 | 5d | KTT sửa dòng 5 thành 24, gắn quy chế chưa có tệp, nhập lý do | Lưu được; hiện câu nhắc 5d nêu số văn bản; quy chế hiện nhãn Thiếu tệp ở thẻ Quy chế; vẫn gửi tin dòng 24 | PENDING | |
| E15 | Lựa chọn 3, 5d | Năm 2026 có dòng khác luật gắn quy chế chưa có tệp; KTT bấm Áp dụng cho năm 2027 | Lưu đủ 11 dòng; quy chế vẫn nhãn Thiếu tệp | PENDING | |
| E16 | QT-35 a, đồng thời | API: hai lệnh Áp dụng cho năm 2027 của MD gửi cùng lúc | Database có đúng 11 dòng cho năm; một lệnh thành công, lệnh kia nhận câu năm đã áp dụng, không lỗi 500 | PENDING | |
| E17 | Bảng quyết định | Dòng 5 đang là 24 kèm quy chế và lý do; KTT sửa về 36, bỏ quy chế, xóa lý do | Lưu được; cột Quy chế dẫn chiếu trống; không có thông báo kiểm soát; quy chế cũ xóa được nếu không còn ai dẫn chiếu | PENDING | |
| E18 | Bảng quyết định | HL năm 2026 đã mở nhưng chưa áp dụng; mở năm 2027 chưa áp dụng | Đề xuất của 2027 là giá trị nạp sẵn theo luật | PENDING | |
| E20 | Biên | Lựa chọn xác nhận Tắt; KTT đổi Hạn khóa kỳ thành 1, rồi 28; Hạn điền ngày phát hành thành 1, rồi 90; lý do dài đúng 1.000 ký tự | Cả bốn lần lưu được | PASS | artifacts/E20-buoc-1-bien-tham-so.png |
| E21 | QT-83, đồng thời | API: lựa chọn xác nhận Bật; hai lệnh gửi đề nghị đổi Hạn khóa kỳ của HL cùng lúc | Đúng một đề nghị Chờ xác nhận; lệnh kia bị chặn với câu đang chờ Tổng giám đốc xác nhận | PENDING | |
| E22 | TGĐ 3b | Đề nghị đổi Hạn khóa kỳ đang chờ; TGĐ HL đổi lựa chọn xác nhận sang Tắt; KTT đổi Hạn điền ngày phát hành; TGĐ xác nhận đề nghị cũ | Lưu lựa chọn được; đề nghị cũ vẫn Chờ xác nhận, Hạn khóa kỳ vẫn 20 và nút Sửa vẫn tắt; lần đổi Hạn điền ngày phát hành có hiệu lực ngay; xác nhận đề nghị cũ thì Hạn khóa kỳ thành giá trị mới | PENDING | |
| E23 | FIN-21 6f, đồng thời | API: hai lệnh xác nhận cùng một đề nghị đổi tham số gửi cùng lúc | Giá trị đổi một lần, một dòng nhật ký thay đổi, người đề nghị nhận một tin | PENDING | |
| E27 | QT-82 a | KTT ở MD gửi đề nghị đổi Hạn khóa kỳ của MD thành 10; GĐ MD xác nhận | Đề nghị tới GĐ MD; sau xác nhận MD là 10, HL vẫn 20 | PENDING | |
| E30 | Biên | TGĐ HL đổi Số ngày nhắc lại thành 1, rồi 30 | Cả hai lần lưu được | PENDING | |
| E34 | QT-84 j | TGĐ HL được bật thêm ô Đổi chính sách, lựa chọn xác nhận Tắt; TGĐ HL đổi Hạn khóa kỳ | Lưu; TGĐ HL không nhận tin dòng 8, GĐ MD nhận | PENDING | |
| E40 | QT-83 f, biên | Số ngày nhắc lại HL là 5; đề nghị tạo ngày D; chạy việc nhắc ngày D+4; TGĐ đổi thành 2 rồi chạy lại ngày D+4; đổi thành 10 rồi chạy ngày D+5 | D+4 với 5 ngày: không nhắc; sau khi đổi thành 2: nhắc một lần trong ngày; với 10 ngày ở D+5: không nhắc | PENDING | |
| E42 | QT-88 e | Công ty chưa có dòng cài đặt nào; đề nghị chờ đủ 5 ngày | Nhắc theo giá trị nạp sẵn 5 ngày | PENDING | |
| E50 | QT-63 f | Tài khoản riêng của MD đang Khóa ghi sổ; KTT ở MD bỏ đánh dấu | Ô chọn chỉ liệt kê quy chế của MD; lưu được với quy chế của MD | PENDING | |
| E51 | 4.2 4e | Hộp cảnh báo 4e đang mở; bấm Esc, bấm ra ngoài hộp | Hộp không đóng, tài khoản chưa lưu cho tới khi chọn một nút | PASS | artifacts/E51-buoc-1-esc-khong-dong.png |
| E52 | Issue #27 | Quy chế vừa được lựa chọn dẫn chiếu vừa là căn cứ bỏ khóa của 4132; KTT bấm Xóa | Không xóa, hiện câu 3b (câu của lựa chọn chính sách) | PENDING | |
| R01 | Quy chế 3a | KTT thêm quy chế trùng số văn bản đã có ở HL | Không lưu, câu 3a dưới ô Số văn bản, biểu mẫu giữ dữ liệu | PASS | artifacts/R01-buoc-1-trung-so-van-ban.png |
| R02 | Quy chế 3c | Lần lượt để trống từng ô bắt buộc: Số văn bản, Ngày ban hành, Áp dụng từ, Chủ đề, Nội dung | Mỗi lần: không lưu, ô thiếu tô đỏ, câu 3c nêu tên ô thiếu | PASS | artifacts/R02-buoc-1-thieu-truong-bat-buoc.png |
| R03 | Quy chế 3d | Ngày ban hành là ngày mai | Không lưu, câu 3d | PASS | artifacts/R03-buoc-1-ngay-ban-hanh-sau-hom-nay.png |
| R04 | Quy chế 3e | Áp dụng từ trước ngày ban hành một ngày | Không lưu, câu 3e | PASS | artifacts/R04-buoc-1-ap-dung-truoc-ngay-ban-hanh.png |
| R05 | Quy chế 3f | Chọn tệp lớn hơn 20 MB, bấm Lưu | Câu 3f nêu tên tệp; tệp không được nhận; quy chế không lưu; biểu mẫu giữ mở cùng dữ liệu | PASS | artifacts/R05-buoc-1-tep-qua-lon.png, artifacts/R05-buoc-3-bam-luu-khong-luu.png |
| R06 | Quy chế 3g | Kho tệp trả lỗi khi lưu tệp hợp lệ | Câu 3g; không có dòng quy chế, không có dòng tệp mồ côi; biểu mẫu giữ mở cùng dữ liệu | PENDING | |
| R07 | Biên, phân vùng | Số văn bản 51 ký tự; lần khác Số văn bản chỉ có khoảng trắng; lần khác Nội dung chỉ có khoảng trắng | Không lưu: quá dài theo câu quy ước chung, hai lần còn lại câu 3c | PASS | artifacts/R07-buoc-1-so-van-ban-51-ky-tu.png |
| R08 | Quy chế 3b | Quy chế đang được một lựa chọn dẫn chiếu; KTT bấm Xóa | Không có hộp hỏi xóa; câu 3b; quy chế còn nguyên | PASS | artifacts/R08-buoc-1-khong-xoa-duoc.png |
| R09 | Issue #27 | Quy chế chỉ là căn cứ bỏ khóa của 4132; KTT bấm Xóa | Không xóa; câu của issue #27 nêu số văn bản và 4132 | PASS | artifacts/R09-buoc-1-khong-xoa-can-cu-bo-khoa.png |
| R10 | QT-93 h | API: sửa số văn bản, chủ đề, ngày áp dụng của quy chế đang được dẫn chiếu | Không lưu, câu mục đã bị khóa của QT-93 h | PENDING | |
| R11 | QT-63 a, b | QL mở thẻ Quy chế; API: QL gửi thêm, sửa, xóa; người chỉ có Tạo gửi sửa; người chỉ có Sửa gửi thêm; người không có Xóa gửi xóa | QL không thấy nút nào; mọi lệnh bị từ chối 403, không lưu, có dòng nhật ký bị từ chối | PENDING | |
| R12 | FIN-01 QT-16.2 | HL đang ngừng hoạt động; KTT mở trang và gửi lệnh thêm quy chế, sửa lựa chọn, đổi tham số | Trang chỉ xem, không có nút; mọi lệnh ghi bị từ chối | PENDING | |
| R13 | Phạm vi dữ liệu | API: KTT đang làm việc ở HL gửi sửa, xóa, tải tệp của quy chế thuộc MD | Không tìm thấy; quy chế của MD không đổi | PENDING | |
| R14 | Phân vùng | API: chủ đề ngoài sáu giá trị; ngày sai định dạng; thừa trường companyId | 400, không lưu | PENDING | |
| R20 | Lựa chọn 1a | Công ty chưa có năm tài chính; KTT (có Tạo) mở thẻ; rồi QL mở thẻ | Ô Năm trống; KTT thấy câu 1a kèm liên kết mở năm; QL chỉ thấy câu đầu, không có liên kết | PASS | |
| R21 | Lựa chọn 4a | KT (có Sửa, không có Đổi chính sách) mở thẻ; API: KT gửi Áp dụng cho năm và sửa một lựa chọn | Không có nút Áp dụng cho năm, Sửa; hai lệnh bị từ chối với câu 4a, không lưu | PENDING | |
| R22 | Lựa chọn 5a | KTT sửa dòng 5 thành 24, nhập lý do, không chọn quy chế | Không lưu, câu 5a dưới ô Quy chế dẫn chiếu | PASS | artifacts/R22-buoc-1-thieu-quy-che.png |
| R23 | Lựa chọn 5e | KTT sửa dòng 5 thành 24, chọn quy chế, lý do rỗng; lần khác lý do chỉ có khoảng trắng | Không lưu, câu 5e | PASS | artifacts/R23-buoc-1-thieu-ly-do.png |
| R24 | Lựa chọn 5c | KTT xóa trắng ô Căn cứ pháp lý của một lựa chọn | Không lưu, câu 5c | PENDING | |
| R25 | Lựa chọn 3, 5a | Dựng thẳng database: năm 2026 có dòng khác luật không gắn quy chế; KTT bấm Áp dụng cho năm 2027 | Không lưu dòng nào, câu 5a | PENDING | |
| R26 | Issue #26 | KTT sửa dòng 5 lần lượt thành 0, 37, 1,5, chữ, để trống | Mỗi lần không lưu; bốn lần đầu câu sai khoảng của dòng 5 ở issue #26, lần để trống câu ô bắt buộc như R28 | PASS | artifacts/R26-buoc-1-so-thang-sai-khoang.png |
| R27 | Issue #26 | KTT sửa dòng 4 lần lượt thành 0, -1, 1,5, chữ | Mỗi lần không lưu, câu phải lớn hơn 0 ở issue #26 | PASS | artifacts/R27-buoc-1-so-tien-khong-hop-le.png |
| R28 | Biên, phân vùng | Giá trị kiểu chữ dài 501 ký tự; lần khác để trống | Không lưu: quá dài theo câu quy ước chung, để trống theo câu ô bắt buộc | PENDING | |
| R29 | QT-91 f, issue #26 | API: gửi sửa lựa chọn 1 và lựa chọn 10 | Không lưu, câu mục đã bị khóa của QT-93 h | PENDING | |
| R30 | Phạm vi dữ liệu | API: sửa lựa chọn của HL, gắn id quy chế thuộc MD | Không lưu | PENDING | |
| R31 | Trạng thái | API: sửa một lựa chọn của năm chưa áp dụng | Không lưu, báo năm chưa áp dụng | PENDING | |
| R32 | Phạm vi dữ liệu | API: KTT đang làm việc ở HL gửi Áp dụng cho năm và sửa lựa chọn của năm thuộc MD; gửi mã lựa chọn không tồn tại | Không tìm thấy hoặc 400; dữ liệu của MD không đổi | PENDING | |
| R33 | QT-63 | QL gửi API đổi tham số; người không có quyền Xem FIN-02 mở trang | Bị từ chối 403; trang hiện câu thiếu quyền | PENDING | |
| R34 | Trạng thái | API: gửi Áp dụng cho năm với năm đã áp dụng | Không ghi đè, báo năm đã áp dụng; 11 dòng cũ giữ nguyên | PENDING | |
| R40 | Tham số 3a | Lựa chọn xác nhận Tắt; KTT nhập Hạn khóa kỳ 0, rồi 29; Hạn điền ngày phát hành 0, -1, 1,5, chữ, 91 | Mỗi lần không lưu, đúng câu 3a của từng tham số | PENDING | |
| R41 | Tham số 3a | Lựa chọn xác nhận Tắt; KTT để trống Lý do; lần khác chỉ khoảng trắng; lần khác 1.001 ký tự | Hai lần đầu câu "Chưa nhập lý do. Hãy nhập lý do đổi tham số"; lần ba câu quá dài; không lần nào lưu, không gửi tin | BYPASS | artifacts/R41-buoc-1-thieu-ly-do.png, artifacts/R41-buoc-2-ly-do-qua-dai.png |
| R42 | Tham số 3a, kiểm thêm 5 | Lựa chọn xác nhận Bật; ở hộp gửi để trống lý do, bấm Gửi | Không gửi, câu "Chưa nhập lý do. Hãy nhập lý do rồi gửi"; không có đề nghị, không có tin | BYPASS | artifacts/R42-buoc-1-gui-thieu-ly-do.png |
| R43 | Tham số 3b | Hạn khóa kỳ đang có đề nghị chờ giá trị 15; KTT xem dòng; API: gửi đổi tiếp | Nút Sửa tắt, hiện câu 3b nêu 15; lệnh gửi thẳng bị chặn theo FIN-21 QT-37.1 d, vẫn chỉ một đề nghị | PASS | artifacts/H22-buoc-1-da-gui-cho-xac-nhan.png |
| R44 | Lựa chọn 4a | API: KT (không có Đổi chính sách) gửi đổi tham số, ở cả hai chế độ Bật và Tắt | Bị từ chối với câu 4a; không lưu, không có đề nghị | PENDING | |
| R45 | QT-83 c | TGĐ đã xác nhận đề nghị; API: người đề nghị gửi Rút | Không rút, câu đề nghị đã được quyết của QT-83 c; giá trị mới giữ nguyên | PENDING | |
| R46 | QT-63 a | Đề nghị của KTT đang chờ; KT mở thẻ; API: KT gửi Rút; KTT tự gửi Xác nhận | KT không thấy nút Rút đề nghị; cả hai lệnh bị từ chối, đề nghị vẫn chờ | PENDING | |
| R47 | FIN-21 6a | Đề nghị đang chờ; quản trị viên tắt ô Đổi chính sách của vai trò người đề nghị; lần khác khóa tài khoản người đề nghị; TGĐ bấm Xác nhận | Không xác nhận được, ô báo nêu lý do; đề nghị vẫn Chờ xác nhận; giá trị giữ 20 | PENDING | |
| R48 | FIN-21 6e | Đề nghị đang chờ; HL chuyển sang ngừng hoạt động; TGĐ và người đề nghị mở đề nghị | Chỉ xem; xác nhận, từ chối, rút đều bị từ chối | PENDING | |
| R50 | TGĐ 2a | API: KTT, rồi QL, gửi đổi Số ngày nhắc lại của HL; QTV mở trang | Hai lệnh bị từ chối với câu 2a, không lưu, không gửi tin; QTV không mở được màn hình | PENDING | |
| R51 | TGĐ 2a, kiểm thêm 4 | TGĐ HL chuyển sang làm việc ở MD (có quyền Xem), mở thẻ; API: gửi đổi lựa chọn của MD | Nút Sửa tắt, câu nêu Mindra; lệnh bị từ chối | PENDING | |
| R52 | TGĐ 3a | TGĐ HL nhập Số ngày nhắc lại 0, 31, 1,5, chữ, để trống | Mỗi lần không lưu, câu 3a | PASS | artifacts/R52-buoc-1-so-ngay-sai-khoang.png |
| R53 | Phân vùng | API: gửi lựa chọn xác nhận với giá trị khác Bật, Tắt; gửi mã lựa chọn là mã của tham số kiểm soát | 400 hoặc bị từ chối, không lưu | PENDING | |
| R54 | FIN-01 QT-16.2 | HL ngừng hoạt động; TGĐ HL gửi đổi lựa chọn | Bị từ chối, không lưu | PENDING | |
| R60 | 4.2 sửa 3a | KTT bỏ đánh dấu Khóa ghi sổ của 4132, không chọn quy chế, bấm Lưu | Không lưu, câu 3a của UC 4.2; tài khoản vẫn khóa; không gửi tin | PASS | artifacts/R60-buoc-1-bo-khoa-thieu-quy-che.png |
| R61 | QT-63 f | API: bỏ khóa tài khoản dùng chung 4132, gửi id quy chế thuộc MD | Không lưu | PENDING | |
| R62 | QT-11 c | API: bỏ khóa tài khoản riêng của MD, gửi id quy chế thuộc HL | Không lưu | PENDING | |
| H61 | Quy chế 3, QT-93 d (TASK-1247) | Quy chế 02/2027/QC-HL chưa ai dẫn chiếu; KTT bấm Xóa, rồi bấm Không | Hộp hỏi ghi "Xóa quy chế 02/2027/QC-HL? Việc này không hoàn tác được", nút Xóa tô đỏ và Không; bấm Không thì quy chế còn | PASS | artifacts/H61-buoc-1-hop-hoi-xoa-quy-che.png |
| R63 | Tham số 3a (TASK-1247), thay R41 | Lựa chọn xác nhận Tắt; KTT sửa Hạn khóa kỳ, để trống Lý do; lần khác chỉ khoảng trắng; lần khác 1.001 ký tự | Hai lần đầu dưới ô Lý do ghi "Chưa nhập Lý do. Hãy nhập Lý do"; lần ba câu quá dài; không lần nào lưu, không gửi tin | PASS | artifacts/R63-buoc-1-thieu-ly-do.png, artifacts/R63-buoc-2-ly-do-qua-dai.png |
| R64 | Tham số 3a, FIN-21 4.9 bước 2 (TASK-1247), thay R42 | Lựa chọn xác nhận Bật; ở hộp gửi để trống lý do, bấm Gửi | Không gửi, hộp gửi ghi "Chưa nhập Lý do. Hãy nhập Lý do"; không có đề nghị, không có tin | PASS | artifacts/R64-buoc-1-gui-thieu-ly-do.png |
| R65 | Lựa chọn 5e (TASK-1247) | KTT sửa dòng 5 thành 24 (khác nạp sẵn), chọn quy chế, để trống Lý do, bấm Lưu | Không lưu, dưới ô Lý do ghi "Chưa nhập Lý do. Hãy nhập Lý do" | PASS | artifacts/R65-buoc-1-thieu-ly-do.png |
| H62 | Tham số 3, Bảng 3.3 dòng 7 (TASK-1247) | Lựa chọn xác nhận Bật; KTT sửa Hạn khóa kỳ 20 thành 15, bấm Lưu, rồi bấm Không ở hộp gửi | Hộp gửi có dòng ghi chú "Giá trị cũ vẫn dùng cho tới khi Tổng giám đốc xác nhận"; bấm Không thì không có đề nghị, giá trị vẫn 20 | PASS | artifacts/H62-buoc-1-ghi-chu-doi-tham-so.png |
| H63 | Bảng 4.7a dòng 1 (TASK-1247 phần 2) | KTT ở HL bấm Thêm quy chế; lần khác bấm Sửa ở một quy chế | Ô chỉ xem ở đầu biểu mẫu có nhãn "Pháp nhân" (không còn "Công ty"), giá trị Hoàn Long | PASS | artifacts/H63-buoc-1-o-phap-nhan.png, artifacts/H63-buoc-2-bieu-mau-sua.png |
| H64 | Lựa chọn 3 (TASK-1247 phần 2) | Dựng: HL mở năm 2028, chưa bấm Áp dụng cho năm. QL (chỉ Xem), rồi KT (có Sửa, không có Đổi chính sách), rồi KTT mở thẻ Lựa chọn chính sách năm 2028 | QL và KT: ô báo chỉ ghi "Năm 2028 chưa áp dụng lựa chọn chính sách. Đang hiện giá trị đề xuất", không có nút Áp dụng cho năm; KTT: ô báo có thêm câu "Bấm Áp dụng cho năm để dùng" và có nút | PASS | artifacts/H64-buoc-1-ke-toan-truong.png, artifacts/H64-buoc-2-ke-toan.png, artifacts/H64-buoc-3-chi-xem.png |
| H65 | 4.2 sửa bước 3, 4; mục 2.3 dòng 13; Bảng 3.1 dòng 10; thay H53 (TASK-1247 phần 2) | Dựng: tài khoản dùng chung 136 đang Khóa ghi sổ, HL có quy chế 01/2027/QC-HL. KTT (có Sửa tại HL) mở Sửa 136, bỏ đánh dấu Khóa ghi sổ, chọn quy chế đó, bấm Lưu, nhập đúng mật khẩu | Hộp hỏi lại mật khẩu ghi "Bỏ khóa ghi sổ cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn"; lưu xong 136 hết khóa, ghi quy chế căn cứ; TGĐ mọi pháp nhân nhận tin "… vừa bỏ Khóa ghi sổ của tài khoản dùng chung 136 lúc …, căn cứ một quy chế hạch toán kế toán của Hoàn Long. Mở Finny để xem quy chế. Hãy xem lại nếu việc này không theo chỉ đạo"; tin không có số văn bản; chi tiết quy chế liệt kê 136 | PASS | artifacts/H65-buoc-1-hop-mat-khau.png |
| H66 | FIN-01 mục 6 dòng 19 a; QT-83 b (V12) (sửa lỗi rà soát 28/12/2026) | ĐK: lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đang Bật; KTT đã gửi đề nghị đổi Hạn khóa kỳ từ 20 sang 15. TGĐ đăng nhập. Bước: 1. Mở Chính sách kế toán, thẻ Tham số: dòng Hạn khóa kỳ ghi 20 và "Chờ xác nhận". 2. Trong 60 giây, mở Xác nhận của Tổng giám đốc, bấm Xác nhận đề nghị đó, nhập mật khẩu. 3. Mở lại thẻ Tham số. Cách kiểm: Trình duyệt + Test (`pages/refresh-after-write.test.tsx`) | Bước 3: dòng Hạn khóa kỳ ghi 15, không còn "Chờ xác nhận", ngay khi màn hình hiện; không phải chờ hay tải lại | PASS | artifacts/H66-buoc-3.png, artifacts/truoc-H66.png |
| H67 | C5 (giữ dữ liệu đang nhập 28/12/2026) | (trình duyệt) KTT ở Chính sách kế toán: mở Sửa tham số, đổi giá trị, bấm Hủy, Ở lại, Esc, Vẫn rời đi; TGĐ mở Sửa lựa chọn, đổi công tắc, làm như trên | Ở cả hai hộp: đã đổi thì Hủy và Esc đều hỏi MSG-CHUNG-37; Vẫn rời đi đóng hộp, giá trị trên bảng không đổi; chưa đổi thì đóng ngay | PASS | artifacts/H67-buoc-1-tham-so-hoi.png, artifacts/H67-buoc-2-lua-chon-hoi.png |
| H68 | 2.3 dòng 6, QT-82 (rà soát 28/12/2026) | e2e. X Tắt, HL chưa có dòng của P. KTT1 và KTT2 đọc (phiên bản null). KTT1 lưu 15, rồi KTT2 lưu 10, cả hai gửi phiên bản null | KTT1: 200. KTT2: bị từ chối 02, nêu P, tên KTT1, vai trò Kế toán trưởng; giá trị vẫn 15 | PASS |  |
| H69 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. Tiếp H68, cả hai đọc lại (phiên bản t1). KTT2 lưu 12, rồi KTT1 lưu 18 với t1 | KTT2: 200. KTT1: bị từ chối 02 nêu KTT2; giá trị vẫn 12 | PASS |  |
| H70 | 2.3 dòng 6, MSG-CHUNG-03 (rà soát 28/12/2026) | e2e. KTT1 đọc P (t), lưu 14, rồi gửi lần nữa vẫn với t | Lần hai bị từ chối 03; giá trị 14 | PASS |  |
| H71 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. KTT1 lưu P với đúng phiên bản vừa đọc; đọc lại; lưu tiếp với phiên bản mới | Hai lần đều 200; mỗi lần phiên bản trả về khác lần trước | PASS |  |
| H72 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. GET /control-settings trước và sau lần lưu đầu tiên của P và của N | Trước: `updatedAt` null ở cả hai nhóm. Sau: P và N có `updatedAt`, mục chưa đổi vẫn null | PASS |  |
| H73 | QT-82 e (rà soát 28/12/2026) | e2e. X Bật. KTT1 và KTT2 đọc P (v0). KTT1 gửi đề nghị, TGĐ1 xác nhận. KTT2 gửi đề nghị với v0 | KTT2 bị từ chối 02; không có đề nghị mới, tệp bằng chứng của KTT2 chưa bị gắn | PASS |  |
| H74 | QT-82 e (rà soát 28/12/2026) | e2e. Tiếp H73, TGĐ1 đổi X sang Tắt. KTT2 lưu ngay P với v0 | Bị từ chối 02 nêu TGĐ1 (người xác nhận), vai trò Tổng giám đốc, giờ xác nhận; giá trị là của đề nghị đã xác nhận | PASS |  |
| H75 | QT-85 (rà soát 28/12/2026) | e2e. Sau H68 đếm trong database | `audit_logs` có đúng một dòng Đổi chính sách của P ở HL, do KTT1 ghi; `company_control_settings` có đúng một dòng của P; không có thông báo nào ứng với lần lưu của KTT2 | PASS |  |
| H76 | QT-88 (rà soát 28/12/2026) | e2e. TGĐ1 và TGĐ2 đọc N (null). TGĐ1 lưu 7, rồi TGĐ2 lưu 3 với null | TGĐ2 bị từ chối 02 nêu N, TGĐ1, Tổng giám đốc; giá trị 7; một dòng nhật ký | PASS |  |
| H77 | QT-88, MSG-CHUNG-03 (rà soát 28/12/2026) | e2e. TGĐ1 đọc X, lưu Tắt, rồi lưu Bật với phiên bản cũ | Bị từ chối 03; X vẫn Tắt | PASS |  |
| H78 | Lựa chọn bước 4, 5 (rà soát 28/12/2026) | e2e. KTT1 và KTT2 đọc năm 2027 (K có phiên bản t0). KTT1 lưu K, rồi KTT2 lưu K với t0 | KTT2 bị từ chối 02, `mentions` nêu K, 2027, KTT1, vai trò, giờ; K giữ giá trị của KTT1; nhật ký chỉ thêm một dòng | PASS |  |
| H79 | Lựa chọn bước 4, 5, MSG-CHUNG-03 (rà soát 28/12/2026) | e2e. KTT1 lưu K, rồi lưu lần nữa với phiên bản cũ | Bị từ chối 03 nêu K, 2027, giờ | PASS |  |
| H80 | Lựa chọn bước 4 (rà soát 28/12/2026) | e2e. GET năm 2027 đã áp dụng và năm 2028 chưa áp dụng | Năm đã áp dụng: mỗi lựa chọn có `updatedAt`. Năm chưa áp dụng: `updatedAt` null | PASS |  |
| H81 | MSG-CHUNG-02, 03 (rà soát 28/12/2026) | Test frontend. Dựng câu từ `mentions` cho bốn mã mới (tham số và lựa chọn của Tổng giám đốc chung hai mã, chữ chọn theo khóa), có vai trò và không có vai trò, tiếng Việt và tiếng Anh | Đúng mẫu MSG-CHUNG-02, 03; loại bản ghi: "Tham số <tên>", "Lựa chọn của Tổng giám đốc <tên>", "Lựa chọn chính sách <tên> năm <năm>"; vai trò đã dịch; giờ dạng hh:mm dd/mm/yyyy | PASS |  |
| H82 | 2.3 dòng 6 (rà soát 28/12/2026) | Test frontend. Hộp Sửa tham số (X Tắt) và hộp Sửa lựa chọn của Tổng giám đốc: bấm Lưu | Lệnh gửi có `expectedUpdatedAt` bằng `updatedAt` của dòng lúc mở, kể cả null; máy chủ trả mã `...CHANGED` thì hộp còn mở, hiện câu báo, không hiện toast | PASS |  |
| H83 | 2.3 dòng 6 (rà soát 28/12/2026) | Test frontend. Mở hộp Sửa lựa chọn chính sách, cho query năm tải lại với `updatedAt` mới, bấm Lưu | Lệnh gửi mang phiên bản lúc mở hộp, không phải phiên bản mới | PASS |  |
| H84 | QT-82 e (rà soát 28/12/2026) | Test frontend. X Bật: Lưu, hộp Gửi Tổng giám đốc xác nhận, bấm Gửi, máy chủ trả `CONTROL_SETTING_CHANGED` | Lệnh gửi có phiên bản lúc mở hộp sửa; hộp gửi hiện câu MSG-CHUNG-02 | PASS |  |
| H85 | 2.3 dòng 6 (rà soát 28/12/2026) | Trình duyệt, hai phiên KTT1 và KTT2, X Tắt, P chưa từng đổi. Cả hai mở Sửa P. KTT1 lưu 15. KTT2 nhập 10, lý do, Lưu | Hộp của KTT2 còn mở, hiện "Tham số Hạn khóa kỳ đã được <KTT1>, Kế toán trưởng, đổi lúc <giờ>. Hãy tải lại trang để xem bản mới nhất"; tải lại thấy 15 | PASS | artifacts/H85-buoc-3-cau-bao-nguoi-khac-doi.png, artifacts/H85-buoc-4-tai-lai-thay-gia-tri-moi.png |
| H86 | MSG-CHUNG-03 (rà soát 28/12/2026) | Trình duyệt, KTT1 hai thẻ. Cả hai thẻ mở Sửa P. Thẻ một lưu. Thẻ hai lưu | Thẻ hai hiện câu MSG-CHUNG-03 nêu P và giờ | PASS | artifacts/H86-buoc-2-chinh-minh-o-the-khac.png |
| H87 | QT-82 e (rà soát 28/12/2026) | Trình duyệt, ba phiên KTT1, KTT2, TGĐ1, X Bật. KTT2 mở Sửa P. KTT1 gửi đề nghị, TGĐ1 xác nhận. KTT2 Lưu, điền lý do, Gửi | Hộp gửi hiện MSG-CHUNG-02 nêu TGĐ1; màn Đề nghị không có đề nghị của KTT2 | PASS | artifacts/H87-buoc-3-cau-bao-neu-tong-giam-doc.png |
| H88 | QT-88 (rà soát 28/12/2026) | Trình duyệt, TGĐ1 hai thẻ (có TGĐ2 thì thêm một lượt hai phiên). Mở Sửa N ở cả hai, lưu lần lượt | Thẻ sau hiện MSG-CHUNG-03 (hai phiên: MSG-CHUNG-02 nêu "Lựa chọn của Tổng giám đốc Số ngày nhắc lại") | PASS | artifacts/H88-buoc-2-chinh-minh-o-the-khac.png |
| H89 | Lựa chọn bước 4, 5 (rà soát 28/12/2026) | Trình duyệt, hai phiên KTT1 và KTT2. Cả hai mở Sửa K của năm 2027. KTT1 lưu. KTT2 lưu | KTT2 thấy MSG-CHUNG-02 nêu "Lựa chọn chính sách <tên K> năm 2027"; tải lại thấy giá trị của KTT1 | PASS | artifacts/H89-buoc-3-lua-chon-chinh-sach.png |
| H90 | Tham số 4c (rà soát 28/12/2026) | Test frontend. KTT có đề nghị P đang chờ, bấm Rút đề nghị | Câu 4c hiện, dòng P hết chờ, có lại nút Sửa (không đổi so với trước) | PASS (test tự động, 28/12/2026) |  |
| H91 | 4a, T5 (rà soát 28/12/2026) | Test frontend. XEM mở thẻ Lựa chọn chính sách, P không có đề nghị và P2 đang chờ | Cả hai dòng tham số không có nút Sửa, không có nút Rút; cột giá trị chờ và trạng thái vẫn hiện | PASS (test tự động, 28/12/2026) |  |
| H92 | Tham số 3b (rà soát 28/12/2026) | Test frontend. KTT (không phải người gửi) xem P đang chờ | Nút Sửa tắt kèm câu 3b; không có nút Rút | PASS (test tự động, 28/12/2026) |  |
| H93 | Lựa chọn TGĐ 2a (rà soát 28/12/2026) | Test frontend. HL hoạt động: TGĐ và KTT xem nhóm lựa chọn của TGĐ | TGĐ: nút Sửa bật. KTT: nút Sửa tắt kèm câu 2a (không đổi) | PASS (test tự động, 28/12/2026) |  |
| H94 | Tham số bước 3 (rà soát 28/12/2026) | e2e. X Tắt lúc đọc và lúc lưu; KTT lưu P kèm phiên bản của P và của X | 200, giá trị đổi, một dòng nhật ký | PASS (test tự động, 28/12/2026) |  |
| H95 | Tham số bước 3 (rà soát 28/12/2026) | e2e. X Bật lúc đọc và lúc gửi; KTT gửi P kèm lý do, tệp, phiên bản của P và của X | 200, một đề nghị chờ có tệp; giá trị cũ còn dùng | PASS (test tự động, 28/12/2026) |  |
| H96 | V16, FIN-21 bước 5 (rà soát 28/12/2026) | Test frontend. Mở chi tiết yêu cầu Đổi tham số kiểm soát, đọc đường dẫn Mở bản ghi đích | Đường dẫn tới Chính sách kế toán, thẻ Lựa chọn chính sách; trang ở đường dẫn đó mở nhóm Tham số kiểm soát (test kiểm href và kiểm trang riêng; bước bấm kiểm khi chạy trình duyệt) | PASS (test tự động, 28/12/2026) |  |
| H97 | Tham số 4a (rà soát 28/12/2026) | Test frontend. Chi tiết yêu cầu Đổi tham số kiểm soát, trạng thái Từ chối | Có câu 4a cùng ý kiến từ chối | PASS (test tự động, 28/12/2026) | artifacts/H96-buoc-3-tu-choi-gia-tri-cu-giu-nguyen.png |
| H98 | 2.3 dòng 9 (rà soát 28/12/2026) | Test frontend. X Tắt, KTT mở Sửa tham số, gõ lý do hai dòng, nhấn Enter trong ô | Ô là textarea, Enter xuống dòng, chưa gửi lệnh; bấm Lưu thì lý do gửi đi còn dấu xuống dòng | PASS (test tự động, 28/12/2026) |  |
| H99 | 2.3 dòng 9 (rà soát 28/12/2026) | Test frontend. Hộp sửa lựa chọn chính sách có ô Lý do (giá trị khác nạp sẵn) | Như H98 | PASS (test tự động, 28/12/2026) |  |
| H100 | V4, V5, T5 (rà soát 28/12/2026) | Trình duyệt. MD ngừng hoạt động có một đề nghị P đang chờ do KTT gửi. KTT, rồi TGĐ của MD mở thẻ Lựa chọn chính sách; bấm Back sau khi xem | Không có nút Sửa, Rút ở cả hai nhóm; nhãn Đang ngừng hoạt động ở thanh trên; Back không làm nút hiện lại | PASS | artifacts/H100-buoc-1-ke-toan-truong-ngung-hoat-dong.png, artifacts/H100-buoc-2-tong-giam-doc-ngung-hoat-dong.png |
| E53 | QT-93 j (TASK-1247 phần 2) | Dựng: HL có quy chế, không có quy chế nào thuộc một chủ đề (ví dụ Chứng từ). KTT lọc Chủ đề theo chủ đề đó | Danh sách trống, hiện "Không tìm thấy quy chế phù hợp. Hãy đổi từ khóa hoặc bộ lọc"; chọn lại mọi chủ đề thì danh sách hiện lại | PASS | artifacts/E53-buoc-1-loc-trong.png |
| E54 | Quy chế 3b, QT-34 b (TASK-1247 phần 2) | Dựng: quy chế 02/2027/QC-HL là căn cứ bỏ khóa của đúng hai tài khoản 136 và 336, không lựa chọn nào dẫn chiếu. KTT bấm Xóa, rồi Xóa ở hộp hỏi | Không xóa; hiện "Quy chế 02/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 1 tài khoản khác nên không xóa được. Hãy giữ quy chế này" | PASS | artifacts/E54-buoc-1-hai-tai-khoan.png |
| E55 | Bảng 4.7b, MSG-CHUNG-20 (TASK-1247 phần 2) | KTT sửa lựa chọn dòng 2 (kiểu chữ): gõ liên tục quá 500 ký tự; lần khác dán một đoạn 600 ký tự; chọn quy chế, nhập lý do, bấm Lưu | Gõ: ô dừng ở ký tự thứ 500. Dán: ô giữ 500 ký tự đầu, dưới ô hiện "Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại"; lưu được giá trị 500 ký tự | PASS | artifacts/E55-buoc-1-cat-500-ky-tu.png |
| E56 | FIN-01 mục 6 dòng 19 c (sửa lỗi rà soát 28/12/2026) | ĐK: đang sửa dở lựa chọn chính sách của một năm, chưa bấm áp dụng. Bước: lần đọc lại danh sách năm tài chính ở nền trả lỗi 500, 403, 404. Cách kiểm: Test (`pages/accounting-policies-choices.test.tsx`) | Phần đang sửa còn nguyên, không bị màn lỗi thay | PASS |  |
| E57 | C5, dòng 8 (giữ dữ liệu đang nhập 28/12/2026) | Áp cho mọi hộp Gửi Tổng giám đốc xác nhận mở trên một biểu mẫu (US-02, US-03, US-04). (trình duyệt) Sửa tham số cần TGĐ xác nhận: đổi giá trị, bấm Lưu để mở hộp Gửi Tổng giám đốc xác nhận, gõ lý do, bấm Esc | Hộp gửi đóng ngay, không hỏi lại; hộp Sửa tham số còn mở với giá trị đã đổi; không có đề nghị nào được gửi | PASS | artifacts/E57-buoc-1-hop-gui.png, artifacts/E57-buoc-2-ve-bieu-mau.png |
| E58 | Hồi quy (giữ dữ liệu đang nhập 28/12/2026) | (test) Chính sách kế toán, năm chưa áp dụng có một giá trị đã sửa chưa áp dụng: bấm liên kết sang trang khác; bấm Back; đổi năm; đổi thẻ | Bốn lần đều hỏi MSG-CHUNG-37 một lần như trước lần sửa 28/12/2026; Ở lại giữ giá trị; Vẫn rời đi bỏ giá trị | PASS |  |
| E59 | C6 (giữ dữ liệu đang nhập 28/12/2026) | Áp cho Chính sách kế toán, đăng xuất và chuyển pháp nhân ở mọi biểu mẫu FIN-02. (test) Hộp hỏi của đổi năm hoặc thẻ ở Chính sách kế toán, của đăng xuất, của chuyển pháp nhân đang mở: bấm Back | Chỉ còn một hộp hỏi, là MSG-CHUNG-37; Ở lại thì không còn hộp nào, dữ liệu còn | PASS |  |
| E60 | 2.3 dòng 6, đồng thời (rà soát 28/12/2026) | e2e. X Tắt, P chưa có dòng. KTT1 và KTT2 gửi cùng lúc hai lệnh lưu P, cùng phiên bản null | Đúng một lệnh 200, lệnh kia bị từ chối 02; một dòng trong bảng, một dòng nhật ký | PASS |  |
| E61 | 2.3 dòng 6, đồng thời (rà soát 28/12/2026) | e2e. Như E60 khi P đã có dòng, cùng phiên bản t | Như E60 | PASS |  |
| E62 | QT-88, đồng thời (rà soát 28/12/2026) | e2e. TGĐ1 và TGĐ2 gửi cùng lúc hai lệnh lưu N, cùng phiên bản | Như E60 | PASS |  |
| E63 | Lựa chọn bước 5, đồng thời (rà soát 28/12/2026) | e2e. KTT1 và KTT2 gửi cùng lúc hai lệnh lưu K, cùng phiên bản | Đúng một lệnh 200, lệnh kia bị từ chối 02; nhật ký thêm một dòng | PASS |  |
| E64 | MSG-CHUNG-02 (rà soát 28/12/2026) | e2e và test frontend. Người lưu trước giữ hai vai trò ở HL | `mentions` để trống vai trò; câu hiện không có vế vai trò | PASS |  |
| E65 | MSG-CHUNG-02 (rà soát 28/12/2026) | e2e và test frontend. Dòng của P có trong bảng nhưng không có dòng nhật ký (ghi thẳng database). KTT1 lưu với phiên bản cũ | 409 mã `CONTROL_SETTING_CHANGED`, tên để trống, giờ là `updatedAt` của dòng; màn hình hiện câu chung "Dữ liệu đã được người khác thay đổi" | PASS |  |
| E66 | FIN-21 4.9 1d (rà soát 28/12/2026) | e2e. P có đề nghị đang chờ. KTT2 gửi đề nghị với phiên bản cũ; rồi TGĐ1 đổi X sang Tắt và KTT2 lưu ngay với phiên bản cũ | Lần gửi: `APPROVAL_ALREADY_PENDING` như trước. Lần lưu ngay: `APPROVAL_TARGET_LOCKED` (MSG-CHUNG-09). Không lần nào trả mã `...CHANGED` | PASS |  |
| E67 | QT-82 e (rà soát 28/12/2026) | e2e. KTT2 đọc P (v0). KTT1 gửi đề nghị; một lượt TGĐ1 từ chối, một lượt KTT1 rút. KTT2 gửi hoặc lưu với v0 | 200: tham số chưa hề đổi nên phiên bản còn đúng | PASS |  |
| E68 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. KTT1 lưu P. KTT2 lưu P2 với phiên bản của P2; KTT1 lưu K, KTT2 lưu K2 với phiên bản của K2 | Cả hai 200: so theo từng bản ghi | PASS |  |
| E69 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. Sau khi bị từ chối 02, KTT2 đọc lại rồi lưu với phiên bản mới | 200 | PASS |  |
| E70 | 2.3 dòng 6 (rà soát 28/12/2026) | Trình duyệt, hai phiên. KTT2 mở Sửa P. KTT1 lưu P. KTT2 chuyển sang cửa sổ khác rồi quay lại cho danh sách tải lại (bảng phía sau hiện giá trị mới), rồi Lưu. Làm lại với hộp Sửa lựa chọn chính sách | Cả hai hộp: bị từ chối, hiện MSG-CHUNG-02; không ghi đè | PASS | artifacts/E70-buoc-3-tham-so-danh-sach-da-tai-lai.png, artifacts/E70-buoc-4-lua-chon-danh-sach-da-tai-lai.png |
| E71 | Lựa chọn bước 5 (rà soát 28/12/2026) | e2e. KTT1 lưu K, sau đó lưu K2. KTT2 lưu K với phiên bản cũ | Câu báo nêu giờ KTT1 lưu K, không phải giờ lưu K2 | PASS |  |
| E72 | QT-88 3b (rà soát 28/12/2026) | e2e. P có đề nghị chờ. TGĐ1 lưu N với đúng phiên bản | 200, đề nghị vẫn chờ (hành vi cũ giữ nguyên) | PASS |  |
| E73 | MSG-CHUNG-02 (rà soát 28/12/2026) | Trình duyệt, giao diện tiếng Anh, lặp H85 | Câu tiếng Anh đủ tên tham số, họ tên, vai trò, giờ | PASS | artifacts/E73-buoc-1-cau-bao-tieng-anh.png |
| E74 | Lựa chọn bước 3, 4 (rà soát 28/12/2026) | Test frontend. Năm 2027 chưa áp dụng, KTT2 mở Sửa K. KTT1 bấm Áp dụng cho năm, danh sách của KTT2 tải lại. KTT2 bấm Lưu | Không gửi lệnh ghi; hộp còn mở, hiện "Năm này đã áp dụng lựa chọn chính sách. Hãy tải lại trang để xem bản mới nhất" | PASS |  |
| E75 | Lựa chọn bước 3, 5 (rà soát 28/12/2026) | e2e. KTT1 áp dụng năm 2027, chưa ai sửa K. KTT2 lưu K với một phiên bản cũ hơn | Bị từ chối 02, nêu KTT1 là người áp dụng năm | PASS |  |
| E76 | QT-82 e, đồng thời (rà soát 28/12/2026) | e2e. P có đề nghị chờ, X vừa Tắt. TGĐ1 xác nhận đề nghị cùng lúc KTT2 lưu ngay P với phiên bản đọc trước đó; lặp 8 lượt, lệch giờ gửi dần, lượt đầu P chưa có dòng | Xác nhận: 200. KTT2: 409, `APPROVAL_TARGET_LOCKED` hoặc bị từ chối 02 tùy lệnh nào tới trước, không bao giờ 200. Giá trị cuối là của đề nghị, nhật ký thêm đúng một dòng do TGĐ1 ghi, khớp giá trị cuối | PASS |  |
| E77 | V13 (rà soát 28/12/2026) | e2e. KTT đọc lúc X Bật; TGĐ đổi X sang Tắt; KTT gửi P kèm lý do, tệp, phiên bản cũ của X | 409, câu 02 của X nêu TGĐ; giá trị P không đổi, không có đề nghị, không dòng nhật ký, không thông báo, tệp chưa bị gắn | PASS (test tự động và Chrome, 28/12/2026) | artifacts/E77-buoc-3-tu-choi-khong-tao-de-nghi.png |
| E78 | V13 (rà soát 28/12/2026) | e2e. KTT đọc lúc X Tắt; TGĐ đổi X sang Bật; KTT lưu P kèm lý do và phiên bản cũ của X | 409, câu 02 của X; không có đề nghị, giá trị không đổi | PASS (test tự động và Chrome, 28/12/2026) | artifacts/E78-buoc-3-tu-choi-giu-phan-da-go.png |
| E79 | V13, đồng thời (rà soát 28/12/2026) | e2e. X Bật. Gửi cùng lúc: TGĐ đổi X sang Tắt, KTT gửi đề nghị P với phiên bản X lúc đọc | Hoặc đề nghị được tạo trước rồi X đổi (đề nghị vẫn chờ, Lựa chọn TGĐ 3b), hoặc KTT bị từ chối bằng câu 02 của X; không bao giờ P đổi giá trị ngay | PASS (test tự động, 28/12/2026) |  |
| E80 | Tham số 4a (rà soát 28/12/2026) | Test frontend. Yêu cầu Đổi tham số ở Chờ xác nhận, Đã xác nhận, Đã rút | Không có câu 4a | PASS (test tự động, 28/12/2026) |  |
| E81 | Tham số 4a (rà soát 28/12/2026) | Test frontend. Yêu cầu Ngừng dùng nguồn tiền bị từ chối | Không có câu 4a | PASS (test tự động, 28/12/2026) |  |
| E82 | 2.3 dòng 9 (rà soát 28/12/2026) | Test frontend. Hộp Sửa tham số, lý do đúng 1.000 ký tự | Lưu được | PASS (test tự động, 28/12/2026) |  |
| E83 | 2.3 dòng 9 (rà soát 28/12/2026) | Test frontend. Hộp lựa chọn chính sách, lý do đúng 1.000 ký tự | Lưu được | PASS (test tự động, 28/12/2026) |  |
| E84 | V13 (rà soát 28/12/2026) | Test frontend. KTT mở Sửa tham số lúc X Tắt (hộp có ô Lý do); danh sách tải lại với X Bật khi hộp đang mở | Hộp giữ nguyên dạng có ô Lý do; bấm Lưu thì gửi phiên bản X lúc mở | PASS (test tự động, 28/12/2026) |  |
| E85 | V13 (rà soát 28/12/2026) | Test frontend. Máy chủ trả câu 02 của X ở hộp Sửa tham số và ở hộp gửi | Câu hiện trong hộp đang mở, hộp không đóng, không có toast "Đã gửi" hay "Đã đổi" | PASS (test tự động, 28/12/2026) |  |
| E86 | 2.3 dòng 9, MSG-CHUNG-20 (rà soát 28/12/2026) | Test frontend. Hộp Sửa tham số, dán lý do 1.001 ký tự, rồi gõ thêm | Ô giữ 1.000 ký tự đầu, dưới ô có câu "phần thừa đã bị cắt"; gõ thêm không vào | PASS (test tự động, 28/12/2026) | artifacts/E86-buoc-2-dan-ly-do-qua-dai.png |
| E87 | 2.3 dòng 9, MSG-CHUNG-20 (rà soát 28/12/2026) | Test frontend. Hộp lựa chọn chính sách, như E86 | Như E86 | PASS (test tự động, 28/12/2026) |  |
| E88 | V13, MSG-CHUNG-03 (rà soát 28/12/2026) | Unit. Chính người lưu tham số đã đổi X sau lúc đọc | Từ chối bằng câu 03 của X | PASS (test tự động, 28/12/2026) |  |
| E89 | V13, Tham số 3b (rà soát 28/12/2026) | Unit. Tham số đang có đề nghị chờ và X đã đổi | Báo đề nghị đang chờ trước, không báo X đổi | PASS (test tự động, 28/12/2026) |  |
| E90 | 2.3 dòng 9 (rà soát 28/12/2026) | e2e. X Tắt, gửi thẳng lệnh đổi P với lý do 1.000 ký tự | 200, giá trị đổi | PASS (test tự động, 28/12/2026) |  |
| E91 | 2.3 dòng 9 (rà soát 28/12/2026) | e2e. Gửi thẳng lệnh sửa lựa chọn chính sách với lý do 1.000 ký tự | 200 | PASS (test tự động, 28/12/2026) |  |
| R66 | QT-11 c, QT-63 f (TASK-1247 phần 2) | API: bỏ Khóa ghi sổ tài khoản dùng chung 136, gửi id quy chế của MD, kèm mật khẩu đúng | Không lưu, 136 vẫn khóa, không gửi tin; câu của mã lỗi: "Quy chế này không làm căn cứ được cho tài khoản. Hãy chọn quy chế của pháp nhân sở hữu tài khoản, của Hoàn Long với tài khoản dùng chung" (ô chọn chỉ liệt kê quy chế hợp lệ nên chữ kiểm ở unit test frontend) | PASS |  |
| R67 | Quy chế 3a, MSG-CHUNG-24 (TASK-1247 phần 2) | Dựng: HL đã có quy chế 01/2027/QC-HL. KTT thêm quy chế cùng số văn bản ở HL, bấm Lưu | Không lưu, biểu mẫu giữ dữ liệu; dưới ô Số văn bản ghi "Số văn bản 01/2027/QC-HL đã có ở Hoàn Long. Hãy nhập số văn bản khác" | PASS | artifacts/R67-buoc-1-trung-so-van-ban.png |
| R68 | Quy chế 3b, QT-34 b (TASK-1247 phần 2) | Dựng: quy chế 01/2027/QC-HL là căn cứ bỏ khóa của ba tài khoản 136, 1361, 336, không lựa chọn nào dẫn chiếu. KTT bấm Xóa, rồi Xóa ở hộp hỏi | Không xóa; hiện "Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 2 tài khoản khác nên không xóa được. Hãy giữ quy chế này" | PASS | artifacts/R68-buoc-1-ba-tai-khoan.png |
| R69 | Bảng 4.7b, MSG-CHUNG-21 (TASK-1247 phần 2) | API: gửi thẳng lệnh sửa lựa chọn dòng 2 với giá trị 501 ký tự | Không lưu; câu của mã lỗi: "Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự. Hãy rút gọn"; gửi đúng 500 ký tự thì qua bước kiểm độ dài | PASS |  |
| R70 | FIN-01 mục 6 dòng 17, MSG-CHUNG-35 (TASK-1247 phần 2) | Dựng: DevTools chặn request tới đường dẫn tải tệp của quy chế (`…/attachments/upload`). KTT thêm quy chế đủ trường, chọn tệp văn bản đã ký, bấm Lưu; rồi bấm Tải lại | Không lưu; dưới ô Tệp văn bản đã ký hiện "Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại" và nút "Tải lại"; bấm thì ô tệp về trống và mở hộp chọn tệp, không tự gửi lại tệp; các ô khác giữ dữ liệu | PASS | artifacts/R70-buoc-1-tai-tep-mat-ket-noi.png, artifacts/R70-buoc-2-o-tep-trong.png |
| R71 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. Gửi lệnh lưu P, lưu N, lưu K không có `expectedUpdatedAt` (như bản frontend cũ còn mở) | 400 cả ba; không lưu, không nhật ký, không đề nghị | PASS |  |
| R72 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. Như R71 trên luồng gửi duyệt (X Bật) | 400; không có đề nghị | PASS |  |
| R73 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. Lưu K với `expectedUpdatedAt` null | 400 | PASS |  |
| R74 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e và test DTO. `expectedUpdatedAt` là `2026-W52-1`, số, chuỗi rỗng | 400, trường bị nêu là `expectedUpdatedAt` | PASS |  |
| R75 | 2.3 dòng 6 (rà soát 28/12/2026) | e2e. P chưa có dòng, gửi một `expectedUpdatedAt` có giá trị | 400; không lưu | PASS |  |
| R76 | QT-63 (rà soát 28/12/2026) | e2e. Người không có ô Đổi chính sách lưu P và K với phiên bản cũ; người không phải Tổng giám đốc lưu N với phiên bản cũ | 403 như trước (`CEO_OPTION_NOT_CEO` cho N); câu trả lời không nêu ai đã đổi | PASS |  |
| R77 | Tham số 3a (rà soát 28/12/2026) | e2e. Lưu P với giá trị ngoài khoảng và phiên bản cũ | `CONTROL_VALUE_OUT_OF_RANGE` như trước | PASS |  |
| R78 | Lựa chọn 5b (rà soát 28/12/2026) | e2e. Năm 2027 đã có bút toán ghi sổ; lưu K với phiên bản cũ | `POLICY_YEAR_LOCKED` như trước | PASS |  |
| R79 | UC 4.7 (rà soát 28/12/2026) | e2e. Chạy lại toàn bộ control-settings.e2e-spec, accounting-policies.e2e-spec, accounting-policies-lock.e2e-spec sau khi các lệnh ghi kèm phiên bản | Mọi case cũ còn đạt | PASS |  |
| R80 | MSG-CHUNG-16 (rà soát 28/12/2026) | Quy chế kế toán: gõ Ngày ban hành 31/06/2027, lần khác Áp dụng từ 31/06/2027, Lưu | Bị từ chối, đúng tên ô; không phải câu "Chưa nhập" | PASS |  |
| R81 | QT-83 c, V3 (rà soát 28/12/2026) | Test frontend. KTT bấm Rút đề nghị, máy chủ trả `APPROVAL_WITHDRAW_DECIDED` | Hiện câu QT-83 c; dòng P được đọc lại (hết nút Rút) | PASS (test tự động, 28/12/2026) | artifacts/R81-buoc-2-rut-khi-da-quyet.png |
| R82 | QT-83 c (rà soát 28/12/2026) | e2e. KTT gửi đề nghị P, TGĐ xác nhận, KTT gọi rút; lần khác TGĐ từ chối rồi KTT gọi rút | 409 `APPROVAL_WITHDRAW_DECIDED` cả hai lần; trạng thái đề nghị không đổi | PASS (test tự động, 28/12/2026) |  |
| R83 | V3 (rà soát 28/12/2026) | Test frontend. Rút đề nghị, máy chủ trả `APPROVAL_ALREADY_HANDLED` (đã rút ở thẻ khác); lần khác mất kết nối | Hiện câu của từng lỗi, không im lặng; dòng P được đọc lại | PASS (test tự động, 28/12/2026) |  |
| R84 | QT-16.2 a, V5 (rà soát 28/12/2026) | Test frontend. MD ngừng hoạt động, KTT xem P không có đề nghị | Không có nút Sửa | PASS (test tự động, 28/12/2026) |  |
| R85 | QT-16.2 a, T5 (rà soát 28/12/2026) | Test frontend. MD ngừng hoạt động, KTT xem P đang chờ | Không có nút Sửa tắt, không có nút Rút | PASS (test tự động, 28/12/2026) |  |
| R86 | 4a (rà soát 28/12/2026) | Test frontend. XEM ở MD ngừng hoạt động, P đang chờ | Không có nút nào | PASS (test tự động, 28/12/2026) |  |
| R87 | 4a (rà soát 28/12/2026) | Test frontend. Người có ô Sửa nhưng không có ô Đổi chính sách, P không chờ | Không có nút Sửa (không đổi) | PASS (test tự động, 28/12/2026) |  |
| R88 | QT-16.2 a, V5 (rà soát 28/12/2026) | Test frontend. MD ngừng hoạt động, TGĐ của MD xem nhóm lựa chọn của TGĐ | Không có nút Sửa; không có câu 2a | PASS (test tự động, 28/12/2026) |  |
| R89 | QT-16.2 a (rà soát 28/12/2026) | Test frontend. MD ngừng hoạt động, KTT xem nhóm lựa chọn của TGĐ | Không có nút Sửa; câu 2a vẫn hiện | PASS (test tự động, 28/12/2026) |  |
| R90 | Lựa chọn TGĐ 2a (rà soát 28/12/2026) | Test frontend. HL hoạt động, người chỉ Xem | Nút Sửa tắt kèm câu 2a (không đổi) | PASS (test tự động, 28/12/2026) |  |
| R91 | QT-83 c2, V4 (rà soát 28/12/2026) | Test frontend. MD ngừng hoạt động, người gửi xem P đang chờ | Không có nút Rút đề nghị | PASS (test tự động, 28/12/2026) |  |
| R92 | Tham số 4c (rà soát 28/12/2026) | Test frontend. HL hoạt động, người không gửi xem P đang chờ | Không có nút Rút (không đổi) | PASS (test tự động, 28/12/2026) |  |
| R93 | QT-16.2 a (rà soát 28/12/2026) | e2e. MD ngừng hoạt động, KTT gọi thẳng lệnh đổi P | 403 `COMPANY_INACTIVE`; không lưu, không dòng nhật ký | PASS (test tự động, 28/12/2026) |  |
| R94 | QT-16.2 a (rà soát 28/12/2026) | e2e. MD ngừng hoạt động, TGĐ gọi thẳng lệnh đổi X | 403 `COMPANY_INACTIVE`; X không đổi | PASS (test tự động, 28/12/2026) |  |
| R95 | QT-83 c2 (rà soát 28/12/2026) | e2e. Đề nghị P của MD đang chờ, MD ngừng hoạt động, người gửi gọi rút | Bị từ chối, đề nghị vẫn Chờ xác nhận | PASS (test tự động, 28/12/2026) |  |
| R96 | 2.3 dòng 9, V27 (rà soát 28/12/2026) | Test frontend. Hộp Sửa tham số, lý do 1.001 ký tự lọt qua giới hạn của ô (đặt thẳng giá trị), bấm Lưu | Không gửi lệnh; dưới ô là câu của 2.3 dòng 9, không phải câu chung của biểu mẫu | PASS (test tự động, 28/12/2026) |  |
| R97 | 2.3 dòng 9 (rà soát 28/12/2026) | Test frontend. Hộp lựa chọn chính sách, lý do 1.001 ký tự lọt qua giới hạn của ô | Như R96 | PASS (test tự động, 28/12/2026) |  |
| R98 | MSG-CHUNG-08, V5 (rà soát 28/12/2026) | Test frontend. Máy chủ trả `COMPANY_INACTIVE` cho: Lưu tham số, Gửi ở hộp gửi, Lưu lựa chọn TGĐ, Lưu quy chế, Lưu lựa chọn chính sách, Áp dụng cho năm, Xóa quy chế | Mỗi nơi hiện câu 08 có tên pháp nhân, không còn câu cũ của common | PASS (test tự động, 28/12/2026) |  |
| R99 | V13 (rà soát 28/12/2026) | e2e. Lệnh đổi tham số thiếu phiên bản của X | 400, không lưu | PASS (test tự động, 28/12/2026) |  |
| R100 | 2.3 dòng 9, MSG-CHUNG-21 (rà soát 28/12/2026) | e2e. X Tắt, gửi thẳng lệnh đổi P với lý do 1.001 ký tự | 400 `CONTROL_REASON_TOO_LONG`; giá trị, nhật ký, đề nghị không đổi | PASS (test tự động, 28/12/2026) |  |
| R101 | FIN-21 4.9 bước 2 (rà soát 28/12/2026) | e2e. X Bật, gửi thẳng lý do 501 và 1.001 ký tự | 400 `APPROVAL_REASON_TOO_LONG` (giới hạn 500 giữ nguyên); không đổi gì | PASS (test tự động, 28/12/2026) |  |
| R102 | 2.3 dòng 9, MSG-CHUNG-21 (rà soát 28/12/2026) | e2e. Gửi thẳng lý do 1.001 ký tự ở lệnh sửa lựa chọn chính sách và ở Áp dụng cho năm | 400, `POLICY_REASON_TOO_LONG` ở ô `reason`; lựa chọn, nhật ký không đổi | PASS (test tự động, 28/12/2026) |  |
| R103 | 2.3 dòng 9, MSG-CHUNG-21 (rà soát 28/12/2026) | Test frontend. Máy chủ trả `CONTROL_REASON_TOO_LONG` cho hộp Sửa tham số | Dưới ô Lý do là "Lý do tối đa 1.000 ký tự. Hãy rút gọn", chỉ một câu báo | PASS (test tự động, 28/12/2026) |  |
| R104 | 2.3 dòng 9, MSG-CHUNG-21 (rà soát 28/12/2026) | Test frontend. Máy chủ trả `POLICY_REASON_TOO_LONG` ở ô `reason` cho hộp lựa chọn chính sách | Như R103 | PASS (test tự động, 28/12/2026) |  |
| E92 | Xóa muộn (biểu mẫu báo đủ lỗi 28/12/2026) | Quy chế: Xóa A khi máy chủ chậm, Esc, rồi mở hộp Xóa B; lần khác mở Thêm quy chế và gõ. Cách kiểm: Test (`fin02-late-saves.test.tsx`) | Câu báo nêu đúng A; hộp Xóa B hoặc biểu mẫu Thêm còn nguyên | PASS |  |
| R113 | Xóa muộn (biểu mẫu báo đủ lỗi 28/12/2026) | Như E92 nhưng lần xóa A bị từ chối. Cách kiểm: Test (`fin02-late-saves.test.tsx`) | Hộp Xóa B không hiện lỗi của A | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-buoc-1-quy-che-mac-dinh.png: thẻ Quy chế hạch toán ở trạng thái mặc định, rỗng, của Mindra.
- artifacts/man-hinh-buoc-2-lua-chon-chinh-sach.png: thẻ Lựa chọn chính sách toàn trang, gồm ba nhóm Lựa chọn, Tham số kiểm soát, Lựa chọn của Tổng giám đốc.
- artifacts/vai-tro-quan-ly-the-quy-che.png: Quản lý (chỉ Xem) ở thẻ Quy chế: không có nút Thêm quy chế, Sửa, Xóa.
- artifacts/vai-tro-quan-ly-the-lua-chon.png: Quản lý ở thẻ Lựa chọn: không có nút Áp dụng, Sửa; nút Sửa của lựa chọn Tổng giám đốc bị tắt.
- artifacts/vai-tro-tong-giam-doc-the-lua-chon.png: Tổng giám đốc HL ở thẻ Lựa chọn: nút Sửa của hai lựa chọn Tổng giám đốc bật.

## Ghi chú kết quả

- Biểu mẫu báo đủ lỗi 28/12/2026 (đặc tả FIN-02 mục 2.3 dòng 7, 8; FIN-01 mục 6 dòng 8, 17, 19 c, 19 g): kiểm bằng test. Mã lỗi trong báo cáo rà soát 28/12/2026: V2 hộp tự đọc trước khi mở, V9 danh sách chọn đọc lỗi, V20 một lần Lưu hiện mọi ô sai, V21 và T17 ô có độ dài tối đa.
- Sửa lỗi rà soát 28/12/2026 (V12; H66, E56): H66 chạy với giá trị 18 và 17 thay cho 15. Trên trình duyệt: Chromium với backend và Postgres thật, không tải lại trang giữa các bước. "Trong 60 giây": màn đích vừa được xem chưa tới 60 giây (ô chọn của bút toán: 5 phút), là điều kiện để lỗi lộ ra. Ảnh `truoc-*` là bản chưa sửa.
- R41: BYPASS. Đặc tả fb1f16c (Tham số 3a) ghi "Chưa nhập Lý do. Hãy nhập Lý do", thay câu "Chưa nhập lý do. Hãy nhập lý do đổi tham số"; thay bằng R63. Kết quả PASS ngày 18/12/2026 là theo chữ cũ.
- R42: BYPASS. Như R41 với câu của hộp gửi ("Chưa nhập lý do. Hãy nhập lý do rồi gửi"); thay bằng R64. Hộp gửi đã ghi chữ mới từ trước, TASK-1247 không sửa code cho case này.
- H53: BYPASS. BA trả lời issue #30 (chọn B) và đặc tả 4ff10ef (Bảng 3.1 dòng 10): tin không ghi số văn bản quy chế; hộp mật khẩu có câu riêng của việc bỏ khóa ghi sổ; đặc tả cũng thôi dùng 4132. Thay bằng H65. Kết quả PASS 18/12/2026 là theo phương án A.
- Case cũ chạy lại theo đặc tả 4ff10ef: H02, H07, H10, H11, E05, R01, R09, R28, R60.
- Case giữ dữ liệu đang nhập 28/12/2026 (H67, E57, E58, E59): chạy 28/12/2026 trên nhánh sửa lỗi, backend và frontend cục bộ, Chrome thật mở bằng `pw`; case "(test)" chạy bằng `pnpm test:ci`, 4881 test qua. Dữ liệu: pháp nhân Hoàn Long (HL) và Mindra (MD) với dữ liệu nạp sẵn của develop, năm 2027 đã mở; Kế toán trưởng (KTT) có đủ quyền FIN-02, Tổng giám đốc (TGĐ) của HL.
- Cách ghi của các case này: C4 là lỗi đọc lại không được thay màn hình đang có dữ liệu; C5 là Hủy, Esc hỏi lại khi biểu mẫu đã nhập; C6 là rời biểu mẫu đã nhập bằng menu, đường dẫn, Back, Forward thì hỏi; dòng 7, 8 là mục 2.3 của FIN-02; dòng 17, 19 là mục 6 của FIN-01. "(trình duyệt)" bắt buộc chạy trên Chrome thật bằng `pw` ở `/release` và có ảnh; "(test)" chạy bằng test của frontend, không có ảnh. "Đọc lại lỗi" là chặn yêu cầu GET của danh sách đang mở (trả 500, hoặc ngắt mạng) rồi chuyển sang cửa sổ khác quá 60 giây và quay lại. "Đã nhập" là đã đổi ít nhất một ô so với lúc mở.
- Tệp test của các case này, trong `finny_fe/src`: `fin02-leave.test.tsx` (E57, E58, E59); `router.leave.test.tsx` (E59).
- Rà soát 28/12/2026, hai người cùng sửa tham số, lựa chọn (H68 đến H89, E60 đến E76, R71 đến R79):
  - Bảy case Trình duyệt chạy trên Chrome với máy chủ, Postgres và Redis thật, ba người đăng nhập ở ba profile riêng.
  - H85: người lưu trước chỉ giữ một vai trò thì câu nêu vai trò; người lưu trước giữ hai vai trò (Kế toán và Kế toán trưởng) thì câu bỏ phần vai trò, đúng cách các danh mục khác đang làm (`change-actor.ts`).
  - H87: bước Tổng giám đốc xác nhận gọi qua API, hai bước còn lại làm trên màn hình.
  - H88: trên trình duyệt chỉ chạy hai thẻ của một Tổng giám đốc; hai Tổng giám đốc cùng sửa kiểm bằng e2e.
  - Đặc tả chưa nói, đang làm: sau khi Tổng giám đốc xác nhận một đề nghị, câu báo nêu người xác nhận và giờ xác nhận (H74); ba loại bản ghi gọi là "Tham số ...", "Lựa chọn của Tổng giám đốc ...", "Lựa chọn chính sách ... năm ..." (H81); "hồ sơ" ở mục 2.3 dòng 6 hiểu là dòng hồ sơ bắt buộc của hạng mục chi phí (US-06 H35).
- Rà soát 28/12/2026, ô ngày không hợp lệ (R80):
  - Chỉ có test tự động, không có ảnh.
- Rà soát 28/12/2026, tham số kiểm soát và xác nhận của Tổng giám đốc (H90 đến H100, E77 đến E91, R81 đến R104):
  - Test: `finny_fe/src/pages/accounting-policies-controls.test.tsx`, `accounting-policies-page.test.tsx`, `accounting-policies-versions.test.tsx`, `ceo-approvals-page.test.tsx`; `finny_be/test/control-settings.e2e-spec.ts`, `control-settings-versions.e2e-spec.ts`, `accounting-policies.e2e-spec.ts`; `finny_be/src/modules/control-settings/control-settings.service.spec.ts`.
  - Chrome với máy chủ và Postgres thật (PR A): H96 (bấm Mở bản ghi đích ở yêu cầu, tới đúng thẻ Lựa chọn chính sách), H97, E86 (dán 1.200 ký tự, ô giữ 1.000), H100, R81 (Tổng giám đốc từ chối rồi Kế toán trưởng bấm Rút trên bản cũ).
  - H100: đổi trạng thái pháp nhân thẳng trong database, tải lại trang rồi mới kiểm.
  - Hai phiên Chrome ở Hoàn Long, máy chủ và Postgres thật (PR B): Kế toán trưởng mở hộp Sửa tham số Hạn điền ngày phát hành báo cáo tài chính năm, Tổng giám đốc đổi lựa chọn.
  - E78: hộp mở lúc Tắt, Tổng giám đốc đổi sang Bật, danh sách tải lại sau hộp. Lưu bị từ chối, câu báo nêu lựa chọn, người đổi, giờ; giá trị và lý do đã gõ còn nguyên. Hai bước trước có ảnh artifacts/E78-buoc-1-mo-hop-luc-tat.png, artifacts/E78-buoc-2-tong-giam-doc-doi-sang-bat.png.
  - E77: hộp gửi mở lúc Bật, Tổng giám đốc đổi sang Tắt. Gửi bị từ chối bằng cùng câu; tham số vẫn 90 ngày, không có đề nghị mới (đọc database). Lần chạy này không kèm tệp; phần tệp chỉ kiểm bằng e2e. Hai bước trước có ảnh artifacts/E77-buoc-1-hop-gui-luc-bat.png, artifacts/E77-buoc-2-tong-giam-doc-doi-sang-tat.png.
  - Các case còn lại chỉ có test tự động.
  - Đặc tả chưa nói, đang trình chủ dự án: lựa chọn xác nhận đổi khi hộp Sửa tham số đang mở thì từ chối và báo MSG-CHUNG-02 của lựa chọn đó (E77, E78); câu "Giá trị cũ vẫn giữ nguyên" hiện ở chi tiết yêu cầu bị từ chối, mọi người xem được yêu cầu đều thấy (H97); pháp nhân ngừng hoạt động thì ẩn nút Sửa của lựa chọn Tổng giám đốc với mọi người (R88, R89). Trả lời khác thì sửa code và case.
  - Chưa làm, có dòng ở "Việc để lại" của [index.md](../index.md): Mở bản ghi đích của yêu cầu thuộc pháp nhân khác pháp nhân đang làm việc mở màn của pháp nhân đang làm việc, nên tham số hiện là của pháp nhân khác và nguồn tiền không tìm thấy; Mở bản ghi đích của kỳ kế toán chỉ mở danh sách năm; rút đề nghị ở màn tham số và nguồn tiền không hỏi lại; dòng nhật ký lúc Tổng giám đốc xác nhận đổi tham số không có lý do.
  - Giới hạn giữ nguyên: hộp gửi Tổng giám đốc tối đa 500 ký tự (FIN-21 4.9 bước 2); MSG-CHUNG-10 không áp cho tham số, lựa chọn của Tổng giám đốc và lựa chọn chính sách vì không có thao tác xóa.
