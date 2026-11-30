# Rakkoon Design System

The Rakkoon logo sets the look: a friendly raccoon drawn in thick, rounded shapes. It is charcoal, purple-grey and cream, with two small accents: a yellow "spark" and a pink tongue. Design every screen as if the raccoon drew it. That means soft, round and warm, with one bright accent at a time.

This document replaces the old "ChatBubble" green system that is described in `apps/web/src/styles/theme.css` and `apps/mobile/src/lib/theme.ts`.

---

## 1. Brand principles

1. **Friendly before clever.** Use round corners, chunky type and short sentences. The raccoon smiles, and the UI should too.
2. **Charcoal holds it together.** Use dark ink for text, primary buttons and outlines, the same way the logo's outline holds the drawing together.
3. **One spark per screen.** Yellow marks the one thing to do next, such as the main CTA, today's streak or a "new" dot. If everything sparkles, nothing does.
4. **Warm, not white.** Backgrounds are cream (`#FFF8EC`), not pure white. Pure white is only for cards that sit on top of cream.
5. **The mascot is a guide.** Rakkoon appears in empty states, celebrations, onboarding and errors. It does not appear on every screen or on dense data screens.

---

## 2. Color

### 2.1 Brand palette (sampled from the logo)

| Name | Hex | Where it comes from in the logo | Use |
|---|---|---|---|
| Ink | `#2B2A33` | Outline, mask, stripes, wordmark | Text, primary buttons, icons, outlines |
| Fur | `#8E8696` | Head and body grey | Illustrations and decorative fills only. **Not for text** (3.3:1) |
| Fur Light | `#B4AAB8` | Light tail stripes | Dividers on dark backgrounds, inactive chips |
| Cream | `#FFF8EC` | Face, belly, sticker border | App background |
| Spark | `#FDB913` | Yellow "hi!" marks | Main CTA fill, streaks, XP, highlights |
| Blush | `#F26B7A` | Tongue | Hearts, likes, games, celebration confetti |

### 2.2 Semantic tokens: Day (default)

| Token | Hex | Contrast | Notes |
|---|---|---|---|
| `bg` | `#FFF8EC` | — | Cream page background |
| `surface` | `#FFFFFF` | — | Cards, sheets, inputs |
| `surface-raised` | `#F4EEE3` | — | Pressed or hovered cards, chat "received" bubbles |
| `line` | `#E9E1D3` | — | Borders, dividers |
| `fg` | `#2B2A33` | 13.4:1 on cream | Headings and body text |
| `fg-2` | `#5E5866` | 6.5:1 on cream | Secondary text |
| `fg-3` | `#6B6474` | 5.7:1 on white | Meta text, captions, 12px and above |
| `primary` | `#2B2A33` | — | Primary button fill (ink) |
| `on-primary` | `#FFFFFF` | 14.2:1 | Text on the primary button |
| `accent` | `#FDB913` | — | Spark CTA fill, progress fill, streak flame |
| `on-accent` | `#2B2A33` | 8.2:1 | Text and icons on Spark. **Never use white on yellow** |
| `accent-fg` | `#8A5E00` | ≥4.5:1 on cream | Yellow-family text, such as "+20 XP". Spark itself fails as text |
| `accent-soft` | `#FFF0C2` | — | Spark-tinted chips and badges |
| `blush` | `#F26B7A` | — | Fill only |
| `blush-fg` | `#C9304A` | 5.0:1 on cream | Pink text and links in the games area |
| `blush-soft` | `#FDE3E6` | — | Pink-tinted chips |
| `success` | `#1F8A4C` | — | Correct answer, "saved" |
| `success-soft` | `#DDF3E5` | — | Correct-answer background |
| `danger` | `#D92D20` | — | Wrong answer, destructive actions |
| `danger-soft` | `#FDE4E1` | — | Error background |
| `link` | `#2B2A33` + underline | — | Links are ink with an underline, not blue |
| `ring` | `#2B2A33` | — | Focus ring: 2px, with a 2px offset |
| `scrim` | `rgb(43 42 51 / 0.4)` | — | Modal backdrop |
| `chat-sent` | `#FDB913` (text `#2B2A33`) | — | The user's own messages |
| `chat-received` | `#F4EEE3` (text `#2B2A33`) | — | Coach messages |

