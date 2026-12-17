# Production-readiness checklist

Status as of 30 Oct 2026. ✅ done and verified by running it · ⚠️ done but not fully verified · ❌ not done (blocking or outstanding).

## Code quality

| Item                                                            | Status | Evidence                                     |
| --------------------------------------------------------------- | ------ | -------------------------------------------- |
| TypeScript strict (+ `noUncheckedIndexedAccess`), 0 errors      | ✅     | `npm run typecheck`                          |
| ESLint type-checked strict + a11y + hooks, 0 errors, 0 warnings | ✅     | `npm run lint`                               |
| Prettier formatting                                             | ✅     | `npm run format:check`                       |
| No `console.log`; only `console.error`/`warn` for real errors   | ✅     | lint rule `no-console`                       |
| No unused dependencies or dead code from the prototype          | ✅     | dependency inventory in `02-architecture.md` |
| Business rules in one place, unit-tested                        | ✅     | `src/domain`, 99 % statements                |

## Functionality

| Item                                              | Status | Evidence                                      |
| ------------------------------------------------- | ------ | --------------------------------------------- |
| All 27 inventoried features migrated              | ✅     | `03-feature-mapping.md`                       |
| Control Center numbers identical to the prototype | ✅     | Side-by-side check + `workspace.test.ts`      |
| Loading / empty / error states everywhere         | ✅     | `app.test.tsx`, `e2e/states.spec.ts`          |
| Deep links and hash routing                       | ✅     | Tests use deep links; single-file smoke test  |
| Single-file shareable build                       | ✅     | `npm run build:single`, opened from `file://` |

## Tests

| Item                                                               | Status | Evidence                                   |
| ------------------------------------------------------------------ | ------ | ------------------------------------------ |
| 156 unit/component/integration tests pass, coverage thresholds met | ✅     | `npm run test:coverage`                    |
| 59 E2E tests pass (Chromium desktop + mobile)                      | ✅     | `npm run test:e2e`                         |
| Firefox / WebKit E2E                                               | ❌     | Configured (`E2E_ALL_BROWSERS=1`), not run |

## Accessibility & responsive

| Item                                                         | Status | Evidence                                         |
| ------------------------------------------------------------ | ------ | ------------------------------------------------ |
| axe WCAG 2.2 A/AA incl. contrast, light + dark, 0 violations | ✅     | `e2e/a11y.spec.ts`                               |
| Keyboard: skip link, focus management, dialogs, row links    | ✅     | `e2e/keyboard.spec.ts`                           |
| No horizontal page scroll at desktop and phone widths        | ✅     | `e2e/responsive.spec.ts`                         |
| Manual screen-reader, zoom 200/400 %, forced-colours pass    | ❌     | Checklist in `06-accessibility-responsive.md` §4 |

## Security

| Item                                                       | Status                              | Evidence                                              |
| ---------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------- |
| 0 known vulnerabilities (all dependencies)                 | ✅                                  | `npm audit`                                           |
| Strict CSP and security headers, app runs clean under them | ✅                                  | Production build via `vite preview`: 0 CSP violations |
| Runtime validation at API boundaries                       | ✅                                  | Zod in client and mock server                         |
| **Server-side authentication and authorisation**           | ❌ **Blocker for real client data** | Demo sign-in only (`10-…` §2.1)                       |
| Secrets kept out of the bundle                             | ✅                                  | No secrets exist; `env.ts` warns                      |

## Build, CI/CD, operations

| Item                                                               | Status | Evidence                                                    |
| ------------------------------------------------------------------ | ------ | ----------------------------------------------------------- |
| Reproducible install (`package-lock.json`, `npm ci`), Node ≥ 20.19 | ✅     |                                                             |
| Production build, code-split, no size warnings                     | ✅     | `npm run build`                                             |
| CI workflow (quality + E2E jobs)                                   | ⚠️     | Written; not run on GitHub (no repository yet)              |
| Hosting config: SPA fallback, caching, headers                     | ✅     | `deploy/nginx.conf`, `public/_headers`, `public/_redirects` |
| Error boundaries and recovery                                      | ✅     | `RouteError.tsx` (incl. stale-chunk reload)                 |
| Monitoring / error reporting                                       | ❌     | Recommended (`09-…` §4)                                     |
| Backend / persistence                                              | ❌     | Mock server only (`05-…` §5)                                |
| Deployed environment smoke test                                    | ❌     | No environment available                                    |

**Verdict:** ready as a high-quality, tested front end and as a shareable prototype. **Not ready for real client data** until a backend with server-side authentication exists and the manual accessibility pass is done.
