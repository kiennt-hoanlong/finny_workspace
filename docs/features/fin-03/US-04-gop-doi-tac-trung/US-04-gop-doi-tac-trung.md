```yaml
user_story:
  id: US-04-gop-doi-tac-trung
  group: fin-03
  title: "Gộp đối tác trùng qua đề xuất gộp"
  status: IMPLEMENTED
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-03.md mục 4.9 (bản v0.4.0, 29/12/2026)"
    rules: "FIN-03 QT-11.1, QT-13 (QT-13.1 đến QT-13.7), QT-14, QT-18, QT-19, QT-20, QT-21, QT-23, QT-24.1 e, QT-25, QT-32, QT-34; FIN-04 QT-44"
    figma: "383:23970"
  tasky: [TASK-1119, TASK-1120, TASK-1298]
  in_scope: "UC 4.9 cả máy chủ và màn hình: danh sách đề xuất gộp, trang so sánh hai đối tác, xác nhận hoặc từ chối, hộp thoại 'Đề xuất gộp' ở trang chi tiết. Ba cách sinh đề xuất của QT-23: lần rà hằng đêm lúc 01:00 và ngay khi lưu lệnh sửa đối tác, nút 'Đề xuất gộp', lựa chọn 'Không phải, thêm đối tác mới' khi có gợi ý trùng. Những gì chuyển sang đối tác giữ lại (tên gọi khác, tư cách, trường trống, nhóm, tài khoản ngân hàng, thiết lập theo pháp nhân, số giấy tờ khác, tệp đính kèm), trạng thái Đã gộp và bản chụp dữ liệu (QT-14). Thẻ Lịch sử gộp với 'Xem bản chụp' ở trang của hai đối tác (4.3 bước 6), nơi mở ra khi gộp xong (4.9 bước 7). Thông báo kiểm soát, tin nhắc gộp bên MISA và nhật ký của lần gộp."
  out_of_scope: "Hợp đồng, đơn hàng, liên kết với hệ thống ngoài (QT-20): Finny chưa có. Nhãn nút 'Danh sách đề xuất gộp (N)' làm ở TASK-1296. Báo cáo ngoại lệ hằng tháng (FIN-21). Tin Lark: tin gửi qua email cho tới khi nối Lark. Hộp gợi ý trùng trên form thêm đối tác (US-01). Ma trận ô quyền và cách che số của đối tác cá nhân (US-07); trang so sánh chỉ dùng lại cách che đó. Lấy lại mã của đối tác đã gộp qua yêu cầu đổi mã (US-05, để sau)."
  depends_on: [US-01-danh-ba-doi-tac]
  acceptance_criteria:
    - "Đề xuất gộp sinh ra theo ba cách: lần rà hằng đêm và ngay khi lưu lệnh sửa đối tác, nút 'Đề xuất gộp' của người có ô Tạo, lựa chọn 'Không phải, thêm đối tác mới' của người không phải kế toán; lần rà không đề xuất cặp đã ghi nhớ, cặp đang có đề xuất chờ hay đối tác Đã gộp, và chạy bù đêm bị lỡ (Kích hoạt, QT-23 b, d)"
    - "Mỗi cặp, theo thứ tự nào, chỉ có một đề xuất Chờ xác nhận: đề xuất lại cặp đang chờ thì mở đề xuất đó kèm câu báo theo vai trò, kể cả với chính người đã đề xuất; bấm lại trong cùng hộp sau khi lần đầu mất trả lời hoặc gặp lỗi hệ thống, mà đề xuất do chính lần đó tạo ra, thì vẫn nghe câu của lần đầu; cặp đã ghi nhớ vẫn đề xuất lại được bằng tay, lần từ chối cũ giữ nguyên (1d, 1a, QT-23 e, f, FIN-01 mục 6 dòng 7)"
    - "Chọn chính đối tác đang xem thì hiện câu báo 1a; ô chọn đối tác thứ hai không có đối tác Đã gộp (1a, 1b)"
    - "Danh sách đề xuất chờ xác nhận xếp cũ nhất trước, lọc trạng thái khác thì mới nhất trước; tìm được theo mã hoặc tên của một trong hai đối tác; cột Căn cứ liệt kê các dấu hiệu, để trống khi không có dấu hiệu nào, hai đối tác cùng Pháp nhân tương ứng thì ghi 'Mã số thuế (cùng Pháp nhân tương ứng)' (4.1 bước 7, 4.9 bước 1, QT-06 c); trang so sánh hiện hai đối tác cạnh nhau với căn cứ, số của cá nhân ở dạng che (QT-34), chọn sẵn đối tác tạo trước, có chữ đỏ 'Gộp không hoàn tác được' và dòng nhắc sửa, hủy bút toán đã ghi sổ của đối tác bị gộp trước khi gộp; danh sách trống có hai câu, khi không còn đề xuất nào chờ và khi lọc không ra (Chính bước 1, 2, 4.1 bước 7)"
    - "Chỉ người giữ vai trò Kế toán hoặc Kế toán trưởng tại công ty đang làm việc, khi công ty đó đang hoạt động, mới xác nhận hay từ chối; người khác vẫn xem và tạo được đề xuất nhưng không thấy hai nút quyết (1c, QT-19 f)"
    - "Xác nhận gộp cần gõ đúng mã đối tác bị gộp, không phân biệt chữ hoa, chữ thường và khoảng trắng hai đầu (BA-Q-027); khác mã số thuế hoặc số giấy tờ thì có cảnh báo đỏ và phải ghi nội dung xác minh; khác ô Công ty trong nhóm thì không gộp được nhưng vẫn từ chối được (3c, 2a, 2b, 3b, 2c, QT-13.1, QT-13.2)"
    - "Gộp xong, đối tác giữ lại có thêm tên và tên gọi khác, tư cách, nhóm đang dùng, tài khoản ngân hàng kể cả ở ngân hàng nước ngoài (không làm mặc định), thiết lập theo pháp nhân, số giấy tờ khác và tệp đính kèm mà nó chưa có (tệp giữ nguyên người và ngày tải, đối tác bị gộp vẫn còn liên kết cũ), các trường trống được điền, cái đã có giữ nguyên; đối tác bị gộp chuyển Đã gộp, ghi đối tác giữ lại, không sửa hay đổi mã được nữa (Chính bước 4, 5, 7, QT-13.3, QT-14 a, d)"
    - "Đối tác đã gộp vào đối tác bị gộp từ trước trỏ sang đối tác giữ lại; đề xuất chờ khác và yêu cầu đổi mã Chờ duyệt của đối tác bị gộp tự bị từ chối, người gửi yêu cầu nhận tin trừ khi tài khoản đã bị khóa (Chính bước 6, QT-13.5, QT-13.6, QT-24.1 e)"
    - "Gộp không sửa bút toán đã ghi sổ. Trên sổ chi tiết, bảng cân đối số phát sinh và số dư theo đối tượng, kỳ đã khóa lúc xác nhận gộp, xét riêng từng pháp nhân, vẫn hiện đối tác bị gộp theo mã gốc; kỳ khác quy về đối tác giữ lại, dù khóa hay mở sau đó; khoảng có ít nhất một kỳ chưa khóa lúc gộp thì cả khoảng quy về đối tác giữ lại; gộp nối tiếp thì kỳ đã khóa lúc gộp lần sau hiện như trước lần gộp đó (QT-13.4 a b, QT-13.5, FIN-13 QT-37)"
    - "Trang của đối tác bị gộp và đối tác giữ lại có thẻ Lịch sử gộp, mỗi lần gộp một dòng, mới nhất ở trên: thời điểm, hai đối tác kèm liên kết, căn cứ, người xác nhận, nội dung xác minh, số chứng từ đã chuyển. 'Xem bản chụp' mở dữ liệu của đối tác bị gộp như trước lúc gộp, chỉ đọc, số của cá nhân ở dạng che, và danh sách chứng từ đã chuyển; chứng từ đã xóa hoặc ở pháp nhân người xem không có quyền Xem thì chỉ đếm (4.3 bước 6, QT-14 e f, QT-19 b, QT-34 a)"
    - "Gộp xong thì mở trang của đối tác giữ lại tại thẻ Lịch sử gộp, báo kết quả và nhắc gộp bên MISA. Kế toán trưởng của công ty cần nhắc nhận một tin cùng nội dung, kèm đường dẫn; không còn Kế toán trưởng thì Tổng giám đốc nhận (Chính bước 7, QT-13.7 c, QT-14 e, FIN-04 QT-44)"
    - "Mỗi Tổng giám đốc đang hoạt động nhận một thông báo kiểm soát, tài khoản chuyển sang chỉ ghi ngân hàng (cả tên ngân hàng gõ tay) và 4 số cuối. Lần gộp lệch danh tính có dấu riêng ở tiêu đề và dòng đầu, kèm đường dẫn, không có nội dung xác minh. Mọi thao tác ghi nhật ký, kể cả lần từ chối (Chính bước 8, QT-13.7 b, QT-18, QT-32)"
    - "Gõ mã của đối tác bị gộp vào ô tìm kiếm thì ra đối tác giữ lại kèm dòng 'DT00131 đã gộp vào đối tác này'; lọc trạng thái Đã gộp thì ra chính các đối tác bị gộp (QT-14 b, c)"
    - "Từ chối phải có lý do, cặp đó thành cặp đã ghi nhớ, xong thì về danh sách đề xuất và hiện câu báo; hai người quyết cùng lúc, hay một đối tác nằm trong hai đề xuất được xác nhận cùng lúc, thì chỉ một lần qua, người sau nhận báo đã được quyết; lỗi giữa chừng thì không gì thay đổi, màn hình nói vậy khi đã đọc lại thấy đề xuất vẫn chờ; gộp xong mà mất trả lời thì vẫn hiện kết quả (3a, 4a, QT-23 d, FIN-01 mục 6 dòng 7)"
```

