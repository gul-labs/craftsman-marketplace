---
name: craft-frontend
description: >-
  Frontend application architecture: API calls, data fetching and caching, state placement, wiring
  loading/error/empty states to a data source, form validation and submit, client/server
  boundaries, routing, error boundaries, rendering, bundle size and code splitting, and tracking
  scripts that run before cookie consent. Use when building, reviewing or auditing the application
  layer of a web or Expo frontend, or when someone says "wire up the API", "this page is slow",
  "manage this state" or "build the form", with or without naming a framework. Design tokens,
  component look, how each state looks and accessibility → craft-ux. Server code and auth →
  craft-backend. Whether consent is legally required → craft-compliance.
---

# Frontend Craft

The standard for the application layer of a frontend: where data comes from, where state lives,
what runs on the server and what ships to the device. Discover the framework, data library, form
library and router from the repo and extend them. A second pattern beside an established one costs
more than the gap it closes.

**Building:** add the smallest piece that closes the gap, then run the app and exercise the success,
error and empty paths.

**Auditing:** work from the checklist below. It is read-only: trace the code and change no product
code. Run a project script only when its dependencies are installed and after reading what it runs;
ask before anything that resets data, deploys or calls a paid or external service.

Open a reference only when a checklist item or build step needs it.

## Applicability

The examples are React. Judge the principle, not the API name; propose no framework move.

| Stack | What changes |
| --- | --- |
| Next.js App Router | Everything applies |
| Server-rendered pages with a small enhancement script | Client-state, bundle and data-layer items are N-A. Forms, async feedback and the script's own fetches still apply |
| Vite single-page app | No Server Components: skip `"use client"`, server rendering and server caching. Split routes with `React.lazy` or the router's lazy routes |
| TanStack Start | Route loaders run on the server **and** in the browser; server-only work goes in `createServerFn`. `"use client"` items do not apply |
| React Router framework mode | `loader` runs on the server, `clientLoader` in the browser. `"use client"` items do not apply |
| Expo (React Native) | Skip server rendering, DOM layout and web bundle items. URL state means route params and deep links |
| Nuxt, SvelteKit | The framework loader (`useAsyncData`/`useFetch`, `load`) is the data layer; `computed`/`$derived` replaces deriving in render; a watcher or `$effect` that copies state is the `useState` + `useEffect` bug. Skip React memo and ref items |
| Astro | The boundary question is which components carry `client:*`, and whether `client:load` could be `client:visible` or `client:idle` |

**App talking straight to Supabase, Firebase or Convex.** The vendor SDK is the typed client, so
judge its error contract: supabase-js returns `{ data, error }` and does not throw, so an unread
`error` renders as an empty screen. Convex queries and Firestore listeners are already live caches:
query keys and invalidation are N-A. State, async states, forms, boundaries, performance and consent
checks transfer. Server-side rules live in `supabase/migrations/`, `supabase/functions/`, Firebase
rules files or `convex/`, or only in a dashboard; they belong to security and database audits. One
frontend item reads them: the Forms check on blank or junk values (read the table's constraints and any
server code that stores the form; if the repo does not show what is stored, write no finding and list the form under
"Skipped checks").

## Scope boundaries

- **How it looks (each state included), design tokens, component contracts, accessibility** →
  `craft-ux`. Whether the code reaches each state (pending, empty, error) → here.
- **Server code, API handlers, authentication** → `craft-backend`. **Schema and queries** → `craft-db`.
- **Authorization, secrets in client code, unsafe HTML, dependency advisories** → `craft-security`.
- **Tests and test design** → `craft-testing`. **Field performance data, session-replay masking** →
  `craft-observability`.
- **Legal reading** of consent, third-party requests or a claim → `craft-compliance`. This skill
  keeps the mechanism.
- **An action that failed but looks done:** a client ignoring the failed response is ours. A server
  answering success → `craft-backend`; code that handles the failure while the screen says nothing or
  the wrong thing → `craft-ux`, except a form's server error the user never sees, logged or not, which is ours
  (`form-error-swallowed`).

