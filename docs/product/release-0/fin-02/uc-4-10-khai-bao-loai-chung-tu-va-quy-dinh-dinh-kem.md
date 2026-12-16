# FIN-02 UC 4.10 Khai báo loại chứng từ và quy định đính kèm

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.10 Khai báo loại chứng từ và quy định đính kèm

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo loại chứng từ và quy định đính kèm |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khai báo loại chứng từ, gợi ý đánh số mặc định và thời hạn lưu trữ. Mục đích: chứng từ khớp mẫu của doanh nghiệp và có sẵn cách đánh số. Quy định cần đính kèm nhắc kế toán gắn chứng từ gốc để bút toán truy được về chứng từ gốc; thiếu tệp vẫn ghi sổ, chứng từ hiện nhãn "Thiếu tệp". |
| Tác nhân | Người có **quyền** Tạo: thêm **loại chứng từ**, thêm quy định riêng. Người có quyền Sửa: sửa loại chứng từ và quy định. Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng khai báo các **loại chứng từ** kế toán. Mỗi loại có gợi ý đánh số mặc định và thời hạn lưu trữ. Người dùng cũng quy định loại nào cần có tệp gốc đính kèm; thiếu tệp vẫn **ghi sổ** được, chứng từ hiện nhãn "Thiếu tệp". Cách đánh số thật của từng công ty thiết lập ở 4.17. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Loại chứng từ". Các nút "Thêm loại chứng từ", "Sửa", "Thêm quy định riêng", "Ngừng dùng", "Dùng lại", "Xóa" chỉ hiện với người có quyền tương ứng. |
| Quan hệ | Mở rộng: Thiết lập **quy tắc đánh số chứng từ** (4.17). |
| Quy tắc áp dụng | QT-01, QT-02, QT-43 đến QT-47, QT-62, QT-76, QT-85 |
| Kết quả | Loại chứng từ ở trạng thái Đang dùng, có gợi ý đánh số mặc định. Loại chứng từ có quy định đính kèm chung, và có quy định riêng theo công ty nếu cần. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính**

1. Hệ thống hiện danh sách loại chứng từ gồm: mã, tên, tiền tố **số chứng từ** mặc định, **mẫu số** gợi ý, **phân hệ**. Các cột tiếp theo là số hiệu mẫu theo **Thông tư 99**, **chu kỳ đánh lại số** mặc định, thời hạn lưu trữ, **cần đính kèm**, trạng thái. Loại **Phiếu kế toán**, tiền tố PKT, được **nạp sẵn** (QT-76). Danh sách sắp theo mã loại chứng từ. Người dùng lọc theo phân hệ và trạng thái; mặc định Đang dùng. Loại Ngừng dùng chỉ hiện khi lọc trạng thái Ngừng dùng hoặc Tất cả, có nhãn Ngừng dùng và nút "Dùng lại". Người dùng tìm theo mã, tên, không phân biệt dấu. Không có dòng khớp thì hiện "Không tìm thấy loại chứng từ phù hợp".
2. Người dùng bấm "Thêm loại chứng từ", nhập các trường theo Bảng 4.10a, bấm "Lưu".
3. Hệ thống kiểm tra theo các bước 3a đến 3g và 3i (thêm 3h khi sửa thời hạn lưu trữ), lưu ở trạng thái Đang dùng và ghi nhật ký. Hệ thống tạo sẵn dòng quy định chung, Cần đính kèm mặc định Có. Hệ thống hiện "Đã thêm loại chứng từ PC" và mở chi tiết loại chứng từ vừa thêm. Người có quyền Sửa sửa loại chứng từ bằng nút "Sửa" ở chi tiết, theo Bảng 4.10a. Hệ thống kiểm tra như trên, lưu, ghi nhật ký và hiện "Đã lưu loại chứng từ PC", màn hình ở lại chi tiết.
4. Tại phần "Quy định", người có quyền Sửa bật hoặc tắt "Cần đính kèm" ở dòng quy định chung hoặc ở dòng quy định riêng của một công ty. Người đó nhập ghi chú, bấm "Lưu". Lưu xong hiện "Đã lưu quy định của Phiếu chi" hoặc "Đã lưu quy định riêng của Mindra cho Phiếu chi".
5. Nếu một công ty cần quy định khác, người có quyền Tạo bấm "Thêm quy định riêng". Người đó chọn công ty, bật hoặc tắt "Cần đính kèm" (Bảng 4.10b).
6. Hệ thống lưu và ghi nhật ký. Mỗi lần đổi "Cần đính kèm" được đưa vào báo cáo ngoại lệ của tháng (QT-85). Khi ghi sổ ở FIN-13 FIN_But toan va so cai, hệ thống lấy quy định riêng của công ty nếu có. Không có quy định riêng thì hệ thống lấy quy định chung (QT-46). Quy định chỉ quyết định chứng từ có hiện nhãn "Thiếu tệp" hay không, không chặn ghi sổ. Tắt "Cần đính kèm" thì nhãn mất ngay ở chứng từ mà quy định đó áp dụng (QT-46 e). Hệ thống hiện "Đã thêm quy định riêng của Mindra cho Phiếu chi"; hộp thoại đóng, màn hình ở lại chi tiết loại chứng từ (QT-93 a).

