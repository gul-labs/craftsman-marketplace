# Ranking findings and writing them so people act

An audit of a young product can turn up a hundred true findings. Given all at once, they stop the user
from fixing any. This file turns the pile into an ordered list the user can work down, written in words
they understand.

The fields and the short severity rule are in `workspace.md`. The order of operations for step 7 is in
`synthesis.md`.

## Contents

- [How a finding should read](#how-a-finding-should-read)
- [Severity](#severity)
- [The two tiers](#the-two-tiers)
- [Mature codebases](#mature-codebases)
- [Merging duplicates](#merging-duplicates)
- [The order](#the-order)
- [How much to surface at once](#how-much-to-surface-at-once)
- [Common mistakes](#common-mistakes)

---

## How a finding should read

Most users will not know what IDOR, CLS or N+1 means, and nobody fixes what they do not understand. Say
what happens to a person, then the name, then the fix, then where it is.

> **Jargon first:** IDOR on `GET /api/invoices/:id`, missing object-level authorization.
>
> **Consequence first:** Anyone can open another customer's invoice by changing the number in the URL,
> so their billing data leaks. (This is called IDOR, or broken object-level authorization.) Scope the
> query to the signed-in user and deny by default. `api/invoices/[id]/route.ts:12`, craft-security →
> `authz.md`.

Explain without talking down. Experienced teams also read consequence-first findings faster.

## Severity

Ask what it costs a real user or the business.

- **🔴 Critical:** a breach, lost or corrupted data, lost money, or the product unusable for real users.
- **🟡 Important:** real users are degraded or the team is exposed, but nothing is lost today: missing
  error states, weak validation.
- **🟢 Opportunity:** polish and hygiene. Nothing breaks without it. A slow query that is fine at the
  current size is 🟢 at most, and a finding only when its table grows without bound by the product's
  nature.

Between two levels, it is 🔴 when an outsider can reach data, money or accounts, or when data can be
lost. Otherwise take the lower one.

The same gap can differ by place. A missing rate limit on a signed-in route is usually 🟡. It is 🔴
when a stranger can run up a metered bill with no limit: a route that needs no login, or open sign-up
with no limit or budget behind it, in front of a paid AI model, SMS or email.

A missing safety net (tests, evals, golden cases) is 🟡, because nothing is lost yet. It is 🔴 only
when data or money is already at risk through that gap.

For a legal exposure, 🔴 also needs evidence in the repo that the rule applies to this audience. The
compliance skill holds that test.

## The two tiers

Severity says how bad a problem is. The tier says when the work makes sense.

- **Tier 1, safe to have real users:** real login and permission checks on each record, input
  validation, a database with integrity rules, loading, empty and error states, error tracking, secrets
  out of the client, automated checks before code ships, a test of the path that makes money, a way to
  see that the main transaction finished, and the legal basics that apply (consent before tracking,
  working unsubscribe, a way to delete an account).
- **Tier 2, ready for scale and a larger team:** service-level targets and burn-rate alerts, metrics
  pipelines, distributed tracing, advanced caching, multiple regions, fine-grained roles, audit logs.

Do not recommend Tier 2 tooling to a project that has not cleared Tier 1: a metrics stack is wasted on
an app with no login. Name Tier 2 as what comes later. A 🔴 is urgent in either tier. Write the tier in
the tracker's `Tier` column, so the next run sorts the same way.

## Mature codebases

When discovery reads the project as post-Tier-1, treat it as a working system:

- Do not report missing basics that are there. Confirm them by citing the files, then move on. Mature
  does not mean unchecked.
- Lead with safeguards that have a hole: under concurrency, on serverless, under load, when a provider
  fails, at the edge of a permission. These are often 🟡 "this breaks when …" rather than 🔴 "you have
  no …".
- A missing process is 🔴 only when it opens an actual path to a breach, lost data, lost money or an
  outage.

## Merging duplicates

A merge across domains or scopes happens in the tracker only: every finding keeps its ID, fingerprint
and status in its own file. Only a record retired in favour of another (`rerun.md`, "Merge and split")
takes the status `fixed (merged into <ID>)`, which is never counted or reported as a fix. A record is
merged only into one at least as severe, and a `verified` or `inferred` record never into an
`unverified-from-repo` one, so that a merge neither lowers a severity nor confirms a consequence nobody
checked. Where neither direction allows it, keep both.
Identify findings by fingerprint and scope, not by reading the ID.

**The test for "same defect" across domains: would one change close both?** If each needs its own
change, they are two findings, however close together they sit.

**1. Within one audit.** Repeats of one class inside a domain follow `workspace.md`, "One finding per
defect": the same change repeated makes them one finding, with its locations and a count.

**2. Across domains, same scope.** Two skills often see one defect: scheduled jobs that never run on
serverless show up in both backend and infra. Sweep twice:

- *By name.* Group findings with the same `scope`, `class` and `resource`.
- *By evidence.* Read the whole list and compare what each finding cites: file and line, route, table,
  environment variable. Always do this sweep, because separate audits name the same defect differently.
  Findings that cite the same place are **candidates**, and the test decides. "`invoices` has no
  row-level security" and "`invoices` has no index on `org_id`" share a table and are two defects.

For each merged group, choose the finding whose domain owns the fix as the canonical one: infra for a
missing job runner, security for a missing permission check, compliance for a legal exposure. It gets
the row in the climb sequence. List the others in the tracker's cross-cutting table.

If the group disagrees on severity, judge the merged defect once with the severity rule. Do not take
the highest automatically, since that inflates the list. Record the disagreement next to the decision
("db rated it 🔴; judged 🟡, no outsider can reach it").

**3. Across scopes in a monorepo.** Merge only when the findings cite the same file in the repo (such
as a shared package) and one change closes them all. The same route text or table name in two apps is
not enough: `GET /api/invoices/:id` in `apps/web` and in `apps/admin` are different code. Give the row
to the scope where the file lives, use the highest severity, because reach through any one app is
reach, and note the other scopes.

Record every candidate and its decision, merged or kept apart with the reason, in `dedup-map.md`
(template in `templates.md`). In headline totals, count a merged group once. The per-domain rows of the
status table keep their own counts.

## The order

1. 🔴, Tier 1 before Tier 2
2. 🟡 Tier 1
3. 🟡 Tier 2
4. 🟢

Within a band, put the wider blast radius first (all customers, one organization, one user), then the
cheaper fix. A one-line permission check that protects everyone comes before a week of refactoring.
Record the blast radius of each 🔴 and 🟡 in the tracker. Leave out `unverified-from-repo` findings:
they go under "Human verification required".

## How much to surface at once

In chat:

1. The overall grade and what holds it there: "🔴 Blocked: two ways to reach other customers' data."
2. The first 5 to 10 items of the climb sequence, in plain words.
3. Any 🔴 or 🟡 check that only a person can make, and where to look.
4. How many more items wait, by severity, and that the full list is in `.craftsman/master-tracker.md`.
5. The next step (step 8 in `SKILL.md`).

If there are more than ten 🔴, list every one in a line each, so none is hidden. Everything else stays
in the files.

## Common mistakes

| Seen | Do instead |
| --- | --- |
| A finding that opens with an acronym | Lead with what happens to a person |
| Fifteen copies of the same gap | One finding, the worst place, a count |
| Two findings merged because they share a file | Apply the test: would one change close both? |
| Severity chosen by how alarming it sounds | Use the severity rule |
| A finding with no fix or no location | Add both, or drop it |
| No matching names found, so no duplicates reported | Do the evidence sweep and record it |
| Every area "Blocked" with nothing to aim for | Show the distance to the next grade |
