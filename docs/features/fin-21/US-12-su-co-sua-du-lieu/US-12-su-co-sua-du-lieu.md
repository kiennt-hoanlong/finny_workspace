```yaml
user_story:
  id: US-12-su-co-sua-du-lieu
  group: fin-21
  title: "Sự cố sửa dữ liệu: mở sự cố, chặn khóa kỳ và tính lại số dư, kết luận, xác nhận, trả lại, lấy mốc mới"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/11-su-co-sua-du-lieu.md@9fdb4da, FIN-21-UC-11"
    rules: "quy-tac.md@9fdb4da, mục Sự cố sửa dữ liệu (QT-33.1 a đến g); 00-tong-quan.md@9fdb4da, Yêu cầu chung dòng 9, 11; issue #96 dòng 13; issue #37 (cột 'Có FIN-21' của câu Kiểm tra sổ)"
    sequence: "11-su-co-sua-du-lieu.md@9fdb4da, biểu đồ luồng của BA"
    figma: "chưa tra node; /plan tra page FIN-21"
  tasky: TASK-1546
  in_scope: "UC-11 bước 1 đến 4, A1 đến A7, E1 đến E6, bảng Dữ liệu sự cố sửa dữ liệu, bảng Trạng thái. Bảng sự cố thật cho ba loại kiểm của FIN-13 (lệch mã kiểm tra bút toán, lệch mã kiểm tra sổ, nhảy số bút toán), mở từ lần kiểm hằng đêm và lần Kiểm tra sổ bấm tay. Mục 'Sự cố sửa dữ liệu' của menu Quản trị. Nối các chỗ chờ FIN-21: liên kết 'Mở sự cố sửa dữ liệu' ở hộp khóa kỳ, câu Kiểm tra sổ sang nhánh có FIN-21, dòng lịch sử 'Lấy mốc mới sau sự cố', chặn tính lại số dư (TASK-1310)."
  out_of_scope: "Loại Lệch chuỗi nhật ký: việc kiểm 23:30 và mở sự cố loại này (US-13); màn hình và quy trình ở story này đã xử lý được loại đó. Tin Lark dòng 5, 6, 7, 9, 10, 11, 12 (US-16, chờ FIN-04 TASK-1404); thông báo kiểm soát qua email đang có giữ chạy. Dòng sự cố ở báo cáo ngoại lệ (US-14)."
  depends_on: [FIN-13 kiểm sổ hằng đêm và tính lại số dư, FIN-02 US-05-khoa-va-mo-lai-ky, US-01-man-nhat-ky-truy-cap (nút 'Mở dòng nhật ký')]
  acceptance_criteria:
    - "Lần kiểm hằng đêm hoặc lần Kiểm tra sổ bấm tay thấy lệch thì mở một sự cố Đang mở có số dạng SC-năm-số thứ tự, loại kiểm, kỳ, bản ghi bị lệch, phát hiện lúc; mỗi pháp nhân mỗi loại kiểm chỉ một sự cố chưa giải quyết; lệch thêm thì nối vào sự cố đang có, sự cố Đã kết luận quay về Đang mở; pháp nhân ngừng hoạt động vẫn được mở (bước 1, A1; QT-33.1 a, g)"
    - "Pháp nhân còn sự cố chưa Đã giải quyết thì không khóa kỳ và không tính lại số dư từ sổ được; hộp khóa kỳ có liên kết mở đúng sự cố; đầu chi tiết sự cố có băng báo đúng câu (bước 1, 2; QT-33.1 b)"
    - "Màn 'Sự cố sửa dữ liệu' liệt kê sự cố của pháp nhân đang làm việc với năm cột, sự cố chưa giải quyết xếp đầu, nhãn Đỏ, Vàng, Màu thường theo trạng thái; chưa có sự cố hiện câu E1; Tổng giám đốc Hoàn Long thấy thêm sự cố của Mindra ở chế độ chỉ xem; Tổng giám đốc thay thấy thêm đúng sự cố mình thay (bước 1, A5, E1; QT-33.1 f; issue #96 dòng 13)"
    - "Kế toán trưởng (không còn thì Tổng giám đốc, không còn cả hai thì Tổng giám đốc thay) nhập Kết luận tới 1.000 ký tự và bấm 'Lưu kết luận': sự cố Đã kết luận, ghi người và thời điểm, hiện đúng một trong hai câu; để trống hiện câu E2; 'Hủy' đưa ô về chữ đã lưu, chữ đã đổi thì hỏi MSG-CHUNG-37 (bước 2, A2, A7, E2)"
    - "Tổng giám đốc của pháp nhân (người kết luận là Tổng giám đốc thì Tổng giám đốc thay) bấm 'Xác nhận kết luận', đồng ý ở hộp hỏi: sự cố Đã giải quyết, ghi người và thời điểm, gỡ chặn, ghi chú mốc, hiện đúng câu; lần kiểm sau so từ mốc mới, nhảy số bỏ qua các số đã ghi, lệch mã kiểm tra sổ thêm dòng 'Lấy mốc mới sau sự cố' ở lịch sử khóa kỳ (bước 3, 4; QT-33.1 c)"
    - "'Trả lại' bắt buộc có Ý kiến trả lại tới 500 ký tự, sự cố về Đang mở, hiện đúng câu theo người kết luận lại; cùng tài khoản đã kết luận bấm xác nhận thì không xác nhận và hiện đúng một trong hai câu của E5; sự cố vừa quay về Đang mở lúc đang mở thì hiện câu E6 (A3, E5, E6)"
    - "Người chỉ xem thấy thẻ 'Lịch sử sự cố' và câu 'Bạn xem được kết luận và lịch sử'; sự cố Đã giải quyết không còn nút; pháp nhân ngừng hoạt động hiện câu E3, không có ba nút; mỗi lần kết luận, trả lại, xác nhận ghi một dòng nhật ký (bước 2, A4, E3; QT-33.1 d, e)"
    - "Người không giữ vai trò Kế toán trưởng hay Tổng giám đốc tại pháp nhân, ngoài ba ngoại lệ, không thấy mục; mở thẳng đường dẫn hoặc gửi thẳng lệnh nhận MSG-CHUNG-01 và có một dòng Bị từ chối; sự cố Lệch chuỗi nhật ký có nút 'Mở dòng nhật ký' với người có quyền Xem trên FIN-21 (E4; bảng dòng 9)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có bảng sự cố; `LedgerIntegrityFinding.incidentId` và `JournalNumberAcceptedGap.incidentId` chưa có khóa ngoại; `LedgerIncidentsService` đang suy sự cố từ lần kiểm sổ và sự cố tự đóng khi lần kiểm sau khớp: story này đổi hành vi đó; liên quan TASK-1310, TASK-1398 của anh Trung Kiên, người được giao story này."
      - "`acceptEntryNumberGaps` đã có, chưa nơi nào gọi; thao tác `REBASELINE` của `PeriodLockEvent` chưa ghi."
      - "`INCIDENTS_PATH` ở `fiscal-year/config.ts` đang trỏ tạm về Sổ Nhật ký chung; locale tiếng Anh gọi màn này bằng hai tên khác nhau ở hai feature."
      - "Câu Kiểm tra sổ và thông báo đang theo cột 'Chưa có FIN-21' của issue #37 ở `period-history.service.ts`, `period-notices.service.ts`."
      - "Chưa có mã lỗi cho kết luận, xác nhận, trả lại; chọn Tổng giám đốc thay dùng lại cách của module `approvals`."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
