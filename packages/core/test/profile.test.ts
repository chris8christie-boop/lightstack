// Profile fields: handle suggestions, website and enquiries email.
import { describe, expect, test } from 'vitest';
import { isValidEmail, isValidHandle, normalizeWebsite, profileMessages, suggestHandle } from '../src';

describe('suggestHandle', () => {
  test.each([
    ['Chris Christie', 'chris_christie'],
    ['Zoë Kravitz', 'zoe_kravitz'],
    ['J. R. Smith', 'j.r.smith'],
    ["Seán O'Brien", 'sean_obrien'],
    ['Åsa Ørsted', 'asa_orsted'],
    ['Straße', 'strasse'],
    ['Łukasz Żak', 'lukasz_zak'],
    ['François-Xavier', 'francois_xavier'],
    ['  Ann   Lee  ', 'ann_lee'],
    ['Al', 'al_'],
    ['A', 'a__'],
    ['李小龙', 'photographer'],
    ['', 'photographer'],
    ['Maximilian Alexander von Habsburg Lothringen', 'maximilian_alexander_von_habsb'],
    ['Studio 54 Photography', 'studio_54_photography'],
    ['...dots...', 'dots'],
  ])('%j gives %j', (name, handle) => {
    expect(suggestHandle(name)).toBe(handle);
    expect(isValidHandle(suggestHandle(name))).toBe(true);
  });

  test('a long name is cut without a trailing separator', () => {
    const h = suggestHandle('Abcdefghij Klmnopqrs Tuvwxyza Bcd');
    expect(h).toBe('abcdefghij_klmnopqrs_tuvwxyza');
    expect(h.length).toBeLessThanOrEqual(30);
  });
});

describe('isValidHandle', () => {
  test.each(['chris', 'ann_lee', 'j.r.smith', 'abc', 'a'.repeat(30), '___'])('accepts %j', h => expect(isValidHandle(h)).toBe(true));
  test.each(['ab', 'a'.repeat(31), 'Chris', 'ann lee', 'zoë', 'a-b', ''])('refuses %j', h => expect(isValidHandle(h)).toBe(false));
});

