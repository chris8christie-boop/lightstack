import { randomUUID } from 'crypto';
import { live, openDb } from './db.mjs';
// Checks the access rules: row level security, grants and the triggers that decide on the server.
// Usage: node supabase/tests/rls.test.mjs
//   runs every migration in an embedded Postgres, then the checks.
// Or: DATABASE_URL=postgresql://... node supabase/tests/rls.test.mjs
//   runs the checks on a real Supabase database that already has the migrations, such as the
//   local stack or staging, and rolls everything back at the end (see db.mjs).
const db = await openDb();
console.log('checking the access rules on ' + db.where);
// A shared database may already hold these people, handles and codes, so there they are made unique.
const tag = live ? '_' + randomUUID().slice(0, 6) : '';
const id = fixed => live ? randomUUID() : fixed;
const U = { F: id('00000000-0000-0000-0000-0000000000f1'), A: id('00000000-0000-0000-0000-0000000000a1'), B: id('00000000-0000-0000-0000-0000000000b1'), O: id('00000000-0000-0000-0000-0000000000c1') };
const h = handle => handle + tag;
const INVITE = live ? ('TEST' + randomUUID().replace(/-/g, '').slice(0, 12)).toUpperCase() : 'INVITE2026AB';
let pass = 0, failed = 0;
const ok = (cond, label) => { if (cond) { pass++; console.log('  ok   ', label); } else { failed++; console.log('  FAIL ', label); } };
const admin = async () => { await db.exec("reset role; select set_config('request.jwt.claims', '', false);"); };
const as = async (who) => { await db.exec("reset role; select set_config('request.jwt.claims', '" + JSON.stringify({ sub: U[who], role: 'authenticated' }) + "', false); set role authenticated;"); };
const asService = async () => { await db.exec("reset role; select set_config('request.jwt.claims', '" + JSON.stringify({ role: 'service_role' }) + "', false); set role service_role;"); };
const q = async (sql, params) => (await db.query(sql, params)).rows;
const err = async (fn) => { try { await fn(); return ''; } catch (e) { return String(e.message || e); } };

await admin();
for (const [k, uid] of Object.entries(U)) await q('insert into auth.users (id, email) values ($1, $2)', [uid, k.toLowerCase() + tag + '@test']);
await q("insert into public.account_private (user_id, country, age_status) values ($1,'AU','over16'),($2,'AU','over16'),($3,'US','declared'),($4,'AU','unchecked')", [U.F, U.A, U.B, U.O]);
await q("insert into public.user_roles (user_id, role) values ($1, 'founder')", [U.F]);
await q('insert into public.invites (code, created_by, max_uses) values ($1, $2, 10)', [INVITE, U.F]);

console.log('joining');
await as('F'); ok(!(await err(() => q('select public.join_lightstack($1, $2, $3)', ['Chris Christie', h('chris'), INVITE]))), 'founder joins with the invite');
await as('A'); ok(!(await err(() => q('select public.join_lightstack($1, $2, $3)', ['Ann Lee', h('ann'), INVITE]))), 'member A joins');
ok((await err(() => q('select public.join_lightstack($1, $2, $3)', ['Ann Again', h('ann2'), INVITE]))).includes('already_joined'), 'cannot join twice');
await as('B'); ok(!(await err(() => q('select public.join_lightstack($1, $2, $3)', ['Ben Ng', h('ben'), INVITE]))), 'member B (US, declared 16+) joins');
await as('O'); ok((await err(() => q('select public.join_lightstack($1, $2, $3)', ['Olly', h('olly'), INVITE]))).includes('age_check_needed'), 'Australian without an age check cannot join');
await as('O'); ok((await q('select count(*)::int as n from public.posts'))[0].n === 0 && (await q('select count(*)::int as n from public.profiles'))[0].n === 0, 'non member sees no posts or profiles');
await as('A'); ok((await err(() => q("update public.profiles set website = 'javascript:alert(1)' where id = $1", [U.A]))).includes('check'), 'website must be https');
await as('A'); ok((await err(() => q("insert into public.user_roles (user_id, role) values ($1, 'founder')", [U.A]))).length > 0, 'member cannot make themselves founder');

