# Design system

The visual language of the prototype is kept (KII palette, Inter, calm tinted status pills, ink sidebar). What changed is that it is now one system: tokens in one file, components in one place, and accessibility built into the components rather than each page.

## 1. Foundations

### Colour tokens — `src/styles/tokens.css`

HSL triplets used as `hsl(var(--token))`; `tailwind.config.ts` maps each to a utility (`bg-primary`, `text-muted-foreground`, `border-input`, …) with alpha support (`bg-primary/10`). The `.dark` class redefines every token.

| Role                         | Tokens                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------- |
| Surfaces                     | `background`, `card`, `popover`, `muted`, `secondary`, `accent` (+ `-foreground`) |
| Brand / action               | `primary`, `ring`                                                                 |
| Semantic                     | `success`, `warning`, `destructive`, `info`, `status-monitoring`                  |
| Lines                        | `border` (dividers), `input` (form control borders)                               |
| Sidebar (ink in both themes) | `sidebar-background`, `-foreground`, `-primary`, `-accent`, `-border`, `-ring`    |

Changes from the prototype (contrast, WCAG 1.4.11 non-text contrast): `--input` darkened (78 % → 60 % lightness) so form borders reach 3:1; light-theme `--ring` darkened for a 3:1 focus ring; sidebar foreground lightened slightly. Status colours were already tuned on 21 Oct and are unchanged.

### Typography

Inter Variable (UI) and JetBrains Mono Variable (code), self-hosted, latin subsets. Scale: `text-2xs` (11 px, the minimum — replaces the prototype's 10 and 10.5 px), `xs` 12, `sm` 14, `base` 16, `lg`, `xl`, `2xl` (page titles). Numbers in tables use `.tabular`.

### Spacing, radius, elevation

Tailwind's 4 px spacing scale. Radius `--radius` 10 px (`rounded-lg`), `md` 8, `sm` 6, `xl` 12 (cards). Shadows: `shadow-surface` (cards), `shadow-raised` (hover), `shadow-topbar`.

### Breakpoints

`sm` 640, `md` 768, `lg` 1024 (sidebar appears), `xl` 1280, `2xl` 1536. Content max width 1440 px.

### Motion

Short fades/slides from `tailwindcss-animate`; `prefers-reduced-motion` reduces all animation and transition durations to ~0 (`styles/index.css`).

### States

Hover: `hover:bg-accent`. Focus: 2 px `ring` with offset, keyboard only (`focus-visible`). Disabled: 50 % opacity, no pointer events. Loading: `Button loading` (spinner + `aria-busy`), skeletons with a `status` role. Error: `aria-invalid` + destructive border + message linked by `aria-describedby`. Selected: `aria-pressed`/`aria-selected`/`aria-current` plus a visual change, never colour alone.

## 2. Component catalogue

### Primitives — `src/components/ui`

| Component                                                          | Purpose / variants                                                                                                                                                 | Accessibility built in                                                                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                                           | `variant`: primary, outline, secondary, ghost, destructive, destructive-outline, link · `size`: sm, md, lg, icon, icon-sm · `loading` · `asChild` (style a `Link`) | Defaults to `type="button"`; loading sets `aria-busy` and disables                                                                                              |
| `FormField`                                                        | Label + control + hint + error                                                                                                                                     | Generates ids; labels the control; wires `aria-describedby`, `aria-invalid`, `aria-required`; announces errors; visual `*` plus "(required)" for screen readers |
| `Input`, `Textarea`                                                | Text controls                                                                                                                                                      | Join their `FormField` automatically                                                                                                                            |
| `Select`, `SimpleSelect`                                           | Radix select; `SimpleSelect` takes a string/option list                                                                                                            | Keyboard, typeahead; labelled by its `FormField` or `aria-label`                                                                                                |
| `Checkbox`, `CheckboxField`, `Switch`                              | Boolean inputs                                                                                                                                                     | `CheckboxField` has a clickable label; ≥ 24 px target                                                                                                           |
| `Dialog`/`DialogContent`, `SheetContent` (drawer), `ConfirmDialog` | Modal dialog, side drawer, destructive confirmation                                                                                                                | Focus trap, Escape, title/description required, **focus returns to the opener** even for dialogs opened from state or the URL; confirm starts on Cancel         |
| `DropdownMenu*`, `Popover*`, `Tooltip`                             | Menus, popovers, hints                                                                                                                                             | Radix keyboard models; tooltips are supplementary only                                                                                                          |
| `Tabs*`                                                            | Section tabs (Case detail)                                                                                                                                         | `tablist` semantics, arrow keys                                                                                                                                 |
| `SegmentedControl`                                                 | Switch between views of one list (Alerts, Cases, Tasks)                                                                                                            | `group` with label; each option `aria-pressed`; optional count and "alert" emphasis. Replaces three different prototype switchers                               |
| `Pill`, `Tag`                                                      | Tinted status pill (tones red/amber/green/blue/violet/gray, optional dot); small uppercase tag                                                                     | Colour is never the only signal (text always present)                                                                                                           |
| `Skeleton`, `PageSkeleton`                                         | Loading placeholders                                                                                                                                               | `PageSkeleton` is a polite `status` with a label                                                                                                                |

### Common — `src/components/common`

| Component                                                | Purpose                                                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `PageHeader`                                             | Eyebrow, `h1` (focus target after navigation), description, actions; sets the browser tab title                    |
| `Panel`                                                  | Titled card section with optional "see all" link and footer (one component replaces the prototype's two copies)    |
| `StatCard`                                               | Metric tile; becomes a link when given `to`                                                                        |
| `EmptyState`, `ErrorState`, `ListSkeleton`, `QueryState` | The four data states. `QueryState` renders loading/error(+retry)/data for any query so every page behaves the same |
| `Markdown`                                               | Safe renderer for assistant replies (bold, code, lists, rules) — builds React nodes, never HTML                    |

### Status — `src/components/status`

`SeverityBadge`, `CaseStatusBadge`, `AlertStatusBadge`, `TaskStatusBadge`, `PriorityBadge`, `DocumentStatusBadge`, `ConfidenceBadge` (with explanation tooltip), `SlaIndicator` (countdown + risk), `BenchmarkBar` (200-hour meter with `role="meter"`). Each includes screen-reader text such as "Severity:" so the meaning doesn't depend on colour.

## 3. Usage rules

1. Reuse first: check this catalogue before writing markup. Extend with a variant before creating a new component.
2. Only tokens: no hex/HSL values in components.
3. Every form control sits in a `FormField` (or has an `aria-label` when it's a standalone filter).
4. Every list/table row that navigates contains a real link or button (`row-link` stretches it over the row for mouse users).
5. One `PageHeader` per page, rendered unconditionally (so focus after navigation lands on a stable heading).

### Examples

```tsx
<FormField label="Title" error={errors.title?.message} required>
  <Input {...register('title')} />
</FormField>

<SegmentedControl label="Task view" value={view} onChange={setView}
  options={[{ id: 'mine', label: 'My tasks', count: 8 }, { id: 'overdue', label: 'Overdue', count: 5, alert: true }]} />

<QueryState query={useCases()} loading={<PageSkeleton label="Loading cases" />}>
  {(cases) => <CasesTable cases={cases} />}
</QueryState>
```

Every component above is exercised by `src/components/components.test.tsx` or by the feature tests, and by the axe scans of every page.
