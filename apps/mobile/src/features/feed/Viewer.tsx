/**
 * Viewing mode (SPEC 5.2, the prototype's .viewer): one tap on a photo in the feed opens it full screen
 * and black, at that photo. One post per screen: swipe up for the next post and sideways for the next
 * photo. Nothing sits on the photo but a close button and the "1/3" counter; a tap shows the name,
 * caption, time and camera, and another tap hides them. It steps through the current tab's posts and
 * ends with "You're all caught up". On the web: Escape closes, up and down move between posts, left
 * and right between photos.
 */
import { agoLong, cameraParts } from '@lightstack/core';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type PressableInstance,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { usePost, type CameraJson } from '@/api/posts';
import { Icon, SVG_HIDDEN } from '@/components/icons';
import { Press, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { photoUrl } from '@/lib/supabase';

import { altText } from './Carousel';

export type ViewerStart = { id: string; photo: number };

const END = '__end';
const WHITE = '#FFFFFF';

type Pager = (dir: 1 | -1) => void;

export function Viewer({ ids, start, onClose }: { ids: string[]; start: ViewerStart | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [info, setInfo] = useState(false);
  const list = useRef<FlatList<string>>(null);
  const page = useRef(0);
  const pagers = useRef(new Map<number, Pager>());
  const closeRef = useRef<PressableInstance>(null);
  const open = !!start;
  const at = start ? Math.max(0, ids.indexOf(start.id)) : 0;
  const data = ids.length ? [...ids.slice(0, 200), END] : [];

  // each opening starts with the details hidden, on the post that was tapped
  const [opened, setOpened] = useState<ViewerStart | null>(null);
  if (opened !== start) {
    setOpened(start);
    setInfo(false);
  }
  useEffect(() => {
    page.current = at;
  }, [at, start]);

  const go = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(data.length - 1, i));
      page.current = n;
      list.current?.scrollToOffset({ offset: n * height, animated: true });
    },
    [data.length, height],
  );

  // the keyboard on the web
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') go(page.current + 1);
      else if (e.key === 'ArrowUp') go(page.current - 1);
      else if (e.key === 'ArrowRight') pagers.current.get(page.current)?.(1);
      else if (e.key === 'ArrowLeft') pagers.current.get(page.current)?.(-1);
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, go, onClose]);

  useEffect(() => {
    if (open && Platform.OS === 'web') setTimeout(() => (closeRef.current as unknown as HTMLElement | null)?.focus?.(), 60);
  }, [open]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    page.current = Math.round(e.nativeEvent.contentOffset.y / Math.max(1, height));
  };

  const toggle = useCallback(() => setInfo(v => !v), []);
  const register = useCallback((i: number, f: Pager | null) => {
    if (f) pagers.current.set(i, f);
    else pagers.current.delete(i);
  }, []);

  return (
    <Modal visible={open} animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <StatusBar style="light" hidden={Platform.OS !== 'web'} />
      <View style={styles.viewer} role="dialog" aria-modal aria-label="Full screen viewing">
        {open ? (
          <FlatList
            ref={list}
            data={data}
            keyExtractor={k => k}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            initialScrollIndex={Math.min(at, Math.max(0, data.length - 1))}
            getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
            onMomentumScrollEnd={onEnd}
            onScrollEndDrag={onEnd}
            windowSize={3}
            initialNumToRender={1}
            maxToRenderPerBatch={2}
            renderItem={({ item, index }) =>
              item === END ? (
                <View style={[styles.end, { width, height }]}>
                  <T size={18} weight="700" style={{ color: WHITE }}>
                    You’re all caught up
                  </T>
                  <T size={14} style={{ color: 'rgba(255,255,255,0.75)' }}>
                    You’ve seen every post.
                  </T>
                </View>
              ) : (
                <ViewerPage
                  id={item}
                  index={index}
                  photo={index === at ? (start?.photo ?? 0) : 0}
                  width={width}
                  height={height}
                  info={info}
                  onTap={toggle}
                  register={register}
                />
              )
            }
          />
        ) : null}
        <Press
          ref={closeRef}
          label="Close full screen"
          onPress={onClose}
          hitSlop={4}
          style={[styles.close, { top: 10 + insets.top }]}
        >
          <Icon name="close" size={22} color={WHITE} />
        </Press>
      </View>
    </Modal>
  );
}