console.log('posting');
await as('F'); ok(!(await err(() => q("update public.app_settings set require_screening = false"))), 'founder can turn off screening for the test');
await as('A');
const [p1] = await q("insert into public.posts (author_id, caption, created_at, like_count, status) values ($1, 'Morning on the breakwater #Coast #coast #salt', '2099-01-01', 999, 'live') returning *", [U.A]);
ok(p1.status === 'processing' && p1.like_count === 0 && new Date(p1.created_at).getFullYear() < 2099, 'device cannot set time, status or counts');
ok(JSON.stringify(p1.tags.sort()) === '["coast","salt"]', 'hashtags filled from the caption');
const [ph] = await q("insert into public.photos (post_id, author_id, position, display_path, large_path, width, height, large_width, large_height, verification, raw_score, raw_hash) values ($1, $2, 0, 'a/1.jpg', 'a/1l.jpg', 1600, 1067, 3200, 2133, 'raw', 1, 'fakehash') returning *", [p1.id, U.A]);
ok(ph.verification === 'none' && ph.raw_score === null && ph.raw_hash === null, 'device cannot mark a photo verified');
ok((await err(() => q("insert into public.photos (post_id, author_id, position, display_path, large_path, width, height, large_width, large_height) values ($1, $2, 1, 'a/2.jpg', 'a/2l.jpg', 1, 1000000, 1e9, 1e9)", [p1.id, U.A]))).includes('check'), 'impossible photo sizes are refused');
ok((await q('select public.publish_post($1) as s', [p1.id]))[0].s === 'live', 'post goes live once photos are in');
ok(!(await err(() => q("insert into public.posts (author_id, caption) values ($1, 'second today')", [U.A]))), 'a second post the same day is allowed');
await as('F');
const [f1] = await q("insert into public.posts (author_id, caption) values ($1, 'founder one') returning id", [U.F]);
ok(!!f1, 'founder posts');
ok(!(await err(() => q("insert into public.posts (author_id, caption) values ($1, 'founder two')", [U.F]))), 'founder posts again the same day');
ok((await err(() => q("update public.posts set like_count = 500 where id = $1", [p1.id]))).includes('permission'), 'counts cannot be edited by anyone');

console.log('likes, saves and comments');
await as('B');
ok((await q('select count(*)::int as n from public.posts where id = $1', [p1.id]))[0].n === 1, 'member B sees the live post');
await q('insert into public.likes (user_id, post_id) values ($1, $2)', [U.B, p1.id]);
await q('insert into public.saves (user_id, post_id) values ($1, $2)', [U.B, p1.id]);
await q('insert into public.follows (follower_id, followee_id) values ($1, $2)', [U.B, U.A]);
await as('A');
ok((await q('select like_count from public.posts where id = $1', [p1.id]))[0].like_count === 1, 'like count kept by the server');
ok((await q('select type from public.notifications where user_id = $1 order by type', [U.A])).map(r => r.type).join(',') === 'follow,like', 'photographer is told about the like and the follow');
ok((await q('select count(*)::int as n from public.saves'))[0].n === 0, 'saves are private');
ok((await q('select public.save_count($1) as n', [p1.id]))[0].n === 1, 'photographer can see how many saved');
await as('B'); ok((await q('select public.save_count($1) as n', [p1.id]))[0].n === null, 'others cannot');
await as('B');
const [c1] = await q("insert into public.comments (post_id, author_id, body, created_at) values ($1, $2, ' Lovely light ', '2001-01-01') returning *", [p1.id, U.B]);
ok(c1.body === 'Lovely light' && new Date(c1.created_at).getFullYear() > 2001, 'comment time set by the server');
ok((await err(() => q('select public.hide_comment($1)', [c1.id]))).includes('not_found'), 'only the photographer can remove comments from their post');
await as('A'); await q('select public.hide_comment($1)', [c1.id]);
ok((await q('select comment_count from public.posts where id = $1', [p1.id]))[0].comment_count === 0, 'hidden comment leaves the count');
await as('B'); ok((await q('select count(*)::int as n from public.comments where post_id = $1', [p1.id]))[0].n === 0, 'hidden comment is gone for everyone');
let slow = '';
for (let i = 0; i < 11 && !slow; i++) slow = await err(() => q("insert into public.comments (post_id, author_id, body) values ($1, $2, $3)", [p1.id, U.B, 'note ' + i]));
ok(slow.includes('slow_down'), 'comment flood is stopped');

