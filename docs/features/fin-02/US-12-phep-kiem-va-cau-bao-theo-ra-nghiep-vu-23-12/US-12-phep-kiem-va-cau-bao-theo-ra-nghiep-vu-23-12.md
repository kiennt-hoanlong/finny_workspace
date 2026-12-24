```yaml
user_story:
  id: US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12
  group: fin-02
  title: "Cập nhật phép kiểm và câu báo của danh mục kế toán theo rà nghiệp vụ 23/12 (issue #79): phần làm được ngay, không phụ thuộc PR #149, #150"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba issue #79 (23/12/2026), mục Phải sửa code việc 1, 2, 11, 14, 15, 16, 18, 21 (ý a, b), 24 (ý a), 25, 26, 27, 28, 29; docs/r0-fin-02.md bản 4ff10ef: mục 4.2 (bước 1, ngoại lệ 1a, 4d, 4d1, Bảng 4.2 trường 1, 17), 4.3 (bước 5, ngoại lệ 5d, Bảng 4.3 trường 2, 4, 5), 4.4 (Khóa bước 4c, Mở lại bước 6), 4.7 (ngoại lệ 5b), 4.8 (5e, Sửa 1a, Xóa 2b), 4.11 (bước 2, 4a, 4a1), 4.15 (3b, Bảng 4.15 trường 4), 4.16 (3b, 3j, Ngừng dùng 3a, Xác nhận 2c), 4.17 (1a); QT-07, QT-09, QT-13 d, QT-15 a, QT-36 a, QT-45 c, QT-48 a, QT-59 g, QT-73 h, QT-76 e, QT-84 f, QT-93 f, j; mục 2.3 dòng 17; Bảng 3.1 dòng 3, 19. Bản chép docs/product/release-0/fin-02 là v1.68, cũ hơn: chỗ khác thì theo repo BA"
    sequence: "docs/product/release-0/fin-02/sequences.md#12-thêm-tài-khoản-con, #2-khóa-kỳ, #3-mở-lại-kỳ, #5-mở-năm-tài-chính, #8-sửa-đổi-người-giữ-quỹ-ngừng-dùng-nguồn-tiền, #9-lựa-chọn-chính-sách-kế-toán (vẽ lại ở /plan theo sơ đồ của bản 4ff10ef)"
    figma: "Chưa xem ở /spec; /plan rà khung của 383:829 (4.2), 383:851 (4.3), 383:867 (4.4), 383:927 (4.7), 383:1095 (4.16)"
  tasky: TASK-1263
  in_scope: "Đề xuất, chờ chủ dự án duyệt cách chia (báo cáo mục C, E1). Việc 1: thêm tài khoản con dưới tài khoản đã có bút toán qua hộp hỏi 4d (phần màn hình và phép kiểm của FIN-02). Việc 2: chặn 4d1 khi tài khoản cấp trên đang gắn nguồn tiền. Việc 11: dòng cảnh báo vàng ở hộp khóa kỳ cuối năm. Việc 14: điều kiện khóa lựa chọn chính sách. Việc 15: năm đầu tiên ngắn hơn 15 tháng, ngày gợi ý, thứ tự kiểm, chữ ô chế độ kế toán, đổi ô Năm. Việc 16: người nhận tin mở lại kỳ. Việc 18: ngừng dùng nguồn tiền và tài khoản ngoại tệ, hai câu 3b, 3j. Việc 21 ý a, b: dải mã NV001 đến NV103, câu 4a, 4a1. Việc 24 ý a: lời nhắc thiết lập đánh số. Việc 25: dự án. Việc 26: hạng mục chi phí. Việc 27: Phiếu chuyển tiền nạp sẵn là mẫu tự thiết kế. Việc 28: câu báo bốn ô tệp. Việc 29: lọc cây tài khoản giữ cấp trên, ô Bắt buộc nguồn tiền chỉ hiện ở nhóm 111, 112, ô tìm cắt khoảng trắng ở các màn còn thiếu."
  out_of_scope: "Phần thuộc code FIN-13 (issue #77, người khác làm): số ghi thẳng của tài khoản cấp trên trên sổ và bảng cân đối số phát sinh, bút toán Nháp chọn lại tài khoản (việc 1); sửa, hủy bút toán năm nhập bù (việc 13 ý a); nối số dư sang năm sau (việc 12); tệp và hộp thoại xuất MISA (việc 19, 20); quy tắc ngoại tệ khi gắn chỉ tiêu dòng tiền (việc 22 ý a). Đã có sẵn, không làm lại: việc 12 phần FIN-02, việc 13 ý b, c, việc 24 ý b, c, việc 11 ý b, việc 29 dòng QT-12 b, Bảng 4.2 trường 1, tham số đang chờ xác nhận. Chưa có nơi dùng ở Release 0: việc 17 (chưa nối Lark). Phần dữ liệu nạp sẵn và các việc 5, 6, 9, 10, 21 ý c, 22, 23: story US-13. 16 dòng chỉ đổi câu chữ: không có code."
  depends_on: [US-01-he-thong-tai-khoan, US-02-nam-tai-chinh-va-ky, US-03-loai-tien-va-nguon-tien, US-04-quy-che-va-chinh-sach-ke-toan, US-05-khoa-va-mo-lai-ky, US-06-hang-muc-chi-phi, US-07-du-an-va-hang-muc-con, US-08-loai-chung-tu-va-danh-so, US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh, FIN-13 CatalogueUsageService]
  acceptance_criteria:
    - "Thêm tài khoản con dưới tài khoản đã có bút toán (Nháp tính, Đã hủy không tính; tài khoản con riêng chỉ xét pháp nhân đó, dùng chung xét mọi pháp nhân): bấm Lưu thì hiện hộp hỏi đúng câu với nút Thêm và Không; Không thì ở lại biểu mẫu, không lưu; Thêm thì kiểm tiếp 4e rồi lưu và hiện câu Đã thêm; từ đó tài khoản cấp trên không chọn được trên bút toán mới; câu chặn cũ không còn (QT-09 b, QT-07 a, 4.2 bước 1, 4d, nghiệm thu dòng 19)"
    - "Tài khoản cấp trên đang gắn nguồn tiền Đang dùng hoặc đang chờ Tổng giám đốc xác nhận thì không mở được tài khoản con, kiểm trước 4d; câu nêu mã nguồn tiền, người không có quyền Xem ở pháp nhân của nguồn tiền thấy câu ghi số lượng (QT-09 c, 4.2 4d1, nghiệm thu dòng 20)"
    - "Nguồn tiền ngoại tệ chỉ ngừng dùng được khi hết cả số dư nguyên tệ và tiền Việt, kiểm lại khi Tổng giám đốc xác nhận; tài khoản có số dư tổng bằng 0 mà còn nguyên tệ thì không ngừng dùng được, đúng câu; câu 3b, 3j của nguồn tiền theo chữ mới (QT-59 g, 4.16 3b, 3j, Ngừng dùng 3a, Xác nhận 2c, 4.2 1a)"
    - "Hộp khóa kỳ cuối năm có dòng cảnh báo vàng cho từng tài khoản doanh thu, chi phí, thu nhập khác, chi phí khác, xác định kết quả còn số dư, kể cả tài khoản cấp trên còn số ghi thẳng; nút Khóa kỳ vẫn bấm được; kỳ không phải cuối năm không có dòng này. Tin mở lại kỳ gửi mọi người đang giữ vai Kế toán trưởng của pháp nhân, trừ người mở (4.4 Khóa 4c, nghiệm thu dòng 24, 25; QT-84 f, Bảng 3.1 dòng 3, 19, nghiệm thu dòng 6, 11)"
    - "Mở năm tài chính: năm đầu tròn 15 tháng bị chặn bằng câu mới; ngày gợi ý trong hai câu còn lại của 5d đúng cách tính mới; mỗi ô chỉ hiện câu của điều kiện kiểm trước, nhiều ô sai thì mỗi ô một câu; năm bắt đầu trước 01/01/2026 hiện chữ nhập bù ở ô chế độ kế toán; đổi ô Năm của năm sau năm đầu thì ngày bắt đầu giữ, ngày kết thúc đủ 12 tháng (QT-13 d, QT-15 a, 4.3 bước 5, 5d, Bảng 4.3 trường 2, 4, 5)"
    - "Lựa chọn chính sách của một năm chỉ khóa khi năm đã bấm Áp dụng cho năm và đã có bút toán ghi sổ; khóa rồi thì hiện đúng câu 5b, lệnh gửi thẳng cũng bị từ chối (QT-36 a, 4.7 5b)"
    - "Nghiệp vụ mẫu tự thêm được điền sẵn mã từ NV104, mã trong dải NV001 đến NV103 bị chặn đúng câu 4a1, câu trùng mã theo chữ mới. Lời nhắc thiết lập đánh số còn hiện khi còn loại chứng từ đang dùng gợi ý mà quy tắc chưa khóa, kể cả sau nhập bù. Dự án đã có bút toán không bỏ trống Khách hàng được, câu 3b theo chữ mới. Hạng mục không được trừ đang dùng không lưu khi mất căn cứ pháp lý hoặc lý do; câu 5e, Xóa 2b theo chữ mới. Phiếu chuyển tiền nạp sẵn là mẫu tự thiết kế, mở cài đặt không có cảnh báo thiếu quy chế (QT-48 a, 4.11 4a, 4a1; QT-73 h, 4.17 1a; 4.15 3b; 4.8 5e, Sửa 1a, Xóa 2b; QT-45 c, QT-76 e)"
    - "Bốn ô tệp của FIN-02 báo riêng tệp sai đuôi và tệp không hợp lệ đúng câu chung. Lọc cây tài khoản giữ các cấp trên của tài khoản khớp, không xám; ô Bắt buộc nguồn tiền chỉ hiện ở tài khoản thuộc nhóm 111, 112; ô tìm cắt khoảng trắng đầu cuối, để trống thì hiện lại danh sách theo bộ lọc (2.3 dòng 17; 4.1 bước 4; Bảng 4.2 trường 17; QT-93 j)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "FIN-13 đã có CatalogueUsageService (hasLiveEntry, yearHasPostedEntry, findAccountRemainders, readFundSourceBalances) nhưng chưa module FIN-02 nào gọi: các phép kiểm nền ở mục Việc để lại (chờ bút toán và sổ cái) chưa có, nên việc 1, 14, 18, 25 phải làm cả phép kiểm nền lẫn phần đổi của #79."
      - "Thêm tài khoản con chưa kiểm bút toán của tài khoản cấp trên và chưa kiểm nguồn tiền; chưa có hộp hỏi 4d, câu 4d1."
      - "Ngừng dùng nguồn tiền và ngừng dùng tài khoản chưa kiểm số dư trên sổ; câu 3b, 3j còn chữ cũ."
      - "Hộp khóa kỳ chưa có dòng cảnh báo tài khoản còn số dư; module journal chưa có hàm đọc số dư cuối năm theo loại tài khoản (cần thêm một hàm đọc cho FIN-02)."
      - "Tin mở lại kỳ đang chọn người nhận theo ô Kế toán trưởng đứng tên."
      - "Năm đầu tiên đang cho tròn 15 tháng; ngày gợi ý năm ngắn tính theo quý của ngày kết thúc; mỗi lần kiểm chỉ trả một câu; ô chế độ kế toán chỉ có chữ Thông tư 99; đổi ô Năm của năm sau năm đầu đang dời cả hai ngày."
      - "Lựa chọn chính sách chưa bao giờ khóa (isLocked luôn false); nút Áp dụng cho năm lưu giá trị đề xuất, chưa có cách sửa giá trị trước khi áp dụng."
      - "Mã nghiệp vụ mẫu điền sẵn là số lớn nhất cộng 1 (NV057), chưa có dải dành riêng; lời nhắc đánh số tắt khi pháp nhân có bất kỳ bút toán đã có số nào, kể cả nhập bù."
      - "Dự án chưa chặn bỏ trống Khách hàng; hạng mục chi phí chưa có câu cho hạng mục không được trừ; ba câu báo còn chữ cũ."
      - "PCT nạp sẵn có isCustomForm là false: cần một migration dữ liệu."
      - "Ô tệp chưa kiểm đuôi và nội dung tệp ở cả frontend lẫn backend; Finny chưa có bộ quét mã độc."
      - "Cây tài khoản chỉ giữ cấp trên khi tìm, chưa giữ khi lọc; ô Bắt buộc nguồn tiền hiện ở mọi tài khoản."
    last_verified: 2026-12-24
```

