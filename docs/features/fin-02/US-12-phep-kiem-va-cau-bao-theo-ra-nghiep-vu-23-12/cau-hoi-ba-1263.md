# Câu hỏi gửi BA của TASK-1263 (bản nháp, CHƯA tạo issue)

Soạn theo `.claude/rules/ba-questions.md`. Mỗi câu là một issue ở `anhdt-mindra/finny-tai-lieu-ba`, nhãn `question`, gán `anhdh-ui`. Chưa câu nào được tạo: chờ chủ dự án duyệt. Đặc tả đối chiếu: `docs/r0-fin-02.md` bản 4ff10ef (23/12/2026), tệp nạp sẵn bản 8d57d9a, issue #79.

Trước khi tạo cần kiểm trùng: `gh issue list --state all --search "<từ khóa>"` (ở phiên này lệnh `gh issue` không chạy, chỉ đọc được qua REST; đã đọc tiêu đề issue #1 đến #79 và chưa thấy câu nào trùng).

---

## BA-1 (chặn phạm vi của US-13)

**Tiêu đề:** `[FIN-02] Quy tắc lấy số báo cáo B01, B02 của issue #79 (việc 3, 4, 7, 8, 9): Release 0 chưa có màn lập báo cáo tài chính thì làm và nghiệm thu ở đâu`

**Story và màn hình liên quan:** US-13 (đề xuất), UC 4.5; QT-24 c, d; QT-26 b; Bảng 3.4; Bảng 4.5 trường 3, 6; nghiệm thu 4.5 dòng 6 (vế xem B01), 7 đến 10, 12 đến 15. Issue #79 việc 3, 4, 7, 8, 9 (ý b, c).

**Bối cảnh:** Issue #79 thêm năm nhóm quy tắc tính số của báo cáo: dòng gắn của tài khoản cấp trên không lấy số của tài khoản con đã có dòng gắn riêng (việc 3); chỉ tiêu 24 không lấy bút toán đánh giá lại thuần (việc 4); Dư Nợ, Dư Có ra số âm kèm cảnh báo (việc 7); nhận ra bút toán kết chuyển theo dòng ghi vào 911 (việc 8); ngày đến hạn theo cột Nguồn ngày đến hạn và trừ dòng hạn sớm nhất (việc 9 ý b, c). Các dòng nghiệm thu nêu thao tác "Xem B01", "Lập B01", "Xem B02". Trên code hiện tại (develop và hai PR #149, #150) chưa có chức năng nào lập hay xem B01, B02, B03; BA-08 của `r0-nhom-nghiep-vu.md` liệt kê sáu module Release 0 (FIN-01, 02, 03, 04, 13, 21) và FIN-13 chỉ có sổ, bảng cân đối số phát sinh, số dư theo đối tượng. Dev đang hiểu: ở Release 0, FIN-02 chỉ lưu khai báo dòng gắn; chưa có nơi dùng các quy tắc tính số.

**Câu hỏi:** Các quy tắc tính số trên có làm ở Release 0 không, và nếu có thì màn hình nào hiện B01, B02 để QC chạy các dòng nghiệm thu đó?

**Các lựa chọn:**
- A. Không làm ở Release 0: FIN-02 chỉ lưu khai báo; các quy tắc và dòng nghiệm thu chuyển sang release có phân hệ báo cáo tài chính. Hệ quả: QC bỏ qua 4.5 dòng 7 đến 10, 12 đến 15 và vế "xem B01" của dòng 6 ở Release 0. (Đề xuất của dev.)
- B. Làm ở Release 0: cần BA chỉ màn hình xem B01, B02 và đặc tả của màn đó. Hệ quả: thêm một phân hệ ngoài phạm vi đã chia.

---

## BA-2 (không chặn, US-12)

**Tiêu đề:** `[FIN-02] Nghiệp vụ mẫu tự thêm đã mang mã trong dải NV057 đến NV103: giữ nguyên hay phải đổi mã`

**Story và màn hình liên quan:** US-12 (đề xuất), UC 4.11 bước 2, ngoại lệ 4a1; QT-48 a; issue #79 việc 21.

**Bối cảnh:** Đặc tả mới dành dải NV001 đến NV103 cho nghiệp vụ nạp sẵn; nghiệp vụ tự thêm nhận mã từ NV104. Bản đang chạy điền sẵn mã kế tiếp số lớn nhất (NV057, NV058, …), nên có thể đã có nghiệp vụ tự thêm mang mã trong dải. Đặc tả chưa nói các nghiệp vụ này xử lý thế nào.

**Câu hỏi:** Nghiệp vụ tự thêm đã có mã trong dải NV057 đến NV103 thì giữ mã, hay phải đổi sang mã từ NV104?

**Các lựa chọn:**
- A. Giữ nguyên; chỉ chặn khi thêm mới hoặc khi sửa mã sang một mã trong dải. Sửa các ô khác của nghiệp vụ đó vẫn lưu được. Hệ quả: khi tệp nạp sẵn sau này dùng tới mã đó thì dòng nạp sẵn mới bị bỏ qua vì trùng mã. (Đề xuất của dev.)
- B. Đổi mã các nghiệp vụ đó sang NV104 trở đi khi nâng cấp. Hệ quả: mã đã ghi trên bút toán (ô nghiệp vụ mẫu) đổi theo; cần quy tắc đổi và thông báo cho kế toán.
- C. Chặn sửa các nghiệp vụ đó cho tới khi kế toán tự đổi mã. Hệ quả: nghiệp vụ đã được bút toán dùng thì ô Mã đang bị khóa (issue #59), nên không tự đổi được.

---

## BA-3 (không chặn, US-13)

**Tiêu đề:** `[FIN-02] Bỏ 4131, 4132 khỏi danh mục: tài khoản đã có bút toán, số dư hoặc tài khoản con thì xử lý thế nào`

**Story và màn hình liên quan:** US-13 (đề xuất), UC 4.1, 4.2; QT-11 b; QT-07 b; QT-30 c; issue #79 mục nạp sẵn 1, việc 5, việc 23.

**Bối cảnh:** Tệp tài khoản mới không còn 4131, 4132; đặc tả ghi "Finny không dùng 4131, 4132" và bảng tra nạp sẵn dòng 413 ra 413. Bản đang chạy đã nạp hai tài khoản này và quy tắc ngoại tệ đang cho ghi đánh giá lại vào 4131, nên có thể đã có bút toán (kể cả Nháp), số dư, hoặc tài khoản con riêng của pháp nhân dưới 4131, 4132. Tài khoản đã có bút toán thì Finny không xóa được (QT-02). Nếu 4131, 4132 chỉ chuyển sang Ngừng dùng thì 413 vẫn có tài khoản con, nên 413 chưa là tài khoản chi tiết nhất (QT-07 b) và dòng tra 413 ra 413 không dùng được.

**Câu hỏi:** Khi 4131 hoặc 4132 đã có bút toán, số dư hoặc tài khoản con, Finny làm gì với hai tài khoản đó và với tài khoản 413?

**Các lựa chọn:**
- A. Chưa có dữ liệu thật trước 01/2027 nên coi như không xảy ra: xóa hai tài khoản khi không còn gì trỏ tới; còn thì giữ ở trạng thái Ngừng dùng, kế toán tự lập bút toán chuyển số dư sang 515, 635 rồi nhờ quản trị xóa. Hệ quả: trong lúc đó 413 chưa ghi sổ được. (Đề xuất của dev.)
- B. BA nêu bút toán chuyển số dư chuẩn (4131 sang 515 hoặc 635) và Finny coi 4131, 4132 Ngừng dùng là không còn là tài khoản con khi xét "chi tiết nhất". Hệ quả: đổi QT-07 b cho riêng hai tài khoản này.
- C. Giữ 4131, 4132 trong danh mục ở trạng thái Ngừng dùng với mọi trường hợp, không xóa. Hệ quả: 413 không bao giờ ghi sổ được, dòng tra 413 phải để trống, khác đặc tả.

---

## BA-4 (không chặn, US-13)

**Tiêu đề:** `[FIN-02] Bảng tra tài khoản MISA cũ: dòng 1361, 3361 vẫn trỏ tài khoản Finny đang Khóa ghi sổ, giữ hay đổi như 1368, 3368`

**Story và màn hình liên quan:** US-13 (đề xuất), UC 4.6; QT-30 c, f; QT-11 b; issue #79 việc 23 ý a; issue #66.

**Bối cảnh:** Đặc tả mới nêu ngoại lệ: dòng 1368 nạp sẵn là 1388, dòng 3368 là 3388, vì 1368, 3368 của Finny đang khóa ghi sổ. Tính theo QT-30 c từ tệp bản 8d57d9a thì dòng 1361 vẫn ra 1361 và dòng 3361 vẫn ra 3361, hai tài khoản này cũng đang khóa ghi sổ (tài khoản con của 136, 336). Ở issue #66 BA đã xác nhận bốn dòng 1361, 1368, 3361, 3368 trỏ tài khoản đang khóa; nay chỉ hai dòng đổi. Dev tính lại cả bảng theo tệp mới: khác bản của PR #149 đúng 8 dòng (334, 3524, 821, 413, 5112, 5118, 1368, 3368), còn 22 dòng chưa có tài khoản Finny, khớp nghiệm thu 4.6 dòng 20.

**Câu hỏi:** Dòng 1361 và 3361 giữ trỏ 1361, 3361 (tài khoản đang khóa ghi sổ), hay đổi?

**Các lựa chọn:**
- A. Giữ theo tệp: 1361 ra 1361, 3361 ra 3361. Khi nhập bù, dòng của tệp có hai tài khoản này hiện ở màn hình kiểm để kế toán chọn (QT-30 f). Số dòng chưa có tài khoản Finny là 22. (Đề xuất của dev.)
- B. Để trống hai dòng. Hệ quả: dòng đếm thành 24, phải sửa nghiệm thu 4.6 dòng 20.
- C. Trỏ sang tài khoản khác do BA chỉ định. Hệ quả: thêm ngoại lệ vào QT-30 c.

---

## BA-5 (không chặn, US-12)

**Tiêu đề:** `[FIN-02] Ô tệp: vế "có mã độc" của MSG-CHUNG-27 khi Finny chưa có bộ quét mã độc`

**Story và màn hình liên quan:** US-12 (đề xuất), mục 2.3 dòng 17; bốn ô tệp ở UC 4.3, 4.7, 4.16; issue #79 việc 28; issue #77 việc 15.

**Bối cảnh:** Đặc tả yêu cầu: tệp sai đuôi hiện MSG-CHUNG-28; tệp đúng đuôi nhưng nội dung không đúng loại (tệp đổi đuôi), có mã độc hoặc không đọc được hiện MSG-CHUNG-27. Bản đang chạy chưa kiểm đuôi và nội dung tệp ở các ô này, và Finny chưa có thành phần quét mã độc nào.

**Câu hỏi:** Ở Release 0, vế "có mã độc" có bắt buộc không, hay chỉ cần nhận ra tệp đổi đuôi và tệp không đọc được?

**Các lựa chọn:**
- A. Chưa bắt buộc: Finny kiểm đuôi tệp và kiểm nội dung theo chữ ký của tệp PDF, JPG, PNG; quét mã độc làm khi có hạ tầng. Câu MSG-CHUNG-27 giữ nguyên chữ. (Đề xuất của dev.)
- B. Bắt buộc ở Release 0. Hệ quả: cần chọn và cài một dịch vụ quét mã độc cho môi trường chạy, ngoài phạm vi TASK-1263.

---

## BA-6 (chặn việc 14 của US-12)

**Tiêu đề:** `[FIN-02] Lựa chọn chính sách: năm chưa bấm "Áp dụng cho năm" thì sửa ô giá trị ở đâu, khi năm đó đã có bút toán ghi sổ`

**Story và màn hình liên quan:** US-12 (đề xuất), UC 4.7 luồng Lựa chọn bước 3, ngoại lệ 5b; QT-36 a, f; issue #79 việc 14.

**Bối cảnh:** QT-36 a mới: lựa chọn của một năm bị khóa khi đã bấm "Áp dụng cho năm" và năm đã có bút toán ghi sổ; "năm chưa bấm Áp dụng cho năm thì ô giá trị còn sửa được". Theo 4.7 bước 3, năm chưa áp dụng chỉ hiện giá trị đề xuất, nút "Áp dụng cho năm" lưu các giá trị đề xuất, và "đã áp dụng thì đổi từng lựa chọn bằng Sửa". Bản đang chạy làm đúng như bước 3: chưa áp dụng thì không sửa được từng lựa chọn. Với năm nhập bù (đã có bút toán ghi sổ trước khi khai chính sách), bấm "Áp dụng cho năm" là khóa ngay với giá trị đề xuất; Kế toán trưởng không có lúc nào để chọn giá trị khác.

**Câu hỏi:** Kế toán trưởng sửa giá trị của một lựa chọn cho năm đã có bút toán ghi sổ ở bước nào?

**Các lựa chọn:**
- A. Cho sửa giá trị đề xuất ngay trên màn hình trước khi bấm "Áp dụng cho năm"; bấm áp dụng thì lưu các giá trị đang hiện, rồi khóa nếu năm đã có bút toán ghi sổ. Hệ quả: thêm trạng thái sửa trước khi áp dụng, kèm các kiểm 5a, 5c, 5e ở bước áp dụng. (Đề xuất của dev.)
- B. Giữ luồng hiện tại (áp dụng trước, sửa sau) và chỉ khóa từ lần sửa đầu tiên sau khi áp dụng, hoặc sau một mốc do BA nêu. Hệ quả: QT-36 a cần viết lại điều kiện khóa.
- C. Năm nhập bù không khóa lựa chọn chính sách. Hệ quả: thêm ngoại lệ theo mốc 01/2027 như QT-87 e.
