```yaml
user_story:
  id: US-07-phap-nhan-va-phong-ban
  group: fin-01
  title: "Khai báo pháp nhân và phòng ban: danh sách, thêm, sửa, tệp căn cứ Được kiêm nhiệm, ngừng hoạt động, hoạt động lại; cây phòng ban, trưởng phòng, ngừng dùng, xóa"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-01/uc-4-06-khai-bao-phap-nhan.md, docs/product/release-0/fin-01/uc-4-07-khai-bao-phong-ban.md"
    sequence: "docs/product/release-0/fin-01/sequences.md#13-thêm-pháp-nhân, #14-sửa-ngừng-hoạt-động-và-hoạt-động-lại-pháp-nhân, #15-phòng-ban"
    rules: "FIN-01 QT-07 d, e, QT-11, QT-12 đến QT-17, QT-16.1 đến QT-16.3, QT-20, QT-26.1c, QT-31.6, QT-32, QT-33, QT-34, QT-36, QT-36b, QT-36c, QT-38, QT-45.3, QT-46.1, QT-48; Bảng 3.3a, 3.6, 3.8, 4.6, 4.7; FIN-04 QT-35 b, Bảng 4.7b dòng 1. Bản chép local ở mức v2.22; các dòng BA đã công bố tới v2.38 áp dụng cho story này ghi ở câu hỏi 4"
    figma: "382:1129, 382:1145"
  tasky: TASK-1136, TASK-1358
  in_scope: "UC 4.6 (danh sách, chi tiết, thêm, sửa, tải và mở tệp căn cứ, ngừng hoạt động, hoạt động lại) và UC 4.7 (cây phòng ban, thêm, sửa, ngừng dùng, dùng lại, xóa, lịch sử thay đổi), mọi nhánh ngoại lệ trừ phần ghi ở out_of_scope. Gồm một lần tự gán vai trò Quản trị cho người tạo pháp nhân (4.6 bước 5, cùng giao dịch với việc tạo). Backend: đủ mọi quy tắc, route và kiểm tra trên, kể cả việc chưa có màn hình (hoạt động lại, dùng lại, lọc danh sách theo trạng thái, tải tệp lên, tải xuống, lịch sử thay đổi của pháp nhân), có unit test và test e2e. Frontend: chỉ phần Figma vẽ (danh sách và chi tiết pháp nhân, hộp Thêm, Sửa, Ngừng hoạt động; cây phòng ban, hộp Thêm, Sửa, Xóa, Lịch sử thay đổi; bản tablet, mobile, nền tối ở nơi có vẽ), tab và ô trên trang Hệ thống của hai màn hình này, liên kết ở các dòng 'đang đứng tên' mà US-06 để lại. TASK-1358: tab Lịch sử thay đổi của pháp nhân và hộp Lịch sử thay đổi của phòng ban dùng chung bảng với người dùng, vai trò, xem tiếp bằng nút 'Xem thêm'."
  out_of_scope: "Phần màn hình không có design trên Figma: không dựng ở story này, không dựng thay (quyết định 2026-12-10); danh sách ở câu hỏi 1 (phần chờ design, và B1 đến B10 bị chặn cần chủ dự án quyết). Gán, gỡ vai trò trên màn hình, kể cả vai trò Kế toán trưởng của pháp nhân mới (US-08). Vai trò Tổng giám đốc của pháp nhân mới và lệnh khôi phục QT-48 (đội phát triển, biểu đồ 20). Thêm, sửa hồ sơ nhân viên, nghỉ việc (US-09): danh sách chọn trưởng phòng chỉ có người đã có hồ sơ nạp sẵn. Tin Lark (FIN-04): thông báo kiểm soát chỉ gửi email. Báo cáo cuối tháng (FIN-21). Dòng cần chú ý của 4.12 về tệp căn cứ (US-08). Phần cần dữ liệu FIN-02 chưa có: dòng 'còn kỳ kế toán chưa khóa' trong hộp xác nhận ngừng hoạt động (Figma có vẽ, không dựng), câu vướng nguồn tiền của S1c, chặn ghi sổ và khóa kỳ khi chưa có kế toán trưởng (QT-38 e). Điều kiện 'có chứng từ ghi phòng ban' của QT-20 (chưa có chứng từ). Từ Release 2: tên nghĩa vụ thuế trong hộp xác nhận ngừng hoạt động (QT-16.1 e). Từ Release 4: ô Phòng ban chịu chi phí (QT-26.1a e)."
  depends_on: [US-03-kiem-quyen-va-chuyen-phap-nhan, US-04-cai-dat-ban-dau-va-thong-bao, US-06-quan-ly-nguoi-dung]
  acceptance_criteria:
    - "Danh sách và chi tiết pháp nhân: người có quyền Xem trên FIN-01 lấy được danh sách xếp theo mã, lọc được theo trạng thái, và chi tiết kèm tệp căn cứ, lịch sử thay đổi; việc thêm, sửa, tải tệp, ngừng hoạt động, hoạt động lại chỉ người giữ vai trò Quản trị tại Hoàn Long làm được, dù đang làm việc ở pháp nhân nào; Hoàn Long không ngừng hoạt động được, pháp nhân đang ngừng không sửa được, không có đường xóa. Màn hình: danh sách (các cột chung của hai bộ khung) và trang chi tiết như Figma vẽ, nút ghi ẩn với người không đủ quyền và với pháp nhân đang ngừng, ô Pháp nhân, Phòng ban trên trang Hệ thống hiện theo quyền Xem; bộ lọc trạng thái, nút Hoạt động lại: chờ design; nội dung tab Lịch sử thay đổi (B5), nhãn Ngừng hoạt động (B6), cột Tỷ lệ sở hữu và dòng đếm (B10): chờ chủ dự án quyết (bước 1, 2a, S1e, N1b, N1d, QT-32, QT-33, QT-34 e)"
    - "Thêm pháp nhân: đồng tiền luôn là VND, chế độ luôn là Thông tư 99; thiếu trường, trùng mã, trùng hoặc sai mã số thuế, công ty mẹ hoặc tỷ lệ sở hữu không đạt thì máy chủ từ chối với mã lỗi riêng từng nguyên nhân và không lưu; hợp lệ thì pháp nhân được tạo cùng vai trò Quản trị của người tạo trong một giao dịch, người tạo không bị đăng xuất, có nhật ký. Màn hình: hộp Thêm như Figma vẽ với các câu 4a, 4b về mã, 4d, S1f; các câu lỗi khác (B1), câu báo ở bước 5 (B2): chờ chủ dự án quyết; dòng nhắc chưa có kế toán trưởng: chờ design (Chính, 4a đến 4d, QT-12 đến QT-15, QT-45.3 b, QT-07 e, QT-38)"
    - "Sửa pháp nhân: mã không đổi được, đồng tiền luôn là VND, Hoàn Long không có công ty mẹ; kế toán trưởng phải đang giữ vai trò Kế toán trưởng tại chính pháp nhân đó, kiểm lại lúc ghi; hai danh sách chọn người chỉ có người dùng đang hoạt động, không có người đã có ngày nghỉ việc ở pháp nhân đó (TASK-1468, QT-43.7 b), người đang đứng tên đã bị khóa vẫn giữ được tới khi được thay; lưu có nhật ký. Màn hình: hộp Sửa như Figma vẽ với câu S1b; các câu lỗi khác (B1), câu báo ở Bảng 3.6 (B2), hộp Sửa của Hoàn Long (B7): chờ chủ dự án quyết (S1a, S1b, S1d, 4a đến 4d, QT-12, QT-38)"
    - "Được kiêm nhiệm và tệp căn cứ: đánh dấu phải có tệp PDF hoặc ảnh tối đa 20 MB (lúc thêm: kèm tệp; lúc sửa: pháp nhân đã có tệp); tải tệp mới thì tệp mới là Đang dùng, tệp cũ vẫn giữ, không có đường gỡ, người có quyền Xem tải xuống được; không bỏ được đánh dấu khi còn người giữ cặp vai trò được kiêm nhiệm, lời từ chối liệt kê mọi người đó. Màn hình: ô đánh dấu và ô tệp ở hộp Thêm, ô đánh dấu và khối tệp đang dùng ở hộp Sửa, bảng Tệp căn cứ ở trang chi tiết như Figma vẽ; khối tệp ở hộp Sửa khi chưa có tệp nào: chờ design; hộp Tải tệp căn cứ (B3), menu của nút Mở (B4), ô tệp đã chọn (B8): chờ chủ dự án quyết (opt của biểu đồ 13, S1c phần vai trò, S1f, luồng sửa bước 3 và 4, QT-36, QT-36c)"
    - "Ngừng hoạt động và hoạt động lại: máy chủ cho biết số phiên sẽ kết thúc; ngừng bị từ chối khi đang làm việc ở chính pháp nhân đó hoặc pháp nhân còn là công ty mẹ của pháp nhân đang hoạt động; ngừng xong thì mọi phiên đang làm việc ở đó kết thúc và mọi việc ghi của pháp nhân bị chặn trừ bốn việc ở QT-16.3; hoạt động lại bị từ chối khi công ty mẹ đang ngừng hoặc pháp nhân không còn quản trị viên đang hoạt động; mọi điều kiện được kiểm lại lúc ghi. Màn hình: hộp Ngừng hoạt động như Figma vẽ, không có khối cảnh báo kỳ (FIN-02); câu từ chối (B1), câu báo thành công (B2): chờ chủ dự án quyết; nút và hộp Hoạt động lại: chờ design, chỉ có ở API (N1a, N1c, N3a, N3b, QT-16.1, QT-16.2, QT-07 d, QT-11)"
    - "Phòng ban, thêm và sửa: người có quyền Xem ở hàng FIN-01-HR thấy cây phòng ban của pháp nhân đang làm việc, sắp theo mã trong từng cấp, số nhân viên chỉ đếm hồ sơ Đang làm việc; thêm, sửa trả về mọi trường sai cùng lúc, mã duy nhất trong từng pháp nhân và không sửa được, phòng ban cha và trưởng phòng không đạt thì từ chối theo nguyên nhân, người đã có ngày nghỉ việc không có trong ô Trưởng phòng và bị từ chối khi gửi thẳng (TASK-1468, QT-43.7 b), khi sửa chỉ kiểm ô vừa đổi; trưởng phòng chưa giữ vai trò Quản lý thì vẫn lưu; người giữ vai trò Quản trị ở bất kỳ pháp nhân nào không ghi được. Màn hình: cây, hộp Thêm với câu 3b, hộp Sửa với lưu ý 3e như Figma vẽ; lưu ý 3e ở hộp Thêm, dòng chữ khi cây trống: chờ design; các câu lỗi khác (B1), câu báo thành công (B2), trang khi chưa chọn dòng (B9): chờ chủ dự án quyết (bước 1 đến 4, 3a đến 3e, QT-17, QT-26.1c, QT-31.6)"
    - "Phòng ban, ngừng dùng, dùng lại, xóa, lịch sử: không ngừng dùng khi còn phòng ban con đang dùng, không dùng lại khi phòng ban cha đang ngừng dùng, không xóa phòng ban đã có hồ sơ nhân viên hoặc phòng ban con; người có quyền Xem xem được lịch sử thay đổi của một phòng ban, lọc được theo khoảng ngày; người chỉ có quyền Xem và mọi người khi pháp nhân đang ngừng hoạt động không ghi được. Màn hình: nút Ngừng dùng, nhãn Ngừng dùng trên cây, hộp Xóa, hộp Lịch sử thay đổi như Figma vẽ, nút ghi ẩn khi không được ghi; nút Dùng lại, chữ xám 6b, bộ lọc khoảng ngày: chờ design; câu từ chối 5a, 6a (B1), câu báo thành công (B2), nút Ngừng dùng khi dòng đã Ngừng dùng (B9): chờ chủ dự án quyết (bước 5 đến 7, 5a, 5b, 6a, 6b, QT-20, QT-16.2, QT-34 e)"
    - "Thông báo kiểm soát: người tạo pháp nhân được gán vai trò Quản trị, đánh dấu Được kiêm nhiệm, đặt hoặc đổi kế toán trưởng, người đại diện theo pháp luật, ngừng hoạt động, hoạt động lại, đặt, đổi hoặc bỏ trưởng phòng thì người nhận ở Bảng 3.3a nhận tin ngay, một lần Lưu một tin; ngừng hoạt động và hoạt động lại gửi thêm người giữ vai trò Kế toán trưởng của pháp nhân đó; pháp nhân chưa có Tổng giám đốc thì gửi Tổng giám đốc Hoàn Long, Hoàn Long chưa có thì gửi Tổng giám đốc của công ty còn lại (Bảng 3.3a, QT-46.1, QT-16.1 d, QT-17 e, QT-36c c, QT-38 g, FIN-04 QT-35 b)"
    - "TASK-1358, Lịch sử thay đổi của pháp nhân và phòng ban: hiện 20 mốc mới nhất; còn mốc cũ hơn thì có nút 'Xem thêm' ngay dưới dòng cuối, mỗi lần thêm tối đa 20 mốc nối xuống dưới, hết mốc thì nút ẩn; đổi khoảng ngày thì về 20 mốc đầu; trống thì ghi 'Chưa có thay đổi nào' hoặc 'Không có thay đổi nào trong khoảng ngày đã chọn'; khoảng ngày ngược thì báo dưới ô, bỏ lọc theo ngày và hiện đủ (TASK-1459); ngày sai thì báo dưới ô và giữ danh sách; không tải được thì báo tại chỗ kèm nút Tải lại; lưu trên trang xong thì lịch sử có dòng mới (bước 9 của 4.6, bước 7 của 4.7, issue #129 ở finny-tai-lieu-ba, FIN-21 UC-03 A1)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Backend chưa có route nào cho pháp nhân và phòng ban; hai bảng mới chỉ được ghi bởi lệnh cài đặt ban đầu"
      - "Chưa có nơi lưu tệp và việc tải tệp lên, tải xuống ở backend; bảng tệp căn cứ đã có nhưng chưa dùng"
      - "Kiểm quyền hiện chỉ xét ô quyền tại pháp nhân đang làm việc: thiếu điều kiện 'giữ vai trò Quản trị tại Hoàn Long, làm việc ở đâu cũng được' (QT-32) và khóa theo người của QT-31.6"
      - "Chưa có việc kết thúc mọi phiên đang làm việc ở một pháp nhân, và chưa có việc gán vai trò nào ngoài lệnh cài đặt ban đầu"
      - "Chưa có việc đọc nhật ký theo một bản ghi để hiện Lịch sử thay đổi"
      - "Mẫu thông báo kiểm soát thiếu sáu loại của story này; người nhận chưa có 'Kế toán trưởng của pháp nhân'"
      - "Frontend chưa có màn hình Pháp nhân, Phòng ban, thanh tab Quản trị; trang Hệ thống mới có ô Người dùng"
      - "Figma không vẽ nhiều trạng thái, hộp thoại và câu báo: phần đó không dựng ở story này, mười điểm làm gãy luồng đã vẽ chờ chủ dự án quyết (câu hỏi 1)"
      - "Chưa có dữ liệu kỳ kế toán và nguồn tiền (FIN-02) nên hai câu phụ thuộc chúng chưa tính được"
    last_verified: 2026-12-10
```

