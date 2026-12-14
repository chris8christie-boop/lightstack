// PNG chunk walk (the prototype's pngInfo): the eXIf chunk and the text chunks.
import { dataView } from '../bytes';

export type PngInfo = { dv: DataView; tiffAt: number; texts: Array<[string, string]> };

/* null when the bytes are not a PNG. Text values are read from tEXt and uncompressed iTXt chunks;
   for zTXt and compressed iTXt only the keyword is kept, which is enough to spot generation settings */
export function pngInfo(u8: Uint8Array): PngInfo | null {
  if (u8.length < 33 || u8[0] !== 0x89 || u8[1] !== 0x50 || u8[2] !== 0x4e || u8[3] !== 0x47) return null;
  const dv = dataView(u8), texts: Array<[string, string]> = [];
  const asc = (a: number, b: number) => {
    let s = '';
    for (let i = a; i < b; i++) if (u8[i]) s += String.fromCharCode(u8[i]);
    return s;
  };
  let o = 8, tiffAt = -1;
  while (o + 12 <= u8.length && texts.length < 40) {
    const len = dv.getUint32(o), type = asc(o + 4, o + 8), d = o + 8;
    if (d + len > u8.length) break;
    if (type === 'eXIf' && tiffAt < 0) tiffAt = d;
    else if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      let z = d;
      while (z < d + len && u8[z]) z++;
      const key = asc(d, Math.min(z, d + 80));
      let v = '';
      if (type === 'tEXt') v = asc(z + 1, Math.min(d + len, z + 4001));
      else if (type === 'iTXt' && u8[z + 1] === 0) {
        /* skip the compression method, the language tag and the translated keyword */
        let q = z + 3;
        while (q < d + len && u8[q]) q++;
        q++;
        while (q < d + len && u8[q]) q++;
        q++;
        v = asc(q, Math.min(d + len, q + 4000));
      }
      texts.push([key, v]);
    } else if (type === 'IEND') break;
    o = d + len + 4;
  }
  return { dv, tiffAt, texts };
}
