```yaml
user_story:
  id: US-11-xac-nhan-thay-doi-nhay-cam
  group: fin-21
  title: "Xác nhận thay đổi nhạy cảm: đối chiếu màn Xác nhận của Tổng giám đốc và hộp gửi với đặc tả mới, sửa chỗ lệch"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-21/09-xac-nhan-thay-doi-nhay-cam.md@9fdb4da, FIN-21-UC-09"
    rules: "quy-tac.md@9fdb4da, mục Người quyết định yêu cầu xác nhận; Hiệu lực và vòng đời của yêu cầu xác nhận; Thông báo và nhắc lại yêu cầu xác nhận; mục Sự cố sửa dữ liệu, dòng Tổng giám đốc thay (QT-36, QT-37, QT-38); issue #96 dòng 13"
    sequence: "09-xac-nhan-thay-doi-nhay-cam.md@9fdb4da, biểu đồ luồng của BA"
    figma: "FIN-02 khung hộp gửi và màn Xác nhận đã dùng ở FIN-02 US-03; /plan tra lại page FIN-21"
  tasky: TASK-1545
  in_scope: "Refine phần đã làm ở FIN-02 US-03, US-04, US-05: lập bảng đối chiếu từng câu của UC-09 (bước 1 đến 6, A1, A3, A5, A6, A7, E1 đến E8, bảng Dữ liệu của một yêu cầu xác nhận, bảng Trạng thái) với code, sửa chỗ lệch. Người quyết định thay không cần giữ vai trò ở pháp nhân của yêu cầu (issue #96 dòng 13). Các việc 'Còn lại từ rà soát' của FIN-02 về UC 4.9: 'Mở bản ghi đích' của yêu cầu mở lại kỳ, câu lỗi cũ che câu lỗi mới ở chi tiết yêu cầu."
  out_of_scope: "Tin Lark dòng 1, 2, 8 và nhắc lại qua Lark (US-16, chờ FIN-04 TASK-1404); email đang có giữ chạy. Điều kiện riêng của từng thay đổi ở phân hệ gốc (FIN-02). 'Mở bản ghi đích' của yêu cầu thuộc pháp nhân khác pháp nhân đang làm việc và hộp hỏi khi rút đề nghị ở màn tham số, màn nguồn tiền: hai việc đang ghi 'chờ chủ dự án quyết' và 'chờ BA' ở `docs/features/fin-02/index.md`, story này trình lại ở /plan."
  depends_on: [FIN-02 US-03-loai-tien-va-nguon-tien, FIN-02 US-04-quy-che-va-chinh-sach-ke-toan, FIN-02 US-05-khoa-va-mo-lai-ky]
  acceptance_criteria:
    - "Hộp 'Gửi Tổng giám đốc xác nhận' dùng chung cho mọi loại thay đổi: nội dung tự điền, ô Lý do bắt buộc tới 500 ký tự, ô Tệp căn cứ không bắt buộc, dòng ghi chú theo loại ngay trên hai nút 'Không' và 'Gửi'; 'Không' hoặc Esc đóng hộp không hỏi lại; gửi xong hiện đúng câu của từng loại trong sáu loại (bước 2)"
    - "Gửi hợp lệ thì có yêu cầu Chờ xác nhận, bản ghi đích giữ giá trị cũ và bị khóa, nhật ký có dòng Thêm trên yêu cầu; cùng bản ghi đích cùng loại đang chờ thì chặn với câu E1; sửa, xóa, đổi trạng thái bản ghi đang chờ bị chặn với câu E3, trừ nguồn tiền chỉ chờ ngừng dùng (bước 2, E1, E3; QT-37.1, QT-37.7)"
    - "Mục 'Xác nhận của Tổng giám đốc' hiện với người giữ vai trò Tổng giám đốc ở bất kỳ pháp nhân nào và người đã gửi ít nhất một yêu cầu; danh sách gồm yêu cầu mình quyết được và yêu cầu mình gửi, ở mọi pháp nhân, có cột Pháp nhân, Chờ xác nhận xếp đầu; rỗng hiện đúng câu; chi tiết đủ mười trường, có 'Mở bản ghi đích' và tệp căn cứ bấm được (bước 4, 5)"
    - "Người quyết định bấm Xác nhận, đồng ý ở hộp hỏi: kiểm lại đạt thì thay đổi vào bản ghi đích, yêu cầu Đã xác nhận, hai dòng nhật ký cùng mã truy vết với phân hệ đúng, hiện đúng câu; kiểm lại không đạt hiện đúng câu của E5 và yêu cầu vẫn chờ (bước 6, E5; QT-37.2)"
    - "Từ chối bắt buộc có Ý kiến và hộp hỏi lại; người đề nghị rút được yêu cầu còn chờ qua hộp hỏi, trừ đề nghị về nguồn tiền; yêu cầu đã có kết quả không còn nút; xác nhận ngừng dùng làm yêu cầu đổi người giữ quỹ của cùng nguồn tiền hết hiệu lực (A3, A5, A6, A7; QT-37.5, QT-37.6, QT-37.8)"
    - "Pháp nhân chưa có Tổng giám đốc đang hoạt động thì Tổng giám đốc thay quyết định dù không giữ vai trò ở pháp nhân đó; người đề nghị là người duy nhất quyết được thì chuyển Tổng giám đốc pháp nhân khác, không còn ai thì không tạo yêu cầu và hiện câu E2 (A1, E2; QT-36; issue #96 dòng 13)"
    - "Người không phải người quyết định gửi thẳng lệnh xác nhận hoặc từ chối: MSG-CHUNG-01 và một dòng Bị từ chối; người khác gửi thẳng lệnh rút: câu E4; hai lệnh tới cùng lúc: lần sau nhận MSG-CHUNG-04, riêng rút hai lần hiện lại 'Đã rút đề nghị'; pháp nhân ngừng hoạt động: câu E6, không có ba nút (E4, E6, E7, E8)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Module `approvals` và màn `ceo-approvals` đã chạy theo đặc tả một tệp cũ; chưa đối chiếu từng câu với bản 9fdb4da. Tra nhanh locale tiếng Việt: không thấy câu hộp hỏi 'Từ chối thay đổi này? Không rút lại được' và 'Rút đề nghị này? Thay đổi sẽ không có hiệu lực' đúng nguyên văn."
      - "`ApprovalsService.submit` luôn ghi phân hệ FIN-02 cho ô quyền của người đề nghị; đủ cho bốn dòng của bảng Thay đổi phải chờ, không cần đổi ở Release 0."
      - "TC của FIN-02 US-03 có 328 case; phần UC 4.9 là bộ hồi quy, case mới của story này ghi nối tiếp theo bài học L-036 hay vào file TC riêng: /plan trình chủ dự án."
      - "Phải liệt kê các bug QC đã sửa trên màn Xác nhận trước khi đổi hành vi (`rules/spec-source.md`, mục Task cũ và bug QC đã sửa)."
    last_verified: 2026-12-30
```

## Open questions for PO

None — ready for /plan
