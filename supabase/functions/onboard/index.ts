/**
 * onboard (SPEC section 4): called by the app after the anonymous sign in, before join_lightstack.
 * Works out the country from layered signals, records the age step in account_private (which only
 * server jobs may write), and says whether the member can go on to choose a name and handle.
 *
 * Body: { age?: 'declared', region?: string, locale?: string, store?: string }
 * Reply: { ok: true } or { ok: false, error: 'age_check_needed' | 'age_check_unavailable' | 'not_allowed' }
 */
import { callerId, CORS, reply, select, upsert } from '../_shared/service.ts';

import { decideAge, decideCountry, type AgeStatus } from './decide.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'not_allowed' }, 405);

  const uid = await callerId(req);
  if (!uid) return reply({ error: 'not_signed_in' }, 401);

  let body: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    /* no body: only the country is recorded */
  }

  try {
    const [row] = await select<{ country: string | null; age_status: AgeStatus }>(
      'account_private',
      `user_id=eq.${uid}&select=country,age_status`,
    );
    // Which header carries the IP country depends on the host in front of the function: confirm on staging.
    const ip = req.headers.get('cf-ipcountry') ?? req.headers.get('x-vercel-ip-country') ?? req.headers.get('x-country-code');
    const country = decideCountry({ ip, store: body.store, region: body.region, locale: body.locale }, row?.country ?? null);
    const age = decideAge(country, row?.age_status ?? null, body.age === 'declared', Deno.env.get('AGE_CHECK_STUB') === 'staging');

    const write: Record<string, unknown> = { user_id: uid, country };
    if (age.ok && age.changed) Object.assign(write, { age_status: age.status, age_method: age.method, age_checked_at: new Date().toISOString() });
    await upsert('account_private', write, 'user_id');

    return reply(age.ok ? { ok: true } : { ok: false, error: age.error });
  } catch (e) {
    console.error('onboard', e);
    return reply({ error: 'failed' }, 500);
  }
});
