# Headers & CORS

Headers don't fix application bugs. They limit the damage when one slips through. CORS never grants
access: it only lets origins you trust read responses in a browser.

> **See also:** `input-output.md` (fix output encoding first; CSP is the second line) · `authz.md`
> (CORS is not authorization). Which style, font and image hosts a UI needs is `craft-ux`'s input to
> the policy. Middleware placement in the app is `craft-backend`.

---

## Contents

- [Check what is really sent](#check-what-is-really-sent)
- [Content-Security-Policy](#content-security-policy)
- [Strict-dynamic and report-only rollout](#strict-dynamic-and-report-only-rollout)
- [HSTS](#hsts)
- [The supporting headers](#the-supporting-headers)
- [CORS: deny by default](#cors-deny-by-default)
- [Quick-reject checklist](#quick-reject-checklist)

---

## Check what is really sent

- **Find every layer that can set headers:** the framework config (`next.config`), middleware or Proxy,
  Helmet, the host's config (`vercel.json`, `netlify.toml`, `_headers`), nginx, Caddy, a CDN. Pick one
  owner; two layers setting the same header is how a permissive value wins.
- **With a deployed URL**, send a HEAD request to a page, an API route and an error page, and read the
  response headers. The live response wins over the config. For CORS, send a request with an `Origin`
  header, once allowed and once not. An external scanner such as MDN's HTTP Observatory is a useful
  second look.
- **Without one**, read the config layers. If none sets the header, report it as
  `unverified-from-repo`, because the host or CDN may add it.
- **Set headers globally**, covering errors, redirects and static files. Per-route headers drift.

---

## Content-Security-Policy

- **`script-src` without a real `'unsafe-inline'`.** Use a per-response nonce or a hash for inline
  scripts. `'unsafe-inline'` next to a nonce or hash is a harmless fallback that current browsers
  ignore; don't flag it. `'unsafe-eval'` is a development need (React uses it there), not a production
  one.
- **A nonce is random** (cryptographic generator), new for every response, and never reused from a
  cache.
- **A nonce requires rendering each page per request.** In Next.js that turns off static rendering and
  CDN caching for those pages (verified 2026-12). On a static site use hashes, or move inline scripts
  into files and use `script-src 'self'`, with headers set in the host's config. Don't make a static
  site dynamic to satisfy this check.
- **Starting policy:** `default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'`, then widen per directive. A shared CDN's origin in `script-src` allows every
  package it serves, so keep the file on your own origin, or list its hash and put the same hash in the
  script tag's `integrity`, with `crossorigin`; the hash in the policy alone leaves the script blocked. Keep
  `connect-src` to the exact API, analytics and websocket origins, because it limits where an injected
  script can send data. Many UI libraries need `'unsafe-inline'` in `style-src`; that is acceptable.
- Prefer the response header. A meta tag can't express `frame-ancestors`.
- **Severity.** A missing CSP is 🟡 on an app with logins, because it is a second line of defense. On a
  static site with no login it is 🟢.

---

## Strict-dynamic and report-only rollout

- **`strict-dynamic`** lets a trusted loader vouch for the scripts it loads. Browsers that support it
  ignore host allow-lists and `'self'` in `script-src`, so every entry script needs the nonce or hash.
- **Roll out with `Content-Security-Policy-Report-Only` and a report destination first** (`report-to`
  with a `Reporting-Endpoints` header, plus `report-uri` as a fallback). A policy that is too strict
  breaks the app silently, and without reports nobody sees what enforcing would break.

---

## HSTS

- `max-age=31536000; includeSubDomains`. Confirm that no subdomain needs plain HTTP first, because
  browsers remember it. Many hosts set HSTS themselves, so check the live response.
- `preload` is hard to undo. Add it only when every subdomain is proven and the owner wants it for
  good.

---

## The supporting headers

- **`X-Content-Type-Options: nosniff`**, with correct `Content-Type` values.
- **Clickjacking:** CSP `frame-ancestors`. `X-Frame-Options` alone is acceptable but older; a site with
  `frame-ancestors` and no `X-Frame-Options` is fine.
- **`Referrer-Policy: strict-origin-when-cross-origin`**, or `no-referrer` where URLs carry ids.
- **`Permissions-Policy`** turning off camera, microphone and geolocation if unused. 🟢. A missing header is a
  finding only where the app uses a feature it limits.
- Skip `X-XSS-Protection`; browsers ignore it.

---

## CORS: deny by default

- **Compare the request's `Origin` with a fixed list, by full string,** and return that origin only on a
  match, with `Vary: Origin`. `startsWith`, `includes` and loose patterns accept
  `yourapp.com.evil.com`.
- **The real hole is echoing back any `Origin`, or allowing the literal `null`, together with
  `Access-Control-Allow-Credentials: true`.** When the session cookie travels cross-site, any website
  can then read a signed-in user's data: 🔴. Anyone can create a page whose origin is `null`. If the
  app uses only bearer tokens from JavaScript, or its cookies are `SameSite=Lax` or `Strict`, the exposure is
  smaller: rate it 🟡 and say why. Those cookies still travel from a sibling subdomain, so it stays 🔴 where
  strangers can run a page on one.
- **`*` with credentials is a bug, not a leak.** Browsers reject the pair, so cross-origin sign-in
  breaks: 🟡. It is 🟢 when nothing cross-origin uses the API.
- **`*` on public, login-free data is correct** (a public API, fonts, images). Flag it on anything else.
- **Preflight** answers only for allowed origins, and names the real methods and headers. With
  credentials, `*` in those lists is taken literally. By the Fetch standard `*` does not cover
  `Authorization` in `Allow-Headers` (Chrome 159 still lets it through, with a deprecation warning), so name
  it when clients send it. Name in `Access-Control-Expose-Headers` each response
  header the client code must read.
- On a hosted backend, CORS on the vendor's own API is the vendor's setting: N-A. Check the project's
  own functions.
- CORS protects nothing from non-browser clients and does not stop CSRF (`input-output.md`).

---

## Quick-reject checklist

Flag with `file:line` or the live header, and the fix:

| Pattern | Fix |
| --- | --- |
| Any `Origin` echoed back with credentials | Fixed allow-list, full-string match, `Vary: Origin` |
| `null` accepted as an allowed origin with credentials | Remove it |
| `*` together with `Allow-Credentials: true` | Name the origin; the browser rejects this pair |
| Origin matched with `includes`, `startsWith` or a loose pattern | Full-string equality |
| `script-src` has `'unsafe-inline'` with no nonce or hash, or `'unsafe-eval'` in production | Nonce on dynamic pages; hash or files on static ones |
| `connect-src` is `*` on an app with a CSP | List the exact origins |
| No clickjacking protection on an app with logins | `frame-ancestors 'none'` or an allow-list |
| No HSTS in the live response | `max-age=31536000; includeSubDomains` |
| `nosniff` missing | Add it |
| Same header set in two layers with different values | One owner |
| CORS used as access control | Authorize on the server |
