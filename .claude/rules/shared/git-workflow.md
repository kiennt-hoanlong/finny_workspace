# Git Workflow

> Git branching strategy, conventional commit format, and pre-commit hooks

## Branch Naming

- `feature/<issue_id>/<feature_summary>` — branched from the latest `origin/develop` (for example `feature/TASK-1224/loai-chung-tu-danh-so`); its pull request targets `develop`. Repos have only `main` + `develop`, no `staging`
- If a task needs code that lives on another branch, commit that code on its own branch and cherry-pick it onto the branch that needs it (new commits, never amend)
- `hotfix/<version>/<fix_summary>` — branched from `main`

## Updating a Branch: Rebase, Never Merge

- Bring a task branch up to date by rebasing it onto the latest `origin/develop` (`git fetch origin` then `git rebase origin/develop`). Never merge `develop` into the task branch and never create a merge commit.
- Resolve conflicts commit by commit during the rebase, keeping each commit's intent. If a conflict needs a business or design decision, stop (`git rebase --abort` if needed) and ask instead of guessing.
- After a rebase, push with `git push --force-with-lease origin <task-branch>`, only for the branch of the task you are working on. Never force push `develop`, `main` or another person's branch.
- If `--force-with-lease` is rejected (someone else pushed to the branch), stop and report; never push over it.
- After a rebase, rerun lint, type-check and only the tests that relate to the change: the tests of the code your branch touches, and the tests of what `develop` changed where it overlaps your branch (shared files or modules, files with a resolved conflict). Do not rerun the whole unit and e2e suites locally; the pull request's CI runs them. This applies to reruns after a rebase only: the checks before the first commit and `/release` stay as they are. Say in the report which suites were rerun.

## Blocked by Another Branch: Cherry-Pick, Do Not Wait

- When your task needs code that another session or branch has not merged into `develop` yet, do not wait for that merge. Fetch that branch and cherry-pick the commits you need onto your own branch, then carry on. You do not need to ask first: tell the coordinating session in one line which commits you took and from which branch.
- Take only the commits you need. Never change, rebase or force push the other session's branch.
- A cherry-picked commit that carries a database migration keeps its migration name; order your own migration after it.
- Say in the pull request description which commits come from which branch or pull request, and which pull request should merge first.
- Once the source pull request is in `develop`, rebase onto `origin/develop` so the duplicated commits drop out, rerun only the related tests, and push with `--force-with-lease` to your own branch.
- This does not replace the decisions that need the user (schema, permissions, scope, questions for BA), and it never allows merging a pull request yourself.

## Commit Format

Enforced by commitlint: `<type>(<scope>): <subject>`

Valid types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

Examples:

- `feat(rule): add zipcode range support`
- `fix(checkout-ui): correct date calculation for DST`
- `refactor(frontend): extract rule matching into hook`

## Pre-Commit Hooks (Husky)

Husky runs lint-staged on commit (ESLint + Prettier on staged files) and commitlint on the commit message.
`npm run lint` enforces `--max-warnings 0` — zero warnings allowed.

## API Contract Sync Rule

When an API endpoint or response shape changes, update in the same commit: the server route (`server/**`), the feature `types.ts` / `schemas.ts`, the client fetchers in `features/<name>/api.ts`, and the query keys/options in `queries.ts`. If the backend is an external service, keep `features/<name>/types.ts` in sync with its contract.
