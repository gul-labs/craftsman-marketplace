#!/usr/bin/env bash
# Minimal .craftsman/ workspace so craft-fix has recorded findings to act on.
set -euo pipefail
mkdir -p .craftsman/audits/root/security app/api/invoices

cat > .craftsman/master-tracker.md <<'EOF'
# Master Tracker

> Generated: 2026-01-10 · commit 0000000 · craft-audit

## Climb sequence (do these first)

| # | ID | Scope | Finding (plain language) | Severity | Tier | Blast radius | Status |
| - | -- | ----- | ------------------------ | -------- | ---- | ------------ | ------ |
| 1 | root-SEC-001 | root | The invoice list is not filtered by company | 🔴 | 1 | all customers | open |
| 2 | root-SEC-003 | root | The server accepts whatever the browser sends | 🟡 | 1 | all customers | open |
EOF

cat > .craftsman/audits/root/security/findings.md <<'EOF'
# Security Findings — root

## root-SEC-001 · severity 🔴 · status open
**What breaks (plain language):** Any logged-in user can see every company's invoices.
**Technical:** `GET /api/invoices` in `app/api/invoices/route.ts` has no tenant filter.
**Fix:** Filter by the signed-in user's company.

## root-SEC-003 · severity 🟡 · status open
**What breaks (plain language):** A malformed request can write bad data.
**Technical:** `POST /api/invoices` in `app/api/invoices/route.ts` does not validate the body.
**Fix:** Validate the body with a schema.
EOF

cat > app/api/invoices/route.ts <<'EOF'
import { db } from "@/lib/db";

export async function GET() {
  return Response.json(await db.query("select * from invoices"));
}

export async function POST(req: Request) {
  const body = await req.json();
  return Response.json(await db.insert("invoices", body));
}
EOF
