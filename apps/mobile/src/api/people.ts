/**
 * Members: who you follow, profiles, their counts and their posts, suggestions and the photographers search.
 */
import type { Profile } from '@lightstack/db';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { TILE_SELECT, toTile, type Tile } from './posts';

export const followingKey = (uid: string | null) => ['following', uid] as const;

/** The ids of everyone the viewer follows. */
export function useFollowing(uid: string | null) {
  return useQuery({
    queryKey: followingKey(uid),
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('follows').select('followee_id').eq('follower_id', uid!).limit(5000);
      if (error) throw error;
      return (data ?? []).map(r => r.followee_id);
    },
  });
}

export const followersKey = (uid: string | null) => ['followers', uid] as const;

/** The ids of everyone who follows the viewer. With useFollowing it gives Friends: follows both ways. */
export function useFollowers(uid: string | null) {
  return useQuery({
    queryKey: followersKey(uid),
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('follows').select('follower_id').eq('followee_id', uid!).limit(5000);
      if (error) throw error;
      return (data ?? []).map(r => r.follower_id);
    },
  });
}

/** Friends: people you follow who follow you back. There is no list to manage. */
export function friendsOf(following: string[] | undefined, followers: string[] | undefined): string[] | undefined {
  if (!following || !followers) return undefined;
  const back = new Set(followers);
  return following.filter(id => back.has(id));
}

export const profileKey = (handle: string) => ['profile', handle] as const;

