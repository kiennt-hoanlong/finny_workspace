```yaml
user_story:
  id: US-03-loai-tien-va-nguon-tien
  group: fin-02
  title: "Loại tiền, nguồn tiền và màn hình Xác nhận của Tổng giám đốc"
  status: DONE
  sources:
    use_case: "finny-tai-lieu-ba docs/r0-fin-02.md mục 4.13 (phần loại tiền), 4.16; docs/r0-fin-21.md mục 4.9 (bản 31d385b, 18/12/2026). Chữ của TASK-1247 đối chiếu docs/r0-fin-02.md bản fb1f16c, 23/12/2026"
    sequence: "docs/product/release-0/fin-02/sequences.md#1-đề-nghị-chờ-tổng-giám-đốc-xác-nhận, #7-thêm-nguồn-tiền, #8-sửa-đổi-người-giữ-quỹ-ngừng-dùng-nguồn-tiền, #22-loại-tiền"
    database: "docs/product/release-0/fin-02/database.md, nhóm F (currencies, cash_sources) và H (approval_requests); bảng đã tạo 16/12/2026"
    figma: "FIN-02 383:1029 (4.13), 383:1095 (4.16); FIN-21 386:1176 (4.9)"
  tasky: TASK-1219, TASK-1247
  in_scope: "UC 4.13 luồng loại tiền: bước 1 đến 6, nhánh 2a đến 2g. UC 4.16: luồng chính bước 1 đến 4 kèm Rút đề nghị; luồng sửa, đổi người giữ quỹ, ngừng dùng, dùng lại, xóa; nhánh 3a đến 3m, 4a, Sửa 1a (phần đã được Tổng giám đốc xác nhận), Đổi người giữ quỹ 2a, Rút đề nghị 2b, Từ chối. FIN-21 UC 4.9 cho bốn loại đề nghị của nguồn tiền (Bảng 4.9 dòng 1): hộp gửi chung có lý do bắt buộc và tệp căn cứ (bước 2, kiểm thêm 5 đến 12), tìm người quyết định (QT-36.1, QT-36.3, 1b, 1c), một đề nghị chờ cho mỗi việc (1a), khóa bản ghi đang chờ (1d, QT-93 f), nhắc lại sau 5 ngày (3a), menu Quản trị › Xác nhận của Tổng giám đốc, danh sách, chi tiết, xác nhận có kiểm lại, từ chối, rút (4a, 6a, 6b, 6c, 6e, 6f). Nạp sẵn VND. Mục Nguồn tiền ở trang Lối vào Danh mục (issue #12; mục Loại tiền ẩn tới khi có màn hình). Thông báo kiểm soát và tin cho người đề nghị, người giữ quỹ (QT-80 g, QT-84). Phần của danh mục khác: ngừng dùng, xóa tài khoản bị chặn khi nguồn tiền còn dùng (UC 4.2 nhánh 1c); bỏ Được kiêm nhiệm của công ty bị chặn khi người giữ quỹ không giữ vai trò Thủ quỹ (QT-80 d). Phần người giữ quỹ ở FIN-01 (user chốt 18/12/2026): tin khi gỡ vai trò (4.9 G3b, QT-37.3 b, d), câu trong hộp khóa và tin khi khóa, khóa khẩn (4.5 bước 5a), dòng thêm trong tin nghỉ việc và tin cho người có ô Sửa FIN-02 (QT-43.3 c), người đã ghi nghỉ việc không chọn được làm người giữ quỹ (QT-43 b), dòng người giữ quỹ ở Hồ sơ của tôi, dòng cần chú ý và ghi chú Được kiêm nhiệm ở màn rà soát quyền (4.12, QT-37.3 e), số đếm trong báo cáo ngoại lệ hằng tháng (Bảng 3.3b); mọi chỗ bỏ qua nguồn tiền Ngừng dùng và Chờ xác nhận tạo (issue #20). Cập nhật chữ theo đặc tả bản fb1f16c, 23/12/2026 (TASK-1247, chỉ đổi chữ, không đổi luồng): hộp hỏi ngừng dùng và xóa loại tiền, hộp hỏi xóa nguồn tiền, câu 2c, tên đề nghị Thêm nguồn tiền, câu Sửa 1a và 1c."
  out_of_scope: "Tỷ giá trên dòng bút toán (luồng tỷ giá của 4.13, QT-54) và dòng 111, 112 bắt buộc có nguồn tiền (QT-61): FIN-13. Các luật cần bút toán và số dư, chưa làm vì chưa có bút toán: ngừng dùng bị chặn khi còn số dư (Ngừng dùng 3a), kiểm lại số dư lúc xác nhận ngừng dùng (Xác nhận 2c), liên kết Xem sổ, khóa năm ô khi nguồn tiền đã có dòng bút toán, xóa bị chặn vì đã có bút toán; ghi vào mục Việc để lại của index. Ba loại đề nghị khác của Bảng 4.9: đổi tham số kiểm soát (story 4), mở lại kỳ (story 5), sửa ngày phát hành và thay tệp báo cáo tài chính, UC 4.3 nhánh 3c (story 5). Số ngày nhắc lại đổi được (QT-88): story 4; tới lúc đó dùng 5 ngày nạp sẵn. Mục nguồn tiền trong báo cáo ngoại lệ hằng tháng (QT-85). Tin Lark: gửi qua email như các tin khác cho tới khi nối Lark. Phần Figma chưa vẽ (trang Loại tiền, các phần còn thiếu của Nguồn tiền và Xác nhận của Tổng giám đốc) làm theo cách bố trí dev ghi ở issue #24, BA đồng ý 18/12/2026."
  depends_on: [US-01-he-thong-tai-khoan, US-02-nam-tai-chinh-va-ky (chỉ trang Lối vào Danh mục), FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan, FIN-01 US-04-cai-dat-ban-dau-va-thong-bao]
  acceptance_criteria:
    - "Danh sách loại tiền có VND nạp sẵn là đồng tiền hạch toán; người có quyền Tạo, Sửa thêm và sửa loại tiền, bị chặn đúng câu khi mã trùng, mã không đúng 3 chữ cái in hoa, thiếu tên, đánh dấu đồng tiền hạch toán cho loại khác VND; số chữ số thập phân khóa khi loại tiền đã được dùng (UC 4.13 bước 1 đến 3, 2a, 2b, 2e, 2f, QT-52)"
    - "Người có quyền Xóa ngừng dùng, dùng lại, xóa loại tiền; bị chặn khi ngừng dùng VND, khi còn nguồn tiền Đang dùng gắn vào hoặc nguồn tiền đang chờ Tổng giám đốc xác nhận tạo mới, dùng lại (câu riêng, issue #19), khi xóa loại tiền đã được dùng; mỗi việc ghi nhật ký (bước 4 đến 6, 2c, 2d, 2g, QT-02, QT-93)"
    - "Danh sách nguồn tiền của công ty đang làm việc xếp theo mã, mặc định ẩn Ngừng dùng, lọc theo loại nguồn, trạng thái, Thiếu tệp; người chỉ có quyền Xem thấy số tài khoản che còn 4 số cuối và bấm Hiện để xem đủ; dòng hiện nhãn Chờ xác nhận, Chờ xác nhận đổi người giữ quỹ, Chờ xác nhận ngừng dùng, Thiếu tệp, Cần đổi người giữ quỹ (không hiện ở nguồn tiền Ngừng dùng); nguồn tiền Ngừng dùng chỉ sửa được tên, không đổi người giữ quỹ (4.16 bước 1, QT-59 e, k, l, QT-93 g, issue #20)"
    - "Thêm nguồn tiền: ô tài khoản kế toán gợi ý nhóm 111, 112 trước, ô người giữ quỹ điền sẵn Kế toán trưởng và chỉ có người đủ điều kiện theo đánh dấu Được kiêm nhiệm; chặn đúng câu ở 3a đến 3e, 3g đến 3m (trùng số tài khoản ở công ty khác chỉ nhắc, thiếu tệp ngân hàng vẫn lưu); qua kiểm thì mở hộp gửi chung, gửi xong nguồn tiền Chờ xác nhận, chưa chọn được, Tổng giám đốc nhận một thông báo kiểm soát (bước 2, 3, QT-59, QT-60, QT-80, QT-83, QT-84 g)"
    - "Sửa nguồn tiền lưu ngay và gửi thông báo kiểm soát; nguồn tiền đã được xác nhận thì năm ô loại nguồn, ngân hàng, số tài khoản, loại tiền, tài khoản kế toán bị khóa với câu Sửa 1a; đổi mức tồn quỹ tối đa thì người giữ quỹ nhận tin (luồng sửa bước 1, Sửa 1a, QT-59 f, h, QT-80 g)"
    - "Đổi người giữ quỹ, ngừng dùng, dùng lại tạo đề nghị chờ Tổng giám đốc, nguồn tiền giữ trạng thái cũ tới khi xác nhận; trong lúc chờ các nút Sửa, Đổi người giữ quỹ, Ngừng dùng, Dùng lại, Xóa mờ và lệnh gửi thẳng bị chặn; người đề nghị rút được khi chưa ai quyết; xóa nguồn tiền chưa được dùng sau khi hỏi xác nhận (luồng sửa bước 2 đến 4, 2a, Rút đề nghị 2b, FIN-21 1a, 1d, QT-83, QT-93 f)"
    - "Màn hình Quản trị › Xác nhận của Tổng giám đốc hiện với người giữ vai trò Tổng giám đốc ở bất kỳ công ty nào và người đã gửi đề nghị, liệt kê ở mọi công ty các đề nghị người đó quyết được và đề nghị của chính họ, đề nghị chờ ở trên; chi tiết theo Bảng 4.9b; chỉ người quyết định thấy Xác nhận, Từ chối, chỉ người đề nghị thấy Rút yêu cầu (FIN-21 4.9 bước 4, 5, 4a, 6c, 6e)"
    - "Người quyết định là Tổng giám đốc đang hoạt động của công ty, khác người đề nghị; công ty không có thì theo thứ tự thay ở FIN-01; người đề nghị là người duy nhất quyết được thì chuyển Tổng giám đốc công ty khác, không còn ai thì không tạo đề nghị (FIN-21 1b, 1c, QT-36.1, QT-36.3, QT-83 d)"
    - "Xác nhận kiểm lại người đề nghị và người giữ quỹ rồi ghi thay đổi, trạng thái và nhật ký cùng một lần lưu; từ chối bắt buộc ý kiến; hai lần bấm cùng lúc chỉ một lần có hiệu lực; người đề nghị nhận tin kết quả, người giữ quỹ mới và cũ nhận tin giao và bàn giao quỹ; lần tạo bị từ chối hoặc rút thì nguồn tiền rời danh mục và mã dùng lại được (FIN-21 bước 6, 7, 6a, 6b, 6f, QT-37.2, QT-59 j, QT-80 g)"
    - "Đề nghị chờ quá 5 ngày thì người quyết định nhận nhắc lại, rồi cứ 5 ngày một lần; công ty ngừng hoạt động thì không nhắc (FIN-21 3a, QT-83 f, QT-38.2)"
    - "Người giữ quỹ mất điều kiện vì bị gỡ vai trò, bị khóa hoặc nghỉ việc: việc đó vẫn làm được; quản trị viên và người có ô Sửa FIN-02 (không còn ai thì Tổng giám đốc) nhận đúng tin, hộp khóa nêu nguồn tiền; màn rà soát quyền có dòng Người giữ quỹ không còn đủ điều kiện tới khi đổi người giữ quỹ, báo cáo tháng đếm dòng đó; Hồ sơ của tôi có dòng người giữ quỹ (FIN-01 4.9 G3b, 4.5 bước 5a, QT-37.3, QT-43.3 c, Bảng 3.3b, 3.3c)"
    - "Ngừng dùng hoặc xóa tài khoản kế toán mà nguồn tiền còn gắn thì bị chặn; bỏ Được kiêm nhiệm của công ty bị chặn khi nguồn tiền đang dùng có người giữ quỹ không giữ vai trò Thủ quỹ (UC 4.2 nhánh 1c, QT-80 d)"
    - "TASK-1247: hộp hỏi ngừng dùng loại tiền, hộp hỏi xóa loại tiền và xóa nguồn tiền, câu chặn ngừng dùng VND ghi đúng chữ của đặc tả bản fb1f16c, 23/12/2026 (4.13 bước 4, 6, 2c; 4.16 Xóa bước 4; QT-93 d)"
    - "TASK-1247: đề nghị thêm nguồn tiền có tên Thêm nguồn tiền ở hộp gửi, màn hình Xác nhận của Tổng giám đốc và các tin gửi đi; câu Sửa 1a, 1c ghi Hãy thêm nguồn tiền mới; tin đã ghi vào hàng chờ trước lần đổi giữ chữ cũ (Bảng 3.3 dòng 1, FIN-21 Bảng 3.1 dòng 1, 2, 8, 4.16 Sửa 1a, 1c)"
    - "TASK-1247: hộp gửi chung khi đổi người giữ quỹ, ngừng dùng, dùng lại nguồn tiền có dòng ghi chú riêng cho từng việc, đúng chữ của đặc tả bản fb1f16c (Bảng 3.3 dòng 2, 3, 4)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bảng currencies, cash_sources, approval_requests đã có; chưa có VND nạp sẵn, module backend, kiểu dùng chung, mã lỗi, API, feature và trang frontend, mục menu Quản trị › Xác nhận của Tổng giám đốc."
      - "Ô chọn tài khoản kế toán dùng API tài khoản của US-01 (đã merge vào develop, PR #56)."
      - "Chưa có loại thông báo cho đề nghị chờ xác nhận, nhắc lại, kết quả đề nghị, giao và bàn giao quỹ, đổi mức tồn quỹ; chưa có việc chạy theo lịch nhắc đề nghị."
      - "Chưa nối Lark: tin Lark của đặc tả gửi qua email như các tin khác (cách FIN-03 đang làm)."
      - "Tìm Tổng giám đốc thay khi công ty không có, và chuyển sang công ty khác, đã có ở luồng đổi mã đối tác của FIN-03; cần tách ra dùng chung."
      - "Figma 4.13 còn vẽ danh mục tỷ giá và ngân hàng lấy tỷ giá đã bỏ, không có khung cho trang Loại tiền; biểu đồ 23, 24 trong sequences.md còn vẽ phần tỷ giá đã bỏ."
      - "Figma lệch đặc tả ở 739:23614 (thiếu ô Lý do) và 743:122734 (tệp xác nhận đánh dấu bắt buộc, chữ câu 3b): BA chốt làm theo đặc tả (issue #17, #18), thiết kế sẽ sửa khung."
      - "TASK-1247: file locale currency, cash-source, approval và bảng tên đề nghị ở backend (approvals.service.ts) còn chữ trước bản fb1f16c; tên đề nghị không lưu trong bảng đề nghị, chỉ có trong tin đã ghi vào hàng chờ gửi."
    last_verified: 2026-12-23
```

