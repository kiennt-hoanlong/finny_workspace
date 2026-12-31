```yaml
user_story:
  id: US-05-lich-su-thay-doi-tung-loai-ban-ghi
  group: fin-21
  title: "Phần Lịch sử thay đổi ở trang chi tiết của đối tác, bút toán, kỳ kế toán và các loại bản ghi còn lại"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da, FIN-21-UC-03 bước 1, phần Quy tắc theo tình huống"
    rules: "quy-tac.md@9fdb4da, mục Nhật ký của bút toán, kỳ kế toán và chính sách; mục Quyền xem và xuất nhật ký, dòng Số bị che, Dòng lương của bút toán (QT-32 b, d, e, f, g, h; QT-11 c, d, e)"
    sequence: "BA không vẽ biểu đồ; dùng biểu đồ của US-04"
    figma: "chưa tra node; /plan tra page FIN-03, FIN-13, FIN-02"
  tasky: TASK-1539
  in_scope: "Đặt phần Lịch sử thay đổi của US-04 vào từng loại bản ghi, mỗi loại là một dòng của plan: đối tác (bản ghi con: tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác); bút toán (bản ghi con: dòng Nợ Có; đủ từng lần ghi sổ, sửa bút toán đã ghi sổ, hủy); kỳ kế toán; tài khoản kế toán (màn hình); nguồn tiền; năm tài chính. Mốc 'Sửa · Tài khoản nhận lương' của hồ sơ nhân viên."
  out_of_scope: "Các danh mục FIN-02 khác (loại tiền, hạng mục chi phí, dự án, loại chứng từ, quy tắc đánh số, nghiệp vụ mẫu, tài khoản ngầm định, chỉ tiêu báo cáo): chờ trả lời issue #130; BA chọn phương án A thì mở story US-17, chưa mở. Lịch sử khóa và mở lại kỳ, lịch sử sửa bút toán đang có giữ nguyên, không gỡ."
  depends_on: [US-04-lich-su-thay-doi-dung-chung, FIN-03 US-01-danh-ba-doi-tac, FIN-03 US-07-phan-quyen-nhat-ky-va-che-so, FIN-02 US-01-he-thong-tai-khoan, FIN-02 US-03-loai-tien-va-nguon-tien, FIN-02 US-05-khoa-va-mo-lai-ky]
  acceptance_criteria:
    - "Trang chi tiết đối tác có phần Lịch sử thay đổi gồm mốc của đối tác và của tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác; mốc Thêm, Xóa của tên gọi khác ghi 'Tên gọi khác' kèm tên; số giấy tờ, mã số thuế, số tài khoản của đối tác Cá nhân che 4 chữ số cuối (bước 1, 3; Quy tắc theo tình huống)"
    - "Lịch sử của bút toán có đủ từng lần ghi sổ, sửa bút toán đã ghi sổ kèm lý do với bản trước và bản sau, hủy kèm lý do; mốc của dòng Nợ Có ghi tên bản ghi con; dòng lương che như FIN-13 (bước 1; QT-32 b, d; QT-11 e)"
    - "Lịch sử của kỳ kế toán có mốc Khóa kỳ, Mở lại; của tham số và lựa chọn có mốc Đổi chính sách; không mốc nào trong ba việc này ghi bằng thao tác Sửa (QT-32 e, f, h)"
    - "Tài khoản kế toán, nguồn tiền, năm tài chính có phần Lịch sử thay đổi trong trang hoặc hộp chi tiết, theo đúng quyền Xem trên FIN-02 tại pháp nhân của bản ghi (bước 1; QT-12)"
    - "Hồ sơ nhân viên có mốc 'Sửa · Tài khoản nhận lương' khi đề nghị đổi tài khoản nhận lương được xác nhận, người thao tác là người xác nhận, số tài khoản dạng che (Quy tắc theo tình huống)"
    - "Mỗi loại bản ghi: người có quyền Xem thấy phần này, người không có thì không thấy và route từ chối; bản ghi dùng chung xét quyền tại pháp nhân đang làm việc (Điều kiện trước; QT-12)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Đối tác, nguồn tiền, năm tài chính chưa có bảng tên trường ở `record-history.rules.ts`."
      - "Bút toán và kỳ có lịch sử riêng (`JournalEntryRevision`, `PeriodLockEvent`): /plan quyết cách hiện chung một dòng thời gian mà không gỡ màn đang có."
      - "Trang FIN-03 và FIN-13 nằm ngoài `LeaveGuard`; phần lịch sử chỉ đọc nên không cần, /plan kiểm lại."
      - "Phụ thuộc trả lời issue #130 cho danh sách cuối cùng."
    last_verified: 2026-12-30
```

## Open questions for PO

1. **(blocking phần danh sách loại bản ghi) Issue #130 ở finny-tai-lieu-ba: Release 0 phải có phần Lịch sử thay đổi ở những loại bản ghi nào.**
   Why it matters: mỗi loại là một màn phải làm và phải kiểm; thiếu thì QC báo bug, thừa thì tốn công.
   Best guess: sáu loại ở `in_scope`; các danh mục FIN-02 khác xem lịch sử từ màn Nhật ký.
