# FIN-13 Bút toán và sổ cái: hệ thống tự làm

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### Hệ thống tự làm

Những việc không ai bấm, hệ thống tự chạy theo lịch hoặc tự chạy kèm một thao tác ở phân hệ khác, giờ Việt Nam. Việc chạy theo lịch bị lỡ (ví dụ máy dừng) thì chạy bù ngay khi chạy lại được, mỗi công ty một lượt.

##### Mỗi đêm 23:00: so mã kiểm tra

Mã kiểm tra bút toán là chuỗi 64 ký tự tính từ mọi thông tin của bút toán và các dòng, giống "dấu vân tay": chỉ cần đổi một con số là chuỗi đổi. Mã kiểm tra sổ của kỳ là dấu vân tay của cả kỳ, tính lúc khóa kỳ. Việc kiểm này bắt trường hợp sổ bị sửa ngoài Finny, ví dụ sửa thẳng trong cơ sở dữ liệu, hoặc một bút toán bị rút khỏi sổ làm hở dãy số bút toán.

```mermaid
%%{init: {"theme":"neutral","themeVariables":{"fontSize":"16px","lineColor":"#3d4a5c","edgeLabelBackground":"#ffffff"},"flowchart":{"useMaxWidth":false,"nodeSpacing":34,"rankSpacing":44,"curve":"basis"}}}%%
flowchart TD
S([Mỗi đêm 23:00, từng công ty]) --> A["Tính lại mã kiểm tra của mọi bút toán<br/>Đã ghi sổ và Đã bị đảo, so với mã đang lưu<br/>QT-31"]:::s
A --> B["Tính lại mã kiểm tra sổ của mọi kỳ đã khóa,<br/>so với mã lưu trên kỳ<br/>QT-31"]:::s
B --> C["Kiểm số bút toán của từng năm<br/>không bị hở<br/>QT-08, QT-31"]:::s
C --> D{"Lệch mã<br/>hoặc hở số?"}
D -->|Không| E1([Kết thúc]):::e
D -->|Có| F["Gửi thông báo kiểm soát cho Tổng giám đốc<br/>kèm số bút toán, kỳ bị lệch<br/>QT-31, QT-71"]:::t
F --> G["Gửi quản trị viên tin Lark để kiểm tra truy cập<br/>cơ sở dữ liệu: chỉ nêu công ty và kỳ,<br/>không số bút toán, không số liệu<br/>QT-31, QT-71"]:::t
G --> H["Mở một sự cố sửa dữ liệu. Khi còn mở:<br/>công ty không khóa kỳ, không tính lại số dư từ sổ,<br/>tới khi xong thủ tục ở FIN-21<br/>QT-31, QT-76"]:::s --> E2([Kết thúc]):::e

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

- Mã kiểm tra bút toán không gồm trạng thái và dấu vết người sửa cuối, thời điểm sửa cuối. Vì vậy đảo một bút toán (chỉ đổi trạng thái gốc sang Đã bị đảo) không làm lệch mã của gốc, cũng không làm lệch mã kiểm tra sổ của kỳ đã khóa chứa gốc. QT-31

- Bút toán Đã hủy vẫn góp vào mã kiểm tra sổ bằng số bút toán kèm dấu đã hủy, nên một bút toán bị chuyển sang Đã hủy ngoài thủ tục cũng làm đổi mã. Bút toán nháp chưa có số không tính. QT-31

- Người dùng không nhập, không sửa mọi mã kiểm tra. QT-31

##### Mỗi đêm 23:00: đối soát số dư

Hệ thống tính lại số dư từ các dòng bút toán trên sổ rồi so với số dư đang lưu, mỗi công ty một lượt. Việc này đã có use case riêng: xem use case 4.13 "Đối soát số dư hằng đêm và xử lý chênh lệch". QT-55

##### Khi một kỳ được khóa hoặc mở lại ở FIN-02

- Khóa kỳ: hệ thống tính mã nối mọi bút toán đã có số của kỳ, theo thứ tự số bút toán, cùng với mã kiểm tra sổ của kỳ liền trước, thành mã kiểm tra sổ của kỳ và lưu trên kỳ. Mã này cũng chép vào dòng lịch sử khóa kỳ và gửi Tổng giám đốc trong thông báo kiểm soát. QT-31

- Mở lại kỳ: mã kiểm tra sổ trên kỳ bị xóa, giá trị cũ còn ở lịch sử khóa kỳ. Khóa lại mà ra mã khác lần trước nghĩa là sổ của kỳ đã đổi giữa hai lần khóa. QT-31

- Đóng dãy số chứng từ: khóa kỳ cuối của một chu kỳ đánh số (kỳ 12 với dãy đánh lại theo năm, từng kỳ với dãy đánh lại theo tháng) thì hệ thống đóng dãy số của chu kỳ đó: ghi lại số cuối, không cấp số nữa. Mở lại kỳ thì dãy mở lại. Dãy không đánh lại thì không đóng. Ví dụ dãy Phiếu kế toán năm 2027 đánh lại theo năm đóng khi khóa kỳ 12/2027. QT-10

- Đối soát chạy trước khi khóa: ngay lúc bấm khóa kỳ, hệ thống chạy một lượt đối soát loại Khóa kỳ (use case 4.13). Điều kiện khóa dựa trên dữ liệu FIN-13 FIN_But toan va so cai: hết bút toán Nháp trong kỳ, hết bút toán đã bỏ ghi chưa xử lý, lượt đối soát đó Xong và không có dòng lệch, kỳ đầu tiên thì đợt số dư đầu kỳ đã xác nhận. QT-67

##### Đầu mỗi tháng: mục Sổ của báo cáo ngoại lệ

Báo cáo ngoại lệ hằng tháng do FIN-21 FIN_Nhat ky va kiem toan lập vào ngày đầu tháng sau cho từng công ty, để Tổng giám đốc rà các việc bất thường và bấm xác nhận đã xem. FIN-13 FIN_But toan va so cai cung cấp mục Sổ. Ví dụ báo cáo tháng 01/2027 của Mindra có dòng "Bỏ ghi sổ: BT-2027-00003, 18/01/2027, lý do Nhập sai số tiền ủy nhiệm chi".

- Mục Sổ gồm: mở lại đợt số dư đầu kỳ; bỏ ghi sổ; hủy; bút toán đảo hoặc điều chỉnh chênh lệch do người lập; bút toán lập tay vào tài khoản nhạy cảm; bút toán ghi lùi ngày quá ngưỡng; bút toán ghi sổ với số chứng từ tự gõ; dòng chênh lệch đối soát, lần đánh dấu tay và lần tính lại số dư từ sổ; dãy số chứng từ đã đóng kèm số cuối. Sự kiện tính theo thời điểm thao tác, không theo ngày hạch toán. QT-71 QT-10 QT-68 QT-69

### Luôn đúng ở mọi use case

- Bốn trạng thái bút toán: Nháp, Đã ghi sổ, Đã bị đảo, Đã hủy. Sổ, số dư và báo cáo chỉ lấy Đã ghi sổ và Đã bị đảo. QT-06

- Loại bút toán do hệ thống ghi: Thông thường, Số dư đầu kỳ, Điều chỉnh chênh lệch, Đảo; Kết chuyển và Hệ thống tự sinh có từ release sau. QT-07

- Số dư do hệ thống tính. Người dùng không nhập, không sửa, không xóa số dư; muốn đổi số dư phải ghi bút toán. QT-36

- Cách lưu số dư: theo công ty, kỳ, tài khoản, loại tiền; gồm số dư đầu kỳ, số phát sinh trong kỳ, số dư cuối kỳ, mỗi số có bên Nợ, bên Có và số nguyên tệ. Chỉ tài khoản chi tiết nhất có số dư riêng; tài khoản cấp trên là tổng tài khoản con; riêng 4111 có số dư riêng. Số dư theo đối tượng lưu thêm đối tác hoặc nhân viên, và tổng của các đối tượng bằng số dư của tài khoản. QT-34 QT-35

- Gộp đối tác (FIN-03 FIN_Danh ba doi tac) không sửa dòng bút toán đã ghi sổ; trên sổ chi tiết và số dư theo đối tượng, số của đối tác bị gộp cộng về đối tác giữ lại. QT-37

- Trọn vẹn: ghi sổ, đảo, điều chỉnh chênh lệch, bỏ ghi sổ, mở lại đợt, tính lại số dư là một giao dịch; lỗi giữa chừng thì không thay đổi nào được lưu. QT-32

- Quyền xem: chỉ thấy bút toán, sổ, số dư của công ty có quyền Xem trên FIN-13. Người giữ vai trò Quản trị ở bất kỳ công ty nào không dùng được ô nào trên FIN-13 FIN_But toan va so cai; tin gửi quản trị viên không có số liệu kế toán. QT-59

- Tám ô quyền của FIN-13: Xem; Tạo; Sửa; Xóa; Ghi sổ (ghi sổ, đảo, điều chỉnh chênh lệch, gửi đợt số dư đầu kỳ); Bỏ ghi sổ (bỏ ghi sổ, hủy); Mở lại (đợt số dư đầu kỳ); Xác nhận chênh lệch. Ghi sổ, Bỏ ghi sổ chỉ bật được cho vai trò Kế toán và Kế toán trưởng. Thiếu quyền thì không thấy nút. Tổng giám đốc xác nhận và nhận thông báo theo vai trò, không theo ô quyền. QT-61

- Nhật ký: mọi thao tác lập, sửa, xóa nháp, ghi sổ, đảo, điều chỉnh chênh lệch, bỏ ghi sổ, ghi sổ lại, hủy, xác nhận và mở lại số dư đầu kỳ, xử lý chênh lệch đều ghi nhật ký (FIN-21 FIN_Nhat ky va kiem toan) kèm giá trị trước và sau. QT-60

- Thông báo kiểm soát gửi Tổng giám đốc qua Lark và email, nêu ai làm, lúc nào, công ty, bút toán hoặc đợt, lý do, kèm đường dẫn; không nêu số tiền. QT-71

- Giờ và định dạng: giờ Việt Nam (UTC+7); ngày dd/mm/yyyy; số dùng dấu chấm nghìn, dấu phẩy thập phân, ví dụ 25.400.000 và 1.000,00; số tiền VND làm tròn tới đồng, nguyên tệ hai chữ số thập phân, tỷ giá tối đa sáu chữ số thập phân.
