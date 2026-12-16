# FIN-02 UC 4.5 Gắn tài khoản vào chỉ tiêu báo cáo

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Gắn tài khoản vào chỉ tiêu báo cáo

| Mục | Nội dung |
| --- | --- |
| Tên use case | Gắn tài khoản vào chỉ tiêu báo cáo |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần gắn tài khoản vào từng chỉ tiêu của B01, B02, B03. Mục đích: báo cáo tài chính lấy đúng số liệu từ sổ kế toán. |
| Tác nhân | Người có **quyền** Tạo: thêm **dòng gắn tài khoản**. Người có quyền Sửa: sửa dòng. Người có quyền Xóa: xóa dòng. |
| Mô tả ngắn | Người dùng xem các chỉ tiêu của **mẫu báo cáo** B01, B02, B03. Với mỗi chỉ tiêu, người dùng khai báo lấy số từ **tài khoản** nào, theo cách nào. **Báo cáo tài chính** (FIN-14 FIN_Bao cao tai chinh va hop nhat) dùng khai báo này để lấy số liệu. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Mẫu báo cáo B01, B02, B03 đã **nạp sẵn** (QT-24). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02, chọn menu "Danh mục › Chỉ tiêu báo cáo". Nút thêm, sửa, xóa dòng chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-04, QT-24 đến QT-26, QT-62, QT-85, QT-91 |
| Kết quả | Chỉ tiêu có danh sách **dòng gắn tài khoản** đúng quy tắc. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Người dùng chọn mẫu báo cáo: B01 **Báo cáo tình hình tài chính**, B02 **Báo cáo kết quả hoạt động kinh doanh**, B03 **Báo cáo lưu chuyển tiền tệ**. Cả ba mẫu theo **Thông tư 99**; Finny không lập mẫu theo Thông tư 133 (FIN-14).
2. Hệ thống hiện cây chỉ tiêu theo thứ tự hiển thị. Mỗi chỉ tiêu có:
   - mã số, tên;
   - đánh dấu dòng tổng;
   - công thức cộng trừ từ các chỉ tiêu khác, ví dụ 110+120+130;
   - đánh dấu **ghi âm** (số trong ngoặc đơn);
   - số dòng tài khoản đã gắn.
   Người dùng tìm theo mã số, tên chỉ tiêu, không phân biệt dấu; hệ thống giữ các chỉ tiêu cấp trên như 4.1 bước 3. Người dùng lọc theo: chỉ tiêu chưa có dòng gắn, dòng tổng, ghi âm; mặc định hiện tất cả.
3. Người dùng bấm vào một chỉ tiêu. Hệ thống hiện các dòng gắn tài khoản của chỉ tiêu. Chỉ tiêu chưa có dòng gắn thì hiện "Chỉ tiêu 134 chưa có dòng gắn tài khoản. Bấm Thêm dòng để gắn"; người không có quyền Tạo chỉ thấy câu đầu. Hầu hết chỉ tiêu B01, B02 có sẵn dòng gắn, và dòng tổng có công thức, theo QT-24 c, d.
4. Người dùng bấm "Thêm dòng", nhập các trường theo Bảng 4.5, bấm "Lưu".
5. Hệ thống kiểm tra theo các bước 5a đến 5d, rồi lưu và ghi nhật ký. Thao tác được đưa vào báo cáo ngoại lệ của tháng (QT-85). Báo cáo tài chính đã lập giữ nguyên số đã lấy. Hệ thống hiện "Đã thêm dòng gắn tài khoản 131 vào chỉ tiêu 134 của B01". Hộp thoại đóng, màn hình ở lại danh sách dòng gắn của chỉ tiêu, cột số dòng tài khoản đã gắn cập nhật (QT-93 a).
6. Người dùng sửa hoặc xóa một dòng gắn tài khoản. Hệ thống kiểm tra như bước 5, ghi nhật ký và đưa vào báo cáo ngoại lệ. Xóa thì hệ thống hỏi "Xóa dòng gắn tài khoản 131 khỏi chỉ tiêu 134? Thao tác này không hoàn tác được". Xong thì hiện "Đã lưu dòng gắn tài khoản 131 của chỉ tiêu 134" hoặc "Đã xóa dòng gắn tài khoản 131 khỏi chỉ tiêu 134".

