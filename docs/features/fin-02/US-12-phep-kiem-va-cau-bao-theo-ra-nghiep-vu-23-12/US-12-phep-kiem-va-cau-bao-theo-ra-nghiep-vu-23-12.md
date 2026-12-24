```yaml
user_story:
  id: US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12
  group: fin-02
  title: "Cập nhật phép kiểm và câu báo của danh mục kế toán theo rà nghiệp vụ 23/12 (issue #79): phần làm được ngay, không phụ thuộc PR #149, #150"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba issue #79 (23/12/2026), mục Phải sửa code việc 1, 2, 11, 15, 16, 18 (việc 14 chờ issue #88), 21 (ý a, b), 24 (ý a), 25, 26, 27, 28, 29; docs/r0-fin-02.md bản 4ff10ef: mục 4.2 (bước 1, ngoại lệ 1a, 4d, 4d1, Bảng 4.2 trường 1, 17), 4.3 (bước 5, ngoại lệ 5d, Bảng 4.3 trường 2, 4, 5), 4.4 (Khóa bước 4c, Mở lại bước 6), 4.7 (ngoại lệ 5b), 4.8 (5e, Sửa 1a, Xóa 2b), 4.11 (bước 2, 4a, 4a1), 4.15 (3b, Bảng 4.15 trường 4), 4.16 (3b, 3j, Ngừng dùng 3a, Xác nhận 2c), 4.17 (1a); QT-07, QT-09, QT-13 d, QT-15 a, QT-36 a, QT-45 c, QT-48 a, QT-59 g, QT-73 h, QT-76 e, QT-84 f, QT-93 f, j; mục 2.3 dòng 17; Bảng 3.1 dòng 3, 19. Bản chép docs/product/release-0/fin-02 là v1.68, cũ hơn: chỗ khác thì theo repo BA"
    sequence: "docs/product/release-0/fin-02/sequences.md#12-thêm-tài-khoản-con, #2-khóa-kỳ, #3-mở-lại-kỳ, #5-mở-năm-tài-chính, #8-sửa-đổi-người-giữ-quỹ-ngừng-dùng-nguồn-tiền, #9-lựa-chọn-chính-sách-kế-toán (vẽ lại ở /plan theo sơ đồ của bản 4ff10ef)"
    figma: "Chưa xem ở /spec và /plan; /work rà trước khi làm màn hình các khung của 383:829 (4.2), 383:851 (4.3), 383:867 (4.4), 383:927 (4.7), 383:1095 (4.16)"
  tasky: TASK-1263
  in_scope: "Chủ dự án đã duyệt story và cách chia hai PR (24/12/2026); story làm trên nhánh của TASK-1263. Việc 1: thêm tài khoản con dưới tài khoản đã có bút toán qua hộp hỏi 4d. Việc 2: chặn 4d1 khi tài khoản cấp trên đang gắn nguồn tiền. Việc 11: dòng cảnh báo vàng ở hộp khóa kỳ cuối năm, kèm một hàm chỉ đọc số dư cuối năm ở CatalogueUsageService (E8). Việc 15: năm đầu tiên ngắn hơn 15 tháng, ngày gợi ý, thứ tự kiểm và mỗi ô một câu, chữ ô chế độ kế toán, đổi ô Năm. Việc 16: người nhận tin mở lại kỳ. Việc 18: ngừng dùng nguồn tiền còn số dư (cả nguyên tệ và tiền Việt, kiểm lại khi Tổng giám đốc xác nhận), ngừng dùng tài khoản còn số dư theo cả nhánh 1a của 4.2 (E2), hai câu 3b, 3j. Việc 21 ý a, b: dải mã NV001 đến NV103, câu 4a, 4a1. Việc 24 ý a: lời nhắc thiết lập đánh số. Việc 25: dự án đã có bút toán không bỏ trống Khách hàng, câu 3b. Việc 26: hạng mục chi phí. Việc 27: Phiếu chuyển tiền nạp sẵn là mẫu tự thiết kế, migration chỉ đổi khi cột còn mang giá trị nạp sẵn cũ. Việc 28: bốn ô tệp kiểm đuôi và nội dung tệp, chưa quét mã độc (E10). Việc 29: lọc cây tài khoản giữ cấp trên; ô Bắt buộc nguồn tiền chỉ hiện ở nhóm 111, 112; năm có đề nghị sửa ngày phát hành đang chờ thì cả năm không sửa, không xóa được, nút mờ kèm chữ khi di chuột. Tài liệu (E9): README của docs/product/release-0/fin-02 ghi bản chép dừng ở v1.68; vẽ lại các sơ đồ của sequences.md mà story đụng tới."
  out_of_scope: "Việc 14 (điều kiện khóa lựa chọn chính sách, QT-36 a, 4.7 5b): chờ BA trả lời issue #88; sẽ thêm lại vào US-12 khi #88 có trả lời, TC thêm theo append mode. Phần thuộc code FIN-13 (issue #77, người khác làm): số ghi thẳng của tài khoản cấp trên trên sổ và bảng cân đối số phát sinh, bút toán Nháp chọn lại tài khoản (việc 1); sửa, hủy bút toán năm nhập bù (việc 13 ý a); nối số dư sang năm sau (việc 12); tệp và hộp thoại xuất MISA (việc 19, 20); quy tắc ngoại tệ khi gắn chỉ tiêu dòng tiền (việc 22 ý a). Đã có sẵn, không làm lại: việc 12 phần FIN-02, việc 13 ý b, c, việc 24 ý b, c, việc 11 ý b; việc 29 các dòng QT-12 b, Bảng 4.2 trường 1, nút mờ của tham số kiểm soát và của nguồn tiền đang chờ, ô tìm cắt khoảng trắng (đã rà năm màn có ô tìm: tài khoản, hạng mục chi phí, dự án, nghiệp vụ mẫu, loại chứng từ). Chưa có nơi dùng ở Release 0: việc 17 (chưa nối Lark). Liên kết Xem sổ của nguồn tiền: sổ của FIN-13 chưa lọc được theo nguồn tiền, giữ ở Việc để lại. Các phép kiểm nền khác ở mục Việc để lại (sửa, xóa tài khoản đã có bút toán; khóa ô của năm, của nguồn tiền đã có bút toán): không thuộc E2. Phần dữ liệu nạp sẵn và các việc 5, 6, 9, 10, 21 ý c, 22, 23: story US-13. Quét mã độc cho tệp tải lên. 16 dòng chỉ đổi câu chữ: không có code."
  depends_on: [US-01-he-thong-tai-khoan, US-02-nam-tai-chinh-va-ky, US-03-loai-tien-va-nguon-tien, US-04-quy-che-va-chinh-sach-ke-toan, US-05-khoa-va-mo-lai-ky, US-06-hang-muc-chi-phi, US-07-du-an-va-hang-muc-con, US-08-loai-chung-tu-va-danh-so, US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh, FIN-13 CatalogueUsageService]
  acceptance_criteria:
    - "Thêm tài khoản con dưới tài khoản đã có bút toán (Nháp tính, Đã hủy không tính; tài khoản con riêng chỉ xét pháp nhân đó, dùng chung xét mọi pháp nhân): bấm Lưu thì hiện hộp hỏi đúng câu với nút Thêm và Không; Không thì ở lại biểu mẫu, không lưu; Thêm thì kiểm tiếp 4e rồi lưu và hiện câu Đã thêm; từ đó tài khoản cấp trên không chọn được trên bút toán mới; câu chặn cũ không còn; ghi sổ chạy cùng lúc không làm lọt hộp hỏi (QT-09 b, QT-07 a, 4.2 bước 1, 4d, nghiệm thu dòng 19)"
    - "Tài khoản cấp trên đang gắn nguồn tiền Đang dùng hoặc đang chờ Tổng giám đốc xác nhận thì không mở được tài khoản con, kiểm trước 4d; câu nêu mã nguồn tiền, người không có quyền Xem ở pháp nhân của nguồn tiền thấy câu ghi số lượng (QT-09 c, 4.2 4d1, nghiệm thu dòng 20)"
    - "Nguồn tiền chỉ ngừng dùng được khi hết số dư trên sổ, nguồn ngoại tệ phải hết cả nguyên tệ và tiền Việt, đúng câu của từng trường hợp; Tổng giám đốc xác nhận ngừng dùng thì kiểm lại cả hai số dư; câu 3b, 3j theo chữ mới; ghi sổ chạy cùng lúc không làm nguồn tiền ngừng dùng khi còn số dư (QT-59 g, 4.16 3b, 3j, Ngừng dùng 3a, Xác nhận 2c)"
    - "Tài khoản còn số dư ở bất kỳ pháp nhân nào, kể cả số dư theo đối tượng công nợ hoặc số dư nguyên tệ khi số dư tổng bằng 0, thì không ngừng dùng được; câu báo đúng từng trường hợp của nhánh 1a, kèm liên kết Xem sổ; người không có quyền Xem ở pháp nhân còn số dư hoặc không có quyền Xem FIN-13 thấy câu rút gọn, không có số tiền và liên kết; ghi sổ chạy cùng lúc không làm tài khoản ngừng dùng khi còn số dư (QT-10, 4.2 1a)"
    - "Hộp khóa kỳ cuối năm có dòng cảnh báo vàng cho từng tài khoản doanh thu, chi phí, thu nhập khác, chi phí khác, xác định kết quả còn số dư, kể cả tài khoản cấp trên còn số ghi thẳng; nút Khóa kỳ vẫn bấm được; kỳ không phải cuối năm không có dòng này. Tin mở lại kỳ gửi mọi người đang giữ vai Kế toán trưởng của pháp nhân, trừ người mở, không theo ô Kế toán trưởng đứng tên (4.4 Khóa 4c, nghiệm thu dòng 24, 25; QT-84 f, Bảng 3.1 dòng 3, 19, nghiệm thu dòng 6, 11)"
    - "Mở năm tài chính: năm đầu tròn 15 tháng bị chặn bằng câu mới; ngày gợi ý trong hai câu còn lại của 5d đúng cách tính mới; mỗi ô chỉ hiện câu của điều kiện kiểm trước, nhiều ô sai thì mỗi ô một câu; năm bắt đầu trước 01/01/2026 hiện chữ nhập bù ở ô chế độ kế toán; đổi ô Năm của năm sau năm đầu thì ngày bắt đầu giữ, ngày kết thúc đủ 12 tháng. Năm có đề nghị sửa ngày phát hành đang chờ Tổng giám đốc xác nhận thì không sửa, không xóa được, nút Sửa, Xóa mờ và có chữ khi di chuột, người đề nghị rút đề nghị được (QT-13 d, QT-15 a, 4.3 bước 5, 5d, Bảng 4.3 trường 2, 4, 5; QT-93 f)"
    - "Nghiệp vụ mẫu tự thêm được điền sẵn mã từ NV104, mã trong dải NV001 đến NV103 bị chặn đúng câu 4a1, câu trùng mã theo chữ mới. Lời nhắc thiết lập đánh số còn hiện khi còn loại chứng từ đang dùng gợi ý mà quy tắc chưa khóa, kể cả sau nhập bù. Dự án đã có bút toán không bỏ trống Khách hàng được, câu 3b theo chữ mới. Hạng mục không được trừ đang dùng không lưu khi mất căn cứ pháp lý hoặc lý do, đúng câu riêng; câu 5e, Xóa 2b theo chữ mới. Phiếu chuyển tiền nạp sẵn là mẫu tự thiết kế, mở cài đặt không có cảnh báo thiếu quy chế (QT-48 a, 4.11 4a, 4a1; QT-73 h, 4.17 1a; 4.15 3b, Bảng 4.15 trường 4; 4.8 5e, Sửa 1a, Xóa 2b; QT-45 c, QT-76 e)"
    - "Bốn ô tệp của FIN-02 chỉ nhận PDF, JPG, JPEG, PNG: tệp sai đuôi và tệp có nội dung không đúng loại bị từ chối bằng hai câu chung riêng, cả trên màn hình lẫn khi gửi thẳng, không lưu gì vào kho tệp. Lọc cây tài khoản giữ các cấp trên của tài khoản khớp, không xám; ô Bắt buộc nguồn tiền chỉ hiện ở tài khoản thuộc nhóm 111, 112 (2.3 dòng 17; 4.1 bước 4; Bảng 4.2 trường 17)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "FIN-13 đã có CatalogueUsageService (hasLiveEntry, findAccountRemainders, readFundSourceBalances) nhưng chưa module FIN-02 nào gọi: việc 1, 18, 25 làm cả phép kiểm nền lẫn phần đổi của #79. Hàm đòi giữ khóa dòng trước khi hỏi, không dùng được ảnh chụp của giao dịch serializable: cách khóa ghi ở plan."
      - "Thêm tài khoản con chưa kiểm bút toán của tài khoản cấp trên và chưa kiểm nguồn tiền; chưa có hộp hỏi 4d, câu 4d1."
      - "Ngừng dùng nguồn tiền và ngừng dùng tài khoản chưa kiểm số dư trên sổ; câu 3b, 3j còn chữ cũ."
      - "Ghi sổ không giữ khóa trên dòng dự án (chỉ giữ kỳ, tài khoản, nguồn tiền, quy tắc đánh số): phép chặn bỏ trống Khách hàng chỉ nối tiếp được với các dòng bút toán đang được chèn."
      - "Hộp khóa kỳ chưa có dòng cảnh báo tài khoản còn số dư; module journal chưa có hàm đọc số dư cuối năm theo loại tài khoản."
      - "Tin mở lại kỳ đang chọn người nhận theo ô Kế toán trưởng đứng tên; truy vấn người đang giữ vai Kế toán trưởng đã có sẵn cho tin đổi trạng thái pháp nhân."
      - "Năm đầu tiên đang cho tròn 15 tháng; ngày gợi ý năm ngắn tính theo quý của ngày kết thúc; mỗi lần kiểm chỉ trả một câu; ô chế độ kế toán chỉ có chữ Thông tư 99; đổi ô Năm của năm sau năm đầu đang dời cả hai ngày."
      - "Năm có đề nghị sửa ngày phát hành đang chờ: backend chỉ chặn đổi tiếp ngày phát hành, tệp; nút Sửa, Xóa vẫn bấm được."
      - "Mã nghiệp vụ mẫu điền sẵn là số lớn nhất cộng 1 (NV057), chưa có dải dành riêng; lời nhắc đánh số tắt khi pháp nhân có bất kỳ bút toán đã có số nào, kể cả nhập bù."
      - "Dự án chưa chặn bỏ trống Khách hàng; hạng mục không được trừ dùng chung câu ba mục; ba câu báo còn chữ cũ."
      - "PCT nạp sẵn có isCustomForm là false: cần một migration dữ liệu."
      - "Ba route tải tệp của FIN-02 (năm tài chính, quy chế, nguồn tiền) đi chung FileUploadsService, chưa kiểm đuôi và nội dung; frontend chỉ kiểm cỡ tệp. detectDocumentType đã có, nhận cả webp, heic."
      - "Cây tài khoản chỉ giữ cấp trên khi tìm, chưa giữ khi lọc; ô Bắt buộc nguồn tiền hiện ở mọi tài khoản."
    last_verified: 2026-12-24
```

