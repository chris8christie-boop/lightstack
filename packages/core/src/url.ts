// A small https URL normaliser that follows the WHATWG URL standard for the addresses people type into
// a profile's website field, so the result is the same in browsers, React Native (whose URL class has no
// hostname) and Node. It is stricter than `new URL()` in a few places, noted below.
import { fromUtf8, utf8 } from './bytes';
import { propRegex } from './unicode';

/* percent-encode sets from the URL standard; a single quote is added to the path and fragment sets
   because the profiles.website check does not allow it */
const C0 = (c: number) => c < 0x20 || c > 0x7e;
const FRAGMENT = (c: number) => C0(c) || c === 0x20 || c === 0x22 || c === 0x27 || c === 0x3c || c === 0x3e || c === 0x60;
const QUERY = (c: number) => C0(c) || c === 0x20 || c === 0x22 || c === 0x23 || c === 0x27 || c === 0x3c || c === 0x3e;
const PATH = (c: number) => QUERY(c) || c === 0x3f || c === 0x60 || c === 0x7b || c === 0x7d;

function encode(s: string, inSet: (c: number) => boolean): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    if (!inSet(c)) out += ch;
    else for (const b of utf8(ch)) out += '%' + (b < 16 ? '0' : '') + b.toString(16).toUpperCase();
  }
  return out;
}

/* RFC 3492 Punycode, for international domain names */
function punycode(label: string): string {
  const base = 36, tMin = 1, tMax = 26;
  const cps = Array.from(label, ch => ch.codePointAt(0) ?? 0);
  const digit = (d: number) => String.fromCharCode(d < 26 ? d + 97 : d + 22);
  const adapt = (delta: number, points: number, first: boolean) => {
    delta = first ? Math.floor(delta / 700) : delta >> 1;
    delta += Math.floor(delta / points);
    let k = 0;
    while (delta > ((base - tMin) * tMax) >> 1) {
      delta = Math.floor(delta / (base - tMin));
      k += base;
    }
    return k + Math.floor(((base - tMin + 1) * delta) / (delta + 38));
  };
  let out = cps.filter(c => c < 0x80).map(c => String.fromCharCode(c)).join('');
  const b = out.length;
  let h = b, n = 128, delta = 0, bias = 72;
  if (b) out += '-';
  while (h < cps.length) {
    let m = Infinity;
    for (const c of cps) if (c >= n && c < m) m = c;
    delta += (m - n) * (h + 1);
    n = m;
    for (const c of cps) {
      if (c < n) delta++;
      if (c !== n) continue;
      let q = delta;
      for (let k = base; ; k += base) {
        const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
        if (q < t) break;
        out += digit(t + ((q - t) % (base - t)));
        q = Math.floor((q - t) / (base - t));
      }
      out += digit(q);
      bias = adapt(delta, h + 1, h === b);
      delta = 0;
      h++;
    }
    delta++;
    n++;
  }
  return out;
}

const IDN_LABEL = ['^[\\p{L}\\p{M}\\p{N}_-]+$', '^[^\\u0000-\\u002C\\u002E\\u002F\\u003A-\\u0040\\u005B-\\u005E\\u0060\\u007B-\\u00BF\\u2000-\\u206F\\u3000-\\u303F\\uFE30-\\uFE4F\\uFF00-\\uFF0F]+$'];
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const isAscii = (s: string) => {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x7f) return false;
  return true;
};
/* the URL standard strips leading and trailing C0 controls and spaces */
const trimC0 = (s: string) => {
  let a = 0, b = s.length;
  while (a < b && s.charCodeAt(a) <= 0x20) a++;
  while (b > a && s.charCodeAt(b - 1) <= 0x20) b--;
  return s.slice(a, b);
};

/* the host part: percent decoded, lower cased, international labels as Punycode. Stricter than the URL
   standard: only letters, digits, hyphens and underscores in labels, no empty labels (one trailing dot is
   fine), and a numeric host must be a plain dotted IPv4 address. */
