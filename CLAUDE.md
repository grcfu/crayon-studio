# crayon-studio: notes for Claude

## The look (applies to everything: character, room, props, text, end screen)

Everything must read as drawn by hand with **ink and marker** (with crayon texture where it helps), as if by a very skilled illustrator.

- No smooth gradients, no airbrushing, no soft glows. Shading is flat shapes and visible strokes.
- Not cartoon: realistic proportions and detail, loose pen strands, lines that swell and taper.
- It must never look AI-generated.
- Animation is cut frame by frame between still drawings. Nothing glides or eases.
- Draw with `src/ink.js` (`makeInk`): `fill` for marker washes, `outline` and `line` for pen work.

## Palette and type

- navy `#1f2b4d`, soft blue `#a9c6e8`, butter yellow `#f6e29a`, brown `#6a4630`, cream paper `#fbf5e6`
- One font everywhere: DM Sans, bold, lowercase.

## Thumbnails

`src/thumb.js` draws onto a canvas, not into SVG, because photographs are the
main ingredient. The pen is still ours: an edge traced off a cut-out's alpha is
inked with `strokeShape`, so it swells and tapers like every other line.

- Photos never go in this repo. They stay in the browser; nothing is uploaded.
- Everything written on one is a block: a headline, a second line, a sticker.
  A sticker is just a block with something filled in behind it. One font
  throughout is what keeps a row of thumbnails looking like one channel; the
  rest (size, colour, lean, arch) is per block.
- The panel shows controls for the selected item only. Anything belonging to one
  item lives in the selected-item panel, anything belonging to the whole
  thumbnail lives below it. That is what stops it becoming a wall of sliders.
- Compose at 2560x1440, send out at 1280x720. That is what keeps type crisp.
- Saved thumbnails live in IndexedDB (`page/vault.js`), photos and cut-outs and
  all, so opening an old one never downloads the model again. Still local only.

## Working with Grace

- Confirm the plan with her before building something new.
- No real brand names, logos or packaging in any drawing.
- Her photos never go in this repo (it is public).
