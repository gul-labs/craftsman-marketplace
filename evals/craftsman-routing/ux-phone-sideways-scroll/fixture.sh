#!/usr/bin/env bash
# A settings page with a fixed-width form, which overflows a phone screen.
set -euo pipefail
mkdir -p app/settings
printf '%s\n' '{ "name": "invoice-app", "private": true, "scripts": { "dev": "next dev", "build": "next build", "lint": "next lint" }, "dependencies": { "next": "16.0.0", "react": "19.2.0", "react-dom": "19.2.0" } }' > package.json
cat > app/settings/page.tsx <<'TSX'
export default function SettingsPage() {
  return (
    <form style={{ width: 720, padding: 24 }}>
      <label>
        Company name <input name="company" style={{ width: 640 }} />
      </label>
      <button type="submit" style={{ marginLeft: 560 }}>
        Save
      </button>
    </form>
  );
}
TSX
