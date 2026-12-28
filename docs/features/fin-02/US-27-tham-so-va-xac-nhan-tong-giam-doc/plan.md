# Plan: tham số kiểm soát và xác nhận của Tổng giám đốc (gói V3, V4, V5, V13, V16, V17, V19, V27, T5)

Trạng thái (28/12/2026): PR A xong (#208). PR B đã code, test tự động qua, review PASS, E01 và E02 đã chạy trên Chrome. Phần kết luận dưới đây viết lúc lập kế hoạch, đọc trên `ce0c2bb1` (nhánh `fix/fin-02-tham-so-va-xac-nhan-tong-giam-doc`, đã có US-16) ngày 2026-12-28. Chưa chạy `harness intake` và chưa tạo task Tasky (session chỉ được ghi trong worktree). Không migration, không đổi schema.

Đặc tả đối chiếu là bản chép trong repo (`docs/product/release-0`, FIN-02 v1.68 lấy ngày 14/12/2026). Bản này đã cũ ở vài câu so với bản BA mới nhất (ví dụ câu thiếu lý do đã đổi ở TASK-1247, chữ "công ty" thành "pháp nhân"), nên câu nào dưới đây ghi "cần nguyên văn" thì chưa được coi là chốt.

## Căn cứ: nguyên văn bản BA 22596f2

Thay bản chép trong repo ở chỗ khác nhau.

- MSG-CHUNG-08: "<Tên pháp nhân> đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại".
- FIN-02 mục 2.3 dòng 9: "Mọi ô lý do ở FIN-02 là chữ nhiều dòng. Ô lý do ở biểu mẫu FIN-02 tối đa 1.000 ký tự, câu như sau. Ô không cho gõ quá; dán vào dài hơn thì hệ thống cắt bớt và hiện dưới ô "Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại". Yêu cầu gửi thẳng tới máy chủ mà dài hơn thì không lưu, hiện "Lý do tối đa 1.000 ký tự. Hãy rút gọn" (MSG-CHUNG-20 cho chữ dán quá dài, MSG-CHUNG-21 cho yêu cầu gửi thẳng). Ô lý do ở hộp gửi chung (...) tối đa 500 ký tự, các câu báo theo FIN-21 4.9 bước 2."
- UC 4.7 Tham số bước 4a: "Tổng giám đốc từ chối: giá trị mới không bao giờ có hiệu lực. (...) Trên màn hình yêu cầu hiện "Giá trị cũ vẫn giữ nguyên"."
- UC 4.16 bước 1: "mặc định ẩn Ngừng dùng. Nguồn tiền Ngừng dùng chỉ hiện khi lọc (...). Danh sách có ô lọc Trạng thái, mặc định "Tất cả, trừ Ngừng dùng"; các lựa chọn khác là "Chờ xác nhận", "Đang dùng", "Ngừng dùng"."
- FIN-21 UC 4.9: "Mở bản ghi đích ở phân hệ gốc. Thay đổi là thêm bản ghi mới thì mở tới dòng đang chờ xác nhận trong danh mục."

## Cách làm đã chọn khi đặc tả không nói

Đang trình chủ dự án; trả lời khác thì sửa code và case ghi trong ngoặc.

1. Lựa chọn xác nhận đổi khi hộp Sửa tham số đang mở (câu 1): từ chối, báo MSG-CHUNG-02 của lựa chọn. Làm ở PR B.
2. Mở bản ghi đích của nguồn tiền Ngừng dùng (câu 2): màn nguồn tiền tự đặt bộ lọc Trạng thái là Ngừng dùng và chọn dòng đó. Chỉ đường dẫn "Mở bản ghi đích" mang dấu `linked=true`; xử lý xong thì dấu bị xóa khỏi URL (replace), nên Back, F5, dòng chọn sau lệnh ghi không đổi bộ lọc; đường dẫn đã có bộ lọc khác thì giữ nguyên (H08, E14, E18 đến E22).
3. Câu "Giá trị cũ vẫn giữ nguyên" (câu 3): ở chi tiết yêu cầu Đổi tham số kiểm soát bị từ chối, mọi người xem được yêu cầu đều thấy (H09).
4. Pháp nhân ngừng hoạt động (câu 5): ẩn nút Sửa của lựa chọn Tổng giám đốc với mọi người; câu 2a vẫn hiện cho người không phải Tổng giám đốc (R08, R09).

## Khác so với kế hoạch ban đầu (PR A)

- Việc 4 (nút Rút đề nghị ở nguồn tiền, R12) bỏ khỏi phạm vi: N7, ngoài Release 0, session điều phối giữ.
- Việc 5: tên pháp nhân thêm ở hook mới `use-policy-error-text.ts` (theo mẫu `use-cash-source-error-text.ts`) bọc `findPolicyErrorText`, `findApplyErrorText`; không sửa `policy-error-text.ts` vì #195 đang tách lại file này.
- Việc 7: ô Lý do cắt chữ dán ở 1.000 ký tự, dùng lại `ApprovalTextField`. Test có sẵn R41, R63 (US-04) đổi kỳ vọng từ "Lý do quá dài. Hãy rút ngắn" sang câu MSG-CHUNG-20 vì đặc tả mới cắt ngay lúc dán.
- Việc 8: phần đọc nguồn tiền được liên kết nằm ở `cash-source/use-linked-cash-source.ts`. Chỉ gọi thêm API đọc một nguồn tiền (đã có) khi danh sách vừa đọc không có dòng đó.
- MSG-CHUNG-21 cho yêu cầu gửi thẳng: PR A để lại, làm ở PR B (xem mục dưới).
- Giới hạn chung của phiên, không sửa ở đây: nút ẩn hiện theo `activeCompany.isActive` và quyền trong phiên trình duyệt đang giữ. Pháp nhân vừa ngừng hoạt động khi màn đang mở thì nút còn hiện tới lần đọc lại phiên; bấm vào thì máy chủ từ chối, màn hiện MSG-CHUNG-08 (R19).

## PR B: cách làm và triển khai

- V13: trường mới bắt buộc `expectedConfirmationUpdatedAt` ở lệnh đổi tham số, là `updatedAt` của lựa chọn X lúc mở hộp. Máy chủ so bằng `ControlSettingVersionsService.assertFresh`, sau phép kiểm đề nghị đang chờ, trước khi rẽ nhánh. X và P cùng cũ thì báo X trước. Hộp giữ X lúc bấm Sửa, danh sách tải lại không đổi dạng hộp.
- MSG-CHUNG-21: hai mã mới, trả 400: `CONTROL_REASON_TOO_LONG` (đổi tham số), `POLICY_REASON_TOO_LONG` (lựa chọn chính sách). Ô Căn cứ pháp lý không đụng, chờ BA cho số tối đa. DTO bỏ `@MaxLength` ở ô lý do, Swagger giữ `maxLength`. Lựa chọn chính sách kiểm trong `findPolicyChoiceErrors` (trước khi đọc database ở lệnh sửa; ở Áp dụng cho năm thì sau khi đọc giá trị đề xuất, trước khi ghi) và trả qua `fieldErrors`; Áp dụng cho năm dùng chung DTO và hàm này nên có cùng mã. Đổi tham số kiểm sau khi đọc X, trước khi ghi, vì giới hạn 1.000 hay 500 tùy X; X Bật giữ `APPROVAL_REASON_TOO_LONG`.
- Triển khai: backend trước, frontend sau. Trong khoảng giữa hai bản và ở thẻ mở từ trước, lưu tham số nhận 400, không lưu gì; tải lại trang sau khi frontend mới lên thì lưu được. Deploy ngược thứ tự thì backend cũ cũng trả 400 vì không nhận trường lạ.
- Quay lui: lùi cả hai bản. Không có migration, dữ liệu không đổi.

## Kết luận từng phát hiện

| Mã | Đặc tả (nguyên văn, file:dòng) | Code hiện tại | Kết luận | Nguyên nhân và căn cứ git |
| --- | --- | --- | --- | --- |
| V3 | "Đề nghị đã được Tổng giám đốc quyết (xác nhận hoặc từ chối) thì không rút được, hiện "Đề nghị đã được Tổng giám đốc quyết nên không rút được. Hãy xem kết quả ở Quản trị › Xác nhận của Tổng giám đốc" (mọi loại đề nghị)" (`fin-02/rules.md:115`, QT-83 c) | Máy chủ từ chối đúng (`approvals.service.ts:516-524`, mã `APPROVAL_WITHDRAW_DECIDED`); câu có sẵn ở `vi/approval.json:131`. `control-settings-section.tsx:61-67`: `withdraw.mutate` chỉ có `onSuccess`, không đọc `error` | Lỗi thật | Sai sót khi code. Câu có trong bản chép từ `6cfb79df` (15/12); màn tham số thêm ở `a8d9abfd` (21/12, US-04) và từ đó không đổi. Màn nguồn tiền làm đúng (`use-cash-source-actions.ts:78-80`) |
| V4 | "c2) Công ty đang ngừng hoạt động thì đề nghị đang chờ chỉ xem được, không xác nhận, từ chối, rút được tới khi công ty hoạt động lại (FIN-01 QT-16.2)" (`fin-02/rules.md:115`); "Mọi nút ghi bị ẩn, trừ bốn việc ở QT-16.3" (`fin-01/rules.md:38`, QT-16.2 a); FIN-21 6e "không có nút "Xác nhận", "Từ chối", "Rút yêu cầu"" (`fin-21/uc-4-09...md:111`) | `control-settings.service.ts:107`: `canWithdraw` chỉ so người gửi. `control-setting-table.tsx:51` vẽ nút theo `canWithdraw`. Máy chủ vẫn chặn lệnh rút (`approvals.service.ts:514`, `assertCompanyActive`) | Lỗi thật (nút còn hiện, bấm thì bị từ chối trong im lặng vì V3) | Sai sót khi code. c2 có từ `6cfb79df` (15/12), code `a8d9abfd` (21/12). Năm tài chính và kỳ làm đúng (`fiscal-year-row-actions.tsx:63`, `accounting-period-table.tsx:82`). Nguồn tiền có cùng lỗi theo code: `cash-source-view.ts:100` |
| V5, nút | uc-4-07 điều kiện trước: "Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2)" (`uc-4-07...md:14`); QT-16.2 a như trên | Tham số: `canEdit` là `useWritePermission` (đã xét pháp nhân) nên tham số không chờ đã ẩn nút; tham số đang chờ vẫn vẽ nút tắt (xem T5). Lựa chọn của Tổng giám đốc: `control-settings-section.tsx:105` lấy `settings.canEditCeoOptions`, máy chủ tính ở `control-settings.service.ts:121` chỉ theo vai trò | Lỗi thật ở nhóm lựa chọn của Tổng giám đốc | Sai sót khi code, `a8d9abfd` |
| V5, câu khi Lưu | MSG-CHUNG-08: "<Tên pháp nhân> đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại" (đề bài; trong repo chỉ có ở `fin-01/uc-4-08...md:178`; bản chép FIN-02 còn ghi "Hãy chờ công ty hoạt động lại", `fin-02/uc-4-01...md:46`) | `access.guard.ts:234-239` trả `COMPANY_INACTIVE` không kèm tên. `policy-error-text.ts:114-157` không có nhánh cho mã này nên rơi về `common.json:42` "Công ty đang làm việc đã ngừng hoạt động. Bạn chỉ xem được, không ghi được." Các màn khác của FIN-02 dùng `account.json:184` có tên pháp nhân | Lỗi thật, và áp cho mọi hộp của màn Chính sách kế toán (8 nơi gọi `findPolicyErrorText`, `findApplyErrorText`), không riêng tham số | Sai sót khi code (US-04 không nối mã này như 13 màn FIN-02 khác); phần chữ "pháp nhân" là tài liệu thay đổi (`7824fccf`, 26/12 ở bản FIN-01) |
| V5, hộp Khóa kỳ | như trên | `period-error-text.ts:96, 107` cũng rơi về `common.json:42`. PR #195 và #200 chưa sửa chỗ này | Chỉ ghi nhận, không sửa (session khác giữ) | — |
| V13 | "Hệ thống kiểm tra theo bước 3a, 3b. Bước tiếp theo tùy lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" (QT-88)" (`uc-4-07...md:38`). Đặc tả không nói lựa chọn đổi giữa lúc mở và lúc lưu thì sao | `control-settings.service.ts:140-153` rẽ nhánh theo lựa chọn lúc lưu. Hộp chọn dạng và câu toast theo lựa chọn phía trình duyệt (`parameter-dialog.tsx:73, 78, 93, 106`), lại lấy từ dữ liệu đang sống (`control-settings-section.tsx:121`). Mở lúc Bật, lưu lúc Tắt: giá trị có hiệu lực ngay, `evidenceFileIds` bị bỏ (chỉ nhánh Bật dùng, dòng 170), toast ghi "Đã gửi Tổng giám đốc xác nhận". Mở lúc Tắt, lưu lúc Bật: tạo đề nghị không qua hộp gửi, toast ghi "Đã đổi tham số" | Lỗi thật ở câu báo sai kết quả; phần "làm gì khi lựa chọn đã đổi" là đặc tả thiếu (câu hỏi 1) | Sai sót khi code ở `a8d9abfd` (kết quả do trình duyệt tự suy ra); US-16 đã ghi nhận ở mục "Lỗi khác thấy được" mà chưa có story nhận |
| V16 | "Đường dẫn mở bản ghi đích: Mở bản ghi đích ở phân hệ gốc" (`fin-21/uc-4-09...md:156`, Bảng 4.9b dòng 10); "Chi tiết có đường dẫn "Mở bản ghi đích"" (`:94`) | `approval/config.ts:30`: loại `CONTROL_SETTING` rơi về `APP_PATHS.catalogs` (trang Danh mục) | Lỗi thật | Sai sót khi code. Dòng 10 có từ `f9768d61` (09/12). `config.ts` viết ở `4fb445f4` (18/12, US-03) với nhánh mặc định về Danh mục; US-04 (`a8d9abfd`) thêm loại tham số mà không thêm đường dẫn |
| V17 | như V16; và "mặc định ẩn Ngừng dùng. Nguồn tiền Ngừng dùng chỉ hiện khi lọc" (`fin-02/uc-4-16...md:22`) | `config.ts:21-23` mở `/catalogs/cash-sources?source=<id>` không kèm bộ lọc; `cash-source-reads.service.ts:56` mặc định loại Ngừng dùng nên dòng không có trong danh sách | Lỗi thật (đường dẫn không dẫn tới bản ghi); cách hiện đúng thì đặc tả chưa nói (câu hỏi 2) | Sai sót khi code ở `4fb445f4` (không xét nguồn tiền Ngừng dùng: đề nghị Dùng lại, đề nghị Ngừng dùng đã xác nhận). Đường dẫn từ FIN-01 UC 4.5 5a (`composeCashSourcePath`) có cùng lỗi |
| V19 | "Tham số, bước 4a. Tổng giám đốc từ chối: giá trị mới không bao giờ có hiệu lực. [...] Trên màn hình yêu cầu hiện "Giá trị cũ vẫn giữ nguyên". Muốn đổi thì người đề nghị lập đề nghị lần mới (QT-83)" (`uc-4-07...md:73`) | Không có câu này trong `finny_fe/src` (chỉ có câu khác "Giá trị cũ vẫn dùng cho tới khi Tổng giám đốc xác nhận" ở hộp gửi) | Lỗi thật; vị trí "màn hình yêu cầu" cần BA nói rõ (câu hỏi 3) | Sai sót khi code. Câu có từ `f9768d61` (09/12); US-04 không có criterion hay case nào cho câu này (bài học L-006) |
| V27 | "Mọi ô lý do ở FIN-02 FIN_Danh muc ke toan là chữ nhiều dòng, tối đa 1.000 ký tự; dài hơn thì không lưu, hiện "Lý do tối đa 1.000 ký tự. Hãy rút gọn"" (`fin-02/overview.md:280`, mục 2.3 dòng 9) | `parameter-dialog.tsx:146` là `<Input>` một dòng; quá dài ra `error.tooLong` = "{{field}} quá dài. Hãy rút ngắn" (`vi/accounting-policy.json:225`). `policy-choice-dialog.tsx:169` cùng lỗi. Giới hạn 1.000 thì đúng (`CONTROL_REASON_MAX_LENGTH`, `POLICY_REASON_MAX_LENGTH`) | Lỗi thật, ở cả hai hộp | Sai sót khi code. Dòng 9 có từ `6cfb79df` (15/12), code `a8d9abfd` (21/12). Hộp Khóa kỳ làm đúng bằng `ApprovalTextField` (`period-reason-field.tsx`) và câu `fiscal-year.json:199` |
| T5 | "4a. Người dùng không có quyền Đổi chính sách [...] Màn hình không có nút "Áp dụng cho năm", "Sửa", "Lưu"" (`uc-4-07...md:62`); "Tham số, bước 3b. Tham số đang có giá trị Chờ xác nhận: nút "Sửa" bị tắt" (`:72`) | `control-setting-table.tsx:40-58`: nhánh `setting.pending` vẽ nút Sửa tắt trước khi xét `canEdit` (dòng 60 chỉ áp cho tham số không chờ) | Lỗi thật | Sai sót khi code, `a8d9abfd`; comment dòng 59 cho thấy chỉ nghĩ tới tham số không chờ |

Không phát hiện nào do tài liệu thay đổi sau khi code, trừ phần chữ của MSG-CHUNG-08.

## Nhánh khác đã làm chưa

| Nhánh | Đụng vùng này thế nào | Hệ quả cho story |
| --- | --- | --- |
| `fix/fin-02-cau-bao-loi-dung-chung` (#195, `ecbebb50`) | Tách `findOwnErrorText` trong `policy-error-text.ts`, thêm `getWriteErrorText` ở `lib/error-text.ts`, ba khóa mới ở `common.json`. **Chưa làm** phần câu của V5 (`common.json:42` còn câu cũ, không có nhánh `COMPANY_INACTIVE`), **chưa làm** V19, **chưa làm** V27 (không đụng `accounting-policy.json`) | Ba phần câu vẫn thuộc story này. Việc 5 sửa cùng hàm với #195: làm sau khi #195 merge, thêm nhánh vào `findOwnErrorText` |
| `fix/fin-02-period-lock-dialogs` (#200) | Không đụng tham số, approval (chỉ thêm test `confirm-question-dialog`) | Không xung đột |
| `fix/fin-02-lam-moi-sau-thao-tac` (#202) | `useRefreshAccountingPolicy`, `useRefreshApprovals` chuyển sang `refreshAfterWrite`; `access/hooks.ts` | Việc 1 gọi `refresh()` sẵn có, không đổi cách làm mới. V13 chưa được làm ở đây |
| `feature/FIN-02-loi-le-nguon-tien-danh-so/...` (#198) | `cash-source-view.ts`, `cash-source-reads.service.ts` (chỉ phần Hiện số tài khoản), `hooks.ts`, `queries.ts` của nguồn tiền | V17 chưa được làm. Việc 4 và 8 đụng `cash-source-view.ts`, màn nguồn tiền: rebase sau #198 |
| `feature/FIN-02-C4-C6/khong-mat-du-lieu-dang-nhap` | Bọc lại JSX của `parameter-dialog.tsx`, `ceo-option-dialog.tsx`, `policy-choice-dialog.tsx` (hộp hỏi rời biểu mẫu), `control-settings-section.tsx` (`useKeptRead`) | Xung đột chắc chắn ở ô Lý do (việc 7) và `ParameterDialog` (việc 9). Không đổi luồng Hủy, Esc. Làm sau nhánh này, hoặc để nhánh merge sau tự giải quyết |

## Việc

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | V3: `handleWithdraw` thêm `onError` hiện câu của lỗi (`findApprovalErrorText`, không có thì `findPolicyErrorText`) bằng toast lỗi như màn nguồn tiền, rồi đọc lại danh sách | H01, R01, R03 | `accounting-policy/components/control-settings-section.tsx`, `pages/accounting-policies-page.test.tsx` |
| 2 | T5, V4, V5: bảng tham số nhận `canEdit`, `canWithdraw` đã xét pháp nhân đang hoạt động; tham số đang chờ chỉ vẽ nút Sửa tắt khi `canEdit`; nút Rút chỉ khi pháp nhân hoạt động | H02, H03, R04 đến R07, R11, R13 | `control-setting-table.tsx`, `control-settings-section.tsx`, test trên |
| 3 | V5: nút Sửa của lựa chọn Tổng giám đốc ẩn khi pháp nhân ngừng hoạt động; câu 2a chỉ theo `canEditCeoOptions` | H04, R08, R09, R10 | như việc 2 |
| 4 | BỎ (N7, ngoài phạm vi). V4 ở nguồn tiền: `withdraw` xét thêm pháp nhân đang hoạt động | R12 | `cash-source/cash-source-view.ts` (+test), nơi gọi ở `cash-source-screen.tsx` |
| 5 | V5 câu: `findPolicyErrorText` trả MSG-CHUNG-08 (`account:error.companyInactive`, tên pháp nhân lấy từ phiên) cho mọi nơi gọi | R19 | `policy-error-text.ts` (+test), các hộp gọi nó nếu phải truyền thêm tên pháp nhân |
| 6 | Test e2e cho phần máy chủ đã chặn (không sửa code máy chủ): rút đề nghị đã quyết; ba lệnh ghi ở pháp nhân ngừng hoạt động | R02, R14, R15, R16 | `finny_be/test/control-settings.e2e-spec.ts` |
| 7 | V27: ô Lý do của hai hộp dùng `ApprovalTextField` (nhiều dòng); khóa mới `error.reasonTooLong` ở vi và en (PR B tách thành `error.POLICY_REASON_TOO_LONG` và `error.CONTROL_REASON_TOO_LONG`) | H10, H11, E08, E09, R17, R18 | `parameter-dialog.tsx`, `policy-choice-dialog.tsx`, `i18n/locales/{vi,en}/accounting-policy.json`, test trang |
| 8 | V16, V17: đường dẫn của tham số tới thẻ Lựa chọn chính sách (tên tham số và giá trị thẻ đặt ở `constants/paths.ts` như `CASH_SOURCE_PARAM`); màn nguồn tiền, khi `source` nêu dòng không có trong danh sách, đọc nguồn tiền đó và đặt bộ lọc Ngừng dùng nếu nó Ngừng dùng | H07, H08, E04, E05 | `constants/paths.ts`, `approval/config.ts` (+test), `accounting-policy/search-params.ts`, `cash-source/api.ts`, `queries.ts`, `hooks.ts`, `components/cash-source-screen.tsx`, `pages/cash-sources-page.test.tsx` |
| 9 | V19: chi tiết yêu cầu loại Đổi tham số kiểm soát, trạng thái Từ chối, thêm câu 4a; khóa mới ở vi và en | H09, E06, E07 | `approval/components/approval-facts.tsx`, `i18n/locales/{vi,en}/approval.json`, `pages/ceo-approvals-page.test.tsx` |
| 10 | (PR B) V13 kiểu dùng chung: lệnh đổi tham số thêm trường bắt buộc phiên bản của lựa chọn X lúc mở; build lại `@finny/shared` | — | `packages/shared/src/control-setting.ts` |
| 11 | (PR B) V13 máy chủ: so phiên bản của X bằng `ControlSettingVersionsService.assertFresh` trước khi rẽ nhánh ghi, sau phép kiểm đề nghị đang chờ (giữ thứ tự của US-16) | H05, H06, E01, E02, E03, R20 | `control-settings.service.ts` (+spec), `dto/control-setting.dto.ts` (+spec), `finny_be/test/control-settings-versions.e2e-spec.ts`; các e2e khác đang gọi lệnh này thêm trường mới |
| 12 | (PR B) V13 trình duyệt: `ControlSettingsSection` giữ `requiresCeoConfirmation` và phiên bản của X lúc bấm Sửa; hộp gửi phiên bản đó; câu 02 của X hiện ở hộp sửa và hộp gửi (đã có `stale.ceoOption.*`) | E10, E11 | `control-settings-section.tsx`, `parameter-dialog.tsx`, `pages/accounting-policies-versions.test.tsx` |
| 12b | (PR B) MSG-CHUNG-21 khi lý do quá dài gửi thẳng máy chủ: hai mã `CONTROL_REASON_TOO_LONG`, `POLICY_REASON_TOO_LONG`; DTO không còn tự chặn độ dài ô lý do | E25, E26, R21 đến R25 | `packages/shared/src/{api-error,accounting-policy}.ts`, `control-settings.service.ts`, hai DTO, `policy-error-text.ts`, hai hộp, locale vi và en, test đi kèm |
| 13 | Chạy trình duyệt ở pháp nhân ngừng hoạt động, có bước Back (L-004) | H12 | — |

## Quyết định kỹ thuật

- V13 làm bằng phiên bản (`updatedAt`) của lựa chọn X, không thêm mã lỗi hay câu mới: máy chủ ném `CONTROL_SETTING_CHANGED` với khóa của X, trình duyệt đã có câu "Lựa chọn của Tổng giám đốc ... đã được ... đổi lúc ...". Hệ quả: X bị đổi rồi đổi lại cùng giá trị cũng làm lệnh bị từ chối. Phương án khác nếu BA chọn "làm theo lựa chọn lúc lưu": máy chủ trả về nhánh đã đi, trình duyệt chọn toast theo đó; khi ấy việc 10 đến 12 đổi, E01, E02 viết lại.
- Trường mới bắt buộc như `expectedUpdatedAt` của US-16: thẻ trình duyệt cũ còn mở lúc deploy nhận 400, không lưu gì.
- V4, V5 chặn ở trình duyệt theo `activeCompany.isActive` của phiên (cách của năm tài chính và kỳ); máy chủ đã chặn ở guard và ở `withdraw`, việc 6 thêm test cho chỗ đó (L-001).
- V17 không đổi API danh sách và không làm dòng Ngừng dùng lọt vào danh sách mặc định: màn hình tự đặt bộ lọc khi URL có dấu `linked`. Đường dẫn từ FIN-01 UC 4.5 5a không cần dấu này: máy chủ chỉ nêu nguồn tiền Đang dùng (`user-standing.service.ts:75`).
- V5 câu: sửa trong `findPolicyErrorText` (chỗ dùng chung của màn) thay vì đổi `common.json:42`, vì khóa đó còn được FIN-01, FIN-03, FIN-13 và hộp Khóa kỳ dùng. Nơi bị ảnh hưởng: hộp Sửa tham số, hộp gửi, hộp lựa chọn của Tổng giám đốc, hộp quy chế, xóa quy chế, hộp lựa chọn chính sách, Áp dụng cho năm.
- V27 sửa cả hộp lựa chọn chính sách vì cùng dòng đặc tả. Hộp gửi Tổng giám đốc giữ 500 ký tự (FIN-21 4.9 bước 2).

## Chia hai PR (đã duyệt 28/12/2026)

Cả gói ước khoảng một ngày rưỡi. Đề xuất:

- **PR A, hiển thị và câu báo (khoảng một ngày):** việc 1 đến 9 (trừ 4) và 13. Chỉ sửa frontend; backend chỉ thêm test e2e. Làm được ngay, trừ H08 (câu hỏi 2) và H09 (câu hỏi 3) làm theo Best guess nếu session điều phối đồng ý.
- **PR B, V13 (khoảng nửa ngày):** việc 10 đến 12b. Đổi hợp đồng API (shared, backend, frontend cùng lúc). Làm theo đề xuất câu hỏi 1 (session điều phối cho phép 28/12/2026).

Ranh giới: PR B là nơi duy nhất đụng `packages/shared`, `finny_be/src`. Hai PR cùng sửa `control-settings-section.tsx` và `parameter-dialog.tsx` nên B làm sau A.

## Cần hỏi nguyên văn bản BA

Chưa tạo issue; bảng này gửi session điều phối duyệt (`rules/ba-questions.md`).

| # | Câu hỏi | Bối cảnh | Vì sao phải hỏi | Lựa chọn và đề xuất |
| - | ------- | -------- | --------------- | ------------------- |
| 1 | Lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" đổi giữa lúc mở hộp Sửa tham số và lúc Lưu thì làm gì? | uc-4-07 Tham số bước 3; code rẽ nhánh theo lúc lưu, báo theo lúc mở | Đặc tả im lặng; đoán sai thì hoặc giá trị có hiệu lực mà không qua xác nhận như người dùng tưởng, hoặc mất tệp căn cứ | a) Từ chối, MSG-CHUNG-02 của lựa chọn (đề xuất). b) Làm theo lúc lưu, báo đúng kết quả; khi Bật thành Tắt thì tệp căn cứ bỏ hay giữ ở đâu |
| 2 | Mở bản ghi đích của nguồn tiền Ngừng dùng hiện thế nào? | FIN-21 Bảng 4.9b dòng 10 và UC 4.16 bước 1 "chỉ hiện khi lọc" | Hai câu gặp nhau, không câu nào nói | a) Đặt sẵn bộ lọc Ngừng dùng và chọn dòng (đề xuất). b) Hiện riêng dòng đó trong danh sách mặc định. c) Mở trang chi tiết khác |
| 3 | "Trên màn hình yêu cầu hiện Giá trị cũ vẫn giữ nguyên": màn nào, ai thấy, nguyên văn bản mới nhất? | uc-4-07 dòng 73 | "Màn hình yêu cầu" có thể là chi tiết yêu cầu ở FIN-21 hoặc dòng tham số | a) Chi tiết yêu cầu bị từ chối, mọi người xem được (đề xuất). b) Thêm ở dòng tham số của người đề nghị |
| 4 | Nguyên văn MSG-CHUNG-08 và câu quá dài của mục 2.3 dòng 9 ở bản mới nhất | Bản chép repo còn chữ "công ty"; code màn khác dùng "pháp nhân" | Bản chép cũ hơn bản BA | Dùng câu đang có ở `account.json`, `fiscal-year.json` (đề xuất) |
| 5 | Pháp nhân ngừng hoạt động: nút Sửa của lựa chọn Tổng giám đốc với người không phải Tổng giám đốc ẩn hay tắt mờ? | QT-16.2 a "mọi nút ghi bị ẩn" và bước 2a "nút Sửa bị tắt" | Hai quy tắc cho hai kết quả | Ẩn, giữ câu 2a (đề xuất) |

