/**
 * Search (the prototype's explore, members and monographs views): a search field, the Posts,
 * Photographers and Monographs tabs, and each tab's results. Each tab keeps its own search.
 */
import { GENRES, plural } from '@lightstack/core';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, RefreshControl, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { usePostActions } from '@/api/actions';
import { createInvite } from '@/api/invites';
import { useMonographs, type Monograph } from '@/api/monographs';
import { useFollowing, useFounders, usePhotographers, type Person } from '@/api/people';
import type { FeedPost } from '@/api/posts';
import { useSearchPosts } from '@/api/search';
import { Avatar } from '@/components/Avatar';
import { Screen, useBottomSpace } from '@/components/chrome';
import { useFeedback } from '@/components/feedback';
import { Icon } from '@/components/icons';
import { Button, Chip, Empty, Get, MAX_FONT_SCALE, Pill, Press, Spinner, T, Tag, TextTabs } from '@/components/ui';
import { useAnnounce } from '@/lib/a11y';
import { errorMessage } from '@/lib/errors';
import { openMonograph, openPost, openProfile } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { photoUrl } from '@/lib/supabase';
import { shadow } from '@/theme/shadow';
import { useLayout, useTheme } from '@/theme/theme';
import { fontFamily, size, track } from '@/theme/tokens';

import { blocksOf, MosaicBlock } from './Mosaic';

export type SearchTab = 'posts' | 'photographers' | 'monographs';

const ROUTE = { posts: '/search', photographers: '/photographers', monographs: '/monographs' } as const;
const FIELD = {
  posts: { placeholder: 'Search', label: 'Search posts' },
  photographers: { placeholder: 'Search photographers', label: 'Search photographers' },
  monographs: { placeholder: 'Search monographs', label: 'Search monographs' },
} as const;
const FILTERS: [string, string][] = [
  ['', 'All'],
  ['raw', 'Verified RAW'],
  ['noai', 'No AI'],
  ['mono', 'Black and white'],
  ...GENRES.map(g => [g, g] as [string, string]),
];
const WRAP = 975;
const CARD_MIN = 290;

/** The page frame (.wrap): 975 wide at most, 16 pt sides on phones and 32 from 900 pt. */
function useWrap() {
  const { width, wide, medium } = useLayout();
  const avail = wide ? width - size.sideBar : width;
  const pad = wide ? 32 : 16;
  const outer = Math.min(WRAP, avail);
  return { outer, pad, inner: outer - 2 * pad, x0: (avail - outer) / 2, wide, medium };
}

/** The value a search box shows now, and the same value once typing pauses. */
function useDebounced(value: string, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function SearchScreen({ tab }: { tab: SearchTab }) {
  const params = useLocalSearchParams<{ q?: string }>();
  const [q, setQ] = useState(typeof params.q === 'string' ? params.q : '');
  const [filter, setFilter] = useState('');

  // a hashtag tapped anywhere arrives as ?q=#tag and clears the filter, as the prototype's searchTag
  const [seen, setSeen] = useState(params.q);
  if (seen !== params.q) {
    setSeen(params.q);
    if (typeof params.q === 'string') {
      setQ(params.q);
      setFilter('');
    }
  }

  return (
    <Screen>
      <SearchHeader tab={tab} q={q} setQ={setQ} />
      {tab === 'posts' ? (
        <PostsTab q={q} filter={filter} setFilter={setFilter} />
      ) : tab === 'photographers' ? (
        <PeopleTab q={q} />
      ) : (
        <MonographsTab q={q} />
      )}
    </Screen>
  );
}

function SearchHeader({ tab, q, setQ }: { tab: SearchTab; q: string; setQ: (v: string) => void }) {
  const { c } = useTheme();
  const { outer, pad, x0, wide } = useWrap();
  const f = FIELD[tab];
  return (
    <View style={{ width: outer, marginLeft: x0, paddingHorizontal: pad, paddingTop: wide ? 28 : 8 }}>
      <View style={[styles.search, { backgroundColor: c.fill }]}>
        <Icon name="searchField" size={18} color={c.ink2} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={f.placeholder}
          placeholderTextColor={c.ink2}
          accessibilityLabel={f.label}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          enterKeyHint="search"
          inputMode="search"
          clearButtonMode="while-editing"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[styles.input, { color: c.ink, fontFamily }]}
        />
      </View>
      <TextTabs
        label="Show"
        tabs={[
          { key: 'posts', label: 'Posts' },
          { key: 'photographers', label: 'Photographers' },
          { key: 'monographs', label: 'Monographs' },
        ]}
        value={tab}
        onChange={k => {
          if (k !== tab) router.navigate(ROUTE[k]);
        }}
        height={44}
        gap={28}
        fontSize={15}
        style={{ marginHorizontal: -16, marginBottom: 14 }}
      />
    </View>
  );
}

