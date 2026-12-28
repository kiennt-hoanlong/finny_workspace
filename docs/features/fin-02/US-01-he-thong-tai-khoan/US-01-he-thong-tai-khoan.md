```yaml
user_story:
  id: US-01-he-thong-tai-khoan
  group: fin-02
  title: "Hệ thống tài khoản: xem, tìm, xuất Excel; thêm, sửa, ngừng dùng, dùng lại, xóa tài khoản"
  status: DRAFT
  sources:
    use_case: "docs/product/release-0/fin-02/uc-4-01-xem-va-tim-he-thong-tai-khoan.md, docs/product/release-0/fin-02/uc-4-02-them-sua-va-ngung-dung-tai-khoan.md. TASK-1247 phần 2 đối chiếu finny-tai-lieu-ba docs/r0-fin-02.md bản 4ff10ef (23/12/2026): mục 2.3, 4.1, 4.2, QT-93, Bảng 3.1 dòng 9; docs/r0-fin-01.md mục 6 dòng 17, 19, mục 7"
    sequence: "docs/product/release-0/fin-02/sequences.md#11-xem-và-xuất-hệ-thống-tài-khoản, #12-thêm-tài-khoản-con, #13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản"
    database: "docs/product/release-0/fin-02/database.md, đợt 1 (bảng accounts)"
    figma: "383:706, 383:829"
  tasky: TASK-1155, TASK-1247
  in_scope: "UC 4.1 cả luồng chính và các nhánh 2b, 3a, 4a, 4b, 6a, 6b. UC 4.2: thêm tài khoản con (4a, 4b, 4b1, 4c, 4f, 4g, 5a), sửa (3b, 3c), ngừng dùng (1b), dùng lại (2a), xóa. Bảng accounts, kiểu dùng chung, mã lỗi, API, nạp 195 tài khoản Thông tư 99 từ tệp của BA, menu Danh mục và trang Hệ thống tài khoản. Kiểm ô quyền FIN-02 (Xem, Tạo, Sửa, Xóa, Đổi chính sách, Xuất dữ liệu), ghi nhật ký, gửi thông báo kiểm soát khi đổi mức kiểm soát lập tay. TASK-1247 phần 2 (24/12/2026, đặc tả bản 4ff10ef): chữ của hộp hỏi ngừng dùng, xóa, nhãn lịch sử, câu trùng số hiệu, các chỗ ghi pháp nhân; lựa chọn Tất cả ở ô Trạng thái và ô lọc chuyển theo trạng thái mới; nhập lại mật khẩu khi đổi mức kiểm soát lập tay; câu và nút Tải lại khi mất kết nối ở component chung. Kế hoạch ở plan của US-03, mục TASK-1247, phần 2."
  out_of_scope: "Cột Tài khoản MISA, quy tắc chuyển sang MISA trong chi tiết và nhánh 2a của UC 4.1: làm ở story 11 cùng UC 4.6 (BA đưa UC 4.6 trở lại Release 0 ngày 15/12/2026). Cảnh báo thiếu quy chế 4e, bỏ Khóa ghi sổ kèm quy chế căn cứ và nhánh 3a của luồng sửa (US-04, khi có bảng quy chế). Các luật cần bút toán và số dư, chưa làm vì chưa có bút toán, làm tiếp khi FIN-13 có bút toán (danh sách ở mục Việc để lại của docs/features/fin-02/index.md): 4d, khóa ô khi sửa tài khoản đã có bút toán, 1a, xóa bị chặn vì đã có bút toán, liên kết Xem sổ, không chọn được tài khoản khóa ghi sổ hay mức Chặn trên bút toán. Nhánh 1c và phần 'danh mục khác' của 3a: mỗi story sau thêm phần kiểm của danh mục nó tạo."
  depends_on: [FIN-01 US-01-nhat-ky-truy-cap, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Người có quyền Xem thấy cây gồm tài khoản dùng chung và tài khoản riêng của công ty đang làm việc, xếp theo số hiệu, mặc định chỉ Đang dùng; mỗi dòng có số hiệu, tên, cấp, loại, tính chất số dư, Được hạch toán, chiều theo dõi đang bật, mức kiểm soát lập tay, trạng thái, nhãn Riêng và biểu tượng khóa; đổi công ty thì cây đổi theo (UC 4.1 bước 1, 2, 4a, QT-01)"
    - "Được hạch toán tính theo công ty đang làm việc: tài khoản có tài khoản con dùng chung hoặc tài khoản con riêng của công ty đó thì không được hạch toán, kể cả khi tài khoản con đã Ngừng dùng; 4111 luôn được hạch toán (2b, 5a, QT-07, QT-64)"
    - "Tìm theo số hiệu, tên, tên tiếng Anh không phân biệt hoa thường và dấu, giữ các cấp trên của dòng tìm thấy; lọc theo loại, trạng thái, được hạch toán, khóa ghi sổ, chỉ tài khoản riêng; không có dòng khớp thì hiện câu 3a (UC 4.1 bước 3, 4, 3a)"
    - "Thiếu quyền Xem FIN-02 thì menu không có nhóm Danh mục, mở thẳng đường dẫn hiện câu 4b (câu riêng cho vai trò Quản trị) và ghi một dòng Bị từ chối; công ty ngừng hoạt động thì chỉ xem, lệnh ghi bị từ chối; mỗi nút chỉ hiện với người có đúng ô quyền (4b, kiểm thêm 4.1 #1, #2, 4.2 #1)"
    - "Người có quyền Xuất dữ liệu xuất đúng các dòng và cột đang lọc ra Excel, đầu tệp có công ty, ngày giờ, người xuất, ghi nhật ký Xuất dữ liệu; bộ lọc rỗng hoặc lập tệp lỗi thì không có tệp, không ghi nhật ký, hiện câu 6a, 6b (UC 4.1 bước 6, 6a, 6b)"
    - "Thêm tài khoản con: biểu mẫu điền sẵn cấp trên, cấp, loại, tính chất số dư, chiều theo dõi thừa hưởng (bật sẵn, không tắt được), mức kiểm soát của cấp trên, phạm vi và pháp nhân; lưu xong tài khoản Đang dùng, có trong cây và được chọn sẵn, cấp trên thôi được hạch toán đúng phạm vi (UC 4.2 thêm bước 1 đến 6, QT-07, QT-08, QT-93 a, kiểm thêm #3)"
    - "Biểu mẫu thêm chặn và hiện đúng câu báo khi thiếu trường bắt buộc, số hiệu trùng (trong dùng chung, trong tài khoản riêng cùng công ty, hoặc tài khoản dùng chung trùng tài khoản riêng công ty khác), tài khoản riêng thiếu cấp trên, số hiệu con không bắt đầu bằng số hiệu cấp trên, tài khoản dùng chung nằm dưới tài khoản riêng; hai người cùng thêm một số hiệu thì chỉ một người lưu được (4a, 4b, 4b1, 4c, 4f, 4g, QT-05, QT-06)"
    - "Sửa được tên, tên tiếng Anh, bật thêm chiều theo dõi (tài khoản con bật theo), khoản mục tiền tệ có gốc ngoại tệ, đặt Khóa ghi sổ; nhật ký ghi giá trị trước và sau (UC 4.2 sửa bước 1 đến 4, QT-08, QT-62)"
    - "Mức kiểm soát lập tay chỉ người có quyền Đổi chính sách đổi được, người khác thấy ô chỉ xem và lệnh gửi thẳng bị từ chối với câu 3c; tài khoản con không đặt được mức lỏng hơn cấp trên; đặt cấp trên chặt hơn thì mọi tài khoản con, cháu đang lỏng hơn nâng theo trong cùng lần lưu, sau hộp xác nhận nêu các tài khoản sẽ nâng (tài khoản riêng của công ty người đổi không có quyền Xem thì chỉ đếm), mỗi tài khoản nâng có dòng lịch sử 'nâng theo'; đổi xong Tổng giám đốc nhận một thông báo kiểm soát mở đầu bằng họ tên và vai trò người đổi, kèm các tài khoản con nâng theo (mỗi Tổng giám đốc thấy số hiệu của công ty mình, đếm phần công ty khác); dữ liệu nạp sẵn có 1121, 131, 3341, 811 ở Nhạy cảm, 6427 ở Tự do (3b, 3c, QT-81, QT-84, kiểm thêm 4.2 #2, #4, issue #5, #6, #14)"
    - "Ngừng dùng bị chặn khi còn tài khoản con Đang dùng; dùng lại bị chặn khi cấp trên đang Ngừng dùng; xóa xong thì cấp trên hết tài khoản con được hạch toán trở lại; mỗi việc ghi nhật ký và hiện đúng câu báo (ngừng dùng bước 1 đến 3, 1b, 2a, QT-02, QT-62)"
    - "Sau khi cài đặt, cây có đủ tài khoản trong tệp nạp sẵn của BA; chạy nạp lại không sinh dòng trùng (system-jobs.md Dữ liệu nạp sẵn, kiểm thêm 4.1 #3)"
    - "TASK-1247 phần 2: hộp hỏi ngừng dùng và xóa tài khoản, nhãn lịch sử Thêm tài khoản, câu trùng số hiệu có nêu số hiệu, câu pháp nhân ngừng hoạt động và chữ pháp nhân ở hộp nâng mức, tin đổi mức kiểm soát, đầu tệp Excel ghi đúng chữ của đặc tả bản 4ff10ef (QT-93 d, 4b MSG-CHUNG-24, MSG-CHUNG-08, luồng sửa bước 4, Bảng 3.1 dòng 9, 4.1 bước 6)"
    - "TASK-1247 phần 2: ô Trạng thái của cây có thêm lựa chọn Tất cả, mặc định vẫn Đang dùng; ngừng dùng hoặc dùng lại xong mà dòng không còn khớp ô Trạng thái thì ô chuyển sang trạng thái mới, dòng được chọn sẵn và khung chi tiết còn mở; còn khớp thì giữ bộ lọc (QT-93 a, j)"
    - "TASK-1247 phần 2: đổi mức kiểm soát lập tay của tài khoản đã có, kể cả nới lỏng và khi có tài khoản con nâng theo, phải nhập lại mật khẩu trước khi lưu; máy chủ kiểm mức của cấp trên (3b), rồi quyền Đổi chính sách (3c), rồi mới kiểm mật khẩu; thiếu hoặc sai mật khẩu thì không lưu, lần sai tính như đăng nhập sai; không đổi mức thì không hỏi (mục 2.3 dòng 13, FIN-01 QT-03b, 3b, 3c)"
    - "TASK-1247 phần 2: mất kết nối lúc tải màn hình hoặc danh sách thì hiện câu MSG-CHUNG-35 và nút Tải lại, bấm thì đọc lại đúng thứ vừa lỗi; lỗi khác giữ câu và nút cũ; áp cho mọi màn dùng component chung, gồm màn của FIN-01, FIN-03, FIN-13 (mục 2.3, FIN-01 mục 6 dòng 17, MSG-CHUNG-35)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có bảng accounts, module backend, kiểu và mã lỗi trong @finny/shared, feature và trang frontend, nhóm menu Danh mục."
      - "Chưa có FIN-13: không có bút toán và số dư, nên các luật QT-09, QT-10 và liên kết Xem sổ chưa kiểm được."
      - "Chưa có bảng quy chế (đợt 4): cột unlockRegulationId tạo sẵn nhưng chưa có khóa ngoại và chưa dùng."
      - "Tệp tài khoản mới của BA có 195 tài khoản (71 cấp 1, 114 cấp 2, 10 cấp 3), 18 cột, đủ 4131, 4132, 5111, 5113, 5211 đến 5213; BA đính ngày 17/12/2026, đã nạp bằng migration."
      - "Thông báo kiểm soát chưa có loại cho việc đổi mức kiểm soát lập tay; báo cáo ngoại lệ hằng tháng chưa có mục của FIN-02."
      - "Figma chưa có khung cho chi tiết tài khoản, xuất Excel, trạng thái không tìm thấy, Dùng lại, hộp xác nhận ngừng dùng và xóa; BA trả lời 16/12/2026: làm theo đặc tả (chi tiết là bảng mở bên phải từ cây, hộp xác nhận chung QT-93, nút Dùng lại cạnh Ngừng dùng, câu báo lấy đúng chữ 4.1)."
      - "TASK-1247 phần 2: locale account còn chữ trước bản 4ff10ef; ô Trạng thái chưa có Tất cả và lệnh đọc cây chưa nhận trạng thái Tất cả; sau ngừng dùng, dùng lại ô lọc không chuyển theo nên dòng rời cây."
      - "TASK-1247 phần 2: lệnh sửa tài khoản chỉ hỏi mật khẩu khi bỏ Khóa ghi sổ, đổi mức kiểm soát lập tay lưu thẳng; lỗi trùng số hiệu chưa gửi số hiệu."
      - "TASK-1247 phần 2: component chung ErrorState không phân biệt mất kết nối với lỗi khác."
    last_verified: 2026-12-24
```

