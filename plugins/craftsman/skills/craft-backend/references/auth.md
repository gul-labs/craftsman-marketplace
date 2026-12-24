# Authentication, Request Context and Webhooks

Before anything else, every handler establishes who is calling and for which tenant. One shared helper
does it and throws on failure, so a handler cannot continue without an identity.

> **Scope split.** This file owns how a request is authenticated, how the tenant is resolved, how the
> result reaches the data layer, and how webhooks prove who sent them. What a correct token check
> requires, and who may touch which record, are **`craft-security`** → `authz.md`. Secrets are
> **`craft-security`** → `secrets.md`. The tenant-scoped query helper is **`craft-db`** →
> `access-patterns.md`.

## Contents

- [The shared helper](#the-shared-helper)
- [Making the authorization check unskippable](#making-the-authorization-check-unskippable)
- [Finding the auth mechanism](#finding-the-auth-mechanism)
- [Tenant resolution](#tenant-resolution)
- [Server Actions](#server-actions)
- [Server Action shape](#server-action-shape)
- [Next.js proxy and runtimes](#nextjs-proxy-and-runtimes)
- [Edge functions and database functions](#edge-functions-and-database-functions)
- [Incoming webhooks](#incoming-webhooks)
- [Webhook handler example](#webhook-handler-example)
- [Quick-reject checklist](#quick-reject-checklist)

## The shared helper

```ts
// TypeScript, Web Request API (Next.js route handlers, Hono, edge runtimes)
export type RequestContext = { userId: string; tenantId: string };

export async function getRequestContext(request: Request): Promise<RequestContext> {
  // The scheme is case-insensitive, so startsWith("Bearer ") would refuse valid clients.
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) throw new AuthError(401);
  const claims = await verifyToken(token); // provider SDK or jose; criteria in craft-security authz.md
  if (!claims?.sub) throw new AuthError(401);
  const tenantId = await resolveTenant(claims.sub, claims);
  if (!tenantId) throw new AuthError(403);
  return { userId: claims.sub, tenantId };
}
```

- **Throw, do not return `null`.** A nullable result moves the check to every caller, and one will forget.
  In an audit, report it only where a caller skips the check; where the skipped check lets a user reach
  another's record, it is `craft-security`'s finding when that skill is in the run.
- **A failed verification must become a 401.** `verifyToken` returns `null` or throws `AuthError` for a bad
  or expired token. A library error that escapes becomes a 500.
- **Reject before any business query or write.** The lookup that authenticates the caller (a session row,
  an API key, a membership) is part of authentication and is fine.
- **Keep the context small.** Ids and roles only, not the token or the whole user row.
- **Repeating the call is fine; repeating the logic is not.** `const user = await requireUser()` at the top
  of every handler is the intended shape. Several hand-written versions of token parsing are the defect.
- **Public routes say so.** Health checks, OAuth callbacks and webhooks carry a comment or sit in a public
  route group, so a missing check stands out from an intended one.

Use the framework's own layer where it exists: a NestJS guard, a Fastify `preHandler`, Express or Hono
middleware, a FastAPI `Depends(current_user)`. Next.js is the exception, below.

## Making the authorization check unskippable

Knowing who is calling does not say what they may touch. The rules belong to `craft-security`. The handler
structure belongs here: a developer who forgets the check should get an error or an empty result, not
someone else's data. Any of these is a sound structure:

- data functions that require the context as an argument: `getInvoice(ctx, id)`, never `getInvoice(id)`;
- a server-only data access layer that resolves the session itself and checks ownership;
- a database client that carries the user's identity, so row-level security applies;
- a policy call the framework enforces (a guard, a dependency) on every route of a group.

**How to detect a weak structure:** open the handlers that take an id from the client. If the id goes
straight into a query with no principal beside it, and nothing underneath adds one, the check depends on
memory. A record that another user or team can read or change today is `craft-security`'s finding alone when
that skill is in the run: name each such route, with file and line, first under "Seen outside this domain" and
write no finding for it. With no security audit in the run, report it (a gap inside a database policy, grant, view or SQL function is `craft-db`'s when that skill is in the run). Write one finding for the structure (🟡, class
`authz-check-skippable`) only for a gap nobody can reach today, such as a helper that skips the check but has
no exposed caller. Where the gap is a database query with no tenant filter that row-level security or a scoped caller still
stops, or that nothing calls yet, wherever the query sits (a query function, a service, inline in the route), and `craft-db` is in the
run, it belongs in `craft-db`'s one structural finding: name it there and write none here. A query whose
only protection is a permission check in Next.js middleware or Proxy is not in that finding: it is
`craft-security`'s `authz-check-skippable`, and this skill's when no security audit is in the run.

## Finding the auth mechanism

Search for the existing call before adding one.

| Mechanism | Where to look |
| --- | --- |
| Clerk | `await auth()` from `@clerk/nextjs/server` |
| Auth.js / NextAuth | v5: `auth()` from the project's own config file. v4: `getServerSession(authOptions)` |
| Better Auth | `auth.api.getSession({ headers })` |
| Supabase on a server | `auth.getClaims()` verifies identity. `auth.getUser()` fetches the current record from the Auth server. `auth.getSession()` reads the cookie without verifying it, so an identity decision based on it alone in server code is a finding |
| Session cookie | A session library with a store, or a sealed cookie. Cookie flags are `craft-security` → `authz.md` |
| Bearer JWT | `jose` or the provider SDK. Decoding (`.split(".")`, `decodeJwt`) is not verification |
| API key | A header, looked up by its hash inside the shared helper, resolving to the same context type |

Prefer the provider's helper over hand-written parsing.

## Tenant resolution

In order of preference: an organization claim the provider sets on the server (Clerk `orgId`); the user's
active membership (a revoked or pending row never counts); a slug from the subdomain or path, accepted only
after an active-membership check. A user with several memberships needs an explicit active workspace from the
verified session or that checked slug, never whichever row comes first. An id from the body, the query or a
custom header is a request, not proof. With no valid tenant, answer 403 instead of
continuing with an empty scope: a query filtered by `undefined` may return every tenant's rows.

## Server Actions

In the Next.js App Router every exported function in a `"use server"` file, and every inline function marked
`"use server"`, is a public endpoint that anyone can POST to with any arguments. (A production build gives
no id to an export that nothing imports, so that one cannot be called until something imports it: check it
like the rest.) A check on the page does not cover it, and one in
`proxy.ts` covers it only while the matcher happens to include the path it is posted to, so the function
still needs its own check. List them all (search for `use server`), not only `route.ts` files.

Server functions in TanStack Start and form actions in Remix or SvelteKit are public in the same way.

## Server Action shape

Each action, or the server-only data function it calls, does four things:

```ts
// Next.js App Router Server Action, Zod 4
"use server";
import { unstable_rethrow } from "next/navigation";
export async function renameProject(input: unknown) {
  try {
    const ctx = await requireContext();                      // 1. who: read the session inside the action
    const { id, name } = parseInput(RenameProject, input);   // 2. parse the arguments
    const { rows } = await db.query(                         // 3. ownership is part of the write
      `UPDATE projects SET name = $1 WHERE id = $2 AND tenant_id = $3 RETURNING id, name`,
      [name, id, ctx.tenantId],
    );
    if (rows.length === 0) throw new AppError(ErrorCode.NOT_FOUND, "Project not found", 404);
    return { ok: true as const, project: rows[0] };          // 4. only the fields the UI needs
  } catch (err) {
    unstable_rethrow(err); // a redirect() or notFound() thrown inside the try, by requireContext for one
    return { ok: false as const, error: handleError(err).body.error }; // error-contract.md
  }
}
```

Call `redirect()` after the `try`, because it works by throwing.

## Next.js proxy and runtimes

- **Use `proxy.ts` / `middleware.ts` for redirects, not as the only check.** A matcher edit or a moved
  action silently removes its coverage, and a 2025 vulnerability let requests skip it (CVE-2025-29927).
  Verify again in each route handler, action or data function. A data access layer that calls a cached
  session helper is a good place.
- **Runtime** (verified 2026-12). Next.js 16 renamed `middleware` to `proxy`, which runs on Node.js. In 15
  and earlier, `middleware` runs on the Edge runtime by default; the Node.js option is stable from 15.5.
- **On Edge and Cloudflare Workers** only part of the Node.js API exists. Prefer `jose` for tokens and check
  each library.

## Edge functions and database functions

For an app on a hosted backend these are the handlers.

- **Supabase edge functions** (`supabase/functions/*`). The platform's `verify_jwt` check is on unless
  `verify_jwt = false` is set for that function in `supabase/config.toml`. With it off, the code must check
  something itself (a user token, a secret key for scheduled calls, a provider signature), unless the
  function is meant to be public and exposes or changes nothing private. Left on, it does
  not prove a signed-in user: a request carrying only the project's publishable key passes it too
  (Supabase's docs, 2026-12), so the function still has to check its caller itself: a user and what
  they own for user data, a secret or a signature for a scheduled job or a webhook.
- **Which client.** A client created with the caller's `Authorization` header obeys row-level security. A
  service-role or secret-key client bypasses it, so each query made with it needs its own ownership check.
- **Postgres functions called through `rpc()`.** By default any role, including `anon`, can execute a
  function in an exposed schema. Check for `revoke execute … from public, anon`, and for `security definer`
  functions that do not check `auth.uid()` or do not fix `search_path`. Their SQL belongs to `craft-db`; a
  function through which another user's records can be read or changed today is `craft-security`'s finding
  when that skill is in the run, like any other reachable leak.
- **Firebase callable functions.** `request.auth` is filled in, but it is empty for a signed-out caller, and
  the code has to refuse that itself.
- **Convex.** Every `query`, `mutation` and `action` is public. Check that each one calls
  `ctx.auth.getUserIdentity()` (or a shared helper that does) and declares `args` validators. Scheduled and
  internal work uses `internalMutation` and its siblings.

## Incoming webhooks

A webhook route has no user session, but it is not public: anyone who finds the URL can post "payment
succeeded" to it. The provider's signature is the authentication.

1. **Verify the signature before writing or acting on anything,** with the provider's SDK and by its
   documented method. Most sign the raw body: verify that before parsing, because parsing and re-serializing
   changes the bytes, verification then fails, and people "fix" that by removing it. Twilio signs the exact
   URL plus the parsed form fields (for JSON, a hash of the raw body), so parsing a form first is right there.
   Raw body: `await request.text()` on the Web Request API; on Express, `express.raw({ type:
   "application/json" })` on this route, registered before `express.json()`; on FastAPI,
   `await request.body()`.
2. **Refuse old timestamps.** Stripe's SDK allows five minutes by default, and a tolerance of `0` turns the
   check off. If the scheme has no signed timestamp (GitHub), de-duplicate on
   something inside the signed body: a delivery id in an unsigned header can be changed by whoever replays it.
3. **Record the event id under a unique constraint, so a second delivery does nothing.** Record it together
   with the work: either in the same transaction as the effect, or by storing the whole event for a worker.
   An id committed before the work is done, with nothing stored for a worker to retry, loses the event
   for good if the work then fails.
4. **Do not rely on order.** Fetch the object's current state from the provider, or refuse to move a record
   backwards.
5. **Answer 2xx quickly, and only after the event is stored.** Return non-2xx if storing fails, and
   know what the provider does then. Stripe retries for up to three days. GitHub never redelivers by itself:
   run a scheduled script that redelivers failed ones through its API, or do it by hand in the webhook settings.

Signatures may be HMAC or public-key (Discord uses Ed25519). A hand-written check needs a constant-time
comparison. Some providers offer only a shared secret or an IP list: accept the strongest one available and
note it.

## Webhook handler example

```ts
// Next.js route handler, stripe-node 23, Postgres. On Deno and edge runtimes use constructEventAsync.
export async function POST(request: Request) {
  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, request.headers.get("stripe-signature") ?? "", webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  // Store first, answer, and let a worker process rows that have no processed_at.
  await db.query(
    `INSERT INTO webhook_events (provider, event_id, type, payload)
     VALUES ('stripe', $1, $2, $3) ON CONFLICT (provider, event_id) DO NOTHING`,
    [event.id, event.type, raw],
  );
  return new Response(null, { status: 200 });
}
```

The worker locks a row, applies the effect and sets `processed_at` in one transaction. With no worker and
only a small database effect, do the insert and the effect in one transaction in the handler. Add
`RETURNING event_id` to the insert there, and skip the effect when no row comes back. Without `RETURNING` no
insert returns a row, and every effect is skipped.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Handler or action with no auth call and no "public" marker | Add the shared helper, or mark it public |
| Auth helper returns `null` and a caller does not check it | Throw 401 |
| `userId`, `tenantId` or role read from the request | Take it from the verified session |
| Data function takes only an id | Require the context argument |
| Auth only in `proxy.ts`, `middleware.ts` or the page | Check again in the handler, action or data function |
| `getSession()` trusted on a Supabase server | `getClaims()` |
| Several token-parsing implementations | One helper |
| A function not meant to be public whose code checks no user token, secret or signature, with `verify_jwt` off or on (on, the publishable key still passes) | Verify a user token, a secret or a signature |
| Webhook not verified, acted on before verification, or raw-body signature checked on a re-serialized body | Verify with the SDK, by the provider's method |
| Webhook event id not stored, or stored apart from the work | One transaction, or store the event for a worker (stored apart in one database: `craft-db`'s `non-atomic-write`) |
