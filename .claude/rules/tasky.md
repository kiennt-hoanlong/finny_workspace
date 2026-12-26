# Tasky (task của team)

Tasky là nơi chốt trạng thái công việc của team. Kết nối qua MCP server `tasky` (công cụ `mcp__tasky__*`). Lỗi khi gọi Tasky không chặn công việc: báo lại rồi làm tiếp.

## Một story bằng một task

- Một story ứng với đúng một task Tasky, cỡ một ngày làm của dev, gồm cả backend và frontend. Không chia story nhỏ hơn task.
- Story ghi mã task ở trường `tasky` (ví dụ `TASK-1131`); bảng index của group có cột Tasky.
- Trước khi tạo task: tìm trong sprint đang chạy (`list_tasks` theo sprint) theo mã `FIN-xx P0-Txx` hoặc tên. Có rồi thì nối, không tạo trùng.

## Lệnh nào ở bước nào

| Phase | Việc trên Tasky |
| --- | --- |
| 01 Spec | Tìm task của story; chưa có thì `create_task`. Ghi mã vào story và index |
| 03 Work | Bắt đầu làm: `update_task` sang In Progress (`status: 2`, `sub_status: "WIP"`) |
| 05 Release | Story DONE **và code đã merge vào `develop`**: `update_task` sang In review (`status: 6`), rồi dọn mô tả và comment (mục bên dưới). Chưa merge: giữ In Progress, nói rõ trong report. Có TC FAIL: giữ In Progress, `add_comment` nêu case FAIL và triệu chứng |

- **In review chỉ khi đã merge vào `develop`.** Kiểm bằng git, không dựa vào lời kể: `git fetch origin develop` rồi `git merge-base --is-ancestor <commit cuối của story> origin/develop`. QC chỉ test được thứ đã lên dev.
- Story DONE nhưng chưa merge thì task ở lại In Progress. Chuyển sang In review khi user báo đã merge, hoặc ở đầu `/spec` và `/work` của story sau: kiểm lại các story DONE còn task In Progress.
- **Task đang làm thì không để cờ blocked.** Khi chuyển task sang In Progress hoặc In review mà task còn `is_blocked: true`, gửi `update_task` với `is_blocked: false`: việc đã làm được thì không còn bị chặn.
- **Không bao giờ chuyển task sang Done** (`status: 4`). Việc đó của reviewer.
- Tasky chỉ cho đi từng bước: To Do → In Progress → In review. `update_task` nhận id số (`id`), không nhận mã `TASK-n`.

## Dọn mô tả và comment sau khi merge

Sau khi code của task đã merge vào `develop` (kiểm bằng git như trên), đọc lại mô tả và toàn bộ comment của task đó trên Tasky, để QC không hiểu lầm:

- **Mô tả:** đối chiếu với code đã merge, story và file TC. Chỗ nào không còn đúng thì sửa cho khớp: mục "Chưa làm" đã làm xong, mục "Đang hỏi BA" đã có trả lời, phạm vi hoặc dòng **Xong khi:** đã đổi theo đặc tả mới.
- **Comment:** comment nào lỗi thời (nêu case FAIL đã sửa, câu hỏi đã có trả lời, cách làm đã bỏ) thì xóa. Comment còn đúng thì giữ nguyên.
- Chỉ xóa comment do tài khoản dev viết (người giữ token). Comment của người khác không xóa: nếu nội dung đã cũ thì `add_comment` trả lời, nêu tình trạng hiện tại.
- Không đổi trạng thái, người nhận, reviewer hay hạn của task trong bước này.
- Trong report ghi rõ đã sửa gì ở mô tả và đã xóa comment nào (tóm tắt nội dung từng comment đã xóa).

## Báo QC khi có issue hỏi BA

Mỗi khi tạo issue hỏi BA cho một task (xem `ba-questions.md`), comment vào chính task đó để QC biết phần nào đang chờ BA. Áp dụng cho mọi loại task.

- `add_comment` mở đầu bằng `@lyth` (chị Trương Hương Ly, QC), gồm: câu hỏi tóm tắt một hai câu và link issue. Mỗi issue mới một comment, viết ngay sau khi tạo issue.
- Có nhiều issue đã tạo mà chưa báo thì viết một comment gộp: mỗi issue một dòng gồm số, câu hỏi tóm tắt, link và tình trạng (BA đã trả lời gì, hoặc chưa trả lời).
- Văn phong trang trọng, viết cho QC đọc, không dùng tên hàm hay tên bảng.
- Không đổi trạng thái, mô tả, người nhận, reviewer hay hạn của task trong bước này.
- Trong report ghi đã comment cho issue nào.

## Giá trị mặc định khi tạo task

| Trường | Giá trị |
| --- | --- |
| `project` | `7` (FINY) |
| `department` | `1` (Mindra Product) |
| `sprint` | sprint đang `active` (`list_sprints` với `state: "active"`) |
| `assignee` | `17` (Nguyễn Phương Anh) |
| `reviewer` | `4` (Trung Kiên) |
| `label` | `6` (dev) |
| `due_date` | hỏi user nếu chưa nói |

Reporter không đặt được: Tasky ghi người giữ token (Nguyễn Phương Anh).

Tên task: `[Tính năng] <việc người dùng làm được> · FIN-xx P0-Txx, <use case hoặc phần kỹ thuật>`. Mô tả: một đoạn nói task làm gì, vài gạch đầu dòng phạm vi, dòng **Xong khi:** nêu kết quả kiểm được. Viết cho QC và quản lý đọc, không dùng tên hàm hay tên bảng.