In an audit, a serious problem in another domain is not a frontend finding. Name it with `file:line`
and its consequence under "Seen outside this domain" in your reply, not in `findings.md`
(`workspace.md` has the exception for a domain not in the run): for example a service-role key or
server-only module imported into client code, `dangerouslySetInnerHTML`, `v-html` or `{@html}` on
user or model text, a server handler that trusts client validation, or whole database records handed
to a client component.

## Standing opinions

Apply these unless the user overrides them.

- **Server data lives in one read layer**: a query cache, the router's loaders, server rendering or
  a live SDK subscription. A store slice that copies it drifts. Where several screens share server
  data and nothing caches it, TanStack Query is the default; one fetch on one screen needs a status
  check and cleanup, not a library.
- **State starts local.** Lift to the nearest common parent, then Context, then a store, each only
  when a concrete need forces it. View state someone would bookmark goes in the URL.
- **Every async UI reaches loading, error and empty**, at the fetch that owns it, so one failed
  widget does not blank the page.
- **Independent requests run in parallel.** Each sequential hop is a round trip the user waits for.
- **One schema per form shape** drives both the type and the runtime check, and the server parses
  again.
- **Measure before optimizing** with Lighthouse, a bundle analyzer or the React DevTools profiler.
  Report no unmeasured number.

## Reference index

- `references/architecture.md`: component boundaries and APIs, error boundaries, Next.js traps,
  consent-gated scripts
- `references/data-fetching.md`: typed client, query keys, server prefetch and caching, mutations,
  optimistic updates, `use()`
- `references/state.md`: where each kind of state lives, URL state, browser storage, Context
- `references/forms.md`: schemas, form libraries, submit lifecycle, form actions
- `references/performance.md`: code splitting, fonts and scripts, bundle analysis per stack,
  Core Web Vitals, memoization and React Compiler
- `references/testing.md`: the TanStack Query test wrapper only

## Severity anchors

- 🔴 a main flow (sign-in, checkout, save) fails with no way to recover, or crashes and a reload
  returns to the same crash or loses unsaved work; one user's cached or server-rendered data is served
  to another; a double submit moves money twice; a failed delete, save, payment or unsubscribe is
  shown as done and the user relies on it.
- 🟡 real users are degraded: a blank screen a reload clears, any other failure shown as success, a
  duplicate record from a double submit, a missing error or pending state, a stale screen after a
  write, typed input or view state lost, a failed Core Web Vital on a key page, no error boundary, a
  tracker that runs before the consent state is read, a framework major the vendor no longer patches.
  Another household's or tenant's data shown to a user who belongs to both is 🟡, and 🔴 when an
  action can land on the wrong one.
- 🟢 hygiene: ad-hoc query keys, oversized components, prop piles, bundle wins no user would notice.

## Audit checklist (for craft-audit)

`craft-audit` turns this checklist into the `plan.md` todo list. Skip an item that does not apply,
with a one-line reason in `plan.md`; with no plan file, list skipped and blocked checks under
"Skipped checks" in your reply. Findings files hold findings only, and a finding needs a consequence
for a user or the owner at the project's current stage, shown in the repo: preferring another setup
is not one. The same defect in many places is one finding listing the first five locations, then a
count; different defects in one file are separate findings. The slug after each item is its suggested
fingerprint `class`.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

Emit findings using craft-audit `workspace.md` → "Canonical findings.md emission format"
(authority). Heading grammar:

`## <scopeLabel>-FE-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Example only: `## <scopeLabel>-FE-001 · severity 🔴 · status open`

Required fields under each heading, in order, with these exact labels:
`**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` · `**Fingerprint:**` ·
`**Last-checked:**` (optional `**Confidence:**` — `verified | inferred | unverified-from-repo`, absent
means `verified` — then optional `**Deployment-state:**` when the fix only counts once it is live,
then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit).
Assign sequential NNN per (scope, domain). No `###` headings, no `## ID · 🔴 · open` shorthand, no
severity or status bullets in the body.

