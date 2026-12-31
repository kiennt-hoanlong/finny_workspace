# Plan: Lịch sử thay đổi của một bản ghi, phần dùng chung

Đặc tả đối chiếu: `finny-tai-lieu-ba/docs/r0-fin-21/03-lich-su-thay-doi.md@9fdb4da`, `02-tra-cuu-nhat-ky.md@9fdb4da` (bước 6, A4), `quy-tac.md@9fdb4da`, `00-tong-quan.md@9fdb4da`. Rà code trên nhánh `feature/TASK-1399/fin-21-spec-plan` (`1b4c32c3`), ngày 30/12/2026, đọc tĩnh.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Hợp đồng dùng chung: một mốc là một dòng nhật ký, có danh sách trường đã đổi, bảng so sánh, cờ ẩn giá trị, nhãn mốc tệp, cờ bản ghi đã xóa; build lại `@finny/shared` | — | `packages/shared/src/record-history.ts`, `audit-log.ts` |
| 2 | Luật dựng mốc: gom các trường của một dòng vào một mốc; danh sách thao tác được hiện (D5); mốc Xóa; nhãn "Gắn tệp", "Sửa tệp", "Gỡ tệp"; bảng so sánh; mốc không có giá trị | H01, H02, H04, H07, H08, E01, E02, E03, E09 | `finny_be/src/modules/audit-log/record-history.rules.ts`, `user-history.rules.ts`, `role-history.rules.ts` và các tệp `.spec.ts` |
| 3 | Service: thêm nhóm dòng Liên kết tệp; xét quyền xem giá trị từng mốc theo phân hệ và pháp nhân của dòng; suy phân hệ cho dòng cũ; số che; không trả IP, thiết bị, mã truy vết | H03, H09, E05, R05, R08 | `record-history.service.ts`, `finny_be/src/modules/access-control/permissions.service.ts` (chỉ gọi) |
| 4 | Sáu nơi gọi truyền người xem; DTO trả lời; sửa e2e đang có theo mốc mới | H05, H06, H10, E06, E26, R09 | `users/user-history.service.ts`, `companies/company-directory.service.ts`, `departments/department-tree.service.ts`, `employees/employee-reads.service.ts`, `roles/role-definitions.service.ts`, `accounts/account-reads.service.ts`, `finny_be/test/*.e2e-spec.ts` |
| 5 | Route mới mở từ màn Nhật ký: Xem FIN-21, lọc dòng theo pháp nhân được thấy, bản ghi đã xóa, bản ghi con mở lịch sử bản ghi cha, kiểm tham số | H11, H14, H15, E08, E14, E15, E16, E25, R04, R06, R07, R10, R11, R12, R13, R14, R15, R16 | `finny_be/src/modules/audit-log/` (controller của US-02, service mới `audit-record-history.service.ts`, DTO), `finny_be/test/audit-record-history.e2e-spec.ts` |
| 6 | Frontend dùng chung: schema zod, bảng mốc gom theo lần thao tác, mở bảng so sánh tại chỗ, câu MSG-CHUNG-56, câu E1, bàn phím, cây truy cập | E04, E07, E10, E11, E12, E13, R01 | `finny_fe/src/lib/schemas.ts`, `finny_fe/src/features/record-history/` |
| 7 | Sáu nơi dùng: năm hàm `history-format.ts`, `account-view.ts`; chữ tiếng Việt và tiếng Anh | E27, E37 | `finny_fe/src/features/{user,role,company,department,employee}/history-format.ts`, `features/account/account-view.ts`, `finny_fe/src/i18n/locales/{vi,en}/*.json` |
| 8 | Khung lịch sử ở màn Nhật ký: nút "Xem lịch sử bản ghi", khung bên phải, `api.ts`, `queries.ts`, hook; câu A3 | H12, H13, H16, E17, E18, E19, E20, E21, E22, E23, E24, R02, R03, R17, R18, R19, R20 | feature nhật ký của US-02 (`finny_fe/src/features/audit-log/`, tên theo plan của US-02) |
| 9 | Liên story và hồi quy: chạy nhóm Liên story và danh sách ở mục Hồi quy của file TC; sửa test tự động đang có theo hợp đồng mới; không sửa file TC của story trước | H17, H18, H19, E38, E39, E40, E41, E42, R21 | test đang có của FIN-01, FIN-02, FIN-03, FIN-13 |
| 10 | `/release`: ba bề rộng, hai ngôn ngữ, Chrome | E28, E29, E30, E31, E32, E33, E34, E35, E36 | thư mục `artifacts/` của story |