**Luồng ngừng dùng và xóa**

1. Người có quyền Xóa bấm "Ngừng dùng" trên một loại chứng từ. Loại Ngừng dùng không chọn được khi lập **chứng từ** mới. Bấm "Dùng lại" thì loại trở về Đang dùng, không hỏi xác nhận. Hộp xác nhận theo QT-93 d chỉ khi ngừng dùng. Xong thì hiện "Đã ngừng dùng loại chứng từ PC" hoặc "Đã dùng lại loại chứng từ PC".
2. Người có quyền Xóa bấm "Xóa" trên loại chứng từ chưa được dùng. Hệ thống xóa loại chứng từ cùng các quy định của nó và ghi nhật ký. Xong thì hiện "Đã xóa loại chứng từ PC".
3. Người có quyền Xóa bấm "Xóa" trên dòng quy định riêng của một công ty. Công ty đó quay về quy định chung. Hệ thống ghi nhật ký, đưa vào báo cáo ngoại lệ (QT-85) và hiện "Đã xóa quy định riêng của Mindra cho Phiếu chi".

**Luồng ngoại lệ**

- 3a. Mã đã tồn tại: hệ thống hiện "Mã loại chứng từ đã tồn tại. Hãy nhập mã khác", không lưu (QT-43).
- 3b. Người dùng đánh dấu "Mẫu tự thiết kế" khi chưa có **quy chế hạch toán kế toán** chủ đề **Chứng từ**: hệ thống cảnh báo bằng hộp thoại. Hộp thoại hiện "Mẫu chứng từ khác Phụ lục I Thông tư 99 phải được ghi trong Quy chế hạch toán kế toán. Chưa có quy chế về chứng từ. Hãy khai báo quy chế hoặc chọn Vẫn lưu". Người dùng chọn "Vẫn lưu" hoặc "Khai báo quy chế" (QT-45). Loại chứng từ dùng chung thì hộp thoại xét mọi công ty đang hoạt động. Hộp nêu tên các công ty chưa có quy chế mà người dùng có quyền Xem. Công ty khác chỉ ghi số lượng, ví dụ "và 1 công ty khác" (QT-45 b). Chọn nút nào hệ thống cũng lưu loại chứng từ. Chọn "Vẫn lưu" thì việc này vào báo cáo ngoại lệ (QT-85). Chọn "Khai báo quy chế" thì lưu xong hệ thống mở 4.7.
- 3c. Chưa chọn thời hạn lưu trữ: hệ thống hiện "Chưa chọn thời hạn lưu trữ. Hãy chọn thời hạn lưu trữ", không lưu (QT-44).
- 3d. Mẫu số gợi ý không hợp lệ, hoặc độ dài phần số ngoài khoảng 3 đến 10 (hiện "Độ dài phần số phải từ 3 đến 10 chữ số. Hãy nhập lại", như 4.17 bước 5d): hệ thống báo lỗi như ở 4.17, không lưu. Chỉ cần một trong ba lỗi là mẫu số không hợp lệ. Lỗi thứ nhất: thiếu phần số thứ tự. Lỗi thứ hai: thiếu phần năm, tháng mà chu kỳ đánh lại số mặc định cần (QT-71). Lỗi thứ ba: mẫu có phần tiền tố, kể cả mẫu mặc định khi để trống, mà ô Tiền tố mặc định để trống; câu báo như 4.17 bước 5f.
- 3e. Sửa gợi ý đánh số mặc định của một loại chứng từ: gợi ý mới chỉ dùng cho công ty chưa cấp số nào theo gợi ý cũ. Với công ty đã cấp số, quy tắc đang dùng đã khóa và giữ nguyên. Muốn đổi thì làm theo 4.17 (QT-73).
- 3f. **Ngừng dùng** hoặc xóa loại Phiếu kế toán: thao tác không thực hiện được. Hệ thống hiện "Phiếu kế toán là loại chứng từ hệ thống dùng để tự lập chứng từ, không ngừng dùng hay xóa được. Loại này luôn dùng được" (QT-76).
- 3g. Chưa nhập Tên loại chứng từ: hệ thống không lưu, hiện "Chưa nhập Tên loại chứng từ. Hãy nhập Tên loại chứng từ".
- 3h. Sửa thời hạn lưu trữ của loại đã có chứng từ xuống thấp hơn: hệ thống không lưu, hiện "Loại Phiếu chi đã có chứng từ nên không giảm thời hạn lưu từ 10 năm. Hãy chọn 10 năm hoặc Vĩnh viễn" (QT-44).
- 3i. Chọn 5 năm cho loại dùng trực tiếp để ghi sổ: hệ thống không lưu, hiện "Phiếu chi dùng trực tiếp để ghi sổ nên chỉ chọn 10 năm hoặc Vĩnh viễn. Hãy chọn lại" (QT-44). Đổi thời hạn được thì hệ thống gửi thông báo kiểm soát (Bảng 3.1 dòng 25).
- 5a. Công ty đã có quy định riêng cho loại chứng từ này: hệ thống hiện "Mindra đã có quy định riêng cho Phiếu chi. Hãy sửa dòng quy định riêng đã có", không lưu (QT-46).
- Xóa, bước 2a. Loại chứng từ đã được dùng: hệ thống hiện "Loại chứng từ đã được dùng nên không xóa được. Hãy ngừng dùng loại chứng từ này", không xóa (QT-02).
- Ngừng dùng, bước 1a. Loại là Phiếu kế toán: hệ thống hiện câu báo như 3f, không ngừng dùng (QT-76).
- Xóa, bước 2b. Loại là Phiếu kế toán: hệ thống hiện câu báo như 3f, không xóa (QT-76).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một phiếu chi của Hoàn Long đã có số và từng gắn tệp gốc. | Gỡ tệp đó khỏi chứng từ. | Tệp đã gỡ không còn được tính khi xét nhãn "Thiếu tệp" theo quy định cần đính kèm (QT-46); chứng từ vẫn giữ trạng thái ghi sổ, chỉ hiện nhãn "Thiếu tệp". Kiểm cùng FIN-13 FIN_But toan va so cai, FIN-21 FIN_Nhat ky va kiem toan. |

