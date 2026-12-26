---
name: review
description: >
  Phase 04 — REVIEW. Independent code review trước khi Release: đọc diff của feature và đối chiếu với US/TC, biểu đồ tuần tự, security và rules của Finny. Không chạy lint/test/build (đó là quality gate của /work và việc của /release). Được /work gọi tự động qua reviewer subagent (embedded mode); gọi thủ công khi muốn re-review. Trigger: /review <path/US-*.md>
---

OUTPUT LANGUAGE: Vietnamese free text, English code/commands/paths/enums.

## Overview

Purpose: một người đọc độc lập soát code của story, để người viết không tự chấm bài mình.
Input: code đã qua quality gate của Work phase (lint, type-check, test, build, i18n đã xanh).
Method: **chỉ đọc** — diff, US, TC, plan, đặc tả nguồn, rules. Không dựa trên trí nhớ người implement.
Outcome: PASS → /release · FAIL → /work fix (tự động nếu đang trong Review loop của /work)

**Review không chạy test.** Lint, type-check, unit test, build và i18n check do `/work` chạy ở quality gate (test e2e của backend do user tự chạy sau, không thuộc gate) ngay trước khi gọi review, và chạy lại sau mỗi lần fix. Chạy TC case trên hệ thống thật là việc của `/release`. Reviewer chỉ dùng lệnh đọc: `git diff`, `git log`, `grep`, đọc file.

## Hai mode

| Mode | Ai chạy | Khi nào | Khác biệt |
|---|---|---|---|
| **Embedded** | `reviewer` subagent (`.claude/agents/reviewer.md`) do `/work` spawn | Tự động sau quality gate của /work, lặp tới PASS | Chỉ report, kết thúc bằng block `REVIEW_VERDICT`. Không sửa code, không harness. |
| **Standalone** | Main agent khi user gõ `/review` | User muốn re-review, hoặc code không qua /work | Có thêm Step 2 harness decision + Step 4 handoff. Vẫn nên spawn `reviewer` subagent để giữ tính độc lập; main agent tổng hợp. Code chưa qua quality gate của /work → nói rõ trong handoff, không tự chạy gate. |

Trong cả hai mode: review là **read-only** với production code.

## Step 0 — Context

Đọc đúng phần của story, không đọc rộng hơn:

- US + TC + plan.md của story.
- Story có `sources` (khuôn ngắn): file use case và biểu đồ trong `sequences.md` được trỏ tới, cùng các dòng quy tắc được dẫn mã (grep `rules.md`). Không đọc use case khác, không đọc phân hệ khác.
- Rules theo file trong diff:
  - `finny_be/**` → `security-backend.md`, `docs/conventions.md` mục 3, `docs/operations.md` mục 5 nếu có migration
  - `finny_fe/**` → `security-frontend.md`, `react.md`, `react-conventions.md`, `docs/conventions.md` mục 4
  - mọi file → `code-style.md`, `testing.md`, `shared/naming-conventions.md`, `shared/git-workflow.md`

Lấy diff của **toàn bộ feature** (không chỉ commit cuối):

```bash
DEFAULT_BRANCH=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null | sed 's@^origin/@@')
BASE=$(git merge-base HEAD "$DEFAULT_BRANCH")
git diff "$BASE" --stat
git diff "$BASE"            # bao gồm working tree chưa commit
```

## Step 1 — Code Review Dimensions

**A. Đúng yêu cầu**

- Từng acceptance criterion trong US có code làm đúng việc đó? Từng TC case có đường code tương ứng?
- Story có `sources`: đi lần lượt từng mũi tên và từng nhánh `alt` / `opt` của biểu đồ tuần tự trong phạm vi. Mỗi bước phải thấy trong code, đúng thứ tự khi thứ tự có ý nghĩa (ví dụ thứ tự kiểm khi đăng nhập). Thiếu bước, sai thứ tự, hoặc code làm khác biểu đồ mà `plan.md` không ghi lý do = critical.
- Tác dụng phụ mà biểu đồ nêu có đủ không: ghi nhật ký, kết thúc phiên, gửi email hoặc thông báo, hỏi lại mật khẩu.
- Bảng coverage của TC: mỗi ô cấm của ma trận trạng thái × thao tác có case, và backend chặn ô đó trong cùng câu lệnh ghi (`updateMany` có điều kiện trạng thái hoặc trong `serializable`), không chỉ ẩn nút trên màn hình. Ô cấm không có case, hoặc chỉ chặn ở frontend = critical. Đối tượng có trong code mà không có trong bảng coverage (trường nhập, trạng thái, phụ thuộc ngoài mới) = minor.
- Code làm thêm hành vi không có trong US = minor (critical nếu mở thêm quyền hoặc endpoint).

