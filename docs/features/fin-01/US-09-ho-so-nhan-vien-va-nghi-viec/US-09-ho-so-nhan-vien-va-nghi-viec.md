```yaml
user_story:
  id: US-09-ho-so-nhan-vien-va-nghi-viec
  group: fin-01
  title: "Hồ sơ nhân viên, đề nghị đổi tài khoản nhận lương, nghỉ việc, làm việc lại và các việc hệ thống chạy theo giờ"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-01/uc-4-08-quan-ly-ho-so-nhan-vien.md, docs/product/release-0/fin-01/system-jobs.md"
    sequence: "docs/product/release-0/fin-01/sequences.md#9-đề-nghị-và-duyệt-đổi-tài-khoản-nhận-lương, #10-nghỉ-việc, #16-thêm-và-sửa-hồ-sơ-nhân-viên, #17-làm-việc-lại-và-xóa-hồ-sơ, #21-xóa-dữ-liệu-hết-hạn-và-báo-cáo-cuối-tháng"
    rules: "FIN-01 QT-03b, QT-10, QT-11, QT-16.2, QT-19, QT-21, QT-21a, QT-21b, QT-21c, QT-22, QT-23.1 đến QT-23.4a, QT-31.6, QT-33, QT-34, QT-43 đến QT-43.7, QT-43.8 (TASK-1359), QT-44.1 đến QT-44.9, QT-46.1 đến QT-46.7, QT-49, QT-49a, QT-49b; Bảng 3.2, 3.3a, 3.3b, 3.3d, 3.6, 3.8, 4.8, 4.8b"
    figma: "382:1161"
    latest_spec: "TASK-1359: repo anhdt-mindra/finny-tai-lieu-ba, docs/r0-fin-01.md, commit 5f69317 ngày 2026-12-25: QT-43.8, QT-21 b, mục 4.8 luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny, ngoại lệ 5a, 5b, 5k, 5l, câu 5i lý do 2, mục 6 dòng 22 c (MSG-CHUNG-19), bảng Kiểm thêm khi nghiệm thu dòng 22, 25, 43 đến 47, Bảng 3.3b dòng cần chú ý, Bảng 3.6, 3.8, 4.8, mục 4.12 bước 3. Các đoạn này đã chép vào docs/product/release-0/fin-01 ngày 2026-12-25, trừ câu 5i lý do 2 và QT-43.7 g; phần còn lại của bản chép vẫn theo bản cũ"
  tasky: TASK-1138, TASK-1359
  in_scope: "UC 4.8 trọn: danh sách, xem, thêm, sửa, xóa hồ sơ; gửi, rút, duyệt, từ chối đề nghị nhập, đổi, bỏ tài khoản nhận lương kèm giấy tờ ngân hàng; ghi nhận, sửa, hủy nghỉ việc; làm việc lại, Ghi nhầm ngày nghỉ việc; lịch sử thay đổi hồ sơ. Khối dữ liệu cá nhân và tài khoản nhận lương trên trang Hồ sơ của tôi (US-05 để lại). Việc chạy 00:00 (biểu đồ 10), việc 02:00 (xóa theo hạn lưu, xóa trắng QT-21b, dọn dòng login_failure_counters cũ do US-02 để lại), báo cáo ngoại lệ cuối tháng gửi email (US-08 để lại). Backend đủ mọi nhánh; frontend chỉ phần Figma vẽ, thêm mục Nhân viên vào thanh tab Quản trị. Email bảo mật và thông báo kiểm soát gửi bằng email như các story trước. TASK-1359: luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny (QT-43.8): ô \"Đã nghỉ trước 01/01/2027\" ở hộp Thêm nhân viên, lưu thẳng Đã nghỉ việc không nối tài khoản, việc 00:00 không xét, miễn số CCCD khi còn Đã nghỉ việc và hết miễn khi về Đang làm việc (sửa hồ sơ, bộ lọc Thiếu số CCCD, dòng cần chú ý của Rà soát quyền và của báo cáo ngoại lệ hằng tháng), chặn nối tài khoản khi còn Đã nghỉ việc, quy tắc ký tự của ô mã nhân viên ở luồng này (5b, mục 6 dòng 22 c), câu 5a, 5b theo bản BA và câu báo sau khi thêm theo Bảng 3.6 cho mọi hồ sơ; cả backend và frontend."
  out_of_scope: "Mọi tin Lark (TASK-1149): tin cho người duyệt, kết quả cho người gửi, việc nhắc 08:00 (QT-44.7 b đến d), tin cho quản trị viên khi nghỉ việc, làm việc lại, không gỡ được vai trò (QT-43.3, QT-43.2c c, QT-23.4a d), tin cho Nhân sự về trưởng phòng nghỉ việc. Cảnh báo còn tạm ứng N2 và tin cho kế toán (QT-23.3) cùng điều kiện đã phát sinh bút toán, số dư, phiếu, chứng từ của X1a: cần số liệu kế toán (FIN-13). Người giữ quỹ (FIN-02, FIN-10). 'Số ngày nhắc lại' (FIN-02). Màn hình báo cáo cuối tháng và nút xác nhận đã xem (FIN-21). Chọn nhân viên trên chứng từ (QT-43.1 b). Ủy quyền duyệt (QT-44.9 e) và QT-44.10 (Release 1). Phần màn hình không có frame Figma (câu hỏi 4): không dựng, backend vẫn làm. Các thay đổi của đặc tả sau bản chép local (TASK-1141 đến TASK-1149). Việc máy chủ giới hạn người đã nghỉ còn tài khoản mở ở mỗi yêu cầu, kể cả phiên mở từ trước và việc xem, duyệt, từ chối, rút đề nghị tài khoản nhận lương của người này (QT-43.4 e, đặc tả ngày 2026-12-25, TASK-1313): làm ở US-02, case H41 đến H56 và R48 của TC-02; case H43 của story này giữ nguyên. TASK-1359 không làm: phần của FIN-13 trong QT-43.8 c, f (kế toán chọn hồ sơ khi lập bút toán, tệp lương 4.16 và tệp bút toán 4.17 theo FIN-13 QT-82, QT-83, số dư tạm ứng tài khoản 141): code FIN-13 đã tìm hồ sơ theo mã trong pháp nhân, story này không sửa, chỉ kiểm lại ô tìm nhân viên. Chữ xám \"đã nghỉ việc và không có tài khoản đăng nhập được\" dưới mục Tài khoản nhận lương và việc bỏ nút đề nghị trên màn Nhân viên (QT-44.2 i, ngoại lệ 2b, kiểm thêm dòng 25): thuộc TASK-1353. Hàng \"Nối hồ sơ với tài khoản lần đầu\" của Bảng 3.7b và QT-43.7 g cho hồ sơ thường (story chỉ chặn hồ sơ loại QT-43.8), QT-43.7 c, h và thứ tự tám lý do của 5i. Các điểm bản BA đổi chung cho mọi hồ sơ: quy tắc ký tự của ô mã ở hồ sơ thường (TASK-1288 ô 31), mã nhân viên sửa được, ngoại lệ 2d. Dòng \"Hồ sơ thiếu số CCCD\" của Rà soát quyền đang chỉ lấy hồ sơ Đang làm việc: giữ nguyên. Màn hình báo cáo ngoại lệ hằng tháng (FIN-21): story chỉ đổi dòng cần chú ý trong email báo cáo đang có. Tin Lark (TASK-1149)."
  depends_on: [US-04-cai-dat-ban-dau-va-thong-bao, US-05-doi-mat-khau-va-ho-so-cua-toi, US-07-phap-nhan-va-phong-ban, US-08-vai-tro-ma-tran-quyen-va-ra-soat]
  acceptance_criteria:
    - "Danh sách và xem (bước 1, 2a đến 2c): người có quyền Xem ở hàng FIN-01-HR thấy nhân viên của pháp nhân đang làm việc với cột theo Bảng 3.8; số CCCD, mã số thuế, BHXH, tài khoản nhận lương chỉ hiện 4 số cuối ở mọi màn hình, hộp thoại, email và nhật ký; chỉ Nhân sự và Kế toán trưởng tại pháp nhân của hồ sơ bấm Hiện, mỗi lần ghi nhật ký; người không giữ vai trò Nhân sự chỉ xem kể cả khi có ô Sửa; Hồ sơ của tôi hiện các số đã che và dòng đề nghị chờ duyệt của chính mình (QT-21, QT-21a, QT-23.1, QT-44.2 e)"
    - "Thêm và sửa (5a đến 5k): lưu hồ sơ theo Bảng 4.8, báo mọi trường sai cùng lúc; mã, CCCD, mã số thuế, BHXH không trùng trong pháp nhân, một tài khoản nối một hồ sơ mỗi pháp nhân; nối tài khoản thì họ tên lấy từ tài khoản và phòng ban của người dùng theo hồ sơ; sửa chỉ kiểm ô vừa đổi, lần sửa đầu hồ sơ nạp sẵn phải nhập CCCD; bỏ, đổi tài khoản nối bị chặn theo QT-43.7; thêm có tài khoản nhận lương thì nhập lại mật khẩu và tạo đề nghị, ba ô trên hồ sơ còn trống (QT-19, QT-21, QT-21l, QT-22, QT-43.7, QT-44.2)"
    - "Gửi và rút đề nghị (biểu đồ 9, Đ1a, Đ2a đến Đ2h, Đ3a): Nhân sự gửi đề nghị nhập, đổi hoặc bỏ kèm giấy tờ PDF hoặc ảnh tối đa 20 MB và nhập lại mật khẩu, kể cả cho hồ sơ của mình và hồ sơ Đã nghỉ việc; vai trò duyệt được chốt lúc gửi theo Bảng 3.2, không bao giờ bị chặn vì thiếu người duyệt; mỗi hồ sơ một đề nghị Chờ duyệt kể cả khi hai người gửi cùng lúc; số trùng hồ sơ khác hoặc đề nghị chờ khác thì cảnh báo, không chặn; chỉ người gửi rút được (QT-44.1, QT-44.2, QT-44.5, QT-44.6, QT-44.7b)"
    - "Duyệt và từ chối (D1a, D3a đến D3e): chỉ người duyệt hợp lệ theo vai trò đã chốt mở được hộp thoại, chạy theo pháp nhân của hồ sơ, không phải người gửi hay chủ hồ sơ; số mới hiện đủ, mở hộp thoại và mở giấy tờ đều ghi nhật ký; duyệt cần mật khẩu, chép tài khoản mới vào hồ sơ, gửi email bảo mật tới mọi địa chỉ 90 ngày, số trùng hồ sơ khác thì Tổng giám đốc nhận thông báo kiểm soát; từ chối cần lý do; đề nghị đã quyết định hoặc tài khoản đang dùng đã đổi thì không đổi gì (QT-44.4, QT-44.5, QT-44.7, QT-44.7a, QT-44.7b, QT-44.8)"
    - "Ghi nhận nghỉ việc (biểu đồ 10, N1a đến N4a): lưu ngày làm việc cuối, hồ sơ vẫn Đang làm việc tới 00:00 hôm sau; sửa, hủy được khi còn Đang làm việc; không đòi CCCD; người nối hồ sơ nhận email bảo mật mỗi lần ghi, sửa, hủy; hồ sơ của người giữ vai trò Gửi ngay hoặc của chính người ghi thì Tổng giám đốc nhận thông báo kiểm soát; từ lúc ghi không gán thêm vai trò ở pháp nhân đó (QT-21 e, QT-23.1a, QT-43, QT-43.5, QT-43.7)"
    - "Làm việc lại và xóa (biểu đồ 17, L1a đến L3a, X1b đến X1e): ngày làm việc lại sau ngày nghỉ, hôm nay hoặc đã qua thì về Đang làm việc ngay, sửa, hủy được trước ngày đó; Ghi nhầm ngày nghỉ việc đưa hồ sơ về ngay và giữ ngày vào làm cũ; không tự mở khóa tài khoản; xóa chỉ được hồ sơ chưa có tài khoản nhận lương, đề nghị, không là quản lý trực tiếp hay trưởng phòng, mọi câu vướng hiện cùng lúc (QT-21b f, QT-23.2, QT-23.4, QT-23.4a)"
    - "Việc 00:00 (system-jobs, QT-43.6): làm việc lại trước, chuyển Đã nghỉ việc sau, rồi xét từng người: không còn hồ sơ Đang làm việc ở đâu thì khóa tài khoản, kết thúc phiên, gửi email; còn thì chỉ gỡ vai trò ở pháp nhân đó trừ vai trò bị chặn gỡ; mất quản trị viên hoặc Tổng giám đốc cuối thì báo ngay Tổng giám đốc; người đã nghỉ còn tài khoản mở chỉ vào được Hồ sơ của tôi; chạy lại hay chạy bù không làm hai lần, hỏng giữa chừng thì phần đó không đổi (QT-10, QT-43.1 đến QT-43.4, QT-43.6a, QT-46.7)"
    - "Việc 02:00 và báo cáo cuối tháng (biểu đồ 21): xóa lượt đăng nhập quá 2 năm, phiên kết thúc quá 1 năm, nhật ký và đề nghị quá hạn 10 năm từ dòng cũ nhất, dòng đếm đăng nhập sai đã cũ, xóa trắng dữ liệu cá nhân hết hạn; mỗi lần xóa một dòng nhật ký; đầu tháng mỗi pháp nhân có báo cáo ngoại lệ của tháng trước theo Bảng 3.3b, kèm tài khoản 90 ngày không đăng nhập, số tài khoản chỉ 4 số cuối, gửi Tổng giám đốc (QT-21b, QT-46.2, QT-46.3, QT-46.6, QT-49, QT-49a, QT-49b)"
    - "TASK-1359, biểu mẫu: ở hộp Thêm nhân viên, Nhân sự chọn ô \"Đã nghỉ trước 01/01/2027\" thì ô Tài khoản người dùng ẩn, có thêm ô Ngày nghỉ việc; bốn ô bắt buộc là mã nhân viên, họ và tên, phòng ban, ngày nghỉ việc; số CCCD không bắt buộc; chức danh, quản lý trực tiếp, mã số thuế, số sổ BHXH, ngày vào làm vẫn hiện và không bắt buộc; bỏ chọn ô thì biểu mẫu về như thêm hồ sơ thường (luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny bước 1, Bảng 4.8, QT-43.8 a, b, d)"
    - "TASK-1359, lưu: hồ sơ vào thẳng Đã nghỉ việc với ngày nghỉ việc đã nhập, không nối tài khoản, ba ô tài khoản nhận lương trống, có một dòng nhật ký; màn hình hiện \"Đã thêm hồ sơ nhân viên NV0019\" của Bảng 3.6, câu này áp cho mọi lần thêm hồ sơ; không có email, thông báo kiểm soát hay câu hỏi xác nhận nào (bước 2, QT-43.8 a, Bảng 3.6, kiểm thêm dòng 22, 44)"
    - "TASK-1359, kiểm khi lưu: thiếu một trong bốn ô bắt buộc, trùng mã, phòng ban hoặc quản lý trực tiếp không hợp lệ, năm không hợp lý, ngày nghỉ việc từ 01/01/2027 trở đi, ngày nghỉ việc trước ngày vào làm thì báo mọi ô sai cùng lúc và không lưu; số CCCD, mã số thuế, số sổ BHXH chỉ kiểm trùng và định dạng khi có điền; yêu cầu gửi thẳng kèm tài khoản người dùng hoặc tài khoản nhận lương bị từ chối; người không được thêm hồ sơ thường cũng không thêm được hồ sơ này (5a, 5b, 5d, 5f, 5g, 5k, 5l, N1a theo issue #127, 2a, QT-43.8 e)"
    - "TASK-1359, ký tự của mã: khi ô \"Đã nghỉ trước 01/01/2027\" được chọn, ô Mã nhân viên không nhận ký tự gõ ngoài chữ không dấu, chữ số và các dấu - _ . ; dán chuỗi có ký tự ngoài danh sách, hoặc gõ mã lạ rồi mới chọn ô, thì bấm Lưu ô đỏ, hiện \"Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại\", không lưu; API thêm hồ sơ loại này cũng từ chối; hồ sơ thường giữ như trước (5b, mục 6 dòng 22 c, MSG-CHUNG-19, kiểm thêm dòng 47)"
    - "TASK-1359, câu báo: thiếu ô bắt buộc hiện \"Chưa nhập Họ và tên. Hãy nhập Họ và tên\"; trùng mã hiện \"Mã nhân viên NV0019 đã có ở Mindra. Hãy nhập mã nhân viên khác\"; hai câu này áp cho mọi hồ sơ nhân viên (5a, 5b)"
    - "TASK-1359, việc 00:00: hồ sơ thêm theo luồng này không bị việc nghỉ việc lúc 00:00 xét, lần chạy không đổi hồ sơ, không khóa tài khoản, không gỡ vai trò, không gửi tin và không thêm dòng nhật ký cho hồ sơ này; hồ sơ khác vẫn được xét như trước (QT-43.8 a, QT-43.6, kiểm thêm dòng 22)"
    - "TASK-1359, miễn số CCCD: khi hồ sơ loại này còn Đã nghỉ việc, sửa hồ sơ không nhập số CCCD vẫn lưu được, và hồ sơ không hiện ở bộ lọc \"Thiếu số CCCD\", ở dòng \"Hồ sơ thiếu số CCCD\" của Rà soát quyền và ở dòng cần chú ý của báo cáo ngoại lệ hằng tháng; hồ sơ thường thiếu số CCCD vẫn hiện và vẫn bị đòi như trước (QT-21 b, QT-43.8 d, Bảng 3.3b, Bảng 3.8, 4.12 bước 3)"
    - "TASK-1359, hết miễn: khi hồ sơ về Đang làm việc (tới ngày làm việc lại lúc 00:00, ngày làm việc lại là hôm nay hoặc đã qua, hoặc Sửa ngày nghỉ ghi nhầm) thì hồ sơ chưa có số CCCD hiện ở ba chỗ trên và lần sửa đầu phải nhập số CCCD; từ đó hồ sơ như hồ sơ thường, lần nghỉ việc sau được việc 00:00 xét và không được miễn lại; trước ngày làm việc lại hồ sơ vẫn Đã nghỉ việc và vẫn được miễn (QT-43.8 g, QT-23.4, QT-23.4a, kiểm thêm dòng 43)"
    - "TASK-1359, tài khoản: khi hồ sơ loại này còn Đã nghỉ việc, nối tài khoản người dùng ở biểu mẫu Sửa hoặc qua API bị từ chối bằng câu 5i lý do 2 của bản BA, không lưu; sau khi hồ sơ về Đang làm việc thì nối được như hồ sơ thường (QT-43.8 a, 5i)"
    - "TASK-1359, không đổi: việc 02:00 xóa trắng hồ sơ loại này theo hạn tính từ ngày nghỉ việc đã nhập; ô tìm nhân viên của bút toán tìm được hồ sơ này khi gõ đủ mã hoặc từ 3 ký tự họ tên và không hiện ở danh sách mặc định; Làm việc lại, Sửa ngày nghỉ ghi nhầm, xóa hồ sơ dùng được như với mọi hồ sơ Đã nghỉ việc (QT-43.8 c, d, QT-21b, QT-43.1 b, QT-23.2, QT-23.4)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bảng employees, payroll_account_requests, banks đã có (hồ sơ nạp sẵn ở US-04); chưa có module nhân viên ở backend, chưa có feature nhân viên ở frontend"
      - "payroll_account_requests thiếu loại đề nghị (ngân hàng, số mới đang bắt buộc nên chưa lưu được đề nghị Bỏ), tệp giấy tờ, thời điểm rút; employees thiếu ngày làm việc lại, dấu đã xét nghỉ việc, thời điểm đổi tài khoản nhận lương gần nhất"
      - "PiiCipherService chưa có AAD (US-01 để lại); cột mã hóa không so trùng được bằng unique index, cần cột băm để kiểm trùng CCCD, mã số thuế, BHXH, số tài khoản"
      - "Chưa có chỗ lưu tệp: bảng tệp căn cứ có cột fileKey nhưng chưa có dịch vụ lưu, tải lên, tải xuống"
      - "Chưa có bộ chạy việc theo lịch (không có @nestjs/schedule, Cron, setInterval): cần một lần chạy mỗi lúc, chạy bù ngày đã lỡ"
      - "Thiếu mẫu email bảo mật về nghỉ việc, tài khoản nhận lương và thông báo kiểm soát về nghỉ việc, số trùng, mất quản trị viên hoặc Tổng giám đốc; chọn Tổng giám đốc đang hoạt động chưa loại người đã nghỉ việc (US-04 để lại)"
      - "Frontend: Hồ sơ của tôi chưa có khối dữ liệu cá nhân và tài khoản nhận lương; thanh tab Quản trị chưa có mục Nhân viên"
      - "TASK-1359: thêm hồ sơ luôn lưu ở Đang làm việc và không nhận ngày nghỉ việc; bảng `employees` chưa có dấu để biết hồ sơ thêm theo QT-43.8"
      - "TASK-1359: hồ sơ chưa có số CCCD luôn bị đòi số ở lần sửa đầu; bộ lọc \"Thiếu số CCCD\" và dòng cần chú ý của báo cáo ngoại lệ hằng tháng lấy mọi hồ sơ chưa có số CCCD"
      - "TASK-1359: hồ sơ Đã nghỉ việc chưa nối tài khoản vẫn nối được tài khoản đang hoạt động ở biểu mẫu Sửa"
      - "TASK-1359: hộp Thêm nhân viên chưa có ô \"Đã nghỉ trước 01/01/2027\" và ô Ngày nghỉ việc; câu báo sau khi thêm đang dùng chung câu \"Đã lưu hồ sơ nhân viên\" của sửa"
    last_verified: 2026-12-25
```

