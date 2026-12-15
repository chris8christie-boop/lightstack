/**
 * Actions on posts and people. Each shows at once on the device and then goes to the server, which decides:
 * a failed write puts the post back as the server has it and says why.
 * Writes for the same post or person run one after another, so quick taps never cross.
 */
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useFeedback } from '@/components/feedback';
import { errorCode, errorMessage } from '@/lib/errors';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

import { countsKey, followingKey } from './people';
import { patchPost, postKey, type FeedPost } from './posts';

const chains = new Map<string, Promise<unknown>>();

/** Runs fn after any earlier write with the same key has finished. */
export function queued<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  chains.set(key, next);
  void next.finally(() => {
    if (chains.get(key) === next) chains.delete(key);
  });
  return next;
}

/** Posts deleted on this device that wait for the Undo toast to pass. Lists leave them out. */
const deleting = new Set<string>();
export const isDeleting = (id: string) => deleting.has(id);

function refreshLists(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: ['feed'] });
  void qc.invalidateQueries({ queryKey: ['memberPosts'] });
  void qc.invalidateQueries({ queryKey: ['saved'] });
  void qc.invalidateQueries({ queryKey: ['search'] });
  void qc.invalidateQueries({ queryKey: ['monographs'] });
}

export type ReportReason = 'spam' | 'nudity' | 'harassment' | 'not_their_work' | 'ai_generated' | 'unlabelled_ai' | 'illegal' | 'underage' | 'other';

