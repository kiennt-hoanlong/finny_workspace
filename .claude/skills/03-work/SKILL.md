---
name: work
description: >
  Phase 03 — WORK. Implement bằng TDD — một acceptance criterion một lúc. IRON LAW: không viết production code trước failing test. Sau quality gate, tự động chạy Review loop (reviewer subagent độc lập) và tự fix cho tới khi REVIEW PASS — không cần user gọi /review thủ công. Trigger: /work <path/US-*.md>
---

OUTPUT LANGUAGE: Vietnamese free text, English code/commands/paths/enums.

## Overview

Mục đích: Implement the smallest slice với TDD — từng acceptance criterion một, theo thứ tự — rồi **tự review và tự fix cho tới khi sạch**.

```
/work = [TDD từng criterion] → [Quality gate] → [i18n gate] → ┌─ Review loop ─┐ → handoff /release
                                                             │ reviewer FAIL │
                                                             │  → fix (TDD) │
                                                             │  → gate      │
                                                             └─ re-review ──┘  (tối đa 3 round)
```

Input bắt buộc:
- US file + TC file từ Phase 01/02
- `plan.md` từ Plan phase
- Rules liên quan trong `.claude/rules/**` (tự nạp theo path; đọc thêm nếu đụng domain lạ)
- Harness matrix hiện tại

Phương pháp: strict TDD — không bao giờ viết production code trước khi có failing test.

Quality gate và Review loop là hard gate — bắt buộc PASS trước khi handoff sang Release.

---

## Iron Law

```
NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST
```

Viết code trước test? Xóa đi. Bắt đầu lại từ RED.

Không exceptions — không "reference", không "adapt while writing tests", không "nhìn qua rồi viết test sau".

---

## Input — Đọc trước khi bắt đầu

```bash
# 1. Đọc US file — acceptance criteria là DoD checklist
cat docs/features/[group]/US-[id]-[name]/US-[id]-[name].md

# 2. Đọc TC file — test cases mapping cho mỗi criterion
cat docs/features/[group]/US-[id]-[name]/TC-[id]-[name].md

# 3. Đọc plan.md — task breakdown từ Plan phase
cat docs/features/[group]/US-[id]-[name]/plan.md

# 4. Đọc bài học từ bug cũ — mỗi bài là một lỗi code đã lọt lên QC, không được lặp lại
cat .claude/skills/03-work/lessons.md

```

**Tasky (soft, một lần khi bắt đầu):** chuyển task ở trường `tasky` của story sang In Progress; story DONE trước đó đã merge vào `develop` thì chuyển task của nó sang In review (`rules/tasky.md`).

Mapping cần thiết trước khi bắt đầu:
- Criterion 1 → TC case nào? (ví dụ: criterion 1 → TC-H01, TC-E01)
- Criterion N → TC case nào?

Story có `sources` (khuôn ngắn): mapping có sẵn, không dựng lại. Criterion và TC nối nhau qua mã nhánh (cột `Nhánh` của TC dạng bảng trùng mã trong ngoặc cuối criterion); đơn vị của một vòng TDD là một dòng TC, không phải một criterion; thứ tự làm theo bảng trong `plan.md`. Đọc thêm đúng file use case và biểu đồ mà `sources` trỏ tới: mỗi mũi tên và nhánh của biểu đồ là một bước phải có trong code và test. Code buộc phải khác biểu đồ → dừng, báo user trước khi làm.

---

## TDD Cycle (per acceptance criterion)

Một criterion = một TDD loop hoàn chỉnh: RED → GREEN → REFACTOR. Lặp lại cho từng criterion theo thứ tự trong US file.

### Bước 1 — RED: Viết failing test

Map criterion với TC case tương ứng. Viết 1 unit test nhỏ nhất thể hiện behavior của criterion đó:
- Tên test mô tả behavior (không phải implementation), test đúng một behavior
- KHÔNG mock trừ khi absolutely unavoidable (external HTTP, file system ngoài project)
- Không mock database trong integration tests

### Bước 2 — Verify RED: Watch it fail

**BẮT BUỘC.**

```bash
pnpm --filter finny-be test -- path/to/test.spec.ts        # backend (jest)
pnpm --filter finny_fe test:ci -- path/to/test.test.tsx    # frontend (vitest)
```

Confirm: (1) test fail, không phải compile error; (2) fail message đúng behavior; (3) fail vì missing feature, không phải typo. Test pass ngay lập tức → đang test existing behavior → fix test trước.

### Bước 3 — GREEN: Minimal code

