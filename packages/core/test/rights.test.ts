// rightsSegment and withRights: every uploaded JPEG carries exactly one Exif block, with Artist and Copyright.
import { encode as encodeJpeg } from 'jpeg-js';
import { describe, expect, test } from 'vitest';
import { decodeJpeg, jpegInfo, jpegOrientation, rightsSegment, withRights } from '../src';
import { ascii, concat, fixture } from './helpers';

type Segment = { marker: number; start: number; end: number };

/* the header segments of a JPEG, up to the start of scan */
function headerSegments(u: Uint8Array): Segment[] {
  const out: Segment[] = [];
  let o = 2;
  while (o + 4 <= u.length && u[o] === 0xff && u[o + 1] !== 0xda && u[o + 1] !== 0xd9) {
    const end = o + 2 + ((u[o + 2] << 8) | u[o + 3]);
    out.push({ marker: u[o + 1], start: o, end });
    o = end;
  }
  return out;
}

const isExif = (u: Uint8Array, s: Segment) => s.marker === 0xe1 && String.fromCharCode(...u.subarray(s.start + 4, s.start + 10)) === 'Exif\0\0';
const exifSegments = (u: Uint8Array) => headerSegments(u).filter(s => isExif(u, s));

/* byte for byte equality, much faster than toEqual on megabytes */
const same = (a: ArrayLike<number> & { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }, b: typeof a) =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));

/* the file with every Exif block taken out */
function withoutExif(u: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  let from = 0;
  for (const s of exifSegments(u)) {
    parts.push(u.subarray(from, s.start));
    from = s.end;
  }
  parts.push(u.subarray(from));
  return concat(...parts);
}

/* ASCII tags of the first IFD, read the way any EXIF reader would: values of up to 4 bytes sit in the entry */
function asciiTags(jpeg: Uint8Array): Record<number, string> {
  const { dv, tiffAt: t } = jpegInfo(jpeg)!;
  const le = dv.getUint16(t) === 0x4949;
  expect(dv.getUint16(t + 2, le)).toBe(42);
  const ifd = t + dv.getUint32(t + 4, le), n = dv.getUint16(ifd, le), out: Record<number, string> = {};
  let last = -1;
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12, tag = dv.getUint16(e, le), type = dv.getUint16(e + 2, le), count = dv.getUint32(e + 4, le);
    expect(tag).toBeGreaterThan(last); // entries in ascending tag order
    last = tag;
    if (type !== 2) continue;
    const at = count <= 4 ? e + 8 : t + dv.getUint32(e + 8, le);
    const bytes = new Uint8Array(dv.buffer, dv.byteOffset + at, count);
    expect(bytes[count - 1]).toBe(0); // NUL terminated
    out[tag] = new TextDecoder().decode(bytes.subarray(0, count - 1));
  }
  expect(dv.getUint32(ifd + 2 + n * 12, le)).toBe(0); // no further IFD
  return out;
}

const ARTIST = 0x013b, COPYRIGHT = 0x8298;

/* a small JPEG from jpeg-js, which writes a JFIF APP0 segment and, when given one, an Exif block after it */
function encoded(exif?: Uint8Array): Uint8Array {
  const w = 64, h = 48, data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([(i % w) * 4, Math.floor(i / w) * 5, 128, 255], i * 4);
  const img: Parameters<typeof encodeJpeg>[0] & { exifBuffer?: Uint8Array } = { width: w, height: h, data };
  if (exif) img.exifBuffer = exif;
  return new Uint8Array(encodeJpeg(img, 90).data);
}

/* an Exif block with only an Orientation tag, as some encoders write */
function orientationExif(o: number): Uint8Array {
  const t = new Uint8Array(26), dv = new DataView(t.buffer);
  t.set([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0]);
  dv.setUint16(8, 1, true);
  dv.setUint16(10, 0x0112, true);
  dv.setUint16(12, 3, true);
  dv.setUint32(14, 1, true);
  dv.setUint16(18, o, true);
  return concat(ascii('Exif\0\0'), t);
}

const plainJfif = encoded();
const app0 = headerSegments(plainJfif)[0];
/* the same JPEG without its APP0 segment: no JFIF and no Exif */
const bare = concat(plainJfif.subarray(0, 2), plainJfif.subarray(app0.end));

