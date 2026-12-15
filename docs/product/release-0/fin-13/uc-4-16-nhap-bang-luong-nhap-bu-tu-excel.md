# FIN-13 UC 4.16 Nhập bảng lương nhập bù từ Excel

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.16 Nhập bảng lương nhập bù từ Excel

| Mục | Nội dung |
| --- | --- |
| Tên use case | Nhập bảng lương nhập bù từ Excel |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần đưa lương từng nhân viên của các tháng từ kỳ đầu tiên tới hết 2026 vào Finny trước 01/2027, để số 334, 3382, 3383, 3384, 3386, 3335 tại 01/01/2027 đúng và tra được từng người. Tổng giám đốc cần số lương cả năm đúng theo từng người. |
| Tác nhân | Người có quyền **Tạo**: nhập tệp, xóa lần nhập chưa ghi sổ. Người có quyền **Ghi sổ**: ghi sổ lần nhập. Người có quyền **Sửa, hủy bút toán đã ghi sổ**: hủy lần nhập đã ghi sổ. Hệ thống: kiểm tệp, sinh bút toán. |
| Mô tả ngắn | Kế toán tải mẫu tệp Excel phiếu lương, điền mỗi nhân viên một dòng cho một tháng lương, rồi nhập. Hệ thống kiểm tệp và sinh một bút toán Nháp cho mỗi nhân viên. Kế toán kiểm danh sách rồi ghi sổ cả lần nhập. Phần tính lương đầy đủ vẫn ở FIN-07 Release 3. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty đang hoạt động (FIN-01 QT-16). Pháp nhân đã khai kế toán trưởng (QT-65). Nhân viên có hồ sơ ở FIN-01. Kỳ của tháng lương đang mở. |
| Điều kiện kích hoạt | Người dùng chọn menu "Kế toán › Lương nhập bù" và bấm "Nhập bảng lương". |
| Quy tắc áp dụng | QT-02, QT-04, QT-09, QT-10, QT-12, QT-14a, QT-19, QT-28, QT-32, QT-33, QT-59, QT-60, QT-65, QT-71, QT-82 |
| Kết quả | Mỗi nhân viên một bút toán Đã ghi sổ ở ngày cuối tháng lương. Số dư 334, 3382, 3383, 3384, 3386, 3335 và chi phí lương của tháng đó cập nhật, kể cả số dư đầu kỳ các kỳ sau. |
| Kết quả khi không thành công | Không bút toán nào được tạo hoặc ghi sổ; số dư không đổi. Hệ thống liệt kê lỗi ở luồng ngoại lệ. |

**Luồng chính**

1. Người có quyền Tạo bấm "Nhập bảng lương", chọn tháng lương (từ kỳ đầu tiên tới 12/2026). Người dùng bấm "Tải mẫu tệp" để lấy tệp mẫu (Bảng 4.16a) nếu chưa có.
2. Người dùng chọn tệp Excel và bấm "Nhập". Hệ thống kiểm tệp theo QT-82 d: toàn bộ hoặc không dòng nào.
3. Hệ thống lập lần nhập ở trạng thái Nháp, lưu tệp cùng lần nhập, và sinh một bút toán Nháp cho mỗi nhân viên theo Bảng 4.16b (QT-82 e).
4. Hệ thống hiện danh sách bút toán Nháp của lần nhập kèm dòng tổng theo cột để người dùng so với tệp.
5. Người dùng mở từng bút toán, sửa nếu cần theo 4.2, rồi người có quyền Ghi sổ bấm "Ghi sổ lần nhập". Hệ thống hỏi "Ghi sổ 3 bút toán lương tháng 07/2025 của Mindra?" với nút "Không" và nút "Ghi sổ".
6. Hệ thống kiểm từng bút toán như 4.4 bước 2 đến 6, rồi ghi sổ cả lần trong một thao tác (QT-32): cấp số bút toán và số chứng từ liên tiếp, lưu mã kiểm tra, cập nhật số dư tài khoản và số dư theo đối tượng của kỳ đó và mọi kỳ sau (QT-33 b), gắn chỉ tiêu lưu chuyển tiền nếu có dòng tiền.
7. Hệ thống ghi nhật ký truy cập, hiện "Đã ghi sổ 3 bút toán lương tháng 07/2025 của Mindra, từ BT-2025-00001 đến BT-2025-00003". Lần nhập chuyển Đã ghi sổ. Không gửi thông báo kiểm soát.

