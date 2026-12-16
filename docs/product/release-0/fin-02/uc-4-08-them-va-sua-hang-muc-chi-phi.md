# FIN-02 UC 4.8 Thêm và sửa hạng mục chi phí

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.8 Thêm và sửa hạng mục chi phí

| Mục | Nội dung |
| --- | --- |
| Tên use case | Thêm và sửa hạng mục chi phí |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo hạng mục chi phí và hồ sơ phải có. Mỗi hạng mục kèm căn cứ pháp lý và điều kiện để chi phí được trừ. Mục đích: người đề nghị chi biết phải nộp hồ sơ gì, và khoản chi là chi phí được trừ. |
| Tác nhân | Người có **quyền** Tạo thêm hạng mục. Người có quyền Sửa sửa hạng mục. Người có quyền Xóa xóa hạng mục. |
| Mô tả ngắn | Người dùng khai báo **danh mục** hạng mục chi phí gồm nhóm (cấp 1) và hạng mục (cấp 2). Hạng mục con khai trong dự án (4.15). Mỗi hạng mục kèm **tính chất chi phí**, **tài khoản chi phí gợi ý** và **căn cứ pháp lý**. Hạng mục cũng kèm **điều kiện để chi phí được trừ** và danh sách hồ sơ phải có. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Hạng mục chi phí". Các nút "Thêm hạng mục", "Sửa", "Kích hoạt", "Ngừng dùng", "Dùng lại", "Xóa", "Xuất ra Excel" chỉ hiện với người có quyền tương ứng. |
| Quan hệ | Mở rộng: Kích hoạt và **ngừng dùng** **hạng mục chi phí** (4.9). |
| Quy tắc áp dụng | QT-02, QT-04, QT-38 đến QT-42, QT-62, QT-85 |
| Kết quả | Hạng mục mới ở trạng thái **Chưa kích hoạt**, chờ kích hoạt. |
| Kết quả khi thất bại | Dữ liệu không đổi, hệ thống không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính (thêm mới)**

1. Hệ thống hiện cây hạng mục hai cấp. Mỗi dòng có mã, tên, tính chất chi phí, tài khoản chi phí gợi ý, số hồ sơ, trạng thái. Mỗi dòng cũng cho biết hạng mục có được trừ khi tính **thuế thu nhập doanh nghiệp** hay không. Hạng mục cố định "Chi phí cho dự án" hiện đầu cây, có nhãn Cố định, không có nút Sửa, Ngừng dùng, Xóa (QT-38 d). Hạng mục con không hiện ở cây này mà hiện trong từng dự án (4.15). Người dùng tìm theo mã, tên, không phân biệt dấu; hệ thống giữ các cấp trên như 4.1 bước 3. Người dùng lọc theo trạng thái, tính chất chi phí, được trừ khi tính thuế thu nhập doanh nghiệp. Nhóm cấp 1 sắp theo mã, hạng mục cấp 2 sắp theo mã trong nhóm. Mặc định hiện hạng mục Đang dùng và Chưa kích hoạt; hạng mục Ngừng dùng chỉ hiện khi chọn bộ lọc Trạng thái. Người dùng lọc theo trạng thái, tính chất chi phí, được trừ; tìm theo mã, tên, không phân biệt dấu. Không có dòng khớp thì hiện "Không tìm thấy hạng mục phù hợp". Người có quyền Xuất dữ liệu bấm "Xuất ra Excel" thì hệ thống xuất theo bộ lọc. Tệp gồm cả căn cứ pháp lý, điều kiện được trừ, hồ sơ bắt buộc; hệ thống ghi nhật ký như 4.1 bước 6. Xong thì hiện "Đã xuất 48 hạng mục chi phí ra Excel". Bộ lọc không còn dòng thì không tạo tệp, hiện "Không có hạng mục nào để xuất. Hãy đổi bộ lọc". Lập tệp lỗi thì báo như 4.1 ngoại lệ 6b.
2. Người dùng bấm "Thêm hạng mục", chọn nhóm cha, nhập các trường theo Bảng 4.8a. Nhóm cha để trống nếu tạo nhóm cấp 1.
3. Với hạng mục Trực tiếp dịch vụ, người dùng chọn **yếu tố chi phí**. Hệ thống gợi ý **tài khoản** 621, 622 hoặc 627 tương ứng.
4. Người dùng bấm "Thêm dòng" để thêm các dòng hồ sơ theo Bảng 4.8b, bấm "Xóa dòng" để bỏ dòng thừa, rồi bấm "Lưu". "Xóa dòng" chỉ bỏ dòng khỏi biểu mẫu chưa lưu, không hỏi xác nhận; dữ liệu chỉ mất khi bấm "Lưu" (QT-93 d).
5. Hệ thống kiểm tra dữ liệu theo các bước 5a đến 5g.
6. Hệ thống lưu hạng mục ở trạng thái Chưa kích hoạt (QT-41) và ghi nhật ký. Hệ thống hiện "Đã thêm hạng mục VP-THUE. Hãy kích hoạt để dùng trên chứng từ". Biểu mẫu đóng, cây hiện lại, dòng hạng mục mới được chọn sẵn (QT-93 a).