Đủ để pass test — không hơn. Không add feature ngoài test, không refactor existing code ở bước này.

### Bước 4 — Verify GREEN

```bash
pnpm --filter <app> test... -- path/to/test   # test vừa viết pass
pnpm --filter <app> test...                   # toàn bộ suite của app đó pass, không regression
```

### Bước 5 — REFACTOR

Xóa duplication, cải thiện tên, extract helpers. Không add behavior mới. Chạy lại suite của app sau mỗi thay đổi nhỏ.

### Lặp lại cho criterion tiếp theo.

### Sau criterion cuối — ⬡ Harness: Cập nhật proof (soft, chạy một lần)

```bash
node .claude/harness/harness.js story update --id "US-[id]-[name]" --unit 1
node .claude/harness/harness.js story update --id "US-[id]-[name]" --integration 1   # nếu có
```

---

## Edge cases phát hiện trong quá trình TDD

Thêm vào TC file ngay (append-only, status `PENDING`), không block TDD cycle. Không xóa, không renumber TC IDs.

Phát sinh câu hỏi cho BA (câu báo đặc tả chưa có chữ, ô quy tắc đặc tả không nói) thì lập bảng câu hỏi trình duyệt theo `rules/ba-questions.md` (session con gửi về session điều phối; chỉ câu được duyệt mới thành issue ở repo `anhdt-mindra/finny-tai-lieu-ba`, mỗi câu một issue); `plan.md` chỉ ghi số issue kèm một dòng tóm tắt (`rules/ba-questions.md`).

---

## Quality Gate (hard gate)

Chạy cho từng package có file trong diff. Đây là nơi duy nhất chạy các lệnh này trước Release: reviewer không chạy lại.

```bash
# packages/shared có đổi: build trước, backend đọc bản đã build
pnpm --filter @finny/shared lint && pnpm --filter @finny/shared type-check && pnpm --filter @finny/shared build

# finny_be có đổi
pnpm --filter finny-be lint:fix && pnpm --filter finny-be prettier:fix
pnpm --filter finny-be lint && pnpm --filter finny-be prettier && pnpm --filter finny-be type-check
pnpm --filter finny-be test
pnpm --filter finny-be build

# Test e2e của backend (`pnpm --filter finny-be test:e2e`) KHÔNG chạy ở đây: user tự chạy sau (xem ghi chú dưới).

# finny_fe có đổi
pnpm --filter finny_fe lint:fix && pnpm --filter finny_fe prettier:fix
pnpm --filter finny_fe lint && pnpm --filter finny_fe prettier && pnpm --filter finny_fe type-check
pnpm --filter finny_fe test:ci
pnpm --filter finny_fe build
```

Tiêu chí: zero lint warnings, zero TypeScript errors, tất cả unit test pass, build thành công.

**Test e2e của backend** (quy trình từ 2026-12-10): vẫn viết test e2e cho các quy tắc cần database hoặc Redis, nhưng không chạy bộ e2e trong `/work`, `/review` hay `/release`. Unit test và các gate còn lại xanh thì chuyển sang review rồi release. User tự chạy e2e sau. Trong handoff và release report ghi rõ "e2e backend: chưa chạy" và liệt kê file test e2e mới hoặc đã sửa. Fail → fix trước, không đi tiếp với gate đỏ. Có sửa `schema.prisma` → migration áp được lên DB trống và `prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code` không báo lệch (không dùng `migrate reset`).

---

## i18n Gate (hard gate)

Story có thêm/đổi text hiển thị trong `finny_fe/src/` ⇒ key mới phải có trong **mọi** file `src/i18n/locales/<locale>/<ns>.json` (xem `rules/react.md`), nếu không UI hiện raw key.

```bash
pnpm --filter finny_fe i18n:check     # exit 0 = mọi locale có cùng bộ key cho từng namespace trong LIST_NS_I18N
```

- Exit 1 → thêm key còn thiếu (dịch đủ mọi locale), check lại tới khi exit 0.
- Không có UI text mới → ghi `i18n: n/a` trong handoff.

---

## Review Loop (tự động — không chờ user gọi /review)

Sau khi Quality gate + i18n gate xanh, **tự spawn reviewer độc lập** và lặp cho tới PASS.

### Round n (bắt đầu n = 1)

1. Spawn reviewer với context mới (không phải chính bạn review code của bạn):

