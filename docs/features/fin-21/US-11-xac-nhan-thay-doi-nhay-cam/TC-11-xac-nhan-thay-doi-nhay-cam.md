Last run: PENDING
Last synced: 2026-12-31

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba/docs/r0-fin-21/09-xac-nhan-thay-doi-nhay-cam.md@9fdb4da (FIN-21-UC-09, biểu đồ luồng); finny-tai-lieu-ba/docs/r0-fin-21/quy-tac.md@9fdb4da, mục Người quyết định yêu cầu xác nhận, Hiệu lực và vòng đời của yêu cầu xác nhận, Thông báo và nhắc lại yêu cầu xác nhận, Sự cố sửa dữ liệu dòng "Tổng giám đốc thay"; finny-tai-lieu-ba/docs/r0-fin-21/00-tong-quan.md@9fdb4da, Yêu cầu chung; finny-tai-lieu-ba/docs/r0-fin-04/QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da; finny-tai-lieu-ba/docs/r0-fin-01.md@9fdb4da, bảng câu báo chung; issue #96 dòng 13 -->
<!-- Đọc lại ngày 31/12/2026 ở bản 7957848 (sau FIN-21 v2.51 `764e741`, FIN-02 v2.81 `936bd40`): trong phạm vi story chỉ đổi câu E4, xem dòng 133 của bảng đối chiếu và mục "Đặc tả đổi sau bản 9fdb4da" của plan.md -->

Dữ liệu dựng sẵn: Hoàn Long (HL) và Mindra (MD) đang hoạt động; KTT, KT (Kế toán), TGĐ, QL (Quản lý) của HL; GĐ MD giữ vai trò Tổng giám đốc ở MD; lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" của HL đang Bật.
Viết tắt: "TC-03", "TC-04", "TC-05" là file TC của FIN-02 US-03, US-04, US-05 trong `docs/features/fin-02/`. "Màn Xác nhận" là Quản trị › Xác nhận của Tổng giám đốc (`/ceo-approvals`).
Story này là rà soát: case mới chỉ viết cho chỗ lệch và chỗ thiếu; chỗ khớp dẫn case đã có ở mục Hồi quy.

## Coverage

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Hộp gửi (mở từ 6 nơi của FIN-02); màn Xác nhận; 7 route `/approvals` (`access`, danh sách, chi tiết, tệp, `approve`, `reject`, `withdraw`) và route tải tệp căn cứ; nút Rút đề nghị ở 4 màn gốc; việc nhắc 08:00 | 5/5 | H01–H12, R15–R17; hồi quy TC-03 H11, H32, H50 |
| Trường nhập | Lý do (đã có, hồi quy); Ý kiến: có chữ, rỗng, chỉ khoảng trắng, dán quá 500, gửi thẳng quá 500, có mã HTML; Tệp căn cứ (đã có, hồi quy) | 6/6 vùng của Ý kiến | E07, E20, R06, R07; hồi quy TC-03 R50, R60, E43, R63 |
| Biên | Ý kiến 500, 501; danh sách 50, 51 dòng; lý do 500, 501 (hồi quy); tệp 20 MB (hồi quy) | 4/4 biên mới | E02, E07, R07; hồi quy TC-03 E43, E11, R63; TC-05 R25 |
| Quy tắc nhiều điều kiện (bảng quyết định) | Nút Rút đề nghị: người đề nghị × loại (nguồn tiền, loại khác) × còn chờ × pháp nhân hoạt động; kiểm lại lúc xác nhận: khóa tạm × điều kiện khác; người quyết định: TGĐ pháp nhân, TGĐ thay, người đề nghị, người ngoài | 4/4, 2/2, 4/4 cột mới | H08, R08, H06, R05, H11, R12–R14; hồi quy TC-03 R51 đến R51c, R111 đến R113, R54 |
| Thực thể có vòng đời (trạng thái × thao tác) | Yêu cầu: 5 trạng thái × xác nhận, từ chối, rút, rút lần hai | 3/3 chuyển (hồi quy), 2 ô đổi kết quả | E08, R11; hồi quy TC-03 H40, H41, R53, R94; TC-04 H25; TC-05 R22, R23 |
| Mốc thời gian | Nhắc lại: bội số từ ngày tạo, đổi Số ngày nhắc lại giữa chừng, ngày đã qua | 1/1 ô lệch; phần còn lại hồi quy | E12; hồi quy TC-03 H50, E51, E53, E55, E56; TC-04 H40, E40 |
| Trạng thái dùng chung (đồng thời) | Hai lệnh rút cùng lúc; xác nhận và từ chối cùng lúc (hồi quy) | 1/1 mới | E09; hồi quy TC-03 E41, E44, E45, E98; TC-05 E05 |
| Phụ thuộc bên ngoài | Kho lưu tệp căn cứ (đã có, hồi quy); gửi thư đang có (giữ chạy, QC không kiểm) | không có case mới: story không đổi đường ghi tệp và thư | hồi quy TC-03 R108 |
| Danh sách | Rỗng, lọc không ra, 50, 51, sắp xếp cột, 500 dòng | 5/6 (sắp xếp cột chờ duyệt quyết định 6 ở plan) | E01–E04; hồi quy TC-03 H109 |
| Phân quyền và phạm vi dữ liệu | 5 thao tác × 7 loại người gọi (chưa đăng nhập, người quyết định, TGĐ thay, người đề nghị, người ngoài, TGĐ pháp nhân khác không thay, người đã nghỉ việc): 14/14 cột sau khi gộp | Tầng API: R09, R10, R12–R15, R17. Tầng giao diện: H11, R08. Tầng dữ liệu: R16. Ca riêng: E16–E18 | hồi quy TC-03 R55, R56, R57, E42; `resigned-approvals.e2e-spec.ts` R47 |
| Phân quyền: ô View | không có: màn Xác nhận và 7 route không xét ô quyền của ma trận (`test-plan.md` mục 3.3), nên không có ca "có ô thao tác, thiếu ô View" | — | — |
| Nhánh của biểu đồ | 14 nhánh: đã có yêu cầu chờ, không còn TGĐ khác, bấm Không, chưa nhập Lý do, tạo yêu cầu, nhắc lại, rút, pháp nhân ngừng, hai lần bấm, người không quyết định gửi thẳng, người khác rút, hết hiệu lực, từ chối, xác nhận | 14/14 (7 nhánh có case mới, 7 nhánh hồi quy) | R01, R08–R14, E08, E12, H06, H07; hồi quy ở mục Hồi quy |
| Câu chữ và chi tiết của yêu cầu | Bảng đối chiếu bên dưới: 133 dòng | 106 khớp hoặc khớp một phần (phần chưa khớp có case mới), 19 lệch, 4 thiếu, 3 ngoài phạm vi, 1 dòng gộp bốn câu của quy ước chung (1 khớp, 1 lệch, 2 thiếu) | cột Case của bảng |
| Điều hướng | Màn Xác nhận: mở từ menu, mở thẳng có `?request=`, tải lại, Back sau khi quyết định; "Mở bản ghi đích" | 2/2 ô mới | H04, H12; hồi quy TC-03 E26, E116, E118 |
| Bàn phím và tiêu điểm | Hộp hỏi Từ chối: Enter, Esc, tiêu điểm; hộp hỏi rút ở màn tham số | 3/3 | E05, E06, H09 |
| Trạng thái đổi khi trang đang mở | Phiên kết thúc; vai trò TGĐ bị gỡ; TGĐ của pháp nhân hoạt động lại; người khác quyết trước; chuyển pháp nhân ở tab khác | 5/5 | E15, E16, E10, R11, E17 |
| Tương tác với phần khác | Bảng ảnh hưởng ở `plan.md`: 9 dòng; nhóm case liên story ở cuối file: FIN-01, FIN-02, FIN-03, FIN-13 và sáu story khác của FIN-21 | 9/9 dòng, 5/5 phân hệ | H22–H26, E24–E28, R19; cột Case của bảng ảnh hưởng |
| Thành phần của màn hình | Màn Xác nhận (bộ lọc, danh sách, chi tiết, vùng quyết định), hộp hỏi Từ chối, hộp gửi: năm lớp | lớp 0–4 | H13, H03, H07, E05, E06; hồi quy TC-03 H101, H109 |
| Trạng thái của giao diện | Danh sách: trống, lọc không ra; lệnh Từ chối: đang gửi, mất mạng, trả lời muộn; lỗi tải (hồi quy `fin02-reads.test.tsx`) | 5/5 | E01, E06, E14; hồi quy TC-03 R133 |
| Dữ liệu đang nhập dở | Ô Ý kiến × (Không, Esc ở hộp hỏi; máy chủ từ chối): Ý kiến còn nguyên. Hộp gửi đóng không hỏi lại (hồi quy) | 3/3 | E05, R18; hồi quy TC-03 R66; TC-04 E57 |
| Hiển thị và định dạng | Ý kiến dài 500 ký tự không ngắt, có mã HTML, emoji; ô Trạng thái và Bản ghi đích ở chi tiết | 2/2 | E20, H03 |
| Nhật ký và dấu vết | Thao tác × kết quả: từ chối thành công (1 dòng Sửa), rút lần hai (0 dòng), gửi thẳng khi không phải người quyết định (1 dòng Bị từ chối), xác nhận (2 dòng, cột Phân hệ) | 4/4 | H07, E08, R12–R14, H05 |
| Kích thước màn hình | Màn Xác nhận và hộp gửi ở 375, 768, 1440 | 6/6 | H16–H21 |
| Ngôn ngữ | Tiếng Anh: màn Xác nhận, hộp gửi, hộp rút ở màn gốc | 2/2 màn | H14, H15 |
| Thư và thông báo gửi đi | Tin Lark dòng 1, 2, 8: ngoài phạm vi. Thư đang có: không gửi tin kết quả khi lệnh bị từ chối (hồi quy) | không có case mới | hồi quy TC-03 H30, H102, R110 đến R113 (phần đếm tin) |
| Việc chạy theo giờ | Việc nhắc 08:00: đúng giờ, không có gì để làm, chạy hai lần, lỡ rồi chạy bù (hồi quy); hỏng giữa chừng rồi chạy lại; đổi số ngày | 2/2 mới | E12, E13; hồi quy TC-03 H50, E52, E54, E56 |
| Dữ liệu cũ và nâng cấp | Đề nghị nguồn tiền đang chờ gửi trước bản mới; Ý kiến dài hơn 500 đã lưu. Migration: không có, story không đổi schema | 2/2 | E19 |
| Nhiều tab, nhiều thiết bị | Rút ở hai thẻ; chuyển pháp nhân ở thẻ khác rồi Xác nhận | 2/2 | E08, E17; hồi quy TC-04 H88 |
| Bảo mật ở đầu vào | `id` yêu cầu và `fileId` của người khác; thừa trường trong body; đổi phương thức HTTP; mã HTML trong Ý kiến | 4/4 | R16, R17, E20 |
| Tải lớn và tốc độ | Danh sách 500 yêu cầu, ngưỡng 2 giây | 1/1 | E04 |
| Khả năng tiếp cận | Hộp hỏi Từ chối và ô Ý kiến trên cây truy cập | 1/1 | E21 |
| Trình duyệt và thiết bị | Chrome: mọi case trình duyệt chạy trên Chrome | 1/1 | H07, H08 |
| Mạng chậm, mất mạng | Lệnh Từ chối qua hộp hỏi: mất mạng, trả lời muộn | 2/2 | E14 |
| Ngoài phạm vi | Tin Lark dòng 1, 2, 8 và nhắc lại qua Lark (bước 3, bước 7, A2, A5, A7) | — | US-16-tin-lark-cua-fin-21, chờ TASK-1404 |
| Ngoài phạm vi | Báo cáo ngoại lệ và sự cố của Tổng giám đốc thay (`quy-tac.md`, mục Người quyết định, dòng "Pháp nhân chưa có Tổng giám đốc", hai câu cuối) | — | US-15, US-12 (anh Trung Kiên) |
| Ngoài phạm vi | Điều kiện riêng của từng thay đổi ở phân hệ gốc; dòng nhật ký xác nhận đổi tham số chưa mang lý do của đề nghị (FIN-02 QT-82, QT-85) | — | FIN-02, mục "Còn lại từ rà soát" của `docs/features/fin-02/index.md` |
| Ngoài phạm vi | Trình duyệt Edge, Safari; email (QC không kiểm) | — | `test-plan.md` mục 1 |
| Câu hỏi mở | 1. "Mở bản ghi đích" khi yêu cầu thuộc pháp nhân khác pháp nhân đang làm việc. Issue #136 (BA trả lời 30/12/2026) cho nút "Mở bản ghi" của màn Nhật ký: có quyền Xem thì chuyển pháp nhân rồi mở, không có quyền thì nút mờ; chưa nói có áp cho "Mở bản ghi đích" không, và issue #96 dòng 13 ghi mở từ tin thì không chuyển pháp nhân | — | E22, chờ trả lời |
| Câu hỏi mở | 2. Xác nhận, Từ chối, Rút đề nghị khi pháp nhân đang làm việc đã đổi ở thẻ khác, hoặc đang ngừng hoạt động | — | E17, E18: giữ hành vi đang có tới khi có trả lời |
| Câu hỏi mở | 3. Nhắc lại ở lần chạy đầu sau khi pháp nhân hoạt động lại, khi yêu cầu chưa qua mốc nhắc mới nào | — | E23, chờ trả lời |

