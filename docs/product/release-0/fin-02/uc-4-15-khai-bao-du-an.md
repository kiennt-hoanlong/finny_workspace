# FIN-02 UC 4.15 Khai báo dự án

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.15 Khai báo dự án

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo dự án |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo dự án của từng công ty và hạng mục con trong từng dự án. Mục đích: gắn chi phí, doanh thu theo dự án trên bút toán, và biết chi phí của dự án nằm ở hạng mục con nào. |
| Tác nhân | Người có **quyền** Tạo: thêm.<br>Người có quyền Sửa: sửa.<br>Người có quyền Xóa: đóng **dự án**, ngừng dùng, dùng lại, xóa. |
| Mô tả ngắn | Người dùng khai báo **danh mục** **dự án** của từng công ty. Dự án dùng để gắn chi phí và doanh thu theo dự án trên **dòng bút toán**. Công trình cũng khai báo như dự án. Trong mỗi dự án, người dùng khai thêm hạng mục con, tầng ba của hạng mục chi phí (QT-38). |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Dự án". Các nút "Thêm dự án", "Thêm hạng mục con", "Sửa", "Đóng dự án", "Ngừng dùng", "Dùng lại", "Xóa" chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-02, QT-38, QT-39, QT-40, QT-57, QT-58, QT-62 |
| Kết quả | Dự án ở trạng thái Đang thực hiện, chọn được trên **chứng từ** của công ty đó. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện danh sách dự án của công ty đang chọn: mã, tên, khách hàng, người quản lý, ngày bắt đầu, ngày kết thúc, trạng thái. Danh sách sắp theo ngày bắt đầu, mới nhất ở trên. Người dùng lọc theo trạng thái, khách hàng; mặc định Đang thực hiện. Người dùng tìm theo mã, tên, không phân biệt dấu. Không có dòng khớp thì hiện "Không tìm thấy dự án phù hợp". Công ty chưa có dự án nào thì hiện "Hoàn Long chưa có dự án. Bấm Thêm dự án để khai báo".
2. Người có quyền Tạo bấm "Thêm dự án", nhập các trường theo Bảng 4.15, rồi bấm "Lưu". Ô khách hàng chỉ hiện **đối tác** Đang dùng có đánh dấu là khách hàng (FIN-03 FIN_Danh ba doi tac).
3. Hệ thống kiểm tra (các bước 3a đến 3d). Hệ thống lưu dự án với trạng thái Đang thực hiện, rồi ghi nhật ký. Màn hình hiện "Đã thêm dự án DA-2027-01"; biểu mẫu đóng, dòng mới được chọn sẵn (QT-93 a).
4. Khi dự án kết thúc, người có quyền Xóa bấm "Đóng dự án". Hệ thống hỏi xác nhận, chuyển sang Đã đóng và ghi nhật ký. Dự án Đã đóng không chọn được trên chứng từ mới. Chứng từ cũ giữ nguyên. Muốn ghi thêm chi phí, người có quyền Xóa bấm "Dùng lại" để đưa dự án về Đang thực hiện, có ghi nhật ký (như dùng lại ở QT-63 a). Hộp xác nhận: "Đóng dự án DA-2027-01? Chứng từ mới không chọn được dự án này". Xong thì hiện "Đã đóng dự án DA-2027-01". Người có quyền Xóa bấm "Dùng lại" trên dự án Đã đóng thì dự án về Đang thực hiện, hiện "Đã dùng lại dự án DA-2027-01".
5. Người có quyền Xóa bấm "Xóa" trên dự án chưa được dùng. Hệ thống xóa và ghi nhật ký. Hộp xác nhận theo QT-93 d. Xong thì hiện "Đã xóa dự án DA-2027-01".

**Luồng sửa**

1. Người có quyền Sửa bấm "Sửa" trên một dự án. Mã dự án khóa khi dự án đã có bút toán.
2. Người dùng sửa tên, khách hàng, ngày bắt đầu, ngày kết thúc, người quản lý, rồi bấm "Lưu". Ô trạng thái chỉ xem.
3. Hệ thống kiểm tra như bước 3 của luồng chính, lưu và ghi nhật ký giá trị trước, sau. Màn hình hiện "Đã lưu dự án DA-2027-01".

