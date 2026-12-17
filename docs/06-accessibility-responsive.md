# Accessibility and responsive design

Target: WCAG 2.2 level AA. Automated checks catch only part of what WCAG requires, so this document separates what was **verified automatically**, what was **checked by hand during development**, and what **still needs a manual pass** with assistive technology.

## 1. Fixes for the audit findings

| #   | Finding (prototype)                                             | Fix                                                                                                   | How it's checked                                      |
| --- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| X1  | Clickable table rows unreachable by keyboard                    | First cell holds a real link/button, stretched over the row for mouse users (`.row-link`)             | `e2e/keyboard.spec.ts` (Tab to row, Enter opens case) |
| X2  | View switchers exposed no state                                 | `SegmentedControl` (`group` + `aria-pressed`); Case sections use real tabs                            | Unit + E2E                                            |
| X3  | Masked contact details blurred but readable by screen readers   | Hidden values are not rendered; "Email hidden" label; reveal audited first                            | `clients.test.tsx`                                    |
| X4  | No skip link                                                    | "Skip to main content" is the first Tab stop                                                          | `e2e/keyboard.spec.ts`                                |
| X5  | Static tab title, no focus management on navigation             | `PageHeader` sets "Page · KII Consulting.Inc"; focus moves to the new page's `h1` after route changes | Unit (title), E2E (focus)                             |
| X6  | Required/errors visual only                                     | `FormField` wires `aria-required`, `aria-invalid`, `aria-describedby`; errors use `role="alert"`      | `components.test.tsx`, form tests                     |
| X7  | Journey stepper state only in `title`                           | `aria-current="step"` + screen-reader "complete/current" text                                         | `e2e/responsive.spec.ts`                              |
| X8  | Chat and loading not announced                                  | Conversation is a polite live region; typing indicator is a `status`; skeletons announce "Loading…"   | Integration tests                                     |
| X9  | 10–10.5 px text                                                 | Minimum 11 px (`text-2xs`)                                                                            | Code review                                           |
| X10 | Small icon buttons                                              | ≥ 32 px icon buttons; ≥ 24 px for every target (2.5.8)                                                | Code review                                           |
| —   | Dialog focus lost on close (dialogs opened from URL/state)      | Focus returns to the opener (or the page heading if the opener is gone)                               | `e2e/keyboard.spec.ts`                                |
| —   | Undo toast unreachable while a modal drawer is open             | Dismiss closes the drawer first                                                                       | `alerts.test.tsx`                                     |
| —   | Label-in-name mismatches (avatar button "KK", sidebar collapse) | Visible text is part of the accessible name (2.5.3)                                                   | axe in Playwright                                     |
| —   | Form borders and focus ring below 3:1                           | `--input` and `--ring` tokens darkened (1.4.11)                                                       | axe colour-contrast in Playwright, light + dark       |

Other built-in behaviour: semantic landmarks (`main`, `nav "Main"`, `aside`), one `h1` per page, section headings `h2`/`h3`, table captions and `scope="col"`, `aria-live` counts on filtered lists, status pills include screen-reader prefixes ("Severity: High"), `prefers-reduced-motion` honoured, theme applied before first paint.

## 2. Automated results (actually run)

| Check                                                                                                          | Scope                                                                                             | Result       |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------ |
| axe-core in jsdom (`src/app/app.test.tsx`)                                                                     | 14 pages + intake dialog (colour contrast not computable in jsdom)                                | 0 violations |
| axe-core in Chromium (`e2e/a11y.spec.ts`), tags wcag2a/aa, wcag21a/aa, wcag22aa, **including colour contrast** | Sign-in + 16 routes (incl. open drawers/tabs) × light and dark = 33 scans                         | 0 violations |
| Keyboard E2E (`e2e/keyboard.spec.ts`)                                                                          | Skip link, row links, focus after navigation, ⌘K, dialog focus trap/Escape/return, view switchers | Pass         |
| ESLint `jsx-a11y` recommended                                                                                  | All source                                                                                        | 0 errors     |

## 3. Responsive behaviour

- Mobile first; sidebar becomes a drawer below 1024 px; content padding 16 px on phones.
- Data tables scroll **inside their panel** on narrow screens and hide lower-priority columns (`md:`/`lg:` breakpoints). The page itself never scrolls sideways — verified for 10 routes at desktop and Pixel 7 widths (`e2e/responsive.spec.ts`). That test found and fixed a real bug: visually-hidden table header labels escaped the scroll container and widened the Alerts page by 57–377 px.
- The journey stepper is a horizontal track from 768 px and a vertical, readable list below (verified at 360 px).
- Popovers and dialogs are capped to the viewport (`calc(100vw - 2rem)`, `100dvh`).
- Case key facts reflow from 5 to 2 columns before they get cramped.

## 4. Still to do manually (not claimed as done)

Automated tools can't judge reading order quality, the usefulness of announcements, or real screen-reader behaviour. Before release:

1. **Screen readers:** NVDA + Firefox and VoiceOver + Safari through sign-in, alert triage (link → open case → reply), case detail (complete step, convert), intake. Confirm drawer titles are read, live regions aren't chatty, toasts are announced.
2. **Zoom/reflow:** 200 % and 400 % browser zoom at 1280 px (1.4.4, 1.4.10); text-spacing bookmarklet (1.4.12).
3. **Windows High Contrast / forced colours:** focus rings and pills remain visible.
4. **Touch:** iOS Safari and Android Chrome on real devices (target sizes, drawers, select menus).
5. **Firefox and WebKit** E2E runs (`E2E_ALL_BROWSERS=1 npm run test:e2e` after `npx playwright install`) — only Chromium was run here.
