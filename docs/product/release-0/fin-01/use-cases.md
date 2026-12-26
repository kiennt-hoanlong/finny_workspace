# FIN-01: sơ đồ use case

> File này viết tay, dựng từ đặc tả FIN-01 v2.5 (các file `uc-4-xx-*.md` cùng thư mục). Không phải bản chép: khi chép lại đặc tả, giữ file này và soát lại theo bản mới.

Mục đích: nhìn một lần thấy ai làm được việc gì trên Finny ở phân hệ Quản trị và phân quyền. Luồng chi tiết, ngoại lệ và câu báo nằm trong file của từng use case.

## Cách đọc

- Ô bo tròn hai đầu là **tác nhân**. Ô chữ nhật bo góc là **việc** người đó làm; số `4.x` là use case trong đặc tả và là tên section trên Figma.
- Nét liền: tác nhân làm việc đó.
- Nét đứt `include`: việc ở gốc mũi tên luôn kéo theo việc ở đầu mũi tên.
- Nét đứt `extend`: việc ở đầu mũi tên chỉ xảy ra trong điều kiện ghi trên nhãn.
- Mermaid không có loại sơ đồ use case riêng, nên các sơ đồ dưới dùng flowchart với quy ước trên.

Mọi tác nhân là người đều là **Người dùng**, nên làm được mọi việc ở sơ đồ A. Các sơ đồ B đến E chỉ vẽ việc riêng của từng tác nhân.

## Tổng quan

```mermaid
flowchart LR
    ND(["Người dùng<br/>(mọi người có tài khoản)"])
    XEM(["Người có quyền Xem<br/>trên FIN-01"])
    QT(["Quản trị viên"])
    QTHL(["Quản trị viên<br/>tại Hoàn Long"])
    HR(["Người có quyền<br/>hàng FIN-01-HR"])
    NS(["Nhân sự"])
    KTT(["Kế toán trưởng"])
    TBPNS(["Trưởng bộ phận nhân sự"])
    TGD(["Tổng giám đốc"])
    HT(["Hệ thống"])
    DEV(["Đội phát triển"])

    subgraph FINNY ["Finny · FIN-01"]
        subgraph A ["A. Tự phục vụ"]
            UC1("4.1 Đăng nhập và đăng xuất")
            UC2("4.2 Đổi mật khẩu, Hồ sơ của tôi")
            UC3("4.3 Chuyển pháp nhân làm việc")
        end
        subgraph B ["B. Tài khoản"]
            UC4("4.4 Thêm và sửa người dùng")
            UC5("4.5 Khóa và mở khóa người dùng")
        end
        subgraph C ["C. Tổ chức và nhân sự"]
            UC6("4.6 Khai báo pháp nhân")
            UC7("4.7 Khai báo phòng ban")
            UC8("4.8 Quản lý hồ sơ nhân viên")
            UC8L("4.8 Đề nghị đổi tài khoản nhận lương")
        end
        subgraph D ["D. Phân quyền"]
            UC9("4.9 Gán vai trò theo pháp nhân")
            UC10("4.10 Xem báo cáo xem cả pháp nhân")
            UC11("4.11 Vai trò và ma trận quyền")
            UC12("4.12 Rà soát quyền và phiên")
        end
    end
    KP("Khôi phục khi không còn quản trị viên<br/>(lệnh dựng sẵn, ngoài giao diện)")

    ND --- UC1
    ND --- UC2
    ND --- UC3
    QT --- UC4
    QT --- UC5
    TGD --- UC5
    QTHL --- UC6
    HR --- UC7
    HR --- UC8
    NS --- UC8
    ND --- UC8L
    TBPNS --- UC8L
    TGD --- UC8L
    QT --- UC9
    QT --- UC10
    QTHL --- UC11
    XEM --- UC11
    XEM --- UC12
    QT --- UC12
    HT --- UC5
    HT --- UC8
    TGD --- KP
    DEV --- KP
```

Quản trị viên tại Hoàn Long là quản trị viên, nên làm được mọi việc của Quản trị viên. Việc dùng chung cả nhóm (pháp nhân, ma trận quyền) chỉ người này làm (QT-32).