### 2.3 Semantic tokens: Night

Night is a warm charcoal taken from the logo's ink, not a cold blue-black.

| Token | Hex | Notes |
|---|---|---|
| `bg` | `#1A1920` | |
| `surface` | `#24232C` | |
| `surface-raised` | `#2F2D38` | |
| `line` | `rgb(255 255 255 / 0.08)` | |
| `fg` | `#F4EEE3` | 15.1:1 |
| `fg-2` | `#B4AAB8` | 7.8:1 |
| `fg-3` | `#A59CAA` | |
| `primary` | `#F4EEE3` | Primary buttons turn cream at night |
| `on-primary` | `#1A1920` | |
| `accent` | `#FDB913` | Spark stays the same (10:1 on bg) |
| `on-accent` | `#2B2A33` | |
| `accent-fg` | `#FDB913` | Spark passes as text at night |
| `blush-fg` | `#FF8A97` | 7.8:1 |
| `success` | `#4ADE80` | |
| `danger` | `#F87171` | |
| `ring` | `#FDB913` | |
| `chat-sent` | `#F4EEE3` (text `#1A1920`) | |
| `chat-received` | `#2F2D38` | |

### 2.4 Activity group colors

Each activity group gets one tint, so users learn where they are at a glance:

| Group | Fill | Soft background | Text |
|---|---|---|---|
| Speak (coach, JAM, interview, role-play) | Spark `#FDB913` | `#FFF0C2` | `#8A5E00` |
| Games (word chain, tongue twister) | Blush `#F26B7A` | `#FDE3E6` | `#C9304A` |
| Tests (placement, quiz) | Fur `#8E8696` | `#EEEAF0` | `#5E5866` |
| Daily (daily word, mistakes) | Ink `#2B2A33` | `#F4EEE3` | `#2B2A33` |

### 2.5 Contrast rules

- Body text must reach at least 4.5:1, and large text (24px+, or 18.5px bold) at least 3:1. The ratios in the tables above were checked.
- Spark yellow and Fur grey are **never** text colors on light backgrounds.
- On Spark, Blush or Fur fills, put ink text and icons (`#2B2A33`).

---

## 3. Typography

The wordmark uses a heavy, rounded geometric sans, so the type should match it.

| Role | Font | Weights |
|---|---|---|
| Display and headings | **Fredoka** (Google Fonts) | 600, 700 |
| Body and UI | **Nunito** (Google Fonts) | 400, 600, 700, 800 |

Both fonts are free. Web loads them with `next/font/google`, and mobile with `@expo-google-fonts/fredoka` and `@expo-google-fonts/nunito`. They replace Inter and Instrument Serif. The italic serif accent no longer fits the brand.

### Type scale

| Token | Size / line height | Font | Use |
|---|---|---|---|
| `display` | 40 / 44 | Fredoka 700 | Landing hero, celebration screens |
| `h1` | 28 / 34 | Fredoka 700 | Screen titles |
| `h2` | 22 / 28 | Fredoka 600 | Section titles, card titles |
| `h3` | 18 / 24 | Nunito 800 | Sub-sections, list headers |
| `body-lg` | 17 / 26 | Nunito 600 | Lesson content, chat messages |
| `body` | 15 / 22 | Nunito 400 | Default text |
| `label` | 14 / 20 | Nunito 700 | Buttons, tabs, chips |
| `caption` | 12 / 16 | Nunito 600 | Meta text, timestamps (`fg-3` only) |

Rules:
- Use sentence case everywhere. Never use all-caps or tracked-out labels.
- Use Fredoka only at 18px and above. It gets mushy at small sizes.
- Numbers such as scores, XP and streaks use Fredoka 700 with tabular figures (`font-variant-numeric: tabular-nums`).

---

## 4. Shape, spacing, depth

The logo is a sticker: thick outline, cream border, soft shadow. The UI borrows that sticker feel.

