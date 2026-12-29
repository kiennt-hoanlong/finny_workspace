```yaml
user_story:
  id: US-07-du-an-va-hang-muc-con
  group: fin-02
  title: "Dự án và hạng mục con: xem, tìm, thêm, sửa, đóng, dùng lại, xóa dự án; thêm, sửa, ngừng dùng, dùng lại, xóa hạng mục con"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md mục 4.15 (bản fe3109e, 22/12/2026); QT-02, QT-38 b, c, QT-39 d, QT-40 b, c, QT-57, QT-58, QT-63, QT-93; mục 2.3 dòng 15, 16"
    sequence: "docs/product/release-0/fin-02/sequences.md#18-dự-án-và-hạng-mục-con"
    database: "docs/product/release-0/fin-02/database.md, đợt 7 (projects, project_sub_items); bảng đã tạo 16/12/2026"
    figma: "FIN-02 383:1079 (4.15)"
  tasky: TASK-1223
  in_scope: "UC 4.15 cả bốn luồng: danh sách dự án (bước 1), thêm (bước 2, 3, ngoại lệ 3a đến 3d), đóng và dùng lại (bước 4), xóa (bước 5, 5a), luồng sửa, luồng khai hạng mục con (bước 1 đến 4, ngoại lệ 1a đến 1h); kiểm thêm 1, 2, 3, 7, 8. Trang chi tiết dự án có bảng hạng mục con. Mục Dự án ở trang Lối vào Danh mục. Ô chọn dự án và hạng mục con trên bút toán FIN-13 theo QT-40 b, c, QT-57 b, QT-58 c. Hạng mục chi phí đang là loại chi phí của hạng mục con thì không xóa được (QT-02 a)."
  out_of_scope: "Kiểm thêm 6 (phiếu chi lấy hồ sơ bắt buộc, dấu được trừ theo loại chi phí): phiếu thuộc FIN-05, chưa làm ở Release 0. Điền sẵn hạng mục theo đối tác (QT-38 e): FIN-05. Nút Xuất ra Excel và hộp xác nhận Dùng lại dự án mà Figma vẽ: đặc tả không có, không làm (issue #44). Bố trí tablet, điện thoại."
  depends_on: [US-06-hang-muc-chi-phi, US-01-he-thong-tai-khoan, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, FIN-01 US-10-quy-uoc-danh-sach-va-bieu-mau, FIN-03 US-01-danh-ba-doi-tac]
  acceptance_criteria:
    - "Trang Dự án hiện dự án của công ty đang làm việc với đủ cột của bước 1, sắp theo ngày bắt đầu mới nhất ở trên; lọc theo trạng thái (mặc định Đang thực hiện) và khách hàng; tìm theo mã, tên không phân biệt dấu; không khớp và công ty chưa có dự án hiện đúng câu; nút chỉ hiện theo quyền, công ty ngừng hoạt động chỉ xem; mục Dự án có ở trang Lối vào Danh mục (bước 1, 2.3 dòng 16, QT-63)"
    - "Người có quyền Tạo thêm dự án theo Bảng 4.15: lưu ở Đang thực hiện, hiện câu Đã thêm và chọn sẵn dòng; ô khách hàng chỉ có đối tác Đang dùng là khách hàng, ô người quản lý chỉ có người dùng đang hoạt động tại công ty; chặn đúng câu khi thiếu mã hoặc tên, trùng mã trong công ty (công ty khác dùng cùng mã được), ngày kết thúc trước ngày bắt đầu, mã có ký tự ngoài danh sách; Hủy hoặc Esc khi đã nhập thì hỏi Ở lại, Vẫn rời đi (bước 2, 3, 3a, 3b, 3c, QT-57 a, 2.3 dòng 15, QT-93 i)"
    - "Người có quyền Sửa sửa dự án với cùng các kiểm của khi thêm, ô trạng thái chỉ xem, mã khóa khi dự án đã có bút toán; người quản lý đã nghỉ hoặc bị khóa vẫn hiện tên kèm nhãn Đã nghỉ và các ô khác vẫn lưu được; dự án Đã đóng chỉ sửa được tên (luồng sửa, kiểm thêm 3, Bảng 4.15 dòng 5, QT-93 g)"
    - "Người có quyền Xóa đóng dự án sau hộp hỏi xác nhận, dùng lại dự án Đã đóng không qua hộp hỏi, xóa dự án chưa được dùng sau hộp hỏi; dự án đã có bút toán thì không xóa, hiện đúng câu 5a; mỗi việc hiện đúng câu báo và chọn sẵn dòng (bước 4, 5, 5a, QT-58 b, QT-93 b, d)"
    - "Người có quyền Tạo thêm hạng mục con vào dự án Đang thực hiện có khách hàng theo Bảng 4.15b: ô Loại chi phí chỉ có hạng mục cấp 2 Đang dùng khác CP-DUAN; tính chất và tài khoản gợi ý lấy từ CP-DUAN, hồ sơ bắt buộc và dấu được trừ lấy từ loại chi phí, chỉ xem; chặn đúng câu khi trùng mã, tên trùng hoặc gần trùng trong dự án, thiếu loại chi phí, loại chi phí Ngừng dùng hoặc Chưa kích hoạt, chọn CP-DUAN hoặc nhóm; dự án Đã đóng hoặc nội bộ không có nút, gọi thẳng bị từ chối đúng câu (luồng hạng mục con bước 1, 1a, 1b, 1c, 1d, 1e, 1f, 1h, QT-38 c, QT-39 d, QT-40 b, QT-57 c)"
    - "Người có quyền Sửa sửa hạng mục con: mã khóa khi đã được dùng; sửa tên giữ loại chi phí đang Ngừng dùng thì lưu được, đổi sang loại chi phí Ngừng dùng khác thì không; người có quyền Xóa ngừng dùng hạng mục con đã được dùng, xóa hạng mục con chưa được dùng, đều sau hộp hỏi; dùng lại chỉ khi dự án Đang thực hiện; hạng mục con có loại chi phí đã ngừng dùng hiện nhãn Loại chi phí đã ngừng dùng (luồng hạng mục con bước 2, 3, 4, 1g, kiểm thêm 7, 8, QT-58 c)"
    - "Ô chọn trên bút toán FIN-13 chỉ có dự án Đang thực hiện có khách hàng của chính công ty ghi sổ, và hạng mục con Đang dùng của dự án đó có loại chi phí Đang dùng; gửi thẳng dự án nội bộ bị từ chối đúng câu 3d; dự án của công ty khác, dự án Đã đóng, hạng mục con không chọn được thì bị từ chối; dùng lại dự án thì chọn lại được; hạng mục chi phí đang là loại chi phí của hạng mục con thì không xóa được (3d, kiểm thêm 1, 2, 7, QT-40 b, c, QT-57 b, QT-58 c, QT-02 a)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Hai bảng của đợt 7 đã có (migration 20261216090700_fin02_projects) nhưng project_sub_items chưa có cột loại chi phí (khóa ngoại tới expense_items): cần migration mới và cập nhật database.md đợt 7."
      - "Chưa có module backend, kiểu và hằng số dùng chung, mã lỗi, API, feature và trang frontend cho dự án, hạng mục con; chưa có mục Dự án ở trang Lối vào Danh mục."
      - "FIN-13 đã lọc dự án Đang thực hiện và hạng mục con Đang dùng (accounting-lookups.service.ts, journal-issue.reference.rules.ts) nhưng chưa loại dự án nội bộ và hạng mục con có loại chi phí không Đang dùng."
      - "Hạng mục chi phí, CP-DUAN nạp sẵn và kiểm xóa hạng mục chi phí thuộc US-06, đang làm ở nhánh feature/TASK-1222, chưa vào develop: /work bắt đầu sau khi US-06 merge hoặc rebase lên nhánh đó."
      - "Biểu đồ mục 18 của sequences.md cũ hơn đặc tả: chưa có loại chi phí, ngừng dùng, xóa, dùng lại hạng mục con; làm theo đặc tả."
      - "Figma vẽ nút Xuất ra Excel trên danh sách dự án và hộp xác nhận khi Dùng lại dự án, đặc tả không có: làm theo đặc tả, đã báo BA ở issue #44."
    last_verified: 2026-12-22
```

## Open questions for PO

None — ready for /plan

Đã báo BA (không chờ trả lời):

1. **(non-blocking) Issue #44 ở finny-tai-lieu-ba: Figma có nút Xuất ra Excel ở danh sách dự án và hộp xác nhận khi Dùng lại dự án, đặc tả không có.**
   Why it matters: QC đối chiếu theo Figma sẽ thấy thiếu nút và hộp hỏi.
   Best guess: làm theo đặc tả, không có nút xuất, Dùng lại làm ngay (giống câu trả lời issue #42).

Hỏi BA (không chờ trả lời):

1. **(non-blocking) Tên bản ghi trong câu MSG-CHUNG-02, 03, 10 của FIN-01 mục 7: "Dự án <mã>" và "Hạng mục <mã>" có đúng không?**
   Why it matters: đặc tả chỉ có mẫu chung, chưa cho tên của dự án và hạng mục con; màn Hạng mục chi phí cũng gọi bản ghi của mình là hạng mục.
   Best guess: dùng "Dự án DA-01", "Hạng mục HM-01"; giữa câu thì viết thường ("Bạn vừa đổi dự án DA-01…"). Đổi ở nhóm `recordName` của `common.json`.

Last synced: 2026-12-29
