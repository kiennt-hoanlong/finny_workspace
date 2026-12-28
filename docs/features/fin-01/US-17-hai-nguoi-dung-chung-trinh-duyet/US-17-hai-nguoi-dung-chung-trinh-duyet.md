```yaml
user_story:
  id: US-17-hai-nguoi-dung-chung-trinh-duyet
  group: fin-01
  title: "Hai người dùng chung một trình duyệt: thẻ còn mở của người trước không đọc và không ghi được dưới tên người đăng nhập sau"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, nhánh main, docs/r0-fin-01.md bản 5f69317 (25/12/2026, chưa đổi tới 22596f2): mục 4.1 luồng đăng xuất (dòng 686 đến 690) và ngoại lệ 6a (706); QT-07 (204); QT-08 d, e (205); mục 4.3 ngoại lệ 3b (836); mục 6 dòng 19 c, g. Đặc tả chưa có dòng nào cho ca một người khác đăng nhập trên cùng trình duyệt: xem câu 1 và 2"
    sequence: "docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập (nhánh 6a và nhánh 3b; nhánh mới 'thẻ của người khác' vẽ ở plan.md, đưa vào biểu đồ 2 khi /work), #4-chuyển-pháp-nhân-làm-việc"
    rules: "FIN-01 QT-07 b, f; QT-08 d, e; UC 4.1 luồng đăng xuất bước 2 và ngoại lệ 6a; UC 4.3 3b"
    figma: "382:706 (màn hình đăng nhập); màn che dùng khung báo và nút đã có, không có khung mới"
  tasky: TASK-1339
  in_scope: "Lỗi có từ trước US-13: các thẻ của một trình duyệt dùng chung cookie phiên, nên sau khi A đăng xuất và B đăng nhập ở thẻ khác, thẻ cũ của A vẫn hiện tên, quyền, dữ liệu của A, và lệnh ghi từ thẻ đó đi dưới tên B (đã tái hiện ngày 26/12/2026: artifacts/truoc-tai-hien.md). Máy chủ của giao diện so người dùng mà thẻ đang mở với người dùng trong cookie của chính yêu cầu đó, ở mọi yêu cầu tới /api/backend/*, lời đổi token và lời đổi mật khẩu; lệch thì từ chối, không chuyển tới backend, không đổi token, không đụng cookie. Thẻ bị từ chối che cả khung ngay, kèm nút Đăng nhập và Đăng xuất. Đăng xuất ở thẻ nào cũng kết thúc phiên hiện có của trình duyệt (quyết định của chủ dự án). Giữ nguyên: cùng một người đăng nhập lại ở thẻ khác, chuyển pháp nhân ở thẻ khác (3b), mọi hành vi 6a của US-13. Phần tách được, chỉ làm nếu người duyệt chọn ở quyết định G: trả lời 401 không xóa cookie mà yêu cầu không mang theo. Không tạo task Tasky mới: session TASK-1339 nhận story này (quyết định của chủ dự án, theo L-005); story và PR riêng, làm sau ba bug của US-13."
  out_of_scope: "Liên kết tải tệp dạng thẻ a tới /api/backend/ (6 chỗ ở năm tài chính, quy chế kế toán, đề nghị gửi Tổng giám đốc): trình duyệt tự gửi, không mang dấu của thẻ, nên không so được; là giới hạn ghi ở plan (quyết định D); ghi harness backlog #2, chưa có story nhận. Câu đổi vai trò ở thẻ thứ hai của cùng một người: đã làm ở US-13 (E62, PR #178), xem quyết định F. Làm mới ô quyền, pháp nhân của thẻ khi cùng một người đăng nhập lại ở thẻ khác hoặc ma trận quyền đổi (QT-33 d): máy chủ vẫn xét từng yêu cầu, chỉ menu và nút trong thẻ còn cũ tới khi tải lại; ghi harness backlog #1, chưa có story nhận. Kết thúc phiên bị cookie mới ghi đè khi đăng nhập ở một thẻ đang ở màn hình đăng nhập (phiên đó tự hết hạn sau 12 giờ, không ai còn giữ token): hành vi có sẵn, không làm. Khóa giữa các thẻ cho đăng nhập và đăng xuất để loại hẳn trả lời về trễ: không làm, lý do ở plan. So ở backend, mã ngẫu nhiên trong localStorage, BroadcastChannel: đã cân nhắc và bác, lý do ở plan."
  depends_on: [US-13-kiem-lai-phien-khi-dieu-huong, US-02-dang-nhap-va-dang-xuat, US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Sau khi một người khác đăng nhập ở thẻ khác của cùng trình duyệt, mọi yêu cầu từ thẻ cũ (đọc, ghi, tải tệp lên, kiểm phiên, đổi token, đổi mật khẩu) bị từ chối trước khi tới backend: không có gì được đọc, lưu hay ghi nhật ký dưới tên người mới, token và cookie của người mới không đổi, "Lần thao tác gần nhất" của phiên người mới không bị dời; đúng cả khi token truy cập đã hết hạn (QT-08 d, 6a)"
    - "Ở lời bị từ chối đầu tiên, kể cả lời đọc nền khi thẻ được đưa lên trước, thẻ cũ che cả khung: không còn tên, menu, dữ liệu, hộp thoại của người trước; hiện câu 6a chung cùng nút Đăng nhập và Đăng xuất; thẻ không tự chuyển sang màn hình đăng nhập và không gửi thêm yêu cầu nào (6a; câu và nút: câu 1)"
    - "Nút Đăng xuất ở thẻ cũ luôn bấm được và kết thúc phiên hiện có của trình duyệt, kể cả phiên của người vừa đăng nhập, rồi về màn hình đăng nhập; nút Đăng nhập về màn hình đăng nhập kèm câu 6a chung mà không đụng tới phiên của người kia (luồng đăng xuất bước 2, 6a; quyết định của chủ dự án)"
    - "Cùng một người đăng nhập lại ở thẻ khác thì thẻ cũ dùng tiếp, không bị che và không phải đăng nhập lại; chuyển pháp nhân ở thẻ khác vẫn cho câu 3b như trước, không lẫn với đổi người (QT-07 f, 4.3 3b, QT-08 e)"
    - "Người dùng bình thường không bị ảnh hưởng: thẻ của người đang đăng nhập, thẻ chạy bản giao diện cũ, lần tải trang đầu, đăng nhập, mọi loại phiên (có vai trò, chưa có pháp nhân, đã nghỉ việc, mật khẩu tạm), tải tệp lên, lớp chặn CSRF và lỗi của backend đều như trước (QT-07 f, L-007)"
    - "Tải lại trang, Back, Forward và trang trình duyệt lấy lại từ bộ nhớ ở thẻ cũ không hiện lại dữ liệu của người trước: tải lại thì thẻ vào dưới tên người đang đăng nhập, các cách còn lại thì ra màn che (6a)"
    - "Việc so không lộ gì thêm: dấu thẻ gửi là id người dùng mà trình duyệt đã có, không ra khỏi máy chủ của giao diện; log của máy chủ đó không chứa id, email hay token; nhật ký truy cập không thêm dòng Bị từ chối nào (QT-34 h)"
    - "Phần tách được, chỉ làm nếu người duyệt chọn ở quyết định G: trả lời 401 của máy chủ giao diện cho một yêu cầu không mang cookie phiên thì không xóa cookie, nên không xóa nhầm phiên của người vừa đăng nhập (6a)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Máy chủ của giao diện gắn token trong cookie cho mọi yêu cầu mà không biết thẻ nào gửi; thẻ không gửi gì nói nó đang mở cho ai"
      - "Chưa có mã lỗi cho 'thẻ này mở cho người khác'; lời kiểm phiên coi mọi trả lời khác 204 và 401 là 'không xác định' nên vẫn mở trang (đã thấy ở bản thử S2)"
      - "Lời đổi token và lời đổi mật khẩu ở máy chủ của giao diện cũng dùng cookie chung mà không so"
      - "Chưa có màn hình nào cho thẻ có phiên đã bị người khác thay; đặc tả chưa có câu cho ca này"
      - "Trả lời 401 của lời đổi token luôn kèm lệnh xóa cookie, kể cả khi yêu cầu không mang cookie nào"
      - "Biểu đồ 2 của sequences.md chưa có nhánh cho ca này"
      - "Phần giao diện, trang lấy lại từ bộ nhớ, đường qua nginx và trả lời về trễ mới đọc code, chưa chạy thật; phép so ở máy chủ đã thử bằng proxy tạm trên Chrome thật (artifacts/truoc-tai-hien.md)"
    last_verified: 2026-12-26
```

