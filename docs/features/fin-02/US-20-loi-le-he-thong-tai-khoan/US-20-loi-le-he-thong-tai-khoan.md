```yaml
user_story:
  id: US-20-loi-le-he-thong-tai-khoan
  group: fin-02
  title: "Lỗi lẻ của Hệ thống tài khoản sau rà soát FIN-02 (28/12/2026): dấu nháy trong tệp Excel, cây mở nhánh sau khi lưu, nút Sửa khi không đọc được tài khoản cấp trên, dán số hiệu có khoảng trắng, dòng Pháp nhân ở chi tiết, màu nút Ngừng dùng"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-02/uc-4-01-xem-va-tim-he-thong-tai-khoan.md (bước 5, 6), uc-4-02-them-sua-va-ngung-dung-tai-khoan.md (bước 6, luồng sửa bước 4, Bảng 4.2 dòng 2, 3), uc-4-08 bước 1 (xuất Excel), rules.md QT-89 p, QT-93 a, b, d, overview.md mục 2.3 dòng 7, 12; FIN-01 mục 6 dòng 17, 18. Bản BA mới nhất docs/r0-fin-02.md @22596f2 (25/12/2026) cho QT-89 p, QT-93 d, mục 2.3 dòng 15: thắng bản chép trong repo"
    sequence: "docs/product/release-0/fin-02/sequences.md#11-xem-và-xuất-hệ-thống-tài-khoản, #12-thêm-tài-khoản-con, #13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản"
    review: "Bảng rà soát FIN-02 ngày 28/12/2026, mã T9, T12, T20, T15, T13, T8 (thứ tự ưu tiên)"
  tasky: chưa có
  in_scope: "T9: mọi ô chữ người dùng gõ trong tệp Excel của 4.1 và 4.8 đi qua typedTextCell (4.6 đã dùng), hàm này giữ nguyên. T12: sau khi lưu ở 4.2 (thêm, sửa, ngừng dùng, dùng lại, xóa) mọi nhánh chứa dòng được chọn sẵn tự mở; sau đó vẫn thu gọn được. T20: không đọc được tài khoản cấp trên thì chi tiết hiện câu báo và nút đọc lại. T15: dán số hiệu có khoảng trắng ở hai đầu thì bỏ khoảng trắng, không báo lỗi. T13: chi tiết tài khoản riêng có dòng Pháp nhân. T8: hộp Ngừng dùng tài khoản dùng nút màu chính, hộp Xóa giữ nút đỏ. Cây phòng ban (FIN-01 4.7; phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026): cùng lỗi với T12, sau Thêm phòng ban và Sửa thì nhánh chứa dòng vừa lưu tự mở, không chọn dòng mới. Chỉ sửa frontend."
  out_of_scope: "Cách cắt đoạn dán dài và câu báo cắt (session khác giữ; chỉ đổi một dòng ở handlePaste, xem plan). Bản typedTextCell của backend ở finny_be/src/modules/journal/workbook-cells.ts (tệp xuất Sổ Nhật ký chung sang MISA, FIN-13): đã thêm dấu nháy cho = + - @ đúng đặc tả. Tệp Excel của FIN-03 (đối tác) và sổ FIN-13 không thuộc QT-89 p. Cây hạng mục chi phí không lỗi (mở mọi nhóm sau khi lưu); cây chỉ tiêu báo cáo (4.5) giữ trạng thái thu gọn cùng kiểu, không sửa ở story này. Nút đỏ Vẫn khóa, Thay dòng mà bản 22596f2 đã bỏ khỏi danh sách: thuộc hộp khóa kỳ và tỷ giá. Không đổi schema, quyền, dữ liệu nạp sẵn, backend."
  depends_on: [US-01-he-thong-tai-khoan, US-06-hang-muc-chi-phi, US-11-bang-tra-tai-khoan-misa-cu]
  acceptance_criteria:
    - "Tệp Excel của Hệ thống tài khoản (tên tài khoản, tên pháp nhân, người xuất) và của Hạng mục chi phí (mã, tên, mã nhóm, căn cứ pháp lý, điều kiện được trừ, hồ sơ bắt buộc) ghi ô bắt đầu bằng = + - @ kèm dấu nháy đơn ở đầu; ô khác giữ nguyên; tệp của Bảng tra tài khoản MISA cũ không đổi (QT-89 p @22596f2)"
    - "Thêm tài khoản con, sửa, ngừng dùng, dùng lại, xóa xong thì dòng được chọn sẵn hiện trên cây dù nhánh chứa nó đang thu gọn: mọi cấp trên của dòng đó mở ra, nhánh khác giữ nguyên; người dùng thu gọn lại được nhánh chứa dòng đang chọn và nó không tự mở lại cho tới lần lưu sau (4.2 bước 6, luồng sửa bước 4, QT-93 a, b)"
    - "Đang đọc tài khoản cấp trên thì nút Sửa mờ; đọc lỗi thì chi tiết hiện câu báo của lỗi đó (mất kết nối: câu MSG-CHUNG-35; lỗi khác: câu có mã tra cứu) kèm nút đọc lại; đọc lại được thì câu mất và nút Sửa bấm được (2.3 dòng 7, 12; FIN-01 mục 6 dòng 17)"
    - "Dán số hiệu có khoảng trắng, tab hoặc xuống dòng ở hai đầu thì ô nhận phần chữ số, không báo lỗi; ký tự khác chữ số ở giữa vẫn báo câu chỉ gồm chữ số (Bảng 4.2 dòng 3, 2.3 dòng 15 @22596f2, issue #7 câu 1)"
    - "Chi tiết tài khoản riêng có dòng Pháp nhân ngay dưới dòng Phạm vi, ghi tên pháp nhân của tài khoản; tài khoản dùng chung không có dòng này (4.1 bước 5, Bảng 4.2 dòng 2)"
    - "Hộp Ngừng dùng tài khoản có nút Ngừng dùng màu chính; hộp Xóa tài khoản có nút Xóa màu đỏ (QT-93 d @22596f2, FIN-01 mục 6 dòng 18)"
    - "Thêm phòng ban hoặc sửa phòng ban (kể cả đổi Phòng ban cha) xong thì dòng vừa lưu hiện trên cây dù nhánh chứa nó đang thu gọn; dòng đang chọn không đổi; thu gọn bằng tay như cũ (FIN-01 4.7 bước 3, 4; phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "T9: account-export-workbook.ts và expense-item-export-workbook.ts ghi chuỗi trần; chỉ misa-account-export-workbook.ts dùng typedTextCell của lib/workbook.ts."
      - "T12: closedIds là state riêng của account-tree-table.tsx, việc lưu không chạm tới; cây hạng mục chi phí không lỗi (mở mọi nhóm sau khi lưu, expense-item-screen.tsx:47)."
      - "T20: account-detail-panel.tsx chỉ lấy data của useAccountParentQuery, bỏ error và refetch; account-row-actions.tsx khóa nút Sửa khi chưa có parent."
      - "T15: handlePaste của account-text-fields.tsx kiểm nguyên đoạn dán; backend đã cắt khoảng trắng hai đầu (trimText ở create-account.dto.ts) nên hai bên lệch nhau."
      - "T13: IAccountView không có pháp nhân sở hữu, chỉ có isOwn; API chỉ trả tài khoản riêng của pháp nhân đang làm việc (visibleAt ở account.view.ts) nên tên lấy từ phiên, không cần đổi API."
      - "T8: AccountConfirmDialog luôn variant destructive; các hộp Ngừng dùng khác của FIN-02 (loại tiền, nguồn tiền, hạng mục, loại chứng từ, nghiệp vụ mẫu, hạng mục con, đóng dự án) dùng ConfirmQuestionDialog và chỉ tô đỏ nút Xóa: không lỗi."
      - "Cây phòng ban (phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026): department-tree-table.tsx giữ closedIds riêng như T12; tái hiện trên app: thêm KT1 dưới KTT, thu gọn KTT, thêm KT2 dưới KTT thì không thấy KT2."
    last_verified: 2026-12-28
```

