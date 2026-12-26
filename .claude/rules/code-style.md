# Code Quality & Style

> Code quality, linting, formatting, and style rules

## ESLint & Prettier

ESLint (flat config, `eslint.config.mjs`) + Prettier are enforced by a Husky pre-commit hook (lint-staged).

- Airbnb via `eslint-config-airbnb-extended` + typescript-eslint strict + React rules, Prettier last
- `--max-warnings 0` in the `lint` script — zero warnings allowed
- `@typescript-eslint/no-explicit-any` is an error
- `@typescript-eslint/naming-convention` enforces `I` prefix on interfaces and `E` prefix on enums

Run before committing:

```bash
npm run lint:fix && npm run prettier:fix && npm run lint && npm run type-check
```

## TypeScript

- `strict` + `noUncheckedIndexedAccess` are on — never weaken them
- Always type function parameters; return types may be inferred (components, TanStack helpers)
- Use `unknown` + type guards / zod instead of `any` for external data (request bodies, API responses, storage)
- Never use `@ts-ignore` — fix the type error

## General

- No commented-out code in committed files
- No `console.*` — in `server/` use `logger` from `server/logger.ts` (pino)
- Keep functions small and focused — if a function does two things, split it

## Coding Rules

- Apply the [DRY principle](https://en.wikipedia.org/wiki/Don%27t_repeat_yourself) — extract shared logic into a reusable function/module
- Favor composition over inheritance
- Use descriptive variable and function names
