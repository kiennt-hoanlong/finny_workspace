```yaml
user_story:
  id: US-14-de-nghi-cho-toi-duyet
  group: fin-01
  title: "Đề nghị chờ tôi duyệt gộp cả yêu cầu đổi mã đối tác: danh sách, bộ lọc, số ở menu tài khoản và ô trang chủ"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 (25/12/2026, mới hơn bản chép ở docs/product): dòng 742 (UC 4.2, mô tả ngắn: mục menu, số cạnh tên), dòng 684 (UC 4.1 bước 6: ô trang chủ), dòng 1409 (UC 4.8, luồng xác nhận bước 1)"
    rules: "r0-fin-01.md dòng 642 (Bảng 3.8: cột, lọc, sắp xếp), dòng 622 (chia trang 50), dòng 626 (câu trống), dòng 306 (QT-44.7 b, f); r0-fin-03.md dòng 187 (QT-24.2 f, g), dòng 1205 (UC 4.10 bước 4), dòng 1216 (3d)"
    sequence: "không có biểu đồ tuần tự cho mục này; hai nguồn dữ liệu đã có ở fin-01 US-09 và fin-03 US-05"
    figma: "739:84235 (danh sách), 736:362217 (menu tài khoản), đã mở lại ngày 2026-12-25"
    change_request_task_1334: "issue #119 ở finny-tai-lieu-ba (BA trả lời 25/12/2026, đặc tả không đổi); finny-tai-lieu-ba/docs/r0-fin-01.md @22596f2 (25/12/2026): D3c giữ như bản chép. Bản chép: docs/product/release-0/fin-01/rules.md dòng 423 (Bảng 3.8: nhãn 'Đang ngừng hoạt động' ở cột pháp nhân), dòng 38 (QT-16.2 b, c); docs/product/release-0/fin-01/uc-4-08-quan-ly-ho-so-nhan-vien.md dòng 178 (D3c, MSG-CHUNG-08); docs/product/release-0/fin-03/uc-4-10-doi-ma-doi-tac.md dòng 117 (4f); docs/product/release-0/fin-03/rules.md dòng 44 (QT-24.2 f, g); docs/product/release-0/fin-01/sequences.md#9-đề-nghị-và-duyệt-đổi-tài-khoản-nhận-lương"
    spec_copy_differs_task_1334: "Câu báo dùng cho cả hai loại là MSG-CHUNG-08 '<Tên pháp nhân> đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại' (issue #119, D3c). Bản chép 4f (uc-4-10 dòng 117) và QT-16.2 b (fin-01 rules.md dòng 38) còn ghi câu khác; story làm theo MSG-CHUNG-08, không sửa docs/product"
  tasky: TASK-1319, TASK-1334
  in_scope: "Sửa lỗi QC báo: Tổng giám đốc Hoàn Long có 3 yêu cầu đổi mã đối tác đang chờ nhưng danh sách báo không có, menu tài khoản không có số, trang chủ không có ô. Chỉ làm ở frontend, gộp đúng hai loại: đề nghị đổi tài khoản nhận lương và yêu cầu đổi mã đối tác. PR 1: danh sách gộp, lọc Loại và Pháp nhân, chia trang 50, số ở mục menu và ở nút tài khoản. PR 2 (sau khi PR của TASK-1312 vào develop): ô 'Đề nghị chờ tôi duyệt (N)' ở trang chủ. Change request TASK-1334 (theo issue #119, cả máy chủ và giao diện): đề nghị của pháp nhân đang ngừng hoạt động, cả hai loại, có trong danh sách kèm nhãn 'Đang ngừng hoạt động' ở cột pháp nhân và được đếm ở huy hiệu nút tài khoản, mục menu, ô trang chủ; mở yêu cầu đổi mã của pháp nhân đó thì chỉ xem, ẩn nút, hiện câu MSG-CHUNG-08; pháp nhân hoạt động lại thì dòng mất nhãn và quyết định được như thường; hồ sơ ở pháp nhân ngừng hoạt động mà không còn ai hợp lệ giữ vai trò đã chốt thì người xác nhận thay vẫn xét Trưởng bộ phận nhân sự của công ty mẹ như khi pháp nhân hoạt động, để dòng nằm đúng ở danh sách của người sẽ quyết định (QT-44.5 d; đã quyết 2026-12-29: làm trong TASK-1334). Được đổi API (thêm trạng thái pháp nhân vào dòng đề nghị lương, bỏ điều kiện loại yêu cầu đổi mã của pháp nhân ngừng hoạt động khỏi danh sách), không đổi schema database."
  out_of_scope: "(1) Chỉ hiện mục menu cho Kế toán trưởng, Tổng giám đốc, Trưởng bộ phận nhân sự: phiên đăng nhập không trả vai trò, cần quyết định về quyền và API, chủ dự án chưa chốt; mục vẫn hiện với mọi người như hiện nay. (2) Người xác nhận đề nghị lương theo quy tắc mới (Trưởng bộ phận nhân sự) và chữ 'xác nhận' thay 'duyệt': TASK-1289, TASK-1290. (3) Nhãn và bộ lọc 'Thiếu tệp': TASK-1289, TASK-1290. (4) Nhãn 'Đang ngừng hoạt động': đã chuyển vào in_scope, làm ở TASK-1334. (5) Sắp theo tiêu đề cột (QT-29 f): chờ design, như US-10. (6) Xác nhận của Tổng giám đốc (FIN-21 4.9): màn hình khác, không gộp. (7) Mọi thay đổi quyền, schema, migration; thay đổi API ngoài phần TASK-1334 nêu ở in_scope. (8) TASK-1334 giữ nguyên, không sửa: hộp xác nhận đề nghị lương và nút 'Rút đề nghị' ở Hồ sơ của tôi vẫn hiện, bấm mới báo MSG-CHUNG-08 (D3c, bản BA @22596f2; US-09 case E61); việc nhắc hằng ngày của yêu cầu đổi mã vẫn tạm dừng khi pháp nhân ngừng hoạt động (QT-24.2 g, fin-03 US-05 case E08); việc máy chủ chặn duyệt, từ chối, rút (QT-16.2); tin nhắc đề nghị lương qua Lark (QT-44.7 b đến d, TASK-1149); nội dung docs/product."
  depends_on: [US-09-ho-so-nhan-vien-va-nghi-viec, fin-03/US-05-doi-ma-doi-tac]
  acceptance_criteria:
    - "Danh sách hiện mọi đề nghị đổi tài khoản nhận lương và yêu cầu đổi mã đối tác đang tới lượt người xem, ở mọi pháp nhân; mỗi dòng có loại, pháp nhân, người gửi, thời điểm gửi, số ngày đã chờ; dòng lương thêm mã và họ tên nhân viên, dòng đổi mã thêm mã hiện tại và mã mới; cũ nhất ở trên, không phân biệt loại (Bảng 3.8)"
    - "Số ngày đã chờ của hai loại tính cùng một cách: số ngày lịch theo giờ Việt Nam kể từ ngày gửi (Số ngày, QT-44.7 b)"
    - "Bấm dòng đổi mã thì mở trang yêu cầu đổi mã, bấm dòng lương thì mở hộp duyệt đề nghị lương đang có; không cần ô quyền, không cần đổi pháp nhân đang làm việc; quyết định xong thì dòng rời danh sách và các con số giảm theo (QT-24.2 f, QT-44.7 f, UC 4.10 bước 5, UC 4.10 3d)"
    - "Bộ lọc Loại có đủ hai loại và bộ lọc Pháp nhân lọc trên danh sách gộp; danh sách chia trang 50 dòng; con số không đổi theo bộ lọc (Lọc loại, Lọc pháp nhân, Trang 50)"
    - "Mục 'Đề nghị chờ tôi duyệt' ở menu tài khoản kèm tổng số đề nghị của hai loại; số đó cũng hiện ở nút tài khoản góc phải trên cùng (UC 4.2)"
    - "Không có đề nghị nào ở cả hai loại thì danh sách hiện câu trống của Bảng 3.8 và không con số nào hiện (Câu trống)"
    - "Một trong hai nguồn chưa tải xong hoặc tải lỗi thì không hiện câu trống và không hiện con số như thể đã đủ; danh sách hiện phần tải được, báo nguồn chưa tải được và cho thử lại (Nguồn chậm, Nguồn lỗi; yêu cầu của TASK-1319, đặc tả không nêu)"
    - "PR 2: trang chủ có ô 'Đề nghị chờ tôi duyệt (N)', N là tổng số của hai loại; bấm thì mở danh sách; không có đề nghị thì không có ô (UC 4.1 bước 6)"
    - "TASK-1334: danh sách có cả yêu cầu đổi mã đối tác và đề nghị đổi tài khoản nhận lương của pháp nhân đang ngừng hoạt động mà người xem đang tới lượt quyết định, vẫn cũ nhất ở trên; cột pháp nhân của các dòng đó có nhãn 'Đang ngừng hoạt động', dòng của pháp nhân đang hoạt động không có nhãn; bộ lọc Loại và Pháp nhân lọc được các dòng này (Bảng 3.8, issue #119)"
    - "TASK-1334: các dòng của pháp nhân đang ngừng hoạt động, cả hai loại, được đếm vào số ở huy hiệu nút tài khoản, mục menu 'Đề nghị chờ tôi duyệt' và ô trang chủ; ví dụ của BA: 1 yêu cầu của pháp nhân ngừng hoạt động và 2 yêu cầu của Hoàn Long thì cả ba nơi ghi 3 (UC 4.1 bước 6, UC 4.2, issue #119)"
    - "TASK-1334: mở dòng yêu cầu đổi mã của pháp nhân đang ngừng hoạt động thì trang yêu cầu chỉ để xem: không có nút Duyệt, Từ chối, Rút yêu cầu và hiện câu MSG-CHUNG-08 nêu tên pháp nhân của yêu cầu, dù đang làm việc ở pháp nhân nào (FIN-03 4.10 4f, QT-24.2 g, issue #119)"
    - "TASK-1334: mở dòng đề nghị lương của pháp nhân đang ngừng hoạt động thì hộp xác nhận hiện như hiện nay; bấm Xác nhận hoặc Từ chối thì hiện câu MSG-CHUNG-08 nêu tên pháp nhân của hồ sơ, không hỏi mật khẩu, không đổi gì (D3c, QT-16.2 b)"
    - "TASK-1334: gọi thẳng API duyệt, từ chối, rút với đề nghị của pháp nhân đang ngừng hoạt động vẫn bị từ chối và đề nghị giữ trạng thái chờ; việc nhắc hằng ngày của yêu cầu đổi mã vẫn không gửi cho tới khi pháp nhân hoạt động lại, dù yêu cầu đã có trong danh sách (QT-16.2 a, b; QT-24.2 g)"
    - "TASK-1334: pháp nhân hoạt động lại thì lần mở danh sách kế tiếp dòng mất nhãn, con số không đổi, mở dòng thì quyết định được như thường; quyết định xong thì dòng rời danh sách và các con số giảm theo (QT-16.2 c, QT-24.2 g, issue #119)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Danh sách và mục menu chỉ đọc đề nghị đổi tài khoản nhận lương; API và hook 'yêu cầu đổi mã chờ tôi duyệt' đã có nhưng chưa màn hình nào dùng"
      - "Bộ lọc Loại chỉ có lựa chọn 'Tất cả'; danh sách chưa chia trang; bộ lọc chưa nằm trên URL"
      - "Dòng yêu cầu đổi mã không có sẵn số ngày đã chờ; hai API gọi tên pháp nhân khác nhau khi pháp nhân có tên ngắn (API lương trả tên ngắn, API đổi mã trả tên đầy đủ)"
      - "Nút tài khoản chỉ có chữ cái đầu của tên, chưa có chỗ hiện số (câu hỏi 2)"
      - "Trang chủ chưa có ô nào; khung ô dùng chung đang làm ở TASK-1312, chưa vào develop"
      - "TASK-1334: API 'yêu cầu đổi mã chờ tôi duyệt' loại yêu cầu của pháp nhân ngừng hoạt động ngay ở câu truy vấn, nên dòng không hiện và không được đếm; việc nhắc hằng ngày có điều kiện lọc riêng, không dùng chung với danh sách, nhưng chưa có test giữ điều đó khi danh sách đổi"
      - "TASK-1334: API 'đề nghị lương chờ tôi duyệt' đã trả và giao diện đã đếm đề nghị của pháp nhân ngừng hoạt động, nhưng dòng không có trạng thái pháp nhân; bảng pháp nhân đã có cột trạng thái nên không đổi schema"
      - "TASK-1334: danh sách gộp ở giao diện không giữ trạng thái pháp nhân của dòng nên chưa có nhãn; chữ nhãn và câu MSG-CHUNG-08 đã có trong tệp chữ dùng chung"
      - "TASK-1334: trang yêu cầu đổi mã đã ẩn ba nút khi pháp nhân ngừng hoạt động nhưng hiện câu của bản chép 4f, không nêu tên pháp nhân, chưa phải MSG-CHUNG-08"
      - "TASK-1334: case H08 của fin-03 US-05 và test e2e đi kèm ghi 'công ty ngừng hoạt động thì mục rỗng', case R14 kiểm câu 4f cũ; cả hai phải đổi theo issue #119"
    last_verified: 2026-12-28
```

