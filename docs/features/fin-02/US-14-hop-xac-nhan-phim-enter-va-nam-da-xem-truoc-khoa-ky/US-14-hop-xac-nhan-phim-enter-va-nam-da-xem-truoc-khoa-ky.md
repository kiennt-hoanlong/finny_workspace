```yaml
user_story:
  id: US-14-hop-xac-nhan-phim-enter-va-nam-da-xem-truoc-khoa-ky
  group: fin-02
  title: "Hộp Khóa kỳ, Mở lại kỳ không làm khi bấm Enter; năm đã mở hộp Khóa kỳ vẫn sửa, xóa được"
  status: IN_PROGRESS
  sources:
    use_case: "docs/product/release-0/fin-02/uc-4-03-mo-nam-tai-chinh-va-sinh-ky-ke-toan.md (luồng sửa 1, 4, ngoại lệ 4a); uc-4-04-khoa-va-mo-lai-ky-ke-toan.md (hộp Khóa kỳ, Mở lại kỳ); docs/product/release-0/fin-13/uc-4-13-doi-soat-so-du-hang-dem-va-xu-ly-chenh-lech.md (bước 1)"
    rules: "FIN-02 overview.md mục 2.3 dòng 8; QT-14.1 e, QT-15 c, QT-16, QT-93 d, QT-93 h; FIN-13 QT-55 d, QT-58"
    figma: "không có khung mới; hộp Khóa kỳ 743:99905, hộp Mở lại kỳ 743:101845 giữ nguyên hình"
  tasky: "chưa có mã"
  in_scope: "C1 (chỉ frontend): hộp Khóa kỳ và hộp Mở lại kỳ chỉ làm khi bấm nút. C2 (backend, không migration; frontend chỉ thêm câu mô tả hộp Sửa của issue #16): năm chỉ mới mở hộp Khóa kỳ, hoặc có lệnh khóa bị từ chối, vẫn xóa, đổi ngày, đổi kỳ đầu tiên được; năm đã có bút toán thì từ chối bằng câu 4a và QT-93 h thay vì lỗi 500, và biểu mẫu Sửa khóa ô; lưới cuối cho khóa ngoại."
  out_of_scope: "Hộp nhập mật khẩu (ConfirmPasswordDialog), hộp Gửi Tổng giám đốc xác nhận (ApprovalSendDialog) và mọi biểu mẫu nhập liệu: giữ Enter. QT-14.1 e vế 'sau lần ghi sổ đầu tiên của công ty' cho năm không phải năm đầu tiên. Đổi schema, xóa lượt đối soát khi sửa năm (chỉ xóa khi xóa năm), đổi cách hộp Khóa kỳ chạy đối soát. Sửa dữ liệu dev bằng seed-update (tự hết sau khi sửa code)."
  depends_on: [US-02-nam-tai-chinh-va-ky, US-05-khoa-va-mo-lai-ky]
  acceptance_criteria:
    - "Hộp Khóa kỳ đủ điều kiện, con trỏ ở ô chỉ đọc: bấm Enter không khóa, hộp vẫn mở; bấm nút Khóa kỳ mới khóa (mục 2.3 dòng 8)"
    - "Hộp Mở lại kỳ: Enter ở ô chỉ đọc không mở hộp mật khẩu; bấm nút Mở lại kỳ khi lý do trống vẫn báo lỗi ở ô Lý do; Enter trong ô Lý do là xuống dòng; Esc và Không đóng hộp"
    - "Ba hộp xác nhận dùng chung (ConfirmQuestionDialog, AccountConfirmDialog, FiscalYearConfirmDialog) có test giữ: con trỏ ở nút Không trước, Enter chỉ đóng hộp, bấm nút mới làm"
    - "Năm chưa có bút toán và chưa có kỳ từng khóa, đã mở hộp Khóa kỳ hoặc có lệnh khóa bị từ chối: xóa năm, đổi ngày, đổi kỳ đầu tiên thành công (4.3 luồng sửa 1, 4; QT-16)"
    - "Xóa năm trống thì xóa luôn các lượt đối soát của kỳ trong năm (chủ dự án quyết 28/12/2026). Dòng lệch ở kỳ của năm đó, kể cả dòng mang sang từ năm trước, cũng xóa cùng ghi chú và phần gắn tệp (chủ dự án quyết 28/12/2026); tệp gốc giữ lại (FIN-21 QT-22). Lượt đã tìm ra hoặc đã đóng dòng lệch của năm khác thì giữ cùng dòng lệch đó, chỉ thôi trỏ tới kỳ"
    - "Sửa năm, ngày, kỳ đầu tiên: lượt đối soát của các kỳ sinh lại còn nguyên, chỉ thôi trỏ tới kỳ, và vẫn hiện ở lịch sử đối soát (FIN-13 QT-58)"
    - "Lượt của năm khác và lượt Hằng đêm không đổi"
    - "Năm có kỳ từng khóa: bị từ chối như cũ, lượt đối soát giữ nguyên kỳ của nó"
    - "Năm đã có bút toán ở bất kỳ trạng thái nào, kể cả bút toán từng nằm ở kỳ của năm: xóa trả câu 4a; đổi năm, ngày, kỳ đầu tiên trả câu QT-93 h; biểu mẫu Sửa khóa các ô đó (QT-15 c, QT-14.1 e)"
    - "Hộp Sửa nêu đúng lý do khóa ô, nguyên văn issue #16: có bút toán thì nêu bút toán, kể cả khi năm cũng có kỳ từng khóa; chưa có bút toán thì nêu kỳ từng khóa"
    - "CHƯA ĐẠT: năm chưa có bút toán mà còn dòng lệch ở kỳ của nó thì không sửa được ngày, kỳ đầu tiên (đặc tả: sửa được; TC R17)"
    - "Khóa ngoại nào khác còn chặn việc xóa kỳ hoặc xóa năm thì trả hai câu trên, không trả lỗi 500"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "period-lock-dialog.tsx, period-reopen-dialog.tsx dùng form onSubmit và nút type=submit; hộp mở ra thì con trỏ nằm ở ô Kỳ chỉ đọc, Enter ở đó là gửi biểu mẫu"
      - "Xem trước và lệnh khóa đều tạo BalanceReconciliationRun có periodId trước khi xét điều kiện; khóa ngoại RESTRICT (migration 20261218110200) chặn accountingPeriod.deleteMany ở remove và rewritePeriods"
      - "remove và update chỉ xét lịch sử khóa và lựa chọn chính sách, chưa xét bút toán; CatalogueUsageService.yearHasEntry có sẵn nhưng chưa ai gọi"
      - "Ngoài lượt đối soát còn 10 khóa ngoại RESTRICT trỏ tới kỳ và 4 trỏ tới năm (bảng ở plan.md)"
    last_verified: 2026-12-28
```

