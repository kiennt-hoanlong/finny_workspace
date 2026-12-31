# Finny (frontend)

React 19 + Vite · React Router · TypeScript strict · CSS Modules · mindra-ui (internal UI library) · TanStack Query · Zustand · nuqs · react-hook-form + zod · i18next · Hono (BFF server) · Vitest + RTL + MSW.

## Getting started

```bash
nvm use                      # Node 24+
pnpm install                 # installs the whole workspace (pnpm 12: `corepack enable`)
cp .env.example .env.local   # point API_URL at your backend (incl. /api/v1)
pnpm dev                     # http://localhost:3000 (UI and /api/* in one process)
```

## Scripts

| Script                               | Purpose                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `dev` / `build` / `start`            | Vite dev server, production build (`dist/client` + `dist/server`), production server              |
| `lint` / `lint:fix`                  | ESLint, zero warnings allowed                                                                     |
| `prettier` / `prettier:fix`          | Check / write formatting                                                                          |
| `type-check`                         | `tsc --noEmit`                                                                                    |
| `test` / `test:ci` / `test:coverage` | Vitest (watch / single run / coverage)                                                            |
| `i18n:check`                         | Every locale has the same keys for every namespace                                                |
| `ui:type-check` / `ui:dev`           | mindra-ui: type-check on its own, token and icon playground                                       |
| `ui:tokens` / `ui:icons`             | mindra-ui: regenerate tokens / icons from the Figma snapshot ([details](src/mindra-ui/README.md)) |

## Structure

```
server/                         # /api/*: session cookies, Bearer pass-through, health; static files in production
src/
  main.tsx, router.tsx          # entry and routes
  pages/                        # one component per route; AppLayout frames the signed-in ones
  components/common/            # side menu, header, locale switcher, page title, error / not-found states
  constants/                    # app name, APP_PATHS, SIDEBAR_MODULES (the modules of the side menu)
  mindra-ui/                    # internal UI library: tokens, icons, components, blocks (import via @mindra-ui)
  features/auth/                # contract, session query, guards, login / logout
  features/partner/             # types, schemas, api, queries, hooks, search-params, components
  i18n/                         # config, locale detection, locales/<locale>/<ns>.json
  lib/                          # api-client, errors, endpoints, response schemas, query-client
  providers/                    # QueryClient + i18n
```

Imports go one way, and ESLint enforces it: `pages, router → features → components → lib, i18n`. A feature is used through its entry (`@/features/auth`), and `server/` takes from `src/` only `@/lib/<file>` and `@/features/<name>/schemas`. The full rules are in [docs/conventions.md](../docs/conventions.md).

The same document says how components, forms, state, text and colors are written (section 4). ESLint checks most of it (`project/react-conventions` in `eslint.config.mjs`): `scripts/eslint-conventions.test.ts` shows each rule on an example, and `scripts/mindra-ui-adoption.test.ts` checks the CSS of the app.

Types and limits shared with the backend (response envelope, `EPartnerStatus`, `IPartner`, length limits) come from `@finny/shared` ([`packages/shared`](../packages/shared)). Vite compiles its source directly: no build step.

Design tokens and the reset come from `@mindra-ui/styles/index.css`, loaded once in `main.tsx`.

## State management

| State                    | Tool                  | Where                                    |
| ------------------------ | --------------------- | ---------------------------------------- |
| Server data              | TanStack Query        | `features/<name>/queries.ts`, `hooks.ts` |
| URL state (filter, page) | nuqs                  | `features/<name>/search-params.ts`       |
| Global UI state          | Zustand               | `features/<name>/store.ts`               |
| Forms                    | react-hook-form + zod | `features/<name>/schemas.ts`             |

## Auth (backend Bearer JWT, kept in httpOnly cookies by this app)

The backend speaks `Authorization: Bearer` and returns tokens in the JSON body. Only `server/` talks to it; the browser calls this app's `/api/*`, so tokens never reach client JS.

