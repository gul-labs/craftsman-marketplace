# UX Findings — root

> Generated: 2026-12-14 · commit a1bec8f · driven by craft-ux · scope: root

## root-UX-001 · severity 🟡 · status fixed (merged into root-FE-001)
**What breaks (plain language):** The invoice list shows nothing useful while it loads, when it is
empty or when it fails. The gap is still there; it is tracked as `root-FE-001`.
**Technical:** `app/(dashboard)/invoices/page.tsx` renders the table only for the populated case. A
state the code never reaches, or reaches and leaves blank, is frontend's finding when that domain is in
the run, so this record moved. The bare loading spinner is named there too.
**Fix:** Tracked in `root-FE-001`. See craft-frontend → `data-fetching.md`.
**Fingerprint:** `scope=root · domain=ux · class=missing-async-states · resource=app/(dashboard)/invoices/page.tsx`
**Last-checked:** 2026-12-14 · a1bec8f

## root-UX-002 · severity 🟢 · status open
**What breaks (plain language):** Spacing and colors look like raw AI output — one-off hex values and
magic padding everywhere. The dashboard never quite feels like one product; every screen is a little
off.
**Technical:** No token module; components use ad-hoc Tailwind like `p-[13px]`, `text-[#6B7280]`,
`bg-[#F9FAFB]` instead of a shared scale. `app/(dashboard)/invoices/page.tsx` and
`app/(dashboard)/invoices/new/form.tsx`.
**Fix:** Introduce a small token layer (color, space, radius, type) and replace raw values; optional
CI scanner later. See craft-ux → `layer-1-tokens.md` and `token-audit.md`.
**Fingerprint:** `scope=root · domain=ux · class=token-bypass-raw-values · resource=app/(dashboard)`
**Last-checked:** 2026-12-14 · a1bec8f

## root-UX-003 · severity 🟡 · status open
**What breaks (plain language):** The new-invoice form uses grey placeholder text as its only field
labels. It disappears as soon as someone types, so people cannot check which value went where, and
error messages are not tied to their fields for screen-reader users.
**Technical:** `app/(dashboard)/invoices/new/form.tsx` uses placeholder text as the only field name;
no `htmlFor`/`id` pairing; amount field is `type="text"` not `type="number"`/`inputMode`. Errors (when
any) are not linked via `aria-describedby`.
**Fix:** Visible labels for every control, correct input types, associate errors with fields. See
craft-ux → `layer-3-components.md` and craft-frontend → `forms.md`.
**Fingerprint:** `scope=root · domain=ux · class=inaccessible-form-labels · resource=app/(dashboard)/invoices/new/form.tsx`
**Last-checked:** 2026-12-14 · a1bec8f
