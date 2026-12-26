---
name: spec
description: >
  Phase 01 — SPEC. Dùng khi bắt đầu feature mới hoặc change request. Define the outcome and unknowns: verify feasibility, viết user story với DoD checklist, capture open questions cho PO. Hard-stop nếu BLOCKED. Trigger: /spec <request hoặc path/US-*.md>
---

## Overview

Phase 01 trong 5-phase harness cycle: **01 SPEC → 02 PLAN → 03 WORK → 04 REVIEW → 05 RELEASE**

**Purpose:** "Define the outcome and unknowns" — trước khi viết một dòng code, xác định rõ feature cần làm gì, tính khả thi, và các câu hỏi cần PO trả lời.

**Hai mode:**

- **New story mode** — Nhận một request mới (Jira link, text mô tả, spec tài liệu) và tạo `US-[id]-[name].md` từ đầu.
- **Refine mode** — Nhận một change request trên story đã có (`US-*.md`), cập nhật file hiện tại theo yêu cầu thay đổi.

**Output:** `docs/features/[group]/US-[id]-[name]/US-[id]-[name].md` với DoD checklist đầy đủ, feasibility verdict, và open questions cho PO.

**Hai khuôn story** (chọn ở Step 1, viết ở Step 4):

- **Khuôn ngắn** — story có đặc tả nguồn trong `docs/product/` (file use case, `sequences.md`). Story chỉ trỏ tới nguồn và ghi phần riêng của nó. Mục tiêu: dưới khoảng 40 dòng.
- **Khuôn đầy đủ** — story không có đặc tả nguồn (request tự do, Jira, mockup). Story tự mô tả actor, goal, steps.

---

## Flow at a glance

### New story mode

```
0.5  ⬡ Harness: query matrix + intake
 1.  Read & understand request
 2.  Explore current app (browser qua `.claude/bin/pw` — rule browser-testing / docs / source)
 3.  Verify feasibility → BLOCKED = STOP
 4.  Write user story + DoD checklist → ⬡ harness story add → Tasky: nối hoặc tạo task
 5.  Capture unknowns → Open questions for PO
 6.  Handoff summary → next: /plan
```

### Refine mode (change request trên US-*.md đã có)

```
0.5  ⬡ Harness: intake --type change_request
 R1. Read updated story + diff against current feasibility block
 R2. Re-verify feasibility
 R3. Update story file in place (acceptance criteria, steps, DoD)
 R4. Re-check split nếu scope thay đổi
 R5. Handoff → /plan (để append TC cases)
```

---

## Steps (detailed)

### Step 0.5 — ⬡ Harness: Classify and register intake

Trước khi làm bất cứ điều gì, classify và register task vào harness:

```bash
node .claude/harness/harness.js query matrix   # check trạng thái story hiện tại
node .claude/harness/harness.js intake \
  --type [new_spec|spec_slice|change_request|new_initiative|maintenance] \
  --summary "<tóm tắt 1 dòng>" \
  --lane [tiny|normal|high_risk]
```

**Lane guide:**
- `tiny` — docs/copy only, không có behavior mới
- `normal` — story-sized behavior với blast radius rõ ràng
- `high_risk` — đụng auth, data model, external systems, multi-domain

**Risk flags** (đếm để xác định lane):
- Auth, Authorization, Data model, Audit/security, External systems, Public contracts, Cross-platform, Existing behavior, Weak proof, Multi-domain
- 0-1 flags → tiny hoặc normal · 2-3 flags → normal với validation mạnh hơn · 4+ flags → high_risk
- Hard gates (luôn high_risk): Auth, Authorization, Data loss/migration, Audit/security, External provider behavior, Removing/weakening validation

> Harness failure không block — tiếp tục nếu lệnh lỗi, ghi chú lại lý do.

---

### Step 1 — Read & understand request

Xử lý input tùy theo dạng:

- **Text mô tả:** Parse trực tiếp
- **Spec tài liệu / file path:** Đọc file, extract intent
- **Figma:** Mockup vẽ cả màn hình (gồm phần app đã có, đôi khi vẽ khác app thật) — **chỉ phần gắn badge "New" là phạm vi UI cần làm**. Liệt kê các phần có badge New vào story; phần mockup khác app thật thì KHÔNG đổi theo mockup, ghi vào open questions cho PO. Logic chỉ lấy phần PRD nhắc VÀ gắn với UI New đó.

**Chọn khuôn story.** Tìm đặc tả nguồn trước: `docs/product/**/README.md` của phân hệ liệt kê use case, node Figma và mã quy tắc. Có file use case cho request này → **khuôn ngắn**. Không có → **khuôn đầy đủ**.

