/**
 * Activity (the prototype's #act): likes, comments, follows and Picks on your work, in Today,
 * This week and Earlier. Likes on one post share a row. Follows get Follow back. Opening it marks
 * everything as seen, which clears the dot on the Activity tab.
 */
import { ago } from '@lightstack/core';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { groupItems, useActivity, useMarkSeen, type ActivityItem } from '@/api/activity';
import { usePostActions } from '@/api/actions';
import { useFollowing } from '@/api/people';
import type { Author } from '@/api/posts';
import { Avatar } from '@/components/Avatar';
import { Screen, useBottomSpace } from '@/components/chrome';
import { Logo, SVG_HIDDEN } from '@/components/icons';
import { Empty, Get, Press, Spinner, T } from '@/components/ui';
import { openPost, openProfile } from '@/lib/nav';
import { photoUrl } from '@/lib/supabase';
import { useMe } from '@/lib/session';
import { useLayout, useTheme } from '@/theme/theme';

import { useSheets } from '../sheets/context';

export function ActivityScreen() {
  const { uid } = useMe();
  const { wide } = useLayout();
  const bottom = useBottomSpace();
  const items = useActivity(uid, true);
  const markSeen = useMarkSeen(uid);

  // seen once the list has shown, and again when new rows arrive while it is open
  const n = items.data?.length ?? 0;
  useEffect(() => {
    if (items.isSuccess) void markSeen();
  }, [items.isSuccess, n, markSeen]);

  const groups = groupItems(items.data ?? []);
  const posts = (items.data ?? []).flatMap(x => ('postId' in x ? [x.postId] : [])).filter((id, i, a) => a.indexOf(id) === i);

  return (
    <Screen>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: bottom, paddingTop: wide ? 26 : 8 }]}>
        <View style={styles.col}>
          <T size={22} weight="700" accessibilityRole="header" style={styles.ah}>
            Activity
          </T>
          {items.isPending ? (
            <Spinner style={{ paddingVertical: 60 }} />
          ) : items.isError ? (
            <Empty icon="warning" title="Activity didn’t load" body="Check your connection and try again." />
          ) : !groups.length ? (
            <Empty
              icon="heart"
              title="No activity yet"
              body="When someone likes or comments on your photos, or follows you, you’ll see it here. Your own likes don’t show here."
            />
          ) : (
            groups.map(g => (
              <View key={g.title}>
                <T size={16} weight="700" accessibilityRole="header" style={styles.agh}>
                  {g.title}
                </T>
                {g.items.map(x => (
                  <Row key={x.key} item={x} posts={posts} />
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function Row({ item: x, posts }: { item: ActivityItem; posts: string[] }) {
  const { c } = useTheme();
  const { uid, profile } = useMe();
  const sheets = useSheets();
  const act = usePostActions();
  const following = useFollowing(uid).data ?? [];
  const who = x.actors[0];
  const name = (a: Author) => a.name || 'Member';

  const time = ' ' + ago(Date.parse(x.at));
  const text =
    x.kind === 'like' ? (
      <>
        <T size={14} weight="600">
          {name(x.actors[0]!)}
        </T>
        {x.actors.length === 2 ? (
          <>
            {' and '}
            <T size={14} weight="600">
              {name(x.actors[1]!)}
            </T>
          </>
        ) : x.actors.length > 2 ? (
          ` and ${x.actors.length - 1} others`
        ) : null}
        {' liked your post.'}
      </>
    ) : x.kind === 'comment' ? (
      <>
        <T size={14} weight="600">
          {name(x.actors[0])}
        </T>
        {' commented: ' + x.text}
      </>
    ) : x.kind === 'follow' ? (
      <>
        <T size={14} weight="600">
          {name(x.actors[0])}
        </T>
        {' started following you.'}
      </>
    ) : (
      <>
        {'Your post was added to '}
        <T size={14} weight="600">
          Picks
        </T>
        {'.'}
      </>
    );

  const plain =
    x.kind === 'like'
      ? `${name(x.actors[0]!)}${x.actors.length === 2 ? ' and ' + name(x.actors[1]!) : x.actors.length > 2 ? ` and ${x.actors.length - 1} others` : ''} liked your post.`
      : x.kind === 'comment'
        ? `${name(x.actors[0])} commented: ${x.text}`
        : x.kind === 'follow'
          ? `${name(x.actors[0])} started following you.`
          : 'Your post was added to Picks.';

  const open = () => {
    if (x.kind === 'follow') openProfile(x.actors[0].handle, profile.handle);
    else if (x.kind === 'comment') sheets.open({ kind: 'comments', postId: x.postId });
    else openPost(x.postId, 0, posts);
  };

  return (
    <View style={styles.arow}>
      {x.kind === 'pick' ? (
        <View style={[styles.aav, styles.lgav]} aria-hidden>
          <Svg width={44} height={44} style={StyleSheet.absoluteFill} {...SVG_HIDDEN}>
            <Defs>
              <LinearGradient id="lgav" x1="0.33" y1="0" x2="0.67" y2="1">
                <Stop offset="0" stopColor="#2C2C2E" />
                <Stop offset="0.72" stopColor="#0B0B0C" />
              </LinearGradient>
            </Defs>
            <Rect width={44} height={44} fill="url(#lgav)" />
          </Svg>
          {/* a View, so on the web the mark paints above the positioned gradient */}
          <View>
            <Logo size={30} color="#FFFFFF" />
          </View>
        </View>
      ) : x.actors.length > 1 ? (
        <Press label={name(who!)} onPress={() => openProfile(who!.handle, profile.handle)} style={styles.aav}>
          <View style={styles.twoBack}>
            <Avatar person={x.actors[1]!} size={32} />
          </View>
          <View style={[styles.twoFront, { borderColor: c.bg }]}>
            <Avatar person={who!} size={32} />
          </View>
        </Press>
      ) : (
        <Press label={name(who!)} onPress={() => openProfile(who!.handle, profile.handle)} style={styles.aav}>
          <Avatar person={who!} size={44} />
        </Press>
      )}
      <Press label={plain + time} onPress={open} style={styles.atx}>
        <T size={14} lh={1.36}>
          {text}
          <T size={14} tone="ink2">
            {time}
          </T>
        </T>
      </Press>
      {x.kind === 'follow' ? (
        <Get
          on={following.includes(x.actors[0].id)}
          onLabel="Following"
          offLabel="Follow back"
          onPress={() => void act.follow({ id: x.actors[0].id, name: x.actors[0].name })}
          style={styles.get}
        />
      ) : (
        // the same place as the text beside it, so screen readers skip it (as the prototype's .ath)
        <Pressable aria-hidden tabIndex={-1} accessible={false} onPress={() => openPost(x.postId, 0, posts)} style={[styles.ath, { backgroundColor: c.fill2 }]}>
          {x.thumb ? <Image source={{ uri: photoUrl(x.thumb) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16 },
  col: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  ah: { marginTop: 6, marginBottom: 2, letterSpacing: -0.44 },
  agh: { marginTop: 18, marginBottom: 4 },
  arow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  aav: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  lgav: { overflow: 'hidden' },
  twoBack: { position: 'absolute', top: 0, right: 0 },
  twoFront: { position: 'absolute', left: -2, bottom: -2, borderWidth: 2, borderRadius: 18 },
  atx: { flex: 1, minWidth: 0 },
  ath: { width: 44, height: 44, overflow: 'hidden' },
  get: { height: 32, paddingHorizontal: 14 },
});