**B. Security**

Backend (`security-backend.md`):
- Route mới có JWT mặc định; `@Public()` phải có lý do. Phân quyền đúng vai trò và đúng pháp nhân; kiểm quyền sở hữu trong service, không chỉ ở guard.
- Không nhận `role`, id pháp nhân hay id người dùng từ input công khai để gán quyền.
- DTO đủ `class-validator`; path param có `ParseUUIDPipe`; query có giới hạn. Không `$queryRawUnsafe`.
- Response không lộ cột nội bộ: service trả view có `select` liệt kê cột. `passwordHash` chỉ qua `UserCredentialsService`, bảng `sessions` chỉ qua `SessionsService`.
- Đăng nhập: không lộ email nào có tài khoản (cùng câu báo, cùng thời gian), bộ đếm sai và khóa hoạt động cả với email không tồn tại.
- Không log mật khẩu, token, dữ liệu cá nhân; trường nhạy cảm mới có trong danh sách redact. Dữ liệu cá nhân của nhân viên (CCCD, mã số thuế, BHXH, số tài khoản) được mã hóa khi lưu và che khi trả về.
- Secret và cấu hình đọc qua `ConfigService`, khai trong `env.schema.ts`.

Frontend (`security-frontend.md`):
- Token chỉ nằm trong cookie httpOnly; không localStorage, không URL, không log.
- Route của `server/` kiểm input bằng zod `safeParse`. `src/` không import từ `server/`.
- Chuyển hướng sau đăng nhập đi qua `getSafeRedirectPath()`.

**C. Quy tắc backend của Finny** (`docs/conventions.md` mục 3)

- Controller → Service → Prisma; controller không chứa logic, không gọi Prisma.
- Lỗi nghiệp vụ: `AppException(status, EApiErrorCode.X, message)`; mã mới nằm trong `packages/shared/src/api-error.ts`.
- **Không "đọc, kiểm tra, rồi ghi" bằng các câu lệnh rời.** Dùng unique index, `updateMany` có điều kiện, hoặc `prisma.serializable(tx => ...)`. Trong callback chỉ dùng `tx`; không gửi mail, ghi Redis hay hash mật khẩu trong đó. Vi phạm = critical.
- Thay đổi phải cùng thành công hoặc cùng thất bại (ví dụ đổi vai trò và kết thúc phiên) nằm chung một transaction.
- Migration: chỉ thêm (bảng, cột nullable hoặc có default, index); xóa hay đổi tên cột chia hai release; không sửa migration đã merge. Ràng buộc viết tay trong SQL có ghi chú ở `schema.prisma`.
- Mọi lời gọi ra ngoài process có thời gian chờ; không tự gửi lại lệnh ghi.
- Email trong DTO dùng `@EmailField()`. Route trả body có `@ApiEnvelope` và `@ApiErrors`.
- Module chỉ dùng service mà module khác export; không tự truy vấn bảng của module khác.

**D. Quy tắc frontend của Finny** (`CLAUDE.md`, `docs/conventions.md` mục 4)

- Luồng component → `hooks.ts` → `queries.ts` → `api.ts` → `apiClient`; mọi response có schema zod.
- Chiều import `pages → features → components → lib`; dùng feature qua `@/features/<tên>`.
- Dữ liệu server do TanStack Query giữ (key factory, invalidate sau mutation); không chép vào Zustand hay `useState`. Mutation không đặt `retry`.
- Form dùng react-hook-form với schema zod. Giá trị tính được thì tính khi render, không `useState` + `useEffect`.
- Mọi chữ hiển thị qua `t()`, khóa có ở mọi locale. Màu dùng `var(--mindra-*)`. CSS Modules, không Tailwind.
- Enum và hằng số lấy từ `@finny/shared`; rẽ nhánh lỗi theo `code` bằng `hasErrorCode`.
- Dùng component có sẵn của `@mindra-ui` và `@/components/common` trước khi viết mới.
- Không `eslint-disable`, `@ts-expect-error`, `as any`, `as unknown as X`; không nới giới hạn trong `eslint.config.mjs`.
- Đổi hợp đồng API → `packages/shared`, DTO backend, `schemas.ts`, `api.ts`, `queries.ts` đổi cùng nhau.

