# Plan: Xác nhận thay đổi nhạy cảm, đối chiếu với đặc tả mới và sửa chỗ lệch

Căn cứ: `finny-tai-lieu-ba/docs/r0-fin-21/09-xac-nhan-thay-doi-nhay-cam.md@9fdb4da`, `quy-tac.md@9fdb4da` (ba mục về yêu cầu xác nhận), issue #96 dòng 13. Bảng đối chiếu 132 dòng nằm ở [TC-11](TC-11-xac-nhan-thay-doi-nhay-cam.md). Code rà trên `develop` bản `3b1310e7`.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Tra khung của màn Xác nhận và hộp gửi ở page FIN-21 của tệp Figma `7PUbmoUj7hNky7AcbRKt8d` (lượt `/plan` chưa tra; các mã khung trong TC lấy từ comment của code FIN-02) | H13, H16, H19 | — |
| 2 | Hằng `APPROVAL_NOTE_MAX_LENGTH` (500) và mã lỗi `APPROVAL_NOTE_TOO_LONG`; build `@finny/shared` | R07 | `packages/shared/src/approval-request.ts`, `api-error.ts` |
| 3 | Rút đề nghị ở máy chủ: đề nghị về nguồn tiền không rút được; người không thấy yêu cầu nhận câu E4; người đề nghị rút lần hai nhận lại yêu cầu Đã rút, không ghi nhật ký; yêu cầu người khác đã quyết trả `APPROVAL_ALREADY_HANDLED` | R09, R10, R11, E08, E09, E19 | `finny_be/src/modules/approvals/approval.rules.ts`, `approvals.service.ts`, `approval-errors.ts`, `cash-sources/cash-source-reads.service.ts`, `test/cash-sources.e2e-spec.ts`, `test/control-settings.e2e-spec.ts` |
| 4 | Xác nhận, Từ chối gửi thẳng bởi người không quyết định: 403 và một dòng Bị từ chối (`recordRejection`, gọi ngoài giao dịch); Ý kiến quá 500 ký tự kiểm trong service; body thừa trường | R07, R12, R13, R14, R17, E10, E16 | `approvals.service.ts`, `approvals.controller.ts`, `dto/approval.dto.ts`, `test/cash-sources.e2e-spec.ts` |
| 5 | Kiểm lại khi xác nhận: người đề nghị bị khóa tạm không còn chặn | H06, R05 | `approvals.service.ts` (`assertRequesterActive`), `test/cash-sources.e2e-spec.ts` |
| 6 | Lịch nhắc: nhắc đúng ngày bội số tính từ ngày tạo, phân biệt chạy bù với đổi Số ngày nhắc lại; chạy lại sau lần hỏng | E12, E13 | `approval.rules.ts` (`isReminderDue`), `approval.rules.spec.ts`, `approvals.service.ts` (`remindDue`) |
| 7 | Test e2e cho phần đã khớp nhưng chưa có case: cột Phân hệ của hai dòng nhật ký, hai Tổng giám đốc cùng pháp nhân, 401, id của người khác, 500 yêu cầu | H05, E04, E11, R15, R16 | `finny_be/test/approvals.e2e-spec.ts` (mới) |
| 8 | Câu chữ tiếng Việt và tiếng Anh: "Rút đề nghị", "Bỏ", câu E1 và E3 theo loại (nguồn tiền không có vế rút; tham số gọi đúng tên), bỏ câu riêng của `APPROVAL_WITHDRAW_DECIDED`, câu MSG-CHUNG-20, 21 của Ý kiến, câu hỏi Từ chối | H01, H08, H14, H15, R01, R02, R03, R04, R11, R20 | `finny_fe/src/i18n/locales/{vi,en}/approval.json`, `fiscal-year.json`, `features/approval/approval-error-text.ts` (+ test) |
| 9 | Màn Xác nhận: hộp hỏi Từ chối bằng `ConfirmQuestionDialog` (không dựng bằng form), Ý kiến 500 ký tự qua `ApprovalTextField`, câu lỗi cũ mất khi có câu mới, ô Trạng thái và ô Bản ghi đích ở chi tiết, câu lọc không ra, phân trang 50 dòng, sắp xếp cột (nếu duyệt), nút rút màu chính | H03, H07, E01, E02, E03, E05, E06, E07, E14, E15, E20, E21, R06, R18 | `features/approval/components/approval-decision.tsx`, `approval-facts.tsx`, `approval-screen.tsx`, `approval-table.tsx`, `schemas.ts`, `approval-view.ts`, `pages/ceo-approvals-page.test.tsx` |
| 10 | "Mở bản ghi đích" của yêu cầu mở lại kỳ tới đúng năm và kỳ; mở thẳng chi tiết từ đường dẫn; người quyết định thay trên giao diện | H04, H11, H12 | `features/approval/config.ts`, `finny_be/src/modules/period-locks/period-reopen.approval-handler.ts` (`findTargetId`), `pages/ceo-approvals-page.test.tsx` |
| 11 | Màn gốc của FIN-02: hộp hỏi khi rút ở màn tham số (`useOpenDialog`), câu hỏi chung ở danh sách kỳ và năm, gỡ nút Rút đề nghị ở màn Nguồn tiền, phần tự điền của hộp gửi nêu giá trị cũ và mới | H02, H09, H10, R08 | `features/accounting-policy/components/control-settings-section.tsx`, `features/fiscal-year/components/{period,fiscal-year}-withdraw-dialog.tsx`, `features/cash-source/{cash-source-view.ts,use-cash-source-actions.ts}`, `features/approval/components/approval-send-dialog.tsx` và sáu nơi gọi |
| 12 | Sửa test tự động đang chốt hành vi bị đổi; file TC của các story trước không sửa, case thay ghi ở bảng "Case cũ được thay" của TC-11 | hồi quy in đậm của TC-11 | `finny_be/test/cash-sources.e2e-spec.ts`, `control-settings.e2e-spec.ts`, `finny_fe/src/pages/cash-sources-page.test.tsx`, `accounting-policies-controls.test.tsx` |
| 13 | Kiểm trên Chrome ở 375, 768, 1440, tiếng Việt và tiếng Anh; chạy nhóm case liên story (case cần màn của story FIN-21 chưa làm thì chạy ở `/release` của story đó) | H16–H21, H14, H15, H22–H27, E24–E28, R19 | — |
| 14 | Chờ trả lời BA mới làm | E17, E18, E22, E23 | theo trả lời |