## Open questions for PO

Chủ dự án trả lời ngày 2026-12-10. Câu 1 được đổi trong ngày; bản dưới là bản mới nhất.

1. **(đã chốt 2026-12-10, thay câu trả lời "dựng theo mẫu gần nhất") Phần không có design trên Figma thì để trống: không dựng trên màn hình ở story này, không dựng thay.** Backend không bị chặn bởi Figma nên mọi quy tắc, route, kiểm tra của UC 4.6 và 4.7 trong phạm vi vẫn làm đủ, có unit test và test e2e (e2e do chủ dự án chạy). Frontend chỉ dựng thứ Figma vẽ (và bản tablet, mobile, nền tối ở nơi có vẽ), cùng tab và ô trên trang Hệ thống của hai màn hình này.
   **Chưa có design, không làm ở story này** (phần tử vắng mặt hẳn trên màn hình; backend vẫn có):
   - Bộ lọc theo trạng thái ở danh sách pháp nhân (API có tham số lọc).
   - Nút và hộp xác nhận "Hoạt động lại", kèm câu từ chối N3a, N3b và câu báo thành công (hoạt động lại chỉ gọi được qua API). Vì vậy không cần chốt câu chữ của hộp xác nhận này.
   - Dòng nhắc "chưa có kế toán trưởng" trên trang chi tiết (bước 6).
   - Giá trị cột Được kiêm nhiệm khi không đánh dấu: ô để trống.
   - Khối tệp ở hộp Sửa khi pháp nhân chưa có tệp nào (HL, MDR nạp sẵn): không hiện khối.
   - Dòng chữ khi bảng Tệp căn cứ hoặc cây phòng ban chưa có dòng nào: bảng không có dòng.
   - Nút "Dùng lại" của phòng ban, kèm câu từ chối 5b (dùng lại chỉ gọi được qua API).
   - Chữ xám 6b "Chỉ người giữ vai trò Nhân sự thêm, sửa được" (các nút ghi vẫn ẩn).
   - Lưu ý 3e trong hộp Thêm phòng ban (Figma chỉ vẽ ở hộp Sửa).
   - Bộ lọc khoảng ngày của Lịch sử thay đổi (API có tham số lọc).
   - Bố cục tablet, mobile, nền tối riêng cho các khung ngoài "Pháp nhân, sửa" và "Phòng ban, thêm".
   **Bị chặn bởi thiếu design, cần chủ dự án quyết** (bỏ trống thì một luồng đã vẽ bị gãy; story dựng luồng tới đúng chỗ thiếu rồi dừng):
   - B1. Câu báo lỗi sau nút đã vẽ. Figma chỉ vẽ 4a, 4b về mã, 4d, S1f ở hộp Thêm pháp nhân, S1b ở hộp Sửa pháp nhân, 3b ở hộp Thêm phòng ban. Chưa vẽ: 4b về mã số thuế và 4c ở hộp Thêm; 4a đến 4d, S1c, S1d, S1f ở hộp Sửa; N1a, N1c sau nút Ngừng hoạt động; 3a, 3c, 3d ở hộp phòng ban; 5a sau nút Ngừng dùng; 6a sau nút Xóa; lỗi thiếu quyền, dữ liệu đã đổi, lỗi hệ thống. Nếu để trống: máy chủ từ chối mà màn hình không báo gì, hộp thoại đứng yên, người dùng không biết vì sao không lưu.
   - B2. Câu báo thành công sau Lưu, Ngừng hoạt động, Ngừng dùng, Xóa (4.6 bước 5 và Bảng 3.6). Nếu để trống: hộp thoại đóng, danh sách tải lại, không có câu báo; câu "Bạn được gán vai trò Quản trị tại pháp nhân này" không tới người tạo.
   - B3. Hộp "Tải tệp căn cứ": nút có vẽ ở trang chi tiết, hộp thoại thì không. Nếu để trống: nút không dẫn tới đâu; trên màn hình chỉ gắn được tệp lúc thêm pháp nhân; không rà lại tệp hằng năm được; pháp nhân chưa có tệp không bật được Được kiêm nhiệm; dòng "tệp mới tải ở trang chi tiết pháp nhân" ở hộp Sửa trỏ tới chức năng chưa có.
   - B4. Menu của nút "Mở" ở dòng tệp (nút có vẽ, menu thì không). Nếu để trống: không xem, không tải xuống tệp được trên màn hình.
   - B5. Nội dung tab "Lịch sử thay đổi" của pháp nhân (tên tab có vẽ). Nếu để trống: bấm tab ra trang trống.
   - B6. Nhãn trạng thái "Ngừng hoạt động" của pháp nhân ở danh sách và tiêu đề chi tiết. Nếu để trống: ngừng hoạt động xong, màn hình không thể hiện được trạng thái mới. Câu cuối của hộp Ngừng hoạt động ("Muốn dùng lại, bấm Hoạt động lại ở trang này") có trong Figma nhưng trỏ tới nút chưa dựng.
   - B7. Hộp Sửa của Hoàn Long: ô Công ty mẹ và tỷ lệ sở hữu (đặc tả: bị khóa; Figma chỉ vẽ hộp Sửa của MDR với ô Công ty mẹ bắt buộc). Nếu để trống: hộp Sửa của Hoàn Long không lưu được hoặc hiện ô bắt buộc mà Hoàn Long không được có.
   - B8. Ô Tệp căn cứ sau khi đã chọn tệp ở hộp Thêm (Figma chỉ vẽ ô trống và ô lỗi). Nếu để trống: người dùng không thấy tệp mình vừa chọn, không đổi được tệp đã chọn.
   - B9. Trang Phòng ban khi chưa chọn dòng nào (lúc mới mở), và nút "Ngừng dùng" khi dòng đang chọn đã Ngừng dùng (Figma vẽ đúng trạng thái này mà không đổi nút). Nếu để trống: bốn nút Sửa, Ngừng dùng, Xóa, Lịch sử thay đổi không có đối tượng; bấm Ngừng dùng ở dòng đã ngừng thì không có gì xảy ra.
   - B10. Figma tự lệch nhau giữa bộ khung 736 và 739: danh sách pháp nhân có cột "Tỷ lệ sở hữu (%)" (736) hay có tiêu đề thẻ kèm dòng đếm "2 pháp nhân" (739); cây phòng ban có tiêu đề thẻ kèm "5 phòng ban" (739) hay không (736). Chưa trả lời thì không dựng cột, tiêu đề thẻ và dòng đếm; chỉ dựng các cột chung của hai bộ. Tỷ lệ sở hữu vẫn hiện ở trang chi tiết (chung cho hai bộ).
   **Còn mở với chủ dự án, không do thiếu design** (đề xuất ở plan, chưa được trả lời; các việc phụ thuộc làm sau cùng): nơi lưu tệp căn cứ (ổ đĩa gắn vào container hay kho đối tượng) và ai sao lưu; "ảnh" gồm định dạng nào; cách cấp quyền tải xuống; xử lý khi nơi lưu tệp hỏng.
   **Bổ sung design ngày 2026-12-17** (Figma vẽ lại 4.6 và 4.7 thành các khung 822 đến 824; khung cũ 739:96454 đã bị xóa). Nhánh `feature/fin01/bo-sung-design-phap-nhan-phong-ban` dựng những phần trên đã có design:
   - Đã làm, pháp nhân:
     - Bộ lọc Trạng thái ở danh sách.
     - Tiêu đề thẻ kèm dòng "N pháp nhân · sắp theo mã" (B10).
     - Cột Được kiêm nhiệm ghi "N người": số người đang giữ cặp vai trò được kiêm nhiệm, nay cùng ý với đặc tả B4-12.
     - Hộp Thêm đủ trường của Bảng 4.6 (822:11754). Thêm ô Địa chỉ, Chế độ kế toán, Người đại diện theo pháp luật, dấu bắt buộc ở Đồng tiền hạch toán. Ô Kế toán trưởng hiện nhưng không chọn được, chữ gợi ý "Chọn sau, trước khi ghi sổ bút toán đầu tiên", vì pháp nhân chưa tạo thì chưa ai giữ vai trò Kế toán trưởng (QT-38).
     - Câu báo thành công bằng toast cho thêm, lưu, ngừng hoạt động, hoạt động lại (B2). Thêm xong thì mở trang chi tiết của pháp nhân mới.
     - Dòng nhắc "chưa có kế toán trưởng" trên trang chi tiết (bước 6, H06).
     - Tab Lịch sử thay đổi với ô Từ ngày, Đến ngày (B5).
     - Nhãn Ngừng hoạt động và khung "Pháp nhân đang ngừng hoạt động" (B6).
     - Nút và hộp xác nhận Hoạt động lại.
     - Câu từ chối N1a, N3b bằng toast đỏ.
     - Dòng chữ chỉ xem "Chỉ quản trị viên tại Hoàn Long thêm, sửa, ngừng hoạt động pháp nhân."
     - Trang chi tiết của Hoàn Long: công ty mẹ "Không có (công ty mẹ của nhóm)", không có dòng tỷ lệ sở hữu.
     - Được kiêm nhiệm ở trang chi tiết: "Có · N người đang kiêm nhiệm" hoặc "Không".
     - Thẻ Tệp căn cứ ẩn khi chưa có tệp.
     - Hộp Sửa theo 822:11920: dòng mô tả, thứ tự ô, khối Tệp căn cứ đang dùng.
   - Làm thêm theo chỉ đạo của chủ dự án ngày 2026-12-17:
     - Hộp Sửa của Hoàn Long theo đặc tả 4c (B7): ô Công ty mẹ bị khóa, ghi "Không có (công ty mẹ của nhóm)"; ô tỷ lệ chỉ xem.
     - Menu "Mở ▾" (B4) có hai mục Xem và Tải xuống, theo bước 4. Backend thêm `GET /companies/:id/evidences/:evidenceId/file`, chỉ cần quyền Xem, không ghi nhật ký (QT-36c f).
     - Câu báo lỗi chưa vẽ (B1) lấy chữ của đặc tả, hiện như ở các màn khác: dưới ô cho 4a đến 4d, S1c, S1d, S1f; toast đỏ cho N1c, N3a; khung đỏ ở đầu hộp cho lỗi không gắn với ô (thiếu quyền, dữ liệu đã đổi, lỗi hệ thống).
     - Bản tablet, điện thoại bỏ qua; nền tối dùng token như các màn khác.
     - Ảnh chụp: `artifacts/1217-*.png`.
   - Còn thiếu sau lần bổ sung này:
     - Hộp Tải tệp căn cứ (822:12967) có design. Ô tệp ở hộp Thêm khi đã chọn tệp (B8) cũng đã có mẫu ở hộp tải tệp. Cả hai vẫn chưa làm, vì server Hono của frontend chỉ cho lệnh ghi dạng JSON (chặn CSRF), nên chưa gửi được tệp: cùng chỗ chặn với TASK-1148.
     - Khối cảnh báo kỳ chưa khóa trong hộp Ngừng hoạt động cần dữ liệu FIN-02.
     - Nút "Gỡ" cạnh tệp đang dùng trong hộp Sửa (822:11920) trái với QT-36c g "không gỡ tệp", nên chưa làm; chờ chủ dự án quyết.
   - Đã làm, phòng ban:
     - Tiêu đề thẻ kèm dòng "N phòng ban" (B10).
     - Nút Dùng lại thay chỗ Ngừng dùng khi dòng đang chọn đã ngừng dùng (B9, phần nút).
     - Toast cho lưu, ngừng dùng, dùng lại, xóa (B2).
     - Câu từ chối 5a, 5b, 6a bằng toast đỏ (B1, phần ba câu này).
     - Màn hình chưa có phòng ban nào (824:15104).
     - Chữ xám 6b cho người chỉ xem.
     - Ô Từ ngày, Đến ngày trong hộp Lịch sử thay đổi.
     - Dòng "Quản trị ›" bỏ ở cả hai màn, vì khung mới không vẽ.
     - Câu 3a, 3c, 3d dưới ô của hộp phòng ban, và lưu ý 3e ở cả hộp Thêm (làm thêm 2026-12-17).
   - Còn thiếu, phòng ban: trang khi chưa chọn dòng nào (phần còn lại của B9).

