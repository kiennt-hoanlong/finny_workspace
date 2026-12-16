# FIN-02 UC 4.11 Khai báo nghiệp vụ mẫu

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.11 Khai báo nghiệp vụ mẫu

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo nghiệp vụ mẫu |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần chỉnh và thêm nghiệp vụ mẫu. Mục đích: Finny gợi ý định khoản đúng cách doanh nghiệp đang hạch toán. |
| Tác nhân | Người có **quyền** Tạo: thêm. Người có quyền Sửa: sửa. Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng xem và chỉnh 56 **nghiệp vụ mẫu** **nạp sẵn**, thêm nghiệp vụ mẫu mới. Mỗi nghiệp vụ gồm các cặp **tài khoản** Nợ, Có và từ khóa. Hệ thống dùng chúng để gợi ý **định khoản** khi lập **bút toán** (FIN-13 FIN_But toan va so cai). |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Nghiệp vụ mẫu". Các nút "Thêm nghiệp vụ mẫu", "Sửa", "Ngừng dùng", "Dùng lại", "Xóa" chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-02, QT-04, QT-48, QT-49, QT-62, QT-90 |
| Kết quả | Nghiệp vụ mẫu ở trạng thái Đang dùng, có ít nhất một dòng định khoản. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện danh sách nghiệp vụ mẫu gồm: mã, tên, **loại chứng từ**, **hạng mục chi phí**, số dòng, nhãn "Nạp sẵn", trạng thái. Nghiệp vụ có dòng ghi vào tài khoản tiền hiện thêm chỉ tiêu lưu chuyển tiền dự kiến, lấy từ bảng nối (Bảng 4.11a dòng 9). Người dùng lọc theo loại chứng từ, hạng mục chi phí, trạng thái, nạp sẵn hay tự thêm. Danh sách sắp theo mã nghiệp vụ. Mặc định lọc Trạng thái Đang dùng, các lọc khác Tất cả. Người dùng tìm theo mã, tên, từ khóa, số hiệu tài khoản Nợ, Có, không phân biệt dấu. Không có dòng khớp thì hiện "Không tìm thấy nghiệp vụ mẫu phù hợp". Bấm mã thì mở chi tiết: phần chung Bảng 4.11a, các dòng định khoản, nút "Sửa", "Ngừng dùng", "Dùng lại", "Xóa" theo quyền.
2. Người có quyền Tạo bấm "Thêm nghiệp vụ mẫu", nhập phần chung theo Bảng 4.11a. Hệ thống điền sẵn mã kế tiếp, ví dụ NV057; người dùng sửa được.
3. Người dùng thêm các dòng định khoản theo Bảng 4.11b, bấm "Lưu". Ô tài khoản Nợ, tài khoản Có chỉ hiện **tài khoản dùng chung** Đang dùng (QT-04). Mỗi lần bấm "Thêm dòng", hệ thống tự đánh số thứ tự dòng kế tiếp.
4. Hệ thống kiểm tra theo các bước 4a đến 4e, lưu ở trạng thái Đang dùng và ghi nhật ký. Hệ thống hiện "Đã thêm nghiệp vụ mẫu NV057", biểu mẫu đóng, dòng vừa thêm được chọn sẵn (QT-93 a).
5. Người có quyền Sửa sửa một nghiệp vụ, kể cả nghiệp vụ nạp sẵn, cho đúng cách công ty đang **hạch toán**. Hệ thống kiểm tra như bước 4 và ghi nhật ký giá trị trước, sau khi sửa. Lưu xong hiện "Đã lưu nghiệp vụ mẫu NV057".

**Luồng ngừng dùng và xóa**

1. Người có quyền Xóa bấm "Ngừng dùng" trên một nghiệp vụ. Nghiệp vụ **Ngừng dùng** không còn được đưa vào gợi ý định khoản. Bấm "Dùng lại" thì nghiệp vụ trở về Đang dùng, không hỏi xác nhận. Hộp xác nhận theo QT-93 d chỉ khi ngừng dùng. Xong thì hiện "Đã ngừng dùng nghiệp vụ mẫu NV057" hoặc "Đã dùng lại nghiệp vụ mẫu NV057".
2. Người có quyền Xóa bấm "Xóa" trên nghiệp vụ tự thêm chưa có bút toán dùng. Hệ thống xóa và ghi nhật ký. Xong thì hiện "Đã xóa nghiệp vụ mẫu NV057".

**Luồng ngoại lệ**