## Đối chiếu từng câu của đặc tả

Cột Nguồn: "B" là bước, "A", "E" là mã luồng của `09-xac-nhan-thay-doi-nhay-cam.md@9fdb4da`; "DL" là bảng Dữ liệu của một yêu cầu xác nhận; "TT" là bảng Trạng thái; "TĐ" là bảng Thay đổi phải chờ Tổng giám đốc xác nhận; "QT-NQĐ", "QT-HL", "QT-TB" là ba mục của `quy-tac.md@9fdb4da`; "YCC" là Yêu cầu chung của `00-tong-quan.md@9fdb4da`; "QƯ" là `QUY-UOC-GIAO-DIEN-CHUNG.md@9fdb4da`.
Cột Đối chiếu: khớp, lệch (kèm chữ hoặc hành vi đang có và tệp), thiếu, hoặc ngoài phạm vi. Đường dẫn tệp tính từ `finny_fe/src` hoặc `finny_be/src/modules`.

| # | Nguồn | Câu nguyên văn | Đối chiếu với code | Case |
| --- | --- | --- | --- | --- |
| 1 | B1 | "Người dùng làm một thay đổi trong bảng Thay đổi phải chờ Tổng giám đốc xác nhận ở phân hệ gốc và bấm lưu." | khớp | TC-03 H11, H22, H24; TC-04 H22; TC-05 H19, H27 |
| 2 | B2 | "Hệ thống hiện hộp thoại "Gửi Tổng giám đốc xác nhận"." | khớp | TC-03 H101 |
| 3 | B2 | "Đây là hộp xác nhận có ô lý do (theo Quy ước giao diện chung), có hai nút "Không" và "Gửi"." | khớp | TC-03 H103, H104 |
| 4 | B2 | "Tất cả thay đổi ở bảng Thay đổi phải chờ Tổng giám đốc xác nhận gửi qua cùng một hộp này." | khớp: `ApprovalSendDialog` dùng ở nguồn tiền, tham số, mở lại kỳ, ngày phát hành | TC-04 H62; TC-05 H40, H41 |
| 5 | B2 | "Chỉ dòng ghi chú dưới ô Tệp căn cứ, ngay trên hai nút, đổi theo loại." | khớp | TC-03 H103, H104, H105; TC-04 H62; TC-05 H40, H41 |
| 6 | B2 | "Ví dụ: thêm nguồn tiền hiện "Nguồn tiền chưa dùng được cho tới khi Tổng giám đốc xác nhận"." | khớp | TC-03 H101 |
| 7 | B2 | "Hộp tự điền nội dung đổi từ giá trị nào sang giá trị nào." | lệch một phần: hộp của tham số ghi "từ … sang …" (`i18n/locales/vi/accounting-policy.json`, `setting.sendSummary`); hộp của nguồn tiền, mở lại kỳ, ngày phát hành chỉ ghi "{{kind}} {{label}} của {{company}}" (`vi/approval.json`, `send.summary`), không có giá trị cũ và mới | H02 |
| 8 | B2 | "Ô "Lý do" nhiều dòng (bắt buộc, tối đa 500 ký tự) đặt dưới phần nội dung hệ thống tự điền và trên ô "Tệp căn cứ" (không bắt buộc)." | khớp | TC-03 H101, E43 |
| 9 | B2 | "Chưa nhập lý do, hoặc chỉ gõ khoảng trắng, thì ô đánh dấu đỏ, hiện "Chưa nhập Lý do. Hãy nhập Lý do" (MSG-CHUNG-14) và không gửi." | khớp | TC-03 R60; TC-04 R64; TC-05 R20, R30 |
| 10 | B2 | "Gõ thì ô dừng ở ký tự thứ 500." | khớp | TC-03 E43 |
| 11 | B2 | "Dán quá 500 ký tự thì ô cắt bớt và hiện dưới ô "Lý do tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại" (MSG-CHUNG-20)." | khớp | TC-03 E43 |
| 12 | B2 | "Yêu cầu gửi thẳng tới máy chủ mà lý do dài quá 500 ký tự thì không tạo yêu cầu, bản ghi đích không bị khóa, hiện "Lý do tối đa 500 ký tự. Hãy rút gọn" (MSG-CHUNG-21)." | khớp: mã `APPROVAL_REASON_TOO_LONG` | TC-04 R101; TC-05 R25, R45 |
| 13 | B2 | "Bấm "Không" hoặc phím Esc thì hộp đóng, không gửi, không hỏi lại, dù ô Lý do đã có chữ." | khớp | TC-03 R66; TC-05 E22 |
| 14 | B2 | "Bản ghi đích giữ nguyên." | khớp | TC-03 H103 |
| 15 | B2 | "Tệp căn cứ của yêu cầu gồm hai nguồn: - các tệp đang gắn với bản ghi đích ở phân hệ gốc, nếu có." | khớp | TC-03 H32 |
| 16 | B2 | "- các tệp người đề nghị chọn ở ô "Tệp căn cứ" của hộp thoại gửi: không bắt buộc, nhiều tệp, tối đa 20 MB một tệp." | khớp | TC-03 H24, H32 |
| 17 | B2 | "Tệp đang chọn mà chưa gửi có nút "Bỏ"." | lệch: nút ghi "Gỡ" (`vi/approval.json`, `action.removeFile`; tiếng Anh "Remove") | H01 |
| 18 | B2 | "Tệp lớn hơn 20 MB thì hệ thống không nhận tệp đó, hiện "Tệp VanBan-HL.pdf lớn hơn 20 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác" (MSG-CHUNG-30)." | khớp | TC-03 R63 |
| 19 | B2 | "Hộp giữ mở cùng lý do đã gõ." | khớp | TC-03 R63 |
| 20 | B2 | "Không lưu được tệp thì hiện "Tải tệp không thành công. Hãy thử lại", không tạo yêu cầu, bản ghi đích không bị khóa." | khớp: mã `APPROVAL_FILE_NOT_ATTACHABLE`, `UPLOAD_FILE_NOT_STORED` | TC-03 R108 |
| 21 | B2 | "Người đề nghị bấm "Gửi" khi hợp lệ thì hệ thống không đổi bản ghi đích mà khóa bản ghi đích." | khớp | TC-03 H22, R44 |
| 22 | B2 | "Hệ thống tạo một yêu cầu xác nhận ở trạng thái Chờ xác nhận." | khớp | TC-03 H11 |
| 23 | B2 | "Hệ thống ghi một dòng nhật ký Thêm trên yêu cầu đó." | khớp | TC-03 H11 |
| 24 | B2 | "Đã gửi thì không thêm tệp và không sửa được lý do." | khớp: không có route sửa yêu cầu; chưa có case gửi thẳng | R17 |
| 25 | B2 | "Muốn thêm tệp hoặc sửa lý do thì rút yêu cầu rồi gửi lại, nhập lý do mới." | khớp | TC-04 H25, H22 |
| 26 | B2 | "Đề nghị về nguồn tiền không rút được." | lệch: người đề nghị rút được ở màn Nguồn tiền và màn Xác nhận (`approvals/approval.rules.ts`, `findApprovalRights` không xét loại; `cash-sources/cash-source-reads.service.ts`, `withdrawableRequestId`); TC-03 H31, H33, H36, H106, E112 đang chốt hành vi này | R08, R09 |
| 27 | B2 | "Người dùng thấy câu "Đã gửi Tổng giám đốc xác nhận" kèm việc và tên đối tượng." | khớp | TC-03 H11 |
| 28 | B2 | "- thêm nguồn tiền: "Đã gửi Tổng giám đốc xác nhận nguồn tiền VCB-HL"." | khớp | TC-03 H11 |
| 29 | B2 | "- đổi người giữ quỹ: "Đã gửi Tổng giám đốc xác nhận đổi người giữ quỹ TM-HL"." | khớp | TC-03 H22 |
| 30 | B2 | "- ngừng dùng nguồn tiền: "Đã gửi Tổng giám đốc xác nhận ngừng dùng nguồn tiền VCB-HL"." | khớp | TC-03 H24 |
| 31 | B2 | "- đổi tham số kiểm soát: "Đã gửi Tổng giám đốc xác nhận Hạn khóa kỳ thành 15"." | khớp | TC-04 H22 |
| 32 | B2 | "- mở lại kỳ: "Đã gửi Tổng giám đốc xác nhận mở lại kỳ 12/2027 của Hoàn Long"." | khớp | TC-05 H19 |
| 33 | B2 | "- báo cáo tài chính năm: "Đã gửi Tổng giám đốc xác nhận ngày phát hành báo cáo tài chính năm 2027"." | khớp | TC-05 H27 |
| 34 | B3 | "Hệ thống gửi thông báo kiểm soát cho người quyết định …" cùng ba câu về tin Lark | ngoài phạm vi (kênh Lark); thư đang có giữ chạy | US-16; hồi quy TC-03 H30 |
| 35 | B3 | "Tổng giám đốc đọc lý do ở chi tiết yêu cầu (bảng Dữ liệu của một yêu cầu xác nhận, dòng 4)." | khớp | TC-03 H109 |
| 36 | B4 | "Tổng giám đốc mở menu "Quản trị", mục "Xác nhận của Tổng giám đốc"." | khớp | TC-03 H32 |
| 37 | B4 | "Màn hình liệt kê, ở tất cả pháp nhân, hai nhóm yêu cầu: - yêu cầu mà người đang đăng nhập quyết định được, theo hai dòng "Tổng giám đốc của pháp nhân" và "Người đề nghị là người duy nhất quyết được"" | khớp | TC-03 H32, H45, E42 |
| 38 | B4 | "- yêu cầu do chính người đăng nhập đã gửi." | khớp | TC-03 H32 |
| 39 | B4 | "Danh sách có cột Pháp nhân, yêu cầu Chờ xác nhận xếp đầu danh sách." | khớp | TC-03 H109 |
| 40 | B4 | "Mở được từ bất kỳ pháp nhân đang làm việc nào, như FIN-01." | khớp ở API; chưa có case trên giao diện với người đang làm việc ở pháp nhân khác | H11 |
| 41 | B4 | "Mục này hiện trên menu với người giữ vai trò Tổng giám đốc ở bất kỳ pháp nhân nào," | khớp | TC-03 H32 |
| 42 | B4 | "và với người đã gửi ít nhất một yêu cầu." | khớp | TC-03 H32, R55 |
| 43 | B4 | "Danh sách rỗng hiện "Chưa có yêu cầu xác nhận nào"." | khớp | TC-03 R55 |
| 44 | B4 | "Nút "Xác nhận", "Từ chối" chỉ hiện với người quyết định được yêu cầu đó, không xét pháp nhân đang làm việc" | khớp ở API (`rights.canDecide`); chưa có case trên giao diện | H11 |
| 45 | B5 | "Tổng giám đốc bấm vào một yêu cầu để xem chi tiết theo bảng Dữ liệu của một yêu cầu xác nhận." | lệch một phần: chi tiết không có ô Trạng thái và ô Bản ghi đích riêng (`features/approval/components/approval-facts.tsx`) | H03 |
| 46 | B5 | "Chi tiết có đường dẫn "Mở bản ghi đích"" | khớp với nguồn tiền, tham số, năm; lệch với kỳ (dòng 96) | TC-03 E118; TC-04 H27; H04 |
| 47 | B5 | "và tên tệp căn cứ bấm được để mở" | khớp | TC-03 H32 |
| 48 | B6 | "Hệ thống hỏi lại "Xác nhận thay đổi này? Thay đổi có hiệu lực ngay và không rút lại được", với nút "Không" và nút "Xác nhận"." | khớp; sau hộp này code còn hỏi lại mật khẩu (FIN-02 mục 2.3 dòng 13), giữ | TC-03 H40 |
| 49 | B6 | "Hệ thống kiểm tra lại tất cả điều kiện của bản ghi đích và quyền của người đề nghị" | khớp | TC-03 R51 đến R51c |
| 50 | B6 | "Đạt thì hệ thống làm các việc sau trong cùng một lần lưu." | khớp | TC-03 H40, E41 |
| 51 | B6 | "Hệ thống ghi thay đổi vào bản ghi đích." | khớp | TC-03 H40; TC-04 H23; TC-05 H20 |
| 52 | B6 | "Yêu cầu chuyển sang Đã xác nhận, kèm người quyết định và thời điểm." | khớp | TC-03 H40 |
| 53 | B6 | "Hệ thống ghi dòng Sửa trên yêu cầu và dòng của thay đổi trên bản ghi đích, cùng mã truy vết." | khớp | TC-03 H40 |
| 54 | B6 | "Dòng của thay đổi trên bản ghi đích ghi cột Phân hệ là phân hệ gốc ở bảng Thay đổi phải chờ Tổng giám đốc xác nhận." | khớp với nguồn tiền (TC-03 H40); chưa có case cho tham số, mở lại kỳ, ngày phát hành | H05 |
| 55 | B6 | "Dòng Sửa trên yêu cầu xác nhận ghi FIN-21" | khớp (`approvals/approvals.service.ts`, `requestEntry`); chưa có case cho ba loại còn lại | H05 |
| 56 | B6 | "Hiện "Đã xác nhận, thay đổi đã có hiệu lực"" | khớp | TC-03 H40 |
| 57 | B7 | "Hệ thống gửi tin Lark báo kết quả cho người đề nghị …" | ngoài phạm vi | US-16; hồi quy TC-03 H102 |
| 58 | A1 | "Yêu cầu vẫn được tạo và gửi Tổng giám đốc thay, là người làm thay Tổng giám đốc của pháp nhân đó" | khớp | TC-03 E40, E40b |
| 59 | A1 | "Người này quyết định, dù không giữ vai trò ở pháp nhân của yêu cầu" | khớp ở API; chưa có case trên giao diện | H11 |
| 60 | A2 | "Yêu cầu còn Chờ xác nhận quá "Số ngày nhắc lại" (nạp sẵn 5 ngày), tính từ ngày tạo" | khớp (thư đang có) | TC-03 H50 |
| 61 | A2 | "Sau đó cứ số ngày đó nhắc lại một lần. Ví dụ: yêu cầu tạo ngày 05/01/2027 thì nhắc ngày 10/01, 15/01, 20/01/2027." | khớp | TC-03 E51 |
| 62 | A2 | "Không ai quyết định thay" | khớp ở kết quả; lệch ở câu trả lời, xem dòng 110 | R12, R14 |
| 63 | A3 | "Không có nút "Xác nhận", "Từ chối"." | khớp | TC-03 H32 |
| 64 | A3 | "Khi yêu cầu còn Chờ xác nhận, có nút "Rút đề nghị"." | lệch chữ: màn Xác nhận ghi "Rút yêu cầu" (`vi/approval.json`, `action.withdraw`; tiếng Anh "Withdraw request") | H08 |
| 65 | A3 | "Đề nghị thêm, đổi người giữ quỹ, ngừng dùng nguồn tiền không có nút "Rút đề nghị"." | lệch: có nút ở cả màn Xác nhận và màn Nguồn tiền (như dòng 26) | R08 |
| 66 | A3 | "Bấm nút "Rút đề nghị" trên màn hình thì hệ thống hỏi "Rút đề nghị này? Thay đổi sẽ không có hiệu lực", với nút "Không" và nút "Rút đề nghị"." | lệch: màn Xác nhận hỏi "Rút yêu cầu này?"; danh sách kỳ hỏi "Rút đề nghị mở lại kỳ {{period}}?", danh sách năm hỏi "Rút đề nghị sửa ngày phát hành báo cáo tài chính năm {{year}}?" (`vi/fiscal-year.json`); màn tham số không hỏi (`features/accounting-policy/components/control-settings-section.tsx` gọi thẳng lệnh rút); nút đồng ý của hộp ở màn Xác nhận tô đỏ, trong khi QƯ dòng "Màu nút" không kể "Rút đề nghị" | H08, H09, H10 |
| 67 | A3 | "Bấm "Rút đề nghị" trong hộp thoại thì yêu cầu chuyển sang Đã rút, bản ghi đích hết bị khóa." | khớp | TC-04 H25; TC-05 H22 |
| 68 | A3 | "Nhật ký có dòng Sửa trên yêu cầu, màn hình hiện "Đã rút đề nghị"" | lệch chữ: "Đã rút yêu cầu" (`vi/approval.json`, `notice.withdrawn`) | H08 |
| 69 | A3 | "Rút ngay trên màn tham số kiểm soát thì hiện câu riêng "Đã rút đề nghị đổi Hạn khóa kỳ", tên tham số theo dòng đã rút" | khớp | TC-04 H25, H90 |
| 70 | A5 | "Ô Ý kiến bắt buộc. Chưa nhập thì hiện "Chưa nhập Ý kiến. Hãy nhập Ý kiến" (MSG-CHUNG-14)." | khớp | TC-03 R50 |
| 71 | A5 | "Nhập rồi, bấm "Từ chối" thì hệ thống hỏi "Từ chối thay đổi này? Không rút lại được", với nút "Không" và nút "Từ chối"." | thiếu: bấm Từ chối là gửi ngay (`features/approval/components/approval-decision.tsx`), locale không có câu hỏi này | H07, E05, E06, R06 |
| 72 | A5 | "Bấm "Từ chối" trong hộp thoại thì yêu cầu chuyển sang Từ chối, bản ghi đích giữ nguyên và hết bị khóa." | khớp ở kết quả | TC-03 H41; H07 |
| 73 | A5 | "Màn hình hiện "Đã từ chối thay đổi"." | khớp | TC-03 H41 |
| 74 | A5 | "Hệ thống gửi tin Lark cho người đề nghị …" | ngoài phạm vi | US-16 |
| 75 | A6 | "Không có nút "Xác nhận", "Từ chối", "Rút đề nghị"." | khớp | TC-03 R53 |
| 76 | A6 | "Không sửa, không xóa được" | khớp | TC-03 R53, R94 |
| 77 | A7 | "Tổng giám đốc xác nhận Ngừng dùng → yêu cầu Đổi người giữ quỹ của nguồn tiền đó chuyển Hết hiệu lực → nguồn tiền giữ người giữ quỹ cũ" | khớp; vế tin Lark ngoài phạm vi | TC-03 H107, R95, R96, E97 |
| 78 | DL 1 | "Pháp nhân của thay đổi." | khớp | TC-03 H109 |
| 79 | DL 2 | "Một dòng trong bảng Thay đổi phải chờ Tổng giám đốc xác nhận. Chọn từ bảng đó, tối đa 80 ký tự khi lưu" | khớp; code có thêm loại "Dùng lại nguồn tiền" (đã code, giữ) | TC-03 H109, H25 |
| 80 | DL 3 | "Bản ghi sẽ bị đổi nếu Tổng giám đốc xác nhận. Thay đổi là thêm bản ghi mới thì hiện mã bản ghi sẽ thêm, chẳng hạn mã nguồn tiền." | khớp ở cột của danh sách; chi tiết không có ô riêng (dòng 45) | TC-03 H109; H03 |
| 81 | DL 4 | "- Phần thay đổi: đổi gì, từ giá trị nào sang giá trị nào. Hệ thống tự điền giá trị cũ và giá trị mới." | khớp | TC-04 H27 |
| 82 | DL 4 | "- Phần lý do: chữ người đề nghị nhập ở ô "Lý do" của hộp thoại gửi (bước 2), bắt buộc, tối đa 500 ký tự" | khớp | TC-03 H109 |
| 83 | DL 5 | "Hệ thống tự ghi. Người dùng, ngày giờ dd/mm/yyyy hh:mm" | khớp | TC-03 H109 |
| 84 | DL 6 | "Một giá trị ở bảng Trạng thái của yêu cầu xác nhận." | khớp ở danh sách; chi tiết thiếu ô (dòng 45) | H03 |
| 85 | DL 7 | "Luôn khác người đề nghị. Người dùng, ngày giờ dd/mm/yyyy hh:mm" | khớp | TC-03 R56, H41 |
| 86 | DL 8 | "Ý kiến của người quyết định. Bắt buộc khi từ chối." | khớp | TC-03 R50 |
| 87 | DL 8 | "Hiện cho người quyết định, sau khi có kết quả thì người đề nghị chỉ đọc." | khớp | TC-03 H41 |
| 88 | DL 8 | "Chữ nhiều dòng, tối đa 500 ký tự." | lệch: ô không có giới hạn; DTO cho tới 4.000 ký tự (`approvals/dto/approval.dto.ts`, `MaxLength(4000)`) | E07 |
| 89 | DL 8 | "Dán quá dài thì cắt bớt và hiện MSG-CHUNG-20." | thiếu | E07 |
| 90 | DL 8 | "Yêu cầu gửi thẳng tới máy chủ mà quá dài thì hiện MSG-CHUNG-21." | thiếu: chỉ có mã chung `VALIDATION_FAILED` từ 4.001 ký tự | R07 |
| 91 | DL 9 | "Gồm tệp đang gắn với bản ghi đích, cộng tệp người đề nghị chọn ở ô "Tệp căn cứ" khi gửi (bước 2). … Một hoặc nhiều tệp trong kho tệp, tối đa 20 MB một tệp" | khớp | TC-03 H32 |
| 92 | DL 10 | "Mở bản ghi đích ở phân hệ gốc." | khớp với nguồn tiền, tham số, năm của pháp nhân đang làm việc; yêu cầu của pháp nhân khác: đặc tả chưa nói | câu hỏi mở 1, E22 |
| 93 | DL 10 | "Thay đổi là thêm bản ghi mới thì mở tới dòng đang chờ xác nhận trong danh mục." | khớp | TC-03 E118, E26 |
| 94 | TT 1 | "Giữ giá trị cũ, bị khóa" | khớp | TC-03 R44; TC-04 E66; `fiscal-years.e2e-spec.ts` R33, R34 |
| 95 | TT 1 | "Riêng nguồn tiền mà yêu cầu đang chờ chỉ là yêu cầu ngừng dùng thì vẫn sửa được và vẫn đổi được người giữ quỹ, theo FIN-02." | khớp | TC-03 R44b, H107 |
| 96 | DL 10, TT | Đường dẫn của yêu cầu Mở lại kỳ (TĐ dòng 4): "Mở bản ghi đích ở phân hệ gốc." | lệch: chỉ mở danh sách năm, không tới kỳ (`features/approval/config.ts`, `composeApprovalTargetPath`) | H04 |
| 97 | TT 1 | "Thay đổi thêm bản ghi mới: bản ghi chờ hiện trong danh mục với nhãn "Chờ xác nhận", không có nút Sửa, Xóa" | khớp | TC-03 H11, R45 |
| 98 | TT 2–4 | "Nhận giá trị mới"; "Giữ giá trị cũ, hết khóa" (Từ chối, Đã rút) | khớp | TC-03 H40, H41; TC-04 H25 |
| 99 | TT 5 | "Yêu cầu Mở lại kỳ … đang Chờ xác nhận mà kỳ ngay sau kỳ cần mở lại vừa được khóa thì chuyển Hết hiệu lực ngay lúc khóa." | khớp; tin Lark ngoài phạm vi | TC-05 H10, H39, E05, R22 |
| 100 | TT 5 | "Yêu cầu Đổi người giữ quỹ đang Chờ xác nhận mà yêu cầu Ngừng dùng của cùng nguồn tiền vừa được xác nhận thì chuyển Hết hiệu lực." | khớp | TC-03 H107, R94 |
| 101 | TĐ 1, 3, 4, 5 | Bốn dòng của bảng Thay đổi phải chờ Tổng giám đốc xác nhận | khớp | TC-03 H11, H22, H24; TC-04 H21, H22, H32; TC-05 H19, H23, H27 |
| 102 | E1 | "Hiện "Nguồn tiền TM-HL đang có yêu cầu chờ xác nhận nên chưa gửi yêu cầu mới được. Hãy chờ kết quả" … Đề nghị về nguồn tiền không rút được nên câu không có vế "hoặc rút yêu cầu đó"." | lệch: câu của nguồn tiền vẫn có vế "hoặc rút yêu cầu đó" (`vi/approval.json`, `error.APPROVAL_ALREADY_PENDING`) | R01 |
| 103 | E1 | "Loại khác giữ vế này. Ví dụ: "Hạn khóa kỳ đang có yêu cầu chờ xác nhận nên chưa gửi yêu cầu mới được. Hãy chờ kết quả hoặc rút yêu cầu đó"." | lệch: câu mở đầu bằng "Tham số kiểm soát" (`vi/approval.json`, `targetName.CONTROL_SETTING`: "Tham số kiểm soát {{label}}") | R02 |
| 104 | E1 | "Không tạo yêu cầu mới" | khớp | TC-03 R36, R151, E44 |
| 105 | E2 | "Yêu cầu chuyển cho Tổng giám đốc của pháp nhân khác." | khớp | TC-03 H45 |
| 106 | E2 | "Không còn Tổng giám đốc nào khác thì hệ thống không tạo yêu cầu, bản ghi đích giữ nguyên. Hệ thống hiện "Không có Tổng giám đốc nào khác để xác nhận thay đổi này. Hãy ký văn bản để đội phát triển gán Tổng giám đốc cho pháp nhân"" | khớp | TC-03 R65 |
| 107 | E3 | "Hệ thống chặn, bản ghi giữ nguyên, hiện "Nguồn tiền TM-HL đang có yêu cầu chờ xác nhận nên chưa sửa được. Hãy chờ kết quả" … "sửa" đổi thành "xóa" hoặc "đổi trạng thái" theo việc đã bấm." | khớp ở việc chặn và chữ của việc (TC-03 R44, R45); lệch ở vế cuối (dòng 108) | R03 |
| 108 | E3 | "Vế "hoặc rút yêu cầu đó" như E1." | lệch: nguồn tiền vẫn có vế này; tham số mở đầu bằng "Tham số kiểm soát" (`error.APPROVAL_TARGET_LOCKED`) | R03, R04 |
| 109 | E4 | "Người khác ngoài người đề nghị gửi thì hiện "Chỉ người đề nghị rút được yêu cầu này"" | khớp với người thấy được yêu cầu (TC-04 R46; TC-05 R24); lệch với người không thấy yêu cầu: máy chủ trả 404 (`approvals.service.ts`, `withdraw` gọi `assertMaySee` trước) | R10 |
| 110 | E4 | "Người đề nghị gửi thẳng lệnh rút đề nghị về nguồn tiền thì hiện MSG-CHUNG-01" | lệch: lệnh rút thành công (dòng 26) | R09 |
| 111 | E5 | "- người đề nghị không còn đang hoạt động (tài khoản Đã khóa hoặc đã nghỉ việc, theo FIN-01): chỉ từ chối được, hiện "Không xác nhận được: tài khoản của người đề nghị đang bị khóa. Hãy từ chối yêu cầu"." | khớp | TC-03 R51, R111 |
| 112 | E5 | "- người đề nghị bị khóa tạm do nhập sai mật khẩu: không tính là không còn đang hoạt động, Tổng giám đốc vẫn xác nhận được." | lệch: máy chủ từ chối bằng `APPROVAL_REQUESTER_TEMPORARILY_LOCKED`, câu "… Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý" (`approvals.service.ts`, `assertRequesterActive`; làm theo trả lời issue #82 ngày 24/12/2026, PR #155); TC-03 R110, E105 đang chốt hành vi này | H06, R05 |
| 113 | E5 | Bốn câu của nguồn tiền "xét theo thứ tự này": người giữ quỹ, tài khoản kế toán, loại tiền, quyền của người đề nghị | khớp | TC-03 R51b, R51c, R112, R113 |
| 114 | E5 | "yêu cầu ngừng dùng mà nguồn tiền đã có số dư tiền Việt hoặc số dư nguyên tệ khác 0 từ lúc đề nghị thì hiện "Không xác nhận được: nguồn tiền VCB2-HL còn số dư. Hãy từ chối yêu cầu hoặc chờ người đề nghị chuyển hết số dư"" | khớp | `finny_be/test/cash-source-balance.e2e-spec.ts` |
| 115 | E6 | "Hiện "Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" (MSG-CHUNG-08), không có nút "Xác nhận", "Từ chối", "Rút đề nghị"" | khớp ở màn Xác nhận và máy chủ; màn Nguồn tiền còn hiện nút Rút (TC-03 R122, mục N7 của FIN-02), hết khi làm dòng 26 | TC-03 R54, R98; R08 |
| 116 | E7 | "Lần sau hiện "Việc này vừa được người khác làm. Hãy tải lại trang" (MSG-CHUNG-04), không đổi gì." | khớp | TC-03 E41, E45 |
| 117 | E7 | "Riêng "Rút đề nghị": chính người đề nghị đã bấm lần trước (bấm hai lần) thì hiện lại "Đã rút đề nghị", không đổi gì." | lệch: lần sau nhận `APPROVAL_ALREADY_HANDLED`, hiện MSG-CHUNG-04 (`approvals.service.ts`, `withdraw`); TC-04 R83 đang chốt hành vi này | E08, E09 |
| 118 | E7 | "Người khác đã xử lý yêu cầu thì hiện MSG-CHUNG-04. Ví dụ: Tổng giám đốc vừa xác nhận yêu cầu đó." | lệch: hiện "Đề nghị đã được Tổng giám đốc quyết nên không rút được. Hãy xem kết quả ở Quản trị › Xác nhận của Tổng giám đốc" (`error.APPROVAL_WITHDRAW_DECIDED`); TC-03 R52, TC-04 R81 đang chốt câu này | R11 |
| 119 | E8 | "Yêu cầu giữ Chờ xác nhận, bản ghi đích giữ nguyên." | khớp | TC-03 R56 |
| 120 | E8 | "Hệ thống hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" (MSG-CHUNG-01)" | khớp với người đề nghị (403); lệch với người không thấy yêu cầu: máy chủ trả 404 (`findDecidable` gọi `assertMaySee` trước) | R12, R14 |
| 121 | E8 | "và ghi một dòng Bị từ chối" | thiếu: `ApprovalsService` ném `ForbiddenException`, không gọi `recordRejection` | R12, R13, R14 |
| 122 | QT-NQĐ | "Người quyết định giữ vai trò Tổng giám đốc đang hoạt động tại pháp nhân của thay đổi, và khác người đề nghị." | khớp | TC-03 H40, R56 |
| 123 | QT-NQĐ | "Người quyết định thay ở mục này quyết định được yêu cầu, dù không giữ vai trò ở pháp nhân của yêu cầu." (cùng nội dung issue #96 dòng 13: "Không cần giữ vai trò ở pháp nhân của bản ghi.") | khớp ở API; chưa có case trên giao diện | H11 |
| 124 | QT-NQĐ | "Ngoài người theo dòng "Tổng giám đốc của pháp nhân" và dòng "Người đề nghị là người duy nhất quyết được", không ai khác quyết định, dù yêu cầu chờ bao lâu. Người đại diện theo pháp luật không giữ vai trò Tổng giám đốc cũng không quyết định được." | khớp ở kết quả; câu trả lời theo dòng 120, 121 | R12, R14 |
| 125 | QT-NQĐ | "Yêu cầu vẫn được tạo và chuyển cho Tổng giám đốc đang hoạt động của pháp nhân khác trong nhóm, không tính người đề nghị. Chọn theo thứ tự của FIN-01: Tổng giám đốc Hoàn Long, rồi Tổng giám đốc của pháp nhân khác có mã pháp nhân nhỏ nhất." | khớp (`approval.rules.ts`, `composeFallbackOrder`); pháp nhân có hai Tổng giám đốc chưa có case | TC-03 H45, E40b; E11 |
| 126 | QT-NQĐ | "Riêng dòng 4: Tổng giám đốc mở lại kỳ thì có hiệu lực ngay, không tạo yêu cầu." | khớp | TC-05 H23 |
| 127 | QT-HL | "Pháp nhân của yêu cầu đang ngừng hoạt động thì không ai xác nhận, từ chối hay rút yêu cầu được … Yêu cầu giữ Chờ xác nhận cho tới khi pháp nhân hoạt động lại" | khớp | TC-03 R54, R98; `control-settings.e2e-spec.ts` R95 |
| 128 | QT-HL | "Hai việc khác nhau cùng chờ được. … Cùng một việc thì chặn"; "Hệ thống so trùng theo bộ khóa của bản ghi sẽ thêm"; "Xác nhận đổi người giữ quỹ trước thì yêu cầu ngừng dùng vẫn chờ." | khớp | TC-03 H107, R36, E44, E96 |
| 129 | QT-TB | "Đổi "Số ngày nhắc lại" thì từ lần chạy 08:00 kế tiếp dùng số mới: nhắc vào các ngày bằng ngày tạo yêu cầu cộng 1, 2, 3… lần số ngày mới, không tính từ lần nhắc gần nhất. Ngày đã qua không nhắc bù. Ví dụ: tạo 05/01/2027, đã nhắc 10/01 theo số 5, đổi sang 3 vào 11/01 sau 08:00 thì nhắc tiếp 14/01, 17/01/2027" | lệch: `isReminderDue` nhắc khi số bội số đã qua lớn hơn lúc nhắc gần nhất, nên ví dụ này nhắc thêm ngày 12/01/2027 (`approvals/approval.rules.ts`) | E12 |
| 130 | QT-TB | "Mỗi yêu cầu nhận nhiều nhất một tin trong một ngày, tính cả tin gửi lúc chạy bù"; "Pháp nhân của yêu cầu đang ngừng hoạt động thì không gửi tin nhắc lại." | khớp | TC-03 E53, E54, E56 |
| 131 | QT-TB | "Hoạt động lại thì gửi một lần nhắc ở lần chạy 08:00 đầu tiên, rồi nhắc theo bội số "Số ngày nhắc lại" tính từ ngày tạo yêu cầu, như FIN-01." | khớp khi yêu cầu đã qua một mốc trong lúc ngừng (TC-03 E55); chưa qua mốc nào thì đặc tả chưa rõ | câu hỏi mở 3, E23 |
| 132 | Issue #96 dòng 13; QƯ mục 2; YCC dòng 9 | "Mở bản ghi từ tin thì không chuyển pháp nhân."; "Danh sách có phân trang, mặc định 50 dòng mỗi trang."; "Tìm hoặc lọc danh sách mà không có dòng nào khớp thì hiện "Không tìm thấy kết quả phù hợp""; "Bấm tiêu đề cột thì sắp tăng, bấm lần nữa thì sắp giảm." | câu 1: khớp theo code (màn không gắn pháp nhân đang làm việc), chưa có case. Câu 2: thiếu, danh sách không phân trang. Câu 3: lệch, lọc không ra vẫn hiện "Chưa có yêu cầu xác nhận nào" (`approval-screen.tsx`; cùng dạng TASK-1494). Câu 4: thiếu, chờ duyệt quyết định 6 | H12, E02, E01, E03 |
| 133 | E4, QT-HL, bản 7957848 | "Người khác ngoài người đề nghị gửi thì hiện "Chỉ người đề nghị rút được yêu cầu này. Hãy nhờ người đề nghị rút yêu cầu"" (bản 9fdb4da chưa có câu thứ hai; dòng 109 đọc theo câu này) | lệch chữ: "Chỉ người đề nghị rút được yêu cầu này" (`vi/approval.json`, `error.APPROVAL_NOT_REQUESTER`; tiếng Anh cũng thiếu câu thứ hai) | R10, R20 |

## Hồi quy

Case đã có, chạy lại ở `/release` của story này (mức rủi ro Cao: mọi case dưới đây). Case in đậm đang chốt hành vi mà đặc tả 9fdb4da ghi khác: không chạy lại, case thay thế nằm ở bảng "Case cũ được thay" bên dưới. File TC của các story trước không bị sửa (chủ dự án dặn ngày 31/12/2026); `/work` chỉ sửa test tự động tương ứng.

- TC-03 (FIN-02 US-03): H11, H22, H24, H25, H30, H32, H40, H41, H45, H50, H101, H102, H103, H104, H105, H107, H109, E26, E40, E40b, E41, E42, E43, E44, E51, E52, E53, E54, E55, E56, E96, E97, E99, E116, E118, R36, R44, R44b, R45, R50, R51, R51b, R51c, R53, R54, R55, R56, R57, R60, R63, R65, R66, R94, R95, R96, R98, R108, R111, R112, R113, R133, R151. Đổi theo đặc tả mới: **H31, H33, H36, H106, E45, E98, E112, R52, R110, E105, R122**.
- TC-04 (FIN-02 US-04): H21, H22, H23, H25, H27, H40, H62, H66, H88, H90, E40, E57, E66, R46, R64, R101. Đổi theo đặc tả mới: **R81, R83**.
- TC-05 (FIN-02 US-05): H10, H19, H20, H22, H23, H27, H30, H39, H40, H41, H50, E05, E22, E30, E31, R20, R22, R23, R24, R25, R30, R45.
- Test e2e: `cash-sources.e2e-spec.ts`, `cash-source-balance.e2e-spec.ts`, `cash-source-versions.e2e-spec.ts`, `control-settings.e2e-spec.ts`, `control-settings-versions.e2e-spec.ts`, `period-locks.e2e-spec.ts`, `fiscal-years.e2e-spec.ts`, `resigned-approvals.e2e-spec.ts` (R47, TASK-1353).
- Test frontend: `pages/ceo-approvals-page.test.tsx`, `pages/cash-sources-page.test.tsx`, `pages/accounting-policies-controls.test.tsx`, `pages/period-reopen.test.tsx`, `pages/fiscal-year-edit.test.tsx`, `fin02-reads.test.tsx`, `fin02-openers.test.tsx`, `fin02-late-saves.test.tsx`, `router.session.test.tsx`.

Case cũ được thay (kết quả của đợt `/release` này lấy theo case mới):

| Case cũ | Hành vi cũ | Case thay ở file này |
| --- | --- | --- |
| TC-03 H31, H33, H36, H106, E112 | Người đề nghị rút được đề nghị về nguồn tiền | R08, R09 |
| TC-03 E45, E98 | Lệnh rút đề nghị nguồn tiền chạy cùng lúc lệnh xác nhận | R09 (lệnh rút luôn bị từ chối), hồi quy TC-03 E41 |
| TC-03 R52; TC-04 R81 | Rút sau khi Tổng giám đốc đã quyết hiện câu riêng | R11 |
| TC-04 R83 | Rút lần hai hiện MSG-CHUNG-04 | E08 |
| TC-03 R110, E105 | Người đề nghị bị khóa tạm thì không xác nhận được | H06, R05 |
| TC-03 R122 | Nút Rút ở màn Nguồn tiền khi pháp nhân ngừng hoạt động | R19 |

## Case mới

### Hộp gửi Tổng giám đốc xác nhận

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | B2 | KTT sửa Hạn khóa kỳ, bấm Lưu; ở hộp gửi gõ lý do, chọn hai tệp, bấm nút bỏ của tệp thứ nhất | Mỗi tệp đang chọn có nút ghi "Bỏ"; bấm thì tệp đó rời danh sách, tệp kia và lý do đã gõ còn nguyên | PENDING | |
| H02 | B2 | KTT đổi người giữ quỹ TM-HL từ KTT sang Thủ quỹ, bấm Lưu; lần khác sửa ngày phát hành năm 2025 từ 30/03/2026 sang 05/04/2026, bấm Lưu | Phần nội dung tự điền của hộp gửi nêu giá trị cũ và giá trị mới của từng lần (tên hai người; hai ngày dạng dd/mm/yyyy) | PENDING | |
| R01 | E1 | TM-HL đang chờ đổi người giữ quỹ; KTT gửi đổi người giữ quỹ TM-HL lần nữa (qua biểu mẫu, rồi gửi thẳng) | Câu E1 của nguồn tiền, kết thúc ở "Hãy chờ kết quả", không có vế rút; không có yêu cầu mới, không thêm dòng nhật ký | PENDING | |
| R02 | E1 | Hạn khóa kỳ của HL đang chờ; KTT gửi đổi Hạn khóa kỳ lần nữa | Câu E1 ví dụ thứ hai: mở đầu bằng "Hạn khóa kỳ", có vế "hoặc rút yêu cầu đó"; không có yêu cầu mới | PENDING | |
| R03 | E3 | TM-HL đang chờ đổi người giữ quỹ; gửi thẳng lệnh sửa, xóa, ngừng dùng TM-HL | Ba lần bị chặn, câu E3 với "sửa", "xóa", "đổi trạng thái", không có vế rút; nguồn tiền giữ nguyên | PENDING | |
| R04 | E3 | Hạn khóa kỳ của HL đang chờ; KTT khác sửa Hạn khóa kỳ | Bị chặn, câu E3 mở đầu bằng "Hạn khóa kỳ", có vế "hoặc rút yêu cầu đó"; giá trị cũ giữ nguyên | PENDING | |
| R17 | B2, Quyền | API. Yêu cầu đang chờ của KTT; KTT gửi PUT, PATCH, DELETE tới `/approvals/:id` kèm lý do mới; TGĐ gửi `reject` có thêm trường `status`, `decidedById`, `reason` trong body | Ba phương thức đầu không được nhận (404 hoặc 405), lý do và tệp của yêu cầu không đổi; `reject` có trường thừa bị từ chối 400, yêu cầu vẫn Chờ xác nhận | PENDING | |

### Danh sách và chi tiết ở màn Xác nhận

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H03 | B5, DL 3, 6 | TGĐ mở chi tiết một yêu cầu đổi tham số đang chờ; rồi một yêu cầu thêm nguồn tiền đã bị từ chối | Chi tiết có đủ mười trường của bảng Dữ liệu, gồm ô Bản ghi đích (yêu cầu thêm: mã nguồn tiền sẽ thêm) và ô Trạng thái | PENDING | |
| H04 | DL 10 | Yêu cầu mở lại kỳ 12/2025 của HL đang chờ; TGĐ (đang làm việc ở HL) bấm "Mở bản ghi đích" | Mở danh sách kỳ của năm 2025 ở Năm và kỳ, dòng kỳ 12/2025 nhìn thấy được, không phải danh sách năm | PENDING | |
| H12 | Issue #96 dòng 13 | GĐ MD đang làm việc ở MD, là người quyết định thay một yêu cầu của HL; mở thẳng `/ceo-approvals?request=<id>` (đường dẫn trong thư thông báo) | Mở đúng chi tiết yêu cầu của HL; pháp nhân đang làm việc trên thanh trên cùng vẫn là Mindra | PENDING | |
| H13 | UI | TGĐ mở màn Xác nhận từ menu Quản trị ở 1440, có yêu cầu ở cả năm trạng thái | Khớp khung Figma 736:321965, 739:22734: tiêu đề, hai ô lọc mặc định "Tất cả", bảng sáu cột, Chờ xác nhận ở trên, chưa dòng nào được chọn, không có khung chi tiết | PENDING | |
| E01 | QƯ mục 2 | TGĐ có 3 yêu cầu của HL; lọc Pháp nhân rồi Trạng thái sao cho không dòng nào khớp; rồi đặt lại "Tất cả". Lần khác: người chưa có yêu cầu nào | Lọc không ra: "Không tìm thấy kết quả phù hợp"; đặt lại thì đủ 3 dòng. Chưa có yêu cầu: "Chưa có yêu cầu xác nhận nào" | PENDING | |
| E02 | QƯ mục 2 | TGĐ có 51 yêu cầu, 2 yêu cầu đang chờ | Trang 1 có 50 dòng, hai dòng Chờ xác nhận đứng đầu; trang 2 có 1 dòng; đổi bộ lọc thì về trang 1 | PENDING | |
| E03 | QƯ mục 1 | TGĐ bấm tiêu đề cột Thời điểm đề nghị, bấm lần nữa; rồi cột Pháp nhân (chờ duyệt quyết định 6 ở plan) | Lần đầu sắp tăng, lần hai sắp giảm; tải lại trang thì về mặc định Chờ xác nhận xếp đầu | PENDING | |
| E04 | Tải lớn | e2e. 500 yêu cầu của HL, 100 yêu cầu đang chờ; TGĐ gọi danh sách | Trả lời dưới 2 giây; số câu truy vấn không tăng theo số yêu cầu | PENDING | |
| E20 | UI | Yêu cầu bị từ chối với Ý kiến 500 ký tự không có khoảng trắng; lần khác Ý kiến chứa `<script>alert(1)</script>` và emoji | Ý kiến hiện nguyên văn, xuống dòng trong ô, không tràn khung, không chạy thành mã | PENDING | |
| E22 | DL 10, câu hỏi mở 1 | GĐ MD đang làm việc ở MD bấm "Mở bản ghi đích" của yêu cầu đổi tham số của HL | Theo trả lời câu hỏi 1. Chưa có trả lời thì chưa chạy | PENDING | |
| R16 | Quyền | API. KT (không gửi, không quyết định) gọi chi tiết và tệp căn cứ của yêu cầu của KTT; KTT gọi tệp với `fileId` của yêu cầu khác; mở `/ceo-approvals?request=<id không thuộc mình>` | Chi tiết và tệp: 404, không lộ nội dung; trên màn hình không có khung chi tiết, không báo lỗi | PENDING | |

### Xác nhận

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H05 | B6 | e2e. TGĐ xác nhận lần lượt một yêu cầu đổi tham số, mở lại kỳ, sửa ngày phát hành | Mỗi lần có đúng hai dòng nhật ký cùng mã truy vết: dòng Sửa trên yêu cầu ghi Phân hệ FIN-21, dòng trên bản ghi đích ghi Phân hệ FIN-02 | PENDING | |
| H06 | E5 | KTT gửi yêu cầu thêm VCB3-HL, rồi bị khóa tạm do nhập sai mật khẩu; TGĐ bấm Xác nhận, đồng ý ở hộp hỏi, nhập mật khẩu | Xác nhận được: yêu cầu Đã xác nhận, nguồn tiền Đang dùng, câu "Đã xác nhận, thay đổi đã có hiệu lực" | PENDING | |
| R05 | E5 | Như H06, thêm tài khoản 1121 của nguồn tiền đã ngừng dùng | Không xác nhận được, câu E5 về tài khoản 1121 (không phải câu khóa tài khoản); yêu cầu vẫn chờ, không có dòng nhật ký, không gửi tin kết quả | PENDING | |
| E11 | E2 | HL có hai người giữ vai trò Tổng giám đốc đang hoạt động; một người (có ô Tạo FIN-02) lập yêu cầu thêm nguồn tiền của HL | Yêu cầu vào danh sách của Tổng giám đốc còn lại của HL, có nút Xác nhận, Từ chối; GĐ MD không thấy yêu cầu | PENDING | |
| E10 | A1 | HL không còn TGĐ đang hoạt động, yêu cầu của HL đang chờ ở GĐ MD và GĐ MD đang mở chi tiết; quản trị viên gán lại TGĐ cho HL; GĐ MD bấm Xác nhận | GĐ MD nhận câu E8, yêu cầu vẫn chờ; tải lại thì yêu cầu rời danh sách của GĐ MD; TGĐ HL thấy và xác nhận được | PENDING | |
| E17 | Quyền, câu hỏi mở 2 | TGĐ mở chi tiết ở thẻ A (đang làm việc ở HL), chuyển sang MD ở thẻ B, bấm Xác nhận ở thẻ A | Giữ hành vi đang có tới khi có trả lời: 409 `WORKING_COMPANY_CHANGED`, câu của FIN-01, yêu cầu vẫn chờ | PENDING | |
| E18 | Quyền, câu hỏi mở 2 | GĐ MD là người quyết định thay yêu cầu của HL; MD (pháp nhân đang làm việc) ngừng hoạt động; GĐ MD bấm Xác nhận | Giữ hành vi đang có tới khi có trả lời: lệnh bị từ chối theo quy tắc pháp nhân đang làm việc ngừng hoạt động của FIN-01, yêu cầu vẫn chờ | PENDING | |
| R18 | B6, A5 | TGĐ bấm Xác nhận, máy chủ từ chối bằng một câu E5; rồi nhập Ý kiến, bấm Từ chối, máy chủ trả `APPROVAL_ALREADY_HANDLED` | Chỉ còn câu MSG-CHUNG-04 của lần Từ chối, câu E5 cũ không còn; Ý kiến đã gõ còn nguyên | PENDING | |

### Từ chối

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H07 | A5 | TGĐ mở yêu cầu đổi tham số đang chờ, nhập Ý kiến, bấm Từ chối, rồi bấm "Từ chối" trong hộp hỏi | Hộp hỏi câu A5, nút "Không" và nút "Từ chối" màu đỏ; sau đó yêu cầu Từ chối kèm người, thời điểm, Ý kiến; tham số giữ giá trị cũ và sửa lại được; câu "Đã từ chối thay đổi"; đúng một dòng Sửa trên yêu cầu | PENDING | |
| E05 | A5, UI | Hộp hỏi Từ chối đang mở sau khi nhập Ý kiến; đóng bằng "Không", lần khác Esc, nút X, bấm ra ngoài; rồi mở lại | Mỗi cách đều đóng hộp, không gọi máy chủ, yêu cầu vẫn chờ, Ý kiến đã gõ còn nguyên; mở lại thì hộp không còn câu lỗi cũ | PENDING | |
| E06 | A5, UI | Hộp hỏi Từ chối vừa mở; nhấn Enter; rồi bấm nút "Từ chối" hai lần liền khi máy chủ trả lời chậm | Enter không gửi lệnh; hai lần bấm chỉ gửi một lệnh, nút khóa trong lúc chờ; đóng hộp thì tiêu điểm về nút Từ chối của chi tiết | PENDING | |
| E07 | DL 8 | TGĐ gõ liên tục vào ô Ý kiến quá 500 ký tự; lần khác dán 600 ký tự; rồi từ chối với đúng 500 ký tự | Gõ dừng ở ký tự thứ 500; dán thì giữ 500 ký tự đầu và hiện câu MSG-CHUNG-20 với tên ô "Ý kiến"; từ chối được, Ý kiến lưu đủ 500 ký tự | PENDING | |
| E14 | UI | TGĐ bấm "Từ chối" trong hộp hỏi lúc mất mạng; lần khác máy chủ trả lời sau khi TGĐ đã chọn dòng yêu cầu khác | Mất mạng: hộp giữ mở, hiện MSG-CHUNG-34, Ý kiến còn, bấm lại gửi được và chỉ có một dòng nhật ký. Trả lời muộn: chỉ hiện câu báo, không đóng hay đổi chi tiết đang xem | PENDING | |
| E15 | UI | Hộp hỏi Từ chối đang mở; phiên của TGĐ bị kết thúc ở máy chủ; bấm "Từ chối" | Về màn đăng nhập kèm câu báo phiên của FIN-01; yêu cầu vẫn Chờ xác nhận | PENDING | |
| E21 | UI | Mở cây truy cập của Chrome ở chi tiết và ở hộp hỏi Từ chối | Ô Ý kiến có nhãn "Ý kiến" và câu lỗi gắn với ô; hộp hỏi có vai trò hộp thoại, tên là câu hỏi, tiêu điểm nằm trong hộp | PENDING | |
| R06 | A5 | TGĐ để trống Ý kiến (lần khác chỉ gõ khoảng trắng), bấm Từ chối | Câu MSG-CHUNG-14 của ô Ý kiến dưới ô; hộp hỏi không mở; không gọi máy chủ | PENDING | |
| R07 | DL 8 | API. TGĐ gửi thẳng `reject` với Ý kiến 501 ký tự; rồi 500 ký tự | 501: 400 mã `APPROVAL_NOTE_TOO_LONG`, màn hình hiện MSG-CHUNG-21 với tên ô "Ý kiến", yêu cầu vẫn chờ, không có dòng nhật ký. 500: từ chối được | PENDING | |

### Rút đề nghị

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H08 | A3 | KTT (người đề nghị đổi Hạn khóa kỳ) mở chi tiết ở màn Xác nhận, bấm nút rút, rồi bấm nút đồng ý trong hộp | Nút ghi "Rút đề nghị"; hộp hỏi câu A3, nút "Không" và "Rút đề nghị" (màu chính); sau đó yêu cầu Đã rút, câu "Đã rút đề nghị", một dòng Sửa trên yêu cầu, tham số sửa lại được | PENDING | |
| H09 | A3 | KTT bấm Rút đề nghị ở dòng Hạn khóa kỳ của màn tham số; nhấn Esc; bấm lại rồi bấm "Rút đề nghị" trong hộp | Có hộp hỏi câu A3; Esc đóng hộp, đề nghị vẫn chờ; đồng ý thì hiện "Đã rút đề nghị đổi Hạn khóa kỳ" | PENDING | |
| H10 | A3 | KTT bấm Rút đề nghị ở dòng kỳ 12/2025 (đề nghị mở lại); lần khác ở dòng năm 2025 (đề nghị sửa ngày phát hành) | Cả hai hộp hỏi đúng câu A3 "Rút đề nghị này? Thay đổi sẽ không có hiệu lực", nút "Không" và "Rút đề nghị" | PENDING | |
| R08 | A3, Quyền | KTT có bốn đề nghị nguồn tiền đang chờ (thêm, đổi người giữ quỹ, ngừng dùng, dùng lại); mở màn Nguồn tiền và chi tiết từng đề nghị ở màn Xác nhận | Không màn nào có nút "Rút đề nghị" cho bốn đề nghị này; đề nghị đổi tham số của cùng người vẫn có nút | PENDING | |
| R09 | E4, Quyền | API. KTT gửi thẳng `withdraw` cho từng đề nghị nguồn tiền của chính mình | 403, màn hình hiện MSG-CHUNG-01; yêu cầu vẫn Chờ xác nhận, nguồn tiền giữ nguyên, không có dòng Sửa | PENDING | |
| R10 | E4, Quyền | API. Đề nghị đổi tham số của KTT đang chờ; KT (không thấy yêu cầu) gửi thẳng `withdraw`; rồi TGĐ gửi thẳng `withdraw` | Cả hai: câu E4 "Chỉ người đề nghị rút được yêu cầu này", yêu cầu vẫn Chờ xác nhận | PENDING | |
| R20 | E4, bản 7957848 | Test frontend và trình duyệt. Máy chủ trả `APPROVAL_NOT_REQUESTER` cho lệnh rút (ở màn Xác nhận, màn tham số, danh sách kỳ, danh sách năm); tiếng Việt rồi tiếng Anh | Hiện đủ hai câu của E4 bản 7957848: "Chỉ người đề nghị rút được yêu cầu này. Hãy nhờ người đề nghị rút yêu cầu"; tiếng Anh có đủ hai câu | PENDING | |
| R11 | E7 | TGĐ vừa xác nhận đề nghị đổi Hạn khóa kỳ; KTT bấm Rút đề nghị trên trang chưa tải lại (màn tham số, rồi màn Xác nhận) | MSG-CHUNG-04; đề nghị giữ Đã xác nhận; dòng được đọc lại, hết nút Rút | PENDING | |
| E08 | E7 | KTT mở đề nghị đổi tham số ở hai thẻ, rút ở thẻ A, rồi rút ở thẻ B | Thẻ B hiện lại "Đã rút đề nghị" (màn tham số: kèm tên tham số); yêu cầu vẫn Đã rút; chỉ có một dòng Sửa của lần rút đầu | PENDING | |
| E09 | E7, đồng thời | e2e. Hai lệnh `withdraw` của người đề nghị tới cùng lúc | Cả hai trả yêu cầu Đã rút; đúng một dòng Sửa; bản ghi đích hết khóa một lần | PENDING | |
| E19 | Dữ liệu cũ | Trước khi lên bản mới: KTT có đề nghị thêm nguồn tiền đang chờ, và một yêu cầu đã bị từ chối với Ý kiến 800 ký tự. Sau khi lên bản mới, KTT và TGĐ mở hai yêu cầu | Đề nghị nguồn tiền không còn nút Rút, TGĐ vẫn xác nhận hoặc từ chối được; Ý kiến 800 ký tự hiện đủ | PENDING | |

### Người quyết định

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H11 | A1, Quyền | HL không còn TGĐ đang hoạt động; KTT HL gửi đổi Hạn khóa kỳ. GĐ MD (đang làm việc ở MD, không giữ vai trò ở HL) mở menu Quản trị › Xác nhận của Tổng giám đốc, mở yêu cầu, xác nhận | Danh sách có yêu cầu với cột Pháp nhân "Hoàn Long"; chi tiết có nút Xác nhận, Từ chối; xác nhận được, tham số của HL nhận giá trị mới; pháp nhân đang làm việc vẫn là Mindra; không có dòng Bị từ chối nào | PENDING | |
| R12 | E8, Quyền | API. Yêu cầu của KTT đang chờ TGĐ; KT (không gửi, không quyết định) gửi thẳng `approve` kèm đúng mật khẩu, rồi `reject` kèm Ý kiến | Mỗi lệnh: 403, màn hình hiện MSG-CHUNG-01; yêu cầu vẫn chờ, bản ghi đích giữ nguyên; mỗi lệnh đúng một dòng Bị từ chối | PENDING | |
| R13 | E8, Quyền | API. KTT gửi thẳng `approve` cho chính yêu cầu mình đã gửi | 403, MSG-CHUNG-01; yêu cầu vẫn chờ; đúng một dòng Bị từ chối | PENDING | |
| R14 | E8, Quyền | API. HL còn TGĐ đang hoạt động; GĐ MD gửi thẳng `approve` yêu cầu của HL; lần khác người đại diện theo pháp luật của HL (không giữ vai trò Tổng giám đốc) gửi `reject` | Như R12: 403, MSG-CHUNG-01, yêu cầu vẫn chờ, mỗi lệnh một dòng Bị từ chối | PENDING | |
| R15 | Quyền | API. Không có phiên: gọi danh sách, chi tiết, tệp, `approve`, `reject`, `withdraw` | Mọi route trả 401; không có gì được ghi | PENDING | |
| E16 | Quyền | TGĐ đang mở chi tiết một yêu cầu; quản trị viên gỡ vai trò Tổng giám đốc của người này; TGĐ bấm Xác nhận | Lệnh bị từ chối theo quy tắc đổi vai trò giữa phiên của FIN-01 (phiên kết thúc, về đăng nhập); yêu cầu vẫn chờ | PENDING | |

### Nhắc lại

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| E12 | QT-TB | Giờ giả, e2e. Yêu cầu tạo 05/01/2027, Số ngày nhắc lại 5, đã nhắc 10/01; 11/01 sau 08:00 TGĐ đổi thành 3; chạy việc nhắc 08:00 các ngày 12/01 đến 17/01 | Không nhắc ngày 12/01, 13/01, 15/01, 16/01; nhắc đúng một lần ngày 14/01 và 17/01 | PENDING | |
| E13 | YCC dòng 5 | Giờ giả, e2e. Ba yêu cầu tới mốc nhắc cùng ngày; lần chạy 08:00 hỏng sau khi nhắc xong yêu cầu thứ nhất; chạy lại trong ngày | Hai yêu cầu còn lại được nhắc; yêu cầu thứ nhất không nhận tin thứ hai trong ngày | PENDING | |
| E23 | QT-TB, câu hỏi mở 3 | Giờ giả. Yêu cầu tạo ngày N, đã nhắc N+5; HL ngừng hoạt động N+6, hoạt động lại N+7; chạy 08:00 ngày N+8 | Theo trả lời câu hỏi 3. Chưa có trả lời thì chưa chạy | PENDING | |

### Ngôn ngữ và bề rộng cửa sổ

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H14 | UI | Đổi sang tiếng Anh; TGĐ mở màn Xác nhận, lọc không ra, mở chi tiết, mở hộp hỏi Từ chối; KTT mở hộp rút | Không còn chữ tiếng Việt ở nhãn, nút, câu hỏi, câu báo; tên loại thay đổi và trạng thái đổi theo ngôn ngữ; nút không vỡ vì chữ dài hơn | PENDING | |
| H15 | UI | Tiếng Anh; KTT mở hộp gửi (đổi người giữ quỹ) có một tệp đang chọn; rồi hộp rút ở màn tham số, danh sách kỳ, danh sách năm | Phần tự điền, nút bỏ tệp ("Remove"), câu hỏi rút và câu báo đều bằng tiếng Anh | PENDING | |
| H16 | Responsive | Màn Xác nhận ở 1440, một yêu cầu đang chờ được chọn | Khớp khung Figma 736:321965 và 739:23037; thêm ô Trạng thái, ô Bản ghi đích không làm lệch lưới của chi tiết | PENDING | |
| H17 | Responsive | Màn Xác nhận ở 768, mở chi tiết, mở hộp hỏi Từ chối | Không vỡ: trang không cuộn ngang, bảng cuộn trong khung, nút Từ chối và Xác nhận bấm được, hộp hỏi nằm gọn | PENDING | |
| H18 | Responsive | Màn Xác nhận ở 375, mở chi tiết có Ý kiến 500 ký tự, mở hộp hỏi Từ chối, chuyển trang của danh sách | Không vỡ như H17; nút chuyển trang và hai nút của hộp hỏi bấm được | PENDING | |
| H19 | Responsive | Hộp gửi (đổi người giữ quỹ, hai tệp đang chọn) ở 1440 | Khớp khung Figma 739:23614, thêm giá trị cũ và mới ở phần tự điền; nút "Bỏ" thẳng hàng tên tệp | PENDING | |
| H20 | Responsive | Hộp gửi như H19 ở 768 | Không vỡ: hộp nằm gọn, cuộn được tới nút Gửi | PENDING | |
| H21 | Responsive | Hộp gửi như H19 ở 375, tên tệp dài 120 ký tự | Không vỡ: tên tệp cắt bớt, nút "Bỏ" và nút Gửi bấm được | PENDING | |

### Liên story

Kiểm ảnh hưởng của story này lên story và phân hệ khác. Case cần màn của story FIN-21 chưa làm thì chạy ở `/release` của story đó; cột Nhánh ghi story bị chạm.

Case chờ story khác (chạy khi session của story đó báo đã có code; chủ dự án dặn ngày 31/12/2026):

| Case | Chờ story | Cần gì ở story đó |
| --- | --- | --- |
| H22 | FIN-21 US-02 | Màn Nhật ký: lọc thao tác Bị từ chối, mở chi tiết dòng |
| H23 | FIN-21 US-14, US-15 | Việc lập báo cáo ngoại lệ và màn Báo cáo ngoại lệ |
| H27 (thay H24) | FIN-21 US-05 (năm tài chính, nguồn tiền), US-02 và US-04 ("Xem lịch sử bản ghi" ở màn Nhật ký cho tham số) | Phần Lịch sử thay đổi của năm tài chính và của màn mở một nguồn tiền; khung lịch sử ở màn Nhật ký |
| E28, phần ba màn | FIN-21 US-12, US-15 | Màn Sự cố sửa dữ liệu và màn Báo cáo ngoại lệ cho Tổng giám đốc thay |

Các case liên story còn lại (H25, H26, R19, E24 đến E27, và phần hộp xác nhận của E28) không chờ story nào. E17, E18, E22, E23 chờ trả lời BA, không chờ story.

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H22 | Liên story, FIN-21 US-02 | Sau R12 (KT gửi thẳng lệnh xác nhận bị từ chối); người có quyền Xem FIN-21 mở màn Nhật ký, lọc thao tác Bị từ chối | Có đúng một dòng của lần gửi đó: người làm KT, pháp nhân của yêu cầu, loại đối tượng yêu cầu xác nhận; mở được chi tiết dòng | PENDING | |
| H23 | Liên story, FIN-21 US-14, US-15 | Trong một tháng: một yêu cầu được xác nhận, một bị từ chối, một hết hiệu lực, một lần gửi thẳng bị từ chối (R12); lập và mở báo cáo ngoại lệ của tháng | Bốn việc có trong báo cáo của pháp nhân của yêu cầu, mỗi việc một dòng; lần rút thứ hai (E08) không sinh dòng | PENDING | |
| H24 | Liên story, FIN-21 US-04, US-05 | Sau H05; mở Lịch sử thay đổi của tham số, kỳ và năm vừa được xác nhận | Mỗi bản ghi có một mốc của lần xác nhận, ghi phân hệ gốc FIN-02, cùng mã truy vết với dòng Sửa trên yêu cầu | BYPASS | |
| H27 | Liên story, FIN-21 US-05, US-04, US-02 | Sau H05 và sau một lần xác nhận đổi người giữ quỹ TM-HL. Mở phần Lịch sử thay đổi của năm 2025 (dưới danh sách kỳ) và của TM-HL (màn mở một nguồn tiền); mở màn Nhật ký, bấm dòng của tham số Hạn khóa kỳ, bấm "Xem lịch sử bản ghi"; bấm nút "Lịch sử" của kỳ 12/2025 | Năm, nguồn tiền, tham số: mỗi bản ghi có đúng một mốc của lần xác nhận (không có mốc lúc gửi), ghi phân hệ FIN-02, cùng mã truy vết với dòng Sửa trên yêu cầu. Kỳ: nút "Lịch sử" có lần mở lại. Màn tham số không có phần Lịch sử thay đổi (issue #130) | PENDING | |
| H25 | Liên story, FIN-02 US-04 | KTT gửi đổi Hạn khóa kỳ, rút qua hộp hỏi, gửi lại với lý do mới; TGĐ xác nhận; KTT tải lại màn tham số | Mỗi bước màn tham số theo đúng trạng thái: nhãn Chờ xác nhận, hết nhãn sau khi rút, giá trị mới và hết nhãn sau khi xác nhận; chạy lại TC-04 H22, H23, H66 không đổi kết quả | PENDING | |
| H26 | Liên story, FIN-02 US-02, US-05 | KTT gửi mở lại kỳ 12/2025 và sửa ngày phát hành năm 2025; rút đề nghị mở lại qua hộp hỏi mới; gửi lại rồi khóa kỳ 01/2026 | Rút xong kỳ và năm sửa lại được; khóa kỳ liền sau làm đề nghị mở lại Hết hiệu lực như trước; chạy lại TC-05 H10, H22, H30, H39 không đổi kết quả ngoài câu hỏi của hộp rút | PENDING | |
| R19 | Liên story, FIN-02 US-03 | KTT có đề nghị đổi người giữ quỹ TM-HL và ngừng dùng VCB-HL đang chờ; mở màn Nguồn tiền; rồi HL ngừng hoạt động, mở lại | Hai dòng có nhãn chờ, không có nút Rút đề nghị ở cả hai lúc; VCB-HL (chỉ chờ ngừng dùng) vẫn sửa được khi HL hoạt động; chạy lại TC-03 R44, R44b | PENDING | |
| E24 | Liên story, FIN-01 đăng nhập | Sau H06 (yêu cầu của KTT đang bị khóa tạm được xác nhận); KTT đăng nhập từ đúng địa chỉ đang bị khóa tạm | Vẫn bị chặn đăng nhập theo câu khóa tạm của FIN-01 tới hết hạn; việc xác nhận không gỡ khóa tạm, không ghi thêm dòng nhật ký trên tài khoản KTT | PENDING | |
| E25 | Liên story, FIN-01 vai trò | Yêu cầu của HL đang chờ TGĐ HL; quản trị viên gỡ vai trò Tổng giám đốc của người này (HL không còn TGĐ); GĐ MD mở màn Xác nhận; rồi quản trị viên mở màn rà soát quyền của HL | Yêu cầu chuyển sang danh sách của GĐ MD, có nút quyết định; việc gỡ vai trò và màn rà soát quyền của FIN-01 chạy như trước (chạy lại TC-03 H90, H95) | PENDING | |
| E26 | Liên story, FIN-13 | TGĐ xác nhận ngừng dùng VCB-HL và xác nhận mở lại kỳ 12/2025; người lập bút toán mở Lập bút toán | Ô Nguồn tiền không còn VCB-HL; ghi sổ được bút toán ngày trong kỳ 12/2025; chạy lại TC-03 H118 và bộ e2e bút toán theo kỳ của FIN-13 | PENDING | |
| E27 | Liên story, FIN-03 | Giờ giả. Yêu cầu đổi mã đối tác của MD chờ duyệt, Số ngày nhắc lại của MD là 2; chạy việc nhắc sau khi đổi luật nhắc của yêu cầu xác nhận (việc 6 của plan) | Yêu cầu đổi mã đối tác vẫn được nhắc theo luật riêng của FIN-03 như trước; chạy lại TC-04 H41 và `partner-code-changes.e2e-spec.ts` | PENDING | |
| E28 | Liên story, FIN-21 US-12, US-15; FIN-01, FIN-02 hộp xác nhận | HL không còn TGĐ đang hoạt động: mở màn Xác nhận, Sự cố sửa dữ liệu, Báo cáo ngoại lệ bằng GĐ MD. Lần khác: mở hộp xóa phòng ban (FIN-01) và hộp ngừng dùng loại tiền (FIN-02) | Cùng một người (GĐ MD) là Tổng giám đốc thay của HL ở cả ba màn. Hai hộp xác nhận dùng chung `ConfirmQuestionDialog` giữ nguyên chữ và màu nút | PENDING | |

## Ghi chú kết quả

- H24: BYPASS trước khi chạy. BA trả lời issue #130 ngày 30/12/2026: tham số kiểm soát không có phần Lịch sử thay đổi, kỳ kế toán dùng nút "Lịch sử" đã có. Thay bằng H27.