**Luồng sửa và xóa**

1. Người có quyền Sửa mở hạng mục, bấm "Sửa". Người dùng đổi thông tin hoặc thêm, sửa, xóa dòng hồ sơ, rồi bấm "Lưu". Hệ thống kiểm tra như bước 5, lưu và ghi nhật ký giá trị trước, sau. Dòng bút toán đã **ghi sổ** giữ nguyên tài khoản đã ghi (QT-41). Lưu xong hệ thống hiện "Đã lưu hạng mục VP-THUE" (QT-93). Hạng mục đã có **dòng bút toán** thì thay đổi được đưa vào báo cáo ngoại lệ của tháng khi đổi một trong các mục sau, chỉ cần một (QT-85):
   - Tài khoản chi phí gợi ý.
   - Đánh dấu được trừ khi tính thuế thu nhập doanh nghiệp.
   - Tính chất chi phí.
   - Yếu tố chi phí.
2. Người có quyền Xóa bấm "Xóa" trên hạng mục chưa được dùng. Hệ thống hỏi xác nhận, rồi xóa hạng mục cùng các dòng hồ sơ của nó (QT-42). Hộp xác nhận: "Xóa hạng mục VP-THUE? Thao tác này không hoàn tác được". Xóa xong hệ thống hiện "Đã xóa hạng mục VP-THUE" và chọn sẵn nhóm cha.

**Luồng ngoại lệ**