**Luồng ngoại lệ**

1. 1a. Người dùng không có quyền Tạo: không có nút "Nhập bảng lương". Người không có quyền Ghi sổ không có nút "Ghi sổ lần nhập". Người không có quyền Sửa, hủy bút toán đã ghi sổ không có nút "Hủy lần nhập".
2. 1b. Tháng lương ngoài khoảng nhập bù: hiện "Tháng lương 02/2027 nằm ngoài khoảng nhập bù, từ 07/2025 tới 12/2026. Từ 01/2027 hãy dùng bảng lương ở FIN-07"; không nhập.
3. 2a. Tệp không phải Excel một trang, quá 5.000 dòng hoặc 5 MB, hoặc thiếu cột bắt buộc của mẫu: hiện "Tệp không đúng mẫu. Hãy tải mẫu tệp và nhập lại"; không nhập.
4. 2b. Mã nhân viên không có hồ sơ ở công ty: hiện "Dòng 4: mã nhân viên NV099 không có hồ sơ ở Mindra. Hãy thêm hồ sơ nhân viên ở phần Quản trị hoặc sửa mã"; không nhập dòng nào.
5. 2c. Mã nhân viên trùng trong tệp: hiện "Dòng 5: mã nhân viên NV012 đã có ở dòng 2. Mỗi nhân viên một dòng"; không nhập.
6. 2d. Tháng lương trong tệp khác tháng đã chọn: hiện "Dòng 3: tháng lương 08/2025 khác tháng đã chọn 07/2025"; không nhập.
7. 2e. Thực lĩnh không khớp: hiện "Dòng 2: thực lĩnh 19.800.000 khác lương cộng phụ cấp trừ bảo hiểm, thuế, tạm ứng và khoản trừ khác là 19.780.000. Hãy sửa số"; không nhập.
8. 2f. Tài khoản chi phí không hợp lệ hoặc đã ngừng dùng: hiện "Dòng 2: tài khoản chi phí 6429 không dùng được. Hãy chọn tài khoản chi tiết thuộc 154, 622, 641, 642"; không nhập.
9. 2g. Số tiền âm, không phải số đồng nguyên hoặc lương bằng 0: hiện "Dòng 2: số tiền không hợp lệ. Lương phải lớn hơn 0, các khoản khác không âm và là số đồng nguyên"; không nhập.
10. 2h. Kỳ chứa ngày cuối tháng lương đã khóa: hiện "Kỳ 07/2025 đã khóa. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi nhập" (QT-02).
11. 2i. Tháng này đã có lần nhập còn hiệu lực: hiện "Tháng 07/2025 của Mindra đã có lần nhập. Hãy xóa lần nhập chưa ghi sổ, hoặc sửa bút toán đã ghi sổ, hoặc hủy lần nhập rồi nhập lại"; không nhập.
12. 2j. Tài khoản chi phí bắt buộc chiều Phòng ban mà ô Phòng ban để trống: hiện "Dòng 2: tài khoản chi phí 6421 bắt buộc phòng ban mà ô Phòng ban để trống. Hãy điền mã phòng ban"; không nhập.
13. 2k. Mã phòng ban không có hoặc đã ngừng dùng: hiện "Dòng 2: phòng ban KTX không dùng được. Hãy điền mã phòng ban đang dùng ở FIN-01 FIN_Quan tri va phan quyen"; không nhập.
14. 5a. Một bút toán Nháp lỗi khi ghi sổ, ví dụ thiếu đối tượng: hiện lỗi của bút toán đó theo 4.4; không bút toán nào của lần nhập được ghi, số dư không đổi.
15. 5b. Người dùng bấm "Xóa lần nhập" khi lần nhập chưa ghi sổ: hệ thống hỏi "Xóa lần nhập lương tháng 07/2025? Các bút toán nháp chưa có số nên xóa hẳn" với nút "Không" và nút đỏ "Xóa"; sau khi xóa, nhập lại được (QT-82 h).
16. 7a. Người có quyền Sửa, hủy bút toán đã ghi sổ bấm "Hủy lần nhập" trên lần nhập Đã ghi sổ, nhập lý do: hệ thống hủy mọi bút toán của lần như QT-28, không gửi tin cho Tổng giám đốc (QT-82 g). Bút toán nào không hủy được vì kỳ đã khóa thì không hủy bút toán nào.
17. 7b. Lỗi giữa chừng: hiện "Chưa ghi sổ được lần nhập, các bút toán giữ nguyên Nháp. Hãy thử lại sau ít phút"; không số nào đổi (QT-32).

