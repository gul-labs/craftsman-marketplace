---
name: craft-security
description: >-
  Defensive security for web apps: who can see or change whose data, login flows, secrets, input
  validation, dependencies, and personal-data requests. Use when work touches security: "is this
  secure", "harden this", "review for vulnerabilities", "can one customer see another's data", "are
  my Supabase RLS policies safe", "I leaked an API key", "handle secrets properly", "is this npm
  package compromised", or "a user asked us to delete (or export) their data". Covers per-resource
  authorization (IDOR, tenant scoping, row-level security, Firebase rules), login review and abuse
  limits, injection, XSS, CSRF, SSRF, file uploads, security headers, CORS, framework and dependency
  advisories, CI workflow trust, and deletion, export and retention of personal data. Hands off:
  wiring a login into a route to craft-backend, what a law requires to craft-compliance, a
  whole-project review to craft-audit, already recorded findings to craft-fix.
---

# Security Craft

Defensive hardening of a web app. **Audit the project's own design:** find where each
control lives in this stack, check that it works, and close the gap with the smallest change that fits
the code already there. Don't demand a rewrite or a second library.

## Rules that hold throughout

- **Don't open `.env` files or copy a secret's value** into any file or message. Cite the file, line
  and variable name.
- **Don't test against production data.** Exercise access rules, deletion and login on a local or test
  project. With none, read the code and mark it `inferred`.
- **Ask the user before** rotating or revoking a key, deleting or anonymizing data, running a migration
  on a real database, rewriting git history, or changing login or dashboard settings. Reading,
  searching and running the project's own checks need none.
- **Dashboard-only settings** never get a finding each: craft-audit `workspace.md` puts them in one
  `unconfirmed-dashboard-settings` finding, or in the reply when the repo's docs state them as set.

## Discover first

- **Which path reaches the data?** Server handlers, or the browser directly (`supabase-js`, Firebase,
  Convex)? This decides where authorization lives.
- **Who runs login?** A managed provider or the app's own code.
- **What is installed?** The exact framework version in the lockfile, the validation library, the
  scanner in CI. **Who sets headers?** Framework config, middleware or Proxy, the host, a CDN.
- **What personal data is stored,** and which vendors get it?

Look at `package.json` or `pyproject.toml`, the lockfile, route and action files,
`supabase/`, `firebase.json`, `convex/`, `.github/workflows/`, and the module that loads configuration.

**Hosted backends.** On Supabase the rules live in `supabase/migrations/`, the server code in
`supabase/functions/`. Authorization, secrets, dependencies, login settings and data rights all apply.
Input validation moves to database constraints and access rules. CSRF is usually N-A (bearer token), and
CORS on the vendor's own API is N-A.

## The standard

1. **Authorization is checked at the resource, on every request.** Being signed in is not permission.
   Where the browser talks to the database, the grants and access rules are that check.
2. **Input is parsed on the server, output is encoded for its sink, queries are parameterized.** Prices,
   plans and roles never come from the client.
3. **Secrets load through one validated module** and never reach the browser, the repo, logs or errors.
   Any that did are rotated.
4. **CORS is closed by default and CSP is explicit.**
5. **Dependencies are locked and scanned in CI; critical and high block merge.** Ranges in the manifest are fine
   once the lockfile pins them. The framework is on a patched release.
6. **Every store of personal data has a decided outcome** on deletion, and an end date. Orders, invoices
   and audit records are anonymized or detached, not deleted.

## Workflow

Discover, then propose the gaps worst first, then implement in the repo's existing patterns, then prove
it: show the denied request, the header in the response, the scan result. A control nobody has seen
refuse something is not done.

## Scope boundaries

- **craft-db:** craft-security owns "can user A read or change user B's data", including whether
  row-level security is on and what it allows; craft-db owns schema and migration quality, including a
  cascade that deletes orders or audit records.
- **craft-infra:** CI workflow trust is emitted here when this skill is in the run. A missing
  `.dockerignore`, env files baked into an image and environment scoping are craft-infra's.
- **craft-backend:** owns wiring authentication into the request and verifying incoming webhook
  signatures, and emits those. This skill reviews the login flow and emits authorization.
- **Rate limits, emit once:** login and public forms here; in-app middleware
  `craft-backend`; edge capacity `craft-infra`; a route that calls a model `craft-ai`.