## Quyết định kỹ thuật

Dòng có "(cần duyệt)" là chỗ đổi hành vi đang chạy hoặc tự chọn cách làm khi đặc tả không nêu.

1. (cần duyệt) Bỏ việc rút đề nghị về nguồn tiền, là chức năng đã code và đã qua kiểm. Căn cứ: `09-xac-nhan-thay-doi-nhay-cam.md@9fdb4da`, bước 2 "Đề nghị về nguồn tiền không rút được", A3, E4; `r0-fin-02/16-nguon-tien.md@9fdb4da` không còn bước rút. Đề nghị "Dùng lại nguồn tiền" (đã code, không có trong bảng của đặc tả) xử lý như ba loại kia. Trường `withdrawableRequestId` của nguồn tiền giữ trong API, luôn trả `null`.
2. (cần duyệt) Người đề nghị bị khóa tạm không còn chặn xác nhận. Việc này đổi lại hành vi làm theo trả lời issue #82 (PR #155, 24/12/2026); đặc tả 9fdb4da ở E5 và ở FIN-02 đều ghi "khóa tạm không tính". Mã `APPROVAL_REQUESTER_TEMPORARILY_LOCKED` giữ trong `@finny/shared`, không còn nơi ném.
3. (cần duyệt) Lệnh `approve`, `reject` từ người không quyết định luôn trả 403 kèm dòng Bị từ chối, và lệnh `withdraw` từ người không phải người đề nghị luôn trả câu E4, kể cả khi người gọi không thấy được yêu cầu hoặc `id` không tồn tại (để câu trả lời không lộ yêu cầu có hay không). Hiện người không thấy yêu cầu nhận 404. Route đọc (chi tiết, tệp) giữ 404.
4. Người đề nghị rút lần hai: máy chủ trả 200 với yêu cầu Đã rút, không ghi nhật ký; màn hình hiện lại câu rút của nơi bấm. Bỏ nhánh `APPROVAL_WITHDRAW_DECIDED`, trả `APPROVAL_ALREADY_HANDLED` (MSG-CHUNG-04) theo E7 và `r0-fin-02/07-tham-so-kiem-soat.md@9fdb4da`.
5. Ý kiến 500 ký tự: kiểm trong service và trả mã riêng (bài học L-034); ô dùng `ApprovalTextField` với `maxLength` và `cutNote` như ô Lý do, không viết ô mới.
6. (cần duyệt) Danh sách của màn Xác nhận: phân trang 50 dòng và sắp xếp theo cột làm ở trình duyệt trên danh sách đã tải, API không đổi; không thêm ô tìm. Lý do: số yêu cầu ít, và E04 đặt ngưỡng 2 giây cho 500 yêu cầu. Chủ dự án muốn phân trang ở máy chủ, hoặc không cần sắp xếp cột, thì báo trước `/work`.
7. (cần duyệt) Lịch nhắc: một yêu cầu được nhắc khi có một ngày bội số (ngày tạo cộng k lần Số ngày nhắc lại hiện hành) nằm sau lần chạy xong gần nhất của việc `approval-request-reminders` và không sau hôm nay, và hôm nay chưa nhắc. Cách này cho đúng ví dụ 14/01, 17/01 của đặc tả và vẫn chạy bù khi lỡ một lần chạy. Mốc lần chạy trước lấy từ `ScheduledJobsService`; `/work` kiểm lại bảng `scheduled_jobs` có đủ cột, thiếu thì thêm tham số cho `remindDue`, không thêm migration.
8. (cần duyệt) Phần tự điền của hộp gửi thêm giá trị cũ và giá trị mới cho mọi loại, theo bước 2 "Hộp tự điền nội dung đổi từ giá trị nào sang giá trị nào". Khung Figma 739:23614 chỉ ghi tên việc: làm theo đặc tả, ghi chỗ khác Figma trong mô tả PR.
9. Nút đồng ý của hộp rút đổi sang màu chính: "Rút đề nghị" không nằm trong danh sách nút đỏ của Quy ước giao diện chung, dòng "Màu nút" (bài học L-016).
10. Case mới của story nằm ở TC-11, không ghi nối vào TC-03 đến TC-05 (bài học L-036 áp cho gói rà soát không có story; story này có task riêng TASK-1545). File TC của các story trước không sửa (chủ dự án dặn ngày 31/12/2026): case cũ bị thay liệt kê ở bảng "Case cũ được thay" của TC-11.
11. Không có migration: story không đổi schema.

