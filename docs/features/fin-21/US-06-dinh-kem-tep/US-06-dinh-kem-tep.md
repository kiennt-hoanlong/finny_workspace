```yaml
user_story:
  id: US-06-dinh-kem-tep
  group: fin-21
  title: "Đính kèm tệp vào bút toán và đối tác: tải lên, loại hồ sơ, ghi chú, lý do, tệp trùng, hạn lưu trữ, sửa thông tin tệp"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/05-dinh-kem-tep.md@9fdb4da, FIN-21-UC-05; 00-tong-quan.md@9fdb4da, Yêu cầu chung dòng 4, 7, 8, 9, 10, 11"
    rules: "quy-tac.md@9fdb4da, mục Tệp đính kèm và kho tệp; Tệp trùng nội dung; Gắn, sửa, gỡ tệp; Nhãn Thiếu tệp; Hạn lưu trữ của tệp; Nhật ký của việc trên tệp; Quyền gắn, gỡ tệp và quyền ở Kho tệp (QT-14 đến QT-18, QT-20, QT-22, QT-29, QT-30, QT-35)"
    sequence: "05-dinh-kem-tep.md@9fdb4da, biểu đồ luồng của BA"
    figma: "chưa tra node; /plan tra page FIN-21, FIN-13, FIN-03"
  tasky: TASK-1540
  in_scope: "UC-05 bước 1 đến 8, A1, A2, A3, E1 đến E7, E9, E10, thứ tự xét khi nhiều điều kiện cùng sai. Phần 'Tệp đính kèm' dùng chung cho trang bút toán và trang đối tác. Hạn lưu trữ tính lúc gắn và tính lại khi ngày hạch toán, loại chứng từ, số năm lưu đổi. Hạn lưu trữ cho tệp đã có từ trước (dữ liệu cũ)."
  out_of_scope: "Danh sách tệp, mở, tải, nhãn số bản ghi, Gắn bản sao (US-07). Gỡ tệp và mục Tệp đã gỡ (US-08). Tệp do bản ghi dùng trực tiếp (lượt nhập, năm tài chính, nguồn tiền, yêu cầu xác nhận…): giữ các luồng tải đang có, chỉ thêm hạn lưu trữ ở US-09. Dòng gắn thêm tệp vào chứng từ đã ghi sổ ở báo cáo ngoại lệ (US-14)."
  depends_on: [FIN-13 bút toán (tệp đính kèm của bút toán), FIN-03 US-01-danh-ba-doi-tac, FIN-02 US-08-loai-chung-tu-va-danh-so, FIN-02 US-05-khoa-va-mo-lai-ky]
  acceptance_criteria:
    - "Người có quyền Sửa ở phân hệ của bản ghi thấy nút 'Thêm tệp' ở bút toán còn sửa được và đối tác chưa gộp; bút toán đã ghi sổ cần thêm quyền Sửa, hủy bút toán đã ghi sổ; kỳ đã khóa, bút toán Đã hủy, đối tác Đã gộp thì nút không hiện (Kích hoạt, A1; QT-18, QT-30)"
    - "Chọn một hoặc nhiều tệp, mỗi tệp có loại hồ sơ (13 giá trị), ghi chú tới 1.000 ký tự và nút 'Bỏ'; chứng từ đã ghi sổ có ô Lý do bắt buộc; 'Tải lên' chỉ bật khi có tệp; 'Hủy' khi đã chọn tệp thì hỏi MSG-CHUNG-37 (bước 1 đến 3, E4; bảng Dữ liệu tệp đính kèm)"
    - "Tải xong tệp nằm trong kho tệp với tên (cắt còn 255 ký tự, giữ đuôi), loại, dung lượng, mã kiểm tra, pháp nhân theo chứng từ hoặc Dùng chung với đối tác, hạn lưu trữ; hiện 'Đã đính kèm {N} tệp' hoặc kèm '{M} tệp không tải được'; nhật ký có hai dòng Thêm cùng mã truy vết, dòng liên kết ghi lý do nếu có (bước 4 đến 8; QT-14, QT-15, QT-22, QT-35)"
    - "Nội dung trùng tệp đã có trong phạm vi so: hộp chọn phương án ba nút, có dòng 'Đang gắn với:' chỉ gồm bản ghi người dùng được xem; 'Dùng tệp đã có' gắn tệp cũ (đối tác thì tệp thành dùng chung, ghi dòng Sửa), 'Vẫn tải lên' lưu tệp mới, 'Bỏ qua tệp này' và Esc bỏ tệp đó; trùng chỉ ở pháp nhân khác thì không cảnh báo (A2, E5; QT-16)"
    - "Tệp quá 20 MB, hai tệp giống nhau trong một lượt, không lưu được vào kho: hiện câu E2, E6, E7 cho tệp đó, các tệp khác đi tiếp; tệp đang tải dở mà mất kết nối thì không lưu, hiện MSG-CHUNG-35 và nút 'Tải lại' (E2, E6, E7; Yêu cầu chung dòng 7)"
    - "Pháp nhân ngừng hoạt động, pháp nhân đã đổi ở tab khác, chứng từ vừa không còn sửa được hoặc đối tác vừa Đã gộp lúc bấm 'Tải lên': không tải, không gắn, chỉ một câu theo thứ tự E1, E3, E10; không có dòng nhật ký (E1, E3, E10)"
    - "Bấm 'Sửa' ở dòng tệp đổi được loại hồ sơ và ghi chú, lưu xong hiện 'Đã lưu thông tin tệp' và ghi một dòng Sửa trên Liên kết tệp; lúc lưu mà chứng từ không còn sửa được thì hiện câu E9; tệp có loại do hệ thống gán không có nút 'Sửa' (A3, E9)"
    - "Hạn lưu trữ bằng ngày kết thúc năm tài chính của chứng từ cộng số năm lưu, số năm lưu 0 hoặc tệp gắn đối tác thì 'Vĩnh viễn', gắn nhiều bản ghi thì lấy ngày xa nhất; tính lại không bao giờ làm hạn ngắn lại (bước 7; QT-22 a, b, c, f)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bút toán đã có `journal_entry_attachments` (gắn, gỡ, sửa, lý do, version) và `AttachmentPicker`; đối tác chưa có liên kết tệp: /plan chọn mở rộng hay thêm bảng liên kết dùng chung, không gỡ phần đang chạy."
      - "`stored_files` chưa có cột hạn lưu trữ, thời điểm đưa vào lưu trữ, nhãn Không đọc được; `fileCategory` dài 40, đặc tả cho 60; chưa có danh sách 13 loại hồ sơ ở `@finny/shared`."
      - "`UploadedFilesService.attach` chỉ cho gắn một lần bởi người tải; 'Dùng tệp đã có' cần gắn một tệp vào nhiều bản ghi."
      - "Đã có `duplicateOf` khi tải; chưa có hộp ba nút, dòng 'Đang gắn với:', so trong cùng lượt."
      - "Quan hệ mới tới `stored_files` phải thêm vào `storage/unattached-file.ts`; route nhận tệp mới phải thêm vào `FILE_UPLOAD_PATHS` của máy chủ frontend."
      - "Tệp đã tải trước story này chưa có hạn lưu trữ: cần bước điền cho dữ liệu cũ, bản backend trước vẫn chạy được."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
