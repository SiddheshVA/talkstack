# TalkStack design system

The tokens live in `frontend/src/styles/globals.css` (CSS variables, exposed as Tailwind classes).
Live reference: run the frontend and open **/dev** (all components) and **/dev/orb** (voice orb).

## Feel

Warm, confident, calm: a safe place to make mistakes while speaking. A polished product, not a template.

- Paper and ink, not a dark tech dashboard. Colour is used sparingly and always means something.
- Corrections are gentle: "what you said → a better way", never red-pen shaming.
- Avoid: purple/violet gradients, glassmorphism, robot or AI-brain imagery, neon glows, stock "AI sparkle" everywhere.

## Colour

Every colour is a token with a real light and dark value (dark mode is designed, not inverted).
Use the Tailwind class, never a raw hex value in components.

| Role | Token / class | Light | Dark | Use |
| --- | --- | --- | --- | --- |
| Page | `bg-background` | `#FAF7F2` paper | `#121417` | Page background |
| Card | `bg-surface` | `#FFFFFF` | `#1A1D22` | Cards, inputs, popovers |
| Muted surface | `bg-surface-muted` | `#F3EEE6` | `#22262C` | Hover, secondary buttons, tracks |
| Text | `text-foreground` | `#14161A` ink | `#F3EEE6` | Body and headings |
| Secondary text | `text-muted-foreground` | `#5B5F66` | `#A7ABB3` | Descriptions |
| Captions | `text-subtle-foreground` | `#6B6F77` | `#8B9099` | Hints, placeholders, timestamps |
| Speaking / mic | `bg-coral`, `text-coral-strong` | `#FF5A36` / `#C2381A` | `#FF6A47` / `#FF8466` | The user is speaking, mic buttons |
| Success / coach | `bg-teal`, `text-teal-strong` | `#0F9D8A` / `#0B7A6B` | `#2BC4AE` / `#4FD3BF` | Correct answers, the AI speaking |
| Streak | `bg-amber`, `text-amber-strong` | `#F59E0B` / `#A15C07` | `#F7B84A` / `#F7C46A` | Streaks, and filler-word notes |
| Error | `text-danger`, `bg-danger-soft` | `#C0362C` | `#FF7A70` | Errors, destructive actions |
| Info | `text-info`, `bg-info-soft` | `#2F5FB3` | `#8FB3F2` | Neutral notices |

Each brand colour has three steps: the fill (`coral`), a text shade (`coral-strong`) and a tint (`coral-soft`).

**Meaning is fixed:** coral = *you* are speaking; teal = success or the *coach* is speaking; amber = streak, plus the small filler-word notes in a conversation (a gentle nudge, never an error).

### Buttons: coral for speaking, ink for everything else

- **Coral** (`variant="coral"`, ink text) is for the primary *speaking* action on a screen: start a
  conversation, start an interview, start the level test, the microphone. If the button leads to the user
  talking, it is coral. At most one coral button per view.
