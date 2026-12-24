# State

Put each kind of state at the lowest scope that works, keep server data out of client stores, and
store nothing that can be computed. Form state is in `forms.md`; cache mechanics are in
`data-fetching.md`.

## Contents

- [Where each kind lives](#where-each-kind-lives)
- [How far to lift](#how-far-to-lift)
- [URL state](#url-state)
- [Browser storage](#browser-storage)
- [Context re-renders](#context-re-renders)

## Where each kind lives

| Kind | Examples | Home |
| --- | --- | --- |
| Server | lists, the current user's profile, anything a server owns | query cache, loader, server render or live SDK subscription |
| URL | filters, tab, page, sort, selected id | search params or route |
| Local UI | open, hovered, input in progress | `useState` / `useReducer` |
| Shared client | theme, locale, a cross-page wizard | lifted state, then Context, then a store |
| Derived | filtered view, totals, `isValid`, the selected item | nothing: compute it in render |

**Server data copied into a store** (`setUser(data)` after a fetch) makes two copies: invalidation no
longer reaches the store, and staleness is hand-rolled. Call the same query with the same key
wherever the data is needed. A draft the user edits, seeded once from server data, is real client
state.

**Derived values kept in state** need a matching write for every source change, and one is eventually
missed. Keep `selectedId` and derive the item. `useMemo` is for a measured cost or an identity an
effect depends on.

## How far to lift

1. Local `useState`; `useReducer` when several values change together or transitions have rules.
2. The nearest common parent, when two siblings need it. Higher than its consumers re-renders
   subtrees that do not care.
3. Context, for tree-wide values that change rarely: theme, locale, session status.
4. A store (the repo's: Zustand, Jotai, Redux), when global client state changes often and consumers
   need to subscribe to slices, or logic lives outside React.

Prop drilling is often a composition problem: hand down the rendered subtree as `children` so the middle
layers never see the prop.

## URL state

If a pasted link should reproduce the screen, the state goes in the URL: filters, search query, tab,
page, sort, selected id. Hover, open menus, unsubmitted text and anything sensitive stay out, because
URLs end up in history and logs.

- Use the router's own typed search params (Next.js `useSearchParams` and `searchParams`, TanStack
  Router's validated search, React Router loaders). `nuqs` is a good default where the router's
  support is thin; do not add it over an existing convention.
- Read from and write to the URL directly. A copy in local state synced both ways drifts.
- Keep names short and leave default values out of the URL.

## Browser storage

**Personal data in browser storage outlives the session.** `localStorage`, `AsyncStorage`, Zustand
`persist`, a persisted query cache and saved form drafts stay on a shared device after logout.

- List the fields before persisting. Persist what the feature needs, never whole API responses.
- On logout and account switch, clear the storage **and** the in-memory query cache, and reset any
  hand-written store. A store that outlives the switch is a finding (`cache-key-incomplete`) only
  where the next account can be shown the last one's records, even briefly: they are not keyed or
  selected by the user. A `loaded` flag that stops the refetch is one way it happens; records left
  on screen while the new account's fetch is pending is another.
- **Session tokens** are not store values. Prefer an httpOnly cookie, which scripts cannot read; a
  token that must live in JavaScript stays in memory. Follow the auth library's documented storage
  where it manages the session, and leave the auth design to `craft-security`.

## Context re-renders

Every consumer re-renders when the provider's `value` changes identity, and an object literal changes
identity on every render of the provider.

- Split a rarely changing value from a fast one, or state from the stable `dispatch`.
- Keep the value's identity stable: React Compiler does this when it is on, otherwise `useMemo` it.
- Fighting it with layers of memoization is the sign that selector subscriptions (a store) are
  needed. Prop drilling alone is not.
