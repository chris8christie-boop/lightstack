/**
 * Posts: the feed pages, one post, and the actions on a post.
 * Each post is cached once under postKey(id); lists hold ids, so a like or a save shows everywhere at once.
 */
import type { FeedTab, Json, Photo, Post, Profile } from '@lightstack/db';
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type Author = Pick<Profile, 'id' | 'handle' | 'name' | 'avatar_path'>;
export type FeedPhoto = Pick<
  Photo,
  | 'id'
  | 'position'
  | 'display_path'
  | 'thumb_path'
  | 'large_path'
  | 'width'
  | 'height'
  | 'large_width'
  | 'large_height'
  | 'mono'
  | 'blurhash'
  | 'verification'
  | 'raw_score'
> & { camera: CameraJson; credentials: Json | null };

/** Camera data kept with each photo (the prototype's fmtExif shape). */
export type CameraJson = { cam?: string; lens?: string; f?: string; a?: string; e?: string; iso?: string; d?: string; raw?: boolean };

export type FeedPost = Omit<Post, 'tags'> & {
  tags: string[];
  author: Author;
  photos: FeedPhoto[];
  picked: boolean;
  liked: boolean;
  saved: boolean;
};

export const AUTHOR = 'author:profiles!posts_author_id_fkey(id, handle, name, avatar_path)';
const PHOTOS =
  'photos(id, position, display_path, thumb_path, large_path, width, height, large_width, large_height, mono, blurhash, camera, verification, raw_score, credentials)';
/** Everything a post card needs. liked is narrowed to the viewer's own like with a filter. */
export const POST_SELECT = `*, ${AUTHOR}, ${PHOTOS}, pick:picks(picked_at), liked:likes(user_id), saved:saves(user_id)`;

export type RawPost = Post & {
  author: Author | null;
  photos: FeedPhoto[] | null;
  pick: { picked_at: string } | { picked_at: string }[] | null;
  liked: { user_id: string }[] | null;
  saved: { user_id: string }[] | null;
};

export function toFeedPost(r: RawPost): FeedPost {
  const { pick, liked, saved, photos, author, ...rest } = r;
  return {
    ...rest,
    tags: r.tags ?? [],
    author: author ?? { id: r.author_id, handle: '', name: 'Member', avatar_path: null },
    photos: [...(photos ?? [])].sort((a, b) => a.position - b.position).map(p => ({ ...p, camera: (p.camera ?? {}) as CameraJson })),
    picked: Array.isArray(pick) ? pick.length > 0 : !!pick,
    liked: (liked ?? []).length > 0,
    saved: (saved ?? []).length > 0,
  };
}

export const postKey = (id: string) => ['post', id] as const;
export const PAGE = 20;

/** Put fetched posts into the per post cache and return their ids. */
export function seed(qc: QueryClient, posts: FeedPost[]): string[] {
  for (const p of posts) qc.setQueryData(postKey(p.id), p);
  return posts.map(p => p.id);
}

export function patchPost(qc: QueryClient, id: string, change: Partial<FeedPost> | ((p: FeedPost) => Partial<FeedPost>)) {
  qc.setQueryData<FeedPost>(postKey(id), p => (p ? { ...p, ...(typeof change === 'function' ? change(p) : change) } : p));
}

export async function fetchPost(id: string, uid: string): Promise<FeedPost | null> {
  const { data, error } = await supabase.from('posts').select(POST_SELECT).eq('id', id).eq('liked.user_id', uid).maybeSingle();
  if (error) throw error;
  return data ? toFeedPost(data as unknown as RawPost) : null;
}

/**
 * One post, from the cache when a list already loaded it. Cards in a list pass `cached`, so they never
 * fetch one by one: the list refetches them together.
 */
export function usePost(id: string | undefined, uid: string, opts?: { cached?: boolean }) {
  return useQuery({
    queryKey: postKey(id ?? ''),
    enabled: !!id && !!uid,
    queryFn: () => fetchPost(id!, uid),
    staleTime: opts?.cached ? Infinity : 60_000,
    refetchOnMount: opts?.cached ? false : true,
  });
}

export type FeedMode = FeedTab;
type FeedPage = { ids: string[]; cursor: string | null };

