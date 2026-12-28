```yaml
user_story:
  id: US-08-vai-tro-ma-tran-quyen-va-ra-soat
  group: fin-01
  title: "Gán vai trò theo pháp nhân, cấu hình vai trò và ma trận quyền, rà soát quyền, phiên và lượt đăng nhập"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-01/uc-4-09-gan-vai-tro-theo-phap-nhan.md, uc-4-10-vai-tro-xem-bao-cao-xem-ca-phap-nhan.md, uc-4-11-cau-hinh-vai-tro-va-ma-tran-quyen.md, uc-4-12-ra-soat-quyen-va-phien-dang-nhap.md; TASK-1358: finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 (25/12/2026) dòng 1882 (UC 4.11 bước 7), 1886 (luồng sửa vai trò), 1902 đến 1904 (S1a, S1b, Z1a), 536 (Bảng 3.6), 1921 (Bảng 4.11e), 2164, 2165, 2176, 2179 (mục 6 dòng 7, 8, 19, 22); docs/r0-fin-21/03-lich-su-thay-doi.md cùng bản (FIN-21 UC-03)"
    sequence: "docs/product/release-0/fin-01/sequences.md#7-gán-và-gỡ-vai-trò, #8-lưu-ma-trận-quyền, #18-vai-trò-xem-báo-cáo, #19-rà-soát-quyền-phiên-và-lượt-đăng-nhập, #22-lịch-sử-thay-đổi-của-người-dùng-và-của-vai-trò, #23-sửa-tên-mô-tả-vai-trò"
    rules: "FIN-01 QT-02, QT-03b, QT-06, QT-07, QT-10, QT-11, QT-11a, QT-16, QT-24, QT-25, QT-26, QT-27, QT-27a, QT-29 đến QT-34, QT-36, QT-36c, QT-39, QT-40, QT-41, QT-43.4, QT-43.7, QT-45.1, QT-45.3, QT-46; Bảng 3.1, 3.1a, 3.3a, 3.6, 3.8, 4.11 đến 4.11e"
    figma: "382:1183, 382:1199, 382:1215, 382:1231"
  tasky: TASK-1137, TASK-1236, TASK-1311, TASK-1318, TASK-1358, TASK-1360
  in_scope: "UC 4.9 gán và gỡ vai trò trên trang chi tiết người dùng (mọi nhánh 3a đến 3i, G1a đến G3a); UC 4.10 ghi chú của vai trò Xem báo cáo trên dòng vai trò; UC 4.11 xem chín vai trò, sửa tên và mô tả, bật tắt ô của ma trận quyền kèm tóm tắt và nhập lại mật khẩu; UC 4.12 bảng rà soát quyền kèm các loại dòng cần chú ý, lọc, in, tab Phiên đăng nhập, tab Lượt đăng nhập, kết thúc một phiên và kết thúc tất cả phiên của một người. Cả backend và frontend, thêm các tab Vai trò và quyền, Rà soát quyền, Phiên đăng nhập vào thanh tab Quản trị. Bổ sung TASK-1358 (đặc tả 25/12/2026), UC 4.11: (1) nút 'Sửa' ở một vai trò và hộp sửa tên, mô tả trên màn hình (trước đây chỉ có API), kèm các câu S1a, S1b, Z1a, câu 'Sửa vai trò' của Bảng 3.6, độ dài theo Bảng 4.11e; phần máy chủ còn thiếu: lưu không đổi gì thì không ghi nhật ký, hai người sửa cùng lúc; (2) nút 'Lịch sử thay đổi' cạnh nút 'Sửa', mở hộp có nút 'Đóng', gồm các lần sửa tên, mô tả và từng ô quyền đã bật, tắt, đọc bằng cơ chế lịch sử đã có."
  out_of_scope: "Báo cáo ngoại lệ hằng tháng (QT-46 phần báo cáo, việc chạy theo giờ: US-09). Tin Lark cho người giữ vai trò Quản trị khi người giữ quỹ mất điều kiện (G3b, QT-37.3) và dòng cần chú ý 'Người giữ quỹ không còn đủ điều kiện': cần nguồn tiền (FIN-10, Release 1) và Lark (TASK-1149). Số liệu sổ và báo cáo theo QT-26 ở bước 4 của 4.10 (FIN-13, FIN-21). Xóa phiên và lượt đăng nhập theo hạn lưu QT-49 (US-09). Tải tệp căn cứ Được kiêm nhiệm (TASK-1148). Hàng FIN-07 và các phân hệ từ Release 1. Lệnh khôi phục QT-48 (gán vai trò Tổng giám đốc). Các thay đổi của đặc tả sau bản chép local (TASK-1141 đến TASK-1149). Việc ghi lượt Qua Lark (FIN-04). Bấm tiêu đề cột để sắp xếp (Bảng 3.8 bản mới, QT-29 f): các danh sách của FIN-01 chưa có, US-10 để chờ design; không làm trong TASK-1318, chờ chủ dự án quyết có mở task riêng. TASK-1358 không làm: các chỗ khác của UC 4.11 lệch đặc tả 25/12/2026 (tin khi bật ô ở hàng FIN-04 và FIN-01-HR, chữ của 4c và 5a, cột Bỏ ghi sổ, mười hai hành động): TASK-1246, TASK-1287; dòng thời gian, bấm mốc xem bảng so sánh của FIN-21 UC-03 (chủ dự án chốt 2026-12-25 giữ dạng bảng); lịch sử của người dùng (US-06); các ô quyền nạp sẵn lúc cài đặt không hiện trong lịch sử của vai trò."
  depends_on: [US-03-kiem-quyen-va-chuyen-phap-nhan, US-04-cai-dat-ban-dau-va-thong-bao, US-06-quan-ly-nguoi-dung, US-07-phap-nhan-va-phong-ban]
  acceptance_criteria:
    - "Gán vai trò (biểu đồ 7, 3a đến 3i): quản trị viên gán một hoặc nhiều vai trò cho người dùng tại một pháp nhân đang hoạt động; vai trò đã gán, cặp luôn bị cấm và Tổng giám đốc hiện mờ; cặp bất kiêm nhiệm bị chặn, trừ cặp được kiêm nhiệm ở pháp nhân có đánh dấu thì hỏi lại; không tự gán cho mình; không gán được khi hồ sơ nhân viên ở pháp nhân đó đã có ngày nghỉ việc; mọi điều kiện được kiểm lại lúc ghi, một vai trò không đạt thì không vai trò nào được gán (QT-25, QT-27, QT-36, QT-43.7, QT-45)"
    - "Gỡ vai trò (G1a đến G3a): gỡ sau khi xác nhận, kể cả tự gỡ; không gỡ được Quản trị của quản trị viên đang hoạt động cuối cùng, Kế toán trưởng của người đang đứng tên kế toán trưởng, Tổng giám đốc đang hoạt động cuối cùng, kiểm lại trong cùng giao dịch; gỡ Quản lý của trưởng phòng thì hỏi lại; tài khoản Đã khóa vẫn gỡ được, pháp nhân ngừng hoạt động thì không gán không gỡ (QT-11, QT-11a, QT-16, QT-38, QT-26.1c)"
    - "Sau mỗi lần gán hoặc gỡ: có hiệu lực ngay, mọi phiên của người đó kết thúc, một dòng nhật ký cho cả lần lưu, gán gỡ một trong bảy vai trò Gửi ngay thì phải nhập lại mật khẩu và Tổng giám đốc nhận ngay thông báo kiểm soát; dòng vai trò Xem báo cáo có ghi chú 'toàn bộ pháp nhân' (QT-03b, QT-07, QT-46.1, 4.10)"
    - "Vai trò và quyền (biểu đồ 8, 1a, 4a đến 4g): người có quyền Xem thấy chín vai trò kèm số người đang giữ tại pháp nhân đang làm việc và ma trận ô theo Bảng 4.11d, ô khóa cứng không bấm được và có chữ giải thích; chỉ quản trị viên tại Hoàn Long bật tắt ô, ô Xem tự bật và không tắt được khi còn ô khác, không bật thêm ô ở phân hệ có số liệu kế toán cho vai trò mình đang giữ; yêu cầu gửi thẳng vi phạm khóa cứng bị chặn và ghi Bị từ chối (QT-29 đến QT-32, QT-40)"
    - "Lưu ma trận (bước 5, 6, 5a): hiện tóm tắt ô bật, ô tắt và số người bị ảnh hưởng, nhập lại mật khẩu, ghi nhật ký từng ô, có hiệu lực từ thao tác kế tiếp; hai người lưu cùng lúc thì người sau bị từ chối; lần lưu thuộc Bảng 3.3a thì Tổng giám đốc mọi pháp nhân nhận tin; rời trang khi chưa lưu thì hỏi lại (QT-33, QT-40 d)"
    - "Sửa vai trò (S1a, S1b): đổi tên và mô tả; tên không trống, không trùng tên vai trò khác hay tên mục menu, không phân biệt hoa thường; đổi tên thì Tổng giám đốc mọi pháp nhân nhận tin kèm tên gốc; không có nút thêm, xóa, tắt vai trò (QT-24)"
    - "TASK-1358, sửa vai trò trên màn hình (biểu đồ 23): chỉ quản trị viên tại Hoàn Long, đang làm việc ở pháp nhân đang hoạt động, có nút 'Sửa' ở vai trò; hộp sửa có Tên vai trò (bắt buộc, tối đa 100 ký tự) và Mô tả (tối đa 500 ký tự); lưu xong hộp đóng, màn hình hiện câu 'Sửa vai trò' của Bảng 3.6 và tên mới ở mọi nơi; tên trống, trùng vai trò khác, trùng tên mục menu thì hiện đúng câu S1a, S1b dưới ô và không lưu; lỗi giữa chừng thì hiện câu Z1a, hộp giữ dữ liệu đã nhập; người khác vừa sửa vai trò đó thì người lưu sau bị từ chối; lưu mà không đổi gì thì không ghi nhật ký, không gửi tin (1a, S1a, S1b, Z1a, QT-24, QT-32, Bảng 3.6, Bảng 4.11e, mục 6 dòng 7, 8, 19, 22)"
    - "TASK-1358, lịch sử của vai trò (biểu đồ 22): người có quyền Xem trên FIN-01 bấm 'Lịch sử thay đổi' cạnh nút 'Sửa' của vai trò đang xem thì mở hộp hiện các lần sửa tên, mô tả và từng ô quyền đã bật, tắt (phân hệ, hành động, trước, sau), mới nhất ở trên, 20 mốc một lần với nút 'Xem thêm', lọc được theo khoảng ngày; bấm 'Đóng' thì về màn hình vai trò, vai trò đang chọn và các ô đã đổi chưa lưu giữ nguyên; dòng Bị từ chối không hiện; máy chủ xét quyền Xem ở mỗi yêu cầu (4.11 bước 7, QT-34 e, Bảng 3.8, FIN-21 UC-03)"
    - "Rà soát quyền (biểu đồ 19, bước 1 đến 5, 3a): bảng mỗi dòng một lần gán vai trò trong các pháp nhân người xem có quyền Xem, lọc theo pháp nhân, vai trò, trạng thái tài khoản và 'Chỉ hiện dòng cần chú ý', mở từ số người đang giữ ở 4.11 thì lọc sẵn; các dòng cần chú ý trong phạm vi được đánh dấu đúng ghi chú; bấm dòng mở trang chi tiết người dùng; In theo bộ lọc có ghi nhật ký (QT-02, QT-10, QT-36, QT-36c, QT-43.4, QT-46.6)"
    - "Phiên và lượt đăng nhập (K1a đến K1d, QT-06): tab Phiên đăng nhập và Lượt đăng nhập theo cùng phạm vi người dùng, mới nhất ở trên, 50 dòng một trang; mỗi lượt hiện cách đăng nhập (Tài khoản Finny hoặc Qua Lark) ở cột sau Người dùng, trước Kết quả, lượt ghi trước khi có cột là Tài khoản Finny; lọc lượt theo khoảng ngày, email, cách đăng nhập (Tất cả, Tài khoản Finny, Qua Lark) và kết quả, bộ lọc không mở rộng phạm vi xem; lượt của email không có tài khoản và lượt của tài khoản không còn vai trò ở pháp nhân nào chỉ người có quyền Xem tại Hoàn Long thấy; quản trị viên kết thúc một phiên đang mở hoặc mọi phiên của một người sau khi xác nhận, kết thúc phiên của mình thì như đăng xuất, kết thúc phiên của Tổng giám đốc thì Tổng giám đốc khác nhận tin; người chỉ có quyền Xem và pháp nhân ngừng hoạt động thì không có nút Kết thúc (QT-07, QT-16.2, QT-33, Bảng 3.8)"
    - "Lọc phiên theo người dùng (TASK-1318; 4.12 luồng xem phiên bước 1): thanh lọc của tab Phiên đăng nhập có ô Người dùng đứng trước ô Trạng thái, mặc định Tất cả; gõ để tìm theo họ tên (không phân biệt dấu, chữ hoa chữ thường) hoặc email rồi chọn một người, hai người trùng họ tên phân biệt được bằng email; chỉ chọn được người trong phạm vi xem của tab, gồm cả chính người xem; danh sách chỉ còn phiên của người đã chọn, đi cùng bộ lọc Trạng thái, lọc trước khi chia trang, đổi lựa chọn thì về trang 1 và lựa chọn nằm trên URL; bộ lọc không mở rộng phạm vi xem: lọc theo người ngoài phạm vi hoặc không có thật đều ra danh sách trống như nhau; danh sách trống khi đang lọc theo người dùng hoặc trạng thái thì hiện câu trống khi lọc của Bảng 3.8, chưa lọc thì giữ câu không có phiên đang mở (QT-33, Bảng 3.8)"
    - "TASK-1360 (2026-12-28), lần đọc tùy chọn bộ lọc của Rà soát quyền bị lỗi: màn hình nói rõ vì sao (MSG-CHUNG-33, MSG-CHUNG-35) kèm nút đọc lại; danh sách và các ô lọc còn lại vẫn dùng được; ô Pháp nhân, Vai trò không hiện 'Tất cả' khi địa chỉ đang lọc theo giá trị chưa có tên; ô Người dùng của tab Phiên đăng nhập cũng báo như vậy mà không cần mở ô; danh sách và bộ lọc lỗi vì hai lý do khác nhau thì mỗi nơi báo đúng lý do của mình (mục 6 dòng 14, 17) (E92, E93, E94)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bảng vai trò, ô quyền, gán vai trò theo pháp nhân, phiên, lượt đăng nhập đã có; chưa có route gán, gỡ vai trò (vai trò hiện chỉ được ghi bởi lệnh cài đặt và lúc tạo pháp nhân)"
      - "Chưa có route đọc, lưu ma trận quyền và sửa tên vai trò; cột version để chặn lưu chồng đã có nhưng chưa dùng"
      - "Chưa có route rà soát quyền, danh sách phiên và lượt đăng nhập cho quản trị viên, kết thúc phiên của người khác (chỉ có phiên của chính mình ở US-05)"
      - "Mẫu thông báo kiểm soát mới có gán vai trò; thiếu gỡ vai trò, lưu ma trận, đổi tên vai trò, kết thúc phiên của Tổng giám đốc"
      - "Frontend: khối vai trò trên trang chi tiết người dùng chỉ đọc; chưa có trang Vai trò và quyền, Rà soát quyền, Phiên đăng nhập"
      - "TASK-1311: danh sách lượt đăng nhập chỉ lấy lượt của người có vai trò trong phạm vi và lượt không gắn tài khoản; thiếu lượt của tài khoản không còn vai trò nào"
      - "TASK-1318: API danh sách phiên chưa nhận tham số người dùng và chưa có API trả danh sách người để chọn; thanh lọc của tab chỉ có ô Trạng thái; câu danh sách trống chưa tách đang lọc với chưa lọc"
      - "TASK-1358: frontend chưa gọi `PATCH /roles/:role`, chưa có nút Sửa và hộp sửa vai trò; chưa có route và hộp lịch sử của vai trò"
      - "TASK-1358: `PATCH /roles/:role` luôn ghi một dòng nhật ký kể cả khi tên và mô tả không đổi; không chặn hai người sửa cùng lúc (người lưu sau ghi đè); khi tên bị người khác lấy đúng lúc ghi thì lời từ chối không kèm tên vai trò đang dùng tên đó"
      - "TASK-1358: danh sách tên mục menu để so ở S1b viết cứng và đã lệch app (có 'Tổng hợp' trong khi menu ghi 'Kế toán', thiếu tab 'Xác nhận của Tổng giám đốc' và các mục của trang Danh mục)"
      - "TASK-1358: mỗi ô quyền đã đổi là một dòng nhật ký riêng, khóa theo vai trò và mã ô; cơ chế lịch sử đã có chưa đọc loại dòng này"
    last_verified: 2026-12-25
```