/* Posts: filter chips and the mosaic */

function PostsTab({ q, filter, setFilter }: { q: string; filter: string; setFilter: (v: string) => void }) {
  const { uid } = useMe();
  const { outer, pad, inner, x0, medium } = useWrap();
  const bottom = useBottomSpace();
  const query = useDebounced(q);
  const res = useSearchPosts(query, filter, uid);
  const list = useRef<FlashListRef<FeedPost[]>>(null);
  useScrollToTop(list as never);
  const [pulling, setPulling] = useState(false);

  const posts = useMemo(() => {
    const seen = new Set<string>();
    return (res.data?.pages ?? []).flatMap(p => p.posts).filter(p => !seen.has(p.id) && !!seen.add(p.id));
  }, [res.data]);
  const blocks = useMemo(() => blocksOf(posts), [posts]);
  const ids = useMemo(() => posts.map(p => p.id), [posts]);
  const count = res.data ? (res.hasNextPage ? `${posts.length} or more posts` : plural(posts.length, 'post', 'posts')) : '';
  useAnnounce(count);

  // the mosaic runs edge to edge on phones (.mosw) and inside the page from 700 pt
  const gridW = medium ? inner : outer;
  const gridX = medium ? x0 + pad : x0;
  const gap = medium ? 4 : 2;
  const open = (p: FeedPost) => openPost(p.id, 0, ids);

  const refresh = async () => {
    setPulling(true);
    try {
      await res.refetch();
    } finally {
      setPulling(false);
    }
  };

  let empty = null;
  if (res.isPending) empty = <Spinner />;
  else if (res.isError && !res.data)
    empty = (
      <Empty icon="photo" title="Lightstack" body={errorMessage(res.error)}>
        <Button label="Try again" onPress={() => void res.refetch()} />
      </Empty>
    );
  else
    empty = (
      <Empty
        icon="photo"
        title="No posts"
        body={query.trim() || filter ? 'Try another search or filter.' : 'Posts will show up here.'}
      />
    );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="toolbar"
        accessibilityLabel="Filter"
        style={[{ flexGrow: 0, marginBottom: 12 }, medium && { marginLeft: x0, width: outer }]}
        contentContainerStyle={{ gap: 8, paddingLeft: medium ? pad : x0 + pad, paddingRight: pad }}
      >
        {FILTERS.map(([v, l]) => (
          <Chip key={v || 'all'} label={l} on={filter === v} onPress={() => setFilter(v)} />
        ))}
      </ScrollView>
      <FlashList
        ref={list}
        data={blocks}
        keyExtractor={(_, i) => 'b' + i}
        renderItem={({ item, index }) => (
          <View style={{ marginLeft: gridX, marginTop: index ? gap : 0 }}>
            <MosaicBlock posts={item} width={gridW} gap={gap} radius={medium ? 4 : 0} onOpen={open} />
          </View>
        )}
        ListEmptyComponent={empty}
        ListFooterComponent={res.isFetchingNextPage ? <Spinner style={{ paddingVertical: 24 }} /> : null}
        onEndReached={() => {
          if (res.hasNextPage && !res.isFetchingNextPage) void res.fetchNextPage();
        }}
        onEndReachedThreshold={0.6}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
      />
    </View>
  );
}

/* Photographers: the commissions filter, Invite photographers for staff, and member cards */

function columnsFor(inner: number, gap: number) {
  const n = Math.max(1, Math.floor((inner + gap) / (CARD_MIN + gap)));
  return { n, w: (inner - (n - 1) * gap) / n };
}

