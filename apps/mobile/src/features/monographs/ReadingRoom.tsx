/**
 * The reading room (the prototype's .rr): a monograph shown as a story. The cover, title,
 * photographer and years, the foreword (the photographer writes and edits it), then the plates.
 * Pacing comes from core: similar verticals pair up, other verticals sit inset, and landscapes
 * alternate between full bleed and inset. Tapping a plate opens the post view.
 */
import { pace, plural, type Plate } from '@lightstack/core';
import { FlashList } from '@shopify/flash-list';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { monographsKey, saveNote, useMonographs, useSeriesPosts } from '@/api/monographs';
import { fetchPost, postKey, type FeedPhoto, type FeedPost } from '@/api/posts';
import { useFeedback } from '@/components/feedback';
import { Button, Empty, Field, GlassButton, Press, Spinner, T } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { goBack, openPost, openProfile } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { photoUrl } from '@/lib/supabase';
import { useLayout, useTheme } from '@/theme/theme';
import { track } from '@/theme/tokens';

const FOREWORD_MAX = 1200;

type Item = { post: FeedPost; photo: FeedPhoto; i: number; w: number; h: number };

const clamp = (lo: number, v: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ratio = (w: number, h: number) => clamp(0.25, w / h || 1, 4);
const yearSpan = (a: string, b: string) => {
  const x = new Date(a).getFullYear();
  const y = new Date(b).getFullYear();
  return x === y ? String(x) : `${x} to ${y}`;
};

export function ReadingRoom({ authorId, seriesKey }: { authorId: string; seriesKey: string }) {
  const { c } = useTheme();
  const { width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const { uid, profile } = useMe();
  const qc = useQueryClient();
  const { toast } = useFeedback();

  const monos = useMonographs(authorId);
  const mono = monos.data?.find(m => m.series_key === seriesKey) ?? null;
  const series = useSeriesPosts(authorId, seriesKey, uid);
  const ids = useMemo(() => series.data ?? [], [series.data]);
  const posts = useQueries({
    queries: ids.map(id => ({ queryKey: postKey(id), queryFn: () => fetchPost(id, uid), staleTime: Infinity, refetchOnMount: false })),
    combine: rs => rs.map(r => r.data).filter((p): p is FeedPost => !!p),
  });

  const mine = authorId === uid;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  // gone while open: say so and close, as the prototype does
  const told = useRef(false);
  useEffect(() => {
    if (monos.isSuccess && !mono && !told.current) {
      told.current = true;
      toast('That monograph is no longer on Lightstack.');
      goBack();
    }
  }, [monos.isSuccess, mono, toast]);

  // Esc closes on the web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        goBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const items = useMemo(() => {
    const out: Item[] = [];
    for (const p of posts) p.photos.forEach((f, i) => out.push({ post: p, photo: f, i, w: f.width, h: f.height }));
    return out;
  }, [posts]);
  const plates = useMemo(() => pace(items), [items]);

  if (!mono || (series.isPending && !posts.length)) {
    return (
      <View style={[styles.fill, { backgroundColor: c.bg }]}>
        {monos.isError || series.isError ? (
          <Empty icon="book" title="Lightstack" body={errorMessage(monos.error ?? series.error)}>
            <Button label="Try again" onPress={() => void Promise.all([monos.refetch(), series.refetch()])} />
          </Empty>
        ) : (
          <Spinner style={{ flex: 1 }} />
        )}
        <CloseButton top={insets.top} />
      </View>
    );
  }

  const name = mono.author?.name || '';
  const toProfile = () => openProfile(mono.author?.handle ?? '', profile.handle);
  const list = posts.map(p => p.id);
  const fw = mono.foreword;

  const save = async () => {
    setSaving(true);
    try {
      await saveNote(authorId, seriesKey, mono.title, draft);
      await Promise.all([
        qc.invalidateQueries({ queryKey: monographsKey(authorId) }),
        qc.invalidateQueries({ queryKey: monographsKey() }),
      ]);
      setEditing(false);
      toast('Foreword saved');
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const heroH = Math.max(420, Math.min(height * 0.78, 780));
  const titleSize = clamp(40, width * 0.08, 76);
  const cover = posts[0]?.photos[0];
  const seqGap = clamp(40, height * 0.08, 100);

  const header = (
    <View>
      <View style={{ height: heroH, backgroundColor: '#000', overflow: 'hidden' }}>
        {cover ? (
          <Image
            source={photoUrl(cover.display_path)}
            placeholder={cover.blurhash ? { blurhash: cover.blurhash } : undefined}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
            accessible={false}
          />
        ) : null}
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
          <Defs>
            <LinearGradient id="rshade" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#000" stopOpacity={0.78} />
              <Stop offset="0.45" stopColor="#000" stopOpacity={0.2} />
              <Stop offset="0.7" stopColor="#000" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#rshade)" />
        </Svg>
        <View style={styles.rht}>
          <T size={12} weight="700" style={{ color: '#fff', opacity: 0.8, letterSpacing: track(12, 0.02), textTransform: 'uppercase' }}>
            {'Monograph · ' + plural(mono.photo_count, 'photo', 'photos') + ' · ' + yearSpan(mono.first_at, mono.last_at)}
          </T>
          <T
            accessibilityRole="header"
            size={titleSize}
            weight="800"
            lh={1.02}
            style={{ color: '#fff', letterSpacing: track(titleSize, -0.035), marginTop: 8, marginBottom: 10 }}
          >
            {mono.title}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T size={17} style={{ color: '#fff', opacity: 0.92 }}>
              {'By '}
            </T>
            <Press label={name || 'a member'} accessibilityRole="link" onPress={toProfile} hitSlop={10}>
              <T size={17} weight="700" style={{ color: '#fff', opacity: 0.92 }}>
                {name || 'a member'}
              </T>
            </Press>
          </View>
        </View>
      </View>
      {editing || fw || mine ? (
        <View style={styles.intro}>
          {editing ? (
            <View>
              <Field
                label="Foreword"
                value={draft}
                onChangeText={setDraft}
                multiline
                maxLength={FOREWORD_MAX}
                placeholder="What the series is about, and where and how you made it"
                autoFocus
                style={{ fontSize: 17, lineHeight: 25, minHeight: 180, textAlignVertical: 'top' }}
              />
              <View style={styles.frow}>
                <Button label="Save" kind="pri" busy={saving} onPress={() => void save()} />
                <Button label="Cancel" onPress={() => setEditing(false)} disabled={saving} />
              </View>
            </View>
          ) : fw ? (
            <View>
              <T size={19} lh={1.55}>
                {fw}
              </T>
              {mine ? (
                <Press
                  label="Edit foreword"
                  onPress={() => {
                    setDraft(fw);
                    setEditing(true);
                  }}
                  style={{ marginTop: 16, alignSelf: 'flex-start' }}
                  hitSlop={10}
                >
                  <T size={15} style={{ color: c.link }}>
                    Edit foreword
                  </T>
                </Press>
              ) : null}
            </View>
          ) : (
            <View style={{ marginTop: 16, alignItems: 'flex-start' }}>
              <Button
                label="Write a foreword"
                icon="edit"
                onPress={() => {
                  setDraft('');
                  setEditing(true);
                }}
              />
            </View>
          )}
        </View>
      ) : null}
      <View style={{ height: clamp(44, height * 0.08, 90) }} />
    </View>
  );

  const footer = (
    <View style={[styles.rend, { paddingTop: clamp(44, height * 0.08, 90) }]}>
      <T size={13} tone="ink2">
        End of the monograph
      </T>
      <T size={26} weight="700" align="center" style={{ letterSpacing: track(26, -0.025) }}>
        {mono.title}
      </T>
      <Button label={'More from ' + (name || 'this photographer')} onPress={toProfile} />
    </View>
  );

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <FlashList
        data={plates}
        keyExtractor={pl => pl.a.photo.id}
        getItemType={pl => pl.kind}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        renderItem={({ item, index }) => (
          <View style={{ paddingTop: index ? seqGap : 0 }}>
            <PlateView plate={item} width={width} height={height} list={list} />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: insets.bottom }}
      />
      <CloseButton top={insets.top} />
    </View>
  );
}

function CloseButton({ top }: { top: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.close, { top: top + 12 }]}>
      <GlassButton icon="close" label="Close" onPress={goBack} style={{ backgroundColor: c.closeGlass }} />
    </View>
  );
}

