```yaml
user_story:
  id: US-02-tai-khoan-ngan-hang
  group: fin-03
  title: "Khai báo tài khoản ngân hàng của đối tác"
  status: IN_PROGRESS
  sources:
    use_case: docs/product/release-0/fin-03/uc-4-05-khai-bao-tai-khoan-ngan-hang.md
    rules: "FIN-03 QT-07, QT-08, QT-13.3 b, QT-18, QT-19 c d e, QT-27.1 đến QT-27.3, QT-31, QT-32 b c, QT-34 a b c d; Bảng 4.5 trong uc-4-05-khai-bao-tai-khoan-ngan-hang.md; yêu cầu phi chức năng mục 6 trong examples-and-nfr.md; FIN-01 QT-16.2 (công ty ngừng hoạt động thì chỉ xem)"
    figma: "383:23894"
  tasky: [TASK-1126, TASK-1127, TASK-1296, TASK-1297, TASK-1299, TASK-1397]
  in_scope: "UC 4.5 cả máy chủ và màn hình: phần Tài khoản ngân hàng ở trang chi tiết đối tác; thêm, sửa, đặt mặc định, ngừng dùng, dùng lại, xoá tài khoản; luật tài khoản mặc định QT-07. Danh mục ngân hàng nạp bằng migration và ô chọn Ngân hàng (QT-31), kể cả dòng 'Ngân hàng nước ngoài' cho đối tác Nước ngoài (QT-27.1 d). Ô quyền, nhật ký, che số và lệnh 'Hiện' áp cho tài khoản ngân hàng. Gộp chép tài khoản sang đối tác giữ lại mà không làm mặc định (QT-07 b, QT-13.3 b)."
  out_of_scope: "Khoá ô Chủ tài khoản và chặn xoá tài khoản đã dùng trên chứng từ (4a, 6a, QT-27.2 c), tài khoản Ngừng dùng không chọn được trên chứng từ mới (QT-27.2 e): chưa có gì nối chứng từ với tài khoản của đối tác. Điền sẵn tài khoản mặc định trên phiếu chi, ủy nhiệm chi (Release 1). Báo cáo ngoại lệ hằng tháng (FIN-21, QT-27.3 b). Cơ chế chung của ô quyền, nhật ký, che số và nút 'Hiện' trên trang chi tiết (US-07). Tài khoản đi kèm dòng nhập Excel (QT-28 c, US-03). Thông báo gộp liệt kê tài khoản chuyển sang (QT-32 d, US-04)."
  depends_on: [US-01-danh-ba-doi-tac]
  acceptance_criteria:
    - "Phần Tài khoản ngân hàng ở trang chi tiết liệt kê tài khoản của đối tác với ngân hàng, số tài khoản, chủ tài khoản, chi nhánh, mặc định, trạng thái; tài khoản mặc định đứng đầu, rồi Đang dùng, Ngừng dùng ở cuối, mỗi nhóm theo thứ tự thêm; đối tác chưa có tài khoản thì hiện 'Chưa có tài khoản ngân hàng'; dưới bảng luôn có dòng gợi ý đổi số tài khoản (Chính, QT-27.2 b)"
    - "Ô Ngân hàng chọn từ danh mục nạp sẵn, tìm được theo tên viết tắt, tên đầy đủ, mã SWIFT, không phân biệt hoa thường và dấu; mỗi dòng hiện đủ ba thông tin đó; danh mục có thêm dòng 'Ngân hàng nước ngoài' (bước 2, QT-31 a c d)"
    - "Người có ô Sửa thêm được tài khoản; tài khoản lưu ở trạng thái Đang dùng; tài khoản đầu tiên của đối tác tự thành mặc định (bước 3, QT-07 b, QT-27.1 a)"
    - "Đối tác không có tài khoản mặc định thì tài khoản vừa thêm hoặc vừa dùng lại tự thành mặc định; ô Mặc định ở hộp thoại thêm đánh dấu sẵn, khoá, kèm lý do; dùng lại thì câu báo nêu tài khoản mặc định mới (bước 3, 5, QT-07 e)"
    - "Đối tác đã có chứng từ ghi sổ: thêm tài khoản, dùng lại một tài khoản mà nó thành mặc định, hoặc ngừng dùng tài khoản mặc định mà cờ chuyển sang tài khoản khác, thì câu báo có thêm 'Đã báo Tổng giám đốc'; máy chủ gửi thông báo kiểm soát cho từng Tổng giám đốc khi thêm tài khoản và khi tài khoản mặc định đổi, kể cả lần tự chuyển (bước 3, 5, 5a, QT-27.3 a, QT-32 b)"
    - "Đối tác đã có chứng từ ghi sổ: hai hộp 'Thêm tài khoản', 'Sửa tài khoản' hiện dòng nhắc 'Thêm hoặc đổi tài khoản mặc định sẽ báo ngay Tổng giám đốc. Hãy gọi xác minh với đối tác qua số điện thoại đã lưu trước khi lưu' (bước 2; câu hỏi mở 7)"
    - "Đánh dấu một tài khoản làm mặc định thì tài khoản mặc định cũ tự bỏ đánh dấu; đối tác có tối đa một tài khoản mặc định, kể cả khi nhiều lệnh chạy cùng lúc (3d, QT-07 a)"
    - "Cùng đối tác, cùng ngân hàng, cùng số tài khoản (không phân biệt chữ hoa, chữ thường) thì không lưu và hiện câu 3a, kể cả khi nhiều lệnh thêm chạy cùng lúc (3a, QT-08)"
    - "Thiếu ngân hàng, số tài khoản hoặc chủ tài khoản thì không lưu và hiện câu 3b. Số tài khoản gồm chữ không dấu và chữ số, tối đa 34 ký tự, ở mọi ngân hàng; chữ lưu dạng chữ hoa; có khoảng trắng ở giữa, dấu gạch, chữ có dấu hay quá 34 ký tự thì ô giữ nguyên chuỗi đã gõ, không lưu và hiện câu 3c đúng từng chữ (3b, 3c, QT-27.1 b)"
    - "Sửa chỉ đổi được chủ tài khoản, chi nhánh và ô Mặc định; ô Ngân hàng và Số tài khoản bị khoá, bấm vào thì hiện câu 4a; gọi thẳng máy chủ cũng không đổi được (bước 4, 4a, QT-27.2 a d)"
    - "Chủ tài khoản không trùng, không gần giống tên chính và các tên gọi khác của đối tác thì hỏi lại trước khi lưu, nút 'Không' giữ nguyên hộp thoại, nút 'Vẫn lưu' lưu; hộp 'Sửa tài khoản' chỉ hỏi khi ô Chủ tài khoản vừa bị đổi (3g, QT-27.1 e; câu hỏi mở 6)"
    - "Bỏ dấu 'Mặc định' ở hộp 'Sửa tài khoản' của tài khoản đang là mặc định thì lưu được; đối tác không còn tài khoản mặc định, dấu không tự chuyển sang tài khoản khác (bước 4; câu hỏi mở 5)"
    - "Người có ô Xoá ngừng dùng, dùng lại và xoá được tài khoản; ngừng dùng có câu hỏi của bước 5, xoá có câu hỏi của bước 6; là tài khoản mặc định thì cả hai câu hỏi nêu tài khoản sẽ thành mặc định, hoặc nói đối tác sẽ không còn tài khoản mặc định; tài khoản Ngừng dùng thì ô Mặc định bị khoá; mỗi lần làm xong hiện câu báo ở góc màn hình (bước 3, 5, 6, 5b)"
    - "Tài khoản mặc định bị ngừng dùng hoặc bị xoá thì tài khoản đang dùng được thêm sớm nhất tự thành mặc định; không còn tài khoản đang dùng thì đối tác không có tài khoản mặc định; ngừng dùng xong mà cờ chuyển thì câu báo có thêm dòng 'Tài khoản mặc định chuyển sang Techcombank, số cuối 0123' (bước 5, 5a, 6b, QT-07 c d)"
    - "Lưu, ngừng dùng, xoá hoặc dùng lại tài khoản kèm chuyển cờ mặc định mà máy chủ lỗi giữa chừng thì không dữ liệu nào đổi, màn hình hiện đúng câu của lệnh đó, ví dụ 'Ngừng dùng tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại' (3h, MSG-CHUNG-36)"
    - "Người không có ô Sửa không thấy 'Thêm tài khoản', 'Sửa'; người không có ô Xoá không thấy 'Ngừng dùng', 'Dùng lại', 'Xóa'; công ty đang làm việc ngừng hoạt động thì không có nút nào; gọi thẳng máy chủ khi thiếu ô thì bị từ chối và có một dòng nhật ký Bị từ chối (1a, QT-19 c d e, QT-27.1 a, FIN-01 QT-16.2)"
    - "Đối tác Nước ngoài chọn được 'Ngân hàng nước ngoài', nhập Tên ngân hàng, Mã SWIFT; thiếu thì hiện câu 3e; hai ô này khoá sau khi lưu; đối tác trong nước không chọn được dòng này (QT-27.1 d, 3c, 3e, 3f, Bảng 4.5 dòng 1a)"
    - "Tài khoản ở 'Ngân hàng nước ngoài' so trùng theo Mã SWIFT và số tài khoản; mã 11 ký tự có đuôi XXX coi như mã 8 ký tự (3a, QT-08; câu hỏi mở 8)"
    - "Tài khoản ở 'Ngân hàng nước ngoài' hiện tên ngân hàng đã gõ ở mọi chỗ; bảng tài khoản và hộp 'Sửa tài khoản' kèm mã SWIFT, ví dụ 'Deutsche Bank (DEUTDEFF)' (câu hỏi mở 9)"
    - "Số tài khoản của đối tác cá nhân hiện dạng che, chỉ 4 số cuối; của tổ chức hiện đủ; người có ô Sửa bấm 'Hiện' ở đầu thẻ thì xem đủ, bấm 'Ẩn' thì che lại; hộp 'Sửa tài khoản' luôn mở ra với số che, dù trang phía sau đang hiện đủ, và có nút 'Hiện' riêng; mỗi lần bấm 'Hiện' ghi một dòng nhật ký (QT-34 a b c d)"
    - "Mọi lần thêm, sửa, đổi mặc định, ngừng dùng, dùng lại, xoá tài khoản ghi nhật ký; nhật ký không có số tài khoản ở dạng rõ (QT-18)"
    - "Hai người sửa cùng một tài khoản: người lưu sau nhận câu nêu tài khoản, ai đổi, vai trò, lúc đổi (MSG-CHUNG-02), không lưu gì (mục 6 của examples-and-nfr.md)"
    - "Đối tác Đã gộp: phần Tài khoản ngân hàng chỉ đọc, máy chủ từ chối mọi lệnh ghi; gộp chép tài khoản sang đối tác giữ lại, không tài khoản chép nào là mặc định (điều kiện trước, QT-07 b, QT-13.3 b)"
```

