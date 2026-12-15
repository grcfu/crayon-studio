// frames.js
// The intro as a list of cuts. Each entry is one still that is held for a
// moment and then replaced: nothing glides, nothing eases.

export const NAME = 'withgracefu';

/** Where the camera sits. `wide` is the room; the rest are cuts in. */
export const VIEWS = {
  wide: {},
  curler: { eye: [203, 152, 188], yaw: 17, pitch: 0, focal: 1120 },
  head: { eye: [198, 150, 190], yaw: 19, pitch: 1, focal: 1250 },
  medium: { eye: [170, 130, 242], yaw: 20, pitch: 2, focal: 1300 },
  mid: { eye: [58, 102, 236], yaw: 17, pitch: 3, focal: 1500 },
  close: { eye: [92, 94, 132], yaw: 8, pitch: 2, focal: 1520 },
  screen: { eye: [111, 90, 62], yaw: 2, pitch: 1, focal: 1560 },
};

const ALL = ['laptop', 'camera', 'boba', 'whisk', 'polish', 'gloss', 'volleyball', 'bag', 'pinboard'];
const NOTHING = Object.fromEntries(ALL.filter((n) => n !== 'pinboard').map((n) => [n, false]));

/**
 * The whole intro, in order.
 *   episode  the title typed across the top at the end
 * Each frame is { hold, ...options for still() }.
 */
export function frames({ episode = 'a day in my life', name = NAME } = {}) {
  const cuts = [];
  // `seed` changes only when the camera moves, so the room is held still
  // between cuts instead of wriggling under everything else
  const add = (hold, opts) => cuts.push({ hold, episode: '', seed: 21, ...opts });
  const props = { ...NOTHING };
  const page = (extra = {}) => ({ name, subscribed: true, picked: 1, ...extra });
  const blank = { name: '', picked: null };
  const her = (hold, opts) => add(hold, { show: { ...props }, view: VIEWS.curler, seed: 30, screen: blank, ...opts });

  // 1. the drawing draws itself: paper, then everything in pencil, then colour
  add(0.2, { bare: true });
  add(0.34, { look: 'before', show: { ...props }, draft: { set: true, grace: true, props: ['pinboard'] }, screen: blank, sfx: ['scribble'] });
  add(0.3, { look: 'before', show: { ...props }, screen: blank, sfx: ['wash'] });

  // 2. her things arrive, all at once, drawn and then coloured
  const arriving = Object.keys(NOTHING);
  for (const n of arriving) delete props[n];
  add(0.24, { look: 'before', show: { ...props }, draft: { props: arriving }, screen: blank, sfx: ['scribble'] });
  add(0.28, { look: 'before', show: { ...props }, screen: blank, sfx: ['props'] });

  // 3. push in: her and the desk, then close on her
  add(0.24, { look: 'before', show: { ...props }, view: VIEWS.medium, seed: 36, screen: blank });
  her(0.26, { look: 'before' });

  // 4. the roller is pulled out, and her hair comes down
  her(0.15, { look: 'before', stage: 1, sfx: ['pull'] });
  her(0.15, { look: 'before', stage: 2, sfx: ['pull2'] });
  her(0.18, { look: 'ready', curl: true, sfx: ['boing'] });
  her(0.26, { look: 'ready', sfx: ['settle'] });

  // 5. across to the desk, so it is clear where we are going, then the screen
  add(0.24, { look: 'ready', show: { ...props }, view: VIEWS.mid, seed: 47, screen: blank });
  add(0.26, { look: 'ready', show: { ...props }, view: VIEWS.screen, seed: 54, screen: blank });

  // 6. the name types itself two letters at a time, and over the last three
  //    cuts the cursor comes in from below the page and climbs to the subscribe
  //    button, arriving just as the final letters land
  const shown = [];
  for (let i = 2; i < name.length + 2; i += 2) shown.push(Math.min(i, name.length));
  const climb = [[62, -54], [42, -70], [16, -82]];
  shown.forEach((count, idx) => {
    const fromEnd = shown.length - 1 - idx;
    const last = fromEnd === 0;
    add(last ? 0.16 : 0.09, {
      look: 'ready',
      show: { ...props },
      view: VIEWS.screen,
      seed: 54,
      screen: { name: name.slice(0, count), caret: !last, picked: null, cursor: fromEnd < 3 ? climb[2 - fromEnd] : null },
      sfx: ['key2'],
    });
  });

  // 7. and clicks
  const at = (cursor, extra) => ({ look: 'ready', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, picked: null, cursor, ...extra } });
  add(0.11, { ...at([6, -86], { squish: 1 }), sfx: ['click'] });
  add(0.34, { ...at([6, -86], { subscribed: true }), sfx: ['chime'] });

  // 8. she picks what to wear, then takes it off the screen
  const on = (screen, extra) => ({ look: 'ready', show: { ...props }, view: VIEWS.screen, seed: 54, screen, ...extra });
  add(0.26, on({ name, subscribed: true, cursor: [-16, -62] }));
  add(0.26, { ...on(page({ cursor: [-16, -62] })), sfx: ['tick'] });
  add(0.24, on(page(), { reach: { pose: 'reach', at: 'card', size: 760, angle: -30 } }));
  add(0.14, on(page(), { reach: { pose: 'pinch', at: 'card', size: 760, angle: -30 } }));
  add(0.28, { ...on(page({ taken: true }), { reach: { pose: 'pinch', at: [1340, 420], size: 760, angle: -30, holding: 'card' } }), sfx: ['pluck'] });
  // and there it is, full size, on a hanger
  add(0.45, { look: 'none', show: { ...props }, view: VIEWS.mid, seed: 47, reach: { pose: 'pinch', at: [1150, 96], size: 600, angle: -16, holding: 'dress' }, sfx: ['tok'] });

  // 9. back out, and she is wearing it
  const done = page({ subscribed: true, taken: true });
  add(0.4, { look: 'after', show: { ...props }, screen: done, sfx: ['sparkle'] });

  // 10. the episode title types across the top. A short title taps along two
  //     letters a cut, like before. A longer one gets more cuts AND faster
  //     ones (down to a single frame each), and only once the typing is as
  //     fast as the film allows does each tap start landing more letters —
  //     so the typing always fits in the same beat of the intro.
  const step = Math.max(2, Math.ceil(episode.length / 16));
  const taps = Math.ceil(episode.length / step);
  const tap = Math.min(0.075, Math.max(0.04, 0.66 / taps));
  for (let i = step; i < episode.length; i += step) {
    add(tap, { look: 'after', show: { ...props }, screen: done, episode, typed: i, sfx: ['key2'] });
  }
  add(tap, { look: 'after', show: { ...props }, screen: done, episode, typed: episode.length, sfx: ['key2'] });
  add(0.7, { look: 'after', show: { ...props }, screen: done, episode });
  return cuts;
}

/** How long the whole thing runs. */
export function duration(cuts) {
  return cuts.reduce((s, c) => s + c.hold, 0);
}
