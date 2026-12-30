```yaml
user_story:
  id: US-01-danh-ba-doi-tac
  group: fin-03
  title: "Xem, tìm, thêm, sửa và xem chi tiết đối tác; nhóm đối tác; đối tác nội bộ"
  status: IN_PROGRESS
  sources:
    use_case: "docs/product/release-0/fin-03/uc-4-01-xem-danh-sach-va-tim-doi-tac.md, docs/product/release-0/fin-03/uc-4-02-them-va-sua-doi-tac.md, docs/product/release-0/fin-03/uc-4-03-xem-chi-tiet-doi-tac.md"
    rules: "FIN-03 QT-01 đến QT-06, QT-09, QT-13.3 f, QT-14, QT-17, QT-19, QT-21 đến QT-23, QT-25 b, QT-26, QT-35; yêu cầu phi chức năng Tìm kiếm và Hai người sửa cùng lúc (examples-and-nfr.md)"
    figma: "383:23692, 383:23708, 383:23724"
  tasky: [TASK-1111, TASK-1112, TASK-1113, TASK-1114, TASK-1115, TASK-1116, TASK-1117, TASK-1118, TASK-1296, TASK-1297, TASK-1299, TASK-1397]
  in_scope: "UC 4.1 trừ bước 6 (xuất Excel) và bước 7 (nút Đề xuất gộp), gồm nhánh 3a, 3b, 3c, 4a, 4b. UC 4.2 cả thêm và sửa, gồm hộp gợi ý trùng trên biểu mẫu thêm (5e, QT-21, QT-22), đánh dấu công ty trong nhóm (QT-06), lý do khi đối tác đã ghi sổ (S3a, S3b, QT-26 a b), tên cũ của đối tác đã ghi sổ thành tên gọi khác (QT-26 c) và tư cách còn số dư (S3c, QT-26 e). UC 4.3 phần thông tin chung, mã cũ và nút 'Xóa' của nó, tên gọi khác, lịch sử thay đổi, nút theo quyền, nhánh 1a và 1c. Đối tác Khách lẻ nạp sẵn (QT-37 a, e; QT-04 d). Nhóm đối tác (QT-35): API, hộp thoại quản lý nhóm, ô nhóm trên biểu mẫu. Phần máy chủ: bảng dữ liệu, kiểu dùng chung và mã lỗi, API đối tác, nhóm, pháp nhân trong nhóm, tên gọi khác, gợi ý trùng khi thêm và rà trùng ngay sau khi sửa. Kiểm ô quyền FIN-03 trên các trang và lệnh của story này. Câu báo khi hai người sửa cùng một đối tác."
  out_of_scope: "Tài khoản ngân hàng của đối tác và danh mục ngân hàng (US-02-tai-khoan-ngan-hang). Nhập danh bạ từ Excel (US-03-nhap-tu-excel). Danh sách đề xuất gộp, rà trùng hằng đêm, gộp đối tác và phần Lịch sử gộp (US-04-gop-doi-tac-trung). Đổi mã và nhánh 1b của UC 4.3 (US-05-doi-ma-doi-tac). Tạo nhanh trên chứng từ, thiết lập theo pháp nhân, ngừng dùng, dùng lại và xóa đối tác (US-06-tao-nhanh-thiet-lap-va-xoa; UC 4.4, 4.7, 4.8). Ma trận ô quyền FIN-03, nhật ký thao tác, báo cáo ngoại lệ và thông báo cho CEO, che số của đối tác cá nhân và nút Hiện, xuất Excel (US-07-phan-quyen-nhat-ky-va-che-so). Tệp đính kèm (FIN-21). Nguồn tạo Đồng bộ (chưa có chức năng đồng bộ). Lần đổi tên đối tác đã ghi sổ vào báo cáo ngoại lệ (QT-26 d, QT-32 e): báo cáo thuộc FIN-21. Công nợ theo từng đối tác (giai đoạn 2)."
  depends_on: [FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Danh sách mặc định hiện đối tác Đang dùng, xếp theo mã tăng dần, 50 dòng một trang; chuyển trang bằng nút 'Trước', 'Sau' và ô số trang; bấm tiêu đề cột Mã hoặc Tên để sắp tăng, bấm lần nữa để sắp giảm, tên theo thứ tự chữ cái tiếng Việt; mỗi dòng có mã, tên, mã số thuế, tư cách, điện thoại, nguồn tạo, trạng thái; từ khóa, bộ lọc, trang và cách sắp nằm trên đường dẫn (Chính bước 1, 2, 5)"
    - "Ô tìm kiếm tìm trong mã, mã cũ (kể cả mã lưu từ dòng nhập Excel), mã đã gộp, tên, tên viết tắt, tên gọi khác, mã số thuế, không phân biệt hoa thường và dấu. Người có quyền Sửa, trừ người giữ vai trò Quản trị, tìm thêm theo số giấy tờ, số tài khoản, điện thoại, email, kèm dòng giải thích (Chính bước 3, QT-25 b, Q29)"
    - "Lọc được theo tư cách, trạng thái, nguồn tạo, công ty trong nhóm, nhóm, ngày tạo; bộ lọc hiện sẵn dưới ô tìm kiếm, không có nút để mở; 'Xóa bộ lọc' đưa mọi điều kiện lọc về mặc định và giữ từ khóa (Chính bước 4, QT-17, QT-35)"
    - "Không có kết quả thì mọi người thấy 'Không tìm thấy kết quả phù hợp', người có quyền Thêm có thêm nút 'Thêm đối tác'; gõ mã đã gộp thì ra đối tác giữ lại, gõ mã cũ thì ra đối tác đang mang mã mới, đều kèm dòng giải thích; lọc Đã gộp thì mỗi dòng có đối tác giữ lại (3a, 3b, 3c, 4a, QT-14)"
    - "Chuyển sang công ty không có quyền Xem thì menu ẩn, trang về trang chủ, không đọc thêm gì; mở trang khi thiếu ô quyền thì hiện câu báo không có quyền và máy chủ ghi một dòng Bị từ chối; mỗi nút chỉ hiện với người có đúng ô quyền (4b, UC 4.3 bước 4 và nhánh thất bại, QT-19)"
    - "Thêm đối tác: để trống mã thì được cấp DT và 5 chữ số; mã gõ tay được bỏ khoảng trắng, đổi chữ hoa, không trùng mã đang dùng, mã cũ (kể cả mã lưu từ dòng nhập Excel) hay mã của đối tác đã xóa; lưu xong báo 'Đã thêm đối tác …' rồi mở trang chi tiết (Chính bước 1 đến 6, QT-01, QT-02, Q13)"
    - "Biểu mẫu kiểm trường bắt buộc, tư cách, mã số thuế theo loại đối tác và ô Nước ngoài, hiện đúng câu 5a đến 5d và không lưu khi sai; mỗi lần bấm Lưu chỉ một câu: kiểm theo thứ tự 5a đến 5e, mọi ô sai của nhóm đầu tiên đỏ, câu ở ô đứng trước trong bảng 4.2; ô Số giấy tờ chỉ có với cá nhân (5a đến 5d, QT-03, QT-04, BA-Q-085)"
    - "Có gợi ý trùng thì hỏi 'Có phải là …?' với ba nút: 'Dùng đối tác này' lưu tên vừa gõ thành tên gọi khác, chỉ cần quyền Thêm, trừ khi tên chuẩn hóa trùng tên đối tác đã mang, hiện 'Đã dùng DT00125. Tên Cty Minh An được lưu làm tên gọi khác' (đã mang tên ấy thì chỉ 'Đã dùng DT00125'), và hỏi bổ sung thông tin còn thiếu với người có quyền Sửa; 'Không phải, thêm đối tác mới' ghi nhớ cặp nếu người chọn là kế toán, tạo đề xuất gộp nếu không phải; 'Sửa lại' giữ dữ liệu đã nhập; đối tác Ngừng dùng, kể cả vừa bị ngừng dùng, thì hỏi dùng lại trước (5e, QT-21, QT-22)"
    - "Đánh dấu Công ty trong nhóm thì phải chọn một pháp nhân đang hoạt động; nhiều đối tác trỏ được cùng một pháp nhân (bảng 4.2 trường 9, 10, QT-06)"
    - "Sửa đối tác: ô mã luôn khóa; luật chỉ kiểm khi trường nó đọc thay đổi; ô Mã số thuế đang trống từ trước thì để trống được, đã có thì không xóa được với tổ chức trong nước; sửa xong có dấu hiệu trùng thì vẫn lưu, tạo đề xuất gộp và hiện câu báo của bước 4; đối tác đã gộp không sửa được: mở thẳng đường dẫn sửa thì trang chi tiết hiện câu S2a kèm liên kết tới đối tác giữ lại, không có biểu mẫu; bị gộp trong lúc đang gõ thì biểu mẫu giữ chữ đã gõ, bấm Lưu thì hiện câu đó (Luồng sửa, S2a, QT-04 a, QT-14 a, QT-23 b)"
    - "Đối tác đã có bút toán ghi sổ: đổi mã số thuế đã có, loại đối tác hoặc ô Nước ngoài thì biểu mẫu hiện ô 'Lý do' bắt buộc, tối đa 1.000 ký tự; để trống thì hiện 'Chưa nhập Lý do. Hãy nhập Lý do', không lưu; bổ sung mã số thuế đang trống thì không hỏi; máy chủ kiểm lại và ghi lý do vào nhật ký (S3a, QT-26 a, QT-38)"
    - "Đối tác Khách lẻ (mã KHACH-LE, nguồn tạo Nạp sẵn) do lệnh cập nhật dữ liệu nạp sẵn thêm một lần; trang của nó không có nút Đề xuất gộp, Xóa; mã số thuế không bị kiểm; không vào gợi ý trùng và lượt rà trùng (QT-37, QT-04 d, 4.3 1c)"
    - "Mã tự cấp qua DT99999 thì dùng 6 chữ số và đi tiếp, ví dụ DT100000 rồi DT100001 (QT-02 g)"
    - "Đối tác đã có bút toán ghi sổ: đổi tên thì cũng phải nhập 'Lý do' như trên; lưu được thì tên cũ thành tên gọi khác có nguồn 'Đổi tên', không xóa được, tìm theo tên cũ vẫn ra đối tác; tên mới chỉ khác chữ hoa, chữ thường hay khoảng trắng thì không thêm tên gọi khác (S3b, QT-26 b, c)"
    - "Đối tác còn số dư hoặc bút toán chưa ghi sổ trên tài khoản phải thu thì không bỏ được tư cách Khách hàng, trên tài khoản phải trả thì không bỏ được tư cách Nhà cung cấp; mỗi pháp nhân còn số dư hiện một câu, có số tiền hay không tùy vai trò của người sửa ở pháp nhân đó (S3c, QT-26 e, QT-11.1 b)"
    - "Trang chi tiết hiện thông tin chung đủ các trường của bảng 4.2 cùng nguồn tạo, ngày tạo, mã cũ, số giấy tờ khác; mã cũ do đổi mã, do gộp có liên kết, mã cũ lưu từ dòng nhập Excel thì người có quyền Sửa xóa được, xóa xong mã dùng lại được cho đối tác mới; phần Yêu cầu đổi mã khi đối tác đã có yêu cầu; phần Tên gọi khác, người có quyền Sửa xóa được tên sinh từ 'Dùng đối tác này'; phần Lịch sử thay đổi, bấm một dòng thì so sánh trước và sau. Đối tác đã gộp hiện câu 1a có liên kết tới đối tác giữ lại và ẩn mọi nút, trừ 'Hiện'. Đường dẫn cũ của đối tác đã xóa hiện 'Không tìm thấy đối tác DT00019. Hãy quay về danh sách rồi chọn lại' (UC 4.3 Chính bước 1 đến 5, 7, 1a, 1e)"
    - "Người giữ vai trò Quản trị chỉ xem: lệnh thêm, sửa bị máy chủ từ chối và ghi một dòng Bị từ chối; màn hình hiện 'Người giữ vai trò Quản trị không thêm, sửa, xóa đối tác được. Hãy nhờ kế toán' (UC 4.2 1a, QT-19)"
    - "Nhóm đối tác một tầng, mã không trùng và không đổi sau khi lưu; người có quyền Sửa thêm nhóm, đổi tên nhóm, xóa nhóm chưa có đối tác trong hộp thoại Nhóm đối tác; nhóm đang có đối tác thì nút 'Xóa' mờ, rê chuột hiện câu 8d; một đối tác thuộc nhiều nhóm, chọn ở ô Nhóm đối tác của biểu mẫu (UC 4.1 bước 8, 8a đến 8d, bảng 4.2 trường 18, QT-35, Q6). Đối tác Đã gộp không tính vào số đối tác của nhóm"
    - "Hai người sửa cùng một đối tác thì người lưu sau không ghi đè, thấy câu nêu ai đổi, vai trò, lúc đổi (MSG-CHUNG-02); chính người đó lưu ở thẻ khác thì câu nói vậy (MSG-CHUNG-03); gửi lại đúng lần lưu trước thì không ghi thêm (yêu cầu phi chức năng Hai người sửa cùng lúc; máy chủ so `expectedUpdatedAt`)"
    - "Biểu mẫu và hộp thoại có dữ liệu chưa lưu thì hỏi 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?' trước khi rời, kể cả nút Back của trình duyệt; lưu xong hiện câu báo ở góc màn hình 5 giây (FIN-03 mục 6, TASK-1296)"
```

