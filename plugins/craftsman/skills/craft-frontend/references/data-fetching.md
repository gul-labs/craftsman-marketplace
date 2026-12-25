# Data Fetching

Fetching, caching and writing remote data. Which client and cache library the repo uses is
discovered, never assumed. Loading, empty and error visuals belong to `craft-ux`; the API contract
on the other side belongs to `craft-backend`.

## Contents

- [The client boundary](#the-client-boundary)
- [A status-checked fetch wrapper](#a-status-checked-fetch-wrapper)
- [Query keys](#query-keys)
- [Waterfalls](#waterfalls)
- [Three states at the fetch](#three-states-at-the-fetch)
- [Staleness and invalidation](#staleness-and-invalidation)
- [Server prefetch and server caching](#server-prefetch-and-server-caching)
- [Mutations](#mutations)
- [Optimistic updates](#optimistic-updates)
- [Passing a promise to use()](#passing-a-promise-to-use)
- [Suspense and pagination](#suspense-and-pagination)

## The client boundary

Use the repo's generated or typed client (OpenAPI or GraphQL codegen, tRPC, a vendor SDK) where one
exists. Otherwise keep one module that owns base URL, auth header, status handling and parsing.

Skip the client parse where types are inferred end to end from shared server code (tRPC). Inference
is not validation: tRPC checks output at run time only where the procedure declares `.output()`, so
one that forwards upstream data needs it.

With supabase-js, check the returned `error`, or call `.throwOnError()` where a cache library expects
a throw. An effect that loads data on a route parameter or an input needs three things: error handling,
an abort of the old request (`AbortController`), and a guard against a late response replacing a newer
one (an ignore flag, or the aborted signal checked before the state write). A missing abort or guard is `fetch-race`: name which of the two is missing. Missing error handling is
`missing-async-states`, not part of that finding. Report the late response even if only quick navigation shows it: the wrong record is on screen.
`fetch-race` is 🟡, or 🟢 when only the abort is missing or nothing in the app changes the parameter while
the view is open. `write-race` is 🟡 (recent typing is overwritten; a native form post counts as one of
the two writes), and 🔴 where the overwritten value decides money or access.

## A status-checked fetch wrapper

`fetch` resolves on 404 and 500, and `response.json() as User` checks nothing:

```ts
// lib/api.ts: TypeScript + Zod 4, fetch in a browser or on a server
import { z } from 'zod'

export class ApiError extends Error {
  constructor(readonly status: number, readonly code?: string, message = `request failed: ${status}`) {
    super(message)
  }
}

export async function getJson<T>(url: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) { // fetch resolves on 404 and 500
    const body = await res.json().catch(() => null) // { error: { code, message } }: match your API
    throw new ApiError(res.status, body?.error?.code, body?.error?.message)
  }
  return schema.parse(await res.json())
}
```

Keep the API's machine-readable `code`: two 409s can need different recovery.

## Query keys

The key is the data's identity. Keep keys in one factory per resource, hierarchical so a prefix can
be invalidated:

```ts
// queryKeys.ts: TanStack Query 5
export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: { orgId: string; page: number }) => [...userKeys.lists(), filters] as const,
  detail: (id: string) => [...userKeys.all, 'detail', id] as const,
}
```

Every variable that changes the result is in the key: filters, page, sort, id and tenant or user
scope. A missing one serves one result under another's name. Key parts are serializable values in a
fixed array order: functions, `Map` and `Set` drop out of the hash, so different filters share one
entry.

## Waterfalls

B waits on A only when it needs A's output. Otherwise start both: separate `useQuery` calls already
do, imperative code uses `Promise.all`, and server components or loaders start promises before
awaiting any. A child that cannot fetch until its parent renders is the structural version: fetch or
prefetch both at the route.

## Three states at the fetch

The component that renders the data owns its query; a cache dedupes repeat keys, so co-locating
costs nothing. Each fetch reaches pending, error and empty:

- A caught error is surfaced, not turned into `[]` and shown as "no results".
- A background refetch failure keeps the old data on screen and says so. An error branch that
  returns before the data branch, with no test that `data` is still undefined, replaces a loaded
  list with the error screen on one failed refetch (`missing-async-states`).
- Independent sections handle their own states, so one slow or failed query does not blank the page.
- A read or write the library pauses while offline needs a visible notice. Without one it is
  `missing-async-states`: 🟢 when a pending state shows and the work resumes by itself, else 🟡.

## Staleness and invalidation

TanStack Query defaults (verified 2026-12): `staleTime` 0, so cached data refetches on mount, focus
and reconnect; `gcTime` 5 minutes; 3 retries in the browser. The default is not a defect. It becomes
one when data that rarely changes (reference lists, plans, settings) refetches visibly or costs
money; raise `staleTime` for those queries.

## Server prefetch and server caching

**TanStack Query with server rendering:** create the `QueryClient` per request, never as a
module-level singleton on the server, which would share one user's data with the next. Prefetch,
then wrap the client component in `<HydrationBoundary state={dehydrate(queryClient)}>`; without it
the browser fetches again. Give queries a `staleTime` above 0 for the same reason.

**Next.js server caching** (verified 2026-12 on Next.js 16; check the installed major and whether
`cacheComponents` is on):

- A Server Action that writes invalidates what it changed: `updateTag(tag)` when the user must see
  their own write at once, `revalidateTag(tag, 'max')` when briefly stale is fine (the second
  argument is required in 16), `revalidatePath` for a route. `refresh()` rerenders uncached data.
- A `use cache` function keys on its arguments and captured variables, and cannot read `cookies()` or
  `headers()`. Read the user id outside and hand it in as an argument. Identity that reaches it any other way (a
  module variable, a client bound to one user) is not in the key and leaks across users.
- `unstable_cache` (older code) needs outer variables listed in `keyParts`.
- **Keep revalidation on in development.** `next dev` also serves cached `fetch` results, so a write that
  skips its invalidation can leave the old list on screen. The one exception is a memory problem you have
  reproduced: many on-demand revalidations against a running `next dev` (a bulk edit, or another app calling a
  revalidate route) growing the `next-server` process to many GB. It was seen in one project in July 2026 and
  is not confirmed on current Next. Measure that process, then merge the burst into one call per path or
  tag. If that is not enough, skip revalidation in that bulk path only, in development only, behind an opt-in
  variable, and leave the variable off when testing cache behavior.

## Mutations

Default: send, await, then invalidate the affected keys so the screen shows what the server stored.
The trigger shows pending and the failure is visible next to it (in an audit, a handled failure the
screen says nothing about, outside a form, is reported by `craft-ux`). With loaders, rerun them: React
Router does so after an action, TanStack needs `router.invalidate()`. Form submits are in `forms.md`.

## Optimistic updates

Worth it when the action is frequent and rollback is cheap: toggles, likes, reorder, inline edits.

- **Delete:** optimistic only when the server can restore (soft delete plus a restore call), with an
  undo that shows progress and reports failure. Otherwise confirm first and wait for the server.
- **Irreversible actions** (payments, sending a message or email, permanent deletion): wait for the
  server.

The predicted value keeps the shape of the server's, or a subscriber can crash before
reconciliation.

With TanStack Query: `onMutate` cancels in-flight queries, snapshots, then writes the predicted
value; `onError` restores the snapshot and tells the user; `onSettled` invalidates. Overlapping
mutations on one key can roll back over each other: undo only the changed item. Two writes to the
same item need an order (serialize them, or send a version the server checks); rollback alone can
erase the newer one.
SWR expresses the same with `optimisticData` and `rollbackOnError`. React's `useOptimistic` covers
pending UI inside one action.

## Passing a promise to use()

A Server Component can start a fetch and let a Client Component unwrap it. The resolved value is
sent to the browser, so return only rendered fields, and check in `getUser` that this viewer may see
this id.

```tsx
// app/users/[id]/page.tsx: Next.js 16 App Router (Server Component)
import { Suspense } from 'react'
import { getUser } from './users' // server-only
import { UserCard } from './user-card'

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const userPromise = params.then(({ id }) => getUser(id)) // not awaited
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <UserCard userPromise={userPromise} />
    </Suspense>
  )
}
```

```tsx
// app/users/[id]/user-card.tsx: React 19 Client Component
'use client'
import { use } from 'react'

export function UserCard({ userPromise }: { userPromise: Promise<{ name: string }> }) {
  const user = use(userPromise) // suspends; a rejection goes to the nearest error boundary
  return <p>{user.name}</p>
}
```

A promise created during a client render is new on every retry and suspends again, so client-side
fetching stays with the cache library.

## Suspense and pagination

- `useSuspenseQuery` moves pending and error to boundaries. Place one per independent section, with
  an error boundary beside it; one high boundary turns parallel loads into one spinner.
- Use the library's infinite or paginated query rather than page arrays in state. Filters and sort
  are in the key; an infinite query's cursor goes through `getNextPageParam`, not the key. Prefer
  cursor pagination where the API offers it. Offer "load more" from `hasNextPage` (a boolean derived from
  `getNextPageParam`, not the cursor itself), never from page length, and disable it while the next page loads.
