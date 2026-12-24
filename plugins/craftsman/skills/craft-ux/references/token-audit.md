# Token audit and scanner

Find values that bypass the design system, decide what each should become, and stop new ones getting
in. The system itself is described in `layer-1-tokens.md` and `building-a-design-system.md`.

## Contents

- [Audit](#audit)
- [What counts, and where it goes](#what-counts-and-where-it-goes)
- [Severity and reporting](#severity-and-reporting)
- [Building the scanner](#building-the-scanner)
- [Gating CI on new hits](#gating-ci-on-new-hits)
- [Plain CSS](#plain-css)
- [Exemptions](#exemptions)

---

## Audit

1. **Find the project's own scanner** (a token or design-lint script in `package.json`, hooks, CI).
   Read what it runs, then run it and note what it skips. Ask before one that resets data, deploys or
   calls a paid or external service. If the user says the code, or a change under review (a contributor's
   pull request or branch), is not theirs, ask before running anything from it, config files included.
   If there is no scanner, run this grep from the project root first:

   ```bash
   grep -rnE --include='*.'{tsx,jsx,ts,js,vue,svelte,astro} --exclude-dir={node_modules,.next} \
     -e '(slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]+|-(white|black)([^a-z]|$)|#[0-9a-fA-F]{3}|(rgba?|hsla?|oklch|oklab)\(([^v)]|$)|blur-(\[[0-9.]|[a-z0-9])|(gap|space|[pm][trblxyse]?)(-[xy])?-\[[0-9.]+(px|rem)|transition-all' .
   ```

   The grep matches more than the scanner does, so a hit is not yet a finding. With no hits outside the
   [exempt files](#exemptions), there is nothing for the scanner's color,
   blur, spacing and `transition-all` checks to find: skip it (unless the project has something the
   three switches cover) and go on to step 2. With hits, save the scanner below in a scratch
   folder, set its paths, and run it from the project root. Do not add files to the project during an
   audit. For plain CSS or server-rendered templates, use [Plain CSS](#plain-css).
2. **Read the token source,** so each hit can name the token it should use. If you skipped the scanner,
   check the token module and the base stylesheet by eye for rows 8a and 8b of the table below.
3. **Read the hits.** Skip definitions, tests and generated code. Look for the few shared components
   behind most of the count.
4. **Check misuse too,** which no scanner sees: a token whose format does not match its use
   (`hsl(var(--x))` around a hex), `accent` painted as a brand color, a token object given to `cn()`.

No tokens at all? Skip the scanner and report that once, with examples.

## What counts, and where it goes

| Id | Pattern | Goes to |
| --- | --- | --- |
| 1a | Palette class: `text-red-500` | Semantic color: `text-destructive` |
| 1b | Literal in brackets: `bg-[#1a1a2e]` | Token, or `bg-[var(--name)]` |
| 1c | Raw blur | Glass or blur token |
| 1d | `bg-white`, `text-black` | `bg-background`, `text-foreground` and so on. The most common reason dark mode breaks. Fine on photos and scrims |
| 1e | Quoted hex: SVG attributes, chart colors, constants | `currentColor`, `var(--chart-1)`, a token |
| 2 | Color literal in `style={…}` | A class, or `var()` |
| 3a | Off-scale spacing: `gap-[13px]` | Nearest step on the scale |
| 3b | `gap-4` or `gap-[var(--x)]` on a plain `div` | Layout primitive. Only where the project has them; otherwise `gap-4` is correct |
| 4, 5, 9 | Hand-made muted text, form error, spinner | The shared component. Only where one exists, or at three or more uses |
| 6, 7b | Font family, duration and easing utilities | Type and motion tokens. Only where the project has them |
| 7a | `transition-all` | Named properties |
| 8a | `@keyframes` in the token module | Base stylesheet |
| 8b | A component class built with `@apply` in the base stylesheet | The component. `@apply` on `*`, `body` or bare elements is correct: shadcn's install adds it |

**Often legitimate:** chart scales, third-party brand colors (keep them in one file), illustrations,
email templates and social images that cannot read CSS variables, the `theme-color` value.

**One use is enough.** A raw visual value is a finding the first time. The rule of three decides when
a repeated bundle becomes a component, not whether a raw color may stay.

## Severity and reporting

- Token findings are 🟡 when they break a theme or make changes risky, 🟢 when they are drift in one
  corner. They do not stop anyone finishing a task.
- If the pair misses its contrast threshold (`layer-1-tokens.md`), record that as an accessibility
  finding and rate it by effect. Do not file it twice.
- One finding per pattern: "raw palette colors in domain components", the first five locations, the
  total, and the token to use. A finding per line is noise.
- A missing scanner is part of the adoption finding, as its fix. It is not a defect for users.

## Building the scanner

For CI, or for a one-off run from a scratch folder. It exits 1 on hits, 2 when it found nothing to
scan or a search failed, so a wrong path cannot look clean. One line can match two checks. It is a
heuristic: it lowers drift and does not prove its absence.

```bash
#!/bin/bash
# Token scanner: React + Tailwind (v3 or v4). Needs ripgrep. Run from the project root.
CANDIDATES=(src/components src/app src/pages src/routes src/features app components pages)
TYPES='*.{ts,tsx,js,jsx}'                  # file types to scan; adapt
BASE_STYLESHEET=src/app/globals.css        # where :root / @theme live; adapt
THEME_MODULE=src/lib/design-tokens.ts      # optional typed token module; adapt
# Turn a group on only when the project has the thing it protects.
LAYOUT=0     # 1 when layout primitives (Stack, Inline, Grid) exist: check 3b
PATTERNS=0   # 1 when shared muted-text, form-error and spinner components exist: checks 4, 5, 9
ROLES=0      # 1 when typography and motion tokens exist: checks 6, 7b

DIRS=(); for d in "${CANDIDATES[@]}"; do [ -d "$d" ] && DIRS+=("$d"); done
[ ${#DIRS[@]} -gt 0 ] || { echo "token scan: none of the source directories exist" >&2; exit 2; }

# Files that define the system. Anchored to the path part of file:line:content.
EXEMPT='^[^:]*(globals\.css|design-tokens\.ts|themes\.ts|global-error\.tsx|/primitives/[^:]*|/ui/[^:]*\.tsx|\.(test|spec|stories)\.[jt]sx?):'
rg --files -g "$TYPES" "${DIRS[@]}" | sed 's/$/:/' | rg -qv "$EXEMPT" ||
  { echo "token scan: no files to scan (none, or all exempt), or ripgrep is missing" >&2; exit 2; }
scan() { # rg exits 1 for no match and 2 or more for a failed search
  local hits; hits="$(rg -nH --no-heading "$@" -g "$TYPES" "${DIRS[@]}")"
  [ $? -le 1 ] || return 2
  printf '%s\n' "$hits" | rg -v "$EXEMPT"
}
fail=0
check() { # check <id> <what to use instead> <rg arguments>
  local id="$1" fix="$2" out; shift 2
  out="$(scan "$@")"; [ $? -le 1 ] || { echo "token scan: check $id failed" >&2; exit 2; }
  [ -n "$out" ] || return 0
  fail=1; printf '\n[%s] use %s\n%s\n' "$id" "$fix" "$out"
}

P='(text|bg|border(-[trblxyse])?|ring|ring-offset|outline|divide|fill|stroke|decoration|accent|caret|placeholder|shadow|from|via|to)'
HUE='(slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)'
FN='(rgba?|hsla?|oklch|oklab)\([^v)]'   # a literal; hsl(var(--x)) is token-routed

check 1a "a semantic color token"        "\b$P-$HUE-[0-9]+"
check 1b "a token, or var() in brackets" "\b$P-\[[^]]*(#[0-9a-fA-F]{3,8}|$FN)"
check 1c "a glass or blur token"         "\b(backdrop-)?blur-(\[[0-9.]|xs|sm|md|lg|xl|2xl|3xl)"
check 1d "a surface or on-color token (white over a photo or scrim is fine)" "\b$P-(white|black)\b"
check 1e "a token or CSS variable"       "[\"'](#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8})[\"']"
check 2  "className or var()" -U         "style=\{([$]\{[^}]*\}|[^}])*(#[0-9a-fA-F]{3,8}|$FN)"
check 3a "a step on the spacing scale"   "\b(gap(-[xy])?|space-[xy]|[pm][trblxyse]?)-\[[0-9.]+(px|rem)"
check 7a "named transition properties"   "\btransition-all\b"
[ "$LAYOUT" = 1 ] &&
  check 3b "the layout primitive" --pcre2 "<div\s[^>]*className=[^>]*(space-[xy]|gap(-[xy])?)-(px|[0-9]|\[|\()"
if [ "$PATTERNS" = 1 ]; then
  check 4 "the shared muted-text component" "className=[\"']text-sm text-muted-foreground[\"']"
  check 5 "the shared form-error component" "text-xs\s[^\"']*text-destructive"
  check 9 "the shared spinner"              "\banimate-spin\b"
fi
if [ "$ROLES" = 1 ]; then
  check 6  "a typography token" "\bfont-(sans|serif|mono)\b"
  check 7b "a motion token"     "\bduration-[0-9]|\bease-(in|out|in-out|linear)\b"
fi

# 8. Cross-layer leaks, read from the system files themselves.
if [ -f "$THEME_MODULE" ]; then
  rg -nH '@keyframes' "$THEME_MODULE"
  case $? in 0) fail=1; echo "[8a] move @keyframes to the base stylesheet" ;; 1) ;; *) exit 2 ;; esac
fi
# @apply on *, html, body or a bare element is correct there; on a class selector it is a component.
if [ -f "$BASE_STYLESHEET" ]; then
  leak="$(awk '/\.[A-Za-z_-][^{;]*\{/ { c = 1 } c && /@apply/ { print FILENAME ":" FNR ":" $0 } /\}/ { c = 0 }' "$BASE_STYLESHEET")" || exit 2
  [ -n "$leak" ] && { fail=1; printf '\n[8b] move the class out of the base stylesheet\n%s\n' "$leak"; }
fi
exit $fail
```

- **Fit it to the project first:** paths, exemptions, prefixes for a custom palette, and the three
  switches. A check that flags idiomatic code gets the whole gate turned off.
- Vue, Svelte, Astro and templates: change `TYPES`; the class checks still apply.

## Gating CI on new hits

- **Existing hits:** fail on any new hit, not on a higher total, so fixing one violation cannot pay
  for adding another. Commit a baseline of hits without line numbers and shrink it as you fix:

  ```bash
  # CI step; the scanner above is scripts/token-scan.sh. Argument `record` writes the baseline.
  code=0; out="$(bash scripts/token-scan.sh)" || code=$?   # 1 means hits; CI shells stop on a bare failure
  [ $code -le 1 ] || exit 2
  hits="$(printf '%s\n' "$out" | sed -nE 's/^([^:]+):[0-9]+:[[:space:]]*/\1:/p')" || exit 2
  [ $code -eq 0 ] || [ -n "$hits" ] || exit 2              # the scanner reported hits, none were read
  now="$(printf '%s\n' "$hits" | LC_ALL=C sort)" || exit 2
  [ "$1" = record ] && { printf '%s\n' "$now" > token-baseline.txt; exit; }
  [ -f token-baseline.txt ] || exit 2
  new="$(printf '%s\n' "$now" | LC_ALL=C comm -13 token-baseline.txt -)" || exit 2
  [ -z "$new" ] || { printf 'new token violations:\n%s\n' "$new"; exit 1; }
  ```
- **After changing a check,** run the self-test in `scanner-fixtures/README.md`. It runs the real
  script, exemptions included, against known-good and known-bad lines.

## Plain CSS

For projects styled with plain CSS or server-rendered templates: search stylesheets and templates for
raw color and spacing values outside the token file. This command is a rough start: it prints stylesheet
lines that contain a hex, `rgb`, `hsl` or `oklch` value. It is not exact. Named colors and other color
functions are missed, and some hits are a variable's definition or a value built from one, so read
each hit and decide whether it is a raw value used directly.

```bash
grep -rnE --include='*.css' --include='*.scss' --exclude-dir=node_modules -e '#[0-9a-fA-F]{3,8}([^0-9a-zA-Z_-]|$)|(rgba?|hsla?|oklch)\([^v)]' .
```

An id selector made only of hex letters (`#add`, `#feed`) also matches; skip those by eye.

## Exemptions

Files that define the system may hold raw values: the base stylesheet, the token module, theme files,
base components and layout primitives, and error pages that render without the stylesheet
(`global-error.tsx`).

Exempt from the scanner is not exempt from the standard. Base components still take their colors from
custom properties; read them once by hand. "Too complex to fix now" is not a reason to exempt a file:
leave it counted.