function rowsOf<T>(items: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

function PeopleTab({ q }: { q: string }) {
  const { uid, canPick } = useMe();
  const { pad, inner, x0 } = useWrap();
  const bottom = useBottomSpace();
  const query = useDebounced(q);
  const [com, setCom] = useState(false);
  const people = usePhotographers(query, com, uid);
  const following = useFollowing(uid);
  const founders = useFounders().data;
  const { toast } = useFeedback();
  const [inviting, setInviting] = useState(false);
  const list = useRef<FlashListRef<Person[]>>(null);
  useScrollToTop(list as never);
  const [pulling, setPulling] = useState(false);

  const GAP = 14;
  const { n, w } = columnsFor(inner, GAP);
  const rows = useMemo(() => rowsOf(people.data ?? [], n), [people.data, n]);
  useAnnounce(people.data ? plural(people.data.length, 'photographer', 'photographers') : '');
  const on = new Set(following.data ?? []);

  const invite = async () => {
    if (inviting) return;
    setInviting(true);
    try {
      const link = await createInvite(uid);
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(link);
        toast('Invite link copied');
      } else {
        await Share.share({ message: 'Join Lightstack, photo sharing for photographers. ' + link });
      }
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setInviting(false);
    }
  };

  const refresh = async () => {
    setPulling(true);
    try {
      await Promise.all([people.refetch(), following.refetch()]);
    } finally {
      setPulling(false);
    }
  };

  const filtering = !!query.trim() || com;
  let empty = null;
  if (people.isPending) empty = <Spinner />;
  else if (people.isError && !people.data)
    empty = (
      <Empty icon="people" title="Lightstack" body={errorMessage(people.error)}>
        <Button label="Try again" onPress={() => void people.refetch()} />
      </Empty>
    );
  else
    empty = (
      <Empty
        icon="people"
        title={filtering ? 'No one matches' : 'No photographers yet'}
        body={filtering ? 'Try a different search.' : 'Photographers will show up here once they join.'}
      />
    );

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.chips, { marginLeft: x0 + pad, width: inner }]}>
        <Chip label="Open to commissions" on={com} onPress={() => setCom(v => !v)} />
        {canPick ? <Button label="Invite photographers" kind="pri" size="sm" busy={inviting} onPress={() => void invite()} /> : null}
      </View>
      {canPick ? (
        <T size={13} tone="ink2" style={{ marginLeft: x0 + pad, width: inner, marginTop: -4, marginBottom: 14 }}>
          Invite photographers so they can post. They join in one step from the link.
        </T>
      ) : null}
      <FlashList
        ref={list}
        data={rows}
        keyExtractor={r => r.map(p => p.id).join(',')}
        renderItem={({ item, index }) => (
          <View style={{ flexDirection: 'row', gap: GAP, marginLeft: x0 + pad, marginTop: index ? GAP : 0 }}>
            {item.map(p => (
              <PersonCard
                key={p.id}
                person={p}
                width={w}
                me={uid}
                founder={!!founders?.has(p.id)}
                following={on.has(p.id)}
              />
            ))}
          </View>
        )}
        ListEmptyComponent={empty}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
      />
    </View>
  );
}

