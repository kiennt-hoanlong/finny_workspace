# FIN-01: biểu đồ tuần tự

> File này viết tay, dựng từ đặc tả FIN-01 v2.5 (các file `uc-4-xx-*.md` cùng thư mục). Không phải bản chép: khi chép lại đặc tả, giữ file này và soát lại theo bản mới.
>
> Biểu đồ 22, 23 dựng ngày 2026-12-25 (TASK-1358) theo repo `finny-tai-lieu-ba` bản `5f69317`: `docs/r0-fin-01.md` (4.5 bước 7, 4.11 bước 7 và luồng sửa vai trò, QT-34 e, Bảng 3.8) và `docs/r0-fin-21/03-lich-su-thay-doi.md` (FIN-21 UC-03).

Mục đích: thấy thứ tự các bước giữa người dùng, Finny và các bên nhận tin trong những luồng có nhiều bước kiểm tra hoặc nhiều người tham gia. Câu báo lỗi nguyên văn và mọi ngoại lệ nằm trong file use case; ở đây chỉ vẽ các nhánh quyết định hướng đi của luồng.

## Cách đọc

- "Finny" là cả hệ thống (giao diện và máy chủ). Biểu đồ vẽ theo đặc tả, không vẽ cấu trúc code.
- Khối `alt` là rẽ nhánh, `opt` là bước chỉ xảy ra khi có điều kiện, `par` là các việc làm cùng lúc.
- Mã `3a`, `5b`… là số luồng ngoại lệ trong file use case tương ứng.
- Mọi thay đổi đều ghi nhật ký truy cập (QT-34). Bước này có trong mọi biểu đồ nhưng chỉ ghi gọn là "ghi nhật ký".

## Danh sách