## Open questions for PO

Chủ dự án duyệt plan ngày 28/12/2026: A đến E, G, H theo Best guess; F đã làm ở US-13 (PR #178). Câu 1 và 2 là câu hỏi cho BA: chưa tạo issue, chờ chủ dự án duyệt từng câu theo `rules/ba-questions.md`. Không câu nào chặn plan.

Số story: US-17. Kiểm ngày 26/12/2026 trên mọi nhánh remote: US-15 ở `feature/TASK-1360/khoa-khan-khong-mo-khoa-tren-man-hinh`, US-16 ở `feature/TASK-1383/thieu-quyen-ve-trang-chu`, chưa nhánh nào dùng US-17.

A. **(non-blocking) So theo người dùng (`sub`) hay theo phiên (`sid`)?**
   Why it matters: so theo phiên thì A đăng xuất rồi đăng nhập lại ở thẻ khác cũng làm thẻ cũ bị che (điều chủ dự án đã chấp nhận ở cách làm cũ); phải phát thêm một dấu của phiên cho thẻ, tức là đổi trả lời của đăng nhập và GET /auth/me. So theo người dùng thì không đổi hợp đồng nào, vì thẻ đã có `user.id`.
   Best guess: theo người dùng. Thẻ cũ của cùng một người dùng tiếp như hiện nay; ô quyền trong thẻ có thể cũ tới khi tải lại, nhưng máy chủ xét lại ở từng yêu cầu và ca này đã như vậy từ trước story (backlog #1). Chọn theo phiên thì thêm việc phát dấu, đổi H07, E02, E13, E17 và bỏ vế "cùng một người" ở tiêu chí thứ tư.

B. **(non-blocking) Thẻ bị từ chối làm gì?**
   Why it matters: lần làm trước, lời đọc nền đã đẩy thẻ về màn hình đăng nhập trước khi bấm được Đăng xuất, trong khi trình duyệt vẫn giữ một phiên sống.
   Best guess: (a) che cả khung ngay ở lời bị từ chối đầu tiên, kèm câu 6a chung, nút Đăng nhập và nút Đăng xuất; thẻ không tự đi đâu. Hai cách khác: (b) lời đọc bị từ chối im lặng, chỉ điều hướng và lệnh ghi mới đưa về đăng nhập (đề xuất ban đầu): dữ liệu của A còn trên màn hình, mỗi trang hiện lỗi đọc theo cách riêng ("Đã có lỗi xảy ra. Vui lòng thử lại", đã thấy ở bản thử), dễ sinh lỗi mới; (c) về thẳng màn hình đăng nhập: ít code nhất nhưng thẻ cũ không còn nút Đăng xuất. Chọn (b) hoặc (c) thì đổi tiêu chí thứ hai, thứ ba và kết quả của mọi case có "màn che" (H01 đến H06, E03 đến E08, E10, E18 đến E20, E22, R05).

C. **(non-blocking) Dấu thẻ gửi là gì, yêu cầu không có dấu thì sao?**
   Why it matters: dấu phải không lộ gì và không làm hỏng thẻ đang chạy bản cũ lúc triển khai.
   Best guess: header `x-session-user` mang `user.id` (trình duyệt đã có từ đăng nhập và GET /auth/me), chỉ máy chủ của giao diện đọc, không chuyển tới backend. Yêu cầu không có header (thẻ bản cũ, lần tải trang đầu, đăng nhập, liên kết tải tệp) đi qua như hiện nay. Bắt buộc có header ở mọi lệnh ghi thì thẻ bản cũ hỏng mọi lệnh ghi ngay lúc triển khai.

D. **(non-blocking) Liên kết tải tệp không qua `apiClient` (6 chỗ): ghi giới hạn, hay sửa luôn?**
   Why it matters: trình duyệt tự gửi lời tải, không mang dấu. Ở thẻ cũ chưa bị che, bấm liên kết thì backend xét theo quyền của người đang đăng nhập; không có gì được ghi.
   Best guess: ghi giới hạn. Sửa luôn nghĩa là chuyển 6 liên kết sang tải qua `apiFileClient` rồi lưu tệp, chạm ba feature của FIN-02 và FIN-21.

E. **(non-blocking) Có ghi gì khi từ chối không?**
   Why it matters: yêu cầu bị từ chối không tới backend nên không có dòng nhật ký truy cập nào.
   Best guess: một dòng log mức info ở máy chủ của giao diện (`session.user_changed`, kèm mã yêu cầu, phương thức, đường dẫn; không id, không email, không token). Không ghi nhật ký truy cập: không ai bị từ chối một quyền (QT-34 h).

F. **(non-blocking) Câu đổi vai trò ở thẻ thứ hai của cùng một người (giới hạn của US-13): giải luôn không?**
   Why it matters: cơ chế của story này chỉ nói thẻ mở cho ai, không nói vì sao phiên kết thúc. Muốn thẻ thứ hai hiện đúng câu thì máy chủ của giao diện phải nhớ lý do trong một cookie httpOnly thứ ba gắn với người dùng (khoảng nửa ngày, chạm đường đổi token).
   Đã làm ở US-13 (E62, E63) theo quyết định của chủ dự án ngày 26/12/2026: khi phiên kết thúc vì đổi vai trò, cookie refresh được giữ để thẻ nào cũng hỏi được lý do. Không cần cookie thứ ba.

G. **(non-blocking) Trả lời về trễ đụng cookie của người vừa đăng nhập: xử lý tới đâu?**
   Why it matters: lời đổi token của thẻ cũ gửi đi trước, trả lời về sau khi người khác đã đăng nhập, có thể ghi đè hoặc xóa cookie của người đó. Sau story này hệ quả chỉ còn là người đó phải đăng nhập lại (lệnh ghi dưới tên sai không xảy ra được); loại hẳn thì phải khóa đăng nhập và đăng xuất giữa các thẻ, thứ đã sinh lỗi ở lần làm trước.
   Best guess: làm phần rẻ (trả lời 401 không xóa cookie mà yêu cầu không mang, một điều kiện và một test: tiêu chí thứ tám, việc 3, case E14) và ghi phần còn lại là giới hạn. Không chọn thì bỏ tiêu chí thứ tám, việc 3 và E14.

H. **(non-blocking) Xác nhận lại hai quyết định cũ dưới cách làm mới.**
   Why it matters: (1) Đăng xuất ở thẻ cũ kết thúc phiên của người đang đăng nhập: giữ nguyên, nút nằm trên màn che. (2) "A đăng nhập lại ở thẻ khác thì thẻ cũ phải vào lại": cách mới tránh được, thẻ cũ dùng tiếp (quyết định A).
   Best guess: giữ (1), bỏ (2).

1. **(non-blocking, BA, chưa tạo issue) Thẻ còn mở của người trước, sau khi người khác đăng nhập trên cùng trình duyệt, hiện câu gì và nút gì?**
   Why it matters: đặc tả chỉ có câu 6a cho phiên hết hạn hoặc bị kết thúc; ca này phiên của A đã kết thúc nhưng trình duyệt đang có phiên của B.
   Best guess: câu 6a chung "Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại" cùng hai nút mang chữ đã có trong đặc tả, "Đăng nhập" và "Đăng xuất"; không viết câu mới.

2. **(non-blocking, BA, chưa tạo issue) Từ màn che bấm Đăng nhập: ô Email có điền sẵn email của người trước không?**
   Why it matters: 6a ghi "Ô Email giữ lại địa chỉ người dùng đã dùng"; ở ca này chắc chắn đã có người khác dùng trình duyệt, và người đó sẽ thấy email của người trước. Cùng dạng với câu 1 của US-13 (Back sau khi đăng xuất), cũng chưa tạo issue.
   Best guess: có, theo đúng chữ của 6a và giống quyết định D của US-13. Chọn không thì chỉ đổi kết quả của H05.

Last synced: 2026-12-28
