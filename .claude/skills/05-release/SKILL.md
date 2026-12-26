---
name: release
description: >
  Phase 05 — RELEASE. Package evidence và ship with confidence. Chạy toàn bộ TC cases trên real system, sync docs, record harness trace. Chỉ flip story sang DONE khi tất cả non-BYPASS cases PASS. Trigger: /release <path/US-*.md>
---

OUTPUT LANGUAGE: Vietnamese free text, English YAML/enums/commands/paths.
Enum values giữ tiếng Anh: PASS, FAIL, BYPASS, PENDING, DONE, DRAFT, REGRESSION.

## Overview

Purpose: "Package evidence and ship with confidence"
Input: reviewed + approved code từ Review phase
Method: chạy toàn bộ TC cases trên real system, sync docs, record proof
Output: DONE story (all PASS) hoặc DRAFT (any FAIL) + harness trace
Tagline: "Proof, not memory."

## Execution Modes

- **Browser mode** — story có UI surface: **BẮT BUỘC dùng skill `playwright-cli`** qua wrapper `.claude/bin/pw` (headed Chrome, không phải browser trong VS Code) để test UI thật. KHÔNG dùng curl/fetch để "giả lập" UI — phải drive browser thật, click đúng theo TC steps. Gọi `Skill(playwright-cli)` trước khi test browser.
- **Integration mode** — API-only (server routes): real HTTP calls tới dev server, no mocks
- **Mixed** — cả hai modes cho story phức tạp (API qua HTTP + UI qua pw)

Skill tự chọn mode dựa theo TC file header. Nếu ambiguous: hỏi user.

### Browser mode — nguyên tắc bắt buộc (hook enforce, xem `.claude/rules/shared/browser-testing.md`)

1. **URL gốc:** mặc định `http://localhost:3000/<locale>` (vd. `/vi`). Nếu app cần query params (auth token, tenant…) mà prompt `/release` chưa kèm link đầy đủ → **hỏi user trước khi mở browser**, không tự bịa params.
2. Seed rồi mở:
   ```bash
   .claude/bin/pw set-url '<URL đầy đủ user đưa>'
   .claude/bin/pw open '<URL đầy đủ user đưa>'        # tự thêm --browser=chrome --headed --profile=<root>/chrome-profile
   ```
3. **Mọi navigation sau đó dùng `pw goto <path-hoặc-url>`** — pw tự append params đã nhớ cho origin đó. Không `reload` về URL trần, không điều hướng bằng JS (`location.href=`), không mở tab mới bằng URL không params.
4. Sau mỗi bước, nếu output `Page URL:` thiếu params (app redirect làm rơi params) → hook cảnh báo → `pw goto` lại URL đầy đủ ngay rồi mới tiếp tục TC.
5. Chạy `pw` từ workspace root; `chrome-profile/` và `.playwright-cli/` chỉ được tồn tại ở root. Không bao giờ dùng `--extension`.

## Pre-flight

Browser mode: xác nhận có URL (mục trên) + dev server đang chạy (`npm run dev` ở workspace root).
Integration mode: chạy sanity probe trước (1 safe GET hoặc SELECT 1).
Dirty environment (unique constraint, leftover record) → STOP, báo user reset thủ công.
Không auto-clean, không silently mutate identifiers.

## Ordered Checkpoints (re-runnable)

### Checkpoint A — Run TC cases (lần release đầu: tất cả; release lại: case bị ảnh hưởng và case mới)

**Không bao giờ halt trên FAIL đầu tiên. Chạy hết tất cả.**

Run order: HAPPY → EDGE → ERROR

**Release lại (story đã release trước đó, code đổi sau):** chỉ chạy các case bị ảnh hưởng và các case mới, không chạy lại toàn bộ file TC.

