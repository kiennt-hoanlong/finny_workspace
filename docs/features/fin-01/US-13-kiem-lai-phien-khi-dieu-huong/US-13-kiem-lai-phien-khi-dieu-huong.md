```yaml
user_story:
  id: US-13-kiem-lai-phien-khi-dieu-huong
  group: fin-01
  title: "Kiểm lại phiên ở mỗi lần điều hướng: phiên đã hết hoặc bị kết thúc thì về màn hình đăng nhập ngay, có câu riêng khi vai trò vừa đổi"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba, nhánh main, bản 5f69317 (25/12/2026), docs/r0-fin-01.md: mục 4.1 ngoại lệ 6a (dòng 706) và bảng kiểm thêm dòng 1, 2 (715, 716); QT-07 (204); bảng trạng thái phiên (597 đến 602); QT-33 d, e (274); mục 4.3 ngoại lệ 2a, 2b, 3a, 3b (833 đến 836); mục 4.6 bước 5 (1035); mục 4.9 G1a (1719); mục 4.12 luồng kết thúc phiên bước 2 (2080); mục 6 dòng 6, 9, 11, 17, 19 g; MSG-CHUNG-32. docs/r0-fin-02.md mục 2.3 (268). Bản chép ở use_case còn là v2.39 (10/12/2026): 6a ở đó chưa có câu đổi vai trò và chưa có nút Back; không dùng bản chép cho hai điểm này"
    sequence: "docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập (nhánh 'Phiên đã kết thúc hoặc hết hạn (6a)'), #7-gán-và-gỡ-vai-trò, #19-rà-soát-quyền-phiên-và-lượt-đăng-nhập"
    rules: "FIN-01 QT-07 a đến f, QT-08 d e, QT-33 d e; UC 4.1 6a và luồng đăng xuất; UC 4.3 2a 2b 3a 3b; UC 4.9 G1a; UC 4.12 luồng kết thúc phiên; mục 6 dòng 6 (giới hạn số yêu cầu), 9, 17, 19 g"
    figma: "382:706 (màn hình đăng nhập; câu báo dùng khung báo đã có, không có khung mới)"
  tasky: TASK-1339, TASK-1335, TASK-1338, TASK-1341, TASK-1347
  in_scope: "Nhánh 6a của UC 4.1 theo bản 25/12/2026 cho mọi màn hình sau đăng nhập, cả backend, server của frontend và giao diện. Một cơ chế kiểm phiên dùng chung ở tầng router, chạy khi đổi trang, Back, Forward và khi trình duyệt lấy trang lại từ bộ nhớ; màn hình thêm sau này nằm dưới route đó thì tự được kiểm. Một route kiểm phiên nhẹ có giới hạn riêng theo phiên và theo địa chỉ IP. Lý do kết thúc phiên vì đổi vai trò đi tới trình duyệt qua cả hai đường: token truy cập còn hạn và lúc đổi token. Câu 6a riêng cho đổi vai trò, tiếng Việt và tiếng Anh. Back sau khi đăng xuất. Tải lại trang khi phiên đã kết thúc (thay dòng 'tải lại cả trang thì không kèm câu báo' của US-02). Lỗi mạng, 429, 5xx, quá thời gian chờ không đưa người dùng ra. Phiên mở từ trước của người vừa nghỉ việc ở mọi pháp nhân về Hồ sơ của tôi ở lần điều hướng kế tiếp, giữ đúng các hành vi của TASK-1313 đã có trên develop 9e06435e (một dòng Bị từ chối cho mỗi lần mở trang cần ô quyền, thông báo nổi còn khi đổi trang). Phần tách được, chỉ làm nếu người duyệt chọn ở quyết định G: ẩn mục menu bên chưa có màn hình."
  out_of_scope: "Đổi pháp nhân đang làm việc của thẻ theo phiên, và làm mới ô quyền trong thẻ khi ma trận quyền đổi mà phiên không kết thúc (QT-33 d; máy chủ đã tính lại ở mỗi yêu cầu, chỉ menu và nút trong thẻ còn cũ tới khi tải lại): chưa có story, ghi harness backlog. Về Trang chủ kèm MSG-CHUNG-01 khi Back sau chuyển pháp nhân mà không có quyền (4.3 2b, mục 6 dòng 11): TASK-1317. Khóa danh sách pháp nhân khi bấm chọn liên tục (4.3 2b): chưa có story. Hộp hỏi MSG-CHUNG-37 khi rời biểu mẫu chưa lưu ở mọi biểu mẫu, kể cả Back và Forward (mục 6 dòng 19 g): hiện chỉ màn Vai trò và quyền có; story này chỉ bảo đảm không làm hỏng phần đang có. Giới hạn 120 yêu cầu mỗi phút cho mỗi phiên và 600 cho mỗi địa chỉ IP trên toàn hệ thống kèm MSG-CHUNG-32 (mục 6 dòng 6): code đang giới hạn 100 mỗi phút cho mỗi IP ở từng route; story này chỉ đặt giới hạn cho route kiểm phiên. Làm mới Hồ sơ của tôi sau khi thêm pháp nhân (QT-07 e): xem câu 5. Tải lại trang lúc máy chủ không trả lời vẫn về màn hình đăng nhập không kèm câu (hành vi đã có của US-02; phiên không mất). Chép lại bản đặc tả trong docs/product: TASK-1246. Sửa bài học L-004 (dòng 'Cơ chế dùng chung') sau khi merge: session điều phối, ở repo finny-claude-kit. Hai người dùng chung một trình duyệt: A đăng xuất ở thẻ 2, B đăng nhập ở thẻ 2, thẻ 1 còn hiện dữ liệu của A và lệnh ghi từ thẻ 1 đi dưới tên B (lỗi có từ trước story này): chủ dự án tách sang story sau, xem mục Giới hạn đã biết của plan. Hai thẻ của cùng một người khi vai trò đổi: thẻ bấm trước hiện câu đổi vai trò, thẻ thứ hai chỉ hiện câu chung."
  depends_on: [US-02-dang-nhap-va-dang-xuat, US-03-kiem-quyen-va-chuyen-phap-nhan, US-08-vai-tro-ma-tran-quyen-va-ra-soat]
  acceptance_criteria:
    - "Phiên bị kết thúc ở máy chủ hoặc đã hết hạn (30 phút không thao tác, 12 giờ) thì ngay lần điều hướng kế tiếp người dùng về màn hình đăng nhập với câu 6a, ô Email giữ địa chỉ đã đăng nhập, ô Mật khẩu trống, màn hình đích không hiện ra; đúng với bấm lại mục menu của trang đang mở, sang Trang chủ, sang địa chỉ chưa có trang, Back, Forward và trang trình duyệt lấy lại từ bộ nhớ, ở mọi route sau đăng nhập (6a, QT-07 a b, 4.12 kết thúc phiên bước 2, bảng kiểm 4.1 dòng 1 và 2; TASK-1339, TASK-1335)"
    - "Phiên kết thúc vì người dùng vừa được gán hoặc bị gỡ vai trò thì màn hình đăng nhập hiện câu 6a riêng cho đổi vai trò, ô Email giữ địa chỉ, ô Mật khẩu trống, dù token truy cập còn hạn hay đã hết hạn và cả khi tự gỡ vai trò của mình; phiên hết hạn và mọi lý do kết thúc khác hiện câu 6a chung; người giữ token chỉ được biết thêm đúng một điều là phiên kết thúc vì đổi vai trò, token sai chữ ký không được biết gì (6a, QT-07 c, 4.3 3a, 4.9 G1a; TASK-1338)"
    - "Bấm Back sau khi đăng xuất thì về màn hình đăng nhập kèm câu 6a chung và không hiện lại dữ liệu đã xem; đăng xuất thường khi chưa bấm Back, và khách chưa từng đăng nhập mở thẳng một trang, thì không có câu này (6a, luồng đăng xuất)"
    - "Tải lại trang hoặc mở lại ứng dụng khi phiên đã kết thúc mà trình duyệt còn giữ phiên đó thì về màn hình đăng nhập kèm câu 6a đúng lý do (6a; thay dòng 'tải lại cả trang thì không kèm câu báo' của US-02, quyết định C)"
    - "Mạng lỗi, máy chủ trả 429 hoặc 5xx, hoặc quá thời gian chờ lúc kiểm phiên hay lúc đổi token thì người dùng không bị đưa về màn hình đăng nhập, phiên không mất và màn hình đích vẫn mở; riêng trang trình duyệt lấy lại từ bộ nhớ thì chưa hiện lại cho tới khi kiểm được phiên, thay vào đó là câu MSG-CHUNG-35 hoặc câu lỗi chung kèm nút làm lại, dữ liệu đang nhập còn nguyên (quyết định H); 30 người dùng chung một địa chỉ IP điều hướng liên tục không bị chặn vì việc kiểm phiên (6a, mục 6 dòng 6, 9, 17)"
    - "Việc kiểm phiên không đổi pháp nhân đang làm việc của thẻ, không làm mất dữ liệu đang nhập và không chen vào hộp hỏi khi rời biểu mẫu chưa lưu; lệnh ghi ở thẻ cũ sau khi thẻ khác chuyển pháp nhân vẫn bị chặn như trước (4.3 2a 3b, QT-08 d e, mục 6 dòng 19 g)"
    - "Phần tách được, chỉ làm nếu người duyệt chọn ẩn ngay ở quyết định G: mục menu bên nào hiện ra cũng mở được một màn hình thật; mục của phân hệ chưa có màn hình thì không hiện (FIN-02 mục 2.3)"
    - "Phiên mở từ trước của người vừa nghỉ việc ở mọi pháp nhân, bấm sang trang bất kỳ kể cả Trang chủ, thì về Hồ sơ của tôi với câu 5c; trang đích cần ô quyền thì nhật ký có đúng một dòng Bị từ chối, trang không cần ô quyền thì không có dòng nào; đang ở Hồ sơ của tôi thì điều hướng bao nhiêu lần cũng không lặp, không thêm dòng nhật ký; phiên của họ bị kết thúc thì vẫn về màn hình đăng nhập với câu 6a (5c, QT-43.4 e, QT-34 h, 6a)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Giao diện chỉ biết phiên đã hết khi một API trả 401; Trang chủ (vai trò đọc từ bộ nhớ đệm 60 giây), trang Danh mục, trang không tìm thấy và bấm lại mục menu đang mở không gọi API nào nên vẫn hiện (đã tái hiện cả ba bug trên app thật và bằng test tạm trên bảng route thật: artifacts/truoc-tai-hien.md, truoc-TASK-*.png)"
      - "Chưa có chỗ nào ở tầng router chạy khi đổi trang, Back, Forward hay khi trình duyệt lấy trang lại từ bộ nhớ"
      - "GET /auth/me nặng (4 truy vấn ngoài câu kiểm phiên) và chịu giới hạn 100 yêu cầu mỗi phút cho cả văn phòng chung một IP; chưa có route kiểm phiên nhẹ với giới hạn của riêng nó"
      - "Máy chủ trả 401 không kèm lý do ở cả hai đường (token còn hạn, đổi token); bảng phiên đã ghi lý do ROLE_CHANGED nên không cần đổi schema"
      - "Server của frontend coi mọi lỗi khi đổi token là phiên đã hết: máy chủ lỗi 5xx, 429 hay quá thời gian chờ cũng làm cookie bị xóa và người dùng bị đưa ra"
      - "Chưa có câu 6a cho đổi vai trò ở locale vi và en; màn hình đăng nhập chỉ nhận một lý do"
      - "Back sau khi đăng xuất về màn hình đăng nhập nhưng không có câu 6a (dữ liệu cũ thì đã không hiện)"
      - "Menu bên có 10 mục chưa có route (Đề nghị & duyệt, Tiền mặt, Tiền gửi, Mua hàng, Bán hàng, Công cụ dụng cụ, Tài sản cố định, Tiền lương, Thuế, Báo cáo): bấm ra trang không tìm thấy; ô ở Trang chủ, trang Danh mục, trang Hệ thống đều có route"
      - "Biểu đồ 2 của sequences.md chưa có nhánh câu riêng khi đổi vai trò; bản chép UC 4.1 còn là v2.39"
      - "`useResignedSession` coi mọi lời từ chối vì nghỉ việc là 'trang đang dùng, máy chủ đã ghi nhật ký' nên không gửi lời báo mở màn hình; lời kiểm phiên bị từ chối khi trang đích chưa dựng thì máy chủ chưa ghi gì, phải phân biệt hai ca"
      - "Ba phép so danh sách lời gọi trong `finny_fe/src/router.test.tsx` (H49/E71, H52, E78/E82 của TASK-1313) sẽ đỏ khi có thêm lời kiểm phiên; hàm `resign()` ở đó chưa từ chối route mới"
      - "Trang lấy lại từ bộ nhớ của trình duyệt, token truy cập hết hạn và câu đổi vai trò mới đọc code, chưa chạy thật"
    last_verified: 2026-12-25
```

