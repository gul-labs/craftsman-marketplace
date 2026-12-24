# Testing Hosted Backends (Supabase, Firebase, Convex)

When the browser talks to the database directly, the access rules are the whole authorization layer
and the thing to test. An empty list of API routes does not mean there is nothing to check. Version
facts verified 2026-12: check the vendor's current testing page.

## Contents

- [Where the rules live](#where-the-rules-live)
- [Supabase: access rules](#supabase-access-rules)
- [Sample: two-user access test](#sample-two-user-access-test)
- [Supabase: edge functions](#supabase-edge-functions)
- [Firebase and Convex](#firebase-and-convex)
- [Auditing what you can see](#auditing-what-you-can-see)

## Where the rules live

| Platform | Rules | Server code |
| --- | --- | --- |
| Supabase | `supabase/migrations/` (row-level security policies, storage policies) | `supabase/functions/` |
| Firebase | `firestore.rules`, `storage.rules`, `database.rules.json` | `functions/` |
| Convex | checks inside each function in `convex/` | the same |

Anything set only in a dashboard is not in the repo: it goes in the one
`unconfirmed-dashboard-settings` finding (craft-audit `workspace.md`) with what the owner should look
at; do not assume it is on or off.

## Supabase: access rules

Run the local stack (`supabase start`, which needs a container runtime) and rebuild it from the
migrations with `supabase db reset`. The reset wipes the local database: run it without asking only on
a stack created for this test run, and ask first about any stack that was there before, running or
stopped (`supabase start` brings its old data back). Never aim it at a hosted project (`--linked`,
`--remote`, `--db-url`). A plain Postgres container cannot apply migrations that use `auth` or
`storage`. Never test against the hosted project.

For every table and storage bucket the client touches, take from the product who should read and who
should write. For rows private to one user, sign in two real users and prove that B, and a signed-out
client, cannot read, change or delete A's row. For rows that are public or shared by design, test what
must still be refused: usually writes, and anyone outside the team. Use the publishable (anon) key the
browser uses. The secret (service-role) key skips row-level security, so a test through it proves
nothing; use it only to create users and to check state.

Include the insert that names another owner, and any column a user must not set on their own row
(role, plan, credit balance). If the repo already uses pgTAP, the same cases run under `supabase test
db`, inside `begin … rollback`, with `set local role authenticated` and `set local
"request.jwt.claims"`.

Do not use MSW for access-rule tests: faking the data API is mocking the database. If the suite also loads MSW,
let loopback through (`frontend-testing.md`).

## Sample: two-user access test

```ts
// Supabase local stack · supabase-js 2 · Vitest
import { createClient } from '@supabase/supabase-js'
import { expect, test } from 'vitest'
import { stack } from './local-stack' // URL and keys of the local stack, from the test env config

const options = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(stack.url, stack.secretKey, options) // setup and checks only

async function signedIn() {
  const email = `${crypto.randomUUID()}@example.test`
  const password = crypto.randomUUID()
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw created.error
  const client = createClient(stack.url, stack.publishableKey, options)
  const login = await client.auth.signInWithPassword({ email, password })
  if (login.error) throw login.error
  return { client, id: created.data.user.id }
}

// refused: no rows matched, or 42501 (a policy or a missing grant). Any other error is a broken test.
function expectRefused({ data, error }: { data: unknown[] | null; error: { code: string } | null }) {
  if (error) expect(error.code).toBe('42501')
  else expect(data).toEqual([])
}

test('notes: only the owner can read, change or delete', async () => {
  const a = await signedIn()
  const b = await signedIn()
  const anon = createClient(stack.url, stack.publishableKey, options)
  const { data: note, error } = await a.client.from('notes').insert({ body: 'mine' }).select('id').single()
  if (error) throw error

  for (const other of [b.client, anon]) {
    // name the private columns: a bare select() asks for all, and one ungranted column refuses the lot
    expectRefused(await other.from('notes').select('body').eq('id', note.id))
    // select('id') returns the rows that were changed, so a refused write shows as none
    expectRefused(await other.from('notes').update({ body: 'stolen' }).eq('id', note.id).select('id'))
    expectRefused(await other.from('notes').delete().eq('id', note.id).select('id'))
  }
  const forged = await b.client.from('notes').insert({ body: 'x', user_id: a.id })
  expect(forged.error?.code).toBe('42501') // not a missing column or a bad value
  expect((await anon.from('notes').insert({ body: 'x', user_id: a.id })).error?.code).toBe('42501') // signed out

  const after = await admin.from('notes').select('body').eq('id', note.id).single()
  expect(after).toMatchObject({ error: null, data: { body: 'mine' } })
})
```

## Supabase: edge functions

- Keep logic in a plain module and test it with `deno test`.
- Test who may call the function against the local stack (`supabase start`, then
  `supabase functions serve`): invoke it signed out, as A, and as B naming A's record.
- A function that uses the secret key bypasses every policy, so its own ownership check is the only
  protection. Test it with two users.
- `verify_jwt = false` in `supabase/config.toml` makes a function callable by anyone. For a webhook,
  test that an unsigned and a wrongly signed request are refused.

## Firebase and Convex

- **Firebase:** run the emulators and `@firebase/rules-unit-testing`
  (`initializeTestEnvironment`, two `authenticatedContext` users and an `unauthenticatedContext`,
  `assertFails` for each refused read and write). The Admin SDK bypasses rules.
- **Convex:** `convex-test` with `convexTest(schema).withIdentity(...)` for two users, calling each
  public query and mutation signed out and as the wrong user.

## Auditing what you can see

The other checklist items apply unchanged to UI and end-to-end tests. The "data boundary" item means
the local stack or emulator. Migration and server-handler items apply only where those files exist.
With no local stack in the repo, none started by a CI workflow and no in-process harness (Convex's
`convex-test`), no rules test can run: that is the critical-path finding for
access control, not a second one. Reading the policies tells craft-security and craft-db whether they
look right; only a test as a second user shows that they hold.