- Trước khi chạy, đối chiếu diff từ lần release trước (commit, file, route, màn hình, câu báo đổi) với cột `Nhánh` và nội dung từng dòng TC. Lập danh sách case chạy lại, mỗi case kèm một dòng lý do.
- Gồm: mọi case `PENDING` (case mới, case vừa bỏ BYPASS); case mà luồng, câu báo, quyền hay dữ liệu nó kiểm bị diff đụng tới; case của màn hình dùng chung vừa sửa.
- Ảnh của case chạy lại: chụp đè lên ảnh cũ của case (giữ tên cũ nếu bước chụp không đổi), hoặc chụp tên mới rồi xóa ảnh cũ của case đó. Trước Checkpoint B, đối chiếu thư mục `artifacts/` với cột `Ảnh` và mục `## Ảnh chụp`: ảnh không còn dòng nào trỏ tới thì xóa (`git rm` nếu đã commit), để thư mục chỉ còn bằng chứng của lần chạy hiện tại.
- Case không bị đụng giữ nguyên kết quả `PASS` và ảnh cũ. Case không còn áp dụng thì `BYPASS` kèm lý do (đã làm ở /work hoặc làm ở Checkpoint C).
- Report ghi rõ: số case chạy lại, số case giữ kết quả cũ, danh sách case chạy lại kèm lý do.

TC dạng bảng (story có `sources`): mỗi dòng của bảng là một case. Bước thực hiện lấy từ luồng của file use case mà `sources` trỏ tới, cộng phần riêng ở cột `Điều kiện và thao tác`; so với cột `Kết quả mong đợi`. Câu báo ghi bằng mã nhánh ("câu báo 3a") thì đối chiếu với nguyên văn ở luồng ngoại lệ của use case.

Browser mode: `pw` (playwright-cli wrapper), click đúng theo steps, so sánh UI với expected_result. Mỗi case bắt đầu bằng `pw goto` tới page của case (params tự giữ).
Integration mode: exact HTTP request từ case, check real response + side effects (DB, queue, logs).

Mỗi case ghi lại:
- PASS: outcome match expected_result, test-result-note: ""
- FAIL: outcome khác expected, test-result-note: [triệu chứng cụ thể — cái gì thấy, không phải đoán nguyên nhân]
- BYPASS: chỉ carry forward từ existing BYPASS — không set mới ở đây

Ảnh chụp: theo mục "Ảnh chụp làm bằng chứng" dưới đây, cho cả case PASS lẫn FAIL.

### Ảnh chụp làm bằng chứng (Browser mode, bắt buộc)

Chụp bằng `pw screenshot --filename=docs/features/[group]/US-[id]-[name]/artifacts/<tên>.png`. Tên ảnh: `<ID case>-buoc-<n>-<việc ngắn, không dấu>.png`, ví dụ `E03-buoc-2-cau-bao-trung-so-hieu.png`; ảnh không gắn case thì thay ID case bằng `man-hinh`, `vai-tro` hoặc `kich-thuoc`.

| Trường hợp | Chụp gì |
| --- | --- |
| Mỗi case PASS | Một ảnh ở bước có kết quả cần kiểm: câu báo hiện ra, dòng mới được chọn sẵn, nút bị ẩn hoặc ô chỉ xem |
| Mỗi case FAIL | Ảnh lúc lỗi, kèm ảnh bước ngay trước đó |
| Màn hình mới của story, lần đầu chạy | Ảnh toàn trang (`--full-page` nếu trang dài) ở trạng thái mặc định, trạng thái rỗng và trạng thái lỗi, để so với Figma |
| Kiểm theo vai trò | Cùng một màn hình với vai trò đủ quyền và vai trò chỉ có quyền Xem, mỗi vai trò một ảnh |
| Kiểm ở kích thước cửa sổ cố định | Một ảnh mỗi kích thước đã kiểm; xong thì trả cửa sổ về kích thước đầy đủ |

Không chụp: màn hình đăng nhập, ảnh có mật khẩu, token hay số tài khoản đầy đủ của người thật. Dữ liệu trong ảnh là dữ liệu test.

