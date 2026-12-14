// Time labels with a fixed "now". Dates are built in local time, so the tests pass in any time zone.
import { describe, expect, test } from 'vitest';
import { ago, agoLong, fullDate, monthYear, plural, postMessages, waitLabel } from '../src';

const NOW = new Date(2026, 11, 14, 12, 0, 0).getTime(); // 14 Dec 2026, midday
const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;

describe('ago and agoLong', () => {
  test.each([
    [0, 'just now', 'Just now'],
    [59 * S, 'just now', 'Just now'],
    [60 * S, '1m', '1 minute ago'],
    [5 * M + 30 * S, '5m', '5 minutes ago'],
    [59 * M, '59m', '59 minutes ago'],
    [H, '1h', '1 hour ago'],
    [2 * H + 59 * M, '2h', '2 hours ago'],
    [23 * H, '23h', '23 hours ago'],
    [D, '1d', '1 day ago'],
    [3 * D, '3d', '3 days ago'],
    [7 * D - S, '6d', '6 days ago'],
    [7 * D, '7 Dec', '7 Dec'],
  ])('%i ms before now', (before, short, long) => {
    expect(ago(NOW - before, NOW)).toBe(short);
    expect(agoLong(NOW - before, NOW)).toBe(long);
  });

  test('the year shows only when it is not this year', () => {
    expect(ago(new Date(2026, 0, 3, 9).getTime(), NOW)).toBe('3 Jan');
    expect(ago(new Date(2025, 8, 3, 9).getTime(), NOW)).toBe('3 Sep 2025');
    expect(agoLong(new Date(2024, 1, 29, 9).getTime(), NOW)).toBe('29 Feb 2024');
  });

  test('a time in the future, or no time, is just now', () => {
    expect(ago(NOW + 5 * M, NOW)).toBe('just now');
    expect(agoLong(Number.NaN, NOW)).toBe('Just now');
    expect(ago(0, NOW)).toBe('just now');
  });

  test('now defaults to the clock', () => {
    expect(ago(Date.now() - 2 * H)).toBe('2h');
    expect(agoLong(Date.now() - 2 * H)).toBe('2 hours ago');
  });
});

describe('dates', () => {
  test('fullDate and monthYear', () => {
    const t = new Date(2024, 8, 3, 18, 30).getTime();
    expect(fullDate(t)).toBe('3 Sep 2024');
    expect(monthYear(t)).toBe('Sep 2024');
  });
});

describe('waitLabel', () => {
  test.each([
    [6 * H, '6h'],
    [5 * H + 30 * M, '5h 30m'],
    [5 * H + 29 * M + 1 * S, '5h 30m'],
    [12 * M, '12m'],
    [61 * S, '2m'],
    [1, '1m'],
    [0, '0m'],
    [23 * H + 59 * M + 30 * S, '24h'],
  ])('%i ms gives %j', (ms, label) => {
    expect(waitLabel(ms)).toBe(label);
  });

  test('in the composer messages', () => {
    expect(postMessages.paceWait(5 * H + 30 * M)).toBe('You can post again in 5h 30m. Share your best frames, not the whole shoot.');
    expect(postMessages.oneADay(12 * M)).toBe('One post a day. You can post again in 12m.');
  });
});

describe('plural and counts', () => {
  test('plural', () => {
    expect(plural(1, 'photo', 'photos')).toBe('1 photo');
    expect(plural(0, 'photo', 'photos')).toBe('0 photos');
    expect(plural(3, 'photo', 'photos')).toBe('3 photos');
  });

  test('composer messages', () => {
    expect(postMessages.count(1, 0)).toBe('1 photo');
    expect(postMessages.count(3, 1)).toBe('3 photos, swipe to see all · 1 verified with RAW');
    expect(postMessages.count(0, 0)).toBe('');
    expect(postMessages.tooMany(12, 10)).toBe('Up to 10 photos per post, so 2 photos were left out.');
    expect(postMessages.tooMany(11, 10)).toBe('Up to 10 photos per post, so 1 photo was left out.');
    expect(postMessages.tooMany(3, 0)).toBe('This post already has 10 photos.');
    expect(postMessages.preparing(2, 5)).toBe('Preparing photo 2 of 5');
  });
});
