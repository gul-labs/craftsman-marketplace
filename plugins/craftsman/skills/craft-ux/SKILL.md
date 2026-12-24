---
name: craft-ux
description: >-
  Reviews and hardens the look-and-feel layer of an existing interface: accessibility and contrast,
  phone layout, dark mode, forms, dialogs, tables, loading/empty/error/disabled states, design
  tokens, motion, and whether the app has the generic AI look. Use when someone says "review this
  component", "is my app accessible", "it looks broken on mobile", "dark mode is unreadable", "does
  this look AI-generated", "check my loading and error states", "audit my design tokens",
  "standardize our spacing and colors" or "run a live UI audit", and when building a component or a
  token system. It does not choose a visual direction: to design a new page or change how a site
  looks, use a style engine such as design-taste-frontend, then run craft-ux on the result. Data
  fetching, state, routing and bundles → craft-frontend. What the law requires of consent, claims
  or accessibility → craft-compliance. Not for backend, database, CI or infrastructure work.
---

# UX Craft

The standard for the part of a product people see and touch: consistent tokens, sound components,
complete states and an accessible floor. It checks that an interface is built to ship. It does not
decide how the interface looks.

The method is here; token names, component paths and the framework are discovered in the project.
Examples use React and Tailwind. For Vue, Svelte, server templates and native apps, apply the
principle and skip what cannot occur there: `references/foundations.md` says which checks carry over.

## Layers

Each builds on the one below, so fix lower layers first.

1. **Tokens:** color pairs, spacing, type. → `references/layer-1-tokens.md`
2. **Primitives:** layout components, class and variant mechanics. → `references/layer-2-primitives.md`
3. **Components:** forms, cards, tables, dialogs, navigation. → `references/layer-3-components.md`
4. **States:** loading, empty, error, disabled. → `references/layer-4-states.md`
5. **Accessibility and motion floor.** → `references/layer-5-motion.md`

## Standard workflows

Read what the row names, and nothing else until a finding or a build step needs it. In layer files,
read the section that matches the work; each has a contents list.

| Task | Read | Add when |
| --- | --- | --- |
| **Review a component or a pull request** | `review-protocol`, the matching `layer-3` section, `web-interface-guidelines` | It loads data: `layer-4`. A color or focus question: `layer-1`, `layer-5` |
| **Review a page or dashboard** | The row above, plus `composition` and `anti-patterns` | It can be run: `live-audit` |
| **Check accessibility** | `layer-5`, `review-protocol` | It can be run: `live-audit` |
| **Audit or enforce tokens** | `token-audit` | Values or contrast: `layer-1` |
| **Live audit** | `live-audit`, after the static review | |
| **Build a component** | `foundations`, `layer-2`, the matching `layer-3` section | It loads data: `layer-4` |
| **Build a design system** | `foundations`, `building-a-design-system` | `layer-1`, `layer-2`; `token-audit` for the CI gate |
| **Clean up existing UI** | `review-protocol` (Fix order for existing UI) | The layer of each fix |
| **Craft audit** | The checklist below | Only references its applicable items name |

A review reports and does not edit. If invoked with no task, ask what to look at.

## Visual direction: hand-off

For a new page, a redesign or "make it look better", use a style engine first, then run craft-ux on
the result. Check which skills this session has. If the one a row names is missing, say so, name its
source, and continue with hygiene only. Do not fill the gap with a direction of your own.

| Need | Skill | Source |
| --- | --- | --- |
| New or redesigned page or app screen | `design-taste-frontend`, **the default**. `impeccable` only when the user asks for it or Taste is not installed; never both on one surface | `Leonxlnx/taste-skill`; `pbakaus/impeccable` |
| Build, tune or critique UI motion | `animate`, `animation-performance`, `review-animations`; React Native: `animate-expo` | `emilkowalski/skills` |
| GSAP or ScrollTrigger code | `gsap-core`, `gsap-scrolltrigger`, `gsap-react` | `greensock/gsap-skills` |
| Worst-case data; a web app on phones | `break-ui`; `mobile-native` | `emilkowalski/skills` |
| One drop-in effect | React Bits through the shadcn registry, one per page | reactbits.dev |

A surface that fails the default-look check goes back to an engine; craft-ux does not prescribe the
palette or font.