type PageProps = {
  id: string;
  index: number;
  photo: number;
  width: number;
  height: number;
  info: boolean;
  onTap: () => void;
  register: (i: number, f: Pager | null) => void;
};

const ViewerPage = memo(function ViewerPage({ id, index, photo, width, height, info, onTap, register }: PageProps) {
  const { uid } = useSession();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { data: p } = usePost(id, uid ?? '', { cached: true });
  const photos = p?.photos ?? [];
  const n = photos.length;
  const [i, setI] = useState(Math.min(photo, Math.max(0, n - 1)));
  const strip = useRef<FlatList<(typeof photos)[number]>>(null);

  useEffect(() => {
    register(index, dir => {
      setI(cur => {
        const next = Math.max(0, Math.min(n - 1, cur + dir));
        strip.current?.scrollToOffset({ offset: next * width, animated: true });
        return next;
      });
    });
    return () => register(index, null);
  }, [register, index, n, width]);

  const fade = useAnimatedStyle(() => ({ opacity: withTiming(info ? 1 : 0, { duration: reduce ? 0 : 250 }) }), [info, reduce]);

  if (!p) return <View style={{ width, height }} />;
  const cam = cameraParts((photos[i]?.camera ?? photos[0]?.camera ?? {}) as CameraJson).cam;
  const caption = p.caption.replace(/\s+/g, ' ').trim().slice(0, 220);

  return (
    <View style={{ width, height }} aria-label={altText(p)}>
      <FlatList
        ref={strip}
        data={photos}
        horizontal
        pagingEnabled
        keyExtractor={f => f.id}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={Math.min(photo, Math.max(0, n - 1))}
        getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
        onMomentumScrollEnd={e => setI(Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width)))}
        onScrollEndDrag={e => setI(Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width)))}
        renderItem={({ item: f }) => (
          <Pressable onPress={onTap} accessible={false} style={{ width, height }}>
            <Image
              source={{ uri: photoUrl(f.display_path) }}
              placeholder={f.blurhash ? { blurhash: f.blurhash } : undefined}
              placeholderContentFit="contain"
              contentFit="contain"
              recyclingKey={f.id}
              style={StyleSheet.absoluteFill}
            />
          </Pressable>
        )}
      />
      {n > 1 ? (
        <View pointerEvents="none" style={[styles.vn, { top: 16 + insets.top }]}>
          <T size={12} weight="600" style={{ color: WHITE }}>
            {i + 1 + '/' + n}
          </T>
        </View>
      ) : null}
      <Animated.View pointerEvents="none" style={[styles.vinfo, { paddingBottom: 24 + insets.bottom }, fade]} accessibilityElementsHidden={!info}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" {...SVG_HIDDEN}>
          <Defs>
            <LinearGradient id={'vg' + index} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000000" stopOpacity={0} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0.62} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#vg${index})`} />
        </Svg>
        <T size={15} weight="600" style={{ color: WHITE }}>
          {p.author.name || 'Member'}
        </T>
        {caption ? (
          <T size={14} lh={20} style={{ color: 'rgba(255,255,255,0.92)', marginTop: 6 }}>
            {caption}
          </T>
        ) : null}
        <T size={12} style={{ color: 'rgba(255,255,255,0.7)', marginTop: 6 }}>
          {agoLong(Date.parse(p.created_at)) + (cam ? ' · ' + cam : '')}
        </T>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: '#000000' },
  close: {
    position: 'absolute',
    left: 10,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  vn: { position: 'absolute', right: 14, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.5)' },
  vinfo: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 48, paddingHorizontal: 18 },
  end: { alignItems: 'center', justifyContent: 'center', gap: 6 },
});