## Open questions for PO

Quyết định A đến H: chủ dự án duyệt ngày 25/12/2026, đều theo Best guess. Câu 1 đến 4 là câu hỏi cho BA: chưa tạo issue, chờ chủ dự án duyệt từng câu theo `rules/ba-questions.md`. Không câu nào chặn plan; plan đi theo Best guess và ghi rõ dòng nào đổi nếu trả lời khác.

Số story: US-13, không refine US-02, vì phần này là cơ chế dùng chung cho mọi màn hình; kiểm ngày 25/12/2026 trên develop 9e06435e và các PR đang mở, chưa ai dùng.

A. **(non-blocking) Màn hình đích: chặn tới khi có trả lời, hay hiện trước rồi mới chuyển?**
   Why it matters: hiện trước thì Trang chủ nháy lên một nhịp rồi mới về đăng nhập, QC dễ báo lại là "vẫn hiện"; chặn thì mỗi lần đổi trang chờ thêm một lời gọi nhẹ.
   Best guess: chặn khi đổi sang trang khác, tối đa 3 giây rồi cho qua; không chặn khi vẫn ở trang đang mở (bấm lại mục menu, đổi bộ lọc, đổi tab trong trang), vì trang đó đang hiện sẵn. Trang lấy lại từ bộ nhớ của trình duyệt: xem H.

