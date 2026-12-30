```yaml
user_story:
  id: US-07-phan-quyen-nhat-ky-va-che-so
  group: fin-03
  title: "Phân quyền, nhật ký thao tác, báo CEO, che số giấy tờ cá nhân và xuất Excel"
  status: IN_PROGRESS
  sources:
    use_case: "docs/product/release-0/fin-03/uc-4-01-xem-danh-sach-va-tim-doi-tac.md (bước 4, 6, nhánh 4b), docs/product/release-0/fin-03/uc-4-02-them-va-sua-doi-tac.md (nhánh 1a), docs/product/release-0/fin-03/uc-4-03-xem-chi-tiet-doi-tac.md (bước 4)"
    rules: "FIN-03 QT-18, QT-19, QT-32, QT-34, QT-36; FIN-03 overview.md mục 1 (người giữ vai trò Quản trị không dùng được quyền Tạo, Sửa, Xóa ở FIN-03); FIN-01 examples-and-nfr.md mục 6 dòng 11 (mở trang không có quyền)"
    figma: "383:23692, 383:23724"
  tasky: [TASK-1128, TASK-1296, TASK-1297, TASK-1299, TASK-1397]
  in_scope: "Ô quyền FIN-03 trên mọi lệnh của danh bạ, xét tại pháp nhân đang làm việc (QT-19), và quy tắc người giữ vai trò Quản trị chỉ xem. Trang FIN-03 mở thẳng khi thiếu ô: câu báo không có quyền và một dòng Bị từ chối (FIN-01 mục 6 dòng 11, UC 4.2 1a). Ẩn nút theo ô quyền ở màn danh bạ và trang chi tiết (UC 4.1, UC 4.3 bước 4). Nhật ký mọi thao tác trên đối tác, nhóm, tên gọi khác, tài khoản ngân hàng, thiết lập theo pháp nhân, yêu cầu đổi mã, đề xuất gộp, lượt nhập, lần xuất và lần bấm 'Hiện' (QT-18). Thông báo kiểm soát cho mọi Tổng giám đốc khi gộp được xác nhận và khi đổi mã có hiệu lực (QT-32 a đến d); thông báo về tài khoản ngân hàng của đối tác đã ghi sổ ở US-02-tai-khoan-ngan-hang. Che số của đối tác cá nhân ở danh sách, trang chi tiết, trả lời của lệnh ghi, hộp thoại gợi ý trùng, trang so sánh gộp, và nút 'Hiện' (QT-34). Xuất danh bạ ra Excel theo mẫu MISA, có bộ lọc 'Ngày tạo' (QT-36, UC 4.1 bước 4, 6)."
  out_of_scope: "Báo cáo ngoại lệ hằng tháng (QT-32 e đến g, FIN-21). Tin Lark: thông báo gửi qua email cho tới khi nối Lark (FIN-04, Q24). Màn xem nhật ký (FIN-21) và phần Lịch sử thay đổi ở trang chi tiết (US-01-danh-ba-doi-tac), trừ việc che số ở phần đó. Gắn và gỡ tệp đính kèm (FIN-21 QT-30). Thứ tự chuyển sổ sang MISA (QT-36 d, FIN-02). Che số trên thẻ Dòng chờ chọn và ở kết quả lượt nhập (US-03-nhap-tu-excel). Quyền duyệt đổi mã theo vai trò (QT-24.2, US-05-doi-ma-doi-tac)."
  depends_on: [FIN-01 US-01-nhat-ky-truy-cap, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, US-01-danh-ba-doi-tac]
  acceptance_criteria:
    - "Quyền trên FIN-03 xét theo các vai trò người dùng giữ tại pháp nhân đang làm việc, ở mỗi yêu cầu; người không có ô Xem không đọc được gì của danh bạ; người có ô Xem thấy toàn bộ danh bạ, không theo phòng ban; lệnh ghi mang pháp nhân khác pháp nhân đang làm việc của phiên bị từ chối (QT-19 a, h, FIN-01 QT-08)"
    - "Ô Tạo cho thêm đối tác, tạo nhanh đối tác, nhập Excel, đọc các lượt nhập và dòng Chờ chọn, xử lý dòng Chờ chọn, tạo đề xuất gộp. Ô Sửa cho sửa đối tác, gửi yêu cầu đổi mã, thêm và sửa tài khoản ngân hàng, đổi tài khoản mặc định, sửa thiết lập theo pháp nhân, xóa tên gọi khác, xóa mã cũ lưu từ dòng nhập Excel, thêm, sửa và xóa nhóm đối tác, bấm 'Hiện'. Ô Xóa cho ngừng dùng, dùng lại, xóa đối tác và tài khoản ngân hàng. Thiếu ô thì máy chủ từ chối và ghi một dòng Bị từ chối có đường dẫn, việc định làm và lý do (QT-19 c, d, e)"
    - "Dòng thiết lập theo pháp nhân của một công ty cần ô quyền tại chính công ty đó (QT-19 b)"
    - "Xác nhận hay từ chối gộp chỉ cho người giữ vai trò Kế toán hoặc Kế toán trưởng tại công ty đang làm việc, khi công ty đó còn hoạt động; hàng FIN-03 không có ô Duyệt; ô Xuất dữ liệu nạp sẵn cho Kế toán và Kế toán trưởng (QT-19 f, g)"
    - "Người giữ vai trò Quản trị ở bất kỳ công ty nào không thêm, sửa, xóa được gì ở FIN-03, kể cả khi giữ thêm vai trò có ô đó; phiên của họ không có các ô này và có `isAdministrator` (overview mục 1, QT-19; `isAdministrator` từ PR #40)"
    - "Nút mà người dùng không có ô để dùng thì không hiện ở màn danh bạ và trang chi tiết: 'Thêm đối tác', 'Nhập từ Excel', 'Đề xuất gộp' cần ô Tạo; 'Sửa', 'Đổi mã', 'Thêm tài khoản', 'Hiện', nút 'Xóa' ở dòng tên gọi khác và ở mã cũ lưu từ dòng nhập Excel cần ô Sửa; 'Ngừng dùng', 'Dùng lại', 'Xóa' cần ô Xóa; 'Xuất ra Excel' cần ô Xuất dữ liệu (UC 4.1, UC 4.3 bước 4, FIN-01 mục 6 dòng 11)"
    - "Mở thẳng đường dẫn của một trang FIN-03 mà thiếu ô thì hiện 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'; người giữ vai trò Quản trị mở trang thêm, sửa, đổi mã, ngừng dùng hoặc xóa đối tác thì hiện 'Người giữ vai trò Quản trị không thêm, sửa, xóa đối tác được. Hãy nhờ kế toán'. Trang không đọc dữ liệu, máy chủ ghi đúng một dòng Bị từ chối mỗi lượt mở; đổi pháp nhân không sinh thêm dòng nào (FIN-01 mục 6 dòng 11, UC 4.1 nhánh 4b, UC 4.2 1a)"
    - "Mỗi thao tác của QT-18 ghi một dòng nhật ký có giá trị trước và sau, chỉ các trường đổi; lưu lại đúng giá trị cũ thì không ghi; các dòng của một lần gộp chung một mã lần thao tác; đối tác do lượt nhập tạo ghi dưới tên người tải tệp (QT-18; Q25 của plan: kể cả lần từ chối gộp và dòng thiết lập theo pháp nhân)"
    - "Nhật ký không chứa số tài khoản hay số giấy tờ ở dạng rõ; dòng của lần bấm 'Hiện' không chứa số; mã số thuế của cá nhân ghi dưới trường được mã hóa (QT-18, QT-34 b; Q26 của plan)"
    - "Gộp được xác nhận và đổi mã có hiệu lực gửi thông báo kiểm soát cho mỗi người giữ vai trò Tổng giám đốc ở mọi công ty, mỗi người một tin; tin nêu ai làm, lúc nào, đối tác nào, việc gì; tài khoản chỉ ghi ngân hàng và 4 số cuối; tin gộp liệt kê tài khoản chuyển sang (QT-32 a, b, c, d; tin qua email cho tới khi nối Lark)"
    - "Đối tác cá nhân: số giấy tờ, số giấy tờ khác, mã số thuế, số tài khoản hiện dạng che, chỉ 4 số cuối, ở danh sách, trang chi tiết, Lịch sử thay đổi, hộp thoại gợi ý trùng, trang so sánh gộp và trả lời của lệnh ghi; số từ 4 ký tự trở xuống thì che hết; số tài khoản của tổ chức hiện đủ; so trùng dùng số đủ (QT-34 a, c, d; FIN-01 QT-21a a; Q26 của plan)"
    - "Người có ô Sửa bấm 'Hiện' trên trang chi tiết để xem số đủ, nút đổi thành 'Ẩn'; mỗi lần bấm 'Hiện' ghi một dòng nhật ký; bấm 'Ẩn', tải lại hay rời trang thì số che lại; người giữ vai trò Quản trị chỉ thấy bản che (QT-34 b)"
    - "Ô đang nhập trên biểu mẫu hiện đủ; số đã lưu mở ở biểu mẫu sửa hiện dạng che, bấm 'Hiện' cạnh ô để xem đủ, hộp 'Sửa tài khoản' cũng vậy; biểu mẫu sửa không gửi lại số đã che, và máy chủ không lưu số có dấu che (QT-34 a, c)"
    - "Người có ô Xuất dữ liệu thấy nút 'Xuất ra Excel' ở màn danh bạ; tệp có đúng các dòng đang lọc, kể cả bộ lọc 'Ngày tạo', theo mẫu MISA: mã, tên, loại, mã số thuế, địa chỉ, điện thoại, email, tư cách, nhóm; không có số tài khoản và số giấy tờ; mỗi lần xuất ghi một dòng nhật ký Xuất dữ liệu; quá 20.000 dòng thì báo thu hẹp bộ lọc, không ghi nhật ký; không có dòng nào thì nút mờ và nói vì sao, xuất xong báo số đối tác, xuất lỗi thì báo 'Xuất không thành công. Hãy thử lại' (UC 4.1 bước 4, 6, 6a, 6b, QT-36 a, b, c; Q27 của plan; máy chủ và màn hình xong từ PR #34, ba câu báo từ TASK-1296)"
```

