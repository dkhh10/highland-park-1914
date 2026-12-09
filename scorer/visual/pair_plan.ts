// Geometry of one blind pair (scorer v0.4, QA round 05 N4.5): what part of the period photograph
// and of the render goes into the pair image, and at what size. Pure, so it is unit-tested; the
// pixels are composed in Chrome by scorer/visual/blind_pairs.ts with RESAMPLE_JS below.
//
// Rules:
// - the photograph is the PLATE, never the page: the camera file's photoCrop [x, y, w, h] (photo
//   pixels) is required; a camera file without one is refused (not paired) and named;
// - both sides are centre-cropped to the common (narrower) aspect, the photo inside its plate crop;
// - both sides get the same grain-free resize: the output height is at most 1 / MIN_DOWNSCALE of
//   the smaller source height, so neither side is enlarged and every output pixel averages at
//   least MIN_DOWNSCALE x MIN_DOWNSCALE source pixels on both sides (render grain and print
//   halftone are averaged out alike); both go through the same progressive box-halving resampler.

export const MIN_DOWNSCALE = 2;

export type Rect = [number, number, number, number];

export class PairRefused extends Error {}

export interface PairPlan {
  photoCrop: Rect;
  photoRect: Rect; // inside photoCrop, common aspect
  renderRect: Rect; // inside the render, common aspect
  outW: number;
  outH: number;
  aspect: number;
  photoDownscale: number; // source px per output px (height)
  renderDownscale: number;
}

const isRect = (c: unknown): c is Rect => Array.isArray(c) && c.length === 4 && c.every((x) => typeof x === "number" && Number.isFinite(x));

/** Centre crop of rect r to aspect a (w / h). */
function centre(r: Rect, a: number): Rect {
  const [x, y, w, h] = r;
  const cw = Math.min(w, h * a), ch = cw / a;
  return [x + (w - cw) / 2, y + (h - ch) / 2, cw, ch];
}

export function planPair(photo: string, photoCrop: unknown, photoSize: { w: number; h: number }, renderSize: { w: number; h: number }, maxH: number): PairPlan {
  if (photoCrop === undefined || photoCrop === null) throw new PairRefused(`${photo}: world/cameras/${photo}.json records no photoCrop (the plate rectangle [x, y, w, h] in photo pixels); a whole scan is never paired`);
  if (!isRect(photoCrop)) throw new PairRefused(`${photo}: photoCrop must be [x, y, w, h] numbers, got ${JSON.stringify(photoCrop)}`);
  const [x, y, w, h] = photoCrop;
  if (w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > photoSize.w + 0.5 || y + h > photoSize.h + 0.5) {
    throw new PairRefused(`${photo}: photoCrop ${JSON.stringify(photoCrop)} does not lie inside the ${photoSize.w} x ${photoSize.h} photo`);
  }
  const aspect = Math.min(w / h, renderSize.w / renderSize.h);
  const photoRect = centre(photoCrop, aspect);
  const renderRect = centre([0, 0, renderSize.w, renderSize.h], aspect);
  const outH = Math.floor(Math.min(maxH, photoRect[3] / MIN_DOWNSCALE, renderRect[3] / MIN_DOWNSCALE));
  if (outH < 64) throw new PairRefused(`${photo}: the plate crop is too small for a fair pair (${Math.round(photoRect[3])} px high; at least ${64 * MIN_DOWNSCALE} needed)`);
  const outW = Math.round(outH * aspect);
  return { photoCrop: [x, y, w, h], photoRect, renderRect, outW, outH, aspect, photoDownscale: photoRect[3] / outH, renderDownscale: renderRect[3] / outH };
}

/**
 * Page-side resampler (a string, so tsx injects no helpers; see scorer/ui/render.ts): draws source
 * rect r of image im into a w x h canvas by repeated halving (box filter) and a final smooth draw.
 * The same function is applied to both sides of a pair.
 */
export const RESAMPLE_JS = `(im, r, w, h) => {
  let src = im, sx = r[0], sy = r[1], sw = r[2], sh = r[3];
  while (sw / 2 >= w && sh / 2 >= h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(sw / 2));
    c.height = Math.max(1, Math.round(sh / 2));
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    src = c; sx = 0; sy = 0; sw = c.width; sh = c.height;
  }
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const g = out.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
  return out;
}`;