## Open questions for PO

Không còn câu nào chặn phần đang làm. Chủ dự án đã chốt E1, E2, E8, E9, E10 và cách làm M0 (24/12/2026). Câu hỏi cho BA ở finny-tai-lieu-ba: #83 đến #88, #91.

1. **(blocking cho việc 14, đã đưa ra ngoài phạm vi hiện tại) Issue #88: năm chưa bấm Áp dụng cho năm thì sửa ô giá trị ở đâu.**
   Why it matters: việc 14 chưa làm; có trả lời thì thêm lại vào story và thêm TC theo append mode.
   Best guess: cho sửa giá trị đề xuất trước khi bấm Áp dụng cho năm.
2. **(non-blocking) Issue #84: nghiệp vụ mẫu tự thêm đã mang mã trong dải NV057 đến NV103.**
   Why it matters: TC E47 dựa trên giả định này.
   Best guess (đang plan theo): giữ nguyên, chỉ chặn khi thêm mới hoặc đổi mã.
3. **(non-blocking) Issue #87: vế "có mã độc" của MSG-CHUNG-27.**
   Why it matters: phạm vi việc 28.
   Best guess (đang plan theo, E10): kiểm đuôi và nội dung tệp; quét mã độc để lại.
4. **(non-blocking) Issue #91: các ô đặc tả chưa nói, tìm thấy khi lập bảng TC; plan theo giả định ghi ở dòng "Câu hỏi mở" của bảng coverage trong file TC.**
   Why it matters: mỗi giả định gắn với một vài case; BA trả lời khác thì sửa case đó.
   Best guess: (a) dải mã nạp sẵn xét đúng dạng NV cộng ba chữ số, không phân biệt hoa thường; (b) "dự án đã có bút toán" tính như QT-09 a (Nháp tính, Đã hủy không tính); (c) câu 1a khi nhiều pháp nhân cùng còn số dư nêu pháp nhân đang làm việc trước, và liên kết Xem sổ chỉ có khi số dư ở pháp nhân đang làm việc; (d) câu còn số dư của nguồn tiền hiện số tiền cho mọi người có quyền thao tác; (e) dòng cảnh báo khóa kỳ hiện số dư là số dương, xếp theo số hiệu; (f) chữ chế độ kế toán của năm trước 2026 hiện cả ở biểu mẫu và cột danh sách; (g) gửi thẳng ô Bắt buộc nguồn tiền cho tài khoản ngoài nhóm 111, 112 thì backend giữ hành vi cũ.
5. **(non-blocking) Issue #89, #81, #82 của phiên làm TASK-1247 đụng cùng màn hình.**
   Why it matters: #89 (thêm tài khoản con có hỏi mật khẩu không) có thể thêm một hộp vào cùng luồng với hộp 4d; #82 (thứ tự câu khi xác nhận nguồn tiền) đụng cùng chỗ với câu Xác nhận 2c.
   Best guess: hộp 4d đứng trước 4e như sơ đồ; câu 2c xét sau câu người đề nghị bị khóa như app đang làm; có trả lời thì chỉnh thứ tự.

Last synced: 2026-12-24