Thứ tự phụ thuộc: việc 5 và 8 cần route đọc nhật ký, chi tiết dòng và bảng nhãn trường của US-02; việc 3 cần cách đọc số che của US-01. Hai story đó chưa vào `develop` thì cherry-pick theo `git-workflow.md`.

## Biểu đồ tuần tự (BA không vẽ)

```mermaid
sequenceDiagram
  actor U as Người xem
  participant FE as Giao diện
  participant BE as Máy chủ
  participant DB as audit_logs
  U->>FE: Mở phần Lịch sử thay đổi (trang chi tiết) hoặc bấm "Xem lịch sử bản ghi" (màn Nhật ký)
  FE->>BE: GET lịch sử (from, to, page, upTo)
  alt Quyền: thiếu Xem bản ghi (trang chi tiết) hoặc thiếu Xem FIN-21 (màn Nhật ký)
    BE-->>FE: 403, ghi một dòng Bị từ chối
  else Chính
    BE->>DB: dòng của bản ghi, bản ghi con, Liên kết tệp; chỉ thao tác làm đổi dữ liệu
    loop từng mốc
      alt E3: thiếu Xem ở phân hệ của mốc, tại pháp nhân của mốc
        BE-->>BE: bỏ giá trị trước, giá trị sau
      end
    end
    BE-->>FE: 20 mốc mới nhất, tổng số mốc, cờ bản ghi đã xóa
    alt E2: chưa lọc, không có mốc
      FE-->>U: "Chưa có thay đổi nào"
    else E1: có lọc, không có mốc
      FE-->>U: "Không tìm thấy kết quả phù hợp"
    else A3: bản ghi đã xóa
      FE-->>U: câu A3, mốc trên cùng là Xóa
    else A1: hơn 20 mốc
      FE-->>U: nút "Xem thêm"
    end
    opt A2: dòng không có người thao tác
      FE-->>U: "Hệ thống"
    end
  end
  opt Lỗi tải
    FE-->>U: MSG-CHUNG-35 và nút "Tải lại"
  end
```

## Quyết định kỹ thuật

Chỗ ghi **cần duyệt** là chỗ chủ dự án phải chốt trước `/work`.

