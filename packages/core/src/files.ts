// Checks on a chosen photo before and after decoding, with the prototype's messages (prepFrame, addFiles).
import { MAX_FILE_BYTES, MAX_PHOTOS, MIN_LONG_EDGE, RAW_EXT } from './constants';
import { plural } from './time';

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
  if (type.startsWith('video/')) return name + ' is a video. Lightstack is for photos only.';
  if (type === 'image/gif') return name + ' is a GIF. Choose a photo.';
  if (RAW_EXT.test(f.name || '')) return name + ' is a RAW file. Choose your finished photos, then use Verify with RAW.';
  if (!/^image\/(jpeg|jpg|pjpeg|png|webp|heic|heif|avif)$/.test(type) && !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(f.name || '')) {
    return name + ' isn’t a photo we can use. Use a JPEG, PNG or WebP.';
  }
  if (f.size > MAX_FILE_BYTES) return name + ' is too big (over 120 MB). Save a smaller JPEG and try again.';
  return null;
}

/* readMeta found gen: the file says it was fully generated */
export function generatedRefusal(name: string): string {
  return nameOf(name) + ' was made by AI, so we left it out. Your own photos edited with AI are fine. They get a label.';
}

/* the long edge is under MIN_LONG_EDGE */
export function tooSmallRefusal(name: string): string {
  return nameOf(name) + ' is too small. Its longest side needs at least ' + MIN_LONG_EDGE + ' pixels.';
}

/* the file could not be decoded; HEIC gets advice to export a JPEG */
export function unreadableRefusal(name: string, heic: boolean): string {
  return heic ? 'HEIC photos only open in Safari. Save ' + nameOf(name) + ' as a JPEG and try again.' : nameOf(name) + ' couldn’t be opened. Save it as a JPEG and try again.';
}

/* resizing or encoding the three sizes failed */
export function prepareFailedRefusal(name: string): string {
  return 'Something went wrong with ' + nameOf(name) + '. Save it as a JPEG and try again.';
}

/* the trust line under a photo's details: verification first, then the AI label. `hasCamera` is whether
   the photo's camera data names a camera (x.cam); `ai` and `aiFromFile` are the post's AI label and
   whether it came from markers in the files rather than from the photographer */
export function checkLine(p: { raw: boolean; rawScore: number; cr: boolean; hasCamera: boolean; ai: boolean; aiFromFile: boolean }): string {
  const a = p.raw
    ? 'Checked against its original RAW file (' + p.rawScore.toFixed(2) + ' match).'
    : p.cr
      ? 'The file shows where it came from (Content Credentials).'
      : p.hasCamera
        ? 'The file has camera details.'
        : 'The file has no camera details.';
  return a + (p.ai ? (p.aiFromFile ? ' It shows signs of AI editing.' : ' The photographer says they used AI.') : ' No signs of AI.');
}

/* the composer's other messages */
export const postMessages = {
  preparing: (k: number, total: number) => 'Getting photo ' + k + ' of ' + total + ' ready',
  /* more photos chosen than the post has room for */
  tooMany: (chosen: number, room: number) =>
    room > 0 ? 'You can add up to ' + MAX_PHOTOS + ' photos, so ' + plural(chosen - room, 'photo was', 'photos were') + ' left out.' : 'This post already has ' + MAX_PHOTOS + ' photos, the most you can add.',
  noneAdded: 'None of these photos could be added.',
  allRemoved: 'You removed every photo. Choose some to start again.',
  aiFound: 'One of these photos shows signs of AI editing, so the post will get an AI label.',
  aiLocked: 'One of these photos shows signs of AI editing, so the post has an AI label.',
  /* the edit form, when the label came from the files */
  aiStays: 'These photos show signs of AI editing, so the label has to stay on.',
  aiHint: 'Turn this on if you used AI to change the photo, like swapping the sky.',
  /* the spam guard: the server refuses a 21st post within 24 hours */
  postLimit: 'You’ve posted 20 times in the last 24 hours. That’s the limit, so try again later.',
  /* the count under the strip: "3 photos, swipe to see them all · 1 verified with RAW" */
  count: (n: number, verified: number) => (n ? plural(n, 'photo', 'photos') + (n > 1 ? ', swipe to see them all' : '') + (verified ? ' · ' + verified + ' verified with RAW' : '') : ''),
} as const;