export function usePostActions() {
  const qc = useQueryClient();
  const { uid, canPick, isStaff } = useSession();
  const { toast, confirm } = useFeedback();

  const fail = useCallback(
    (e: unknown, id?: string) => {
      toast(errorMessage(e));
      if (id) void qc.invalidateQueries({ queryKey: postKey(id) });
    },
    [qc, toast],
  );

  const like = useCallback(
    (id: string, on?: boolean) => {
      const p = qc.getQueryData<FeedPost>(postKey(id));
      if (!p || !uid) return;
      const want = on ?? !p.liked;
      if (want === p.liked) return;
      patchPost(qc, id, x => ({ liked: want, like_count: Math.max(0, x.like_count + (want ? 1 : -1)) }));
      void queued('like:' + id, async () => {
        const r = want
          ? await supabase.from('likes').insert({ post_id: id, user_id: uid })
          : await supabase.from('likes').delete().eq('post_id', id).eq('user_id', uid);
        if (r.error && r.error.code !== '23505') throw r.error;
      })
        .then(() => qc.invalidateQueries({ queryKey: ['likedBy'] }))
        .catch(e => fail(e, id));
    },
    [qc, uid, fail],
  );

  const save = useCallback(
    (id: string) => {
      const p = qc.getQueryData<FeedPost>(postKey(id));
      if (!p || !uid) return;
      const want = !p.saved;
      patchPost(qc, id, { saved: want });
      void queued('save:' + id, async () => {
        const r = want
          ? await supabase.from('saves').insert({ post_id: id, user_id: uid })
          : await supabase.from('saves').delete().eq('post_id', id).eq('user_id', uid);
        if (r.error && r.error.code !== '23505') throw r.error;
      })
        .then(() => qc.invalidateQueries({ queryKey: ['saved', uid] }))
        .catch(e => fail(e, id));
    },
    [qc, uid, fail],
  );

  const pick = useCallback(
    async (id: string) => {
      const p = qc.getQueryData<FeedPost>(postKey(id));
      if (!p || !uid || !canPick) return;
      const want = !p.picked;
      patchPost(qc, id, { picked: want });
      try {
        await queued('pick:' + id, async () => {
          const r = want
            ? await supabase.from('picks').insert({ post_id: id, picked_by: uid })
            : await supabase.from('picks').delete().eq('post_id', id);
          if (r.error && r.error.code !== '23505') throw r.error;
        });
        toast(want ? 'Added to Picks' : 'Removed from Picks');
        void qc.invalidateQueries({ queryKey: ['feed', 'picks'] });
      } catch (e) {
        fail(e, id);
      }
    },
    [qc, uid, canPick, toast, fail],
  );

  const follow = useCallback(
    async (person: { id: string; name: string }, opts?: { quiet?: boolean }) => {
      if (!uid || person.id === uid) return;
      const key = followingKey(uid);
      const prev = qc.getQueryData<string[]>(key) ?? [];
      const was = prev.includes(person.id);
      qc.setQueryData<string[]>(key, was ? prev.filter(x => x !== person.id) : [...prev, person.id]);
      qc.setQueryData(countsKey(person.id), (c: { posts: number; followers: number; following: number } | undefined) =>
        c ? { ...c, followers: Math.max(0, c.followers + (was ? -1 : 1)) } : c,
      );
      try {
        await queued('follow:' + person.id, async () => {
          const r = was
            ? await supabase.from('follows').delete().eq('follower_id', uid).eq('followee_id', person.id)
            : await supabase.from('follows').insert({ follower_id: uid, followee_id: person.id });
          if (r.error && r.error.code !== '23505') throw r.error;
        });
        if (!opts?.quiet) toast(was ? 'Unfollowed ' + (person.name || 'this photographer') : 'Following ' + (person.name || 'this photographer'));
        for (const m of ['following', 'friends']) void qc.invalidateQueries({ queryKey: ['feed', m] });
      } catch (e) {
        toast(errorMessage(e));
        void qc.invalidateQueries({ queryKey: key });
      } finally {
        void qc.invalidateQueries({ queryKey: countsKey(person.id) });
        void qc.invalidateQueries({ queryKey: countsKey(uid) });
      }
    },
    [qc, uid, toast],
  );

  /** Delete after a confirm. The post leaves every list at once and is deleted when the Undo toast passes. */
  const remove = useCallback(
    async (id: string, after?: () => void) => {
      const p = qc.getQueryData<FeedPost>(postKey(id));
      if (!p || !uid) return;
      const mine = p.author_id === uid;
      if (!mine && !isStaff) return;
      const ok = await confirm({
        title: 'Delete post?',
        body: mine ? 'It will be removed from your profile and the feed.' : 'As staff, you can delete any post. The photographer won’t be told.',
        yes: 'Delete',
      });
      if (!ok) return;
      deleting.add(id);
      patchPost(qc, id, { status: 'deleting' });
      refreshLists(qc);
      after?.();
      let undone = false;
      toast('Post deleted', {
        action: 'Undo',
        onAction: () => {
          undone = true;
          deleting.delete(id);
          patchPost(qc, id, { status: p.status });
          refreshLists(qc);
        },
        onExpire: () => {
          if (undone) return;
          void (async () => {
            const { error } = await supabase.from('posts').delete().eq('id', id);
            if (error) {
              deleting.delete(id);
              patchPost(qc, id, { status: p.status });
              refreshLists(qc);
              toast(errorMessage(error));
              return;
            }
            if (mine) {
              const files = p.photos.flatMap(f => [f.display_path, f.thumb_path].filter((x): x is string => !!x));
              const large = p.photos.map(f => f.large_path).filter(Boolean);
              await Promise.all([
                files.length ? supabase.storage.from('photos').remove(files) : null,
                large.length ? supabase.storage.from('large').remove(large) : null,
              ]).catch(() => {});
            }
            qc.removeQueries({ queryKey: postKey(id) });
            deleting.delete(id);
            refreshLists(qc);
            void qc.invalidateQueries({ queryKey: countsKey(p.author_id) });
          })();
        },
      });
    },
    [qc, uid, isStaff, confirm, toast],
  );

  /** Block someone: neither of you sees the other, and you both stop following each other. */
  const block = useCallback(
    async (person: { id: string; name: string }, after?: () => void) => {
      if (!uid || person.id === uid) return;
      const name = person.name || 'this member';
      const ok = await confirm({
        title: 'Block ' + name + '?',
        body: 'You won’t see each other’s posts, comments or profiles, and you’ll both stop following each other. They won’t be told.',
        yes: 'Block',
      });
      if (!ok) return;
      const { error } = await supabase.from('blocks').insert({ blocker_id: uid, blocked_id: person.id });
      if (error && error.code !== '23505') {
        toast(errorCode(error) === 'not_allowed' || error.code === '42501' ? 'You can’t block this member.' : errorMessage(error));
        return;
      }
      after?.();
      toast('Blocked ' + name);
      refreshLists(qc);
      void qc.invalidateQueries({ queryKey: followingKey(uid) });
      void qc.invalidateQueries({ queryKey: ['comments'] });
      void qc.invalidateQueries({ queryKey: ['photographers'] });
      void qc.invalidateQueries({ queryKey: ['profile'] });
    },
    [qc, uid, confirm, toast],
  );

  const report = useCallback(
    async (target: { type: 'post' | 'comment' | 'profile'; id: string }, reason: ReportReason, details: string) => {
      if (!uid) return false;
      const { error } = await supabase
        .from('reports')
        .insert({ reporter_id: uid, target_type: target.type, target_id: target.id, reason, details: details.trim().slice(0, 500) });
      if (error) {
        toast(errorMessage(error));
        return false;
      }
      toast('Thanks. We’ll look into it.');
      return true;
    },
    [uid, toast],
  );

  return { like, save, pick, follow, remove, block, report };
}
