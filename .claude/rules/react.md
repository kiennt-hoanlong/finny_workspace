---
paths:
  - "finny_fe/src/**/*.{ts,tsx,css}"
  - "finny_fe/server/**/*.ts"
  - "finny_fe/vite.config.ts"
---

# React Architecture

> finny_fe: React 19 SPA built by Vite, plus a small Hono server (`server/`) that owns the auth cookies.

## Folder structure

```
server/              # Node only: /api/* (auth cookies, Bearer pass-through, health) and static files
src/
  main.tsx           # entry
  router.tsx         # route table (React Router data router)
  pages/             # one component per route + root layout and route error boundary
  components/common/ # cross-feature UI; feature-agnostic
  mindra-ui/         # portable UI library from the Figma DS "Kế toán — Ocean": tokens, icons, components
  features/<name>/   # domain module: types, schemas, api, queries, hooks, store, components
  i18n/              # config, locale detection, provider, locales/<locale>/<ns>.json
  lib/               # api-client, http, query-client, utils
  providers/         # QueryClient + i18n
  test-utils/
```

`src/` is browser code and never imports from `server/`. `server/` may import isomorphic modules from `src/` by direct file path (auth config / schemas / types, `lib/http`).

## State management

| State | Tool |
| --- | --- |
| Server data | TanStack Query: `queries.ts` (keys + `queryOptions`) and `hooks.ts` |
| URL state (filter, sort, page) | nuqs, parsers in `search-params.ts` |
| Global UI state | Zustand: `features/<name>/store.ts` |
| Form state | react-hook-form + zod schema from `schemas.ts` |
| Local UI state | `useState` |

- Never copy API data into Zustand
- `persist` stores use `skipHydration: true` + `rehydrate()` in an effect
- `useSuspenseQuery` needs a `<Suspense>` boundary; errors reach the route `errorElement`

## Routing

- Add pages in `src/pages/` and register them in `src/router.tsx`
- Protected routes are children of `<RequireAuth>`; login sits under `<GuestOnly>`
- Missing resource (API 404) renders `<NotFoundState />`; unknown URLs hit the `*` route
- Page titles: `<PageTitle title={…} />`

## Auth

- Contract and cookie names: `features/auth/config.ts`. Tokens are httpOnly cookies set by `server/`; client JS never reads them
- Browser → backend: `apiClient` (`@/lib`) through `/api/backend/*`; one refresh on 401 (shared across tabs with Web Locks), then retry. `bffClient` calls login / logout without retry
- Current user: `useSessionQuery()`. Client guards are UX only; the backend authorizes every call
- Every mutating `/api/*` route requires `application/json` (CSRF guard)
- Server env vars are declared in `server/env.ts`. Browser variables need the `VITE_` prefix and are fixed at build time
- Server logging: `server/logger.ts` (pino). No `console.*`

## UI and styling

- No Tailwind and no UI libraries. Style with CSS Modules (`*.module.css`) next to the component
- Colors, sizes, radii, fonts and shadows come from the mindra-ui tokens (`--mindra-*`, see `src/mindra-ui/README.md`); no raw values
- Typography uses the `.mindra-text-*` / `.mindra-heading-*` / `.mindra-code-*` classes
- Import mindra-ui only through `@mindra-ui` (and `@mindra-ui/styles/*`); inside `src/mindra-ui` use relative imports and depend on react / react-dom only (ESLint enforces both)
- Never edit generated files (`src/mindra-ui/styles/tokens/*`, `typography.css`, generated icons); update `src/mindra-ui/figma/*.json` and run `npm run ui:tokens` / `npm run ui:icons`
- Reuse the `@mindra-ui` components (Button, IconButton, SplitButton, Input, NumberInput, DateInput, Calendar, Lookup, Select, PageSizeSelect, Field, Checkbox, Switch, Badge, Card, Tabs, Tooltip, Dialog, Menu, Popover, Callout, Skeleton, DataGrid + grid cells incl. GridActionsCell, GridToolbar, Pagination, RecordCard, icons) and blocks (Sidebar, SidebarDrawer, AppHeader + AppHeaderEntity / AppHeaderAvatar / AppHeaderNotifications, KpiTile, FormFooter; pass the router link through `linkComponent`). Action lists are a `Menu` and short choice lists a `Select` (own list, used like `<select>`, works with `register`), never a hand-made dropdown; number/date formatting for display uses `formatVnNumber` / `formatIsoAsVnDate` from `@mindra-ui`; links that look like buttons use `buttonVariants()`
- Forms: `Field` + `FieldLabel htmlFor` + `Input id aria-invalid` + `FieldError`
- Class joining: `cn()` from `@/lib/utils`

## i18n

- No locale in URLs. Locale: `NEXT_LOCALE` cookie → browser languages → default
- Client: `useTranslation(['<ns>'])`; switch with `useLocale().changeLocale(next)`
- zod error messages are i18n keys (`validation.*` in `common`)
- A new key goes into every locale file (`npm run i18n:check`); a new namespace also into `i18n/resources.ts`

## Barrels

Every folder under `src/` that holds TypeScript modules has an `index.ts`. Exceptions: folders without importable modules (`src/mindra-ui/figma`, `src/mindra-ui/styles`) and `src/mindra-ui/scripts` (Node scripts run directly).
