# Harness Components

This taxonomy maps the current repository to the Runtime Substrate responsibilities
the harness should cover.

Status values:

- **Covered**: the repository has an explicit file, command, or record for this responsibility.
- **Partial**: some support exists, but incomplete, manual, or not yet measured.
- **Missing**: no meaningful support exists yet.

## Responsibility Map

| # | Responsibility | Status | Harness Files | Gap |
| --- | --- | --- | --- | --- |
| 1 | Task specification | Covered | `.claude/rules/harness.md`, `docs/FEATURE_INTAKE.md`, `docs/templates/story.md`, `docs/templates/high-risk-story/*`, `docs/stories/*` | Keep story packets synchronized with product docs. |
| 2 | Context selection | Covered | `.claude/rules/harness.md`, `docs/CONTEXT_RULES.md`, `docs/ARCHITECTURE.md`, `docs/decisions/*` | Future automation could enforce context selection. |
| 3 | Tool access | Partial | `node .claude/harness/harness.js`, `scripts/README.md`, `scripts/schema/001-init.sql` | CLI binary targets macOS/Linux; not available on Windows yet. |
| 4 | Project memory | Covered | `docs/HARNESS.md`, `docs/decisions/*`, `docs/GLOSSARY.md`, `docs/HARNESS_BACKLOG.md`, `docs/stories/*` | Future work should add staleness checks. |
| 5 | Task state | Covered | `docs/TEST_MATRIX.md`, `docs/stories/*` | Add lifecycle checks so in-progress stories cannot be forgotten. |
| 6 | Observability | Partial | `docs/TRACE_SPEC.md`, `docs/HARNESS_MATURITY.md` | No durable trace records yet (CLI unavailable on Windows). |
| 7 | Failure attribution | Partial | `docs/HARNESS_COMPONENTS.md`, `docs/TRACE_SPEC.md`, `docs/HARNESS_BACKLOG.md` | No automated attribution from failures to harness components. |
| 8 | Verification | Partial | `docs/TEST_MATRIX.md`, `docs/templates/validation-report.md` | No generic verification runner. |
| 9 | Permissions | Partial | `.claude/rules/harness.md`, `docs/HARNESS.md`, `docs/FEATURE_INTAKE.md` | Permissions are instruction-level only. |
| 10 | Entropy auditing | Partial | `docs/HARNESS_BACKLOG.md`, `docs/HARNESS_MATURITY.md` | No drift detector or stale-doc audit. |
| 11 | Intervention recording | Partial | `docs/decisions/*`, `docs/stories/*` | Human interventions not separated from agent actions. |

## Coverage Summary

- Covered: 4/11 responsibilities.
- Partial: 7/11 responsibilities.
- Missing: 0/11 responsibilities.