## Open questions for PO

1. **(đã trả lời 29/12/2026) Q6. Nhóm đối tác còn trong phạm vi giai đoạn 0 không, và màn quản lý nhóm trông thế nào?**
   Trả lời: còn. Đặc tả FIN-03 bản v0.4.0 tả hộp thoại ở UC 4.1 bước 8, ngoại lệ 8a đến 8d và QT-35 b; Figma có khung `738:10656`. Hộp thoại dựng ở TASK-1296. Hai điều đặc tả không nói, chọn khi làm: đối tác Đã gộp không tính vào số đối tác của nhóm và không chặn việc xóa nhóm, vì không ai bỏ nhóm khỏi đối tác đó được; API vẫn nhận ngừng dùng nhóm như trước, hộp thoại không có nút này.

2. **(non-blocking) Q13. Mã đối tác và mã nhóm có phân biệt chữ hoa, chữ thường không?**
   Why it matters: dữ liệu từ MISA có thể có cả `ncc0001` lẫn `NCC0001`; nếu phân biệt thì đó là hai đối tác.
   Best guess: không phân biệt. Hệ thống bỏ khoảng trắng hai đầu và đổi sang chữ hoa trước khi lưu, nên `ncc0001` và `NCC0001` là một mã.

3. **(non-blocking) Q29. Ô tìm kiếm có tìm theo số giấy tờ không?**
   Why it matters: UC 4.1 bước 3 cho người có quyền Sửa tìm theo số giấy tờ, số tài khoản, điện thoại, email. Mặc định đang dùng lại ghi ô tìm kiếm không tìm theo số giấy tờ.
   Best guess: tìm theo số giấy tờ như UC 4.1 bước 3. PR #39 đã làm vậy, kể cả số giấy tờ khác (QT-13.3 f); số của cá nhân hiện dạng che (case R11). Cần PO xác nhận để bỏ dòng ngược lại trong mặc định đang dùng.