## Open questions for PO

1. **(đã làm ở máy chủ 2026-12-10) Có làm dòng "Ngân hàng nước ngoài" ở giai đoạn 0 không (QT-27.1 d, QT-31 a)?**
   Trả lời: có, làm theo spec. Máy chủ đã làm ở PR #40: danh mục có dòng này, tài khoản lưu tên ngân hàng và mã SWIFT. Hộp thoại có hai ô Tên ngân hàng, Mã SWIFT từ TASK-1297.

2. **(non-blocking) Thêm lại đúng một tài khoản đang Ngừng dùng thì có cần câu báo riêng chỉ tới "Dùng lại" không?**
   Why it matters: hiện hộp thoại báo câu 3a "Tài khoản này đã có trong danh sách. Hãy kiểm tra lại ngân hàng và số tài khoản", dù người dùng gõ đúng; spec bắt câu 3a đúng từng chữ nên đổi câu cần BA quyết.
   Best guess: giữ câu 3a; người dùng tìm dòng Ngừng dùng và bấm "Dùng lại".

3. **(non-blocking) Trang của đối tác Đã gộp vẫn hiện tài khoản của nó là "Đang dùng": ẩn, thêm chú thích hay để nguyên?**
   Why it matters: đúng dữ liệu, nhưng người xem dễ tưởng tài khoản đó còn dùng được, trong khi đối tác giữ lại đã có bản chép.
   Best guess: để nguyên (Q17 của plan FIN-03).