Quy tắc hiển thị:

- Thuộc tính của chỉ tiêu (mã số, tên, công thức, dòng tổng, ghi âm) là dữ liệu **nạp sẵn**, chỉ xem. Không có nút thêm, xóa chỉ tiêu (QT-24).
- Ô tài khoản ở bước 4 chỉ hiện **tài khoản dùng chung** (QT-04).
- Nút "Thêm dòng" ẩn ở dòng tổng có công thức nạp sẵn (QT-24 d) và ở chỉ tiêu B03 có dòng gắn nạp sẵn (QT-91 e); câu "Bấm Thêm dòng để gắn" chỉ hiện ở chỉ tiêu chưa có dòng gắn mà không phải dòng tổng, với người có quyền Tạo (KT-98).
- Với **tài khoản lưỡng tính**, ô **cách lấy số** ở bước 4 chỉ hiện các cách chi tiết theo **đối tác** hoặc từng đối tượng (QT-26).
- Ô Tài khoản đối ứng chỉ hiện ở B02, B03 khi cách lấy số là một cách phát sinh. Đổi sang cách lấy số khác thì hệ thống xóa ô này.
- Ở mẫu B03, các chỉ tiêu chi tiết và chỉ tiêu 61 có sẵn một dòng gắn "Theo chỉ tiêu lưu chuyển tiền trên dòng tiền". Dòng này không có nút sửa, xóa (QT-91 e). Phía trên bảng chỉ tiêu B03 có đường dẫn "Bảng nối chỉ tiêu lưu chuyển tiền" mở 4.19.

**Luồng ngoại lệ**

- 5a. Trùng dòng đã có: hệ thống không lưu, hiện "Dòng này đã có trong chỉ tiêu. Hãy sửa dòng đã có" (QT-25).
- 5b. Người dùng chọn **cách lấy số** không nằm trong danh sách được chọn của **tài khoản lưỡng tính** (QT-26 b, Bảng 4.5 trường 3): hệ thống không lưu (QT-26). Ví dụ: gửi thẳng dữ liệu không qua màn hình, chọn **Số dư thuần**, **Dư Nợ** hoặc **Dư Có** thường. Hệ thống hiện "Tài khoản 131 là tài khoản lưỡng tính. Hãy chọn cách lấy số chi tiết theo đối tác hoặc từng đối tượng".
- 5c. Thiếu trường bắt buộc: hệ thống không lưu, hiện "Chưa nhập Cách lấy số. Hãy nhập Cách lấy số".
- 5d. Có tài khoản đối ứng mà cách lấy số không phải phát sinh: hệ thống không lưu, hiện "Tài khoản đối ứng chỉ dùng với cách lấy số phát sinh. Hãy bỏ tài khoản đối ứng hoặc đổi cách lấy số".
- 6a. Người dùng xóa dòng gắn nạp sẵn của B01, B02: hệ thống không xóa, hiện "Dòng gắn nạp sẵn không xóa được. Hãy sửa dòng này nếu cần đổi cách lấy số" (QT-24 c).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận kinh doanh giữ vai trò Quản lý ở Hoàn Long, chỉ có quyền Xem ở FIN-02. | Mở chỉ tiêu 134 của B01. | Xem được các dòng gắn tài khoản. Không có nút "Thêm dòng", sửa, xóa. |
| 2 | Dữ liệu nạp sẵn. Mindra có bút toán tháng 01/2027: thu tiền khách 110.000.000 đ, trả nhà cung cấp 45.000.000 đ. | Mở B03, chỉ tiêu 01, 02; sau đó tìm cách sửa, xóa dòng gắn. | Mỗi chỉ tiêu có một dòng gắn "Theo chỉ tiêu lưu chuyển tiền trên dòng tiền", không có nút sửa, xóa. FIN-14 tính chỉ tiêu 01 là 110.000.000, chỉ tiêu 02 là (45.000.000) (QT-91). |
| 3 | Dữ liệu nạp sẵn. | Mở B02 chỉ tiêu 01 và 10, B01 chỉ tiêu 122. | Chỉ tiêu 01 có dòng 511, cách lấy số Phát sinh Có không kể kết chuyển, dấu Cộng. Chỉ tiêu 10 là dòng tổng, công thức 01 − 02. Chỉ tiêu 122 có đánh dấu Ghi âm (QT-24). |

