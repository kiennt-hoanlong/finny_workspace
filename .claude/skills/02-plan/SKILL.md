---
name: plan
description: >
  Phase 02 — PLAN. Dùng sau khi Spec được PO approve (blocking questions resolved). Break down work: viết TC file (Definition of Done) + implementation plan. Hard-stop nếu US còn blocking questions. Trigger: /plan <path/US-*.md>
---

# Phase 02 — PLAN

## Overview

**Purpose:** Break down work with DoD and scope.

**Inputs:** Approved US-[id]-[name].md — không còn blocking questions chưa resolve.

**Outputs:**
- A) `TC-[id]-[name].md` — Definition of Done (test cases)
- B) `docs/features/[group]/US-[id]-[name]/plan.md` — implementation breakdown

**Hard-gate:** Không bắt đầu Work phase nếu thiếu MỘT TRONG HAI output trên.

**DoD concept:** TC file = Definition of Done. Story đạt `DONE` khi Release phase pass TẤT CẢ non-BYPASS TC cases.

**OUTPUT LANGUAGE:** Nội dung tự do viết bằng **tiếng Việt có dấu**. Giữ tiếng Anh cho YAML keys, enum values, paths, commands, section headings, IDs.

---

## Flow at a glance

```
1. Load + sanity-check US file
2. Write TC file (DoD)
3. Write plan.md (implementation breakdown)
4. ⬡ Harness story update in_progress
5. Update indexes
6. Handoff → /work
```

---

## Steps (detailed)

### Step 1 — Load and sanity-check US file

- Đọc toàn bộ `US-[id]-[name].md`
- Story có `sources` (khuôn ngắn): đọc đúng các file và mục được trỏ tới (file use case, biểu đồ trong `sequences.md`, các dòng quy tắc được dẫn mã). Đó là nơi có bước thực hiện, câu báo và dữ liệu để viết TC; story không chép lại. Không đọc phần khác của đặc tả
- Kiểm tra `## Open questions for PO`: không có blocking question chưa resolve
  - Nếu còn blocking question: **STOP** → output:
    ```
    STOP: Resolve blocking PO questions trước, rồi re-run /plan
    ```
- Kiểm tra `feasibility.verdict`: không phải `BLOCKED`
  - Nếu `BLOCKED`: **STOP** → output:
    ```
    STOP: Story có verdict BLOCKED — không thể plan. Quay lại /explore-story.
    ```

---

### Step 2 — Write TC file (Definition of Done)

**Path:** `docs/features/[group]/US-[id]-[name]/TC-[id]-[name].md`

Chọn định dạng theo story: story có `sources` (khuôn ngắn) → **TC dạng bảng**. Story không có `sources`, hoặc story đã có TC file dạng khối → **TC dạng khối**. Không đổi định dạng của TC file đã có.

#### TC dạng bảng (story có `sources`)

Cả file là phần đầu và một bảng. Mỗi case một dòng.

```markdown
Last run: PENDING
Last synced: YYYY-MM-DD

<!-- Mode: UI (Browser) | Backend (Integration) | Mixed -->
<!-- Nguồn: [file use case], [sequences.md#anchor] -->

[Tùy chọn, tối đa 3 dòng: dữ liệu dựng sẵn dùng chung cho nhiều case — tài khoản, pháp nhân, URL]

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | Chính | [trạng thái ban đầu và dữ liệu nhập của riêng case này] | [thứ quan sát được: màn hình, status code, dòng DB] | PENDING | |
| E01 | 3b    | ... | ... | PENDING | |
| R01 | 2b    | ... | ... | PENDING | |
```

Quy tắc:

- **ID** ngắn trong file (`H01`, `E01`, `R01`); ID đầy đủ là `TC-[id]-[name]-H01`. Xếp HAPPY, rồi EDGE, rồi ERROR. Tiền tố đã nói loại case, không ghi `type`.
- **Nhánh**: mã nhánh của biểu đồ hoặc mã quy tắc mà case kiểm (`Chính`, `3a`, `QT-05`), nằm trong ngoặc cuối acceptance criterion tương ứng của story.
- **Điều kiện và thao tác**: chỉ phần riêng của case (trạng thái ban đầu, dữ liệu nhập, ai thao tác). Các bước chung đã có ở luồng của use case, không chép lại.
- **Kết quả mong đợi**: thứ kiểm được, gồm cả tác dụng phụ (dòng ghi thêm, phiên bị kết thúc, tin gửi đi). Câu báo ghi bằng mã nhánh ("câu báo 3a"), không chép nguyên văn.
- **Kết quả**: `PENDING` / `PASS` / `FAIL` / `BYPASS`.
- **Ảnh**: để trống ở plan; `/release` điền đường dẫn ảnh chụp của case (xem "Ảnh chụp làm bằng chứng" ở skill 05-release). Case chạy bằng API không có ảnh.
- Ghi chú chỉ cho case FAIL hoặc BYPASS, đặt dưới bảng: mục `## Ghi chú kết quả`, mỗi dòng `- R02: [triệu chứng hoặc lý do]`. Không có thì không có mục này.
- Ô trong bảng không xuống dòng. Case cần nhiều hơn một ô ngắn để tả thì tách thành hai case.