Cơ chế dùng chung được dùng lại, không viết mới: `SessionGate` (màn đã nằm dưới `AppLayout`), `useKeptRead` (đã dùng ở `approval-screen.tsx`), `LeaveGuard`, `useOpenDialog` (hộp rút ở màn tham số), `ReadGateDialog` và `ChoiceReadNotice` (hộp gửi đã dùng), `refreshAfterWrite` (ba lệnh ghi đã gọi), `ConfirmQuestionDialog`, `ApprovalTextField`. Ô Ý kiến không phải biểu mẫu có nút Hủy nên không thêm `useFormLeave`; `LimitedInput` không dùng vì ô nhiều dòng đã có `ApprovalTextField`.

## Đặc tả đổi sau bản 9fdb4da

Đọc lại ngày 31/12/2026 ở bản `7957848` của `finny-tai-lieu-ba` (sau FIN-21 v2.51 `764e741` và FIN-02 v2.81 `936bd40`). Đã so `09-xac-nhan-thay-doi-nhay-cam.md`, ba mục về yêu cầu xác nhận và mục Sự cố sửa dữ liệu của `quy-tac.md`, Yêu cầu chung của `00-tong-quan.md`, `QUY-UOC-GIAO-DIEN-CHUNG.md`, và năm tệp FIN-02 đã dẫn (`03`, `04`, `07`, `16`, `quy-tac.md`).