function asciiHost(raw: string): string | null {
  let h = raw;
  if (h.includes('%')) {
    const bytes: number[] = [];
    for (let i = 0; i < h.length; i++) {
      const c = h.charCodeAt(i);
      if (c === 0x25 && /^[0-9A-Fa-f]{2}$/.test(h.slice(i + 1, i + 3))) {
        bytes.push(parseInt(h.slice(i + 1, i + 3), 16));
        i += 2;
      } else for (const b of utf8(h[i])) bytes.push(b);
    }
    const d = fromUtf8(bytes);
    if (d === null) return null;
    h = d;
  }
  try {
    h = h.normalize('NFKC');
  } catch {
    /* engines without normalize keep the text as typed */
  }
  h = h.replace(/[。．｡]/g, '.').toLowerCase();
  const labels = h.split('.').map(l => {
    if (isAscii(l)) return l;
    return propRegex('idnLabel', IDN_LABEL, 'u').test(l) ? 'xn--' + punycode(l) : '\u0000';
  });
  h = labels.join('.');
  if (!/^[a-z0-9._-]+$/.test(h)) return null;
  /* a host that ends in a number is an IPv4 address in the URL standard */
  const last = labels[labels.length - 1] === '' && labels.length > 1 ? labels[labels.length - 2] : labels[labels.length - 1];
  if (/^(\d+|0x[0-9a-f]*)$/.test(last)) {
    const ip = h.replace(/\.$/, '');
    return IPV4.test(ip) ? ip : null;
  }
  if (labels.some((l, i) => !l && i < labels.length - 1) || !labels[0]) return null;
  return h;
}

/**
 * Normalises an address that starts with "https://" the way `new URL(s).href` does, or returns null where
 * the URL standard fails. Also null for user names or passwords (a website address never needs them, and
 * "name@example.com" typed by mistake would otherwise pass) and for IPv6 hosts.
 */
export function normalizeHttpsUrl(input: string): string | null {
  /* strip leading and trailing control characters and spaces, and remove tabs and newlines */
  let s = trimC0(String(input)).replace(/[\t\n\r]/g, '');
  if (!/^https:/i.test(s)) return null;
  s = s.slice(6).replace(/^[/\\]+/, '');
  let end = s.search(/[/\\?#]/);
  if (end < 0) end = s.length;
  const authority = s.slice(0, end);
  const rest = s.slice(end);
  if (authority.includes('@') || authority.startsWith('[')) return null;
  const colon = authority.indexOf(':');
  const hostRaw = colon < 0 ? authority : authority.slice(0, colon);
  const portRaw = colon < 0 ? '' : authority.slice(colon + 1);
  if (!hostRaw || !/^\d*$/.test(portRaw)) return null;
  const portNum = portRaw ? Number(portRaw) : 443;
  if (portNum > 65535) return null;
  const host = asciiHost(hostRaw);
  if (!host) return null;
  const origin = 'https://' + host + (portNum === 443 ? '' : ':' + portNum);

  /* path segments, with "." and ".." resolved; a backslash counts as a slash */
  const q = rest.search(/[?#]/);
  const pathRaw = q < 0 ? rest : rest.slice(0, q);
  const segs: string[] = [];
  const parts = pathRaw.split(/[/\\]/).slice(1);
  if (!parts.length) parts.push('');
  parts.forEach((p, i) => {
    const seg = encode(p, PATH), lastSeg = i === parts.length - 1;
    if (/^(\.|%2e)(\.|%2e)$/i.test(seg)) {
      segs.pop();
      if (lastSeg) segs.push('');
    } else if (/^(\.|%2e)$/i.test(seg)) {
      if (lastSeg) segs.push('');
    } else segs.push(seg);
  });
  let href = origin + '/' + segs.join('/');
  if (q >= 0) {
    const tail = rest.slice(q);
    const hash = tail.indexOf('#');
    if (tail[0] === '?') href += '?' + encode(hash < 0 ? tail.slice(1) : tail.slice(1, hash), QUERY);
    if (hash >= 0) href += '#' + encode(tail.slice(hash + 1), FRAGMENT);
  }
  return href;
}