- 5a. Thiếu trường bắt buộc: hệ thống không lưu, hiện "Chưa nhập Tên hạng mục. Hãy nhập Tên hạng mục".
- 5b. Mã đã tồn tại: hệ thống không lưu, hiện "Mã hạng mục đã tồn tại. Hãy nhập mã khác" (QT-38).
- 5b1. Tên trùng hoặc gần trùng hạng mục đã có: hệ thống không lưu, hiện "Đã có hạng mục VP-THUE Thuê văn phòng. Hãy dùng lại hạng mục này" (QT-38 c). Hạng mục đã có đang Ngừng dùng thì hiện "Đã có hạng mục VP-THUE Thuê văn phòng, đang ngừng dùng. Hãy dùng lại hạng mục này". Bước sửa cũng kiểm như vậy.
- 5c. Nhóm cha được chọn là một hạng mục cấp 2: hệ thống không lưu. Hệ thống hiện "Nhóm và hạng mục chỉ có hai cấp. Hãy chọn một nhóm cấp 1 làm nhóm cha. Muốn khai hạng mục con, hãy mở dự án" (QT-38).
- 5d. Tính chất là Trực tiếp dịch vụ mà chưa chọn yếu tố chi phí: hệ thống không lưu. Hệ thống hiện "Hạng mục Trực tiếp dịch vụ chưa có yếu tố chi phí. Hãy chọn Nguyên vật liệu trực tiếp, Nhân công trực tiếp hoặc Chi phí sản xuất chung" (QT-39).
- 5e. Chỉ áp cho tính chất Bán hàng, Quản lý. Tài khoản chi phí gợi ý là 154 hoặc 632: hệ thống không lưu. Hệ thống hiện "Hạng mục bán hàng, quản lý không dùng tài khoản 154, 632. Hãy chọn tài khoản thuộc 641 hoặc 642" (QT-40).
- 5f. Hai dòng hồ sơ trùng tên: hệ thống không lưu, hiện "Hồ sơ này đã có trong danh sách. Hãy đổi tên hồ sơ" (QT-42).
- 5g. Hạng mục Chi phí khác có tài khoản gợi ý ngoài 811: hệ thống không lưu, hiện "Hạng mục chi phí khác chỉ dùng tài khoản thuộc 811. Hãy chọn tài khoản 811" (QT-39 c).
- Sửa, bước 1a. Hạng mục Đang dùng bị sửa mất căn cứ pháp lý, mất điều kiện để chi phí được trừ, hoặc mất mọi **hồ sơ bắt buộc**: hệ thống không lưu. Chỉ cần thiếu một mục là bị chặn. Hệ thống hiện "Hạng mục đang dùng phải có đủ căn cứ pháp lý, điều kiện để chi phí được trừ và hồ sơ bắt buộc. Hãy nhập đủ ba mục này" (QT-41).
- Xóa, bước 2a. Hạng mục đã được dùng: hệ thống không xóa. Hệ thống hiện "Hạng mục đã được dùng nên không xóa được. Hãy ngừng dùng hạng mục này" (QT-02).
- Xóa, bước 2b. Nhóm cấp 1 còn hạng mục cấp 2: hệ thống không xóa. Hệ thống hiện "Nhóm VP còn 3 hạng mục nên không xóa được. Hãy ngừng dùng nhóm này".
- Sửa, xóa, bước 2c. Hạng mục "Chi phí cho dự án": không có nút Sửa, Xóa. Gọi thẳng chức năng thì hệ thống từ chối, hiện "Hạng mục Chi phí cho dự án do hệ thống quản lý nên không sửa, không xóa được. Hãy chọn hạng mục khác" (QT-38 d).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Quản trị viên giữ thêm vai trò Người lập phiếu ở Mindra, từ Release 1. | Lập phiếu đề nghị, mở ô hạng mục chi phí; rồi tìm menu "Danh mục › Hạng mục chi phí". | Chọn được VP-MAYCHU trên phiếu (QT-63 g). Menu Danh mục không có (FIN-01 QT-31.5). Kiểm cùng FIN-05. |
| 2 | Hạng mục tài trợ VP-TAITRO cho tài khoản 811. | Chọn tính chất Chi phí khác, tài khoản gợi ý 811, lưu. | Lưu được (QT-39 a, c). |
| 3 | Hạng mục VP-KHONGHD có Được trừ là Không, đã nhập Lý do không được trừ, chưa có hồ sơ. | Bấm "Kích hoạt". | Kích hoạt được, vì hạng mục không được trừ không bắt buộc hồ sơ (QT-41 b). Dòng phiếu dùng hạng mục này có nhãn "Không được trừ khi tính thuế" (QT-41 g). |
| 4 | Hạng mục khoán thiết kế có hồ sơ bắt buộc "Chứng từ khấu trừ thuế thu nhập cá nhân", Cần có lúc là Lúc ghi sổ. | Người lập phiếu nộp phiếu chưa có hồ sơ này. | Nộp được. Kế toán bấm Đã chi khi chưa đính kèm thì vẫn chi, ghi sổ được; phiếu hiện nhãn "Thiếu tệp" (QT-42 c). Kiểm cùng FIN-05. |
| 5 | Đã có hạng mục VP-THUE "Thuê văn phòng" Đang dùng. | Kế toán trưởng thêm hạng mục mã VP-THUE2, tên "THUE  VAN PHONG", rồi bấm Lưu. | Không lưu, không ghi nhật ký. Hiện đúng câu "Đã có hạng mục VP-THUE Thuê văn phòng. Hãy dùng lại hạng mục này" (QT-38 c). |
| 6 | Lập phiếu chi cho cùng đối tác lần thứ hai. | Mở phiếu chi mới, chọn đối tác. | Ô hạng mục điền sẵn hạng mục đã dùng lần trước; kế toán đổi được (QT-38 e). Kiểm cùng FIN-05. |

