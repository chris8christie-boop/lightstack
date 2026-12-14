// Captions, hashtags and series keys, with the SQL in supabase/migrations run in PGlite as the reference.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { AVATAR_COLORS, avatarColor, captionTokens, hashtags, initials, seriesKey } from '../src';
import type { CaptionToken } from '../src';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = path.resolve(HERE, '..', '..', '..', 'supabase', 'migrations');

/* the last definition across the migrations, in the order they run */
function lastMatch(re: RegExp): string {
  const sql = fs
    .readdirSync(MIGRATIONS)
    .filter(f => f.endsWith('.sql'))
    .sort()
    .map(f => fs.readFileSync(path.join(MIGRATIONS, f), 'utf8'))
    .join('\n');
  const all = Array.from(sql.matchAll(re));
  if (!all.length) throw new Error('Not found in supabase/migrations: ' + re);
  return all[all.length - 1][1];
}
const POST_TAGS = lastMatch(/(create or replace function public\.post_tags\(caption text\)[\s\S]*?\$\$;)/g);
const SERIES_KEY = lastMatch(/series_key\s+text generated always as \((.+)\) stored/g);

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(POST_TAGS);
});
afterAll(async () => {
  await db.close();
});
const sqlTags = async (captions: string[]) =>
  (await db.query<{ t: string[] }>('select public.post_tags(c) as t from unnest($1::text[]) with ordinality as u(c, n) order by n', [captions])).rows.map(r => r.t);
const sqlSeriesKeys = async (series: string[]) =>
  (await db.query<{ k: string }>('select ' + SERIES_KEY + ' as k from unnest($1::text[]) with ordinality as u(series, n) order by n', [series])).rows.map(r => r.k);

/* captions in the scripts members write in; every one must give the same tags as the SQL */
const CAPTIONS = [
  '#École #straße #ΣΟΦΙΑ #İstanbul #日本 #x² #नमस्ते #a_b #ab #Ab9',
  'Привет #Москва #ночь, #СПб2024',
  'שלום #ירושלים and #תל_אביב',
  'مرحبا #القاهرة #٢٠٢٤ #مصر',
  'Thai #กรุงเทพ #ภาษาไทยๆ #ฯลฯ',
  'Korean #서울 #부산_바다 and Japanese #東京 #さくら #カメラ',
  'Devanagari #नमस्ते #मुंबई, Bengali #ঢাকা, Tamil #சென்னை',
  'Greek #Αθήνα #ΟΔΟΣ #σοφός, Armenian #Երևան, Georgian #თბილისი',
  'Vietnamese #HàNội #ĐàLạt, Polish #Łódź #ŻÓŁW, Turkish #IĞDIR #ıssız',
  'Full width #ＡＢＣ１２３ and #ｶﾒﾗ',
  'Emoji #sun🌅set #🌅 #café☕',
  'Combining #cafe\u0301 #e\u0301te',
  'Roman #Ⅻ #ⅻ, superscripts #x²y, fractions #½',
  'Punctuation #a.b #c-d #e/f #g\'h #i’j (#k) [#l] {#m} "#n"',
  'Digits #2024 #١٢٣ #০১২ #๑๒๓ #１２３',
  'Mixed CASE #DÉJÀVU #DéjàVu #ǅungla #ǈubljana #ﬁne',
  'Tabs\t#tab\nnew line #line\r\n#crlf',
];