function PersonCard({ person: m, width, me, founder, following }: { person: Person; width: number; me: string; founder: boolean; following: boolean }) {
  const { c } = useTheme();
  const { profile } = useMe();
  const act = usePostActions();
  const open = () => openProfile(m.handle, profile.handle);
  const genres = (m.genres ?? []).join(', ');
  const H = (width * 10) / 16;
  const big = (width - 2) * (2 / 3);
  const small = width - 2 - big;
  const half = (H - 2) / 2;
  return (
    <View style={[styles.mc, { width, borderColor: c.sep, backgroundColor: c.bg }]}>
      <Press label={'View ' + (m.name || 'member')} onPress={open} style={{ width, height: H, backgroundColor: c.fill2 }}>
        {m.strip.length ? (
          m.strip.map((s, i) => (
            <Image
              key={i}
              source={photoUrl(s.thumb)}
              contentFit="cover"
              transition={150}
              accessible={false}
              style={
                i === 0
                  ? { position: 'absolute', left: 0, top: 0, width: big, height: H }
                  : { position: 'absolute', left: big + 2, top: (i - 1) * (half + 2), width: small, height: half }
              }
            />
          ))
        ) : (
          <View style={styles.nost}>
            <T size={14} tone="ink2">
              No posts yet
            </T>
          </View>
        )}
      </Press>
      <View style={styles.mrow}>
        <Press label={m.name || 'Member'} accessibilityRole="link" onPress={open} style={styles.who}>
          <Avatar person={m} size={40} />
          <View style={{ flexShrink: 1 }}>
            <View style={styles.nameRow}>
              <T size={14} weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
                {m.name || 'Member'}
              </T>
              {founder ? <Pill small>Founder</Pill> : null}
            </View>
            <T size={12} tone="ink2" numberOfLines={1} style={{ marginTop: 1 }}>
              {[m.location.slice(0, 60), plural(m.posts, 'post', 'posts')].filter(Boolean).join(' · ')}
            </T>
          </View>
        </Press>
        {m.id !== me ? (
          <Get on={following} onLabel="Following" offLabel="Follow" onPress={() => void act.follow({ id: m.id, name: m.name })} />
        ) : null}
      </View>
      {genres || m.commissions ? (
        <View style={styles.mtags}>
          {m.commissions ? <Tag label="Open to commissions" /> : null}
          {genres ? (
            <T size={13} tone="ink2">
              {genres}
            </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/* Monographs: a lede and the cards */

function MonographsTab({ q }: { q: string }) {
  const { pad, inner, x0 } = useWrap();
  const bottom = useBottomSpace();
  const monos = useMonographs();
  const list = useRef<FlashListRef<Monograph[]>>(null);
  useScrollToTop(list as never);
  const [pulling, setPulling] = useState(false);

  const t = q.trim().toLowerCase();
  const shown = useMemo(
    () => (monos.data ?? []).filter(m => !t || (m.title + ' ' + (m.author?.name ?? '')).toLowerCase().includes(t)),
    [monos.data, t],
  );
  const GAP = 16;
  const { n, w } = columnsFor(inner, GAP);
  const rows = useMemo(() => rowsOf(shown, n), [shown, n]);
  useAnnounce(monos.data && shown.length ? plural(shown.length, 'monograph', 'monographs') : '');

  const refresh = async () => {
    setPulling(true);
    try {
      await monos.refetch();
    } finally {
      setPulling(false);
    }
  };

  let empty = null;
  if (monos.isPending) empty = <Spinner />;
  else if (monos.isError && !monos.data)
    empty = (
      <Empty icon="book" title="Lightstack" body={errorMessage(monos.error)}>
        <Button label="Try again" onPress={() => void monos.refetch()} />
      </Empty>
    );
  else if (t)
    empty = <Empty icon="book" title="No monographs found" body="Try a series title or a photographer’s name." />;
  else
    empty = (
      <Empty
        icon="book"
        title="No monographs yet"
        body="Put 3 or more photos in the same series and they become a monograph, a photo story people can read."
      >
        <Button label="New post" kind="pri" onPress={() => router.push('/compose')} />
      </Empty>
    );

  return (
    <FlashList
      ref={list}
      data={rows}
      keyExtractor={r => r.map(m => m.author_id + '/' + m.series_key).join(',')}
      ListHeaderComponent={
        <T size={15} tone="ink2" style={{ marginLeft: x0 + pad, width: Math.min(inner, 46 * 8.2), marginTop: -4, marginBottom: 18 }}>
          A photographer’s series of three or more photos, presented as a story.
        </T>
      }
      renderItem={({ item, index }) => (
        <View style={{ flexDirection: 'row', gap: GAP, marginLeft: x0 + pad, marginTop: index ? GAP : 0 }}>
          {item.map(m => (
            <MonographCard key={m.author_id + '/' + m.series_key} mono={m} width={w} />
          ))}
        </View>
      )}
      ListEmptyComponent={empty}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottom }}
      refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
    />
  );
}

/** A monograph card (.mcard): the cover at 4:5 with a shade and the title over it. */
export function MonographCard({ mono: m, width }: { mono: Monograph; width: number }) {
  const { c } = useTheme();
  const name = m.author?.name || 'Member';
  const H = (width * 5) / 4;
  return (
    <Press
      label={m.title + ', a monograph by ' + (m.author?.name || 'a member')}
      onPress={() => openMonograph(m.author_id, m.series_key)}
      style={[styles.mcard, { width, height: H, backgroundColor: c.fill2 }, shadow({ y: 10, blur: 28, color: c.shadow2, elevation: 6 })]}
      hoverStyle={{ transform: [{ translateY: -2 }] }}
      pressedStyle={{ transform: [{ scale: 0.98 }] }}
    >
      <View style={styles.mclip}>
        <Image source={photoUrl(m.cover)} contentFit="cover" transition={200} accessible={false} style={StyleSheet.absoluteFill} />
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
          <Defs>
            <LinearGradient id="mshade" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#000" stopOpacity={0.72} />
              <Stop offset="0.42" stopColor="#000" stopOpacity={0.15} />
              <Stop offset="0.62" stopColor="#000" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#mshade)" />
        </Svg>
        <View style={styles.mtxt} pointerEvents="none">
          <T size={12} weight="700" style={{ color: '#fff', opacity: 0.8, letterSpacing: track(12, 0.02), textTransform: 'uppercase' }}>
            Monograph
          </T>
          <T size={26} weight="800" lh={1.1} style={{ color: '#fff', letterSpacing: track(26, -0.025) }} numberOfLines={3}>
            {m.title}
          </T>
          <T size={14} style={{ color: '#fff', opacity: 0.88 }} numberOfLines={1}>
            {name + ' · ' + plural(m.photo_count, 'photo', 'photos')}
          </T>
        </View>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 12, borderRadius: 10, marginTop: 4, marginBottom: 10 },
  input: { flex: 1, height: 40, padding: 0, fontSize: 16, borderWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 12 },
  mc: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  nost: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  mrow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mtags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 12, marginTop: -4 },
  mcard: { borderRadius: 16 },
  mclip: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  mtxt: { position: 'absolute', left: 18, right: 18, bottom: 18, gap: 3 },
});
