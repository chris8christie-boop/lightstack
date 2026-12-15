/**
 * Home: Everyone, Following and Picks (remembered on the device), pages of 20 with Show more,
 * then "You're all caught up". New posts show a pill instead of moving the list.
 */
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import { router, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import { useFollowing } from '@/api/people';
import { useFeed, useLikedBy, type FeedMode } from '@/api/posts';
import { Screen, useBottomSpace } from '@/components/chrome';
import { Button, Empty, Press, Spinner, T, TextTabs } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { usePersisted } from '@/lib/persist';
import { useMe } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { useLayout, useTheme } from '@/theme/theme';
import { size } from '@/theme/tokens';

import { PostCard, type Liker } from './PostCard';
import { Rail } from './Rail';
import { Welcome } from './Welcome';
import { useZoom } from './ZoomLayer';

const MODES = ['all', 'following', 'picks'] as const;
const FEED_W = 560;
const RAIL_W = 300;
const RAIL_GAP = 64;

/** Asks the feed to show its top, as after sharing a post (the list never jumps on its own otherwise). */
const toTop = new Set<() => void>();
export function showFeedTop() {
  toTop.forEach(f => f());
}

/** Watches for posts going live after the newest one shown. */
function useNewPosts(newest: string | null, mode: FeedMode, following: string[] | undefined, uid: string) {
  const [fresh, setFresh] = useState(false);
  // a new newest post or another tab starts the watch again with the pill hidden
  const key = mode + '|' + (newest ?? '');
  const [watching, setWatching] = useState(key);
  if (watching !== key) {
    setWatching(key);
    setFresh(false);
  }
  useEffect(() => {
    if (!newest || mode === 'picks') return;
    const ch = supabase
      .channel('feed:' + mode)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts', filter: 'status=eq.live' }, payload => {
        const row = payload.new as { created_at?: string; author_id?: string } | null;
        if (!row?.created_at || row.created_at <= newest) return;
        if (mode === 'following' && row.author_id && row.author_id !== uid && !(following ?? []).includes(row.author_id)) return;
        setFresh(true);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [newest, mode, following, uid]);
  return [fresh, () => setFresh(false)] as const;
}

export function FeedScreen() {
  const { c } = useTheme();
  const { width, height, wide, rail, medium } = useLayout();
  const { uid, canPick } = useMe();
  const qc = useQueryClient();
  const [mode, setMode, ready] = usePersisted<FeedMode>('ls.feedMode', 'all', MODES);
  const following = useFollowing(uid);
  const feed = useFeed(mode, uid, following.data);
  const bottom = useBottomSpace();
  const zoom = useZoom();
  const list = useRef<FlashListRef<string>>(null);
  useScrollToTop(list as never);
  const [pulling, setPulling] = useState(false);

  const ids = useMemo(() => Array.from(new Set((feed.data?.pages ?? []).flatMap(p => p.ids))), [feed.data]);
  const likedBy = useLikedBy(ids.slice(0, 60));
  const newest = useMemo(() => {
    const first = ids[0] ? qc.getQueryData<{ created_at: string }>(['post', ids[0]]) : undefined;
    return first?.created_at ?? null;
  }, [ids, qc]);
  const [fresh, clearFresh] = useNewPosts(newest, mode, following.data, uid);

  // the feed column, and the rail beside it from 1200 pt
  const avail = wide ? width - size.sideBar : width;
  const col = Math.min(FEED_W, avail);
  const x0 = rail ? Math.max(16, (avail - (FEED_W + RAIL_GAP + RAIL_W)) / 2) : (avail - col) / 2;

  const pick = (m: FeedMode) => {
    setMode(m);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  useEffect(() => {
    const go = () => setTimeout(() => list.current?.scrollToOffset({ offset: 0, animated: false }), 60);
    toTop.add(go);
    return () => {
      toTop.delete(go);
    };
  }, []);

  const showNew = async () => {
    clearFresh();
    list.current?.scrollToOffset({ offset: 0, animated: true });
    await feed.refetch();
  };

  const refresh = async () => {
    setPulling(true);
    clearFresh();
    try {
      await Promise.all([feed.refetch(), following.refetch(), likedBy.refetch()]);
    } finally {
      setPulling(false);
    }
  };

  const loading = !ready || feed.isPending || (mode === 'following' && following.isPending);
  const failed = feed.isError && !feed.data;

  const header = (
    <View style={{ width: col, marginLeft: x0 }}>
      {!loading && !failed && !(mode === 'all' && !ids.length) ? (
        <TextTabs
          label="Whose posts to show"
          tabs={[
            { key: 'all', label: 'Everyone' },
            { key: 'following', label: 'Following' },
            { key: 'picks', label: 'Picks' },
          ]}
          value={mode}
          onChange={pick}
          style={{ marginBottom: medium ? 12 : 6 }}
        />
      ) : null}
    </View>
  );

  let empty = null;
  if (loading) empty = <Spinner />;
  else if (failed)
    empty = (
      <Empty icon="photo" title="Lightstack" body={errorMessage(feed.error)}>
        <Button label="Try again" onPress={() => void feed.refetch()} />
      </Empty>
    );
  else if (mode === 'picks')
    empty = (
      <Empty
        icon="star"
        title="No Picks yet"
        body={
          canPick
            ? 'Tap the three dots on any post and choose Add to Picks. Picks appear here, newest first.'
            : 'The founder chooses standout posts for Picks.'
        }
      >
        <Button label="See everyone" onPress={() => pick('all')} />
      </Empty>
    );
  else if (mode === 'following')
    empty = (
      <Empty
        icon="people"
        title={(following.data ?? []).length ? 'No new posts' : 'Follow photographers'}
        body="When you follow photographers, their posts appear here."
      >
        <Button label="Find photographers" kind="pri" onPress={() => router.navigate('/photographers')} />
        <Button label="See everyone" onPress={() => pick('all')} />
      </Empty>
    );
  else empty = <Welcome />;

  const footer =
    ids.length && !loading ? (
      <View style={{ width: col, marginLeft: x0, paddingBottom: bottom }}>
        {feed.hasNextPage ? (
          <View style={styles.more}>
            <Button
              label={feed.isFetchingNextPage ? 'Loading' : 'Show more'}
              busy={feed.isFetchingNextPage}
              onPress={() => void feed.fetchNextPage()}
            />
          </View>
        ) : (
          <View style={styles.end}>
            <T size={15} weight="600" align="center" style={{ marginBottom: 2 }}>
              You’re all caught up
            </T>
            <T size={13} tone="ink2" align="center">
              {mode === 'picks' ? 'You’ve seen every Pick.' : 'You’ve seen every post.'}
            </T>
          </View>
        )}
      </View>
    ) : (
      <View style={{ height: bottom }} />
    );

  return (
    <Screen>
      <View style={{ flex: 1 }}>
        <FlashList
          ref={list}
          data={loading || failed ? [] : ids}
          keyExtractor={id => id}
          extraData={likedBy.data}
          renderItem={({ item }) => (
            <View style={{ width: col, marginLeft: x0 }}>
              <PostCard id={item} col={col} liker={(likedBy.data?.get(item) as Liker | undefined) ?? null} />
            </View>
          )}
          ListHeaderComponent={header}
          ListEmptyComponent={<View style={{ width: col, marginLeft: x0 }}>{empty}</View>}
          ListFooterComponent={footer}
          scrollEnabled={!zoom?.active}
          contentContainerStyle={{ paddingTop: 2 }}
          refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} tintColor={c.ink2} />}
          drawDistance={height}
        />
        {rail && ids.length ? (
          <View style={[styles.railBox, { left: x0 + FEED_W + RAIL_GAP }]}>
            <Rail />
          </View>
        ) : null}
        {fresh ? (
          <Animated.View
            entering={FadeInUp.duration(220)}
            exiting={FadeOutUp.duration(180)}
            style={[styles.pillBox, { left: x0, width: col }]}
            pointerEvents="box-none"
          >
            <Press
              label="New posts, go to the top"
              onPress={() => void showNew()}
              style={[styles.pill, { backgroundColor: c.tint }]}
              hoverStyle={{ backgroundColor: c.tinth }}
            >
              <T size={14} weight="600" style={{ color: '#FFFFFF' }}>
                New posts
              </T>
            </Press>
          </Animated.View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  more: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 34 },
  end: { paddingTop: 10, paddingHorizontal: 16, paddingBottom: 34 },
  railBox: { position: 'absolute', top: 0, width: RAIL_W },
  pillBox: { position: 'absolute', top: 12, alignItems: 'center' },
  pill: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});

