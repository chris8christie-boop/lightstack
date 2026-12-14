// Frame shapes, the profile mosaic and the reading room pacing.
import { describe, expect, test } from 'vitest';
import { frameAspect, mosaicTile, pace, tileAspect } from '../src';
import type { Plate } from '../src';

describe('frameAspect and tileAspect', () => {
  test.each([
    [3000, 2000, 1, 1.5],
    [2000, 3000, 1, 0.6667],
    [1600, 1067, 1, 1.4995],
    [2000, 3000, 2, 0.6667],
    [1000, 2000, 2, 0.66],
    [4000, 1000, 3, 2],
    [1000, 1000, 10, 1],
    [5000, 1000, 1, 4],
    [1000, 5000, 1, 0.25],
  ])('%i by %i in a post of %i', (w, h, count, ar) => {
    expect(frameAspect(w, h, count)).toBe(ar);
  });

  test('a grid tile keeps the photo shape between 1:4 and 4:1', () => {
    expect(tileAspect(2000, 3000)).toBe(0.6667);
    expect(tileAspect(9000, 1000)).toBe(4);
    expect(tileAspect(100, 900)).toBe(0.25);
  });

  test('missing sizes give a square', () => {
    expect(tileAspect(0, 0)).toBe(1);
    expect(frameAspect(Number.NaN, 100, 2)).toBe(1);
  });
});

describe('mosaicTile', () => {
  const layout = (n: number) => Array.from({ length: n }, (_, i) => mosaicTile(i, n));

  test('tall tiles at positions 2 and 5 of every ten', () => {
    const tiles = layout(20);
    expect(tiles.map((t, i) => (t ? i + ' ' + t : '')).filter(Boolean)).toEqual(['2 tall-right', '5 tall-left', '12 tall-right', '15 tall-left']);
  });

  test('only where enough posts follow to fill around them', () => {
    expect(layout(4)).toEqual([null, null, null, null]);
    expect(layout(5)[2]).toBe('tall-right');
    expect(layout(9)[5]).toBeNull();
    expect(layout(10)[5]).toBe('tall-left');
    expect(layout(14)[12]).toBeNull();
    expect(layout(15)[12]).toBe('tall-right');
  });
});

describe('pace', () => {
  const photo = (w: number, h: number, id: string) => ({ w, h, id });
  const kinds = (plates: Plate<{ id: string }>[]) => plates.map(p => (p.kind === 'dip' ? 'dip ' + p.a.id + '+' + p.b.id : p.kind + ' ' + p.a.id));

  test('similar verticals pair up', () => {
    expect(kinds(pace([photo(2000, 3000, 'a'), photo(1800, 2700, 'b')]))).toEqual(['dip a+b']);
    /* 0.667 and 0.75 differ by less than 0.12 */
    expect(kinds(pace([photo(2000, 3000, 'a'), photo(3000, 4000, 'b')]))).toEqual(['dip a+b']);
  });

  test('verticals of different shapes sit inset on their own', () => {
    expect(kinds(pace([photo(2000, 3000, 'a'), photo(1000, 2000, 'b')]))).toEqual(['v a', 'v b']);
    expect(kinds(pace([photo(2000, 3000, 'a')]))).toEqual(['v a']);
  });

  test('landscapes alternate full bleed and inset', () => {
    expect(kinds(pace([photo(3000, 2000, 'a'), photo(3000, 2000, 'b'), photo(3000, 2000, 'c')]))).toEqual(['bleed a', 'matw b', 'bleed c']);
  });

  test('a mixed sequence', () => {
    const items = [
      photo(3000, 2000, 'l1'),
      photo(2000, 3000, 'v1'),
      photo(2000, 3000, 'v2'),
      photo(2000, 3000, 'v3'),
      photo(3000, 2000, 'l2'),
      photo(2000, 2000, 'sq'),
      photo(1000, 2000, 'v4'),
      photo(3000, 2000, 'l3'),
    ];
    expect(kinds(pace(items))).toEqual(['bleed l1', 'dip v1+v2', 'v v3', 'matw l2', 'bleed sq', 'v v4', 'matw l3']);
  });

  test('a nearly square photo counts as a landscape', () => {
    expect(kinds(pace([photo(950, 1000, 'a'), photo(940, 1000, 'b')]))).toEqual(['bleed a', 'v b']);
  });

  test('the items are passed through', () => {
    const a = photo(2000, 3000, 'a'), b = photo(2000, 3000, 'b');
    const [plate] = pace([a, b]);
    expect(plate.kind === 'dip' && plate.a === a && plate.b === b).toBe(true);
    expect(pace([])).toEqual([]);
  });
});
