# Release 0: mục lục tra cứu

Bản chép để tra cứu của [tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88) (lấy ngày 2026-12-09; FIN-02 và FIN-13 lấy lại ngày 2026-12-15) và [Figma](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-697). Bản gốc là artifact; BA cập nhật thì chép lại.

## Cách tra

- Mở đúng một file cần, không đọc cả thư mục. Mỗi phân hệ có `README.md` liệt kê use case, link Figma và mã quy tắc.
- Khoá tra cứu chung: **phân hệ + số use case**, ví dụ `FIN-01 UC 4.9`. Figma đặt tên section theo đúng số đó.
- Quy tắc: `grep -n "QT-30 " docs/product/release-0/fin-01/rules.md`. Mã QT chỉ duy nhất **trong một phân hệ** (FIN-01 QT-05 khác FIN-02 QT-05).
- Quy tắc chung cả 6 phân hệ ở BA-11, vai trò và khoá cứng ở BA-12, kịch bản nghiệm thu ở BA-15.
- Đặc tả thiếu hoặc mâu thuẫn: hỏi theo BA-16, không tự đoán.

## Phân hệ

| Phân hệ | Tên | Đặc tả | Figma |
| --- | --- | --- | --- |
| [FIN-01](fin-01/README.md) | Quản trị hệ thống và phân quyền | v2.5 | [page](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=382-697) |
| [FIN-02](fin-02/README.md) | Danh mục kế toán | v1.68 | [page](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-697) |
| [FIN-03](fin-03/README.md) | Danh bạ đối tác | v1.5 | [page](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=383-23689) |
| [FIN-04](fin-04/README.md) | Kết nối hệ thống | v1.15 | [page](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=384-697) |
| [FIN-13](fin-13/README.md) | Bút toán và sổ cái | v1.39 | [page](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=385-697) |
| [FIN-21](fin-21/README.md) | Nhật ký và kiểm toán | v1.16 | [page](https://www.figma.com/design/7PUbmoUj7hNky7AcbRKt8d/?node-id=386-697) |

## Chương chung (BA)

| Chương | Tên | Nội dung |
| --- | --- | --- |
| [BA-01](ba/ba-01-tam-nhin-va-pham-vi-release-0.md) | Tầm nhìn và phạm vi Release 0 | Chốt Release 0 làm gì, không làm gì, và các nguyên tắc chung mọi module phải theo. |
| [BA-02](ba/ba-02-lo-trinh-du-kien-release-0.md) | Lộ trình dự kiến Release 0 | Lịch làm từng phân hệ và các mốc chính của Release 0. |
| [BA-03](ba/ba-03-boi-canh-doanh-nghiep-va-can-cu-phap-ly.md) | Bối cảnh doanh nghiệp và căn cứ pháp lý | Mô tả công ty, bộ máy, chế độ kế toán và luật áp dụng để dev hiểu vì sao có từng quy tắc. |
| [BA-04](ba/ba-04-cac-ben-lien-quan-va-raci.md) | Các bên liên quan và RACI | Ai yêu cầu, ai duyệt, ai làm, ai cần biết cho từng tài liệu và từng quyết định. |
| [BA-05](ba/ba-05-bang-thuat-ngu.md) | Bảng thuật ngữ | Một nghĩa cho mỗi từ, kèm tên tiếng Anh dùng trong mã và ví dụ. |
| [BA-06](ba/ba-06-gia-dinh-rang-buoc-rui-ro-va-quyet-dinh.md) | Giả định, ràng buộc, rủi ro và quyết định | Nơi duy nhất ghi điều đã giả định, đã chấp nhận và đã chốt, để không hỏi lại. |
| [BA-07](ba/ba-07-ban-do-quy-trinh-nghiep-vu.md) | Bản đồ quy trình nghiệp vụ | Quy trình hiện tại và quy trình đích, chỉ rõ chỗ Finny nối với MISA. |
| [BA-08](ba/ba-08-so-do-ngu-canh-va-danh-muc-module.md) | Sơ đồ ngữ cảnh và danh mục module | Finny nối với những hệ thống nào, dữ liệu đi theo chiều nào, và gồm những module nào. |
| [BA-09](ba/ba-09-quan-he-giua-cac-phan-he.md) | Quan hệ giữa các phân hệ | Phân hệ nào cần đầu ra của phân hệ nào, dữ liệu dùng chung thuộc ai, làm theo thứ tự nào và làm song song được gì. |
| [BA-10](ba/ba-10-use-case-tong-quan.md) | Use case tổng quan | Ai dùng Finny và Release 0 có những việc gì, trên một trang. |
| [BA-11](ba/ba-11-quy-tac-nghiep-vu-chung.md) | Quy tắc nghiệp vụ chung | Quy tắc áp cho cả 6 phân hệ: cách đánh mã, dữ liệu dùng chung, thời gian, số và làm tròn. |
| [BA-12](ba/ba-12-vai-tro-va-ma-tran-quyen.md) | Vai trò và ma trận quyền | Vai trò cố định, ô quyền nạp sẵn và bảng khóa cứng duy nhất của hệ thống. |
| [BA-13](ba/ba-13-kiem-soat-noi-bo-va-mo-hinh-moi-de-doa.md) | Kiểm soát nội bộ và mô hình mối đe dọa | Năm rủi ro chính, hệ thống chặn trước và phát hiện sau thế nào. |
| [BA-14](ba/ba-14-dac-ta-phan-he-srs.md) | Đặc tả phân hệ (SRS) | Đặc tả trọn của từng phân hệ: use case, màn hình, câu báo, việc hệ thống tự làm, ví dụ xuyên suốt, kiểm thêm khi nghiệm thu. |
| [BA-15](ba/ba-15-ke-hoach-va-kich-ban-nghiem-thu.md) | Kế hoạch và kịch bản nghiệm thu | Người dùng thật kiểm gì, theo kịch bản nào, đạt khi nào. |
| [BA-16](ba/ba-16-cau-hoi-cua-dev-va-phieu-doi.md) | Câu hỏi của dev và phiếu đổi | Hỏi ở đâu khi đặc tả thiếu hoặc mâu thuẫn; đổi tài liệu sau khi giao đi qua phiếu nào. |
