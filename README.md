# crayon-studio

Hand-drawn style artwork for the **grace fu** YouTube channel: a cartoon character, a channel banner, an intro, an end screen and video thumbnails. Everything is drawn in code as SVG, so it stays sharp at any size and every colour can be changed.

## The editor

`index.html` is a little editor for the intro. It draws every cut right in the browser, plays them with sound, and lets the episode title, channel name, title colour, dress colour and pattern (polka dots, stripes, hearts, flowers, gingham or plain), pajama colour and props be changed — then downloads the result as an H.264 MP4 (1080p or 4K) that CapCut and iMovie accept, or any single cut as a PNG.

Every sound is synthesised from scratch in `page/sound.js` — pencil scratches as the drawing arrives, pops for the props, a stretch and a boing for the roller, typewriter clicks, a click and chime on subscribe, a pluck when the dress comes off the screen and a sparkle on the reveal — so nothing in the intro can ever get a copyright claim. Each one has a volume, an on-off switch and, for the big ones, a few variants; your own audio can sit underneath. Export bakes the mix into the MP4 (or hands it over as a WAV where a browser cannot pack AAC), and the "include the sound" box turns it all off for a silent file.

Run it locally with any static server, for example:

```bash
npx serve .          # or: python3 -m http.server
```

Or turn on GitHub Pages for this branch and it is a website.

![the window desk, seen from an angle](sheets/room-v2-dress.jpg)


## Thumbnails

The fourth tab builds video thumbnails. Add photos and blocks of writing; they
sit in one list, front of the picture at the top, and whichever you pick gets
its own controls. A block can be any size and colour, can lean, can arch, and
can have a filled pill behind it, which is all a sticker is. Photos can be
lifted off their background, and the studio's own pen draws the line round the
edge.

Drag anything on the picture, or nudge it with the arrow keys. Things snap to
each other and to the middle, with a line showing why. Cmd+Z undoes.

It also tells you things your eye cannot at one in the morning: the real
contrast between the words and whatever is behind them, a grey preview, a
320-pixel view of how it looks on a phone, and a guide showing where YouTube's
duration badge and progress bar will cover things up.

Everything composes at 2560x1440 and downloads at 1280x720, kept under
YouTube's 2MB limit. Photos stay in the browser and are never uploaded.

## What's here so far

| Path | What it is |
| --- | --- |
| `src/ink.js` | The ink-and-marker look: pen strokes that swell and taper, outlines made of separate strokes, marker strokes that deepen where they overlap, hatched shadows, crayon scribble, and a camera that redraws close-ups instead of enlarging them. |
| `src/crayon.js` | Shared helpers (palette, colour mixing, shapes, dot and stripe patterns) and an earlier crayon look. |
| `src/character.js` | Grace in three looks: `before` (pajamas, lifting the last roller, in three stages as it comes out), `ready` (roller out, hands on hips, with an optional springy curl) and `after` (polka-dot dress, blowout finished, boba). |
| `src/loose.js` | A softer hand for the same drawings: thin, pale, wobbly lines that overshoot their corners, with flat colour that lands a little off them. |
| `src/stage.js` | A small perspective camera, so the room can be seen from an angle. The room is measured in centimetres. |
| `src/set.js` | The room drawn with that softer hand: cream, butter, honey and warm wood, and no navy anywhere. |
| `src/still.js` | Puts a finished still together, types the episode title across the top, and draws the end screen's taped frames and subscribe circle. |
| `src/banner.js` | The channel banner: her name and herself inside YouTube's phone-safe middle, doodles outside it for TV screens. |
| `src/frames.js` | The intro as a list of cuts: what each still shows and how long it is held. |
| `src/hand.js` | Her hand coming into the frame to take the dress off the screen, and the dress on its hanger. |
| `src/type.js` | DM Sans measured, so text can be laid out without a browser. |
| `src/room.js` | The first, straight-on version of the room (kept for comparison). |
| `src/props.js` | Grace's things, each drawn around its own origin so it can be moved, resized or switched off. No brands or logos. |
| `src/scene.js` | Puts one still together: paper, room, props and Grace. |
| `index.html`, `page/` | The editor: preview, playback, settings and export. `page/vendor/mp4-muxer.js` is [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT), which packs the browser-encoded video into an MP4. |
| `tools/still.mjs` | Renders a still of the current version. |
| `tools/frames.mjs` | Draws every cut and stitches them into `sheets/intro.mp4`. |
| `tools/render.mjs` | Renders a still of the first version. |
| `fonts/DMSans-Bold.ttf` | The one font, for CapCut and anywhere else. |
| `tools/character-sheet.mjs` | Builds the character sheet in `sheets/`. |
| `sheets/intro.mp4` | The intro: 36 cuts, 7.4 seconds, 1080p. |
| `sheets/room-v2-dress.jpg`, `room-v2-pajamas.jpg` | The current version, both looks. |
| `sheets/room-before.jpg`, `room-after.jpg`, `room-closeup.jpg` | The first version, for comparison. |
| `sheets/character.png`, `character-closeup.png` | Grace on her own. |

## Run it

```bash
npm start                                  # the current still
npm run sheet                              # the character sheet

npm run intro                              # the whole intro, as sheets/intro.mp4
EPISODE='baking all day' npm run intro     # same, with another title

SET='look=before|episode=baking all day' npm start   # pajamas, another title
SET='hand=ink' npm start                             # Grace drawn with the firm pen
GRACE=224,118 VIEW=27,3,1550 npm start               # move her, or the camera
```

The SVG is always written. The PNG is written too when [Playwright](https://playwright.dev) is installed.

## Palette

| Colour | Hex |
| --- | --- |
| navy (the dress, and nothing else) | `#1f2b4d` |
| butter yellow | `#f7e6ae` |
| honey | `#e6c47c` |
| warm wood | `#c79a6d` |
| pencil (every line in the room) | `#b09277` |
| cream (paper) | `#fbf5e6` |

The room is deliberately quiet: the only saturated thing in the picture is Grace.

## Plan

0. Banner and end screen (done — tabs on the editor)
1. Character (done)
2. Room and props (done)
3. Title typed across the top (done)
4. Intro: the six beats as cuts between still drawings (done)
5. Intro page: a little editor where props, outfits and text can be swapped, with sound, then exported as a video
6. Channel banner
7. End screen
