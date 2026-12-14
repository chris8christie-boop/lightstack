/**
 * Pinch to zoom in place, like Instagram: the photo lifts above the list, follows the fingers,
 * and settles back when they let go. The layer covers the screen it is placed in.
 */
import { Image } from 'expo-image';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

type Rect = { x: number; y: number; w: number; h: number };
type Shot = { uri: string; rect: Rect; bg: string; key: string };

type ZoomValue = {
  scale: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  /** the key of the photo being zoomed, so the card can hide its own copy */
  active: string | null;
  begin: (key: string, uri: string, view: ViewInstance | null, bg: string) => void;
  end: () => void;
};

const ZoomContext = createContext<ZoomValue | null>(null);

export function useZoom() {
  return useContext(ZoomContext);
}

export function ZoomLayer({ children }: { children: ReactNode }) {
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const root = useRef<ViewInstance>(null);
  const [shot, setShot] = useState<Shot | null>(null);

  const begin = useCallback((key: string, uri: string, view: ViewInstance | null, bg: string) => {
    const host = root.current;
    if (!view || !host) return;
    host.measureInWindow((hx, hy) => {
      view.measureInWindow((x, y, w, h) => {
        if (!w || !h) return;
        setShot({ uri, bg, key, rect: { x: x - hx, y: y - hy, w, h } });
      });
    });
  }, []);
  const end = useCallback(() => setShot(null), []);

  const value = useMemo<ZoomValue>(
    () => ({ scale, tx, ty, active: shot?.key ?? null, begin, end }),
    [scale, tx, ty, shot?.key, begin, end],
  );

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: Math.min(0.7, Math.max(0, (scale.value - 1) * 0.9)) }));

  return (
    <ZoomContext.Provider value={value}>
      <View ref={root} style={styles.fill} collapsable={false}>
        {children}
        {shot ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dimStyle]} />
            <Animated.View
              style={[
                { position: 'absolute', left: shot.rect.x, top: shot.rect.y, width: shot.rect.w, height: shot.rect.h, backgroundColor: shot.bg },
                imageStyle,
              ]}
            >
              <Image source={{ uri: shot.uri }} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
            </Animated.View>
          </View>
        ) : null}
      </View>
    </ZoomContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { backgroundColor: '#000' },
});
