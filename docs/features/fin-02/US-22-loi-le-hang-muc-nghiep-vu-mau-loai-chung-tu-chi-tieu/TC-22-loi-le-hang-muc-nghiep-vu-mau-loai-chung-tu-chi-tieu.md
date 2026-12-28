Last run: 2026-12-28
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-11 (Bảng 4.11b dòng 1, 4e), uc-4-10 (3b), QT-41 b, d và mục 2.3 dòng 15 bản BA 22596f2, FIN-01 mục 6 dòng 8, 17, 19 c, d, issue #69 dòng 16, bảng rà soát 28/12/2026 -->

Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. R04 trên app dùng Phiếu thu; chữ của câu mất kết nối do PR #195 đổi, chạy lại R04 khi PR đó đã merge. R07 trên app dùng tài khoản ngừng dùng thay cho nghiệp vụ mẫu. E2e backend `voucher-types` đạt 31 test (có R08, E05).

Dữ liệu chung: pháp nhân Hoàn Long, Kế toán trưởng (KTT) đủ quyền FIN-02, dữ liệu nạp sẵn của develop. Cột "Cách kiểm": TD = trình duyệt ở `/release`, kèm test tự động; Test = chỉ test tự động.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Phân vùng, biên | Số thứ tự dòng: trống, 0, âm, lẻ, 1, trùng | 6/6 | R01, R02, R03, E01, E09 |
| Phụ thuộc lỗi | Lần lưu sau hộp 3b: mất kết nối, bị từ chối ở một ô, nút Khai báo quy chế | 3/3 | R04, R05 |
| Bảng quyết định | Ô Hồ sơ trống: cấp 1; cấp 2 được trừ; cấp 2 không được trừ; LUONG; CP-DUAN | 5/5 cột | H01, H02, H03, E02 |
| Chuyển trạng thái | Ô bị từ chối: chưa đổi, đã đổi, để trống, một trong hai ô đã đổi; lỗi không thuộc ô nào, không và có ô khác đang sai | 6/6 | R06, R07, E03, E04, E06, E08 |
| Chuyển trạng thái | Ô trống do biểu mẫu báo, giá trị đặt qua ô Tài khoản: trước lần Lưu đầu, sau lần Lưu bị chặn | 2/2 | E07, R09 |
| Chuyển trạng thái | Nghiệp vụ mẫu, câu máy chủ từ chối 4a, 4b, 4c, 4d: chưa đổi, đã đổi | 4/4 câu | R10, R11, R12, R13 |
| Chuyển trạng thái | Dòng thiếu tài khoản sau 4c: xóa rồi thêm dòng trùng số, đổi số thứ tự, thêm dòng khác | 3/3 | R15, R16, R17 |
| Chuyển trạng thái | Ô Tài khoản chi phí gợi ý bị từ chối, Yếu tố chi phí điền tài khoản khác | 1/1 | R14 |
| Phân vùng | Mã loại chứng từ gửi thẳng: hợp lệ, có dấu, khoảng trắng, ký tự khác; mã cũ có dấu | 5/5 | H04, R08, E05 |
| Ngoài phạm vi | Hỏi khi rời biểu mẫu, dán bị cắt, câu cho mọi ô sai, dùng lại và xóa loại chứng từ | — | xem out_of_scope |

