// node --experimental-strip-types --test supabase/functions/onboard/decide.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decideAge, decideCountry, regionOf } from './decide.ts';

test('regionOf reads codes and locales', () => {
  assert.equal(regionOf('au'), 'AU');
  assert.equal(regionOf('en-AU'), 'AU');
  assert.equal(regionOf('en_AU'), 'AU');
  assert.equal(regionOf('zh-Hant-TW'), 'TW');
  assert.equal(regionOf('en_AU.UTF-8'), 'AU');
  assert.equal(regionOf('en', true), null);
  assert.equal(regionOf('en-AU', true), 'AU');
  assert.equal(regionOf(''), null);
  assert.equal(regionOf(42), null);
  assert.equal(regionOf('x'.repeat(40)), null);
});

test('any Australian signal makes the country Australia', () => {
  assert.equal(decideCountry({ ip: 'NZ', region: 'AU' }, null), 'AU');
  assert.equal(decideCountry({ ip: 'GB', locale: 'en-AU' }, null), 'AU');
  assert.equal(decideCountry({ store: 'AU' }, 'NZ'), 'AU');
});

test('an Australian account stays Australian', () => {
  assert.equal(decideCountry({ ip: 'GB', region: 'GB', locale: 'en-GB' }, 'AU'), 'AU');
});

test('otherwise the most trusted signal wins', () => {
  assert.equal(decideCountry({ ip: 'GB', store: 'US', region: 'FR', locale: 'de-DE' }, null), 'GB');
  assert.equal(decideCountry({ ip: 'XX', region: 'FR' }, null), 'FR');
  assert.equal(decideCountry({ ip: 'T1', locale: 'de-DE' }, null), 'DE');
  assert.equal(decideCountry({ locale: 'en' }, null), null);
  assert.equal(decideCountry({}, 'NZ'), 'NZ');
  assert.equal(decideCountry({}, null), null);
});

test('outside Australia the confirmation is recorded as declared', () => {
  assert.deepEqual(decideAge('GB', null, true, false), { ok: true, status: 'declared', method: 'self_declared', changed: true });
  assert.deepEqual(decideAge('GB', 'unchecked', false, false), { ok: false, error: 'age_check_needed' });
  assert.equal(decideAge(null, null, true, false).ok, true);
});

test('in Australia only the check (or the staging stub) lets a member continue', () => {
  assert.deepEqual(decideAge('AU', null, true, false), { ok: false, error: 'age_check_unavailable' });
  assert.deepEqual(decideAge('AU', 'declared', true, false), { ok: false, error: 'age_check_unavailable' });
  assert.deepEqual(decideAge('AU', null, false, true), { ok: false, error: 'age_check_needed' });
  assert.deepEqual(decideAge('AU', null, true, true), { ok: true, status: 'over16', method: 'staging_stub', changed: true });
});

test('a recorded under 16 is never overwritten and a pass is never downgraded', () => {
  assert.deepEqual(decideAge('GB', 'under16', true, true), { ok: false, error: 'not_allowed' });
  assert.deepEqual(decideAge('AU', 'over16', false, false), { ok: true, status: 'over16', method: null, changed: false });
  assert.deepEqual(decideAge('AU', 'exempt', false, false), { ok: true, status: 'exempt', method: null, changed: false });
});
