```yaml
user_story:
  id: US-27-tham-so-va-xac-nhan-tong-giam-doc
  group: fin-02
  title: "Tham số kiểm soát và xác nhận của Tổng giám đốc: sửa chín lỗi của đợt rà soát 28/12/2026 (V3, V4, V5 phần tham số, V13, V16, V17, V19, V27, T5)"
  status: IN_PROGRESS # PR A đã code, chưa review; PR B (V13) chưa làm
  sources:
    use_case: docs/product/release-0/fin-02/uc-4-07-khai-bao-quy-che-va-lua-chon-chinh-sach-ke-toan.md
    use_case_khac: "docs/product/release-0/fin-21/uc-4-09-xac-nhan-thay-doi-nhay-cam.md (bước 5, 6e, Bảng 4.9b dòng 10); docs/product/release-0/fin-02/uc-4-16-khai-bao-nguon-tien.md (bước 1)"
    sequence: "docs/product/release-0/fin-02/sequences.md#10-tham-số-kiểm-soát-và-lựa-chọn-của-tổng-giám-đốc"
    rules: "FIN-02 QT-83 c, c2, QT-88, mục 2.3 dòng 9 (overview.md); FIN-01 QT-16.2 a; MSG-CHUNG-08"
    review: "/home/user/ra-soat-fin-02.md (bản rà soát 28/12/2026, số dòng theo b11ffe7a); đối chiếu lại trên ce0c2bb1 ở plan.md"
    figma: "không có khung mới; hộp Sửa tham số 1475:292451"
  tasky: chưa có
  in_scope: "Màn Chính sách kế toán, thẻ Lựa chọn chính sách, nhóm Tham số kiểm soát và Lựa chọn của Tổng giám đốc: nút Sửa, Rút đề nghị, hộp Sửa tham số (ô Lý do, câu báo, kết quả khi lựa chọn xác nhận vừa đổi). Ô Lý do của hộp sửa lựa chọn chính sách (cùng lỗi V27, mục 2.3 dòng 9). Chi tiết yêu cầu ở Xác nhận của Tổng giám đốc: đường dẫn Mở bản ghi đích của tham số và nguồn tiền, câu của đề nghị tham số bị từ chối. Chia hai PR: PR A là mọi phần trừ V13; PR B là V13 (hộp Sửa tham số khi lựa chọn xác nhận vừa đổi), chưa làm."
  out_of_scope: "Nguyên văn MSG-CHUNG-21 trong câu trả lời của máy chủ khi gửi thẳng lý do quá 1.000 ký tự: chưa đạt đặc tả, session điều phối giữ để trình chủ dự án (máy chủ đã từ chối và không lưu). Nút Rút đề nghị của nguồn tiền ở pháp nhân ngừng hoạt động (N7, ngoài Release 0, session điều phối giữ). Câu MSG-CHUNG-08 của hộp Khóa kỳ (period-error-text.ts, session khác giữ; hiện trạng ghi ở plan.md). Luồng Hủy, Esc, Back, hộp hỏi rời biểu mẫu (nhánh feature/FIN-02-C4-C6). Hộp xác nhận, hộp gửi Tổng giám đốc (giới hạn 500 ký tự của FIN-21 giữ nguyên). Câu dùng chung của lib/error-text.ts và common.json (PR #195). Làm mới sau thao tác (PR #202). Đổi schema database: không cần. Mở bản ghi đích của kỳ kế toán, năm tài chính. Yêu cầu của pháp nhân khác pháp nhân đang làm việc (ghi ở plan.md, chưa có story nhận: cần người quyết)."
  depends_on: [US-04-quy-che-va-chinh-sach-ke-toan, US-03-loai-tien-va-nguon-tien, US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach]
  acceptance_criteria:
    - "Rút đề nghị tham số mà Tổng giám đốc đã quyết, hoặc bị máy chủ từ chối vì lý do khác: màn hình hiện đúng câu của lý do đó và dòng tham số được đọc lại; không còn im lặng (V3; QT-83 c)"
    - "Pháp nhân đang ngừng hoạt động: không có nút Sửa ở tham số và ở lựa chọn của Tổng giám đốc, không có nút Rút đề nghị ở tham số; lệnh gửi thẳng vẫn bị từ chối, không lưu, và mọi hộp của màn Chính sách kế toán hiện MSG-CHUNG-08 có tên pháp nhân (V4, V5; QT-83 c2, QT-16.2 a)"
    - "Người không có quyền Đổi chính sách không thấy nút Sửa ở tham số, kể cả khi tham số đang chờ; người có quyền vẫn thấy nút Sửa tắt kèm câu đang chờ (T5; 4a, Tham số 3b)"
    - "Hộp Sửa tham số giữ dạng lúc mở. Lựa chọn Tổng giám đốc xác nhận khi đổi ngưỡng đã đổi kể từ lúc mở hộp thì bấm Lưu hoặc Gửi không lưu gì, không tạo đề nghị, không gắn tệp, và hộp báo lựa chọn đã đổi (PR B, chưa làm; V13; Tham số bước 3, QT-88; chờ trả lời câu hỏi 1)"
    - "Mở bản ghi đích của đề nghị tham số mở thẻ Lựa chọn chính sách của Chính sách kế toán; của nguồn tiền Ngừng dùng mở danh sách với bộ lọc Ngừng dùng và dòng đó được chọn (V16, V17; FIN-21 4.9 bước 5, Bảng 4.9b dòng 10; theo đề xuất câu hỏi 2)"
    - "Chi tiết đề nghị đổi tham số bị từ chối có câu của Tham số 4a, mọi người xem được yêu cầu đều thấy (V19; theo đề xuất câu hỏi 3)"
    - "Ô Lý do của hộp Sửa tham số và hộp sửa lựa chọn chính sách là ô nhiều dòng, không cho gõ quá 1.000 ký tự; dán dài hơn thì cắt bớt và hiện câu "phần thừa đã bị cắt" (MSG-CHUNG-20); quá dài mà vẫn tới bước lưu thì không lưu, hiện câu MSG-CHUNG-21 (V27; 2.3 dòng 9)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "control-settings-section.tsx: handleWithdraw chỉ có onSuccess; lỗi APPROVAL_WITHDRAW_DECIDED, COMPANY_INACTIVE không hiện"
      - "control-setting-table.tsx: tham số đang chờ luôn vẽ nút Sửa tắt, không xét quyền; nút Rút chỉ xét canWithdraw (máy chủ chỉ so người gửi)"
      - "Bảng lựa chọn của Tổng giám đốc lấy canEditCeoOptions (chỉ xét vai trò), không xét pháp nhân đang hoạt động"
      - "findPolicyErrorText không có nhánh COMPANY_INACTIVE nên rơi về câu cũ của common.json"
      - "changeParameter tự rẽ nhánh theo lựa chọn lúc lưu; lệnh gửi không mang lựa chọn lúc mở; hộp nhận requiresCeoConfirmation từ dữ liệu đang sống"
      - "composeApprovalTargetPath: CONTROL_SETTING rơi về /catalogs; nguồn tiền không kèm bộ lọc trạng thái, danh sách mặc định ẩn Ngừng dùng"
      - "Không có câu Giá trị cũ vẫn giữ nguyên trong code"
      - "Ô Lý do của parameter-dialog.tsx và policy-choice-dialog.tsx là Input một dòng, câu quá dài là câu chung của biểu mẫu"
    last_verified: 2026-12-28
```

