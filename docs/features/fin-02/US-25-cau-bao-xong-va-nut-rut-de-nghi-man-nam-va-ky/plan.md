# Plan: câu báo xong, nút Rút đề nghị, câu mở năm (chưa có mã Tasky)

Trạng thái: đã sửa code 28/12/2026. Nhánh `fix/fin-02-year-screen-notices`, xếp trên nhánh của US-14 (PR #200). Việc 7 làm ở nhánh `fix/fin-02-period-reason-too-long`, PR riêng xếp trên.

| # | Dòng | Việc | TC | File (`finny_fe/src/features/`) |
| - | --- | --- | --- | --- |
| 1 | V6 | Thao tác xong, hoặc Kiểm tra sổ khớp, thì bỏ câu lỗi của thao tác trước; giữ câu nhắc 3e và câu sổ bị sửa ngoài Finny của kỳ khác | H01, E01, E02, E08, E09 | `fiscal-year/components/accounting-period-screen.tsx`, `fiscal-year/use-period-actions.ts` |
| 2 | V11 | Câu xong gọi `showToast` ngay trong hàm xử lý, không qua `useEffect`. Câu mở năm gọi trước khi chuyển trang: Toast nằm trên router nên vẫn còn ở màn danh sách kỳ, và không ghi vào trạng thái của địa chỉ | H03 đến H06, E03, E04, R01 | `fiscal-year/components/fiscal-year-screen.tsx` |
| 3 | V11 | Như việc 2 cho tài khoản và xuất Excel; thao tác xong bỏ cả câu lỗi của lần xuất trước | H02, H07, E05, E06, R04 | `account/components/account-screen.tsx`, `account/use-account-export.ts` |
| 4 | T6 | Nút theo `canWithdraw` của API và công ty đang hoạt động, như bảng kỳ | H08, H09, R02, R03 | `fiscal-year/components/fiscal-year-row-actions.tsx`, `fiscal-year-table.tsx` |
| 5 | T10 | Thêm khóa `dialog.openFirstLockedDescription` | H10, E07 | `fiscal-year/components/fiscal-year-form-dialog.tsx`, hai file locale |
| 6 | V5 (phần kỳ) | Pháp nhân ngừng hoạt động: dùng câu chung `company.inactiveNotice` thay câu cũ | R05, R06 | `fiscal-year/period-error-text.ts` |
| 7 | Mục 2.3 dòng 9 | Bỏ `@MaxLength` ở DTO, kiểm trong service và trả `PERIOD_LOCK_REASON_TOO_LONG`; nhánh cần Tổng giám đốc giữ mã của hộp gửi chung | R07, R08 | `finny_be/src/modules/period-locks/`, `fiscal-year/period-error-text.ts`, `schemas.ts` |

Thời gian 5 giây là `TOAST_DURATION_MS` có sẵn của mindra-ui. Backend của việc rút không đổi: `POST /approvals/:id/withdraw` không đòi quyền riêng, chỉ nhận người đề nghị (người khác nhận 404, hoặc 403 `ApprovalNotRequester` nếu là người quyết định).

Rủi ro: PR #195 cùng sửa `account-screen.tsx`, có thể xung đột vài dòng. Khi gộp: giữ `onNotice={handleNotice}` và không đưa lại nhánh `exportedCount`. Phần của #196 đã gộp sẵn trên nhánh này.