## Open questions for PO

1. **(non-blocking cho /plan, chặn việc nạp sẵn) Tệp tài khoản bản mới của BA đã có chưa?**
   Why it matters: tệp hiện có thiếu tính chất số dư và bảy chiều theo dõi, là hai cột hiện trên mỗi dòng của cây và là giá trị điền sẵn khi thêm tài khoản con. Thiếu chúng thì criterion 1, 6 và hai lần kiểm nhánh 511, 521 (kiểm thêm 4.1 #4) không đạt được.
   Kiểm 15/12/2026: BA chưa đính lại, bốn tệp trên tài liệu bàn giao trùng từng byte với bản trong `finny_be/prisma/seed-data/`, đặc tả vẫn v1.68.
   Trả lời 15/12/2026: chờ tệp mới rồi mới làm, không bắt đầu với tệp 182 dòng. Chưa chạy `/plan` cho tới khi BA đính tệp đủ cột (tính chất số dư, bảy chiều theo dõi, khoản mục tiền tệ có gốc ngoại tệ, tên tiếng Anh, hai cột MISA) và đủ tài khoản 4131, 4132, 5111, 5113, 5211 đến 5213.
   Cập nhật 16/12/2026: user quyết định vẫn chạy /plan. Việc nạp sẵn (việc 10 của plan) và các case cần tệp (H17, BYPASS nếu chạy với tệp 182 dòng) chờ tệp. Đã hỏi BA ở [trang câu hỏi](https://claude.ai/artifact/LwmFKnDj5HRUaTt6ULjQcV): Q1 đính tệp trước 18/12/2026, Q2 cột và cách ghi giá trị, Q3 số tài khoản trong đặc tả.
   Cập nhật 17/12/2026: BA trả lời Q1 đến Q4. Tệp mới có 195 tài khoản (71 cấp 1, 114 cấp 2, 10 cấp 3), 18 cột, đính trước 18/12/2026; mức kiểm soát lập tay trong tệp chỉ có Tự do hoặc Nhạy cảm; hai cột MISA thuộc story 11. QC kiểm theo số 195. Việc nạp sẵn và H17 chỉ còn chờ tệp được đính.

2. **(đã trả lời 16/12/2026) Các phần màn hình chưa có design thì làm theo phần chữ của đặc tả, hay chờ design?**
   Ngày 15/12 chọn chờ design. Ngày 16/12 BA trả lời trên trang câu hỏi: làm theo đặc tả. Chi tiết tài khoản là bảng mở bên phải từ cây tài khoản; ngừng dùng và xóa dùng hộp xác nhận chung (QT-93); nút Dùng lại nằm cạnh Ngừng dùng; câu báo không tìm thấy và câu báo xuất Excel lấy đúng chữ của UC 4.1. Story làm cả năm phần này.

3. **(đã trả lời 15/12/2026) Cảnh báo thiếu quy chế (4e) và việc bỏ Khóa ghi sổ để sang story quy chế (US-04) được không?**
   Trả lời: để sang US-04. Ở story này ô Khóa ghi sổ đặt được Có; tài khoản đang khóa chưa bỏ khóa được.

4. **(đã trả lời 15/12/2026) Các luật cần bút toán và số dư bỏ qua cho tới khi có FIN-13?**
   Trả lời: bỏ qua ở story này, và ghi lại là chưa có bút toán để khi FIN-13 có bút toán thì làm tiếp. Danh sách nằm ở mục "Việc để lại" của [index.md](../index.md).

5. **(đã trả lời 15/12/2026) Cột Tài khoản MISA và quy tắc chuyển sang MISA ở UC 4.1 có làm không?**
   Trả lời: có, nhưng không ở story này. BA giữ UC 4.6 trong Release 0 (cần bảng nối để nhập bút toán năm 2025, 2026 từ tệp MISA), nên cột và mục này làm ở story 11 cùng hai bảng MISA.

6. **(đã trả lời 17/12/2026) issue #3 ở finny-tai-lieu-ba: giao diện theo Figma hay theo câu trả lời 16/12?**
   Trả lời: giữ bản dev đã làm. Thiết kế sửa ba khung Figma cho khớp; biểu mẫu theo Bảng 4.2, không có ô chọn Pháp nhân. Không phải sửa code.

7. **(đã trả lời 17/12/2026) issue #4: năm chỗ chưa có khung Figma.**
   Trả lời: không cần khung riêng, giữ như dev đã làm (chữ theo đặc tả, cách hiện theo hệ thiết kế chung). Không phải sửa code.

8. **(đã trả lời 17/12/2026, đã làm) issue #5: tài khoản cấp trên đổi sang mức chặt hơn.**
   Trả lời: tài khoản con, cháu đang lỏng hơn tự nâng lên bằng mức mới trong cùng lần lưu; hộp xác nhận nêu số tài khoản con sẽ nâng; một thông báo kiểm soát gộp; mỗi tài khoản con có một dòng lịch sử "nâng theo". Làm ở việc 12 của [plan.md](plan.md), case H18, E12.

9. **(đã trả lời 17/12/2026, đã làm) issue #6: thông báo đổi mức kiểm soát ghi tên hay chức danh.**
   Trả lời: họ tên người đổi kèm vai trò trong ngoặc, là vai trò cho người đó quyền Đổi chính sách ở công ty đang làm việc (quy tắc chung FIN-01 mục 6 dòng 23). Làm ở việc 13, case H19.

10. **(đã trả lời 17/12/2026, đã làm) issue #7: sáu câu báo lỗi dev tự viết.**
    Trả lời: giữ câu 1, 4; sửa câu 2, 3 (ô cắt phần thừa và báo), câu 5 (nêu số hiệu cấp trên), câu 6 (dùng câu chung của Finny). Làm ở việc 14 đến 16, case E13, E14, R22 đến R24. Câu thứ hai của câu 6 (người khác vừa sửa tài khoản theo cách khác) ban đầu để lại (user chốt 17/12/2026), đã làm ngày 28/12/2026 theo quyết định của chủ dự án: TC-01 H61 đến H85, E53 đến E73, R69 đến R76.

11. **(đã trả lời 17/12/2026, đã làm) issue #14 ở finny-tai-lieu-ba: nâng mức theo tài khoản dùng chung có nêu số hiệu tài khoản riêng của công ty khác không.**
    Trả lời: lựa chọn 2. Vẫn nâng mọi công ty; hộp xác nhận và mỗi tin gửi Tổng giám đốc chỉ nêu số hiệu người xem có quyền Xem, tài khoản riêng của công ty khác ghi "và N tài khoản của công ty khác"; nút "Nâng và lưu", "Không". Báo cáo ngoại lệ hằng tháng theo cùng cách khi FIN-02 có báo cáo đó (chưa có, xem gap ở trên). Case H20.

12. **(BA đã trả lời, làm ở TASK-1247 phần 2) Issue #81 ở finny-tai-lieu-ba: một lần lưu vừa bỏ Khóa ghi sổ vừa đổi mức kiểm soát lập tay thì hỏi mật khẩu thế nào.**
    Trả lời: hỏi một lần, với câu của bỏ Khóa ghi sổ; nhập sai hoặc bấm Đóng thì không lưu thay đổi nào. Đúng như code đang làm, thêm case H30, R37.

13. **(BA đã trả lời) Issue #89 ở finny-tai-lieu-ba: thêm tài khoản con với mức kiểm soát chặt hơn cấp trên có phải nhập lại mật khẩu không.**
    Trả lời: không hỏi, chỉ hỏi khi sửa mức của tài khoản đã có. Đúng như code đang làm (case E20).

Last synced: 2026-12-24
