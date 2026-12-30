```yaml
user_story:
  id: US-07-xem-tai-tep-va-tep-khong-doc-duoc
  group: fin-21
  title: "Xem và tải tệp đính kèm; tệp không đọc được và gắn bản sao kèm biên bản"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/06-xem-tai-tep.md@9fdb4da, FIN-21-UC-06"
    rules: "quy-tac.md@9fdb4da, mục Quyền xem và tải tệp; mục Gắn, sửa, gỡ tệp, dòng Tệp có nhãn Không đọc được, Tệp mất hoặc hỏng; mục Nhãn Thiếu tệp (QT-18 g, QT-20, QT-21, QT-27, QT-35)"
    sequence: "BA không vẽ biểu đồ cho UC-06; vẽ ở /plan"
    figma: "chưa tra node; /plan tra page FIN-21, FIN-13, FIN-03"
  tasky: TASK-1541
  in_scope: "UC-06 bước 1 đến 4, 6, E1, E2, E3. Quy tắc gắn nhãn Không đọc được theo quyết định của chủ dự án ngày 30/12/2026: chỉ khi kho lưu trả lời tệp không còn hoặc nội dung sai mã kiểm tra; lỗi tạm thời hiện MSG-CHUNG-35."
  out_of_scope: "Mục 'Tệp đã gỡ' ở bước 5 (US-08). Lọc nhãn Không đọc được và mở tệp từ màn Kho tệp (US-09). Tin Lark dòng 15 cho Kế toán trưởng (US-16, chờ FIN-04 TASK-1404). Dòng gắn bản sao ở báo cáo ngoại lệ (US-14)."
  depends_on: [US-06-dinh-kem-tep]
  acceptance_criteria:
    - "Phần 'Tệp đính kèm' có tiêu đề ghi số tệp, mỗi dòng đủ bảy thông tin; kỳ đã khóa hoặc bút toán Đã hủy thì đầu danh sách có dòng chữ xám đúng câu; chưa có tệp hiện 'Chưa có tệp đính kèm', loại chứng từ cần tệp thì thêm nhãn 'Thiếu tệp' và câu nhắc khi chứng từ còn sửa được, trừ bút toán nhập bù (bước 1, E1; QT-20)"
    - "Bấm tên tệp PDF, PNG, JPG mở ở tab mới, loại khác thì tải về; 'Tải về' tải đúng tên đã lưu; xem và tải thành công không sinh dòng nhật ký, trừ tệp ghi dòng Hiện (bước 2, 3; phần Quy tắc)"
    - "Tệp gắn nhiều bản ghi có nhãn 'Đang gắn với N bản ghi' đếm cả bản ghi không được xem; bấm nhãn hiện danh sách bản ghi được xem và dòng 'và M bản ghi bạn không có quyền xem' (bước 4)"
    - "Mở thẳng đường dẫn tệp khi không có quyền Xem bản ghi nào mà tệp gắn tới, hoặc tệp thuộc ba loại ngoại lệ mà người đó không được mở: hiện câu E2, không mở tệp, ghi một dòng Bị từ chối (E2; QT-21)"
    - "Kho lưu trả lời tệp không còn hoặc nội dung sai mã kiểm tra: hiện 'Không mở được tệp. Đã báo Kế toán trưởng', tệp có nhãn 'Không đọc được' ngay sau tên, mất nút 'Tải về', có một dòng Sửa trên Tệp đính kèm do Hệ thống ghi, mỗi tệp chỉ một lần; lỗi tạm thời của kho lưu hiện MSG-CHUNG-35 và nút 'Tải lại', không gắn nhãn, không ghi nhật ký (E3; quyết định 30/12/2026)"
    - "Tệp Không đọc được có nút 'Gắn bản sao' cho người có quyền Sửa ở phân hệ của bản ghi, kể cả chứng từ đã ghi sổ, đã hủy, kỳ đã khóa; phải chọn đủ bản sao và biên bản, thiếu thì hiện câu và không lưu; xong hiện 'Đã gắn bản sao', bản sao nằm ngay dưới tệp hỏng với nhãn 'Bản sao của …', hai tệp không có nút Gỡ và nút Sửa (bước 6; QT-18 g, QT-27)"
    - "Gắn thêm cặp thứ hai thì cặp sau cùng nằm dưới tệp hỏng, cặp trước vẫn hiện; đối tác Đã gộp không có nút, vừa Đã gộp lúc hộp mở thì hiện câu E10 của UC-05; mỗi lần gắn ghi dòng Thêm trên Liên kết tệp (bước 6)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "`journal-attachments.service.ts` `open` đã có cho bút toán và đang ghi một dòng Xuất mỗi lần mở; đặc tả ghi xem và tải thành công không sinh dòng nhật ký: /plan đối chiếu với bản sửa bug QC trước khi đổi."
      - "Chưa có nhãn Không đọc được, chưa phân biệt 'không tìm thấy' với lỗi tạm thời của GCS ở `FileStorageService.read`, chưa so mã kiểm tra khi đọc."
      - "Chưa có hai loại hồ sơ do hệ thống gán và hộp Gắn bản sao."
      - "Ba loại tệp ngoại lệ (Excel nhập bù, Excel gốc của lượt nhập đối tác, giấy tờ ngân hàng) đang có route tải riêng: giữ, chỉ thêm kiểm khi mở qua đường dẫn chung."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
