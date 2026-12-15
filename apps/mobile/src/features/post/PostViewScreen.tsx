/**
 * The post view (the prototype's .det): the photo full screen, swipe between photos and then posts,
 * the loupe with the 3200 px image, and the details below on phones or in a side panel on wide screens.
 * On the web: arrows move between photos, J and K between posts, L opens the loupe, Esc closes.
 */
import { agoLong, CAPTURE_TYPES, fullDate, plural } from '@lightstack/core';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PixelRatio, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { usePostActions } from '@/api/actions';
import { COMMENT_MAX, useCommentActions, useComments } from '@/api/comments';
import { useMonographOf } from '@/api/monographs';
import { useFollowing, useFounders } from '@/api/people';
import { usePost, useSaveCount, type FeedPhoto, type FeedPost } from '@/api/posts';
import { Avatar } from '@/components/Avatar';
import { useFeedback } from '@/components/feedback';
import { Icon, Seal, SVG_HIDDEN, type IconName } from '@/components/icons';
import { Button, Empty, Get, GlassButton, MAX_FONT_SCALE, Pill, Press, Spinner, T } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { getPostList, goBack, openMonograph, openProfile, searchTag } from '@/lib/nav';
import { useMe } from '@/lib/session';
import { largeUrl, photoUrl } from '@/lib/supabase';
import { shadow } from '@/theme/shadow';
import { useLayout, useTheme } from '@/theme/theme';
import { fontFamily, WIDE } from '@/theme/tokens';

import { CommentItem } from '../comments/CommentsSheet';
import { CaptionText } from '../feed/CaptionText';
import { altText } from '../feed/Carousel';
import { useSheets } from '../sheets/context';
import { SheetHost } from '../sheets/SheetHost';

import { CameraCard, isRawVerified, hasCredentials } from './CameraCard';

const PANEL = 400;

export function PostViewScreen(props: { id: string; startPhoto: number }) {
  return (
    <SheetHost>
      <PostView {...props} />
    </SheetHost>
  );
}