- **Personal data, emit once:** in logs, error trackers or replay → `craft-observability`; in prompts and
  AI traces → `craft-ai`; in analytics and other third parties → here.
- **craft-compliance:** the legal-exposure reading of the same gap belongs there; emit once. This skill
  reports the technical defect and names no law.
- **Whole project** → `craft-audit`. **Recorded findings** ("fix SEC-003") → `craft-fix`.

## Reference index

Read only the files your applicable checklist items or the current task point to.

- `references/authz.md` — read for access to data, Supabase RLS, Firebase and Convex rules, IDOR, roles,
  login review, login abuse limits, token verification
- `references/input-output.md` — read for validation, injection and XSS sinks, CSRF, uploads, public
  forms, server-side requests to user URLs
- `references/secrets.md` — read for a leaked key, client-exposed variables, config loading, repo and
  log exposure, rotation
- `references/headers-cors.md` — read for CSP, HSTS, clickjacking, CORS
- `references/supply-chain.md` — read for lockfiles, framework advisories, scanning, install scripts, a
  compromised package, CI workflow trust, licenses
- `references/data-rights.md` — read for a deletion or export request, the personal-data map,
  retention, breach readiness

## Severity in this domain

- 🔴 **An outsider or another customer can reach data, money, accounts or code execution:** private table
  with no row-level security, IDOR, a server secret in the browser or repo, price or role trusted from
  the client, injection, a framework with a known remote exploit, pull-request code run with secrets.
- 🟡 **A layer is missing but something else still holds, or the team is exposed:** no login throttling,
  no origin check behind `SameSite` cookies, no CSP on an app with logins, no scanner, incomplete
  deletion (🔴 when the user is told it succeeded, see workspace.md), no retention limit.
- 🟢 **Hygiene:** scattered environment reads, missing `Permissions-Policy` for a feature in use,
  no CSP on a static site with no login.

## Audit checklist (for craft-audit)

`craft-audit` turns this list into the `plan.md` todo list. Tailor it to what discovery found. Skip an
item that can't apply or can't run with a one-line reason in `plan.md`, or with no plan, in your
reply under "Skipped checks". Emit findings using craft-audit `workspace.md` → "Canonical
findings.md emission format" (authority). Heading grammar:

`## <scopeLabel>-SEC-<NNN> · severity <🔴|🟡|🟢> · status <open|fixed|wontfix (reason)|regressed|fixed (merged into <ID>)>`

Required fields under each heading, in order, with these exact labels:
`**What breaks (plain language):**` · `**Technical:**` · `**Fix:**` · `**Fingerprint:**` ·
`**Last-checked:**` (then optional `**Confidence:**` — `verified | inferred | unverified-from-repo`,
absent means `verified` — then optional `**Deployment-state:**` when the fix only counts once it is
live, then optional `**Fix-attempt:**`, written by whoever implements the fix (craft-fix or a person), never by an audit).
Assign sequential NNN per (scope, domain); rate with the anchors above.
Not accepted: `###` headings; `## ID · 🔴 · open` shorthand; severity or status as body bullets.

A finding needs a consequence for a user or the owner at the project's stage, shown in the repo; a
departure from this skill's preferred setup alone is not one. The slug by an item is its fingerprint
`class`. One finding per defect: the same defect in many places lists the first five locations, then
a count. Different defects in one file are separate findings. A serious problem in another domain
goes in your reply, never `findings.md`, under "Seen outside this domain": file, line, consequence.

Reading rule: open a reference only for an item that applies. Read its opening (down to the Contents list), the sections the item names, its Quick-reject checklist if it has one, and any other section whose heading names something this project has; list the headings with `grep -n '^##' <file>`. A pointer with no § means the whole file. Samples and walkthroughs elsewhere are for building and fixing.