export function useProfile(handle: string | undefined) {
  return useQuery({
    queryKey: profileKey(handle ?? ''),
    enabled: !!handle,
    staleTime: 30_000,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase.from('profiles').select('*').eq('handle', handle!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type Counts = { posts: number; followers: number; following: number };
export const countsKey = (id: string) => ['counts', id] as const;

/** Posts, followers and following for a profile. */
export function useCounts(id: string | undefined) {
  return useQuery({
    queryKey: countsKey(id ?? ''),
    enabled: !!id,
    staleTime: 30_000,
    queryFn: async (): Promise<Counts> => {
      const [posts, followers, following] = await Promise.all([
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', id!).eq('status', 'live'),
        supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followee_id', id!),
        supabase.from('follows').select('followee_id', { count: 'exact', head: true }).eq('follower_id', id!),
      ]);
      for (const r of [posts, followers, following]) if (r.error) throw r.error;
      return { posts: posts.count ?? 0, followers: followers.count ?? 0, following: following.count ?? 0 };
    },
  });
}

const GRID_PAGE = 30;
type TilePage = { tiles: Tile[]; cursor: string | null };

/** A member's posts as grid tiles, newest first. Your own grid also shows posts still being checked. */
export function useMemberPosts(authorId: string | undefined, own: boolean) {
  return useInfiniteQuery({
    queryKey: ['memberPosts', authorId ?? '', own],
    enabled: !!authorId,
    initialPageParam: null as string | null,
    getNextPageParam: (last: TilePage) => last.cursor,
    queryFn: async ({ pageParam }): Promise<TilePage> => {
      let q = supabase
        .from('posts')
        .select(TILE_SELECT)
        .eq('author_id', authorId!)
        .order('created_at', { ascending: false })
        .limit(GRID_PAGE);
      q = own ? q.in('status', ['live', 'screening', 'held']) : q.eq('status', 'live');
      if (pageParam) q = q.lt('created_at', pageParam);
      const { data, error } = await q;
      if (error) throw error;
      const tiles = (data ?? []).map(toTile);
      return { tiles, cursor: tiles.length === GRID_PAGE ? tiles[tiles.length - 1]!.created_at : null };
    },
  });
}

/** Posts you saved, most recently saved first. Only you can see these. */
export function useSaved(uid: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['saved', uid],
    enabled,
    initialPageParam: null as string | null,
    getNextPageParam: (last: TilePage) => last.cursor,
    queryFn: async ({ pageParam }): Promise<TilePage> => {
      let q = supabase
        .from('saves')
        .select(`created_at, post:posts!inner(${TILE_SELECT})`)
        .eq('user_id', uid)
        .eq('post.status', 'live')
        .order('created_at', { ascending: false })
        .limit(GRID_PAGE);
      if (pageParam) q = q.lt('created_at', pageParam);
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []) as unknown as { created_at: string; post: Parameters<typeof toTile>[0] }[];
      return {
        tiles: rows.map(r => toTile(r.post)),
        cursor: rows.length === GRID_PAGE ? rows[rows.length - 1]!.created_at : null,
      };
    },
  });
}

export type Person = Pick<Profile, 'id' | 'handle' | 'name' | 'avatar_path' | 'location' | 'commissions' | 'genres'> & {
  posts: number;
  strip: { thumb: string | null; w: number; h: number }[];
};

type RawPerson = Pick<Profile, 'id' | 'handle' | 'name' | 'avatar_path' | 'location' | 'commissions' | 'genres'> & {
  posts: { id: string; created_at: string; photos: { position: number; thumb_path: string | null; display_path: string; width: number; height: number }[] }[] | null;
};

const PERSON_SELECT =
  'id, handle, name, avatar_path, location, commissions, genres, posts:posts!posts_author_id_fkey(id, created_at, photos(position, thumb_path, display_path, width, height))';

function toPerson(r: RawPerson): Person {
  const live = [...(r.posts ?? [])].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return {
    id: r.id,
    handle: r.handle,
    name: r.name,
    avatar_path: r.avatar_path,
    location: r.location,
    commissions: r.commissions,
    genres: r.genres,
    posts: live.length,
    strip: live.slice(0, 3).map(p => {
      const f = [...p.photos].sort((a, b) => a.position - b.position)[0];
      return { thumb: f?.thumb_path ?? f?.display_path ?? null, w: f?.width ?? 1, h: f?.height ?? 1 };
    }),
  };
}

/** Escapes the characters that PostgREST's or() filter and LIKE patterns treat specially. */
function likeTerm(q: string): string {
  return q.replace(/[\\%_]/g, m => '\\' + m).replace(/[,()"]/g, ' ').trim();
}

/** Photographers by name, handle or location, busiest first. */
export function usePhotographers(query: string, commissionsOnly: boolean, uid: string) {
  const q = query.trim().replace(/^@/, '');
  return useQuery({
    queryKey: ['photographers', q.toLowerCase(), commissionsOnly],
    staleTime: 30_000,
    queryFn: async (): Promise<Person[]> => {
      let req = supabase.from('profiles').select(PERSON_SELECT).eq('posts.status', 'live').limit(200);
      if (commissionsOnly) req = req.eq('commissions', true);
      const t = likeTerm(q);
      if (t) req = req.or(`name.ilike.%${t}%,handle.ilike.%${t}%,location.ilike.%${t}%`);
      const { data, error } = await req;
      if (error) throw error;
      return ((data ?? []) as unknown as RawPerson[])
        .map(toPerson)
        .sort((a, b) => (a.id === uid ? 1 : b.id === uid ? -1 : b.posts - a.posts || a.name.localeCompare(b.name)));
    },
  });
}

/** Up to five members you don't follow yet, busiest first, for the rail beside the feed. */
export function useSuggestions(uid: string, following: string[] | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['suggestions', uid, (following ?? []).length],
    enabled: enabled && following !== undefined,
    staleTime: 60_000,
    queryFn: async (): Promise<Person[]> => {
      const { data, error } = await supabase.from('profiles').select(PERSON_SELECT).eq('posts.status', 'live').neq('id', uid).limit(200);
      if (error) throw error;
      const f = new Set(following ?? []);
      return ((data ?? []) as unknown as RawPerson[])
        .filter(r => !f.has(r.id))
        .map(toPerson)
        .sort((a, b) => b.posts - a.posts)
        .slice(0, 5);
    },
  });
}

/** The series names you have used, for the Series suggestions in Create and Edit info. */
export function useMySeries(uid: string) {
  return useQuery({
    queryKey: ['mySeries', uid],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('posts')
        .select('series, created_at')
        .eq('author_id', uid)
        .neq('series', '')
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return Array.from(new Set((data ?? []).map(r => r.series))).slice(0, 30);
    },
  });
}

/** Who carries the Founder pill. Roles are private; the server shows members only this. */
export function useFounders() {
  return useQuery({
    queryKey: ['founders'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('founders');
      if (error) throw error;
      return new Set((data ?? []) as string[]);
    },
  });
}