**Bảng 4.5 Dữ liệu dòng gắn tài khoản của chỉ tiêu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Chỉ tiêu | Cố định theo chỉ tiêu đang mở | Chữ, chỉ xem | Có | B01, mã số 134 Phải thu theo tiến độ hợp đồng xây dựng |
| 2 | Tài khoản | Chọn trong tài khoản dùng chung | Ô chọn tài khoản | Có | 131 |
| 3 | Cách lấy số | Tài khoản lưỡng tính chỉ chọn được các cách ở QT-26 b; các cách còn lại bị chặn (QT-26 c). Danh sách đủ có 18 cách:<br>- **Dư Nợ**<br>- **Dư Có**<br>- Số dư thuần<br>- Phát sinh Nợ<br>- Phát sinh Có<br>- Tổng dư Nợ chi tiết theo **đối tác**<br>- Tổng dư Có chi tiết theo đối tác<br>- Tổng dư Nợ chi tiết từng đối tượng (đối tác và nhân viên)<br>- Tổng dư Có chi tiết từng đối tượng<br>- Tổng dư Nợ từng **tài khoản chi tiết**<br>- Tổng dư Có từng tài khoản chi tiết<br>- Theo chỉ tiêu lưu chuyển tiền trên dòng tiền: chỉ dùng cho B03, nạp sẵn (QT-91 b)<br>- Dư Nợ đầu kỳ<br>- Dư Có đầu kỳ<br>- Tổng dư Nợ đầu kỳ chi tiết theo đối tác<br>- Tổng dư Có đầu kỳ chi tiết theo đối tác<br>- Phát sinh Nợ không kể kết chuyển<br>- Phát sinh Có không kể kết chuyển<br>"Không kể kết chuyển" là bỏ bút toán kết chuyển cuối kỳ và bút toán phân bổ giữa các tài khoản con của cùng tài khoản. Cách này ra số cả khi kỳ chưa kết chuyển (FIN-14 QT-03, từ Release 4). Ví dụ: 511 phát sinh Có 120.000.000 đ trong tháng, kết chuyển sang 911 cuối tháng 120.000.000 đ; chỉ tiêu 01 vẫn là 120.000.000 đ. | Ô chọn | Có | Tổng dư Nợ chi tiết theo đối tác |
| 4 | **Tài khoản đối ứng** | Dùng cho B02, B03 khi chỉ lấy **số phát sinh** đối ứng với một tài khoản. Chỉ hiện khi cách lấy số là một cách phát sinh. Đổi sang cách khác thì hệ thống xóa ô này (5d). | Ô chọn tài khoản | Không | 911 |
| 5 | Dấu | Cộng hoặc Trừ khi tổng hợp vào chỉ tiêu | Ô chọn | Có | Cộng |
| 6 | **Kỳ hạn** | Ngắn hạn: còn lại từ 12 tháng trở xuống. Dài hạn: trên 12 tháng. Tương đương tiền: tiền gửi có kỳ hạn gốc không quá 3 tháng. Hoặc Không tách. Dùng cho 131, 1281, 1283, 1388, 242, 244, 331, 3387, 3388, 341, 344. <br>Nguồn ngày đến hạn: <br>- 3387: theo lịch phân bổ còn lại. 242: theo lịch phân bổ của FIN-11 FIN_Tai san va cong cu dung cu (từ Release 3); trước đó tính là ngắn hạn. <br>- 131, 331: theo ô Hạn thanh toán trên dòng bút toán (FIN-13 Bảng 4.2b, FIN-03 QT-09). 1388, 244, 3388 cũng theo ô này; ô hiện ở dòng ghi vào các tài khoản đó và người lập nhập tay (FIN-13 Bảng 4.2b). Dòng để trống ô này tính là ngắn hạn. <br>- 341, 1283: tách theo lịch trả nợ của khoản vay Đang hiệu lực, gồm ngày tới hạn và gốc từng kỳ (FIN-10 QT-23 a). Phần gốc tới hạn trong 12 tháng tới vào ngắn hạn, phần còn lại vào dài hạn. Việc này chạy từ Release 1. Ở Release 0 các dòng này chưa có lịch trả nợ nên xếp ngắn hạn, kèm cảnh báo như dòng cuối ô. <br>- 344: chưa có nguồn ngày đáo hạn ở Release 0 (không phân hệ nào có ô này), nên xếp ngắn hạn kèm cảnh báo như dòng thiếu ngày đến hạn bên dưới. <br>- 1281: kỳ hạn gốc không quá 3 tháng vào Tương đương tiền. Phần còn lại tách theo ngày đáo hạn ở danh sách tiền gửi có kỳ hạn (FIN-10 QT-32, từ Release 1). <br>- tài khoản khác chỉ được chọn Không tách. <br>Dòng thiếu ngày đến hạn xếp vào ngắn hạn. Báo cáo hiện cảnh báo "Có 3 khoản chưa có ngày đến hạn, đã xếp vào ngắn hạn". Một số dư không vào cả hai dòng ngắn hạn và dài hạn. Ví dụ: khoản vay 600.000.000 đ có 300.000.000 đ gốc tới hạn ngày 30/06/2028; B01 tại 31/12/2027 ghi 300.000.000 đ ngắn hạn và 300.000.000 đ dài hạn. | Ô chọn | Có | Ngắn hạn |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng**

