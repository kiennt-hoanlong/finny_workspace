```yaml
user_story:
  id: US-15-lenh-quan-tri-mo-khoa-theo-van-ban
  group: fin-01
  title: "Lệnh quản trị dựng sẵn: mở khóa tài khoản quản trị viên theo văn bản của Tổng giám đốc, kể cả tài khoản bị khóa khẩn"
  status: DONE
  sources:
    sequence: "docs/product/release-0/fin-01/sequences.md#20-cài-đặt-ban-đầu-và-lệnh-khôi-phục"
    rules: "docs/product/release-0/fin-01/rules.md: QT-04, QT-05 h, QT-07, QT-10 b e f, QT-10a e, QT-16.3 a, QT-43.4, QT-43.7 b, QT-46.7, QT-48, QT-48a, QT-48b; Bảng 3.3a (dòng Lệnh quản trị dựng sẵn), Bảng 3.4, Bảng 3.6, Bảng 3.7. Theo bản BA ngày 2026-12-25 (finny-tai-lieu-ba docs/r0-fin-01.md, commit 5f69317). Nhật ký: FIN-21 dòng 3a 'Người chạy lệnh, văn bản' (finny-tai-lieu-ba docs/r0-fin-21/01-ghi-nhat-ky.md)"
    figma: "không có màn hình trong story này"
  tasky: TASK-1364
  in_scope: "Khối 'Lệnh quản trị dựng sẵn' của biểu đồ 20, riêng việc mở khóa tài khoản quản trị viên, kể cả tài khoản bị khóa khẩn: lệnh chạy ngoài giao diện theo mẫu lệnh cài đặt, đủ các bước 2 đến 6 của Bảng 3.4 và các ngoại lệ áp dụng cho việc mở khóa (3a, 3b, 3c, 3d, 3f); số văn bản dùng một lần; thông báo kiểm soát cho mọi Tổng giám đốc; nhật ký; hướng dẫn chạy trong docs/operations.md. Cấu trúc để sau này thêm được bốn việc còn lại mà không phải làm lại phần chung."
  out_of_scope: "Bốn việc còn lại của lệnh: cấp lại mật khẩu tạm, đổi email, giao quyền quản trị, gán vai trò Tổng giám đốc (cùng ngoại lệ 3e và các vế của 3f chỉ áp dụng cho chúng): chưa có story. Kênh Lark (FIN-04; story này chỉ gửi email). Cách màn hình nhật ký và Lịch sử thay đổi hiện người chạy lệnh (FIN-21 QT-08 b). Dòng của lệnh trong báo cáo ngoại lệ hằng tháng: báo cáo đọc từ nhật ký, story này không đổi cách lập. Kiểm người ký có đúng là Tổng giám đốc theo QT-48a a: Bảng 3.4 không có ngoại lệ nào cho việc đó, văn bản giấy do người chạy lệnh đối chiếu. Dòng 'Ngoại lệ cài đặt' của Bảng 3.4 (câu của lệnh cài đặt)."
  depends_on: [US-04-cai-dat-ban-dau-va-thong-bao, US-06-quan-ly-nguoi-dung]
  acceptance_criteria:
    - "Chạy lệnh với đủ thông tin của văn bản cho một quản trị viên Đã khóa: tài khoản về Đang hoạt động, không còn phiên nào mở, khóa tạm và số lần sai bị xóa, chủ tài khoản nhận mật khẩu tạm mới và mật khẩu cũ không dùng được; cửa sổ lệnh hiện câu Mở khóa của bước 6, nhiều pháp nhân thì liệt kê; mật khẩu tạm không hiện ở cửa sổ lệnh hay log; pháp nhân đang ngừng hoạt động vẫn chạy được (Chính, bước 4, bước 6, QT-04, QT-05 h, QT-07, QT-10 e, QT-16.3 a)"
    - "Tài khoản bị khóa khẩn mở được bằng lệnh dù pháp nhân còn quản trị viên đang hoạt động khác; mở xong thì dấu khóa khẩn mất, lần khóa bằng tay sau đó mở lại được trên màn hình (QT-10a e, QT-48 d, 3d)"
    - "Mọi Tổng giám đốc đang hoạt động nhận ngay một thông báo kiểm soát theo mẫu của lệnh, nêu người chạy lệnh, việc mở khóa, số và ngày văn bản; nhật ký có một dòng của lệnh kèm họ tên người chạy, số và ngày văn bản (bước 5, QT-48b d, Bảng 3.3a, FIN-21 dòng 3a)"
    - "Thiếu thông tin bắt buộc thì lệnh dừng với câu 3a nêu đúng trường thiếu; người chạy lệnh hoặc người ký trùng họ tên với người được giao thì dừng với câu tương ứng của 3b; không đổi gì (3a, 3b, QT-48b a b)"
    - "Mỗi số văn bản chỉ dùng được cho một lệnh, kể cả khi hai lệnh cùng số chạy cùng lúc; lệnh dừng vì bất kỳ lý do nào thì số đó chưa bị tính là đã dùng (3c, QT-48b c)"
    - "Mở khóa tài khoản không bị khóa khẩn bị chặn bằng câu 3d khi một pháp nhân trong văn bản còn quản trị viên đang hoạt động khác, trừ khi người chạy lệnh khai rõ văn bản ghi người đó quên mật khẩu hoặc vắng mặt dài (3d, QT-48 b)"
    - "Pháp nhân không có trong hệ thống, hoặc người được giao là người đã nghỉ việc hay có hồ sơ đã ghi ngày nghỉ việc ở pháp nhân trong văn bản, kể cả khi tài khoản bị khóa khẩn: lệnh dừng với câu của 3f, không đổi gì (3f, QT-10 f, QT-43.4, QT-43.7 b)"
    - "Các tình huống Bảng 3.4 chưa có câu, theo quyết định ngày 2026-12-25 của người dùng (mục Open questions): thiếu pháp nhân, email không có tài khoản, tài khoản không Đã khóa, người được giao không bị khóa khẩn mà không giữ vai trò Quản trị ở pháp nhân trong văn bản thì lệnh dừng với đúng câu đã chốt, không đổi gì; tài khoản bị khóa khẩn mở được dù không còn vai trò Quản trị; đã mở khóa mà email mật khẩu tạm gửi lỗi thì hiện câu đã chốt, mã thoát 2, số văn bản tính là đã dùng"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có lệnh quản trị dựng sẵn nào; mới có lệnh cài đặt (finny_be/src/setup.ts) làm mẫu cách chạy, cách ghi nhật ký của lệnh và cách báo Tổng giám đốc"
      - "Chưa có nơi lưu số văn bản đã dùng"
      - "Mẫu thông báo kiểm soát chưa có dạng của lệnh (người chạy lệnh, việc, số và ngày văn bản)"
      - "Đường mở khóa duy nhất hiện có là của màn hình; sau TASK-1360 đường đó từ chối tài khoản bị khóa khẩn, nên cần một đường mở khóa riêng cho lệnh, xóa được dấu khóa khẩn"
      - "docs/operations.md chưa có hướng dẫn chạy lệnh"
    last_verified: 2026-12-25
```

