```yaml
user_story:
  id: US-21-loi-le-nguon-tien-va-danh-so
  group: fin-02
  title: "Lỗi lẻ của Nguồn tiền và Đánh số chứng từ sau rà soát 28/12/2026: số âm, nhà cung cấp ví, ô báo thiếu số tài khoản, mẫu số không đọc được, số ví dụ theo năm tài chính, câu nhắc ở pháp nhân ngừng hoạt động"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md, commit 22596f2 (25/12/2026), phần session điều phối trích ngày 28/12/2026: mục 4.16 (bước 2, 3c, 3d, Bảng 4.16 dòng 5, 6, 11, 12), mục 4.17 (1a, Bảng 4.17a dòng 5, 10), QT-71 c. Bản chép trong repo: docs/product/release-0/fin-02/uc-4-16-khai-bao-nguon-tien.md, uc-4-17-thiet-lap-quy-tac-danh-so-chung-tu.md, rules.md (QT-71); docs/product/release-0/fin-01/examples-and-nfr.md mục 6 dòng 8; fin-01/rules.md QT-16.2"
    sequence: "docs/product/release-0/fin-02/sequences.md (biểu đồ Nguồn tiền, Đánh số chứng từ); không đổi luồng"
    review: "Rà soát FIN-02 ngày 28/12/2026 trên develop b11ffe7a: mã V22, V23, V25, T16, T7, T11"
  tasky: chưa có
  in_scope: "Nút Hiện số tài khoản (phát hiện thêm, session điều phối giao 28/12/2026): báo khi yêu cầu lỗi và bấm lại được; mỗi lần bấm ghi một dòng nhật ký không kèm số (QT-59 k, FIN-01 QT-21a f; câu H2 của báo cáo rà soát). V22: ô Số dư tối thiểu, Mức tồn quỹ tối đa nhận dấu trừ và bị chặn bằng câu 3d dưới đúng ô. T16: câu 3c nằm dưới ô đang thiếu (Ngân hàng, Số tài khoản). V25: ô Nhà cung cấp ví chọn được trong danh mục ngân hàng hoặc gõ tên. V23: chữ không đọc được ở ô Mẫu số (4.17 và ô Mẫu số gợi ý của 4.10 dùng chung) không bị bỏ im lặng. T11: số ví dụ trong hộp Thiết lập, Đổi từ ngày in Năm của năm tài chính chứa ngày hiệu lực. T7: câu nhắc 1a và câu của quy tắc đã khóa ở pháp nhân ngừng hoạt động (chủ dự án chốt 28/12/2026)."
  out_of_scope: "Một lần Lưu báo hết ô sai của biểu mẫu nguồn tiền (V20), dán dài bị cắt (V21), hỏi khi Hủy, Esc, Back (C5, C6), câu mất kết nối (V1, V2), NOT_FOUND và NUMBERING_RULE_NOT_LOCKED (V14), Đổi từ ngày để trống (T3): các session khác nhận theo rà soát 28/12/2026. Số ví dụ của ô Mẫu số gợi ý ở 4.10: không phải lỗi, câu ghi rõ 'năm {{year}}' và in đúng năm đó. Ô Ngân hàng khi sửa nguồn tiền chưa xác nhận không kiểm dòng Ngân hàng nước ngoài: nguồn tiền Chờ xác nhận bị khóa cả dòng nên không tới được. Bắt buộc nhà cung cấp ví: đặc tả không có câu báo, giữ không bắt buộc. Không đổi schema, quyền, dữ liệu nạp sẵn."
  depends_on: [US-03-loai-tien-va-nguon-tien, US-08-loai-chung-tu-va-danh-so, US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12]
  acceptance_criteria:
    - "Gõ số âm vào Số dư tối thiểu hoặc Mức tồn quỹ tối đa thì ô giữ dấu trừ; Lưu (Thêm và Sửa) không lưu, câu 3d hiện dưới đúng ô âm, cả hai ô âm thì mỗi ô một câu; quỹ tiền mặt có Số dư tối thiểu âm và Mức tồn quỹ tối đa trống thì ô sau vẫn hiện câu 3e (V22; 3d, 3e, Bảng 4.16 dòng 11, 12, FIN-01 mục 6 dòng 8)"
    - "Nguồn tiền Ngân hàng thiếu Ngân hàng thì câu 3c dưới ô Ngân hàng, thiếu Số tài khoản thì câu 3c dưới ô Số tài khoản, thiếu cả hai thì cả hai ô đỏ và mỗi ô có câu 3c (T16; 3c, FIN-01 mục 6 dòng 8)"
    - "Với Ví điện tử, ô Nhà cung cấp ví vừa chọn được một ngân hàng trong danh mục (không có dòng Ngân hàng nước ngoài), vừa gõ được tên tự do tối đa 200 ký tự; chọn thì lưu ngân hàng, gõ thì lưu tên, không bao giờ cả hai; danh sách, nội dung gửi Tổng giám đốc và biểu mẫu Sửa (ô khóa) hiện đúng tên đã chọn hoặc đã gõ (V25; bước 2, Bảng 4.16 dòng 5, QT-59 f)"
    - "Ở ô Mẫu số, ký tự không thể thuộc mẫu (ngoài chữ, chữ số, - / . _ khoảng trắng và ngoặc nhọn của thành phần) gõ vào thì ô không nhận; còn chữ chưa đọc được trong ô lúc bấm Lưu thì không lưu, ô đỏ và có câu 'Không nhận ra mẫu số từ PC-##-001. Hãy chọn một cách gợi ý hoặc bấm nút chèn thành phần' (chữ đã gõ ở chỗ PC-##-001; chủ dự án chốt 28/12/2026); không còn trường hợp lưu thành công mà bỏ phần đã gõ; áp cho cả ô Mẫu số gợi ý của loại chứng từ (V23; Bảng 4.17a dòng 5, FIN-01 mục 6 dòng 8)"
    - "Số ví dụ trong hộp Thiết lập, Đổi từ ngày và ở từng cách gợi ý in Năm của năm tài chính chứa ngày hiệu lực (hôm nay khi ô ngày trống), trùng số ví dụ của danh sách và số FIN-13 cấp; ngày không thuộc năm tài chính nào thì in năm dương lịch như FIN-13 (T11; QT-71 c, Bảng 4.17a dòng 10)"
    - "Ở pháp nhân ngừng hoạt động, màn Đánh số chứng từ không bảo người đang có quyền Sửa đi nhờ người có quyền Sửa; câu nhắc 1a ẩn, câu 2a bỏ phần 'Hãy…', với mọi người ở pháp nhân đó; người không có quyền Sửa ở pháp nhân đang hoạt động giữ câu cũ (T7; 1a, 2a, FIN-01 QT-16.2, MSG-CHUNG-08; chủ dự án chốt 28/12/2026)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "V22: cash-source-amount-field.tsx không truyền allowNegative cho NumberInput nên dấu trừ bị bỏ; findKindErrors (cash-source.rules.ts) gộp hai ô âm thành một lỗi ở maxCashBalance và che câu 3e."
      - "T16: findKindErrors luôn đặt 3c ở bankId."
      - "V25: cash-source-bank-fields.tsx chỉ có ô gõ cho ví; toCashSourceInput bỏ bankId khi loại là Ví điện tử; Lookup của mindra-ui bỏ chữ đã gõ khi rời ô, chưa có chế độ gõ tự do. Backend, view, bảng, nội dung đề nghị, ô khóa đã đọc bankId trước rồi tới walletProvider, không cần đổi schema."
      - "V23: use-pattern-typing.ts để chữ không đọc được ngoài mẫu (readTypedPattern trả null thì coi như không có), biểu mẫu không biết còn chữ trong ô."
      - "T11: composeSampleNumber (numbering-view.ts) lấy năm của ngày; backend cycleOf lấy Năm của năm tài chính. Frontend đọc năm tài chính bằng useFiscalYearListQuery({}) đã có (cùng quyền Xem FIN-02)."
      - "T7: numbering-rule-screen.tsx, numbering-dialogs.tsx, use-numbering-error-text.ts chọn câu 'update' hay 'view' bằng useWritePermission, vốn false ở pháp nhân ngừng hoạt động."
    last_verified: 2026-12-28
```

