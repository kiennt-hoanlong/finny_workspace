# FIN-02 — Danh mục kế toán

Đặc tả nguồn: [docs/product/release-0/fin-02/](../../product/release-0/fin-02/README.md) (use case, [quy tắc](../../product/release-0/fin-02/rules.md), [biểu đồ tuần tự](../../product/release-0/fin-02/sequences.md), [kế hoạch database](../../product/release-0/fin-02/database.md)). Figma: page FIN-02 của file `7PUbmoUj7hNky7AcbRKt8d`, node `383:697`.

Release 0 gồm 17 use case (4.1 đến 4.13, 4.15, 4.16, 4.17, 4.19), chia 11 story (chốt lại 16/12/2026). Use case 4.13 chỉ làm phần loại tiền: không có danh mục tỷ giá, tỷ giá tính từ số tiền Việt chia số tiền ngoại tệ trên bút toán. Mỗi story là một đợt migration và một task Tasky; story sau chỉ phụ thuộc story trước.

## Stories

| Thứ tự | Story | Tasky | Phạm vi | Phụ thuộc | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [US-01-he-thong-tai-khoan](US-01-he-thong-tai-khoan/US-01-he-thong-tai-khoan.md) | TASK-1155, TASK-1247 | Hệ thống tài khoản: xem, tìm, xuất; thêm, sửa, ngừng dùng, dùng lại, xóa (UC 4.1, 4.2) | FIN-01 US-01, US-03 | DRAFT 24/12/2026 (TASK-1247 phần 2, đặc tả 4ff10ef): 30 case mới (H21 đến H30, E15 đến E21, R25 đến R37) PASS, H20 chuyển BYPASS; chạy lại 15 case cũ PASS; tổng 89 case (30 HAPPY, 21 EDGE, 38 ERROR): 80 PASS, 8 PENDING (H18, H19, E12 đến E14, R22 đến R24 có từ trước), 1 BYPASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247, phần 2. Trước đó: DONE; [TC](US-01-he-thong-tai-khoan/TC-01-he-thong-tai-khoan.md) 17 HAPPY, 11 EDGE, 22 ERROR; release 2026-12-17: 50 PASS; nạp sẵn 195 tài khoản; e2e backend 18/12 pass |
| 2 | [US-02-nam-tai-chinh-va-ky](US-02-nam-tai-chinh-va-ky/US-02-nam-tai-chinh-va-ky.md) | TASK-1218, TASK-1247 | Năm tài chính và kỳ: mở năm và sinh kỳ, kỳ đầu tiên dùng Finny, sửa, xóa năm, điền ngày phát hành lần đầu (UC 4.3) | 1, FIN-01 US-01, US-03 | DONE 23/12/2026 (TASK-1247, cập nhật chữ theo đặc tả fb1f16c: H18 và H11 chạy lại PASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md)); [TC](US-02-nam-tai-chinh-va-ky/TC-02-nam-tai-chinh-va-ky.md) 18 HAPPY, 17 EDGE, 33 ERROR; release 2026-12-17: 67 PASS; e2e backend 18/12 pass; chưa merge |
| 3 | [US-03-loai-tien-va-nguon-tien](US-03-loai-tien-va-nguon-tien/US-03-loai-tien-va-nguon-tien.md) | TASK-1219, TASK-1247 | UC 4.13 phần loại tiền, UC 4.16, QT-83 (màn hình xác nhận theo FIN-21 UC 4.9) | 1 | DONE 24/12/2026 (TASK-1247 phần 3, liên kết Xem sổ: 6 case mới H110 đến H113, R114, R115 PASS; phần 2, đặc tả 4ff10ef: 34 case mới PASS, 31 case cũ chạy lại PASS); tổng 222 case: 215 PASS, 7 BYPASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247, phần 2; issue #80, #82 BA đã trả lời (#82 làm ở việc 52). Trước đó: DONE 23/12/2026 (TASK-1247, cập nhật chữ theo đặc tả fb1f16c: H98 đến H105, R91 đến R93 PASS, chạy lại 11 case cũ PASS; R43b chuyển BYPASS; kế hoạch ở [plan](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247); [TC](US-03-loai-tien-va-nguon-tien/TC-03-loai-tien-va-nguon-tien.md) 182 case; release 2026-12-18: 169 PASS, 2 BYPASS (H93, H97: lỗi có sẵn của FIN-01); [plan](US-03-loai-tien-va-nguon-tien/plan.md); e2e backend chưa chạy; chưa merge |
| 4 | [US-04-quy-che-va-chinh-sach-ke-toan](US-04-quy-che-va-chinh-sach-ke-toan/US-04-quy-che-va-chinh-sach-ke-toan.md) | TASK-1220, TASK-1247 | UC 4.7; phần để lại của US-01 (UC 4.2 nhánh 4e, luồng sửa 3a); Số ngày nhắc lại cho đề nghị của story 3 và FIN-03 | 1, 2, 3 | DRAFT 24/12/2026 (TASK-1247 phần 2, đặc tả 4ff10ef): 11 case mới (H63 đến H65, E53 đến E55, R66 đến R70) PASS, H53 chuyển BYPASS; chạy lại 10 case cũ PASS; tổng 127 case (41 HAPPY, 32 EDGE, 54 ERROR): 70 PASS, 54 PENDING (có từ trước), 3 BYPASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247, phần 2; issue #30 đã trả lời (chọn B), issue #81 BA đã trả lời, giữ như code. Trước đó: TASK-1247 (23/12/2026, cập nhật chữ theo đặc tả fb1f16c): H61, H62, R63 đến R65 PASS, chạy lại H06, R23 PASS; R41, R42 chuyển BYPASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md). Đã có [TC](US-04-quy-che-va-chinh-sach-ke-toan/TC-04-quy-che-va-chinh-sach-ke-toan.md) (38 HAPPY, 29 EDGE, 49 ERROR) và [plan](US-04-quy-che-va-chinh-sach-ke-toan/plan.md). DRAFT: release 18/12/2026 chạy 57 case, 57 PASS (sáu case FAIL lần đầu đã sửa và chạy lại), 54 PENDING; e2e backend chưa chạy; issue #30 còn mở, không chặn |
| 5 | [US-05-khoa-va-mo-lai-ky](US-05-khoa-va-mo-lai-ky/US-05-khoa-va-mo-lai-ky.md) | TASK-1221, TASK-1247 | UC 4.4; UC 4.3 nhánh 3c (sửa ngày phát hành, thay tệp báo cáo tài chính đã nộp, chờ Tổng giám đốc xác nhận), chốt 18/12/2026; phần để lại của US-02 (bộ lọc kỳ, nhắc ngày phát hành mỗi tuần); nhắc kỳ quá hạn khóa (QT-86) | 2, 3, 4 | DONE 24/12/2026 (TASK-1247 phần 2, đặc tả 4ff10ef): 9 case mới (H42 đến H46, E42 đến E44, R40) PASS; chạy lại 14 case cũ PASS; tổng 130 case (46 HAPPY, 44 EDGE, 40 ERROR): 126 PASS, 4 BYPASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247, phần 2; issue #54 đã trả lời (chọn B), làm ở việc 29. Trước đó: DONE 23/12/2026 (TASK-1247, cập nhật chữ theo đặc tả fb1f16c: H40, H41 PASS, chạy lại H19 PASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md)); [TC](US-05-khoa-va-mo-lai-ky/TC-05-khoa-va-mo-lai-ky.md) 121 case (41 HAPPY, 41 EDGE, 39 ERROR): 117 PASS, 4 BYPASS; release 2026-12-21, release lại cùng ngày sau khi nối FIN-13 và cập nhật đặc tả ac14a21 (95 case chạy lại PASS); [plan](US-05-khoa-va-mo-lai-ky/plan.md); còn chờ FIN-21: điều kiện (g), Kiểm tra sổ mở sự cố, lưu trữ tệp, xem Việc để lại; issue #51, #52, #54 chờ BA; PR #140 |
| 6 | [US-06-hang-muc-chi-phi](US-06-hang-muc-chi-phi/US-06-hang-muc-chi-phi.md) | TASK-1222, TASK-1247 | UC 4.8, 4.9; nạp sẵn nhóm CP, CP-DUAN, LUONG; phần UC 4.2 nhánh 1c cho hạng mục chi phí | 1 | DONE 24/12/2026 (TASK-1247 phần 2, đặc tả 4ff10ef): 4 case mới (E30, R61 đến R63) PASS; chạy lại 3 case cũ PASS; tổng 120 case (27 HAPPY, 30 EDGE, 63 ERROR): 120 PASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247, phần 2. Trước đó: DONE 23/12/2026 (TASK-1247, cập nhật chữ theo đặc tả fb1f16c: R60 PASS, chạy lại R44, R46 PASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md)); [TC](US-06-hang-muc-chi-phi/TC-06-hang-muc-chi-phi.md) 27 HAPPY, 29 EDGE, 60 ERROR; release 2026-12-22: 115 PASS, theo đặc tả bản fe3109e; [plan](US-06-hang-muc-chi-phi/plan.md); issue #41, #42 đã trả lời; e2e backend xanh ở CI của PR #141; chưa merge |
| 7 | [US-07-du-an-va-hang-muc-con](US-07-du-an-va-hang-muc-con/US-07-du-an-va-hang-muc-con.md) | TASK-1223 | Dự án và hạng mục con: danh sách, thêm, sửa, đóng, dùng lại, xóa dự án; thêm, sửa, ngừng dùng, dùng lại, xóa hạng mục con; ô chọn trên bút toán FIN-13 (UC 4.15) | 6 | DONE; [TC](US-07-du-an-va-hang-muc-con/TC-07-du-an-va-hang-muc-con.md) 23 HAPPY, 25 EDGE, 49 ERROR; release 2026-12-22: 97 PASS, theo đặc tả bản fe3109e; [plan](US-07-du-an-va-hang-muc-con/plan.md); issue #44 đã trả lời; chưa merge |
| 8 | [US-08-loai-chung-tu-va-danh-so](US-08-loai-chung-tu-va-danh-so/US-08-loai-chung-tu-va-danh-so.md) | TASK-1224, TASK-1247 | UC 4.10, 4.17; nạp sẵn Phiếu kế toán; nhãn Thiếu tệp theo ngày bật quy định (QT-46 e) | 4, 5 | DONE 24/12/2026 (TASK-1247 phần 2, đặc tả 4ff10ef): 4 case mới (H40, H41, E32, E33) PASS; chạy lại 4 case cũ PASS; tổng 114 case (36 HAPPY, 33 EDGE, 45 ERROR): 114 PASS; kế hoạch ở [plan của US-03](US-03-loai-tien-va-nguon-tien/plan.md), mục TASK-1247, phần 2. Trước đó: DONE; [TC](US-08-loai-chung-tu-va-danh-so/TC-08-loai-chung-tu-va-danh-so.md) 32 HAPPY, 30 EDGE, 45 ERROR; release 2026-12-22: 107 PASS; [plan](US-08-loai-chung-tu-va-danh-so/plan.md); issue #53 (Figma); e2e backend chưa chạy; chưa merge |
| 9 | [US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh](US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh/US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh.md) | TASK-1225 | UC 4.11, 4.12 (trừ điền sẵn tài khoản khi lập chứng từ); nạp sẵn 56 nghiệp vụ mẫu; phần UC 4.2 nhánh 1c cho nghiệp vụ mẫu, tài khoản ngầm định | 1, 6, 8 | DONE; [TC](US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh/TC-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh.md) 24 HAPPY, 32 EDGE, 48 ERROR; release 2026-12-23: 103 PASS, 1 BYPASS (E03); [plan](US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh/plan.md); issue #55 đến #59 ở finny-tai-lieu-ba |
| 10 | [US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien](US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien/US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien.md) | TASK-1226 | UC 4.5, 4.19; nạp sẵn 174 chỉ tiêu B01, B02, B03, 155 dòng gắn và 84 dòng nối; cột và ô Chỉ tiêu lưu chuyển tiền của nghiệp vụ mẫu (UC 4.11, issue #55) | 1, 9, FIN-13 | DONE; [TC](US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien/TC-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien.md) 35 HAPPY, 57 EDGE, 59 ERROR; release 2026-12-23: 151 PASS, chạy lại phần bị ảnh hưởng sau khi tệp dòng gắn đổi thành 155 dòng (issue #77); [plan](US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien/plan.md); theo đặc tả bản fb1f16c và trả lời issue #63, #69 đến #74 ở finny-tai-lieu-ba (23/12/2026, đã trả lời đủ); e2e backend 1376 test pass; chưa merge |
| 11 | [US-11-bang-tra-tai-khoan-misa-cu](US-11-bang-tra-tai-khoan-misa-cu/US-11-bang-tra-tai-khoan-misa-cu.md) | TASK-1227 | UC 4.6 theo đặc tả bản d246e9e (Bảng tra tài khoản MISA cũ): xem, tìm, lọc, sửa tài khoản Finny của dòng tra, xuất Excel, nạp sẵn 118 dòng; service tra và lưu cho màn nhập FIN-13 4.17 (chỉ backend) | 1 | DONE; [TC](US-11-bang-tra-tai-khoan-misa-cu/TC-11-bang-tra-tai-khoan-misa-cu.md) 22 HAPPY, 46 EDGE, 50 ERROR; release 2026-12-23: 113 PASS, 5 BYPASS (E27 đến E30, E32: user bỏ luật phòng hờ khi nạp sẵn), theo đặc tả bản d246e9e; [plan](US-11-bang-tra-tai-khoan-misa-cu/plan.md); issue #64 đến #68 đã trả lời; e2e backend chạy đủ 23/12/2026; chưa merge |
| 12 | [US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12](US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12/US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12.md) | TASK-1263 | Issue #79 ở finny-tai-lieu-ba (rà nghiệp vụ kế toán 23/12/2026), phần làm được ngay: việc 1, 2, 11, 14, 15, 16, 18, 21 (ý a, b), 24 (ý a), 25, 26, 27, 28, 29, 32, 33 trên UC 4.1 đến 4.4, 4.7, 4.8, 4.11, 4.15 đến 4.17; việc 14 thêm lại 24/12/2026 theo trả lời issue #88 | 1 đến 9, FIN-13 | DONE 24/12/2026; [TC](US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12/TC-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12.md) 34 HAPPY, 103 EDGE, 61 ERROR; release 2026-12-24: 198 PASS; e2e backend 24/12 pass (90 bộ, 1.579 test); chưa merge; sau khi merge và deploy phải chạy `node dist/seed-update.js` để PCT có Mẫu tự thiết kế |
| 13 | [US-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12](US-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12/US-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12.md) | TASK-1263 | Issue #79, phần dữ liệu, và issue #77 dữ liệu 1 đến 3: migration ba cột của tài khoản; quy tắc dòng gắn đọc thuộc tính của tài khoản (việc 6, 9 ý a, d); bảy bước của lệnh `seed-update`: thuộc tính tài khoản (33), Tính chất số dư (4) và 4 tài khoản mới, chỉ tiêu 411 và dòng gắn (đổi 12, thêm 9), nghiệp vụ mẫu (29 dòng), bảng nối (thêm 11; xóa 2 dòng 413 chưa chạy), bảng tra (7 dòng) | 1, 9, 10, 11, 12 | DONE 25/12/2026, review vòng 1 PASS; [TC](US-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12/TC-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12.md) 17 HAPPY, 53 EDGE, 17 ERROR, 87 PASS; [plan](US-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12/plan.md); tệp nạp sẵn bản 8d57d9a, đặc tả đối chiếu tới bản 4ce37d6; bước 4b (xóa hai dòng nối 413) viết và test xong nhưng chưa đưa vào danh sách chạy, bước 6 (xóa 4131, 4132) để lại, xem Việc để lại; sau khi merge và deploy phải chạy `node dist/seed-update.js --apply` |
| 14 | [US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky](US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky/US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky.md) | chưa có mã | Hai lỗi: hộp Khóa kỳ, Mở lại kỳ chỉ làm khi bấm nút, phím Enter không làm (mục 2.3 dòng 8); năm đã mở hộp Khóa kỳ vẫn xóa (xóa luôn lượt đối soát của năm), đổi ngày, đổi kỳ đầu tiên được, năm đã có bút toán thì từ chối bằng câu 4a và QT-93 h thay vì lỗi 500 (UC 4.3 luồng sửa 1, 4, 4a; QT-15 c, QT-16) | 2, 5, FIN-13 | IN_PROGRESS 28/12/2026: đã có story, [TC](US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky/TC-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky.md) 10 HAPPY, 11 EDGE, 10 ERROR; 28/12/2026: 30 PASS, 1 FAIL (R17: năm trống còn dòng lệch thì xóa được, chưa sửa ngày được) và [plan](US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky/plan.md); đã sửa code |
| 16 | [US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach](US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach/US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach.md) | chưa có | Lỗi C7, mục 2.3 dòng 6: hai người cùng sửa tham số kiểm soát (lưu ngay và gửi Tổng giám đốc xác nhận), lựa chọn của Tổng giám đốc, lựa chọn chính sách thì người lưu sau không ghi đè và nhận MSG-CHUNG-02, 03; thêm test e2e cho dòng hồ sơ của hạng mục chi phí | 4, 6 | DONE 28/12/2026; [TC](US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach/TC-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach.md) 23 HAPPY, 17 EDGE, 9 ERROR; 28/12/2026: tất cả PASS; [plan](US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach/plan.md); nguyên nhân: sai sót khi code |
| 27 | [US-27-tham-so-va-xac-nhan-tong-giam-doc](US-27-tham-so-va-xac-nhan-tong-giam-doc/US-27-tham-so-va-xac-nhan-tong-giam-doc.md) | chưa có | Gói "tham số và xác nhận của Tổng giám đốc" của rà soát 28/12/2026 (V3, V4, V5 phần tham số, V13, V16, V17, V19, V27, T5): câu khi rút đề nghị đã được quyết; ẩn nút Sửa, Rút đề nghị ở pháp nhân ngừng hoạt động và với người chỉ Xem; MSG-CHUNG-08 ở màn Chính sách kế toán; lựa chọn xác nhận đổi khi hộp Sửa tham số đang mở; Mở bản ghi đích của tham số và nguồn tiền Ngừng dùng; câu của đề nghị bị từ chối; ô Lý do nhiều dòng | 3, 4, 16 | PR A DONE 28/12/2026 (#208); PR B (V13, MSG-CHUNG-21 của máy chủ) đã code, đang review; [TC](US-27-tham-so-va-xac-nhan-tong-giam-doc/TC-27-tham-so-va-xac-nhan-tong-giam-doc.md) 12 HAPPY, 26 EDGE, 25 ERROR: 62 PASS, R12 bỏ; [plan](US-27-tham-so-va-xac-nhan-tong-giam-doc/plan.md); 4 câu hỏi đang trình chủ dự án, code theo đề xuất |

## Việc để lại

Phần của một story đã làm nhưng còn thiếu vì thứ nó cần chưa có. Khi thứ đó có thì quay lại làm tiếp, làm xong thì xóa dòng.

### Chờ bút toán và sổ cái (FIN-13)

Lúc làm US-01 chưa có bút toán nên các luật dưới đây của hệ thống tài khoản chưa có code và chưa có test.

| Từ story | Việc còn thiếu | Nguồn |
| --- | --- | --- |
| US-01 | Sửa tài khoản đã có bút toán: khóa số hiệu, loại, tính chất số dư, cấp trên, phạm vi, pháp nhân; không tắt chiều theo dõi đang bật | UC 4.2 luồng sửa, QT-09 |
| US-01 | Không xóa tài khoản đã có bút toán, hiện câu báo hãy ngừng dùng | UC 4.2 luồng xóa |
| US-01 | Liên kết Xem sổ trong chi tiết tài khoản (câu báo còn số dư đã có ở US-12) | UC 4.1 bước 5 |
| US-02 | Công ty đã có bút toán ghi sổ ở năm khác: khóa ô Kỳ đầu tiên dùng Finny của năm đầu tiên còn trống (năm có bút toán của chính nó đã khóa ở US-14); câu mô tả hộp Sửa cho ca này (issue #16 dòng 5): "Công ty đã có bút toán ghi sổ: kỳ đầu tiên dùng Finny không sửa được." | UC 4.3 luồng sửa 2, QT-14.1 e |
| US-02 | Không xóa năm đã có chứng từ (Release 0 chưa có phiếu; năm đã có bút toán làm ở US-14); công ty đã có bút toán ghi sổ ở năm khác thì không xóa năm chứa kỳ đầu tiên (câu báo ở issue #15) | UC 4.3 nhánh 4a, QT-16 |
| US-01 | Bút toán không chọn được tài khoản Khóa ghi sổ, tài khoản không được hạch toán, tài khoản Ngừng dùng; áp mức kiểm soát lập tay | QT-07, QT-84 |
| US-03 | Khóa loại nguồn, ngân hàng, số tài khoản, loại tiền, tài khoản kế toán khi nguồn tiền đã có dòng bút toán; không xóa nguồn tiền, loại tiền đã có trên bút toán | QT-59 f, QT-02 |

### Chờ FIN-13 xong issue #77 việc 8 (TASK-1306)

| Từ story | Việc còn thiếu | Nguồn |
| --- | --- | --- |
| US-13 | Bước 6 của lệnh `seed-update`: xóa 4131, 4132 khi không còn dòng nào trỏ tới, còn thì chuyển Ngừng dùng, không xóa bút toán (E4); xóa được thì đổi dòng tra 413 ra 413. Kéo theo: 197 tài khoản nạp sẵn, 413 là tài khoản chi tiết nhất, 22 dòng tra chưa có tài khoản Finny. Khi làm: mở lại US-13 bằng yêu cầu thay đổi, thêm case theo append mode | Issue #79 việc 5, mục nạp sẵn 1; plan của US-13 mục Bước 6 |
| US-13 | Đưa bước 4b (xóa hai dòng nối 413, E6) vào danh sách chạy cùng bước 6: thêm `cashFlowMappings413Step` vào `SEED_UPDATE_STEPS`, bước đã viết và test xong (chủ dự án chốt 25/12/2026) | Issue #79 mục nạp sẵn 5; Open questions 1 của US-13 |

### Chờ FIN-21

US-05 đã nối các service khóa kỳ của FIN-13 (điều kiện b, d, h, mã kiểm tra sổ, đóng và mở lại dãy số chứng từ, 21/12/2026). Các phần dưới đây cần chức năng của FIN-21 chưa có nên chưa có code.

| Từ story | Việc còn thiếu | Lý do | Nguồn |
| --- | --- | --- | --- |
| US-05 | Điều kiện (g): kỳ từ 01/2027 cần báo cáo ngoại lệ của kỳ đã được Tổng giám đốc xác nhận xem, câu báo 3g. Kỳ nhập bù trước 01/2027 không cần, đã đúng đặc tả | Chưa có bảng báo cáo ngoại lệ (FIN-21 QT-40) | UC 4.4 Khóa 3g, QT-66 g, kiểm thêm 2, 10 |
| US-05 | Kiểm tra sổ thấy lệch: mở sự cố sửa dữ liệu, không mở thêm và không gửi lại tin khi đã có sự cố cùng loại; đổi câu màn hình và thông báo Bảng 3.1 dòng 4 sang nhánh có FIN-21; lấy mốc mới sau sự cố (thao tác `REBASELINE`, câu khớp theo mốc mới) | Chưa có màn hình kết luận, giải quyết sự cố của FIN-21 4.11; user chốt dùng nhánh chưa có FIN-21 (21/12/2026) | UC 4.4 Kiểm tra sổ 4, 4a, QT-22 g, i, issue #37 |
| US-05 | Tự đưa tệp chỉ gắn với chứng từ của kỳ vào lưu trữ khi khóa kỳ (FIN-13 đã có `findFilesOfPeriodOnly`) | Chưa có lưu trữ của FIN-21 | QT-17 e, FIN-21 QT-28 |
| US-06 | Báo cáo ngoại lệ có dòng đổi tài khoản chi phí gợi ý, dấu được trừ, tính chất chi phí, yếu tố chi phí của hạng mục đã có bút toán | Chưa có báo cáo ngoại lệ hằng tháng (FIN-21 QT-40); story đã lưu nhật ký giá trị trước, sau để báo cáo đọc sau | UC 4.8 Sửa bước 1, QT-41 e, QT-85 |
| US-08 | Báo cáo ngoại lệ hằng tháng nêu: đổi thời hạn lưu trữ, loại chứng từ tự thiết kế lưu bằng "Vẫn lưu", mỗi lần bật, tắt hoặc xóa quy định cần đính kèm, đổi quy tắc đánh số. Story chỉ ghi nhật ký đủ để báo cáo đọc sau | Chưa có bảng báo cáo ngoại lệ (FIN-21 QT-40) | UC 4.10 3b, bước 6, Xóa bước 3; UC 4.17 Đổi từ ngày bước 4; QT-44, QT-46 e, QT-73 g, QT-85 |

### Chờ phiếu đề nghị, phiếu chi (FIN-05)

Release 0 chưa có phiếu nên các phần dưới đây bỏ theo quy ước 2 của issue #38 ở finny-tai-lieu-ba.

| Từ story | Việc còn thiếu | Nguồn |
| --- | --- | --- |
| US-06 | Ngừng dùng hạng mục còn phiếu chưa ghi sổ: hộp xác nhận nêu thêm "Còn 3 phiếu chưa ghi sổ dùng VP-THUE. Các phiếu này vẫn giữ hạng mục" | UC 4.9 Ngừng dùng 1b |
| US-07 | Phiếu chi chọn Chi phí cho dự án, dự án và hạng mục con: hồ sơ bắt buộc và dấu được trừ lấy theo loại chi phí, tính chất và tài khoản gợi ý 154 theo Chi phí cho dự án | UC 4.15 kiểm thêm 6, QT-39 d |

### Chuyển sang FIN-13

Phần đặc tả FIN-02 có nhắc nhưng không làm ở FIN-02, vì không chức năng nào của FIN-02 ghi dữ liệu đó (chốt 16/12/2026).

| Việc | Nguồn |
| --- | --- |
| Bảng bộ đếm số chứng từ (trước gọi là `number_sequences`) và hàm cấp số, kể cả tạo quy tắc đang dùng gợi ý ở lần cấp số đầu tiên | UC 4.17 bước 7, QT-73, QT-74 a đến c |
| Số thứ tự nối tiếp số đã cấp khi quy tắc cũ và mới đều Không đánh lại | QT-73 d |
| Xuất Sổ Nhật ký chung sang MISA của FIN-13 còn đổi số hiệu tài khoản theo `misa_mapping_rules` (đặc tả cũ). Đặc tả bản d246e9e giữ số hiệu như trên version MISA và không dùng bảng tra. User chốt không sửa ở story 11 (23/12/2026). Khi FIN-13 sửa xong thì bỏ được bảng `misa_mapping_rules` và hai cột `parentId`, `status` của `misa_accounts` | QT-89 c, QT-27 c; UC 4.6 kiểm thêm 14 |

### Chờ màn nhập bút toán nhập bù (FIN-13 4.17)

UC 4.17 của FIN-13 chưa có trên develop (kiểm 23/12/2026). US-11 chỉ làm service tra và lưu ở backend, chưa mở route; các phần dưới đây làm cùng màn nhập.

| Từ story | Việc còn thiếu | Nguồn |
| --- | --- | --- |
| US-11 | Màn hình kiểm gọi service tra cho từng dòng của tệp; dòng không tra được thì hiện để kế toán chọn tài khoản Finny, không báo lỗi cả tệp | UC 4.6 mục Cách FIN-13 dùng bảng tra 1, 2, kiểm thêm 4, 13; FIN-13 4.17 ngoại lệ 2e |
| US-11 | Ô "Lưu vào bảng tra" chọn sẵn, gọi service lưu khi lập bút toán Nháp; câu nhắc khi chọn tài khoản riêng của một pháp nhân; lần nhập sau điền sẵn tài khoản Finny của dòng tra | QT-30 g, UC 4.6 ngoại lệ 3d, kiểm thêm 5 đến 8, 15; FIN-13 4.17 ngoại lệ 2s |
| US-11 | Nhắc 2i cần biết tài khoản Finny ứng với tài khoản MISA cũ nào (cột "Tài khoản MISA cũ (Thông tư 133)" của tệp tài khoản, kể cả giá trị theo cấp trên). US-11 chỉ dùng cột này để tính dữ liệu nạp sẵn, không lưu vào database | FIN-13 4.17 ngoại lệ 2i, kiểm thêm 18, 26 |

### Chưa làm theo chốt của user

| Từ story | Việc còn thiếu | Nguồn |
| --- | --- | --- |
| US-01 | Hai người cùng sửa một tài khoản: lệnh sau bị từ chối, không lưu gì, câu "Tài khoản 6417 đã được {họ tên}, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất". Hiện lệnh sau ghi đè lệnh trước | Issue #7 câu 6 ở finny-tai-lieu-ba, FIN-01 mục 6 dòng 7, FIN-02 mục 6 dòng 6; user chốt để lại 17/12/2026 |

### Chờ story khác của FIN-02

| Từ story | Việc còn thiếu | Làm ở |
| --- | --- | --- |
| US-01 | Ngừng dùng và xóa bị chặn khi danh mục khác còn dùng tài khoản (UC 4.2 nhánh 1c) | Mỗi story tạo danh mục trỏ tới tài khoản (3, 6, 9, 11). Story 10 không làm phần ngừng dùng: dòng gắn chỉ tiêu và dòng nối không chặn ngừng dùng tài khoản, xóa vẫn chặn bằng câu 3a (BA trả lời issue #72 ở finny-tai-lieu-ba, 23/12/2026) |

### Chờ phân hệ lập chứng từ và báo cáo ngoại lệ

| Từ story | Việc còn thiếu | Nguồn |
| --- | --- | --- |
| US-09 | Điền sẵn tài khoản khi lập chứng từ theo bốn bậc ưu tiên, và nhánh không tìm thấy dòng khớp (UC 4.12 bước 4, 4a; QT-50 b, c). Release 0 chưa có phân hệ nào gọi | UC 4.12, biểu đồ #21 |
| US-09 | Đưa thay đổi tài khoản ngầm định vào báo cáo ngoại lệ hằng tháng. Hiện chỉ ghi nhật ký có giá trị trước và sau | QT-85, FIN-21 |
