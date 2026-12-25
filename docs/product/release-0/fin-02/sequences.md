# FIN-02: biểu đồ tuần tự

> File này viết tay, dựng từ đặc tả FIN-02 v1.68 (các file `uc-4-xx-*.md` cùng thư mục). Không phải bản chép: khi chép lại đặc tả, giữ file này và soát lại theo bản mới.
>
> Biểu đồ 2, 3, 5, 8, 9, 12, 13 vẽ lại ngày 24/12/2026 (US-12) theo đặc tả ở repo `finny-tai-lieu-ba`, `docs/r0-fin-02.md` bản 4ce37d6, mới hơn các file `uc-4-xx-*.md`. Biểu đồ 12 và 14 sửa thêm ngày 25/12/2026 (US-13), cùng bản đặc tả.

Mục đích: thấy thứ tự các bước giữa người dùng, Finny, Tổng giám đốc và các bên nhận tin trong từng luồng của phân hệ Danh mục kế toán. Câu báo lỗi nguyên văn và mọi ngoại lệ nằm trong file use case; ở đây chỉ vẽ các nhánh quyết định thứ tự xử lý.

## Cách đọc

- "Finny" là cả hệ thống (giao diện và máy chủ). Biểu đồ vẽ theo đặc tả, không vẽ cấu trúc code.
- Khối `alt` là rẽ nhánh, `opt` là bước chỉ xảy ra khi có điều kiện, `par` là các việc làm cùng lúc, `loop` là việc lặp lại.
- Tên tác nhân chỉ hiện một lần ở đầu đường kẻ dọc. Mỗi biểu đồ tắt việc lặp lại tên ở cuối (`mirrorActors: false`).
- Mã `3a`, `5b`… là số luồng ngoại lệ trong file use case tương ứng.
- Thứ tự các nhánh kiểm trong một khối `alt` là thứ tự trong sơ đồ luồng của đặc tả.
- Mọi thay đổi đều ghi nhật ký truy cập kèm giá trị trước và sau (QT-62). Bước này có trong mọi biểu đồ nhưng chỉ ghi gọn là "ghi nhật ký".
- Thao tác xong thì Finny hiện câu báo, đóng hộp thoại và chọn sẵn dòng vừa lưu (QT-93). Biểu đồ chỉ ghi gọn là "báo đã lưu".
- Người dùng trong biểu đồ là người có quyền tương ứng trên hàng FIN-02 tại công ty đang làm việc (QT-63). Nút của một thao tác chỉ hiện với người có quyền đó; gọi thẳng chức năng khi không có quyền thì Finny từ chối và ghi nhật ký Bị từ chối.

## Danh sách