## Open questions for PO

1. **(đã chốt 2026-12-10) Story theo bản đặc tả nào?**
   Theo bản chép local như các story trước. Chủ dự án quyết chưa cập nhật bản chép lên v2.39 của BA; chỗ lệch của 4.8 xử lý cùng đợt TASK-1141 đến TASK-1149.

2. **(đã chốt 2026-12-11) Người duyệt mở hộp thoại duyệt từ đâu?**
   Chốt: mục "Đề nghị chờ tôi duyệt (n)" ở menu tài khoản, theo Figma 736:362217.
   Chủ dự án cho làm trước phần không vướng: dựng trang theo frame 739:84235, chỉ chưa gắn đường dẫn vào trang cho tới khi chốt chỗ đặt (thẻ trên trang Hệ thống hay menu tài khoản).
   Why it matters: đặc tả cho hai lối vào là đường dẫn trong tin Lark (chưa có) và trang "Đề nghị chờ tôi duyệt". Không có lối nào thì Kế toán trưởng, Tổng giám đốc không biết và không mở được đề nghị, criterion Duyệt không kiểm được trên màn hình.
   Cập nhật 2026-12-11: Figma có trang này ở section 4.2 (frame 739:84235 "Đề nghị chờ tôi duyệt — danh sách"): breadcrumb Quản trị, lọc Loại và Pháp nhân, bảng Loại, Pháp nhân, Người gửi, Thời điểm gửi, Số ngày đã chờ, Nội dung; bấm một dòng mở hộp duyệt. Bảng có cả loại "Đổi mã đối tác" của FIN-03.
   Best guess: dựng trang theo frame 739:84235, chỉ lấy loại Đổi tài khoản nhận lương (loại của FIN-03 để story đó); mỗi dòng mở hộp thoại duyệt đã vẽ; không gửi email thay tin Lark. Còn cần chốt: lối vào trang (Figma không vẽ chỗ đặt link trong menu tài khoản hay trang Hệ thống).

