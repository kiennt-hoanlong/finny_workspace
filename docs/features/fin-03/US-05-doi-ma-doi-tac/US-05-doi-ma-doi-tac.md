```yaml
user_story:
  id: US-05-doi-ma-doi-tac
  group: fin-03
  title: "Đổi mã đối tác qua hai bước duyệt"
  status: IMPLEMENTED
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-03.md mục 4.10 (bản v0.4.0, 29/12/2026)"
    rules: "FIN-03 QT-01, QT-02, QT-18, QT-19, QT-24 (QT-24.1 đến QT-24.4), QT-25, QT-32; QT-13.6 a cho nhánh 6a; FIN-04 QT-44"
    figma: "383:23986"
  tasky: [TASK-1124, TASK-1125, TASK-1380, TASK-1298]
  in_scope: "UC 4.10 cả máy chủ và màn hình: hộp thoại Đổi mã ở trang chi tiết và đường dẫn mở thẳng hộp đó (`/catalogs/partners/:id/change-code`), dòng báo yêu cầu đang chờ, trang yêu cầu với hai bước duyệt, duyệt, từ chối kèm lý do, rút yêu cầu; mục 'Đề nghị chờ tôi duyệt'. Các bước xác định theo vai trò của người gửi tại công ty đang làm việc lúc gửi, bước Kế toán trưởng chuyển sang Tổng giám đốc khi không còn ai khác giữ vai trò hoặc sau hai lần nhắc, bước Tổng giám đốc chuyển về Hoàn Long, rồi công ty còn lại, khi công ty của yêu cầu không còn Tổng giám đốc nào khác duyệt được, hết người khác thì về người đã duyệt bước Kế toán trưởng rồi tới người gửi. Tin tới lượt, kể cả khi bước tự chuyển; nhắc duyệt lúc 08:00 theo 'Số ngày nhắc lại' của công ty (FIN-02, mặc định 5 ngày); tin nhắc đổi mã bên MISA. Mã cũ giữ cho đối tác và vẫn tìm ra. Thông báo kiểm soát và nhật ký của lần đổi mã. Yêu cầu tự bị từ chối khi đối tác bị gộp hoặc bị xóa."
  out_of_scope: "Sổ chi tiết in theo mã tại thời điểm ghi (QT-25 a, FIN-13). Báo cáo ngoại lệ hằng tháng (FIN-21): lần chuyển bước trong lúc chờ, lần duyệt trùng người gửi hoặc trùng người đã duyệt bước trước chỉ ghi nhật ký, có dấu để báo cáo đọc; bước đã chuyển ngay lúc gửi, hoặc ngay khi bước trước vừa được duyệt, thì đọc từ các lượt ở `partner_code_change_turns`. Tin Lark (FIN-04): tin gửi qua email cho tới khi nối Lark. Ma trận ô quyền (US-07)."
  depends_on: [US-01-danh-ba-doi-tac, US-04-gop-doi-tac-trung]
  acceptance_criteria:
    - "Người có ô Sửa ở công ty đang làm việc gửi được yêu cầu đổi mã với mã mới và lý do; mã của đối tác chưa đổi, trang chi tiết hiện dòng yêu cầu đang chờ và nút 'Đổi mã' bị khóa; mỗi đối tác chỉ có một yêu cầu chờ (Chính bước 1 đến 3, 3c, QT-24.1)"
    - "Mã mới đang được dùng, là mã cũ của đối tác khác hoặc mã của đối tác đã xóa thì không gửi được; mã cũ của chính đối tác, mã đang mang và mã cũ của đối tác đã gộp vào nó thì gửi được và vẫn qua đủ bước, đổi xong thì gõ mã đó chỉ ra đối tác giữ lại còn đối tác Đã gộp vẫn mang mã đó; mã dài quá 30 ký tự, mã có ký tự không hợp lệ hay thiếu lý do thì báo đúng câu và hộp thoại giữ dữ liệu đã nhập (3a, 3b, QT-01, QT-02)"
    - "Yêu cầu thuộc công ty đang làm việc của người gửi lúc gửi; Kế toán trưởng rồi Tổng giám đốc của công ty đó duyệt lần lượt; bước nào người gửi giữ vai trò thì bỏ qua; người gửi không duyệt yêu cầu của mình, một người không duyệt cả hai bước khi còn người khác duyệt được, và trang yêu cầu nói rõ vì sao với người đó (Chính bước 4, 5, 4b, 4d, 5b, QT-24.2, QT-24.3)"
    - "Đã đi hết thứ tự các công ty mà bước Tổng giám đốc không còn ai khác duyệt được thì người đã duyệt bước Kế toán trưởng, rồi tới người gửi, duyệt đúng một lần ở bước đó: thấy nút 'Duyệt', nhận lời nhắc, và nhận tin tới lượt khi yêu cầu vừa gửi, bước trước vừa xong hoặc bước vừa chuyển (câu hỏi 7); mã chỉ đổi sau lần duyệt này, lần duyệt có dấu riêng trong nhật ký cho báo cáo ngoại lệ (4g, QT-24.2 d, QT-24.3 e, QT-32 e)"
    - "Công ty không còn Kế toán trưởng nào khác người gửi, hoặc bước Kế toán trưởng đã nhắc hai lần, thì bước đó chuyển sang Tổng giám đốc; công ty không còn Tổng giám đốc nào khác duyệt được thì chuyển cho Tổng giám đốc Hoàn Long rồi công ty còn lại, bỏ qua công ty ngừng hoạt động; người nhận bước nhận tin tới lượt (trễ tối đa 5 phút); lần chuyển trong lúc chờ ghi nhật ký, còn chuyển ngay lúc gửi hoặc ngay khi bước trước vừa được duyệt thì lưu ở `partner_code_change_turns`; không yêu cầu nào tự qua mà không ai duyệt; không công ty đang hoạt động nào còn Tổng giám đốc thì yêu cầu giữ Chờ duyệt cho tới khi có người được gán vai trò (4e, 5c, QT-24.2 b, e, QT-24.4 c)"
    - "Tới lượt một bước thì mọi người duyệt được bước đó nhận tin kèm đường dẫn mở thẳng yêu cầu; chờ quá 'Số ngày nhắc lại' của công ty thì nhắc, cứ chừng ấy ngày một lần, ghi tổng số ngày đã chờ; người gửi không nhận tin tới lượt và lời nhắc, trừ trường hợp 4g (Chính bước 3, 4, 4c, QT-24.4)"
    - "Duyệt xong các bước cần có, đối tác mang mã mới, mã cũ được lưu và gõ vào ô tìm kiếm vẫn ra đối tác; màn hình người duyệt cuối hiện lời nhắc đổi mã bên MISA, đã rời trang thì hiện ở góc màn hình. Người gửi và Kế toán trưởng mỗi người nhận một tin kèm đường dẫn, người trùng nhau chỉ nhận một, không nhắc lại; không còn Kế toán trưởng thì Tổng giám đốc nhận (Chính bước 6, 8, 8a, QT-25, FIN-04 QT-44)"
    - "Từ chối phải có lý do; yêu cầu chuyển Từ chối, mã giữ nguyên, người gửi nhận tin trừ khi tài khoản đã bị khóa; người gửi rút được yêu cầu còn chờ sau khi xác nhận, mã giữ nguyên (4a, 5a, 3d, QT-24.1 c, e)"
    - "Đối tác bị gộp khi yêu cầu còn chờ thì yêu cầu tự chuyển Từ chối với lý do 'Đối tác đã gộp vào ...' và người gửi nhận tin, trừ khi tài khoản đã bị khóa; đối tác bị xóa cũng vậy, trang yêu cầu nêu mã đã bị xóa và không dẫn tới trang đối tác; đối tác Đã gộp không gửi đổi mã được, mở thẳng đường dẫn đổi mã thì hiện câu nêu đối tác giữ lại (3e, 6a, 6b, QT-12 c, QT-13.6 a, QT-24.1 d, e)"
    - "Công ty của yêu cầu ngừng hoạt động thì yêu cầu giữ Chờ duyệt, không ai duyệt, từ chối hay rút được, màn hình hiện câu 4f và việc nhắc tạm dừng, chạy tiếp khi công ty hoạt động lại (4f, QT-24.2 g)"
    - "Người duyệt mở yêu cầu từ tin, mục 'Đề nghị chờ tôi duyệt' hoặc trang chi tiết đối tác mà không cần ô quyền hay đổi công ty đang làm việc; nút 'Duyệt' xét theo vai trò tại công ty của yêu cầu (QT-24.2 f, Kiểm thêm 1)"
    - "Mã có hiệu lực thì mỗi Tổng giám đốc đang hoạt động nhận một thông báo kiểm soát; gửi, duyệt, từ chối, rút và lần chuyển bước trong lúc chờ đều ghi nhật ký (Chính bước 7, QT-18, QT-32)"
    - "Hai người quyết cùng lúc, lần duyệt cuối cùng lúc với lần rút, trang mở từ trước, hay mã mới bị lấy trong lúc chờ: chỉ một việc qua, người sau nhận báo, và không mã nào thuộc hai đối tác. Lỗi giữa chừng ở lần duyệt cuối thì không gì thay đổi, yêu cầu vẫn chờ, màn hình nói vậy khi đã đọc lại yêu cầu; duyệt xong mà mất trả lời thì vẫn hiện kết quả (6c, QT-01, yêu cầu phi chức năng, FIN-01 mục 6 dòng 7)"
```

