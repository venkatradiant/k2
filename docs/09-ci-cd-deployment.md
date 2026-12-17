# CI/CD and deployment

## 1. Environments

| Environment         | How                                                             | API mode                                 | Notes                                                                                     |
| ------------------- | --------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------- |
| Development         | `npm run dev` (http://localhost:5181)                           | mock, 250 ms latency                     | Optional `.env.development.local` with `VITE_MOCK_ACCOUNT_HASH` for a local test password |
| Test                | Vitest (jsdom) and Playwright (dev server on :5191)             | mock, 0 ms                               | Test-only password hash injected by `playwright.config.ts`                                |
| Staging             | `npm run build` with staging env vars, deployed like production | mock today; `http` once a backend exists | Use the real sign-in                                                                      |
| Production          | `npm run build`, static host                                    | `http` (when a backend exists)           | Must not ship with the demo sign-in for real client data                                  |
| Shareable prototype | `npm run build:single` → `dist-single/index.html`               | mock                                     | Opens from disk; hash URLs                                                                |

All configuration is `VITE_` variables validated by `src/app/config/env.ts` (see `.env.example`). They are compiled into the bundle and public — never put secrets there. Build once per environment.

## 2. CI pipeline — `.github/workflows/ci.yml`

Runs on pushes to `main` and on pull requests (Node 22, `npm ci` from the lockfile):

1. **quality**: `typecheck` → `lint` (zero warnings allowed) → `format:check` → `test:coverage` (thresholds enforced) → `build` → `build:single` → `audit:prod` (fails on high/critical). Uploads coverage and both builds as artifacts.
2. **e2e**: installs Chromium, runs `test:e2e` (journeys, keyboard, responsive, scenarios, axe WCAG 2.2 AA in light/dark), uploads the HTML report.

Every step is an npm script, so the same checks run locally with `npm run validate && npm run test:e2e`. The workflow file was written for GitHub Actions but has not been run there (this project folder is not a git repository yet).

## 3. Hosting

The build is static (`dist/`). Requirements for the host:

1. **SPA fallback**: unknown paths serve `index.html` (deep links like `/cases/case-r`). Provided as `deploy/nginx.conf` and `public/_redirects` (Netlify/Cloudflare Pages). Hosts without rewrites: build with `VITE_ROUTER=hash`.
2. **Caching**: `/assets/*` immutable for a year (content-hashed names); `index.html` `no-cache`.
3. **Security headers**: CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag` — in `deploy/nginx.conf`, `public/_headers`, and mirrored in `vite preview` so `npm run preview` tests them.

### CSP script hash

`index.html` has one inline script (applies the saved theme before first paint). Its SHA-256 is pinned in the CSP (`sha256-PtA0okAH…`). If that snippet changes, recompute and update the three places:

```bash
npm run build && python3 -c "import re,hashlib,base64;s=open('dist/index.html').read();m=re.search(r'<script>(.*?)</script>',s,re.S).group(1);print('sha256-'+base64.b64encode(hashlib.sha256(m.encode()).digest()).decode())"
```

## 4. Monitoring and logging

Errors are caught by route error boundaries and logged with `console.error`; failed contract validation logs the Zod issue tree. No monitoring service is wired in. Recommended: add an error reporter (e.g. Sentry) in `RouteError.tsx` and `services/api/client.ts` — both are single points where errors pass — and upload the hidden source maps to it, not to the public host.

## 5. Release checklist

1. `npm ci && npm run validate && npm run test:e2e` all green (CI does this).
2. Build with the target environment's variables; confirm `VITE_API_MODE` and base URL.
3. Deploy `dist/` to staging; smoke test: sign in, open a deep link, complete a journey step, open an alert drawer, reload on a deep link, check the browser console for CSP reports.
4. Promote the same artefact to production.
5. Keep the previous `dist/` (or host deployment) available.

## 6. Rollback

The app is static and stateless: roll back by redeploying the previous build artefact (CI keeps each run's `dist` for 7 days; extend retention or publish releases for longer). Because `index.html` is never cached and assets are content-hashed, users get the rolled-back version on their next load. If an old tab requests a chunk that no longer exists, the route error page offers a reload ("A newer version of the app is available").
