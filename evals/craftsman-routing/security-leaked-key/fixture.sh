#!/usr/bin/env bash
# A project whose payment helper reads a key from the environment. No key value is written.
set -euo pipefail
mkdir -p lib
printf '%s\n' '{ "name": "invoice-app", "private": true, "scripts": { "dev": "next dev", "build": "next build", "lint": "next lint" }, "dependencies": { "next": "16.0.0", "react": "19.2.0", "react-dom": "19.2.0" } }' > package.json
printf '%s\n' 'PAYMENTS_API_KEY=' > .env.example
printf '%s\n' '.env' 'node_modules/' > .gitignore
cat > lib/payments.ts <<'TS'
const key = process.env.PAYMENTS_API_KEY;

export async function charge(amount: number) {
  return fetch("https://payments.example.com/v1/charges", {
    method: "POST",
    headers: { authorization: "Bearer " + key },
    body: JSON.stringify({ amount }),
  });
}
TS
