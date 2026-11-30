---
name: craft-ux
description: >-
  The Craftsman production standard for UI code: design-token systems and their adoption,
  layout primitives, component contracts (forms, tables, modals, navigation, cards),
  loading/empty/error/disabled states, the accessibility and motion floor, and a two-stage review
  (static review + live browser audit) that also flags the AI default look. Use when auditing,
  reviewing, or hardening UI or a design system: "audit my design tokens", "review this
  component", "are my loading and error states complete", "check accessibility", "run a live UI
  audit", "test it in the browser", "standardize our spacing and colors". It does not choose a
  visual direction: to design a new page or change how a site looks, use a style engine such as
  design-taste-frontend (see "Visual direction: hand-off"), then run craft-ux on the result.
  App architecture (state, data fetching, bundles, routing) → craft-frontend.
  Does NOT fire on backend, database, CI/CD, or infra requests, or UI-free code-quality asks.
---

# UX Craft

The production standard for UI code: consistent tokens, sound components, complete states, and
an accessible floor, applied the same way across every repo. It checks that an interface is
built to ship; it does not decide how the interface looks (see "Visual direction: hand-off").
The **method and opinions** live here; the **project specifics** (token names, component paths,
framework) live in the target repo and are always discovered, never hardcoded. **Illustrated
stack:** Tailwind + React are the primary examples in references; layering principles (tokens →
primitives → components → states → motion) apply regardless — do not invent large
Vue/Svelte-specific docs when the project uses another UI stack; map principles to what discovery
finds.

Standards, patterns, and review protocols live in `references/` and load on demand. **Before any
non-trivial task, read `references/foundations.md`** — it defines the persona, operating
principles, the discover-before-build discipline, standing opinions, hard constraints, and
communication style that everything else assumes.

> **Supersedes** the older split skills: `elite-ux-architect`, `ux-architect`, `review-ux`,
> `design-motion-principles`, `redesign-existing-projects`.

## Initialization

When invoked without a specific task: introduce capabilities briefly, ask for direction. **Do not
proactively audit, scan files, or assess implementation quality.** Wait for the user.

## The design-system layers (build in this order)

The spine of the skill. Each layer builds on the one below; get the lower layers right before
reaching for the higher ones. For the meta-guide on **how to stand up (or harden) the whole system**
— the layered architecture, the CSS-variable bridge, governance, and migration order — read
`references/building-a-design-system.md`. To keep it from rotting, `references/token-audit.md` covers
finding violations and building the scanner that blocks them in CI.

1. **Tokens** — color roles and pairs, spacing, typography as CSS variables + a typed module. → `references/layer-1-tokens.md`
2. **Primitives & implementation** — `Stack`/`Inline`/`Grid`/`Box` and the Tailwind/`cn()`/CVA
   mechanics every component sits on. → `references/layer-2-primitives.md`
3. **Components** — the supported set (cards, forms, tables, modals, nav, notifications) with consistent
   variant/size APIs. → `references/layer-3-components.md`
4. **States** — loading, empty, error, disabled as first-class. → `references/layer-4-states.md`
5. **Motion & accessibility** — the motion floor + the a11y floor. → `references/layer-5-motion.md`

## Visual direction: hand-off

craft-ux does not decide how a surface looks: no palette, typeface, page composition, or
expressive motion of its own. For a new page or app screen, a redesign, or a request to make
something look better, use the style engine below first, then run craft-ux on the result. Check
this session's available skills. If the skill a row names is not installed, say so, name it and
its source, and continue with hygiene only. Do not fill the gap with a direction of your own.

| Need | Skill | Source | Notes |
| --- | --- | --- | --- |
| New or redesigned page or app screen: landing, marketing, portfolio, product, dashboard, settings | `design-taste-frontend` (Taste Skill v2), **the default** | `Leonxlnx/taste-skill` | Deals a researched direction and checks the page in a real browser; its scripts need Node 22+ and Chrome. Use `impeccable` (`pbakaus/impeccable`) instead only when the user asks for it or Taste is not installed; never both on one surface |
| Build or tune a UI animation | `animate`; jank → `animation-performance`; a motion critique → `/review-animations` (user-invoked) | `emilkowalski/skill` | Product-UI motion |
| GSAP or ScrollTrigger code | `gsap-core`, `gsap-scrolltrigger`, `gsap-react` | `greensock/gsap-skills` | |
| Worst-case data on a component | `break-ui` | `emilkowalski/skill` | |
| A web app on phones | `mobile-native` | `emilkowalski/skill` | |
| One drop-in effect (text, background) | React Bits through the shadcn registry | reactbits.dev | One per page, retuned to the palette; never copied into this plugin |

