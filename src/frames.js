// frames.js
// The intro as a list of cuts. Each entry is one still that is held for a
// moment and then replaced: nothing glides, nothing eases.

export const NAME = 'itsgracefu';

/** Where the camera sits. `wide` is the room; the rest are cuts in. */
export const VIEWS = {
  wide: {},
  head: { eye: [198, 150, 190], yaw: 19, pitch: 1, focal: 1250 },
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
  const page = (extra = {}) => ({ name, subscribed: true, picked: 1, ...extra });

  // 1. the room, then Grace in it, still getting ready
  add(0.3, { look: 'none', show: { ...props } });
  add(0.5, { look: 'before', show: { ...props } });

  // 2. her things arrive, one per cut
  for (const group of [['laptop'], ['camera'], ['boba'], ['whisk'], ['polish', 'gloss'], ['volleyball', 'bag']]) {
    add(0.16, { look: 'before', ...on(...group) });
  }
  add(0.18, { look: 'before', show: { ...props } });

  // 3. close on her head: the last roller comes out and her hair falls
  const screenOff = { name: '', picked: null };
  add(0.32, { look: 'before', show: { ...props }, view: VIEWS.head, seed: 33, screen: screenOff });
  add(0.42, { look: 'ready', show: { ...props }, view: VIEWS.head, seed: 33, screen: screenOff });
  add(0.3, { look: 'ready', show: { ...props }, screen: screenOff });

  // 4. three cuts in to the laptop
  ['mid', 'close', 'screen'].forEach((view, i) => {
    add(view === 'screen' ? 0.3 : 0.22, { look: 'ready', show: { ...props }, view: VIEWS[view], seed: 40 + i * 7, screen: screenOff });
  });

  // 5. the channel name types itself, a letter at a time
  for (let i = 1; i <= name.length; i++) {
    add(i === name.length ? 0.32 : 0.085, {
      look: 'ready',
      show: { ...props },
      view: VIEWS.screen,
      seed: 54,
      screen: { name: name.slice(0, i), caret: i < name.length, picked: null },
    });
  }

  // 6. the subscribe button is clicked
  const at = (cursor, extra) => ({ look: 'ready', show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, picked: null, cursor, ...extra } });
  add(0.26, at([36, -58]));
  add(0.2, at([8, -80]));
  add(0.11, at([8, -80], { squish: 1 }));
  add(0.36, at([8, -80], { subscribed: true }));

  // 7. she picks what to wear, then takes it off the screen
  const look = 'ready';
  add(0.3, { look, show: { ...props }, view: VIEWS.screen, seed: 54, screen: { name, subscribed: true, cursor: [-18, -60] } });
  add(0.3, { look, show: { ...props }, view: VIEWS.screen, seed: 54, screen: page({ cursor: [-18, -60] }) });
  add(0.26, { look, show: { ...props }, view: VIEWS.screen, seed: 54, screen: page(), reach: { pose: 'reach', at: 'card', size: 760, angle: -30 } });
  add(0.14, { look, show: { ...props }, view: VIEWS.screen, seed: 54, screen: page(), reach: { pose: 'pinch', at: 'card', size: 760, angle: -30 } });
  add(0.3, {
    look,
    show: { ...props },
    view: VIEWS.screen,
    seed: 54,
    screen: page({ taken: true }),
    reach: { pose: 'pinch', at: [1340, 420], size: 760, angle: -30, holding: 'card' },
  });
  // and there it is, full size, on a hanger
  add(0.5, { look: 'none', show: { ...props }, view: VIEWS.mid, seed: 47, reach: { pose: 'pinch', at: [1150, 96], size: 600, angle: -16, holding: 'dress' } });

  // 8. back out, and she is wearing it
  add(0.45, { look: 'after', show: { ...props }, screen: page({ subscribed: true, taken: true }) });

  // 9. the episode title types across the top
  for (let i = 2; i <= episode.length; i += 2) {
    add(0.08, { look: 'after', show: { ...props }, screen: page({ subscribed: true, taken: true }), episode, typed: i });
  }
  add(0.85, { look: 'after', show: { ...props }, screen: page({ subscribed: true, taken: true }), episode });
  return cuts;
}

/** How long the whole thing runs. */
export function duration(cuts) {
  return cuts.reduce((s, c) => s + c.hold, 0);
}