B. **(non-blocking) Kiểm phiên bằng route nào, giới hạn bao nhiêu?**
   Why it matters: GET /auth/me chịu 100 yêu cầu mỗi phút cho mỗi địa chỉ IP; 30 người chung một IP chỉ còn 3,3 lần đổi trang mỗi người mỗi phút, vượt thì cả việc tải lại trang cũng bị coi là chưa đăng nhập.
   Best guess: route riêng GET /auth/session, chỉ trả 204, giới hạn 600 mỗi phút cho mỗi IP (20 lần mỗi người mỗi phút với 30 người), đặt bằng `@Throttle` như route đăng nhập. Không thêm mức theo phiên: ngày 25/12/2026 chủ dự án đã chọn không đặt giới hạn riêng theo người cho lời báo mở màn hình (commit 11cbe2d7), và một phiên dùng hết 600 lời của văn phòng thì hệ quả chỉ là các lời kiểm khác trong phút đó được cho qua. Muốn có mức theo phiên (60 mỗi phút; mục 6 dòng 6 nói giới hạn theo phiên) thì thêm một guard và case E30.

C. **(non-blocking) Tải lại trang khi phiên đã kết thúc: đổi sang có câu 6a, hay giữ như US-02 (không câu)?**
   Why it matters: US-02 ghi "tải lại cả trang thì về màn hình đăng nhập không kèm câu báo" vì lúc đó trình duyệt không phân biệt được với khách. Nay lý do đi qua bước đổi token nên server của frontend phân biệt được "có cookie phiên nhưng bị từ chối" với "không có cookie". 6a ghi "ở thao tác kế tiếp", và mục 6 dòng 19 g coi F5 là một thao tác thường.
   Best guess: đổi. Tải lại trang hiện câu 6a đúng lý do; ô Email trống, vì địa chỉ chỉ nằm trong bộ nhớ của thẻ (câu 2). Giữ như cũ thì bỏ tiêu chí thứ tư và các case H15, E20, E21.

