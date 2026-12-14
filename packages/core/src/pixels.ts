// Portable pixel work that replaces the prototype's canvas code (shrink, gray, isMono) for the RAW matcher,
// the server job and tests. Pure JavaScript: no DOM, canvas or Node built ins. The apps resize their
// uploads with native image APIs; these helpers are for the checks.
import { encode as encodeBlurhash } from 'blurhash';
import { decode as decodeJpegJs } from 'jpeg-js';
import { jpegInfo } from './meta/jpeg';
import { tiffTags } from './meta/tiff';

export type Rgba = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };
export type Gray = { w: number; h: number; g: Float32Array };

export type DecodeOptions = {
  /* turn the pixels upright from the EXIF Orientation tag, as browsers do when they draw an image (default true) */
  orient?: boolean;
  /* limits that stop a hostile file from exhausting memory; the defaults allow 40 MP photos with room to spare */
  maxResolutionInMP?: number;
  maxMemoryUsageInMB?: number;
};

/* the EXIF Orientation of a JPEG, 1 when there is none */
export function jpegOrientation(bytes: Uint8Array): number {
  const j = jpegInfo(bytes);
  if (!j || j.tiffAt < 0) return 1;
  const o = tiffTags(j.dv, j.tiffAt).orient;
  return o && o >= 1 && o <= 8 ? o : 1;
}

/* RGBA pixels from JPEG bytes, with jpeg-js */
export function decodeJpeg(bytes: Uint8Array, opts: DecodeOptions = {}): Rgba {
  const r = decodeJpegJs(bytes, {
    useTArray: true,
    formatAsRGBA: true,
    tolerantDecoding: true,
    maxResolutionInMP: opts.maxResolutionInMP ?? 64,
    maxMemoryUsageInMB: opts.maxMemoryUsageInMB ?? 1024,
  });
  const img: Rgba = { width: r.width, height: r.height, data: r.data };
  if (opts.orient === false) return img;
  const o = jpegOrientation(bytes);
  return o > 1 ? orientRgba(img, o) : img;
}

/* applies an EXIF Orientation value (2 to 8) so the pixels are upright */
export function orientRgba(img: Rgba, orientation: number): Rgba {
  const W = img.width, H = img.height, src = img.data;
  if (orientation < 2 || orientation > 8) return img;
  const swap = orientation >= 5;
  const w = swap ? H : W, h = swap ? W : H, out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sx: number, sy: number;
      switch (orientation) {
        case 2: sx = W - 1 - x; sy = y; break; // mirror left to right
        case 3: sx = W - 1 - x; sy = H - 1 - y; break; // half turn
        case 4: sx = x; sy = H - 1 - y; break; // mirror top to bottom
        case 5: sx = y; sy = x; break; // transpose
        case 6: sx = y; sy = H - 1 - x; break; // quarter turn clockwise
        case 7: sx = W - 1 - y; sy = H - 1 - x; break; // transverse
        default: sx = W - 1 - y; sy = x; // quarter turn anticlockwise
      }
      const i = (sy * W + sx) * 4, j = (y * w + x) * 4;
      out[j] = src[i];
      out[j + 1] = src[i + 1];
      out[j + 2] = src[i + 2];
      out[j + 3] = src[i + 3];
    }
  }
  return { width: w, height: h, data: out };
}

/* for each output pixel along one axis, the source pixels it covers and how much of each */
function coverage(src: number, dst: number) {
  const scale = src / dst, first = new Int32Array(dst), count = new Int32Array(dst), weights: number[] = [];
  for (let i = 0; i < dst; i++) {
    const a = i * scale, b = Math.min(src, (i + 1) * scale), k0 = Math.floor(a), k1 = Math.min(src, Math.ceil(b));
    first[i] = k0;
    count[i] = k1 - k0;
    for (let k = k0; k < k1; k++) weights.push((Math.min(b, k + 1) - Math.max(a, k)) / (b - a));
  }
  return { first, count, w: Float64Array.from(weights) };
}

