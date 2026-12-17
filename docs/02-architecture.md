# Architecture, structure, dependencies and conventions

Covers deliverables 2 (modernization plan), 4 (project structure), 5 (dependency inventory) and 7 (naming and coding conventions).

## 1. Modernization plan (as executed)

| Phase                   | What was done                                                                                                                                                                                          | Evidence                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| 1 Audit                 | Read all 145 files of `latest_KII_Prototype`; built feature inventory F01–F27, risk register                                                                                                           | `01-audit-report.md`                                             |
| 2 Foundation            | New project in `KII_React_App/`: Vite 7, React 19, TS 5.9 **strict** (+ `noUncheckedIndexedAccess`), ESLint (type-checked strict + jsx-a11y + react-hooks), Prettier, `@/` alias, validated env config | `tsconfig.app.json`, `eslint.config.js`, `src/app/config/env.ts` |
| 3 Design system         | Tokens in CSS variables, Tailwind mapped to tokens, 11 primitives + 5 common + status components, all typed and accessible                                                                             | `04-design-system.md`                                            |
| 4 Data                  | Zod contracts → inferred types; fixture builder; typed API client validating every response; in-process mock server with scenarios                                                                     | `05-data-contracts.md`                                           |
| 5 Migration             | All 27 features ported page by page; business rules moved into `src/domain`                                                                                                                            | `03-feature-mapping.md`                                          |
| 6 A11y & responsive     | Fixes X1–X10, U6–U8; axe in jsdom and in real browsers (light + dark)                                                                                                                                  | `06-accessibility-responsive.md`                                 |
| 7 State & API           | TanStack Query for server state, mutation → invalidation map, 401 handling, route error boundaries                                                                                                     | §3 below                                                         |
| 8 Tests                 | 156 Vitest tests (unit, component, integration, axe) + 59 Playwright tests                                                                                                                             | `07-testing.md`                                                  |
| 9 Quality/security/perf | 0 lint errors/warnings, 0 type errors, 0 vulnerabilities, strict CSP verified                                                                                                                          | `08-security-performance.md`                                     |
| 10 CI/CD                | GitHub Actions workflow, nginx + static-host config, single-file build                                                                                                                                 | `09-ci-cd-deployment.md`                                         |
| 11–12                   | Final validation and these documents                                                                                                                                                                   | `11-production-readiness.md`                                     |

## 2. Layers

```
┌───────────────────────────────────────────────────────────────┐
│ app/        providers (theme, query, auth, tooltip), router,   │
│             layout shell (sidebar, top bar, ⌘K), env config     │
├───────────────────────────────────────────────────────────────┤
│ features/   one folder per area: pages, feature components,    │
│             forms (React Hook Form + Zod), feature tests       │
├──────────────────────────────┬────────────────────────────────┤
│ components/ design system:   │ services/api/  typed client,    │
│  ui/ primitives, common/,    │  endpoints, query keys, query & │
│  status/ domain badges       │  mutation hooks                 │
├──────────────────────────────┴────────────────────────────────┤
│ domain/     pure business rules (no React, no I/O), `now` is a │
│             parameter so every rule is deterministic in tests  │
├───────────────────────────────────────────────────────────────┤
│ data/       Zod schemas (entities, requests) = the contract;   │
│             fixtures (sample data builder)                     │
├───────────────────────────────────────────────────────────────┤
│ mocks/      in-process, fetch-compatible mock server over an    │
│             in-memory DB (only bundled when VITE_API_MODE=mock) │
└───────────────────────────────────────────────────────────────┘
```

Dependency direction is strictly downward: `features → components/services → domain → data`. `domain` never imports React; `mocks` is reached only through `main.tsx` (dynamic import) and tests.

## 3. State management

| Kind of state                         | Where it lives                                                                                                 | Why                                                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Server data (clients, cases, alerts…) | TanStack Query (`services/api/queries.ts`)                                                                     | Caching, request de-duplication, cancellation via `AbortSignal`, retries for network errors only, invalidation after writes |
| Writes                                | `services/api/mutations.ts` — each mutation lists the query keys it invalidates                                | No guessed refreshes; one place to audit                                                                                    |
| Session                               | `AuthProvider` (React context) + token in `sessionStorage`                                                     | Needed app-wide; any 401 ends the session                                                                                   |
| Theme                                 | `ThemeProvider` (context) + `localStorage`                                                                     | Replaces `next-themes`                                                                                                      |
| UI state (filters, open dialogs)      | Component state; deep-linkable bits in the URL (`?open=`, `?focus=`, `?new=1`, `?tab=`, `?sla=risk`, `?view=`) | Shareable links, back button works                                                                                          |
| Per-browser preferences               | `useLocalStorage` (sidebar collapsed, settings toggles)                                                        | Never business data                                                                                                         |

No global store library was added: nothing needed one.

## 4. Project structure