| Step      | What happens                                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Login     | `POST /api/auth/login` → backend login, tokens stored in **httpOnly** cookies (Max-Age = token lifetime), returns `{ user }`       |
| API calls | `/api/backend/*` (`apiClient`) → server adds `Authorization: Bearer`. On 401, one `POST /api/auth/refresh`, then retry             |
| Who am I  | `useSessionQuery()` → `GET /auth/me`; any failure means "guest"                                                                    |
| Guards    | `<RequireAuth>` and `<GuestOnly>` in `router.tsx`. UX only: the backend authorizes                                                 |
| Navigate  | `<SessionGate>`, around every page in the frame, asks `GET /auth/session`, then `GET /auth/access`, before a page opens: see below |
| Logout    | `POST /api/auth/logout` → backend ends the session (best effort), cookies are cleared                                              |

A session is over only when the backend says so. `POST /api/auth/refresh` answers 401 and clears the cookies for a refusal alone, with the backend's code; when the backend fails, asks to wait or does not answer, the cookies stay and the browser gets that failure. `apiClient` then rejects with it, and tells `onSessionEnd` nothing. When a change of roles ended the session, only the access token is cleared: the refresh token no longer opens anything, but it lets the backend tell the other tabs of the browser why. It goes when it expires, or at the next login or logout. A request that carried no token cookie has none cleared.

The tabs of a browser share the cookies, so a tab may still be open for one user after another has logged in (US-17). Every request of `src/lib/api-client.ts` carries the id of the user the tab is open for (`x-session-user`, read from the session cache by `useSessionUserMark`). `server/session-user.ts` compares it with the user named in the token cookies of that same request, on `/api/backend/*`, the refresh and the change of password. When they differ it answers 409 `SESSION_USER_CHANGED`: the backend is not called and the cookies are not touched. `RequireAuth` then replaces the whole frame with `SessionUserChangedPage`, and the tab stays there until the user picks "Đăng nhập" or "Đăng xuất"; the logout ends whatever session the browser holds. The same user logging in again changes nothing.

- The mark is no authentication: the tokens are read without being verified, and the backend still verifies them.
- A request without the mark goes on: the first read of a page, the login, a tab on an older version, and the download links that are plain `<a href>`.

`SessionGate` (`features/auth/components/session-gate.tsx`) is the one place that asks about the session on a navigation (FIN-01 UC 4.1, 6a). A page added under it in `router.tsx` is covered without doing anything:

- **Another page** (a link, Back, Forward, a redirect): nothing of it is mounted until the answer. A 401 leads to the login page through `useSessionEndRedirect`. Without an answer in 3 seconds, or on any other failure, the page opens.
- **The same address again, or only its search**: asked without covering the page; for the search, once in 5 seconds.
- **A page the browser brings back from its memory** (`pageshow` with `persisted`): stays mounted and hidden until a 204, so a form keeps its input. Its modal dialogs are closed meanwhile, since hidden ones would still block the document, and opened again with the focus where it was (`use-put-aside.ts`). A failure shows `ErrorState` with a way to try again.

The tab remembers the session that ended in it (`authKeys.sessionEnd`: the reason and the email, in memory only) until the next login. `RequireAuth` reads it, so that Back after logging out says that the session has ended.

CSRF: cookies are `SameSite=Lax` and every mutating `/api/*` route accepts only `application/json`. `/api/backend/*` does not expose the backend's `/auth/*` (except `GET /auth/me`, `GET /auth/session`, `GET /auth/access`, `GET /auth/companies` and `POST /auth/active-company`).

## Responses and errors

Every response is checked against a zod schema: `apiClient(path, schema)` returns what the schema describes, and a response of another shape throws `ApiContractError`.

A failed call throws `ApiError`. Branch on its `code` (`EApiErrorCode` from `@finny/shared`) with `hasErrorCode(error, EApiErrorCode.Forbidden)`, then show an i18n key; `error.message` is English text for logs. The backend and this app's server answer errors in the same shape (`IApiErrorResponse`), and a body without a code gets the code its status implies.