## Scope boundaries

- **How data reaches a state, form logic, state placement, bundles** → `craft-frontend`, with a state
  the code never reaches. What each state looks like → here.
- **Typed text lost on leaving a page** is `craft-frontend`'s `form-input-lost` alone: name it under
  "Seen outside this domain". Only long text or many fields count; a short form needs no leave warning.
- **Legal exposure** (consent, privacy text, false claims, renewal terms, accessibility law) →
  `craft-compliance`. This skill checks the interaction and the accessibility method. Emit a defect
  once, in the domain that owns it.
- **Whether the server enforces a rule the UI shows; unsafe HTML** → `craft-security`.
- **Tests that keep a flow working** → `craft-testing`. **Server behavior** → `craft-backend`.
- **An action that failed but looks done:** here when the code handles the failure and the screen
  says nothing or the wrong thing (a form submit whose server error the user never sees, logged or not, is
  `craft-frontend`'s `form-error-swallowed`). A server answering success → `craft-backend`; a client ignoring
  the failed response → `craft-frontend`. An on-screen confirmation that says something was deleted
  when it was not is `craft-compliance`'s finding when that domain is in the run, else
  `craft-security`'s: hand it on.

In an audit, a serious problem another domain owns is not a UX finding. Name it with `file:line` and
its consequence under "Seen outside this domain" in your reply, never in `findings.md`.

**App built on Supabase, Firebase or Convex:** the UI reads data straight from the vendor's SDK, so
look for ignored `error` values and what a refused query shows. Whether the refusal itself is right
belongs to `craft-security`.

## Reference index

- `references/foundations.md`: discovery, which checks fit the stack, native and template apps
- `references/building-a-design-system.md`: token layers, where a value goes, migration
- `references/token-audit.md`: finding values that bypass tokens, the scanner, severity
- `references/layer-1-tokens.md`: contrast, color roles, spacing, type, target size, themes
- `references/layer-2-primitives.md`: layout primitives, variants, Tailwind versions, viewport
  height, hydration, performance building blocks
- `references/layer-3-components.md`: component contracts, skip link, checkout, consent banner
- `references/layer-4-states.md`: finding missing states, error handling, disabled controls
- `references/layer-5-motion.md`: accessibility floor, motion rules, reduced motion
- `references/composition.md`: page, dashboard and chart hygiene, first paint
- `references/anti-patterns.md`: the default look, dark patterns, careless content
- `references/review-protocol.md`: static sweep, visual rubric, severity, compliance check, output
- `references/web-interface-guidelines.md`: vendored rule list, pinned; used by the compliance check
- `references/live-audit.md`: preflight, axe scan, forcing states in a running app

## Severity anchors

- 🔴 a real user cannot finish a main task: a control on sign-up, sign-in or checkout that keyboard or
  screen-reader users cannot operate; a failed request that crashes or strands the view; one click
  that destroys data with no confirmation or undo; a charge the user was not told about (a price shown
  on the provider's hosted checkout before payment counts as told); a delete, save, payment or
  unsubscribe wrongly shown as done that the user relies on and cannot see failed (an untrue
  deletion confirmation is handed on: see Scope boundaries).
- 🟡 people are slowed or misled: a missing loading, empty or error state they can get past, contrast
  below its threshold, broken layout on phones or in one theme, a dark pattern, invented proof, the
  default look, tokens widely bypassed, any other false success message, a removed or invisible focus
  outline (🔴 only where a keyboard user cannot complete sign-in, checkout or the main action; 🟢 when
  one the app styled is lost only in forced-colors mode; a stock library ring: next paragraph).
- 🟢 polish: small spacing drift, inconsistent focus style, wording and typography details.

Borderline cases: `references/review-protocol.md` → Severity.

## Audit checklist (for craft-audit)

`craft-audit` turns this checklist into the `plan.md` todo list. Skip an item that does not apply,
with a one-line reason in `plan.md`; with no plan file, list skipped and blocked checks under
"Skipped checks" in your reply. A finding needs a consequence for a user or the owner at the
project's current stage, shown in the repo: preferring another setup is not one. The same defect in
many places is one finding: the first five locations, then a count. The slug in each item is its
suggested fingerprint `class`.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

Emit findings using craft-audit `workspace.md` → "Canonical findings.md emission format"
(authority). Heading grammar:

`## <scopeLabel>-UX-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Example only: `## <scopeLabel>-UX-001 · severity 🔴 · status open`

Required fields under each heading, in order, with these exact labels:
`**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` · `**Fingerprint:**` ·
`**Last-checked:**` (optional `**Confidence:**` — `verified | inferred | unverified-from-repo`, absent
means `verified` — then optional `**Deployment-state:**` when the fix only counts once it is live,
then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit).
Assign sequential NNN per (scope, domain). No `###` headings, no `## ID · 🔴 · open` shorthand, no
severity or status bullets in the body.

**No browser?** Judge from source, mark a finding that depends on how the page renders `**Confidence:** inferred`, and record as a
skipped check that the look was not verified. Never report a state you did not see as clean.

**Stock library defaults** (an unmodified dialog that closes on an outside tap, a stock focus ring) are
not findings on their own: report one only with the loss it causes in this app (typed input discarded, a
control that cannot be reached). Measure a stock style's contrast
in a browser. Without one, write no contrast finding for a stock focus ring; any other stock colour (an input
edge, an unmodified shadcn token in the project's own CSS) may be filed `inferred` at 🟢.

- [ ] **Discovery.** Stack, token source, primitives, component library, scanner, page shell. Decide
  which items below are N-A. No system, a bypassed one and a misused one are different findings
  (`no-design-tokens`). → `references/foundations.md § Discover before you judge,
§ Which checks fit this stack, § Standing opinions`; a native app also `§ Native apps: React Native and Expo`,
server templates also `§ Server-rendered templates: Rails, Django, Laravel`
- [ ] **First look.** Read-only captures of the key pages at 375 and 1280 px in each theme, judged
  with the visual rubric (`visual-hierarchy-broken`, `phone-layout-broken`). Skip without a browser or a safe way to run the
  app. → `references/live-audit.md § Quick visual check`,
`references/review-protocol.md § Visual acceptance rubric`
- [ ] **Default look.** Two or more unexplained traits of one cluster on a surface: 🟡, naming the
  category, the cluster and the traits. Recommend a style engine (`default-look`). →
  `references/anti-patterns.md § The default look`
- [ ] **Contrast.** Measure text, button, placeholder and control-edge pairs in each theme with the
  contrast script; axe covers text only. Do not judge by eye (`low-contrast`). →
  `references/layer-1-tokens.md § Color`
- [ ] **Color roles and themes.** `accent` painted as a brand color, state pairs missing in one theme,
  token format not matching its use, `color-scheme` (`theme-pair-broken`). N-A without color tokens.
  → `references/layer-1-tokens.md § Roles and state pairs, § Token format, § Themes`
- [ ] **Token adoption.** Raw palette classes, hex values and off-scale spacing or type, judged against
  the project's own scale. One finding per pattern; a missing CI scanner is part of its fix
  (`tokens-bypassed`). With no tokens, skip the scanner. With plain CSS or server-rendered templates,
  search stylesheets and templates for raw color and spacing values outside the token file. →
  `references/token-audit.md § Audit,
  § What counts, and where it goes, § Severity and reporting, § Exemptions` (tokens but no project scanner, and the
  grep in `§ Audit` has hits: also `§ Building the scanner`; plain CSS: `§ Plain CSS`), `references/layer-1-tokens.md § Spacing and alignment,
  § Typography, § Radius, shadow, icons`
- [ ] **States.** List the data reads. For each: loading, empty, error, and what renders on a 401 or
  500 (`missing-async-states`; a state the code never reaches, or reaches and leaves blank, is `craft-frontend`'s when it is in the
  run; eight views with one gap are one finding). N-A for static content. →
  `references/layer-4-states.md § Loading, § Empty, § Error` (`craft-frontend` not in the run: also
  `§ Finding the gaps`; disabled controls: also `§ Disabled controls`)
- [ ] **Forms.** Labels, input types, autocomplete, error text tied to its field, first-error focus,
  paste allowed (`form-field-unlabeled`, `form-errors-not-announced`, `missing-autocomplete`). →
  `references/layer-3-components.md § Forms` (multi-step: `§ Multi-step forms`; age screen:
  `§ Age screens`)
- [ ] **Other components.** Cards, dialogs, tables, navigation, toasts: semantics, focus handling, peer
  alignment, behavior on touch (`component-contract-broken`). → `references/layer-3-components.md
  § Buttons and links, § Cards, § Data tables and long lists, § Dialogs, § Toasts and tooltips,
  § Navigation` (those the project has)
- [ ] **Destructive actions.** Delete, cancel, send or any irreversible action has a clear
  confirmation or a real undo (`destructive-no-confirm`; `no-undo` when nothing is destroyed, as with
  "complete"). → `references/layer-3-components.md § Settings and destructive actions,
  § Toasts and tooltips`, `references/layer-4-states.md § Optimistic changes and undo`
- [ ] **Accessibility floor.** Visible focus, keyboard reach, names, landmarks, skip link, page
  language and titles, live announcements, target size (24 CSS px or more is not a finding; under 24
  is 🟡 unless a listed exception such as spacing applies), reflow at 320 px (an app shell with its
  own scroll area keeps a fixed height and is not a reflow failure) (`keyboard-unreachable`,
  `focus-not-visible`, `missing-accessible-name`, `missing-page-structure`,
  `status-not-announced`, `target-too-small`, `reflow-broken`). →
  `references/layer-5-motion.md § Accessibility floor`, `references/layer-1-tokens.md § Target size,
  § Responsive behavior`, `references/layer-3-components.md § Navigation`
- [ ] **Motion.** Reduced-motion path for movement, parallax, auto-play and large transforms (fades,
  colour changes, skeleton pulses and small transitions under 200 ms are not findings); no blocking or
  janky movement on frequent actions; consistent timing (`reduced-motion-ignored`,
  `motion-blocks-task`). No motion at all is not a finding. →
  `references/layer-5-motion.md § Motion audit, § Durations and easing, § Reduced motion,
  § Reduced-motion CSS, § Implementation and performance, § Performance and failure checks`
- [ ] **Legal links and consent banner.** Privacy policy and terms reachable from every page; decline
  as easy as accept, and reopenable (`legal-links-missing`, `consent-choice-unequal`). In a native
  app, check settings. In an audit the banner, and a link missing beside a signup or checkout's act of agreeing, are
  `craft-compliance`'s (owner table); other pages' links stay here. → `references/layer-3-components.md § Footer links and consent banner`
- [ ] **Pricing, checkout, cancellation.** Price, interval and renewal beside the pay button, or on the
  provider's hosted checkout before payment; cancelling no harder than signing up
  (`renewal-terms-hidden`, `cancel-obstructed`). N-A if nothing is sold. In an audit both are
  `craft-compliance`'s (owner table).
  → `references/layer-3-components.md § Pricing, checkout and cancellation`
- [ ] **Dark patterns and content.** Preselected options, shaming declines, false urgency, invented
  testimonials or numbers, template leftovers (`dark-pattern`, `fabricated-proof`). →
  `references/anti-patterns.md § Dark patterns, § Content that nobody edited`
- [ ] **Page hygiene.** Clear next action, way back, designed 404, honest charts, space reserved for the
  hero image (`dead-end-flow`, `page-hygiene`). → `references/composition.md`,
  `references/anti-patterns.md § Visual hygiene, § What generated apps forget`
- [ ] **Sweep and compliance check.** Run the static sweep, then check the vendored list for rules the
  items above did not cover. No network fetch. Fold small wording nits into one 🟢 finding, and skip them when a 🔴 or 🟡 finding is open. N-A for
  native apps, which use the sweep in `references/foundations.md § Native apps: React Native and Expo`
  (`web-interface-nits`). → `references/review-protocol.md § The sweep, § Reading the hits, § Severity,
  § Web-interface compliance`, `references/web-interface-guidelines.md`
- [ ] **Full live audit.** After the static items: clear the preflight, scan with axe, then walk the
  main flows by keyboard at 320, 375, 768 and 1280 px with loading, empty and error forced. If the
  preflight is not met, skip it and record the unmet lines. → `references/live-audit.md
  § Preflight for a full audit, § When you cannot run it`; preflight met, also `§ Choose a driver,
  § The scan, § The walk, § Evidence and reporting`