## Open questions for PO

1. **(non-blocking) Trang của đối tác đã gộp có nên hiện tài khoản ngân hàng của nó là "Đang dùng" không? (Q17)**
   Why it matters: khi gộp, tài khoản được chép sang đối tác giữ lại và bản của đối tác bị gộp giữ nguyên, nên người xem trang cũ dễ tưởng tài khoản đó còn dùng được để chi.
   Best guess: để nguyên như hiện nay (kiennt), vì đối tác Đã gộp không chọn được trên chứng từ.

2. **(đã làm 2026-12-30, TASK-1297) Gộp hai đối tác mà đối tác bị gộp mang mã đang dùng bên MISA thì sao? (Q19)**
   Trả lời: giữ đối tác nào cũng được. Đối tác giữ lại lấy lại mã đó qua yêu cầu đổi mã (UC 4.10 bước 3a, US-05 R03).

Last synced: 2026-12-30 (TASK-1298: Lịch sử gộp, 4.3 bước 6, 4.9 bước 7). Trước đó: 2026-12-30 (TASK-1298: tệp đính kèm của đối tác bị gộp, QT-13.3 a). Trước đó: 2026-12-30 (TASK-1297: 1e). Trước đó: 2026-12-30 (TASK-1297: 4.1 bước 7, 4.9 bước 1). Trước đó: 2026-12-30 (TASK-1297: câu hỏi 2 đã làm, US-05 R03). Trước đó: 2026-12-29 (TASK-1300: sổ và báo cáo sau khi gộp, QT-13.4 b). Trước đó: 2026-12-29 (TASK-1298: đặc tả v0.4.0, bước 2, 7, ngoại lệ 1d, 4a; phần chưa làm của bước 4, bước 7 và 4.1 bước 7). Trước đó: 2026-12-10 (develop a9645ab: màn hình gộp PR #37, nhắc MISA theo QT-44, dấu lệch danh tính, ngân hàng nước ngoài; status IMPLEMENTED)