describe('hashtags match post_tags() in the database', () => {
  test.each([
    ['Morning on the breakwater #Coast #coast #salt', ['coast', 'salt']],
    ['No tags at all', []],
    ['#a_b #ab #Ab9 #AB', ['a_b', 'ab', 'ab9']],
    ['Inside a word#counts, ##twice and # alone', ['counts', 'twice']],
    ['#' + 'x'.repeat(45), ['x'.repeat(40)]],
  ])('%s', async (caption, expected) => {
    expect(hashtags(caption)).toEqual(expected);
    expect((await sqlTags([caption]))[0]).toEqual(expected);
  });

  test('a corpus of captions in many scripts', async () => {
    const sql = await sqlTags(CAPTIONS);
    CAPTIONS.forEach((caption, i) => expect([caption, hashtags(caption)]).toEqual([caption, sql[i]]));
  });

  /* Every character of these blocks, after a "#". They were complete before Unicode 13, so the database's
     character tables agree whatever their Unicode version. Known differences, outside these blocks:
     characters added in Unicode 13 or later (PGlite's tables are older), combining Latin small letters, which
     newer Unicode counts as alphabetic, and the circled letters, which JavaScript lower cases and PGlite's
     C library does not (glibc, which Supabase runs on, does). The database's tags are the record. */
  const BLOCKS: Array<[number, number]> = [
    [0x0020, 0x02ff], // Basic Latin to Spacing Modifier Letters
    [0x0370, 0x058f], // Greek, Cyrillic, Armenian
    [0x0590, 0x06ff], // Hebrew, Arabic
    [0x0900, 0x0bff], // Devanagari to Tamil
    [0x0e00, 0x0eff], // Thai, Lao
    [0x10a0, 0x10ff], // Georgian
    [0x1100, 0x11ff], // Hangul Jamo
    [0x1e00, 0x1fff], // Latin Extended Additional, Greek Extended
    [0x2000, 0x218f], // punctuation, letterlike symbols, number forms
    [0x3000, 0x30ff], // CJK punctuation, Hiragana, Katakana
    [0x4e00, 0x9fef], // CJK Unified Ideographs
    [0xac00, 0xd7a3], // Hangul syllables
    [0xff00, 0xffef], // half width and full width forms
  ];
  test('every character of the common writing systems', async () => {
    const captions: string[] = [];
    for (const [a, b] of BLOCKS) for (let cp = a; cp <= b; cp++) captions.push('#' + String.fromCodePoint(cp));
    const sql = await sqlTags(captions);
    expect(sql.filter(t => t.length).length).toBeGreaterThan(30000); // mostly letters, so the check is not empty
    const differ = captions.filter((c, i) => JSON.stringify(hashtags(c)) !== JSON.stringify(sql[i]));
    expect(differ.map(c => 'U+' + c.codePointAt(1)!.toString(16).toUpperCase().padStart(4, '0'))).toEqual([]);
  });

  test('tags sort in code point order, like the C collation', () => {
    expect(hashtags('#zebra #Apple #_x #äpfel #ab #a_b #日本 #ß')).toEqual(['_x', 'a_b', 'ab', 'apple', 'zebra', 'ß', 'äpfel', '日本']);
  });
});

describe('seriesKey matches posts.series_key', () => {
  const SERIES = ['Salt', '  Salt & Light!! ', 'salt_light', 'Salt__Light', 'École 2024', 'ÀÉÎ', '__a__', 'İstanbul', 'Kelvin K', 'a-b c', '', '日本', 'Route 66 / part 2'];
  test.each([
    ['Salt', 'salt'],
    ['  Salt & Light!! ', 'salt_light'],
    ['salt_light', 'salt_light'],
    ['Salt__Light', 'salt_light'],
    ['École 2024', 'cole_2024'],
    ['', ''],
    ['日本', ''],
  ])('%j gives %j', (series, key) => {
    expect(seriesKey(series)).toBe(key);
  });
  test('the same as the generated column for every example', async () => {
    expect(SERIES.map(seriesKey)).toEqual(await sqlSeriesKeys(SERIES));
  });
});

