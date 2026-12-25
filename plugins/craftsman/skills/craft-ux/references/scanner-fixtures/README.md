# Scanner fixtures

Known-good and known-bad lines for the scanner in `../token-audit.md` → Building the scanner. They
prove two things a regex review misses: that each check still fires, and that the exemptions work on
the scanner's real output. Run this whenever you edit a check.

## Contents

- [Self-test](#self-test)
- [Fixtures](#fixtures)

## Self-test

The block builds a tiny project in a scratch directory, copies the scanner out of `token-audit.md`,
turns every group on, and compares the result. Give it the path of this skill's `references` folder.

```bash
REFS=/path/to/craft-ux/references
SCRATCH="$(mktemp -d)"
awk -v dir="$SCRATCH" '
  /^### `[^`]+`$/ { name = $2; gsub(/`/, "", name); next }
  /^```/          { if (open) { open = 0; close(out) }
                    else if (name != "") { out = dir "/" name; sub(/\/[^\/]*$/, "", name)
                      system("mkdir -p \"" dir "/" name "\""); open = 1; name = "" }
                    next }
  open            { print > out }' "$REFS/scanner-fixtures/README.md"
awk '/^#!\/bin\/bash/ { on = 1 } on && /^```/ { exit } on' "$REFS/token-audit.md" |
  sed -E 's/^(LAYOUT|PATTERNS|ROLES)=0/\1=1/' > "$SCRATCH/scan.sh"
cd "$SCRATCH" && bash scan.sh > out.txt
for id in 1a 1b 1c 1d 1e 2 3a 3b 4 5 6 7a 7b 8a 8b 9; do
  grep -q "^\[$id\]" out.txt && echo "$id fires" || echo "$id BROKEN: no hit on its positive"
done
grep -q 'gap-\[var' out.txt || echo "3b BROKEN: arbitrary spacing missed"
grep -E 'negatives\.tsx|/ui/|border-border|bg-background' out.txt && echo "BROKEN: false positive above"
grep -qE 'positives\.tsx:[0-9]+:' out.txt || echo "BROKEN: no line numbers"
```

Healthy output is sixteen "fires" lines and nothing else.

When you add a check, add one line to `positives.tsx` that it must catch and one to `negatives.tsx`
that it must not, in the same change, and add its id to the loop. Keep these files out of a real
project's tree; the scanner would report them.

## Fixtures

### `src/components/positives.tsx`

```tsx
export const Positives = () => (<>
  <span className="text-red-500" />                              {/* 1a */}
  <span className="border-l-mauve-600" />                        {/* 1a */}
  <span className="bg-[#1a1a2e]" />                              {/* 1b */}
  <span className="shadow-[inset_0_1px_0_rgba(0,0,0,.12)]" />    {/* 1b */}
  <span className="backdrop-blur-md" />                          {/* 1c */}
  <span className="bg-white" />                                  {/* 1d */}
  <path fill="#ff0000" />                                        {/* 1e */}
  <Chart colors={["#8884d8"]} />                                 {/* 1e */}
  <span style={{
    color: 'oklch(0.5 0.1 20)' }} />                             {/* 2, across lines */}
  <div className="flex gap-[13px]" />                            {/* 3a */}
  <div className="flex gap-4" />                                 {/* 3b */}
  <div className="flex gap-[var(--section-gap)]" />              {/* 3b */}
  <p className="text-sm text-muted-foreground" />                {/* 4 */}
  <p className="text-xs mt-1 text-destructive" />                {/* 5 */}
  <code className="font-mono" />                                 {/* 6 */}
  <button className="transition-all" />                          {/* 7a */}
  <button className="duration-300 ease-in-out" />                {/* 7b */}
  <svg className="animate-spin" />                               {/* 9 */}
</>)
```

### `src/components/negatives.tsx`

```tsx
export const Negatives = () => (<>
  <span className="text-destructive border-l border-border" />
  <span className="bg-[var(--surface)] bg-[hsl(var(--card))]" />
  <span className="shadow-[var(--shadow-card)] shadow-[inset_0_1px_0_var(--edge)]" />
  <span className="glass-panel blur-[var(--soft)]" />
  <span style={{ color: 'var(--fg)', background: 'hsl(var(--card))' }} />
  <a href="#main-content">Skip to content</a>
  <Stack gap="md" />
  <MutedText>secondary</MutedText>
  <FormError>required</FormError>
  <Text variant="code" />
  <button className="transition-colors" />
  <Spinner />
</>)
```

### `src/components/ui/button.tsx`

Library code that defines the system. The scanner must not report it.

```tsx
export const Button = () => <button className="transition-all bg-white text-red-500" />
```

### `src/lib/design-tokens.ts`

```ts
export const spin = `@keyframes spin { to { transform: rotate(360deg); } }` // 8a
```

### `src/app/globals.css`

The `@layer base` block is the one shadcn's install guide adds. Only `.card` is a leak.

```css
@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
  }
}
@keyframes spin { to { transform: rotate(360deg); } }
.dark { --background: oklch(0.145 0 0); }
.card {
  @apply shadow-lg bg-card text-foreground; /* 8b */
}
```
