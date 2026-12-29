# Test case liên story của FIN-01

Case đi xuyên nhiều story: làm ở một màn, kiểm ở màn khác. Mỗi case được chạy lại ở `/release` của mọi story có tên trong dòng đó.

| ID | Story bị chạm | Nguồn | Bước | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- | --- |
| X1 | US-06 (người dùng), US-07 (phòng ban), US-09 (hồ sơ nhân viên), FIN-02 (bút toán, sổ chi tiết) | TASK-1419. finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0, QT-21 l | Ghi sổ một bút toán có nhân viên A, A là trưởng phòng; quản trị viên đổi họ tên tài khoản của A; mở danh sách Nhân viên, hồ sơ của A, Phòng ban, ô tìm nhân viên khi lập bút toán, bút toán đã ghi, sổ chi tiết. Kiểm: e2e (`finny_be/test/employee-names.e2e-spec.ts`) | Bốn chỗ đầu hiện họ tên mới, không còn họ tên cũ; bút toán đã ghi và dữ liệu của sổ chi tiết giữ họ tên lúc ghi. Màn hình Sổ chi tiết không có cột Nhân viên. Ảnh ở `artifacts` của US-06: H63, H64 | PASS |
