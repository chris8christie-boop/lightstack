/**
 * Activity: likes, comments, follows and Picks on your work, read from the notifications table
 * (the prototype's actItems, which production reads from the database instead).
 * Likes are grouped per post, newest first. Opening Activity marks everything as seen.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import type { Author } from './posts';

export type ActivityItem =
  | { key: string; kind: 'like'; postId: string; actors: Author[]; at: string; thumb: string | null }
  | { key: string; kind: 'comment'; postId: string; actors: [Author]; text: string; at: string; thumb: string | null }
  | { key: string; kind: 'follow'; actors: [Author]; at: string }
  | { key: string; kind: 'pick'; postId: string; actors: []; at: string; thumb: string | null };

type Row = {
  id: string;
  type: string;
  created_at: string;
  read_at: string | null;
  post_id: string | null;
  actor: Author | null;
  post: { id: string; photos: { position: number; thumb_path: string | null; display_path: string }[] | null } | null;
  comment: { body: string } | null;
};

const SELECT =
  'id, type, created_at, read_at, post_id, actor:profiles!notifications_actor_id_fkey(id, handle, name, avatar_path), post:posts!notifications_post_id_fkey(id, photos(position, thumb_path, display_path)), comment:comments!notifications_comment_id_fkey(body)';

export const activityKey = (uid: string) => ['activity', uid] as const;
export const unreadKey = (uid: string) => ['activity', 'unread', uid] as const;

function thumbOf(r: Row): string | null {
  const first = [...(r.post?.photos ?? [])].sort((a, b) => a.position - b.position)[0];
  return first ? (first.thumb_path ?? first.display_path) : null;
}

/** Turns notification rows (newest first) into Activity rows, with likes grouped per post. */
export function toItems(rows: Row[]): ActivityItem[] {
  const out: ActivityItem[] = [];
  const likes = new Map<string, Extract<ActivityItem, { kind: 'like' }>>();
  for (const r of rows) {
    // a post or a person you can no longer see (removed, blocked) leaves no row
    if ((r.type === 'like' || r.type === 'comment' || r.type === 'pick') && !r.post) continue;
    if ((r.type === 'like' || r.type === 'comment' || r.type === 'follow') && !r.actor) continue;
    if (r.type === 'like') {
      const had = likes.get(r.post_id!);
      if (had) {
        if (!had.actors.some(a => a.id === r.actor!.id)) had.actors.push(r.actor!);
        continue;
      }
      const item = { key: r.id, kind: 'like' as const, postId: r.post_id!, actors: [r.actor!], at: r.created_at, thumb: thumbOf(r) };
      likes.set(r.post_id!, item);
      out.push(item);
    } else if (r.type === 'comment') {
      if (!r.comment) continue;
      out.push({ key: r.id, kind: 'comment', postId: r.post_id!, actors: [r.actor!], text: r.comment.body.replace(/\s+/g, ' ').slice(0, 140), at: r.created_at, thumb: thumbOf(r) });
    } else if (r.type === 'follow') {
      out.push({ key: r.id, kind: 'follow', actors: [r.actor!], at: r.created_at });
    } else if (r.type === 'pick') {
      out.push({ key: r.id, kind: 'pick', postId: r.post_id!, actors: [], at: r.created_at, thumb: thumbOf(r) });
    }
  }
  return out;
}

/** Today, This week and Earlier, as in the prototype. Empty groups are left out. */
export function groupItems(items: ActivityItem[], now = new Date()): { title: string; items: ActivityItem[] }[] {
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const week = now.getTime() - 7 * 86_400_000;
  const groups = [
    { title: 'Today', items: [] as ActivityItem[] },
    { title: 'This week', items: [] as ActivityItem[] },
    { title: 'Earlier', items: [] as ActivityItem[] },
  ];
  for (const x of items) {
    const t = Date.parse(x.at);
    groups[t >= day0 ? 0 : t >= week ? 1 : 2]!.items.push(x);
  }
  return groups.filter(g => g.items.length);
}

export function useActivity(uid: string, enabled: boolean) {
  return useQuery({
    queryKey: activityKey(uid),
    enabled: enabled && !!uid,
    staleTime: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select(SELECT).eq('user_id', uid).order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      return toItems((data ?? []) as unknown as Row[]);
    },
  });
}

/** Whether anything arrived since Activity was last opened: the dot on the Activity tab. */
export function useUnread(uid: string | null) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: unreadKey(uid ?? ''),
    enabled: !!uid,
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid!).is('read_at', null);
      if (error) throw error;
      return count ?? 0;
    },
  });
  // a new notification shows the dot straight away
  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel('activity:' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => {
        void qc.invalidateQueries({ queryKey: ['activity'] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [uid, qc]);
  return (query.data ?? 0) > 0;
}

/** Marks everything as seen, which clears the dot. */
export function useMarkSeen(uid: string) {
  const qc = useQueryClient();
  return useCallback(async () => {
    qc.setQueryData(unreadKey(uid), 0);
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).is('read_at', null);
  }, [qc, uid]);
}
