```yaml
user_story:
  id: US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach
  group: fin-02
  title: "Hai người cùng sửa tham số kiểm soát, lựa chọn của Tổng giám đốc hoặc lựa chọn chính sách: người lưu sau không ghi đè và được báo ai đã đổi"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-02/uc-4-07-khai-bao-quy-che-va-lua-chon-chinh-sach-ke-toan.md
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, bản BA mới nhất, docs/r0-fin-02.md mục 2.3 dòng 6 và mục câu báo chung MSG-CHUNG-02, 03, 09, 10 (nguyên văn do session điều phối chuyển ngày 2026-12-28; session này chưa gắn repo BA nên chưa tự đối chiếu số commit). Bản chép ở docs/product/release-0/fin-02/overview.md mục 2.3 dòng 6 còn câu cũ, chưa có danh sách bản ghi và mã câu báo"
    sequence: "docs/product/release-0/fin-02/sequences.md#9-lựa-chọn-chính-sách-kế-toán, #10-tham-số-kiểm-soát-và-lựa-chọn-của-tổng-giám-đốc"
    rules: "FIN-02 mục 2.3 dòng 6; QT-82, QT-83, QT-85, QT-88; FIN-21 UC 4.9 1d (MSG-CHUNG-09)"
    figma: "không có khung riêng; câu báo hiện ở Callout sẵn có của ba hộp sửa"
  tasky: chưa có
  in_scope: "Mục 2.3 dòng 6 cho ba loại bản ghi của UC 4.7: tham số kiểm soát (lưu ngay và gửi Tổng giám đốc xác nhận), lựa chọn của Tổng giám đốc, lựa chọn chính sách của năm đã áp dụng. Backend so phiên bản lúc mở, frontend gửi phiên bản lúc mở hộp và hiện MSG-CHUNG-02, 03. Thêm một test e2e cho dòng hồ sơ bắt buộc của hạng mục chi phí (đã có so phiên bản từ US-06)."
  out_of_scope: "Tài khoản, dự án, loại tiền, nguồn tiền, loại chứng từ, quy tắc đánh số, quy chế (session điều phối chia việc khác). Đổi schema. Hộp Khóa kỳ, hộp xác nhận, luồng Hủy, Esc, Back. MSG-CHUNG-10: ba loại bản ghi này không có thao tác xóa. Hai người cùng bấm Áp dụng cho năm (đã có ở US-04, E16). Cập nhật bản chép docs/product."
  depends_on: [US-04-quy-che-va-chinh-sach-ke-toan, US-06-hang-muc-chi-phi]
  acceptance_criteria:
    - "Tham số, lưu ngay: bản ghi đã được người khác lưu kể từ lúc mình mở hộp thì không lưu gì, không thêm dòng nhật ký, không gửi thông báo; hộp hiện MSG-CHUNG-02 nêu tham số, họ tên, vai trò, giờ. Đúng cả khi lúc mở pháp nhân chưa từng đổi tham số đó (2.3 dòng 6, QT-82)"
    - "Chính người đó vừa lưu ở thẻ trình duyệt khác thì hiện MSG-CHUNG-03 (2.3 dòng 6)"
    - "Tham số, gửi Tổng giám đốc xác nhận: phiên bản lúc mở đã cũ thì không tạo đề nghị và hiện cùng câu báo ở hộp gửi; tham số đang có đề nghị chờ thì câu khóa MSG-CHUNG-09 vẫn là câu được hiện (2.3 dòng 6, QT-82 e, FIN-21 4.9 1d)"
    - "Sau khi Tổng giám đốc xác nhận một đề nghị, người mở hộp từ trước đó lưu thì bị từ chối; câu báo nêu người xác nhận và giờ xác nhận (2.3 dòng 6, QT-82 e)"
    - "Lựa chọn của Tổng giám đốc: như tham số lưu ngay, giữa hai Tổng giám đốc của pháp nhân hoặc hai thẻ của một người (2.3 dòng 6, QT-88)"
    - "Lựa chọn chính sách của năm đã áp dụng: như trên, so theo từng lựa chọn; câu báo nêu tên lựa chọn và năm (2.3 dòng 6, UC 4.7 Lựa chọn bước 4, 5)"
    - "Danh sách tự tải lại khi hộp đang mở không làm đổi phiên bản gửi đi: vẫn là phiên bản lúc mở hộp (2.3 dòng 6)"
    - "Lệnh lưu không kèm phiên bản bị từ chối, không lưu gì (2.3 dòng 6)"
    - "Hồ sơ: hai người mở cùng hạng mục chi phí, người thứ nhất chỉ đổi dòng hồ sơ bắt buộc, người thứ hai lưu thì bị từ chối kèm MSG-CHUNG-02 (2.3 dòng 6, UC 4.8)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "PATCH /control-settings/parameters/:key và /ceo-options/:key ghi bằng upsert không điều kiện; GET không trả updatedAt"
      - "Pháp nhân chưa đổi tham số thì không có dòng: phiên bản lúc mở là null, phải so được với 'giờ đã có dòng'"
      - "PolicyWritesService.update ghi updateMany không điều kiện; view của lựa chọn không có updatedAt"
      - "StaleRecordService chỉ đọc dòng nhật ký Update, Create có companyId null; nhật ký của ba loại này là ChangePolicy, có companyId; nhật ký lựa chọn chính sách ghi theo năm, không theo từng lựa chọn"
      - "Hộp sửa lựa chọn chính sách lấy choice từ dữ liệu đang sống của query, nên khi danh sách tải lại thì phiên bản cũng bị thay"
      - "Chưa có mã lỗi, câu báo vi và en cho ba loại bản ghi"
    last_verified: 2026-12-28
```