- **Ink** (`variant="primary"`) is the main *neutral* action: continue, save, finish, sign up, go to the dashboard.
- **Outline / ghost** for secondary actions next to either (e.g. "Practise today's words" beside "Start a
  5-min conversation").

### CEFR levels

Cool to warm as the level rises. Every badge shows the code (A1…C2) and has the name for screen readers, so colour never carries the meaning alone.

| Level | Name | Class | Light | Dark |
| --- | --- | --- | --- | --- |
| A1 | Beginner | `level-a1` | slate `#4F5560` | `#C3C8D1` |
| A2 | Elementary | `level-a2` | blue `#1E5FA8` | `#8DBAF0` |
| B1 | Intermediate | `level-b1` | teal `#0B6E62` | `#5FD6C3` |
| B2 | Upper intermediate | `level-b2` | green `#3F6B12` | `#A9D671` |
| C1 | Advanced | `level-c1` | amber `#8A4B05` | `#F3BD6A` |
| C2 | Proficient | `level-c2` | brick `#A62D14` | `#FF9A80` |

### Charts

`chart-1` coral, `chart-2` teal, `chart-3` amber, `chart-4` blue, `chart-5` grey. Use them in this order, and give every series a label (not colour alone).

### Contrast (WCAG AA)

Measured, not estimated. Light / dark:

- Body text on paper: 17:1 / 16:1. Muted text: 6.0:1 / 8.0:1. Captions: 4.7:1 / 5.7:1
- `*-strong` text on paper and on its own `*-soft` tint: ≥ 4.5:1 in both modes
- CEFR badge text on its tint: ≥ 5.4:1 / ≥ 7.4:1
- Ink text on a coral button: 5.8:1 (white on coral fails AA, so coral buttons use ink text)
- Form control borders (`--input`): 3.7:1 / 3.8:1 against the surface (WCAG 1.4.11)
- In light mode the coral and amber *fills* are under 3:1 on paper. They are decoration and always come with a label or value (button text, the number inside a progress ring). Never use them as the only signal, and never as text colour. Use `*-strong` for text.

## Typography

| Use | Font | Class |
| --- | --- | --- |
| Headings | Bricolage Grotesque (variable) | `font-heading` (automatic on h1–h4) |
| Body, UI | Inter (variable) | `font-sans` (default) |
| Scores, levels, timestamps, numbers | JetBrains Mono (variable) | `text-data` (mono + tabular figures) |

Fonts are self-hosted with `@fontsource-variable`: woff2 only, `font-display: swap`, split by `unicode-range` so only the Latin files download. No Google Fonts request.

Scale: `text-sm` 14 / `text-base` 16 (body) / `text-lg` 18 / `text-2xl` 24 (section) / `text-4xl` 36 (page title) / `text-5xl` 48 (hero). Headings use `tracking-tight` and `text-balance`.

## Spacing, shape, depth

- Spacing on the 4px grid (Tailwind's default scale): 4 / 8 / 12 / 16 / 24 / 32 / 40 / 64. Prefer multiples of 8 between blocks.
- Radius: `--radius` 14px. Cards `rounded-2xl`, buttons and inputs `rounded-xl`, badges `rounded-full`.
- Shadows are warm and soft (ink-tinted): `shadow-xs` controls, `shadow-sm` cards, `shadow-md` floating cards, `shadow-lg` dialogs and the orb.
- Borders: `border-border` for dividers and cards, `border-input` for form controls.

## Motion

Framer Motion, subtle and quick: 150–250 ms for UI, ease `ease-out-soft` (`cubic-bezier(0.22, 1, 0.36, 1)`).
Motion explains a change (enter, exit, progress). It is never decoration that loops, except the voice orb.

Reduced motion is respected in three places:

1. `<MotionConfig reducedMotion="user">` in `main.tsx` turns off transform animations
2. A global CSS rule shortens all CSS animations and transitions
3. `VoiceOrb` checks `useReducedMotion()`: the orb holds still and only its colour changes

## Components

UI primitives in `src/components/ui/` (shadcn/ui on Radix, restyled with the tokens) and app components in `src/components/shared/`.

| Component | Notes |
| --- | --- |
| `Button` | Variants `primary` (ink, neutral main action), `coral` (primary speaking action: start conversation / interview / level test, mic; see Buttons), `secondary`, `outline`, `ghost`, `destructive`, `link`. Sizes `sm` `md` `lg` `icon` `icon-sm`. `loading` shows a spinner, keeps the width, sets `aria-busy` |
| `Input` + `Field` | `Field` wires the label, hint and error (`aria-invalid`, `aria-describedby`). Errors show an icon and text, not just a red border |
| `FormError` | Form-level error with `role="alert"` |
| `Card` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` |
| `Badge` | `neutral`, `outline`, `coral`, `success`, `streak`, `danger`, `info` |
| `LevelBadge` | A CEFR level with its colour; `showName` adds "Upper intermediate"; `null` shows "No level yet" |
| `StatTile` | Label, big mono value, unit, optional icon (tone `neutral`/`coral`/`teal`/`amber`) and hint |
| `ProgressRing` | 0–100 with `role="progressbar"` and a required `label`; animates in |
| `EmptyState` | Icon, title, description, optional action. Encouraging, never blaming |
| `Skeleton` | Loading placeholder; give the container `aria-busy` |
| Toast | `toast()` from `sonner`; `<Toaster />` is mounted once in `main.tsx` |
| `Dialog` | Radix dialog: focus trap, Esc to close, labelled close button |
| `CorrectionCard` | "You said" (struck through) → better version, with an optional note. "You said" text uses `.text-before`: ink at 80% with a solid danger-coloured strike (≥ 9:1 in both modes), never grey-on-grey, because the learner has to read it |
| `AnswerInput` | Speak or type an answer: coral mic button driving the VoiceOrb, live transcript, editable text, type-instead toggle (remembered), character count with a gentle minimum hint, fallback when the browser has no speech recognition |
| `VoiceOrb` | See below |

### VoiceOrb

The signature element. States: `idle` (ink warmed with a touch of coral, cream-peach in dark mode; slow breathing), `listening` (coral, the user speaks), `thinking` (ink with a rotating teal arc), `speaking` (teal, the coach speaks).
Pass `level` (0–1, e.g. from `useMicLevel()`) to make the core follow the live microphone volume.
It has `role="img"` with a state label and a polite live region, so screen readers hear state changes.

## Accessibility checklist

- Every interactive element is reachable and usable by keyboard; focus is always visible (2px `ring` outline, offset 2px)
- Icon-only buttons have `aria-label`; decorative icons have `aria-hidden="true"`
- Colour is never the only signal (levels show codes, errors show text and an icon)
- Text contrast ≥ 4.5:1, control borders and meaningful graphics ≥ 3:1 (see Contrast)
- Respect `prefers-reduced-motion` (see Motion)
- Tap targets at least 40px (`md` buttons, 44px inputs)
