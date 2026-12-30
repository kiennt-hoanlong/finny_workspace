# Plan: Gộp đối tác trùng qua đề xuất gộp

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hợp đồng đề xuất gộp (`16d2b9d`): kiểu dùng chung của đề xuất, hai phía của trang so sánh và lần quyết; năm mã lỗi gộp; tham số `isMerged` của danh sách đối tác cho ô chọn đối tác thứ hai; lớp dữ liệu của frontend và dữ liệu giả theo design 4.9 | E07, E09 | `packages/shared/src/partner-merge-suggestion.ts`, `api-error.ts`, `finny_be/src/modules/partners/partners.service.ts`, `finny_fe/src/features/partner/*` |
| 2 | Máy chủ đề xuất gộp (`42c193c`, PR #23): bảng `partner_merge_suggestions` với unique index cho cặp đang chờ; năm route `/partner-merge-suggestions`; dấu hiệu QT-21 của một cặp; xác nhận trong một giao dịch `serializable` theo QT-13.1 đến QT-13.6 và QT-14 e; từ chối ghi nhớ cặp; chỉ Kế toán, Kế toán trưởng ở công ty đang làm việc được quyết. Bỏ API gộp theo nhóm mã số thuế của PR #12 | H01, H02, H04, H05, H10, E01, E02, E04, E11, R01 đến R06, R08 đến R10 | `finny_be/src/modules/partners/partner-merge*.ts`, `partner-match.rules.ts`, `dto/*merge*`, `finny_be/prisma/schema.prisma`, migration mới |
| 3 | Rà trùng (`24cb825`, PR #28): lần rà lúc 01:00 qua bảng `scheduled_jobs`, có chạy bù lần bị lỡ, và lần rà ngay trong lệnh sửa đối tác; "Không phải, thêm đối tác mới" của kế toán ghi nhớ cặp, của người khác tạo đề xuất chờ; hai cá nhân khác số giấy tờ cần nội dung xác minh | H08, H09, E05, E10 | `partner-duplicate-scan.service.ts`, `partner-duplicates.ts`, `partner-duplicate-pairs.ts`, `finny_be/src/common/jobs/*` |
| 4 | Thông báo kiểm soát cho mọi Tổng giám đốc khi gộp, tài khoản chuyển sang ghi ngân hàng và 4 số cuối (`57d5fca`, PR #28) | H06 | `partner-control-notices.service.ts`, `finny_be/src/modules/notifications/*` |
| 5 | Nhật ký mọi thao tác, các dòng của một lần gộp cùng một mã lần thao tác (`b48b174`, PR #28) | H07, E12 | `partner-audit.service.ts`, `partner-merge-suggestions.service.ts` |
| 6 | Chép thiết lập theo pháp nhân và số giấy tờ khác sang đối tác giữ lại (`5780a81`, PR #28) | H03 | `partner-merge-suggestions.service.ts`, `partner-merge.rules.ts`, `partner-company-settings.service.ts` |
| 7 | Kiểm ô quyền FIN-03 trên mọi route (`4de09f5`, PR #28) | R07 | `partner-merge-suggestions.controller.ts` |
| 8 | Màn hình theo Figma 383:23970 (P0-T10, PR #37, merge `1382e83`): mục đề xuất gộp và danh sách, trang so sánh, xác nhận hoặc từ chối, hộp thoại "Đề xuất gộp" ở trang chi tiết | H11, E03, E06, R11, R12 | `finny_fe/src/features/partner/components/partner-merge-*`, `finny_fe/src/pages/partner-merge-*`, file locale |
| 9 | Tìm theo mã đã gộp, không phân biệt dấu (`f52ca65`, PR #39): ra đối tác giữ lại, kèm `searchMatches` loại mã đã gộp; danh bạ hiện dòng "... đã gộp vào đối tác này" (`8497eb32`) | E08 | `partner-search.service.ts`, `finny_fe/src/features/partner/components/partner-search-matches.tsx` |
| 10 | Nhắc gộp bên MISA và dấu lệch danh tính (`2e0243a`, PR #40): tin nhắc MISA kèm đường dẫn tới đề xuất, người nhận theo FIN-04 QT-44; thông báo kiểm soát có dấu lệch danh tính; tin đổi mã bị từ chối bỏ qua người gửi đã bị khóa | H12, E13 đến E16 | `partner-misa-reminders.service.ts`, `partner-control-notices.service.ts`, `partner-code-change-notices.service.ts`, `finny_be/src/modules/notifications/*` |
| 11 | Tài khoản ở "Ngân hàng nước ngoài" (`e350884`, PR #40): gộp chuyển cả tên ngân hàng gõ tay; thông báo kiểm soát ghi tên đó | H13, H14 | `partner-merge-suggestions.service.ts`, `partner-merge.rules.ts`, `partner-control-notices.service.ts` |
| 12 | Test bổ sung (`b85285b`): dòng nhật ký của lần từ chối gộp; trang so sánh che số của cá nhân | E12, H15 | `finny_be/test/partner-merge-suggestions.e2e-spec.ts`, `partner-masking.e2e-spec.ts` |
| 13 | Theo đặc tả v0.4.0 (TASK-1298): máy chủ so mã xác nhận không phân biệt hoa thường; dòng nhắc bút toán đã ghi sổ, câu 1d, hai câu của danh sách trống; bấm lại "Thêm đề xuất" sau khi mất trả lời; người rời trang khi đang gộp vẫn nghe kết quả; lỗi hiện ngay, gộp xong mà mất trả lời thì vẫn ra kết quả | R04, R11, R14, H11, E06, E17 đến E20 | `partner-merge.rules.ts`, `finny_fe/src/features/partner/format.ts` (`formatPartnerMergeOutcome`, `getPartnerMergeErrorText`), `use-partner-merge-suggest-creation.ts`, `use-partner-merge-decision.ts`, `partner.json` của mọi ngôn ngữ |
| 14 | Sổ và báo cáo sau khi gộp (QT-13.4 b, QT-13.5; phép quy đổi của TASK-1305, ca nghiệm thu phía FIN-03 ở TASK-1300) | E21, E22 | `finny_be/src/modules/journal/partner-merge-scope.service.ts`, `partner-merge-scope.rules.ts` |

## Quyết định kỹ thuật

- **Gộp từng cặp qua đề xuất, bỏ cách gộp theo nhóm mã số thuế** của PR #12, vì UC 4.9 được làm lại ngày 10/12 theo từng cặp (`42c193c`).
- **Mỗi cặp chỉ có một đề xuất chờ nhờ unique index**, cặp không tính thứ tự. Hai người đề xuất cùng lúc thì người bị index từ chối nhận đề xuất của người kia (comment ở `PartnerMergeSuggestionsService.suggest`).
- **Xác nhận chạy trong một giao dịch `serializable`**: kiểm, chuyển và đánh dấu Đã gộp cùng một lần, nên lỗi giữa chừng không để lại gì (4a) và hai lần xác nhận cùng lúc chỉ một lần qua (`42c193c`). **Từ chối là một lệnh ghi có điều kiện**, để không chen được lần xác nhận (comment ở `reject`).
- **Thứ tự các lý do không gộp theo thứ tự màn hình hiện**: đối tác đã gộp, khác Công ty trong nhóm (2c), thiếu nội dung xác minh (3b), rồi mã gõ sai (3c) (comment ở `findMergeRefusal`).
- **Cặp đã ghi nhớ là đề xuất Từ chối có người quyết**; đề xuất tự bị từ chối vì đối tác đã gộp nơi khác không tính (comment `REMEMBERED` ở `partner-duplicate-scan.service.ts`).
- **"Không phải, thêm đối tác mới"**: kế toán chọn thì cặp thành Từ chối và được ghi nhớ, người khác chọn thì thành đề xuất chờ; rà sau khi sửa chạy ngay trong lệnh sửa, rà hằng đêm dùng bảng `scheduled_jobs` (Q20).
- **Đối tác giữ lại chỉ lấy nhóm đang dùng**, vì nhóm ngừng dùng không nhận đối tác mới; **số giấy tờ chỉ điền khi đối tác giữ lại là cá nhân**, theo trường 16 của Bảng 4.2 (comment ở `partner-merge.rules.ts`).
- **Số giấy tờ khác của đối tác bị gộp lưu ở `otherIdentityNos` (Q29)**: dùng khi rà trùng, che như số giấy tờ; ô tìm kiếm không tìm theo số giấy tờ.
- **Công nợ và chứng từ chưa ghi sổ ở trang so sánh đọc từ FIN-13 (QT-11.1 c, QT-13.4)**: cùng cách tính với hộp "Ngừng dùng", phải thu và phải trả ghi riêng, không bù trừ (TASK-1300; US-06). Không còn gì thì ghi "Không có". Lời nhắc MISA nêu công ty đang làm việc như QT-13.7 c cho trường hợp chưa công ty nào có chứng từ.
- **Sổ theo kỳ quy đổi ở FIN-13, FIN-03 không quy đổi lần nào nữa (QT-13.4 b, TASK-1300)**: `PartnerMergeScopeService` đọc lịch sử khóa kỳ và các đề xuất Đã gộp (`decidedAt`, `keptPartnerId`), nên mọi lần gộp phải ghi đề xuất trong cùng giao dịch với `mergedIntoId`. Số FIN-03 tự hiện là công nợ hiện tại (hộp "Ngừng dùng", trang so sánh), không theo kỳ, nên luôn tính cho đối tác giữ lại.
- **Tin qua email cho tới khi nối Lark; thông báo kiểm soát gửi mọi Tổng giám đốc đang hoạt động, mỗi người một tin, kể cả người làm (Q24)**. Tin ghi trong giao dịch của lần gộp và gửi sau khi lưu (`57d5fca`).
- **Tin nhắc gộp bên MISA chọn người nhận theo FIN-04 QT-44**: mọi Kế toán trưởng đang hoạt động của từng công ty cần nhắc. Không còn ai thì Tổng giám đốc công ty đó, rồi Tổng giám đốc công ty gốc. Mỗi người một tin, không nhắc lại (comment ở `PartnerMisaRemindersService`).
- **Dấu lệch danh tính chỉ kèm đường dẫn tới đề xuất**: tiêu đề có "[LỆCH DANH TÍNH]", dòng đầu ghi "Có nội dung xác minh"; tin không chép nội dung xác minh (QT-13.7 b).
- **Tin báo yêu cầu đổi mã tự bị từ chối không gửi người gửi đã bị khóa** (QT-24.1 e).
- **Nhật ký ghi cả lần từ chối gộp, không ghi lúc tạo đề xuất, chỉ ghi trường đổi (Q25)**.
- **Trang so sánh che số của đối tác cá nhân (Q26)**.
- **Báo cáo ngoại lệ hằng tháng thuộc FIN-21**: FIN-03 chỉ ghi nhật ký để báo cáo đọc (mục A của plan FIN-03).
- **Câu 1d hiện cả với chính người đã đề xuất (TASK-1298)**: đề xuất lại một cặp mình đã đề xuất là một lần bấm mới, đặc tả nói rõ câu cho trường hợp này. Chỉ lần bấm lại trong cùng hộp, sau khi lần trước mất trả lời hoặc gặp lỗi hệ thống (5xx), mới được coi là cùng một lần theo FIN-01 mục 6 dòng 7. Hộp nhớ lần bấm đầu của từng đối tác thứ hai. Đề xuất phải do chính người đó tạo, không sớm hơn lần bấm đầu quá 60 giây: đồng hồ của máy người dùng có thể nhanh hơn đồng hồ máy chủ.
- **Lỗi hiện ngay, không chờ đọc lại dữ liệu (TASK-1298)**: đọc lại có thể lâu hoặc hỏng, nên lúc đầu màn hình chỉ nói điều đã chắc. Lỗi hệ thống thì hiện câu chung kèm mã tra cứu. Máy chủ báo sai mã (3c) hay thiếu nội dung xác minh (3b), là hai điều thẻ "Xác nhận" đã kiểm trước khi gửi, thì cặp đó đã đổi từ khi trang đọc: hiện "Dữ liệu đã được người khác thay đổi. Hãy tải lại trang". Đọc lại xong mới đổi sang câu riêng: "Gộp không thành công, dữ liệu chưa thay đổi. Hãy thử lại" khi đề xuất vẫn chờ (4a), mã mới cần gõ (3c), ô "Nội dung xác minh" (3b). Chỉ tính lần đọc từ lúc lệnh hỏng trở đi.
- **Đọc lại thấy chính mình đã gộp thì coi như gộp xong (TASK-1298, FIN-01 mục 6 dòng 7)**: trang hiện kết quả kèm lời nhắc MISA, câu lỗi mất. Người khác đã gộp thì chỉ hiện kết quả: lời nhắc trên màn hình dành cho người gộp.

## Để lại cho story sau

- Chạy tay trên dev (TASK-1129) các case màn hình H11, E03, E06, R11, R12.
- Test thêm ngày 2026-12-11 (`364d919`): thêm đối tác mang mã của đối tác đã gộp (R13); thông báo kiểm soát có tài khoản ở ngân hàng nước ngoài (H14); lỗi giữa chừng lúc gộp ở máy chủ (R11).
- Hợp đồng, đơn hàng, liên kết với hệ thống ngoài (QT-20): Finny chưa có.
- Chuyển tệp đính kèm của đối tác bị gộp (4.9 bước 4, QT-13.3 a): đối tác chưa có phần Tệp đính kèm. Khi có thì làm trong `confirm` của `partner-merge-suggestions.service.ts`, cùng giao dịch với lần gộp.
- Danh sách đề xuất gộp (4.1 bước 7): ô tìm theo mã hoặc tên của một trong hai đối tác, mới nhất ở trên khi lọc trạng thái khác Chờ xác nhận, tên trạng thái "Đã xác nhận" thay "Đã gộp".
- Phần Lịch sử gộp ở trang chi tiết (4.3 bước 6) và việc mở phần đó sau khi gộp (4.9 bước 7). Bản ghi đã có: đề xuất Đã gộp giữ `decidedAt`, `keptPartnerId`, số chứng từ đã chuyển và bản chụp dữ liệu.
- Lấy lại mã của đối tác đã gộp vào nó qua yêu cầu đổi mã (Q19).
- Tài khoản ngân hàng của đối tác đã gộp vẫn hiện Đang dùng trên trang của nó (Q17, đang để nguyên).
