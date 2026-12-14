/**
 * LightStack design tokens, taken from design/tokens.md and the prototype's stylesheet.
 * Sizes are points on phones and CSS pixels on the web.
 */
import { Platform } from 'react-native';

export type Scheme = 'light' | 'dark';

const light = {
  bg: '#FFFFFF',
  bg2: '#FAFAFA',
  elev: '#FFFFFF',
  ink: '#000000',
  ink2: '#737373',
  ink3: '#A8A8A8',
  sep: '#DBDBDB',
  fill: '#EFEFEF',
  fillh: '#DBDBDB',
  fill2: '#F5F5F5',
  tint: '#0095F6',
  tinth: '#1877F2',
  link: '#3A54F0',
  heart: '#FF3040',
  red: '#ED4956',
  green: '#34C759',
  greent: '#248A3D',
  brand: '#FF4A00',
  glass: 'rgba(255,255,255,0.8)',
  glassline: 'rgba(0,0,0,0.08)',
  glasshi: 'rgba(255,255,255,0.9)',
  shadow: 'rgba(0,0,0,0.12)',
  shadow2: 'rgba(0,0,0,0.06)',
  scrim: 'rgba(0,0,0,0.42)',
  switchOff: '#E9E9EA',
  tagBg: 'rgba(52,199,89,0.14)',
  brandSoft: 'rgba(255,74,0,0.07)',
  toastBg: '#262626',
  toastInk: '#FFFFFF',
  closeGlass: 'rgba(255,255,255,0.88)',
} as const;

const dark: Record<keyof typeof light, string> = {
  bg: '#000000',
  bg2: '#121212',
  elev: '#1C1C1E',
  ink: '#F5F5F5',
  ink2: '#A8A8A8',
  ink3: '#6B6B6B',
  sep: '#262626',
  fill: '#363636',
  fillh: '#262626',
  fill2: '#1A1A1A',
  tint: '#0095F6',
  tinth: '#1877F2',
  link: '#8A9BFF',
  heart: '#FF3040',
  red: '#FF5A65',
  green: '#30D158',
  greent: '#30D158',
  brand: '#FF4A00',
  glass: 'rgba(30,30,32,0.76)',
  glassline: 'rgba(255,255,255,0.1)',
  glasshi: 'rgba(255,255,255,0.08)',
  shadow: 'rgba(0,0,0,0.6)',
  shadow2: 'rgba(0,0,0,0.35)',
  scrim: 'rgba(0,0,0,0.42)',
  switchOff: '#39393D',
  tagBg: 'rgba(48,209,88,0.18)',
  brandSoft: 'rgba(255,74,0,0.15)',
  toastBg: '#F5F5F5',
  toastInk: '#000000',
  closeGlass: 'rgba(44,44,46,0.88)',
};

export type Colors = Record<keyof typeof light, string>;
export const palettes: Record<Scheme, Colors> = { light, dark };

/** System fonts: San Francisco on Apple devices, Roboto on Android, the system stack on the web. */
export const fontFamily = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  default: undefined,
});

/** Letter spacing in points for a size, from an em value. */
export const track = (size: number, em: number) => size * em;

export const type = {
  body: { fontSize: 15, lineHeight: 21, letterSpacing: track(15, -0.01) },
  wordmark: { fontSize: 20, fontWeight: '700', letterSpacing: track(20, -0.035) },
  wordmarkSide: { fontSize: 23, fontWeight: '700', letterSpacing: track(23, -0.035) },
  screenTitle: { fontSize: 26, fontWeight: '700', letterSpacing: track(26, -0.02) },
  sheetTitle: { fontSize: 16, fontWeight: '700' },
  name: { fontSize: 14, fontWeight: '600' },
  headerLine: { fontSize: 12, fontWeight: '400' },
  caption: { fontSize: 14, lineHeight: 20 },
  comment: { fontSize: 15, lineHeight: 21 },
  time: { fontSize: 12 },
  tab: { fontSize: 15, fontWeight: '600' },
  button: { fontSize: 14, fontWeight: '600', letterSpacing: track(14, -0.01) },
  count: { fontSize: 14, fontWeight: '600' },
} as const;

export const radius = {
  button: 8,
  buttonLg: 10,
  chip: 8,
  field: 10,
  sheet: 16,
  sheetWide: 14,
  menuRow: 16,
  card: 12,
  tabBar: 30,
  tabPill: 25,
  pill: 11,
} as const;

export const size = {
  tabBarHeight: 60,
  tabBarPadding: 5,
  tabBarMaxWidth: 340,
  tabBarGap: 10,
  topBar: 50,
  postHeader: 56,
  actionRow: 48,
  actionIcon: 26,
  button: 36,
  buttonSm: 32,
  buttonLg: 46,
  chip: 32,
  search: 40,
  sheetHeader: 52,
  menuRow: 54,
  touch: 44,
  sideBar: 236,
  /** Room under scrolling content so the floating tab bar never covers the last item. */
  bottomInset: 104,
} as const;

/** Wide screens get the side bar and the side panel layouts. */
export const WIDE = 900;
/** Medium screens get bordered posts and rounded media. */
export const MEDIUM = 700;
/** The suggestions rail appears beside the feed. */
export const RAIL = 1200;

export const motion = {
  sheetMs: 340,
  /** cubic-bezier(.2,.8,.2,1) */
  ease: [0.2, 0.8, 0.2, 1] as const,
} as const;

/** Avatar colours, as the prototype's PAL. */
export const avatarPalette = ['#57524c', '#4c5752', '#4c5157', '#5a4c55', '#55594a', '#4f4c5a', '#5d5148'] as const;
