/**
 * Home (SPEC 5.2): the tabs Following, Friends and Everyone. Following and Friends are the member's own,
 * newest first; Everyone is ours, with the Picks tray on top and only the chosen genres when there are
 * any. The tab and genres are saved to the account. Pages of 20 with Show more, then "You're all caught
 * up". New posts show a pill instead of moving the list. One tap on a photo opens viewing mode.
 */
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useScrollToTop } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import { useFeedPrefs, useSetFeedPrefs } from '@/api/feedPrefs';
import { friendsOf, useFollowers, useFollowing } from '@/api/people';
import { useFeed, useLikedBy, usePicksTray, usePost, type FeedMode } from '@/api/posts';
import { Screen, useBottomSpace } from '@/components/chrome';
import { useFeedback } from '@/components/feedback';
import { Button, Empty, Press, Spinner, T, TextTabs } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { openPost } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { photoUrl, supabase } from '@/lib/supabase';
import { useLayout, useTheme } from '@/theme/theme';
import { size } from '@/theme/tokens';

import { altText } from './Carousel';
import { PostCard, type Liker } from './PostCard';
import { Rail } from './Rail';
import { Viewer, type ViewerStart } from './Viewer';
import { Welcome } from './Welcome';
import { useZoom } from './ZoomLayer';

const FEED_W = 560;
const RAIL_W = 300;
const RAIL_GAP = 64;

/** Asks the feed to show its top, as after sharing a post (the list never jumps on its own otherwise). */
const toTop = new Set<() => void>();
export function showFeedTop() {
  toTop.forEach(f => f());
}

/** Watches for posts going live after the newest one shown. */
function useNewPosts(newest: string | null, mode: FeedMode, authors: string[] | undefined, uid: string) {
  const [fresh, setFresh] = useState(false);
  // a new newest post or another tab starts the watch again with the pill hidden
  const key = mode + '|' + (newest ?? '');
  const [watching, setWatching] = useState(key);
  if (watching !== key) {
    setWatching(key);
    setFresh(false);
  }
  useEffect(() => {
    if (!newest) return;
    const ch = supabase
      .channel('feed:' + mode)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts', filter: 'status=eq.live' }, payload => {
        const row = payload.new as { created_at?: string; author_id?: string } | null;
        if (!row?.created_at || row.created_at <= newest) return;
        if (mode !== 'everyone' && row.author_id && row.author_id !== uid && !(authors ?? []).includes(row.author_id)) return;
        setFresh(true);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [newest, mode, authors, uid]);
  return [fresh, () => setFresh(false)] as const;
}

/** The Picks tray, where classic Instagram had stories: the latest Picks as square thumbnails. */
function PicksTray({ ids }: { ids: string[] }) {
  const { c } = useTheme();
  return (
    <View style={[styles.tray, { borderBottomColor: c.sep }]}>
      <T size={13} weight="600" tone="ink2" accessibilityRole="header" style={styles.trayTitle}>
        Picks
      </T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trow}>
        {ids.map(id => (
          <TrayTile key={id} id={id} onPress={() => openPost(id, 0, ids)} />
        ))}
      </ScrollView>
    </View>
  );
}

function TrayTile({ id, onPress }: { id: string; onPress: () => void }) {
  const { c } = useTheme();
  const { uid } = useMe();
  const { data: p } = usePost(id, uid, { cached: true });
  const f = p?.photos[0];
  if (!p || !f) return null;
  return (
    <Press label={altText(p) + ', Pick'} onPress={onPress} style={[styles.tpk, { backgroundColor: c.fill2 }]}>
      <Image source={{ uri: photoUrl(f.thumb_path ?? f.display_path) }} recyclingKey={f.id} contentFit="cover" style={StyleSheet.absoluteFill} />
    </Press>
  );
}