## Open questions for PO

Bốn câu đều non-blocking, đã tạo issue ở `finny-tai-lieu-ba` ngày 2026-12-25. BA đã trả lời #117, #118, #119 cùng ngày; #116 chưa có trả lời.

1. Issue #116: UC 4.1 bước 6 dẫn tới "4.2 bước 7" không tồn tại. Ô trang chủ mở danh sách "Đề nghị chờ tôi duyệt".
2. Issue #117: thanh trên cùng không có tên để đặt số cạnh tên. Làm theo Figma: huy hiệu số đỏ trên nút tài khoản (739:84235), đầu menu chỉ ghi tên (736:362217); tên đọc của nút có số.
3. Issue #118: câu hiện khi đang lọc mà không có dòng nào khớp. Hiện "Không có dòng nào khớp điều kiện tìm, lọc".
4. Issue #119: yêu cầu đổi mã của pháp nhân đang ngừng hoạt động có hiện và được đếm không. BA chọn: hiện kèm nhãn "Đang ngừng hoạt động" và có đếm, làm ở task riêng do BA tạo; story này giữ dữ liệu hai API đang trả.

Change request TASK-1334 (2026-12-28): không còn câu hỏi mở. Hai điểm dưới đây đã chốt theo trả lời của BA ở issue #119 và bản BA `docs/r0-fin-01.md` @22596f2, do session điều phối chuyển ngày 2026-12-28.

5. **(đã chốt 2026-12-28) Đề nghị lương của pháp nhân đang ngừng hoạt động: giữ đúng D3c.** Hộp xác nhận và nút "Rút đề nghị" vẫn hiện, bấm mới báo MSG-CHUNG-08; không sửa hộp xác nhận, nút Rút hay case E61 của US-09. TASK-1334 chỉ thêm nhãn ở danh sách và trạng thái pháp nhân trong dữ liệu trả về. Dòng "ẩn nút cho cả hai loại" ở mô tả task chỉ áp dụng cho yêu cầu đổi mã đối tác.

6. **(đã chốt 2026-12-28) Câu báo: MSG-CHUNG-08 cho cả hai loại.** Bản chép 4f và QT-16.2 b trong `docs/product` ghi câu khác; chỗ lệch ghi ở `sources.spec_copy_differs_task_1334`, không sửa `docs/product`.

Last synced: 2026-12-29