2. **(đã chốt 2026-12-10) Figma và đặc tả khác nhau: theo Figma.** Thêm, sửa pháp nhân là hộp thoại; hộp Thêm chỉ có các trường Figma vẽ; ô Đồng tiền hạch toán ở hộp Sửa như Figma vẽ; cột Được kiêm nhiệm hiện "Có"; chữ của hộp Ngừng hoạt động, nút "Mở" tệp, chỗ đặt lưu ý 3e và các chữ gợi ý theo Figma. Danh sách chỗ lệch đặc tả ghi ở plan.
3. **(đã chốt 2026-12-10) Được kiêm nhiệm bật, tắt ở hộp Sửa; tệp căn cứ tải ở trang chi tiết pháp nhân** (khung 736:265657).
   Theo câu 1, trên màn hình làm được: đánh dấu kèm tệp lúc thêm pháp nhân (ô đánh dấu, ô tệp và câu S1f có vẽ; không thấy tệp đã chọn: B8); bật, tắt ở hộp Sửa cho pháp nhân đã có ít nhất một tệp; hộp Sửa hiện tệp đang dùng; bảng Tệp căn cứ ở trang chi tiết liệt kê mọi tệp. Không làm được trên màn hình: tải tệp ở trang chi tiết (B3), nên pháp nhân chưa có tệp nào không bật được đánh dấu; máy chủ từ chối bằng mã của S1f nhưng câu báo đó ở hộp Sửa chưa có design (B1); mở, tải xuống tệp (B4). Hoàn Long và Mindra nạp sẵn có đánh dấu, chưa có tệp: bỏ đánh dấu rồi thì không bật lại được trên màn hình. Qua API thì làm được hết. Phần gửi tệp ở backend làm sau cùng vì chờ các điểm còn mở về nơi lưu tệp.
4. **(tạm hoãn 2026-12-10, làm theo best guess) Sáu câu non-blocking:** không hiện số người đang kiêm nhiệm; hai câu cần dữ liệu FIN-02 để ngoài phạm vi; thanh tab chỉ có tab của màn hình đã có; thông báo kiểm soát chỉ gửi email; trưởng phòng chọn trong hồ sơ nhân viên đã có; các dòng BA công bố áp dụng như sau.
   Đã áp dụng: FIN-01 B4-23 (trang Hệ thống tổng quan), B6-1 (khóa tạm vẫn là đang hoạt động), FIN-04 B5-37 (thêm Kế toán trưởng của pháp nhân nhận tin ngừng, hoạt động lại), FIN-04 B5-15 và B5-36 (QT-35 b), ghi chú bản 7 về sơ đồ 4.3. FIN-01 B4-12 (cột số người đang kiêm nhiệm) không làm vì Figma thắng. Để release sau: FIN-01 B4-4, B4-19, B4-25 (Release 2), B6-4 (Release 4).

Last synced: 2026-12-25
