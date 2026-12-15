/**
 * The app's frame: the phone top bar, the classic tab bar pinned to the bottom, and the side bar on
 * wide screens. Matches the prototype's header.top, nav.tabs and nav.side (SPEC 5.1).
 */
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUnread } from '@/api/activity';
import { useSession } from '@/lib/session';
import { useLayout, useTheme } from '@/theme/theme';
import { size, track } from '@/theme/tokens';

import { Avatar } from './Avatar';
import { Icon, type IconName } from './icons';
import { IconButton, Press, T } from './ui';
import { Wordmark } from './wordmark';

/** The appearance toggle: a line moon in light mode and a line sun in dark mode, labelled as in the prototype. */
export function AppearanceButton() {
  const { scheme, toggle } = useTheme();
  const next = scheme === 'dark' ? 'light' : 'dark';
  return <IconButton icon={scheme === 'dark' ? 'sun' : 'moon'} label={`Appearance is ${scheme}. Switch to ${next}.`} onPress={toggle} />;
}

/** Phone top bar: the script wordmark in the centre, tools on the right. Hidden on wide screens. */
export function TopBar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const { c } = useTheme();
  const { wide } = useLayout();
  const insets = useSafeAreaInsets();
  if (wide) return null;
  return (
    <View style={[styles.top, { paddingTop: insets.top, backgroundColor: c.bg, borderBottomColor: c.sep }]}>
      {/* the prototype's frosted glass, as it looks over the page */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c.glass }]} />
      <View style={styles.bar}>
        <View style={styles.barSide}>{left}</View>
        <Press label="Lightstack, go to the feed" onPress={() => router.navigate('/')} style={styles.brandBtn}>
          <Wordmark width={113} />
        </Press>
        <View style={[styles.barSide, styles.tools]}>{right ?? <AppearanceButton />}</View>
      </View>
    </View>
  );
}

/** A tab screen's frame: the top bar on phones above the content. */
export function Screen({ children, style, top }: { children: ReactNode; style?: StyleProp<ViewStyle>; top?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[{ flex: 1, backgroundColor: c.bg }, style]}>
      {top === undefined ? <TopBar /> : top}
      {children}
    </View>
  );
}

/** Space to leave under scrolling content: the tab bar sits below the content, so only a margin. */
export function useBottomSpace(): number {
  const { wide } = useLayout();
  return wide ? 48 : size.bottomInset;
}

type TabKey = 'home' | 'search' | 'monographs' | 'create' | 'activity' | 'profile';

const SEARCH_ROUTES = new Set(['search', 'photographers']);

function currentTab(name: string | undefined, wide: boolean): TabKey | null {
  if (name === 'index') return 'home';
  if (name && SEARCH_ROUTES.has(name)) return 'search';
  if (name === 'monographs') return wide ? 'monographs' : 'search';
  if (name === 'activity') return 'activity';
  if (name === 'profile') return 'profile';
  return null;
}

/** The custom tab bar for the Tabs navigator: the classic bar on phones, a side bar on wide screens. */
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

  return wide ? <SideBar active={active} go={go} create={create} /> : <TabBar active={active} go={go} create={create} />;
}

type BarProps = { active: TabKey | null; go: (name: string) => void; create: () => void };

/**
 * Classic Instagram style: flat, full width, pinned to the bottom edge above the safe area, with a solid
 * background and a hairline on top. Five icons with no labels; the active one is filled.
 */
function TabBar({ active, go, create }: BarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { profile } = useSession();
  const unread = useUnread(profile?.id ?? null) && active !== 'activity';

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
        style={styles.tab}
      >
        {child}
      </Press>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      aria-label="Sections"
      style={[styles.tabs, { height: size.tabBar + insets.bottom, paddingBottom: insets.bottom, backgroundColor: c.bg, borderTopColor: c.sep }]}
    >
      {item('home', 'Home', () => go('index'), <Icon name={active === 'home' ? 'homeFill' : 'home'} size={24} />)}
      {item('search', 'Search', () => go('search'), <Icon name="search" size={24} strokeWidth={active === 'search' ? 2.9 : 2} />)}
      {item('create', 'New post', create, <Icon name="create" size={24} />)}
      {item(
        'activity',
        unread ? 'Activity, new' : 'Activity',
        () => go('activity'),
        <>
          <Icon name={active === 'activity' ? 'heartFill' : 'heart'} size={24} />
          {unread ? <View style={[styles.adot, { backgroundColor: c.heart }]} /> : null}
        </>,
      )}
      {item('profile', 'Profile', () => go('profile'), <MeAvatar on={active === 'profile'} />)}
    </View>
  );
}

/** The profile tab's avatar, with a thin ring and a small gap when its page is showing (.me-av). */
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

function SideBar({ active, go, create }: BarProps) {
  const { c } = useTheme();
  const { profile } = useSession();
  const unread = useUnread(profile?.id ?? null) && active !== 'activity';

  const item = (key: TabKey, label: string, icon: IconName, iconOn: IconName, onPress: () => void, child?: ReactNode, a11y?: string) => {
    const on = active === key;
    return (
      <Press
        key={key}
        label={a11y ?? label}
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
        {key === 'activity' && unread ? <View style={[styles.sideDot, { backgroundColor: c.heart }]} /> : null}
      </Press>
    );
  };

  return (
    <View style={[styles.side, { backgroundColor: c.bg, borderRightColor: c.sep }]} accessibilityRole="tablist" aria-label="Sections">
      <Press label="Lightstack, go to the feed" onPress={() => go('index')} style={styles.sideBrand}>
        <Wordmark width={113} />
      </Press>
      {item('home', 'Home', 'home', 'homeFill', () => go('index'))}
      {item('search', 'Search', 'search', 'search', () => go('search'))}
      {item('monographs', 'Monographs', 'monographs', 'monographsFill', () => go('monographs'))}
      {item('create', 'Create', 'createSquare', 'createSquare', create)}
      {item('activity', 'Activity', 'heart', 'heartFill', () => go('activity'), undefined, unread ? 'Activity, new' : 'Activity')}
      {item('profile', 'Profile', 'person', 'person', () => go('profile'), <MeAvatar on={active === 'profile'} />)}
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
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: size.tabBar, alignItems: 'center', justifyContent: 'center' },
  adot: { position: 'absolute', top: 42, left: '50%', marginLeft: -2.5, width: 5, height: 5, borderRadius: 2.5 },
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
  sideBrand: { height: 52, paddingHorizontal: 12, marginBottom: 18, justifyContent: 'center', alignItems: 'flex-start' },
  sideItem: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 12, borderRadius: 10 },
  sideDot: { width: 7, height: 7, borderRadius: 3.5, marginLeft: 'auto' },
  sideTools: { paddingHorizontal: 4, flexDirection: 'row', justifyContent: 'space-between' },
});