4. **(non-blocking) Số tài khoản của đối tác cá nhân có phải mã hoá trong database như dữ liệu nhân viên của FIN-01 không?**
   Why it matters: QT-34 chỉ bắt che khi hiện; Luật Bảo vệ dữ liệu cá nhân áp dụng cả cho đối tác là cá nhân.
   Best guess: không mã hoá ở giai đoạn 0 (Q9 của plan FIN-03); số được che ở mọi câu trả lời và được mã hoá trong nhật ký.

5. **(đã trả lời 2026-12-30) Sửa tài khoản mà bỏ dấu "Mặc định" thì đối tác không còn tài khoản mặc định, hay dấu tự chuyển sang tài khoản khác?**
   Trả lời của BA: cho bỏ dấu, đối tác không còn tài khoản mặc định; khi chi tiền kế toán tự chọn tài khoản nhận. Code đã chạy như vậy từ trước (E03), TASK-1297 thêm test khi còn tài khoản khác đang dùng (E25, `ab99a3cf`).
   Còn lại cho TASK-1301: câu tin gửi Tổng giám đốc "Kế toán trưởng vừa bỏ dấu mặc định ở tài khoản Vietcombank, số cuối 7890 của DT00125 lúc 14:25 15/01/2027, làm việc ở Hoàn Long. DT00125 không còn tài khoản mặc định. Hãy xem lại nếu việc này không theo chỉ đạo". Hiện máy chủ đã gửi tin cho lần bỏ dấu, nhưng câu là "DT00125 (Công ty TNHH Vật tư Minh An) không còn tài khoản mặc định. Người thực hiện: …, lúc …", chưa nêu tài khoản vừa bỏ dấu, vai trò và pháp nhân.