**Bảng 4.8a Dữ liệu nhập của hạng mục chi phí**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã hạng mục | Duy nhất trong toàn nhóm (QT-38). Mã khóa khi hạng mục đã được dùng (QT-02). | Chữ, tối đa 30 ký tự | Có | VP-THUE |
| 2 | Tên hạng mục | Không trùng hoặc gần trùng tên hạng mục đã có (QT-38 c) | Chữ, tối đa 255 ký tự | Có | Thuê văn phòng |
| 3 | Nhóm cha | Để trống nếu là nhóm cấp 1 | Ô chọn nhóm cấp 1 | Không | VP Văn phòng |
| 4 | Cấp | Hệ thống tự tính: 1 hoặc 2 | Số nguyên, hệ thống tính | Có | 2 |
| 5 | Tính chất chi phí | Trực tiếp dịch vụ, Bán hàng, Quản lý, Chi phí khác (QT-39) | Ô chọn | Có | Quản lý |
| 6 | Yếu tố chi phí | Chỉ hiện và bắt buộc khi tính chất là Trực tiếp dịch vụ | Ô chọn | Tùy trường 5 | |
| 7 | Tài khoản chi phí gợi ý | Chọn trong **tài khoản dùng chung** (QT-04, QT-40) | Ô chọn tài khoản | Không | 6427 |
| 8 | Căn cứ pháp lý | Điều, khoản của văn bản pháp luật cho phép khoản chi. Cần có để kích hoạt. | Chữ, nhiều dòng | Không | Luật Thuế thu nhập doanh nghiệp, quy định về khoản chi được trừ |
| 9 | Điều kiện để chi phí được trừ | Cần có để kích hoạt. Trường 10 là Không thì ô này đổi tên thành "Lý do không được trừ" (QT-41 b). | Chữ, nhiều dòng | Không | Có hợp đồng thuê, hóa đơn, thanh toán không dùng tiền mặt |
| 10 | Được trừ khi tính thuế thu nhập doanh nghiệp | Có hoặc Không. Mặc định Có. | Ô đánh dấu, Có hoặc Không | Có | Có |

**Bảng 4.8b Dữ liệu dòng hồ sơ của hạng mục**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tên hồ sơ | Không trùng trong một hạng mục (QT-42) | Chữ, tối đa 255 ký tự | Có | Hợp đồng thuê văn phòng |
| 2 | Hồ sơ bắt buộc | Đánh dấu nếu **chứng từ** dùng hạng mục này phải có hồ sơ đó. | Ô đánh dấu, Có hoặc Không | Có | Có |
| 3 | Thứ tự hiển thị | Số nguyên | Số nguyên | Có | 1 |
| 4 | Cần có lúc | Chỉ dùng khi trường 2 là Có. Lúc nộp phiếu: nhắc khi nộp phiếu. Lúc ghi sổ: nhắc khi bấm Đã chi hoặc ghi sổ phiếu quyết toán. Thiếu tệp ở cả hai lúc đều không chặn, phiếu hiện nhãn "Thiếu tệp". Theo QT-42 c | Ô chọn: Lúc nộp phiếu, Lúc ghi sổ | Tùy trường 2 | Lúc nộp phiếu |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm và sửa hạng mục**

