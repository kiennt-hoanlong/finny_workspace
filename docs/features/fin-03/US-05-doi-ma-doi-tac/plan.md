# Plan: Đổi mã đối tác qua hai bước duyệt

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hợp đồng đổi mã (`78c326f`): kiểu dùng chung cho hai bước và lý do bỏ qua, việc người xem làm được, danh sách công ty cần nhắc MISA, lần từ chối do gộp; lệnh duyệt và từ chối kèm vai trò của bước; lớp dữ liệu của frontend và dữ liệu giả cho sáu trạng thái của một yêu cầu | R10 | `packages/shared/src/partner-code-change.ts`, `finny_fe/src/features/partner/*` |
| 2 | Máy chủ (`d14fcce`, PR #25): bảy route gửi, xem yêu cầu đang chờ của đối tác, xem trước các bước, xem, duyệt, từ chối, rút; các bước suy ra từ vai trò của người gửi lúc gửi, các quyết định và người đang giữ vai trò; bước Tổng giám đốc chuyển về Hoàn Long rồi công ty còn lại; mã cũ giữ cho đối tác và vẫn tìm ra; mọi lệnh chạy `serializable` | H01 đến H04, E01, E05, E07, E08, E11, R01, R05 đến R12 | `finny_be/src/modules/partners/partner-code-changes.controller.ts`, `partner-code-changes.service.ts`, `partner-code-change.rules.ts`, `partner-code-change.view.ts`, `partner-codes.ts`, `partners.service.ts`, `dto/create-partner-code-change.dto.ts`, migration mới |
| 3 | Tin tới lượt qua email, nhắc lúc 08:00 mỗi 5 ngày, chuyển bước Kế toán trưởng sau hai lần nhắc, mục chờ tôi duyệt (`f1f3859`, PR #28) | H05, H08, E02 đến E04, E08 | `partner-code-change-reminders.service.ts`, `partner-code-change-notices.service.ts`, `finny_be/src/modules/notifications/*`, `finny_be/src/common/jobs/*` |
| 4 | Thông báo kiểm soát khi mã có hiệu lực (`57d5fca`, PR #28) | H06 | `partner-control-notices.service.ts` |
| 5 | Nhật ký gửi, duyệt, từ chối, rút và lần đổi mã (`b48b174`, PR #28) | H07 | `partner-audit.service.ts`, `partner-code-changes.service.ts` |
| 6 | Kiểm ô quyền: gửi cần ô Sửa, mở và quyết theo vai trò (`4de09f5`, PR #28) | R13 | `partner-code-changes.controller.ts` |
| 7 | Yêu cầu đang chờ tự bị từ chối khi đối tác bị gộp (`42c193c`) hoặc bị xóa (`770c739`), người gửi nhận tin | E09, E10 | `partner-merge-suggestions.service.ts`, `partners.service.ts` |
| 8 | Màn hình theo Figma 383:23986 (P0-T15, đã làm nhưng chưa push nên chưa vào `develop`): hộp thoại Đổi mã ở trang chi tiết, dòng báo yêu cầu đang chờ, trang yêu cầu với hai bước, duyệt, từ chối, rút | H09, H10, R14 | `finny_fe/src/features/partner/*`, `finny_fe/src/pages/*`, file locale |
| 9 | Tìm theo mã cũ không phân biệt dấu (`f52ca65`, PR #39): ra đối tác, kèm `searchMatches` loại mã cũ. Frontend mới đọc trường này, chưa hiện dòng | H11 (phần máy chủ) | `partner-search.service.ts`, `finny_fe/src/features/partner/schemas.ts` |
| 10 | Nhắc MISA, báo bước tự chuyển, bỏ qua người gửi bị khóa (`2e0243a`, PR #40): tin nhắc đổi mã bên MISA, người nhận theo FIN-04 QT-44; bảng `partner_code_change_turns` ghi lượt đã báo; việc chạy 5 phút một lần (`9d882fe`, Q40) thấy bước tự chuyển thì báo người nhận mới và ghi nhật ký; tin bị từ chối và tin nhắc MISA bỏ qua người gửi đã bị khóa | H12, H13, E06, E13, E15, E16, R15, R16 | `partner-misa-reminders.service.ts`, `partner-code-change-reminders.service.ts`, `partner-code-change-notices.service.ts`, `partner-code-change.rules.ts`, `finny_be/src/modules/notifications/*`, migration mới |

## Quyết định kỹ thuật

- **Các bước không lưu mà suy ra mỗi lần đọc**, từ vai trò của người gửi lúc gửi, các quyết định đã có và người đang giữ vai trò (`d14fcce`).
- **Lượt đã báo thì lưu ở `partner_code_change_turns` (`2e0243a`)**: việc nhắc lúc 08:00, và từ `9d882fe` việc `partner-code-change-step-moves` chạy 5 phút một lần (Q40), so bước đang chờ với lượt báo gần nhất. Khác nhau thì báo người nhận mới và ghi nhật ký, nên tin và dòng nhật ký của lần tự chuyển trễ tối đa 5 phút. Việc 5 phút chỉ báo và ghi nhật ký, không nhắc. Người giữ vai trò hoạt động lại thì bước quay về và cũng được báo; bước đã chuyển sau hai lần nhắc thì lưu `chiefAccountantPassedAt`, không quay về. Unique index trên số thứ tự lượt giữ cho hai lần chạy cùng lúc không báo hai lần.
- **Lệnh duyệt và từ chối gửi kèm vai trò của bước người duyệt đang thấy**: trang mở từ trước nhận `PARTNER_CODE_CHANGE_DECIDED` thay vì quyết nhầm bước sau (`78c326f`).
- **Mọi lần đổi mã đều qua duyệt (Q1, mục đã chốt ngày 04/12)**; yêu cầu thuộc công ty đang làm việc của người gửi, chốt lúc gửi (Q3).
- **Không yêu cầu nào tự qua (Q16, nay là QT-24.3 e)**: người gửi là Tổng giám đốc và công ty không còn Kế toán trưởng nào khác thì bước Tổng giám đốc chuyển cho Tổng giám đốc Hoàn Long, hoặc công ty còn lại nếu người gửi là Tổng giám đốc Hoàn Long.
- **Ai quyết bước Tổng giám đốc nằm ở một chỗ, `findCeoTurn` (TASK-1298)**: đi qua các công ty theo thứ tự (công ty của yêu cầu, Hoàn Long, công ty còn lại) tìm người chưa dính tới yêu cầu; không có thì đi lại để tìm người đã duyệt bước Kế toán trưởng, cuối cùng mới tới người gửi (4g, QT-24.2 d, QT-24.3 e). Nút "Duyệt", quyền duyệt, tin tới lượt, lời nhắc và mục "Đề nghị chờ tôi duyệt" đều đọc từ đây. Không công ty nào còn Tổng giám đốc thì bước chờ ở công ty của yêu cầu, không ai quyết được.
- **Dấu cho báo cáo ngoại lệ (QT-32 e, TASK-1298)**: dòng `APPROVE` có `approvedOwnRequest` khi người duyệt là người gửi, `approvedBothSteps` khi người đó đã duyệt bước trước. Không thêm cột, FIN-21 đọc từ nhật ký.
- **Bước Tổng giám đốc tránh người đã duyệt bước Kế toán trưởng** (QT-24.2 d): Tổng giám đốc duy nhất của công ty đã duyệt bước đầu thì bước sau sang Tổng giám đốc Hoàn Long hoặc công ty còn lại. Đặc tả v0.4.0 đã nói rõ đúng như vậy, trừ khi không còn ai khác (4g).
- **Ô quyền (Q21)**: gửi cần ô Sửa; mở yêu cầu, duyệt, từ chối, rút và mục chờ tôi duyệt không cần ô, vai trò của bước là đủ.
- **Nhắc (Q22)**: mỗi "Số ngày nhắc lại" của công ty của yêu cầu (FIN-02, mặc định 5), tính theo ngày lịch giờ Việt Nam; sau hai lần nhắc, bước Kế toán trưởng chuyển sang Tổng giám đốc; vẫn nhắc Tổng giám đốc; tin qua email, đường dẫn cần `WEB_APP_URL`.
- **Tổng giám đốc gửi thì bước Kế toán trưởng cũng chuyển sau hai lần nhắc** (QT-24.3 e, TASK-1298): bước Tổng giám đốc khi đó không bỏ qua nữa mà sang Tổng giám đốc khác. Trước đó (`f1f3859`) bước này được nhắc tiếp vì đặc tả cũ chưa nói. Công ty ngừng hoạt động thì không nhắc; việc nhắc lỡ nhiều ngày chỉ gửi một lời nhắc (`f1f3859`).
- **Mã cũ thuộc đối tác (QT-01)**: tìm theo mã cũ vẫn ra đối tác; không đối tác nào khác lấy được, kể cả khi thêm mới; lần duyệt cuối kiểm lại mã mới còn trống (`d14fcce`).
- **Thông báo kiểm soát gửi mọi Tổng giám đốc đang hoạt động, mỗi người một tin, kể cả người duyệt, chỉ khi mã có hiệu lực (Q24)**.
- **Tin nhắc đổi mã bên MISA (QT-25 d, e)**: gửi người gửi và Kế toán trưởng của từng công ty cần nhắc, chọn theo FIN-04 QT-44; mỗi người một tin, không nhắc lại. Người gửi đã bị khóa không nhận tin nào, kể cả tin bị từ chối (QT-24.1 e).
- **Nhật ký (Q25)**: duyệt ghi `APPROVE`, từ chối và rút ghi `UPDATE`; lần chuyển bước, sau hai lần nhắc hay vì người giữ vai trò thay đổi, ghi với nguồn là việc theo lịch.
- **Báo cáo ngoại lệ hằng tháng thuộc FIN-21**: lần chuyển bước chỉ ghi nhật ký để báo cáo đọc (mục A của plan FIN-03).
- **Người mới tới lượt ở đúng công ty đang chờ không có tin riêng (TASK-1298)**: lượt đã báo lưu theo bước và công ty, nên khi người duyệt thay đổi mà bước vẫn ở công ty đó (Tổng giám đốc thứ hai bị khóa, còn lại người gửi; hay người mới được giao vai trò) thì người đó thấy yêu cầu ở mục "Đề nghị chờ tôi duyệt" và nhận lời nhắc kế tiếp. QT-24.4 c chỉ nêu tin lúc gửi, lúc bước trước xong và lúc chuyển bước (câu hỏi 7 của US-05).
- **Người giữ vai trò phải đang hoạt động theo FIN-01 QT-10 b, c (TASK-1298)**: tài khoản không bị khóa và chưa nghỉ việc ở mọi nơi. Người đã nghỉ mà việc 00:00 chưa khóa xong tài khoản thì không được tính, vì người đó chỉ còn vào được "Hồ sơ của tôi"; bước chuyển đi ngay, không chờ tài khoản bị khóa.
- **Công ty ngừng hoạt động không nhận bước Tổng giám đốc**: người làm việc ở công ty đó chỉ xem được, `AccessGuard` chặn mọi lệnh ghi của họ (FIN-01 QT-16.2 a), nên giao bước cho họ thì yêu cầu không ai quyết được.

## Để lại cho story sau

- Màn hình P0-T15 vào `develop`; sau đó chạy tay H09, H10, E14, R14 trên dev (TASK-1129).
- Dòng "... là mã cũ của đối tác này" ở kết quả tìm của danh bạ (QT-25 b, H11): máy chủ đã trả `searchMatches`, danh bạ chưa hiện. Việc này làm cùng danh sách đối tác (P0-T25 phần 2).
- Mã có dấu cách hoặc dấu tiếng Việt bị máy chủ từ chối, trong khi QT-02 a chỉ kiểm không trùng và độ dài: chờ BA trả lời Q34.
- Lấy lại mã của đối tác đã gộp vào nó (UC 4.10 bước 3a, Q19).
- Test thêm ngày 2026-12-11 (`364d919`): tin báo người gửi khi Kế toán trưởng hay Tổng giám đốc từ chối (4a, 5a); mã của đối tác đã xóa, mã dài quá 30 ký tự và mã của đối tác đã gộp ở lệnh đổi mã (R02, R03).
- Tin Lark khi nối FIN-04; sổ chi tiết in theo mã tại thời điểm ghi (FIN-13).