## A. Tự phục vụ (4.1, 4.2, 4.3)

```mermaid
flowchart LR
    ND(["Người dùng"])
    DUYET(["Kế toán trưởng,<br/>Tổng giám đốc,<br/>Trưởng bộ phận nhân sự"])

    subgraph A ["Tự phục vụ"]
        A1("Đăng nhập · 4.1")
        A2("Đăng xuất · 4.1")
        A3("Xem Hồ sơ của tôi · 4.2")
        A4("Sửa số điện thoại,<br/>pháp nhân mặc định · 4.2")
        A5("Đổi mật khẩu · 4.2")
        A6("Kết thúc phiên của mình<br/>trên thiết bị khác · 4.2")
        A7("Xem tài khoản nhận lương<br/>đã che của mình · 4.2")
        A8("Mở Đề nghị chờ tôi duyệt · 4.2")
        A10("Gửi, rút đề nghị nhập, đổi, bỏ<br/>tài khoản nhận lương của mình · 4.2, 4.8")
        A9("Chuyển pháp nhân làm việc · 4.3")
        S1("Ghi lượt đăng nhập")
        S2("Khóa tạm sau nhiều lần sai")
        S3("Kết thúc mọi phiên khác")
    end

    ND --- A1
    ND --- A2
    ND --- A3
    ND --- A4
    ND --- A5
    ND --- A6
    ND --- A9
    DUYET --- A8

    A1 -.->|include| S1
    S2 -.->|"extend: sai quá số lần cho phép"| A1
    A5 -.->|"extend: đang dùng mật khẩu tạm"| A1
    A7 -.->|"extend: tài khoản nối với hồ sơ nhân viên"| A3
    A10 -.->|"extend: tài khoản nối với hồ sơ nhân viên,<br/>pháp nhân đang hoạt động"| A3
    A5 -.->|include| S3
    A8 -.->|"dẫn tới xác nhận đề nghị ở 4.8"| A3
```

Người chưa có vai trò ở pháp nhân đang hoạt động nào vẫn đăng nhập được, nhưng chỉ mở được Hồ sơ của tôi.

## B. Tài khoản (4.4, 4.5)

```mermaid
flowchart LR
    QT(["Quản trị viên"])
    TGD(["Tổng giám đốc"])
    HT(["Hệ thống"])

    subgraph B ["Tài khoản người dùng"]
        B1("Xem danh sách người dùng · 4.4")
        B2("Thêm người dùng · 4.4")
        B3("Sửa người dùng, đổi email · 4.4")
        B4("Cấp lại mật khẩu tạm · 4.4")
        B5("Khóa tài khoản · 4.5")
        B6("Mở khóa tài khoản · 4.5")
        B7("Gỡ khóa tạm · 4.5")
        B8("Khóa khẩn quản trị viên · 4.5")
        B9("Tự khóa khi nghỉ việc · 4.5")
        S1("Hỏi lại mật khẩu")
        S2("Gửi mật khẩu tạm qua email")
        S3("Kết thúc mọi phiên của người đó")
        S4("Kiểm người cuối cùng")
    end
    G9("Gán vai trò theo pháp nhân · 4.9")

    QT --- B1
    QT --- B2
    QT --- B3
    QT --- B4
    QT --- B5
    QT --- B6
    QT --- B7
    TGD --- B8
    HT --- B9

    B2 -.->|include| S2
    B4 -.->|include| S2
    B4 -.->|include| S3
    B3 -.->|include| S1
    B4 -.->|include| S1
    B5 -.->|include| S1
    B5 -.->|include| S3
    B5 -.->|include| S4
    B8 -.->|include| S3
    B9 -.->|include| S3
    G9 -.->|"extend: sau khi tạo tài khoản"| B2
```

"Kiểm người cuối cùng": không khóa được quản trị viên, Tổng giám đốc hay kế toán trưởng cuối cùng của một pháp nhân (QT-11). Tài khoản không bao giờ bị xóa, chỉ khóa (QT-09).

## C. Tổ chức và nhân sự (4.6, 4.7, 4.8)

