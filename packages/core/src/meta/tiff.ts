// TIFF and EXIF tag reader (the prototype's tiffTags), used for JPEG Exif blocks, PNG eXIf chunks and RAW files.
import type { TiffTags } from '../camera';

/* tags read from the first IFD, and from the EXIF IFD it points to */
export const W0: Record<number, keyof TiffTags> = { 0x010f: 'make', 0x0110: 'model', 0x0112: 'orient', 0x0131: 'soft', 0x8769: 'ptr' };
export const W1: Record<number, keyof TiffTags> = { 0x829a: 'exp', 0x829d: 'fnum', 0x8827: 'iso', 0x9003: 'dto', 0x920a: 'focal', 0xa434: 'lens', 0x9286: 'ucom' };

const STRINGS = new Set<keyof TiffTags>(['make', 'model', 'soft', 'dto', 'lens', 'ucom']);
/* bytes per value for each TIFF field type */
const SZ = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

/**
 * Reads the tags Lightstack uses from a TIFF header at offset `t` of `dv`. In `raw` mode the first IFD may
 * also hold EXIF tags, and the Olympus (ORF) and Panasonic (RW2) header variants are accepted.
 */
export function tiffTags(dv: DataView, t: number, raw = false): TiffTags {
  const out: Record<string, string | number> = {};
  if (t < 0 || t + 8 > dv.byteLength) return {};
  const le = dv.getUint16(t) === 0x4949;
  const g16 = (o: number) => dv.getUint16(o, le), g32 = (o: number) => dv.getUint32(o, le);
  const mg = g16(t + 2);
  if (mg !== 42 && !(raw && (mg === 0x4f52 || mg === 0x5352 || mg === 0x55))) return {};
  const read = (ifd: number, want: Record<number, keyof TiffTags>) => {
    const base = t + ifd;
    if (ifd < 8 || base + 2 > dv.byteLength) return;
    const n = g16(base);
    for (let i = 0; i < n && i < 500; i++) {
      const e = base + 2 + i * 12;
      if (e + 12 > dv.byteLength) break;
      const key = want[g16(e)];
      if (!key || out[key] !== undefined) continue;
      const type = g16(e + 2), cnt = g32(e + 4), size = (SZ[type] || 0) * cnt;
      if (!size) continue;
      const vo = size <= 4 ? e + 8 : t + g32(e + 8);
      if (vo + size > dv.byteLength) continue;
      let v: string | number | undefined;
      if (type === 2) {
        let s = '';
        for (let k = 0; k < cnt && k < 120; k++) {
          const c = dv.getUint8(vo + k);
          if (!c) break;
          s += String.fromCharCode(c);
        }
        v = s.trim();
      } else if (type === 7 && key === 'ucom') {
        /* the user comment starts with an 8 byte character code */
        let s = '';
        for (let k = 8; k < cnt && k < 4000; k++) {
          const c = dv.getUint8(vo + k);
          if (c) s += String.fromCharCode(c);
        }
        v = s.trim();
      } else if (type === 3) v = g16(vo);
      else if (type === 4) v = g32(vo);
      else if (type === 5) {
        const dn = g32(vo + 4);
        v = dn ? g32(vo) / dn : 0;
      } else if (type === 10) {
        const dn = dv.getInt32(vo + 4, le);
        v = dn ? dv.getInt32(vo, le) / dn : 0;
      }
      if (v !== undefined) out[key] = v;
    }
  };
  read(g32(t + 4), raw ? { ...W0, ...W1 } : W0);
  if (typeof out.ptr === 'number' && out.ptr) read(out.ptr, W1);
  const tags: Record<string, string | number> = {};
  for (const k of Object.keys(out) as Array<keyof TiffTags>) tags[k] = STRINGS.has(k) ? String(out[k]) : Number(out[k]);
  return tags as TiffTags;
}