| Chỗ đổi | Nguồn | Ảnh hưởng tới story |
| --- | --- | --- |
| Câu E4 thêm câu thứ hai: "Chỉ người đề nghị rút được yêu cầu này. Hãy nhờ người đề nghị rút yêu cầu" | `09-xac-nhan-thay-doi-nhay-cam.md@7957848`, E4; `quy-tac.md@7957848`, mục Hiệu lực và vòng đời, dòng "Rút đề nghị" | Thêm chỗ lệch chữ (dòng 133 của TC-11), case R20, làm ở việc 8 |
| Tham số kiểm soát không có phần Lịch sử thay đổi; kỳ dùng nút "Lịch sử" đã có; năm tài chính và nguồn tiền có, nguồn tiền ở màn mở một nguồn tiền dạng chỉ xem | issue #130 (BA trả lời 30/12/2026); `r0-fin-02/03-mo-nam-tai-chinh.md@7957848`, `16-nguon-tien.md@7957848` | H24 BYPASS, thay bằng H27 (chờ US-05, US-04, US-02) |
| Thao tác "Duyệt" chỉ dùng cho đổi mã và gộp đối tác của FIN-03 | issue #133 | Không đổi: xác nhận, từ chối, rút yêu cầu xác nhận vẫn ghi Sửa như UC-09 bước 6, A3 |
| Dòng nhật ký giữ mã, số, tên của bản ghi lúc ghi | issue #137 | Không đổi case; dòng trên yêu cầu xác nhận do US-01 ghi, chạy lại bộ hồi quy khi rebase |
| Nút "Mở bản ghi" của màn Nhật ký với bản ghi của pháp nhân khác: có quyền Xem thì chuyển pháp nhân rồi mở, không có thì nút mờ | issue #136 | Chưa trả lời cho "Mở bản ghi đích" của UC-09: câu hỏi 1 vẫn mở, thêm lựa chọn "làm như issue #136" |

