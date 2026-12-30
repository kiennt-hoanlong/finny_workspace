```yaml
user_story:
  id: US-08-go-tep
  group: fin-21
  title: "Gỡ tệp khỏi bút toán hoặc đối tác; mục Tệp đã gỡ của chứng từ đã có số"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/07-go-tep.md@9fdb4da, FIN-21-UC-07; 06-xem-tai-tep.md@9fdb4da, bước 5"
    rules: "quy-tac.md@9fdb4da, mục Gắn, sửa, gỡ tệp, dòng Gỡ tệp, Chứng từ đã ghi sổ ở kỳ chưa khóa; mục Hạn lưu trữ của tệp, dòng Hạn không ngắn lại, Tệp đã gỡ khỏi tất cả bản ghi; mục Nhãn Thiếu tệp (QT-18, QT-19, QT-20, QT-22 d, f, QT-35)"
    sequence: "07-go-tep.md@9fdb4da, biểu đồ luồng của BA"
    figma: "chưa tra node; /plan tra page FIN-21, FIN-13, FIN-03"
  tasky: TASK-1542
  in_scope: "UC-07 bước 1 đến 5, A1 đến A4, E1 đến E4, thứ tự xét E4, E3, E1. UC-06 bước 5: mục 'Tệp đã gỡ'. Xóa bản ghi chưa từng có số thì liên kết xóa theo, mỗi liên kết một dòng Xóa cùng mã truy vết."
  out_of_scope: "Dòng gỡ tệp ở chứng từ đã ghi sổ trong báo cáo ngoại lệ (US-14)."
  depends_on: [US-06-dinh-kem-tep]
  acceptance_criteria:
    - "Nút 'Gỡ' ở dòng tệp hiện với người có quyền như gắn tệp, khi bút toán còn sửa được hoặc đối tác chưa gộp; không hiện ở kỳ đã khóa, bút toán Đã hủy, đối tác Đã gộp, tệp 'Bản sao thay tệp hỏng' và 'Biên bản tệp hư hỏng' (bước 1, E1, E2; QT-18)"
    - "Chứng từ chưa từng có số hoặc đối tác: hộp chỉ hỏi xác nhận đúng câu, gỡ xong liên kết bị xóa hẳn, hiện 'Đã gỡ tệp khỏi chứng từ' hoặc 'Đã gỡ tệp khỏi đối tác', nhật ký có một dòng Xóa trên Liên kết tệp (bước 2, 3, 5, A1; QT-19, QT-35)"
    - "Chứng từ đã có số: hộp có ô Lý do bắt buộc tới 500 ký tự, thiếu thì hiện MSG-CHUNG-14 và không gỡ; gỡ xong liên kết được giữ và đánh dấu đã gỡ, tệp sang mục 'Tệp đã gỡ' kèm người gỡ, thời điểm, lý do, vẫn xem và tải được; nhật ký có một dòng Sửa (A2; UC-06 bước 5; QT-18 b, QT-19)"
    - "Tệp vẫn nằm trong kho tệp và vẫn gắn với bản ghi khác; hạn lưu trữ tính lại theo bản ghi còn gắn nhưng không ngắn lại; tệp đã gỡ khỏi mọi bản ghi giữ hạn gần nhất; mã kiểm tra của bút toán không đổi và không mở sự cố (bước 3, 4, A4; QT-22 d, f)"
    - "Sau khi gỡ, chứng từ cần tệp mà không còn tệp nào gắn thì hiện thêm nhãn 'Thiếu tệp' và câu nhắc, không chặn; bút toán nhập bù chỉ hiện câu đã gỡ; tệp ở mục 'Tệp đã gỡ' không được tính (A3; QT-20)"
    - "Kỳ vừa khóa, bút toán vừa Đã hủy, đối tác vừa Đã gộp lúc hộp đang mở, hoặc lệnh gỡ gửi thẳng: bị chặn với đúng một trong ba câu của E1; gửi thẳng lệnh gỡ bản sao, biên bản hiện câu E2; pháp nhân ngừng hoạt động và pháp nhân đổi ở tab khác hiện E4, E3; chỉ một câu theo thứ tự E4, E3, E1; liên kết giữ nguyên, không có dòng nhật ký (E1 đến E4)"
    - "Tệp đã gỡ gắn lại được vào chính bản ghi đó: có liên kết mới, liên kết đã gỡ vẫn ở mục 'Tệp đã gỡ' (UC-05 E5; QT-17)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bút toán đã có `detach` với người gỡ, thời điểm, lý do; chưa có nhánh xóa hẳn liên kết cho chứng từ chưa từng có số theo đặc tả mới: /plan đối chiếu hành vi đang có và các bản sửa bug QC."
      - "Đối tác chưa có gỡ tệp; phụ thuộc mô hình liên kết của US-06."
      - "Chưa có tính lại hạn lưu trữ khi gỡ."
      - "Chưa kiểm việc xóa bút toán nháp có ghi dòng Xóa cho từng liên kết."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
