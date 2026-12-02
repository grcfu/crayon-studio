# crayon-studio

Hand-drawn crayon artwork for the **grace fu** YouTube channel: a cartoon character, a channel banner, an intro and an end screen. Everything is drawn in code as SVG, so it stays sharp at any size and every colour can be changed.

![cartoon grace, before and after](sheets/character-closeup.png)

## What's here so far

| Path | What it is |
| --- | --- |
| `src/crayon.js` | The crayon look: wobbly outlines, slanted colouring streaks, paper showing through. |
| `src/character.js` | Cartoon Grace in two looks: `before` (pajamas, one last roller going in) and `after` (polka-dot dress, blowout finished). |
| `tools/character-sheet.mjs` | Builds the character sheet in `sheets/`. |
| `sheets/character.png` | Both looks, full length. |
| `sheets/character-closeup.png` | Both looks, close up. |

## Run it

```bash
npm run sheet
```

The SVG is always written. The PNG is written too when [Playwright](https://playwright.dev) is installed.

## Palette

| Colour | Hex |
| --- | --- |
| navy | `#1f2b4d` |
| soft blue | `#a9c6e8` |
| butter yellow | `#f6e29a` |
| brown (outlines) | `#6a4630` |
| cream (paper) | `#fbf5e6` |

## Plan

1. Character
2. Channel banner
3. Intro page: a little editor where props, outfits and text can be swapped, then exported as a video
4. End screen
