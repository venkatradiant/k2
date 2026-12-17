# Migration decisions, known limitations, risks and recommendations

## 1. Decisions

| Decision                                                                                   | Why                                                                                                                  | Alternative considered                                                        |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Keep Tailwind 3.4 + Radix (shadcn-style)                                                   | Preserves the prototype's look exactly and every class token; lowest-risk path                                       | Tailwind 4 (CSS-first config) — recommended later                             |
| Current stable majors, not the newest (React Router 7, Vite 7, TS 5.9, ESLint 9, Vitest 4) | Mature tooling compatibility (typescript-eslint, plugins); fewer unknowns                                            | React Router 8, Vite 8, TypeScript 7 (native), ESLint 10 — upgrade path below |
| In-process fetch-compatible mock server instead of MSW                                     | Works in the single-file build opened from `file://` where service workers can't run; same request/response fidelity | MSW (kept as an option for tests if wanted)                                   |
| Business rules in `src/domain`, used by the mock server                                    | Rules are tested once, shared, and document what a real backend must do                                              | Rules inside pages (prototype)                                                |
| Drop Supabase live mode                                                                    | Unreachable in the prototype and its schema has none of the KII data                                                 | Port it — would have shipped dead code                                        |
| No global store (Redux/Zustand)                                                            | Server state is in TanStack Query; the rest is local                                                                 | Adding one would be unjustified complexity                                    |
| React Hook Form + Zod for dialog forms; plain controlled state for small inline loggers    | Consistent validation where there are rules; no ceremony where there are none                                        | RHF everywhere                                                                |
| Credential check behind the API with the same hash                                         | Keeps the current password working and the UI free of the hash; a backend replaces it without UI changes             | Change the password (not my call)                                             |
| Small UX fixes during migration (listed in `03-feature-mapping.md` with ✅*)               | Each fixes an accessibility or correctness problem found during the audit                                            | Strict 1:1 port                                                               |

## 2. Known limitations

1. **Sign-in is not real security.** It runs in the browser (inside the mock server). Anyone with the bundle can bypass it. Do not load real client data until a server-side identity provider is in place.
2. **No backend.** Data lives in memory and resets on reload, as in the prototype. Connecting one = implementing `05-data-contracts.md`.
3. **Single user, no roles.** Advisor and Cyber Expert are named step owners, not logins; nothing is permission-checked.
4. **Settings toggles** (notifications, mask by default, require close reason) are remembered per browser but don't change behaviour — same as the prototype, now clearly labelled.
5. **Notifications** are generated once from the sample data (not live), as in the prototype.
6. **Audit gaps carried over:** linking/dismissing alerts, task status changes, notes, meetings, touchpoints and document status changes are not audited (same as the prototype). Recommended to add server-side.
7. **200-hour benchmark** uses sample hours; how hours are counted is still to be confirmed by KII. The "at risk" 80 % threshold is a placeholder.
8. **Ask Atlas** gives canned replies only; the prototype's AI edge function was part of the unreachable live mode.
9. **Only Chromium** was used for E2E here; Firefox/WebKit are configured but not run.
10. **Not run in CI yet** (no git repository); the workflow is ready.

## 3. Risk register (current)

| Risk                                              | Likelihood | Impact                                 | Mitigation                                                                         |
| ------------------------------------------------- | ---------- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| Real data loaded behind the demo sign-in          | Medium     | High                                   | Release checklist blocks it; implement server auth first                           |
| Backend rules diverge from the UI's expectations  | Medium     | Medium                                 | Domain unit tests + contract tests (`endpoints.test.ts`) as the spec               |
| New sample-data time edge cases (month ends, DST) | Low        | Low                                    | Rules take `now`; tests pin it; date inputs use local time                         |
| CSP hash goes stale when `index.html` changes     | Low        | Medium (theme flash or blocked script) | Documented recompute step; `vite preview` uses the same CSP so it shows up locally |
| Library majors move on                            | Certain    | Low                                    | Upgrade list below; CI catches regressions                                         |

## 4. Recommendations (in order)

1. Backend + server-side authentication/authorisation, then switch `VITE_API_MODE=http`.
2. Add audit entries for the actions listed in limitation 6.
3. Manual accessibility pass (screen readers, zoom, forced colours) per `06-…` §4; run E2E on Firefox/WebKit.
4. Put the project in git, enable the CI workflow, add branch protection on the `validate` and `e2e` jobs.
5. Wire error monitoring (Sentry or similar) at the two error choke points; upload hidden source maps there.
6. Make Settings toggles functional (e.g. "require a reason to close a case" as a server rule).
7. Upgrade path when convenient: Tailwind 4, React Router 8, Vite 8 (+ Vitest 5), TypeScript 7, ESLint 10 — one at a time, CI green between each.
8. Run Lighthouse / field Core Web Vitals after the first deployment.
