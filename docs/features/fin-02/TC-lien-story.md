Last run: 2026-12-29 (case mới X1)
Last synced: 2026-12-29

<!-- Case đi xuyên nhiều story của FIN-02, mã X<số>. Case của riêng một story nằm trong tệp TC của story đó -->
<!-- Nguồn X1: finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e, mục 6 dòng 7 (gửi lại cùng nội dung không ghi lần hai); finny-tai-lieu-ba/docs/r0-fin-21.md@d195d9e, mục 4.9 1a -->

# Case liên story của FIN-02

| ID | Story chạm tới | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| X1 | US-02, US-04, US-05 (hộp Gửi Tổng giám đốc xác nhận dùng chung; US-03 kiểm ở TC-03 H130) | a) Mở lại kỳ (US-05): nhập Lý do, chọn một Tệp căn cứ, bấm Gửi, máy chủ không trả lời (504), bấm Gửi lần nữa. b) Như a, nhưng lệnh đầu thật ra đã tới máy chủ. c) Như a ở Sửa tham số (US-04) và Sửa ngày phát hành báo cáo tài chính (US-02). Cách kiểm: test (`period-reopen.test.tsx`, `accounting-policies-controls.test.tsx`, `fiscal-year-edit.test.tsx`); vế máy chủ của b: e2e (`period-locks.e2e-spec.ts`) | Tệp chỉ tải lên một lần; lệnh thứ hai mang đúng nội dung và mã tệp của lần đầu. b) Nhận câu "Kỳ 07/2025 đã có đề nghị mở lại đang chờ Tổng giám đốc xác nhận", không phải câu tệp không gắn được; chỉ có một đề nghị | PASS |  |