**Bảng 4.10a Dữ liệu nhập của loại chứng từ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã loại chứng từ | Duy nhất (QT-43). Mã khóa khi loại chứng từ đã được dùng (QT-02). | Chữ, tối đa 30 ký tự | Có | PC |
| 2 | Tên loại chứng từ | | Chữ, tối đa 200 ký tự. Thiếu thì báo 3g. | Có | Phiếu chi |
| 3 | Tiền tố mặc định | Tiền tố số chứng từ, dùng khi công ty chưa đặt quy tắc đánh số riêng (4.17). Tối đa 10 ký tự. | Chữ, tối đa 10 ký tự | Có khi mẫu số gợi ý, kể cả mẫu mặc định, có phần tiền tố; thiếu thì báo 3d | PC |
| 4 | Phân hệ | Phân hệ của Finny sử dụng loại chứng từ này | Ô chọn | Không | Thu chi |
| 5 | Số hiệu mẫu theo Thông tư 99 | Theo Phụ lục I. Ví dụ: 01-TT phiếu thu, 02-TT phiếu chi, 03-TT giấy đề nghị **tạm ứng**. | Chữ, tối đa 20 ký tự | Không | 02-TT |
| 6 | Mẫu tự thiết kế | Đánh dấu khi mẫu khác Phụ lục I (QT-45) | Ô đánh dấu, Có hoặc Không | Có | Không |
| 7 | Thời hạn lưu trữ | Ô chọn: 5 năm, 10 năm, Vĩnh viễn (QT-44) | Ô chọn | Có | 10 năm |
| 8 | Chu kỳ đánh lại số mặc định | Theo năm (mặc định), Theo tháng, Không đánh lại. Dùng khi công ty chưa đặt quy tắc đánh số riêng. | Ô chọn | Có | Theo năm |
| 9 | Mẫu số gợi ý | Mẫu số hệ thống gợi ý cho loại chứng từ này (QT-71). Để trống thì dùng mẫu: tiền tố, gạch ngang, năm đủ bốn chữ số, gạch ngang, số thứ tự. Mẫu có phần tiền tố thì cần Tiền tố mặc định (3d). | Chữ, tối đa 60 ký tự, ghép từ các thành phần ở QT-71 | Không | Tiền tố-Năm-Số thứ tự |
| 10 | Độ dài phần số gợi ý | Số chữ số của phần số thứ tự, từ 3 đến 10. Để trống thì dùng 5. Từ 3 đến 10 chữ số (3d). | Số nguyên từ 3 đến 10 | Không | 5 |
| 11 | Dùng trực tiếp để ghi sổ | Đánh dấu khi chứng từ loại này dùng trực tiếp để ghi sổ và lập báo cáo tài chính. Có dấu thì thời hạn lưu chỉ chọn 10 năm hoặc Vĩnh viễn (QT-44, 3i). | Ô đánh dấu, Có hoặc Không | Có | Có |

