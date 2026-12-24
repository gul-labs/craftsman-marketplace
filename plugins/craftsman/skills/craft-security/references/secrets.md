# Secrets

A secret is anything that grants access if leaked: keys, tokens, signing keys, connection strings.
**Load them once through a validated config module, keep them off every public surface, and rotate any
that got out.**

> **Scope split.** This file owns exposure: client bundles, source history, logs, error responses,
> rotation (in an audit with `craft-ai`, a model provider key in a browser or mobile build is that skill's
> finding: owner table, findings format). Where values are stored and how they reach the deployment is `craft-infra` → `config.md`.
>
> **While auditing:** don't open `.env` files, and don't copy a secret's value into any file or
> message, not even partly masked. Cite the file, the line and the variable name.

---

## Contents

- [A key leaked: what to do now](#a-key-leaked-what-to-do-now)
- [What may be in the browser](#what-may-be-in-the-browser)
- [Load through one validated module](#load-through-one-validated-module)
- [Keep secrets out of the repo](#keep-secrets-out-of-the-repo)
- [Logs and error responses](#logs-and-error-responses)
- [Storage and rotation](#storage-and-rotation)
- [Quick-reject checklist](#quick-reject-checklist)

---

## A key leaked: what to do now

1. **Replace it at the provider first.** If money or customer data is reachable with it, revoke it at once
   and accept an outage. If the app itself gives the key out (browser code, a public-prefixed variable, a
   log line, a value written in the source), fix that before a new key goes in, or the new one leaks the
   same way; if the fix will take a while, revoke now. Then create a new key, deploy it, confirm the app
   works, and revoke the old one if you have not yet. Deleting the commit, the message or the variable does
   not help: assume it was copied.
2. **Check what it was used for:** the provider's usage log, billing, and new users or keys created
   with it.
3. **Close the path it leaked by** if step 1 did not, and scan the rest of the repo and its history for others.
4. **Clean the history only after rotation,** and only with the owner's yes. Rewriting history breaks
   every clone and does not un-leak anything.

The user does the rotation in the provider's dashboard. Never ask for the new value in chat. Some
legacy keys can't be rotated alone: Supabase's old `service_role` key needs a move to the current key
system first, and Supabase says it will retire the old `anon` and `service_role` keys in early 2027
(verified 2026-12; check the vendor's page).

---

## What may be in the browser

Bundlers copy prefixed variables into the browser bundle where client code uses them: `NEXT_PUBLIC_*`,
`VITE_*`, `EXPO_PUBLIC_*`, `REACT_APP_*`, `PUBLIC_*` (Astro, SvelteKit 2). Two frameworks also expose by
declaration, whatever the name: SvelteKit 3 for a variable marked `public: true` in `src/env.ts`, and
Astro for an `astro:env` field with `context: "client"` (verified 2026-12). Anything there is public, and
stays in old builds after you change it.

- **Expected in the browser, not a finding:** Stripe `pk_…`, Supabase `sb_publishable_…` or legacy
  `anon`, Clerk's publishable key, the Firebase web config, a Sentry DSN, public analytics ids. On
  Supabase and Firebase that is safe only if the access rules are right → `authz.md`.
- **Must not be there (🔴):** Stripe `sk_…` or `rk_…`, Supabase `sb_secret_…` or legacy `service_role`,
  AI provider keys, signing secrets, database URLs.
- **A secret behind a public prefix that no client code reads,** now or in the git history, may not have
  leaked: Next.js fills in only the references it finds. Where a build exists, have a script search its
  client files for the whole value and print only yes or no; different keys can start the same way. If the
  value holds anything but letters, digits, `-`, `_` and `.`, a bundler may escape it: search instead for the
  longest such run of its secret part (in a connection URL the password, never the host). A yes there only
  points at a place: compare the whole value after undoing the file's escapes before calling it leaked, and
  until then report it as `inferred`. No: 🟡, rename it before a client file uses it, with
  no emergency rotation. Yes on the whole value: it has leaked. With no build to search,
  report 🟡 as `inferred` and name that search as the check. Two frameworks also send public values while the
  app runs, so there make the same yes-or-no check on what the running app sends: SvelteKit at
  `/_app/env.js`, Nuxt (`runtimeConfig.public`) in each page (verified 2026-12).
- **Telling Supabase's legacy keys apart:** both are JWTs. Decode the middle part locally and read the
  `role` claim. Record the role, not the key.
- **Judge by what the vendor says the key can do**, not by its name.
- **How to look:** search for the prefixes in source, and for the declarations above, and for
  secret-named variables behind them; follow
  imports from `"use client"` files into modules that read secrets; then search the built bundle if a
  build exists. In Next.js, `import "server-only"` makes a wrong import fail the build.
- **When the browser needs a call that uses a secret,** the call moves to a server route or function
  that holds the key, checks the caller, and limits use.

---

## Load through one validated module

- **One module** (`env.ts`, `config.ts`; Python: a pydantic-settings class) parses the environment
  through a schema at startup and exports typed values. The rest of the code imports from it.
- **Fail at startup when a required secret is missing.** The dangerous case is a missing value that
  turns a check off: `if (secret && !verify(…))`, or a fallback such as `|| "dev-secret"`. A fallback
  signing secret that can reach production is 🔴.
- **Raw reads alone are hygiene.** Scattered `process.env.X` (Python: `os.getenv` outside the settings
  module) with no exposure is one 🟢 finding listing the locations (in an audit with `craft-infra` it is that skill's `no-config-validation`: name it under "Seen outside this domain"). It is 🟡 when a missing value fails
  late on a path that matters. Reads in build or tool config, and platform reads in a single-file
  function, are not findings.
- A changed platform variable takes effect after a restart or redeploy, not live.

---

## Keep secrets out of the repo

- **Check whether real `.env` files are tracked,** by name: `git ls-files | grep -i '\.env'`, and in
  history: `git log --all --oneline --name-only -- '*.env' '*.env.*'`. A tracked `.env.example` with
  placeholders is right.
- **`.gitignore` covers `.env` and its variants** except the example.
- **Docker:** `COPY . .` with no `.dockerignore` bakes a local `.env` into the image. `craft-infra`
  emits that finding, so name it under "Seen outside this domain" (run alone, report it); rotating the
  key is still this skill's work.
- **Scan the repo and its history** with the scanner the project has, keeping secret values out of the
  output: gitleaks with `--redact`; trufflehog with `--no-verification` (by default it tries each key it
  finds against the provider), filtered to file and line before you read it, because it prints the value.
  The host's push protection does not replace this: it checks new pushes only, and can be bypassed. GitHub's
  own secret scanning does read the whole history, on repositories that have it (verified 2026-12). If no
  scanner is installed, search for known key prefixes, list only file and line, and mark the finding
  `inferred`.
- **Any secret found in history is treated as leaked** → the steps above.

---

## Logs and error responses

- **Don't log whole requests, headers, config objects or caught driver errors.** They carry
  `Authorization`, cookies and connection strings.
- **Redact once, in the logger's own config,** for `authorization`, `cookie`, `set-cookie`, `password`,
  `token`, `secret` and `apiKey`. The library setup is `craft-observability` → `logging.md`.
- **Back up key-based redaction by masking credential-shaped values** (`sk-`, `AKIA`, JWT-like strings)
  in free text. Messages and provider errors carry tokens under keys the redactor never checks.
- **Error responses carry a generic message and a correlation id.** Stack traces, queries and driver
  errors stay on the server.
- **No secrets in URLs.** They land in access logs, browser history and referrers.
- **Error trackers** capture request data; turn on their scrubbing → `craft-observability` →
  `sentry.md`.

Emit once: a credential in logs or error responses is a finding here; personal data in logs is
`craft-observability`.

---

## Storage and rotation

- Production values come from a managed store or the platform's settings, not a file on disk.
- **Separate keys per environment and per service**, each with the least access that works, so one leak
  has one consequence.
- **Rotation needs no code change,** and someone can list every key, where it is used and how to
  rotate it. Rotate on exposure and when someone with access leaves.
- **If rotation must apply without a restart,** read the secret from a secret manager through a validated
  loader with a bounded cache time, and test in the deployed runtime that a new value arrives in time.
  Some secret SDKs don't run on edge runtimes.

---

## Quick-reject checklist

Flag with `file:line` and the variable name, never the value:

| Pattern | Fix |
| --- | --- |
| Secret read by client code, by public prefix or import | Move the call to the server; rotate the key |
| Secret hardcoded in source or committed `.env` | Move to the store; rotate; then consider history |
| Fallback value for a signing secret | Remove it; fail at startup |
| Check skipped when its secret is missing | Fail closed |
| Real values in `.env.example` | Placeholders; rotate |
| Request, headers, config or driver error logged whole | Log chosen fields; redact in the logger |
| Stack trace or driver error in a response | Generic message plus correlation id |
| Secret in a URL | Header or body |
| One key shared by all environments | One per environment, least access |
| Raw environment reads scattered in code | One validated module (🟢) |