| ID  | Nhánh | Cách kiểm | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------- | --------------------- | ---------------- | ------- | --- |
| H01 | QT-41 d | TD | Mở trang chi tiết một nhóm cấp 1 chưa có hồ sơ | Ô Hồ sơ chỉ ghi "Chưa có hồ sơ nào."; không có câu cần hồ sơ bắt buộc; ô Điều kiện kích hoạt vẫn ghi câu của nhóm | PASS (trình duyệt, test) | [ảnh](artifacts/H01-nhom.png) |
| H02 | QT-41 b | TD | Hạng mục cấp 2 có Được trừ là Không, đã có lý do, chưa có hồ sơ; mở trang chi tiết | Ô Hồ sơ chỉ ghi "Chưa có hồ sơ nào."; ô Điều kiện kích hoạt hai dòng, không có dòng hồ sơ | PASS (trình duyệt, test) | [ảnh](artifacts/H02-khong-duoc-tru.png) |
| H03 | QT-41 d, QT-38 d, e1 | TD | Mở trang chi tiết LUONG rồi CP-DUAN (dữ liệu không có hồ sơ; có thì kiểm bằng test) | Cả hai không có câu cần hồ sơ bắt buộc; CP-DUAN không có nút Thêm hồ sơ; không có ô Điều kiện kích hoạt | PASS (trình duyệt, test) | [ảnh](artifacts/H03-luong.png) |
| H04 | 2.3 dòng 15 | Test | Gửi thẳng Thêm loại chứng từ mã "PC-01_a.b" | Lưu được | PASS (test) |  |
| E01 | F1-6 dòng 8 | TD | Thêm nghiệp vụ mẫu ba dòng: xóa trắng Mã nghiệp vụ, dòng 1 số thứ tự trống, dòng 2 số thứ tự 0, dòng 3 đúng; Lưu; rồi gõ 2 vào ô trống | Không gửi gì; câu của Mã dưới ô Mã; dưới bảng có đủ hai câu (trống, không phải số nguyên từ 1), mỗi câu một lần; hai ô số thứ tự sai đỏ, ô dòng 3 và các ô tài khoản không đỏ; gõ 2 thì câu "Chưa nhập" mất ngay, câu kia còn | PASS (trình duyệt, test) | [ảnh](artifacts/E01-so-thu-tu-sai.png) |
| E02 | QT-41 b | TD | Hạng mục cấp 2 được trừ, Chưa kích hoạt, chưa có hồ sơ | Ô Hồ sơ ghi "Chưa có hồ sơ nào." kèm câu cần ít nhất một hồ sơ bắt buộc, có nút Thêm hồ sơ (như trước) | PASS (trình duyệt, test) | [ảnh](artifacts/E02-duoc-tru.png) |
| E03 | #69 dòng 16 | Test | Dòng gắn: máy chủ từ chối đánh dấu hai ô Cách lấy số và Kỳ hạn (thiếu trường, gửi qua biểu mẫu giả lập); đổi Cách lấy số | Ô Cách lấy số hết đỏ; ô Kỳ hạn còn đỏ và mang câu của chính ô Kỳ hạn; không có câu nào trên hàng nút | PASS (test) |  |
| E04 | 5a | Test | Dòng gắn và dòng nối: lưu bị từ chối vì trùng (lỗi không thuộc ô nào); đổi một ô | Câu vẫn ở trên hàng nút tới lần Lưu sau được gửi đi; không ô nào đỏ | PASS (test) |  |
| E05 | 2.3 dòng 15 | Test | Loại chứng từ có sẵn trong database với mã "PHIẾU-X" (chèn thẳng); gửi lệnh sửa chỉ đổi tên, giữ mã | Từ chối, không lưu (theo câu hỏi 4 của story) | PASS (e2e) |  |
| E06 | #69 dòng 16 | Test | Dòng gắn: máy chủ từ chối Cách lấy số và Kỳ hạn như E03; bỏ chọn Cách lấy số | Cả hai ô còn đỏ: Cách lấy số vì để trống, Kỳ hạn vì chưa đổi | PASS (test) |  |
| E07 | F1-6 dòng 8 | Test | Dòng gắn: chưa bấm Lưu lần nào; chọn tài khoản 111 và Dư Nợ, rồi đổi sang tài khoản 131 (Cách lấy số bị xóa) | Không ô nào đỏ, không có câu nào | PASS (test) |  |
| E08 | 5a, F1-6 dòng 8 | Test | (review vòng 1, 28/12/2026) Dòng gắn: chọn 111, Dư Nợ, Cộng; Lưu bị từ chối vì trùng; đổi tài khoản sang 131 | Cách lấy số bị xóa, đỏ kèm câu "Chưa chọn"; câu 5a vẫn ở trên hàng nút | PASS (test) |  |
| E09 | 4.11 bước 3 | Test | (review vòng 1, 28/12/2026) Thêm dòng khi đang có số thứ tự trống hoặc 1,5 | Dòng mới có số nguyên: chỉ tính các số nguyên từ 1 | PASS (test) |  |
| E10 | 4.8 bước 3 | Test | (review vòng 2, 28/12/2026) Hạng mục: tài khoản 621 tự chọn bị từ chối vì ngừng dùng; chọn Yếu tố chi phí gợi ý đúng 621 | Tài khoản không đổi nên ô còn đỏ, câu còn | PASS (test) |  |
| R01 | Bảng 4.11b dòng 1 | TD | Thêm nghiệp vụ mẫu, sửa số thứ tự dòng 1 thành 0; lặp lại với -1 và 1,5; Lưu | Không gửi gì; ô số thứ tự đỏ; dưới bảng hiện câu "Số thứ tự dòng phải là số nguyên từ 1. Hãy nhập lại"; biểu mẫu giữ dữ liệu | PASS (trình duyệt, test) |  |
| R02 | MSG-CHUNG-14 | TD | Xóa trắng số thứ tự dòng 1, Lưu | Không gửi gì; ô đỏ; câu MSG-CHUNG-14 với tên ô Số thứ tự dòng, bằng tiếng Việt | PASS (trình duyệt, test) |  |
| R03 | 4e | TD | Hai dòng cùng số thứ tự 2, Lưu | Câu 4e dưới bảng; hai ô số thứ tự 2 đỏ, ô tài khoản không đỏ; đổi một ô thành 3 thì hết đỏ và hết câu 4e | PASS (trình duyệt, test) | [ảnh](artifacts/R03-so-thu-tu-trung.png) |
| R04 | 3b, F1-6 dòng 17, 19 c (chủ dự án chốt 28/12/2026) | TD | Sửa TU, đổi Mẫu tự thiết kế sang Có, Lưu; hộp 3b hiện thì ngắt mạng, bấm Vẫn lưu; nối mạng lại, bấm Lưu, bấm Vẫn lưu | Lần 1: hộp đóng, biểu mẫu còn ở chế độ sửa với giá trị đã nhập, hiện câu mất kết nối (chữ theo FIN-01 mục 6 dòng 17 do PR #195 làm); lần 2: hộp 3b hiện lại, lưu được, câu Đã lưu | PASS (trình duyệt, test) | [ảnh](artifacts/R04-hop-dong-con-du-lieu.png) |
| R05 | 3b, 3a, 19 c | Test | Thêm loại chứng từ, hộp 3b hiện; lần gửi sau khi bấm Khai báo quy chế bị từ chối vì trùng mã (3a) | Hộp đóng; câu 3a dưới ô Mã; dữ liệu giữ; không chuyển sang màn quy chế; hai nút của hộp không còn trên màn hình | PASS (test) |  |
| R06 | 5c, F1-6 dòng 8 | TD | Dòng gắn: mở Thêm dòng, chọn tài khoản; ở thẻ khác ngừng dùng tài khoản đó; Lưu; rồi chọn tài khoản khác | Sau Lưu: ô Tài khoản đỏ kèm câu tài khoản ngừng dùng; chọn tài khoản khác thì hết đỏ, hết câu ngay, chưa cần Lưu | PASS (trình duyệt, test) | [ảnh](artifacts/R06-tu-choi.png), [ảnh](artifacts/R06-sau-khi-doi.png) |
| R07 | 5e | TD | (phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026) Dòng nối: mở Thêm, chọn nghiệp vụ mẫu; ở thẻ khác ngừng dùng nghiệp vụ đó; Lưu; rồi chọn nghiệp vụ khác | Như R06 với ô Nghiệp vụ mẫu | PASS (trình duyệt, test) | [ảnh](artifacts/R07-tu-choi.png), [ảnh](artifacts/R07-sau-khi-doi.png) |
| R08 | 2.3 dòng 15 | Test | Gửi thẳng Thêm loại chứng từ mã "PHIẾU", "PC 01", "PC/01"; gửi thẳng Sửa đổi mã sang "PHIẾU" | Cả bốn bị từ chối 400, không dòng nào được thêm hay đổi | PASS (e2e) |  |
| R09 | 5c, F1-6 dòng 8 | TD | Dòng gắn: mở Thêm dòng, bấm Lưu khi mọi ô trống; chọn một tài khoản chỉ có một kỳ hạn (ví dụ 511); rồi chọn Cách lấy số | Chọn tài khoản xong: ô Tài khoản và Kỳ hạn hết đỏ, câu chuyển xuống Cách lấy số; chọn Cách lấy số xong: câu chuyển xuống Dấu; chưa cần bấm Lưu | PASS (trình duyệt, test) |  |
| R10 | 4a, F1-6 dòng 8 | TD | (phát hiện thêm, cùng dạng T18, 28/12/2026) Thêm nghiệp vụ mẫu với mã đã có, Lưu; sửa Tên; rồi sửa Mã | Sửa Tên: câu 4a còn dưới ô Mã; sửa Mã: hết đỏ, hết câu ngay | PASS (trình duyệt, test) |  |
| R11 | 4d, F1-6 dòng 8 | TD | (phát hiện thêm, cùng dạng T18, 28/12/2026) Để trống Tên, Lưu; rồi nhập Tên | Câu 4d dưới ô Tên; nhập Tên thì hết đỏ, hết câu ngay | PASS (test) |  |
| R12 | 4b, F1-6 dòng 8 | TD | (phát hiện thêm, cùng dạng T18, 28/12/2026) Nhập Tên, không có dòng nào, Lưu; rồi bấm Thêm dòng | Câu 4b dưới bảng; thêm dòng thì hết câu, ô tài khoản của dòng mới không đỏ | PASS (test) |  |
| R13 | 4c, F1-6 dòng 8 | TD | (phát hiện thêm, cùng dạng T18, 28/12/2026) Hai dòng chưa chọn tài khoản, Lưu; xóa dòng 1; chọn tài khoản Nợ rồi tài khoản Có của dòng 2; thêm dòng mới | Chọn Nợ: ô Nợ hết đỏ, ô Có còn đỏ, câu 4c còn; chọn Có: hết câu; dòng mới không đỏ, câu không hiện lại | PASS (test) |  |
| R14 | 4.8 bước 3, F1-6 dòng 8 | TD | (phát hiện thêm, cùng dạng T18, 28/12/2026) Thêm hạng mục Trực tiếp dịch vụ, chọn Yếu tố chi phí Nguyên vật liệu trực tiếp (gợi ý 621); ở thẻ khác ngừng dùng 621; Lưu; rồi chọn Nhân công trực tiếp | Sau Lưu: ô Tài khoản chi phí gợi ý đỏ kèm câu tài khoản ngừng dùng; đổi yếu tố thì ô thành 622, hết đỏ, hết câu ngay | PASS (test) |  |
| R15 | 4c, F1-6 dòng 8 | TD | (review vòng 1, 28/12/2026) Dòng 1 đủ tài khoản, dòng 2 chưa chọn, Lưu; xóa dòng 2; bấm Thêm dòng | Xóa dòng 2 thì hết câu 4c; dòng mới cũng mang số 2 nhưng không đỏ, câu không hiện lại | PASS (trình duyệt, test) |  |
| R16 | 4c | Test | (review vòng 1, 28/12/2026) Như R15 tới câu 4c; đổi số thứ tự dòng 2 thành 20 | Câu 4c còn, hai ô tài khoản của dòng đó còn đỏ | PASS (test) |  |
| R17 | 4c | Test | (review vòng 1, 28/12/2026) Như R15 tới câu 4c; bấm Thêm dòng | Câu 4c còn; chỉ ô của dòng 2 đỏ, dòng mới không đỏ | PASS (test) |  |
