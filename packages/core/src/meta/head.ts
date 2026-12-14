// The bytes metadata is read from (the prototype's headBytes), over any random access reader.
import { concatBytes } from '../bytes';
import { HEAD_BYTES } from '../constants';

/* reads up to `len` bytes at `pos`; fewer only at the end of the file */
export type ByteReader = (pos: number, len: number) => Promise<Uint8Array>;

const WINDOW = 4194304;

/**
 * Metadata comes from the first 2 MB, and for a larger PNG from every chunk but the image data, so text
 * written after it is read too. The result is also what the device uploads for the server's second check.
 * `read` can wrap a browser File (`file.slice(pos, pos + len).arrayBuffer()`) or an expo-file-system FileHandle.
 */
export async function headBytes(size: number, read: ByteReader): Promise<Uint8Array> {
  const h = await read(0, Math.min(size, HEAD_BYTES));
  if (size <= h.length || h.length < 33 || h[0] !== 0x89 || h[1] !== 0x50 || h[2] !== 0x4e || h[3] !== 0x47) return h;
  const parts = [h.subarray(0, 8)];
  let o = 8, total = 8, buf = h, at = 0, steps = 0;
  /* chunk headers are read through a 4 MB window, so a file with many small chunks needs few reads */
  const bytes = async (pos: number, len: number) => {
    if (pos < at || pos + len > at + buf.length) {
      at = pos;
      buf = await read(pos, Math.min(size, pos + Math.max(len, WINDOW)) - pos);
    }
    return buf.subarray(pos - at, pos - at + len);
  };
  while (o + 12 <= size && steps++ < 20000 && total < WINDOW) {
    const c = await bytes(o, 8);
    if (c.length < 8) break;
    const len = c[0] * 16777216 + (c[1] << 16) + (c[2] << 8) + c[3], type = String.fromCharCode(c[4], c[5], c[6], c[7]);
    if (o + 12 + len > size) break;
    if (type !== 'IDAT' && len <= 1048576) {
      const b = (await bytes(o, 12 + len)).slice();
      parts.push(b);
      total += b.length;
    }
    if (type === 'IEND') break;
    o += 12 + len;
  }
  return concatBytes(parts);
}
