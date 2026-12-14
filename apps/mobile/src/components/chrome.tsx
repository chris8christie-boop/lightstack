/**
 * The app's frame: the phone top bar, the floating tab bar, and the side bar on wide screens.
 * Matches the prototype's header.top, nav.tabs and nav.side.
 */
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/lib/session';
import { shadow } from '@/theme/shadow';
import { useLayout, useTheme } from '@/theme/theme';
import { size, track } from '@/theme/tokens';

import { Avatar } from './Avatar';
import { Icon, Logo, type IconName } from './icons';
import { IconButton, Press, T } from './ui';

/** The appearance toggle, labelled as in the prototype. */
export function AppearanceButton() {
  const { scheme, toggle } = useTheme();
  const next = scheme === 'dark' ? 'light' : 'dark';
  return <IconButton icon="appearance" label={`Appearance is ${scheme}. Switch to ${next}.`} onPress={toggle} />;
}

function Wordmark({ side }: { side?: boolean }) {
  return (
    <View style={styles.brandRow}>
      <Logo size={side ? 28 : 24} />
      <T variant={side ? 'wordmarkSide' : 'wordmark'} numberOfLines={1}>
        LightStack
      </T>
    </View>
  );
}

/** Phone top bar: the wordmark in the centre, tools on the right. Hidden on wide screens. */
export function TopBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const { c } = useTheme();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  if (wide) return null;
  return (
    <View style={[styles.top, { paddingTop: insets.top, backgroundColor: c.bg, borderBottomColor: c.sep }]}>
      <View style={styles.bar}>
        <View style={styles.barSide}>{left}</View>
        <Press label="LightStack, go to the feed" onPress={() => router.navigate('/')} style={styles.brandBtn}>
          <Wordmark />
        </Press>
        <View style={[styles.barSide, styles.tools]}>{right ?? <AppearanceButton />}</View>
      </View>
    </View>
  );
}

/** A tab screen's frame: the top bar on phones, and room for the tab bar under the content. */
export function Screen({ children, style, top }: { children: ReactNode; style?: StyleProp<ViewStyle>; top?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: c.bg }, style]}>
      {top === undefined ? <TopBar /> : top}
      {children}
    </View>
  );
}

/** Space to leave under scrolling content so the floating tab bar never covers it. */
export function useBottomSpace(): number {
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  return wide ? 48 : size.bottomInset + insets.bottom;
}

type TabKey = 'home' | 'search' | 'monographs' | 'create' | 'profile';

const SEARCH_ROUTES = new Set(['search', 'photographers']);

function currentTab(name: string | undefined, wide: boolean): TabKey | null {
  if (name === 'index') return 'home';
  if (name && SEARCH_ROUTES.has(name)) return 'search';
  if (name === 'monographs') return wide ? 'monographs' : 'search';
  if (name === 'profile') return 'profile';
  return null;
}

/** The custom tab bar for the Tabs navigator: floating on phones, a side bar on wide screens. */
export function AppTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { wide } = useLayout();
  const active = currentTab(state.routes[state.index]?.name, wide);

  const go = (name: string) => {
    const route = state.routes.find(r => r.name === name);
    if (!route) return;
    const focused = state.routes[state.index]?.key === route.key;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
  };
  const create = () => router.push('/compose');

  return wide ? <SideBar active={active} go={go} create={create} /> : <FloatingBar active={active} go={go} create={create} />;
}

type BarProps = { active: TabKey | null; go: (name: string) => void; create: () => void };

function FloatingBar({ active, go, create }: BarProps) {
  const { c } = useTheme();
  const { width } = useLayout();
  const insets = useSafeAreaInsets();
  const barW = Math.min(width - 32, size.tabBarMaxWidth);

  const item = (key: TabKey, label: string, onPress: () => void, child: ReactNode) => {
    const on = active === key;
    return (
      <Press
        key={key}
        label={label}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        aria-current={on ? 'page' : undefined}
        onPress={onPress}
        style={[styles.tab, on && { backgroundColor: c.fill }]}
      >
        {child}
      </Press>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.floatHost, { bottom: 10 + insets.bottom }]}>
      <View
        accessibilityRole="tablist"
        aria-label="Sections"
        style={[
          styles.float,
          {
            width: barW,
            borderColor: c.glassline,
          },
          shadow({ y: 10, blur: 34, color: c.shadow, elevation: 10 }),
        ]}
      >
        <Glass />
        {item('home', 'Home', () => go('index'), <Icon name={active === 'home' ? 'homeFill' : 'home'} size={27} />)}
        {item('search', 'Search', () => go('search'), <Icon name="search" size={27} />)}
        {item('create', 'New post', create, <Icon name="create" size={27} />)}
        {item(
          'profile',
          'Profile',
          () => go('profile'),
          <MeAvatar on={active === 'profile'} />,
        )}
      </View>
    </View>
  );
}