3. **(đã chốt 2026-12-11) Biểu mẫu Sửa hồ sơ không có frame riêng; dùng lại hộp Thêm nhân viên được không?**
   Chốt: dùng lại hộp Thêm, mã chỉ xem, bỏ ba ô tài khoản nhận lương và ô giấy tờ.
   Chủ dự án cho làm trước phần không vướng: backend sửa hồ sơ làm đủ; giao diện biểu mẫu Sửa chờ chốt.
   Why it matters: luồng sửa là luồng chính, và tám hồ sơ nạp sẵn phải sửa để nhập số CCCD (QT-21 d).
   Best guess: dùng lại hộp Thêm nhân viên, mã nhân viên chỉ xem, bỏ ba ô tài khoản nhận lương và ô giấy tờ.

4. **(đã chốt 2026-12-11) Phần nào Figma chưa vẽ?**
   Chốt: chủ dự án đồng ý dựng các phần chưa vẽ từ khung có sẵn và câu chữ của đặc tả (bảng đối chiếu trong plan.md). Hộp xác nhận Rút đề nghị dùng câu "Rút đề nghị đổi tài khoản nhận lương của NV012? Đề nghị sẽ không còn chờ duyệt". Nút In của danh sách để task QT-29 f. Tải và mở giấy tờ ngân hàng trên màn hình chờ cùng TASK-1148 (chức năng tải tệp đang bị chặn): backend đã có, frontend chưa dựng hộp gửi đề nghị và nút Mở giấy tờ.
   Why it matters: phần không có design thì không dựng trên màn hình. Figma có: danh sách, thêm hồ sơ báo lỗi, hồ sơ, gửi đề nghị, duyệt, từ chối thiếu lý do, ghi nhận nghỉ việc (bản còn tạm ứng), làm việc lại, xóa bị chặn, lịch sử thay đổi hồ sơ; bản tablet, mobile, nền tối chỉ cho hồ sơ và hộp thoại duyệt. Không thấy frame cho: hộp xác nhận rút đề nghị, sửa và hủy ngày nghỉ việc, câu hỏi "sẽ chuyển Đã nghỉ việc lúc 00:00", cảnh báo 90 ngày N1c, cảnh báo số trùng 5j, Đ2f, Đ2g, sửa và hủy ngày làm việc lại, hộp xác nhận xóa khi không vướng. Kiểm lại 2026-12-11: section 4.8 không thêm frame trạng thái nào (chỉ thêm mũi tên, nhãn và ghi chú tác nhân); khối Tài khoản nhận lương và Dữ liệu cá nhân của Hồ sơ của tôi có ở frame 736:369342 (section 4.2), che số, kèm câu "Muốn đổi tài khoản nhận lương, hãy đưa giấy tờ ngân hàng cho bộ phận Nhân sự".
   Best guess: /plan đối chiếu từng nhánh với Figma (kể cả ô Ghi nhầm ngày nghỉ việc trong hộp Làm việc lại) và liệt kê phần thiếu như US-07; backend làm đủ.

