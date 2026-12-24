```yaml
user_story:
  id: US-06-hang-muc-chi-phi
  group: fin-02
  title: "Hạng mục chi phí: xem, tìm, xuất, thêm, sửa, xóa, kích hoạt, ngừng dùng, dùng lại"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md mục 4.8, 4.9 (bản fe3109e, 22/12/2026; chữ của TASK-1247 đối chiếu bản fb1f16c, 23/12/2026; TASK-1247 phần 2 đối chiếu bản 4ff10ef, 23/12/2026); QT-02, QT-04, QT-38 đến QT-42, QT-63, QT-85, QT-93; mục 4.2 nhánh 1c"
    sequence: "docs/product/release-0/fin-02/sequences.md#17-hạng-mục-chi-phí-thêm-kích-hoạt-ngừng-dùng"
    database: "docs/product/release-0/fin-02/database.md, đợt 6 (expense_items, expense_item_documents); bảng đã tạo 16/12/2026"
    figma: "FIN-02 383:949 (4.8), 383:965 (4.9)"
  tasky: TASK-1222, TASK-1247
  in_scope: "UC 4.8 cả ba luồng: cây hạng mục, tìm, lọc, Xuất ra Excel (bước 1); thêm (bước 2 đến 6, ngoại lệ 5a đến 5g); sửa (bước 1, 1a, 2c); xóa (bước 2, 2a, 2b, 2c); kiểm thêm 1, 2, 3. UC 4.9 cả hai luồng: kích hoạt (bước 1 đến 3, 2a, 2b), ngừng dùng (bước 1, 1a, 1c), dùng lại (bước 3, 3a, 3b); kiểm thêm 1, 2. Nạp sẵn nhóm CP Chi phí dự án với CP-DUAN và hạng mục LUONG (QT-38 d, e1). Mục Hạng mục chi phí ở trang Lối vào Danh mục. Quy ước 2.3 áp cho biểu mẫu: ô mã chỉ nhận chữ không dấu, chữ số và - _ . (dòng 15), Hủy hoặc Esc khi đã nhập thì hỏi Ở lại, Vẫn rời đi (QT-93 i), hai người sửa cùng lúc thì lệnh sau không lưu (dòng 6). Phần để lại của US-01 cho danh mục này: không ngừng dùng, không xóa tài khoản đang là tài khoản gợi ý của hạng mục chi phí còn Đang dùng (UC 4.2 nhánh 1c). TASK-1247 phần 2 (24/12/2026, đặc tả bản 4ff10ef): câu còn thiếu của hạng mục không được trừ ở 4.9 ngoại lệ 2a và Dùng lại 3a."
  out_of_scope: "Ngừng dùng bước 1b (hộp xác nhận nêu số phiếu chưa ghi sổ): phiếu thuộc FIN-05, chưa làm ở Release 0, bỏ theo quy ước 2 của issue #38, ghi vào Việc để lại. Kiểm thêm của 4.8 cần FIN-05 (chọn hạng mục trên phiếu, điền sẵn hạng mục theo đối tác, nhãn Thiếu tệp, nhãn Không được trừ trên dòng phiếu). Báo cáo ngoại lệ hằng tháng (QT-85, FIN-21): story này chỉ ghi nhật ký đủ để báo cáo đọc sau. Hạng mục con và loại chi phí: story 7. Bố trí tablet, điện thoại."
  depends_on: [US-01-he-thong-tai-khoan, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, FIN-01 US-10-quy-uoc-danh-sach-va-bieu-mau]
  acceptance_criteria:
    - "Trang Hạng mục chi phí hiện cây hai cấp với đủ cột của bước 1, CP-DUAN ở đầu cây có nhãn Cố định và không có nút Sửa, Ngừng dùng, Xóa; mặc định ẩn hạng mục Ngừng dùng; tìm theo mã, tên không phân biệt dấu giữ các cấp trên; lọc theo trạng thái, tính chất chi phí, được trừ; không khớp hoặc không có hạng mục Chưa kích hoạt thì hiện đúng câu trạng thái trống (4.8 bước 1, 4.9 bước 1, kiểm thêm 2 của 4.9, QT-38 d)"
    - "Người có quyền Xuất dữ liệu xuất cây theo bộ lọc ra Excel, tệp có căn cứ pháp lý, điều kiện được trừ và hồ sơ bắt buộc, báo đúng số hạng mục đã xuất; bộ lọc rỗng thì không tạo tệp và hiện câu đổi bộ lọc (4.8 bước 1, QT-63 e)"
    - "Người có quyền Tạo thêm nhóm hoặc hạng mục theo Bảng 4.8a và dòng hồ sơ theo Bảng 4.8b: lưu ở Chưa kích hoạt, hiện câu Đã thêm và chọn sẵn dòng mới; chặn đúng câu khi thiếu trường, trùng mã, tên trùng hoặc gần trùng kể cả hạng mục Ngừng dùng, nhóm cha là hạng mục cấp 2, Trực tiếp dịch vụ thiếu yếu tố chi phí kể cả nhóm cấp 1 (chỉ nhóm CP và CP-DUAN được để trống), Bán hàng hoặc Quản lý dùng 154, 632, Chi phí khác ngoài 811, hai hồ sơ trùng tên, mã có ký tự ngoài danh sách; tài khoản gợi ý chỉ chọn trong tài khoản dùng chung (bước 2 đến 6, 5a đến 5g, kiểm thêm 1, 3, QT-38 a, c, QT-39, QT-40 a, QT-04, QT-41 a, QT-42)"
    - "Người có quyền Sửa sửa hạng mục với cùng các kiểm của khi thêm; hạng mục cấp 2 Đang dùng sửa thành thiếu căn cứ, điều kiện được trừ hoặc mọi hồ sơ bắt buộc thì chặn đúng câu 1a (hạng mục không được trừ chỉ cần căn cứ và lý do); ô Điều kiện được trừ đổi tên thành Lý do không được trừ khi chọn Không; mã khóa khi hạng mục đã được dùng; lệnh sửa CP-DUAN gửi thẳng bị từ chối đúng câu 2c; người khác vừa sửa, vừa xóa, hoặc chính người đó vừa sửa ở thẻ trình duyệt khác thì không lưu và báo đúng câu MSG-CHUNG-02, 10, 03 (Sửa bước 1, 1a, 2c, QT-02, QT-41 b, c, QT-38 d)"
    - "Người có quyền Xóa xóa hạng mục chưa được dùng sau hộp hỏi xác nhận, hồ sơ xóa theo, hiện câu Đã xóa và chọn sẵn nhóm cha; xóa nhóm thì chọn dòng liền dưới, không còn dòng nào dưới thì không chọn; hạng mục đã có trên bút toán, nghiệp vụ mẫu hoặc danh mục khác, nhóm còn hạng mục cấp 2, mục nạp sẵn (CP, CP-DUAN, NS, LUONG) thì không xóa, hiện đúng câu; nhóm CP, NS có câu riêng nêu tên nhóm (Xóa bước 2, 2a, 2b, 2c, QT-93 b, QT-02, QT-38 d, e1, QT-42 b)"
    - "Người có quyền Sửa kích hoạt: nhóm cấp 1 chỉ cần mã, tên, tính chất; hạng mục cấp 2 thiếu điều kiện thì giữ Chưa kích hoạt và câu nêu đúng các mục còn thiếu, nhóm cha chưa Đang dùng thì chặn; trang chi tiết hạng mục hiện ba điều kiện Đã có hoặc Còn thiếu; người chỉ có quyền Tạo không thấy nút Kích hoạt (4.9 bước 1 đến 3, 2a, 2b, kiểm thêm 1, QT-41 b, d, h)"
    - "Người có quyền Xóa ngừng dùng sau hộp hỏi xác nhận và dùng lại không qua hộp hỏi; nhóm còn hạng mục cấp 2 Đang dùng thì không ngừng dùng; dùng lại kiểm lại ba điều kiện và nhóm cha, thiếu thì giữ Ngừng dùng và báo đúng câu; CP-DUAN không ngừng dùng được kể cả gửi thẳng; hạng mục Ngừng dùng và Chưa kích hoạt không có trong ô chọn hạng mục của bút toán FIN-13; sau khi đổi trạng thái, bộ lọc Trạng thái chuyển sang trạng thái mới nếu dòng không còn khớp (QT-93 a, Ngừng dùng bước 1, 1a, 1c, Dùng lại bước 3, 3a, 3b, QT-02 b, QT-63 g, issue #42)"
    - "Nạp sẵn nhóm CP Chi phí dự án với CP-DUAN (Trực tiếp dịch vụ, tài khoản gợi ý 154, Đang dùng) và nhóm NS Chi phí nhân sự (Quản lý, Đang dùng) với LUONG (Quản lý, Đang dùng); nhóm CP, NS và LUONG không sửa mã, không xóa, sửa được tên, thêm được hạng mục khác vào nhóm (issue #41); ngừng dùng hoặc xóa tài khoản đang là tài khoản gợi ý của hạng mục chi phí còn Đang dùng thì chặn đúng câu 1c kèm danh sách hạng mục (QT-38 d, e1, QT-39 d, UC 4.2 nhánh 1c)"
    - "TASK-1247: lệnh gửi thẳng đổi mã hoặc xóa nhóm CP, NS bị từ chối với câu ghi do Finny quản lý, đúng chữ của đặc tả bản fb1f16c, 23/12/2026; chỉ đổi chữ (Sửa, xóa 2c, QT-38 d)"
    - "TASK-1247 phần 2: kích hoạt hoặc dùng lại hạng mục có Được trừ là Không mà thiếu lý do thì câu ghi Còn thiếu lý do không được trừ, ghép dấu phẩy với mục thiếu khác; khối Điều kiện kích hoạt đánh Còn thiếu đúng dòng Lý do không được trừ (4.9 ngoại lệ 2a, Dùng lại 3a, Bảng 4.8a trường 9, QT-41 b)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Hai bảng của đợt 6 đã có (migration 20261216090600_fin02_expense_items); chưa có dòng nạp sẵn nhóm CP, CP-DUAN, nhóm NS, LUONG: cần một migration dữ liệu mới."
      - "Chưa có module backend, kiểu và hằng số dùng chung, mã lỗi, API, feature và trang frontend cho hạng mục chi phí; chưa có mục Hạng mục chi phí ở trang Lối vào Danh mục."
      - "FIN-13 đã đọc hạng mục Đang dùng cho ô chọn trên bút toán (accounting-lookups.service.ts) và biết CP-DUAN, LUONG theo mã (ledger-catalog.rules.ts); story này không đổi phần đó, chỉ kiểm lại."
      - "Kiểm tài khoản đang được danh mục khác dùng (UC 4.2 nhánh 1c) mới có nguồn tiền (account-cash-use.rules.ts); cần thêm hạng mục chi phí."
      - "database.md ghi CP-DUAN không có nhóm cha, khác QT-38 d (thuộc nhóm CP); cập nhật database.md ở /plan."
      - "Figma vẽ danh sách chỉ có bộ lọc Trạng thái, CP-DUAN ở gốc cây, chưa có nhóm CP, NS và LUONG, và có hộp xác nhận khi Dùng lại: làm theo đặc tả và câu trả lời issue #41, #42 (thêm bộ lọc tính chất, được trừ; hiện hai nhóm CP, NS; dùng lại không hỏi)."
      - "TASK-1247: câu 2c của nhóm CP, NS trong locale expense-item còn ghi do hệ thống quản lý."
      - "TASK-1247 phần 2: máy chủ trả chung một giá trị thiếu cho điều kiện được trừ và lý do không được trừ, nên hạng mục không được trừ vẫn báo Còn thiếu điều kiện được trừ."
    last_verified: 2026-12-24
```

## Open questions for PO

None — ready for /plan

Đã trả lời:

1. **(đã trả lời 21/12/2026) Issue #41 ở finny-tai-lieu-ba: hạng mục LUONG nạp sẵn thuộc nhóm cấp 1 nào.**
   Trả lời: nạp thêm nhóm cấp 1 `NS` "Chi phí nhân sự", tính chất Quản lý, Đang dùng; LUONG nằm dưới nhóm này. Nhóm NS như nhóm CP: không sửa mã, không xóa, sửa được tên, thêm được hạng mục khác vào nhóm. Cây hiện đủ hai dòng nhóm CP, NS dù Figma chưa vẽ.
2. **(đã trả lời 21/12/2026) Issue #42 ở finny-tai-lieu-ba: Dùng lại hạng mục chi phí có hỏi xác nhận như Figma không.**
   Trả lời: không hỏi, làm theo đặc tả; áp giống nhau cho mọi danh mục có nút Dùng lại.

Last synced: 2026-12-24