- [ ] **Access to data, server side.** For each route handler, `"use server"` function, job and script,
      trace it to the query and any view, SQL function or RLS policy it relies on: scoped to the user or tenant it acts for? Flag ids, writable fields, prices,
      plans or roles taken from the body or headers (from a model: `craft-ai`'s), and permission checks made only in
      middleware or Proxy (login there: `missing-authn`) (`missing-authz`, `authz-check-skippable`, `client-trusted-value`). N-A if no
      server code touches data → `references/authz.md § Find where authorization lives, § Enforce at the resource, every request, § IDOR and tenant scoping, § Roles and the source of truth`
- [ ] **Access to data, browser to database.** If the browser holds a Supabase, Firebase or Convex key (sign-in
      counts), grants and rules are the authorization. Supabase: in `supabase/migrations/` find tables with
      RLS off (`no-row-level-security`), `using (true)` policies, user-writable `role` or `plan`
      columns, unsafe views and functions, and public buckets (`missing-authz`). State no migration shows
      falls under the dashboard rule → `references/authz.md § When the browser talks straight to the database, § Supabase, § Firebase, § Convex` (vendor in use)
- [ ] **Token verification.** Flag decode-only calls whose result is trusted, and self-written
      verification without a pinned algorithm, `exp`, `iss` and `aud` (`unverified-token`). If a
      provider's SDK verifies, confirm its call runs on every protected path and don't flag its
      internals → `references/authz.md § Token verification`
- [ ] **Login flow.** Password storage, cookie flags, reset, invite and magic links, account enumeration,
      second factor for admins (`weak-login-flow`). Managed login: its settings fall under the dashboard
      rule. N-A with no accounts → `references/authz.md § Reviewing the login flow`
- [ ] **Login abuse limits** per IP and per typed identifier on login, reset, codes and token endpoints
      (`missing-rate-limit`; one that cannot work is none). A route forwarding login or reset to a provider needs one of its own, by client
      address or account (exception: `authz.md`). Unread provider limits: dashboard rule
      → `references/authz.md § Login abuse limits`
- [ ] **Localized apps only:** protected-route matchers match under every supported locale
      (`missing-authn`) → `references/authz.md § Enforce at the resource, every request`
- [ ] **Validation and injection.** Request data parsed by a server-side schema; search for the raw SQL,
      shell, deserialization and template sinks listed for the stack (`missing-input-validation`,
      `injection`) → `references/input-output.md § Validate at the boundary, § Dangerous sinks to search for, § Queries`
- [ ] **Browser output.** Raw HTML sinks, user values in `href` or `src` (`unsafe-output-rendering`),
      whole rows sent to the client (`data-overexposure`) → `references/input-output.md § Browser output`
- [ ] **CSRF.** If the browser attaches the login by itself (cookies, HTTP basic), writes check request
      origin or a session-bound token on top of an explicit `SameSite`, and no GET changes state
      (`missing-csrf-check`). Bearer token set by JavaScript: N-A, say so → `references/input-output.md § CSRF`
- [ ] **Uploads and server-side fetches.** Type checked from bytes, size limit, generated names, private
      files private (`unrestricted-upload`): no type or size limit is 🟡, 🔴 when the file is served
      from the app's origin or can execute. Fetches of user-supplied URLs reject internal addresses
      (`server-side-request-forgery`): 🔴 when cloud metadata or an internal network is reachable, else
      🟡. N-A with neither feature → `references/input-output.md § File uploads, § Server-side requests to user-supplied URLs`
- [ ] **Public forms** that send email or write data without login: rate limit (`missing-rate-limit`),
      fixed recipient, no user text in email headers; a missing bot check is a finding only where no limit exists. Fixed-template sign-in, signup or reset
      mail to the address being authenticated needs no bot check and is no relay when a per-address or
      per-IP limit exists (when the provider's default counts: `authz.md`, login limits). 🔴 `open-mail-relay` needs caller-controlled
      content to a caller-chosen recipient; unescaped user text mailed to a fixed address is 🟡
      (`email-content-injection`) → `references/input-output.md § Abuse limits`
- [ ] **Secrets.** Server secrets behind a public prefix or imported by client code (`secret-in-client`),
      tracked in git (`secret-in-repo`), in logs (`secret-in-logs`), or with a hardcoded fallback
      (`secret-fallback`); error stacks sent to clients are 🟡 (`error-details-exposed`). Publishable and
      `anon` keys are expected in the browser. Raw `process.env.X` reads (Python: `os.getenv` outside the
      settings module) are 🟢, 🟡 when a missing value fails late on a path that matters
      (`scattered-config-reads`). Reads in build or tool config, and platform reads in a single-file
      function, are not findings → `references/secrets.md § What may be in the browser, § Load through one validated module, § Keep secrets out of the repo, § Logs and error responses`
- [ ] **Headers and CORS.** Read live responses if there is a deployed URL; otherwise read every config
      layer and mark a gap `unverified-from-repo`. CSP, HSTS, `nosniff`, clickjacking protection
      (`missing-security-headers`). Flag any origin echoed back or `null` allowed with credentials, and
      `*` on data that isn't public; `*` with credentials is 🟢 when nothing cross-origin uses the API
      (`permissive-cors`) → `references/headers-cors.md § Check what is really sent, § Content-Security-Policy, § HSTS, § The supporting headers, § CORS: deny by default, § Strict-dynamic and report-only rollout`
- [ ] **Framework advisories.** Take the installed framework and React versions from the lockfile and
      compare them with the vendor's advisory page, opened today; also check the major is still
      supported (`vulnerable-framework`). No lockfile or an open range, page opened: judge by the range and mark
      `inferred`. An advisory check that could not run (this page, the scanner) is a skipped
      check, not a finding: record the command or page in `plan.md`, or the reply →
      `references/supply-chain.md § Framework security advisories`
- [ ] **Dependencies.** Lockfile committed, CI installs from it, a scanner can fail the build, new
      releases wait before install (`no-lockfile`, `no-dependency-scan`, `no-release-delay`; a missing
      release delay, or a function with no lockfile, is 🟢). A `^` or `~` range with a lockfile is not a
      finding → `references/supply-chain.md § Lock and install, § Scan in CI, § Triage, § New releases and install scripts, § A package you use was compromised`
- [ ] **CI workflow trust.** `pull_request_target` running pull-request code (`untrusted-code-with-secrets`),
      third-party actions (`actions/*` is exempt) not pinned to a commit SHA (`unpinned-ci-action`: a tag is 🟡 in a
      job that holds secrets or deploys, else 🟢), broad `permissions` (`broad-ci-permissions`), deploy tokens
      OIDC could replace (`long-lived-deploy-token`) →
      `references/supply-chain.md § The CI pipeline`
- [ ] **Licenses.** List them if dependencies are installed, otherwise read the `license` fields in
      `package-lock.json`, otherwise record as skipped. Flag AGPL in server code and GPL in anything
      shipped to users, with no plan (`license-conflict`) → `references/supply-chain.md § License risk`
- [ ] **Deletion.** A path exists and gives every related table an outcome (deleted, anonymized, or kept
      with a reason), and covers files and vendors. Flag leftovers (`no-deletion-path`,
      `incomplete-deletion`). A cascade into orders, invoices or
      audit logs is craft-db's finding: name it under "Seen outside this domain" (run alone, report it) →
      `references/data-rights.md § Map the personal data, § Deletion path, § Third parties need their own deletion, § When a request has just arrived, § Backups`
- [ ] **Export and retention.** An export path covers the same tables (`no-data-export` only where the
      product has EU or UK users, falls under a US state privacy law, or promises an export); each store of personal data has an
      expiry something enforces (`no-data-export`, `no-retention-limit`) → `references/data-rights.md § Export path, § Retention: decide when data expires, § When a request has just arrived`
- [ ] **Personal-data map.** List the tables and columns, and the vendors that receive them, in your
      reply; a missing document is not a finding. Flag identities or hashed emails sent to analytics
      (`sensitive-data-to-third-party`) → `references/data-rights.md § Map the personal data`
- [ ] **Breach readiness.** Sign-ins, admin actions and exports are recorded, keys can be listed and
      rotated, a security contact exists. One finding lists every gap (`no-breach-readiness`): N-A until
      real people's data is held (a waitlist counts), then 🟡 →
      `references/data-rights.md § If data leaks, could you say whose?`
- [ ] **Claims against code.** Compare the privacy policy (tracking options, vendor list) with the SDK
      init code, and the deletion success message with what the handler does. Leftover rows belong in the
      deletion finding. A false claim is craft-compliance's: name it under "Seen outside this
      domain". With no compliance run, write a false deletion message here and read
      `craft-compliance` → `references/claim-verification.md § The high-yield checks, § Classify the claim before you try to verify it`
