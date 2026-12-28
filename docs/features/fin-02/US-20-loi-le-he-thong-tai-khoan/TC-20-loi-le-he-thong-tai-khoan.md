Last run: 2026-12-28
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình; test frontend cho nội dung tệp Excel và lỗi đọc) -->
<!-- Nguồn: uc-4-01, uc-4-02, uc-4-08, rules.md QT-89 p, QT-93 a, b, d (bản BA 22596f2), overview.md 2.3 dòng 7, 12; sequences.md#11, #12, #13; FIN-01 uc-4-07 bước 3, 4 -->

Dữ liệu dựng sẵn: Kế toán trưởng `claude.test@mindra.vn` tại Hoàn Long, đủ quyền FIN-02. Cây có 641 › 6417 › 64171 (64171 là tài khoản riêng của Hoàn Long) và 642 dùng chung.
Thu gọn nhánh bằng cách bấm mũi tên trên cây cũng chọn luôn dòng của nhánh đó (có từ trước, không đổi). Bước nào cần thu gọn mà giữ dòng đang chọn thì đưa con trỏ vào mũi tên bằng phím Tab rồi bấm phím ←.
E01 (khoảng trắng đứng trước dấu = + - @) đã bỏ 28/12/2026: backend cắt khoảng trắng khi lưu nên không có dữ liệu như vậy.
E04 (bộ lọc ẩn cấp trên) đã bỏ 28/12/2026: backend luôn giữ các cấp trên của dòng khớp bộ lọc nên không xảy ra.
H09, H10, E07, E10: phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026.
Cột Cách kiểm: "Trình duyệt" là chạy ở `/release` trên app thật; "Test" là chỉ kiểm bằng test frontend (ghi tên tệp test).

Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng và Trưởng bộ phận nhân sự của Hoàn Long. H01 trên app: tên tài khoản "=SUM(A1)", tên hạng mục "+84 thuê", căn cứ "@luat", điều kiện "-5%"; tên hồ sơ chỉ kiểm bằng test. H04 trên app: sửa và xóa; ngừng dùng, dùng lại bằng test. E03 trên app: thu gọn lại rồi chọn 642; phần đổi bộ lọc bằng test.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Xuất Excel 4.1, 4.8, 4.6; cây tài khoản sau năm việc lưu; nút Sửa; ô Số hiệu; chi tiết; hộp Ngừng dùng, Xóa | 6/6 | H01 đến H08 |
| Phân vùng | Ô Excel: bắt đầu bằng =, +, -, @; dấu ở giữa; ô trống | 3/3 | H01, E02 (E01 đã bỏ, xem trên) |
| Phân vùng | Đoạn dán số hiệu: khoảng trắng hai đầu, xuống dòng cuối, khoảng trắng giữa, có chữ, chỉ có khoảng trắng | 5/5 | H06, E05, E09, R02 |
| Chuyển trạng thái | Nhánh: thu gọn → lưu → mở; mở → người dùng thu gọn → giữ thu gọn; lưu lần nữa → mở; lưu ở nhánh khác → nhánh đã mở giữ mở; dòng vừa lưu rời cây (tìm, xóa) → nhánh giữ mở | 5/5 | H03, H04, E03, E06, E08, E10 |
| Lỗi phụ thuộc | Đọc tài khoản cấp trên: đang đọc, mất kết nối (kể cả trình duyệt ngoại tuyến), lỗi máy chủ, đọc lại được | 4/4 | H05, R01, R03 |
| Đối tượng cùng lỗi | Cây phòng ban: thêm, sửa đổi cha, thu gọn bằng tay, xóa dòng vừa thêm | 4/4 | H09, H10, E07, E10 |
| Ngoài phạm vi | Cắt đoạn dán dài; tệp xuất của backend (FIN-13); cây hạng mục, cây chỉ tiêu | — | out_of_scope của story |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Cách kiểm | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- | --- |
| H01 | QT-89 p (T9) | Đổi tên 64171 thành "=SUM(A1)", xuất Excel ở Hệ thống tài khoản; hạng mục VP-THUE có tên "+84 thuê", căn cứ pháp lý "@luat", điều kiện "-5%", hồ sơ bắt buộc đầu tiên tên "=HD", xuất Excel ở Hạng mục chi phí | Mở tệp: mỗi ô trên bắt đầu bằng dấu nháy đơn rồi nguyên chữ đã gõ, không ô nào là công thức; các ô khác như trước | Trình duyệt + Test (`account-export-workbook.test.ts`, `expense-item-export-workbook.test.ts`) | PASS (trình duyệt, test) |  |
| H02 | QT-89 p (T9) | Tệp tài khoản khi tên pháp nhân là "=Hoàn Long" và người xuất là "@ke.toan"; tệp Bảng tra tài khoản MISA cũ với tên "=SUM(A1)" | Ba dòng đầu tệp tài khoản có dấu nháy ở hai ô đó; tệp Bảng tra cho kết quả như trước khi sửa | Test (`account-export-workbook.test.ts`, `misa-account-export-workbook.test.ts` giữ nguyên) | PASS (test) |  |
| H03 | 4.2 bước 6, QT-93 a (T12) | Chọn 6417, thu gọn 6417 rồi 641 bằng phím ← (6417 khuất), bấm Thêm tài khoản con, lưu 64172 | Câu "Đã thêm tài khoản 64172"; 641 và 6417 mở ra, dòng 64172 hiện và được chọn; 642 đang thu gọn vẫn thu gọn | Trình duyệt + Test (`accounts-page.test.tsx`) | PASS (trình duyệt, test) | [ảnh](artifacts/H03-nhanh-mo-sau-khi-them.png) |
| H04 | Luồng sửa bước 4, QT-93 a, b (T12) | Chọn 64171, trước mỗi việc thu gọn 6417 bằng phím ←, rồi lần lượt: Sửa tên và lưu; Ngừng dùng; Dùng lại; Xóa 64171 | Sau mỗi việc nhánh 6417 mở, dòng được chọn sẵn hiện trên cây (sau Xóa là dòng 6417, và 641 mở nếu đang thu gọn) | Trình duyệt (sửa, xóa) + Test (cả bốn) | PASS (trình duyệt, test) | [ảnh](artifacts/H04-chon-cap-tren-sau-khi-xoa.png) |
| H05 | 2.3 dòng 7 (T20) | Chọn 64171 khi lần đọc tài khoản cấp trên trả lỗi mất kết nối; rồi bấm nút đọc lại khi mạng đã có | Trước: chi tiết hiện câu MSG-CHUNG-35 và nút "Tải lại", nút Sửa mờ; sau: câu mất, dòng Tài khoản cấp trên có "6417 · tên", nút Sửa mở được biểu mẫu | Test (`accounts-page.test.tsx`, MSW); Trình duyệt: tắt mạng ở DevTools | PASS (trình duyệt, test) | [ảnh](artifacts/H05-mat-ket-noi.png) |
| H06 | Bảng 4.2 dòng 3 (T15) | Biểu mẫu Thêm tài khoản con của 6417: dán "64179 " rồi dán " 64179" vào ô Số hiệu trống | Ô ghi 64179, không viền đỏ, không câu báo; lưu được | Trình duyệt + Test (`accounts-page.test.tsx`) | PASS (trình duyệt, test) | [ảnh](artifacts/H06-dan-co-khoang-trang.png) |
| H07 | Bảng 4.2 dòng 2 (T13) | Chọn 64171 (riêng của Hoàn Long); rồi chọn 6417 (dùng chung) | 64171: dưới dòng Phạm vi "Riêng của pháp nhân" có dòng Pháp nhân "Hoàn Long"; 6417: không có dòng Pháp nhân | Trình duyệt + Test | PASS (trình duyệt, test) | [ảnh](artifacts/H07-dong-phap-nhan.png) |
| H08 | QT-93 d (T8) | Mở hộp Ngừng dùng của 64171, bấm Không; mở hộp Xóa | Nút "Ngừng dùng" màu chính; nút "Xóa" màu đỏ; nút "Không" như cũ | Trình duyệt + Test (`accounts-page.test.tsx`, so variant của nút) | PASS (trình duyệt, test) | [ảnh](artifacts/H08-ngung-dung.png), [ảnh](artifacts/H08-xoa.png) |
| H09 | Phát hiện thêm; FIN-01 4.7 bước 3 | Cây phòng ban: KTT có con KT1, thu gọn KTT, chọn một dòng khác, Thêm phòng ban KT2 với Phòng ban cha KTT | Câu "Đã lưu phòng ban KT2"; KTT và mọi cấp trên của nó mở ra, dòng KT2 hiện trên cây nhưng không được chọn; dòng đang chọn giữ nguyên | Trình duyệt + Test (`department-page.test.tsx`) | PASS (trình duyệt, test) | [ảnh](artifacts/H09-phong-ban.png) |
| H10 | Phát hiện thêm; FIN-01 4.7 bước 4 | Thu gọn KTT, chọn một phòng ban ở nhánh khác, Sửa, đổi Phòng ban cha thành KTT, lưu | KTT mở ra, phòng ban vừa sửa hiện dưới KTT và vẫn được chọn | Trình duyệt + Test (`department-page.test.tsx`) | PASS (trình duyệt, test) |  |
| E02 | QT-89 p (T9) | Hạng mục có mã "-A1" thuộc nhóm mã "-N"; hồ sơ bắt buộc "Hợp đồng", "=HD" (dấu = không ở đầu ô) | Ô Mã ghi "'-A1", ô Nhóm ghi "'-N"; ô hồ sơ ghi "Hợp đồng, =HD" không dấu nháy | Test (`expense-item-export-workbook.test.ts`) | PASS (test) |  |
| E03 | QT-93 a (T12) | Sau H03, thu gọn lại 6417 bằng phím ← (64172 đang chọn bị khuất), bấm chọn 642, đổi bộ lọc trạng thái rồi đổi lại | 6417 giữ thu gọn qua mọi bước, chi tiết vẫn theo dòng đang chọn; không nhánh nào tự mở | Trình duyệt + Test | PASS (trình duyệt, test) |  |
| E05 | Bảng 4.2 dòng 3 (T15) | Dán "64179" kèm dấu xuống dòng ở cuối (chép từ ô Excel); dán " 9 " vào sau "6417" đang có | Ô ghi 64179 ở cả hai lần, không câu báo | Test | PASS (test) |  |
| E06 | QT-93 a (T12) | Thu gọn 641, thêm con cho 6417 (641 tự mở), rồi sửa một tài khoản ở nhánh 642 và lưu | 641 vẫn mở, dòng 64172 vẫn hiện (nhánh khác giữ nguyên) | Test (`accounts-page.test.tsx`, `use-tree-folds.test.ts`) | PASS (test) |  |
| E07 | Phát hiện thêm; FIN-01 4.7 bước 1 | Sau H09, bấm mũi tên thu gọn lại KTT | KTT đóng, KT2 khuất, không tự mở lại | Trình duyệt + Test (`department-page.test.tsx`) | PASS (trình duyệt, test) |  |
| E08 | QT-93 a (T12) | Cây có thêm 6418 dưới 641. Chọn 6417, thu gọn 641 bằng phím ←, thêm con 64172 (641 tự mở), gõ tìm "6418", rồi xóa chữ tìm | Lúc tìm: 641 vẫn mở, dòng 6418 hiện; xóa chữ tìm: 641 và 6417 vẫn mở, dòng 64172 hiện | Trình duyệt + Test (`accounts-page.test.tsx`, `use-tree-folds.test.ts`) | PASS (trình duyệt, test) |  |
| E09 | Bảng 4.2 dòng 3 (T15) | Xóa trống ô Số hiệu rồi dán đoạn chỉ có khoảng trắng | Ô vẫn trống, không viền đỏ, không câu báo | Test (`accounts-page.test.tsx`) | PASS (test) |  |
| E10 | Phát hiện thêm; FIN-01 4.7 bước 6 | Sau H09 (KTT tự mở), chọn KT2 rồi Xóa | KT2 mất khỏi cây, KTT vẫn mở, KT1 vẫn hiện | Trình duyệt + Test (`department-page.test.tsx`) | PASS (trình duyệt, test) |  |
| R01 | 2.3 dòng 12 (T20) | Lần đọc tài khoản cấp trên trả lỗi 500 có mã tra cứu; bấm nút đọc lại vẫn lỗi | Chi tiết hiện câu có mã tra cứu và nút "Thử lại"; bấm lại thì nút mờ trong lúc đọc rồi câu hiện lại; nút Sửa vẫn mờ; các nút Ngừng dùng, Xóa, lịch sử dùng bình thường | Test (`accounts-page.test.tsx`, MSW) | PASS (test) |  |
| R02 | Issue #7 câu 1 (T15) | Dán "641 79" và dán "6417A " | Ô giữ đoạn dán đã bỏ khoảng trắng hai đầu ("641 79", "6417A"), viền đỏ, câu "Số hiệu tài khoản chỉ gồm chữ số. Hãy nhập lại", không lưu | Test; Trình duyệt: lần dán đầu | PASS (trình duyệt, test) |  |
| R03 | 2.3 dòng 7 (T20) | Chọn tài khoản cấp 1 (không có cấp trên) khi mạng mất; chọn 64171 trong lúc lần đọc cấp trên chưa trả lời | Cấp 1: không câu báo, nút Sửa bấm được; đang đọc: nút Sửa mờ, không câu báo | Test | PASS (test) |  |
