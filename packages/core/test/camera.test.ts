// Camera data for display: formatExif, the camera card values and the composer line.
import { describe, expect, test } from 'vitest';
import { cameraLine, cameraParts, cameraValues, formatExif, readMeta } from '../src';
import { fixture } from './helpers';

describe('formatExif', () => {
  test.each([
    ['Canon', 'Canon EOS 6D', 'Canon EOS 6D'],
    ['LEICA CAMERA AG', 'LEICA Q2', 'Leica Q2'],
    ['SONY', 'ILCE-7M4', 'Sony ILCE-7M4'],
    ['NIKON CORPORATION', 'NIKON Z 8', 'Nikon Z 8'],
    ['FUJIFILM', 'X-T5', 'Fujifilm X-T5'],
    ['OLYMPUS IMAGING CORP.', 'E-M1MarkII', 'Olympus E-M1MarkII'],
    ['OM Digital Solutions', 'OM-1', 'OM-1'],
    ['Apple', 'iPhone 15 Pro', 'Apple iPhone 15 Pro'],
    ['Panasonic', 'DC-S5M2', 'Panasonic DC-S5M2'],
    ['RICOH IMAGING COMPANY, LTD.', 'RICOH GR III', 'Ricoh GR III'],
    ['', 'X100V', 'X100V'],
    ['Hasselblad', '', 'Hasselblad'],
  ])('%j and %j give %j', (make, model, cam) => {
    expect(formatExif({ make, model, iso: 100 }).x.cam).toBe(cam);
  });

  test('settings', () => {
    const { x } = formatExif({ make: 'Canon', model: 'Canon EOS 6D', focal: 50, fnum: 2.8, exp: 0.005, iso: 100, dto: '2024:05:12 14:22:01', lens: 'EF24-70mm f/2.8L II USM' });
    expect(x).toEqual({ cam: 'Canon EOS 6D', lens: 'EF24-70mm f/2.8L II USM', f: '50mm', a: 'f/2.8', e: '1/200', iso: 'ISO 100', d: '12 May 2024' });
  });

  test.each([
    [{ focal: 23.04 }, { f: '23mm' }],
    [{ focal: 18.5 }, { f: '18.5mm' }],
    [{ fnum: 8 }, { a: 'f/8' }],
    [{ fnum: 1.4 }, { a: 'f/1.4' }],
    [{ exp: 1 / 8000 }, { e: '1/8000' }],
    [{ exp: 0.3 }, { e: '0.3s' }],
    [{ exp: 2 }, { e: '2s' }],
    [{ exp: 30 }, { e: '30s' }],
    [{ iso: 6400.4 }, { iso: 'ISO 6400' }],
    [{ dto: '2025:09:03 10:05:44' }, { d: '3 Sep 2025' }],
    [{ dto: '2025:13:03 10:05:44' }, {}],
    [{ dto: '0000:00:00 00:00:00' }, {}],
    [{ lens: '0.0 mm f/0.0' }, {}],
    [{ lens: '----' }, {}],
    [{ focal: 0, fnum: 0, exp: 0, iso: 0 }, {}],
  ])('%o gives %o', (tags, expected) => {
    expect(formatExif(tags).x).toEqual(expected);
  });

  test('camera data means a camera name and at least one setting or a date', () => {
    expect(formatExif({ make: 'Canon', model: 'Canon EOS 6D' }).cam).toBe(false);
    expect(formatExif({ fnum: 2.8, iso: 100 }).cam).toBe(false);
    expect(formatExif({ model: 'X-T5', dto: '2026:02:11 17:40:00' }).cam).toBe(true);
    expect(formatExif({ model: 'X-T5', exp: 0.004 }).cam).toBe(true);
  });

  test('long names are cut to 80 characters', () => {
    const { x } = formatExif({ model: 'M'.repeat(100), lens: 'L'.repeat(100), iso: 100 });
    expect(x.cam).toHaveLength(80);
    expect(x.lens).toHaveLength(80);
  });
});

describe('cameraValues, cameraParts and cameraLine', () => {
  const leica = readMeta(fixture('photo2_export.jpg')).x;
  const canon = readMeta(fixture('photo1_export.jpg')).x;

  test('the value row for the Leica Q2 sample', () => {
    expect(cameraValues(leica)).toEqual(['ISO 200', '28 mm', 'ƒ1.7', '1/125 s']);
  });

  test('values that are missing are left out', () => {
    expect(cameraValues({ e: '2s' })).toEqual(['2 s']);
    expect(cameraValues({ e: '0.5s', a: 'f/8' })).toEqual(['ƒ8', '0.5 s']);
    expect(cameraValues({})).toEqual([]);
  });

  test('the detail view parts', () => {
    expect(cameraParts(canon)).toEqual({ cam: 'Canon EOS 6D', lens: 'EF24-70mm f/2.8L II USM', set: '50mm · f/2.8 · 1/200 · ISO 100', date: '12 May 2024' });
    expect(cameraParts({})).toEqual({ cam: '', lens: '', set: '', date: '' });
  });

  test('the composer line', () => {
    expect(cameraLine(canon)).toBe('Canon EOS 6D · 50mm · f/2.8 · 1/200 · ISO 100');
    expect(cameraLine(leica)).toBe('Leica Q2 · 28mm · f/1.7 · 1/125 · ISO 200');
    expect(cameraLine({ cam: 'X-T5', d: '11 Feb 2026' })).toBe('X-T5');
    expect(cameraLine({ cam: 'Canon EOS 6D' })).toBe('');
    expect(cameraLine({ a: 'f/2.8' })).toBe('');
    expect(cameraLine(readMeta(fixture('photo3_noexif.jpg')).x)).toBe('');
  });
});
