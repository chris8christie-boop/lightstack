/**
 * Comments on a post. The server sets the time, limits floods (10 a minute) and keeps the count;
 * the photographer can remove anyone's comment from their own post (hide_comment).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import { patchPost, type Author } from './posts';

export type CommentRow = { id: string; post_id: string; author_id: string; body: string; created_at: string; author: Author; pending?: boolean };

export const commentsKey = (postId: string) => ['comments', postId] as const;
export const COMMENT_MAX = 400;

const SELECT = 'id, post_id, author_id, body, created_at, author:profiles!comments_author_id_fkey(id, handle, name, avatar_path)';

export function useComments(postId: string | null | undefined) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: commentsKey(postId ?? ''),
    enabled: !!postId,
    staleTime: 15_000,
    queryFn: async (): Promise<CommentRow[]> => {
      const { data, error } = await supabase
        .from('comments')
        .select(SELECT)
        .eq('post_id', postId!)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw error;
      // a suspended member's profile is hidden, and so are their comments
      return ((data ?? []) as unknown as (Omit<CommentRow, 'author'> & { author: Author | null })[]).filter(
        (r): r is CommentRow => !!r.author,
      );
    },
  });

  // new comments from others appear while the sheet is open
  useEffect(() => {
    if (!postId) return;
    const ch = supabase
      .channel('comments:' + postId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: 'post_id=eq.' + postId }, () => {
        void qc.invalidateQueries({ queryKey: commentsKey(postId) });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [postId, qc]);

  return q;
}

export function useCommentActions(postId: string, me: Author) {
  const qc = useQueryClient();

  const add = useCallback(
    async (text: string) => {
      const body = text.trim().slice(0, COMMENT_MAX);
      if (!body) return;
      const temp: CommentRow = {
        id: 'temp-' + Date.now(),
        post_id: postId,
        author_id: me.id,
        body,
        created_at: new Date().toISOString(),
        author: me,
        pending: true,
      };
      qc.setQueryData<CommentRow[]>(commentsKey(postId), list => [...(list ?? []), temp]);
      patchPost(qc, postId, p => ({ comment_count: p.comment_count + 1 }));
      const { error } = await supabase.from('comments').insert({ post_id: postId, author_id: me.id, body });
      if (error) {
        qc.setQueryData<CommentRow[]>(commentsKey(postId), list => (list ?? []).filter(c => c.id !== temp.id));
        patchPost(qc, postId, p => ({ comment_count: Math.max(0, p.comment_count - 1) }));
        throw error;
      }
      await qc.invalidateQueries({ queryKey: commentsKey(postId) });
    },
    [qc, postId, me],
  );

  /** Your own comment (or staff) is deleted; the photographer removes others' comments from their post. */
  const remove = useCallback(
    async (c: CommentRow, asOwnerOfPost: boolean) => {
      const prev = qc.getQueryData<CommentRow[]>(commentsKey(postId));
      qc.setQueryData<CommentRow[]>(commentsKey(postId), list => (list ?? []).filter(x => x.id !== c.id));
      patchPost(qc, postId, p => ({ comment_count: Math.max(0, p.comment_count - 1) }));
      const { error } =
        c.author_id === me.id || !asOwnerOfPost
          ? await supabase.from('comments').delete().eq('id', c.id)
          : await supabase.rpc('hide_comment', { p_comment: c.id });
      if (error) {
        qc.setQueryData(commentsKey(postId), prev);
        patchPost(qc, postId, p => ({ comment_count: p.comment_count + 1 }));
        throw error;
      }
    },
    [qc, postId, me.id],
  );

  return { add, remove };
}
