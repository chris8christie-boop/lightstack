// RAW pairs from design/fixtures/README.md, through the real pipeline: scanRaw, the preview decoded to
// luma at 256 px, the photo decoded, taken to the 1600 px display size and then to luma at 256 px (as the
// prototype did), candidates by capture time and camera, then the structure match.
import { describe, expect, it } from 'vitest';
import {
  RAW_PASS,
  decodeJpeg,
  findAscii,
  formatExif,
  isTiff,
  largestJpeg,
  matchScore,
  normModel,
  rawCandidates,
  rawMessages,
  readMeta,
  resizeRgba,
  scanRaw,
  toGray,
  walkJpeg,
} from '../src';
import type { Gray, Meta, TiffTags } from '../src';
import { cells, grad, hpass, integral, ncc, rotate } from '../src/raw/match';
import { fixture } from './helpers';

/* the coarse stage of matchScore: the best scores over rotations, scales and positions, highest first */
function coarseScores(R: Gray, E: Gray): number[] {
  const A = E.w / E.h;
  const gw = A >= 1 ? 24 : Math.max(6, Math.round(24 * A)), gh = A >= 1 ? Math.max(6, Math.round(24 / A)) : 24;
  const ev = cells(E, integral(E), 0, 0, E.w, E.h, gw, gh), es = grad(ev, gw, gh), eh = hpass(ev, gw, gh);
  const out: number[] = [];
  for (let rot = 0; rot < 4; rot++) {
    const G = rot ? rotate(R, rot) : R, IG = integral(G), base = Math.min(G.w, G.h * A);
    for (const s of [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64]) {
      const ww = base * s, wh = ww / A;
      if (ww < 12 || wh < 12) continue;
      const fx = G.w - ww, fy = G.h - wh, nx = fx > 1 ? 8 : 0, ny = fy > 1 ? 8 : 0;
      for (let yi = 0; yi <= ny; yi++)
        for (let xi = 0; xi <= nx; xi++) {
          const v = cells(G, IG, nx ? (fx * xi) / nx : fx / 2, ny ? (fy * yi) / ny : fy / 2, ww, wh, gw, gh);
          out.push(Math.max(ncc(es, grad(v, gw, gh)), ncc(eh, hpass(v, gw, gh))));
        }
    }
  }
  return out.sort((a, b) => b - a);
}

type Verdict = { kind: 'verified' | 'refused'; score: number; tolerance?: number } | { kind: 'mismatch' };

/* the README's RAW table. Scores must be within 0.05 of the README, with one documented exception:
   raw1.cr2 with photo3_noexif.jpg (an unrelated photo) measures 0.32 here against 0.27 in the prototype.
   Investigation: the prototype run in Chromium gives exactly the README numbers; this package's matchScore
   on Chromium's own 256 px luma arrays gives the same scores to four decimals; and this package's area
   averaging on Chromium's decoded pixels gives 0.267 for this pair (every pair within 0.016). The drift comes
   from jpeg-js decoding the two files slightly differently from Chromium's libjpeg-turbo (mean luma
   difference 0.6 and 0.3 levels), which is enough to change the winner of a near tie in the coarse search
   (see the test below), so the refinement starts elsewhere. Only unrelated photos have such ties; real
   matches have a clear winner and agree within 0.005. */
