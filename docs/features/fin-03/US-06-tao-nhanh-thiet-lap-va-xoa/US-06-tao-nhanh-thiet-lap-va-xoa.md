```yaml
user_story:
  id: US-06-tao-nhanh-thiet-lap-va-xoa
  group: fin-03
  title: "Tạo nhanh đối tác trên chứng từ, thiết lập theo pháp nhân, ngừng dùng và xoá đối tác"
  status: IN_PROGRESS
  sources:
    use_case: "docs/product/release-0/fin-03/uc-4-04-tao-nhanh-doi-tac-tren-chung-tu.md, docs/product/release-0/fin-03/uc-4-07-sua-thiet-lap-theo-phap-nhan.md, docs/product/release-0/fin-03/uc-4-08-ngung-dung-va-xoa-doi-tac.md"
    rules: "FIN-03 QT-02, QT-09, QT-10, QT-11, QT-11.1, QT-12, QT-13.3 a b f, QT-17, QT-18, QT-19 b c d e, QT-20, QT-21, QT-22 a đến g, QT-33, QT-37 e; Bảng 4.7 trong uc-4-07-sua-thiet-lap-theo-phap-nhan.md; yêu cầu phi chức năng Hai người sửa cùng lúc (examples-and-nfr.md)"
    figma: "383:23740, 383:23932, 383:23948"
  tasky: [TASK-1296, TASK-1397, TASK-1297, TASK-1300]
  in_scope: "UC 4.8 cả máy chủ và màn hình: ngừng dùng, dùng lại, xoá đối tác cùng những gì đi theo lần xoá (tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác, đề xuất gộp chưa xác nhận, cặp đã ghi nhớ, yêu cầu đổi mã đang chờ). UC 4.7 cả máy chủ và màn hình: phần Thiết lập theo pháp nhân ở trang chi tiết và hộp thoại sửa. Gộp chép thiết lập theo pháp nhân và số giấy tờ khác sang đối tác giữ lại (QT-13.3 a b f). UC 4.4 cả máy chủ và màn hình: lệnh tạo đối tác nhận nguồn Tạo nhanh; hộp tạo nhanh 'Thêm đối tác' với tư cách chọn sẵn theo Nguồn ngày đến hạn của tài khoản trên dòng bút toán, hộp gợi ý trùng, câu hỏi bổ sung (QT-22, QT-33 a); câu hỏi thêm tư cách 4c cho mọi lần chọn ở ô Đối tác (QT-33 d)."
  out_of_scope: "Ô Đối tác trên bút toán và dòng '+ Thêm đối tác' mở hộp tạo nhanh: màn bút toán thuộc FIN-13 (TASK-1302). Nạp đối tác 'Khách lẻ' (QT-37 a): US-01. Đối tác Ngừng dùng không chọn được trên chứng từ mới (QT-11, FIN-13). Các luật còn chờ chứng từ và số dư: cảnh báo 3d của UC 4.7, áp dụng thiết lập cho chứng từ ghi sổ sau lúc lưu (QT-10 b); giai đoạn 0 bỏ qua theo Q30 của plan FIN-03. Liên kết với hệ thống ngoài (QT-20, FIN-04 chưa có). Báo cáo ngoại lệ hằng tháng (QT-29, QT-32 e, FIN-21). Xoá tên gọi khác ở trang chi tiết (US-01). Gợi ý trùng và đề xuất gộp nói chung (US-01, US-04). Cơ chế chung của ô quyền, nhật ký và che số (US-07)."
  depends_on: [US-01-danh-ba-doi-tac, US-04-gop-doi-tac-trung]
  acceptance_criteria:
    - "Người có ô Xoá ngừng dùng được đối tác Đang dùng sau câu hỏi 'Ngừng dùng đối tác DT00131? Đối tác sẽ không chọn được trên chứng từ mới', và dùng lại được đối tác Ngừng dùng; danh sách lọc được đối tác Ngừng dùng; mỗi lần ghi nhật ký (4.8 bước 1, 2, QT-11, QT-18)"
    - "Xoá đối tác có câu hỏi xác nhận của bước 3; đối tác bị xoá cùng tài khoản ngân hàng, thiết lập theo pháp nhân, tên gọi khác, liên kết tới tệp đính kèm (tệp vẫn còn trong kho), đề xuất gộp Chờ xác nhận hoặc Từ chối và cặp đã ghi nhớ của nó, trong một lần; đối tác còn lại của cặp không đổi gì (4.8 bước 3, 4, QT-12 c, QT-20 c)"
    - "Yêu cầu đổi mã Chờ duyệt của đối tác bị xoá chuyển Bị từ chối với lý do 'Đối tác đã bị xóa', người gửi nhận tin (QT-12 c; tin qua email cho tới khi nối Lark)"
    - "Mã và các mã cũ của đối tác bị xoá không được cấp lại, kể cả khi gõ tay; mã tự cấp tính cả mã đã xoá; thông tin liên hệ của đối tác bị xoá trắng; lần xoá ghi nhật ký (QT-12 d, QT-02 c, QT-18; Q23: xoá mềm)"
    - "Đối tác đã tham gia lần gộp đã xác nhận, dù là đối tác giữ lại hay bị gộp, không xoá được; màn hình hiện câu 3b; đối tác Đã gộp không có nút 'Xóa' và không ngừng dùng được, mở thẳng đường dẫn ngừng dùng hoặc xóa thì trang chi tiết hiện câu 3e kèm liên kết tới đối tác giữ lại (4.8 3b, 3e, điều kiện trước, QT-12 a b)"
    - "Đối tác đã có chứng từ, kể cả Nháp và Đã hủy, không xoá được; màn hình hiện câu 3a (4.8 3a, QT-12 a b)"
    - "Đối tác đang là Khách hàng của một dự án không xoá được, dự án ở pháp nhân nào, trạng thái nào cũng tính; màn hình hiện câu 3f, không nêu mã dự án; dự án chuyển sang khách hàng khác thì xoá được. Thiếu nhiều điều kiện thì chỉ báo điều kiện đầu tiên theo thứ tự 3e, 3d, 3a, 3f, 3b (4.8 bước 3, 3f, QT-12 a b; TASK-1300)"
    - "Ngừng dùng đối tác còn số dư công nợ hoặc chứng từ chưa ghi sổ thì cảnh báo, không chặn: mỗi pháp nhân một dòng theo vai trò của người thao tác ở đó, phải thu và phải trả ghi riêng, không bù trừ, tính trên mọi tài khoản bật Theo dõi đối tượng công nợ; hai nút là 'Không' và 'Vẫn ngừng dùng' (1a, QT-11.1, thuật ngữ Số dư công nợ; TASK-1300)"
    - "Người thiếu ô Xoá không ngừng dùng, dùng lại, xoá được đối tác; máy chủ từ chối và ghi nhật ký Bị từ chối (4.8 điều kiện trước, QT-19 e)"
    - "Phần Thiết lập theo pháp nhân có mỗi công ty một dòng ở những công ty người dùng có ô Xem, với giá trị đang áp dụng theo QT-09, QT-10 và ghi chú 'mặc định' khi công ty chưa có thiết lập; công ty đang ngừng hoạt động vẫn có dòng, kèm chữ '(ngừng hoạt động)'; nút 'Sửa' chỉ có ở dòng của công ty người dùng có ô Sửa (4.7 bước 1, điều kiện trước, QT-19 b)"
    - "Lưu thiết lập của một công ty theo Bảng 4.7 và ghi nhật ký giá trị trước, sau; lưu lại đúng giá trị cũ không ghi nhật ký; bỏ trống hết thì công ty về giá trị mặc định (4.7 bước 2, 3, QT-18; Q28)"
    - "Tài khoản phải thu không phải 131 hay tài khoản con của 131, tài khoản phải trả không phải 331 hay tài khoản con của 331, hạn mức hoặc số ngày được nợ âm, hạn mức không phải số nguyên đồng hay quá 15 chữ số thì không lưu và hiện câu 3a, 3b, 3c, 3e đúng từng chữ, câu nêu tên ô (4.7 3a, 3b, 3c, 3e)"
    - "Không sửa được thiết lập ở công ty đã ngừng hoạt động hay của đối tác Đã gộp; dòng của công ty đã ngừng không có nút 'Sửa' (4.7 bước 1, điều kiện trước)"
    - "Gộp chép sang đối tác giữ lại thiết lập theo pháp nhân ở công ty nó chưa có, giữ nguyên thiết lập nó đã có; gộp hai cá nhân khác số giấy tờ thì số của bên bị gộp thành số giấy tờ khác của bên giữ lại, dùng khi gợi ý trùng và hiện dạng che (QT-13.3 a b f)"
    - "Hộp tạo nhanh 'Thêm đối tác' điền sẵn từ khóa vào ô tên; tư cách chọn sẵn theo Nguồn ngày đến hạn của tài khoản trên dòng: tự tính theo số ngày Phải thu là Khách hàng, tự tính theo số ngày Phải trả là Nhà cung cấp, tài khoản khác không chọn sẵn; người dùng đổi được (4.4 bước 2, 3, QT-33 a c)"
    - "Bấm 'Thêm' không có lỗi và không có gợi ý trùng thì đối tác lưu với nguồn Tạo nhanh, được cấp mã như QT-02, hiện 'Đã thêm đối tác DT00132', hộp đóng và đối tác được điền vào dòng; nguồn không sửa được (4.4 bước 4, QT-17)"
    - "Mỗi lần bấm 'Thêm' chỉ hiện một câu, của nhóm lỗi đầu tiên theo 4.2 5a đến 5d; bấm 'Hủy' khi đã nhập thì hỏi 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?', chưa nhập gì thì đóng thẳng (4.4 4b, 4d, BA-Q-085, MSG-CHUNG-37)"
    - "Khi tạo nhanh có gợi ý trùng: 'Dùng đối tác này' lưu tên vừa gõ thành tên gọi khác mà không cần ô Sửa, hiện 'Đã dùng DT00125. Tên Cty Minh An được lưu làm tên gọi khác' (đối tác đã mang tên ấy thì chỉ 'Đã dùng DT00125'), điền đối tác vào dòng, rồi hỏi 'Bổ sung thông tin còn thiếu?' với người có ô Sửa; 'Không phải, thêm đối tác mới' của kế toán ghi cặp đã ghi nhớ, của người khác tạo đề xuất gộp Chờ xác nhận và câu báo thêm 'Đã tạo đề xuất gộp để kế toán xem lại'; 'Sửa lại' về hộp tạo nhanh, giữ dữ liệu đã nhập (4.4 4a, QT-22 a b c e f; lưu tên gọi khác chỉ cần ô Tạo từ PR #39)"
    - "Khách lẻ không xóa được: mở thẳng đường dẫn xóa thì hiện câu 3d, máy chủ từ chối; ngừng dùng được (4.8 3d, QT-12 a, QT-37 b)"
    - "Đối tác được điền vào dòng mà thiếu tư cách tài khoản của dòng chọn sẵn thì người có ô Sửa được hỏi 'Thêm tư cách Nhà cung cấp cho KH-03?' với nút 'Bỏ qua' và 'Thêm'; người khác không bị hỏi, Khách lẻ không bị hỏi (4.4 4c, QT-33 d, QT-37 e)"
    - "Hai người cùng sửa thiết lập của một công ty thì người lưu sau không ghi đè, thấy câu nêu thiết lập, ai đổi, vai trò, lúc đổi (MSG-CHUNG-02) (yêu cầu phi chức năng Hai người sửa cùng lúc; máy chủ so `expectedUpdatedAt`)"
```

