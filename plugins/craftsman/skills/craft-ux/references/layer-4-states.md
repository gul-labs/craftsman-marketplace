# Layer 4: states

What a view shows while data loads, when there is none, and when it fails, plus controls that cannot
be used right now. This file owns what the user sees. How the data layer reaches each state (query
status, Suspense, cache rollback) belongs to `craft-frontend` → `data-fetching.md`.

**Data states:** loading, empty, error, populated. **Disabled** is a state of a control, not of data.
Static content needs none of them; do not ask for an artificial loading screen.

## Contents

- [Finding the gaps](#finding-the-gaps)
- [Loading](#loading)
- [Empty](#empty)
- [Error](#error)
- [Optimistic changes and undo](#optimistic-changes-and-undo)
- [Disabled controls](#disabled-controls)

---

## Finding the gaps

**Start from the data reads, on any stack.** List them, open what consumes each, and record how
loading, error and empty are handled. Report "N of M reads handle all three" and name the misses.

```bash
# JavaScript and TypeScript projects. Rails, Django: list the controller action or view per template.
grep -rnE --include='*.'{tsx,ts,jsx,js,vue,svelte,astro} --exclude-dir={node_modules,dist,build,.next} \
  -e 'use(Suspense)?(Infinite)?Quer(y|ies)(<[^()]*>)?\(|useSWR[A-Za-z]*(<[^()]*>)?\(|supabase\.from\(|^[[:space:]]*\.from\(|(^|[^A-Za-z])(fetch|axios(\.[a-z]+)?)(<[^()]*>)?\(' .
```

**Ask what renders when the server answers 401 or 500.** This finds the worst bugs:

- `fetch` does not throw on an error status. If nobody reads `res.ok`, the error body flows into the
  view, and `data.items.map` crashes the page.
- `const { data } = await supabase.from(…)` drops `error`: a refused query looks like an empty list.
- A `catch` that only logs leaves the spinner turning.

**Router-level cover** catches what the component did not:

| Stack | Look for |
| --- | --- |
| Next.js App Router | `error.tsx`, `loading.tsx`, `global-error.tsx`, `not-found.tsx` |
| TanStack Router and Start | `errorComponent`, `pendingComponent`, `notFoundComponent` |
| React Router | `ErrorBoundary` or `errorElement` on routes |
| Rails, Django | 404 and 500 pages, and the `else` or `{% empty %}` branch of each list |
| Expo Router | `ErrorBoundary` export, `+not-found` |

In Next.js, boundaries cascade: one `(dashboard)/error.tsx` covers every page below it, so a page
folder without its own file is not a gap. Two things are:

- `error.tsx` does not catch errors from the `layout.tsx` beside it. Those go to the parent.
- `app/error.tsx` therefore does not cover the root layout or its providers. Only
  `app/global-error.tsx` does, and it renders its own `<html>` and `<body>`. An app needs both.

A subtree with no boundary at or above it is 🟡. It is 🔴 when a failed request strands the user. In
a client single-page app, one boundary at the root or around the routes is that cover; providers
outside it are not a finding.

A review reads the cover from source and says it was not tested. To confirm it when building or
fixing, or when the user agrees to a temporary edit, make a layout or provider throw in a safe test
environment, check that the parent or global boundary shows its recovery screen, and revert only that
edit. A failed request or opening the error page directly does not prove it.

## Loading

- **Skeletons** for a page or section whose layout is known; **a small spinner** for a button or a
  single field; **progress** when it can be measured.
- A skeleton has the size and count of what replaces it. A wrong size makes the page jump, which is
  worse than no skeleton.
- Show cached or partial data at once and stream the rest. One slow widget does not blank the page.
- Keep the old content visible during a refresh. Do not swap a full list for a skeleton.
- Text says what is happening and ends with an ellipsis: "Saving…".
- Under reduced motion, keep a static or fading indicator. Do not add delays to look busy.

## Empty

An empty state says what belongs here, why it is empty, and what to do next, with one main action.
"No data" or a blank box is a dead end. The three cases differ:

- **First use:** lead to the first useful action. This is the cheapest onboarding you have.
- **A filter hides everything:** say so and offer to clear it.
- **A search found nothing:** repeat the query and suggest a broader one.

## Error

| Where | Treatment |
| --- | --- |
| Page | Error page with retry and a way home |
| Section | Message in the section's own space; the rest of the page keeps working |
| Field | Message below the field, `role="alert"` |
| Background action | Toast that stays until dismissed |

- Say what failed and what to do: "We couldn't save your changes. Check your connection and try
  again." No "Oops", no exclamation marks.
- Keep stack traces, SQL and raw status codes out of the text. A short reference ID for support helps.
- Offer retry, a way back, or support. Never lose what the user typed.
- Do not claim success before it is true. An on-screen confirmation that says something was deleted
  when it was not ("Your data was deleted" over a job that only sets a flag) is `craft-compliance`'s
  finding when that domain is in the run, else `craft-security`'s: hand it on. A response that itself
  hides the failure is `craft-backend`'s or `craft-frontend`'s. List it for `craft-compliance` too when
  a published promise is contradicted.

## Optimistic changes and undo

Showing the result before the server confirms suits small, reversible actions: toggles, reorder,
rename. What the user must see:

- **During:** the new state, at once.
- **On failure:** the old state back, and a message that stays. A silent rollback looks like a bug.
- **Delete:** optimistic only when the server can restore the item. Otherwise confirm first.
- **Undo:** offered after success, calls the server's restore, shows progress and reports its own
  failure. Undo that only puts the row back on screen is a false promise.
- **Never** optimistic: payments, sending, publishing.

## Disabled controls

- Disabled and pending look different. Pending shows progress and `aria-busy`; disabled does not.
- One opacity across the system, 40 to 60 percent (shadcn's 50 is fine). Flag inconsistency between
  controls, not the number. WCAG exempts inactive controls from contrast; the label still has to be
  readable.
- Tell the user why, in visible text. A disabled button with no reason is a dead end.

`disabled` removes a control from the tab order, so a hint attached to it never reaches keyboard
users. When the user needs to find the control and learn why, use `aria-disabled` and block the
action yourself:

```tsx
// React + Tailwind
<button
  type="button"
  aria-disabled="true"
  aria-describedby="export-hint"
  onClick={(e) => e.preventDefault()} // aria-disabled does not stop clicks
  className="cursor-not-allowed opacity-50"
>
  Export
</button>
<p id="export-hint" className="text-sm text-muted-foreground">Upgrade to Pro to export.</p>
```

A tooltip is not enough on its own: it does not open on touch. Around a natively disabled button its
wrapper also needs `tabIndex={0}`. The `title` attribute reaches neither keyboard nor touch.

Do not disable a submit button because the form is incomplete (`layer-3-components.md` → Forms).
Disabling is right when no action is possible, such as Export on an empty list.
