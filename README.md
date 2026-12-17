# KII Consulting.Inc — Case Management (React)

Client onboarding and case management for KII's protective-services work: alerts come in, are linked to clients, and become cases on the **Pre-Victim Onboarding** (5 steps) or **Identity Theft Remediation** (10 steps, 200-hour benchmark) journeys, with tasks, documents, meetings, contracts, touchpoints, templates, an audit log, analytics and the Ask Atlas assistant.

This is the production-grade React rebuild of `../latest_KII_Prototype`. Every prototype feature is preserved (see `docs/03-feature-mapping.md`); the code is now strictly typed, tested, accessible (WCAG 2.2 AA automated checks pass) and ready to connect to a real backend.

> **Internal use only.** The app runs on fictional sample data in memory. Sign-in is a demo check, not real security — don't load real client data until a server-side identity provider is connected (see `docs/10-decisions-limitations-risks.md`).

## Quick start

Requires Node.js 20.19+ (22 recommended) and npm.

```bash
npm ci
npm run dev
```

Open http://localhost:5181 and sign in with the KII account (same user ID and password as the prototype).

For local testing without the real password, create `.env.development.local` with a test hash (this file is git-ignored):

```bash
echo "VITE_MOCK_ACCOUNT_HASH=$(node -e 'process.stdout.write(require("crypto").createHash("sha256").update("kate@kii.com:kii-e2e-test-password").digest("hex"))')" > .env.development.local
```

Then sign in as `kate@kii.com` with the password in `e2e/testAccount.ts`.

## Scripts

| Command                           | What it does                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run dev`                     | Dev server with hot reload (port 5181)                                              |
| `npm run build`                   | Type-check and build to `dist/` (code-split, hidden source maps)                    |
| `npm run build:single`            | One self-contained `dist-single/index.html` that opens from disk (hash URLs)        |
| `npm run preview`                 | Serve `dist/` with the production security headers (port 4181)                      |
| `npm run lint` / `lint:fix`       | ESLint (zero warnings allowed) / auto-fix                                           |
| `npm run format` / `format:check` | Prettier write / check                                                              |
| `npm run typecheck`               | TypeScript, no emit                                                                 |
| `npm run test` / `test:watch`     | Unit, component and integration tests (Vitest)                                      |
| `npm run test:coverage`           | Same, with coverage thresholds                                                      |
| `npm run test:e2e`                | Playwright end-to-end and accessibility tests (run `npm run test:e2e:install` once) |
| `npm run audit:prod`              | Fails on high/critical vulnerabilities in production dependencies                   |
| `npm run validate`                | typecheck + lint + format check + coverage + build (what CI runs)                   |

## Configuration

Copy `.env.example` to `.env.local`. All variables are optional and public (compiled into the bundle):

| Variable               | Default   | Meaning                                                                 |
| ---------------------- | --------- | ----------------------------------------------------------------------- |
| `VITE_API_MODE`        | `mock`    | `mock` = in-browser mock server with sample data; `http` = real backend |
| `VITE_API_BASE_URL`    | `/api`    | Backend base URL in `http` mode                                         |
| `VITE_MOCK_LATENCY_MS` | `250`     | Simulated latency in mock mode                                          |
| `VITE_ROUTER`          | `browser` | `hash` for hosts without SPA rewrites (the single-file build uses it)   |

See loading, empty and error states with `?scenario=slow`, `?scenario=empty` or `?scenario=error` on any URL (`?scenario=default` resets).

## Project layout

```
src/
  app/         providers, router, layout shell (sidebar, top bar, ⌘K), env config
  features/    one folder per area (alerts, cases, clients, tasks, …) with its pages, forms and tests
  components/  design system: ui/ primitives, common/ page building blocks, status/ badges
  domain/      pure business rules (SLA, journeys, renewals, queue, …) with unit tests
  data/        Zod schemas (the data contract) and sample-data fixtures
  services/    typed API client, endpoints, query and mutation hooks
  mocks/       in-process mock server used in mock mode and tests
e2e/           Playwright tests
docs/          audit, architecture, design system, contracts, a11y, testing, security, CI/CD
```

## Documentation

1. `docs/01-audit-report.md` — audit of the prototype, inventory, risks, target architecture
2. `docs/02-architecture.md` — plan, layers, structure, dependencies, conventions
3. `docs/03-feature-mapping.md` — prototype → React parity checklist
4. `docs/04-design-system.md` — tokens and component catalogue
5. `docs/05-data-contracts.md` — schemas, endpoints, mock data, connecting a backend
6. `docs/06-accessibility-responsive.md` — WCAG work, results, manual checks still to do
7. `docs/07-testing.md` — strategy and actual results
8. `docs/08-security-performance.md` — findings and measurements
9. `docs/09-ci-cd-deployment.md` — environments, pipeline, hosting, release, rollback
10. `docs/10-decisions-limitations-risks.md` — decisions, limitations, risks, recommendations
11. `docs/11-production-readiness.md` — checklist with honest status
