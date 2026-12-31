```yaml
user_story:
  id: US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh
  group: fin-02
  title: "Khai báo nghiệp vụ mẫu (nạp sẵn 56 nghiệp vụ) và tài khoản ngầm định dùng chung, riêng từng pháp nhân"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md mục 4.11, 4.12; QT-02, QT-04, QT-48 đến QT-50, QT-63, QT-85, QT-93; mục 2.3 dòng 6, 7, 15, 16; mục 4.2 nhánh 1c, Xóa 3a, QT-10 c (bản fe3109e, 22/12/2026)"
    sequence: "docs/product/release-0/fin-02/sequences.md#21-nghiệp-vụ-mẫu-và-tài-khoản-ngầm-định"
    database: "docs/product/release-0/fin-02/database.md, đợt 9 (sample_entries, sample_entry_lines, default_accounts đã có)"
    figma: "FIN-02 383:997 (4.11, 6 khung Desktop / Light), 383:1013 (4.12, 8 khung Desktop / Light)"
  tasky: TASK-1225
  in_scope: "UC 4.11 cả hai luồng: danh sách, lọc theo loại chứng từ, hạng mục chi phí, trạng thái (mặc định Đang dùng), nạp sẵn hay tự thêm, tìm không dấu theo mã, tên, từ khóa, số hiệu tài khoản Nợ, Có; chi tiết; thêm với mã kế tiếp NVxxx điền sẵn, sửa (kể cả nạp sẵn, kể cả nghiệp vụ Ngừng dùng) theo Bảng 4.11a dòng 1 đến 6 và Bảng 4.11b; ngoại lệ 4a đến 4e; ngừng dùng, dùng lại, xóa, Xóa 2a, 2b. Nạp sẵn 56 nghiệp vụ từ tệp nap-san-nghiep-vu-mau.csv (QT-48 b). UC 4.12 bước 1 đến 3, 5, 6: danh sách, lọc phạm vi, loại chứng từ, vai trò dòng, trạng thái; thêm, sửa (cả dòng Ngừng dùng), ngừng dùng, dùng lại; ngoại lệ 3a, 3b; ghi nhật ký cho báo cáo ngoại lệ (QT-50 e, QT-85). Hai mục Nghiệp vụ mẫu, Tài khoản ngầm định ở trang Lối vào Danh mục (2.3 dòng 16). Quy ước 2.3 áp cho biểu mẫu: ô Mã nghiệp vụ chỉ nhận chữ không dấu, chữ số và - _ . (dòng 15), Hủy hoặc Esc khi đã nhập thì hỏi Ở lại, Vẫn rời đi (QT-93 i), hai người sửa cùng một nghiệp vụ mẫu thì lệnh sau không lưu (dòng 6), danh sách phân trang 50 dòng (dòng 7). Phần để lại của US-01 cho hai danh mục này: không ngừng dùng tài khoản đang gắn ở nghiệp vụ mẫu, tài khoản ngầm định còn Đang dùng (UC 4.2 nhánh 1c, QT-10 c); không xóa tài khoản đã gắn ở hai danh mục này (Xóa 3a)."
  out_of_scope: "UC 4.12 bước 4 và ngoại lệ 4a (điền sẵn tài khoản khi lập chứng từ theo bốn bậc của QT-50 b): Release 0 chưa có phân hệ lập chứng từ nào hỏi tài khoản ngầm định (FIN-13, FIN-03, FIN-04 không dẫn tới 4.12), làm cùng phân hệ đó, ghi vào Việc để lại. Ô Chỉ tiêu lưu chuyển tiền của nghiệp vụ mẫu (Bảng 4.11a dòng 7, cột ở danh sách): bảng nối chưa nạp sẵn, làm ở story 10 (UC 4.19). Gợi ý định khoản từ nghiệp vụ mẫu khi lập bút toán: đã có ở FIN-13, story này chỉ kiểm lại. Báo cáo ngoại lệ hằng tháng: FIN-21 chưa có. Trường nộp thuế của nghiệp vụ mẫu (Release 2). Bố trí tablet, điện thoại."
  depends_on: [US-01-he-thong-tai-khoan, US-06-hang-muc-chi-phi, US-08-loai-chung-tu-va-danh-so, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, FIN-01 US-10-quy-uoc-danh-sach-va-bieu-mau, FIN-13 gợi ý định khoản]
  acceptance_criteria:
    - "Trang Danh mục có mục Nghiệp vụ mẫu và Tài khoản ngầm định theo quyền Xem; danh sách nghiệp vụ mẫu có 56 nghiệp vụ nạp sẵn mang nhãn Nạp sẵn, đủ cột của bước 1 (trừ chỉ tiêu lưu chuyển tiền), sắp theo mã; lọc theo loại chứng từ, hạng mục chi phí, trạng thái (mặc định Đang dùng), nạp sẵn hay tự thêm; tìm không phân biệt dấu theo mã, tên, từ khóa, số hiệu tài khoản Nợ, Có, không khớp thì hiện đúng câu; bấm mã mở chi tiết; nút hiện theo quyền Tạo, Sửa, Xóa; pháp nhân ngừng hoạt động chỉ xem (4.11 bước 1, QT-48 b, QT-63, 2.3 dòng 16)"
    - "Thêm nghiệp vụ mẫu với mã kế tiếp điền sẵn và sửa được, sửa nghiệp vụ kể cả nạp sẵn: ô tài khoản Nợ, Có chỉ có tài khoản dùng chung Đang dùng, ô hạng mục chi phí chỉ có hạng mục Đang dùng, Thêm dòng tự đánh số kế tiếp; ô Mã chỉ xem khi sửa nghiệp vụ nạp sẵn hoặc đã được dùng, lệnh gửi thẳng đổi mã đó bị từ chối; chặn đúng câu khi thiếu tên, trùng số thứ tự dòng, trùng mã, chưa có dòng, dòng thiếu tài khoản, mã có ký tự ngoài danh sách; lưu xong báo đúng câu Đã thêm hoặc Đã lưu, đóng biểu mẫu, chọn sẵn dòng; nghiệp vụ Ngừng dùng sửa xong vẫn Ngừng dùng; người khác vừa sửa thì không lưu (4.11 bước 2 đến 5, 4a đến 4e, QT-04, QT-48 a, QT-49, QT-93 a, g, h, 2.3 dòng 6, 15)"
    - "Ngừng dùng nghiệp vụ mẫu có hộp hỏi xác nhận đúng câu, dùng lại không hỏi, ô lọc trạng thái đổi theo để dòng vừa đổi vẫn hiện; nghiệp vụ Ngừng dùng không còn hiện trong gợi ý định khoản khi lập bút toán ở FIN-13, dùng lại thì hiện lại (4.11 luồng ngừng dùng bước 1, QT-02 b, QT-93 a, d)"
    - "Xóa nghiệp vụ tự thêm chưa được dùng sau hộp hỏi xác nhận, hiện câu Đã xóa và chọn dòng liền trên; nghiệp vụ nạp sẵn không xóa được (2a); nghiệp vụ tự thêm đã có bút toán hoặc dòng nối lưu chuyển tiền dùng không xóa được (2b); lệnh gửi thẳng cũng bị từ chối đúng câu (4.11 luồng xóa bước 2, Xóa 2a, 2b, QT-02 a, QT-48 b, c, QT-93 b)"
    - "Danh sách tài khoản ngầm định đủ cột của bước 1, dòng riêng của pháp nhân đang chọn ở trên rồi đến dòng dùng chung, mỗi nhóm sắp theo loại chứng từ, vai trò dòng; lọc phạm vi, loại chứng từ, vai trò dòng, trạng thái (mặc định Đang dùng); dòng Ngừng dùng có nhãn và nút Dùng lại; không khớp thì hiện đúng câu; không thấy dòng riêng của pháp nhân khác (4.12 bước 1, QT-01)"
    - "Thêm, sửa tài khoản ngầm định theo Bảng 4.12: phạm vi mặc định Dùng chung cả nhóm, chọn Riêng thì ô Pháp nhân hiện ra, cố định theo pháp nhân đang chọn; loại nghiệp vụ 8 giá trị, vai trò dòng 11 giá trị; dòng dùng chung chỉ chọn tài khoản dùng chung, dòng riêng chọn thêm tài khoản riêng của pháp nhân đó, kể cả lệnh gửi thẳng; thiếu vai trò dòng, bên, tài khoản thì câu báo nêu tên trường; trùng cả pháp nhân, loại chứng từ, loại nghiệp vụ, vai trò dòng (để trống cũng tính là trùng) thì chặn đúng câu 3a, kể cả khi hai người lưu cùng lúc; sửa dòng Ngừng dùng xong vẫn Ngừng dùng; lưu xong báo đúng câu (4.12 bước 2, 3, 6, 3a, 3b, QT-04, QT-50 a, QT-93 a)"
    - "Ngừng dùng tài khoản ngầm định có hộp hỏi xác nhận đúng câu, dùng lại không hỏi, không có nút Xóa và lệnh xóa gửi thẳng không có; mỗi lần thêm, sửa, ngừng dùng, dùng lại được ghi nhật ký kèm giá trị trước và sau, đủ để báo cáo ngoại lệ đọc sau (4.12 bước 3, 5, QT-02, QT-50 e, QT-85 a, QT-93 d)"
    - "Ngừng dùng tài khoản đang gắn ở nghiệp vụ mẫu hoặc tài khoản ngầm định còn Đang dùng (tài khoản dùng chung xét ở mọi pháp nhân) thì bị chặn, câu báo kèm danh sách mục, dòng riêng của pháp nhân người xem không có quyền Xem chỉ ghi số lượng; mục đã Ngừng dùng không chặn; xóa tài khoản đã gắn ở hai danh mục này, kể cả mục Ngừng dùng, thì hiện câu đã được dùng (4.2 nhánh 1c, Xóa 3a, QT-02 a, QT-10 c)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Ba bảng sample_entries, sample_entry_lines, default_accounts đã có (migration 20261216090900, unique của default_accounts đã coi NULL là trùng); chưa có module backend, kiểu và hằng số dùng chung, mã lỗi, API, feature và trang frontend cho hai danh mục, chưa có hai mục ở trang Lối vào Danh mục."
      - "Chưa nạp sẵn 56 nghiệp vụ: tệp finny_be/prisma/seed-data/nap-san-nghiep-vu-mau.csv có sẵn (56 nghiệp vụ, 87 dòng định khoản, mọi tài khoản đều có trong hệ thống tài khoản nạp sẵn, loại chứng từ chỉ Phiếu kế toán hoặc trống, không có hạng mục chi phí và diễn giải chung), cần migration dữ liệu như tài khoản. Tệp chưa có trong tep-nap-san của repo BA, dùng bản trong repo; dòng Phiếu kế toán cần loại chứng từ PKT nạp sẵn của US-08."
      - "FIN-13 đã đọc nghiệp vụ mẫu Đang dùng để gợi ý định khoản (posting-suggestions.service.ts) và ghi templateId trên bút toán; story này không đổi phần đó, chỉ kiểm lại sau khi ngừng dùng, dùng lại."
      - "Kiểm tài khoản đang được danh mục khác dùng (UC 4.2 nhánh 1c) đã có cho nguồn tiền (account-cash-use.rules.ts) và hạng mục chi phí (account-expense-use.rules.ts ở nhánh US-06); cần thêm nghiệp vụ mẫu và tài khoản ngầm định. Xóa tài khoản đã có khóa ngoại Restrict trả câu 3a."
      - "Loại chứng từ (US-08) và hạng mục chi phí (US-06) đã tính nghiệp vụ mẫu, tài khoản ngầm định vào việc Đã dùng khi xóa; không phải làm thêm."
      - "Báo cáo ngoại lệ (QT-85) chưa có vì FIN-21 chưa có: ghi nhật ký như các story trước."
      - "Figma: mỗi danh mục chỉ vẽ biểu mẫu thêm, dữ liệu chưa hợp lệ, ngừng dùng, dùng lại, xóa bị chặn (4.11), sửa, phạm vi Riêng (4.12). Chưa thấy khung chi tiết và sửa nghiệp vụ mẫu, hộp xác nhận xóa, trạng thái không có dòng khớp, 4.12 ngoại lệ 3a; thanh lọc của 4.11 chỉ thấy ô tìm, Loại chứng từ, Nguồn. Kết nối Figma mất giữa phiên nên chưa xem được ảnh từng khung: /plan rà từng khung, phần Figma thiếu hoặc khác đặc tả gom vào một issue ở finny-tai-lieu-ba và comment Tasky cho QC."
      - "Nhánh feature/TASK-1225/nghiep-vu-mau-tai-khoan-ngam-dinh tách từ feature/TASK-1224/loai-chung-tu-danh-so (có US-04, US-05, chưa merge). Trước /work cần có trên nhánh: code US-08 (loại chứng từ, PKT nạp sẵn; đang chưa commit ở worktree task-1224) và US-06 (hạng mục chi phí, nhánh feature/TASK-1222/hang-muc-chi-phi tách từ develop), vì ô chọn Loại chứng từ, Hạng mục chi phí và migration nạp sẵn đọc hai danh mục đó."
    last_verified: 2026-12-22
```