function PlateView({ plate, width, height, list }: { plate: Plate<Item>; width: number; height: number; list: string[] }) {
  if (plate.kind === 'dip') {
    const total = Math.min(width - 32, 1180);
    const gap = clamp(8, width * 0.02, 24);
    const col = (total - gap) / 2;
    return (
      <View style={{ width: total, alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-end', gap }}>
        <View style={{ width: col }}>
          <Photo item={plate.a} width={col} radius={12} list={list} />
          <Caption item={plate.a} />
        </View>
        <View style={{ width: col }}>
          <Photo item={plate.b} width={col} radius={12} list={list} />
          <Caption item={plate.b} />
        </View>
      </View>
    );
  }
  const it = plate.a;
  const ar = ratio(it.w, it.h);
  const w =
    plate.kind === 'bleed'
      ? width
      : plate.kind === 'matw'
        ? Math.min(width - 40, 1100)
        : Math.min(width - 40, Math.min(height * 0.84, 1000) * ar);
  return (
    <View style={{ alignItems: 'center' }}>
      <Photo item={it} width={w} radius={plate.kind === 'bleed' ? 0 : 14} list={list} />
      <Caption item={it} />
    </View>
  );
}

function Photo({ item, width, radius, list }: { item: Item; width: number; radius: number; list: string[] }) {
  const { c } = useTheme();
  const f = item.photo;
  return (
    <Press
      label="Open photo"
      onPress={() => openPost(item.post.id, item.i, list)}
      style={{ width, height: width / ratio(item.w, item.h), borderRadius: radius, overflow: 'hidden', backgroundColor: c.fill2 }}
    >
      <Image
        source={photoUrl(f.display_path)}
        placeholder={f.blurhash ? { blurhash: f.blurhash } : undefined}
        contentFit="cover"
        transition={200}
        recyclingKey={f.id}
        style={StyleSheet.absoluteFill}
        accessible={false}
      />
    </Press>
  );
}

/** The caption shows once, under a post's last photo. */
function Caption({ item }: { item: Item }) {
  const cap = item.post.caption.trim();
  if (!cap || item.i !== item.post.photos.length - 1) return null;
  return (
    <T size={13} tone="ink2" align="center" style={{ marginTop: 10, paddingHorizontal: 20 }}>
      {cap.slice(0, 140)}
    </T>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  close: { position: 'absolute', left: 12, zIndex: 5 },
  rht: { position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 1000, alignSelf: 'center', width: '100%', paddingHorizontal: 24, paddingBottom: 36 },
  intro: { maxWidth: 660, width: '100%', alignSelf: 'center', paddingTop: 40, paddingHorizontal: 24 },
  frow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 12 },
  rend: { alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingBottom: 120 },
});