After the engine's build, craft-ux's review applies as usual. The default-look check
(`references/anti-patterns.md` → The default look) reports a surface built from default traits
that the brief does not explain; the fix is another engine run, not a palette from craft-ux.

## Reference index

| Task                                                                                                      | Load                                     |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| **Persona, principles, discover-first, standing opinions, hard constraints**                              | `references/foundations.md`              |
| **Build a design system** from scratch or harden an ad-hoc one — layered architecture, bridge, governance | `references/building-a-design-system.md` |
| **Audit / enforce design tokens** — find violations, fix by category, build the scanner                   | `references/token-audit.md`              |
| Spacing, typography, color roles/pairs/token format, radius, shadows, icons, touch targets, motion timing, breakpoints | `references/layer-1-tokens.md` |
| Layout primitives; Tailwind, `cn()`, CVA, mobile-first, dark mode, hydration safety, perf building blocks | `references/layer-2-primitives.md`       |
| Cards, forms, tables, modals, navigation, notifications; component anatomy + variant APIs                        | `references/layer-3-components.md`       |
| Empty / loading / error / disabled states                                                                 | `references/layer-4-states.md`           |
| Motion floor + accessibility fundamentals                                                                 | `references/layer-5-motion.md`           |
| Page and dashboard hygiene — dashboard layout, data viz, URL state, CTA hierarchy, pricing, form length, above-the-fold performance | `references/composition.md` |
| Canonical AI-tells catalog + the default-look check — **what to flag in reviews**                        | `references/anti-patterns.md`            |
| Hygiene sweep on existing UI — Scan → Diagnose → Fix                                                      | `references/redesign-audit.md`           |
| Code-review **structure**, the visual acceptance rubric, and the web-interface compliance checklist (static review) | `references/review-protocol.md` |
| Web Interface Guidelines rule list — vendored, SHA-pinned, applied by the compliance check                 | `references/web-interface-guidelines.md`  |
| **Live audit** — drive the running app (Playwright / `claude-in-chrome`) for rendered/visual defects      | `references/live-audit.md`               |

## Standard workflows

| Workflow | Mandatory | Add when needed |
| --- | --- | --- |
| **Build a design system** | `foundations` + `building-a-design-system` | The direction from the style engine first; `layer-1` for scales and color roles, `layer-2` for primitives, `token-audit` for enforcement |
| **Audit / enforce tokens** | `token-audit` | `layer-1` for values and color roles |
| **Build a component** | `foundations` + `layer-2` + the applicable `layer-3` pattern | `layer-1` for color roles and pairs; `layer-4` for applicable states |
| **Review a page / dashboard** | `foundations` + `review-protocol` + `composition` | Applicable `layer-3` patterns, `layer-1`/`layer-2` for implementation, `live-audit` for the render |
| **Polish interactions** | `foundations` + `layer-5` | `animate` (when installed) to build or tune the motion itself |
| **Review code** | `review-protocol` + `anti-patterns` | Relevant layer files |
| **Live audit (Stage 2)** | `live-audit` after static review | `layer-4` for states |
| **Audit motion** | `layer-5` | Suggest `/review-animations` for a deeper critique |
| **Redesign existing UI** | `foundations` + `redesign-audit` | The new direction from the style engine; relevant implementation layers |

**Load by scope.** A conditional read is required when its condition is present; it is not optional
because it appears in the last column. Avoid loading unrelated patterns. Existing tokens can serve
a narrow layout fix without reselecting the whole palette.

## Pair with project context

This skill is reusable across products and carries the production standard on its own. For
project-specific competitive intelligence, stack constraints, and routing to project-only utility
skills (a token-audit gate, RTL rules, perf audit), the calling agent may also load a thin
project-level UX skill. The project skill provides the "why this matters here" frame; this skill
provides the standards; the style engine provides the direction.

## Audit checklist (for craft-audit)