5. **(non-blocking) Báo cáo cuối tháng gửi thế nào khi chưa có FIN-21?**
   Why it matters: QT-46.2 đặt báo cáo ở FIN-21 (màn hình, xác nhận đã xem), Lark chưa có.
   Best guess: ngày 1 hằng tháng, mỗi pháp nhân một email cho Tổng giám đốc (chưa có thì Tổng giám đốc Hoàn Long) tóm tắt các việc của Bảng 3.3b lấy từ nhật ký; màn hình và xác nhận đã xem để FIN-21.

6. **(non-blocking) US-04 còn để cho US-09 lệnh khôi phục QT-48 và email "20 lần nhập sai trong 1 giờ" (QT-05b); có thuộc story này không?**
   Why it matters: hai việc này không nằm trong UC 4.8 và các biểu đồ của TASK-1138.
   Best guess: không thuộc story này; tách task riêng.

7. **(đã chốt 2026-12-11) Mã nhân viên và các số cá nhân so trùng thế nào?**
   Chủ dự án chốt: mã so không phân biệt hoa thường ("nv012" trùng "NV012"); bỏ khoảng trắng đầu, cuối ở mọi trường chữ; CCCD, mã số thuế, BHXH tự bỏ dấu cách, dấu gạch như số tài khoản (QT-44.1 d).