- 4a. Mã đã tồn tại: hệ thống hiện "Mã nghiệp vụ mẫu đã tồn tại. Hãy nhập mã khác", không lưu (QT-48).
- 4b. Chưa có dòng nào: hệ thống hiện "Nghiệp vụ mẫu chưa có dòng định khoản. Hãy thêm ít nhất một dòng", không lưu (QT-49).
- 4c. Dòng thiếu tài khoản Nợ hoặc tài khoản Có: hệ thống hiện "Có dòng thiếu tài khoản Nợ hoặc tài khoản Có. Hãy chọn đủ hai tài khoản", không lưu (QT-49).
- 4d. Chưa nhập Tên nghiệp vụ: hệ thống hiện "Chưa nhập Tên nghiệp vụ. Hãy nhập Tên nghiệp vụ", không lưu.
- 4e. Người dùng sửa số thứ tự làm hai dòng trùng số: hệ thống hiện "Số thứ tự dòng 2 bị trùng. Hãy đổi số thứ tự", không lưu.
- Xóa, bước 2a. Nghiệp vụ nạp sẵn: hệ thống hiện "Nghiệp vụ nạp sẵn không xóa được. Hãy ngừng dùng nghiệp vụ này", không xóa (QT-48).
- Xóa, bước 2b. Nghiệp vụ tự thêm đã có bút toán dùng: hệ thống hiện "Nghiệp vụ mẫu đã được dùng nên không xóa được. Hãy ngừng dùng nghiệp vụ này", không xóa (QT-02).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.11a Dữ liệu phần chung của nghiệp vụ mẫu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã nghiệp vụ | Duy nhất (QT-48). Hệ thống điền sẵn mã kế tiếp dạng NVxxx, người dùng sửa được. | Chữ, tối đa 30 ký tự | Có | NV057 |
| 2 | Tên nghiệp vụ | | Chữ, tối đa 255 ký tự. Thiếu thì báo 4d. | Có | Trả tiền thuê văn phòng bằng chuyển khoản |
| 3 | Loại chứng từ | Chọn trong **danh mục** loại chứng từ | Ô chọn | Không | Ủy nhiệm chi |
| 4 | Hạng mục chi phí | Chọn trong hạng mục Đang dùng | Ô chọn | Không | VP-THUE Thuê văn phòng |
| 5 | Diễn giải | Mô tả nghiệp vụ | Chữ, nhiều dòng | Không | Thanh toán tiền thuê văn phòng hằng tháng |
| 6 | Từ khóa | Từ để khớp với diễn giải của bút toán khi gợi ý. | Chữ, nhiều dòng | Không | thuê văn phòng, tiền nhà |
| 7 | Sắc thuế | Từ Release 2. Chỉ có ở **nghiệp vụ mẫu nộp thuế**, tức nghiệp vụ chiều tiền ra dùng cho phiếu nộp thuế của FIN-12 FIN_Thue. Chọn trong danh sách sắc thuế của FIN-12 Bảng 3.8. Mỗi sắc thuế gốc chỉ một nghiệp vụ nộp thuế và một nghiệp vụ tiền chậm nộp Đang dùng. Chỉ hiện khi trường 10 được đánh dấu. | Ô chọn | Có, với nghiệp vụ mẫu nộp thuế, trừ nghiệp vụ trả lợi nhuận | Thuế thu nhập cá nhân |
| 8 | Tiểu mục | Từ Release 2. Chỉ hiện khi trường 10 được đánh dấu. Có một hoặc nhiều dòng, mỗi dòng một mã tiểu mục 4 chữ số. Với thuế thu nhập cá nhân, mỗi dòng ghi thêm loại thu nhập.<br>Loại thu nhập: tiền lương, tiền công; thu nhập khác; đầu tư vốn (FIN-12 Bảng 3.8).<br>Mã tiểu mục in trên giấy nộp tiền, theo mục lục ngân sách nhà nước. Kế toán trưởng đối chiếu với giấy nộp tiền trên cổng thuế trước lần nộp đầu tiên. | Bảng nhiều dòng: loại thu nhập, mã 4 chữ số | Có, với nghiệp vụ mẫu nộp thuế, trừ nghiệp vụ trả lợi nhuận | 1001 |
| 9 | Chỉ tiêu lưu chuyển tiền | Chỉ có ở nghiệp vụ mẫu có dòng ghi vào tài khoản tiền 111, 112, 113. Hệ thống tự lấy từ bảng nối theo QT-90 d, chỉ xem; nghiệp vụ có nhiều tài khoản đối ứng thì hiện mỗi chỉ tiêu một dòng. Muốn nghiệp vụ này vào chỉ tiêu khác thì thêm dòng nối có ô nghiệp vụ mẫu ở 4.19. | Chữ, chỉ xem | Không | 02 Tiền chi trả cho người cung cấp hàng hóa và dịch vụ |
| 10 | Nghiệp vụ mẫu nộp thuế | Từ Release 2. Đánh dấu thì nghiệp vụ dùng cho giấy nộp tiền ở FIN-12 và hiện trường 7, 8. | Ô đánh dấu, Có hoặc Không | Có | Không |

Từ Release 2, các nghiệp vụ mẫu nộp thuế nạp sẵn theo FIN-12 Bảng 3.8. Mỗi dòng sắc thuế một nghiệp vụ nộp thuế; tiền phạt tính là nghiệp vụ nộp thuế của sắc thuế phạt đó. Tiền chậm nộp mỗi sắc thuế gốc một nghiệp vụ. Thêm một nghiệp vụ trả lợi nhuận cho chủ sở hữu. Nghiệp vụ trả lợi nhuận không cần tiểu mục. Nghiệp vụ mẫu nộp thuế, trừ nghiệp vụ trả lợi nhuận, thiếu sắc thuế hoặc tiểu mục thì hiện "Nghiệp vụ mẫu nộp thuế cần sắc thuế và tiểu mục. Hãy nhập đủ", không lưu. Sắc thuế gốc đã có nghiệp vụ cùng loại (nộp thuế hoặc tiền chậm nộp) Đang dùng khác thì hiện "Thuế thu nhập cá nhân đã có nghiệp vụ mẫu nộp thuế NV061. Hãy ngừng dùng nghiệp vụ đó trước", không lưu.

