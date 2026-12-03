// vault.js
// Where saved thumbnails live.
//
// They go in IndexedDB rather than localStorage because photographs are
// involved: localStorage holds a few megabytes of text, while this holds the
// actual image files. Nothing leaves the browser.
//
// A saved thumbnail keeps the photographs AND the cut-outs already made from
// them, so opening an old one never has to download the model again.

const DB = 'crayon-studio';
const SHELF = 'thumbnails';
let opening = null;

function open() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHELF)) {
          db.createObjectStore(SHELF, { keyPath: 'id' }).createIndex('savedAt', 'savedAt');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('could not open the saved thumbnails'));
    });
  }
  return opening;
}

async function run(mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SHELF, mode);
    const out = work(tx.objectStore(SHELF));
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

/** Roughly how much room the saved thumbnails are taking up. */
export async function used() {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return { usage, quota };
  } catch {
    return null;
  }
}