### Radius

| Token | Value | Use |
|---|---|---|
| `r-sm` | 10px | Chips, small badges, inputs |
| `r-md` | 16px | Buttons |
| `r-lg` | 24px | Cards, sheets |
| `r-full` | 999px | Pills, avatars, the record button |

### Spacing

Use a 4px base: `4, 8, 12, 16, 20, 24, 32, 40, 56`. Screen side padding is 20px on mobile and 32px on web. Cards have 20px of internal padding.

### Borders and shadows

- Cards have a 1.5px `line` border and **no** shadow at rest.
- The **sticker shadow** is for the one hero card per screen, and for primary and Spark buttons: `0 4px 0 0 #2B2A33` on light backgrounds (a solid offset, like a raised sticker). When pressed, move the element down 4px and remove the shadow.
- Pop-overs and sheets use `0 16px 40px rgb(43 42 51 / 0.18)`.
- At night the sticker shadow becomes `0 4px 0 0 #000000`.

---

## 5. Components

### Buttons

| Variant | Fill | Text | Border | Use |
|---|---|---|---|---|
| Primary | `primary` (ink) | `on-primary` | none | The default main action |
| Spark | `accent` | `on-accent` | 2px ink | **One per screen**: "Start", "Continue", "Record" |
| Secondary | `surface` | `fg` | 2px `line` | Secondary actions |
| Ghost | transparent | `fg` | none | Tertiary actions, "Skip" |
| Danger | `danger` | white | none | Delete or reset |

Buttons are 52px tall on mobile and 44px on web, with `r-md` corners, `label` type and 20px horizontal padding. Primary and Spark buttons use the sticker shadow and the press-down animation.

### Cards

Cards are a `surface` fill with an `r-lg` radius, a 1.5px `line` border and 20px padding. An activity card has a 44px icon tile on the left that uses the group's soft background and fill-colored icon, a title in `h2`, and one line of `fg-2`.

### Chips and badges

Chips use `r-sm`, `label` type, 6×12 padding and a soft background with the matching `-fg` text. The streak badge is a Spark fill, ink text and a flame icon.

### Inputs

Inputs are 48px tall with a `surface` fill, a 1.5px `line` border and an `r-sm` radius. The focus state is a 2px `ring`. The error state uses a `danger` border plus a message beneath it, never color alone.

### Progress

The track is `line` and the fill is `accent` (Spark), 10px tall with an `r-full` radius. XP and level bars use the same style.

### Record button (the core interaction)

- It is 76px, round, with an ink fill and a white mic icon, and it uses the sticker shadow.
- While **recording**, the fill switches to Spark, the icon turns ink, and a soft Spark ring pulses at 1.2s. The pulse is off under `prefers-reduced-motion`.
- While **processing**, a spinner shows in place of the icon.

### Chat bubbles

Sent bubbles are Spark with ink text and corners of 20/20/6/20. Received bubbles use `chat-received` with ink text and corners of 20/20/20/6. Max width is 80%.

### Answer feedback

- **Correct:** `success-soft` background, a `success` check icon and a short cheer ("Nice one!").
- **Wrong:** `danger-soft` background, a `danger` icon and the correct answer in bold.
- Every feedback state uses an icon as well as color.

### Tab bar (mobile) and nav (web)

The tab bar is `surface` with a top `line` border. The active tab shows an ink icon and label with a 4px Spark dot above it. Inactive tabs show `fg-3`.

---

## 6. Iconography

- Use **Lucide** with a 2px stroke and round caps and joins, which matches the logo's soft outline.
- Icons are 20px inline and 24px in tabs and tiles.
- Icons are ink colored by default. Use a tinted icon only inside its group's tile.
- Don't use emoji as icons.

---

## 7. Mascot usage

| Asset | File | Use |
|---|---|---|
| Logo (mascot + wordmark) | `apps/web/public/logo.png` | Splash, sign-in, landing header |
| Waving pose | `apps/web/public/mascot-wave.webp` | Welcome, onboarding, empty states |
| Sitting pose | `apps/web/public/mascot-sit.webp` | Loading, "come back tomorrow", errors |