- [ ] **Stack map.** Record from the lockfile (else from the declared ranges) the framework and React
  versions, data layer, form library, state approach, router, rendering mode and whether React Compiler is on. Flag a new
  pattern bolted on beside an established one (`parallel-convention`), and a framework major the
  vendor no longer patches (`unsupported-framework`): Next.js 16 is Active LTS, 15 gets security
  fixes until 2027-01-31, 14 and older get none (verified 2026-12; check nextjs.org/support-policy).
  Advisories against the installed patch version are `craft-security`: name the versions under "Seen
  outside this domain".
- [ ] **Component boundaries.** Next.js App Router: `"use client"` on a layout, page or large tree
  that is mostly static (`client-boundary-too-high`). Any stack: index keys on lists that reorder,
  filter or delete, not on static lists (`unstable-list-key`); boolean-prop piles, unrelated jobs in
  one component, or a shared component whose own fetching blocks reuse (`component-too-broad`). A
  page-level component fetching its data is normal. → `references/architecture.md § Boundaries,
  § Size and reuse, § Component APIs, § React correctness`
- [ ] **Error boundaries.** A render error has a fallback: `error.tsx` plus `global-error.tsx`
  (Next.js), a route `ErrorBoundary` or `errorComponent` (React Router, TanStack), a boundary around
  the routes (SPA; that one is enough), `+error.svelte`, `error.vue`. Unknown ids reach a not-found view
  (`missing-error-boundary`). → `references/architecture.md § Error boundaries` (Next.js: also
  `§ Next.js traps`)
- [ ] **State placement.** Server data copied into a store after a fetch
  (`duplicated-server-state`); a value derivable from other state kept in state and synced by an
  effect (`derived-state-synced`). Search `persist(`, `localStorage`, `sessionStorage`,
  `AsyncStorage` and query-cache persisters: user records stored whole, or not cleared on logout
  (`personal-data-in-storage`). → `references/state.md § Where each kind lives, § How far to lift,
  § Browser storage, § Context re-renders`
- [ ] **View state in the URL.** Filters, tab, page, sort or selected id held only in component
  state, so refresh, back and shared links lose it (`state-not-in-url`). N-A with no such views.
  → `references/state.md § URL state`
- [ ] **Fetch correctness.** A response used without reading its status (`res.ok`, supabase
  `error`): on a read it is `missing-async-states`, on a write `unchecked-response`. Untrusted
  payloads asserted with `as Type` and never validated (`unvalidated-response`); raw `fetch` in an
  effect or handler where the repo has a data layer (`data-layer-bypassed`; normal in a Server
  Component, loader or `queryFn`); an effect fetch that loads data, keyed on a route parameter or an input, needs error
  handling, an abort and a guard against a late response replacing a newer one: with the abort or guard
  missing it is `fetch-race`, naming which of the two is missing (missing error handling is the
  `missing-async-states` finding above, never part of this one), and the late response counts even
  if only quick navigation shows it (the wrong record on screen); two writes to one record in flight with nothing ordering them, such as an autosave landing after Save (`write-race`); independent requests awaited one after another (`request-waterfall`); query keys
  spelled by hand in several places (`ad-hoc-query-keys`, 🟢, only where two copies disagree). →
  `references/data-fetching.md § The client boundary, § A status-checked fetch wrapper, § Query keys,
  § Waterfalls`
- [ ] **Caching.** A result-affecting variable, above all user or tenant id, missing from a query or
  server cache key (`cache-key-incomplete`); a `QueryClient` shared across requests on a server
  (`shared-server-cache`); a query refetching on every mount or focus for data that rarely changes
  (`needless-refetch`). N-A with no cache. → `references/data-fetching.md § Query keys,
  § Staleness and invalidation, § Server prefetch and server caching`
- [ ] **Async states.** At each fetch, the data layer reaches pending, error and empty, and none renders blank: errors not
  swallowed, a failure not rendered as "no results", one slow query not blanking the page, requests
  the SDK runs on load (auth-code exchange) included (`missing-async-states`; ours alone when
  `craft-ux` also runs). Offline, the library's pause-and-resume with a visible offline notice
  is correct; a paused query with no notice is a gap. →
  `references/data-fetching.md § Three states at the fetch, § Passing a promise to use(),
  § Suspense and pagination`