## Open questions for PO

1. **(non-blocking) Thông báo kiểm soát chỉ gửi qua email cho tới khi nối Lark có được không? (Q24)**
   Why it matters: QT-32 a nói tin đi qua Lark và email. Finny chưa nối Lark (FIN-04), nên Tổng giám đốc chỉ nhận email.
   Best guess (đang làm): gửi email cho mọi người giữ vai trò Tổng giám đốc có tài khoản đang hoạt động, mỗi người một tin, kể cả người làm; thêm Lark khi có FIN-04.

2. **(đã làm 21/12/2026) Thông báo khi đối tác đã có chứng từ ghi sổ được thêm tài khoản hoặc đổi tài khoản mặc định (QT-32 b ý 3) làm khi nào? (Q30)**
   Trả lời: máy chủ gửi từ khi có bút toán ghi sổ của FIN-13 (`d5f24b16`), mỗi Tổng giám đốc một tin; đối tác chưa có bút toán ghi sổ thì không gửi. Câu "Đã báo Tổng giám đốc" trên màn hình có từ TASK-1299, case ở US-02.

3. **(non-blocking) Số giấy tờ, mã số thuế và số tài khoản của đối tác cá nhân có phải mã hóa trong database như dữ liệu nhân viên của FIN-01 không? (Q9)**
   Why it matters: QT-34 nói che khi hiện, không nói cách lưu. FIN-01 mã hóa cùng loại số của nhân viên.
   Best guess (đang làm): không mã hóa trong bảng đối tác ở giai đoạn 0, chỉ che khi trả về; trong nhật ký, mã số thuế cá nhân ghi dưới trường `personalTaxCode`, cùng số giấy tờ, được mã hóa như dữ liệu cá nhân của FIN-01 (có test từ `b85285b`).

