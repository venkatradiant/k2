# Test strategy and results

## 1. Strategy

| Level       | Tool                                                                         | What                                                                                                                                                                                                                                                                                                          | Where                                                |
| ----------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Unit        | Vitest                                                                       | Every business rule in `src/domain` (SLA, journeys, conversions, benchmark, cadence, renewals, annual reviews, quarterly gap, birthdays, outreach, task buckets, alert filters, templates, Control Center queue, analytics, insights, assistant), utilities (format, CSV/HTML escaping, SHA-256 test vectors) | `src/domain/*.test.ts`, `src/utils/utils.test.ts`    |
| Contract    | Vitest                                                                       | Every endpoint against the mock server: schemas, auth, 401/404/409/422, multi-step flows, audit side effects; API client error handling (network, contract mismatch, 401 listener, cancellation)                                                                                                              | `src/services/api/*.test.ts`                         |
| Component   | Vitest + Testing Library                                                     | Button, FormField wiring, SegmentedControl, ConfirmDialog, Markdown safety, status badges, QueryState                                                                                                                                                                                                         | `src/components/components.test.tsx`                 |
| Integration | Vitest + Testing Library, real router + providers + lazy pages + mock server | Every feature's main workflows, deep links, loading/empty/error states, axe scan of every page                                                                                                                                                                                                                | `src/app/app.test.tsx`, `src/features/**/*.test.tsx` |
| End-to-end  | Playwright (Chromium desktop + Pixel 7)                                      | Sign-in/out, alert → case → step, create case, intake, reply + history, keyboard, responsive, scenarios, axe WCAG 2.2 AA with colour contrast in light and dark                                                                                                                                               | `e2e/*.spec.ts`                                      |

Practices: time-dependent rules take `now` and tests pin it; fixtures come from the same builder as the app; tests query by role and accessible name (no test ids, no implementation details); each integration test gets a fresh mock database; no snapshot tests.

Coverage thresholds (enforced by `npm run test:coverage`): `src/domain/**` ≥ 95 % statements/functions/lines, ≥ 90 % branches; `src/services/**` ≥ 85/75/85/85; whole project ≥ 75/65/70/75.

## 2. Results (from actual runs on 30 Oct 2026)

`npm run test:coverage` — **15 files, 156 tests, all passed**. Coverage (v8, Vitest 4):

| Scope              | Statements | Branches | Functions | Lines  |
| ------------------ | ---------- | -------- | --------- | ------ |
| All files          | 90.1 %     | 79.5 %   | 86.1 %    | 91.3 % |
| `src/domain`       | 98.9 %     | 91.1 %   | 97.6 %    | 99.2 % |
| `src/services/api` | 95.6 %     | 86.0 %   | 94.2 %    | 97.2 % |

`npm run test:e2e` — **59 tests, all passed** (Chromium desktop: auth 2, journeys 4, keyboard 5, responsive 3, states 3, accessibility 33; Pixel 7 mobile: auth, journeys, responsive).

Also run: single-file build opened from `file://` (sign-in, Control Center, case page via hash routes, fonts, no console errors); production build under the strict Content-Security-Policy via `vite preview` (6 pages, 0 CSP violations, 0 console errors); side-by-side comparison of the Control Center with the original prototype (identical numbers and ordering).

## 3. Not covered by automation

- Firefox and WebKit (config ready: `E2E_ALL_BROWSERS=1`; browsers not installed here).
- Real screen readers and zoom/reflow (see `06-accessibility-responsive.md` §4).
- Web Speech voice input (browser permission prompt) — covered by code review only.
- Printable PDF window content (opens a new tab; the HTML generation and escaping are unit-tested).
- Behaviour against a real backend (none exists yet); the contract tests are ready to point at one.

## 4. Commands

```bash
npm run test            # unit + component + integration (jsdom)
npm run test:coverage   # same, with coverage thresholds
npm run test:e2e        # Playwright; starts its own dev server with a test-only sign-in
```

The real account's password is never in the repository. Tests use a test password whose hash is injected only into test runs (`VITE_MOCK_ACCOUNT_HASH`, see `e2e/testAccount.ts`).