const TABLE: Array<[raw: string, photo: string, expected: Verdict]> = [
  ['raw1.cr2', 'photo1_export.jpg', { kind: 'verified', score: 0.98 }],
  ['raw1.cr2', 'pos_bw_crop.jpg', { kind: 'verified', score: 0.92 }],
  ['raw1.cr2', 'near_dup_landscape.jpg', { kind: 'verified', score: 0.91 }],
  ['raw1.cr2', 'pos_vertical.jpg', { kind: 'verified', score: 0.72 }],
  ['raw1.cr2', 'pol_bw_export.jpg', { kind: 'refused', score: 0.32 }],
  ['raw1.cr2', 'extra1.jpg', { kind: 'refused', score: 0.3 }],
  ['raw1.cr2', 'photo3_noexif.jpg', { kind: 'refused', score: 0.27, tolerance: 0.06 }],
  ['raw1.cr2', 'photo2_export.jpg', { kind: 'mismatch' }],
  ['raw_pol.cr2', 'pol_bw_export.jpg', { kind: 'verified', score: 0.73 }],
  ['raw_pol.cr2', 'near_dup_landscape.jpg', { kind: 'refused', score: 0.31 }],
  ['raw_pol.cr2', 'photo1_export.jpg', { kind: 'mismatch' }],
];

const raws = new Map<string, { t: TiffTags; R: Gray }>();
function readRaw(name: string) {
  let r = raws.get(name);
  if (!r) {
    const sc = scanRaw(fixture(name));
    expect(sc.preview, name + ' preview').not.toBeNull();
    r = { t: sc.t, R: toGray(decodeJpeg(sc.preview!), 256) };
    raws.set(name, r);
  }
  return r;
}

const photos = new Map<string, { meta: Meta; E: Gray }>();
function readPhoto(name: string) {
  let p = photos.get(name);
  if (!p) {
    const bytes = fixture(name);
    const large = resizeRgba(decodeJpeg(bytes), 3200);
    const display = resizeRgba(large, 1600);
    p = { meta: readMeta(bytes), E: toGray(display, 256) };
    photos.set(name, p);
  }
  return p;
}

describe('RAW containers', () => {
  it('reads the camera data and the preview of both fake CR2 files', () => {
    for (const name of ['raw1.cr2', 'raw_pol.cr2']) {
      const u8 = fixture(name);
      expect(isTiff(u8, 0)).toBe(true);
      const sc = scanRaw(u8);
      expect(sc.t.make).toBe('Canon');
      expect(sc.t.model).toBe('Canon EOS 6D');
      expect(sc.t.dto).toMatch(/^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/);
      const f = formatExif(sc.t);
      expect(f.x.cam).toBe('Canon EOS 6D');
      expect(f.cam).toBe(true);
      const jp = largestJpeg(u8)!;
      expect(jp.w * jp.h).toBeGreaterThan(64 * 64);
      expect(Array.from(sc.preview!.subarray(0, 3))).toEqual([0xff, 0xd8, 0xff]);
      expect(sc.preview!.length).toBe(jp.end - jp.start);
      const img = decodeJpeg(sc.preview!);
      expect([img.width, img.height]).toEqual([jp.w, jp.h]);
    }
  });

  it('skips small thumbnails and broken images and finds the largest preview', () => {
    const big = fixture('small.jpg');
    const walk = walkJpeg(big, 0);
    expect(walk && 'end' in walk ? [walk.w, walk.h, walk.end] : null).toEqual([800, 533, big.length]);
    /* a truncated copy, then the real one */
    const junk = new Uint8Array([1, 2, 3, 0xff, 0xd8, 0xff]);
    const both = new Uint8Array(junk.length + 4000 + big.length);
    both.set(junk, 0);
    both.set(big.subarray(0, 4000), junk.length);
    both.set(big, junk.length + 4000);
    const jp = largestJpeg(both)!;
    expect(jp).toEqual({ start: junk.length + 4000, end: both.length, w: 800, h: 533 });
    expect(largestJpeg(new Uint8Array(100))).toBeNull();
    expect(findAscii(new TextEncoder().encode('xxCMT1yy'), 'CMT1', 100)).toBe(2);
    expect(findAscii(new TextEncoder().encode('xxCMT1yy'), 'CMT2', 100)).toBe(-1);
  });

  it('normalises camera models for comparison', () => {
    expect(normModel('Canon EOS 6D')).toBe(normModel('CANON EOS-6D'));
    expect(normModel('')).toBe('');
  });
});