## Open questions for PO

1. **(đã trả lời 18/12/2026) Sửa ngày phát hành báo cáo tài chính và thay tệp báo cáo đã nộp (UC 4.3 nhánh 3c, Bảng 4.9 dòng 5) thuộc story nào.**
   Trả lời (user): chuyển sang story 5 (Khóa và mở lại kỳ). Story 3 không phụ thuộc US-02.
2. **(đã trả lời 17/12/2026) Issue #17 ở finny-tai-lieu-ba: hộp gửi Tổng giám đốc xác nhận trên Figma thiếu ô Lý do.**
   Trả lời: theo đặc tả. Một hộp thoại dùng chung cho mọi loại đề nghị, ô Lý do bắt buộc (tối đa 500 ký tự, chỉ khoảng trắng tính là trống), nút "Không" và "Gửi"; tin gửi Tổng giám đốc không chép lý do. Cách làm chi tiết ở comment của issue, dùng khi viết TC.
3. **(đã trả lời 17/12/2026) Issue #18 ở finny-tai-lieu-ba: biểu mẫu Thêm nguồn tiền trên Figma bắt buộc tệp xác nhận và ghi câu 3b khác đặc tả.**
   Trả lời: theo đặc tả cả hai chỗ. Tệp không bắt buộc, thiếu tệp ở nguồn Ngân hàng thì lưu, nhắc màu vàng dưới ô và nhãn "Thiếu tệp"; gắn tệp sau thì nhãn mất; Tiền mặt, Ví điện tử không nhắc. Câu 3b đúng chữ đặc tả, hiện khi lưu với mọi tài khoản ngoài 111, 112.