4. **(non-blocking) Một tổ chức có mã số thuế hoặc số tài khoản trùng số của một cá nhân: số đủ của tổ chức cho người xem biết số của cá nhân đó. Có cần che không? (Q32)**
   Why it matters: QT-34 c cho so trùng bằng số đủ, QT-34 d cho hiện đủ số của tổ chức. Khi gợi ý một cá nhân cho dòng tổ chức trùng số, ví dụ ở thẻ Dòng chờ chọn của lượt nhập, số đủ của dòng tổ chức hiện ngay cạnh cá nhân được gợi ý, nên người xem biết số đủ của cá nhân.
   Best guess (từ TASK-1297; câu này đã rời trang hỏi BA ngày 30/12/2026, dev làm theo đề xuất): ở dòng nhập Excel thì che số của dòng tổ chức khi số đó là của một cá nhân trong danh bạ (US-03 E17). Các màn khác của danh bạ giữ đúng chữ QT-34 d: số của tổ chức hiện đủ.

Last synced: 2026-12-30 (TASK-1297, theo BA trả lời ngày 30/12/2026: đọc lượt nhập cần ô Tạo). Trước đó: 2026-12-30 (TASK-1297: số từ 4 ký tự trở xuống, "Hiện" trong hộp "Sửa tài khoản", đường dẫn ngừng dùng và xóa, câu hỏi 4). Trước đó: 2026-12-30 (TASK-1299: nút "Xóa" ở mã cũ cần ô Sửa; câu hỏi 2 đã làm). Trước đó: 2026-12-29 (TASK-1296, TASK-1397: "Hiện", ẩn nút theo ô, câu cho Quản trị, che số ở Lịch sử thay đổi). Trước đó: 2026-12-10 (PR #34, #40: ẩn nút và chặn trang theo ô, xuất Excel trên màn hình, `isAdministrator`)
