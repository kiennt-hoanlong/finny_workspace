Last run: 2026-12-28
Last synced: 2026-12-28

<!-- Mode: Mixed (Browser cho màn hình, Integration cho luật backend) -->
<!-- Nguồn: finny-tai-lieu-ba docs/r0-fin-02.md commit 22596f2 (25/12/2026): 4.16 bước 2, 3c, 3d, 3e, Bảng 4.16 dòng 5, 6, 11, 12; 4.17 1a, 2a, Bảng 4.17a dòng 5, 10; QT-71 c. FIN-01 mục 6 dòng 8, QT-16.2 -->

Dữ liệu dựng sẵn: Kế toán trưởng `claude.test@mindra.vn` tại Hoàn Long (HL, đang hoạt động) và một pháp nhân ngừng hoạt động (CY) có loại chứng từ đang dùng gợi ý; người chỉ có quyền Xem FIN-02 ở HL.
Năm tài chính ở HL cho T11: thêm một pháp nhân thử có năm tài chính lệch năm dương lịch (01/04/2027 đến 31/03/2028, Năm 2028); HL giữ năm 01/01 đến 31/12.

Chạy 28/12/2026 trên app dựng tại chỗ (Postgres 17, dữ liệu từ lệnh setup), Kế toán trưởng của Hoàn Long. H04 trên app: quy tắc Hóa đơn mua đã khóa, Đổi từ ngày 01/04/2027, chỉ xem số ví dụ, chưa bấm Lưu. E06 trên app: Kế toán trưởng, Hoàn Long tạm chuyển ngừng hoạt động; người chỉ có quyền Xem và hộp Xóa kiểm bằng test. E2e backend: `cash-sources`, `cash-source-balance` đạt 81 test.

## Coverage

