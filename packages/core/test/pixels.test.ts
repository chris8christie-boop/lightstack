// Decoding, orientation, resizing, luma, the black and white check and the blurhash placeholder.
import { isBlurhashValid } from 'blurhash';
import { encode as encodeJpeg } from 'jpeg-js';
import { describe, expect, test } from 'vitest';
import { SIZES, blurhashOf, decodeJpeg, isMono, jpegOrientation, orientRgba, resampleRgba, resizeRgba, sampleRgba, toGray } from '../src';
import type { Rgba } from '../src';
import { ascii, concat, fixture, rgbaOf } from './helpers';

/* an image whose red channel numbers the pixels, to follow where each one goes */
function numbered(w: number, h: number, step = 1): Rgba {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([i * step, 0, 0, 255], i * 4);
  return { width: w, height: h, data };
}
const reds = (img: Rgba) => Array.from({ length: img.height }, (_, y) => Array.from({ length: img.width }, (_, x) => img.data[(y * img.width + x) * 4]));
const solid = (w: number, h: number, rgb: [number, number, number]): Rgba => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([...rgb, 255], i * 4);
  return { width: w, height: h, data };
};

/* an Exif block with only an Orientation tag */
const orientationExif = (o: number) =>
  concat(ascii('Exif\0\0'), [0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, o, 0, 0, 0, 0, 0, 0, 0]);

/* a 32 by 16 JPEG, left half red and right half blue, with an optional Orientation */
function twoTone(orientation?: number): Uint8Array {
  const w = 32, h = 16, data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(i % w < w / 2 ? [220, 30, 30, 255] : [30, 30, 220, 255], i * 4);
  const img: Parameters<typeof encodeJpeg>[0] & { exifBuffer?: Uint8Array } = { width: w, height: h, data };
  if (orientation) img.exifBuffer = orientationExif(orientation);
  return new Uint8Array(encodeJpeg(img, 95).data);
}

describe('orientation', () => {
  /* the 3 by 2 image  0 1 2 / 3 4 5  as each EXIF Orientation shows it */
  test.each([
    [1, [[0, 1, 2], [3, 4, 5]]],
    [2, [[2, 1, 0], [5, 4, 3]]],
    [3, [[5, 4, 3], [2, 1, 0]]],
    [4, [[3, 4, 5], [0, 1, 2]]],
    [5, [[0, 3], [1, 4], [2, 5]]],
    [6, [[3, 0], [4, 1], [5, 2]]],
    [7, [[5, 2], [4, 1], [3, 0]]],
    [8, [[2, 5], [1, 4], [0, 3]]],
  ])('Orientation %i', (o, expected) => {
    expect(reds(orientRgba(numbered(3, 2), o))).toEqual(expected);
  });

  test('decodeJpeg turns the pixels upright, as browsers do', () => {
    const jpeg = twoTone(6);
    expect(jpegOrientation(jpeg)).toBe(6);
    const stored = decodeJpeg(jpeg, { orient: false }), upright = decodeJpeg(jpeg);
    expect([stored.width, stored.height]).toEqual([32, 16]);
    expect([upright.width, upright.height]).toEqual([16, 32]);
    /* a quarter turn clockwise puts the left (red) half on top */
    expect(upright.data[0]).toBeGreaterThan(150);
    expect(upright.data[(31 * 16 + 15) * 4 + 2]).toBeGreaterThan(150);
    expect(upright.data).toEqual(orientRgba(stored, 6).data);
  });

  test('no Exif means Orientation 1', () => {
    expect(jpegOrientation(twoTone())).toBe(1);
    expect(jpegOrientation(fixture('photo3_noexif.jpg'))).toBe(1);
    expect(jpegOrientation(ascii('not a jpeg'))).toBe(1);
  });
});

describe('decodeJpeg', () => {
  test('a fixture', () => {
    const img = decodeJpeg(fixture('photo1_export.jpg'));
    expect([img.width, img.height]).toEqual([2550, 1700]);
    expect(img.data).toHaveLength(2550 * 1700 * 4);
  });

  test('refuses what is not a JPEG, and images over the size limit', () => {
    expect(() => decodeJpeg(fixture('png_exif.png'))).toThrow();
    expect(() => decodeJpeg(fixture('photo1_export.jpg'), { maxResolutionInMP: 2 })).toThrow();
  });
});

