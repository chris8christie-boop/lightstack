// Test helpers: fixture files from design/fixtures, small file builders, and the prototype's prepFrame order.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode as decodePng } from 'fast-png';
import {
  MIN_LONG_EDGE,
  decodeJpeg,
  fileRefusal,
  generatedRefusal,
  headBytes,
  heicLike,
  jpegInfo,
  readMeta,
  tooSmallRefusal,
  unreadableRefusal,
} from '../src';
import type { Meta, Rgba } from '../src';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/* packages/core/../../design/fixtures */
export const FIXTURES = path.resolve(HERE, '..', '..', '..', 'design', 'fixtures');

export const fixture = (name: string): Uint8Array => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));

/* a random access reader over bytes in memory, counting what was read */
export function memoryReader(bytes: Uint8Array) {
  const reads: Array<[number, number]> = [];
  const read = async (pos: number, len: number) => {
    reads.push([pos, len]);
    return bytes.slice(pos, Math.min(bytes.length, pos + len));
  };
  return { read, reads };
}

/* where a text first appears in the bytes, or -1 */
export const indexOfText = (bytes: Uint8Array, text: string): number => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).indexOf(text, 0, 'latin1');

export const ascii = (s: string): Uint8Array => Uint8Array.from(s, c => c.charCodeAt(0));

export function concat(...parts: Array<Uint8Array | number[]>): Uint8Array {
  return Uint8Array.from(parts.flatMap(p => Array.from(p)));
}

/* a JPEG marker segment with its length field */
export const segment = (marker: number, payload: Uint8Array): Uint8Array =>
  concat([0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 255], payload);

/* the header of a JPEG: start of image, the given segments, then a start of scan and some image data */
export const jpegWith = (segments: Uint8Array[], data: Uint8Array = ascii('image data')): Uint8Array =>
  concat([0xff, 0xd8], ...segments, [0xff, 0xda, 0, 2], data, [0xff, 0xd9]);

/* an XMP APP1 segment */
export const xmpSegment = (xml: string): Uint8Array => segment(0xe1, concat(ascii('http://ns.adobe.com/xap/1.0/\0'), ascii(xml)));

/* the Exif APP1 segment of a JPEG fixture, length field included */
export function exifSegmentOf(jpeg: Uint8Array): Uint8Array {
  const at = jpegInfo(jpeg)!.tiffAt - 10;
  return jpeg.slice(at, at + 2 + ((jpeg[at + 2] << 8) | jpeg[at + 3]));
}

/* a PNG with the given chunks after its header (checksums are left at zero; the readers do not check them) */
export function pngWith(chunks: Array<[type: string, payload: Uint8Array]>): Uint8Array {
  const chunk = (type: string, p: Uint8Array) => concat([p.length >>> 24, (p.length >> 16) & 255, (p.length >> 8) & 255, p.length & 255], ascii(type), p, [0, 0, 0, 0]);
  const ihdr = Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  return concat([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], chunk('IHDR', ihdr), ...chunks.map(([t, p]) => chunk(t, p)), chunk('IEND', new Uint8Array(0)));
}

/* RGBA pixels of a JPEG or PNG fixture, the way a browser would decode it */
export function rgbaOf(name: string): Rgba {
  const bytes = fixture(name);
  if (!/\.png$/i.test(name)) return decodeJpeg(bytes);
  const p = decodePng(bytes);
  const src = p.data, ch = p.channels, out = new Uint8ClampedArray(p.width * p.height * 4);
  if (p.depth !== 8 || ch < 3) throw new Error('Only 8 bit RGB and RGBA PNGs are expected in the fixtures');
  for (let i = 0, j = 0; j < out.length; i += ch, j += 4) {
    out[j] = src[i];
    out[j + 1] = src[i + 1];
    out[j + 2] = src[i + 2];
    out[j + 3] = ch === 4 ? src[i + 3] : 255;
  }
  return { width: p.width, height: p.height, data: out };
}

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', cr2: '' };
export const typeOf = (name: string): string => TYPES[name.split('.').pop()!.toLowerCase()] ?? '';

/* width and height of a photo the way the browser would decode it, or null when it cannot be decoded here */
export function decodedSize(name: string, bytes: Uint8Array): { w: number; h: number } | null {
  try {
    if (/\.png$/i.test(name)) {
      const p = decodePng(bytes);
      return { w: p.width, h: p.height };
    }
    const j = decodeJpeg(bytes);
    return { w: j.width, h: j.height };
  } catch {
    return null;
  }
}

/* the prototype's prepFrame, up to the resizing: the first refusal, or the frame's metadata */
export async function prepare(name: string): Promise<{ err: string; meta?: Meta } | { err: null; meta: Meta; w: number; h: number }> {
  const bytes = fixture(name);
  const refusal = fileRefusal({ name, type: typeOf(name), size: bytes.length });
  if (refusal) return { err: refusal };
  const head = await headBytes(bytes.length, memoryReader(bytes).read);
  const meta = readMeta(head);
  if (meta.gen) return { err: generatedRefusal(name), meta };
  const heic = heicLike(typeOf(name), name, head);
  const size = decodedSize(name, bytes);
  if (!size) return { err: unreadableRefusal(name, heic), meta };
  if (Math.max(size.w, size.h) < MIN_LONG_EDGE) return { err: tooSmallRefusal(name), meta };
  return { err: null, meta, ...size };
}
