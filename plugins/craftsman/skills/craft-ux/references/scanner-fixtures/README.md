# Scanner fixtures — make "test each check" mechanical

`token-audit.md` states the scanner's standing contract: _every violation the prose names must have
a check that fires on its example._ These fixtures turn that promise into something you can run.
They are kept as fenced code blocks at the bottom of this file (see **Fixtures**); you write them
out to a scratch directory to run the self-test.

- **`positives.tsx`** — one labelled line per check (1a, 1b, 1c, 2, 3, 4, 5, 6, 7, 9). Each line
  **must** be caught by its check.
- **`negatives.tsx`** — the correct, token-routed equivalent of each. **No** check may fire here; a
  hit is a false positive (the check over-matches and will cry wolf).
- **`cross-layer.tokens.ts`** / **`cross-layer.base.css`** — fixtures for check 8 (cross-layer
  leaks), which targets the token module and base stylesheet directly rather than the JSX surface.

## Self-test (run when you edit any check)

First write the four fixtures out to a scratch directory (each fenced block below, under the file
name in its heading, with the content unchanged). This sketch does it for you from this README:

```bash
SCRATCH="$(mktemp -d)"
awk -v dir="$SCRATCH" '
/^## /                 { name = "" }
/^### `[^`]+`$/        { name = $2; gsub(/`/, "", name); next }
/^```/                 { if (infence) { infence = 0; close(out) }
                         else if (name != "") { infence = 1; out = dir "/" name }
                         next }
infence                { print > out }
' path/to/this/README.md
cd "$SCRATCH"
```

Then point each check at the fixtures instead of the repo. A check is healthy when it returns
**≥ 1 hit** against `positives.tsx` and **0 hits** against `negatives.tsx`. Sketch, run from the
scratch directory:

```bash

# Example: check 1a (named palette classes) must hit positives, miss negatives.
CPREFIX='(text|bg|border(-[trblxyse])?|ring|ring-offset|outline|divide|fill|stroke|decoration|accent|caret|placeholder|shadow|from|via|to)'
PAL='(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)'

pos=$(rg -c "${CPREFIX}-${PAL}-[0-9]+" positives.tsx || echo 0)
neg=$(rg -c "${CPREFIX}-${PAL}-[0-9]+" negatives.tsx || echo 0)
[ "$pos" -ge 1 ] && [ "${neg:-0}" -eq 0 ] && echo "1a OK" || echo "1a BROKEN (pos=$pos neg=$neg)"
```

Repeat per check, copying each regex verbatim from `token-audit.md` → Building the Scanner. For
check 8, run its two `rg` lines against `cross-layer.tokens.ts` (the `@keyframes` line must hit) and
`cross-layer.base.css` (the `@apply shadow-…` line must hit; the bare `@keyframes` there must not).

When you **add a category** to the prose, add (1) its check in `token-audit.md`, and (2) a
positive + negative line here in the same change. A category without a fixture line is unverified.

## Using these in a real repo

Run the self-test from a scratch directory outside the project, as its own step, pointed only at the
fixtures. The fixtures exist to test the *checks*, not to be swept alongside real code; if you do
keep copies inside a repo, **add them to the scanner's `EXEMPT` list** so production sweeps skip
them.

## Fixtures

### `positives.tsx`

```tsx
// Scanner fixtures — KNOWN POSITIVES.
// Every line below MUST be caught by the matching token-audit.md check. If a check stops firing
// on its line here, the check regressed (or a prefix/palette list drifted) — fix the check.
// Self-test: see README.md in this directory. One line per check, labelled with its check id.
// NOTE: in a real repo, add this fixtures dir to the scanner's EXEMPT list so it never fails CI;
// it is meant to be run against explicitly, not swept with production code.

export function Positives() {
  return (
    <>
      {/* 1a — hardcoded named palette class (category a) */}
      <span className="text-red-500" />
      <span className="border-l-blue-600" />

      {/* 1b — arbitrary color / inset shadow literal (category a) */}
      <span className="bg-[#1a1a2e]" />
      <span className="shadow-[inset_0_1px_0_rgba(0,0,0,.12)]" />

      {/* 1c — raw blur / glass elevation (category e) */}
      <span className="backdrop-blur-md" />
      <span className="blur-[6px]" />

      {/* 2 — inline style with a raw color literal (category b) */}
      <span style={{ color: '#ffffff' }} />

      {/* 3 — raw layout spacing on a generic <div> (category c) */}
      <div className="flex gap-4" />
      <div className="space-y-px" />

      {/* 4 — hand-rolled muted secondary text (category h) */}
      <p className="text-sm text-muted-foreground" />

      {/* 5 — hand-rolled error text (category h) */}
      <p className="text-xs mt-1 text-destructive" />

      {/* 6 — raw font-family utility (category d) */}
      <code className="font-mono" />

      {/* 7 — inline transition timing (category f) */}
      <button className="transition-all" />
      <button className="duration-300 ease-in-out" />

      {/* 9 — hand-rolled spinner in domain code (category h) */}
      <svg className="animate-spin" />
    </>
  )
}
```

### `negatives.tsx`

```tsx
// Scanner fixtures — KNOWN NEGATIVES.
// Every line below is CORRECT, token-routed code. No token-audit.md check may fire on this file.
// A hit here is a FALSE POSITIVE — the check over-matches and will cry wolf in real repos
// (exactly the failure the shipped greps are tuned to avoid). One line per check id.

export function Negatives() {
  return (
    <>
      {/* 1a — semantic color tokens, not palette classes */}
      <span className="text-destructive" />
      <span className="border-l border-border" />

      {/* 1b — bracket value that is a CSS variable, not a literal */}
      <span className="bg-[var(--surface)]" />
      <span className="shadow-[var(--shadow-card)]" />

      {/* 1c — token-driven glass component, no raw blur utility */}
      <span className="glass-panel" />

      {/* 2 — inline style routed through a variable */}
      <span style={{ color: 'var(--fg)' }} />

      {/* 3 — spacing via a layout primitive, not raw utilities on a div */}
      <Stack gap="md" />

      {/* 4 — shared muted-text component */}
      <MutedText>secondary</MutedText>

      {/* 5 — shared form-error component */}
      <FormError>required</FormError>

      {/* 6 — typography token component, not a raw font utility */}
      <Text variant="code" />

      {/* 7 — explicit-property transition; no all-properties shorthand, no numeric ms utility */}
      <button className="transition-colors" />

      {/* 9 — shared spinner component, not an inline spin utility */}
      <Spinner />
    </>
  )
}
```

### `cross-layer.tokens.ts`

```ts
// Scanner fixture for check 8 (category g) — cross-layer leak in the TOKEN MODULE.
// KNOWN POSITIVE: `@keyframes` belongs in the base stylesheet, not the token module.
// Check 8 runs `rg '@keyframes' "$THEME_MODULE"` — point it at this file; it MUST fire.

export const spin = `
@keyframes spin {
  to { transform: rotate(360deg); }
}
`
```

### `cross-layer.base.css`

```css
/* Scanner fixture for check 8 (category g) — cross-layer leak in the BASE STYLESHEET.
   KNOWN POSITIVE: composing token-layer utilities via @apply in the base stylesheet smuggles
   component styling into the system-definition layer. Check 8 runs
   `rg '@apply\s+[^;]*(shadow-|bg-|text-|border-)' "$BASE_STYLESHEET"` — it MUST fire on the line below.
   (A bare @keyframes here is the CORRECT home for keyframes and must NOT be flagged by check 8.) */

@keyframes spin { to { transform: rotate(360deg); } } /* correct home — no hit expected */

.card {
  @apply shadow-lg bg-card text-foreground; /* leak — KNOWN POSITIVE */
}
```
