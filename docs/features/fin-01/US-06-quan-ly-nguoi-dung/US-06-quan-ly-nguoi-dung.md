```yaml
user_story:
  id: US-06-quan-ly-nguoi-dung
  group: fin-01
  title: "Quản lý người dùng: danh sách, thêm, sửa, cấp lại mật khẩu tạm, khóa, mở khóa, gỡ khóa tạm và khóa khẩn"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-01/uc-4-04-them-va-sua-nguoi-dung.md, docs/product/release-0/fin-01/uc-4-05-khoa-va-mo-khoa-nguoi-dung.md; TASK-1358: finny-tai-lieu-ba/docs/r0-fin-01.md @5f69317 (25/12/2026) dòng 961 (UC 4.5 bước 7), docs/r0-fin-21/03-lich-su-thay-doi.md cùng bản (FIN-21 UC-03: dòng nào hiện, bản ghi con, câu trống)"
    sequence: "docs/product/release-0/fin-01/sequences.md#5-tạo-tài-khoản-tới-lần-đăng-nhập-đầu, #6-khóa-khóa-khẩn-và-mở-khóa, #12-sửa-người-dùng-cấp-lại-mật-khẩu-tạm-gỡ-khóa-tạm, #22-lịch-sử-thay-đổi-của-người-dùng-và-của-vai-trò"
    rules: "FIN-01 QT-01, QT-02, QT-03b, QT-04, QT-05 h, QT-07, QT-09, QT-10, QT-10a, QT-11, QT-19, QT-31.3, QT-34, QT-46; Bảng 3.3a, 3.3d, 3.6, 3.7, 3.8, 4.4. TASK-1360: QT-10a e, Bảng 3.7 (ô Mở khóa của tài khoản Đã khóa), UC 4.5 bước 3 của luồng khóa khẩn, M1b, kiểm thêm 5, theo bản BA ngày 2026-12-25 (finny-tai-lieu-ba docs/r0-fin-01.md, commit 5f69317); TASK-1358: QT-34 e, QT-10a f, QT-21a, Bảng 3.8 dòng Lịch sử thay đổi, FIN-21 QT-12"
    figma: "382:920, 382:1101"
  tasky: TASK-1135, TASK-1144, TASK-1358, TASK-1360, TASK-1369
  in_scope: "UC 4.4 (xem danh sách, thêm, sửa kể cả đổi email, cấp lại mật khẩu tạm) và UC 4.5 (khóa tay, mở khóa, gỡ khóa tạm, khóa khẩn), mọi nhánh ngoại lệ trừ phần ghi ở out_of_scope. Cả backend và frontend: trang Người dùng, trang chi tiết, biểu mẫu thêm và sửa. Thay các route /users của bộ khung (đang nhận mật khẩu và vai trò kiểu cũ từ người tạo). Bổ sung theo đặc tả v2.39 (TASK-1144): Phần màn hình Người dùng của TASK-1144: câu hỏi xác nhận Cấp mật khẩu tạm và Mở khóa; Gỡ khóa tạm không hỏi; sau Khóa khẩn trang chi tiết giữ nguyên; chữ gợi ý ô Pháp nhân mặc định; câu khóa tạm ở trang chi tiết lấy số lần theo cấu hình. Bổ sung TASK-1369 (đặc tả ngày 2026-12-25, Bảng 4.4 dòng 4): ô Pháp nhân mặc định ở biểu mẫu Sửa luôn có lựa chọn trống ở đầu danh sách, để trống rồi lưu được (H27). Bổ sung theo bản BA ngày 2026-12-25 (TASK-1360): tài khoản bị Tổng giám đốc khóa khẩn không mở khóa được trên màn hình. Gồm: ghi nhận lần khóa là khóa khẩn (kể cả tài khoản đang bị khóa khẩn từ trước khi nâng cấp), máy chủ từ chối lời gọi mở khóa, trang chi tiết thay nút Mở khóa bằng chữ xám của M1b, và rà mọi đường khác trên màn hình có thể mở lại tài khoản hoặc làm mất dấu khóa khẩn. Bổ sung TASK-1358 (đặc tả 25/12/2026): thẻ 'Lịch sử thay đổi' ở trang chi tiết người dùng (UC 4.5 bước 7), đọc từ nhật ký bằng cơ chế lịch sử đã có của pháp nhân, phòng ban, hồ sơ nhân viên: các lần thêm, sửa (kể cả đổi email, tự sửa ở Hồ sơ của tôi, đổi mật khẩu, cấp mật khẩu tạm, gỡ khóa tạm), khóa (tay, khóa khẩn, tự khóa khi nghỉ việc), mở khóa, gán và gỡ vai trò; lọc theo khoảng ngày; cả backend và frontend."
  out_of_scope: "Gán vai trò và nút 'Gán vai trò' sau khi tạo (US-08). Tự khóa khi nghỉ việc và ghi nhận làm việc lại (US-09). Tin Lark cho Nhân sự và phần 'người giữ quỹ' của 5a (FIN-04, FIN-02). Số bước duyệt đang chờ trong hộp xác nhận (Release 1). Báo cáo cuối tháng. Lệnh quản trị dựng sẵn QT-48: việc mở khóa theo văn bản, là lối duy nhất mở tài khoản bị khóa khẩn, làm ở US-15; bốn việc còn lại của lệnh chưa có story. Tổng giám đốc không có ô Xem FIN-01 mở danh sách Người dùng, và mọi khác biệt khác giữa bản BA ngày 2026-12-25 với bản trong docs/product (TASK-1360 chỉ đồng bộ phần mở khóa tài khoản bị khóa khẩn). Khóa cứng QT-31.5, QT-31.6 của vai trò Quản trị. Giữ họ tên lúc ghi trong nhật ký khi đổi họ tên: yêu cầu của v2.39 (Bảng 4.4 dòng 2), hoãn theo quyết định của chủ dự án ngày 2026-12-10; không còn theo bản BA `5f69317` (Bảng 4.4 dòng 2 chỉ còn chứng từ giữ họ tên lúc ghi). TASK-1358 không làm: dòng thời gian, bấm một mốc xem bảng so sánh của FIN-21 UC-03 (dùng lại bảng năm cột đã có); mở lịch sử từ nhật ký truy cập (FIN-21 UC-02); kết thúc phiên, lượt đăng nhập, dòng Khóa tạm và dòng Bị từ chối không thuộc lịch sử (FIN-21 UC-03 bước 1); giữ họ tên lúc ghi của người thao tác; lịch sử của pháp nhân, phòng ban (US-07) và hồ sơ nhân viên (US-09), chuyển sang cùng bảng trong TASK-1358; lịch sử và nút Sửa của vai trò (US-08)."
  depends_on: [US-03-kiem-quyen-va-chuyen-phap-nhan, US-04-cai-dat-ban-dau-va-thong-bao, US-05-doi-mat-khau-va-ho-so-cua-toi]
  acceptance_criteria:
    - "Danh sách: người có quyền Xem trên FIN-01 thấy người dùng với phòng ban và vai trò tại pháp nhân đang làm việc, trạng thái Đang hoạt động, Tạm khóa hoặc Đã khóa; tìm theo họ tên hoặc email, lọc theo phòng ban, vai trò, trạng thái; nút Thêm, Sửa, Cấp mật khẩu tạm, Khóa chỉ hiện với người có đúng ô quyền (Bảng 3.8, QT-31.3, C1b)"
    - "Thêm (Chính, 3a đến 3d): tạo tài khoản không có mật khẩu do người tạo đặt, gửi mật khẩu tạm 24 giờ tới email mới, ghi nhật ký, báo ngay Tổng giám đốc Hoàn Long, hiện câu báo ở bước 5; dữ liệu sai thì báo mọi trường sai cùng lúc, email đã có tài khoản thì kèm liên kết tới tài khoản đó"
    - "Sửa (biểu đồ 12, 3e): lưu họ tên, số điện thoại, pháp nhân mặc định kèm nhật ký; đổi email của người khác phải nhập lại mật khẩu, rồi kết thúc mọi phiên của người đó, xóa khóa tạm, gửi email bảo mật tới cả địa chỉ cũ và mới, cấp mật khẩu tạm mới nếu cái cũ còn hạn; không đổi được email của người giữ vai trò Tổng giám đốc, Kế toán trưởng, Kế toán; hai người sửa cùng lúc thì người lưu sau bị từ chối"
    - "Cấp lại mật khẩu tạm (C1a, C1c): sau khi nhập lại mật khẩu, hệ thống gửi mật khẩu tạm mới, gỡ khóa tạm, kết thúc mọi phiên của người đó, ghi nhật ký; không làm được trên tài khoản Đã khóa và trên tài khoản của chính mình"
    - "Khóa tay (biểu đồ 6, 1a đến 1c, 2a, 2b, 5a): không khóa được chính mình và không khóa được quản trị viên hoặc Tổng giám đốc đang hoạt động cuối cùng của một pháp nhân, kiểm lại ngay lúc ghi; khóa xong thì mọi phiên kết thúc, khóa tạm bị xóa, chủ tài khoản nhận email bảo mật, câu báo nêu số phiên đã kết thúc và nơi người đó đang đứng tên kế toán trưởng, người đại diện, trưởng phòng; không có chức năng xóa người dùng"
    - "Mở khóa và gỡ khóa tạm (M1a): mở khóa cần nhập lại mật khẩu, đưa tài khoản về Đang hoạt động và gửi mật khẩu tạm mới, bị từ chối khi chủ tài khoản đã nghỉ việc; gỡ khóa tạm bỏ mọi khóa tạm của email ở mọi IP để đăng nhập lại được ngay. Tài khoản bị khóa khẩn theo ba tiêu chí của TASK-1360 ở cuối danh sách (M1b)"
    - "Khóa khẩn (K1a, QT-10a): Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào thấy và mở được tài khoản của người giữ vai trò Quản trị, khóa ngay sau khi nhập lại mật khẩu mà không cần ô quyền và không bị chặn bởi quy tắc người cuối cùng; mọi phiên kết thúc và Tổng giám đốc của mọi pháp nhân nhận thông báo"
    - "Thông báo kiểm soát (QT-04 h, Bảng 3.3a): cấp lại mật khẩu tạm, mở khóa, khóa tay hoặc đổi email của người giữ một trong bảy vai trò Gửi ngay thì Tổng giám đốc nhận tin ngay, không gửi cho chính người bị tác động"
    - "v2.39 4.4, 4.5: Cấp mật khẩu tạm và Mở khóa hỏi đúng câu v2.39 nêu tên và email; Gỡ khóa tạm làm ngay không hỏi; Khóa khẩn xong trang chi tiết giữ nguyên, nhãn Đã khóa, nút Khóa khẩn biến mất (4.4 cấp lại bước 1, 4.5 M1, G1, K2)"
    - "v2.39 Bảng 4.4 dòng 4: ô Pháp nhân mặc định để trống khi tạo, chữ gợi ý nói hệ thống tự điền ở lần gán vai trò đầu tiên"
    - "v2.39 QT-05: câu khóa tạm ở trang chi tiết người dùng nêu số lần theo cấu hình, không viết cứng (QT-05 b)"
    - "TASK-1369, Bảng 4.4 dòng 4: ô Pháp nhân mặc định ở biểu mẫu Sửa luôn có lựa chọn trống ở đầu danh sách; để trống rồi lưu thì hợp lệ, có dòng nhật ký (H27)"
    - "TASK-1369, QT-08 c: gán vai trò cho người chưa giữ vai trò ở pháp nhân nào thì pháp nhân của lần gán đó thành pháp nhân mặc định, trong cùng giao dịch, có dòng nhật ký; người đang giữ vai trò thì không đổi (H28, E10 đến E12, R18)"
    - "TASK-1360, trang chi tiết: người có quyền mở khóa mở trang của tài khoản bị Tổng giám đốc khóa khẩn thì không có nút Mở khóa, chỗ của nút hiện chữ xám đúng câu M1b ở cả tiếng Việt và tiếng Anh; người không có quyền mở khóa không thấy nút lẫn chữ xám; tài khoản khóa bằng tay hoặc tự khóa khi nghỉ việc vẫn có nút và mở được như trước (M1b, Bảng 3.7, kiểm thêm 5)"
    - "TASK-1360, máy chủ: mọi lời gọi mở khóa tài khoản bị khóa khẩn đều bị từ chối, kể cả từ trang mở từ trước lúc khóa khẩn và khi lệnh khóa khẩn, mở khóa tới cùng lúc; tài khoản vẫn Đã khóa, không gửi mật khẩu tạm, không gửi email hay tin nào; cấp lại mật khẩu tạm, đổi email, gỡ vai trò, ghi nhận làm việc lại, tự khóa khi nghỉ việc và lệnh cài đặt không mở lại tài khoản và không làm mất dấu khóa khẩn (QT-10a e, M1b, kiểm thêm 5)"
    - "TASK-1360, dữ liệu cũ: sau khi nâng cấp, tài khoản đang Đã khóa mà lần khóa hiện tại là khóa khẩn được xử lý như hai tiêu chí trên; tài khoản từng bị khóa khẩn nhưng đã được mở, hoặc đã mở rồi khóa lại bằng tay, thì không; bản backend ngay trước đó vẫn chạy được trên cơ sở dữ liệu mới (QT-10a e, docs/operations.md mục 5)"
    - "TASK-1358, nội dung lịch sử: thẻ 'Lịch sử thay đổi' ở trang chi tiết hiện các lần thêm, sửa từng trường, khóa, khóa khẩn, mở khóa, gán và gỡ vai trò của người đó, mới nhất ở trên, mỗi dòng có thời điểm, người thao tác (việc hệ thống tự làm ghi Hệ thống), việc, giá trị trước và sau; lọc được theo khoảng ngày; hiện 20 mốc mới nhất, nút 'Xem thêm' nối thêm 20 mốc cũ hơn; không dòng nào lộ mật khẩu, mật khẩu tạm, địa chỉ IP; dòng Khóa tạm, Đăng nhập, Bị từ chối không hiện (4.5 bước 7, QT-34 e, Bảng 3.8, FIN-21 UC-03 bước 1 và 2)"
    - "TASK-1358, ai xem được: chỉ người có quyền Xem trên FIN-01 tại pháp nhân đang làm việc, và chỉ với người dùng mà họ mở được trang chi tiết; lần gán, gỡ vai trò chỉ hiện ở pháp nhân người xem có quyền Xem trên FIN-01, như khối vai trò của trang; Tổng giám đốc mở trang theo QT-10a mà không có ô Xem thì không có thẻ; máy chủ xét lại ở mỗi yêu cầu (QT-34 e, QT-10a f, QT-33 d, FIN-21 UC-03 bước 1)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Route /users hiện tại là của bộ khung: tạo tài khoản với mật khẩu và vai trò kiểu cũ do người gọi gửi, không có khóa, mở khóa, cấp lại mật khẩu tạm"
      - "Chưa có danh sách theo pháp nhân đang làm việc (phòng ban, vai trò, trạng thái Tạm khóa), tìm và lọc"
      - "Chưa có kiểm người cuối cùng (QT-11), đổi email kèm lịch sử email, khóa khẩn"
      - "Mẫu thông báo mới chỉ có ba loại; thiếu tài khoản mới, khóa, mở khóa, đổi email, khóa khẩn"
      - "Frontend chưa có màn hình Người dùng nào"
      - "v2.39: câu hỏi xác nhận Cấp mật khẩu tạm, Mở khóa và chữ gợi ý pháp nhân mặc định còn theo bản cũ; câu khóa tạm ở trang chi tiết viết cứng 5 lần"
      - "TASK-1360: tài khoản Đã khóa không ghi lại lần khóa là khóa khẩn hay khóa thường; chỉ nhật ký có dòng EMERGENCY_LOCK"
      - "TASK-1360: lệnh mở khóa chỉ xét Đã khóa và chưa nghỉ việc, nên quản trị viên khác mở được tài khoản bị khóa khẩn; trang chi tiết hiện nút Mở khóa cho tài khoản đó; chưa có mã lỗi và chữ xám của M1b"
      - "TASK-1360: test e2e R12 đang khẳng định hành vi cũ (quản trị viên khác mở được)"
      - "TASK-1360: trang chi tiết giữ dữ liệu trong bộ nhớ đệm 60 giây, nên bấm Back trong khoảng đó còn hiện nút của trạng thái cũ (bài học L-004)"
      - "TASK-1358: chưa có route và màn hình lịch sử của người dùng (`/users` không có `:id/history`); trang chi tiết chưa có thẻ nào"
      - "TASK-1358: cơ chế lịch sử đã có chỉ đọc dòng của đúng một bản ghi và chỉ biết pháp nhân, phòng ban, hồ sơ nhân viên, tài khoản kế toán; dòng gán, gỡ vai trò nằm ở loại bản ghi riêng, khóa theo người và pháp nhân, và có hai dạng (lúc cài đặt và tạo pháp nhân ghi một vai trò, lúc gán, gỡ ghi danh sách trước và sau)"
      - "TASK-1358: dòng nhật ký của khóa, mở khóa, cấp mật khẩu tạm, gỡ khóa tạm, đổi mật khẩu đều là Sửa, phải nhận ra theo nội dung dòng; dòng gỡ khóa tạm có địa chỉ IP, không được đưa ra màn hình"
    last_verified: 2026-12-25
```