Với khuôn ngắn, chỉ đọc đúng phần của request: README của phân hệ, file use case, biểu đồ tương ứng trong `use-cases.md` / `sequences.md`, và các dòng quy tắc mà use case dẫn tới (grep `rules.md` theo mã). Không đọc cả thư mục, không đọc phân hệ khác. Phân hệ chưa có `sequences.md` cho use case này → vẽ biểu đồ (Mermaid, cùng quy ước) trước khi viết story.

Xác định đầy đủ (khuôn ngắn: lấy từ đặc tả nguồn, không chép lại vào story):
- **Actor:** Ai thực hiện? (merchant, admin, khách hàng, hệ thống?)
- **Goal:** Họ muốn đạt được gì?
- **Main flow:** Các bước chính theo thứ tự
- **Alternate flows:** Đường đi thay thế hợp lệ
- **Edge cases:** Trường hợp biên cần handle
- **Business rules:** Ràng buộc nghiệp vụ, giới hạn, validation

---

### Step 2 — Explore current app

Dùng phương pháp nhẹ nhất đủ để verify feasibility — không over-explore:

1. **Playwright CLI** — nếu app đang chạy và feature có UI, dùng để screenshot UI hiện tại, xác nhận route tồn tại, thấy data thực
2. **Existing docs** — đọc `docs/features/index.md` + group indexes để tìm story liên quan, quyết định đã có
3. **Source code** — chỉ khi cần disambiguate cụ thể (route mapping, DB schema, permission check)

Ghi lại **evidence** cụ thể:
- Screenshot paths (nếu dùng Playwright): khi dùng Playwright, chụp bắt buộc màn hình hiện có mà story sẽ sửa, lưu `docs/features/[group]/US-[id]-[name]/artifacts/truoc-<tên màn hình>.png`, để so trước và sau khi làm
- File paths, function names, route strings
- Schema fields, enum values nếu liên quan

Khuôn ngắn: evidence dùng để ra verdict và nêu trong BLOCKED report, **không chép vào story**. Story chỉ ghi `gaps` (thứ còn thiếu so với đặc tả), mỗi gap một dòng.

---

### Step 3 — Verify feasibility (hard-stop gate)

Đánh giá toàn bộ evidence để đưa ra verdict:

| Verdict | Nghĩa |
|---|---|
| `FEASIBLE` | Mọi thứ cần đều đã có, thay đổi purely additive |
| `FEASIBLE_WITH_CHANGES` | Thiếu một số pieces cụ thể, list rõ trong `gaps` |
| `BLOCKED` | Fundamental capability missing — STOP |

**Nếu BLOCKED:** Không viết story file. Dừng lại và trả về BLOCKED report theo format:

```
SPEC BLOCKED
Reason: [lý do cụ thể bằng tiếng Việt]
Proof:
  - [file/route/screenshot] — [nó cho thấy gì]
  - [file/route/screenshot] — [nó cho thấy gì]
What would unblock: [thay đổi cụ thể cần có để unblock]
```

---

### Step 4 — Write user story (DoD checklist)

**Path:** `docs/features/[group]/US-[id]-[name]/US-[id]-[name].md`

Tạo folder nếu chưa có.

#### Khuôn ngắn (story có đặc tả nguồn)

File gồm đúng hai phần: khối YAML dưới đây và mục `## Open questions for PO` (Step 5). Không thêm mục nào khác.

```yaml
user_story:
  id: US-[id]-[name]
  group: [group]
  title: "[tiếng Việt — tên chức năng, một dòng]"
  status: DRAFT
  sources:
    use_case: docs/product/[release]/[module]/uc-[...].md
    sequence: "docs/product/[release]/[module]/sequences.md#[anchor]"   # một hoặc nhiều biểu đồ
    figma: "[node id của section, ví dụ 382:706]"
  tasky: TASK-[n]
  in_scope: "[tiếng Việt — luồng và nhánh nào của use case thuộc story này]"
  out_of_scope: "[tiếng Việt — phần của use case để story khác làm, ghi mã story]"
  depends_on: [US-..., US-...]          # bỏ dòng này nếu không có
  acceptance_criteria:
    - "[mã nhánh hoặc mã QT]: [tiếng Việt — kết quả kiểm được, một dòng]"
  feasibility:
    verdict: FEASIBLE | FEASIBLE_WITH_CHANGES
    gaps:
      - "[tiếng Việt — thứ còn thiếu trong code hiện tại, một dòng]"
    last_verified: YYYY-MM-DD
```