describe('captionTokens', () => {
  const tokens = (s: string) => captionTokens(s);
  const text = (t: string): CaptionToken => ({ type: 'text', text: t });
  const tag = (t: string, tagName = t.slice(1).toLowerCase()): CaptionToken => ({ type: 'hashtag', tag: tagName, text: t });
  const men = (t: string): CaptionToken => ({ type: 'mention', handle: t.slice(1).toLowerCase(), text: t });

  test.each<[string, CaptionToken[]]>([
    ['#Coast at dawn', [tag('#Coast'), text(' at dawn')]],
    ['Dawn on the #coast', [text('Dawn on the '), tag('#coast')]],
    ['Morning (#salt) light', [text('Morning ('), tag('#salt'), text(') light')]],
    ['line one\n#second', [text('line one\n'), tag('#second')]],
    ['#École and #日本', [tag('#École', 'école'), text(' and '), tag('#日本')]],
    ['#ΣΟΦΙΑ', [tag('#ΣΟΦΙΑ', 'σοφια')]],
    ['Shot by @Chris.C today', [text('Shot by '), men('@Chris.C'), text(' today')]],
    ['(@ana_b)', [text('('), men('@ana_b'), text(')')]],
    ['@ana #salt @ben', [men('@ana'), text(' '), tag('#salt'), text(' '), men('@ben')]],
    ['Write to me@example.com', [text('Write to me@example.com')]],
    ['no#tag and no@mention', [text('no#tag and no@mention')]],
    ['#salt, #light.', [tag('#salt'), text(', '), tag('#light'), text('.')]],
    ['"#quoted" and [#bracketed]', [text('"#quoted" and [#bracketed]')]],
    ['# alone, @ alone', [text('# alone, @ alone')]],
    ['', []],
  ])('%j', (caption, expected) => {
    expect(tokens(caption)).toEqual(expected);
  });

  test('hashtags and mentions stop at their length limits', () => {
    const long = '#' + 'a'.repeat(45);
    expect(tokens(long)).toEqual([tag('#' + 'a'.repeat(40)), text('aaaaa')]);
    expect(tokens('@' + 'b'.repeat(35))).toEqual([men('@' + 'b'.repeat(30)), text('bbbbb')]);
  });

  test('joining the tokens gives back the caption', () => {
    const caption = 'Morning (#salt) with @ana.b on the #breakwater.\nMore at me@example.com #日本 #x²';
    expect(
      captionTokens(caption)
        .map(t => t.text)
        .join(''),
    ).toBe(caption);
  });

  test('a caption hashtag needs a space or bracket before it, unlike the database', () => {
    expect(tokens('a#b')).toEqual([text('a#b')]);
    expect(hashtags('a#b')).toEqual(['b']);
  });

  /* capHTML used [\p{L}\p{N}_], which cut Hindi and Thai tags at the first vowel sign and kept "²" that
     the database drops; the database's characters are used so tapping a hashtag finds its posts */
  test('hashtags keep vowel signs and stop where the database stops', () => {
    expect(tokens('#मुंबई trip')).toEqual([tag('#मुंबई'), text(' trip')]);
    expect(tokens('#กรุงเทพ')).toEqual([tag('#กรุงเทพ')]);
    expect(tokens('#x² and #①')).toEqual([tag('#x'), text('² and #①')]);
  });

  test('every hashtag in a caption is one the database stores for it', () => {
    for (const caption of CAPTIONS) {
      const stored = hashtags(caption);
      for (const t of captionTokens(caption)) if (t.type === 'hashtag') expect(stored, caption).toContain(t.tag);
    }
  });
});

describe('initials and avatarColor', () => {
  test.each([
    ['Chris Christie', 'CC'],
    ['  ana  ', 'A'],
    ['Mary Ann de la Cruz', 'MC'],
    ['émile zola', 'ÉZ'],
    ['', '?'],
    ['   ', '?'],
    ['𝓐lice 𝓑', '𝓐𝓑'],
  ])('%j gives %j', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  test('the avatar colour comes from the member id', () => {
    /* h = h * 31 + code unit, kept to 32 bits, then one of seven colours */
    expect(avatarColor('a')).toBe(AVATAR_COLORS[97 % 7]);
    expect(avatarColor('ab')).toBe(AVATAR_COLORS[(97 * 31 + 98) % 7]);
    expect(avatarColor('00000000-0000-0000-0000-0000000000a1')).toBe(avatarColor('00000000-0000-0000-0000-0000000000a1'));
    expect(AVATAR_COLORS).toContain(avatarColor('00000000-0000-0000-0000-0000000000a1'));
  });
});