const CASES: Array<[label: string, jpeg: Uint8Array, at: number]> = [
  ['no APP0 and no Exif', bare, 0],
  ['a JFIF APP0 segment and no Exif', plainJfif, 1],
  ['an encoder Exif block after APP0', encoded(orientationExif(6)), 1],
  ['photo1_export.jpg, Exif after APP0', fixture('photo1_export.jpg'), 1],
  ['ai_edit.jpg, XMP first, then APP0 and Exif', fixture('ai_edit.jpg'), 0],
];

describe('withRights', () => {
  const seg = rightsSegment('Chris Christie', 2026);

  test('the fixtures have the layouts the cases describe', () => {
    expect(headerSegments(bare)[0].marker).not.toBe(0xe0);
    expect(exifSegments(bare)).toHaveLength(0);
    expect(headerSegments(plainJfif)[0].marker).toBe(0xe0);
    expect(exifSegments(fixture('photo1_export.jpg'))).toHaveLength(1);
    const ai = fixture('ai_edit.jpg');
    expect(headerSegments(ai).map(s => s.marker).slice(0, 3)).toEqual([0xe1, 0xe0, 0xe1]);
    expect(isExif(ai, headerSegments(ai)[0])).toBe(false);
  });

  test.each(CASES)('%s', (_label, jpeg, at) => {
    const out = withRights(jpeg, seg);
    /* exactly one Exif block: ours, in place */
    const exif = exifSegments(out);
    expect(exif).toHaveLength(1);
    expect(out.subarray(exif[0].start, exif[0].end)).toEqual(seg);
    /* right after the start of image, or after a leading APP0 segment */
    expect(headerSegments(out).findIndex(s => s.start === exif[0].start)).toBe(at);
    /* Artist and Copyright */
    const tags = asciiTags(out);
    expect(tags[ARTIST]).toBe('Chris Christie');
    expect(tags[COPYRIGHT]).toBe('Copyright 2026 Chris Christie. All rights reserved.');
    /* everything else is unchanged */
    expect(same(withoutExif(out), withoutExif(jpeg))).toBe(true);
    /* and it still decodes to the same pixels */
    const a = decodeJpeg(jpeg, { orient: false }), b = decodeJpeg(out);
    expect([b.width, b.height]).toEqual([a.width, a.height]);
    expect(same(b.data, a.data)).toBe(true);
  });

  test('the encoder Orientation goes with its Exif block, so encode upright pixels', () => {
    const jpeg = encoded(orientationExif(6));
    expect(jpegOrientation(jpeg)).toBe(6);
    expect(jpegOrientation(withRights(jpeg, seg))).toBe(1);
  });

  test('names outside ASCII are written as UTF-8, and short values sit in the entry', () => {
    const out = withRights(plainJfif, rightsSegment('Zoë Ångström', 2025));
    expect(asciiTags(out)[ARTIST]).toBe('Zoë Ångström');
    expect(asciiTags(out)[COPYRIGHT]).toBe('Copyright 2025 Zoë Ångström. All rights reserved.');
    expect(asciiTags(withRights(plainJfif, rightsSegment('Al', 2025)))[ARTIST]).toBe('Al');
  });

  test('the year defaults to this year', () => {
    const tags = asciiTags(withRights(plainJfif, rightsSegment('A B')));
    expect(tags[COPYRIGHT]).toBe('Copyright ' + new Date().getFullYear() + ' A B. All rights reserved.');
  });

  test('the segment is a well formed APP1 Exif block', () => {
    expect([seg[0], seg[1]]).toEqual([0xff, 0xe1]);
    expect((seg[2] << 8) | seg[3]).toBe(seg.length - 2);
    expect(String.fromCharCode(...seg.subarray(4, 10))).toBe('Exif\0\0');
    expect(String.fromCharCode(...seg.subarray(10, 12))).toBe('II');
  });

  test('bytes that are not a JPEG come back unchanged', () => {
    const png = fixture('png_exif.png');
    expect(withRights(png, seg)).toBe(png);
    expect(withRights(new Uint8Array(0), seg)).toHaveLength(0);
  });
});
