// The package runs in browsers, React Native (Hermes) and Node, so src may not reach for Node built ins or the DOM.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, expectTypeOf, test } from 'vitest';
import * as core from '../src';
import type { CameraData, CaptionToken, Genre, Gray, Meta, Plate, Rgba, TiffTags } from '../src';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []));

/* the code without its comments, which may name what it avoids */
const code = (file: string) =>
  fs
    .readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

const FORBIDDEN: Array<[RegExp, string]> = [
  [/\bBuffer\b/, 'Buffer'],
  [/\brequire\s*\(/, 'require'],
  [/\bprocess\./, 'process'],
  [/\bTextDecoder\b/, 'TextDecoder'],
  [/\b(document|window|navigator|self|globalThis)\b/, 'a browser global'],
  [/\b(HTMLCanvasElement|OffscreenCanvas|CanvasRenderingContext2D|createImageBitmap|ImageData|Image|Blob|File|FileReader|URL|atob|btoa)\b/, 'a DOM or web API'],
  [/\b(localeCompare|toLocale\w*|Intl)\b/, 'locale dependent behaviour'],
  [/\(\?<[=!]/, 'a lookbehind'],
];

describe('portable source', () => {
  const sources = files(SRC);

  test('every source file is checked', () => {
    expect(sources.length).toBeGreaterThan(15);
  });

  test.each(sources.map(f => [path.relative(SRC, f), f]))('%s uses no Node or DOM APIs', (_name, file) => {
    const text = code(file);
    for (const [re, what] of FORBIDDEN) expect(re.test(text) ? what : '').toBe('');
  });

  test.each(sources.map(f => [path.relative(SRC, f), f]))('%s imports only relative modules, jpeg-js and blurhash', (_name, file) => {
    const specs = Array.from(fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export)[^'"]*from\s+'([^']+)'/gm), m => m[1]);
    for (const s of specs) expect(s.startsWith('./') || s.startsWith('../') || s === 'jpeg-js' || s === 'blurhash' ? '' : s).toBe('');
    /* extensionless relative imports, for every bundler */
    for (const s of specs) expect(/\.(ts|js)$/.test(s) ? s : '').toBe('');
  });
});

describe('public API', () => {
  test('the names other packages rely on', () => {
    const names = [
      'GENRES', 'SIZES', 'MIN_LONG_EDGE', 'MAX_FILE_BYTES', 'MAX_RAW_BYTES', 'MAX_PHOTOS', 'RAW_PASS', 'HEAD_BYTES', 'CAPTURE_TYPES',
      'ago', 'agoLong', 'fullDate', 'monthYear', 'waitLabel', 'plural',
      'captionTokens', 'hashtags', 'seriesKey', 'initials', 'avatarColor', 'suggestHandle', 'isValidHandle', 'normalizeWebsite', 'isValidEmail',
      'frameAspect', 'tileAspect', 'mosaicTile', 'pace',
      'cameraValues', 'cameraLine', 'formatExif',
      'emptyMeta', 'readMeta', 'headBytes', 'heicLike', 'fileRefusal', 'generatedRefusal', 'tooSmallRefusal', 'unreadableRefusal', 'checkLine',
      'rightsSegment', 'withRights',
      'decodeJpeg', 'resizeRgba', 'toGray', 'isMono', 'blurhashOf',
      'RAW_EXT', 'isRawName', 'isTiff', 'largestJpeg', 'scanRaw', 'matchScore', 'normModel', 'rawCandidates', 'rawMessages',
    ];
    expect(names.filter(n => !(n in core))).toEqual([]);
  });

  test('the public types', () => {
    expectTypeOf<Genre>().toEqualTypeOf<(typeof core.GENRES)[number]>();
    expectTypeOf<CaptionToken['type']>().toEqualTypeOf<'text' | 'hashtag' | 'mention'>();
    expectTypeOf<Plate<number>['kind']>().toEqualTypeOf<'dip' | 'v' | 'matw' | 'bleed'>();
    expectTypeOf<Meta['x']>().toEqualTypeOf<CameraData>();
    expectTypeOf<Rgba['width']>().toBeNumber();
    expectTypeOf<Gray['g']>().toEqualTypeOf<Float32Array>();
    expectTypeOf<TiffTags['model']>().toEqualTypeOf<string | undefined>();
  });

  test('constants', () => {
    expect(core.GENRES).toEqual(['Portrait', 'Landscape', 'Street', 'Documentary', 'Fashion', 'Architecture', 'Wildlife', 'Fine art', 'Commercial', 'Sport', 'Wedding', 'Travel']);
    expect(core.SIZES).toEqual({ large: { max: 3200, quality: 0.92 }, display: { max: 1600, quality: 0.88 }, thumb: { max: 800, quality: 0.82 } });
    expect([core.MIN_LONG_EDGE, core.MAX_FILE_BYTES, core.MAX_RAW_BYTES, core.MAX_PHOTOS, core.RAW_PASS, core.HEAD_BYTES]).toEqual([1080, 120e6, 300e6, 10, 0.65, 2097152]);
    expect(Object.keys(core.CAPTURE_TYPES)).toContain('digitalcapture');
    expect(core.isRawName('IMG_1.CR3')).toBe(true);
    expect(core.isRawName('IMG_1.jpg')).toBe(false);
  });
});
