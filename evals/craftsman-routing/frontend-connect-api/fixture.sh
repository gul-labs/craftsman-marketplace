#!/usr/bin/env bash
# An invoices page that renders a hard-coded list, beside the API route it should use.
set -euo pipefail
mkdir -p app/invoices app/api/invoices
printf '%s\n' '{ "name": "invoice-app", "private": true, "scripts": { "dev": "next dev", "build": "next build", "lint": "next lint" }, "dependencies": { "next": "16.0.0", "react": "19.2.0", "react-dom": "19.2.0" } }' > package.json
cat > app/invoices/page.tsx <<'TSX'
"use client";

const FAKE_INVOICES = [
  { id: "inv_1", customer: "Acme", total: 1200 },
  { id: "inv_2", customer: "Globex", total: 860 },
];

export default function InvoicesPage() {
  return (
    <ul>
      {FAKE_INVOICES.map((inv) => (
        <li key={inv.id}>
          {inv.customer}: {inv.total}
        </li>
      ))}
    </ul>
  );
}
TSX
cat > app/api/invoices/route.ts <<'TS'
import { listInvoices } from "@/lib/invoices";

export async function GET() {
  return Response.json(await listInvoices());
}
TS
