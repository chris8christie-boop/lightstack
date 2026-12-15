// Joining works end to end on a hosted project: an anonymous sign in, then the onboard function, as
// the app does. It reports the country onboard recorded from the request alone (no device signals are
// sent), which shows whether the IP country reaches the function. The test member is deleted after.
// Needs SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN and DATABASE_URL.
// Usage: node supabase/remote/smoke.mjs
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

import { publicSettings } from './app-env.mjs';

const { url, key } = await publicSettings();
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, application_name: 'lightstack smoke test' });
await db.connect();

let failed = false;
const ok = (cond, label) => {
  console.log(cond ? '  ok   ' : '  FAIL ', label);
  if (!cond) failed = true;
};

const { data: signIn, error: signInError } = await sb.auth.signInAnonymously();
ok(!signInError && !!signIn?.user, 'anonymous sign in' + (signInError ? `: ${signInError.message}` : ''));
const uid = signIn?.user?.id;
try {
  if (uid) {
    const { data, error } = await sb.functions.invoke('onboard', { body: { age: 'declared' } });
    let detail = '';
    if (error) detail = `: ${error.message}${error.context?.status ? ` (${error.context.status})` : ''}`;
    ok(!error && data?.ok === true, 'onboard answers a signed in member' + detail);
    const { rows } = await db.query('select country, age_status from public.account_private where user_id = $1', [uid]);
    ok(rows.length === 1, 'onboard recorded the age step');
    console.log(`  country from the request alone: ${rows[0]?.country ?? 'none'}; age status: ${rows[0]?.age_status ?? 'none'}`);
  }
} finally {
  if (uid) {
    try {
      await db.query('delete from auth.users where id = $1', [uid]);
      console.log('  the test member was deleted');
    } catch (e) {
      console.log(`::warning::The test member ${uid} could not be deleted: ${e.message}`);
    }
  }
  await db.end();
}
process.exit(failed ? 1 : 0);
