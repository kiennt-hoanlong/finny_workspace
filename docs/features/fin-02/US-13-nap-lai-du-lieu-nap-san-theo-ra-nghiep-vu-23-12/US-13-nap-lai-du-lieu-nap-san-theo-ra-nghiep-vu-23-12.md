```yaml
user_story:
  id: US-13-nap-lai-du-lieu-nap-san-theo-ra-nghiep-vu-23-12
  group: fin-02
  title: "Nạp lại dữ liệu nạp sẵn theo rà nghiệp vụ 23/12 (issue #79) và đọc quy tắc dòng gắn theo thuộc tính của tài khoản: phần chờ PR #149, #150 merge"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba issue #79 (23/12/2026), mục Phải nạp lại tệp nạp sẵn 1 đến 5 và mục Phải sửa code việc 5, 6, 9 (ý a, d), 23 (ý a), phần còn lại của việc 10, 21 (ý c, d), 22 (ý b đến f); issue #77 mục Chỉ đổi dữ liệu nạp sẵn 1, 2 (ba cột mới và tính chất số dư của bốn tài khoản, bản fa60771); docs/r0-fin-02.md bản 4ff10ef: QT-11 b, QT-24 c, d, QT-26 a đến c, QT-30 c, QT-48, QT-90 b, d; mục 4.5 (quy tắc hiển thị, 5b, 5e, Bảng 4.5 trường 3, 6), 4.6 (nghiệm thu dòng 18 đến 20), Bảng 4.19b; tệp ở docs/tep-nap-san bản 8d57d9a: nap-san-tai-khoan-tt99.csv (197 tài khoản, 20 cột), nap-san-dong-gan-chi-tieu.csv (164 dòng), nap-san-nghiep-vu-mau.csv (87 dòng của 56 nghiệp vụ), nap-san-mau-bao-cao.csv (174 chỉ tiêu). Bản chép docs/product/release-0/fin-02 là v1.68, cũ hơn: chỗ khác thì theo repo BA"
    sequence: "docs/product/release-0/fin-02/sequences.md#14-gắn-tài-khoản-vào-chỉ-tiêu-báo-cáo, #12-thêm-tài-khoản-con (phần tài khoản con lấy thuộc tính theo cấp trên)"
    database: "docs/product/release-0/fin-02/database.md, đợt 1 (accounts), đợt 9 đến 11; ba thuộc tính mới của accounts chưa có trong kế hoạch, bổ sung ở /plan sau khi chủ dự án chốt E3"
    figma: "Không có màn hình mới; ô Cách lấy số và Kỳ hạn ở 383:895 (4.5) giữ khung của US-10"
  tasky: "TASK-1263 (đề xuất: nếu duyệt tách PR thì cần một task Tasky riêng cho story này; chưa tạo)"
  in_scope: "Đề xuất, chờ chủ dự án duyệt cách chia và các quyết định về dữ liệu (báo cáo mục C, D, E). Thêm ba thuộc tính của tài khoản (Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn), tài khoản con mới thêm lấy theo tài khoản cấp trên. Nạp lại tệp tài khoản: thêm 5112, 5118, 215121, 215122; bỏ 4131, 4132; đổi tính chất số dư của 1381, 1383, 3381, 3387; đổi tám dòng của #79. Nạp lại dòng gắn (thêm 9, đổi 12), mẫu báo cáo (B01 chỉ tiêu 411), nghiệp vụ mẫu (29 dòng của 24 nghiệp vụ), bảng nối (bỏ 2, thêm 11), bảng tra tài khoản MISA cũ (8 dòng). Thay danh sách số hiệu ghi cứng của US-10 bằng đọc thuộc tính của tài khoản: tài khoản lưỡng tính theo Tính chất số dư, cách từng tài khoản chi tiết theo cột, ô Kỳ hạn theo cột; câu 5b cho tài khoản có cột Lấy số từng tài khoản chi tiết; hai câu 5e. Tệp trong finny_be/prisma/seed-data chép theo bản 8d57d9a."
  out_of_scope: "Tính số báo cáo B01, B02 (việc 3, 4, 7, 8, 9 ý b, c của #79 và nghiệm thu 4.5 dòng 7 đến 10, 12 đến 15): Release 0 chưa có màn lập báo cáo tài chính, chưa có nơi dùng. Bỏ chỗ gắn cứng 4131 ở quy tắc ngoại tệ của bút toán và quy tắc ngoại tệ xét trước bảng nối: code FIN-13 (issue #77 việc 8, 9). Ô Hạn thanh toán trên dòng bút toán đọc theo Nguồn ngày đến hạn: FIN-13 (issue #77 việc 14). Phần của việc 10, 21 ý c, 22 ý b đến f, 23 ý b đến e đã có trong PR #150, #149: chỉ kiểm lại sau khi merge. Hiện ba thuộc tính mới trên màn hình danh mục tài khoản: đặc tả không yêu cầu ở Release 0."
  depends_on: [US-01-he-thong-tai-khoan, US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh, US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien, US-11-bang-tra-tai-khoan-misa-cu, US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12, FIN-13 issue #77 việc 8]
  acceptance_criteria:
    - "Sau khi nạp, danh mục tài khoản khớp tệp bản 8d57d9a: 197 tài khoản nạp sẵn, có 5112, 5118 dưới 511 và 215121, 215122 dưới 21512, không còn 4131, 4132 (lập bút toán tìm 4131 không thấy, 413 là tài khoản chi tiết nhất); 1381, 1383 là Dư Nợ, 3381, 3387 là Dư Có; tài khoản khóa ghi sổ nạp sẵn chỉ còn 136, 336 và tài khoản con của chúng (mục nạp sẵn 1, việc 5, QT-11 b, 4.2 nghiệm thu dòng 7, issue #77 dữ liệu 2)"
    - "Mỗi tài khoản nạp sẵn mang ba thuộc tính Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn đúng tệp (1282 là Tách, 1288 là Tách có Tương đương tiền, 1282, 1288, 344 là Hạn thanh toán nhập tay); tài khoản con mới thêm lấy ba thuộc tính này và Tính chất số dư theo tài khoản cấp trên; ba thuộc tính không hiện trên màn hình danh mục tài khoản (mục nạp sẵn 1, việc 6 ý a, e, Bảng 4.5 trường 6, issue #77 dữ liệu 1)"
    - "Chỉ tiêu báo cáo có đúng 164 dòng gắn nạp sẵn của tệp; B01 chỉ tiêu 411 không còn là dòng tổng, không có công thức và có dòng gắn 4111 Dư Có; số chỉ tiêu B01, B02 chưa có dòng gắn vẫn là 28, có 125, không có 165 (mục nạp sẵn 2, 4, QT-24 c, d)"
    - "Tài khoản có Tính chất số dư là Lưỡng tính, kể cả tài khoản con mới thêm, chỉ nhận các cách lấy số của QT-26 b; tài khoản có thuộc tính Lấy số từng tài khoản chi tiết nhận thêm hai cách từng tài khoản chi tiết; gửi thẳng cách khác thì chặn đúng câu 5b của từng loại; mọi dòng gắn nạp sẵn mở Sửa rồi Lưu lại không đổi gì vẫn lưu được (việc 6 ý a đến d, QT-26, 4.5 5b, nghiệm thu dòng 5)"
    - "Ô Kỳ hạn của dòng gắn mở theo thuộc tính Kỳ hạn của tài khoản: Tách thì chọn được Ngắn hạn, Dài hạn; Tách có Tương đương tiền thì thêm Tương đương tiền; Không tách thì chỉ Không tách; gửi thẳng sai thì chặn đúng hai câu 5e; thêm dòng 12811 vào chỉ tiêu 112 với kỳ hạn Tương đương tiền lưu được (việc 9 ý a, d, Bảng 4.5 trường 6, 4.5 5e, nghiệm thu dòng 6 phần lưu)"
    - "24 nghiệp vụ mẫu nạp sẵn dùng tài khoản chi tiết nhất (1111, 1121, 3341) ở 29 dòng, NV051 dòng 1 có diễn giải mới; gợi ý định khoản khi lập bút toán với NV005, NV047 ra tài khoản chi tiết (mục nạp sẵn 3, QT-48)"
    - "Bảng nối có 93 dòng nạp sẵn theo Bảng 4.19b; thử tra: Tiền vào, 515, NV052 ra 06; Tiền ra, 151 ra 02; Tiền vào, 413 không còn dòng khớp. Bảng tra tài khoản MISA cũ: 334 ra 3341, 3524 ra 3525, 821 ra 82111, 413 ra 413, 5112 ra 5112, 5118 ra 5118, 1368 ra 1388, 3368 ra 3388, dòng đếm ghi 22 dòng chưa có tài khoản Finny (mục nạp sẵn 5, QT-90 b; việc 23 ý a, QT-30 c, 4.6 nghiệm thu dòng 18 đến 20)"
    - "Đề xuất, chờ chủ dự án chốt (E4 đến E7): dòng nạp sẵn mà người dùng đã sửa, và tài khoản đã có bút toán, số dư hoặc mục khác trỏ tới, không bị ghi đè hay xóa âm thầm; migration chạy lại không đổi gì thêm; bản backend ngay trước đó chạy tiếp được trên dữ liệu mới (docs/operations.md mục 5)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bảng accounts chưa có ba thuộc tính mới; tệp trong finny_be/prisma/seed-data còn bản 18 cột, 195 tài khoản (PR #149 đổi sang bản 17 cột)."
      - "1381, 1383, 3381, 3387 đang nạp là Lưỡng tính; 4131, 4132 đang có trong danh mục; chưa có 5112, 5118, 215121, 215122."
      - "Danh sách tài khoản lưỡng tính, tài khoản tách kỳ hạn và tài khoản Tương đương tiền đang ghi cứng theo số hiệu trong packages/shared/src/report-line-rules.ts của PR #150; câu Tương đương tiền đang nêu cứng 1281."
      - "Tệp dòng gắn của PR #150 là bản 155 dòng; bảng nối của PR #150 là 84 dòng, còn hai dòng 413; bảng tra của PR #149 lệch 8 trên 118 dòng."
      - "29 dòng nghiệp vụ mẫu nạp sẵn đang trỏ 111, 112, 334 (tài khoản không ghi sổ được)."
      - "Xóa 4131, 4132 chỉ làm được khi không còn bút toán, số dư, tài khoản con riêng hay mục nào trỏ tới; còn giữ ở trạng thái Ngừng dùng thì 413 chưa là tài khoản chi tiết nhất (QT-07 b) và dòng tra 413 ra 413 không dùng được."
      - "Quy tắc ngoại tệ của bút toán (code FIN-13) còn gắn cứng 4131: bỏ 4131 trước khi FIN-13 làm xong issue #77 việc 8 thì bút toán đánh giá lại không lập được."
      - "Test e2e xóa bảng accounts cùng các bảng trỏ tới rồi chạy lại SQL nạp sẵn: các test dùng dữ liệu nạp sẵn phải chạy thêm các migration mới theo đúng thứ tự."
    last_verified: 2026-12-24
```

