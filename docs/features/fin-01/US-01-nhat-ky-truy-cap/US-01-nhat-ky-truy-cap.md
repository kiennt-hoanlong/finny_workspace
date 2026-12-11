```yaml
user_story:
  id: US-01-nhat-ky-truy-cap
  group: fin-01
  title: "Ghi nhật ký truy cập: bảng nhật ký và hàm ghi dùng chung cho mọi phân hệ"
  status: DONE
  sources:
    use_case: docs/product/release-0/fin-21/uc-4-01-ghi-nhat-ky-truy-cap-tu-dong.md
    sequence: "docs/product/release-0/fin-21/sequences.md#1-ghi-một-dòng-nhật-ký"
    rules: "FIN-21 QT-01 đến QT-09, QT-33 a b, QT-34; FIN-01 QT-34, QT-21a (phần che khi hiển thị thuộc FIN-21)"
    figma: "không có màn hình trong story này"
  tasky: TASK-1130, TASK-1143
  in_scope: "Luồng chính của FIN-21 UC 4.1 và các nhánh 2a, 3a, 5a, 5b, 6a: lưu một dòng nhật ký theo Bảng 4.1, cùng lần lưu với thay đổi dữ liệu. Chưa có phân hệ nào gọi; kiểm bằng test. Bổ sung theo đặc tả v2.39 (TASK-1143): Câu báo 6a nguyên văn ở mọi màn hình FIN-01 đã có khi không ghi được dòng nhật ký (FIN-21 UC 4.1 bước 6a, FIN-21 QT-03)."
  out_of_scope: "Gắn hàm ghi vào từng thao tác (mỗi story FIN-01 tự gắn: Đăng nhập ở US-02, Bị từ chối ở US-03…). Kiểm tra chuỗi hằng đêm, email mã kiểm tra hằng ngày, xóa theo hạn lưu (US-17 và FIN-21). Màn hình xem, lịch sử thay đổi, xuất nhật ký (FIN-21 UC 4.2 đến 4.4). Nhánh 3b đến 3g, 6b thuộc phân hệ kế toán."
  acceptance_criteria:
    - "Chính: một lần ghi tạo đúng một dòng có đủ năm thông tin bắt buộc (số thứ tự, thời điểm, thao tác, loại đối tượng, mã kiểm tra) và các thông tin còn lại của Bảng 4.1 mà thao tác có (QT-04)"
    - "QT-03: thay đổi dữ liệu và dòng nhật ký cùng được lưu; lần lưu bị hủy thì không còn dòng nào"
    - "6a: ghi nhật ký lỗi thì thay đổi dữ liệu trong cùng lần lưu cũng không được lưu"
    - "2a: dòng Bị từ chối lưu được khi dữ liệu nghiệp vụ không đổi, không cần bản ghi bị tác động, giá trị sau gồm đường dẫn, việc bị từ chối, lý do"
    - "3a: một thao tác tác động nhiều bản ghi tạo mỗi bản ghi một dòng, các dòng cùng mã truy vết (QT-02)"
    - "QT-05: Thêm chỉ có giá trị sau, Xóa chỉ có giá trị trước, Sửa có cả hai, Đăng nhập không có giá trị nào, không có bản ghi bị tác động và không ghi pháp nhân (QT-07)"
    - "QT-34: giá trị trước và sau không chứa mật khẩu, mã phiên hay thông tin xác thực, kể cả khi nơi gọi đưa vào"
    - "QT-21a: CCCD, mã số thuế cá nhân, số sổ BHXH, số tài khoản nhận lương trong giá trị trước và sau được lưu đủ nhưng ở dạng mã hóa; DB không chứa số ở dạng đọc được; giải mã bằng khóa của hệ thống trả lại đúng số gốc"
    - "5a: dòng do hệ thống tự chạy không có người thao tác, IP, trình duyệt và thiết bị; nguồn ghi đúng một trong năm giá trị của Bảng 4.1 dòng 13"
    - "5b: dòng của dữ liệu dùng chung không ghi pháp nhân; dòng việc trên tài khoản người dùng có thêm danh sách pháp nhân liên quan (Bảng 4.1 dòng 2a)"
    - "QT-33 a: số thứ tự tăng liên tục, không bỏ số, không trùng, kể cả khi nhiều thao tác ghi cùng lúc và khi có lần lưu bị hủy"
    - "QT-33 b: mã kiểm tra của mỗi dòng tính từ nội dung dòng đó nối với mã của dòng liền trước; tính lại cả chuỗi thì khớp, sửa một dòng thì lệch từ dòng đó"
    - "QT-06: không có đường nào trong hệ thống sửa hay xóa một dòng nhật ký; yêu cầu sửa, xóa hoặc xóa sạch cả bảng gửi thẳng vào database bị từ chối và dòng giữ nguyên"
    - "QT-09: xóa bản ghi nghiệp vụ thì các dòng nhật ký của nó vẫn còn, dòng Xóa giữ toàn bộ giá trị trước khi xóa"
    - "v2.39 6a: thao tác FIN-01 không ghi được nhật ký thì dữ liệu không đổi, máy chủ trả mã lỗi riêng và màn hình hiện đúng câu 6a thay cho lỗi chung (6a, FIN-21 QT-03)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Chưa có bảng nhật ký trong schema; cần migration mới (chỉ thêm)"
      - "Chưa có module ghi nhật ký; service nghiệp vụ chưa có cách lấy người thao tác, IP, thiết bị và mã truy vết của request (mã request đã có sẵn)"
      - "Chưa có danh sách thao tác (Bảng 4.1b), nguồn và loại đối tượng trong @finny/shared"
      - "Chưa có cách cấp số thứ tự liên tục an toàn khi ghi đồng thời"
      - "Chưa có phần mã hóa dữ liệu cá nhân và khóa mã hóa trong cấu hình; hồ sơ nhân viên (story sau) sẽ dùng chung"
      - "v2.39: lỗi ghi nhật ký đang trả lỗi chung 500, chưa có mã lỗi riêng và câu 6a ở frontend"
    last_verified: 2026-12-10
```

## Open questions for PO

1. **(đã trả lời 2026-12-09) Nhật ký lưu dữ liệu cá nhân dạng đã che hay lưu đủ?**
   Trả lời: lưu đủ giá trị để truy vết được, các trường dữ liệu cá nhân được mã hóa trong DB; che 4 số cuối là việc của lúc hiển thị (màn hình FIN-21).

2. **(đã trả lời 2026-12-09) Tên trường trong giá trị trước, giá trị sau lưu theo tên hiển thị hay tên kỹ thuật?**
   Trả lời: lưu tên kỹ thuật. Việc hiện tên cho người đọc là của màn hình FIN-21. Tên hiển thị của vai trò lúc ghi vẫn lưu kèm để làm được ví dụ ở FIN-21 QT-05.

Last synced: 2026-12-10
