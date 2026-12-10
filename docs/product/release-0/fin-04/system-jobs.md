# FIN-04 Kết nối hệ thống: hệ thống tự làm

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Hệ thống tự làm

Những việc không ai bấm, hệ thống tự chạy. Việc chạy theo lịch bị lỡ vì Finny dừng đúng giờ thì chạy bù một lần ngay khi Finny chạy lại: lượt đồng bộ theo lịch, lần tự gửi lại thông báo.

##### Theo lịch của từng kết nối: chạy đồng bộ

Lịch chạy khai trong cấu hình của kết nối, theo từng loại dữ liệu (use case 4.2). Loại dữ liệu không có lịch thì chỉ chạy khi có người bấm "Chạy đồng bộ".

```mermaid
%%{init: {"theme":"neutral","themeVariables":{"fontSize":"16px","lineColor":"#3d4a5c","edgeLabelBackground":"#ffffff"},"flowchart":{"useMaxWidth":false,"nodeSpacing":34,"rankSpacing":44,"curve":"basis"}}}%%
flowchart TD
S([Đến giờ chạy trong lịch<br/>của một loại dữ liệu]) --> A{"Kết nối<br/>Ngừng dùng?<br/>QT-06"}
A -->|Có| X1["Bỏ qua, không tạo lượt.<br/>Ngoại lệ 2a ở 4.4"]:::x
A -->|Không| B{"Kết nối riêng của công ty<br/>ngừng hoạt động?<br/>QT-42"}
B -->|Có| X2["Bỏ qua, không tạo lượt.<br/>Ngoại lệ 2c ở 4.4"]:::x
B -->|Không| C{"Có lượt chưa xong<br/>cùng loại dữ liệu?<br/>QT-14"}
C -->|Có| X3["Bỏ qua lần chạy này.<br/>Ngoại lệ 2b ở 4.4"]:::x
C -->|Không| D["Chạy bước 2 đến 9 của 4.4,<br/>người chạy ghi Hệ thống,<br/>không hiện câu kết quả<br/>QT-10"]:::s --> E1([Kết thúc]):::e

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

- Lịch sửa xong áp dụng từ lần chạy kế tiếp. Kết nối dùng lại sau khi ngừng thì lịch chạy tiếp từ lần kế tiếp (4.3). QT-09 QT-06

- Lỡ giờ chạy vì Finny dừng thì chạy bù đúng một lượt ngay khi Finny chạy lại, không chạy bù nhiều lượt cho cùng một loại dữ liệu. QT-09

- Lượt có lỗi (Lỗi, hoặc Xong mà có lỗi) thì hệ thống tự gửi tin nhóm Việc cần xử lý qua Lark cho người có vai trò Quản trị, chỉ nêu kết nối, loại dữ liệu, thời điểm, số lỗi. QT-15

##### Mỗi ngày: lấy tỷ giá ngân hàng

Kết nối loại Ngân hàng khai loại dữ liệu Tỷ giá, chiều Nhận về, kèm giờ lấy hằng ngày. Ở FIN-02 FIN_Danh muc ke toan, ngân hàng nào bật "Tự lấy tỷ giá" thì chọn kết nối này.

```mermaid
%%{init: {"theme":"neutral","themeVariables":{"fontSize":"16px","lineColor":"#3d4a5c","edgeLabelBackground":"#ffffff"},"flowchart":{"useMaxWidth":false,"nodeSpacing":34,"rankSpacing":44,"curve":"basis"}}}%%
flowchart TD
S([Đến giờ lấy tỷ giá khai<br/>ở kết nối Ngân hàng]) --> A["Tạo lượt đồng bộ loại Tỷ giá,<br/>chiều Nhận về, như lịch ở trên<br/>QT-34, QT-38"]:::s
A --> B["Lấy tỷ giá của mọi ngân hàng lấy tỷ giá<br/>đang chọn kết nối này<br/>QT-34"]:::s
B --> C{"Với từng tỷ giá:<br/>lấy được?"}
C -->|Không| D["Tính một bản ghi lỗi,<br/>các tỷ giá khác vẫn ghi<br/>QT-12"]:::s --> F["Kết thúc lượt như 4.4;<br/>có lỗi thì báo quản trị viên<br/>QT-15"]:::s
C -->|Có| G["Ghi vào bảng tỷ giá của FIN-02,<br/>nguồn tự lấy từ ngân hàng<br/>QT-34"]:::s --> F
F --> E1([Kết thúc]):::e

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

- Mỗi tỷ giá của một ngân hàng cho một ngoại tệ trong ngày là một bản ghi của lượt. Ví dụ lấy USD và EUR của 2 ngân hàng là 4 bản ghi. QT-34