D. **(non-blocking, kèm câu 1 cho BA) Back sau khi đăng xuất: ô Email có giữ địa chỉ không?**
   Why it matters: câu "Ô Email giữ lại địa chỉ" đứng sau cả ba trường hợp của 6a. Sau khi chủ động đăng xuất ở máy dùng chung, người kế tiếp bấm Back sẽ thấy email của người trước.
   Best guess: giữ, theo đúng chữ. Địa chỉ chỉ nằm trong bộ nhớ của thẻ trình duyệt và trong trạng thái của mục lịch sử, không nằm trên đường dẫn, không ghi vào sessionStorage hay localStorage; đăng nhập bằng tài khoản khác thì xóa. Chọn không giữ thì chỉ đổi kết quả của H11, E13.

E. **(non-blocking, kèm câu 3 b cho BA) Phiên đã quá 30 phút không thao tác rồi vai trò mới đổi: hiện câu nào?**
   Why it matters: 6a chỉ nói "vai trò vừa được gán hoặc gỡ", không nói phiên đã hết hạn từ trước.
   Best guess: câu chung, vì phiên đã hết hạn trước khi vai trò đổi. Chọn câu đổi vai trò thì đổi kết quả của E18 và bỏ điều kiện "phiên còn sống lúc bị kết thúc" ở việc 3 của plan.

