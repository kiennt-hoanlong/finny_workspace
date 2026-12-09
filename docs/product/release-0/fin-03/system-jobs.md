# FIN-03 Danh bạ đối tác: hệ thống tự làm

> Chép từ đặc tả FIN-03 v1.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Hệ thống tự làm

Những việc không ai bấm, hệ thống tự chạy theo lịch, giờ Việt Nam. Lịch nào bị lỡ (ví dụ hệ thống dừng) thì chạy bù ngay khi hệ thống chạy lại.

##### Mỗi đêm lúc 01:00: rà đề xuất gộp

Một công ty có thể bị khai báo thành hai đối tác, hai mã. Hệ thống tìm các cặp nghi trùng để kế toán xem; hệ thống không bao giờ tự gộp.

```mermaid
%%{init: {"theme":"neutral","themeVariables":{"fontSize":"16px","lineColor":"#3d4a5c","edgeLabelBackground":"#ffffff"},"flowchart":{"useMaxWidth":false,"nodeSpacing":34,"rankSpacing":44,"curve":"basis"}}}%%
flowchart TD
S([Mỗi đêm lúc 01:00]) --> A["Rà mọi cặp đối tác đều đã có mã<br/>theo đủ dấu hiệu gợi ý trùng<br/>QT-21, QT-23"]:::s
A --> B{"Cặp đã<br/>ghi nhớ?"}
B -->|Có| B1["Bỏ qua, không tự đề xuất lại"]:::s --> E1([Kết thúc]):::e
B -->|Không| C{"Cặp đã có đề xuất<br/>Chờ xác nhận?"}
C -->|Có| C1["Bỏ qua, mỗi cặp<br/>chỉ một đề xuất đang chờ"]:::s --> E2([Kết thúc]):::e
C -->|Không| D["Tạo đề xuất gộp Chờ xác nhận,<br/>căn cứ là các dấu hiệu khớp.<br/>Chưa đổi gì, chờ kế toán quyết ở 4.9<br/>QT-23"]:::s --> E3([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

- Dấu hiệu, từ mạnh đến yếu: mã số thuế trùng; số giấy tờ trùng; số tài khoản ngân hàng trùng; tên chuẩn hóa trùng; tên chuẩn hóa gần giống; điện thoại hoặc email trùng. Tên so với cả tên chính lẫn tên gọi khác. QT-21

- Ngoài lịch đêm, hệ thống cũng rà ngay mỗi khi thông tin một đối tác được sửa (4.2, luồng sửa). QT-23

- Cặp không tính thứ tự: A với B và B với A là một cặp. QT-23

##### Mỗi ngày lúc 08:00: nhắc duyệt đổi mã

- Yêu cầu đổi mã chờ ở một bước quá "Số ngày nhắc lại" thì hệ thống nhắc qua Lark mọi người được duyệt bước đó, cứ chừng ấy ngày một lần cho tới khi bước đó được duyệt hoặc từ chối. Đổi mã dùng giá trị của Hoàn Long, nạp sẵn 5 ngày (lựa chọn của Tổng giám đốc ở FIN-02 FIN_Danh muc ke toan). Câu nhắc ở 4.10, ngoại lệ 4c. QT-24.4

##### Khi có việc: thông báo kiểm soát và báo cáo ngoại lệ

- Thông báo kiểm soát gửi qua Lark và email cho người giữ vai trò Tổng giám đốc ở mọi công ty, hiện là Tổng giám đốc Hoàn Long và Giám đốc Mindra, mỗi người một tin, khi: gộp được xác nhận; đổi mã có hiệu lực; thêm tài khoản ngân hàng hoặc đổi tài khoản mặc định cho đối tác đã có chứng từ ghi sổ. Tin nêu ai làm, lúc nào, đối tác nào, việc gì; không bao giờ có số tiền, số dư. Tin báo gộp kèm các tài khoản ngân hàng chuyển sang, mỗi tài khoản ghi ngân hàng và 4 số cuối. QT-32

- Báo cáo ngoại lệ hằng tháng (FIN-21 FIN_Nhat ky va kiem toan): mọi việc về đối tác chỉ vào báo cáo của Hoàn Long, gồm đối tác mới (kể cả do đồng bộ tạo), đổi mã, đổi tên, tài khoản ngân hàng mới, đổi tài khoản mặc định, lần gộp. Mỗi việc có tên một lần, ở tháng nó xảy ra. QT-29 QT-32

##### Chạy một lần: dữ liệu nạp sẵn khi cài đặt

- Danh mục ngân hàng: danh sách ngân hàng tại Việt Nam, mỗi ngân hàng có mã, tên, tên viết tắt, mã SWIFT. Release 0 chỉ xem, không có màn hình thêm, sửa, ngừng dùng; cần thêm ngân hàng thì đội phát triển nạp bổ sung. Ô chọn Ngân hàng ở mọi phân hệ (tài khoản ngân hàng của đối tác, tài khoản nhận lương ở FIN-01 FIN_Quan tri va phan quyen, ngân hàng lấy tỷ giá ở FIN-02 FIN_Danh muc ke toan) dùng danh mục này và chọn được mà không cần quyền trên FIN-03. QT-31

### Luôn đúng ở mọi use case

- Một mã, một đối tác, không cấp lại: mã đối tác duy nhất trong cả nhóm công ty. Mã đã dùng, kể cả mã cũ sau khi đổi mã hoặc gộp, không bao giờ cấp cho đối tác khác. QT-01

- Danh bạ chung, quyền theo công ty: quyền xét theo vai trò người dùng giữ tại công ty đang làm việc. Tạo: thêm, tạo nhanh, nhập Excel, xử lý dòng Chờ chọn, tạo đề xuất gộp. Sửa: sửa đối tác, gửi yêu cầu đổi mã, thêm và sửa tài khoản ngân hàng, đổi mặc định, sửa thiết lập theo công ty. Xóa: ngừng dùng, dùng lại, xóa đối tác và tài khoản ngân hàng. Xác nhận, từ chối gộp: vai trò Kế toán hoặc Kế toán trưởng. Duyệt đổi mã: theo vai trò ở 4.10. QT-19

- Ghi nhật ký mọi thao tác thêm, sửa, ngừng dùng, dùng lại, xóa, gộp, gửi và duyệt yêu cầu đổi mã, gồm giá trị trước và sau (FIN-21 FIN_Nhat ky va kiem toan). QT-18

- Nguồn tạo do hệ thống ghi: Nhập tay, Tạo nhanh, Nhập Excel, Đồng bộ. Đối tác tạo từ một lượt nhập giữ liên kết tới lượt nhập đó. QT-17

- Đối tác Ngừng dùng không chọn được trên chứng từ mới; chứng từ cũ và báo cáo giữ nguyên. QT-11

- Đối tác Đã gộp không dùng lại được, không có hoàn tác; gõ mã của nó thì ra đối tác giữ lại. QT-14

- Không ghi đè: tạo nhanh, nhập Excel và đồng bộ không ghi đè tên, mã số thuế, tài khoản ngân hàng của đối tác đã có. QT-28

- Liên kết với hệ thống ngoài (FIN-04 FIN_Ket noi he thong) đi theo đối tác: gộp thì chuyển sang đối tác giữ lại, xóa thì xóa theo. QT-20