## Open questions for PO

1. **(non-blocking) Đổi mã khi đối tác chưa có chứng từ có cần duyệt không? (Q1)**
   Why it matters: nếu không cần thì đối tác mới tạo nhầm mã được sửa ngay, không phải chờ hai người duyệt.
   Best guess: mọi lần đổi mã đều qua duyệt, như mục đã chốt ngày 04/12 và QT-24.1 a.

2. **(non-blocking) Danh bạ dùng chung hai công ty: Kế toán trưởng và Tổng giám đốc của công ty nào duyệt? (Q3)**
   Why it matters: một người giữ vai trò ở cả Hoàn Long và Mindra; chọn sai công ty thì người duyệt sai.
   Best guess: công ty đang làm việc của người gửi, chốt lúc gửi, khớp QT-24.2 a.

3. **(non-blocking) Người gửi là Tổng giám đốc mà công ty không còn Kế toán trưởng nào khác thì ai duyệt? (Q16)**
   Why it matters: bước Tổng giám đốc tự bỏ qua, bước Kế toán trưởng chuyển sang bước Tổng giám đốc, nên theo chữ của spec không còn ai duyệt và yêu cầu tự qua.
   Best guess: không để yêu cầu tự qua; chuyển cho Tổng giám đốc Hoàn Long, hoặc Tổng giám đốc công ty còn lại nếu người gửi là Tổng giám đốc Hoàn Long (kiennt, máy chủ đã làm theo).
   Trả lời: không để yêu cầu tự qua (QT-24.3 e của đặc tả v0.4.0, BA-Q-045, BA-Q-046). Bước Tổng giám đốc tìm một Tổng giám đốc khác của chính công ty đó trước, rồi Hoàn Long, rồi công ty còn lại. Không còn ai khác thì người gửi duyệt một lần ở bước này (4g, TASK-1298).

