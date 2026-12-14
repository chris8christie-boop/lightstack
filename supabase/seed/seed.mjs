/**
 * Local demo data, from the prototype's seed: Chris Christie (founder) and Sam Lee, their posts with the
 * prototype's photos, likes, saves, comments and a Pick. Local stack only: it refuses any other server.
 *
 * Usage: pnpm db:seed            (after supabase start)
 *        pnpm db:seed --reset    (removes the demo members first)
 */
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BLOB = path.join(ROOT, 'design', 'prototype', '_blob');

function localEnv() {
  const out = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
    cwd: ROOT,
    env: { ...process.env, DO_NOT_TRACK: '1', SUPABASE_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'ignore'],
  }).toString();
  const j = JSON.parse(out.slice(out.indexOf('{')));
  return { url: j.API_URL, key: j.SERVICE_ROLE_KEY };
}

const { url, key } = localEnv();
const host = new URL(url).hostname;
if (!['127.0.0.1', 'localhost'].includes(host)) {
  console.error(`Refusing to seed ${host}: the demo data is for the local stack only.`);
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const PEOPLE = [
  { key: 'chris', email: 'chris@lightstack.test', name: 'Chris Christie', handle: 'chris', founder: true, location: '', bio: '' },
  { key: 'sam', email: 'sam@lightstack.test', name: 'Sam Lee', handle: 'samlee', location: 'Sydney', bio: 'Street and coast. Shooting film and digital since 2009.' },
];

const HOUR = 3600e3;
const ago = h => new Date(Date.now() - h * HOUR).toISOString();

// Frames: display (1600), thumb (800) and large (up to 3200) files from the prototype, with camera data.
const leica = { cam: 'Leica Q2', lens: 'SUMMILUX 1:1.7/28 ASPH.', f: '28mm', a: 'f/1.7', e: '1/125', iso: 'ISO 200', d: '3 Sep 2025' };
const canon = { cam: 'Canon EOS 6D', lens: 'EF24-70mm f/2.8L II USM', f: '50mm', a: 'f/2.8', e: '1/200', iso: 'ISO 100', d: '12 May 2024' };
const sony = { cam: 'Sony ILCE-7M4', f: '35mm', a: 'f/4', e: '1/250', iso: 'ISO 400', d: '1 Mar 2026' };
const POSTS = [
  {
    key: 'breakwater', by: 'chris', at: ago(70), caption: 'Morning on the breakwater, three frames #coast', location: 'Port Kembla', series: 'Salt',
    white_border: true,
    frames: [
      { img: 'amxn3dsn20qqqqqqqqqqqq', th: 'amxn3dsn92qqqqqqqqqqqq', hi: 'amxn3dsn71qqqqqqqqqqqq', mono: true, camera: leica },
      { img: 'amxn3dso43qqqqqqqqqqqq', th: 'amxn3dso43qqqqqqqqqqqq', hi: 'amxn3dsoa4qqqqqqqqqqqq', camera: canon, raw: 0.98 },
      { img: 'amxn3dsqv5qqqqqqqqqqqq', th: 'amxn3dsqv5qqqqqqqqqqqq', hi: 'amxn3dsr06qqqqqqqqqqqq' },
    ],
  },
  {
    key: 'barn', by: 'chris', at: ago(69), caption: 'Barn, red filter', series: 'Salt',
    frames: [{ img: 'amxn3dvmy7qqqqqqqqqqqq', th: 'amxn3dvn19qqqqqqqqqqqq', hi: 'amxn3dvn08qqqqqqqqqqqq', mono: true, raw: 0.73 }],
  },
  {
    key: 'studio', by: 'chris', at: ago(52), caption: 'Studio tests', ai_label: 'file', ai_reason: 'IPTC source type: composite with generative AI',
    frames: [
      { img: 'amxn3e4ue10qqqqqqqqqqqq', th: 'amxn3e4ug12qqqqqqqqqqqq', hi: 'amxn3e4uf11qqqqqqqqqqqq', camera: sony },
      { img: 'amxn3e4v013qqqqqqqqqqqq', th: 'amxn3e4v013qqqqqqqqqqqq', hi: 'amxn3e4v514qqqqqqqqqqqq' },
    ],
  },
  {
    key: 'coastroad', by: 'sam', at: ago(3), caption: 'First light on the coast road #coast', location: 'Kiama',
    frames: [
      { img: 'amxn4ffh90qqqqqqqqqqqq', th: 'amxn4ffhf2qqqqqqqqqqqq', hi: 'amxn4ffhe1qqqqqqqqqqqq' },
      { img: 'amxn4ffiy3qqqqqqqqqqqq', th: 'amxn4ffiy3qqqqqqqqqqqq', hi: 'amxn4ffj44qqqqqqqqqqqq' },
    ],
  },
];

function jpegSize(buf) {
  // Walk the JPEG markers to the start of frame for its width and height.
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  throw new Error('not a JPEG');
}

async function must(p) {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}

async function upload(bucket, name, file) {
  const body = fs.readFileSync(path.join(BLOB, file));
  await must(db.storage.from(bucket).upload(name, body, { contentType: 'image/jpeg', upsert: true }));
  return body;
}

async function removeDemo() {
  const { data } = await db.auth.admin.listUsers({ perPage: 200 });
  for (const u of data?.users ?? []) {
    if (!PEOPLE.some(p => p.email === u.email)) continue;
    for (const bucket of ['photos', 'large', 'avatars']) {
      const { data: dirs } = await db.storage.from(bucket).list(u.id, { limit: 1000 });
      for (const d of dirs ?? []) {
        const { data: files } = await db.storage.from(bucket).list(`${u.id}/${d.name}`, { limit: 1000 });
        const paths = (files ?? []).map(f => `${u.id}/${d.name}/${f.name}`);
        if (paths.length) await db.storage.from(bucket).remove(paths);
      }
    }
    await db.auth.admin.deleteUser(u.id);
  }
}

if (process.argv.includes('--reset')) await removeDemo();

const ids = {};
for (const p of PEOPLE) {
  const { data: list } = await db.auth.admin.listUsers({ perPage: 200 });
  let user = list?.users.find(u => u.email === p.email);
  if (user) {
    console.log(`${p.name} already exists. Run pnpm db:seed --reset to start again.`);
    process.exit(0);
  }
  user = (await must(db.auth.admin.createUser({ email: p.email, email_confirm: true }))).user;
  ids[p.key] = user.id;
  await must(db.from('account_private').insert({ user_id: user.id, country: 'AU', age_status: 'exempt', age_method: 'seed', age_checked_at: new Date().toISOString() }));
  if (p.founder) await must(db.from('user_roles').insert({ user_id: user.id, role: 'founder' }));
  await must(db.from('profiles').insert({ id: user.id, name: p.name, handle: p.handle, location: p.location, bio: p.bio }));
}
await must(db.from('follows').insert({ follower_id: ids.sam, followee_id: ids.chris }));

const postIds = {};
for (const p of POSTS) {
  const uid = ids[p.by];
  const post = await must(
    db.from('posts').insert({
      author_id: uid, caption: p.caption, location: p.location ?? '', series: p.series ?? '', white_border: !!p.white_border,
      ai_label: p.ai_label ?? 'none', ai_reason: p.ai_reason ?? '', status: 'processing', created_at: p.at,
    }).select('id').single(),
  );
  postIds[p.key] = post.id;
  for (const [i, f] of p.frames.entries()) {
    const base = `${uid}/${post.id}/${i}`;
    const disp = await upload('photos', `${base}.jpg`, f.img);
    await upload('photos', `${base}t.jpg`, f.th);
    const large = await upload('large', `${base}.jpg`, f.hi);
    const d = jpegSize(disp), l = jpegSize(large);
    await must(db.from('photos').insert({
      post_id: post.id, author_id: uid, position: i,
      display_path: `${base}.jpg`, thumb_path: `${base}t.jpg`, large_path: `${base}.jpg`,
      width: d.w, height: d.h, large_width: l.w, large_height: l.h,
      mono: !!f.mono, camera: f.camera ?? {},
      ...(f.raw ? { verification: 'raw', raw_score: f.raw } : {}),
    }));
  }
  // tags come from the caption on insert for members; the server role skips that trigger, so fill them here
  const tags = [...new Set([...p.caption.matchAll(/#([\p{L}\p{N}_]{1,40})/gu)].map(m => m[1].toLowerCase()))];
  await must(db.from('posts').update({ status: 'live', tags }).eq('id', post.id).select('id'));
}

await must(db.from('picks').insert({ post_id: postIds.breakwater, picked_by: ids.chris }));
await must(db.from('likes').insert([
  { user_id: ids.chris, post_id: postIds.breakwater },
  { user_id: ids.chris, post_id: postIds.coastroad },
  { user_id: ids.sam, post_id: postIds.studio },
  { user_id: ids.sam, post_id: postIds.breakwater },
]));
await must(db.from('saves').insert([{ user_id: ids.chris, post_id: postIds.barn }, { user_id: ids.sam, post_id: postIds.breakwater }]));
await must(db.from('comments').insert([
  { post_id: postIds.breakwater, author_id: ids.chris, body: 'Lovely tones in the second frame.', created_at: ago(60) },
  { post_id: postIds.coastroad, author_id: ids.chris, body: 'Lovely light on that road.', created_at: ago(2) },
  { post_id: postIds.studio, author_id: ids.sam, body: 'The middle frame is the one. Beautiful tones.', created_at: ago(40) },
]));
await must(db.from('monograph_notes').insert({ author_id: ids.chris, series_key: 'salt', title: 'Salt', foreword: '' }).select('author_id'));

console.log('Seeded Chris Christie (founder, chris@lightstack.test) and Sam Lee (sam@lightstack.test) with 4 posts.');
console.log('Sign in with an email code; the code arrives in Mailpit at http://127.0.0.1:54324.');
console.log('Invite link for joining: /join/LOCALTEST2026');
