```yaml
user_story:
  id: US-04-quy-che-va-chinh-sach-ke-toan
  group: fin-02
  title: "Quy chế hạch toán, lựa chọn chính sách kế toán, tham số kiểm soát và lựa chọn của Tổng giám đốc"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md mục 4.7; mục 4.2 nhánh 4e và luồng sửa nhánh 3a; docs/r0-fin-21.md mục 4.9 (bản 31d385b, 18/12/2026). Chữ của TASK-1247 đối chiếu docs/r0-fin-02.md bản fb1f16c, 23/12/2026"
    sequence: "docs/product/release-0/fin-02/sequences.md#16-quy-chế-hạch-toán, #9-lựa-chọn-chính-sách-kế-toán, #10-tham-số-kiểm-soát-và-lựa-chọn-của-tổng-giám-đốc, #1-đề-nghị-chờ-tổng-giám-đốc-xác-nhận"
    database: "docs/product/release-0/fin-02/database.md, đợt 4 (accounting_regulations, replaced_files, accounting_policy_choices, company_control_settings); bảng đã tạo 16/12/2026"
    figma: "FIN-02 383:927 (4.7)"
  tasky: TASK-1220, TASK-1247
  in_scope: "UC 4.7 cả năm luồng. Quy chế: bước 1 đến 3, ngoại lệ Quy chế 3a đến 3g, kiểm thêm 1, 6. Lựa chọn chính sách: bước 1 đến 5, ngoại lệ 1a, 4a, 5a, 5c, 5d, 5e; 11 lựa chọn: 10 dòng của Bảng 4.7b và dòng Hàng về chưa có hóa đơn đặt sau dòng 3 (issue #28); lựa chọn 1 và 10 cố định, không có nút Sửa (issue #26, QT-91 f); dòng 4 nhập số tiền, dòng 5 nhập số nguyên 1 đến 36, các dòng còn lại là chữ tối đa 500 ký tự (issue #26); hàm trả giá trị đang có hiệu lực của một năm cho phân hệ khác, kể cả giá trị đề xuất khi năm chưa áp dụng (QT-36 f). Tham số kiểm soát: bước 1 đến 4, ngoại lệ Tham số 3a, 3b, 4a, 4b, 4c, kiểm thêm 5; loại đề nghị Đổi tham số kiểm soát trên màn hình Xác nhận của Tổng giám đốc của story 3 (FIN-21 UC 4.9). Lựa chọn của Tổng giám đốc: bước 1 đến 3, ngoại lệ 2a, 3a, 3b, kiểm thêm 4; Số ngày nhắc lại thay hằng số 5 ngày ở việc nhắc đề nghị chờ Tổng giám đốc (story 3) và nhắc đổi mã đối tác chờ duyệt (FIN-03 QT-24.2 a, QT-24.4 b). Thông báo kiểm soát của Bảng 3.1 cho đổi lựa chọn khác giá trị nạp sẵn, đổi tham số, đổi lựa chọn của Tổng giám đốc (QT-84 a, b, j). Mục Chính sách kế toán ở trang Lối vào Danh mục. Phần để lại của US-01: hộp cảnh báo thiếu quy chế chủ đề Tài khoản khi thêm tài khoản (UC 4.2 nhánh 4e, QT-12, kiểm thêm 2), bỏ Khóa ghi sổ phải chọn quy chế làm căn cứ (luồng sửa nhánh 3a, QT-11 c, QT-63 f), khóa ngoại accounts.unlockRegulationId; quy chế đang là căn cứ bỏ Khóa ghi sổ được xử lý như quy chế đang được lựa chọn chính sách dẫn chiếu (issue #27). Tám phần Figma chưa vẽ làm theo cách bố trí dev ghi ở issue #28."
  out_of_scope: "Khóa mọi lựa chọn của năm khi năm đã có bút toán ghi sổ (ngoại lệ 5b, QT-36 a): chưa có bút toán, ghi vào mục Việc để lại của index. Báo cáo ngoại lệ hằng tháng (QT-85): story này chỉ ghi nhật ký đủ để báo cáo đọc sau. Nơi dùng hai tham số: hạn khóa kỳ và thông báo quá hạn (QT-86), nhắc điền ngày phát hành mỗi tuần (QT-87 e): story 5. Cảnh báo thiếu quy chế chủ đề Chứng từ (QT-45): story 8. Khóa ô Đổi chính sách cho vai trò Quản trị ở ma trận quyền (kiểm thêm 3): đã có ở FIN-01. Tin Lark: gửi qua email như các tin khác cho tới khi nối Lark. Bố trí tablet, điện thoại."
  depends_on: [US-01-he-thong-tai-khoan, US-02-nam-tai-chinh-va-ky, US-03-loai-tien-va-nguon-tien (bảng đề nghị, hộp gửi chung, màn hình Xác nhận của Tổng giám đốc, kho tệp), FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, FIN-01 US-04-cai-dat-ban-dau-va-thong-bao]
  acceptance_criteria:
    - "Thẻ Quy chế hạch toán liệt kê quy chế của công ty đang làm việc, mới nhất theo ngày áp dụng ở trên, lọc theo chủ đề và Thiếu tệp, có trạng thái trống; bấm số văn bản mở chi tiết kèm tệp đã ký, các lựa chọn và tài khoản đang dẫn chiếu; nút Thêm, Sửa, Xóa hiện theo quyền Tạo, Sửa, Xóa (Quy chế bước 1, QT-63)"
    - "Thêm, sửa quy chế theo Bảng 4.7a: chặn đúng câu khi trùng số văn bản trong công ty, thiếu trường bắt buộc, ngày ban hành sau hôm nay, ngày áp dụng trước ngày ban hành, tệp quá 20 MB, lỗi lưu tệp (biểu mẫu giữ mở cùng dữ liệu); cùng số văn bản ở công ty khác thì lưu được; thiếu tệp vẫn lưu và dòng hiện nhãn Thiếu tệp (Quy chế bước 2, 3, 3a, 3c đến 3g, kiểm thêm 1, 6, QT-34 a)"
    - "Quy chế đang được lựa chọn chính sách dẫn chiếu hoặc đang là căn cứ bỏ Khóa ghi sổ của một tài khoản: khóa số văn bản, chủ đề, ngày áp dụng, vẫn sửa được nội dung và thay tệp, tệp cũ giữ nhãn Đã thay và vẫn tải được, lần sửa ghi nhật ký riêng cho báo cáo ngoại lệ; xóa bị chặn đúng câu 3b, hoặc câu của issue #27 khi chỉ có tài khoản dẫn chiếu; quy chế khác xóa được sau hộp hỏi xác nhận (Quy chế bước 3, 3b, QT-34 b, QT-85, QT-93 d, issue #27)"
    - "Thẻ Lựa chọn chính sách theo công ty và năm: công ty chưa có năm thì hiện câu 1a kèm liên kết mở năm cho người có quyền Tạo; năm chưa áp dụng thì hiện giá trị đề xuất (của năm liền trước kèm căn cứ và quy chế, không có thì giá trị nạp sẵn theo luật) kèm ô báo năm chưa áp dụng (chữ ở issue #28) và nút Áp dụng cho năm; áp dụng xong nút ẩn; tiêu đề thẻ đếm số lựa chọn và số đã khóa theo số thật; phân hệ khác đọc được giá trị đề xuất khi năm chưa áp dụng (Lựa chọn bước 1 đến 3, 1a, QT-35 a, QT-36 f)"
    - "Người có quyền Đổi chính sách sửa từng lựa chọn: thiếu căn cứ pháp lý, giá trị khác nạp sẵn mà thiếu lý do hoặc chưa gắn quy chế thì chặn đúng câu (Áp dụng cho năm cũng kiểm 5a); quy chế gắn chưa có tệp thì vẫn lưu kèm câu nhắc; giá trị khác nạp sẵn thì Tổng giám đốc nhận một thông báo kiểm soát; giá trị chữ chỉ coi là khác nạp sẵn sau khi bỏ khoảng trắng thừa và không phân biệt hoa thường; Ngưỡng ghi nhận tài sản cố định phải lớn hơn 0, Số tháng phân bổ công cụ dụng cụ phải từ 1 đến 36, sai thì chặn đúng câu của issue #26; lựa chọn 1 và 10 ghi Không đổi được; người không có quyền Đổi chính sách, kể cả có quyền Sửa, chỉ xem và lệnh gửi thẳng bị từ chối (bước 4, 5, 4a, 5a, 5c, 5d, 5e, QT-35, QT-63 c, QT-84, QT-91 f, issue #26)"
    - "Nhóm Tham số kiểm soát hiện hai tham số của Bảng 4.7d với giá trị nạp sẵn 20 và 90 cho mỗi công ty; đổi khi lựa chọn xác nhận đang Tắt: biểu mẫu có ô Lý do bắt buộc, giá trị ngoài khoảng bị chặn đúng câu, lưu xong có hiệu lực ngay và Tổng giám đốc nhận thông báo kiểm soát (Tham số bước 1 đến 3, 3a, kiểm thêm 5, QT-82, QT-84)"
    - "Đổi tham số khi lựa chọn xác nhận đang Bật: biểu mẫu không có ô lý do, lưu thì mở hộp gửi chung; gửi xong dòng hiện giá trị mới Chờ xác nhận, nút Sửa tắt, hệ thống vẫn dùng giá trị cũ; Tổng giám đốc xác nhận thì giá trị mới có hiệu lực từ lúc đó, từ chối hoặc người đề nghị rút thì giá trị cũ giữ nguyên; người đề nghị nhận tin kết quả (Tham số bước 3, 4, 3b, 4a, 4c, QT-82 e, QT-83, FIN-21 4.9)"
    - "Nhóm Lựa chọn của Tổng giám đốc: mọi người có quyền Xem đều thấy; chỉ người giữ vai trò Tổng giám đốc tại công ty sửa được, người khác kể cả Kế toán trưởng thấy nút tắt và lệnh gửi thẳng bị từ chối; Số ngày nhắc lại ngoài 1 đến 30 bị chặn; lưu có hiệu lực ngay, mọi Tổng giám đốc và Kế toán trưởng của công ty nhận thông báo kiểm soát; lựa chọn của công ty khác không đổi; tắt xác nhận khi còn đề nghị chờ thì đề nghị đó vẫn chờ (bước 1 đến 3, 2a, 3a, 3b, kiểm thêm 4, QT-88, QT-84 b)"
    - "Đề nghị chờ Tổng giám đốc và yêu cầu đổi mã đối tác chờ duyệt được nhắc lại theo Số ngày nhắc lại của công ty của đề nghị, đổi số ngày thì lần nhắc sau theo số mới (Tham số 4b, Bảng 4.7e dòng 2, QT-83 f, FIN-03 QT-24.2 a)"
    - "Thêm tài khoản khi công ty chưa có quy chế chủ đề Tài khoản thì hiện hộp chọn Vẫn lưu hoặc Khai báo quy chế, có quy chế rồi thì không hiện; bỏ Khóa ghi sổ phải chọn quy chế làm căn cứ, tài khoản dùng chung chọn quy chế của Hoàn Long, thiếu thì chặn đúng câu (UC 4.2 nhánh 4e, luồng sửa 3a, QT-11 c, QT-12, QT-63 f, kiểm thêm 2)"
    - "TASK-1247: hộp hỏi xóa quy chế và câu thiếu lý do khi đổi lựa chọn chính sách, khi đổi tham số ghi đúng chữ của đặc tả bản fb1f16c, 23/12/2026, chỉ đổi chữ; dòng ghi chú hộp gửi khi đổi tham số kiểm soát cũng theo bản đó (Quy chế bước 3, 5e, Tham số 3a, QT-93 d, Bảng 3.3 dòng 7)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bốn bảng của đợt 4 đã có; chưa có khóa ngoại accounts.unlockRegulationId, module backend, kiểu dùng chung, mã lỗi, API, feature và trang frontend, mục Chính sách kế toán ở trang Lối vào Danh mục."
      - "Cần code của US-03 (bảng đề nghị, hộp gửi chung, màn hình Xác nhận, dịch vụ lưu tệp): hiện chưa commit, nhánh của story này tách từ e5fcb13 nên chưa có. /work chỉ bắt đầu sau khi US-03 đã commit và nhánh này rebase lên."
      - "Module đề nghị của US-03 chưa có phần xử lý loại Đổi tham số kiểm soát; số ngày nhắc lại đang là hằng số 5 ở cả việc nhắc đề nghị và nhắc đổi mã đối tác của FIN-03."
      - "Chưa có loại thông báo kiểm soát cho đổi lựa chọn chính sách, đổi tham số, đổi lựa chọn của Tổng giám đốc."
      - "Chưa có bảng bút toán ghi sổ nên chưa kiểm được năm đã có bút toán (5b, QT-36 a)."
      - "Biểu mẫu tài khoản của US-01 chưa có hộp cảnh báo 4e và ô chọn quy chế căn cứ khi bỏ Khóa ghi sổ."
      - "database.md còn ghi giá trị nạp sẵn cũ của Tỷ giá giao dịch thực tế và Hàng về chưa có hóa đơn; cập nhật theo Bảng 4.7b và issue #28 ở /plan. Enum AccountingPolicyKey đã đủ 11 mã."
      - "Figma 4.7 thiếu tám phần, BA chốt làm ngay theo bố trí dev ghi ở issue #28; hộp sửa tham số trên Figma còn ô Lý do, làm theo đặc tả. Biểu đồ 16 và 10 trong sequences.md đã bổ sung nhánh 3f, 3g và chỗ nhập lý do theo bản đặc tả mới."
      - "TASK-1247: câu hộp hỏi xóa quy chế và hai câu thiếu lý do trong locale accounting-policy còn chữ trước bản fb1f16c; dòng ghi chú hộp gửi khi đổi tham số cũng còn chữ cũ."
    last_verified: 2026-12-23
```