## Lỗi khác thấy được (không sửa trong story này, chưa có story nhận)

- Nguồn tiền có cùng lỗi V4 theo code (`cash-source-view.ts:100`); bản rà soát không kể. Session điều phối giữ (N7), không làm trong story này.
- Hộp Khóa kỳ, Mở lại kỳ ở pháp nhân ngừng hoạt động vẫn ra câu cũ (`period-error-text.ts:96, 107`); #195 và #200 chưa sửa.
- Yêu cầu của pháp nhân khác pháp nhân đang làm việc (Tổng giám đốc pháp nhân khác quyết theo QT-36.3): "Mở bản ghi đích" mở màn của pháp nhân đang làm việc, nên tham số hiện là của pháp nhân khác và nguồn tiền không tìm thấy (`cash-source-reads.service.ts` lọc theo pháp nhân đang làm việc). Đặc tả chưa nói; cần người quyết có hỏi BA không.
- Mở bản ghi đích của kỳ kế toán chỉ mở danh sách năm, không tới kỳ (`config.ts:29`).
- Rút đề nghị ở màn tham số và màn nguồn tiền không hỏi lại, trong khi FIN-21 4a có hộp hỏi "Rút yêu cầu này?"; uc-4-07 4c không nhắc hộp hỏi. Chưa rõ có phải lỗi.
- FIN-21 6e trong bản chép ghi "Pháp nhân đang ngừng hoạt động. Hãy chờ pháp nhân hoạt động lại", màn xác nhận đang hiện câu có tên pháp nhân (`approval.json:133`). Có thể bản BA mới đã đổi sang MSG-CHUNG-08; cần đối chiếu.
- Dòng nhật ký lúc Tổng giám đốc xác nhận đề nghị đổi tham số không mang lý do của đề nghị (đã ghi ở plan US-16).

## Rủi ro

- Ba nhánh đang mở cùng sửa `parameter-dialog.tsx`, `policy-choice-dialog.tsx`, `control-settings-section.tsx`, `policy-error-text.ts`, `cash-source-view.ts`: cần chốt thứ tự merge trước `/work`.
- PR B: mọi test e2e và test frontend đang gọi lệnh đổi tham số phải thêm trường mới (`control-settings.e2e-spec.ts`, `control-settings-versions.e2e-spec.ts`, `no-role-session.e2e-spec.ts`, `resigned-approvals.e2e-spec.ts`).