## Open questions for PO

Session điều phối đang trình chủ dự án câu 1, 2, 3, 5. Câu 2, 3, 5 đã code theo Best guess (plan.md, mục "Cách làm đã chọn khi đặc tả không nói"); câu 1 thuộc PR B. Câu 4 đã có nguyên văn ở bản BA 22596f2, chép trong plan.md.

1. **(non-blocking, chặn riêng V13) Lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đổi giữa lúc mở hộp Sửa tham số và lúc bấm Lưu thì hệ thống làm gì?**
   Why it matters: Tham số bước 3 chỉ nói "bước tiếp theo tùy lựa chọn", không nói lựa chọn lúc nào. Làm theo lựa chọn lúc lưu thì giá trị có hiệu lực ngay dù người dùng tưởng đang gửi xác nhận, và tệp căn cứ bị bỏ.
   Best guess: từ chối, không lưu gì, báo bằng MSG-CHUNG-02 của lựa chọn đó (câu đã có từ US-16), người dùng tải lại rồi làm lại.

2. **(non-blocking, chặn riêng V17) Mở bản ghi đích của nguồn tiền Ngừng dùng: danh sách hiện thế nào khi UC 4.16 bước 1 ghi "mặc định ẩn Ngừng dùng, chỉ hiện khi lọc"?**
   Why it matters: hai câu của đặc tả gặp nhau mà không câu nào nói trường hợp này.
   Best guess: mở danh sách với bộ lọc Trạng thái đặt sẵn Ngừng dùng và dòng đó được chọn.

3. **(non-blocking, chặn riêng V19) Câu "Giá trị cũ vẫn giữ nguyên" hiện ở đâu, cho ai, và nguyên văn bản mới nhất?**
   Why it matters: uc-4-07 dòng 73 ghi "Trên màn hình yêu cầu", không nói rõ là chi tiết yêu cầu ở FIN-21 hay dòng tham số ở FIN-02.
   Best guess: ở chi tiết yêu cầu loại Đổi tham số kiểm soát có trạng thái Từ chối, mọi người xem được yêu cầu đều thấy.

4. **(đã trả lời, bản BA 22596f2) Nguyên văn MSG-CHUNG-08 và câu của mục 2.3 dòng 9 ở bản BA mới nhất.** Bản chép trong repo (v1.68, 14/12/2026) còn chữ "công ty"; code các màn khác đã dùng "pháp nhân".
   Best guess: dùng đúng câu đang có ở `account.json` (`error.companyInactive`) và `fiscal-year.json` (`reasonTooLong`).

5. **(non-blocking) Pháp nhân ngừng hoạt động, người không phải Tổng giám đốc: nút Sửa của lựa chọn của Tổng giám đốc ẩn (QT-16.2 a) hay tắt mờ (bước 2a)?**
   Best guess: ẩn với mọi người; câu "Chỉ Tổng giám đốc của ... đổi được lựa chọn này" vẫn hiện cho người không phải Tổng giám đốc.

Last synced: 2026-12-28