- [ ] **After a write.** Fresh data on success, and a failure not lost (one the code handles while the
  screen says nothing, outside a form, is `craft-ux`'s): a mutation or Server
  Action that changes shown data without invalidating or refreshing it (`stale-after-write`; React
  Router reruns loaders after actions, so flag it only where `shouldRevalidate` or
  `defaultShouldRevalidate` stops the affected loader); an optimistic update with no rollback,
  or on something the server cannot reverse (`unsafe-optimistic-update`). →
  `references/data-fetching.md § Mutations, § Optimistic updates` (Next.js Server Actions: also
  `§ Server prefetch and server caching`)
- [ ] **Forms.** Submit not guarded while in flight (`double-submit`; a button disabled from the
  request's pending state is enough when every submit path goes through it or through a handler that
  checks the same state; only a script-driven submit counts, since a native form post repeated by a
  double click is `craft-backend`'s, a write that is not safe to repeat); input wiped after a failed
  submit, or typed text lost on navigating away with no warning or draft, the latter only for long text
  or many fields (an editor, a multi-step form), as a short server-rendered form needs none
  (`form-input-lost`; a dialog that closes in place, with no navigation, and discards its input is `craft-ux`'s);
  server errors detected but never shown, logged or not (`form-error-swallowed`); validation
  scattered in handler `if`s or a hand-written type drifting from the schema, errors on first
  keystroke (`form-validation-broken`); a form that writes a record with no check in the browser, whose blank or junk values the server also stores
  (`form-validation-broken` for the form side; the missing server check is `craft-backend`'s
  `missing-input-validation`). A one- or two-field form using native validation needs no
  library. Missing `aria-invalid`, error text association or first-error focus is `craft-ux`: name
  it under "Seen outside this domain". Symptoms of one fault in a submit handler are one finding,
  under the class for the consequence the user meets (a failed write the code never detects, by status or body: always
  `unchecked-response`; detected but never shown is `form-error-swallowed`), naming the others in Technical; faults that need
  separate fixes are separate. →
  `references/forms.md § One schema, § Validation timing and errors, § Submit lifecycle` (form actions:
  also `§ React 19 form actions`; multi-step or saved drafts: `§ Long forms`)
- [ ] **Bundle and rendering.** Chart, editor, map, PDF or 3D libraries imported eagerly on a first
  route, whole-library imports, layout reads during render (`heavy-initial-bundle`). Without a build
  report, rate from the imports and mark `**Confidence:** inferred`. Existing `useMemo`/`memo` is
  not a finding. → `references/performance.md § Ship less, later, § Runtime,
  § Memoization and React Compiler`
- [ ] **Measurement.** If the app builds and runs as it stands, record LCP, CLS, TBT and chunk sizes
  from Lighthouse and the stack's bundle analyzer, plus field INP if the project collects it.
  Otherwise record "not measured" and why, which is not a finding; a key page failing a Core Web
  Vital is `core-web-vital-failing`. → `references/performance.md § Measure`
- [ ] **Third-party hosts.** Search HTML and CSS for `fonts.googleapis.com`, `fonts.gstatic.com`,
  `use.typekit.net` and public CDN hosts. A hit is not a frontend finding: name it under
  "Seen outside this domain" for `craft-compliance`, with self-hosting as the fix (Adobe Fonts forbids
  it: use another font or licence). → `references/performance.md § Fonts and third-party assets`
- [ ] **Consent-gated scripts.** Find each analytics, ad and replay script or SDK `init` and trace
  what must be true before it runs; also whether the browser's Global Privacy Control signal is read.
  A tracker running before the consent state is read (`tracking-before-consent`; in an audit
  `craft-compliance` writes it: owner table). An unconditional
  load in the code is a verified finding; confirm in the Network tab when the app runs.
  N-A with no such scripts. → `references/architecture.md § Consent before tracking`
- [ ] **Test cache isolation.** Only where component tests exist and use TanStack Query: a fresh
  `QueryClient` per test with retries off (`shared-test-cache`). → `references/testing.md`