console.log('picks, reports, blocks, staff');
await as('A'); ok((await err(() => q('insert into public.picks (post_id, picked_by) values ($1, $2)', [p1.id, U.A]))).includes('row-level security'), 'members cannot add Picks');
await as('F'); await q('insert into public.picks (post_id, picked_by) values ($1, $2)', [p1.id, U.F]);
await as('A'); ok((await q("select count(*)::int as n from public.notifications where user_id = $1 and type = 'pick'", [U.A]))[0].n === 1, 'photographer is told about the Pick');
await as('B'); await q("insert into public.reports (reporter_id, target_type, target_id, reason, status) values ($1, 'post', $2, 'spam', 'dismissed')", [U.B, p1.id]);
await as('A'); ok((await q('select count(*)::int as n from public.reports'))[0].n === 0, 'reported member cannot see the report');
await as('F'); ok((await q('select status from public.reports where target_id = $1', [p1.id]))[0]?.status === 'open', 'staff see the report, filed as open');
await as('B'); await q('insert into public.blocks (blocker_id, blocked_id) values ($1, $2)', [U.B, U.A]);
ok((await q('select count(*)::int as n from public.posts where author_id = $1', [U.A]))[0].n === 0, 'blocked photographer disappears from the feed');
ok((await q('select count(*)::int as n from public.profiles where id = $1', [U.A]))[0].n === 0, 'and from search');
await admin(); ok((await q('select count(*)::int as n from public.follows where follower_id = $1 and followee_id = $2', [U.B, U.A]))[0].n === 0, 'blocking ends the follow');
await as('A'); ok((await err(() => q('insert into public.blocks (blocker_id, blocked_id) values ($1, $2)', [U.A, U.F]))).includes('row-level security'), 'the founder cannot be blocked');
await as('A'); ok((await err(() => q('select public.set_suspended($1, true)', [U.B]))).includes('not_allowed'), 'members cannot suspend anyone');
await as('F'); await q("select public.moderate_post($1, 'removed', 'test')", [p1.id]);
await as('B'); await q('delete from public.blocks where blocker_id = $1', [U.B]);
ok((await q('select count(*)::int as n from public.posts where id = $1', [p1.id]))[0].n === 0, 'removed post is hidden from members');
await as('F'); ok((await q('select action from public.audit_log where target_id = $1', [p1.id]))[0]?.action === 'post_removed', 'staff action is logged');

console.log('storage and verification');
await as('A'); ok(!(await err(() => q("insert into storage.objects (bucket_id, name) values ('photos', $1)", [U.A + '/p/1.jpg']))), 'member uploads into their own folder');
ok((await err(() => q("insert into storage.objects (bucket_id, name) values ('photos', $1)", [U.B + '/p/1.jpg']))).includes('row-level security'), 'but not into someone else\'s');
ok((await err(() => q("update public.photos set verification = 'raw' where id = $1", [ph.id]))).includes('permission'), 'members cannot change verification');
await asService(); await q("update public.photos set verification = 'raw', raw_score = 0.92, raw_hash = 'abc' where id = $1", [ph.id]);
await as('A'); ok((await q('select verification from public.photos where id = $1', [ph.id]))[0].verification === 'raw', 'the verification job can mark it');

console.log('spam guard, report reasons and feed choices');
await admin(); const have = (await q("select count(*)::int as n from public.posts where author_id = $1 and created_at > now() - interval '24 hours'", [U.B]))[0].n;
await as('B'); for (let i = have; i < 20; i++) await q('insert into public.posts (author_id, caption) values ($1, $2)', [U.B, 'burst ' + i]);
ok((await err(() => q("insert into public.posts (author_id, caption) values ($1, 'one too many')", [U.B]))).includes('post_limit'), 'a 21st post within 24 hours is refused as spam');
ok(!(await err(() => q("insert into public.reports (reporter_id, target_type, target_id, reason) values ($1, 'profile', $2, 'unlabelled_ai')", [U.B, U.A]))), 'members can report an unlabelled AI edit');
await as('A'); ok(!(await err(() => q("insert into public.feed_prefs (user_id, tab, genres) values ($1, 'friends', '{Landscape,Street}')", [U.A]))), 'members save their feed tab and genres');
ok((await err(() => q("update public.feed_prefs set tab = 'for_you' where user_id = $1", [U.A]))).includes('check'), 'the tab is Following, Friends or Everyone');
ok((await err(() => q("update public.feed_prefs set genres = '{Cats}' where user_id = $1", [U.A]))).includes('check'), 'genres come from the list');
await as('B'); ok((await q('select count(*)::int as n from public.feed_prefs'))[0].n === 0, 'feed choices are private');
ok((await err(() => q('insert into public.feed_prefs (user_id) values ($1)', [U.A]))).includes('row-level security'), 'members cannot set someone else\'s');
await admin();
console.log(`\n${pass} passed, ${failed} failed`);
await db.close();
process.exit(failed ? 1 : 0);