## Open questions for PO

Không có câu hỏi chặn. Hai câu dưới làm theo đề xuất, đổi sau không tốn công.

1. **(non-blocking) Mã hạng mục và mã nhóm bắt đầu bằng dấu - (mẫu mã cho phép, ví dụ "-A1") có thêm dấu nháy không?**
   Why it matters: QT-89 p kể "tên tài khoản, tên hạng mục, diễn giải", không kể mã; "-A1" là một công thức hợp lệ của Excel. Thêm dấu nháy thì mã trong tệp khác mã trên màn hình một ký tự.
   Best guess: có, vì mã cũng do người dùng gõ. Session làm story chọn hướng này, chưa có trả lời của BA.
2. **(non-blocking) Dán số hiệu có khoảng trắng ở hai đầu: bỏ khoảng trắng không báo gì?**
   Why it matters: đặc tả (Bảng 4.2 dòng 3, 2.3 dòng 15 bản 22596f2) không nói về khoảng trắng hai đầu; chép từ Excel thường kèm dấu xuống dòng.
   Best guess: bỏ không báo, như backend đang làm và như email ở FIN-01 QT-01 b; khoảng trắng ở giữa vẫn báo câu chỉ gồm chữ số.

Đã đóng 28/12/2026 (session làm story): ô có khoảng trắng đứng trước dấu = + - @ không cần xử lý. Backend cắt khoảng trắng hai đầu khi lưu mọi chữ có trong hai tệp (tên tài khoản, mã, tên hạng mục, căn cứ pháp lý, điều kiện được trừ, tên hồ sơ, tên người dùng, tên pháp nhân; kể cả lệnh cài đặt ban đầu), dữ liệu nạp sẵn không có chữ nào bắt đầu bằng khoảng trắng, và QT-89 p chỉ kể = + - @.

Last synced: 2026-12-28