**E. Test** (`testing.md`) — đọc test, không chạy

- Mỗi acceptance criterion có test tự động. Logic mới không có test = critical.
- Quy tắc dựa vào database hoặc Redis để đúng (unique, transaction, `updateMany` có điều kiện, bộ đếm, hai request cùng lúc) có test e2e trong `finny_be/test/`. Thiếu = critical.
- Test e2e đọc response qua schema zod trong `test/support/schemas.ts`, tự tạo dữ liệu riêng, không dựa vào thứ tự chạy.
- Test kiểm hành vi, không kiểm cách cài đặt. Không mock database trong test e2e. Không có test bị `skip` hay bị xóa để cho qua.

**F. Chất lượng code** (`code-style.md`, `shared/naming-conventions.md`)

- Tên kiểu `I*`, `T*`, `E*`; biến boolean `is/has/should*`; hàm xử lý sự kiện `handle*`; file kebab-case.
- Không lặp code đã có trong `@finny/shared`, `src/lib`, `common/`. Hàm nhỏ, một việc.
- Không code bị comment, không `console.*`. Comment và commit tiếng Anh.

## Step 2 — ⬡ Harness decision (standalone mode only)

Có architectural decision đáng kể → `harness.js decision add` + viết `docs/decisions/NNNN-[title].md` (template `.claude/harness/templates/decision.md`). Embedded mode: chỉ ghi `DECISION_SUGGESTED: <title>` trong MINOR để main agent xử lý.

## Step 3 — Verdict (bắt buộc đúng format)

```
REVIEW_VERDICT: PASS | FAIL
ROUND: <n>
CRITICAL:
  - [C1] <file>:<line> — <issue> — <why critical> — <fix hint>
MINOR:
  - [M1] <file>:<line> — <note>
```

- **FAIL** ⇔ ≥ 1 CRITICAL. Critical = security; sai hoặc thiếu so với US/TC/biểu đồ; "đọc, kiểm tra, rồi ghi" không an toàn; migration phá tương thích; lộ cột nội bộ; chữ hiển thị hardcode hoặc thiếu khóa i18n; logic mới không có test; thiếu test e2e cho quy tắc dựa vào DB/Redis; dùng `eslint-disable` / `@ts-expect-error` / `as any` để cho qua.
- **PASS** = không critical; MINOR là notes non-blocking (style, naming nhỏ, gợi ý refactor).
- Mỗi issue phải có `file:line` cụ thể. Không có issue mơ hồ kiểu "nên xem lại".
- Nghi một hành vi sai mà đọc code không chắc → ghi thành issue kèm đầu vào cụ thể gây lỗi, để `/work` viết test tái hiện. Không tự chạy test để kiểm.
- Round n > 1: đầu block CRITICAL/MINOR ghi trạng thái từng issue round trước: `[C1] FIXED` / `[C1] STILL OPEN — <lý do>`.

## Step 4 — Handoff (standalone mode)

```
REVIEW complete
Verdict: PASS | FAIL — N critical, N minor
⬡ Harness: decision add (nếu có)

Next: /release <path/US-*.md>        [PASS]
OR:   /work <path/US-*.md> để fix    [FAIL — /work sẽ tự chạy lại review loop]
```

## Rules

- Review là independent — check against US/TC/biểu đồ/rules, không phải memory
- Review không chạy lint, test, build hay i18n check; không mở app, không mở trình duyệt
- Security review không bao giờ bị skip
- Không sửa production code trong Review — chỉ report (fix thuộc /work)
- Diff luôn lấy từ merge-base với default branch (dynamic, không hardcode main/develop)
- Không auto-commit