export function FeedScreen() {
  const { c } = useTheme();
  const { width, height, wide, rail, medium } = useLayout();
  const { uid } = useMe();
  const { toast } = useFeedback();
  const qc = useQueryClient();
  const prefs = useFeedPrefs(uid);
  const setPrefs = useSetFeedPrefs(uid);
  const mode: FeedMode = prefs.data?.tab ?? 'everyone';
  const genres = useMemo(() => prefs.data?.genres ?? [], [prefs.data]);
  const following = useFollowing(uid);
  const followers = useFollowers(mode === 'friends' ? uid : null);
  const authors = mode === 'following' ? following.data : mode === 'friends' ? friendsOf(following.data, followers.data) : undefined;
  const feed = useFeed(mode, uid, authors, genres);
  const tray = usePicksTray(uid, mode === 'everyone');
  const bottom = useBottomSpace();
  const zoom = useZoom();
  const list = useRef<FlashListRef<string>>(null);
  useScrollToTop(list as never);
  const [pulling, setPulling] = useState(false);
  const [view, setView] = useState<ViewerStart | null>(null);

  const ids = useMemo(() => Array.from(new Set((feed.data?.pages ?? []).flatMap(p => p.ids))), [feed.data]);
  const likedBy = useLikedBy(ids.slice(0, 60));
  const newest = useMemo(() => {
    const first = ids[0] ? qc.getQueryData<{ created_at: string }>(['post', ids[0]]) : undefined;
    return first?.created_at ?? null;
  }, [ids, qc]);
  const [fresh, clearFresh] = useNewPosts(newest, mode, authors, uid);

  // the feed column, and the rail beside it from 1200 pt
  const avail = wide ? width - size.sideBar : width;
  const col = Math.min(FEED_W, avail);
  const x0 = rail ? Math.max(16, (avail - (FEED_W + RAIL_GAP + RAIL_W)) / 2) : (avail - col) / 2;

  const pick = (m: FeedMode) => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    setPrefs({ tab: m }).catch(e => toast(errorMessage(e)));
  };
  const showAll = () => {
    setPrefs({ genres: [] }).catch(e => toast(errorMessage(e)));
  };
  const onView = useCallback((id: string, photo: number) => setView({ id, photo }), []);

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
      await Promise.all([feed.refetch(), following.refetch(), likedBy.refetch(), mode === 'friends' ? followers.refetch() : null, mode === 'everyone' ? tray.refetch() : null]);
    } finally {
      setPulling(false);
    }
  };

  const loading = prefs.isPending || feed.isPending || (mode !== 'everyone' && authors === undefined);
  const failed = (feed.isError && !feed.data) || prefs.isError;
  // before anything is posted there is nothing to choose between, so the tabs wait
  const nothing = mode === 'everyone' && !genres.length && !ids.length;

  const header = (
    <View style={{ width: col, marginLeft: x0 }}>
      {!loading && !failed && !nothing ? (
        <TextTabs
          label="Whose posts to show"
          tabs={[
            { key: 'following', label: 'Following' },
            { key: 'friends', label: 'Friends' },
            { key: 'everyone', label: 'Everyone' },
          ]}
          value={mode}
          onChange={pick}
          style={{ marginBottom: medium ? 12 : 6 }}
        />
      ) : null}
      {!loading && !failed && mode === 'everyone' && genres.length ? (
        <T size={13} tone="ink2" align="center" style={styles.gline}>
          {'Showing ' + genres.join(', ') + ' · '}
          <T size={13} weight="600" onPress={() => router.navigate('/settings')} accessibilityRole="link" suppressHighlighting>
            Change
          </T>
        </T>
      ) : null}
      {!loading && !failed && mode === 'everyone' && tray.data?.length ? <PicksTray ids={tray.data} /> : null}
    </View>
  );

  let empty = null;
  if (loading) empty = <Spinner />;
  else if (failed)
    empty = (
      <Empty icon="photo" title="Lightstack" body={errorMessage(feed.error ?? prefs.error)}>
        <Button label="Try again" onPress={() => void (prefs.isError ? prefs.refetch() : feed.refetch())} />
      </Empty>
    );
  else if (mode === 'friends')
    empty = (
      <Empty icon="people" title="No Friends yet" body="Friends are photographers you follow who follow you back. Their posts appear here, newest first.">
        <Button label="Find photographers" kind="pri" onPress={() => router.navigate('/photographers')} />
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
        <Button label="See everyone" onPress={() => pick('everyone')} />
      </Empty>
    );
  else if (genres.length)
    empty = (
      <Empty icon="cam" title="Nothing in your genres yet" body="No posts match the genres you chose. Add more, or show everything.">
        <Button label="Show all" kind="pri" onPress={showAll} />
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
              You’ve seen every post.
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
              <PostCard
                id={item}
                col={col}
                liker={(likedBy.data?.get(item) as Liker | undefined) ?? null}
                genres={mode === 'everyone' ? genres : undefined}
                onView={onView}
              />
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
      <Viewer ids={ids} start={view} onClose={() => setView(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  more: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 34 },
  end: { paddingTop: 10, paddingHorizontal: 16, paddingBottom: 34 },
  railBox: { position: 'absolute', top: 0, width: RAIL_W },
  gline: { marginTop: -2, marginBottom: 10, paddingHorizontal: 16 },
  tray: { paddingBottom: 12, marginBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  trayTitle: { marginHorizontal: 16, marginBottom: 8 },
  trow: { gap: 6, paddingHorizontal: 16 },
  tpk: { width: 86, height: 86, borderRadius: 6, overflow: 'hidden' },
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