## Quyết định của chủ dự án

- 28/12/2026: xóa năm còn trống thì xóa luôn lượt đối soát của năm đó, vì chưa có bút toán. Đây là ngoại lệ của FIN-13 QT-58 (lượt đối soát không xóa), đặc tả chưa ghi. Chưa quyết việc xóa lượt khi sửa năm, nên sửa năm vẫn giữ lượt.

## Open questions for PO

1. **(non-blocking) Con trỏ đang ở nút Khóa kỳ hoặc Mở lại kỳ (đi tới bằng Tab) mà bấm Enter thì có tính là bấm nút không?**
   Why it matters: mục 2.3 dòng 8 viết "phím Enter không làm". Ba hộp xác nhận dùng chung hiện coi đây là bấm nút.
   Best guess: tính là bấm nút, giống các hộp Xóa, Ngừng dùng.

2. **(non-blocking) Mở lại kỳ của năm đã phát hành báo cáo mở hộp Gửi Tổng giám đốc xác nhận thay cho hộp Mở lại kỳ. Hộp này có thuộc "hộp xác nhận Mở lại kỳ" không?**
   Why it matters: hộp đó giữ Enter theo phạm vi story.
   Cùng câu hỏi cho Ngừng dùng nguồn tiền: thao tác này cũng mở hộp Gửi Tổng giám đốc xác nhận (`ApprovalSendDialog`).
   Best guess: không cho cả hai, vì đó là biểu mẫu nhập lý do và bằng chứng dùng chung của FIN-21 4.9.

3. **Năm trống còn dòng lệch của đối soát: sửa ngày, kỳ đầu tiên có xóa dòng lệch không?** (chủ dự án mới quyết cho việc xóa năm: xóa luôn)
   Why it matters: CHƯA ĐẠT: năm chưa có bút toán mà còn dòng lệch ở kỳ của nó thì không sửa được ngày, kỳ đầu tiên. Năm 2026 lệch số dư thì đối soát mang chênh lệch cuối kỳ sang mọi kỳ tới ngày hiện tại, kể cả kỳ của năm 2027 chưa từng có bút toán. Hiện sửa bị trả câu QT-93 h, không dòng nào mất. Cách tránh khi năm nằm đầu hoặc cuối và kỳ của nó không còn số dư lưu: xóa năm rồi mở lại với ngày đúng.
   Dữ liệu phụ khác (dòng số dư bằng 0 của bút toán đã chuyển đi, lượt xuất MISA) chỉ có khi kỳ từng có bút toán, cũng trả hai câu này.

Last synced: 2026-12-28
