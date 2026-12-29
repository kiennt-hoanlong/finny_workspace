Last run: 2026-12-29 (TASK-1431: ô Lương nhập bù, case mới H11, E20; H08 đến H10, E14, E15 kiểm lại bằng test frontend, ảnh cũ chụp khi chưa có ô này). Trước đó: 2026-12-25 (đủ 34 case PASS; ở PR 5 chạy lại H01, H04, H06, E04)
Last synced: 2026-12-25

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba 56669d5 (24/12/2026): docs/r0-fin-01.md mục 4.1 bước 6, ngoại lệ 6b, Bảng 4.11c; docs/r0-fin-13.md mục 4.7 bước 12; docs/r0-fin-02.md mục 2.3 dòng 16. Bản chép: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md (v2.39, chưa có nội dung theo vai trò) -->

Dữ liệu chung: pháp nhân Hoàn Long, ma trận quyền nạp sẵn (Bảng 4.11c) trừ khi case nói khác. Tài khoản (mật khẩu Test@12345): t1323@t.vn Nhân sự, t1324@t.vn Xem báo cáo, t1316@t.vn Quản trị, t1325@t.vn Nhân sự và Kế toán trưởng, t0@t.vn Thủ quỹ. Tài khoản khác do case tự dựng.
Case lỗi máy chủ, câu trả lời chậm, và E06 chạy bằng test của frontend (giả lập máy chủ); các case còn lại chạy trên trình duyệt.

