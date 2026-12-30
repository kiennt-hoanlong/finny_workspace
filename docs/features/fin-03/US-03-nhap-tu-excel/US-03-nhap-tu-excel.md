```yaml
user_story:
  id: US-03-nhap-tu-excel
  group: fin-03
  title: "Nhập danh bạ đối tác từ Excel"
  status: IMPLEMENTED
  sources:
    use_case: docs/product/release-0/fin-03/uc-4-06-nhap-danh-ba-tu-excel.md
    rules: "FIN-03 QT-01 đến QT-06, QT-15, QT-16, QT-17, QT-18, QT-19, QT-21, QT-22, QT-23, QT-28, QT-34, QT-35; UC 4.2 nhánh 5a đến 5d (câu lý do của dòng Lỗi); ví dụ xuyên suốt mục 5 bước 1 đến 8 và yêu cầu phi chức năng Hai người sửa cùng lúc (examples-and-nfr.md); FIN-01 mục 6 dòng 11 (mở trang không có quyền)"
    figma: "383:23910"
  tasky: [TASK-1121, TASK-1122, TASK-1123, TASK-1296, TASK-1297, TASK-1299, TASK-1351]
  in_scope: "Luồng chính UC 4.6 bước 1 đến 7 và nhánh 2a, 2b, 2c, 3a, 6a, 6b, 6c cho lượt nhập nguồn Excel, cả máy chủ và màn hình: tệp mẫu, tải lên, xử lý từng dòng, kết quả lượt nhập, bảng dòng có lọc, danh sách dòng được tự cấp mã, thẻ 'Dòng chờ chọn' với ba nút, tệp lỗi. Nút 'Nhập từ Excel' kèm số dòng chờ chọn ở màn danh bạ (mục Thẻ Dòng chờ chọn, ý 7). Ô quyền của trang nhập và của các lệnh nhập; che số cá nhân ở kết quả lượt nhập. Ví dụ xuyên suốt mục 5 bước 1 đến 8 và Kiểm thêm 1 của UC 4.6."
  out_of_scope: "Lượt nhập nguồn Đồng bộ, dòng Chờ chọn của đồng bộ và nhánh 5a: chưa có chức năng đồng bộ (FIN-04); trang đã có nhãn nguồn, bộ lọc nguồn và câu cho dòng đồng bộ. Liên kết với hệ thống ngoài (QT-20). Báo cáo ngoại lệ hằng tháng cho đối tác mới (QT-29, QT-32 e, FIN-21). Màn đề xuất gộp, nơi kế toán quyết các đề xuất sinh ra ở bước 6 (US-04-gop-doi-tac-trung). Ma trận ô quyền, nhật ký thao tác và che số dùng chung của cả danh bạ (US-07-phan-quyen-nhat-ky-va-che-so)."
  depends_on: [US-01-danh-ba-doi-tac, US-02-tai-khoan-ngan-hang]
  acceptance_criteria:
    - "Màn hình 'Nhập từ Excel' có hai thẻ 'Lượt nhập' và 'Dòng chờ chọn'. Tệp mẫu có các cột của Bảng 4.2 trừ trường 9, 10, 17, thêm bốn cột Ngân hàng, Số tài khoản, Chủ tài khoản, Chi nhánh, kèm trang hướng dẫn; ba cột Nước ngoài, Là khách hàng, Là nhà cung cấp chỉ nhận 'Có' hoặc 'Không', để trống là 'Không'; cạnh nút tải lên có dòng nhắc về mã đã có trong danh bạ (Chính bước 1, QT-28 c, QT-35 d)"
    - "Người có ô Tạo tải tệp lên thì hệ thống lưu tệp gốc làm tệp đính kèm và tạo một lượt nhập Đang chờ, rồi Đang xử lý; trang tự cập nhật tới khi lượt Hoàn tất hoặc Thất bại; lượt đang chạy thì các cột đếm ghi '—', trừ Tổng số dòng, phần kết quả hiện 'Hệ thống đang đọc từng dòng. Kết quả tự hiện khi xong' kèm thanh số dòng đã đọc (Chính bước 2, 3; lưu tệp gốc chưa làm, chờ kho tệp đính kèm, xem câu hỏi mở 2)"
    - "Tải lên mà không có trả lời thì hiện 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại' kèm nút 'Tải lại'; bấm thì ô chọn tệp trống lại và trang đọc lại lượt nhập, không tự gửi lại tệp. Tệp đã chọn còn nguyên khi qua lại hai thẻ; rời trang khi còn tệp chưa gửi thì hỏi 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?' (Chính bước 2, MSG-CHUNG-35, MSG-CHUNG-37)"
    - "Mỗi dòng có đúng một kết quả, kiểm theo thứ tự: Lỗi, Bỏ qua vì mã đã tồn tại, Bỏ qua vì trùng một dòng còn Chờ chọn ở lượt trước, Chờ chọn khi có gợi ý trùng, còn lại Đã nhập; một dòng lỗi không làm hỏng cả lượt nhập (Chính bước 4, QT-15)"
    - "Dòng Lỗi dùng nguyên câu của 4.2 nhánh 5a đến 5d cho cùng lỗi; dòng có nhiều lỗi chỉ báo lỗi đầu tiên: thiếu trường bắt buộc, chưa chọn tư cách, mã quá dài, rồi giá trị sai theo thứ tự Bảng 4.2; mã nhóm chưa có dùng câu của QT-35 e; mã nhóm so không phân biệt hoa thường; ô Mã số thuế để trống không phải lỗi, kể cả với tổ chức trong nước, có giá trị thì kiểm định dạng (Chính bước 4, QT-03, QT-04 a c, Q13)"
    - "Bốn cột tài khoản ngân hàng sai không làm dòng thành Lỗi: đối tác vẫn được thêm, chỉ bỏ tài khoản, dòng Đã nhập kèm một ghi chú nêu lý do; chủ tài khoản khác tên đối tác thì không có ghi chú; tệp mẫu không có cột Tên ngân hàng, Mã SWIFT nên dòng ghi 'Ngân hàng nước ngoài' có ghi chú ngân hàng không có trong danh mục (Chính bước 4, QT-27.1 d, QT-28 c d)"
    - "Dòng có mã đã tồn tại, kể cả mã cũ và mã của đối tác đã xóa, ghi Bỏ qua 'Mã đối tác đã tồn tại' và không ghi đè đối tác đã có; mã cũ gồm cả mã lưu từ một dòng nhập trước; mã chưa có thì giữ nguyên, kể cả mã MISA không theo dạng DT (Chính bước 4, QT-01, QT-02, QT-16)"
    - "Dòng trùng tên, mã số thuế hoặc số giấy tờ với một dòng còn Chờ chọn ở lượt trước ghi Bỏ qua 'Đối tác đang chờ chọn ở lượt nhập trước' (Chính bước 4)"
    - "Dòng có gợi ý trùng ghi Chờ chọn, chưa tạo đối tác, lưu kèm các đối tác gợi ý (Chính bước 4, QT-16, QT-21)"
    - "Dòng còn lại tạo đối tác nguồn Nhập Excel gắn với lượt nhập; ô mã trống thì cấp mã DT kế tiếp lúc tạo; dòng có cột ngân hàng đúng thì thêm tài khoản đó làm mặc định (Chính bước 4, QT-02, QT-16, QT-17, QT-28 c)"
    - "Lượt Hoàn tất hiện tổng số dòng, số thành công, lỗi, bỏ qua, chờ chọn; bảng các dòng Lỗi, Bỏ qua, Chờ chọn kèm lý do, lọc được theo kết quả; danh sách 'Dòng được tự cấp mã' dạng 'Dòng 1: Công ty CP In Hoa Sen, mã mới DT00126', 100 dòng một trang; danh sách 'Dòng chưa thêm được tài khoản ngân hàng', chỉ hiện khi có (Chính bước 5, QT-28 d)"
    - "Thẻ 'Dòng chờ chọn': mỗi đối tác gợi ý có ô chọn và cột 'Khớp theo', dòng đầu được chọn sẵn; cột này và ghi chú khớp đối tác đã gộp dùng cùng chữ với form thêm đối tác; trong lúc lựa chọn đang gửi, các ô chọn bị khoá; số giấy tờ luôn hiện dạng che, mã số thuế và số tài khoản hiện dạng che ở dòng Cá nhân, và ở dòng Tổ chức khi số đó là của một cá nhân trong danh bạ; kết quả lượt nhập cũng che như vậy, trừ người tải tệp lên thấy đủ (Chính bước 6, QT-21 d f, QT-34 a d; câu hỏi mở 4, 5)"
    - "'Dùng đối tác này': không tạo đối tác, không thêm tài khoản, tên trong tệp thành tên gọi khác, mã của dòng thành mã cũ của đối tác đó (tìm ra được, không ai khác dùng được, xóa được ở trang chi tiết), dòng chuyển Bỏ qua, câu báo ở góc màn hình nêu tên và mã vừa lưu; mã đã có trong danh bạ thì không lưu và câu báo không nhắc tới mã (QT-22 b, BA-Q-091); đối tác gợi ý đang Ngừng dùng thì người có ô Xóa được hỏi dùng lại, người khác nhận câu nhờ kế toán (Chính bước 6, QT-22 b, QT-22 g, QT-28 c)"
    - "'Không phải, thêm đối tác mới': mã của dòng đã có thì không tạo, không cấp mã khác, dòng vẫn Chờ chọn (6c, BA-Q-091); còn lại thì tạo đối tác kèm tài khoản ngân hàng của dòng, dòng chuyển Đã nhập; tài khoản sai thì bỏ tài khoản và ghi chú như bước 4; kế toán chọn thì cặp thành cặp đã ghi nhớ, người khác chọn thì mỗi cặp gợi ý sinh một đề xuất gộp Chờ xác nhận, câu báo có thêm 'Đã tạo đề xuất gộp để kế toán xem lại'; gợi ý là công ty trong nhóm khớp mã số thuế thì hỏi lại trước khi tạo (Chính bước 6, QT-22 d, e, f, QT-23)"
    - "'Bỏ qua dòng này': lý do bắt buộc, tối đa 1.000 ký tự; dòng chuyển Bỏ qua kèm lý do; hệ thống ghi một dòng nhật ký trên lượt nhập, kèm số dòng và lý do; không tạo đối tác, không lưu tên gọi khác (Chính bước 6, 6a, 6b, QT-18, QT-38)"
    - "Hai người chọn cho cùng một dòng cùng lúc: chỉ lần chọn đầu được lưu, người sau nhận 'Việc này vừa được người khác làm. Hãy tải lại trang' (Chính bước 6, yêu cầu phi chức năng Hai người sửa cùng lúc)"
    - "'Tải tệp lỗi' trả các dòng Lỗi kèm cột lý do để sửa rồi nhập lại; cần ô Tạo. Mã số thuế, số giấy tờ và số tài khoản của cá nhân hiện đủ với người đã tải tệp lên và người có ô Sửa; người khác nhận tệp che cả ba cột; người giữ vai trò Quản trị không có ô Tạo ở FIN-03 nên không tải được (Chính bước 7, QT-34 a b; câu hỏi mở 4)"
    - "Tệp không phải .xlsx hiện câu nêu tên tệp, tệp đổi đuôi hay hỏng hiện 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác', tệp thiếu một trong sáu cột bắt buộc hiện 'Tệp không đúng mẫu. Hãy tải tệp mẫu và nhập lại'; tệp quá 5.000 dòng hiện 'Tệp có 5.200 dòng, tối đa 5.000 dòng. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập'; tệp quá 5 MB hiện 'Tệp nặng 6 MB, tối đa 5 MB. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập'; tệp đúng mẫu mà không có dòng dữ liệu nào hiện 'Tệp không có dòng dữ liệu nào. Hãy nhập ít nhất một đối tác'; không trường hợp nào tạo lượt nhập (2a, 2b, 2c)"
    - "Lỗi hệ thống giữa chừng: lượt Thất bại, dòng đã chạy giữ kết quả, hiện 'Dừng ở dòng 3 của 8', vẫn có tệp lỗi; người tải mở lại màn hình thấy câu thất bại; nhập lại cùng tệp không tạo trùng, dòng không mã đã được tạo ở lượt trước thành Chờ chọn (3a, QT-16)"
    - "Nút 'Nhập từ Excel' ở màn danh bạ chỉ hiện với người có ô Tạo ở pháp nhân đang hoạt động và ghi số dòng đang Chờ chọn; còn dòng Chờ chọn thì nút này và mục 'Nhập danh bạ từ Excel' ở trang Danh mục mở thẳng thẻ 'Dòng chờ chọn', hết thì mở thẻ 'Lượt nhập' (điều kiện kích hoạt, mục Thẻ Dòng chờ chọn ý 7, QT-19 c)"
    - "Người không có ô Tạo mở thẳng trang nhập thấy 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên', trang không đọc dữ liệu, máy chủ ghi một dòng Bị từ chối; lệnh tải lên, lệnh chọn và mọi lệnh đọc lượt nhập, dòng chờ chọn gửi thẳng máy chủ cũng bị từ chối, kể cả với Quản trị và người có ô Sửa mà không có ô Tạo; đổi pháp nhân khi đang ở trang nhập thì trang không gửi lệnh nào ở pháp nhân mới (Điều kiện trước, QT-19 c, FIN-01 mục 6 dòng 11)"
```

