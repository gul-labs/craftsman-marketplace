# Layer 2: primitives and implementation

Layout primitives and the styling mechanics components sit on. Read it when building or fixing
components; an audit needs only the section a finding points to. Examples are React and Tailwind.

Reuse the primitives and conventions the project has. In a project without them, token-based Grid and
Flexbox utilities are valid, and `gap-4` is not a finding.

## Contents

- [Layout primitives](#layout-primitives)
- [Classes and variants](#classes-and-variants)
- [Component library](#component-library)
- [Tailwind version](#tailwind-version)
- [Viewport height](#viewport-height)
- [Layering](#layering)
- [Long and missing content](#long-and-missing-content)
- [Hydration safety](#hydration-safety)
- [Language and locale](#language-and-locale)
- [Touch](#touch)
- [Performance building blocks](#performance-building-blocks)

---

## Layout primitives

Thin components that accept only named spacing steps, so an off-scale gap cannot be written:

| Primitive | Replaces | Key props |
| --- | --- | --- |
| `Stack` | `space-y-*`, vertical flex | `gap`, `as` |
| `Inline` | `flex items-center gap-*` | `gap`, `align`, `justify`, `as` |
| `Grid` | `grid grid-cols-*` | `cols` or a named preset, `gap` |
| `Box` | padding on wrapper divs | `padding`, `as` |
| `Center` | centered flex | `minHeight` |

Each is about 20 lines: a class map, `as` for the right HTML element, no state. They pay off when many
people or agents edit many pages. A small site does not need them.

## Classes and variants

- **Merge classes with one helper,** usually `cn()` (`clsx` plus `tailwind-merge`), so a caller's
  override wins over the default.
- **Never build class names from pieces.** Tailwind finds classes by reading source text, so
  `bg-${color}-500` ships without styles. Map each option to a full class name.
- **Variants live in the component,** through `class-variance-authority` or the project's equivalent:

```tsx
// React, Tailwind v4, class-variance-authority. In v3 write focus-visible:outline-none. Unprefixed, the reset
// draws an outline on every button in forced colors, and focus then changes only its color.
const button = cva(
  "inline-flex items-center justify-center rounded-md font-medium transition-colors " +
    "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
      },
      size: { sm: "h-9 px-3 text-sm", md: "h-10 px-4", lg: "h-11 px-6" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
```

Check that each token a copied class names exists (`primary-hover` here). A missing one fails silently.

## Component library

- Find which primitive library the project uses: Base UI, Radix, React Aria or Headless UI
  (`package.json`, and `components.json` for shadcn). Use its components and its composition prop
  (`render` in Base UI, `asChild` in Radix). Do not add a second one for a single component. New
  shadcn projects default to Base UI (verified 2026-12), so do not assume Radix.
- Before importing a package, check that it is in `package.json`. Justify a new dependency over about
  20 KB compressed (a Craftsman default).
- Component API shape (compound components, controlled state) belongs to `craft-frontend` →
  `architecture.md`.

## Tailwind version

Check the major version before touching configuration.

| | v3 | v4 |
| --- | --- | --- |
| Tokens | `tailwind.config.*` | `@theme` or `@theme inline` in the CSS entry file |
| Build plugin | `tailwindcss` in PostCSS | `@tailwindcss/postcss` or `@tailwindcss/vite` |
| Safe outline reset | `focus-visible:outline-none` | `focus-visible:outline-hidden` |

A v4 project with no config file is normal, not a missing token system.

## Viewport height

On phones, `100vh` includes the area behind the browser bars, so content is cut off.

- **Full-height section** (hero, sign-in page): `min-h-dvh`, or `min-h-svh` when a height change
  while scrolling would show.
- **App shell with its own scroll area** (sidebar plus a scrolling pane): `h-dvh` with
  `overflow-hidden`. Keep the height fixed. A minimum height lets the shell grow, the pane stops
  scrolling and the sidebar scrolls away.
- Tailwind before 3.4: `h-[100dvh]`, `min-h-[100dvh]`.

## Layering

Use a short named scale: base, dropdown, sticky, overlay, modal, popover, toast, tooltip. Menus and
selects opened from a dialog use the popover step, above the modal, or they open behind it. A value
like `z-[9999]` usually hides a stacking-context problem: find the parent that creates it.

## Long and missing content

Try short, long and absent values. Text containers wrap, clamp or truncate; flex children that hold
text have `min-w-0`; long unbroken strings get `break-words`. A missing value shows something
sensible, never `undefined` or an empty pill.

## Hydration safety

For frameworks that render on the server (Next.js, Remix, TanStack Start, Astro islands):

- `Date.now()`, `Math.random()`, locale formatting and `window` checks during render give the server
  and browser different output. Pass a fixed value in, or render the local value after mount.
- `suppressHydrationWarning` belongs only on the element that really differs. On `<html>` it is
  correct when a theme script sets the class before hydration: `next-themes` requires it, and it
  applies one level deep. On `<body>` or content it usually hides a real mismatch.
- A field with `value` has `onChange`; otherwise use `defaultValue`.

## Language and locale

- Format dates, numbers and money with `Intl`. Take the language from the user's setting or the
  `Accept-Language` header, not from the IP address.
- In a translated project: no hardcoded text, plurals through ICU messages, room for text 30 percent
  longer, logical properties (`ms-*`, `ps-*`) where right-to-left languages are supported.
- Put `translate="no"` on brand names and code.

## Touch

- `touch-action: manipulation` on controls, `overscroll-behavior: contain` on sheets and dialogs.
- Act on click, not on `pointerdown`, so sliding off cancels. Native buttons do this.
- For custom drag, capture the pointer, follow one pointer id, and offer a button alternative.

## Performance building blocks

What the UI layer can do. Budgets and bundle analysis belong to `craft-frontend` →
`performance.md`, data caching to its `data-fetching.md`.

| Concern | Pattern |
| --- | --- |
| Images | Width and height or `aspect-ratio`; `loading="lazy"` below the fold |
| Hero image | `fetchpriority="high"`. In `next/image`: `preload` on Next.js 16 and later, `priority` on 15 and earlier |
| Fonts | `next/font`, or preload with `font-display: swap` |
| Other hosts needed early | `<link rel="preconnect">` |
| Heavy widget | Load it on demand. In Next.js, `ssr: false` works only inside a Client Component |
| Slow section | Its own `<Suspense>` boundary with a fallback of the right size |
| Long list | Paginate first. Virtualize at hundreds of rows, or when profiling shows a problem. Fifty items is a prompt to check, not a limit |
| Layout reads | Never during render; batch them apart from writes |
| Endless animation | In its own small component, so it does not re-render its parent |
