# Composition — Page & Dashboard Hygiene

How the layers assemble into whole screens, checked for what makes a page work: a clear task,
honest content, findable actions, and fast first paint. Choosing a page's look, section order,
and layout family is direction work (`SKILL.md` → Visual direction: hand-off); this file reviews
the result.

> **craft-ux tie-in:** Before imposing any layout paradigm, read the repo's existing page shells and layout wrappers first (`Glob **/layout.tsx` or equivalent) to understand the grid and nav chrome already in place.

> **See also**
>
> - Spacing, typography, and color tokens → [layer-1-tokens.md](layer-1-tokens.md)
> - Component-level patterns (forms, modals, buttons, cards, pricing tier rules) → [layer-3-components.md](layer-3-components.md)
> - Implementation guidance and primitive usage → [layer-2-primitives.md](layer-2-primitives.md)
> - Anti-patterns to avoid, including the default look → [anti-patterns.md](anti-patterns.md)
> - The motion floor → [layer-5-motion.md](layer-5-motion.md)

---

## SaaS Dashboard Layout

```
┌─────────────────────────────────────────────────────────┐
│ Top Bar (56–64 px): logo, search, user menu             │
├──────────┬──────────────────────────────────────────────┤
│ Sidebar  │  Main content area                            │
│ 240–280  │  (breadcrumbs if depth > 2)                   │
│ collapsed│                                               │
│  64–80   │  Cards / data / forms                         │
│          │                                               │
└──────────┴──────────────────────────────────────────────┘
```

For the navigation-pattern-by-hierarchy table (sidebar vs top nav vs tabs vs breadcrumbs), see
[layer-3-components.md](layer-3-components.md) → Navigation. Sidebar collapse state persists across
sessions; active state visually distinct from hover.

---

## Dashboard Content Hierarchy

1. **Value-first metrics.** "You saved 4 hours" > raw numbers. Surface insight, not data.
2. **Actionable insights.** Every metric should imply a next action.
3. **Progressive disclosure.** Summary → detail on demand. Don't dump 50 fields on a card.
4. **Role-based views.** Different personas need different data on the same dashboard. Don't
   build one giant dashboard for everyone.
5. **Time-to-first-value.** New users land and immediately see what to do. Empty dashboard with
   no CTA = activation bleeding.

A Bento or mixed-span grid needs real content in every cell and a sensible reading order on
mobile; blank tiles and fabricated metrics are filler (`anti-patterns.md` → Filler Bento cells).

---

## Data Visualization

- Use domain-appropriate semantic and categorical colors with consistent meanings; red/green
  conventions vary by context, so do not assume every positive number is a success state
- Pattern/icon backup for colorblind accessibility (don't rely on color alone)
- Always include legends
- Axis labels are mandatory
- Truncate long labels with tooltips
- Numeric columns use `font-variant-numeric: tabular-nums`
- Empty state when filters return zero results

---

## Empty States (Dashboard)

For the base empty-state pattern (icon + headline + description + CTA), see
[layer-4-states.md](layer-4-states.md) → Empty States. Dashboard-specific application:

- **Brand-new account:** design a composed "getting started" view that walks the user to
  activation — not just an icon and a button.
- **Filtered list returning zero:** explain what filter is hiding results and offer a one-click
  "clear filters" action.
- The dashboard empty state is your single highest-leverage onboarding surface. Treat it as a
  feature, not a placeholder.

---

## Settings Pages

See [layer-3-components.md](layer-3-components.md) → Settings Pages for the canonical bucket +
side-panel layout and Danger Zone rules.

---

## Toast / Notification Timing

See [layer-3-components.md](layer-3-components.md) → Notifications, Toasts, and Tooltips for the
canonical timing formula, stacking rules, and dismissal behavior.

---

## URL State for Dashboards

URL must reflect:

- Active filters
- Current tab
- Pagination
- Expanded panels
- Search query

Use `nuqs` or equivalent. Users expect to share URLs and have the recipient see the same view.

---

## Public pages: what to check

Whatever the direction, a public page must:

- **Make the offer clear quickly** and give an understandable next step on the first screen, at
  mobile width too. Judge wrapping at actual widths rather than a word or line count.
- **Show real evidence.** Testimonials, logos, metrics, and product previews are real or visibly
  labeled as illustrative; never manufacture them to fill a section. Put genuine proof near the
  claim it supports.
- **Reach the legal furniture.** Footer legal links and consent banners follow
  [layer-3-components.md](layer-3-components.md) → Footer Legal Links & Consent Banners.
- **Cap content width** on ultrawide screens (a max-width with auto margins), so lines stay readable.

---

## CTA Button Design

For universal button rules (touch target, copy patterns, transitions), see
[layer-3-components.md](layer-3-components.md) → Buttons. Page-level checks:

- **Sizing:** use a comfortable target and proportional padding, appropriate to the page density
- **Color:** create a clear emphasis relationship against the section; hue alone does not create urgency
- **Frequency:** one primary CTA per viewport. Secondary CTAs are ghost or text style — never
  two equally-weighted CTAs side by side
- **Hierarchy:** if a secondary action exists (e.g. "watch demo"), it must look distinctly
  secondary — not just a different color of the same shape
- **One label per intent:** "Get in touch", "Contact us", and "Let's talk" on one page are the
  same action wearing three labels — pick one and reuse it in nav, hero, and footer
- **Wrapping:** avoid awkward button labels without truncating meaningful or translated text;
  adjust available width and layout before forcing shorter copy
- **Contrast check before shipping:** every CTA's text passes WCAG AA against its own background
  (ghost buttons over photos need a scrim, backdrop, or stroke) — same check for form inputs,
  placeholders, and focus rings against their section background

---

## Pricing Tables

See [layer-3-components.md](layer-3-components.md) → Pricing Tables for the canonical tier rules
(max count, highlight method, toggle, alignment). On a page, also:

- Show billing period and actual commitment clearly; do not choose a default to obscure the price
- A recommended-plan cue is quiet and honest; never invent popularity

---

## Form Optimization for Conversion

For the canonical form rules (single column, label position, blur validation, placeholder
patterns) see [layer-3-components.md](layer-3-components.md) → Forms. Conversion-specific:

- Single-column forms complete faster with fewer skipped fields than multi-column; every optional
  field costs completions — the phone field is the classic offender. Cut anything you won't act on.

---

## Above-the-Fold Performance

- LCP under 2.5 s
- CLS under 0.1
- INP under 200 ms
- Hero image: explicit dimensions, `priority`/`fetchpriority="high"`, optimized format
- Fonts: `next/font` (or framework equivalent) with `font-display: swap`
- Preconnect to CDN/asset domains
- Above-fold should render before any heavy client JS hydrates