## Open questions for PO

1. **(non-blocking) Thông báo kiểm soát gửi qua kênh nào khi chưa có Lark?**
   Why it matters: đặc tả ghi "Lark và email kiểm soát"; FIN-04 chưa làm.
   Best guess: chỉ gửi email, như US-04 đã làm với thông báo cấp lại mật khẩu tạm.
2. **(đã chốt 2026-12-10) Email mật khẩu tạm gửi thất bại khi tạo tài khoản thì xử lý thế nào?**
   Theo FIN-04 QT-41: không tự gửi lại; quản trị viên cấp lại mật khẩu tạm. (Phương án hàng đợi Redis định buổi sáng đã bỏ.)

3. **(non-blocking) Chữ gợi ý chính xác của ô Pháp nhân mặc định là gì?**
   Why it matters: v2.39 đổi ý (tự điền ở lần gán vai trò đầu tiên) nhưng không ghi chữ gợi ý nguyên văn.
   Best guess: "Tự điền ở lần gán vai trò đầu tiên".

4. **(đã chốt 2026-12-25, theo đặc tả, không cần hỏi BA) Ai thấy chữ xám của M1b?**
   Chỉ người lẽ ra có nút Mở khóa: người có ô Xóa của FIN-01 với tài khoản thuộc phạm vi quản trị của mình. Căn cứ: M1b là ngoại lệ của bước M1, bước mà tác nhân là quản trị viên bấm Mở khóa, và "chỗ đó" là chỗ của nút; kiểm thêm 5 nêu đúng người xem là "quản trị viên còn lại"; kiểm thêm 1 nêu Tổng giám đốc chỉ có quyền Xem thì không có nút Mở khóa và không nhắc chữ xám; bước 2 của luồng khóa khẩn tả trang của Tổng giám đốc sau khi khóa chỉ đổi nhãn và mất nút Khóa khẩn. Máy chủ quyết định việc hiện chữ xám, nên nếu BA muốn mở rộng thì chỉ đổi một điều kiện.

