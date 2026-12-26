---
name: session-summary
description: >
  Tổng hợp toàn bộ thay đổi của FEATURE hiện tại — so sánh code hiện tại (working tree) với
  điểm rẽ nhánh khỏi default branch (merge-base với origin/HEAD, tức code trước khi bắt đầu làm feature),
  gồm mọi commit đã/chưa push + working changes — trên toàn workspace multi-repo, phân tích tác động,
  và sinh 1 file HTML impact-centric để review.
  Trigger: /session-summary [--feature <name>] [--base <ref>] [--unpushed-only] [--repos a,b] [--out <path>]
---

## Overview

Pipeline 3 stage. Bạn (Claude) chạy Stage 1 & 3 bằng script, và TỰ làm Stage 2 (phân tích).

```
Stage 1  collect.js  → .session-summary/runs/<feature>-<timestamp>/data.json     (deterministic)
Stage 2  YOU (LLM)   → .session-summary/runs/<feature>-<timestamp>/analysis.json (reasoning)
Stage 3  render.js   → docs/review/<feature>-<timestamp>.html
```

**Mỗi lần chạy = 1 run folder riêng** dưới `.session-summary/runs/` (giữ log history, không đè nhau, tránh ghép nhầm data/analysis giữa các lần). Stage 1 tự sinh timestamp và **in ra `RUN_DIR`** — Stage 2 ghi `analysis.json` vào đúng folder đó, Stage 3 đọc lại từ đó.

Working dir mặc định = workspace root (nơi có nhiều sub-repo). Các script không có npm dependency — chạy bằng Node thuần.

## Stage 1 — Collect

Chạy:

```bash
node .claude/skills/session-summary/scripts/collect.js [--feature <name>] [--base <ref>] [--repos a,b]
```

Xử lý theo stdout/exit code:
- `RUN_DIR: <dir>` + `OK: wrote <dir>/data.json` → **GHI NHỚ `<dir>`** (run folder của lần này), đọc `<dir>/data.json`, sang Stage 2.
- `NEED_FEATURE:` (exit 2) → KHÔNG đoán bừa. Hỏi user: "Không xác định được tên feature từ branch của workspace. Bạn muốn đặt tên gì?" Rồi chạy lại với `--feature <name người dùng cung cấp>`.
- `NO_CHANGES:` (exit 3) → báo user "Không có thay đổi trong session", dừng. Không sinh HTML.

## Stage 2 — Analysis (bạn làm)

Đọc `.session-summary/data.json`. Với MỖI file trong mỗi repo, tạo 1 item trong `analysis.json` theo schema dưới. Đồng thời viết `summary` tổng và `reviewChecklist`.

### Quyết định từng field

- **notable** (bool): `true` nếu thay đổi ảnh hưởng hành vi/hợp đồng (logic, API/response shape, exported symbol, config ảnh hưởng runtime, migration). `false` cho: lockfile, build artifact, formatting/whitespace thuần, comment, generated code, đa số test-only churn nhỏ.
- **showDiff** (bool): `true` chỉ khi diff đáng để người review nhìn tận mắt (logic tinh tế, dễ sai). KHÔNG bật cho rename/format/diff lớn nhàm chán. Mặc định `false` nếu không chắc.
- **tag**: một trong `feat|fix|refactor|test|chore|docs|style` — suy từ nội dung diff + commit message liên quan.
- **risk**: `high` (đụng API/contract, data, auth, payment, migration, cross-repo), `medium` (logic nội bộ đáng kể), `low` (nhỏ/cô lập).
- **what / why**: 1 câu mỗi cái. `what` = đổi cái gì; `why` = vì sao đáng chú ý / rủi ro.
- **testCoverage**: nhìn `data.json` xem có test file (`isTest=true`) nào trong session cover thay đổi này không, HOẶC suy đoán có test đã tồn tại. `status`: `covered` (có test rõ ràng), `partial` (một phần / thiếu nhánh), `none`. Liệt kê `tests[]` nếu thấy. `note` giải thích ngắn.
- **impacts**: bắt đầu từ `file.references` (grep thô trong data.json) → LỌC bỏ nhiễu, giữ nơi THỰC SỰ phụ thuộc symbol đã đổi. Mỗi impact: `kind` = `in-repo` (cùng repo) hoặc `cross-repo-possible` (khác repo — luôn coi là "possible", không chắc chắn). Với thay đổi API/endpoint của backend, chủ động tìm trong references nơi frontend/storefront gọi endpoint/symbol đó.

### Output

Ghi file `analysis.json` **vào đúng `RUN_DIR` mà Stage 1 đã in ra** (vd `.session-summary/runs/<feature>-<timestamp>/analysis.json`), đúng schema:

```jsonc
{
  "summary": "1-2 câu tổng quan",
  "items": [
    {
      "repo": "backend", "path": "src/claim/claim.service.ts",
      "notable": true, "showDiff": true,
      "tag": "feat", "risk": "high",
      "what": "...", "why": "...",
      "testCoverage": { "status": "partial", "tests": [{ "repo": "backend", "path": "src/claim/claim.service.spec.ts" }], "note": "..." },
      "impacts": [ { "repo": "frontend", "path": "frontend/src/api/claim.ts", "kind": "cross-repo-possible", "note": "..." } ]
    }
  ],
  "reviewChecklist": ["điểm cần review kỹ 1", "..."]
}
```

Lưu ý quan trọng về khớp khóa:
- KHÔNG cần lặp lại `diff` trong analysis.json — render.js lấy diff từ data.json theo khóa `<repo.name>::<file.path>`.
- `item.repo` phải bằng đúng `repo.name` trong data.json, và `item.path` phải bằng đúng `file.path` (đường dẫn TƯƠNG ĐỐI trong repo đó, KHÔNG có prefix repo). Sai khóa → diff không hiển thị / node sơ đồ không nhảy đúng.
- Report là **impact-centric**: chỉ render các item `notable:true` ở "Bản đồ tác động". KHÔNG có mục liệt kê toàn bộ file ("All Changes"). Vì vậy chỉ cần tạo item cho những file đáng chú ý; file không notable có thể bỏ qua (chúng vẫn được đếm trong stats ở header qua data.json).
- Ngôn ngữ output HTML là **tiếng Việt** (do template lo) — bạn chỉ cần viết nội dung `summary`/`what`/`why`/`note`/`reviewChecklist` bằng tiếng Việt.

## Stage 3 — Render

Render từ đúng run folder của Stage 1:

```bash
node .claude/skills/session-summary/scripts/render.js --run <RUN_DIR>
```

Không truyền `--run` thì render.js tự lấy **run mới nhất** dưới `.session-summary/runs/`. Timestamp/feature trong tên file HTML lấy từ `data.json` (không cần truyền `--stamp`).

In ra path file HTML cho user. KHÔNG tự mở browser — chỉ báo path.

## Tham số

**collect.js (Stage 1):**

| Cờ | Mặc định | Ý nghĩa |
|----|----------|---------|
| `--feature <name>` | branch root workspace | tên feature cho run folder + filename |
| `--unpushed-only` | (tắt) | chế độ cũ: chỉ lấy thay đổi *chưa push* + working (`baselineKind: push/upstream/origin`) |
| `--base <ref>` | merge-base với default branch | mốc so sánh tự chỉ định (ưu tiên cao nhất) |
| `--repos a,b` | tất cả repo có đổi | giới hạn repo (theo tên thư mục; root là `(root)`) |
| `--stamp <iso>` | thời điểm hiện tại | timestamp cho run folder (thường để mặc định) |

> **Ba chế độ baseline** (ưu tiên: `--base` > `--unpushed-only` > mặc định):
> - **mặc định (`baselineKind: branch-base`)** → so sánh code hiện tại với **điểm rẽ nhánh khỏi default branch** = `merge-base(HEAD, origin/HEAD)`. Đây là "code trước khi bắt đầu feature": gồm **mọi commit của feature (đã push hay chưa)** + working changes. Default branch dò động qua `origin/HEAD` → main/master/develop, không hardcode. Repo không dò được default branch → fallback sang chế độ unpushed.
> - **`--unpushed-only`** → chỉ diff so với `@{push}`/`@{upstream}`/`origin/<branch>` (commit cuối đã push), dùng khi chỉ muốn xem phần chưa đẩy lên.
> - **`--base <ref>`** → so với ref bất kỳ (`baselineKind: explicit`)
>
> `baselineKind` của từng repo hiển thị ngay trong report (header mỗi repo). `--include-pushed` vẫn được chấp nhận (alias của mặc định).

**render.js (Stage 3):**

| Cờ | Mặc định | Ý nghĩa |
|----|----------|---------|
| `--run <dir>` | run mới nhất trong `.session-summary/runs/` | run folder để render |
| `--out <path>` | `docs/review/<feature>-<timestamp>.html` | output |
| `--stamp <iso>` | `data.generatedAt` | override timestamp trên filename |

## Edge cases

- Stage 1 báo `NEED_FEATURE` → hỏi user, không đoán.
- Không có analysis.json trong run → render.js vẫn chạy nhưng "Bản đồ tác động" rỗng (chỉ còn header stats + summary mặc định). Nên LUÔN làm Stage 2 trước.
- Chạy nhiều lần / nhiều feature → mỗi lần 1 run folder riêng, không đè nhau. Render mặc định lấy run mới nhất; muốn render lại run cũ thì truyền `--run <dir>`.
- Diagram cần internet (Cytoscape CDN). Offline → report tự hiện fallback text, không mất thông tin (Impact Map text vẫn đầy đủ).
- `.session-summary/` là gitignored — KHÔNG stage/commit data.json và analysis.json (cả thư mục `runs/`).
- Repo nào không có upstream/remote → `baselineKind: "none"`, chỉ lấy working changes; report ghi rõ.