## Open questions for PO

1. **(đã chốt 2026-12-10) Story theo bản đặc tả nào?**
   Theo bản chép local (ghi v2.5, nội dung gần v2.22) như các story trước. Chủ dự án quyết chưa cập nhật bản chép lên v2.39 và chưa làm các phần lệch đặc tả (TASK-1141 đến TASK-1149); chỗ lệch của 4.9 đến 4.12 xử lý sau cùng đợt đó.

2. **(non-blocking) Báo cáo ngoại lệ hằng tháng chưa có, các việc "đưa vào báo cáo cuối tháng" ghi ở đâu?**
   Why it matters: 4.9, 4.11, 4.12 đều nói việc không thuộc danh sách Gửi ngay thì vào báo cáo cuối tháng; báo cáo đó thuộc việc chạy theo giờ của US-09.
   Best guess: story này chỉ ghi nhật ký truy cập (đủ để báo cáo đọc lại sau); báo cáo cuối tháng lấy từ nhật ký khi US-09 làm.

3. **(non-blocking) Dòng cần chú ý cần dữ liệu chưa có thì hiện thế nào?**
   Why it matters: "Hồ sơ thiếu số CCCD", "Nhân viên Đã nghỉ việc" cần hồ sơ nhân viên (màn hình ở US-09); "Được kiêm nhiệm chưa rà lại" cần tệp căn cứ (TASK-1148).
   Best guess: vẫn tính từ bảng hiện có. Chưa có hồ sơ nhân viên nào thì mọi tài khoản có vai trò đều mang ghi chú "Tài khoản không gắn hồ sơ nhân viên"; pháp nhân có đánh dấu mà chưa có tệp thì có dòng "Được kiêm nhiệm chưa rà lại". Đây là đúng với dữ liệu, không phải lỗi.