**Bảng 4.16a Mẫu tệp Excel phiếu lương nhập bù**

| STT | Cột | Mô tả | Bắt buộc | Kiểu, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã nhân viên | Mã trên hồ sơ nhân viên ở công ty (FIN-01 FIN_Quan tri va phan quyen) | Có | Chữ | NV012 |
| 2 | Tháng lương | Tháng lương, trùng tháng đã chọn | Có | mm/yyyy | 07/2025 |
| 3 | Lương | Lương theo phiếu lương | Có | Số đồng, lớn hơn 0 | 20.000.000 |
| 4 | Phụ cấp | Tổng phụ cấp | Không | Số đồng, không âm | 2.000.000 |
| 5 | BHXH nhân viên | Phần nhân viên, vào 3383 | Không | Số đồng | 1.600.000 |
| 6 | BHYT nhân viên | Phần nhân viên, vào 3384 | Không | Số đồng | 300.000 |
| 7 | BHTN nhân viên | Phần nhân viên, vào 3386 | Không | Số đồng | 200.000 |
| 8 | Thuế thu nhập cá nhân | Thuế đã khấu trừ, vào 3335 | Không | Số đồng | 120.000 |
| 9 | Thực lĩnh | Bằng lương cộng phụ cấp trừ bảo hiểm nhân viên, thuế, tạm ứng trừ lương và khoản trừ khác | Có | Số đồng | 19.780.000 |
| 10 | Tài khoản chi phí | Tài khoản chi tiết thuộc 154, 622, 641, 642 | Có | Số hiệu tài khoản | 6421 |
| 11 | BHXH công ty | Phần công ty đóng, vào 3383 | Không | Số đồng | 3.500.000 |
| 12 | BHYT công ty | Phần công ty đóng, vào 3384 | Không | Số đồng | 600.000 |
| 13 | BHTN công ty | Phần công ty đóng, vào 3386 | Không | Số đồng | 200.000 |
| 14 | Kinh phí công đoàn | Phần công ty trích, vào 3382 | Không | Số đồng | 400.000 |
| 15 | Tạm ứng trừ lương | Tạm ứng đã trừ vào lương tháng này, vào 141 | Không | Số đồng | 1.000.000 |
| 16 | Khoản trừ khác | Khoản khác trừ vào lương, vào 1388 | Không | Số đồng | 200.000 |
| 17 | Phòng ban | Mã phòng ban của nhân viên trong tháng này, lấy theo tệp, không lấy từ hồ sơ nhân viên | Có khi tài khoản chi phí bắt buộc chiều Phòng ban | Chữ | KT |

**Bảng 4.16b Bút toán sinh cho mỗi nhân viên (QT-82 e)**

| Việc | Nợ | Có |
| --- | --- | --- |
| Lương và phụ cấp | Tài khoản chi phí của dòng (ví dụ 6421), số tiền bằng lương cộng phụ cấp | 334, nhân viên của dòng |
| Bảo hiểm nhân viên | 334, nhân viên của dòng | 3383, 3384, 3386 theo ba cột bảo hiểm nhân viên |
| Tạm ứng trừ lương | 334, nhân viên của dòng | 141, nhân viên của dòng |
| Khoản trừ khác | 334, nhân viên của dòng | 1388, nhân viên của dòng |
| Thuế thu nhập cá nhân | 334, nhân viên của dòng | 3335 |
| Bảo hiểm và kinh phí công đoàn công ty | Tài khoản chi phí của dòng, số tiền bằng tổng bốn cột phần công ty | 3383, 3384, 3386, 3382 theo bốn cột phần công ty |