Rules:
- Show at most **one** mascot per screen.
- Keep a minimum clear space around the logo equal to the height of the "R".
- Never recolor, stretch, rotate or add effects to the mascot.
- Use the transparent version of the logo on cream or night backgrounds. Use the white-background version only in places where transparency isn't supported, such as app-store screenshots and email.
- Minimum sizes are 96px for the mascot and 120px wide for the full logo.
- The app icon is the mascot bust only (no wordmark) on a cream `#FFF8EC` background, because the yellow sparks vanish on Spark. The splash shows the full logo on cream. Regenerate both with `python apps/mobile/assets/brand/make-icons.py`.

### Mascot voice (microcopy)

Rakkoon is a cheerful, slightly cheeky study buddy. Its lines are short and encouraging, and Hinglish is fine.

- Empty: "Nothing here yet. Let's make some noise!"
- Correct: "Nice one!" / "Ekdum sahi!"
- Streak: "3 days in a row. Rakkoon is proud."
- Error: "Oops, my paws slipped. Try again?"

---

## 8. Motion

- Default easing is `cubic-bezier(0.22, 1, 0.36, 1)` (the existing `--ease-out`).
- Durations are 120ms for press, 200ms for small changes and 320ms for sheets and pages.
- Press: scale to 0.97 and drop 4px.
- Celebrations: a mascot bounce (translateY −8px, 2×) plus Spark and Blush confetti, at most once per session event.
- Everything respects `prefers-reduced-motion` (on mobile, `AccessibilityInfo.isReduceMotionEnabled`). Replace motion with a fade.

---

## 9. Accessibility

- Text contrast meets the ratios in §2.5.
- Touch targets are at least 44×44.
- Focus is always visible (the `ring` token).
- Color never carries meaning alone: right and wrong states always show an icon and text.
- Mascot images get `alt="Rakkoon the raccoon"`, or `alt=""` when purely decorative.

---

## 10. Implementation map

The token names stay where they are, so the migration only swaps values. Web token → mobile key:

| Web (`theme.css`) | Mobile (`theme.ts`) | New Day value | New Night value |
|---|---|---|---|
| `--bg-from` / `--bg-to` | `bg` | `#FFF8EC` | `#1A1920` |
| `--surface` | `surface` | `#FFFFFF` | `#24232C` |
| `--surface-raised` | — | `#F4EEE3` | `#2F2D38` |
| `--line` | `line` | `#E9E1D3` | `rgb(255 255 255 / .08)` |
| `--fg` | `ink` | `#2B2A33` | `#F4EEE3` |
| `--fg-2` | `muted` | `#5E5866` | `#B4AAB8` |
| `--mint` | `mint` | `#FDB913` (Spark) | `#FDB913` |
| `--mint-hover` | `progress` | `#E5A50A` | `#FDB913` |
| `--on-mint` | `onMint` | `#2B2A33` | `#2B2A33` |
| `--accent-fg` | — | `#8A5E00` | `#FDB913` |
| `--coral` | `purple` | `#F26B7A` (Blush) | `#FF8A97` |
| `--peach` | `peachSoft` | `#FDE3E6` | `#3A1E24` |
| `--hero-from` / `--hero-to` | `green` / `green2` | `#2B2A33` / `#3A3844` | same |
| `--link` | `blue` | `#2B2A33` | `#F4EEE3` |
| `--danger` | `red` | `#D92D20` | `#F87171` |
| `--chat-sent` | `chatSent` | `#FDB913` | `#FDB913` |
| `--chat-received` | `chatReceived` | `#F4EEE3` | `#2F2D38` |
| `--ring` | — | `#2B2A33` | `#FDB913` |

Fonts: on web, swap `Inter` / `Instrument_Serif` in `apps/web/src/app/layout.tsx` for `Fredoka` / `Nunito`. On mobile, swap `F` in `apps/mobile/src/lib/theme.ts`.

Note that the names `mint`, `coral` and `peach` will no longer describe their colors. You can rename them in a later cleanup, but that isn't required for the reskin.