Phần còn lại của UC-09 và ba mục quy tắc không đổi chữ nào giữa hai bản. Ba câu hỏi BA của story chưa thành issue (issue #130 đến #139 không có câu nào trong ba câu này) và chưa có trả lời. Không chỗ đổi nào trái quyết định đã chốt của chủ dự án.

Trả lời cho US-05 (lịch sử của bản ghi đang chờ xác nhận), theo code và UC-09 bước 2, bước 6: lúc gửi chỉ có dòng Thêm trên yêu cầu xác nhận, không có dòng trên bản ghi đích, nên đổi người giữ quỹ, ngừng dùng, dùng lại nguồn tiền và sửa ngày phát hành của năm chỉ có một mốc trên bản ghi đích, lúc được xác nhận; bị từ chối hoặc rút thì không có mốc. Riêng thêm nguồn tiền: nguồn tiền được tạo ngay ở trạng thái Chờ xác nhận nên có mốc Thêm lúc gửi và mốc Sửa trạng thái lúc xác nhận; bị từ chối hoặc rút thì có dòng Xóa.

## Bug QC và hành vi đang có trên cùng màn

Tìm ngày 30/12/2026: danh sách 1.495 task trên Tasky lọc theo tên màn và từ khóa ("Xác nhận của Tổng giám đốc", "Rút đề nghị", "nguồn tiền", "tham số", "mở lại kỳ"), `git grep TASK-` trong test và file TC của FIN-02 US-03 đến US-05, `git log` của `approvals` và `features/approval` (kho là bản sao nông, lịch sử có từ 28/12/2026). Chưa có task `[Bug]` nào của QC trên màn Xác nhận và hộp gửi.

| Việc | Hành vi đã đặt | Ở đâu | Story này |
| --- | --- | --- | --- |
| TASK-1247 (BA, ba phần, 23 đến 24/12/2026) | Chữ và luồng của hộp gửi, màn Xác nhận, Hết hiệu lực theo đặc tả `fb1f16c`, `4ff10ef` | TC-03 H98 đến H109, E96 đến E105, R91 đến R113; TC-04, TC-05 dòng "Câu chữ (TASK-1247)" | Giữ, trừ R110, E105 (quyết định 2) |
| Issue #82 (BA trả lời 24/12/2026), PR #155 | Thứ tự xét khi nhiều điều không đạt; khóa tạm chặn xác nhận | `approvals.service.ts`, TC-03 R110 đến R113, E105 | Giữ thứ tự; đổi phần khóa tạm theo đặc tả 9fdb4da, E5 |
| Rà soát FIN-02 28 đến 29/12/2026 (PR #195, #208, #209, #213, #220) | Lệnh rút có nhánh lỗi và đọc lại dữ liệu; nút ghi xét quyền, pháp nhân, bản ghi; mã riêng cho lý do quá dài; phiên bản của lựa chọn lúc mở hộp | TC-04 R81, R83, H84, H87, H90; TC-03 E112, R122; TC-05 R45 | Giữ; R81, R83 đổi câu theo E7; E112, R122 hết đối tượng theo quyết định 1 |
| TASK-1353 | Người đã nghỉ việc bị từ chối ở mọi bước của yêu cầu xác nhận | `resigned-approvals.e2e-spec.ts` R47 | Giữ, chạy lại |
| TASK-1494 (commit `ed88e326`) | Màn "Đề nghị chờ tôi duyệt" lọc không ra hiện "Không tìm thấy kết quả phù hợp" | `features/pending-approval` | Màn Xác nhận có cùng lỗi: làm cùng cách (E01) |
| TASK-1495 (đang In review) | Câu pháp nhân ngừng hoạt động ở đề nghị tài khoản nhận lương theo câu của FIN-01 | màn khác | Không đụng: E6 của UC-09 ghi MSG-CHUNG-08, màn Xác nhận giữ câu đang có |
| TASK-1401 (BA, đã hủy) | "Làm màn Xác nhận của Tổng giám đốc" theo bản v0.4.0 | — | TASK-1545 thay; căn cứ là bản 9fdb4da |

## Bảng ảnh hưởng

Tìm bằng `git grep` trên `finny_be/src`, `finny_fe/src`, `packages/shared/src`, `finny_be/test`.

| Thứ bị sửa | Nơi khác dùng | Story bị chạm | Case |
| --- | --- | --- | --- |
| `ApprovalSendDialog` (phần tự điền, nút "Bỏ") | `parameter-dialog.tsx`, `cash-source-create-send.tsx`, `cash-source-request-send.tsx`, `fiscal-year-approval-send.tsx`, `period-reopen-dialog.tsx` | FIN-02 US-03, US-04, US-05, US-02 | H01, H02, H19; chạy lại TC-03 H101, TC-04 H62, TC-05 H40, H41 |
| `useWithdrawApprovalMutation` và lệnh `withdraw` | `control-settings-section.tsx`, `use-cash-source-actions.ts`, `fiscal-year-withdraw-dialog.tsx`, `period-withdraw-dialog.tsx` | FIN-02 US-03, US-04, US-05 | H08, H09, H10, R08, R11, E08 |
| `describePendingTarget` và hai câu E1, E3 | `policy-error-text.ts`, `cash-source-error-text.ts`, `fiscal-year-error-text.ts` | FIN-02 US-02 đến US-05 | R01 đến R04; chạy lại TC-03 R36, R44, TC-04 E66 |
| `withdrawableRequestId` của nguồn tiền | `cash-source.view.ts`, `cash-source.dto.ts`, `packages/shared/src/cash-source.ts`, `features/cash-source/schemas.ts`, `test-utils/cash-source.ts` | FIN-02 US-03 | R08, R19, E19; TC-03 H31, H33, H106, E112, R122 được thay (bảng của TC-11) |
| `ApprovalWithdrawDecided`, `ApprovalRequesterTemporarilyLocked` | `approval-error-text.ts`, `cash-sources.e2e-spec.ts`, `control-settings.e2e-spec.ts` | FIN-02 US-03, US-04 | R11, H06, R05 |
| Nơi gọi `ConfirmQuestionDialog` ở `approval-decision.tsx` (component không đổi) | 18 tệp khác của FIN-02 và FIN-01 dùng cùng component | không chạm | E05; chạy lại `confirm-question-dialog.test.tsx` |
| Nơi gọi `ApprovalTextField` cho ô Ý kiến (component không đổi) | 7 biểu mẫu khác dùng cùng component | không chạm | E07; chạy lại `fin02-fields.test.tsx` |
| `isReminderDue`, `remindDue` | chỉ `approvals`; `partner-code-change-reminders.service.ts` có luật riêng, không đụng | FIN-02 US-03, US-04, US-05 (yêu cầu của ba loại cùng lịch) | E12, E13; chạy lại TC-03 H50, E51 đến E56, TC-04 H40, E40, TC-05 E30 |
| Dòng nhật ký Bị từ chối mới trên yêu cầu xác nhận | Màn Nhật ký (US-02), báo cáo ngoại lệ (US-14) đọc `audit_logs` | FIN-21 US-02, US-14 | R12 đến R14, H22, H23 |

## Case liên story

Đã ghi thành nhóm "Liên story" của TC-11 (H22 đến H26, E24 đến E28, R19), theo lời dặn của chủ dự án ngày 31/12/2026. Bảng dưới là năm đề xuất ban đầu và case tương ứng; không tạo `TC-lien-story.md`.

| Đề xuất | Làm ở | Kiểm ở | Nội dung |
| --- | --- | --- | --- |
| Xa, nay là H22 | US-11 (R12) | US-02 màn Nhật ký | Lệnh xác nhận gửi thẳng bị từ chối hiện một dòng Bị từ chối, loại đối tượng yêu cầu xác nhận, mở được chi tiết dòng |
| Xb, nay là H23 | US-11 (H05, H07, R12) | US-14, US-15 báo cáo ngoại lệ | Yêu cầu được xác nhận, bị từ chối, hết hiệu lực và dòng Bị từ chối của tháng có trong báo cáo |
| Xc, nay là H27 (H24 đã BYPASS theo issue #130) | US-11 (H05) | US-04, US-05 Lịch sử thay đổi | Bản ghi đích sau khi được xác nhận có mốc lịch sử ghi phân hệ gốc, cùng mã truy vết với dòng trên yêu cầu |
| Xd, nay là R19 | US-11 (R08) | FIN-02 US-03 màn Nguồn tiền | Nguồn tiền có đề nghị chờ không còn nút Rút đề nghị, kể cả khi pháp nhân ngừng hoạt động (mục N7 của FIN-02) |
| Xe, nay là E28 | US-11 (H11) | US-12, US-15 | Tổng giám đốc thay của một pháp nhân là cùng một người ở màn Xác nhận, sự cố và báo cáo ngoại lệ (đề nghị anh Trung Kiên dùng lại `composeFallbackOrder`) |

## Yêu cầu chung của phân hệ

Từng dòng của `00-tong-quan.md@9fdb4da`, mục Yêu cầu chung.

| Dòng | Yêu cầu | Ở story này |
| --- | --- | --- |
| 1 | Giờ Việt Nam | Đã có: `vietnamDay` trong `approval.rules.ts`, `formatVnDateTime` ở màn hình. Việc 6 giữ cách tính ngày này (E12) |
| 2 | Quy ước giao diện chung | Đã có phần lớn; làm riêng ở việc 9: phân trang, câu lọc không ra, sắp xếp cột, màu nút rút |
| 3 | Trình duyệt, bàn phím | Chrome. Tab, Enter, Esc của hộp hỏi mới: việc 9 (E05, E06) |
| 4 | Tệp tối đa 20 MB | Đã có: `ApprovalEvidenceField`, route `/approvals/attachments/upload` trong `FILE_UPLOAD_PATHS`; chạy lại TC-03 R63 |
| 5 | Việc theo lịch chạy bù, giờ chạy | Đã có: `ScheduledJobsService`, việc nhắc 08:00. Làm riêng ở việc 6. Tin Lark khi việc hỏng: ngoài phạm vi (US-16) |
| 6 | Dòng nhật ký cùng giao dịch; màn Nhật ký 7 ngày, 50 dòng | Vế đầu đã có (`auditLog.record(tx, …)`); dòng Bị từ chối ghi bằng `recordRejection` ngoài giao dịch vì không có dữ liệu đổi. Vế sau không áp dụng (US-02) |
| 7 | Đang tải, mất kết nối; thanh tiến độ tải tệp | Đang tải và mất kết nối đã có (`useKeptRead`, `ErrorState`, `UploadReload`). Thanh tiến độ từng tệp ở hộp gửi chưa có: xem "Chỗ cần session điều phối quyết" |
| 8 | Nút của biểu mẫu và hộp thoại; MSG-CHUNG-37; hộp báo trùng tệp | Hộp hỏi mới theo ý d (nút việc và "Không"). Hộp gửi đóng không hỏi lại theo bước 2 của UC-09 (chỗ khác quy ước, đã có). Hộp báo trùng tệp không áp dụng |
| 9 | Hai người cùng làm một việc | Dòng này kể Tệp đính kèm, Kho tệp, báo cáo ngoại lệ, sự cố; yêu cầu xác nhận theo E7 của UC-09. Đã có: `updateMany` có điều kiện trong `markDecided`; làm riêng ở việc 3 (rút lần hai) |
| 10 | Nút "Đang xử lý…" | Không áp dụng: danh sách nút của dòng này không có nút của UC-09. Nút khóa trong lúc chờ đã có |
| 11 | Ô nhiều dòng 500 ký tự, MSG-CHUNG-20, 21 | Ô Lý do đã có. Ô Ý kiến làm ở việc 2, 4, 9 |

## Chỗ cần session điều phối quyết

- Câu hỏi cho BA (ba câu, bảng gửi kèm báo cáo): "Mở bản ghi đích" của yêu cầu thuộc pháp nhân khác; lệnh quyết định khi pháp nhân đang làm việc đã đổi hoặc ngừng hoạt động; lần nhắc đầu sau khi pháp nhân hoạt động lại. Không câu nào chặn việc 1 đến 13.
- Thanh tiến độ của từng tệp ở hộp gửi (Yêu cầu chung dòng 7): đề xuất dùng lại thành phần tải tệp của US-06 khi story đó xong, không làm bản riêng ở đây. Nếu phải có trong story này thì thêm một việc.
- Story cần sửa: xem báo cáo gửi session điều phối (in_scope chưa kể lịch nhắc; out_of_scope còn ghi hai việc mà đặc tả 9fdb4da đã trả lời).

## Ước lượng

Hai session `/work` (một cho việc 2 đến 7 ở backend, một cho việc 8 đến 12 ở frontend) và một session `/release` (75 case, trong đó H24 đã BYPASS, cùng bộ hồi quy của ba file TC FIN-02). `index.md` đang ghi một session cho US-11. Phân trang ở máy chủ, nếu được chọn ở quyết định 6, thêm một session.