Dư Có 334 của nhân viên sau bút toán bằng thực lĩnh trong tệp. Các dòng chi phí mang hạng mục chi phí nạp sẵn "Lương và các khoản trích theo lương" (FIN-02 FIN_Danh muc ke toan), tệp không có cột hạng mục.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

| # | Tình huống | Làm gì | Kết quả đúng |
| ---: | --- | --- | --- |
| 1 | Mindra, kỳ đầu tiên 07/2025 đang mở. Tệp 3 dòng, NV012 lương 20.000.000, phụ cấp 2.000.000, bảo hiểm nhân viên 2.100.000, thuế 120.000, thực lĩnh 19.780.000, công ty đóng 4.700.000. | Kế toán trưởng nhập tệp. | 3 bút toán Nháp. Bút toán của NV012: Nợ 6421 22.000.000, Có 334 22.000.000; Nợ 334 2.100.000, Có 3383 1.600.000, 3384 300.000, 3386 200.000; Nợ 334 120.000, Có 3335 120.000; Nợ 6421 4.700.000, Có 3383 3.500.000, 3384 600.000, 3386 200.000, 3382 400.000. Tổng Nợ bằng tổng Có 28.920.000. |
| 2 | Như dòng 1, dòng 4 có mã NV099 không có hồ sơ. | Nhập tệp. | Hiện "Dòng 4: mã nhân viên NV099 không có hồ sơ ở Mindra. Hãy thêm hồ sơ nhân viên ở phần Quản trị hoặc sửa mã". Không có bút toán Nháp nào. |
| 3 | Như dòng 1, lần nhập Nháp đủ 3 bút toán. | Kế toán trưởng bấm "Ghi sổ lần nhập". | Hiện "Đã ghi sổ 3 bút toán lương tháng 07/2025 của Mindra, từ BT-2025-00001 đến BT-2025-00003". 334 dư Có 43.945.000. Không gửi thông báo kiểm soát. Nhật ký có dòng ghi sổ lần nhập. |
| 4 | Kỳ 07/2025 đã khóa. | Nhập tệp tháng 07/2025. | Hiện "Kỳ 07/2025 đã khóa. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi nhập". Không có lần nhập. |
| 5 | Lần nhập tháng 07/2025 đã ghi sổ. | Nhập tiếp tệp tháng 07/2025. | Hiện "Tháng 07/2025 của Mindra đã có lần nhập. Hãy xóa lần nhập chưa ghi sổ, hoặc sửa bút toán đã ghi sổ, hoặc hủy lần nhập rồi nhập lại". |
| 6 | Phiếu lương NV015 nhập sai phụ cấp, kỳ 07/2025 chưa khóa. | Kế toán trưởng sửa thẳng BT-2025-00002 theo 4.5. | Bút toán giữ số, có lý do, nhật ký giữ bản trước và bản sau. Không hủy rồi lập lại. |
| 7 | Người giữ vai trò Xem báo cáo mở BT-2025-00001. | Xem dòng 334. | Thấy dòng tổng và "Nhân viên (đã ẩn)" (QT-59 d). |
| 8 | Mindra nhập lương tháng 07/2025 và không đính kèm tệp. | Ghi sổ lần nhập. | Ghi sổ được. Bút toán không mang nhãn Thiếu tệp vì tệp lưu cùng lần nhập (QT-82 i). Báo cáo ngoại lệ không lập cho tháng nhập bù (QT-71 b). |
| 9 | Như dòng 1, NV012 có thêm tạm ứng trừ lương 1.000.000 và khoản trừ khác 200.000 (thực lĩnh 18.580.000), cột Phòng ban là KT. | Nhập tệp. | Bút toán có thêm Nợ 334 1.000.000, Có 141 1.000.000 và Nợ 334 200.000, Có 1388 200.000, cả hai mang nhân viên NV012. Các dòng Nợ 6421 mang phòng ban KT và hạng mục "Lương và các khoản trích theo lương". |
