# Compliance Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-compliance · scope: root

## root-COMP-001 · severity 🟡 · status open
**What breaks (plain language):** There is no privacy policy, so people have nowhere to read what you
collect, ask what you hold about them or have it deleted. A law requires that page if you offer the app
to people in the EU or UK, or if Californians use it for personal or household purposes. The code shows
neither.
**Technical:** Accounts are created through Supabase Auth (`lib/auth.ts`) and customer records are
stored (`supabase/migrations/0001_init.sql`). No privacy route under `app/`, no link to an outside
policy and no address for data requests. The app is built for businesses and the repo does not show
where users are, so no rule is named as applying. California's online privacy policy law (CalOPPA,
checked 2026-12) protects residents who use a service for personal, family or household purposes; EU
and UK data law depends on being based there, or offering to or tracking people there.
**Fix:** Publish a privacy page drafted from the tables and vendors the app really uses, link it with
the word "privacy", and name one address for access and deletion requests that a person reads. Mark
the draft for review. See craft-compliance → `policies-terms.md`.
**Fingerprint:** `scope=root · domain=compliance · class=no-privacy-policy · resource=app/privacy`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** inferred

## root-COMP-002 · severity 🟢 · status open
**What breaks (plain language):** Nobody is asked to agree to anything when they create an account. If
a customer disputes something, limits you meant to set in your terms may not count, and you could not
show what that person accepted.
**Technical:** Signup goes through Supabase Auth (`lib/auth.ts`) with no terms page, no agreement
control, and no terms version or acceptance time in `supabase/migrations/0001_init.sql`. Nothing is
sold in the app, which keeps this at 🟢. Rule: US court rulings on what counts as agreement on a
sign-up screen, checked 2026-12. No market condition.
**Fix:** Add a terms page, put an unticked checkbox or a line naming the button beside it, and save the
version and time on the server. What the terms say is for you and a lawyer. See craft-compliance →
`policies-terms.md`.
**Fingerprint:** `scope=root · domain=compliance · class=no-terms-acceptance · resource=lib/auth.ts`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** verified

## root-COMP-003 · severity 🟢 · status open
**What breaks (plain language):** One thing the code cannot show is worth checking. Supabase, Vercel
and your email sender handle your customers' details, so check that each has a data-processing
agreement with you. EU and UK data law requires one where that law applies to you (you are based there,
or you offer the app to people there or track what they do) and the company handles the data for you.
**Technical:** Vendors reached from the code: Supabase (`lib/db.ts:3`), Vercel (`vercel.json`) and
whichever service sends the invoice email (`app/api/invoices/route.ts:34`). The repo does not show the
market, so no rule is named.
**Fix:** On each vendor's legal page or account settings, confirm the agreement is in force and that
the vendor may not reuse your data for itself. If one is missing, accept the vendor's agreement or ask
for it. See craft-compliance → `outside-the-repo.md`.
**Fingerprint:** `scope=root · domain=compliance · class=human-checks · resource=app-wide`
**Last-checked:** 2026-12-14 · a1bec8f
**Confidence:** unverified-from-repo
