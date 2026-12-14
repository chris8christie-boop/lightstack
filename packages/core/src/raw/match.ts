// Structure match between a RAW's preview and a finished photo (the prototype's matchScore and helpers).
// Both images are luma at a long edge of 256 (toGray). The photo is compared with crops of the preview at
// several scales and positions, in four rotations and with small tilts, on a coarse grid of cell averages.
import type { Gray } from '../pixels';

/* summed area table, so the mean of any rectangle is four lookups */
export function integral(G: Gray): Float64Array {
  const w = G.w, h = G.h, g = G.g, W = w + 1, I = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += g[y * w + x];
      I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row;
    }
  }
  return I;
}

/* means of a gw by gh grid of cells over the window (x0, y0, ww, wh) */
export function cells(G: Gray, I: Float64Array, x0: number, y0: number, ww: number, wh: number, gw: number, gh: number): Float32Array {
  const out = new Float32Array(gw * gh), W = G.w + 1;
  for (let j = 0; j < gh; j++) {
    const y1 = Math.min(G.h - 1, Math.round(y0 + (wh * j) / gh)), y2 = Math.max(y1 + 1, Math.min(G.h, Math.round(y0 + (wh * (j + 1)) / gh)));
    for (let i = 0; i < gw; i++) {
      const x1 = Math.min(G.w - 1, Math.round(x0 + (ww * i) / gw)), x2 = Math.max(x1 + 1, Math.min(G.w, Math.round(x0 + (ww * (i + 1)) / gw)));
      out[j * gw + i] = (I[y2 * W + x2] - I[y1 * W + x2] - I[y2 * W + x1] + I[y1 * W + x1]) / ((x2 - x1) * (y2 - y1));
    }
  }
  return out;
}

/* normalised cross correlation, 0 when either side is flat */
export function ncc(a: Float32Array, b: Float32Array): number {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= n;
  mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma, y = b[i] - mb;
    sab += x * y;
    saa += x * x;
    sbb += y * y;
  }
  return saa > 1e-6 && sbb > 1e-6 ? sab / Math.sqrt(saa * sbb) : 0;
}

/* quarter turns: k = 1 clockwise, 2 half turn, 3 anticlockwise */
export function rotate(G: Gray, k: number): Gray {
  const w = G.w, h = G.h, g = G.g, W2 = k % 2 ? h : w, H2 = k % 2 ? w : h, o = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let nx: number, ny: number;
      if (k === 1) {
        nx = h - 1 - y;
        ny = x;
      } else if (k === 2) {
        nx = w - 1 - x;
        ny = h - 1 - y;
      } else {
        nx = y;
        ny = w - 1 - x;
      }
      o[ny * W2 + nx] = g[y * w + x];
    }
  return { w: W2, h: H2, g: o };
}

/* signed differences between neighbouring cells, across then down */
export function grad(v: Float32Array, gw: number, gh: number): Float32Array {
  const f = new Float32Array((gw - 1) * gh + gw * (gh - 1));
  let k = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw - 1; i++) f[k++] = v[j * gw + i + 1] - v[j * gw + i];
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw; i++) f[k++] = v[(j + 1) * gw + i] - v[j * gw + i];
  return f;
}

/* unsigned edge strength with the local average taken out, so tone flips in black and white still line up */
export function hpass(v: Float32Array, gw: number, gh: number): Float32Array {
  const W = gw - 1, H = gh - 1, m = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) m[j * W + i] = Math.hypot(v[j * gw + i + 1] - v[j * gw + i], v[(j + 1) * gw + i] - v[j * gw + i]);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let s = 0, n = 0;
      for (let b = Math.max(0, j - 2); b <= Math.min(H - 1, j + 2); b++)
        for (let a = Math.max(0, i - 2); a <= Math.min(W - 1, i + 2); a++) {
          s += m[b * W + a];
          n++;
        }
      o[j * W + i] = m[j * W + i] - s / n;
    }
  return o;
}

