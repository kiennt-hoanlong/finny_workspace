```yaml
user_story:
  id: US-23-hai-nguoi-cung-sua-tai-khoan
  group: fin-02
  title: "Hai người cùng sửa một tài khoản: người lưu sau không ghi đè và được báo ai đã đổi, lúc nào"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-02/uc-4-02-them-sua-va-ngung-dung-tai-khoan.md
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, bản 22596f2: FIN-02 mục 2.3 dòng 6 và MSG-CHUNG-02, 03, 10 (nguyên văn 02, 03 do session điều phối chuyển ngày 2026-12-28; session này chưa gắn repo BA nên chưa tự đối chiếu). Bản chép docs/product/release-0/fin-02/overview.md mục 2.3 dòng 6 còn câu cũ"
    sequence: "docs/product/release-0/fin-02/sequences.md#13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản"
    rules: "FIN-02 mục 2.3 dòng 6, dòng 13; QT-08, QT-81 c; issue #7 câu 6 ở finny-tai-lieu-ba"
    figma: "không có khung riêng; câu báo hiện ở Callout sẵn có của hộp Sửa và hộp xác nhận"
  tasky: chưa có
  in_scope: "Việc để lại của US-01 (chủ dự án quyết Làm luôn ngày 28/12/2026, thay quyết định hoãn 17/12/2026). Luồng sửa của UC 4.2: lệnh PATCH so phiên bản lúc mở hộp (updatedAt có sẵn), từ chối bằng MSG-CHUNG-02, 03, xét trước 3b, 3c và trước khi hỏi mật khẩu; hộp Sửa gửi phiên bản lúc mở, kể cả khi đi qua hộp Nâng tài khoản con và hộp mật khẩu. Tài khoản đã bị người khác xóa: MSG-CHUNG-10 ở lệnh Sửa, Ngừng dùng, Dùng lại, Xóa, lệnh Thêm tài khoản con dưới nó (nêu tài khoản cấp trên) và lần đọc tài khoản con sẽ được nâng (đúng mẫu hạng mục chi phí, nghiệp vụ mẫu). Lưu mà không đổi gì thì không ghi, để phiên bản luôn đi cùng một dòng nhật ký."
  out_of_scope: "Ngừng dùng, Dùng lại, Xóa không gửi phiên bản: mục 2.3 dòng 6 nói 'sửa', hai danh mục có trạng thái khác (hạng mục chi phí, nghiệp vụ mẫu) cũng không gửi, và lệnh trạng thái đã có điều kiện riêng (ACCOUNT_STATUS_CHANGED); xem câu 3. Phiên bản của tài khoản cấp trên ở lệnh Thêm (trùng số hiệu đã có E09, E10 của US-01). Đổi schema. Tách account-writes.service.ts thành lệnh thêm và lệnh sửa (việc riêng đã ghi ở plan US-15). Bốn hàm AddAccountForm, EditAccountForm, AddAccountDialog, EditAccountDialog (nhánh feature/FIN-02-C4-C6 đang sửa). Cập nhật bản chép docs/product."
  depends_on: [US-01-he-thong-tai-khoan, US-15-quyen-muc-kiem-soat-tai-khoan-dung-chung, US-16-so-phien-ban-tham-so-va-lua-chon-chinh-sach]
  acceptance_criteria:
    - "Tài khoản đã được người khác lưu kể từ lúc mình mở hộp Sửa thì lệnh sau không lưu gì, không thêm dòng nhật ký, không nâng tài khoản con, không gửi thông báo kiểm soát; hộp hiện MSG-CHUNG-02 nêu số hiệu, họ tên, vai trò, giờ. Đúng cho tài khoản dùng chung và tài khoản riêng của pháp nhân (2.3 dòng 6)"
    - "Chính người đó vừa lưu ở thẻ trình duyệt khác thì hiện MSG-CHUNG-03 (2.3 dòng 6)"
    - "Tài khoản bị đổi vì việc của người khác ở chỗ khác cũng tính là đã đổi và câu báo nêu đúng người, đúng giờ: tài khoản con được nâng mức hoặc bật chiều theo dõi theo cấp trên, tài khoản được ngừng dùng, dùng lại; một lần Lưu ghi nhiều dòng nhật ký vẫn nêu một người, một giờ (2.3 dòng 6, QT-08, QT-81 c)"
    - "Phiên bản cũ bị từ chối trước 3b, 3c và trước khi hỏi mật khẩu: mật khẩu sai gửi kèm không bị đếm, không có dòng Bị từ chối của 3c; 3a (thiếu quy chế làm căn cứ) vẫn báo trước. Hai lệnh cùng phiên bản gửi cùng lúc thì đúng một lệnh lưu (2.3 dòng 6, dòng 13, 3a, 3b, 3c)"
    - "Phiên bản gửi đi là phiên bản lúc mở hộp Sửa, không đổi khi danh sách tự tải lại, khi qua hộp Nâng tài khoản con hay hộp mật khẩu; bị từ chối thì hộp Sửa còn mở, hộp mật khẩu đóng (2.3 dòng 6, issue #5)"
    - "Lệnh sửa không kèm phiên bản bị từ chối, không lưu gì (2.3 dòng 6)"
    - "Tài khoản đã bị người khác xóa thì Sửa, Ngừng dùng, Dùng lại, Xóa hiện MSG-CHUNG-10 nêu số hiệu, người xóa, giờ; Thêm tài khoản con dưới nó hiện cùng câu, nêu tài khoản cấp trên; tài khoản riêng của pháp nhân khác vẫn là không tìm thấy (MSG-CHUNG-10)"
    - "Câu báo với tài khoản dùng chung chỉ nêu vai trò người đổi giữ ở pháp nhân người xem đang làm việc, và chỉ khi giữ đúng một vai trò ở đó; không thì câu không có vai trò. Thay đổi do hệ thống ghi (seed-update) hiện câu chung không nêu người (2.3 dòng 6, quy ước FIN-01 mục 6 dòng 7)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "PATCH /accounts/:id ghi không điều kiện; IUpdateAccountInput chưa có expectedUpdatedAt (accounts.updatedAt đã có và GET đã trả)"
      - "Lệnh sửa luôn chạy update kể cả khi không đổi gì: updatedAt đổi mà không có dòng nhật ký, câu báo sẽ nêu sai người"
      - "Nhật ký của một tài khoản có cả dòng Đổi chính sách (đổi mức, con nâng theo cha) ngoài Sửa, Thêm; companyId của dòng là null với tài khoản dùng chung và là pháp nhân với tài khoản riêng: phải truyền actions và companyId cho StaleRecordService"
      - "checkLevelChange chỉ đọc tài khoản khi lệnh có đổi mức; lệnh bỏ Khóa ghi sổ đi thẳng tới hỏi mật khẩu"
      - "Tài khoản đã xóa: bốn lệnh và control-raise trả 404 chung, chưa đọc dòng Xóa trong nhật ký"
      - "EditAccountForm nhận account từ danh sách đang sống (rows.find), nên danh sách tải lại thì updatedAt trong hộp cũng bị thay; useAccountEditSave chưa giữ bản lúc mở"
      - "Chưa có mã lỗi ACCOUNT_CHANGED, ACCOUNT_CHANGED_BY_YOU, ACCOUNT_REMOVED và câu vi, en"
    last_verified: 2026-12-28
```

