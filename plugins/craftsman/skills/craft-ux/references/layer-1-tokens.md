# Layer 1: tokens

The values everything above is built from: spacing, type, color, radius, shadow, icons, target size,
breakpoints. Judge a project against **its own scale**; Tailwind's default scale counts as one. The
example scales here are for a project that has none. Finding hardcoded values is `token-audit.md`.

Choosing a palette, a typeface or a mood is direction work (`SKILL.md` → Visual direction). This
file covers what any choice has to supply to ship.

## Contents

- [Color](#color): contrast
- [Roles and state pairs](#roles-and-state-pairs)
- [Token format](#token-format)
- [Spacing and alignment](#spacing-and-alignment)
- [Typography](#typography)
- [Radius, shadow, icons](#radius-shadow-icons)
- [Target size](#target-size)
- [Responsive behavior](#responsive-behavior)
- [Themes](#themes)

---

## Color

### Contrast (WCAG 2.2 AA)

| Element | Minimum |
| --- | --- |
| Normal text, placeholders included | 4.5:1 |
| Large text (24 px and up, or 18.66 px bold and up) | 3:1 |
| Borders and icons needed to identify a control or state, and focus indicators the app styles itself (the browser's own unmodified ring is exempt from this ratio, though hiding or clipping it is still a finding where nothing else marks the focus; a text field whose caret shows where focus is needs no ring ratio; a library's ring: a contrast finding only where a browser measurement shows it under 3:1 and nothing else marks the focus, never from source alone, as the stock-ring row in `review-protocol.md` says) | 3:1 against what is next to them |

Below the threshold is an accessibility finding. It is 🔴 when text the main task needs (the main action's label, a field label, an error message) is under 3:1,
otherwise 🟡 (a focus indicator follows its own row in `review-protocol.md`: 🔴 where a keyboard user
cannot complete sign-in, checkout or the main action). Inactive controls and decoration are exempt. A stock library style read from source only
is not reported at those levels: measure it in a browser, or mark it `inferred` at 🟢 (a stock focus
ring: measured, or no finding).

**Measure; do not judge by eye or by a lightness number.** With a running app, use the axe scan in
`live-audit.md` for text; it does not check control edges, icons or focus indicators. For those, and
from source, resolve the color pairs and compute them. Save this in a scratch folder:

```js
// contrast.mjs (Node 18+, no packages): node contrast.mjs <text> <background> [surface under it]
// e.g. "#6b7280" "oklch(0.985 0 0)"; with a tint: "#b91c1c" "oklch(0.58 0.24 27 / 10%)" "#ffffff"
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const num = (v, full) => parseFloat(v) * (v.endsWith("%") ? full / 100 : 1); // full = what 100% means
const toLinear = (s) => {
  if (s.startsWith("#")) {
    const h = s.length < 6 ? s.replace(/[^#]/g, "$&$&") : s;
    return [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  }
  const [x, y, z] = s.match(/[\d.]+%?/g);
  if (s.startsWith("rgb")) return [x, y, z].map((v) => lin(num(v, 255) / 255));
  if (s.startsWith("hsl")) { // hsl(221 83% 48%)
    const S = parseFloat(y) / 100, L = parseFloat(z) / 100, a = S * Math.min(L, 1 - L);
    return [0, 8, 4].map((n) => { const k = (n + parseFloat(x) / 30) % 12;
      return lin(L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); });
  }
  const L = num(x, 1), C = num(y, 0.4), H = (parseFloat(z) * Math.PI) / 180; // oklch
  const a = C * Math.cos(H), b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const t = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * t,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * t,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * t].map((c) => Math.min(1, Math.max(0, c)));
};
const alpha = (s) => {
  if (s.startsWith("#")) return parseInt(s.length === 9 ? s.slice(7) : s.length === 5 ? s[4] + s[4] : "ff", 16) / 255;
  const v = s.match(/[\d.]+%?/g)[3] ?? "1";
  return parseFloat(v) / (v.endsWith("%") ? 100 : 1);
};
const enc = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const over = (s, under) => toLinear(s).map((c, i) => lin(alpha(s) * enc(c) + (1 - alpha(s)) * enc(under[i])));
const [fg, bg, surface] = process.argv.slice(2);
const known = /^(#([\da-fA-F]{3,4}|[\da-fA-F]{6}|[\da-fA-F]{8})|(rgb|hsl)a?\([\d.%,\s/]+\)|oklch\([\d.%\s/]+\))$/;
for (const c of process.argv.slice(2)) if (!known.test(c)) throw new Error("not supported, convert it to hex: " + c);
if (!bg) throw new Error("give two colors: foreground, background, and optionally the surface under it");
if (alpha(surface ?? bg) < 1) throw new Error("the last color must be opaque: add or blend the surface under it");
const back = surface ? over(bg, toLinear(surface)) : toLinear(bg);
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const [hi, lo] = [lum(over(fg, back)), lum(back)].sort((p, q) => q - p);
const ratio = (hi + 0.05) / (lo + 0.05); // compared unrounded, as WCAG asks; printed cut off, not rounded
console.log(`${Math.floor(ratio * 100) / 100}:1`, ...[4.5, 3].map((min) => `| ${ratio >= min ? "meets" : "BELOW"} ${min}:1`));
```

A half-transparent color is blended with what is under it before measuring. The script does that:
give a tinted background's own surface as a third color.

**What to measure:** body and muted text on every surface it appears on, button labels at rest and on
hover, links, placeholders, badges and alerts, input borders. Repeat for each theme: contrast belongs
to a pair of resolved colors, so a pair that works in light mode says nothing about dark mode.

APCA (Lc) values can inform a design but do not show WCAG conformance. Report the WCAG 2.2 ratio.

## Roles and state pairs

Skip this part when the project has no color tokens, and report the missing system instead.

| Role | Job |
| --- | --- |
| `background` | The page |
| `card`, `popover` | A group above the page, with its own foreground |
| `muted` | Quiet surface or secondary text |
| `accent` | Hover and highlight fill for menu items and quiet buttons |
| `primary` | The strong action, with its own foreground |
| `border` | Decorative separation. Need not reach 3:1 |
| `input` | The edge that identifies a control. Must reach 3:1 when nothing else shows where it is |
| `ring` | Keyboard focus |

- In shadcn-style systems `accent` is a hover fill, not a second brand color. Painting it with a
  saturated brand color turns every menu hover loud. Give the brand color its own role.
- Every surface that carries text has a foreground pair, in every state: rest, hover, pressed,
  selected, and success, warning and error in each theme.
- Selected differs from hover and has a cue besides color.
- Do not build hover fills or secondary text from opacity without measuring the blended result.

## Token format

The stored value has to match how it is used. Both of these are valid; mixing them is not:

```css
--primary: oklch(0.546 0.245 262.9); /* used as: background: var(--primary) */
--primary: 221 83% 48%;              /* used as: background: hsl(var(--primary)) */
```

A hex or `oklch()` value inside `hsl(var(--primary))` is invalid, and the color silently disappears.

## Spacing and alignment

- One scale based on 4 px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96. Small optical corrections of
  1 or 2 px are fine; an icon beside text often needs one.
- Space inside a group is smaller than space between groups. The same relationship gets the same
  space everywhere.
- Edges line up. Titles, prices and buttons align across cards that sit side by side.
- Report off-scale spacing once per pattern, not once per element.

## Typography

- Defined roles (display, heading, body, small, label), each with size, weight, line height and
  tracking. Example sizes for a project with none: 12, 14, 16, 18, 20, 24, 32, 40, 56 px.
- Body text is at least 16 px on phones, with line height near 1.5 and lines of 45 to 75 characters.
- Large text gets tighter leading and slightly negative tracking (about -0.02em); body stays near 0.
- `text-wrap: balance` on headings, `pretty` on body, tabular numerals in columns of numbers.
- Real characters: `…`, “ ”, and `&nbsp;` in `10&nbsp;MB`. Leave code alone.
- Truncated text has a way to read the rest.
- Load only the weights in use, with `next/font` or `font-display: swap`, under a license that allows
  it. Fonts served from another company's servers send visitors' IP addresses there: name that for
  `craft-compliance`.

## Radius, shadow, icons

- Peers share a radius. A nested corner is about the outer radius minus the gap.
- One elevation scale, stronger for overlays. In dark themes, surface and edge contrast do the work;
  black shadows vanish.
- One icon set, one stroke weight, sizes matched to the text (16 inline, 20 in buttons, 24 alone).
  An existing Lucide, Phosphor or Heroicons set is fine; a mix is the finding.

## Target size

- **Floor: 24×24 CSS px** (WCAG 2.2 AA, 2.5.8), or enough space around a smaller one that a
  24 px circle centred on it touches no other target and no other small target's circle. Exempt: links inside a sentence, a control the browser draws unstyled, a
  target with an equivalent that meets the floor on the same page, and a size the content needs (a map
  pin). Below the floor is a 🟡 finding.
- **Aim, when building: 44×44 for main actions on touch.** An audit does not report a target of 24 px
  or more.
- Padding or a pseudo-element can enlarge the target without changing how it looks.

## Responsive behavior

- Layouts restructure at breakpoints rather than shrink. Use the project's breakpoints; Tailwind's
  are 640, 768, 1024, 1280 and 1536 px.
- No sideways page scroll at 320 px. Fix the child that overflows (often a fixed pixel width); do not
  clip the page.
- Nothing disappears on phones without another way to reach it.
- Focused inputs are at least 16 px, or iOS zooms the page.
- Edge-to-edge layouts respect `env(safe-area-inset-*)`.
- Multi-column layouts use CSS Grid, not percentage arithmetic.

## Themes

- Dark mode is a designed set of pairs, not inverted lightness. A site with one theme does not need a
  second one.
- `color-scheme` on `<html>` matches the active theme, so native inputs and scrollbars follow. Use
  `light dark` only when both exist.
- `<meta name="theme-color">` follows the page background. Native `<select>` gets an explicit
  background and text color.
- Colors come from tokens, so `bg-white`, `text-black` and scattered `dark:` overrides are the usual
  reason dark mode is unreadable.
- Switch themes at once or together. A card that fades while its text flips is unreadable in between.