**Luồng khai hạng mục con**

1. Người có quyền Tạo mở một dự án Đang thực hiện, bấm "Thêm hạng mục con". Hệ thống hiện biểu mẫu theo Bảng 4.15b. Người dùng nhập mã, tên rồi bấm "Lưu". Hệ thống kiểm tra (các bước 1a đến 1d), lưu hạng mục con ở trạng thái Đang dùng và ghi nhật ký. Màn hình hiện "Đã thêm hạng mục con Thiết kế giao diện vào dự án DA-2027-01"; biểu mẫu đóng, dòng mới được chọn sẵn (QT-93 a).
2. Người có quyền Sửa bấm "Sửa" trên hạng mục con, đổi tên rồi bấm "Lưu". Mã khóa khi hạng mục con đã được dùng. Hệ thống kiểm tra như bước 1, ghi nhật ký giá trị trước, sau và hiện "Đã lưu hạng mục con Thiết kế giao diện".
3. Người có quyền Xóa bấm "Ngừng dùng" ở hạng mục con đã được dùng, hoặc "Xóa" ở hạng mục con chưa được dùng. Hộp xác nhận theo QT-93 d. Xong thì hiện "Đã ngừng dùng hạng mục con Thiết kế giao diện" hoặc "Đã xóa hạng mục con Thiết kế giao diện".
4. Người có quyền Xóa bấm "Dùng lại" ở hạng mục con Ngừng dùng của dự án Đang thực hiện. Hệ thống chuyển về Đang dùng, ghi nhật ký và hiện "Đã dùng lại hạng mục con Thiết kế giao diện". Dự án Đã đóng thì không có nút này (ngoại lệ Hạng mục con, bước 1c).

**Luồng ngoại lệ**

- 3a. Mã đã có ở công ty này: hệ thống không lưu, hiện "Mã dự án đã tồn tại ở công ty này. Hãy nhập mã khác" (QT-57). Hai công ty được dùng cùng một mã dự án.
- 3b. Ngày kết thúc trước ngày bắt đầu: hệ thống không lưu, hiện "Ngày kết thúc phải sau ngày bắt đầu. Hãy sửa ngày kết thúc".
- 3c. Thiếu mã hoặc tên: hệ thống không lưu, hiện câu báo nêu đúng trường còn thiếu, ví dụ khi thiếu mã thì hiện "Chưa nhập Mã dự án. Hãy nhập Mã dự án".
- 3d. Dự án không có khách hàng là dự án nội bộ: hệ thống vẫn lưu. Dự án nội bộ không chọn được ở ô Dự án trên chứng từ, vì hạng mục "Chi phí cho dự án" chỉ dùng với dự án có khách hàng. Khi vi phạm, hệ thống hiện "Hạng mục Chi phí cho dự án chỉ dùng cho dự án có khách hàng. Hãy chọn dự án có khách hàng hoặc đổi hạng mục" (QT-40 b).
- Hạng mục con, bước 1a. Mã hạng mục con đã có trong dự án này: hệ thống không lưu, hiện "Mã hạng mục con đã tồn tại trong dự án DA-2027-01. Hãy nhập mã khác" (QT-57 c).
- Hạng mục con, bước 1b. Tên trùng hoặc gần trùng hạng mục con đã có trong cùng dự án: hệ thống không lưu, hiện "Đã có hạng mục con Thiết kế giao diện trong dự án DA-2027-01. Hãy dùng lại hạng mục con này" (QT-38 c).
- Hạng mục con, bước 1c. Dự án đã đóng: không có nút "Thêm hạng mục con". Gọi thẳng chức năng thì hệ thống từ chối, hiện "Dự án DA-2027-01 đã đóng nên không thêm hạng mục con được. Hãy dùng lại dự án" (QT-58 c).
- Hạng mục con, bước 1d. Dự án nội bộ: không có nút "Thêm hạng mục con". Gọi thẳng chức năng thì hệ thống từ chối, hiện "Dự án DA-2027-02 là dự án nội bộ nên không thêm hạng mục con được. Hãy gắn khách hàng cho dự án trước" (QT-40 b).
- 5a. Dự án đã được dùng: hệ thống không xóa, hiện "Dự án đã được dùng nên không xóa được. Hãy chuyển dự án sang Đã đóng" (QT-58).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Mindra có dự án DA-2027-01. | Lập bút toán ở Hoàn Long. | Không chọn được dự án này trên dòng bút toán (QT-57). Kiểm cùng FIN-13 FIN_But toan va so cai. |
| 2 | Dự án DA-2027-01 đã đóng ngày 30/06/2027. Tháng 08/2027 có hóa đơn chi phí về muộn. | Người có quyền Xóa bấm "Dùng lại", rồi lập bút toán ghi 154 cho dự án. | Dự án về Đang thực hiện, chọn được trên bút toán. Nhật ký có dòng dùng lại. |
| 3 | Người quản lý dự án DA-2027-01 nghỉ việc ngày 30/06/2027. | Kế toán trưởng sửa tên dự án, bấm Lưu. | Lưu được. Ô người quản lý vẫn hiện tên người cũ kèm nhãn "Đã nghỉ". |
| 4 | Dự án DA-2027-01 có hạng mục con Thiết kế giao diện. Dự án DA-2027-03 chưa có hạng mục con. | Lập phiếu chi: chọn hạng mục Chi phí cho dự án, dự án DA-2027-03. | Chỉ ô Hạng mục con của DA-2027-03 trống; không chọn được Thiết kế giao diện (QT-57 c). Kiểm cùng FIN-05. |
| 5 | Phiếu chi chọn hạng mục VP-THUE (không phải Chi phí cho dự án). | Mở phiếu chi. | Không hiện ô Dự án và ô Hạng mục con (QT-40 c). Kiểm cùng FIN-05. |