Bốn trường 3, 8, 9, 10 hợp thành gợi ý đánh số mặc định của loại chứng từ (QT-43). Ví dụ với các giá trị ở cột Ví dụ, phiếu chi đầu tiên của năm 2027 có số `PC-2027-00001`.

**Bảng 4.10b Dữ liệu quy định theo loại chứng từ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Phạm vi | Mọi pháp nhân (quy định chung), hoặc một công ty (quy định riêng) | Ô chọn | Có | Mọi pháp nhân |
| 2 | Cần đính kèm | Cần có tệp gốc đính kèm; thiếu tệp vẫn ghi sổ được, chứng từ hiện nhãn "Thiếu tệp". Dòng quy định chung tạo khi lưu loại chứng từ, mặc định Có. | Ô đánh dấu, Có hoặc Không | Có | Có |
| 3 | Ghi chú | | Chữ, nhiều dòng | Không | Đính kèm bản chụp phiếu chi đã ký |


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Thêm loại chứng từ và quy định đính kèm**

```mermaid
flowchart TD
S([Người có quyền Tạo bấm Thêm loại chứng từ, hoặc người có quyền Sửa<br/>bấm Sửa ở chi tiết; nhập Bảng 4.10a, bấm Lưu]) --> A{"Mã loại chứng từ<br/>đã tồn tại?<br/>QT-43"}
A -->|Có| X1["Không lưu.<br/>Ngoại lệ 3a"]:::x
A -->|Không| A2{"Chưa nhập Tên<br/>loại chứng từ?"}
A2 -->|Có| X5["Không lưu.<br/>Ngoại lệ 3g"]:::x
A2 -->|Không| B{"Chưa chọn<br/>thời hạn lưu trữ?<br/>QT-44"}
B -->|Có| X2["Không lưu.<br/>Ngoại lệ 3c"]:::x
B -->|Không| B2{"Sửa giảm thời hạn lưu trữ<br/>của loại đã có chứng từ?<br/>QT-44"}
B2 -->|Có| X6["Không lưu.<br/>Ngoại lệ 3h"]:::x
B2 -->|Không| B3{"Chọn 5 năm cho loại dùng<br/>trực tiếp để ghi sổ?<br/>QT-44"}
B3 -->|Có| X7["Không lưu.<br/>Ngoại lệ 3i"]:::x
B3 -->|Không| C{"Mẫu số gợi ý thiếu phần số thứ tự, thiếu năm, tháng<br/>theo chu kỳ, có tiền tố mà ô Tiền tố để trống,<br/>hoặc độ dài phần số ngoài 3 đến 10?<br/>QT-71"}
C -->|Có| X3["Không lưu, báo lỗi như 4.17.<br/>Ngoại lệ 3d"]:::x
C -->|Không| D{"Đánh dấu Mẫu tự thiết kế mà chưa có<br/>quy chế chủ đề Chứng từ?<br/>QT-45"}
D -->|Có| D1{"Hộp thoại cảnh báo:<br/>người dùng chọn gì?<br/>Ngoại lệ 3b. Loại dùng chung thì xét mọi công ty đang hoạt động<br/>QT-45 b"}
D1 -->|Khai báo quy chế| F
D1 -->|Vẫn lưu| D3["Ghi vào báo cáo ngoại lệ<br/>QT-85"]:::s --> F
D -->|Không| F["Lưu ở trạng thái Đang dùng, ghi nhật ký. Thêm mới thì tạo sẵn<br/>dòng quy định chung, Cần đính kèm mặc định Có, mở chi tiết.<br/>Sửa gợi ý đánh số chỉ dùng cho công ty chưa cấp số, Ngoại lệ 3e.<br/>Đổi thời hạn lưu trữ thì gửi thông báo kiểm soát<br/>QT-62, QT-73, QT-84"]:::s
F --> F2{"Đã chọn Khai báo quy chế?"}
F2 -->|Có| F3["Mở khai báo quy chế ở 4.7"]:::s --> E1([Kết thúc]):::e
F2 -->|Không| G["Người có quyền Sửa bật hoặc tắt Cần đính kèm<br/>ở dòng quy định chung hoặc quy định riêng của một công ty,<br/>nhập ghi chú, bấm Lưu<br/>QT-46"]:::u
G --> H{"Một công ty cần<br/>quy định khác?"}
H -->|Không| K
H -->|Có| I["Người có quyền Tạo bấm Thêm quy định riêng,<br/>chọn công ty, bật hoặc tắt Cần đính kèm"]:::u
I --> J{"Công ty đã có quy định riêng<br/>cho loại chứng từ này?<br/>QT-46"}
J -->|Có| X4["Không lưu.<br/>Ngoại lệ 5a"]:::x
J -->|Không| K["Lưu, ghi nhật ký, hiện câu báo. Mỗi lần đổi Cần đính kèm<br/>vào báo cáo ngoại lệ của tháng<br/>QT-46, QT-85"]:::s
K --> L["Khi ghi sổ ở FIN-13: dùng quy định riêng của công ty nếu có,<br/>không có thì quy định chung. Quy định chỉ quyết định nhãn Thiếu tệp,<br/>không chặn ghi sổ; tắt Cần đính kèm thì nhãn mất ngay<br/>QT-46"]:::s --> E2([Kết thúc]):::e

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

**Sơ đồ luồng: Ngừng dùng và xóa loại chứng từ**

```mermaid
flowchart TD
S([Người có quyền Xóa bấm Ngừng dùng<br/>hoặc Xóa trên một loại chứng từ]) --> A{"Loại là<br/>Phiếu kế toán?<br/>QT-76"}
A -->|Có| X1["Không ngừng dùng, không xóa.<br/>Ngoại lệ 3f. Ngừng dùng, bước 1a. Xóa, bước 2b"]:::x
A -->|Không| B{"Bấm nút nào?"}
B -->|Ngừng dùng| C["Hỏi xác nhận, chuyển Ngừng dùng, ghi nhật ký. Không chọn được<br/>khi lập chứng từ mới. Bấm Dùng lại thì về Đang dùng,<br/>không hỏi xác nhận. Hiện câu báo<br/>QT-02, QT-62, QT-93"]:::s --> E1([Kết thúc]):::e
B -->|Xóa| D{"Loại chứng từ<br/>đã được dùng?<br/>QT-02"}
D -->|Có| X2["Không xóa.<br/>Xóa, bước 2a"]:::x
D -->|Không| FQ{"Hỏi xác nhận xóa. Bấm Xóa?<br/>QT-93"}
FQ -->|Không| FN["Không xóa, không ghi nhật ký"]:::s --> E4([Kết thúc]):::e
FQ -->|Có| F["Xóa loại chứng từ cùng các quy định của nó,<br/>ghi nhật ký, hiện Đã xóa loại chứng từ<br/>QT-62"]:::s --> E2([Kết thúc]):::e

R([Người có quyền Xóa bấm Xóa<br/>trên dòng quy định riêng của một công ty]) --> RQ{"Hỏi xác nhận xóa. Bấm Xóa?<br/>QT-93"}
RQ -->|Không| RN["Không xóa, không ghi nhật ký"]:::s --> E5([Kết thúc]):::e
RQ -->|Có| R1["Công ty quay về quy định chung, ghi nhật ký,<br/>vào báo cáo ngoại lệ, hiện Đã xóa quy định riêng<br/>QT-62, QT-85"]:::s --> E3([Kết thúc]):::e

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
class R e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```