6. **(đã quyết 2026-12-30, câu `1297-q3`) Sửa tài khoản mà không đụng ô Chủ tài khoản thì có hỏi lại khi tên chủ tài khoản khác tên đối tác không?**
   Trả lời: không hỏi. Chỉ hỏi khi thêm tài khoản, hoặc khi ô Chủ tài khoản vừa bị đổi: tên cũ đã được xác minh lúc thêm.

7. **(đã quyết 2026-12-30, câu `1297-q2`) Hộp "Sửa tài khoản" có hiện dòng nhắc gọi đối tác xác minh như hộp "Thêm tài khoản" không?**
   Trả lời: có. Hộp này cũng đổi được tài khoản mặc định và Tổng giám đốc cũng nhận tin.

8. **(đã quyết 2026-12-30, câu `1297-q4`) Mã SWIFT 8 ký tự và 11 ký tự của cùng một ngân hàng có tính là một khi so trùng tài khoản không?**
   Trả lời: tính là một khi mã 11 ký tự có đuôi XXX (hội sở). Mã chi nhánh khác, ví dụ DEUTDEFF500, là ngân hàng khác.

9. **(đã quyết 2026-12-30, câu `1297-q5`) Tài khoản ở ngân hàng nước ngoài hiện tên kế toán đã gõ hay hiện chữ "Ngân hàng nước ngoài"?**
   Trả lời: mọi chỗ hiện tên đã gõ; bảng tài khoản và hộp "Sửa tài khoản" kèm mã SWIFT.

Last synced: 2026-12-30 (TASK-1297: liên kết ở cuối dòng tài khoản, L14). Trước đó: 2026-12-30 (TASK-1297: thứ tự bảng ở bước 1). Trước đó: 2026-12-30 (TASK-1297: 3e, 3f, QT-08 ở ngân hàng nước ngoài). Trước đó: 2026-12-30 (TASK-1297: dòng nhắc ở bước 2). Trước đó: 2026-12-30 (TASK-1297: 3g). Trước đó: 2026-12-30 (TASK-1297, theo BA trả lời ngày 30/12/2026: bỏ dấu "Mặc định"). Trước đó: 2026-12-30 (TASK-1297: câu hỏi trước khi ngừng dùng, câu báo tài khoản mặc định chuyển sang đâu, "Hiện" trong hộp "Sửa tài khoản"). Trước đó: 2026-12-30 (TASK-1299: số tài khoản có chữ cái, tài khoản mặc định khi đang không có, câu khi lưu không thành công, "Đã báo Tổng giám đốc"). Trước đó: 2026-12-29 (TASK-1296: quy ước chung của FIN-03; TASK-1397: nút "Hiện"); 2026-12-10 (PR #34, #39, #40: ẩn nút theo ô quyền đã xong; máy chủ nhận "Ngân hàng nước ngoài" và chặn lưu đè)
