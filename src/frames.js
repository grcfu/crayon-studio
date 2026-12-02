// frames.js
// The intro as a list of cuts. Each entry is one still that is held for a
// moment and then replaced: nothing glides, nothing eases.

export const NAME = 'itsgracefu';

/** Where the camera sits for each of the three cuts in to the laptop. */
export const VIEWS = {
  wide: {},
  mid: { eye: [58, 102, 236], yaw: 17, pitch: 3, focal: 1500 },
  close: { eye: [92, 94, 132], yaw: 8, pitch: 2, focal: 1520 },
  screen: { eye: [111, 90, 62], yaw: 2, pitch: 1, focal: 1560 },
};

const NOTHING = { laptop: false, camera: false, boba: false, whisk: false, polish: false, gloss: false, bag: false, volleyball: false };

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
  const on = (...names) => {
    for (const n of names) delete props[n];
    return { show: { ...props } };
  };

  // 1. the room, then Grace in it, still getting ready
  add(0.3, { look: 'none', show: { ...props } });
  add(0.5, { look: 'before', show: { ...props } });

  // 2. her things arrive, one per cut
  for (const group of [['laptop'], ['camera'], ['boba'], ['whisk'], ['polish', 'gloss'], ['volleyball', 'bag']]) {
    add(0.18, { look: 'before', ...on(...group) });
  }
  add(0.26, { look: 'before', show: { ...props } });

  // 3. three cuts in to the laptop
  for (const view of ['mid', 'close', 'screen']) {
    add(view === 'screen' ? 0.3 : 0.24, { look: 'before', show: { ...props }, view: VIEWS[view], seed: 40 + ['mid', 'close', 'screen'].indexOf(view) * 7, screen: { name: '' } });
  }

  // 4. the channel name types itself, a letter at a time
  for (let i = 1; i <= name.length; i++) {
    add(i === name.length ? 0.45 : 0.1, { look: 'before', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name: name.slice(0, i), caret: i < name.length } });
  }

  // 5. the subscribe button is clicked
  add(0.28, { look: 'before', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, cursor: [36, -58] } });
  add(0.22, { look: 'before', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, cursor: [8, -80] } });
  add(0.11, { look: 'before', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, cursor: [8, -80], squish: 1 } });
  add(0.5, { look: 'before', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, cursor: [8, -80], subscribed: true } });

  // 6. back out, and she is ready
  add(0.5, { look: 'after', show: { ...props }, screen: { name, subscribed: true } });

  // 7. the episode title types across the top
  const letters = episode.length;
  for (let i = 2; i <= letters; i += 2) {
    add(0.09, { look: 'after', show: { ...props }, screen: { name, subscribed: true }, episode, typed: i });
  }
  add(1.1, { look: 'after', show: { ...props }, screen: { name, subscribed: true }, episode });
  return cuts;
}

/** How long the whole thing runs. */
export function duration(cuts) {
  return cuts.reduce((s, c) => s + c.hold, 0);
}