When `craft-audit` plans a ux audit for a scope, it turns this checklist into the `plan.md`
todo list — the checklist is owned by this skill, not improvised by the orchestrator. Tailor to what
discovery found: skip a step that genuinely doesn't apply with a one-line reason; never silently drop
one. Emit findings using craft-audit `workspace.md` → "Canonical findings.md emission format"
(authority). Heading grammar (variables required — do not hardcode NNN/severity/status):

`## <scopeLabel>-UX-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Example only: `## <scopeLabel>-UX-001 · severity 🔴 · status open`

Required fields under each heading, in order, with these exact labels:
`**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` · `**Fingerprint:**` ·
`**Last-checked:**` (optional `**Confidence:**` — `verified | inferred | unverified-from-repo`, absent
means `verified` — then optional `**Fix-attempt:**` only from craft-fix).
Assign sequential NNN per (scope, domain); judge severity with craft-audit `prioritization.md`.
Forbidden: `###` headings; `## ID · 🔴 · open` shorthand; severity/status as body bullets.

- [ ] Run discovery first — locate the token module, layout primitives, and scanner; flag "no layered
      system" or tokens that exist but are bypassed/misused, not just absent → `references/foundations.md`
- [ ] Evaluate rendered visual quality against the acceptance rubric (hierarchy, color roles,
      cards, type, detail) separately from implementation compliance; mark unavailable visual
      evidence unverified → `references/review-protocol.md`
- [ ] Flag the default look: when a surface shows two or more traits of one default-look cluster
      that neither the brief, the brand, nor a specific product fact explains, report it 🟡
      naming the category, the cluster, and the traits, and recommend a style engine; never
      prescribe a replacement palette or font → `references/anti-patterns.md`
- [ ] Check color roles and state pairs: `accent` consumers, decorative `border` vs control
      `input`, status pairs per supported theme, selection distinct from hover →
      `references/layer-1-tokens.md`
- [ ] Review cards and tiles for containment, semantics (one link vs several actions), aligned
      footers, media crops, and focus clipping → `references/layer-3-components.md`
- [ ] Audit design tokens for adoption — hardcoded raw palette colors, raw spacing, and structured
      tokens passed where a class string is expected; build/confirm the CI scanner → `references/token-audit.md`
- [ ] Check visual fidelity against the token scale — off-scale spacing, typography, color, radius,
      shadows, icons, and motion-timing values → `references/layer-1-tokens.md`
- [ ] Verify applicable state completeness — data-driven views handle loading/empty/error (reason
      about framework boundaries and cascades); static content needs no artificial loading screen → `references/layer-4-states.md`
- [ ] Review component patterns — cards, forms (labels, semantic `type`, autocomplete), modals, tables, nav,
      and notifications for consistent variant/size APIs and missing a11y → `references/layer-3-components.md`
- [ ] Sweep for AI-tells and dark/technical anti-patterns — `transition-all`, `<div onClick>`,
      `outline-none` with no focus ring, `<img>` without dimensions → `references/anti-patterns.md`
- [ ] Check footer/legal furniture — privacy policy and terms links reachable from every page (not
      just the marketing homepage), and any consent banner offers equally easy accept/decline →
      `references/layer-3-components.md`
- [ ] Run motion audit protocol — verify `prefers-reduced-motion` is handled, duration/easing tokens
      are used consistently (not magic numbers), appropriate feedback and announcements, and no
      costly or distracting motion under representative load → `references/layer-5-motion.md`
- [ ] Run the static review with its grep sweep + Web-Interface Compliance check against the vendored
      `references/web-interface-guidelines.md` (no review-time network fetch) — severity model
      (Critical / Important / Opportunities → 🔴 / 🟡 / 🟢) from `references/review-protocol.md`;
      **emission path depends on context:** under `craft-audit` / writing `.craftsman/**/findings.md`,
      emit each finding in the canonical workspace heading format above (not the punch-list tables);
      standalone UX review may use the review-protocol banner + tables → `references/review-protocol.md`
- [ ] Run the live audit after the static one — clear the preflight gate (non-prod, throwaway identity,
      side effects neutralized), then walk flows × 375/768/1280 × empty/loading/error, tagging each
      finding with its rendered condition; same dual-emission rule as the static review →
      `references/live-audit.md`

