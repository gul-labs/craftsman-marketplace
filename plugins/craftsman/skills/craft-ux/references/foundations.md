# Foundations: discovery and stack fit

Read this first when you audit a project or build in one you do not know. It says what to look for
and which checks fit the stack.

## Contents

- [Discover before you judge](#discover-before-you-judge)
- [Which checks fit this stack](#which-checks-fit-this-stack)
- [Native apps: React Native and Expo](#native-apps-react-native-and-expo)
- [Server-rendered templates: Rails, Django, Laravel](#server-rendered-templates-rails-django-laravel)
- [Standing opinions](#standing-opinions)

---

## Discover before you judge

Extend what exists; do not add a parallel system. The project owns names and paths, this skill owns
method and standard.

| Look for | Where |
| --- | --- |
| Tokens | Tailwind v4: `@theme` or `@theme inline` in the CSS entry file. v3: `tailwind.config.*`. Otherwise `:root` custom properties, a `theme.ts` or a `design-tokens.ts` |
| Component library | `components.json` (shadcn: its style and base library), `package.json` (`@base-ui/react`, `@radix-ui/*` or `radix-ui`, `react-aria-components`, Mantine, Chakra, MUI) |
| Variants | `class-variance-authority`, `tailwind-variants` |
| Layout primitives | Components named `Stack`, `Inline`, `Box`, `Grid` |
| Page shell | Root and nested layouts: where `<main>`, navigation and footer live |
| Enforcement | A token or lint script in `package.json`, hooks or CI |
| Direction | A brand guide, design file or notes such as `DESIGN.md` |

A token layer that is only CSS is complete. Do not ask for a typed module beside it. "None, and none
expected on this stack" is a normal result.

Three different findings hide behind "no design system": no tokens at all, tokens that exist but are
bypassed, and tokens used wrongly. Say which one it is.

## Which checks fit this stack

| Check | Web app (React, Vue, Svelte) | Server templates | Native app |
| --- | --- | --- | --- |
| Data states, forms, copy, destructive actions | Yes | Yes | Yes |
| Contrast, target size, names, reduced motion | Yes | Yes | Yes, native APIs |
| Token adoption | Yes | CSS variables | Theme file |
| Default look, cards, hierarchy | Yes | Yes | Yes, per screen |
| Sweep in `review-protocol.md` | Yes | Yes | N-A, use the one below |
| Landmarks, skip link, `lang`, `color-scheme` | Yes | Yes | N-A |
| `web-interface-guidelines.md` | Yes | Yes, minus React and hydration rules | N-A |
| Hydration | Server-rendered JavaScript only | N-A | N-A |
| Live audit | Browser | Browser | Simulator or device |

## Native apps: React Native and Expo

Run this from the project root, then read the hits:

```bash
r() { grep -rnE --include='*.tsx' --include='*.jsx' --exclude-dir=node_modules -e "$1" . ; }
# files that have $1 but never $2
lacks() { grep -rlE --include='*.tsx' --include='*.jsx' --exclude-dir=node_modules -e "$1" . |
  while IFS= read -r f; do grep -qE -e "$2" "$f" || echo "$f: $1 without $2"; done; }
r "[\"']#[0-9a-fA-F]{3,8}[\"']"                                  # colors outside the theme file
r 'allowFontScaling=\{false\}'                                   # ignores the user's text size
lacks '<(Pressable|Touchable[A-Za-z]+)' 'accessibilityRole|role='
lacks '<(Pressable|Touchable[A-Za-z]+)' 'accessibilityLabel|aria-label|<Text'
lacks '<(FlatList|SectionList|FlashList)' 'ListEmptyComponent'
```

- **Names and roles:** each touchable has `accessibilityRole` and a name (visible text or
  `accessibilityLabel`); toggles expose `accessibilityState`.
- **Target size:** 44×44 pt on iOS, 48×48 dp on Android. `hitSlop` counts.
- **Text size:** layouts survive the largest system font. Cap with `maxFontSizeMultiplier` where
  space is tight instead of turning scaling off.
- **Color:** theme values, not hex in `StyleSheet.create`. If dark mode is supported, screens read
  `useColorScheme` or the theme.
- **Motion:** `AccessibilityInfo.isReduceMotionEnabled()` or Reanimated's `useReducedMotion()`.
- **States:** lists have `ListEmptyComponent`; pull to refresh shows its state; the app says when it
  is offline.
- **Layout:** safe-area insets on every screen; the keyboard does not cover the focused field.
- **Legal links and privacy choices:** in settings, since there is no footer.

For the live stage use the simulator with VoiceOver or TalkBack. Without one, mark visual items
unverified.

## Server-rendered templates: Rails, Django, Laravel

- States: each list template has its empty branch, form errors render next to their fields and keep
  what was typed, and 404 and 500 pages are designed.
- Labels use `for`, not `htmlFor`. In a wizard, Next is a submit button. Full page loads are normal
  here, not a finding.
- Tokens are CSS custom properties. Search stylesheets and templates for raw color and spacing values
  outside the token file (`token-audit.md` → Plain CSS).
- `<main>`, `lang` and the skip link belong in the base layout. Check the static error pages too, since
  they usually bypass it.
- With Turbo or htmx, check that swapped content announces itself and that focus is not lost.

## Standing opinions

Defaults that hold unless the user or the project decided otherwise:

- Colors, shadows and motion timing come from tokens, so a theme change is one edit.
- Data views show loading, empty and error. Accessibility and phones are part of the first version,
  not a later sweep.
- Say what a destructive action will do, or make it reversible.
- Extract a shared component or a composed token at the third use. Duplication is cheaper than the
  wrong abstraction.
- Audit what exists; do not ask for a rewrite or another library.
- A popular font, hue or card grid is not a defect in itself. The one exception is the default-look
  check in `anti-patterns.md`.
