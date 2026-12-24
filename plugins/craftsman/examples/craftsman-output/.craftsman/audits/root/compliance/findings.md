# Compliance Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-compliance · scope: root

## root-COMP-001 · severity 🟡 · status open
**What breaks (plain language):** If any of your users live in California, the law there asks an app
that collects email addresses to publish a privacy policy, whatever its size. There is none, so people
also have nowhere to ask what you hold about them or to have it deleted.
**Technical:** Accounts are created through Supabase Auth (`lib/auth.ts`) and customer records are
stored (`supabase/migrations/0001_init.sql`). No privacy route under `app/`, no link to an outside
policy and no address for data requests. Rule: California's online privacy policy law (CalOPPA),
checked 2026-12; a missing policy counts only after 30 days' notice. The repo does not show where
users are.
**Fix:** Publish a privacy page drafted from the tables and vendors the app really uses, link it with
the word "privacy", and name one address for access and deletion requests that a person reads. Mark
the draft for review. See craft-compliance → `policies-terms.md`.
**Fingerprint:** `scope=root · domain=compliance · class=no-privacy-policy · resource=app/privacy`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** inferred

## root-COMP-002 · severity 🟡 · status open
**What breaks (plain language):** Nobody is asked to agree to anything when they create an account. If
a customer disputes something, limits you meant to set in your terms may not count, and you could not
show what that person accepted.
**Technical:** Signup goes through Supabase Auth (`lib/auth.ts`) with no terms page, no agreement
control, and no terms version or acceptance time in `supabase/migrations/0001_init.sql`. Rule: US
court rulings on what counts as agreement on a sign-up screen, checked 2026-12. No market condition.
**Fix:** Add a terms page, put an unticked checkbox or a line naming the button beside it, and save the
version and time on the server. What the terms say is for you and a lawyer. See craft-compliance →
`policies-terms.md`.
**Fingerprint:** `scope=root · domain=compliance · class=no-terms-acceptance · resource=lib/auth.ts`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** verified

## root-COMP-003 · severity 🟢 · status open
**What breaks (plain language):** One thing the code cannot show is worth checking. Supabase, Vercel
and your email sender handle your customers' details. If you have users in the EU or UK, each needs a
data-processing agreement with you.
**Technical:** Vendors reached from the code: Supabase (`lib/db.ts:3`), Vercel (`vercel.json`) and
whichever service sends the invoice email (`app/api/invoices/route.ts:34`). The repo does not show the
market, so no rule is named.
**Fix:** On each vendor's legal page or account settings, confirm the agreement is in force and that
the vendor may not reuse your data for itself. If one is missing, accept the vendor's agreement or ask
for it. See craft-compliance → `outside-the-repo.md`.
**Fingerprint:** `scope=root · domain=compliance · class=human-checks · resource=app-wide`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** unverified-from-repo

## root-COMP-004 · severity 🟢 · status fixed (merged into root-COMP-003)
**What breaks (plain language):** Nothing on its own. Checks only a person can make are now kept in one
record, `root-COMP-003`.
**Technical:** This recorded a breach plan and contact list as a separate check. That check is not
listed in `root-COMP-003` either: the app stores names and email addresses, and no EU or UK market is
shown (`lib/auth.ts`, `supabase/migrations/0001_init.sql`).
**Fix:** Tracked in `root-COMP-003`. See craft-compliance → `outside-the-repo.md`.
**Fingerprint:** `scope=root · domain=compliance · class=unconfirmed-breach-contact · resource=app-wide`
**Last-checked:** 2026-12-14 · a1bec8f
