# Test case liên story của FIN-01

Case đi xuyên nhiều story: làm ở một màn, kiểm ở màn khác. Mỗi case được chạy lại ở `/release` của mọi story có tên trong dòng đó.

| ID | Story bị chạm | Nguồn | Bước | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- | --- |
| X1 | US-06 (người dùng), US-07 (phòng ban), US-09 (hồ sơ nhân viên), FIN-02 (bút toán, sổ chi tiết) | TASK-1419. finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0, QT-21 l | Ghi sổ một bút toán có nhân viên A, A là trưởng phòng; quản trị viên đổi họ tên tài khoản của A; mở danh sách Nhân viên, hồ sơ của A, Phòng ban, ô tìm nhân viên khi lập bút toán, bút toán đã ghi, sổ chi tiết. Kiểm: e2e (`finny_be/test/employee-names.e2e-spec.ts`) | Bốn chỗ đầu hiện họ tên mới, không còn họ tên cũ; bút toán đã ghi và dữ liệu của sổ chi tiết giữ họ tên lúc ghi. Màn hình Sổ chi tiết không có cột Nhân viên. Ảnh ở `artifacts` của US-06: H63, H64 | PASS |
Last run: 2026-12-29
Last synced: 2026-12-29

# FIN-01: case đi qua nhiều story

Nguồn: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0, mục 6 dòng 12, 17, 19; UC 4.1, 4.3, 4.7, 4.8, 4.11. Test ở `finny_fe/src/fin01-coverage.test.tsx`, trừ khi ghi khác.

| ID | Story | Điều kiện và thao tác | Kết quả mong đợi | Cách kiểm | Kết quả |
| --- | --- | --- | --- | --- | --- |
| X01 | US-07, US-09 | Thêm, Sửa pháp nhân, phòng ban, nhân viên: Enter hai lần ở ô chữ, máy chủ chậm | Một lệnh ghi; nút Lưu khóa và ghi "Đang lưu…" (cả hộp Tải tệp căn cứ); xong thì đóng, không hỏi | test frontend | PASS |
| X02 | US-05, US-07, US-08, US-09 | Sáu hộp của X01, Đề nghị tài khoản lương, Hồ sơ của tôi, Gán vai trò: mất mạng khi Lưu; sáu hộp: rồi Esc | MSG-CHUNG-34; hộp và chữ còn; Esc hỏi MSG-CHUNG-37 | test frontend, app thật (một hộp) | PASS, `artifacts/X02-buoc-1-mat-mang-khi-luu.png` |
| X03 | US-03, US-05, US-08 | Ma trận có ô chưa lưu; Hồ sơ đã gõ điện thoại: tab khác chuyển pháp nhân, Lưu, chọn lại pháp nhân cũ, Lưu | Câu 3b, dữ liệu còn; chọn lại không hỏi; lần sau gửi được | test frontend, app thật (một dòng) | PASS, `artifacts/X03-buoc-1-cau-3b.png` |
| X04 | US-02, US-03, US-05, US-08 | Như X03: đăng xuất, "Ở lại"; chuyển pháp nhân, "Ở lại", rồi "Vẫn chuyển" | Hai câu riêng của 4.1 và 4.3; "Ở lại" giữ dữ liệu; chuyển xong về Trang chủ, không hỏi lần hai | test frontend | PASS |
| X05 | US-07, US-08 | Chỉ bàn phím: Sửa pháp nhân với danh sách chọn chậm, Tab, Esc, "Ở lại", Esc, "Vẫn rời đi"; ma trận "Hủy", "Vẫn rời đi" | Tiêu điểm vào biểu mẫu, đúng thứ tự, về nút đã mở; không rơi về đầu trang | test (`dialog.test.tsx`) phần tiêu điểm về nút đã mở; app thật | PASS trên Chrome cho Sửa pháp nhân. Chưa đạt ở ma trận: nút "Hủy" tự mất sau khi bỏ các ô nên tiêu điểm về đầu trang |
| X06 | US-08; FIN-03 US-01 | Thêm đối tác đã gõ: đăng xuất, "Ở lại"; menu; làm lại và Lưu | Như trước nhánh: đăng xuất hỏi câu riêng, menu rời ngay, lưu xong mở trang đối tác | test frontend | PASS |
| X07 | US-06, US-07, US-08, US-14 | Trang người dùng, trang pháp nhân, Vai trò theo pháp nhân, Đề nghị chờ tôi duyệt: đọc lại lỗi. Vai trò, danh sách đề nghị lương ở Hồ sơ của tôi: lần đọc đầu khi trình duyệt ngoại tuyến | Dữ liệu còn, có khung báo kèm nút đọc lại; ngoại tuyến: MSG-CHUNG-35 kèm "Tải lại" | test frontend (`fin02-reads.test.tsx`, `fin01-coverage.test.tsx`) | PASS |

## Chưa đạt đặc tả, để lại

- Lưu hồ sơ nhân viên vừa bị người khác xóa báo "Đã có lỗi xảy ra. Vui lòng thử lại.", đặc tả cần MSG-CHUNG-10 (mục 6 dòng 7). Lỗi có sẵn trên develop: API chưa trả người xóa và giờ xóa. Chưa có task. Cùng lỗi ở phòng ban: US-07 R46, phiên TASK-1419 làm.
- Nút "Gửi đề nghị", "Vẫn gửi" của Đề nghị tài khoản lương chỉ khóa, chưa có dấu chờ (mục 6 dòng 17): chưa có chữ cho lúc đang gửi. Chưa có task.
