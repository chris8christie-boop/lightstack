/**
 * The photos of a post (the prototype's .car): swipe between them, two taps like the post with the heart burst,
 * one tap does nothing, and pinching zooms in place. On the web the arrows appear on hover.
 */
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { FeedPost } from '@/api/posts';
import { Icon } from '@/components/icons';
import { Press, T } from '@/components/ui';
import { photoUrl } from '@/lib/supabase';
import { shadow } from '@/theme/shadow';
import { useTheme } from '@/theme/theme';

import { useZoom } from './ZoomLayer';

/** The words a screen reader says for a photo: the caption's start, or who took it. */
export function altText(post: FeedPost): string {
  const t = post.caption.replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, 120) : 'Photo by ' + (post.author.name || 'a member');
}

/** The heart that bursts over the photo on a double tap (the prototype's .burst keyframes). */
export const Burst = memo(function Burst({ n }: { n: number }) {
  const t = useSharedValue(1);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!n) return;
    t.value = 0;
    t.value = withTiming(1, { duration: reduce ? 500 : 950, easing: Easing.linear });
  }, [n, reduce, t]);
  const style = useAnimatedStyle(() => {
    const v = t.value;
    if (reduce) return { opacity: interpolate(v, [0, 0.2, 0.8, 1], [0, 1, 1, 0]), transform: [{ scale: 1 }] };
    return {
      opacity: interpolate(v, [0, 0.15, 0.78, 1], [0, 1, 1, 0]),
      transform: [
        { translateY: interpolate(v, [0, 0.78, 1], [0, 0, -26]) },
        { scale: interpolate(v, [0, 0.15, 0.3, 0.45, 0.78, 1], [0.2, 1.12, 0.94, 1, 1, 0.7]) },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, style]}>
      <Icon name="heartFill" size={104} color="#FFFFFF" />
    </Animated.View>
  );
});

type Props = {
  post: FeedPost;
  /** size of the photo area, inside any white border */
  width: number;
  height: number;
  /** white border width (0 without one) */
  pad: number;
  radius: number;
  index: number;
  onIndex: (i: number) => void;
  /** two taps: like, with the heart burst */
  onDoubleTap: () => void;
  /** one tap: viewing mode at this photo */
  onTap?: () => void;
  /** counts double taps, to play the heart burst */
  burst: number;
};

