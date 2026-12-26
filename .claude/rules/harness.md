# Harness Operating Rules

Dự án dùng Harness để lưu trạng thái story, bằng chứng test và quyết định (`harness.db`, gitignored; schema ở `.claude/harness/schema/001-init.sql`).

## Lệnh nào chạy ở bước nào

Mỗi lệnh chỉ chạy ở một bước. Cú pháp đầy đủ nằm trong skill của bước đó; không chạy lại ở bước khác.

| Phase | Lệnh | Khi nào |
| --- | --- | --- |
| 01 Spec | `query matrix`, `intake`, `story add` | Trước khi explore (tránh story trùng, phân loại lane); sau khi viết story |
| 02 Plan | `story update --status in_progress` | Sau khi viết TC file và plan |
| 03 Work | `story update --unit 1` / `--integration 1` | Một lần, sau khi criterion cuối pass |
| 04 Review | `decision add` | Chỉ khi có quyết định kiến trúc |
| 05 Release | `story update --status implemented --e2e 1`, `trace`, `score-trace` | Sau khi mọi TC non-BYPASS PASS |

Việc trên Tasky ở từng bước nằm trong `rules/tasky.md`.

Lệnh gọi: `node .claude/harness/harness.js <lệnh>`. Harness lỗi không chặn công việc: ghi lại lý do rồi làm tiếp.

Việc ngoài 5 phase (sửa nhỏ, câu hỏi, tài liệu, vẽ sơ đồ) không cần lệnh harness nào.

## Tài liệu harness: đọc khi cần, không đọc trước mỗi task

- `.claude/harness/docs/FEATURE_INTAKE.md` — khi phân loại lane ở `/spec` mà bảng risk flag trong skill chưa đủ để quyết.
- `.claude/harness/docs/HARNESS.md`, `CONTEXT_RULES.md` — khi sửa chính harness hoặc các skill, hoặc khi một lệnh harness báo lỗi không rõ nguyên nhân.

## Done Definition

Story là DONE khi:

- Release phase pass tất cả TC case non-BYPASS
- `harness.db`: `story.status = implemented`, `e2e_proof = 1`
- Trace đã ghi với `outcome = completed`
- `score-trace` ≥ 2/3

## Friction

Gặp chỗ vướng ở bất kỳ phase nào (skill thiếu bước, lệnh sai, lỗi có sẵn ngoài phạm vi story):

```bash
node .claude/harness/harness.js backlog add --title "<tên ngắn>" --pain "<mô tả cụ thể>"
```