Quy tắc viết khuôn ngắn:

- **Một story bằng một task Tasky** (cỡ một ngày làm, gồm cả backend và frontend), có thể gồm nhiều use case và nhiều biểu đồ. Không chia nhỏ hơn task (`rules/tasky.md`).
- **Acceptance criteria viết ở mức chức năng, khoảng 5 đến 8 dòng**: mỗi dòng là một kết quả người dùng hoặc QC kiểm được, gom các nhánh cùng một việc vào một dòng và dẫn mã nhánh trong ngoặc. Chi tiết từng nhánh `alt` / `opt` thuộc bảng TC ở `/plan`, không lặp ở story. Nhánh nào của biểu đồ không làm thì ghi vào `out_of_scope`.
- Mỗi criterion một dòng, kết thúc bằng mã nhánh hoặc mã quy tắc trong ngoặc, ví dụ `(3a, 3b, QT-05)`, để dò lại nguồn.
- **Không chép lại** thứ đã có ở nguồn: bước người dùng làm, câu báo nguyên văn, lời quy tắc, bảng dữ liệu, mô tả màn hình. Người đọc mở link.
- **Không ghi** thứ nạp sẵn mỗi phiên hoặc thuộc phase khác: quy ước code (CLAUDE.md, `docs/conventions.md`), quyết định đã chốt của phân hệ, danh sách file/route làm evidence, kết quả test, harness delta, validation, evidence. Kết quả thuộc file TC và `harness.db`.
- Không có `goal`, `actor`, `steps`, `notes`, `open_questions_for_po` trong YAML. Câu hỏi cho PO chỉ nằm ở mục `## Open questions for PO`.
- Đặc tả nguồn thiếu hoặc mâu thuẫn → không tự đoán, ghi thành open question (blocking nếu ảnh hưởng tới criterion).

#### Khuôn đầy đủ (story không có đặc tả nguồn)

Story file dùng YAML frontmatter + section mở rộng:

```yaml
user_story:
  id: US-[id]-[name]
  group: [group]
  title: "[tiếng Việt — mô tả ngắn gọn feature]"
  goal: "[tiếng Việt — actor muốn đạt được gì và tại sao]"
  actor: "[tiếng Việt — ai thực hiện]"
  status: DRAFT
  acceptance_criteria:
    - "[tiếng Việt — criterion 1: testable, user-facing, specific]"
    - "[tiếng Việt — criterion 2]"
  steps:
    - "[tiếng Việt — bước 1 actor thực hiện]"
    - "[tiếng Việt — bước 2]"
  feasibility:
    verdict: FEASIBLE | FEASIBLE_WITH_CHANGES
    notes: "[tiếng Việt — giải thích verdict]"
    evidence:
      - "[technical reference — file path, route, function name]"
    gaps:
      - "[tiếng Việt — chỉ khi FEASIBLE_WITH_CHANGES: thứ còn thiếu]"
    last_verified: YYYY-MM-DD
  notes: "[tiếng Việt — optional, context bổ sung]"
  open_questions_for_po:
    - question: "[tiếng Việt]"
      why_it_matters: "[tiếng Việt]"
      best_guess: "[tiếng Việt]"
      answered: blocking | non-blocking
```

**DoD checklist (acceptance_criteria) là trái tim của story.** Mỗi criterion phải:
- **Testable** — có thể verify bằng TC case cụ thể
- **User-facing** — mô tả behavior người dùng thấy, không phải implementation detail
- **Specific** — không ambiguous, không "hoạt động tốt"

Ví dụ criterion tốt: "Merchant thấy thông báo lỗi rõ ràng khi nhập giá trị âm vào trường phí vận chuyển"
Ví dụ criterion xấu: "Validate input đúng cách"

**INVEST checklist** — mỗi story phải:
- **I**ndependent — không phụ thuộc story khác để deliver
- **N**egotiable — scope có thể điều chỉnh
- **V**aluable — deliver end-to-end value (không split FE/BE)
- **E**stimable — có thể ước lượng effort
- **S**mall — hoàn thành trong 1 sprint
- **T**estable — có thể viết TC case cho mọi criterion

**Khi nào split story?** Chỉ khi story vi phạm INVEST — quá lớn (Small), hoặc không deliver value độc lập. KHÔNG split theo FE/BE layers.

⬡ **Harness — Register story (chỉ new story mode):**

