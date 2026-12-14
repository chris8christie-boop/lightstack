import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Checks the read functions (search_posts, monographs, liked_by, founders) against the access rules.
// Runs every migration in order against an embedded Postgres, like rls.test.mjs.
// Usage: node supabase/tests/read.test.mjs
const HERE = path.dirname(fileURLToPath(import.meta.url));
const db = new PGlite({ extensions: { pg_trgm } });
const MIGS = fs.readdirSync(path.join(HERE, '..', 'migrations')).filter(f => f.endsWith('.sql')).sort().map(f => path.join(HERE, '..', 'migrations', f));
await db.exec(fs.readFileSync(path.join(HERE, 'stubs.sql'), 'utf8'));
for (const m of MIGS) await db.exec(fs.readFileSync(m, 'utf8'));
console.log('migrations ran');

const U = {
  F: '00000000-0000-0000-0000-0000000000f1',
  A: '00000000-0000-0000-0000-0000000000a1',
  B: '00000000-0000-0000-0000-0000000000b1',
  C: '00000000-0000-0000-0000-0000000000c1',
};
let pass = 0, failed = 0;
const ok = (cond, label) => { if (cond) { pass++; console.log('  ok   ', label); } else { failed++; console.log('  FAIL ', label); } };
const admin = async () => { await db.exec("reset role; select set_config('request.jwt.claims', '', false);"); };
const as = async (who) => { await db.exec("reset role; select set_config('request.jwt.claims', '" + JSON.stringify({ sub: U[who], role: 'authenticated' }) + "', false); set role authenticated;"); };
const asAnon = async () => { await db.exec("reset role; select set_config('request.jwt.claims', '" + JSON.stringify({ role: 'anon' }) + "', false); set role anon;"); };
const q = async (sql, params) => (await db.query(sql, params)).rows;
const err = async (fn) => { try { await fn(); return ''; } catch (e) { return String(e.message || e); } };
const ids = rows => rows.map(r => r.id).sort().join(',');

// People: founder F, members A, B and C. Everyone is old enough.
await admin();
for (const [k, id] of Object.entries(U)) await q('insert into auth.users (id, email) values ($1, $2)', [id, k + '@test']);
for (const id of Object.values(U)) await q("insert into public.account_private (user_id, country, age_status) values ($1, 'AU', 'over16')", [id]);
await q("insert into public.user_roles (user_id, role) values ($1, 'founder')", [U.F]);
await q("update public.app_settings set signups_open = true");
for (const [who, name, handle] of [['F', 'Chris Christie', 'chris'], ['A', 'Ann Lee', 'ann'], ['B', 'Ben Ng', 'ben'], ['C', 'Cleo Park', 'cleo']]) {
  await as(who); await q('select public.join_lightstack($1, $2)', [name, handle]);
}
await as('A'); await q("update public.profiles set location = 'Hobart, Australia' where id = $1", [U.A]);