function PostView({ id: firstId, startPhoto }: { id: string; startPhoto: number }) {
  const { c } = useTheme();
  const { width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const { uid } = useMe();
  const { toast } = useFeedback();
  const sheets = useSheets();
  const list = useMemo(() => {
    const l = getPostList();
    return l.includes(firstId) ? l : [firstId];
  }, [firstId]);
  const [id, setId] = useState(firstId);
  const [photo, setPhoto] = useState(startPhoto);
  const [loupe, setLoupe] = useState<{ fx: number; fy: number } | null>(null);
  const post = usePost(id, uid);
  const wide = width >= WIDE;
  const scroller = useRef<ScrollViewInstance>(null);

  const p = post.data;
  const n = p?.photos.length ?? 0;
  const i = Math.max(0, Math.min(n - 1, photo));
  const at = list.indexOf(id);

  const goPost = (dir: number) => {
    const next = list[at + dir];
    if (!next) return;
    setId(next);
    setPhoto(0);
    setLoupe(null);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const stepPhoto = (dir: number) => {
    if (n < 2) return goPost(dir);
    const j = i + dir;
    if (j < 0 || j >= n) return goPost(dir);
    setPhoto(j);
    setLoupe(null);
  };

  // gone while open: deleted, removed or blocked
  useEffect(() => {
    if (post.isSuccess && !post.data && list.length > 1) {
      toast('That post is no longer on Lightstack.');
      goBack();
    }
  }, [post.isSuccess, post.data, list.length, toast]);

  // keyboard on the web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (sheets.current) return;
      const k = e.key;
      if (k === 'Escape') {
        if (loupe) setLoupe(null);
        else goBack();
      } else if (k === 'ArrowRight') stepPhoto(1);
      else if (k === 'ArrowLeft') stepPhoto(-1);
      else if (k === 'j' || k === 'J') goPost(1);
      else if (k === 'k' || k === 'K') goPost(-1);
      else if (k === 'l' || k === 'L') setLoupe(l => (l ? null : { fx: 0.5, fy: 0.5 }));
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const bar = (
    <View style={[styles.dbar, { paddingTop: 10 + insets.top, width }]} pointerEvents="box-none">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none" {...SVG_HIDDEN}>
        <Defs>
          <LinearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.bg} stopOpacity={1} />
            <Stop offset="0.62" stopColor={c.bg} stopOpacity={1} />
            <Stop offset="1" stopColor={c.bg} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#bar)" />
      </Svg>
      <GlassButton icon="close" label="Close" onPress={goBack} />
      <View style={{ flex: 1 }} />
      {p ? (
        <>
          <GlassButton
            icon="zoom"
            label="Loupe, view at full size"
            pressed={!!loupe}
            onPress={() => setLoupe(l => (l ? null : { fx: 0.5, fy: 0.5 }))}
          />
          <GlassButton
            icon="more"
            label="More options"
            onPress={() => sheets.open({ kind: 'menu', postId: p.id, photo: i, inView: true, onLeave: goBack })}
          />
        </>
      ) : null}
      {list.length > 1 ? (
        <View style={[styles.gcap, { backgroundColor: c.glass, borderColor: c.glassline }]}>
          <Press label="Previous post" onPress={() => goPost(-1)} disabled={at <= 0} style={[styles.gcapBtn, at <= 0 && { opacity: 0.35 }]}>
            <Icon name="left" size={20} />
          </Press>
          <Press
            label="Next post"
            onPress={() => goPost(1)}
            disabled={at < 0 || at >= list.length - 1}
            style={[styles.gcapBtn, (at < 0 || at >= list.length - 1) && { opacity: 0.35 }]}
          >
            <Icon name="chevR" size={20} />
          </Press>
        </View>
      ) : null}
    </View>
  );

  if (post.isPending) {
    return (
      <View style={[styles.det, { backgroundColor: c.bg }]}>
        <Spinner />
        {bar}
      </View>
    );
  }
  if (!p) {
    return (
      <View style={[styles.det, { backgroundColor: c.bg, paddingTop: 80 }]}>
        <Empty icon="photo" title="This post is no longer available" body={post.isError ? errorMessage(post.error) : undefined}>
          <Button label="Go to the feed" onPress={() => router.replace('/')} />
        </Empty>
        {bar}
      </View>
    );
  }

  const f = p.photos[i]!;
  const stageW = wide ? width - PANEL : width;
  const stage = loupe ? (
    <Loupe photo={f} fx={loupe.fx} fy={loupe.fy} width={stageW} height={wide ? height : height * 0.8} onClose={() => setLoupe(null)} />
  ) : (
    <Stage
      post={p}
      photo={f}
      index={i}
      maxW={wide ? stageW - 64 : width}
      maxH={wide ? height - 130 : height * 0.72}
      top={wide ? 72 : 64 + insets.top}
      onStep={stepPhoto}
      onLoupe={(fx, fy) => setLoupe({ fx, fy })}
    />
  );

  if (wide) {
    return (
      <View style={[styles.det, styles.row, { backgroundColor: c.bg }]}>
        <View style={{ width: stageW, height }}>{stage}</View>
        <ScrollView
          ref={scroller}
          style={[styles.panel, { borderLeftColor: c.sep }]}
          contentContainerStyle={{ paddingTop: 74, paddingHorizontal: 20, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          <Info post={p} photo={f} index={i} />
          {Platform.OS === 'web' ? (
            <T size={12} tone="ink3" style={{ marginTop: 28 }}>
              Arrow keys move between photos · J and K move between posts · L opens the loupe · Esc closes
            </T>
          ) : null}
        </ScrollView>
        {bar}
      </View>
    );
  }

  return (
    <View style={[styles.det, { backgroundColor: c.bg }]}>
      <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 64 + insets.bottom }}>
        {stage}
        <View style={styles.dinfo}>
          <Info post={p} photo={f} index={i} />
        </View>
      </ScrollView>
      {bar}
    </View>
  );
}

/** One photo, fitted to the space, with arrows on the web and swipes on phones. */
function Stage({
  post,
  photo,
  index,
  maxW,
  maxH,
  top,
  onStep,
  onLoupe,
}: {
  post: FeedPost;
  photo: FeedPhoto;
  index: number;
  maxW: number;
  maxH: number;
  top: number;
  onStep: (dir: number) => void;
  onLoupe: (fx: number, fy: number) => void;
}) {
  const { c } = useTheme();
  const { width: W } = useLayout();
  const n = post.photos.length;
  const pad = post.white_border ? Math.min(22, Math.max(10, W * 0.024)) : 0;
  const ar = photo.width / photo.height;
  const w = Math.max(40, Math.min(maxW - 2 * pad, (maxH - 2 * pad) * ar));
  const h = w / ar;

  const swipe = usePanGesture({
    enabled: Platform.OS !== 'web',
    activeOffsetX: [-18, 18],
    failOffsetY: [-14, 14],
    runOnJS: true,
    onDeactivate: e => {
      if (e.translationX < -60 || e.velocityX < -700) onStep(1);
      else if (e.translationX > 60 || e.velocityX > 700) onStep(-1);
    },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    runOnJS: true,
    enabled: Platform.OS !== 'web',
    onActivate: e => onLoupe(Math.min(1, Math.max(0, (e.x - pad) / w)), Math.min(1, Math.max(0, (e.y - pad) / h))),
  });
  const pinch = usePinchGesture({
    enabled: Platform.OS !== 'web',
    runOnJS: true,
    onDeactivate: e => {
      if (e.scale > 1.15) onLoupe(Math.min(1, Math.max(0, (e.focalX - pad) / w)), Math.min(1, Math.max(0, (e.focalY - pad) / h)));
    },
  });
  const gestures = useSimultaneousGestures(swipe, twice, pinch);

  // the web: a double click opens the loupe where it was clicked
  const last = useRef(0);
  const webClick = (e: { nativeEvent: { offsetX?: number; offsetY?: number; locationX?: number; locationY?: number } }) => {
    const now = Date.now();
    if (now - last.current < 350) {
      last.current = 0;
      const x = e.nativeEvent.locationX ?? e.nativeEvent.offsetX ?? w / 2;
      const y = e.nativeEvent.locationY ?? e.nativeEvent.offsetY ?? h / 2;
      onLoupe(Math.min(1, Math.max(0, x / w)), Math.min(1, Math.max(0, y / h)));
    } else last.current = now;
  };

  const img = (
    <View
      collapsable={false}
      style={[
        { width: w + 2 * pad, height: h + 2 * pad, padding: pad },
        post.white_border
          ? [styles.mat, shadow({ y: 8, blur: 26, color: c.shadow, ring: 'rgba(0,0,0,0.08)', elevation: 4 })]
          : { backgroundColor: c.fill2 },
      ]}
    >
      <Image
        source={{ uri: photoUrl(photo.display_path) }}
        placeholder={photo.blurhash ? { blurhash: photo.blurhash } : undefined}
        contentFit="contain"
        transition={150}
        recyclingKey={photo.id}
        accessible
        accessibilityRole="image"
        accessibilityLabel={n > 1 ? 'Photo ' + (index + 1) + ' of ' + n : altText(post)}
        style={{ width: w, height: h }}
      />
    </View>
  );

  return (
    <View style={[styles.dimg, { paddingTop: top }]}>
      {Platform.OS === 'web' ? (
        <Press label="Double click to open the loupe" accessible={false} focusable={false} onPress={webClick as never} style={{ cursor: 'zoom-in' } as object}>
          {img}
        </Press>
      ) : (
        <GestureDetector gesture={gestures}>{img}</GestureDetector>
      )}
      {n > 1 && Platform.OS === 'web' ? (
        <>
          {index > 0 ? (
            <Press label="Previous photo" onPress={() => onStep(-1)} hitSlop={5} style={[styles.fnav, { left: 12, top: top + (h + 2 * pad) / 2 - 17 }]}>
              <Icon name="left" size={18} color="#000000" />
            </Press>
          ) : null}
          {index < n - 1 ? (
            <Press label="Next photo" onPress={() => onStep(1)} hitSlop={5} style={[styles.fnav, { right: 12, top: top + (h + 2 * pad) / 2 - 17 }]}>
              <Icon name="chevR" size={18} color="#000000" />
            </Press>
          ) : null}
        </>
      ) : null}
      {n > 1 ? (
        <View style={styles.vdots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {post.photos.map((x, k) => (
            <View key={x.id} style={[styles.vdot, { backgroundColor: k === index ? c.tint : c.ink3 }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The loupe: the 3200 px image at full size through a signed link, panned with a finger or the mouse. */
function Loupe({
  photo,
  fx,
  fy,
  width,
  height,
  onClose,
}: {
  photo: FeedPhoto;
  fx: number;
  fy: number;
  width: number;
  height: number;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const url = useQuery({
    queryKey: ['large', photo.large_path],
    staleTime: 50 * 60_000,
    queryFn: () => largeUrl(photo.large_path),
  });
  // full size: one image pixel to one screen pixel on phones, and to one CSS pixel on the web, as the prototype
  const px = photo.large_width || photo.width;
  const W = Math.round(Platform.OS === 'web' ? px : px / PixelRatio.get());
  const H = Math.round(W * (photo.height / photo.width));
  const outer = useRef<ScrollViewInstance>(null);
  const inner = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      inner.current?.scrollTo({ x: Math.max(0, W * fx - width / 2), animated: false });
      outer.current?.scrollTo({ y: Math.max(0, H * fy - height / 2), animated: false });
    }, 30);
    return () => clearTimeout(t);
  }, [W, H, fx, fy, width, height]);
  const twice = useTapGesture({ numberOfTaps: 2, runOnJS: true, enabled: Platform.OS !== 'web', onActivate: () => onClose() });

  const pic = (
    <Image
      source={url.data ? { uri: url.data } : { uri: photoUrl(photo.display_path) }}
      placeholder={{ uri: photoUrl(photo.display_path) }}
      contentFit="cover"
      accessible
      accessibilityLabel="Loupe at full size"
      style={{ width: W, height: H, backgroundColor: c.fill2 }}
    />
  );
  return (
    <View style={{ width, height, backgroundColor: c.bg }}>
      <ScrollView ref={outer} style={{ flex: 1 }} contentContainerStyle={{ minHeight: height }} bounces={false}>
        <ScrollView ref={inner} horizontal bounces={false} showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: width }}>
          {Platform.OS === 'web' ? pic : <GestureDetector gesture={twice}>{pic}</GestureDetector>}
        </ScrollView>
      </ScrollView>
      {url.isPending ? <Spinner style={[StyleSheet.absoluteFill, { paddingVertical: 0 }]} label="Loading the full size photo" /> : null}
    </View>
  );
}

/** Header, caption, likes, verification, camera, checks, details and comments. */
function Info({ post: p, photo: f, index: i }: { post: FeedPost; photo: FeedPhoto; index: number }) {
  const { c } = useTheme();
  const { uid, profile } = useMe();
  const act = usePostActions();
  const following = useFollowing(uid).data ?? [];
  const mono = useMonographOf(p);
  const mine = p.author_id === uid;
  const k = useSaveCount(p.id, mine).data ?? 0;
  const n = p.photos.length;
  const toProfile = () => openProfile(p.author.handle, profile.handle);
  const on = following.includes(p.author_id);
  const founders = useFounders().data;

  const checks: { kind: 'ok' | 'no' | 'ai'; text: string }[] = [];
  if (isRawVerified(f)) checks.push({ kind: 'ok', text: 'Matched to its RAW file, ' + (f.raw_score ?? 0).toFixed(2) });
  if (hasCredentials(f)) checks.push({ kind: 'ok', text: 'Content Credentials in the file' });
  checks.push(f.camera?.cam ? { kind: 'ok', text: 'Camera data in the file' } : { kind: 'no', text: 'No camera data in the file' });
  const cap = CAPTURE_TYPES[p.capture_type];
  if (cap) checks.push({ kind: 'ok', text: 'Capture type: ' + cap });
  checks.push(
    p.ai_label === 'file'
      ? { kind: 'ai', text: 'AI edit markers in the files' + (p.ai_reason ? ' (' + p.ai_reason + ')' : '') }
      : p.ai_label === 'self'
        ? { kind: 'ai', text: 'AI edited, declared by the photographer' }
        : { kind: 'ok', text: 'No AI markers, and none declared' },
  );

  const rows: { k: string; v: ReactNode }[] = [];
  if (p.genre) rows.push({ k: 'Genre', v: p.genre });
  if (p.series)
    rows.push({
      k: 'Series',
      v: (
        <Press
          label={p.series}
          accessibilityRole="link"
          onPress={() => (mono ? openMonograph(mono.author_id, mono.series_key) : toProfile())}
          hitSlop={10}
        >
          <T size={14} tone="link">
            {p.series}
          </T>
        </Press>
      ),
    });
  if (p.location) rows.push({ k: 'Location', v: p.location });
  if (n > 1) rows.push({ k: 'Photos', v: String(n) });
  if (p.white_border) rows.push({ k: 'Border', v: 'White' });
  rows.push({ k: 'Posted', v: fullDate(Date.parse(p.created_at)) });

  return (
    <View>
      <View style={styles.dhby}>
        <Press label={p.author.name || 'Member'} accessibilityRole="link" onPress={toProfile} style={styles.who}>
          <Avatar person={p.author} size={36} />
          <View style={{ flexShrink: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T size={14} weight="600" numberOfLines={1} style={{ flexShrink: 1 }}>
                {p.author.name || 'Member'}
              </T>
              {founders?.has(p.author_id) ? <Pill small>Founder</Pill> : null}
            </View>
            {p.location ? (
              <T size={12} tone="ink2" numberOfLines={1}>
                {p.location}
              </T>
            ) : null}
          </View>
        </Press>
        {!mine ? (
          <Get on={on} onLabel="Following" offLabel="Follow" onPress={() => void act.follow({ id: p.author_id, name: p.author.name })} />
        ) : null}
      </View>
      {p.caption ? (
        <CaptionText
          text={p.caption}
          size={15}
          lh={22}
          onTag={searchTag}
          lead={
            <>
              <T size={15} lh={22} weight="600">
                {p.author.name || 'Member'}
              </T>
              {' '}
            </>
          }
        />
      ) : null}
      <View style={styles.dacts}>
        <Press
          label={p.liked ? 'Unlike' : 'Like'}
          accessibilityState={{ selected: p.liked }}
          onPress={() => act.like(p.id)}
          style={styles.ic}
        >
          <Icon name={p.liked ? 'heartFill' : 'heart'} size={26} color={p.liked ? c.heart : c.ink} />
          {p.like_count ? (
            <T size={14} weight="600">
              {String(p.like_count)}
            </T>
          ) : null}
        </Press>
        <Press label={p.saved ? 'Remove from saved' : 'Save'} accessibilityState={{ selected: p.saved }} onPress={() => act.save(p.id)} style={styles.ic}>
          <Icon name={p.saved ? 'saveFill' : 'save'} size={26} />
        </Press>
        {p.ai_label !== 'none' ? (
          <Pill>
            <Icon name="spark" size={12} />
            <T size={12} weight="600">
              AI edited
            </T>
          </Pill>
        ) : null}
        {p.picked ? (
          <Pill>
            <Icon name="star" size={12} />
            <T size={12} weight="600">
              Pick
            </T>
          </Pill>
        ) : null}
      </View>
      <T size={12} tone="ink2" style={{ marginTop: 4 }}>
        {agoLong(Date.parse(p.created_at)) + (mine && k ? ' · Saved by ' + plural(k, 'member', 'members') + ', only you see this' : '')}
      </T>
      {isRawVerified(f) ? (
        <View style={[styles.vbox, { backgroundColor: c.brandSoft }]}>
          <Seal size={28} />
          <View style={{ flex: 1 }}>
            <T size={14} weight="600">
              Verified with RAW
            </T>
            <T size={13} tone="ink2" lh={18} style={{ marginTop: 2 }}>
              {'The photographer matched this photo to its original RAW file on their device. The camera data agreed and the image matched at ' +
                (f.raw_score ?? 0).toFixed(2) +
                '. The RAW file was never uploaded.'}
            </T>
          </View>
        </View>
      ) : null}
      <Ghead>{'Camera' + (n > 1 ? ', photo ' + (i + 1) + ' of ' + n : '')}</Ghead>
      <CameraCard photo={f} />
      {p.lighting ? (
        <T size={14} style={{ marginTop: 10, marginHorizontal: 2 }}>
          <T size={14} weight="600">
            {'Lighting '}
          </T>
          {p.lighting}
        </T>
      ) : null}
      <Ghead>Photo checks</Ghead>
      <List>
        {checks.map((x, j) => (
          <Li key={j} first={j === 0}>
            <Icon
              name={(x.kind === 'ok' ? 'okc' : x.kind === 'ai' ? 'spark' : 'info') as IconName}
              size={19}
              color={x.kind === 'ok' ? c.green : x.kind === 'ai' ? c.ink2 : c.ink3}
            />
            <T size={14} style={{ flex: 1 }}>
              {x.text}
            </T>
          </Li>
        ))}
      </List>
      <Ghead>Details</Ghead>
      <List>
        {rows.map((r, j) => (
          <Li key={r.k} first={j === 0}>
            <T size={14} style={{ flex: 1 }}>
              {r.k}
            </T>
            {typeof r.v === 'string' ? (
              <T size={14} tone="ink2" align="right" style={{ flexShrink: 1 }}>
                {r.v}
              </T>
            ) : (
              r.v
            )}
          </Li>
        ))}
      </List>
      <InlineComments post={p} />
    </View>
  );
}

function Ghead({ children }: { children: string }) {
  return (
    <T size={13} weight="600" tone="ink2" style={{ marginTop: 22, marginBottom: 8, marginLeft: 2 }} accessibilityRole="header">
      {children}
    </T>
  );
}

function List({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={[styles.list, { borderColor: c.sep }]}>{children}</View>;
}

function Li({ children, first }: { children: ReactNode; first: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.li}>
      {!first ? <View style={[styles.liLine, { backgroundColor: c.sep }]} /> : null}
      {children}
    </View>
  );
}

function InlineComments({ post }: { post: FeedPost }) {
  const { c } = useTheme();
  const { uid, profile, isStaff } = useMe();
  const sheets = useSheets();
  const { toast } = useFeedback();
  const list = useComments(post.id);
  const me = { id: uid, handle: profile.handle, name: profile.name, avatar_path: profile.avatar_path };
  const { add, remove } = useCommentActions(post.id, me);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const postMine = post.author_id === uid;

  const submit = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setText('');
    try {
      await add(body);
    } catch (e) {
      setText(body);
      toast(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Ghead>Comments</Ghead>
      {list.isPending ? (
        <Spinner style={{ paddingVertical: 24 }} />
      ) : (list.data ?? []).length ? (
        (list.data ?? []).map(item => (
          <CommentItem
            key={item.id}
            item={item}
            canDelete={item.author_id === uid || isStaff || postMine}
            mine={item.author_id === uid}
            onTag={searchTag}
            onName={() => openProfile(item.author.handle, profile.handle)}
            onDelete={() => void remove(item, postMine).catch(e => toast(errorMessage(e)))}
            onReport={() => sheets.open({ kind: 'report', target: { type: 'comment', id: item.id }, name: item.author.name })}
          />
        ))
      ) : (
        <T size={14} tone="ink2" style={{ paddingTop: 2, paddingBottom: 6 }}>
          No comments yet.
        </T>
      )}
      <View style={styles.nf}>
        <TextInput
          value={text}
          onChangeText={t => setText(t.slice(0, COMMENT_MAX))}
          multiline
          maxLength={COMMENT_MAX}
          placeholder="Add a comment"
          placeholderTextColor={c.ink3}
          accessibilityLabel="Add a comment"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          onKeyPress={e => {
            const ev = e.nativeEvent as { key: string; shiftKey?: boolean };
            if (Platform.OS === 'web' && ev.key === 'Enter' && !ev.shiftKey) {
              (e as unknown as { preventDefault?: () => void }).preventDefault?.();
              void submit();
            }
          }}
          style={[styles.nfInput, { borderColor: c.sep, backgroundColor: c.bg2, color: c.ink, fontFamily }]}
        />
        <Button label="Post" kind="pri" size="sm" onPress={() => void submit()} disabled={!text.trim() || busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  det: { flex: 1 },
  row: { flexDirection: 'row' },
  dbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 14,
  },
  gcap: { flexDirection: 'row', borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  gcapBtn: { width: 44, height: 42, alignItems: 'center', justifyContent: 'center' },
  panel: { width: PANEL, borderLeftWidth: StyleSheet.hairlineWidth },
  dinfo: { paddingTop: 14, paddingHorizontal: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  dimg: { alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  mat: { backgroundColor: '#FFFFFF' },
  fnav: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  vdots: { flexDirection: 'row', justifyContent: 'center', gap: 5, paddingTop: 10 },
  vdot: { width: 6, height: 6, borderRadius: 3 },
  dhby: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  dacts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14, marginBottom: 4 },
  ic: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, minWidth: 44, paddingHorizontal: 4 },
  vbox: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 16, padding: 13, borderRadius: 12 },
  list: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  li: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 10, paddingHorizontal: 14 },
  liLine: { position: 'absolute', top: 0, left: 14, right: 0, height: StyleSheet.hairlineWidth },
  nf: { flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginTop: 10 },
  nfInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 9,
    paddingBottom: 9,
    paddingHorizontal: 14,
    // iPhone Safari zooms the page into any text box under 16 pt
    fontSize: Platform.OS === 'web' ? 16 : 15,
  },
});
