// cutout.js
// Lifting you off your background, and finding the edge so the pen can go
// round it.
//
// Two things matter here. The first is quality: every model works at a small
// fixed size internally, so taking the picture it hands back would throw away
// most of your photo. Instead we keep only its *mask*, scale that up, and apply
// it to the original pixels. The cut-out then carries the photo's real detail.
//
// The second is that none of this is required. The model is fetched from a CDN
// the first time it runs; if that fails, or you would rather use a cleaner
// cut-out, you can drop in a transparent PNG you lifted on your phone and
// everything downstream works the same.

const MODEL = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/index.mjs';

let loader = null;

/** Fetch the remover once, and remember whether it worked. */
export async function loadRemover() {
  if (!loader) {
    loader = import(/* @vite-ignore */ MODEL)
      .then((m) => m.removeBackground || m.default?.removeBackground || m.default)
      .catch((err) => {
        loader = null;
        throw err;
      });
  }
  return loader;
}

/** Read a File into an Image, at its own full resolution. */
export function readImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('that file would not open as an image'));
    };
    img.src = url;
  });
}

/** Draw any image onto its own canvas at full size. */
export function toCanvas(img, width = img.naturalWidth || img.width, height = img.naturalHeight || img.height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  c.getContext('2d').drawImage(img, 0, 0, width, height);
  return c;
}

/**
 * Take the alpha from `maskSource` and apply it to `full`, which stays at its
 * own resolution. This is the step that keeps the photo sharp: the mask is
 * stretched up to meet the picture rather than the picture being shrunk down
 * to meet the mask.
 */
export function applyMask(full, maskSource) {
  const out = document.createElement('canvas');
  out.width = full.width;
  out.height = full.height;
  const ctx = out.getContext('2d');

  // the mask, blown up to the photo's size, with a little smoothing so the
  // edge is not a staircase
  const mask = document.createElement('canvas');
  mask.width = full.width;
  mask.height = full.height;
  const mctx = mask.getContext('2d');
  mctx.imageSmoothingEnabled = true;
  mctx.imageSmoothingQuality = 'high';
  mctx.drawImage(maskSource, 0, 0, full.width, full.height);

  ctx.drawImage(full, 0, 0);
  const photo = ctx.getImageData(0, 0, out.width, out.height);
  const alpha = mctx.getImageData(0, 0, out.width, out.height);
  const p = photo.data;
  const a = alpha.data;
  for (let i = 3; i < p.length; i += 4) p[i] = a[i];
  ctx.putImageData(photo, 0, 0);
  return out;
}

/**
 * Cut a photo out. Returns a canvas with transparency, at the photo's own size.
 * Throws with something sayable if the model cannot be reached.
 */
export async function cutOut(file, onStep = () => {}) {
  onStep('fetching the cut-out model, this is slow the first time…');
  const removeBackground = await loadRemover();
  const source = await readImage(file);
  const full = toCanvas(source);

  onStep('finding you in the picture…');
  const blob = await removeBackground(file, { output: { format: 'image/png', quality: 1 } });
  const cutImage = await readImage(blob);

  // the model's own output is the mask we want, but only its alpha; the colour
  // comes from the untouched original
  onStep('putting the full-size picture back behind the mask…');
  return applyMask(full, cutImage);
}

// ------------------------------------------------------------ tracing the edge
// To draw a pen line round a cut-out we need the shape of its edge as points.
// Marching squares walks the alpha channel and follows the boundary between
// "you" and "nothing", which gives a contour we can simplify and then ink.

/** Walk the alpha channel and return the boundary as runs of points. */
export function traceAlpha(canvas, { threshold = 128, step = 3, minRun = 40 } = {}) {
  const w = canvas.width;
  const h = canvas.height;
  const data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const solid = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return data[(y * w + x) * 4 + 3] >= threshold;
  };
  // an edge pixel is solid with at least one empty neighbour
  const edge = (x, y) => solid(x, y) && !(solid(x - step, y) && solid(x + step, y) && solid(x, y - step) && solid(x, y + step));

  const seen = new Set();
  const key = (x, y) => `${x},${y}`;
  const runs = [];
  const around = [
    [step, 0], [step, step], [0, step], [-step, step],
    [-step, 0], [-step, -step], [0, -step], [step, -step],
  ];

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (!edge(x, y) || seen.has(key(x, y))) continue;
      const run = [];
      let cx = x;
      let cy = y;
      // follow the edge, always taking the nearest unvisited edge pixel
      for (let guard = 0; guard < 20000; guard++) {
        seen.add(key(cx, cy));
        run.push([cx, cy]);
        let next = null;
        for (const [dx, dy] of around) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (edge(nx, ny) && !seen.has(key(nx, ny))) {
            next = [nx, ny];
            break;
          }
        }
        if (!next) break;
        [cx, cy] = next;
      }
      if (run.length >= minRun) runs.push(simplify(run, step * 1.6));
    }
  }
  // the longest few runs are the subject; the rest is noise and stray specks
  return runs.sort((a, b) => b.length - a.length).slice(0, 4);
}

/** Drop points that sit nearly on the line between their neighbours. */
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [ax, ay] = out[out.length - 1];
    const [bx, by] = points[i];
    if (Math.hypot(bx - ax, by - ay) >= tolerance) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}