/** The profile tab's avatar, ringed with a small gap when its page is showing (.me-av). */
function MeAvatar({ on }: { on: boolean }) {
  const { c } = useTheme();
  const { profile } = useSession();
  return (
    <View style={styles.meAv}>
      <View style={[styles.meRing, on ? { borderColor: c.ink, backgroundColor: c.bg } : null]}>
        <Avatar person={profile} size={26} />
      </View>
    </View>
  );
}

/** Frosted glass behind the floating bar. */
function Glass() {
  const { c, scheme } = useTheme();
  if (Platform.OS === 'ios') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.glassClip]}>
        <BlurView intensity={60} tint={scheme === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.glass, opacity: 0.55 }]} />
      </View>
    );
  }
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.glassClip,
        { backgroundColor: c.glass },
        Platform.OS === 'web' ? ({ backdropFilter: 'blur(24px) saturate(180%)' } as ViewStyle) : null,
      ]}
    />
  );
}

function SideBar({ active, go, create }: BarProps) {
  const { c } = useTheme();

  const item = (key: TabKey, label: string, icon: IconName, iconOn: IconName, onPress: () => void, child?: ReactNode) => {
    const on = active === key;
    return (
      <Press
        key={key}
        label={label}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        aria-current={on ? 'page' : undefined}
        onPress={onPress}
        style={styles.sideItem}
        hoverStyle={{ backgroundColor: c.fill2 }}
      >
        {child ?? <Icon name={on ? iconOn : icon} size={26} />}
        <T size={16} weight={on ? '700' : '400'} style={{ letterSpacing: track(16, -0.016) }}>
          {label}
        </T>
      </Press>
    );
  };

  return (
    <View style={[styles.side, { backgroundColor: c.bg, borderRightColor: c.sep }]} accessibilityRole="tablist" aria-label="Sections">
      <Press label="LightStack, go to the feed" onPress={() => go('index')} style={styles.sideBrand}>
        <Wordmark side />
      </Press>
      {item('home', 'Home', 'home', 'homeFill', () => go('index'))}
      {item('search', 'Search', 'search', 'search', () => go('search'))}
      {item('monographs', 'Monographs', 'monographs', 'monographsFill', () => go('monographs'))}
      {item('create', 'Create', 'createSquare', 'createSquare', create)}
      {item(
        'profile',
        'Profile',
        'person',
        'person',
        () => go('profile'),
        <MeAvatar on={active === 'profile'} />,
      )}
      <View style={{ flex: 1 }} />
      <View style={styles.sideTools}>
        <AppearanceButton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 20 },
  bar: { height: size.topBar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  barSide: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  tools: { justifyContent: 'flex-end', gap: 2 },
  brandBtn: { minHeight: 44, justifyContent: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  floatHost: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 20 },
  float: {
    height: size.tabBarHeight,
    padding: size.tabBarPadding,
    borderRadius: size.tabBarHeight / 2,
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
  },
  glassClip: { borderRadius: size.tabBarHeight / 2, overflow: 'hidden' },
  tab: { flex: 1, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  meAv: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  meRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  side: {
    width: size.sideBar,
    paddingTop: 26,
    paddingHorizontal: 12,
    paddingBottom: 18,
    borderRightWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  sideBrand: { height: 52, paddingHorizontal: 12, marginBottom: 18, justifyContent: 'center' },
  sideItem: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 12, borderRadius: 10 },
  sideTools: { paddingHorizontal: 4, flexDirection: 'row', justifyContent: 'space-between' },
});
