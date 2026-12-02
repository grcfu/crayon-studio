# crayon-studio

Hand-drawn style artwork for the **grace fu** YouTube channel: a cartoon character, a channel banner, an intro and an end screen. Everything is drawn in code as SVG, so it stays sharp at any size and every colour can be changed.

![the window desk, with Grace getting ready](sheets/room-before.jpg)

## What's here so far

| Path | What it is |
| --- | --- |
| `src/ink.js` | The ink-and-marker look: pen strokes that swell and taper, outlines made of separate strokes, marker strokes that deepen where they overlap, hatched shadows, crayon scribble, and a camera that redraws close-ups instead of enlarging them. |
| `src/crayon.js` | Shared helpers (palette, colour mixing, shapes, dot and stripe patterns) and an earlier crayon look. |
| `src/character.js` | Grace in two looks: `before` (pajamas, both hands lifting one last roller) and `after` (polka-dot dress, blowout finished, boba). |
| `src/room.js` | The window desk: wall, window and curtains, desk, floor, rug, shelf with a trailing plant. |
| `src/props.js` | Grace's things, each drawn around its own origin so it can be moved, resized or switched off. No brands or logos. |
| `src/scene.js` | Puts one still together: paper, room, props and Grace. |
| `tools/render.mjs` | Renders a still to `sheets/`. |
| `tools/character-sheet.mjs` | Builds the character sheet in `sheets/`. |
| `sheets/room-before.jpg`, `room-after.jpg`, `room-closeup.jpg` | The room with both looks, and the desk close up. |
| `sheets/character.png`, `character-closeup.png` | Grace on her own. |

## Run it

```bash
npm run still      # the room, as sheets/scene.png
npm run sheet      # the character sheet

# a close-up of the desk, with the dress look
VIEW=1000,360,2.3 SET=look=after npm run still
```

`VIEW` is where the camera looks: centre x, centre y, zoom. The SVG is always written. The PNG is written too when [Playwright](https://playwright.dev) is installed.

## Palette

| Colour | Hex |
| --- | --- |
| navy | `#1f2b4d` |
| soft blue | `#a9c6e8` |
| butter yellow | `#f6e29a` |
| brown (outlines) | `#6a4630` |
| cream (paper) | `#fbf5e6` |

## Plan

1. Character (done)
2. Room and props (done)
3. Intro: the six beats as cuts between still drawings
4. Intro page: a little editor where props, outfits and text can be swapped, with sound, then exported as a video
5. Channel banner
6. End screen