4. **(đã trả lời 18/12/2026) Issue #19 ở finny-tai-lieu-ba: ngừng dùng loại tiền khi nguồn tiền của nó đang Chờ xác nhận.**
   Trả lời: chặn khi nguồn tiền Chờ xác nhận tạo mới hoặc Ngừng dùng có đề nghị Dùng lại đang chờ, câu riêng "Loại tiền USD đang gắn với nguồn tiền VCB-USD đang chờ Tổng giám đốc xác nhận. Hãy chờ Tổng giám đốc quyết định hoặc nhờ người đề nghị rút đề nghị"; nguồn tiền Ngừng dùng không có đề nghị chờ thì cho ngừng dùng.
5. **(đã trả lời 18/12/2026) Issue #20 ở finny-tai-lieu-ba: nguồn tiền Ngừng dùng sửa được gì.**
   Trả lời (khác đề xuất của dev): chỉ sửa tên, các ô khác chỉ xem; ẩn Đổi người giữ quỹ; không hiện nhãn Cần đổi người giữ quỹ và không tính vào lời nhắc quản trị viên; dùng lại xong thì nhãn hiện lại nếu người giữ quỹ đã nghỉ hoặc bị khóa. Nguồn tiền chờ xác nhận ngừng dùng vẫn là Đang dùng.
