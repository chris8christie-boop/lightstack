// Caption, hashtag and series rules, plus initials and avatar colours.
import { AVATAR_COLORS } from './constants';
import { TAG_CHAR, compareCodePoints, lowerSimple, propRegex } from './unicode';

export type CaptionToken =
  | { type: 'text'; text: string }
  | { type: 'hashtag'; tag: string; text: string }
  | { type: 'mention'; handle: string; text: string };

/* captions: hashtags open search, mentions are tinted. As in the prototype's capHTML, a hashtag or mention
   starts the caption or follows a space or an opening bracket, so an email address is not a mention.
   A hashtag is made of the characters the database keeps in a tag, so tapping one finds its posts. */
const CAPTION_TAG = TAG_CHAR.map(c => '(^|[\\s(])#(' + c + '{1,40})');
const MENTION = /(^|[\s(])@([A-Za-z0-9_.]{1,30})/g;

/**
 * Splits a caption into text, hashtag and mention tokens to render natively (never as HTML).
 * Joining every token's text gives back the input. A hashtag's `tag` is lower cased exactly as the
 * database stores it in posts.tags (it is always one of `hashtags(caption)`), and a mention's `handle`
 * is lower cased like profile handles.
 */
export function captionTokens(text: string): CaptionToken[] {
  const s = String(text ?? '');
  const spans: Array<{ start: number; end: number; token: CaptionToken }> = [];
  const tagRe = propRegex('captionTag', CAPTION_TAG, 'gu');
  for (let m = tagRe.exec(s); m; m = tagRe.exec(s)) {
    const start = m.index + m[1].length, end = m.index + m[0].length;
    spans.push({ start, end, token: { type: 'hashtag', tag: lowerSimple(m[2]), text: s.slice(start, end) } });
  }
  /* a hashtag never contains "@", so mentions found in the plain text are exactly the ones capHTML tints */
  MENTION.lastIndex = 0;
  for (let m = MENTION.exec(s); m; m = MENTION.exec(s)) {
    const start = m.index + m[1].length, end = m.index + m[0].length;
    spans.push({ start, end, token: { type: 'mention', handle: m[2].toLowerCase(), text: s.slice(start, end) } });
  }
  spans.sort((a, b) => a.start - b.start);
  const out: CaptionToken[] = [];
  let at = 0;
  for (const sp of spans) {
    if (sp.start > at) out.push({ type: 'text', text: s.slice(at, sp.start) });
    out.push(sp.token);
    at = sp.end;
  }
  if (at < s.length) out.push({ type: 'text', text: s.slice(at) });
  return out;
}

/* the SQL function post_tags(): regexp_matches(caption, '#([[:alnum:]_]{1,40})', 'g'), lower cased, distinct and sorted */
const SQL_TAG = TAG_CHAR.map(c => '#(' + c + '{1,40})');

/**
 * The hashtags the database stores for a caption, the same as the SQL post_tags(): distinct, lower case,
 * sorted in code point order (the C collation). Unlike captionTokens, a "#" counts anywhere, as it does in
 * the SQL. Characters added in recent Unicode versions can differ with the database's C library, so the
 * tags the server stores are the record; compare them as a set.
 */
export function hashtags(caption: string): string[] {
  const s = String(caption ?? '');
  const re = propRegex('sqlTag', SQL_TAG, 'gu');
  const found = new Set<string>();
  for (let m = re.exec(s); m; m = re.exec(s)) found.add(lowerSimple(m[1]));
  return Array.from(found).sort(compareCodePoints);
}

/**
 * The posts.series_key generated column:
 * btrim(lower(regexp_replace(series, '[^A-Za-z0-9]+', '_', 'g')), '_'). Empty for an empty series.
 */
export function seriesKey(series: string): string {
  return String(series ?? '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .toLowerCase()
    .replace(/^_+|_+$/g, '');
}

/* first letters of the first and last words, "?" without a name */
export function initials(name: string): string {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  const first = (s: string) => String.fromCodePoint(s.codePointAt(0) ?? 63);
  return (first(w[0]) + (w.length > 1 ? first(w[w.length - 1]) : '')).toUpperCase();
}

/* the avatar background for a member id (the prototype's hue) */
export function avatarColor(id: string): string {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