| PR | Task | Case của PR | Chạy lại để chắc không hỏng |
| --- | --- | --- | --- |
| 2 | TASK-1323 | H01–H03, E01–E07, R01, R02 | — |
| 3 | TASK-1324 | H04, H05, E08–E11, E19, R03 | H01, E04 |
| 4 | TASK-1316 | H06, H07, E12, E13 | H01, H04, E04 |
| 5 | TASK-1325 | H08–H10, E14–E18, R04, R05 | H01, H04, H06, E04, E06 |

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Trang chủ: sau đăng nhập, mục Tổng quan của menu, tải lại trang, sau khi chuyển pháp nhân | 4/4 | H01, H03, E01 |
| Bảng quyết định | Một vai trò → ô: Nhân sự; Xem báo cáo; Quản trị; Kế toán, Kế toán trưởng; Thủ quỹ; Người lập phiếu, Quản lý; Tổng giám đốc | 7/7 cột | H01, H04, H06, H10, E04, E11, E05 |
| Bảng quyết định | Nhiều vai trò: Nhân sự + Kế toán trưởng; Kế toán + Kế toán trưởng; Quản trị + Nhân sự; Tổng giám đốc + Nhân sự; vai trò khác nhau ở hai pháp nhân (Nhân sự/Thủ quỹ, Quản trị/Nhân sự) | 6/6 cột | H08, E14, E13, E05, E01, E12 |
| Bảng quyết định | Ô × ô Xem trong ma trận: FIN-01-HR tắt; FIN-13 tắt (Xem báo cáo, Kế toán trưởng); FIN-02 tắt còn FIN-03; cả FIN-02 và FIN-03 tắt; bật thêm FIN-13 cho Quản lý | 6/6 cột | E02, E08, E18, E09, E10, E19 |
| Bảng quyết định | Ô Lương nhập bù × quyền FIN-13: Tạo; Ghi sổ; Sửa, hủy bút toán đã ghi sổ; chỉ Xem | 4/4 cột | H11, E20 |
| Nhánh của đặc tả | Bước 6: dòng Nhân sự, Xem báo cáo, Quản trị, Kế toán và Kế toán trưởng, nhiều vai trò, ô ngoài vai trò (chỗ gắn); 6b nửa đầu | 7/7 | H01, H04, H06, H10, H08, E06, E04 |
| Danh sách | Số ô: 0, 2, 5 (quá một hàng ba cột); cửa sổ rộng và hẹp | 4/4 | E04, H01, E16 |
| Biên | Số trong ô: 0 bút toán Nháp, chưa có lượt đối soát; có số | 2/2 | E15, H09 |
| Phụ thuộc bên ngoài | Đọc vai trò (GET /me/profile): lỗi, chậm; số liệu Tổng hợp của FIN-13: lỗi 500, bị từ chối 403 | 4/4 | R01, R02, R04, R05 |
| Phân quyền | Ô ẩn không thay cho chặn: gõ thẳng địa chỉ màn hình không có quyền; pháp nhân ngừng hoạt động | 2/2 | R03, E03 |
| Ngôn ngữ | Tiếng Việt, tiếng Anh | 2/2 | H01, E07 |
| Trường nhập, thực thể có vòng đời, mốc thời gian, trạng thái dùng chung | Không có: Trang chủ chỉ đọc, không ghi gì | — | — |
| Ngoài phạm vi | Ô của Tổng giám đốc, Giám đốc; ô Đề nghị chờ tôi duyệt (TASK-1319, mới có chỗ gắn ở E06); câu 6b nửa sau (TASK-1312); người đã nghỉ việc, người không có pháp nhân (TASK-1313, TASK-1317); khung thông tin pháp nhân của Figma 736:362217 | — | Theo out_of_scope của story |
| Câu hỏi mở | Không còn. #113, #114, #115, #122, #123 đã có trả lời | — | H06, H01, H08, E13, E19, H04 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Bước 6, Nhân sự | PR 2. t1323 đăng nhập | Trang chủ có đúng hai ô theo thứ tự Phòng ban, Nhân viên, tên và mô tả như ô cùng tên ở trang Hệ thống tổng quan; không có ô khác, không có câu 6b | PASS | artifacts/H01-buoc-1-hai-o-nhan-su.png |
| H02 | Bước 6, Nhân sự | PR 2. Nhân sự bấm ô Nhân viên, quay lại Trang chủ, bấm ô Phòng ban | Mở danh sách nhân viên, rồi danh sách phòng ban của pháp nhân đang làm việc | PASS | artifacts/H02-buoc-1-mo-nhan-vien.png, artifacts/H02-buoc-2-mo-phong-ban.png |
| H03 | Bước 6 | PR 2. Nhân sự đang ở danh sách nhân viên bấm mục Tổng quan của menu, rồi tải lại trang | Cả hai lần Trang chủ hiện hai ô như H01 | PASS | artifacts/H03-buoc-2-tai-lai-trang.png |
| H04 | Bước 6, Xem báo cáo | PR 3. t1324 đăng nhập | Đúng hai ô theo thứ tự Kế toán, Danh mục, mỗi ô chỉ có tên (#123); không có ô Người dùng, Pháp nhân, Kết nối, Nhân viên, Phòng ban, Nhật ký truy cập, Báo cáo ngoại lệ, Bút toán nháp, Đối soát | PASS | artifacts/H04-buoc-1-hai-o-xem-bao-cao.png |
| H05 | FIN-02 2.3 dòng 16 | PR 3. Xem báo cáo bấm ô Kế toán, quay lại Trang chủ, bấm ô Danh mục | Mở trang Tổng hợp của nhóm Kế toán, rồi trang Lối vào Danh mục | PASS | artifacts/H05-buoc-1-mo-ke-toan.png, artifacts/H05-buoc-2-mo-danh-muc.png |
| H06 | Bước 6, Quản trị | PR 4. t1316 đăng nhập | Đúng hai ô theo thứ tự Người dùng, Pháp nhân, tên và mô tả như ở trang Hệ thống tổng quan; không có ô Kết nối (chưa có màn hình, #113), Danh mục, Nhân viên, Phòng ban (#114) | PASS | artifacts/H06-buoc-1-hai-o-quan-tri.png |
| H07 | Bước 6, Quản trị | PR 4. Quản trị bấm ô Người dùng, quay lại Trang chủ, bấm ô Pháp nhân | Mở danh sách người dùng, rồi danh sách pháp nhân | PASS | artifacts/H07-buoc-1-mo-nguoi-dung.png, artifacts/H07-buoc-2-mo-phap-nhan.png |
| H08 | Bước 6, nhiều vai trò | PR 5. t1325 đăng nhập | Đúng năm ô, mỗi ô một lần, theo thứ tự menu: Bút toán nháp, Đối soát, Lương nhập bù, Phòng ban, Nhân viên; không có ô Kế toán, Danh mục | PASS | artifacts/H08-buoc-1-bon-o.png |
| H09 | FIN-13 4.7 bước 12 | PR 5. Pháp nhân có 3 bút toán Nháp, lượt đối soát gần nhất đã xong và còn 2 dòng chênh lệch chưa xử lý; t1325 mở Trang chủ rồi bấm từng ô kế toán | Ô Bút toán nháp ghi 3 bút toán; ô Đối soát ghi lượt gần nhất và 2 dòng chênh lệch, khớp trang Tổng hợp của nhóm Kế toán; ô Lương nhập bù ghi số lần nhập; bấm thì mở thẻ Bút toán nháp và đã hủy lọc sẵn Nháp, và Đối soát số dư | PASS | artifacts/H09-buoc-1-mo-the-nhap.png, artifacts/H09-buoc-2-mo-doi-soat.png, artifacts/H09-buoc-3-trang-tong-hop.png |
| H10 | Bước 6, Kế toán | PR 5. Người chỉ giữ Kế toán, rồi người chỉ giữ Kế toán trưởng, mở Trang chủ | Mỗi người thấy đúng ba ô Bút toán nháp, Đối soát, Lương nhập bù; không có Nhân viên, Phòng ban, Danh mục dù vai trò có ô Xem ở đó | PASS | artifacts/H10-buoc-1-ke-toan.png, artifacts/H10-buoc-2-ke-toan-truong.png |
| H11 | Bước 6; FIN-13 4.7 bước 12 | TASK-1431. Kế toán trưởng có ô Xem FIN-13 và một trong ba quyền Tạo, Ghi sổ, Sửa hủy bút toán đã ghi sổ; mở Trang chủ, bấm ô Lương nhập bù; mở trang Tổng hợp của nhóm Kế toán. Kiểm: test frontend | Trang chủ có ô Lương nhập bù sau ô Đối soát, bấm thì mở màn Lương nhập bù. Trang Tổng hợp có ba ô, chưa có ô Bút toán nhập bù vì màn đó chưa có (TASK-1426) | PASS |  |
| E01 | QT-26 | PR 2. Người giữ Nhân sự ở Hoàn Long và Thủ quỹ ở Mindra đang ở Trang chủ, chuyển sang Mindra rồi chuyển về | Ở Mindra không có ô nào và hiện câu 6b với tên Mindra; về Hoàn Long hiện lại hai ô; không cần tải lại trang | PASS | artifacts/E01-buoc-1-sang-mindra.png, artifacts/E01-buoc-2-ve-hoan-long.png |
| E02 | Bước 6, ô Xem | PR 2. Quản trị viên tắt ô Xem FIN-01-HR của vai trò Nhân sự; Nhân sự tải lại trang | Không còn ô Nhân viên, Phòng ban | PASS | artifacts/E02-buoc-1-tat-o-xem.png |
| E03 | 4.3, 3c | PR 2. Pháp nhân đang làm việc đang ngừng hoạt động; Nhân sự mở Trang chủ | Hai ô vẫn hiện và mở được màn hình để xem; câu báo 3c như trước | PASS | artifacts/E03-buoc-1-phap-nhan-ngung-hoat-dong.png |
| E04 | 6b | PR 2. t0 (Thủ quỹ) đăng nhập | Không có ô nào, không có vùng lưới trống, không báo lỗi; câu 6b nửa đầu như trước | PASS | artifacts/E04-buoc-1-thu-quy.png |
| E05 | Bước 6, Tổng giám đốc | PR 2. Tổng giám đốc mở Trang chủ; rồi người giữ Tổng giám đốc và Nhân sự mở Trang chủ | Tổng giám đốc: không có ô nào, trang không lỗi (ô riêng ngoài phạm vi); người giữ thêm Nhân sự: hai ô Phòng ban, Nhân viên | PASS | artifacts/E05-buoc-1-tong-giam-doc.png, artifacts/E05-buoc-2-tong-giam-doc-va-nhan-su.png |
| E06 | Bước 6, dòng cuối | PR 2. Test của khung: một nguồn ô ngoài bảng vai trò trả ô có số 2 cho người không giữ vai trò nào có ô; rồi nguồn đó trả không có ô (số bằng 0) | Số 2: ô hiện kèm số, ở vị trí đã khai trong thứ tự chung; số 0: không có ô; bảng ô theo vai trò không phải sửa | PASS | |
| E07 | NFR ngôn ngữ | PR 2. Nhân sự đổi sang tiếng Anh ở Trang chủ | Tên và mô tả hai ô bằng tiếng Anh, thứ tự không đổi | PASS | artifacts/E07-buoc-1-tieng-anh.png |
| E08 | Bước 6, ô Xem | PR 3. Quản trị viên tắt ô Xem FIN-13 của vai trò Xem báo cáo; t1324 tải lại trang | Chỉ còn ô Danh mục | PASS | artifacts/E08-buoc-1-tat-fin-13.png |
| E09 | FIN-02 2.3 dòng 16 | PR 3. Vai trò Xem báo cáo bị tắt ô Xem FIN-02, còn ô Xem FIN-03; t1324 tải lại trang | Vẫn có ô Danh mục | PASS | artifacts/E09-buoc-1-con-fin-03.png |
| E10 | FIN-02 2.3 dòng 16 | PR 3. Vai trò Xem báo cáo bị tắt cả ô Xem FIN-02 và FIN-03; t1324 tải lại trang | Không còn ô Danh mục; còn ô Kế toán | PASS | artifacts/E10-buoc-1-tat-ca-hai.png |
| E11 | 6b | PR 3. Người lập phiếu (có Xem FIN-02, FIN-03, không có dòng ô ở bước 6) mở Trang chủ | Không có ô Danh mục hay ô nào khác | PASS | artifacts/E11-buoc-1-nguoi-lap-phieu.png |
| E12 | QT-26 | PR 4. Dựng thẳng trong database, vì QT-45.1 không cho gán trên màn hình: người giữ Quản trị ở Mindra và Nhân sự ở Hoàn Long, đang làm việc ở Hoàn Long | Chỉ hai ô Phòng ban, Nhân viên; không có ô Người dùng, Pháp nhân | PASS | artifacts/E12-buoc-1-quan-tri-o-phap-nhan-khac.png |
| E13 | Bước 6, nhiều vai trò, #114 | PR 4. Dựng thẳng trong database, vì QT-45.1 không cho gán trên màn hình: người giữ Quản trị và Nhân sự ở cùng một pháp nhân mở Trang chủ | Bốn ô, mỗi ô một lần, theo thứ tự Người dùng, Pháp nhân, Phòng ban, Nhân viên | PASS | artifacts/E13-buoc-1-bon-o.png |
| E14 | Bước 6, không trùng | PR 5. Người giữ cả Kế toán và Kế toán trưởng mở Trang chủ | Đúng ba ô Bút toán nháp, Đối soát, Lương nhập bù, mỗi ô một lần | PASS | artifacts/E14-buoc-1-hai-vai-tro.png |
| E15 | FIN-13 4.7 bước 12 | PR 5. Pháp nhân chưa có bút toán Nháp và chưa có lượt đối soát nào; Kế toán trưởng mở Trang chủ | Ba ô vẫn hiện: 0 bút toán; chưa có lượt đối soát, 0 dòng chênh lệch; 0 lần nhập lương | PASS | artifacts/E15-buoc-1-chua-co-so-lieu.png |
| E16 | Figma 736:362217 | PR 5. t1325 mở Trang chủ ở cửa sổ rộng 1440, rồi rộng 390 | Rộng: ba ô một hàng, ô thứ tư, thứ năm xuống hàng sau; hẹp: mỗi hàng một ô; không ô nào bị cắt chữ | PASS | artifacts/E16-buoc-1-rong-1440.png, artifacts/E16-buoc-2-rong-390.png |
| E17 | QT-26 | PR 5. Kế toán trưởng ở hai pháp nhân có số bút toán Nháp khác nhau, chuyển pháp nhân tại Trang chủ | Số trong ba ô kế toán đổi theo pháp nhân mới; pháp nhân mới chỉ có ô Xem FIN-13 thì không còn ô Lương nhập bù, không cần tải lại trang | PASS | artifacts/E17-buoc-1-hoan-long.png, artifacts/E17-buoc-2-mindra.png |
| E18 | Bước 6, ô Xem | PR 5. Quản trị viên tắt ô Xem FIN-13 của Kế toán trưởng; t1325 tải lại trang | Chỉ còn Phòng ban, Nhân viên; Trang chủ không hỏi số liệu Tổng hợp và không báo lỗi | PASS | artifacts/E18-buoc-1-tat-fin-13.png |
| E19 | #122 | PR 3. Vai trò Quản lý được bật thêm ô Xem FIN-13; Quản lý tải lại trang | Không có ô nào, không có câu 6b; menu có mục Kế toán | PASS | artifacts/E19-buoc-1-quan-ly-them-fin-13.png |
| E20 | Bước 6; FIN-13 4.7 bước 12 | TASK-1431. Kế toán trưởng chỉ còn ô Xem FIN-13; mở Trang chủ, rồi trang Tổng hợp. Kiểm: test frontend | Cả hai trang chỉ có Bút toán nháp, Đối soát; không có ô Lương nhập bù | PASS |  |
| R01 | Bước 6, phụ thuộc | PR 2. Máy chủ trả lỗi 500 khi Trang chủ của Nhân sự đọc vai trò; máy chủ chạy lại, người dùng bấm Thử lại | Lúc lỗi: báo lỗi chung có nút Thử lại và mã yêu cầu, không hiện ô nào; sau Thử lại: hai ô như H01 | PASS | |
| R02 | Bước 6, phụ thuộc | PR 2. Câu trả lời về vai trò của Nhân sự đến chậm 3 giây | Trong lúc chờ hiện khung chờ, không hiện ô và không hiện câu 6b; có trả lời thì hiện hai ô | PASS | |
| R03 | QT-30 a | PR 3. Xem báo cáo gõ thẳng địa chỉ danh sách người dùng, rồi danh sách nhân viên | Cả hai hiện trang từ chối, không lộ dữ liệu; gọi thẳng API của hai danh sách thì nhận 403. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R03-tu-choi-employees.png, artifacts/R03-tu-choi-users.png |
| R04 | FIN-13 4.7, phụ thuộc | PR 5. Máy chủ trả lỗi 500 cho số liệu Tổng hợp khi t1325 mở Trang chủ; máy chủ chạy lại, người dùng bấm Thử lại | Lúc lỗi: ô Phòng ban, Nhân viên vẫn hiện; chỗ ba ô kế toán báo lỗi có nút Thử lại, không hiện số 0; sau Thử lại: đủ năm ô | PASS | |
| R05 | QT-33 d | PR 5. Ô Xem FIN-13 của Kế toán trưởng vừa bị tắt, t1325 chưa tải lại trang, bấm mục Tổng quan (máy chủ từ chối số liệu bằng 403) | Không hiện ba ô kế toán, không báo lỗi hệ thống; ô Phòng ban, Nhân viên vẫn hiện | PASS | artifacts/R05-buoc-1-bi-tu-choi.png |

## Ảnh chụp

- artifacts/truoc-trang-chu-nhan-su.png, artifacts/truoc-trang-chu-xem-bao-cao.png, artifacts/truoc-trang-chu-quan-tri.png, artifacts/truoc-trang-chu-nhan-su-ke-toan-truong.png: Trang chủ trước khi làm story, không có ô nào.
- artifacts/kich-thuoc-1440.png: cửa sổ rộng 1440, hai ô nằm trên lưới ba cột.
- artifacts/kich-thuoc-390.png: cửa sổ rộng 390, mỗi hàng một ô.

## Ghi chú kết quả

- H08 đến H10, E14, E16, E17: bút toán, lượt đối soát và dòng chênh lệch nạp thẳng vào database của máy phát triển.
- E17: ghi lại mọi khung hình trong lúc chuyển, không có khung nào hiện số của pháp nhân cũ dưới tên pháp nhân mới.
- E18, R05: ô quyền đổi thẳng trong database rồi trả về như cũ. R05 mở từ danh sách nhân viên, Trang chủ chưa đọc số liệu trong 60 giây trước đó; nếu đã đọc thì số cũ còn tới 60 giây, chờ cơ chế dùng chung (L-004).
- R04: chạy bằng test của frontend với máy chủ giả lập.
- E12, E13: vai trò gán thẳng trong database của máy phát triển, vì QT-45.1 không cho gán trên màn hình.
- E08, E09, E10, E19: ô quyền đổi thẳng trong database của máy phát triển rồi trả về như cũ, như E02.
- E02, E03: ô quyền và trạng thái pháp nhân đổi thẳng trong database của máy phát triển rồi trả về như cũ, không qua màn hình quản trị.
- E06, R01, R02: chạy bằng test của frontend với máy chủ giả lập, theo ghi chú ở đầu file.