5. **(đã chốt 2026-12-25, dùng câu đang có của ứng dụng) Trang mở từ trước lúc khóa khẩn bấm Mở khóa thì hiện gì?**
   Đặc tả không có câu riêng. Dùng câu đang có cho mọi trường hợp tài khoản đã đổi trạng thái sau khi mở trang ("Tài khoản đã thay đổi nên không làm được việc này. Thông tin trên trang đã được tải lại"), rồi trang tải lại và hiện chữ xám của M1b. Không thêm câu mới.

6. **(TASK-1358; chủ dự án chốt 2026-12-25, theo đề xuất) Cột Việc của Lịch sử thay đổi ghi chữ gì cho từng loại dòng, và các lần cấp mật khẩu tạm, đổi mật khẩu, gỡ khóa tạm có hiện không?**
   Why it matters: 4.5 bước 7 chỉ kể sửa, khóa, mở khóa, gán, gỡ vai trò; FIN-21 UC-03 bước 1 lấy mọi dòng làm đổi dữ liệu (Thêm, Sửa, Khóa khẩn) và bỏ dòng Khóa tạm, nên Gỡ khóa tạm hiện mà Khóa tạm thì không. Đặc tả không có chữ cho cột Việc.
   Chốt: hiện cả, dùng tên việc của đặc tả: Thêm người dùng, Đổi họ tên, Đổi email, Đổi số điện thoại, Đổi pháp nhân mặc định, Đổi mật khẩu, Cấp mật khẩu tạm, Gỡ khóa tạm, Khóa tài khoản, Khóa khẩn, Mở khóa, Gán vai trò, Gỡ vai trò; ba dòng về mật khẩu và khóa tạm để trống ô Trước, Sau.

7. **(TASK-1358; chủ dự án chốt 2026-12-25, BA xác nhận ở issue #129) Lịch sử thay đổi chia trang thế nào khi nhiều hơn một trang?**
   Why it matters: Bảng 3.8 ghi mọi danh sách chia trang 50 dòng; FIN-21 UC-03 A1 ghi 20 mốc rồi nút "Xem thêm". Ba màn lịch sử có trước (pháp nhân, phòng ban, hồ sơ nhân viên) khi đó chỉ hiện 50 dòng đầu, không có cách xem tiếp.
   Chốt: theo FIN-21 UC-03 A1, giữ bảng năm cột, hiện 20 mốc mới nhất và nút "Xem thêm", mỗi lần thêm 20 mốc cũ hơn nối xuống dưới, hết mốc thì ẩn nút, đổi khoảng ngày thì về 20 mốc đầu. BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026): áp cho cả năm màn Lịch sử thay đổi (người dùng, vai trò, pháp nhân, phòng ban, hồ sơ nhân viên); từ 20 mốc trở xuống không có nút; phần này không chia trang 50 dòng; không phải chờ Figma.

Last synced: 2026-12-27