## Open questions for PO

1. **(đã làm 2026-12-10) Mã nhóm ghi trong tệp có phân biệt chữ hoa, chữ thường không? (Q13)**
   Trả lời: không phân biệt, như Q13. Máy chủ đổi mã nhóm trong tệp sang chữ hoa trước khi so (PR #40, `f3f809c`). Câu hướng dẫn cột Nhóm của tệp mẫu không còn dặn gõ đúng hoa thường.

2. **(non-blocking) Giai đoạn 0 có phải lưu tệp gốc của lượt nhập không?**
   Why it matters: UC 4.6 bước 2 nói hệ thống lưu tệp gốc làm tệp đính kèm. Trang hiện đọc tệp ngay trên trình duyệt rồi chỉ gửi các dòng, nên máy chủ không có tệp để lưu; chưa có kho tệp đính kèm (US-01 để tệp đính kèm cho FIN-21). Plan không có quyết định nào về việc này.
   Best guess: để tới khi có kho tệp đính kèm. Khi đó trang gửi kèm tệp gốc và lượt nhập có nút tải lại tệp gốc. Làm ở task nào thì chờ chủ dự án quyết.
   BA trả lời ngày 30/12/2026 về nút này: chỉ người có ô Tạo mở được trang nhập, và nút "Tải tệp gốc" hiện khi người đó có thêm ô Sửa. Hình Bước 2 trên Figma vẽ Tổng giám đốc (chỉ có ô Xem) mở trang này thì không áp dụng.

3. **(đã làm 2026-12-10) "Bỏ qua dòng này" có ghi vào nhật ký thao tác (QT-18) không?**
   Trả lời: có, theo UC 4.6 bước 6. Mỗi lần bỏ qua ghi một dòng Sửa trên lượt nhập, kèm số dòng, kết quả trước, sau và lý do (PR #40, `f3f809c`).

4. **(đã trả lời 2026-12-30) Kết quả một lượt nhập có che số của đối tác cá nhân không? (Q31)**
   Why it matters: QT-34 a chỉ nêu thẻ Dòng chờ chọn. Bảng dòng, danh sách mã tự cấp và tệp lỗi chứa đúng số người dùng gõ trong tệp.
   Trả lời của BA cho tệp lỗi: người đã tải tệp lên và người có quyền Sửa nhận đủ số; người khác nhận tệp che cả ba cột Mã số thuế, Số giấy tờ, Số tài khoản; người giữ vai trò Quản trị luôn nhận bản che; vẫn cần quyền Tạo mới thấy nút "Tải tệp lỗi". Đã làm ở TASK-1297 (`427f7ee7`).
   Các phần khác giữ như cũ: thẻ Dòng chờ chọn che với mọi người; bảng dòng, danh sách mã tự cấp và danh sách dòng chưa thêm được tài khoản che với mọi người trừ người tải tệp lên. Màn hình không hiện ba số này ở các phần đó.

5. **(non-blocking) Dòng Tổ chức khớp mã số thuế hay số tài khoản với một đối tác cá nhân thì sao? (Q32)**
   Why it matters: số của dòng tổ chức mà hiện đủ thì người xem gợi ý biết được số đủ của cá nhân được gợi ý.
   Best guess (từ TASK-1297; câu này đã rời trang hỏi BA ngày 30/12/2026, dev làm theo đề xuất): che, chỉ hiện 4 số cuối như với đối tác loại Cá nhân, kể cả khi số gõ theo nhóm hoặc kèm chữ khác. Người tải tệp lên vẫn thấy đủ ở kết quả lượt nhập và tệp lỗi, người có ô Sửa thấy đủ ở tệp lỗi (câu hỏi mở 4). Dòng Tổ chức có ghi Số giấy tờ thì số đó cũng che, dù danh bạ chưa có ai mang số đó, vì chỉ cá nhân mới có số giấy tờ (Bảng 4.2 trường 16).

6. **(non-blocking) Nút đang gửi có nên giữ focus không? (Q18)**
   Why it matters: nút đang gửi bị khóa hẳn nên focus rơi về đầu trang, người dùng bàn phím phải đi lại từ đầu. Ba nút tải của trang nhập cũng vậy, và lỗi này có ở cả các màn ngoài FIN-03.
   Best guess (đang làm): giữ quy ước hiện có; nếu sửa thì sửa một lần cho nút của cả app.

7. **(đã trả lời 2026-12-09) Tệp mẫu gồm cột nào, dòng trùng mã xử lý thế nào? (Q7)**
   Trả lời: theo UC 4.6 của đặc tả v1.5. Tệp mẫu có các cột của Bảng 4.2 trừ trường 9, 10, 17, thêm bốn cột ngân hàng (21 cột). Dòng có mã đã tồn tại ghi Bỏ qua, không phải Lỗi; dòng trùng mã số thuế có gợi ý trùng nên ghi Chờ chọn. Mặc định cũ "trùng mã là lỗi" không dùng nữa.

8. **(non-blocking) Tệp nhập có cần cột Tên ngân hàng, Mã SWIFT cho tài khoản ở "Ngân hàng nước ngoài" không? (QT-27.1 d)**
   Why it matters: tệp mẫu 21 cột không có hai cột này. Dòng ghi "Ngân hàng nước ngoài" ở cột Ngân hàng thêm được đối tác nhưng không có tài khoản, kèm ghi chú ngân hàng không có trong danh mục (từ TASK-1299, trước đó là Lỗi).
   Best guess: không thêm ở giai đoạn 0; tài khoản nước ngoài khai ở trang chi tiết đối tác. Trang hướng dẫn của tệp mẫu đã nói rõ điều này (TASK-1299).

Last synced: 2026-12-30 (TASK-1297: lượt nhập không còn dòng cần xem lại, L26). Trước đó: 2026-12-30 (TASK-1297, theo BA trả lời ngày 30/12/2026: ai thấy đủ số trong tệp lỗi, lệnh đọc của trang nhập cần ô Tạo). Trước đó: 2026-12-30 (TASK-1297: câu của nhánh 2b, 2c, thứ tự lỗi trong một dòng, cột Có hoặc Không, lượt đang chạy, tải lên không có trả lời, che số cá nhân ở dòng Tổ chức, nút mở thẳng thẻ "Dòng chờ chọn"). Trước đó: 2026-12-30 (TASK-1299: mã cũ từ dòng nhập, mã số thuế để trống, dòng chưa thêm được tài khoản, ba câu khi tệp sai). Trước đó: 2026-12-10 (PR #34, #38, #40: bỏ qua dòng ghi nhật ký, mã nhóm không phân biệt hoa thường, gợi ý dùng chung với form thêm)