| # | Luồng | Use case | Vì sao cần vẽ |
| --- | --- | --- | --- |
| 1 | [Đề nghị chờ Tổng giám đốc xác nhận](#1-đề-nghị-chờ-tổng-giám-đốc-xác-nhận) | 4.3, 4.4, 4.7, 4.16 | khuôn chung của mọi thay đổi cần xác nhận: chờ, nhắc, rút, từ chối |
| 2 | [Khóa kỳ](#2-khóa-kỳ) | 4.4 | sáu điều kiện kiểm một lượt, mã kiểm tra sổ, nhiều việc kéo theo |
| 3 | [Mở lại kỳ](#3-mở-lại-kỳ) | 4.4 | năm kiểm trước khi mở, đường qua Tổng giám đốc, tin cho nhiều người |
| 4 | [Xem lịch sử và kiểm tra sổ](#4-xem-lịch-sử-và-kiểm-tra-sổ) | 4.4 | so mã, mở sự cố sửa dữ liệu |
| 5 | [Mở năm tài chính](#5-mở-năm-tài-chính) | 4.3 | năm đầu tiên khác các năm sau, sinh kỳ |
| 6 | [Sửa năm, ngày phát hành báo cáo tài chính, xóa năm](#6-sửa-năm-ngày-phát-hành-báo-cáo-tài-chính-xóa-năm) | 4.3 | ô bị khóa theo dữ liệu, lần điền đầu khác lần sửa |
| 7 | [Thêm nguồn tiền](#7-thêm-nguồn-tiền) | 4.16 | chờ xác nhận, tin cho người giữ quỹ, tự thêm ngân hàng lấy tỷ giá |
| 8 | [Sửa, đổi người giữ quỹ, ngừng dùng nguồn tiền](#8-sửa-đổi-người-giữ-quỹ-ngừng-dùng-nguồn-tiền) | 4.16 | việc lưu ngay và việc chờ xác nhận |
| 9 | [Lựa chọn chính sách kế toán](#9-lựa-chọn-chính-sách-kế-toán) | 4.7 | giá trị đề xuất, khóa theo năm, quy chế dẫn chiếu |
| 10 | [Tham số kiểm soát và lựa chọn của Tổng giám đốc](#10-tham-số-kiểm-soát-và-lựa-chọn-của-tổng-giám-đốc) | 4.7 | bật, tắt bước xác nhận quyết định đường đi |
| 11 | [Xem và xuất hệ thống tài khoản](#11-xem-và-xuất-hệ-thống-tài-khoản) | 4.1 | kiểm quyền mở danh mục, xuất Excel |
| 12 | [Thêm tài khoản con](#12-thêm-tài-khoản-con) | 4.2 | tám bước kiểm, hỏi khi cấp trên đã có bút toán, cảnh báo thiếu quy chế |
| 13 | [Sửa, ngừng dùng, dùng lại và xóa tài khoản](#13-sửa-ngừng-dùng-dùng-lại-và-xóa-tài-khoản) | 4.2 | ô bị khóa khi đã có bút toán, mức kiểm soát lập tay |
| 14 | [Gắn tài khoản vào chỉ tiêu báo cáo](#14-gắn-tài-khoản-vào-chỉ-tiêu-báo-cáo) | 4.5 | chỉ tiêu B03 gắn sẵn, tài khoản lưỡng tính |
| 15 | [Bảng nối chỉ tiêu lưu chuyển tiền](#15-bảng-nối-chỉ-tiêu-lưu-chuyển-tiền) | 4.19 | sửa bảng và thứ tự gắn chỉ tiêu khi ghi sổ |
| 16 | [Quy chế hạch toán](#16-quy-chế-hạch-toán) | 4.7 | quy chế đang được dẫn chiếu |
| 17 | [Hạng mục chi phí: thêm, kích hoạt, ngừng dùng](#17-hạng-mục-chi-phí-thêm-kích-hoạt-ngừng-dùng) | 4.8, 4.9 | đi qua hai use case, điều kiện kích hoạt |
| 18 | [Dự án và hạng mục con](#18-dự-án-và-hạng-mục-con) | 4.15 | dự án nội bộ, đóng dự án |
| 19 | [Loại chứng từ và quy định đính kèm](#19-loại-chứng-từ-và-quy-định-đính-kèm) | 4.10 | quy định chung và riêng, nhãn Thiếu tệp khi ghi sổ |
| 20 | [Quy tắc đánh số chứng từ](#20-quy-tắc-đánh-số-chứng-từ) | 4.17 | nhận mẫu từ số gần nhất, quy tắc khóa sau lần cấp số đầu, đổi từ ngày |
| 21 | [Nghiệp vụ mẫu và tài khoản ngầm định](#21-nghiệp-vụ-mẫu-và-tài-khoản-ngầm-định) | 4.11, 4.12 | bốn bậc điền sẵn tài khoản khi lập chứng từ |
| 22 | [Loại tiền](#22-loại-tiền) | 4.13 | đồng tiền hạch toán, điều kiện ngừng dùng và xóa |
| 23 | [Nhập tỷ giá, nhập từ tệp, thay dòng sai](#23-nhập-tỷ-giá-nhập-từ-tệp-thay-dòng-sai) | 4.13 | dòng đã dùng không sửa, thay dòng báo Tổng giám đốc |
| 24 | [Chọn tỷ giá khi lập chứng từ](#24-chọn-tỷ-giá-khi-lập-chứng-từ) | 4.13 | thứ tự chọn ngân hàng và ngày tỷ giá |
| 25 | [Việc hệ thống tự làm theo lịch](#25-việc-hệ-thống-tự-làm-theo-lịch) | QT-22, QT-86, QT-87 | việc không ai bấm |
| 26 | [Bảng tra tài khoản MISA cũ](#26-bảng-tra-tài-khoản-misa-cũ) | 4.6 | bảng nạp sẵn chỉ sửa một ô, FIN-13 tra và lưu vào cùng dòng |

Biểu đồ 1 đến 10 là các luồng nhiều người hoặc nhiều nhánh, nên đọc trước. Biểu đồ 11 đến 26 là phần còn lại của FIN-02, để mọi chức năng đều có biểu đồ. Use case 4.18 không có biểu đồ: việc xuất Sổ Nhật ký chung đã chuyển sang FIN-13 mục 4.7.

## 1. Đề nghị chờ Tổng giám đốc xác nhận

Khuôn chung cho mọi thay đổi chỉ có hiệu lực sau khi Tổng giám đốc xác nhận (QT-83). Các biểu đồ sau chỉ ghi "theo biểu đồ 1" ở đoạn này. Người xác nhận luôn khác người đề nghị. Việc xác nhận làm trên màn hình của FIN-21.

| Thay đổi | Use case | Trong lúc chờ |
| --- | --- | --- |
| Sửa ngày phát hành báo cáo tài chính đã điền | 4.3 | vẫn dùng ngày cũ |
| Mở lại kỳ của năm đã phát hành báo cáo tài chính | 4.4 | kỳ vẫn Đã khóa |
| Tham số kiểm soát mới, khi đang bật xác nhận | 4.7 | vẫn dùng giá trị cũ |
| Tạo nguồn tiền, đổi người giữ quỹ, ngừng dùng, dùng lại | 4.16 | nguồn tiền giữ trạng thái cũ |

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người đề nghị
    participant F as Finny
    actor TGD as Tổng giám đốc
    participant L as Lark, email

    U->>F: Lưu thay đổi cần xác nhận
    F->>F: Lưu ở trạng thái Chờ xác nhận, ghi nhật ký
    F->>TGD: Gửi yêu cầu xác nhận (QT-83)
    F-->>U: Báo "Đã gửi Tổng giám đốc xác nhận"
    Note over F: Trong lúc chờ, giá trị cũ vẫn được dùng.<br/>Nút sửa của mục đang chờ bị tắt (QT-93 f)

    loop Quá "Số ngày nhắc lại" mà chưa có quyết định
        F->>L: Nhắc lại Tổng giám đốc
    end

    alt Người đề nghị bấm Rút đề nghị
        alt Tổng giám đốc đã quyết trước lúc rút
            F-->>U: Không rút, báo đề nghị đã được quyết
        else Chưa có quyết định
            F->>F: Chuyển yêu cầu sang Đã rút, bỏ giá trị chờ
            F-->>U: Báo "Đã rút đề nghị"
        end
    else Tổng giám đốc từ chối
        TGD->>F: Từ chối trên màn hình của FIN-21
        F->>F: Giá trị mới không bao giờ có hiệu lực, ghi nhật ký
        F->>L: Tin Lark cho người đề nghị
    else Tổng giám đốc xác nhận
        TGD->>F: Xác nhận trên màn hình của FIN-21
        F->>F: Kiểm lại, dừng ở điều đầu tiên không đạt:<br/>người đề nghị bị khóa hoặc khóa tạm, bản ghi đích,<br/>quyền của người đề nghị (FIN-21 4.9 6a)
        alt Kiểm lại không đạt
            F-->>TGD: Không xác nhận, hiện một câu nêu lý do,<br/>đề nghị vẫn Chờ xác nhận
        else Kiểm lại đạt
            F->>F: Giá trị mới có hiệu lực từ lúc xác nhận, ghi nhật ký
            F->>F: Đưa thay đổi vào báo cáo ngoại lệ của tháng (QT-85)
            F->>L: Tin Lark về kết quả cho người đề nghị (QT-84 g)
        end
    end
```

## 2. Khóa kỳ

Finny kiểm đủ sáu điều kiện rồi báo một lượt, không dừng ở điều kiện đầu tiên (QT-66). Chữ a đến h là mã tham chiếu trong đặc tả; c và e đã bỏ theo họp 10/12/2026.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Khóa kỳ
    participant F as Finny
    participant S as FIN-13 Sổ cái
    actor TGD as Tổng giám đốc
    participant L as Lark, email

    U->>F: Bấm Khóa kỳ ở một kỳ Đang mở
    alt Kỳ đã Đã khóa do lệnh trước
        F-->>U: Không làm gì, báo kỳ đã khóa, hãy tải lại trang
    else Kỳ còn Đang mở
        F->>S: Chạy ngay một lượt đối soát số dư (FIN-13 QT-55)
        S-->>F: Kết quả đối soát
        F->>F: Kiểm sáu điều kiện a, b, d, f, g, h (QT-66)
        Note over F: a. mọi kỳ trước đã khóa<br/>b. hết bút toán nháp trong kỳ<br/>d. đối soát xong, không còn dòng lệch<br/>f. công ty đã khai báo Kế toán trưởng<br/>g. Tổng giám đốc đã xác nhận xem báo cáo ngoại lệ của kỳ<br/>h. không có sự cố sửa dữ liệu chưa giải quyết
        alt Có điều kiện chưa đạt (3a đến 3i)
            F-->>U: Hộp thoại hiện đủ sáu dòng Đạt hoặc Chưa đạt, nút Khóa kỳ mờ
        else Đạt cả sáu
            F-->>U: Hộp xác nhận liệt kê sáu điều kiện Đạt
            opt Kỳ còn dòng tiền Chưa phân loại (4b)
                F-->>U: Thêm dòng cảnh báo vàng: số dòng, tổng tiền. Không chặn
            end
            opt Kỳ cuối năm, tài khoản doanh thu, chi phí hoặc xác định kết quả còn số dư (4c)
                F->>S: Đọc số dư cuối năm, kể cả số ghi thẳng ở tài khoản cấp trên
                F-->>U: Thêm dòng cảnh báo vàng cho từng tài khoản. Không chặn
            end
            opt Kỳ trước có đề nghị mở lại đang chờ (4a)
                F-->>U: Hỏi thêm: khóa sẽ làm đề nghị đó hết hiệu lực
            end
            U->>F: Nhập lý do nếu cần, bấm Khóa kỳ
            F->>F: Chuyển kỳ sang Đã khóa, ghi người khóa và thời điểm
            F->>F: Tính mã kiểm tra sổ, nối với mã của kỳ liền trước (QT-22)
            F->>F: Đưa vào lưu trữ tệp chỉ gắn với chứng từ của kỳ (FIN-21 QT-28)
            alt Lỗi giữa chừng (5a)
                F->>F: Hủy toàn bộ, kỳ vẫn Đang mở
                F-->>U: Báo chưa khóa được
            else Xong
                opt Kỳ cuối của một chu kỳ đánh số (QT-74)
                    F->>F: Đóng các dãy số chứng từ của chu kỳ đó
                end
                opt Kỳ cuối năm (QT-18)
                    F->>F: Mang số dư sang năm sau, không lập bút toán
                end
                opt Kỳ trước có đề nghị mở lại đang chờ (QT-20.3)
                    F->>F: Chuyển đề nghị sang Hết hiệu lực
                    F->>L: Tin Lark cho người đề nghị và Tổng giám đốc
                end
                F->>F: Ghi lịch sử Khóa kỳ kèm mã, ghi nhật ký
                F-->>U: Báo "Đã khóa kỳ", chọn sẵn dòng kỳ
                F->>TGD: Thông báo kiểm soát kèm mã kiểm tra sổ (QT-84)
                Note over F,TGD: Khóa lại mà bút toán của chính kỳ được thêm, sửa, hủy<br/>giữa hai lần khóa thì kèm danh sách các bút toán đó.<br/>Mã khác chỉ vì kỳ liền trước đổi thì gửi tin khóa kỳ thường<br/>kèm mã mới.<br/>Sổ bị sửa ngoài Finny thì vẫn báo sổ đã thay đổi, không có danh sách (QT-22 e)
                opt Mọi kỳ của năm đã khóa (QT-23)
                    F->>F: Chuyển năm sang Đã khóa
                end
            end
        end
    end
```

Từ Release 2 và 3 có thêm các bước chặn 3j, 3l và dòng cần chú ý 3k; Release 0 chưa có.

## 3. Mở lại kỳ

Nút "Mở lại kỳ" chỉ hiện ở kỳ đã khóa sau cùng, với người có quyền Mở lại kỳ. Các nhánh "gọi thẳng" là trường hợp gửi lệnh mà không qua nút.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Mở lại kỳ
    participant F as Finny
    actor TGD as Tổng giám đốc
    actor KTT as Kế toán trưởng
    participant L as Lark, email

    U->>F: Bấm Mở lại kỳ ở một kỳ Đã khóa
    alt Không có quyền Mở lại kỳ (1a)
        F-->>U: Từ chối, ghi nhật ký Bị từ chối
    else Kỳ đang Đang mở vì người khác vừa mở xong (1c)
        F-->>U: Báo kỳ đang mở, hãy tải lại trang
    else Kỳ đã có đề nghị mở lại đang chờ (1b)
        F-->>U: Không tạo đề nghị thứ hai
    else Kỳ nằm trước kỳ đầu tiên dùng Finny (2b)
        F-->>U: Từ chối
    else Không phải kỳ đã khóa sau cùng (2a)
        F-->>U: Không mở (QT-20.1)
    else Qua các bước kiểm
        F-->>U: Mở hộp thoại Mở lại kỳ
        U->>F: Nhập lý do, nêu số bút toán cần sửa, bấm Mở lại kỳ
        alt Thiếu lý do (3a)
            F-->>U: Không mở
        else Năm đã điền ngày phát hành báo cáo tài chính và người mở không phải Tổng giám đốc (4a)
            F->>F: Lưu đề nghị Chờ xác nhận, kỳ vẫn Đã khóa
            F-->>U: Báo "Đã gửi Tổng giám đốc xác nhận"
            Note over U,TGD: Chờ, nhắc, rút, từ chối theo biểu đồ 1
            TGD->>F: Xác nhận trên màn hình của FIN-21
            alt Người đề nghị không còn quyền Mở lại kỳ (4b)
                F-->>TGD: Không xác nhận được, kỳ vẫn Đã khóa
            else Còn quyền
                F->>L: Thông báo kiểm soát cho Tổng giám đốc công ty còn lại (QT-84 g)
                F->>L: Tin Lark về kết quả cho người đề nghị
                F->>F: Mở lại kỳ như nhánh dưới
            end
        else Mở ngay
            F->>F: Chuyển kỳ về Đang mở, xóa người khóa, thời điểm, mã ở kỳ
            Note over F: Mã cũ vẫn còn trong lịch sử (QT-22).<br/>Dãy số chứng từ đã đóng được mở lại (QT-74).<br/>Kỳ cuối năm: số dư mang sang tính lại khi khóa lại (QT-18)
            F->>F: Ghi lịch sử Mở lại kỳ kèm lý do, ghi nhật ký
            opt Năm đang Đã khóa (QT-23)
                F->>F: Chuyển năm về Đang mở
            end
            F-->>U: Báo "Đã mở lại kỳ", chọn sẵn dòng kỳ
            F->>TGD: Thông báo kiểm soát: kỳ, người mở. Lý do chỉ xem trong Finny (QT-84)
            loop Mỗi người đang giữ vai Kế toán trưởng của pháp nhân, trừ người mở (QT-84 f)
                F->>KTT: Tin Lark nhắc sửa và khóa lại, không nêu số tiền (FIN-04 QT-22)
            end
            Note over F,KTT: Người nhận lấy theo vai trò, không theo ô Kế toán trưởng đứng tên
        end
    end
```

## 4. Xem lịch sử và kiểm tra sổ

Người có quyền Xem làm được cả hai việc. Việc tính lại mã mỗi đêm do FIN-13 chạy, xem biểu đồ 25.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Xem
    participant F as Finny
    participant A as FIN-21 Sự cố sửa dữ liệu
    actor TGD as Tổng giám đốc

    U->>F: Bấm Lịch sử ở một kỳ
    F-->>U: Các lần khóa, mở lại, mới nhất ở trên: thao tác, người làm, thời điểm, lý do, mã
    Note over F,U: Dòng Khóa kỳ có mã khác lần khóa liền trước vì bút toán<br/>của chính kỳ thay đổi mang nhãn "Sổ đã thay đổi so với lần khóa trước".<br/>Mã khác chỉ vì kỳ liền trước đổi thì không có nhãn (QT-21, QT-22 e)

    U->>F: Bấm Kiểm tra sổ ở một kỳ Đã khóa
    F->>F: Tính lại mã từ các bút toán đang có của kỳ, so với mã đã lưu (QT-22)
    alt Hai mã trùng nhau
        alt Kỳ đã lấy mốc mới sau sự cố, hoặc mã tính lại theo chuỗi mới
            F-->>U: Báo sổ khớp với mốc mới, sự cố đã giải quyết
        else Bình thường
            F-->>U: Báo "Sổ kỳ khớp với lúc khóa"
        end
    else Hai mã khác nhau
        alt Công ty chưa có sự cố sửa dữ liệu cùng loại chưa giải quyết
            F->>A: Mở sự cố sửa dữ liệu (FIN-21 QT-33.1)
            F->>TGD: Thông báo kiểm soát nêu kỳ và người bấm (QT-84)
            F->>F: Ghi nhật ký
        else Đã có sự cố đang mở (4a)
            Note over F: Không mở thêm, không gửi lại thông báo
        end
        F-->>U: Báo sổ đã bị thay đổi sau khi khóa
    end
```

## 5. Mở năm tài chính

Năm đầu tiên của công ty có luật riêng về độ dài và có ô "Kỳ đầu tiên dùng Finny" chỉ Kế toán trưởng chọn được (QT-14.1).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo
    participant F as Finny

    U->>F: Bấm Mở năm tài chính
    alt Công ty chưa có năm nào
        F-->>U: Điền năm hiện tại, bắt đầu 01/01, hiện ô Kỳ đầu tiên dùng Finny (3a)
    else Đã có năm
        F-->>U: Điền năm kế tiếp, ngày bắt đầu liền sau năm trước, dài 12 tháng (QT-13)
    end
    Note over F,U: Chế độ kế toán của version gốc và version MISA đều là Thông tư 99, chỉ xem (QT-15).<br/>Năm bắt đầu trước 01/01/2026 thì ô ghi thêm là năm nhập bù (QT-15 a)
    opt Đổi ô Năm
        F-->>U: Năm đầu tiên: điền lại hai ngày 01/01 và 31/12.<br/>Năm sau năm đầu: giữ ngày bắt đầu, ngày kết thúc đủ 12 tháng (QT-13)
    end
    U->>F: Nhập theo Bảng 4.3, bấm Lưu
    Note over F: Kiểm từng ô theo thứ tự dưới đây. Mỗi ô chỉ hiện câu của điều kiện sai đầu tiên,<br/>nhiều ô sai thì hiện đủ các câu cùng lúc (bước 5)
    alt Có ô sai
        opt Ô Năm: để trống (5h), sai dạng (5i), đã có năm này (5a), không khớp năm của ngày kết thúc (5f)
            F-->>U: Một câu dưới ô Năm
        end
        opt Ô Ngày bắt đầu: để trống (5h), không liền sau năm trước hoặc mở lùi trước năm đầu tiên (5b),<br/>năm sau năm đầu không bắt đầu ngày đầu quý (5e)
            F-->>U: Một câu dưới ô Ngày bắt đầu
        end
        opt Ô Ngày kết thúc: để trống (5h), không sau ngày bắt đầu (5j), năm sau năm đầu không đủ 12 tháng (5c),<br/>năm đầu tròn hoặc quá 15 tháng, ngắn hơn 90 ngày, không kết thúc ngày cuối quý (5d)
            F-->>U: Một câu dưới ô Ngày kết thúc, câu 5d kèm ngày gợi ý
        end
        Note over F,U: Không lưu
    else Bản chụp thông báo quá 20 MB (5g), sai đuôi hoặc không đọc được (MSG-CHUNG-28, 27)
        F-->>U: Không lưu
    else Dữ liệu hợp lệ
        opt Năm đầu khác 12 tháng hoặc không bắt đầu ngày đầu quý (5d, 5e1)
            F-->>U: Hộp hỏi lại
            U->>F: Bấm Mở năm
        end
        F->>F: Lưu năm Đang mở, sinh kỳ tháng phủ kín năm, đánh số từ 1 (QT-14)
        opt Năm đầu tiên
            F->>F: Kỳ trước kỳ đầu tiên dùng Finny ở trạng thái Đã khóa (QT-14.1)
        end
        opt Năm trước đã khóa kỳ cuối năm
            F->>F: Mang số dư sang, không lập bút toán (QT-18 b)
        end
        F->>F: Ghi nhật ký
        F-->>U: Báo "Đã mở năm tài chính, sinh 12 kỳ", mở danh sách kỳ
    end
```

## 6. Sửa năm, ngày phát hành báo cáo tài chính, xóa năm

Lần điền ngày phát hành đầu tiên lưu ngay; sửa ngày đã điền thì phải chờ Tổng giám đốc (QT-87).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xóa
    participant F as Finny
    actor TGD as Tổng giám đốc

    U->>F: Mở một năm, bấm Sửa
    alt Năm chưa có bút toán và chưa có kỳ từng khóa
        F-->>U: Cho sửa mọi trường trừ pháp nhân và chế độ kế toán
        U->>F: Đổi dữ liệu, bấm Lưu
        alt Năm không còn nối liền năm trước hoặc năm sau (1a, 1b)
            F-->>U: Không lưu
        else Hợp lệ
            F->>F: Kiểm lại như 5a đến 5g, lưu, sinh lại các kỳ chưa khóa (QT-21)
            F-->>U: Báo "Đã lưu năm tài chính"
        end
    else Năm đã có bút toán hoặc có kỳ từng khóa
        F-->>U: Khóa ô Năm, ngày bắt đầu, ngày kết thúc (QT-15)
        U->>F: Sửa thông báo cơ quan thuế, bấm Lưu
        F->>F: Lưu, ghi nhật ký
        F-->>U: Báo "Đã lưu năm tài chính"
    end

    U->>F: Điền hoặc sửa ngày phát hành báo cáo tài chính, gắn tệp, bấm Lưu
    alt Xóa trắng ngày đã điền (3b)
        F-->>U: Không cho xóa
    else Ngày không sau ngày kết thúc năm, hoặc ở tương lai (3a)
        F-->>U: Không lưu
    else Tệp quá 20 MB (3e)
        F-->>U: Không lưu
    else Lần điền đầu tiên
        opt Chưa gắn tệp báo cáo (3e)
            F-->>U: Vẫn lưu, năm hiện nhãn Thiếu tệp
        end
        F->>F: Lưu, ghi nhật ký
        F->>TGD: Thông báo kiểm soát (Bảng 3.1 dòng 26)
        F-->>U: Báo "Đã lưu năm tài chính"
    else Ngày đã điền trước đó (3c)
        F->>F: Lưu đề nghị Chờ xác nhận, ngày cũ vẫn dùng
        Note over U,TGD: Theo biểu đồ 1. Xác nhận thì dùng ngày và tệp mới,<br/>tệp cũ giữ nhãn Đã thay, vẫn tải được
    end

    X->>F: Bấm Xóa trên một năm
    alt Năm đã có bút toán, chứng từ, lựa chọn chính sách hoặc lịch sử khóa kỳ (4a)
        F-->>X: Không xóa (QT-16)
    else Năm nằm giữa hai năm khác (4b)
        F-->>X: Không xóa
    else Năm chưa có dữ liệu
        F-->>X: Hỏi xác nhận
        X->>F: Bấm Xóa
        F->>F: Xóa năm cùng các kỳ, ghi nhật ký
        F-->>X: Báo "Đã xóa năm tài chính"
    end
```

## 7. Thêm nguồn tiền

Nguồn tiền mới chưa chọn được trên bút toán cho tới khi Tổng giám đốc xác nhận (QT-59).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo
    participant F as Finny
    actor TGD as Tổng giám đốc
    actor GQ as Người giữ quỹ
    participant L as Lark, email

    U->>F: Bấm Thêm nguồn tiền, nhập theo Bảng 4.16, bấm Lưu
    Note over F,U: Ô người giữ quỹ điền sẵn Kế toán trưởng (QT-80)
    alt Mã đã có ở công ty này (3a)
        F-->>U: Không lưu
    else Chưa nhập tên hoặc chưa chọn tài khoản kế toán (3h, 3j)
        F-->>U: Không lưu
    else Tài khoản kế toán ngoài nhóm 111, 112 (3b)
        F-->>U: Không lưu (QT-60)
    else Tài khoản không hợp loại nguồn hoặc loại tiền (3i)
        F-->>U: Không lưu
    else Thiếu ngân hàng, số tài khoản, mức tồn quỹ theo loại nguồn, hoặc số âm (3c, 3d, 3e)
        F-->>U: Không lưu
    else Số tài khoản trùng nguồn tiền khác của cùng công ty (3k)
        F-->>U: Không lưu
    else Người giữ quỹ không đủ điều kiện (3g)
        F-->>U: Không lưu (QT-80)
    else Dữ liệu hợp lệ
        opt Số tài khoản trùng nguồn tiền của công ty khác (3k)
            F-->>U: Vẫn lưu, nhắc kiểm tra lại số tài khoản
        end
        opt Nguồn ngân hàng thiếu tệp xác nhận (3f)
            F-->>U: Vẫn lưu, hiện nhãn Thiếu tệp
        end
        F->>F: Lưu ở Chờ xác nhận, ghi nhật ký
        F->>TGD: Gửi yêu cầu xác nhận (QT-83)
        F-->>U: Báo "Đã gửi Tổng giám đốc xác nhận nguồn tiền"
        Note over U,TGD: Chờ, nhắc, rút, từ chối theo biểu đồ 1.<br/>Rút hoặc từ chối thì bỏ nguồn tiền khỏi danh mục
        TGD->>F: Xác nhận trên màn hình của FIN-21
        F->>F: Chuyển nguồn tiền sang Đang dùng
        par Tin Lark
            F->>L: Kết quả cho người đề nghị (QT-84 g)
        and
            F->>GQ: Báo được giao giữ quỹ (QT-80 g)
        end
        opt Nguồn tiền ngoại tệ, có ngân hàng chưa có trong danh sách của loại tiền
            F->>F: Tự thêm ngân hàng vào danh sách ngân hàng lấy tỷ giá (QT-77)
        end
    end
```

## 8. Sửa, đổi người giữ quỹ, ngừng dùng nguồn tiền

Sửa thông tin thường thì lưu ngay và báo Tổng giám đốc. Đổi người giữ quỹ, ngừng dùng và dùng lại thì chờ xác nhận.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xóa
    participant F as Finny
    participant S as FIN-13 Sổ cái
    actor TGD as Tổng giám đốc
    actor GQ as Người giữ quỹ

    U->>F: Mở một nguồn tiền, sửa thông tin
    opt Đã được xác nhận hoặc đã có dòng bút toán (Sửa 1a)
        F-->>U: Khóa loại nguồn, ngân hàng, số tài khoản, loại tiền, tài khoản kế toán
    end
    U->>F: Bấm Lưu
    F->>F: Lưu ngay, ghi nhật ký
    F->>TGD: Thông báo kiểm soát (QT-84)
    opt Đổi mức tồn quỹ tối đa
        F->>GQ: Tin Lark mức tồn quỹ vừa được đổi (QT-80)
    end

    U->>F: Đổi người giữ quỹ
    alt Người được chọn không đủ điều kiện (2a)
        F-->>U: Không lưu (QT-80)
    else Đủ điều kiện
        F->>F: Lưu việc đổi ở Chờ xác nhận
        Note over U,TGD: Theo biểu đồ 1
        TGD->>F: Xác nhận
        par Tin Lark
            F->>GQ: Người giữ quỹ mới: được giao quỹ
        and
            F->>GQ: Người giữ quỹ cũ: hãy bàn giao quỹ
        end
    end

    X->>F: Bấm Ngừng dùng hoặc Dùng lại
    opt Bấm Ngừng dùng
        F->>S: Hỏi số dư trên sổ của nguồn tiền, tiền Việt và nguyên tệ (QT-59 g)
        S-->>F: Số dư theo các bút toán Đã ghi sổ, không tính Nháp
    end
    alt Ngừng dùng mà còn số dư tiền Việt, hoặc còn nguyên tệ (3a)
        F-->>X: Không mở hộp gửi, báo số dư còn lại. Không có liên kết Xem sổ
    else Dùng lại mà loại tiền hoặc tài khoản kế toán không còn dùng được (3a, 3b)
        F-->>X: Không mở hộp gửi, báo dùng lại loại tiền hoặc tài khoản trước (QT-59 o)
    else Được phép
        F-->>X: Mở hộp gửi Tổng giám đốc
        X->>F: Nhập lý do, bấm Gửi
        F->>F: Kiểm lại như trên, lưu đề nghị Chờ xác nhận
        Note over X,TGD: Theo biểu đồ 1
        TGD->>F: Xác nhận
        alt Người đề nghị đang bị khóa (6a)
            F-->>TGD: Không xác nhận được, chỉ hiện câu này
        else Ngừng dùng mà nguồn tiền đã có số dư khác 0 từ lúc đề nghị (2c)
            F->>S: Hỏi lại số dư
            F-->>TGD: Không xác nhận được, đề nghị vẫn Chờ xác nhận
        else Hợp lệ
            F->>F: Đổi trạng thái, ghi nhật ký
            opt Xác nhận ngừng dùng khi còn đề nghị Đổi người giữ quỹ đang chờ (2d, QT-59 n)
                F->>F: Chuyển đề nghị đổi sang Hết hiệu lực, giữ người giữ quỹ cũ
                F->>U: Tin Lark cho người đề nghị đổi (Bảng 3.1 dòng 28)
            end
        end
    end
    Note over U,TGD: Xác nhận đổi người giữ quỹ trước thì đề nghị ngừng dùng vẫn chờ

    X->>F: Bấm Xóa
    alt Nguồn tiền đã được dùng (4a)
        F-->>X: Không xóa, gợi ý ngừng dùng (QT-02)
    else Chưa dùng
        F-->>X: Hỏi xác nhận
        X->>F: Bấm Xóa
        F->>F: Xóa, ghi nhật ký
        F-->>X: Báo "Đã xóa nguồn tiền"
    end
```

## 9. Lựa chọn chính sách kế toán

Người đổi là người có quyền Đổi chính sách, thực tế là Kế toán trưởng. Tổng giám đốc không chọn và không xác nhận, chỉ nhận thông báo khi giá trị khác giá trị nạp sẵn theo luật.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Đổi chính sách
    participant F as Finny
    actor TGD as Tổng giám đốc

    U->>F: Mở thẻ Lựa chọn chính sách, chọn công ty và năm
    alt Công ty chưa có năm tài chính (1a)
        F-->>U: Ô Năm trống, hướng dẫn mở năm ở 4.3
    else Năm chưa có lựa chọn nào được lưu
        F-->>U: Hiện giá trị đề xuất: của năm liền trước, hoặc nạp sẵn theo luật
        Note over F: Cho tới khi áp dụng, phân hệ khác tạm dùng giá trị đề xuất
        loop Mỗi giá trị muốn đổi trước khi áp dụng (bước 3)
            U->>F: Bấm Sửa, đổi giá trị, căn cứ, quy chế, lý do, bấm Lưu ở hộp
            alt Sai 5a, 5c, 5e, 5f hoặc 5g
                F-->>U: Hộp không đóng, báo ở từng ô
            else Hợp lệ
                F-->>U: Giữ giá trị trên màn hình, chưa lưu
            end
        end
        opt Rời màn hình, đổi năm, đổi thẻ khi còn giá trị chưa áp dụng (3a)
            F-->>U: Hỏi Ở lại hay Vẫn rời đi (MSG-CHUNG-37)
        end
        U->>F: Bấm Áp dụng cho năm, gửi mọi giá trị đang hiện
        F->>F: Kiểm từng giá trị theo 5a, 5c, 5e, 5f, 5g
        alt Có giá trị sai
            F-->>U: Không lưu gì, báo ở dòng của từng lựa chọn
        else Hợp lệ
            opt Quy chế chưa có tệp bản đã ký (5d)
                F-->>U: Vẫn lưu, dòng hiện nhãn Thiếu tệp
            end
            F->>F: Lưu các giá trị cho năm, ghi nhật ký Đổi chính sách cho giá trị vừa đổi
            opt Giá trị vừa đổi khác giá trị nạp sẵn theo luật
                F->>TGD: Thông báo kiểm soát (Bảng 3.1 dòng 24)
            end
            F-->>U: Báo "Đã áp dụng lựa chọn chính sách năm"
        end
    else Năm đã có lựa chọn
        F-->>U: Hiện các lựa chọn theo Bảng 4.7b
    end

    Note over F,U: Phần dưới là năm đã áp dụng: mỗi lựa chọn lưu ngay khi bấm Lưu
    U->>F: Bấm Sửa ở một lựa chọn, chọn giá trị, bấm Lưu
    alt Không có quyền Đổi chính sách (4a)
        F-->>U: Từ chối
    else Năm đã có bút toán ghi sổ (5b)
        F-->>U: Không mở hộp, hướng dẫn khai báo cho năm sau (QT-36). Bút toán Nháp, Đã hủy không tính
    else Thiếu căn cứ pháp lý (5c)
        F-->>U: Không lưu
    else Giá trị trùng giá trị nạp sẵn theo luật
        F->>F: Lưu, ghi nhật ký Đổi chính sách, vào báo cáo ngoại lệ (QT-85)
        F-->>U: Báo "Đã lưu lựa chọn"
    else Giá trị khác giá trị nạp sẵn theo luật
        alt Để trống lý do (5e)
            F-->>U: Không lưu
        else Chưa gắn quy chế dẫn chiếu (5a)
            F-->>U: Không lưu
        else Đủ lý do và quy chế
            opt Quy chế chưa có tệp bản đã ký (5d)
                F-->>U: Vẫn lưu, quy chế hiện nhãn Thiếu tệp
            end
            F->>F: Lưu, ghi nhật ký Đổi chính sách, vào báo cáo ngoại lệ (QT-85)
            F->>TGD: Thông báo kiểm soát (Bảng 3.1 dòng 24)
            F-->>U: Báo "Đã lưu lựa chọn"
        end
    end
```

## 10. Tham số kiểm soát và lựa chọn của Tổng giám đốc

Lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" quyết định tham số kiểm soát mới có hiệu lực ngay hay phải chờ (QT-88).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Đổi chính sách
    participant F as Finny
    actor TGD as Tổng giám đốc
    actor KTT as Kế toán trưởng

    U->>F: Bấm Sửa ở một tham số kiểm soát
    alt Tham số đang có giá trị Chờ xác nhận (3b)
        F-->>U: Nút Sửa bị tắt, báo đang chờ Tổng giám đốc xác nhận
    else Sửa được
        U->>F: Nhập giá trị mới, bấm Lưu
        Note over U,F: Lựa chọn xác nhận đang Tắt: biểu mẫu có ô Lý do bắt buộc.<br/>Đang Bật: không có ô lý do, lý do nhập ở hộp gửi chung (QT-83 g)
        alt Giá trị ngoài khoảng ở Bảng 4.7d, hoặc để trống lý do (3a)
            F-->>U: Không lưu
        else Lựa chọn xác nhận đang Tắt
            F->>F: Giá trị mới có hiệu lực ngay, ghi nhật ký, vào báo cáo ngoại lệ
            F->>TGD: Thông báo kiểm soát (QT-84)
            F-->>U: Báo "Đã đổi tham số"
        else Lựa chọn xác nhận đang Bật
            F-->>U: Mở hộp Gửi Tổng giám đốc xác nhận
            U->>F: Nhập lý do, bấm Gửi
            F->>F: Lưu ở Chờ xác nhận, vẫn dùng giá trị cũ (QT-82)
            F-->>U: Báo "Đã gửi Tổng giám đốc xác nhận"
            Note over U,TGD: Theo biểu đồ 1 (4a, 4b, 4c)
        end
    end

    TGD->>F: Bấm Sửa ở nhóm Lựa chọn của Tổng giám đốc
    alt Người bấm không giữ vai trò Tổng giám đốc tại công ty (2a)
        F-->>TGD: Nút Sửa bị tắt, gọi thẳng thì từ chối
        Note over F: Kế toán trưởng cũng không đổi được.<br/>Finny không xét ma trận quyền (QT-88)
    else Là Tổng giám đốc
        TGD->>F: Chọn giá trị mới, bấm Lưu
        alt Số ngày nhắc lại ngoài 1 đến 30 (3a)
            F-->>TGD: Không lưu
        else Hợp lệ
            F->>F: Lưu, có hiệu lực ngay, ghi nhật ký, vào báo cáo ngoại lệ
            par Thông báo kiểm soát (QT-84)
                F->>TGD: Mọi người giữ vai trò Tổng giám đốc của công ty
            and
                F->>KTT: Kế toán trưởng của công ty
            end
            F-->>TGD: Báo "Đã lưu lựa chọn"
            Note over F: Tắt xác nhận khi còn tham số Chờ xác nhận<br/>thì đề nghị đó vẫn chờ (3b)
        end
    end
```

## 11. Xem và xuất hệ thống tài khoản

"Tài khoản" ở đây là **tài khoản kế toán** theo Thông tư 99 (111, 112, 642…), không phải tài khoản đăng nhập; tài khoản đăng nhập thuộc FIN-01. Xem cần quyền Xem trên FIN-02. Xuất ra Excel cần thêm quyền Xuất dữ liệu, nạp sẵn cho Kế toán và Kế toán trưởng (FIN-01 Bảng 4.11c); người chỉ có quyền Xem không thấy nút này.

Bước kiểm quyền mở menu Danh mục áp dụng cho mọi màn hình của FIN-02. Quản trị viên không dùng phân hệ này.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Xem
    actor XD as Người có quyền Xuất dữ liệu
    participant F as Finny

    U->>F: Chọn menu Danh mục, Hệ thống tài khoản
    alt Không có quyền Xem trên FIN-02 tại công ty đang làm việc (4b)
        F-->>U: Menu không có nhóm Danh mục
        Note over F: Mở thẳng đường dẫn thì từ chối, ghi nhật ký Bị từ chối
    else Có quyền Xem
        F-->>U: Cây tài khoản dùng chung và tài khoản riêng của công ty, mặc định Đang dùng (QT-01)
        U->>F: Gõ từ khóa, chọn bộ lọc, hoặc đổi công ty
        alt Không có tài khoản khớp (3a)
            F-->>U: Báo không tìm thấy tài khoản phù hợp
        else Có tài khoản khớp
            F-->>U: Tài khoản khớp kèm các cấp trên của nó
        end
        U->>F: Bấm một tài khoản
        F-->>U: Chi tiết và lịch sử thay đổi
        Note over F,U: Liên kết Xem sổ chỉ hiện với người có quyền Xem ở FIN-13

        opt Nút Xuất ra Excel chỉ hiện với người có quyền Xuất dữ liệu
            XD->>F: Bấm Xuất ra Excel
            alt Bộ lọc không còn dòng (6a)
                F-->>XD: Không tạo tệp
            else Lập tệp lỗi (6b)
                F-->>XD: Không tải tệp, không ghi nhật ký Xuất dữ liệu
            else Xong
                F->>F: Xuất đúng dòng, cột đang hiện, ghi nhật ký Xuất dữ liệu
                F-->>XD: Tải tệp, báo số tài khoản đã xuất
            end
        end
    end
```

## 12. Thêm tài khoản con

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo
    participant F as Finny
    participant S as FIN-13 Sổ cái

    U->>F: Chọn tài khoản trên cây, bấm Thêm tài khoản con
    F-->>U: Điền sẵn tài khoản cấp trên, cấp, loại, tính chất số dư, chiều theo dõi (QT-08, QT-11)
    U->>F: Chọn Dùng chung cả nhóm hoặc Riêng của pháp nhân, nhập theo Bảng 4.2, bấm Lưu
    alt Thiếu trường bắt buộc (4a)
        F-->>U: Tô đỏ trường thiếu, không lưu
    else Số hiệu đã có trong tài khoản dùng chung hoặc tài khoản riêng của công ty đó (4b)
        F-->>U: Không lưu (QT-05)
    else Tài khoản dùng chung mới trùng số hiệu tài khoản riêng của công ty khác (4b1)
        F-->>U: Không lưu
    else Tài khoản riêng mà không có tài khoản cấp trên (4c)
        F-->>U: Không lưu (QT-06)
    else Số hiệu con không bắt đầu bằng số hiệu cấp trên (4f)
        F-->>U: Không lưu
    else Tài khoản dùng chung mà cấp trên là tài khoản riêng (4g)
        F-->>U: Không lưu
    else Tài khoản cấp trên đang gắn nguồn tiền Đang dùng hoặc đang chờ Tổng giám đốc xác nhận (4d1, kiểm trước 4d)
        F-->>U: Không lưu (QT-09 c), nêu nguồn tiền hoặc số lượng
    else Dữ liệu hợp lệ
        F->>S: Hỏi tài khoản cấp trên đã có bút toán chưa, kể cả Nháp, trừ Đã hủy
        Note over F,S: Tài khoản con dùng chung: xét mọi pháp nhân.<br/>Tài khoản con riêng: chỉ xét pháp nhân đó
        opt Đã có bút toán, trừ 4111 vì có tài khoản con vẫn ghi được (4d, QT-64)
            F-->>U: Hỏi "Vẫn thêm?" (QT-09 b)
            alt Chọn Không
                F-->>U: Ở lại biểu mẫu, không lưu
            else Chọn Thêm
                Note over F,U: Kiểm tiếp 4e. Bút toán đã có vẫn giữ ở tài khoản cấp trên
            end
        end
        opt Tài khoản ngoài Phụ lục II Thông tư 99 và công ty chưa có quy chế chủ đề Tài khoản (4e)
            F-->>U: Hộp thoại cảnh báo (QT-12)
            alt Chọn Vẫn lưu
                F->>F: Ghi vào báo cáo ngoại lệ (QT-85)
            else Chọn Khai báo quy chế
                Note over F,U: Lưu xong thì mở khai báo quy chế ở 4.7
            end
        end
        F->>F: Lấy Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn của tài khoản cấp trên (4.2 bước 2)
        Note over F: Ba ô này không hiện trên màn hình.<br/>Lệnh gửi kèm một trong ba ô thì bị từ chối
        F->>F: Lưu ở Đang dùng, ghi nhật ký
        F->>F: Tài khoản cấp trên thôi hạch toán trực tiếp (QT-07)
        Note over F: Tài khoản mới dùng chung: áp dụng ở mọi công ty.<br/>Tài khoản riêng: chỉ ở công ty đó.<br/>Riêng 4111 vẫn hạch toán được (5a)
        F-->>U: Báo "Đã thêm tài khoản", chọn sẵn dòng mới
    end
```

## 13. Sửa, ngừng dùng, dùng lại và xóa tài khoản

Mức kiểm soát lập tay chỉ người có quyền Đổi chính sách đổi được (QT-81).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xóa
    participant F as Finny
    participant S as FIN-13 Sổ cái
    actor TGD as Tổng giám đốc

    U->>F: Mở chi tiết tài khoản, bấm Sửa
    opt Tài khoản đã có bút toán, kể cả Nháp (QT-09)
        F-->>U: Khóa số hiệu, loại, tính chất số dư, cấp trên, Được hạch toán, phạm vi, pháp nhân
    end
    U->>F: Sửa tên, bật thêm chiều theo dõi, đổi đánh dấu, bấm Lưu
    alt Bỏ Khóa ghi sổ mà chưa chọn quy chế làm căn cứ (3a)
        F-->>U: Không lưu (QT-11)
    else Mức kiểm soát của tài khoản con lỏng hơn tài khoản cấp trên (3b)
        F-->>U: Không lưu
    else Đổi mức kiểm soát lập tay mà không có quyền Đổi chính sách (3c)
        F-->>U: Từ chối, không lưu
    else Hợp lệ
        opt Bỏ Khóa ghi sổ hoặc đổi mức kiểm soát lập tay (mục 2.3 dòng 13)
            F-->>U: Hỏi lại mật khẩu
            U->>F: Nhập mật khẩu của mình
            Note over F,U: Sai mật khẩu hoặc bấm Đóng thì không lưu
        end
        F->>F: Kiểm như luồng thêm, lưu, ghi nhật ký
        opt Bật chiều theo dõi ở tài khoản cấp trên
            F->>F: Tài khoản con bật theo (QT-08)
        end
        opt Đổi mức kiểm soát lập tay hoặc bỏ Khóa ghi sổ
            F->>TGD: Thông báo kiểm soát, vào báo cáo ngoại lệ (QT-84, QT-85)
        end
        F-->>U: Báo "Đã lưu tài khoản"
    end

    X->>F: Bấm Ngừng dùng, đồng ý ở hộp xác nhận
    F->>S: Hỏi số dư ở mọi pháp nhân, theo đối tượng công nợ và nguyên tệ (QT-10)
    alt Còn số dư (1a, kiểm trước 1b và 1c)
        F-->>X: Không đổi trạng thái, nêu số dư tổng, hoặc một đối tượng, hoặc một loại ngoại tệ
        Note over F,X: Nêu pháp nhân đang làm việc trước, kèm liên kết Xem sổ.<br/>Pháp nhân khác: chỉ tên, không liên kết. Không có quyền Xem ở đó: không nêu tên.<br/>Không có quyền Xem ở FIN-13: không số tiền, không liên kết
    else Còn tài khoản con Đang dùng (1b)
        F-->>X: Không đổi trạng thái
    else Còn danh mục khác Đang dùng đang gắn (1c)
        F-->>X: Không đổi trạng thái, hiện danh sách mục
    else Đang gắn nguồn tiền chờ Tổng giám đốc xác nhận (1c, QT-60 e; có cả nguồn tiền Đang dùng thì hiện câu của nguồn tiền Đang dùng)
        F-->>X: Không đổi trạng thái
    else Được phép
        Note over F: Dòng gắn chỉ tiêu (4.5) và dòng nối (4.19) không chặn
        F->>F: Chuyển Ngừng dùng, ghi nhật ký
        F-->>X: Báo "Đã ngừng dùng tài khoản"
    end

    X->>F: Bấm Dùng lại ở tài khoản Ngừng dùng
    alt Tài khoản cấp trên đang Ngừng dùng (2a)
        F-->>X: Không đổi trạng thái
    else Được phép
        F->>F: Trở về Đang dùng, ghi nhật ký
        F-->>X: Báo "Đã dùng lại tài khoản"
    end

    X->>F: Bấm Xóa
    alt Đã dùng trong bút toán hoặc danh mục khác (3a)
        F-->>X: Không xóa, hướng dẫn ngừng dùng (QT-02)
    else Đang gắn nguồn tiền chờ Tổng giám đốc xác nhận (3b, xét sau 3a)
        F-->>X: Không xóa
    else Chưa dùng
        F-->>X: Hỏi xác nhận
        X->>F: Đồng ý
        F->>F: Xóa, ghi nhật ký
        opt Tài khoản cấp trên hết tài khoản con
            F->>F: Tài khoản cấp trên được hạch toán trực tiếp trở lại (QT-07)
        end
        F-->>X: Báo đã xóa, chọn sẵn tài khoản cấp trên
    end
```

## 14. Gắn tài khoản vào chỉ tiêu báo cáo

Cây chỉ tiêu B01, B02, B03 được nạp sẵn và chỉ xem. Người dùng chỉ khai dòng gắn tài khoản của từng chỉ tiêu. Soát lại theo đặc tả bản fb1f16c (23/12/2026): cây dựng từ cột Chỉ tiêu cấp trên (QT-24 e); mọi chỉ tiêu B03 không có nút Thêm dòng, chỉ tiêu 60 không có dòng gắn (QT-91 c); lệnh gửi thẳng vào dòng tổng và chỉ tiêu B03 bị từ chối (QT-24 a). Soát lại lần nữa ngày 25/12/2026 (US-13) theo bản 4ce37d6: tài khoản lưỡng tính, kỳ hạn và cách từng tài khoản chi tiết đọc theo ô của chính tài khoản, kể cả tài khoản con (QT-26 a, b, 5b, 5e, Bảng 4.5 trường 6), thay cho danh sách số hiệu của issue #73. Hai người sửa cùng một dòng gắn thì ai lưu trước được giữ (chủ dự án chốt 23/12/2026), như dòng nối ở biểu đồ 15.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo, Sửa, Xóa
    participant F as Finny

    U->>F: Chọn mẫu B01, B02 hoặc B03
    F-->>U: Chỉ tiêu nạp sẵn: mã số, tên, dòng tổng, công thức, ghi âm, số dòng đã gắn (QT-24)
    Note over F,U: B01 hiện cây theo cột Chỉ tiêu cấp trên, B02 và B03 hiện danh sách phẳng (QT-24 e)
    opt Tìm theo mã số, tên, hoặc lọc chưa có dòng gắn, dòng tổng, ghi âm
        F-->>U: Chỉ tiêu khớp, giữ các chỉ tiêu cấp trên
    end
    U->>F: Bấm một chỉ tiêu
    alt Chỉ tiêu chi tiết hoặc chỉ tiêu 61 của B03
        F-->>U: Dòng gắn sẵn "Theo chỉ tiêu lưu chuyển tiền trên dòng tiền", không thêm, không sửa, không xóa (QT-91 e)
        Note over F,U: Đường dẫn mở Bảng nối chỉ tiêu lưu chuyển tiền, xem biểu đồ 15
    else Chỉ tiêu 60 của B03
        F-->>U: Không có dòng gắn, không có nút Thêm dòng, hiện câu lấy số theo chỉ tiêu 110 của B01 (QT-91 c)
    else Dòng tổng
        F-->>U: Chỉ có công thức nạp sẵn, không có nút Thêm dòng (QT-24 d)
    else Chỉ tiêu khác
        F-->>U: Các dòng gắn tài khoản của chỉ tiêu, hoặc câu chưa có dòng gắn
        U->>F: Thêm dòng, sửa hoặc xóa một dòng, bấm Lưu
        Note over F,U: Ô tài khoản chỉ có tài khoản dùng chung (QT-04).<br/>Ô Cách lấy số và Kỳ hạn chỉ có các giá trị tài khoản đang chọn nhận được
        alt Xóa dòng gắn nạp sẵn của B01, B02 (6a)
            F-->>U: Không xóa
        else Thiếu trường bắt buộc (5c)
            F-->>U: Không lưu, tô đỏ mọi ô còn trống, báo câu của ô trống đầu tiên: Tài khoản, Cách lấy số, Dấu, Kỳ hạn
        else Dòng đã bị người khác sửa hoặc xóa từ lúc mở (2.3 dòng 6)
            F-->>U: Không lưu, không ghi đè, báo ai đổi hoặc xóa và lúc nào
        else Trùng dòng đã có: cùng tài khoản, cách lấy số, tài khoản đối ứng, kỳ hạn (5a)
            F-->>U: Không lưu (QT-25)
        else Tính chất số dư của tài khoản là Lưỡng tính mà cách lấy số ngoài danh sách được chọn (5b, QT-26)
            alt Tài khoản có Lấy số từng tài khoản chi tiết
                F-->>U: Không lưu, báo chọn cách theo đối tác, từng đối tượng hoặc từng tài khoản chi tiết
            else Tài khoản khác
                F-->>U: Không lưu, báo chọn cách theo đối tác hoặc từng đối tượng
            end
        else Có tài khoản đối ứng mà cách lấy số không phải phát sinh (5d)
            F-->>U: Không lưu
        else Tài khoản Không tách mà kỳ hạn khác Không tách (5e)
            F-->>U: Không lưu, báo tài khoản không tách kỳ hạn
        else Tài khoản Tách mà kỳ hạn là Tương đương tiền (5e)
            F-->>U: Không lưu, báo tài khoản không chọn được Tương đương tiền
        else Gửi thẳng tài khoản riêng, tài khoản đã ngừng dùng, tài khoản đối ứng ở B01, cách theo chỉ tiêu lưu chuyển tiền ở B01 hoặc B02 (issue #69 dòng 17 đến 20)
            F-->>U: Không lưu
        else Hợp lệ
            F->>F: Lưu, hoặc xóa sau khi hỏi xác nhận. Ghi nhật ký, vào báo cáo ngoại lệ (QT-85)
            Note over F: Báo cáo tài chính đã lập giữ nguyên số đã lấy
            F-->>U: Báo đã lưu, ở lại danh sách dòng gắn
        end
    end
    opt Gửi thẳng lệnh thêm dòng vào dòng tổng hoặc vào bất kỳ chỉ tiêu nào của B03, hoặc sửa, xóa dòng nạp sẵn của B03
        F-->>U: Từ chối, không lưu (QT-24 a, QT-93 h)
    end
```

## 15. Bảng nối chỉ tiêu lưu chuyển tiền

Bảng dùng chung cả nhóm và được nạp sẵn. Nửa dưới của biểu đồ là việc FIN-13 dùng bảng này khi một dòng tiền được ghi sổ (QT-90). Soát lại theo đặc tả bản fb1f16c (23/12/2026): thử tra có nút Xem chỉ tiêu và hai ô bắt buộc (3a, 3b), thiếu trường khi lưu báo theo thứ tự ô (5e). Thử tra và ô Chỉ tiêu lưu chuyển tiền của nghiệp vụ mẫu (4.11, Bảng 4.11a dòng 7) tra theo cùng thứ tự với lúc ghi sổ, trừ bậc do phân hệ lập chứng từ quy định. Theo trả lời của BA ở issue #69, #70 (23/12/2026, đặc tả chưa chép vào): chỉ tiêu 60 có câu riêng, 5d xét cùng chiều và tài khoản con, tài khoản đối ứng và nghiệp vụ mẫu đã ngừng dùng gửi thẳng có câu riêng (dòng 21, 22), dòng nối đã có thì vẫn đổi được chỉ tiêu (dòng 23).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người dùng
    participant F as Finny
    participant S as FIN-13 Sổ cái

    U->>F: Mở trang Danh mục, Nối lưu chuyển tiền, hoặc đường dẫn ở mẫu B03
    alt Người mở giữ vai trò Quản trị (1a)
        F-->>U: Không hiện bảng
    else Có quyền Xem
        F-->>U: Bảng nối: chiều, tài khoản đối ứng, nghiệp vụ mẫu, chỉ tiêu, Nạp sẵn hoặc Tự thêm, người sửa gần nhất
    end

    opt Lọc theo chiều, chỉ tiêu, tìm theo số hiệu tài khoản đối ứng
        F-->>U: Dòng khớp, không có thì câu không có dòng nối phù hợp
    end

    opt Thử tra
        U->>F: Chọn chiều, tài khoản đối ứng, nghiệp vụ mẫu nếu có, bấm Xem chỉ tiêu
        alt Chưa chọn chiều (3a)
            F-->>U: Không tra, báo ở ô Chiều
        else Chưa chọn tài khoản đối ứng (3b)
            F-->>U: Không tra, báo ở ô Tài khoản đối ứng
        else Đủ hai ô
            F-->>U: Chỉ tiêu sẽ gắn và dòng nối đã khớp, không khớp thì Chưa phân loại (QT-90 d, QT-92)
        end
        Note over F,U: Chỉ để xem, không lưu gì
    end

    U->>F: Thêm dòng hoặc sửa một dòng, bấm Lưu
    Note over F,U: Dòng nạp sẵn chỉ đổi được chỉ tiêu. Dòng tự thêm đổi được mọi ô
    alt Trùng dòng đã có ở cả ba ô: chiều, tài khoản đối ứng, nghiệp vụ mẫu (5a)
        F-->>U: Không lưu
    else Tài khoản đối ứng là tài khoản riêng (5b), hoặc chọn mới tài khoản, nghiệp vụ mẫu đã ngừng dùng (issue #69 dòng 21, 22)
        F-->>U: Không lưu (QT-04)
    else Chỉ tiêu là dòng tổng (5c), hoặc là chỉ tiêu 60 (issue #69 dòng 12)
        F-->>U: Không lưu
    else Nghiệp vụ mẫu không có dòng tiền cùng chiều đối ứng tài khoản đã chọn hoặc tài khoản con của nó (5d)
        F-->>U: Không lưu
    else Thiếu trường bắt buộc (5e)
        F-->>U: Không lưu, tô đỏ mọi ô còn trống, báo câu của ô trống đầu tiên: Chiều, Tài khoản đối ứng, Chỉ tiêu
    else Hợp lệ
        F->>F: Lưu, dòng mới mang nhãn Tự thêm. Ghi nhật ký, vào báo cáo ngoại lệ (QT-85)
        F-->>U: Báo "Đã thêm dòng nối" hoặc "Đã đổi dòng", chọn sẵn dòng
    end
    Note over F,U: Khi sửa hoặc xóa: dòng đã bị người khác sửa hoặc xóa từ lúc mở thì không lưu (2.3 dòng 6)

    U->>F: Bấm Xóa trên một dòng
    alt Dòng nạp sẵn (7a)
        F-->>U: Không có nút Xóa, gửi thẳng thì không xóa
    else Dòng tự thêm
        F-->>U: Hỏi xác nhận
        U->>F: Bấm Xóa dòng
        F->>F: Xóa, ghi nhật ký, vào báo cáo ngoại lệ
        F-->>U: Báo đã xóa, chọn sẵn dòng liền trên
    end

    S->>F: Một dòng tiền được ghi sổ, cần chỉ tiêu lưu chuyển tiền
    alt Phân hệ lập chứng từ đã quy định chỉ tiêu
        F-->>S: Dùng chỉ tiêu của phân hệ
    else Có dòng nối cùng nghiệp vụ mẫu, cùng chiều, tài khoản đối ứng khớp
        F-->>S: Dùng dòng có tài khoản chi tiết nhất
    else Có dòng không nghiệp vụ mẫu, cùng chiều, tài khoản đối ứng khớp
        F-->>S: Dùng dòng có tài khoản chi tiết nhất, ví dụ 6421 trước 642
    else Không dòng nào khớp
        F-->>S: Gắn Chưa phân loại, cảnh báo trước khi khóa kỳ (QT-92)
    end
    Note over F,S: Dòng tiền đã ghi sổ giữ chỉ tiêu cũ khi bảng đổi
```

## 16. Quy chế hạch toán

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo, Sửa
    actor X as Người có quyền Xóa
    participant F as Finny

    U->>F: Mở thẻ Quy chế hạch toán, thêm hoặc sửa quy chế theo Bảng 4.7a, đính kèm tệp đã ký, bấm Lưu
    Note over F,U: Quy chế đang được dẫn chiếu: khóa số văn bản, chủ đề, ngày áp dụng.<br/>Tệp cũ giữ nhãn Đã thay
    alt Thiếu trường bắt buộc (3c)
        F-->>U: Tô đỏ trường thiếu, không lưu
    else Ngày ban hành sau hôm nay (3d)
        F-->>U: Không lưu
    else Ngày áp dụng trước ngày ban hành (3e)
        F-->>U: Không lưu
    else Số văn bản đã có ở công ty này (3a)
        F-->>U: Không lưu (QT-34)
    else Tệp văn bản đã ký lớn hơn 20 MB (3f)
        F-->>U: Không nhận tệp, không lưu, biểu mẫu giữ mở cùng dữ liệu
    else Không lưu được tệp vào kho tệp (3g)
        F-->>U: Không lưu, biểu mẫu giữ mở cùng dữ liệu
    else Hợp lệ
        F->>F: Lưu, ghi nhật ký
        opt Sửa quy chế đang được dẫn chiếu
            F->>F: Đưa vào báo cáo ngoại lệ (QT-85)
        end
        F-->>U: Báo "Đã lưu quy chế", chọn sẵn dòng quy chế
    end

    X->>F: Bấm Xóa ở một quy chế
    alt Đang được một lựa chọn chính sách dẫn chiếu (3b)
        F-->>X: Không xóa (QT-34)
    else Xóa được
        F-->>X: Hỏi xác nhận
        X->>F: Bấm Xóa
        F->>F: Xóa, ghi nhật ký
        F-->>X: Báo "Đã xóa quy chế"
    end
```

## 17. Hạng mục chi phí: thêm, kích hoạt, ngừng dùng

Hạng mục mới lưu ở Chưa kích hoạt và chưa chọn được trên chứng từ. Hạng mục "Chi phí cho dự án" do hệ thống nạp sẵn, không có nút Sửa, Ngừng dùng, Xóa (QT-38).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor T as Người có quyền Tạo
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xóa
    participant F as Finny

    T->>F: Bấm Thêm hạng mục, chọn nhóm cha, nhập Bảng 4.8a và dòng hồ sơ Bảng 4.8b, bấm Lưu
    alt Thiếu trường bắt buộc, hoặc mã hạng mục đã có (5a, 5b)
        F-->>T: Không lưu
    else Tên trùng hoặc gần trùng hạng mục đã có, kể cả Ngừng dùng (5b1)
        F-->>T: Không lưu, gợi ý dùng lại hạng mục đã có
    else Nhóm cha là một hạng mục cấp 2 (5c)
        F-->>T: Không lưu
    else Sai tính chất chi phí hoặc tài khoản gợi ý (5d, 5e, 5g)
        F-->>T: Không lưu (QT-39, QT-40)
    else Hai dòng hồ sơ trùng tên (5f)
        F-->>T: Không lưu (QT-42)
    else Hợp lệ
        F->>F: Lưu ở Chưa kích hoạt, ghi nhật ký
        F-->>T: Báo "Đã thêm hạng mục", chọn sẵn dòng mới
    end

    U->>F: Mở hạng mục Chưa kích hoạt, bấm Kích hoạt
    alt Nhóm cấp 1
        Note over F: Chỉ cần mã, tên và tính chất chi phí
        F->>F: Chuyển sang Đang dùng, ghi nhật ký
    else Hạng mục cấp 2 thiếu căn cứ pháp lý, điều kiện được trừ hoặc hồ sơ bắt buộc (2a)
        F-->>U: Liệt kê mục còn thiếu, giữ Chưa kích hoạt (QT-41)
    else Nhóm cha chưa Đang dùng (2b)
        F-->>U: Không kích hoạt, hãy kích hoạt nhóm cha trước
    else Đủ điều kiện
        F->>F: Chuyển sang Đang dùng, ghi nhật ký
        F-->>U: Báo "Đã kích hoạt hạng mục", chọn được trên chứng từ
    end

    U->>F: Sửa hạng mục đang dùng, bấm Lưu
    alt Sửa thành thiếu căn cứ, điều kiện được trừ hoặc mọi hồ sơ bắt buộc (1a)
        F-->>U: Không lưu
    else Hợp lệ
        F->>F: Lưu, ghi nhật ký
        opt Đã có bút toán mà đổi tài khoản gợi ý, được trừ, tính chất, yếu tố
            F->>F: Đưa vào báo cáo ngoại lệ, bút toán đã ghi sổ giữ nguyên (QT-85)
        end
    end

    X->>F: Bấm Ngừng dùng
    alt Nhóm cấp 1 còn hạng mục cấp 2 Đang dùng (1a)
        F-->>X: Không đổi
    else Được phép
        opt Còn phiếu chưa ghi sổ dùng hạng mục (1b)
            F-->>X: Hộp xác nhận nêu thêm số phiếu, các phiếu vẫn giữ hạng mục
        end
        X->>F: Đồng ý
        F->>F: Chuyển sang Ngừng dùng, ghi nhật ký (QT-02)
    end

    X->>F: Bấm Dùng lại
    alt Không còn đủ điều kiện như khi kích hoạt (3a)
        F-->>X: Giữ Ngừng dùng, nêu mục còn thiếu
    else Nhóm cha đang Ngừng dùng (3b)
        F-->>X: Không đổi, hãy dùng lại nhóm trước
    else Được phép
        F->>F: Chuyển sang Đang dùng, ghi nhật ký
    end

    X->>F: Bấm Xóa
    alt Hạng mục đã được dùng (2a)
        F-->>X: Không xóa, hãy ngừng dùng (QT-02)
    else Nhóm cấp 1 còn hạng mục cấp 2 (2b)
        F-->>X: Không xóa
    else Xóa được
        F-->>X: Hỏi xác nhận
        X->>F: Đồng ý
        F->>F: Xóa hạng mục cùng các dòng hồ sơ, ghi nhật ký
    end
```

## 18. Dự án và hạng mục con

Hạng mục con là tầng thứ ba của hạng mục chi phí, khai trong từng dự án (QT-38).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor T as Người có quyền Tạo
    actor X as Người có quyền Xóa
    participant F as Finny

    T->>F: Bấm Thêm dự án, nhập mã, tên, khách hàng, người quản lý, ngày bắt đầu, ngày kết thúc, bấm Lưu
    Note over F,T: Ô khách hàng chỉ hiện đối tác Đang dùng là khách hàng.<br/>Sửa dự án: mã khóa khi đã có bút toán, trạng thái chỉ xem
    alt Thiếu mã hoặc tên (3c)
        F-->>T: Không lưu
    else Mã đã có ở công ty này (3a)
        F-->>T: Không lưu (QT-57)
    else Ngày kết thúc trước ngày bắt đầu (3b)
        F-->>T: Không lưu
    else Hợp lệ
        F->>F: Lưu ở Đang thực hiện, ghi nhật ký (QT-58)
        opt Dự án không có khách hàng (3d)
            Note over F: Dự án nội bộ: không chọn được ở ô Dự án trên chứng từ,<br/>không thêm được hạng mục con (QT-40)
        end
        F-->>T: Báo "Đã thêm dự án", chọn sẵn dòng
    end

    T->>F: Mở một dự án, bấm Thêm hạng mục con
    alt Dự án đã đóng hoặc là dự án nội bộ (1c, 1d)
        F-->>T: Không có nút, gọi thẳng thì từ chối
    else Dự án Đang thực hiện
        T->>F: Nhập mã, tên theo Bảng 4.15b, bấm Lưu
        alt Mã đã có trong dự án, hoặc tên trùng, gần trùng hạng mục con đã có (1a, 1b)
            F-->>T: Không lưu
        else Hợp lệ
            F->>F: Lưu ở Đang dùng, ghi nhật ký
            F-->>T: Báo "Đã thêm hạng mục con"
        end
    end

    X->>F: Mở một dự án, bấm Đóng dự án, Dùng lại hoặc Xóa
    alt Đóng dự án
        F-->>X: Hỏi xác nhận
        X->>F: Đồng ý
        F->>F: Đổi sang Đã đóng, ghi nhật ký. Không chọn được trên chứng từ mới (QT-02)
    else Dùng lại
        F->>F: Dự án Đã đóng về Đang thực hiện, ghi nhật ký
    else Xóa dự án đã được dùng (5a)
        F-->>X: Không xóa, gợi ý chuyển Đã đóng
    else Xóa dự án chưa dùng
        F-->>X: Hỏi xác nhận
        X->>F: Đồng ý
        F->>F: Xóa, ghi nhật ký
    end
```

## 19. Loại chứng từ và quy định đính kèm

Quy định "Cần đính kèm" chỉ quyết định nhãn Thiếu tệp, không chặn ghi sổ (QT-46). Loại Phiếu kế toán không ngừng dùng và không xóa được (QT-76).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo, Sửa
    actor X as Người có quyền Xóa
    participant F as Finny
    actor TGD as Tổng giám đốc
    participant S as FIN-13 Sổ cái

    U->>F: Thêm hoặc sửa loại chứng từ theo Bảng 4.10a, bấm Lưu
    alt Mã loại chứng từ đã tồn tại (3a)
        F-->>U: Không lưu (QT-43)
    else Chưa nhập tên (3g) hoặc chưa chọn thời hạn lưu trữ (3c)
        F-->>U: Không lưu
    else Giảm thời hạn lưu trữ của loại đã có chứng từ (3h)
        F-->>U: Không lưu (QT-44)
    else Chọn 5 năm cho loại dùng trực tiếp để ghi sổ (3i)
        F-->>U: Không lưu
    else Mẫu số gợi ý sai luật đánh số (3d)
        F-->>U: Không lưu, báo lỗi như 4.17 (QT-71)
    else Hợp lệ
        opt Đánh dấu Mẫu tự thiết kế mà chưa có quy chế chủ đề Chứng từ (3b)
            F-->>U: Hộp thoại cảnh báo (QT-45)
            alt Chọn Vẫn lưu
                F->>F: Ghi vào báo cáo ngoại lệ (QT-85)
            else Chọn Khai báo quy chế
                Note over F,U: Lưu xong thì mở khai báo quy chế ở 4.7
            end
        end
        F->>F: Lưu ở Đang dùng, ghi nhật ký
        opt Thêm mới
            F->>F: Tạo sẵn dòng quy định chung, Cần đính kèm mặc định Có
        end
        opt Đổi thời hạn lưu trữ
            F->>TGD: Thông báo kiểm soát (QT-84)
        end
        F-->>U: Mở chi tiết loại chứng từ
    end

    U->>F: Bật hoặc tắt Cần đính kèm ở quy định chung, hoặc thêm quy định riêng cho một công ty
    alt Công ty đã có quy định riêng cho loại chứng từ này (5a)
        F-->>U: Không lưu
    else Hợp lệ
        F->>F: Lưu, ghi nhật ký. Mỗi lần đổi Cần đính kèm vào báo cáo ngoại lệ (QT-85)
    end

    S->>F: Ghi sổ một chứng từ, hỏi quy định đính kèm
    F-->>S: Quy định riêng của công ty nếu có, không có thì quy định chung
    Note over F,S: Thiếu tệp vẫn ghi sổ được, chứng từ hiện nhãn Thiếu tệp.<br/>Tắt Cần đính kèm thì nhãn mất ngay

    X->>F: Bấm Ngừng dùng hoặc Xóa trên một loại chứng từ
    alt Loại là Phiếu kế toán (3f)
        F-->>X: Không ngừng dùng, không xóa
    else Ngừng dùng
        F-->>X: Hỏi xác nhận
        X->>F: Đồng ý
        F->>F: Chuyển Ngừng dùng, ghi nhật ký. Không chọn được khi lập chứng từ mới
    else Xóa loại đã được dùng (2a)
        F-->>X: Không xóa (QT-02)
    else Xóa loại chưa dùng
        F-->>X: Hỏi xác nhận
        X->>F: Bấm Xóa
        F->>F: Xóa loại chứng từ cùng các quy định của nó, ghi nhật ký
    end
```

Xóa dòng quy định riêng của một công ty: sau khi hỏi xác nhận, công ty quay về quy định chung và việc xóa vào báo cáo ngoại lệ.

## 20. Quy tắc đánh số chứng từ

Loại chứng từ ở 4.10 chỉ giữ gợi ý mặc định. Cách đánh số thật của từng công ty thiết lập ở đây, và bị khóa sau lần cấp số đầu tiên (QT-73).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xóa
    participant F as Finny
    participant S as FIN-13 Sổ cái

    U->>F: Bấm Thiết lập ở một loại chứng từ
    alt Quy tắc đã dùng để cấp số (2a)
        F-->>U: Không có nút Thiết lập, chỉ xem
    else Chưa dùng
        F-->>U: Các cách gợi ý kèm số ví dụ, cách đầu là gợi ý mặc định (QT-72)
        alt Gõ số chứng từ gần nhất đang dùng
            alt Không nhận ra mẫu (3a)
                F-->>U: Báo không nhận ra, giữ nguyên biểu mẫu
            else Nhận ra mẫu (3b)
                F-->>U: Điền tiền tố, mẫu số, độ dài, chu kỳ, số bắt đầu là số tiếp theo
            end
        else Chọn một cách gợi ý hoặc gõ mẫu riêng
            F-->>U: Hiện lại số ví dụ
        end
        U->>F: Chỉnh tiền tố, độ dài, chu kỳ, số bắt đầu, ngày hiệu lực, bấm Lưu
        alt Mẫu số thiếu phần số thứ tự, hoặc thiếu năm, tháng theo chu kỳ đánh lại (5a, 5b, 5c)
            F-->>U: Không lưu (QT-71)
        else Độ dài, số bắt đầu, tiền tố sai, hoặc đã có quy tắc cùng ngày hiệu lực (5d đến 5g)
            F-->>U: Không lưu (QT-70)
        else Hợp lệ
            F->>F: Lưu ở Đã tự chọn, ghi nhật ký
            F-->>U: Hiện số đầu tiên sẽ cấp
        end
    end

    S->>F: Chứng từ đầu tiên của loại rời nháp, xin số
    alt Công ty chưa thiết lập (1a)
        F->>F: Cấp số theo gợi ý mặc định, khóa quy tắc, trạng thái vẫn Đang dùng gợi ý
    else Đã thiết lập
        F->>F: Dùng quy tắc có hiệu lực tại ngày chứng từ, rồi khóa quy tắc
    end
    F-->>S: Số chứng từ
    Note over F,S: Số thứ tự vượt độ dài phần số thì vẫn cấp, hiện đủ chữ số (7a).<br/>Chứng từ nhập bù đến hết 2026 giữ số gốc, không khóa quy tắc

    U->>F: Bấm Đổi từ ngày ở quy tắc đã khóa, nhập ngày hiệu lực mới và cách đánh số mới
    alt Ngày mới trước hôm nay (3b)
        F-->>U: Không lưu
    else Không phải ngày đầu chu kỳ kế tiếp (3a)
        F-->>U: Không lưu (QT-73)
    else Không qua các kiểm tra của bước 5 (5a đến 5h)
        F-->>U: Không lưu
    else Số đầu tiên trùng số đã cấp (3c)
        F-->>U: Không lưu (QT-74)
    else Hợp lệ
        F-->>U: Hỏi xác nhận đổi cách đánh số từ ngày
        U->>F: Bấm Đổi từ ngày
        F->>F: Lưu quy tắc mới. Quy tắc cũ và số đã cấp giữ nguyên
        F->>F: Ghi nhật ký, đưa vào báo cáo ngoại lệ (QT-85)
        F-->>U: Báo "Đã đổi cách đánh số", hiện cả hai quy tắc
    end

    X->>F: Bấm Xóa trên một quy tắc
    alt Quy tắc đã dùng để cấp số (2a)
        F-->>X: Không xóa
    else Chưa dùng
        F-->>X: Hỏi xác nhận
        X->>F: Bấm Xóa
        F->>F: Xóa, ghi nhật ký
        Note over F: Quy tắc bị xóa thay cho quy tắc liền trước thì dùng tiếp quy tắc đó.<br/>Không thì loại chứng từ quay về gợi ý mặc định (QT-72)
    end
```

Số bút toán thiết lập ở dòng "Số bút toán" theo cùng khuôn: chỉ đổi tiền tố, mẫu số và độ dài phần số; chu kỳ cố định Theo năm, số bắt đầu cố định 1 (QT-75). Quy tắc đã dùng để cấp số bút toán thì đổi theo luồng Đổi từ ngày.

## 21. Nghiệp vụ mẫu và tài khoản ngầm định

Hai danh mục này phục vụ việc gợi ý định khoản và điền sẵn tài khoản khi lập chứng từ ở phân hệ khác.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor U as Người có quyền Tạo, Sửa
    actor X as Người có quyền Xóa
    participant F as Finny
    participant C as Phân hệ lập chứng từ

    U->>F: Thêm hoặc sửa nghiệp vụ mẫu: phần chung Bảng 4.11a, dòng định khoản Bảng 4.11b, bấm Lưu
    Note over F,U: Ô tài khoản Nợ, Có chỉ hiện tài khoản dùng chung Đang dùng (QT-04)
    alt Chưa nhập tên nghiệp vụ (4d)
        F-->>U: Không lưu
    else Hai dòng trùng số thứ tự (4e)
        F-->>U: Không lưu
    else Mã nghiệp vụ đã tồn tại (4a)
        F-->>U: Không lưu (QT-48)
    else Chưa có dòng định khoản nào (4b)
        F-->>U: Không lưu (QT-49)
    else Có dòng thiếu tài khoản Nợ hoặc tài khoản Có (4c)
        F-->>U: Không lưu
    else Hợp lệ
        F->>F: Lưu ở Đang dùng, ghi nhật ký
        F-->>U: Báo đã lưu nghiệp vụ mẫu
    end

    X->>F: Bấm Xóa trên một nghiệp vụ mẫu
    alt Nghiệp vụ nạp sẵn (2a)
        F-->>X: Không xóa (QT-48)
    else Đã có bút toán dùng nghiệp vụ này (2b)
        F-->>X: Không xóa (QT-02)
    else Xóa được
        F-->>X: Hỏi xác nhận
        X->>F: Đồng ý
        F->>F: Xóa, ghi nhật ký
    end

    U->>F: Thêm hoặc sửa tài khoản ngầm định theo Bảng 4.12, bấm Lưu
    alt Thiếu vai trò dòng, bên hoặc tài khoản (3b)
        F-->>U: Không lưu
    else Trùng công ty, loại chứng từ, loại nghiệp vụ và vai trò dòng với dòng đã có (3a)
        F-->>U: Không lưu (QT-50)
    else Hợp lệ
        F->>F: Lưu ở Đang dùng, ghi nhật ký, vào báo cáo ngoại lệ (QT-85)
        Note over F: Chỉ áp dụng cho chứng từ lập sau lúc đổi
    end

    C->>F: Lập chứng từ, hỏi tài khoản điền sẵn cho một vai trò dòng
    F->>F: Tìm dòng Đang dùng khớp loại nghiệp vụ và vai trò dòng, xét bốn bậc (QT-50)
    alt 1. Có dòng riêng của công ty, đúng loại chứng từ
        F-->>C: Tài khoản của dòng đó
    else 2. Có dòng riêng của công ty, để trống loại chứng từ
        F-->>C: Tài khoản của dòng đó
    else 3. Có dòng dùng chung, đúng loại chứng từ
        F-->>C: Tài khoản của dòng đó
    else 4. Có dòng dùng chung, để trống loại chứng từ
        F-->>C: Tài khoản của dòng đó
    else Không bậc nào khớp (4a)
        F-->>C: Ô tài khoản để trống, người lập tự chọn
    end
    Note over F,C: Trong mỗi bậc, dòng đúng loại nghiệp vụ xét trước dòng để trống loại nghiệp vụ.<br/>Người lập sửa được tài khoản trước khi ghi sổ
```

Ngừng dùng và dùng lại ở cả hai danh mục: ngừng dùng thì hỏi xác nhận, dùng lại thì không hỏi. Mục Ngừng dùng không còn đưa vào gợi ý định khoản hay điền sẵn. Tài khoản ngầm định không có nút Xóa.

## 22. Loại tiền

Loại tiền dùng chung cả nhóm. Không có danh mục tỷ giá: tỷ giá tính trên dòng bút toán từ số tiền Việt chia số nguyên tệ (QT-54, làm ở FIN-13). Vẽ lại theo bản BA `8586a38` ngày 17/12/2026.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor T as Người có quyền Tạo
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xóa
    participant F as Finny

    T->>F: Bấm Thêm loại tiền, nhập Bảng 4.13a, bấm Lưu
    alt Mã loại tiền đã tồn tại (2a)
        F-->>T: Không lưu (QT-52)
    else Mã không đúng 3 chữ cái in hoa (2e)
        F-->>T: Không lưu (QT-52)
    else Chưa nhập tên loại tiền (2f)
        F-->>T: Không lưu
    else Đánh dấu đồng tiền hạch toán cho loại khác VND (2b)
        F-->>T: Không lưu (QT-52)
    else Hợp lệ
        F->>F: Lưu ở Đang dùng, ghi nhật ký
        F-->>T: Báo "Đã thêm loại tiền", chọn sẵn dòng (QT-93 a)
    end

    U->>F: Bấm Sửa, đổi tên hoặc số chữ số thập phân, bấm Lưu
    alt Chưa nhập tên (2f)
        F-->>U: Không lưu
    else Đổi mã, hoặc đổi số chữ số thập phân của loại tiền đã được dùng
        F-->>U: Không lưu, ô bị khóa (Bảng 4.13a)
    else Hợp lệ
        F->>F: Lưu, ghi nhật ký giá trị trước và sau
        F-->>U: Báo "Đã lưu loại tiền"
    end

    X->>F: Bấm Ngừng dùng, Dùng lại hoặc Xóa một loại tiền
    alt Ngừng dùng VND (2c)
        F-->>X: Không đổi gì (QT-52)
    else Ngừng dùng loại tiền còn nguồn tiền Đang dùng gắn vào (2g)
        F-->>X: Không đổi trạng thái
    else Xóa loại tiền đã được dùng (2d)
        F-->>X: Không xóa (QT-02)
    else Dùng lại
        F->>F: Chuyển Đang dùng, ghi nhật ký
        F-->>X: Báo "Đã dùng lại loại tiền"
    else Ngừng dùng hoặc xóa được phép
        F-->>X: Hỏi xác nhận (QT-93 d)
        X->>F: Đồng ý
        F->>F: Ngừng dùng hoặc xóa, ghi nhật ký
        F-->>X: Báo "Đã ngừng dùng" hoặc "Đã xóa loại tiền"
    end
```

## 23. Nhập tỷ giá, nhập từ tệp, thay dòng sai

Dòng tỷ giá đã dùng để tính trên chứng từ thì không sửa, không xóa; muốn sửa phải "Thay dòng sai" (QT-03, QT-79).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor T as Người có quyền Tạo
    actor U as Người có quyền Sửa
    participant F as Finny
    actor TGD as Tổng giám đốc

    T->>F: Bấm Thêm tỷ giá: chọn ngoại tệ, ngày, ngân hàng công bố, loại tỷ giá
    F-->>T: Ô ngân hàng điền sẵn ngân hàng mặc định của loại tiền
    alt Loại tỷ giá là Trung bình
        T->>F: Nhập tỷ giá mua và bán chuyển khoản
        F-->>T: Tính trung bình cộng (QT-53)
    else Loại Mua hoặc Bán
        T->>F: Nhập thẳng tỷ giá
    end
    T->>F: Bấm Lưu
    alt Trùng loại tiền, ngân hàng, ngày và loại tỷ giá (4a)
        F-->>T: Không lưu
    else Tỷ giá nhỏ hơn hoặc bằng 0 (4b)
        F-->>T: Không lưu
    else Ngày áp dụng sau hôm nay (4e)
        F-->>T: Không lưu
    else Loại Trung bình mà tỷ giá mua không hợp lệ so với tỷ giá bán (4f)
        F-->>T: Không lưu
    else Hợp lệ
        F->>F: Lưu nguồn Nhập tay, ghi nhật ký, vào báo cáo ngoại lệ (QT-85)
        F-->>T: Báo "Đã thêm tỷ giá"
    end

    T->>F: Bấm Nhập từ tệp, chọn tệp theo mẫu Bảng 4.13b, bấm Nhập
    alt Tệp sai loại hoặc có mã độc
        F-->>T: Không nhập dòng nào
    else Tệp quá 5.000 dòng hoặc 5 MB (2a)
        F-->>T: Không nhập dòng nào
    else Tệp hợp lệ
        F-->>T: Hỏi xác nhận nhập số dòng từ tệp
        T->>F: Bấm Nhập tệp
        loop Từng dòng của tệp
            F->>F: Dòng đúng thì thêm với nguồn Nhập từ tệp, dòng trùng thì bỏ qua, dòng lỗi ghi lý do
        end
        Note over F: Lỗi hệ thống giữa chừng thì hủy cả lượt
        F->>F: Ghi nhật ký, dòng đã thêm vào báo cáo ngoại lệ
        F-->>T: Kết quả từng dòng: số đã thêm, bỏ qua, lỗi
    end

    U->>F: Sửa hoặc xóa một dòng tỷ giá
    alt Dòng đã dùng để tính trên chứng từ (4c)
        F-->>U: Không lưu, hướng dẫn Thay dòng sai
    else Dòng chưa dùng
        F->>F: Lưu hoặc xóa, ghi nhật ký. Không cần Tổng giám đốc xác nhận
    end

    U->>F: Bấm Thay dòng sai, nhập tỷ giá đúng, lý do, bấm Lưu
    alt Thiếu lý do (2a)
        F-->>U: Không lưu
    else Đủ lý do
        F-->>U: Hỏi xác nhận, nêu số chứng từ đã dùng dòng cũ
        U->>F: Bấm Thay dòng
        alt Dòng cũ đã Đã thay do lệnh trước
            F-->>U: Từ chối, báo dòng tỷ giá này đã được thay
        else Thay được
            F->>F: Thêm dòng mới cùng loại tiền, ngân hàng, ngày, loại tỷ giá
            F->>F: Dòng cũ thành Đã thay. Chứng từ đã ghi sổ giữ tỷ giá đã ghi
            F->>F: Ghi nhật ký, đưa vào báo cáo ngoại lệ (QT-85)
            F-->>U: Danh sách chứng từ đã dùng dòng cũ, để sửa trên phiếu gốc ở FIN-13
            F->>TGD: Thông báo kiểm soát (QT-84)
        end
    end
```

## 24. Chọn tỷ giá khi lập chứng từ

Thứ tự Finny chọn ngân hàng và tỷ giá khi phân hệ khác lập chứng từ ngoại tệ (QT-78).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    participant C as Phân hệ lập chứng từ
    participant F as Finny

    C->>F: Lập chứng từ ngoại tệ, hỏi tỷ giá ở ngày chứng từ
    alt Chứng từ đi qua tài khoản ngân hàng
        F->>F: Lấy ngân hàng của nguồn tiền
    else Công ty chưa có ngân hàng mặc định (N5e)
        F-->>C: Báo chưa khai báo ngân hàng mặc định
    else Ngân hàng mặc định có công bố tỷ giá loại tiền này
        F->>F: Lấy ngân hàng mặc định (QT-37)
    else Ngân hàng kế tiếp theo thứ tự ưu tiên có công bố (N5c)
        F->>F: Lấy ngân hàng đó
    else Không ngân hàng nào công bố (N5d)
        F-->>C: Kế toán tự quy đổi qua đồng tiền trung gian, nhập tay tỷ giá
    end

    alt Ngân hàng có tỷ giá ở ngày chứng từ
        F-->>C: Tỷ giá đó. Lưu ngân hàng đã dùng trên chứng từ
    else Chỉ có dòng tỷ giá trước ngày cần dùng (N5a)
        F-->>C: Dòng gần nhất trước đó của cùng ngân hàng, hiện ngày của tỷ giá được dùng
        opt Chứng từ chưa ghi sổ, sau đó ngân hàng có dòng đúng ngày
            F-->>C: Khi mở lại hoặc ghi sổ, nhắc chọn lại tỷ giá đúng ngày
        end
    else Ngân hàng chưa có dòng tỷ giá nào tới ngày cần dùng (N5f)
        F-->>C: Ô tỷ giá để trống, người lập gõ tỷ giá
    end
```

## 25. Việc hệ thống tự làm theo lịch

Giờ Việt Nam. Lịch nào bị lỡ thì chạy bù ngay khi hệ thống chạy lại. Chi tiết ở [system-jobs.md](system-jobs.md).

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    participant S as FIN-13 Sổ cái
    participant F as Finny
    participant A as FIN-21 Nhật ký và kiểm toán
    actor TGD as Tổng giám đốc

    loop Mỗi đêm, với từng kỳ Đã khóa
        S->>S: Tính lại mã kiểm tra sổ của kỳ, so với mã đã lưu (FIN-13 QT-31 f)
        opt Hai mã khác nhau
            S->>A: Mở sự cố sửa dữ liệu
            S->>TGD: Thông báo kiểm soát
        end
    end
    Note over S,F: FIN-02 chỉ tính mã lúc khóa kỳ (QT-22). Việc tính lại mỗi đêm do FIN-13 làm

    loop Mỗi tuần
        opt Kỳ đã qua hạn khóa mà chưa khóa (QT-86)
            F->>TGD: Thông báo kiểm soát: số ngày quá hạn, điều kiện khóa còn thiếu
        end
        opt Năm kết thúc quá 90 ngày, chưa có ngày phát hành báo cáo tài chính (QT-87)
            F->>TGD: Thông báo kiểm soát, lặp lại tới khi có người điền
        end
    end

    loop Cứ sau "Số ngày nhắc lại"
        opt Còn đề nghị Chờ xác nhận (QT-83)
            F->>TGD: Nhắc lại người phải xác nhận
        end
    end

    loop Cuối mỗi tháng
        F->>A: Phần FIN-02 của báo cáo ngoại lệ: các thao tác cần kiểm soát trong tháng (QT-85)
        A->>TGD: Báo cáo ngoại lệ hằng tháng
        TGD->>A: Xác nhận đã xem
        Note over F,TGD: Xác nhận đã xem là điều kiện g để khóa kỳ (QT-66), xem biểu đồ 2
    end
```

## 26. Bảng tra tài khoản MISA cũ

Bảng dùng chung cả nhóm, một chiều từ tài khoản MISA cũ (Thông tư 133) sang tài khoản Finny (Thông tư 99), chỉ dùng khi nhập dữ liệu cũ năm 2026 (QT-27, QT-30). Vẽ theo bản BA `d246e9e` ngày 22/12/2026, mục 4.6, và câu trả lời của BA ở issue #64 đến #68 (23/12/2026); use case `uc-4-06-noi-tai-khoan-sang-misa.md` cùng thư mục là bản v1.68 đã bị thay. Phần của FIN-13 vẽ theo FIN-13 mục 4.17, ngoại lệ 2e, 2s: màn hình kiểm thuộc FIN-13, FIN-02 chỉ giữ việc tra và lưu.

```mermaid
%%{init: {"sequence": {"mirrorActors": false}}}%%
sequenceDiagram
    actor V as Người có quyền Xem
    actor U as Người có quyền Sửa
    actor X as Người có quyền Xuất dữ liệu
    participant F as Finny
    participant K as FIN-13, nhập bút toán nhập bù (4.17)

    Note over F: Nạp sẵn lúc cài: 118 tài khoản MISA cũ, tài khoản Finny của từng dòng theo QT-30 c, MISA cũ 6422 để trống (issue #66)

    V->>F: Mở Danh mục, Bảng tra tài khoản MISA cũ
    F-->>V: Số dòng chưa có tài khoản Finny, mỗi tài khoản MISA cũ một dòng, dòng chưa có tài khoản Finny ở trên cùng (bước 1)
    V->>F: Gõ từ khóa, chọn Tất cả, Chưa có tài khoản Finny hoặc Đã sửa
    alt Không có dòng khớp
        F-->>V: Trạng thái trống (bước 2)
    else Có dòng khớp
        F-->>V: Các dòng khớp
    end

    U->>F: Bấm Sửa ở một dòng, chọn tài khoản Finny, bấm Lưu
    alt Không có quyền Sửa, gọi thẳng chức năng (3c)
        F-->>U: Không đổi gì (2.3 dòng 14)
    else Ô tài khoản Finny để trống (3b)
        F-->>U: Không lưu, đánh dấu đỏ ô
    else Tài khoản không có, ngừng dùng, khóa ghi sổ, riêng của một pháp nhân, không phải chi tiết nhất tại pháp nhân đang làm việc (3a, issue #64)
        F-->>U: Không lưu, gợi ý tài khoản con dùng được có số hiệu nhỏ nhất nếu có (QT-04, QT-07, issue #65)
    else Dòng tra đã bị đổi kể từ lúc mở hộp (2.3 dòng 6)
        F-->>U: Không lưu, nêu người đổi và lúc đổi
    else Hợp lệ
        F->>F: Lưu tài khoản Finny, người sửa, thời điểm sửa, ghi nhật ký
        F-->>U: Báo đã đổi dòng tra
        alt Đang lọc Chưa có tài khoản Finny (issue #67)
            F-->>U: Giữ bộ lọc, dòng vừa đổi rời danh sách, chọn sẵn dòng liền dưới, không có thì dòng liền trên
        else Đang lọc Tất cả hoặc Đã sửa
            F-->>U: Chọn sẵn dòng vừa đổi (QT-93 a)
        end
        Note over F: Không vào báo cáo ngoại lệ (QT-30 e)
    end

    opt Gọi thẳng chức năng thêm, sửa, ngừng dùng, xóa tài khoản MISA cũ
        F-->>U: Không lưu (QT-27 b, QT-93 h)
    end

    X->>F: Bấm Xuất ra Excel
    alt Bộ lọc không còn dòng
        F-->>X: Không tạo tệp
    else Lập tệp lỗi (4.1 ngoại lệ 6b)
        F-->>X: Không tải tệp
    else Lập tệp xong
        F-->>X: Tệp gồm dòng đang lọc, đầu tệp ghi pháp nhân, ngày giờ, người xuất
        F->>F: Ghi nhật ký
    end

    loop Mỗi dòng của tệp Sổ Nhật ký chung từ MISA
        K->>F: Tra tài khoản MISA cũ của dòng tại pháp nhân đang nhập
        alt Dòng tra có tài khoản Finny còn dùng được
            F-->>K: Tài khoản Finny, đổi thẳng (QT-30 f)
        else Mã ngoài 118 tài khoản, dòng tra chưa có tài khoản Finny, hoặc tài khoản đã ngừng dùng, khóa ghi sổ, không còn chi tiết nhất
            F-->>K: Lý do, dòng hiện ở màn hình kiểm để kế toán chọn (FIN-13 2e)
        end
    end

    opt Kế toán chọn tài khoản Finny ở màn hình kiểm và giữ ô Lưu vào bảng tra
        K->>F: Lưu lựa chọn, người có quyền Tạo ở FIN-13 (QT-63 a)
        alt Tài khoản riêng của một pháp nhân (3d, FIN-13 2s)
            F-->>K: Không lưu, dòng tra không đổi, FIN-13 hiện nhắc
        else Tài khoản MISA cũ ngoài 118 tài khoản
            F-->>K: Không có dòng để lưu
        else Lưu được
            F->>F: Ghi tài khoản Finny, người lưu, thời điểm lưu vào dòng tra, ghi nhật ký
            F-->>K: Đã lưu, lần nhập sau điền sẵn (QT-30 g)
        end
    end
```
