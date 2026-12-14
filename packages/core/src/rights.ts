// Copyright EXIF (the prototype's rightsSeg and withRights): every uploaded file carries the photographer's
// name and copyright, so a saved copy still says whose it is.
import { concatBytes, utf8 } from './bytes';

/* an Exif APP1 segment with Artist and Copyright, as a little endian TIFF block */
export function rightsSegment(name: string, year: number = new Date().getFullYear()): Uint8Array {
  const f: Array<[number, Uint8Array]> = [
    [0x013b, utf8(name + '\0')],
    [0x8298, utf8('Copyright ' + year + ' ' + name + '. All rights reserved.\0')],
  ];
  const ifd = 2 + f.length * 12 + 4;
  let size = 8 + ifd;
  for (const [, v] of f) if (v.length > 4) size += v.length + (v.length & 1);
  const t = new Uint8Array(size), dv = new DataView(t.buffer);
  t.set([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0]);
  dv.setUint16(8, f.length, true);
  let off = 8 + ifd;
  f.forEach(([tag, v], k) => {
    const e = 10 + k * 12;
    dv.setUint16(e, tag, true);
    dv.setUint16(e + 2, 2, true);
    dv.setUint32(e + 4, v.length, true);
    if (v.length <= 4) t.set(v, e + 8);
    else {
      dv.setUint32(e + 8, off, true);
      t.set(v, off);
      off += v.length + (v.length & 1);
    }
  });
  const seg = new Uint8Array(10 + size), sv = new DataView(seg.buffer);
  sv.setUint16(0, 0xffe1);
  sv.setUint16(2, 8 + size);
  seg.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
  seg.set(t, 10);
  return seg;
}

/* an APP1 segment at o that holds Exif */
const isExifAt = (u: Uint8Array, o: number) =>
  o + 10 <= u.length && u[o] === 0xff && u[o + 1] === 0xe1 && u[o + 4] === 0x45 && u[o + 5] === 0x78 && u[o + 6] === 0x69 && u[o + 7] === 0x66;

/**
 * Puts `seg` into a JPEG right after the start of image, or after a leading APP0 (JFIF) segment, and drops
 * every Exif block the encoder wrote, so the file keeps exactly one. Everything else is left as it is.
 * Bytes that are not a JPEG come back unchanged. The encoder's Exif goes, Orientation included,
 * so encode upright pixels.
 */
export function withRights(jpeg: Uint8Array, seg: Uint8Array): Uint8Array {
  const u = jpeg;
  if (u.length < 4 || u[0] !== 0xff || u[1] !== 0xd8) return u;
  let at = 2;
  if (u[2] === 0xff && u[3] === 0xe0 && u.length >= 6) at = Math.min(u.length, 4 + ((u[4] << 8) | u[5]));
  /* the header segments up to the image data; Exif blocks among them are left out */
  const keep: Array<[number, number]> = [];
  let o = at, from = at;
  while (o + 4 <= u.length && u[o] === 0xff) {
    const mk = u[o + 1];
    if (mk === 0xff) {
      o++;
      continue;
    }
    if (mk === 0xda || mk === 0xd9 || (mk >= 0xd0 && mk <= 0xd7) || mk === 0x01) break;
    const len = (u[o + 2] << 8) | u[o + 3];
    if (len < 2) break;
    if (isExifAt(u, o)) {
      keep.push([from, o]);
      from = Math.min(u.length, o + 2 + len);
    }
    o += 2 + len;
  }
  keep.push([from, u.length]);
  return concatBytes([u.subarray(0, at), seg, ...keep.map(([a, b]) => u.subarray(a, b))]);
}
