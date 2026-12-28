```yaml
user_story:
  id: US-18-o-ngay-khong-hop-le
  group: fin-02
  title: "Ô ngày gõ sai định dạng hoặc ngày không có thật thì không lưu và báo dưới ô (lỗi C3)"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-02/uc-4-03-mo-nam-tai-chinh-va-sinh-ky-ke-toan.md (Bảng 4.3 dòng 3, 4, 8, 10); docs/product/release-0/fin-02/uc-4-15-khai-bao-du-an.md (Bảng 4.15 dòng 6, 7)"
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, commit 22596f2: docs/r0-fin-01.md mục 7 dòng MSG-CHUNG-16, mục 6 dòng 8. Session này không mở được repo BA; nguyên văn MSG-CHUNG-16 lấy từ yêu cầu của session điều phối. Bản chép trong docs/product còn là v2.39, chưa có MSG-CHUNG-16"
    sequence: "docs/product/release-0/fin-02/sequences.md#5-mở-năm-tài-chính, #6-sửa-năm-ngày-phát-hành-báo-cáo-tài-chính-xóa-năm, #18-dự-án-và-hạng-mục-con"
    rules: "FIN-01 mục 7 MSG-CHUNG-16; FIN-01 mục 6 dòng 8; lessons L-008, L-009, L-010"
    figma: "không có khung riêng; trạng thái Error của Date Input và FieldError đã có"
  tasky: chưa có
  in_scope: "Mọi ô ngày dùng DateInput hoặc DateRange của mindra-ui, ở mọi phân hệ (19 ô nhập, 14 ô lọc; bảng ở plan.md): ô gõ sai không được lưu thành trống, biểu mẫu báo MSG-CHUNG-16 dưới ô kèm viền đỏ, ô lọc không lọc theo ngày sai. Máy chủ: route Đảo bút toán từ chối ngày không có thật; test giữ cho các route ghi còn lại."
  out_of_scope: "Hộp Khóa kỳ, hộp xác nhận và phím Enter, xóa năm, nhóm mất dữ liệu đang nhập (tải lại, Hủy, Esc, Back): session khác đang sửa. Schema database. Nhập từ Excel: tệp đối tác và tệp bảng lương không có cột ngày (chỉ ghi nhận). Ô Tháng lương của bảng lương không dùng DateInput. Đồng bộ bản chép docs/product lên bản BA mới."
  acceptance_criteria:
    - "Biểu mẫu có ô ngày gõ sai định dạng, gõ dở hoặc ngày không có thật: bấm Lưu thì không lưu gì, ngày đã lưu trước đó còn nguyên, ô vẫn hiện đúng chữ đã gõ, viền đỏ, dưới ô là câu MSG-CHUNG-16 với đúng tên ô (MSG-CHUNG-16)"
    - "Một lần bấm Lưu báo mọi ô sai, mỗi ô một câu: hai ô ngày sai có hai câu; ô bắt buộc trống giữ câu chưa nhập, ô gõ sai nhận câu MSG-CHUNG-16; quy tắc so hai ngày chỉ xét khi cả hai là ngày thật (mục 6 dòng 8, L-008)"
    - "Ô ngày không bắt buộc để trống vẫn lưu được và xóa được ngày đã lưu; đổi sang ngày thật khác, kể cả 29/02 của năm nhuận, vẫn lưu đúng (Bảng 4.3 dòng 8, 10; Bảng 4.15 dòng 6, 7)"
    - "Câu báo mất khi ô được sửa thành ngày thật, được xóa trắng, hoặc chọn ngày từ lịch; lúc đang gõ dở và chưa bấm Lưu thì không có câu nào hiện sớm hơn hiện nay (mục 6 dòng 8)"
    - "Lúc ô đang giữ chữ không đọc được, mọi phép tính và lời gọi máy chủ theo ngày đó coi như ô trống: số kỳ, gợi ý 12 tháng, kỳ đầu tiên, gợi ý kỳ đang mở, số chứng từ dự kiến, tỷ giá ghi sổ, hạn thanh toán, xem trước bút toán (L-010)"
    - "Ô lọc theo ngày: ngày gõ sai không lọc, không gửi lên máy chủ, không vào địa chỉ trang; rời ô thì có viền đỏ và câu MSG-CHUNG-16 dưới ô (MSG-CHUNG-16; câu hỏi 1)"
    - "Máy chủ từ chối mọi giá trị ngày không phải ngày thật dạng yyyy-mm-dd ở các route ghi, và từ chối giá trị rỗng ở ô bắt buộc; không lưu gì (MSG-CHUNG-16, vế máy chủ)"
    - "Bản tiếng Anh có câu tương ứng với tên ô tiếng Anh (quy tắc locale)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "DateInput báo null cho cả ô trống lẫn chữ không đọc được, nên biểu mẫu không phân biệt được và lưu null"
      - "Chưa có câu MSG-CHUNG-16 ở locale nào, chưa có hàm kiểm và schema zod dùng chung cho ô ngày"
      - "Tám chỗ truyền aria-invalid là false hoặc undefined, đè mất viền đỏ do DateInput tự đặt"
      - "Mười ba chỗ tính toán hoặc gọi máy chủ theo ngày đang gõ chưa tự xử lý chữ không đọc được (bảng ở plan.md)"
      - "ReverseJournalEntryDto.postingDate chỉ kiểm dạng chữ, chưa kiểm ngày có thật"
    last_verified: 2026-12-28
```

## Open questions for PO

1. **(non-blocking) Ô lọc theo ngày gõ sai có hiện câu MSG-CHUNG-16 dưới ô không, và hiện lúc nào?**
   Why it matters: bảng câu dùng chung ghi "Ô ngày" và "Dưới ô", không loại trừ ô lọc; nhưng mục 6 dòng 8 nói về lần bấm Lưu, ô lọc không có nút Lưu. Hiện nay ô lọc chỉ có viền đỏ khi rời ô, không có câu.
   Best guess: hiện câu dưới ô khi rời ô (cùng lúc viền đỏ hiện như bây giờ), không lọc theo ngày đó. Làm ở bước riêng của plan, bỏ được nếu BA nói khác.

2. **(non-blocking) Hạn thanh toán gõ sai trong bảng dòng bút toán: câu đặt ở đâu?**
   Why it matters: ô trong bảng không có chỗ dưới ô. Quy ước đang dùng của màn (thiết kế 4.2, D11): dòng tô đỏ, câu nằm dưới bảng và mở đầu bằng "Dòng 2:".
   Best guess: theo quy ước của màn: "Dòng 2: Hạn thanh toán không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy" dưới bảng, ô vẫn hiện chữ đã gõ.

3. **(non-blocking) Giữa lúc rời ô và lúc bấm Lưu, ô ngày sai trong biểu mẫu có viền đỏ nhưng chưa có câu. Giữ như vậy?**
   Why it matters: đây là hành vi hiện nay của Date Input (trạng thái Error của Figma). Mục 6 dòng 8 chỉ nói câu hiện khi bấm Lưu; L-008 thì muốn ô đỏ nào cũng có câu.
   Best guess: giữ như hiện nay, câu hiện khi bấm Lưu. Yêu cầu của việc này là không báo sớm hơn hiện nay.