## Open questions for PO

Không còn câu nào chờ. Bốn câu dưới đây **đã chốt: người dùng quyết ngày 2026-12-25, làm theo đề xuất, không tạo issue; đặc tả BA (Bảng 3.4) chưa ghi**. BA bổ sung đặc tả khác đi thì sửa câu chữ ở `ADMIN_COMMAND_TEXT` (`finny_be/src/modules/admin-command/admin-command.report.ts`) và điều kiện ở `decideUnlock` (`admin-command.rules.ts`).

1. **(đã chốt) Với việc mở khóa, "các pháp nhân" có bắt buộc không, và thiếu thì hiện câu gì?**
   Bắt buộc ít nhất một pháp nhân. Thiếu thì dừng: "Thiếu pháp nhân. Hãy nhập đủ theo văn bản".
   Bối cảnh: bước 2 của Bảng 3.4 có nhập "các pháp nhân", câu bước 6 và ngoại lệ 3d đều cần pháp nhân, nhưng danh sách trường thiếu của 3a không có.

2. **(đã chốt) Ba tình huống chưa có câu ở Bảng 3.4 thì lệnh hiện câu gì?**
   Dừng, không đổi gì, mã thoát 1, số văn bản chưa bị dùng:
   - email không có tài khoản: "Không có tài khoản nào dùng email qc@mindra.vn. Hãy kiểm tra lại văn bản";
   - tài khoản không ở trạng thái Đã khóa: "Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản";
   - không giữ vai trò Quản trị ở pháp nhân ghi trong văn bản: "Người được giao không giữ vai trò Quản trị tại Mindra. Hãy kiểm tra lại văn bản" (nhiều pháp nhân thì liệt kê những nơi thiếu vai trò).

3. **(đã chốt) Tài khoản bị khóa khẩn rồi bị gỡ vai trò Quản trị trong lúc Đã khóa thì lệnh có mở được không?**
   Mở được: tài khoản bị khóa khẩn không phải giữ vai trò Quản trị, vì lệnh là lối duy nhất mở tài khoản đó (QT-10a e). Tài khoản khóa thường vẫn phải giữ vai trò Quản trị ở mọi pháp nhân trong văn bản.

4. **(đã chốt) Lệnh đã mở khóa xong nhưng email mật khẩu tạm gửi lỗi thì hiện câu gì, và lấy mật khẩu tạm bằng cách nào?**
   Hiện "Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới qc@mindra.vn", mã thoát 2, số văn bản tính là đã dùng. Quản trị viên khác bấm Cấp mật khẩu tạm; không còn ai thì cần văn bản mới. Giới hạn đã biết: việc "cấp lại mật khẩu tạm" của lệnh chưa làm (ghi trong `docs/operations.md` mục 13).

Last synced: 2026-12-25
