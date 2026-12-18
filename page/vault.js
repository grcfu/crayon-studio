// vault.js
// Where saved thumbnails live.
//
// They go in IndexedDB rather than localStorage because photographs are
// involved: localStorage holds a few megabytes of text, while this holds the
// actual image files. Nothing leaves the browser.
//
// A saved thumbnail keeps the photographs AND the cut-outs already made from
// them, so opening an old one never has to download the model again.
//
// The intro's sound files live here too, on their own shelf. They are kept out
// of the repo deliberately: the licence on them covers putting them in a video,
// not handing the files on to other people, which is what a public repo does.

const DB = 'crayon-studio';
const SHELF = 'thumbnails';
const SOUNDS = 'sounds';
const MUSIC = 'music';
let opening = null;

function open() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 3);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHELF)) {
          db.createObjectStore(SHELF, { keyPath: 'id' }).createIndex('savedAt', 'savedAt');
        }
        if (!db.objectStoreNames.contains(SOUNDS)) {
          db.createObjectStore(SOUNDS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(MUSIC)) {
          db.createObjectStore(MUSIC, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('could not open the saved thumbnails'));
    });
  }
  return opening;
}

async function run(mode, work, shelf = SHELF) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(shelf, mode);
    const out = work(tx.objectStore(shelf));
    tx.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function put(record) {
  await run('readwrite', (shelf) => shelf.put(record));
  return record.id;
}

export async function all() {
  const rows = await run('readonly', (shelf) => shelf.getAll());
  return (rows || []).sort((a, b) => b.savedAt - a.savedAt);
}

export async function get(id) {
  return run('readonly', (shelf) => shelf.get(id));
}

export async function remove(id) {
  return run('readwrite', (shelf) => shelf.delete(id));
}

// ---------------------------------------------------------------- the sounds
// One record per sound name: { id: 'pencil', file: Blob, filename: '…' }.

export async function putSound(record) {
  await run('readwrite', (s) => s.put(record), SOUNDS);
  return record.id;
}

export async function allSounds() {
  return (await run('readonly', (s) => s.getAll(), SOUNDS)) || [];
}

export async function removeSound(id) {
  return run('readwrite', (s) => s.delete(id), SOUNDS);
}

/** Roughly how much room the saved thumbnails are taking up. */
export async function used() {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return { usage, quota };
  } catch {
    return null;
  }
}

// ----------------------------------------------------------------- the music
// One record per track id from tracks.js: { id: 'house', file: Blob, filename }.
// Here for the same reason as the sound effects: the licence covers putting
// these in a video, not passing the files on.

export async function putTrack(record) {
  await run('readwrite', (s) => s.put(record), MUSIC);
  return record.id;
}

export async function allTracks() {
  return (await run('readonly', (s) => s.getAll(), MUSIC)) || [];
}

export async function removeTrack(id) {
  return run('readwrite', (s) => s.delete(id), MUSIC);
}
