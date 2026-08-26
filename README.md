# ECW B2B Integration Boilerplate

A production-ready, **domain-first** Node.js + Express + TypeScript boilerplate for
backend-to-backend integration with an **ECW EHR** system.

> Built for a workshop: simple enough to read in one sitting, structured to scale.

---

## Tech Stack

| Concern            | Choice                          |
| ------------------ | ------------------------------- |
| Runtime            | Node.js (ES2022)                |
| Framework          | Express 4                       |
| Language           | TypeScript (strict, no `any`)   |
| HTTP client        | Axios (isolated in ECW client)  |
| Config validation  | Zod                             |
| Env loading        | dotenv                          |
| Dev runner         | tsx (watch mode)                |
| Testing            | Vitest                          |
| Lint / Format      | ESLint (flat config) + Prettier |

---

## 1. Setup & Installation

```bash
npm install
cp .env.example .env   # then fill in real ECW values
```

## 2. Environment Variables

Validated at startup by `src/config/env.ts`. If anything is missing/invalid the
process exits immediately with a clear message.

| Variable            | Description                                   |
| ------------------- | --------------------------------------------- |
| `PORT`              | HTTP port (default `3000`)                    |
| `NODE_ENV`          | `development` \| `test` \| `production`       |
| `ECW_BASE_URL`      | Base URL of the ECW resource/FHIR API         |
| `ECW_AUTH_URL`      | OAuth2 token endpoint                          |
| `ECW_CLIENT_ID`     | Client id for `client_credentials`            |
| `ECW_CLIENT_SECRET` | Client secret                                 |
| `ECW_GRANT_TYPE`    | OAuth grant type (default `client_credentials`) |
| `ECW_SCOPE`         | Requested scope (optional)                    |

> The ECW URLs, scope, grant type, and endpoint paths are **placeholders** —
> swap them for real values once the ECW spec/credentials are available.

## 3. Running in Development

```bash
npm run dev      # tsx watch — restarts on change
```

Test the sample endpoint:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/patients/123
```

## 4. Building for Production

```bash
npm run build    # tsc → dist, then tsc-alias rewrites @/ paths
npm start        # node dist/server.js
```

## Other Scripts

```bash
npm test         # run Vitest once
npm run test:watch
npm run lint     # eslint
npm run format   # prettier --write
npm run typecheck
```

---

## 6. Project Architecture

**Domain-first**: code is grouped by *business domain* (patients, auth, …) rather
than by technical layer. Each domain owns its own routes/controllers/services/types.

```text
src/
├── app.ts                  # Express app: middleware + routes + error handling
├── server.ts               # app.listen() — the only file that binds a port
│
├── config/
│   └── env.ts              # Zod-validated, typed environment config
│
├── domains/                # ← business domains live here
│   └── patients/
│       ├── controllers/    # HTTP adapter (req → service → res)
│       ├── services/       # business logic + data mapping
│       ├── routes/         # endpoint → controller wiring
│       ├── types/          # domain-facing types
│       └── index.ts        # barrel export
│
├── integrations/           # ← external systems live here
│   └── ecw/
│       ├── ecw.client.ts   # the ONLY place that does HTTP to ECW
│       ├── ecw.auth.ts     # backend-to-backend token manager (+ cache)
│       ├── ecw.config.ts   # ECW config derived from env
│       ├── ecw.types.ts    # raw ECW API contract types
│       └── index.ts
│
├── middleware/
│   ├── request-logger.middleware.ts
│   ├── not-found.middleware.ts   # 404 handler
│   └── error.middleware.ts       # centralized error → response
│
└── shared/                 # cross-cutting building blocks
    ├── errors/             # AppError + typed subclasses
    ├── types/              # ApiResponse envelope
    ├── utils/              # sendSuccess helper
    └── constants/          # HttpStatus
```

### Layer responsibilities

| Layer          | Does                                                       | Does **not**                     |
| -------------- | ---------------------------------------------------------- | -------------------------------- |
| **Routes**     | Map endpoints → controllers, apply route middleware        | Business logic                   |
| **Controller** | Read params/body/query, call service, send response, `next(err)` | Business logic, HTTP-to-ECW calls |
| **Service**    | Validate, orchestrate, map data, call integrations         | Raw Axios calls                  |
| **Integration**| Speak HTTP to ECW, attach auth, return typed data          | Domain/business rules            |

---

## 7. Request Flow

```text
GET /api/patients/123
        │
        ▼
patient.routes.ts        →  matches GET /:patientId
        │
        ▼
patient.controller.ts    →  reads req.params.patientId, calls service
        │
        ▼
patient.service.ts       →  validates id, calls EcwClient, maps result
        │
        ▼
ecw.client.ts            →  Axios GET /Patient/123 (+ Bearer token)
        │
        ▼
   ECW API
        │
        ▼  (response bubbles back up)
{ "success": true, "data": { ...Patient } }
```

Errors thrown anywhere are caught by the controller's `next(error)` and formatted
by `error.middleware.ts` into `{ "success": false, "message": "..." }`.

### API response envelope

```jsonc
// success
{ "success": true, "data": { /* ... */ } }

// error
{ "success": false, "message": "Patient '999' not found in ECW" }
```

---

## 8. How the ECW Integration Works

Domains never import Axios. They depend on `EcwClient`, which owns a reusable
Axios instance, attaches the bearer token via a request interceptor, and
translates transport errors into typed `AppError`s.

```text
PatientService → EcwClient → Axios → ECW API
```

To add a new ECW call, add a typed method to `EcwClient` (e.g. `getAppointment`)
and a matching raw type in `ecw.types.ts`.

## 9. Backend-to-Backend Token Authentication

`ecw.auth.ts` implements an OAuth2 `client_credentials` flow with an in-memory
cache:

```text
getAccessToken()
      │
      ▼
cached token still valid? ── yes ──▶ return cached token
      │ no
      ▼
request already in flight? ─ yes ──▶ await that same promise   (de-dup)
      │ no
      ▼
POST ECW_AUTH_URL  →  cache { token, expiresAt }  →  return token
```

- Tokens are cached with a **60s safety buffer** before real expiry.
- Concurrent callers collapse into a **single** token request (in-flight de-dup).
- The `EcwClient` request interceptor calls `getAccessToken()` on every request,
  so the token is transparently reused or refreshed.

---

## 10. How to Add a New Domain

Say you want an `appointments` domain:

```bash
mkdir -p src/domains/appointments/{controllers,services,routes,types}
```

Create the files, mirroring `patients`:

```text
src/domains/appointments/
├── controllers/appointment.controller.ts
├── services/appointment.service.ts
├── routes/appointment.routes.ts
├── types/appointment.types.ts
└── index.ts
```

1. **types** — define the domain-facing `Appointment` shape.
2. **service** — inject `ecwClient`, call `this.ecw.getAppointment(...)`, map to `Appointment`.
   (Add the `getAppointment` method + raw type to the ECW integration first.)
3. **controller** — read params, call the service, `sendSuccess(res, data)`, `next(error)`.
4. **routes** — `router.get('/:id', appointmentController.getAppointment)`.
5. **index.ts** — barrel-export `appointmentRoutes`.
6. **register** in `src/app.ts`:

   ```ts
   import { appointmentRoutes } from '@/domains/appointments';
   app.use('/api/appointments', appointmentRoutes);
   ```

That's it — no other layer needs to change.

---

## Design Principles

- Domain-first architecture & separation of concerns
- No business logic in controllers; no raw Axios in services
- External integrations isolated behind a client
- Reusable, cached authentication
- Centralized env config & error handling
- Strict TypeScript, no `any`
