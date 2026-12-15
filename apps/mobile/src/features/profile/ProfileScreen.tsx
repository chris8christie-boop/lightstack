/**
 * Profile, laid out like Instagram (the prototype's renderProfile): avatar, name with the Founder
 * pill, posts, followers and following, the bio, location, what they shoot and website, the
 * commissions tag with a copyable email, Edit profile and Share profile (own) or Follow, the
 * monographs as highlights, then the grid and, on your own profile, Saved.
 */
import { plural } from '@lightstack/core';
import type { Profile } from '@lightstack/db';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router, useScrollToTop } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Platform, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';

import { usePostActions } from '@/api/actions';
import { useMonographs } from '@/api/monographs';
import { useCounts, useFollowing, useFounders, useMemberPosts, useProfile, useSaved } from '@/api/people';
import type { Tile } from '@/api/posts';
import { Avatar } from '@/components/Avatar';
import { Screen, TopBar, useBottomSpace } from '@/components/chrome';
import { useFeedback } from '@/components/feedback';
import { Icon, MultiIcon, Seal } from '@/components/icons';
import { Banner, Button, Empty, Get, IconButton, Pill, Press, Spinner, T, Tag } from '@/components/ui';
import { env } from '@/lib/env';
import { errorMessage } from '@/lib/errors';
import { goBack, openMonograph, openPost } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { photoUrl } from '@/lib/supabase';
import { shadow } from '@/theme/shadow';
import { useLayout, useTheme } from '@/theme/theme';
import { size, track } from '@/theme/tokens';

import { useSheets } from '../sheets/context';

import { contactInfo, shortWeb } from './ContactSheet';

type PTab = 'work' | 'saved';
const WRAP = 975;

export function profileLink(handle: string): string {
  if (env.siteUrl) return `${env.siteUrl}/@${handle}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/u/${handle}`;
  return Linking.createURL(`/u/${handle}`);
}


