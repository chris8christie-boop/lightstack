// JPEG header walk (the prototype's jpegInfo): finds the Exif block and where the image data starts.
import { dataView } from '../bytes';

export type JpegInfo = { dv: DataView; tiffAt: number; end: number };

/* null when the bytes are not a JPEG. `tiffAt` is the TIFF header of the first Exif block (or -1) and
   `end` is where the header segments stop, so metadata is read from u8[0, end) only */
export function jpegInfo(u8: Uint8Array): JpegInfo | null {
  const dv = dataView(u8);
  if (u8.length < 4 || dv.getUint16(0) !== 0xffd8) return null;
  let o = 2, tiffAt = -1;
  while (o + 4 <= u8.length) {
    if (u8[o] !== 0xff) break;
    const mk = u8[o + 1];
    if (mk === 0xff) {
      o++;
      continue;
    }
    if (mk === 0xda || mk === 0xd9) return { dv, tiffAt, end: o };
    if ((mk >= 0xd0 && mk <= 0xd7) || mk === 0x01) {
      o += 2;
      continue;
    }
    const len = dv.getUint16(o + 2);
    if (len < 2) break;
    if (mk === 0xe1 && tiffAt < 0 && o + 10 <= u8.length && dv.getUint32(o + 4) === 0x45786966 && dv.getUint16(o + 8) === 0) tiffAt = o + 10;
    o += 2 + len;
  }
  return { dv, tiffAt, end: Math.min(o, u8.length) };
}