4. **(non-blocking) Q9. Mã số thuế và số giấy tờ của đối tác cá nhân có phải mã hóa khi lưu không?**
   Why it matters: FIN-01 mã hóa dữ liệu cá nhân của nhân viên; danh bạ đang lưu các số này dạng thường.
   Best guess: không mã hóa trong bảng đối tác ở giai đoạn 0. Màn hình và API che số theo QT-34; nhật ký ghi hai số này đã mã hóa (US-07).

5. **(đã làm 30/12/2026) Q30. Các luật cần chứng từ ghi sổ làm thế nào khi chưa có chứng từ?**
   Trả lời: FIN-13 đã có bút toán ghi sổ. S3a (lý do khi đổi mã số thuế, loại đối tác, ô Nước ngoài) và S3c (không bỏ tư cách còn số dư) theo đặc tả v0.4.0, làm ở TASK-1299; bản trước khóa ba ô đó.
   S3b, đổi tên đối tác đã ghi sổ phải nhập lý do và tên cũ tự thành tên gọi khác (QT-26 b, c), làm ở TASK-1297 sau khi có quyết định ngày 30/12/2026.
   Còn mở: lần đổi tên vào báo cáo ngoại lệ (QT-26 d, QT-32 e) chờ báo cáo của FIN-21; nhật ký đã có dòng đổi tên kèm lý do.

Last synced: 2026-12-30 (TASK-1297: QT-37). Trước đó: 2026-12-30 (TASK-1297: QT-02 g). Trước đó: 2026-12-30 (TASK-1297: S3b). Trước đó: 2026-12-30 (TASK-1297: S2a). Trước đó: 2026-12-30 (TASK-1299: xóa mã cũ lưu từ dòng nhập Excel, mã số thuế để trống khi sửa, S3a, S3c). Trước đó: 2026-12-29 (TASK-1296, TASK-1397: biểu mẫu, trang chi tiết và lịch sử thay đổi theo UC 4.2, 4.3 bản v0.4.0). Trước đó: 2026-12-29 (TASK-1296: danh sách và nhóm đối tác theo UC 4.1 bản v0.4.0). Trước đó: 2026-12-29 (TASK-1297: câu "Đã dùng …", đối tác bị ngừng dùng giữa chừng). Trước đó: 2026-12-10 (PR #39, #40: tìm không dấu, theo mã cũ và số giấy tờ; tên gọi khác chỉ cần ô Thêm; `isAdministrator`)