4. **(non-blocking) Phần nào của 4.9 đến 4.12 Figma chưa vẽ?**
   Why it matters: theo quyết định ở US-07, phần không có design thì không dựng trên màn hình. Figma có màn hình chính của cả bốn use case (gán, gán bị chặn, đã gán, gỡ; vai trò và quyền, sửa vai trò, tóm tắt khi lưu, rời trang; rà soát, không có dòng cần chú ý, phiên, lượt đăng nhập, kết thúc phiên của mình, kết thúc tất cả phiên), kèm tablet, mobile, nền tối.
   Best guess: /plan đối chiếu từng nhánh với Figma và liệt kê phần thiếu (thường là các câu báo lỗi) như ở US-07; backend vẫn làm đủ.

5. **(đã chốt 2026-12-23, TASK-1236) Tab Lượt đăng nhập có cột và bộ lọc "Cách đăng nhập" không?**
   Quyết định cũ: không làm, vì bản chép đặc tả và API chưa có. Quyết định mới, theo bug của QC: thêm cột, vì đặc tả mới (finny-tai-lieu-ba d246e9e, Bảng 3.8, 4.12 bước 2) và QT-06 a yêu cầu. Database có sẵn hai giá trị, màn hình hiện "Tài khoản Finny" (đăng nhập bằng email và mật khẩu) và "Qua Lark". Issue #75 ở finny-tai-lieu-ba: BA đồng ý chữ "Tài khoản Finny" thay cho "Mật khẩu" của QT-06 e, dùng cho cả cột và ô lọc, và sẽ sửa đặc tả cho khớp. Bộ lọc: lúc đầu chưa làm, cùng ngày chủ dự án quyết làm luôn ở TASK-1236 theo câu trả lời đó (ô lọc có hai lựa chọn cùng chữ như cột). Thẻ điện thoại giữ nguyên.

