# FIN-02 UC 4.12 Khai báo tài khoản ngầm định

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.12 Khai báo tài khoản ngầm định

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo tài khoản ngầm định |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo tài khoản ngầm định theo loại chứng từ và vai trò dòng. Mục đích: chứng từ được điền sẵn tài khoản, giảm nhập tay. |
| Tác nhân | Người có **quyền** Tạo: thêm. Người có quyền Sửa: sửa. Người có quyền Xóa: **ngừng dùng**, dùng lại. |
| Mô tả ngắn | Người dùng khai báo **tài khoản** mà hệ thống tự điền khi lập **chứng từ**. Mỗi dòng khai báo theo **loại chứng từ**, **loại nghiệp vụ** và **vai trò dòng** (tiền, phải thu, phải trả, thuế, doanh thu, chi phí). |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Tài khoản ngầm định". Các nút "Thêm", "Sửa", "Ngừng dùng", "Dùng lại" chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-01, QT-02, QT-04, QT-50, QT-62, QT-85 |
| Kết quả | Dòng **tài khoản ngầm định** ở trạng thái Đang dùng, được dùng để điền sẵn tài khoản trên chứng từ. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện danh sách gồm: phạm vi, loại chứng từ, loại nghiệp vụ, vai trò dòng, **bên Nợ** hoặc Có, tài khoản, trạng thái. Người dùng lọc theo phạm vi, loại chứng từ, vai trò dòng. Dòng riêng của công ty ở trên, rồi đến dòng dùng chung; trong mỗi nhóm sắp theo loại chứng từ, vai trò dòng, đúng thứ tự xét ở QT-50. Bộ lọc Trạng thái mặc định Đang dùng; dòng Ngừng dùng có nhãn và nút "Dùng lại". Không có dòng khớp thì hiện "Không có tài khoản ngầm định phù hợp".
2. Người có quyền Tạo bấm "Thêm", nhập các trường theo Bảng 4.12, bấm "Lưu". Dòng dùng chung chỉ chọn được **tài khoản dùng chung**. Dòng riêng của một công ty chọn được tài khoản dùng chung và **tài khoản riêng của pháp nhân** đó (QT-04).
3. Hệ thống kiểm tra theo các bước 3a, 3b, lưu ở trạng thái Đang dùng và ghi nhật ký. Mỗi lần thêm, sửa, ngừng dùng được đưa vào báo cáo ngoại lệ của tháng (QT-85). Thay đổi chỉ áp dụng cho chứng từ lập sau lúc đổi. Chứng từ và **bút toán** đã có giữ nguyên (QT-50). Hệ thống hiện "Đã thêm tài khoản ngầm định Phiếu chi, Tiền, Có 1111" hoặc "Đã lưu tài khoản ngầm định Phiếu chi, Tiền". Hộp thoại đóng, về danh sách (QT-93 a).
4. Khi lập chứng từ, hệ thống tìm dòng khớp loại nghiệp vụ và vai trò dòng. Hệ thống xét theo thứ tự sau và lấy dòng khớp đầu tiên (QT-50):
   - (1) dòng riêng của công ty, đúng loại chứng từ;
   - (2) dòng riêng của công ty, để trống loại chứng từ;
   - (3) dòng dùng chung, đúng loại chứng từ;
   - (4) dòng dùng chung, để trống loại chứng từ.
   Trong mỗi bậc (1) đến (4), dòng đúng loại nghiệp vụ xét trước dòng để trống loại nghiệp vụ.

   Hệ thống điền tài khoản vào đúng bên Nợ hoặc **bên Có**. Người dùng sửa được tài khoản trên chứng từ trước khi **ghi sổ**. Ví dụ phiếu chi của Mindra: Mindra chưa có dòng riêng, hệ thống lấy dòng dùng chung "Phiếu chi, Tiền, Có 1111".
5. Người có quyền Xóa bấm "Ngừng dùng" trên một dòng. Dòng Ngừng dùng không còn được dùng để điền sẵn (QT-02). Bấm "Dùng lại" thì dòng trở về Đang dùng, không hỏi xác nhận. Hộp xác nhận theo QT-93 d chỉ khi ngừng dùng. Xong thì hiện "Đã ngừng dùng tài khoản ngầm định Phiếu chi, Tiền" hoặc "Đã dùng lại tài khoản ngầm định Phiếu chi, Tiền".

**Luồng ngoại lệ**

