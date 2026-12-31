```yaml
user_story:
  id: US-10-huy-tep
  group: fin-21
  title: "Hủy tệp đã qua hạn lưu trữ kèm biên bản hủy"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/08-luu-tru-huy-tep.md@9fdb4da, FIN-21-UC-08, Luồng hủy tệp, A4, A5, E2, E4 đến E8, E11, E12, E13"
    rules: "quy-tac.md@9fdb4da, mục Hủy tệp; mục Nội dung của một dòng nhật ký, dòng Mỗi bản ghi một dòng (QT-23, QT-24, QT-25, QT-26, QT-02)"
    sequence: "08-luu-tru-huy-tep.md@9fdb4da, biểu đồ luồng của BA"
    figma: "chưa tra node; /plan tra page FIN-21"
  tasky: TASK-1544
  in_scope: "Luồng hủy tệp bước 1 đến 6, A4, A5, E2, E4 đến E8, E11, E12, E13, thứ tự xét E2 trước E11 và E4, E5, E7 cho từng tệp. Câu 'nơi dùng' cho mười loại bản ghi dùng trực tiếp một tệp."
  out_of_scope: "Dòng hủy tệp ở báo cáo ngoại lệ (US-14). Hủy tệp dùng chung bởi người chỉ có quyền ở một pháp nhân: chờ issue #132."
  depends_on: [US-09-kho-tep-va-dua-vao-luu-tru]
  acceptance_criteria:
    - "Nút 'Hủy tệp' chỉ hiện với người có quyền Xóa trên FIN-21, mờ khi chưa chọn tệp, không hiện khi pháp nhân ngừng hoạt động; lệnh gửi thẳng khi thiếu quyền hoặc pháp nhân ngừng hoạt động bị từ chối, không đổi gì (A4, E2)"
    - "Hộp hủy liệt kê mọi tệp đã chọn kèm đường dẫn 'Xem tệp', ghi 'Việc này không hoàn tác được', tệp đang gắn bản ghi có câu nêu số bản ghi; một biên bản dùng cho cả lượt; nút đồng ý màu đỏ và hộp không dựng bằng form (bước 1; L-016, L-020)"
    - "Có một tệp chưa qua hạn, lưu trữ vĩnh viễn, hoặc đang được một bản ghi dùng trực tiếp thì không hủy tệp nào; mỗi dòng tệp không thỏa hiện một câu theo thứ tự E4, E5, E7, tệp còn dùng mà hạn trống hiện E7; đúng ngày hạn chưa hủy được, ngày hôm sau hủy được (bước 2, E4, E5, E7; QT-23, QT-25)"
    - "Câu E7 ghi đúng 'nơi dùng' cho từng loại trong mười loại bản ghi dùng trực tiếp một tệp (QT-25 b, d)"
    - "Phải nhập số biên bản tới 50 ký tự và ngày biên bản sau hạn lưu trữ của mọi tệp đã chọn, không sau hôm nay; thiếu thì câu E6, sai ngày thì câu E8, dán quá dài thì cắt và báo, gửi thẳng quá dài thì từ chối với mã riêng (bước 3, E6, E8; QT-24)"
    - "Bấm 'Xác nhận hủy': kiểm lại các điều kiện, rồi xóa tệp khỏi kho và mọi liên kết kể cả liên kết đã gỡ; nhật ký có một dòng Xóa cho tệp ghi thông tin tệp, số và ngày biên bản, và một dòng Xóa cho mỗi liên kết, cùng mã truy vết; hiện 'Đã hủy tệp …'; mã kiểm tra bút toán không đổi (bước 4 đến 6; QT-26)"
    - "Bấm 'Không' thì không hủy; tệp vừa bị người khác hủy thì không hủy tệp nào và hiện MSG-CHUNG-04; lỗi giữa chừng thì không tệp nào bị hủy và hiện MSG-CHUNG-36; pháp nhân đổi ở tab khác hiện câu E11; các trường hợp này không có dòng nhật ký (A5, E11, E12, E13)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có route và hộp hủy; chưa có mã lỗi cho từng lý do chặn."
      - "Xóa nội dung ở GCS không nằm trong giao dịch database: /plan nêu thứ tự xóa để 'lỗi giữa chừng thì không tệp nào bị hủy' đúng, và ghi vào Quyết định kỹ thuật; `docs/operations.md` khuyên bật giữ bản xóa mềm của bucket."
      - "Chưa có hàm chung trả lời 'tệp đang được bản ghi nào dùng trực tiếp' cho mười loại."
      - "Hạn sớm nhất của dữ liệu thật sau năm 2035: case chạy bằng giờ giả ở test e2e và dữ liệu dựng thẳng ở database thử."
    last_verified: 2026-12-30
```

## Open questions for PO

1. **(blocking phần tệp dùng chung) Issue #132 ở finny-tai-lieu-ba: người có quyền Xóa trên FIN-21 chỉ ở một pháp nhân có hủy được tệp dùng chung còn gắn bản ghi của pháp nhân khác không.**
   Why it matters: hủy tệp xóa luôn liên kết với chứng từ của pháp nhân kia và không hoàn tác được.
   Best guess: chỉ khi có quyền ở mọi pháp nhân có bản ghi gắn tệp.