### Checkpoint B — Write results to disk

Update `TC-[id]-[name].md`: test-result + test-result-note per case.
TC dạng bảng: ghi `PASS` / `FAIL` / `BYPASS` vào cột `Kết quả`, tên ảnh của case vào cột `Ảnh` (đường dẫn tương đối `artifacts/<tên>.png`, nhiều ảnh cách nhau dấu phẩy); ảnh màn hình, vai trò, kích thước ghi ở mục `## Ảnh chụp` dưới bảng, mỗi dòng một ảnh kèm một câu nói ảnh cho thấy gì; triệu chứng của case FAIL và lý do BYPASS ghi ở mục `## Ghi chú kết quả` dưới bảng (`- R02: ...`), case PASS không có ghi chú.
Stamp `Last run: YYYY-MM-DD` ở đầu file.
Không chỉnh steps/expected_result/precondition ở đây (đó là Checkpoint C).
Nếu write fail → STOP, báo user.

### Checkpoint C — Sync docs to shipped reality

**US-[id]-[name].md:**
- Acceptance criteria/steps không match code đang ship → update in place
- Behavior mới được add mà story chưa mention → thêm vào acceptance criteria
- Story khuôn ngắn (có `sources`): giữ đúng khuôn, không thêm mục Validation / Evidence / Harness Delta vào story. Code lệch biểu đồ trong `sequences.md` → sửa biểu đồ hoặc báo user, không để hai bên lệch nhau
- Pure refactor không có observable effect → giữ nguyên
- Thêm `Last synced: YYYY-MM-DD` ở cuối file

**TC-[id]-[name].md:**
- expected_result/steps/precondition không match reality → update, rồi re-run case đó ngay trong pass này
- Missing case cho behavior mới → thêm (HAPPY/EDGE/ERROR appropriate), run ngay
- Case không còn applicable → BYPASS với note, không xóa
- Giữ ordering và append-only numbering

### Checkpoint D — Regression smoke

Check adjacent stories từ `docs/features/index.md` và group index.
Nếu git diff plausibly ảnh hưởng → chạy 1 happy-path per adjacent story.
Ghi `regression_risk: LOW | MEDIUM | HIGH` trong report.

### Checkpoint E — Update indexes

- `docs/features/[group]/index.md`: refresh row (case count, TC link, status)
- `docs/features/index.md`: refresh nếu cần
- Verify bidirectional links

### Checkpoint F — Compute verdict + flip status

Đọc từ TC file (không từ memory):

```
tất cả non-BYPASS = PASS  → story.status = DONE
bất kỳ FAIL nào           → story.status = DRAFT (kể cả regression của story DONE)
```

Update status field trong `US-[id]-[name].md`. Reflect trong cả 2 index files.
DONE story regression → drop to DRAFT + tag REGRESSION trong report.

### Checkpoint G — ⬡ Harness: Persist evidence

**Nếu DONE:**

```bash
node .claude/harness/harness.js story update \
  --id "US-[id]-[name]" \
  --status implemented \
  --e2e 1 \
  --evidence "All non-BYPASS TC cases PASS — YYYY-MM-DD"
```

**Nếu DRAFT:**

```bash
node .claude/harness/harness.js story update \
  --id "US-[id]-[name]" \
  --status in_progress
```

Record execution trace:

```bash
node .claude/harness/harness.js trace \
  --summary "Ran [N] TC cases for US-[id]-[name]: [N] PASS [N] FAIL [N] BYPASS — [DONE|DRAFT]" \
  --outcome [completed|partial|failed] \
  --story "US-[id]-[name]" \
  --agent claude \
  --actions "run-manual-tests,sync-docs,update-indexes,flip-status" \
  --read "US-[id]-[name].md,TC-[id]-[name].md" \
  --changed "TC-[id]-[name].md,US-[id]-[name].md" \
  --friction "[pain points hoặc 'none']"

node .claude/harness/harness.js score-trace
```

