// Layout rules: frame shapes, the profile mosaic and the reading room pacing.

/* aspect ratio of a width and height, kept between 1:4 and 4:1 (square when the sizes are missing) */
function ratio(w: number, h: number): number {
  const r = w / h;
  return Number.isNaN(r) ? 1 : Math.min(4, Math.max(0.25, r));
}

/* a grid tile keeps the photo's own shape (the prototype's arOf) */
export function tileAspect(w: number, h: number): number {
  return +ratio(w, h).toFixed(4);
}

/* a carousel takes the shape of its first photo, kept between 2:3 and 2:1; a single photo keeps its own shape (frAr) */
export function frameAspect(w: number, h: number, count: number): number {
  const r = ratio(w, h);
  return +(count > 1 ? Math.min(2, Math.max(0.66, r)) : r).toFixed(4);
}

/* tall tiles only where enough posts follow to fill around them, so the grid has no holes (mosaicHTML) */
export function mosaicTile(i: number, n: number): 'tall-right' | 'tall-left' | null {
  if (i % 10 === 2 && i + 2 < n) return 'tall-right';
  if (i % 10 === 5 && i + 4 < n) return 'tall-left';
  return null;
}

export type Plate<T> = { kind: 'dip'; a: T; b: T } | { kind: 'v' | 'matw' | 'bleed'; a: T };

/* pacing for the reading room: similar verticals pair up, other verticals sit inset,
   landscapes alternate full bleed and inset */
export function pace<T extends { w: number; h: number }>(items: T[]): Plate<T>[] {
  const out: Plate<T>[] = [];
  let land = 0;
  for (let i = 0; i < items.length; i++) {
    const a = items[i], ar = a.w / a.h, b = items[i + 1], br = b ? b.w / b.h : 0;
    if (ar < 0.95 && b && br < 0.95 && Math.abs(ar - br) < 0.12) {
      out.push({ kind: 'dip', a, b });
      i++;
      continue;
    }
    if (ar < 0.95) {
      out.push({ kind: 'v', a });
      continue;
    }
    out.push({ kind: land++ % 2 ? 'matw' : 'bleed', a });
  }
  return out;
}
