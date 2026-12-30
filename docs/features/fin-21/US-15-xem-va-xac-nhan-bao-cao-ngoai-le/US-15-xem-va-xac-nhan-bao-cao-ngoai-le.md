```yaml
user_story:
  id: US-15-xem-va-xac-nhan-bao-cao-ngoai-le
  group: fin-21
  title: "Màn Báo cáo ngoại lệ: danh sách, đọc báo cáo, xác nhận đã xem, in, Kế toán trưởng xem phần xác nhận, điều kiện khóa kỳ"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/10-bao-cao-ngoai-le.md@9fdb4da, FIN-21-UC-10 bước 2 đến 5, A2 đến A8, E1 đến E5"
    rules: "quy-tac.md@9fdb4da, mục Báo cáo ngoại lệ hằng tháng, dòng Người nhận báo cáo, Xác nhận đã xem, Ghi chú và tin gửi Kế toán trưởng, Kế toán trưởng xem phần xác nhận, Nhắc lại báo cáo chưa xác nhận, Điều kiện khóa kỳ, Pháp nhân ngừng hoạt động vẫn xác nhận đã xem (QT-39.1 c, QT-39.5 đến QT-39.8, QT-40); mục Danh sách thao tác, STT 25; issue #96 dòng 13"
    sequence: "10-bao-cao-ngoai-le.md@9fdb4da, biểu đồ luồng của BA"
    figma: "chưa tra node; /plan tra page FIN-21"
  tasky: TASK-1549
  in_scope: "UC-10 bước 3, 4 (hiển thị), 5, A2, A3, A4, A7, A8, E1, E2, E4, E5. Mục 'Báo cáo ngoại lệ' của menu Quản trị. Nút 'In' tải bản PDF và dòng nhật ký In. Điều kiện khóa kỳ (g) của FIN-02 đọc trạng thái xác nhận thật (E3), phần để lại của FIN-02 US-05."
  out_of_scope: "Tin Lark dòng 3, 4, 13, 14 và việc nhắc lại 08:00 qua Lark (US-16, chờ FIN-04 TASK-1404). Nội dung từng dòng của năm mục (US-14)."
  depends_on: [US-14-lap-bao-cao-ngoai-le, FIN-02 US-05-khoa-va-mo-lai-ky]
  acceptance_criteria:
    - "Người giữ vai trò Tổng giám đốc của pháp nhân, hoặc Tổng giám đốc thay khi pháp nhân không còn Tổng giám đốc đang hoạt động, thấy mục 'Báo cáo ngoại lệ' và danh sách báo cáo mình nhận với năm cột, báo cáo chưa xác nhận xếp đầu; chưa có báo cáo hiện câu E2 (bước 3, A2, E2; QT-39.5; issue #96 dòng 13)"
    - "Mở một báo cáo thấy năm mục; cột bản ghi là đường dẫn chỉ khi người xem có quyền Xem ở phân hệ của bản ghi tại pháp nhân của báo cáo và bản ghi còn tồn tại; đầu báo cáo có một dòng nhắc cho mỗi tháng trước chưa xác nhận, tháng cũ trước (bước 4, A3)"
    - "Nhập ghi chú tới 1.000 ký tự nếu muốn (ô có chữ gợi ý đúng câu), bấm 'Xác nhận đã xem', đồng ý ở hộp hỏi: báo cáo ghi người xác nhận, thời điểm, ghi chú, nhật ký có một dòng Sửa, hiện đúng câu; nút mờ và ghi 'Đang xử lý…' trong lúc chờ (bước 5, E5; QT-39.6, QT-39.7)"
    - "Báo cáo đã xác nhận không còn nút, hiện người xác nhận, thời điểm, ghi chú; hai người nhận cùng bấm thì một lần có hiệu lực, người sau nhận MSG-CHUNG-04; pháp nhân ngừng hoạt động vẫn xác nhận được (A4, A8; Yêu cầu chung dòng 9; QT-39.1 c)"
    - "Kế toán trưởng của pháp nhân thấy mục trên menu nhưng chỉ thấy phần xác nhận của từng báo cáo: tháng, tình trạng, người xác nhận, thời điểm, ghi chú; không có nội dung các mục, không có nút 'Xác nhận đã xem', 'In' (A7; QT-39.7 e)"
    - "Nút 'In' tải bản PDF gồm mọi mục, tình trạng xác nhận, người xác nhận, thời điểm, ghi chú; mỗi lần in ghi một dòng In (bước 4; STT 25)"
    - "Người không phải người nhận không thấy mục, mở thẳng đường dẫn hiện câu E1; gửi thẳng lệnh xác nhận, kể cả Kế toán trưởng, nhận MSG-CHUNG-01 và có một dòng Bị từ chối, báo cáo giữ nguyên (E1, E4)"
    - "Kỳ từ 01/2027 chỉ khóa được khi báo cáo của tháng đó đã được xác nhận đã xem; kỳ nhập bù không cần; xác nhận xong thì điều kiện (g) ở hộp khóa kỳ chuyển Đạt (E3; QT-40)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có màn, route, đường dẫn, mục menu."
      - "`lock-conditions.rules.ts` đang để điều kiện (g) Đạt cố định với `isAwaitingSource: true`; `EPeriodLockConditionCode.EXCEPTION_REPORT_SEEN` đã có."
      - "Backend chưa có thư viện dựng PDF (chỉ có `pdfjs-dist` để đọc): /plan chọn cách tạo bản in và ghi vào Quyết định kỹ thuật."
      - "Kiểm quyền theo vai trò đang giữ và theo Tổng giám đốc thay, không theo ô quyền: dùng lại cách chọn người quyết định của module `approvals`."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