A feature has words only for the codes of its own business rules. For every other failure (a timeout, no network, a rate limit, a refusal, an outage) `getErrorTextKey(error)` in `src/lib/error-text.ts` gives a key of `common:error.*`. The timeout text warns that the action may have gone through, because a write is never sent again.

Each request gets an id in `server/request-context.ts`. It goes to the backend and back to the browser as `x-request-id`, and the backend repeats it in its error bodies and logs: one id finds the lines of both servers. `ApiError.requestId` keeps it, and the error screen (`RouteError`) shows it for the user to quote in a report.

## Timeouts and retries

| Call                                                                                            | Limit                                                                                                                                   | When it runs out                                                      |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Browser → this server                                                                           | `REQUEST_TIMEOUT_MS` in `src/lib/api-client.ts`                                                                                         | The request is aborted and rejects with a `TimeoutError`              |
| This server → the backend                                                                       | `BACKEND_TIMEOUT_MS` (default 15000), `server/env`                                                                                      | The browser gets a 504 in the error shape; the call is not sent again |
| This server → the backend, the file of an audit log export (`GET /audit-logs/exports/:id/file`) | `BACKEND_TIMEOUT_MS` until the answer starts; no limit on its body here, 15 minutes in the browser (`AUDIT_EXPORT_DOWNLOAD_TIMEOUT_MS`) | A file of up to a million lines takes minutes to arrive               |

The server's limit is the shorter one, so the browser normally sees the 504 rather than its own timeout.

Queries are retried by TanStack Query up to twice on a network error or a 5xx (`src/lib/query-client.ts`). Mutations are never retried: a write that timed out may still have happened, so leave `retry` unset on `useMutation`. The one request `apiClient` sends again by itself is the one that got a 401 and then a successful refresh, which the backend refused before doing anything.

## Client address (backend rate limits)

The backend rate-limits per client address, but the only client it ever sees is this server. So every backend call (`server/backend-request.ts`) carries the browser's address in `X-Forwarded-For`, found by `server/client-ip.ts`:

| Setup                                                | `TRUST_PROXY`                | Address sent to the backend                                               |
| ---------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| Browser connects directly (`pnpm dev`, `pnpm start`) | empty (default)              | The socket address. An `X-Forwarded-For` sent by the browser is ignored   |
| Behind nginx (`docker-compose.dev.yml`)              | the proxy's IP or CIDR range | The address the proxy reports in `X-Forwarded-For` (same rule as Express) |

`TRUST_PROXY` is a comma-separated list of IP addresses or CIDR ranges. A trusted proxy must overwrite `X-Forwarded-For` or append to it (`nginx/nginx.conf` overwrites); one that passes the header through untouched lets clients forge their address. The backend has its own `TRUST_PROXY`, which must include this server.

## i18n (no locale in the URL)

Locale: `NEXT_LOCALE` cookie → browser languages → default (`vi`). Switching happens in place.

## Adding a page

1. Add the component under `src/pages/` and its route in `src/router.tsx`, inside `AppLayout` (signed-in users only), under the path of its module in `APP_PATHS`: the partner directory is `catalogs/partners`, so the side menu marks "Danh mục" on all of its pages. Only the login page sits outside it, under `GuestOnly`: a full-screen page with its own language switch. An entry of the side menu shows to the users who may View one of its `viewModules` (`useSidebarModules` in `features/access`). A new module adds its menu entry to `SIDEBAR_MODULES` in `src/constants/navigation.ts`, with its label under `module.*` in every locale.
2. Add a namespace to `LIST_NS_I18N`, a JSON file per locale and its import in `i18n/resources.ts`, then run `pnpm i18n:check`.

## Docker

```bash
# From the repository root: the lockfile and packages/shared live there.
docker build -f finny_fe/Dockerfile -t finny_fe .
docker run -p 3000:3000 -e API_URL=https://api.example.com/api/v1 finny_fe
```

The server is bundled with its dependencies, so the image has no `node_modules`. Health check: `/api/health`.

## Commits

Conventional commits are enforced by commitlint: `feat(partner): add filter by status`. Husky runs ESLint + Prettier on staged files.