export function ProfileScreen({ handle, showBack }: { handle: string; showBack?: boolean }) {
  const { c } = useTheme();
  const { width, wide, medium } = useLayout();
  const me = useMe();
  const mineByHandle = handle === me.profile.handle;
  const fetched = useProfile(mineByHandle ? undefined : handle);
  const person: Profile | null | undefined = mineByHandle ? me.profile : fetched.data;
  const mine = !!person && person.id === me.uid;
  const [tab, setTab] = useState<PTab>('work');
  const showSaved = mine && tab === 'saved';

  const counts = useCounts(person?.id);
  const posts = useMemberPosts(person?.id, mine);
  const saved = useSaved(me.uid, showSaved);
  const monos = useMonographs(person?.id ?? null);
  const following = useFollowing(me.uid);
  const founders = useFounders().data;
  const bottom = useBottomSpace();
  const list = useRef<FlashListRef<Tile[]>>(null);
  useScrollToTop(list as never);
  const [pulling, setPulling] = useState(false);

  // the page frame (.wrap) and the grid, which runs edge to edge on phones
  const avail = wide ? width - size.sideBar : width;
  const pad = wide ? 32 : 16;
  const outer = Math.min(WRAP, avail);
  const x0 = (avail - outer) / 2;
  const inner = outer - 2 * pad;
  const gridW = medium ? inner : outer;
  const gridX = medium ? x0 + pad : x0;
  const gap = medium ? 4 : 2;
  const tileW = (gridW - 2 * gap) / 3;

  const source = showSaved ? saved : posts;
  const tiles = useMemo(() => {
    const seen = new Set<string>();
    return (source.data?.pages ?? []).flatMap(p => p.tiles).filter(t => !seen.has(t.id) && !!seen.add(t.id));
  }, [source.data]);
  const rows = useMemo(() => {
    const out: Tile[][] = [];
    for (let i = 0; i < tiles.length; i += 3) out.push(tiles.slice(i, i + 3));
    return out;
  }, [tiles]);
  const ids = useMemo(() => tiles.map(t => t.id), [tiles]);

  const top = showBack ? (
    <BackBar />
  ) : mine ? (
    <TopBar left={<IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />} />
  ) : undefined;

  if (!person) {
    const failed = fetched.isError;
    return (
      <Screen top={top}>
        {fetched.isPending && !mineByHandle ? (
          <Spinner style={{ flex: 1 }} />
        ) : failed ? (
          <Empty icon="people" title="Lightstack" body={errorMessage(fetched.error)}>
            <Button label="Try again" onPress={() => void fetched.refetch()} />
          </Empty>
        ) : (
          <Empty icon="people" title="Photographer not found" />
        )}
      </Screen>
    );
  }

  const refresh = async () => {
    setPulling(true);
    try {
      await Promise.all([counts.refetch(), source.refetch(), monos.refetch(), mineByHandle ? me.refresh() : fetched.refetch()]);
    } finally {
      setPulling(false);
    }
  };

  let empty = null;
  if (source.isPending) empty = <Spinner />;
  else if (source.isError && !source.data)
    empty = (
      <Empty icon="photo" title="Lightstack" body={errorMessage(source.error)}>
        <Button label="Try again" onPress={() => void source.refetch()} />
      </Empty>
    );
  else if (showSaved) empty = <Empty icon="save" title="Save" body="Save posts you want to see again. Only you can see what you save." />;
  else if (mine)
    empty = (
      <Empty icon="cam" title="Share photos" body="Share your first post and it will show up here.">
        <Button label="Share your first post" kind="pri" onPress={() => router.push('/compose')} />
      </Empty>
    );
  else empty = <Empty icon="cam" title="No posts yet" body="No posts yet." />;

  const header = (
    <View style={{ width: outer, marginLeft: x0, paddingHorizontal: pad, paddingTop: wide ? 28 : 8 }}>
      <Header
        person={person}
        mine={mine}
        founder={!!founders?.has(person.id)}
        following={(following.data ?? []).includes(person.id)}
        postsCount={counts.data?.posts}
        followers={counts.data?.followers}
        followingCount={counts.data?.following}
      />
      {monos.data?.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Monographs"
          style={{ marginHorizontal: medium ? 0 : -pad }}
          contentContainerStyle={{ gap: 16, paddingTop: 16, paddingBottom: 4, paddingHorizontal: medium ? 0 : pad }}
        >
          {monos.data.map(m => (
            <Press
              key={m.series_key}
              label={m.title + ', a monograph'}
              onPress={() => openMonograph(m.author_id, m.series_key)}
              style={styles.hlc}
            >
              <View style={[styles.ring, { borderColor: c.sep }]}>
                <Image source={photoUrl(m.cover)} contentFit="cover" style={styles.ringImg} accessible={false} />
              </View>
              <T size={12} numberOfLines={1} style={{ maxWidth: 70 }}>
                {m.title}
              </T>
            </Press>
          ))}
        </ScrollView>
      ) : null}
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Show"
        style={[styles.ptabs, { borderTopColor: c.sep, marginHorizontal: medium ? 0 : -pad }]}
      >
        <PTabButton icon="grid" label="Posts" on={!showSaved} onPress={() => setTab('work')} />
        {mine ? <PTabButton icon="save" label="Saved" on={showSaved} onPress={() => setTab('saved')} /> : null}
      </View>
    </View>
  );

  return (
    <Screen top={top}>
      <FlashList
        ref={list}
        data={rows}
        keyExtractor={r => r.map(t => t.id).join(',')}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <View style={{ flexDirection: 'row', gap, marginLeft: gridX, marginTop: index ? gap : 0 }}>
            {item.map(t => (
              <GridTile key={t.id} tile={t} width={tileW} radius={0} name={person.name} onOpen={() => openPost(t.id, 0, ids)} />
            ))}
          </View>
        )}
        ListEmptyComponent={empty}
        ListFooterComponent={source.isFetchingNextPage ? <Spinner style={{ paddingVertical: 24 }} /> : null}
        onEndReached={() => {
          if (source.hasNextPage && !source.isFetchingNextPage) void source.fetchNextPage();
        }}
        onEndReachedThreshold={0.6}
        contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} />}
      />
    </Screen>
  );
}