6. **(đã chốt 2026-12-24, TASK-1311, issue #104 ở finny-tai-lieu-ba) Lượt đăng nhập của tài khoản không còn vai trò ở pháp nhân nào thì ai thấy?**
   Người có quyền Xem FIN-01 tại Hoàn Long, như lượt của email không có tài khoản (đặc tả finny-tai-lieu-ba 5faf683, 4.12 luồng xem phiên bước 2; bản chép ở `docs/product` chưa có vế này). Code đang bỏ sót các lượt đó với mọi người xem. Tài khoản còn vai trò, kể cả ở pháp nhân ngừng hoạt động, giữ phạm vi như tab phiên. BA xác nhận ở issue #104, gồm cả tài khoản chưa từng được gán vai trò. Lượt sai mật khẩu của tài khoản Đã khóa mang lý do sai mật khẩu, không phải "Tài khoản đã khóa" (4.1, 3d). Chữ của lý do đó đổi từ "Sai mật khẩu" thành "Sai email hoặc mật khẩu" theo QT-06 a (câu 8). Tab Phiên đăng nhập và khung thông tin của tab Lượt đăng nhập giữ nguyên.

7. **(đã chốt 2026-12-24, issue #105 ở finny-tai-lieu-ba) Phiên của tài khoản không còn vai trò nào thì ai xem và kết thúc được?**
   Giữ như 4.12 bước 1: phiên đó không hiện ở tab Phiên đăng nhập. Cần chặn thì quản trị viên khóa tài khoản, mọi phiên kết thúc (QT-07 c).

8. **(đã chốt 2026-12-24, issue #106 ở finny-tai-lieu-ba) Lý do "Email không hợp lệ" chưa nằm trong năm lý do của QT-06 a, giữ hay bỏ?**
   Giữ, BA thêm vào QT-06 a. Phần chữ của lý do đầu: màn hình ghi "Sai email hoặc mật khẩu" đúng theo QT-06 a, bản tiếng Anh "Wrong email or password" (E49).

9. **(làm theo đặc tả và Figma 2026-12-25, TASK-1318) Tab Phiên đăng nhập có bộ lọc "Người dùng" không, là kiểu ô gì?**
   Quyết định cũ (plan, mục "Chờ design"): chưa làm, vì API danh sách phiên chưa nhận tham số người dùng. Quyết định mới, theo bug của QC: làm, vì Bảng 3.8 ghi "Lọc theo người dùng, trạng thái" (finny-tai-lieu-ba 5f69317; bản chép ở `docs/product` cũng có vế này) và Figma 736:309331 vẽ ô "Người dùng: Tất cả" đứng trước ô Trạng thái. Đặc tả không nói kiểu ô; dev làm theo Figma: ô chọn một người, BA đã xác nhận (câu hỏi 10). Câu danh sách trống tách đang lọc với chưa lọc theo Bảng 3.8 bản mới; bản chép chưa có vế này và vế "phiên của chính người xem có trong danh sách", không sửa tay bản chép. Số 6 đến 8 của mục này dành cho TASK-1311 (PR #159).

10. **(đã chốt 2026-12-25, issue #111 ở finny-tai-lieu-ba) Ô lọc Người dùng cho gõ để tìm theo họ tên hoặc email, danh sách gợi ý có cột Email: có đúng ý BA không?**
   Why it matters: Bảng 3.8 chỉ ghi "Lọc theo người dùng", không nói kiểu ô, cách tìm, hay cách phân biệt hai người trùng họ tên. Email hiện trong ô lọc là chữ mới so với đặc tả và Figma (Figma không vẽ lúc danh sách đang mở).
   Trả lời của BA, đúng như dev đề xuất: ô chọn một người, gõ để tìm theo họ tên (không phân biệt dấu, chữ hoa chữ thường, như quy ước tìm của Bảng 3.8) hoặc email; mỗi dòng gợi ý gồm họ tên và email. Người xem vốn đã thấy email của những người này ở trang người dùng và tab Lượt đăng nhập. Danh sách gồm mọi người trong phạm vi xem của tab, kể cả tài khoản Đã khóa còn vai trò và người chưa có phiên nào.

11. **(đã chốt 2026-12-25, issue #112 ở finny-tai-lieu-ba) Gõ tìm ở ô Người dùng mà không khớp ai thì ô hiện câu gì?**
   Why it matters: đặc tả và Figma chưa có câu này; chữ hiện cho người dùng phải lấy từ đặc tả.
   Trả lời của BA, đúng như dev đề xuất (MSG-CHUNG-12): "Không tìm thấy người dùng phù hợp. Hãy thử từ khóa khác", theo mẫu các ô chọn tài khoản, đối tác đã có trong app; bản EN "No matching user. Try another keyword".

12. **(TASK-1358; chủ dự án chốt 2026-12-25, theo đề xuất) Lịch sử thay đổi của vai trò có hiện các ô quyền nạp sẵn lúc cài đặt không, và cột Việc ghi chữ gì?**
   Why it matters: 4.11 bước 7 nói "các lần sửa tên, mô tả và ma trận quyền"; FIN-21 UC-03 bước 1 lấy cả thao tác Thêm, và lúc cài đặt mỗi ô nạp sẵn có một dòng Thêm do Hệ thống ghi. Đặc tả không có chữ cho cột Việc.
   Chốt: không hiện ô nạp sẵn; vai trò chưa sửa lần nào hiện "Chưa có thay đổi nào". Cột Việc: "Đổi tên", "Đổi mô tả", và "<Hành động>, <Phân hệ>" với ô Trước, Sau ghi Tắt, Bật.

13. **(TASK-1358; chủ dự án chốt 2026-12-25, theo đề xuất) Hai quản trị viên cùng sửa tên, mô tả một vai trò thì xử lý thế nào?**
    Why it matters: mục 6 dòng 7 kể bản ghi của FIN-01 là người dùng, pháp nhân, phòng ban, hồ sơ nhân viên, ô quyền của một vai trò, vai trò của một người; không kể tên và mô tả vai trò. Trước TASK-1358 code để người lưu sau ghi đè.
    Chốt: áp dòng 7: người lưu sau không lưu được và nhận MSG-CHUNG-02 "Vai trò Kế toán đã được ..., Quản trị, đổi lúc ...", chính mình ở thẻ khác thì MSG-CHUNG-03. Tên và mô tả là một bản ghi, tách khỏi các ô quyền: người khác lưu ma trận không chặn lần sửa tên, và ngược lại.

14. **(TASK-1358; chủ dự án chốt 2026-12-25, theo đề xuất) "Tên một mục menu của Finny" ở S1b gồm những tên nào, và tên gốc của vai trò trùng tên mục menu thì sao?**
    Why it matters: đặc tả không liệt kê. Menu bên trái của app có mục "Kế toán", trùng tên gốc của vai trò Kế toán; "Quản trị" cũng là tên menu. Đổi tên vai trò Kế toán rồi muốn đặt lại tên gốc sẽ bị chặn nếu so đủ mọi mục menu.
    Chốt: so với mọi tên đang hiện ở menu bên trái, thanh tab Quản trị, trang Danh mục và menu tài khoản; chỉ kiểm khi tên đổi (mục 6 dòng 8); tên gốc của chính vai trò đó luôn đặt lại được.

Câu 7 của US-06 (20 mốc và nút "Xem thêm") áp cho cả hộp lịch sử của vai trò: BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026), áp cả năm màn Lịch sử thay đổi.

Last synced: 2026-12-28