// Posts, written as the server so times and statuses can be set for the test.
await admin();
const post = async (author, fields, photos) => {
  const [p] = await q(
    `insert into public.posts (author_id, caption, location, series, lighting, genre, ai_label, status, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
    [author, fields.caption ?? '', fields.location ?? '', fields.series ?? '', fields.lighting ?? '', fields.genre ?? null, fields.ai ?? 'none', fields.status ?? 'live', fields.at],
  );
  for (const [i, ph] of photos.entries()) {
    await q(
      `insert into public.photos (post_id, author_id, position, display_path, thumb_path, large_path, width, height, large_width, large_height, mono, camera, verification)
       values ($1, $2, $3, $4, $4, $4, 1600, 1067, 3200, 2133, $5, $6, $7)`,
      [p.id, author, i, `${author}/${p.id}/${i}.jpg`, !!ph.mono, JSON.stringify(ph.camera ?? {}), ph.verification ?? 'none'],
    );
  }
  await q('update public.posts set tags = public.post_tags(caption) where id = $1', [p.id]);
  return p.id;
};
const day = n => new Date(Date.UTC(2026, 10, n, 9)).toISOString();
const a1 = await post(U.A, { caption: 'Morning on the breakwater #Coast', genre: 'Landscape', series: 'Salt and stone', at: day(1) }, [{ camera: { cam: 'Fujifilm X100V', lens: '23mm' } }]);
const a2 = await post(U.A, { caption: 'Low tide', series: 'Salt and stone', ai: 'self', at: day(2) }, [{}, {}]);
const a3 = await post(U.A, { caption: 'Harbour in fog', series: 'Fog', at: day(3) }, [{}, {}]);
const b1 = await post(U.B, { caption: 'Market day 100% chance of rain', genre: 'Street', lighting: 'Window light', at: day(4) }, [{ mono: true, verification: 'raw' }, { mono: true }]);
const b2 = await post(U.B, { caption: 'Draft, not live', status: 'held', at: day(5) }, [{}]);
const c1 = await post(U.C, { caption: 'Portrait of my neighbour', genre: 'Portrait', series: 'Neighbours', at: day(6) }, [{}, {}, {}]);
await q("insert into public.monograph_notes (author_id, series_key, title, foreword) values ($1, 'neighbours', 'The street I grew up on', 'Ten years of the same faces.')", [U.C]);

console.log('search');
await as('F');
const s = async (query, filter = '', before = null) => q('select id from public.search_posts($1, $2, $3)', [query, filter, before]);
ok(ids(await s('BREAKWATER')) === a1, 'finds caption words in any case');
ok(ids(await s('#coast')) === a1 && (await s('#coa')).length === 0, 'hashtags match whole tags');
ok(ids(await s('x100v')) === a1, 'finds the camera model');
ok(ids(await s('hobart')) === [a1, a2, a3].sort().join(','), "finds the photographer's place");
ok(ids(await s('window light')) === b1, 'finds lighting notes');
ok(ids(await s('100%')) === b1 && ids(await s('%')) === b1 && (await s('_')).length === 0, 'wildcards in the search are taken literally');
ok(ids(await s('', 'noai')).split(',').includes(a1) && !ids(await s('', 'noai')).includes(a2), 'No AI leaves out AI edited posts');
ok(ids(await s('', 'mono')) === b1, 'Black and white keeps posts where every photo is mono');
ok(ids(await s('', 'raw')) === b1, 'Verified RAW keeps posts with a verified photo');
ok(ids(await s('', 'Portrait')) === c1, 'genre filter');
ok(!ids(await s('')).includes(b2), 'posts that are not live never show');
const first = await q('select id, created_at from public.search_posts($1, $2, $3, $4)', ['', '', null, 2]);
const next = await q('select id from public.search_posts($1, $2, $3, $4)', ['', '', first[1].created_at, 2]);
ok(first.length === 2 && first[0].id === c1 && next.length === 2 && next[0].id === a3, 'pages run newest first by time');

console.log('blocks and visitors');
await as('C'); await q('insert into public.blocks (blocker_id, blocked_id) values ($1, $2)', [U.C, U.A]);
ok((await s('breakwater')).length === 0 && (await s('hobart')).length === 0, "a blocked photographer's posts are left out of search");
ok(!(await q('select author_id from public.monographs()')).some(r => r.author_id === U.A), 'and out of monographs');
await as('A');
ok((await s('neighbour')).length === 0, 'blocking hides the blocker too');
await asAnon();
ok((await err(() => q("select * from public.search_posts('coast')"))).includes('permission'), 'signed out visitors cannot search');
ok((await err(() => q('select * from public.monographs()'))).includes('permission'), 'or list monographs');
ok((await err(() => q('select * from public.liked_by(array[]::uuid[])'))).includes('permission'), 'or see who liked');

console.log('monographs');
await as('F');
const monos = await q('select author_id, series_key, title, foreword, photo_count, post_count, first_post, cover_path from public.monographs()');
ok(monos.length === 2, 'series with three or more photos are monographs, smaller ones are not');
const salt = monos.find(m => m.series_key === 'salt_and_stone');
ok(salt && salt.photo_count === 3 && salt.post_count === 2 && salt.first_post === a1 && salt.cover_path === `${U.A}/${a1}/0.jpg`, 'counts photos across posts and covers with the first photo');
const nb = monos.find(m => m.series_key === 'neighbours');
ok(nb && nb.title === 'The street I grew up on' && nb.foreword === 'Ten years of the same faces.', "the photographer's title and foreword win");
ok(monos[0].series_key === 'neighbours', 'newest monograph first');
ok((await q('select series_key from public.monographs($1)', [U.A])).length === 1, 'one photographer at a time');

console.log('liked by');
await admin();
await q('delete from public.blocks');
await as('B'); await q('insert into public.follows (follower_id, followee_id) values ($1, $2)', [U.B, U.C]);
await as('F'); await q('insert into public.likes (user_id, post_id) values ($1, $2)', [U.F, a1]);
await as('C'); await q('insert into public.likes (user_id, post_id) values ($1, $2)', [U.C, a1]);
await as('B'); await q('insert into public.likes (user_id, post_id) values ($1, $2)', [U.B, a1]);
await as('B'); await q('insert into public.likes (user_id, post_id) values ($1, $2)', [U.B, a3]);
await as('B');
const lb = await q('select post_id, user_id from public.liked_by($1)', [[a1, a3]]);
ok(lb.find(r => r.post_id === a1)?.user_id === U.C, 'prefers someone the viewer follows');
ok(lb.find(r => r.post_id === a3)?.user_id === U.B, 'falls back to the viewer when no one else liked it');
await as('A');
ok((await q('select user_id from public.liked_by($1)', [[a1]]))[0].user_id === U.B, 'otherwise the latest like');
await as('A'); await q('insert into public.blocks (blocker_id, blocked_id) values ($1, $2)', [U.A, U.B]);
ok((await q('select user_id from public.liked_by($1)', [[a1]]))[0].user_id !== U.B, 'blocked people are never named');

console.log('founders');
await as('B');
const fs1 = await q('select * from public.founders() as id');
ok(fs1.length === 1 && fs1[0].id === U.F, 'members see who the founder is');
ok((await err(() => q('select * from public.user_roles where user_id = $1', [U.F]))) === '' && (await q('select * from public.user_roles where user_id = $1', [U.F])).length === 0, 'but still cannot read anyone else\'s roles');
await admin();
await q("insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000d1', 'D@test')");
await db.exec("reset role; select set_config('request.jwt.claims', '" + JSON.stringify({ sub: '00000000-0000-0000-0000-0000000000d1', role: 'authenticated' }) + "', false); set role authenticated;");
ok((await q('select * from public.founders()')).length === 0, 'someone who has not joined sees no one');
await asAnon();
ok(/permission denied/.test(await err(() => q('select * from public.founders()'))), 'signed out visitors cannot ask');

await admin();
console.log(`\n${pass} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
