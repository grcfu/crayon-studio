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
  It goes further for a cut-out: the edge only appears once the picture has been
  lifted off its background, and its thickness and colour only once an edge is
  chosen.
- A cut-out can have three kinds of edge. `pen` is the studio's own traced,
  tapering line. `sticker` and `scissors` are thick bands of colour laid down
  **under** the picture, built by growing the alpha channel — the silhouette
  stamped round a circle — not by following the traced contour, which is
  simplified and loses hair. `scissors` is the same band with its reach varying
  slowly round the shape, so it is not machine-even like everything else here is
  not. Build it from the cropped alpha box and keep the result: it is dozens of
  draws, and the thumbnail redraws on every mouse move.
- Compose at 2560x1440, send out at 1280x720. That is what keeps type crisp.
- Saved thumbnails live in IndexedDB (`page/vault.js`), photos and cut-outs and
  all, so opening an old one never downloads the model again. Still local only.

## Sound

The effects are real recordings now, not synthesis. `page/cues.js` is the
sheet: one entry per sound with a time, a file, a volume. It is deliberately
separate from `src/frames.js`, so a sound can sit anywhere rather than only
where one cut gives way to the next, and so a cue can be dragged, silenced or
thrown away without touching the drawing.

- Firing runs off the clock in `tick()`, not off cut indices. A frame is
  easily longer than the gap between two taps of typing.
- Every file is trimmed to its useful part, snapped to where the sound
  actually starts, and normalised. A cue whose file opens on 90ms of silence
  lands 90ms late, which feels wrong without being obvious.
- **Sound files never go in this repo.** Their licence covers putting them in
  a video, not passing the files on, which is what a public repo does. They
  live in IndexedDB beside the thumbnails. The one committed audio file is
  `page/intro-sound.mp3`, a mixed-down bed so the page has sound for anyone
  who has loaded nothing — rendered by the same code path as live playback so
  the two cannot drift.
- Typing uses six different taps. One tap repeated sounds like a machine.
- Music works the same way and for the same reason. `page/tracks.js` holds the
  numbers — which track, where its good part starts, how loud — and no audio.
  **Every one of these opens sparse, so none of them is used from its
  beginning**; the offsets are minutes in, were found by searching for the
  busiest stretch of exactly one intro's length starting on a beat, and are
  tedious to find twice. Files are matched by the id number in the filename,
  which is the part that does not change between downloads. Gains are set so
  the effects stay above the music; the slice is cut once and kept, and volume
  is applied at playback so moving the slider does not re-cut it.

## Working with Grace

- Confirm the plan with her before building something new.
- No real brand names, logos or packaging in any drawing.
- Her photos never go in this repo (it is public).