## Open questions for PO

1. **[đã chốt: chủ dự án chốt 28/12/2026, phương án (a)] Câu nhắc của màn Đánh số chứng từ ở pháp nhân ngừng hoạt động.**
   - Bối cảnh: 4.17 1a (bản 22596f2) có hai câu nhắc: người có quyền Sửa thấy "… Hãy bấm Thiết lập trước chứng từ đầu tiên", người không có quyền Sửa thấy "… Hãy nhờ người có quyền Sửa thiết lập trước chứng từ đầu tiên". 2a và Xóa 2a cũng có hai câu theo quyền Sửa. Không câu nào viết cho pháp nhân ngừng hoạt động. FIN-01 QT-16.2 chỉ ghi "Mọi nút ghi bị ẩn"; phía trên mọi trang đã có MSG-CHUNG-08 "<Tên pháp nhân> đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại".
   - Vì sao cần hỏi: hiện Kế toán trưởng (có quyền Sửa) ở pháp nhân ngừng hoạt động bị bảo "Hãy nhờ người có quyền Sửa…", trong khi không ai thiết lập được. Câu "Hãy bấm Thiết lập" cũng sai vì nút bị ẩn. Đặc tả không chọn.
   - Lựa chọn: (a) ẩn câu nhắc 1a và câu thứ hai của ô "Quy tắc đã dùng để cấp số nên không sửa được", vì MSG-CHUNG-08 đã nói chỉ xem; (b) giữ nửa đầu "Còn 5 loại chứng từ đang dùng gợi ý mặc định", bỏ nửa "Hãy…"; (c) BA viết câu riêng; (d) giữ nguyên như hiện nay.
   - Đề xuất của dev: (a). Màn khác của FIN-02 ở pháp nhân ngừng hoạt động chỉ ẩn nút và dựa vào MSG-CHUNG-08, không có câu hướng dẫn nào khác.
