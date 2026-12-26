# Câu hỏi gửi BA

Áp dụng ở mọi phase (/spec, /plan, /work, /review, /release): có câu hỏi cần BA trả lời thì câu hỏi phải thành **issue** ở repo `anhdt-mindra/finny-tai-lieu-ba`, không chỉ ghi trong `plan.md` hay story. Không ghi câu hỏi mới vào trang artifact câu hỏi BA nữa.

## Bắt buộc: user duyệt trước khi tạo issue

**Không bao giờ tự tạo issue khi chưa được user cho phép.** Mỗi lần có câu hỏi cần hỏi BA:

1. Dừng lại, chưa tạo issue.
2. Trình một bảng, mỗi câu hỏi một dòng. Session con chạy tự động gửi bảng về session điều phối; session chạy độc lập thì trình thẳng cho user:

   | # | Câu hỏi muốn hỏi BA | Bối cảnh (story, UC, quy tắc; đặc tả đang ghi gì, code đang làm gì) | Lý do phải hỏi (vì sao đặc tả chưa đủ để tự quyết, hệ quả nếu đoán sai) | Các lựa chọn và đề xuất |
   |---|---|---|---|---|

3. Chờ user duyệt từng câu. Chỉ tạo issue cho câu được duyệt, đúng nội dung đã duyệt (user sửa câu nào thì tạo theo bản đã sửa). Câu bị từ chối thì không tạo, ghi lại cách xử lý user chọn.
4. Trong lúc chờ, phần việc không phụ thuộc câu hỏi vẫn làm tiếp; phần phụ thuộc thì không đoán.

## Ai tạo issue

- **Session con chạy tự động** (có session điều phối) không gắn repo `finny-tai-lieu-ba` và không tự tạo, comment hay đóng issue. Session điều phối kiểm trùng, tạo issue cho câu đã duyệt theo các bước bên dưới, rồi gửi số issue về session con. Session con ghi số issue vào story và plan, rồi comment `@lyth` trên Tasky.
- Câu trả lời của BA: session điều phối đọc issue và chuyển nguyên văn về session con. Khi session con báo đã làm xong theo trả lời, session điều phối làm bước đóng issue.
- **Session chạy độc lập** có sẵn repo `finny-tai-lieu-ba` thì tự làm các bước bên dưới, sau khi user đã duyệt. Không có repo đó thì đưa nội dung issue cho user.

Các bước bên dưới chỉ áp dụng sau khi user đã duyệt.

- Trước khi tạo, kiểm issue đã có để khỏi trùng: `gh api "repos/anhdt-mindra/finny-tai-lieu-ba/issues?state=all&per_page=100"` rồi lọc theo từ khóa.

- Tạo bằng REST: `gh api repos/anhdt-mindra/finny-tai-lieu-ba/issues -f title=... -f body=... -f 'labels[]=question' -f 'assignees[]=anhdh-ui'` (GraphQL, tức `gh issue create`, bị chặn trên cloud). Mỗi câu hỏi một issue, viết tiếng Việt. Issue nào cũng gán `anhdh-ui`.
- Tiêu đề: `[<mã phân hệ>] <câu hỏi ngắn>`, ví dụ `[FIN-02] Thông báo đổi mức kiểm soát ghi tên người đổi hay chức danh`.
- Thân issue có các mục: **Story và màn hình liên quan** (story, UC, mã khung Figma, quy tắc), **Bối cảnh** (đặc tả đang ghi gì, dev đang làm gì), **Câu hỏi**, **Các lựa chọn** (mỗi lựa chọn kèm hệ quả, và đề xuất của dev nếu có). Ghi đặc tả đối chiếu (bản và ngày).
- Ngay sau khi tạo issue, báo QC trên Tasky: `add_comment` vào task của story đó, mở đầu bằng `@lyth` (chị Trương Hương Ly), gồm câu hỏi tóm tắt một hai câu và link issue. Áp dụng cho mọi loại task, không riêng task bug. Cách viết xem mục "Báo QC khi có issue hỏi BA" ở `tasky.md`. Story chưa có task thì tạo task trước theo `tasky.md`.
- `plan.md`, story (mục `## Open questions for PO`) và báo cáo cho user chỉ ghi số issue kèm một dòng tóm tắt, ví dụ "issue #6 ở finny-tai-lieu-ba: …", không chép lại toàn bộ câu hỏi.
- Đọc câu trả lời bằng `gh api repos/anhdt-mindra/finny-tai-lieu-ba/issues/<số>/comments`, rồi cập nhật story và plan theo câu trả lời.
- Đóng issue khi đã làm xong: BA đã trả lời hết các câu trong issue, và câu trả lời đã được làm xong trong code và test (không chỉ mới ghi vào story hay plan). Trước khi đóng, đối chiếu từng điểm BA nêu với code, rồi comment "Dev đã làm theo trả lời." (điểm nào làm khác thì nêu rõ) và đóng issue (`gh api -X PATCH repos/anhdt-mindra/finny-tai-lieu-ba/issues/<số> -f state=closed`). Còn câu hỏi chưa được trả lời hoặc còn điểm chưa làm thì để mở. Chỉ đóng issue do dev tạo; issue của BA, QC hoặc người khác không đóng.
- Trang artifact cũ ("Câu hỏi BA: FIN-02 Hệ thống tài khoản": https://claude.ai/artifact/LwmFKnDj5HRUaTt6ULjQcV) chỉ còn để đọc câu trả lời Q1 đến Q4. Q5 đến Q9 đã chuyển thành issue #3 đến #7.
