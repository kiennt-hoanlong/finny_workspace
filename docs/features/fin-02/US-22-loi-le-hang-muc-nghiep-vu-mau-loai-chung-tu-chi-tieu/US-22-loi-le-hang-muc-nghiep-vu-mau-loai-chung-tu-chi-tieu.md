```yaml
user_story:
  id: US-22-loi-le-hang-muc-nghiep-vu-mau-loai-chung-tu-chi-tieu
  group: fin-02
  title: "Lỗi lẻ sau rà soát FIN-02 ngày 28/12/2026: số thứ tự dòng nghiệp vụ mẫu, hộp Chưa có quy chế, ô Hồ sơ của hạng mục, ô đã sửa của dòng gắn và dòng nối, mã loại chứng từ có dấu (V7, V8, V26, T18, T19)"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-02/uc-4-11-khai-bao-nghiep-vu-mau.md (Bảng 4.11b dòng 1, 4e); uc-4-10-khai-bao-loai-chung-tu-va-quy-dinh-dinh-kem.md (3b); uc-4-08, uc-4-09 (QT-41); uc-4-05, uc-4-19 (5c, 5e); docs/product/release-0/fin-01/examples-and-nfr.md mục 6 dòng 8, 17, 19 c, d. Bản BA mới nhất docs/r0-fin-02.md commit 22596f2 (25/12/2026): QT-41 b, d và mục 2.3 dòng 15, thắng bản chép v1.68 trong repo. Issue #69 dòng 16 (trích ở TC-10 R56). Bảng rà soát 28/12/2026, dòng V7, V8, V26, T18, T19."
    sequence: "docs/product/release-0/fin-02/sequences.md#19 (thêm, sửa loại chứng từ, opt 3b); #14, #15 (dòng gắn, dòng nối). Không đổi biểu đồ nào."
    figma: "Không xem lại; giữ bố cục đang có (1476:326567 câu của dòng định khoản nằm dưới bảng; 752:29557 hộp 3b; 673:155243 trang hạng mục)"
  tasky: "chưa có"
  in_scope: "V7: câu báo khi số thứ tự dòng trống, 0, âm, lẻ. V8: lần lưu đã chọn Vẫn lưu hoặc Khai báo quy chế bị lỗi (kể cả mất kết nối). V26: ô Hồ sơ ở trang chi tiết của nhóm cấp 1, hạng mục không được trừ, LUONG, CP-DUAN. T18: dòng gắn chỉ tiêu; dòng nối lưu chuyển tiền sửa cùng cách (phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026); câu 4a, 4b, 4c, 4d của nghiệp vụ mẫu và ô Tài khoản chi phí gợi ý của hạng mục (phát hiện thêm, cùng dạng T18, 28/12/2026). T19: máy chủ kiểm ký tự của mã loại chứng từ."
  out_of_scope: "Dùng lại, xóa loại chứng từ; hỏi khi Hủy, Esc, Back; dán bị cắt; câu chung cho mọi ô sai của biểu mẫu (#69 dòng 16 giữ nguyên: một câu dưới ô đầu tiên); lib/error-text.ts, *-error-text.ts, common.json: các session khác giữ. Hạng mục con của dự án không dùng ô Hồ sơ này (ô Hồ sơ bắt buộc ở biểu mẫu hạng mục con đã đúng QT-41 b). Nút Thêm hồ sơ ở nhóm cấp 1: giữ như đang có. Máy chủ đã trả missing rỗng cho nhóm, LUONG, CP-DUAN (findMissing): không sửa."
  depends_on: [US-06-hang-muc-chi-phi, US-08-loai-chung-tu-va-danh-so, US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh, US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien]
  acceptance_criteria:
    - "Nghiệp vụ mẫu: số thứ tự dòng trống, 0, âm hoặc lẻ thì bấm Lưu không gửi gì, ô số thứ tự sai tô đỏ và câu báo hiện dưới bảng dòng định khoản, mỗi câu một lần; sửa ô nào thì câu của ô đó mất; trùng số vẫn hiện câu 4e và tô đỏ các ô trùng; ô tài khoản không bị tô đỏ theo (Bảng 4.11b dòng 1, 4e, FIN-01 mục 6 dòng 8, MSG-CHUNG-14)"
    - "Loại chứng từ: sau khi bấm Vẫn lưu hoặc Khai báo quy chế mà lần lưu bị từ chối hoặc mất kết nối thì hộp Chưa có quy chế đóng, biểu mẫu còn mở với dữ liệu đã nhập và hiện đúng câu của lỗi đó; không chuyển sang màn quy chế; bấm Lưu lại thì đi lại từ đầu (3b, FIN-01 mục 6 dòng 17, 19 c, d)"
    - "Trang chi tiết hạng mục chưa có hồ sơ: chỉ hạng mục cấp 2 được trừ, không do Finny nạp sẵn, mới hiện câu cần ít nhất một hồ sơ bắt buộc; nhóm cấp 1, hạng mục không được trừ, LUONG và CP-DUAN chỉ hiện Chưa có hồ sơ nào (QT-41 b, d bản 22596f2)"
    - "Dòng gắn chỉ tiêu và dòng nối lưu chuyển tiền (dòng nối: phát hiện thêm, ngoài báo cáo rà soát, session điều phối duyệt 28/12/2026): ô bị máy chủ từ chối hết đỏ và hết câu ngay khi người dùng đổi giá trị ô đó; các ô khác của cùng lần từ chối còn đỏ, câu chuyển xuống ô đầu tiên còn đỏ; lỗi không thuộc ô nào vẫn ở trên hàng nút (FIN-01 mục 6 dòng 8, issue #69 dòng 16, 5c, 5e)"
    - "Nghiệp vụ mẫu (phát hiện thêm, cùng dạng T18, 28/12/2026): câu 4a, 4d hết ngay khi đổi Mã, Tên; câu 4b hết khi đã có dòng; câu 4c hết khi mọi ô tài khoản đã gửi trống được chọn, ô nào chọn rồi thì hết đỏ (FIN-01 mục 6 dòng 8)"
    - "Hạng mục (phát hiện thêm, cùng dạng T18, 28/12/2026): ô Tài khoản chi phí gợi ý bị từ chối hết đỏ và hết câu khi Yếu tố chi phí điền tài khoản khác (FIN-01 mục 6 dòng 8)"
    - "Gửi thẳng lệnh thêm hoặc sửa loại chứng từ với mã có chữ có dấu, khoảng trắng hoặc ký tự ngoài chữ không dấu, chữ số và - _ . thì máy chủ từ chối, không lưu (mục 2.3 dòng 15 bản 22596f2)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "V7: schemas.ts có khóa error.lineNoInvalid nhưng useSampleEntryFieldErrors bỏ qua errors.lines; ô trống thành NaN và nhận câu tiếng Anh mặc định của zod; ô tài khoản tô đỏ theo mọi lỗi của dòng."
      - "V8: use-voucher-type-save.ts chỉ bỏ held khi lưu xong; hộp không đóng được, lỗi nằm sau hộp."
      - "V26: ExpenseItemDocumentsPanel luôn hiện detail.noDocuments, không xét cấp, được trừ, isSystem."
      - "T18: useReportLineFieldErrors và useCashFlowMappingFieldErrors đọc thẳng lỗi của lần lưu, không so với giá trị đang có; khi mọi ô đã đổi thì câu cũ sẽ nhảy lên trên hàng nút."
      - "T19: VoucherTypeInputDto thiếu @Matches; cash-source, expense-item, sample-entry đã có, project kiểm ở rules."
    last_verified: 2026-12-28
```