## Open questions for PO

1. **(non-blocking) Cảnh báo 3d của UC 4.7 (đổi tài khoản phải thu, phải trả khi còn số dư ở tài khoản cũ) chưa làm: có cần trước khi dùng thật không?**
   Why it matters: đổi 131 sang 1311 mà không có câu nhắc thì khoản cũ còn nằm ở 131. FIN-13 đã có số dư nên làm được; ba luật khác từng chờ chứng từ (1a, 3a, 3f của UC 4.8) đã có, còn 3c không còn trong đặc tả v0.4.0.
   Best guess: làm ở một task riêng, dùng số dư theo đối tượng của FIN-13 (Q30 của plan FIN-03).

2. **(non-blocking) Xoá đối tác giữ dòng của đối tác để giữ mã, chỉ xoá trắng thông tin liên hệ: cách này có đủ khi đối tác cá nhân yêu cầu xoá dữ liệu cá nhân không?**
   Why it matters: dòng còn giữ mã và tên để mã không bị cấp lại (QT-12 d) và để báo cáo ngoại lệ vẫn hiện "đã xóa ngày …" (QT-32 e).
   Best guess: xoá mềm; xoá trắng số giấy tờ, địa chỉ, điện thoại, email, người liên hệ, ghi chú, và mã số thuế khi đối tác là cá nhân; giữ mã và tên (Q23 của plan FIN-03).

