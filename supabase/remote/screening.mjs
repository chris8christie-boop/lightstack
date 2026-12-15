// Turns automatic screening of new posts on or off in the database in DATABASE_URL.
// Usage: node supabase/remote/screening.mjs on|off
// While screening is on, new posts wait at Checking until the screen function (phase 2) passes them.
import pg from 'pg';

const choice = process.argv[2];
if (choice !== 'on' && choice !== 'off') {
  console.error('Usage: node supabase/remote/screening.mjs on|off');
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query('update public.app_settings set require_screening = $1 where id = 1 returning require_screening', [choice === 'on']);
console.log(`screening is now ${rows[0]?.require_screening ? 'on' : 'off'}`);
await client.end();