- Ngân hàng chưa chọn kết nối, hoặc kết nối đang Ngừng dùng, thì không tự lấy; tỷ giá nhập tay hoặc nhập từ tệp ở FIN-02. QT-34 QT-06

##### Cứ 5 phút: tự gửi lại thông báo lỗi

- Thông báo Gửi lỗi được tự gửi lại tối đa 3 lần, cách nhau 5 phút, trên chính thông báo đó. Lần thứ 3 vẫn lỗi thì thôi. Hình "Tự gửi lại khi Gửi lỗi" ở use case 4.7. QT-28.1

- Sau lần cuối: tin Lark được gửi thành một bản email mới tới chính người nhận. Người nhận vẫn không nhận được tin qua kênh nào thì quản trị viên nhận tin nhóm Việc cần xử lý. QT-28.2

- Email có mật khẩu tạm không tự gửi lại, vì Finny không lưu mật khẩu; tin báo quản trị viên vẫn được gửi. QT-41

##### Khi lượt đồng bộ chạy: tự đổi trạng thái kết nối

- Hệ thống ngoài từ chối khóa truy cập thì kết nối tự chuyển Lỗi kết nối. Một lượt sau kết nối được thì kết nối tự trả về Đang dùng. Kết nối Lỗi kết nối vẫn chạy đồng bộ và vẫn gửi thông báo. QT-06

- Mỗi lần tự đổi trạng thái đều ghi nhật ký, gửi thông báo kiểm soát cho Tổng giám đốc, và được liệt kê trong báo cáo ngoại lệ hằng tháng. QT-36

##### Đưa vào báo cáo ngoại lệ hằng tháng (FIN-21)

- Thay đổi trên kết nối: tạo kết nối, đổi cấu hình, đổi khóa truy cập, đổi trạng thái kết nối. QT-36

- Đối tác do đồng bộ tạo mới, nguồn tạo Đồng bộ. QT-33d

- Thông báo kiểm soát gửi lỗi cả hai kênh Lark và email. QT-28.2

##### Chạy một lần: dữ liệu nạp sẵn khi cài đặt

- Kết nối Email: đúng một kết nối loại Email, dùng chung cho mọi công ty, khai ở bước cài đặt, trước khi tạo người dùng đầu tiên, vì thư mật khẩu tạm của người đầu tiên đi qua nó. Kết nối này không ngừng dùng, không xóa được. QT-39

- Quyền trên FIN-04 FIN_Ket noi he thong nạp sẵn theo FIN-01 Bảng 4.11c: Quản trị viên có Xem, Tạo, Sửa, Xóa; Kế toán trưởng, Tổng giám đốc Hoàn Long, Giám đốc Mindra chỉ có Xem; trưởng bộ phận nhân sự không có quyền nào. QT-31

### Luôn đúng ở mọi use case

- Khóa truy cập (mật khẩu hoặc mã mà hệ thống ngoài cấp cho Finny) được mã hóa khi lưu, không ai xem lại được, không bao giờ hiện trong nhật ký, chi tiết lỗi, thông báo hay tệp xuất. QT-05

- Kết nối Lark và Email mỗi loại chỉ có một, luôn dùng chung cho mọi công ty, không ngừng dùng, không xóa được. QT-08 QT-39

- Phạm vi công ty: kết nối của một công ty chỉ trao đổi dữ liệu của công ty đó; người dùng chỉ thấy kết nối, lượt đồng bộ, thông báo của công ty mình được truy cập và các mục dùng chung. QT-03 QT-31

- Công ty ngừng hoạt động: kết nối riêng của nó chỉ xem được; lượt theo lịch bị bỏ qua. Thông báo của công ty đó vẫn được gửi. QT-42

- Ghi nhật ký mọi thao tác trên kết nối và liên kết mã bằng tay, kèm giá trị trước và sau, trừ giá trị khóa. QT-30

- Không sửa, không xóa lịch sử: lượt đồng bộ đã kết thúc và thông báo đã ghi đều không ai sửa, không ai xóa. QT-13 QT-29

- Không có số tiền trong tin Lark hay email; muốn xem số thì mở đường dẫn vào Finny và phải có quyền xem. QT-22 QT-23

- Sáu nhóm thông báo cố định quyết định kênh gửi; Finny không có chuông hay hộp thư thông báo trong ứng dụng. QT-43 QT-20

- Thông báo kiểm soát gửi Tổng giám đốc qua cả Lark và email, không ai tắt được, không ai gỡ được người nhận. QT-35
