# Input & Output

**Validate input where it crosses a trust boundary, encode output for the place it lands, and
parameterize every query.** Injection of every kind (script, SQL, command, path, server-side request)
is untrusted data being read as code.

> **See also:** `authz.md` (who is allowed) · `headers-cors.md` (CSP behind output encoding) ·
> `craft-backend` → `validation.md` (how to wire the boundary schema). Incoming webhook signatures are
> `craft-backend` → `auth.md`: that skill emits a missing check.

---

## Contents

- [Validate at the boundary](#validate-at-the-boundary)
- [Dangerous sinks to search for](#dangerous-sinks-to-search-for)
- [Browser output](#browser-output)
- [Queries](#queries)
- [CSRF](#csrf)
- [File uploads](#file-uploads)
- [Abuse limits](#abuse-limits)
- [Server-side requests to user-supplied URLs](#server-side-requests-to-user-supplied-urls)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Validate at the boundary

- **Parse every body, query, route param, header and webhook payload through a schema on the server**
  (Zod by default in TypeScript, Pydantic in Python), as an allow-list of what is permitted. Client
  validation is a convenience for the user.
- **Bound what is unbounded:** string length, array size, number range, page size, upload size.
- **Validate again when stored or queued user data is used in a new place.**
- **On a hosted backend with no server handler,** validation lives in database constraints (`check`,
  `not null`, column types), in the access rules, or in Convex argument validators. Look there before
  reporting it missing.

---

## Dangerous sinks to search for

Search for the sink, then trace whether user data reaches it. A sink fed only by constants is not a
finding.

| Stack | Search for |
| --- | --- |
| React and the DOM | `dangerouslySetInnerHTML`, `innerHTML`, `insertAdjacentHTML`, `document.write`; Vue `v-html`; Svelte `{@html` |
| Node | `exec(` with a template string, `eval(`, `new Function(`, `fs` paths built from input, `fetch(` on a user URL |
| SQL in JavaScript | `sql.raw`, `sql.unsafe`, `db.raw`, `$queryRawUnsafe`, string-built `where` or `order by` |
| Python | `text(f"…")` or `.execute(f"…")`; `pickle.loads`, `yaml.load` without `SafeLoader`, `eval`/`exec`; `subprocess` with `shell=True`; `render_template_string` or a Jinja template built from input; `\| safe` or autoescape off |
| FastAPI | a route taking a raw `Request` or `dict` body instead of a Pydantic model: FastAPI checks no fields there, so look for validation in the handler or a dependency |

---

## Browser output

- **Encode for the sink, at output time.** React escapes `{value}`; the holes are raw HTML, URLs, and
  JSON written into a `<script>` tag (escape `<`).
- **User HTML goes through DOMPurify** with an allow-list before it is rendered.
- **Check the protocol before a user value becomes `href`, `src` or `formAction`.** Parse with
  `new URL(value, base)` and allow `http`, `https`, `mailto` and `tel`. `javascript:` runs on click. That is
  not enough for a form target, where a stranger's `https` address receives what the user submits: allow
  only exact origins you list. Choose a script's `src` from full URLs you list, never by origin alone,
  because a shared CDN such as jsDelivr or unpkg serves anyone's code.
- **`window.open()` to an untrusted URL needs `noopener`.** Links with `target="_blank"` get it
  automatically in current browsers, so don't flag them.
- **Return chosen fields only.** A whole database row passed to a response, or as a prop to a client
  component, ships password hashes and internal flags to the browser.
- **Keep untrusted values out of script and CSS text** (inline `<script>`, `<style>`, a `style` string).
  HTML escaping does not make them safe for the JavaScript or CSS parser.
- Anything in the DOM or bundle is public → `secrets.md`.
- CSP limits the damage; it does not replace the fix.

---

## Queries

- **Bind values as parameters.** ORMs do it by default; check the raw-SQL escape hatches above. Tagged
  templates such as Prisma's `$queryRaw` and Drizzle's `sql` bind values and are safe.
- **Column names and sort direction can't be bound.** Check them against an allow-list.
- **NoSQL is injectable too.** An object like `{ "$gt": "" }` arriving where a string is expected runs
  as an operator. **Mongoose does not stop this by itself**, even on a `String` field. Validate that
  the value is a string before the query, and set `sanitizeFilter: true` as a second layer (off by
  default). With the raw MongoDB driver, reject keys that start with `$`.
- **MongoDB queries driven by a request** run with `allowDiskUse: false` unless one needs it, so a large
  sort or aggregation fails instead of spilling to disk.

---

## CSRF

A hostile site makes the user's browser send a request that carries the user's login.

- **First ask whether the browser attaches the login by itself.** If the app sends a bearer token from
  JavaScript and accepts no session cookie, classic CSRF does not apply: mark it N-A and say why.
  Supabase and Firebase browser clients work this way by default; a server-rendered setup with cookies
  does not.
- **Cookie sessions need two layers.** Set `SameSite=Lax` or `Strict` explicitly, because browser
  defaults differ, *and* check where each state-changing request came from. SameSite works per site,
  not per origin, so a hostile or compromised sibling subdomain still counts as "same site".
- **Pick one origin check.** Default: accept a write only when `Sec-Fetch-Site` is `same-origin`, and
  when that header is absent compare `Origin` with your own host. If neither header is present on a
  request that carries a session cookie, reject it. Otherwise, use a per-session CSRF token checked on
  every write. Prefer the framework's built-in check. Next.js Server Actions compare `Origin` with the
  host; its route handlers do not.
- **Signed double-submit cookie (stateless alternative).** The server issues a random value plus an
  HMAC over the session id and that value, sets it in a cookie JavaScript can read, and requires the
  same value in a custom header. On each write it checks that the two match *and* that the HMAC is
  valid for this session. A plain random value is not enough: a sibling subdomain can plant a matching
  cookie.
- **Don't change state on GET.** Lax cookies are sent on top-level GET navigations.
- **`SameSite=None` sends the cookie everywhere**, so the origin check or token is the only defense.

**Verdict:** explicit `SameSite`, an origin check or token, and no state-changing GET is a clean result.
With neither check nor token the finding is 🟡, but 🔴 on a sensitive write that a stranger's page can make
the browser send with the login: from any site with `None`, or with `Lax` when a GET makes the change; from
a sibling subdomain strangers can use with `Lax` or `Strict`. The browser sends it when the endpoint accepts
a request that needs no CORS preflight (`GET` or `POST`, no custom header, and a form, `text/plain` or absent
content type), or when the app answers the preflight by allowing that page, with credentials.

---

## File uploads

- **Check the type from the file's bytes** against an allow-list. The `Content-Type` header and the
  extension are the client's claim.
- **Enforce the size limit before the file is buffered,** in the HTTP layer or the bucket settings.
- **Store under a generated name.** A user-supplied filename in a path allows `../` traversal; keep the
  original as metadata only.
- **Serve uploads from another origin** (object storage), or with `Content-Disposition: attachment` and
  `nosniff`.
- **SVG and HTML files can run script.** Serve them only from a cookie-less origin, or sanitize them.
- **Private files need short-lived signed URLs** issued after an ownership check, not a public bucket.

---

## Abuse limits

Login limits are in `authz.md`. Craft-security decides which endpoints need a limit; the in-app
mechanism is `craft-backend`, edge capacity `craft-infra`, model spend `craft-ai`. Emit the gap once.

- **Public forms.** For a contact, waitlist or signup form: rate-limit by IP, add a bot check
  (Turnstile, hCaptcha or a honeypot field) when the limit alone does not stop abuse (with a limit in
  place, a missing bot check is not a finding), fix the recipient on the server, and never copy user input
  into email headers (`From`, `Subject`, `Reply-To`) without rejecting line breaks. Set `Reply-To` only
  from a validated address. A form where the caller chooses both the recipient and the content is a
  spam relay: 🔴. Unescaped user text is content the caller chose, so a signup
  mail that prints a raw `name` to any typed address is 🔴; in a mail to a fixed recipient it is 🟡.
  If a form service handles delivery,
  check its settings instead.
- **Auth mail is not a relay.** A fixed-template sign-in, signup or reset mail to the address being
  authenticated needs no bot check when a per-address or per-IP limit exists; a managed provider's
  default limit counts where the browser calls the provider directly. A route of the app's own that forwards to the provider needs its own sign-in
  limit, because the provider then counts the server's address, unless the provider's rate limit is documented to count a forwarded visitor address and the route forwards it (`authz.md`).
- **Lists and search** have a server-enforced maximum page size (100 is Craftsman's starting default;
  tune it to your data) and a rate limit.
- **Body size** is capped in the framework before any handler runs.
- **GraphQL** has depth and complexity limits.

---

## Server-side requests to user-supplied URLs

Webhook targets, link previews, image proxies and imports let a caller aim your server at its own
internal network (SSRF).

- **Allow-list the URL scheme** (`https`, plus `http` only if the feature needs it). HTTP clients may
  accept others, such as `file:`.
- **Allow-list the hosts** where the feature permits it.
- **Otherwise accept only public addresses.** Resolve the name, normalize the address (including
  IPv4-mapped IPv6), and use a maintained IP library to reject anything that isn't global unicast:
  loopback, private, link-local, carrier-grade NAT, and the cloud metadata address `169.254.169.254`.
  Check every address DNS returns and **connect to the one you checked**, or a second lookup can
  return a different answer.
- **Check again on each redirect**, or turn redirects off. Set a timeout and a response size limit.
- Reading cloud credentials this way is 🔴. On a platform with no internal network or metadata service,
  rate it 🟡 and say why.

---

## Quick-reject checklist

Flag with `file:line` and the fix:

| Pattern | Fix |
| --- | --- |
| Request data used without a server-side schema | Parse at the edge with an allow-list |
| Unsanitized user HTML rendered as HTML | Remove it, or DOMPurify with an allow-list |
| User value in `href`, `src` or `formAction` with no protocol check | `new URL()` plus an allow-list; listed origins only for a form target, listed full URLs only for a script |
| SQL built from strings with input | Bind values; allow-list identifiers |
| User object reaches a Mongo query | Validate to a string; `sanitizeFilter: true`; reject `$` keys |
| Whole row returned or handed to a client component | Select explicit fields |
| Cookie session, state-changing route, no origin check or token | Add one; set `SameSite` explicitly |
| State changed on GET | Move it to POST with the check above |
| Plain random double-submit cookie | Sign it and bind it to the session |
| Upload type trusted from the header or extension | Check the bytes against an allow-list |
| User filename used in a path or key | Generate the name |
| User SVG served from the app's origin | Separate origin, or sanitize |
| Public form with no limit, or a recipient taken from the request | Rate limit, bot check, fixed recipient |
| List endpoint with no maximum page size | Enforce one on the server |
| Server fetches a user URL with no address check | Allow-list hosts, or block non-public addresses and recheck redirects |