/**
 * A feed tab in pages of 20, newest first, keyset paged by time.
 * Following and Friends: the given authors plus your own posts. Everyone: every live post, only the
 * chosen genres when there are any.
 */
export function useFeed(mode: FeedMode, uid: string, authors: string[] | undefined, genres: string[]) {
  const qc = useQueryClient();
  const byAuthor = mode !== 'everyone';
  return useInfiniteQuery({
    queryKey: ['feed', mode, uid, byAuthor ? (authors ?? []).join(',') : genres.join(',')],
    enabled: !byAuthor || authors !== undefined,
    initialPageParam: null as string | null,
    getNextPageParam: (last: FeedPage) => last.cursor,
    queryFn: async ({ pageParam }): Promise<FeedPage> => {
      let query = supabase
        .from('posts')
        .select(POST_SELECT)
        .eq('status', 'live')
        .eq('liked.user_id', uid)
        .order('created_at', { ascending: false })
        .limit(PAGE);
      if (byAuthor) query = query.in('author_id', [...(authors ?? []), uid]);
      else if (genres.length) query = query.in('genre', genres);
      if (pageParam) query = query.lt('created_at', pageParam);
      const { data, error } = await query;
      if (error) throw error;
      const posts = ((data ?? []) as unknown as RawPost[]).map(toFeedPost);
      return { ids: seed(qc, posts), cursor: posts.length === PAGE ? posts[posts.length - 1]!.created_at : null };
    },
  });
}

/** The Picks tray at the top of Everyone: the latest Picks, newest first. */
export function usePicksTray(uid: string, enabled: boolean) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ['feed', 'picks', uid],
    enabled: enabled && !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('picks')
        .select(`picked_at, post:posts!inner(${POST_SELECT})`)
        .eq('post.status', 'live')
        .eq('post.liked.user_id', uid)
        .order('picked_at', { ascending: false })
        .limit(12);
      if (error) throw error;
      const rows = (data ?? []) as unknown as { picked_at: string; post: RawPost }[];
      return seed(qc, rows.map(r => toFeedPost(r.post)));
    },
  });
}

/** "Liked by <name> and others" for a set of posts. */
export function useLikedBy(ids: string[]) {
  return useQuery({
    queryKey: ['likedBy', ids.join(',')],
    enabled: ids.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('liked_by', { p_posts: ids });
      if (error) throw error;
      return new Map((data ?? []).map(r => [r.post_id, r]));
    },
  });
}

/** How many members saved your post. Only the photographer can ask. */
export function useSaveCount(postId: string, mine: boolean) {
  return useQuery({
    queryKey: ['saveCount', postId],
    enabled: mine,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('save_count', { p_post: postId });
      if (error) throw error;
      return data ?? 0;
    },
  });
}

/** Grid tiles: the first photo of each post. */
export type Tile = {
  id: string;
  caption: string;
  photo_count: number;
  status: string;
  thumb: string | null;
  display: string | null;
  blurhash: string | null;
  w: number;
  h: number;
  created_at: string;
  /** any photo matched to its RAW file: the small RAW mark on grid tiles */
  verified: boolean;
};
export const TILE_SELECT = 'id, caption, photo_count, status, created_at, photos(position, thumb_path, display_path, width, height, blurhash, verification)';

type RawTile = {
  id: string;
  caption: string;
  photo_count: number;
  status: string;
  created_at: string;
  photos: { position: number; thumb_path: string | null; display_path: string; width: number; height: number; blurhash: string | null; verification?: string }[] | null;
};

export function toTile(r: RawTile): Tile {
  const first = [...(r.photos ?? [])].sort((a, b) => a.position - b.position)[0];
  return {
    id: r.id,
    caption: r.caption ?? '',
    photo_count: r.photo_count,
    status: r.status,
    created_at: r.created_at,
    thumb: first?.thumb_path ?? first?.display_path ?? null,
    display: first?.display_path ?? null,
    w: first?.width ?? 1,
    h: first?.height ?? 1,
    blurhash: first?.blurhash ?? null,
    verified: (r.photos ?? []).some(f => f.verification === 'raw'),
  };
}
