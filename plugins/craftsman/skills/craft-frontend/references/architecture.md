# Component Architecture

Boundaries, component APIs, error boundaries and where third-party scripts load. Variant styling
(CVA), compound-component mechanics and per-component UX patterns belong to `craft-ux`. Rendering
untrusted data belongs to `craft-security`.

## Contents

- [Boundaries](#boundaries)
- [Size and reuse](#size-and-reuse)
- [Component APIs](#component-apis)
- [React correctness](#react-correctness)
- [Error boundaries](#error-boundaries)
- [Next.js traps](#nextjs-traps)
- [Consent before tracking](#consent-before-tracking)

## Boundaries

Decide the shape before writing the component; moving a boundary later is a rewrite.

- **Server or client** (Next.js App Router and other Server Component stacks). Default to a Server
  Component and put `"use client"` on the leaf that needs state, effects, handlers or browser APIs.
  The directive makes that module and everything it imports part of the client bundle; Server
  Components can still be passed through it as `children`.
- **Props crossing that boundary are sent to the browser.** Pass the fields the component renders,
  not the database record.
- **Separate the component that owns data from the one that draws it** where the drawing part is
  reused, tested or previewed on its own. A page that fetches and renders its own data is fine.
- **Co-locate, then lift.** A component starts beside its only caller and moves to a shared folder
  when a third use appears. Duplication is cheaper than the wrong abstraction.

## Size and reuse

A component does one job. Signals it has outgrown that: past roughly 150–200 lines, unrelated
`useState`s, one effect doing three things, or a flag (`isModal`, `isCompact`) that swaps the whole
layout, which is two components. Split when a piece is reused, independently testable or
independently complex, not on line count alone.

A shared component takes data and callbacks as props. It does not reach into a specific store slice,
router or global, and carries no hard-coded copy, URLs or business rules. Domain components build on
the primitives the repo already ships.

## Component APIs

- Extend the native element's props (`React.ComponentPropsWithoutRef<"button"> & { variant?: … }`)
  and spread the rest onto the root, so `type`, `disabled` and `aria-*` work. Inventing `onPress`
  for `onClick` or `text` for `children` makes every caller learn a dialect.
- `children` for content; named props only for real slots (`footer`, `icon`, `actions`).
- Variants are closed sets (`variant="destructive"`), not boolean piles that allow nonsense.
- A component that takes `value` also takes `onChange`, with `defaultValue` for the uncontrolled
  case, and does not switch between the two.
- Accept `className` and merge it with the repo's `cn()` helper; forward `ref` (a plain prop from
  React 19, `forwardRef` before). Without them callers fork the component. A primitive that must
  render as another element offers the library's `asChild` / `Slot`.

## React correctness

- List keys are stable ids from the data wherever rows reorder, filter or delete. An index key makes
  React reuse the wrong row's state and input values.
- Derive during render rather than copying props into state and syncing with an effect. To reset
  state when an input changes, give the subtree a `key`.
- Effects synchronize with something outside React and return the matching cleanup. Reacting to a
  click belongs in the handler.
- Memoization rules are in `performance.md`.

## Error boundaries

One component's throw should degrade to a fallback, not a blank page. Put a boundary around each
independent section and pair it with a real error state.

| Stack | Where it goes |
| --- | --- |
| Next.js App Router | `error.tsx` per segment (a Client Component) |
| React Router framework mode | the route's `ErrorBoundary` export |
| TanStack Router / Start | `errorComponent`, or the router's `defaultErrorComponent` |
| Vite SPA | `react-error-boundary` or a class boundary around the routes |
| SvelteKit, Nuxt, Expo Router | `+error.svelte`, `error.vue`, the route's `ErrorBoundary` export |

A boundary you place yourself stays in its error state after navigation: reset it on route change with
`key={pathname}`, or `resetKeys={[pathname]}` on `react-error-boundary`. React gives `resetKeys` no
meaning, so a class boundary ignores it unless its own code handles it.

## Next.js traps

- `error.tsx` does not catch errors thrown by the `layout` or `template` in its own segment. The
  root layout needs `app/global-error.tsx`, which renders its own `<html>` and `<body>`.
- One segment cannot hold both a `page` and a `route` file: the build fails.
- **Next.js 16 renamed `middleware.ts` to `proxy.ts`** (verified 2026-12; check the installed major).
  `proxy.ts` is correct there, and `middleware.ts` still works with a deprecation warning. `proxy`
  runs on Node.js only: a file that needs the edge runtime stays `middleware.ts`, so do not
  recommend that rename.

## Consent before tracking

Analytics, ad and replay scripts are gated where they are injected, not where the banner renders. A
banner over an SDK that already initialised gates nothing. Whether consent is required for this
product is `craft-compliance`; the banner's UI is `craft-ux`.

**Find it in source first.** Search `index.html`, the root layout and the app entry for
`googletagmanager`, `gtag(`, `fbq(`, `posthog.init`, `clarity`, `hotjar`, `next/script` and
analytics components. For each, trace what must be true before it runs.

- **Correct:** the script is injected, or `init()` called, only after the stored consent state says
  yes; an unknown state means no. An SDK started in a mode its vendor documents as sending nothing
  until opt-in also counts.
- **A vendor consent mode is not automatically that.** Google's advanced consent mode loads the tag
  and sends cookieless pings while consent is denied; basic mode blocks the tag (verified 2026-12).
  Report which one the code uses and what it sends before a choice.
- **Global Privacy Control.** Read `navigator.globalPrivacyControl === true` on the client, or the
  `Sec-GPC: 1` request header on the server, and where the project honours opt-outs treat it as an
  opt-out of advertising and data-sharing scripts without waiting for a click. Report whether the
  code reads it and whether those scripts then stop.
- **Confirm when the app runs:** load it with cleared storage and watch the Network tab before
  touching the banner.
