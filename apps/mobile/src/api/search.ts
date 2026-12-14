/**
 * Search: posts through the search_posts function (captions, hashtags, place, series, lighting,
 * genre, camera and lens, and the photographer), in pages of 30, newest first.
 */
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { POST_SELECT, seed, toFeedPost, type FeedPost, type RawPost } from './posts';

export const SEARCH_PAGE = 30;

/** '' for all, 'raw', 'noai', 'mono', or a genre. */
export type SearchFilter = string;

type SearchPage = { posts: FeedPost[]; cursor: string | null };

export function useSearchPosts(query: string, filter: SearchFilter, uid: string) {
  const qc = useQueryClient();
  const q = query.trim();
  return useInfiniteQuery({
    queryKey: ['search', q.toLowerCase(), filter, uid],
    initialPageParam: null as string | null,
    getNextPageParam: (last: SearchPage) => last.cursor,
    staleTime: 30_000,
    queryFn: async ({ pageParam }): Promise<SearchPage> => {
      const args = { p_query: q, p_filter: filter, p_limit: SEARCH_PAGE, ...(pageParam ? { p_before: pageParam } : {}) };
      const { data, error } = await supabase.rpc('search_posts', args).select(POST_SELECT).eq('liked.user_id', uid);
      if (error) throw error;
      const posts = ((data ?? []) as unknown as RawPost[]).map(toFeedPost);
      seed(qc, posts);
      return { posts, cursor: posts.length === SEARCH_PAGE ? posts[posts.length - 1]!.created_at : null };
    },
  });
}