8. **(đã có trong đặc tả) Ô tìm của danh sách nhân viên có bỏ dấu tiếng Việt không?**
   Bảng 3.8 (rules.md) đã nói: tìm theo mã, họ tên, không phân biệt dấu và hoa thường; lọc theo phòng ban, trạng thái và ba bộ lọc "Có ngày nghỉ việc", "Chưa nối tài khoản", "Thiếu số CCCD"; xếp theo mã; chia trang 50 dòng.

9. **(đã chốt 2026-12-11) Giấy tờ ngân hàng kiểm theo đuôi tệp hay theo nội dung?**
   Chủ dự án chốt: làm theo đặc tả, không thêm quy tắc. QT-44.2 f và Đ2h chỉ đòi tệp là PDF hoặc ảnh, tối đa 20 MB; code hiện nhận ra PDF, ảnh bằng nội dung tệp, đáp ứng yêu cầu đó nên giữ nguyên.

Câu 10 đến 12 là của TASK-1359. BA đã trả lời câu 10 và 11 ngày 2026-12-25, đúng cách đang làm; đặc tả sẽ cập nhật ở lượt sau.

10. **(non-blocking) Issue #127 ở finny-tai-lieu-ba: thêm hồ sơ người đã nghỉ trước 01/01/2027 mà ngày nghỉ việc trước ngày vào làm thì có chặn như N1a không?**
   BA trả lời: có chặn, dùng lại câu N1a dưới ô Ngày nghỉ việc; kiểm theo thứ tự 5k, 5l, N1a và chỉ hiện câu của lỗi gặp trước; Ngày vào làm trống thì không kiểm, hai ngày bằng nhau thì lưu được.

11. **(non-blocking) Issue #128 ở finny-tai-lieu-ba: hồ sơ loại QT-43.8 đã làm việc lại rồi nghỉ tiếp mà chưa có số CCCD thì có được miễn số CCCD lần nữa không?**
   BA trả lời: không miễn lại ở cả hai đường; dấu của hồ sơ loại này bị bỏ khi hồ sơ về Đang làm việc.

12. **(non-blocking) Figma (382:1161) đã có khung cho ô "Đã nghỉ trước 01/01/2027" và ô Ngày nghỉ việc trong hộp Thêm nhân viên chưa?**
   Why it matters: chưa kiểm Figma ở lần refine này; không có khung thì phải dựng từ khung có sẵn như các phần ở bảng "Phần Figma chưa vẽ" của plan.md, và chủ dự án cần duyệt cách dựng.
   Best guess: ô đánh dấu đặt ở đầu biểu mẫu, dựng như ô Ghi nhầm ngày nghỉ việc của hộp Làm việc lại; ô Ngày nghỉ việc dựng như ô ngày của hộp Ghi nhận nghỉ việc. Kiểm Figma ở đầu `/work` và báo nếu khác.

Last synced: 2026-12-25
