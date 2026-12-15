/**
 * Feed choices (feed_prefs): the tab and the genres a member picked. They are saved to the account,
 * so the app opens on the tab last chosen on every device. New members start on Everyone, with All.
 */
import type { FeedTab } from '@lightstack/db';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { supabase } from '@/lib/supabase';

export type FeedPrefs = { tab: FeedTab; genres: string[] };

export const FEED_TABS: readonly FeedTab[] = ['following', 'friends', 'everyone'];
const START: FeedPrefs = { tab: 'everyone', genres: [] };

export const prefsKey = (uid: string) => ['feedPrefs', uid] as const;

export function useFeedPrefs(uid: string) {
  return useQuery({
    queryKey: prefsKey(uid),
    enabled: !!uid,
    staleTime: Infinity,
    queryFn: async (): Promise<FeedPrefs> => {
      const { data, error } = await supabase.from('feed_prefs').select('tab, genres').eq('user_id', uid).maybeSingle();
      if (error) throw error;
      if (!data) return START;
      return { tab: FEED_TABS.includes(data.tab as FeedTab) ? (data.tab as FeedTab) : 'everyone', genres: data.genres ?? [] };
    },
  });
}

/** Saves a change at once on the device and then to the account; a failed save puts the old choice back. */
export function useSetFeedPrefs(uid: string) {
  const qc = useQueryClient();
  return useCallback(
    async (change: Partial<FeedPrefs>) => {
      const before = qc.getQueryData<FeedPrefs>(prefsKey(uid)) ?? START;
      const next = { ...before, ...change };
      qc.setQueryData(prefsKey(uid), next);
      const { error } = await supabase
        .from('feed_prefs')
        .upsert({ user_id: uid, tab: next.tab, genres: next.genres, updated_at: new Date().toISOString() });
      if (error) {
        qc.setQueryData(prefsKey(uid), before);
        throw error;
      }
    },
    [qc, uid],
  );
}