export function Carousel({ post, width, height, pad, radius, index, onIndex, onDoubleTap, onTap, burst }: Props) {
  const { c } = useTheme();
  const n = post.photos.length;
  const scroller = useRef<ScrollViewInstance>(null);
  const slides = useRef<(ViewInstance | null)[]>([]);
  const [hover, setHover] = useState(false);
  const [zooming, setZooming] = useState(false);
  const zoom = useZoom();
  const mat = post.white_border;
  const bg = mat ? '#FFFFFF' : c.bg;

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.max(0, Math.min(n - 1, Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width))));
      if (i !== index) onIndex(i);
    },
    [n, width, index, onIndex],
  );

  const slideBy = (dir: number) => {
    const i = Math.max(0, Math.min(n - 1, index + dir));
    scroller.current?.scrollTo({ x: i * width, animated: true });
    onIndex(i);
  };

  // pinch: lift the photo into the zoom layer and follow the fingers
  const fallback = useSharedValue(1);
  const zs = zoom?.scale ?? fallback;
  const zx = zoom?.tx ?? fallback;
  const zy = zoom?.ty ?? fallback;
  const f0x = useSharedValue(0);
  const f0y = useSharedValue(0);
  const half = useSharedValue({ w: width / 2, h: height / 2 });
  useEffect(() => {
    half.value = { w: width / 2, h: height / 2 };
  }, [width, height, half]);

  const start = useCallback(() => {
    const f = post.photos[index];
    if (!zoom || !f) return;
    setZooming(true);
    zoom.begin(post.id + ':' + index, photoUrl(f.display_path) ?? '', slides.current[index] ?? null, bg);
  }, [zoom, post, index, bg]);
  const finish = useCallback(() => {
    setZooming(false);
    zoom?.end();
  }, [zoom]);

  const pinch = usePinchGesture({
    enabled: !!zoom && Platform.OS !== 'web',
    onActivate: e => {
      'worklet';
      f0x.value = e.focalX;
      f0y.value = e.focalY;
      zs.value = 1;
      zx.value = 0;
      zy.value = 0;
      scheduleOnRN(start);
    },
    onUpdate: e => {
      'worklet';
      const s = Math.max(1, Math.min(5, e.scale));
      zs.value = s;
      zx.value = (f0x.value - half.value.w) * (1 - s) + (e.focalX - f0x.value);
      zy.value = (f0y.value - half.value.h) * (1 - s) + (e.focalY - f0y.value);
    },
    onFinalize: () => {
      'worklet';
      const done = () => {
        'worklet';
        scheduleOnRN(finish);
      };
      zs.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }, done);
      zx.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
      zy.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic) });
    },
  });
  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    runOnJS: true,
    enabled: Platform.OS !== 'web',
    onActivate: () => onDoubleTap(),
  });
  // one tap waits until it can't be the first of two
  const singleTap = useTapGesture({
    numberOfTaps: 1,
    runOnJS: true,
    enabled: Platform.OS !== 'web' && !!onTap,
    onActivate: () => onTap?.(),
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gestures = useSimultaneousGestures(taps, pinch);

  // the web has no gesture handler here, so as in the prototype's carTap: two clicks within 350 ms like
  // the post, and one click opens viewing mode once a second click can no longer come
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (tapTimer.current) clearTimeout(tapTimer.current);
  }, []);
  const webTap = () => {
    const now = Date.now();
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = null;
    if (now - lastTap.current < 350) {
      lastTap.current = 0;
      onDoubleTap();
      return;
    }
    lastTap.current = now;
    if (onTap) tapTimer.current = setTimeout(() => onTap(), 320);
  };

  const first = post.photos[0];
  const firstFits = !!first && Math.abs(width / height - first.width / first.height) < 0.01;

  const track = (
    <ScrollView
      ref={scroller}
      horizontal
      pagingEnabled
      scrollEnabled={n > 1 && !zooming}
      showsHorizontalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={32}
      decelerationRate="fast"
      disableIntervalMomentum
      style={{ width, height, borderRadius: radius, backgroundColor: bg }}
      accessibilityLabel={n > 1 ? n + ' photos, swipe to see more' : 'Photo'}
    >
      {post.photos.map((f, i) => {
        const hidden = zooming && zoom?.active === post.id + ':' + i;
        return (
          <View
            key={f.id}
            ref={el => {
              slides.current[i] = el;
            }}
            collapsable={false}
            style={{ width, height, opacity: hidden ? 0 : 1 }}
          >
            <Image
              source={{ uri: photoUrl(f.display_path) }}
              placeholder={f.blurhash ? { blurhash: f.blurhash } : undefined}
              placeholderContentFit="contain"
              contentFit="contain"
              transition={180}
              recyclingKey={f.id}
              accessible
              accessibilityRole="image"
              accessibilityLabel={i ? 'Photo ' + (i + 1) + ' of ' + n : altText(post)}
              style={[StyleSheet.absoluteFill, i === 0 && firstFits && !mat ? { backgroundColor: c.fill2 } : null]}
            />
          </View>
        );
      })}
    </ScrollView>
  );

  return (
    <View
      style={[styles.media, { padding: pad, borderRadius: radius ? 6 : 0 }, mat && [styles.mat, shadow({ y: 8, blur: 26, color: c.shadow, elevation: 4 })]]}
      {...(Platform.OS === 'web' ? { onPointerEnter: () => setHover(true), onPointerLeave: () => setHover(false) } : null)}
    >
      {Platform.OS === 'web' ? (
        <Pressable onPress={webTap} accessible={false} focusable={false} style={{ cursor: 'auto' } as object}>
          {track}
        </Pressable>
      ) : (
        <GestureDetector gesture={gestures}>
          <View collapsable={false}>{track}</View>
        </GestureDetector>
      )}
      <Burst n={burst} />
      {n > 1 ? (
        <View pointerEvents="none" style={[styles.count, { top: 12 + pad, right: 12 + pad }]}>
          <T size={12} weight="600" style={{ color: '#FFFFFF' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {index + 1 + '/' + n}
          </T>
        </View>
      ) : null}
      {n > 1 && Platform.OS === 'web' ? (
        <>
          {index > 0 ? (
            <Press
              label="Previous photo"
              onPress={() => slideBy(-1)}
              hitSlop={7}
              style={[styles.nav, { left: 10 + pad, top: pad + height / 2 - 15, opacity: hover ? 1 : 0 }]}
              hoverStyle={{ opacity: 1 }}
            >
              <Icon name="left" size={16} color="#000000" />
            </Press>
          ) : null}
          {index < n - 1 ? (
            <Press
              label="Next photo"
              onPress={() => slideBy(1)}
              hitSlop={7}
              style={[styles.nav, { right: 10 + pad, top: pad + height / 2 - 15, opacity: hover ? 1 : 0 }]}
              hoverStyle={{ opacity: 1 }}
            >
              <Icon name="chevR" size={16} color="#000000" />
            </Press>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** The dots under a carousel, the active one in blue. */
export function Dots({ n, index }: { n: number; index: number }) {
  const { c } = useTheme();
  if (n < 2) return null;
  return (
    <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: n }, (_, k) => (
        <View key={k} style={[styles.dot, { backgroundColor: k === index ? c.tint : c.ink3 }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  media: { position: 'relative', overflow: 'visible' },
  mat: {
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  count: {
    position: 'absolute',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 13,
    backgroundColor: 'rgba(18,18,18,0.72)',
  },
  nav: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.86)',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  burst: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 104,
    height: 104,
    marginLeft: -52,
    marginTop: -52,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