- **D1, chủ dự án đã chốt ngày 31/12/2026: theo đặc tả, gom một lần lưu thành một mốc.** Một mốc là một dòng nhật ký (một lần thao tác trên một bản ghi), không còn là một trường đã đổi. Giữ bảng năm cột của Figma 823:12096 (Thời điểm, Người thao tác, Việc, Trước, Sau); lần thao tác đổi nhiều trường thì các trường xếp thành nhiều dòng trong cùng một mốc. Lý do: UC-03 bước 2 ghi "tóm tắt các trường đã đổi" cho mỗi mốc và bước 3 mở bảng so sánh của một mốc; A1 đếm 20 mốc. Hệ quả: số mốc của năm màn FIN-01 giảm; TC-06 H34, E39 không chạy lại, thay bằng H04, H06, E06 của file TC này. Phương án khác: giữ mỗi trường một dòng, bấm dòng nào cũng mở bảng so sánh của lần thao tác đó (không đổi hành vi đã qua QC, nhưng "20 mốc" lệch nghĩa với đặc tả). Đang hỏi BA ở Q1.
- **D2.** Bảng so sánh mở tại chỗ, ngay dưới mốc, không mở hộp thoại: phần lịch sử của phòng ban và vai trò đã nằm trong hộp thoại, khung ở màn Nhật ký cũng là hộp, nên không lồng hộp. Dữ liệu bảng so sánh đi cùng trả lời của danh sách mốc, không thêm route.
- **D3.** Mốc không có giá trị (Đổi mật khẩu, Cấp mật khẩu tạm, Gỡ khóa tạm) và mốc bị ẩn giá trị theo E3 không mở được bảng so sánh.
- **D4, cần thống nhất với session US-06.** Dòng Liên kết tệp được nhận ra bằng loại đối tượng Liên kết tệp và `objectId` dạng `<loại bản ghi>:<mã bản ghi>:<mã tệp>`, đọc theo tiền tố như dòng ô quyền của vai trò đang làm (`role:cell`). US-04 chỉ đọc; nơi ghi là US-06, US-08. Dòng `JOURNAL_ENTRY_ATTACHMENT` đang có của bút toán do US-05, US-06 xử lý.
- **D5.** Thay danh sách loại trừ hiện nay (`NOT_CHANGES`: Bị từ chối, Khóa tạm) bằng danh sách thao tác được hiện của bước 1 (STT 1 đến 6, 8 đến 11, 17, 18, 23). Ba thao tác code đang có mà đặc tả mới không liệt kê (`UNPOST`, `REVERSE`, `APPROVE`) giữ trong danh sách được hiện, vì chúng làm đổi dữ liệu và chức năng đã code thì không gỡ; `LEDGER_MISMATCH`, `JOB_FAILED` không hiện.
- **D6.** Dòng cũ không có `module`: suy phân hệ từ loại đối tượng bằng một bảng ở `@finny/shared` (US-02 cũng cần bảng này cho cột Phân hệ; hai story dùng chung một bảng).
- **D7.** Ở màn Nhật ký, chi tiết dòng và bảng so sánh là hai vùng dưới danh sách trên cùng trang (US-02, khung Figma 1667:211141); khung lịch sử mở bên phải. Khung giữ bằng state của trang, không đưa vào địa chỉ: tải lại trang thì khung đóng. Khung dựng bằng `Dialog` của mindra-ui canh phải (mindra-ui chưa có thành phần khung trượt), nên có sẵn giữ tiêu điểm, Esc và nút "Đóng".
- **D8, chủ dự án đã chốt ngày 31/12/2026: mở từ màn Nhật ký thì hiện mốc gán, gỡ vai trò và ẩn giá trị khi thiếu quyền; vẫn hỏi BA (Q2).** Route mới `GET /audit-record-history` (đường dẫn riêng: đặt dưới `/audit-logs` thì `/audit-logs/:seq` của US-02 nhận nhầm) đòi Xem FIN-21 tại pháp nhân đang làm việc, và chỉ trả mốc của các pháp nhân người xem có Xem FIN-21 cùng mốc Dùng chung (test-plan.md, mục 3.2). Bản ghi ngoài phạm vi và bản ghi không có: cùng trả 200 không mốc nào. Với người dùng, các lần gán, gỡ vai trò ở lối này lọc theo Xem FIN-21, giá trị theo E3.
- **D9.** Quyền xem giá trị xét ở máy chủ cho từng mốc; mốc bị ẩn thì trả lời không chứa giá trị. Trên trang chi tiết, nhánh này kiểm bằng dòng dựng thẳng của phân hệ khác (R08); dữ liệu thật có ở US-05 (đối tác).
- **D13, thêm khi `/work`, cần chủ dự án biết.** Trên trang chi tiết, dòng cùng phân hệ với ô Xem mà route đã xét thì không ẩn giá trị, dù dòng ghi ở pháp nhân khác pháp nhân đang làm việc. Lý do: nếu xét E3 theo pháp nhân của từng dòng thì Tổng giám đốc Hoàn Long đang xem được lịch sử pháp nhân Mindra (TC-07 H29, đã qua QC) sẽ mất hết giá trị, trong khi trang chi tiết Mindra vẫn hiện đủ thông tin cho người đó. Dòng của phân hệ khác (tệp của FIN-13, thiết lập theo pháp nhân của đối tác ở US-05) vẫn xét ô Xem riêng. Lối mở từ màn Nhật ký xét E3 đầy đủ theo từng dòng.
- **D10.** Bản ghi đã xóa: máy chủ tra bảng của loại bản ghi; không còn thì trả cờ để hiện câu A3. Trong sáu loại, xóa được là phòng ban, hồ sơ nhân viên, tài khoản kế toán.
- **D11.** Không có migration: chỉ mục `(objectType, objectId, seq)` đã có. Nếu E26 không đạt 1 giây vì đọc theo tiền tố, thêm chỉ mục `text_pattern_ops` trong một migration riêng và báo lại.
- **D12.** Tên trường ở bảng so sánh: sáu loại hiện có dùng nhãn đang có ở `history-format.ts`; loại khác dùng bảng nhãn của US-02 (issue #131).

Cơ chế dùng chung của `lessons.md`: màn Nhật ký nằm dưới `SessionGate` có sẵn, khung không tự kiểm phiên (L-004); mọi lần đọc đi qua `readView` và `useKeptRead` đang có trong `RecordHistoryPanel`, không viết nhánh `isError` (L-029, L-039); lỗi đọc dùng `HistoryFailure` có nút "Tải lại" (L-012). Không dùng `useFormLeave`, `LeaveGuard`, `ReadGateDialog`, `ChoiceReadNotice`, `refreshAfterWrite`, `useOpenDialog`, `LimitedInput`: story không có biểu mẫu, ô chữ, lệnh ghi hay hộp tự đọc trước khi mở.

## Tình trạng sau /work (31/12/2026)

- Đã làm: việc 1 đến 7 và phần dùng chung của việc 8 (khung bên phải `AuditRecordHistoryDialog`, `api.ts`, `queries.ts`, `hooks.ts` trong `features/record-history`).
- Nút "Xem lịch sử bản ghi" đã gắn vào vùng chi tiết dòng của màn Nhật ký (`features/audit-log/components/audit-log-detail.tsx`, hook `use-record-history-format.ts` chọn cách đặt chữ theo loại bản ghi), sau khi lấy thêm code frontend của US-02 (đầu nhánh `164ceded`). Dòng không có bản ghi bị tác động thì không có nút (R18). Còn thiếu: `formatKey` cho loại bản ghi chưa có bảng trường, chờ bảng nhãn trường của US-02 (issue #131); trong lúc chờ bảng so sánh của các loại đó hiện tên trường thô.
- Code lấy về bằng cherry-pick (chỉ phần code): US-01 `3f877e41`; US-02 `d85ca052`, `0a60d2a9`, `a3c9306c`, `0b8774ed`, rồi `0a677654`, `1a75679c`, `f2f752b0`, `f1ec478b`, `e1d71fb2`, `aaccf969`, `164ceded`. Một commit nối hai phần này cho biên dịch được (tên thao tác Đăng xuất và loại đối tượng Nhật ký truy cập trong bảng tên của US-02). PR của US-01 và US-02 nên merge trước.
- Review: reviewer độc lập, vòng 1 FAIL (một lỗi nặng: tệp căn cứ của pháp nhân ngoài phạm vi làm lộ mã pháp nhân ở route mới; đã sửa, thêm case R22), vòng 2 PASS. Góp ý nhỏ còn để lại: tiêu đề khung thiếu tên khi khoảng ngày lọc hết mốc của bản ghi chỉ có dòng bản ghi con; chưa có test frontend riêng cho hai nhánh mới của danh sách lịch sử tài khoản; dòng Liên kết tệp không ghi pháp nhân cần xét lại khi chốt D4.
- E2E backend: đã chạy trên Postgres và Redis dựng tại chỗ, không có kho tệp giả lập. `audit-record-history.e2e-spec.ts` 25/25 đạt; các bộ `user-history`, `companies`, `departments`, `roles`, `accounts`, `employees`, `prior-leavers`, `audit-log*`: 588 đạt, 11 trượt, cả 11 đều thuộc nhóm tệp căn cứ của pháp nhân và trượt vì thiếu kho tệp giả lập. Cần chạy lại trên bộ docker đầy đủ.

## Đặc tả đổi từ 9fdb4da sang 764e741 (FIN-21 v2.51, đọc ngày 31/12/2026)

| Chỗ đổi | Nguồn | US-04 xử lý |
| --- | --- | --- |
| Bảng loại bản ghi có phần Lịch sử thay đổi ở Release 0; bút toán dùng "Lịch sử sửa", kỳ dùng nút "Lịch sử" đã có | `03-lich-su-thay-doi.md@764e741`, đầu tệp; issue #130 (phương án B) | Sáu loại của US-04 đều nằm trong bảng. Loại khác mở từ màn Nhật ký: route mới đã đọc được dòng của mọi loại |
| Danh sách thao tác đổi dữ liệu thành "STT 1 đến 11, 17, 18, 23, 26" (thêm Duyệt, Ghi đảo) | UC-03 bước 1 | Đã có: D5 giữ `APPROVE`, `REVERSE` trong danh sách được hiện |
| "Tiêu đề hiện tên hiện tại của bản ghi." | UC-03 bước 2; issue #137 | Đã có: tiêu đề khung lấy tên hiện tại |
| "Tên trong từng mốc, kể cả tên bản ghi con, giữ đúng lúc ghi, trừ vai trò" | UC-03 bước 2; `quy-tac.md`, dòng "Bản ghi bị tác động"; issue #137 | **Chưa khớp, cần chủ dự án quyết.** Giá trị là chữ (họ tên, tên phòng ban của chính bản ghi) đã giữ đúng lúc ghi. Giá trị là bản ghi khác (trưởng phòng, phòng ban cấp trên, pháp nhân mặc định, kế toán trưởng, ngân hàng) đang lưu mã và hiện tên hiện tại, như TC-06 E29 đã qua QC. Muốn giữ tên lúc ghi phải sửa mọi nơi ghi để lưu thêm tên; dòng cũ không có tên nên vẫn hiện tên hiện tại |
| Dòng để trống cột Phân hệ: ai có Xem FIN-21 và thấy dòng đều xem được giá trị | `quy-tac.md`, dòng "Xem giá trị trước, giá trị sau" | Đã làm ở lối mở từ màn Nhật ký (E44) |
| Giá trị bị ẩn thì tóm tắt của mốc cũng không hiện giá trị | Issue #139 (phương án A) | Đã có (R06) |
| Dòng chữ xám dưới bộ lọc đổi chữ; ô lọc Bản ghi bị tác động dẫn tới "Xem lịch sử bản ghi" | `02-tra-cuu-nhat-ky.md@764e741` | Thuộc US-02 |

Q1 (cách trình bày tóm tắt), Q3 (nút ở dòng không có bản ghi và dòng của bản ghi con), Q4 (mốc Thêm của vai trò nạp sẵn): bản 764e741 không nói thêm; giữ cách làm chủ dự án đã cho phép.

## Bug QC và hành vi đang có trên cùng màn

| Task hoặc bản sửa | Hành vi đã đặt | Commit, PR | Story này |
| --- | --- | --- | --- |
| TASK-1358 | Lịch sử của người dùng và vai trò; bảng năm cột; mỗi trường đổi một dòng (TC-06 H34); câu "Không có thay đổi nào trong khoảng ngày đã chọn" khi lọc không ra (TC-06 E33) | PR #177 (`4d443351`) | Đổi hai điểm theo đặc tả mới nhất: gom trường vào mốc (UC-03 bước 2, 3; D1, chờ duyệt) và câu E1 "Không tìm thấy kết quả phù hợp" (UC-03 E1). Phần còn lại giữ |
| Issue #129 (BA trả lời 25/12/2026) | 20 mốc, nút "Xem thêm" dưới dòng cuối, đúng 20 thì không có nút, đổi khoảng ngày về 20 mốc đầu, ở cả năm màn | PR #177 | Giữ; chỉ đổi đơn vị đếm theo D1 |
| TASK-1459 | Khoảng ngày ngược: bỏ lọc theo ngày, hiện đủ mốc, hai ô giữ ngày đã nhập (TC-06 R29, E89, E90) | `d278ad42`, PR #253 | Giữ, khớp UC-03 bước 2 |
| Rà soát 28 và 29/12/2026 | Đọc lại bị lỗi thì giữ các mốc đang có, báo lỗi bên dưới (TC-06 R53, TC-07 R45, TC-08 R48, TC-09 R84) | `7d338c14` | Giữ, dùng cho cả khung mới |
| TASK-1360 | Tổng giám đốc mở trang quản trị viên mà không có ô Xem thì không có phần lịch sử (TC-06 H42, H46) | PR #207 | Giữ |
| TASK-1419 | Đổi họ tên tài khoản tới hồ sơ nhân viên; lịch sử hiện tên hiện tại (TC-06 H63, E51; X1) | bản sửa ngày 29/12/2026 | Giữ, chạy lại X1 |
| TASK-1463 | Mã nhân viên chuẩn hóa rồi mới lưu, lịch sử ghi mã đã chuẩn hóa (TC-09 H103) | `1742d165` | Giữ |
| TC-08 E79 | Vai trò nạp sẵn không có mốc Thêm | PR #177 | Giữ; UC-03 bước 4 ghi mốc dưới cùng là Thêm, đang hỏi BA ở Q4 |

Không tìm thấy case hay commit nào mang mã TASK-1384 trong repo; phần "20 mốc và Xem thêm" mà story và test-plan gắn với mã này nằm ở các case của TASK-1358 và issue #129.

## Bảng ảnh hưởng

Tìm bằng `git grep` các tên `RecordHistoryService`, `RecordHistoryPanel`, `HISTORY_PAGES`, `IRecordHistoryEntry`, `recordHistoryPageSchema`, `RecordHistoryQueryDto`.

| Nơi bị chạm | Dùng gì | Story | Case kiểm |
| --- | --- | --- | --- |
| Trang chi tiết người dùng, thẻ Lịch sử thay đổi (`user-history.tsx`, `user-detail-tabs.tsx`; `users.controller.ts`, `user-history.service.ts`) | Khung chung, service chung, bản ghi con là lần gán, gỡ vai trò | FIN-01 US-06 | H01, H02, H04; hồi quy TC-06 |
| Màn Vai trò và quyền, hộp Lịch sử thay đổi (`role-history-dialog.tsx`, `role-actions.tsx`; `roles.controller.ts`) | Khung chung trong hộp thoại, bản ghi con là ô quyền | FIN-01 US-08 | H01, H02, E26; hồi quy TC-08 |
| Trang chi tiết pháp nhân, thẻ Lịch sử thay đổi (`company-history.tsx`, `company-detail.tsx`; `companies.controller.ts`) | Khung chung trong thẻ, bản ghi con là tệp căn cứ | FIN-01 US-07 | H01, H02, E04, R08, E31 đến E33; hồi quy TC-07 |
| Cây phòng ban, hộp Lịch sử thay đổi (`department-history-dialog.tsx`, `department-actions.tsx`; `departments.controller.ts`) | Khung chung trong hộp thoại | FIN-01 US-07 | H01, H03, H08, E34 đến E36; hồi quy TC-07 |
| Trang chi tiết hồ sơ nhân viên, thẻ Lịch sử thay đổi (`employee-history.tsx`, `employee-detail.tsx`; `employees.controller.ts`) | Khung chung trong thẻ, số che | FIN-01 US-09 | H01, H05, H06, H07, H09; hồi quy TC-09 |
| Hệ thống tài khoản, khung chi tiết tài khoản (`account-history.tsx`, `account-detail-panel.tsx`, `account-view.ts`; `accounts.controller.ts`) | Service chung và kiểu trả lời chung; danh sách riêng, không dùng khung chung | FIN-02 US-01 | H01, E02, E37, R09; test `accounts-versions.test.tsx` |
| Tab Lượt đăng nhập (`access-review/use-attempt-days.ts`) | Chỉ dùng chung kiểu `IHistoryRange` ở `src/lib`; story không sửa kiểu này | FIN-01 US-08 | Không sửa; TC-08 E106 chạy lại nếu `src/lib` bị đụng |
| Lịch sử sửa bút toán, lịch sử khóa và mở lại kỳ (`journal-entry-reads.controller.ts`, `period-locks.controller.ts`) | Route `:id/history` riêng, không dùng service chung | FIN-13, FIN-02 US-05 | Không chạm; US-05 quyết cách nối |
| Màn Nhật ký, chi tiết dòng | Nút và khung mới đặt trong màn của US-02; dùng chung bảng nhãn trường và bảng phân hệ theo loại đối tượng | FIN-21 US-02 | H12 đến H16, E18 đến E24 |
| Số cá nhân đọc ra ở dạng che | Cách đọc của US-01 thay `maskPersonalNumber(decrypt(...))` nếu US-01 đổi | FIN-21 US-01 | H09 |
| Test dùng chung | `test-utils/msw/history-fixtures.ts`, `fixtures.ts`, `fin01-tables.ts`, `finny_be/test/support/history.ts`, `schemas.ts` | — | Sửa theo hợp đồng mới ở việc 4, 6 |

## Case liên story đề xuất

Theo lời dặn của chủ dự án ngày 31/12/2026, case liên story chạy được ngay ở story này đã ghi vào file TC, nhóm Liên story (X-a là H18, X-b là H19). Ba dòng X-c, X-d, X-e cần story khác xong trước nên để lại làm đề xuất cho file TC của story đó; session này không tạo `TC-lien-story.md`.

| Mã đề xuất | Story | Điều kiện và thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| X-a | US-02, US-04 | Kế toán trưởng có Xem FIN-01-HR: ở màn Nhật ký mở dòng sửa phòng ban, "Xem lịch sử bản ghi", "Đóng", rồi "Mở bản ghi" và mở hộp Lịch sử thay đổi ở cây phòng ban | Hai nơi cùng số mốc, cùng thứ tự, cùng giá trị |
| X-b | US-01, US-02, US-04 | Một dòng đổi số CCCD: xem ở chi tiết dòng nhật ký, ở khung lịch sử, ở thẻ lịch sử của hồ sơ | Ba nơi cùng dạng che 4 chữ số cuối, không nơi nào có nút "Hiện" |
| X-c | US-06, US-08, US-05, US-04 | Gắn, sửa thông tin, gỡ một tệp ở đối tác | Lịch sử đối tác có ba mốc "Gắn tệp", "Sửa tệp", "Gỡ tệp" đúng thứ tự, đọc được bằng khóa của D4 |
| X-d | US-05, US-04 | Đối tác có dòng thiết lập theo pháp nhân của MDR; người chỉ có Xem FIN-03 ở HL mở lịch sử ở trang chi tiết | Mốc của MDR hiện, giá trị là MSG-CHUNG-56 (E3 trên trang chi tiết với dữ liệu thật) |
| X-e | FIN-01 US-06, US-08, US-04 | Quản trị viên gán vai trò cho một người; Kế toán trưởng mở màn Nhật ký, mở lịch sử của người đó | Mốc gán có mặt theo trả lời của Q2; quản trị viên thấy cùng mốc ở trang chi tiết người dùng |

## Yêu cầu chung của phân hệ

Theo `00-tong-quan.md@9fdb4da`, bảng Yêu cầu chung.

| Dòng | Áp dụng thế nào |
| --- | --- |
| 1. Giờ Việt Nam | Đã có nhờ `composeHistoryRange` (lọc ngày theo UTC+7) và `formatVnDateTime`; H04, hồi quy TC-06 E30 |
| 2. Quy ước giao diện chung | Đã có nhờ mindra-ui và khung chung; làm riêng ở việc 6: câu "Không tìm thấy kết quả phù hợp" khi lọc không ra (R01) |
| 3. Trình duyệt, bàn phím | Chỉ cam kết Chrome; bàn phím làm riêng ở việc 6 và 8 (E11, E20) |
| 4. Tệp tối đa 20 MB | Không áp dụng: story không tải tệp |
| 5. Việc chạy theo lịch | Không áp dụng: story không có job; chỉ hiện mốc do job ghi (H05) |
| 6. Ghi nhật ký cùng giao dịch; 7 ngày và 50 dòng của màn Nhật ký | Không áp dụng: story không ghi; lịch sử theo A1 là 20 mốc, khác 50 dòng (E25 kiểm không ghi dòng nào) |
| 7. Đang tải, mất kết nối | Đã có nhờ `readView`, `useKeptRead`, `HistoryFailure`; R19, E23. MSG-CHUNG-34 và thanh tiến độ tệp không áp dụng |
| 8. Nút của biểu mẫu và hộp thoại | Khung là hộp xem chi tiết nên dùng nút "Đóng" (H13); MSG-CHUNG-37 và hộp báo trùng tệp không áp dụng |
| 9. Hai người cùng làm | Không áp dụng cho lệnh ghi; phần đọc khi có người khác vừa sửa: E08 |
| 10. Nút "Đang xử lý…" | Không áp dụng: danh sách nút của dòng này không gồm nút nào của story; "Xem thêm" khóa trong lúc tải, đã có |
| 11. Ô nhập chữ nhiều dòng | Không áp dụng: story không có ô chữ |

## Câu hỏi cho BA

Chủ dự án chốt ngày 31/12/2026: chỉ Q2 gửi BA (issue #139); Q1 (phần trình bày), Q3, Q4 không gửi BA, làm theo đề xuất của dev và cho chạy `/work`.

- Q1: phần tóm tắt của mốc viết thành câu "tên trường: giá trị trước thành giá trị sau" hay giữ ba cột Việc, Trước, Sau như Figma 823:12096. Phần đơn vị mốc không hỏi nữa: chủ dự án đã chốt ở D1.
- Q2: mở lịch sử người dùng từ màn Nhật ký thì các lần gán, gỡ vai trò lọc theo Xem FIN-01 (bước 1) hay theo Xem FIN-21 kèm E3 (D8). Đã thành issue #139 ở finny-tai-lieu-ba (31/12/2026); trong lúc chờ làm theo D8.
- Q3: nút "Xem lịch sử bản ghi" ở dòng không có bản ghi bị tác động, và ở dòng của bản ghi con.
- Q4: vai trò nạp sẵn không có mốc Thêm (bước 4).
- Đang chờ sẵn: issue #130 (loại bản ghi có Lịch sử thay đổi), issue #131 (tên tiếng Việt của trường), issue #137 (Lịch sử thay đổi có giữ tên bản ghi lúc ghi qua cột `objectLabel` như màn Nhật ký không; trong lúc chờ hiện tên hiện tại).

## Chỗ story cần sửa (báo session điều phối, không tự sửa)

- `in_scope` ghi tài khoản kế toán "màn tài khoản chưa hiện": khung chi tiết tài khoản đang hiện danh sách lịch sử riêng (`account-history.tsx`), không có ô ngày và "Xem thêm". US-04 giữ danh sách đó chạy với hợp đồng mới (E37); đổi sang khung chung thuộc US-05.
- `feasibility.gaps` dẫn TASK-1384: repo không có case nào mang mã này.
- `sources.figma`: page FIN-21 của file `7PUbmoUj7hNky7AcbRKt8d` ghi "ĐÃ CHUYỂN sang file Finny R0 23/12 — không sửa"; chưa có mã file mới nên chưa tra được khung của bảng so sánh và khung bên phải. Ở 1440, phần chưa có khung so theo câu chữ đặc tả và ba khung FIN-01 đã vẽ.
- `depends_on`: thêm US-01 (đọc số ở dạng che) và điểm nối D4 với US-06.

## Ước lượng số session /work

Hai session, mỗi session gồm `/work`; `/release` chạy ở session thứ hai:

1. Backend và `@finny/shared`: việc 1 đến 5, sửa e2e đang có.
2. Frontend, hồi quy FIN-01, `/release`: việc 6 đến 10.

Thêm một session nếu US-02 chưa vào `develop` lúc làm việc 5 và 8 (phải dựng tạm hoặc chờ cherry-pick), hoặc nếu chủ dự án chọn phương án khác ở D1.
