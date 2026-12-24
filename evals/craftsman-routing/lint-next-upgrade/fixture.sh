#!/usr/bin/env bash
# A Next project still set up for the removed lint command, with the old config file.
set -euo pipefail
mkdir -p app
printf '%s\n' '{ "name": "invoice-app", "private": true, "scripts": { "dev": "next dev", "build": "next build", "lint": "next lint" }, "dependencies": { "next": "16.0.0", "react": "19.2.0", "react-dom": "19.2.0" } }' > package.json
printf '%s\n' '{ "extends": ["next/core-web-vitals"] }' > .eslintrc.json
cat > app/page.tsx <<'TSX'
export default function Home() {
  return <h1>Invoices</h1>;
}
TSX
