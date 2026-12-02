// frames.js
// The intro as a list of cuts. Each entry is one still that is held for a
// moment and then replaced: nothing glides, nothing eases.

export const NAME = 'itsgracefu';

/** Where the camera sits. `wide` is the room; the rest are cuts in. */
export const VIEWS = {
  wide: {},
  curler: { eye: [203, 148, 186], yaw: 17, pitch: 0, focal: 1400 },
  head: { eye: [198, 150, 190], yaw: 19, pitch: 1, focal: 1250 },
  medium: { eye: [170, 130, 242], yaw: 20, pitch: 2, focal: 1300 },
  mid: { eye: [58, 102, 236], yaw: 17, pitch: 3, focal: 1500 },
  close: { eye: [92, 94, 132], yaw: 8, pitch: 2, focal: 1520 },
  screen: { eye: [111, 90, 62], yaw: 2, pitch: 1, focal: 1560 },
};

const ALL = ['laptop', 'camera', 'boba', 'whisk', 'polish', 'gloss', 'volleyball', 'bag', 'pinboard'];
const NOTHING = Object.fromEntries(ALL.filter((n) => n !== 'pinboard').map((n) => [n, false]));
/** Her things arrive two at a time. */
const PAIRS = [
  ['laptop', 'camera'],
  ['boba', 'whisk'],
  ['polish', 'gloss'],
  ['volleyball', 'bag'],
];

/**
 * The whole intro, in order.
 *   opening  1 = open close on her and pull back
 *            2 = the drawing draws itself, then the roller comes out later
 *   episode  the title typed across the top at the end
 * Each frame is { hold, ...options for still() }.
 */
export function frames({ episode = 'a day in my life', name = NAME, opening = 1 } = {}) {
  const cuts = [];
  // `seed` changes only when the camera moves, so the room is held still
  // between cuts instead of wriggling under everything else
  const add = (hold, opts) => cuts.push({ hold, episode: '', seed: 21, ...opts });
  const props = { ...NOTHING };
  const page = (extra = {}) => ({ name, subscribed: true, picked: 1, ...extra });
  const blank = { name: '', picked: null };

  // the last roller comes out and her hair falls: two cuts, close on her
  const roller = (holds) => {
    add(holds[0], { look: 'before', show: { ...props }, view: VIEWS.curler, seed: 30, screen: blank });
    add(holds[1], { look: 'ready', show: { ...props }, view: VIEWS.head, seed: 33, screen: blank });
  };
  // her things arrive two at a time, drawn in pencil first and then coloured
  const arrive = (look) => {
    for (const pair of PAIRS) {
      for (const n of pair) delete props[n];
      add(0.07, { look, show: { ...props }, draft: { props: pair }, screen: blank });
      add(0.12, { look, show: { ...props }, screen: blank });
    }
  };

  if (opening === 1) {
    // 1. open on her: the roller comes out, then pull back to the room
    roller([0.42, 0.44]);
    add(0.3, { look: 'ready', show: { ...props }, view: VIEWS.medium, seed: 36, screen: blank });
    add(0.26, { look: 'ready', show: { ...props }, screen: blank });
    arrive('ready');
    add(0.22, { look: 'ready', show: { ...props }, screen: blank });
  } else {
    // 1. the drawing draws itself: paper, then pencil, then colour, then her
    add(0.2, { bare: true });
    add(0.42, { look: 'none', show: { ...props }, draft: { set: true, props: ALL }, screen: blank });
    add(0.32, { look: 'none', show: { ...props }, screen: blank });
    add(0.22, { look: 'before', show: { ...props }, draft: { grace: true }, screen: blank });
    add(0.4, { look: 'before', show: { ...props }, screen: blank });
    arrive('before');
    add(0.2, { look: 'before', show: { ...props }, screen: blank });
    roller([0.34, 0.42]);
    add(0.24, { look: 'ready', show: { ...props }, screen: blank });
  }

  // 2. three cuts in to the laptop
  ['mid', 'close', 'screen'].forEach((view, i) => {
    add(view === 'screen' ? 0.3 : 0.22, { look: 'ready', show: { ...props }, view: VIEWS[view], seed: 40 + i * 7, screen: blank });
  });

  // 3. the channel name types itself, a letter at a time
  for (let i = 1; i <= name.length; i++) {
    add(i === name.length ? 0.32 : 0.085, {
      look: 'ready',
      show: { ...props },
      view: VIEWS.screen,
      seed: 54,
      screen: { name: name.slice(0, i), caret: i < name.length, picked: null },
    });
  }

  // 4. the subscribe button is clicked
  const at = (cursor, extra) => ({ look: 'ready', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, picked: null, cursor, ...extra } });
  add(0.26, at([36, -58]));
  add(0.2, at([8, -80]));
  add(0.11, at([8, -80], { squish: 1 }));
  add(0.36, at([8, -80], { subscribed: true }));

  // 5. she picks what to wear, then takes it off the screen
  const look = 'ready';
  const on = (screen, extra) => ({ look, show: { ...props }, view: VIEWS.screen, seed: 54, screen, ...extra });
  add(0.3, on({ name, subscribed: true, cursor: [-18, -60] }));
  add(0.3, on(page({ cursor: [-18, -60] })));
  add(0.26, on(page(), { reach: { pose: 'reach', at: 'card', size: 760, angle: -30 } }));
  add(0.14, on(page(), { reach: { pose: 'pinch', at: 'card', size: 760, angle: -30 } }));
  add(0.3, on(page({ taken: true }), { reach: { pose: 'pinch', at: [1340, 420], size: 760, angle: -30, holding: 'card' } }));
  // and there it is, full size, on a hanger
  add(0.5, { look: 'none', show: { ...props }, view: VIEWS.mid, seed: 47, reach: { pose: 'pinch', at: [1150, 96], size: 600, angle: -16, holding: 'dress' } });

  // 6. back out, and she is wearing it
  const done = page({ subscribed: true, taken: true });
  add(0.45, { look: 'after', show: { ...props }, screen: done });

  // 7. the episode title types across the top
  for (let i = 2; i <= episode.length; i += 2) {
    add(0.08, { look: 'after', show: { ...props }, screen: done, episode, typed: i });
  }
  add(0.85, { look: 'after', show: { ...props }, screen: done, episode });
  return cuts;
}

/** How long the whole thing runs. */
export function duration(cuts) {
  return cuts.reduce((s, c) => s + c.hold, 0);
}
