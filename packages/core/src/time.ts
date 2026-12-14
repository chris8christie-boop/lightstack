// Time labels, ported from the prototype's ago, agoLong, fullDate, monthYear, plural and dur.
// Dates use the device's local time zone, like the prototype. `now` is a parameter so tests are deterministic.
import { MONTHS } from './constants';

/* a usable time stamp, or the fallback */
const num = (v: unknown, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

/* "3 Sep", or "3 Sep 2024" when it is not this year */
function dayMonth(t: number, now: number): string {
  const d = new Date(num(t, 0));
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date(now).getFullYear() ? ' ' + d.getFullYear() : '');
}

/* short label for feeds: "just now", "5m", "2h", "3d", then the date */
export function ago(t: number, now: number = Date.now()): string {
  const s = (now - num(t, now)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 604800) return Math.floor(s / 86400) + 'd';
  return dayMonth(t, now);
}

/* long label for detail views: "Just now", "2 hours ago", then the date */
export function agoLong(t: number, now: number = Date.now()): string {
  const s = (now - num(t, now)) / 1000;
  const u = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : 's') + ' ago';
  if (s < 60) return 'Just now';
  if (s < 3600) return u(Math.floor(s / 60), 'minute');
  if (s < 86400) return u(Math.floor(s / 3600), 'hour');
  if (s < 604800) return u(Math.floor(s / 86400), 'day');
  return dayMonth(t, now);
}

/* "3 Sep 2024" */
export function fullDate(t: number): string {
  const d = new Date(num(t, 0));
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}

/* "Sep 2024" */
export function monthYear(t: number): string {
  const d = new Date(num(t, 0));
  return MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}

/* time left before the next post: "6h", "5h 30m", "12m" (the prototype's dur) */
export function waitLabel(ms: number): string {
  const m = Math.ceil(ms / 60000);
  const h = Math.floor(m / 60);
  return h ? h + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm';
}

/* "1 photo", "3 photos" */
export function plural(n: number, one: string, many: string): string {
  return n + ' ' + (n === 1 ? one : many);
}