3. **(non-blocking) Ô Tài khoản phải thu, Tài khoản phải trả nhận mã tài khoản gõ tay cho tới khi FIN-02 có bảng tài khoản: có chấp nhận ở giai đoạn 0 không?**
   Why it matters: spec cho chọn trong mọi tài khoản với nhóm "Gợi ý"; chưa có bảng tài khoản thì chưa kiểm được 1311 có thật và đang dùng ở công ty đó.
   Best guess: nhận 131, 331 hoặc tài khoản con, lưu dạng chữ; đổi sang chọn tài khoản khi FIN-02 có bảng (Q28 của plan FIN-03).

Last synced: 2026-12-30 (TASK-1298: xoá đối tác có tệp đính kèm). Trước đó: 2026-12-30 (TASK-1297: 4.8 3d). Trước đó: 2026-12-30 (TASK-1297: đường dẫn ngừng dùng, xoá và câu 3e của UC 4.8). Trước đó: 2026-12-30 (TASK-1300: chặn xoá 3f). Trước đó: 2026-12-29 (TASK-1296, TASK-1397: thiết lập theo pháp nhân theo UC 4.7 bản v0.4.0). Trước đó: 2026-12-29 (TASK-1300: cảnh báo 1a khi ngừng dùng; TASK-1297: hộp tạo nhanh và câu hỏi thêm tư cách theo UC 4.4 bản v0.4.0; TASK-1296: nút và thẻ đã gắn vào trang chi tiết). Trước đó: 2026-12-10 (PR #34, #39: xoá đối tác xoá cả thiết lập; tên gọi khác chỉ cần ô Tạo)