#### TC dạng khối (story không có `sources`)

Viết theo cấu trúc 3 sections bắt buộc:

```markdown
Last run: PENDING
Last synced: YYYY-MM-DD

<!-- Mode: UI (Browser) | Backend (Integration) | Mixed -->

## HAPPY

### TC-[id]-[name]-H01
- type: happy_path
- test-result: PENDING
- test-result-note: ""

**Steps:**
1. [Actor-facing action — click, type, HTTP call, etc.]
2. ...

**Expected result:** [Observable output — toast, status code, DB row, log line]

---

## EDGE

### TC-[id]-[name]-E01
(cùng cấu trúc, type: edge_case)

---

## ERROR

### TC-[id]-[name]-R01
(cùng cấu trúc, type: error_case)
```

- **Steps:** actor-facing actions (click, type, HTTP call) — KHÔNG phải internal code
- **Expected result:** observable output (toast, status code, DB row, log line)

#### Append mode (change request — story đã có TC file)

- **CHỈ thêm** cases mới, dùng số tiếp theo trong chuỗi hiện có, theo đúng định dạng file đang dùng.
- **KHÔNG** sửa hoặc xóa cases đã có.
- Cases không còn applicable: đánh `BYPASS` kèm ghi chú lý do bằng tiếng Việt.

#### Quy tắc chung cho mọi case

- **ID prefix:** `H` = HAPPY, `E` = EDGE, `R` = ERROR
- Mọi case mới ở trạng thái `PENDING`
- **Mode note** ở header file: `UI (Browser)` / `Backend (Integration)` / `Mixed`

#### Coverage

Nạp skill `test-design` và làm đủ 5 bước của nó trước khi viết case. Phần dưới chỉ là quy ước riêng của Finny.

- **Bảng coverage** của skill đặt ngay dưới phần đầu file TC, trên bảng case (TC dạng khối: trên `## HAPPY`).
- **Phân loại:** luồng chính → HAPPY (≥1 case mỗi acceptance criterion, ≥1 mỗi điểm vào); vùng hợp lệ hiếm, đúng biên, đồng thời, thời gian → EDGE; vùng sai, ô cấm của ma trận trạng thái, thiếu quyền, phụ thuộc lỗi → ERROR.
- **Story có `sources`:** mỗi nhánh `alt` / `opt` của biểu đồ trong phạm vi có ít nhất một case. Nhánh không làm thì ghi ở dòng "Ngoài phạm vi" của bảng coverage, lý do lấy từ `out_of_scope` của story.
- **Đồng thời:** quy tắc dựa vào database hoặc Redis để đúng (unique, giao dịch, bộ đếm, việc chạy theo giờ) có một case EDGE chạy đồng thời, viết thành test e2e.
- **Câu hỏi mở** của bước 3 thêm vào mục câu hỏi của story. Câu hỏi chặn việc làm thì dừng như story còn blocking question.
- **Câu hỏi cho BA** (ở bước nào cũng vậy, kể cả trong `plan.md`): lập bảng câu hỏi trình duyệt theo `rules/ba-questions.md` (session con gửi về session điều phối; chỉ câu được duyệt mới thành issue ở repo `anhdt-mindra/finny-tai-lieu-ba`, mỗi câu một issue); story và `plan.md` chỉ ghi số issue kèm một dòng tóm tắt (`rules/ba-questions.md`).

---

### Step 3 — Write plan.md

**Path:** `docs/features/[group]/US-[id]-[name]/plan.md`

#### Plan ngắn (story có `sources`)

Mục đích duy nhất: cho user thấy thứ tự làm và file bị đụng tới trước khi code. Mục tiêu: dưới khoảng 30 dòng.

