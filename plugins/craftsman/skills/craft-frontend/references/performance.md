# Performance

Load time, rendering cost and how to measure them. Animation, virtualization and image layout detail
belong to `craft-ux`.

## Contents

- [Ship less, later](#ship-less-later)
- [Fonts and third-party assets](#fonts-and-third-party-assets)
- [Runtime](#runtime)
- [Memoization and React Compiler](#memoization-and-react-compiler)
- [Measure](#measure)

## Ship less, later

- Split at route boundaries, then lazy-load heavy leaf components (charts, editors, maps, PDF, 3D)
  with `React.lazy`, `next/dynamic` or the framework's equivalent. Next.js splits by route on its
  own; check that the router in use does.
- A new dependency over roughly 20 KB gzipped on the first-load path needs a written reason and a
  look for a lighter option. This is a Craftsman starting default; tune it to the app.
- In Server Component stacks, work done on the server ships no code. Keep `"use client"` at the leaf.
- Import named exports from ESM entry points and watch for barrel files; confirm the effect in the
  analyzer, since tree-shaking depends on the package.

## Fonts and third-party assets

Serve fonts and static libraries from the app's own origin: `next/font` downloads Google fonts at
build time so the browser sends Google nothing, and `@fontsource/*` packages work with Vite and
other bundlers. It removes a third-party connection from first paint. Check the font's licence first:
Adobe Fonts (`use.typekit.net`) does not allow self-hosting (verified 2026-12), so the fix there is a
web licence from the foundry or an openly licensed font. Why it matters legally is `craft-compliance`.

Third-party scripts load late (`async`, `defer` or the framework's script component), and tracking
scripts also wait for consent (`architecture.md`).

## Runtime

- Run independent requests in parallel (`data-fetching.md`).
- Cut re-renders at the source: narrow a wide context, push state down, forward `children`.
- Do not read layout (`getBoundingClientRect`, `offsetWidth`) during render; read in an effect.
- Debounce or throttle scroll, resize and search handlers, and clear the timer on unmount.

## Memoization and React Compiler

First check for React Compiler: `reactCompiler` in `next.config`, `experiments.reactCompiler` in the
Expo app config, `reactCompilerPreset` or `babel-plugin-react-compiler` in the Vite or Babel config
(verified 2026-12).

- **On:** write new code without manual memoization, adding `useMemo` or `useCallback` only for
  precise control such as an effect dependency. Leave existing calls; removing them can change what
  the compiler emits.
- **Off:** add memoization where the profiler shows a cost, or where a context value or effect
  dependency needs a stable identity.

Existing memoization is not a finding.

## Measure

Field data at the 75th percentile, when it exists, decides: **LCP ≤ 2.5 s, INP ≤ 200 ms,
CLS ≤ 0.1**. Lighthouse gives lab LCP and CLS, and TBT as a stand-in for INP, which it cannot
measure. Collecting field data is `craft-observability`. Next.js 16 build output no longer prints
bundle sizes.

Bundle analysis by stack (verified 2026-12; check the installed version):

| Stack | How |
| --- | --- |
| Next.js 16.4+ (Turbopack) | `next analyze`, or `next build --analyze` |
| Next.js 16.1 to 16.3 | `next experimental-analyze` |
| Next.js with webpack, or older | `@next/bundle-analyzer`, if already installed |
| Vite (including SvelteKit, Astro) | `rollup-plugin-visualizer` if installed, otherwise the gzip size per chunk that `vite build` prints |
| Nuxt | `nuxt analyze` |

Do not add a dependency only to audit. Report the number, the tool that produced it and the change.
When the app cannot be built or run, say so and give no number.
