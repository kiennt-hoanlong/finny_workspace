```yaml
user_story:
  id: US-15-quyen-muc-kiem-soat-tai-khoan-dung-chung
  group: fin-02
  title: "Mức kiểm soát lập tay của tài khoản dùng chung chỉ đổi được khi có quyền Đổi chính sách tại Hoàn Long"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-02/uc-4-02-them-sua-va-ngung-dung-tai-khoan.md
    sequence: "docs/product/release-0/fin-02/sequences.md#12-thêm-tài-khoản-con, #13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản"
    rules: "docs/product/release-0/fin-02/rules.md: QT-63 c, f; QT-81 c, f; QT-84 a; mục 2.3 dòng 13 của overview.md"
    figma: "không có khung riêng; dùng lại hộp Thêm tài khoản con và Sửa của US-01"
  tasky: chưa có
  in_scope: "Lỗi C8 (bug của US-01). Luồng thêm mới và luồng sửa của UC 4.2, riêng ô Mức kiểm soát lập tay của tài khoản dùng chung: máy chủ xét quyền Đổi chính sách tại Hoàn Long ở lệnh thêm, lệnh sửa và lần đọc danh sách tài khoản con sẽ được nâng; hộp Thêm và hộp Sửa cho ô ở dạng chỉ xem theo cùng điều kiện. Tài khoản dùng chung chỉ xét quyền ở Hoàn Long, tài khoản riêng chỉ xét ở pháp nhân của nó (phương án A, câu 1). Lần thêm, sửa, xem trước bị từ chối vì thiếu quyền này có một dòng nhật ký Bị từ chối, cho cả hai loại tài khoản. Được nới so với trước: chỉ người có Đổi chính sách tại Hoàn Long mà không có ở pháp nhân đang làm việc, và chỉ với tài khoản dùng chung. Bị siết: người chỉ có Đổi chính sách ở pháp nhân đang làm việc, với tài khoản dùng chung."
  out_of_scope: "Tài khoản riêng của pháp nhân (giữ nguyên). Hai lỗi có sẵn ở phần bỏ Khóa ghi sổ, hoãn. N3: bỏ Khóa ghi sổ với quy chế không hợp lệ chỉ hiện lỗi chung thay vì câu của ô Quy chế; ô này chỉ liệt kê quy chế của pháp nhân đang làm việc nên đứng ở Mindra không bỏ khóa được tài khoản dùng chung (cần quy chế của Hoàn Long). N4: bỏ khóa tài khoản dùng chung mà thiếu quyền Sửa ở Hoàn Long thì hiện sai câu và không ghi nhật ký Bị từ chối (`decideLock` trong `account-writes.service.ts`). Nơi nhận: bản rà soát FIN-02 28/12/2026, mục ngoài Release 0, N3 và N4, do session điều phối giữ (chủ dự án quyết các gói FIN-02 không tạo task Tasky). Lựa chọn chính sách, tham số kiểm soát (UC 4.7). Schema, màn hình, luồng mới."
  depends_on: [US-01-he-thong-tai-khoan]
  acceptance_criteria:
    - "Người chỉ có quyền Đổi chính sách ở Mindra thêm tài khoản con dùng chung với mức khác cấp trên, hoặc đổi mức của tài khoản dùng chung, thì bị từ chối bằng câu 3c nêu Hoàn Long; không lưu, không nâng tài khoản con, không gửi thông báo kiểm soát (QT-63 f, 3c)"
    - "Người có quyền ở cả Hoàn Long và pháp nhân đang làm việc, đứng ở Hoàn Long hay Mindra, vẫn đặt được mức của tài khoản dùng chung; nhật ký và thông báo như trước (QT-63 f, QT-81 f, QT-84 a)"
    - "Người có quyền tại Hoàn Long nhưng không có ở pháp nhân đang làm việc thêm được, đổi được và xem trước được với tài khoản dùng chung; thông báo ghi vai trò đã cho quyền ở Hoàn Long. Vẫn cần quyền Tạo hoặc Sửa ở pháp nhân đang làm việc và pháp nhân đó đang hoạt động (QT-63 f, câu 1)"
    - "Tài khoản riêng của pháp nhân chỉ xét quyền ở pháp nhân đang làm việc, không đổi so với trước (QT-63 f câu đầu)"
    - "Thiếu quyền mà giữ nguyên mức (bằng cấp trên khi thêm, bằng mức cũ khi sửa) thì vẫn lưu được các ô khác (QT-81 c, 3c)"
    - "Lệnh bị từ chối vì 3c không bị hỏi mật khẩu, mật khẩu sai gửi kèm không bị đếm; 3b vẫn xét trước 3c (mục 2.3 dòng 13, 3b)"
    - "Người không đổi được mức của tài khoản dùng chung cũng không đọc được danh sách tài khoản con sẽ được nâng của tài khoản đó (QT-81 c, 3c)"
    - "Mỗi lần thêm, sửa hay xem trước bị từ chối vì 3c có đúng một dòng nhật ký Bị từ chối, cho cả tài khoản dùng chung và riêng; 3b và các lời từ chối khác không thêm dòng này (mục 2.3 dòng 14, sequences.md phần Cách đọc)"
    - "Hộp Thêm và hộp Sửa: ô Mức kiểm soát lập tay ở dạng chỉ xem khi phạm vi là Dùng chung và người dùng không đổi được; đổi phạm vi trong hộp Thêm thì ô đổi theo, mức đã chọn ở Riêng trở về mức cấp trên; điều kiện đọc lại cùng lúc với phiên (3c, Bảng 4.2 dòng 1, 21)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Máy chủ chỉ đọc quyền Đổi chính sách ở pháp nhân đang làm việc cho mọi tài khoản, không phân biệt dùng chung hay riêng"
      - "Lần đọc tài khoản con sẽ được nâng chỉ xét quyền ở pháp nhân đang làm việc"
      - "Phiên trên trình duyệt chỉ có ô quyền của pháp nhân đang làm việc, biểu mẫu không biết quyền tại Hoàn Long"
      - "Hộp Thêm không tính lại ô mức kiểm soát khi đổi phạm vi"
    last_verified: 2026-12-28
```

## Câu đã chốt

1. **Người có quyền Đổi chính sách tại Hoàn Long nhưng không có ở pháp nhân đang làm việc có đổi được mức của tài khoản dùng chung không?** Được: phương án A, đúng chữ QT-63 f. Session điều phối báo chủ dự án chốt ngày 28/12/2026.
2. **Lệnh bị từ chối vì 3c có ghi một dòng nhật ký Bị từ chối không?** Có, cho cả tài khoản riêng. Session điều phối duyệt ngày 28/12/2026, căn cứ `docs/product/release-0/fin-02/sequences.md` dòng 18 và mục 2.3 dòng 14.

## Open questions for PO

3. **(non-blocking) Câu dưới ô chỉ xem hiện là "Chỉ người có quyền Đổi chính sách đổi được" (Bảng 4.2 dòng 21). Với tài khoản dùng chung có cần nêu "tại Hoàn Long" không?**
   Why it matters: Kế toán trưởng chỉ ở Mindra đổi được mức của tài khoản riêng nhưng thấy câu này ở tài khoản dùng chung, dễ hiểu nhầm là mình thiếu quyền Đổi chính sách.
   Best guess: giữ câu của Bảng 4.2, đặc tả chưa có câu khác.

Last synced: 2026-12-28
