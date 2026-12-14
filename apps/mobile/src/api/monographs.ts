/**
 * Monographs: three or more photos in the same series become a monograph, presented as a story.
 * The server groups them (the monographs function); the reading room loads the series' posts.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { POST_SELECT, seed, toFeedPost, type Author, type FeedPost } from './posts';

export type Monograph = {
  author_id: string;
  series_key: string;
  title: string;
  foreword: string;
  photo_count: number;
  post_count: number;
  first_at: string;
  last_at: string;
  cover: string | null;
  cover_w: number;
  cover_h: number;
  author: Author | null;
};

type RawMono = {
  author_id: string;
  series_key: string;
  title: string;
  foreword: string;
  photo_count: number;
  post_count: number;
  first_at: string;
  last_at: string;
  cover_path: string | null;
  cover_thumb: string | null;
  cover_width: number | null;
  cover_height: number | null;
};

export const monographsKey = (author?: string | null) => ['monographs', author ?? 'all'] as const;

/** Every monograph, newest first, or one photographer's. */
export function useMonographs(author?: string | null) {
  return useQuery({
    queryKey: monographsKey(author),
    staleTime: 60_000,
    queryFn: async (): Promise<Monograph[]> => {
      const { data, error } = await supabase.rpc('monographs', author ? { p_author: author } : {});
      if (error) throw error;
      const rows = (data ?? []) as RawMono[];
      const ids = Array.from(new Set(rows.map(r => r.author_id)));
      const people = new Map<string, Author>();
      if (ids.length) {
        const { data: ps, error: pe } = await supabase.from('profiles').select('id, handle, name, avatar_path').in('id', ids);
        if (pe) throw pe;
        for (const p of ps ?? []) people.set(p.id, p);
      }
      return rows.map(r => ({
        author_id: r.author_id,
        series_key: r.series_key,
        title: r.title,
        foreword: r.foreword,
        photo_count: Number(r.photo_count),
        post_count: Number(r.post_count),
        first_at: r.first_at,
        last_at: r.last_at,
        cover: r.cover_path,
        cover_w: r.cover_width ?? 4,
        cover_h: r.cover_height ?? 5,
        author: people.get(r.author_id) ?? null,
      }));
    },
  });
}

/** The monograph a post belongs to, when its series has one. */
export function useMonographOf(post: Pick<FeedPost, 'author_id' | 'series_key'> | null | undefined) {
  const q = useMonographs(post?.series_key ? post.author_id : null);
  if (!post?.series_key) return null;
  return q.data?.find(m => m.author_id === post.author_id && m.series_key === post.series_key) ?? null;
}

/** A series' posts in the order they were posted, for the reading room. */
export function useSeriesPosts(author: string, key: string, uid: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['series', author, key],
    staleTime: 30_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('posts')
        .select(POST_SELECT)
        .eq('author_id', author)
        .eq('series_key', key)
        .eq('status', 'live')
        .eq('liked.user_id', uid)
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      return seed(qc, ((data ?? []) as unknown as Parameters<typeof toFeedPost>[0][]).map(toFeedPost));
    },
  });
}

/** Saves the title and foreword. Only the photographer can. */
export async function saveNote(author: string, key: string, title: string, foreword: string) {
  const { error } = await supabase
    .from('monograph_notes')
    .upsert({ author_id: author, series_key: key, title: title.trim().slice(0, 50), foreword: foreword.trim().slice(0, 1200) });
  if (error) throw error;
}

