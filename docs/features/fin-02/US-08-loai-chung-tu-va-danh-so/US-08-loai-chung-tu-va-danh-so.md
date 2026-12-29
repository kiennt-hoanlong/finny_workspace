```yaml
user_story:
  id: US-08-loai-chung-tu-va-danh-so
  group: fin-02
  title: "Khai báo loại chứng từ, quy định cần đính kèm và quy tắc đánh số chứng từ, số bút toán của từng công ty"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md mục 4.10, 4.17; QT-43 đến QT-46, QT-70 đến QT-76, QT-93 (bản 61eeb22, 21/12/2026; cập nhật theo bản fb1f16c, 23/12/2026; TASK-1247 phần 2 đối chiếu bản 4ff10ef, 23/12/2026)"
    sequence: "docs/product/release-0/fin-02/sequences.md#19-loại-chứng-từ-và-quy-định-đính-kèm, #20-quy-tắc-đánh-số-chứng-từ"
    database: "docs/product/release-0/fin-02/database.md, đợt 8 (voucher_types, voucher_attachment_rules, numbering_rules đã có)"
    figma: "FIN-02 383:981 (4.10, 11 khung), 383:1111 (4.17, 17 khung)"
  tasky: TASK-1224, TASK-1247
  in_scope: "UC 4.10 cả hai luồng: danh sách, lọc theo phân hệ (danh mục phân hệ của FIN-01) và trạng thái, tìm không dấu; thêm, sửa loại chứng từ theo Bảng 4.10a; quy định chung, thêm, sửa, xóa quy định riêng; ngừng dùng, dùng lại, xóa; ngoại lệ 3a đến 3i, 5a, Ngừng dùng 1a, Xóa 2a, 2b; kiểm thêm 2 đến 4. Nạp sẵn Phiếu kế toán (QT-76: PKT, phân hệ FIN-13, mẫu tự thiết kế, 10 năm, dùng trực tiếp để ghi sổ, quy định chung). UC 4.17 cả bốn luồng: danh sách quy tắc của công ty kèm dòng Số bút toán, lọc trạng thái, biểu tượng khóa; Thiết lập (chọn gợi ý Bảng 4.17b, đọc số chứng từ gần nhất, gõ mẫu riêng, số ví dụ tính lại); Đổi từ ngày; Xóa quy tắc; Thiết lập số bút toán; ngoại lệ 1a (câu nhắc khi công ty chưa có bút toán), 2a, 3a, 3b, 5a đến 5h, Đổi từ ngày 3a đến 3c, Xóa 2a; kiểm thêm 4. Thông báo kiểm soát khi đổi thời hạn lưu trữ (Bảng 3.1 dòng 25, QT-84 a). Nhãn Thiếu tệp theo ngày đổi quy định (QT-46 e). TASK-1247 phần 2 (24/12/2026, đặc tả bản 4ff10ef): ô lọc của màn Đánh số chứng từ chuyển theo trạng thái mới của dòng vừa đổi (QT-93 a)."
  out_of_scope: "Cấp số, bộ đếm, đóng và mở lại dãy số khi khóa kỳ, nhãn Thiếu tệp trên chứng từ, số lương nhập bù: đã có ở FIN-13 (kiểm thêm 1 của 4.10, kiểm thêm 1, 2, 3, 5 của 4.17 kiểm cùng FIN-13). Báo cáo ngoại lệ hằng tháng (QT-85): FIN-21 chưa có, story này chỉ ghi nhật ký đủ để báo cáo đọc sau. Mẫu in chứng từ (QT-47). Bố trí tablet, điện thoại."
  depends_on: [US-04-quy-che-va-chinh-sach-ke-toan (quy chế chủ đề Chứng từ cho 3b, thông báo kiểm soát), US-05-khoa-va-mo-lai-ky, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, FIN-13 cấp số chứng từ và số bút toán]
  acceptance_criteria:
    - "Danh sách loại chứng từ đủ cột của bước 1, sắp theo mã, nạp sẵn sáu loại của Bảng 4.10c (PT, PC, HDM, HDB, PCT, PKT); lọc theo phân hệ và trạng thái (mặc định Đang dùng), tìm theo mã, tên không phân biệt dấu, không có dòng khớp thì hiện câu báo; nút hiện theo quyền Tạo, Sửa, Xóa; công ty ngừng hoạt động chỉ xem (bước 1, QT-76 a, kiểm thêm 2)"
    - "Thêm, sửa loại chứng từ theo Bảng 4.10a: chặn đúng câu khi trùng mã, thiếu tên, thiếu thời hạn, giảm thời hạn của loại đã có chứng từ, 5 năm cho loại dùng trực tiếp để ghi sổ, mẫu số gợi ý sai; thêm xong tạo quy định chung Cần đính kèm Có và mở chi tiết; đổi thời hạn thì gửi thông báo kiểm soát; mã khóa khi loại đã được dùng; chi tiết chỉ xem, bấm Sửa mới mở biểu mẫu; sửa gợi ý đánh số thì công ty đã cấp số theo gợi ý cũ giữ gợi ý cũ (bước 2, 3, 3a, 3c, 3d, 3e, 3g, 3h, 3i, QT-43, QT-44, QT-73 a)"
    - "Đổi Mẫu tự thiết kế từ Không sang Có khi còn công ty đang hoạt động chưa có quy chế chủ đề Chứng từ: hộp chọn phương án nêu tên công ty người dùng được xem, công ty khác chỉ ghi số lượng, Esc không đóng; Vẫn lưu hay Khai báo quy chế đều lưu, Khai báo quy chế mở 4.7; Phiếu kế toán khóa ô này, không bao giờ hiện hộp (3b, QT-45, kiểm thêm 3, 4)"
    - "Quy định đính kèm: sửa quy định chung, thêm quy định riêng cho một công ty (trùng thì câu 5a), sửa, xóa quy định riêng có hỏi xác nhận; bật Cần đính kèm chỉ áp cho chứng từ có ngày chứng từ từ ngày bật, tắt thì nhãn Thiếu tệp mất ngay ở mọi chứng từ quy định đó áp dụng (bước 4 đến 6, Xóa bước 3, QT-46)"
    - "Ngừng dùng có hỏi xác nhận, Dùng lại không hỏi, ô lọc chuyển theo trạng thái mới khi dòng vừa đổi không còn khớp (QT-93 a); xóa loại chưa được dùng có hỏi xác nhận và xóa cùng quy định; loại đã được dùng không xóa được; Phiếu kế toán không ngừng dùng, không xóa được, kể cả lệnh gửi thẳng; loại Ngừng dùng không chọn được khi lập chứng từ mới (Ngừng dùng, xóa bước 1, 2, 3f, 1a, 2a, 2b, QT-02, QT-76 d, QT-93)"
    - "Màn hình Đánh số chứng từ của công ty đang chọn: mỗi loại Đang dùng một dòng, dòng Số bút toán ở cuối, trạng thái Đang dùng gợi ý hoặc Đã tự chọn, biểu tượng khóa khi đã cấp số (kể cả gợi ý đã cấp số), lọc trạng thái; công ty chưa có bút toán thì hiện câu nhắc số loại đang dùng gợi ý theo quyền Sửa (bước 1, 1a, 2a, QT-72, QT-73 a)"
    - "Thiết lập quy tắc chưa khóa: chọn một trong ba gợi ý, gõ số chứng từ gần nhất để đọc ra mẫu và đề xuất chu kỳ, số bắt đầu, hoặc gõ mẫu riêng bằng các ô thành phần; số ví dụ tính lại mỗi lần đổi; chặn đúng câu 3a, 5a đến 5h; lưu thì Đã tự chọn, hiện số đầu tiên sẽ cấp, và FIN-13 cấp đúng số theo quy tắc đó; số bút toán chỉ đổi tiền tố, mẫu số, độ dài; quy tắc đầu tiên của một dòng cố định hiệu lực từ 01/01/2027 (bước 2 đến 6, 3a, 3b, 5a đến 5h, Thiết lập số bút toán, QT-70, QT-71, QT-73 h, QT-75)"
    - "Đổi từ ngày ở quy tắc đã khóa: số bắt đầu cố định 1, kiểm xong mới hỏi xác nhận, hộp ghi số đã cấp cuối như Figma, ngày hiệu lực đúng đầu chu kỳ kế tiếp và không trước hôm nay, số đầu tiên không trùng số đã cấp, hỏi xác nhận rồi lưu, quy tắc cũ hết hiệu lực trước ngày đó, hiện cả hai quy tắc; xóa quy tắc chưa dùng có hỏi xác nhận, quy tắc liền trước được bỏ ngày hết hiệu lực hoặc loại về gợi ý mặc định; quy tắc đã dùng không xóa được (Đổi từ ngày bước 1 đến 4, 3a, 3b, 3c, Xóa bước 1, 2, 2a, QT-73, QT-74, kiểm thêm 4)"
    - "TASK-1247 phần 2: ở màn Đánh số chứng từ, Thiết lập, Xóa quy tắc, Đổi từ ngày xong mà dòng không còn khớp ô lọc trạng thái quy tắc thì ô lọc chuyển sang trạng thái mới của dòng và dòng được chọn sẵn; còn khớp thì giữ bộ lọc (QT-93 a)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Ba bảng voucher_types, voucher_attachment_rules, numbering_rules đã có (migration 20261216090800); chưa có service, route, màn hình Loại chứng từ và Đánh số chứng từ, chưa có mục ở trang Danh mục."
      - "Chưa nạp sẵn Phiếu kế toán; voucher_types chưa có cột Phân hệ (BA đã thêm vào Bảng 4.10a, lấy từ danh mục phân hệ FIN-01): cần migration thêm cột và dòng nạp sẵn."
      - "Quy định đính kèm chưa có ngày áp dụng: FIN-13 (ledger-catalog.rules isAttachmentRequired) lấy quy định hiện tại cho chứng từ mọi ngày, nên bật Cần đính kèm đang áp cả chứng từ cũ, sai QT-46 e. Cần lưu ngày bật và FIN-13 đọc theo ngày chứng từ."
      - "FIN-13 cấp số theo gợi ý mặc định mà không tạo dòng numbering_rules SUGGESTED như database.md chốt 16/12/2026, và số bút toán mặc định BT cũng vậy: màn hình phải nhận ra gợi ý đã khóa từ document_number_sequences, journal_number_counters; Đổi từ ngày từ một gợi ý đã khóa cần dòng quy tắc cho giai đoạn trước, nếu không FIN-13 (pickDocumentRule) không cấp số cho ngày trước quy tắc mới. /plan chốt cách ghi."
      - "Mẫu số phải dùng đúng ký hiệu FIN-13 đang đọc ({PREFIX}, {YYYY}, {YY}, {MM}, {SEQ}, journal-numbering.rules.ts); hàm đọc số chứng từ gần nhất và kiểm QT-71 là phần mới."
      - "Báo cáo ngoại lệ (QT-85) chưa có vì FIN-21 chưa có: ghi nhật ký như các story trước."
      - "Figma chưa thấy khung: thêm loại chứng từ, hộp thêm quy định riêng, hộp xóa loại và xóa quy định riêng; 4.17 ngoại lệ 1a, 2a, 5h, Đổi từ ngày 3a, 3b, 3c, Xóa 2a. Làm theo đặc tả; /plan đã rà từng khung, báo ở issue #53 của finny-tai-lieu-ba (phần chưa vẽ và tám chỗ Figma khác đặc tả) và comment Tasky cho QC."
      - "Nhánh tách từ feature/TASK-1221/khoa-mo-lai-ky (có US-04, US-05, chưa merge)."
      - "TASK-1247 phần 2: sau khi lưu, màn Đánh số chứng từ chỉ giữ dòng được chọn, ô lọc không đổi nên dòng vừa đổi trạng thái biến khỏi danh sách."
    last_verified: 2026-12-24
```

## Open questions for PO

None — ready for /plan

Hỏi BA (không chờ trả lời):

1. **(non-blocking) Tên bản ghi trong câu MSG-CHUNG-02, 03, 10 của FIN-01 mục 7: loại chứng từ và quy định đính kèm gọi thế nào?**
   Why it matters: đặc tả chỉ có mẫu chung; quy định đính kèm không có mã riêng nên phải nêu loại chứng từ và pháp nhân.
   Best guess: "Loại chứng từ PC", "Quy định đính kèm của loại chứng từ PC ở Hoàn Long", "Quy định đính kèm dùng chung của loại chứng từ PC"; giữa câu thì viết thường. Đổi ở nhóm `recordName` của `common.json`.

Last synced: 2026-12-29
