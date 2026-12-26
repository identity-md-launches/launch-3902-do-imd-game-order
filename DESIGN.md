# Kindlemoor design

This describes the interface as built. The source of truth is `src/styles.css` for the interface and `src/game/themes.ts` for the islands.

## Overview

Kindlemoor is an all-ages adventure played in short rounds, often on a phone and inside a frame. One idea carries the look: **a warm light in a faceted world**. The 3D island is the picture and always fills the window. The interface is flat, dark plum, with clipped corners that repeat the facets of the land, and one ember orange for the next thing to do.

System rules: one filled orange action per screen, no borders or shadows on surfaces, short copy, and controls at the edges so the middle stays free.

## Colors

All tokens are CSS custom properties in `:root` of `src/styles.css`. Hex values are primitives, and components use the role tokens.

| Role token | Value | Used for |
| --- | --- | --- |
| `--surface` | `#2a1836` | Menu sheet, dialogs, page |
| `--surface-raised` | `#38224a` | Level rows, icon buttons |
| `--surface-hover` | `#4a3060` | Selected level, plain buttons, hover, empty part of a bar |
| `--surface-press` | `#5f4378` | Hover on plain buttons |
| `--line` | `#8a6f9e` | Empty hearts and difficulty pips |
| `--glass` | `rgb(42 24 54 / 0.9)` | Panels over the island |
| `--text`, `--text-soft` | `#fff3dc`, `#d6c6df` | Main and secondary text |
| `--accent`, `--accent-hover` | `#ff9a4a`, `#ffb878` | The one primary action |
| `--on-accent` | `#2a1836` | Text on orange, gold, teal and red |
| `--coin` | `#ffd84a` | Coins, daylight, score, task toast |
| `--errand` | `#4fdccf` | Errands, their markers and clock |
| `--goal` | `#b48cff` | Beacons still cold, the warden |
| `--danger` | `#ff7a72` | Hearts, warnings |
| `--focus` | `#fff3dc` | Focus ring. Orange buttons use `--on-accent` |

The colours mean the same in the 3D scene: violet beams are cold beacons, orange beams are lit, teal gems are errands, gold is coins. Each also has its own shape or words, so colour is never the only cue.

Contrast, computed from the token values: text on surface 14.90, soft text on surface 10.14, soft text on the selected level 6.91, text on orange 7.78, plain button hover 7.46. `--glass` was computed over pure white, the worst case: text 11.13, soft 7.57, gold 8.84, danger 4.82.

Each island theme in `themes.ts` (`heather`, `frost`, `ember`) gives ground, plant, water and stone colours and four skies from night to day.

## Typography

| Token | Size | Role |
| --- | --- | --- |
| `--text-display` | `clamp(2.25rem, 12vw, 3.25rem)`, at most `2.75rem` on short windows | Game name, final score |
| `--text-xl` | `1.75rem` | Dialog titles, end numbers |
| `--text-l` | `1.25rem` | Lead line, level names, speech, toast titles |
| `--text-m` | `1.0625rem` | Body and buttons |
| `--text-s` | `0.9375rem` | Goals, scores in rows, marker distances |

- `--display` is Caprasimo 400, for names and titles only. `--body` is Alegreya Sans 500, and 800 for buttons and numbers. The Latin WOFF2 files come from the `@fontsource` packages, imported in `src/main.tsx`.
- Line height is 1.45 for body and 1 to 1.25 for titles. The game name has -0.02em tracking. Alegreya Sans has narrow spaces, so `word-spacing` is 0.06em.
- Changing numbers use tabular figures. Titles use `text-wrap: balance`, and sentences use `pretty`. Names from level files wrap anywhere (`overflow-wrap: anywhere`), because one can be a single word of 24 letters.
- Everything is sentence case, with no all-caps labels.

## Layout

Spacing steps are `--s1` to `--s8` (4, 8, 12, 16, 24, 32 px). `--safe-t`, `--safe-r`, `--safe-b` and `--safe-l` are 12 px or the device safe area, whichever is larger. Everything over the island starts from them.

