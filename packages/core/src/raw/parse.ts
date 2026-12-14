// RAW containers: camera data and the largest embedded JPEG preview (the prototype's scanRaw and helpers).
// Works on CR2, NEF, ARW, DNG, ORF, RW2 and other TIFF based files, and on CR3 through its CMT boxes.
import { dataView } from '../bytes';
import type { TiffTags } from '../camera';
import { jpegInfo } from '../meta/jpeg';
import { tiffTags } from '../meta/tiff';

/* a TIFF header at o: "II*", "MM*", and the Olympus and Panasonic variants */
export function isTiff(u8: Uint8Array, o: number): boolean {
  if (o < 0 || o + 4 > u8.length) return false;
  const a = u8[o], b = u8[o + 1], c = u8[o + 2], d = u8[o + 3];
  if (a === 0x49 && b === 0x49) return (c === 0x2a && d === 0) || (c === 0x52 && (d === 0x4f || d === 0x53)) || (c === 0x55 && d === 0);
  return a === 0x4d && b === 0x4d && c === 0 && d === 0x2a;
}

/* the first offset of an ASCII string within the first `lim` bytes, or -1 */
export function findAscii(u8: Uint8Array, s: string, lim: number): number {
  const c = Array.from(s, ch => ch.charCodeAt(0)), end = Math.min(u8.length - c.length, lim);
  outer: for (let i = 0; i <= end; i++) {
    for (let k = 0; k < c.length; k++) if (u8[i + k] !== c[k]) continue outer;
    return i;
  }
  return -1;
}

export type JpegWalk = { end: number; w: number; h: number } | { bad: number } | null;

/* follows a JPEG that starts at s to its end of image; a baseline or progressive frame of at least 64 px only */
export function walkJpeg(u8: Uint8Array, s: number): JpegWalk {
  const n = u8.length;
  let o = s + 2, sof = 0, w = 0, h = 0, dqt = false;
  while (o + 4 <= n) {
    if (u8[o] !== 0xff) return null;
    const mk = u8[o + 1];
    if (mk === 0xff) {
      o++;
      continue;
    }
    if (mk === 0xd9) return null;
    if ((mk >= 0xd0 && mk <= 0xd7) || mk === 0x01) {
      o += 2;
      continue;
    }
    const len = (u8[o + 2] << 8) | u8[o + 3];
    if (len < 2 || o + 2 + len > n) return null;
    if (mk === 0xdb) dqt = true;
    else if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) {
      sof = mk;
      h = (u8[o + 5] << 8) | u8[o + 6];
      w = (u8[o + 7] << 8) | u8[o + 8];
    } else if (mk === 0xda) {
      if (!(sof === 0xc0 || sof === 0xc1 || sof === 0xc2) || !dqt || w < 64 || h < 64) return null;
      let p = o + 2 + len;
      for (;;) {
        while (p + 1 < n && !(u8[p] === 0xff && u8[p + 1] !== 0x00 && !(u8[p + 1] >= 0xd0 && u8[p + 1] <= 0xd7))) p++;
        /* data that runs out, or runs into the start of another image, ends this one; the scan picks up from there so each byte is read once */
        if (p + 1 >= n || u8[p + 1] === 0xd8) return { bad: p };
        if (u8[p + 1] === 0xff) {
          p++;
          continue;
        }
        break;
      }
      if (u8[p + 1] === 0xd9) return { end: p + 2, w, h };
      o = p;
      continue;
    }
    o += 2 + len;
  }
  return null;
}

/* the embedded JPEG with the most pixels */
export function largestJpeg(u8: Uint8Array): { start: number; end: number; w: number; h: number } | null {
  let best: { start: number; end: number; w: number; h: number } | null = null;
  const n = u8.length - 3;
  for (let i = u8.indexOf(0xff); i >= 0 && i < n; i = u8.indexOf(0xff, i + 1)) {
    if (u8[i + 1] !== 0xd8 || u8[i + 2] !== 0xff) continue;
    const r = walkJpeg(u8, i);
    if (!r) continue;
    if ('bad' in r) {
      i = r.bad - 1;
      continue;
    }
    if (!best || r.w * r.h > best.w * best.h) best = { start: i, end: r.end, w: r.w, h: r.h };
    i = r.end - 1;
  }
  return best;
}

/**
 * Camera data and the largest embedded preview of a RAW file. The SHA-256 hash the prototype also took is
 * left to the app, which has a native digest. `preview` is a copy, so the RAW's bytes can be let go.
 */
export function scanRaw(u8: Uint8Array): { t: TiffTags; preview: Uint8Array | null } {
  const dv = dataView(u8);
  const t: Record<string, unknown> = {};
  const merge = (o: TiffTags) => {
    for (const [k, v] of Object.entries(o)) if (t[k] === undefined) t[k] = v;
  };
  if (isTiff(u8, 0)) merge(tiffTags(dv, 0, true));
  else
    for (const tag of ['CMT1', 'CMT2']) {
      const i = findAscii(u8, tag, 1 << 20);
      if (i >= 0 && isTiff(u8, i + 4)) merge(tiffTags(dv, i + 4, true));
    }
  const jp = largestJpeg(u8);
  if (jp && (!t.model || !t.dto)) {
    const j = jpegInfo(u8.subarray(jp.start, jp.end));
    if (j && j.tiffAt >= 0) merge(tiffTags(j.dv, j.tiffAt));
  }
  return { t: t as TiffTags, preview: jp ? u8.slice(jp.start, jp.end) : null };
}

/* camera model for comparison: "Canon EOS 6D" and "CANON EOS-6D" are the same */
export function normModel(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}