## Open questions for PO

1. **(non-blocking) Câu cho số thứ tự dòng 0, âm, lẻ: giữ câu US-09 đang có "Số thứ tự dòng phải là số nguyên từ 1. Hãy nhập lại"?**
   Why it matters: đặc tả chỉ ghi "Số nguyên, bắt buộc" (Bảng 4.11b dòng 1), không có câu; ô trống thì dùng MSG-CHUNG-14 "Chưa nhập Số thứ tự dòng. Hãy nhập Số thứ tự dòng".
   Best guess: giữ câu đang có (đã qua TC-09 R17), chỉ thêm câu MSG-CHUNG-14 cho ô trống.
2. **(đã chốt) Lần lưu sau khi chọn ở hộp Chưa có quy chế bị lỗi: đóng hộp và báo trên biểu mẫu, hay giữ hộp và báo trong hộp?**
   Why it matters: bản chép FIN-01 mục 6 dòng 19 trong repo chỉ có ý a đến e; ý f mà code US-08 dẫn (hộp chọn phương án, Esc không đóng) không có trong repo nên không đối chiếu được chữ.
   Trả lời: chủ dự án chốt 28/12/2026, dù 19 c ghi "Lỗi thì giữ hộp mở cùng dữ liệu đã nhập"; bấm Lưu lại thì hộp hỏi lại.
   Quyết định: đóng hộp chọn, về biểu mẫu với dữ liệu giữ nguyên và câu lỗi (19 c, d); Esc vẫn không đóng hộp khi chưa chọn.
3. **(non-blocking) Ô Hồ sơ trống của nhóm cấp 1, hạng mục không được trừ, LUONG, CP-DUAN có cần thêm câu giải thích (ví dụ "Hạng mục này không bắt buộc hồ sơ") không?**
   Why it matters: QT-41 b, d chỉ nói không bắt buộc, không cho câu hiện trên màn hình.
   Best guess: không thêm câu mới; chỉ hiện "Chưa có hồ sơ nào." (nửa đầu của câu đang có).
4. **(non-blocking) Loại chứng từ đã có mã chứa ký tự ngoài danh sách (chỉ tạo được bằng gửi thẳng trước bản sửa): sửa ô khác có được lưu không?**
   Why it matters: sau bản sửa, máy chủ từ chối mọi lệnh sửa mang mã đó, giống nguồn tiền, hạng mục, nghiệp vụ mẫu; màn hình vốn đã chặn bằng MSG-CHUNG-19 dưới ô Mã, mã đã dùng thì ô Mã khóa nên không tự sửa được.
   Best guess: chấp nhận chặn; dữ liệu nạp sẵn và mọi mã nhập qua màn hình đều hợp lệ. Nếu môi trường thật có mã như vậy thì xử lý bằng lệnh sửa dữ liệu riêng, không nới phép kiểm.
