Last run: 2026-12-28 (báo mọi ô sai cùng lúc: case mới E41, R71, R72). Trước đó: 2026-12-28 (biểu mẫu báo đủ lỗi 28/12/2026: case mới H36, H37, E42, E43, E44). Trước đó: 2026-12-28 (rà soát 28/12/2026: hai người cùng sửa một hạng mục, case mới H35). Trước đó: 2026-12-28 (sửa lỗi rà soát 28/12/2026: case mới H32, H33, H34, E34, E35). Trước đó: 2026-12-28 (sửa lỗi lẻ 28/12/2026: case mới H28, E31, H29, H30, H31, E32, E33, R64). Trước đó: 2026-12-24 (TASK-1247 phần 2: case mới E30, R61, R62, R63; chạy lại R24, R27, R39). Trước đó: 2026-12-23 (TASK-1247: case mới R60; chạy lại R44, R46). Trước đó: 2026-12-22 (chạy lại mọi case trên màn hình sau khi trang danh sách, trang chi tiết và biểu mẫu dựng lại theo Figma; case gửi thẳng và đồng thời giữ kết quả 2026-12-21, R57 và E24 chạy lại. Chiều 2026-12-22 chạy lại các case đổi theo đặc tả bản fe3109e: R04, H12, H13, H14, H17, E10, E12, E16, E20, R44, R46 và case mới H27, E25 đến E29, R59)
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng và case đồng thời) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 4.8, 4.9 (bản fe3109e); docs/product/release-0/fin-02/sequences.md#17-hạng-mục-chi-phí-thêm-kích-hoạt-ngừng-dùng; issue #41, #42 -->
<!-- TASK-1247 (23/12/2026): thêm R60; chữ đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản fb1f16c. Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247 -->
<!-- TASK-1247 phần 2 (24/12/2026): thêm E30, R61 đến R63; chữ đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản 4ff10ef (4.9 ngoại lệ 2a, Dùng lại 3a). Kế hoạch: ../US-03-loai-tien-va-nguon-tien/plan.md, mục TASK-1247, phần 2 -->
<!-- TASK-1392 (29/12/2026): thêm H38, E45, R73, R74, sửa câu của R60; nguồn: đặc tả v0.4.0, docs/r0-fin-02/08-them-sua-hang-muc-chi-phi.md, 09-kich-hoat-ngung-hang-muc.md; bảng thay đổi ở issue #79, dòng 34, 41, 42 -->
<!-- Rà soát 28/12/2026 (hai người cùng sửa một hạng mục): thêm H35. Nguồn: FIN-02 mục 2.3 dòng 6 bản BA 22596f2, UC 4.8 -->