```mermaid
flowchart TD
S([Chọn mẫu B01, B02 hoặc B03]) --> A["Hiện cây chỉ tiêu nạp sẵn, chỉ xem: mã số, tên, dòng tổng,<br/>công thức, ghi âm, số dòng tài khoản đã gắn. Tìm, lọc như 4.1<br/>QT-24"]:::s
A --> B["Bấm một chỉ tiêu, hiện các dòng gắn tài khoản"]:::u
B --> B3{"Chỉ tiêu chi tiết<br/>hoặc chỉ tiêu 61 của B03?<br/>QT-91"}
B3 -->|Có| B4["Có sẵn dòng Theo chỉ tiêu lưu chuyển tiền<br/>trên dòng tiền, không sửa, không xóa.<br/>Đường dẫn Bảng nối chỉ tiêu lưu chuyển tiền mở 4.19<br/>QT-91"]:::s --> E0([Kết thúc]):::e
B3 -->|Không| C["Bấm Thêm dòng, hoặc sửa, xóa một dòng, bấm Lưu.<br/>Ô tài khoản chỉ có tài khoản dùng chung. Tài khoản lưỡng tính<br/>chỉ có cách lấy số chi tiết theo đối tác hoặc từng đối tượng<br/>QT-04, QT-26"]:::u
C --> C1{"Xóa dòng gắn nạp sẵn<br/>của B01, B02?<br/>QT-24"}
C1 -->|Có| X5["Không xóa.<br/>Ngoại lệ 6a"]:::x
C1 -->|Không| D{"Thiếu trường<br/>bắt buộc?"}
D -->|Có| X1["Không lưu.<br/>Ngoại lệ 5c"]:::x
D -->|Không| F{"Trùng dòng đã có: cùng tài khoản,<br/>cách lấy số, tài khoản đối ứng, kỳ hạn?<br/>QT-25"}
F -->|Có| X2["Không lưu.<br/>Ngoại lệ 5a"]:::x
F -->|Không| G{"Tài khoản lưỡng tính mà chọn cách lấy số<br/>ngoài danh sách được chọn?<br/>QT-26"}
G -->|Có| X3["Không lưu.<br/>Ngoại lệ 5b"]:::x
G -->|Không| G2{"Có tài khoản đối ứng mà cách lấy số<br/>không phải phát sinh?"}
G2 -->|Có| X4["Không lưu.<br/>Ngoại lệ 5d"]:::x
G2 -->|Không| H["Lưu hoặc xóa sau khi hỏi xác nhận, ghi nhật ký,<br/>đưa vào báo cáo ngoại lệ tháng. Báo cáo tài chính đã lập<br/>giữ nguyên số đã lấy. Hiện câu báo, ở lại danh sách dòng gắn<br/>QT-62, QT-85, QT-93"]:::s --> E1([Kết thúc]):::e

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