| # | Luồng | Use case | Vì sao cần vẽ |
| --- | --- | --- | --- |
| 1 | [Đăng nhập](#1-đăng-nhập) | 4.1 | năm bước kiểm theo thứ tự cố định, khóa tạm, mật khẩu tạm, chọn pháp nhân |
| 2 | [Một thao tác sau khi đăng nhập](#2-một-thao-tác-sau-khi-đăng-nhập) | 4.1, 4.12 | phiên hết hạn, phiên bị kết thúc, quyền đổi có hiệu lực ngay |
| 3 | [Đổi mật khẩu](#3-đổi-mật-khẩu) | 4.2 | đếm lần sai, kết thúc mọi phiên, email bảo mật |
| 4 | [Chuyển pháp nhân làm việc](#4-chuyển-pháp-nhân-làm-việc) | 4.3 | quyền tải lại theo pháp nhân, trường hợp nhiều tab |
| 5 | [Tạo tài khoản tới lần đăng nhập đầu](#5-tạo-tài-khoản-tới-lần-đăng-nhập-đầu) | 4.4, 4.9, 4.1, 4.2 | đi qua bốn use case và ba người |
| 6 | [Khóa, khóa khẩn và mở khóa](#6-khóa-khóa-khẩn-và-mở-khóa) | 4.5 | kiểm người cuối cùng hai lần, hai người có quyền khác nhau |
| 7 | [Gán và gỡ vai trò](#7-gán-và-gỡ-vai-trò) | 4.9 | nhiều quy tắc kiểm, kết thúc phiên, báo Tổng giám đốc |
| 8 | [Lưu ma trận quyền](#8-lưu-ma-trận-quyền) | 4.11 | tự bật ô Xem, khóa cứng, hiệu lực với người đang dùng |
| 9 | [Đề nghị và duyệt đổi tài khoản nhận lương](#9-đề-nghị-và-duyệt-đổi-tài-khoản-nhận-lương) | 4.8, 4.2 | nhân viên tự gửi, người xác nhận chốt lúc gửi, tin Lark, email cho nhân viên |
| 10 | [Nghỉ việc](#10-nghỉ-việc) | 4.8, 4.5 | người ghi ngày, hệ thống xử lý lúc 00:00 |
| 11 | [Hồ sơ của tôi](#11-hồ-sơ-của-tôi) | 4.2 | xem, sửa thông tin của mình, trạng thái đề nghị tài khoản nhận lương, kết thúc phiên trên thiết bị khác |
| 12 | [Sửa người dùng, cấp lại mật khẩu tạm, gỡ khóa tạm](#12-sửa-người-dùng-cấp-lại-mật-khẩu-tạm-gỡ-khóa-tạm) | 4.4, 4.5 | đổi email kéo theo nhiều việc, ba cách giúp người không đăng nhập được |
| 13 | [Thêm pháp nhân](#13-thêm-pháp-nhân) | 4.6 | tạo pháp nhân và tự gán Quản trị trong một giao dịch |
| 14 | [Sửa, ngừng hoạt động và hoạt động lại pháp nhân](#14-sửa-ngừng-hoạt-động-và-hoạt-động-lại-pháp-nhân) | 4.6 | Được kiêm nhiệm, kế toán trưởng, kết thúc phiên ở pháp nhân |
| 15 | [Phòng ban](#15-phòng-ban) | 4.7 | điều kiện của trưởng phòng, dấu Bộ phận Nhân sự, ngừng dùng và xóa |
| 16 | [Thêm và sửa hồ sơ nhân viên](#16-thêm-và-sửa-hồ-sơ-nhân-viên) | 4.8 | nối tài khoản, dữ liệu cá nhân, tài khoản lương do nhân viên tự đề nghị, hồ sơ người đã nghỉ trước khi dùng Finny (QT-43.8) |
| 17 | [Làm việc lại và xóa hồ sơ](#17-làm-việc-lại-và-xóa-hồ-sơ) | 4.8 | ngày tương lai, hệ thống không tự mở khóa, điều kiện xóa |
| 18 | [Vai trò Xem báo cáo](#18-vai-trò-xem-báo-cáo) | 4.10 | phạm vi xem cả pháp nhân |
| 19 | [Rà soát quyền, phiên và lượt đăng nhập](#19-rà-soát-quyền-phiên-và-lượt-đăng-nhập) | 4.12 | phạm vi người xem được, dòng cần chú ý, in |
| 20 | [Cài đặt ban đầu và lệnh khôi phục](#20-cài-đặt-ban-đầu-và-lệnh-khôi-phục) | QT-47, QT-48 | việc làm ngoài giao diện, theo văn bản giấy |
| 21 | [Xóa dữ liệu hết hạn và báo cáo cuối tháng](#21-xóa-dữ-liệu-hết-hạn-và-báo-cáo-cuối-tháng) | QT-49, QT-46 | việc hệ thống tự chạy theo giờ |
| 22 | [Lịch sử thay đổi của người dùng và của vai trò](#22-lịch-sử-thay-đổi-của-người-dùng-và-của-vai-trò) | 4.5, 4.11, FIN-21 UC-03 | ai xem được, lần gán vai trò theo pháp nhân, dòng không hiện |
| 23 | [Sửa tên, mô tả vai trò](#23-sửa-tên-mô-tả-vai-trò) | 4.11 | chỉ quản trị viên tại Hoàn Long, tên không trùng, báo Tổng giám đốc khi đổi tên |

Biểu đồ 1 đến 10 là các luồng nhiều nhánh hoặc nhiều người. Biểu đồ 11 đến 21 là phần còn lại của FIN-01, để mọi chức năng đều có biểu đồ. Biểu đồ 22, 23 thêm theo đặc tả ngày 2026-12-25.

## 1. Đăng nhập

Thứ tự kiểm ở bước 3 là cố định, để câu báo không lộ email nào đang có tài khoản.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Finny
    participant M as Email

    U->>F: Nhập email, mật khẩu, bấm Đăng nhập
    alt Bỏ trống ô (2b)
        F-->>U: Tô đỏ ô trống, không ghi lượt, không đếm lần sai
    else Cặp email và IP đang khóa tạm (3c)
        F->>F: Ghi lượt thất bại, không kiểm mật khẩu, không đếm
        F-->>U: Báo đang khóa tạm đến giờ nào
    else Email không có tài khoản hoặc sai mật khẩu (3a)
        F->>F: Ghi lượt thất bại, tăng số lần sai của cặp email và IP
        opt Lần sai thứ 5 liên tiếp (3b)
            F->>F: Khóa tạm email với IP đó, giữ nguyên phiên đang mở
            F->>M: Báo chủ tài khoản, nếu email có tài khoản
        end
        opt Email đủ 5 lần sai trong 1 giờ, cộng mọi IP (3f)
            F->>M: Báo chủ tài khoản, nếu tài khoản đang hoạt động và chưa có email về nhập sai trong giờ
        end
        F-->>U: Báo "Email hoặc mật khẩu không đúng"
    else Mật khẩu đúng, tài khoản Đã khóa (3d)
        F->>F: Ghi lượt thất bại
        F-->>U: Báo tài khoản đã bị khóa
    else Mật khẩu đúng, mật khẩu tạm hết hạn (3e)
        F->>F: Ghi lượt thất bại
        F-->>U: Báo mật khẩu tạm hết hạn
    else Qua hết các bước kiểm
        F->>F: Đặt số lần sai về 0, ghi lượt thành công
        F->>F: Tạo phiên (QT-07)
        alt Đang dùng mật khẩu tạm (5a)
            F-->>U: Mở màn hình đổi mật khẩu, xem biểu đồ 3
        else Chưa có vai trò ở pháp nhân đang hoạt động, hoặc đã nghỉ việc (5b, 5c)
            F-->>U: Chỉ mở Hồ sơ của tôi, phiên không có pháp nhân
        else Có vai trò
            F->>F: Chọn pháp nhân đang làm việc (QT-08)
            opt Pháp nhân mặc định ngừng hoạt động hoặc hết vai trò ở đó (5d)
                F->>F: Vào pháp nhân thay thế
            end
            F-->>U: Mở trang chủ của pháp nhân đang làm việc
        end
    end
```

Email đã đủ 5 lần sai trong 1 giờ (3f, QT-05b): Finny chờ thêm 5 giây rồi mới trả kết quả của mọi nhánh trên, trừ nhánh bỏ trống ô (2b). Email không có tài khoản cũng vậy.

Đăng xuất: Finny kết thúc phiên hiện tại và về màn hình đăng nhập. Phiên trên thiết bị khác giữ nguyên.

## 2. Một thao tác sau khi đăng nhập

Áp dụng cho mọi màn hình. Quyền không nằm trong phiên: Finny tính lại ở mỗi thao tác, nên đổi vai trò hay ma trận có hiệu lực từ thao tác kế tiếp (QT-33).

Các tab của một trình duyệt dùng chung một phiên. Khi một người khác đã đăng nhập ở tab khác, tab còn mở của người trước không đọc và không ghi được gì dưới tên người mới ([US-17](../../../features/fin-01/US-17-hai-nguoi-dung-chung-trinh-duyet/US-17-hai-nguoi-dung-chung-trinh-duyet.md)). Cùng một người đăng nhập lại ở tab khác thì tab cũ dùng tiếp.

Chuyển trang cũng là một thao tác, kể cả khi màn hình đích không đọc dữ liệu gì, khi bấm Back, Forward, và khi trình duyệt lấy trang lại từ bộ nhớ: Finny tìm phiên trước, rồi màn hình đích mới hiện ([US-13](../../../features/fin-01/US-13-kiem-lai-phien-khi-dieu-huong/US-13-kiem-lai-phien-khi-dieu-huong.md)).

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Finny
    actor QT as Quản trị viên

    opt Quản trị viên kết thúc phiên đáng ngờ (4.12)
        QT->>F: Bấm Kết thúc ở một phiên Đang mở
        F->>F: Ghi thời điểm kết thúc, ghi nhật ký
    end

    U->>F: Thao tác bất kỳ
    F->>F: So người mà tab đang mở với người của phiên trong trình duyệt
    F->>F: Tìm phiên
    alt Tab mở cho người khác: người khác đã đăng nhập ở tab khác (US-17)
        Note over F: Không đọc, không lưu, không ghi nhật ký,<br/>phiên của người mới không đổi
        F-->>U: Che cả màn hình, báo phiên đã kết thúc, có nút Đăng nhập và Đăng xuất
        alt Bấm Đăng xuất
            F->>F: Kết thúc phiên hiện có của trình duyệt, kể cả của người mới
            F-->>U: Về màn hình đăng nhập
        else Bấm Đăng nhập
            F-->>U: Về màn hình đăng nhập, báo phiên đã kết thúc, phiên của người mới giữ nguyên
        end
    else Phiên đã kết thúc hoặc hết hạn (6a)
        Note over F: Hết hạn: quá 12 giờ từ lúc đăng nhập<br/>(QT-07 a, issue #126)
        alt Phiên đang mở bị kết thúc vì vai trò vừa được gán hoặc gỡ
            F-->>U: Về màn hình đăng nhập, báo phiên đã kết thúc vì vai trò vừa thay đổi
        else Lý do khác, hoặc bấm Back sau khi đăng xuất
            F-->>U: Về màn hình đăng nhập, báo phiên đã kết thúc
        end
    else Đang phải đổi mật khẩu tạm (4.2, 1a)
        F-->>U: Đưa về màn hình đổi mật khẩu
    else Phiên còn hiệu lực
        F->>F: Lấy vai trò của người dùng tại pháp nhân đang làm việc
        F->>F: Lấy các ô quyền đang bật của những vai trò đó
        alt Không có quyền, hoặc vướng khóa cứng
            F->>F: Ghi nhật ký một dòng Bị từ chối (QT-34)
            F-->>U: Từ chối
        else Yêu cầu ghi mang pháp nhân khác pháp nhân của phiên (4.3, 3b)
            F-->>U: Không lưu, báo pháp nhân đã đổi ở tab khác
        else Được phép
            F->>F: Làm việc được yêu cầu, ghi lần thao tác gần nhất
            F-->>U: Kết quả
        end
    end
```

## 3. Đổi mật khẩu

Dùng cho cả đổi tự nguyện ở Hồ sơ của tôi và đổi bắt buộc sau khi đăng nhập bằng mật khẩu tạm.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Finny
    participant M as Email

    U->>F: Nhập mật khẩu hiện tại, mật khẩu mới, nhập lại
    alt Mật khẩu hiện tại không khớp (2a)
        F->>F: Đếm một lần sai theo IP của phiên (QT-05)
        opt Lần sai thứ 5 liên tiếp
            F->>F: Khóa tạm email với IP đó
        end
        F-->>U: Báo mật khẩu hiện tại không đúng, không lưu
    else Mật khẩu mới không đạt (2b, 2c, 2d)
        Note over F: 8 đến 128 ký tự, có chữ và số,<br/>không trong danh sách phổ biến,<br/>hai lần nhập khớp, khác mật khẩu hiện tại
        F-->>U: Báo lý do, không lưu
    else Hợp lệ
        F->>F: Lưu mật khẩu mới, bỏ trạng thái phải đổi mật khẩu
        F->>F: Ghi nhật ký
        F->>M: Email bảo mật cho chủ tài khoản (QT-46.5)
        F->>F: Kết thúc mọi phiên, kể cả phiên đang dùng (QT-07)
        F-->>U: Về màn hình đăng nhập, báo đăng nhập lại bằng mật khẩu mới
    end
```

Hộp "hỏi lại mật khẩu" trước việc nhạy cảm (QT-03b) đếm lần sai theo đúng cách ở nhánh 2a.

## 4. Chuyển pháp nhân làm việc

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant T1 as Finny, tab 1
    participant T2 as Finny, tab 2
    participant F as Máy chủ Finny

    U->>T1: Bấm tên pháp nhân trên thanh trên cùng
    T1->>F: Lấy danh sách pháp nhân chọn được (QT-08)
    F-->>T1: Các pháp nhân người dùng có vai trò
    U->>T1: Chọn Mindra
    opt Đang nhập dở biểu mẫu (2a)
        T1-->>U: Hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn chuyển?"
    end
    T1->>F: Chuyển sang Mindra
    alt Vai trò ở Mindra vừa bị gỡ (3a)
        F-->>T1: Từ chối, giữ pháp nhân cũ, cập nhật danh sách
    else Còn vai trò
        F->>F: Ghi pháp nhân mới vào phiên
        F-->>T1: Trang chủ, menu và quyền theo vai trò tại Mindra (QT-26)
        opt Mindra đang ngừng hoạt động (3c)
            T1-->>U: Nhãn Đang ngừng hoạt động, ẩn các nút ghi
        end
    end

    Note over T2: Tab 2 mở biểu mẫu từ lúc còn ở Hoàn Long
    U->>T2: Bấm Lưu
    T2->>F: Yêu cầu ghi, kèm pháp nhân lúc mở biểu mẫu
    F-->>T2: Không lưu, pháp nhân đang làm việc đã đổi (3b)
    T2-->>U: Báo "Hãy tải lại trang"
```

## 5. Tạo tài khoản tới lần đăng nhập đầu

Đi qua 4.4 (tạo), 4.9 (gán vai trò), 4.1 (đăng nhập) và 4.2 (đổi mật khẩu).

```mermaid
sequenceDiagram
    actor QT as Quản trị viên
    participant F as Finny
    participant M as Email
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc Hoàn Long
    actor N as Người dùng mới

    QT->>F: Thêm người dùng: email, họ tên, số điện thoại
    alt Dữ liệu sai hoặc email đã có tài khoản (3a đến 3d)
        F-->>QT: Báo mọi trường sai cùng một lần, không lưu
    else Hợp lệ
        F->>F: Tạo tài khoản, đặt phải đổi mật khẩu, ghi nhật ký
        F->>M: Gửi mật khẩu tạm, hạn 24 giờ (QT-04)
        M-->>N: Mật khẩu tạm
        F->>L: Thông báo kiểm soát: có tài khoản mới (Bảng 3.3a)
        L-->>TGD: Tin báo ngay
        F-->>QT: Đã tạo, mật khẩu tạm gửi tới email, hạn dùng đến giờ nào
    end

    QT->>F: Gán vai trò tại pháp nhân, xem biểu đồ 7
    Note over F: Tài khoản mới chưa có pháp nhân mặc định. Lúc đăng nhập,<br/>Finny vào pháp nhân đang hoạt động đầu tiên theo mã<br/>mà người đó có vai trò (QT-08)

    N->>F: Đăng nhập bằng mật khẩu tạm
    alt Quá 24 giờ
        F-->>N: Mật khẩu tạm hết hạn, nhờ quản trị viên cấp lại
        QT->>F: Cấp mật khẩu tạm, nhập lại mật khẩu của mình (QT-03b)
        F->>M: Gửi mật khẩu tạm mới
    else Còn hạn
        F-->>N: Buộc đổi mật khẩu trước khi mở màn hình khác
        N->>F: Đổi mật khẩu, xem biểu đồ 3
        F-->>N: Kết thúc mọi phiên, đăng nhập lại
        N->>F: Đăng nhập bằng mật khẩu mới
        F-->>N: Trang chủ của pháp nhân đang làm việc
    end
```

## 6. Khóa, khóa khẩn và mở khóa

Tài khoản không bao giờ bị xóa (QT-09). "Người cuối cùng" là quản trị viên hoặc Tổng giám đốc đang hoạt động duy nhất của một pháp nhân (QT-11).

```mermaid
sequenceDiagram
    actor QT as Quản trị viên
    actor TGD as Tổng giám đốc
    participant F as Finny
    participant M as Email
    participant L as Lark và email kiểm soát
    actor X as Chủ tài khoản

    rect rgba(128,128,128,0.12)
    Note over QT,X: Khóa bằng tay
    QT->>F: Bấm Khóa tài khoản
    F->>F: Kiểm người cuối cùng (QT-11)
    alt Là người cuối cùng (2a, 2b)
        F-->>QT: Không khóa, phải gán vai trò cho người khác trước
    else Khóa được
        F-->>QT: Hộp xác nhận, nêu số phiên sẽ bị kết thúc
        QT->>F: Bấm Khóa
        F->>F: Kiểm lại người cuối cùng ngay lúc ghi (QT-11a)
        F->>F: Khóa, kết thúc mọi phiên, xóa khóa tạm và số lần sai
        F->>F: Ghi nhật ký
        F->>M: Email bảo mật cho chủ tài khoản
        opt Người bị khóa giữ vai trò ở danh sách Gửi ngay
            F->>L: Thông báo kiểm soát cho Tổng giám đốc
        end
        F-->>QT: Đã khóa, kết thúc N phiên
    end
    end

    rect rgba(128,128,128,0.12)
    Note over QT,X: Khóa khẩn một quản trị viên (QT-10a)
    TGD->>F: Mở trang của người giữ vai trò Quản trị, bấm Khóa khẩn
    F->>F: Khóa ngay, không kiểm người cuối cùng
    F->>F: Kết thúc mọi phiên, ghi nhật ký
    F->>M: Email bảo mật cho chủ tài khoản
    F->>L: Thông báo kiểm soát cho Tổng giám đốc mọi pháp nhân
    end

    rect rgba(128,128,128,0.12)
    Note over QT,X: Mở khóa
    QT->>F: Mở trang chi tiết của tài khoản Đã khóa
    alt Tài khoản bị khóa khẩn (M1b)
        F-->>QT: Không có nút Mở khóa, chỗ đó hiện chữ xám: chỉ mở được theo văn bản của Tổng giám đốc
    else Không bị khóa khẩn
        QT->>F: Bấm Mở khóa, nhập lại mật khẩu của mình (QT-03b)
        alt Chủ tài khoản đã nghỉ việc (M1a)
            F-->>QT: Không mở, Nhân sự phải ghi nhận làm việc lại trước
        else Mở được
            F->>F: Về Đang hoạt động, xóa khóa tạm và số lần sai, ghi nhật ký
            F->>M: Gửi mật khẩu tạm mới (QT-04)
            M-->>X: Mật khẩu tạm
        end
    end
    end
```

Tài khoản bị khóa khẩn không mở được trên màn hình, kể cả bởi một quản trị viên khác: chỉ mở theo văn bản do Tổng giám đốc ký, bằng lệnh quản trị dựng sẵn (QT-10a e, QT-48, QT-48a). Hệ thống tự khóa khi nghỉ việc ở biểu đồ 10.

## 7. Gán và gỡ vai trò

Một lần bấm Lưu là một việc: một dòng nhật ký, một tin (QT-46.1). Một vai trò không đạt thì không vai trò nào được gán.

```mermaid
sequenceDiagram
    actor QT as Quản trị viên
    participant F as Finny
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc
    actor X as Người được gán

    rect rgba(128,128,128,0.12)
    Note over QT,X: Gán
    QT->>F: Mở chi tiết người dùng, chọn pháp nhân và một hoặc nhiều vai trò
    F->>F: Kiểm từng vai trò (3a đến 3i)
    Note over F: Không tự gán cho mình, không gán Tổng giám đốc (QT-45),<br/>cặp vai trò cấm và ô Được kiêm nhiệm (QT-36),<br/>người đã nghỉ việc không nhận vai trò (QT-43.7)
    alt Có vai trò không đạt
        F-->>QT: Báo lý do, không gán vai trò nào
    else Tất cả đạt
        opt Có vai trò ở danh sách Gửi ngay
            F-->>QT: Hỏi lại mật khẩu (QT-03b)
            QT->>F: Nhập mật khẩu
        end
        F->>F: Lưu các lần gán, ghi nhật ký
        F->>F: Kết thúc mọi phiên của người được gán (QT-07)
        F->>L: Tin theo QT-46
        L-->>TGD: Báo ngay nếu là vai trò nhạy cảm
        F-->>QT: Đã gán vai trò
    end
    X->>F: Thao tác kế tiếp
    F-->>X: Về màn hình đăng nhập, đăng nhập lại để có quyền mới
    end

    rect rgba(128,128,128,0.12)
    Note over QT,X: Gỡ
    QT->>F: Bấm Gỡ ở một vai trò, xác nhận
    F->>F: Kiểm người cuối cùng, kế toán trưởng đang đứng tên (QT-11, QT-38)
    alt Không gỡ được (G1b, G2a, G2c)
        F-->>QT: Báo phải gán cho người khác trước
    else Gỡ được
        F->>F: Kiểm lại lúc ghi, trong cùng giao dịch, rồi gỡ
        F->>F: Kết thúc mọi phiên của người bị gỡ, ghi nhật ký
        F->>L: Tin theo QT-46
        F-->>QT: Đã gỡ
    end
    end
```

## 8. Lưu ma trận quyền

Ma trận dùng chung cho mọi pháp nhân, chỉ quản trị viên tại Hoàn Long sửa (QT-32).

```mermaid
sequenceDiagram
    actor QT as Quản trị viên tại Hoàn Long
    participant F as Finny
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc mọi pháp nhân
    actor X as Người đang giữ vai trò đó

    QT->>F: Mở Vai trò và quyền, chọn một vai trò
    F-->>QT: Ma trận: hàng là phân hệ, cột là hành động
    Note over F: Ô không có trên hàng hiện xám (QT-29).<br/>Ô khóa cứng không bật, tắt được (QT-31)
    loop Mỗi lần bấm một ô
        QT->>F: Bật hoặc tắt ô
        F-->>QT: Bật một hành động thì tự bật Xem cùng hàng (QT-30),<br/>còn hành động khác đang bật thì không tắt được Xem
    end
    QT->>F: Bấm Lưu
    F-->>QT: Tóm tắt ô sẽ bật, sẽ tắt, số người bị ảnh hưởng
    QT->>F: Xác nhận, nhập lại mật khẩu (QT-03b)
    F->>F: Lưu cả lô ô trong một lần ghi
    F->>F: Ghi nhật ký từng ô đã đổi
    opt Lần lưu thuộc Bảng 3.3a
        F->>L: Thông báo kiểm soát
        L-->>TGD: Tin báo ngay
    end
    F-->>QT: Đã cập nhật quyền: bật N, tắt M

    X->>F: Thao tác kế tiếp, không cần đăng nhập lại
    F-->>X: Được phép hay từ chối theo ma trận mới (QT-33)
```

Đổi tên hoặc mô tả vai trò: xem [biểu đồ 23](#23-sửa-tên-mô-tả-vai-trò). Nút "Lịch sử thay đổi" của vai trò: xem [biểu đồ 22](#22-lịch-sử-thay-đổi-của-người-dùng-và-của-vai-trò).

## 9. Đề nghị và duyệt đổi tài khoản nhận lương

Soát lại ngày 2026-12-25 theo đặc tả BA `r0-fin-01.md` @5f69317 (TASK-1353). Nhân viên tự gửi và rút đề nghị cho hồ sơ đang nối với tài khoản của mình, ở trang "Hồ sơ của tôi", không cần ô quyền (QT-44.2). Màn hình Nhân viên chỉ xem đề nghị, kể cả với Nhân sự (4.8, ngoại lệ 2b). Người xác nhận được chốt lúc gửi: Trưởng bộ phận nhân sự của pháp nhân của hồ sơ, hoặc Tổng giám đốc khi hồ sơ là của chính Trưởng bộ phận nhân sự; không có người hợp lệ thì thay theo thứ tự ở QT-44.5 d. Không ai xác nhận hồ sơ của chính mình (QT-44.5 b).

```mermaid
sequenceDiagram
    actor NV as Nhân viên (chủ hồ sơ)
    participant F as Finny
    participant L as Lark
    actor D as Người xác nhận
    participant M as Email
    actor TGD as Tổng giám đốc

    NV->>F: Mở Hồ sơ của tôi, phần Tài khoản nhận lương
    alt Pháp nhân của hồ sơ ngừng hoạt động (H1a, H1b, QT-16.2)
        F-->>NV: Không có nút đề nghị, hiện câu pháp nhân ngừng hoạt động
    else Hồ sơ đã có đề nghị Chờ xác nhận (Đ1a)
        F-->>NV: Câu đang chờ xác nhận kèm ngày gửi, nút Rút đề nghị
    else Gửi được
        NV->>F: Bấm Đề nghị nhập, Đề nghị đổi hoặc Đề nghị bỏ
        NV->>F: Ngân hàng, số tài khoản, tên chủ tài khoản, lý do, tệp giấy tờ (đề nghị bỏ: lý do và tệp)
        NV->>F: Bấm Gửi đề nghị
        alt Dữ liệu hoặc tệp sai, giống tài khoản đang dùng, vừa có đề nghị khác (Đ2a, Đ2b, Đ2c, Đ2e, Đ2h)
            F-->>NV: Báo lý do, không gửi
        else Hợp lệ
            opt Số mới đang là tài khoản lương, hoặc đang chờ xác nhận, của hồ sơ khác (Đ2f, Đ2g)
                F-->>NV: Cảnh báo, chọn Vẫn gửi hoặc Sửa lại
            end
            F-->>NV: Hỏi lại mật khẩu, một lần (QT-03b)
            NV->>F: Nhập mật khẩu
            F->>F: Chụp tài khoản đang dùng, chốt vai trò xác nhận (Bảng 3.2, QT-44.5, Đ2d)
            F->>F: Lưu đề nghị Chờ xác nhận, ghi nhật ký
            F->>L: Tin cho mọi người xác nhận hợp lệ (QT-44.7)
            L-->>D: Có đề nghị chờ xác nhận, kèm đường dẫn
            F-->>NV: Đã gửi, nêu người xác nhận (Bảng 3.6)
        end
    end

    opt Còn Chờ xác nhận
        NV->>F: Bấm Rút đề nghị ở Hồ sơ của tôi, đồng ý ở hộp hỏi
        alt Đề nghị vừa được quyết định (Đ3a) hoặc pháp nhân ngừng hoạt động (D3c)
            F-->>NV: Báo lý do, không đổi gì
        else Được
            F->>F: Đề nghị sang Đã rút, ghi nhật ký
        end
    end

    opt Tròn bội số của Số ngày nhắc lại, lúc 08:00 (QT-44.7)
        F->>L: Nhắc lại người xác nhận
        Note over F,D: Từ lần nhắc đầu, Tổng giám đốc của pháp nhân cũng xác nhận được (QT-44.5 g)
    end

    D->>F: Mở từ tin Lark hoặc mục Đề nghị chờ tôi duyệt
    alt Không phải người xác nhận hợp lệ theo vai trò xác nhận lúc gửi, kể cả chủ hồ sơ (D1a)
        F-->>D: Câu báo không có quyền, không mở hộp thoại
    else Hợp lệ
        F-->>D: Tài khoản đang dùng (che), tài khoản mới (hiện đủ), giấy tờ kèm nút Mở, người gửi, lý do, các dòng Lưu ý
        F->>F: Ghi nhật ký lần mở hộp thoại
        D->>F: Bấm Mở để đối chiếu giấy tờ
        alt Chủ hồ sơ đã nghỉ việc hoặc tài khoản đã bị khóa (D3g, QT-44.9 f)
            F-->>D: Không có nút Xác nhận, chỉ Từ chối được
        else Xác nhận
            D->>F: Bấm Xác nhận
            alt Không còn chờ, pháp nhân ngừng hoạt động, người bấm không còn hợp lệ (D3b, D3c, D3f)
                F-->>D: Báo lý do, không hỏi mật khẩu, không đổi gì
            else Còn hợp lệ
                D->>F: Nhập lại mật khẩu (QT-03b)
                alt Mật khẩu sai, hoặc tài khoản đang dùng đã đổi từ lúc gửi (D3d, D3e)
                    F-->>D: Báo lý do, không xác nhận
                else Đạt
                    F->>F: Chép tài khoản mới vào hồ sơ (đề nghị bỏ: để trống), đề nghị sang Đã xác nhận
                    F->>L: Kết quả cho người gửi
                    F->>M: Email bảo mật cho nhân viên (QT-44.8)
                    M-->>NV: Tài khoản nhận lương vừa đặt, đổi hoặc bỏ
                    opt Số tài khoản mới trùng hồ sơ khác (QT-44.7b)
                        F->>L: Thông báo kiểm soát
                        L-->>TGD: Tin báo ngay
                    end
                end
            end
        else Từ chối
            D->>F: Gõ lý do, bấm Từ chối
            alt Thiếu lý do (D3a), không còn chờ, pháp nhân ngừng hoạt động, không còn hợp lệ (D3b, D3c, D3f)
                F-->>D: Báo lý do, không đổi gì
            else Đạt
                F->>F: Hồ sơ giữ tài khoản đang dùng, đề nghị sang Từ chối
                F->>L: Kết quả cho người gửi, kèm câu Mở Finny để xem lý do
                F-->>NV: Lý do hiện ở Hồ sơ của tôi (H1a, H1b)
            end
        end
    end
```

## 10. Nghỉ việc

Nhân sự chỉ ghi ngày. Việc thu quyền chạy lúc 00:00 sau ngày làm việc cuối, để một lần ghi nhầm không khóa ngay tài khoản của người khác.

```mermaid
sequenceDiagram
    actor NS as Nhân sự
    participant F as Finny
    participant J as Việc chạy 00:00
    participant L as Lark
    participant M as Email
    actor QT as Quản trị viên khác
    actor KT as Kế toán, Kế toán trưởng

    NS->>F: Mở hồ sơ, bấm Ghi nhận nghỉ việc, nhập ngày
    opt Còn số dư tạm ứng (QT-23.3)
        F-->>NS: Cảnh báo, chọn Vẫn ghi nhận hoặc Hủy
        F->>L: Báo kế toán nếu vẫn ghi nhận
        L-->>KT: Nhân viên sắp nghỉ còn tạm ứng
    end
    opt Đang là trưởng phòng
        F-->>NS: Nhắc chọn trưởng phòng khác, không chặn
    end
    F->>F: Lưu ngày nghỉ việc, ghi nhật ký
    Note over F: Hồ sơ vẫn Đang làm việc tới hết ngày đó.<br/>Trước 00:00 Nhân sự còn sửa ngày hoặc Hủy nghỉ việc được (QT-43.5)
    F->>M: Email bảo mật cho chủ tài khoản nối với hồ sơ

    Note over J: 00:00 mỗi ngày, thứ tự cố định (QT-43.6)
    J->>F: Một: hồ sơ tới ngày làm việc lại về Đang làm việc (QT-23.4)
    J->>F: Hai: hồ sơ có ngày nghỉ trước hôm nay thành Đã nghỉ việc (QT-43.1)
    alt Người đó còn hồ sơ Đang làm việc ở pháp nhân khác
        J->>F: Chỉ gỡ vai trò ở pháp nhân này (QT-43.2a)
        Note over F: Vẫn chặn nếu làm mất quản trị viên,<br/>Tổng giám đốc hoặc kế toán trưởng cuối cùng
    else Không còn hồ sơ Đang làm việc nào
        J->>F: Khóa tài khoản, kết thúc mọi phiên (QT-43.2, QT-10)
        F->>M: Email báo chủ tài khoản
    end
    J->>F: Ghi nhật ký, người làm là Hệ thống
    J->>L: Báo quản trị viên khác người nghỉ việc (QT-43.3, QT-46.7)
    L-->>QT: Có người nghỉ việc, cần rà vai trò

    opt Người đó làm việc lại sau này (QT-23.4a)
        J->>L: Nhắn quản trị viên mở khóa và gán lại vai trò
        Note over F: Hệ thống không tự mở khóa
    end
```

## 11. Hồ sơ của tôi

Trang tự phục vụ, không cần quyền nào (QT-33). Đổi mật khẩu ở biểu đồ 3.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Finny

    Note over U,F: Menu tài khoản có mục Đề nghị chờ tôi duyệt với Kế toán trưởng, Tổng giám đốc<br/>ở ít nhất một pháp nhân, và với Trưởng bộ phận nhân sự (4.2, Mô tả ngắn)
    U->>F: Chọn Hồ sơ của tôi ở menu tài khoản
    F-->>U: Email, họ tên, số điện thoại, pháp nhân mặc định, lần đăng nhập gần nhất
    F-->>U: Phòng ban và chức danh ở từng pháp nhân, vai trò tại từng pháp nhân, các phiên đang mở
    opt Tài khoản nối với hồ sơ nhân viên
        F-->>U: CCCD, mã số thuế, BHXH, tài khoản nhận lương ở dạng che (QT-21a)
        F-->>U: Mục Đề nghị đổi tài khoản nhận lương: mọi đề nghị của hồ sơ, nút Mở giấy tờ của đề nghị mình gửi (Bảng 3.8)
        alt Pháp nhân của hồ sơ ngừng hoạt động (H1a, H1b)
            F-->>U: Không có nút đề nghị, câu pháp nhân ngừng hoạt động
        else Có đề nghị Chờ xác nhận (H1a, H1b)
            F-->>U: Câu nêu loại đề nghị và ngày gửi, nút Rút đề nghị
        else Đề nghị gần nhất bị từ chối, chưa có đề nghị mới (H1a, H1b)
            F-->>U: Câu nêu ngày và lý do từ chối, kèm nút đề nghị
        else Không có đề nghị chờ
            F-->>U: Nút Đề nghị nhập khi chưa có tài khoản nhận lương, Đề nghị đổi và Đề nghị bỏ khi đã có
        end
        Note over U,F: Gửi và rút đề nghị: biểu đồ 9
    end

    U->>F: Sửa số điện thoại hoặc pháp nhân mặc định, bấm Lưu
    Note over F: Pháp nhân mặc định chỉ chọn trong các pháp nhân mình có vai trò (QT-08)
    alt Số điện thoại sai (H3a)
        F-->>U: Báo chỉ nhập chữ số và dấu cách, tối đa 30 ký tự, không lưu
    else Hợp lệ
        F->>F: Lưu, ghi nhật ký
        F-->>U: Đã lưu
    end

    U->>F: Bấm Kết thúc ở một phiên khác của mình
    F-->>U: Hỏi xác nhận, nêu thiết bị và IP
    U->>F: Xác nhận
    F->>F: Kết thúc phiên đó, ghi nhật ký
    F-->>U: Đã kết thúc, gợi ý đổi mật khẩu nếu nghi lộ
```

## 12. Sửa người dùng, cấp lại mật khẩu tạm, gỡ khóa tạm

Ba việc quản trị viên làm trên trang chi tiết người dùng. Tạo mới ở biểu đồ 5, khóa và mở khóa ở biểu đồ 6.

```mermaid
sequenceDiagram
    actor QT as Quản trị viên
    participant F as Finny
    participant M as Email
    participant L as Lark và email kiểm soát
    actor X as Chủ tài khoản

    rect rgba(128,128,128,0.12)
    Note over QT,X: Sửa thông tin, có thể đổi email
    QT->>F: Bấm Sửa, đổi thông tin, bấm Lưu
    alt Đổi email của người giữ vai trò Tổng giám đốc, Kế toán trưởng, Kế toán (3e)
        F-->>QT: Ô Email chỉ xem, phải có văn bản của Tổng giám đốc (QT-48a)
    else Dữ liệu sai hoặc email đã có tài khoản (3a đến 3d)
        F-->>QT: Báo mọi trường sai cùng một lần, không lưu
    else Hợp lệ
        opt Có đổi email của người khác
            F-->>QT: Hỏi lại mật khẩu (QT-03b)
            QT->>F: Nhập mật khẩu
        end
        F->>F: Lưu, ghi nhật ký
        opt Email thay đổi
            F->>F: Kết thúc mọi phiên của người được sửa (QT-07)
            F->>F: Xóa khóa tạm và số lần sai (QT-05)
            F->>M: Email bảo mật tới cả địa chỉ cũ và mới (QT-46.5)
            opt Còn mật khẩu tạm chưa hết hạn
                F->>M: Hủy mật khẩu tạm cũ, gửi mật khẩu tạm mới tới địa chỉ mới
            end
        end
        F-->>QT: Đã lưu
    end
    end

    rect rgba(128,128,128,0.12)
    Note over QT,X: Cấp lại mật khẩu tạm cho người quên mật khẩu
    Note over F: Không có nút này trên tài khoản Đã khóa (C1a)<br/>và trên trang của chính mình (C1c)
    QT->>F: Bấm Cấp mật khẩu tạm, xác nhận, nhập lại mật khẩu của mình (QT-03b)
    F->>F: Gỡ khóa tạm, đặt số lần sai về 0
    F->>F: Kết thúc mọi phiên của người đó, ghi nhật ký
    F->>M: Gửi mật khẩu tạm mới (QT-04)
    M-->>X: Mật khẩu tạm, hạn 24 giờ
    opt Người đó giữ vai trò ở danh sách Gửi ngay
        F->>L: Thông báo kiểm soát cho Tổng giám đốc
    end
    F-->>QT: Đã gửi mật khẩu tạm mới, hạn dùng đến giờ nào
    end

    rect rgba(128,128,128,0.12)
    Note over QT,X: Gỡ khóa tạm
    QT->>F: Bấm Gỡ khóa tạm trên tài khoản Tạm khóa
    F->>F: Bỏ mọi khóa tạm của email đó ở mọi IP, đặt số lần sai về 0
    F->>F: Ghi nhật ký
    F-->>QT: Đã gỡ
    X->>F: Đăng nhập lại ngay bằng mật khẩu đang có
    end
```

## 13. Thêm pháp nhân

Chỉ quản trị viên tại Hoàn Long (QT-32). Tạo pháp nhân và gán vai trò Quản trị cho người tạo nằm trong một giao dịch: gán không được thì pháp nhân cũng không được tạo.

```mermaid
sequenceDiagram
    actor QT as Quản trị viên tại Hoàn Long
    participant F as Finny
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc

    QT->>F: Bấm Thêm pháp nhân
    F-->>QT: Biểu mẫu, điền sẵn VND và Thông tư 99, cả hai chỉ xem (QT-13, QT-14)
    QT->>F: Mã, tên, mã số thuế, công ty mẹ, tỷ lệ sở hữu
    opt Đánh dấu Được kiêm nhiệm (QT-36)
        QT->>F: Đính tệp căn cứ, PDF hoặc ảnh, tối đa 20 MB (QT-36c)
    end
    QT->>F: Bấm Lưu
    alt Thiếu trường, trùng mã hoặc mã số thuế, sai định dạng (4a, 4b, 4d)
        F-->>QT: Báo lý do, không lưu
    else Công ty mẹ hoặc tỷ lệ sở hữu không đạt (4c)
        Note over F: Phải chọn công ty mẹ đang hoạt động, không tạo vòng,<br/>tỷ lệ lớn hơn 0 và không quá 100 (QT-15)
        F-->>QT: Báo lý do, không lưu
    else Hợp lệ
        F->>F: Lưu pháp nhân và gán vai trò Quản trị cho người tạo, cùng một giao dịch (QT-45.3)
        Note over F: Người tạo không bị đăng xuất.<br/>Đây là ngoại lệ duy nhất của QT-07
        F->>F: Ghi nhật ký
        F->>L: Tin về lần gán vai trò (QT-46)
        opt Có đánh dấu Được kiêm nhiệm
            F->>L: Thông báo kiểm soát (Bảng 3.3a)
            L-->>TGD: Tin báo ngay
        end
        F-->>QT: Đã thêm pháp nhân, bạn được gán vai trò Quản trị tại đây
        F-->>QT: Nhắc pháp nhân chưa có kế toán trưởng (QT-38)
    end
```

Vai trò Kế toán trưởng của pháp nhân mới gán ở biểu đồ 7. Vai trò Tổng giám đốc do đội phát triển gán theo biểu đồ 20.

## 14. Sửa, ngừng hoạt động và hoạt động lại pháp nhân

Pháp nhân không bao giờ bị xóa (QT-16). Hoàn Long không có nút Ngừng hoạt động.

```mermaid
sequenceDiagram
    actor QT as Quản trị viên tại Hoàn Long
    participant F as Finny
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc
    actor U as Người đang làm việc ở pháp nhân đó

    rect rgba(128,128,128,0.12)
    Note over QT,U: Sửa
    QT->>F: Bấm Sửa, đổi thông tin, bấm Lưu
    alt Kế toán trưởng được chọn chưa giữ vai trò Kế toán trưởng ở đây (S1b)
        F-->>QT: Phải gán vai trò trước, không lưu
    else Bỏ Được kiêm nhiệm khi còn người giữ cặp vai trò được kiêm nhiệm (S1c)
        F-->>QT: Liệt kê những người đó, phải gỡ bớt vai trò trước, không lưu
    else Bật Được kiêm nhiệm mà chưa có tệp căn cứ hợp lệ (S1f)
        F-->>QT: Phải tải tệp căn cứ, không lưu
    else Hợp lệ
        F->>F: Lưu ngay, ghi nhật ký, đưa vào báo cáo cuối tháng
        opt Đặt hoặc đổi kế toán trưởng, người đại diện theo pháp luật
            F->>L: Thông báo kiểm soát (QT-38, Bảng 3.3a)
            L-->>TGD: Tin báo ngay
        end
        F-->>QT: Đã lưu
    end
    opt Rà lại Được kiêm nhiệm mỗi năm (QT-36c)
        QT->>F: Bấm Tải tệp căn cứ, chọn tệp mới
        F->>F: Tệp mới là Đang dùng, tệp cũ vẫn giữ, không có nút gỡ
    end
    end

    rect rgba(128,128,128,0.12)
    Note over QT,U: Ngừng hoạt động
    QT->>F: Bấm Ngừng hoạt động
    F-->>QT: Hộp xác nhận: số phiên sẽ kết thúc, số kỳ kế toán chưa khóa
    QT->>F: Xác nhận
    alt Đang làm việc ở chính pháp nhân này (N1a)
        F-->>QT: Phải chuyển sang pháp nhân khác trước
    else Đang là công ty mẹ của pháp nhân đang hoạt động (N1c)
        F-->>QT: Phải đổi công ty mẹ của các pháp nhân đó trước
    else Ngừng được
        F->>F: Chuyển sang Ngừng hoạt động, ghi nhật ký
        F->>L: Thông báo kiểm soát
        L-->>TGD: Tin báo ngay
        F->>F: Kết thúc mọi phiên đang làm việc ở pháp nhân đó (QT-07, QT-16)
        F->>F: Chặn mọi việc ghi dữ liệu của pháp nhân, trừ bốn việc ở QT-16.3
        U->>F: Thao tác kế tiếp
        F-->>U: Về màn hình đăng nhập
    end
    end

    rect rgba(128,128,128,0.12)
    Note over QT,U: Hoạt động lại
    QT->>F: Bấm Hoạt động lại, xác nhận
    alt Công ty mẹ đang ngừng hoạt động (N3a)
        F-->>QT: Phải cho công ty mẹ hoạt động lại trước
    else Không còn quản trị viên đang hoạt động ở pháp nhân (N3b)
        F-->>QT: Phải mở khóa một quản trị viên, hoặc theo lệnh khôi phục (QT-48)
    else Được
        F->>F: Về Đang hoạt động, ghi nhật ký
        F->>L: Thông báo kiểm soát
    end
    end
```

## 15. Phòng ban

Làm trên pháp nhân đang làm việc. Nạp sẵn chỉ vai trò Nhân sự có quyền Tạo, Sửa, Xóa ở hàng FIN-01-HR; người khác chỉ xem.

```mermaid
sequenceDiagram
    actor NS as Người có quyền ở hàng FIN-01-HR
    participant F as Finny
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc của pháp nhân

    NS->>F: Chọn Quản trị, Phòng ban
    F-->>NS: Cây phòng ban: mã, tên, trưởng phòng, số nhân viên đang làm việc, trạng thái

    rect rgba(128,128,128,0.12)
    Note over NS,TGD: Thêm hoặc sửa
    NS->>F: Mã, tên, phòng ban cha, trưởng phòng, ô Là Bộ phận Nhân sự, bấm Lưu
    alt Thiếu mã hoặc tên, trùng mã trong pháp nhân (3a, 3b)
        F-->>NS: Báo lý do, không lưu
    else Phòng ban cha tạo vòng hoặc đang Ngừng dùng (3c)
        F-->>NS: Báo lý do, không lưu
    else Trưởng phòng không đạt QT-17 (3d)
        Note over F: Phải có hồ sơ Đang làm việc tại pháp nhân này,<br/>hồ sơ đã nối tài khoản, tài khoản chưa bị khóa
        F-->>NS: Báo theo nguyên nhân, không lưu
    else Pháp nhân đã có phòng khác mang dấu Bộ phận Nhân sự (3f, QT-17 h)
        F-->>NS: Nêu mã phòng đang mang dấu, không lưu
    else Hợp lệ
        F->>F: Lưu vào pháp nhân đang làm việc, ghi nhật ký
        opt Có chọn, đổi hoặc bỏ trưởng phòng
            F->>L: Thông báo kiểm soát (QT-17, Bảng 3.3a)
            L-->>TGD: Tin báo ngay
        end
        opt Đặt hoặc bỏ dấu Là Bộ phận Nhân sự (QT-17 h)
            F->>L: Thông báo kiểm soát, nêu trưởng phòng hiện tại (Bảng 3.3a)
            L-->>TGD: Tin báo ngay
        end
        opt Trưởng phòng chưa giữ vai trò Quản lý (3e)
            F-->>NS: Lưu ý, không chặn: phiếu của phòng sẽ do Tổng giám đốc duyệt
        end
        F-->>NS: Đã lưu
    end
    end

    rect rgba(128,128,128,0.12)
    Note over NS,TGD: Ngừng dùng, dùng lại, xóa (QT-20)
    NS->>F: Bấm Ngừng dùng hoặc Dùng lại
    alt Ngừng dùng khi còn phòng ban con đang dùng (5a)
        F-->>NS: Phải ngừng dùng các phòng ban con trước
    else Dùng lại khi phòng ban cha đang Ngừng dùng (5b)
        F-->>NS: Phải dùng lại phòng ban cha trước
    else Được
        F->>F: Lưu, ghi nhật ký
    end
    NS->>F: Bấm Xóa với phòng ban tạo nhầm
    alt Phòng ban đã được dùng (6a)
        F-->>NS: Không xóa được, hãy ngừng dùng
    else Chưa dùng
        F-->>NS: Hỏi xác nhận, việc này không hoàn tác được
        NS->>F: Xác nhận
        F->>F: Xóa, ghi nhật ký
    end
    end
```

## 16. Thêm và sửa hồ sơ nhân viên

Chỉ người giữ vai trò Nhân sự tại pháp nhân của hồ sơ ghi được (QT-23.1). Tài khoản nhận lương không nhập ở biểu mẫu Thêm hay Sửa: nhân viên tự gửi đề nghị ở trang "Hồ sơ của tôi", xem biểu đồ 9 (soát lại ngày 2026-12-25, TASK-1353).

```mermaid
sequenceDiagram
    actor NS as Nhân sự
    participant F as Finny
    actor KTT as Nhân sự hoặc Kế toán trưởng

    NS->>F: Chọn Quản trị, Nhân viên
    F-->>NS: Danh sách nhân viên của pháp nhân đang làm việc, số nhạy cảm ở dạng che

    NS->>F: Bấm Thêm nhân viên, nhập thông tin theo Bảng 4.8
    opt Chọn tài khoản người dùng để nối
        F-->>NS: Lấy họ tên từ tài khoản, ô Họ và tên chỉ xem (QT-21l)
        Note over F: Phòng ban trên hồ sơ thành phòng ban<br/>của người dùng tại pháp nhân này (QT-19)
    end
    NS->>F: Bấm Lưu
    alt Thiếu trường bắt buộc, sai định dạng CCCD, mã số thuế, BHXH (5a, 5g)
        F-->>NS: Báo mọi trường sai cùng một lần, không lưu
    else Trùng trong cùng pháp nhân (5b, 5c, 5d)
        Note over F: Mã nhân viên, tài khoản người dùng đã nối hồ sơ khác,<br/>CCCD, mã số thuế, BHXH (QT-21)
        F-->>NS: Báo hồ sơ đang trùng, không lưu
    else Phòng ban, quản lý trực tiếp hoặc tài khoản nối không hợp lệ (5f, 5h, 5i)
        F-->>NS: Báo theo nguyên nhân, không lưu
    else Hợp lệ
        F->>F: Lưu hồ sơ, ba ô tài khoản nhận lương còn trống
        F->>F: Ghi nhật ký
        F-->>NS: Đã lưu
        opt Hồ sơ chưa nối tài khoản, hoặc Đã nghỉ việc mà không có tài khoản đăng nhập được (2b, QT-44.2 i)
            F-->>NS: Chữ xám dưới mục Tài khoản nhận lương: chưa gửi được đề nghị, hoặc không đổi được
        end
    end

    NS->>F: Mở hồ sơ, bấm Sửa, đổi thông tin, bấm Lưu
    Note over F: Mã nhân viên chỉ xem. Chỉ kiểm các ô vừa đổi giá trị (QT-22).<br/>Biểu mẫu Sửa không có ba ô tài khoản nhận lương
    F->>F: Kiểm như khi thêm, lưu ngay, ghi nhật ký

    KTT->>F: Bấm Hiện ở một số đã che
    F->>F: Ghi nhật ký lần xem, đưa vào báo cáo cuối tháng
    F-->>KTT: Hiện đủ số (QT-21a)
```

### Thêm hồ sơ người đã nghỉ trước khi dùng Finny (QT-43.8)

Bổ sung ngày 2026-12-25 (TASK-1359), dựng từ luồng "thêm hồ sơ người đã nghỉ trước khi dùng Finny" của use case 4.8, ngoại lệ 5a, 5b, 5d, 5f, 5g, 5k, 5l và QT-43.8. Kế toán chọn hồ sơ này trên bút toán ở FIN-13, không vẽ ở đây.

```mermaid
sequenceDiagram
    actor NS as Nhân sự
    participant F as Finny

    NS->>F: Bấm Thêm nhân viên, chọn ô "Đã nghỉ trước 01/01/2027"
    F-->>NS: Biểu mẫu: mã nhân viên, họ và tên, phòng ban, ngày nghỉ việc bắt buộc.<br/>Số CCCD không bắt buộc. Ô Tài khoản người dùng ẩn
    NS->>F: Nhập mã đang dùng trên MISA và các ô còn lại, bấm Lưu
    alt Có ô sai: thiếu (5a), trùng mã hoặc mã có ký tự ngoài danh sách (5b), số trùng (5d) hoặc sai định dạng (5g),<br/>phòng ban, quản lý trực tiếp không hợp lệ (5f), năm không hợp lý (5k), ngày nghỉ việc từ 01/01/2027 (5l)
        F-->>NS: Báo mọi ô sai cùng một lần, mỗi câu dưới ô của mình, không lưu
    else Hợp lệ
        F->>F: Lưu hồ sơ ở trạng thái Đã nghỉ việc, không nối tài khoản
        F->>F: Ghi nhật ký
        Note over F: Việc 00:00 của QT-43 không xét hồ sơ này:<br/>không khóa tài khoản, không gỡ vai trò, không gửi tin
        F-->>NS: Đã thêm hồ sơ nhân viên NV0019
    end

    opt Sửa hồ sơ khi còn Đã nghỉ việc
        NS->>F: Mở hồ sơ, bấm Sửa, không nhập số CCCD, bấm Lưu
        F->>F: Lưu, không đòi số CCCD (QT-43.8 d)
    end
    opt Hồ sơ về Đang làm việc (QT-23.4)
        Note over F: Hết miễn số CCCD (QT-43.8 g): hồ sơ chưa có số hiện ở dòng<br/>"Hồ sơ thiếu số CCCD" (4.12), lần sửa đầu phải nhập số CCCD
    end
```

## 17. Làm việc lại và xóa hồ sơ

```mermaid
sequenceDiagram
    actor NS as Nhân sự
    participant F as Finny
    participant J as Việc chạy 00:00
    participant L as Lark
    actor QT as Quản trị viên khác

    rect rgba(128,128,128,0.12)
    Note over NS,QT: Làm việc lại
    NS->>F: Mở hồ sơ Đã nghỉ việc, bấm Làm việc lại, nhập ngày
    alt Ngày không sau ngày nghỉ việc (L1a)
        F-->>NS: Báo nhập ngày sau ngày nghỉ việc, không lưu
    else Ngày là hôm nay hoặc đã qua
        F->>F: Lưu, ghi nhật ký, đưa hồ sơ về Đang làm việc ngay
    else Ngày trong tương lai
        F->>F: Lưu, ghi nhật ký, hồ sơ vẫn Đã nghỉ việc
        Note over NS,F: Trước ngày đó Nhân sự còn sửa ngày<br/>hoặc Hủy làm việc lại được
        J->>F: Tới ngày, đưa hồ sơ về Đang làm việc (QT-23.4)
    end
    F->>F: Ngày làm việc lại thành ngày vào làm, xóa ngày nghỉ việc
    F->>L: Nhắn quản trị viên khác người làm việc lại (QT-23.4a)
    L-->>QT: Cần mở khóa tài khoản và gán lại vai trò
    Note over F: Hệ thống không tự mở khóa, không tự gán lại vai trò
    QT->>F: Mở khóa, xem biểu đồ 6, rồi gán vai trò, xem biểu đồ 7
    end

    rect rgba(128,128,128,0.12)
    Note over NS,QT: Xóa hồ sơ tạo nhầm
    NS->>F: Bấm Xóa
    F->>F: Kiểm QT-23.2
    alt Vướng một hoặc nhiều điều (X1a đến X1e)
        Note over F: Đã có bút toán, phiếu, chứng từ, số dư.<br/>Đã có tài khoản nhận lương hoặc đề nghị.<br/>Đang là quản lý trực tiếp hoặc trưởng phòng
        F-->>NS: Hiện mọi câu vướng, mỗi câu một dòng, không xóa
    else Không vướng
        F-->>NS: Hỏi xác nhận, việc này không hoàn tác được
        NS->>F: Xác nhận
        F->>F: Xóa, ghi nhật ký
    end
    end
```

## 18. Vai trò Xem báo cáo

Gán như mọi vai trò khác ở biểu đồ 7. Điểm riêng là phạm vi xem: cả pháp nhân, không theo phòng ban (QT-26).

```mermaid
sequenceDiagram
    actor QT as Quản trị viên
    participant F as Finny
    actor X as Người được gán

    QT->>F: Gán vai trò Xem báo cáo tại một pháp nhân, xem biểu đồ 7
    F-->>QT: Dòng vai trò ghi "Xem báo cáo: toàn bộ pháp nhân"
    F-->>QT: Dòng nhắc "Chỉ xem, không sửa. Chọn phòng ban được xem có ở bản sau"
    F->>F: Kết thúc mọi phiên của người được gán (QT-07)
    X->>F: Đăng nhập lại, mở sổ kế toán hoặc báo cáo
    F-->>X: Số liệu của cả pháp nhân (QT-26)
    Note over F,X: Giữ cả Quản lý và Xem báo cáo ở một pháp nhân<br/>thì vẫn xem cả pháp nhân (4a)
```

## 19. Rà soát quyền, phiên và lượt đăng nhập

Người xem chỉ thấy các pháp nhân mà mình có quyền Xem trên FIN-01. Kết thúc phiên của người khác ở biểu đồ 2.

```mermaid
sequenceDiagram
    actor XEM as Người có quyền Xem trên FIN-01
    participant F as Finny
    actor QT as Quản trị viên

    rect rgba(128,128,128,0.12)
    Note over XEM,QT: Rà soát quyền
    XEM->>F: Chọn Quản trị, Rà soát quyền
    F-->>XEM: Mỗi dòng một lần gán: người dùng, trạng thái tài khoản, pháp nhân, vai trò, người gán, ngày gán
    F-->>XEM: Đánh dấu tám loại dòng cần chú ý, mỗi loại một ghi chú
    Note over F: Ví dụ: tài khoản không gắn hồ sơ nhân viên,<br/>Được kiêm nhiệm chưa rà lại (QT-36c),<br/>không đăng nhập 90 ngày
    XEM->>F: Lọc theo pháp nhân, vai trò, trạng thái, hoặc chỉ hiện dòng cần chú ý
    opt In để rà soát
        XEM->>F: Bấm In
        F->>F: Ghi nhật ký lần in
        F-->>XEM: Bản in theo bộ lọc, đầu trang ghi ngày giờ và người in
    end
    QT->>F: Bấm một dòng
    F-->>QT: Trang chi tiết người dùng để chỉnh vai trò, xem biểu đồ 7
    end

    rect rgba(128,128,128,0.12)
    Note over XEM,QT: Phiên và lượt đăng nhập
    XEM->>F: Chọn tab Phiên đăng nhập
    F-->>XEM: Người dùng, thiết bị, IP, pháp nhân đang làm việc, bắt đầu, thao tác gần nhất, hết hạn, trạng thái
    XEM->>F: Chọn tab Lượt đăng nhập
    F-->>XEM: Thời điểm, email đã nhập, người dùng, kết quả, lý do thất bại, IP
    Note over F: Lượt của email không có tài khoản chỉ người có quyền Xem<br/>tại Hoàn Long thấy. Không có nút sửa hay xóa (QT-06)
    QT->>F: Bấm Kết thúc ở một phiên Đang mở, hoặc Kết thúc tất cả phiên của một người
    F->>F: Ghi thời điểm kết thúc, ghi nhật ký, đưa vào báo cáo cuối tháng
    end
```

## 20. Cài đặt ban đầu và lệnh khôi phục

Hai việc làm ngoài giao diện, do đội phát triển chạy. Không ai sửa tay trong cơ sở dữ liệu.

```mermaid
sequenceDiagram
    actor TGD as Tổng giám đốc Hoàn Long
    actor DEV as Đội phát triển
    participant F as Finny
    participant M as Email
    participant L as Lark và email kiểm soát
    actor TGDs as Mọi Tổng giám đốc

    rect rgba(128,128,128,0.12)
    Note over TGD,TGDs: Cài đặt ban đầu, chạy một lần (QT-47)
    DEV->>F: Chạy lệnh cài đặt
    F->>F: Tạo hai công ty, tám phòng ban, tám tài khoản và hồ sơ, vai trò theo BA-12
    F->>F: Mỗi bản ghi một dòng nhật ký Cài đặt, người làm là Hệ thống
    F->>M: Gửi mật khẩu tạm tới tám tài khoản, hạn 24 giờ
    opt Quản trị viên chưa đăng nhập mà mật khẩu tạm hết hạn (QT-47.3)
        DEV->>F: Chạy lại bước gửi, không cần văn bản
    end
    end

    rect rgba(128,128,128,0.12)
    Note over TGD,TGDs: Lệnh quản trị dựng sẵn (QT-48, Bảng 3.4)
    Note over TGD: Khi mọi quản trị viên của một pháp nhân không đăng nhập được,<br/>cần gán vai trò Tổng giám đốc, hoặc cần mở khóa tài khoản bị khóa khẩn
    TGD->>DEV: Văn bản giấy đã ký: số, ngày, việc, lý do, người được giao, các pháp nhân
    DEV->>F: Chạy lệnh, nhập họ tên người chạy, họ tên người ký, số và ngày văn bản,<br/>việc cần làm, email người được giao, các pháp nhân
    alt Thiếu thông tin bắt buộc (3a)
        F-->>DEV: Câu nêu đúng trường thiếu, không đổi gì
    else Người chạy lệnh hoặc người ký là người được giao (3b)
        F-->>DEV: Lệnh dừng, không đổi gì (QT-48b b)
    else Số văn bản đã dùng (3c)
        F-->>DEV: Lệnh dừng, không đổi gì
    else Pháp nhân còn quản trị viên đang hoạt động khác và văn bản không ghi người đó quên mật khẩu hay vắng mặt dài (3d)
        F-->>DEV: Lệnh dừng, hãy nhờ quản trị viên đó làm trên màn hình
    else Pháp nhân không có trong hệ thống, hoặc người được giao đã nghỉ việc hay đã ghi ngày nghỉ việc (3f)
        F-->>DEV: Lệnh dừng, không đổi gì
    else Hợp lệ
        F->>F: Làm việc ghi trong văn bản trong một lần lưu, có hiệu lực ngay.<br/>Mở khóa: về Đang hoạt động, kết thúc mọi phiên, xóa khóa tạm và số lần sai
        F->>F: Ghi nhật ký kèm họ tên người chạy, số và ngày văn bản
        opt Việc có cấp mật khẩu tạm (mở khóa, cấp lại mật khẩu tạm, giao quyền cho người chưa có tài khoản)
            F->>M: Gửi mật khẩu tạm mới (QT-04)
        end
        F->>L: Thông báo kiểm soát
        L-->>TGDs: Tin báo ngay
        F-->>DEV: Câu kết quả theo việc (Bảng 3.4, bước 6)
    end
    end
```

Khối lệnh quản trị vẽ lại ngày 2026-12-25 theo Bảng 3.4 của bản BA (commit `5f69317` của repo `finny-tai-lieu-ba`). Các nhánh 3a đến 3d và 3f áp dụng cho việc mở khóa; nhánh 3d không xét khi mở khóa tài khoản bị khóa khẩn (QT-48 d). Ngoại lệ 3e chỉ áp dụng cho giao quyền quản trị và gán vai trò Tổng giám đốc nên không vẽ. Số văn bản chỉ tính là đã dùng khi lệnh làm xong; lệnh dừng vì lỗi thì dùng lại được số đó (QT-48b c).

## 21. Xóa dữ liệu hết hạn và báo cáo cuối tháng

Hai việc hệ thống tự chạy. Việc 00:00 ở biểu đồ 10, việc 08:00 ở biểu đồ 9.

```mermaid
sequenceDiagram
    participant J as Việc chạy theo giờ
    participant F as Finny
    participant L as Lark và email
    actor TGD as Tổng giám đốc

    rect rgba(128,128,128,0.12)
    Note over J,TGD: 02:00 mỗi ngày: xóa dữ liệu hết hạn lưu (QT-49)
    J->>F: Xóa lượt đăng nhập quá 2 năm từ lúc ghi (QT-49a)
    J->>F: Xóa phiên đã kết thúc quá 1 năm (QT-49a)
    J->>F: Xóa nhật ký và đề nghị đổi tài khoản lương quá hạn
    Note over F: Hạn: hết năm tài chính chứa ngày của dòng, cộng 10 năm.<br/>Xóa các dòng cũ nhất liền một mạch, giữ mã kiểm tra<br/>của dòng cuối bị xóa để chuỗi còn lại vẫn kiểm được (QT-49b)
    J->>F: Xóa trắng dữ liệu cá nhân của người nghỉ việc đã hết hạn lưu (QT-21b)
    Note over F: Giữ mã nhân viên và họ tên.<br/>Hồ sơ nhân viên và tài khoản không bao giờ tự xóa
    J->>F: Mỗi lần xóa ghi một dòng nhật ký: bảng, số dòng, khoảng thời gian
    end

    rect rgba(128,128,128,0.12)
    Note over J,TGD: Cuối tháng: báo cáo ngoại lệ (QT-46)
    J->>F: Gom mọi việc ở Bảng 3.3b, kể cả việc đã báo ngay
    J->>F: Thêm tài khoản 90 ngày không đăng nhập (QT-46.6)
    Note over F: Số tài khoản nhận lương chỉ hiện 4 số cuối (QT-46.2)
    F->>L: Gửi báo cáo theo từng công ty
    L-->>TGD: Báo cáo ngoại lệ hằng tháng
    end
```

## 22. Lịch sử thay đổi của người dùng và của vai trò

Xem các lần thay đổi của một bản ghi ngay trên màn hình của bản ghi đó (QT-34 e, Bảng 3.8; FIN-21 UC-03). Người dùng: thẻ "Lịch sử thay đổi" ở trang chi tiết (4.5, bước 7). Vai trò: nút "Lịch sử thay đổi" cạnh nút "Sửa" (4.11, bước 7). Không cần ô quyền ở hàng FIN-21.

```mermaid
sequenceDiagram
    actor X as Người có quyền Xem trên FIN-01
    participant F as Finny

    rect rgba(128,128,128,0.12)
    Note over X,F: Người dùng (4.5, bước 7)
    X->>F: Mở trang chi tiết một người dùng, bấm thẻ Lịch sử thay đổi
    alt Không có quyền Xem trên FIN-01 tại pháp nhân đang làm việc
        Note over F: Gồm cả Tổng giám đốc mở trang theo QT-10a mà không có ô Xem:<br/>trang chỉ để bấm Khóa khẩn, không có thẻ này
        F-->>X: Không có thẻ, gọi thẳng thì từ chối (MSG-CHUNG-01)
    else Người dùng ngoài phạm vi xem trang chi tiết (Bảng 3.8, QT-10a f)
        F-->>X: Không tìm thấy
    else Được xem
        F->>F: Lấy dòng nhật ký của tài khoản: thêm, sửa, khóa, khóa khẩn, mở khóa,<br/>đổi mật khẩu, cấp mật khẩu tạm, gỡ khóa tạm (ba việc sau không kèm giá trị)
        F->>F: Lấy lần gán, gỡ vai trò của người này,<br/>chỉ ở pháp nhân người xem có quyền Xem trên FIN-01
        Note over F: Không lấy dòng Bị từ chối, Đăng nhập, Khóa tạm.<br/>Không hiện mật khẩu, địa chỉ IP, thiết bị
        F-->>X: Các lần thay đổi, mới nhất ở trên: thời điểm, người thao tác<br/>(việc tự chạy ghi Hệ thống), việc, giá trị trước và sau
    end
    end

    rect rgba(128,128,128,0.12)
    Note over X,F: Vai trò (4.11, bước 7)
    X->>F: Ở Vai trò và quyền, bấm Lịch sử thay đổi của vai trò đang xem
    F->>F: Lấy các lần sửa tên, mô tả và từng ô quyền đã bật, tắt của vai trò đó
    F-->>X: Hộp Lịch sử thay đổi, mới nhất ở trên, có nút Đóng
    X->>F: Bấm Đóng
    F-->>X: Về màn hình vai trò, giữ nguyên ô đang chọn
    end

    opt Lọc theo khoảng ngày (Bảng 3.8)
        X->>F: Chọn Từ ngày, Đến ngày (để trống một ô thì lọc một phía)
        alt Từ ngày sau Đến ngày
            F-->>X: Ngày bắt đầu phải trước hoặc bằng ngày kết thúc, không lọc
        else Hợp lệ
            F-->>X: Các lần thay đổi trong khoảng ngày, tính theo giờ Việt Nam
        end
    end
    opt Hơn 20 mốc trong khoảng ngày (FIN-21 UC-03, A1)
        F-->>X: 20 mốc mới nhất và nút Xem thêm
        X->>F: Bấm Xem thêm
        F-->>X: Thêm 20 mốc cũ hơn nối xuống dưới, hết mốc thì ẩn nút.<br/>Mốc mới ghi từ lúc mở không làm lặp hay sót mốc
    end
    opt Không có mốc nào (FIN-21 UC-03, E1, E2)
        F-->>X: Chưa lọc: Chưa có thay đổi nào.<br/>Có lọc: Không có thay đổi nào trong khoảng ngày đã chọn
    end
```

## 23. Sửa tên, mô tả vai trò

Danh sách vai trò (tên, mô tả) là dữ liệu dùng chung, chỉ quản trị viên tại Hoàn Long sửa (QT-32). Chín vai trò cố định: không thêm, không xóa, không tắt (QT-24).

```mermaid
sequenceDiagram
    actor QT as Quản trị viên tại Hoàn Long
    participant F as Finny
    participant L as Lark và email kiểm soát
    actor TGD as Tổng giám đốc mọi pháp nhân

    QT->>F: Ở Vai trò và quyền, bấm Sửa ở một vai trò
    Note over F: Người không phải quản trị viên tại Hoàn Long<br/>không có nút Sửa (1a), gọi thẳng thì từ chối
    F-->>QT: Hộp sửa: Tên vai trò (bắt buộc, tối đa 100 ký tự),<br/>Mô tả (tối đa 500 ký tự), theo Bảng 4.11e
    QT->>F: Đổi tên hoặc mô tả, bấm Lưu
    alt Tên trống hoặc chỉ có khoảng trắng (S1a)
        F-->>QT: Chưa nhập Tên vai trò (MSG-CHUNG-14), không lưu
    else Tên trùng vai trò khác, không phân biệt hoa thường (S1b)
        F-->>QT: Nêu vai trò đang dùng tên đó, không lưu
    else Tên trùng tên một mục menu của Finny (S1b)
        F-->>QT: Nêu tên màn hình bị trùng, không lưu
    else Tên, mô tả gửi lên giống bản đang lưu (mục 6, dòng 7)
        F-->>QT: Hiện câu thành công, không ghi, không gửi tin
    else Vai trò đã được sửa tên, mô tả từ lúc mở hộp (mục 6, dòng 7)
        F-->>QT: Người khác sửa: MSG-CHUNG-02 nêu người đã đổi và lúc đổi.<br/>Chính mình ở thẻ khác: MSG-CHUNG-03. Không lưu
    else Lỗi giữa chừng (Z1a)
        F->>F: Hoàn lại hết
        F-->>QT: Lưu vai trò không thành công, dữ liệu chưa thay đổi (MSG-CHUNG-36),<br/>hộp giữ nguyên các ô đã sửa
    else Hợp lệ
        F->>F: Lưu tên, mô tả, ghi nhật ký
        opt Có đổi tên
            F->>L: Thông báo kiểm soát kèm tên gốc (QT-24 d, Bảng 3.3a)
            L-->>TGD: Tin báo ngay
        end
        F-->>QT: Đóng hộp, ở lại màn hình vai trò, hiện câu Sửa vai trò của Bảng 3.6
    end
```