Outcome mapping: tất cả PASS → `completed` · có FAIL → `partial` · environment blocked → `blocked`

**Tasky (soft):** theo `rules/tasky.md`. Story DONE và code đã merge vào `develop` (kiểm bằng git) → chuyển task ở trường `tasky` sang In review. DONE nhưng chưa merge → giữ In Progress, ghi trong report là chờ merge. Có FAIL → giữ In Progress và `add_comment` liệt kê case FAIL kèm triệu chứng. Không chuyển sang Done.

> Harness hoặc Tasky lỗi không block report — tiếp tục Checkpoint H.

### Checkpoint H — Release report

```
RELEASE Report
─────────────────────────────────
Story:            US-[id]-[name]
Mode:             Browser | Integration | Mixed
Story status:     DONE | DRAFT
Previous status:  DRAFT | DONE
Verdict:          PASS | FAIL

TC results:
  Passed:         N
  Failed:         N
  Bypassed:       N
  Regression risk: LOW | MEDIUM | HIGH

Docs synced:
  Story updated:     yes | no
  TC cases edited:   [TC IDs] | none
  TC cases added:    N new
  Indexes updated:   yes | no

Tasky:            TASK-[n] → In review | In Progress (chờ merge vào develop | có FAIL)

⬡ Harness:
  Story status:   implemented | in_progress
  Trace id:       [N]
  Trace score:    [N]/3

Checkpoints: A B C D E F G H I

Details:
  TC-[id]-H01 (happy_path): PASS
  TC-[id]-E01 (edge_case):  PASS
  TC-[id]-R01 (error_case): FAIL — [triệu chứng tiếng Việt]
```

Nếu có FAIL: list từng FAIL với symptom + file location. Không auto-fix code. Report và stop.
Nếu regression: tag REGRESSION ở đầu report.

### Checkpoint I — Session Summary (impact report)

**Hỏi user trước khi chạy:**

> Bạn có muốn sinh Session Summary (HTML impact report) cho session này không? [Y/n]

- Nếu user trả lời **n / no / không** → skip checkpoint, ghi "Session Summary: skipped by user" vào report.
- Nếu user trả lời **y / yes / có** (hoặc Enter mặc định) → tiến hành:

```bash
node .claude/skills/session-summary/scripts/collect.js --feature "US-[id]-[name]"
```

Xử lý stdout/exit code:
- `NO_CHANGES:` (exit 3) → skip, ghi "No changes detected" vào report.
- `OK: wrote <RUN_DIR>/data.json` → đọc `<RUN_DIR>/data.json`, làm **Stage 2 analysis** (xem skill session-summary), rồi:

```bash
node .claude/skills/session-summary/scripts/render.js --run <RUN_DIR>
```

Báo user đường dẫn HTML để review trước khi commit. KHÔNG tự mở browser.

> Checkpoint I là soft — lỗi ở đây không block release. Ghi chú vào report nếu fail.

## Rules

- Bộ test e2e của backend không chạy ở phase này: user tự chạy sau. Release report ghi "e2e backend: chưa chạy". Story vẫn lên DONE khi mọi TC non-BYPASS PASS, và task Tasky vẫn theo quy tắc thường (In review khi code đã merge vào `develop`).

- Không halt trên FAIL đầu tiên — chạy hết tất cả
- Browser mode: chỉ `pw`, headed Chrome, URL đầy đủ từ user, giữ query params trên mọi page (hook enforce)
- Không mocks, không stubs, không fake data
- Integration mode không auto-clean environment
- DONE là earned, không phải granted
- Default branch detected dynamically (`git symbolic-ref`, không hardcode)
- Ordered checkpoints A→B→C→D→E→F→G→H→I (re-runnable — crash safety)
- Không auto-fix production code
- Không auto-commit
- Harness Checkpoint G là soft (non-blocking)
- Session Summary Checkpoint I là soft (non-blocking)
