# Building or hardening a design system

For setting up tokens and primitives, or bringing order to an ad hoc codebase. Not needed for an
audit. The look comes first, from the brand or a style engine (`SKILL.md` → Visual direction); this
file covers how to encode it.

## Contents

- [Start from what exists](#start-from-what-exists)
- [When a platform dictates the system](#when-a-platform-dictates-the-system)
- [The layers](#the-layers)
- [Where a new value goes](#where-a-new-value-goes)
- [What may stay raw](#what-may-stay-raw)
- [Adopting it in an existing codebase](#adopting-it-in-an-existing-codebase)
- [Keeping it](#keeping-it)

---

## Start from what exists

Run the discovery table in `foundations.md`. Strengthen the best piece the project has. A shadcn
project already has color, radius and border tokens: extend those instead of adding a second set.

Then prove the system on one real group (heading, text, card, button, input, one error) on the actual
page background, in each theme, before spreading it. Consistent tokens do not make a design good.

## When a platform dictates the system

Use the official package, and check that it is still maintained first: Shopify admin → Polaris web
components (the React package is deprecated); UK public service → `govuk-frontend`; US federal →
`uswds`; an app already on Fluent, Carbon, Atlaskit, Primer or Material → stay on it. (Verified
2026-12.) One system per project. Choosing a family for its look is direction work.

## The layers

```
A. Base stylesheet: custom properties, themes, @theme mapping, @keyframes
   ↓ var()
B. Typed token module (optional)
   ↓ import
C. Primitives and components
```

**A. Base stylesheet.** Holds raw values, semantic names and theme overrides. Palette values stay
fixed; the semantic names change per theme. `@apply` on `*`, `html`, `body` or bare elements inside
`@layer base` is fine. Component classes belong with their component.

```css
/* Tailwind v4 */
:root { --background: oklch(1 0 0); --primary: oklch(0.546 0.245 262.9); --radius: 0.5rem; }
.dark { --background: oklch(0.145 0 0); --primary: oklch(0.707 0.165 254.6); }
@theme inline {
  --color-background: var(--background);
  --color-primary: var(--primary);
  --radius-md: var(--radius);
}
```

**B. Typed token module.** Only when TypeScript code consumes token names, or when repeated class
bundles need a name (`SURFACE.card`). It refers to layer A through `var()` or utilities, never to raw
values. A CSS-only system is complete without it.

**C. Primitives and components.** Domain components use tokens and primitives. Base components
(`components/ui`) read custom properties directly, so they do not need to import the module.

## Where a new value goes

1. Does an existing token mean the same thing? Use it, even if the value differs slightly.
2. Is it a new visual value (color, shadow, radius, timing)? Add it to layer A with every theme's
   value, then use it. This holds for a single use too.
3. Is it a bundle of classes or markup used in three or more places? Make it a component, or a named
   constant in layer B.
4. Is it layout only? Write the utility in place.

Name by role (`surface-raised`), not by value (`gray-50`).

## What may stay raw

| Raw is fine | Goes through tokens |
| --- | --- |
| `flex`, `grid`, positioning, overflow, `w-full`, `max-w-*`, `min-w-0` | Color of any kind |
| Spacing steps on the scale (`gap-4`), unless the project has layout primitives | Off-scale spacing (`gap-[13px]`) |
| `sr-only`, `cursor-*`, `select-*` | Shadow, blur, surface radius |
| A one-off grid placement | Duration, easing, type roles, once the project has tokens for them |

The test: would a rebrand or theme change touch it? Then it is a token.

## Adopting it in an existing codebase

1. List repeated raw values, most frequent first.
2. Give each a semantic custom property with a value for every theme.
3. Replace call sites area by area in small pull requests. Compare screenshots, since merging near
   duplicates changes pixels.
4. Turn on the scanner (`token-audit.md`) with a baseline of current hits that may only shrink, so
   any new violation fails.
5. Add primitives if spacing drift continues.

Steady replacement behind a gate beats waiting for a complete migration.

## Keeping it

- The scanner runs in CI. A rule nobody enforces erodes.
- Changes to layer A get a design review and a look at every theme.
- Remove tokens nothing uses. Too many near-identical names is its own kind of drift.
