// Beta helpers for the database in DATABASE_URL (staging):
//   node supabase/remote/beta.mjs invite [uses]    makes an invite code, 30 uses unless given
//   node supabase/remote/beta.mjs founder [handle] makes that member the founder; with no handle,
//                                                   the only member, if there is exactly one
//   node supabase/remote/beta.mjs accounts         lists members and whether they have an email
import { randomInt } from 'crypto';
import pg from 'pg';

const [task, arg] = process.argv.slice(2);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, application_name: 'lightstack beta helper' });
await db.connect();
try {
  if (task === 'invite') {
    const uses = Math.max(1, Math.min(1000, Number.parseInt(arg || '30', 10) || 30));
    // letters and digits that can't be mistaken for each other
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code = Array.from({ length: 12 }, () => alphabet[randomInt(alphabet.length)]).join('');
    await db.query("insert into public.invites (code, max_uses, note) values ($1, $2, 'Beta invite')", [code, uses]);
    console.log(`Invite code: ${code} (${uses} uses). The link is the web app's address followed by /join/${code}`);
  } else if (task === 'founder') {
    const { rows } = arg
      ? await db.query('select id, handle, name from public.profiles where handle = $1', [arg.replace(/^@/, '').toLowerCase()])
      : await db.query('select id, handle, name from public.profiles limit 2');
    if (rows.length !== 1) throw new Error(arg ? `no member with the handle ${arg}` : `there are ${rows.length === 0 ? 'no' : 'several'} members, so give a handle`);
    await db.query("insert into public.user_roles (user_id, role) values ($1, 'founder') on conflict do nothing", [rows[0].id]);
    console.log(`${rows[0].name} (@${rows[0].handle}) is the founder.`);
  } else if (task === 'accounts') {
    // who has joined and whether they can sign in again, without printing anyone's email
    const { rows } = await db.query(`select p.handle, u.is_anonymous, u.email is not null and u.email <> '' as has_email,
        u.email_confirmed_at is not null as confirmed, coalesce(u.email_change, '') <> '' as waiting
      from public.profiles p join auth.users u on u.id = p.id order by p.created_at`);
    for (const r of rows) console.log(`@${r.handle}: ${r.has_email && r.confirmed ? 'email added' : r.waiting ? 'email waiting for confirmation' : 'no email yet'}${r.is_anonymous ? ', still anonymous' : ''}`);
    if (!rows.length) console.log('No members yet.');
  } else {
    throw new Error('Usage: node supabase/remote/beta.mjs invite [uses] | founder [handle] | accounts');
  }
} finally {
  await db.end();
}