- **First screen, wide:** a full-height sheet on the left, `min(460px, 100%)`, with a faceted edge. The camera shifts so the tower stands in the free part.
- **First screen, tall and up to 860 px, or any window under 480 px wide:** the full-width sheet moves to the bottom, at most 72% high, or 86% on windows up to 700 px high. The level summary is dropped there.
- **Start is sticky** at the bottom of the sheet, so a long level list scrolls behind it.
- **In play:** status top left, buttons and map top right, messages top centre, prompt bottom centre, weapons bottom left. Up to 860 px the panels shrink and messages move below the status panel. On touch, the stick is bottom left, the action buttons bottom right, and the prompt sits above both.
- **Windows up to 480 px high** use tighter rows and drop the level summary. Two layouts follow:
  - *480 px wide or more* (a phone on its side): the side sheet is `clamp(376px, 58vw, 440px)` and the key list has three columns. On touch, `.foot` fills the lane between the stick and the action buttons and its text wraps there. Up to 780 px wide, messages fill the gap between the status panel and the map.
  - *Narrower* (a short upright frame): the bottom sheet may take 96% of the height, messages move up under the map, and the hint waits until the message has gone.
- **World markers** never sit under a panel. A marker that would overlap the status panel, the map or a message moves to 8 px below it (`drawMarks` in `src/game/game.ts`).

The page never scrolls. Only the menu sheet and dialogs can scroll inside themselves.

## Elevation & Depth

Flat by choice. Depth comes from the 3D scene. Interface layers are the island, the hurt flash, world markers, HUD panels in `--glass`, then a dialog in `--surface` over a 50% veil. There are no drop shadows. The ring around a marker is a solid 3 px outline.

## Shapes

- **Clipped corners:** two opposite corners are cut by `--cut` (10 px, and 18 px on dialogs) with one shared `clip-path` rule. Clipping hides outside outlines, so the focus ring sits 5 px inside.
- **Diamonds:** the level choice, difficulty pips, goal bullets and world markers are rotated squares.
- **Octagon:** the island map.
- **Circles** are only for thumb controls: `.stick` and `.pad`.

## Components

| Component | Source | Notes |
| --- | --- | --- |
| Button | `.button`, `.button.primary` | At least 48 px high. Hover (only with a pointer that hovers), press at `scale 0.96`, focus ring, disabled |
| Icon button | `.icon-button` | 44 px, always with an `aria-label`. `MuteButton` in `src/ui/Menu.tsx` uses `aria-pressed` |
| Level row | `.level` in `Menu.tsx` | Native radio inside a label, so arrow keys work. Shows difficulty and best score. Disabled when the level failed its checks. When no level is left, Start becomes "Reload levels" |
| Dialog | `Dialog` in `src/ui/Dialogs.tsx` | `aria-modal`, focuses the `data-first` button, keeps Tab inside. The HUD behind is `inert`. `wait` delays focus on the end screen |
| Counts | `Counts` in `src/ui/Hud.tsx` | Coins, tasks and score as a description list |
| Toast | `.toast[data-kind]` | `task` is filled gold, `item`, `info` and `warn` are glass. In a polite status region |
| Prompt and hint | `.prompt`, `.hint` | The prompt is a real button. A hint is text only |
| Thumb control | `.pad` in `src/ui/Hud.tsx` | Acts on touch down, and on Space or Enter when focused. A HUD button gives up focus after a click or tap, but keeps it after a key press |
| Weapon slot | `.slot` | 56 px, number key shown, `aria-pressed` |
| Icons | `Icon` in `src/ui/icons.tsx` | One hand-made set: 24 px grid, 2 px stroke, `currentColor` |
| Models | `bake()` in `src/game/models.ts` | Coloured primitives joined into one geometry per body part |

Motion: colour and scale changes take 120 ms and toasts 220 ms. With reduced motion, the camera shake, menu camera drift and toast slide are off.

## Do's and Don'ts

- Do start a new screen from `Dialog` with an `h2`, one paragraph and a `.row` of buttons.
- Do give a screen one `.primary` button and make it `data-first`.
- Do reuse gold, teal, violet and red for the meanings above only.
- Don't use a `<form>` submit. Sandboxed frames can block it.
- Don't add borders, shadows, all-caps labels or a sixth text size.
- Don't put panels in the middle third of the window during play.

To add an island theme, add its id to `THEMES` in `src/shared/level-rules.mjs`, to `ThemeId` in `src/game/types.ts` and to the list in `loadIndex` in `src/game/game.ts`, then give it an entry in `src/game/themes.ts` and stone colours in `makeBeast` in `src/game/models.ts`.
