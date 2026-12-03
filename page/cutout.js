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
