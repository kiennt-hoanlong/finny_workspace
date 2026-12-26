---
paths:
  - "finny_fe/src/**/*.{ts,tsx,css}"
---

# React Conventions

> finny_fe coding rules for reuse, composition, caching, routing and performance. Folder layout, state tools and auth are in `react.md`; if the two disagree, `react.md` wins.

## Reuse before writing

- Search before adding: components (`@/components`), helpers (`@/lib`), the feature's `types.ts` / `schemas.ts` / constants
- Never redeclare locally something that is shared (a second `StatusBadge`, formatter, type or limit)
- Used by one feature: `features/<name>/components`. Used by two or more: `components/common`
- Money, date and number formatting lives in one place in `lib/`, locale-aware; no `` `$${price}` `` in JSX
- Domain values (status, role, type) come from a typed constant or enum, not repeated string literals

## Component design

- Do not add boolean props to switch behaviour; create explicit variant components or compose with `children`
- Prefer `children` over `renderX` props
- Complex widgets use compound components sharing a context; only the provider knows how that state is stored
- Never define a component inside another component
- Extract a component when a block is reused, owns state or hooks, or passes about 50 lines of JSX
- Keep component files around 200 lines and pages around 300; split beyond that
- No IIFE in JSX
- Non-trivial display logic (grouping, totals, row mapping, which badge to show) goes into a pure `*-view.ts` next to the component, unit-tested without rendering
- React 19: pass `ref` as a prop (no `forwardRef`); read context with `use()`

## Derived state and re-renders

- Compute derived values during render; never `useState` + `useEffect` to mirror them
- Put interaction logic in event handlers, not in effects
- Select the narrowest value from a store (a derived boolean rather than the whole object)
- Memoize only measured or clearly expensive work

## Server data and cache (TanStack Query)

- Keys come from the feature's `<name>Keys` factory, hierarchical, and include every variable the `queryFn` reads
- The global `staleTime` is a default. Override it per query by volatility: data changed by other users or the server goes lower, reference data higher
- A mutation invalidates every key it affects, including other features' keys; invalidate the narrowest prefix that covers them
- Paginated and filtered lists keep the previous data on screen while the next loads (`placeholderData: keepPreviousData`, or `startTransition` with `useSuspenseQuery`)
- Pass the query's `signal` through the `api.ts` fetcher so superseded requests are cancelled
- Optimistic updates only when the result is predictable, and always with rollback
- Poll only while something on screen is unfinished (`refetchInterval` returns `false` otherwise)
- If realtime push is added: invalidate on each event (debounce bursts) and refetch after reconnect
- Never retry a non-idempotent request automatically

## Routing

- The data router is used for layout, guards and error boundaries. Data loading stays in TanStack Query: do not add route `loader` / `action` without an architecture decision
- Shared layout: a parent route with children, not a wrapper repeated in each page
- Treat URL params as untrusted strings: validate or clamp them
- Changing one search param keeps the unrelated ones; changing a filter resets `page`
- Navigate with `<Link>`; use `useNavigate` only after an event or a mutation
- Lazy-load heavy or rarely visited routes

## Forms, search and errors

- Free-text search is debounced before it triggers a request, and the input keeps its own text while typing (Vietnamese IME composition breaks if the value is rewritten mid-word)
- Disable submit while a mutation is pending
- Never swallow errors: show them, or rethrow to the route `errorElement`
- Catch variables are `unknown`; narrow them (`isApiError`) before reading
- An error the user may report should carry the request's `x-request-id`

## Performance

- Start independent requests together (`Promise.all`, parallel queries); avoid request waterfalls
- Load code only when a feature is used (`lazy`, dynamic `import()`)
- Import third-party libraries so unused code can be tree-shaken

## Sources

Selected and adapted from Vercel `agent-skills` (composition-patterns, react-best-practices), DeckardGer `tanstack-agent-skills`, the `remix-run/react-router` skill, and the WinTrade mobile conventions.
