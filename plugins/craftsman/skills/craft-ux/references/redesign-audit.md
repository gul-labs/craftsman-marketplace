# Redesign & Audit — Scan → Diagnose → Fix

The workflow for improving UI that already exists: map what's there, diagnose against the standards, fix by priority.

Hardening an existing website or app: find what is broken, inconsistent, or unfinished, fix it,
and preserve working behavior. Not a rewrite — a targeted upgrade. A new look is a separate job
for a style engine (`SKILL.md` → Visual direction: hand-off); this workflow runs before it, to
fix what the new look should not inherit, and after it, to check the result ships.

> **craft-ux tie-in:** The Scan step IS the discover-before-build principle applied to existing UI — extend what's there, don't rip-and-replace unless warranted.

> **See also**
>
> - For **what to flag** during the audit (the catalog) → `anti-patterns.md`
> - For the severity buckets, output tables, and visual acceptance rubric used during Diagnose → `review-protocol.md`
> - For pixel-perfect values during Fix → `layer-1-tokens.md`
> - For implementation specifics (Tailwind, dark mode, hydration) during Fix → `layer-2-primitives.md`
> - For component patterns during Fix → `layer-3-components.md`

---

## When to Use This Workflow

- User asks to clean up, harden, or fix an existing UI, or to check one after a redesign
- Audit current frontend code and make targeted improvements without changing the product
  architecture
- The UI is inconsistent, poorly spaced, or missing responsive, interactive, loading, empty, or
  error states

When the request is a new look ("redesign", "restyle", "make it look better"), hand the direction
to the style engine first. If it is not installed, say so, name it, and limit this pass to
hygiene; do not choose a new palette, typeface, or layout here.

---

## Limitations

- Upgrade existing UI — do not rewrite frameworks, restructure information architecture, or
  expand product scope by default
- Preserve working behavior, routing, data flows, accessibility semantics, and tests
- Validate changed screens in the actual app across supported browsers and viewport sizes
  before declaring done

---

## The Sequence

### 1. Scan

Inspect the actual page or current screenshots before deciding what is wrong. Read the brief,
brand assets, framework, styling system, component library, tokens, and relevant source. Record
what must be preserved. A narrow fix request does not authorize replacing a coherent identity.

### 2. Diagnose

Use the visual acceptance rubric in `review-protocol.md`: hierarchy, color roles, cards, type,
composition, detail, and identity. Separate observed visual problems from code-only suspicions.
An inaccessible render is a limitation to report, not permission to invent visual findings.

Consult `anti-patterns.md` after forming the visual assessment, including the default-look check.
Its style heuristics are contextual; a popular font or three-column grid is not a defect by itself.
Check functional/accessibility issues through `review-protocol.md` and the relevant layer references.

Every finding names the affected element, actual consequence, and source location where available.
Under `craft-audit`, preserve canonical workspace findings; standalone audits may use the
review-protocol punch list.

### 3. Fix the cause

Prioritize the observed problems, not a fixed sequence of fashionable replacements:

1. Repair broken flows, unreadable content, and accessibility failures.
2. Bring off-scale values back onto the tokens, and fix color roles and pairs with
   `layer-1-tokens.md` → Color.
3. Fix component contracts: card containment, semantics, and alignment with
   `layer-3-components.md`; forms, modals, tables, and navigation likewise.
4. Tune type scale, wrapping, density, and responsive grouping using `layer-1-tokens.md`.
5. Complete meaningful states and feedback; add motion only when it explains an interaction.
6. Report a default-look or direction finding for the style engine rather than restyling here.

Do not swap fonts, remove every border, add noise, or introduce glass/parallax as a fix.
A good font with bad spacing needs better spacing. A weak card needs a better card, not a tilt effect.
Work with the existing stack and component system; keep the change focused on the diagnosed cause.

### 4. Verify the result

Render desktop/mobile and affected themes/states (`live-audit.md` → Lightweight visual checks).
Compare against the starting view and the rubric, repair observed defects, and inspect the
changed result. For an authenticated flow audit, use `live-audit.md` separately. Run the relevant
existing checks for changed behavior. Report exactly which renders and interactions were verified.

---

## Rules

- Work with the existing tech stack. Do not migrate frameworks or styling libraries.
- Do not break existing functionality. Test after every change.
- Before importing a new library, check `package.json`.
- If the project uses Tailwind, check the major version (v3 vs v4) before modifying config —
  see `layer-2-primitives.md` → Dependency Verification.
- If the project has no framework, use vanilla CSS.
- Keep changes reviewable and focused. Small, targeted improvements over big rewrites.

---

## Output Format During Redesign

When reporting findings during the Diagnose phase, use the severity-tagged tables from
`review-protocol.md`:

```
## Critical (must fix this PR)
| | Issue | File | Action |
|-|-------|------|--------|
| 🔴 | [issue] | `file:line` | [fix] |

## Important (should fix in redesign pass)
| | Issue | File | Action |
|-|-------|------|--------|
| 🟡 | [issue] | `file:line` | [fix] |

## Opportunities (next iteration)
| | Enhancement | Where | Impact |
|-|-------------|-------|--------|
| 🟢 | [idea] | `file:line` | [impact] |
```