```mermaid
flowchart TD
S([Bấm Thêm hạng mục, hoặc mở hạng mục bấm Sửa]) --> S0{"Hạng mục Chi phí cho dự án?<br/>QT-38"}
S0 -->|Có| X0["Không có nút Sửa; gọi thẳng thì từ chối.<br/>Sửa, xóa, bước 2c"]:::x --> E0([Kết thúc]):::e
S0 -->|Không| A["Chọn nhóm cha, nhập theo Bảng 4.8a,<br/>thêm dòng hồ sơ theo Bảng 4.8b, bấm Lưu<br/>QT-38, QT-42"]:::u
A --> B{"Thiếu trường bắt buộc,<br/>hoặc mã hạng mục đã có?<br/>QT-38"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ 5a, 5b"]:::x
B -->|Không| B2{"Tên trùng hoặc gần trùng<br/>hạng mục đã có, kể cả Ngừng dùng?<br/>QT-38"}
B2 -->|Có| X7["Không lưu, gợi ý dùng lại hạng mục đã có.<br/>Ngoại lệ 5b1"]:::x
B2 -->|Không| C{"Nhóm cha là một<br/>hạng mục cấp 2?<br/>QT-38"}
C -->|Có| X2["Không lưu.<br/>Ngoại lệ 5c"]:::x
C -->|Không| D{"Sai tính chất chi phí: Trực tiếp dịch vụ<br/>thiếu yếu tố, hoặc Bán hàng, Quản lý<br/>chọn tài khoản 154, 632?<br/>QT-39, QT-40"}
D -->|Có| X3["Không lưu.<br/>Ngoại lệ 5d, 5e"]:::x
D -->|Không| D5{"Chi phí khác mà tài khoản gợi ý<br/>ngoài 811?<br/>QT-39 c"}
D5 -->|Có| X6["Không lưu.<br/>Ngoại lệ 5g"]:::x
D5 -->|Không| F{"Hai dòng hồ sơ<br/>trùng tên?<br/>QT-42"}
F -->|Có| X4["Không lưu.<br/>Ngoại lệ 5f"]:::x
F -->|Không| G{"Sửa hạng mục cấp 2 Đang dùng thành thiếu căn cứ,<br/>điều kiện được trừ hoặc mọi hồ sơ bắt buộc?<br/>Hạng mục không được trừ chỉ cần căn cứ và lý do<br/>QT-41"}
G -->|Có| X5["Không lưu.<br/>Sửa, bước 1a"]:::x
G -->|Không| H{"Thêm mới?"}
H -->|Có| H1["Lưu ở Chưa kích hoạt, ghi nhật ký, hiện Đã thêm hạng mục,<br/>chọn sẵn dòng mới. Kích hoạt ở 4.9<br/>QT-41, QT-93"]:::s --> E1([Kết thúc]):::e
H -->|Không| K["Lưu, ghi nhật ký giá trị trước, sau, hiện Đã lưu hạng mục.<br/>Đã có bút toán mà đổi tài khoản gợi ý, được trừ, tính chất, yếu tố<br/>thì vào báo cáo ngoại lệ; bút toán đã ghi sổ giữ nguyên<br/>QT-41, QT-85"]:::s --> E2([Kết thúc]):::e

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

**Sơ đồ luồng: Xóa hạng mục**

```mermaid
flowchart TD
S([Người có quyền Xóa bấm Xóa]) --> S0{"Hạng mục Chi phí cho dự án?<br/>QT-38"}
S0 -->|Có| X0["Không có nút Xóa; gọi thẳng thì từ chối.<br/>Sửa, xóa, bước 2c"]:::x
S0 -->|Không| A{"Hạng mục đã được dùng?<br/>QT-02"}
A -->|Có| X1["Không xóa, hãy ngừng dùng.<br/>Xóa, bước 2a"]:::x
A -->|Không| B{"Nhóm cấp 1<br/>còn hạng mục cấp 2?"}
B -->|Có| X2["Không xóa.<br/>Xóa, bước 2b"]:::x
B -->|Không| C["Hỏi xác nhận, xóa hạng mục cùng các dòng hồ sơ,<br/>ghi nhật ký, hiện Đã xóa hạng mục, chọn sẵn nhóm cha<br/>QT-42, QT-62"]:::s --> E1([Kết thúc]):::e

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
