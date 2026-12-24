# Config, Email DNS and Billing Guardrails

Every environment variable is a contract with the deployment. Check all of them against one schema
before the release can take traffic, so a missing value stops the release instead of surfacing as a
500 for a user.

Secret values, rotation and leaks belong to `craft-security` → `secrets.md`; CI secret injection is
in `ci-cd.md`.

## Contents

- [One validated schema](#one-validated-schema)
- [Sample: a validated env module](#sample-a-validated-env-module)
- [Serverless and Workers](#serverless-and-workers)
- [Tiers and the client boundary](#tiers-and-the-client-boundary)
- [Email deliverability](#email-deliverability)
- [Billing alerts and spend caps](#billing-alerts-and-spend-caps)
- [Quick-reject checklist](#quick-reject-checklist)

## One validated schema

Find the existing one first (`env.ts`, `config.ts`, `@t3-oss/env-*`, `envalid`, Pydantic Settings)
and extend it. One module reads the raw environment, validates it and exports a typed object; the
rest of the app imports that. Use the repo's schema library (Zod by default for TypeScript, Pydantic
Settings for Python).

What defeats it: `?? ""` or `|| ""` on a required value, `!` on a raw read, a required variable
marked optional, a default that is a real service URL or credential, and reads scattered outside the
module. Optional features may be `optional()` with the degraded behavior noted. Build config,
instrumentation bootstrap and test setup may read the environment directly; name those files in the
lint allowlist (`n/no-process-env`) rather than exempting a folder.

## Sample: a validated env module

```ts
// src/env.ts — Node, Zod 4
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url(),
  AUTH_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000), // without the range, PORT="" becomes 0: a random port
});

// The entry point hands in the runtime's environment object once; tests hand in a known one.
export function loadEnv(source: object) { // the Node environment object, or a Workers `Env`
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new Error("Invalid configuration:\n" + z.prettifyError(parsed.error));
  }
  return Object.freeze(parsed.data);
}
```

## Serverless and Workers

There is no boot step to stop, so a runtime check alone fires on the first request. Throw (do not
call `process.exit`), and also run the same schema in the build or deploy job, or call `loadEnv` on the build's
environment from the framework's build config, so a missing variable stops the release. Importing the
module without calling it checks nothing. On Cloudflare Workers, validate
the bindings object handed to the handler; `wrangler.jsonc` `secrets.required` makes a deploy fail
when a named secret is missing.

A static site has only public values, fixed at build. A build that fails on a missing one is best; a
check that throws at load and names the missing variable also satisfies the item.

## Tiers and the client boundary

- `.env.example` (committed) lists every variable with a placeholder and a comment. It is missing
  if the schema names something it does not.
- Local env files are gitignored. A committed `.env.test` holds safe stubs only.
- Production values are set in the platform's variable or secret store, not in files.
- Anything prefixed `NEXT_PUBLIC_`, `VITE_` or `REACT_APP_`, or declared public (SvelteKit 3
  `public: true`, Astro `astro:env` with `context: "client"`), can end up in the browser
  bundle, where anyone can read it. Only public endpoints, ids and publishable keys belong there. A
  secret under such a prefix is a `craft-security` finding, but Next.js, for one, copies the value in
  only where the code names the variable: call it exposed when browser code reads it or the built
  browser files contain it, otherwise a misnamed variable to rename.

## Email deliverability

Without SPF, DKIM and DMARC, password resets and invites go to spam or are dropped, and the app
looks broken. Skip the DNS records when the app sends no mail from its own domain, but still check
Supabase Auth below if it sends sign-up, reset or magic-link email.

- The records live outside the repo. Use the provider's verified status, or query the **exact
  hostnames the provider shows**. Resend, for example, puts SPF on `send.yourdomain.com` and DKIM on
  `resend._domainkey.yourdomain.com` (verified 2026-12), so an empty answer at the root domain
  proves nothing. DMARC is `_dmarc.yourdomain.com`.
- Start DMARC at `p=none` with a report address (`rua=mailto:…`), and tighten after reading reports.
- **Supabase Auth:** the built-in mail service delivers only to the project's own team members and
  is limited to 2 messages an hour (verified 2026-12). Before launch, configure
  custom SMTP or a Send Email hook that sends through a mail provider (with the hook on, SMTP is not
  used).

Bounce and complaint handling is `craft-backend` → `side-effects.md`.

## Billing alerts and spend caps

Every metered provider (hosting, database, email, SMS, storage, third-party APIs) needs a threshold
alert before launch that reaches a person who reads it (Craftsman starting default: 50%, 80% and
100% of expected monthly spend), and a hard cap where the provider offers one. An alert is not a cap: check
which one is configured. These settings
live in dashboards, so ask; unanswered ones follow `SKILL.md` "Outside the repo". LLM providers'
limits belong to `craft-ai`.

## Quick-reject checklist

| Pattern | Fix |
| --- | --- |
| Raw environment reads across app code | Import the validated module |
| Required value defaulted or optional | Require it |
| Validation only at first request on serverless | Also validate in the build or deploy job |
| No `.env.example` | Add one matching the schema |
| Local env file committed | Remove and rotate (`craft-security` → `secrets.md`) |
| Sending domain records pasted but never verified | Verify on the provider's hostnames |
| No alert on a metered provider | Set alerts, and caps where offered |