```markdown
# Plan: [Story Title]

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | [một việc, theo thứ tự làm — tiếng Việt] | H01, R01 | [file sẽ thêm hoặc sửa] |
| 2 | ... | ... | ... |

## Quyết định kỹ thuật
- [Chỉ ghi lựa chọn mới của riêng story này và lý do, một dòng mỗi ý]
```

- Mỗi dòng là một việc làm được trong một vòng TDD hoặc vài vòng liền nhau; mọi TC phải nằm ở ít nhất một dòng.
- Việc không gắn TC nào (migration, hằng số dùng chung, seed) vẫn có dòng riêng, cột TC để `—`.
- Không có Goal, Scope, Proof Expected: đã có ở story, TC file và `harness.db`.
- Mục `## Quyết định kỹ thuật` chỉ có khi có quyết định. Không nhắc lại quy ước trong CLAUDE.md, `docs/conventions.md` hay quyết định đã chốt của phân hệ.
- Code buộc phải làm khác biểu đồ tuần tự → ghi ở đây và nêu trong handoff để user duyệt trước `/work`.

#### Plan đầy đủ (story không có `sources`)

```markdown
# Plan: [Story Title]

## Goal
[1-2 câu mô tả outcome cần đạt — tiếng Việt]

## Scope
In scope:
- [item]

Out of scope:
- [item]

## Implementation Tasks

Breakdown từng acceptance criterion:

- [ ] Criterion 1: [tên criterion — tiếng Việt]
  - Approach: [implementation approach]
  - Test: TC-H01
  - Files: [file paths to change]

## Architecture Notes
[Chỉ nếu cần — approach, decisions, patterns to follow]

## Proof Expected
- Unit: [what to test]
- Integration: [if applicable]
- E2E: TC file (Release phase)
```

**Lưu ý (cả hai khuôn):**
- `plan.md` là living doc — update nếu scope thay đổi trong Work phase
- Liên kết mỗi task với TC case ID tương ứng
- Không thêm task không có trong US acceptance criteria

---

### Step 4 — Harness update

```bash
node .claude/harness/harness.js story update \
  --id "US-[id]-[name]" \
  --status in_progress \
  --notes "TC: HAPPY=[N] EDGE=[N] ERROR=[N]"
```

---

### Step 5 — Update indexes

- `docs/features/[group]/index.md`: thêm TC file link + count
- `docs/features/index.md`: update nếu cần

---

### Step 6 — Handoff

**STOP. Không implement. Không commit.**

Output handoff message:

```
PLAN complete
Story:    docs/features/[group]/US-[id]-[name]/US-[id]-[name].md
TC file:  docs/features/[group]/US-[id]-[name]/TC-[id]-[name].md
Plan:     docs/features/[group]/US-[id]-[name]/plan.md
TC count: HAPPY=N, EDGE=N, ERROR=N — all PENDING
⬡ Harness: story in_progress

Next: /work <path/US-*.md>
```

---

## Rules

1. **DoD = tất cả non-BYPASS TC cases PASS** ở Release phase.
2. **Không invent behavior** không có trong US file.
3. **Append-only TC numbering** — không renumber, không xóa cases cũ.
4. **US file phải current trước TC** — US trước, TC sau.
5. **plan.md là living doc** — update nếu scope thay đổi trong Work.
6. **Change requests:** append TC cases mới + BYPASS obsolete cases với note giải thích.
7. **Không auto-commit.**
8. **Không bắt đầu implement** trong phase này — handoff dừng ở Step 6.

---

## Output Language Reference

**Viết bằng tiếng Việt có dấu:**
- Nội dung tự do: goal, scope items, approach, notes, test-result-note, architecture notes, proof expected

**Giữ tiếng Anh (không dịch):**
- YAML keys: `type:`, `test-result:`, `test-result-note:`, `status:`, `feasibility:`, `verdict:`
- Tên cột của TC dạng bảng và plan ngắn viết tiếng Việt như trong khuôn; giá trị cột Kết quả giữ tiếng Anh
- Enum values: `DRAFT`, `DONE`, `PENDING`, `PASS`, `FAIL`, `BYPASS`, `in_progress`, `FEASIBLE`, `BLOCKED`
- Section headings: `## HAPPY`, `## EDGE`, `## ERROR`
- Test case ID prefixes: `-H01`, `-E01`, `-R01`
- Stamp headers: `Last run: YYYY-MM-DD`, `Last synced: YYYY-MM-DD`
- File paths, commands, variable names, code identifiers
- Mode labels: `Browser`, `Integration`, `Mixed`