```bash
node .claude/harness/harness.js story add \
  --id "US-[id]-[name]" \
  --title "[story title]" \
  --lane [tiny|normal|high_risk]
```

(Change request/refine mode: bỏ qua nếu story đã có trong DB)

**Tasky — nối hoặc tạo task (soft):** theo `rules/tasky.md`. Tìm task của story trong sprint đang chạy; chưa có thì `create_task` với giá trị mặc định ở đó. Ghi mã vào trường `tasky` của story.

**Update indexes:**
- `docs/features/[group]/index.md` — thêm entry cho story mới, kèm mã task Tasky
- `docs/features/index.md` — cập nhật nếu group mới

---

### Step 5 — Open questions for PO

Section `## Open questions for PO` ở cuối mỗi story file là **bắt buộc**, kể cả khi không có câu hỏi.

Câu hỏi cho BA còn phải lập bảng câu hỏi trình duyệt theo `rules/ba-questions.md` (session con gửi về session điều phối; chỉ câu được duyệt mới thành issue ở repo `anhdt-mindra/finny-tai-lieu-ba`, mỗi câu một issue); story ghi số issue kèm một dòng tóm tắt (`rules/ba-questions.md`).

Format mỗi câu hỏi:

```
1. **(blocking/non-blocking) [câu hỏi tiếng Việt — cụ thể, actionable]**
   Why it matters: [lý do tại sao câu trả lời ảnh hưởng đến implementation — tiếng Việt]
   Best guess: [đoán tốt nhất nếu không có thông tin — tiếng Việt]
```

**Phân loại:**
- `blocking` — phải có câu trả lời trước khi viết TC case hoặc code
- `non-blocking` — có thể tiến hành với best guess, cập nhật sau

**Nếu không có câu hỏi nào:**
```
## Open questions for PO

None — ready for /plan
```

**Chỉ capture business-logic questions** — không hỏi về implementation, architecture, hay tech stack. Human (PO) owns the answer loop.

---

### Step 6 — Handoff

**STOP. Không tiếp tục sang /plan. Chờ human review.**

In ra handoff summary:

```
SPEC complete
Story: docs/features/[group]/US-[id]-[name]/US-[id]-[name].md
Feasibility: FEASIBLE | FEASIBLE_WITH_CHANGES
  Gaps: [list gaps nếu có, "none" nếu FEASIBLE]
Open questions: N blocking, N non-blocking
⬡ Harness intake id: [N] — lưu lại để dùng khi trace ở /release
Tasky: TASK-[n] (đã có | vừa tạo)

Next: Chờ PO trả lời open questions → edit story file → /plan <path/US-*.md>
```

---

## Rules

1. **Feasibility là hard-stop gate.** BLOCKED = không write file, return BLOCKED report với proof cụ thể.
2. **Không split theo FE/BE layers.** Mỗi story phải deliver end-to-end user value độc lập.
3. **Open questions section là bắt buộc.** Dù chỉ là "None — ready for /plan", section phải có mặt trong mọi story file.
4. **Change requests dùng refine mode.** Update story file in place, không tạo story mới trùng lặp.
5. **Không auto-commit.** User kiểm soát khi nào commit.
6. **Human review bắt buộc sau phase này.** Stop and wait — không tự động chuyển sang /plan.
7. **Harness commands chạy trước và sau.** Step 0.5 (intake) không thể bỏ qua. Harness failure không block nhưng phải ghi chú.
8. **Evidence phải cụ thể.** Không viết "kiểm tra source code" — ghi rõ file path, route, function name. (Khuôn ngắn: evidence không vào story, chỉ `gaps`.)
9. **Acceptance criteria phải testable.** Mỗi criterion phải có thể map 1-1 với TC case trong Phase 02.
10. **Output language enforcement:** Nội dung tự do = tiếng Việt có dấu. YAML keys, enum values, file paths, slash commands, dates YYYY-MM-DD = giữ tiếng Anh tuyệt đối.
11. **Có đặc tả nguồn thì dùng khuôn ngắn.** Story trỏ tới use case và biểu đồ, không chép lại. Criteria ở mức chức năng (5 đến 8 dòng); mọi nhánh của biểu đồ trong phạm vi phải có case ở bảng TC.
12. **Mockup: chỉ làm phần có badge "New".** Phần khác của mockup không đưa vào AC. Ý thay đổi ngoài phạm vi đó (kể cả user gợi ý giữa chừng) → nhắc là ngoài badge New/PRD và hỏi lại trước khi thêm. Lỗi có sẵn phát hiện khi làm story → ghi `harness backlog`, không tự sửa trong story.
