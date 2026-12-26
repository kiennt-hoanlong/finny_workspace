# Security Rules

> Security rules for the NestJS backend: secrets, authentication, authorization, input, logging, infra

## Secrets & Env Vars

- Never commit `.env` files — use `.env.example` as a template
- Every key (api key, secret, token, DB URL) comes from env, never hardcoded
- Declare every env var in `src/config/env.schema.ts` (zod). The app must fail on startup if one is missing or invalid
- JWT secrets are at least 32 chars, differ between access and refresh, and differ per environment
- Production secrets live in GitHub Environment secrets, never in the repo or workflow files
- Rotating a JWT secret invalidates all tokens of that type; plan it as a maintenance step

## Authentication

- Passwords are hashed with argon2 only; never store or log plaintext
- Password policy lives in the `@StrongPassword()` decorator (8-128 chars, at least one letter and one digit). Use it on every DTO field that sets a password; never apply it to login, where it would leak the policy and lock out legacy passwords
- Access token is short-lived (default 15m); a refresh token never outlives its session (default 12h)
- Refresh tokens are single-use: rotate on every refresh, store only a SHA-256 hash, include a unique `jti`
- A session ends after `SESSION_MAX_HOURS` from the login or `SESSION_IDLE_MINUTES` without a request. Sessions end in place (`endedAt`, `endReason`); they are never deleted
- Logout ends the session, so both of its tokens are refused
- Every route requires JWT by default (global guard). Opt out only with `@Public()` and justify it in review
- There is no self sign-up. Only an administrator creates accounts (`POST /users`); the first administrator comes from the seed (FIN-01 QT-02). Never add a public endpoint that creates an account or reveals whether an email has one
- Escape any user-provided value placed in email HTML
- Login always runs one argon2 verification (against a dummy hash when the email is unknown) so response time does not reveal whether an email exists
- At login, unknown email and wrong password return the same generic `Invalid credentials` 401 — never reveal which one
- Failed logins are counted per pair of email (sha256 hash, including emails that do not exist) and client IP, in Postgres (`login_failure_counters`). The count has no TTL. After `LOGIN_MAX_ATTEMPTS` failures in a row the pair is locked for `LOGIN_LOCK_MINUTES`; a successful login from that IP, or the end of the lock, resets it
- A try is counted before its password is checked (one statement), so a burst cannot check more passwords than the limit
- A locked pair gets `429` with `retryAfterSeconds` and a `Retry-After` header. Because unknown emails are counted and locked the same way, this does not reveal which accounts exist. The password is not checked while the pair is locked
- Only when the password is right may the answer say what is wrong with the account (locked, temporary password expired)
- Lockout is fail-closed: if the database is unreachable, login errors instead of skipping the check
- Wrong passwords at login are also counted per email over every IP in Redis (`LoginFailureWindowService`, one hour). From the fifth, every login answer of that email waits `LOGIN_ALERT_DELAY_MS`, whether or not it has an account, and its active owner is mailed (at most one mail an hour, shared with the lock mail). If Redis fails, login errors instead of skipping the count. After the transaction calling `LoginAttemptsService.clear` or `removeLocks` is saved, call `LoginFailureWindowService.forget`
- Every login attempt is recorded in `login_attempts`; an input that is not an email is stored as "không hợp lệ", never as typed
- The public login endpoint has a stricter rate limit (`AUTH_THROTTLE_LIMIT`) than the global one. Rate limit counters live in Redis so they are shared across instances

## Authorization

- Restrict a route with `@RequirePermission(module, action)`: a cell of the permission matrix (catalogue in `@finny/shared`). The caller must hold it through a role at the company the session works in; permissions are read on every request, never cached and never put in a token
- Any action on a module also needs the module's View cell. A refusal is written to the audit log (`REJECTED`)
- A write to such a route must carry `x-company-id` equal to the session's working company (409 `WORKING_COMPANY_CHANGED` otherwise) and is refused while that company is inactive
- Mark an action the spec calls sensitive (FIN-01 QT-03b) with `@ConfirmPassword()`: the caller sends their own password in `x-confirm-password`. A wrong one counts like a wrong login
- `users.role` is legacy and decides nothing: `@Roles(...)` and `RolesGuard` are removed. Never use it for new routes
- Never accept a role, a company id or a user id from input to decide what the caller may do. The working company comes from the session
- Check resource ownership in the service, not only the permission

## Input Validation

- Every DTO uses `class-validator` decorators; the global `ValidationPipe` runs with `whitelist`, `forbidNonWhitelisted` and `transform`
- Validate path params (`ParseUUIDPipe`) and query params (DTO with limits, e.g. `limit <= 100`)
- Never build raw SQL from user input. Use Prisma's query API; if `$queryRaw` is needed, use the tagged template (parameterized), never `$queryRawUnsafe`
- Use `unknown` + type guards or zod for external data; never `any`

## Data Exposure

- Never return `passwordHash`, `refreshTokenHash` or other internal columns. Use `USER_OMIT` / explicit field lists; when adding a sensitive column, add it to the omit list
- 5xx errors return a generic message; details go to the log only
- Do not leak stack traces, SQL errors or Prisma messages to clients

## HTTP & Infra

- Helmet, CORS whitelist (`CORS_ORIGINS`, closed by default) and rate limiting stay enabled
- Swagger (`/docs`) is disabled in production
- Docker image runs as non-root (`USER node`); no secrets baked into the image
- Behind a reverse proxy, set `TRUST_PROXY` (hop count, preset or IP/CIDR list) so rate limiting and logs see the real client IP. Leave it empty for direct access. `TRUST_PROXY=true` is rejected at startup because it lets any client spoof its IP via `X-Forwarded-For`
- Keep dependencies updated (Dependabot), run CodeQL and an image scan in CI

## Logging

- Never log passwords, tokens, API keys, env values or PII
- `authorization`, `cookie` and `x-confirm-password` headers are redacted in pino; add any new sensitive header or field to the redact list
- Every request carries an `x-request-id`; include it when reporting incidents
- Use the Nest/pino logger, never `console.*`

## Review Checklist

- New route: is it protected by default? Does it need `@RequirePermission`, `@ConfirmPassword`? Is it rate limited appropriately?
- New DTO: all fields validated, no mass-assignment of `role` or ids
- New column: is it sensitive? Is it omitted from responses?
- New dependency: maintained, no known advisories
