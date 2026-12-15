/**
 * A post in the feed (the prototype's article.post): header, photos, dots, actions, then
 * "Liked by", the caption, comments, the time and camera on one line and, on your own posts, how many
 * saved it. One tap on a photo opens viewing mode; two taps like.
 */
import { agoLong, cameraParts, frameAspect, plural } from '@lightstack/core';
import * as Haptics from 'expo-haptics';
import { memo, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { usePostActions } from '@/api/actions';
import { usePost, useSaveCount, type CameraJson, type FeedPost } from '@/api/posts';
import { Avatar } from '@/components/Avatar';
import { Icon, Seal } from '@/components/icons';
import { IconButton, Press, T } from '@/components/ui';
import { openProfile, searchTag } from '@/lib/nav';
import { useSession } from '@/lib/session';
import { useLayout, useTheme } from '@/theme/theme';
import { size } from '@/theme/tokens';

import { postSeal } from '../post/CameraCard';
import { useSheets } from '../sheets/context';

import { CaptionText } from './CaptionText';
import { Carousel, Dots } from './Carousel';

export type Liker = { user_id: string; name: string; avatar_path: string | null };

/** The photo area for a post: the first photo's shape, no taller than the screen allows. */
export function frameFor(p: FeedPost, col: number, screenW: number, screenH: number) {
  const first = p.photos[0];
  const ar = frameAspect(first?.width ?? 1, first?.height ?? 1, p.photos.length);
  const pad = p.white_border ? Math.min(24, Math.max(12, screenW * 0.03)) : 0;
  const mh = Math.min(screenH * 0.78, 900);
  const pw = Math.min(col, mh * ar + 2 * pad);
  const w = pw - 2 * pad;
  return { pw, pad, w, h: w / ar };
}

/** The header line: AI edited, Pick and location, separated by dots. */
export function HeaderLine({ post }: { post: FeedPost }) {
  const { c } = useTheme();
  const parts = [
    post.ai_label !== 'none' ? (
      <View key="ai" style={styles.inline}>
        <Icon name="spark" size={11} color={c.ink2} />
        <T size={12} tone="ink2" lh={16}>
          AI edited
        </T>
      </View>
    ) : null,
    post.picked ? (
      <View key="pk" style={styles.inline}>
        <Icon name="star" size={11} color={c.ink2} />
        <T size={12} tone="ink2" lh={16}>
          Pick
        </T>
      </View>
    ) : null,
    post.location ? (
      <T key="loc" size={12} tone="ink2" lh={16} numberOfLines={1} style={{ flexShrink: 1 }}>
        {post.location}
      </T>
    ) : null,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <View style={styles.sub}>
      {parts.map((p, i) => (
        <View key={i} style={styles.inline}>
          {i ? (
            <T size={12} tone="ink2" lh={16} style={{ marginHorizontal: 5 }}>
              ·
            </T>
          ) : null}
          {p}
        </View>
      ))}
    </View>
  );
}

/** Avatar, name with the seal, and the header line, opening the profile. `why` is Everyone's "Because you chose". */
export function PostWho({ post, onPress, why }: { post: FeedPost; onPress: () => void; why?: string }) {
  const seal = postSeal(post);
  const label = [post.author.name || 'Member', seal === 'raw' ? 'Verified with RAW' : seal === 'cr' ? 'Content Credentials' : '']
    .filter(Boolean)
    .join(', ');
  return (
    <Press label={label} accessibilityRole="link" onPress={onPress} style={styles.who}>
      <Avatar person={post.author} size={32} />
      <View style={{ flexShrink: 1 }}>
        <View style={styles.nameRow}>
          <T size={14} weight="600" lh={18} numberOfLines={1} style={{ flexShrink: 1 }}>
            {post.author.name || 'Member'}
          </T>
          {seal ? <Seal size={15} /> : null}
        </View>
        <HeaderLine post={post} />
        {why ? (
          <T size={12} tone="ink2" lh={16} numberOfLines={1} style={{ marginTop: 1 }}>
            {why}
          </T>
        ) : null}
      </View>
    </Press>
  );
}

function HeartButton({ liked, count, onPress }: { liked: boolean; count: number; onPress: () => void }) {
  const { c } = useTheme();
  const s = useSharedValue(1);
  const reduce = useReducedMotion();
  const was = useRef(liked);
  useEffect(() => {
    if (liked && !was.current && !reduce) s.value = withSequence(withTiming(1.28, { duration: 160 }), withTiming(1, { duration: 240 }));
    was.current = liked;
  }, [liked, reduce, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Press
      label={(liked ? 'Unlike' : 'Like') + (count ? ', ' + plural(count, 'like', 'likes') : '')}
      accessibilityState={{ selected: liked }}
      onPress={onPress}
      style={styles.ic}
      pressedStyle={{ opacity: 0.7 }}
    >
      <Animated.View style={style}>
        <Icon name={liked ? 'heartFill' : 'heart'} size={size.actionIcon} color={liked ? c.heart : c.ink} />
      </Animated.View>
      {count ? (
        <T size={14} weight="600" accessibilityElementsHidden importantForAccessibility="no">
          {String(count)}
        </T>
      ) : null}
    </Press>
  );
}

type Props = {
  id: string;
  liker?: Liker | null;
  col: number;
  /** the member's genres, on Everyone only */
  genres?: string[];
  /** one tap on a photo: viewing mode at that photo */
  onView?: (id: string, photo: number) => void;
};

export const PostCard = memo(function PostCard({ id, liker, col, genres, onView }: Props) {
  const { c } = useTheme();
  const { width: W, height: H, medium } = useLayout();
  const { uid, profile } = useSession();
  const { data: p } = usePost(id, uid ?? '', { cached: true });
  const sheets = useSheets();
  const act = usePostActions();
  const [index, setIndex] = useState(0);
  const [burst, setBurst] = useState(0);
  const [open, setOpen] = useState(false);
  const mine = !!p && p.author_id === uid;
  const saves = useSaveCount(id, mine);

  if (!p || p.status === 'deleting' || !p.photos.length) return null;

  const { pw, pad, w, h } = frameFor(p, col, W, H);
  const n = p.photos.length;
  const text = p.caption;
  const long = text.length > 120 || (text.match(/\n/g) ?? []).length > 1;
  const cut = long && !open;
  const k = saves.data ?? 0;
  const toProfile = () => openProfile(p.author.handle, profile?.handle);

  const by = liker && liker.user_id === uid && !p.liked ? null : liker ?? (p.liked && profile ? { user_id: uid ?? '', name: profile.name, avatar_path: profile.avatar_path } : null);

  const like2 = () => {
    setBurst(b => b + 1);
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!p.liked) act.like(p.id, true);
  };

  const why = genres?.length && p.genre && genres.includes(p.genre) ? 'Because you chose ' + p.genre : undefined;
  const cam = cameraParts((p.photos[0]?.camera ?? {}) as CameraJson).cam;
  return (
    <View
      style={[
        { marginBottom: medium ? 22 : 26 },
        medium && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.sep, paddingBottom: 14 },
      ]}
    >
      <View style={{ width: pw, alignSelf: 'center' }}>
        <View style={styles.head}>
          <PostWho post={p} onPress={toProfile} why={why} />
          <IconButton
            icon="more"
            label="More options"
            onPress={() => sheets.open({ kind: 'menu', postId: p.id, photo: index })}
          />
        </View>
        <Carousel
          post={p}
          width={w}
          height={h}
          pad={pad}
          radius={medium ? (p.white_border ? 2 : 6) : 0}
          index={index}
          onIndex={setIndex}
          onDoubleTap={like2}
          onTap={onView ? () => onView(p.id, index) : undefined}
          burst={burst}
        />
        <Dots n={n} index={index} />
        <View style={styles.acts}>
          <HeartButton liked={p.liked} count={p.like_count} onPress={() => act.like(p.id)} />
          <Press
            label={'Comments' + (p.comment_count ? ', ' + p.comment_count : '')}
            onPress={() => sheets.open({ kind: 'comments', postId: p.id })}
            style={styles.ic}
            pressedStyle={{ opacity: 0.7 }}
          >
            <Icon name="comment" size={size.actionIcon} />
            {p.comment_count ? (
              <T size={14} weight="600" accessibilityElementsHidden importantForAccessibility="no">
                {String(p.comment_count)}
              </T>
            ) : null}
          </Press>
          <View style={{ flex: 1 }} />
          <Press
            label={p.saved ? 'Remove from saved' : 'Save'}
            accessibilityState={{ selected: p.saved }}
            onPress={() => act.save(p.id)}
            style={styles.ic}
            pressedStyle={{ opacity: 0.7 }}
          >
            <Icon name={p.saved ? 'saveFill' : 'save'} size={size.actionIcon} />
          </Press>
        </View>
        <View style={styles.txt}>
          {by && p.like_count > 0 ? (
            <View style={styles.lk}>
              <Avatar person={{ id: by.user_id, name: by.name, avatar_path: by.avatar_path }} size={18} ring={c.bg} />
              <T size={14} style={{ flexShrink: 1 }}>
                {'Liked by '}
                <T size={14} weight="600">
                  {by.user_id === uid ? 'you' : by.name || 'a member'}
                </T>
                {p.like_count > 1 ? (
                  <>
                    {' and '}
                    <T size={14} weight="600">
                      others
                    </T>
                  </>
                ) : null}
              </T>
            </View>
          ) : null}
          {text ? (
            <>
              <CaptionText
                text={text}
                size={14}
                lh={20}
                lines={cut ? 2 : undefined}
                onTag={searchTag}
                lead={
                  <>
                    <T size={14} lh={20} weight="600" onPress={toProfile} accessibilityRole="link" suppressHighlighting>
                      {p.author.name || 'Member'}
                    </T>
                    {' '}
                  </>
                }
              />
              {cut ? (
                <Press label="more" onPress={() => setOpen(true)} hitSlop={10} style={{ alignSelf: 'flex-start' }}>
                  <T size={14} tone="ink2">
                    more
                  </T>
                </Press>
              ) : null}
            </>
          ) : null}
          {p.comment_count ? (
            <Press
              label={p.comment_count === 1 ? 'View 1 comment' : 'View all ' + p.comment_count + ' comments'}
              onPress={() => sheets.open({ kind: 'comments', postId: p.id })}
              hitSlop={8}
              style={{ alignSelf: 'flex-start', marginTop: 5 }}
            >
              <T size={14} tone="ink2">
                {p.comment_count === 1 ? 'View 1 comment' : 'View all ' + p.comment_count + ' comments'}
              </T>
            </Press>
          ) : null}
          <T size={12} tone="ink2" style={{ marginTop: 3 }}>
            {agoLong(Date.parse(p.created_at)) + (cam ? ' · ' + cam : '')}
          </T>
          {mine && k ? (
            <T size={12} tone="ink2" style={{ marginTop: 4 }}>
              {'Saved by ' + plural(k, 'member', 'members') + '. Only you see this.'}
            </T>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 56, paddingLeft: 12, paddingRight: 2 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sub: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  acts: { flexDirection: 'row', alignItems: 'center', height: 48, paddingHorizontal: 4 },
  ic: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, minWidth: 44, paddingHorizontal: 7 },
  txt: { paddingHorizontal: 14 },
  lk: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
});
