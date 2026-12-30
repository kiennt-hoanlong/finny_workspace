```yaml
user_story:
  id: US-09-kho-tep-va-dua-vao-luu-tru
  group: fin-21
  title: "Màn Kho tệp: danh sách, lọc, tìm, tình trạng lưu trữ, đưa vào lưu trữ, tự lưu trữ khi khóa kỳ, xuất Excel"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/08-luu-tru-huy-tep.md@9fdb4da, FIN-21-UC-08, phần Các bước, A1, A2, A3, A6, E1, E2, E3, E9, E10, E11, bảng Ai làm được gì"
    rules: "quy-tac.md@9fdb4da, mục Đưa tệp vào lưu trữ và tình trạng lưu trữ; mục Hạn lưu trữ của tệp; mục Quyền xem và tải tệp; mục Quyền gắn, gỡ tệp và quyền ở Kho tệp (QT-21, QT-22, QT-28, QT-30, QT-42, QT-41)"
    sequence: "BA không vẽ biểu đồ cho luồng thứ nhất; vẽ ở /plan"
    figma: "chưa tra node; /plan tra page FIN-21"
  tasky: TASK-1543
  in_scope: "UC-08 bước 1 đến 6 của luồng theo dõi và đưa vào lưu trữ. Mục 'Kho tệp' của menu Quản trị. Sắp xếp theo cột kèm chỉ mục (chủ dự án chốt 30/12/2026). Hạn lưu trữ của tệp do bản ghi dùng trực tiếp (dòng 'Tệp bản ghi dùng trực tiếp'). Tự đưa vào lưu trữ khi khóa kỳ, phần để lại của FIN-02 US-05."
  out_of_scope: "Luồng hủy tệp và nút 'Hủy tệp' (US-10). Đưa vào lưu trữ tệp dùng chung bởi người chỉ có quyền ở một pháp nhân: chờ issue #132, tạm theo quyền tại pháp nhân đang làm việc."
  depends_on: [US-06-dinh-kem-tep, US-07-xem-tai-tep-va-tep-khong-doc-duoc, FIN-02 US-05-khoa-va-mo-lai-ky]
  acceptance_criteria:
    - "Người có quyền Xem trên FIN-21 mở Quản trị, Kho tệp thấy tệp của pháp nhân đang làm việc và tệp dùng chung, 50 dòng mỗi trang, đủ các cột của bước 1, 'Vĩnh viễn' hoặc ô trống ở cột Hạn lưu trữ đúng loại tệp, nhãn 'Không đọc được' sau tên; gồm cả tệp do bản ghi dùng trực tiếp và tệp không còn gắn bản ghi nào (bước 1; QT-21)"
    - "Mỗi tệp có đúng một tình trạng xét theo thứ tự Đủ hạn, được hủy; Đã lưu trữ; Chưa lưu trữ (bước 2; QT-42)"
    - "Lọc theo năm tài chính, pháp nhân, tình trạng, loại hồ sơ, người tải lên, nhãn Không đọc được; tìm theo một phần tên tệp không phân biệt hoa thường và dấu; tệp nhiều năm xếp vào năm sớm nhất, tệp không gắn chứng từ của pháp nhân vào 'Không thuộc năm nào'; không ra kết quả hiện câu E3; bấm tiêu đề cột sắp tăng rồi giảm (bước 1, 3, E3)"
    - "Bấm tên tệp mở hoặc tải như UC-06; bấm số bản ghi đang gắn hiện danh sách bản ghi có đường dẫn; tệp Excel nhập bù và tệp chứa số đầy đủ chỉ hiện tên với người không được mở (bước 1; QT-21)"
    - "Chọn tệp (ô đầu cột chọn mọi tệp khớp bộ lọc ở mọi trang, thanh ghi số đã chọn), bấm 'Đưa vào lưu trữ', xác nhận ở hộp hỏi: mỗi tệp được ghi thời điểm và một dòng Sửa; tệp đã lưu trữ hoặc còn gắn chứng từ kỳ chưa khóa bị bỏ qua và đếm vào câu kết quả; lỗi giữa chừng thì không tệp nào đổi, hiện MSG-CHUNG-36 (bước 4, 5, A2, A6)"
    - "Khóa kỳ thì mọi tệp chỉ gắn chứng từ của kỳ đó tự có thời điểm lưu trữ và một dòng Sửa do Hệ thống ghi; tệp gắn nhiều kỳ chỉ lưu trữ khi mọi kỳ đã khóa; mở lại kỳ giữ thời điểm cũ (A3; QT-28)"
    - "Người có thêm quyền Xuất dữ liệu bấm 'Xuất Excel': hộp hỏi nêu số tệp, tệp Excel có các cột của bước 1 và số các bản ghi đang gắn, ghi một dòng Xuất; không có tệp khớp hiện câu E9, lỗi tạo tệp hiện câu E10, không ghi dòng Xuất (bước 6, A1, E9, E10)"
    - "Nút 'Đưa vào lưu trữ' chỉ hiện với người có quyền Sửa, 'Xuất Excel' với người có quyền Xuất dữ liệu; pháp nhân ngừng hoạt động chỉ xem, tải, xuất; người thiếu quyền Xem mở thẳng đường dẫn thấy đúng câu và có một dòng Bị từ chối; pháp nhân đổi ở tab khác hiện câu E11 (E1, E2, E11)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có màn, route, đường dẫn, mục menu; chưa có cột thời điểm lưu trữ ở `stored_files`."
      - "`period-lock.service.ts` `findFilesOfPeriodOnly` đã có, chưa nơi nào gọi: nối vào giao dịch khóa kỳ của FIN-02."
      - "Tệp do bản ghi dùng trực tiếp nằm ở nhiều quan hệ (`ReplacedFile`, `CompanyDualRoleEvidence` dùng `fileKey` riêng không qua `stored_files`…): /plan liệt kê từng loại ở dòng 'Bản ghi dùng trực tiếp một tệp' và nơi lưu của nó."
      - "Chọn mọi tệp khớp bộ lọc ở mọi trang cần lệnh ghi theo bộ lọc, không theo danh sách mã."
      - "Chỉ mục cho từng cột sắp xếp và ô lọc; tìm tên không dấu."
    last_verified: 2026-12-30
```

## Open questions for PO

1. **(blocking phần tệp dùng chung) Issue #132 ở finny-tai-lieu-ba: người có quyền Sửa trên FIN-21 chỉ ở một pháp nhân có đưa vào lưu trữ được tệp dùng chung còn gắn bản ghi của pháp nhân khác không.**
   Why it matters: quyết định điều kiện chọn tệp ở lệnh đưa vào lưu trữ.
   Best guess: chỉ khi có quyền ở mọi pháp nhân có bản ghi gắn tệp.