F. **(non-blocking) Vai trò ở Trang chủ có thể cũ tới 60 giây: có làm thêm gì không?**
   Why it matters: Trang chủ đọc vai trò từ GET /me/profile, giữ 60 giây. Mọi lần gán, gỡ vai trò tại pháp nhân đang làm việc đều kết thúc phiên, nên sau story này lần điều hướng kế tiếp đã về đăng nhập, và đăng nhập lại thì mọi dữ liệu trong thẻ bị bỏ. Ca duy nhất đổi vai trò mà không kết thúc phiên là người vừa thêm pháp nhân (QT-07 e, mục 4.6 bước 5): vai trò mới nằm ở pháp nhân mới, không ở pháp nhân đang làm việc, nên ô ở Trang chủ không sai; chỉ danh sách vai trò ở Hồ sơ của tôi cũ tối đa 60 giây.
   Best guess: không đưa vai trò vào phiên (đổi hợp đồng GET /auth/me) và không đọc lại hồ sơ ở mỗi lần điều hướng (route đó cũng chịu 100 yêu cầu mỗi phút cho cả văn phòng). Việc làm mới Hồ sơ của tôi sau khi thêm pháp nhân, và làm mới ô quyền khi ma trận đổi (QT-33 d), ghi harness backlog cho story sau.

G. **(non-blocking, kèm câu 4 cho BA) Mục menu bên của phân hệ chưa có màn hình: ẩn ngay, hay tách ra chờ BA?**
   Why it matters: 10 trong 14 mục menu bên dẫn tới trang không tìm thấy. Người không có ô quyền nào thấy menu gồm Tổng quan và đúng 10 mục này. Bài học L-004 yêu cầu mục menu nào cũng có route thật. Figma vẽ đủ 14 mục, và đặc tả chưa có quy tắc cho menu bên. Sau story này người có phiên đã hết không còn tới được trang không tìm thấy; người có phiên còn hiệu lực thì vẫn tới.
   Best guess: tách khỏi PR này, chờ BA trả lời câu 4. Phần tách được gồm tiêu chí thứ bảy, case H16, R16 và việc 10 của plan; chỉ làm nếu người duyệt chọn ẩn ngay (theo cách FIN-02 mục 2.3 quy định cho trang Danh mục).

