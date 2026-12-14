/**
 * Sharing a post: the server decides the time, the one post a day limit and the status.
 * 1. Insert the post (it starts as processing; the database refuses a second post within a day).
 * 2. Upload each photo's three sizes with the copyright block written in, three at a time.
 * 3. Insert the photo rows, then publish_post makes it live, or holds it for screening.
 * A failed attempt keeps what already uploaded, so Share again picks up where it stopped.
 */
import { rightsSegment, withRights } from '@lightstack/core';

import type { PostInfo } from '@/features/compose/PostFields';
import { supabase } from '@/lib/supabase';

import { readAll, type Frame, type Size } from './pipeline';

const DAY = 86_400_000;

export type Draft = { postId: string | null; rowsDone: boolean };

/** How long until you can post again; founders are not limited. Pending drafts don't count. */
export async function paceLeft(uid: string, founder: boolean): Promise<number> {
  if (founder) return 0;
  const { data, error } = await supabase
    .from('posts')
    .select('created_at')
    .eq('author_id', uid)
    .in('status', ['screening', 'live', 'held'])
    .gt('created_at', new Date(Date.now() - DAY).toISOString())
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) throw error;
  const last = data?.[0]?.created_at;
  return last ? Math.max(0, Date.parse(last) + DAY - Date.now()) : 0;
}

/** Removes an unfinished post and the files it uploaded, so it never counts against the daily limit. */
export async function deleteDraft(uid: string, postId: string) {
  await supabase.from('posts').delete().eq('id', postId).eq('status', 'processing');
  for (const bucket of ['photos', 'large'] as const) {
    const { data } = await supabase.storage.from(bucket).list(`${uid}/${postId}`, { limit: 100 });
    if (data?.length) await supabase.storage.from(bucket).remove(data.map(o => `${uid}/${postId}/${o.name}`));
  }
}

/** Unfinished posts left by a closed app or a lost connection. */
export async function cleanupDrafts(uid: string) {
  const { data } = await supabase.from('posts').select('id').eq('author_id', uid).eq('status', 'processing').limit(20);
  for (const p of data ?? []) await deleteDraft(uid, p.id);
}

async function pool<T>(items: T[], n: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  const run = async () => {
    while (i < items.length) await fn(items[i++]!);
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, run));
}

const rand = () => Math.random().toString(36).slice(2, 8);

export async function publishPost(input: {
  uid: string;
  name: string;
  frames: Frame[];
  caption: string;
  info: PostInfo;
  draft: Draft;
  onProgress: (f: number) => void;
}): Promise<{ postId: string; status: string }> {
  const { uid, name, frames, caption, info, draft, onProgress } = input;
  const fileAi = frames.some(f => f.meta.edit);
  const aiLabel = fileAi ? 'file' : info.ai ? 'self' : 'none';

  if (!draft.postId) {
    const { data, error } = await supabase
      .from('posts')
      .insert({
        author_id: uid,
        caption: caption.trim().slice(0, 2200),
        lighting: info.lighting.trim().slice(0, 300),
        location: info.location.trim().slice(0, 60),
        genre: info.genre,
        series: info.series.trim().slice(0, 50),
        white_border: info.white_border,
        ai_label: aiLabel,
        ai_reason: fileAi ? (frames.find(f => f.meta.edit)?.meta.why ?? '').slice(0, 120) : '',
        capture_type: (frames.find(f => f.meta.src)?.meta.src ?? '').slice(0, 40),
      })
      .select('id')
      .single();
    if (error) throw error;
    draft.postId = data.id;
  }
  const postId = draft.postId;

  const seg = rightsSegment(name.trim().slice(0, 60) || 'LightStack member');
  type Task = { f: Frame; k: 'display' | 'thumb' | 'large'; size: Size; bucket: 'photos' | 'large'; path: string };
  const tasks: Task[] = [];
  frames.forEach((f, i) => {
    const id = `${uid}/${postId}/${i}-${rand()}`;
    if (!f.up.display) tasks.push({ f, k: 'display', size: f.display, bucket: 'photos', path: id + '.jpg' });
    if (!f.up.thumb) tasks.push({ f, k: 'thumb', size: f.thumb, bucket: 'photos', path: id + '-t.jpg' });
    if (!f.up.large) tasks.push({ f, k: 'large', size: f.large, bucket: 'large', path: id + '.jpg' });
  });
  let done = 0;
  onProgress(0.03);
  await pool(tasks, 3, async t => {
    const bytes = withRights(await readAll(t.size.uri), seg);
    // an exact ArrayBuffer, the body React Native's fetch sends reliably
    const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const { error } = await supabase.storage.from(t.bucket).upload(t.path, body, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    t.f.up[t.k] = t.path;
    done++;
    onProgress(0.03 + (0.87 * done) / tasks.length);
  });

  if (!draft.rowsDone) {
    const rows = frames.map((f, i) => ({
      post_id: postId,
      author_id: uid,
      position: i,
      display_path: f.up.display!,
      thumb_path: f.up.thumb ?? null,
      large_path: f.up.large!,
      width: f.display.w,
      height: f.display.h,
      large_width: f.large.w,
      large_height: f.large.h,
      mono: f.mono,
      blurhash: f.blurhash,
      camera: { ...f.meta.x },
      // Verification comes only from the server's verify job (phase 2). Until RAW files upload for it,
      // a match found on this device is shown while composing but not stored.
      verification: 'none',
    }));
    const { error } = await supabase.from('photos').insert(rows);
    if (error) throw error;
    draft.rowsDone = true;
  }
  onProgress(0.95);

  const { data: status, error } = await supabase.rpc('publish_post', { p_post: postId });
  if (error && error.message !== 'already_published') throw error;
  onProgress(1);
  return { postId, status: status ?? 'live' };
}