**Bảng 4.15b Dữ liệu nhập của hạng mục con**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Dự án | Cố định theo dự án đang mở | Chữ, chỉ xem | Có | DA-2027-01 |
| 2 | Hạng mục | Cố định là Chi phí cho dự án (QT-38 d) | Chữ, chỉ xem | Có | CP-DUAN Chi phí cho dự án |
| 3 | Mã hạng mục con | Duy nhất trong dự án (QT-57 c). Mã khóa khi hạng mục con đã được dùng | Chữ, tối đa 30 ký tự | Có | GD |
| 4 | Tên hạng mục con | Không trùng hoặc gần trùng tên hạng mục con khác của dự án (QT-38 c) | Chữ, tối đa 255 ký tự | Có | Thiết kế giao diện |
| 5 | Tính chất chi phí, tài khoản chi phí gợi ý, hồ sơ bắt buộc, được trừ | Kế thừa của Chi phí cho dự án, chỉ xem (QT-39 d) | Chỉ xem | Không | Trực tiếp dịch vụ |

**Bảng 4.15 Dữ liệu nhập của dự án**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo công ty đang chọn | Chữ, chỉ xem | Có | Mindra |
| 2 | Mã dự án | Duy nhất trong công ty (QT-57) | Chữ, tối đa 30 ký tự | Có | DA-2027-01 |
| 3 | Tên dự án | | Chữ, tối đa 255 ký tự | Có | Xây dựng cổng thông tin khách hàng An Phát |
| 4 | Khách hàng | Chọn từ danh bạ đối tác. Để trống là dự án nội bộ | Ô chọn đối tác | Không | Công ty CP An Phát |
| 5 | Người quản lý dự án | Ô chỉ cho chọn người dùng đang hoạt động tại công ty. Người đã chọn mà bị khóa hoặc nghỉ việc vẫn hiện tên kèm nhãn "Đã nghỉ". Các ô khác vẫn lưu được | Ô chọn người dùng | Không | Trưởng bộ phận phát triển |
| 6 | Ngày bắt đầu | | Ngày, dd/mm/yyyy | Không | 04/01/2027 |
| 7 | Ngày kết thúc | | Ngày, dd/mm/yyyy | Không | 30/06/2027 |
| 8 | Trạng thái | Đang thực hiện, Đã đóng. Khi thêm, trạng thái luôn là Đang thực hiện. Trạng thái chỉ đổi bằng nút Đóng dự án và Dùng lại của người có quyền Xóa (bước 4, QT-58). Trong biểu mẫu Sửa ô này chỉ xem. | Chữ, chỉ xem | Có | Đang thực hiện |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm dự án**