Dữ liệu dựng sẵn: Kế toán trưởng `claude.test@mindra.vn` tại Hoàn Long (HL) và Mindra (MDR); nhóm VP "Văn phòng" (Quản lý, Đang dùng) có VP-THUE "Thuê văn phòng" (Đang dùng, đủ ba điều kiện, tài khoản gợi ý 6427) và VP-DIEN (Chưa kích hoạt); hạng mục nạp sẵn CP, CP-DUAN, NS, LUONG.
Vai trò thử quyền ở HL: Chỉ Xem; Xem + Tạo; Xem + Sửa; Xem + Xóa; Xem + Xuất dữ liệu (ô FIN-02 của ma trận quyền).

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Trang cây, trang chi tiết, biểu mẫu Thêm, Sửa, nút Xóa, Kích hoạt, Ngừng dùng, Dùng lại, Xuất ra Excel, mục ở trang Lối vào Danh mục, ngừng dùng và xóa tài khoản (1c), ô chọn hạng mục của bút toán FIN-13 | 12/12 | H01 đến H18, H20, H21 |
| Phân vùng | Mã: rỗng, chỉ khoảng trắng, hợp lệ, trùng, ký tự ngoài danh sách (dán), ký tự ngoài danh sách (gửi thẳng) | 6/6 | H03, R01, R02, R04, R05, R06 |
| Biên | Mã 30, 31 ký tự; Tên 255, 256 ký tự; Tên hồ sơ 255, 256 ký tự | 6/6 | E01, R07, E02, R08, E03, R09 |
| Phân vùng | Tên: rỗng, trùng nguyên văn, gần trùng (dấu, hoa thường, khoảng trắng thừa), gần trùng hạng mục Ngừng dùng, không trùng; sửa thành tên của hạng mục khác | 6/6 | R03, R10, R11, R12, H03, R13 |
| Phân vùng | Nhóm cha: trống (cấp 1), nhóm cấp 1, hạng mục cấp 2, nhóm Ngừng dùng | 4/4 | H02, H03, R14, R15 |
| Bảng quyết định | Tính chất × yếu tố × tài khoản gợi ý: Trực tiếp dịch vụ có/thiếu yếu tố, nhóm cấp 1 thiếu yếu tố; Bán hàng, Quản lý với 154, 632, tài khoản khác; Chi phí khác với 811, 8111, ngoài 811; tài khoản riêng công ty; để trống tài khoản | 10/10 cột | H04, R16, R59, R17, R18, H03, H05, E04, R19, R20, E05 |
| Phân vùng | Dòng hồ sơ: không có dòng, tên trống, hai dòng trùng tên, Cần có lúc khi không bắt buộc, Xóa dòng trên biểu mẫu chưa lưu | 5/5 | H03, R21, R22, E06, H06 |
| Biên | Thứ tự hiển thị: trống, 999, 1000 | 3/3 | R56, E24, R57 |
| Giao diện | Biểu mẫu so với Figma 743:106470; trang danh sách so với 1476:318473; trang chi tiết so với 673:155243; nút Thêm hồ sơ | 4/4 | H23, H24, H25, H26 |
| Giao diện | Bấm Hủy khi đã gõ dữ liệu | 1/1 | R58 |
| Bảng quyết định | Kích hoạt: cấp 1; cấp 2 được trừ đủ ba mục; thiếu căn cứ; thiếu điều kiện; thiếu hồ sơ bắt buộc (chỉ có hồ sơ không bắt buộc); thiếu hai mục; không được trừ có căn cứ và lý do, không hồ sơ; không được trừ thiếu lý do; nhóm cha Chưa kích hoạt | 9/9 cột | H09, H10, R23, R24, R25, R26, H11, R27, R28 |
| Bảng quyết định | Sửa hạng mục cấp 2 Đang dùng: bỏ căn cứ, bỏ điều kiện, bỏ dấu bắt buộc của hồ sơ bắt buộc cuối cùng, xóa hồ sơ bắt buộc cuối cùng còn hồ sơ bắt buộc khác; sửa hạng mục Chưa kích hoạt thành thiếu | 5/5 | R29, R30, R31, E07, E08 |
| Trạng thái × thao tác | Hạng mục: Chưa kích hoạt, Đang dùng, Ngừng dùng × Kích hoạt, Ngừng dùng, Dùng lại, Sửa, Xóa | 7/7 chuyển hoặc thao tác hợp lệ, 6/6 ô cấm | H07, H08, H09, H12, H13, H15, E09; R32, R33, R34, R35, R36, R37 |
| Bảng quyết định | Ngừng dùng nhóm: còn hạng mục Đang dùng; chỉ còn hạng mục Ngừng dùng hoặc Chưa kích hoạt. Dùng lại hạng mục: thiếu điều kiện; nhóm cha Ngừng dùng; đủ | 5/5 | R38, E10, R39, R40, H13 |
| Bảng quyết định | Xóa: chưa dùng; đã có trên bút toán; đã có trên nghiệp vụ mẫu; nhóm còn hạng mục; mục nạp sẵn CP, NS, LUONG; CP-DUAN; dòng được chọn sau khi xóa hạng mục, nhóm, nhóm cuối | 9/9 | H14, H27, E28, R41, R42, R43, R44, R45 |
| Mục nạp sẵn | CP-DUAN không sửa, không ngừng dùng, không xóa (nút và gửi thẳng); nhóm CP, NS và LUONG sửa được tên, không sửa mã; thêm hạng mục vào nhóm NS | 7/7 | H16, H17, R45, R46, R47, R48, E11 |
| Danh sách | Mặc định ẩn Ngừng dùng; lọc trạng thái, tính chất, được trừ; tìm không dấu giữ cấp trên; không khớp; lọc Chưa kích hoạt rỗng; sắp theo mã; bộ lọc đi theo trạng thái mới, từ cây và từ trang chi tiết | 9/9 | H01, H18, E12, E13, E14, E15, E16, E27, E29 |
| Biên | Xuất Excel: bộ lọc có dòng, bộ lọc rỗng, lập tệp lỗi | 3/3 | H19, E17, R49 |
| Phân quyền | Chỉ Xem; Tạo; Sửa; Xóa; Xuất dữ liệu; không có Xem FIN-02; gửi thẳng không có quyền; công ty ngừng hoạt động; x-company-id khác công ty làm việc | 9/9 cột | E18, H03, H07, H12, H19, R50, R51, R52, R53 |
| Đồng thời | Hai người thêm cùng tên gần trùng; hai người sửa cùng hạng mục; chính mình sửa ở thẻ khác; hạng mục bị người khác xóa khi đang sửa; kích hoạt hạng mục cấp 2 cùng lúc ngừng dùng nhóm cha; bấm Kích hoạt hai lần | 6/6 | E19, E20, E21, E22, E25, E26 |
| Phụ thuộc bên ngoài | Lập tệp Excel ở trình duyệt (lỗi): R49. Không có phụ thuộc ngoài trên đường ghi | 1/1 | R49 |
| Nhánh của biểu đồ | Thêm: 5a, 5b, 5b1, 5c, 5d, 5e, 5f, 5g, hợp lệ; Kích hoạt: nhóm cấp 1, 2a, 2b, đủ; Sửa: 1a, hợp lệ, opt báo cáo ngoại lệ; Ngừng dùng: 1a, được phép; Dùng lại: 3a, 3b, được; Xóa: 2a, 2b, xóa được | 21/22 nhánh | R01 đến R22, H09 đến H14, R23 đến R31, R38 đến R44, H21 |
| Phân quyền tài khoản (UC 4.2 1c) | Ngừng dùng tài khoản là tài khoản gợi ý của hạng mục Đang dùng, Chưa kích hoạt, Ngừng dùng; xóa tài khoản đó | 4/4 | R54, H20, E23, R55 |
| Mốc thời gian | không có | — | — |
| Ngoài phạm vi | Ngừng dùng 1b (số phiếu chưa ghi sổ), opt "còn phiếu chưa ghi sổ" của biểu đồ | — | Phiếu thuộc FIN-05, chưa có ở Release 0 (issue #38 quy ước 2) |
| Ngoài phạm vi | Dòng báo cáo ngoại lệ khi đổi tài khoản gợi ý, dấu được trừ, tính chất, yếu tố của hạng mục đã có bút toán | — | Báo cáo của FIN-21 chưa có; H21 chỉ kiểm nhật ký có đủ giá trị trước, sau |
| Ngoài phạm vi | Kiểm thêm FIN-05 của 4.8 (chọn hạng mục trên phiếu, điền sẵn theo đối tác, nhãn Thiếu tệp, nhãn Không được trừ trên dòng phiếu) | — | FIN-05 chưa có |
| Câu hỏi mở | không có | — | — |
| Câu chữ (TASK-1247) | Chữ đổi theo đặc tả fb1f16c: câu 2c của nhóm CP, NS ghi do Finny quản lý (TASK-1392 đổi lại, xem dòng dưới) | 1/1 câu | R60 |
| Câu chữ (TASK-1392) | "do Finny quản lý" thành "do hệ thống quản lý": sửa, xóa CP-DUAN; đổi mã, xóa nhóm CP, NS; ngừng dùng CP-DUAN | 3/3 câu | R60, R73, R74 |
| Danh sách (TASK-1392) | Nhóm CP đứng đầu cây khi có nhóm mã nhỏ hơn; dòng được chọn sau khi xóa nhóm đó | 2/2 | H38, E45 |
| Bảng quyết định (TASK-1247 phần 2) | Câu còn thiếu × Được trừ: Có và thiếu điều kiện (R24); Không và thiếu lý do; Không và thiếu cả căn cứ lẫn lý do; Dùng lại khi Không và thiếu lý do; khối Điều kiện kích hoạt của hạng mục không được trừ | 5/5 cột | R24, R61, R62, R63, E30 |
| Rà soát 28/12/2026 | Hai người cùng sửa một hạng mục, người trước chỉ đổi dòng hồ sơ bắt buộc | 1/1 | H35 |
| Rà soát 28/12/2026 | Dữ liệu cũ sau thao tác: nút Xóa của hạng mục sau khi ghi sổ bút toán dùng nó | 1/1 | H32 |
| Rà soát 28/12/2026 | Bộ lọc của cây sau khi sửa, thêm hồ sơ, dùng lại hạng mục (Đang dùng, Ngừng dùng) ở trang chi tiết và trên cây | 4/4 | H33, H34, E34, E35 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính, 4.8 bước 1 | Kế toán trưởng mở Danh mục, bấm mục Hạng mục chi phí | Cây hai cấp, nhóm sắp theo mã, hạng mục sắp theo mã trong nhóm; đủ cột mã, tên, tính chất, tài khoản gợi ý, được trừ, số hồ sơ, trạng thái; nhóm CP, NS hiện ở cây, CP-DUAN có nhãn Cố định, không có nút Sửa, Ngừng dùng, Xóa; không có dòng Ngừng dùng | PASS | artifacts/H01-buoc-1-cay-hang-muc.png |
| H02 | Chính, 4.8 bước 2 | Thêm nhóm: nhóm cha trống, mã KD, tên "Kinh doanh", tính chất Bán hàng, bấm Lưu | Lưu nhóm cấp 1 ở Chưa kích hoạt, câu báo Đã thêm hạng mục KD, cây chọn sẵn dòng KD | PASS | artifacts/H02-buoc-1-da-them-nhom.png |
| H03 | Chính, 5, 6 | Người có quyền Tạo thêm VP-MAYCHU dưới VP, Quản lý, tài khoản 6427, căn cứ, điều kiện, hai hồ sơ (một bắt buộc Lúc nộp phiếu, một không bắt buộc), bấm Lưu | Lưu cấp 2 Chưa kích hoạt kèm hai dòng hồ sơ, câu báo Đã thêm, cột Số hồ sơ là 2, nhật ký có dòng thêm | PASS | artifacts/H03-buoc-1-bieu-mau-them.png, artifacts/H03-buoc-2-da-them.png |
| H04 | QT-39 b, bước 3 | Thêm hạng mục Trực tiếp dịch vụ, chọn yếu tố Nhân công trực tiếp | Ô tài khoản gợi ý điền sẵn 622, đổi được; lưu được | PASS | artifacts/H04-buoc-1-goi-y-tai-khoan-622.png |
| H05 | QT-39 c, kiểm thêm 1 | Thêm VP-TAITRO tính chất Chi phí khác, tài khoản 811, bấm Lưu | Lưu được | PASS | artifacts/H05-buoc-1-chi-phi-khac-811.png |
| H06 | Bước 4, QT-93 d | Trên biểu mẫu chưa lưu có ba dòng hồ sơ, bấm Xóa dòng ở dòng 2, bấm Lưu | Dòng bỏ ngay không hỏi xác nhận; lưu còn hai dòng | PASS | artifacts/H06-buoc-1-xoa-dong-khong-hoi.png |
| H07 | Sửa bước 1 | Người có quyền Sửa mở VP-DIEN, đổi tên và thêm một hồ sơ, bấm Lưu | Câu báo Đã lưu hạng mục VP-DIEN, cây chọn sẵn dòng, nhật ký có giá trị trước và sau | PASS | artifacts/H07-buoc-1-da-luu.png |
| H08 | Sửa bước 1, QT-41 b | Mở biểu mẫu Sửa VP-DIEN, đổi Được trừ sang Không | Ô Điều kiện để chi phí được trừ đổi nhãn thành Lý do không được trừ; đổi lại Có thì nhãn trở về | PASS | artifacts/H08-buoc-1-nhan-ly-do-khong-duoc-tru.png |
| H09 | Kích hoạt, nhóm cấp 1 | Người có quyền Sửa bấm Kích hoạt ở nhóm KD (chỉ có mã, tên, tính chất) | KD sang Đang dùng, câu báo Đã kích hoạt hạng mục KD, dòng chọn sẵn | PASS | artifacts/H09-buoc-1-kich-hoat-nhom.png |
| H10 | Kích hoạt, đủ điều kiện | Kích hoạt VP-MAYCHU (nhóm VP Đang dùng, đủ ba mục) | Sang Đang dùng, câu báo Đã kích hoạt; trang chi tiết hiện ba điều kiện Đã có; VP-MAYCHU có trong ô chọn hạng mục của bút toán FIN-13 | PASS | artifacts/H10-buoc-1-kich-hoat-hang-muc.png |
| H11 | QT-41 b, kiểm thêm 2 | VP-KHONGHD Được trừ Không, có căn cứ và lý do, không có hồ sơ; bấm Kích hoạt | Kích hoạt được | PASS | artifacts/H11-buoc-1-kich-hoat-khong-can-ho-so.png |
| H12 | Ngừng dùng bước 1 | Người có quyền Xóa bấm Ngừng dùng ở VP-THUE, bấm Ngừng dùng ở hộp xác nhận | Hộp nêu đúng câu hỏi của bước 1; VP-THUE sang Ngừng dùng, câu báo Đã ngừng dùng, bộ lọc Trạng thái chuyển sang Ngừng dùng và chọn sẵn VP-THUE (QT-93 a), không còn trong ô chọn hạng mục của bút toán mới; bút toán cũ vẫn hiện VP-THUE | PASS | artifacts/H12-buoc-1-hop-hoi-ngung-dung.png, artifacts/H12-buoc-2-da-ngung-dung.png |
| H13 | Dùng lại bước 3 | Người có quyền Xóa bấm Dùng lại ở VP-THUE Ngừng dùng (đủ điều kiện, nhóm VP Đang dùng) | Không có hộp xác nhận (issue #42); sang Đang dùng, câu báo Đã dùng lại hạng mục VP-THUE, bộ lọc chuyển sang Đang dùng và chọn sẵn VP-THUE | PASS | artifacts/H13-buoc-1-dung-lai-khong-hoi.png |
| H14 | Xóa bước 2 | Người có quyền Xóa bấm Xóa ở một hạng mục chưa dùng dưới VP (lần chạy 22/12: VP-VPP), bấm Xóa ở hộp xác nhận | Hộp ghi "Việc này không hoàn tác được", nút Xóa đỏ; hạng mục và các dòng hồ sơ bị xóa, câu báo Đã xóa, cây chọn sẵn nhóm VP | PASS | artifacts/H14-buoc-1-hop-hoi-xoa.png, artifacts/H14-buoc-2-da-xoa-chon-nhom-cha.png |
| H15 | Sửa hạng mục Ngừng dùng | Sửa tên hạng mục Ngừng dùng VP-CU | Lưu được, trạng thái giữ Ngừng dùng (QT-63 h, QT-93 g) | PASS | artifacts/H15-buoc-1-sua-ten-muc-ngung-dung.png |
| H16 | QT-38 e1, issue #41 | Mở cây lúc mới cài | Có CP Chi phí dự án › CP-DUAN Chi phí cho dự án (Trực tiếp dịch vụ, 154, Đang dùng) và NS Chi phí nhân sự › LUONG Lương và các khoản trích theo lương (Quản lý, Đang dùng) | PASS | artifacts/H16-buoc-1-chi-tiet-CP-DUAN-co-dinh.png |
| H17 | Issue #41 | Sửa tên nhóm NS thành "Nhân sự" và sửa tên LUONG; mở Sửa nhóm CP rồi Lưu | Lưu được; ô Mã bị khóa trên biểu mẫu; nhóm CP không có ô Yếu tố chi phí | PASS | artifacts/H17-buoc-1-ma-khoa-sua-ten-NS.png, artifacts/H17-buoc-2-da-luu-ten-LUONG.png, artifacts/H17-buoc-3-nhom-CP-khong-co-yeu-to.png |
| H18 | Chính, 4.8 bước 1 | Gõ "thue van" ở ô tìm | Hiện VP-THUE kèm nhóm VP phía trên; hạng mục khác của VP không hiện | PASS | artifacts/H18-buoc-1-tim-khong-dau.png |
| H19 | Chính, xuất Excel | Người có quyền Xuất dữ liệu lọc Quản lý, bấm Xuất ra Excel | Tải tệp có đủ dòng theo bộ lọc, có cột căn cứ, điều kiện được trừ, hồ sơ bắt buộc; câu báo Đã xuất N hạng mục chi phí ra Excel đúng số dòng | PASS | artifacts/H19-buoc-1-da-xuat-excel.png |
| H20 | UC 4.2 1c | Ngừng dùng tài khoản 6427 khi chỉ có hạng mục Ngừng dùng trỏ tới | Ngừng dùng được | PASS |  |
| H21 | Sửa, opt báo cáo ngoại lệ, QT-41 e | Sửa tài khoản gợi ý của hạng mục đã có dòng bút toán | Lưu được; nhật ký ghi tài khoản trước và sau để báo cáo ngoại lệ đọc sau; bút toán đã ghi sổ giữ tài khoản cũ | PASS |  |
| H22 | Bảng 4.8a dòng 8, 9, Bảng 4.8b dòng 3 | Thêm hạng mục có căn cứ pháp lý hai dòng, hai hồ sơ với thứ tự 9 và 2; mở lại bằng Sửa | Hồ sơ hiện theo thứ tự đã nhập (2 rồi 9); căn cứ pháp lý giữ xuống dòng; ô Tài khoản chi phí gợi ý và Nhóm cha hiện đúng giá trị đã lưu | PASS | artifacts/H22-buoc-1-sua-theo-thu-tu-da-nhap.png |
| H23 | Figma 743:106470 | Mở biểu mẫu Thêm hạng mục, thêm hai dòng hồ sơ | Hồ sơ là bảng bốn cột Tên hồ sơ, Hồ sơ bắt buộc, Cần có lúc, Thứ tự hiển thị; hộp thoại rộng 680px; chữ không bị cắt; nút Hủy, Lưu luôn thấy khi cuộn | PASS | artifacts/H03-buoc-1-bieu-mau-them.png |
| H24 | Figma 1476:318473, 752:28910 | Mở trang danh sách; mở menu cuối dòng nhóm VP; bấm mũi tên của nhóm VP hai lần | Nhãn công ty cạnh tiêu đề; Xuất ra Excel, Thêm hạng mục ở cuối thanh lọc; cuối dòng ghi "Sửa · Ngừng dùng · Xóa" và mở ra menu; mũi tên thu gọn rồi mở lại các hạng mục của nhóm; dòng vừa bấm được tô | PASS | artifacts/H24-buoc-1-menu-thao-tac.png, artifacts/H24-buoc-2-thu-gon-nhom.png |
| H25 | Figma 673:155243 | Ở trang chi tiết của hạng mục thiếu căn cứ và hồ sơ, bấm Kích hoạt | Nhãn trạng thái có màu; Kích hoạt là nút chính; câu từ chối nằm trong trang, dưới tiêu đề, không tự mất | PASS | artifacts/H25-buoc-1-tu-choi-trong-trang.png |
| H26 | Figma 673:155243 | Ở trang chi tiết của hạng mục chưa có hồ sơ, bấm Thêm hồ sơ | Mở hộp Sửa có sẵn một dòng hồ sơ trống | PASS | artifacts/H26-buoc-1-them-ho-so.png |
| H27 | QT-93 b | Xóa nhóm VQ không có hạng mục, dưới nó còn nhóm ZZ | Câu báo Đã xóa hạng mục VQ, cây chọn sẵn dòng liền dưới ZZ | PASS | artifacts/H27-buoc-1-xoa-nhom-chon-dong-lien-duoi.png |
| H29 | QT-41 d (sửa lỗi lẻ 28/12/2026) | Mở trang chi tiết một nhóm cấp 1 chưa có hồ sơ. Cách kiểm: Trình duyệt + Test | Ô Hồ sơ chỉ ghi "Chưa có hồ sơ nào."; không có câu cần hồ sơ bắt buộc; ô Điều kiện kích hoạt vẫn ghi câu của nhóm | PASS (trình duyệt, test) | artifacts/H29-buoc-1-nhom.png |
| H30 | QT-41 b (sửa lỗi lẻ 28/12/2026) | Hạng mục cấp 2 có Được trừ là Không, đã có lý do, chưa có hồ sơ; mở trang chi tiết. Cách kiểm: Trình duyệt + Test | Ô Hồ sơ chỉ ghi "Chưa có hồ sơ nào."; ô Điều kiện kích hoạt hai dòng, không có dòng hồ sơ | PASS (trình duyệt, test) | artifacts/H30-buoc-1-khong-duoc-tru.png |
| H31 | QT-41 d, QT-38 d, e1 (sửa lỗi lẻ 28/12/2026) | Mở trang chi tiết LUONG rồi CP-DUAN (dữ liệu không có hồ sơ; có thì kiểm bằng test). Cách kiểm: Trình duyệt + Test | Cả hai không có câu cần hồ sơ bắt buộc; CP-DUAN không có nút Thêm hồ sơ; không có ô Điều kiện kích hoạt | PASS (trình duyệt, test) | artifacts/H31-buoc-1-luong.png |
| H32 | QT-02 a (sửa lỗi rà soát 28/12/2026) | ĐK: hạng mục chi phí HM-MOI Đang dùng, chưa dùng ở đâu (có nút Xóa). KTT. Bước: 1. Mở Hạng mục chi phí: nút của dòng HM-MOI có chữ Xóa. 2. Trong 60 giây, lập bút toán có một dòng dùng HM-MOI, Ghi sổ. 3. Mở lại Hạng mục chi phí. Cách kiểm: Trình duyệt | Bước 3: nút của dòng HM-MOI không còn chữ Xóa | PASS | artifacts/H32-buoc-3.png, artifacts/truoc-H32.png |
| H33 | QT-93 a (V18) (sửa lỗi rà soát 28/12/2026) | ĐK: hạng mục VP-CU đang Ngừng dùng. KTT. Bước: 1. Mở Hạng mục chi phí, lọc Trạng thái Ngừng dùng, mở trang chi tiết VP-CU. 2. Bấm Sửa, đổi tên, Lưu. Cách kiểm: Trình duyệt + Test (`pages/expense-item-detail-page.test.tsx`) | Về cây hạng mục; bộ lọc Trạng thái là Ngừng dùng; dòng VP-CU hiện với tên mới và đang được chọn; câu "Đã lưu hạng mục VP-CU" ở góc màn hình | PASS | artifacts/H33.png, artifacts/truoc-H33.png |
| H34 | QT-93 a (V18) (sửa lỗi rà soát 28/12/2026) | ĐK: như H33. Bước: ở trang chi tiết VP-CU bấm Thêm hồ sơ, nhập tên hồ sơ, Lưu. Cách kiểm: Test (`pages/expense-item-detail-page.test.tsx`) | Như H33: về cây, bộ lọc Ngừng dùng, dòng VP-CU được chọn, số hồ sơ tăng 1 | PASS |  |
| E01 | Biên mã | Thêm hạng mục mã đúng 30 ký tự | Lưu được; ô Mã không nhận ký tự thứ 31 khi gõ | PASS |  |
| E02 | Biên tên | Thêm hạng mục tên đúng 255 ký tự | Lưu được | PASS |  |
| E03 | Biên tên hồ sơ | Dòng hồ sơ tên đúng 255 ký tự | Lưu được | PASS |  |
| E04 | QT-39 c | Chi phí khác với tài khoản 8111 (con của 811) | Lưu được | PASS |  |
| E05 | Bảng 4.8a dòng 7 | Thêm hạng mục Quản lý, để trống tài khoản gợi ý | Lưu được | PASS |  |
| E06 | Bảng 4.8b dòng 4 | Dòng hồ sơ không bắt buộc | Ô Cần có lúc tắt và không lưu giá trị; đổi sang bắt buộc thì ô bật, mặc định Lúc nộp phiếu | PASS | artifacts/E06-buoc-1-can-co-luc-tat-khi-khong-bat-buoc.png |
| E07 | Sửa 1a, QT-41 c | VP-THUE Đang dùng có hai hồ sơ bắt buộc; xóa một dòng, bấm Lưu | Lưu được vì còn một hồ sơ bắt buộc | PASS | artifacts/E07-buoc-1-con-mot-ho-so-bat-buoc.png |
| E08 | QT-41 c | Sửa VP-DIEN Chưa kích hoạt, xóa căn cứ pháp lý | Lưu được (luật 1a chỉ áp cho hạng mục Đang dùng) | PASS | artifacts/E08-buoc-1-chua-kich-hoat-bo-can-cu.png |
| E09 | Sửa nhóm | Sửa tính chất nhóm VP Đang dùng | Lưu được; nhóm không cần ba điều kiện | PASS | artifacts/E09-buoc-1-sua-tinh-chat-nhom.png |
| E10 | Ngừng dùng 1a | Ngừng dùng nhóm VP khi các hạng mục cấp 2 đều Ngừng dùng hoặc Chưa kích hoạt | Ngừng dùng được | PASS | artifacts/E10-buoc-1-ngung-dung-nhom-khong-con-muc-dang-dung.png |
| E11 | Issue #41 | Thêm NS-DAOTAO "Đào tạo nhân viên" dưới nhóm NS | Lưu được | PASS | artifacts/E11-buoc-1-them-vao-nhom-NS.png |
| E12 | 4.8 bước 1 | Chọn bộ lọc Trạng thái Ngừng dùng | Hiện hạng mục Ngừng dùng kèm nhóm cha | PASS | artifacts/E12-buoc-1-loc-ngung-dung.png |
| E13 | 4.8 bước 1 | Lọc Tính chất Trực tiếp dịch vụ, Được trừ Không | Chỉ hiện dòng khớp cả hai bộ lọc kèm nhóm cha | PASS | artifacts/E13-buoc-1-loc-quan-ly-khong-duoc-tru.png |
| E14 | 4.8 bước 1 | Tìm "khongcoma" | Câu trạng thái trống "Không tìm thấy hạng mục phù hợp" | PASS | artifacts/E14-buoc-1-khong-tim-thay.png |
| E15 | 4.9 bước 1 | Lọc Chưa kích hoạt khi không còn dòng nào khớp (lần chạy 21/12: thêm từ tìm không khớp) | Câu "Không có hạng mục nào chờ kích hoạt" | PASS | artifacts/E15-buoc-1-khong-co-muc-cho-kich-hoat.png |
| E16 | QT-93 a | Lọc Quản lý rồi kích hoạt một hạng mục đủ điều kiện (lần chạy 22/12: VP-GIAY) | Cây giữ bộ lọc, chọn sẵn dòng vừa kích hoạt | PASS | artifacts/E16-buoc-1-giu-bo-loc-chon-san-dong.png |
| E17 | 4.8 bước 1 | Bộ lọc không còn dòng, bấm Xuất ra Excel | Không tạo tệp, câu "Không có hạng mục nào để xuất. Hãy đổi bộ lọc" | PASS | artifacts/E17-buoc-1-khong-co-de-xuat.png |
| E18 | QT-63 | Người chỉ có quyền Xem mở trang | Thấy cây và chi tiết; không có nút Thêm, Sửa, Kích hoạt, Ngừng dùng, Dùng lại, Xóa, Xuất ra Excel | PASS | artifacts/E18-buoc-1-chi-co-quyen-xem.png |
| E19 | Đồng thời, QT-38 c | Hai lệnh thêm gửi cùng lúc, tên "Thuê kho" và "thue  kho" | Một lệnh lưu, lệnh kia nhận câu 5b1; chỉ có một dòng | PASS |  |
| E20 | Đồng thời, 2.3 dòng 6 | Hai người mở Sửa VP-DIEN, người A lưu trước, người B lưu sau | Lệnh B không lưu gì, câu báo người khác vừa đổi kèm họ tên, vai trò, giờ | PASS | artifacts/E20-buoc-1-nguoi-khac-vua-sua.png |
| E21 | Đồng thời, QT-41 h, Ngừng dùng 1a | Gửi cùng lúc kích hoạt VP-DIEN (đủ điều kiện) và ngừng dùng nhóm VP (không còn hạng mục khác Đang dùng) | Chỉ một lệnh thành công; không có hạng mục Đang dùng dưới nhóm Ngừng dùng | PASS |  |
| E22 | Đồng thời, QT-93 e | Gửi hai lệnh Kích hoạt VP-DIEN liên tiếp | Lệnh đầu kích hoạt; lệnh sau không đổi gì, báo hạng mục đã Đang dùng; nhật ký một dòng | PASS |  |
| E23 | UC 4.2 1c | Ngừng dùng tài khoản 6427 khi hạng mục Chưa kích hoạt VP-DIEN trỏ tới | Ngừng dùng được (chỉ chặn khi hạng mục Đang dùng) | PASS |  |
| E24 | Bảng 4.8b dòng 3 | Gửi thẳng thứ tự hiển thị 999 | Lưu được | PASS | |
| E25 | 2.3 dòng 6, MSG-CHUNG-03 | Mở Sửa KH-XOA, cùng tài khoản đó lưu ở phiên khác, rồi bấm Lưu | Không lưu, câu "Bạn vừa đổi hạng mục KH-XOA ở thẻ trình duyệt khác lúc …" | PASS | artifacts/E25-buoc-1-chinh-minh-vua-sua-o-the-khac.png |
| E26 | 2.3 dòng 6, MSG-CHUNG-10 | Mở Sửa KH-XOA, Kế toán xóa hạng mục, rồi bấm Lưu | Không lưu, câu nêu người xóa, vai trò, giờ xóa; người giữ nhiều vai thì câu không nêu vai trò | PASS | artifacts/E26-buoc-1-muc-da-bi-xoa.png |
| E27 | QT-93 a | Lọc Chưa kích hoạt rồi kích hoạt VP-VPP | Bộ lọc chuyển sang Đang dùng, chọn sẵn VP-VPP | PASS | artifacts/E27-buoc-1-loc-chuyen-sang-dang-dung.png |
| E28 | QT-93 b | Xóa nhóm cuối cây ZZ | Câu báo Đã xóa hạng mục ZZ, không dòng nào được chọn | PASS | artifacts/E28-buoc-1-xoa-nhom-cuoi-khong-chon-dong.png |
| E29 | QT-93 a | Ngừng dùng VP-GIAY từ trang chi tiết | Về cây với bộ lọc Ngừng dùng, chọn sẵn VP-GIAY | PASS | artifacts/E29-buoc-1-tu-trang-chi-tiet-ve-cay.png |
| R01 | 5a | Thêm hạng mục để trống Mã | Không lưu, ô Mã đỏ, câu 5a cho Mã hạng mục | PASS | artifacts/R01-buoc-1-thieu-ma.png |
| R02 | 5a | Mã chỉ có khoảng trắng, gửi thẳng | Không lưu, câu 5a cho Mã hạng mục | PASS |  |
| R03 | 5a | Để trống Tên | Không lưu, câu 5a "Chưa nhập Tên hạng mục. Hãy nhập Tên hạng mục" | PASS | artifacts/R03-buoc-1-thieu-ten.png |
| R04 | 5b | Thêm mã VP-THUE | Không lưu, câu 5b nêu mã: "Mã hạng mục VP-THUE đã có. Hãy nhập mã hạng mục khác" | PASS | artifacts/R04-buoc-1-trung-ma.png |
| R05 | 2.3 dòng 15 | Dán mã "VP THUE#" | Ô đỏ, không lưu, câu "Mã hạng mục chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại"; gõ thì ô không nhận ký tự đó | PASS | artifacts/R05-buoc-1-go-ky-tu-khong-nhan.png, artifacts/R05-buoc-2-dan-ma-sai-bao-loi.png |
| R06 | 2.3 dòng 15 | Gửi thẳng mã "VP-THUÊ" | Không lưu, cùng câu của R05 | PASS |  |
| R07 | Biên mã | Gửi thẳng mã 31 ký tự | Không lưu, câu quá độ dài | PASS |  |
| R08 | Biên tên | Gửi thẳng tên 256 ký tự | Không lưu, câu quá độ dài | PASS |  |
| R09 | Biên tên hồ sơ | Gửi thẳng tên hồ sơ 256 ký tự | Không lưu, câu quá độ dài | PASS |  |
| R10 | 5b1 | Thêm tên "Thuê văn phòng" | Không lưu, câu 5b1 nêu VP-THUE Thuê văn phòng | PASS | artifacts/R10-buoc-1-trung-ten.png |
| R11 | 5b1, kiểm thêm 3 | Thêm mã VP-THUE2, tên "THUE  VAN PHONG" | Không lưu, không ghi nhật ký, đúng câu 5b1 | PASS | artifacts/R11-buoc-1-gan-trung-ten.png |
| R12 | 5b1 | VP-THUE Ngừng dùng, thêm tên "thuê văn phòng" | Không lưu, câu 5b1 bản "đang ngừng dùng" | PASS | artifacts/R12-buoc-1-trung-ten-muc-ngung-dung.png |
| R13 | 5b1 | Sửa tên VP-DIEN thành "Thue van phong" | Không lưu, câu 5b1 | PASS | artifacts/R13-buoc-1-sua-ten-gan-trung.png |
| R14 | 5c | Chọn VP-THUE làm nhóm cha (gửi thẳng; ô chọn chỉ liệt kê nhóm cấp 1) | Không lưu, câu 5c | PASS |  |
| R15 | QT-93 g | Thêm hạng mục dưới nhóm đang Ngừng dùng (gửi thẳng; ô chọn không liệt kê nhóm đó) | Không lưu, câu báo nhóm cha đang ngừng dùng | PASS |  |
| R16 | 5d | Trực tiếp dịch vụ, không chọn yếu tố chi phí | Không lưu, câu 5d | PASS | artifacts/R16-buoc-1-thieu-yeu-to.png |
| R17 | 5e | Quản lý với tài khoản gợi ý 154 | Không lưu, câu 5e | PASS | artifacts/R17-buoc-1-quan-ly-dung-154.png |
| R18 | 5e | Bán hàng với tài khoản gợi ý 632 | Không lưu, câu 5e | PASS | artifacts/R18-buoc-1-ban-hang-dung-632.png |
| R19 | 5g | Chi phí khác với tài khoản 6427 | Không lưu, câu 5g | PASS | artifacts/R19-buoc-1-chi-phi-khac-ngoai-811.png |
| R20 | QT-04 | Gửi thẳng tài khoản gợi ý là tài khoản riêng của Mindra (ô chọn chỉ liệt kê tài khoản dùng chung) | Không lưu, câu báo chỉ chọn tài khoản dùng chung | PASS |  |
| R21 | 5a, Bảng 4.8b | Thêm dòng hồ sơ để trống tên, bấm Lưu | Không lưu, câu 5a cho Tên hồ sơ | PASS | artifacts/R21-buoc-1-thieu-ten-ho-so.png |
| R22 | 5f | Hai dòng hồ sơ "Hóa đơn" | Không lưu, câu 5f | PASS | artifacts/R22-buoc-1-ho-so-trung-ten.png |
| R23 | 2a | Kích hoạt hạng mục cấp 2 thiếu căn cứ pháp lý | Giữ Chưa kích hoạt, câu 2a "Còn thiếu căn cứ pháp lý"; trang chi tiết đánh Còn thiếu đúng dòng | PASS | artifacts/R23-buoc-1-thieu-can-cu.png |
| R24 | 2a | Thiếu điều kiện được trừ | Câu 2a "Còn thiếu điều kiện được trừ" | PASS | artifacts/R24-buoc-1-thieu-dieu-kien.png |
| R25 | 2a | Chỉ có hồ sơ không bắt buộc | Câu 2a "Còn thiếu hồ sơ bắt buộc" | PASS | artifacts/R25-buoc-1-thieu-ho-so-bat-buoc.png, artifacts/R25-buoc-2-chi-tiet-con-thieu-ho-so.png |
| R26 | 2a | Thiếu căn cứ và hồ sơ bắt buộc | Câu 2a "Còn thiếu căn cứ pháp lý, hồ sơ bắt buộc" | PASS | artifacts/R26-buoc-1-thieu-hai-muc.png |
| R27 | 2a, QT-41 b | Được trừ Không, có căn cứ, thiếu lý do không được trừ | Giữ Chưa kích hoạt, câu 2a nêu mục còn thiếu | PASS | artifacts/R27-buoc-1-thieu-ly-do.png |
| R28 | 2b | Kích hoạt VP-X đủ điều kiện dưới nhóm KD Chưa kích hoạt | Không kích hoạt, câu 2b "Nhóm KD chưa Đang dùng. Hãy kích hoạt nhóm cha trước" | PASS | artifacts/R28-buoc-1-nhom-cha-chua-dung.png |
| R29 | Sửa 1a | Sửa VP-THUE Đang dùng, xóa căn cứ pháp lý | Không lưu, câu 1a | PASS | artifacts/R29-buoc-1-bo-can-cu.png |
| R30 | Sửa 1a | Xóa điều kiện được trừ | Không lưu, câu 1a | PASS | artifacts/R30-buoc-1-bo-dieu-kien.png |
| R31 | Sửa 1a | Bỏ dấu bắt buộc ở hồ sơ bắt buộc duy nhất | Không lưu, câu 1a | PASS | artifacts/R31-buoc-1-bo-moi-ho-so-bat-buoc.png |
| R32 | Ô cấm | Gửi thẳng Kích hoạt VP-THUE Đang dùng | Không đổi, báo trạng thái hiện tại | PASS |  |
| R33 | Ô cấm | Gửi thẳng Kích hoạt VP-CU Ngừng dùng | Không đổi, báo trạng thái hiện tại (dùng Dùng lại) | PASS |  |
| R34 | Ô cấm | Gửi thẳng Ngừng dùng VP-DIEN Chưa kích hoạt | Không đổi, báo trạng thái hiện tại | PASS |  |
| R35 | Ô cấm | Gửi thẳng Ngừng dùng VP-CU đã Ngừng dùng | Không đổi, báo trạng thái hiện tại | PASS |  |
| R36 | Ô cấm | Gửi thẳng Dùng lại VP-THUE Đang dùng | Không đổi, báo trạng thái hiện tại | PASS |  |
| R37 | Ô cấm | Gửi thẳng Dùng lại VP-DIEN Chưa kích hoạt | Không đổi, báo trạng thái hiện tại | PASS |  |
| R38 | Ngừng dùng 1a | Ngừng dùng nhóm VP còn hai hạng mục Đang dùng | Không đổi, câu 1a nêu số 2 | PASS | artifacts/R38-buoc-1-nhom-con-hang-muc-dang-dung.png |
| R39 | Dùng lại 3a | Dùng lại VP-CU Ngừng dùng thiếu hồ sơ bắt buộc | Giữ Ngừng dùng, câu 3a nêu mục còn thiếu | PASS | artifacts/R39-buoc-1-dung-lai-thieu-ho-so.png |
| R40 | Dùng lại 3b | Dùng lại VP-CU khi nhóm VP Ngừng dùng | Không đổi, câu 3b | PASS | artifacts/R40-buoc-1-nhom-cha-ngung-dung.png |
| R41 | Xóa 2a | Xóa VP-THUE đã có trên dòng bút toán | Không xóa, câu 2a | PASS |  |
| R42 | Xóa 2a | Xóa hạng mục đã gắn ở một nghiệp vụ mẫu | Không xóa, câu 2a | PASS |  |
| R43 | Xóa 2b | Xóa nhóm VP còn ba hạng mục | Không xóa, câu 2b nêu số 3 | PASS | artifacts/R43-buoc-1-nhom-con-hang-muc.png |
| R44 | Issue #41, QT-38 e1 | Gửi thẳng xóa nhóm CP, nhóm NS, LUONG | Không xóa; nhóm CP, NS hiện câu 2c nêu tên nhóm, LUONG hiện câu QT-93 h | PASS |  |
| R45 | 2c, 1c | Gửi thẳng sửa, ngừng dùng, xóa CP-DUAN | Từ chối, câu 2c cho sửa và xóa, câu 1c cho ngừng dùng; không đổi gì | PASS |  |
| R46 | Issue #41 | Gửi thẳng đổi mã LUONG, mã nhóm NS, mã nhóm CP | Không lưu; nhóm CP, NS hiện câu 2c nêu tên nhóm, LUONG hiện câu QT-93 h | PASS |  |
| R47 | QT-02 | Gửi thẳng đổi mã VP-THUE đã có trên bút toán | Không lưu; ô Mã bị khóa trên biểu mẫu | PASS |  |
| R48 | QT-38 d | Gửi thẳng đổi CP-DUAN sang nhóm NS | Từ chối, câu 2c | PASS |  |
| R49 | 4.1 6b | Lập tệp Excel lỗi (giả lập lỗi khi tạo tệp) | Không tải tệp, câu lỗi của 4.1 ngoại lệ 6b | PASS | artifacts/R49-buoc-1-loi-lap-tep.png |
| R50 | QT-63 f | Người không có quyền Xem FIN-02 mở Danh mục và gõ thẳng đường dẫn trang | Không có mục Hạng mục chi phí; trang hiện màn không có quyền. Từ TASK-1383 (fin-01 US-16): không ở lại trang mà về Trang chủ, câu này hiện trong hộp. | PASS | artifacts/R50-buoc-1-khong-co-muc-danh-muc.png, artifacts/R50-buoc-2-mo-thang-duong-dan.png |
| R51 | 2.3 dòng 14 | Người chỉ có quyền Tạo gửi thẳng Sửa, Kích hoạt; người chỉ có quyền Sửa gửi thẳng Thêm, Ngừng dùng, Xóa | Mỗi lệnh 403, câu "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên", không đổi gì, nhật ký ghi bị từ chối | PASS |  |
| R52 | FIN-01 QT-16.2 | Công ty làm việc đang ngừng hoạt động, gửi thẳng Thêm hạng mục | Từ chối, không lưu; màn hình chỉ xem | PASS |  |
| R53 | Quy tắc cứng | Gửi Thêm với x-company-id khác công ty làm việc | 409 WORKING_COMPANY_CHANGED, không lưu | PASS |  |
| R54 | UC 4.2 1c | Ngừng dùng tài khoản 6427 khi VP-THUE Đang dùng trỏ tới | Không đổi, câu 1c nêu VP-THUE | PASS |  |
| R55 | UC 4.2 xóa | Xóa tài khoản đang là tài khoản gợi ý của hạng mục bất kỳ | Không xóa, câu tài khoản đã được dùng | PASS |  |
| R56 | 5a, Bảng 4.8b dòng 3 | Xóa trống ô Thứ tự hiển thị, bấm Lưu | Không lưu, câu 5a cho Thứ tự hiển thị | PASS | artifacts/R56-buoc-1-thieu-thu-tu-hien-thi.png |
| R57 | Bảng 4.8b dòng 3 | Gửi thẳng thứ tự hiển thị 1000 (giới hạn của dev: 999) | Không lưu, 400 | PASS | |
| R58 | Hủy biểu mẫu | Gõ vào một ô của biểu mẫu rồi bấm Hủy | Hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?", chưa đóng biểu mẫu | PASS | artifacts/R58-buoc-1-hoi-truoc-khi-roi-di.png |
| R59 | 5d, QT-39 b | Thêm nhóm cấp 1 tính chất Trực tiếp dịch vụ, không chọn yếu tố chi phí | Không lưu, câu 5d | PASS | artifacts/R59-buoc-1-nhom-thieu-yeu-to.png |
| R60 | Sửa, xóa 2c, QT-38 d (TASK-1247) | API: gửi thẳng xóa nhóm NS; lần khác gửi thẳng đổi mã nhóm CP | Không đổi gì, mã lỗi nêu tên nhóm; câu của mã lỗi: "Hạng mục Chi phí nhân sự do hệ thống quản lý nên không đổi mã, không xóa được. Hãy chọn hạng mục khác" (nhóm CP: Chi phí dự án); màn hình không có nút nên chữ kiểm ở unit test frontend | PASS |  |
| E30 | 4.9 bước 2, kiểm thêm 1, QT-41 b (TASK-1247 phần 2) | Dựng: VP-KHONGHD cấp 2, Chưa kích hoạt, Được trừ là Không, có căn cứ pháp lý, chưa có lý do không được trừ. KTT mở trang chi tiết VP-KHONGHD | Khối Điều kiện kích hoạt có hai dòng: Căn cứ pháp lý ghi Đã có, Lý do không được trừ ghi Còn thiếu; không có dòng hồ sơ bắt buộc | PASS | artifacts/E30-buoc-1-dieu-kien-kich-hoat.png |
| E32 | QT-41 b (sửa lỗi lẻ 28/12/2026) | Hạng mục cấp 2 được trừ, Chưa kích hoạt, chưa có hồ sơ. Cách kiểm: Trình duyệt + Test | Ô Hồ sơ ghi "Chưa có hồ sơ nào." kèm câu cần ít nhất một hồ sơ bắt buộc, có nút Thêm hồ sơ (như trước) | PASS (trình duyệt, test) | artifacts/E32-buoc-1-duoc-tru.png |
| E33 | 4.8 bước 3 (sửa lỗi lẻ 28/12/2026) | (review vòng 2, 28/12/2026) Hạng mục: tài khoản 621 tự chọn bị từ chối vì ngừng dùng; chọn Yếu tố chi phí gợi ý đúng 621. Cách kiểm: Test | Tài khoản không đổi nên ô còn đỏ, câu còn | PASS (test) |  |
| E34 | QT-93 a (chủ dự án chốt 28/12/2026) (sửa lỗi rà soát 28/12/2026) | ĐK: hạng mục VP-THUE Đang dùng. Bước: ở trang chi tiết bấm Sửa, đổi tên, Lưu. Cách kiểm: Trình duyệt | Về cây với bộ lọc Trạng thái "Tất cả", dòng VP-THUE được chọn (như hiện nay) | PASS | artifacts/E34.png |
| E35 | QT-93 a (chủ dự án chốt 28/12/2026) (sửa lỗi rà soát 28/12/2026) | ĐK: trên cây đang lọc Ngừng dùng và có chữ ở ô tìm khớp VP-CU. Bước: Dùng lại VP-CU từ menu của dòng. Cách kiểm: Trình duyệt | Như hiện nay: bộ lọc Trạng thái dời sang Đang dùng, ô tìm giữ, dòng VP-CU được chọn | PASS | artifacts/E35.png |
| R61 | 4.9 ngoại lệ 2a, QT-41 b (TASK-1247 phần 2) | Dựng như E30. KTT bấm Kích hoạt ở VP-KHONGHD | Giữ Chưa kích hoạt; hiện "Chưa kích hoạt được hạng mục VP-KHONGHD. Còn thiếu lý do không được trừ. Hãy bổ sung rồi kích hoạt lại"; không còn chữ "điều kiện được trừ" | PASS | artifacts/R61-buoc-1-con-thieu-ly-do.png |
| R62 | 4.9 ngoại lệ 2a (TASK-1247 phần 2) | Dựng: VP-KHONGHD2 cấp 2, Chưa kích hoạt, Được trừ là Không, chưa có căn cứ pháp lý, chưa có lý do. KTT bấm Kích hoạt | Giữ Chưa kích hoạt; hiện "Chưa kích hoạt được hạng mục VP-KHONGHD2. Còn thiếu căn cứ pháp lý, lý do không được trừ. Hãy bổ sung rồi kích hoạt lại"; không nêu hồ sơ bắt buộc | PASS | artifacts/R62-buoc-1-con-thieu-hai-muc.png |
| R63 | 4.9 Dùng lại 3a (TASK-1247 phần 2) | Dựng: VP-KHONGHD đã kích hoạt rồi Ngừng dùng; KTT sửa hạng mục, xóa trắng ô Lý do không được trừ, lưu (hạng mục Ngừng dùng sửa được). KTT bấm Dùng lại | Giữ Ngừng dùng; hiện "Chưa dùng lại được hạng mục VP-KHONGHD. Còn thiếu lý do không được trừ. Hãy bổ sung rồi bấm Dùng lại" | PASS | artifacts/R63-buoc-1-chua-dung-lai-duoc.png |
| H28 | QT-89 p (sửa lỗi lẻ 28/12/2026) | Hạng mục VP-THUE có tên "+84 thuê", căn cứ pháp lý "@luat", điều kiện "-5%", hồ sơ bắt buộc đầu tiên tên "=HD"; xuất Excel ở Hạng mục chi phí. Cách kiểm: Trình duyệt (trừ tên hồ sơ) + Test (`expense-item-export-workbook.test.ts`) | Mỗi ô trên bắt đầu bằng dấu nháy đơn rồi nguyên chữ đã gõ, không ô nào là công thức; các ô khác như trước | PASS |  |
| H35 | UC 4.8, hồ sơ (rà soát 28/12/2026) | e2e. KTT1 và KTT2 đọc hạng mục VP. KTT1 lưu, chỉ đổi tên một dòng hồ sơ bắt buộc. KTT2 lưu với phiên bản lúc đọc | KTT2 bị từ chối, mã `EXPENSE_ITEM_CHANGED` nêu VP và KTT1; dòng hồ sơ là của KTT1 | PASS |  |
| E31 | QT-89 p (sửa lỗi lẻ 28/12/2026) | Hạng mục có mã "-A1" thuộc nhóm mã "-N"; hồ sơ bắt buộc "Hợp đồng", "=HD" (dấu = không ở đầu ô). Cách kiểm: Test (`expense-item-export-workbook.test.ts`) | Ô Mã ghi "'-A1", ô Nhóm ghi "'-N"; ô hồ sơ ghi "Hợp đồng, =HD" không dấu nháy | PASS |  |
| E41 | QT-02 b, FIN-01 mục 6 dòng 8 (báo mọi ô sai cùng lúc, 28/12/2026) | Tài khoản 8111 bị máy chủ từ chối vì ngừng dùng; đổi Tính chất chi phí sang Chi phí khác. Cách kiểm: Test (`expense-items-page.test.tsx`) | Tài khoản không đổi nên ô còn đỏ, câu của máy chủ còn | PASS |  |
| R64 | 4.8 bước 3, F1-6 dòng 8 (sửa lỗi lẻ 28/12/2026) | (phát hiện thêm, cùng dạng T18, 28/12/2026) Thêm hạng mục Trực tiếp dịch vụ, chọn Yếu tố chi phí Nguyên vật liệu trực tiếp (gợi ý 621); ở thẻ khác ngừng dùng 621; Lưu; rồi chọn Nhân công trực tiếp. Cách kiểm: Trình duyệt + Test | Sau Lưu: ô Tài khoản chi phí gợi ý đỏ kèm câu tài khoản ngừng dùng; đổi yếu tố thì ô thành 622, hết đỏ, hết câu ngay | PASS (test) |  |
| H36 | V21 (biểu mẫu báo đủ lỗi 28/12/2026) | Với từng ô của bảng `FIN02_LIMITED_FIELDS`: dán chuỗi dài hơn giới hạn một ký tự. Cách kiểm: Test (`fin02-fields.test.tsx`) | Mỗi ô giữ đúng giới hạn và hiện câu NFR 8 nêu tên ô và giới hạn của ô đó | PASS |  |
| H37 | T17 (biểu mẫu báo đủ lỗi 28/12/2026) | Sửa hạng mục chi phí, ô Tên hồ sơ: gõ tới ký tự thứ 256; rồi xóa và dán 300 ký tự. Cách kiểm: Trình duyệt + Test (`fin02-fields.test.tsx`) | Gõ dừng ở 255, không có câu; dán thì ô giữ 255 và hiện câu NFR 8 nêu Tên hồ sơ và 255 | PASS | artifacts/H37-buoc-1-da-cat.png |
| E42 | V9 (biểu mẫu báo đủ lỗi 28/12/2026) | Thêm hạng mục chi phí: lần đọc danh sách hạng mục lỗi, lần đọc tài khoản được; lần khác cả hai lỗi. Cách kiểm: Test (`fin02-choices.test.tsx`, `read-failure.test.tsx`) | Mỗi lần chỉ một khung báo trong biểu mẫu; "Tải lại" gọi lại đúng các lần đọc đang lỗi | PASS |  |
| E43 | V21 (biểu mẫu báo đủ lỗi 28/12/2026) | Mã hạng mục: dán 40 ký tự có dấu cách (bộ lọc bỏ dấu cách). Cách kiểm: Test (`fin02-fields.test.tsx`, `use-paste-cut.test.tsx`) | Ô giữ các ký tự hợp lệ của 30 ký tự đầu; câu đã cắt vẫn hiện | PASS |  |
| E44 | Xóa, QT-93 b (biểu mẫu báo đủ lỗi 28/12/2026) | Trang chi tiết một hạng mục chưa dùng: bấm Xóa, xác nhận; máy chủ xóa xong, lần đọc chi tiết trả 404 trước, lần đọc danh sách trả lời chậm hơn. Cách kiểm: Test (`expense-item-detail-page.test.tsx`) | Có câu đã xóa; về cây hạng mục, không dừng ở trang "không tìm thấy" | PASS |  |
| R71 | 5e, 5g, FIN-01 mục 6 dòng 8 (báo mọi ô sai cùng lúc, 28/12/2026) | Thêm hạng mục, trống Mã và Tên, chọn tài khoản 632, Lưu; đổi Tính chất chi phí sang Chi phí khác, rồi sang Trực tiếp dịch vụ; lần khác đổi tài khoản sang 8111. Cách kiểm: Trình duyệt + Test (`expense-items-page.test.tsx`; phần đổi sang Trực tiếp dịch vụ và đổi tài khoản: Test) | Không gửi gì; ba ô cùng đỏ, mỗi ô một câu (câu 5e ở ô tài khoản); đổi sang Chi phí khác thì ô tài khoản đổi thành câu 5g; hai lần đổi còn lại thì ô tài khoản hết đỏ | PASS | artifacts/R71-buoc-1-ba-o-sai.png |
| R72 | 5d, Bảng 4.8b, FIN-01 mục 6 dòng 8 (báo mọi ô sai cùng lúc, 28/12/2026) | Thêm hạng mục Trực tiếp dịch vụ, chưa chọn Yếu tố chi phí, thêm một hồ sơ rồi xóa trống Thứ tự hiển thị, Lưu. Cách kiểm: Test (`expense-items-page.test.tsx`) | Cùng lúc có câu của Mã, câu 5d và câu của Thứ tự hiển thị | PASS |  |
| H38 | 4.8 bước 1 (TASK-1392) | Cây có thêm nhóm mã AA cùng hạng mục của nhóm. Cách kiểm: Test (`expense-item-view.test.ts`) | Nhóm CP và hạng mục của nhóm đứng đầu, rồi tới AA; các nhóm sau CP sắp theo mã | PASS |  |
| E45 | Xóa, QT-93 b (TASK-1392) | Xóa nhóm mã AA khi cây còn CP, KD, VP. Cách kiểm: Test (`expense-item-view.test.ts`) | Chọn sẵn nhóm KD ở ngay dưới, không chọn CP | PASS |  |
| R73 | Sửa, xóa 2c (TASK-1392) | Máy chủ từ chối sửa hoặc xóa CP-DUAN. Cách kiểm: Test (`expense-item-error-text.test.ts`) | Câu "Hạng mục Chi phí cho dự án do hệ thống quản lý nên không sửa, không xóa được. Hãy chọn hạng mục khác" | PASS |  |
| R74 | Ngừng dùng 1c (TASK-1392) | Máy chủ từ chối ngừng dùng CP-DUAN. Cách kiểm: Test (`expense-item-error-text.test.ts`) | Câu "Hạng mục Chi phí cho dự án do hệ thống quản lý nên không ngừng dùng được. Hãy chọn hạng mục khác" | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-buoc-1-loi-vao-danh-muc.png: trang Lối vào Danh mục có nhóm Chi phí với mục Hạng mục chi phí.
- artifacts/man-hinh-buoc-1-chi-tiet-hang-muc.png: trang chi tiết một hạng mục, đủ ba ô Thông tin, Hồ sơ, Điều kiện kích hoạt.
- artifacts/vai-tro-buoc-1-chi-xem-cay-hang-muc.png: người chỉ có quyền Xem (claude.view) thấy cây, không có nút nào.
- artifacts/vai-tro-buoc-2-ke-toan-truong-du-quyen.png: Kế toán trưởng (claude.ktt) thấy đủ nút Thêm, Xuất, Sửa, Kích hoạt, Ngừng dùng, Dùng lại, Xóa.
- Ảnh chụp ở cửa sổ đầy đủ rộng 1728px (màn hình laptop). Case gửi thẳng, đồng thời, phân quyền qua API (R02, R06 đến R09, R14, R15, R20, R32 đến R37, R41, R42, R44 đến R48, R51 đến R55, E01 đến E05, E19, E21 đến E24, R57, H20, H21) chạy bằng HTTP thật vào backend, không có ảnh.

## Ghi chú kết quả

- Biểu mẫu báo đủ lỗi 28/12/2026 (đặc tả FIN-02 mục 2.3 dòng 7, 8; FIN-01 mục 6 dòng 8, 17, 19 c, 19 g): case trình duyệt chạy 28/12/2026 trên Chrome với app dựng tại chỗ, Kế toán trưởng của Hoàn Long. Mã lỗi trong báo cáo rà soát 28/12/2026: V2 hộp tự đọc trước khi mở, V9 danh sách chọn đọc lỗi, V20 một lần Lưu hiện mọi ô sai, V21 và T17 ô có độ dài tối đa.
- Bảng của test nằm ở `finny_fe/src/test-utils`: `FIN02_OPENERS` (hộp tự đọc trước khi mở), `FIN02_CHOICES` (danh sách chọn trong biểu mẫu), `FIN02_LIMITED_FIELDS` (ô có độ dài tối đa), `FIN02_DIALOG_SCREENS` (màn giữ hộp thoại).
- H37: Lần chạy trên Chrome dùng biểu mẫu Thêm hạng mục (cùng thành phần với Sửa); phần gõ tới giới hạn kiểm bằng test.
- E43: Ô Mã hạng mục giữ nguyên chữ dán (bộ lọc chỉ bỏ ký tự gõ) nên dấu cách còn trong ô; ô bỏ ký tự khi dán kiểm ở `use-paste-cut.test.tsx`.
- Sửa lỗi lẻ 28/12/2026 (PR #196; đặc tả bản 22596f2, QT-89 p): Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. Mã hạng mục và mã nhóm cũng có dấu nháy dù QT-89 p chỉ kể tên và diễn giải, vì mã cũng do người dùng gõ; chưa có trả lời của BA.
- Sửa lỗi rà soát 28/12/2026 (V18; H32, H33, H34, E34, E35): H32: HM-MOI2 (bản chưa sửa: HM-MOI3), Nợ 811, Có 242. "Xóa" mất ở chữ trên nút của dòng; menu mở từ nút đó vẫn có Xóa, bấm thì máy chủ từ chối. H33, E34, E35: hạng mục LUONG thay cho mã ghi trong case. Hạng mục Ngừng dùng sửa được: chủ dự án chốt 28/12/2026. Trên trình duyệt: Chromium với backend và Postgres thật, không tải lại trang giữa các bước. "Trong 60 giây": màn đích vừa được xem chưa tới 60 giây (ô chọn của bút toán: 5 phút), là điều kiện để lỗi lộ ra. Ảnh `truoc-*` là bản chưa sửa.
- TASK-1247 phần 2, case cũ chạy lại theo đặc tả 4ff10ef: R24, R27, R39. R27 ghi câu bằng mã nhánh; chữ mới "Còn thiếu lý do không được trừ" kiểm ở R61.
- Sửa lỗi lẻ 28/12/2026 (PR #201; đặc tả bản 22596f2): Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. Ô Hồ sơ trống của nhóm, hạng mục không được trừ, LUONG và CP-DUAN chỉ ghi "Chưa có hồ sơ nào.", không thêm câu giải thích vì đặc tả không có câu (dev chọn, chưa có trả lời của BA). "Cùng dạng T18": ô bị máy chủ từ chối hết đỏ, hết câu khi đổi giá trị. Các mã V, T trong case là mã của báo cáo rà soát FIN-02 ngày 28/12/2026.
- Rà soát 28/12/2026, hai người cùng sửa một hạng mục (H35):
  - Kiểm bằng e2e backend, không có ảnh. "Hồ sơ" ở mục 2.3 dòng 6 hiểu là dòng hồ sơ bắt buộc, lưu cùng hạng mục nên đã được so phiên bản của hạng mục.
- Báo mọi ô sai cùng lúc, 28/12/2026 (FIN-01 mục 6 dòng 8): chạy trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. Lỗi chỉ máy chủ biết (mã, tên trùng; nhóm cha hay tài khoản vừa bị ngừng dùng) vẫn báo sau khi các ô tự kiểm đã đúng.