## Open questions for PO

Không có câu nào chặn việc làm. BA đã trả lời cả năm issue ở finny-tai-lieu-ba (22/12/2026):

- Issue #55: các phần Figma chưa vẽ hoặc khác đặc tả ở 4.11, 4.12: làm theo đặc tả, dùng chữ "pháp nhân".
- Issue #56: biểu mẫu nghiệp vụ mẫu có cho xóa một dòng định khoản không Trả lời: có, không hỏi xác nhận, giữ số thứ tự.
- Issue #57: câu báo tài khoản ngầm định ghi gì khi dòng để trống loại chứng từ Trả lời: "Mọi loại chứng từ".
- Issue #58: dùng lại mục đang trỏ tới tài khoản đã Ngừng dùng thì cho hay chặn Trả lời: cho, không kiểm tài khoản.
- Issue #59: ô Mã nghiệp vụ có khóa khi sửa nghiệp vụ đã có không Trả lời: khóa khi nghiệp vụ nạp sẵn hoặc đã được dùng; gửi thẳng thì câu QT-93 h.

Last synced: 2026-12-23

1. **(non-blocking, 29/12/2026, chưa tạo issue) Câu báo dữ liệu vừa được người khác đổi gọi một dòng tài khoản ngầm định là gì.**
    Why it matters: tên này đứng đầu câu MSG-CHUNG-02, MSG-CHUNG-10 và giữa câu MSG-CHUNG-03; FIN-01 mục 6 dòng 7 không nêu cách gọi từng danh mục.
    Best guess: "Tài khoản ngầm định của PC, dòng Tiền"; dòng để trống loại chứng từ thì "Tài khoản ngầm định dòng Tiền" (issue #57 dùng "Mọi loại chứng từ" ở câu khác, nhờ BA chọn). Dev làm theo cách này; chữ nằm ở một nhóm `recordName` của `common.json`.
2. **(non-blocking, 29/12/2026, chưa tạo issue) Dòng tài khoản ngầm định dùng chung vừa được người khác chuyển sang riêng một pháp nhân khác thì người đang mở dòng đó nhận câu gì khi Lưu hoặc Ngừng dùng.**
    Why it matters: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, mục 6 dòng 7 nói bản ghi bị người khác đổi thì hiện MSG-CHUNG-02, nêu bản ghi và người đổi; nhưng dòng đó nay thuộc pháp nhân mà người đang mở có thể không được xem.
    Best guess: báo không tìm thấy, không nêu ai đã chuyển và chuyển đi đâu. Dev làm theo cách này (TC-09 E39).