```mermaid
flowchart LR
    QTHL(["Quản trị viên<br/>tại Hoàn Long"])
    HR(["Người có quyền<br/>hàng FIN-01-HR"])
    NS(["Nhân sự"])
    KTT(["Kế toán trưởng"])
    NV(["Nhân viên<br/>(chủ hồ sơ)"])
    TBPNS(["Trưởng bộ phận nhân sự"])
    TGD(["Tổng giám đốc"])
    HT(["Hệ thống"])

    subgraph C1 ["Pháp nhân · 4.6"]
        P1("Thêm, sửa pháp nhân")
        P2("Ngừng hoạt động, hoạt động lại")
        P3("Bật Được kiêm nhiệm")
        P4("Đính tệp căn cứ")
        P5("Kết thúc phiên đang làm ở pháp nhân đó")
    end
    subgraph C2 ["Phòng ban · 4.7"]
        D1("Thêm, sửa phòng ban")
        D2("Chọn trưởng phòng")
        D3("Ngừng dùng, dùng lại, xóa")
    end
    subgraph C3 ["Hồ sơ nhân viên · 4.8"]
        E1("Xem hồ sơ nhân viên")
        E2("Thêm, sửa, xóa hồ sơ")
        E3("Ghi nhận nghỉ việc, làm việc lại")
        E4("Bấm Hiện để xem đủ số đã che")
        E5("Gửi, rút đề nghị đổi<br/>tài khoản nhận lương<br/>ở Hồ sơ của tôi")
        E6("Xác nhận, từ chối đề nghị")
        E7("Tự khóa tài khoản hoặc gỡ vai trò<br/>khi hết ngày nghỉ việc")
        E8("Nhắc lại đề nghị chờ xác nhận")
        E9("Thêm hồ sơ người đã nghỉ<br/>trước khi dùng Finny")
    end

    QTHL --- P1
    QTHL --- P2
    QTHL --- P3
    HR --- D1
    HR --- D2
    HR --- D3
    HR --- E1
    NS --- E2
    NS --- E3
    NV --- E5
    NS --- E9
    KTT --- E4
    TBPNS --- E6
    TGD --- E6
    HT --- E7
    HT --- E8

    P3 -.->|include| P4
    P2 -.->|include| P5
    E7 -.->|"extend: hết ngày nghỉ việc"| E3
    E6 -.->|"sau khi có đề nghị"| E5
    E8 -.->|"extend: quá số ngày nhắc lại"| E5
    E9 -.->|"extend: chọn ô Đã nghỉ trước 01/01/2027"| E2
```

Soát lại ngày 2026-12-25 theo đặc tả BA `r0-fin-01.md` @5f69317 (TASK-1353): nhân viên tự gửi và rút đề nghị ở trang "Hồ sơ của tôi"; Nhân sự chỉ xem đề nghị ở màn hình Nhân viên. Trưởng bộ phận nhân sự xác nhận; Tổng giám đốc xác nhận đề nghị cho hồ sơ của chính Trưởng bộ phận nhân sự, hoặc khi không có người xác nhận khác. Không ai xác nhận đề nghị cho hồ sơ của chính mình (QT-44.5).

Hồ sơ người đã nghỉ trước khi dùng Finny vào thẳng trạng thái Đã nghỉ việc, không nối tài khoản người dùng; việc 00:00 của QT-43 (E7) không xét hồ sơ này (QT-43.8, bổ sung ngày 2026-12-25 theo bản BA, TASK-1359).

## D. Phân quyền (4.9, 4.10, 4.11, 4.12)