## Open questions for PO

Câu hỏi cho BA chưa tạo issue (chủ dự án chưa duyệt). Bản nháp nằm ở [cau-hoi-ba-1263.md](cau-hoi-ba-1263.md); số câu dưới đây theo tệp đó. Quyết định của chủ dự án nằm ở mục E của báo cáo [bao-cao-spec-1263.md](bao-cao-spec-1263.md).

1. **(blocking) Chủ dự án chốt cách chia story và PR của TASK-1263 (E1) và phạm vi các phép kiểm nền chờ FIN-13 (E2).**
   Why it matters: story này là đề xuất tách phần làm được ngay; nếu giữ một PR thì story này và US-13 gộp lại. Việc 1, 14, 18, 25 không làm được nếu không làm phép kiểm nền.
   Best guess: hai PR; làm phép kiểm nền cho đúng bốn việc đó.
2. **(blocking cho việc 14) Câu BA-6: năm chưa bấm Áp dụng cho năm thì sửa ô giá trị ở đâu.**
   Why it matters: hiện chỉ sửa được từng lựa chọn sau khi áp dụng; theo điều kiện khóa mới, năm nhập bù bấm Áp dụng cho năm là khóa ngay với giá trị đề xuất.
   Best guess: cho sửa giá trị đề xuất trên màn hình trước khi bấm Áp dụng cho năm.
3. **(non-blocking) Câu BA-2: nghiệp vụ mẫu tự thêm đã mang mã trong dải NV057 đến NV103.**
   Why it matters: quyết định có phải đổi dữ liệu đã có hay không.
   Best guess: giữ nguyên, chỉ chặn khi thêm mới hoặc đổi mã.
4. **(non-blocking) Câu BA-5: vế "có mã độc" của MSG-CHUNG-27 khi Finny chưa có bộ quét mã độc (cùng E10).**
   Why it matters: phạm vi của việc 28.
   Best guess: làm kiểm đuôi và kiểm nội dung tệp theo chữ ký tệp; quét mã độc để lại.
5. **(non-blocking) Chủ dự án chốt ai viết hàm đọc số dư cuối năm ở module journal cho việc 11 (E8).**
   Why it matters: hàm nằm trong thư mục code FIN-13.
   Best guess: TASK-1263 thêm một hàm chỉ đọc vào CatalogueUsageService, báo cho người làm #77.

Last synced: 2026-12-24