```mermaid
flowchart TD
S([Người có quyền Tạo bấm Thêm dự án, hoặc người có quyền Sửa<br/>bấm Sửa: mã khóa khi dự án đã có bút toán, trạng thái chỉ xem]) --> A["Nhập mã, tên, khách hàng, người quản lý,<br/>ngày bắt đầu, ngày kết thúc, bấm Lưu.<br/>Ô khách hàng chỉ hiện đối tác Đang dùng là khách hàng"]:::u
A --> B{"Thiếu mã<br/>hoặc tên?"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ 3c"]:::x
B -->|Không| C{"Mã đã có<br/>ở công ty này?<br/>QT-57"}
C -->|Có| X2["Không lưu.<br/>Ngoại lệ 3a"]:::x
C -->|Không| D{"Ngày kết thúc trước<br/>ngày bắt đầu?"}
D -->|Có| X3["Không lưu.<br/>Ngoại lệ 3b"]:::x
D -->|Không| F["Lưu, thêm mới thì ở Đang thực hiện. Ghi nhật ký<br/>giá trị trước, sau. Hiện Đã thêm hoặc Đã lưu dự án,<br/>chọn sẵn dòng<br/>QT-58, QT-62, QT-93"]:::s
F --> G{"Có khách hàng?"}
G -->|Không| G1["Dự án nội bộ vẫn lưu: không chọn được ở ô Dự án<br/>trên chứng từ, không thêm được hạng mục con.<br/>Ngoại lệ 3d<br/>QT-40"]:::s --> E1([Kết thúc]):::e
G -->|Có| E2([Kết thúc]):::e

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

**Sơ đồ luồng: Đóng và xóa dự án**

```mermaid
flowchart TD
S([Người có quyền Xóa mở một dự án]) --> A{"Bấm nút nào?"}
A -->|Đóng dự án| B["Hỏi xác nhận, đổi sang Đã đóng, ghi nhật ký,<br/>hiện Đã đóng dự án. Không chọn được trên chứng từ mới,<br/>chứng từ cũ giữ nguyên<br/>QT-02, QT-62"]:::s --> E1([Kết thúc]):::e
A -->|Dùng lại| R["Dự án Đã đóng về Đang thực hiện,<br/>ghi nhật ký<br/>QT-58, QT-62"]:::s --> E3([Kết thúc]):::e
A -->|Xóa| C{"Dự án đã<br/>được dùng?<br/>QT-58"}
C -->|Có| X1["Không xóa, gợi ý chuyển Đã đóng.<br/>Ngoại lệ 5a"]:::x
C -->|Không| D["Hỏi xác nhận, xóa, ghi nhật ký,<br/>hiện Đã xóa dự án<br/>QT-62, QT-93"]:::s --> E2([Kết thúc]):::e
H([Người có quyền Tạo mở một dự án, bấm Thêm hạng mục con]) --> H0{"Dự án đã đóng<br/>hoặc là dự án nội bộ?<br/>QT-58, QT-40"}
H0 -->|Có| X2["Không có nút; gọi thẳng thì từ chối.<br/>Hạng mục con, bước 1c, 1d"]:::x
H0 -->|Không| H1["Nhập mã, tên theo Bảng 4.15b, bấm Lưu"]:::u
H1 --> H2{"Mã đã có trong dự án, hoặc tên<br/>trùng, gần trùng hạng mục con đã có?<br/>QT-57, QT-38"}
H2 -->|Có| X3["Không lưu.<br/>Hạng mục con, bước 1a, 1b"]:::x
H2 -->|Không| H3["Lưu Đang dùng, ghi nhật ký, hiện Đã thêm hạng mục con,<br/>chọn sẵn dòng. Sửa tên kiểm như trên; mã khóa khi đã dùng.<br/>Ngừng dùng khi đã dùng, xóa khi chưa dùng, đều hỏi xác nhận;<br/>Dùng lại chỉ khi dự án Đang thực hiện<br/>QT-62, QT-93"]:::s --> E4([Kết thúc]):::e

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
