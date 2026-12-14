// Checks on a chosen photo before and after decoding, with the prototype's messages (prepFrame, addFiles).
import { MAX_FILE_BYTES, MAX_PHOTOS, MIN_LONG_EDGE, RAW_EXT } from './constants';
import { plural, waitLabel } from './time';

const nameOf = (name: string) => String(name || '') || 'This file';

/* HEIC and HEIF, by type, name or the brand in the file's ftyp box */
export function heicLike(type: string, name: string, head?: Uint8Array | null): boolean {
  if (/^image\/hei[cf]/i.test(type || '') || /\.hei[cf]s?$/i.test(name || '')) return true;
  if (head && head.length > 12 && head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    return /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(String.fromCharCode(head[8], head[9], head[10], head[11]));
  }
  return false;
}

/* the checks prepFrame makes before reading a file: video, GIF, RAW, not a photo type, or too big */
export function fileRefusal(f: { name: string; type: string; size: number }): string | null {
  const type = String(f.type || '').toLowerCase(), name = nameOf(f.name);
  if (type.startsWith('video/')) return name + ' is a video. LightStack takes photos only.';
  if (type === 'image/gif') return name + ' is a GIF. Choose a photo.';
  if (RAW_EXT.test(f.name || '')) return name + ' is a RAW file. Choose your finished photos, then use Verify with RAW.';
  if (!/^image\/(jpeg|jpg|pjpeg|png|webp|heic|heif|avif)$/.test(type) && !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name || '')) {
    return name + ' is not a JPEG, PNG or WebP photo.';
  }
  if (f.size > MAX_FILE_BYTES) return name + ' is over 120 MB. Export a smaller JPEG.';
  return null;
}

/* readMeta found gen: the file says it was fully generated */
export function generatedRefusal(name: string): string {
  return nameOf(name) + ' is marked as fully AI generated, so it was left out. AI edits on your own photos are fine and get a label.';
}

/* the long edge is under MIN_LONG_EDGE */
export function tooSmallRefusal(name: string): string {
  return nameOf(name) + ' is too small. Use at least ' + MIN_LONG_EDGE + ' pixels on the long edge.';
}

/* the file could not be decoded; HEIC gets advice to export a JPEG */
export function unreadableRefusal(name: string, heic: boolean): string {
  return heic ? 'HEIC photos open in Safari only. Export ' + nameOf(name) + ' as a high quality JPEG.' : nameOf(name) + ' could not be read here. Export it as a JPEG.';
}

/* resizing or encoding the three sizes failed */
export function prepareFailedRefusal(name: string): string {
  return 'Could not prepare ' + nameOf(name) + '. Try exporting it again as a JPEG.';
}

/* the trust line under a photo's details: verification first, then the AI label. `hasCamera` is whether
   the photo's camera data names a camera (x.cam); `ai` and `aiFromFile` are the post's AI label and
   whether it came from markers in the files rather than from the photographer */
export function checkLine(p: { raw: boolean; rawScore: number; cr: boolean; hasCamera: boolean; ai: boolean; aiFromFile: boolean }): string {
  const a = p.raw
    ? 'Verified against its RAW file on the photographer’s device (' + p.rawScore.toFixed(2) + ').'
    : p.cr
      ? 'Content Credentials found in the file.'
      : p.hasCamera
        ? 'Camera data found in the file.'
        : 'No camera data in the file.';
  return a + (p.ai ? (p.aiFromFile ? ' AI edit markers found in the files.' : ' AI edits declared by the photographer.') : ' No AI markers found.');
}

/* the composer's other messages */
export const postMessages = {
  preparing: (k: number, total: number) => 'Preparing photo ' + k + ' of ' + total,
  /* more photos chosen than the post has room for */
  tooMany: (chosen: number, room: number) =>
    room > 0 ? 'Up to ' + MAX_PHOTOS + ' photos per post, so ' + plural(chosen - room, 'photo was', 'photos were') + ' left out.' : 'This post already has ' + MAX_PHOTOS + ' photos.',
  noneAdded: 'No photos could be added.',
  allRemoved: 'All photos were removed. Choose photos to start again.',
  aiFound: 'AI edits were found in one of these files, so the post will carry the AI label.',
  aiLocked: 'AI edit markers were found in one of these files, so the post carries the AI label.',
  /* the edit form, when the label came from the files */
  aiStays: 'AI edit markers were found in the files, so the label stays on.',
  aiHint: 'Turn on if you used generative fill, sky replacement or AI retouching.',
  /* the one post a day limit, before choosing and when sharing */
  paceWait: (ms: number) => 'You can post again in ' + waitLabel(ms) + '. Share your best frames, not the whole shoot.',
  oneADay: (ms: number) => 'One post a day. You can post again in ' + waitLabel(ms) + '.',
  /* the count under the strip: "3 photos, swipe to see all · 1 verified with RAW" */
  count: (n: number, verified: number) => (n ? plural(n, 'photo', 'photos') + (n > 1 ? ', swipe to see all' : '') + (verified ? ' · ' + verified + ' verified with RAW' : '') : ''),
} as const;
