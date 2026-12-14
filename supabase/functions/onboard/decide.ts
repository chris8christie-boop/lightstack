/**
 * The onboarding decisions (SPEC section 4, steps 5 and 6), kept free of Deno and network calls so
 * they can be tested on their own (supabase/functions/onboard/decide.test.mjs).
 *
 * Both rules are first drafts that need Chris and a lawyer to confirm (STATUS.md, Needs Chris):
 * which signals count for the country, and what the staging stub may record.
 */

export type Signals = { ip?: unknown; store?: unknown; region?: unknown; locale?: unknown };
export type AgeStatus = 'unchecked' | 'declared' | 'over16' | 'under16' | 'exempt';
export type AgeOutcome =
  | { ok: true; status: AgeStatus; method: string | null; changed: boolean }
  | { ok: false; error: 'age_check_needed' | 'age_check_unavailable' | 'not_allowed' };

/**
 * A two letter region from a country code ("au") or a locale ("en-AU", "en_AU", "zh-Hant-TW"). For a
 * locale, two letters alone are a language ("en"), not a region.
 */
export function regionOf(v: unknown, locale = false): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s || s.length > 35) return null;
  if (/^[A-Za-z]{2}$/.test(s)) return locale ? null : s.toUpperCase();
  const m = /^[A-Za-z]{2,3}(?:[-_][A-Za-z]{4})?[-_]([A-Za-z]{2})(?:[-_@.].*)?$/.exec(s);
  return m ? m[1]!.toUpperCase() : null;
}

/**
 * The country from layered signals: the request's IP country, the store region, the device region and
 * the phone locale. Any signal that says Australia makes it Australia, and an account once seen as
 * Australian stays so, so the age check is never skipped because one signal disagrees. Otherwise the
 * first signal in that order of trust wins. "XX" (unknown) and "T1" (Tor) from the IP lookup are ignored.
 */
export function decideCountry(s: Signals, before: string | null): string | null {
  const all = [regionOf(s.ip), regionOf(s.store), regionOf(s.region), regionOf(s.locale, true)].filter((c): c is string => !!c && c !== 'XX' && c !== 'T1');
  if (before === 'AU' || all.includes('AU')) return 'AU';
  return all[0] ?? before ?? null;
}

/**
 * What the age step records. `declared` is the member's "I'm 16 or older" confirmation. `stub` is true
 * only where AGE_CHECK_STUB=staging is set, standing in for the Australian age check provider, which
 * arrives in phase 3. A recorded under 16 is never overwritten, and a passed check is never downgraded.
 */
export function decideAge(country: string | null, before: AgeStatus | null, declared: boolean, stub: boolean): AgeOutcome {
  if (before === 'under16') return { ok: false, error: 'not_allowed' };
  if (before === 'over16' || before === 'exempt') return { ok: true, status: before, method: null, changed: false };
  if (country === 'AU') {
    if (!stub) return { ok: false, error: 'age_check_unavailable' };
    if (!declared) return { ok: false, error: 'age_check_needed' };
    return { ok: true, status: 'over16', method: 'staging_stub', changed: true };
  }
  if (!declared) return { ok: false, error: 'age_check_needed' };
  return { ok: true, status: 'declared', method: 'self_declared', changed: before !== 'declared' };
}