function BackBar() {
  const { wide } = useLayout();
  if (wide) {
    return (
      <View style={{ paddingHorizontal: 24, paddingTop: 16 }}>
        <BackButton />
      </View>
    );
  }
  return <TopBar left={<BackButton />} />;
}

function BackButton() {
  return (
    <Press label="Back" onPress={goBack} style={styles.back} hitSlop={6}>
      <Icon name="left" size={24} />
      <T size={16} weight="600">
        Back
      </T>
    </Press>
  );
}

function Header({
  person: m,
  mine,
  founder,
  following,
  postsCount,
  followers,
  followingCount,
}: {
  person: Profile;
  mine: boolean;
  founder: boolean;
  following: boolean;
  postsCount: number | undefined;
  followers: number | undefined;
  followingCount: number | undefined;
}) {
  const { c } = useTheme();
  const { medium, wide } = useLayout();
  const sheets = useSheets();
  const act = usePostActions();
  const { toast } = useFeedback();
  const sub = [m.location.slice(0, 60), (m.genres ?? []).join(', ')].filter(Boolean).join(' · ');
  const person = { name: m.name, website: m.website, commissions: m.commissions, contact_email: m.contact_email };
  const { web, mail } = contactInfo(person);
  const nudge = mine && !m.location && !(m.genres ?? []).length && !m.bio;
  const avSize = medium ? 150 : 86;

  const share = async () => {
    const link = profileLink(m.handle);
    try {
      if (Platform.OS === 'web') {
        const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }) : null;
        if (nav?.share) await nav.share({ title: m.name, url: link });
        else {
          await Clipboard.setStringAsync(link);
          toast('Link copied');
        }
      } else await Share.share({ message: link });
    } catch {
      /* closing the share sheet is not an error */
    }
  };

  const stat = (n: number | undefined, one: string, many: string) => (
    <View style={medium ? styles.statWide : styles.stat} accessible accessibilityLabel={n == null ? many : plural(n, one, many)}>
      <T size={16} weight="700">
        {n == null ? ' ' : String(n)}
      </T>
      <T size={medium ? 16 : 13}>{n === 1 ? one : many}</T>
    </View>
  );

  return (
    <View style={{ paddingTop: 4, paddingBottom: 6 }}>
      <View style={[styles.igtop, medium && { gap: 60, paddingHorizontal: 20 }]}>
        <Avatar person={m} size={avSize} ring={c.sep} />
        <View style={{ flex: 1 }}>
          <View style={styles.ign}>
            <T size={medium ? 20 : 17} weight="700" accessibilityRole="header" style={{ letterSpacing: track(17, -0.02), flexShrink: 1 }}>
              {m.name || 'Member'}
            </T>
            {founder ? <Pill>Founder</Pill> : null}
          </View>
          <View style={styles.stats}>
            {stat(postsCount, 'post', 'posts')}
            {stat(followers, 'follower', 'followers')}
            {stat(followingCount, 'following', 'following')}
          </View>
        </View>
      </View>

      {sub || m.bio || web ? (
        <View style={[styles.igbio, medium && { paddingHorizontal: 20 }]}>
          {sub ? (
            <T size={14} tone="ink2" lh={1.4}>
              {sub}
            </T>
          ) : null}
          {m.bio ? (
            <T size={14} lh={1.4}>
              {m.bio.slice(0, 280)}
            </T>
          ) : null}
          {web ? (
            <Press label={shortWeb(web)} accessibilityRole="link" onPress={() => void Linking.openURL(web)} style={{ alignSelf: 'flex-start' }}>
              <T size={14} weight="600" lh={1.4} style={{ color: c.link }}>
                {shortWeb(web)}
              </T>
            </Press>
          ) : null}
        </View>
      ) : null}

      {m.commissions ? (
        <View style={[styles.comm, medium && { paddingHorizontal: 20 }]}>
          <Tag label="Open to commissions" />
        </View>
      ) : null}

      <View style={[styles.igb, medium && { paddingHorizontal: 20, maxWidth: 440 + 40 }]}>
        {mine ? (
          <>
            <Button label="Edit profile" onPress={() => sheets.open({ kind: 'profile' })} style={styles.igbBtn} />
            <Button label="Share profile" onPress={() => void share()} style={styles.igbBtn} />
            {wide ? <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} /> : null}
          </>
        ) : (
          <>
            <Get
              on={following}
              onLabel="Following"
              offLabel="Follow"
              onPress={() => void act.follow({ id: m.id, name: m.name })}
              style={[styles.igbBtn, { height: 34 }]}
            />
            {web || mail ? <Button label="Contact" onPress={() => sheets.open({ kind: 'contact', person })} style={styles.igbBtn} /> : null}
          </>
        )}
      </View>

      {nudge ? (
        <Banner text="Add where you’re based and what you shoot, so clients can find you." style={{ marginTop: 14 }}>
          <Button label="Add details" size="sm" onPress={() => sheets.open({ kind: 'profile' })} />
        </Banner>
      ) : null}
    </View>
  );
}

