// Unicode helpers shared by the caption and hashtag rules.

/* A plain character class for engines without Unicode property escapes: ASCII letters and digits,
   underscore, and the letter blocks of the Basic Multilingual Plane. Only used as a last resort. */
const WORDISH = '0-9A-Z_a-z\\u00AA\\u00B5\\u00BA\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u1FFF\\u2C00-\\u2DFF\\u3005-\\u3007\\u3021-\\u3029\\u3031-\\u3035\\u3041-\\uD7FF\\uF900-\\uFDFF\\uFE70-\\uFEFE\\uFF10-\\uFF19\\uFF21-\\uFF3A\\uFF41-\\uFF5A\\uFF66-\\uFFDC';

/* Regular expressions with Unicode property escapes are built on first use, trying each source in turn,
   so an engine that lacks a property (older Hermes builds) never stops the module from loading. */
const built = new Map<string, RegExp>();
export function propRegex(name: string, sources: string[], flags: string): RegExp {
  let re = built.get(name);
  if (!re) {
    for (const s of sources) {
      try {
        re = new RegExp(s, flags);
        break;
      } catch {
        /* try the next, plainer source */
      }
    }
    if (!re) throw new Error('No usable pattern for ' + name);
    built.set(name, re);
  }
  re.lastIndex = 0;
  return re;
}

/* a hashtag character: PostgreSQL's [[:alnum:]_] under a UTF-8 libc locale (Supabase, PGlite), which is
   Unicode Alphabetic (letters with their vowel signs) plus decimal digits, without THAI CHARACTER PAIYANNOI
   and MAIYAMOK, which libc counts as punctuation */
export const TAG_CHAR = [
  '(?:(?![\\u0E2F\\u0E46])[\\p{Alphabetic}\\p{Nd}_])',
  '(?:(?![\\u0E2F\\u0E46])[\\p{L}\\p{Nl}\\p{Nd}\\p{Mn}\\p{Mc}_])',
  '[' + WORDISH + ']',
];

/* lower case one character at a time with the simple Unicode mapping, like PostgreSQL's lower()
   under a libc locale: no final sigma rule, and dotted capital I becomes a plain i */
export function lowerSimple(s: string): string {
  let out = '';
  for (const ch of s) out += ch === 'İ' ? 'i' : ch.toLowerCase();
  return out;
}

/* code point order, which is what PostgreSQL's C collation gives for UTF-8 text */
export function compareCodePoints(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    let x = a.charCodeAt(i);
    let y = b.charCodeAt(i);
    if (x === y) continue;
    /* surrogates (astral characters) sort after the rest of the Basic Multilingual Plane */
    x = x >= 0xe000 ? x - 0x800 : x >= 0xd800 ? x + 0x2000 : x;
    y = y >= 0xe000 ? y - 0x800 : y >= 0xd800 ? y + 0x2000 : y;
    return x - y;
  }
  return a.length - b.length;
}