**Bảng 4.11b Dữ liệu dòng định khoản của nghiệp vụ mẫu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Số thứ tự dòng | Không trùng trong một nghiệp vụ. Hệ thống tự đánh số khi thêm dòng; trùng số thì báo 4e. | Số nguyên | Có | 1 |
| 2 | Tài khoản Nợ | Chọn trong tài khoản dùng chung | Ô chọn tài khoản | Có | 6427 |
| 3 | Tài khoản Có | Chọn trong tài khoản dùng chung | Ô chọn tài khoản | Có | 1121 |
| 4 | Cách tính số tiền | Phần số tiền của **chứng từ** ghi vào dòng. Chọn một trong: Tiền hàng, Tiền thuế GTGT, Tổng tiền thanh toán, Vốn gốc, Phần lãi, Phần lỗ, Tự nhập. Để trống là Tự nhập. | Ô chọn | Không | Tiền hàng |
| 5 | Diễn giải dòng | | Chữ, nhiều dòng | Không | Tiền thuê chưa thuế |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm và sửa nghiệp vụ mẫu**

```mermaid
flowchart TD
S([Người có quyền Tạo bấm Thêm nghiệp vụ mẫu,<br/>hoặc người có quyền Sửa mở một nghiệp vụ, kể cả nạp sẵn]) --> A["Nhập phần chung theo Bảng 4.11a, mã kế tiếp điền sẵn,<br/>và các dòng định khoản theo Bảng 4.11b, bấm Lưu"]:::u
A --> A1["Ô tài khoản Nợ, Có chỉ hiện<br/>tài khoản dùng chung Đang dùng<br/>QT-04"]:::s
A1 --> A2{"Chưa nhập<br/>Tên nghiệp vụ?"}
A2 -->|Có| X4["Không lưu.<br/>Ngoại lệ 4d"]:::x
A2 -->|Không| A3{"Hai dòng trùng<br/>số thứ tự?"}
A3 -->|Có| X5["Không lưu.<br/>Ngoại lệ 4e"]:::x
A3 -->|Không| B{"Mã nghiệp vụ<br/>đã tồn tại?<br/>QT-48"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ 4a"]:::x
B -->|Không| C{"Chưa có dòng<br/>định khoản nào?<br/>QT-49"}
C -->|Có| X2["Không lưu.<br/>Ngoại lệ 4b"]:::x
C -->|Không| D{"Có dòng thiếu tài khoản Nợ<br/>hoặc tài khoản Có?<br/>QT-49"}
D -->|Có| X3["Không lưu.<br/>Ngoại lệ 4c"]:::x
D -->|Không| F["Lưu ở trạng thái Đang dùng, ghi nhật ký giá trị trước, sau.<br/>Hiện Đã thêm hoặc Đã lưu nghiệp vụ mẫu, chọn sẵn dòng<br/>QT-62, QT-93"]:::s --> E1([Kết thúc]):::e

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

**Sơ đồ luồng: Ngừng dùng và xóa nghiệp vụ mẫu**

```mermaid
flowchart TD
S([Người có quyền Xóa bấm Ngừng dùng, Dùng lại<br/>hoặc Xóa trên một nghiệp vụ]) --> B{"Bấm nút nào?"}
B -->|Ngừng dùng| C0{"Hỏi xác nhận.<br/>Bấm Ngừng dùng?<br/>QT-93"}
C0 -->|Không| C1["Không đổi"]:::s --> E3([Kết thúc]):::e
C0 -->|Có| C["Chuyển Ngừng dùng, ghi nhật ký. Không còn đưa vào<br/>gợi ý định khoản. Hiện Đã ngừng dùng<br/>QT-02, QT-62"]:::s --> E1([Kết thúc]):::e
B -->|Dùng lại| R["Về Đang dùng, không hỏi xác nhận,<br/>ghi nhật ký, hiện Đã dùng lại<br/>QT-62"]:::s --> E4([Kết thúc]):::e
B -->|Xóa| D{"Nghiệp vụ<br/>nạp sẵn?<br/>QT-48"}
D -->|Có| X1["Không xóa.<br/>Xóa, bước 2a"]:::x
D -->|Không| F{"Đã có bút toán<br/>dùng nghiệp vụ này?<br/>QT-02"}
F -->|Có| X2["Không xóa.<br/>Xóa, bước 2b"]:::x
F -->|Không| G["Hỏi xác nhận, xóa, ghi nhật ký,<br/>hiện Đã xóa nghiệp vụ mẫu<br/>QT-62, QT-93"]:::s --> E2([Kết thúc]):::e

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
