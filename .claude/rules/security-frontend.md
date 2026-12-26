# Security Rules

> Security rules for authentication, secrets, and API access

## Secrets & Env Vars

- Never commit `.env` files — use `.env.example` as a template
- Never log HMAC secrets, session tokens, or API keys
- Every key (api key, secret key, public key, token,...) must be using `process.env` instead of hardcoded values

## Authentication

## Input Validation

- Every server route validates its input with a zod schema (`safeParse`) before use — request bodies are `unknown`
- Never pass raw query params or request body directly to database queries
- Only `VITE_*` env vars reach the browser (never put a secret in one) — declare every server env var in `server/env.ts`
- Server-only code (DB, secrets, logger) lives in `server/`; `src/` never imports from it
- Auth tokens live only in httpOnly cookies set by the backend — never in localStorage, JS-readable cookies, URLs or logs
- Cookie-authenticated mutations must be JSON requests (CSRF guard); post-login redirects go through `getSafeRedirectPath()`

## Logging
- Never log sensitive data (key, token, env data, real custom info PII)