## Open questions for PO

1. **(non-blocking) Issue #30 ở finny-tai-lieu-ba: số văn bản quy chế có gạch chéo có được ghi vào thông báo kiểm soát bỏ Khóa ghi sổ không.**
   Why it matters: QT-84 d chỉ cho mã gồm chữ, số, gạch nối vào tin, nhưng câu mẫu Bảng 3.1 dòng 10 ghi "01/2027/QC-HL".
   Best guess: riêng số văn bản dùng mẫu rộng hơn (thêm gạch chéo, dấu chấm, tối đa 50 ký tự); dev làm theo cách này trong lúc chờ.

Đã trả lời:

1. **(đã trả lời 18/12/2026) Issue #26 ở finny-tai-lieu-ba: kiểu giá trị của từng lựa chọn chính sách.**
   Trả lời: dòng 4 là số tiền nguyên lớn hơn 0 (phần "và dùng trên 1 năm" là chữ cố định cạnh ô), dòng 5 là số nguyên 1 đến 36, các dòng còn lại là chữ tối đa 500 ký tự, so sau khi bỏ khoảng trắng thừa và không phân biệt hoa thường. Lựa chọn 1 cố định như lựa chọn 10. Hai câu báo sai khoảng ở comment của issue.
2. **(đã trả lời 18/12/2026) Issue #27 ở finny-tai-lieu-ba: quy chế đang là căn cứ bỏ Khóa ghi sổ của tài khoản.**
   Trả lời: không xóa được, khóa ba ô khi sửa, sửa thì vào báo cáo ngoại lệ. Câu báo riêng (chữ ở issue); quy chế có cả hai loại dẫn chiếu thì dùng câu 3b trước.
3. **(đã trả lời 18/12/2026) Issue #28 ở finny-tai-lieu-ba: phần Figma chưa vẽ và chỗ lệch.**
   Trả lời: làm ngay tám phần theo bố trí dev ghi; ô báo năm chưa áp dụng dùng chữ BA sửa. Giữ dòng Hàng về chưa có hóa đơn như Figma (11 lựa chọn; giá trị nạp sẵn và căn cứ ở issue), giá trị nạp sẵn của lựa chọn 1 theo Bảng 4.7b. Hộp sửa tham số khi đang Bật không có ô Lý do; tiêu đề thẻ đếm theo số thật.

Last synced: 2026-12-23
