# FIN-02: sơ đồ use case

> File này viết tay, dựng từ đặc tả FIN-02 v1.68 (các file `uc-4-xx-*.md` cùng thư mục). Không phải bản chép: khi chép lại đặc tả, giữ file này và soát lại theo bản mới.

Mục đích: nhìn một lần thấy ai làm được việc gì trên Finny ở phân hệ Danh mục kế toán. Luồng chi tiết, ngoại lệ và câu báo nằm trong file của từng use case.

## Mục lục

- [Cách đọc](#cách-đọc)
- [Tác nhân](#tác-nhân)
- [Tổng quan](#tổng-quan)
- [A. Hệ thống tài khoản](#a-hệ-thống-tài-khoản)
  - [1. Xem và tìm hệ thống tài khoản (4.1)](#1-xem-và-tìm-hệ-thống-tài-khoản-41)
  - [2. Xuất hệ thống tài khoản ra Excel (4.1)](#2-xuất-hệ-thống-tài-khoản-ra-excel-41)
  - [3. Thêm tài khoản con (4.2)](#3-thêm-tài-khoản-con-42)
  - [4. Sửa tài khoản (4.2)](#4-sửa-tài-khoản-42)
  - [5. Đổi mức kiểm soát lập tay của tài khoản (4.2)](#5-đổi-mức-kiểm-soát-lập-tay-của-tài-khoản-42)
  - [6. Ngừng dùng và dùng lại tài khoản (4.2)](#6-ngừng-dùng-và-dùng-lại-tài-khoản-42)
  - [7. Xóa tài khoản tạo nhầm (4.2)](#7-xóa-tài-khoản-tạo-nhầm-42)
- [B. Năm tài chính và kỳ kế toán](#b-năm-tài-chính-và-kỳ-kế-toán)
  - [8. Mở năm tài chính và sinh kỳ kế toán (4.3)](#8-mở-năm-tài-chính-và-sinh-kỳ-kế-toán-43)
  - [9. Sửa và xóa năm tài chính (4.3)](#9-sửa-và-xóa-năm-tài-chính-43)
  - [10. Điền và sửa ngày phát hành báo cáo tài chính năm (4.3)](#10-điền-và-sửa-ngày-phát-hành-báo-cáo-tài-chính-năm-43)
  - [11. Khóa kỳ kế toán (4.4)](#11-khóa-kỳ-kế-toán-44)
  - [12. Mở lại kỳ kế toán (4.4)](#12-mở-lại-kỳ-kế-toán-44)
  - [13. Xem lịch sử khóa kỳ và kiểm tra sổ (4.4)](#13-xem-lịch-sử-khóa-kỳ-và-kiểm-tra-sổ-44)
- [C. Báo cáo](#c-báo-cáo)
  - [14. Gắn tài khoản vào chỉ tiêu báo cáo (4.5)](#14-gắn-tài-khoản-vào-chỉ-tiêu-báo-cáo-45)
  - [15. Xem bảng nối chỉ tiêu lưu chuyển tiền và thử tra (4.19)](#15-xem-bảng-nối-chỉ-tiêu-lưu-chuyển-tiền-và-thử-tra-419)
  - [16. Thêm, sửa, xóa dòng nối lưu chuyển tiền (4.19)](#16-thêm-sửa-xóa-dòng-nối-lưu-chuyển-tiền-419)
- [D. Chính sách kế toán](#d-chính-sách-kế-toán)
  - [17. Khai báo quy chế hạch toán kế toán (4.7)](#17-khai-báo-quy-chế-hạch-toán-kế-toán-47)
  - [18. Đổi lựa chọn chính sách kế toán (4.7)](#18-đổi-lựa-chọn-chính-sách-kế-toán-47)
  - [19. Đổi tham số kiểm soát (4.7)](#19-đổi-tham-số-kiểm-soát-47)
  - [20. Đổi lựa chọn của Tổng giám đốc (4.7)](#20-đổi-lựa-chọn-của-tổng-giám-đốc-47)
- [E. Chi phí, chứng từ, định khoản](#e-chi-phí-chứng-từ-định-khoản)
  - [21. Thêm, sửa, xóa hạng mục chi phí (4.8)](#21-thêm-sửa-xóa-hạng-mục-chi-phí-48)
  - [22. Kích hoạt hạng mục chi phí (4.9)](#22-kích-hoạt-hạng-mục-chi-phí-49)
  - [23. Ngừng dùng và dùng lại hạng mục chi phí (4.9)](#23-ngừng-dùng-và-dùng-lại-hạng-mục-chi-phí-49)
  - [24. Khai báo dự án (4.15)](#24-khai-báo-dự-án-415)
  - [25. Khai báo hạng mục con của dự án (4.15)](#25-khai-báo-hạng-mục-con-của-dự-án-415)
  - [26. Khai báo loại chứng từ (4.10)](#26-khai-báo-loại-chứng-từ-410)
  - [27. Khai báo quy định đính kèm (4.10)](#27-khai-báo-quy-định-đính-kèm-410)
  - [28. Thiết lập quy tắc đánh số chứng từ (4.17)](#28-thiết-lập-quy-tắc-đánh-số-chứng-từ-417)
  - [29. Khai báo nghiệp vụ mẫu (4.11)](#29-khai-báo-nghiệp-vụ-mẫu-411)
  - [30. Khai báo tài khoản ngầm định (4.12)](#30-khai-báo-tài-khoản-ngầm-định-412)
- [F. Tiền](#f-tiền)
  - [31. Khai báo loại tiền (4.13)](#31-khai-báo-loại-tiền-413)
  - [34. Thêm nguồn tiền (4.16)](#34-thêm-nguồn-tiền-416)
  - [35. Sửa nguồn tiền và đổi người giữ quỹ (4.16)](#35-sửa-nguồn-tiền-và-đổi-người-giữ-quỹ-416)
  - [36. Ngừng dùng, dùng lại, xóa nguồn tiền (4.16)](#36-ngừng-dùng-dùng-lại-xóa-nguồn-tiền-416)
- [G. Nối tài khoản sang MISA](#g-nối-tài-khoản-sang-misa)
  - [37. Xem danh sách nối và thử quy tắc (4.6)](#37-xem-danh-sách-nối-và-thử-quy-tắc-46)
  - [38. Chọn tài khoản MISA cho tài khoản Finny (4.6)](#38-chọn-tài-khoản-misa-cho-tài-khoản-finny-46)
  - [39. Thêm và xóa quy tắc theo điều kiện (4.6)](#39-thêm-và-xóa-quy-tắc-theo-điều-kiện-46)
  - [40. Quản lý danh mục tài khoản MISA (4.6)](#40-quản-lý-danh-mục-tài-khoản-misa-46)
- [H. Xác nhận của Tổng giám đốc](#h-xác-nhận-của-tổng-giám-đốc)
  - [41. Xác nhận, từ chối và rút đề nghị (QT-83)](#41-xác-nhận-từ-chối-và-rút-đề-nghị-qt-83)
- [I. Hệ thống tự làm](#i-hệ-thống-tự-làm)
- [Việc làm kèm ở nhiều use case](#việc-làm-kèm-ở-nhiều-use-case)

## Cách đọc

- Ô bo tròn hai đầu là **tác nhân**. Ô chữ nhật bo góc là **việc** người đó làm; số `4.x` là use case trong đặc tả và là tên section trên Figma.
- Nét liền: tác nhân làm việc đó.
- Nét đứt `include`: việc ở gốc mũi tên luôn kéo theo việc ở đầu mũi tên.
- Nét đứt `extend`: việc ở gốc mũi tên chỉ xảy ra trong điều kiện ghi trên nhãn.
- Mermaid không có loại sơ đồ use case riêng, nên các sơ đồ dưới dùng flowchart với quy ước trên.

Tác nhân trong các sơ đồ gọi theo **quyền** trên hàng FIN-02 tại công ty đang làm việc, không theo chức vụ (QT-63); danh sách tác nhân và vai trò thật đứng sau mỗi quyền ở mục [Tác nhân](#tác-nhân). Với chức vụ thật: Kế toán trưởng làm mọi việc ở cả hai công ty; Tổng giám đốc Hoàn Long và Giám đốc Mindra mở lại kỳ, xác nhận thay đổi và đổi lựa chọn của Tổng giám đốc ở công ty mình; Quản trị viên không dùng phân hệ này.

Mọi màn hình đều cần quyền Xem. Mỗi chức năng có một sơ đồ riêng, đánh số 1 đến 41 (không có 32, 33) và xếp theo nhóm A đến H. Các sơ đồ không vẽ lại việc xem danh sách, trừ khi việc xem là một chức năng riêng. Việc ghi nhật ký có ở mọi thay đổi (QT-62); sơ đồ chỉ vẽ ở chỗ nhật ký ghi điều đặc biệt.

## Tác nhân

Phân hệ có ba loại tác nhân: người dùng (theo vai trò), hệ thống, và các bên ngoài phân hệ.

### Người dùng

Đặc tả gọi người dùng theo **quyền** trên hàng FIN-02 (QT-63), vì quản trị viên đổi được ma trận quyền. Bảng dưới là quyền nạp sẵn của từng vai trò lúc cài đặt (FIN-01 Bảng 4.11c, `DEFAULT_ROLE_PERMISSIONS` trong `packages/shared/src/permission.ts`), để biết thực tế ai đứng sau mỗi "Người có quyền …" trong các sơ đồ.

| Vai trò | Quyền nạp sẵn trên FIN-02 | Làm gì ở phân hệ này |
| --- | --- | --- |
| Kế toán | Xem, Tạo, Sửa, Xóa, Khóa kỳ, Xuất dữ liệu | Khai báo và sửa mọi danh mục, khóa kỳ, xuất ra Excel |
| Kế toán trưởng | như Kế toán, thêm Mở lại kỳ và Đổi chính sách | Mọi việc của Kế toán; mở lại kỳ; đổi lựa chọn chính sách, tham số kiểm soát, mức kiểm soát lập tay; phải được khai báo thì công ty mới khóa kỳ được (QT-66 f) |
| Tổng giám đốc (Hoàn Long), Giám đốc (Mindra) | Xem, Mở lại kỳ | Mở lại kỳ; xác nhận hoặc từ chối thay đổi chờ xác nhận (QT-83); đổi lựa chọn của Tổng giám đốc (QT-88, xét theo vai trò, không theo ma trận quyền); nhận thông báo kiểm soát và báo cáo ngoại lệ |
| Người lập phiếu | Xem | Chỉ xem danh mục |
| Quản lý | Xem | Chỉ xem danh mục |
| Xem báo cáo | Xem | Chỉ xem danh mục |
| Quản trị, Thủ quỹ, Nhân sự | không có | Không dùng phân hệ này; không thấy nhóm menu Danh mục |

Hai tác nhân không gắn với quyền:

- **Người đề nghị**: người đã gửi một thay đổi chờ Tổng giám đốc xác nhận. Chỉ người đó rút được đề nghị của mình (QT-83 c).
- **Người giữ quỹ**: người dùng được chọn làm người giữ quỹ của một nguồn tiền (QT-80). Ở FIN-02 chỉ là người được khai báo, không thao tác gì.

### Hệ thống

| Tác nhân | Làm gì |
| --- | --- |
| Hệ thống (bộ chạy việc nền) | Chạy các việc theo lịch ở nhóm I; ghi nhật ký; gửi thông báo kiểm soát |
| Đội phát triển | Nạp dữ liệu sẵn một lần lúc cài đặt |

### Bên ngoài phân hệ

| Tác nhân | Quan hệ với FIN-02 |
| --- | --- |
| FIN-01 Quản trị và phân quyền | Cho công ty, người dùng, vai trò, ma trận quyền, phòng ban |
| FIN-03 Danh bạ đối tác | Cho khách hàng của dự án và đối tượng công nợ trong điều kiện nối MISA |
| FIN-13 Bút toán và sổ cái | Đọc mọi danh mục khi lập bút toán; cấp số chứng từ theo quy tắc đánh số khai ở FIN-02 (bộ đếm số thuộc FIN-13); chạy kiểm tra sổ và đối soát số dư khi khóa kỳ; nhập bút toán từ tệp MISA và xuất Sổ Nhật ký chung theo bảng nối MISA |
| FIN-14 Báo cáo tài chính | Đọc chỉ tiêu báo cáo và dòng gắn tài khoản (từ release sau) |
| FIN-21 | Có màn hình "Xác nhận của Tổng giám đốc" và báo cáo ngoại lệ hằng tháng |
| FIN-05 Hệ thống phiếu | Đọc hạng mục chi phí, hồ sơ bắt buộc, tài khoản ngầm định khi lập chứng từ (từ Release 1) |
| Lark và email | Kênh gửi thông báo kiểm soát tới Tổng giám đốc |
| MISA | Phần mềm kế toán đang dùng; Finny không gọi thẳng MISA, chỉ trao đổi qua tệp ở FIN-13 |

Các sơ đồ dưới chỉ vẽ người dùng và hệ thống. Bên ngoài phân hệ không vẽ thành tác nhân vì họ không khởi động use case nào của FIN-02.

## Tổng quan

```mermaid
flowchart LR
    NX(["Người có quyền Xem"])
    GHI(["Người có quyền<br/>Tạo, Sửa, Xóa"])
    KK(["Người có quyền<br/>Khóa kỳ"])
    KM(["Người có quyền<br/>Mở lại kỳ"])
    KD(["Người có quyền<br/>Đổi chính sách"])
    KTT(["Kế toán trưởng"])
    TGD(["Tổng giám đốc"])
    HT(["Hệ thống"])

    subgraph FINNY ["Finny · FIN-02"]
        subgraph A ["A. Hệ thống tài khoản"]
            UC1("4.1 Xem và tìm hệ thống tài khoản")
            UC2("4.2 Thêm, sửa, ngừng dùng tài khoản")
        end
        subgraph B ["B. Năm tài chính và kỳ kế toán"]
            UC3("4.3 Mở năm tài chính, sinh kỳ")
            UC4("4.4 Khóa và mở lại kỳ")
        end
        subgraph C ["C. Báo cáo"]
            UC5("4.5 Gắn tài khoản vào chỉ tiêu báo cáo")
            UC19("4.19 Bảng nối chỉ tiêu lưu chuyển tiền")
        end
        subgraph D ["D. Chính sách kế toán"]
            UC7("4.7 Quy chế, lựa chọn chính sách")
        end
        subgraph E ["E. Chi phí, chứng từ, định khoản"]
            UC8("4.8 Thêm và sửa hạng mục chi phí")
            UC9("4.9 Kích hoạt, ngừng dùng hạng mục")
            UC15("4.15 Khai báo dự án")
            UC10("4.10 Loại chứng từ, quy định đính kèm")
            UC17("4.17 Quy tắc đánh số chứng từ")
            UC11("4.11 Nghiệp vụ mẫu")
            UC12("4.12 Tài khoản ngầm định")
        end
        subgraph F ["F. Tiền"]
            UC13("4.13 Loại tiền")
            UC16("4.16 Khai báo nguồn tiền")
        end
        subgraph H ["G. Nối sang MISA"]
            UC6("4.6 Nối tài khoản sang MISA")
        end
    end
    X18("4.18 Xuất Sổ Nhật ký chung sang MISA<br/>(đã chuyển sang FIN-13 mục 4.7)")

    NX --- UC1
    NX --- UC4
    NX --- UC19
    NX --- UC6
    GHI --- UC2
    GHI --- UC6
    GHI --- UC3
    GHI --- UC5
    GHI --- UC19
    GHI --- UC7
    GHI --- UC8
    GHI --- UC9
    GHI --- UC15
    GHI --- UC10
    GHI --- UC17
    GHI --- UC11
    GHI --- UC12
    GHI --- UC13
    GHI --- UC16
    KK --- UC4
    KM --- UC4
    KD --- UC2
    KD --- UC7
    KTT --- UC3
    TGD --- UC3
    TGD --- UC4
    TGD --- UC7
    TGD --- UC16
    HT --- UC4
```

Ba quyền Tạo, Sửa, Xóa gộp thành một tác nhân ở sơ đồ này cho gọn; các sơ đồ theo chức năng ở dưới tách riêng từng quyền. Use case 4.18 không còn ở FIN-02: nút xuất nằm ở màn hình Sổ nhật ký chung của FIN-13, FIN-02 chỉ giữ QT-89 và bảng nội dung tệp xuất.

## A. Hệ thống tài khoản

### 1. Xem và tìm hệ thống tài khoản (4.1)

```mermaid
flowchart LR
    NX(["Người có quyền Xem"])
    XD(["Người có quyền<br/>Xuất dữ liệu"])

    subgraph UC ["Xem và tìm hệ thống tài khoản"]
        m("Xem cây tài khoản,<br/>lọc và tìm")
        s1("Tính Được hạch toán<br/>theo công ty đang làm việc")
        e1("Xem chi tiết một tài khoản<br/>và lịch sử thay đổi")
        e2("Xuất ra Excel")
    end

    NX --- m
    NX --- e1
    XD --- e2
    m -.->|include| s1
    e1 -.->|"extend: bấm vào một dòng"| m
    e2 -.->|"extend: từ màn hình danh sách"| m
```

Cây gồm tài khoản dùng chung và tài khoản riêng của công ty đang làm việc; đổi công ty thì cây đổi theo (QT-01, QT-07).

### 2. Xuất hệ thống tài khoản ra Excel (4.1)

```mermaid
flowchart LR
    XD(["Người có quyền<br/>Xuất dữ liệu"])

    subgraph UC ["Xuất hệ thống tài khoản ra Excel"]
        m("Xuất ra Excel")
        s1("Lấy đúng dòng và cột đang lọc")
        s2("Ghi nhật ký Xuất dữ liệu")
    end

    XD --- m
    m -.->|include| s1
    m -.->|include| s2
```

Bộ lọc không còn dòng nào hoặc lập tệp lỗi thì không có tệp và không ghi nhật ký (4.1 ngoại lệ 6a, 6b).

### 3. Thêm tài khoản con (4.2)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])

    subgraph UC ["Thêm tài khoản con"]
        m("Thêm tài khoản chi tiết<br/>dùng chung hoặc riêng")
        s1("Điền sẵn theo tài khoản cấp trên")
        s2("Kiểm số hiệu không trùng")
        s3("Ghi nhật ký")
        e1("Cảnh báo chưa có quy chế<br/>chủ đề Tài khoản")
    end

    KT --- m
    m -.->|include| s1
    m -.->|include| s2
    m -.->|include| s3
    e1 -.->|"extend: công ty chưa có quy chế"| m
```

Tài khoản chuẩn theo Thông tư 99 được nạp sẵn; người dùng chỉ mở thêm tài khoản chi tiết (QT-05, QT-06).

### 4. Sửa tài khoản (4.2)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])
    TGD(["Tổng giám đốc"])

    subgraph UC ["Sửa tài khoản"]
        m("Sửa tài khoản")
        s1("Ghi nhật ký giá trị trước và sau")
        e1("Bật chiều theo dõi<br/>cho các tài khoản con")
        e2("Chọn quy chế làm căn cứ,<br/>gửi thông báo kiểm soát")
    end

    KS --- m
    m -.->|include| s1
    e1 -.->|"extend: bật thêm chiều theo dõi"| m
    e2 -.->|"extend: bỏ Khóa ghi sổ"| m
    e2 ---|"người nhận"| TGD
```

Tài khoản đã có bút toán thì không đổi các đặc điểm chính (QT-09).

### 5. Đổi mức kiểm soát lập tay của tài khoản (4.2)

```mermaid
flowchart LR
    KD(["Người có quyền<br/>Đổi chính sách"])
    TGD(["Tổng giám đốc"])

    subgraph UC ["Đổi mức kiểm soát lập tay của tài khoản"]
        m("Đổi mức kiểm soát lập tay")
        s1("Kiểm tài khoản con không<br/>lỏng hơn tài khoản cấp trên")
        s2("Gửi thông báo kiểm soát")
        s3("Đưa vào báo cáo ngoại lệ")
    end

    KD --- m
    m -.->|include| s1
    m -.->|include| s2
    m -.->|include| s3
    s2 ---|"người nhận"| TGD
```

Quyền Sửa không đủ để đổi mức này (QT-63 c, QT-81).

### 6. Ngừng dùng và dùng lại tài khoản (4.2)

```mermaid
flowchart LR
    KX(["Người có quyền Xóa"])

    subgraph UC ["Ngừng dùng và dùng lại tài khoản"]
        m("Ngừng dùng tài khoản")
        m2("Dùng lại tài khoản")
        s1("Kiểm tài khoản con, số dư,<br/>danh mục đang dùng")
        s2("Kiểm tài khoản cấp trên<br/>đang Đang dùng")
        s3("Ghi nhật ký")
    end

    KX --- m
    KX --- m2
    m -.->|include| s1
    m2 -.->|include| s2
    m -.->|include| s3
    m2 -.->|include| s3
```

Tài khoản đã dùng thì không xóa, chỉ ngừng dùng (QT-02, QT-10).

### 7. Xóa tài khoản tạo nhầm (4.2)

```mermaid
flowchart LR
    KX(["Người có quyền Xóa"])

    subgraph UC ["Xóa tài khoản tạo nhầm"]
        m("Xóa tài khoản")
        s1("Kiểm tài khoản chưa được dùng")
        s2("Ghi nhật ký")
    end

    KX --- m
    m -.->|include| s1
    m -.->|include| s2
```

Xóa xong, tài khoản cấp trên hết tài khoản con thì được hạch toán trở lại.

## B. Năm tài chính và kỳ kế toán

### 8. Mở năm tài chính và sinh kỳ kế toán (4.3)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KTT(["Kế toán trưởng"])

    subgraph UC ["Mở năm tài chính và sinh kỳ kế toán"]
        m("Mở năm tài chính")
        s1("Sinh các kỳ tháng của năm")
        s2("Kiểm năm nối tiếp năm trước")
        e1("Chọn kỳ đầu tiên dùng Finny")
    end

    KT --- m
    KTT --- e1
    m -.->|include| s1
    m -.->|include| s2
    e1 -.->|"extend: năm đầu tiên của công ty"| m
```

Đây là việc khai báo kỳ kế toán: người dùng không tạo từng kỳ, hệ thống sinh các kỳ tháng khi mở năm.

### 9. Sửa và xóa năm tài chính (4.3)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Sửa và xóa năm tài chính"]
        m("Sửa năm tài chính")
        m2("Xóa năm tài chính")
        s1("Ghi nhật ký")
    end

    KS --- m
    KX --- m2
    m -.->|include| s1
    m2 -.->|include| s1
```

Năm đã dùng thì không xóa (QT-02).

### 10. Điền và sửa ngày phát hành báo cáo tài chính năm (4.3)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])

    subgraph UC ["Điền và sửa ngày phát hành báo cáo tài chính năm"]
        m("Điền ngày phát hành<br/>báo cáo tài chính năm")
        s1("Gửi thông báo kiểm soát")
        e1("Xác nhận hoặc từ chối<br/>đề nghị sửa ngày phát hành")
        e2("Rút đề nghị")
    end

    KS --- m
    TGD --- e1
    DN --- e2
    m -.->|include| s1
    s1 ---|"người nhận"| TGD
    e1 -.->|"extend: sửa ngày đã điền"| m
    e2 -.->|"extend: đề nghị đang chờ"| m
```

Điền lần đầu có hiệu lực ngay; sửa ngày đã điền phải chờ Tổng giám đốc xác nhận (QT-83, QT-87).

### 11. Khóa kỳ kế toán (4.4)

```mermaid
flowchart LR
    KK(["Người có quyền<br/>Khóa kỳ"])
    TGD(["Tổng giám đốc"])

    subgraph UC ["Khóa kỳ kế toán"]
        m("Khóa kỳ")
        s1("Chạy đối soát số dư")
        s2("Kiểm các điều kiện khóa kỳ")
        s3("Tính mã kiểm tra sổ")
        s4("Ghi lịch sử khóa kỳ")
        s5("Gửi thông báo kiểm soát")
        e1("Cảnh báo còn dòng tiền<br/>Chưa phân loại")
    end

    KK --- m
    m -.->|include| s1
    m -.->|include| s2
    m -.->|include| s3
    m -.->|include| s4
    m -.->|include| s5
    s5 ---|"người nhận"| TGD
    e1 -.->|"extend: kỳ còn dòng tiền chưa có chỉ tiêu"| m
```

Đây là việc đóng kỳ. Kỳ chỉ khóa được khi thỏa mọi điều kiện của QT-66; hệ thống kiểm hết rồi báo một lượt. Cảnh báo dòng tiền không chặn khóa kỳ (QT-92).

### 12. Mở lại kỳ kế toán (4.4)

```mermaid
flowchart LR
    KM(["Người có quyền<br/>Mở lại kỳ"])
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])

    subgraph UC ["Mở lại kỳ kế toán"]
        m("Mở lại kỳ đã khóa sau cùng")
        s1("Ghi lịch sử mở lại kèm lý do")
        s2("Gửi thông báo kiểm soát")
        e1("Xác nhận hoặc từ chối<br/>mở lại kỳ")
        e2("Rút đề nghị mở lại kỳ")
    end

    KM --- m
    TGD --- e1
    DN --- e2
    m -.->|include| s1
    m -.->|include| s2
    s2 ---|"người nhận"| TGD
    e1 -.->|"extend: năm đã phát hành báo cáo tài chính,<br/>người mở không phải Tổng giám đốc"| m
    e2 -.->|"extend: đề nghị đang chờ"| m
```

Chỉ mở lại được kỳ đã khóa sau cùng (QT-20.1). Quyền Mở lại kỳ tách khỏi quyền Khóa kỳ (QT-67).

### 13. Xem lịch sử khóa kỳ và kiểm tra sổ (4.4)

```mermaid
flowchart LR
    NX(["Người có quyền Xem"])
    TGD(["Tổng giám đốc"])

    subgraph UC ["Xem lịch sử khóa kỳ và kiểm tra sổ"]
        m("Xem lịch sử khóa, mở lại")
        m2("Kiểm tra sổ của kỳ đã khóa")
        s1("Tính lại mã, so với mã lúc khóa")
        e1("Gửi thông báo kiểm soát")
    end

    NX --- m
    NX --- m2
    m2 -.->|include| s1
    e1 -.->|"extend: mã không khớp"| m2
    e1 ---|"người nhận"| TGD
```

Mã kiểm tra sổ đổi nghĩa là sổ của kỳ đã bị đổi sau khi khóa (QT-22).

## C. Báo cáo

### 14. Gắn tài khoản vào chỉ tiêu báo cáo (4.5)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Gắn tài khoản vào chỉ tiêu báo cáo"]
        m("Thêm dòng gắn tài khoản<br/>vào chỉ tiêu B01, B02, B03")
        m2("Sửa dòng gắn")
        m3("Xóa dòng gắn")
        s1("Kiểm cách lấy số hợp với<br/>tính chất số dư")
        s2("Kiểm dòng gắn không trùng")
        s3("Đưa vào báo cáo ngoại lệ")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
    m2 -.->|include| s1
    m -.->|include| s2
    m -.->|include| s3
    m2 -.->|include| s3
    m3 -.->|include| s3
```

Mẫu báo cáo và chỉ tiêu được nạp sẵn, không thêm, không xóa (QT-24). Chỉ tiêu B03 có dòng gắn nạp sẵn thì không thêm, sửa, xóa dòng ở đây (QT-91).

### 15. Xem bảng nối chỉ tiêu lưu chuyển tiền và thử tra (4.19)

```mermaid
flowchart LR
    NX(["Người có quyền Xem"])

    subgraph UC ["Xem bảng nối chỉ tiêu lưu chuyển tiền và thử tra"]
        m("Xem bảng nối")
        m2("Thử tra một dòng tiền")
    end

    NX --- m
    NX --- m2
```

Thử tra chỉ để xem dòng tiền sẽ vào chỉ tiêu nào, không lưu gì.

### 16. Thêm, sửa, xóa dòng nối lưu chuyển tiền (4.19)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Thêm, sửa, xóa dòng nối lưu chuyển tiền"]
        m("Thêm dòng nối")
        m2("Đổi chỉ tiêu của dòng")
        m3("Xóa dòng tự thêm")
        s1("Kiểm không trùng chiều, tài khoản<br/>đối ứng, nghiệp vụ mẫu")
        s2("Đưa vào báo cáo ngoại lệ")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
    m -.->|include| s2
    m2 -.->|include| s2
    m3 -.->|include| s2
```

Dòng nạp sẵn chỉ đổi được chỉ tiêu, không xóa (QT-90).

## D. Chính sách kế toán

### 17. Khai báo quy chế hạch toán kế toán (4.7)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Khai báo quy chế hạch toán kế toán"]
        m("Thêm quy chế")
        m2("Sửa quy chế")
        m3("Xóa quy chế")
        s1("Giữ lại tệp cũ")
        s2("Ghi nhật ký")
    end

    KT --- m
    KS --- m2
    KX --- m3
    s1 -.->|"extend: thay tệp đính kèm"| m2
    m -.->|include| s2
    m2 -.->|include| s2
    m3 -.->|include| s2
```

Quy chế là căn cứ cho lựa chọn chính sách khác luật và cho việc bỏ Khóa ghi sổ (QT-34, QT-35, QT-11).

### 18. Đổi lựa chọn chính sách kế toán (4.7)

```mermaid
flowchart LR
    KD(["Người có quyền<br/>Đổi chính sách"])
    TGD(["Tổng giám đốc"])

    subgraph UC ["Đổi lựa chọn chính sách kế toán"]
        m("Áp dụng lựa chọn cho năm,<br/>đổi lựa chọn chính sách")
        s1("Kiểm giá trị khác luật<br/>phải có quy chế")
        e1("Gửi thông báo kiểm soát")
        s2("Đưa vào báo cáo ngoại lệ")
    end

    KD --- m
    m -.->|include| s1
    m -.->|include| s2
    e1 -.->|"extend: giá trị khác giá trị nạp sẵn theo luật"| m
    e1 ---|"người nhận"| TGD
```

Mỗi công ty, mỗi năm, mỗi lựa chọn chỉ có một giá trị (QT-35).

### 19. Đổi tham số kiểm soát (4.7)

```mermaid
flowchart LR
    KD(["Người có quyền<br/>Đổi chính sách"])
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])

    subgraph UC ["Đổi tham số kiểm soát"]
        m("Đổi tham số kiểm soát")
        s1("Gửi thông báo kiểm soát")
        e1("Xác nhận hoặc từ chối<br/>tham số mới")
        e2("Rút đề nghị")
    end

    KD --- m
    TGD --- e1
    DN --- e2
    m -.->|include| s1
    s1 ---|"người nhận"| TGD
    e1 -.->|"extend: đang bật Tổng giám đốc<br/>xác nhận khi đổi ngưỡng"| m
    e2 -.->|"extend: đề nghị đang chờ"| m
```

Tham số kiểm soát khai theo công ty, dùng cho mọi năm (QT-82).

### 20. Đổi lựa chọn của Tổng giám đốc (4.7)

```mermaid
flowchart LR
    TGD(["Tổng giám đốc"])

    subgraph UC ["Đổi lựa chọn của Tổng giám đốc"]
        m("Đổi lựa chọn của Tổng giám đốc")
        s1("Ghi nhật ký Đổi chính sách")
        s2("Gửi thông báo kiểm soát cho<br/>Tổng giám đốc và Kế toán trưởng")
        s3("Đưa vào báo cáo ngoại lệ")
    end

    TGD --- m
    m -.->|include| s1
    m -.->|include| s2
    m -.->|include| s3
```

Chỉ người đang giữ vai trò Tổng giám đốc tại công ty đổi được, không xét ma trận quyền, có hiệu lực ngay (QT-88).

## E. Chi phí, chứng từ, định khoản

### 21. Thêm, sửa, xóa hạng mục chi phí (4.8)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])
    XD(["Người có quyền<br/>Xuất dữ liệu"])

    subgraph UC ["Thêm, sửa, xóa hạng mục chi phí"]
        m("Thêm nhóm, hạng mục")
        m2("Sửa hạng mục")
        m3("Xóa hạng mục")
        s1("Kiểm mã và tên không trùng,<br/>không gần trùng")
        s2("Kiểm tính chất, yếu tố chi phí,<br/>tài khoản gợi ý")
        s3("Khai báo hồ sơ phải có")
        e1("Xuất ra Excel")
    end

    KT --- m
    KS --- m2
    KX --- m3
    XD --- e1
    m -.->|include| s1
    m2 -.->|include| s1
    m -.->|include| s2
    m2 -.->|include| s2
    m -.->|include| s3
    e1 -.->|"extend: từ màn hình danh sách"| m
```

Hạng mục mới ở trạng thái Chưa kích hoạt (QT-38 đến QT-42).

### 22. Kích hoạt hạng mục chi phí (4.9)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])

    subgraph UC ["Kích hoạt hạng mục chi phí"]
        m("Kích hoạt hạng mục")
        s1("Kiểm đủ căn cứ pháp lý, điều kiện<br/>được trừ, hồ sơ bắt buộc")
    end

    KS --- m
    m -.->|include| s1
```

Hạng mục chỉ chọn được trên chứng từ sau khi kích hoạt (QT-41).

### 23. Ngừng dùng và dùng lại hạng mục chi phí (4.9)

```mermaid
flowchart LR
    KX(["Người có quyền Xóa"])

    subgraph UC ["Ngừng dùng và dùng lại hạng mục chi phí"]
        m("Ngừng dùng hạng mục")
        m2("Dùng lại hạng mục")
        s1("Kiểm đủ điều kiện như khi kích hoạt")
    end

    KX --- m
    KX --- m2
    m2 -.->|include| s1
```

Hạng mục cố định Chi phí cho dự án không ngừng dùng được (QT-38 d).

### 24. Khai báo dự án (4.15)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Khai báo dự án"]
        m("Thêm dự án")
        m2("Sửa dự án")
        m3("Đóng dự án, dùng lại, xóa")
        s1("Kiểm mã không trùng trong công ty")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
```

Dự án đã dùng thì không xóa, chỉ đóng (QT-57, QT-58).

### 25. Khai báo hạng mục con của dự án (4.15)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Khai báo hạng mục con của dự án"]
        m("Thêm hạng mục con")
        m2("Sửa hạng mục con")
        m3("Ngừng dùng, dùng lại, xóa")
        s1("Kiểm dự án có khách hàng<br/>và Đang thực hiện")
        s2("Kiểm mã, tên không trùng<br/>trong dự án")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
    m -.->|include| s2
```

Hạng mục con thuộc đúng một dự án và thừa hưởng từ hạng mục Chi phí cho dự án (QT-39 d, QT-40).

### 26. Khai báo loại chứng từ (4.10)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])
    TGD(["Tổng giám đốc"])

    subgraph UC ["Khai báo loại chứng từ"]
        m("Thêm loại chứng từ")
        m2("Sửa loại chứng từ")
        m3("Ngừng dùng, dùng lại, xóa")
        e1("Gửi thông báo kiểm soát")
        e2("Cảnh báo chưa có quy chế")
    end

    KT --- m
    KS --- m2
    KX --- m3
    e1 -.->|"extend: đổi thời hạn lưu trữ"| m2
    e1 ---|"người nhận"| TGD
    e2 -.->|"extend: loại chứng từ tự thiết kế,<br/>công ty chưa có quy chế"| m
```

Loại chứng từ Phiếu kế toán được nạp sẵn (QT-76).

### 27. Khai báo quy định đính kèm (4.10)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])

    subgraph UC ["Khai báo quy định đính kèm"]
        m("Thêm quy định riêng<br/>của công ty")
        m2("Sửa quy định đính kèm")
        s1("Đưa vào báo cáo ngoại lệ")
    end

    KT --- m
    KS --- m2
    m -.->|include| s1
    m2 -.->|include| s1
```

Quy định riêng của công ty được xét trước quy định dùng chung.

### 28. Thiết lập quy tắc đánh số chứng từ (4.17)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Thiết lập quy tắc đánh số chứng từ"]
        m("Thiết lập cách đánh số<br/>chứng từ và số bút toán")
        m2("Xóa quy tắc chưa dùng")
        e1("Đổi từ ngày")
        s1("Đưa vào báo cáo ngoại lệ")
    end

    KS --- m
    KX --- m2
    KS --- e1
    e1 -.->|"extend: quy tắc đã khóa vì đã cấp số"| m
    m -.->|include| s1
```

Số chứng từ không trùng và liên tục trong mỗi chu kỳ; khóa kỳ cuối chu kỳ thì dãy số đóng lại (QT-74).

### 29. Khai báo nghiệp vụ mẫu (4.11)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Khai báo nghiệp vụ mẫu"]
        m("Thêm nghiệp vụ mẫu")
        m2("Sửa nghiệp vụ mẫu")
        m3("Ngừng dùng, dùng lại, xóa")
        s1("Kiểm mỗi dòng đủ<br/>tài khoản Nợ và Có")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
    m2 -.->|include| s1
```

56 nghiệp vụ nạp sẵn sửa được, ngừng dùng được, không xóa được (QT-48, QT-49).

### 30. Khai báo tài khoản ngầm định (4.12)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Khai báo tài khoản ngầm định"]
        m("Thêm tài khoản ngầm định")
        m2("Sửa tài khoản ngầm định")
        m3("Ngừng dùng, dùng lại")
        s1("Kiểm không trùng công ty, loại chứng từ,<br/>loại nghiệp vụ, vai trò dòng")
        s2("Đưa vào báo cáo ngoại lệ")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
    m2 -.->|include| s1
    m2 -.->|include| s2
```

Đổi tài khoản ngầm định chỉ áp dụng cho chứng từ lập sau lúc đổi (QT-50).

## F. Tiền

### 31. Khai báo loại tiền (4.13)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Khai báo loại tiền"]
        m("Thêm loại tiền")
        m2("Sửa loại tiền")
        m3("Ngừng dùng, dùng lại, xóa")
    end

    KT --- m
    KS --- m2
    KX --- m3
```

Loại tiền dùng chung cả nhóm.

Chức năng 32 (ngân hàng lấy tỷ giá) và 33 (nhập và thay tỷ giá) đã bỏ ngày 16/12/2026: không có danh mục tỷ giá, tỷ giá tính từ số tiền Việt chia số tiền ngoại tệ trên bút toán ở FIN-13. Số chức năng giữ nguyên để các tài liệu khác dẫn tới không lệch.

### 34. Thêm nguồn tiền (4.16)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])

    subgraph UC ["Thêm nguồn tiền"]
        m("Thêm nguồn tiền")
        s1("Gửi đề nghị chờ xác nhận")
        s2("Xác nhận hoặc từ chối")
        e1("Rút đề nghị")
    end

    KT --- m
    TGD --- s2
    DN --- e1
    m -.->|include| s1
    s1 -.->|include| s2
    e1 -.->|"extend: đề nghị đang chờ"| s1
```

Nguồn tiền chỉ dùng được sau khi Tổng giám đốc xác nhận; việc xác nhận làm trên màn hình của FIN-21 (QT-59, QT-83).

### 35. Sửa nguồn tiền và đổi người giữ quỹ (4.16)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])

    subgraph UC ["Sửa nguồn tiền và đổi người giữ quỹ"]
        m("Sửa nguồn tiền")
        m2("Đổi người giữ quỹ")
        s1("Gửi thông báo kiểm soát")
        s2("Xác nhận hoặc từ chối")
        e1("Rút đề nghị")
    end

    KS --- m
    KS --- m2
    TGD --- s2
    DN --- e1
    m -.->|include| s1
    s1 ---|"người nhận"| TGD
    m2 -.->|include| s2
    e1 -.->|"extend: đề nghị đang chờ"| m2
```

Mỗi nguồn tiền bắt buộc có một người giữ quỹ (QT-80).

### 36. Ngừng dùng, dùng lại, xóa nguồn tiền (4.16)

```mermaid
flowchart LR
    KX(["Người có quyền Xóa"])
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])

    subgraph UC ["Ngừng dùng, dùng lại, xóa nguồn tiền"]
        m("Ngừng dùng, dùng lại<br/>nguồn tiền")
        m2("Xóa nguồn tiền chưa dùng")
        s2("Xác nhận hoặc từ chối")
        e1("Rút đề nghị")
    end

    KX --- m
    KX --- m2
    TGD --- s2
    DN --- e1
    m -.->|include| s2
    e1 -.->|"extend: đề nghị đang chờ"| m
```

Ngừng dùng và dùng lại nguồn tiền chỉ có hiệu lực sau khi Tổng giám đốc xác nhận (QT-83).

## G. Nối tài khoản sang MISA

### 37. Xem danh sách nối và thử quy tắc (4.6)

```mermaid
flowchart LR
    NX(["Người có quyền Xem"])
    XD(["Người có quyền<br/>Xuất dữ liệu"])

    subgraph UC ["Xem danh sách nối và thử quy tắc"]
        m("Xem danh sách nối,<br/>lọc và tìm")
        m2("Thử quy tắc")
        e1("Xuất ra Excel")
    end

    NX --- m
    NX --- m2
    XD --- e1
    e1 -.->|"extend: từ màn hình danh sách"| m
```

Thử quy tắc chỉ để xem tài khoản MISA sẽ nhận số liệu, không lưu gì.

### 38. Chọn tài khoản MISA cho tài khoản Finny (4.6)

```mermaid
flowchart LR
    KS(["Người có quyền Sửa"])

    subgraph UC ["Chọn tài khoản MISA cho tài khoản Finny"]
        m("Chọn tài khoản MISA: dùng gợi ý,<br/>chọn khác, hoặc Không chuyển")
        s1("Ghi người chọn, thời điểm chọn")
        s2("Đưa vào báo cáo ngoại lệ")
        e1("Đổi quy tắc từ ngày")
    end

    KS --- m
    KS --- e1
    m -.->|include| s1
    m -.->|include| s2
    e1 -.->|"extend: quy tắc đã dùng cho<br/>bút toán đã vào MISA"| m
```

Quy tắc đã dùng thì không sửa, không xóa, chỉ đổi từ ngày (QT-30, QT-32).

### 39. Thêm và xóa quy tắc theo điều kiện (4.6)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Thêm và xóa quy tắc theo điều kiện"]
        m("Thêm quy tắc theo điều kiện")
        m2("Xóa quy tắc chưa dùng")
        s1("Kiểm quy tắc không trùng")
        s2("Kiểm không xóa quy tắc<br/>ngầm định duy nhất")
    end

    KT --- m
    KX --- m2
    m -.->|include| s1
    m2 -.->|include| s2
```

Điều kiện gồm hạng mục chi phí, phòng ban, đối tượng công nợ, loại tiền (QT-28, QT-31).

### 40. Quản lý danh mục tài khoản MISA (4.6)

```mermaid
flowchart LR
    KT(["Người có quyền Tạo"])
    KS(["Người có quyền Sửa"])
    KX(["Người có quyền Xóa"])

    subgraph UC ["Quản lý danh mục tài khoản MISA"]
        m("Thêm tài khoản MISA")
        m2("Sửa tài khoản MISA")
        m3("Ngừng dùng, dùng lại, xóa")
        s1("Kiểm mã không trùng")
        s2("Kiểm không còn quy tắc<br/>Đang dùng trỏ tới")
    end

    KT --- m
    KS --- m2
    KX --- m3
    m -.->|include| s1
    m3 -.->|include| s2
```

Danh mục nạp sẵn theo Thông tư 133; kế toán sửa cho khớp với tài khoản đang mở trên MISA (QT-27). Dựng từ đặc tả v1.68, soát lại khi có v1.70.

## H. Xác nhận của Tổng giám đốc

### 41. Xác nhận, từ chối và rút đề nghị (QT-83)

```mermaid
flowchart LR
    TGD(["Tổng giám đốc"])
    DN(["Người đề nghị"])
    HT(["Hệ thống"])

    subgraph UC ["Xác nhận, từ chối và rút đề nghị"]
        m("Xác nhận hoặc từ chối đề nghị")
        m2("Rút đề nghị đang chờ")
        s1("Áp thay đổi vào danh mục")
        s2("Báo kết quả cho người đề nghị")
        s3("Nhắc lại đề nghị chờ quá hạn")
    end

    TGD --- m
    DN --- m2
    HT --- s3
    s1 -.->|"extend: xác nhận"| m
    m -.->|include| s2
    s3 ---|"người nhận"| TGD
```

Dùng chung cho sửa ngày phát hành (4.3), mở lại kỳ (4.4), tham số kiểm soát (4.7) và nguồn tiền (4.16). Người xác nhận luôn khác người đề nghị. Màn hình xác nhận thuộc FIN-21.

## I. Hệ thống tự làm

```mermaid
flowchart LR
    TGD(["Tổng giám đốc"])
    DEV(["Đội phát triển"])
    HT(["Hệ thống"])

    subgraph G1 ["Chạy một lần khi cài đặt"]
        K1("Nạp sẵn hệ thống tài khoản,<br/>nghiệp vụ mẫu, mẫu báo cáo,<br/>bảng nối lưu chuyển tiền")
    end
    subgraph G2 ["Hệ thống tự làm theo lịch"]
        J1("Mỗi đêm: kiểm tra sổ<br/>các kỳ đã khóa (FIN-13 chạy)")
        J2("Mỗi tuần: nhắc kỳ quá hạn khóa")
        J3("Mỗi tuần: nhắc điền ngày<br/>phát hành báo cáo tài chính")
        J5("Nhắc thay đổi đang chờ xác nhận")
        J6("Cuối tháng: phần FIN-02<br/>của báo cáo ngoại lệ")
    end
    subgraph G3 ["Hệ thống làm kèm mọi việc"]
        N1("Ghi nhật ký mọi thay đổi")
        N2("Gửi thông báo kiểm soát<br/>qua Lark và email")
    end

    DEV --- K1
    HT --- J1
    HT --- J2
    HT --- J3
    HT --- J5
    HT --- J6
    HT --- N1
    HT --- N2
    J2 ---|"người nhận"| TGD
    J3 ---|"người nhận"| TGD
    J5 ---|"người nhận"| TGD
    J6 ---|"người nhận"| TGD
    N2 ---|"người nhận"| TGD
```

Lịch nào bị lỡ thì chạy bù ngay khi hệ thống chạy lại. Chi tiết từng việc ở [system-jobs.md](system-jobs.md).

## Việc làm kèm ở nhiều use case

| Việc | Áp dụng cho | Quy tắc |
| --- | --- | --- |
| Ghi nhật ký: ai, lúc nào, trước và sau | mọi thay đổi | QT-62 |
| Kiểm quyền theo từng thao tác, nút chỉ hiện với người có quyền | mọi use case | QT-63 |
| Đã dùng thì không xóa, chỉ ngừng dùng | mọi danh mục | QT-02 |
| Chờ Tổng giám đốc xác nhận mới có hiệu lực | 4.3, 4.4, 4.7, 4.16 | QT-83 |
| Gửi thông báo kiểm soát, tin Lark và email theo Bảng 3.1 | 4.4, 4.7, 4.16 và các việc chạy theo lịch | QT-84 |
| Đưa thay đổi vào báo cáo ngoại lệ hằng tháng | 4.4, 4.7, 4.16 | QT-85 |
| Câu báo khi thao tác xong, chọn sẵn dòng vừa lưu | mọi use case | QT-93 |