4. **(đã làm 2026-12-30, TASK-1297) Đối tác có lấy lại được mã của đối tác đã gộp vào nó không? (Q19)**
   Trả lời: có, theo QT-01 ngoại lệ thứ nhất và UC 4.10 bước 3a. Hai đối tác khi đó mang chung một mã, nên `partners.code` chỉ còn duy nhất giữa các đối tác chưa gộp. Mã cũ của đối tác đã gộp cũng lấy được: sơ đồ của UC 4.10 ghi "Mã cũ của chính đối tác hoặc của đối tác đã gộp vào nó thì được gửi".

5. **(non-blocking) Bước đã chuyển đi vì không còn người giữ vai trò, nay có người hoạt động lại, thì bước có quay về không?**
   Why it matters: spec chỉ nói chiều chuyển đi (QT-24.2 b, e). Máy chủ tính bước theo người đang giữ vai trò, nên bước quay về và báo lại người đó (TC E15).
   Best guess: giữ như máy chủ đang làm; bước đã chuyển sau hai lần nhắc thì không quay về. Đã ghi thành mặc định Q41 của plan FIN-03, chờ BA xác nhận.

6. **(non-blocking) Mã đối tác nhận những ký tự nào? (Q34)**
   Why it matters: QT-02 a chỉ kiểm không trùng và tối đa 30 ký tự, nhưng máy chủ từ chối mã có dấu cách hoặc dấu tiếng Việt (TC R04).
   Best guess: giữ chặt `PARTNER_CODE_PATTERN` (chữ in hoa, số, `.`, `_`, `-`) như mặc định của plan FIN-03; nới về sau vẫn tương thích.
   Trả lời: QT-02 a của đặc tả v0.4.0 chốt đúng bộ ký tự này, mã không có khoảng trắng; câu báo là MSG-CHUNG-19 (TC R04). Code còn đòi ký tự đầu là chữ hoặc số nên không nhận mã như "-KH01"; đặc tả không nói tới ký tự đầu, chờ quyết.

7. **(non-blocking) Người duyệt thay đổi mà bước vẫn ở đúng công ty đó thì có gửi tin tới lượt không?**
   Why it matters: QT-24.4 c chỉ gửi tin lúc yêu cầu vừa gửi, lúc bước trước vừa xong và lúc chuyển bước. Ví dụ Hoàn Long có hai Tổng giám đốc, một người là người gửi; người kia bị khóa thì người gửi duyệt được (4g) nhưng bước không chuyển đi đâu. Tương tự khi người mới được giao vai trò ở công ty đang chờ.
   Best guess: không gửi tin riêng. Người đó thấy yêu cầu ở mục "Đề nghị chờ tôi duyệt" và nhận lời nhắc kế tiếp; trước đó không có ai để nhắc thì lời nhắc đến ngay lần chạy 08:00 kế tiếp. Muốn gửi thì phải lưu thêm đã báo cho ai ở `partner_code_change_turns`.

Last synced: 2026-12-30 (TASK-1297: lấy lại mã của đối tác đã gộp vào nó, 3a, QT-01). Trước đó: 2026-12-29 (TASK-1298: đặc tả v0.4.0, bước 8, ngoại lệ 3e, 4d, 4g, 6b, 6c; màn hình đã ở `develop` nên status IMPLEMENTED). Trước đó: 2026-12-11 (`9d882fe`: báo bước tự chuyển trong vòng 5 phút, Q40; câu hỏi 5 theo Q41)
