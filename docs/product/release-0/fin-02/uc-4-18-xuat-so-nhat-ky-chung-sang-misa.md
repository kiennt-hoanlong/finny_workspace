# FIN-02 UC 4.18 Xuất Sổ Nhật ký chung sang MISA (đã chuyển sang FIN-13)

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.18 Xuất Sổ Nhật ký chung sang MISA

Use case này đã chuyển sang FIN-13 FIN_But toan va so cai theo quyết định họp 10/12/2026 và không còn ở FIN-02. Việc xuất làm ngay ở màn hình Sổ nhật ký chung, FIN-13 mục 4.7, bước 11. FIN-02 FIN_Danh muc ke toan giữ quy tắc xuất (QT-89, QT-28 đến QT-30, QT-32) và bảng nội dung tệp xuất dưới đây. Giữ mã 4.18 và Bảng 4.18 để phân hệ khác còn trỏ tới.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xuất Sổ Nhật ký chung sang MISA (đã chuyển sang FIN-13) |
| Quy tắc áp dụng | QT-89 |

**Luồng chính**

1. Việc xuất làm ở FIN-13 mục 4.7, bước 11.

**Luồng ngoại lệ**

- Không có ở FIN-02; các ngoại lệ của việc xuất nằm ở FIN-13 mục 4.7.

**Bảng 4.18 Nội dung tệp xuất**

| STT | Trang, cột | Mô tả | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- |
| 1 | Trang 1, Ngày hạch toán | Ngày hạch toán của bút toán | Ngày, dạng ngày/tháng/năm | 12/01/2027 |
| 2 | Trang 1, **Ngày chứng từ** | Ngày chứng từ của bút toán | Ngày, dạng ngày/tháng/năm | 12/01/2027 |
| 3 | Trang 1, **Số chứng từ** | **Số bút toán** Finny | Chữ, tối đa 30 ký tự | BT-2027-00012 |
| 4 | Trang 1, Diễn giải | Diễn giải của **dòng bút toán** | Chữ | Thuê văn phòng tháng 1/2027 |
| 5 | Trang 1, Tài khoản Nợ, Tài khoản Có | Số hiệu tài khoản MISA sau khi đổi (QT-89 c). | Chữ, tối đa 20 ký tự | 6422, 1121 |
| 6 | Trang 1, Số tiền | Số tiền quy đổi của dòng | Số, đồng Việt Nam | 12.050.000 |
| 7 | Trang 1, Đối tượng | Mã **đối tác** của dòng, nếu có (QT-89 c) | Chữ | DT00125 |
| 8 | Trang 2 "Nhập tay vào MISA" | Mỗi bút toán có số bút toán, ngày hạch toán, diễn giải. Mỗi dòng có **tài khoản Finny**, bên Nợ hoặc Có, số tiền (QT-89 e) | Như trang 1, tài khoản là số hiệu Finny | BT-2027-00020, 31/01/2027, Nợ 8212 |
| 9 | Trang 1, Lượt xuất đầu tiên | Số lượt xuất đầu tiên chứa bút toán; để trống nếu bút toán chưa có trong lượt nào. Đặt sau các cột theo mẫu MISA (QT-89 j) | Số nguyên | 3 |
| 10 | Trang 3 "So với lượt trước" | Chỉ có khi kỳ đã có lượt xuất. Mỗi dòng có số bút toán, ngày hạch toán và một nhãn: Mới, Đã sửa (Cần xuất lại), Đã đảo hoặc Đã hủy (QT-89 j) | Chữ | BT-2027-00125, 28/03/2027, Mới |

Thứ tự và tên cột của trang 1 theo đúng mẫu tệp nhập chứng từ nghiệp vụ khác của MISA mà công ty đang dùng. Bảng trên chỉ nêu các thông tin bắt buộc phải có.


Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng**

```mermaid
flowchart TD
S([Xuất Sổ Nhật ký chung sang MISA]) --> A["Use case đã chuyển sang FIN-13 theo quyết định họp 10/12/2026.<br/>Việc xuất làm ở màn hình Sổ nhật ký chung, FIN-13 mục 4.7 bước 11.<br/>FIN-02 giữ quy tắc xuất và bảng nội dung tệp xuất<br/>QT-89"]:::s --> E1([Kết thúc]):::e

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
