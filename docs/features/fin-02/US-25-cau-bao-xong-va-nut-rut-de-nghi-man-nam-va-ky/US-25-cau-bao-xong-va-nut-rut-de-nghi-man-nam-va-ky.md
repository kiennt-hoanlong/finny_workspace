```yaml
user_story:
  id: US-25-cau-bao-xong-va-nut-rut-de-nghi-man-nam-va-ky
  group: fin-02
  title: "Câu báo xong hiện ở góc màn hình; người đề nghị luôn thấy nút Rút đề nghị; câu mở năm nói đúng kỳ Đã khóa"
  status: IN_PROGRESS
  sources:
    use_case: "docs/product/release-0/fin-02/uc-4-03-mo-nam-tai-chinh-va-sinh-ky-ke-toan.md (bước 6, 7; luồng sửa 3c, 3e); uc-4-04 (Khóa kỳ, Kiểm tra sổ); uc-4-01 bước 6; uc-4-02"
    rules: "QT-14.1, QT-63 a, QT-83 c và c2, QT-93 a, c, f; Bảng 3.2 dòng 1, 2, 3"
    review: "docs/reviews/fin-02-ra-soat-2026-12-28.md (nhánh chore/fin-02-ra-soat-2026-12-28), dòng V6, V11, T6, T10, V5 (phần kỳ)"
    figma: "không có khung mới; dùng Toast có sẵn của mindra-ui"
  tasky: "chưa có mã"
  in_scope: "V6: màn danh sách kỳ. V11: màn Năm và kỳ, màn Hệ thống tài khoản, gồm câu xuất Excel (Bảng 3.2 dòng 2). T6: nút Rút đề nghị ở danh sách năm. T10: dòng mô tả hộp Mở năm tài chính. V5, chỉ phần kỳ: câu pháp nhân ngừng hoạt động ở Khóa kỳ, Mở lại kỳ (Kiểm tra sổ vẫn dùng được khi pháp nhân ngừng hoạt động). Mục 2.3 dòng 9, phần Khóa kỳ và Mở lại kỳ: lý do gửi thẳng quá 1.000 ký tự (backend và frontend)."
  out_of_scope: "Quyền ở backend; câu lỗi dùng chung (PR #195, #196); hộp Sửa năm; câu lỗi nằm trong hộp thoại, trừ câu của V5"
  depends_on: [US-01-he-thong-tai-khoan, US-02-nam-tai-chinh-va-ky, US-05-khoa-va-mo-lai-ky, US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky]
  acceptance_criteria:
    - "V6: khóa kỳ lỗi rồi khóa lại được thì khung đỏ của lần lỗi mất; Mở lại kỳ, Rút đề nghị, Kiểm tra sổ khớp cũng bỏ khung đó. Câu sổ kỳ bị sửa ngoài Finny chỉ mất khi kiểm lại chính kỳ đó thấy khớp"
    - "V11: câu của Bảng 3.2 dòng 1, 2, 3 hiện ở góc màn hình 5 giây, không nằm trong trang (QT-93 c)"
    - "V11: câu 'Đã mở năm tài chính...' hiện một lần ở màn danh sách kỳ, không hiện lại khi tải lại trang, bấm Back rồi Forward"
    - "V11: câu lỗi và câu nhắc 3e vẫn là khung trong trang; thao tác sau thành công thì bỏ câu lỗi cũ"
    - "T6: người đề nghị chỉ có quyền Xem vẫn thấy và rút được; người khác không thấy; công ty ngừng hoạt động không có nút (QT-83 c2)"
    - "T10: chọn kỳ đầu tiên sau kỳ 1 thì dòng mô tả nói các kỳ trước kỳ đó Đã khóa, đổi ngay khi đổi ô; kỳ 1 giữ câu cũ"
    - "V5: lệnh bị từ chối vì pháp nhân ngừng hoạt động thì hiện đúng MSG-CHUNG-08, có tên pháp nhân"
    - "Mục 2.3 dòng 9: lý do Khóa kỳ, Mở lại kỳ gửi thẳng quá 1.000 ký tự thì không lưu, trả mã riêng, màn hình hiện 'Lý do tối đa 1.000 ký tự. Hãy rút gọn'"
```

## Nguyên nhân

| Dòng | Đặc tả có từ | Code | Nguyên nhân |
| --- | --- | --- | --- |
| V6 | QT-93 c: 6cfb79df, 15/12/2026 | f805e906, 22/12/2026 | Sai sót khi code: chỉ đặt câu lỗi, không có chỗ bỏ |
| V11 | QT-93 c: 6cfb79df, 15/12/2026 | bc540b1e, 17/12/2026; 9f84574a, 18/12/2026 | Sai sót khi code: plan US-02 ghi "app chưa có cơ chế" rồi để lại, trong khi Toast đã có từ 3266960f, 17/12/2026 |
| T6 | QT-63 a: 6cfb79df, 15/12/2026 | a99ba187, 24/12/2026 | Sai sót khi code: đòi thêm quyền Sửa |
| T10 | Bước 6: f9768d61, 09/12/2026 | 9f84574a, 18/12/2026 | Sai sót khi code: câu chỉ đúng khi chọn kỳ 1 |
| V5 (phần kỳ) | MSG-CHUNG-08: 7824fccf, 26/12/2026 | f805e906, 22/12/2026 | Tài liệu thay đổi: câu mới có sau khi code |
| Mục 2.3 dòng 9 | 6cfb79df, 15/12/2026 | f805e906, 22/12/2026 | Sai sót khi code: kiểm độ dài ở DTO nên chỉ có mã chung `VALIDATION_FAILED` |

## Câu đề xuất, chờ BA

Đặc tả không ghi nguyên văn dòng mô tả của hộp Mở năm tài chính. Câu dùng khi kỳ đầu tiên không phải kỳ 1:

- vi: "Năm tài chính đầu tiên của Hoàn Long. Lưu xong hệ thống sinh 12 kỳ tháng của năm 2026: các kỳ trước kỳ 07/2026 Đã khóa, từ kỳ 07/2026 trở đi Đang mở."
- en: "The first fiscal year of Hoàn Long. Saving creates 12 monthly periods of 2026: those before 07/2026 Locked, those from 07/2026 on Open."

## Open questions for PO

1. **(non-blocking) Câu đỏ "Sổ kế toán kỳ ... đã bị sửa ngoài Finny" có mất khi thao tác sau ở kỳ khác thành công không?**
   Why it matters: đây là kết quả kiểm tra, không phải thao tác lỗi; sự cố vẫn còn dù câu đã mất.
   Best guess: không (đang làm vậy). Câu chỉ mất khi kiểm lại chính kỳ đó thấy khớp, hoặc khi rời trang.
2. **(non-blocking) Câu nhắc 3e "Chưa gắn tệp báo cáo tài chính đã nộp" trên màn danh sách kỳ có hiện lại khi tải lại trang không?**
   Why it matters: câu nhắc vẫn đi theo địa chỉ trang như trước, nên hiện lại cả khi tệp đã được gắn sau đó.
   Best guess: giữ như cũ; nhãn "Thiếu tệp" ở danh sách năm mới là trạng thái đúng.

Last synced: 2026-12-28
