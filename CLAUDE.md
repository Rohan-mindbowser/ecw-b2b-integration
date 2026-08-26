# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # tsx watch — runs src/server.ts, restarts on change
npm run build        # tsc → dist, then tsc-alias rewrites @/ aliases to relative paths
npm start            # node dist/server.js (requires a prior build)
npm test             # vitest run (single pass)
npm run test:watch   # vitest in watch mode
npm run lint         # eslint (no-explicit-any is an error)
npm run format       # prettier --write
npm run typecheck    # tsc --noEmit
```

Run a single test file or test:

```bash
npx vitest run src/integrations/ecw/ecw.auth.test.ts
npx vitest run -t "de-duplicates concurrent calls"   # by test name
```

## Architecture

**Domain-first.** Code is grouped by business domain, not by technical layer. The
dependency direction is one-way:

```
domains/* → integrations/* → external API
   │             │
   └─────────────┴──→ shared/*, config/env
```

- **`src/domains/<name>/`** — self-contained feature (patients is the reference).
  Layers: `routes` (endpoint→controller wiring only) → `controllers` (thin HTTP
  adapter: read req, call service, `sendSuccess`/`next(err)`, no business logic) →
  `services` (business logic + data mapping; **never import axios**) → `types`
  (domain-facing shapes). Each domain has an `index.ts` barrel exposing its public
  surface. A new domain is registered by mounting its router in `src/app.ts`.

- **`src/integrations/ecw/`** — the ONLY place allowed to speak HTTP to ECW.
  Domain services depend on `IEcwClient` (a `Pick<>` of the client's methods),
  defaulted to the shared `ecwClient` singleton via constructor injection — this is
  what makes services testable with a fake client and no module mocking.

- **`src/config/env.ts`** — Zod-validated env, parsed once at import. Invalid config
  calls `process.exit(1)` at startup (fail fast). Nothing else reads `process.env`
  directly; `ecw.config.ts` derives ECW settings from `env`.

- **`src/shared/`** — `AppError` + typed subclasses (`BadRequestError` 400,
  `NotFoundError` 404, `ExternalApiError` 502), the `{ success, data }` / `{ success,
  message }` response envelope, `sendSuccess`, and `HttpStatus`.

**app vs server split:** `app.ts` exports `createApp()` (importable in tests, no port);
`server.ts` is the only file that binds a port. Middleware order in `app.ts` matters:
routes → `notFoundHandler` (404) → `errorHandler` last.

**Centralized errors:** controllers only `next(error)`. `error.middleware.ts` maps
`AppError` (uses its `statusCode`), `ZodError`→400, raw `AxiosError`→502, unknown→500,
and hides internals when `NODE_ENV=production`.

### ECW authentication (SMART Backend Services)

Backend-to-backend auth uses **asymmetric client authentication (RFC 7523)** — a signed
JWT `client_assertion`, **not a shared secret**. Flow across three files:

1. `ecw.client-assertion.ts` — `createClientAssertion()` builds and RS384-signs a
   short-lived JWT (`iss`/`sub` = clientId, `aud` = token endpoint, unique `jti`). The
   private key is loaded from `ECW_PRIVATE_KEY` (inline PEM) or `ECW_PRIVATE_KEY_PATH`,
   and memoized. The assembled assertion is a live credential — never log it.
2. `ecw.auth.ts` — `getAccessToken()` exchanges the assertion for a bearer token and
   caches it in memory with a 60s pre-expiry buffer. Concurrent callers are collapsed
   into a single in-flight request. Validates the token endpoint actually returned an
   `access_token` (ECW can answer failures with a 2xx HTML page).
3. `ecw.client.ts` — an Axios request interceptor calls `getAccessToken()` and attaches
   `Authorization: Bearer <token>` to every request.

`ecw.types.ts` models the **raw** ECW/FHIR contract; services map it to domain types.
ECW URLs, the `/Patient/:id` path, and response shapes are **placeholders** — adjust
`ecw.config.ts`, `ecw.client.ts`, and `ecw.types.ts` when the real spec is known;
domains need no changes.

## Conventions & gotchas

- **Path aliases:** import via `@/*` (maps to `src/*`). Runtime works because tsx
  reads tsconfig paths (dev) and `tsc-alias` rewrites them after `tsc` (build) — plain
  `tsc` output would not resolve `@/` on its own.
- **Module resolution:** CommonJS + `moduleResolution: "Node"` (node10) with
  extensionless imports. `ignoreDeprecations: "5.0"` silences the TS deprecation;
  don't switch to node16/nodenext without adding `.js` extensions everywhere.
- **Vitest config is `vitest.config.mts`** (not `.ts`) so it loads as ESM — the
  `vite-tsconfig-paths` plugin is ESM-only and fails under CommonJS loading.
- **Test env:** `vitest.setup.ts` sets dummy ECW env vars and generates a fresh RSA
  keypair per run, so tests never need a real `.env` or key material.
- **Test reset hooks:** `__resetTokenCache()` (ecw.auth) and `__resetPrivateKeyCache()`
  (ecw.client-assertion) clear module-level caches between tests.