```
Agent(
  subagent_type: "reviewer",
  run_in_background: false,
  description: "Review US-[id] round n",
  prompt: """
  Review round n cho story US-[id]-[name].
  - US:   docs/features/[group]/US-[id]-[name]/US-[id]-[name].md
  - TC:   docs/features/[group]/US-[id]-[name]/TC-[id]-[name].md
  - Plan: docs/features/[group]/US-[id]-[name]/plan.md
  - Diff: chạy  DEFAULT_BRANCH=$(git symbolic-ref --short refs/remotes/origin/HEAD | sed 's@^origin/@@'); git diff $(git merge-base HEAD $DEFAULT_BRANCH)  (bao gồm working tree)
  - Issues round trước (nếu n > 1): [dán nguyên block CRITICAL/MINOR của round n-1] → verify từng issue đã fix chưa, rồi review lại toàn bộ diff.
  Quality gate và i18n gate đã xanh ở /work: KHÔNG chạy lại lint, test, build. Chỉ đọc code.
  Follow skill 04-review embedded mode. Kết thúc bằng block REVIEW_VERDICT.
  """
)
```

2. Đọc block `REVIEW_VERDICT` trong kết quả:
   - `PASS` → thoát loop. Ghi MINOR notes (nếu có) vào handoff; không bắt buộc fix minor nhưng nên fix nếu < 5 phút.
   - `FAIL` → sang bước 3.

3. Fix từng CRITICAL issue **bằng TDD**: issue về behavior → viết failing test tái hiện bug trước (RED) → fix (GREEN) → refactor. Issue về security/pattern/lint → fix + chạy lại test suite. Không "fix bằng cách xóa test".

4. Chạy lại lint, type-check và CHỈ các file test liên quan tới phần vừa sửa (theo đường dẫn), không chạy lại toàn bộ suite. i18n check chỉ khi có đổi chữ.

5. `n = n + 1` → quay lại bước 1, kèm danh sách issue round trước để reviewer verify.

### Điều kiện dừng

- `REVIEW_VERDICT: PASS` → handoff.
- Sau **3 round** vẫn FAIL → **STOP**. Report cho user: issue còn lại, tại sao không fix được (thiếu thông tin / cần quyết định thiết kế / conflict với US). Không tự loop tiếp, không tự hạ tiêu chuẩn.
- Quality gate không chạy được do môi trường (thiếu DB, thiếu env, Docker tắt) → fix môi trường nếu trong tầm, không thì STOP và báo user. Không gọi reviewer khi gate chưa xanh.

### Không được

- Review chính mình thay cho reviewer subagent ("tôi đã tự check rồi" không tính).
- Bỏ qua CRITICAL với lý do "minor thôi" — reviewer quyết định mức độ; muốn phản biện thì ghi rõ trong handoff, để user quyết.
- Đổi US/TC để hợp thức hóa bug (chỉ được thêm TC edge case mới, append-only).

`/review` standalone vẫn tồn tại cho user muốn re-review thủ công hoặc review code không đi qua `/work`.

---

## Handoff to Release

**STOP khi Review loop PASS.**

```
WORK + REVIEW complete
Story:      US-[id]-[name]
Criteria:   N/N implemented
Tests:      N passing
Gates:      lint ✓ types ✓ tests ✓ build ✓ i18n ✓|n/a
Review:     PASS sau N round — critical fixed: N, minor notes: N (liệt kê nếu còn)
Harness:    unit_proof=1 (integration_proof=1 nếu có)

Next: /release <path/US-*.md>
```

---

## Common Rationalizations — REJECT ALL

| Rationalization | Reality |
|---|---|
| "Đã manually test rồi" | Manual ≠ systematic. Không có record, không re-run được. |
| "Test sau để verify nó works" | Tests pass ngay = không prove gì cả. |
| "Quá đơn giản để test" | Code đơn giản cũng break. Test takes 30 seconds. |
| "Xóa X giờ làm lãng phí" | Sunk cost. Code không có test = technical debt ngay từ đầu. |
| "Tôi tự review được, không cần subagent" | Người viết code có bias. Reviewer độc lập là điểm của Review. |
| "Key dịch thêm sau cũng được" | Sheet là source of truth; thiếu key = raw key trên production. |

---

## Rules tóm tắt

- Không production code trước failing test — không exceptions
- Quality gate + i18n gate + Review loop là hard gate
- Review loop tối đa 3 round rồi STOP báo user
- Không mock database trong integration tests
- Harness update là soft gate — non-blocking nếu lỗi
- Không auto-commit — user commit khi sẵn sàng
- Đọc `lessons.md` trước khi code; code không được vi phạm bài học nào trong đó
- Task `[Bug]` mà nguyên nhân là sai sót khi code: thêm bài học vào `lessons.md` theo hướng dẫn trong file đó
