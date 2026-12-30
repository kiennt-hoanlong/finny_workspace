```yaml
user_story:
  id: US-13-kiem-chuoi-nhat-ky-hang-dem
  group: fin-21
  title: "Kiểm khóa chống sửa nhật ký hằng đêm, mở sự cố Lệch chuỗi nhật ký, xóa theo hạn lưu và điểm nối sau khôi phục sao lưu"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/01-ghi-nhat-ky.md@9fdb4da, Luồng kiểm tra khóa chống sửa nhật ký hằng đêm, A11; 00-tong-quan.md@9fdb4da, Yêu cầu chung dòng 1, 5; 11-su-co-sua-du-lieu.md@9fdb4da, bước 1, A1, A6"
    rules: "quy-tac.md@9fdb4da, mục Khóa chống sửa nhật ký; mục Nhật ký chỉ ghi thêm và thời hạn lưu, dòng Xóa dòng hết hạn lưu; mục Sự cố sửa dữ liệu, dòng Mở sự cố, Thủ tục xử lý, Pháp nhân ngừng hoạt động (QT-33, QT-33.1 a, QT-33.2, QT-43); issue #96 dòng 27"
    sequence: "BA không vẽ biểu đồ cho luồng hằng đêm; vẽ ở /plan"
    figma: "không có màn hình"
  tasky: TASK-1547
  in_scope: "Việc chạy 23:30 hằng đêm tính lại chuỗi từ dòng còn lại đầu tiên; thấy lệch hoặc đứt số thì mở sự cố loại Lệch chuỗi nhật ký cho từng pháp nhân, kể cả pháp nhân ngừng hoạt động; nối phần lệch thêm; không mở lại theo A6. Đối chiếu việc xóa theo hạn lưu 02:00 với dòng 'Xóa dòng hết hạn lưu'. Dòng Khôi phục sao lưu làm điểm nối chuỗi và lần khôi phục thử (chủ dự án chốt 30/12/2026). Chạy bù khi lỡ."
  out_of_scope: "Bảng sự cố, màn hình và việc kết luận, xác nhận (US-12). Tin Lark dòng 5, 9, 10, 17 (US-16, chờ FIN-04 TASK-1404). Khoảng thời gian bị mất ghi vào báo cáo ngoại lệ (US-14)."
  depends_on: [US-12-su-co-sua-du-lieu, FIN-01 US-01-nhat-ky-truy-cap]
  acceptance_criteria:
    - "23:30 mỗi đêm theo giờ Việt Nam hệ thống tính lại mã kiểm tra của mọi dòng theo số thứ tự, bắt đầu từ dòng còn lại đầu tiên sau lần xóa theo hạn gần nhất; chuỗi khớp thì không mở sự cố, không ghi gì thêm (bước 1; QT-33 c)"
    - "Một dòng bị sửa hoặc thiếu số giữa hai dòng liền nhau: mở một sự cố Lệch chuỗi nhật ký Đang mở cho mỗi pháp nhân chưa có sự cố cùng loại chưa giải quyết, trường Bản ghi bị lệch ghi dòng đầu tiên bị lệch hoặc khoảng số bị thiếu; pháp nhân ngừng hoạt động cũng được mở (A11; QT-33.1 a; issue #96 dòng 27)"
    - "Đêm sau vẫn lệch như cũ thì không mở thêm; lệch thêm ở số thứ tự khác thì nối vào sự cố đang có và ghi một dòng Sửa, sự cố Đã kết luận quay về Đang mở; các dòng sau dòng đầu tiên bị lệch không tính là lệch thêm (UC-11 A1; dòng Mở sự cố)"
    - "Pháp nhân đã giải quyết sự cố mà chuỗi chưa lấy mốc mới, lần kiểm chỉ còn lệch ở các số đã ghi: không mở lại; mốc mới của chuỗi chỉ lấy khi sự cố cùng loại của mọi pháp nhân đều Đã giải quyết (UC-11 A6; dòng Thủ tục xử lý)"
    - "Dòng đã quá hạn lưu (hết ngày kết thúc năm tài chính chứa ngày ghi cộng 10 năm, dòng dùng chung theo năm tài chính của Hoàn Long) bị xóa và có một dòng Xóa theo hạn lưu ghi bảng, số dòng, khoảng thời gian, số thứ tự và mã của dòng cuối bị xóa; bước này vẫn chạy trong đêm có lệch (bước 2, A11; QT-43; STT 14)"
    - "Sau dòng Khôi phục sao lưu thật, chuỗi được kiểm từ dòng đó như chuỗi mới và không mở sự cố cho chỗ đứt đã ghi; dòng khôi phục thử không là điểm nối (QT-33.2 a, b, c)"
    - "Việc 23:30 bị lỡ thì chạy bù ngay khi hệ thống chạy lại; chạy hai lần liền hoặc hỏng giữa chừng rồi chạy lại không sinh hai sự cố cho một pháp nhân (Yêu cầu chung dòng 5)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "`findBrokenAuditLine` có ở `audit-log.rules.ts`, chỉ test gọi; chưa có việc chạy 23:30 trong `scheduler-cron.service.ts`."
      - "Việc xóa theo hạn lưu 02:00 đã có (`retention-job.service.ts`, trigger cho xóa khi bật `finny.audit_retention_purge`): đối chiếu công thức hạn và nội dung dòng Xóa theo hạn lưu với đặc tả."
      - "Chưa có lệnh ghi dòng Khôi phục sao lưu; `AuditSource.BACKUP_RESTORE` đã có."
      - "Tính lại cả chuỗi mỗi đêm trên bảng lớn: /plan nêu cách đọc theo lô và ngưỡng thời gian."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
