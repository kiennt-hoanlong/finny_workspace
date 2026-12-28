# FIN-01 Quản trị hệ thống và phân quyền: hệ thống tự làm

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây. Ngày 2026-12-25 (TASK-1360, TASK-1364) sửa ba gạch đầu dòng của mục "Chạy khi cần: lệnh khôi phục" cho khớp QT-10a e, QT-48a a, QT-48b a đến c của `docs/r0-fin-01.md` trong repo `finny-tai-lieu-ba` (commit `5f69317`); bản BA đó không còn mục tóm tắt này nên ba dòng được viết lại theo các quy tắc trên.

### Hệ thống tự làm

Những việc không ai bấm, hệ thống tự chạy theo giờ hoặc chạy một lần. Không use case nào ở trên chứa các việc này.

##### Việc chạy lúc 00:00: nghỉ việc và làm việc lại

Nhân sự ghi ngày ở use case 4.8; việc thu quyền chạy ở đây, lúc nửa đêm sau ngày làm cuối, để một lần ghi nhầm không khóa ngay tài khoản của người khác.

```mermaid
%%{init: {"theme":"neutral","themeVariables":{"fontSize":"16px","lineColor":"#3d4a5c","edgeLabelBackground":"#ffffff"},"flowchart":{"useMaxWidth":false,"nodeSpacing":34,"rankSpacing":44,"curve":"basis"}}}%%
flowchart TD
S([00:00 mỗi ngày]) --> A["Một: hồ sơ tới ngày làm việc lại<br/>về Đang làm việc<br/>QT-23.4"]:::s
A --> B["Hai: hồ sơ Đang làm việc có ngày nghỉ việc<br/>trước hôm nay thành Đã nghỉ việc<br/>QT-43.1"]:::s
B --> C{"Ba, xét từng người vừa nghỉ:<br/>còn hồ sơ Đang làm việc<br/>ở công ty khác?<br/>QT-43.2, QT-43.4"}
C -->|Không| C1["Khóa tài khoản, đóng mọi phiên,<br/>email báo chủ tài khoản<br/>QT-43.2, QT-10"]:::s --> D
C -->|Có| C2["Giữ tài khoản, gỡ vai trò ở công ty vừa nghỉ,<br/>trừ vai trò bị chặn gỡ<br/>QT-43.2a"]:::s --> D
D["Nhắn Lark quản trị viên của công ty, kèm việc<br/>người đó đang đứng tên để chọn người thay<br/>QT-43.3"]:::s --> F{"Công ty mất quản trị viên<br/>hoặc Tổng giám đốc cuối cùng?<br/>QT-43.2c"}
F -->|Không| E1([Kết thúc]):::e
F -->|Có| F1["Báo ngay Tổng giám đốc. Không còn quản trị viên<br/>thì đi đường khôi phục<br/>QT-48"]:::t --> E2([Kết thúc]):::e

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

- Thứ tự cố định: làm việc lại trước, rồi chuyển nghỉ việc, rồi khóa và gỡ vai trò. Mỗi hồ sơ, mỗi người là một lần ghi trọn: hỏng giữa chừng thì phần đó không đổi gì, lần chạy sau làm lại. Hệ thống đánh dấu hồ sơ đã xét nên chạy lại không làm hai lần, không gửi tin hai lần. Lần hỏng vào báo cáo cuối tháng của Hoàn Long. QT-43.6 QT-43.6a

- Người đã nghỉ việc: là người mà mọi hồ sơ nối với tài khoản đều Đã nghỉ việc. Hồ sơ ở công ty đang ngừng hoạt động vẫn tính là Đang làm việc. Người chưa có hồ sơ nào không tính là đã nghỉ. QT-43.4

- Không bị chặn vì người cuối cùng: tự khóa tài khoản người đã nghỉ không bị chặn, vì người đó đã không còn đang hoạt động. Còn tự gỡ vai trò thì vẫn bị chặn nếu làm mất quản trị viên, Tổng giám đốc cuối hoặc kế toán trưởng đang đứng tên; vai trò đó giữ nguyên và quản trị viên nhận tin Lark. QT-11 QT-38 QT-43.2c

- Ai nhận tin: người nghỉ việc không nhận tin về chính mình. Không còn ai nhận thì chuyển cho Tổng giám đốc của công ty, rồi Tổng giám đốc Hoàn Long, rồi Tổng giám đốc còn lại. QT-46.7

- Hệ thống không tự mở khóa khi người đó làm việc lại; chỉ nhắn quản trị viên mở khóa và gán lại vai trò. QT-23.4a

- Hồ sơ người đã nghỉ trước ngày dùng Finny (01/01/2027): hồ sơ vào thẳng trạng thái Đã nghỉ việc, không thêm tài khoản người dùng, không chạy việc 00:00 của QT-43. Hồ sơ này có ngày làm việc lại thì tới ngày vẫn về Đang làm việc như QT-23.4 (4.8, bảng Kiểm thêm khi nghiệm thu, dòng 43). QT-43.8 (bổ sung ngày 2026-12-25 theo bản BA, TASK-1359)

##### Việc chạy lúc 02:00: xóa dữ liệu hết hạn lưu

- Nhật ký truy cập và đề nghị đổi tài khoản nhận lương: lưu tới hết năm tài chính chứa ngày của dòng, cộng 10 năm. Ví dụ dòng ghi ngày 15/03/2027, năm tài chính kết thúc 31/12/2027, thì được xóa từ 01/01/2038. QT-49

- Lượt đăng nhập lưu 2 năm từ lúc ghi; phiên đăng nhập lưu 1 năm từ lúc phiên kết thúc. Hồ sơ nhân viên và tài khoản không bao giờ tự xóa. Mỗi lần xóa ghi một dòng nhật ký nêu bảng, số dòng, khoảng thời gian. QT-49a

- Xóa nhật ký theo thứ tự: xóa các dòng cũ nhất liền một mạch, dừng ở dòng đầu tiên chưa hết hạn, và lưu số thứ tự, mã kiểm tra của dòng cuối cùng bị xóa để chuỗi còn lại vẫn kiểm tra được. QT-49b

- Xóa trắng dữ liệu cá nhân: sau khi nghỉ việc, CCCD, mã số thuế, số sổ BHXH và tài khoản nhận lương giữ tới hết năm tài chính chứa ngày nghỉ, cộng 10 năm, rồi xóa trắng; giữ mã nhân viên và họ tên. Số tài khoản trong các đề nghị cũ chỉ còn 4 số cuối. Hồ sơ đã có ngày làm việc lại thì không xóa trắng. QT-21b

- Hồ sơ người đã nghỉ trước ngày dùng Finny: hạn xóa trắng tính như QT-21b từ ngày nghỉ việc đã nhập. QT-43.8 d (bổ sung ngày 2026-12-25 theo bản BA, TASK-1359)

##### Việc chạy lúc 08:00: nhắc đề nghị đổi tài khoản nhận lương

- Nhắc lại mọi người duyệt hợp lệ vào 08:00 mỗi khi số ngày từ lúc gửi tròn bội số của "Số ngày nhắc lại" (nạp sẵn 5 ngày). Ví dụ gửi 09:00 ngày 11/01/2027 thì nhắc 16/01, 21/01/2027. Lỡ lịch hoặc công ty vừa hoạt động lại thì gửi một tin ở lần chạy kế tiếp, không gửi bù. Đề nghị không tự hết hạn. QT-44.7

##### Báo cáo cuối tháng

- Nội dung: mọi việc ở Bảng 3.3b, kể cả việc đã báo ngay. Số tài khoản nhận lương chỉ hiện 4 số cuối. QT-46.2

- Vào báo cáo của công ty nào: công ty giữ bản ghi; gán, gỡ vai trò thì công ty có lần gán, gỡ; việc trên tài khoản thì mọi công ty người đó đang giữ vai trò, không giữ vai trò nào thì Hoàn Long; việc của cả nhóm vào mọi công ty. Lập cho mọi tháng, kể cả tháng công ty ngừng hoạt động. Công ty chưa có Tổng giám đốc thì Tổng giám đốc Hoàn Long nhận và xác nhận đã xem. QT-46.3

- Tài khoản 90 ngày không đăng nhập: tài khoản đang hoạt động mà lần đăng nhập đúng gần nhất cách ngày lập báo cáo quá 90 ngày (chưa từng đăng nhập thì tính từ ngày tạo). Tài khoản Đã khóa không tính. QT-46.6

##### Chạy một lần: cài đặt ban đầu

- Lệnh cài đặt do đội phát triển chạy một lần: hai công ty Hoàn Long, Mindra; tám phòng ban; tám tài khoản và hồ sơ; vai trò theo BA-12. Mỗi bản ghi có một dòng nhật ký "Cài đặt", người làm là Hệ thống. QT-47.1 QT-47.2 QT-47.3 QT-47.4 QT-47.6

- Mật khẩu tạm đầu tiên gửi tới email của tám tài khoản, hạn 24 giờ. Quản trị viên chưa từng đăng nhập mà mật khẩu tạm hết hạn thì đội phát triển chạy lại bước gửi, không cần văn bản. QT-47.3

##### Chạy khi cần: lệnh khôi phục

- Khi nào: mọi quản trị viên của một công ty không đăng nhập được, hoặc văn bản ghi người đó quên mật khẩu, vắng mặt dài. Đây cũng là lối duy nhất gán vai trò Tổng giám đốc sau cài đặt và mở khóa tài khoản bị khóa khẩn (QT-10a e). Không ai sửa tay trong cơ sở dữ liệu. QT-48

- Văn bản giấy do Tổng giám đốc Hoàn Long ký (Hoàn Long không còn Tổng giám đốc đang hoạt động thì Tổng giám đốc đang hoạt động của pháp nhân khác có mã nhỏ nhất ký; người ký không được là người được giao), ghi số, ngày, việc, lý do, người được giao. Một trong năm việc: cấp lại mật khẩu tạm cho quản trị viên; đổi email của Tổng giám đốc, kế toán trưởng, kế toán; mở khóa quản trị viên, kể cả tài khoản bị khóa khẩn; giao quyền quản trị; gán vai trò Tổng giám đốc. QT-48a

- Người chạy lệnh nhập họ tên mình, họ tên người ký, số và ngày văn bản; người chạy lệnh và người ký không được là người được giao (lệnh so họ tên); số văn bản đã dùng thì lệnh dừng, lệnh dừng vì lỗi không tính là đã dùng số. Có hiệu lực ngay, ghi nhật ký, báo ngay mọi Tổng giám đốc. QT-48b

### Luôn đúng ở mọi use case

- Không xóa: tài khoản, công ty không bao giờ xóa, chỉ khóa hoặc ngừng hoạt động. QT-09 QT-16

- Nhật ký: mọi thay đổi, do người hay do hệ thống, đều có một dòng: ai, lúc nào, bản ghi nào, trước và sau. Không ai sửa, xóa. Mỗi lần bị từ chối vì thiếu quyền hoặc khóa cứng cũng có một dòng "Bị từ chối". QT-34

- Báo ngay qua Lark và email cho các việc ở Bảng 3.3a, không ai tắt được. Một lần bấm Lưu là một việc, một tin. QT-46.1

- Email bảo mật luôn gửi chủ tài khoản khi tài khoản của họ bị đụng tới (Bảng 3.3d); tin Lark khác theo Bảng 3.3c. QT-46.5

- Không gửi tin cho chính người bị nói tới trong tin. QT-46.7

- Che dữ liệu cá nhân: CCCD, mã số thuế, số sổ BHXH, số tài khoản nhận lương chỉ hiện 4 số cuối ở mọi màn hình, kể cả nhật ký. QT-21a

- Hỏi lại mật khẩu trước các việc nhạy cảm; sai thì không lưu và bị đếm như đăng nhập sai. QT-03b

- Kiểm lại lúc ghi: các kiểm tra người cuối cùng, cặp vai trò cấm, Được kiêm nhiệm, người giữ quỹ, kế toán trưởng chạy lại đúng lúc lưu, để hai người bấm cùng lúc không lọt. QT-11a

- Đổi công ty ở tab khác thì biểu mẫu ở tab cũ không lưu được. QT-08

- Thủ quỹ không bắt buộc: công ty có đánh dấu Được kiêm nhiệm mà không ai giữ vai trò Thủ quỹ thì kế toán hoặc kế toán trưởng giữ quỹ luôn, hệ thống không báo, không nhắc. Công ty không đánh dấu thì phải có thủ quỹ trước khi lập phiếu thu, chi tiền mặt (Release 1). QT-37.1

- Khóa cứng (Bảng 3.1a): không ai bật, tắt được, kể cả quản trị viên. QT-31

Để sẵn cho Release 1, chưa làm ở Release 0

- Duyệt phiếu đề nghị: trưởng phòng duyệt, không ai duyệt phiếu của mình. QT-26.1 QT-26.1a QT-26.1b QT-26.1c QT-26.1d QT-26.1e

- Quản trị viên được lập phiếu của mình và duyệt phiếu phòng mình. QT-31.5a

- Chứng từ chi đã trình giữ số tài khoản lương lúc trình. QT-44.10

## Luôn đúng ở mọi use case

- Mọi thay đổi đều ghi nhật ký: ai, lúc nào, trước và sau. Không ai sửa, xóa nhật ký. (QT-34)
- Báo ngay qua Lark và email cho việc nhạy cảm, không ai tắt được; mọi việc khác vào báo cáo cuối tháng. (QT-46.1 QT-46.2 QT-46.3 QT-46.6)
- Email bảo mật luôn gửi chủ tài khoản khi tài khoản của họ bị đụng tới. (QT-46.5)
- Không gửi tin cho chính người bị nói tới trong tin; thiếu người nhận thì chuyển lên Tổng giám đốc. (QT-46.7)
- Thời hạn lưu: nhật ký và đề nghị đổi tài khoản lương 10 năm; lượt đăng nhập 2 năm; phiên 1 năm. Hết hạn hệ thống tự xóa lúc 02:00. (QT-49 QT-49a QT-49b)
- Dữ liệu cài sẵn khi đưa vào dùng: hai công ty, tám phòng ban, tám tài khoản, vai trò như bảng ở BA-12. (QT-47.1 QT-47.2 QT-47.3 QT-47.4 QT-47.6)

## Để release sau

- Duyệt phiếu đề nghị: trưởng phòng duyệt, không ai duyệt phiếu của mình. (QT-26.1a QT-26.1b QT-26.1c QT-26.1d QT-26.1e)
- Quản trị viên được lập phiếu của mình và duyệt phiếu phòng mình. (QT-31.5a)
- Chứng từ chi đã trình giữ số tài khoản lương lúc trình. (QT-44.10)
