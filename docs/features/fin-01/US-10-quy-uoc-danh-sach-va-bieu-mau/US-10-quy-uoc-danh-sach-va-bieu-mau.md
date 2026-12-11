```yaml
user_story:
  id: US-10-quy-uoc-danh-sach-va-bieu-mau
  group: fin-01
  title: "Quy ước chung cho biểu mẫu FIN-01: giới hạn độ dài ô (NFR 8)"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-01/examples-and-nfr.md; docs/product/release-0/fin-01/rules.md"
    sequence: "không có biểu đồ riêng (quy ước giao diện)"
    figma: "382:697 (page FIN-01); câu báo dưới ô dùng FieldError có sẵn"
  tasky: TASK-1145
  in_scope: "NFR 8 v2.39 trên các màn hình FIN-01 đã có ngoài pháp nhân, phòng ban: Đăng nhập, Đổi mật khẩu, Hồ sơ của tôi, Người dùng (ô tìm, hộp Thêm, Sửa, hộp hỏi lại mật khẩu). Ô có độ dài tối đa không cho gõ quá; dán dài hơn thì cắt và báo dưới ô."
  out_of_scope: "Màn hình Pháp nhân, Phòng ban (làm sau khi US-07 đã commit, cùng TASK-1146); ô tìm, bộ lọc, xuất Excel, In của QT-29 f (task khác của từng màn hình). NFR 19 a (câu báo ở góc màn hình 5 giây) và QT-29 f (bấm tiêu đề cột để sắp): chờ design, vì thư viện Figma Ocean chưa có toast và trạng thái sắp xếp của tiêu đề cột; chủ dự án quyết định ngày 2026-12-10 chỉ làm NFR 8 trong lượt này."
  depends_on: [US-05-doi-mat-khau-va-ho-so-cua-toi, US-06-quan-ly-nguoi-dung]
  acceptance_criteria:
    - "NFR 8: ô chữ có độ dài tối đa không cho gõ quá; dán chuỗi dài hơn thì cắt và hiện câu dưới ô theo mẫu \"Họ và tên tối đa 200 ký tự. Phần thừa đã bị cắt, hãy kiểm tra lại\" (NFR 8)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Ô chữ chưa chặn gõ quá độ dài và chưa báo khi dán bị cắt"
    last_verified: 2026-12-10
```

## Open questions for PO

None — ready for /plan

Last synced: 2026-12-10