- 3a. Trùng một dòng đã có ở cả công ty, loại chứng từ, loại nghiệp vụ và vai trò dòng: hệ thống không lưu. Hệ thống hiện "Đã có tài khoản ngầm định cho tổ hợp này. Hãy sửa dòng đã có" (QT-50).
- 3b. Thiếu vai trò dòng, bên hoặc tài khoản: hệ thống hiện câu báo nêu tên trường còn thiếu, không lưu. Ví dụ thiếu tài khoản thì hiện "Chưa nhập Tài khoản. Hãy nhập Tài khoản".
- 4a. Không có dòng nào khớp: ô tài khoản trên chứng từ để trống, người lập chứng từ tự chọn.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.12 Dữ liệu nhập của tài khoản ngầm định**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Dùng chung cả nhóm, hoặc riêng một công ty. Mặc định Dùng chung cả nhóm. Chọn riêng thì ô Pháp nhân hiện ra, cố định theo công ty đang chọn. | Ô chọn | Có | Dùng chung cả nhóm |
| 2 | Loại chứng từ | Để trống là áp dụng cho mọi loại chứng từ | Ô chọn | Không | Phiếu chi |
| 3 | Loại nghiệp vụ | Danh sách nạp sẵn ở FIN-02:<br>Thu tiền khách hàng, Trả nhà cung cấp, Tạm ứng, Hoàn ứng, Nộp thuế, Chuyển tiền nội bộ, Thu khác, Chi khác. Để trống là áp dụng cho mọi loại nghiệp vụ. | Ô chọn | Không | |
| 4 | Vai trò dòng | Chọn một trong 11 giá trị. Nhóm tiền và công nợ: Tiền, Phải trả, Phải thu, **Tạm ứng**. Nhóm thuế: **Thuế giá trị gia tăng** đầu vào, Thuế giá trị gia tăng đầu ra. Nhóm doanh thu và chi phí: Doanh thu, **Giảm trừ doanh thu**, Chi phí. Nhóm tỷ giá: Lãi **chênh lệch tỷ giá**, Lỗ chênh lệch tỷ giá. | Ô chọn | Có | Tiền |
| 5 | Bên | Nợ hoặc Có | Ô chọn | Có | Có |
| 6 | Tài khoản | Tài khoản theo **Thông tư 99**. Dòng dùng chung chỉ chọn tài khoản dùng chung (QT-04). | Ô chọn tài khoản | Có | 1111 |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm và sửa tài khoản ngầm định**

```mermaid
flowchart TD
S([Người có quyền Tạo bấm Thêm, hoặc người có quyền Sửa<br/>bấm Sửa; nhập Bảng 4.12, bấm Lưu]) --> A["Dòng dùng chung chỉ chọn được tài khoản dùng chung;<br/>dòng riêng của một công ty chọn thêm tài khoản riêng của công ty đó<br/>QT-04"]:::s
A --> B{"Thiếu vai trò dòng,<br/>bên hoặc tài khoản?"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ 3b"]:::x
B -->|Không| C{"Trùng công ty, loại chứng từ,<br/>loại nghiệp vụ và vai trò dòng<br/>với một dòng đã có?<br/>QT-50"}
C -->|Có| X2["Không lưu.<br/>Ngoại lệ 3a"]:::x
C -->|Không| F["Lưu Đang dùng, ghi nhật ký, vào báo cáo ngoại lệ tháng.<br/>Chỉ áp dụng cho chứng từ lập sau lúc đổi. Hiện câu báo, về danh sách<br/>QT-50, QT-62, QT-85"]:::s --> E1([Kết thúc]):::e
N([Người có quyền Xóa bấm Ngừng dùng hoặc Dùng lại trên một dòng]) --> N1{"Bấm nút nào?"}
N1 -->|Ngừng dùng| N2["Hỏi xác nhận, chuyển Ngừng dùng, không còn dùng để điền sẵn.<br/>Ghi nhật ký, vào báo cáo ngoại lệ, hiện Đã ngừng dùng<br/>QT-02, QT-85, QT-93"]:::s --> E2([Kết thúc]):::e
N1 -->|Dùng lại| N3["Về Đang dùng, không hỏi xác nhận,<br/>ghi nhật ký, hiện Đã dùng lại<br/>QT-62"]:::s --> E3([Kết thúc]):::e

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

**Sơ đồ luồng: Điền sẵn tài khoản khi lập chứng từ**

```mermaid
flowchart TD
S([Lập chứng từ ở phân hệ khác]) --> A["Tìm các dòng Đang dùng khớp loại nghiệp vụ<br/>và vai trò dòng, xét lần lượt bốn bậc. Trong mỗi bậc,<br/>dòng đúng loại nghiệp vụ xét trước dòng để trống loại nghiệp vụ<br/>QT-50"]:::s
A --> B1{"1. Có dòng riêng của công ty,<br/>đúng loại chứng từ?"}
B1 -->|Không| B2{"2. Có dòng riêng của công ty,<br/>để trống loại chứng từ?"}
B2 -->|Không| B3{"3. Có dòng dùng chung,<br/>đúng loại chứng từ?"}
B3 -->|Không| B4{"4. Có dòng dùng chung,<br/>để trống loại chứng từ?"}
B4 -->|Không| N["Ô tài khoản để trống,<br/>người lập tự chọn.<br/>Ngoại lệ 4a"]:::s --> E1([Kết thúc]):::e
B1 -->|Có| T
B2 -->|Có| T
B3 -->|Có| T
B4 -->|Có| T["Trong bậc khớp, lấy dòng đúng loại nghiệp vụ trước,<br/>rồi dòng để trống loại nghiệp vụ. Điền tài khoản vào đúng bên<br/>Nợ hoặc Có. Người dùng sửa được trước khi ghi sổ<br/>QT-50"]:::s --> E2([Kết thúc]):::e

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