2. **[đã chốt: chủ dự án chốt 28/12/2026, phương án (a), dùng cho cả ô Mẫu số gợi ý] Câu báo khi ô Mẫu số còn chữ không đọc được lúc bấm Lưu** (ví dụ dán "PC-##-001", gõ "1", gõ 11 chữ số).
   - Bối cảnh: Bảng 4.17a dòng 5 cho gõ mẫu; 5a đến 5h không có câu cho chữ không đọc được; file locale cũng không có. Câu gần nhất là 3a của ô Số chứng từ gần nhất: "Không nhận ra cách đánh số từ số PC/A. Hãy chọn một cách gợi ý hoặc gõ mẫu số".
   - Vì sao cần hỏi: hiện Lưu thành công và phần đã gõ bị bỏ, người dùng tưởng mẫu có phần đó.
   - Lựa chọn: (a) câu mới theo mẫu 3a: "Không nhận ra mẫu số từ PC-##-001. Hãy chọn một cách gợi ý hoặc bấm nút chèn thành phần"; (b) dùng câu 5a "Mẫu số chưa có Số thứ tự…" (sai nghĩa khi mẫu đã có số thứ tự); (c) BA viết câu khác.
   - Đề xuất của dev: (a), dùng cho cả ô Mẫu số gợi ý của 4.10.
3. **[non-blocking] T16, thiếu cả Ngân hàng và Số tài khoản:** dev làm mỗi ô một câu 3c (cùng một câu, hiện hai lần) theo FIN-01 mục 6 dòng 8. Cách khác: câu chỉ hiện một lần dưới ô Ngân hàng, ô Số tài khoản chỉ tô đỏ (trái bài học L-008). Đề xuất: mỗi ô một câu.
4. **[non-blocking] V25, gõ đúng tên một ngân hàng mà không chọn dòng** (gõ "Vietcombank" rồi rời ô): dev lưu thành tên gõ (walletProvider), không tự đổi thành ngân hàng trong danh mục. Đề xuất: giữ như vậy, vì đặc tả cho "gõ tên" và không yêu cầu đối chiếu.