```
KII_React_App/
├── .github/workflows/ci.yml        CI: quality job + E2E job
├── deploy/nginx.conf               Example host config (SPA fallback, cache, CSP)
├── docs/                           This documentation
├── e2e/                            Playwright specs (auth, journeys, keyboard, responsive, states, a11y)
├── public/                         favicon, robots.txt (noindex), _headers, _redirects
├── src/
│   ├── app/
│   │   ├── config/env.ts           Validated VITE_ variables
│   │   ├── layouts/                AppLayout, Sidebar, TopBar, CommandPalette, nav
│   │   ├── providers/              AppProviders, ThemeProvider, queryClient
│   │   └── router/                 routes (lazy), RequireAuth, RouteError/NotFound
│   ├── assets/images/              KII logo
│   ├── components/
│   │   ├── ui/                     Button, Input/Textarea, Select/SimpleSelect, Checkbox/Switch,
│   │   │                           Dialog/Sheet/ConfirmDialog, Menu (dropdown/popover/tooltip),
│   │   │                           Tabs/SegmentedControl, Pill/Tag, Skeleton, FormField
│   │   ├── common/                 PageHeader, Panel, StatCard, States (Empty/Error/QueryState), Markdown
│   │   └── status/                 Severity/Status/Priority/Confidence/Document badges, SLA, Benchmark
│   ├── data/
│   │   ├── fixtures/               base.ts + kiiAdditions.ts (ported sample data), index.ts (buildSeed)
│   │   └── schemas/                entities.ts, requests.ts, zodConfig.ts
│   ├── domain/                     journeys, cases, alerts, tasks, engagement, clientDates, templates,
│   │                               controlCenter, analytics, insights, assistant, ids, time (+ tests)
│   ├── features/                   auth, control-center, alerts, cases, clients, tasks, onboarding,
│   │                               analytics, audit, connectors, templates, settings, assistant
│   ├── hooks/                      useLocalStorage, useSearchParam/useCreateParam, useDocumentTitle
│   ├── mocks/                      server, router (http.ts), handlers, db, scenario, browser
│   ├── services/api/               client, session, endpoints, queryKeys, queries, mutations, useWorkspace
│   ├── styles/                     tokens.css, fonts.css, index.css
│   ├── test/                       setup, renderApp, mockApi, factories
│   ├── types/domain.ts             Types inferred from the Zod schemas
│   └── utils/                      cn, format, export (CSV/printable), sha256
├── index.html                      Theme-before-paint snippet (hash pinned in CSP)
├── playwright.config.ts
├── vite.config.ts                  Build, single-file mode, test + coverage thresholds
└── package.json
```

The suggested `design-system/` folder was folded into `styles/tokens.css` + `tailwind.config.ts` + `components/` to avoid an empty abstraction; `stores/` was not created because no global store is needed.

## 5. Dependency inventory

Runtime (every one is imported by shipped code):

| Package                                                                                                                           | Why                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| react, react-dom 19                                                                                                               | UI runtime                                                                                                    |
| react-router 7                                                                                                                    | Data router, lazy routes, route error elements, hash or browser history                                       |
| @tanstack/react-query 5                                                                                                           | Server-state cache, cancellation, retries, invalidation                                                       |
| zod 4                                                                                                                             | Contracts + runtime validation of every response and request; form schemas (run `jitless` for CSP)            |
| react-hook-form 7 + @hookform/resolvers 5                                                                                         | Form state and validation for every dialog form                                                               |
| @radix-ui/react-{dialog, alert-dialog, dropdown-menu, popover, select, tabs, tooltip, checkbox, switch, collapsible, slot, label} | Accessible primitives (focus management, keyboard, ARIA). Only the 12 actually used; the prototype shipped 27 |
| cmdk                                                                                                                              | Command palette filtering and keyboard model                                                                  |
| sonner                                                                                                                            | Toasts with an ARIA live region                                                                               |
| lucide-react                                                                                                                      | Icons (tree-shaken)                                                                                           |
| class-variance-authority, clsx, tailwind-merge                                                                                    | Variant classes and conflict-free class merging                                                               |
| @fontsource-variable/inter, …/jetbrains-mono                                                                                      | Self-hosted fonts (latin subsets only)                                                                        |

Removed from the prototype: `@supabase/supabase-js`, `next-themes`, `recharts`, `embla-carousel-react`, `vaul`, `input-otp`, `react-day-picker`, `react-resizable-panels`, `date-fns`, 15 unused Radix packages, `lovable-tagger`.

Development: Vite 7, @vitejs/plugin-react, vite-plugin-singlefile, TypeScript 5.9, ESLint 9 + typescript-eslint 8 + react-hooks + jsx-a11y + react-refresh + eslint-config-prettier, Prettier 3 + prettier-plugin-tailwindcss, Tailwind 3.4 + tailwindcss-animate + PostCSS/autoprefixer, Vitest 4 + @vitest/coverage-v8, Testing Library (react, user-event, jest-dom), jsdom, axe-core, Playwright + @axe-core/playwright.

Version choice: current, well-supported majors rather than the newest releases (React Router 8, Vite 8, TypeScript 7, Tailwind 4, ESLint 10 are out); upgrades are listed in `10-decisions-limitations-risks.md`.

## 6. Conventions

- **Files:** components `PascalCase.tsx` (one main component per file; Fast Refresh rule enforced), hooks `useThing.ts`, modules `camelCase.ts`, tests next to code as `*.test.ts(x)`; feature pages `XxxPage.tsx` with a default export (lazy routes).
- **Imports:** `@/` alias for anything outside the current folder; `import type` for types (lint-enforced).
- **Types:** never hand-write an entity type — infer from `data/schemas`. Strict TS, no `any`, no non-null assertions in app code.
- **Business rules:** go in `src/domain` as pure functions taking `now`, with unit tests. Components call them; they never re-implement them.
- **Data access:** pages read through `services/api/queries.ts` and write through `mutations.ts`. Never call `fetch` from a component.
- **Forms:** React Hook Form + a Zod schema per form; wrap every control in `FormField` (label, hint, error, required are wired automatically).
- **Styling:** Tailwind utilities using design tokens only (`bg-primary`, `text-muted-foreground`); no raw colours. `cn()` to merge.
- **Accessibility:** a real `<button>`/`<a>` for every action; icon-only buttons need `aria-label`; one `h1` per page via `PageHeader` (it also sets the tab title); status shown with text, not colour alone.
- **Comments:** explain why, not what; keep the KII context (who asked for a rule and when) where it matters.
