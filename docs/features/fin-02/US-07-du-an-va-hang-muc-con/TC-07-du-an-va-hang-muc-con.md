Last run: 2026-12-28 (báo mọi ô sai cùng lúc: case mới R61). Trước đó: 2026-12-28 (biểu mẫu báo đủ lỗi 28/12/2026: case mới H28, H29, H30, E30, E31, E32, E33, E34, E35, E36, R62, R63, R64). Trước đó: 2026-12-28 (rà soát 28/12/2026: ô ngày không hợp lệ, case mới H25 đến H27, E27 đến E29, R51 đến R54). Trước đó: 2026-12-28 (giữ dữ liệu đang nhập 28/12/2026: case mới R50). Trước đó: 2026-12-28 (sửa lỗi rà soát 28/12/2026: case mới H24, E26). Trước đó: 2026-12-22
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình, Integration cho lệnh gửi thẳng, ô chọn FIN-13 và case đồng thời) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 4.15 (bản fe3109e, 22/12/2026); docs/product/release-0/fin-02/sequences.md#18-dự-án-và-hạng-mục-con (cũ hơn đặc tả, làm theo đặc tả); issue #42, #44 -->
<!-- Giữ dữ liệu đang nhập (28/12/2026): thêm R50. Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md mục 2.3 dòng 7, 8; docs/r0-fin-01.md bản 22596f2 mục 6 dòng 17, 19 c, 19 d, 19 f, 19 g; MSG-CHUNG-35, MSG-CHUNG-37; FIN-01 UC 4.1 bước 3 và 6a, UC 4.3 2a -->
<!-- Rà soát 28/12/2026 (ô ngày không hợp lệ): thêm H25 đến H27, E27 đến E29, R51 đến R54. Nguồn: finny-tai-lieu-ba bản 22596f2, docs/r0-fin-01.md mục 7 MSG-CHUNG-16 và mục 6 dòng 8; UC 4.15 Bảng 4.15 -->

Dữ liệu dựng sẵn: Kế toán trưởng `claude.test@mindra.vn` tại Hoàn Long (HL) và Mindra (MDR); đối tác An Phát (khách hàng, Đang dùng), Sao Mai (khách hàng, Ngừng dùng), Minh Long (nhà cung cấp, không là khách hàng); người dùng Trưởng bộ phận phát triển (đang hoạt động ở MDR) và Nguyễn Văn B (đã nghỉ việc).
Hạng mục chi phí: CP-DUAN (nạp sẵn); DV-NGOAI (cấp 2, Đang dùng, hồ sơ bắt buộc Hợp đồng, được trừ); CT-PHI (cấp 2, Đang dùng, không được trừ, có lý do); TB-MUA (cấp 2, Ngừng dùng); VP-DIEN (cấp 2, Chưa kích hoạt); nhóm VP. Dự án ở MDR: DA-2027-01 (An Phát, Đang thực hiện, có hạng mục con GD, LT), DA-2027-02 (nội bộ), DA-2027-03 (An Phát, Đã đóng). Dự án ở HL: chưa có.
Vai trò thử quyền ở MDR: Chỉ Xem; Xem + Tạo; Xem + Sửa; Xem + Xóa (ô FIN-02 của ma trận quyền).

