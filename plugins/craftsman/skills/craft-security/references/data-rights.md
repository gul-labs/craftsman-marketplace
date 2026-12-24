# Personal data: deletion, export, retention

Sooner or later a user writes "delete my data" or "send me what you have on me", or data leaks and
someone asks whose it was. This file checks that the code can answer: **know where personal data
lives, decide what happens to each copy, and be able to show it.**

> **Scope split.** This file covers mechanisms: what the code and repo should show. Which law applies,
> its deadlines and what it requires belong to `craft-compliance`, and the decision to a lawyer. How a
> foreign key or cleanup job enforces an outcome is `craft-db` → `integrity.md`. Personal data in logs
> and error trackers is `craft-observability`; in prompts and AI traces, `craft-ai`.

Deletion covers people who never had an account too, such as subscribers and waitlist entries.

An on-screen confirmation that says something was deleted when it was not is `craft-compliance`'s
finding when that domain is in the run; otherwise write it under this skill.

---

## Contents

- [When a request has just arrived](#when-a-request-has-just-arrived)
- [Map the personal data](#map-the-personal-data)
- [Deletion path](#deletion-path)
- [Third parties need their own deletion](#third-parties-need-their-own-deletion)
- [Backups](#backups)
- [Export path](#export-path)
- [Retention: decide when data expires](#retention-decide-when-data-expires)
- [If data leaks, could you say whose?](#if-data-leaks-could-you-say-whose)
- [Quick-reject checklist](#quick-reject-checklist)

---

## When a request has just arrived

For "a user asked us to delete (or export) their data", work in this order:

1. **Confirm the requester controls the account or the address**: through the signed-in app, or a link
   sent to the address on file (the only route for a subscriber or waitlist entry with no account).
   Exporting or deleting for an impostor is itself a breach.
2. **Build the map below** and give every table and vendor an outcome. Show the user the list.
3. **Run the export first** if they asked for both.
4. **Delete only after the project owner approves the exact list.** Deletion can't be undone. Rehearse
   it on a test account or a copy, run it in a transaction, and compare row counts with the list.
5. **Record what was done and when**, by internal id, without keeping the deleted data in the record.

Reply deadlines and exceptions → `craft-compliance`.

---

## Map the personal data

- **List the tables and columns that hold it:** name, email, phone, address, IP address, government
  id, payment details, location, uploads, and free text such as support messages and chats. Take it
  from the schema or migrations. If the project has no such list, write it into the finding or report;
  a missing document is not a defect by itself.
- **List where it leaves the database:** payment, email, support, analytics, error tracking, AI
  providers, storage buckets, spreadsheets. For each vendor note what is sent, the region if the
  config shows it, and "agreement on file: ask the owner".
- **Analytics and other third parties get an internal id, not an email.** A hashed email still
  identifies the person and matches across datasets, so hashing does not fix it.

---

## Deletion path

- **It exists and someone can trigger it:** a setting, an admin action or a tested script. A
  developer who could write the query is not a path.
- **It reaches every table that holds the user's data**, not just the `users` row. Give each table one
  of three outcomes and write it down:
  - **Delete** what matters only to that user: sessions, tokens, preferences, drafts, their uploads
    (the files too, not just the rows).
  - **Anonymize or detach** what others still need: replace the author on shared comments and remove
    identifying text.
  - **Keep, with a written reason and an end date**, what the business must retain: orders, invoices,
    payment records and security audit logs. Strip or detach the personal fields those records don't
    need.
- **Don't cascade from `users` into orders, invoices, payments or audit logs.** With `ON DELETE
  CASCADE` there, one account deletion erases the books and the security trail. If you find that
  cascade it is 🔴, and `craft-db` emits it: cite the location and add no second finding. The fix is `SET NULL` (the record stays, detached), or `RESTRICT` with the user row
  blanked in place, plus clearing personal fields on the kept record. Follow the chain, because a
  cascade through `workspaces` or `customers` does the same damage.
- **Shared data needs a decision.** When the user is the last owner of a workspace, transfer it or
  block the deletion with a clear message. Don't delete other members' work.
- **Soft delete hides, it does not erase.** A row with `deleted_at` is still personal data until a job
  removes or anonymizes it. Queries and sends that still show, email or text that account belong in the
  same deletion finding.
- **Verify on a test account in a test environment:** note the ids of its rows in every table, delete the
  account, then look those rows up by their own ids, because `SET NULL` hides a kept row from a search by
  user. Each row still there must be anonymized or on the written keep list. In a read-only audit,
  trace the handler against the schema's foreign keys and mark the finding `inferred`.
- **On a hosted backend**, deleting the auth user does not necessarily delete its rows or files. Check
  the foreign keys to the auth table, and storage, separately.

---

## Third parties need their own deletion

Every vendor that received the user's data holds its own copy. The deletion flow calls each vendor's
deletion API, or a written runbook names the console step. Queue those calls with retries, so one failed
vendor doesn't leave the deletion half done. A vendor copy left behind is 🟡, or 🔴 when the app told the
user that all their data, or that copy, was deleted. Payment providers may have to keep transaction records;
that belongs on the keep list.

---

## Backups

Deleted data stays in backups until they expire. That is normal. Write down the retention window and
don't promise faster deletion than it allows. After a restore, deletions made since that backup must be
applied again, which is what the deletion record in step 5 is for.

---

## Export path

An export path exists; for an MVP a tested script plus a short runbook is enough. A missing one is a
finding only where the product has EU or UK users, falls under a US state privacy law, or promises an
export. It covers the same
tables as the deletion map, including what is kept, and leaves out other people's data and internal
secrets. A download link is private to that user and expires.

---

## Retention: decide when data expires

- **Every store of personal data has an end date and something that enforces it:** application logs,
  chat transcripts, uploads, session replays, stored webhook payloads, closed accounts. Look for a
  scheduled cleanup job, a storage lifecycle rule, or the vendor's retention setting.
- Report only stores that grow without limit, as one finding. Suggest a period; the owner chooses it.
  Vendor settings that live in a dashboard go in the one `unconfirmed-dashboard-settings` finding
  (craft-audit `workspace.md`).
- A cleanup job honors the keep list above and is tried on a copy first.

---

## If data leaks, could you say whose?

Deadlines for telling people can be short, too short to start building an access log. Check what the
code can show:

- **Sign-ins, admin actions, data exports and permission changes are recorded** with user id and time,
  and kept long enough to look back. Craftsman's starting default is 90 days, because break-ins are
  often noticed weeks later; tune it to your product. How to log is `craft-observability`.
- **Those records can't be edited or deleted by the accounts they describe.**
- **Someone can list every key and how to rotate it** → `secrets.md`.
- **A security contact exists:** `/.well-known/security.txt` or a monitored address.

Write the gaps as one finding that lists them (`no-breach-readiness`): N-A until real people's
data is held (a waitlist counts), then 🟡.

---

## Quick-reject checklist

Flag with `file:line` and the fix:

| Pattern | Fix |
| --- | --- |
| No deletion path (no code, script or admin action) | Build a minimal one; a tested admin script is a start |
| Deletion removes the user row and leaves personal data elsewhere | Decide delete, anonymize or keep per table, then enforce it |
| `ON DELETE CASCADE` reaches orders, invoices, payments or audit logs | `SET NULL` or `RESTRICT`; anonymize or detach the kept record |
| Soft delete presented as erasure, with no purge | Add a purge or anonymize job |
| No deletion call or runbook for vendors that hold the data | List the vendors; add one call or step for each |
| No export path, where one is owed (§ Export path) | Script an export covering the deletion map |
| Email, name or a hashed email sent to analytics | Remove it, or send a random internal id |
| Personal data stored with no expiry | Set a period and a job, lifecycle rule or vendor setting |
| No record of sign-ins, admin actions or exports, once real people's data is held | Log them with user id and time |