6. **(đã trả lời 18/12/2026) Issue #21 ở finny-tai-lieu-ba: bảy câu báo dev tự viết.**
   Trả lời: đồng ý cả bảy câu, câu 1 điền họ tên thật của người giữ quỹ.
7. **(đã trả lời 18/12/2026, user) Mục đang chờ xác nhận ngừng dùng có sửa, đổi người giữ quỹ được không.**
   Trả lời: được, theo câu trả lời issue #20; không hỏi lại BA.
8. **(đã trả lời 18/12/2026, user) Xóa VND, bỏ đánh dấu hạch toán của VND, sửa mã loại tiền.**
   Trả lời: chặn cả ba; VND nạp sẵn 0 chữ số thập phân. Chữ câu báo ở issue #25.
9. **(đã trả lời 18/12/2026) Hỏi thêm ở issue #19.** Dùng lại nguồn tiền bị chặn lúc bấm khi loại tiền hoặc tài khoản đã Ngừng dùng (câu 7, 8 của issue #25); ngừng dùng, xóa tài khoản gắn nguồn tiền đang chờ bị chặn (câu 9).
10. **(đã trả lời 18/12/2026) Issue #22.** Chặn cả hai chiều, nhận theo số hiệu kể cả tài khoản con: tiền mặt VND gắn nhánh 111 trừ 1112; ngân hàng, ví VND gắn nhánh 112 trừ 1122; ngoại tệ gắn nhánh 1112 (tiền mặt) hoặc 1122. Sai thì câu 3i.
11. **(đã trả lời 18/12/2026) Issue #23.** Mã nguồn tiền không sửa được sau khi tạo; lệnh gửi thẳng hiện câu 10 của issue #25.
12. **(đã trả lời 18/12/2026) Issue #24.** Làm ngay 15 phần màn hình theo cách bố trí dev ghi; khi kiểm lại không đạt (6a) hộp vẫn có hai nút, bấm Xác nhận thì hiện ô báo đỏ. Cột Thao tác của danh sách nguồn tiền (phần 7, user chốt 18/12/2026): một nút trên dòng ("Rút đề nghị" cho người đề nghị, còn lại "Sửa"), các việc khác trong menu ⋯; việc đang chờ Tổng giám đốc hiện mờ trong menu kèm câu "Đang chờ Tổng giám đốc xác nhận". Số tài khoản che (QT-59 k) luôn là 8 dấu * rồi 4 số cuối, không theo độ dài số thật (user chốt 18/12/2026).
13. **(đã trả lời 18/12/2026) Issue #25.** Đồng ý mười câu, sửa câu 1 thành "VND là đồng tiền hạch toán nên không xóa được. Hãy giữ loại tiền này" và câu 4 thành "Loại tiền USD đã được dùng nên không sửa được Số chữ số thập phân. Hãy giữ nguyên".
14. **(đã trả lời 18/12/2026) Issue #29: chữ của bộ lọc trạng thái mặc định và câu chỉ ghi số lượng nguồn tiền ở 1c.**
   Trả lời: đồng ý cả hai, "Tất cả, trừ Ngừng dùng"; "Tài khoản 1121 đang được dùng ở 2 nguồn tiền. …" và bản đang chờ Tổng giám đốc xác nhận.

Last synced: 2026-12-23