/* the prototype's saveProfile rule, with the browser's URL class */
function prototypeWebsite(input: string): string | null {
  let web = input.trim();
  if (!web) return '';
  web = web.replace(/^http:\/\//i, 'https://');
  if (!/^https:\/\//i.test(web)) web = 'https://' + web;
  try {
    const u = new URL(web);
    if (!u.hostname.includes('.')) return null;
    return u.href.slice(0, 120);
  } catch {
    return null;
  }
}
const website = (s: string) => {
  const r = normalizeWebsite(s);
  return r.ok ? r.url : null;
};
/* the profiles.website check in supabase/migrations */
const WEBSITE_CHECK = /^https:\/\/[^\s"'<>]{4,115}$/;

describe('normalizeWebsite', () => {
  /* addresses people type; the result must equal the prototype's and pass the database check */
  test.each([
    ['example.com', 'https://example.com/'],
    ['Example.COM', 'https://example.com/'],
    ['www.example.com/portfolio', 'https://www.example.com/portfolio'],
    ['http://example.com', 'https://example.com/'],
    ['HTTP://example.com/a', 'https://example.com/a'],
    ['HTTPS://Example.com/Path?Q=1#Frag', 'https://example.com/Path?Q=1#Frag'],
    ['https://example.com:443/', 'https://example.com/'],
    ['https://example.com:8443/x', 'https://example.com:8443/x'],
    ['example.com:', 'https://example.com/'],
    ['  example.com/a b  ', 'https://example.com/a%20b'],
    ['example.com/über', 'https://example.com/%C3%BCber'],
    ['münchen.de', 'https://xn--mnchen-3ya.de/'],
    ['bücher.example/写真', 'https://xn--bcher-kva.example/%E5%86%99%E7%9C%9F'],
    ['例え.テスト', 'https://xn--r8jz45g.xn--zckzah/'],
    ['ＥＸＡＭＰＬＥ．ｃｏｍ', 'https://example.com/'],
    ['exa%41mple.com', 'https://exaample.com/'],
    ['example.com/./a/../b', 'https://example.com/b'],
    ['example.com/a/%2e%2E/c', 'https://example.com/c'],
    ['example.com\\a\\b', 'https://example.com/a/b'],
    ['example.com?x=a b', 'https://example.com/?x=a%20b'],
    ['example.com#a b', 'https://example.com/#a%20b'],
    ['example.com/%7Euser', 'https://example.com/%7Euser'],
    ['example.com/a"b<c>{d}`e', 'https://example.com/a%22b%3Cc%3E%7Bd%7D%60e'],
    ["example.com/?q='x'", 'https://example.com/?q=%27x%27'],
    ['EXAMPLE.com.', 'https://example.com./'],
    ['my_site.example.com', 'https://my_site.example.com/'],
    ['192.168.0.1', 'https://192.168.0.1/'],
    ['https://example.com/a\tb\nc', 'https://example.com/abc'],
  ])('%j gives %j', (input, url) => {
    expect(website(input)).toBe(url);
    expect(prototypeWebsite(input)).toBe(url);
    expect(url).toMatch(WEBSITE_CHECK);
  });

  test.each(['localhost', 'https://', 'https://exa mple.com', 'https://example.com:99999', 'example.com:80a', 'ftp://example.com', 'https:/', 'a.b<c'])(
    '%j is refused, as in the prototype',
    input => {
      expect(normalizeWebsite(input)).toEqual({ ok: false, error: profileMessages.website });
      expect(prototypeWebsite(input)).toBeNull();
    },
  );

  test('an empty field is fine', () => {
    expect(normalizeWebsite('')).toEqual({ ok: true, url: '' });
    expect(normalizeWebsite('   ')).toEqual({ ok: true, url: '' });
  });

  test('cut to 120 characters, like the prototype', () => {
    const long = 'example.com/' + 'a'.repeat(200);
    expect(website(long)).toBe(prototypeWebsite(long));
    expect(website(long)).toHaveLength(120);
    expect(website(long)).toMatch(WEBSITE_CHECK);
  });

  /* where this is stricter than the prototype, so the result always passes the database check
     and never hides where a link goes */
  test.each([
    ['user@example.com', 'a user name, which hides the real host'],
    ['https://paypal.com@evil.example', 'a user name, which hides the real host'],
    ['[::1]', 'an IPv6 host'],
    ['example..com', 'an empty label'],
    ['0x7f.0.0.1', 'a numeric host that is not a plain dotted IPv4 address'],
    ['i❤.ws', 'a symbol in the host'],
  ])('%j is refused: %s', input => {
    expect(normalizeWebsite(input)).toEqual({ ok: false, error: profileMessages.website });
  });

  test("a single quote in the path or fragment is escaped, which the database check needs", () => {
    expect(prototypeWebsite("example.com/it's")).toBe("https://example.com/it's");
    expect(website("example.com/it's")).toBe('https://example.com/it%27s');
    expect(website("example.com/#it's")).toBe('https://example.com/#it%27s');
    expect(website("example.com/it's")).toMatch(WEBSITE_CHECK);
  });

  test('a cut never leaves half a percent escape', () => {
    const url = website('example.com/' + 'ü'.repeat(60))!;
    expect(url.length).toBeLessThanOrEqual(120);
    expect(url).toMatch(/(%[0-9A-F]{2})+$/);
    expect(url).toMatch(WEBSITE_CHECK);
  });
});

describe('isValidEmail', () => {
  test.each(['chris@example.com', 'a@b.co', 'first.last+tag@sub.example.org', 'ann@例え.テスト'])('accepts %j', e => expect(isValidEmail(e)).toBe(true));
  test.each(['', 'chris', 'chris@example', 'chris example@x.com', '<a>@x.com', 'a@b@c.com', 'a@.', ' chris@example.com', 'a@' + 'b'.repeat(95) + '.com'])(
    'refuses %j',
    e => expect(isValidEmail(e)).toBe(false),
  );
});