H. **(non-blocking) Trang trình duyệt lấy lại từ bộ nhớ mà chưa kiểm được phiên (mạng lỗi, máy chủ lỗi, quá 3 giây): hiện lại trang cũ, hay giữ ẩn?**
   Why it matters: cho qua như các lần đổi trang khác thì một người đã đăng xuất ở thẻ khác, bấm Back lúc mạng lỗi, sẽ thấy lại dữ liệu đã xem, trái 6a. Giữ ẩn thì người có phiên còn hiệu lực phải bấm làm lại khi mạng lỗi.
   Best guess: riêng ca này giữ ẩn tới khi có trả lời chắc chắn (204 hoặc 401). Trong lúc đó hiện câu MSG-CHUNG-35 kèm nút "Tải lại" khi mất kết nối, hoặc câu lỗi chung kèm nút "Thử lại" khi máy chủ lỗi; hai câu và hai nút này đã có ở locale vi, en, không cần câu mới. Trang vẫn nằm trong cây nên dữ liệu đang nhập còn nguyên khi hiện lại. Chọn cho qua thì bỏ E44, E45, R17.

1. **(non-blocking, BA, chưa tạo issue) 6a: "Ô Email giữ lại địa chỉ" có áp dụng cho Back sau khi đăng xuất không?**
   Why it matters: xem quyết định D.
   Best guess: có, theo đúng chữ.

2. **(non-blocking, BA, chưa tạo issue) Tải lại trang khi phiên đã kết thúc: ô Email có phải giữ địa chỉ không?**
   Why it matters: sau khi tải lại, thẻ không còn nhớ gì; muốn giữ thì phải ghi email vào bộ nhớ của trình duyệt (sessionStorage) hoặc để máy chủ trả email cho người giữ token đã hết hiệu lực.
   Best guess: không giữ, ô Email trống; cả hai cách trên đều để lộ email nhiều hơn mức cần.

3. **(non-blocking, BA, chưa tạo issue) Câu riêng "vì vai trò của bạn vừa thay đổi" dùng cho những lần kết thúc phiên nào?**
   Why it matters: 6a chỉ nói "vai trò vừa được gán hoặc gỡ". Còn ba ô chưa có trả lời: (a) vai trò bị gỡ tự động khi nghỉ việc (việc 00:00) và bởi lệnh khôi phục QT-48; (b) phiên đã hết hạn 30 phút từ trước lúc vai trò bị đổi; (c) kết thúc vì lý do khác của QT-07 c, d (khóa, đổi hoặc cấp lại mật khẩu, đổi email, ngừng hoạt động pháp nhân).
   Best guess: (a) câu riêng, vì phiên cũng kết thúc do vai trò đổi; (b) câu chung, vì phiên đã hết hạn trước; (c) câu chung, không lộ lý do.

4. **(non-blocking, BA, chưa tạo issue) Menu bên có hiện mục của phân hệ chưa có màn hình ở Release 0 không?**
   Why it matters: đặc tả chỉ có quy tắc ẩn cho trang Danh mục (FIN-02 mục 2.3) và câu 6b cho vai trò chưa có màn hình; chưa có quy tắc cho menu bên. Không tìm thấy căn cứ nào trong docs của BA cho mục "Đề nghị & duyệt"; danh sách đề nghị chờ duyệt nằm ở menu tài khoản (4.1 bước 6, 4.2 bước 7).
   Best guess: ẩn; cho tới khi có trả lời thì giữ menu như hiện nay (quyết định G).

5. **(BA, issue #126 ở finny-tai-lieu-ba, tạo ngày 25/12/2026) Đề nghị bỏ mốc hết phiên sau 30 phút không thao tác (QT-07 a), chỉ giữ 12 giờ.**
   Why it matters: BA đồng ý thì TASK-1335 không còn là bug; các case H04, E01, E18, E25 và quyết định E phải bỏ hoặc sửa. Cơ chế kiểm phiên vẫn cần cho TASK-1339, TASK-1338 và mốc 12 giờ.
   Best guess: chưa đổi gì ở máy chủ cho tới khi có trả lời.

Last synced: 2026-12-26