```mermaid
flowchart LR
    QT(["Quản trị viên"])
    QTHL(["Quản trị viên<br/>tại Hoàn Long"])
    XEM(["Người có quyền Xem<br/>trên FIN-01"])

    subgraph D1 ["Vai trò của người dùng · 4.9, 4.10"]
        R1("Gán vai trò tại một pháp nhân")
        R2("Gỡ vai trò")
        R3("Gán vai trò Xem báo cáo:<br/>xem cả pháp nhân · 4.10")
    end
    subgraph D2 ["Vai trò và ma trận quyền · 4.11"]
        M1("Xem chín vai trò và ma trận quyền")
        M2("Sửa tên, mô tả vai trò")
        M3("Bật, tắt ô quyền")
    end
    subgraph D3 ["Rà soát · 4.12"]
        V1("Rà soát ai giữ vai trò gì ở đâu")
        V2("Xem phiên và lượt đăng nhập")
        V3("Kết thúc phiên của người khác")
    end
    S1("Hỏi lại mật khẩu")
    S2("Kiểm cặp vai trò cấm<br/>và Được kiêm nhiệm")
    S3("Kiểm người cuối cùng")
    S4("Kết thúc mọi phiên của người đó")
    S5("Tự bật ô Xem cùng hàng")
    S6("Chặn ô khóa cứng")

    QT --- R1
    QT --- R2
    QT --- R3
    XEM --- M1
    QTHL --- M2
    QTHL --- M3
    XEM --- V1
    XEM --- V2
    QT --- V3

    R1 -.->|include| S1
    R1 -.->|include| S2
    R1 -.->|include| S4
    R2 -.->|include| S3
    R2 -.->|include| S4
    R3 -.->|"extend: vai trò là Xem báo cáo"| R1
    M3 -.->|include| S1
    M3 -.->|include| S5
    M3 -.->|include| S6
```

Không ai tự gán vai trò cho mình, nhưng tự gỡ được. Quản trị viên không gán được vai trò Tổng giám đốc (QT-45.3). Đổi ma trận có hiệu lực từ thao tác kế tiếp, không cần đăng nhập lại (QT-33).

## E. Ngoài giao diện

```mermaid
flowchart LR
    TGD(["Tổng giám đốc"])
    DEV(["Đội phát triển"])
    HT(["Hệ thống"])

    subgraph E1 ["Lệnh do Đội phát triển chạy"]
        K1("Cài đặt ban đầu, chạy một lần")
        K2("Lệnh khôi phục theo văn bản giấy")
    end
    subgraph E2 ["Hệ thống tự làm theo giờ"]
        J1("00:00 Xử lý nghỉ việc, làm việc lại")
        J2("02:00 Xóa dữ liệu hết hạn lưu")
        J3("08:00 Nhắc đề nghị chờ duyệt")
        J4("Cuối tháng: báo cáo ngoại lệ")
    end
    subgraph E3 ["Hệ thống làm kèm mọi việc"]
        N1("Ghi nhật ký mọi thay đổi")
        N2("Báo ngay việc nhạy cảm<br/>qua Lark và email")
        N3("Gửi email bảo mật cho chủ tài khoản")
    end

    DEV --- K1
    DEV --- K2
    TGD ---|"ký văn bản"| K2
    HT --- J1
    HT --- J2
    HT --- J3
    HT --- J4
    HT --- N1
    HT --- N2
    HT --- N3
    N2 ---|"người nhận"| TGD
    J4 ---|"người nhận"| TGD
```

Lệnh khôi phục dùng khi một pháp nhân không còn quản trị viên nào đăng nhập được, và là lối duy nhất gán vai trò Tổng giám đốc sau cài đặt (QT-48). Chi tiết các việc theo giờ ở [system-jobs.md](system-jobs.md).

## Việc làm kèm ở nhiều use case

| Việc | Áp dụng cho | Quy tắc |
| --- | --- | --- |
| Hỏi lại mật khẩu trước việc nhạy cảm | 4.4, 4.5, 4.8, 4.9, 4.11 | QT-03b |
| Ghi nhật ký: ai, lúc nào, trước và sau | mọi thay đổi | QT-34 |
| Kết thúc mọi phiên của người bị đổi | đổi mật khẩu, khóa, gán hoặc gỡ vai trò | QT-07 |
| Kiểm người cuối cùng, kiểm lại lúc lưu | 4.5, 4.9 | QT-11, QT-11a |
| Che dữ liệu cá nhân, chỉ hiện 4 số cuối | mọi màn hình có CCCD, MST, BHXH, số tài khoản | QT-21a |
| Báo ngay qua Lark và email | việc ở Bảng 3.3a | QT-46.1 |