## Open questions for PO

Không có câu chặn. Làm theo Best guess và ghi vào mô tả PR. Chưa lập bảng câu hỏi BA: chờ session điều phối quyết có gửi không.

1. **(non-blocking) Nguyên văn MSG-CHUNG-10 cho tài khoản là gì?**
   Why it matters: repo không có nguyên văn của BA (bản chép docs/product chưa có mã câu này).
   Best guess: đúng mẫu các danh mục đang dùng (hạng mục chi phí, nghiệp vụ mẫu, năm tài chính, dòng nối, dòng gắn): "Tài khoản 6417 đã được {họ tên}, {vai trò}, xóa lúc {hh:mm dd/mm/yyyy}. Hãy tải lại trang", kèm biến thể không vai trò.

2. **(non-blocking) Tài khoản dùng chung: người đổi chỉ giữ vai trò ở pháp nhân khác với pháp nhân người xem đang làm việc thì câu nêu vai trò nào?**
   Why it matters: ví dụ của BA ghi "Kế toán trưởng"; Kế toán trưởng Hoàn Long đổi 6417, người ở Mindra nhận câu báo.
   Best guess: theo quy ước đang dùng cho mọi danh mục dùng chung (`describeChangeActor`, `findRolesAt` ở pháp nhân người xem): không giữ vai trò ở đó, hoặc giữ nhiều hơn một, thì câu không có vai trò ("... đã được {họ tên} đổi lúc ..."). Không nêu vai trò ở pháp nhân mà người xem có thể không được xem.

3. **(non-blocking) Ngừng dùng, Dùng lại, Xóa có phải so phiên bản không?**
   Why it matters: người A sửa tên tài khoản, người B đang xem bản cũ bấm Xóa hoặc Ngừng dùng thì lệnh của B vẫn chạy.
   Best guess: không, như hạng mục chi phí và nghiệp vụ mẫu. Đặc tả nói "sửa"; hai lệnh trạng thái đã tự chặn bấm trùng, lệnh xóa không ghi đè dữ liệu của ai. Chỉ thêm MSG-CHUNG-10 khi tài khoản đã bị xóa.

4. **(non-blocking) Tài khoản con đổi theo cấp trên: câu báo nêu người đổi cấp trên có đúng ý không?**
   Why it matters: người mở hộp Sửa của 6417 thấy "6417 đã được A đổi" trong khi A sửa 641. Chính A mở 6417 ở thẻ khác rồi nâng 641 thì nhận MSG-CHUNG-03 cho 6417.
   Best guess: đúng, vì dòng nhật ký của 6417 ghi A (Đổi chính sách, "nâng theo 641") và lịch sử của 6417 hiện như vậy. Thay đổi do lệnh `seed-update` ghi (không có người) hiện câu chung "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang".

5. **(non-blocking) Hộp mật khẩu trên trình duyệt hiện trước khi lệnh được gửi, nên người dùng gõ mật khẩu rồi mới thấy câu báo phiên bản cũ. Có cần báo trước khi hỏi mật khẩu trên màn hình không?**
   Why it matters: máy chủ đã xét phiên bản trước mật khẩu (không đếm lần sai), nhưng người dùng vẫn mất công gõ.
   Best guess: giữ như 3b, 3c hiện nay (cũng báo sau khi gõ mật khẩu). Muốn báo trước thì phải gửi thêm một lệnh dò không kèm mật khẩu, là đổi luồng của mục 2.3 dòng 13 cho cả 3b, 3c: việc riêng.

Last synced: 2026-12-28