/* a small rotation of the preview, for exports that were straightened */
export function tilt(G: Gray, deg: number, cx: number, cy: number): Gray {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), w = G.w, h = G.h, g = G.g, o = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy;
      let sx = cx + c * dx - s * dy, sy = cy + s * dx + c * dy;
      sx = sx < 0 ? 0 : sx > w - 1.001 ? w - 1.001 : sx;
      sy = sy < 0 ? 0 : sy > h - 1.001 ? h - 1.001 : sy;
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, i = y0 * w + x0;
      o[y * w + x] = (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy;
    }
  return { w, h, g: o };
}

type Best = { r: number; G: Gray; IG: Float64Array; x0: number; y0: number; ww: number; wh: number };

/**
 * How well the photo E lines up with some crop of the RAW preview R, from 0 to 1. Gradients catch exports that
 * kept the tones; the high pass edge map catches black and white conversions that flipped them.
 */
export function matchScore(R: Gray, E: Gray): number {
  const A = E.w / E.h;
  const gw = A >= 1 ? 24 : Math.max(6, Math.round(24 * A)), gh = A >= 1 ? Math.max(6, Math.round(24 / A)) : 24;
  const ev = cells(E, integral(E), 0, 0, E.w, E.h, gw, gh), es = grad(ev, gw, gh), eh = hpass(ev, gw, gh);
  const sc = (G: Gray, IG: Float64Array, x0: number, y0: number, ww: number, wh: number) => {
    const v = cells(G, IG, x0, y0, ww, wh, gw, gh);
    return Math.max(ncc(es, grad(v, gw, gh)), ncc(eh, hpass(v, gw, gh)));
  };
  /* nudges the best window in scale and position, three rounds */
  const refine = (b0: Best): Best => {
    let best = b0;
    const G = b0.G, IG = b0.IG;
    for (let it = 0; it < 3; it++) {
      const b = best, dx = Math.max(1, b.ww * 0.03), dy = Math.max(1, b.wh * 0.03);
      for (const ds of [0.96, 1, 1.04])
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) {
            const ww = Math.min(G.w, b.ww * ds), wh = ww / A;
            if (wh > G.h || ww < 12) continue;
            const x0 = Math.min(G.w - ww, Math.max(0, b.x0 + i * dx)), y0 = Math.min(G.h - wh, Math.max(0, b.y0 + j * dy));
            const r = sc(G, IG, x0, y0, ww, wh);
            if (r > best.r) best = { r, G, IG, x0, y0, ww, wh };
          }
    }
    return best;
  };
  /* coarse search: four rotations, seven crop scales, a 9 by 9 grid of positions */
  let best: Best | null = null;
  for (let rot = 0; rot < 4; rot++) {
    const G = rot ? rotate(R, rot) : R, IG = integral(G), base = Math.min(G.w, G.h * A);
    for (const s of [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64]) {
      const ww = base * s, wh = ww / A;
      if (ww < 12 || wh < 12) continue;
      const fx = G.w - ww, fy = G.h - wh, nx = fx > 1 ? 8 : 0, ny = fy > 1 ? 8 : 0;
      for (let yi = 0; yi <= ny; yi++)
        for (let xi = 0; xi <= nx; xi++) {
          const x0 = nx ? (fx * xi) / nx : fx / 2, y0 = ny ? (fy * yi) / ny : fy / 2;
          const r = sc(G, IG, x0, y0, ww, wh);
          if (r > (best ? best.r : -1)) best = { r, G, IG, x0, y0, ww, wh };
        }
    }
  }
  if (!best) return 0;
  best = refine(best);
  /* small tilts around the best window */
  const b0 = best;
  for (const deg of [-3, -1.5, 1.5, 3]) {
    const G = tilt(b0.G, deg, b0.x0 + b0.ww / 2, b0.y0 + b0.wh / 2), IG = integral(G);
    const c = refine({ r: sc(G, IG, b0.x0, b0.y0, b0.ww, b0.wh), G, IG, x0: b0.x0, y0: b0.y0, ww: b0.ww, wh: b0.wh });
    if (c.r > best.r) best = c;
  }
  return Math.max(0, best.r);
}
