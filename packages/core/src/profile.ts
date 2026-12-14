// Profile fields: handle, website and enquiries email, with the prototype's saveProfile rules and the
// checks on public.profiles in supabase/migrations.
import { normalizeHttpsUrl } from './url';

export const profileMessages = {
  noName: 'Add your name.',
  website: 'That website address does not look right.',
  email: 'That email address does not look right.',
} as const;

/* the profiles.handle check: 3 to 30 lowercase letters, numbers, full stops and underscores */
export function isValidHandle(h: string): boolean {
  return /^[a-z0-9_.]{3,30}$/.test(String(h ?? ''));
}

/* letters that do not split into a base letter and an accent */
const SPECIAL: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ħ: 'h', ŧ: 't', ŀ: 'l' };

/**
 * A handle suggested from a name: "Chris Christie" gives "chris_christie", "Zoë" gives "zoe",
 * "J. R. Smith" gives "j.r.smith". Accents are dropped, spaces and other marks become one underscore,
 * apostrophes are dropped, and a short result is padded with underscores ("al" gives "al_").
 * A name with no Latin letters or digits gives "photographer". The app still checks it is free.
 */
export function suggestHandle(name: string): string {
  let s = String(name ?? '').toLowerCase();
  try {
    s = s.normalize('NFKD');
  } catch {
    /* engines without normalize keep accented letters, which then act as separators */
  }
  s = s
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ßæœøłđðþıħŧŀ]/g, c => SPECIAL[c] ?? '')
    .replace(/['’ʼ`]/g, '')
    .replace(/[^a-z0-9_.]+/g, '_')
    .replace(/[_.]{2,}/g, m => (m.includes('.') ? '.' : '_'))
    .replace(/^[_.]+|[_.]+$/g, '');
  s = s.slice(0, 30).replace(/[_.]+$/, '');
  if (!s) return 'photographer';
  while (s.length < 3) s += '_';
  return s;
}

/**
 * The website rules from saveProfile: "http://" becomes "https://", "https://" is added when missing, the
 * address is normalised like `new URL(s).href`, its host must contain a dot, and it is cut to 120 characters.
 * The result always passes the profiles.website check. An empty input is fine and gives an empty url.
 */
export function normalizeWebsite(input: string): { ok: true; url: string } | { ok: false; error: string } {
  let web = String(input ?? '').trim();
  if (!web) return { ok: true, url: '' };
  web = web.replace(/^http:\/\//i, 'https://');
  if (!/^https:\/\//i.test(web)) web = 'https://' + web;
  const href = normalizeHttpsUrl(web);
  const bad = { ok: false, error: profileMessages.website } as const;
  if (!href) return bad;
  const origin = /^https:\/\/[^/?#]*/.exec(href)?.[0] ?? '';
  const host = origin.slice(8).replace(/:\d+$/, '');
  if (!host.includes('.') || origin.length >= 120) return bad;
  /* cut to 120 like the prototype, without leaving half a percent escape at the end */
  const url = href.length > 120 ? href.slice(0, 120).replace(/%[0-9A-Fa-f]?$/, '') : href;
  return /^https:\/\/[^\s"'<>]{4,115}$/.test(url) ? { ok: true, url } : bad;
}

/* the enquiries email check from saveProfile, within the 100 character limit; pass the trimmed value */
export function isValidEmail(s: string): boolean {
  const v = String(s ?? '');
  return v.length <= 100 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v);
}