/* area averaging to exactly w by h: each output pixel is the mean of the source area it covers */
export function resampleRgba(img: Rgba, w: number, h: number): Rgba {
  const W = img.width, H = img.height, src = img.data, out = new Uint8ClampedArray(w * h * 4);
  const cx = coverage(W, w), cy = coverage(H, h);
  const acc = new Float64Array(w * 4);
  let lastK = -1, row = new Float64Array(w * 4), spare = new Float64Array(w * 4);
  /* one source row averaged across, kept so a row shared by two output rows is done once */
  const across = (k: number) => {
    if (k === lastK) return row;
    const r = spare, base = k * W * 4;
    for (let x = 0, wi = 0; x < w; x++) {
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
      for (let n = 0, p = base + cx.first[x] * 4; n < cx.count[x]; n++, p += 4, wi++) {
        const f = cx.w[wi];
        s0 += src[p] * f;
        s1 += src[p + 1] * f;
        s2 += src[p + 2] * f;
        s3 += src[p + 3] * f;
      }
      r[x * 4] = s0;
      r[x * 4 + 1] = s1;
      r[x * 4 + 2] = s2;
      r[x * 4 + 3] = s3;
    }
    spare = row;
    row = r;
    lastK = k;
    return r;
  };
  for (let y = 0, wi = 0; y < h; y++) {
    acc.fill(0);
    for (let n = 0; n < cy.count[y]; n++, wi++) {
      const r = across(cy.first[y] + n), f = cy.w[wi];
      for (let i = 0; i < acc.length; i++) acc[i] += r[i] * f;
    }
    /* a Uint8ClampedArray rounds to the nearest whole value and clamps */
    out.set(acc, y * w * 4);
  }
  return { width: w, height: h, data: out };
}

/* downscale so the long edge is at most `max`, by area averaging; a smaller image comes back as it is */
export function resizeRgba(img: Rgba, max: number): Rgba {
  const W = img.width, H = img.height, s = Math.min(1, max / Math.max(W, H));
  const tw = Math.max(1, Math.round(W * s)), th = Math.max(1, Math.round(H * s));
  return tw === W && th === H ? img : resampleRgba(img, tw, th);
}

/* luma at a long edge of `max` (256 by default), for the RAW matcher (the prototype's gray) */
export function toGray(img: Rgba, max = 256): Gray {
  const r = resizeRgba(img, max), d = r.data, g = new Float32Array(r.width * r.height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return { w: r.width, h: r.height, g };
}

/* w by h points read with bilinear filtering and no averaging, which is what a canvas drawImage does at the
   default smoothing quality; pixel centres line up the same way */
export function sampleRgba(img: Rgba, w: number, h: number): Rgba {
  const W = img.width, H = img.height, src = img.data, out = new Uint8ClampedArray(w * h * 4);
  const sx = W / w, sy = H / h;
  for (let y = 0; y < h; y++) {
    const fy = Math.min(H - 1, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = Math.floor(fy), y1 = Math.min(H - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(W - 1, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = Math.floor(fx), x1 = Math.min(W - 1, x0 + 1), tx = fx - x0;
      const a = (y0 * W + x0) * 4, b = (y0 * W + x1) * 4, c = (y1 * W + x0) * 4, d = (y1 * W + x1) * 4, o = (y * w + x) * 4;
      for (let k = 0; k < 4; k++) out[o + k] = (src[a + k] * (1 - tx) + src[b + k] * tx) * (1 - ty) + (src[c + k] * (1 - tx) + src[d + k] * tx) * ty;
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * Black and white: little colour on average and almost no strongly coloured spots. Pass the 800 px thumb,
 * as the prototype does. It draws the thumb onto a 48 by 48 canvas, which samples points rather than
 * averaging areas, so fine colour speckle still counts against black and white; sampleRgba does the same.
 */
export function isMono(img: Rgba): boolean {
  const d = sampleRgba(img, 48, 48).data;
  let sum = 0, hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const ch = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    sum += ch;
    if (ch > 24) hi++;
  }
  const n = d.length / 4;
  return sum / n < 7 && hi / n < 0.02;
}

/* the loading placeholder: a blurhash with 4 by 3 components from a 32 pixel version */
export function blurhashOf(img: Rgba): string {
  const r = resizeRgba(img, 32);
  const px = r.data instanceof Uint8ClampedArray ? r.data : new Uint8ClampedArray(r.data.buffer, r.data.byteOffset, r.data.byteLength);
  return encodeBlurhash(px, r.width, r.height, 4, 3);
}
