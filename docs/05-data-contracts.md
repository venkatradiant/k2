# Data contracts, mock data and API integration

## 1. Principles

- **One source of truth.** Every entity and request body is a Zod schema in `src/data/schemas`. TypeScript types are inferred from them (`src/types/domain.ts`), so a type can't drift from its validation.
- **Validated boundaries.** The API client parses every response (`services/api/client.ts`); the mock server parses every request body (`mocks/handlers.ts`). A malformed payload fails at the boundary with `CONTRACT_MISMATCH` (logged with the Zod issue tree) instead of deep inside a component.
- **Swap the backend without touching the UI.** Pages use query/mutation hooks → endpoint functions → `request()` → a transport. In mock mode the transport is the in-process mock server; in http mode it is `fetch` to `VITE_API_BASE_URL`.

## 2. Conventions

- JSON fields are `camelCase`; ids are opaque strings with a type prefix (`case-…`, `client-…`).
- Dates are ISO-8601 strings on the wire, `Date` objects in the app (`z.coerce.date()`). This fixes the prototype bug where cloned sample data turned every `Date` into a string while types still said `Date`.
- Enumerations are closed string unions declared once (`CASE_STATUSES`, `SEVERITIES`, …) and reused by schemas, selects and filters.
- Optional free text: blank is treated as absent on requests.

### Envelopes

| Shape                                                                                  | Used for                             |
| -------------------------------------------------------------------------------------- | ------------------------------------ |
| `{ "data": T }`                                                                        | Single records and operation results |
| `{ "data": T[], "meta": { "total": number } }`                                         | Collections                          |
| `{ "error": { "code": string, "message": string, "details"?: unknown } }` with 4xx/5xx | Every error                          |

Error codes in use: `UNAUTHORIZED` (401), `INVALID_CREDENTIALS` (401), `NOT_FOUND` (404), `VALIDATION_ERROR` (422, `details` = Zod issues), business-rule conflicts (409: `LAST_STEP`, `CASE_CLOSED`, `NOT_CONVERTIBLE`, `REASON_REQUIRED`, `ALERT_NOT_LINKED`, `ALERT_HAS_CASE`, `NOT_ESCALATABLE`), `SIMULATED_FAILURE` (500, mock error scenario), `INTERNAL` (500). Client-side: `NETWORK_ERROR` (status 0), `HTTP_ERROR`, `CONTRACT_MISMATCH`.

