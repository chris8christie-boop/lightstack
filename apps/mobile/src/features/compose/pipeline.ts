/**
 * The photo pipeline on the device (SPEC section 6), using the prototype's rules from @lightstack/core:
 * refuse what can't be posted, read the camera data and AI markers from the first 2 MB, make the three
 * sizes as fresh JPEGs (which strips every metadata block, so GPS and serial numbers never leave the
 * device), and work out black and white, the blurhash and the RAW matcher's grey image from the thumb.
 * The copyright block is written into each file just before it uploads.
 */
import {
  blurhashOf,
  decodeJpeg,
  emptyMeta,
  fileRefusal,
  generatedRefusal,
  headBytes,
  isMono,
  MIN_LONG_EDGE,
  prepareFailedRefusal,
  readMeta,
  tooSmallRefusal,
  toGray,
  unreadableRefusal,
  heicLike,
  type ByteReader,
  type Gray,
  type Meta,
} from '@lightstack/core';
import { File as FsFile, FileMode } from 'expo-file-system';
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import { Platform } from 'react-native';

export type Size = { uri: string; w: number; h: number };

export type Frame = {
  /** a local id for lists and removal */
  key: string;
  name: string;
  meta: Meta;
  large: Size;
  display: Size;
  thumb: Size;
  mono: boolean;
  blurhash: string;
  /** the display image as grey at 256 px, for matching RAW files */
  gray: Gray;
  raw: { score: number; hash: string } | null;
  /** storage paths already uploaded, so a retry skips them */
  up: { display?: string; thumb?: string; large?: string };
};

export type Picked = { uri: string; name: string; type: string; size: number; width: number; height: number };

/** The three sizes (SPEC section 6): long edge and JPEG quality. */
const LARGE = { edge: 3200, q: 0.92 };
const DISPLAY = { edge: 1600, q: 0.88 };
const THUMB = { edge: 800, q: 0.82 };

let seq = 0;

/** Reads parts of a local file: a file handle on phones, the Blob on the web. */
export async function openReader(uri: string): Promise<{ size: number; read: ByteReader; close: () => void }> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    return {
      size: blob.size,
      read: async (pos, len) => new Uint8Array(await blob.slice(pos, pos + len).arrayBuffer()),
      close: () => {},
    };
  }
  const handle = new FsFile(uri).open(FileMode.ReadOnly);
  return {
    size: handle.size ?? 0,
    read: async (pos, len) => {
      handle.offset = pos;
      return handle.readBytes(len);
    },
    close: () => handle.close(),
  };
}

/** The whole of a local file. */
export async function readAll(uri: string): Promise<Uint8Array> {
  if (Platform.OS === 'web') return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  return new Uint8Array(await new FsFile(uri).arrayBuffer());
}

function fit(w: number, h: number, edge: number): { width: number; height: number } | null {
  const s = edge / Math.max(w, h);
  return s >= 1 ? null : { width: Math.round(w * s), height: Math.round(h * s) };
}

/** Frees a native image as soon as it is done with, so a 40 MP photo is not held three times over. */
function free(o: { release?: () => void } | null | undefined) {
  try {
    o?.release?.();
  } catch {
    /* already released */
  }
}

async function render(src: string | ImageRef, resize?: { width: number; height: number } | null): Promise<ImageRef> {
  const ctx = ImageManipulator.manipulate(src);
  try {
    if (resize) ctx.resize(resize);
    return await ctx.renderAsync();
  } finally {
    free(ctx);
  }
}

async function encode(src: ImageRef, w: number, h: number, size: { edge: number; q: number }): Promise<{ ref: ImageRef; out: Size }> {
  const ref = await render(src, fit(w, h, size.edge));
  try {
    const saved = await ref.saveAsync({ format: SaveFormat.JPEG, compress: size.q });
    return { ref, out: { uri: saved.uri, w: saved.width, h: saved.height } };
  } catch (e) {
    free(ref);
    throw e;
  }
}

/** One photo: the checks, then three sizes, then the facts kept as data. */
export async function prepareFrame(p: Picked): Promise<{ frame: Frame } | { err: string; gen?: boolean }> {
  const refusal = fileRefusal({ name: p.name, type: p.type, size: p.size });
  if (refusal) return { err: refusal };

  let meta: Meta;
  let head: Uint8Array | null = null;
  try {
    const r = await openReader(p.uri);
    try {
      head = await headBytes(r.size || p.size, r.read);
    } finally {
      r.close();
    }
    meta = readMeta(head);
  } catch {
    meta = emptyMeta();
  }
  if (meta.gen) return { err: generatedRefusal(p.name), gen: true };
  const heic = heicLike(p.type, p.name, head);
  head = null;

  let base: ImageRef;
  try {
    base = await render(p.uri);
  } catch {
    // phones decode HEIC natively, so the advice about Safari is for the web only
    return { err: unreadableRefusal(p.name, heic && Platform.OS === 'web') };
  }
  const W = base.width || p.width;
  const H = base.height || p.height;
  if (Math.max(W, H) < MIN_LONG_EDGE) {
    free(base);
    return { err: tooSmallRefusal(p.name) };
  }

  const refs: ImageRef[] = [base];
  try {
    const large = await encode(base, W, H, LARGE);
    refs.push(large.ref);
    free(base);
    const display = await encode(large.ref, large.out.w, large.out.h, DISPLAY);
    refs.push(display.ref);
    free(large.ref);
    const thumb = await encode(display.ref, display.out.w, display.out.h, THUMB);
    refs.push(thumb.ref);
    // the manipulator writes upright pixels with no orientation tag
    const px = decodeJpeg(await readAll(thumb.out.uri), { orient: false });
    return {
      frame: {
        key: 'f' + Date.now().toString(36) + (seq++).toString(36),
        name: p.name,
        meta,
        large: large.out,
        display: display.out,
        thumb: thumb.out,
        mono: isMono(px),
        blurhash: blurhashOf(px),
        gray: toGray(px, 256),
        raw: null,
        up: {},
      },
    };
  } catch {
    return { err: prepareFailedRefusal(p.name) };
  } finally {
    for (const r of refs) free(r);
  }
}
