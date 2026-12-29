# Bàn giao: FIN-01 "hai người sửa cùng lúc" (tạm, xóa trước khi đưa lên nhánh chung)

Nguồn: `finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e`, mục 6 dòng 7, 12, 23; mục 7.1 (MSG-CHUNG-02, 03, 04, 10); mục 7.2 điểm 3. Máy chủ đã xong và đã kiểm; giao diện chưa làm, type-check frontend đang đỏ vì mã lỗi đổi. Không đổi schema.

## Máy chủ trả gì

`RECORD_CHANGED`: `mentions` = [loại, tên, phần hai, họ tên, vai trò, giờ]; `RECORD_CHANGED_BY_YOU`: [loại, tên, phần hai, giờ]. Vai trò trống: câu không nêu vai trò. Họ tên trống: "Hệ thống". Chính người đó gửi lại cùng nội dung, hoặc bấm lại cùng nút: thành công như lần đầu, ghi một lần.

| Bản ghi | Loại, tên | Bản đọc phải gửi | Việc người khác vừa làm xong (MSG-CHUNG-04) |
| --- | --- | --- | --- |
| Người dùng | `USER`, họ tên | `updatedAt` (như cũ) | `USER_LOCKED`, `USER_NOT_LOCKED` |
| Pháp nhân | `COMPANY`, mã | `updatedAt` (như cũ) | `COMPANY_STATUS_CHANGED` (mới) |
| Phòng ban | `DEPARTMENT`, mã | `updatedAt` (như cũ) | `DEPARTMENT_STATUS_CHANGED` (mới), cả ở `deactivate/checks` |
| Hồ sơ nhân viên | `EMPLOYEE`, mã nhân viên | Sửa: `updatedAt` (như cũ). **Mới, bắt buộc:** `updatedAt` trong body của ghi nhận, sửa nghỉ việc và làm việc lại, sửa ngày làm việc lại; `?updatedAt=` khi hủy nghỉ việc, hủy làm việc lại | `EMPLOYEE_STATE_CHANGED` |
| Ma trận quyền | `ROLE_PERMISSION`, tên hiển thị | `version` (như cũ), cả ở `preview` | không có |
| Gán, gỡ vai trò | `USER_COMPANY_ROLE`, họ tên, pháp nhân | **Mới, bắt buộc:** `expectedRoles` (các vai trò đang giữ khi mở trang) | `ROLE_ALREADY_ASSIGNED`, `ROLE_NOT_ASSIGNED` |

Mã đã bỏ: `COMPANY_CHANGED`, `DEPARTMENT_CHANGED`, `EMPLOYEE_CHANGED`. `USER_CHANGED`, `ROLE_CHANGED` còn trong `api-error.ts` nhưng máy chủ không trả nữa: bỏ cùng lúc sửa giao diện. `DEPARTMENT_REMOVED`, `EMPLOYEE_REMOVED` (#251) giữ nguyên, nhưng chính người đã xóa bấm Xóa lại thì thành công. Việc 00:00 chỉ đánh dấu "đã xét nghỉ việc" thì không còn đổi `updatedAt`.

## Giao diện còn thiếu (#250 đã vào develop 331076b7, nhánh này còn đứng trên 23fc468c: rebase trước)

- `i18n/locales/{vi,en}/common.json`, `recordName`: "Người dùng {{name}}", "Pháp nhân {{name}}", "Phòng ban {{name}}", "Hồ sơ nhân viên {{name}}", "Ma trận quyền của vai trò {{name}}", "Vai trò của {{name}} tại {{detail}}". Câu dựng bằng `findStaleRecordText` (`lib/stale-record-text.ts`).
- `features/company/format.ts`, `features/department/format.ts`: thay mã đã bỏ; mã trạng thái mới hiện "Việc này vừa được người khác làm. Hãy tải lại trang".
- `features/employee`: `rehire-dialog.tsx`, `resignation-dialog.tsx`, hai lệnh hủy (`api.ts`, `hooks.ts`) gửi `updatedAt`; `employee.json`: bỏ `EMPLOYEE_CHANGED`, `EMPLOYEE_STATE_CHANGED` đổi thành câu MSG-CHUNG-04.
- `features/role`: gửi `expectedRoles`; `REFUSALS_WITHOUT_DESIGN` (`format.ts`) đang nuốt lời từ chối của ma trận và gán vai trò, làm trước. `features/user/format.ts`: `STALE_ACCOUNT_CODES`.
- Hộp mở từ trang cũ, tiêu điểm sau khi bị từ chối: theo cách của FIN-02 (`lib/use-focus-after-send.ts`).
- Test phải sửa: `pages/departments-page.test.tsx`, `features/employee/format.test.ts`.

## Case và ảnh

Thêm case vào TC-06 (người dùng), TC-07 (pháp nhân, phòng ban), TC-08 (ma trận, gán và gỡ), TC-09 (hồ sơ nhân viên, việc 00:00), kèm bảng đối chiếu từng câu và bảng ảnh hưởng ở `plan.md`; sửa case đổi kỳ vọng: TC-06 E03, R21, H13; TC-07 E33, R64, R72; TC-09 R82, E78; ghi chú H17 của FIN-02 US-02; tổng số ở `index.md`.

Ảnh trên ứng dụng thật, ghi tên ảnh vào case: mỗi loại bản ghi câu MSG-CHUNG-02, 03 và một ảnh bấm lại cùng nội dung; MSG-CHUNG-04 của khóa tài khoản, pháp nhân, phòng ban, gán vai trò; hồ sơ bị việc 00:00 đổi ("Hệ thống"). Chụp thêm R153, R155 của FIN-02 TC-03 (vai trò trong câu báo của #252).

## Dựng dữ liệu thử

`setUpGroup` (`finny_be/test/support/actors.ts`) cho bộ dữ liệu cài đặt; `registerAt(app, pháp nhân, [vai trò], { name })` thêm người thứ hai; mẫu của từng tình huống ở `test/fin01-record-versions.e2e-spec.ts`, `test/fin01-hr-versions.e2e-spec.ts`. Trên màn hình: hai trình duyệt đăng nhập hai người, cùng mở một biểu mẫu, người thứ hai lưu trước. Chạy e2e:

`E2E_DATABASE_URL="postgresql://finny:finny@localhost:55432/finny_test?schema=public" E2E_REDIS_URL=redis://localhost:56379/0 pnpm --filter finny-be test:e2e "/(fin01-.*)\."`

## Rà soát

Lượt 1 phần máy chủ: 9 góp ý, đã sửa (mã thừa `USER_CHANGED`, `ROLE_CHANGED` bỏ cùng giao diện). **Chưa có lượt 2**: phiên mới cho rà lại máy chủ cùng giao diện. Đánh dấu nghỉ việc của hồ sơ chưa nối tài khoản nay là một câu lệnh, không có test riêng cho hai việc cùng lúc. Sau khi sửa: unit 3.258 đạt, e2e liên quan 548 đạt (chưa chạy toàn bộ e2e).

## Đưa lên nhánh chung

Khi `fix/bugs-20261229` đã có #250, #251, #252: gộp một commit `fix(<phạm vi>): ...`, chạy lại lint, type-check, test, reviewer PASS, rồi `git push origin HEAD:fix/bugs-20261229`. Không force push, không mở PR.