describe('resizing', () => {
  test('area averaging', () => {
    const row = { width: 3, height: 1, data: Uint8ClampedArray.from([0, 0, 0, 255, 90, 90, 90, 255, 180, 180, 180, 255]) };
    /* each output pixel covers one and a half input pixels */
    expect(Array.from(resampleRgba(row, 2, 1).data)).toEqual([30, 30, 30, 255, 150, 150, 150, 255]);
    /* 0 2 4 6 / 8 10 12 14 / ... averaged in blocks of 2 by 2 */
    expect(reds(resampleRgba(numbered(4, 4, 2), 2, 2))).toEqual([
      [5, 9],
      [21, 25],
    ]);
  });

  test.each([
    [2550, 1700, SIZES.display.max, [1600, 1067]],
    [1334, 2000, SIZES.display.max, [1067, 1600]],
    [3000, 2000, SIZES.thumb.max, [800, 533]],
    [1600, 1067, SIZES.thumb.max, [800, 534]],
    [3300, 2200, SIZES.large.max, [3200, 2133]],
  ])('%i by %i to a long edge of %i', (w, h, max, size) => {
    const out = resizeRgba(solid(w, h, [10, 20, 30]), max);
    expect([out.width, out.height]).toEqual(size);
    expect(Array.from(out.data.subarray(0, 4))).toEqual([10, 20, 30, 255]);
  });

  test('never upscales', () => {
    const small = solid(800, 533, [1, 2, 3]);
    expect(resizeRgba(small, 1600)).toBe(small);
    expect(resizeRgba(small, 800)).toBe(small);
  });

  test('sampling reads points with bilinear filtering', () => {
    const row = { width: 4, height: 1, data: Uint8ClampedArray.from([0, 0, 0, 255, 40, 40, 40, 255, 80, 80, 80, 255, 120, 120, 120, 255]) };
    expect(Array.from(sampleRgba(row, 2, 1).data)).toEqual([20, 20, 20, 255, 100, 100, 100, 255]);
  });
});

describe('toGray', () => {
  test('luma at a long edge of 256', () => {
    const g = toGray(solid(512, 256, [100, 150, 200]));
    expect([g.w, g.h]).toEqual([256, 128]);
    expect(g.g[0]).toBeCloseTo(0.299 * 100 + 0.587 * 150 + 0.114 * 200, 3);
  });

  test('the display size of a 3:2 photo gives 256 by 171', () => {
    const g = toGray(resizeRgba(decodeJpeg(fixture('photo1_export.jpg')), SIZES.display.max));
    expect([g.w, g.h]).toEqual([256, 171]);
  });
});

describe('isMono', () => {
  /* the prototype's three sizes, then the check on the 800 px thumb */
  const thumbOf = (name: string) => resizeRgba(resizeRgba(resizeRgba(rgbaOf(name), SIZES.large.max), SIZES.display.max), SIZES.thumb.max);

  /* The prototype's verdicts, measured in Chromium. caption_ai_words.jpg and xmp_tool.jpg are left out: they
     are grey gradients with fine colour noise whose mean colour (6.4 in Chromium, 7.6 here, black and white
     below 7) depends on how the JPEG decoder upsamples colour. */
  test.each([
    ['photo1_export.jpg', false],
    ['photo2_export.jpg', true],
    ['photo3_noexif.jpg', false],
    ['extra1.jpg', true],
    ['near_dup_landscape.jpg', false],
    ['pol_bw_export.jpg', true],
    ['pos_bw_crop.jpg', true],
    ['pos_vertical.jpg', false],
    ['ai_edit.jpg', false],
    ['ai_marked.jpg', false],
    ['ai_gen_with_camera.jpg', true],
    ['small.jpg', false],
    ['png_exif.png', false],
    ['png_ztxt_prompt.png', false],
  ])('%s gives %s', (name, mono) => {
    expect(isMono(thumbOf(name))).toBe(mono);
  });

  test('a small strongly coloured spot still counts', () => {
    const img = solid(800, 534, [128, 128, 128]);
    expect(isMono(img)).toBe(true);
    /* a red band across 5 percent of the height */
    for (let y = 250; y < 277; y++) for (let x = 0; x < 800; x++) img.data.set([200, 40, 40], (y * 800 + x) * 4);
    expect(isMono(img)).toBe(false);
  });

  test('a sepia tone is not black and white', () => {
    expect(isMono(solid(800, 534, [112, 66, 20]))).toBe(false);
  });
});

describe('blurhashOf', () => {
  test('a valid 4 by 3 blurhash', () => {
    const hash = blurhashOf(resizeRgba(decodeJpeg(fixture('photo1_export.jpg')), SIZES.display.max));
    expect(hash).toHaveLength(28);
    expect(isBlurhashValid(hash).result).toBe(true);
  });

  test('the same pixels give the same hash, different pixels a different one', () => {
    const a = blurhashOf(solid(64, 48, [200, 40, 40])), b = blurhashOf(solid(64, 48, [200, 40, 40])), c = blurhashOf(solid(64, 48, [40, 40, 200]));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  test('works on a Uint8Array as well', () => {
    const img = solid(40, 30, [10, 200, 10]);
    expect(blurhashOf({ ...img, data: new Uint8Array(img.data) })).toBe(blurhashOf(img));
  });
});
