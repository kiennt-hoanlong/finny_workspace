---
paths:
  - "finny_fe/src/**/*.{ts,tsx}"
  - "finny_fe/__mocks__/**"
  - "finny_fe/server/**/*.ts"
  - "finny_fe/vitest.config.ts"
  - "finny_fe/vitest.setup.ts"
---

# Testing

> Testing conventions and commands. Loaded whenever source or test files are touched — TDD applies to source, not only to test files.

## Commands (Vitest + React Testing Library)

```bash
npm test                                                   # Watch mode
npm run test:ci                                            # Single run — use in quality gates / review
npm run test:coverage                                      # With coverage
npm run test:ci -- src/features/product                    # One folder
npm run test:ci -- src/lib/api-client.test.ts              # One file
```

Test files are colocated as `*.test.ts` / `*.test.tsx`.

## Tooling

- `src/test-utils/render-with-providers.tsx` — `renderWithProviders(ui, { locale, searchParams, route })` wraps QueryClient (retry off), i18n, the nuqs testing adapter, a memory router and `<Suspense>`. Assert navigation on the returned `router.state.location`.
- MSW (`src/test-utils/msw/`) mocks HTTP at the network boundary. Override per test with `server.use(...)`. Unhandled requests fail the test.
- `__mocks__/zustand.ts` resets every Zustand store after each test.
- Server routes: add `// @vitest-environment node` and call `createApp().request(...)`.

## Rules

- Always write tests for **all components, hooks, stores and server routes**
- Test behavior, not implementation — assert on outputs and side effects, not internal calls
- Each test should have a single clear assertion
- Use `describe` blocks to group related scenarios
- Mock only at system boundaries: HTTP via MSW, navigation via the memory router. Never mock TanStack Query hooks or Zustand stores
- Query elements by role / label / text (what the user sees), not by class or test id
