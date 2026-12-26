# Harness Maturity Ladder

This ladder defines how the harness should progress from static agent
instructions to measurable harness improvement.

The levels are intentionally verifiable. A level is achieved only when its
criteria can be inspected in repository files, durable Harness records, or
benchmark output.

## Levels

### H0 - Bare Environment

The model operates with no repository harness. It receives a prompt and may
produce a patch, but the repo does not tell it how to classify, validate, or
record work.

Criteria:

- No Harness block exists in Claude config.
- No feature intake policy exists.
- No story, decision, validation, or trace artifact exists.

Current status: Passed. This repository is beyond H0.

### H1 - Scaffolding And Policy

The repository contains static operating instructions, templates, risk lanes,
and source-of-truth rules. Agents can follow a documented workflow, but durable
state may still be manual or incomplete.

Criteria:

- `.claude/rules/harness.md` points agents to the Harness operating docs.
- `docs/HARNESS.md`, `docs/FEATURE_INTAKE.md`, and `docs/ARCHITECTURE.md` exist.
- Story, decision, and validation templates exist under `docs/templates/`.
- `docs/TEST_MATRIX.md` defines proof columns and status meanings.

Required files:

- `.claude/rules/harness.md`
- `docs/HARNESS.md`
- `docs/FEATURE_INTAKE.md`
- `docs/ARCHITECTURE.md`
- `docs/TEST_MATRIX.md`
- `docs/templates/story.md`
- `docs/templates/decision.md`
- `docs/templates/validation-report.md`

Current status: Achieved.

### H2 - Durable State And Observability

The repository has structured operational records and explicit observation rules.

Criteria:

- `node .claude/harness/harness.js` can record intake, story, decision, backlog, and trace data.
- `scripts/schema/001-init.sql` defines durable tables.
- `docs/HARNESS_COMPONENTS.md` maps files and responsibilities.
- `docs/HARNESS_MATURITY.md` defines H0-H5 with measurable criteria.
- `docs/TRACE_SPEC.md` defines trace fields, quality tiers, and friction capture.
- `docs/CONTEXT_RULES.md` defines phase-by-lane context rules.

Required files:

- `node .claude/harness/harness.js`
- `scripts/schema/001-init.sql`
- `docs/HARNESS_COMPONENTS.md`
- `docs/HARNESS_MATURITY.md`
- `docs/TRACE_SPEC.md`
- `docs/CONTEXT_RULES.md`

Current status: Partially achieved. Schema and docs are installed; CLI binary
requires macOS/Linux and is not available on Windows yet.

### H3 - Active Observability And Evolution

The harness can evaluate its own operational data and turn repeated failures
into prioritized improvements.

Criteria:

- Trace quality can be scored by a repeatable command.
- Harness friction can be grouped by component.
- Backlog items include predicted impact and actual outcome after completion.
- Benchmark comparison output identifies which harness responsibility moved.

Current status: Not achieved.

### H4 - Automated Verification

The harness can run or orchestrate proof checks consistently and can reject or
flag incomplete work before the final response.

Current status: Not achieved.

### H5 - Self-Improving Harness

The harness can use traces, benchmark results, and backlog outcomes to propose
or apply safe improvements to itself.

Current status: Not achieved.

## Current Assessment

| Level | Status | Evidence |
| --- | --- | --- |
| H0 | Passed | Harness docs and templates exist. |
| H1 | Achieved | `.claude/rules/harness.md`, all core docs, and templates installed. |
| H2 | Partial | Docs and schema installed; CLI binary not available on Windows. |
| H3 | Not achieved | No trace scoring or friction attribution yet. |
| H4 | Not achieved | No automated verification runner. |
| H5 | Not achieved | No self-improvement protocol. |