function PTabButton({ icon, label, on, onPress }: { icon: 'grid' | 'save'; label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press label={label} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={onPress} style={styles.ptab}>
      <Icon name={icon} size={24} color={on ? c.ink : c.ink3} />
      {on ? <View style={[styles.ptabLine, { backgroundColor: c.ink }]} /> : null}
    </Press>
  );
}

function GridTile({ tile, width, radius, name, onOpen }: { tile: Tile; width: number; radius: number; name: string; onOpen: () => void }) {
  const { c } = useTheme();
  const n = tile.photo_count;
  const alt = tile.caption.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Photo by ' + (name || 'a member');
  const status = tile.status === 'held' ? 'Under review' : tile.status === 'screening' ? 'Checking' : '';
  return (
    <Press
      label={alt + (n > 1 ? ', ' + n + ' photos' : '') + (tile.verified ? ', verified with RAW' : '') + (status ? ', ' + status : '')}
      onPress={onOpen}
      style={{ width, height: width, borderRadius: radius, overflow: 'hidden', backgroundColor: c.fill2 }}
      hoverStyle={{ opacity: 0.9 }}
    >
      <Image
        source={photoUrl(tile.thumb)}
        placeholder={tile.blurhash ? { blurhash: tile.blurhash } : undefined}
        contentFit="cover"
        transition={200}
        recyclingKey={tile.id}
        style={StyleSheet.absoluteFill}
        accessible={false}
      />
      {n > 1 ? (
        <View style={styles.multi} pointerEvents="none">
          <MultiIcon size={20} />
        </View>
      ) : null}
      {tile.verified ? (
        <View style={[styles.vmk, shadow({ y: 1, blur: 4, color: 'rgba(0,0,0,0.5)' })]} pointerEvents="none">
          <Seal size={18} />
        </View>
      ) : null}
      {status ? (
        <View style={styles.status} pointerEvents="none">
          <T size={12} weight="600" style={{ color: '#fff' }}>
            {status}
          </T>
        </View>
      ) : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 44, marginLeft: -8 },
  igtop: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  ign: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  stats: { flexDirection: 'row', gap: 24 },
  stat: {},
  statWide: { flexDirection: 'row', gap: 5, alignItems: 'baseline' },
  igbio: { marginTop: 12, gap: 0 },
  comm: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, marginTop: 12 },
  igb: { flexDirection: 'row', gap: 6, marginTop: 14 },
  igbBtn: { flex: 1, height: 34 },
  hlc: { width: 70, alignItems: 'center', gap: 5 },
  ring: { width: 66, height: 66, padding: 3, borderRadius: 33, borderWidth: 1 },
  ringImg: { width: '100%', height: '100%', borderRadius: 30 },
  ptabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, marginTop: 14, marginBottom: 2 },
  ptab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  ptabLine: { position: 'absolute', left: '20%', right: '20%', bottom: 0, height: 1.5 },
  multi: { position: 'absolute', top: 8, right: 8 },
  vmk: { position: 'absolute', left: 7, bottom: 7, width: 18, height: 18, borderRadius: 9 },
  status: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.55)' },
});