Dữ liệu của H25 đến H27, E27 đến E29, R51 đến R54 (rà soát 28/12/2026): Kế toán trưởng ở Hoàn Long. Dự án DA-01 có Ngày bắt đầu 04/01/2027, Ngày kết thúc 30/06/2027.
"Bị từ chối" nghĩa là: không lưu gì, ngày đã lưu trước đó còn nguyên khi mở lại, ô vẫn hiện đúng chữ đã gõ, ô có viền đỏ, dưới ô có câu MSG-CHUNG-16 với tên ô của case. Case nào khác thì ghi rõ.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Trang Dự án, trang chi tiết dự án, biểu mẫu Thêm, Sửa dự án, nút Đóng dự án, Dùng lại, Xóa; biểu mẫu Thêm, Sửa hạng mục con, nút Ngừng dùng, Dùng lại, Xóa hạng mục con; mục ở trang Lối vào Danh mục; ô chọn dự án, hạng mục con của bút toán FIN-13; xóa hạng mục chi phí ở 4.8 | 15/15 | H01 đến H16, R36 |
| Phân vùng | Mã dự án: rỗng, chỉ khoảng trắng, hợp lệ, trùng trong công ty, trùng ở công ty khác, ký tự ngoài danh sách (dán), ký tự ngoài danh sách (gửi thẳng) | 7/7 | R01, R03, H02, R04, E04, R06, R07 |
| Biên | Mã dự án 30, 31; Tên dự án 255, 256; Mã hạng mục con 30, 31; Tên hạng mục con 255, 256 | 8/8 | E01, R08, E02, R09, E03, R27, E03, R28 |
| Phân vùng | Tên dự án: rỗng, hợp lệ | 2/2 | R02, H02 |
| Phân vùng | Khách hàng: trống (nội bộ), khách hàng Đang dùng, khách hàng Ngừng dùng (chọn mới), khách hàng Ngừng dùng đang có (giữ), đối tác không là khách hàng | 5/5 | H03, H02, R10, E12, R10 |
| Phân vùng | Người quản lý: trống, đang hoạt động ở công ty, không hoạt động ở công ty (chọn mới), đã nghỉ đang có (giữ) | 4/4 | H03, H02, R11, H17 |
| Biên | Ngày: kết thúc trước bắt đầu một ngày, bằng ngày bắt đầu, chỉ có ngày kết thúc, không có ngày nào | 4/4 | R05, E07, E07, H03 |
| Phân vùng | Mã hạng mục con: rỗng, hợp lệ, trùng trong dự án, trùng ở dự án khác, ký tự ngoài danh sách | 5/5 | R21, H08, R15, E05, R29 |
| Phân vùng | Tên hạng mục con: trùng nguyên văn, gần trùng (dấu, hoa thường, khoảng trắng thừa), gần trùng hạng mục con Ngừng dùng, trùng ở dự án khác, không trùng | 5/5 | R16, R17, R18, E06, H08 |
| Phân vùng | Loại chi phí: chưa chọn, cấp 2 Đang dùng được trừ, cấp 2 Đang dùng không được trừ, Ngừng dùng, Chưa kích hoạt, CP-DUAN, nhóm cấp 1 | 7/7 | R22, H08, H09, R23, R24, R25, R26 |
| Bảng quyết định | Sửa hạng mục con × loại chi phí: giữ loại đang dùng; đổi sang loại đang dùng; giữ loại Ngừng dùng; đổi sang loại Ngừng dùng khác | 4/4 cột | H10, H10, H19, R30 |
| Bảng quyết định | Thêm hạng mục con × dự án: Đang thực hiện có khách hàng; nội bộ; Đã đóng | 3/3 cột | H08, R20, R19 |
| Trạng thái × thao tác | Dự án: Đang thực hiện, Đã đóng × Sửa, Đóng dự án, Dùng lại, Xóa (chưa dùng, đã dùng) | 5/5 thao tác hợp lệ, 3/3 ô cấm | H04, H05, H06, H07, H18; R13, R31, R32 |
| Trạng thái × thao tác | Hạng mục con (dự án Đang thực hiện): Đang dùng, Ngừng dùng × Sửa, Ngừng dùng, Dùng lại, Xóa (chưa dùng, đã dùng); dự án Đã đóng × Dùng lại hạng mục con | 5/5 thao tác hợp lệ, 4/4 ô cấm | H10, H11, H12, H13, H19; R33, R34, R35, R37 |
| Mục bị khóa | Mã dự án khi đã có bút toán; mã hạng mục con khi đã dùng (ô khóa và gửi thẳng); ô trạng thái trong biểu mẫu Sửa | 5/5 | E15, R14, E16, R38, R12 |
| Bảng quyết định | Ô chọn FIN-13 × dự án: Đang thực hiện có khách hàng của công ty ghi sổ; nội bộ; Đã đóng; của công ty khác; vừa dùng lại | 5/5 cột | H15, R39, R40, R41, H14 |
| Bảng quyết định | Ô chọn FIN-13 × hạng mục con: Đang dùng, loại Đang dùng, đúng dự án; Ngừng dùng; loại chi phí Ngừng dùng; của dự án khác; dự án vừa dùng lại (Đang dùng, Ngừng dùng) | 6/6 cột | H15, R42, H20, R42, E17 |
| Phân vùng | Xóa hạng mục chi phí ở 4.8: đang là loại chi phí của hạng mục con | 1/1 | R36 |
| Danh sách | Mặc định Đang thực hiện, sắp ngày bắt đầu mới nhất; lọc trạng thái, khách hàng; tìm không dấu; không khớp; công ty chưa có dự án; 50, 51 dòng; bấm tiêu đề cột; danh sách theo công ty đang làm việc | 9/9 | H01, E04, E08, E09, E10 |
| Biên | Chọn dòng sau khi xóa (QT-93 b): còn dòng liền trên, xóa dòng đầu, xóa dòng duy nhất | 3/3 | H07, E24, E24 |
| Phân quyền | Chỉ Xem; Tạo; Sửa; Xóa; không có Xem FIN-02; gửi thẳng không có quyền; công ty ngừng hoạt động; x-company-id khác công ty làm việc; bản ghi của công ty khác | 9/9 cột | R43, H02 và R45, H04 và R45, H05, R44, R43, R49, R46, R47 |
| Đồng thời | Hai người thêm cùng mã dự án; hai người thêm hạng mục con cùng tên gần trùng; đóng dự án cùng lúc thêm hạng mục con; xóa dự án cùng lúc ghi bút toán gắn dự án; bấm Đóng dự án hai lần | 5/5 | E18, E19, E20, E21, E22 |
| Phụ thuộc bên ngoài | Mất kết nối khi Lưu | 1/1 | R48 |
| Biểu mẫu | Hủy hoặc Esc khi đã nhập, khi chưa nhập; công ty làm việc đã đổi lúc bấm Lưu | 3/3 | E14, E14, R46 |
| Nhánh của biểu đồ | Thêm dự án: 3c, 3a, 3b, hợp lệ, opt 3d; Thêm hạng mục con: 1c và 1d, 1a và 1b, hợp lệ (đặc tả thêm 1e, 1f, 1g, 1h); Đóng dự án, Dùng lại, Xóa đã dùng (5a), Xóa chưa dùng | 13/13 nhánh | R01, R04, R05, H02, H03, R19, R20, R15, R16, H08, H05, H06, R13, H07 |
| Mốc thời gian | không có (ngày bắt đầu, kết thúc chỉ so với nhau) | — | — |
| Ngoài phạm vi | Kiểm thêm 6 (phiếu chi lấy hồ sơ, dấu được trừ theo loại chi phí) | — | Phiếu thuộc FIN-05, chưa có ở Release 0 |
| Ngoài phạm vi | Nút Xuất ra Excel, hộp xác nhận Dùng lại dự án mà Figma vẽ | — | Đặc tả không có (issue #44) |
| Ngoài phạm vi | Hai người sửa cùng một dự án hoặc hạng mục con (NFR 6) | — | NFR 6 không liệt kê dự án, hạng mục con |
| Câu hỏi mở | không có | — | — |
| Bảng quyết định | Đọc lại trang chi tiết khi bản ghi đã bị xóa (404) (giữ dữ liệu đang nhập 28/12/2026) | 1/1 | R50 |
| Rà soát 28/12/2026 | Ô Ngày bắt đầu, Ngày kết thúc của dự án: trống, ngày thật, gõ sai, dán dạng khác, hai ô cùng sai; phần chung ở US-02 | 10/10 | H25 đến H27, E27 đến E29, R51 đến R54 |
| Rà soát 28/12/2026 | Dữ liệu cũ sau thao tác: tên loại chi phí ở dự án sau khi đổi tên hạng mục; xóa dự án không đọc lại dự án đã xóa | 2/2 | H24, E26 |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính, bước 1 | Kế toán trưởng ở MDR mở Danh mục, bấm mục Dự án | Danh sách dự án của MDR đủ cột mã, tên, khách hàng, người quản lý, ngày bắt đầu, ngày kết thúc, trạng thái; sắp theo ngày bắt đầu mới nhất ở trên; bộ lọc Trạng thái mặc định Đang thực hiện nên không có DA-2027-03; không có nút Xuất ra Excel | PASS | artifacts/H01-buoc-1-danh-sach-mac-dinh.png |
| H02 | Chính, bước 2, 3 | Người có quyền Tạo thêm DA-2027-04, tên "Cổng thanh toán", khách hàng An Phát, người quản lý Trưởng bộ phận phát triển, 04/01/2027 đến 30/06/2027, bấm Lưu | Lưu ở Đang thực hiện; câu báo Đã thêm dự án DA-2027-04; biểu mẫu đóng, dòng mới được chọn sẵn; nhật ký có dòng thêm dự án | PASS | artifacts/H02-buoc-2-nhap-du-an.png, artifacts/H02-buoc-3-da-them-chon-san.png |
| H03 | 3d | Thêm DA-2027-05 chỉ có mã, tên; không khách hàng, người quản lý, ngày | Lưu được ở Đang thực hiện; mở dự án thì không có nút Thêm hạng mục con | PASS | artifacts/H03-buoc-1-luu-chi-ma-ten.png, artifacts/H03-buoc-2-khong-co-nut-them-hang-muc-con.png |
| H04 | Luồng sửa | Người có quyền Sửa mở Sửa DA-2027-01 (chưa có bút toán), đổi tên, khách hàng, ngày kết thúc, người quản lý, bấm Lưu | Ô Trạng thái chỉ xem, ô Mã sửa được; lưu, câu báo Đã lưu dự án DA-2027-01, chọn sẵn dòng; nhật ký ghi giá trị trước và sau | PASS | artifacts/H04-buoc-1-sua-truong.png, artifacts/H04-buoc-2-da-luu-chon-san.png |
| H05 | Bước 4, Đóng dự án | Người có quyền Xóa bấm Đóng dự án ở DA-2027-01 | Hộp hỏi "Đóng dự án DA-2027-01? Chứng từ mới không chọn được dự án này", nút Không và nút Đóng dự án màu chính; bấm Đóng dự án thì sang Đã đóng, câu báo Đã đóng dự án, ô lọc Trạng thái chuyển sang Đã đóng nên dòng hiện và được chọn sẵn (QT-93 a); nhật ký có dòng | PASS | artifacts/H05-buoc-1-hop-hoi-dong-du-an.png, artifacts/H05-buoc-2-da-dong-du-an.png |
| H06 | Bước 4, Dùng lại | Người có quyền Xóa bấm Dùng lại ở DA-2027-03 (lọc Đã đóng) | Không có hộp hỏi; dự án về Đang thực hiện, câu báo Đã dùng lại dự án DA-2027-03, ô lọc chuyển sang Đang thực hiện, chọn sẵn dòng; nhật ký có dòng | PASS | artifacts/H06-buoc-1-loc-da-dong.png, artifacts/H06-buoc-2-da-dung-lai.png |
| H07 | Bước 5 | Người có quyền Xóa bấm Xóa ở DA-2027-05 (chưa dùng), có dự án liền trên trong danh sách | Hộp hỏi theo QT-93 d, nút Xóa tô đỏ; bấm Xóa thì dự án mất khỏi danh sách và database, câu báo Đã xóa dự án, dòng liền trên được chọn sẵn; nhật ký có dòng | PASS | artifacts/H07-buoc-1-hop-hoi-xoa.png, artifacts/H07-buoc-2-da-xoa-chon-dong-tren.png |
| H08 | Hạng mục con bước 1 | Người có quyền Tạo mở DA-2027-01, bấm Thêm hạng mục con, nhập mã TK, tên "Thiết kế logo", chọn loại DV-NGOAI, bấm Lưu | Biểu mẫu có Dự án và Hạng mục CP-DUAN chỉ xem; tính chất Trực tiếp dịch vụ, tài khoản gợi ý 154 chỉ xem; hồ sơ bắt buộc Hợp đồng, được trừ hiện sau khi chọn loại; lưu ở Đang dùng, câu báo Đã thêm hạng mục con, chọn sẵn dòng; nhật ký có dòng | PASS | artifacts/H08-buoc-1-chon-dv-ngoai-hien-ho-so.png, artifacts/H08-buoc-2-da-them-hang-muc-con.png |
| H09 | Bảng 4.15b dòng 7 | Ở biểu mẫu Thêm hạng mục con, lúc đầu chưa chọn loại, rồi chọn CT-PHI | Lúc chưa chọn, ô hồ sơ, được trừ để trống; chọn CT-PHI thì hiện Không được trừ kèm lý do không được trừ, không có hồ sơ bắt buộc | PASS | artifacts/H09-buoc-1-chua-chon-loai-de-trong.png, artifacts/H09-buoc-2-chon-ct-phi-khong-duoc-tru.png |
| H10 | Hạng mục con bước 2 | Người có quyền Sửa sửa GD (chưa dùng): đổi tên thành "Thiết kế giao diện web", đổi loại sang CT-PHI, bấm Lưu | Lưu; câu báo Đã lưu hạng mục con Thiết kế giao diện web; bảng hiện loại chi phí CT-PHI | PASS | artifacts/H10-buoc-1-da-luu-ct-phi.png |
| H11 | Hạng mục con bước 3, Ngừng dùng | LT đã có trên một dòng bút toán; người có quyền Xóa bấm Ngừng dùng ở LT | Dòng LT không có nút Xóa; hộp hỏi theo QT-93 d; bấm Ngừng dùng thì LT sang Ngừng dùng, câu báo Đã ngừng dùng hạng mục con, chọn sẵn dòng | PASS | artifacts/H11-buoc-1-hop-hoi-ngung-dung.png, artifacts/H11-buoc-2-da-ngung-dung.png |
| H12 | Hạng mục con bước 3, Xóa | GD chưa dùng; người có quyền Xóa bấm Xóa ở GD | Dòng GD không có nút Ngừng dùng; hộp hỏi, nút Xóa tô đỏ; bấm Xóa thì GD mất, câu báo Đã xóa hạng mục con | PASS | artifacts/H12-buoc-1-hop-hoi-xoa-hang-muc-con.png, artifacts/H12-buoc-2-da-xoa-hang-muc-con.png |
| H13 | Hạng mục con bước 4 | LT Ngừng dùng, DA-2027-01 Đang thực hiện; người có quyền Xóa bấm Dùng lại ở LT | Không có hộp hỏi; LT về Đang dùng, câu báo Đã dùng lại hạng mục con | PASS | artifacts/H13-buoc-1-da-dung-lai-hang-muc-con.png |
| H14 | Kiểm thêm 2 | DA-2027-03 Đã đóng; người có quyền Xóa bấm Dùng lại, rồi người lập bút toán ở MDR chọn hạng mục CP-DUAN và dự án trên dòng ghi 154 | Dự án về Đang thực hiện; ô Dự án của bút toán có DA-2027-03, lưu nháp được | PASS |  |
| H15 | QT-40 c, QT-57 b | Người lập bút toán ở MDR mở ô chọn dự án và hạng mục con (`GET /accounting-lookups`) | Ô Dự án chỉ có dự án Đang thực hiện có khách hàng của MDR (DA-2027-01), không có DA-2027-02, DA-2027-03; DA-2027-01 chỉ kèm hạng mục con Đang dùng có loại chi phí Đang dùng | PASS |  |
| H16 | 2.3 dòng 16 | Người có quyền Xem FIN-02 mở trang Lối vào Danh mục | Có mục "Dự án" trong nhóm của FIN-02; bấm thì mở trang Danh mục › Dự án | PASS | artifacts/H16-buoc-1-muc-du-an-o-loi-vao.png |
| H17 | Kiểm thêm 3, Bảng 4.15 dòng 5 | DA-2027-01 có người quản lý Nguyễn Văn B, người này nghỉ việc; Kế toán trưởng mở Sửa, đổi tên, bấm Lưu | Ô người quản lý hiện tên Nguyễn Văn B kèm nhãn "Đã nghỉ"; danh sách chọn không có Nguyễn Văn B; lưu được, người quản lý giữ nguyên | PASS | artifacts/H17-buoc-1-danh-sach-nguoi-quan-ly-da-nghi.png, artifacts/H17-buoc-2-o-nguoi-quan-ly-nhan-da-nghi.png, artifacts/H17-buoc-3-luu-giu-nguoi-quan-ly.png |
| H18 | QT-93 g | DA-2027-03 Đã đóng; người có quyền Sửa sửa tên, bấm Lưu | Chỉ ô Tên sửa được, các ô khác chỉ xem; lưu được, trạng thái vẫn Đã đóng; gửi thẳng đổi ô khác thì không lưu, câu QT-93 h | PASS | artifacts/H18-buoc-1-sua-ten-du-an-da-dong.png |
| H19 | Kiểm thêm 8, bước 1g | Loại TB-MUA của hạng mục con TB đang Ngừng dùng; người có quyền Sửa đổi tên TB, giữ loại, bấm Lưu | Lưu được, câu báo Đã lưu hạng mục con; TB vẫn có nhãn "Loại chi phí đã ngừng dùng" | PASS | artifacts/H19-buoc-1-sua-ten-giu-loai-ngung.png |
| H20 | Kiểm thêm 7, bước 1g | Ngừng dùng DV-NGOAI ở 4.9 khi GD đang dùng loại này; mở DA-2027-01, rồi mở ô chọn của bút toán; sau đó Sửa GD sang CT-PHI | GD còn hiện kèm nhãn "Loại chi phí đã ngừng dùng"; ô chọn của bút toán không có GD; sau khi đổi sang CT-PHI, nhãn mất và GD có lại trong ô chọn | PASS | artifacts/H20-buoc-1-gd-nhan-loai-da-ngung.png, artifacts/H20-buoc-2-doi-ct-phi-mat-nhan.png |
| H21 | QT-93 g | LT Ngừng dùng ở DA-2027-01; người có quyền Sửa bấm Sửa ở LT, đổi tên, bấm Lưu | Dòng LT có Sửa và Dùng lại; lưu được, câu báo Đã lưu hạng mục con, LT vẫn Ngừng dùng | PASS | artifacts/H21-buoc-1-lt-ngung-co-sua-dung-lai.png, artifacts/H21-buoc-2-luu-van-ngung-dung.png |
| H22 | Hạng mục con bước 1 | Mở dự án DA-2027-02 chưa có hạng mục con; mở một dự án nội bộ chưa có hạng mục con | Câu "Dự án DA-2027-02 chưa có hạng mục con. Bấm Thêm hạng mục con để khai báo"; dự án nội bộ, dự án Đã đóng chỉ có vế đầu | PASS | artifacts/H22-buoc-1-chua-co-hang-muc-con.png |
| H23 | Figma 681:60177, 1481:76916, 1481:48884, 1481:76484 | So danh sách, trang dự án, biểu mẫu Thêm dự án, Thêm hạng mục con với khung ở cửa sổ 1440 × 900 | Hộp thoại rộng 640px có đường kẻ dưới tiêu đề, ô chọn rộng hết cột, thao tác của dòng là một menu, tên dài bị cắt bằng dấu ba chấm; chỉ khác ở các điểm đặc tả yêu cầu (plan.md) | PASS | artifacts/man-hinh-danh-sach-du-an-mac-dinh.png, artifacts/man-hinh-trang-du-an-mac-dinh.png, artifacts/man-hinh-them-du-an-mac-dinh.png, artifacts/H09-buoc-2-chon-ct-phi-khong-duoc-tru.png |
| H24 | FIN-01 mục 6 dòng 19 a (T14 ý 2) (sửa lỗi rà soát 28/12/2026) | ĐK: dự án DA-01 có hạng mục con dùng loại chi phí là hạng mục VP-THUE. KTT. Bước: 1. Mở chi tiết dự án DA-01: cột Loại chi phí ghi tên cũ của VP-THUE. 2. Trong 60 giây, mở Hạng mục chi phí, Sửa VP-THUE, đổi tên, Lưu. 3. Mở lại chi tiết dự án DA-01 và danh sách Dự án. Cách kiểm: Test (`pages/refresh-after-write.test.tsx`) | Bước 3: Loại chi phí hiện tên mới ở cả hai màn | PASS |  |
| H25 | Bảng 4.15 dòng 6, 7 (rà soát 28/12/2026) | Sửa DA-01: xóa trắng Ngày bắt đầu và Ngày kết thúc, Lưu | Lưu được; danh sách và trang dự án không còn hai ngày | PASS |  |
| H26 | MSG-CHUNG-16 (rà soát 28/12/2026) | Thêm dự án với Ngày bắt đầu 29/02/2028 | Lưu được; dự án hiện 29/02/2028 | PASS |  |
| H27 | MSG-CHUNG-16 (rà soát 28/12/2026) | Sửa DA-01: gõ Ngày kết thúc 31/06/2027, Lưu, rồi mở lịch chọn 29/06/2027, Lưu | Lần đầu bị từ chối; lịch mở ở tháng hiện tại; chọn ngày xong ô hiện 29/06/2027, câu và viền đỏ mất; lần hai lưu được | PASS | artifacts/H27-buoc-3-chon-lai-tu-lich.png |
| E01 | Bảng 4.15 dòng 2 | Thêm dự án mã dài 30 ký tự hợp lệ | Lưu được | PASS | artifacts/E01-buoc-1-ma-30-ten-255.png, artifacts/E01-buoc-2-luu-duoc.png |
| E02 | Bảng 4.15 dòng 3 | Thêm dự án tên dài 255 ký tự | Lưu được | PASS | artifacts/E02-buoc-1-ten-255.png, artifacts/E02-buoc-2-luu-duoc.png |
| E03 | Bảng 4.15b dòng 3, 4 | Thêm hạng mục con mã 30 ký tự, tên 255 ký tự | Lưu được | PASS | artifacts/E03-buoc-1-nhap-ma-30-ten-255.png, artifacts/E03-buoc-2-luu-duoc.png |
| E04 | QT-57 a | MDR có DA-2027-01; Kế toán trưởng chuyển sang HL, thêm DA-2027-01 | Danh sách ở HL không hiện dự án của MDR; lưu được ở HL | PASS | artifacts/E04-buoc-1-hl-them-cung-ma.png |
| E05 | QT-57 c | DA-2027-01 có GD; thêm hạng mục con mã GD vào DA-2027-04 | Lưu được | PASS | artifacts/E05-buoc-1-ma-gd-o-du-an-khac.png |
| E06 | QT-38 c | DA-2027-01 có "Thiết kế giao diện"; thêm hạng mục con cùng tên vào DA-2027-04 | Lưu được | PASS | artifacts/E06-buoc-1-ten-trung-o-du-an-khac.png |
| E07 | 3b, biên | Thêm dự án ngày kết thúc bằng ngày bắt đầu; thêm dự án khác chỉ có ngày kết thúc | Cả hai lưu được | PASS | artifacts/E07-buoc-1-ngay-bang-nhau-luu-duoc.png, artifacts/E07-buoc-2-chi-ngay-ket-thuc-luu-duoc.png |
| E08 | Bước 1 | Lọc Trạng thái Đã đóng, rồi Tất cả; lọc Khách hàng An Phát; gõ "cong thanh toan" vào ô tìm | Đúng các dòng theo từng bộ lọc; tìm không dấu ra DA-2027-04 | PASS | artifacts/E08-buoc-1-loc-da-dong.png, artifacts/E08-buoc-2-loc-tat-ca.png, artifacts/E08-buoc-3-loc-khach-hang-an-phat.png, artifacts/E08-buoc-4-tim-khong-dau.png |
| E09 | Bước 1 | Tìm "khong co"; chuyển sang HL khi HL chưa có dự án | Câu "Không tìm thấy dự án phù hợp"; ở HL câu "Hoàn Long chưa có dự án. Bấm Thêm dự án để khai báo" | PASS | artifacts/E09-buoc-1-khong-tim-thay.png, artifacts/E09-buoc-2-hl-chua-co-du-an.png |
| E10 | NFR 7 | MDR có 51 dự án Đang thực hiện; bấm tiêu đề cột Mã | Trang 1 có 50 dòng, trang 2 có 1 dòng; bấm tiêu đề thì sắp theo mã | PASS | artifacts/E10-buoc-1-trang-1-co-50-dong.png, artifacts/E10-buoc-2-trang-2-co-1-dong.png, artifacts/E10-buoc-3-sap-theo-ma.png |
| E11 | Bước 2 | Mở ô Khách hàng ở biểu mẫu Thêm dự án | Có An Phát; không có Sao Mai (Ngừng dùng) và Minh Long (không là khách hàng) | PASS | artifacts/E11-buoc-1-o-khach-hang.png |
| E12 | QT-02 b | DA-2027-01 có khách hàng Sao Mai từ trước khi Sao Mai Ngừng dùng; sửa tên, giữ khách hàng, bấm Lưu | Lưu được, khách hàng giữ Sao Mai | PASS | artifacts/E12-buoc-1-khach-hang-ngung-dung-dang-co.png, artifacts/E12-buoc-2-luu-giu-sao-mai.png |
| E13 | Luồng sửa, 3d | DA-2027-02 nội bộ; sửa gắn khách hàng An Phát | Lưu; trang dự án có nút Thêm hạng mục con; ô chọn của bút toán có DA-2027-02 | PASS | artifacts/E13-buoc-1-gan-khach-hang-co-nut-them.png |
| E14 | QT-93 i, NFR 8 | Mở Thêm dự án, gõ mã rồi bấm Hủy; lần khác mở rồi bấm Esc ngay | Lần 1 hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?" với Ở lại, Vẫn rời đi; Ở lại giữ dữ liệu. Lần 2 đóng ngay | PASS | artifacts/E14-buoc-1-hoi-o-lai.png, artifacts/E14-buoc-1b-o-lai-giu-du-lieu.png, artifacts/E14-buoc-2-esc-dong-ngay.png |
| E15 | Luồng sửa bước 1 | DA-2027-01 đã có bút toán; mở Sửa | Ô Mã khóa, các ô khác sửa được và lưu được | PASS | artifacts/E15-buoc-1-ma-khoa.png, artifacts/E15-buoc-2-luu-duoc.png |
| E16 | Hạng mục con bước 2 | LT đã có trên bút toán; mở Sửa LT | Ô Mã khóa; đổi tên, đổi loại chi phí lưu được | PASS | artifacts/E16-buoc-1-ma-hang-muc-con-khoa.png, artifacts/E16-buoc-2-luu-duoc.png |
| E17 | QT-58 c | DA-2027-03 có hạng mục con KS Đang dùng và KT Ngừng dùng; dùng lại dự án rồi mở ô chọn của bút toán | Có KS, không có KT; trang dự án có nút Dùng lại ở KT | PASS | artifacts/E17-buoc-1-kt-co-nut-dung-lai.png |
| E18 | QT-57 a, đồng thời | Hai người cùng gửi Thêm dự án DA-2027-09 ở MDR cùng lúc | Một lệnh lưu; lệnh kia nhận câu 3a, chỉ có một dự án DA-2027-09 | PASS |  |
| E19 | QT-38 c, đồng thời | Hai người cùng thêm vào DA-2027-01 hạng mục con "Kiem thu" và "Kiểm thử" cùng lúc | Một lệnh lưu; lệnh kia nhận câu 1b | PASS |  |
| E20 | 1c, đồng thời | Một người đóng DA-2027-01 cùng lúc người khác thêm hạng mục con vào dự án đó | Không có hạng mục con nào được thêm sau khi dự án đã Đã đóng: hoặc thêm trước rồi đóng, hoặc lệnh thêm nhận câu 1c | PASS |  |
| E21 | 5a, đồng thời | Xóa DA-2027-04 (chưa dùng) cùng lúc người khác lưu nháp bút toán gắn DA-2027-04 | Hoặc xóa được và bút toán bị từ chối, hoặc bút toán lưu và lệnh xóa nhận câu 5a; không có dòng bút toán trỏ tới dự án đã xóa | PASS |  |
| E22 | QT-93 e | Bấm Đóng dự án hai lần liền; gửi thẳng lệnh đóng lần hai | Nút mờ khi đang chạy; lệnh thứ hai không làm lại, trả câu trạng thái mới theo QT-93 e; nhật ký chỉ một dòng đóng | PASS | artifacts/E22-buoc-1-bam-hai-lan-mot-dong-nhat-ky.png |
| E23 | Hạng mục con bước 4 | DA-2027-03 Đã đóng; mở trang dự án | Không có nút Thêm hạng mục con; hạng mục con có Sửa (chỉ ô Tên), Ngừng dùng khi đã dùng hoặc Xóa khi chưa dùng, không có Dùng lại | PASS | artifacts/E23-buoc-1-du-an-da-dong-chi-sua-ten.png, artifacts/E23-buoc-2-hang-muc-con-chi-sua-ten.png |
| E24 | QT-93 b | Xóa dự án ở dòng đầu danh sách; ở HL xóa dự án duy nhất | Lần 1 dòng liền dưới được chọn; lần 2 danh sách trống, câu trạng thái trống của bước 1 | PASS | artifacts/E24-buoc-1-xoa-dong-dau-chon-dong-duoi.png, artifacts/E24-buoc-2-hl-xoa-du-an-duy-nhat-trong.png |
| E25 | 1d, luồng sửa | DA-2027-01 có GD; sửa dự án bỏ khách hàng; mở trang dự án; gửi thẳng Sửa GD | Hạng mục con không có nút Sửa (Ngừng dùng, Xóa vẫn theo trạng thái); gửi thẳng Sửa nhận câu 1d | PASS | artifacts/E25-buoc-1-du-an-bo-khach-hang-an-nut-sua.png |
| E26 | QT-93 b (sửa lỗi rà soát 28/12/2026) | ĐK: đang ở trang chi tiết một dự án chưa dùng. Bước: Xóa dự án. Cách kiểm: Test (`lib/refresh-after-write.test.ts`) + Test (`pages/project-detail-page.test.tsx`) | Không có lời gọi GET nào tới dự án vừa xóa (không có 404); về danh sách như hiện nay | PASS |  |
| E27 | mục 6 dòng 8 (rà soát 28/12/2026) | Sau R53 (hai câu đang hiện): sửa Ngày bắt đầu thành 30/06/2027, chưa bấm Lưu | Câu và viền đỏ của Ngày bắt đầu mất ngay; câu của Ngày kết thúc còn | PASS |  |
| E28 | L-008 (rà soát 28/12/2026) | Sửa DA-01: Ngày bắt đầu 30/06/2027, Ngày kết thúc 01/01/2027, Lưu | Chỉ có câu ngày kết thúc trước ngày bắt đầu như hiện nay, không có MSG-CHUNG-16 | PASS |  |
| E29 | MSG-CHUNG-16 (rà soát 28/12/2026) | Sửa DA-01: dán "2027-06-30" vào Ngày bắt đầu, Lưu | Ô hiện 20/27/0630; bị từ chối, tên ô Ngày bắt đầu | PASS |  |
| R01 | 3c | Thêm dự án thiếu mã | Không lưu, câu 3c "Chưa nhập Mã dự án. Hãy nhập Mã dự án" | PASS | artifacts/R01-buoc-1-cau-3c-thieu-ma.png |
| R02 | 3c | Thêm dự án thiếu tên | Không lưu, câu 3c nêu Tên dự án | PASS | artifacts/R02-buoc-1-cau-3c-thieu-ten.png |
| R03 | 3c | Mã chỉ gồm khoảng trắng (gửi thẳng) | Không lưu, câu 3c nêu Mã dự án | PASS | |
| R04 | 3a | Thêm DA-2027-01 ở MDR | Không lưu, câu 3a | PASS | artifacts/R04-buoc-1-cau-3a-trung-ma.png, artifacts/R04-buoc-2-doi-ma-cau-bao-mat.png |
| R05 | 3b | Ngày bắt đầu 05/01/2027, ngày kết thúc 04/01/2027 | Không lưu, câu 3b | PASS | artifacts/R05-buoc-1-cau-3b-ngay-ket-thuc.png |
| R06 | 2.3 dòng 15 | Dán "DA 2027/01" vào ô mã | Ô đánh dấu đỏ, không lưu, câu chung của Mã dự án; gõ ký tự đó thì ô không nhận | PASS | artifacts/R06-buoc-1-dan-ma-sai-o-do.png, artifacts/R06-buoc-2-go-ky-tu-khong-nhan.png |
| R07 | 2.3 dòng 15 | Gửi thẳng Thêm dự án mã "DÁ-01" | Không lưu, câu chung của Mã dự án | PASS | |
| R08 | Bảng 4.15 dòng 2 | Mã 31 ký tự (gửi thẳng) | Không lưu, không có dòng mới | PASS |  |
| R09 | Bảng 4.15 dòng 3 | Tên 256 ký tự (gửi thẳng) | Không lưu, không có dòng mới | PASS |  |
| R10 | Bước 2 | Gửi thẳng Thêm dự án với khách hàng Sao Mai; lần khác với Minh Long | Cả hai không lưu, không có dòng mới | PASS |  |
| R11 | Bảng 4.15 dòng 5 | Gửi thẳng Thêm dự án với người quản lý Nguyễn Văn B (đã nghỉ) | Không lưu, không có dòng mới | PASS |  |
| R12 | Bảng 4.15 dòng 8 | Gửi thẳng Sửa dự án kèm trường trạng thái Đã đóng | Không lưu, 400; trạng thái giữ nguyên | PASS |  |
| R13 | 5a | DA-2027-01 đã có bút toán; người có quyền Xóa bấm Xóa (gửi thẳng nếu nút ẩn) | Không xóa, câu 5a | PASS | artifacts/R13-buoc-1-khong-co-nut-xoa.png |
| R14 | Luồng sửa bước 1, QT-93 h | DA-2027-01 đã có bút toán; gửi thẳng Sửa đổi mã | Không lưu, câu QT-93 h; mã giữ nguyên | PASS |  |
| R15 | Hạng mục con 1a | Thêm hạng mục con mã GD vào DA-2027-01 | Không lưu, câu 1a | PASS | artifacts/R15-buoc-1-cau-1a-trung-ma.png |
| R16 | Hạng mục con 1b | Thêm "Thiết kế giao diện" vào DA-2027-01 | Không lưu, câu 1b | PASS | artifacts/R16-buoc-1-cau-1b-trung-ten.png |
| R17 | Hạng mục con 1b | Thêm "  thiet KE giao  dien " vào DA-2027-01 | Không lưu, câu 1b nêu hạng mục con Thiết kế giao diện | PASS | artifacts/R17-buoc-1-cau-1b-gan-trung.png, artifacts/R17-buoc-2-cau-1b-truoc-khi-sua-ten.png, artifacts/R17-buoc-3-sua-ten-cau-bao-mat.png |
| R18 | Hạng mục con 1b | LT "Lập trình" Ngừng dùng; thêm "lap trinh" | Không lưu, câu 1b nêu Lập trình | PASS | artifacts/R18-buoc-1-cau-1b-gan-trung-ngung-dung.png |
| R19 | Hạng mục con 1c | Mở DA-2027-03 Đã đóng; gửi thẳng Thêm hạng mục con | Không có nút; gửi thẳng không lưu, câu 1c | PASS | artifacts/R19-buoc-1-du-an-da-dong-khong-co-nut.png |
| R20 | Hạng mục con 1d | Mở DA-2027-02 nội bộ; gửi thẳng Thêm hạng mục con | Không có nút; gửi thẳng không lưu, câu 1d | PASS | artifacts/R20-buoc-1-du-an-noi-bo-khong-co-nut.png |
| R21 | Hạng mục con, 3c | Thêm hạng mục con thiếu mã | Không lưu, câu nêu Mã hạng mục con | PASS | artifacts/R21-buoc-1-thieu-ma-hang-muc-con.png |
| R22 | Hạng mục con 1e | Thêm hạng mục con không chọn loại chi phí | Không lưu, câu 1e | PASS | artifacts/R22-buoc-1-cau-1e-chua-chon-loai.png |
| R23 | Hạng mục con 1f | Gửi thẳng Thêm hạng mục con loại TB-MUA (Ngừng dùng) | Ô chọn không có TB-MUA; gửi thẳng không lưu, câu 1f | PASS | artifacts/R23-buoc-1-o-chon-khong-co-loai-ngung-nhom.png |
| R24 | Hạng mục con 1f | Gửi thẳng Thêm hạng mục con loại VP-DIEN (Chưa kích hoạt) | Không lưu, câu 1f với chữ "Chưa kích hoạt" | PASS |  |
| R25 | Hạng mục con 1h | Gửi thẳng Thêm hạng mục con loại CP-DUAN | Ô chọn không có CP-DUAN; gửi thẳng không lưu, câu 1h | PASS |  |
| R26 | Hạng mục con 1h | Gửi thẳng Thêm hạng mục con loại nhóm VP | Ô chọn không có nhóm; gửi thẳng không lưu, câu 1h | PASS |  |
| R27 | Bảng 4.15b dòng 3 | Mã hạng mục con 31 ký tự (gửi thẳng) | Không lưu | PASS |  |
| R28 | Bảng 4.15b dòng 4 | Tên hạng mục con 256 ký tự (gửi thẳng) | Không lưu | PASS |  |
| R29 | 2.3 dòng 15 | Dán "G D" vào ô Mã hạng mục con | Ô đánh dấu đỏ, không lưu, câu chung của Mã hạng mục con | PASS | artifacts/R29-buoc-1-dan-ma-sai-o-do.png |
| R30 | Kiểm thêm 8, 1f | TB có loại TB-MUA Ngừng dùng; sửa TB sang một loại khác cũng Ngừng dùng (gửi thẳng) | Không lưu, câu 1f | PASS |  |
| R31 | QT-93 e | Gửi thẳng Dùng lại DA-2027-01 đang Đang thực hiện | Không đổi gì, câu trạng thái mới theo QT-93 e | PASS |  |
| R32 | Ô cấm | Gửi thẳng Đóng dự án DA-2027-03 đã Đã đóng | Không đổi gì, câu trạng thái mới theo QT-93 e | PASS |  |
| R33 | Ô cấm | GD chưa dùng; gửi thẳng Ngừng dùng rồi Ngừng dùng lần hai; gửi thẳng Dùng lại GD đang Đang dùng | Lần hai và lệnh Dùng lại không đổi gì, câu trạng thái mới theo QT-93 e | PASS |  |
| R34 | Ô cấm, QT-02 | LT đã dùng; gửi thẳng Xóa LT | Không xóa, câu "Hạng mục con đã được dùng nên không xóa được. Hãy ngừng dùng hạng mục con này" (MSG-CHUNG-55) | PASS |  |
| R35 | Ô cấm, 1c | DA-2027-03 Đã đóng, KT Ngừng dùng; gửi thẳng Dùng lại KT | Không đổi, câu 1c | PASS |  |
| R36 | QT-02 a | DV-NGOAI là loại chi phí của GD; người có quyền Xóa xóa DV-NGOAI ở trang Hạng mục chi phí | Không xóa, câu xóa bị chặn của 4.8 (đã có trên danh mục khác) | PASS | artifacts/R36-buoc-1-xoa-dv-ngoai-bi-chan.png |
| R37 | Ô cấm | Gửi thẳng Sửa hoặc Xóa hạng mục con của DA-2027-01 qua đường dẫn của DA-2027-04 | 404, không đổi gì | PASS |  |
| R38 | Hạng mục con bước 2, QT-93 h | LT đã dùng; gửi thẳng Sửa đổi mã | Không lưu, câu QT-93 h | PASS |  |
| R39 | 3d, QT-40 b | Gửi thẳng lưu nháp bút toán dòng CP-DUAN gắn DA-2027-02 nội bộ | Không lưu, câu 3d | PASS |  |
| R40 | QT-02 b | Gửi thẳng lưu nháp bút toán gắn DA-2027-03 Đã đóng | Không lưu, câu dự án không còn chọn được của FIN-13 | PASS |  |
| R41 | Kiểm thêm 1, QT-57 b | MDR có DA-2027-01; lập bút toán ở HL, gửi thẳng gắn DA-2027-01 | Ô chọn ở HL không có dự án này; gửi thẳng không lưu | PASS |  |
| R42 | QT-40 c, 1g | Gửi thẳng bút toán gắn DA-2027-01 với hạng mục con LT Ngừng dùng; lần khác với GD có loại DV-NGOAI Ngừng dùng; lần khác với hạng mục con của DA-2027-04 | Cả ba không lưu | PASS |  |
| R43 | QT-63, NFR 14 | Người Chỉ Xem mở trang Dự án và trang dự án; gửi thẳng Thêm, Sửa, Đóng, Xóa dự án và Thêm hạng mục con | Không có nút ghi nào; mỗi lệnh gửi thẳng không đổi gì, câu NFR 14 | PASS | artifacts/R43-buoc-1-chi-xem-danh-sach.png, artifacts/R43-buoc-2-chi-xem-trang-du-an.png |
| R44 | QT-63, 2.3 dòng 16 | Người không có quyền Xem FIN-02 mở đường dẫn Danh mục › Dự án | Trang Lối vào không có mục Dự án; mở đường dẫn bị từ chối, nhật ký có dòng Bị từ chối | PASS | artifacts/R44-buoc-1-loi-vao-khong-co-du-an.png, artifacts/R44-buoc-2-mo-duong-dan-bi-tu-choi.png |
| R45 | QT-63 b | Người Xem + Tạo mở dự án; người Xem + Sửa mở trang Dự án | Người có Tạo thấy Thêm dự án, Thêm hạng mục con, không thấy Sửa, Đóng, Xóa; người có Sửa thấy Sửa, không thấy Thêm; gửi thẳng ngoài quyền bị từ chối câu NFR 14 | PASS | artifacts/R45-buoc-1-xem-tao-danh-sach.png, artifacts/R45-buoc-2-xem-tao-trang-du-an.png, artifacts/R45-buoc-3-xem-sua-danh-sach.png |
| R46 | NFR 9 | Mở Thêm dự án ở MDR, chuyển sang HL ở tab khác, quay lại bấm Lưu | Không lưu, câu "Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu" | PASS | artifacts/R46-buoc-1-tab-khac-da-chuyen-hl.png, artifacts/R46-buoc-2-cau-doi-cong-ty.png |
| R47 | QT-57 | Làm việc ở HL, gửi thẳng Sửa, Đóng, Xóa DA-2027-01 của MDR | 404, không đổi gì | PASS |  |
| R48 | NFR 7 | Mất mạng rồi bấm Lưu ở Thêm dự án | Câu mất kết nối của NFR 7; dữ liệu đã nhập giữ nguyên trên biểu mẫu | PASS | artifacts/R48-buoc-1-nhap-truoc-khi-mat-ket-noi.png, artifacts/R48-buoc-2-mat-ket-noi.png, artifacts/R48-buoc-3-trinh-duyet-mat-mang.png, artifacts/R48-buoc-4-co-mang-lai-khong-tu-luu.png |
| R49 | FIN-01 QT-16 | MDR ngừng hoạt động; Kế toán trưởng mở trang Dự án, gửi thẳng Thêm dự án | Chỉ xem, không có nút ghi; gửi thẳng bị từ chối, không có dòng mới | PASS | artifacts/R49-buoc-1-cong-ty-ngung-hoat-dong-chi-xem.png, artifacts/R49-buoc-2-trang-du-an-chi-xem.png |
| R50 | C4, 404 (giữ dữ liệu đang nhập 28/12/2026) | Áp cho trang chi tiết dự án và trang chi tiết hạng mục chi phí (US-06). (test) Trang chi tiết dự án, hạng mục chi phí đang hiện dữ liệu; bản ghi bị xóa ở phiên khác; đọc lại trả 404 | Trang đổi sang trang không tìm thấy như hiện nay | PASS |  |
| R51 | MSG-CHUNG-16 (rà soát 28/12/2026) | Thêm dự án: gõ Ngày bắt đầu 31/06/2027, Lưu | Bị từ chối, tên ô Ngày bắt đầu; không có dự án mới | PASS | artifacts/R51-buoc-2-them-du-an.png |
| R52 | MSG-CHUNG-16 (rà soát 28/12/2026) | Sửa DA-01: gõ Ngày kết thúc 31/06/2027, Lưu | Bị từ chối, tên ô Ngày kết thúc; mở lại vẫn 30/06/2027 | PASS |  |
| R53 | mục 6 dòng 8 (rà soát 28/12/2026) | Sửa DA-01: Ngày bắt đầu 31/06/2027 và Ngày kết thúc 31/04/2027, Lưu | Hai câu MSG-CHUNG-16, mỗi ô một câu đúng tên; không có câu so hai ngày | PASS | artifacts/R53-buoc-2-sua-du-an-hai-o-sai.png |
| R54 | MSG-CHUNG-16 (rà soát 28/12/2026) | Sửa DA-01: gõ Ngày bắt đầu 29/02/2027, Lưu | Bị từ chối, tên ô Ngày bắt đầu | PASS |  |
| H28 | V9, dòng 7 (biểu mẫu báo đủ lỗi 28/12/2026) | Dự án, lần đọc danh sách chọn của biểu mẫu bị lỗi; bấm "Thêm dự án", gõ Tên; bỏ chặn; bấm "Tải lại" trong hộp. Cách kiểm: Trình duyệt + Test (`fin02-choices.test.tsx`) | Biểu mẫu mở, trong hộp có câu báo và nút "Tải lại"; sau khi bấm câu báo mất, ô Khách hàng và Người phụ trách có lựa chọn, Tên đã gõ còn | PASS | artifacts/H28-buoc-1-cau-bao.png, artifacts/H28-buoc-2-het-bao.png |
| H29 | V9 (biểu mẫu báo đủ lỗi 28/12/2026) | Với từng dòng của bảng `FIN02_CHOICES`: mở biểu mẫu khi lần đọc đó lỗi; rồi "Tải lại" khi đọc được. Cách kiểm: Test (`fin02-choices.test.tsx`) | Mỗi biểu mẫu: có câu báo và nút "Tải lại" trong biểu mẫu; đọc lại được thì hết câu, có lựa chọn | PASS |  |
| H30 | V21, dòng 8 (biểu mẫu báo đủ lỗi 28/12/2026) | Thêm dự án, dán 31 ký tự hợp lệ vào Mã dự án. Cách kiểm: Trình duyệt + Test (`fin02-fields.test.tsx`) | Ô giữ 30 ký tự, dưới ô hiện câu NFR 8 nêu Mã dự án và 30 | PASS | artifacts/H30-buoc-1-da-cat.png |
| E30 | V9 (biểu mẫu báo đủ lỗi 28/12/2026) | Thêm hạng mục con khi lần đọc danh sách chọn chậm. Cách kiểm: Test (`fin02-choices.test.tsx`) | Biểu mẫu mở ngay, có dấu chờ của danh sách trong biểu mẫu; đọc xong thì dấu chờ mất, ô Loại chi phí có lựa chọn | PASS |  |
| E31 | V9 (biểu mẫu báo đủ lỗi 28/12/2026) | Sửa dự án đang có Khách hàng và Người phụ trách, lần đọc danh sách chọn lỗi. Cách kiểm: Test (`fin02-choices.test.tsx`) | Hai ô vẫn hiện giá trị đang lưu; có câu báo và "Tải lại"; không ô nào bị xóa | PASS |  |
| E32 | V9, 19 c (biểu mẫu báo đủ lỗi 28/12/2026) | Biểu mẫu đang báo danh sách chọn đọc lỗi, điền các ô khác rồi bấm Lưu. Cách kiểm: Test (`fin02-choices.test.tsx`) | Các ô được kiểm như thường; hộp và dữ liệu đã nhập còn; không gửi yêu cầu lưu khi ô bắt buộc của danh sách còn trống | PASS |  |
| E33 | V21 (biểu mẫu báo đủ lỗi 28/12/2026) | Mã dự án: dán 35 ký tự có một ký tự ngoài quy tắc trong 30 ký tự đầu. Cách kiểm: Test (`fin02-fields.test.tsx`) | Ô giữ 30 ký tự như đã dán; hiện câu luật ký tự (đỏ) và câu đã cắt | PASS |  |
| E34 | V21 (biểu mẫu báo đủ lỗi 28/12/2026) | Sửa dự án đã dùng (Mã chỉ đọc), dán vào ô Mã. Cách kiểm: Test (`fin02-fields.test.tsx`) | Ô không đổi, không có câu | PASS |  |
| E35 | Lưu muộn, trang chi tiết (biểu mẫu báo đủ lỗi 28/12/2026) | Trang chi tiết dự án, trang chi tiết hạng mục: "lưu muộn", mở lại Sửa và gõ. Cách kiểm: Test (`fin02-late-saves.test.tsx`) | Biểu mẫu mở lại còn nguyên, có câu đã lưu, không chuyển trang | PASS |  |
| E36 | Xóa, QT-93 b (biểu mẫu báo đủ lỗi 28/12/2026) | Trang chi tiết một dự án chưa dùng: như US-06 E44. Cách kiểm: Test (`project-detail-page.test.tsx`) | Có câu đã xóa; về danh sách dự án, không dừng ở trang "không tìm thấy" | PASS |  |
| R62 | V9, MSG-CHUNG-35 (biểu mẫu báo đủ lỗi 28/12/2026) | Chi tiết dự án, mất mạng; bấm "Thêm hạng mục con". Cách kiểm: Trình duyệt + Test (`fin02-choices.test.tsx`) | Biểu mẫu mở, trong hộp có MSG-CHUNG-35 và "Tải lại"; không có câu "Dữ liệu chưa được lưu" | PASS | artifacts/R62-buoc-1-mat-mang.png |
| R63 | V9 (biểu mẫu báo đủ lỗi 28/12/2026) | Lần đọc danh sách chọn trả dữ liệu sai dạng. Cách kiểm: Test (`fin02-choices.test.tsx`) | Câu lỗi của màn kèm "Tải lại" trong biểu mẫu; biểu mẫu không vỡ | PASS |  |
| R64 | V21 (biểu mẫu báo đủ lỗi 28/12/2026) | Gửi thẳng mã dự án 31 ký tự tới máy chủ. Cách kiểm: Test e2e (`projects.e2e-spec.ts`) | Từ chối như trước lần sửa này; không lưu | PASS |  |
| R61 | Bảng 4.15 dòng 5, FIN-01 mục 6 dòng 8 (báo mọi ô sai cùng lúc, 28/12/2026) | Sửa dự án, máy chủ từ chối người quản lý vì không còn chọn được; lần khác từ chối vì bỏ trống Khách hàng (R17). Cách kiểm: Test (`projects-page.test.tsx`) | Ô Người quản lý dự án, ô Khách hàng đỏ, câu nằm dưới ô | PASS |  |

## Ảnh chụp

- artifacts/man-hinh-danh-sach-du-an-mac-dinh.png: trang Dự án của MDR ở trạng thái mặc định (lọc Đang thực hiện), Kế toán trưởng đủ quyền.
- artifacts/man-hinh-danh-sach-du-an-rong.png: trang Dự án của HL khi chưa có dự án nào (trạng thái rỗng).
- artifacts/man-hinh-danh-sach-du-an-khong-khop.png: trang Dự án khi ô tìm không khớp dòng nào.
- artifacts/man-hinh-them-du-an-mac-dinh.png: biểu mẫu Thêm dự án lúc mới mở.
- artifacts/man-hinh-sua-du-an-mac-dinh.png: biểu mẫu Sửa dự án DA-2027-01, ô Trạng thái chỉ xem.
- artifacts/man-hinh-trang-du-an-mac-dinh.png: trang dự án DA-2027-01 có bảng hạng mục con, nhãn "Loại chi phí đã ngừng dùng" ở TB.
- artifacts/man-hinh-trang-du-an-rong.png: trang dự án nội bộ chưa có hạng mục con, không có nút Thêm hạng mục con.
- artifacts/man-hinh-trang-du-an-da-dong.png: trang dự án DA-2027-03 Đã đóng, hạng mục con chỉ sửa được tên, ngừng dùng hoặc xóa.
- artifacts/man-hinh-sua-hang-muc-con-mac-dinh.png: biểu mẫu Sửa hạng mục con GD.
- artifacts/vai-tro-du-quyen-trang-du-an.png: trang dự án với Kế toán trưởng đủ quyền FIN-02: có Sửa, Đóng dự án, Thêm hạng mục con, Sửa, Xóa ở hạng mục con.
- artifacts/vai-tro-chi-xem-danh-sach-du-an.png: trang Dự án với người chỉ có quyền Xem FIN-02: không có nút ghi.
- artifacts/vai-tro-chi-xem-trang-du-an.png: trang dự án với người chỉ có quyền Xem: không có nút ghi.
- artifacts/vai-tro-xem-xoa-trang-du-an.png: trang dự án với người có Xem và Xóa: có Đóng dự án, Ngừng dùng, Xóa; không có Sửa, Thêm.

## Ghi chú kết quả

- Biểu mẫu báo đủ lỗi 28/12/2026 (đặc tả FIN-02 mục 2.3 dòng 7, 8; FIN-01 mục 6 dòng 8, 17, 19 c, 19 g): case trình duyệt chạy 28/12/2026 trên Chrome với app dựng tại chỗ, Kế toán trưởng của Hoàn Long. Mã lỗi trong báo cáo rà soát 28/12/2026: V2 hộp tự đọc trước khi mở, V9 danh sách chọn đọc lỗi, V20 một lần Lưu hiện mọi ô sai, V21 và T17 ô có độ dài tối đa.
- "Đọc chậm" là giữ yêu cầu GET của hộp 5 giây; "đọc lỗi" là trả lỗi máy chủ cho yêu cầu đó; "mất mạng" là chế độ offline của trình duyệt.
- "Lưu chậm" là giữ yêu cầu ghi 5 giây. "Lưu muộn" là: sửa một ô, bấm Lưu khi lưu chậm, bấm Hủy, chọn "Vẫn rời đi", mở biểu mẫu Thêm của cùng màn và gõ một ô, rồi chờ lần lưu đầu trả lời.
- Bảng của test nằm ở `finny_fe/src/test-utils`: `FIN02_OPENERS` (hộp tự đọc trước khi mở), `FIN02_CHOICES` (danh sách chọn trong biểu mẫu), `FIN02_LIMITED_FIELDS` (ô có độ dài tối đa), `FIN02_DIALOG_SCREENS` (màn giữ hộp thoại).
- Sửa lỗi rà soát 28/12/2026 (T14; H24, E26): Chỉ chạy bằng test, không có ảnh. H24: test mở trang chi tiết dự án; danh sách Dự án chưa kiểm. "Trong 60 giây": màn đích vừa được xem chưa tới 60 giây.
- Ngày 22/12/2026 chỉ chạy lại các case bị ảnh hưởng bởi đặc tả bản fe3109e và phần sửa giao diện: H01, H05, H06, H07, H09, H11, H12, H18, H22, H23, E09, E23, R04, R46. Ảnh của các case khác chụp ngày 21/12, trước khi sửa bố cục, nên còn hiện nút thao tác rời và hộp thoại hẹp hơn.

- R24 (dữ liệu thay): database chạy thử đã có VP-DIEN ở Đang dùng, nên loại Chưa kích hoạt dùng VP-NUOC "Nước sinh hoạt văn phòng"; câu trả về nêu VP-NUOC kèm "Chưa kích hoạt".
- R30 (dữ liệu thay): loại Ngừng dùng thứ hai là VP-CU "Thuê kho cũ" (có sẵn); hạng mục con LT dùng loại VP-PHANMEM.
- Case giữ dữ liệu đang nhập 28/12/2026 (R50): chạy 28/12/2026 trên nhánh sửa lỗi, backend và frontend cục bộ, Chrome thật mở bằng `pw`; case "(test)" chạy bằng `pnpm test:ci`, 4881 test qua. Dữ liệu: pháp nhân Hoàn Long (HL) và Mindra (MD) với dữ liệu nạp sẵn của develop, năm 2027 đã mở; Kế toán trưởng (KTT) có đủ quyền FIN-02, Tổng giám đốc (TGĐ) của HL.
- Cách ghi của các case này: C4 là lỗi đọc lại không được thay màn hình đang có dữ liệu; C5 là Hủy, Esc hỏi lại khi biểu mẫu đã nhập; C6 là rời biểu mẫu đã nhập bằng menu, đường dẫn, Back, Forward thì hỏi; dòng 7, 8 là mục 2.3 của FIN-02; dòng 17, 19 là mục 6 của FIN-01. "(trình duyệt)" bắt buộc chạy trên Chrome thật bằng `pw` ở `/release` và có ảnh; "(test)" chạy bằng test của frontend, không có ảnh. "Đọc lại lỗi" là chặn yêu cầu GET của danh sách đang mở (trả 500, hoặc ngắt mạng) rồi chuyển sang cửa sổ khác quá 60 giây và quay lại. "Đã nhập" là đã đổi ít nhất một ô so với lúc mở.
- Tệp test của các case này, trong `finny_fe/src`: `fin02-reads.test.tsx` (R50).
- Rà soát 28/12/2026, ô ngày không hợp lệ (H25 đến H27, E27 đến E29, R51 đến R54):
  - Chạy trên Chrome với máy chủ và Postgres thật ngày 28/12/2026: R51, R53, E27, H26, H25 (chỉ Ngày kết thúc), H27. Các case khác chỉ có test tự động.
  - H27: ngày chọn từ lịch là 28/12/2026, trước Ngày bắt đầu của dữ liệu dựng, nên câu MSG-CHUNG-16 mất và hiện câu so hai ngày; phần lưu được kiểm bằng test tự động.
- Báo mọi ô sai cùng lúc, 28/12/2026 (FIN-01 mục 6 dòng 8): chạy trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. Hạng mục con (R22) vốn đã báo đủ Mã, Tên, Loại chi phí cùng lúc, chỉ thêm test. Khách hàng, Người quản lý chỉ máy chủ biết còn chọn được hay không nên chỉ sửa viền đỏ.