describe('RAW candidates', () => {
  const f = (dto: string, model: string, verified = false) => ({ dto, model, verified });
  it('keeps photos taken at the same second, or photos without a time when none match', () => {
    const raw = { dto: '2024:09:03 07:12:40', model: 'Canon EOS 6D' };
    expect(rawCandidates(raw, [f('2024:09:03 07:12:40', 'Canon EOS 6D'), f('2024:09:03 07:15:00', 'Canon EOS 6D'), f('', '')])).toEqual([0]);
    expect(rawCandidates(raw, [f('2024:09:03 07:15:00', 'Canon EOS 6D'), f('', '')])).toEqual([1]);
    expect(rawCandidates(raw, [f('', ''), f('', 'Canon EOS 6D')])).toEqual([0, 1]);
  });
  it('drops photos from another camera and photos already verified', () => {
    const raw = { dto: '', model: 'Canon EOS 6D' };
    expect(rawCandidates(raw, [f('', 'LEICA Q2'), f('', 'CANON EOS 6D'), f('', '', true)])).toEqual([1]);
    expect(rawCandidates({ dto: '', model: '' }, [f('', 'LEICA Q2')])).toEqual([0]);
  });
});

describe('RAW pairs from the fixtures README', () => {
  const measured: string[] = [];
  for (const [rawName, photoName, expected] of TABLE) {
    it(rawName + ' with ' + photoName, () => {
      const raw = readRaw(rawName), photo = readPhoto(photoName);
      const cand = rawCandidates({ dto: String(raw.t.dto || ''), model: String(raw.t.model || '') }, [{ dto: photo.meta.dto, model: photo.meta.model, verified: false }]);
      if (expected.kind === 'mismatch') {
        expect(cand).toEqual([]);
        expect(rawMessages.noCandidate(rawName)).toBe(rawName + ' wasn’t taken with the same camera at the same time as any photo in this post.');
        measured.push(rawName + ' ' + photoName + ': capture time and camera do not match');
        return;
      }
      expect(cand).toEqual([0]);
      const score = matchScore(raw.R, photo.E);
      measured.push(rawName + ' ' + photoName + ': ' + score.toFixed(3) + ' (README ' + expected.score.toFixed(2) + ')');
      expect(score >= RAW_PASS ? 'verified' : 'refused').toBe(expected.kind);
      expect(Math.abs(score - expected.score)).toBeLessThanOrEqual(expected.tolerance ?? 0.05);
      const f = formatExif(raw.t);
      const line = score >= RAW_PASS ? rawMessages.verified(rawName, 1, f.x.cam ?? '', f.x.d ?? '', score) : rawMessages.tooLow(rawName, score);
      expect(line).toMatch(
        score >= RAW_PASS
          ? /^raw\w*\.cr2 matches photo 1 \(Canon EOS 6D, \d{1,2} [A-Z][a-z]{2} \d{4}, 0\.\d\d match\)\.$/
          : /^raw\w*\.cr2 doesn’t match any photo here closely enough \(best 0\.\d\d, needs 0\.65\)\. Big crops and photos made from several shots don’t pass\.$/,
      );
    });
  }
  it('the unrelated photo with the documented tolerance has a low, flat top in the coarse search', () => {
    /* no window really matches, so four unrelated windows score within 0.01 and decoder noise picks the winner */
    const flat = coarseScores(readRaw('raw1.cr2').R, readPhoto('photo3_noexif.jpg').E);
    expect(flat[0] - flat[3]).toBeLessThan(0.01);
    expect(flat[0]).toBeLessThan(0.3);
    /* real matches have a clear peak */
    for (const name of ['photo1_export.jpg', 'pos_bw_crop.jpg', 'pos_vertical.jpg']) {
      expect(coarseScores(readRaw('raw1.cr2').R, readPhoto(name).E)[0], name).toBeGreaterThan(0.6);
    }
  });
  it('prints the measured scores', () => {
    console.log('RAW scores\n  ' + measured.join('\n  '));
  });
});