## Open questions for PO

Không có câu chặn. Ba chỗ dưới đây đặc tả chưa nói rõ; làm theo Best guess và ghi vào mô tả PR. Chưa lập bảng câu hỏi BA: chờ session điều phối quyết có gửi không.

1. **(non-blocking) Sau khi Tổng giám đốc xác nhận đề nghị đổi tham số, MSG-CHUNG-02 nêu ai: người xác nhận hay người gửi đề nghị?**
   Why it matters: giá trị có hiệu lực lúc xác nhận, dòng nhật ký Đổi chính sách và cột người sửa đều ghi người xác nhận; người gửi chỉ có ở bản ghi đề nghị.
   Best guess: nêu người xác nhận và giờ xác nhận, khớp với lịch sử thay đổi của tham số. Chính Tổng giám đốc đó lưu từ hộp mở trước lúc xác nhận thì nhận MSG-CHUNG-03.

2. **(non-blocking) "<Loại bản ghi> <mã>" của ba loại này viết thế nào? Chúng không có mã, và đặc tả không có tên loại cho Lựa chọn của Tổng giám đốc.**
   Why it matters: câu báo phải nêu tên bản ghi.
   Best guess: "Tham số <tên tham số>", "Lựa chọn chính sách <tên lựa chọn> năm <năm>", và đề xuất "Lựa chọn của Tổng giám đốc <tên lựa chọn>" (đúng tên mục trên màn hình). Tên tham số và lựa chọn của Tổng giám đốc lấy tên ngắn đang dùng ở các câu báo khác của màn (ví dụ "Hạn khóa kỳ"); session điều phối đồng ý cách gọi loại bản ghi ngày 28/12/2026.

3. **(non-blocking) "Hồ sơ" ở mục 2.3 dòng 6 là gì?**
   Why it matters: quyết định phạm vi.
   Best guess (cách hiểu của dev, session điều phối đã đồng ý): dòng hồ sơ bắt buộc của hạng mục chi phí, lưu cùng hạng mục nên đã được so phiên bản của hạng mục; chỉ thêm test.

Last synced: 2026-12-28