Pagination, server-side sorting and filtering: not implemented — volumes are small and the prototype filtered in the browser. The list envelope already carries `meta.total`; add `page`/`pageSize`/`sort` query parameters to the list endpoints when a real dataset needs them (the UI's filtering functions in `src/domain` would then move server-side).

## 3. Endpoints

All paths are relative to `VITE_API_BASE_URL` (default `/api`). Every endpoint except `POST /auth/login` requires `Authorization: Bearer <token>`.

| Method & path                                                   | Body (schema in `requests.ts`)                                                          | Returns                                   | Side effects (incl. audit)                                                                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| POST `/auth/login`                                              | `loginRequest`                                                                          | `{ token, user }`                         | —                                                                                                                  |
| GET `/auth/session`                                             | —                                                                                       | `User`                                    | —                                                                                                                  |
| POST `/auth/logout`                                             | —                                                                                       | `{ ok }`                                  | —                                                                                                                  |
| GET `/users`                                                    | —                                                                                       | `User[]`                                  | —                                                                                                                  |
| GET `/clients`                                                  | —                                                                                       | `Client[]`                                | —                                                                                                                  |
| POST `/intake`                                                  | `intakeRequest`                                                                         | `{ clientId, caseId }`                    | Creates client (Onboarding) + case on chosen journey + required documents; audits "Created client", "Created case" |
| PATCH `/clients/:id`                                            | `updateClientRequest` (contract, dateOfBirth (`null` clears), importantDates, outreach) | `Client`                                  | —                                                                                                                  |
| POST `/clients/:id/touchpoints`                                 | `touchpointRequest`                                                                     | `Client`                                  | Sets last contact date                                                                                             |
| POST `/clients/:id/communications`                              | `communicationRequest`                                                                  | `Client`                                  | Sets last contact; audits "Client contacted (channel)"                                                             |
| POST `/clients/:id/reveal`                                      | —                                                                                       | `{ ok }`                                  | Audits "Sensitive reveal" (call **before** showing contact details)                                                |
| GET `/cases` · GET `/cases/:id`                                 | —                                                                                       | `Case[]` · `Case`                         | SLA risk recomputed from the deadline at read time                                                                 |
| POST `/cases`                                                   | `createCaseRequest`                                                                     | `Case`                                    | Step 1, SLA 24 h/72 h, required documents; audit                                                                   |
| PATCH `/cases/:id/status`                                       | `caseStatusRequest`                                                                     | `Case`                                    | Timeline + audit (no-op if unchanged)                                                                              |
| POST `/cases/:id/notes`                                         | `caseNoteRequest`                                                                       | `Case`                                    | Timeline                                                                                                           |
| POST `/cases/:id/complete-step`                                 | —                                                                                       | `Case`                                    | Timeline + audit; 409 on last step / closed                                                                        |
| POST `/cases/:id/convert`                                       | `convertCaseRequest`                                                                    | `Case`                                    | Identity Theft Step 1, missing documents, timeline, audit                                                          |
| POST `/cases/:id/meetings`                                      | `meetingRequest`                                                                        | `Case`                                    | Timeline                                                                                                           |
| GET `/alerts`                                                   | —                                                                                       | `Alert[]`                                 | —                                                                                                                  |
| POST `/alerts/:id/link`                                         | `linkAlertRequest`                                                                      | `Alert`                                   | Status → Triaged                                                                                                   |
| PATCH `/alerts/:id`                                             | `alertStatusRequest`                                                                    | `Alert`                                   | Dismiss / undo                                                                                                     |
| POST `/alerts/:id/case`                                         | —                                                                                       | `{ caseId }`                              | Opens case from alert; alert → Linked; audit                                                                       |
| POST `/alerts/:id/escalate`                                     | `convertCaseRequest`                                                                    | `{ caseId }`                              | Converts the alert's Pre-Victim case; alert → Linked; audit                                                        |
| POST `/alerts/:id/reply`                                        | `alertReplyRequest`                                                                     | `Alert`                                   | Communication on client, alert outcome (+ dismiss), case timeline, audit                                           |
| GET `/tasks` · POST `/tasks` · PATCH `/tasks/:id`               | `createTaskRequest` · `updateTaskRequest`                                               | `Task[]` · `Task` · `Task`                | Create: "on behalf of" role, case/client link, audit                                                               |
| GET `/documents` · PATCH `/documents/:id`                       | `updateDocumentRequest`                                                                 | `KiiDocument[]` · `KiiDocument`           | Sets received date when first received                                                                             |
| GET/POST `/templates` · PUT/DELETE `/templates/:id`             | `templateRequest`                                                                       | `Template[]`/`Template`/`{ ok }`          | Variables computed server-side; audits                                                                             |
| GET `/connectors` · POST `/connectors/:id/sync`                 | —                                                                                       | `Connector[]` · `{ connector, imported }` | Simulated (imports nothing)                                                                                        |
| GET `/audit-log` · GET `/onboarding` · GET `/notifications`     | —                                                                                       | lists                                     | —                                                                                                                  |
| POST `/notifications/:id/read` · POST `/notifications/read-all` | —                                                                                       | `Notification` · `{ ok }`                 | —                                                                                                                  |
| GET `/drafts` · POST `/drafts`                                  | `draftRequest`                                                                          | `DraftMessage[]` · `DraftMessage`         | —                                                                                                                  |
| GET `/insights`                                                 | —                                                                                       | `Insight[]`                               | Computed from cases                                                                                                |
| POST `/assistant/messages`                                      | `assistantRequest`                                                                      | `ChatMessage`                             | Canned reply; audits "AI Chat query"                                                                               |

Business rules are applied by the server using the shared functions in `src/domain` (e.g. `openCase`, `completeStep`, `convertCase`, `openCaseFromAlert`). A real backend must implement the same rules; the unit tests in `src/domain/*.test.ts` document them precisely.

## 4. Mock data and the mock server

- **Fixtures** (`src/data/fixtures`) are a faithful port of the prototype's sample data: 14 clients, 12 cases, 22 alerts, 43 tasks, 13 documents, 10 templates, 3 connectors, 2 onboarding checklists, 4 users, generated notifications. All names and organisations are fictional; contact details are pre-masked (`m•••@email.com`).
- `buildSeed(now)` builds a fresh copy with every date placed relative to `now` (so "overdue", "due today" and birthdays stay meaningful). Tests pass a fixed `now` and assert exact numbers.
- **Mock server** (`src/mocks/server.ts`): `fetch`-compatible, JSON-serialises requests and responses, enforces auth, simulates latency (`VITE_MOCK_LATENCY_MS`, default 250 ms; 0 in tests). Data lives in memory and resets on reload, exactly like the prototype.
- **Scenarios**: open any URL with `?scenario=slow` (2.5 s latency), `?scenario=empty` (no records), `?scenario=error` (every read fails with 500). Remembered for the tab; `?scenario=default` resets.
- **Why not MSW**: the app is shared as a single HTML file opened from disk, and service workers can't run on `file://`. The in-process server gives the same request/response fidelity everywhere.
- Mock code is only bundled when `VITE_API_MODE=mock` (dynamic import in `main.tsx`).

## 5. Connecting a real backend

1. Implement the endpoints in §3 (the Supabase schema in `latest_KII_Prototype/supabase` lacks the KII fields — journeys, households, contracts, communications — and would need migrating).
2. Build with `VITE_API_MODE=http` and `VITE_API_BASE_URL=https://…/api`. Nothing else changes in the UI.
3. Replace the demo sign-in with the real identity provider: `POST /auth/login` (or an OAuth redirect) must return a token; the client already sends `Authorization: Bearer` and ends the session on any 401. Prefer an `HttpOnly` session cookie over a token in `sessionStorage` when the backend allows it (`credentials: 'same-origin'` is already set).
4. Run `src/services/api/endpoints.test.ts` against the backend (swap the transport) as a contract test.