| Mã rà soát | Tiêu chí | Case | Ghi chú |
| --- | --- | --- | --- |
| V22 | 1 | H01, E01, E10, R01, R02 | |
| T16 | 2 | E08, R03, R04 | |
| V25 | 3 | H02, H03, E02, R05 | |
| V23 | 4 | R06, R07, E03 | R07: câu báo do chủ dự án chốt 28/12/2026 |
| T11 | 5 | H04, E04, E05, E09 | |
| T7 | 6 | E06, E07 | chủ dự án chốt 28/12/2026 (phương án a) |
| Ngoài phạm vi | — | — | V20, V21, C5, C6, V1, V2, V14, T3: session khác nhận; số ví dụ của 4.10: không phải lỗi |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Bảng 4.16 dòng 11, 12 (V22) | Trình duyệt. Thêm nguồn tiền Ngân hàng hợp lệ, Số dư tối thiểu 50.000.000, Mức tồn quỹ tối đa trống | Qua bước kiểm, mở hộp gửi Tổng giám đốc; không có câu 3d | PASS (trình duyệt, test) |  |
| H02 | Bước 2, Bảng 4.16 dòng 5 (V25) | Trình duyệt. Thêm nguồn tiền Ví điện tử, ô Nhà cung cấp ví gõ "viet", chọn dòng Vietcombank, Lưu và gửi | Lưu được; cột Ngân hàng của danh sách và dòng Ngân hàng trong đề nghị gửi Tổng giám đốc hiện "Vietcombank"; DB: `bankId` là Vietcombank, `walletProvider` trống | PASS (trình duyệt, test) | [ảnh](artifacts/H02-vi-chon-ngan-hang.png) |
| H03 | Bước 2, Bảng 4.16 dòng 5 (V25) | Trình duyệt. Thêm Ví điện tử, gõ "MoMo" không chọn dòng nào, rời ô, Lưu và gửi | Ô vẫn giữ "MoMo" sau khi rời; lưu được, danh sách hiện "MoMo"; DB: `walletProvider` = MoMo, `bankId` trống (E13b của TC-03 vẫn đúng) | PASS (trình duyệt, test) | [ảnh](artifacts/H03-vi-go-ten.png) |
| H04 | QT-71 c, Bảng 4.17a dòng 10 (T11) | Trình duyệt, pháp nhân thử có năm 01/04/2027 đến 31/03/2028. Phiếu chi đã có quy tắc hiệu lực 01/01/2027 đã khóa và một quy tắc sau đó chưa cấp số (quy tắc đầu tiên cố định 01/01/2027, QT-73 h, nên không chọn được ngày này). Thiết lập lại quy tắc sau, cách Theo năm, hiệu lực 01/04/2027 | Số ví dụ trong hộp và ở ba cách gợi ý in 2028 (PC-2028-00001); sau Lưu, câu "số đầu tiên" và cột Số ví dụ của danh sách cùng một số | PASS (trình duyệt, test) | [ảnh](artifacts/H04-nam-tai-chinh-2028.png) |
| E01 | 3d, 3e (V22) | Test backend và test màn hình. Quỹ tiền mặt, Số dư tối thiểu -1, Mức tồn quỹ tối đa trống | Hai lỗi: `minBalance` câu 3d, `maxCashBalance` câu 3e | PASS (test) |  |
| E02 | Luồng sửa 1, QT-59 f (V25) | Trình duyệt. Mở Sửa nguồn tiền Ví điện tử của H02 đã được xác nhận | Ô Nhà cung cấp ví chỉ xem, hiện "Vietcombank"; đổi tên rồi Lưu được, `bankId` giữ nguyên | PASS (test) |  |
| E03 | Bảng 4.17a dòng 5 (V23) | Test màn hình. Ô Mẫu số gõ "PC-2027-00001" từng ký tự; lần khác dán "{PREFIX}-{SEQ}" | Vẫn thành các ô thành phần như trước; không câu báo mới | PASS (test) |  |
| E04 | QT-71 c (T11) | Test màn hình. Ngày hiệu lực không thuộc năm tài chính nào đã mở (01/01/2030); lần khác ô ngày trống | Năm in ra là năm dương lịch của ngày đó; ô trống thì tính theo hôm nay | PASS (test) |  |
| E05 | QT-71 c, QT-73 d (T11) | Test màn hình. Đổi từ ngày ở pháp nhân có năm lệch, cách Theo năm và tháng, hiệu lực 01/05/2027 | Số ví dụ in năm 2 số của Năm tài chính (28, không phải 27) và tháng 05 | PASS (test) |  |
| E06 | 1a, QT-16.2 (T7) | Trình duyệt. Kế toán trưởng làm việc ở CY (ngừng hoạt động) mở Đánh số chứng từ | Không có câu nhắc 1a; ô "Quy tắc đã dùng để cấp số nên không sửa được" không kèm câu "Hãy…"; MSG-CHUNG-08 vẫn ở đầu trang; không có nút ghi. Người chỉ có quyền Xem ở CY thấy như vậy. Hộp Xóa 2a đang mở mà pháp nhân chuyển sang ngừng hoạt động (test màn hình): cũng bỏ câu "Hãy…" | PASS (trình duyệt, test) | [ảnh](artifacts/E06-phap-nhan-ngung-hoat-dong.png) |
| E07 | 1a, 2a (T7) | Test màn hình. Người chỉ có quyền Xem ở HL (đang hoạt động); Kế toán trưởng ở HL | Người chỉ Xem vẫn thấy câu "Hãy nhờ người có quyền Sửa…"; Kế toán trưởng thấy câu "Hãy bấm Thiết lập…" | PASS (test) |  |
| E08 | 3c, FIN-01 mục 6 dòng 8 (T16) | Trình duyệt. Thêm nguồn tiền Ngân hàng, trống Ngân hàng và Số tài khoản, Lưu (3c dưới hai ô), rồi đổi Loại nguồn sang Ví điện tử; lần khác chỉ gõ vào Số tài khoản | Đổi loại: hai ô hết đỏ, hết câu báo. Gõ một ô: chỉ câu của ô đó mất, các câu khác còn | PASS (trình duyệt, test) |  |
| E09 | QT-71 c, Bảng 4.17a dòng 10 (T11) | Test màn hình. Mở Thiết lập khi năm tài chính đang đọc; lần khác đọc lỗi rồi bấm Tải lại | Đang đọc: không có số ví dụ ở hộp và ở các cách gợi ý. Lỗi: câu báo lỗi và nút Tải lại, không có số ví dụ; đọc lại được thì số ví dụ hiện | PASS (test) |  |
| E10 | 3d (V22) | Trình duyệt. Dán "(5.000.000)" rồi "−5.000.000" (dấu trừ U+2212) vào Số dư tối thiểu | Ô hiện -5.000.000,00, Lưu báo câu 3d | PASS (trình duyệt, test) |  |
| E11 | QT-59 k, 2.3 dòng 7, 12 (phát hiện thêm, ngoài báo cáo rà soát, session điều phối giao 28/12/2026) | Trình duyệt. Tổng giám đốc (chỉ có quyền Xem) bấm Hiện số tài khoản TCB-HL lúc mất mạng; nối mạng lại, bấm Hiện lần nữa. Lần khác máy chủ từ chối vì thiếu quyền (test) | Lần 1: câu mất kết nối ở góc màn hình, số vẫn che, nút Hiện còn bấm được; lần 2: hiện đủ số. Thiếu quyền: câu thiếu quyền | PASS (trình duyệt, test) | [ảnh](artifacts/E11-hien-so-loi.png) |
| E12 | QT-59 k, FIN-01 QT-21a f (phát hiện thêm, câu H2 của báo cáo rà soát, session điều phối chốt 28/12/2026) | Test backend. Tổng giám đốc bấm Hiện hai lần ở một nguồn tiền; lần khác người ở Mindra gọi với nguồn tiền của Hoàn Long | Hai dòng nhật ký Xem đủ số ở pháp nhân Hoàn Long, đúng người, đúng nguồn tiền, không kèm số; nguồn của pháp nhân khác: không tìm thấy, không ghi dòng nào | PASS (e2e) |  |
| R01 | 3d (V22) | Trình duyệt. Thêm nguồn tiền Ngân hàng, gõ -5.000.000 vào Số dư tối thiểu, Lưu | Ô hiện -5.000.000,00 (không thành 5.000.000,00); không lưu; câu 3d dưới ô Số dư tối thiểu, ô Mức tồn quỹ tối đa không đỏ | PASS (trình duyệt, test) | [ảnh](artifacts/R01-so-am.png) |
| R02 | 3d (V22) | Test backend (check, tạo, sửa) và test màn hình. Cả hai ô âm; lần khác chỉ Mức tồn quỹ tối đa âm ở biểu mẫu Sửa | Mỗi ô âm một lỗi 3d ở đúng ô; không ghi DB | PASS (test) |  |
| R03 | 3c (T16) | Trình duyệt. Thêm nguồn tiền Ngân hàng, chọn Vietcombank, để trống Số tài khoản, Lưu | Câu 3c dưới ô Số tài khoản; ô Ngân hàng không đỏ | PASS (trình duyệt, test) |  |
| R04 | 3c (T16) | Test backend và test màn hình. Thiếu Ngân hàng, có Số tài khoản; lần khác thiếu cả hai | Thiếu ngân hàng: lỗi ở `bankId`. Thiếu cả hai: hai lỗi, `bankId` và `accountNumber`, cả hai ô đỏ và có câu 3c | PASS (trình duyệt, test) | [ảnh](artifacts/R04-thieu-ca-hai.png) |
| R05 | Bảng 4.16 dòng 5 (V25) | Test backend. Ví điện tử gửi `bankId` của dòng Ngân hàng nước ngoài; lần khác gửi cả `bankId` hợp lệ và `walletProvider` | Lần đầu bị từ chối ở `bankId` như nguồn Ngân hàng; lần hai lưu `bankId`, `walletProvider` trống. Ô chọn trên màn hình không có dòng Ngân hàng nước ngoài | PASS (test) |  |
| R06 | Bảng 4.17a dòng 5 (V23) | Trình duyệt. Thiết lập Phiếu chi, gõ "#" vào ô Mẫu số; làm lại ở ô Mẫu số gợi ý của Sửa loại chứng từ | Ô không nhận ký tự, mẫu không đổi | PASS (trình duyệt, test) |  |
| R07 | Bảng 4.17a dòng 5, FIN-01 mục 6 dòng 8 (V23) | Trình duyệt. Dán "PC-##-001" vào ô Mẫu số rồi Lưu; làm lại ở ô Mẫu số gợi ý của Thêm loại chứng từ; lần khác gõ "1" rồi Lưu ("12" không dùng được: đọc thành Năm 2 số hoặc Tháng) | Không lưu, ô đỏ, câu "Không nhận ra mẫu số từ PC-##-001. Hãy chọn một cách gợi ý hoặc bấm nút chèn thành phần" (lần khác: "1" ở chỗ "PC-##-001"); chữ đã gõ còn trong ô, cả khi bấm nút chèn; xóa chữ đó hoặc chọn một cách gợi ý thì Lưu được. Ô Mẫu số gợi ý của loại chứng từ: cùng câu | PASS (trình duyệt, test) | [ảnh](artifacts/R07-danh-so.png), [ảnh](artifacts/R07-loai-chung-tu.png) |
