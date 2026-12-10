# FIN-21: biểu đồ tuần tự

> File này viết tay, dựng từ đặc tả FIN-21 v1.16 (các file `uc-4-xx-*.md` cùng thư mục). Không phải bản chép: khi chép lại đặc tả, giữ file này và soát lại theo bản mới. Quy ước đọc như [sequences.md của FIN-01](../fin-01/sequences.md#cách-đọc).

Mới có biểu đồ cho use case 4.1. Các use case khác vẽ khi làm tới.

## 1. Ghi một dòng nhật ký

Use case 4.1, luồng chính. "Phân hệ" là code nghiệp vụ của bất kỳ phân hệ nào đang lưu một thay đổi; "Nhật ký" là phần ghi nhật ký dùng chung.

```mermaid
sequenceDiagram
    actor U as Người dùng hoặc việc tự chạy
    participant P as Phân hệ
    participant N as Nhật ký
    participant DB as Cơ sở dữ liệu

    U->>P: Thao tác, ví dụ bấm Lưu
    P->>P: Kiểm tra nghiệp vụ của riêng phân hệ
    alt Kiểm tra không đạt (2a)
        opt Lý do thuộc FIN-01 QT-34 h: thiếu quyền, khóa cứng, người cuối cùng, cặp vai trò cấm, Được kiêm nhiệm
            P->>N: Ghi dòng Bị từ chối: đường dẫn, việc bị từ chối, lý do
            N->>DB: Lưu dòng, dữ liệu nghiệp vụ không đổi
        end
        P-->>U: Từ chối theo câu báo của phân hệ
    else Đạt
        P->>DB: Mở một lần lưu
        P->>DB: Ghi thay đổi dữ liệu
        loop Mỗi bản ghi bị tác động một dòng, cùng mã truy vết (3a, QT-02)
            P->>N: Thao tác, phân hệ, loại đối tượng, bản ghi, giá trị trước, giá trị sau
            N->>N: Giữ giá trị trước, sau theo loại thao tác (QT-05)
            N->>N: Bỏ mật khẩu, mã phiên, thông tin xác thực (QT-34)
            N->>N: Che CCCD, mã số thuế, BHXH, số tài khoản, chỉ còn 4 số cuối (FIN-01 QT-21a)
            alt Người dùng thao tác
                N->>N: Ghi người thao tác, IP, trình duyệt và thiết bị, nguồn Người dùng thao tác
            else Hệ thống tự chạy (5a)
                N->>N: Để trống người thao tác, IP, thiết bị, ghi nguồn tương ứng (QT-08)
            end
            alt Dữ liệu của một công ty
                N->>N: Ghi công ty đó (QT-07)
            else Dữ liệu dùng chung (5b)
                N->>N: Để trống công ty
            end
            N->>DB: Lấy số thứ tự kế tiếp và mã kiểm tra của dòng liền trước
            N->>N: Tính mã kiểm tra từ nội dung dòng nối với mã của dòng trước (QT-33)
            N->>DB: Ghi dòng nhật ký trong cùng lần lưu
        end
        alt Ghi nhật ký lỗi (6a)
            DB-->>P: Hủy cả lần lưu, dữ liệu không đổi (QT-03)
            P-->>U: Báo không ghi được nhật ký nên thao tác chưa được thực hiện
        else Thành công
            P->>DB: Hoàn tất lần lưu: dữ liệu và dòng nhật ký cùng được lưu
            P-->>U: Kết quả
        end
    end
```

Dòng nhật ký chỉ ghi thêm: không có đường nào sửa hay xóa (QT-06). Việc xóa theo hạn lưu và kiểm tra chuỗi hằng đêm vẽ riêng khi làm tới.