## Open questions for PO

Câu hỏi cho BA chưa tạo issue (chủ dự án chưa duyệt). Bản nháp nằm ở [cau-hoi-ba-1263.md](../US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12/cau-hoi-ba-1263.md); số câu dưới đây theo tệp đó. Quyết định của chủ dự án nằm ở mục E của báo cáo [bao-cao-spec-1263.md](../US-12-phep-kiem-va-cau-bao-theo-ra-nghiep-vu-23-12/bao-cao-spec-1263.md).

1. **(blocking) Chủ dự án chốt các quyết định về cấu trúc bảng và dữ liệu: E3 (ba thuộc tính của tài khoản, ai thêm), E4 (cách bỏ 4131, 4132 và thời điểm so với FIN-13), E5 (dòng nạp sẵn người dùng đã sửa), E6 (hai dòng nối 413), E7 (số hiệu mới trùng tài khoản đã tự thêm).**
   Why it matters: mỗi quyết định đổi nội dung của một migration; story không tự chốt việc xóa hay ghi đè dữ liệu.
   Best guess: theo cột Đề xuất ở mục E của báo cáo.
2. **(blocking cho phạm vi) Câu BA-1: Release 0 chưa có màn lập B01, B02 thì các quy tắc lấy số (việc 3, 4, 7, 8, 9 ý b, c) và nghiệm thu 4.5 dòng 7 đến 10, 12 đến 15 kiểm ở đâu.**
   Why it matters: story đang để các việc này ngoài phạm vi vì chưa có nơi dùng.
   Best guess: không làm ở Release 0; chỉ lưu khai báo dòng gắn, quy tắc lấy số làm cùng phân hệ báo cáo tài chính.
3. **(non-blocking) Câu BA-3: bút toán, số dư đã ghi vào 4131, 4132 (nếu có) xử lý thế nào khi bỏ hai tài khoản.**
   Why it matters: quyết định E4 cần quy tắc nghiệp vụ khi tài khoản đã có số liệu.
   Best guess: môi trường hiện chưa có dữ liệu thật; có bút toán thì giữ tài khoản ở trạng thái Ngừng dùng và báo lại.
4. **(non-blocking) Câu BA-4: dòng tra 1361, 3361 vẫn trỏ tài khoản đang Khóa ghi sổ trong khi 1368, 3368 đổi sang 1388, 3388.**
   Why it matters: bảng tra nạp sẵn; đổi sau thì thêm một migration.
   Best guess: giữ theo tệp, QT-30 c chỉ nêu ngoại lệ 1368, 3368.

Last synced: 2026-12-24
